import { goalProgress, records, sum, volume, weekStreak } from './lib/stats';
import type { Goal, Workout } from './lib/types';

export type Badge = { id: string; title: string; desc: string; glyph: string; cur: number; target: number; when?: string };
const nth = (ws: Workout[], n: number) => [...ws].sort((a, b) => a.date.localeCompare(b.date))[n - 1]?.date;
const mk = (id: string, title: string, desc: string, glyph: string, cur: number, target: number, when?: string): Badge => ({ id, title, desc, glyph, cur: Math.min(cur, target), target, when: cur >= target ? when : undefined });

/** Allt räknas ut av dina loggade pass och mål. Inget sparas separat. */
export function badges(ws: Workout[], goals: Goal[], medalLevel = -1): Badge[] {
  const n = ws.length, vol = sum(ws.map(volume)), weeks = weekStreak(ws), prs = records(ws).length, types = new Set(ws.map(w => w.type)).size;
  const byMonth: Record<string, number> = {}; ws.forEach(w => { const m = w.date.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + 1 });
  const bestMonth = Math.max(0, ...Object.values(byMonth)), done = goals.filter(g => goalProgress(g, ws).pct >= 100).length;
  return [
    mk('first', 'Första passet', 'Logga ditt första träningspass.', '1', n, 1, nth(ws, 1)),
    mk('w10', '10 pass', 'Genomför 10 träningspass.', '10', n, 10, nth(ws, 10)),
    mk('w25', '25 pass', 'Genomför 25 träningspass.', '25', n, 25, nth(ws, 25)),
    mk('w50', '50 pass', 'Genomför 50 träningspass.', '50', n, 50, nth(ws, 50)),
    mk('w100', '100 pass', 'Genomför 100 träningspass.', '100', n, 100, nth(ws, 100)),
    mk('pr1', 'Första personbästa', 'Slå ett av dina egna rekord.', 'PB', prs, 1),
    mk('pr10', '10 personbästa', 'Ha 10 olika personbästa.', 'PB', prs, 10),
    mk('wk2', '2 veckor i rad', 'Träna minst en gång per vecka i 2 veckor.', '2v', weeks, 2),
    mk('wk4', '4 veckor i rad', 'Träna minst en gång per vecka i 4 veckor.', '4v', weeks, 4),
    mk('wk12', '12 veckor i rad', 'Tre månader utan att missa en vecka.', '12v', weeks, 12),
    mk('month', 'Aktiv månad', 'Träna 8 gånger under en kalendermånad.', '8', bestMonth, 8),
    mk('goal', 'Mål uppnått', 'Nå ett av dina träningsmål.', '✓', done, 1),
    mk('vol10', '10 ton lyft', 'Lyft totalt 10 000 kg.', '10t', vol, 10000),
    mk('vol100', '100 ton lyft', 'Lyft totalt 100 000 kg.', '100t', vol, 100000),
    mk('mix', 'Allsidig', 'Logga 3 olika typer av träning.', '3', types, 3),
    mk('gold', 'Guldmedalj', 'Nå guld på en muskel i muskelbilden.', '★', medalLevel + 1, 4),
  ];
}
export const unlocked = (b: Badge[]) => b.filter(x => x.cur >= x.target);

/** Månadens utmaning: antal pass under innevarande månad mot veckomålet × 4. */
export function monthChallenge(ws: Workout[], weeklyTarget: number, month: string) {
  const target = Math.max(4, Math.round((weeklyTarget || 3) * 4)), days = new Set(ws.filter(w => w.date.startsWith(month)).map(w => w.date));
  return { target, cur: days.size };
}
