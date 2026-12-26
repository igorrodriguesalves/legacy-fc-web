// Estado com o próximo jogo em casa, de noite e com chuva: node tools/integ/estado-ceu.mjs <raiz> [divisão=3] > pacote.json
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [root = '.', div = '3'] = process.argv.slice(2);
const sim = await import(pathToFileURL(resolve(root, 'js/sim/index.js')).href);
const club = { clubName: 'Ribeirão das Antas', shortName: 'RDA', colors: { primary: '#0b7a80', secondary: '#f2c14e' } };
const answer = (s) => { for (let g = 0; g < 6 && s.pendingEvent; g++) if (!s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)) throw new Error('dilema sem saída'); };
const week = (s) => { answer(s); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) throw new Error(r.reason); };
const tune = (s, ovr) => { for (const p of s.squad) { p.ovr = Math.max(1, Math.min(99, ovr)); p.pot = Math.max(p.pot, p.ovr); p.energy = 95; p.injuredWeeks = 0; if ('suspended' in p) p.suspended = 0; if (p.contract) p.contract.seasons = 3; } sim.autoLineup(s); };
const OVER = [70, 76, 82, 88, 95, 99];
function climb(s, division) {
  for (let y = 0; s.season.division < division; y++) {
    if (y > 24) throw new Error('não subiu');
    while (s.season.round < s.season.totalRounds - 1) { tune(s, OVER[s.season.division]); week(s); }
    answer(s); tune(s, OVER[s.season.division]); s.club.money = Math.max(s.club.money, 3e7); week(s); answer(s);
    const r = sim.startNextSeason(s); if (!r.ok) throw new Error(r.reason); s.club.money = Math.max(s.club.money, 50000); answer(s);
  }
  return s;
}
for (let k = 1; k <= 40; k++) {
  const s = climb(sim.newGame({ ...club, seed: 'integ-ceu-' + k }), +div);
  s.buildings.stadium.level = Math.max(s.buildings.stadium.level, Math.min(5, +div + 1)); s.buildings.stadium.buildWeeksLeft = 0;
  for (let i = 0; i < 24 && !s.season.over; i++) {
    const q = sim.matchSky(s);
    if (q && q.isHome && q.night && q.raining) {
      answer(s); tune(s, OVER[s.season.division]);
      const livre = s.squad.filter((x) => !s.lineup.starters.includes(x.id) && !x.temp && !x.loan && x.pos !== 'GK').sort((a, b) => b.value - a.value)[0];
      if (livre) livre.freeAgent = true;      // um reserva com a marca de quem chegou sem clube, para a tela de "Dispensar"
      console.error(`semente ${k}, rodada ${s.season.round}: ${q.label}; noite ${q.night}; tempo ${JSON.stringify(q.weather)}; virada ${JSON.stringify(q.forecast)}; estádio ${s.buildings.stadium.level}`);
      process.stdout.write(JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(s) })); process.exit(0);
    }
    tune(s, OVER[s.season.division]); week(s);
  }
}
console.error('não achei jogo em casa, de noite e com chuva'); process.exit(1);
