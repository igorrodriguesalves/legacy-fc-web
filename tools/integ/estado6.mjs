// Estados para conferir o estádio de 100 mil (nível 6) no jogo de verdade.
//   node tools/integ/estado6.mjs <tipo> <raiz> > pacote.json
// tipos: obra (Série A, nível 5 pronto, caixa para o Templo), casa6 (Templo pronto, próximo jogo em casa), titulo6 (Templo pronto, última rodada com o título na mão)
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [kind, root = '.'] = process.argv.slice(2);
const sim = await import(pathToFileURL(resolve(root, 'js/sim/index.js')).href);
const club = { clubName: 'Ribeirão das Antas', shortName: 'RDA', colors: { primary: '#0b7a80', secondary: '#f2c14e' } };
const start = (seed) => sim.newGame({ ...club, seed });

function answer(s) {
  for (let g = 0; g < 6 && s.pendingEvent; g++) if (!s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)) throw new Error('dilema sem saída: ' + s.pendingEvent.title);
}
function week(s) { answer(s); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) throw new Error(r.reason); }
function tune(s, ovr) {
  for (const p of s.squad) { p.ovr = Math.max(1, Math.min(99, ovr)); p.pot = Math.max(p.pot, p.ovr); p.energy = 95; p.injuredWeeks = 0; if ('suspended' in p) p.suspended = 0; if (p.contract) p.contract.seasons = 3; }
  sim.autoLineup(s);
}
function lastRound(s, ovr) {
  while (s.season.round < s.season.totalRounds - 1) { tune(s, ovr); week(s); }
  answer(s); tune(s, ovr); answer(s);
  s.club.money = Math.max(s.club.money, [40000, 120000, 5e5, 2e6, 8e6, 3e7][s.season.division]);
  return s;
}
const OVER = [70, 76, 82, 88, 95, 99];
function climb(s, division) {
  for (let y = 0; s.season.division < division; y++) {
    if (y > 24) throw new Error('não subiu até a divisão ' + division);
    lastRound(s, OVER[s.season.division]); week(s); answer(s);
    const r = sim.startNextSeason(s); if (!r.ok) throw new Error(r.reason);
    s.club.money = Math.max(s.club.money, 50000); answer(s);
  }
  return s;
}
const home = (s) => { const f = sim.nextFixture(s); return f && (f.isHome ?? f.homeId === sim.playerTeam(s).id); };
function built(s, level) { for (const id of Object.keys(s.buildings)) { const b = s.buildings[id]; b.buildWeeksLeft = 0; } s.buildings.stadium.level = level; const t = sim.playerTeam(s); if ('stadiumLevel' in t) t.stadiumLevel = level; return s; }

const KINDS = {
  obra: () => { const s = climb(start('integ-obra'), 5); for (let i = 0; i < 2; i++) week(s); answer(s); tune(s, 95); built(s, 5); s.club.money = 400000000; return s; },
  casa6: () => { const s = climb(start('integ-casa6'), 5); built(s, 6); for (let i = 0; i < 6 && !home(s); i++) { tune(s, 95); week(s); } answer(s); tune(s, 95); s.club.money = Math.max(s.club.money, 50000000); return s; },
  titulo6: () => {
    for (let k = 1; k <= 30; k++) {
      const s = climb(start('integ-titulo6-' + k), 5); built(s, 6); lastRound(s, 99); const t = sim.leagueTable(s);
      console.error(`semente ${k}: ${t.findIndex((r) => r.teamId === sim.playerTeam(s).id) + 1}º, ${t[0].pts} x ${t[1].pts}, em casa: ${home(s)}`);
      if (t[0].teamId === sim.playerTeam(s).id && t[0].pts - t[1].pts > 3 && home(s)) return s;
    }
    throw new Error('nenhuma semente chegou ao título em casa');
  },
};
if (!KINDS[kind]) { console.error('Tipos: ' + Object.keys(KINDS).join(', ')); process.exit(2); }
const state = KINDS[kind]();
const f = sim.nextFixture(state);
console.error(`${kind}: divisão ${state.season.division}, rodada ${state.season.round}/${state.season.totalRounds}, estádio ${state.buildings.stadium.level}, em casa: ${home(state)}, caixa ${state.club.money}, próxima: ${JSON.stringify(f).slice(0, 160)}`);
process.stdout.write(JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(state) }));
