// Ligação da imprensa com o resto da simulação: é só daqui que setup, match, week, season, events, economy, contracts e rivals importam (docs/IMPRENSA.md, seção 7).
import { teamById } from './league.js';
import { weekStream } from './press-core.js';
import { clubFacts } from './press-facts.js';
import { pieceBy } from './press-week.js';
import { pressAfterMatch, pressEdge, pressSeason, pressWeek } from './press.js';

export { initPress, pressBusy, pressGate, pressOfferChance, pressOfferPrice, pressTarget, pressTvGate, pressWage, pressWhistle } from './press.js';

// Fim de startMatch: guarda o que a imprensa fez com o ânimo do adversário e noticia o recurso julgado no meio da semana.
export function openPress(state) {
  const { match } = state;
  match.sim.pressEdge = pressEdge(state, match.isHome ? match.awayId : match.homeId, match.round).points;
  const appeal = state.world?.facts?.court.findLast((c) => c.stage === 'appeal');
  if (appeal && state.world.facts.round === match.round - 1) pieceBy(state, weekStream(state, 'recurso'), 'recurso', 'bastidor', { ...clubFacts(state), tribunal: appeal.text }, { mood: -1 });
}

// Pontos de setor do adversário nesta partida. Save de versão antiga não tem o campo.
export const rivalPlus = (match) => match.sim.pressEdge ?? 0;
// O que o olheiro conta antes do jogo.
export const rivalReasons = (state, teamId, round) => (teamById(state, teamId) ? pressEdge(state, teamId, round).reasons : []);

// finishMatch, em dois tempos: as matérias do jogo com a partida ainda de pé; a semana depois que temporada, mercado e dilemas se resolveram.
export const closePressMatch = (state, ctx, lines) => { lines.push(...pressAfterMatch(state, ctx).lines); };
export const closePressWeek = (state, lines) => { lines.push(...pressWeek(state).lines); };
// Fim de startNextSeason, depois do mundo vivo.
export const seasonPress = (state, ctx, lines) => { lines.push(...pressSeason(state, ctx).lines); };
