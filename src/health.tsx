import React, { useState } from 'react';
import type { App } from './app';
import { fmt, nice } from './lib/stats';
import { Bars, Card, Danger, Empty, Line, Seg } from './ui';

const METRICS = [['steps', 'Steps', 'steps'], ['resting_hr', 'Resting HR', 'bpm'], ['active_kcal', 'Active energy', 'kcal'], ['weight_kg', 'Weight', 'kg']] as const;

export function HealthCard({ app }: { app: App }) {
  const days = app.data.health; const [m, set] = useState<(typeof METRICS)[number][0]>('steps');
  const [, , unit] = METRICS.find(x => x[0] === m)!;
  const points = days.filter(d => d[m] != null).slice(-30).map(d => ({ label: nice(d.date, { day: 'numeric', month: 'short' }), value: d[m]! }));
  return <Card title="Apple Health" aside={<Seg value={m} set={set} options={METRICS.map(x => [x[0], x[1]] as [string, string])} />}>
    {!days.length ? <Empty title="Not connected yet"><button className="link" onClick={() => app.go('profile')}>Set it up in Profile</button></Empty>
      : !points.length ? <Empty title="No values for this yet" />
      : m === 'steps' || m === 'active_kcal' ? <Bars data={points} unit={unit} /> : <Line data={points} unit={unit} />}
    {days.length > 0 && <p className="muted">Last received day: {nice(days[days.length - 1].date)}. Days are only as current as the last time your shortcut ran.</p>}
  </Card>;
}

const Copy = ({ app, label, value }: { app: App; label: string; value: string }) => <div className="copyrow"><div><small>{label}</small><code>{value}</code></div>
  <button className="btn ghost" onClick={() => navigator.clipboard.writeText(value).then(() => app.toast(label + ' copied'), () => app.toast('Could not copy. Press and hold the text instead.'))}>Copy</button></div>;

export function HealthSetup({ app }: { app: App }) {
  const [token, set] = useState(''), [busy, setBusy] = useState(false);
  const cloud = app.cloud; const info = app.data.healthLink;
  if (!cloud) return <Card title="Apple Health"><p className="muted">Sign in to a cloud account to connect Apple Health.</p></Card>;
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); await app.reload() } catch (e: any) { app.toast(e.message) } setBusy(false) };
  const latest = app.data.health[app.data.health.length - 1];
  return <Card title="Apple Health">
    <p className="muted">{info ? (info.last_used ? `Connected. Last received ${new Date(info.last_used).toLocaleString('sv-SE').slice(0, 16)}.` : 'Key created. Waiting for the first run of your shortcut.') : 'A shortcut on your iPhone sends daily totals to your account. No app to buy.'}
      {latest && ` Latest: ${[latest.steps != null && fmt(latest.steps) + ' steps', latest.resting_hr != null && latest.resting_hr + ' bpm', latest.weight_kg != null && latest.weight_kg + ' kg'].filter(Boolean).join(', ')}.`}</p>
    <div className="btnrow"><button className="btn" disabled={busy} onClick={() => run(async () => set(await cloud.rpc('create_health_token')))}>{info ? 'Make a new key' : 'Create key'}</button>
      {info && <Danger label="Disconnect" onConfirm={() => run(async () => { await cloud.rpc('revoke_health_token'); set('') })} />}</div>
    {token && <>
      <p className="note">The key is shown only now. Anyone with it can add health values to your account. A new key stops the old one.</p>
      <Copy app={app} label="URL" value={cloud.url + '/rest/v1/rpc/ingest_health'} />
      <Copy app={app} label="apikey (header)" value={cloud.key} />
      <Copy app={app} label="token" value={token} />
    </>}
    <details><summary>How to build the shortcut (Swedish iPhone: Genvägar)</summary><ol className="bullets">
      <li>Shortcuts → + → add “Find Health Samples”. Type: Steps. Add filter “Start Date is today”.</li>
      <li>Add “Calculate Statistics”: Sum. Then “Set Variable” named steps.</li>
      <li>Repeat for Resting Heart Rate (Average → restingHR), Active Energy (Sum → kcal) and Weight (sort by Start Date, latest first, limit 1, no date filter → weight).</li>
      <li>Add “Get Contents of URL” with the URL above. Method: POST.</li>
      <li>Headers: apikey = the apikey above.</li>
      <li>Request body JSON, all as Text: token, steps, resting_hr, active_kcal, weight_kg. Put the matching variable in each.</li>
      <li>Run it once and allow access. The reply should say “Saved” and the date.</li>
      <li>Automation tab → Time of Day 23:00, Daily, Run Immediately → pick the shortcut.</li></ol>
      <p className="muted">Health data is locked while the iPhone is locked, so a timed run can fail. You can also run it when you open an app, or tap it yourself. Steps summed from both iPhone and Watch may be higher than in Health; filter on Source = your Watch if so.</p></details>
    {app.data.health.length > 0 && <Danger label="Delete all health data" onConfirm={() => run(() => cloud.deleteHealth())} />}
  </Card>;
}
