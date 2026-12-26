// Diretoria e torcida: uma meta por temporada, coerente com a força do elenco na liga.
import { PLAYER_TEAM_ID } from './constants.js';
import { addNews, clamp } from './util.js';
import { divisionInfo, leagueTable } from './league.js';

const force = (t) => (t.atk + t.mid + t.def) / 3;

export function setObjective(state, { promoted = false } = {}) {
  const { teams, promote, relegate } = divisionInfo(state);
  const me = state.teams.find((t) => t.isPlayer);
  const rank = 1 + state.teams.filter((t) => t !== me && force(t) > force(me) + 0.5).length;
  let target = clamp(rank, 1, teams);
  if (promoted) target += 1;
  // Cobra o possível: nem título de azarão, nem conformismo de favorito.
  if (rank <= 2) target = promote ? promote : Math.min(3, rank + 1);
  target = clamp(target, 1, relegate ? teams - relegate : Math.ceil(teams * 0.75));
  const safe = teams - relegate;
  const text = relegate && target >= safe - 1 ? 'Escapar do rebaixamento'
    : promote && target <= promote ? 'Subir de divisão'
      : target === 1 ? 'Ser campeão'
        : `Terminar entre os ${target} primeiros`;
  if (relegate && target >= safe - 1) target = safe;
  // Primeiro ano depois de um acesso: a diretoria tem paciência e só pede a permanência.
  if (promoted && relegate) {
    state.board.objective = { target: safe, text: 'Escapar do rebaixamento', firstYear: true };
    return;
  }
  state.board.objective = { target, text };
}

export const boardFactor = (state) => 0.85 + (state.board?.confidence ?? 60) / 400;   // no valor das propostas novas de patrocínio: 0,85 a 1,10

const positionNow = (state) => leagueTable(state).find((r) => r.teamId === PLAYER_TEAM_ID).pos;

export function weeklyBoard(state, diff) {
  const { board, season } = state;
  const x = season.round / season.totalRounds;
  const gap = clamp(board.objective.target - positionNow(state), -5, 4);
  const step = (diff > 0 ? 1.2 : diff < 0 ? -1.2 : 0) + gap * 0.35 * (0.4 + x) + (55 - board.confidence) * 0.02;
  board.confidence = clamp(Math.round(board.confidence + step), 0, 100);
}

// Fim de temporada: a meta cobra a conta.
export function judgeSeason(state, position, lines) {
  const { board, club } = state;
  const { target, text } = board.objective;
  const beat = target - position;
  if (beat >= 0) {
    board.confidence = clamp(board.confidence + 10 + Math.min(8, beat * 2), 0, 100);
    club.fansMood = clamp(club.fansMood + 5, 0, 100);
    lines.push(`Meta cumprida: ${text.toLowerCase()}. A diretoria confia mais em você.`);
  } else {
    // No primeiro ano depois de um acesso a conta vem pela metade.
    const soft = board.objective.firstYear ? 0.5 : 1;
    board.confidence = clamp(Math.round(board.confidence - (10 + Math.min(10, -beat * 2)) * soft), 0, 100);
    club.fansMood = clamp(Math.round(club.fansMood - 7 * soft), 0, 100);
    lines.push(`Meta perdida: ${text.toLowerCase()}. As marcas e a torcida esfriaram.`);
    if (board.confidence < 30) addNews(state, 'club', 'A diretoria cobra explicações, e as marcas oferecem menos até o time reagir.');
  }
}

export function objectives(state) {
  const { objective, confidence } = state.board;
  const position = positionNow(state);
  const diff = objective.target - position;
  const { relegate, teams } = divisionInfo(state);
  const status = diff >= 2 || (position === 1 && objective.target > 1) ? 'acima' : diff >= 0 ? 'na meta' : 'abaixo';
  const money = Math.round((boardFactor(state) - 1) * 100);
  const mood = confidence >= 75 ? 'Diretoria e torcida fecham com você' : confidence >= 45 ? 'A confiança está de pé' : confidence >= 30 ? 'A cobrança aumentou' : 'A paciência acabou';
  const cash = money === 0 ? 'propostas de patrocínio no valor normal' : `propostas novas de patrocínio ${money > 0 ? '+' : ''}${money}%`;
  const danger = relegate && position > teams - relegate ? ' O time está na zona de rebaixamento.' : '';
  const patience = objective.firstYear ? ' Primeiro ano na divisão: a diretoria só pede a permanência.' : '';
  return { text: objective.text, target: objective.target, position, status, confidence, text2: `${mood}: ${cash}.${patience}${danger}` };
}

export const difficulty = () => ({ level: 'normal', text: 'Os rivais têm treinador, fase e desgaste como você. Vence quem cuida dos detalhes.' });
