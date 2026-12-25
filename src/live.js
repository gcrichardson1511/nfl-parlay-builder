// Reads ESPN and weather replies into plain objects. Used by the page and by tools/build.js.
const Live = (() => {
  const FIX = { WSH: 'WAS', LAR: 'LA' }, ab = t => FIX[t] || t;
  const num = v => { if (v == null) return null; const s = String(v).trim(); if (/^even$/i.test(s)) return 100; const n = parseFloat(s.replace(/^[ou+]/i, '')); return Number.isFinite(n) && n !== 0 ? n : null; };
  const line = v => { const s = String(v ?? '').trim(); if (/^(pk|0)$/i.test(s)) return 0; const n = parseFloat(s.replace(/^[ou+]/i, '')); return Number.isFinite(n) ? n : null; };
  function odds(o) {
    if (!o) return {};
    const at = (m, s, w, k) => o[m]?.[s]?.[w]?.[k];
    const pick = w => {
      const ml = [num(at('moneyline', 'home', w, 'odds')), num(at('moneyline', 'away', w, 'odds'))];
      const sp = [line(at('pointSpread', 'home', w, 'line')), num(at('pointSpread', 'home', w, 'odds')), num(at('pointSpread', 'away', w, 'odds'))];
      const ou = [line(at('total', 'over', w, 'line')), num(at('total', 'over', w, 'odds')), num(at('total', 'under', w, 'odds'))];
      return { ml: ml.every(Boolean) ? ml : null, sp: sp[0] != null && sp[1] && sp[2] ? sp : null, ou: ou[0] && ou[1] && ou[2] ? ou : null };
    };
    return { q: pick('close'), open: pick('open'), book: o.provider?.name || '' };
  }
  function board(j) {
    return (j.events || []).map(e => {
      const c = e.competitions[0], h = c.competitors.find(x => x.homeAway === 'home'), a = c.competitors.find(x => x.homeAway === 'away');
      const st = e.status.type, fin = !!st.completed, rec = x => x.records?.find(r => r.type === 'total')?.summary || '';
      return { id: String(e.id), date: e.date, week: e.week?.number, type: e.season?.type, year: e.season?.year, h: ab(h.team.abbreviation), a: ab(a.team.abbreviation),
        hs: fin ? +h.score : null, as: fin ? +a.score : null, state: st.state, dead: /POSTPONED|CANCEL/.test(st.name), note: st.shortDetail || '', neutral: !!c.neutralSite, indoor: !!c.venue?.indoor,
        hr: rec(h), ar: rec(a), temp: e.weather?.temperature ?? null, sky: e.weather?.displayValue || '', ...odds(c.odds?.find(Boolean)) };
    }).filter(g => g.h.length < 4 && g.a.length < 4);
  }
  const weeks = j => (j.leagues?.[0]?.calendar || []).flatMap(s => (s.entries || []).filter(() => s.value === '2' || s.value === '3').map(e => ({ type: +s.value, week: +e.value, label: e.label, start: e.startDate, end: e.endDate }))).filter(e => !/pro bowl/i.test(e.label));
  const injuries = j => (j.injuries || []).flatMap(t => (t.injuries || []).filter(p => p.status !== 'Active').map(p => ({ t: ab(p.athlete?.team?.abbreviation || ''), n: p.athlete?.displayName || '', pos: p.athlete?.position?.abbreviation || '', s: p.status })));
  const clinch = j => Object.fromEntries((j.children || []).flatMap(c => (c.standings?.entries || []).map(e => [ab(e.team.abbreviation), e.stats.find(s => s.name === 'clincher')?.displayValue || ''])));
  // Main over/under lines plus who has an anytime touchdown bet. The feed has no prices.
  const KIND = { 'Total Passing Yards': 'py', 'Total Pass Completions': 'pc', 'Total Passing Attempts': 'pa', 'Total Passing Touchdowns': 'ptd', 'Total Passing Interceptions': 'pint', 'Total Rushing Yards': 'ry', 'Total Carries': 'ra', 'Total Receiving Yards': 'rcy', 'Total Receptions': 'rec', 'Anytime Touchdown Scorer': 'atd' };
  function props(...pages) {
    const m = new Map();
    for (const j of pages) for (const i of j.items || []) { const k = KIND[(i.type?.name || '').replace(' (incl. overtime)', '')], a = /athletes\/(\d+)/.exec(i.athlete?.$ref || '')?.[1], v = i.current?.target?.value; if (k && a && (k === 'atd' || Number.isFinite(v)) && !m.has(k + a)) m.set(k + a, { a, m: k, line: k === 'atd' ? .5 : v, was: i.open?.target?.value ?? null }); }
    return [...m.values()];
  }
  // Final player stats, for grading
  function box(j) {
    const out = {}, K = { passing: { completions: 'pc', passingAttempts: 'pa', passingYards: 'py', passingTouchdowns: 'ptd', interceptions: 'pint' }, rushing: { rushingAttempts: 'ra', rushingYards: 'ry', rushingTouchdowns: 'atd' }, receiving: { receptions: 'rec', receivingYards: 'rcy', receivingTouchdowns: 'atd' }, kickReturns: { kickReturnTouchdowns: 'atd' }, puntReturns: { puntReturnTouchdowns: 'atd' } };
    for (const t of j.boxscore?.players || []) for (const s of t.statistics || []) { const want = K[s.name]; if (!want) continue;
      for (const p of s.athletes || []) { const r = out[p.athlete?.id] ??= { atd: 0, ry: 0, ra: 0, rcy: 0, rec: 0 }; (s.keys || []).forEach((k, i) => { const v = String(p.stats?.[i] ?? '').split('/'); k.split('/').forEach((q, n) => { const w = want[q], x = parseFloat(v[n]); if (w && Number.isFinite(x)) r[w] = w === 'atd' ? r.atd + x : x; }); }); } }
    return out;
  }
  const key = s => s.toLowerCase().replace(/-/g, ' ').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '').replace(/ /g, '');
  return { board, weeks, injuries, clinch, props, box, key };
})();
if (typeof module !== 'undefined') module.exports = Live;
