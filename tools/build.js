// Puts everything into one file. Usage: node tools/build.js <folder with ESPN replies>
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), Live = require('../src/live.js');
const dir = process.argv[2], J = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const now = J('board.json'), next = J('next.json');
const saved = { at: fs.statSync(path.join(dir, 'board.json')).mtime.toISOString(), week: { type: now.season.type, week: now.week.number }, weeks: Live.weeks(now), board: [...Live.board(now), ...Live.board(next)], inj: Live.injuries(J('injuries.json')), clinch: Live.clinch(J('standings.json')), props: {} };
for (const g of saved.board) { const f = [1, 2].map(n => `props/${g.id}_${n}.json`).filter(f => fs.existsSync(path.join(dir, f))); if (g.state === 'pre' && f.length) saved.props[g.id] = Live.props(...f.map(J)); }
const safe = s => s.replace(/</g, '\\u003c');
const parts = { '/*CSS*/': R('src/style.css'), '/*MODEL*/': safe(R('data/model.json')), '/*PROPS*/': safe(R('data/props.json')), '/*LINKS*/': safe(R('data/links.json')), '/*TEST*/': safe(R('data/test.json')), '/*SIM*/': R('src/sim.js'), '/*POOL*/': R('src/pool.js'), '/*PROPJS*/': R('src/props.js'), '/*PRICES*/': R('src/prices.js'), '/*SAVED*/': safe(JSON.stringify(saved)), '/*ENGINE*/': R('src/engine.js'), '/*LIVE*/': R('src/live.js'), '/*FACTS*/': R('src/facts.js'), '/*APP*/': R('src/app.js') };
let h = R('src/page.html'); for (const k in parts) h = h.replace(k, () => parts[k]);
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), h); console.log('built', (h.length / 1024).toFixed(0) + ' KB', saved.board.length, 'games,', saved.inj.length, 'injuries,', Object.values(saved.props).reduce((n, x) => n + x.p.reduce((a, r) => a + r.ks.length, 0), 0), 'player numbers');
