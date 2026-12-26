import { BALANCE, DIVISIONS, LIFE, PLAYER_TEAM_ID, POSITIONS, SQUAD_MAX } from './constants.js';
import { CLUBS } from './names.js';
import { chance, gauss, int, range, shuffle } from './rng.js';
import { addNews, book, brl, clamp, fail, nextId, niceMoney, round2, thousands } from './util.js';
import { divisionInfo, divisionText, leagueTable, makeFixtures, stadiumLevelFor, stadiumStyleFor, teamById } from './league.js';
import { autoLineup, removeTemps } from './lineup.js';
import { BUILDINGS } from './buildings.js';
import { priceLimits, refPrice } from './economy.js';
import { freeAgent, marketWage, playerValue, roundWage, youthPlayer } from './players.js';
import { meetSquad, pruneBonds } from './bonds.js';
import { ensureCaptain, naturalRole } from './social.js';
import { expireContracts } from './contracts.js';
import { ensureRival } from './rivals.js';
import { setObjective } from './board.js';
import { refreshMarket } from './market.js';
import { commercialSeason } from './commercial.js';
import { seasonWorld } from './world-hooks.js';
import { seasonPress } from './press-hooks.js';
import { worldRules } from './world-core.js';
import { assignSponsors } from './commercial-branding.js';
import { noteRetire, seasonHistory } from './history.js';

const IDEAL ={ GK: 2, DEF: 6, MID: 6, ATT: 4 };
const LAST = DIVISIONS.length - 1;
const force = (t) => (t.atk + t.mid + t.def) / 3;
const listNames = (names) => names.join(', ').replace(/, ([^,]+)$/, ' e $1');

// No topo do país os favoritos correm atrás: cada título seu na Série A faz os candidatos investirem, e temporada sem título esfria a perseguição.
export const titleChase = (state) => state.sim.titleHeat ?? Math.min(BALANCE.titleChase.cap, (state.sim.worldTitles ?? 0) * BALANCE.titleChase.step);
// Centro do pelotão: a força de um rival comum da divisão. A perseguição não mexe nele: quem briga para não cair segue do mesmo tamanho.
export const leagueStrength = (state, division) => BALANCE.strength[division] + BALANCE.rivalEdge[division];
// Força mínima do favorito de ordem i (0 = o primeiro). Na Série A soma a perseguição: todos os favoritos investem juntos,
// e o título fica entre vários candidatos em vez de um só.
export const favoriteLevel = (state, division, i) => leagueStrength(state, division) + BALANCE.rankTop[division] - i * BALANCE.favoriteStep[division]
  + (division === LAST ? titleChase(state) : 0);
// Nível do clube em crise mais forte: abaixo do último do pelotão.
export const crisisLevel = (state, division) => leagueStrength(state, division) - BALANCE.rankLow[division] - BALANCE.crisisDrop[division];

// Do favorito ao último do pelotão; os clubes em crise vêm no fim da lista.
function leagueRanks(division, size) {
  const top = BALANCE.rankTop[division];
  const low = BALANCE.rankLow[division];
  const body = Math.max(2, size - BALANCE.crisisClubs[division]);
  return Array.from({ length: size }, (_, i) => (i < body ? top - ((top + low) * i) / (body - 1) : -low - BALANCE.crisisDrop[division] - (i - body)));
}

// Todo campeonato com queda tem clubes em crise: os mais fracos da liga ficam, no máximo, no nível de crise.
// Quem sobe sempre encontra rivais do seu tamanho, e só cai quem ficar atrás deles.
function settleCrisis(state, rivals, division) {
  const count = BALANCE.crisisClubs[division];
  for (const team of rivals) delete team.crisis;
  if (!count) return [];
  const top = crisisLevel(state, division);
  const weakest = rivals.slice().sort((a, b) => force(a) - force(b)).slice(0, count);
  weakest.forEach((team, i) => {
    const cut = force(team) - (top - (count - 1 - i));
    if (cut > 0) for (const key of ['atk', 'mid', 'def']) team[key] = clamp(Math.round(team[key] - cut + gauss(state.rng, 0, 0.6)), 5, 97);
    team.crisis = true;
  });
  return weakest;
}

// E todo campeonato tem favoritos: os rivais mais fortes nunca ficam abaixo do topo do pelotão. Sem isso, a liga
// amolecia com o tempo (quem fica volta para o meio) e, na Série A, ninguém corria atrás de quem ganha sempre.
function settleFavorites(state, rivals, division) {
  const count = BALANCE.favorites[division];
  for (const team of rivals) delete team.favorite;
  const strongest = rivals.slice().sort((a, b) => force(b) - force(a)).slice(0, count);
  strongest.forEach((team, i) => {
    const lift = favoriteLevel(state, division, i) - force(team);
    if (lift > 0) for (const key of ['atk', 'mid', 'def']) team[key] = clamp(Math.round(team[key] + lift + gauss(state.rng, 0, 0.6)), 5, 99);
    team.favorite = true;
  });
  return strongest;
}

export function newOpponent(state, club, division, offset) {
  const { rng } = state;
  const base = leagueStrength(state, division) + offset + gauss(rng, 0, 0.8);
  const sector = () => clamp(Math.round(base + gauss(rng, 0, 2)), 5, 97);
  const team = {
    id: nextId(state, 't'),
    name: club.name,
    short: club.short,
    colors: { ...club.colors },
    atk: sector(),
    mid: sector(),
    def: sector(),
    fans: Math.round(BALANCE.teamFans[division] * range(rng, 0.65, 1.25) * (1 + offset / 20)),
    isPlayer: false,
  };
  team.stadiumLevel = stadiumLevelFor(team, division);
  team.stadiumStyle = stadiumStyleFor(state, team);
  return ensureRival(state, team);
}

// Mesma divisão: ficam os que não subiram nem caíram. Outra divisão: quem subiu ou caiu junto acompanha.
function nextOpponents(state, table, oldDivision, rules) {
  const { rng } = state;
  const division = state.season.division;
  const kept = [];
  const gone = new Set();
  for (const row of table) {
    if (row.teamId === PLAYER_TEAM_ID) continue;
    const team = teamById(state, row.teamId);
    const goesUp = row.pos <= rules.promote;
    const goesDown = row.pos > rules.teams - rules.relegate;
    if (division === oldDivision && !goesUp && !goesDown) {
      for (const key of ['atk', 'mid', 'def']) {
        team[key] = clamp(Math.round(team[key] * 0.8 + leagueStrength(state, division) * 0.2 + gauss(rng, 0, 1.5)), 5, 97);
      }
      team.form = round2(team.form * 0.3);
      team.wear = 0;
      kept.push(team);
    } else if ((division > oldDivision && goesUp) || (division < oldDivision && goesDown)) {
      const { name, short, colors, id, stadiumLevel, stadiumStyle, coach, style } = team;
      // Quem sobe junto chega do tamanho de quem subiu; quem cai junto ainda é time de cima.
      const moved = newOpponent(state, { name, short, colors }, division, goesUp ? -BALANCE.rankLow[division] - BALANCE.comeUp : BALANCE.rankTop[division] * BALANCE.comeDown);
      kept.push({ ...moved, id, coach, style, stadiumStyle, stadiumLevel: Math.max(stadiumLevel, moved.stadiumLevel) });
    } else gone.add(team.name);
  }
  const player = teamById(state, PLAYER_TEAM_ID);
  const taken = new Set([player, ...kept].map((t) => t.name));
  const shorts = new Set([player, ...kept].map((t) => t.short));
  // Quem acabou de sair da divisão só volta se faltar clube.
  const pool = shuffle(rng, CLUBS[division].filter((c) => !taken.has(c.name))).sort((a, b) => gone.has(b.name) - gone.has(a.name));
  const size = DIVISIONS[division].teams - 1;
  const ranks = shuffle(rng, leagueRanks(division, size));
  while (kept.length < size) {
    const club = pool.pop();
    kept.push(newOpponent(state, { ...club, short: uniqueShort(club.short, shorts) }, division, ranks[kept.length]));
  }
  return [player, ...kept];
}

export function uniqueShort(short, taken) {
  let out = short;
  for (const last of 'XYZWKQJABCDEFGH') {
    if (!taken.has(out)) break;
    out = short.slice(0, 2) + last;
  }
  taken.add(out);
  return out;
}

function ageSquad(state, lines) {
  const { rng } = state;
  const care = state.buildings.gym.level * 0.35 + (state.training.focus === 'physical' ? 0.4 : 0);
  const staying = [];
  for (const p of state.squad) {
    p.age += 1;
    const legs = p.pos === 'GK' ? p.age - 3 : p.age;   // goleiro dura mais
    if (legs >= 34 && chance(rng, Math.min(1, (legs - 33) * 0.22))) {
      const line = `${p.nick} pendurou as chuteiras aos ${p.age} anos.`;
      lines.push(line);
      addNews(state, 'squad', line);
      noteRetire(state, p);      // a memória do clube registra a aposentadoria
      continue;
    }
    if (legs > 31) {
      const drop = Math.max(0, Math.round(int(rng, 1, 3) + (legs >= 34 ? 1 : 0) - care));
      p.ovr = Math.max(1, p.ovr - drop);
      p.pot = p.ovr;
      p.dev = 0;
    }
    p.goals = 0;
    p.apps = 0;
    p.energy = 100;
    p.injuredWeeks = Math.max(0, p.injuredWeeks - 4);
    p.morale = Math.round((p.morale + 60) / 2);
    p.value = playerValue(p);
    p.minutes = 0;
    p.yellows = 0;
    p.share = null;
    p.sharpness = Math.round(p.sharpness * 0.4 + 36);
    p.memos = p.memos.filter((m) => m.weeks > 3).map((m) => ({ ...m, weeks: 2 }));
    delete p.promise;
    delete p.roleWeek;
    delete p.lift;
    delete p.liftGames;
    delete p.freeAgent;      // chegou sem clube e ficou para outra temporada: agora é jogador do clube, com valor de revenda
    staying.push(p);
  }
  state.squad = staying;
}

function neediest(state) {
  const count = (pos) => state.squad.filter((p) => p.pos === pos).length;
  return POSITIONS.reduce((a, b) => (count(b) / IDEAL[b] < count(a) / IDEAL[a] ? b : a));
}

function youthIntake(state, lines) {
  const level = state.buildings.academy.level;
  const intake = [];
  const add = () => {
    const kid = youthPlayer(state, neediest(state), level);
    state.squad.push(kid);
    intake.push(kid);
  };
  for (let i = 0; i < BUILDINGS.academy.intake[level] && state.squad.length < SQUAD_MAX; i++) add();
  while (!state.squad.some((p) => p.pos === 'GK')) add();
  for (const p of intake) meetSquad(state, p.id);
  if (intake.length) {
    const names = intake.map((p) => `${p.nick} (${p.age} anos)`).join(', ');
    lines.push(`${intake.length === 1 ? 'Chega' : 'Chegam'} da base: ${names}.`);
    addNews(state, 'squad', `${intake.length === 1 ? 'Novidade' : 'Novidades'} da base: ${names}.`);
  } else lines.push('Elenco cheio: ninguém subiu da base.');
  return intake;
}

// Elenco furado por contrato vencido: o auxiliar junta gente sem clube, um degrau abaixo.
// Depois de um acesso ele completa um elenco maior: jogador do nível da divisão nova quer a vitrine.
function fillWithFreeAgents(state, lines, promoted) {
  const names = [];
  while (state.squad.length < BALANCE.squadFill[promoted ? 1 : 0]) {
    const p = freeAgent(state, neediest(state));
    p.freeAgent = true;      // veio de graça: nesta temporada não tem valor de revenda (ver sellPrice)
    state.squad.push(p);
    meetSquad(state, p.id);
    names.push(p.nick);
  }
  if (!names.length) return;
  const listed = listNames(names);
  lines.push(`Sem clube, ${listed} ${names.length === 1 ? 'chega' : 'chegam'} por uma temporada para completar o elenco.`);
  addNews(state, 'squad', `Para completar o elenco, ${names.length === 1 ? 'chega' : 'chegam'} ${listed}.`);
}

// Subiu: cláusula de acesso puxa os salários para perto do que a divisão paga. Caiu: todo mundo corta.
function adjustWages(state, promoted, relegated) {
  for (const p of state.squad) {
    const fair = marketWage(state, p);
    if (promoted) p.wage = Math.max(p.wage, roundWage(fair * 0.85));
    else if (relegated) p.wage = Math.min(roundWage(p.wage * 0.8), roundWage(fair * 1.1));
  }
}

function payPrize(state, prize) {
  state.club.money += prize;
  const last = state.finance.history[0];
  last.income.prize += prize;
  last.net += prize;
  last.balance += prize;
}

export function startNextSeason(state) {
  const { season, club } = state;
  if (!season.over) return fail('A temporada ainda não terminou.');
  const { prize, promoted, relegated, position, champion } = season.summary;
  const table = leagueTable(state);
  const oldDivision = season.division;
  const rules = divisionInfo(state);
  const lines = [`Prêmio recebido: ${brl(prize)}.`];
  payPrize(state, prize);

  season.number += 1;
  season.round = 0;
  season.over = false;
  season.summary = null;
  delete season.penalty;
  // Guarda a última vez que subiu e que caiu: a diretoria, o aviso do acesso e as telas leem daqui.
  if (promoted) state.sim.promotedSeason = season.number;
  if (relegated) state.sim.relegatedSeason = season.number;
  season.division = oldDivision + (promoted ? 1 : relegated ? -1 : 0);
  state.stats.bestDivision = Math.max(state.stats.bestDivision, season.division);
  state.pendingEvent = null;
  if (oldDivision === LAST) {
    const { step, cool, cap } = BALANCE.titleChase;
    state.sim.titleHeat = round2(clamp(titleChase(state) + (champion ? step : -cool), 0, cap));
  }
  // Cota de TV da divisão: entra na abertura da temporada, na hora de montar o elenco.
  let quota = 0;
  if (BALANCE.quota[season.division] > 0) {
    quota = niceMoney(BALANCE.quota[season.division] * worldRules(state).prizes);
    book(state, 'tv', quota);
    lines.push(`Cota de TV ${divisionText(season.division, 'de')}: ${brl(quota)}, paga na abertura da temporada.`);
  }

  const oldRef = BALANCE.refPrice[oldDivision];
  if (promoted) {
    // Salto de torcida: a cidade, o estado e o país passam a acompanhar o clube.
    const natural = BALANCE.fansTarget[season.division] * 0.88;
    club.fans = Math.round(Math.max(club.fans * 1.3, club.fans + (natural - club.fans) * 0.6));
    lines.push(`A torcida cresceu: agora são ${thousands(club.fans)} torcedores.`);
    club.fansMood = clamp(club.fansMood + 8, 0, 100);
    club.reputation = clamp(Math.max(club.reputation + 4, BALANCE.reputation[season.division] - 6), 0, 100);
    lines.push(`Bem-vindo ${divisionText(season.division, 'a')}!`);
    addNews(state, 'story', `O ${club.name} chega ${divisionText(season.division, 'a')}. Seu pai teria orgulho.`);
  } else if (relegated) {
    club.fans = Math.round(club.fans * 0.7);
    club.fansMood = clamp(club.fansMood - 8, 0, 100);
    club.reputation = clamp(club.reputation - 6, 0, 100);
    lines.push(`Recomeço ${divisionText(season.division, 'em')}.`);
  }
  if (refPrice(state) !== oldRef) {
    lines.push(`Ingresso de referência da divisão: ${brl(refPrice(state))}. Confira o seu preço.`);
    club.ticketPrice = Math.min(club.ticketPrice, priceLimits(state).max);
  }

  removeTemps(state);   // a escalação automática pode ter chamado garotos da comunidade depois da última rodada
  expireContracts(state, lines);
  ageSquad(state, lines);
  adjustWages(state, promoted, relegated);
  state.teams = nextOpponents(state, table, oldDivision, rules);
  const favorites = settleFavorites(state, state.teams.filter((t) => !t.isPlayer), season.division);
  if (oldDivision === LAST && champion && favorites.length) {
    const line = `O título mexeu com a Série A: ${listNames(favorites.slice(0, 2).map((t) => t.name))} investiram para tirar a taça de você.`;
    lines.push(line);
    addNews(state, 'club', line);
  }
  const crisis = settleCrisis(state, state.teams.filter((t) => !t.isPlayer), season.division);
  if (crisis.length) {
    const line = `Em crise ${divisionText(season.division, 'em')}: ${listNames(crisis.map((t) => t.name))}. São os candidatos à queda.`;
    lines.push(line);
    addNews(state, 'club', line);
  }
  const intake = youthIntake(state, lines);
  fillWithFreeAgents(state, lines, promoted);
  pruneBonds(state);
  for (const key of Object.keys(state.bonds)) state.bonds[key] = round2(state.bonds[key] * 0.9 + 4);   // férias esfriam um pouco
  ensureCaptain(state);
  for (const p of state.squad) p.role = naturalRole(state, p);    // conversa de começo de temporada
  state.offers = [];
  state.talks = { used: 0, max: LIFE.talksPerWeek };
  season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  season.totalRounds = season.fixtures.length;
  autoLineup(state);
  setObjective(state, { promoted });
  refreshMarket(state, false);
  const com = commercialSeason(state, { position, champion, promoted, relegated });
  lines.push(...com.lines);
  assignSponsors(state, { turn: true });
  addNews(state, 'club', `Começa a temporada ${season.number} ${divisionText(season.division, 'em')}.`);
  seasonWorld(state, lines);
  seasonPress(state, { promoted, relegated }, lines);
  seasonHistory(state, { promoted, relegated }, lines);      // por último: despedidas da virada e a chegada à divisão (docs/LEGADO.md)
  return { ok: true, lines, intake, sponsorBonus: com.bonus, tvQuota: quota };
}
