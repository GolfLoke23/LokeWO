// Calendar subscription for the phone. The key in the link is the user's private feed token.
export default async function handler(req, res) {
  const url = process.env.FOS_SUPABASE_URL || 'https://xaahqombzlxvkahwdprc.supabase.co';
  const anon = process.env.FOS_SUPABASE_ANON_KEY || 'sb_publishable_ejD2xx82A8CJCGDIw1tf6A_J6N3U-l3';
  const k = String(req.query.k || '');
  if (!/^[0-9a-f]{64}$/.test(k)) return res.status(404).end();
  const r = await fetch(`${url}/rest/v1/rpc/calendar_feed`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ k }) });
  if (!r.ok) return res.status(502).end();
  const ics = await r.json();
  if (!ics) return res.status(404).end();
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(ics);
}
