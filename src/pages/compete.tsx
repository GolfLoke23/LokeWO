import React, { useCallback, useEffect, useState } from 'react';
import { App } from '../app';
import { addDays, fmt, nice, today, weekStart } from '../lib/stats';
import { Card, Danger, Empty, Field, Form, Head, Seg } from '../ui';

type Member = { name: string; me: boolean; challenge: number; days: Record<string, number> };
const COLORS = ['#ff7a2f', '#19f2a1', '#4da3ff', '#ff6fb1', '#ffd24a', '#b57bff', '#35e0e0', '#ff5d6c'];
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(8)); const s = [...r].map(n => CHARS[n % CHARS.length]).join(''); return s.slice(0, 4) + '-' + s.slice(4) };

function streak(days: Record<string, number>) {
  let d = days[today()] !== undefined ? today() : addDays(today(), -1), n = 0;
  while (days[d] !== undefined) { n++; d = addDays(d, -1) }
  return n;
}

function Board({ title, list, value, unit }: { title: string; list: Member[]; value: (m: Member) => number; unit: string }) {
  const rows = list.map(m => ({ m, v: value(m) })).sort((a, b) => b.v - a.v), max = Math.max(1, rows[0]?.v || 0);
  return <Card title={title}><ul className="list">{rows.map(({ m, v }, i) => <li key={i} className={'rank' + (m.me ? ' me' : '')}>
    <div className="row between"><b>{rows.findIndex(r => r.v === v) + 1}. {m.name}{m.me ? ' (du)' : ''}{v > 0 && v === rows[0].v ? ' 👑' : ''}</b><span>{fmt(v)} {unit === 'dagar' && v === 1 ? 'dag' : unit}</span></div>
    <div className="progress"><i style={{ width: (v / max) * 100 + '%' }} /></div></li>)}</ul></Card>;
}

function TeamCalendar({ list }: { list: Member[] }) {
  const [shift, setShift] = useState(0), [sel, setSel] = useState('');
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  const month = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), offset = (first.getDay() + 6) % 7;
  const date = (n: number) => `${month}-${String(n).padStart(2, '0')}`;
  const who = (d: string) => list.filter(m => m.days[d] !== undefined);
  return <Card title="Lagkalender">
    <div className="row between"><button type="button" className="btn ghost" aria-label="Förra månaden" onClick={() => { setShift(shift - 1); setSel('') }}>‹</button><b>{first.toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' })}</b><button type="button" className="btn ghost" aria-label="Nästa månad" onClick={() => { setShift(shift + 1); setSel('') }}>›</button></div>
    <div className="teamcal">{['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((d, i) => <span key={i}>{d}</span>)}{Array.from({ length: offset }, (_, i) => <span key={'o' + i} />)}
      {Array.from({ length: count }, (_, i) => { const d = date(i + 1); return <button type="button" key={d} className={(d === today() ? 'now ' : '') + (d === sel ? 'sel' : '')} aria-label={`${nice(d)}: ${who(d).map(m => m.name).join(', ') || 'ingen'}`} onClick={() => setSel(d)}>{i + 1}<em>{list.map((m, k) => m.days[d] !== undefined && <i key={k} style={{ background: COLORS[k % COLORS.length] }} />)}</em></button> })}</div>
    <div className="legend">{list.map((m, k) => <span key={k}><i style={{ background: COLORS[k % COLORS.length] }} />{m.name}</span>)}</div>
    <p className="hint">{sel ? `${nice(sel)}: ${who(sel).map(m => m.name).join(', ') || 'ingen'} ${who(sel).length ? 'tränade' : 'tränade inte'}` : 'Tryck på en dag för att se vem som tränade.'}</p>
  </Card>;
}

export function Compete({ app }: { app: App }) {
  const cloud = app.cloud;
  const [list, setList] = useState<Member[] | null>(null), [code, setCode] = useState(''), [error, setError] = useState('');
  const [period, setPeriod] = useState('week'), [name, setName] = useState(app.data.profile.name), [join, setJoin] = useState('');
  const load = useCallback(async () => {
    if (!cloud) return;
    try { const [t, b] = await Promise.all([cloud.team(), cloud.rpc('compete_board')]); setCode(t?.code || ''); setList(b); setError('') } catch (e: any) { setError(e.message) }
  }, [cloud]);
  useEffect(() => { load(); const t = setInterval(() => !document.hidden && load(), 30000); return () => clearInterval(t) }, [load, app.data.workouts]);
  const run = async (fn: () => Promise<any>, msg?: string) => { try { await fn(); await load(); if (msg) app.toast(msg) } catch (e: any) { app.toast(e.message) } };

  if (!cloud) return <><Head eyebrow="Tävla" strong="Tävla" soft="mot andra." /><Card><Empty title="Kräver ett konto">Tävlingen fungerar när appen är ansluten och du är inloggad.</Empty></Card></>;
  if (!list) return <><Head eyebrow="Tävla" strong="Tävla" soft="mot andra." /><Card>{error ? <><p className="error">{error}</p><button className="btn" onClick={load}>Försök igen</button></> : <p className="hint">Hämtar laget…</p>}</Card></>;

  if (!code) {
    const enter = async (c: string) => {
      if (!name.trim()) throw new Error('Skriv ditt namn.');
      if (!/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(c)) throw new Error('Koden ser ut så här: ABCD-2345');
      await cloud.joinTeam(name.trim(), c, 4); await load(); app.toast('Du är med i laget');
    };
    return <><Head eyebrow="Tävla" strong="Tävla" soft="mot andra." />
      <Card title="Gå med i ett lag">
        <p className="hint">Lagkompisarna ser ditt namn, vilka dagar du tränat, hur länge och ditt veckomål. Aldrig övningar, vikter eller anteckningar.</p>
        <Form submit="Gå med" onSubmit={() => enter(join.trim().toUpperCase())}>
          <Field label="Ditt namn" wide><input value={name} maxLength={30} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Lagkod" wide><input value={join} maxLength={9} autoCapitalize="characters" placeholder="ABCD-2345" onChange={e => setJoin(e.target.value)} /></Field>
        </Form>
        <p className="hint">Har ingen skapat ett lag än?</p>
        <button type="button" className="btn ghost block" onClick={() => run(() => enter(newCode()))}>Skapa nytt lag</button>
      </Card></>;
  }

  const t = today(), from = period === 'week' ? weekStart(t) : period === 'month' ? t.slice(0, 8) + '01' : '';
  const dates = (m: Member, start = from) => Object.keys(m.days).filter(d => d >= start && d <= t);
  const me = list.find(m => m.me)!;
  const share = async () => { const text = `Gå med i mitt lag i FITNESS OS. Lagkod: ${code}\n${location.origin}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(code); app.toast('Koden är kopierad') } } catch {} };
  return <>
    <Head eyebrow={'Lag ' + code} strong={`${list.length} ${list.length === 1 ? 'medlem.' : 'medlemmar.'}`} soft={list.length < 2 ? 'Bjud in någon.' : 'Kör hårt.'}>
      <button className="btn" onClick={share}>Dela koden</button><button className="btn ghost" onClick={load}>Uppdatera</button></Head>
    {error && <p className="error">{error}</p>}
    <Seg value={period} set={setPeriod} options={[['week', 'Vecka'], ['month', 'Månad'], ['total', 'Totalt']]} />
    <div className="compete">
      <Board title="Träningsdagar" list={list} unit="dagar" value={m => dates(m).length} />
      <Board title="Träningstid" list={list} unit="min" value={m => dates(m).reduce((a, d) => a + m.days[d], 0)} />
      <Board title="Dagar i rad" list={list} unit="dagar" value={m => streak(m.days)} />
      <Card title="Veckans utmaning">
        <ul className="list">{list.map((m, i) => { const n = dates(m, weekStart(t)).length; return <li key={i} className={'rank' + (m.me ? ' me' : '')}><div className="row between"><b>{m.name}{m.me ? ' (du)' : ''}</b><span>{n >= m.challenge ? '🏅 Klart!' : `${n} / ${m.challenge} dagar`}</span></div><div className="progress"><i style={{ width: Math.min(100, (n / m.challenge) * 100) + '%' }} /></div></li> })}</ul>
        <p className="hint">Ditt mål, dagar per vecka:</p>
        <Seg value={String(me.challenge)} set={(v: string) => run(() => cloud.joinTeam(me.name, code, +v))} options={['2', '3', '4', '5', '6', '7'].map(n => [n, n] as [string, string])} />
      </Card>
      <TeamCalendar list={list} />
    </div>
    <Danger label="Lämna laget" onConfirm={() => run(cloud.leaveTeam, 'Du har lämnat laget')} />
  </>;
}
