import { BALANCE, DIVISIONS, PLAYER_TEAM_ID, TRAINING_ROUNDS } from './constants.js';
import { chance } from './rng.js';
import { addNews, book, brl, clamp, emptyLedger, fail, niceMoney, totalWages } from './util.js';
import { divisionInfo, leagueTable, positionOf, teamById } from './league.js';
import { findPlayer, realSquad, removeTemps, syncTeam } from './lineup.js';
import { simulateScore } from './engine.js';
import { advanceBuildings, BUILDINGS, totalUpkeep } from './buildings.js';
import { refPrice, sponsorIncome, storeIncome, sum } from './economy.js';
import { develop } from './players.js';
import { refreshMarket } from './market.js';
import { maybeEvent } from './events.js';
import { assistantSubs, startMatch, stepMatch } from './match.js';

const FOCUS = {
  balanced: { growth: 1, energy: 0 },
  physical: { growth: 0.85, energy: 2 },
  technical: { growth: 1.35, energy: -4 },
  rest: { growth: 0.3, energy: 10 },
};
const ageGrowth = (age) => (age <= 20 ? 1.4 : age <= 23 ? 1.1 : age <= 26 ? 0.75 : age <= 29 ? 0.4 : age <= 31 ? 0.15 : 0);

export function finishMatch(state) {
  const { match, season, club, rng } = state;
  if (!match) return fail('Não há partida para encerrar.');
  if (!match.finished) return fail('A partida ainda não terminou.');
  const round = season.round;
  const positionBefore = positionOf(state, PLAYER_TEAM_ID);

  const otherResults = [];
  for (const game of season.fixtures[round]) {
    if (game.homeId === match.homeId) game.score = match.score.slice();
    else {
      game.score = simulateScore(rng, teamById(state, game.homeId), teamById(state, game.awayId));
      otherResults.push({ homeId: game.homeId, awayId: game.awayId, score: game.score.slice() });
    }
  }
  const me = match.isHome ? 0 : 1;
  const diff = match.score[me] - match.score[1 - me];
  const result = diff > 0 ? 'W' : diff < 0 ? 'L' : 'D';
  const opponent = teamById(state, match.isHome ? match.awayId : match.homeId);
  const lines = [];

  // Dinheiro da semana
  const { ledger } = state.sim;
  const income = {
    tickets: match.isHome ? match.attendance * club.ticketPrice : 0,
    sponsor: sponsorIncome(state),
    store: storeIncome(state),
    prize: 0,
    sales: 0,
  };
  const expense = { wages: totalWages(state), upkeep: totalUpkeep(state), construction: 0, signings: 0 };
  club.money += sum(income) - sum(expense);
  helpInDebt(state, lines);
  income.sales = ledger.sales;
  income.sponsor += ledger.gains;
  expense.construction = ledger.construction;
  expense.signings = ledger.signings;
  expense.upkeep += ledger.losses;
  state.sim.ledger = emptyLedger();
  const week = { season: season.number, round: round + 1, income, expense, net: sum(income) - sum(expense), balance: club.money };
  state.finance.history.unshift(week);
  if (state.finance.history.length > 40) state.finance.history.length = 40;

  // O calendário anda antes das notícias, para elas saírem com a rodada certa.
  season.round += 1;
  state.sim.week += 1;
  const home = teamById(state, match.homeId);
  const away = teamById(state, match.awayId);
  addNews(state, 'match', `${home.name} ${match.score[0]} x ${match.score[1]} ${away.name}. ${resultPhrase(diff)}`);

  lines.push(...advanceBuildings(state));
  updateSquad(state, match, diff, lines);
  updateFans(state, match, diff, opponent);

  state.stats.played += 1;
  state.stats[{ W: 'wins', D: 'draws', L: 'losses' }[result]] += 1;
  state.match = null;
  removeTemps(state);
  syncTeam(state);

  if (season.round >= season.totalRounds) closeSeason(state);
  else if (season.round % 2 === 0) refreshMarket(state);
  maybeEvent(state);

  return {
    ok: true,
    report: {
      homeId: match.homeId,
      awayId: match.awayId,
      score: match.score.slice(),
      result,
      attendance: match.attendance,
      week: structuredClone(week),
      otherResults,
      positionBefore,
      position: positionOf(state, PLAYER_TEAM_ID),
      lines,
      seasonOver: season.over,
    },
  };
}

function resultPhrase(diff) {
  if (diff >= 3) return 'Goleada para comemorar a semana inteira.';
  if (diff > 0) return 'Três pontos na conta.';
  if (diff === 0) return 'Um ponto para cada lado.';
  if (diff <= -3) return 'Derrota pesada, vestiário em silêncio.';
  return 'Derrota que dói, mas a próxima rodada já vem.';
}

// Dívida funda: uma vez por temporada a torcida faz vaquinha e cobre metade.
function helpInDebt(state, lines) {
  const limit = 6 * totalWages(state);
  if (state.club.money >= -limit || state.sim.bailoutSeason === state.season.number) return;
  const amount = Math.round(-state.club.money / 2);
  state.sim.bailoutSeason = state.season.number;
  book(state, 'gains', amount);
  state.club.fansMood = clamp(state.club.fansMood - 8, 0, 100);
  const line = `Vaquinha da torcida cobre ${brl(amount)} da dívida. Venda jogadores para equilibrar as contas.`;
  lines.push(line);
  addNews(state, 'finance', line);
}

function updateSquad(state, match, diff, lines) {
  const { rng } = state;
  const focus = FOCUS[state.training.focus];
  const gym = state.buildings.gym.level;
  const pitch = BUILDINGS.pitch.growth[state.buildings.pitch.level];
  const played = new Set([...match.sim.slots.map((s) => s.id), ...state.lineup.starters, ...match.onPitch]);
  const pace = (TRAINING_ROUNDS / state.season.totalRounds) ** 0.85;
  const grown = [];
  for (const p of realSquad(state)) {
    const onField = played.has(p.id);
    const justHurt = match.sim.injured.includes(p.id);
    if (justHurt) {
      const line = `${p.nick} se machucou e fica fora por ${p.injuredWeeks} ${p.injuredWeeks === 1 ? 'rodada' : 'rodadas'}.`;
      lines.push(line);
      addNews(state, 'squad', line);
    } else if (p.injuredWeeks > 0) {
      p.injuredWeeks -= 1;
      if (p.injuredWeeks === 0) lines.push(`${p.nick} está recuperado de lesão.`);
    } else {
      const gap = clamp((p.pot - p.ovr) / 10, 0.25, 1.2);
      const amount = 0.2 * pace * ageGrowth(p.age) * gap * pitch * focus.growth * (onField ? 1.25 : 0.85);
      if (develop(p, amount)) grown.push(p);
    }
    p.energy = clamp(Math.round(p.energy + 10 + gym * 3 + focus.energy + (100 - p.energy) * 0.25), 0, 100);
    const reaction = diff > 0 ? (onField ? 4 : 2) : diff < 0 ? (onField ? -4 : -2) : 0;
    p.morale = clamp(Math.round(p.morale + reaction + (60 - p.morale) * 0.08), 0, 100);
    if (p.youth && p.apps > 0 && !p.debuted) {
      p.debuted = true;
      const line = `${p.nick}, cria da base, estreou no time principal.`;
      lines.push(line);
      addNews(state, 'squad', line);
    }
  }
  grown.sort((a, b) => b.ovr - a.ovr);
  for (const p of grown.slice(0, 3)) lines.push(`${p.nick} evoluiu no treino: força ${p.ovr}.`);
  const scorer = match.onPitch.map((id) => findPlayer(state, id)).find((p) => p && p.goals > 0 && p.goals % 10 === 0
    && match.events.some((e) => e.type === 'goal' && e.playerId === p.id));
  if (scorer) addNews(state, 'squad', `${scorer.nick} chegou a ${scorer.goals} gols na temporada.`);
  if (chance(rng, 0.12) && grown.length) addNews(state, 'squad', `Nos treinos, só se fala em ${grown[0].nick}: força ${grown[0].ovr} e subindo.`);
}

function updateFans(state, match, diff, opponent) {
  const { club, season, rng } = state;
  const div = season.division;
  const mine = teamById(state, PLAYER_TEAM_ID);
  const gap = (opponent.atk + opponent.mid + opponent.def - mine.atk - mine.mid - mine.def) / 3;
  let mood = 0;
  if (diff > 0) mood = 4 + (gap > 2 ? 2 : 0) + (diff >= 3 ? 2 : 0);
  else if (diff < 0) mood = -4 + (gap > 4 ? 1 : 0) - (match.isHome ? 1 : 0) - (diff <= -3 ? 2 : 0);
  else mood = match.isHome ? -1 : 1;
  const expensive = Math.max(0, club.ticketPrice / refPrice(state) - 1.3) * 3;
  club.fansMood = clamp(Math.round(club.fansMood + mood + (55 - club.fansMood) * 0.06 - expensive), 0, 100);

  const target = BALANCE.fansTarget[div] * (0.35 + club.fansMood / 110);
  const bonus = diff > 0 ? 0.007 : diff < 0 ? -0.005 : 0;
  club.fans = Math.max(60, Math.round(club.fans + (target - club.fans) * 0.045 + club.fans * bonus));

  const base = BALANCE.reputation[div];
  if (diff > 0 && club.reputation < base + 14 && chance(rng, 0.6)) club.reputation += 1;
  if (diff < 0 && club.reputation > Math.max(1, base - 6) && chance(rng, 0.5)) club.reputation -= 1;
  club.reputation = clamp(club.reputation, 0, 100);
}

export function seasonPrize(division, position, teams) {
  const table = BALANCE.prizeByPosition;
  const x = ((position - 1) * (table.length - 1)) / (teams - 1);
  const i = Math.min(Math.floor(x), table.length - 2);
  return niceMoney((table[i] + (table[i + 1] - table[i]) * (x - i)) * BALANCE.prize[division]);
}

function closeSeason(state) {
  const { season, stats } = state;
  const position = positionOf(state, PLAYER_TEAM_ID);
  const div = season.division;
  const last = DIVISIONS.length - 1;
  const { teams, promote, relegate } = divisionInfo(state);
  const champion = position === 1;
  const promoted = position <= promote;
  const relegated = position > teams - relegate;
  const next = div + (promoted ? 1 : relegated ? -1 : 0);
  const prize = seasonPrize(div, position, teams);
  const name = DIVISIONS[div].name;
  const lines = [];
  if (champion && div === last) lines.push('Campeão do Mundial! O terreno que seu pai deixou virou a casa do melhor time do planeta.');
  else if (champion) lines.push(`Campeão da ${name}!`);
  else lines.push(`${position}º lugar na ${name}.`);
  if (promoted) lines.push(`Acesso garantido: na próxima temporada tem ${DIVISIONS[next].name}.`);
  if (relegated) lines.push(`Rebaixado para a ${DIVISIONS[next].name}. Hora de reconstruir.`);
  const scorer = state.squad.reduce((a, b) => (b.goals > a.goals ? b : a));
  if (scorer.goals > 0) lines.push(`Artilheiro do time: ${scorer.nick}, com ${scorer.goals} ${scorer.goals === 1 ? 'gol' : 'gols'}.`);
  lines.push(`Prêmio pela campanha: ${brl(prize)}, pago na virada da temporada.`);

  season.over = true;
  season.summary = { position, champion, promoted, relegated, prize, divisionName: name, nextDivisionName: DIVISIONS[next].name, lines };
  if (champion) stats.titles += 1;
  if (champion && div === last) state.sim.worldTitles += 1;
  addNews(state, 'story', lines[0]);
  if (!champion) {
    const winner = teamById(state, leagueTable(state)[0].teamId);
    addNews(state, 'club', `${winner.name} é o campeão da ${name}.`);
  }
}

export function quickSim(state) {
  // Se já houver partida ao vivo, simula só o que falta.
  if (!state.match) {
    const started = startMatch(state);
    if (!started.ok) return started;
  }
  while (stepMatch(state)) assistantSubs(state);
  return finishMatch(state);
}
