// Checks our same game price guess against real DraftKings parlays printed in game previews (November and December 2026).
// Tags: bp BettingPros, sbr Sportsbook Review, an Action Network, dkn DraftKings Network. A * means some leg prices weren't shown, so -110 is assumed.
// Leg: [who, stat, line, price, 1 if under]. who: h or a for home or away, then position and number. Game: home margin, total.
// Usage: node tools/check-price.js [write]  (write saves the result into data/test.json for the app)
const fs = require('fs'), at = f => __dirname + '/../' + f; global.Props = require(at('src/props.js')); global.Engine = require(at('src/engine.js')); global.Sim = require(at('src/sim.js'));
const Pool = require(at('src/pool.js')), R = JSON.parse(fs.readFileSync(at('data/props.json'))), L = JSON.parse(fs.readFileSync(at('data/links.json'))), W = R.w, dec = Engine.dec;
const P=[
['LAR@SEA bp',3.5,40.5,415,[['aQB1','py',208.5,-111,1],['hQB1','py',221.5,-112,1],['hTE1','rcy',20.5,-109]]],
['LAR@SEA sbr',3.5,40.5,410,[['','ou',40.5,-116,1],['aTE1','rec',3.5,-129],['aQB1','pint',.5,-166]]],
['LAR@SEA an',3.5,40.5,791,[['aQB1','pint',.5,-160],['aTE2','rcy',27.5,-109],['hTE1','atd',.5,185]]],
['MIN@NE bp',-4.5,39.5,850,[['aRB1','atd',.5,180],['aRB2','rcy',9.5,-118],['aTE1','rcy',44.5,-109]]],
['KC@CIN sbr',-2.5,48.5,550,[['','ou',48.5,-106,1],['aQB1','ry',13.5,-111],['hRB1','ry',28.5,-108,1]]],
['DAL@SEA bp',6.5,51.5,490,[['hWR1','rcy',99.5,-172],['hWR1','atd',.5,-180],['hRB1','ry',69.5,-172],['aRB1','ry',58.5,-113,1]]],
['DAL@SEA sbr',6.5,51.5,550,[['hWR1','rcy',112.5,-113],['hRB2','ry',19.5,-110],['aQB1','py',252.5,-112]]],
['DAL@SEA an*',6.5,51.5,264,[['','ou',51.5,-110],['hQB1','py',244.5,-110],['hWR1','rcy',114.5,-111]]],
['NE@KC bp',10.5,38.5,500,[['hWR1','rcy',39.5,-120],['aTE1','rcy',29.5,111],['aRB1','rec',2.5,-169]]],
['NE@KC sbr*',10.5,38.5,500,[['h','sp',-10.5,-110],['hRB2','rcy',13.5,-110],['aQB1','ry',13.5,-110]]],
['NE@KC an',10.5,38.5,350,[['h','sp',-10.5,-110],['hQB1','py',225.5,-110],['hWR2','rcy',19.5,-110]]],
['DET@MIN sbr',3.5,45.5,575,[['aRB1','ry',84.5,-111],['','ou',45.5,-102,1],['hRB1','rcy',15.5,-117]]],
['SEA@PHI an',-11.5,39.5,400,[['a','sp',-11.5,-108],['aWR1','rcy',100.5,-111],['hRB1','ry',46.5,-115,1]]],
['KC@LAR bp',-2.5,43.5,224,[['a','sp',-2.5,-106],['hTE1','rec',3.5,-141,1],['hQB1','ptd',1.5,-208,1]]],
['KC@LAR sbr',-2.5,42.5,440,[['h','sp',2.5,-113],['','ou',42.5,-102,1],['hRB1','ry',70.5,-110]]],
['KC@LAR an',-1.5,42.5,1800,[['a','sp',-1.5,-108],['','ou',42.5,-118],['aRB1','ry',62.5,-110],['aWR1','rcy',36.5,-110],['hRB1','ry',70.5,-110]]],
['CHI@GB an',-7,48.5,254,[['','ou',48.5,-115,1],['aRB1','ry',47.5,-112]]],
['HOU@PHI an',-7,35.5,151,[['a','ml',0,-338],['','ou',35.5,-107,1]]],
['BUF@GB sbr',-2.5,51.5,460,[['','ou',51.5,-111,1],['hWR1','rcy',73.5,-114,1],['hTE1','rcy',31.5,-109]]],
['BUF@GB an',-2.5,51.5,502,[['aRB1','ry',95,-111],['hQB1','pint',.5,-144],['aQB1','pa',29.5,-115,1]]],
['KC@BUF sbr',3,45.5,575,[['','ou',45.5,-107,1],['hRB1','ry',87.5,-112],['aQB1','ry',12.5,-116]]],
['CHI@DET sbr',-1.5,55.5,750,[['','ou',55.5,-115,1],['aTE1','rcy',53.5,-112],['aWR1','rec',3.5,115]]],
['CHI@DET an',-1.5,55.5,415,[['a','sp',-1.5,-110],['aQB1','py',259.5,-111],['aWR2','rcy',61.5,-112]]],
['LV@CLE sbr',4.5,37.5,525,[['h','sp',-4.5,-105],['hTE1','rec',4.5,-119],['aQB1','py',190.5,-113,1]]],
['BUF@DEN dkn',-3,52.5,158,[['a','ml',0,-183],['aRB1','ry',79.5,-169],['aWR1','rcy',24.5,-387]]],
['LAR@SEA dkn',3.5,40.5,2900,[['h','ml',0,-192],['hQB1','ptd',1.5,118],['hQB1','pint',.5,121,1],['hWR2','atd',.5,400],['hWR3','rcy',17.5,-108,1]]],
['LAR@SEA dkn2',3.5,40.5,850,[['aRB1','atd',.5,100],['aRB1','ry',99.5,254],['aQB1','pa',32.5,-106,1],['a','ml',0,161]]],
['SF@LAC dkn',-10.5,50.5,900,[['a','ml',0,-650],['aTE1','rec',4.5,-153,1],['aTE1','atd',.5,135],['aWR1','rcy',56.5,-111,1],['aRB2','ra',7.5,-110,1]]],
['SF@LAC bp',-10.5,50.5,675,[['h','sp',10.5,-110],['hQB1','py',219.5,-109],['aQB1','ptd',2.5,131]]],
['MIN@NE an',-4.5,39.5,700,[['h','sp',4.5,-101],['','ou',39.5,-112],['hQB1','py',176.5,-113],['hTE1','rcy',18.5,-116]]],
['PIT@JAX an',6,37.5,410,[['h','sp',-6,-112],['hQB1','py',228.5,-111],['aRB2','ry',29.5,-110,1]]],
['PIT@JAX bp',6,37.5,445,[['hWR1','rcy',49.5,-130],['aWR1','rcy',39.5,-125],['aRB1','ry',52.5,-111,1]]],
['BUF@GB bp',-2.5,51.5,425,[['hQB1','py',249.5,-164],['hWR1','rcy',59.5,-194],['aQB1','ry',24.5,-189],['aRB1','ry',94.5,-111]]],
['CAR@TB sbr',3.5,43.5,650,[['aQB1','py',233.5,-113],['','ou',43.5,-109,1],['aRB1','ry',64.5,-111,1]]]];
const MU={QB:{py:225,pc:21,pa:33,ptd:1.5,pint:.7,ry:15,atd:.12},RB1:{ry:65,ra:15,rec:2.8,rcy:19,atd:.55},RB2:{ry:25,ra:6,rec:1.8,rcy:13,atd:.25},WR1:{rec:5.5,rcy:70,atd:.42},WR2:{rec:3.8,rcy:45,atd:.27},TE1:{rec:3.6,rcy:36,atd:.25},TE2:{rec:2.2,rcy:22,atd:.15},WR3:{rec:2.5,rcy:28,atd:.18}};
const out = []; for (const [name, m, t, price, legs] of P) {
  const ps = []; for (const s of ['h', 'a']) for (const k of ['QB1', 'RB1', 'RB2', 'WR1', 'WR2', 'WR3', 'TE1', 'TE2']) ps.push({ id: s + k, pos: k.slice(0, 2), home: s === 'h', mu: { ...(MU[k] || MU[k.slice(0, 2)]) }, at: {} });
  const imp = legs.map(l => 1 / dec(l[3])), p = imp.map(i => i ** (1 / .9)); legs.forEach(([s, k, line, , u], i) => { if (['sp', 'ou', 'ml'].includes(k)) return; const x = ps.find(q => q.id === s); x.mu[k] = Sim.solve(line, u ? 1 - p[i] : p[i], W[k], x.mu[k] || line); x.at[k] = line; });
  const g = Sim.play(L, W, ps, m, t, 7), side = (z, c, over) => Sim.bits(j => over ? z[j] > c : z[j] < c);
  const ls = legs.map(([s, k, line, , u], i) => { const b = k === 'ou' ? side(g.zt, Sim.inv(u ? p[i] : 1 - p[i]), !u) : k === 'sp' || k === 'ml' ? side(g.zm, Sim.inv(s === 'h' ? 1 - p[i] : p[i]), s === 'h') : side(g.v[s + k], line, !u); return { game: 1, b, p: Sim.count(b) / Sim.N, imp: imp[i] }; });
  const z = Pool.rate(ls); out.push({ name, n: legs.length, price, guess: Engine.amer(z.d), raw: z.raw, dk: 1 / dec(price), link: z.link });
}
for (const o of out) console.log(o.name.padEnd(14), o.n + ' legs', ('+' + o.price).padStart(6), ' our guess', ('+' + o.guess).padStart(6), ' link', o.link.toFixed(2));
const e = out.map(o => Math.log((1 / dec(o.guess)) / o.dk)), a = e.map(Math.abs).sort((x, y) => x - y), best = out.reduce((s, o) => s + Math.log(o.raw) * Math.log(o.dk), 0) / out.reduce((s, o) => s + Math.log(o.raw) ** 2, 0);
console.log(`${out.length} parlays. Middle miss ${(100 * a[a.length >> 1]).toFixed(0)}%, typical ${(100 * Math.sqrt(e.reduce((s, x) => s + x * x, 0) / e.length)).toFixed(0)}%, lean ${(100 * e.reduce((s, x) => s + x, 0) / e.length).toFixed(1)}%. Best SAME ${best.toFixed(3)}`);
if (process.argv[2] === 'write') { const f = at('data/test.json'), t = JSON.parse(fs.readFileSync(f)); t.price = { n: out.length, mid: Math.round(100 * a[a.length >> 1]), eg: [1, -1].map(s => Engine.amer(1 / (100 / 600 * Math.exp(s * a[a.length >> 1])))) }; fs.writeFileSync(f, JSON.stringify(t)); console.log('saved', t.price); }
