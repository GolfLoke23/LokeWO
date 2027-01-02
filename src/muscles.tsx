import React, { useEffect, useState } from 'react';
import type { App } from './app';
import { find } from './lib/exercises';
import { addDays, fmt, today, volume } from './lib/stats';
import { TL } from './lib/types';
import type { Workout } from './lib/types';
import { Modal } from './ui';
import { badges, unlocked } from './achievements';

export const MEDALS = [
  { n: 'Trä', c: '#a9794a', c2: '#6e4a28' }, { n: 'Brons', c: '#e09a55', c2: '#9a5a22' }, { n: 'Silver', c: '#e4e9f4', c2: '#8f9ab5' },
  { n: 'Guld', c: '#ffd84a', c2: '#d99a00' }, { n: 'Platina', c: '#c9a6ff', c2: '#7c4dff' }, { n: 'Diamant', c: '#7df3ff', c2: '#1fb6ff' },
];
// Uppskattat 1RM (kg) som krävs per muskel: Trä, Brons, Silver, Guld, Platina, Diamant
const TIERS: Record<string, number[]> = {
  Bröst: [20, 40, 60, 90, 120, 150], Rygg: [30, 50, 80, 110, 140, 180], Axlar: [15, 30, 45, 65, 85, 105], Biceps: [10, 20, 30, 40, 55, 70],
  Triceps: [15, 30, 45, 60, 80, 100], Underarmar: [5, 10, 20, 30, 45, 60], Mage: [8, 12, 20, 30, 45, 60], Midja: [6, 10, 15, 20, 30, 40],
  'Höger sida': [6, 10, 15, 20, 30, 40], Ben: [30, 60, 90, 130, 170, 220], Rumpa: [30, 60, 100, 140, 180, 230], Vader: [20, 40, 70, 100, 140, 180],
};
const GROUP: Record<string, string[]> = { Bröst: ['Bröst'], Rygg: ['Rygg'], Ben: ['Ben'], Rumpa: ['Rumpa'], Axlar: ['Axlar'], Biceps: ['Biceps'], Triceps: ['Triceps'], 'Mage och core': ['Mage'], Underarmar: ['Underarmar'], Helkropp: ['Ben', 'Rygg', 'Axlar'] };
const GOLF: Record<string, string[]> = { 'dead bug': ['Mage'], 'upper lower rotation': ['Midja', 'Bröst'], 'resistansband mot golfsving': ['Höger sida'] };

export function musclesFor(name: string): string[] {
  const k = name.trim().toLowerCase();
  if (GOLF[k]) return GOLF[k];
  if (/vad(press|häv)|calf/.test(k)) return ['Vader'];
  const info = find(name); let m: string[];
  if (info) m = [...(GROUP[info.group] || [])];
  else {
    const rules: [string, RegExp][] = [['Underarmar', /handled|underarm|grepp/], ['Triceps', /triceps|pushdown|pannpress|dips/], ['Biceps', /curl|biceps/], ['Bröst', /bänk|bröst|flyes|armhäv/], ['Rygg', /rodd|chins|pull|rygg|latsdrag|marklyft/], ['Rumpa', /rump|glute|hip thrust/], ['Ben', /böj|squat|ben|utfall|lår|lunge/], ['Axlar', /axel|militär|sidolyft|shrug/], ['Mage', /mage|plank|crunch|sit-?up|core/]];
    const hit = rules.find(r => r[1].test(k)); m = hit ? [hit[0]] : [];
  }
  if (/marklyft|rumänsk/.test(k) && !m.includes('Rumpa')) m.push('Rumpa');
  if (/marklyft|rumänsk|raka ben/.test(k) && !m.includes('Ben')) m.push('Ben');
  if (/knäböj|squat|utfall|benpress/.test(k) && info?.group === 'Ben' && !m.includes('Rumpa')) m.push('Rumpa');
  return m;
}
const e1rm = (kg: number, reps: number) => (kg > 0 ? kg * (1 + reps / 30) : reps);
export function muscleBest(ws: Workout[]) {
  const t: Record<string, number> = {};
  ws.forEach(w => w.exercises.forEach(e => musclesFor(e.name).forEach((m, i) => e.sets.forEach(s => {
    const sc = e1rm(s.weight || 0, s.reps || 0) * (i === 0 ? 1 : 0.7); if (sc > (t[m] || 0)) t[m] = sc;
  }))));
  return t;
}
export const level = (m: string, sc: number) => { let l = -1; (TIERS[m] || []).forEach((x, i) => { if (sc >= x) l = i }); return l };

// Anatomibilderna (public/front.jpg och back.jpg, 680x1600). Varje muskel är en form som läggs ovanpå och färgas med medaljfärgen.
// Formerna ritas för vänster halva och speglas runt x=345; "c" betyder att formen ligger i mitten och inte speglas.
const E = (cx: number, cy: number, rx: number, ry: number, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const P = (d: string) => `<path d="${d}"/>`;
type Part = [string, string, boolean?];
const FRONT: Part[] = [
  ['Bröst', E(275, 410, 68, 56, 6)],
  ['Axlar', E(197, 352, 40, 48, -20)],
  ['Biceps', E(185, 462, 30, 72, 12)],
  ['Underarmar', E(162, 668, 30, 105, 13)],
  ['Mage', E(345, 565, 72, 92), true],
  ['Midja', E(252, 590, 24, 72, 8)],
  ['Ben', E(275, 965, 68, 170, 4)],
  ['Vader', E(292, 1295, 28, 118, 2)],
];
const BACK: Part[] = [
  ['Rygg', P('M345 225 L255 298 L300 335 L345 525 Z') + P('M220 470 L228 620 L300 690 L345 690 L345 540 L262 430 Z')],
  ['Axlar', E(177, 388, 40, 50, -15)],
  ['Triceps', E(172, 500, 30, 90, 8)],
  ['Underarmar', E(150, 695, 28, 95, 12)],
  ['Midja', E(296, 635, 42, 42, 0)],
  ['Rumpa', E(288, 785, 72, 72, 6)],
  ['Ben', E(272, 1015, 62, 160, 3)],
  ['Vader', E(285, 1265, 40, 75, 0)],
];
export const BACK_ONLY: string[] = [];
const Shapes = ({ part }: { part: Part }) => part[2] ? <g dangerouslySetInnerHTML={{ __html: part[1] }} /> : <><g dangerouslySetInnerHTML={{ __html: part[1] }} /><g transform="translate(690 0) scale(-1 1)" dangerouslySetInnerHTML={{ __html: part[1] }} /></>;

function Body({ best, hot }: { best: Record<string, number>; hot: Set<string> }) {
  return <svg viewBox="0 0 1360 1600" role="img" aria-label="Kroppens muskler, fram och bak">
    {(['front', 'back'] as const).map((view, i) => <g key={view} transform={`translate(${i * 680} 0)`}>
      <image href={view + '.webp'} width="680" height="1600" />
      {(view === 'front' ? FRONT : BACK).map(part => { const m = part[0], l = level(m, best[m] || 0); if (l < 0 && !hot.has(m)) return null;
        const col = l >= 0 ? MEDALS[l].c : '#ff7a2f';
        return <g key={m} className={'mus' + (hot.has(m) ? ' hot' : '')} fill={col} stroke={col} strokeWidth="7" strokeOpacity=".9" fillOpacity=".6"><Shapes part={part} /></g>; })}
    </g>)}
  </svg>;
}

export function MuscleMap({ ws, idp = 'm', only }: { ws: Workout[]; idp?: string; only?: Workout }) {
  const best = muscleBest(ws), since = addDays(today(), -6);
  const hot = new Set<string>(); (only ? [only] : ws.filter(w => w.date >= since)).forEach(w => w.exercises.forEach(e => e.sets.length && musclesFor(e.name).forEach(m => hot.add(m))));
  const top = Object.keys(best).map(m => [m, level(m, best[m])] as const).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <div className="mmap">
    <div className="figs"><Body best={best} hot={hot} /></div>
    <p className="muted small">{hot.size ? `Lyser: ${[...hot].join(', ').toLowerCase()}${only ? '.' : ' (tränat senaste 7 dagarna).'}` : only ? 'Inga muskler att visa för det här passet.' : 'Inget tränat de senaste 7 dagarna än.'}</p>
    {top.length > 0 && <div className="medals">{top.map(([m, l]) => <span key={m} style={{ borderColor: MEDALS[l].c, color: MEDALS[l].c }}>{m} · {MEDALS[l].n}</span>)}</div>}
  </div>;
}

export function Welcome({ app }: { app: App }) {
  const [open, setOpen] = useState(() => { try { return !sessionStorage.getItem('fos.welcomed') } catch { return true } });
  const close = () => { try { sessionStorage.setItem('fos.welcomed', '1') } catch {} setOpen(false) };
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [open]);
  if (!open) return null;
  const { workouts: ws, profile } = app.data, name = profile.name.trim().split(/\s+/)[0], last = [...ws].sort((a, b) => b.date.localeCompare(a.date))[0];
  const days = last ? Math.round((Date.parse(today()) - Date.parse(last.date)) / 864e5) : null;
  const sub = !last ? 'Logga ditt första pass så börjar musklerna lysa.' : days === 0 ? 'Du har tränat idag. Bra jobbat!' : days === 1 ? 'Senaste passet var igår.' : `Senaste passet var för ${days} dagar sedan.`;
  return <div className="welcome" role="dialog" aria-modal="true" aria-label="Välkommen tillbaka">
    <div className="wbox"><p className="eyebrow">Välkommen tillbaka{name ? ',' : ''}</p><h2>{name || 'Level Up'}</h2><p className="muted">{sub}</p>
      <MuscleMap ws={ws} idp="w" /><button className="btn block" onClick={close} autoFocus>Kör igång</button></div>
  </div>;
}

/** Sammanfattning som visas direkt efter att ett pass sparats. */
export function Summary({ w, before, goals = [], close }: { w: Workout; before: Workout[]; goals?: import('./lib/types').Goal[]; close: () => void }) {
  const after = [...before, w], sets = w.exercises.reduce((n, e) => n + e.sets.length, 0), vol = volume(w);
  const b0 = muscleBest(before), b1 = muscleBest(after);
  const medals = Object.keys(b1).map(m => [m, level(m, b0[m] || 0), level(m, b1[m])] as const).filter(x => x[2] > x[1]);
  const trained = new Set<string>(); w.exercises.forEach(e => e.sets.length && musclesFor(e.name).forEach(m => trained.add(m)));
  const pbs = w.exercises.map(e => {
    const prior = before.flatMap(x => x.exercises).filter(x => x.name.trim().toLowerCase() === e.name.trim().toLowerCase()).flatMap(x => x.sets);
    const top = Math.max(0, ...e.sets.map(s => s.weight || 0)), was = Math.max(0, ...prior.map(s => s.weight || 0));
    return top > 0 && prior.length && top > was ? `${e.name}: ${fmt(top, 1)} kg (förut ${fmt(was, 1)} kg)` : null;
  }).filter(Boolean) as string[];
  const top = (ws: Workout[]) => Math.max(-1, ...Object.values(muscleBest(ws)).map((_, i) => -1), ...Object.entries(muscleBest(ws)).map(([m, v]) => level(m, v)));
  const newBadges = unlocked(badges(after, goals, top(after))).filter(b => !unlocked(badges(before, goals, top(before))).some(x => x.id === b.id));
  const stat = (label: string, value: string) => <div className="sumstat"><b>{value}</b><span>{label}</span></div>;
  return <Modal title="Bra jobbat! 💪" close={close}>
    <p className="muted">{w.title || TL[w.type]} · {TL[w.type] || w.type}</p>
    <div className="sumstats">{w.duration_min ? stat('Minuter', String(w.duration_min)) : null}{w.exercises.length ? stat('Övningar', String(w.exercises.length)) : null}{sets ? stat('Set', String(sets)) : null}{vol ? stat('Volym kg', fmt(vol)) : null}{w.distance_km ? stat('Kilometer', fmt(w.distance_km, 2)) : null}</div>
    {(pbs.length > 0 || medals.length > 0 || newBadges.length > 0) && <ul className="sumwins">{newBadges.map(b => <li key={b.id}>🛡️ Nytt märke · {b.title}</li>)}{pbs.map(t => <li key={t}>🏅 Nytt personbästa · {t}</li>)}{medals.map(([m, , l]) => <li key={m} style={{ color: MEDALS[l].c }}>★ Ny medalj · {m}: {MEDALS[l].n}</li>)}</ul>}
    {w.exercises.length > 0 && <><h3 className="sect">Det här tränade du</h3><ul className="list plain sumex">{w.exercises.map((e, i) => <li key={i}><div className="row"><b>{e.name}</b><em>{e.sets.length} set</em></div><small className="muted">{e.sets.map(s => `${s.reps ?? '–'}×${s.weight ?? 0}`).join('  ·  ') || 'Inga set loggade'}</small></li>)}</ul></>}
    {w.exercises.length > 0 && <><h3 className="sect">Musklerna du tränade</h3><MuscleMap ws={after} idp="s" only={w} />
      {trained.size > 0 && <p className="muted small">{[...trained].join(', ')}</p>}</>}
    <button className="btn block" onClick={close} autoFocus>Klart</button>
  </Modal>;
}
