import { BALANCE, DIVISIONS, PLAYER_TEAM_ID, POSITIONS, SQUAD_MAX } from './constants.js';
import { CLUBS } from './names.js';
import { chance, gauss, int, range, shuffle } from './rng.js';
import { addNews, brl, clamp, fail, nextId } from './util.js';
import { leagueTable, makeFixtures, teamById } from './league.js';
import { autoLineup } from './lineup.js';
import { BUILDINGS } from './buildings.js';
import { priceLimits, refPrice } from './economy.js';
import { playerValue, playerWage, youthPlayer } from './players.js';
import { refreshMarket } from './market.js';

const RANKS = [4, 2.5, 1, 0, -1, -2.5, -4];   // sempre há favorito e azarão
const IDEAL = { GK: 2, DEF: 6, MID: 6, ATT: 4 };

export function newOpponent(state, club, division, offset) {
  const { rng } = state;
  const base = BALANCE.strength[division] + offset + gauss(rng, 0, 0.8);
  const sector = () => clamp(Math.round(base + gauss(rng, 0, 2)), 5, 97);
  return {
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
}

// Mesma divisão: ficam os que não subiram nem caíram. Outra divisão: quem subiu junto acompanha.
function nextOpponents(state, table, oldDivision) {
  const { rng } = state;
  const division = state.season.division;
  const kept = [];
  for (const row of table) {
    if (row.teamId === PLAYER_TEAM_ID) continue;
    const team = teamById(state, row.teamId);
    const goesUp = row.pos <= 2 && oldDivision < DIVISIONS.length - 1;
    const goesDown = row.pos === 8 && oldDivision > 0;
    if (division === oldDivision && !goesUp && !goesDown) {
      for (const key of ['atk', 'mid', 'def']) {
        team[key] = clamp(Math.round(team[key] * 0.8 + BALANCE.strength[division] * 0.2 + gauss(rng, 0, 1.5)), 5, 97);
      }
      kept.push(team);
    } else if (division > oldDivision && goesUp) {
      const { name, short, colors, id } = team;
      kept.push({ ...newOpponent(state, { name, short, colors }, division, -2.5), id });
    }
  }
  const player = teamById(state, PLAYER_TEAM_ID);
  const taken = new Set([player, ...kept].map((t) => t.name));
  const shorts = new Set([player, ...kept].map((t) => t.short));
  const pool = shuffle(rng, CLUBS[division].filter((c) => !taken.has(c.name)));
  const ranks = shuffle(rng, RANKS);
  while (kept.length < 7) {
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
    club.fans = Math.round(club.fans * 1.4);
    club.fansMood = clamp(club.fansMood + 8, 0, 100);
    club.reputation = clamp(Math.max(club.reputation + 4, BALANCE.reputation[season.division] - 6), 0, 100);
    lines.push(`Bem-vindo à ${DIVISIONS[season.division].name}!`);
    addNews(state, 'story', `O ${club.name} chega à ${DIVISIONS[season.division].name}. Seu pai teria orgulho.`);
  } else if (relegated) {
    club.fans = Math.round(club.fans * 0.75);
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
  state.teams = nextOpponents(state, table, oldDivision);
  const intake = youthIntake(state, lines);
  season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  autoLineup(state);
  refreshMarket(state, false);
  addNews(state, 'club', `Começa a temporada ${season.number} na ${DIVISIONS[season.division].name}.`);
  return { ok: true, lines, intake };
}
