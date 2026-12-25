{
const $ = s => document.querySelector(s), M = MODEL, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NAME = { ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers', HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LA: 'Rams', LAC: 'Chargers', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants', NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans', WAS: 'Commanders' };
// Stadiums that can get wind, by home team
const SPOT = { BAL: [39.28, -76.62], BUF: [42.77, -78.79], CAR: [35.23, -80.85], CHI: [41.86, -87.62], CIN: [39.1, -84.52], CLE: [41.51, -81.7], DEN: [39.74, -105.02], GB: [44.5, -88.06], JAX: [30.32, -81.64], KC: [39.05, -94.48], MIA: [25.96, -80.24], NE: [42.09, -71.26], NYG: [40.81, -74.07], NYJ: [40.81, -74.07], PHI: [39.9, -75.17], PIT: [40.45, -80.02], SEA: [47.6, -122.33], SF: [37.4, -121.97], TB: [27.98, -82.5], TEN: [36.17, -86.77], WAS: [38.91, -76.86] };
const API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl', CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events', KEY = 'nfl-parlay-1';
const nm = t => NAME[t] || t, sg = n => n > 0 ? '+' + n : n === 0 ? 'even' : String(n), pc = (p, n = 1) => (100 * p).toFixed(n) + '%', usd = n => (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2), by = (m, g) => Math.abs(m) < .05 ? 'Even' : `${nm(m > 0 ? g.h : g.a)} by ${Math.abs(m).toFixed(1)}`;
let mem = null; const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem || {}; } catch { return mem || {}; } }, write = () => { mem = { set, bets, limit, px }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
const old = read(), set = Object.assign({ target: 600, types: { ml: true, sp: true, ou: true, p: true } }, old.set); set.types.p ??= true; let px = old.px || {}, bets = old.bets || [], limit = old.limit ?? 20, undo = null;
let D = null, chosen = null, calc = {}, off = new Set(), lock = new Map(), skip = new Set(), slip = null, open = new Set(), openP = new Set(), tab = {}, busy = false, pst = '', opts = null, cur = 0, round = 0, pmsg = '', pbusy = false, dry = false;

const base = () => M.sched.map(s => ({ id: s[0], type: s[1] === 'REG' ? 2 : 3, week: s[2], date: s[3] + 'T18:00Z', h: s[4], a: s[5], hs: s[6], as: s[7], neutral: !!s[8] }));
function merge(...boards) { const m = new Map(base().map(g => [g.id, g])); for (const b of boards) for (const g of b) m.set(g.id, { ...m.get(g.id), ...g }); return [...m.values()].sort((x, y) => Date.parse(x.date) - Date.parse(y.date)); }
async function get(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
const started = g => g.state !== 'pre' || g.dead || Date.parse(g.date) <= Date.now();
const same = (g, w) => g.type === w.type && g.week === w.week;

async function load() {
  if (busy) return; busy = true; $('#status').textContent = LINK ? 'Loading the saved odds…' : 'Getting the latest from ESPN…';
  try {
    if (LINK) throw 0; // a page opened from a Claude link can't reach ESPN, so use what's saved in it
    const [j, inj, st] = await Promise.all([get(API + '/scoreboard'), get(API + '/injuries').catch(() => null), get('https://site.api.espn.com/apis/v2/sports/football/nfl/standings').catch(() => null)]);
    const weeks = Live.weeks(j), first = Live.board(j), year = j.season?.year, type = j.season?.type, cur = Math.max(0, weeks.findIndex(w => w.type === type && w.week === j.week?.number));
    const from = Math.max(0, weeks.findIndex(w => w.type === SAVED.week.type && w.week === SAVED.week.week)), want = new Set();
    for (let i = from; i < cur; i++) want.add(i);
    if (chosen == null) chosen = first.some(g => !started(g)) ? cur : Math.min(cur + 1, weeks.length - 1);
    if (chosen !== cur) want.add(chosen);
    for (const b of bets) if (!b.result) for (const l of b.legs) { const i = weeks.findIndex(w => w.type === l.wt && w.week === l.wk); if (i >= 0 && i !== cur && l.yr === year) want.add(i); }
    const more = await Promise.all([...want].map(i => get(`${API}/scoreboard?dates=${year}&seasontype=${weeks[i].type}&week=${weeks[i].week}`).then(Live.board).catch(() => [])));
    D = { live: true, at: new Date(), weeks, year, games: merge(first, ...more), inj: inj ? Live.injuries(inj) : SAVED.inj, injOld: !inj, clinch: st ? Live.clinch(st) : SAVED.clinch, props: D?.live ? D.props : {} };
  } catch (e) {
    const weeks = SAVED.weeks; if (chosen == null) chosen = Math.max(0, weeks.findIndex(w => w.type === SAVED.week.type && w.week === SAVED.week.week));
    D = { live: false, at: new Date(SAVED.at), weeks, year: M.season, games: merge(SAVED.board), inj: SAVED.inj, clinch: SAVED.clinch, props: SAVED.props };
  }
  busy = false; settle(); draw(); wind(); loadProps(); boxes();
}
async function loadProps() {
  if (!D.live) return; const mine = D, gs = week().filter(g => !started(g) && g.q); if (!gs.length) return; pst = 'Loading player props…'; showStatus(); let bad = 0;
  await Promise.all(gs.map(async g => { const u = n => `${CORE}/${g.id}/competitions/${g.id}/odds/100/propBets?limit=1000&page=${n}`; try { const a = await get(u(1)), more = a.pageCount > 1 ? [await get(u(2))] : []; mine.props[g.id] = Live.props(a, ...more); } catch { bad++; } }));
  if (mine !== D) return; pst = bad ? `Player props didn't load for ${bad} ${bad === 1 ? 'game' : 'games'}. They may not be posted yet.` : ''; draw();
}
// Final stats for any pretend bet with a player prop in it
async function boxes() {
  if (!D.live) return; const need = new Set(); for (const b of bets) for (const l of b.legs) if (l.type === 'p' && l.res == null && G(l.game)?.hs != null) need.add(l.game); if (!need.size) return;
  D.box ??= {}; await Promise.all([...need].map(async id => { try { D.box[id] = Live.box(await get(`${API}/summary?event=${id}`)); } catch {} })); settle(); write(); drawBets(); if (slip) drawSlip();
}
async function wind() {
  const gs = week().filter(g => !started(g) && !g.indoor && !g.neutral && SPOT[g.h] && Date.parse(g.date) - Date.now() < 15 * 864e5 && g.wind == null); if (!gs.length || !D.live) return;
  try {
    const q = i => gs.map(g => SPOT[g.h][i]).join(','), r = [].concat(await get(`https://api.open-meteo.com/v1/forecast?latitude=${q(0)}&longitude=${q(1)}&hourly=wind_speed_10m&wind_speed_unit=mph&timeformat=unixtime&timezone=GMT&forecast_days=16`));
    gs.forEach((g, i) => { const h = r[i]?.hourly, k = h ? h.time.findIndex(t => t * 1000 > Date.parse(g.date)) : -1, v = k >= 0 ? h.wind_speed_10m[k] : null; if (Number.isFinite(v)) g.wind = v; });
    draw();
  } catch {}
}
const week = () => { const w = D.weeks[chosen]; return w ? D.games.filter(g => same(g, w) && NAME[g.h] && NAME[g.a]) : []; };

function settle() {
  const by = new Map(D.games.map(g => [g.id, g])); let ch = false;
  for (const b of bets) { if (b.result && b.legs.every(l => l.res != null)) continue; const was = b.result; let d = 1, left = 0, lost = false;
    for (const l of b.legs) { const g = by.get(l.game); if (g && g.hs != null && l.res == null) { if (l.type === 'p') { const x = D.box?.[l.game]; if (x) { const v = x[l.a]?.[l.m]; l.got = v ?? null; l.res = v == null || v === l.line ? 'tie' : (v > l.line) === !l.side ? 1 : 0; } } else l.res = Engine.grade(l, g.hs, g.as) ?? 'tie'; } if (l.res == null) left++; else if (l.res === 0) lost = true; else if (l.res === 1) d *= l.d; }
    if (lost) { b.result = 'lost'; b.profit = -b.stake; ch ||= !was; } else if (!left) { b.result = d === 1 ? 'tie' : 'won'; b.profit = b.stake * (d - 1); ch = true; } }
  if (ch) write();
}
const label = (l, g) => l.type === 'p' ? (l.m === 'atd' ? `${l.name} to score a touchdown` : `${l.name} ${l.side ? 'under' : 'over'} ${l.line} ${Props.INFO[l.m][0]}`) : l.type === 'ml' ? `${nm(l.side ? g.a : g.h)} to win` : l.type === 'sp' ? `${nm(l.side ? g.a : g.h)} ${l.line === 0 ? 'even' : sg(l.line)}` : `${l.side ? 'Under' : 'Over'} ${l.line}`;
const when = d => new Date(d).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function showStatus() {
  if (LINK) { const t = D.at.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); $('#status').className = 'old'; $('#status').textContent = `Odds saved ${t}. This link can't update itself, so check prices in DraftKings. The downloaded file gets live odds.`; return; }
  const s = $('#status'), t = D.at.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); s.className = D.live ? '' : 'old';
  s.innerHTML = (D.live ? `Live from ESPN at ${esc(t)}. ${D.injOld ? "Injuries didn't load, so those are older. " : ''}${D.year !== M.season ? 'The team stats are from last season and need an update. ' : ''}` : `Couldn't reach ESPN. These odds are from ${esc(t)}, so they're old. Tap Refresh to try again. `) + (pst ? esc(pst) + ' ' : '') + '<button id="again">Refresh</button>';
  $('#again').onclick = load;
}
function draw() {
  showStatus(); $('#made').textContent = 'Team stats last updated ' + new Date(M.made).toLocaleDateString([], { month: 'long', day: 'numeric' }) + '.';
  const st = Facts.ratings(M, D.games); calc = {}; const gs = week();
  for (const g of gs) { const c = Facts.game(M, st, g, D); c.legs = g.q && !started(g) ? Engine.legs(g.id, g.q, c.nm, c.nt) : []; c.props = !started(g) ? Props.list(PROPS, linesFor(g), g, c, D.inj, px) : []; c.all = [...c.legs, ...c.props.flatMap(o => o.legs.filter(l => l.odds).map(l => Object.assign(l, { o })))]; calc[g.id] = c; }
  for (const [k, l] of lock) { const n = calc[l.game]?.all.find(x => x.key === k); n ? lock.set(k, n) : lock.delete(k); }
  $('#wk').textContent = D.weeks[chosen]?.label || 'This week'; $('#prev').disabled = chosen <= 0; $('#next').disabled = chosen >= D.weeks.length - 1;
  make(); drawBets(); drawProof();
}
// Free lines from ESPN, replaced by real DraftKings lines and prices where we have them
function linesFor(g) { const m = new Map((D.props?.[g.id] || []).map(x => [x.m + x.a, x])); for (const x of real[g.id]?.rows || []) m.set(x.m + x.a, x); return [...m.values()]; }
const KEY2 = 'nfl-parlay-odds', saved2 = (() => { try { return JSON.parse(localStorage.getItem(KEY2)) || {}; } catch { return {}; } })(); let okey = saved2.key || '', real = saved2.real || {};
const write2 = () => { try { localStorage.setItem(KEY2, JSON.stringify({ key: okey, real })); } catch {} };
async function getPrices(ids) {
  if (pbusy || !okey) return; pbusy = true; pmsg = 'Getting prices…'; keybox(); drawGames(); let got = 0, none = 0;
  try {
    const ev = await Prices.events(okey), last = s => String(s).split(' ').pop();
    for (const id of ids) { const g = G(id); if (!g || started(g)) continue; const e = ev.find(x => last(x.home_team) === nm(g.h) && last(x.away_team) === nm(g.a) && Math.abs(Date.parse(x.commence_time) - Date.parse(g.date)) < 2 * 864e5); if (!e) { none++; continue; }
      const who = new Map(Object.entries(PROPS.players).filter(([, p]) => p[1] === g.h || p[1] === g.a).map(([a, p]) => [Live.key(p[0]), a])), r = Prices.read(await Prices.odds(okey, e.id), n => who.get(Live.key(n)));
      if (r.rows.length) { real[id] = { at: Date.now(), ...r }; got++; } else none++; }
    pmsg = `Got real prices for ${got} ${got === 1 ? 'game' : 'games'}.${none ? ` DraftKings had none posted for ${none}.` : ''}`;
  } catch (e) { pmsg = `${e.message}${got ? ` We did get ${got} ${got === 1 ? 'game' : 'games'} first.` : ''}`; }
  const ok = new Set(D.games.filter(g => !started(g)).map(g => g.id)); for (const k in real) if (!ok.has(k)) delete real[k]; pbusy = false; write2(); draw();
}
function keybox() {
  if (LINK) { $('#keybox').hidden = true; return; }
  const n = week().filter(g => !started(g) && !off.has(g.id) && g.q), left = Prices.left;
  $('#keyin').innerHTML = (okey ? `<p>Your key is saved in this browser. Each game costs up to ${Prices.COST} credits, and the free plan gives you 500 a month. Prices stay put until you get them again.</p><div class="chips"><button id="allpx" ${pbusy || !n.length ? 'disabled' : ''}>Get prices for ${n.length} ${n.length === 1 ? 'game' : 'games'} (up to ${n.length * Prices.COST} credits)</button><button id="rmkey">Remove key</button></div>` : `<p>Get a free key at <a href="https://the-odds-api.com" target="_blank" rel="noopener">the-odds-api.com</a>, then paste it here. It stays in this browser and only goes to The Odds API.</p><div class="chips"><input id="okey" type="password" autocomplete="off" aria-label="Odds API key"><button id="setkey">Save key</button></div>`) + `<p class="msg">${esc(pmsg)}${left != null ? ` ${left} credits left this month.` : ''}</p>`;
  $('#allpx') && ($('#allpx').onclick = () => getPrices(n.map(g => g.id))); $('#rmkey') && ($('#rmkey').onclick = () => { okey = ''; pmsg = ''; write2(); draw(); });
  $('#setkey') && ($('#setkey').onclick = () => { const v = $('#okey').value.trim(); if (!/^[\w-]{16,64}$/.test(v)) { pmsg = "That doesn't look like a key."; return keybox(); } okey = v; pmsg = 'Saved. Now get prices for the games you want.'; write2(); draw(); });
}
// Different ways to reach the same payout, best value first
const STYLES = [
  ['Best value', 'This is the best one we found.', {}],
  ['Fewest legs', 'As few legs as we can, so less has to go right.', { max: 2 }],
  ['Likely legs', 'Every leg is more likely to hit than miss.', { f: l => l.p >= .55 }],
  ['Player props', 'Only player props.', { f: l => l.type === 'p' }],
  ['Mix', 'Game lines with at least one player prop.', { mix: true }],
  ['Underdogs', 'At least one team that is supposed to lose.', { dog: true }]];
function generate(groups, locked) {
  const seen = new Map(), out = [], ids = new Set(), pen = l => .012 * (seen.get(l.key) || 0), T = set.target, isDog = l => l.type === 'ml' && l.odds > 0;
  const add = (name, note, z) => { if (!z || z.legs.length < 2) return; const id = z.legs.map(l => l.key).sort().join(); if (ids.has(id)) return; ids.add(id); z.legs.sort((a, b) => Date.parse(G(a.game).date) - Date.parse(G(b.game).date)); for (const l of z.legs) seen.set(l.key, (seen.get(l.key) || 0) + 1); out.push({ sid: name, name, note, ...z }); };
  let r = 0; for (; r <= round; r++) { if (r === round) out.length = 0;
    for (const [name, note, o] of STYLES) {
      if (o.f && locked.some(l => !o.f(l))) continue; const gs = o.f ? groups.map(g => g.filter(o.f)) : groups;
      if (o.mix || o.dog) { // try the best few starting legs and let the builder fill in the rest
        const want = o.dog ? isDog : l => l.type === 'p'; if (locked.some(want)) continue; let best = null, bv = -9;
        for (const l of gs.flat().filter(l => want(l) && !locked.some(k => k.game === l.game)).sort((a, b) => b.p * b.d - pen(b) - (a.p * a.d - pen(a))).slice(0, 6)) { const z = Engine.build(o.mix ? gs.map(g => g.filter(x => x.type !== 'p')) : gs, { target: T, locked: [...locked, l], pen }), v = z ? z.ev - z.legs.reduce((s, x) => s + pen(x), 0) : -9; if (z && z.legs.length > 1 && v > bv) { best = z; bv = v; } }
        add(name, note, best);
      } else add(name, note, Engine.build(gs, { target: T, locked, pen, maxLegs: o.max ? Math.max(o.max, locked.length) : 10 }));
    } }
  out.sort((a, b) => b.ev - a.ev); // best value first, and only call it that when it's true
  const main = out.find(x => x.sid === 'Best value'); if (main && out[0] !== main && out[0].ev > main.ev + 1e-9) { main.name = 'On target'; main.note = 'Aims right at the payout you picked.'; } else if (main && round) { main.name = 'Best of this batch'; main.note = 'This is the best one in this batch.'; }
  return out;
}
function make() {
  const locked = [...lock.values()];
  const groups = week().filter(g => !off.has(g.id) && calc[g.id].all.length).map(g => calc[g.id].all.filter(l => set.types[l.type] && !skip.has(l.key)));
  dry = false; if (opts) { const was = opts[cur]?.sid; opts = generate(groups, locked); if (!opts.length && round) { dry = true; round = 0; opts = generate(groups, locked); } const i = opts.findIndex(x => x.sid === was); cur = i >= 0 ? i : Math.min(cur, Math.max(0, opts.length - 1)); } slip = opts?.[cur] || null; $('#gen').textContent = opts?.length ? 'Generate more' : 'Generate parlays'; keybox(); drawGames(); drawSlip();
}
const G = id => D.games.find(g => g.id === id);

function drawGames() {
  const inSlip = new Set(slip?.legs.map(l => l.key));
  $('#games').innerHTML = week().map(g => { const c = calc[g.id], L = k => c.legs.find(l => l.key === g.id + k), dead = !c.legs.length;
    const b = (k, top) => { const l = L(k); return l ? `<button data-k="${esc(l.key)}" class="${lock.has(l.key) ? 'lock' : inSlip.has(l.key) ? 'pick' : ''}" aria-pressed="${lock.has(l.key)}" aria-label="${esc(label(l, g))} at ${sg(l.odds)}"><b>${top(l)}</b>${sg(l.odds)}</button>` : '<em>–</em>'; };
    const row = (t, i) => `<span>${esc(nm(t))}</span>${b('sp' + i, l => sg(l.line))}${b('ml' + i, () => 'Win')}${b('ou' + (i ? 0 : 1), l => (i ? 'Over ' : 'Under ') + l.line)}`;
    return `<article class="g ${off.has(g.id) || dead ? 'off' : ''}"><div class="gh"><input type="checkbox" id="c${esc(g.id)}" data-g="${esc(g.id)}" ${off.has(g.id) || dead ? '' : 'checked'} ${dead ? 'disabled' : ''}><label for="c${esc(g.id)}"><span class="team">${esc(nm(g.a))} at ${esc(nm(g.h))}</span><small>${g.hs != null ? `Final ${g.as}-${g.hs}` : started(g) ? esc(g.note || 'Started') : esc(when(g.date))}${g.ar ? ` · ${esc(g.ar)} vs ${esc(g.hr)}` : ''}</small></label></div>` +
      (dead ? (started(g) ? '' : '<p class="sub">No odds posted yet.</p>') : `<div class="px"><i></i><i>Spread</i><i>Moneyline</i><i>Total</i>${row(g.a, 1)}${row(g.h, 0)}</div><details class="why" data-w="${esc(g.id)}" ${open.has(g.id) ? 'open' : ''}><summary>What we looked at</summary>${open.has(g.id) ? why(g, c) : ''}</details>${c.props.length ? `<details class="why" data-p="${esc(g.id)}" ${openP.has(g.id) ? 'open' : ''}><summary>Player props (${c.props.length})</summary>${openP.has(g.id) ? panel(g, c, inSlip) : ''}</details>` : ''}`) + '</article>'; }).join('') || '<p>No games this week.</p>';
}
function panel(g, c, inSlip = new Set(slip?.legs.map(l => l.key))) {
  const tabs = [...new Set(c.props.map(o => o.grp))], on = tabs.includes(tab[g.id]) ? tab[g.id] : tabs[0];
  const btn = l => { const td = l.m === 'atd', t = td ? 'To score' : `${l.side ? 'Under' : 'Over'} ${l.line}`; return l.odds ? `<button data-k="${esc(l.key)}" class="${lock.has(l.key) ? 'lock' : inSlip.has(l.key) ? 'pick' : ''}" aria-pressed="${lock.has(l.key)}" aria-label="${esc(label(l, g))}"><b>${t}</b>${l.est ? 'about ' : ''}${sg(l.odds)}</button>` : `<button data-need="${esc(l.key)}" aria-label="Add a price for ${esc(label(l, g))}"><b>${t}</b>add price</button>`; };
  const inp = l => `<label>${l.m === 'atd' ? 'DraftKings price' : l.side ? 'Under price' : 'Over price'}<input data-px="${esc(l.key)}" id="x${esc(l.key)}" inputmode="text" maxlength="6" placeholder="${l.est ? '-115?' : '-110'}" value="${px[l.key] ? sg(px[l.key]) : ''}"></label>`;
  return `<div class="chips tabs">${tabs.map(t => `<button data-tab="${esc(t)}" data-tg="${esc(g.id)}" aria-pressed="${t === on}">${esc(t)}</button>`).join('')}</div>${real[g.id] ? `<p class="sub">Real DraftKings prices from ${esc(new Date(real[g.id].at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}. They move, so check before you bet.${real[g.id].miss ? ` ${real[g.id].miss} ${real[g.id].miss === 1 ? 'player' : 'players'} had prices but no stats from us, so they're not here.` : ''}</p>` : `<p class="sub">Lines come from DraftKings, but the free feed leaves out prices. ${okey ? 'Get the real ones here, or type them in.' : LINK ? 'Type the real price from the DraftKings app to get a real answer.' : 'Type the real price from the DraftKings app, or add a free key above to fill them in.'}</p>`}${okey ? `<div class="chips"><button data-gpx="${esc(g.id)}" ${pbusy ? 'disabled' : ''}>${real[g.id] ? 'Update' : 'Get'} real prices (up to ${Prices.COST} credits)</button></div>` : ''}` +
    c.props.filter(o => o.grp === on).map(o => `<div class="pp"><div class="who"><b>${esc(o.name)}</b> <span class="sub">${esc(nm(o.team))} ${esc(o.pos)}, ${esc(o.what)}</span></div><div class="sides">${o.legs.map(btn).join('')}</div><div class="prices">${o.legs.map(inp).join('')}</div>${ex(headProp(o), explainProp(o, null, g))}</div>`).join('');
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
  return `<div class="nums">${n('Stats alone', c.statM, c.statT)}${n('DraftKings', c.lm, c.lt)}${n('What we use', c.lm == null ? null : c.lm + c.nm, c.lt == null ? null : c.lt + c.nt)}</div><h3>Who it helps</h3>${bars(rows, nm(g.a), nm(g.h))}<h3 style="margin-top:12px">Total points</h3>${bars(tot, 'Fewer', 'More')}<p class="sub">These bars build the "stats alone" number. We stay close to DraftKings because its number has been the better guess. Our small move only uses what DraftKings tends to miss, so it can go the other way from the stats.${o?.sp ? ` The line opened at ${esc(nm(g.h))} ${sg(o.sp[0])}${o.ou ? ` with a total of ${o.ou[0]}` : ''}.` : ''}</p><p>Last five: ${esc(nm(g.a))} ${form(g.a)}. ${esc(nm(g.h))} ${form(g.h)}.<br>${hh ? 'Recent meetings: ' + esc(hh) + '.' : 'No recent meetings.'}</p><h3>Every bet in this game, explained</h3>${c.legs.map(l => `<div class="one"><b>${esc(label(l, g))} at ${sg(l.odds)}</b>${ex(head(l), explain(l, g))}</div>`).join('')}`;
}
const used = () => { const w = Date.now() - 7 * 864e5; return bets.filter(b => b.at > w).reduce((a, b) => a + (b.result === 'lost' ? b.stake : b.result ? 0 : b.stake), 0); };
// Plain reasons for one bet. Points come from the same bars shown under each game.
const short = (l, g) => l.type === 'ou' ? `${nm(g.a)}/${nm(g.h)} ${label(l, g).toLowerCase()}` : label(l, g);
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
function reasons(l, g, c) {
  const s = c.sm, t = c.st, w = l.side ? -1 : 1, T = l.side ? g.a : g.h, O = l.side ? g.h : g.a;
  const all = l.type === 'ou'
    ? [['how both offenses and defenses have played', t.r_total + t.off_sum + t.dfn_sum], [g.indoor ? 'playing indoors' : `the weather${g.wind != null && g.wind >= 12 ? ` (wind near ${Math.round(g.wind)} mph)` : ''}`, t.wnd + t.cold], ['who is hurt', t.inj_o_sum + t.inj_d_sum + t.qb_sum + t.bqb_sum], ['how often these teams throw', t.scheme_sum + t.pr_sum], [c.f.div ? 'it being a division game' : 'what the game means to both teams', t.dead + t.div]]
    : [['how strong each team has been', s.r_margin], ['the offenses', s.off], ['the defenses', s.dfn], ['scheme fit', s.scheme], ['the quarterback situation', s.qb + s.bqb], ['injuries', s.inj_o + s.inj_d], ['rest', s.rest], ['what the game means', s.stakes]];
  const r = all.map(([n, v]) => [n, v * w]).filter(x => Math.abs(x[1]) >= .25).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  return { T, O, up: r.filter(x => x[1] > 0).slice(0, 2), down: r.filter(x => x[1] < 0).slice(0, 2) };
}
// When our nudge goes the other way from the stats, say what caused it. [more than usual, less than usual]
const CAUSE = { inj_d_sum: ['more hurt defenders than usual', 'fewer hurt defenders than usual'], bqb_sum: ['a backup quarterback', 'both regular quarterbacks playing'], wnd: ['the wind', 'very little wind'], cold: ['the cold', 'mild weather'], div: ['it being a division game', 'it not being a division game'], scheme_sum: ['how the play styles match up', 'how the play styles match up'], r_diff: ['team strength', 'team strength'], off: ['the offenses', 'the offenses'], scheme: ['scheme fit', 'scheme fit'], inj_o: ['injuries on offense', 'injuries on offense'], inj_d: ['injuries on defense', 'injuries on defense'], qb: ['the quarterback situation', 'the quarterback situation'], bqb: ['the quarterback situation', 'the quarterback situation'], rest: ['rest', 'rest'], stakes: ['what the game means', 'what the game means'] };
function nudgeWhy(l, c) {
  if (l.p <= l.mkt + .002) return ''; const w = l.type === 'ou' ? M.w_t : M.w_m, dir = l.side ? -1 : 1, v = Engine.nudge(w, c.f); let best = -1; v.forEach((x, i) => { if (CAUSE[w.names[i]] && x * dir > .01 && (best < 0 || x * dir > v[best] * dir)) best = i; });
  if (best < 0) return ''; const n = w.names[best]; return ` We still nudge this way a little, mostly because of ${CAUSE[n][(c.f[n] ?? w.mu[best]) >= w.mu[best] ? 0 : 1]}, which the line has tended to miss.`;
}
const head = l => { const g = l.p - 1 / l.d; return l.est ? 'Check the price first.' : g < -.005 ? 'Pays too little for the risk.' : g < .005 ? 'About break-even.' : 'Pays enough, if our number is right.'; };
const headProp = o => { const [a, b] = o.legs; return o.m === 'atd' ? `${pc(a.p, 0)} chance to score.` : Math.abs(a.p - .5) < .002 ? 'No lean.' : `Slight lean ${b.p > a.p ? 'under' : 'over'}, ${pc(Math.max(a.p, b.p))}.`; };
const ex = (h, a) => `<p class="ex"><b>${esc(h)}</b> ${a.map(esc).join(' ')}</p>`;
const pts = x => `${x[0]} (${Math.abs(x[1]).toFixed(1)} points)`;
const worth = p => sg(Engine.amer(1 / Math.min(.97, p)));
// side: null explains the whole prop, otherwise the picked side
function explainProp(o, l, g) {
  const out = [], n = o.log.length, avg = o.log.reduce((a, b) => a + b, 0) / (n || 1), hit = a => a.filter(v => v > o.line).length, last = o.log.slice(-5), td = o.m === 'atd', pct = Math.round((o.opp - 1) * 100), who = { QB: 'quarterbacks', RB: 'running backs', WR: 'receivers', TE: 'tight ends' }[o.pos], c = calc[g.id];
  if (n) out.push(td ? `Scored in ${hit(o.log)} of ${n} games this season and ${hit(last)} of the last ${last.length}.` : `Averages ${avg.toFixed(1)} a game this season. Went over ${o.line} in ${hit(o.log)} of ${n} games and ${hit(last)} of the last ${last.length}.`);
  out.push(`The ${nm(o.foe)} give up ${Math.abs(pct) < 4 ? `about an average number of ${o.what} to ${who}` : `${Math.abs(pct)}% ${pct > 0 ? 'more' : 'fewer'} ${o.what} to ${who} than most teams`}.${c.lt ? ` DraftKings expects about ${((c.lt + (c.lm ?? 0) * (o.team === g.h ? 1 : -1)) / 2).toFixed(0)} points from the ${nm(o.team)}.` : ''}`);
  if (o.q) out.push('Listed as questionable, so check before you bet.');
  if (!td) out.push(`We project ${o.mu.toFixed(o.mu < 10 ? 1 : 0)}.${o.far ? " That's far from the line, which usually means DraftKings knows something our numbers don't, like a smaller or bigger role. Look up the news first." : ''}`);
  if (l) { const need = 1 / l.d; out.push(l.est ? `The feed leaves out the price, so this uses ${Props.GUESS}, which is common. That needs ${pc(need)}, and we say ${pc(l.p)}. Check the real price first.` : `At ${sg(l.odds)} it has to hit ${pc(need)} of the time, and we say ${pc(l.p)}. ${l.p < need - .005 ? 'So it pays too little for the risk.' : l.p < need + .005 ? "So it's about break-even." : 'So it pays enough, if our number is right.'}`); return out; }
  const [a, b] = o.legs;
  if (td) out.push(`${a.odds ? `Our stats alone say ${pc(o.raw, 0)}, but we can't prove they beat DraftKings, so we stay close to its price and say ${pc(a.p, 0)}. It's` : `We give it a ${pc(a.p, 0)} chance, so it's`} only worth taking at ${worth(a.p)} or better.${a.odds ? ` ${a.live ? 'DraftKings has' : 'You typed'} ${sg(a.odds)}, which needs ${pc(1 / a.d, 0)}.` : ''}`);
  else if (Math.abs(a.p - .5) < .002) out.push("That gap isn't strong enough to pick a side. Only take it at +100 or better.");
  else { const f = a.p >= b.p ? a : b; out.push(`${f.side && o.mu > o.line ? 'A few big games pull that number up, so we' : 'We'} lean ${f.side ? 'under' : 'over'} at ${pc(f.p)}. That's worth taking at ${worth(f.p)} or better.`); }
  return out;
}
function explain(l, g) {
  if (l.type === 'p') return explainProp(l.o, l, g);
  const c = calc[g.id], out = [], need = 1 / l.d, gap = l.p - need, { T, O, up, down } = reasons(l, g, c);
  if (l.type === 'ou') out.push(`Stats alone say about ${c.statT.toFixed(0)} total points, and the line is ${l.line}. That ${(c.statT > l.line) === !l.side ? 'agrees with' : 'goes against'} the ${l.side ? 'under' : 'over'}.${(c.statT > l.line) === !l.side ? '' : nudgeWhy(l, c)}`);
  else { const m = c.statM * (l.side ? -1 : 1), say = Math.abs(m) < .5 ? 'Stats alone call this about even' : `Stats alone have the ${nm(m > 0 ? T : O)} by ${Math.abs(m).toFixed(1)}`;
    out.push(l.type === 'ml' ? `${say}, and this bet only needs the ${nm(T)} to win.` : `${say}. This bet needs the ${nm(T)} to ${l.line < 0 ? `win by more than ${-l.line}` : l.line > 0 ? `win, or lose by less than ${l.line}` : 'win'}, so the stats ${m + l.line > 0 ? 'agree' : "don't agree"}.${m + l.line > 0 ? '' : nudgeWhy(l, c)}`); }
  const side = l.type === 'ou' ? (l.side ? 'fewer points' : 'more points') : `the ${nm(T)}`;
  if (up.length) out.push(`Helping ${side}: ${listed(up.map(pts))}.`);
  if (down.length) out.push(`Hurting: ${listed(down.map(pts))}.`);
  out.push(verdict(l, need, gap)); return out;
}
const verdict = (l, need, gap) => `At ${sg(l.odds)} it has to hit ${pc(need)} of the time. DraftKings' own number is ${pc(l.mkt)} once you take out its cut, and we say ${pc(l.p)}. ${gap < -.005 ? "So it pays too little for the risk, even if you like the pick." : gap < .005 ? "So it's about break-even." : "So it pays enough, if our number is right."}`;
const together = z => `${z.legs.some(l => lock.has(l.key)) ? `Why these ${z.legs.length}: we kept what you locked, then found the set near ${sg(set.target)} that gets you the most back on average.` : `Why these ${z.legs.length}: ${z.name === 'Best value' ? `out of every set near ${sg(set.target)}, this one gets you the most back on average.` : `this is the best set we found near ${sg(set.target)} for "${z.name.toLowerCase()}".`}`} On average, each $1 on these legs gets back ${listed(z.legs.map(l => usd(l.p * l.d)))}. Multiply those and the whole parlay gets back ${usd(z.p * z.d)} for each $1. Every leg comes from a different game, so one result doesn't change another.`;
function drawSlip(note) {
  const o = $('#out'), stake = +($('#stake')?.value || 5);
  if (!opts) { o.innerHTML = `<p class="ex">${lock.size ? `You locked ${lock.size} ${lock.size === 1 ? 'pick' : 'picks'}: ${esc(listed([...lock.values()].map(l => short(l, G(l.game)))))}. We'll build around ${lock.size === 1 ? 'it' : 'them'}.` : 'Pick a payout, then tap the button. You get a few different parlays to choose from, and each one shows its odds and the reasons behind it.'}</p>`; return; }
  if (!slip) { o.innerHTML = `<div class="verdict"><h3>Nothing fits that payout</h3><p>Turn on more games or bet types, or pick a different payout.</p></div>${lock.size ? '<button class="txt" id="unlock">Clear my locked picks</button>' : ''}`; $('#unlock') && ($('#unlock').onclick = () => { lock.clear(); make(); }); return; }
  const z = slip, ev = z.ev, est = z.legs.filter(l => l.est).length, hits = `We think it hits ${pc(z.p)} of the time, `, needs = `${pc(z.need)} to break even`,
    v = ev < 0 && pc(z.p) !== pc(z.need) ? ['skip this one', `${/best one/.test(z.note) ? z.note.slice(0, -1) + ', but it still' : z.note + ' It'} loses money on average. ${hits}and it has to hit ${needs}.`] : ev < .03 ? ['about break-even', `${z.note} ${hits}and it has to hit ${needs}. That's too close to call, because our number is a guess.`] : ['might be worth it', `${z.note} ${hits}and it only has to hit ${needs}. But our past tests couldn't prove gaps like this are real, so track it with pretend money.`];
  const cap = used(), full = cap + stake > limit;
  o.innerHTML = `<h3 class="pick1">Pick one</h3>${dry ? "<p class=\"sub\">That's every different parlay we could find for this payout. Here's the first set again.</p>" : ''}` + opts.map((x, i) => `<button class="opt" data-opt="${i}" aria-pressed="${i === cur}"><span><b>${esc(x.name)}</b><b>${x.legs.some(l => l.est) ? 'about ' : ''}${sg(Engine.amer(x.d))}</b></span><span class="o2">${esc(x.legs.map(l => short(l, G(l.game))).join(', '))}</span><span class="o3">${pc(x.p)} to hit. On average, $10 gets back ${usd(10 * x.p * x.d)}.</span></button>`).join('') + `<div class="verdict"><h3>${esc(z.name)}: ${v[0]}</h3><p>${v[1]}</p></div>` + z.legs.map(l => { const g = G(l.game), k = lock.has(l.key); return `<div class="leg"><div><b>${esc(label(l, g))}</b><b>${l.est ? 'about ' : ''}${sg(l.odds)}</b></div><span class="sub">${esc(nm(g.a))} at ${esc(nm(g.h))}, ${esc(when(g.date))}</span><div class="ch"><i style="width:${pc(l.p)}"></i><u style="left:calc(${pc(1 / l.d)} - 2px)"></u></div><div class="row"><span>We say ${pc(l.p)}. Needs ${pc(1 / l.d)}.</span><span><button data-swap="${esc(l.key)}">Swap</button> <button data-keep="${esc(l.key)}">${k ? 'Unlock' : 'Lock'}</button></span></div>${ex(head(l), explain(l, g))}</div>`; }).join('') +
    `<div class="tot"><span class="big">${sg(Engine.amer(z.d))}</span><p><b>${pc(z.p)} to hit.</b> That's about 1 in ${Math.round(1 / z.p)}.</p><p>It needs ${pc(z.need)} just to break even.</p><p>Over many bets, $10 would ${ev < 0 ? 'lose' : 'make'} about ${usd(Math.abs(ev * 10))} each time.</p>${est ? `<p><b>This uses a guessed price for ${est} ${est === 1 ? 'prop' : 'props'}.</b> ${okey ? 'Get the real ones under Real DraftKings prop prices.' : LINK ? 'Type the real ones under Player props.' : 'Type the real ones under Player props, or add a free key to fill them in.'}</p>` : ''}</div><p class="ex">${esc(together(z))}</p>
    <div class="stake"><label for="stake">Pretend stake $</label><input id="stake" inputmode="decimal" value="${esc(stake)}"><span id="wins"></span></div><button class="go" id="save" ${full || !(stake > 0) ? 'disabled' : ''}>Save as a pretend bet</button><p class="msg">${note ? esc(note) : full ? `That would put you over your $${limit} weekly limit. You've used $${cap.toFixed(2)}.` : ''}</p>${skip.size ? '<button class="txt" id="unskip">Bring back swapped picks</button>' : ''}<p class="sub">The filled bar is our chance. The red line is what it needs to break even. DraftKings may round the parlay price a little differently.</p>`;
  $('#wins').textContent = `wins ${usd(stake * (z.d - 1) || 0)}`;
  $('#stake').onchange = () => drawSlip(); $('#save').onclick = save; $('#unskip') && ($('#unskip').onclick = () => { skip.clear(); make(); });
}
function save() {
  const stake = +$('#stake').value; if (!(stake > 0) || used() + stake > limit) return drawSlip();
  bets.unshift({ id: Date.now(), at: Date.now(), stake, d: slip.d, p: slip.p, legs: slip.legs.map(l => { const g = G(l.game); return { game: l.game, type: l.type, m: l.m, a: l.a, est: l.est, side: l.side, line: l.line, odds: l.odds, d: l.d, p: l.p, txt: label(l, g), why: explain(l, g).join(' '), vs: `${nm(g.a)} at ${nm(g.h)}`, wk: g.week, wt: g.type, yr: g.year }; }) });
  write(); drawBets(); drawSlip(LINK ? "Saved in this browser. This link can't see final scores, so it won't grade itself. Use the downloaded file for that." : "Saved. It'll grade itself after the games.");
}
function drawBets() {
  const done = bets.filter(b => b.result === 'won' || b.result === 'lost'), won = done.filter(b => b.result === 'won').length, pr = bets.reduce((a, b) => a + (b.profit || 0), 0), exp = done.reduce((a, b) => a + b.p, 0);
  $('#bets').innerHTML = `<h2>${bets.length ? `Pretend bets: ${pr === 0 ? 'even so far' : (pr > 0 ? 'up ' : 'down ') + usd(Math.abs(pr))}` : 'No pretend bets yet'}</h2><p class="prose">${bets.length ? 'Compare wins with what we expected. Parlays miss a lot, so a cold streak early on is normal.' : "Build a parlay and save it. The app grades it after the games, so you can see if it's any good before real money is involved."}</p>
  <div class="kpi"><div><span class="big">${done.length} of 200</span>graded before you should trust it</div><div><span class="big">${won}</span>wins</div><div><span class="big">${exp.toFixed(1)}</span>wins we expected</div><div><label for="limit">Weekly limit on stakes, $</label><br><input id="limit" inputmode="decimal" value="${esc(limit)}" style="width:100px"><br>${usd(used())} used in the last 7 days</div></div>
  ${undo ? '<p><button class="txt" id="undo">Undo delete</button></p>' : ''}` + bets.map(b => `<div class="bet"><div><b>${sg(Engine.amer(b.d))}</b>, ${usd(b.stake)} stake, we said ${pc(b.p)}<ul>${b.legs.map(l => `<li>${esc(l.txt)} (${sg(l.odds)}), ${esc(l.vs)}${l.res === 1 ? ': hit' : l.res === 0 ? ': missed' : l.res === 'tie' ? (l.type === 'p' && l.got == null ? ': no stats found, dropped' : ': tied, dropped') : ''}${l.got != null ? ` with ${l.got}` : ''}${l.why ? `<details><summary>Why we picked it</summary><p class="ex">${esc(l.why)}</p></details>` : ''}</li>`).join('')}</ul></div><div><span class="tag ${b.result === 'won' ? 'w' : ''}">${b.result === 'won' ? 'Won ' + usd(b.profit) : b.result === 'lost' ? 'Lost ' + usd(b.stake) : b.result === 'tie' ? 'Money back' : 'Waiting'}</span><br><button class="txt" data-del="${b.id}">Delete</button></div></div>`).join('');
  $('#limit').onchange = e => { const n = +e.target.value; if (n >= 0 && Number.isFinite(n)) { limit = n; write(); } drawBets(); if (slip) drawSlip(); };
  $('#undo') && ($('#undo').onclick = () => { bets.splice(undo.i, 0, undo.b); undo = null; write(); drawBets(); drawSlip(); });
}
function drawProof() {
  const a = M.acc, mx = Math.max(...M.bt.map(b => Math.max(b.said, b.hit))), fx = Math.max(...M.fac.map(f => Math.abs(f.raw)));
  $('#proof').innerHTML = `<h2>The chances are right. The profit isn't there.</h2><div class="prose"><p>I ran the builder on ${M.bt[0].weeks} past weeks, 2016 to now. Each week it only knew what came before. I set prices close to what DraftKings charges. It always used the "Best value" set with no player props, so the other styles aren't tested.</p></div><div class="proofgrid"><div><h3>What we said against what happened</h3><div class="key"><span><i></i>We said</span><span><i class="y"></i>Really hit</span></div>${M.bt.map(b => `<div class="r"><b>+${b.target} parlays</b><i style="width:${100 * b.said / mx}%"></i><span>${b.said}%</span><i class="y" style="width:${100 * b.hit / mx}%"></i><span>${b.hit}%</span></div>`).join('')}<h3 style="margin-top:22px">But did it make money?</h3>${M.bt.map(b => `<p style="margin:6px 0">+${b.target}: about <b>${b.roi > 0 ? '+' : ''}${b.roi}%</b> per dollar. The real number could be anywhere from ${b.lo}% to ${b.hi > 0 ? '+' : ''}${b.hi}%.</p>`).join('')}<p>All four lost money on average. The ranges are wide because parlays hit so rarely. Nothing here says you should expect to win, so use pretend money and see what your own record says.</p></div>
  <div><h3>What matters, and what DraftKings already knows</h3><div class="key"><span><i></i>Moves the score</span><span><i class="y"></i>Left after the line</span></div>${M.fac.map(f => `<div class="r"><b>${esc(f.n)}</b><i style="width:${100 * Math.abs(f.raw) / fx}%"></i><span>${Math.abs(f.raw).toFixed(1)} pts</span><i class="y" style="width:${100 * Math.abs(f.aft) / fx}%"></i><span>${Math.abs(f.aft).toFixed(1)}${Math.abs(f.at) >= 2 ? ' *' : ''}</span></div>`).join('')}<p>Each bar is points for a typical swing, from ${M.games_tested.toLocaleString()} games since 2013. The star marks the only one that stood out from luck, and that test used the real wind at kickoff. A forecast won't be as good.</p></div></div>
  <div class="prose" style="margin-top:22px"><h3>How close each guess gets</h3><p>On ${a.n.toLocaleString()} games, the betting line missed the final margin by ${a.line_m} points on average. Our stats alone missed by ${a.stats_m}. Mixing them missed by ${a.blend_m}. That's why the app starts from the line and never moves it more than 1 point. Bigger moves didn't hold up on past games.</p><h3>Player props are harder</h3><p>I checked our yardage picks against ${PROPS.test.n.toLocaleString()} real DraftKings lines from this season. We were right ${PROPS.test.right}% of the time, give or take ${PROPS.test.pm}. At a price of -115 you need 53.5%. DraftKings' lines missed by ${PROPS.test.line} yards on average, and our projections missed by ${PROPS.test.our}. So the app starts from DraftKings' line and only leans a little. Touchdown chances were closer. ${PROPS.test.td.map(([a, b]) => `When we said ${a}%, ${b}% scored`).join('. ')}. But there's no price history, so I can't say if they'd make money.</p><h3>What it can't see</h3><p>It doesn't know play calls, locker room news or a player who's hurt but not listed. "Scheme" here means how each team's run and pass mix fits the other defense. "Stakes" means whether a team is out, has clinched, or is still in the race.</p></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.v) { for (const v of ['build', 'bets', 'proof']) $('#' + v).hidden = v !== d.v; document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b)); scrollTo(0, 0); }
  else if (d.k) { const l = calc[Object.keys(calc).find(id => d.k.startsWith(id))].all.find(x => x.key === d.k); if (lock.has(d.k)) lock.delete(d.k); else { for (const [k, x] of lock) if (x.game === l.game) lock.delete(k); lock.set(d.k, l); off.delete(l.game); skip.delete(d.k); } make(); }
  else if (b.id === 'gen') { if (opts?.length) round++; opts = []; cur = 0; make(); if (innerWidth <= 900) $('#out').scrollIntoView({ block: 'start' }); }
  else if (d.opt) { cur = +d.opt; slip = opts[cur]; drawGames(); drawSlip(); }
  else if (d.gpx) getPrices([d.gpx]);
  else if (d.tab) { tab[d.tg] = d.tab; drawGames(); }
  else if (d.need) { document.getElementById('x' + d.need)?.focus(); }
  else if (d.swap) { lock.delete(d.swap); skip.add(d.swap); make(); }
  else if (d.keep) { const l = slip.legs.find(x => x.key === d.keep); lock.has(d.keep) ? lock.delete(d.keep) : lock.set(d.keep, l); make(); }
  else if (d.t) { set.target = +d.t; round = 0; cur = 0; $('#custom').value = ''; write(); controls(); make(); }
  else if (d.y) { if (set.types[d.y] && Object.values(set.types).filter(Boolean).length === 1) return; set.types[d.y] = !set.types[d.y]; round = 0; cur = 0; write(); controls(); make(); }
  else if (d.del) { const i = bets.findIndex(x => x.id === +d.del); undo = { i, b: bets[i] }; bets.splice(i, 1); write(); drawBets(); slip && drawSlip(); } });
document.addEventListener('change', e => { const k = e.target.dataset?.px; if (k) { const n = parseInt(e.target.value.replace(/\s/g, ''), 10); if (e.target.value.trim() && Math.abs(n) >= 100 && Math.abs(n) <= 20000) px[k] = n; else delete px[k]; const ok = new Set(D.games.filter(g => !started(g)).map(g => g.id)); for (const q in px) if (!ok.has(q.split('p')[0])) delete px[q]; write(); draw(); return; } const g = e.target.dataset?.g; if (g) { if (e.target.checked) off.delete(g); else { off.add(g); for (const [k, l] of lock) if (l.game === g) lock.delete(k); } make(); } });
$('#games').addEventListener('toggle', e => { const d = e.target, p = d.dataset?.p; if (p) { if (d.open) { if (!openP.has(p)) { openP.add(p); d.insertAdjacentHTML('beforeend', panel(G(p), calc[p])); } } else openP.delete(p), [...d.children].slice(1).forEach(x => x.remove()); return; } const id = d.dataset?.w; if (!id) return; if (d.open) { if (!open.has(id)) { open.add(id); d.insertAdjacentHTML('beforeend', why(G(id), calc[id])); } } else open.delete(id), [...d.children].slice(1).forEach(x => x.remove()); }, true);
$('#all').onclick = () => { off.clear(); make(); }; $('#none').onclick = () => { week().forEach(g => off.add(g.id)); lock.clear(); make(); };
const go = n => { chosen += n; off.clear(); lock.clear(); skip.clear(); open.clear(); openP.clear(); pst = ''; opts = null; round = 0; cur = 0; D.live ? load() : draw(); }; $('#prev').onclick = () => !busy && go(-1); $('#next').onclick = () => !busy && go(1);
$('#custom').onchange = e => { const n = parseInt(e.target.value, 10); if (n >= 150 && n <= 20000) { set.target = n; round = 0; cur = 0; write(); controls(); make(); } else e.target.value = ''; };
function controls() { const T = [200, 300, 600, 1000, 2000]; $('#targets').innerHTML = T.map(t => `<button data-t="${t}" aria-pressed="${t === set.target}">+${t}</button>`).join(''); if (!T.includes(set.target)) $('#custom').value = set.target; $('#types').innerHTML = [['sp', 'Spread'], ['ml', 'Moneyline'], ['ou', 'Total'], ['p', 'Player props']].map(([k, n]) => `<button data-y="${k}" aria-pressed="${!!set.types[k]}">${n}</button>`).join(''); }
controls(); load();
}
