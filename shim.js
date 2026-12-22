/* Gör att LEVEL UP fungerar som en vanlig webbapp utanför Claude.
   Appen frågar efter window.claude.use('db' | 'user' | 'sample' | 'downloads').
   Här svarar vi: ingen moln-databas (data sparas på enheten), filnedladdning via webbläsaren,
   och AI-coach bara om servern har en nyckel (/api/ai). */
(function () {
  const blobSave = ({filename, data}) => new Promise(res => {
    const url = URL.createObjectURL(new Blob([data], {type: 'text/calendar'}));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); res(); }, 500);
  });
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
  window.claude = {
    use(name) {
      if (name === 'downloads') return Promise.resolve({save: blobSave});
      if (name === 'sample') return aiProbe().then(ok => ok ? sample : null);
      return Promise.resolve(null);
    }
  };

  /* Säkerhetskopia: data ligger i webbläsaren, så ge möjlighet att spara och återställa. */
  window.addEventListener('load', () => {
    const host = document.getElementById('v-today'); if (!host) return;
    const card = document.createElement('div'); card.className = 'card'; card.style.marginTop = '14px';
    card.innerHTML = '<div class="ctitle">Säkerhetskopia</div><div class="mini" style="margin:4px 0 10px">All din data sparas på den här enheten. Spara en kopia ibland, och använd den för att flytta till en ny telefon.</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="bk-out">Spara kopia</button><button type="button" id="bk-in">Återställ från fil</button></div><input type="file" id="bk-file" accept="application/json,.json" hidden>';
    host.appendChild(card);
    card.querySelector('#bk-out').onclick = () => {
      const d = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(new Blob([JSON.stringify(entries)], {type: 'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'levelup-kopia-' + d + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
      toast('Kopian är sparad ✓');
    };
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
