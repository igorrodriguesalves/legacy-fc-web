// O conselho do auxiliar fala em dispensa para quem chegou sem clube, e em venda para os outros: node tools/integ/prova-dispensa.mjs <raiz>
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const sim = await import(pathToFileURL(root + '/js/sim/index.js').href);
const { assistantCheck } = await import(pathToFileURL(root + '/js/ui/screens/tutor-check.js').href);
const { start } = await import(pathToFileURL(root + '/tests/helpers.mjs').href);
let seen = 0, bad = [];
for (let i = 0; i < 12; i++) {
  const s = start(`dispensa${i}`);
  for (let n = 0; n < 4; n++) { if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0); sim.autoLineup(s); sim.quickSim(s); }
  for (const p of s.squad.filter((x) => !x.temp && !x.loan)) {
    for (const free of [false, true]) {
      const t = JSON.parse(JSON.stringify(s)); const q = t.squad.find((x) => x.id === p.id); if (free) q.freeAgent = true; else delete q.freeAgent;
      const w = assistantCheck(t, { kind: 'sell', playerId: p.id }, sim); if (!w) continue;
      for (const x of [w, ...(w.outros || [])]) {
        seen++; const text = [x.titulo, x.porque, x.faca, x.acao, x.label, ...Object.values(x).filter((v) => typeof v === 'string')].join(' | ');
        const sells = /\bvend/i.test(text), frees = /\bdispens/i.test(text);
        if (free ? sells || !frees : frees) bad.push(`${free ? 'sem clube' : 'do clube'}: ${text.slice(0, 260)}`);
      }
    }
  }
}
console.log(`avisos de saída conferidos: ${seen}; com a palavra errada: ${bad.length}`); for (const b of bad.slice(0, 6)) console.log('  ', b);
const w = (() => { const s = start('dispensa0'); const p = s.squad.find((x) => s.lineup.starters.includes(x.id) && x.pos === 'GK'); p.freeAgent = true; return assistantCheck(s, { kind: 'sell', playerId: p.id }, sim); })();
console.log('exemplo (goleiro titular que chegou sem clube):', JSON.stringify(w).slice(0, 420));
process.exit(bad.length ? 1 : 0);
