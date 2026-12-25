import { BALANCE } from './constants.js';
import { BR } from './names.js';
import { int, gauss, pick, chance } from './rng.js';
import { clamp, nextId, niceMoney } from './util.js';

export function playerValue({ ovr, pot, age }) {
  const base = 1150 * Math.exp(0.2 * (ovr - 34));
  const ageFactor = age <= 23 ? 1.2 : age <= 27 ? 1.1 : age <= 29 ? 0.95 : age <= 31 ? 0.7 : age <= 33 ? 0.45 : 0.25;
  const potential = 1 + Math.max(0, pot - ovr) * (age <= 23 ? 0.03 : 0.015);
  return niceMoney(base * ageFactor * potential);
}

export const playerWage = (ovr) => Math.max(20, Math.round((52 * Math.exp(0.128 * (ovr - 34))) / 5) * 5);

export function createPlayer(state, { name, nick, age, pos, ovr, pot, youth = false }) {
  const force = clamp(Math.round(ovr), 1, 99);
  const player = {
    id: nextId(state, 'p'),
    name,
    nick,
    age,
    pos,
    ovr: force,
    pot: clamp(Math.round(pot), force, 99),
    energy: 100,
    morale: 60,
    wage: playerWage(force),
    value: 0,
    injuredWeeks: 0,
    goals: 0,
    apps: 0,
    youth,
    dev: 0,   // fração de evolução acumulada (interno da SIM)
  };
  player.value = playerValue(player);
  return player;
}

function uniqueIdentity(state) {
  const everyone = [...state.squad, ...state.market.listings.map((l) => l.player)];
  const nicks = new Set(everyone.map((p) => p.nick));
  const names = new Set(everyone.map((p) => p.name));
  let name = '';
  for (let i = 0; i < 30 && (!name || names.has(name)); i++) name = `${pick(state.rng, BR.first)} ${pick(state.rng, BR.last)}`;
  let nick = pick(state.rng, BR.nick);
  for (let i = 0; i < 30 && nicks.has(nick); i++) nick = pick(state.rng, BR.nick);
  if (nicks.has(nick)) nick = name;
  return { name, nick };
}

export function randomPlayer(state, { pos, mean, sd = 3.5 }) {
  const { rng } = state;
  const age = int(rng, 18, 33);
  const ovr = gauss(rng, mean - (age <= 20 ? 3 : 0), sd);
  const room = age <= 20 ? int(rng, 6, 18) : age <= 23 ? int(rng, 4, 14) : age <= 26 ? int(rng, 1, 8) : age <= 29 ? int(rng, 0, 3) : 0;
  return createPlayer(state, { ...uniqueIdentity(state), age, pos, ovr, pot: ovr + room });
}

export function youthPlayer(state, pos, academyLevel) {
  const { rng } = state;
  const base = BALANCE.strength[state.season.division];
  const ovr = gauss(rng, base - 10 + academyLevel * 1.7, 2);
  const star = chance(rng, 0.08 + academyLevel * 0.05) ? 6 : 0;
  const pot = gauss(rng, base + 1 + academyLevel * 4 + star, 3.5);
  return createPlayer(state, { ...uniqueIdentity(state), age: int(rng, 16, 18), pos, ovr, pot: Math.max(pot, ovr + 4), youth: true });
}

// Garoto da comunidade: completa o time por um jogo e vai embora.
export function communityKid(state, pos) {
  const kid = createPlayer(state, {
    ...uniqueIdentity(state),
    age: int(state.rng, 16, 19),
    pos,
    ovr: BALANCE.strength[state.season.division] * 0.55,
    pot: 40,
  });
  kid.wage = 0;
  kid.value = 0;
  kid.temp = true;
  return kid;
}

// Soma fração de evolução; devolve quantos pontos inteiros mudou.
export function develop(player, amount) {
  player.dev += amount;
  let gained = 0;
  while (player.dev >= 1 && player.ovr < player.pot) {
    player.dev -= 1;
    player.ovr += 1;
    gained += 1;
  }
  if (player.ovr >= player.pot) player.dev = Math.min(player.dev, 0);
  if (gained) player.value = playerValue(player);
  return gained;
}
