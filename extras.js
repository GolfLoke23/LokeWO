/* Återhämtning (Idag) och vilotimer (Träning). */
(function () {
  const MAIN = ['Bröst', 'Rygg', 'Axlar', 'Biceps', 'Triceps', 'Mage', 'Ben', 'Rumpa'];
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);

  window.renderRecovery = function () {
    const box = document.getElementById('t-rec'); if (!box) return;
    const last = {}, t = today();
    gymEntries().forEach(e => { if (!e.date || e.date > t) return; musclesFor(e.exercise).forEach(m => { if (MAIN.includes(m) && (!last[m] || e.date > last[m])) last[m] = e.date; }); });
    const ms = MAIN.filter(m => last[m]).map(m => ({m, d: daysBetween(last[m], t)}));
    if (!ms.length) { box.replaceChildren(); return; }
    const rest = ms.filter(x => x.d <= 1), ready = ms.filter(x => x.d >= 2).sort((a, b) => b.d - a.d);
    const chip = (x, col) => h('span', {style:'display:inline-block;margin:3px 4px 0 0;padding:4px 10px;border-radius:999px;font-size:13px;border:1px solid ' + col + ';color:' + col}, x.m + ' · ' + (x.d === 0 ? 'idag' : x.d === 1 ? 'igår' : x.d + ' d'));
    const tip = ready.length ? 'Passar att träna idag: ' + ready.slice(0, 3).map(x => x.m).join(', ') + (ready[0].d >= 7 ? ' (' + ready[0].m + ' har vilat i ' + ready[0].d + ' dagar!)' : '') : 'Alla muskler du tränat är fortfarande trötta. Ta en vilodag. 😴';
    box.replaceChildren(h('details', {class:'fold'}, h('summary', {}, '🔄 ' + tip),
      h('div', {},
        rest.length ? h('div', {style:'margin-top:4px'}, h('div', {class:'mini'}, 'Vilar (tränade för mindre än 2 dagar sedan)'), ...rest.map(x => chip(x, '#ff9f43'))) : '',
        ready.length ? h('div', {style:'margin-top:8px'}, h('div', {class:'mini'}, 'Redo att tränas'), ...ready.map(x => chip(x, 'var(--accent)'))) : '',
        h('div', {class:'mini', style:'margin-top:8px'}, 'Tumregel: låt en muskelgrupp vila ungefär 48 timmar mellan passen.'))));
  };

  window.renderWeekLine = function () {
    const box = document.getElementById('t-week'); if (!box) return;
    const tm = trainingMap(), t = today(), ws = mondayOf(t), keys = Object.keys(tm);
    const week = keys.filter(d => d >= ws && d <= addDays(ws, 6)).length, set = new Set(keys);
    let cur = 0, c = set.has(t) ? t : addDays(t, -1); while (set.has(c)) { cur++; c = addDays(c, -1); }
    const did = set.has(t);
    box.replaceChildren(h('div', {class:'weekline'}, h('span', {}, did ? '✅ Klart idag' : '⏳ Inget loggat idag'), h('span', {}, '·'), h('span', {}, h('b', {}, String(week)), week === 1 ? ' dag denna vecka' : ' dagar denna vecka'), cur > 1 ? h('span', {}, '· 🔥 ' + cur + ' i rad') : ''));
  };

  /* ---- vilotimer ---- */
  const KEY = 'levelup-rest';
  const getSecs = () => { try { const v = parseInt(localStorage.getItem(KEY), 10); return v >= 0 ? v : 90; } catch (e) { return 90; } };
  const setSecs = v => { try { localStorage.setItem(KEY, String(v)); } catch (e) {} };
  let endAt = 0, tick = null, bar = null;
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function beep() {
    try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch (e) {}
    try { const C = window.AudioContext || window.webkitAudioContext, c = new C(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .15; o.start(); o.stop(c.currentTime + .45); } catch (e) {}
  }
  function stop() { clearInterval(tick); tick = null; if (bar) bar.hidden = true; }
  function draw() {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    bar.querySelector('b').textContent = left > 0 ? '⏱️ Vila ' + fmt(left) : '✅ Dags för nästa set!';
    if (left <= 0) { clearInterval(tick); tick = null; beep(); setTimeout(() => { if (!tick) bar.hidden = true; }, 4000); }
  }
  function ensureBar() {
    if (bar) return;
    bar = h('div', {id:'rest-bar', style:'position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;gap:8px;justify-content:space-between;padding:10px 12px;border-radius:16px;background:#11141f;border:1px solid var(--accent);box-shadow:0 0 22px -4px rgba(var(--rgb),.6)'},
      h('b', {style:'font-size:18px'}, ''),
      h('span', {style:'display:flex;gap:6px'},
        h('button', {type:'button', onclick:() => { endAt = Math.max(Date.now(), endAt) + 15000; if (!tick) tick = setInterval(draw, 250); draw(); }}, '+15 s'),
        h('button', {type:'button', onclick:stop}, '✕')));
    bar.hidden = true; document.body.appendChild(bar);
  }
  window.startRest = function () {
    const s = getSecs(); if (!s) return;
    ensureBar(); endAt = Date.now() + s * 1000; bar.hidden = false; clearInterval(tick); tick = setInterval(draw, 250); draw();
  };
  function mountPicker() {
    const save = document.getElementById('g-save'); if (!save || document.getElementById('g-rest')) return;
    const wrap = h('details', {id:'g-rest', class:'fold small'});
    const lab = v => v === 0 ? 'av' : v < 120 ? v + ' s' : (v / 60) + ' min';
    const draw2 = () => wrap.replaceChildren(h('summary', {}, '⏱️ Vilotimer: ' + lab(getSecs())),
      h('div', {class:'seg', style:'margin-top:6px'}, ...[[0, 'Av'], [60, '60 s'], [90, '90 s'], [120, '2 min'], [180, '3 min']].map(([v, l]) => { const b = h('button', {type:'button', 'aria-pressed':String(getSecs() === v)}, l); b.addEventListener('click', (e) => { e.preventDefault(); setSecs(v); const o = wrap.open; draw2(); wrap.open = o; }); return b; })));
    draw2(); save.parentNode.insertBefore(wrap, save);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPicker); else mountPicker();
})();
