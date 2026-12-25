# How stats in the same game move together (a QB's yards and his receiver's yards, for example).
# Measured on 2017-2025, so this season stays clean for testing. Writes data/links.json.
import os,json,sys
import numpy as np,pandas as pd
import props as P,features as F
from scipy.stats import norm,nbinom
S=P.S;rng=np.random.default_rng(7)
def latent(q,mu,s,m):
    """Each result as a normal score against what we expected, and how much the whole-number steps blur it."""
    y=q.y.values.astype(float)
    if m in P.SHAPE:
        hi=1-P.over(y-.5,mu,s,m);hi2=1-P.over(y+.5,mu,s,m)
    else: n=1/s['phi'];hi=nbinom.cdf(y-1,n,n/(n+mu));hi2=nbinom.cdf(y,n,n/(n+mu))
    a,b=np.clip(np.minimum(hi,hi2),1e-4,.9998),np.clip(np.maximum(hi,hi2),2e-4,.9999);b=np.maximum(b,a+1e-5)
    mean=(norm.pdf(norm.ppf(a))-norm.pdf(norm.ppf(b)))/(b-a)
    return mean,float(np.mean(mean**2))
W={}
def scores(t):
    out=[];R={}
    for m in P.MK:
        q=t[t.m==m];tr=q[q.season<2026];b=P.fit(tr);s=P.spread(tr,np.maximum(P.X(tr)@b,.02),m);W[m]=dict(b=[float(x) for x in b],**s);mu=np.maximum(P.X(q)@b,.02)
        z,r=latent(q,mu,s,m);q=q.assign(z=z,mu=mu)
        for p,x in q.groupby('pos'): R[m+p]=float((x.z**2).mean())
        out.append(q)
    return pd.concat(out),R
def games():
    g=F.load_games();g=g[(g.season>=2017)&g.home_score.notna()].copy();g['M']=(g.home_score-g.away_score-g.spread_line);g['T']=(g.home_score+g.away_score-g.total_line);return g.set_index('game_id')
if __name__=='__main__':
    pk=f'{S}/built.pkl'
    if os.path.exists(pk) and '--fresh' not in sys.argv: t,d=pd.read_pickle(pk)
    else: t,_,_,_,_,d=P.build();pd.to_pickle((t,d),pk)
    z,R=scores(t);g=games();sm,st=float(g['M'].std()),float(g['T'].std())
    team=d.drop_duplicates(['game_id','player_id']).set_index(['game_id','player_id']).team
    z['team']=[team.get(k) for k in zip(z.game,z.pid)];z=z[z.game.isin(g.index)];z['k']=z.m+z.pos
    home=g.home_team.to_dict();keys=sorted(z.k.unique());ix={k:i for i,k in enumerate(keys)};n=len(keys)
    A={r:np.zeros((n,n)) for r in 'sto'};N={r:np.zeros((n,n)) for r in 'sto'};G=np.zeros((n,2));GN=np.zeros(n)
    for gid,x in z[z.season<2026].groupby('game'):
        v=x.z.values;k=x.k.map(ix).values;pid=x.pid.values;tm=x.team.values
        q=g.loc[gid];sgn=np.where(tm==home[gid],1,-1)
        np.add.at(G,k,np.c_[v*sgn*q['M']/sm,v*q['T']/st]);np.add.at(GN,k,1)
        i,j=np.triu_indices(len(v),1);same=pid[i]==pid[j];mate=(tm[i]==tm[j])&~same
        for r,w in(('s',same),('t',mate),('o',~same&~mate)):
            a,b=k[i[w]],k[j[w]];pr=v[i[w]]*v[j[w]]
            np.add.at(A[r],(a,b),pr);np.add.at(N[r],(a,b),1);np.add.at(A[r],(b,a),pr);np.add.at(N[r],(b,a),1)
    rr=np.array([R[k] for k in keys]);out={'keys':keys,'sm':round(sm,2),'st':round(st,2)}
    for r in 'sto': out[r]=[[round(float(np.clip(A[r][i,j]/(N[r][i,j]+60)/(rr[i]*rr[j]),-.97,.97)),3) for j in range(n)] for i in range(n)]
    out['g']=[[round(float(np.clip(G[i,c]/(GN[i]+60)/rr[i],-.9,.9)),3) for c in(0,1)] for i in range(n)]
    json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','links.json'),'w'),separators=(',',':'))
    f=lambda r,a,b:out[r][ix[a]][ix[b]]
    print('blur',{k:round(R[k],2) for k in keys})
    for r,a,b in [('s','rcyWR','recWR'),('s','rcyWR','atdWR'),('s','ryRB','raRB'),('s','ryRB','atdRB'),('s','pyQB','ptdQB'),('s','pyQB','paQB'),('t','pyQB','rcyWR'),('t','pyQB','rcyTE'),('t','pyQB','ryRB'),('t','ptdQB','atdWR'),('t','rcyWR','rcyWR'),('t','ryRB','ryRB'),('o','pyQB','pyQB'),('o','pyQB','rcyWR'),('o','rcyWR','rcyWR'),('o','ryRB','ryRB')]: print(r,a,b,f(r,a,b))
    print('with own margin, total:',{k:out['g'][ix[k]] for k in('pyQB','ryRB','rcyWR','ptdQB','atdRB','raRB','paQB')},'sd',sm,st)
    # this season, for testing the whole thing in the app's own code
    L=P.lines();L=L[L.game.notna()&L.pid.notna()];ln={(a,b,m):v for a,b,m,v in zip(L.game,L.pid,L.m,L.line)};V=[]
    for gid,x in t[(t.season==2026)&t.game.isin(g.index)].groupby('game'):
        q=g.loc[gid];pl={}
        for r in x.itertuples():
            p=pl.setdefault(r.pid,dict(id=r.pid,t=team.get((gid,r.pid)),pos=r.pos,e={},o={},l={},y={}));p['e'][r.m]=round(r.e,3);p['o'][r.m]=round(r.opp,3);p['y'][r.m]=int(r.y);v=ln.get((gid,r.pid,r.m))
            if v is not None: p['l'][r.m]=v
        V.append(dict(id=gid,wk=int(q.week),h=q.home_team,a=q.away_team,lm=q.spread_line,lt=q.total_line,hs=int(q.home_score),as_=int(q.away_score),pl=list(pl.values())))
    # how much tighter results sit around a DraftKings line than around our own projection
    RUNG=dict(py=range(150,325,25),ry=range(10,110,10),rcy=range(10,110,10),pa=range(25,45,5),pc=(15,18,20,22,25,28),ra=(5,8,10,12,15,18,20));out['tight']={}
    for m,rg in RUNG.items():
        q=t[(t.m==m)&(t.season==2026)].merge(L[L.m==m][['game','pid','line']],on=['game','pid']);w=W[m];mu=np.maximum(P.X(q)@np.array(w['b']),.02);line=q.line.values;y=q.y.values
        p0=.5 if m in P.YARDS else float((y>line).mean());a=np.full(len(q),.01);b=np.maximum(mu,line)*6+3
        for _ in range(34): k=(a+b)/2;o=P.over(line,k,w,m)<p0;a=np.where(o,k,a);b=np.where(o,b,k)
        ml=(a+b)/2;at=lambda k,g:np.clip(P.over(np.maximum(line,1)*np.maximum((k-.5)/np.maximum(line,1),1e-3)**(1/g),ml,w,m),.01,.99)
        gs=[.7,.75,.8,.85,.9,.95,1];out['tight'][m]=gs[int(np.argmin([np.mean([-np.where(y>=k,np.log(at(k,g)),np.log(1-at(k,g))).mean() for k in rg]) for g in gs]))]
    print('tightening',out['tight'])
    json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','links.json'),'w'),separators=(',',':'))
    q=t[(t.m=='atd')&(t.season<2026)];W['atd']['fix']=[float(x) for x in P.tdfix(q,np.array(W['atd']['b']),W['atd'])]
    base={m:float((x.y>x.line).mean()) for m,x in t[t.season==2026].merge(L.rename(columns={'line':'line'})[['game','pid','m','line']],on=['game','pid','m']).groupby('m')};print('over rate at the DraftKings line',{k:round(v,3) for k,v in base.items()})
    json.dump(dict(w=W,base=base,games=V),open(f'{S}/season.json','w'));print(len(V),'games to test on,',sum(len(p['l']) for v in V for p in v['pl']),'DraftKings lines')
