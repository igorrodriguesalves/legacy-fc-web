// Apoio dos testes do mundo vivo: clube pronto em qualquer divisão e rodada pela API pública.
import * as sim from '../js/sim/index.js';
import { BALANCE } from '../js/sim/constants.js';
import { initLivingWorld } from '../js/sim/world-hooks.js';

export function fresh(seed = 'mundo') {
  return sim.newGame({ clubName: 'Teste FC', shortName: 'TST', seed });
}

// Clube no tamanho natural da divisão, com adversários de verdade e elenco do nível deles.
const STADIUM = [1, 2, 3, 4, 5, 5];
export function clubIn(division, seed) {
  const s = sim.newGame({ clubName: 'Teste FC', shortName: 'TST', seed });
  if (division) {
    sim.quickSim(s);                 // a virada precisa de ao menos uma semana fechada
    s.season.division = division - 1;
    s.season.over = true;
    s.season.summary = { position: 2, champion: false, promoted: true, relegated: false, prize: 1 };
    sim.startNextSeason(s);
  }
  for (const id of ['office', 'store', 'gym', 'medical', 'pitch']) s.buildings[id].level = Math.min(3, STADIUM[division]);
  s.buildings.stadium.level = STADIUM[division];
  const others = s.teams.filter((t) => !t.isPlayer);
  const mean = (l) => l.reduce((n, v) => n + v, 0) / l.length;
  const shift = Math.round(mean(others.map((t) => (t.atk + t.mid + t.def) / 3)) - mean(s.lineup.starters.map((id) => sim.playerById(s, id).ovr)));
  for (const p of s.squad) { p.ovr = Math.max(5, Math.min(95, p.ovr + shift)); p.pot = Math.max(p.pot, p.ovr); p.contract.seasons = 3; }
  Object.assign(s.club, { fans: BALANCE.fansTarget[division], reputation: BALANCE.reputation[division], ticketPrice: BALANCE.refPrice[division], money: BALANCE.prize[division] * 60000 });
  sim.autoLineup(s);
  // Mundo recém-nascido, com a organizada do tamanho desta torcida.
  for (const k of ['world', 'supporters', 'discipline']) delete s[k];
  delete s.sim.world;
  s.pendingEvent = null;
  return initLivingWorld(s);
}

export function kickOff(s) {
  if (sim.lineupIssues(s).length) sim.autoLineup(s);
  const r = sim.startMatch(s);
  if (!r.ok) throw new Error(r.reason);
  return s.match;
}

export const step = (s) => sim.stepMatch(s);

// Fecha a rodada. Devolve o relatório, a partida e as linhas.
export function whistle(s) {
  const { match } = s;
  const r = sim.finishMatch(s);
  if (!r.ok) throw new Error(r.reason);
  return { report: r.report, match, lines: r.report.lines };
}

export function decide(s, option = 0) {
  const { pendingEvent } = s;
  if (!pendingEvent) return null;
  let r = sim.resolveEvent(s, Math.min(option, pendingEvent.options.length - 1));
  for (let i = 0; !r.ok && i < pendingEvent.options.length; i++) r = sim.resolveEvent(s, i);
  if (!r.ok) throw new Error(`${pendingEvent.id}: ${r.reason}`);
  return r;
}

export function playRound(s, { option = 0 } = {}) {
  decide(s, option);
  sim.autoLineup(s);
  kickOff(s);
  while (step(s));
  return whistle(s);
}

export function nextSeason(s) {
  const r = sim.startNextSeason(s);
  if (!r.ok) throw new Error(r.reason);
  return r;
}
