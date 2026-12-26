import { BALANCE, DEBT, DIVISIONS, LIFE, MATCH, NETS, PLAYER_TEAM_ID, SQUAD_MIN, TRAINING_ROUNDS } from './constants.js';
import { chance, hashString, int } from './rng.js';
import { addNews, book, brl, clamp, emptyLedger, fail, niceMoney, totalWages } from './util.js';
import { divisionInfo, divisionText, leagueTable, positionOf, teamById } from './league.js';
import { fillStarters, findPlayer, isAvailable, realSquad, removeTemps, syncTeam } from './lineup.js';
import { simulateScore } from './engine.js';
import { advanceBuildings, BUILDINGS, totalUpkeep } from './buildings.js';
import { refPrice, storeIncome, sum } from './economy.js';
import { commercialOnIncident, commercialOnRules, commercialWeek } from './commercial.js';
import { pickBrand } from './commercial-sponsors.js';
import { TheBrand } from './commercial-data.js';
import { closeWorldWeek } from './world-hooks.js';
import { closePressMatch, closePressWeek } from './press-hooks.js';
import { supportTotal } from './stands.js';
import { otherScore } from './live.js';
import { worldRules } from './world-core.js';
import { develop, freeAgent, has } from './players.js';
import { meetSquad, slotLinks } from './bonds.js';
import { ensureCaptain, EXPECTED, growBonds, naturalRole, weeklyMorale } from './social.js';
import { teamNow, weeklyRivals } from './rivals.js';
import { leave, weeklyOffers } from './contracts.js';
import { judgeSeason, weeklyBoard } from './board.js';
import { refreshMarket, sellPrice } from './market.js';
import { bailoutCap, debtWeeks } from './debt.js';
import { maybeEvent } from './events.js';
import { startMatch, stepMatch } from './match.js';
import { closeHistory, noteSale } from './history.js';
import { skyReport } from './weather.js';
import { gameReading } from './report.js';

// Semana de descanso devolve perna e tira ritmo de jogo de todo mundo: serve de vez em quando, não sempre.
const FOCUS = {
  balanced: { growth: 1, energy: 0 },
  physical: { growth: 0.85, energy: 2 },
  technical: { growth: 1.35, energy: -4 },
  rest: { growth: 0.3, energy: 5, sharp: -11 },
};
// Intensidade do treino: evolução, energia da semana e risco de lesão no treino.
const INTENSITY = {
  light: { growth: 0.65, energy: 2, risk: 0.3, sharp: -1 },
  normal: { growth: 1, energy: 0, risk: 1, sharp: 0 },
  hard: { growth: 1.3, energy: -7, risk: 3, sharp: 2 },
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
      game.score = otherScore(state, game) ?? simulateScore(rng, teamNow(teamById(state, game.homeId)), teamNow(teamById(state, game.awayId)));
      otherResults.push({ homeId: game.homeId, awayId: game.awayId, score: game.score.slice() });
    }
  }
  const me = match.isHome ? 0 : 1;
  const diff = match.score[me] - match.score[1 - me];
  const result = diff > 0 ? 'W' : diff < 0 ? 'L' : 'D';
  const opponent = teamById(state, match.isHome ? match.awayId : match.homeId);
  const lines = [];

  // Dinheiro da semana. O comercial fecha antes de a rodada andar e só informa os valores: quem mexe no caixa é a soma abaixo.
  const com = commercialWeek(state, { diff, isHome: match.isHome });
  const income = {
    tickets: match.isHome ? match.attendance * club.ticketPrice : 0,
    sponsor: com.sponsors,
    members: com.members,
    ventures: com.ventures,
    store: storeIncome(state),
    prize: 0,
    sales: 0,
    extras: 0,
    tv: 0,
  };
  const expense = { wages: totalWages(state), upkeep: totalUpkeep(state) + com.upkeep + supportTotal(state), construction: 0, signings: 0, fines: 0, misc: 0 };
  club.money += sum(income) - sum(expense);
  state.sim.redWeeks = club.money < 0 ? (state.sim.redWeeks ?? 0) + 1 : 0;      // semanas seguidas no vermelho
  helpInDebt(state, lines);

  // O calendário anda antes das notícias, para elas saírem com a rodada certa.
  season.round += 1;
  state.sim.week += 1;
  const home = teamById(state, match.homeId);
  const away = teamById(state, match.awayId);
  addNews(state, 'match', `${home.name} ${match.score[0]} x ${match.score[1]} ${away.name}. ${resultPhrase(state, diff, round)}`);

  lines.push(...com.lines, ...advanceBuildings(state));
  updateSquad(state, match, diff, lines);
  updateFans(state, match, diff, opponent);
  const world = closeWorldWeek(state, { diff }, lines);
  if (world.rules) lines.push(...commercialOnRules(state, world.rules.before, world.rules.after).lines);
  for (const incident of world.incidents) lines.push(...commercialOnIncident(state, incident).lines);
  closePressMatch(state, { positionBefore }, lines);
  debtConsequences(state, lines);       // antes de fechar o extrato: a venda forçada e o acordo entram na conta desta semana
  const week = closeBooks(state, round, income, expense);
  state.talks = { used: 0, max: LIFE.talksPerWeek };
  weeklyRivals(state, round);
  weeklyBoard(state, diff);
  if (season.round < season.totalRounds) weeklyOffers(state, lines);
  else state.offers = [];

  state.stats.played += 1;
  state.stats[{ W: 'wins', D: 'draws', L: 'losses' }[result]] += 1;
  state.match = null;
  removeTemps(state);
  ensureCaptain(state);
  syncTeam(state);

  if (season.round >= season.totalRounds) closeSeason(state);
  else if (season.round % 2 === 0) refreshMarket(state);
  maybeEvent(state);
  closePressWeek(state, lines);      // depois dos dilemas: a imprensa não pergunta o que já está na sua mesa
  closeHistory(state, match, { positionBefore }, lines);      // por último: a memória do clube guarda o jogo e a temporada já fechados (docs/LEGADO.md)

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
      world: structuredClone(state.world.facts),
      reading: gameReading(match),       // por que o jogo terminou assim, na voz do auxiliar; null se nada se destaca
      sky: skyReport(state, match),      // horário, tempo e a frase do clima (docs/CLIMA.md)
      seasonOver: season.over,
    },
  };
}

// Comentário do placar na notícia do jogo. A frase sai da semente e da rodada: não gasta o gerador da partida.
const RESULT_LINES = {
  rout: ['Goleada para comemorar a semana inteira.', 'Goleada de lavar a alma.', 'Sobrou bola e sobrou gol: goleada.', 'Passeio. O placar ainda ficou barato para o adversário.'],
  win: ['Três pontos na conta.', 'Vitória e mais três pontos na tabela.', 'Três pontos no bolso.', 'Dever cumprido: vitória e três pontos.', 'Venceu, somou três e melhorou o astral.'],
  draw: ['Um ponto para cada lado.', 'Ficou tudo igual: um ponto para cada um.', 'Empate, e a tabela anda devagar.', 'Cada um leva um ponto para casa.'],
  loss: ['Derrota que dói. É levantar a cabeça e treinar.', 'Sem pontos desta vez.', 'Não deu: o adversário levou os três pontos.', 'Derrota na conta, e a cobrança aumenta.'],
  thrash: ['Derrota pesada, vestiário em silêncio.', 'Goleada sofrida. Ninguém quis dar entrevista.', 'Placar dolorido: a semana vai ser longa.', 'Saiu goleado. Dia de ouvir e trabalhar.'],
};
// Extrato da semana. Só depois de tudo que ainda mexe no caixa (tribunal, comercial, imprensa): o saldo do relatório é o do clube.
function closeBooks(state, round, income, expense) {
  const { ledger } = state.sim;
  income.sales = ledger.sales;
  income.extras = ledger.gains;                 // decisão que rendeu, vaquinha, bônus de temporada dos patrocinadores
  income.tv = ledger.tv ?? 0;                   // cota de TV da divisão (abertura da temporada) e de cada transmissão aceita
  expense.construction = ledger.construction;
  expense.signings = ledger.signings;
  expense.fines = ledger.fines ?? 0;              // tribunal e rescisão de contrato
  expense.misc = ledger.losses;                   // decisão que custou, campanha, recurso, treino aberto
  state.sim.ledger = emptyLedger();
  const week = { season: state.season.number, round: round + 1, income, expense, net: sum(income) - sum(expense), balance: state.club.money };
  state.finance.history.unshift(week);
  if (state.finance.history.length > 40) state.finance.history.length = 40;
  return week;
}

function resultPhrase(state, diff, round) {
  const list = RESULT_LINES[diff >= 3 ? 'rout' : diff > 0 ? 'win' : diff === 0 ? 'draw' : diff <= -3 ? 'thrash' : 'loss'];
  return list[hashString(`${state.sim.seed}:placar:${state.season.number}:${round}`) % list.length];
}

// Dívida (DEBT, constants.js): primeiro a diretoria avisa; depois a torcida faz vaquinha, uma vez por temporada,
// e cobre metade do rombo até onde o tamanho dela alcança.
function helpInDebt(state, lines) {
  const { club, sim, season } = state;
  if (club.money >= 0) return;
  const memo = (sim.debt ??= { warned: 0, sale: -99, points: 0 });
  const weeks = debtWeeks(state);
  const say = (line) => { lines.push(line); addNews(state, 'finance', line); };
  if (weeks >= DEBT.warn && memo.warned !== season.number) {
    memo.warned = season.number;
    state.board.confidence = clamp(state.board.confidence - 5, 0, 100);
    say(`A diretoria avisa: a dívida passou de ${DEBT.warn} semanas de folha. Se chegar a ${DEBT.sale}, ela vende um jogador para pagar as contas.`);
  }
  localHelp(state, lines);
  if (weeks < DEBT.bailout || sim.bailoutSeason === season.number) return;
  const amount = Math.min(Math.round(-club.money / 2), bailoutCap(state));
  sim.bailoutSeason = season.number;
  book(state, 'gains', amount);
  club.fansMood = clamp(club.fansMood - 8, 0, 100);
  say(`Vaquinha da torcida cobre ${brl(amount)} da dívida. Venda jogadores para equilibrar as contas.`);
}

// Caixa no vermelho por semanas seguidas: uma vez por temporada, uma marca da praça banca uma faixa de ocasião no alambrado.
// Dinheiro curto e à vista, sem contrato: não ocupa espaço de patrocínio.
function localHelp(state, lines) {
  const { sim, season } = state;
  if ((sim.redWeeks ?? 0) < NETS.localWeeks || sim.localSeason === season.number) return;
  const brand = pickBrand(state, 'boards');
  if (!brand) return;
  sim.localSeason = season.number;
  const amount = niceMoney(BALANCE.eventMoney[season.division] * NETS.localGift);
  book(state, 'gains', amount);
  const line = `${TheBrand(brand)} paga ${brl(amount)} por uma faixa de ocasião no alambrado. É pouco, mas chega na hora do aperto.`;
  lines.push(line);
  addNews(state, 'finance', line);
}

// Degraus de cima da dívida, depois do apito: venda forçada e, no extremo, perda de pontos com acordo.
function debtConsequences(state, lines) {
  const { club, sim, season } = state;
  if (club.money >= 0 || debtWeeks(state) < DEBT.sale) return;
  const memo = (sim.debt ??= { warned: 0, sale: -99, points: 0 });
  const say = (line) => { lines.push(line); addNews(state, 'finance', line); };
  let sold = false;
  if (sim.week - memo.sale >= DEBT.saleEvery) {
    const squad = realSquad(state);
    const keepers = squad.filter((p) => p.pos === 'GK').length;
    const star = squad.filter((p) => !p.loan && !p.freeAgent && p.value > 0 && (p.pos !== 'GK' || keepers > 1)).sort((a, b) => b.value - a.value)[0];
    if (star) {
      sold = true;
      memo.sale = sim.week;
      const debt = -club.money;
      const price = sellPrice(state, star.id);
      book(state, 'sales', price);
      leave(state, star, 'foi vendido pela diretoria');
      noteSale(state, star, price, 'board');      // a venda forçada entra na memória do clube
      let line =`Dívida de ${brl(debt)}: a diretoria vendeu ${star.nick} por ${brl(price)} para pagar as contas.`;
      // Elenco no mínimo: chega alguém sem clube para a vaga, com salário do tamanho do caixa.
      if (realSquad(state).length < SQUAD_MIN) {
        const sub = freeAgent(state, star.pos);
        sub.freeAgent = true;
        state.squad.push(sub);
        meetSquad(state, sub.id);
        sub.role = naturalRole(state, sub);
        fillStarters(state, state.lineup.starters);
        line += ` ${sub.nick}, sem clube, chega para a vaga.`;
      }
      say(line);
    }
  }
  // Só depois de a venda não dar conta: a perda de pontos nunca vem na mesma semana.
  if (!sold && club.money < 0 && debtWeeks(state) >= DEBT.points && memo.points !== season.number) {
    memo.points = season.number;
    season.penalty = (season.penalty ?? 0) + DEBT.pointsLost;
    const left = DEBT.settle * totalWages(state);
    book(state, 'gains', Math.max(0, -club.money - left));
    club.reputation = clamp(club.reputation - 4, 0, 100);
    club.fansMood = clamp(club.fansMood - 6, 0, 100);
    state.board.confidence = clamp(state.board.confidence - 10, 0, 100);
    say(`Dívida fora de controle: a federação tira ${DEBT.pointsLost} pontos do ${club.name}, e os credores fecham acordo. A dívida cai para ${brl(-club.money)}.`);
  }
}

// Minutos de cada um e quanto cada dupla jogou lado a lado.
function timeOnPitch(match) {
  const { enter, leave, place } = match.sim;
  const end = (id) => leave[id] ?? MATCH.possessions;
  const share = (id) => (enter[id] === undefined ? 0 : Math.max(0, end(id) - enter[id]) / MATCH.possessions);
  return {
    minutes: (id) => Math.round(share(id) * 90),
    together: (a, b) => (enter[a] === undefined || enter[b] === undefined ? 0
      : Math.max(0, Math.min(end(a), end(b)) - Math.max(enter[a], enter[b])) / MATCH.possessions),
    place,
  };
}

function updateCards(state, match, p, lines) {
  if (p.suspended > 0) p.suspended -= 1;
  if (!p.suspended) delete p.suspendedFor;
  const red = match.sim.reds.find((r) => r.id === p.id);
  if (red?.fight) return;      // expulso por briga: o gancho e a notícia saem de fights.js, em closeWorldWeek
  if (red) p.suspended = red.second ? 1 : 2;
  else if (match.sim.yellows.includes(p.id)) {
    p.yellows += 1;
    if (p.yellows >= LIFE.yellowsToBan) { p.yellows = 0; p.suspended = 1; }
  } else return;
  if (!p.suspended) return;
  p.suspendedFor = red ? (red.second ? 'segundo amarelo no último jogo' : 'expulsão no último jogo') : 'terceiro cartão amarelo';
  const line = `${p.nick} ${red ? 'foi expulso' : 'levou o terceiro amarelo'} e está fora ${p.suspended === 1 ? 'da próxima rodada' : `das próximas ${p.suspended} rodadas`}.`;
  lines.push(line);
  addNews(state, 'squad', line);
}

function trainingInjury(state, p, intensity, lines) {
  const { rng } = state;
  const tired = ((100 - p.energy) / 45) ** 2;
  const odds = 0.0035 * intensity.risk * (0.3 + tired) * (1 - 0.18 * state.buildings.medical.level) * (has(p, 'professional') ? 0.8 : 1);
  if (!chance(rng, Math.min(0.2, odds))) return;
  p.injuredWeeks = int(rng, 1, 3);
  const line = `${p.nick} se machucou no treino e fica fora por ${p.injuredWeeks} ${p.injuredWeeks === 1 ? 'rodada' : 'rodadas'}.`;
  lines.push(line);
  addNews(state, 'squad', line);
}

function updateSquad(state, match, diff, lines) {
  const { rng } = state;
  const focus = FOCUS[state.training.focus];
  const intensity = INTENSITY[state.training.intensity];
  const gym = state.buildings.gym.level;
  const pitch = BUILDINGS.pitch.growth[state.buildings.pitch.level];
  const time = timeOnPitch(match);
  const pace = (TRAINING_ROUNDS / state.season.totalRounds) ** 0.85;
  const grown = [];
  // Quem voltou de lesão e quem se machucou nesta rodada: a cena do clube lê daqui.
  const lastWeek = { season: state.season.number, round: state.season.round, recovered: [], hurt: [] };
  state.lastWeek = lastWeek;
  for (const p of realSquad(state)) {
    const minutes = time.minutes(p.id);
    const onField = minutes > 0;
    const couldPlay = onField || isAvailable(p);
    const justHurt = match.sim.injured.includes(p.id);
    const wasOut = !justHurt && p.injuredWeeks > 0;
    p.minutes += minutes;
    // Média recente de minutos: é ela que o jogador compara com o combinado.
    if (couldPlay) p.share = Math.round(((p.share ?? EXPECTED[p.role]) * 0.75 + (minutes / 90) * 0.25) * 1000) / 1000;
    p.sharpness = clamp(Math.round(onField
      ? p.sharpness + (minutes / 90) * (4 + (100 - p.sharpness) * 0.22) - (minutes < 30 ? 1 : 0)
      : p.sharpness - (p.sharpness > 40 ? 5 : 1) + intensity.sharp) + (focus.sharp ?? 0), 0, 100);
    if (justHurt) {
      const line = `${p.nick} se machucou e fica fora por ${p.injuredWeeks} ${p.injuredWeeks === 1 ? 'rodada' : 'rodadas'}.`;
      lines.push(line);
      addNews(state, 'squad', line);
    } else if (p.injuredWeeks > 0) {
      p.injuredWeeks -= 1;
      if (p.injuredWeeks === 0) lines.push(`${p.nick} está recuperado da lesão.`);
    } else {
      const gap = clamp((p.pot - p.ovr) / 10, 0.25, 1.2);
      const head = has(p, 'professional') ? 1.1 : has(p, 'party') ? 0.92 : 1;
      const amount = 0.2 * pace * ageGrowth(p.age) * gap * pitch * focus.growth * intensity.growth * head * (0.85 + 0.4 * (minutes / 90)) * (p.age <= 21 ? worldRules(state).youthGrowth : 1);
      if (develop(p, amount)) grown.push(p);
      trainingInjury(state, p, intensity, lines);
    }
    if (wasOut && p.injuredWeeks === 0) lastWeek.recovered.push(p.id);
    else if (!wasOut && p.injuredWeeks > 0) lastWeek.hurt.push(p.id);      // no jogo ou no treino
    updateCards(state, match, p, lines);
    const rest = LIFE.recovery + gym * LIFE.gymRecovery + focus.energy + intensity.energy - (has(p, 'party') ? 2 : 0);
    p.energy = clamp(Math.round(p.energy + (rest + (100 - p.energy) * LIFE.recoveryShare) * worldRules(state).recovery), 0, 100);
    const reaction = diff > 0 ? (onField ? 3 : 1) : diff < 0 ? (onField ? -3 : -1) : 0;
    p.morale = clamp(p.morale + reaction, 0, 100);
    if (p.youth && p.apps > 0 && !p.debuted) {
      p.debuted = true;
      const line = `${p.nick}, cria da base, estreou no time principal.`;
      lines.push(line);
      addNews(state, 'squad', line);
    }
  }
  const links = new Set(slotLinks(state.lineup.formation).map((l) => `${l.a},${l.b}`));
  const near = (a, b) => {
    const [i, j] = [time.place[a], time.place[b]];
    return links.has(i < j ? `${i},${j}` : `${j},${i}`);
  };
  growBonds(state, time.together, near);
  weeklyMorale(state, lines);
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
  const prize = niceMoney(seasonPrize(div, position, teams) * worldRules(state).prizes);
  const name = DIVISIONS[div].name;
  const lines = [];
  if (champion && div === last) lines.push('Campeão da Série A! O terreno que seu pai deixou virou a casa do melhor time do Brasil.');
  else if (champion) lines.push(`Campeão ${divisionText(div, 'de')}!`);
  else lines.push(`${position}º lugar ${divisionText(div, 'em')}.`);
  if (promoted) lines.push(`Acesso garantido: na próxima temporada tem ${DIVISIONS[next].name}.`);
  if (relegated) lines.push(`Rebaixado ${divisionText(next, 'para')}. Hora de reconstruir.`);
  const scorer = state.squad.reduce((a, b) => (b.goals > a.goals ? b : a));
  if (scorer.goals > 0) lines.push(`Artilheiro do time: ${scorer.nick}, com ${scorer.goals} ${scorer.goals === 1 ? 'gol' : 'gols'}.`);
  lines.push(`Prêmio pela campanha: ${brl(prize)}, pago na virada da temporada.`);

  judgeSeason(state, position, lines);
  const leaving = realSquad(state).filter((p) => p.contract.seasons <= 1 && !p.loan).map((p) => p.nick);
  if (leaving.length) lines.push(`Contrato no fim: ${leaving.join(', ')}. Renove antes da virada ou ${leaving.length === 1 ? 'ele sai' : 'eles saem'} de graça.`);

  season.over = true;
  season.summary = { position, champion, promoted, relegated, prize, divisionName: name, nextDivisionName: DIVISIONS[next].name, lines };
  if (champion) stats.titles += 1;
  if (champion && div === last) state.sim.worldTitles += 1;
  addNews(state, 'story', lines[0]);
  if (!champion) {
    const winner = teamById(state, leagueTable(state)[0].teamId);
    addNews(state, 'club', `${winner.name} é o campeão ${divisionText(div, 'de')}.`);
  }
}

export function quickSim(state) {
  // Se já houver partida ao vivo, simula só o que falta.
  if (!state.match) {
    const started = startMatch(state);
    if (!started.ok) return started;
  }
  while (stepMatch(state, true));
  return finishMatch(state);
}
