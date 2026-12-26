// Estados prontos para tools/e2e.py: joga com a simulação ATUAL até a situação que o cenário precisa.
//   node tools/fixtures/preparar.mjs <tipo> [raiz]      escreve na saída o pacote de js/save.js
// Os tipos com dinheiro ou força mexidos servem para chegar rápido a uma situação; o resto do estado é da simulação.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [kind, root = '.'] = process.argv.slice(2);
const sim = await import(pathToFileURL(resolve(root, 'js/sim/index.js')).href);
const club = { clubName: 'União da Serra', shortName: 'UNS', colors: { primary: '#c62832', secondary: '#ffffff' } };
const start = (seed) => sim.newGame({ ...club, seed });
const clone = (x) => JSON.parse(JSON.stringify(x));

function answer(s) {
  for (let g = 0; g < 6 && s.pendingEvent; g++) if (!s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)) throw new Error('dilema sem saída: ' + s.pendingEvent.title);
}
function week(s) {
  answer(s);
  sim.autoLineup(s);
  const r = sim.quickSim(s);
  if (!r.ok) throw new Error(r.reason);
}
function rounds(s, n) { for (let i = 0; i < n && !s.season.over; i++) week(s); answer(s); return s; }
/** Deixa o elenco muito forte ou muito fraco, sem lesão nem suspensão. */
function tune(s, ovr) {
  for (const p of s.squad) { p.ovr = Math.max(1, Math.min(99, ovr)); p.pot = Math.max(p.pot, p.ovr); p.energy = 95; p.injuredWeeks = 0; if ('suspended' in p) p.suspended = 0; if (p.contract) p.contract.seasons = 3; }
  sim.autoLineup(s);
}
/** Leva até a última rodada, com a força reposta a cada semana. */
function lastRound(s, ovr) {
  while (s.season.round < s.season.totalRounds - 1) { tune(s, ovr); week(s); }
  answer(s); tune(s, ovr); answer(s);
  s.club.money = Math.max(s.club.money, [40000, 120000, 5e5, 2e6, 8e6, 3e7][s.season.division]);   // subir à força quebra o caixa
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
/** Colocação já decidida antes da última rodada? */
function settled(s, up) {
  const t = sim.leagueTable(s), i = t.findIndex((r) => r.teamId === sim.playerTeam(s).id), d = sim.DIVISIONS[s.season.division];
  return up ? t[i].pts - t[d.promote || 1].pts > 3 : t[t.length - 1 - d.relegate].pts - t[i].pts > 3;
}
function hunt(what, make, tries = 300) {
  for (let k = 1; k <= tries; k++) { const s = make(`e2e-${what}-${k}`); if (s) return s; }
  throw new Error(`nenhuma semente chegou em "${what}"`);
}

const KINDS = {
  inicio: () => start('e2e-inicio'),
  // cinco rodadas jogadas e caixa cheio: dá para construir, comprar e negociar
  rico: () => { const s = rounds(start('e2e-rico'), 5); s.club.money = 400000; return s; },
  // o primeiro gol sai cedo, com poucos lances antes: serve para ver o 1× até o gol
  gol: () => hunt('gol', (seed) => {
    const s = rounds(start(seed), 2), t = clone(s);
    sim.autoLineup(t);
    if (!sim.startMatch(t).ok) return null;
    for (let e = sim.stepMatch(t), n = 0; e && n < 6; e = sim.stepMatch(t), n++) if (e.type === 'goal') { sim.autoLineup(s); return e.minute <= 25 ? s : null; }
    return null;
  }),
  acesso: () => hunt('acesso', (seed) => { const s = lastRound(start(seed), 70); return settled(s, true) ? s : null; }, 20),
  queda: () => hunt('queda', (seed) => { const s = lastRound(climb(start(seed), 1), 12); return settled(s, false) ? s : null; }, 20),
  // última rodada da divisão mais alta, com o título na mão
  titulo: () => hunt('titulo', (seed) => {
    const s = lastRound(climb(start(seed), 5), 99), t = sim.leagueTable(s);
    return t[0].teamId === sim.playerTeam(s).id && t[0].pts - t[1].pts > 3 ? s : null;
  }, 8),
  // outro clube quer um jogador seu
  oferta: () => hunt('oferta', (seed) => {
    const s = start(seed);
    for (let i = 0; i < 12 && !s.season.over; i++) { week(s); answer(s); if ((s.offers || []).length && !s.season.over) return s; }
    return null;
  }),
  // propostas de patrocínio na mesa (quando a simulação comercial estiver ligada)
  patrocinio: () => {
    if (!sim.sponsorOffers) { const s = rounds(start('e2e-patrocinio'), 5); s.club.money = 400000; return s; }
    return hunt('patrocinio', (seed) => {
      const s = start(seed);
      for (let i = 0; i < 10 && !s.season.over; i++) { week(s); answer(s); if (sim.sponsorOffers(s).filter((o) => !o.blocked).length >= 2) { s.club.money = 400000; return s; } }
      return null;
    }, 60);
  },
  dilema: () => hunt('dilema', (seed) => {
    const s = start(seed);
    for (let i = 0; i < 12 && !s.season.over; i++) { week(s); if (s.pendingEvent) return s; }
    return null;
  }),
  // dilema com uma opção que custa dinheiro, e o clube sem nenhum
  duro: () => hunt('duro', (seed) => {
    const s = start(seed);
    for (let i = 0; i < 12 && !s.season.over; i++) {
      week(s);
      if (!s.pendingEvent) continue;
      const t = clone(s); t.club.money = 0;
      if (s.pendingEvent.options.some((_, k) => !sim.resolveEvent(clone(t), k).ok)) { s.club.money = 0; return s; }
    }
    return null;
  }),
  // titular lesionado: a tela precisa apontar e resolver
  desfalque: () => { const s = rounds(start('e2e-desfalque'), 3); sim.autoLineup(s); const p = s.squad.find((x) => x.id === s.lineup.starters[5]); p.injuredWeeks = 3; return s; },
};
if (!KINDS[kind]) { console.error('Tipos: ' + Object.keys(KINDS).join(', ')); process.exit(2); }
const state = KINDS[kind]();
process.stdout.write(JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(state) }));
