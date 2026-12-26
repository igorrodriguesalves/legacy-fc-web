// Existe proposta livre (blocked vazio) que troca de contrato com multa maior que o caixa? node tools/integ/prova-multa.mjs <raiz>
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const sim = await import(pathToFileURL(root + '/js/sim/index.js').href);
const { start } = await import(pathToFileURL(root + '/tests/helpers.mjs').href);
const week = (s) => { if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) throw new Error(r.reason); };
let seen = 0, withPenalty = 0, bad = [], refused = 0, silent = [];
for (let i = 0; i < 40; i++) {
  const s = start(`multa${i}`);
  for (let n = 0; n < 34; n++) {
    if (s.season.over) sim.startNextSeason(s);
    for (const o of sim.sponsorOffers(s)) if (!o.blocked && !o.replaces && n % 3 === 0) sim.acceptSponsor(s, o.id);
    week(s);
    for (const money of [s.club.money, -4000, 0, 50]) {
      const t = JSON.parse(JSON.stringify(s)); t.club.money = money;
      for (const o of sim.sponsorOffers(t)) {
        seen++;
        if (o.replaces && o.penalty > 0) withPenalty++;
        if (!o.blocked && o.replaces && o.penalty > 0 && o.penalty > t.club.money) bad.push(`${i}/${n}: ${o.id} multa ${o.penalty} caixa ${t.club.money}`);
        if (!o.blocked) { const u = JSON.parse(JSON.stringify(t)); const r = sim.acceptSponsor(u, o.id); if (!r.ok) { refused++; if (!r.reason) silent.push(`${i}/${n}: ${o.id}`); else if (refused < 6) console.log('  livre mas recusada:', o.id, '|', r.reason, '| caixa', money, '| multa', o.penalty, '| troca', !!o.replaces, '| partida', !!u.match, '| fim', u.season.over); } }
      }
    }
  }
}
console.log(`propostas vistas: ${seen}; com troca e multa: ${withPenalty}; livres com multa maior que o caixa: ${bad.length}; livres que o comando recusa: ${refused}; recusas sem motivo: ${silent.length}`);
for (const b of bad.slice(0, 8)) console.log('  ', b);
