import numpy as np,pandas as pd
from scipy.stats import norm
from scipy.special import logit
import os; S=os.environ['NFL_WORK']
g=pd.read_pickle(S+'/feat.pkl')
d=g[(g.season>=2013)&g.home_score.notna()&g.spread_line.notna()&g.home_moneyline.notna()&g.home_spread_odds.notna()&g.over_odds.notna()].copy()
d['m']=d.home_score-d.away_score;d['t']=d.home_score+d.away_score
dec=lambda o:np.where(o>0,1+o/100,1+100/np.abs(o))
for a,b,n in(('home_moneyline','away_moneyline','ml'),('home_spread_odds','away_spread_odds','sp'),('over_odds','under_odds','ou')):
    x=1/dec(d[a].values);y=1/dec(d[b].values);d['p_'+n]=x/(x+y);d['vig_'+n]=x+y-1
    # power method
    lo=np.full(len(d),.5);hi=np.full(len(d),3.)
    for _ in range(50):
        k=(lo+hi)/2;s=x**k+y**k;lo=np.where(s>1,k,lo);hi=np.where(s>1,hi,k)
    d['q_'+n]=x**k
d['r_diff']=d.r_margin-d.spread_line; d['r_tdiff']=d.r_total-d.total_line
MF=['r_diff','off','dfn','scheme','inj_o','inj_d','qb','bqb','rest','stakes']
TF=['r_tdiff','off_sum','dfn_sum','scheme_sum','inj_o_sum','inj_d_sum','qb_sum','bqb_sum','pr_sum','wnd','cold','dead','div']
LL=lambda p,y:-(y*np.log(p)+(1-y)*np.log(1-p))
def ridge(X,y,lam): return np.linalg.solve(X.T@X+lam*np.eye(X.shape[1]),X.T@y)
def fit(tr,F,res,lam):
    mu=tr[F].mean().values;sd=tr[F].std().values;return mu,sd,ridge((tr[F].values-mu)/sd,tr[res].values,lam)
from scipy.optimize import lsq_linear
RAW={'rm':'m','rt':'t'};SWAP={'r_diff':'r_margin','r_tdiff':'r_total'}
def fit_signed(tr,F,res,lam):
    # each factor may only push the same way it moves real scores
    mu=tr[F].mean().values;sd=tr[F].std().values;X=(tr[F].values-mu)/sd
    sg=np.array([np.sign(np.corrcoef(tr[SWAP.get(f,f)],tr[RAW[res]])[0,1]) for f in F])
    A=np.r_[X*sg,np.sqrt(lam)*np.eye(len(F))];y=np.r_[tr[res].values-tr[res].mean(),np.zeros(len(F))]
    return mu,sd,lsq_linear(A,y,bounds=(0,np.inf)).x*sg
CAP=1.0
def pred(te,F,w): return (te[F].values-w[0])/w[1]@w[2]
d['rm']=d.m-d.spread_line;d['rt']=d.t-d.total_line
if __name__=='__main__':
    print('n',len(d),'avg vig',d[['vig_ml','vig_sp','vig_ou']].mean().round(4).to_dict())
    w=d.m!=0
    print('ML logloss mult %.5f power %.5f'%(LL(d.p_ml[w],(d.m[w]>0)).mean(),LL(d.q_ml[w],(d.m[w]>0)).mean()))
    print('sd resid margin %.2f total %.2f'%(d.rm.std(),d.rt.std()),'mean',round(d.rm.mean(),2),round(d.rt.mean(),2))
    for lo,hi in((2017,2019),(2020,2026)):
        print('seasons',lo,hi)
        for lam in(300,1000,3000,10000,30000,1e9):
            o=[]
            for s in range(lo,hi+1):
                tr=d[d.season<s];te=d[d.season==s].copy()
                te['nm']=pred(te,MF,fit(tr,MF,'rm',lam));te['nt']=pred(te,TF,fit(tr,TF,'rt',lam));o.append(te)
            o=pd.concat(o);z=lambda p,n,sd:norm.cdf(norm.ppf(p)+n/sd)
            a=o.m!=0;b=o.rm!=0;c=o.rt!=0
            r=[]
            for p,n,sd,y,k in((o.q_ml,o.nm,12.8,o.m>0,a),(o.q_sp,o.nm,12.8,o.rm>0,b),(o.q_ou,o.nt,13.2,o.rt>0,c)):
                r.append((LL(z(p,n,sd)[k],y[k]).mean()-LL(p[k],y[k]).mean())*1000)
            # bet when edge shows
            ev=[]
            for p,n,sd,y,k,A,B in((o.q_sp,o.nm,12.8,o.rm>0,b,'home_spread_odds','away_spread_odds'),(o.q_ou,o.nt,13.2,o.rt>0,c,'over_odds','under_odds'),(o.q_ml,o.nm,12.8,o.m>0,a,'home_moneyline','away_moneyline')):
                P=z(p,n,sd);dh=dec(o[A].values);da=dec(o[B].values)
                for pr,dd,yy in((P,dh,y),(1-P,da,~y)):
                    q=(pr*dd>1.0)&k; ev+=list(np.where(yy[q],dd[q]-1,-1))
            print(f'lam {lam:>12.0f} dLL x1000 ml {r[0]:6.2f} sp {r[1]:6.2f} ou {r[2]:6.2f} | sd nudge m {o.nm.std():.2f} t {o.nt.std():.2f} | bets with edge {len(ev)} roi {np.mean(ev) if ev else 0:.3f} +-{(np.std(ev)/max(1,len(ev))**.5) if ev else 0:.3f}')
