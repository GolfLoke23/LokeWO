/* Tävla: jämför träningsdagar och medaljer med ett lag. Delar bara namn, antal dagar och medaljer. */
(function () {
  let calY = new Date().getFullYear(), calM = new Date().getMonth(), calSel = '', period = 'month', rows = [], loaded = false, busy = false, lastPub = '', pubTimer = null, poll = null, msg = '';
  const lv = () => window.__levelup;
  const joined = () => entries.find(e => e.id === 'setting-compete');
  const esc = s => String(s == null ? '' : s);
  const CODE_RE = /^[A-Z0-9-]{4,30}$/;

  function myStats() {
    const t = today(), ws = mondayOf(t), ym = t.slice(0, 7), tm = trainingMap(), keys = Object.keys(tm).sort();
    const sum = f => keys.filter(f).reduce((a, d) => a + (tm[d].mins || 0), 0);
    const set = new Set(keys); let bestS = 0, run = 0, prev = null;
    keys.forEach(d => { run = prev && addDays(prev, 1) === d ? run + 1 : 1; if (run > bestS) bestS = run; prev = d; });
    let cur = 0, c = set.has(t) ? t : addDays(t, -1); while (set.has(c)) { cur++; c = addDays(c, -1); }
    const best = muscleBest(gymEntries()), counts = [0, 0, 0, 0, 0, 0]; let pts = 0;
    MUSCLES.forEach(m => { const l = medalLevel(m, scoreOf(best, m)); if (l >= 0) { counts[l]++; pts += l + 1; } });
    return {week_key: ws, month_key: ym, week_days: keys.filter(d => d >= ws && d <= addDays(ws, 6)).length, month_days: keys.filter(d => d.startsWith(ym)).length, total_days: keys.length, streak: cur, best_streak: bestS, days: keys.filter(d => d >= addDays(t, -400)), week_mins: Math.round(sum(d => d >= ws && d <= addDays(ws, 6))), month_mins: Math.round(sum(d => d.startsWith(ym))), total_mins: Math.round(sum(() => true)), medal_points: pts, medal_counts: counts};
  }
  async function publish(force) {
    const j = joined(), L = lv(); if (!j || !L) return;
    const body = Object.assign({user_id: L.uid, group_code: j.code, display_name: j.name, challenge: j.challenge || null, challenge_at: j.challengeAt || null, updated_at: new Date().toISOString()}, myStats());
    const sig = JSON.stringify(Object.assign({}, body, {updated_at: 0}));
    if (!force && sig === lastPub) return;
    const {error} = await L.sb.from('stats').upsert(body, {onConflict: 'user_id'});
    if (error) throw error; lastPub = sig;
  }
  async function fetchRows() {
    const L = lv(); if (!L || !joined()) return;
    const {data, error} = await L.sb.from('stats').select('*');
    if (error) throw error; rows = data || []; loaded = true;
  }
  async function refresh() {
    if (tab !== 'comp') return;
    try { await publish(false); await fetchRows(); msg = ''; } catch (e) { msg = 'Kunde inte hämta laget: ' + (e.message || e); }
    if (tab === 'comp') renderComp();
  }
  window.addEventListener('levelup-data', () => { if (!joined()) return; clearTimeout(pubTimer); pubTimer = setTimeout(() => { publish(false).then(() => { if (tab === 'comp') refresh(); }).catch(() => {}); }, 4000); });

  const val = (r, p, mine) => {
    const t = today(), ws = mondayOf(t), ym = t.slice(0, 7);
    if (p === 'week') return r.week_key === ws ? r.week_days : 0;
    if (p === 'month') return r.month_key === ym ? r.month_days : 0;
    return r.total_days;
  };
  const valMin = (r, p) => {
    const t = today(), ws = mondayOf(t), ym = t.slice(0, 7);
    if (p === 'week') return r.week_key === ws ? (r.week_mins || 0) : 0;
    if (p === 'month') return r.month_key === ym ? (r.month_mins || 0) : 0;
    return r.total_mins || 0;
  };
  const fmtM = m => m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min';
  function ranked(list, f) {
    const s = list.slice().sort((a, b) => f(b) - f(a) || String(a.display_name).localeCompare(b.display_name, 'sv'));
    let rank = 0, prev = null;
    return s.map((r, i) => { const v = f(r); if (v !== prev) { rank = i + 1; prev = v; } return {r, v, rank}; });
  }
  const medalStr = c => { const o = (c || []).map((n, i) => n ? MEDALS[i].e + '×' + n : '').filter(Boolean).join(' '); return o || 'Inga än'; };

  function board(title, items, unit, sub, meId) {
    const max = Math.max(1, ...items.map(x => x.v));
    return h('div', {class:'card', style:'margin-bottom:12px'}, h('div', {class:'ctitle'}, title),
      ...items.map(x => {
        const me = x.r.user_id === meId, crown = x.rank === 1 && x.v > 0 ? ' 👑' : '';
        return h('div', {style:'margin-top:12px'},
          h('div', {class:'mt', style:'display:flex;justify-content:space-between;gap:8px;font-size:16px'},
            h('b', {style: me ? 'color:var(--accent)' : ''}, x.rank + '. ' + esc(x.r.display_name) + (me ? ' (du)' : '') + crown), h('span', {style:'font-weight:700'}, x.v + ' ' + (unit === 'dagar' && x.v === 1 ? 'dag' : unit))),
          h('div', {class:'mb', style:'height:9px;border-radius:6px;background:#1b2036;margin:5px 0 3px;overflow:hidden'}, h('i', {style:'display:block;height:100%;border-radius:6px;width:' + Math.max(3, Math.round(x.v / max * 100)) + '%;background:linear-gradient(90deg,' + (me ? 'var(--accent),var(--accent2)' : '#6f7bb0,#9aa6d6') + ')'})),
          sub ? h('div', {class:'mini'}, sub(x.r)) : '');
      }));
  }

  const PAL = ['#19f2a1', '#ff6fb1', '#4da3ff', '#ffd24a', '#b57bff', '#ff9f43', '#35e0e0', '#ff5d6c'];
  function teamCalendar(list, L) {
    const members = list.slice().sort((a, b) => String(a.user_id).localeCompare(String(b.user_id)));
    const col = r => PAL[members.findIndex(m => m.user_id === r.user_id) % PAL.length];
    const dset = r => new Set(r.days || []);
    const sets = new Map(members.map(r => [r.user_id, dset(r)]));
    const first = new Date(calY, calM, 1), off = (first.getDay() + 6) % 7, nd = new Date(calY, calM + 1, 0).getDate(), t = today();
    const nav = (d) => { calM += d; if (calM < 0) { calM = 11; calY--; } if (calM > 11) { calM = 0; calY++; } calSel = ''; renderComp(); };
    const cells = ['M', 'T', 'O', 'T', 'F', 'L', 'S'].map(x => h('div', {style:'text-align:center;font-size:12px;color:var(--mute)'}, x));
    for (let i = 0; i < off; i++) cells.push(h('div'));
    for (let d = 1; d <= nd; d++) {
      const date = calY + '-' + String(calM + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const who = members.filter(m => sets.get(m.user_id).has(date));
      const cell = h('button', {type:'button', 'aria-label': d + ' ' + (who.length ? who.map(w => w.display_name).join(', ') : 'ingen'), style:'padding:4px 0;min-height:48px;border-radius:10px;display:grid;align-content:space-between;justify-items:center;gap:3px;border:1px solid ' + (date === calSel ? 'var(--accent)' : date === t ? 'var(--mute)' : 'transparent') + ';background:' + (who.length ? 'rgba(255,255,255,.04)' : 'transparent')},
        h('span', {style:'font-size:13px;color:' + (date > t ? 'var(--mute)' : 'var(--ink)')}, String(d)),
        h('span', {style:'display:flex;flex-wrap:wrap;gap:2px;justify-content:center;min-height:8px;max-width:38px'}, ...who.map(w => h('i', {style:'width:7px;height:7px;border-radius:50%;background:' + col(w)}))));
      cell.addEventListener('click', () => { calSel = calSel === date ? '' : date; renderComp(); });
      cells.push(cell);
    }
    const sel = calSel ? members.filter(m => sets.get(m.user_id).has(calSel)) : null;
    const month = first.toLocaleDateString('sv-SE', {month: 'long', year: 'numeric'});
    const pb = h('button', {type:'button', 'aria-label':'Förra månaden'}, '‹'), nb = h('button', {type:'button', 'aria-label':'Nästa månad'}, '›');
    pb.addEventListener('click', () => nav(-1)); nb.addEventListener('click', () => nav(1));
    return h('div', {class:'card', style:'margin-bottom:12px'}, h('div', {class:'ctitle'}, '📅 Lagkalender'),
      h('div', {class:'calnav', style:'margin:8px 0'}, pb, h('b', {style:'text-transform:capitalize'}, month), nb),
      h('div', {style:'display:grid;grid-template-columns:repeat(7,1fr);gap:3px'}, ...cells),
      h('div', {style:'display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px'}, ...members.map(m => h('span', {class:'mini', style:'display:flex;align-items:center;gap:6px'}, h('i', {style:'width:10px;height:10px;border-radius:50%;background:' + col(m)}), esc(m.display_name) + (m.user_id === L.uid ? ' (du)' : '')))),
      calSel ? h('div', {style:'margin-top:10px;font-weight:600'}, fmtShort(calSel) + ': ' + (sel.length ? sel.map(m => esc(m.display_name)).join(', ') + ' tränade' : 'ingen tränade')) : h('div', {class:'mini', style:'margin-top:10px'}, 'Tryck på en dag för att se vem som tränade. Bara datum delas, aldrig vad ni tränat.'));
  }

  function joinForm(box, L) {
    const name = h('input', {placeholder:'Ditt namn i laget (t.ex. Loke)', maxlength:'30', 'aria-label':'Namn', value: ''});
    const code = h('input', {placeholder:'Lagkod (t.ex. K7Q2-M9XP)', maxlength:'30', autocapitalize:'characters', 'aria-label':'Lagkod'});
    const gen = h('button', {type:'button'}, 'Skapa ny kod');
    gen.addEventListener('click', () => { const c = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = n => Array.from({length:n}, () => c[Math.floor(Math.random() * c.length)]).join(''); code.value = r(4) + '-' + r(4); });
    const go = h('button', {type:'button', class:'primary'}, 'Gå med i laget');
    go.addEventListener('click', async () => {
      const n = name.value.trim(), c = code.value.trim().toUpperCase().replace(/\s+/g, '-');
      if (!n) return toast('Skriv ditt namn'); if (!CODE_RE.test(c) || c.replace(/-/g, '').length < 8) return toast('Koden ska vara minst 8 tecken (A–Z, 0–9). Tryck på Skapa ny kod.');
      go.disabled = true;
      try { await store.save({id:'setting-compete', type:'setting', key:'compete', code:c, name:n, createdAt:Date.now()}); await publish(true); await fetchRows(); toast('Du är med i laget ✓'); }
      catch (e) { toast('Kunde inte gå med: ' + (e.message || e)); await store.remove('setting-compete').catch(() => {}); }
      go.disabled = false; renderComp();
    });
    box.replaceChildren(
      h('div', {class:'card'}, h('div', {class:'ctitle'}, '🏆 Tävla med familj och vänner'),
        h('p', {class:'mini', style:'margin:6px 0 12px'}, 'Tävla i träningsdagar och medaljer. En av er trycker på "Skapa ny kod" och skickar koden till de andra, som skriver in den här.'),
        h('div', {style:'display:grid;gap:10px'}, name, h('div', {style:'display:flex;gap:8px'}, code, gen), go),
        h('p', {class:'mini', style:'margin-top:12px'}, '🔒 Bara ditt namn, antal träningsdagar och dina medaljer delas med laget. Vikter, övningar och anteckningar syns aldrig för andra.')));
  }

  window.renderComp = function () {
    const box = $('#comp-body'); if (!box) return;
    const L = lv();
    if (!L) { box.replaceChildren(h('div', {class:'card'}, h('p', {}, 'Tävlingsfliken kräver att du är inloggad.'))); return; }
    const j = joined();
    if (!j) { joinForm(box, L); return; }
    const me = Object.assign({days: [], user_id: L.uid, display_name: j.name, challenge: j.challenge || null, challenge_at: j.challengeAt || null}, myStats());
    const list = rows.filter(r => r.user_id !== L.uid).concat([me]);
    const seg = h('div', {class:'seg', style:'margin:0 0 12px'}, ...[['week', 'Vecka'], ['month', 'Månad'], ['total', 'Totalt']].map(([k, lab]) => { const b = h('button', {type:'button', 'aria-pressed':String(period === k)}, lab); b.addEventListener('click', () => { period = k; renderComp(); }); return b; }));
    const days = ranked(list, r => val(r, period, r.user_id === L.uid)), meDays = days.find(x => x.r.user_id === L.uid), top = days[0];
    const meds = ranked(list, r => r.medal_points || 0);
    const tg = r => r.challenge || 4, target = tg(me);
    const wk = ranked(list, r => val(r, 'week')), doneN = wk.filter(x => x.v >= tg(x.r)).length;
    const chBox = h('div', {class:'card', style:'margin-bottom:12px'}, h('div', {class:'ctitle'}, '🎯 Veckans utmaning'),
      h('div', {class:'mini', style:'margin-top:2px'}, doneN + ' av ' + list.length + ' har klarat den här veckan'),
      ...wk.map(x => { const T = tg(x.r), ok = x.v >= T, me2 = x.r.user_id === L.uid; return h('div', {style:'margin-top:10px'}, h('div', {style:'display:flex;justify-content:space-between'}, h('b', {style: me2 ? 'color:var(--accent)' : ''}, esc(x.r.display_name) + (me2 ? ' (du)' : '')), h('span', {}, ok ? '🏅 Klart!' : x.v + ' / ' + T + ' dagar')),
        h('div', {style:'display:flex;gap:4px;margin-top:5px'}, ...Array.from({length: T}, (_, k) => h('i', {style:'flex:1;height:9px;border-radius:5px;background:' + (k < x.v ? (ok ? '#ffd24a' : 'var(--accent)') : '#1b2036')})))); }),
      h('div', {class:'mini', style:'margin-top:12px'}, 'Ditt mål: hur många dagar vill du träna per vecka? (Bara du ändrar ditt eget.)'),
      h('div', {class:'seg', style:'margin-top:6px'}, ...[2, 3, 4, 5, 6, 7].map(n => { const b = h('button', {type:'button', 'aria-pressed':String(target === n)}, String(n)); b.addEventListener('click', async () => { try { await store.save(Object.assign({}, j, {challenge: n, challengeAt: new Date().toISOString()})); await publish(true); await fetchRows(); toast('Ditt mål: ' + n + ' dagar'); } catch (e) { toast('Kunde inte ändra: ' + (e.message || e)); } renderComp(); }); return b; })));
    const mins = ranked(list, r => valMin(r, period)), streaks = ranked(list, r => r.streak || 0);
    const bestOf = list.reduce((a, r) => (r.best_streak || 0) > (a.best_streak || 0) ? r : a, list[0]);
    let head = '';
    if (list.length < 2) head = 'Du är ensam i laget än. Skicka koden till någon så att ni kan tävla.';
    else if (meDays.rank === 1 && days.filter(x => x.v === top.v).length === 1) head = 'Du leder! 👑';
    else if (meDays.rank === 1) head = 'Ni ligger lika i toppen.';
    else head = 'Du är ' + meDays.rank + ':a. ' + esc(top.r.display_name) + ' leder med ' + (top.v - meDays.v) + ' ' + (top.v - meDays.v === 1 ? 'dag' : 'dagar') + ' före dig.';
    const codeBtn = h('button', {type:'button'}, 'Dela kod'); codeBtn.addEventListener('click', async () => { const t = 'Gå med i mitt lag i LEVEL UP. Lagkod: ' + j.code; try { if (navigator.share) await navigator.share({text: t}); else { await navigator.clipboard.writeText(j.code); toast('Koden är kopierad'); } } catch (e) {} });
    const leave = h('button', {type:'button', class:'del'}, 'Lämna laget'); leave.addEventListener('click', async () => { if (!confirm('Lämna laget? Din tävlingsstatistik tas bort för de andra.')) return; try { await lv().sb.from('stats').delete().eq('user_id', L.uid); await store.remove('setting-compete'); rows = []; lastPub = ''; toast('Du har lämnat laget'); } catch (e) { toast('Kunde inte lämna: ' + (e.message || e)); } renderComp(); });
    const ref = h('button', {type:'button'}, '↻ Uppdatera'); ref.addEventListener('click', refresh);
    box.replaceChildren(
      h('div', {class:'card', style:'margin-bottom:12px'}, h('div', {class:'calnav'}, h('div', {}, h('div', {class:'ctitle'}, 'Lag ' + j.code), h('div', {class:'mini'}, 'Du heter ' + esc(j.name) + ' · ' + list.length + (list.length === 1 ? ' medlem' : ' medlemmar'))), h('div', {style:'display:flex;gap:8px'}, ref, codeBtn)), h('div', {style:'margin-top:10px;font-weight:600'}, head)),
      teamCalendar(list, L), chBox, seg, board('Träningsdagar ' + (period === 'week' ? 'den här veckan' : period === 'month' ? 'den här månaden' : 'totalt'), days, 'dagar', null, L.uid),
      board('Medaljer', meds, 'poäng', r => medalStr(r.medal_counts), L.uid),
      mins.some(x => x.v > 0) ? board('Träningstid ' + (period === 'week' ? 'den här veckan' : period === 'month' ? 'den här månaden' : 'totalt'), mins, 'min', r => valMin(r, period) >= 60 ? '≈ ' + fmtM(valMin(r, period)) : '', L.uid) : '',
      board('Serie: dagar i rad 🔥', streaks, 'dagar', r => 'Längsta serien: ' + (r.best_streak || 0) + ' ' + ((r.best_streak || 0) === 1 ? 'dag' : 'dagar'), L.uid),
      h('div', {class:'mini', style:'margin:4px 2px 12px'}, 'Medaljpoäng: Trä 1, Brons 2, Silver 3, Guld 4, Platina 5, Diamant 6 per muskel. Bara antal dagar och medaljer delas, aldrig vikter eller övningar.'),
      msg ? h('div', {class:'mini', style:'color:#ff8da1'}, msg) : '', leave);
    if (!loaded && !busy) { busy = true; refresh().finally(() => { busy = false; }); }
  };
  window.__compEnter = function () { loaded = false; if (poll) clearInterval(poll); poll = setInterval(() => { if (tab === 'comp' && !document.hidden) refresh(); else if (tab !== 'comp') { clearInterval(poll); poll = null; } }, 30000); };
})();
