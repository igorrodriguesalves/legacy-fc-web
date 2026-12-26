// Contratos com prazo e propostas de outros clubes.
import { worldRules } from './world-core.js';
import { pressOfferChance, pressOfferPrice, pressTarget, pressWage } from './press-hooks.js';
import { BALANCE, DEBT, SQUAD_MIN } from './constants.js';
import { debtWeeks } from './debt.js';
import { chance, pick, range } from './rng.js';
import { addNews, book, brl, clamp, fail, nextId, niceMoney } from './util.js';
import { has, marketWage, roundWage } from './players.js';
import { fillStarters, findPlayer, realSquad } from './lineup.js';
import { pruneBonds } from './bonds.js';
import { addMemo, ensureCaptain, sayGoodbye } from './social.js';

const plural = (n) => `${n} ${n === 1 ? 'temporada' : 'temporadas'}`;

// O que ele pede para assinar hoje.
function demandOf(state, p) {
  const { season } = state;
  let ask = 1 + (60 - p.morale) * 0.005;
  if (has(p, 'loyal')) ask -= 0.08;
  if (has(p, 'homebody')) ask -= 0.04;
  if (has(p, 'ambitious')) ask += 0.1;
  if (has(p, 'vain')) ask += 0.07;
  if (p.role === 'key') ask += 0.05;
  // Deixou para a última hora: outros clubes já ligaram.
  if (p.contract.seasons <= 1) ask += 0.15 * clamp(season.round / season.totalRounds - 0.5, 0, 0.5) * 2;
  const wage = Math.max(roundWage(marketWage(state, p) * ask * worldRules(state).wageDemand * pressWage(state, p)), roundWage(p.wage * (p.age >= 32 ? 0.75 : 0.95)));
  const seasons = p.age >= 34 ? 1 : p.age >= 31 ? 2 : 3;
  return { wage, seasons: Math.max(seasons, Math.min(3, p.contract.seasons + (p.age >= 34 ? 1 : 0))) };
}

function refusal(state, p) {
  const level = BALANCE.strength[state.season.division];
  if (p.morale < 28) return `${p.nick} não quer nem conversar. Primeiro acerte o clima com ele.`;
  if (has(p, 'ambitious') && !has(p, 'loyal') && p.ovr > level + 7 && p.morale < 75) return `${p.nick} acha que já é grande demais para esta divisão.`;
  return '';
}

export function contractInfo(state, id) {
  const p = findPlayer(state, id);
  if (!p || p.temp) return null;
  // Emprestado (empréstimo de emergência): fica até a virada e volta para o clube dele.
  if (p.loan) return { seasons: 1, wage: p.wage, demand: { wage: p.wage, seasons: 1 }, willing: false, embargo: false, loan: true, text: `Emprestado pelo ${p.loan.from} até o fim da temporada.` };
  const { seasons } = p.contract;
  const demand = demandOf(state, p);
  const long = seasons >= 3;
  const no = refusal(state, p);
  const text = long ? `Contrato longo: mais ${plural(seasons)}, contando esta.`
    : no || (seasons <= 1
      ? `Contrato vence no fim da temporada. Para renovar por ${plural(demand.seasons)}, contando esta, pede ${brl(demand.wage)} por semana.`
      : `Mais ${plural(seasons)}, contando esta. Para renovar, pede ${brl(demand.wage)} por semana.`);
  // Clube endividado (DEBT.embargo): a federação só registra renovação sem aumento.
  const embargo = demand.wage > p.wage && debtWeeks(state) >= DEBT.embargo;
  // Chegou sem clube para completar o elenco: nesta temporada, sair não rende nada ao clube (sellPrice).
  if (p.freeAgent) return { seasons, wage: p.wage, demand, willing: !long && !no, embargo, freeAgent: true, text: `${text} Chegou sem clube: se sair nesta temporada, o clube não recebe nada.` };
  return { seasons, wage: p.wage, demand, willing: !long && !no, embargo, text };
}

export function renewContract(state, playerId) {
  const p = findPlayer(state, playerId);
  if (!p || p.temp) return fail('Esse jogador não está no seu elenco.');
  if (state.match) return fail('Espere o apito final para negociar.');
  if (p.loan) return fail(`${p.nick} está emprestado: no fim da temporada volta para o ${p.loan.from}.`);
  const { demand, willing, seasons } = contractInfo(state, playerId);
  if (seasons >= 3) return fail(`${p.nick} ainda tem contrato longo.`);
  if (!willing) return fail(refusal(state, p));
  if (debtWeeks(state) >= DEBT.embargo && demand.wage > p.wage) return fail(`O clube deve mais de ${DEBT.embargo} semanas de folha: a federação só registra renovação sem aumento.`);
  const up = demand.wage > p.wage;
  p.wage = demand.wage;
  p.contract.seasons = demand.seasons;
  addMemo(p, 'Renovou o contrato', up ? 6 : 3, 6);
  addNews(state, 'squad', `${p.nick} renovou com o ${state.club.name} por ${brl(p.wage)} por semana.`);
  return { ok: true, wage: p.wage, seasons: p.contract.seasons };
}

// Virada: conta uma temporada a menos; quem ficou sem contrato vai embora de graça.
export function expireContracts(state, lines) {
  const gone = [];
  for (const p of realSquad(state)) {
    p.contract.seasons -= 1;
    if (p.contract.seasons <= 0) gone.push(p);
  }
  for (const p of gone) sayGoodbye(state, p, p.loan ? 'voltou para o clube dele' : 'saiu sem renovar');
  state.squad = state.squad.filter((p) => !gone.includes(p));
  for (const p of gone.filter((x) => x.loan)) {
    lines.push(`Fim do empréstimo: ${p.nick} voltou para o ${p.loan.from}.`);
    gone.splice(gone.indexOf(p), 1);
  }
  if (gone.length) {
    const names = gone.map((p) => p.nick).join(', ').replace(/, ([^,]+)$/, ' e $1');
    lines.push(`Fim de contrato: ${names} ${gone.length === 1 ? 'saiu' : 'saíram'} de graça.`);
    addNews(state, 'squad', `Sem renovar, ${names} ${gone.length === 1 ? 'deixou' : 'deixaram'} o clube de graça.`);
  }
}

// ---------- propostas ----------
export function weeklyOffers(state, lines) {
  const { rng, season } = state;
  state.offers = state.offers.filter((o) => o.expiresRound >= season.round && findPlayer(state, o.playerId));
  if (season.round < 3 || season.round > season.totalRounds - 2 || state.offers.length >= 2) return;
  if (!chance(rng, 0.13 * (14 / season.totalRounds) ** 0.5 * pressOfferChance(state))) return;
  const level = BALANCE.strength[season.division];
  // Só chama atenção quem está jogando e se destaca.
  const pool = realSquad(state)
    .filter((p) => !p.loan && !p.freeAgent && p.apps >= 3 && p.injuredWeeks <= 0 && p.ovr >= level - 5 && !state.offers.some((o) => o.playerId === p.id) && p.offerSeason !== season.number)
    .sort((a, b) => b.ovr + b.pot * 0.3 - a.ovr - a.pot * 0.3).slice(0, 6);
  if (!pool.length) return;
  // Quem está na vitrine da imprensa costuma ser o primeiro da lista, com o clube do boato.
  const target = pressTarget(state);
  const known = target && pool.find((x) => x.id === target.playerId);
  const hot = known && chance(rng, 0.5) ? known : null;
  const p = hot ?? pick(rng, pool);
  const buyers = state.teams.filter((t) => !t.isPlayer && (t.atk + t.mid + t.def) / 3 >= level - 2);
  const from = (hot && buyers.find((t) => t.id === target.teamId)) || pick(rng, buyers.length ? buyers : state.teams.filter((t) => !t.isPlayer));
  const short = p.contract.seasons <= 1 ? 0.8 : 1;     // contrato no fim: pagam menos
  p.offerSeason = season.number;
  const offer = { id: nextId(state, 'o'), playerId: p.id, fromTeamId: from.id, fromName: from.name, price: niceMoney(p.value * range(rng, 0.85, 1.2) * short * worldRules(state).marketPrices * pressOfferPrice(state, p.id)), expiresRound: season.round + 2 };
  state.offers.push(offer);
  const line = `O ${from.name} oferece ${brl(offer.price)} por ${p.nick}.`;
  lines.push(line);
  addNews(state, 'squad', line);
}

export function respondOffer(state, offerId, accept) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return fail('Essa proposta não está mais na mesa.');
  if (state.match) return fail('Espere o apito final para negociar.');
  const p = findPlayer(state, offer.playerId);
  const drop = () => { state.offers = state.offers.filter((o) => o !== offer); };
  if (!p) { drop(); return fail('Esse jogador já saiu do clube.'); }
  if (!accept) {
    drop();
    if (has(p, 'loyal')) addMemo(p, 'Gostou de você ter segurado ele', 4, 4);
    else if (has(p, 'ambitious')) addMemo(p, `Queria aceitar a proposta do ${offer.fromName}`, -14, 8);
    else if (p.morale < 42) addMemo(p, `Queria aceitar a proposta do ${offer.fromName}`, -8, 6);
    return { ok: true, text: has(p, 'ambitious') && !has(p, 'loyal') ? `Proposta recusada. ${p.nick} não gostou.` : `Proposta recusada. ${p.nick} segue no clube.` };
  }
  const squad = realSquad(state);
  if (squad.length <= SQUAD_MIN) return fail(`Elenco no mínimo: você precisa de pelo menos ${SQUAD_MIN} jogadores.`);
  if (p.pos === 'GK' && squad.filter((x) => x.pos === 'GK').length <= 1) return fail('Você não pode vender seu único goleiro.');
  drop();
  book(state, 'sales', offer.price);
  leave(state, p, 'foi vendido');
  // O reforço aparece do outro lado.
  const team = state.teams.find((t) => t.id === offer.fromTeamId);
  if (team) {
    const key = { GK: 'def', DEF: 'def', MID: 'mid', ATT: 'atk' }[p.pos];
    team[key] = clamp(team[key] + (p.ovr > team[key] ? 2 : 1), 1, 97);
  }
  addNews(state, 'squad', `${p.nick} foi vendido ao ${offer.fromName} por ${brl(offer.price)}.`);
  return { ok: true, price: offer.price, text: `${p.nick} foi vendido por ${brl(offer.price)}.` };
}

// Saída de um jogador no meio da temporada: despedida, braçadeira, escalação e laços.
export function leave(state, player, reason) {
  sayGoodbye(state, player, reason);
  state.squad = state.squad.filter((p) => p !== player);
  state.offers = state.offers.filter((o) => o.playerId !== player.id);
  pruneBonds(state);
  ensureCaptain(state);
  fillStarters(state, state.lineup.starters);
}
