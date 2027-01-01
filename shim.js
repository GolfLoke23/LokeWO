/* Gör att LEVEL UP fungerar som en vanlig webbapp utanför Claude.
   Appen frågar efter window.claude.use('db' | 'user' | 'sample' | 'downloads').
   Här svarar vi: ingen moln-databas (data sparas på enheten), filnedladdning via webbläsaren,
   och AI-coach bara om servern har en nyckel (/api/ai). */
(function () {
  /* Spara .ics: på mobil öppnas delningsmenyn (välj Kalender), annars laddas filen ned. */
  const blobSave = async ({filename, data}) => {
    try {
      const file = new File([data], filename, {type: 'text/calendar'});
      if (navigator.canShare && navigator.canShare({files: [file]})) {
        try { await navigator.share({files: [file], title: filename}); return; }
        catch (e) { if (e && e.name === 'AbortError') { const er = new Error('declined'); er.code = 'declined'; throw er; } }
      }
    } catch (e) { if (e && e.code === 'declined') throw e; }
    const url = URL.createObjectURL(new Blob([data], {type: 'text/calendar'}));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.target = '_blank'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  };
  let aiOk = null;
  const aiProbe = () => aiOk || (aiOk = fetch('api/ai', {cache: 'no-store'}).then(r => r.ok ? r.json() : {ok: false}).then(j => !!j.ok).catch(() => false));
  const sample = {
    async json(prompt) {
      const secret = (function () { try { return localStorage.getItem('levelup-secret') || ''; } catch (e) { return ''; } })();
      const r = await fetch('api/ai', {method: 'POST', headers: {'content-type': 'application/json', 'x-app-secret': secret}, body: JSON.stringify({prompt})});
      if (!r.ok) throw new Error('ai ' + r.status);
      return (await r.json()).data;
    }
  };

  /* ---------- Konton och moln-synk via Supabase (slås på i config.js) ---------- */
  const CFG = window.LEVELUP_SUPABASE || {};
  const ENABLED = !!(CFG.url && CFG.key);
  const LS = {get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }};
  let sb = null, uid = null, userEmail = '', rows = new Map();
  const listeners = new Set();
  const emit = () => { try { window.dispatchEvent(new Event('levelup-data')); } catch (e) {} const docs = [...rows].map(([id, data]) => ({id, data: () => data})); listeners.forEach(f => { try { f({docs}); } catch (e) { console.error('render', e); } }); };
  function reportErr(what, e){
    console.error(what, e);
    let b = document.getElementById('lu-err');
    if (!b) { b = document.createElement('div'); b.id = 'lu-err'; b.style.cssText = 'position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 8px);z-index:200;padding:12px 14px;border-radius:14px;background:#3a1220;border:1px solid #ff8da1;color:#ffd5dc;font:14px system-ui;word-break:break-word'; document.body.appendChild(b); b.onclick = () => b.remove(); }
    b.textContent = 'Kunde inte spara (' + what + '): ' + ((e && (e.message || e.details || e.code)) || String(e)) + ' · tryck för att stänga';
    clearTimeout(b._t); b._t = setTimeout(() => b.remove(), 15000);
  }
  const cacheKey = () => 'levelup-cache-' + uid;
  async function fetchAll(){
    if (getQ().length) { await flushQ(); if (getQ().length) { getQ().forEach(o => { if (o.op === 'set') rows.set(o.id, o.data); else rows.delete(o.id); }); emit(); return; } }
    try {
      let from = 0, all = [];
      for (;;) {
        const {data, error} = await sb.from('entries').select('id,data').range(from, from + 999);
        if (error) throw error;
        all = all.concat(data); if (data.length < 1000) break; from += 1000;
      }
      rows = new Map(all.map(r => [r.id, r.data]));
      LS.set(cacheKey(), JSON.stringify(all));
    } catch (e) {
      try { rows = new Map(JSON.parse(LS.get(cacheKey()) || '[]').map(r => [r.id, r.data])); } catch (e2) {}
    }
    emit();
  }
  const isNet = e => !navigator.onLine || /failed to fetch|networkerror|load failed|network request/i.test(String((e && (e.message || e)) || ''));
  const qKey = () => 'levelup-queue-' + uid;
  const getQ = () => { try { return JSON.parse(LS.get(qKey()) || '[]'); } catch (e) { return []; } };
  const setQ = q => { LS.set(qKey(), JSON.stringify(q)); badge(q.length); };
  function badge(n){
    let b = document.getElementById('lu-off');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'lu-off'; b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top) + 6px);z-index:150;padding:6px 12px;border-radius:999px;background:#2a2410;color:#ffd24a;border:1px solid #6b5a1c;font-size:13px;font-weight:600'; (document.body || document.documentElement).appendChild(b); }
    b.textContent = '📴 ' + n + (n === 1 ? ' ändring väntar' : ' ändringar väntar') + ' på nät';
  }
  function queueOp(op){ const q = getQ().filter(x => x.id !== op.id); q.push(op); setQ(q); if (op.op === 'set') rows.set(op.id, op.data); else rows.delete(op.id); emit(); }
  let flushing = false;
  async function flushQ(){
    if (flushing || !sb || !uid) return; let q = getQ(); if (!q.length) return; flushing = true;
    try {
      for (const op of q.slice()) {
        const r = op.op === 'set' ? await sb.from('entries').upsert({user_id: uid, id: op.id, data: op.data, updated_at: new Date().toISOString()}, {onConflict: 'user_id,id'}) : await sb.from('entries').delete().eq('id', op.id);
        if (r.error) { if (isNet(r.error)) break; reportErr('synka', r.error); }
        q = q.filter(x => x !== op && !(x.id === op.id && x.op === op.op && x.t === op.t)); setQ(q);
      }
    } catch (e) {}
    flushing = false;
    if (!getQ().length) fetchAll();
  }
  window.addEventListener('online', flushQ);
  const dbApi = {
    doc(path){
      const id = String(path).split('/').pop();
      return {
        async set(obj){ const data = JSON.parse(JSON.stringify(obj)); let error; try { ({error} = await sb.from('entries').upsert({user_id: uid, id, data, updated_at: new Date().toISOString()}, {onConflict: 'user_id,id'})); } catch (e) { error = e; } if (error) { if (isNet(error)) { queueOp({op: 'set', id, data, t: Date.now()}); return; } reportErr('spara', error); throw error; } rows.set(id, obj); emit(); },
        async delete(){ let error; try { ({error} = await sb.from('entries').delete().eq('id', id)); } catch (e) { error = e; } if (error) { if (isNet(error)) { queueOp({op: 'del', id, t: Date.now()}); return; } reportErr('ta bort', error); throw error; } rows.delete(id); emit(); }
      };
    },
    collection(){
      return { onSnapshot(cb){ listeners.add(cb); if (listeners.size === 1 || rows.size === 0) fetchAll(); else emit(); return () => listeners.delete(cb); } };
    }
  };
  function loadLib(){
    return new Promise((res, rej) => {
      if (window.supabase && window.supabase.createClient) return res();
      const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      sc.onload = res; sc.onerror = () => rej(new Error('lib')); document.head.appendChild(sc);
    });
  }
  function authUi(msg){
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:100;background:radial-gradient(120% 60% at 50% 0%,#0f1830 0%,#080a12 60%);display:grid;place-items:center;padding:20px;color:#eaf0ff;font-family:system-ui,sans-serif';
      box.innerHTML = '<form style="width:100%;max-width:360px;display:grid;gap:12px" autocomplete="on"><div style="text-align:center;font-size:30px;font-weight:800;letter-spacing:.04em;background:linear-gradient(90deg,#19f2a1,#35c8ff);-webkit-background-clip:text;background-clip:text;color:transparent">LEVEL UP</div><div id="au-t" style="text-align:center;color:#8c97b8">Logga in för att komma åt dina pass</div><input id="au-e" type="email" placeholder="E-post" autocomplete="email" required style="padding:15px;border-radius:14px;border:1px solid #2b3150;background:#10152a;color:#eaf0ff;font-size:17px"><input id="au-p" type="password" placeholder="Lösenord (minst 6 tecken)" autocomplete="current-password" minlength="6" required style="padding:15px;border-radius:14px;border:1px solid #2b3150;background:#10152a;color:#eaf0ff;font-size:17px"><button type="button" id="au-f" style="background:none;border:0;color:#8c97b8;text-decoration:underline;padding:4px;font-size:14px">Glömt lösenordet?</button><div id="au-m" style="min-height:20px;color:#ff8da1;font-size:14px;text-align:center"></div><button id="au-b" type="submit" style="padding:16px;border-radius:30px;border:0;font-size:18px;font-weight:700;color:#04110c;background:linear-gradient(90deg,#19f2a1,#35c8ff)">Logga in</button><button id="au-s" type="button" style="background:none;border:0;color:#35c8ff;font-size:15px;padding:6px">Ny här? Skapa konto</button></form>';
      document.body.appendChild(box);
      let mode = 'in'; const $q = q => box.querySelector(q);
      if (msg) $q('#au-m').textContent = msg;
      $q('#au-f').onclick = async () => {
        const em = $q('#au-e').value.trim(), m = $q('#au-m'); m.style.color = '#8c97b8';
        if (!em) { m.style.color = '#ff8da1'; m.textContent = 'Skriv din e-post ovan först.'; return; }
        m.textContent = 'Skickar…';
        const {error} = await sb.auth.resetPasswordForEmail(em, {redirectTo: location.origin + location.pathname});
        if (error) { m.style.color = '#ff8da1'; m.textContent = /rate|seconds/i.test(error.message) ? 'Vänta en stund och försök igen.' : 'Kunde inte skicka: ' + error.message; }
        else m.textContent = 'Klart. Om kontot finns har vi mejlat en länk. Öppna den på den här telefonen.';
      };
      $q('#au-s').onclick = () => { mode = mode === 'in' ? 'up' : 'in'; $q('#au-b').textContent = mode === 'in' ? 'Logga in' : 'Skapa konto'; $q('#au-s').textContent = mode === 'in' ? 'Ny här? Skapa konto' : 'Har du redan konto? Logga in'; $q('#au-t').textContent = mode === 'in' ? 'Logga in för att komma åt dina pass' : 'Skapa ett konto, så får du din egen app'; $q('#au-p').autocomplete = mode === 'in' ? 'current-password' : 'new-password'; $q('#au-m').textContent = ''; };
      box.querySelector('form').onsubmit = async ev => {
        ev.preventDefault(); const em = $q('#au-e').value.trim(), pw = $q('#au-p').value, m = $q('#au-m'), b = $q('#au-b');
        b.disabled = true; m.style.color = '#8c97b8'; m.textContent = 'Ett ögonblick…';
        try {
          const r = mode === 'in' ? await sb.auth.signInWithPassword({email: em, password: pw}) : await sb.auth.signUp({email: em, password: pw});
          if (r.error) throw r.error;
          if (!r.data.session) { m.textContent = 'Kolla din e-post och bekräfta kontot, logga sedan in.'; b.disabled = false; return; }
          box.remove(); resolve(r.data.session);
        } catch (e) {
          m.style.color = '#ff8da1';
          const t = String(e.message || e);
          m.textContent = /invalid login/i.test(t) ? 'Fel e-post eller lösenord.' : /registered|already/i.test(t) ? 'Det finns redan ett konto med den e-posten. Logga in.' : /password/i.test(t) ? 'Lösenordet måste vara minst 6 tecken.' : 'Det gick inte: ' + t;
          b.disabled = false;
        }
      };
    });
  }
  function newPwUi(){
    if (document.getElementById('lu-newpw')) return;
    const box = document.createElement('div'); box.id = 'lu-newpw';
    box.style.cssText = 'position:fixed;inset:0;z-index:300;background:#080a12;display:grid;place-items:center;padding:20px;color:#eaf0ff;font-family:system-ui,sans-serif';
    box.innerHTML = '<form style="width:100%;max-width:360px;display:grid;gap:12px"><div style="font-size:22px;font-weight:800">Välj nytt lösenord</div><input id="np-p" type="password" minlength="6" required autocomplete="new-password" placeholder="Nytt lösenord (minst 6 tecken)" style="padding:15px;border-radius:14px;border:1px solid #2b3150;background:#10152a;color:#eaf0ff;font-size:17px"><div id="np-m" style="min-height:20px;color:#ff8da1"></div><button style="padding:15px;border-radius:14px;border:0;background:#19f2a1;color:#031510;font-weight:800;font-size:17px">Spara lösenord</button></form>';
    document.body.appendChild(box);
    box.querySelector('form').onsubmit = async ev => { ev.preventDefault(); const m = box.querySelector('#np-m'); m.style.color = '#8c97b8'; m.textContent = 'Sparar…'; const {error} = await sb.auth.updateUser({password: box.querySelector('#np-p').value}); if (error) { m.style.color = '#ff8da1'; m.textContent = 'Gick inte: ' + error.message; return; } box.remove(); try { history.replaceState(null, '', location.pathname); } catch (e) {} alert('Lösenordet är bytt ✓'); };
  }
  async function startAuth(){
    for (;;) {
      try { await loadLib(); break; }
      catch (e) { await new Promise(r => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:100;background:#080a12;color:#eaf0ff;display:grid;place-items:center;text-align:center;padding:24px;font-family:system-ui'; d.innerHTML = '<div>Ingen anslutning.<br><br><button style="padding:14px 24px;border-radius:24px;border:0;font-size:17px;font-weight:700">Försök igen</button></div>'; d.querySelector('button').onclick = () => { d.remove(); r(); }; document.body.appendChild(d); }); }
    }
    if (!document.body) await new Promise(r => document.addEventListener('DOMContentLoaded', r));
    sb = window.supabase.createClient(CFG.url, CFG.key, {auth: {persistSession: true, autoRefreshToken: true}});
    sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(newPwUi, 300); });
    let {data: {session}} = await sb.auth.getSession();
    if (!session) session = await authUi();
    uid = session.user.id; userEmail = session.user.email || '';
    window.__levelup = {sb, uid};
    window.__levelupToken = async () => { try { const {data: {session: s}} = await sb.auth.getSession(); return s ? s.access_token : ''; } catch (e) { return ''; } };
    // flytta befintlig data från enheten till kontot (en gång)
    try {
      const flag = 'levelup-migrated-' + uid, local = JSON.parse(LS.get('traningsdagbok-v1') || '[]');
      if (!LS.get(flag) && Array.isArray(local) && local.length) {
        const {data: ex} = await sb.from('entries').select('id').limit(1);
        if (!(ex && ex.length) && confirm('Hittade ' + local.length + ' poster sparade på den här enheten. Flytta dem till ditt konto?')) {
          for (let i = 0; i < local.length; i += 200) await sb.from('entries').upsert(local.slice(i, i + 200).filter(x => x && x.id).map(x => ({user_id: uid, id: String(x.id), data: x})), {onConflict: 'user_id,id'});
        }
        LS.set(flag, '1');
      }
    } catch (e) {}
    let t = null; const again = () => { clearTimeout(t); t = setTimeout(() => { if (listeners.size) fetchAll(); }, 400); };
    try { sb.channel('entries-' + uid).on('postgres_changes', {event: '*', schema: 'public', table: 'entries'}, again).subscribe(); } catch (e) {}
    badge(getQ().length); flushQ();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { flushQ(); again(); } });
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') location.reload(); });
  }
  if (ENABLED) window.__authReady = startAuth();
  window.claude = {
    use(name) {
      if (ENABLED && name === 'db') return window.__authReady.then(() => dbApi);
      if (ENABLED && name === 'user') return window.__authReady.then(() => ({id: async () => uid}));
      if (name === 'downloads') return Promise.resolve({save: blobSave});
      if (name === 'sample') return aiProbe().then(ok => ok ? sample : null);
      return Promise.resolve(null);
    }
  };

  /* Säkerhetskopia: data ligger i webbläsaren, så ge möjlighet att spara och återställa. */
  window.addEventListener('load', () => {
    const host = document.getElementById('more-cards'); if (!host) return;
    const card = document.createElement('div'); card.className = 'card'; card.style.marginTop = '14px';
    card.innerHTML = '<div class="ctitle">' + (ENABLED ? 'Konto och säkerhetskopia' : 'Säkerhetskopia') + '</div><div class="mini" style="margin:4px 0 10px">' + (ENABLED ? 'Inloggad som ' + String(userEmail).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';') + '. Din data sparas på ditt konto och finns på alla enheter du loggar in på. Du kan också spara en kopia som fil.' : 'All din data sparas på den här enheten. Spara en kopia ibland, och använd den för att flytta till en ny telefon.') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="bk-out">Spara kopia</button><button type="button" id="bk-in">Återställ från fil</button>' + (ENABLED ? '<button type="button" id="bk-pw">Byt lösenord</button><button type="button" id="bk-lo">Logga ut</button>' : '') + '</div><input type="file" id="bk-file" accept="application/json,.json" hidden>';
    host.appendChild(card);
    card.querySelector('#bk-out').onclick = () => {
      const d = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(new Blob([JSON.stringify(entries)], {type: 'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'levelup-kopia-' + d + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
      toast('Kopian är sparad ✓');
    };
    if (ENABLED) {
      card.querySelector('#bk-lo').onclick = () => sb.auth.signOut();
      card.querySelector('#bk-pw').onclick = async () => {
        const pw = prompt('Skriv ditt nya lösenord (minst 6 tecken):'); if (pw == null) return;
        if (pw.length < 6) { toast('Minst 6 tecken'); return; }
        const {error} = await sb.auth.updateUser({password: pw});
        toast(error ? 'Gick inte: ' + error.message : 'Lösenordet är bytt ✓');
      };
    }
    card.querySelector('#bk-in').onclick = () => card.querySelector('#bk-file').click();
    card.querySelector('#bk-file').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const arr = JSON.parse(await f.text());
        if (!Array.isArray(arr) || arr.some(x => !x || typeof x.id !== 'string')) throw 0;
        await Promise.all(arr.map(x => store.save(x)));
        toast('Återställde ' + arr.length + ' poster ✓');
      } catch (err) { toast('Filen gick inte att läsa'); }
      e.target.value = '';
    };
  });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
