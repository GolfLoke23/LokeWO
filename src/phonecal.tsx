import React, { useEffect, useState } from 'react';
import { App } from './app';
import { Card, Danger } from './ui';

export function PhoneCalendar({ app }: { app: App }) {
  const cloud = app.cloud;
  const [token, set] = useState<string | null>(null), [ready, setReady] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { cloud?.feed().then(t => { set(t); setReady(true) }).catch(e => app.toast(e.message)) }, []);
  if (!cloud || !ready) return null;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); set(await cloud.feed()) } catch (e: any) { app.toast(e.message) } setBusy(false) };
  const link = `${location.host}/api/calendar?k=${token}`;
  return <Card title="Telefonens kalender">
    {!token ? <><p className="hint">Koppla en gång, så syns dina planerade pass i telefonens kalender.</p><button className="btn block" disabled={busy} onClick={() => run(cloud.createFeed)}>Koppla kalendern</button></>
      : <><a className="btn block" href={'webcal://' + link}>Öppna i iPhone-kalendern</a>
        <button className="btn ghost block" onClick={async () => { try { await navigator.clipboard.writeText('https://' + link); app.toast('Länken är kopierad') } catch { app.toast('Kunde inte kopiera här.') } }}>Kopiera länk (Google Kalender)</button>
        <p className="hint">Tryck på Prenumerera när telefonen frågar. Nya pass hämtas automatiskt, men det kan dröja. Alla med länken kan se passens namn och tider, så dela den inte.</p>
        <Danger label="Koppla från" onConfirm={() => run(cloud.deleteFeed)} /></>}
  </Card>;
}
