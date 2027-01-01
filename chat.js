/* Coach-chatt. Laddas bara i den fristående appen (kräver /api/chat). */
(function () {
  const css = '#ch{position:fixed;inset:0;z-index:45;display:flex;flex-direction:column;background:radial-gradient(120% 60% at 50% 0%,#0f1830 0%,var(--bg) 60%)}#ch[hidden]{display:none}'
    + '.ch-top{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top) + 10px) 14px 10px;border-bottom:1px solid var(--line)}.ch-top b{flex:1;font-size:18px}.ch-top button{padding:8px 12px}'
    + '.ch-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}'
    + '.ch-m{max-width:86%;padding:11px 14px;border-radius:18px;line-height:1.45;font-size:16px;word-break:break-word}.ch-m p{margin:0 0 6px}.ch-m p:last-child{margin:0}'
    + '.ch-m.u{align-self:flex-end;background:linear-gradient(135deg,#19f2a1,#35c8ff);color:#04110c;border-bottom-right-radius:6px}'
    + '.ch-m.a{align-self:flex-start;background:#10152a;border:1px solid var(--line);border-bottom-left-radius:6px}'
    + '.ch-m.err{border-color:#ff8da1;color:#ffd5dc}'
    + '.ch-sug{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.ch-sug button{padding:9px 13px;border-radius:18px;font-size:14px}'
    + '.ch-bar{display:flex;gap:8px;align-items:flex-end;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);border-top:1px solid var(--line);background:var(--bg)}'
    + '.ch-bar textarea{flex:1;min-height:46px;max-height:130px;resize:none;border-radius:22px;padding:12px 16px;font-size:16px;line-height:1.3}.ch-bar button{border-radius:50%;width:46px;height:46px;padding:0;font-size:20px}'
    + '.ch-dots{display:inline-block;animation:chd 1.2s infinite}@keyframes chd{50%{opacity:.3}}';
  let msgs = [], busy = false, box, listEl, input, loaded = false, aiOff = false;
  const SUG = ['Hur går det för mig den här veckan?', 'Vad borde jag träna idag?', 'Hur går det med mina mål?', 'Hur ligger jag till med medaljerna?', 'Ge mig tre tips till nästa vecka'];

  function fill(el, text) {
    el.replaceChildren();
    String(text).split(/\n+/).forEach(line => {
      if (!line.trim()) return;
      const p = document.createElement('p');
      line.replace(/^\s*[-*•]\s+/, '• ').split('**').forEach((part, i) => { const n = i % 2 ? document.createElement('b') : document.createTextNode(''); if (i % 2) { n.textContent = part; p.append(n); } else p.append(part); });
      el.append(p);
    });
  }
  function bubble(role, text, extra) {
    const d = document.createElement('div'); d.className = 'ch-m ' + (role === 'user' ? 'u' : 'a') + (extra ? ' ' + extra : '');
    fill(d, text); listEl.append(d); listEl.scrollTop = listEl.scrollHeight; return d;
  }
  function renderAll() {
    listEl.replaceChildren();
    if (!msgs.length) {
      bubble('assistant', 'Hej! Jag är din coach. Fråga mig vad som helst om din träning, dina vanor och mål. Jag ser dina senaste pass och mål.');
      const s = document.createElement('div'); s.className = 'ch-sug';
      SUG.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => send(t); s.append(b); });
      listEl.append(s);
    } else msgs.forEach(m => bubble(m.role, m.content));
  }
  const persist = () => { try { store.save({id: 'setting-chat', type: 'setting', key: 'chat', msgs: msgs.slice(-40), createdAt: Date.now()}).catch(() => {}); } catch (e) {} };
  async function send(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    busy = true; input.value = ''; input.style.height = '';
    msgs.push({role: 'user', content: text.slice(0, 2000)}); renderAll();
    const wait = bubble('assistant', ''); wait.innerHTML = '<span class="ch-dots">Tänker …</span>';
    const local = () => { try { return window.localCoach ? window.localCoach(text) : null; } catch (e) { return null; } };
    try {
      if (aiOff) { const a = local(); if (a) { await new Promise(r => setTimeout(r, 350)); msgs.push({role: 'assistant', content: a}); persist(); renderAll(); busy = false; return; } }
      const tok = window.__levelupToken ? await window.__levelupToken() : '';
      let ctx = '{}'; try { ctx = JSON.stringify(coachContext()); } catch (e) {}
      const r = await fetch('api/chat', {method: 'POST', headers: {'content-type': 'application/json', authorization: 'Bearer ' + tok}, body: JSON.stringify({messages: msgs.slice(-14), context: ctx})});
      const j = await r.json().catch(() => ({}));
      if (!r.ok && (r.status === 503 || r.status === 404 || r.status === 502)) { aiOff = true; const a = local(); if (a) { msgs.push({role: 'assistant', content: a}); persist(); renderAll(); busy = false; return; } }
      if (!r.ok) throw new Error(r.status === 503 ? 'AI är inte påslagen än. Lägg in en API-nyckel i Vercel.' : r.status === 401 ? 'Du behöver logga in igen.' : (j.error || 'Något gick fel (' + r.status + ')'));
      msgs.push({role: 'assistant', content: j.reply}); persist(); renderAll();
    } catch (e) {
      const a = local();
      if (a && !(e && /logga in/i.test(String(e.message)))) { aiOff = true; msgs.push({role: 'assistant', content: a}); persist(); renderAll(); }
      else { msgs.pop(); renderAll(); bubble('assistant', String(e.message || e), 'err'); input.value = text; }
    }
    busy = false;
  }
  function open() {
    if (!box.parentNode) document.body.append(box);
    if (!loaded) { loaded = true; try { const d = entries.find(e => e.id === 'setting-chat'); if (d && Array.isArray(d.msgs)) msgs = d.msgs.slice(-40); } catch (e) {} }
    box.hidden = false; document.body.style.overflow = 'hidden'; renderAll(); setTimeout(() => input.focus(), 50);
  }
  function close() { box.hidden = true; document.body.style.overflow = ''; }
  function init() {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    box = document.createElement('div'); box.id = 'ch'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Coach-chatt');
    box.innerHTML = '<div class="ch-top"><b>💬 Din coach</b><button type="button" id="ch-new">Ny chatt</button><button type="button" id="ch-x" aria-label="Stäng">✕</button></div><div class="ch-msgs" id="ch-list"></div><form class="ch-bar" id="ch-form"><textarea id="ch-in" rows="1" placeholder="Skriv till din coach…" aria-label="Meddelande"></textarea><button type="submit" class="primary" aria-label="Skicka">➤</button></form>';
    document.body.append(box);
    listEl = box.querySelector('#ch-list'); input = box.querySelector('#ch-in');
    box.querySelector('#ch-x').onclick = close;
    box.querySelector('#ch-new').onclick = () => { if (busy) return; msgs = []; persist(); renderAll(); };
    box.querySelector('#ch-form').onsubmit = e => { e.preventDefault(); send(input.value); };
    input.addEventListener('input', () => { input.style.height = ''; input.style.height = Math.min(130, input.scrollHeight) + 'px'; });
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send(input.value); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) close(); });
    const host = document.getElementById('t-coachbox') || document.getElementById('v-today');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'wzbtn'; btn.style.marginTop = '10px'; btn.id = 't-chat'; btn.textContent = '💬 Chatta med din coach';
    btn.style.cssText = 'background:#10152a;border:1px solid var(--accent);color:var(--ink)';
    btn.onclick = open;
    if (host) host.insertBefore(btn, host.firstChild);
  }
  window.openCoachChat = open;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
