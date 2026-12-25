# Player projections: recent games, the defense they face, and the points DraftKings expects their team to score.
import os,json,math,sys
import numpy as np,pandas as pd
S=os.environ['NFL_WORK']
import features as F
MK={'py':('passing_yards',['QB'],120),'pc':('completions',['QB'],10),'pa':('attempts',['QB'],15),'ptd':('passing_tds',['QB'],.5),'pint':('passing_interceptions',['QB'],.2),
 'ry':('rushing_yards',['QB','RB','WR'],10),'ra':('carries',['QB','RB'],3),'rcy':('receiving_yards',['RB','WR','TE'],12),'rec':('receptions',['RB','WR','TE'],1.2),'atd':('td',['QB','RB','WR','TE'],.08)}
DEC=.86;K=1.5
def load():
    cols=['player_id','player_display_name','position','season','week','season_type','game_id','team','opponent_team','fantasy_points_ppr']+[c for c,_,_ in MK.values() if c!='td']+['rushing_tds','receiving_tds','targets']
    d=pd.concat([pd.read_csv(f'{S}/props/pl_{y}.csv',usecols=cols,low_memory=False) for y in range(2017,2027)])
    d['position']=d.position.replace({'FB':'RB','HB':'RB'});d=d[d.position.isin(['QB','RB','WR','TE'])].copy()
    for c in('team','opponent_team'): d[c]=d[c].replace(F.MAP)
    d['td']=d.rushing_tds.fillna(0)+d.receiving_tds.fillna(0)
    d['use']=d.attempts.fillna(0)+d.carries.fillna(0)+d.targets.fillna(0)
    d=d[d.use>0].fillna({c:0 for c,_,_ in MK.values()})
    # players who were on the field but never got the ball count as zeros
    pl=pd.read_csv(f'{S}/props/players.csv',low_memory=False);ids=dict(zip(pl.pfr_id,pl.gsis_id));has=set(zip(d.game_id,d.player_id))
    sn=pd.concat([pd.read_csv(f'{S}/hist/snap_{y}.csv',usecols=['game_id','season','week','player','pfr_player_id','position','team','opponent','offense_pct'],low_memory=False) for y in range(2017,2027)])
    sn['position']=sn.position.replace({'FB':'RB','HB':'RB'});sn=sn[sn.position.isin(['RB','WR','TE'])&(sn.offense_pct>=.1)].copy();sn['player_id']=sn.pfr_player_id.map(ids)
    sn=sn[sn.player_id.notna()&np.array([k not in has for k in zip(sn.game_id,sn.player_id)])].rename(columns={'player':'player_display_name','opponent':'opponent_team'})
    for c in('team','opponent_team'): sn[c]=sn[c].replace(F.MAP)
    for c in set(d.columns)-set(sn.columns): sn[c]=0
    sn['season_type']='REG';d=pd.concat([d,sn[d.columns]],ignore_index=True)
    return d.sort_values(['season','week','game_id']).reset_index(drop=True)
def build():
    d=load();g=F.load_games();g=g[g.season>=2017].set_index('game_id')
    g=g[['home_team','away_team','spread_line','total_line','wind','roof']]
    lg={(m,p):None for m in MK for p in MK[m][1]}
    pos={};pl={};df={};rows=[]
    # league means by position from the first season, then rolling
    first=d[d.season==2017]
    for m,(c,ps,_) in MK.items():
        for p in ps:
            pos[m,p]=first[first.position==p][c].mean()
    allow0={};
    for m,(c,ps,_) in MK.items():
        for p in ps:
            t=first[first.position==p].groupby(['game_id','opponent_team'])[c].sum();allow0[m,p]=t.mean()
    for gid,x in d.groupby('game_id',sort=False):
        if gid not in g.index: continue
        q=g.loc[gid];new=[]
        for r in x.itertuples():
            home=r.team==q.home_team;sp=q.spread_line if home else -q.spread_line
            tt=(q.total_line+sp)/2 if q.total_line==q.total_line and sp==sp else 22.5
            for m,(c,ps,mn) in MK.items():
                if r.position not in ps: continue
                y=getattr(r,c);n,v=pl.get((r.player_id,m),(0.,0.));mu=pos[m,r.position]
                e=(v+K*mu)/(n+K);dn,dv=df.get((r.opponent_team,m,r.position),(0.,0.));a0=allow0[m,r.position]
                opp=(dv+5*a0)/(dn+5)/a0
                if n>=2 and e>=mn: rows.append((r.season,r.week,gid,r.player_id,r.position,m,y,e,opp,tt/22.5,sp,v/n))
                new.append(((r.player_id,m),y))
        for k,y in new: n,v=pl.get(k,(0.,0.));pl[k]=(n*DEC+1,v*DEC+y)
        for (t,p),z in x.groupby(['opponent_team','position']):
            for m,(c,ps,_) in MK.items():
                if p in ps: n,v=df.get((t,m,p),(0.,0.));df[t,m,p]=(n*.93+1,v*.93+z[c].sum());a=allow0[m,p];allow0[m,p]=a*.999+z[c].sum()*.001
    return pd.DataFrame(rows,columns='season week game pid pos m y e opp tt sp raw'.split()),pl,df,pos,allow0,d
def X(q): return np.c_[np.ones(len(q)),q.e,q.e*(q.opp-1),q.e*(q.tt-1),q.e*q.sp/10]
def fit(tr):
    w=1/np.sqrt(tr.e.values+tr.e.mean()*.25);A=X(tr)*w[:,None];return np.linalg.solve(A.T@A+1e-6*np.eye(5),A.T@(tr.y.values*w))
from scipy.stats import nbinom,poisson
YARDS=('py','ry','rcy')
SHAPE=YARDS+('pa','pc','ra') # big counts follow the shape of past results too, since players sometimes leave early
Q=np.r_[0,np.linspace(.02,.98,33),1]
def spread(tr,mu,m):
    if m in SHAPE:
        b=np.quantile(mu,[1/3,2/3]);k=np.searchsorted(b,mu);r=tr.y.values/mu
        return dict(cut=[float(x) for x in b],q=[[float(v) for v in np.quantile(r[k==i],Q)] for i in range(3)])
    phi=float((((tr.y.values-mu)**2).sum()-mu.sum())/(mu**2).sum());return dict(phi=max(phi,1e-4))
def over(line,mu,s,m):
    line=np.asarray(line,float);mu=np.asarray(mu,float)
    if m in SHAPE:
        k=np.searchsorted(s['cut'],mu);qs=np.array(s['q'])
        return np.array([1-np.interp(l/u,qs[i],Q) for l,u,i in zip(line,mu,k)])
    n=1/s['phi'];return nbinom.sf(np.floor(line),n,n/(n+mu))

FEED={'Total Passing Yards':'py','Total Pass Completions':'pc','Total Passing Attempts':'pa','Total Passing Touchdowns':'ptd','Total Passing Interceptions':'pint','Total Rushing Yards':'ry','Total Carries':'ra','Total Receiving Yards':'rcy','Total Receptions':'rec'}
def lines():
    """DraftKings prop lines for finished 2026 games, saved by update.sh"""
    import glob,re
    R=[]
    for f in sorted(glob.glob(f'{S}/props/lines/*.json')):
        try: it=json.load(open(f)).get('items',[])
        except ValueError: continue
        seen=set()
        for i in it:
            m=FEED.get(i['type']['name'].replace(' (incl. overtime)',''));v=i.get('current',{}).get('target',{}).get('value')
            if not m or v is None or 'athlete' not in i: continue
            a=re.search(r'athletes/(\d+)',i['athlete']['$ref']).group(1)
            if (a,m) not in seen: seen.add((a,m));R.append((os.path.basename(f)[:-5],a,m,v))
    L=pd.DataFrame(R,columns='espn aid m line'.split());g=F.load_games();g=g[g.season==2026]
    L['game']=L.espn.map(dict(zip(g.espn.astype(int).astype(str),g.game_id)));L['pid']=L.aid.map({a:p for p,a in espn_ids().items()});return L
def espn_ids():
    p=pd.read_csv(f'{S}/props/players.csv',low_memory=False);p=p[p.espn_id.notna()&p.gsis_id.notna()];return dict(zip(p.gsis_id,p.espn_id.astype(float).astype(int).astype(str)))
LO=lambda p:np.log(np.clip(p,.05,.95)/(1-np.clip(p,.05,.95)))
def learn(z):
    """How much of our lean to believe, given DraftKings' line. Yardage markets share one slope."""
    out={}
    yd=z[z.m.isin(YARDS)];c={m:x.lo.mean() for m,x in z.groupby('m')}
    def slope(x,prior,w):
        k=x.lo-x.m.map(c);r=x.over-x.groupby('m').over.transform('mean');return max(0.,float((4*(k*r).sum()+prior*w)/((k*k).sum()+w)))
    sy=slope(yd,0,150)/2 # leans faded on later weeks, so believe half
    for m,x in z.groupby('m'):
        n=len(x);rate=.5 if m in YARDS else x.over.mean()
        out[m]=dict(c=round(float(c[m]),4),a=round(float(np.log(rate/(1-rate))),4),b=round(sy if m in YARDS else slope(x,.3,40),4))
    return out
def believe(z,k):
    p=1/(1+np.exp(-(z.m.map(lambda m:k[m]['a'])+z.m.map(lambda m:k[m]['b'])*(z.lo-z.m.map(lambda m:k[m]['c'])))))
    y=np.where(np.sign(p-.5)==np.sign(z.mu-z.line),np.clip(p,.485,.515),.5) # only lean when the projection agrees
    return np.where(z.m.isin(YARDS),y,p)
def hinge(o): l=LO(o);return np.c_[np.ones(len(l)),l,np.maximum(l+.8,0)]
def tdfix(q,b,s):
    # straightens the touchdown chances at the top end, where the raw model runs low
    from scipy.optimize import minimize
    A=hinge(over(np.full(len(q),.5),np.maximum(X(q)@b,.02),s,'atd'));y=(q.y.values>=1)*1.
    return minimize(lambda w:np.logaddexp(0,A@w).sum()-y@(A@w)+.5*((w-[0,1,0])**2).sum(),[0,1,0]).x
if __name__=='__main__':
    t,pl,df,pos,al,d=build();L=lines();W={};z=[]
    for m in MK:
        q=t[t.m==m];tr=q[q.season<2026];b=fit(tr);s=spread(tr,np.maximum(X(tr)@b,.02),m)
        if m!='atd':
            te=q[q.season==2026].merge(L[L.m==m][['game','pid','line']],on=['game','pid']);te['mu']=np.maximum(X(te)@b,.02);te['lo']=LO(over(te.line.values,te.mu.values,s,m));te['over']=(te.y>te.line).astype(float);z.append(te)
        bb=fit(q);W[m]=dict(b=[round(float(x),4) for x in bb],mn=MK[m][2],**{k:(round(v,4) if not isinstance(v,list) else [[round(x,3) for x in r] if isinstance(r,list) else round(r,3) for r in v]) for k,v in spread(q,np.maximum(X(q)@bb,.02),m).items()})
    q=t[t.m=='atd'];tr=q[q.season<2025];te=q[q.season>=2025];b=fit(tr);s=spread(tr,np.maximum(X(tr)@b,.02),'atd');w=tdfix(tr,b,s);o=1/(1+np.exp(-hinge(over(np.full(len(te),.5),np.maximum(X(te)@b,.02),s,'atd'))@w));h=te.y.values>=1
    tdt=[[round(100*float(o[k].mean())),round(100*float(h[k].mean())),int(k.sum())] for a,c in((0,.2),(.2,.3),(.3,.4),(.4,.5),(.5,1)) if (k:=(o>=a)&(o<c)).sum()>25];print('touchdowns 2025-26, said, hit, n',tdt)
    b=fit(q);W['atd']['fix']=[round(float(x),4) for x in tdfix(q,b,spread(q,np.maximum(X(q)@b,.02),'atd'))]
    z=pd.concat(z);z=z[z.y!=z.line];wk=z.week.max()
    # honest test: learn on earlier weeks, grade the later ones
    half=wk//2;k=learn(z[z.week<=half]);te=z[z.week>half].copy();te['p']=believe(te,k);y=te[te.m.isin(YARDS)&(te.p!=.5)];right=np.where(y.p>.5,y.over,1-y.over)
    test=dict(n=int(len(y)),right=round(100*float(right.mean()),1),pm=round(196*(.25/len(y))**.5,1),said=round(100*float(np.maximum(y.p,1-y.p).mean()),1),our=round(float(abs(z.mu-z.y)[z.m.isin(YARDS)].mean()),1),line=round(float(abs(z.line-z.y)[z.m.isin(YARDS)].mean()),1),all=int(len(z)),td=tdt,weeks=int(wk))
    c=te[~te.m.isin(YARDS)];print('later weeks, count props, said -> hit',[(f'{100*c.p[(c.p>=a)&(c.p<b)].mean():.0f}->{100*c.over[(c.p>=a)&(c.p<b)].mean():.0f}',int(((c.p>=a)&(c.p<b)).sum())) for a,b in((0,.4),(.4,.5),(.5,.6),(.6,1)) if ((c.p>=a)&(c.p<b)).sum()>20])
    K_=learn(z);print(test);print(K_)
    ids=espn_ids();cur=d[d.season==2026];P={}
    for pid,x in cur.groupby('player_id'):
        if pid not in ids: continue
        r=x.iloc[-1];e={};lg={}
        for m,(col,ps,mn) in MK.items():
            if r.position not in ps: continue
            n,v=pl.get((pid,m),(0.,0.))
            if n<1.5: continue
            v=(v+K*pos[m,r.position])/(n+K)
            if v>=mn*.8: e[m]=round(float(v),2);lg[m]=[int(q) for q in x[col]]
        if e: P[ids[pid]]=[r.player_display_name,r.team,r.position,e,lg]
    opp={}
    for (tm,m,p),(n,v) in df.items():
        a=al[m,p];opp.setdefault(tm,{})[f'{m}{p}']=round(float((v+5*a)/(n+5)/a),3)
    out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','props.json')
    json.dump(dict(w=W,k=K_,test=test,players=P,opp=opp),open(out,'w'),separators=(',',':'));print(len(P),'players',os.path.getsize(out)//1024,'KB')
