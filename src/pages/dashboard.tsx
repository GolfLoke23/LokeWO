import React, { useState } from 'react';
import type { App } from '../app';
import { addDays, buckets, consistency, fmt, goalProgress, nice, records, sum, today, volume, weekStart, weekStreak } from '../lib/stats';
import { TL } from '../lib/types';
import { MuscleMap } from '../muscles';
import { Bars, Bar, Card, Empty, Head, Heatmap, Ring, Seg, Stat } from '../ui';

export function Dashboard({ app }: { app: App }) {
  const { workouts: ws, profile, goals, plans } = app.data; const [metric, setMetric] = useState<'count' | 'volume' | 'minutes' | 'distance'>('count');
  const weeks = buckets(ws, 'week', 12), cur = weeks[11], cons = consistency(ws, profile.weekly_target);
  const last28 = ws.filter(w => w.date > addDays(today(), -28));
  const hr = last28.filter(w => w.avg_hr), kcal = last28.filter(w => w.calories), pr = records(ws).sort((a, b) => b.date.localeCompare(a.date));
  const days: any = {}; ws.forEach(w => { const d = (days[w.date] ??= { n: 0, min: 0 }); d.n++; d.min += w.duration_min || 0 });
  const left = Math.max(0, profile.weekly_target - cur.count), next = plans.filter(p => p.date >= today() && p.kind === 'workout' && !p.workout_id).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const units = { count: 'pass', volume: 'kg', minutes: 'min', distance: 'km' };
  return <>
    <Head eyebrow={`Idag · ${nice(today(), { weekday: 'long', day: 'numeric', month: 'long' })}`}
      strong={!ws.length ? `Välkommen${profile.name ? ', ' + profile.name.split(' ')[0] : ''}.` : `${cur.count} pass den här veckan.`}
      soft={!ws.length ? 'Logga ditt första pass.' : left ? `${left} kvar.` : 'Målet nått.'}
      sub={ws.length ? `${ws.length} pass totalt · ${weekStreak(ws)} veckor i rad` : 'Alla siffror kommer från det du loggar.'}>
      <button className="btn" onClick={() => app.edit()}>Logga pass</button></Head>
    <div className="grid two">
      <Card title="Den här veckan" className="center-col"><Ring pct={profile.weekly_target ? cur.count / profile.weekly_target : 0} label={`${cur.count}/${profile.weekly_target}`} sub="pass" />
        <div className="weekdots">{['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((l, i) => { const d = addDays(weekStart(today()), i); return <span key={i} className={(days[d] ? 'done ' : '') + (d === today() ? 'now' : '')}>{l}</span> })}</div></Card>
      <Card title="Kommande" aside={<button className="link" onClick={() => app.go('cal')}>Kalender</button>}>{next.length ? <ul className="list">{next.map(p => <li key={p.id}><button onClick={() => app.go('cal')}><span><b>{p.title}</b><small>{nice(p.date)}{p.time ? ' ' + p.time + (p.end_time ? '–' + p.end_time : '') : ''} · {TL[p.type]}</small></span></button></li>)}</ul> : <Empty title="Ingen plan än"><button className="link" onClick={() => app.go('coach')}>Låt coachen föreslå nästa vecka</button></Empty>}</Card>
    </div>
    <Card title="Dina muskler"><MuscleMap ws={ws} idp="d" /></Card>
    <Card title="Senaste passen" aside={<button className="link" onClick={() => app.go('train')}>Alla</button>}>{ws.length ? <ul className="list">{[...ws].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(w => <li key={w.id}><button onClick={() => app.edit(w)}><span><b>{w.title}</b><small>{nice(w.date)} · {TL[w.type]}</small></span><em>{volume(w) ? fmt(volume(w)) + ' kg' : w.distance_km ? fmt(w.distance_km, 1) + ' km' : w.duration_min ? w.duration_min + ' min' : ''}</em></button></li>)}</ul> : <Empty title="Inget loggat">Tryck + för att lägga till ett pass.</Empty>}</Card>
    <details className="fold"><summary>Mer statistik och mål</summary>
    <div className="grid stats">
      <Stat label="Pass totalt" value={fmt(ws.length)} note={`${ws.filter(w => w.type === 'Strength').length} styrkepass`} />
      <Stat label="Volym i veckan" value={fmt(cur.volume)} unit="kg" note={`Förra veckan ${fmt(weeks[10].volume)} kg`} />
      <Stat label="Regelbundenhet" value={cons == null ? '—' : cons + '%'} note={cons == null ? 'Kräver en hel vecka' : '4 veckor mot målet'} />
      <Stat label="Snittpuls" value={hr.length ? fmt(sum(hr.map(w => w.avg_hr!)) / hr.length) : '—'} unit="bpm" note={hr.length ? `${hr.length} pass, 28 dagar` : 'Fyll i när du loggar'} />
      <Stat label="Kalorier" value={kcal.length ? fmt(sum(kcal.map(w => w.calories!))) : '—'} unit="kcal" note={kcal.length ? 'Ifyllda, 28 dagar' : 'Fyll i när du loggar'} />
      <Stat label="Personbästa" value={fmt(pr.length)} note={pr[0] ? `Senast: ${pr[0].label}` : 'Inga än'} />
    </div>
    <div className="grid one">
      <Card title="Utveckling, 12 veckor" aside={<Seg value={metric} set={setMetric} options={[['count', 'Pass'], ['volume', 'Volym'], ['minutes', 'Tid'], ['distance', 'Sträcka']]} />}>
        <Bars data={weeks.map(w => ({ label: 'Vecka från ' + w.label, value: w[metric] }))} unit={units[metric]} /></Card>

    </div>
    <Card title="Dagarna du tränat" aside={<span className="pill">Senaste året · minuter per dag</span>}><Heatmap days={days} today={today()} addDays={addDays} nice={nice} start={addDays(weekStart(today()), -52 * 7)} /></Card>
      <div className="grid two">
      <Card title="Mål" aside={<button className="link" onClick={() => app.go('goals')}>Hantera</button>}>{goals.length ? <ul className="list plain">{goals.slice(0, 4).map(g => { const p = goalProgress(g, ws); return <li key={g.id}><div className="row"><b>{g.title}</b><em>{p.pct}%</em></div><Bar pct={p.pct} /></li> })}</ul> : <Empty title="Inga mål än">Sätt ett för att följa hur långt du kommit.</Empty>}</Card>
      </div>
    </details>
  </>;
}
