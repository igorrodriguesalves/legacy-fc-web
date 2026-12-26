// Quantos dilemas comerciais aparecem em 30 semanas (mesma conta de tests/ligacao.test.mjs:166): node tools/integ/fila-com.mjs <raiz> [sementes=12]
import { pathToFileURL } from 'node:url';
const root = process.argv[2], N = +(process.argv[3] || 12);
const sim = await import(pathToFileURL(root + '/js/sim/index.js').href);
const { start } = await import(pathToFileURL(root + '/tests/helpers.mjs').href);
const week = (s) => { if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) throw new Error(r.reason); return r.report; };
const per = [], kinds = {}, all = {};
for (let i = 0; i < N; i++) {
  const s = start(`fila${i}`); let found = 0;
  for (let n = 0; n < 30; n++) {
    if (s.season.over) sim.startNextSeason(s);
    for (const o of sim.sponsorOffers(s)) if (!o.blocked && !o.replaces) sim.acceptSponsor(s, o.id);
    week(s);
    if (!s.pendingEvent) continue;
    const id = s.pendingEvent.id, fam = id.includes(':') ? id.split(':')[0] : 'comum';
    all[fam] = (all[fam] || 0) + 1;
    if (!id.startsWith('com:')) continue;
    found++; kinds[id] = (kinds[id] || 0) + 1;
    const r = sim.resolveEvent(s, n % 2); if (!r.ok) sim.resolveEvent(s, 1 - (n % 2));
  }
  per.push(found);
}
const first12 = per.slice(0, 12).reduce((a, b) => a + b, 0);
console.log(`por semente: ${per.join(' ')}`);
console.log(`12 primeiras (o teste): ${first12}; total em ${N}: ${per.reduce((a, b) => a + b, 0)} (${(per.reduce((a, b) => a + b, 0) / N).toFixed(2)} por campanha)`);
console.log('tipos comerciais:', JSON.stringify(kinds));
console.log('dilemas pendentes vistos, por família:', JSON.stringify(all));
