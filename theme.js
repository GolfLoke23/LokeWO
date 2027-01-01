/* Färgtema: välj färg på appen. Sparas på enheten och på kontot. */
(function () {
  const ACC = [
    ['Neongrön', '#19f2a1', '#35c8ff', '25,242,161', '#031510'],
    ['Blå', '#4da3ff', '#8be0ff', '77,163,255', '#04121f'],
    ['Lila', '#b57bff', '#ff8be6', '181,123,255', '#12061f'],
    ['Rosa', '#ff6fb1', '#ffb37a', '255,111,177', '#210512'],
    ['Orange', '#ff9f43', '#ffd24a', '255,159,67', '#1f0e03'],
    ['Röd', '#ff5d6c', '#ff9f7a', '255,93,108', '#210508'],
    ['Guld', '#ffd24a', '#ffb347', '255,210,74', '#1f1703']
  ];
  const BG = [['Mörk', '#080a12', '#11141f', '#232840'], ['Svart', '#000000', '#0b0b0f', '#1c1c24'], ['Midnatt', '#070b1c', '#0e1530', '#1f2a52']];
  const KEY = 'levelup-theme';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  function apply(t) {
    const a = ACC[t.a] || ACC[0], b = BG[t.b] || BG[0], r = document.documentElement.style;
    r.setProperty('--accent', a[1]); r.setProperty('--accent2', a[2]); r.setProperty('--rgb', a[3]); r.setProperty('--accent-ink', a[4]);
    r.setProperty('--accent-soft', 'rgba(' + a[3] + ',.13)'); r.setProperty('--glow', 'rgba(' + a[3] + ',.45)');
    r.setProperty('--bg', b[1]); r.setProperty('--card', b[2]); r.setProperty('--line', b[3]);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', b[1]);
  }
  apply(read());
  const ready = fn => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn();
  let last = '';
  function fromAccount() {
    try {
      const d = (typeof entries !== 'undefined') && entries.find(e => e.id === 'setting-theme');
      if (d && JSON.stringify([d.a, d.b]) !== last && (d.createdAt || 0) >= (read().t || 0)) { const t = {a: d.a, b: d.b, t: d.createdAt || 0}; last = JSON.stringify([d.a, d.b]); localStorage.setItem(KEY, JSON.stringify(t)); apply(t); drawCard(); }
    } catch (e) {}
  }
  window.addEventListener('levelup-data', fromAccount);
  let card = null;
  function drawCard() {
    if (!card) return;
    const t = read(), ai = ACC[t.a] ? t.a : 0, bi = BG[t.b] ? t.b : 0;
    const set = (patch) => { const now = Date.now(), n = Object.assign({a: ai, b: bi}, patch, {t: now}); localStorage.setItem(KEY, JSON.stringify(n)); last = JSON.stringify([n.a, n.b]); apply(n); drawCard(); try { if (typeof store !== 'undefined' && store) store.save({id: 'setting-theme', type: 'setting', key: 'theme', a: n.a, b: n.b, createdAt: now}); } catch (e) {} };
    const sw = (col, on, fn, lab) => { const b = h('button', {type: 'button', 'aria-label': lab, 'aria-pressed': String(on), style: 'width:44px;height:44px;border-radius:50%;padding:0;border:3px solid ' + (on ? '#fff' : 'transparent') + ';background:' + col + ';flex:none'}); b.addEventListener('click', fn); return b; };
    card.replaceChildren(h('div', {class: 'ctitle'}, '🎨 Tema'),
      h('div', {class: 'mini', style: 'margin:4px 0 8px'}, 'Välj färg på appen: ' + ACC[ai][0]),
      h('div', {style: 'display:flex;gap:10px;flex-wrap:wrap'}, ...ACC.map((x, i) => sw('linear-gradient(135deg,' + x[1] + ',' + x[2] + ')', i === ai, () => set({a: i}), x[0]))),
      h('div', {class: 'mini', style: 'margin:12px 0 6px'}, 'Bakgrund: ' + BG[bi][0]),
      h('div', {class: 'seg'}, ...BG.map((x, i) => { const b = h('button', {type: 'button', 'aria-pressed': String(i === bi)}, x[0]); b.addEventListener('click', () => set({b: i})); return b; })));
  }
  ready(() => {
    const host = document.getElementById('more-cards'); if (!host) return;
    card = h('div', {class: 'card', style: 'margin-top:12px'}); host.appendChild(card); drawCard();
  });
})();
