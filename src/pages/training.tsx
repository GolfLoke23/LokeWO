import React, { useState } from 'react';
import type { App } from '../app';
import { Exercise, Plan, SESSION, TL, TYPES, Workout } from '../lib/types';
import { DESC, find } from '../lib/exercises';
import { Picker } from '../picker';
import { uid } from '../lib/store';
import { fmt, lifts, nice, today, volume } from '../lib/stats';
import { Card, Danger, Empty, Field, Form, Head, Icon, Modal, Seg } from '../ui';
import { restSecs, setRestSecs, startRest } from '../rest';

const num = (v: string) => (v === '' ? null : Number(v));
const Num = ({ v, set, ...p }: any) => <input type="number" inputMode="decimal" min="0" step="any" value={v ?? ''} onChange={e => set(num(e.target.value))} {...p} />;

export function WorkoutEditor({ app, initial, plan, close }: { app: App; initial?: Partial<Workout>; plan?: Plan; close: () => void }) {
  const [w, set] = useState<Workout>(() => ({ id: uid(), date: plan && plan.date <= today() ? plan.date : today(), type: plan?.type || app.data.profile.sports[0] || 'Strength', title: plan?.title || '', duration_min: null, distance_km: null, rpe: null, avg_hr: null, calories: null, notes: plan?.notes || '', ...structuredClone(initial || {}), exercises: structuredClone(initial?.exercises || []) }));
  const isEdit = app.data.workouts.some(x => x.id === w.id);
  const [picking, setPicking] = useState(false), [info, setInfo] = useState(-1), [rest, setRest] = useState(String(restSecs()));
  const up = (p: Partial<Workout>) => set(o => ({ ...o, ...p }));
  const ex = (i: number, f: (e: Exercise) => void) => set(o => { const c = structuredClone(o); f(c.exercises[i]); return c });
  const recent = [...new Set([...app.data.workouts].sort((a, b) => b.date.localeCompare(a.date)).flatMap(x => x.exercises.map(e => e.name)))].slice(0, 15);
  const addEx = (name: string) => set(o => { const p = last(name); return { ...o, exercises: [...o.exercises, { name, sets: p && p.sets.length ? p.sets.map(s => ({ reps: s.reps, weight: s.weight })) : [{ reps: null, weight: null }] }] } });
  const last = (name: string) => [...app.data.workouts].sort((a, b) => b.date.localeCompare(a.date)).filter(x => x.id !== w.id).flatMap(x => x.exercises).find(e => e.name.trim().toLowerCase() === name.trim().toLowerCase());
  const submit = async () => {
    if (w.date > today()) throw new Error('Ett loggat pass kan inte ligga i framtiden. Planera det i kalendern.');
    const exercises = w.exercises.filter(e => e.name.trim()).map(e => ({ name: e.name.trim(), sets: e.sets.filter(s => s.reps != null || s.weight != null).map(s => ({ reps: s.reps == null ? null : Math.round(s.reps), weight: s.weight })) }));
    const int = (n: number | null) => (n == null ? null : Math.round(n));
    await app.save('workouts', { ...w, title: w.title.trim() || SESSION[w.type], duration_min: int(w.duration_min), avg_hr: int(w.avg_hr), calories: int(w.calories), exercises });
    if (plan) await app.save('plans', { ...plan, workout_id: w.id });
    app.toast('Passet sparat'); close();
    app.summarize({ ...w, title: w.title.trim() || SESSION[w.type], duration_min: int(w.duration_min), avg_hr: int(w.avg_hr), calories: int(w.calories), exercises } as Workout, app.data.workouts.filter(x => x.id !== w.id));
  };
  return <Modal title={isEdit ? 'Ändra pass' : 'Logga pass'} close={close}>
    <Form onSubmit={submit} submit="Spara pass" extra={isEdit && <Danger onConfirm={async () => { try { await app.remove('workouts', w.id); close() } catch {} }} />}>
      <div className="chips">{TYPES.map(t => <button type="button" key={t} className={w.type === t ? 'on' : ''} onClick={() => up({ type: t })}>{TL[t]}</button>)}</div>
      <div className="fields">
        <Field label="Namn" wide><input value={w.title} maxLength={80} placeholder={SESSION[w.type]} onChange={e => up({ title: e.target.value })} /></Field>
        <Field label="Datum"><input type="date" required max={today()} value={w.date} onChange={e => up({ date: e.target.value })} /></Field>
        <Field label="Tid (min)"><Num v={w.duration_min} set={(v: any) => up({ duration_min: v })} max="1440" /></Field>
        <Field label="Sträcka (km)"><Num v={w.distance_km} set={(v: any) => up({ distance_km: v })} max="1000" /></Field>
        <Field label="Snittpuls"><Num v={w.avg_hr} set={(v: any) => up({ avg_hr: v })} max="250" /></Field>
        <Field label="Kalorier"><Num v={w.calories} set={(v: any) => up({ calories: v })} max="20000" /></Field>
      </div>
      <Field label={`Hur jobbigt var det? ${w.rpe ? w.rpe + ' / 10' : '(valfritt)'}`} wide><div className="rpe">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <button type="button" key={n} className={w.rpe && n <= w.rpe ? 'on' : ''} onClick={() => up({ rpe: w.rpe === n ? null : n })}>{n}</button>)}</div></Field>
      {w.exercises.map((e, i) => { const prev = e.name && last(e.name); return <div className="exercise" key={i}>
        <div className="row"><span><b>{e.name}</b><small className="hint">{find(e.name) ? `${find(e.name)!.group} · ${find(e.name)!.gear}` : 'Egen övning'}</small></span>{DESC[e.name.toLowerCase()] && <button type="button" className="link" onClick={() => setInfo(info === i ? -1 : i)}>Info</button>}<button type="button" className="icon" aria-label="Ta bort övning" onClick={() => up({ exercises: w.exercises.filter((_, k) => k !== i) })}><Icon n="x" /></button></div>
        {prev && <small className="hint">Förra gången: {prev.sets.map(s => `${s.reps ?? '–'}×${s.weight ?? 0}`).join(', ')}</small>}
        {info === i && <p className="note">{DESC[e.name.toLowerCase()]}</p>}
        {find(e.name)?.group === 'Cardio' ? <small className="hint">Fyll i tid och sträcka högre upp.</small> : <>
        <div className="setrow headrow"><span>Set</span><span>Förra</span><span>Reps</span><span>Vikt (kg)</span><span /></div>
        {e.sets.map((s, j) => { const pv = prev ? (prev.sets[j] ?? prev.sets[prev.sets.length - 1]) : null; return <div className={'setrow' + (s.done ? ' done' : '')} key={j}><span>{j + 1}</span>
          <button type="button" className="prevset" disabled={!pv} aria-label={pv ? `Kopiera förra gången: ${pv.reps ?? 0} reps, ${pv.weight ?? 0} kg` : 'Ingen tidigare data'} onClick={() => pv && ex(i, x => { x.sets[j].reps = pv.reps; x.sets[j].weight = pv.weight })}>{pv ? `${pv.reps ?? '–'}×${pv.weight ?? 0}` : '–'}</button>
          <Num v={s.reps} aria-label={`Reps set ${j + 1}`} max="1000" onFocus={(e: any) => e.target.select()} set={(v: any) => ex(i, x => (x.sets[j].reps = v))} /><Num v={s.weight} aria-label={`Vikt set ${j + 1}`} max="2000" onFocus={(e: any) => e.target.select()} set={(v: any) => ex(i, x => (x.sets[j].weight = v))} />
          <button type="button" className="tick" aria-pressed={!!s.done} aria-label={`Klart set ${j + 1}`} onClick={() => { const was = !!s.done; ex(i, x => { const t = x.sets[j]; t.done = !was; if (!was && pv) { if (t.reps == null) t.reps = pv.reps; if (t.weight == null) t.weight = pv.weight } }); if (!was) startRest() }}>✓</button></div> })}
        <div className="btnrow"><button type="button" className="link" onClick={() => ex(i, x => x.sets.push({ reps: x.sets[x.sets.length - 1]?.reps ?? null, weight: x.sets[x.sets.length - 1]?.weight ?? null }))}>+ Lägg till set</button>{e.sets.length > 1 && <button type="button" className="link" onClick={() => ex(i, x => x.sets.pop())}>− Ta bort sista setet</button>}</div></>}
      </div> })}
      {w.exercises.length > 0 && <Field label="Vila mellan set" wide><Seg value={rest} set={(v: string) => { setRest(v); setRestSecs(+v) }} options={[['0', 'Av'], ['60', '60 s'], ['90', '90 s'], ['120', '2 min'], ['180', '3 min']]} /></Field>}
      {picking ? <Picker recent={recent} chosen={w.exercises.map(e => e.name)} add={addEx} done={() => setPicking(false)} />
        : <button type="button" className="btn ghost block" onClick={() => setPicking(true)}>+ Lägg till övning</button>}
      <Field label="Anteckningar" wide><textarea rows={3} value={w.notes} maxLength={2000} onChange={e => up({ notes: e.target.value })} /></Field>
    </Form></Modal>;
}

export function Training({ app }: { app: App }) {
  const [q, setQ] = useState(''), [type, setType] = useState(''), [open, setOpen] = useState<string | null>(null), [n, setN] = useState(20);
  const all = [...app.data.workouts].sort((a, b) => b.date.localeCompare(a.date));
  const list = all.filter(w => (!type || w.type === type) && (w.title + w.notes + w.exercises.map(e => e.name).join(' ')).toLowerCase().includes(q.toLowerCase()));
  return <>
    <Head eyebrow="Träningsdagbok" strong={`${all.length} pass.`} soft={all.length ? 'Varje rep sparad.' : 'Börja logga.'}><button className="btn" onClick={() => app.edit()}>Logga pass</button></Head>
    <div className="filters"><input type="search" placeholder="Sök namn, övning eller anteckning" value={q} onChange={e => setQ(e.target.value)} /><select value={type} onChange={e => setType(e.target.value)} aria-label="Filtrera på typ"><option value="">Alla typer</option>{TYPES.map(t => <option key={t} value={t}>{TL[t]}</option>)}</select></div>
    {!list.length && <Card><Empty title={all.length ? 'Inga träffar' : 'Dagboken är tom'}>{all.length ? 'Prova en annan sökning.' : 'Logga ett pass så visas det här.'}</Empty></Card>}
    {list.slice(0, n).map(w => <Card key={w.id} className="session">
      <button className="sessionhead" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
        <span className="datebox"><b>{nice(w.date, { day: 'numeric' })}</b>{nice(w.date, { month: 'short' })}</span>
        <span className="grow"><b>{w.title}</b><small>{[TL[w.type], w.duration_min && `${w.duration_min} min`, w.distance_km && `${fmt(w.distance_km, 2)} km`, volume(w) && `${fmt(volume(w))} kg`, w.rpe && `ansträngning ${w.rpe}/10`].filter(Boolean).join(' · ')}</small></span><Icon n="right" /></button>
      {open === w.id && <div className="detail">
        {w.exercises.map((e, i) => <div className="row" key={i}><b>{e.name}</b><span>{e.sets.map(s => `${s.reps ?? '–'} × ${s.weight ?? 0} kg`).join('  ·  ') || 'Inga set'}</span></div>)}
        {(w.avg_hr || w.calories) && <p className="muted">{[w.avg_hr && `Snittpuls ${w.avg_hr} bpm`, w.calories && `${w.calories} kcal`].filter(Boolean).join(' · ')}</p>}
        {w.notes && <p className="note">{w.notes}</p>}
        <div className="formfoot"><Danger onConfirm={() => app.remove('workouts', w.id).catch(() => {})} /><button className="btn ghost" onClick={() => app.edit({ ...w, id: uid(), date: today() })}>Gör om idag</button><button className="btn" onClick={() => app.edit(w)}>Ändra</button></div>
      </div>}
    </Card>)}
    {list.length > n && <button className="btn ghost block" onClick={() => setN(n + 20)}>Visa fler</button>}
  </>;
}
