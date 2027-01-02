// Called by the database (pg_cron + pg_net) every 10 minutes with the notifications that are due.
import { timingSafeEqual } from 'node:crypto';
import { payload, send, setup } from './_push.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const secret = process.env.PUSH_SECRET;
  if (!secret || !setup()) return res.status(501).json({ error: 'Push is not configured' });
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer\s+/i, '')), want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return res.status(401).json({ error: 'Unauthorized' });
  const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 500).filter(x => x && x.sub && x.sub.endpoint);
  const out = await Promise.all(items.map(it => send(it.sub, payload(it))));
  res.json({ sent: out.filter(x => x === 'ok').length, gone: out.filter(x => x === 'gone').length, failed: out.filter(x => x === 'fail').length });
}
