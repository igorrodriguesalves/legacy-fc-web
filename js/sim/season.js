import { BALANCE, DIVISIONS, PLAYER_TEAM_ID, POSITIONS, SQUAD_MAX } from './constants.js';
import { CLUBS } from './names.js';
import { chance, gauss, int, range, shuffle } from './rng.js';
import { addNews, brl, clamp, fail, nextId, thousands } from './util.js';
import { divisionInfo, leagueTable, makeFixtures, stadiumLevelFor, stadiumStyleFor, teamById } from './league.js';
import { autoLineup } from './lineup.js';
import { BUILDINGS } from './buildings.js';
import { priceLimits, refPrice } from './economy.js';
import { playerValue, playerWage, youthPlayer } from './players.js';
import { refreshMarket } from './market.js';

const RANK_SPREAD = 4;   // do favorito (+4) ao azarão (-4)
const LAST_BRAZILIAN = 3;   // até a Nacional os clubes são do país
const IDEAL = { GK: 2, DEF: 6, MID: 6, ATT: 4 };

// No topo do mundo os rivais correm atrás: cada título mundial seu deixa a liga um pouco mais forte.
const leagueStrength = (state, division) => BALANCE.strength[division]
  + (division === DIVISIONS.length - 1 ? Math.min(12, state.sim.worldTitles * 1.5) : 0);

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
  return team;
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
      kept.push(team);
    } else if ((division > oldDivision && goesUp) || (division < oldDivision && goesDown && oldDivision <= LAST_BRAZILIAN)) {
      const { name, short, colors, id, stadiumLevel, stadiumStyle } = team;
      const moved = newOpponent(state, { name, short, colors }, division, goesUp ? -2.5 : 2.5);
      kept.push({ ...moved, id, stadiumStyle, stadiumLevel: Math.max(stadiumLevel, moved.stadiumLevel) });
    } else gone.add(team.name);
  }
  const player = teamById(state, PLAYER_TEAM_ID);
  const taken = new Set([player, ...kept].map((t) => t.name));
  const shorts = new Set([player, ...kept].map((t) => t.short));
  // Quem acabou de sair da divisão só volta se faltar clube.
  const pool = shuffle(rng, CLUBS[division].filter((c) => !taken.has(c.name))).sort((a, b) => gone.has(b.name) - gone.has(a.name));
  const size = DIVISIONS[division].teams - 1;
  const ranks = shuffle(rng, Array.from({ length: size }, (_, i) => RANK_SPREAD * (1 - (2 * i) / (size - 1))));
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
    p.wage = playerWage(p.ovr);
    p.value = playerValue(p);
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
  while (state.squad.length < 16 || !state.squad.some((p) => p.pos === 'GK')) add();
  if (intake.length) {
    const names = intake.map((p) => `${p.nick} (${p.age} anos)`).join(', ');
    lines.push(`Chegam da base: ${names}.`);
    addNews(state, 'squad', `Novidades da base: ${names}.`);
  } else lines.push('Elenco cheio: ninguém subiu da base.');
  return intake;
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
  const { prize, promoted, relegated } = season.summary;
  const table = leagueTable(state);
  const oldDivision = season.division;
  const rules = divisionInfo(state);
  const lines = [`Prêmio recebido: ${brl(prize)}.`];
  payPrize(state, prize);

  season.number += 1;
  season.round = 0;
  season.over = false;
  season.summary = null;
  season.division = oldDivision + (promoted ? 1 : relegated ? -1 : 0);
  state.stats.bestDivision = Math.max(state.stats.bestDivision, season.division);
  state.pendingEvent = null;

  const oldRef = BALANCE.refPrice[oldDivision];
  if (promoted) {
    // Salto de torcida: a cidade, o estado e o país passam a acompanhar o clube.
    const natural = BALANCE.fansTarget[season.division] * 0.88;
    club.fans = Math.round(Math.max(club.fans * 1.3, club.fans + (natural - club.fans) * 0.6));
    lines.push(`A torcida cresceu: ${thousands(club.fans)} torcedores.`);
    club.fansMood = clamp(club.fansMood + 8, 0, 100);
    club.reputation = clamp(Math.max(club.reputation + 4, BALANCE.reputation[season.division] - 6), 0, 100);
    lines.push(`Bem-vindo à ${DIVISIONS[season.division].name}!`);
    addNews(state, 'story', `O ${club.name} chega à ${DIVISIONS[season.division].name}. Seu pai teria orgulho.`);
  } else if (relegated) {
    club.fans = Math.round(club.fans * 0.7);
    club.fansMood = clamp(club.fansMood - 8, 0, 100);
    club.reputation = clamp(club.reputation - 6, 0, 100);
    lines.push(`Recomeço na ${DIVISIONS[season.division].name}.`);
  }
  if (refPrice(state) !== oldRef) {
    lines.push(`Ingresso de referência da divisão: ${brl(refPrice(state))}. Confira o seu preço.`);
    club.ticketPrice = Math.min(club.ticketPrice, priceLimits(state).max);
  }

  ageSquad(state, lines);
  if (relegated) for (const p of state.squad) p.wage = Math.max(20, Math.round((p.wage * 0.8) / 5) * 5);
  state.teams = nextOpponents(state, table, oldDivision, rules);
  const intake = youthIntake(state, lines);
  season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  season.totalRounds = season.fixtures.length;
  autoLineup(state);
  refreshMarket(state, false);
  addNews(state, 'club', `Começa a temporada ${season.number} na ${DIVISIONS[season.division].name}.`);
  return { ok: true, lines, intake };
}
