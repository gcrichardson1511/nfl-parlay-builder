// Parlay math. Runs the same in the page and in the past-season test.
const Engine = (() => {
  const SD_MARGIN = 12.8, SD_TOTAL = 13.26;
  const dec = o => o > 0 ? 1 + o / 100 : 1 + 100 / -o;
  const amer = d => d >= 2 ? Math.round((d - 1) * 100) : -Math.round(100 / (d - 1));
  const cdf = x => {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const q = Math.exp(-x * x / 2) / 2.5066282746 * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - q : q;
  };
  const inv = p => { let a = -8, b = 8; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; cdf(m) < p ? a = m : b = m; } return (a + b) / 2; };
  // Take the book's cut out of a two-way price (power method).
  const devig = (da, db) => {
    const x = 1 / da, y = 1 / db; let a = 0.3, b = 4;
    for (let i = 0; i < 50; i++) { const k = (a + b) / 2; x ** k + y ** k > 1 ? a = k : b = k; }
    return x ** ((a + b) / 2);
  };
  const shift = (p, pts, sd) => cdf(inv(p) + pts / sd);
  // q: {ml:[home,away], sp:[homeLine,homeOdds,awayOdds], ou:[line,overOdds,underOdds]} in American odds.
  // nm: points we add to the home side. nt: points we add to the total.
  function legs(id, q, nm, nt) {
    const out = [], two = (type, a, b, sd, n, la, lb) => {
      if (!a || !b) return;
      const da = dec(a), db = dec(b), m = devig(da, db), p = shift(m, n, sd);
      out.push({ game: id, type, side: 0, line: la, odds: a, d: da, mkt: m, p }, { game: id, type, side: 1, line: lb, odds: b, d: db, mkt: 1 - m, p: 1 - p });
    };
    if (q.ml) two('ml', q.ml[0], q.ml[1], SD_MARGIN, nm, null, null);
    if (q.sp) two('sp', q.sp[1], q.sp[2], SD_MARGIN, nm, q.sp[0], -q.sp[0]);
    if (q.ou) two('ou', q.ou[1], q.ou[2], SD_TOTAL, nt, q.ou[0], q.ou[0]);
    for (const l of out) l.key = l.game + l.type + l.side;
    return out;
  }
  // One leg per game at most, so the legs don't lean on each other and the chances can be multiplied.
  // Finds the set with the best expected return that lands near the target payout.
  function build(groups, { target, minLegs = 2, maxLegs = 10, locked = [], pen = null }) {
    const STEP = 0.004, T = 1 + target / 100, bands = [[0.93, 1.1], [0.85, 1.25], [0.7, 1.5]];
    const lk = locked.reduce((a, l) => a + Math.log(l.d), 0), lv = locked.reduce((a, l) => a + Math.log(l.d * l.p), 0);
    const used = new Set(locked.map(l => l.game)), N = Math.ceil((Math.log(T * 1.5)) / STEP) + 1, K = maxLegs - locked.length;
    if (K < 0) return null;
    let val = Array.from({ length: K + 1 }, () => new Float64Array(N).fill(-1e9)), path = Array.from({ length: K + 1 }, () => new Array(N).fill(null));
    val[0][0] = 0;
    for (const g of groups) {
      if (!g.length || used.has(g[0].game)) continue;
      for (let k = K - 1; k >= 0; k--) { // high to low, so each game is used once
        const v = val[k], pv = path[k], nv = val[k + 1], np = path[k + 1];
        for (const l of g) {
          const w = Math.round(Math.log(l.d) / STEP), e = Math.log(l.d * l.p) - (pen ? pen(l) : 0);
          for (let b = 0; b + w < N; b++) if (v[b] > -1e8 && v[b] + e > nv[b + w]) { nv[b + w] = v[b] + e; np[b + w] = { l, up: pv[b] }; }
        }
      }
    }
    for (const [lo, hi] of bands) {
      const a = Math.log(T * lo) - lk, z = Math.log(T * hi) - lk; let best = null;
      for (let k = Math.max(0, minLegs - locked.length); k <= K; k++)
        for (let b = Math.max(0, Math.ceil(a / STEP)); b < N && b * STEP <= z; b++)
          if (val[k][b] > -1e8 && (!best || val[k][b] > best.v)) best = { v: val[k][b], n: path[k][b] };
      if (best) { const ls = [...locked]; for (let n = best.n; n; n = n.up) ls.push(n.l); return score(ls); }
    }
    return null;
  }
  function score(ls) {
    const d = ls.reduce((a, l) => a * l.d, 1), p = ls.reduce((a, l) => a * l.p, 1), m = ls.reduce((a, l) => a * l.mkt, 1);
    return { legs: ls, d, p, mkt: m, ev: p * d - 1, need: 1 / d };
  }
  // 1 win, 0 loss, null tie on the number
  function grade(l, hs, as) {
    const x = l.type === 'ou' ? (hs + as - l.line) * (l.side ? -1 : 1) : (l.side ? as - hs : hs - as) + (l.type === 'sp' ? l.line : 0);
    return x === 0 ? null : x > 0 ? 1 : 0;
  }
  // Power ratings: points scored and allowed against what we expected, newest games count most.
  function rate(st, g) {
    const { O, D } = st, hf = g.neutral ? 0 : st.H;
    const eh = st.L + O[g.h] - D[g.a] + hf / 2, ea = st.L + O[g.a] - D[g.h] - hf / 2;
    if (g.hs == null) return { m: eh - ea, t: eh + ea };
    let m = g.hs - g.as; const t = g.hs + g.as; m = Math.sign(m) * Math.min(Math.abs(m), 28);
    const x = (t + m) / 2 - eh, y = (t - m) / 2 - ea, k = 0.065;
    O[g.h] += k * x; D[g.a] -= k * x; O[g.a] += k * y; D[g.h] -= k * y; st.L += 0.004 * (x + y) / 2; if (hf) st.H += 0.004 * (x - y);
    return { m: eh - ea, t: eh + ea };
  }
  const nudge = (w, f) => w.names.map((n, i) => (((f[n] ?? w.mu[i]) - w.mu[i]) / w.sd[i]) * w.b[i]);
  return { dec, amer, devig, shift, legs, build, score, grade, rate, nudge };
})();
if (typeof module !== 'undefined') module.exports = Engine;
