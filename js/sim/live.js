// Rodada ao vivo: os outros jogos são sorteados no começo da sua partida, com o minuto de cada gol.
import { MATCH, PLAYER_TEAM_ID } from './constants.js';
import { chance } from './rng.js';
import { applyRedCards, resolvePossession } from './engine.js';
import { divisionInfo, leagueTable, teamById } from './league.js';
import { teamNow } from './rivals.js';
import { stream } from './world-core.js';

const SIDES = ['home', 'away'];

// Mesma conta de simulateScore (engine.js), guardando o minuto de cada gol. Mudou lá, muda aqui: há teste comparando os dois.
export function simulateGoals(rng, homeTeam, awayTeam) {
  const goals = [];
  const reds = [0, 0];
  const yellows = [0, 0];
  for (let i = 0; i < MATCH.possessions; i++) {
    const { type, side } = resolvePossession(rng, [applyRedCards(homeTeam, reds[0]), applyRedCards(awayTeam, reds[1])]);
    if (type === 'goal' || type === 'penaltyGoal') goals.push({ minute: Math.ceil(((i + 1) * 90) / MATCH.possessions), side: SIDES[side] });
    else if (type === 'red') reds[side] += 1;
    else if (type === 'yellow') {
      if (chance(rng, yellows[side] / 11)) reds[side] += 1;
      else yellows[side] += 1;
    }
  }
  return goals;
}

const isMine = (match, g) => g.homeId === match.homeId;
const scoreAt = (goals, minute) => goals.reduce((s, g) => { if (g.minute <= minute) s[g.side === 'home' ? 0 : 1] += 1; return s; }, [0, 0]);

export function drawOthers(state) {
  const { match, season } = state;
  const rng = stream(state, `rodada:${season.number}:${match.round}`);
  return season.fixtures[match.round].filter((g) => !isMine(match, g)).map(({ homeId, awayId }) => ({
    homeId, awayId, goals: simulateGoals(rng, teamNow(teamById(state, homeId)), teamNow(teamById(state, awayId))),
  }));
}

// Placar final de um dos outros jogos, para finishMatch gravar na tabela. null se não houver sorteio (partida de save antigo).
export function otherScore(state, game) {
  const live = state.match?.others?.find((o) => o.homeId === game.homeId && o.awayId === game.awayId);
  return live ? scoreAt(live.goals, 90) : null;
}

// Os outros jogos no minuto pedido (sem minuto, o da partida). Só leitura.
const clock = (match, minute) => (Number.isFinite(minute) ? minute : match.minute);
export function liveRound(state, minute) {
  const { match } = state;
  if (!match?.others) return [];
  const now = clock(match, minute);
  return match.others.map(({ homeId, awayId, goals }) => {
    const [home, away] = [teamById(state, homeId), teamById(state, awayId)];
    const last = goals.filter((g) => g.minute <= now).at(-1);
    return {
      homeId, awayId, home: home.name, away: away.name, homeShort: home.short, awayShort: away.short,
      score: scoreAt(goals, now), lastGoal: last ? { ...last } : null,
    };
  });
}

// A tabela no minuto pedido, com os jogos em andamento; o seu placar é o do último lance até ali. Sem partida, é a tabela normal.
export function liveTable(state, minute) {
  const { match, season } = state;
  if (!match?.others) return leagueTable(state);
  const now = clock(match, minute);
  const mine = Number.isFinite(minute) ? match.events.filter((e) => e.minute <= now).at(-1)?.score ?? [0, 0] : match.score;
  const fixtures = season.fixtures.slice();
  fixtures[match.round] = fixtures[match.round].map((g) => {
    const live = isMine(match, g) ? null : match.others.find((o) => o.homeId === g.homeId);
    return { ...g, score: isMine(match, g) ? mine : live ? scoreAt(live.goals, now) : g.score };
  });
  return leagueTable({ ...state, season: { ...season, fixtures } });
}

// O que o campo decidiu para o seu clube no apito final da última rodada: 'title' | 'promotion' | 'relegation' | null.
// Os outros jogos já têm placar (match.others), então a conta é a mesma que finishMatch fará. Só leitura; partida de save antigo, sem eles, dá null.
export function matchFate(state) {
  const { match, season } = state;
  if (!match?.finished || !match.others || season.over || match.round !== season.totalRounds - 1) return null;
  const { teams, promote, relegate } = divisionInfo(state);
  const { pos } = liveTable(state, 999).find((r) => r.teamId === PLAYER_TEAM_ID);      // 999: todos os gols, mesmo se a sua partida acabou antes da hora
  return pos === 1 ? 'title' : pos <= promote ? 'promotion' : pos > teams - relegate ? 'relegation' : null;
}
