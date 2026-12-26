// Plays one game out thousands of times, so bets from the same game are judged together.
const Sim = (() => {
  const N = 9600, W = N / 32, Q = [0, ...Array.from({ length: 33 }, (_, i) => .02 + .03 * i), 1];
  const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cdf = x => { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
  function inv(p) { let a = -6, b = 6; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; cdf(m) < p ? a = m : b = m; } return (a + b) / 2; }
  // the average that puts a chance p on beating a line
  function solve(line, p, w, guess) { let a = .01, b = Math.max(guess, line, .5) * 6; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; Props.over(line, m, w) < p ? a = m : b = m; } return (a + b) / 2; }
  // chance table for one stat: value at each step of luck from 0 to 1
  function values(z, mu, w, line, g = 1) {
    const out = new Float32Array(N);
    if (w.q) { const fit = line && g !== 1 ? x => x > 0 ? line * Math.pow(x / line, g) : x : x => x, q = w.q[mu <= w.cut[0] ? 0 : mu <= w.cut[1] ? 1 : 2]; for (let i = 0; i < N; i++) { const u = cdf(z[i]); let k = Math.min(33, u < .02 ? 0 : 1 + Math.floor((u - .02) / .03)); out[i] = fit(mu * (q[k] + (u - Q[k]) / (Q[k + 1] - Q[k]) * (q[k + 1] - q[k]))); } return out; }
    const n = 1 / w.phi, r = mu / (n + mu), cut = []; let p = Math.pow(n / (n + mu), n), s = p; for (let k = 1; k < 60 && s < .99999; k++) { cut.push(inv(s)); p *= (n + k - 1) / k * r; s += p; }
    for (let i = 0; i < N; i++) { let k = 0; while (k < cut.length && z[i] > cut[k]) k++; out[i] = k; } return out;
  }
  // Closest table of links that can all be true at once: drop the impossible directions, put the 1s back, repeat.
  function fit(A, rounds = 4) {
    const n = A.length; let X = A.map(r => Float64Array.from(r)), D = A.map(() => new Float64Array(n)), V = null;
    for (let round = 0; round < rounds; round++) {
      const Y = X.map((r, i) => r.map((x, j) => x - D[i][j])), [w, U] = eigen(Y.map(r => Float64Array.from(r)), V); V = U; const low = Math.min(...w); if (round === 0 && low > .004) return A;
      const P = A.map(() => new Float64Array(n)); for (let k = 0; k < n; k++) { const e = Math.max(w[k], .006); for (let i = 0; i < n; i++) { const c = e * U[k][i]; if (Math.abs(c) < 1e-9) continue; for (let j = 0; j <= i; j++) P[i][j] += c * U[k][j]; } }
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) P[j][i] = P[i][j];
      if (round === rounds - 1) { X = P.map((r, i) => r.map((x, j) => x / Math.sqrt(P[i][i] * P[j][j]))); break; }
      D = P.map((r, i) => r.map((x, j) => x - Y[i][j])); X = P.map((r, i) => r.map((x, j) => i === j ? 1 : x));
    }
    return X;
  }
  // Eigenvalues and vectors (rows of U) of a symmetric table, by turning away the off-diagonal parts. Starts from V when we have a close one.
  function eigen(A, V) {
    const n = A.length, U = V ? V.map(r => Float64Array.from(r)) : A.map((_, i) => { const r = new Float64Array(n); r[i] = 1; return r; });
    if (V) { const B = V.map(u => A.map(r => { let s = 0; for (let j = 0; j < n; j++) s += r[j] * u[j]; return s; })); A = V.map((u, i) => Float64Array.from(V, (_, j) => { let s = 0; const b = B[j]; for (let k = 0; k < n; k++) s += u[k] * b[k]; return s; })); }
    for (let sweep = 0; sweep < 12; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) off += A[i][j] * A[i][j]; if (off < 1e-7 * n) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        const x = A[p][q]; if (Math.abs(x) < 1e-6) continue; const th = (A[q][q] - A[p][p]) / (2 * x), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c, Ap = A[p], Aq = A[q], Up = U[p], Uq = U[q];
        for (let k = 0; k < n; k++) { const a = Ap[k], b = Aq[k]; Ap[k] = c * a - s * b; Aq[k] = s * a + c * b; const u = Up[k], v = Uq[k]; Up[k] = c * u - s * v; Uq[k] = s * u + c * v; }
        for (let k = 0; k < n; k++) { const r = A[k], a = r[p], b = r[q]; r[p] = c * a - s * b; r[q] = s * a + c * b; }
      }
    }
    return [Float64Array.from(A, (r, i) => r[i]), U];
  }
  // ps: [{ id, pos, home, mu: {stat: average} }]. m, t: expected home margin and total points.
  function play(L, wt, ps, m, t, seed = 11) {
    const ix = Object.fromEntries(L.keys.map((k, i) => [k, i])), v = [{ g: 0 }, { g: 1 }]; for (const p of ps) for (const s in p.mu) if (ix[s + p.pos] != null) v.push({ p, s, k: ix[s + p.pos] });
    const n = v.length, C = (a, b) => { if (a.p === undefined && b.p === undefined) return 0; if (a.p === undefined) [a, b] = [b, a]; if (b.p === undefined) return L.g[a.k][b.g] * (b.g === 0 && !a.p.home ? -1 : 1); return (a.p === b.p ? L.s : a.p.home === b.p.home ? L.t : L.o)[a.k][b.k]; };
    // Measured links don't always fit together perfectly, so use the closest set that does.
    const M = fit(v.map((a, i) => Float64Array.from(v, (b, j) => i === j ? 1 : C(v[Math.max(i, j)], v[Math.min(i, j)])))), T = []; let ask = 0, got = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const c = C(v[i], v[j]); ask += c * c; got += c * M[i][j]; } const kept = ask ? got / ask : 1;
    for (let i = 0; i < n; i++) { const r = new Float64Array(i + 1); T.push(r); let sum = 0; for (let j = 0; j < i; j++) { let s = M[i][j]; const q = T[j]; for (let k = 0; k < j; k++) s -= r[k] * q[k]; r[j] = s / q[j]; sum += r[j] * r[j]; } r[i] = Math.sqrt(Math.max(1e-4, 1 - sum)); }
    const R = rand(seed), e = v.map(() => { const x = new Float32Array(N); for (let i = 0; i < N / 2; i++) { const r = Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2831853 * R()); x[i] = r; x[N / 2 + i] = -r; } return x; });
    const z = v.map((_, i) => { const x = new Float32Array(N), r = T[i]; for (let j = 0; j <= i; j++) { const c = r[j], y = e[j]; if (Math.abs(c) > .003) for (let q = 0; q < N; q++) x[q] += c * y[q]; } return x; });
    const S = { zm: z[0], zt: z[1], margin: z[0].map(x => m + L.sm * x), total: z[1].map(x => Math.max(0, t + L.st * x)), v: {}, keep: kept }; v.forEach((a, i) => { if (a.p) S.v[a.p.id + a.s] = values(z[i], a.p.mu[a.s], wt[a.s], a.p.at?.[a.s], L.tight?.[a.s]); });
    return S;
  }
  const bits = f => { const b = new Uint32Array(W); for (let i = 0; i < N; i++) if (f(i)) b[i >> 5] |= 1 << (i & 31); return b; };
  const pop = x => { x -= x >>> 1 & 0x55555555; x = (x & 0x33333333) + (x >>> 2 & 0x33333333); return Math.imul(x + (x >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
  const count = b => { let c = 0; for (let i = 0; i < W; i++) c += pop(b[i]); return c; }, and = (a, b) => { const c = new Uint32Array(W); for (let i = 0; i < W; i++) c[i] = a[i] & b[i]; return c; };
  const both = (a, b) => { let c = 0; for (let i = 0; i < W; i++) c += pop(a[i] & b[i]); return c / N; };
  return { play, solve, bits, count, and, both, inv, cdf, N, W };
})();
if (typeof module !== 'undefined') module.exports = Sim;
