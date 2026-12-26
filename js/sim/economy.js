import { BALANCE, PLAYER_TEAM_ID } from './constants.js';
import { clamp, fail, totalWages } from './util.js';
import { nextFixture, recentForm } from './league.js';
import { caravanFactor, gateClosed, gateFactor, supportTotal } from './stands.js';
import { BUILDINGS, storeIncomeAt, totalUpkeep } from './buildings.js';
import { caravanFans, commercialForecast } from './commercial.js';
import { pressGate, pressTvGate } from './press-hooks.js';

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
  const draw = BUILDINGS.stadium.draw[state.buildings.stadium.level] ?? 1;
  return base * mood * form * rival * Math.min(1.6, price) * draw * gateFactor(state, fixture) * pressGate(state);
}

// Jogo fora: estádio do mandante, com procura do tamanho da divisão e da torcida dele.
export const awayDemand = (state, home) => BALANCE.awayCrowd[state.season.division]
  * (0.6 + 0.4 * (home.fans / BALANCE.teamFans[state.season.division])) + (state.club.fans * 0.03 + caravanFans(state)) * caravanFactor(state, nextFixture(state));

export const expectedAttendance = (state, fixture) => (gateClosed(state) ? 0 : Math.round(Math.min(stadiumCapacity(state), ticketDemand(state, fixture)) * pressTvGate(state, fixture.round)));

export const storeIncome = (state) => storeIncomeAt(state, state.buildings.store.level);

export function weeklyForecast(state) {
  const fixture = nextFixture(state);
  let tickets = 0;
  if (state.match) tickets = state.match.isHome ? state.match.attendance * state.club.ticketPrice : 0;
  else if (fixture?.isHome) tickets = expectedAttendance(state, fixture) * state.club.ticketPrice;
  // Bônus de vitória dos patrocinadores fica de fora: só entra quando o jogo é ganho.
  const com = commercialForecast(state);
  const income = { tickets, sponsor: com.sponsors, members: com.members, ventures: com.ventures, store: storeIncome(state), prize: 0, sales: 0, extras: 0, tv: 0 };
  const expense = { wages: totalWages(state), upkeep: totalUpkeep(state) + com.upkeep + supportTotal(state), construction: 0, signings: 0, fines: 0, misc: 0 };
  return { income, expense, net: sum(income) - sum(expense) };
}

export const sum = (obj) => Object.values(obj).reduce((s, v) => s + v, 0);
