// Every bet in a game with its chance, and the picker that builds a parlay from them.
const Pool = (() => {
  // DraftKings' cut, guessed: a 50% bet priced near -115. Used only where we have no real price.
  // SAME: the extra cut on same game parlays, which grows with the payout. It starts from 34 published DraftKings parlays (tools/check-price.js) and learns from prices people type in.
  let SAME = .95;
  const CUT = .9, SUM = Props.SUM, lo = p => { p = Math.max(.03, Math.min(.97, p)); return Math.log(p / (1 - p)); }, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // x: { id, m, t, statM, statT, ps: [{ id, name, pos, team, home, q, st: { stat: { mu, own, opp, line, ks, log, far, px } } }], legs, tt: { h, a } }
  function make(x, W, L) {
    const S = Sim.play(L, W, x.ps.map(p => ({ id: p.id, pos: p.pos, home: p.home, mu: Object.fromEntries(Object.entries(p.st).filter(([, s]) => s.mu != null).map(([m, s]) => [m, s.mu])), at: Object.fromEntries(Object.entries(p.st).map(([m, s]) => [m, s.line])) })), x.m, x.t, 1 + [...String(x.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7));
    const legs = new Map(), add = (l, f, sup) => { const b = Sim.bits(f), p = Sim.count(b) / Sim.N; if (p < .03 || p > .97) return; l.p = p; l.b = b; l.game = x.id; if (l.odds) l.d = Engine.dec(l.odds); else { l.est = true; l.d = p ** -CUT; l.odds = Engine.amer(l.d); } l.imp = 1 / l.d; Object.assign(l, sup(p)); legs.set(l.key, l); };
    for (const p of x.ps) for (const m in p.st) {
      const s = p.st[m], v = SUM[m] ? (S.v[p.id + SUM[m][0]] && S.v[p.id + SUM[m][1]] ? S.v[p.id + SUM[m][0]].map((a, i) => a + S.v[p.id + SUM[m][1]][i]) : null) : S.v[p.id + m]; if (!v) continue;
      const base = `${x.id}|p|${m}|${p.id}`, sup = (k, side) => q => { const g = s.log || [], y = a => a.filter(n => (n >= k) === !side).length, own = s.own != null && m !== 'atd' ? Props.over(k - .5, s.own, W[m]) : null, o = own == null ? null : side ? 1 - own : own, d = o == null ? 0 : lo(o) - lo(q);
        const f = { proj: o == null ? 0 : d > .02 ? 1 : d < -.02 ? -1 : 0, opp: s.opp == null ? 0 : Math.abs(s.opp - 1) < .03 ? 0 : (s.opp > 1) === !side ? 1 : -1, year: g.length < 3 ? 0 : y(g) / g.length >= q ? 1 : -1, last: g.length < 5 ? 0 : y(g.slice(-5)) / 5 >= q ? 1 : -1 };
        return { f, score: .25 * (f.proj + f.opp + f.year + f.last) + .5 * clamp(d, -1, .4) - (p.q ? .6 : 0) - (s.far ? 1 : 0) }; };
      for (const k of s.ks || []) add({ key: `${base}|${k}`, base, type: 'p', m, a: p.id, name: p.name, team: p.team, side: 0, k, line: k - .5, odds: s.px?.[k] || null, bet: s.px?.id?.[k] || null }, i => v[i] > k - .5, sup(k, 0));
    }
    const gs = (own, side) => q => { const d = lo(side ? 1 - own : own) - lo(q); return { f: { proj: d > .02 ? 1 : d < -.02 ? -1 : 0, opp: 0, year: 0, last: 0 }, score: .5 * clamp(d, -1, .4) + (d > .02 ? .25 : -.25) }; };
    const half = v => Number.isInteger(v) ? v + .5 : v, C = Sim.cdf;
    for (const l of x.legs || []) { // the main lines, with DraftKings' real prices
      const z = l.type === 'ou' ? S.zt : S.zm, cut = Sim.inv(l.side ? l.p : 1 - l.p), own = l.type === 'ou' ? C((x.statT - l.line) / L.st) : C((x.statM + (l.type === 'sp' ? (l.side ? -l.line : l.line) : 0)) / L.sm);
      add({ ...l, key: `${x.id}|${l.type}|${l.side}|${l.line ?? 0}`, base: `${x.id}|${l.type}|${l.side}`, est: false, k: l.line, main: true }, i => l.side ? z[i] < cut : z[i] > cut, gs(own, l.side));
    }
    const sp = (x.legs || []).find(l => l.type === 'sp' && !l.side)?.line, ou = (x.legs || []).find(l => l.type === 'ou')?.line;
    for (const o of [-9, -6, -3, 3, 6, 9]) {
      if (sp != null) for (const side of [0, 1]) { const line = half((side ? -sp : sp) + o); add({ key: `${x.id}|sp|${side}|${line}`, base: `${x.id}|sp|${side}`, type: 'sp', side, line, k: line }, i => (side ? -1 : 1) * S.margin[i] + line > 0, gs(C((x.statM + (side ? -line : line)) / L.sm), side)); }
      if (ou != null) for (const side of [0, 1]) { const line = half(ou + o); add({ key: `${x.id}|ou|${side}|${line}`, base: `${x.id}|ou|${side}`, type: 'ou', side, line, k: line }, i => side ? S.total[i] < line : S.total[i] > line, gs(C((x.statT - line) / L.st), side)); }
    }
    for (const w of ['h', 'a']) for (const line of x.tt?.[w] || []) { const g = w === 'h' ? 1 : -1; add({ key: `${x.id}|tt|${w}|${line}`, base: `${x.id}|tt|${w}`, type: 'tt', w, side: 0, line, k: line }, i => (S.total[i] + g * S.margin[i]) / 2 > line, gs(C(((x.statT + g * x.statM) / 2 - line) / 9.2), 0)); }
    const by = new Map(); for (const l of legs.values()) { if (!by.has(l.base)) by.set(l.base, []); by.get(l.base).push(l); } for (const a of by.values()) { a.sort((p, q) => q.p - p.p); a.forEach((l, i) => { l.up = a[i + 1]?.key || null; l.down = a[i - 1]?.key || null; }); }
    return { id: x.id, legs, by, fit: S.keep };
  }
  // Chance and payout for a set of bets. Same game legs are checked against the same played-out games.
  // DraftKings charges more for legs that go together, but doesn't pay more for legs that fight each other, so the price never uses a link under 1.
  function rate(ls) {
    const g = new Map(); let p = 1, imp = 1, link = 1, raw = 1; for (const l of ls) { const e = g.get(l.game); if (e) { e.b = Sim.and(e.b, l.b); e.q *= l.p; e.i *= l.imp; e.m = Math.min(e.m, l.imp); e.n++; } else g.set(l.game, { b: l.b, q: l.p, i: l.imp, m: l.imp, n: 1 }); }
    for (const e of g.values()) { const c = e.n > 1 ? Sim.count(e.b) / Sim.N : e.q; const k = e.q ? c / e.q : 1, x = e.n > 1 ? clamp(e.i * Math.max(1, k), c, e.m) : e.i; p *= c; link *= k; raw *= x; imp *= e.n > 1 ? Math.min(x ** SAME, .985 * e.m) : x; }
    imp = clamp(imp, p, .99); return { p, imp, raw, d: p > 0 ? 1 / imp : Infinity, link };
  }
  const STYLE = { safer: { leg: .74, min: 3, max: 9, lo: .62, hi: .95 }, balanced: { leg: .6, min: 3, max: 6, lo: .42, hi: .82 }, long: { leg: .36, min: 2, max: 4, lo: .08, hi: .62 } };
  const kind = l => l.type === 'p' ? (l.m === 'atd' ? 'td' : 'yds') : 'game', who = l => l.type === 'p' ? l.game + l.a : l.game + (l.type === 'ml' || l.type === 'sp' ? 'side' : 'pts');
  // Up to three different parlays near the payout. seen: how often each pick has been shown already.
  function build(pools, { target, style, inc, keep = [], seen = new Map(), out = 3, tries = 140, seed = 3 }) {
    let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647, T = 1 + target / 100, need = T ** (-1 / (pools.length < 2 ? SAME : 1)), st = STYLE[style], n = Math.max(keep.length + 1, clamp(Math.round(Math.log(need) / (CUT * Math.log(st.leg))), st.min, st.max)), k0 = keep.length ? rate(keep) : { raw: 1 };
    const each = clamp((need / k0.raw) ** (1 / (n - keep.length) / CUT), .12, .92), all = pools.flatMap(p => [...p.legs.values()]), find = new Map(all.map(l => [l.key, l])), used = new Set(keep.map(who));
    const val = l => l.score - .7 * (seen.get(l.base) || 0); let pool = []; for (const w of [.1, .16, .24, .4]) { pool = all.filter(l => inc[kind(l)] && !used.has(who(l)) && Math.abs(l.p - each) < w && l.p > st.lo && l.p < st.hi); if (new Set(pool.map(who)).size >= n + 3) break; }
    if (!pool.length) return []; const wt = pool.map(l => Math.exp(1.6 * val(l))), tot = wt.reduce((a, b) => a + b, 0), res = [];
    for (let t = 0; t < tries; t++) {
      let ls = [...keep]; const got = new Set(used), games = new Map(); let team = 0; // one team bet at most, unless that's all they want
      for (let c = 0; c < 60 && ls.length < n; c++) { let r = R() * tot, i = 0; while (i < pool.length - 1 && (r -= wt[i]) > 0) i++; const l = pool[i]; if (got.has(who(l)) || (kind(l) === 'game' && team && pools.length < 2 && (inc.yds || inc.td)) || (pools.length > 1 && (games.get(l.game) || 0) >= Math.ceil(n / pools.length) && c < 40)) continue; got.add(who(l)); if (kind(l) === 'game') team++; games.set(l.game, (games.get(l.game) || 0) + 1); ls.push(l); }
      if (ls.length < 2) continue; let z = rate(ls);
      for (let c = 0; c < 16 && Math.abs(Math.log(z.d / T)) > .07; c++) { const i = keep.length + Math.floor(R() * (ls.length - keep.length)), q = find.get(z.d < T ? ls[i].up : ls[i].down); if (!q || q.p < st.lo || q.p > st.hi) continue; const next = [...ls]; next[i] = q; const y = rate(next); if (Math.abs(Math.log(y.d / T)) < Math.abs(Math.log(z.d / T))) { ls = next; z = y; } }
      if (!Number.isFinite(z.d) || Math.abs(Math.log(z.d / T)) > .35 || z.link < .85) continue; const mine = ls.slice(keep.length);
      res.push({ legs: ls, ...z, v: mine.reduce((a, l) => a + val(l), 0) / mine.length - 3 * Math.max(0, Math.abs(Math.log(z.d / T)) - .05) + .3 * clamp(Math.log(z.link), -.3, .4) });
    }
    res.sort((a, b) => b.v - a.v); const pick = []; for (const r of res) { if (pick.length >= out) break; const b = new Set(r.legs.slice(keep.length).map(l => l.base)); if (pick.every(q => q.legs.slice(keep.length).filter(l => b.has(l.base)).length <= Math.max(0, Math.floor((n - keep.length) / 2) - 0) && r !== q)) pick.push(r); }
    return pick;
  }
  // Legs that would fit well with what's already picked
  function suggest(pools, ls, inc, out = 3) {
    const u = new Set(ls.map(who)), gs = new Set(ls.map(l => l.game)), now = rate(ls), c = []; for (const p of pools) if (gs.has(p.id)) for (const l of p.legs.values()) if (inc[kind(l)] && !u.has(who(l)) && l.p > .55 && l.p < .9 && l.score > -.6 && !l.side) c.push(l);
    c.sort((a, b) => b.score - a.score); const r = c.slice(0, 60).map(l => { const z = rate([...ls, l]); return { l, z, v: l.score + .8 * Math.log(z.p / now.p / l.p) }; }).sort((a, b) => b.v - a.v), seen = new Set(), o = []; for (const x of r) { if (seen.has(who(x.l))) continue; seen.add(who(x.l)); o.push(x); if (o.length === out) break; } return o;
  }
  // seen: [our guess before the extra cut, what DraftKings really implied]. The starting guess counts as about two and a half prices.
  function learn(seen) { let a = .95 * 10, b = 10; for (const [x, y] of seen) { const u = Math.log(x), v = Math.log(y); if (u < -.3 && v < 0) { a += u * v; b += u * u; } } SAME = clamp(a / b, .65, 1.02); return SAME; }
  const chance = (T, one) => T ** (-1 / (CUT * (one ? SAME : 1)));
  return { make, rate, build, suggest, learn, chance, kind, who, STYLE, SUM };
})();
if (typeof module !== 'undefined') module.exports = Pool;
