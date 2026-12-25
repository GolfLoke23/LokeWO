import { Data, Plan, SESSION, TL } from './types';
import { find } from './exercises';
import { addDays, buckets, consistency, fmt, goalProgress, lifts, today, daysBetween, weekStart, nice, sum } from './stats';
import { uid } from './store';

const GROUPS: [string, RegExp][] = [['Push', /bench|press(?!.*leg)|dip|push.?up|fly|tricep/i], ['Pull', /row|pull|chin|curl(?!.*leg)|lat |face/i], ['Legs', /squat|dead|lunge|leg|calf|hip|glute|rdl/i], ['Core', /plank|crunch|sit.?up|ab |core/i]];
const BY_GROUP: Record<string, string> = { Bröst: 'Push', Axlar: 'Push', Triceps: 'Push', Rygg: 'Pull', Biceps: 'Pull', Ben: 'Legs', Rumpa: 'Legs', 'Mage och core': 'Core' };
const group = (n: string) => BY_GROUP[find(n)?.group ?? ''] ?? (/leg press|leg curl|deadlift|marklyft|bencurl|benpress|knäböj/i.test(n) ? 'Legs' : GROUPS.find(([, r]) => r.test(n))?.[0] ?? 'Other');

export function weeklySummary({ workouts, profile }: Data) {
  const [prev, cur] = buckets(workouts, 'week', 2);
  if (!cur.count && !prev.count) return 'Inga pass den här eller förra veckan, så det finns inget att sammanfatta än.';
  const line = (b: typeof cur) => `${b.count} pass, ${fmt(b.minutes)} min, ${fmt(b.volume)} kg volym, ${fmt(b.distance, 1)} km`;
  return `Den här veckan (från ${nice(cur.from)}): ${line(cur)}.\nFörra veckan: ${line(prev)}.\nMål: ${cur.count} av ${profile.weekly_target} pass.${cur.count >= profile.weekly_target ? ' Målet nått.' : ''}`;
}
export function analyse({ workouts, profile, goals }: Data) {
  const good: string[] = [], weak: string[] = [], tips: string[] = [];
  if (workouts.length < 3) return { good, weak, tips: ['Logga minst 3 pass så kan jag börja se mönster. Än finns det för lite.'] };
  const w = buckets(workouts, 'week', 9).slice(0, 8), recent = sum(w.slice(4).map(b => b.count)), before = sum(w.slice(0, 4).map(b => b.count));
  if (before && recent > before) good.push(`Du tränar oftare: ${recent} pass senaste 4 hela veckorna mot ${before} innan.`);
  if (before && recent < before) weak.push(`Du tränar mer sällan: ${recent} pass senaste 4 hela veckorna mot ${before} innan.`);
  const c = consistency(workouts, profile.weekly_target);
  if (c != null) (c >= 80 ? good : weak).push(`Regelbundenhet mot målet ${profile.weekly_target} pass i veckan: ${c} %.`);
  const gap = daysBetween(workouts.map(x => x.date).sort().pop()!, today());
  if (gap >= 7) { weak.push(`${gap} dagar sedan senaste passet.`); tips.push('Starta om med ett kort, lätt pass. Ansträngning runt 5 av 10.') }
  const month = workouts.filter(x => x.date > addDays(today(), -28));
  const sets: Record<string, number> = {};
  month.forEach(x => x.exercises.forEach(e => (sets[group(e.name)] = (sets[group(e.name)] || 0) + e.sets.length)));
  const { Push = 0, Pull = 0, Legs = 0 } = sets;
  if (Push + Pull + Legs >= 12) {
    if (Push > Pull * 1.6) { weak.push(`Mer press än drag (${Push} mot ${Pull} set på 28 dagar).`); tips.push('Lägg till rodd eller chins tills dragseten matchar pressen.') }
    if (Pull > Push * 1.6) weak.push(`Mer drag än press (${Pull} mot ${Push} set på 28 dagar).`);
    if (Legs < (Push + Pull) * 0.3) { weak.push(`Benen får lite träning (${Legs} av ${Push + Pull + Legs} set).`); tips.push('Lägg in knäböj eller marklyft på två pass i veckan.') }
  }
  lifts(workouts).slice(0, 8).forEach(l => {
    const h = l.history; if (h.length < 2 || !l.best) return;
    if (daysBetween(l.bestDate, today()) <= 28 && h[0].e1rm < l.best) good.push(`${l.name}: uppskattat 1RM har ökat från ${fmt(h[0].e1rm)} till ${fmt(l.best)} kg.`);
    else if (h.filter(x => x.date > l.bestDate).length >= 3) { weak.push(`${l.name} har stått still sedan ${nice(l.bestDate)}.`); tips.push(`${l.name}: sänk vikten cirka 10 %, kör fler reps i två veckor och bygg upp igen.`) }
  });
  const hard = month.filter(x => x.rpe); if (hard.length >= 4 && sum(hard.map(x => x.rpe!)) / hard.length >= 8) { weak.push('Din snittansträngning på 28 dagar är 8 av 10 eller mer.'); tips.push('Planera en lättare vecka: färre set, eller sluta 3 reps före max.') }
  goals.forEach(g => { const p = goalProgress(g, workouts); if (p.pct < 100 && p.left != null && p.left >= 0 && p.left <= 21) tips.push(`”${g.title}” är på ${p.pct} % med ${p.left} dagar kvar.`) });
  if (!tips.length) tips.push('Inget sticker ut. Öka lite vikt eller en rep på basövningarna varje vecka.');
  return { good, weak, tips };
}
export function suggestWeek({ profile, plans, workouts }: Data): Plan[] {
  const n = Math.max(1, Math.min(6, profile.weekly_target));
  const sports = profile.sports.length ? profile.sports : [...new Set(workouts.map(w => w.type))];
  const pool = sports.length ? sports : ['Strength', 'Run', 'Mobility'];
  const days = [[0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]][n - 1];
  const start = addDays(weekStart(today()), 7); let s = 0;
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i), training = days.includes(i), type = training ? pool[s % pool.length] : '';
    const title = !training ? 'Vilodag' : type === 'Strength' ? ['Helkropp A', 'Helkropp B', 'Helkropp C'][s % 3] : `${TL[type]}, lugnt till medel`;
    if (training) s++;
    return { id: uid(), date, kind: training ? 'workout' : 'rest', type, title, notes: '', workout_id: null } as Plan;
  }).filter(p => !plans.some(x => x.date === p.date));
}
export function answer(q: string, d: Data): { text: string; plan?: Plan[] } {
  const a = analyse(d), list = (h: string, x: string[], none: string) => `${h}\n${x.length ? x.map(t => '• ' + t).join('\n') : none}`;
  if (/planera|plan|nästa vecka|schema/i.test(q)) { const plan = suggestWeek(d); return plan.length ? { text: `Förslag för nästa vecka utifrån veckomålet och träningen du gillar:\n${plan.map(p => `• ${nice(p.date)}: ${p.title}`).join('\n')}`, plan } : { text: 'Nästa vecka är redan fullplanerad. Ändra i kalendern.' } }
  if (/vecka|veckan|sammanfatt/i.test(q)) return { text: weeklySummary(d) };
  if (/svag|saknas|balans|problem/i.test(q)) return { text: list('Fokusera på:', a.weak, 'Jag ser ingen tydlig svaghet i det du loggat.') };
  if (/går bra|framsteg|stark|utveckl/i.test(q)) return { text: list('Det här går bra:', a.good, 'För lite historik för att bekräfta framsteg.') };
  if (/tips|bättre|förbättr|råd/i.test(q)) return { text: list('Förslag:', a.tips, '') };
  if (/sömn|sova|kalori|puls|hrv|återhämt|vikt/i.test(q)) return { text: 'Jag använder bara dina loggade pass, mål och veckomål. Jag läser inte Apple Hälsa, så jag kan inte bedöma sömn, HRV, återhämtning eller vikt.' };
  return { text: 'Jag kan göra veckosammanfattning, framsteg, svagheter, förslag och planera nästa vecka. Prova någon av knapparna.' };
}
