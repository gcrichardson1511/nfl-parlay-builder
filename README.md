# NFL Parlay Builder

Pick a game, a payout and how much risk you want. The app builds three parlays from DraftKings' "pick your number" bets, like 50+ receiving yards, and shows the stats behind every leg. You can change any number, swap a leg, or build your own.

Open it here: https://gcrichardson1511.github.io/nfl-parlay-builder/

It never places a bet. You can save practice bets, and they grade themselves after the games.

## How it works

- Games, lines, number steps, injuries, scores and logos load live from ESPN, with lines from DraftKings.
- The free feed has no prices for player numbers, so those are guesses marked "about". The math behind them is checked against 34 real DraftKings parlays (`tools/check-price.js`). Type what DraftKings really pays and the app learns from it. You can also add your own key from The Odds API. The key stays in your browser. Don't put it in this repo.
- "Open in DraftKings" opens the game there. Legs with a known bet id get filled in. The rest show as a list to tap in.
- Each game gets played out 9,600 times in your browser. Stats that move together, like a quarterback's yards and a receiver's yards, move together there too. That's how it gets the chance for a same game parlay.
- Each player's average is set so it agrees with DraftKings' main line. Season stats, recent games, matchups and our own projection pick between legs.

The "How it does" tab shows how the picks did on this season's finished games.

## Refresh the stats

You need Python 3 with pandas and scipy, Node, and curl.

```bash
tools/update.sh
```

It takes about a minute with the old seasons already saved. It downloads the newest stats, grades the app again and rebuilds `index.html`. Commit the changes and the site updates itself.

This is a personal project. It isn't connected to the NFL, its teams, ESPN or DraftKings.

If betting stops being fun, call or text 1-800-GAMBLER. It's free and private.
