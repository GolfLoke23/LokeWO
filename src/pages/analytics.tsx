import React, { useState } from 'react';
import type { App } from '../app';
import { Plan, TL, TYPES } from '../lib/types';
import { uid } from '../lib/store';
import { PhoneCalendar } from '../phonecal';
import { SESSION } from '../lib/types';
import { addDays, buckets, fmt, iso, lifts, nice, parseDay, records, sum, today, volume, weekStart } from '../lib/stats';
import { Area } from './dashboard';
import { Bar, Bars, Card, Danger, Empty, Field, Form, Head, Icon, Line, Modal, Seg } from '../ui';

export function Analytics({ app }: { app: App }) {
  const ws = app.data.workouts;
  const [unit, setUnit] = useState<'week' | 'month'>('week'), [pick, setPick] = useState(''), [range, setRange] = useState<'30' | '90' | 'all'>('all'), [mode, setMode] = useState<'e1rm' | 'weight' | 'reps'>('e1rm');
  const b = buckets(ws, unit, unit === 'week' ? 16 : 12), ls = lifts(ws), lift = ls.find(l => l.name === pick) || ls[0];
  const types = TYPES.map(t => ({ t, n: ws.filter(w => w.type === t).length })).filter(x => x.n).sort((a, c) => c.n - a.n);
  const series = (f: 'count' | 'volume' | 'distance' | 'minutes') => b.map(x => ({ label: (unit === 'week' ? 'Vecka från ' : '') + x.label, value: x[f] }));
  const since = range === 'all' ? '' : addDays(today(), -Number(range)), hist = lift ? lift.history.filter(h => h.date >= since) : [];
  const liftVol = lift ? ws.filter(w => w.date >= since).map(w => ({ date: w.date, v: sum(w.exercises.filter(e => e.name.trim().toLowerCase() === lift.name.toLowerCase()).flatMap(e => e.sets.map(x => (x.reps || 0) * (x.weight || 0)))) })).filter(x => x.v > 0).sort((a, c) => a.date.localeCompare(c.date)) : [];
  const year = today().slice(0, 4), yr = ws.filter(w => w.date.startsWith(year));
  return <>
    <Head eyebrow={`Statistik · ${year}`} strong={`${yr.length} pass.`} soft={`${new Set(yr.map(w => w.date)).size} aktiva dagar.`} sub={`${fmt(sum(yr.map(w => w.duration_min || 0)) / 60, 1)} timmar · ${fmt(sum(yr.map(volume)))} kg lyft · ${fmt(sum(yr.map(w => w.distance_km || 0)), 1)} km`}>
      <Seg value={unit} set={setUnit} options={[['week', 'Vecka'], ['month', 'Månad']]} /></Head>
    <div className="grid two"><Card title="Träningsfrekvens"><Bars data={series('count')} unit="pass" /></Card><Card title="Träningsvolym"><Bars data={series('volume')} unit="kg" /></Card>
      <Card title="Träningstid"><Bars data={series('minutes')} unit="min" /></Card><Card title="Sträcka"><Bars data={series('distance')} unit="km" /></Card></div>
    <div className="grid wide">
      <Card title="Styrkeutveckling" aside={lift && <><select value={lift.name} onChange={e => setPick(e.target.value)} aria-label="Övning">{ls.map(l => <option key={l.name}>{l.name}</option>)}</select><Seg value={mode} set={setMode} options={[['e1rm', 'Uppsk. 1RM'], ['weight', 'Tyngsta'], ['reps', 'Reps']]} /></>}>
        {lift ? <Line data={hist.map(h => ({ label: nice(h.date, { day: 'numeric', month: 'short', year: '2-digit' }), value: h[mode] }))} unit={mode === 'reps' ? 'reps' : 'kg'} /> : <Empty title="Ingen styrkedata">Logga övningar med set och reps.</Empty>}
        <div className="rangebar"><Seg value={range} set={setRange} options={[['30', '30 dagar'], ['90', '90 dagar'], ['all', 'Allt']]} /></div>
        <p className="muted">Uppskattat maxlyft (1RM) räknas med Epleys formel, högst 12 reps.</p></Card>
      {lift && <Card title={`${lift.name} · volym och rekord`}>
        {liftVol.length > 1 ? <Area data={liftVol.map(x => ({ label: nice(x.date, { day: 'numeric', month: 'short' }), value: x.v }))} unit="kg" /> : <Empty title="För lite data">Minst två pass med övningen i perioden behövs för en kurva.</Empty>}
        <div className="prtiles"><div><span>Tyngsta set någonsin</span><b>{fmt(lift.maxWeight, 1)} kg</b><small>{lift.maxWeightDate && nice(lift.maxWeightDate)}</small></div><div><span>Total volym i perioden</span><b>{fmt(sum(liftVol.map(x => x.v)))} kg</b><small>{liftVol.length} pass</small></div></div></Card>}
      <Card title="Per typ">{types.length ? <ul className="list plain">{types.map(x => <li key={x.t}><div className="row"><span>{TL[x.t]}</span><em>{x.n}</em></div><Bar pct={(x.n / types[0].n) * 100} /></li>)}</ul> : <Empty title="Inga pass än" />}</Card>
    </div>
    <div className="grid two">
      <Card title="Personbästa">{records(ws).length ? <table><tbody>{records(ws).map((r, i) => <tr key={i}><td>{r.label}<small>{nice(r.date)}</small></td><td>{r.value}</td></tr>)}</tbody></table> : <Empty title="Inga rekord än">De räknas fram från dina pass.</Empty>}</Card>
      <Card title="Historik">{ws.length ? <table><thead><tr><th>Månad</th><th>Pass</th><th>Volym</th><th>km</th></tr></thead><tbody>{buckets(ws, 'month', 12).reverse().filter(m => m.count).map(m => <tr key={m.from}><td>{nice(m.from, { month: 'long', year: 'numeric' })}</td><td>{m.count}</td><td>{fmt(m.volume)}</td><td>{fmt(m.distance, 1)}</td></tr>)}</tbody></table> : <Empty title="Ingen historik än" />}</Card>
    </div>
  </>;
}

const span = (p: Plan) => p.time + (p.end_time ? '–' + p.end_time : '');

function PlanEditor({ app, plan, close }: { app: App; plan: Plan; close: () => void }) {
  const [p, set] = useState(plan); const exists = app.data.plans.some(x => x.id === p.id); const up = (x: Partial<Plan>) => set({ ...p, ...x });
  // A new start time moves the end with it (same length, one hour by default).
  const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3), clock = (n: number) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  const start = (t: string): Partial<Plan> => t ? { time: t, end_time: clock(Math.min(1439, mins(t) + (p.time && p.end_time ? mins(p.end_time) - mins(p.time) : 60))) } : { time: null, end_time: null };
  return <Modal title={exists ? 'Ändra plan' : 'Planera en dag'} close={close}>
    <Form extra={exists && <Danger onConfirm={async () => { try { await app.remove('plans', p.id); close() } catch {} }} />} onSubmit={async () => { if (p.kind === 'workout' && p.end_time && !p.time) throw new Error('Välj en starttid också.'); if (p.kind === 'workout' && p.time && p.end_time && p.end_time <= p.time) throw new Error('Sluttiden måste vara efter starttiden.'); await app.save('plans', p.kind === 'rest' ? { ...p, time: null, end_time: null, type: '', title: p.title.trim() || 'Vilodag', workout_id: null } : { ...p, time: p.time || null, end_time: p.end_time || null, type: p.type || 'Strength', title: p.title.trim() || SESSION[p.type || 'Strength'] }); close() }}>
      <Seg value={p.kind} set={(kind: Plan['kind']) => up({ kind, title: '' })} options={[['workout', 'Träning'], ['rest', 'Vilodag']]} />
      <div className="fields"><Field label="Datum"><input type="date" required value={p.date} onChange={e => up({ date: e.target.value })} /></Field>
        {p.kind === 'workout' && <><Field label="Starttid"><input type="time" value={p.time || ''} onChange={e => up(start(e.target.value))} /></Field>
          <Field label="Sluttid"><input type="time" value={p.end_time || ''} onChange={e => up({ end_time: e.target.value || null })} /></Field>
          <div className="chips timepick">{['07:00', '12:00', '17:00', '19:00'].map(t => <button type="button" key={t} className={p.time === t ? 'on' : ''} onClick={() => up(start(p.time === t ? '' : t))}>{t}</button>)}</div></>}
        {p.kind === 'workout' && <Field label="Typ"><select value={p.type || 'Strength'} onChange={e => up({ type: e.target.value })}>{TYPES.map(t => <option key={t} value={t}>{TL[t]}</option>)}</select></Field>}
        <Field label="Namn" wide><input value={p.title} maxLength={80} onChange={e => up({ title: e.target.value })} /></Field>
        <Field label="Anteckningar" wide><textarea rows={3} value={p.notes} maxLength={2000} onChange={e => up({ notes: e.target.value })} /></Field></div>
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
    try { for (const p of wkPlans) { const date = addDays(p.date, 7); if (!plans.some(x => x.date === date)) { await app.save('plans', { ...p, id: uid(), date, workout_id: null }); n++ } } app.toast(n ? `Kopierade ${n} dag${n > 1 ? 'ar' : ''} till nästa vecka` : 'Nästa vecka har redan planer de dagarna') } catch {}
    setBusy(false);
  };
  return <>
    <Head eyebrow="Kalender" strong={m.toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' }) + '.'} soft={`${workouts.filter(w => w.date.startsWith(month.slice(0, 7))).length} genomförda.`}>
      <button className="icon" aria-label="Förra månaden" onClick={() => shift(-1)}><Icon n="left" /></button><button className="btn ghost" onClick={() => { setMonth(today().slice(0, 7) + '-01'); setDay(today()) }}>Idag</button><button className="icon" aria-label="Nästa månad" onClick={() => shift(1)}><Icon n="right" /></button></Head>
    <div className="grid wide">
      <Card><div className="cal">{['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'].map(d => <span key={d}>{d}</span>)}
        {cells.map(d => { const w = workouts.filter(x => x.date === d), p = plans.filter(x => x.date === d && !x.workout_id);
          return <button key={d} data-date={d} onClick={() => setDay(d)} className={[d.slice(0, 7) !== month.slice(0, 7) && 'other', d === day && 'sel', d === today() && 'now'].filter(Boolean).join(' ')}>
            <b>{+d.slice(8)}</b>{w.map(x => <i key={x.id} className="done">{TL[x.type]}</i>)}{p.map(x => <i key={x.id} className={x.kind === 'rest' ? 'rest' : 'plan'}>{x.kind === 'rest' ? 'Vila' : TL[x.type]}</i>)}</button> })}</div>
        <p className="legend"><i className="done" />Genomfört <i className="plan" />Planerat <i className="rest" />Vila</p></Card>
      <Card title={nice(day, { weekday: 'long', day: 'numeric', month: 'long' })}>
        <ul className="list plain">
          {workouts.filter(w => w.date === day).map(w => <li key={w.id}><div className="row"><span><b>{w.title}</b><small>Genomfört · {TL[w.type]}</small></span><button className="link" onClick={() => app.edit(w)}>Ändra</button></div></li>)}
          {plans.filter(p => p.date === day).map(p => <li key={p.id}><div className="row"><span><b>{p.time ? span(p) + ' ' : ''}{p.title}</b><small>{p.kind === 'rest' ? 'Vila' : p.workout_id ? 'Planen genomförd' : 'Planerat · ' + TL[p.type]}{p.notes && ' · ' + p.notes}</small></span><span>{p.kind === 'workout' && !p.workout_id && p.date <= today() && <button className="link" onClick={() => app.edit(undefined, p)}>Logga</button>} <button className="link" onClick={() => setEditing(p)}>Ändra</button></span></div></li>)}
        </ul>
        {!workouts.some(w => w.date === day) && !plans.some(p => p.date === day) && <Empty title="Inget den här dagen" />}
        <button className="btn block" onClick={() => setEditing(blank(day))}>Planera dagen</button>
      </Card>
    </div>
    <Card title={`Veckoplan · från ${nice(wk, { day: 'numeric', month: 'short' })}`} aside={<><span className="pill">{done} klara · {wkPlans.filter(p => p.kind === 'workout').length} planerade</span><button className="btn ghost" disabled={!wkPlans.length || busy} onClick={copy}>{busy ? 'Kopierar…' : 'Kopiera till nästa vecka'}</button></>}>
      <div className="weekplan">{week.map(d => <div key={d} className={d === today() ? 'now' : ''}><b>{nice(d, { weekday: 'short', day: 'numeric' })}</b>
        {workouts.filter(w => w.date === d).map(w => <button key={w.id} className="done" onClick={() => app.edit(w)}>{w.title}</button>)}
        {plans.filter(p => p.date === d && !p.workout_id).map(p => <button key={p.id} className={p.kind === 'rest' ? 'rest' : 'plan'} onClick={() => setEditing(p)}>{p.time ? span(p) + ' ' : ''}{p.title}</button>)}
        <button className="add" aria-label={'Lägg till plan ' + d} onClick={() => setEditing(blank(d))}>+</button></div>)}</div></Card>
    <PhoneCalendar app={app} />
    {editing && <PlanEditor app={app} plan={editing} close={() => setEditing(null)} />}
  </>;
}
