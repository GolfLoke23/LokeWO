import React, { useEffect, useState } from 'react';
import type { App } from './app';
import { find } from './lib/exercises';
import { addDays, today } from './lib/stats';
import type { Workout } from './lib/types';

const MEDALS = [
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

// Anatomibilden (public/body.jpg, 1000x1250 i viewBox). Varje muskel är en överlagrad form som färgas med medaljfärgen.
const E = (cx: number, cy: number, rx: number, ry: number, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const FRONT: [string, string][] = [
  ['Bröst', E(385, 415, 92, 82, 6) + E(560, 415, 92, 82, -6)],
  ['Axlar', E(240, 385, 50, 52, -25) + E(705, 385, 50, 52, 25)],
  ['Biceps', E(235, 520, 40, 92, 10) + E(715, 520, 40, 92, -10)],
  ['Underarmar', E(172, 730, 38, 125, 18) + E(778, 730, 38, 125, -18)],
  ['Mage', E(472, 630, 62, 138)],
  ['Midja', E(352, 620, 38, 112, -8) + E(600, 620, 38, 112, 8)],
  ['Ben', E(372, 1000, 86, 165, -4) + E(570, 1000, 86, 165, 4)],
  ['Vader', E(335, 1210, 34, 38) + E(595, 1210, 34, 38)],
];
export const BACK_ONLY = ['Rygg', 'Triceps', 'Rumpa', 'Höger sida'];

function Body({ best, hot }: { best: Record<string, number>; hot: Set<string> }) {
  return <svg viewBox="0 0 1000 1250" role="img" aria-label="Kroppens muskler">
    <image className="bodyimg" href="body.jpg" width="1000" height="1250" />
    {FRONT.map(([m, shapes]) => { const l = level(m, best[m] || 0), on = l >= 0 || hot.has(m); if (!on) return null;
      const col = l >= 0 ? MEDALS[l].c : '#ff7a2f';
      return <g key={m} className={'mus' + (hot.has(m) ? ' hot' : '')} fill={col} stroke={col} strokeWidth="6" strokeOpacity=".9" fillOpacity=".55" dangerouslySetInnerHTML={{ __html: shapes }} />; })}
  </svg>;
}

export function MuscleMap({ ws, idp = 'm' }: { ws: Workout[]; idp?: string }) {
  const best = muscleBest(ws), since = addDays(today(), -6);
  const hot = new Set<string>(); ws.filter(w => w.date >= since).forEach(w => w.exercises.forEach(e => e.sets.length && musclesFor(e.name).forEach(m => hot.add(m))));
  const top = Object.keys(best).map(m => [m, level(m, best[m])] as const).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <div className="mmap">
    <div className="figs"><Body best={best} hot={hot} /></div>
    <p className="muted small">{hot.size ? `Lyser: ${[...hot].join(', ').toLowerCase()} (tränat senaste 7 dagarna).` : 'Inget tränat de senaste 7 dagarna än.'}</p>
    {BACK_ONLY.some(m => level(m, best[m] || 0) >= 0 || hot.has(m)) && <p className="muted small">Bakre muskler: {BACK_ONLY.filter(m => level(m, best[m] || 0) >= 0 || hot.has(m)).map(m => m.toLowerCase() + (level(m, best[m] || 0) >= 0 ? ' (' + MEDALS[level(m, best[m])].n + ')' : '')).join(', ')}</p>}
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
