const E=require('../src/engine.js'),rows=require(process.argv[2]),fs=require('fs');
const target=+process.argv[3],adj=.965,cut=o=>E.amer(1+(E.dec(o)-1)*adj);
const wk={};for(const r of rows)(wk[r.s+'-'+r.w]??=[]).push(r);
let seed=11;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const W=[];let P=0,H=0,N=0;const pos={n:0,h:0,p:0,r:0};
for(const k in wk){const g=wk[k];if(g.length<6)continue;let r=0,n=0;
 for(let i=0;i<25;i++){const pick=i?g.filter(()=>rnd()<.6):g;if(pick.length<4)continue;
  const by=Object.fromEntries(pick.map(x=>[x.id,x]));
  const t=E.build(pick.map(x=>E.legs(x.id,{ml:x.ml.map(cut),sp:[x.sp[0],cut(x.sp[1]),cut(x.sp[2])],ou:[x.ou[0],cut(x.ou[1]),cut(x.ou[2])]},x.nm,x.nt)),{target});
  if(!t)continue;let d=1,ok=1;for(const l of t.legs){const x=by[l.game],z=E.grade(l,x.hs,x.as_);if(z===0)ok=0;if(z)d*=l.d;}
  P+=t.p;H+=ok;N++;r+=ok?d:0;n++;}
 if(n)W.push(r/n-1);}
const m=W.reduce((a,b)=>a+b)/W.length,se=Math.sqrt(W.reduce((a,b)=>a+(b-m)**2,0)/(W.length-1)/W.length);
console.log(JSON.stringify({target,weeks:W.length,built:N,said:+(100*P/N).toFixed(1),hit:+(100*H/N).toFixed(1),roi:+(100*m).toFixed(1),lo:+(100*(m-1.96*se)).toFixed(0),hi:+(100*(m+1.96*se)).toFixed(0)}));
