#!/bin/bash
# Refreshes stats, retests the model on past seasons and rebuilds the app.
# Needs: python3 with pandas and scipy, node, curl. Usage: tools/update.sh
set -euo pipefail
cd "$(dirname "$0")"; export NFL_WORK="${NFL_WORK:-$(mktemp -d)}"; mkdir -p "$NFL_WORK"/{data,hist,live} ../data
R=https://github.com/nflverse/nflverse-data/releases/download; B=https://site.api.espn.com/apis/site/v2/sports/football/nfl; W=$NFL_WORK
get(){ curl -fsSL --compressed --retry 3 -m 90 -o "$1" "$2"; }; export -f get
get "$W/data/games.csv" https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv
for y in $(seq 2012 2026); do for x in "inj injuries/injuries" "team stats_team/stats_team_week" "snap snap_counts/snap_counts"; do set -- $x; [ -s "$W/hist/$1_$y.csv" ] && [ "$y" != 2026 ] || echo "$W/hist/$1_$y.csv $R/$2_$y.csv"; done; done | xargs -P 8 -n 2 bash -c 'get "$0" "$1"'
python3 -W ignore -c "import features as F; F.ratings.__defaults__=(.065,.65,2.4,28,.004,False); F.build()[0].to_pickle(F.S+'/feat.pkl')"
# player game logs, and DraftKings prop lines for finished games this season
mkdir -p "$W/props/lines"; get "$W/props/players.csv" $R/players/players.csv
for y in $(seq 2017 2026); do [ -s "$W/props/pl_$y.csv" ] && [ "$y" != 2026 ] || echo "$W/props/pl_$y.csv $R/stats_player/stats_player_week_$y.csv"; done | xargs -P 6 -n 2 bash -c 'get "$0" "$1"'
CORE=https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events
python3 -c "import pandas as pd;g=pd.read_csv('$W/data/games.csv',low_memory=False);[print(int(e)) for e in g[(g.season==2026)&g.home_score.notna()].espn]" | while read -r e; do [ -s "$W/props/lines/$e.json" ] || echo "$W/props/lines/$e.json $CORE/$e/competitions/$e/odds/100/propBets?limit=1000"; done | xargs -r -P 6 -n 2 bash -c 'get "$0" "$1" || true'
python3 -W ignore props.py > "$W/props.txt" & python3 -W ignore walk.py; wait
for t in 200 300 600 1000; do node backtest.js "$W/walk.json" $t > "$W/bt_$t.json" & done; wait
# how stats move together, then the app's own picker graded on this season's finished games
python3 -W ignore links.py --fresh > "$W/links.txt"; node td.js "$W/season.json"; ./check-sgp.sh "$W/season.json" > "$W/sgp.txt"; node check-price.js write | tail -2
python3 -W ignore snapshot.py > "$W/snapshot.txt"
get "$W/live/board.json" "$B/scoreboard"
read -r Y N < <(node -e "const j=JSON.parse(require('fs').readFileSync('$W/live/board.json'));console.log(j.season.year,Math.min(18,j.week.number+1))")
get "$W/live/next.json" "$B/scoreboard?dates=$Y&seasontype=2&week=$N"; get "$W/live/injuries.json" "$B/injuries"; get "$W/live/standings.json" https://site.api.espn.com/apis/v2/sports/football/nfl/standings
rm -rf "$W/live/props"; mkdir -p "$W/live/props"
node -e "const L=require('../src/live.js'),r=f=>JSON.parse(require('fs').readFileSync('$W/live/'+f));for(const g of L.board(r('board.json')))if(g.state==='pre')for(const n of[1,2])console.log('$W/live/props/'+g.id+'_'+n+'.json','$CORE/'+g.id+'/competitions/'+g.id+'/odds/100/propBets?limit=1000&page='+n)" | xargs -r -P 6 -n 2 bash -c 'get "$0" "$1" || true'
node build.js "$W/live"
