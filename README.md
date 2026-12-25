# NFL Parlay Builder

Pick your games and a payout, tap **Generate parlays**, and choose from a few different parlays. Each one shows its chance to hit and the reasons behind every leg.

It's for pretend money. It never places a bet. On past seasons, its "Best value" parlays lost money on average, and the yardage props were a coin flip. The "Does it work?" tab shows the results.

## How it works

- Schedule, odds, injuries and scores load live from ESPN, with lines from DraftKings.
- Prop lines come from the same place, but without prices. You can type prices in, or add your own key from The Odds API. The key stays in your browser. Don't put it in this repo.
- Team and player stats are saved in the app. They come from nflverse and need a refresh each week.

## Refresh the stats

You need Python 3 with pandas and scipy, Node, and curl.

```bash
tools/update.sh
```

This downloads the newest stats, retests the model on past seasons and rebuilds `index.html`. Commit the changes and the site updates itself.

If betting stops being fun, call or text 1-800-GAMBLER. It's free and private.
