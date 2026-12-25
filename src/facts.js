// Turns team stats, injuries, weather, scheme and stakes into numbers for one game.
const Facts = (() => {
  const DIV = Object.fromEntries('BUF MIA NE NYJ,BAL CIN CLE PIT,HOU IND JAX TEN,DEN KC LAC LV,DAL NYG PHI WAS,CHI DET GB MIN,ATL CAR NO TB,ARI LA SEA SF'.split(',').flatMap((d, i) => d.split(' ').map(t => [t, i])));
  const day = 864e5, CAP = 1; // past nudges bigger than 1 point didn't hold up, so stop there
  // games: every known game, oldest first, with scores where final
  function ratings(M, games) {
    const st = { O: { ...M.rate.O }, D: { ...M.rate.D }, L: M.rate.L, H: M.rate.H }, done = new Set(M.sched.filter(s => s[6] != null).map(s => s[0]));
    for (const g of games) if (g.hs != null && !done.has(g.id)) Engine.rate(st, g);
    return st;
  }
  function missing(M, t, inj) {
    const sn = M.snaps[t] || {}, r = { o: 0, d: 0, q: 0, list: [] };
    for (const p of inj) {
      if (p.t !== t) continue; const s = sn[Live.key(p.n)]; if (!s) continue; const share = Math.max(s[0], s[1]);
      if (p.s === 'Out' || p.s === 'Doubtful') { if (p.pos === 'QB') r.q += s[0]; else { r.o += s[0]; r.d += s[1]; } }
      if (share >= 0.35) r.list.push({ ...p, share });
    }
    const main = Live.key(M.qb[t] || ''), hurt = inj.find(p => p.t === t && Live.key(p.n) === main && /^(Out|Doubtful|Injured Reserve)$/.test(p.s));
    r.bqb = hurt ? 1 : 0; r.list.sort((a, b) => b.share - a.share); return r;
  }
  function game(M, st, g, { inj, clinch, games }) {
    const h = M.eff[g.h], a = M.eff[g.a], rt = Engine.rate(st, { ...g, hs: null });
    const off = x => .58 * x.po + .42 * x.ro, def = x => .58 * x.pd + .42 * x.rd, sty = (s, o) => (s.pr - .58) * ((o.pd - .02) - (o.rd + .04));
    const mh = missing(M, g.h, inj), ma = missing(M, g.a, inj), t0 = Date.parse(g.date);
    const rest = t => { let l = null; for (const x of games) if ((x.h === t || x.a === t) && Date.parse(x.date) < t0 - day / 2) l = Date.parse(x.date); const d = l == null ? 7 : Math.round((t0 - l) / day); return d > 20 ? 7 : d; };
    const alive = t => /e/.test(clinch[t] || '') ? 0 : clinch[t] ? .5 : 1;
    const rh = rest(g.h), ra = rest(g.a), sh = alive(g.h), sa = alive(g.a), out = !g.indoor;
    const f = { r_margin: rt.m, r_total: rt.t, off: off(h) - off(a), dfn: def(a) - def(h), scheme: sty(h, a) - sty(a, h),
      inj_o: ma.o - mh.o, inj_d: ma.d - mh.d, qb: ma.q - mh.q, bqb: ma.bqb - mh.bqb, rest: Math.max(-7, Math.min(7, rh - ra)), stakes: sh - sa,
      off_sum: off(h) + off(a), dfn_sum: def(h) + def(a), scheme_sum: sty(h, a) + sty(a, h), inj_o_sum: ma.o + mh.o, inj_d_sum: ma.d + mh.d, qb_sum: ma.q + mh.q, bqb_sum: ma.bqb + mh.bqb, pr_sum: h.pr + a.pr,
      wnd: out ? (g.wind == null ? null : Math.max(0, g.wind - 10)) : 0, cold: out ? (g.temp == null ? null : Math.max(0, 40 - g.temp) / 10) : 0, div: DIV[g.h] === DIV[g.a] ? 1 : 0, dead: 2 - sh - sa };
    const lm = g.q?.sp ? -g.q.sp[0] : null, lt = g.q?.ou ? g.q.ou[0] : null;
    f.r_diff = lm == null ? null : rt.m - lm; f.r_tdiff = lt == null ? null : rt.t - lt;
    const sum = x => x.reduce((p, q) => p + q, 0), cap = v => Math.max(-CAP, Math.min(CAP, v)), by = (w, v) => Object.fromEntries(w.names.map((n, i) => [n, v[i]]));
    const sm = Engine.nudge(M.s_m, f), stt = Engine.nudge(M.s_t, f);
    return { f, mh, ma, rh, ra, sh, sa, lm, lt, sm: by(M.s_m, sm), st: by(M.s_t, stt), statM: M.s_m.base + sum(sm), statT: M.s_t.base + sum(stt),
      nm: lm == null ? 0 : cap(sum(Engine.nudge(M.w_m, f))), nt: lt == null ? 0 : cap(sum(Engine.nudge(M.w_t, f))) };
  }
  return { ratings, game, missing, DIV };
})();
if (typeof module !== 'undefined') module.exports = Facts;
