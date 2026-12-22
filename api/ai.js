// Valfri AI-coach. Aktiveras bara om du lägger ANTHROPIC_API_KEY i Vercel (Settings > Environment Variables).
// Lägg gärna också APP_SECRET så att bara du kan använda den (se README).
export default async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;
  const secret = process.env.APP_SECRET || '';
  if (req.method === 'GET') return res.status(200).json({ ok: !!key });
  if (!key) return res.status(503).json({ error: 'AI är inte påslagen' });
  if (secret && req.headers['x-app-secret'] !== secret) return res.status(401).json({ error: 'Fel hemlig kod' });
  try {
    const prompt = String((req.body && req.body.prompt) || '').slice(0, 20000);
    if (!prompt) return res.status(400).json({ error: 'Tom fråga' });
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 1200,
        system: 'Svara ENDAST med giltig JSON utan förklaringar eller kodstaket.',
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!r.ok) return res.status(502).json({ error: 'AI-tjänsten svarade ' + r.status });
    const j = await r.json();
    let text = ((j.content || []).find(c => c.type === 'text') || {}).text || '';
    text = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
    return res.status(200).json({ data: JSON.parse(text) });
  } catch (e) {
    return res.status(500).json({ error: 'Kunde inte tolka svaret' });
  }
}
