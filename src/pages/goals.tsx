import React, { useEffect, useRef, useState } from 'react';
import type { App } from '../app';
import { Goal, GoalKind, Plan } from '../lib/types';
import { uid } from '../lib/store';
import { fmt, goalProgress, lifts, nice, today } from '../lib/stats';
import { analyse, answer, weeklySummary } from '../lib/coach';
import { Bar, Card, Danger, Empty, Field, Form, Head, Modal } from '../ui';

const KINDS: [GoalKind, string, string][] = [['sessions', 'Number of sessions', 'sessions'], ['volume', 'Total lifting volume', 'kg'], ['distance', 'Total distance', 'km'], ['lift', 'Heaviest lift', 'kg'], ['manual', 'Custom (update yourself)', '']];

function GoalEditor({ app, goal, close }: { app: App; goal: Goal; close: () => void }) {
  const [g, set] = useState(goal); const exists = app.data.goals.some(x => x.id === g.id); const up = (x: Partial<Goal>) => set({ ...g, ...x });
  const ls = lifts(app.data.workouts);
  const n = (k: 'start_value' | 'target' | 'current_value', label: string) => <Field label={label}><input type="number" step="any" required value={Number.isNaN(g[k]) ? '' : g[k]} onChange={e => up({ [k]: e.target.value === '' ? NaN : +e.target.value })} /></Field>;
  return <Modal title={exists ? 'Edit goal' : 'New goal'} close={close}>
    <Form extra={exists && <Danger onConfirm={async () => { try { await app.remove('goals', g.id); close() } catch {} }} />} onSubmit={async () => {
      const auto = ['sessions', 'volume', 'distance'].includes(g.kind);
      const start_value = auto ? 0 : g.start_value, current_value = g.kind === 'manual' ? g.current_value : 0;
      if (g.target === start_value) throw new Error('The target must differ from the starting value.');
      if (g.deadline && g.deadline < g.start_date) throw new Error('The deadline is before the start date.');
      await app.save('goals', { ...g, title: g.title.trim(), start_value, current_value, exercise: g.kind === 'lift' ? g.exercise!.trim() : null, unit: g.kind === 'manual' ? g.unit : KINDS.find(k => k[0] === g.kind)![2] }); close();
    }}>
      <div className="fields">
        <Field label="Goal" wide><input required maxLength={80} value={g.title} placeholder="e.g. Bench 100 kg" onChange={e => up({ title: e.target.value })} /></Field>
        <Field label="How is it measured?" wide><select value={g.kind} onChange={e => up({ kind: e.target.value as GoalKind })}>{KINDS.map(k => <option key={k[0]} value={k[0]}>{k[1]}</option>)}</select></Field>
        {g.kind === 'lift' && <Field label="Exercise" wide><input required list="goalex" value={g.exercise || ''} onChange={e => { const l = ls.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); up({ exercise: e.target.value, start_value: l?.maxWeight ?? 0 }) }} /><datalist id="goalex">{ls.map(l => <option key={l.name} value={l.name} />)}</datalist></Field>}
        {g.kind === 'manual' && <><Field label="Unit"><input maxLength={20} value={g.unit} placeholder="kg, min, reps" onChange={e => up({ unit: e.target.value })} /></Field>{n('start_value', 'Starting value')}{n('current_value', 'Current value')}</>}
        {g.kind === 'lift' && n('start_value', 'Starting weight (kg)')}
        {n('target', 'Target')}
        <Field label="Count from"><input type="date" required value={g.start_date} onChange={e => up({ start_date: e.target.value })} /></Field>
        <Field label="Deadline (optional)"><input type="date" value={g.deadline || ''} onChange={e => up({ deadline: e.target.value || null })} /></Field>
      </div></Form></Modal>;
}
export function Goals({ app }: { app: App }) {
  const [editing, set] = useState<Goal | null>(null); const { goals, workouts } = app.data;
  const blank = (): Goal => ({ id: uid(), title: '', kind: 'sessions', exercise: null, unit: '', start_value: 0, target: NaN, current_value: 0, start_date: today(), deadline: null });
  const done = goals.filter(g => goalProgress(g, workouts).pct >= 100).length;
  return <>
    <Head eyebrow="Goals" strong={goals.length ? `${goals.length - done} in motion.` : 'Pick a target.'} soft={goals.length ? `${done} reached.` : 'Make it measurable.'}><button className="btn" onClick={() => set(blank())}>New goal</button></Head>
    {!goals.length && <Card><Empty title="No goals yet">Sessions, volume, distance and lift goals update themselves as you log.</Empty></Card>}
    <div className="grid two">{goals.map(g => { const p = goalProgress(g, workouts); return <Card key={g.id} title={g.title} aside={<button className="link" onClick={() => set(g)}>Edit</button>}>
      <div className="goalnum"><b>{p.pct}%</b><span>{fmt(p.current, 1)} / {fmt(g.target, 1)} {g.unit}</span></div><Bar pct={p.pct} />
      <p>{p.message}</p><p className="muted">{g.deadline ? `Deadline ${nice(g.deadline)} · ${p.left! >= 0 ? p.left + ' days left' : 'passed'}` : 'No deadline'}</p></Card> })}</div>
    {editing && <GoalEditor app={app} goal={editing} close={() => set(null)} />}
  </>;
}

type Msg = { me?: boolean; text: string; plan?: Plan[]; added?: boolean };
let history_: Msg[] = []; let owner: any = null;
export function Coach({ app }: { app: App }) {
  if (owner !== app.cloud?.session?.user.id) { owner = app.cloud?.session?.user.id; history_ = [] }
  const [msgs, set] = useState<Msg[]>(history_), [q, setQ] = useState(''), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null); const a = analyse(app.data);
  useEffect(() => { history_ = msgs; if (msgs.length) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [msgs]);
  const ask = async (text: string) => {
    if (!text.trim() || busy) return; setQ(''); set(m => [...m, { me: true, text }]); setBusy(true);
    let reply: Msg = answer(text, app.data);
    if (app.cloud && !reply.plan) try {
      const d = app.data, context = { today: today(), weekly_target: d.profile.weekly_target, focus: d.profile.focus, goals: d.goals.map(g => ({ title: g.title, ...goalProgress(g, d.workouts) })), recent_sessions: [...d.workouts].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 40).map(({ id, ...w }) => w) };
      const r = await fetch('/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await app.cloud.token()) }, body: JSON.stringify({ question: text, context }) });
      if (r.ok) reply = { text: (await r.json()).text };
    } catch {}
    set(m => [...m, reply]); setBusy(false);
  };
  const addPlan = async (i: number) => { try { for (const p of msgs[i].plan!) await app.save('plans', p); set(m => m.map((x, k) => (k === i ? { ...x, added: true } : x))); app.toast('Added to your calendar') } catch {} };
  const col = (title: string, list: string[], none: string) => <Card title={title}>{list.length ? <ul className="bullets">{list.slice(0, 5).map(t => <li key={t}>{t}</li>)}</ul> : <p className="muted">{none}</p>}</Card>;
  return <>
    <Head eyebrow="Coach · reads only what you have logged" strong={a.weak.length ? `${a.weak.length} thing${a.weak.length > 1 ? 's' : ''} to work on.` : 'Your coach.'} soft={a.good.length ? `${a.good.length} going well.` : 'Ask away.'} />
    <div className="grid wide">
      <Card title="Ask the coach" className="chat">
        <div className="msgs">{!msgs.length && <div className="bubble">I analyse your logged sessions, goals and weekly target using fixed training rules. The coach does not read Apple Health values.</div>}
          {msgs.map((m, i) => <div key={i} className={'bubble' + (m.me ? ' me' : '')}>{m.text}{m.plan && <button className="btn" disabled={m.added} onClick={() => addPlan(i)}>{m.added ? 'Added' : 'Add to calendar'}</button>}</div>)}
          {busy && <div className="bubble">Thinking…</div>}<div ref={end} /></div>
        <div className="chips">{['Weekly summary', 'What is going well?', 'Where am I weak?', 'How can I improve?', 'Plan next week'].map(s => <button key={s} onClick={() => ask(s)}>{s}</button>)}</div>
        <form className="ask" onSubmit={e => { e.preventDefault(); ask(q) }}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about your training" aria-label="Question" maxLength={500} /><button className="btn">Send</button></form>
      </Card>
      <div><Card title="This week"><p className="pre">{weeklySummary(app.data)}</p></Card>{col('Progress', a.good, 'Nothing to confirm yet.')}{col('Weak spots', a.weak, 'None detected.')}{col('Suggestions', a.tips, '')}</div>
    </div>
  </>;
}
