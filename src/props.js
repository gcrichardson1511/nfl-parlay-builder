// Player props: DraftKings' line, our projection, and how much to believe each.
const Props = (() => {
  const INFO = { py: ['passing yards', 'Passing'], pc: ['completions', 'Passing'], pa: ['pass attempts', 'Passing'], ptd: ['passing touchdowns', 'Passing'], pint: ['interceptions thrown', 'Passing'], ry: ['rushing yards', 'Rushing'], ra: ['carries', 'Rushing'], rcy: ['receiving yards', 'Receiving'], rec: ['catches', 'Receiving'], atd: ['touchdowns', 'Touchdowns'] };
  const YARDS = new Set(['py', 'ry', 'rcy']), GUESS = -115, CAP = .015; // bigger leans didn't hold up this season
  // with a real price we only move a hair off DraftKings, in odds terms so long shots don't get a fake edge
  const near = (mkt, x) => { const v = Math.log(mkt / (1 - mkt)) + Math.max(-4 * CAP, Math.min(4 * CAP, x)); return 1 / (1 + Math.exp(-v)); };
  const lo = p => { p = Math.max(.05, Math.min(.95, p)); return Math.log(p / (1 - p)); }, sig = x => 1 / (1 + Math.exp(-x));
  const Q = [0, ...Array.from({ length: 33 }, (_, i) => .02 + .03 * i), 1];
  // our raw chance of going over a line, from the projection
  function over(line, mu, w) {
    if (w.q) { const q = w.q[mu <= w.cut[0] ? 0 : mu <= w.cut[1] ? 1 : 2], x = line / mu; if (x <= q[0]) return 1; for (let i = 1; i < q.length; i++) if (x <= q[i]) return 1 - (Q[i - 1] + (q[i] === q[i - 1] ? 1 : (x - q[i - 1]) / (q[i] - q[i - 1])) * (Q[i] - Q[i - 1])); return 0; }
    const n = 1 / w.phi, r = mu / (n + mu); let p = Math.pow(n / (n + mu), n), s = p; for (let k = 1; k <= Math.floor(line); k++) { p *= (n + k - 1) / k * r; s += p; } return Math.max(0, 1 - s);
  }
  // c: the game facts from Facts.game. px: prices the person typed, by bet key.
  function list(R, lines, g, c, inj, px) {
    const out = [];
    for (const { a, m, line, px: real } of lines) {
      const pl = R.players[a]; if (!pl || !INFO[m]) continue; const [name, team, pos, e, log] = pl; if (e[m] == null || (team !== g.h && team !== g.a)) continue;
      const hurt = inj.find(p => p.t === team && Live.key(p.n) === Live.key(name)); if (hurt && !/Questionable/.test(hurt.s)) continue;
      const home = team === g.h, foe = home ? g.a : g.h, sp = (c.lm ?? 0) * (home ? 1 : -1), tt = ((c.lt ?? 45) + sp) / 2, opp = R.opp[foe]?.[m + pos] ?? 1, w = R.w[m], b = w.b;
      const mu = Math.max(.02, b[0] + e[m] * (b[1] + b[2] * (opp - 1) + b[3] * (tt / 22.5 - 1) + b[4] * sp / 10)), r0 = over(m === 'atd' ? .5 : line, mu, w), f = w.fix, raw = f ? sig(f[0] + f[1] * lo(r0) + f[2] * Math.max(0, lo(r0) + .8)) : r0, id = `${g.id}p${m}${a}s`;
      const o = { id, a, m, line: m === 'atd' ? .5 : line, name, team, pos, foe, mu, opp, tt, log: log[m] || [], q: !!hurt, grp: INFO[m][1], what: INFO[m][0], legs: [] }, t = [px[id + 0] || real?.[0], px[id + 1] || real?.[1]], live = [!px[id + 0] && !!real?.[0], !px[id + 1] && !!real?.[1]];
      const mk = (side, p, mkt, odds, est) => ({ game: g.id, type: 'p', m, a, name, side, line: o.line, odds, d: odds ? Engine.dec(odds) : null, p, mkt, est, live: live[side], key: id + side });
      if (m === 'atd') { const mkt = t[0] ? 1 / Engine.dec(t[0]) / 1.15 : null, p = mkt == null ? raw : near(mkt, .25 * (lo(raw) - lo(mkt))); o.raw = raw; o.legs = [mk(0, p, mkt, t[0], false)]; }
      else {
        const k = R.k[m], l0 = R.k.rcy.b * (lo(raw) - k.c), far = (YARDS.has(m) || line >= 2) && (mu / line > 1.6 || mu / line < .6), lean = !far && (l0 > 0) === (mu > line) ? l0 : 0, yd = YARDS.has(m); let mkt = null, p; o.far = far;
        if (t[0] && t[1]) mkt = Engine.devig(Engine.dec(t[0]), Engine.dec(t[1])); else if (t[0]) mkt = Math.min(.97, 1 / Engine.dec(t[0]) / 1.065); else if (t[1]) mkt = 1 - Math.min(.97, 1 / Engine.dec(t[1]) / 1.065);
        if (mkt != null) p = near(mkt, lean); else if (yd) p = Math.max(.5 - CAP, Math.min(.5 + CAP, sig(lean))); else { p = sig(k.a + k.b * (lo(raw) - k.c)); if (p > .5 && mu < line) p = .5; }
        const guess = yd && !t[0] && !t[1]; o.legs = [mk(0, p, mkt, t[0] || (guess ? GUESS : null), guess), mk(1, 1 - p, mkt == null ? null : 1 - mkt, t[1] || (guess ? GUESS : null), guess)];
      }
      out.push(o);
    }
    const ord = Object.keys(INFO); return out.sort((x, y) => ord.indexOf(x.m) - ord.indexOf(y.m) || y.mu - x.mu);
  }
  return { list, over, INFO, YARDS, GUESS };
})();
if (typeof module !== 'undefined') module.exports = Props;
