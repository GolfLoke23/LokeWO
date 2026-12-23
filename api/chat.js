// AI-coach-chatt. Kräver att användaren är inloggad (Supabase) och att en AI-nyckel finns i Vercel:
//   ANTHROPIC_API_KEY  (Claude, betalas per användning)   eller   GEMINI_API_KEY (Google, har gratisnivå)
// Valfritt: ANTHROPIC_MODEL, GEMINI_MODEL
const SUPA_URL = process.env.SUPABASE_URL || 'https://rnsusdpozndwwrfwxcuw.supabase.co';
const SUPA_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_CuaGmTaElOzF11z4qphCaQ_fa9iB1TW';
const hits = new Map(); // enkel gräns per användare och timme (per serverinstans)
const LIMIT_PER_HOUR = 40;

const SYSTEM = `Du är LEVEL UP-coachen, en personlig tränings- och motivationscoach i en träningsapp. Svara alltid på svenska, kort och konkret (oftast 2-6 meningar, gärna korta punktlistor).
Tonen är positiv men realistisk. Utgå från användarens egna data nedan (pass, övningar, vanor, mål, kalender) när du svarar, och hitta inte på siffror som inte finns där. Saknas data, säg det och fråga.
Ge praktiska råd om träning, återhämtning, vanor och planering. Ge inga medicinska diagnoser; vid smärta, skada eller sjukdom, rekommendera att prata med läkare eller fysioterapeut. Uppmuntra säker teknik och gradvis ökning.
Användarens data (JSON):
`;

function clean(msgs) {
  const out = (Array.isArray(msgs) ? msgs : []).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, 2000) })).slice(-14);
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

export default async function handler(req, res) {
  const aKey = process.env.ANTHROPIC_API_KEY, gKey = process.env.GEMINI_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ok: !!(aKey || gKey) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Fel metod' });
  if (!aKey && !gKey) return res.status(503).json({ error: 'AI är inte påslagen' });

  const tok = String(req.headers.authorization || '').replace(/^Bearer /i, '');
  if (!tok) return res.status(401).json({ error: 'Logga in' });
  let user;
  try {
    const u = await fetch(SUPA_URL + '/auth/v1/user', { headers: { apikey: SUPA_KEY, authorization: 'Bearer ' + tok } });
    if (!u.ok) return res.status(401).json({ error: 'Logga in igen' });
    user = await u.json();
  } catch (e) { return res.status(502).json({ error: 'Kunde inte kontrollera inloggningen' }); }

  const hour = Math.floor(Date.now() / 3600000), key = user.id + ':' + hour;
  const n = (hits.get(key) || 0) + 1; hits.set(key, n);
  if (hits.size > 5000) for (const k of hits.keys()) if (!k.endsWith(':' + hour)) hits.delete(k);
  if (n > LIMIT_PER_HOUR) return res.status(429).json({ error: 'Du har chattat mycket den här timmen. Vänta en stund.' });

  const body = req.body || {};
  const messages = clean(body.messages);
  if (!messages.length) return res.status(400).json({ error: 'Tomt meddelande' });
  const system = SYSTEM + String(body.context || '{}').slice(0, 8000);

  try {
    let reply = '';
    if (aKey) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': aKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 700, system, messages })
      });
      if (!r.ok) return res.status(502).json({ error: 'AI-tjänsten svarade ' + r.status });
      const j = await r.json();
      reply = ((j.content || []).find(c => c.type === 'text') || {}).text || '';
    } else {
      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(gKey), {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: 700 }
        })
      });
      if (!r.ok) return res.status(502).json({ error: 'AI-tjänsten svarade ' + r.status });
      const j = await r.json();
      reply = (((j.candidates || [])[0] || {}).content || {}).parts ? j.candidates[0].content.parts.map(p => p.text || '').join('') : '';
    }
    if (!reply.trim()) return res.status(502).json({ error: 'Tomt svar från AI' });
    return res.status(200).json({ reply: reply.trim() });
  } catch (e) {
    return res.status(500).json({ error: 'Något gick fel' });
  }
}
