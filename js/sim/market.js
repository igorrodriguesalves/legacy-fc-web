import { worldRules } from './world-core.js';
import { BALANCE, POSITIONS, SQUAD_MAX, SQUAD_MIN } from './constants.js';
import { chance, hashString, range, shuffle, weighted } from './rng.js';
import { addNews, book, brl, fail, nextId, niceMoney } from './util.js';
import { BUILDINGS } from './buildings.js';
import { randomPlayer } from './players.js';
import { findPlayer, realSquad } from './lineup.js';
import { meetSquad } from './bonds.js';
import { naturalRole } from './social.js';
import { leave } from './contracts.js';
import { noteBuy, noteSale } from './history.js';

const LISTINGS = 8;
const SELL_RATE = 0.8;
const POSITION_ODDS = { GK: 1, DEF: 3, MID: 3, ATT: 2.4 };

function newListing(state, pos) {
  // Jogador olha o nome do clube: quem acabou de subir atrai um pouco menos, mas acha reforço do nível da divisão nova.
  const { division } = state.season;
  const { slope, low, high } = BALANCE.marketFame;
  const fame = Math.max(low, Math.min(high, (state.club.reputation - BALANCE.reputation[division] - 2) * slope));
  const mean = BALANCE.strength[division] + 0.5 + fame + BUILDINGS.office.market[state.buildings.office.level];
  const player = randomPlayer(state, { pos, mean });
  // Preço nunca abaixo do valor: comprar e revender não dá lucro.
  return { id: nextId(state, 'm'), player, price: niceMoney(player.value * range(state.rng, 1, 1.25) * worldRules(state).marketPrices) };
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
  // Quem o auxiliar trouxe sem clube veio de graça: na temporada em que chega, sair não rende nada, nem depois de renovar.
  // Sem isso, deixar o elenco furar e vender os que chegam para completar virava dinheiro fácil toda temporada.
  // Ficou para a temporada seguinte: é jogador do clube como outro qualquer (ageSquad tira a marca).
  if (!player || player.freeAgent) return 0;
  return Math.round(player.value * SELL_RATE * worldRules(state).marketPrices);
};

// O prazo da oferta é o mesmo que o reforço assina, contando a temporada atual.
export const signingSeasons = (player) => (player.age >= 33 ? 1 : player.age >= 31 ? 2 : 3);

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
  // Janela de abertura: quem chega antes da primeira rodada faz a pré-temporada com o grupo.
  const preseason = state.season.round === 0;
  meetSquad(state, player.id, preseason);
  player.role = naturalRole(state, player);
  player.contract = { seasons: signingSeasons(player) };
  // Um em cada três reforços vem de um rival da liga: a cena lê formerTeamId para a comemoração contida contra o ex-clube.
  // Sai da semente e do jogador, sem gastar sorteio, e não mexe em força nem em dinheiro.
  const rivals = state.teams.filter((t) => !t.isPlayer);
  const origin = hashString(`${state.sim.seed}:ex:${player.id}:${player.name}`);
  const former = origin % 3 === 0 && rivals.length ? rivals[Math.floor(origin / 3) % rivals.length] : null;
  if (former) player.formerTeamId = former.id;
  addNews(state, 'squad', `${player.nick} é o novo reforço do ${state.club.name}, por ${brl(price)}.${former ? ` Veio do ${former.name}.` : ''}`);
  noteBuy(state, player, price);      // memória do clube: a contratação do ano e o número da camisa
  return { ok: true, player, price, preseason };
}

export function sellPlayer(state, playerId) {
  if (state.match) return fail('Espere o apito final para negociar.');
  const player = findPlayer(state, playerId);
  if (!player) return fail('Esse jogador não está no seu elenco.');
  if (player.temp) return fail('Garoto da comunidade não pode ser vendido.');
  if (player.loan) return fail(`${player.nick} está emprestado pelo ${player.loan.from} e não pode ser vendido.`);
  const squad = realSquad(state);
  if (squad.length <= SQUAD_MIN) return fail(`Elenco no mínimo: você precisa de pelo menos ${SQUAD_MIN} jogadores.`);
  if (player.pos === 'GK' && squad.filter((p) => p.pos === 'GK').length <= 1) return fail('Você não pode vender seu único goleiro.');
  const price = sellPrice(state, playerId);
  book(state, 'sales', price);
  const released = price <= 0;      // de passagem, sem valor de revenda: é dispensa, não venda
  leave(state, player, released ? 'foi dispensado' : 'foi vendido');
  addNews(state, 'squad', released ? `${player.nick} foi dispensado.` : `${player.nick} foi vendido por ${brl(price)}.`);
  if (!released) noteSale(state, player, price);      // memória do clube: a venda do ano e a despedida
  return { ok: true, price };
}
