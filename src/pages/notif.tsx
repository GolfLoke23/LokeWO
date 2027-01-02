import React, { useEffect, useState } from 'react';
import type { App } from '../app';
import { call, currentSub, pushEnv, subscribe } from '../push';
import { Card } from '../ui';

const DAYS = ['Mån', 'Tis', 'Ons', 'Tors', 'Fre', 'Lör', 'Sön'];
type Row = { remind_on: boolean; remind_time: string; remind_days: number[]; plan_on: boolean; streak_on: boolean; rest_on: boolean };
const DEFAULT: Row = { remind_on: true, remind_time: '17:00', remind_days: [1, 2, 3, 4, 5], plan_on: true, streak_on: true, rest_on: true };

export function NotifCard({ app }: { app: App }) {
  const cloud = app.cloud, env = pushEnv();
  const [endpoint, setEndpoint] = useState<string | null>(null), [row, setRow] = useState<Row | null>(null), [busy, setBusy] = useState(false), [ready, setReady] = useState(false);
  useEffect(() => { (async () => {
    if (cloud && env.ok && !env.needInstall && Notification.permission === 'granted') {
      const sub = await currentSub();
      if (sub) { setEndpoint(sub.endpoint); try { const r = await cloud.push.get(sub.endpoint); if (r) setRow({ ...DEFAULT, ...r }) } catch {} }
    }
    setReady(true);
  })() }, []);
  if (!cloud) return <Card title="Notiser"><p className="muted">Notiser kräver att du är inloggad.</p></Card>;
  if (!env.ok || env.needInstall) return <Card title="Notiser">{env.needInstall
    ? <><p className="muted">På iPhone fungerar notiser bara när appen ligger på hemskärmen.</p><ol className="muted steps"><li>Öppna den här sidan i Safari.</li><li>Tryck på Dela-knappen och välj ”Lägg till på hemskärmen”.</li><li>Öppna Level Up från hemskärmen och kom tillbaka hit.</li></ol></>
    : <p className="muted">Den här webbläsaren stödjer inte notiser.</p>}</Card>;
  if (!ready) return <Card title="Notiser"><p className="muted">Laddar…</p></Card>;
  const fail = (e: any) => app.toast(e.message || 'Något gick fel');
  const enable = async () => { setBusy(true); try { const sub = await subscribe(); const r = { ...DEFAULT, endpoint: sub.endpoint, sub: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Stockholm' }; await cloud.push.save(r); setEndpoint(sub.endpoint); setRow({ ...DEFAULT }); app.toast('Notiser är på') } catch (e) { fail(e) } setBusy(false) };
  const disable = async () => { setBusy(true); try { const sub = await currentSub(); if (sub) { await cloud.push.del(sub.endpoint); await sub.unsubscribe() } setEndpoint(null); setRow(null); app.toast('Notiser är av') } catch (e) { fail(e) } setBusy(false) };
  const upd = async (p: Partial<Row>) => { if (!row || !endpoint) return; const n = { ...row, ...p }; setRow(n); try { await cloud.push.patch(endpoint, p) } catch (e) { fail(e) } };
  const test = async () => { try { await call(cloud, { endpoint, id: 'test', kind: 'test', seconds: 1 }); app.toast('Testnotis skickas om en liten stund') } catch (e) { fail(e) } };
  if (!endpoint || !row) return <Card title="Notiser"><p className="muted">Få en knuff när det är dags att träna, när din serie är i fara och när vilan mellan seten är slut.</p><button className="btn block" disabled={busy} onClick={enable}>{busy ? 'Slår på…' : 'Slå på notiser'}</button></Card>;
  const Check = ({ k, label, hint }: { k: keyof Row; label: string; hint?: string }) => <label className="check"><input type="checkbox" checked={!!row[k]} onChange={e => upd({ [k]: e.target.checked } as any)} /><span><b>{label}</b>{hint && <small>{hint}</small>}</span></label>;
  return <Card title="Notiser" aside={<span className="pill">På</span>}>
    <Check k="remind_on" label="Träningspåminnelse" hint="Bara om du inte loggat något den dagen" />
    {row.remind_on && <div className="remindbox"><input type="time" aria-label="Klockslag" value={row.remind_time.slice(0, 5)} onChange={e => e.target.value && upd({ remind_time: e.target.value })} />
      <div className="chips">{DAYS.map((d, i) => <button type="button" key={d} className={row.remind_days.includes(i + 1) ? 'on' : ''} onClick={() => upd({ remind_days: row.remind_days.includes(i + 1) ? row.remind_days.filter(x => x !== i + 1) : [...row.remind_days, i + 1].sort() })}>{d}</button>)}</div></div>}
    <Check k="plan_on" label="Planerade pass" hint="30 minuter innan tiden du satt i kalendern" />
    <Check k="streak_on" label="Serien i fara" hint="Lördag och söndag om veckan är tom" />
    <Check k="rest_on" label="Pausen är slut" hint="Även när skärmen är släckt" />
    <div className="btnrow"><button className="btn ghost" onClick={test}>Skicka testnotis</button><button className="btn ghost danger" disabled={busy} onClick={disable}>Stäng av</button></div>
  </Card>;
}
