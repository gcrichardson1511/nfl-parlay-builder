// Runs the app's own picker on this season's finished games and grades it. Usage: node tools/check-sgp.js <season.json> [write]
global.Props = require('../src/props.js'); global.Engine = require('../src/engine.js'); global.Sim = require('../src/sim.js'); const Pool = require('../src/pool.js'), fs = require('fs'), at = f => __dirname + '/../data/' + f, L = JSON.parse(fs.readFileSync(at('links.json'))), D = JSON.parse(fs.readFileSync(process.argv[2]));
const lo = p => { p = Math.max(.05, Math.min(.95, p)); return Math.log(p / (1 - p)); }, st = (a, b, s) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s), Y = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 125, 150];
const KS = { py: st(125, 400, 25), ry: Y, rcy: Y, rec: st(1, 12, 1), pa: st(20, 45, 2), pc: st(10, 34, 2), ra: st(3, 25, 2), ptd: [1, 2, 3, 4], pint: [1, 2], atd: [1, 2, 3] }, K = JSON.parse(fs.readFileSync(at('props.json'))).k, hist = {}, one = {}, sgp = {}, t0 = Date.now(), part = process.argv[4]?.split('/').map(Number);
const add = (o, k, p, h, x = 0) => { const r = o[k] ??= [0, 0, 0, 0]; r[0]++; r[1] += p; r[2] += h; r[3] += x; }; let n = 0, fit = 0;
for (const g of D.games.sort((a, b) => a.wk - b.wk)) {
  const run = !part || n++ % part[1] === part[0], ps = !run ? [] : g.pl.map(p => { const home = p.t === g.h, sp = g.lm * (home ? 1 : -1), tt = (g.lt + sp) / 2, S = {}; for (const m in p.e) { const w = D.w[m], b = w.b, line = p.l[m] ?? null, own = Math.max(.02, b[0] + p.e[m] * (b[1] + b[2] * (p.o[m] - 1) + b[3] * (tt / 22.5 - 1) + b[4] * sp / 10)); let mu = own; if (m !== 'atd' && line == null) continue;
    if (m === 'atd') { const r = lo(Props.over(.5, own, w)), f = w.fix; mu = Sim.solve(.5, 1 / (1 + Math.exp(-(f[0] + f[1] * r + f[2] * Math.max(0, r + .8)))), w, own); } else mu = Sim.solve(line, Props.atLine({ w: D.w, k: K }, m, line, own), w, own); S[m] = { mu, own, opp: p.o[m], line, ks: KS[m], log: hist[p.id]?.[m] || [], far: (Props.YARDS.has(m) || line >= 2) && (own / line > 1.6 || own / line < .6) }; } return { id: p.id, name: p.id, pos: p.pos, team: p.t, home, st: S, y: p.y }; });
  if (run) {
    const y = Object.fromEntries(ps.map(p => [p.id, p.y])), P = Pool.make({ id: g.id, m: g.lm, t: g.lt, statM: g.lm, statT: g.lt, ps, legs: [], tt: {} }, D.w, L), won = l => (y[l.a][l.m] > l.line) === !l.side ? 1 : 0; fit += P.fit;
    for (const l of P.legs.values()) if (!l.side) { add(one, Math.floor(l.p * 5), l.p, won(l)); const f = l.f; if (l.m !== 'atd') add(one, 'agree ' + Object.values(f).filter(v => v > 0).length, l.p, won(l)); }
    for (const style of ['safer', 'balanced', 'long']) for (const target of [200, 300, 600, 1000, 2000]) for (const r of Pool.build([P], { target, style, inc: { yds: 1, td: 1, game: 1 }, tries: 60 })) { const h = r.legs.every(won) ? 1 : 0; add(sgp, style + ' +' + target, r.p, h, r.legs.length); add(sgp, style, r.p, h, r.legs.length); }
  }
  for (const p of g.pl) for (const m in p.y) ((hist[p.id] ??= {})[m] ??= []).push(p.y[m]);
}
const pack = o => Object.fromEntries(Object.entries(o)); if (process.argv[3] === 'part') console.log(JSON.stringify({ one, sgp, fit, games: D.games.length, ms: Date.now() - t0 }));
