const fs=require('fs');global.Engine=require('../src/engine.js');global.Live=require('../src/live.js');const Facts=require('../src/facts.js');
const M=JSON.parse(fs.readFileSync(__dirname+'/../data/model.json')),L=process.argv[2],J=f=>JSON.parse(fs.readFileSync(L+'/'+f));
const b=[...Live.board(J('board.json')),...Live.board(J('next.json'))],inj=Live.injuries(J('injuries.json')),clinch=Live.clinch(J('standings.json'));
const base=M.sched.map(s=>({id:s[0],type:2,week:s[2],date:s[3]+'T18:00Z',h:s[4],a:s[5],hs:s[6],as:s[7],neutral:!!s[8]})),m=new Map(base.map(g=>[g.id,g]));for(const g of b)m.set(g.id,{...m.get(g.id),...g});
const games=[...m.values()].sort((x,y)=>Date.parse(x.date)-Date.parse(y.date)),st=Facts.ratings(M,games);
const Z={};for(const g of b){if(g.state!=='pre'||!g.q)continue;const c=Facts.game(M,st,g,{inj,clinch,games});
 console.log(g.week,g.a+'@'+g.h,'nm',c.nm.toFixed(2),'nt',c.nt.toFixed(2),'| tot parts',M.w_t.names.map((n,i)=>n+':'+(((c.f[n]??M.w_t.mu[i])-M.w_t.mu[i])/M.w_t.sd[i]*M.w_t.b[i]).toFixed(2)).filter(x=>Math.abs(+x.split(':')[1])>.25).join(' '));
 for(const w of[M.w_m,M.w_t])w.names.forEach((n,i)=>{const v=c.f[n];if(v!=null)(Z[n]??=[]).push((v-w.mu[i])/w.sd[i])});}
console.log('\nlive inputs as z scores against training (mean should be near 0, spread near 1)');
for(const n in Z){const a=Z[n],mu=a.reduce((x,y)=>x+y)/a.length;console.log(n.padEnd(12),mu.toFixed(2),Math.sqrt(a.reduce((x,y)=>x+(y-mu)**2,0)/a.length).toFixed(2))}
