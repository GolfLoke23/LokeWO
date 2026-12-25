import { Goal, Workout } from './types';
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) };
export const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return iso(d) };
export const today = () => iso(new Date());
export const weekStart = (s: string) => addDays(s, -((parseDay(s).getDay() + 6) % 7));
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 864e5);
export const nice = (s: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => parseDay(s).toLocaleDateString('en-GB', o);
export const fmt = (n: number, d = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: d });
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const volume = (w: Workout) => sum(w.exercises.flatMap(e => e.sets.map(s => (s.reps || 0) * (s.weight || 0))));
export const e1rm = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + Math.min(reps, 12) / 30));
export const key = (n: string) => n.trim().toLowerCase();

export function buckets(ws: Workout[], unit: 'week' | 'month', n: number) {
  const now = today();
  return Array.from({ length: n }, (_, i) => {
    const back = n - 1 - i; let from: string, to: string, label: string;
    if (unit === 'week') { from = addDays(weekStart(now), -7 * back); to = addDays(from, 6); label = nice(from, { day: 'numeric', month: 'short' }) }
    else { const d = parseDay(now); const a = new Date(d.getFullYear(), d.getMonth() - back, 1); from = iso(a); to = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0)); label = a.toLocaleDateString('en-GB', { month: 'short' }) }
    const list = ws.filter(w => w.date >= from && w.date <= to);
    return { from, to, label, list, count: list.length, volume: sum(list.map(volume)), minutes: sum(list.map(w => w.duration_min || 0)), distance: sum(list.map(w => w.distance_km || 0)) };
  });
}

export type Lift = { name: string; history: { date: string; weight: number; e1rm: number; reps: number }[]; maxWeight: number; maxWeightDate: string; best: number; bestDate: string; maxReps: number };
export function lifts(ws: Workout[]): Lift[] {
  const map = new Map<string, Lift>();
  [...ws].sort((a, b) => a.date.localeCompare(b.date)).forEach(w => w.exercises.forEach(e => {
    const sets = e.sets.filter(s => s.reps); if (!sets.length) return;
    let l = map.get(key(e.name)); if (!l) map.set(key(e.name), (l = { name: e.name.trim(), history: [], maxWeight: 0, maxWeightDate: '', best: 0, bestDate: '', maxReps: 0 }));
    const day = { date: w.date, weight: Math.max(...sets.map(s => s.weight || 0)), e1rm: Math.max(...sets.map(s => e1rm(s.weight || 0, s.reps!))), reps: Math.max(...sets.map(s => s.reps!)) };
    const last = l.history[l.history.length - 1];
    if (last?.date === w.date) { last.weight = Math.max(last.weight, day.weight); last.e1rm = Math.max(last.e1rm, day.e1rm); last.reps = Math.max(last.reps, day.reps) } else l.history.push(day);
    if (day.weight > l.maxWeight) { l.maxWeight = day.weight; l.maxWeightDate = w.date }
    if (day.e1rm > l.best) { l.best = day.e1rm; l.bestDate = w.date }
    l.maxReps = Math.max(l.maxReps, day.reps);
  }));
  return [...map.values()].sort((a, b) => b.history.length - a.history.length);
}
export function records(ws: Workout[]) {
  const out: { label: string; value: string; date: string }[] = [];
  lifts(ws).forEach(l => out.push(l.maxWeight ? { label: l.name, value: `${fmt(l.maxWeight, 1)} kg`, date: l.maxWeightDate } : { label: l.name, value: `${l.maxReps} reps`, date: l.history.find(h => h.reps === l.maxReps)!.date }));
  [...new Set(ws.map(w => w.type))].forEach(t => {
    const top = (f: 'distance_km' | 'duration_min') => ws.filter(w => w.type === t && w[f]).sort((a, b) => b[f]! - a[f]!)[0];
    const d = top('distance_km'); if (d) out.push({ label: `Longest ${t.toLowerCase()} (distance)`, value: `${fmt(d.distance_km!, 2)} km`, date: d.date });
    const m = top('duration_min'); if (m) out.push({ label: `Longest ${t.toLowerCase()} (time)`, value: `${m.duration_min} min`, date: m.date });
  });
  return out;
}
export function weekStreak(ws: Workout[]) {
  const weeks = new Set(ws.map(w => weekStart(w.date))); let w = weekStart(today()), n = 0;
  if (!weeks.has(w)) w = addDays(w, -7);
  while (weeks.has(w)) { n++; w = addDays(w, -7) }
  return n;
}
/** Share of the weekly target met over the last 4 full or started weeks, counted from the first logged week. */
export function consistency(ws: Workout[], target: number) {
  if (!ws.length || !target) return null;
  const first = weekStart(ws.map(w => w.date).sort()[0]);
  const weeks = buckets(ws, 'week', 5).slice(0, 4).filter(b => b.from >= first);
  if (!weeks.length) return null;
  return Math.round((sum(weeks.map(b => Math.min(b.count, target))) / (weeks.length * target)) * 100);
}
export function goalProgress(g: Goal, ws: Workout[]) {
  const since = ws.filter(w => w.date >= g.start_date && (!g.deadline || w.date <= g.deadline));
  let current = g.current_value;
  if (g.kind === 'sessions') current = since.length;
  if (g.kind === 'volume') current = sum(since.map(volume));
  if (g.kind === 'distance') current = sum(since.map(w => w.distance_km || 0));
  if (g.kind === 'lift') current = lifts(ws).find(l => key(l.name) === key(g.exercise || ''))?.maxWeight ?? 0;
  const span = g.target - g.start_value;
  const pct = span === 0 ? 0 : Math.max(0, Math.min(100, Math.floor(((current - g.start_value) / span) * 100)));
  const left = g.deadline ? daysBetween(today(), g.deadline) : null;
  const total = g.deadline ? daysBetween(g.start_date, g.deadline) : 0;
  const expected = total > 0 ? Math.min(100, ((total - (left ?? 0)) / total) * 100) : null;
  const message = pct >= 100 ? 'Done. You did what you set out to do.' : left != null && left < 0 ? 'The deadline passed. Set a new date and keep the progress you made.'
    : expected != null && pct > 0 && pct >= expected ? 'Ahead of pace. Keep the same rhythm.' : expected != null && expected - pct > 25 ? 'Behind pace. One extra focused session this week helps.'
    : pct >= 75 ? 'Final stretch. You are close.' : pct >= 40 ? 'Solid progress. Stay with it.' : pct > 0 ? 'You have started. Consistency does the rest.' : 'Your first session toward this goal is the next step.';
  return { current, pct, left, message };
}
