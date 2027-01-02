import React, { useState } from 'react';
import type { App } from '../app';
import { badges, monthChallenge, unlocked, type Badge } from '../achievements';
import { level, muscleBest } from '../muscles';
import { nice, today } from '../lib/stats';
import { Card, Head, Seg } from '../ui';

export const Shield = ({ b, size = 64, locked }: { b: Badge; size?: number; locked?: boolean }) => <svg width={size} height={size * 1.12} viewBox="0 0 64 72" role="img" aria-label={b.title + (locked ? ', låst' : '')}>
  <path d="M32 3 L58 11 V38 C58 54 46 64 32 69 C18 64 6 54 6 38 V11 Z" fill={locked ? '#26272d' : '#2b2118'} stroke={locked ? '#3a3b42' : '#ff7a2f'} strokeWidth="3.5" strokeLinejoin="round" />
  <text x="32" y="43" textAnchor="middle" fontSize={b.glyph.length > 2 ? 17 : 22} fontWeight="700" fill={locked ? '#6b6c74' : '#f4f3f1'}>{locked ? '?' : b.glyph}</text></svg>;

function Ring({ pct }: { pct: number }) { const c = 2 * Math.PI * 17; return <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" stroke="#ffffff18" strokeWidth="5" fill="none" /><circle cx="22" cy="22" r="17" stroke="#ff7a2f" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 22 22)" /><text x="22" y="26" textAnchor="middle" fontSize="11" fontWeight="600" fill="#f4f3f1">{Math.round(pct * 100)}%</text></svg> }

export function Badges({ app }: { app: App }) {
  const { workouts: ws, goals, profile } = app.data, [tab, setTab] = useState<'badges' | 'challenge'>('badges'), [open, setOpen] = useState<Badge | null>(null);
  const best = muscleBest(ws), top = Math.max(-1, ...Object.keys(best).map(m => level(m, best[m])));
  const all = badges(ws, goals, top), got = unlocked(all), next = all.filter(b => b.cur < b.target).sort((a, b) => b.cur / b.target - a.cur / a.target).slice(0, 3);
  const month = today().slice(0, 7), ch = monthChallenge(ws, profile.weekly_target, month), days = new Set(ws.filter(w => w.date.startsWith(month)).map(w => w.date));
  return <>
    <Head eyebrow="Prestationer" strong={`${got.length} av ${all.length}`} soft="märken upplåsta." sub="Märkena räknas ut av din egen träning. Inget delas med någon."><Seg value={tab} set={setTab} options={[['badges', 'Märken'], ['challenge', 'Utmaning']]} /></Head>
    {tab === 'badges' ? <>
      {next.length > 0 && <Card title="Nästa märke"><ul className="list plain">{next.map(b => <li key={b.id} className="nextbadge"><Shield b={b} size={40} locked /><span><b>{b.title}</b><small className="muted">{b.desc} ({b.cur}/{b.target})</small></span><Ring pct={b.cur / b.target} /></li>)}</ul></Card>}
      <Card title="Alla märken"><div className="badgegrid">{all.map(b => { const on = b.cur >= b.target; return <button key={b.id} className={'badgecell' + (on ? ' on' : '')} onClick={() => setOpen(b)}><Shield b={b} locked={!on} /><b>{b.title}</b><small>{on ? (b.when ? nice(b.when, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Upplåst') : `${Math.round((b.cur / b.target) * 100)}%`}</small></button> })}</div></Card>
      {open && <Card title={open.title} aside={<button className="link" onClick={() => setOpen(null)}>Stäng</button>}><div className="center-col"><Shield b={open} size={88} locked={open.cur < open.target} /><p>{open.desc}</p><p className="muted">{open.cur >= open.target ? (open.when ? 'Upplåst ' + nice(open.when) : 'Upplåst') : `Du har ${open.cur} av ${open.target}.`}</p></div></Card>}
    </> : <Card title={`Månadens utmaning · ${new Date(month + '-01').toLocaleDateString('sv-SE', { month: 'long' })}`}>
      <p className="muted">Träna på {ch.target} olika dagar den här månaden.</p>
      <div className="challenge">{Array.from({ length: ch.target }, (_, i) => <i key={i} className={i < ch.cur ? 'on' : ''}>{i + 1}</i>)}</div>
      <p><b>{ch.cur}</b> av {ch.target} dagar{ch.cur >= ch.target ? ' · Utmaningen är klar! 🎉' : ` · ${ch.target - ch.cur} kvar`}</p>
      <p className="muted small">Målet är ditt veckomål ({profile.weekly_target}) gånger fyra. Du ändrar veckomålet i Profil.</p>
    </Card>}
  </>;
}
