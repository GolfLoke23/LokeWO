// "Rest is over" push. The phone asks for a notification in N seconds; it is sent only if the timer was not restarted or cancelled.
import { waitUntil } from '@vercel/functions';
import { payload, send, setup } from './_push.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const url = (process.env.FOS_SUPABASE_URL || 'https://xaahqombzlxvkahwdprc.supabase.co').replace(/\/+$/, '');
  const key = process.env.FOS_SUPABASE_ANON_KEY || 'sb_publishable_ejD2xx82A8CJCGDIw1tf6A_J6N3U-l3';
  if (!setup()) return res.status(501).json({ error: 'Push is not configured' });
  const auth = req.headers.authorization || '';
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: auth } });
  if (!who.ok) return res.status(401).json({ error: 'Sign in first' });
  const { endpoint, seconds, id, kind } = req.body || {};
  if (typeof endpoint !== 'string' || typeof id !== 'string' || id.length > 40) return res.status(400).json({ error: 'Bad request' });
  const secs = Math.min(240, Math.max(kind === 'test' ? 1 : 5, Math.round(Number(seconds) || 0)));
  const h = { apikey: key, Authorization: auth, 'Content-Type': 'application/json' }, row = `${url}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`;
  // RLS limits this to the caller's own subscription; we also need the stored subscription to know where to send.
  const mine = await fetch(`${row}&select=sub,rest_on`, { headers: h }).then(r => (r.ok ? r.json() : []));
  if (!mine.length) return res.status(404).json({ error: 'Not subscribed' });
  if (kind !== 'test') {
    if (!mine[0].rest_on) return res.status(200).json({ skipped: true });
    await fetch(row, { method: 'PATCH', headers: h, body: JSON.stringify({ rest_id: id }) });
  }
  res.status(202).json({ ok: true, in: secs });
  waitUntil((async () => {
    await sleep(secs * 1000);
    if (kind !== 'test') {
      const now = await fetch(`${row}&select=rest_id`, { headers: h }).then(r => (r.ok ? r.json() : []));
      if (!now.length || now[0].rest_id !== id) return;
      await fetch(row, { method: 'PATCH', headers: h, body: JSON.stringify({ rest_id: null }) });
    }
    await send(mine[0].sub, payload({ kind: kind === 'test' ? 'test' : 'rest' }));
  })());
}
