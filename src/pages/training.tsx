import React, { useState } from 'react';
import type { App } from '../app';
import { Exercise, Plan, TYPES, Workout } from '../lib/types';
import { uid } from '../lib/store';
import { fmt, lifts, nice, today, volume } from '../lib/stats';
import { Card, Danger, Empty, Field, Form, Head, Icon, Modal } from '../ui';

const num = (v: string) => (v === '' ? null : Number(v));
const Num = ({ v, set, ...p }: any) => <input type="number" inputMode="decimal" min="0" step="any" value={v ?? ''} onChange={e => set(num(e.target.value))} {...p} />;

export function WorkoutEditor({ app, initial, plan, close }: { app: App; initial?: Partial<Workout>; plan?: Plan; close: () => void }) {
  const [w, set] = useState<Workout>(() => ({ id: uid(), date: plan && plan.date <= today() ? plan.date : today(), type: plan?.type || app.data.profile.sports[0] || 'Strength', title: plan?.title || '', duration_min: null, distance_km: null, rpe: null, avg_hr: null, calories: null, notes: plan?.notes || '', ...structuredClone(initial || {}), exercises: structuredClone(initial?.exercises || []) }));
  const isEdit = app.data.workouts.some(x => x.id === w.id);
  const up = (p: Partial<Workout>) => set(o => ({ ...o, ...p }));
  const ex = (i: number, f: (e: Exercise) => void) => set(o => { const c = structuredClone(o); f(c.exercises[i]); return c });
  const names = lifts(app.data.workouts).map(l => l.name);
  const last = (name: string) => [...app.data.workouts].sort((a, b) => b.date.localeCompare(a.date)).filter(x => x.id !== w.id).flatMap(x => x.exercises).find(e => e.name.trim().toLowerCase() === name.trim().toLowerCase());
  const submit = async () => {
    if (w.date > today()) throw new Error('A logged session cannot be in the future. Plan it in the calendar instead.');
    const exercises = w.exercises.filter(e => e.name.trim()).map(e => ({ name: e.name.trim(), sets: e.sets.filter(s => s.reps != null || s.weight != null).map(s => ({ reps: s.reps == null ? null : Math.round(s.reps), weight: s.weight })) }));
    const int = (n: number | null) => (n == null ? null : Math.round(n));
    await app.save('workouts', { ...w, title: w.title.trim() || `${w.type} session`, duration_min: int(w.duration_min), avg_hr: int(w.avg_hr), calories: int(w.calories), exercises });
    if (plan) await app.save('plans', { ...plan, workout_id: w.id });
    app.toast('Session saved'); close();
  };
  return <Modal title={isEdit ? 'Edit session' : 'Log session'} close={close}>
    <Form onSubmit={submit} submit="Save session" extra={isEdit && <Danger onConfirm={async () => { try { await app.remove('workouts', w.id); close() } catch {} }} />}>
      <div className="chips">{TYPES.map(t => <button type="button" key={t} className={w.type === t ? 'on' : ''} onClick={() => up({ type: t })}>{t}</button>)}</div>
      <div className="fields">
        <Field label="Title" wide><input value={w.title} maxLength={80} placeholder={`${w.type} session`} onChange={e => up({ title: e.target.value })} /></Field>
        <Field label="Date"><input type="date" required max={today()} value={w.date} onChange={e => up({ date: e.target.value })} /></Field>
        <Field label="Duration (min)"><Num v={w.duration_min} set={(v: any) => up({ duration_min: v })} max="1440" /></Field>
        <Field label="Distance (km)"><Num v={w.distance_km} set={(v: any) => up({ distance_km: v })} max="1000" /></Field>
        <Field label="Avg heart rate"><Num v={w.avg_hr} set={(v: any) => up({ avg_hr: v })} max="250" /></Field>
        <Field label="Calories"><Num v={w.calories} set={(v: any) => up({ calories: v })} max="20000" /></Field>
      </div>
      <Field label={`How hard did it feel? ${w.rpe ? w.rpe + ' / 10' : '(optional)'}`} wide><div className="rpe">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <button type="button" key={n} className={w.rpe && n <= w.rpe ? 'on' : ''} onClick={() => up({ rpe: w.rpe === n ? null : n })}>{n}</button>)}</div></Field>
      {w.exercises.map((e, i) => { const prev = e.name && last(e.name); return <div className="exercise" key={i}>
        <div className="row"><input list="exnames" placeholder="Exercise name, e.g. Bench press" value={e.name} maxLength={80} required onChange={v => ex(i, x => (x.name = v.target.value))} /><button type="button" className="icon" aria-label="Remove exercise" onClick={() => up({ exercises: w.exercises.filter((_, k) => k !== i) })}><Icon n="x" /></button></div>
        {prev && <small className="hint">Last time: {prev.sets.map(s => `${s.reps ?? '–'}×${s.weight ?? 0}`).join(', ')}</small>}
        <div className="setrow headrow"><span>Set</span><span>Reps</span><span>Weight (kg)</span><span /></div>
        {e.sets.map((s, j) => <div className="setrow" key={j}><span>{j + 1}</span><Num v={s.reps} aria-label="Reps" max="1000" set={(v: any) => ex(i, x => (x.sets[j].reps = v))} /><Num v={s.weight} aria-label="Weight" max="2000" set={(v: any) => ex(i, x => (x.sets[j].weight = v))} /><button type="button" className="icon" aria-label="Remove set" onClick={() => ex(i, x => x.sets.splice(j, 1))}><Icon n="x" s={16} /></button></div>)}
        <button type="button" className="link" onClick={() => ex(i, x => x.sets.push({ ...(x.sets[x.sets.length - 1] || { reps: null, weight: null }) }))}>+ Add set</button>
      </div> })}
      <datalist id="exnames">{names.map(n => <option key={n} value={n} />)}</datalist>
      <button type="button" className="btn ghost block" onClick={() => up({ exercises: [...w.exercises, { name: '', sets: [{ reps: null, weight: null }] }] })}>+ Add exercise</button>
      <Field label="Notes" wide><textarea rows={3} value={w.notes} maxLength={2000} onChange={e => up({ notes: e.target.value })} /></Field>
    </Form></Modal>;
}

export function Training({ app }: { app: App }) {
  const [q, setQ] = useState(''), [type, setType] = useState(''), [open, setOpen] = useState<string | null>(null), [n, setN] = useState(20);
  const all = [...app.data.workouts].sort((a, b) => b.date.localeCompare(a.date));
  const list = all.filter(w => (!type || w.type === type) && (w.title + w.notes + w.exercises.map(e => e.name).join(' ')).toLowerCase().includes(q.toLowerCase()));
  return <>
    <Head eyebrow="Training diary" strong={`${all.length} session${all.length === 1 ? '' : 's'}.`} soft={all.length ? 'Every rep on record.' : 'Start the log.'}><button className="btn" onClick={() => app.edit()}>Log workout</button></Head>
    <div className="filters"><input type="search" placeholder="Search title, exercise or note" value={q} onChange={e => setQ(e.target.value)} /><select value={type} onChange={e => setType(e.target.value)} aria-label="Filter by type"><option value="">All types</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
    {!list.length && <Card><Empty title={all.length ? 'No match' : 'Your diary is empty'}>{all.length ? 'Try another search.' : 'Log a session and it shows up here.'}</Empty></Card>}
    {list.slice(0, n).map(w => <Card key={w.id} className="session">
      <button className="sessionhead" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
        <span className="datebox"><b>{nice(w.date, { day: 'numeric' })}</b>{nice(w.date, { month: 'short' })}</span>
        <span className="grow"><b>{w.title}</b><small>{[w.type, w.duration_min && `${w.duration_min} min`, w.distance_km && `${fmt(w.distance_km, 2)} km`, volume(w) && `${fmt(volume(w))} kg`, w.rpe && `effort ${w.rpe}/10`].filter(Boolean).join(' · ')}</small></span><Icon n="right" /></button>
      {open === w.id && <div className="detail">
        {w.exercises.map((e, i) => <div className="row" key={i}><b>{e.name}</b><span>{e.sets.map(s => `${s.reps ?? '–'} × ${s.weight ?? 0} kg`).join('  ·  ') || 'No sets'}</span></div>)}
        {(w.avg_hr || w.calories) && <p className="muted">{[w.avg_hr && `Avg HR ${w.avg_hr} bpm`, w.calories && `${w.calories} kcal`].filter(Boolean).join(' · ')}</p>}
        {w.notes && <p className="note">{w.notes}</p>}
        <div className="formfoot"><Danger onConfirm={() => app.remove('workouts', w.id).catch(() => {})} /><button className="btn ghost" onClick={() => app.edit({ ...w, id: uid(), date: today() })}>Repeat today</button><button className="btn" onClick={() => app.edit(w)}>Edit</button></div>
      </div>}
    </Card>)}
    {list.length > n && <button className="btn ghost block" onClick={() => setN(n + 20)}>Show more</button>}
  </>;
}
