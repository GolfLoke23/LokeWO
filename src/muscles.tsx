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
// Baksidan är ritad för hand (ingen bild finns), vänster halva speglas runt x=475.
const BP = (d: string) => `<path d="${d}"/>`;
const BACK: [string, string][] = [
  ['Rygg', BP('M475 240 L372 292 L318 352 L400 470 L475 560 Z') + BP('M318 385 Q285 500 338 610 L475 690 L475 575 L405 480 Z')],
  ['Axlar', E(262, 385, 52, 55, -20)],
  ['Triceps', E(232, 530, 40, 95, 10)],
  ['Underarmar', E(172, 730, 36, 125, 18)],
  ['Midja', E(390, 735, 48, 60, 10)],
  ['Rumpa', E(405, 865, 78, 72, 8)],
  ['Ben', E(392, 1050, 72, 150, 2)],
  ['Vader', E(375, 1205, 36, 52)],
];
const BODY_BACK = E(475, 105, 62, 78) + BP('M440 170 L510 170 L520 250 L430 250 Z') + BP('M475 40 C420 40 410 120 425 170 C428 200 420 225 395 245 C340 265 290 290 262 330 C225 380 230 470 205 560 C185 650 140 760 135 800 C150 830 200 830 225 770 C255 700 280 610 300 560 C315 640 330 720 345 780 C320 860 320 950 340 1050 C335 1130 330 1200 335 1250 L470 1250 L475 900 Z') + '<g transform="translate(950 0) scale(-1 1)">' + BP('M475 40 C420 40 410 120 425 170 C428 200 420 225 395 245 C340 265 290 290 262 330 C225 380 230 470 205 560 C185 650 140 760 135 800 C150 830 200 830 225 770 C255 700 280 610 300 560 C315 640 330 720 345 780 C320 860 320 950 340 1050 C335 1130 330 1200 335 1250 L470 1250 L475 900 Z') + '</g>';
export const BACK_ONLY: string[] = [];

function Mirror({ html }: { html: string }) { return <><g dangerouslySetInnerHTML={{ __html: html }} /><g transform="translate(950 0) scale(-1 1)" dangerouslySetInnerHTML={{ __html: html }} /></>; }
function BodyBack({ best, hot }: { best: Record<string, number>; hot: Set<string> }) {
  return <svg viewBox="0 0 1000 1250" role="img" aria-label="Kroppens muskler, baksidan">
    <g fill="#8e9298" stroke="#555a62" strokeWidth="4" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: BODY_BACK }} />
    <g fill="#a9adb3" stroke="#6a6f77" strokeWidth="3"><g dangerouslySetInnerHTML={{ __html: '' }} />{BACK.map(([m, h]) => <g key={m}><Mirror html={h} /></g>)}</g>
    {BACK.map(([m, h]) => { const l = level(m, best[m] || 0); if (l < 0 && !hot.has(m)) return null; const col = l >= 0 ? MEDALS[l].c : '#ff7a2f';
      return <g key={m + 'o'} className={'mus' + (hot.has(m) ? ' hot' : '')} fill={col} stroke={col} strokeWidth="6" strokeOpacity=".9" fillOpacity=".55"><Mirror html={h} /></g>; })}
  </svg>;
}


function Body({ best, hot }: { best: Record<string, number>; hot: Set<string> }) {
  return <svg viewBox="0 0 1000 1250" role="img" aria-label="Kroppens muskler">
    <image className="bodyimg" href="body.jpg" width="1000" height="1250" />
    {FRONT.map(([m, shapes]) => { const l = level(m, best[m] || 0), on = l >= 0 || hot.has(m); if (!on) return null;
      const col = l >= 0 ? MEDALS[l].c : '#ff7a2f';
      return <g key={m} className={'mus' + (hot.has(m) ? ' hot' : '')} fill={col} stroke={col} strokeWidth="6" strokeOpacity=".9" fillOpacity=".55" dangerouslySetInnerHTML={{ __html: shapes }} />; })}
  </svg>;
}

export function MuscleMap({ ws, idp = 'm' }: { ws: Workout[]; idp?: string }) {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const best = muscleBest(ws), since = addDays(today(), -6);
  const hot = new Set<string>(); ws.filter(w => w.date >= since).forEach(w => w.exercises.forEach(e => e.sets.length && musclesFor(e.name).forEach(m => hot.add(m))));
  const top = Object.keys(best).map(m => [m, level(m, best[m])] as const).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <div className="mmap">
    <div className="figs">{side === 'front' ? <Body best={best} hot={hot} /> : <BodyBack best={best} hot={hot} />}</div>
    <div className="sides" role="tablist">{([['front', 'Framsida'], ['back', 'Baksida']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={side === k} className={side === k ? 'on' : ''} onClick={() => setSide(k)}>{l}</button>)}</div>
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
