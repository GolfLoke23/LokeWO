/* Inbyggd coach: svarar på frågor utifrån användarens egen data, utan AI-tjänst. */
(function () {
  const has = (t, re) => re.test(t);
  const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const todayS = () => today();

  function weekLine() {
    const ws = mondayOf(todayS()), c = weekData(ws), p = weekData(addDays(ws, -7)), map = trainingMap();
    let days = 0; for (let i = 0; i < 7; i++) if (map[addDays(ws, i)]) days++;
    let pdays = 0; for (let i = 0; i < 7; i++) if (map[addDays(ws, i - 7)]) pdays++;
    const out = ['**Din vecka hittills**'];
    out.push('- Träningsdagar: ' + days + (pdays ? ' (förra veckan ' + pdays + ')' : ''));
    out.push('- Pass: ' + c.sessions + (c.minutes ? ', totalt ' + c.minutes + ' min' : '') + '; loggade övningar: ' + c.exercises);
    if (c.avgRating != null) out.push('- Så kändes passen: ' + nf(c.avgRating) + ' av 5');
    if (c.habitPct != null) out.push('- Vanor: ' + c.habitPct + ' % klara');
    let msg = out.join('\n') + '\n';
    if (days === 0) msg += '\nInget träningspass än den här veckan. Börja litet: 20 minuter räcker för att få igång veckan.';
    else if (days >= 3) msg += '\nBra jobbat, du ligger i fas! Glöm inte vilodagarna.';
    else msg += '\nBra start. Ett pass till den här veckan gör stor skillnad.';
    return msg;
  }

  function lastTrained() {
    const last = {};
    gymEntries().forEach(e => { musclesFor(e.exercise).forEach(m => { if (!last[m] || e.date > last[m]) last[m] = e.date; }); });
    return last;
  }

  function todayAnswer() {
    const t = todayS(), ps = planSessionFor(planDoc());
    const doneToday = new Set(gymEntries().filter(e => e.date === t).map(e => exKey(e.exercise)));
    const out = [];
    if (ps && ps.today) {
      const left = ps.s.ex.filter(x => !doneToday.has(exKey(x)));
      out.push('**Idag står ' + ps.s.focus.join(' · ') + ' på schemat.**');
      if (left.length) out.push(left.map(x => '- ' + x).join('\n'));
      else out.push('Alla övningar i dagens pass är redan klara. Starkt jobbat!');
    } else if (ps) {
      out.push('Idag är det ingen planerad passdag. Nästa pass är ' + (ps.s.day != null ? DAYS_SV[ps.s.day].toLowerCase() : 'snart') + ' (' + ps.s.focus.join(' · ') + ').');
    } else out.push('Du har ingen veckoplan än. Tryck på **Bygg dagens pass** på Idag-sidan, så delar jag upp dina muskler över veckan.');
    const last = lastTrained(), cand = MUSCLES.filter(m => last[m]).sort((a, b) => last[a].localeCompare(last[b]))[0];
    if (cand) { const dd = dayNum(t) - dayNum(last[cand]); if (dd >= 5) out.push('Tips: du har inte tränat **' + cand.toLowerCase() + '** på ' + dd + ' dagar.'); }
    return out.join('\n');
  }

  function goalsAnswer() {
    const gs = goalList();
    if (!gs.length) return 'Du har inga mål än. Gå till **Framsteg > Mål** och sätt ett vecko-, månads- eller årsmål, så följer jag upp det här.';
    const em = {done:'✅', ontrack:'🟢', behind:'🟠', missed:'⚪'}, out = ['**Dina mål**'];
    gs.filter(g => goalState(g) !== 'missed').slice(0, 6).forEach(g => {
      const tgt = g.target > 0 ? g.target : 100, pct = Math.min(100, Math.round(goalCurrent(g) / tgt * 100)), left = dayNum(g.deadline) - dayNum(todayS());
      out.push('- ' + em[goalState(g)] + ' ' + g.title + ': ' + pct + ' %' + (goalState(g) === 'done' ? ' (klart!)' : left >= 0 ? ', ' + pl(left, 'dag', 'dagar') + ' kvar' : ''));
    });
    const behind = gs.find(g => goalState(g) === 'behind');
    out.push(behind ? '\nMålet "' + behind.title + '" ligger efter schemat. Bryt ner det till en liten sak du gör redan i morgon.' : '\nDu ligger bra till med dina mål. Fortsätt så!');
    return out.join('\n');
  }

  function habitsAnswer() {
    const hs = habitList();
    if (!hs.length) return 'Du har inga vanor än. Gå till **Vanor** och lägg till två enkla, till exempel "läsa 10 minuter" och "planera dagen".';
    const set = checkSet(), t = todayS(), out = ['**Dina vanor**'];
    let best = null;
    hs.forEach(x => { const s = habitStats(x); out.push('- ' + (set.has(x.id + '|' + t) ? '✅' : '⬜') + ' ' + x.name + ': svit ' + dagar(s.cur) + ', ' + s.pct + ' % senaste 30 dagarna'); if (!best || s.cur > best.s.cur) best = {x, s}; });
    const todo = hs.filter(x => !set.has(x.id + '|' + t)).length;
    out.push('\n' + (todo ? 'Du har ' + pl(todo, 'vana', 'vanor') + ' kvar att bocka av idag.' : 'Alla vanor är klara idag, bra!') + (best && best.s.cur >= 3 ? ' Längsta pågående svit: ' + best.x.name + ' (' + dagar(best.s.cur) + ').' : ''));
    return out.join('\n');
  }

  function medalsAnswer() {
    const best = muscleBest(gymEntries());
    if (!Object.keys(best).length) return 'Du har inga medaljer än. Logga några gymövningar, så börjar musklerna få medaljer: Trä, Brons, Silver, Guld, Platina och Diamant.';
    const rows = MUSCLES.filter(m => best[m]).map(m => {
      const sc = best[m].score, l = medalLevel(m, sc), T = TIERS[m], nxt = MEDALS[l + 1], lo = l >= 0 ? T[l] : 0;
      return {m, l, sc, nxt, pct: nxt ? (sc - lo) / (T[l + 1] - lo) : 1, need: nxt ? T[l + 1] - sc : 0};
    });
    const out = ['**Dina medaljer**'];
    rows.sort((a, b) => b.l - a.l || b.sc - a.sc).slice(0, 4).forEach(r => out.push('- ' + (r.l >= 0 ? MEDALS[r.l].e + ' ' : '⚪ ') + r.m + (r.l >= 0 ? ' · ' + MEDALS[r.l].n : '')));
    const close = rows.filter(r => r.nxt).sort((a, b) => b.pct - a.pct)[0];
    if (close) out.push('\nNärmast nästa medalj: **' + close.m + '** (' + valTxt(close.m, close.need) + ' kvar till ' + close.nxt.n + ' ' + close.nxt.e + ').');
    const un = MUSCLES.filter(m => m !== 'Höger sida' && !best[m]);
    if (un.length) out.push('Du har inte tränat ' + un.slice(0, 3).map(x => x.toLowerCase()).join(', ') + ' än.');
    return out.join('\n');
  }

  function monthAnswer() {
    const t = todayS(), ym = t.slice(0, 7), map = trainingMap(), G = tdGoal();
    const days = Object.keys(map).filter(d => d.startsWith(ym)).length, nd = new Date(+t.slice(0, 4), +t.slice(5, 7), 0).getDate(), el = +t.slice(8, 10);
    let m = 'Den här månaden har du tränat **' + days + ' av ' + nd + ' dagar** (' + el + ' dagar har gått).';
    if (G) m += '\nMånadsmålet är ' + G + ' dagar. ' + (days >= G ? 'Det är nått! 🎉' : 'Du behöver ' + (G - days) + ' till på ' + pl(nd - el, 'dag', 'dagar') + '.');
    else m += '\nDu kan sätta ett månadsmål under **Framsteg > Träningsdagar**.';
    return m;
  }

  function tipsAnswer() { return '**Tre förslag till nästa vecka**\n' + ruleSuggestions(mondayOf(todayS())).slice(0, 3).map(s => '- ' + s).join('\n'); }

  function progressAnswer() {
    const out = [];
    for (const n of exerciseNames().slice(0, 20)) {
      const s = sessionsFor(n);
      if (s.length >= 3) {
        const l3 = s.slice(-3).map(x => x.top);
        if (l3[0] > 0 && l3[0] === l3[1] && l3[1] === l3[2]) { out.push('Din **' + n + '** har legat still på ' + nf(l3[2]) + ' kg i tre pass. Prova en extra rep per set, eller lägg på 2,5 kg nästa gång.'); break; }
      }
    }
    const up = exerciseNames().map(n => { const s = sessionsFor(n); return s.length >= 2 ? {n, d: s[s.length - 1].top - s[0].top} : null; }).filter(x => x && x.d > 0).sort((a, b) => b.d - a.d)[0];
    if (up) out.push('Största framsteget: **' + up.n + '**, upp ' + nf(up.d) + ' kg sedan första passet. 💪');
    out.push('Tumregel: öka lite i taget, till exempel 2,5 kg eller en extra rep när du klarar alla set med bra teknik.');
    return out.join('\n\n');
  }

  const MOTIV = [
    'Det är helt okej att inte ha lust. Gör en mini-version: 10 minuter, bara uppvärmning. Oftast kommer energin när du väl börjat, och annars har du ändå gjort något.',
    'Du behöver inte vara på topp för att träna. Ett kort, lätt pass räknas fullt ut för dina vanor och träningsdagar.',
    'Tänk på hur du brukar känna dig efteråt. Lägg fram träningskläderna nu, så är det första steget redan taget.'
  ];
  function motivationAnswer() {
    const map = trainingMap(); let streak = 0; for (let i = 0; i < 30; i++) { if (map[addDays(todayS(), -i)]) streak++; else if (i > 0) break; }
    return MOTIV[Math.floor(Date.now() / 86400000) % MOTIV.length] + (streak >= 2 ? '\n\nDu har tränat ' + streak + ' dagar i rad, den kedjan är värd att skydda.' : '');
  }

  function calendarAnswer() {
    const ev = upcomingCtx();
    if (!ev.length) return 'Du har inget planerat de närmaste sju dagarna. Planera dina träningspass i **Kalender**, så är de lättare att genomföra.';
    return '**Kommande 7 dagar**\n' + ev.slice(0, 6).map(e => '- ' + e.datum.slice(5) + ' ' + e.tid.split('-')[0] + ' ' + e.titel).join('\n');
  }

  const HELP = 'Jag kan svara på frågor utifrån din egen data. Prova att fråga om:\n- hur din vecka går\n- vad du ska träna idag\n- dina mål, vanor eller medaljer\n- träningsdagar den här månaden\n- tips, progression eller motivation';

  window.localCoach = function (raw) {
    const t = String(raw || '').toLowerCase();
    try {
      if (has(t, /medalj|muskel|starkast|svagast/)) return medalsAnswer();
      if (has(t, /vana|vanor|rutin|svit|streak/)) return habitsAnswer();
      if (has(t, /\bmål\b|målen|målet/)) return goalsAnswer();
      if (has(t, /månad|träningsdagar|hur många dagar/)) return monthAnswer();
      if (has(t, /kalender|planerat|imorgon|i morgon|kommande|schema/)) return calendarAnswer();
      if (has(t, /vad ska jag träna|träna idag|pass idag|idag|i dag|dagens pass/)) return todayAnswer();
      if (has(t, /tips|råd|förbättr|nästa vecka|vad kan jag göra/)) return tipsAnswer();
      if (has(t, /progression|platå|fastnat|starkare|rekord|öka vikt|vikt/)) return progressAnswer();
      if (has(t, /vecka|veckan|sammanfatt|status|hur går det|hur har jag/)) return weekLine();
      if (has(t, /orkar|ingen lust|trött|lat\b|tråkigt|motivation|peppa|uppmuntra/)) return motivationAnswer();
      if (has(t, /ont\b|skada|smärta|värk/)) return 'Det låter som att du har ont. Pausa det som gör ont och ta det lugnt. Håller det i sig eller är det starkt, prata med en läkare eller fysioterapeut. Jag kan inte bedöma skador.';
      if (has(t, /vila|återhämt|sömn/)) return 'Återhämtning är en del av träningen. Sikta på 7–9 timmars sömn, minst en vilodag i veckan och lättare dagar efter tuffa pass. Musklerna blir starkare när du vilar.';
      if (has(t, /^(hej|hallå|tjena|tja|hejsan|hi)\b/)) return 'Hej! Fråga mig till exempel om din vecka, vad du ska träna idag, dina mål, vanor eller medaljer.';
      if (has(t, /vad kan du|hjälp|hur funkar|vem är du/)) return HELP;
    } catch (e) { return 'Jag hittade inte tillräckligt med data för att svara på det just nu. Logga lite mer i appen, så blir svaren bättre.'; }
    return 'Det kan jag tyvärr inte svara på än, eftersom jag är en enklare inbyggd coach.\n\n' + HELP;
  };
})();
