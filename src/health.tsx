import React, { useState } from 'react';
import type { App } from './app';
import { fmt, nice } from './lib/stats';
import { Bars, Card, Danger, Empty, Line, Seg } from './ui';

const METRICS = [['steps', 'Steg', 'steg'], ['resting_hr', 'Vilopuls', 'bpm'], ['active_kcal', 'Aktiv energi', 'kcal'], ['weight_kg', 'Vikt', 'kg']] as const;

export function HealthCard({ app }: { app: App }) {
  const days = app.data.health; const [m, set] = useState<(typeof METRICS)[number][0]>('steps');
  const [, , unit] = METRICS.find(x => x[0] === m)!;
  const points = days.filter(d => d[m] != null).slice(-30).map(d => ({ label: nice(d.date, { day: 'numeric', month: 'short' }), value: d[m]! }));
  return <Card title="Apple Hälsa" aside={<Seg value={m} set={set} options={METRICS.map(x => [x[0], x[1]] as [string, string])} />}>
    {!days.length ? <Empty title="Inte kopplad än"><button className="link" onClick={() => app.go('profile')}>Ställ in under Profil</button></Empty>
      : !points.length ? <Empty title="Inga värden för det än" />
      : m === 'steps' || m === 'active_kcal' ? <Bars data={points} unit={unit} /> : <Line data={points} unit={unit} />}
    {days.length > 0 && <p className="muted">Senaste dagen: {nice(days[days.length - 1].date)}. Värdena uppdateras när genvägen körs.</p>}
  </Card>;
}

const Copy = ({ app, label, value }: { app: App; label: string; value: string }) => <div className="copyrow"><div><small>{label}</small><code>{value}</code></div>
  <button className="btn ghost" onClick={() => navigator.clipboard.writeText(value).then(() => app.toast(label + ' kopierad'), () => app.toast('Kunde inte kopiera. Håll in texten i stället.'))}>Kopiera</button></div>;

export function HealthSetup({ app }: { app: App }) {
  const [token, set] = useState(''), [busy, setBusy] = useState(false);
  const cloud = app.cloud; const info = app.data.healthLink;
  if (!cloud) return <Card title="Apple Hälsa"><p className="muted">Logga in för att koppla Apple Hälsa.</p></Card>;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); await app.reload() } catch (e: any) { app.toast(e.message) } setBusy(false) };
  const latest = app.data.health[app.data.health.length - 1];
  return <Card title="Apple Hälsa">
    <p className="muted">{info ? (info.last_used ? `Kopplad. Senast mottaget ${new Date(info.last_used).toLocaleString('sv-SE').slice(0, 16)}.` : 'Nyckeln är skapad. Väntar på att genvägen körs.') : 'En genväg på din iPhone skickar dagens värden till kontot. Ingen app att köpa.'}
      {latest && ` Senast: ${[latest.steps != null && fmt(latest.steps) + ' steg', latest.resting_hr != null && latest.resting_hr + ' bpm', latest.weight_kg != null && latest.weight_kg + ' kg'].filter(Boolean).join(', ')}.`}</p>
    <div className="btnrow"><button className="btn" disabled={busy} onClick={() => run(async () => set(await cloud.rpc('create_health_token')))}>{info ? 'Skapa ny nyckel' : 'Skapa nyckel'}</button>
      {info && <Danger label="Koppla från" onConfirm={() => run(async () => { await cloud.rpc('revoke_health_token'); set('') })} />}</div>
    {token && <>
      <p className="note">Nyckeln visas bara nu. Den som har den kan lägga in värden på ditt konto. En ny nyckel stänger den gamla.</p>
      <Copy app={app} label="URL" value={cloud.url + '/rest/v1/rpc/ingest_health'} />
      <Copy app={app} label="apikey (header)" value={cloud.key} />
      <Copy app={app} label="token" value={token} />
    </>}
    <details><summary>Så bygger du genvägen</summary><ol className="bullets">
      <li>Öppna Genvägar → + → lägg till ”Sök efter hälsoprover” (Find Health Samples). Typ: Steg. Filter: startdatum är idag.</li>
      <li>Lägg till ”Beräkna statistik”: Summa. Sedan ”Ange variabel” med namnet steps.</li>
      <li>Gör samma sak för vilopuls (medelvärde → restingHR), aktiv energi (summa → kcal) och vikt (sortera på startdatum, senaste först, gräns 1, inget datumfilter → weight).</li>
      <li>Lägg till ”Hämta innehåll på URL” med URL:en ovan. Metod: POST.</li>
      <li>Rubriker: apikey = apikey ovan.</li>
      <li>Begärans innehåll: JSON, alla som Text: token, steps, resting_hr, active_kcal, weight_kg. Sätt rätt variabel i varje.</li>
      <li>Kör en gång och tillåt åtkomst. Svaret ska vara ”Saved” och datumet.</li>
      <li>Fliken Automation → Tid på dagen 23:00, dagligen, kör direkt → välj genvägen.</li></ol>
      <p className="muted">Hälsodata är låst när telefonen är låst, så en tidsstyrd körning kan misslyckas. Du kan också köra den när du öppnar en app, eller trycka själv. Blir stegen högre än i Hälsa, filtrera på Källa = din klocka.</p></details>
    {app.data.health.length > 0 && <Danger label="Radera all hälsodata" onConfirm={() => run(() => cloud.deleteHealth())} />}
  </Card>;
}
