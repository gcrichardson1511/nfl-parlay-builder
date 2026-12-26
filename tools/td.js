// Learns how much DraftKings' yards line says about scoring a touchdown. Tests on later weeks first, then learns from all of them and saves to data/props.json.
// Usage: node tools/td.js <season.json>
global.Props = require('../src/props.js'); const fs = require('fs'), out = __dirname + '/../data/props.json', D = JSON.parse(fs.readFileSync(process.argv[2])), rows = [];
const lo = p => { p = Math.max(.05, Math.min(.95, p)); return Math.log(p / (1 - p)); }, sig = x => 1 / (1 + Math.exp(-x));
for (const g of D.games) for (const p of g.pl) {
  const yl = ['ry', 'rcy'].map(k => p.l[k]).filter(x => x != null); if (p.e.atd == null || p.y.atd == null || !yl.length) continue;
  const sp = g.lm * (p.t === g.h ? 1 : -1), tt = (g.lt + sp) / 2, b = D.w.atd.b, own = Math.max(.02, b[0] + p.e.atd * (b[1] + b[2] * (p.o.atd - 1) + b[3] * (tt / 22.5 - 1) + b[4] * sp / 10)), p0 = Props.tdRaw({ w: D.w }, own, null, tt, p.pos);
  rows.push({ wk: g.wk, p0, y: p.y.atd > 0 ? 1 : 0, x: [1, lo(p0), Math.log((yl.reduce((a, c) => a + c, 0) + 10) / 50), tt / 22.5 - 1, p.pos === 'QB' ? 1 : 0] });
}
function fit(q) {
  const k = 5, w = [0, 1, 0, 0, 0]; for (let it = 0; it < 30; it++) { const A = Array.from({ length: k }, () => new Float64Array(k + 1)); for (const r of q) { const p = sig(r.x.reduce((a, v, i) => a + v * w[i], 0)); for (let i = 0; i < k; i++) { A[i][k] += (r.y - p) * r.x[i]; for (let j = 0; j < k; j++) A[i][j] += p * (1 - p) * r.x[i] * r.x[j]; } }
    for (let i = 0; i < k; i++) { A[i][i] += .5; A[i][k] -= .5 * (w[i] - (i === 1 ? 1 : 0)); } for (let i = 0; i < k; i++) for (let r = 0; r < k; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let j = i; j <= k; j++) A[r][j] -= f * A[i][j]; } for (let i = 0; i < k; i++) w[i] += A[i][k] / A[i][i]; } return w;
}
const miss = (q, f) => q.reduce((a, r) => { const p = Math.max(.005, Math.min(.995, f(r))); return a - Math.log(r.y ? p : 1 - p); }, 0) / q.length, use = w => r => sig(r.x.reduce((a, v, i) => a + v * w[i], 0)), mid = Math.max(...rows.map(r => r.wk)) - 6, late = rows.filter(r => r.wk > mid);
if (rows.length < 800 || late.length < 200) { console.log('not enough games yet, kept the old touchdown math'); process.exit(0); }
const a = miss(late, r => r.p0), b = miss(late, use(fit(rows.filter(r => r.wk <= mid)))); console.log(`touchdowns, tested on ${late.length} later chances: miss ${a.toFixed(4)} before, ${b.toFixed(4)} with DraftKings' yards line`);
const P = JSON.parse(fs.readFileSync(out)); if (b < a) P.td = fit(rows).map(x => +x.toFixed(3)); else delete P.td; fs.writeFileSync(out, JSON.stringify(P)); console.log('td', P.td);
