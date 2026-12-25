import json
from model import *
o=[]
for s in range(2016,2027):
    tr=d[d.season<s];te=d[d.season==s].copy()
    te['nm']=pred(te,MF,fit_signed(tr,MF,'rm',10000)).clip(-CAP,CAP);te['nt']=pred(te,TF,fit_signed(tr,TF,'rt',3000)).clip(-CAP,CAP);o.append(te)
o=pd.concat(o)
rows=[dict(id=r.game_id,s=int(r.season),w=int(r.week),hs=int(r.home_score),as_=int(r.away_score),ml=[int(r.home_moneyline),int(r.away_moneyline)],sp=[-r.spread_line,int(r.home_spread_odds),int(r.away_spread_odds)],ou=[r.total_line,int(r.over_odds),int(r.under_odds)],nm=round(r.nm,3),nt=round(r.nt,3)) for r in o.itertuples()]
json.dump(rows,open(S+'/walk.json','w'));print(len(rows))
