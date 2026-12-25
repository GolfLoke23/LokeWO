import { Data, Plan } from './types';
import { addDays, buckets, consistency, fmt, goalProgress, lifts, today, daysBetween, weekStart, nice, sum } from './stats';
import { uid } from './store';

const GROUPS: [string, RegExp][] = [['Push', /bench|press(?!.*leg)|dip|push.?up|fly|tricep/i], ['Pull', /row|pull|chin|curl(?!.*leg)|lat |face/i], ['Legs', /squat|dead|lunge|leg|calf|hip|glute|rdl/i], ['Core', /plank|crunch|sit.?up|ab |core/i]];
const group = (n: string) => (/leg press|leg curl|deadlift/i.test(n) ? 'Legs' : GROUPS.find(([, r]) => r.test(n))?.[0] ?? 'Other');

export function weeklySummary({ workouts, profile }: Data) {
  const [prev, cur] = buckets(workouts, 'week', 2);
  if (!cur.count && !prev.count) return 'No sessions logged this week or last week, so there is nothing to summarise yet.';
  const line = (b: typeof cur) => `${b.count} session${b.count === 1 ? '' : 's'}, ${fmt(b.minutes)} min, ${fmt(b.volume)} kg volume, ${fmt(b.distance, 1)} km`;
  return `This week (from ${nice(cur.from)}): ${line(cur)}.\nLast week: ${line(prev)}.\nTarget: ${cur.count} of ${profile.weekly_target} sessions.${cur.count >= profile.weekly_target ? ' Target reached.' : ''}`;
}
export function analyse({ workouts, profile, goals }: Data) {
  const good: string[] = [], weak: string[] = [], tips: string[] = [];
  if (workouts.length < 3) return { good, weak, tips: ['Log at least 3 sessions and I can start spotting patterns. So far there is too little to judge.'] };
  const w = buckets(workouts, 'week', 9).slice(0, 8), recent = sum(w.slice(4).map(b => b.count)), before = sum(w.slice(0, 4).map(b => b.count));
  if (before && recent > before) good.push(`Frequency is up: ${recent} sessions in the last 4 full weeks vs ${before} before.`);
  if (before && recent < before) weak.push(`Frequency is down: ${recent} sessions in the last 4 full weeks vs ${before} before.`);
  const c = consistency(workouts, profile.weekly_target);
  if (c != null) (c >= 80 ? good : weak).push(`Consistency against your ${profile.weekly_target}/week target is ${c}%.`);
  const gap = daysBetween(workouts.map(x => x.date).sort().pop()!, today());
  if (gap >= 7) { weak.push(`${gap} days since your last logged session.`); tips.push('Restart with a short, easy session. Keep effort around 5 out of 10.') }
  const month = workouts.filter(x => x.date > addDays(today(), -28));
  const sets: Record<string, number> = {};
  month.forEach(x => x.exercises.forEach(e => (sets[group(e.name)] = (sets[group(e.name)] || 0) + e.sets.length)));
  const { Push = 0, Pull = 0, Legs = 0 } = sets;
  if (Push + Pull + Legs >= 12) {
    if (Push > Pull * 1.6) { weak.push(`Pushing outweighs pulling (${Push} vs ${Pull} sets in 28 days).`); tips.push('Add rows or pull-ups until pull sets roughly match push sets.') }
    if (Pull > Push * 1.6) weak.push(`Pulling outweighs pushing (${Pull} vs ${Push} sets in 28 days).`);
    if (Legs < (Push + Pull) * 0.3) { weak.push(`Legs get little work (${Legs} of ${Push + Pull + Legs} main sets).`); tips.push('Add one squat or hinge movement to two sessions per week.') }
  }
  lifts(workouts).slice(0, 8).forEach(l => {
    const h = l.history; if (h.length < 2 || !l.best) return;
    if (daysBetween(l.bestDate, today()) <= 28 && h[0].e1rm < l.best) good.push(`${l.name}: estimated 1RM up from ${fmt(h[0].e1rm)} to ${fmt(l.best)} kg.`);
    else if (h.filter(x => x.date > l.bestDate).length >= 3) { weak.push(`${l.name} has not improved since ${nice(l.bestDate)}.`); tips.push(`For ${l.name}: drop the weight about 10%, add reps for two weeks, then build back up.`) }
  });
  const hard = month.filter(x => x.rpe); if (hard.length >= 4 && sum(hard.map(x => x.rpe!)) / hard.length >= 8) { weak.push('Your average effort over 28 days is 8/10 or higher.'); tips.push('Plan an easier week: fewer sets, or stop 3 reps short of failure.') }
  goals.forEach(g => { const p = goalProgress(g, workouts); if (p.pct < 100 && p.left != null && p.left >= 0 && p.left <= 21) tips.push(`"${g.title}" is at ${p.pct}% with ${p.left} days left.`) });
  if (!tips.length) tips.push('Nothing stands out. Add a little weight or one rep on your main lifts each week.');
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
    const title = !training ? 'Rest day' : type === 'Strength' ? ['Full body A', 'Full body B', 'Full body C'][s % 3] : `${type}, easy to moderate`;
    if (training) s++;
    return { id: uid(), date, kind: training ? 'workout' : 'rest', type, title, notes: '', workout_id: null } as Plan;
  }).filter(p => !plans.some(x => x.date === p.date));
}
export function answer(q: string, d: Data): { text: string; plan?: Plan[] } {
  const a = analyse(d), list = (h: string, x: string[], none: string) => `${h}\n${x.length ? x.map(t => '• ' + t).join('\n') : none}`;
  if (/plan|next week|schedule/i.test(q)) { const plan = suggestWeek(d); return plan.length ? { text: `Here is a draft for next week, based on your weekly target and preferred training:\n${plan.map(p => `• ${nice(p.date)}: ${p.title}`).join('\n')}`, plan } : { text: 'Every day next week already has something planned. Edit it in the calendar.' } }
  if (/week|summary|summar/i.test(q)) return { text: weeklySummary(d) };
  if (/weak|missing|balance|problem/i.test(q)) return { text: list('Where to focus:', a.weak, 'I see no clear weakness in what you have logged.') };
  if (/progress|strong|improv(ed|ing)|doing/i.test(q)) return { text: list('What is going well:', a.good, 'Not enough history yet to confirm progress.') };
  if (/tip|improve|advice|better/i.test(q)) return { text: list('Suggestions:', a.tips, '') };
  if (/sleep|calorie|heart|hrv|recover|weight/i.test(q)) return { text: 'I only use your logged sessions, goals and weekly target. I do not read Apple Health values, so I cannot assess sleep, HRV, recovery or body weight. Heart rate and calories show only for sessions where you typed them in.' };
  return { text: 'In this offline mode I can handle: weekly summary, progress, weaknesses, suggestions, and planning next week. Try one of the buttons.' };
}
