import React, { useState } from 'react';
import type { App } from '../app';
import { Plan, TYPES } from '../lib/types';
import { uid } from '../lib/store';
import { addDays, buckets, fmt, iso, lifts, nice, parseDay, records, sum, today, volume, weekStart } from '../lib/stats';
import { Bar, Bars, Card, Danger, Empty, Field, Form, Head, Icon, Line, Modal, Seg } from '../ui';

export function Analytics({ app }: { app: App }) {
  const ws = app.data.workouts;
  const [unit, setUnit] = useState<'week' | 'month'>('week'), [pick, setPick] = useState(''), [mode, setMode] = useState<'e1rm' | 'weight' | 'reps'>('e1rm');
  const b = buckets(ws, unit, unit === 'week' ? 16 : 12), ls = lifts(ws), lift = ls.find(l => l.name === pick) || ls[0];
  const types = TYPES.map(t => ({ t, n: ws.filter(w => w.type === t).length })).filter(x => x.n).sort((a, c) => c.n - a.n);
  const series = (f: 'count' | 'volume' | 'distance' | 'minutes') => b.map(x => ({ label: (unit === 'week' ? 'Week of ' : '') + x.label, value: x[f] }));
  const year = today().slice(0, 4), yr = ws.filter(w => w.date.startsWith(year));
  return <>
    <Head eyebrow={`Analytics · ${year}`} strong={`${yr.length} session${yr.length === 1 ? '' : 's'}.`} soft={`${new Set(yr.map(w => w.date)).size} days moving.`} sub={`${fmt(sum(yr.map(w => w.duration_min || 0)) / 60, 1)} hours · ${fmt(sum(yr.map(volume)))} kg lifted · ${fmt(sum(yr.map(w => w.distance_km || 0)), 1)} km`}>
      <Seg value={unit} set={setUnit} options={[['week', 'Weekly'], ['month', 'Monthly']]} /></Head>
    <div className="grid two"><Card title="Training frequency"><Bars data={series('count')} unit="sessions" /></Card><Card title="Training volume"><Bars data={series('volume')} unit="kg" /></Card>
      <Card title="Time trained"><Bars data={series('minutes')} unit="min" /></Card><Card title="Distance"><Bars data={series('distance')} unit="km" /></Card></div>
    <div className="grid wide">
      <Card title="Strength progression" aside={lift && <><select value={lift.name} onChange={e => setPick(e.target.value)} aria-label="Exercise">{ls.map(l => <option key={l.name}>{l.name}</option>)}</select><Seg value={mode} set={setMode} options={[['e1rm', 'Est. 1RM'], ['weight', 'Top weight'], ['reps', 'Reps']]} /></>}>
        {lift ? <Line data={lift.history.map(h => ({ label: nice(h.date, { day: 'numeric', month: 'short', year: '2-digit' }), value: h[mode] }))} unit={mode === 'reps' ? 'reps' : 'kg'} /> : <Empty title="No strength data">Log exercises with sets and reps.</Empty>}
        <p className="muted">Estimated 1RM uses the Epley formula, capped at 12 reps.</p></Card>
      <Card title="By type">{types.length ? <ul className="list plain">{types.map(x => <li key={x.t}><div className="row"><span>{x.t}</span><em>{x.n}</em></div><Bar pct={(x.n / types[0].n) * 100} /></li>)}</ul> : <Empty title="No sessions yet" />}</Card>
    </div>
    <div className="grid two">
      <Card title="Personal records">{records(ws).length ? <table><tbody>{records(ws).map((r, i) => <tr key={i}><td>{r.label}<small>{nice(r.date)}</small></td><td>{r.value}</td></tr>)}</tbody></table> : <Empty title="No records yet">They are calculated from your sessions.</Empty>}</Card>
      <Card title="Historical performance">{ws.length ? <table><thead><tr><th>Month</th><th>Sessions</th><th>Volume</th><th>km</th></tr></thead><tbody>{buckets(ws, 'month', 12).reverse().filter(m => m.count).map(m => <tr key={m.from}><td>{nice(m.from, { month: 'long', year: 'numeric' })}</td><td>{m.count}</td><td>{fmt(m.volume)}</td><td>{fmt(m.distance, 1)}</td></tr>)}</tbody></table> : <Empty title="No history yet" />}</Card>
    </div>
  </>;
}

function PlanEditor({ app, plan, close }: { app: App; plan: Plan; close: () => void }) {
  const [p, set] = useState(plan); const exists = app.data.plans.some(x => x.id === p.id); const up = (x: Partial<Plan>) => set({ ...p, ...x });
  return <Modal title={exists ? 'Edit plan' : 'Plan a day'} close={close}>
    <Form extra={exists && <Danger onConfirm={async () => { try { await app.remove('plans', p.id); close() } catch {} }} />} onSubmit={async () => { await app.save('plans', p.kind === 'rest' ? { ...p, type: '', title: p.title.trim() || 'Rest day', workout_id: null } : { ...p, type: p.type || 'Strength', title: p.title.trim() || `${p.type || 'Strength'} session` }); close() }}>
      <Seg value={p.kind} set={(kind: Plan['kind']) => up({ kind, title: '' })} options={[['workout', 'Workout'], ['rest', 'Rest day']]} />
      <div className="fields"><Field label="Date"><input type="date" required value={p.date} onChange={e => up({ date: e.target.value })} /></Field>
        {p.kind === 'workout' && <Field label="Type"><select value={p.type || 'Strength'} onChange={e => up({ type: e.target.value })}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>}
        <Field label="Title" wide><input value={p.title} maxLength={80} onChange={e => up({ title: e.target.value })} /></Field>
        <Field label="Notes" wide><textarea rows={3} value={p.notes} maxLength={2000} onChange={e => up({ notes: e.target.value })} /></Field></div>
    </Form></Modal>;
}

export function Calendar({ app }: { app: App }) {
  const { workouts, plans } = app.data;
  const [month, setMonth] = useState(today().slice(0, 7) + '-01'), [day, setDay] = useState(today()), [editing, setEditing] = useState<Plan | null>(null), [busy, setBusy] = useState(false);
  const m = parseDay(month), start = weekStart(month), end = iso(new Date(m.getFullYear(), m.getMonth() + 1, 0));
  const cells = Array.from({ length: Math.ceil(((parseDay(month).getDay() + 6) % 7 + parseDay(end).getDate()) / 7) * 7 }, (_, i) => addDays(start, i));
  const shift = (n: number) => { const d = iso(new Date(m.getFullYear(), m.getMonth() + n, 1)); setMonth(d); setDay(d) };
  const blank = (date: string): Plan => ({ id: uid(), date, kind: 'workout', type: 'Strength', title: '', notes: '', workout_id: null });
  const wk = weekStart(day), week = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
  const wkPlans = plans.filter(p => week.includes(p.date)), done = workouts.filter(w => week.includes(w.date)).length;
  const copy = async () => {
    setBusy(true); let n = 0;
    try { for (const p of wkPlans) { const date = addDays(p.date, 7); if (!plans.some(x => x.date === date)) { await app.save('plans', { ...p, id: uid(), date, workout_id: null }); n++ } } app.toast(n ? `Copied ${n} day${n > 1 ? 's' : ''} to next week` : 'Next week already has plans on those days') } catch {}
    setBusy(false);
  };
  return <>
    <Head eyebrow="Calendar" strong={m.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '.'} soft={`${workouts.filter(w => w.date.startsWith(month.slice(0, 7))).length} completed.`}>
      <button className="icon" aria-label="Previous month" onClick={() => shift(-1)}><Icon n="left" /></button><button className="btn ghost" onClick={() => { setMonth(today().slice(0, 7) + '-01'); setDay(today()) }}>Today</button><button className="icon" aria-label="Next month" onClick={() => shift(1)}><Icon n="right" /></button></Head>
    <div className="grid wide">
      <Card><div className="cal">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}
        {cells.map(d => { const w = workouts.filter(x => x.date === d), p = plans.filter(x => x.date === d && !x.workout_id);
          return <button key={d} data-date={d} onClick={() => setDay(d)} className={[d.slice(0, 7) !== month.slice(0, 7) && 'other', d === day && 'sel', d === today() && 'now'].filter(Boolean).join(' ')}>
            <b>{+d.slice(8)}</b>{w.map(x => <i key={x.id} className="done">{x.type}</i>)}{p.map(x => <i key={x.id} className={x.kind === 'rest' ? 'rest' : 'plan'}>{x.kind === 'rest' ? 'Rest' : x.type}</i>)}</button> })}</div>
        <p className="legend"><i className="done" />Completed <i className="plan" />Planned <i className="rest" />Rest</p></Card>
      <Card title={nice(day, { weekday: 'long', day: 'numeric', month: 'long' })}>
        <ul className="list plain">
          {workouts.filter(w => w.date === day).map(w => <li key={w.id}><div className="row"><span><b>{w.title}</b><small>Completed · {w.type}</small></span><button className="link" onClick={() => app.edit(w)}>Edit</button></div></li>)}
          {plans.filter(p => p.date === day).map(p => <li key={p.id}><div className="row"><span><b>{p.title}</b><small>{p.kind === 'rest' ? 'Rest' : p.workout_id ? 'Plan completed' : 'Planned · ' + p.type}{p.notes && ' · ' + p.notes}</small></span><span>{p.kind === 'workout' && !p.workout_id && p.date <= today() && <button className="link" onClick={() => app.edit(undefined, p)}>Log it</button>} <button className="link" onClick={() => setEditing(p)}>Edit</button></span></div></li>)}
        </ul>
        {!workouts.some(w => w.date === day) && !plans.some(p => p.date === day) && <Empty title="Nothing on this day" />}
        <button className="btn block" onClick={() => setEditing(blank(day))}>Plan this day</button>
      </Card>
    </div>
    <Card title={`Week plan · from ${nice(wk, { day: 'numeric', month: 'short' })}`} aside={<><span className="pill">{done} done · {wkPlans.filter(p => p.kind === 'workout').length} planned</span><button className="btn ghost" disabled={!wkPlans.length || busy} onClick={copy}>{busy ? 'Copying…' : 'Copy to next week'}</button></>}>
      <div className="weekplan">{week.map(d => <div key={d} className={d === today() ? 'now' : ''}><b>{nice(d, { weekday: 'short', day: 'numeric' })}</b>
        {workouts.filter(w => w.date === d).map(w => <button key={w.id} className="done" onClick={() => app.edit(w)}>{w.title}</button>)}
        {plans.filter(p => p.date === d && !p.workout_id).map(p => <button key={p.id} className={p.kind === 'rest' ? 'rest' : 'plan'} onClick={() => setEditing(p)}>{p.title}</button>)}
        <button className="add" aria-label={'Add plan ' + d} onClick={() => setEditing(blank(d))}>+</button></div>)}</div></Card>
    {editing && <PlanEditor app={app} plan={editing} close={() => setEditing(null)} />}
  </>;
}
