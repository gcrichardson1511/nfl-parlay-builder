import json,math,datetime,os
import features as F
F.ratings.__defaults__=(.065,.65,2.4,28,.004,False)
G,st,hist=F.build(); lastqb=F.build.lastqb
import pandas as pd; G.to_pickle(F.S+'/feat.pkl')
from model import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','')
# weights after the line
def W(F_,res,lam):
    mu,sd,b=fit_signed(d,F_,res,lam); return dict(names=F_,mu=[round(float(x),5) for x in mu],sd=[round(float(x),5) for x in sd],b=[round(float(x),4) for x in b])
# stats alone, no line
MR=['r_margin']+MF[1:];TR=['r_total']+TF[1:]
def raw(tr,F_,y):
    mu=tr[F_].mean().values;sd=tr[F_].std().values;return mu,sd,ridge((tr[F_].values-mu)/sd,tr[y].values-tr[y].mean(),30),tr[y].mean()
o=[]
for s in range(2016,2027):
    tr=d[d.season<s];te=d[d.season==s].copy()
    for F_,y,c in((MR,'m','sm'),(TR,'t','st')):
        mu,sd,b,a=raw(tr,F_,y);te[c]=a+(te[F_].values-mu)/sd@b
    te['nm']=pred(te,MF,fit_signed(tr,MF,'rm',10000)).clip(-CAP,CAP);te['nt']=pred(te,TF,fit_signed(tr,TF,'rt',3000)).clip(-CAP,CAP);o.append(te)
o=pd.concat(o);mae=lambda x:round(float(x.abs().mean()),2)
acc=dict(n=len(o),stats_m=mae(o.sm-o.m),line_m=mae(o.spread_line-o.m),blend_m=mae(o.spread_line+o.nm-o.m),stats_t=mae(o.st-o.t),line_t=mae(o.total_line-o.t),blend_t=mae(o.total_line+o.nt-o.t))
print(acc)
def R(F_,y):
    mu,sd,b,a=raw(d,F_,y);return dict(names=F_,mu=[round(float(x),5) for x in mu],sd=[round(float(x),5) for x in sd],b=[round(float(x),4) for x in b],base=round(float(a),3))
g=F.load_games();_,(O,D,L,H)=F.ratings(g,snap=True)
teams=sorted(set(g[g.season==2026].home_team))
r3=lambda x:round(float(x),4)
eff={t:{k:r3(st[t][k].get({'po':.02,'pd':.02,'ro':-.04,'rd':-.04,'pr':.58}[k])) for k in('po','ro','pd','rd','pr')} for t in teams}
snaps={t:{n:[round(float(np.mean([x[0] for x in h])),2),round(float(np.mean([x[1] for x in h])),2)] for n,h in hist[t].items() if max(np.mean([x[0] for x in h]),np.mean([x[1] for x in h]))>=.1} for t in teams}
qb={t:max(reversed(lastqb[t]),key=lastqb[t].count) for t in teams}
s=g[g.season==2026]
N=lambda x:None if x!=x else int(x)
sched=[[str(int(r.espn)),r.game_type,int(r.week),r.gameday,r.home_team,r.away_team,N(r.home_score),N(r.away_score),int(r.location=='Neutral'),None if r.spread_line!=r.spread_line else r.spread_line] for r in s.itertuples()]
h2h={}
for r in g[(g.season>=2010)&g.home_score.notna()].itertuples():
    k='-'.join(sorted((r.home_team,r.away_team)));h2h.setdefault(k,[]).append([r.gameday,r.home_team,int(r.home_score),int(r.away_score)])
h2h={k:v[-5:] for k,v in h2h.items() if all(t in teams for t in k.split('-'))}
fac=[]
def uni(x,y):
    x=x.values.astype(float);X=np.c_[np.ones(len(x)),x];b=np.linalg.lstsq(X,y.values,rcond=None)[0];e=y.values-X@b
    return b[1],b[1]/np.sqrt(e@e/(len(x)-2)*np.linalg.inv(X.T@X)[1,1])
for n,c,y,res in(('Team strength','r_margin','m','rm'),('Offense','off','m','rm'),('Defense','dfn','m','rm'),('Backup QB','bqb','m','rm'),('Stakes','stakes','m','rm'),('Injuries, offense','inj_o','m','rm'),('Injuries, defense','inj_d','m','rm'),('Rest','rest','m','rm'),('Scheme fit','scheme','m','rm'),('Wind (total)','wnd','t','rt'),('Cold (total)','cold','t','rt'),('Division game (total)','div','t','rt')):
    sd=d[c].std();a=uni(d[c],d[y]);b=uni(d[c],d[res]);fac.append(dict(n=n,raw=round(a[0]*sd,2),rt=round(a[1],1),aft=round(b[0]*sd,2),at=round(b[1],1)))
for x in fac: print(x)
bt=[json.load(open(f'{S}/bt_{t}.json')) for t in(200,300,600,1000)]
json.dump(dict(made=datetime.datetime.now(datetime.timezone.utc).isoformat()[:16]+'Z',season=2026,games_tested=len(d),
  w_m=W(MF,'rm',10000),w_t=W(TF,'rt',3000),s_m=R(MR,'m'),s_t=R(TR,'t'),acc=acc,fac=fac,bt=bt,
  rate=dict(O={t:r3(O[t]) for t in teams},D={t:r3(D[t]) for t in teams},L=r3(L),H=r3(H)),eff=eff,snaps=snaps,qb=qb,sched=sched,h2h=h2h),open(OUT+'model.json','w'),separators=(',',':'))
print({k:qb[k] for k in list(qb)[:6]},sorted(((O[t]+D[t]).round(1),t) for t in teams)[::-1][:5])
print('nudge weights m',W(MF,'rm',10000)['b'],'\n t',W(TF,'rt',3000)['b'])
