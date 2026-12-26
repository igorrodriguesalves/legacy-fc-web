// Apoio dos testes da imprensa: clube pronto em qualquer divisão e rodada pela API pública.
import * as sim from '../js/sim/index.js';
import { initPress } from '../js/sim/press.js';
import { clubIn } from './world-harness.mjs';

export const clone = (x) => JSON.parse(JSON.stringify(x));
export const fresh = (seed = 'imprensa', clubName = 'Teste FC') => sim.newGame({ clubName, shortName: 'TST', seed });

/** Clube no tamanho natural da divisão, com a imprensa recém-chegada. */
export function clubAt(division, seed) {
  const s = clubIn(division, seed);
  delete s.press;
  delete s.sim.press;
  return initPress(s);
}

/* Uma rodada inteira. before(s): o que o treinador faz antes do jogo. Devolve { report, match }. */
export function playRound(s, { option = 1, before = null } = {}) {
  if (s.pendingEvent) for (const o of [option, 0, 1]) if (sim.resolveEvent(s, o).ok) break;
  before?.(s);
  sim.autoLineup(s);
  const started = sim.startMatch(s);
  if (!started.ok) throw new Error(started.reason);
  const { match } = s;
  while (sim.stepMatch(s));
  const r = sim.finishMatch(s);
  if (!r.ok) throw new Error(r.reason);
  return { report: r.report, match };
}

export function nextSeason(s) {
  const r = sim.startNextSeason(s);
  if (!r.ok) throw new Error(r.reason);
  return r;
}
