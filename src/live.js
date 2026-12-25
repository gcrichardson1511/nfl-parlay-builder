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
    // ESPN links to DraftKings' own page for the game, with a bet id for each main line
    const dk = h => { try { const u = new URL(new URL(h).searchParams.get('preurl') || h), m = u.hostname === 'sportsbook.draftkings.com' && /^\/event\/(\d+)$/.exec(u.pathname); return m ? { ev: m[1], id: u.searchParams.get('outcomes') || '' } : null; } catch { return null; } }, ids = {}; let ev = dk(o.link?.href)?.ev || null;
    for (const [k, m, s] of [['ml0', 'moneyline', 'home'], ['ml1', 'moneyline', 'away'], ['sp0', 'pointSpread', 'home'], ['sp1', 'pointSpread', 'away'], ['ou0', 'total', 'over'], ['ou1', 'total', 'under']]) { const x = dk(o[m]?.[s]?.close?.link?.href); if (x) { ev ||= x.ev; if (x.id) ids[k] = x.id; } }
    return { dk: ev ? { ev, ids } : null, q: pick('close'), open: pick('open'), book: o.provider?.name || '' };
  }
  const look = t => ({ id: String(t.id ?? ''), c: /^[0-9a-f]{6}$/i.test(t.color) ? '#' + t.color : '', c2: /^[0-9a-f]{6}$/i.test(t.alternateColor) ? '#' + t.alternateColor : '', logo: /^https:\/\/a\.espncdn\.com\/[\w./-]+$/.test(t.logo) ? t.logo : '' });
  function board(j) {
    return (j.events || []).map(e => {
      const c = e.competitions[0], h = c.competitors.find(x => x.homeAway === 'home'), a = c.competitors.find(x => x.homeAway === 'away');
      const st = e.status.type, fin = !!st.completed, rec = x => x.records?.find(r => r.type === 'total')?.summary || '';
      return { id: String(e.id), date: e.date, week: e.week?.number, type: e.season?.type, year: e.season?.year, h: ab(h.team.abbreviation), a: ab(a.team.abbreviation),
        hs: fin ? +h.score : null, as: fin ? +a.score : null, state: st.state, dead: /POSTPONED|CANCEL/.test(st.name), note: st.shortDetail || '', neutral: !!c.neutralSite, indoor: !!c.venue?.indoor,
        hr: rec(h), ar: rec(a), hx: look(h.team), ax: look(a.team), temp: e.weather?.temperature ?? null, sky: e.weather?.displayValue || '', ...odds(c.odds?.find(Boolean)) };
    }).filter(g => g.h.length < 4 && g.a.length < 4);
  }
  const weeks = j => (j.leagues?.[0]?.calendar || []).flatMap(s => (s.entries || []).filter(() => s.value === '2' || s.value === '3').map(e => ({ type: +s.value, week: +e.value, label: e.label, start: e.startDate, end: e.endDate }))).filter(e => !/pro bowl/i.test(e.label));
  const injuries = j => (j.injuries || []).flatMap(t => (t.injuries || []).filter(p => p.status !== 'Active').map(p => ({ t: ab(p.athlete?.team?.abbreviation || ''), n: p.athlete?.displayName || '', pos: p.athlete?.position?.abbreviation || '', s: p.status })));
  const clinch = j => Object.fromEntries((j.children || []).flatMap(c => (c.standings?.entries || []).map(e => [ab(e.team.abbreviation), e.stats.find(s => s.name === 'clincher')?.displayValue || ''])));
  // DraftKings' main lines and every "pick your number" step, like 25+ or 50+. The feed has no prices.
  const KIND = { 'Total Passing Yards': 'py', 'Total Pass Completions': 'pc', 'Total Passing Attempts': 'pa', 'Total Passing Touchdowns': 'ptd', 'Total Passing Interceptions': 'pint', 'Total Rushing Yards': 'ry', 'Total Carries': 'ra', 'Total Receiving Yards': 'rcy', 'Total Receptions': 'rec' };
  const STEP = { 'Passing Yards Milestones': 'py', 'Passing Completions Milestones': 'pc', 'Passing Attempts Milestones': 'pa', 'Passing Touchdown Milestones': 'ptd', 'Interceptions Thrown Milestones': 'pint', 'Rushing Yards Milestones': 'ry', 'Rushing Attempts Milestones': 'ra', 'Receiving Yards Milestones': 'rcy', 'Receptions Milestones': 'rec', 'Rushing + Receiving Yards Milestones': 'rr', 'Passing + Rushing Yards Milestones': 'pr' };
  const TD = { 'Anytime Touchdown Scorer': 1, 'To Score 2+ Touchdowns': 2, 'To Score 3+ Touchdowns': 3, 'To Score 2 Or More Touchdowns': 2, 'To Score 3 Or More Touchdowns': 3 };
  function props(...pages) {
    const m = new Map(), t = {}, at = (a, k) => { let r = m.get(k + a); if (!r) m.set(k + a, r = { a, m: k, line: null, ks: [] }); return r; };
    for (const j of pages) for (const i of j.items || []) {
      const n = (i.type?.name || '').replace(' (incl. overtime)', ''), id = String(i.type?.id || ''), a = /athletes\/(\d+)/.exec(i.athlete?.$ref || '')?.[1], v = i.current?.target?.value, td = TD[n] || { 32: 2, 33: 3 }[id];
      if (n === 'Team Total Points') { const k = /teams\/(\d+)/.exec(i.team?.$ref || '')?.[1]; if (k && Number.isFinite(v)) (t[k] ??= new Set()).add(v); continue; }
      if (!a) continue; if (td) { const r = at(a, 'atd'); r.line = .5; if (!r.ks.includes(td)) r.ks.push(td); continue; }
      if (!Number.isFinite(v)) continue; if (KIND[n]) { const r = at(a, KIND[n]); r.line ??= v; } else if (STEP[n]) { const r = at(a, STEP[n]); if (!r.ks.includes(v)) r.ks.push(v); }
    }
    for (const r of m.values()) { if (r.line != null && r.m !== 'atd' && !r.ks.includes(Math.floor(r.line) + 1)) r.ks.push(Math.floor(r.line) + 1); r.ks.sort((x, y) => x - y); }
    return { p: [...m.values()], t: Object.fromEntries(Object.entries(t).map(([k, x]) => [k, [...x].sort((p, q) => p - q)])) };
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
