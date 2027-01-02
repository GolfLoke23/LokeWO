import React, { useState } from 'react';
import type { App } from '../app';
import { addDays, buckets, consistency, fmt, goalProgress, iso, nice, parseDay, records, sum, today, volume, weekStart, weekStreak } from '../lib/stats';
import { TL } from '../lib/types';
import { MuscleMap } from '../muscles';
import { Bars, Bar, Card, Empty, Head, Heatmap, Ring, Seg, Stat } from '../ui';


/** Mjuk areakurva över vecko-/månadsvärden. */
export function Area({ data, unit }: { data: { label: string; value: number }[]; unit: string }) {
  const W = 600, H = 200, pad = 18, max = Math.max(1, ...data.map(d => d.value));
  const pts = data.map((d, i) => [pad + (i * (W - pad * 2)) / Math.max(1, data.length - 1), H - 28 - (d.value / max) * (H - 70)] as const);
  const line = pts.map((p, i) => { if (!i) return `M${p[0]} ${p[1]}`; const q = pts[i - 1], cx = (q[0] + p[0]) / 2; return `C${cx} ${q[1]} ${cx} ${p[1]} ${p[0]} ${p[1]}` }).join(' ');
  const top = data.reduce((a, d, i) => (d.value > data[a].value ? i : a), 0);
  return <svg className="area" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Utveckling, högst ${fmt(max)} ${unit}`}>
    <defs><linearGradient id="areag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff7a2f" stopOpacity=".55" /><stop offset="1" stopColor="#ff7a2f" stopOpacity="0" /></linearGradient></defs>
    <path d={`${line} L${pts[pts.length - 1][0]} ${H - 28} L${pts[0][0]} ${H - 28} Z`} fill="url(#areag)" /><path d={line} fill="none" stroke="#ff7a2f" strokeWidth="2.5" strokeLinecap="round" />
    {data[top].value > 0 && <g><circle cx={pts[top][0]} cy={pts[top][1]} r="5" fill="#ff7a2f" /><text x={pts[top][0]} y={pts[top][1] - 12} textAnchor="middle" fill="#f4f3f1" fontSize="14">{fmt(data[top].value)} {unit}</text></g>}
    <text x={pad} y={H - 6} fill="#a9a9ae" fontSize="12">{data[0].label}</text><text x={W - pad} y={H - 6} textAnchor="end" fill="#a9a9ae" fontSize="12">{data[data.length - 1].label}</text>
  </svg>;
}
function MiniRing({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 22;
  return <svg className="miniring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="22" stroke="#ffffff18" strokeWidth="6" fill="none" /><circle cx="28" cy="28" r="22" stroke="#ff7a2f" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, pct)))} transform="rotate(-90 28 28)" /><text x="28" y="32" textAnchor="middle" fill="#f4f3f1" fontSize="12" fontWeight="600">{Math.round(Math.min(1, Math.max(0, pct)) * 100)}%</text></svg>;
}
function MonthCard({ app, days }: { app: App; days: Record<string, { n: number; min: number }> }) {
  const [off, setOff] = useState(0), t = parseDay(today()), first = new Date(t.getFullYear(), t.getMonth() + off, 1), lead = (first.getDay() + 6) % 7, n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const planned = new Set(app.data.plans.filter(p => p.kind === 'workout' && !p.workout_id).map(p => p.date));
  const all = Array.from({ length: n }, (_, i) => iso(new Date(first.getFullYear(), first.getMonth(), i + 1))), cells = [...Array(lead).fill(null), ...all];
  const act = all.filter(d => days[d]), passes = act.reduce((x, d) => x + days[d].n, 0), mins = act.reduce((x, d) => x + days[d].min, 0);
  return <Card title="Aktivitet" className="mini-cal" aside={<button className="link" onClick={() => app.go('cal')}>Kalender</button>}>
    <div className="monthnav"><button type="button" className="icon" aria-label="Föregående månad" onClick={() => setOff(off - 1)}>‹</button><b>{first.toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' })}</b>
      <button type="button" className="icon" aria-label="Nästa månad" disabled={off >= 0} onClick={() => setOff(off + 1)}>›</button></div>
    <div className="mcal">{['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((l, i) => <i key={i} className="dow">{l}</i>)}
      {cells.map((d, i) => d ? <button key={i} type="button" onClick={() => app.go('cal')} aria-label={nice(d) + (days[d] ? `, ${days[d].n} pass` : '')} className={(days[d] ? 'done ' : '') + (planned.has(d) ? 'plan ' : '') + (d === today() ? 'now' : '')}>{Number(d.slice(8))}</button> : <i key={i} />)}</div>
    <div className="msum"><div><b>{act.length}</b><span>Aktiva dagar</span></div><div><b>{passes}</b><span>Pass</span></div><div><b>{mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60}` : mins}{mins < 60 && <small> min</small>}</b><span>Total tid</span></div></div></Card>;
}

export function Dashboard({ app }: { app: App }) {
  const { workouts: ws, profile, goals, plans } = app.data; const [metric, setMetric] = useState<'count' | 'volume' | 'minutes' | 'distance'>('count');
  const weeks = buckets(ws, 'week', 12), cur = weeks[11], cons = consistency(ws, profile.weekly_target);
  const last28 = ws.filter(w => w.date > addDays(today(), -28));
  const hr = last28.filter(w => w.avg_hr), kcal = last28.filter(w => w.calories), pr = records(ws).sort((a, b) => b.date.localeCompare(a.date));
  const days: any = {}; ws.forEach(w => { const d = (days[w.date] ??= { n: 0, min: 0 }); d.n++; d.min += w.duration_min || 0 });
  const left = Math.max(0, profile.weekly_target - cur.count), next = plans.filter(p => p.date >= today() && p.kind === 'workout' && !p.workout_id).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const units = { count: 'pass', volume: 'kg', minutes: 'min', distance: 'km' };
  const name = profile.name.trim().split(/\s+/)[0], recent = [...ws].sort((a, b) => b.date.localeCompare(a.date)), show = recent.slice(0, 6), maxMin = Math.max(1, ...show.map(w => w.duration_min || 0));
  const byType: Record<string, number> = {}; ws.filter(w => w.date >= weekStart(today())).forEach(w => { byType[w.type] = (byType[w.type] || 0) + 1 });
  return <>
    <header className="hello"><div><h1>Hej{name ? ' ' + name : ''}! <span aria-hidden="true">👋</span></h1>
      <p className="sub">{!ws.length ? 'Logga ditt första pass så fylls översikten med din egen data.' : `${cur.count} pass den här veckan${left ? ` · ${left} kvar till målet` : ' · målet är nått'}`}</p></div>
      <div className="actions">{ws.length > 0 && <span className="pill streak">🔥 {weekStreak(ws)} v i rad</span>}<button className="btn" onClick={() => app.edit()}>Logga pass</button></div></header>
    {show.length > 0 && <section aria-label="Dina pass"><h2 className="sect">Dina pass</h2>
      <div className="wostrip">{show.map(w => <button key={w.id} className="wocard" onClick={() => app.edit(w)}><em>{TL[w.type] || w.type}</em><b>{w.title || TL[w.type]}</b>
        <small>{nice(w.date, { day: 'numeric', month: 'short' })}{w.duration_min ? ' · ' + w.duration_min + ' min' : ''}</small><div className="progress"><i style={{ width: Math.round(((w.duration_min || 0) / maxMin) * 100) + '%' }} /></div></button>)}</div></section>}
    <div className="dgrid">
      <div className="dmain">
        <div className="grid two">
          <Card title="Veckans framsteg" className="center-col"><Ring pct={profile.weekly_target ? cur.count / profile.weekly_target : 0} label={`${cur.count}/${profile.weekly_target}`} sub="pass" />
            <div className="wkbars">{['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((l, i) => { const d = addDays(weekStart(today()), i), m = days[d]?.min || 0; return <div key={i} className={(days[d] ? 'done ' : '') + (d === today() ? 'now' : '')}><i style={{ height: 14 + Math.min(1, m / Math.max(60, ...Object.values(days).map((x: any) => x.min))) * 56 }} /><span>{l}</span></div> })}</div>
            {Object.keys(byType).length > 0 && <ul className="legend">{Object.entries(byType).map(([t, n]) => <li key={t}><i />{TL[t] || t} <b>{n}</b></li>)}</ul>}</Card>
          <Card title="Utveckling" aside={<Seg value={metric} set={setMetric} options={[['count', 'Pass'], ['volume', 'Volym'], ['minutes', 'Tid'], ['distance', 'Sträcka']]} />}>
            <Area data={weeks.map(w => ({ label: w.label, value: w[metric] }))} unit={units[metric]} /><p className="muted small">Senaste 12 veckorna</p></Card>
        </div>
        <div className="kpis">
          <div className="card kpi"><p>Pass totalt</p><b>{fmt(ws.length)}</b><span>genomförda</span><div className="spark">{weeks.slice(4).map((w, i) => <i key={i} style={{ height: 6 + Math.min(1, w.count / Math.max(1, ...weeks.slice(4).map(x => x.count))) * 22 }} />)}</div></div>
          <div className="card kpi"><p>Total volym</p><b>{fmt(sum(ws.map(volume)))}<small> kg</small></b><span>lyft</span><div className="progress"><i style={{ width: Math.min(100, (sum(ws.map(volume)) % 10000) / 100) + '%' }} /></div></div>
          <div className="card kpi"><p>Serie</p><b>{weekStreak(ws)} <small>v</small> <span aria-hidden="true">🔥</span></b><span>veckor i rad</span></div>
          <div className="card kpi"><p>Personbästa</p><b>{fmt(pr.length)} <span aria-hidden="true">🏆</span></b><span>{pr[0] ? 'Senast: ' + pr[0].label : 'Inga än'}</span></div>
        </div>
        {pr.length > 0 && <Card title="Senaste personbästa" aside={<button className="link" onClick={() => app.go('stats')}>Alla</button>}><ul className="list plain prlist">{pr.slice(0, 3).map((r, i) => <li key={i}><span><b>{r.label}</b><small className="muted">{nice(r.date, { day: 'numeric', month: 'short' })}</small></span><span className="prval">{r.value}{r.date > addDays(today(), -8) && <em className="newpill">NYTT</em>}</span></li>)}</ul></Card>}
        <Card title="Dina muskler"><MuscleMap ws={ws} idp="d" /></Card>
        <Card title="Senaste passen" aside={<button className="link" onClick={() => app.go('train')}>Alla</button>}>{ws.length ? <ul className="list">{[...ws].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(w => <li key={w.id}><button onClick={() => app.edit(w)}><span><b>{w.title}</b><small>{nice(w.date)} · {TL[w.type]}</small></span><em>{volume(w) ? fmt(volume(w)) + ' kg' : w.distance_km ? fmt(w.distance_km, 1) + ' km' : w.duration_min ? w.duration_min + ' min' : ''}</em></button></li>)}</ul> : <Empty title="Inget loggat">Tryck + för att lägga till ett pass.</Empty>}</Card>
      </div>
      <aside className="dside">
        <Card title="Kommande" aside={<button className="link" onClick={() => app.go('cal')}>Kalender</button>}>{next.length ? <ul className="list">{next.map(p => <li key={p.id}><button onClick={() => app.go('cal')}><span><b>{p.title}</b><small>{nice(p.date)}{p.time ? ' ' + p.time + (p.end_time ? '–' + p.end_time : '') : ''} · {TL[p.type]}</small></span></button></li>)}</ul> : <Empty title="Ingen plan än"><button className="link" onClick={() => app.go('coach')}>Låt coachen föreslå nästa vecka</button></Empty>}</Card>
        <Card title="Mål" aside={<button className="link" onClick={() => app.go('goals')}>Hantera</button>}>{goals.length ? <ul className="list plain">{goals.slice(0, 4).map(g => { const p = goalProgress(g, ws); return <li key={g.id}><div className="row"><b>{g.title}</b><em>{p.pct}%</em></div><Bar pct={p.pct} /></li> })}</ul> : <Empty title="Inga mål än">Sätt ett för att följa hur långt du kommit.</Empty>}</Card>
        <MonthCard app={app} days={days} />
      </aside>
    </div>
    <details className="fold"><summary>Mer statistik</summary>
    <div className="grid stats">
      <Stat label="Pass totalt" value={fmt(ws.length)} note={`${ws.filter(w => w.type === 'Strength').length} styrkepass`} />
      <Stat label="Volym i veckan" value={fmt(cur.volume)} unit="kg" note={`Förra veckan ${fmt(weeks[10].volume)} kg`} />
      <Stat label="Regelbundenhet" value={cons == null ? '—' : cons + '%'} note={cons == null ? 'Kräver en hel vecka' : '4 veckor mot målet'} />
      <Stat label="Snittpuls" value={hr.length ? fmt(sum(hr.map(w => w.avg_hr!)) / hr.length) : '—'} unit="bpm" note={hr.length ? `${hr.length} pass, 28 dagar` : 'Fyll i när du loggar'} />
      <Stat label="Kalorier" value={kcal.length ? fmt(sum(kcal.map(w => w.calories!))) : '—'} unit="kcal" note={kcal.length ? 'Ifyllda, 28 dagar' : 'Fyll i när du loggar'} />
      <Stat label="Personbästa" value={fmt(pr.length)} note={pr[0] ? `Senast: ${pr[0].label}` : 'Inga än'} />
    </div>
    <Card title="Dagarna du tränat" aside={<span className="pill">Senaste året · minuter per dag</span>}><Heatmap days={days} today={today()} addDays={addDays} nice={nice} start={addDays(weekStart(today()), -52 * 7)} /></Card>
    </details>
  </>;
}
