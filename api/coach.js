// Optional: real AI answers. Active only if ANTHROPIC_API_KEY is set in Vercel; otherwise the app uses its built-in rules.
export default async function handler(req, res) {
  const { ANTHROPIC_API_KEY: key, FOS_SUPABASE_URL: url, FOS_SUPABASE_ANON_KEY: anon, COACH_MODEL: model = 'claude-haiku-5-5' } = process.env;
  if (req.method !== 'POST') return res.status(405).end();
  if (!key || !url || !anon) return res.status(501).json({ error: 'AI coach not configured' });
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: req.headers.authorization || '' } });
  if (!who.ok) return res.status(401).json({ error: 'Sign in first' });
  const { question, context } = req.body || {};
  const content = JSON.stringify({ question: String(question || '').slice(0, 500), training_data: context });
  if (content.length > 60000) return res.status(413).json({ error: 'Too much data' });
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 700, system: 'You are a concise fitness coach. Use only the training data given. No health or watch data is connected: never invent sleep, HRV, recovery or body metrics. You are not a doctor; for pain or symptoms, advise seeing a professional. Plain text, no markdown. Answer in Swedish.', messages: [{ role: 'user', content }] }) });
  if (!r.ok) return res.status(502).json({ error: 'AI request failed' });
  const data = await r.json();
  res.json({ text: data.content.map(c => c.text || '').join('') });
}
