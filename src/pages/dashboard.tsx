import React, { useState } from 'react';
import type { App } from '../app';
import { addDays, buckets, consistency, fmt, goalProgress, nice, records, sum, today, volume, weekStart, weekStreak } from '../lib/stats';
import { HealthCard } from '../health';
import { Bars, Bar, Card, Empty, Head, Heatmap, Ring, Seg, Stat } from '../ui';

export function Dashboard({ app }: { app: App }) {
  const { workouts: ws, profile, goals, plans } = app.data; const [metric, setMetric] = useState<'count' | 'volume' | 'minutes' | 'distance'>('count');
  const weeks = buckets(ws, 'week', 12), cur = weeks[11], cons = consistency(ws, profile.weekly_target);
  const last28 = ws.filter(w => w.date > addDays(today(), -28));
  const hr = last28.filter(w => w.avg_hr), kcal = last28.filter(w => w.calories), pr = records(ws).sort((a, b) => b.date.localeCompare(a.date));
  const days: any = {}; ws.forEach(w => { const d = (days[w.date] ??= { n: 0, min: 0 }); d.n++; d.min += w.duration_min || 0 });
  const left = Math.max(0, profile.weekly_target - cur.count), next = plans.filter(p => p.date >= today() && p.kind === 'workout' && !p.workout_id).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const units = { count: 'sessions', volume: 'kg', minutes: 'min', distance: 'km' };
  return <>
    <Head eyebrow={`Today · ${nice(today(), { weekday: 'long', day: 'numeric', month: 'long' })}`}
      strong={!ws.length ? `Welcome${profile.name ? ', ' + profile.name.split(' ')[0] : ''}.` : `${cur.count} session${cur.count === 1 ? '' : 's'} this week.`}
      soft={!ws.length ? 'Log your first session.' : left ? `${left} to go.` : 'Target reached.'}
      sub={ws.length ? `${ws.length} logged in total · ${weekStreak(ws)} week streak` : 'Every number here comes from what you log.'}>
      <button className="btn" onClick={() => app.edit()}>Log workout</button></Head>
    <div className="grid stats">
      <Stat label="Total sessions" value={fmt(ws.length)} note={`${ws.filter(w => w.type === 'Strength').length} strength workouts`} />
      <Stat label="Volume this week" value={fmt(cur.volume)} unit="kg" note={`Last week ${fmt(weeks[10].volume)} kg`} />
      <Stat label="Consistency" value={cons == null ? '—' : cons + '%'} note={cons == null ? 'Needs one full week of history' : 'Last 4 weeks vs target'} />
      <Stat label="Avg heart rate" value={hr.length ? fmt(sum(hr.map(w => w.avg_hr!)) / hr.length) : '—'} unit="bpm" note={hr.length ? `${hr.length} sessions, 28 days` : 'Add it when logging'} />
      <Stat label="Calories burned" value={kcal.length ? fmt(sum(kcal.map(w => w.calories!))) : '—'} unit="kcal" note={kcal.length ? 'Entered, last 28 days' : 'Add it when logging'} />
      <Stat label="Personal records" value={fmt(pr.length)} note={pr[0] ? `Latest: ${pr[0].label}` : 'None yet'} />
    </div>
    <div className="grid wide">
      <Card title="Progress, 12 weeks" aside={<Seg value={metric} set={setMetric} options={[['count', 'Sessions'], ['volume', 'Volume'], ['minutes', 'Time'], ['distance', 'Distance']]} />}>
        <Bars data={weeks.map(w => ({ label: 'Week of ' + w.label, value: w[metric] }))} unit={units[metric]} /></Card>
      <Card title="This week" className="center-col"><Ring pct={profile.weekly_target ? cur.count / profile.weekly_target : 0} label={`${cur.count}/${profile.weekly_target}`} sub="sessions" />
        <div className="weekdots">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => { const d = addDays(weekStart(today()), i); return <span key={i} className={(days[d] ? 'done ' : '') + (d === today() ? 'now' : '')}>{l}</span> })}</div></Card>
    </div>
    <HealthCard app={app} />
    <Card title="Every day you trained" aside={<span className="pill">Past year · minutes per day</span>}><Heatmap days={days} today={today()} addDays={addDays} nice={nice} start={addDays(weekStart(today()), -52 * 7)} /></Card>
    <div className="grid three">
      <Card title="Recent sessions" aside={<button className="link" onClick={() => app.go('train')}>All</button>}>{ws.length ? <ul className="list">{[...ws].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(w => <li key={w.id}><button onClick={() => app.edit(w)}><span><b>{w.title}</b><small>{nice(w.date)} · {w.type}</small></span><em>{volume(w) ? fmt(volume(w)) + ' kg' : w.distance_km ? fmt(w.distance_km, 1) + ' km' : w.duration_min ? w.duration_min + ' min' : ''}</em></button></li>)}</ul> : <Empty title="Nothing logged">Tap + to add a session.</Empty>}</Card>
      <Card title="Up next" aside={<button className="link" onClick={() => app.go('cal')}>Calendar</button>}>{next.length ? <ul className="list">{next.map(p => <li key={p.id}><button onClick={() => app.go('cal')}><span><b>{p.title}</b><small>{nice(p.date)} · {p.type}</small></span></button></li>)}</ul> : <Empty title="No plan yet"><button className="link" onClick={() => app.go('coach')}>Let the coach draft next week</button></Empty>}</Card>
      <Card title="Goals" aside={<button className="link" onClick={() => app.go('goals')}>Manage</button>}>{goals.length ? <ul className="list plain">{goals.slice(0, 4).map(g => { const p = goalProgress(g, ws); return <li key={g.id}><div className="row"><b>{g.title}</b><em>{p.pct}%</em></div><Bar pct={p.pct} /></li> })}</ul> : <Empty title="No goals yet">Set one to track percentage complete.</Empty>}</Card>
    </div>
  </>;
}
