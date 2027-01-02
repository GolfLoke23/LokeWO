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

const SIDE = '<path d="M68 68 L52 82 L40 172"/><path d="M73 90 L77 126 L83 190"/><path d="M82 194 L80 326"/>';
const ARMS = '<ellipse cx="54" cy="112" rx="8" ry="18" transform="rotate(8 54 112)"/><ellipse cx="146" cy="112" rx="8" ry="18" transform="rotate(-8 146 112)"/>';
const FORE = '<ellipse cx="48" cy="154" rx="7" ry="20" transform="rotate(5 48 154)"/><ellipse cx="152" cy="154" rx="7" ry="20" transform="rotate(-5 152 154)"/>';
const SHO = '<ellipse cx="64" cy="80" rx="13" ry="12"/><ellipse cx="136" cy="80" rx="13" ry="12"/>';
const WAIST = '<ellipse cx="79" cy="150" rx="6" ry="20"/><ellipse cx="121" cy="150" rx="6" ry="20"/>';
const CALF = '<ellipse cx="87" cy="306" rx="9" ry="22"/><ellipse cx="113" cy="306" rx="9" ry="22"/>';
const PARTS: Record<string, [string, string][]> = {
  front: [['Bröst', '<ellipse cx="85" cy="100" rx="15" ry="14"/><ellipse cx="115" cy="100" rx="15" ry="14"/>'], ['Mage', '<rect x="86" y="118" width="28" height="60" rx="10"/>'], ['Midja', WAIST], ['Höger sida', SIDE], ['Biceps', ARMS], ['Underarmar', FORE], ['Axlar', SHO], ['Ben', '<ellipse cx="88" cy="236" rx="14" ry="42"/><ellipse cx="112" cy="236" rx="14" ry="42"/>'], ['Vader', CALF]],
  back: [['Midja', WAIST], ['Höger sida', '<g transform="translate(200 0) scale(-1 1)">' + SIDE + '</g>'], ['Rygg', '<path d="M100 62 L76 74 L80 132 Q100 152 120 132 L124 74 Z"/>'], ['Triceps', ARMS], ['Underarmar', FORE], ['Axlar', SHO], ['Rumpa', '<ellipse cx="89" cy="196" rx="14" ry="14"/><ellipse cx="111" cy="196" rx="14" ry="14"/>'], ['Ben', '<ellipse cx="88" cy="254" rx="13" ry="34"/><ellipse cx="112" cy="254" rx="13" ry="34"/>'], ['Vader', CALF]],
};
const BASE = '<g fill="#1a2036" stroke="#2b3150"><circle cx="100" cy="26" r="15"/><rect x="94" y="38" width="12" height="22" rx="5"/><path d="M72 68 Q100 58 128 68 L124 120 Q122 150 116 190 L84 190 Q78 150 76 120 Z"/></g><g stroke="#1a2036" stroke-linecap="round" fill="none"><path d="M58 82 L47 172" stroke-width="22"/><path d="M142 82 L153 172" stroke-width="22"/><path d="M88 192 L87 328" stroke-width="30"/><path d="M112 192 L113 328" stroke-width="30"/></g>';

function Body({ view, best, hot, id }: { view: 'front' | 'back'; best: Record<string, number>; hot: Set<string>; id: string }) {
  return <svg viewBox="0 0 200 340" role="img" aria-label={view === 'front' ? 'Framsida' : 'Baksida'}>
    <defs>{MEDALS.map((m, i) => <linearGradient key={i} id={id + i} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={m.c} /><stop offset="1" stopColor={m.c2} /></linearGradient>)}</defs>
    <g dangerouslySetInnerHTML={{ __html: BASE }} />
    {PARTS[view].map(([m, shapes]) => { const l = level(m, best[m] || 0), side = m === 'Höger sida';
      return <g key={m} className={'mus' + (hot.has(m) ? ' hot' : '')} fill={side ? 'none' : l < 0 ? '#2a3150' : `url(#${id}${l})`} stroke={side ? (l < 0 ? '#3a4370' : MEDALS[l].c) : 'none'} strokeWidth={side ? 5 : 0} strokeLinecap="round" dangerouslySetInnerHTML={{ __html: shapes }} />; })}
  </svg>;
}

export function MuscleMap({ ws, idp = 'm' }: { ws: Workout[]; idp?: string }) {
  const best = muscleBest(ws), since = addDays(today(), -6);
  const hot = new Set<string>(); ws.filter(w => w.date >= since).forEach(w => w.exercises.forEach(e => e.sets.length && musclesFor(e.name).forEach(m => hot.add(m))));
  const top = Object.keys(best).map(m => [m, level(m, best[m])] as const).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return <div className="mmap">
    <div className="figs"><figure><Body view="front" best={best} hot={hot} id={idp + 'f'} /><figcaption>Fram</figcaption></figure><figure><Body view="back" best={best} hot={hot} id={idp + 'b'} /><figcaption>Bak</figcaption></figure></div>
    <p className="muted small">{hot.size ? `Lyser: ${[...hot].join(', ').toLowerCase()} (tränat senaste 7 dagarna).` : 'Inget tränat de senaste 7 dagarna än.'}</p>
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
