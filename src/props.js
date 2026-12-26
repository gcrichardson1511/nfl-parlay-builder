// Player props: DraftKings' line, our projection, and how much to believe each.
const Props = (() => {
  const INFO = { py: ['passing yards', 'Passing'], pc: ['completions', 'Passing'], pa: ['pass attempts', 'Passing'], ptd: ['passing touchdowns', 'Passing'], pint: ['interceptions thrown', 'Passing'], ry: ['rushing yards', 'Rushing'], ra: ['carries', 'Rushing'], rcy: ['receiving yards', 'Receiving'], rec: ['catches', 'Receiving'], rr: ['rushing + receiving yards', 'Combos'], pr: ['passing + rushing yards', 'Combos'], atd: ['touchdowns', 'Touchdowns'] };
  const SUM = { rr: ['ry', 'rcy'], pr: ['py', 'ry'] };
  const YARDS = new Set(['py', 'ry', 'rcy']), CAP = .015; // bigger leans didn't hold up this season
  // with a real price we only move a hair off DraftKings, in odds terms so long shots don't get a fake edge
  const near = (mkt, x) => { const v = Math.log(mkt / (1 - mkt)) + Math.max(-4 * CAP, Math.min(4 * CAP, x)); return 1 / (1 + Math.exp(-v)); };
  const lo = p => { p = Math.max(.05, Math.min(.95, p)); return Math.log(p / (1 - p)); }, sig = x => 1 / (1 + Math.exp(-x));
  const Q = [0, ...Array.from({ length: 33 }, (_, i) => .02 + .03 * i), 1];
  // our raw chance of going over a line, from the projection
  function over(line, mu, w) {
    if (w.q) { const q = w.q[mu <= w.cut[0] ? 0 : mu <= w.cut[1] ? 1 : 2], x = line / mu; if (x <= q[0]) return 1; for (let i = 1; i < q.length; i++) if (x <= q[i]) return 1 - (Q[i - 1] + (q[i] === q[i - 1] ? 1 : (x - q[i - 1]) / (q[i] - q[i - 1])) * (Q[i] - Q[i - 1])); return 0; }
    const n = 1 / w.phi, r = mu / (n + mu); let p = Math.pow(n / (n + mu), n), s = p; for (let k = 1; k <= Math.floor(line); k++) { p *= (n + k - 1) / k * r; s += p; } return Math.max(0, 1 - s);
  }
  // One entry per player with an average for each stat, set so the chance of beating DraftKings' own line comes out right.
  // rows: from Live.props, with real prices mixed in when we have them. c: the game facts from Facts.game.
  // Chance of beating the main line. Yards lines sit near 50/50. For whole numbers like 4.5 catches DraftKings moves the price instead, and our projection shows which way.
  const atLine = (R, m, line, own) => { const k = R.k[m]; return YARDS.has(m) ? .5 : sig(k.a + k.b * (lo(over(line, own, R.w[m])) - k.c)); };
  // Touchdown chance: our own number plus DraftKings' yards line, which already knows about new starters and injuries. Learned in tools/td.js.
  const tdRaw = (R, own, yds, tt, pos) => { const w = R.w.atd, r0 = lo(over(.5, own, w)), f = w.fix, p = sig(f[0] + f[1] * r0 + f[2] * Math.max(0, r0 + .8)); if (!R.td || yds == null) return p; const k = R.td; return sig(k[0] + k[1] * lo(p) + k[2] * Math.log((yds + 10) / 50) + k[3] * (tt / 22.5 - 1) + k[4] * (pos === 'QB' ? 1 : 0)); };
  const steps = (ks, px = {}) => [...new Set([...ks, ...Object.keys(px).filter(k => +k > 0).map(Number)])].sort((x, y) => x - y);
  function sheet(R, rows, g, c, inj, real = {}) {
    const by = new Map(), out = []; for (const r of rows) { if (!by.has(r.a)) by.set(r.a, []); by.get(r.a).push(r); }
    for (const [a, rs] of by) {
      const pl = R.players[a]; if (!pl) continue; const [name, team, pos, e, log] = pl; if (team !== g.h && team !== g.a) continue;
      const hurt = inj.find(p => p.t === team && Live.key(p.n) === Live.key(name)); if (hurt && !/Questionable/.test(hurt.s)) continue;
      const home = team === g.h, foe = home ? g.a : g.h, sp = (c.lm ?? 0) * (home ? 1 : -1), tt = ((c.lt ?? 45) + sp) / 2, st = {}, need = new Set(rs.flatMap(r => SUM[r.m] || [r.m]));
      for (const m of need) {
        if (e[m] == null || !R.w[m]) continue; const r = rs.find(x => x.m === m), px = real[m + a] || {}, line = m === 'atd' ? .5 : px.uk ? px.uk - .5 : r?.line ?? null, opp = R.opp[foe]?.[m + pos] ?? 1, w = R.w[m], b = w.b;
        const own = Math.max(.02, b[0] + e[m] * (b[1] + b[2] * (opp - 1) + b[3] * (tt / 22.5 - 1) + b[4] * sp / 10)); let mu = own, raw = null;
        if (m === 'atd') { const yl = ['ry', 'rcy'].map(k => real[k + a]?.uk ? real[k + a].uk - .5 : rs.find(x => x.m === k)?.line).filter(x => x != null); raw = tdRaw(R, own, yl.length ? yl.reduce((x, y) => x + y, 0) : null, tt, pos); const mkt = px[1] ? Math.min(.97, 1 / Engine.dec(px[1]) / 1.15) : null; mu = Sim.solve(.5, mkt == null ? raw : near(mkt, .25 * (lo(raw) - lo(mkt))), w, own); }
        else if (line != null) { const k = Math.floor(line) + 1, fair = px[k] && px.u && px.uk === k ? Engine.devig(Engine.dec(px[k]), Engine.dec(px.u))  : atLine(R, m, line, own); mu = Sim.solve(line, fair, w, own); }
        st[m] = { mu, own, opp, line, ks: r ? steps(r.ks, px) : [], log: log[m] || [], px, far: m !== 'atd' && line != null && (YARDS.has(m) || line >= 2) && (own / line > 1.6 || own / line < .6) };
      }
      for (const r of rs) if (SUM[r.m]) { const [x, y] = SUM[r.m].map(k => st[k]); if (x && y) st[r.m] = { mu: null, own: null, sum: x.own + y.own, opp: null, line: r.line, ks: steps(r.ks, real[r.m + a]), log: x.log.map((v, i) => v + (y.log[i] ?? 0)), px: real[r.m + a] || {} }; }
      if (Object.keys(st).length) out.push({ id: a, name, pos, team, foe, home, tt, q: !!hurt, st });
    }
    return out;
  }
  return { sheet, over, atLine, tdRaw, INFO, YARDS, SUM };
})();
if (typeof module !== 'undefined') module.exports = Props;
