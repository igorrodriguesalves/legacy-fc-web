import { BALANCE, POSITIONS, SQUAD_MAX, SQUAD_MIN } from './constants.js';
import { chance, range, shuffle, weighted } from './rng.js';
import { addNews, book, brl, fail, nextId, niceMoney } from './util.js';
import { BUILDINGS } from './buildings.js';
import { randomPlayer } from './players.js';
import { fillStarters, findPlayer, realSquad } from './lineup.js';

const LISTINGS = 8;
const SELL_RATE = 0.8;
const POSITION_ODDS = { GK: 1, DEF: 3, MID: 3, ATT: 2.4 };

function newListing(state, pos) {
  const mean = BALANCE.strength[state.season.division] + 0.5 + BUILDINGS.office.market[state.buildings.office.level];
  const player = randomPlayer(state, { pos, mean });
  // Preço nunca abaixo do valor: comprar e revender não dá lucro.
  return { id: nextId(state, 'm'), player, price: niceMoney(player.value * range(state.rng, 1, 1.25)) };
}

// Renova a lista; alguns nomes continuam de uma janela para a outra.
export function refreshMarket(state, keepSome = true) {
  const { rng } = state;
  const kept = keepSome ? state.market.listings.filter(() => chance(rng, 0.3)) : [];
  state.market.listings = kept;
  const have = new Set(kept.map((l) => l.player.pos));
  const wanted = shuffle(rng, POSITIONS.filter((pos) => !have.has(pos)));
  while (kept.length < LISTINGS) {
    kept.push(newListing(state, wanted.pop() ?? weighted(rng, POSITIONS, (pos) => POSITION_ODDS[pos])));
  }
}

export const sellPrice = (state, playerId) => {
  const player = findPlayer(state, playerId);
  return player ? Math.round(player.value * SELL_RATE) : 0;
};

export function buyPlayer(state, listingId) {
  if (state.match) return fail('Espere o apito final para negociar.');
  const index = state.market.listings.findIndex((l) => l.id === listingId);
  if (index < 0) return fail('Esse jogador não está mais no mercado.');
  const { player, price } = state.market.listings[index];
  if (realSquad(state).length >= SQUAD_MAX) return fail(`Elenco cheio: o limite é de ${SQUAD_MAX} jogadores.`);
  if (state.club.money < 0) return fail('O clube está no vermelho. Quite a dívida antes de contratar.');
  if (state.club.money < price) return fail(`Falta caixa: ${brl(price - state.club.money)}.`);
  book(state, 'signings', -price);
  state.market.listings.splice(index, 1);
  state.squad.push(player);
  addNews(state, 'squad', `${player.nick} é o novo reforço do ${state.club.name}, por ${brl(price)}.`);
  return { ok: true, player, price };
}

export function sellPlayer(state, playerId) {
  if (state.match) return fail('Espere o apito final para negociar.');
  const player = findPlayer(state, playerId);
  if (!player) return fail('Esse jogador não está no seu elenco.');
  if (player.temp) return fail('Garoto da comunidade não pode ser vendido.');
  const squad = realSquad(state);
  if (squad.length <= SQUAD_MIN) return fail(`Elenco no mínimo: você precisa de pelo menos ${SQUAD_MIN} jogadores.`);
  if (player.pos === 'GK' && squad.filter((p) => p.pos === 'GK').length <= 1) return fail('Você não pode vender seu único goleiro.');
  const price = sellPrice(state, playerId);
  book(state, 'sales', price);
  state.squad = state.squad.filter((p) => p !== player);
  fillStarters(state, state.lineup.starters);
  addNews(state, 'squad', `${player.nick} foi vendido por ${brl(price)}.`);
  return { ok: true, price };
}
