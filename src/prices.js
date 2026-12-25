// Real DraftKings prop prices from The Odds API, using the person's own key.
const Prices = (() => {
  const URL_ = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl', MARKET = { player_pass_yds: 'py', player_pass_completions: 'pc', player_pass_attempts: 'pa', player_pass_tds: 'ptd', player_pass_interceptions: 'pint', player_rush_yds: 'ry', player_rush_attempts: 'ra', player_reception_yds: 'rcy', player_receptions: 'rec', player_anytime_td: 'atd' };
  const COST = Object.keys(MARKET).length, WHY = { INVALID_KEY: "That key didn't work. Check it and paste it again.", MISSING_KEY: "That key didn't work. Check it and paste it again.", OUT_OF_USAGE_CREDITS: "You're out of credits for this month.", DEACTIVATED_KEY: 'That key was turned off. Get a new one.', EXCEEDED_FREQ_LIMIT: 'Too many requests at once. Wait a few seconds and try again.' };
  let left = null;
  async function call(path, key, more = '') {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); let r;
    try { r = await fetch(`${URL_}/${path}?apiKey=${encodeURIComponent(key)}${more}`, { signal: c.signal }); } catch { throw new Error("Couldn't reach The Odds API. Try again in a minute."); } finally { clearTimeout(t); }
    const h = r.headers.get('x-requests-remaining'); if (h != null && h !== '') left = +h;
    const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error(WHY[j?.error_code] || `The Odds API said no (error ${r.status}).`); return j;
  }
  const events = key => call('events', key); // free
  const odds = (key, id) => call(`events/${encodeURIComponent(id)}/odds`, key, `&regions=us&bookmakers=draftkings&oddsFormat=american&markets=${Object.keys(MARKET).join(',')}`);
  // find: player name -> ESPN id, or null. Gives one row per player and bet, with both prices.
  function read(j, find) {
    const m = new Map(), miss = new Set();
    for (const k of (j.bookmakers || []).find(b => b.key === 'draftkings')?.markets || []) { const t = MARKET[k.key]; if (!t) continue;
      for (const o of k.outcomes || []) { const a = find(o.description || ''), side = /^(over|yes)$/i.test(o.name) ? 0 : /^under$/i.test(o.name) ? 1 : -1; if (side < 0 || !Number.isFinite(o.price) || Math.abs(o.price) < 100) continue; if (!a) { miss.add(o.description); continue; }
        const line = t === 'atd' ? .5 : o.point; if (!Number.isFinite(line)) continue; const id = t + a; let r = m.get(id); if (!r) m.set(id, r = { a, m: t, line, px: [null, null] }); if (r.line === line) r.px[side] = o.price; } }
    return { rows: [...m.values()], miss: miss.size };
  }
  return { events, odds, read, COST, get left() { return left; } };
})();
if (typeof module !== 'undefined') module.exports = Prices;
