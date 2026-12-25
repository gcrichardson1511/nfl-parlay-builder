import pandas as pd,numpy as np,re,sys
import os; S=os.environ['NFL_WORK']
MAP={'OAK':'LV','SD':'LAC','STL':'LA'}
def load_games():
    g=pd.read_csv(f'{S}/data/games.csv',low_memory=False)
    for c in('home_team','away_team'): g[c]=g[c].replace(MAP)
    return g.sort_values(['gameday','gametime','game_id']).reset_index(drop=True)
def ratings(g,k=.05,carry=.65,hfa=2.0,cap=24,kl=.004,snap=False):
    O={};D={};L=21.5;H=hfa;season=None;out=[]
    for r in g.itertuples():
        if r.season!=season:
            season=r.season
            for t in O: O[t]*=carry;D[t]*=carry
        h,a=r.home_team,r.away_team
        for t in(h,a): O.setdefault(t,0.);D.setdefault(t,0.)
        hf=0 if r.location=='Neutral' else H
        eh=L+O[h]-D[a]+hf/2; ea=L+O[a]-D[h]-hf/2
        out.append((eh-ea,eh+ea))
        if r.home_score==r.home_score:
            m=r.home_score-r.away_score; t=r.home_score+r.away_score
            m=np.sign(m)*min(abs(m),cap); hs=(t+m)/2; as_=(t-m)/2
            x=hs-eh; y=as_-ea
            O[h]+=k*x;D[a]-=k*x;O[a]+=k*y;D[h]-=k*y
            L+=kl*(x+y)/2; H+=kl*(x-y)*(hf>0)
    if snap: return out,(O,D,L,H)
    return out
def norm(s):
    s=re.sub(r"[^a-z ]","",str(s).lower().replace('-',' ')); return re.sub(r"\b(jr|sr|ii|iii|iv|v)\b","",s).replace(' ','')
def epa_tables(g):
    t=pd.concat([pd.read_csv(f'{S}/hist/team_{y}.csv',low_memory=False) for y in range(2012,2027)])
    t['team']=t.team.replace(MAP);t['opponent_team']=t.opponent_team.replace(MAP)
    t=t.copy();t['db']=t.attempts+t.sacks_suffered
    keep=t[['season','week','team','opponent_team','db','passing_epa','carries','rushing_epa']].fillna(0)
    lk={(r.season,r.week,r.team):r for r in keep.itertuples()}
    return lk
class Ew:
    """decayed sums, pulled toward league average by a fixed number of pretend plays"""
    def __init__(s,prior): s.n=0.;s.v=0.;s.p=prior
    def add(s,n,v,dec): s.n=s.n*dec+n;s.v=s.v*dec+v
    def fade(s,c): s.n*=c;s.v*=c
    def get(s,lg): return (s.v+lg*s.p)/(s.n+s.p)
def build():
    g=load_games()
    rt=ratings(g); g['r_margin']=[x[0] for x in rt];g['r_total']=[x[1] for x in rt]
    lk=epa_tables(g)
    inj=pd.concat([pd.read_csv(f'{S}/hist/inj_{y}.csv',low_memory=False) for y in range(2012,2027)])
    inj['team']=inj.team.replace(MAP);inj=inj[inj.report_status.isin(['Out','Doubtful'])]
    outs={}
    for r in inj.itertuples(): outs.setdefault((r.season,r.week,r.team),{})[norm(r.full_name)]=r.position
    sn=pd.concat([pd.read_csv(f'{S}/hist/snap_{y}.csv',low_memory=False) for y in range(2013,2027)])
    sn['team']=sn.team.replace(MAP)
    snaps={}
    for r in sn.itertuples(): snaps.setdefault((r.season,r.week,r.team),[]).append((norm(r.player),r.position,r.offense_pct,r.defense_pct))
    g=g[g.season>=2012].reset_index(drop=True)
    st={};hist={};lastqb={};season=None;rows=[];W={}
    lgp,lgr=.02,-.04
    for r in g.itertuples():
        if r.season!=season:
            season=r.season;W={}
            for t in st:
                for q in st[t].values(): q.fade(.35)
            hist={t:{k:v[-2:] for k,v in p.items()} for t,p in hist.items()}
        f={}
        rec={}
        for side,t,o in(('h',r.home_team,r.away_team),('a',r.away_team,r.home_team)):
            s=st.setdefault(t,{k:Ew(p) for k,p in(('po',150),('ro',120),('pd',150),('rd',120),('pr',120))})
            f[side]=dict(po=s['po'].get(lgp),ro=s['ro'].get(lgr),pd=s['pd'].get(lgp),rd=s['rd'].get(lgr),pr=s['pr'].get(.58))
            o_l=d_l=q_l=0.
            for n,pos in outs.get((r.season,r.week,t),{}).items():
                h=hist.get(t,{}).get(n)
                if h:
                    a=np.mean([x[0] for x in h]);b=np.mean([x[1] for x in h])
                    if pos=='QB': q_l+=a
                    else: o_l+=a;d_l+=b
            f[side].update(inj_o=o_l,inj_d=d_l,inj_q=q_l)
            qb=getattr(r,('home' if side=='h' else 'away')+'_qb_name')
            l=lastqb.get(t,[]); main=max(reversed(l),key=l.count) if l else None
            f[side]['bqb']=float(main is not None and qb==qb and qb!=main and len(l)>=4)
            f[side]['rest']=getattr(r,('home' if side=='h' else 'away')+'_rest')
        # stakes, from records so far
        alive={}
        for t in(r.home_team,r.away_team): alive[t]=1.
        if r.game_type=='REG' and W:
            ng=16 if r.season<2021 else 17; seeds=6 if r.season<2020 else 7
            AFC={'BAL','BUF','CIN','CLE','DEN','HOU','IND','JAX','KC','LAC','LV','MIA','NE','NYJ','PIT','TEN'}
            for t in(r.home_team,r.away_team):
                w,n=W.get(t,(0,0)); conf=[W.get(x,(0,0)) for x in st if (x in AFC)==(t in AFC) and x!=t]
                if len(conf)<15: continue
                if sum(cw>w+ng-n for cw,cn in conf)>=seeds: alive[t]=0.
                elif sum(cw+ng-cn>=w for cw,cn in conf)<seeds: alive[t]=.5
        F=lambda s,o:(s['pr']*(s['po']+o['pd'])+(1-s['pr'])*(s['ro']+o['rd']))
        style=lambda s,o:(s['pr']-.58)*((o['pd']-lgp)-(o['rd']-lgr))
        h,a=f['h'],f['a']
        out=r.roof in('outdoors','open')
        rows.append(dict(game_id=r.game_id,
          off=(.58*h['po']+.42*h['ro'])-(.58*a['po']+.42*a['ro']), dfn=(.58*a['pd']+.42*a['rd'])-(.58*h['pd']+.42*h['rd']),
          scheme=style(h,a)-style(a,h),
          inj_o=a['inj_o']-h['inj_o'],inj_d=a['inj_d']-h['inj_d'],qb=a['inj_q']-h['inj_q'],bqb=a['bqb']-h['bqb'],
          rest=np.clip(h['rest']-a['rest'],-7,7),stakes=alive[r.home_team]-alive[r.away_team],
          div=float(r.div_game),
          off_sum=(.58*h['po']+.42*h['ro'])+(.58*a['po']+.42*a['ro']),dfn_sum=(.58*a['pd']+.42*a['rd'])+(.58*h['pd']+.42*h['rd']),
          scheme_sum=style(h,a)+style(a,h),inj_o_sum=a['inj_o']+h['inj_o'],inj_d_sum=a['inj_d']+h['inj_d'],qb_sum=a['inj_q']+h['inj_q'],bqb_sum=a['bqb']+h['bqb'],
          pr_sum=h['pr']+a['pr'],
          wnd=max(0,r.wind-10) if out and r.wind==r.wind else 0., cold=max(0,40-r.temp)/10 if out and r.temp==r.temp else 0.,
          dead=2-alive[r.home_team]-alive[r.away_team]))
        for t,o,qb in((r.home_team,r.away_team,r.home_qb_name),(r.away_team,r.home_team,r.away_qb_name)):
            x=lk.get((r.season,r.week,t))
            if x is not None and r.home_score==r.home_score:
                dec=.93
                st[t]['po'].add(x.db,x.passing_epa,dec);st[t]['ro'].add(x.carries,x.rushing_epa,dec);st[t]['pr'].add(x.db+x.carries,x.db,dec)
                st.setdefault(o,{k:Ew(p) for k,p in(('po',150),('ro',120),('pd',150),('rd',120),('pr',120))})
                st[o]['pd'].add(x.db,x.passing_epa,dec);st[o]['rd'].add(x.carries,x.rushing_epa,dec)
            for n,pos,op,dp in snaps.get((r.season,r.week,t),[]):
                q=hist.setdefault(t,{}).setdefault(n,[]);q.append((op,dp));del q[:-4]
            if qb==qb and r.home_score==r.home_score: lastqb[t]=(lastqb.get(t,[])+[qb])[-6:]
            if r.game_type=='REG' and r.home_score==r.home_score:
                w,n=W.get(t,(0,0)); m=(r.home_score-r.away_score)*(1 if t==r.home_team else -1); W[t]=(w+(m>0)+.5*(m==0),n+1)
    build.lastqb=lastqb
    return g.merge(pd.DataFrame(rows),on="game_id"),st,hist
if __name__=='__main__':
    g=load_games(); p=g[(g.season>=2003)&(g.season<=2012)]
    from concurrent.futures import ProcessPoolExecutor
    from functools import partial
    import itertools
    grid=list(itertools.product((.035,.05,.065,.08),(.5,.65,.8),(18,28)))
    gg=g[g.season<=2012]
    with ProcessPoolExecutor() as ex: res=list(ex.map(partial(_t:=ratings,gg),*zip(*[(k,c,2.4,cp) for k,c,cp in grid])))
    ix=(gg.season>=2003).values; m=(gg.home_score-gg.away_score).values[ix]; t=(gg.home_score+gg.away_score).values[ix]
    sc=[]
    for q,o in zip(grid,res):
        o=np.array(o)[ix]; sc.append((np.mean((o[:,0]-m)**2),np.mean((o[:,1]-t)**2),q))
    for x in sorted(sc)[:5]: print(x)
    print('best total',sorted(sc,key=lambda x:x[1])[:3])
    print('line mse',np.mean((gg.spread_line.values[ix]-m)**2),np.mean((gg.total_line.values[ix]-t)**2))
