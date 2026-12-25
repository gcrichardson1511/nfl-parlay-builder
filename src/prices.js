// Real DraftKings prop prices from The Odds API, using the person's own key.
const Prices = (() => {
  const URL_ = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl', MARKET = { player_pass_yds: 'py', player_pass_completions: 'pc', player_pass_attempts: 'pa', player_pass_tds: 'ptd', player_pass_interceptions: 'pint', player_rush_yds: 'ry', player_rush_attempts: 'ra', player_reception_yds: 'rcy', player_receptions: 'rec', player_anytime_td: 'atd' };
  // The "pick your number" prices, like 50+. The second list is only tried together with the first, in case the service doesn't know some of the names.
  const STEPS = { player_pass_yds_alternate: 'py', player_pass_completions_alternate: 'pc', player_pass_attempts_alternate: 'pa' }, MORE = { player_pass_tds_alternate: 'ptd', player_rush_yds_alternate: 'ry', player_rush_attempts_alternate: 'ra', player_reception_yds_alternate: 'rcy', player_receptions_alternate: 'rec', player_rush_reception_yds_alternate: 'rr' };
  const ALL = { ...MARKET, ...STEPS, ...MORE }, COST = Object.keys(ALL).length, WHY = { INVALID_KEY: "That key didn't work. Check it and paste it again.", MISSING_KEY: "That key didn't work. Check it and paste it again.", OUT_OF_USAGE_CREDITS: "You're out of credits for this month.", DEACTIVATED_KEY: 'That key was turned off. Get a new one.', EXCEEDED_FREQ_LIMIT: 'Too many requests at once. Wait a few seconds and try again.' };
  let left = null;
  async function call(path, key, more = '') {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); let r;
    try { r = await fetch(`${URL_}/${path}?apiKey=${encodeURIComponent(key)}${more}`, { signal: c.signal }); } catch { throw new Error("Couldn't reach The Odds API. Try again in a minute."); } finally { clearTimeout(t); }
    const h = r.headers.get('x-requests-remaining'); if (h != null && h !== '') left = +h;
    const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error(WHY[j?.error_code] || `The Odds API said no (error ${r.status}).`); return j;
  }
  const events = key => call('events', key); // free
  const ask = (key, id, m, links) => call(`events/${encodeURIComponent(id)}/odds`, key, `&regions=us&bookmakers=draftkings&oddsFormat=american&markets=${Object.keys(m).join(',')}${links ? '&includeLinks=true&includeSids=true' : ''}`);
  async function odds(key, id) { let ln = true, a; try { a = await ask(key, id, MARKET, true); } catch (e) { if (!/said no/.test(e.message)) throw e; ln = false; a = await ask(key, id, MARKET); } const out = [a]; try { out.push(await ask(key, id, { ...STEPS, ...MORE }, ln)); } catch { try { out.push(await ask(key, id, STEPS, ln)); } catch {} } return out; }
  // DraftKings' own id for a bet, used to fill in the slip
  const betId = o => { let v = ''; try { v = new URL(o.link).searchParams.get('outcomes') || ''; } catch {} v ||= String(o.sid || ''); return /^[\w#-]{4,80}$/.test(v) ? v : null; };
  // find: player name -> ESPN id, or null. Gives { stat+player: { 50: odds for 50+, u: odds for under, uk: the number that under goes with } }.
  function read(pages, find) {
    const px = {}, miss = new Set(); let n = 0;
    for (const j of pages) for (const k of (j.bookmakers || []).find(b => b.key === 'draftkings')?.markets || []) { const t = ALL[k.key]; if (!t) continue; const step = /_alternate$/.test(k.key);
      for (const o of k.outcomes || []) { const a = find(o.description || ''), side = /^(over|yes)$/i.test(o.name) ? 0 : /^under$/i.test(o.name) ? 1 : -1; if (side < 0 || !Number.isFinite(o.price) || Math.abs(o.price) < 100) continue; if (!a) { miss.add(o.description); continue; }
        const line = t === 'atd' ? .5 : o.point; if (!Number.isFinite(line)) continue; const r = px[t + a] ??= {}, at = Math.floor(line) + (step && Number.isInteger(line) ? 0 : 1); if (!side) { if (r[at] == null) { n++; r[at] = o.price; const b = betId(o); if (b) (r.id ??= {})[at] = b; } } else if (!step) { r.u = o.price; r.uk = at; } } }
    return { px, n, miss: miss.size };
  }
  return { events, odds, read, COST, get left() { return left; } };
})();
if (typeof module !== 'undefined') module.exports = Prices;
