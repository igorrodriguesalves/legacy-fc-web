import { BALANCE, PLAYER_TEAM_ID } from './constants.js';
import { clamp, fail, totalWages } from './util.js';
import { nextFixture, recentForm } from './league.js';
import { BUILDINGS, storeIncomeAt, totalUpkeep } from './buildings.js';

export const capacityOf = (level) => BUILDINGS.stadium.capacity[level];
export const stadiumCapacity = (state) => capacityOf(state.buildings.stadium.level);
export const refPrice = (state) => BALANCE.refPrice[state.season.division];
export const priceLimits = (state) => ({ min: 1, max: refPrice(state) * 4 });

export function setTicketPrice(state, price) {
  const { min, max } = priceLimits(state);
  if (state.match) return fail('Os ingressos deste jogo já foram vendidos.');
  if (typeof price !== 'number' || !Number.isFinite(price)) return fail('Informe um preço válido para o ingresso.');
  state.club.ticketPrice = clamp(Math.round(price), min, max);
  return { ok: true, price: state.club.ticketPrice, min, max };
}

function formShare(state) {
  const form = recentForm(state, PLAYER_TEAM_ID);
  if (!form.length) return 0.5;
  return form.reduce((s, r) => s + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0) / (form.length * 3);
}

// Quanta gente quer ir ao jogo, sem o limite do estádio.
export function ticketDemand(state, fixture) {
  const { division } = state.season;
  const { fans, fansMood, ticketPrice } = state.club;
  const base = fans * 0.55 + BALANCE.casual[division];
  const mood = 0.6 + fansMood / 150;
  const form = 0.85 + 0.3 * formShare(state);
  const rival = 0.9 + 0.2 * Math.min(1.5, (fixture?.opponent.fans ?? 0) / BALANCE.teamFans[division]);
  const price = Math.exp(-1.25 * (ticketPrice / refPrice(state) - 1));
  return base * mood * form * rival * Math.min(1.6, price);
}

// Jogo fora: estádio do mandante, com procura do tamanho da divisão e da torcida dele.
export const awayDemand = (state, home) => BALANCE.awayCrowd[state.season.division]
  * (0.6 + 0.4 * (home.fans / BALANCE.teamFans[state.season.division])) + state.club.fans * 0.03;

export const expectedAttendance = (state, fixture) => Math.min(stadiumCapacity(state), Math.round(ticketDemand(state, fixture)));

export function sponsorIncome(state) {
  const base = BALANCE.sponsor[state.season.division];
  const reputation = 0.85 + state.club.reputation / 250;
  return Math.round(base * reputation * BUILDINGS.office.sponsor[state.buildings.office.level]);
}

export const storeIncome = (state) => storeIncomeAt(state, state.buildings.store.level);

export function weeklyForecast(state) {
  const fixture = nextFixture(state);
  let tickets = 0;
  if (state.match) tickets = state.match.isHome ? state.match.attendance * state.club.ticketPrice : 0;
  else if (fixture?.isHome) tickets = expectedAttendance(state, fixture) * state.club.ticketPrice;
  const income = { tickets, sponsor: sponsorIncome(state), store: storeIncome(state), prize: 0, sales: 0 };
  const expense = { wages: totalWages(state), upkeep: totalUpkeep(state), construction: 0, signings: 0 };
  return { income, expense, net: sum(income) - sum(expense) };
}

export const sum = (obj) => Object.values(obj).reduce((s, v) => s + v, 0);
