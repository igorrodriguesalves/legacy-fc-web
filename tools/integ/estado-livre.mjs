// Estado com um reserva que chegou sem clube (player.freeAgent), pela simulação: node tools/integ/estado-livre.mjs <raiz> > pacote.json
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [root = '.'] = process.argv.slice(2);
const sim = await import(pathToFileURL(resolve(root, 'js/sim/index.js')).href);
const s = sim.newGame({ clubName: 'Ribeirão das Antas', shortName: 'RDA', colors: { primary: '#0b7a80', secondary: '#f2c14e' }, seed: 'integ-livre' });
const answer = () => { for (let g = 0; g < 6 && s.pendingEvent; g++) if (!s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)) throw new Error('dilema sem saída'); };
for (let i = 0; i < 3; i++) { answer(); sim.autoLineup(s); sim.quickSim(s); } answer();
// A regra marca quem o auxiliar traz para completar o elenco. Aqui, um reserva recebe a mesma marca.
const p = s.squad.filter((x) => !s.lineup.starters.includes(x.id) && !x.temp && !x.loan && x.pos !== 'GK').sort((a, b) => b.value - a.value)[0];
p.freeAgent = true;
console.error(`${p.nick} (${p.id}): valor ${p.value}, venda ${sim.sellPrice(s, p.id)}, contrato: ${sim.contractInfo(s, p.id)?.text}`);
process.stdout.write(JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(s) }));
