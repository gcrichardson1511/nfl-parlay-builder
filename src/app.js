{
const $ = s => document.querySelector(s), M = MODEL, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NAME = { ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers', HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LA: 'Rams', LAC: 'Chargers', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants', NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans', WAS: 'Commanders' };
// Stadiums that can get wind, by home team
const SPOT = { BAL: [39.28, -76.62], BUF: [42.77, -78.79], CAR: [35.23, -80.85], CHI: [41.86, -87.62], CIN: [39.1, -84.52], CLE: [41.51, -81.7], DEN: [39.74, -105.02], GB: [44.5, -88.06], JAX: [30.32, -81.64], KC: [39.05, -94.48], MIA: [25.96, -80.24], NE: [42.09, -71.26], NYG: [40.81, -74.07], NYJ: [40.81, -74.07], PHI: [39.9, -75.17], PIT: [40.45, -80.02], SEA: [47.6, -122.33], SF: [37.4, -121.97], TB: [27.98, -82.5], TEN: [36.17, -86.77], WAS: [38.91, -76.86] };
const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl', CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events', KEY = 'nfl-parlay-1';
const nm = t => NAME[t] || t, sg = n => n > 0 ? '+' + n : n === 0 ? 'even' : String(n), pc = (p, n = 1) => (100 * p).toFixed(n) + '%', usd = n => (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2), by = (m, g) => Math.abs(m) < .05 ? 'Even' : `${nm(m > 0 ? g.h : g.a)} by ${Math.abs(m).toFixed(1)}`;
const relearn = () => Pool.learn(Object.values(dk));
const G = id => D.games.find(g => g.id === id), mapKey = 'nfl-parlay-odds', COLORS = {}, who = { QB: 'quarterbacks', RB: 'running backs', WR: 'receivers', TE: 'tight ends' };
let mem = null; const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem || {}; } catch { return mem || {}; } }, write = () => { mem = { set, bets, limit, dk2: dk }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
const old = read(), o0 = old.set || {}, set = { target: o0.target || 600, style: Pool.STYLE[o0.style] ? o0.style : 'balanced', mode: o0.mode === 'many' ? 'many' : 'one', inc: { yds: true, td: true, game: true, ...o0.inc } }; // Real same game prices the person typed: legs -> [our guess before the extra cut, what DraftKings' price implies]
let dk = old.dk2 || {}, /* dk2: prices typed since the price math changed */ bets = old.bets || [], limit = old.limit ?? 20, undo = null;
let D = null, chosen = null, calc = {}, pools = {}, one = null, many = null, view = null, tab = '', busy = false, pst = '', working = false, opts = null, cur = 0, keep = new Set(), seen = new Map(), round = 0, note = '', openWhy = false;
const key0 = (() => { try { return JSON.parse(localStorage.getItem(mapKey)) || {}; } catch { return {}; } })(); let okey = key0.key || '', real = Object.fromEntries(Object.entries(key0.real || {}).filter(([, r]) => r.px)), pmsg = '', pbusy = false, openKey = false;
const write2 = () => { try { localStorage.setItem(mapKey, JSON.stringify({ key: okey, real })); } catch {} };
const base = () => M.sched.map(s => ({ id: s[0], type: s[1] === 'REG' ? 2 : 3, week: s[2], date: s[3] + 'T18:00Z', h: s[4], a: s[5], hs: s[6], as: s[7], neutral: !!s[8] }));
function merge(...boards) { const m = new Map(base().map(g => [g.id, g])); for (const b of boards) for (const g of b) m.set(g.id, { ...m.get(g.id), ...g }); return [...m.values()].sort((x, y) => Date.parse(x.date) - Date.parse(y.date)); }
async function get(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
const started = g => g.state !== 'pre' || g.dead || Date.parse(g.date) <= Date.now(), same = (g, w) => g.type === w.type && g.week === w.week;

async function load() {
  if (busy) return; busy = true; $('#status').textContent = 'Getting the latest from ESPN…';
  try {
    const [j, inj, st] = await Promise.all([get(API + '/scoreboard'), get(API + '/injuries').catch(() => null), get('https://site.api.espn.com/apis/v2/sports/football/nfl/standings').catch(() => null)]);
    const weeks = Live.weeks(j), first = Live.board(j), year = j.season?.year, type = j.season?.type, now = Math.max(0, weeks.findIndex(w => w.type === type && w.week === j.week?.number));
    const from = Math.max(0, weeks.findIndex(w => w.type === SAVED.week.type && w.week === SAVED.week.week)), want = new Set(); for (let i = from; i < now; i++) want.add(i);
    if (chosen == null) chosen = first.some(g => !started(g)) ? now : Math.min(now + 1, weeks.length - 1); if (chosen !== now) want.add(chosen);
    for (const b of bets) if (!b.result) for (const l of b.legs) { const i = weeks.findIndex(w => w.type === l.wt && w.week === l.wk); if (i >= 0 && i !== now && l.yr === year) want.add(i); }
    const more = await Promise.all([...want].map(i => get(`${API}/scoreboard?dates=${year}&seasontype=${weeks[i].type}&week=${weeks[i].week}`).then(Live.board).catch(() => [])));
    D = { live: true, at: new Date(), weeks, year, games: merge(first, ...more), inj: inj ? Live.injuries(inj) : SAVED.inj, injOld: !inj, clinch: st ? Live.clinch(st) : SAVED.clinch, props: D?.live ? D.props : {} };
  } catch (e) {
    const weeks = SAVED.weeks; if (chosen == null) chosen = Math.max(0, weeks.findIndex(w => w.type === SAVED.week.type && w.week === SAVED.week.week));
    D = { live: false, at: new Date(SAVED.at), weeks, year: M.season, games: merge(SAVED.board), inj: SAVED.inj, clinch: SAVED.clinch, props: SAVED.props };
  }
  for (const g of [...SAVED.board, ...D.games]) for (const [t, x] of [[g.h, g.hx], [g.a, g.ax]]) if (x?.c) COLORS[t] = x;
  busy = false; settle(); draw(); wind(); loadProps(); boxes();
}
async function loadProps() {
  if (!D.live) return; const mine = D, gs = week().filter(g => !started(g) && g.q); if (!gs.length) return; pst = 'Loading player numbers…'; showStatus(); let bad = 0;
  await Promise.all(gs.map(async g => { const u = n => `${CORE}/${g.id}/competitions/${g.id}/odds/100/propBets?limit=1000&page=${n}`; try { const a = await get(u(1)), rest = await Promise.all(Array.from({ length: Math.min(4, a.pageCount || 1) - 1 }, (_, i) => get(u(i + 2)))); mine.props[g.id] = Live.props(a, ...rest); } catch { bad++; } }));
  if (mine !== D) return; pst = bad ? `Player numbers didn't load for ${bad} ${bad === 1 ? 'game' : 'games'}. They may not be posted yet.` : ''; draw();
}
// Final stats for any saved bet with a player in it
async function boxes() {
  if (!D.live) return; const need = new Set(); for (const b of bets) for (const l of b.legs) if (l.type === 'p' && l.res == null && G(l.game)?.hs != null) need.add(l.game); if (!need.size) return;
  D.box ??= {}; await Promise.all([...need].map(async id => { try { D.box[id] = Live.box(await get(`${API}/summary?event=${id}`)); } catch {} })); settle(); write(); drawBets();
}
async function wind() {
  const gs = week().filter(g => !started(g) && !g.indoor && !g.neutral && SPOT[g.h] && Date.parse(g.date) - Date.now() < 15 * 864e5 && g.wind == null); if (!gs.length || !D.live) return;
  try {
    const q = i => gs.map(g => SPOT[g.h][i]).join(','), r = [].concat(await get(`https://api.open-meteo.com/v1/forecast?latitude=${q(0)}&longitude=${q(1)}&hourly=wind_speed_10m&wind_speed_unit=mph&timeformat=unixtime&timezone=GMT&forecast_days=16`));
    gs.forEach((g, i) => { const h = r[i]?.hourly, k = h ? h.time.findIndex(t => t * 1000 > Date.parse(g.date)) : -1, v = k >= 0 ? h.wind_speed_10m[k] : null; if (Number.isFinite(v)) g.wind = v; });
    draw();
  } catch {}
}
const week = () => { const w = D.weeks[chosen]; return w ? D.games.filter(g => same(g, w) && NAME[g.h] && NAME[g.a]) : []; }, ready = () => week().filter(g => !started(g) && calc[g.id]?.lm != null && calc[g.id].lt != null);
function result(l, g) { // 1 hit, 0 missed, 'tie' dropped, null not known yet
  if (g?.hs == null) return null; if (l.type === 'tt') return (l.w === 'h' ? g.hs : g.as) > l.line ? 1 : 0; if (l.type !== 'p') return Engine.grade(l, g.hs, g.as) ?? 'tie';
  const x = D.box?.[l.game]; if (!x) return null; const r = x[l.a], v = !r ? null : Props.SUM[l.m] ? Props.SUM[l.m].reduce((a, k) => a + (r[k] ?? 0), 0) : r[l.m]; l.got = v ?? null; return v == null || v === l.line ? 'tie' : (v > l.line) === !l.side ? 1 : 0;
}
function settle() {
  let ch = false; for (const b of bets) { if (b.result && b.legs.every(l => l.res != null)) continue; const was = b.result; let d = b.d, left = 0, lost = false, hit = 0;
    for (const l of b.legs) { l.res ??= result(l, G(l.game)); if (l.res == null) left++; else if (l.res === 0) lost = true; else if (l.res === 1) hit++; else d /= l.d; }
    if (lost) { b.result = 'lost'; b.profit = -b.stake; ch ||= !was; } else if (!left) { b.result = hit ? 'won' : 'tie'; b.profit = hit ? b.stake * (Math.max(1.01, d) - 1) : 0; ch = true; } }
  if (ch) write();
}
const when = d => new Date(d).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }), T = (l, g) => l.type === 'tt' ? (l.w === 'h' ? g.h : g.a) : l.side ? g.a : g.h;
// What a bet says, in one line and split into who and what
const what = l => l.m === 'atd' ? (l.k > 1 ? `${l.k}+ touchdowns` : 'to score a touchdown') : `${l.k}+ ${Props.INFO[l.m][0]}`, parts = (l, g) => l.type === 'p' ? [l.name, what(l)] : l.type === 'ml' ? [nm(T(l, g)), 'to win'] : l.type === 'sp' ? [nm(T(l, g)), `${l.line === 0 ? 'even' : sg(l.line)} spread`] : l.type === 'tt' ? [nm(T(l, g)), `over ${l.line} team points`] : [`${nm(g.a)} at ${nm(g.h)}`, `${l.side ? 'under' : 'over'} ${l.line} total points`];
const label = (l, g) => parts(l, g).join(' '), rungName = l => l.type === 'p' ? (l.m === 'atd' ? `${l.k}+ TD` : l.k + '+') : l.type === 'ml' ? 'Win' : l.type === 'sp' ? (l.line === 0 ? 'Even' : sg(l.line)) : String(l.line);
const teamOf = (l, g) => l.type === 'p' ? l.team : l.type === 'ou' ? null : T(l, g), listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), pct = p => p > .995 ? '99%' : p < .1 ? pc(p) : pc(p, 0), one_in = p => { const n = 1 / p; return `1 in ${n < 10 ? +n.toFixed(1) : Math.round(n)}`; }, ab = o => (o.est ? 'about ' : '') + sg(o.odds);
// ESPN's small copies, since a few of the full logos are huge
const small = u => u.replace(/^(https:\/\/a\.espncdn\.com)(\/i\/.+)$/, '$1/combiner/i?img=$2&h=80&w=80');
function logo(t, big) {
  const x = COLORS[t] || {}, c = x.c || '#52607a', n = parseInt(c.slice(1), 16), lum = (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255;
  return `<span class="lg ${big ? 'big' : ''}" style="--c:${c};--tc:${lum > .6 ? '#0a1320' : '#fff'}"><b>${esc(t === 'LA' ? 'LAR' : t)}</b>${x.logo && !badLogo.has(t) ? `<picture data-lg="${esc(t)}"><source media="(prefers-color-scheme:dark)" srcset="${esc(small(x.logo.replace('/500/', '/500-dark/')))}"><img src="${esc(small(x.logo))}" alt=""></picture>` : ''}</span>`;
}
const badLogo = new Set(); document.addEventListener('error', e => { const p = e.target.closest?.('picture[data-lg]'); if (p) { badLogo.add(p.dataset.lg); document.querySelectorAll(`picture[data-lg="${p.dataset.lg}"]`).forEach(x => x.remove()); } }, true);

function showStatus() {
  const s = $('#status'), t = D.at.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); s.className = D.live ? '' : 'old';
  s.innerHTML = (D.live ? `Live from ESPN at ${esc(t)}. ${D.injOld ? "Injuries didn't load, so those are older. " : ''}${D.year !== M.season ? 'The team stats are from last season and need an update. ' : ''}` : `Couldn't reach ESPN. These lines are from ${esc(t)}, so they're old. `) + (pst ? esc(pst) + ' ' : '') + '<button id="again">Refresh</button>'; $('#again').onclick = load;
}
function draw() {
  showStatus(); $('#made').textContent = 'Stats last updated ' + new Date(M.made).toLocaleDateString([], { month: 'long', day: 'numeric' }) + '.';
  const st = Facts.ratings(M, D.games); calc = {}; for (const g of week()) { const c = Facts.game(M, st, g, D); c.legs = g.q && !started(g) ? Engine.legs(g.id, g.q, c.nm, c.nt) : []; calc[g.id] = c; }
  $('#wk').textContent = D.weeks[chosen]?.label || 'This week'; $('#prev').disabled = chosen <= 0; $('#next').disabled = chosen >= D.weeks.length - 1;
  const r = ready(), ids = new Set(r.map(g => g.id)); if (!ids.has(one)) one = r[0]?.id ?? null; many = new Set([...(many ?? ids)].filter(i => ids.has(i))); if (!picked().includes(view)) view = picked()[0] ?? null;
  if (opts) { for (const o of opts) o.legs = o.legs.map(l => pool(l.game)?.legs.get(l.key)).filter(Boolean); opts = opts.filter(o => o.legs.length); if (!opts.length) opts = null; cur = Math.min(cur, Math.max(0, (opts?.length || 1) - 1)); }
  controls(); drawGames(); drawSlip(); drawBrowse(); drawBets(); drawProof();
}
const picked = () => set.mode === 'one' ? (one ? [one] : []) : [...many ?? []], slip = () => opts?.[cur] || null;
// Plays a game out once and keeps it until its numbers change
function pool(id) {
  const g = G(id), c = calc[id]; if (!g || !c || c.lm == null || c.lt == null || started(g)) return null; const pr = D.props[id] || { p: [], t: {} }, sig = [c.lm, c.nm, c.lt, c.nt, c.statM, c.statT, pr.p.length, D.at.getTime(), real[id]?.at, JSON.stringify(g.q)].join('|'); if (pools[id]?.sig === sig) return pools[id];
  const ps = Props.sheet(PROPS, pr.p, g, c, D.inj, real[id]?.px), P = Pool.make({ id, m: c.lm + c.nm, t: c.lt + c.nt, statM: c.statM, statT: c.statT, ps, legs: c.legs, tt: { h: pr.t[g.hx?.id] || [], a: pr.t[g.ax?.id] || [] } }, PROPS.w, LINKS); P.sig = sig; P.ps = new Map(ps.map(p => [p.id, p])); return pools[id] = P;
}
const tick = () => new Promise(r => setTimeout(r)), find = k => pool(k.split('|')[0])?.legs.get(k);
async function gather(ids) { const out = []; for (const [i, id] of ids.entries()) { if (ids.length > 1) $('#gen').textContent = `Playing out game ${i + 1} of ${ids.length}…`; await tick(); const p = pool(id); if (p) out.push(p); } return out; }
async function build(more) {
  if (working) return; const ids = picked(); if (!ids.length) return; working = true; $('#gen').disabled = true; $('#gen').textContent = 'Working on it…'; const kept = (slip()?.legs || []).filter(l => keep.has(l.key) && ids.includes(l.game)); if (!more) { seen.clear(); round = 0; } else round++;
  try {
    const ps = await gather(ids), go = () => Pool.build(ps, { target: set.target, style: set.style, inc: set.inc, keep: kept, seen, seed: 3 + round * 101 }); let r = go(); if (!r.length && seen.size) { seen.clear(); r = go(); }
    for (const z of r) for (const l of z.legs) seen.set(l.base, (seen.get(l.base) || 0) + 1); note = r.length ? '' : 'none'; opts = r.length ? r.map((z, i) => ({ name: `Parlay ${i + 1}`, legs: z.legs, dk: null })) : kept.length ? [{ name: 'My parlay', legs: kept, dk: null }] : null; cur = 0;
  } finally { working = false; controls(); drawSlip(); drawBrowse(); }
  $('#say').textContent = opts ? `Built ${opts.length} parlays.` : 'Nothing fits.'; if (!more && innerWidth <= 900) $('#slip').scrollIntoView({ block: 'start' });
}
// Swap one leg for the next best one with about the same chance
async function swap(k) {
  const o = slip(), l = o?.legs.find(x => x.key === k); if (!l) return; const ids = new Set([...picked(), l.game]), ps = [...ids].map(pool).filter(Boolean), used = new Set(o.legs.filter(x => x !== l).map(Pool.who)); seen.set(l.base, (seen.get(l.base) || 0) + 2); let best = null, bv = -99;
  for (const p of ps) for (const x of p.legs.values()) { if (!set.inc[Pool.kind(x)] || used.has(Pool.who(x)) || x.base === l.base || Math.abs(x.p - l.p) > .1) continue; const v = x.score - .7 * (seen.get(x.base) || 0) - 3 * Math.abs(x.p - l.p); if (v > bv) { best = x; bv = v; } }
  if (best) { seen.set(best.base, (seen.get(best.base) || 0) + 1); keep.delete(k); o.legs = o.legs.map(x => x === l ? best : x); o.dk = null; }
}
// Tap a number: add it, change to it, or take it off
function tap(k) {
  const l = find(k); if (!l) return; let o = slip(); if (!o) { opts = [{ name: 'My parlay', legs: [], dk: null }]; cur = 0; o = opts[0]; } o.dk = null; const i = o.legs.findIndex(x => x.base === l.base);
  if (i >= 0 && o.legs[i].key === k) { o.legs.splice(i, 1); keep.delete(k); } else { if (i >= 0) { keep.delete(o.legs[i].key); o.legs[i] = l; } else o.legs.push(l); keep.add(k); }
  if (!o.legs.length) { opts.splice(cur, 1); cur = 0; if (!opts.length) opts = null; }
}

function drawGames() {
  const gs = [...week()].sort((a, b) => started(a) - started(b)), on = new Set(picked()), ok = new Set(ready().map(g => g.id));
  $('#games').innerHTML = gs.map(g => { const sp = g.q?.sp?.[0], row = (t, r, s) => `<span class="t">${logo(t)}<b>${esc(nm(t))}</b><i>${esc(s ?? r ?? '')}</i></span>`, fin = g.hs != null;
    return `<button class="gm" data-g="${esc(g.id)}" aria-pressed="${on.has(g.id)}" ${ok.has(g.id) ? '' : 'disabled'}>${row(g.a, g.ar, fin ? g.as : null)}${row(g.h, g.hr, fin ? g.hs : null)}<small>${fin ? 'Final' : started(g) ? esc(g.state !== 'pre' && g.note || 'Started') : `${esc(when(g.date))}<br>${sp == null ? 'No lines yet' : `${sp === 0 ? 'Even' : `${esc(sp < 0 ? g.h : g.a).replace(/^LA$/, 'LAR')} -${Math.abs(sp)}`}${g.q.ou ? `, total ${g.q.ou[0]}` : ''}`}`}</small></button>`; }).join('') || '<p>No games this week.</p>';
}
function controls() {
  const n = picked().length, P = [200, 300, 600, 1000, 2000], odds = t => Pool.chance(1 + t / 100, set.mode === 'one');
  $('#mode').innerHTML = [['one', 'Same game'], ['many', 'More games']].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${set.mode === k}">${t}</button>`).join('');
  $('#targets').innerHTML = P.map(t => `<button class="pay" data-t="${t}" aria-pressed="${t === set.target}"><b class="num">+${t}</b><small>hits ${`1 in ${Math.round(1 / odds(t))}`}</small></button>`).join('') + `<label class="own">Your own<input id="custom" inputmode="numeric" maxlength="5" placeholder="+450" value="${P.includes(set.target) ? '' : '+' + set.target}"></label>`;
  $('#styles').innerHTML = [['safer', 'Safer', 'More legs, easier numbers'], ['balanced', 'Balanced', 'Some of each'], ['long', 'Long shot', 'Few legs, hard numbers']].map(([k, t, s]) => `<button class="sty" data-s="${k}" aria-pressed="${k === set.style}"><b class="num">${t}</b><small>${s}</small></button>`).join('') + '<p class="sub">All three hit about as often at the same payout. To cut your risk, pick a smaller payout.</p>';
  $('#types').innerHTML = [['yds', 'Yards and catches'], ['td', 'Touchdowns'], ['game', 'Team bets']].map(([k, t]) => `<button data-y="${k}" aria-pressed="${!!set.inc[k]}">${t}</button>`).join('');
  $('#gen').disabled = working || !n; $('#gen').textContent = !n ? 'Pick a game first' : keep.size && slip() ? 'Build around the legs I kept' : 'Build my parlay';
  $('#custom').onchange = e => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); if (v >= 100 && v <= 20000) { set.target = v; write(); } controls(); if (opts) build(); };
}
const rung = (x, on) => `<button class="rung" data-k="${esc(x.key)}" aria-pressed="${on}" aria-label="${esc(label(x, G(x.game)))}, ${pct(x.p)} chance"><b>${esc(rungName(x))}</b><small>${pct(x.p)}</small></button>`;
function near(l) { const a = pool(l.game)?.by.get(l.base) || [l], i = a.findIndex(x => x.key === l.key), s = Math.max(0, Math.min(i - 2, a.length - 5)); return a.length < 2 ? '' : `<div class="rungs" role="group" aria-label="Pick a number">${a.slice(s, s + 5).map(x => rung(x, x.key === l.key)).join('')}</div>`; }
// This season, game by game, against the number you need
function chart(s, l) {
  const v = s.log.slice(-15); if (!v.length) return ''; const mx = Math.max(l.k * 1.15, ...v, 1), y = v.filter(x => x >= l.k).length;
  return `<figure class="log" role="img" aria-label="Oldest to latest: ${v.join(', ')}. Needs ${l.k}. Reached it in ${y} of ${v.length}."><div>${v.map(x => `<i class="${x >= l.k ? 'y' : ''}" style="height:${Math.max(3, 100 * Math.max(0, x) / mx).toFixed(0)}%"></i>`).join('')}<u style="bottom:${(100 * l.k / mx).toFixed(0)}%"></u></div><ol aria-hidden="true">${v.map(x => `<li class="${x >= l.k ? 'y' : ''}">${x}</li>`).join('')}</ol><figcaption aria-hidden="true"><span>This season, latest on the right</span><span><b></b>Needs ${l.k}</span></figcaption></figure>`;
}
// How this team bet would have gone in this season's games. ou uses both teams' games.
function past(l, g) {
  const t = T(l, g), gs = D.games.filter(x => x.hs != null && x.type === 2), one = (x, k) => x.h === k ? [x.hs, x.as] : [x.as, x.hs];
  if (l.type === 'ou') { const v = gs.filter(x => [x.h, x.a].some(k => k === g.h || k === g.a)).map(x => x.hs + x.as); return { log: v, ok: x => l.side ? x < l.line : x > l.line, say: `Games with these teams went ${l.side ? 'under' : 'over'} ${l.line}` }; }
  const v = gs.filter(x => x.h === t || x.a === t).map(x => { const [a, b] = one(x, t); return l.type === 'tt' ? a : a - b; }), n = nm(t);
  return l.type === 'tt' ? { log: v, ok: x => x > l.line, say: `The ${n} scored ${Math.ceil(l.line)}+` } : l.type === 'ml' || !l.line ? { log: v, ok: x => x > 0, say: `The ${n} won` } : { log: v, ok: x => x + l.line > 0, say: `The ${n} ${l.line < 0 ? `won by ${Math.floor(-l.line) + 1} or more` : `won, or lost by ${Math.ceil(l.line) - 1} or less,`}` };
}
// The stats behind one leg. Each line is [y for it, n against it, or blank, text].
function stats(l) {
  const g = G(l.game), c = calc[l.game], F = v => v > 0 ? 'y' : v < 0 ? 'n' : '', out = [];
  if (l.type !== 'p') {
    const { up, down } = reasons(l.type === 'tt' ? { ...l, type: 'ou', side: 0 } : l, g, c), h = past(l, g), n = h.log.length, hits = h.log.filter(h.ok).length, last = h.log.slice(-5), l5 = last.filter(h.ok).length, pts = x => `${x[0]} (${Math.abs(x[1]).toFixed(1)} points)`;
    if (n > 4) { out.push([F(hits / n >= l.p ? 1 : -1), `${h.say} in ${hits} of ${n} games this season (${pc(hits / n, 0)}).`]); if (l.type !== 'ou') out.push([F(l5 / 5 >= l.p ? 1 : -1), `Did it in ${l5} of the last 5.`]); }
    if (l.type === 'ou') out.push([F(l.f.proj), `Our stats say about ${c.statT.toFixed(0)} total points. DraftKings' main line is ${c.lt}.`]);
    else if (l.type === 'tt') { const w = l.w === 'h' ? 1 : -1; out.push([F(l.f.proj), `Our stats say about ${((c.statT + w * c.statM) / 2).toFixed(0)} points for the ${nm(T(l, g))}. DraftKings' lines work out to about ${((c.lt + w * c.lm) / 2).toFixed(0)}.`]); }
    else out.push([F(l.f.proj), `Our stats: ${by(c.statM, g)}. DraftKings: ${by(c.lm, g)}.${l.line ? ` This hits if the ${nm(T(l, g))} ${l.line < 0 ? `win by ${Math.floor(-l.line) + 1} or more` : `win or lose by ${Math.ceil(l.line) - 1} or less`}.` : ''}`]);
    if (l.type === 'tt') return out; if (up.length) out.push(['y', `Helps: ${listed(up.map(pts))}.`]); if (down.length) out.push(['n', `Hurts: ${listed(down.map(pts))}.`]); return out;
  }
  const p = pool(l.game)?.ps.get(l.a), s = p?.st[l.m]; if (!s) return out; const n = s.log.length, hit = a => a.filter(v => v >= l.k).length, last = s.log.slice(-5), avg = s.log.reduce((a, b) => a + b, 0) / (n || 1), w = Props.INFO[l.m][0], own = s.own ?? s.sum, o = Math.round((s.opp - 1) * 100), f1 = v => v.toFixed(v < 10 ? 1 : 0);
  if (n >= 5) { out.push([F(l.f.year), `${l.m === 'atd' ? (l.k > 1 ? `Scored ${l.k} or more` : 'Scored') : `Hit ${l.k}+`} in ${hit(s.log)} of ${n} games this season (${pc(hit(s.log) / n, 0)}).`], [F(l.f.last), `Did it in ${hit(last)} of the last 5.`]); } else if (n) out.push(['', `Only ${n} ${n === 1 ? 'game' : 'games'} to go on this season, so this one is more of a guess.`]);
  if (l.m !== 'atd') out.push([F(l.f.proj), `Averages ${f1(avg)}. Our stats project ${f1(own)}${s.line != null ? `, and DraftKings' main line is ${s.line}` : ''}.`]);
  if (s.opp != null) out.push([F(l.f.opp), `The ${nm(p.foe)} give up ${Math.abs(o) < 3 ? `about an average number of ${w} to ${who[p.pos]}` : `${Math.abs(o)}% ${o > 0 ? 'more' : 'fewer'} ${w} to ${who[p.pos]} than most teams`}.`]);
  const bits = [`DraftKings' lines point to about ${p.tt.toFixed(0)} points for the ${nm(p.team)}.`]; if (!g.indoor && g.wind >= 12 && /py|rcy|pc|rec|ptd|pr|rr/.test(l.m)) bits.push(`Wind near ${Math.round(g.wind)} mph, which can hurt passing.`); out.push(['', bits.join(' ')]);
  if (p.q) out.push(['n', 'Listed as questionable. Check the news first.']); if (s.far) out.push(['n', "Our projection is far from DraftKings' line. They may know about a change in this player's role, so check the news."]); return out;
}
const isEst = ls => ls.some((l, i) => l.est || ls.some((x, j) => j < i && x.game === l.game));
function drawSlip() {
  const o = $('#out'), z = slip(), stake = +($('#stake')?.value || 10), lost = note === 'none' ? `<p class="note" style="border:0;border-radius:8px;margin-bottom:10px">Nothing fits ${sg(set.target)} that way. Try another risk level, another payout, or more kinds of bets.</p>` : '';
  if (!z) { o.innerHTML = lost + `<div class="empty"><h3>Your parlay shows up here</h3><p>Tap Build my parlay to get three to pick from. You'll see the stats behind every leg, and you can change any of them. Or tap numbers in the list to build your own.</p></div>`; return; }
  const r = Pool.rate(z.legs), est = isEst(z.legs), d = z.dk ? Engine.dec(z.dk) : r.d, bad = !(r.p > 0), cap = used(), full = cap + stake > limit, multi = new Set(z.legs.map(l => l.game)).size > 1, two = z.legs.length > 1;
  const head = opts.length > 1 ? `<div class="opts">${opts.map((x, i) => { const q = Pool.rate(x.legs); return `<button data-opt="${i}" aria-pressed="${i === cur}"><b>${esc(x.name)}</b><small>${q.p > 0 ? `${sg(Engine.amer(q.d))}, ${x.legs.length} legs` : "can't hit"}</small></button>`; }).join('')}</div>` : '';
  const link = !two || bad || r.link > .94 && r.link < 1.08 ? '' : r.link >= 1.08 ? 'These legs help each other. When one hits, the others hit more often. DraftKings knows that too, so it pays a bit less than the legs would on their own.' : 'Some of these legs pull against each other. When one hits, another gets less likely. Try swapping one.';
  const sug = two || z.legs.length ? Pool.suggest([...new Set(z.legs.map(l => l.game))].map(pool).filter(Boolean), z.legs, set.inc) : [];
  o.innerHTML = lost + head + `<div class="tick"><div class="sum">${bad ? "<p style=\"grid-column:1/-1\"><b>These can't all happen together.</b><br>Take one off or change a number.</p>" : `<span class="num">${z.dk ? '<small>DraftKings</small>' : est ? '<small>our guess</small>' : ''}${sg(Engine.amer(d))}</span><p><b>${pct(r.p)} chance</b>, about ${one_in(r.p)}<br>$10 pays ${usd(10 * d)}</p>`}</div>${link ? `<p class="note">${link}</p>` : ''}` +
    z.legs.map(l => { const g = G(l.game), [a, b] = parts(l, g), t = teamOf(l, g), p = l.type === 'p' && pool(l.game)?.ps.get(l.a), s = p && p.st[l.m]; return `<article class="leg"><div class="lt">${logo(t || g.h, 1)}<div><h3>${esc(a)}</h3>${esc(b)}<br><span class="sub">${p ? `${esc(nm(p.team))} ${esc(p.pos)}` : ''}${multi ? `${p ? ', ' : ''}${esc(nm(g.a))} at ${esc(nm(g.h))}` : ''}</span></div><div class="lp"><b class="num">${pct(l.p)}</b><span class="sub">${ab(l)}</span></div></div>${near(l)}${s ? chart(s, l) : l.type === 'tt' ? chart(past(l, g), { k: Math.ceil(l.line) }) : ''}<ul class="why">${stats(l).map(([f, x]) => `<li class="${f}">${f ? `<span class="sr">${f === 'y' ? 'For: ' : 'Against: '}</span>` : ''}${esc(x)}</li>`).join('')}</ul><div class="acts"><button data-swap="${esc(l.key)}">Swap</button><button data-keep="${esc(l.key)}" aria-pressed="${keep.has(l.key)}">${keep.has(l.key) ? 'Kept' : 'Keep'}</button><button data-rm="${esc(l.key)}">Remove</button></div></article>`; }).join('') +
    (sug.length && !bad ? `<div class="more"><h3>Add another leg</h3><span class="sub">These fit with what you have.</span>${sug.map(x => { const [a, b] = parts(x.l, G(x.l.game)); return `<button class="add" data-k="${esc(x.l.key)}">${logo(teamOf(x.l, G(x.l.game)) || G(x.l.game).h)}<span><b>${esc(a)}</b>${esc(b)}</span><em>${sg(Engine.amer(x.z.d))}<br><small>${pct(x.z.p)} chance</small></em></button>`; }).join('')}</div>` : '') +
    (bad ? '' : `<div class="more"><h3>Get the real price</h3>${toDK(z.legs)}<p class="sub" style="margin:0 0 8px">${est ? `Our price is a guess. Type what DraftKings shows here.${multi ? '' : ' The app learns from it and guesses closer next time.'}` : 'Prices move. Type what DraftKings shows now if it changed.'}</p><div class="save"><label>DraftKings pays<input id="dk" inputmode="text" maxlength="7" placeholder="${sg(Engine.amer(r.d))}" value="${z.dk ? sg(z.dk) : ''}"></label><label>Practice stake, $<input id="stake" inputmode="decimal" value="${esc(stake)}"></label><button class="go" id="save" ${!two || full || !(stake > 0) ? 'disabled' : ''}>Save it</button></div><p class="msg">${z.dk ? esc(compare(d, r)) : ''}</p><p class="msg" id="smsg">${esc(note === 'none' ? '' : note || (!two ? 'Add one more leg to make it a parlay.' : full ? `That goes over your $${limit} weekly limit. You've used $${cap.toFixed(2)}. You can change it under My bets.` : ''))}</p></div>`) + `</div><p><button class="txt" id="more">Show me 3 more</button> &nbsp; <button class="txt" id="clear">Start over</button></p>`;
  $('#more').onclick = () => build(true); $('#clear').onclick = () => { opts = null; keep.clear(); seen.clear(); note = ''; controls(); drawSlip(); drawBrowse(); };
  if ($('#dk')) { $('#dk').onchange = e => { const v = parseInt(e.target.value.replace(/[^\d-]/g, ''), 10); z.dk = Math.abs(v) >= 100 && Math.abs(v) <= 200000 ? v : null; note = ''; teach(z); controls(); drawSlip(); keybox(); }; $('#stake').onchange = () => { note = ''; drawSlip(); }; $('#save').onclick = save; }
}
function teach(z) {
  if (z.legs.length < 2 || new Set(z.legs.map(l => l.game)).size > 1) return; const id = z.legs.map(l => l.key).sort().join(), x = Pool.rate(z.legs).raw; delete dk[id];
  if (z.dk) { const y = 1 / Engine.dec(z.dk), k = Math.log(y) / Math.log(x); if (k > .5 && k < 1.15) dk[id] = [+x.toFixed(4), +y.toFixed(4)]; } const ks = Object.keys(dk); for (const k of ks.slice(0, Math.max(0, ks.length - 40))) delete dk[k]; relearn(); write();
}
// DraftKings' page for the game, with every leg we have an id for already picked
const betOf = l => l.type === 'p' ? l.bet : l.main ? G(l.game).dk?.ids[l.type + l.side] : null;
function toDK(ls) {
  const ids = ls.map(betOf), gs = [...new Set(ls.map(l => l.game))].filter(i => G(i).dk), url = (ev, a) => `https://sportsbook.draftkings.com/event/${ev}${a.length ? `?outcomes=${a.map(encodeURIComponent).join('+')}` : ''}`; if (!gs.length) return ''; const go = (h, t) => `<a class="dkgo" href="${esc(h)}" target="_blank" rel="noopener">${esc(t)}</a>`, item = l => `<li>${esc(label(l, G(l.game)))}</li>`;
  if (ids.every(Boolean)) return go(url(G(gs[0]).dk.ev, ids), 'Open in DraftKings') + '<p class="sub">Your legs should already be in the slip. Count them before you trust the price. If any are missing, tap them in.</p>';
  if (gs.length > 1) return gs.map(i => go(url(G(i).dk.ev, []), `Open ${nm(G(i).a)} at ${nm(G(i).h)}`)).join('') + `<p class="sub" style="margin-bottom:4px">Tap these in on DraftKings:</p><ul class="todo">${ls.map(item).join('')}</ul>`;
  return go(url(G(gs[0]).dk.ev, []), 'Open this game in DraftKings') + `<p class="sub" style="margin-bottom:4px">Tap these in as a same game parlay:</p><ul class="todo">${ls.map(item).join('')}</ul>`;
}
const compare = (d, r) => { const x = d / r.d, f = sg(Engine.amer(1 / r.p)); return (x > 1.06 ? 'That pays more than we expected. Nice find.' : x > .94 ? "That's about what we expected." : 'That pays less than we expected. Swap a leg and see if the price gets better.') + ` With no cut for DraftKings, a ${pct(r.p)} chance would pay ${f}.`; };
const used = () => { const w = Date.now() - 7 * 864e5; return bets.filter(b => b.at > w).reduce((a, b) => a + (b.result === 'lost' || !b.result ? b.stake : 0), 0); };
function save() {
  const z = slip(), stake = +$('#stake').value, r = Pool.rate(z.legs); if (!(stake > 0) || used() + stake > limit || z.legs.length < 2) return drawSlip();
  bets.unshift({ id: Date.now(), at: Date.now(), stake, d: z.dk ? Engine.dec(z.dk) : r.d, est: !z.dk && isEst(z.legs), p: r.p, legs: z.legs.map(l => { const g = G(l.game); return { game: l.game, type: l.type, m: l.m, a: l.a, w: l.w, side: l.side, line: l.line, k: l.k, odds: l.odds, d: l.d, p: l.p, t: teamOf(l, g), txt: label(l, g), why: stats(l).map(x => x[1]).join(' '), vs: `${nm(g.a)} at ${nm(g.h)}`, wk: g.week, wt: g.type, yr: g.year }; }) });
  note = "Saved under My bets. It'll grade itself after the games."; write(); drawBets(); drawSlip(); note = '';
}

// Every number DraftKings offers for one game
function drawBrowse() {
  const b = $('#browse'), g = view && G(view), P = g && pool(view); if (!P) { b.innerHTML = ''; return; } const on = new Set(slip()?.legs.map(l => l.key)), base = [...P.by.values()], grp = a => a[0].type === 'p' ? Props.INFO[a[0].m][1] : 'Team bets', tabs = ['Touchdowns', 'Receiving', 'Rushing', 'Passing', 'Combos', 'Team bets'].filter(t => base.some(a => grp(a) === t)); if (!tabs.includes(tab)) tab = tabs[0];
  const rows = base.filter(a => grp(a) === tab), pos = [...b.querySelectorAll('.rungs')].map(x => x.scrollLeft), was = b.dataset.at; let html;
  if (tab === 'Team bets') { const names = { ml: 'Moneyline', sp: 'Spread', tt: 'Team points', ou: 'Total points' }; html = ['ml', 'sp', 'tt', 'ou'].flatMap(t => rows.filter(a => a[0].type === t)).map(a => { const l = a[0], t = teamOf(l, g); return `<div class="pl"><div class="who">${logo(t || g.h)}<div><b>${esc(t ? nm(t) : l.side ? 'Under' : 'Over')}</b> <span class="sub">${names[l.type]}</span></div></div><div class="rungs">${a.map(x => rung(x, on.has(x.key))).join('')}</div></div>`; }).join(''); }
  else html = rows.map(a => ({ a, l: a[0], p: P.ps.get(a[0].a) })).map(x => ({ ...x, s: x.p.st[x.l.m] })).sort((x, y) => x.l.m === y.l.m ? (y.s.mu ?? y.s.sum) - (x.s.mu ?? x.s.sum) : Object.keys(Props.INFO).indexOf(x.l.m) - Object.keys(Props.INFO).indexOf(y.l.m)).map(({ a, l, p, s }) => { const n = s.log.length, avg = s.log.reduce((x, y) => x + y, 0) / (n || 1);
    return `<div class="pl"><div class="who">${logo(p.team)}<div><b>${esc(p.name)}</b> <span class="sub">${esc(p.pos)}${p.q ? ', questionable' : ''}</span><br><span class="sub">${l.m === 'atd' ? `Scored in ${s.log.filter(v => v > 0).length} of ${n} games` : `${esc(Props.INFO[l.m][0])[0].toUpperCase() + esc(Props.INFO[l.m][0]).slice(1)}. Averages ${avg.toFixed(avg < 10 ? 1 : 0)}${s.line != null ? `, main line ${s.line}` : ''}`}</span></div></div><div class="rungs">${a.map(x => rung(x, on.has(x.key))).join('')}</div></div>`; }).join('');
  const ids = picked(); b.innerHTML = `<div class="hd"><h2>Pick your own numbers</h2>${ids.length > 1 ? `<select id="view" aria-label="Game">${ids.map(i => `<option value="${esc(i)}" ${i === view ? 'selected' : ''}>${esc(nm(G(i).a))} at ${esc(nm(G(i).h))}</option>`).join('')}</select>` : ''}</div><p class="sub" style="margin:0">Tap a number to add it. The percent is our chance the player gets there. ${real[view] ? `Prices are real, from ${esc(when(real[view].at))}.` : ''}</p><div class="chips tabs">${tabs.map(t => `<button data-tab="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}</div>${html || '<p>No numbers posted yet.</p>'}<details id="gw" ${openWhy ? 'open' : ''}><summary>What we looked at in this game</summary><div>${openWhy ? why(g, calc[view]) : ''}</div></details><details id="kb" ${openKey ? 'open' : ''}><summary>Get real DraftKings prices</summary><div id="keyin"></div></details>`;
  const at = view + tab; if (was === at) b.querySelectorAll('.rungs').forEach((x, i) => { x.scrollLeft = pos[i] || 0; }); else b.querySelectorAll('.rungs').forEach(x => { const q = x.querySelector('[aria-pressed=true]') || [...x.children].find(c => parseInt(c.querySelector('small').textContent, 10) < 75); if (q) x.scrollLeft = q.offsetLeft - x.offsetLeft - 60; }); b.dataset.at = at; keybox();
  $('#view') && ($('#view').onchange = e => { view = e.target.value; drawBrowse(); }); $('#gw').ontoggle = e => { openWhy = e.target.open; e.target.lastElementChild.innerHTML = openWhy ? why(G(view), calc[view]) : ''; }; $('#kb').ontoggle = e => { openKey = e.target.open; };
}
async function getPrices(ids) {
  if (pbusy || !okey) return; pbusy = true; pmsg = 'Getting prices…'; keybox(); let got = 0, none = 0;
  try {
    const ev = await Prices.events(okey), last = s => String(s).split(' ').pop();
    for (const id of ids) { const g = G(id); if (!g || started(g)) continue; const e = ev.find(x => last(x.home_team) === nm(g.h) && last(x.away_team) === nm(g.a) && Math.abs(Date.parse(x.commence_time) - Date.parse(g.date)) < 2 * 864e5); if (!e) { none++; continue; }
      const names = new Map(Object.entries(PROPS.players).filter(([, p]) => p[1] === g.h || p[1] === g.a).map(([a, p]) => [Live.key(p[0]), a])), r = Prices.read(await Prices.odds(okey, e.id), n => names.get(Live.key(n))); if (r.n) { real[id] = { at: Date.now(), px: r.px }; got++; } else none++; }
    pmsg = `Got real prices for ${got} ${got === 1 ? 'game' : 'games'}.${none ? ` DraftKings had none posted for ${none}.` : ''}`;
  } catch (e) { pmsg = `${e.message}${got ? ` We did get ${got} ${got === 1 ? 'game' : 'games'} first.` : ''}`; }
  const ok = new Set(D.games.filter(g => !started(g)).map(g => g.id)); for (const k in real) if (!ok.has(k)) delete real[k]; pbusy = false; write2(); draw();
}
function keybox() {
  const box = $('#keyin'), left = Prices.left; if (!box) return;
  box.innerHTML = (okey ? `<p>Your key is saved in this browser. A game costs up to ${Prices.COST} credits, and the free plan gives you 500 a month.</p><div class="chips"><button id="px1" ${pbusy ? 'disabled' : ''}>Get prices for this game</button><button id="rmkey">Remove key</button></div>` : `<p>Get a free key at <a href="https://the-odds-api.com" target="_blank" rel="noopener">the-odds-api.com</a> and paste it here. It stays in this browser and only goes to The Odds API. Same game prices still have to come from DraftKings, but the legs will be real.</p><div class="chips"><input id="okey" type="password" autocomplete="off" aria-label="Odds API key"><button id="setkey">Save key</button></div>`) + `<p class="msg">${esc(pmsg)}${left != null ? ` ${left} credits left this month.` : ''}</p>`;
  const n = Object.keys(dk).length; if (n) { box.insertAdjacentHTML('beforeend', `<p>Our same game guesses have learned from ${n} ${n === 1 ? 'price' : 'prices'} you typed. <button class="txt" id="forget">Forget them</button></p>`); $('#forget').onclick = () => { dk = {}; relearn(); write(); draw(); }; }
  $('#px1') && ($('#px1').onclick = () => getPrices([view])); $('#rmkey') && ($('#rmkey').onclick = () => { okey = ''; pmsg = ''; real = {}; write2(); draw(); });
  $('#setkey') && ($('#setkey').onclick = () => { const v = $('#okey').value.trim(); if (!/^[\w-]{16,64}$/.test(v)) { pmsg = "That doesn't look like a key."; return keybox(); } okey = v; pmsg = 'Saved. Now get the prices.'; write2(); keybox(); });
}
function why(g, c) {
  const s = c.sm, t = c.st, e = M.eff, out = (m, k) => m.list.filter(p => p.pos !== 'QB').slice(0, 5).map(p => `${p.n} (${p.pos}, ${p.s.toLowerCase()})`).join(', ') || 'no regulars listed';
  const st = v => v === 0 ? 'are out of the playoffs' : v === .5 ? 'have clinched a spot' : 'are still in the race', better = v => esc(nm(v > 0 ? g.h : g.a));
  const qb = k => { const p = D.inj.find(x => x.t === k && Live.key(x.n) === Live.key(M.qb[k])); return `${M.qb[k]} (${nm(k)}${p ? ', ' + p.s.toLowerCase() : ''})`; };
  const rows = [['Team strength', s.r_margin, `Scores so far, with recent games counting most and home field added: ${by(c.f.r_margin, g)}.`], ['Offense', s.off, `The ${better(c.f.off)} have been better per play.`], ['Defense', s.dfn, `The ${better(c.f.dfn)} have given up less per play.`],
    ['Scheme fit', s.scheme, `${nm(g.a)} pass on ${pc(e[g.a].pr, 0)} of plays and ${nm(g.h)} on ${pc(e[g.h].pr, 0)}. This checks each mix against the other defense.`],
    ['Quarterback', s.qb + s.bqb, `Regular starters: ${qb(g.a)} and ${qb(g.h)}.`], ['Injuries', s.inj_o + s.inj_d, `${nm(g.a)}: ${out(c.ma)}. ${nm(g.h)}: ${out(c.mh)}.`],
    ['Rest', s.rest, `${nm(g.a)} ${c.ra} days, ${nm(g.h)} ${c.rh} days.`], ['Stakes', s.stakes, `${nm(g.a)} ${st(c.sa)}. ${nm(g.h)} ${st(c.sh)}.`]];
  const wx = g.indoor ? 'Indoors, so weather is out of it.' : `${g.temp != null ? g.temp + '°' : 'Temperature unknown'}${g.sky && !/^\d+$/.test(g.sky) ? ', ' + g.sky.toLowerCase() : ''}. ${g.wind != null ? `Wind about ${Math.round(g.wind)} mph.` : "Wind didn't load, so it isn't counted."}`;
  const tot = [['Scoring', t.r_total + t.off_sum + t.dfn_sum, 'Both offenses against both defenses.'], ['Weather', t.wnd + t.cold, wx], ['Injuries, QB', t.inj_o_sum + t.inj_d_sum + t.qb_sum + t.bqb_sum, 'Same players as above.'], ['Play style', t.scheme_sum + t.pr_sum, 'How often both teams throw.'], ['Stakes, rivalry', t.dead + t.div, c.f.div ? 'Division game. These run a little lower.' : 'Not a division game.']];
  const bars = (r, l, h) => { const m = Math.max(3, ...r.map(x => Math.abs(x[1]))); return `<div class="ends"><span>${esc(l)}</span><span>${esc(h)}</span></div>` + r.map(([n, v, x]) => `<div class="f"><b>${n}</b><div class="ax"><i style="${v < 0 ? 'right' : 'left'}:50%;width:${(Math.abs(v) / m * 50).toFixed(1)}%"></i></div><span>${Math.abs(v).toFixed(1)} pts</span><p>${esc(x)}</p></div>`).join(''); };
  const past = D.games.filter(x => x.hs != null), form = k => past.filter(x => x.h === k || x.a === k).slice(-5).map(x => { const m = (x.hs - x.as) * (x.h === k ? 1 : -1); return m > 0 ? 'W' : m < 0 ? 'L' : 'T'; }).join(' ');
  const hh = (M.h2h[[g.h, g.a].sort().join('-')] || []).slice(-5).reverse().map(([d, h, x, y]) => { const a = h === g.h ? g.a : g.h; return `${d.slice(0, 4)}: ${x === y ? 'tie' : nm(x > y ? h : a)} ${Math.max(x, y)}-${Math.min(x, y)}`; }).join(', ');
  const n = (h, m, t) => `<div>${h}<b>${m == null ? '–' : esc(by(m, g))}</b>${t == null ? '' : t.toFixed(1) + ' total'}</div>`, o = g.open;
  return `<div class="nums">${n('Stats alone', c.statM, c.statT)}${n('DraftKings', c.lm, c.lt)}${n('What we use', c.lm == null ? null : c.lm + c.nm, c.lt == null ? null : c.lt + c.nt)}</div><h3>Who it helps</h3>${bars(rows, nm(g.a), nm(g.h))}<h3 style="margin-top:12px">Total points</h3>${bars(tot, 'Fewer', 'More')}<p class="sub">These bars build the "stats alone" number. We stay close to DraftKings because its number has been the better guess. Our small move only uses what DraftKings tends to miss, so it can go the other way from the stats.${o?.sp ? ` The line opened at ${esc(nm(g.h))} ${sg(o.sp[0])}${o.ou ? ` with a total of ${o.ou[0]}` : ''}.` : ''}</p><p>Last five: ${esc(nm(g.a))} ${form(g.a)}. ${esc(nm(g.h))} ${form(g.h)}.<br>${hh ? 'Recent meetings: ' + esc(hh) + '.' : 'No recent meetings.'}</p>`;
}
function reasons(l, g, c) {
  const s = c.sm, t = c.st, w = l.side ? -1 : 1, T = l.side ? g.a : g.h, O = l.side ? g.h : g.a;
  const all = l.type === 'ou'
    ? [['how both offenses and defenses have played', t.r_total + t.off_sum + t.dfn_sum], [g.indoor ? 'playing indoors' : `the weather${g.wind != null && g.wind >= 12 ? ` (wind near ${Math.round(g.wind)} mph)` : ''}`, t.wnd + t.cold], ['who is hurt', t.inj_o_sum + t.inj_d_sum + t.qb_sum + t.bqb_sum], ['how often these teams throw', t.scheme_sum + t.pr_sum], [c.f.div ? 'it being a division game' : 'what the game means to both teams', t.dead + t.div]]
    : [['how strong each team has been', s.r_margin], ['the offenses', s.off], ['the defenses', s.dfn], ['scheme fit', s.scheme], ['the quarterback situation', s.qb + s.bqb], ['injuries', s.inj_o + s.inj_d], ['rest', s.rest], ['what the game means', s.stakes]];
  const r = all.map(([n, v]) => [n, v * w]).filter(x => Math.abs(x[1]) >= .25).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  return { T, O, up: r.filter(x => x[1] > 0).slice(0, 2), down: r.filter(x => x[1] < 0).slice(0, 2) };
}
function drawBets() {
  const done = bets.filter(b => b.result === 'won' || b.result === 'lost'), won = done.filter(b => b.result === 'won').length, pr = bets.reduce((a, b) => a + (b.profit || 0), 0), exp = done.reduce((a, b) => a + b.p, 0);
  $('#bets').innerHTML = `<h2>${bets.length ? `Practice bets: ${pr === 0 ? 'even so far' : (pr > 0 ? 'up ' : 'down ') + usd(Math.abs(pr))}` : 'No bets saved yet'}</h2><p class="prose">${bets.length ? 'Compare your wins with what we expected. That tells you if the chances are right.' : "Build a parlay and save it. It grades itself after the games, so you can see how your picks do before real money is on them."}</p>
  <div class="kpi"><div><span class="num">${won} of ${done.length}</span>won so far</div><div><span class="num">${exp.toFixed(1)}</span>wins we expected</div><div><label for="limit">Weekly limit, $</label><br><input id="limit" inputmode="decimal" value="${esc(limit)}" style="width:100px"><br>${usd(used())} used in the last 7 days</div></div>
  ${undo ? '<p><button class="txt" id="undo">Undo delete</button></p>' : ''}` + bets.map(b => `<div class="bet"><div><span class="num">${b.est ? 'about ' : ''}${sg(Engine.amer(b.d))}</span> <span class="sub">${usd(b.stake)} stake, we said ${pct(b.p)}</span><ul>${b.legs.map(l => `<li>${l.t ? logo(l.t) : '<span></span>'}<span>${esc(l.txt)}${l.res === 1 ? ': <b>hit</b>' : l.res === 0 ? ': <b>missed</b>' : l.res === 'tie' ? (l.type === 'p' && l.got == null ? ': no stats found, dropped' : ': tied, dropped') : ''}${l.got != null ? ` with ${l.got}` : ''}<br><span class="sub">${esc(l.vs)}</span></span></li>`).join('')}</ul></div><div><span class="tag ${b.result === 'won' ? 'w' : ''}">${b.result === 'won' ? 'Won ' + usd(b.profit) : b.result === 'lost' ? 'Lost ' + usd(b.stake) : b.result === 'tie' ? 'Money back' : 'Waiting'}</span><br><button class="txt" data-del="${b.id}">Delete</button></div></div>`).join('');
  $('#limit').onchange = e => { const n = +e.target.value; if (n >= 0 && Number.isFinite(n)) { limit = n; write(); } drawBets(); drawSlip(); }; $('#undo') && ($('#undo').onclick = () => { bets.splice(undo.i, 0, undo.b); undo = null; write(); drawBets(); drawSlip(); });
}
function drawProof() {
  const a = M.acc, t = TEST, band = ['Under 20%', '20 to 40%', '40 to 60%', '60 to 80%', 'Over 80%'], N = Object.values(t.one).reduce((s, x) => s + x[2], 0), fx = Math.max(...M.fac.map(f => Math.abs(f.raw))), S = [['safer', 'Safer'], ['balanced', 'Balanced'], ['long', 'Long shot']], P = [200, 300, 600, 1000, 2000], roi = M.bt.map(b => b.roi);
  $('#proof').innerHTML = `<h2>How it does on finished games</h2><div class="prose"><p>I ran the app's own picker on ${t.games} finished games from this season. For each one it only used stats from before kickoff, plus DraftKings' lines. I did tune a few settings on these same games, so expect it to do a little worse from here.</p></div>
  <div class="pg"><div><h3>When it says a number hits, does it?</h3><div class="key"><span><i></i>We said</span><span><i class="y"></i>Really hit</span></div>${band.map((b, i) => `<div class="r"><b>${b}</b><i style="width:${t.one[i][0]}%"></i><span>${t.one[i][0].toFixed(0)}%</span><i class="y" style="width:${t.one[i][1]}%"></i><span>${t.one[i][1].toFixed(0)}%</span></div>`).join('')}<p>That covers ${N.toLocaleString()} player numbers, like 50+ yards. The chances held up at every level.</p></div>
  <div><h3>Same game parlays it built</h3><table><thead><tr><th>Really hit</th>${S.map(x => `<th>${x[1]}</th>`).join('')}<th>We said</th></tr></thead><tbody>${P.map(p => `<tr><td>+${p}</td>${S.map(([k]) => `<td>${t.sgp[`${k} +${p}`][1].toFixed(0)}%</td>`).join('')}<td>${(S.reduce((s, [k]) => s + t.sgp[`${k} +${p}`][0], 0) / 3).toFixed(0)}%</td></tr>`).join('')}<tr><td>Legs</td>${S.map(([k]) => `<td>${t.sgp[k][3]}</td>`).join('')}<td></td></tr></tbody></table><p>The payout sets your risk far more than the style does. Going from +1000 to +200 makes it hit about ${Math.round(S.reduce((s, [k]) => s + t.sgp[k + ' +200'][1], 0) / S.reduce((s, [k]) => s + t.sgp[k + ' +1000'][1], 0))} times as often. Each style has ${t.sgp['safer +200'][2]} test parlays at each payout, so a gap of a few points between styles is probably luck.</p></div></div>
  <div class="prose"><h3>What the checks are worth</h3><p>Each player leg gets up to four checks: the season, the last five, our projection and the matchup. When all four liked a number, we said ${t.agree[4][0]}% and it hit ${t.agree[4][1]}%. When none did, we said ${t.agree[0][0]}% and it hit ${t.agree[0][1]}%. That's almost no difference. The checks show you why a leg got picked, but our percent already counts most of what they say. Go by the percent first.</p>
  ${t.price ? `<h3>How close our prices are</h3><p>We checked our price math on ${t.price.n} real DraftKings same game parlays printed in game previews, using DraftKings' own price for each leg. Half of our guesses were within ${t.price.mid}%. So when DraftKings pays +500, about half the time we'd say something from +${t.price.eg[0]} to +${t.price.eg[1]}. In the app we have to guess each leg's price too, so expect to be off by more than that.</p>` : ''}
  <h3>What I can't tell you</h3><p>I can't say if these parlays make money, because I couldn't get DraftKings' old prices for these numbers. The prices here are guesses until you type the real one. An older version of this app that only bet on game lines lost between ${Math.abs(Math.max(...roi))}% and ${Math.abs(Math.min(...roi))}% per dollar on past seasons. So start with practice bets and see how yours do.</p>
  <p>It leaves out first touchdown, half and quarter bets, kickers, tackles, sacks, teasers and live betting. It also can't see play calls, or a player who's hurt but not listed.</p></div>
  <details><summary>What moves the score of a game</summary><div class="prose"><p>Each bar is points for a typical swing, from ${M.games_tested.toLocaleString()} games since 2013. The second bar is what's left after DraftKings' line, so it shows what the line already knows.</p><div class="key"><span><i></i>Moves the score</span><span><i class="y"></i>Left after the line</span></div>${M.fac.map(f => `<div class="r"><b>${esc(f.n)}</b><i style="width:${100 * Math.abs(f.raw) / fx}%"></i><span>${Math.abs(f.raw).toFixed(1)}</span><i class="y" style="width:${100 * Math.abs(f.aft) / fx}%"></i><span>${Math.abs(f.aft).toFixed(1)}</span></div>`).join('')}<p>On ${a.n.toLocaleString()} games, the betting line missed the final margin by ${a.line_m} points on average, and our stats alone missed by ${a.stats_m}. That's why the app starts from DraftKings' line and only moves it a little.</p></div></details>`;
}
const redo = () => { write(); controls(); if (opts) build(); };
document.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, act = document.activeElement, re = act?.dataset?.k ? `${act.closest('#browse') ? '#browse' : '#out'} [data-k="${CSS.escape(act.dataset.k)}"]` : null;
  if (d.v) { for (const v of ['build', 'bets', 'proof']) $('#' + v).hidden = v !== d.v; document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b)); scrollTo(0, 0); }
  else if (d.g) { if (set.mode === 'one') { if (one !== d.g) { one = d.g; opts = null; keep.clear(); } } else many.has(d.g) ? many.delete(d.g) : many.add(d.g); view = set.mode === 'one' ? one : many.has(d.g) ? d.g : [...many][0] ?? null; note = ''; const x = $('#games').scrollLeft; drawGames(); $('#games').scrollLeft = x; $(`#games [data-g="${CSS.escape(d.g)}"]`)?.focus({ preventScroll: true }); controls(); drawSlip(); drawBrowse(); }
  else if (d.mode) { if (set.mode === d.mode) return; set.mode = d.mode; opts = null; keep.clear(); note = ''; view = picked()[0] ?? null; write(); drawGames(); controls(); drawSlip(); drawBrowse(); }
  else if (b.id === 'gen') build();
  else if (d.t) { set.target = +d.t; redo(); } else if (d.s) { set.style = d.s; redo(); }
  else if (d.y) { if (set.inc[d.y] && Object.values(set.inc).filter(Boolean).length === 1) return; set.inc[d.y] = !set.inc[d.y]; redo(); }
  else if (d.tab) { tab = d.tab; drawBrowse(); $(`[data-tab="${tab}"]`)?.focus({ preventScroll: true }); }
  else if (d.del) { const i = bets.findIndex(x => x.id === +d.del); undo = { i, b: bets[i] }; bets.splice(i, 1); write(); drawBets(); drawSlip(); }
  else if (d.opt || d.k || d.swap || d.keep || d.rm) { note = ''; if (d.opt) cur = +d.opt; else if (d.k) tap(d.k); else if (d.swap) await swap(d.swap); else if (d.keep) keep.has(d.keep) ? keep.delete(d.keep) : keep.add(d.keep); else { const l = slip().legs.find(x => x.key === d.rm); if (l) { keep.add(l.key); tap(l.key); } } controls(); drawSlip(); drawBrowse(); if (re) $(re)?.focus({ preventScroll: true }); const z = slip(); if (z) { const r = Pool.rate(z.legs); $('#say').textContent = r.p > 0 ? `${sg(Engine.amer(r.d))}, ${pct(r.p)} chance` : "These can't all happen together."; } }
});
const go = n => { chosen += n; pst = ''; opts = null; one = many = view = null; keep.clear(); seen.clear(); pools = {}; note = ''; D.live ? load() : draw(); }; $('#prev').onclick = () => !busy && go(-1); $('#next').onclick = () => !busy && go(1);
relearn(); controls(); load();
}
