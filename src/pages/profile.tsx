import React, { useState } from 'react';
import type { App } from '../app';
import { TL, TYPES } from '../lib/types';
import { builtInConfig, Cloud, getConfig, kv, readLocal } from '../lib/store';
import { fmt, nice, records, today } from '../lib/stats';
import { HealthSetup } from '../health';
import { Card, Danger, Empty, Field, Form, Head, Seg } from '../ui';

export function Auth({ cloud, recovery, initial, done }: { cloud: Cloud; recovery: boolean; initial: string; done: () => void }) {
  const [mode, set] = useState<'in' | 'up' | 'reset'>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [info, setInfo] = useState(initial), [show, setShow] = useState(false);
  return <div className="center"><div className="card authcard"><p className="eyebrow">FITNESS OS</p><h1>{recovery ? 'Nytt lösenord.' : mode === 'up' ? 'Börja här.' : mode === 'reset' ? 'Återställ lösenord.' : 'Välkommen tillbaka.'}</h1>
    {!recovery && <Seg value={mode} set={(m: any) => { set(m); setInfo('') }} options={[['in', 'Logga in'], ['up', 'Skapa konto'], ['reset', 'Glömt?']]} />}
    <Form submit={recovery ? 'Spara lösenord' : mode === 'in' ? 'Logga in' : mode === 'up' ? 'Skapa konto' : 'Skicka återställningsmejl'} onSubmit={async () => {
      setInfo('');
      if (recovery) { await cloud.setPassword(pw); done() }
      else if (mode === 'in') { await cloud.signIn(email, pw); done() }
      else if (mode === 'up') { (await cloud.signUp(email, pw)) ? done() : setInfo('Kolla mejlen och tryck på bekräftelselänken. Logga sedan in.') }
      else { await cloud.recover(email); setInfo('Finns det ett konto för adressen kommer en länk på mejlen.') }
    }}>
      {!recovery && <Field label="E-post" wide><input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>}
      {(recovery || mode !== 'reset') && <Field label="Lösenord" wide><input type={show ? 'text' : 'password'} required minLength={8} autoComplete={mode === 'in' && !recovery ? 'current-password' : 'new-password'} value={pw} onChange={e => setPw(e.target.value)} /></Field>}
      {(recovery || mode !== 'reset') && <button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Dölj lösenord' : 'Visa lösenord'}</button>}
      {info && <p className="note">{info}</p>}
    </Form>
    {!builtInConfig && <button className="link" onClick={() => { kv.del('fos.sb'); kv.del('fos.session'); location.reload() }}>Använd bara den här enheten</button>}
  </div></div>;
}

export function Profile({ app }: { app: App }) {
  const { data, cloud } = app; const [p, set] = useState(data.profile), [url, setUrl] = useState(getConfig()?.url || ''), [key, setKey] = useState(getConfig()?.key || ''), [busy, setBusy] = useState('');
  const local = cloud ? readLocal() : null, localCount = local ? local.workouts.length + local.plans.length + local.goals.length : 0;
  const framed = self !== top;
  const exportData = () => { if (framed) { navigator.clipboard.writeText(JSON.stringify(data)).then(() => app.toast('Säkerhetskopian kopierad. Klistra in den på ett säkert ställe.'), () => app.toast('Kunde inte kopiera här.')); return } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = `fitness-os-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) };
  const importData = async (d: any, label: string) => {
    setBusy(label);
    try {
      if (!d || !Array.isArray(d.workouts) || !Array.isArray(d.plans) || !Array.isArray(d.goals)) throw new Error('Filen är ingen säkerhetskopia från FITNESS OS.');
      if (d.workouts.some((w: any) => !w.id || !/^\d{4}-\d\d-\d\d$/.test(w.date) || !Array.isArray(w.exercises))) throw new Error('Säkerhetskopian har ett trasigt pass.');
      for (const w of d.workouts) await app.save('workouts', w);
      for (const x of d.plans) await app.save('plans', x);
      for (const g of d.goals) await app.save('goals', g);
      if (d.profile && !data.profile.name) await app.saveProfile(d.profile);
      app.toast(`Importerade ${d.workouts.length} pass`);
    } catch (e: any) { app.toast(e.message) }
    setBusy('');
  };
  const prs = records(data.workouts), ws = [...data.workouts].sort((a, b) => a.date.localeCompare(b.date));
  return <>
    <Head eyebrow="Profil och data" strong={(p.name || 'Du') + '.'} soft={ws.length ? `Tränar här sedan ${nice(ws[0].date, { month: 'long', year: 'numeric' })}.` : 'Gör den till din.'} sub={cloud ? `Inloggad som ${cloud.session?.user.email}` : 'Bara den här enheten'}>
      {cloud && <button className="btn ghost" onClick={async () => { await cloud.signOut(); location.reload() }}>Logga ut</button>}</Head>
    <div className="grid two">
      <Card title="Om dig"><Form onSubmit={async () => { await app.saveProfile({ ...p, theme: data.profile.theme }); app.toast('Profilen sparad') }}>
        <div className="fields"><Field label="Namn" wide><input value={p.name} maxLength={60} onChange={e => set({ ...p, name: e.target.value })} /></Field>
          <Field label="Pass per vecka (mål)"><input type="number" required min={1} max={14} value={p.weekly_target || ''} onChange={e => set({ ...p, weekly_target: +e.target.value })} /></Field>
          <Field label="Huvudmål med träningen" wide><textarea rows={2} maxLength={300} value={p.focus} onChange={e => set({ ...p, focus: e.target.value })} /></Field></div>
        <Field label="Träning du gillar" wide><div className="chips">{TYPES.map(t => <button type="button" key={t} className={p.sports.includes(t) ? 'on' : ''} onClick={() => set({ ...p, sports: p.sports.includes(t) ? p.sports.filter(x => x !== t) : [...p.sports, t] })}>{TL[t]}</button>)}</div></Field>
      </Form></Card>
      <div>
        <Card title="Utseende"><Seg value={data.profile.theme} set={(theme: string) => app.saveProfile({ ...data.profile, theme }).catch(() => {})} options={[['dusk', 'Skymning'], ['fjord', 'Fjord'], ['night', 'Natt']]} /></Card>
        <HealthSetup app={app} />
        <Card title="Din data"><p className="muted">{fmt(data.workouts.length)} pass · {data.plans.length} planerade dagar · {data.goals.length} mål</p>
          <div className="btnrow"><button className="btn ghost" onClick={exportData}>{framed ? 'Kopiera säkerhetskopia' : 'Exportera säkerhetskopia'}</button>
            <label className="btn ghost">{busy === 'file' ? 'Importerar…' : 'Importera säkerhetskopia'}<input type="file" accept="application/json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await importData(JSON.parse(await f.text()), 'file') } catch { app.toast('Kunde inte läsa filen.') } }} /></label>
            {localCount > 0 && <button className="btn" disabled={!!busy} onClick={() => importData(local, 'local')}>{busy === 'local' ? 'Laddar upp…' : 'Ladda upp data från enheten'}</button>}
            {!cloud && data.workouts.length + data.goals.length + data.plans.length > 0 && <Danger label="Radera data på enheten" onConfirm={() => { kv.del('fos.data.v1'); app.reload() }} />}</div></Card>
        <Card title="Synk (Supabase)">{framed ? <p className="muted">Förhandsvisningen kan inte nå servern.</p> : builtInConfig ? <p className="muted">Ansluten. Bara ditt konto kommer åt din data.</p> :
          <Form submit={cloud ? 'Update connection' : 'Connect'} onSubmit={async () => {
            const u = url.trim().replace(/\/+$/, ''), k = key.trim();
            if (!/^https:\/\//.test(u)) throw new Error('The URL should start with https://');
            if (k.startsWith('sb_secret_') || (() => { try { return JSON.parse(atob(k.split('.')[1])).role === 'service_role' } catch { return false } })()) throw new Error('That is a secret key. Use the publishable or anon key only.');
            const r = await fetch(u + '/auth/v1/settings', { headers: { apikey: k } }).catch(() => null);
            if (!r?.ok) throw new Error('Could not connect. Check the URL and key.');
            kv.del('fos.session'); kv.set('fos.sb', { url: u, key: k }); location.reload();
          }}><div className="fields"><Field label="Project URL" wide><input required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" /></Field><Field label="Publishable (anon) key" wide><input required value={key} onChange={e => setKey(e.target.value)} /></Field></div><p className="muted">Run supabase/schema.sql in your project first.</p></Form>}</Card>
      </div>
      <Card title="Personbästa">{prs.length ? <table><tbody>{prs.slice(0, 8).map((r, i) => <tr key={i}><td>{r.label}<small>{nice(r.date)}</small></td><td>{r.value}</td></tr>)}</tbody></table> : <Empty title="Inga rekord än" />}</Card>
      <Card title="Träningshistorik">{ws.length ? <><ul className="list">{ws.slice(-6).reverse().map(w => <li key={w.id}><button onClick={() => app.edit(w)}><span><b>{w.title}</b><small>{nice(w.date)}</small></span></button></li>)}</ul><button className="link" onClick={() => app.go('train')}>Hela historiken</button></> : <Empty title="Ingen historik än" />}</Card>
    </div>
  </>;
}
