import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const P: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z', train: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12', stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', goal: 'M5 21V4h13l-3 4 3 4H5', coach: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z', me: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  trophy: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 2 4 4 4M16 6h4c0 3-2 4-4 4M12 13v4M8 20h8M10 17h4v3h-4z',
  plus: 'M12 5v14M5 12h14', menu: 'M4 7h16M4 12h16M4 17h16', bell: 'M6 16V11a6 6 0 1112 0v5l2 2H4zM10 21h4', x: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
};
export const Icon = ({ n, s = 20 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n]} /></svg>;

export const Card = ({ title, aside, children, className = '' }: any) => <section className={'card ' + className}>{(title || aside) && <header><h3>{title}</h3><div>{aside}</div></header>}{children}</section>;
export const Head = ({ eyebrow, strong, soft, sub, children }: any) => <div className="head"><div><p className="eyebrow">{eyebrow}</p><h1>{strong} <span>{soft}</span></h1>{sub && <p className="sub">{sub}</p>}</div><div className="actions">{children}</div></div>;
export const Empty = ({ title, children }: any) => <div className="empty"><b>{title}</b><div>{children}</div></div>;
export const Stat = ({ label, value, unit, note }: any) => <div className="card stat"><p>{label}</p><b>{value}{unit && value !== '—' && <small> {unit}</small>}</b><span>{note}</span></div>;
export const Seg = ({ value, set, options }: { value: string; set: (v: any) => void; options: [string, string][] }) => <div className="seg">{options.map(([v, l]) => <button type="button" key={v} className={v === value ? 'on' : ''} onClick={() => set(v)}>{l}</button>)}</div>;
export const Bar = ({ pct }: { pct: number }) => <div className="progress"><i style={{ width: pct + '%' }} /></div>;
export const Field = ({ label, children, wide }: any) => <label className={'field' + (wide ? ' wide' : '')}><span>{label}</span>{children}</label>;

export function Modal({ title, close, children }: any) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', f); document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', f); document.body.style.overflow = '' } }, []);
  // Portal: inside <main> the sheet would sit underneath the bottom menu.
  return createPortal(<div className="veil"><div className="modal" role="dialog" aria-label={title}><header><h2>{title}</h2><button className="icon" onClick={close} aria-label="Stäng"><Icon n="x" /></button></header>{children}</div></div>, document.querySelector('[data-theme]') || document.body);
}
/** Two-step delete button: first tap arms, second tap confirms. */
export function Danger({ onConfirm, label = 'Ta bort' }: { onConfirm: () => void; label?: string }) {
  const [armed, set] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => set(false), 3500); return () => clearTimeout(t) }, [armed]);
  return <button type="button" className={'btn ghost danger' + (armed ? ' armed' : '')} onClick={() => (armed ? (set(false), onConfirm()) : set(true))}>{armed ? 'Tryck igen för att bekräfta' : label}</button>;
}
/** Form with busy state and inline error. */
export function Form({ onSubmit, children, submit = 'Spara', extra }: any) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return <form onSubmit={async e => { e.preventDefault(); if (busy) return; setBusy(true); setErr(''); try { await onSubmit() } catch (x: any) { setErr(x.message) } setBusy(false) }}>
    {children}{err && <p className="error" role="alert">{err}</p>}
    <div className="formfoot">{extra}<button className="btn" disabled={busy}>{busy ? 'Sparar…' : submit}</button></div></form>;
}

/* ---------- charts ---------- */
type Pt = { label: string; value: number };
const round = (v: number) => v.toLocaleString('sv-SE', { maximumFractionDigits: 1 });
export function Bars({ data, unit, h = 180 }: { data: Pt[]; unit: string; h?: number }) {
  const [hover, set] = useState<number | null>(null); const max = Math.max(...data.map(d => d.value), 0);
  if (!max) return <Empty title="Ingen data än">Loggade pass visas här.</Empty>;
  const peak = data.findIndex(d => d.value === max), i = hover ?? data.length - 1;
  return <div className="chart"><p className="readout"><b>{round(data[i].value)}</b> {unit} <span>· {data[i].label}</span></p>
    <div className="bars" style={{ height: h }} onMouseLeave={() => set(null)}>{data.map((d, k) => <button key={k} className={(k === peak ? 'peak ' : '') + (k === i ? 'on' : '')} onMouseEnter={() => set(k)} onClick={() => set(k)} aria-label={`${d.label}: ${round(d.value)} ${unit}`}><i style={{ height: Math.max(d.value ? 3 : 1, (d.value / max) * 100) + '%', animationDelay: k * 30 + 'ms' }} /></button>)}</div>
    <div className="axis"><span>{data[0].label}</span><span>{data[Math.floor(data.length / 2)].label}</span><span>{data[data.length - 1].label}</span></div></div>;
}
export function Line({ data, unit, h = 200 }: { data: Pt[]; unit: string; h?: number }) {
  const [hover, set] = useState<number | null>(null);
  if (!data.length) return <Empty title="Ingen data än">Logga några gånger för att se en trend.</Empty>;
  const vals = data.map(d => d.value), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo || hi || 1) * 0.15;
  const x = (k: number) => (data.length === 1 ? 300 : 8 + (k / (data.length - 1)) * 584), y = (v: number) => h - 10 - ((v - lo + pad) / (hi - lo + 2 * pad)) * (h - 20);
  const path = data.map((d, k) => `${k ? 'L' : 'M'}${x(k)},${y(d.value)}`).join(''), i = Math.min(hover ?? data.length - 1, data.length - 1);
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); set(Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))))) };
  return <div className="chart"><p className="readout"><b>{round(data[i].value)}</b> {unit} <span>· {data[i].label}</span></p>
    <svg viewBox={`0 0 600 ${h}`} style={{ width: '100%', height: h, touchAction: 'pan-y' }} preserveAspectRatio="none" onPointerMove={move} onPointerDown={move}>
      <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff7a2f" stopOpacity=".35" /><stop offset="1" stopColor="#ff7a2f" stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75].map(g => <line key={g} x1="0" x2="600" y1={h * g} y2={h * g} stroke="#fff" strokeOpacity=".07" />)}
      {data.length > 1 && <><path d={`${path}L${x(data.length - 1)},${h}L${x(0)},${h}Z`} fill="url(#fill)" /><path d={path} fill="none" stroke="#ff7a2f" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></>}
      <line x1={x(i)} x2={x(i)} y1="0" y2={h} stroke="#fff" strokeOpacity=".4" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
      <path d={`M${x(i)},${y(data[i].value)}h.01`} stroke="#fff" strokeWidth="10" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg><div className="axis"><span>{data[0].label}</span>{data.length > 1 && <span>{data[data.length - 1].label}</span>}</div></div>;
}
export function Ring({ pct, label, sub }: { pct: number; label: string; sub: string }) {
  const c = 2 * Math.PI * 52;
  return <div className="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="#ffffff18" strokeWidth="11" fill="none" /><circle className="arc" cx="60" cy="60" r="52" stroke="#ff7a2f" strokeWidth="11" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))} transform="rotate(-90 60 60)" opacity={pct ? 1 : 0} /></svg><div><b>{label}</b><span>{sub}</span></div></div>;
}
export function Heatmap({ days, today, addDays, start, nice }: any) {
  const [sel, set] = useState<string | null>(null);
  const cells = Array.from({ length: 53 * 7 }, (_, i) => addDays(start, i));
  const info = (d: string) => { const v = days[d]; return `${nice(d)}: ${v ? `${v.n} pass, ${v.min} min` : 'inget pass'}` };
  return <div className="chart"><p className="readout"><span>{sel ? info(sel) : 'Tryck på en ruta för detaljer'}</span></p>
    <div className="heatwrap" ref={el => { if (el && !sel) el.scrollLeft = el.scrollWidth }}><div className="heat">{cells.map(d => <button key={d} disabled={d > today} aria-label={info(d)} title={info(d)} onClick={() => set(d)} className={d > today ? 'future' : days[d] ? 'l' + (days[d].min >= 75 ? 4 : days[d].min >= 45 ? 3 : days[d].min >= 20 ? 2 : 1) : ''} />)}</div></div></div>;
}
