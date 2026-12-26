// Comercial (docs/CONTRATO.md, seção 11): entrada do módulo, criação, semana e virada de temporada.
import { chance } from './rng.js';
import { addNews, book, brl, clamp } from './util.js';
import { DIVISIONS } from './constants.js';
import { storeIncomeAt } from './buildings.js';
import { brandById, RULES, SECTORS, SLOTS, SPONSOR_SLOTS, theBrand, TheBrand, TIER_WEIGHTS, VENTURE_IDS } from './commercial-data.js';
import { clubsTarget, memberLimits, memberPotential, memberRefPrice, membersIncome, venturesIncome, venturesUpkeep, weekMembers, weekVentures } from './commercial-members.js';
import { addOffer, allDeals, boardCapacity, dealPay, isBanned, makeDeal, moveCredit, moveMood, pickBrand, publicBrand, removeDeal, roundPay, seasonOffers, signDeal, slotLock, sponsorsIncome, syncOwnSponsor, weekOffers } from './commercial-sponsors.js';

export { SPONSOR_SLOTS, VENTURE_IDS, SECTORS, CLAUSES, TIERS } from './commercial-data.js';
export { sponsorSlots, sponsorOffers, counterOptions, acceptSponsor, declineSponsor, counterSponsor, dropSponsor, sponsorsIncome } from './commercial-sponsors.js';
export { membersInfo, setMemberPrice, runMemberCampaign, membersIncome, caravanFans, listVentures, buildVenture, venturesIncome, venturesUpkeep } from './commercial-members.js';
export { commercialEvent, isCommercialEvent, lawEvent, resolveCommercialEvent } from './commercial-events.js';
export { commercialOnIncident, commercialOnRules } from './commercial-world.js';

// Jogo novo e save antigo. Chamar de novo não muda nada: só completa o que falta.
export function initCommercial(state) {
  const fresh = !state.sponsors;
  state.sim ??= {};
  state.sim.commercial ??= { eventWeek: state.sim.week ?? 0, recent: [], done: [], lowMood: 0 };
  state.sim.commercial.law ??= null;      // setor recém-proibido à espera da sua decisão
  state.sim.commercial.strain ??= 0;      // desgaste da imagem por confusão de torcida
  state.sponsors ??= { slots: {}, offers: [], credit: 50 };
  const { slots } = state.sponsors;
  for (const slot of SPONSOR_SLOTS) slots[slot] ??= slot === 'boards' ? [] : null;
  state.members ??= { price: memberRefPrice(state), count: 0, clubs: 0, campaigns: 0, history: [] };
  state.members.history ??= [];
  state.ventures ??= {};
  for (const id of VENTURE_IDS) state.ventures[id] ??= { level: 0, buildWeeksLeft: 0 };
  if (!fresh) {
    // O contrato guarda uma cópia da marca: se o catálogo mudou de nome ou de cor, a cópia acompanha.
    for (const deal of [...allDeals(state), ...state.sponsors.offers]) {
      const brand = brandById(deal.brand.id);
      if (brand) deal.brand = publicBrand(brand);
    }
    return state;
  }

  const isNew = state.season.number === 1 && state.season.round === 0 && state.stats.played === 0;
  if (isNew) {
    // O bar da esquina acredita desde o primeiro dia; o resto da mesa é com você.
    signDeal(state, makeDeal(state, 'boards', brandById('barescanteio'), 'short'));
    addOffer(state, 'boards', { brand: brandById('boicontente'), shape: 'short', weeks: 4 });
    addOffer(state, 'master', { brand: brandById('seutonho'), shape: 'short', weeks: 4 });
    addOffer(state, 'master', { brand: brandById('parafusao'), shape: 'long', weeks: 4 });
    addOffer(state, 'kit', { brand: brandById('linhareta'), weeks: 4 });
  } else {
    // Save antigo: os contratos que o patrocínio de antes resumia num número só.
    for (const slot of SPONSOR_SLOTS) {
      if (slotLock(state, slot) || slot === 'naming') continue;
      const n = slot === 'boards' ? Math.ceil(boardCapacity(state) * 0.6) : 1;
      for (let i = 0; i < n; i++) {
        const brand = pickBrand(state, slot, (b) => b.sector !== 'apostas' && b.sector !== 'cripto');
        if (!brand) continue;
        const deal = makeDeal(state, slot, brand, 'short');
        deal.clauses = deal.clauses.filter((c) => c !== 'exclusive');   // não herda briga de setor
        signDeal(state, deal);
      }
    }
    state.members.clubs = clubsTarget(state);
    state.members.count = Math.round(memberPotential(state) * 0.6);
    seasonOffers(state);
  }
  return state;
}

// O máster é a maior renda fixa do clube: vaga aberta com proposta na mesa não pode passar batida.
export function masterAlert(state) {
  if (state.season.over || state.sponsors.slots.master) return '';
  const n = state.sponsors.offers.filter((o) => o.slot === 'master').length;
  if (!n) return '';
  return `Camisa sem patrocinador máster, e ${n === 1 ? 'há uma proposta esperando' : `há ${n} propostas esperando`} em Finanças. Sem contrato, o dinheiro não entra.`;
}

// Para o selo da tela: propostas na mesa, quantas saem depois do próximo jogo e quais espaços liberados estão vagos.
export function commercialAlerts(state) {
  const { slots, offers } = state.sponsors;
  const free = (slot) => (slot === 'boards' ? slots.boards.length < boardCapacity(state) : !slots[slot]);
  return {
    offers: offers.length,
    expiring: offers.filter((o) => o.expiresRound <= state.season.round).length,
    vacant: SPONSOR_SLOTS.filter((slot) => !slotLock(state, slot) && free(slot)),
  };
}

export function commercialSummary(state) {
  const weekly = {
    sponsors: sponsorsIncome(state),
    members: membersIncome(state),
    ventures: venturesIncome(state),
    store: storeIncomeAt(state, state.buildings.store.level),
  };
  const { slots, offers, credit } = state.sponsors;
  const lines = [];
  const alert = masterAlert(state);
  if (alert) lines.push(alert);
  const open = SPONSOR_SLOTS.filter((s) => s !== 'boards' && !slotLock(state, s) && !slots[s]);
  if (open.length) lines.push(`Espaço vago: ${open.map((s) => SLOTS[s].label.toLowerCase()).join(', ')}.`);
  if (offers.length) lines.push(offers.length === 1 ? 'Uma proposta na mesa.' : `${offers.length} propostas na mesa.`);
  const ending = allDeals(state).filter((d) => d.seasonsLeft === 1 && d.weekly > 0).length;
  if (ending) lines.push(ending === 1 ? 'Um contrato vence no fim da temporada.' : `${ending} contratos vencem no fim da temporada.`);
  const paused = allDeals(state).filter((d) => d.suspended > 0);
  for (const d of paused) lines.push(`${d.brand.name}: ${d.covered ? 'marca coberta e pagamento parado enquanto valer a proibição' : `pagamento parado por ${d.suspended} ${d.suspended === 1 ? 'semana' : 'semanas'}`}.`);
  lines.push(credit >= 70 ? 'O mercado confia no clube e paga mais por isso.' : credit >= 40 ? 'O clube tem nome limpo na praça.' : 'O mercado desconfia do clube. Cumprir contrato recupera o nome.');
  return { weekly, total: weekly.sponsors + weekly.members + weekly.ventures + weekly.store, credit, lines };
}

// Estimativa para weeklyForecast: sem bônus de vitória.
export const commercialForecast = (state) => ({ sponsors: sponsorsIncome(state), members: membersIncome(state), ventures: venturesIncome(state), upkeep: venturesUpkeep(state) });

// Fechamento da semana. Chamar ANTES de season.round andar e com o jogo já registrado na tabela.
// ctx = { diff, isHome }: saldo de gols do seu time e mando. Quem chama soma os valores ao caixa.
export function commercialWeek(state, ctx = {}) {
  const { club, rng, sponsors } = state;
  const memo = state.sim.commercial;
  const nextRound = state.season.round + 1;
  const lines = [];
  const news = (kind, text) => {
    addNews(state, kind, text);
    state.news[0].round = nextRound;
  };
  const won = (ctx.diff ?? 0) > 0;
  const deals = allDeals(state);
  const base = deals.reduce((s, d) => s + dealPay(d), 0);
  const bonus = won ? deals.reduce((s, d) => s + (d.suspended ? 0 : d.bonus.win), 0) : 0;
  const out = { sponsors: base + bonus, members: membersIncome(state), ventures: venturesIncome(state), upkeep: venturesUpkeep(state), bonus, lines };
  if (bonus) lines.push(`Bônus de vitória dos patrocinadores: ${brl(bonus)}.`);

  for (const d of deals) {
    if (d.barter === 'churrasco' && ctx.isHome) {
      moveMood(state, 2);
      const who = theBrand(d.brand, 'de');
      lines.push([`Churrasco ${who} depois do jogo. A torcida ficou até tarde.`, `Fumaça boa atrás do gol: o churrasco ${who} segurou a torcida no estádio.`, `Teve churrasco ${who} na saída, e ninguém teve pressa de ir embora.`][nextRound % 3]);
    } else if (d.barter === 'lanche') for (const p of state.squad) p.energy = clamp(p.energy + 2, 0, 100);
    else if (d.barter === 'radio') club.fans += Math.max(1, Math.round(club.fans * 0.004));
    if (d.suspended > 0) {
      // Enquanto a lei vale, a pausa não vence: quem encerra é commercialOnRules.
      d.suspended = d.covered && isBanned(state, d.brand.sector) ? Math.max(1, d.suspended - 1) : d.suspended - 1;
      if (!d.suspended) {
        delete d.covered;
        if (d.slot === 'master') syncOwnSponsor(state);
        lines.push(`${TheBrand(d.brand)} volta a pagar o contrato.`);
      }
    }
  }
  // Marca querida ou malvista pesa devagar no humor.
  const taste = deals.reduce((s, d) => s + (d.covered ? 0 : d.fanEffect * SLOTS[d.slot].mood), 0) * 0.05;
  if (chance(rng, Math.min(0.6, Math.abs(taste)))) moveMood(state, Math.sign(taste));

  // Cláusula de imagem: torcida revoltada por semanas seguidas.
  memo.lowMood = club.fansMood < RULES.crisisMood ? memo.lowMood + 1 : 0;
  memo.strain = Math.max(0, memo.strain - 0.25);
  if (memo.lowMood >= RULES.crisisWeeks) {
    const shy = allDeals(state).find((d) => d.clauses.includes('image'));
    if (shy) {
      removeDeal(state, shy.id);
      moveCredit(state, -3);
      memo.lowMood = 0;
      const line = `${TheBrand(shy.brand)} aciona a cláusula de imagem e deixa o clube.`;
      lines.push(line);
      news('finance', line);
    }
  }

  weekMembers(state, lines, news);
  weekVentures(state, lines, news);
  const known = new Set(sponsors.offers.map((o) => o.id));
  weekOffers(state, nextRound);
  const fresh = sponsors.offers.filter((o) => !known.has(o.id));
  if (fresh.length) lines.push(`Proposta de patrocínio na mesa: ${fresh.map((o) => o.brand.name).join(' e ')}.`);
  return out;
}

// Virada de temporada. Chamar no fim de startNextSeason (divisão, torcida, meta e tabela já novas).
// ctx = { position, champion, promoted, relegated }: a campanha que acabou. O bônus entra no caixa por aqui.
export function commercialSeason(state, ctx) {
  const { sponsors, members, club } = state;
  const memo = state.sim.commercial;
  const { position, champion = false, promoted = false, relegated = false } = ctx;
  const lines = [];
  const renewals = [];
  let bonus = 0;
  let trust = promoted ? 5 : relegated ? -6 : 0;
  if (club.money < 0) trust -= 4;

  // Obras não param entre temporadas, mas proposta velha não atravessa a virada.
  sponsors.offers = [];
  for (const deal of allDeals(state)) {
    if (deal.late) {
      deal.late = false;
      if (promoted && deal.weekly > 0) deal.weekly = roundPay(deal.weekly * RULES.promotionRaise);
      if (relegated && deal.clauses.includes('relegation')) deal.weekly = roundPay(deal.weekly * RULES.relegationCut);
      continue;
    }
    if (!deal.suspended) {
      if (promoted) bonus += deal.bonus.promotion;
      if (champion) bonus += deal.bonus.title;
    }
    deal.seasonsLeft -= 1;
    deal.loyalty += 1;
    const missed = deal.clauses.includes('performance') && position > deal.target;
    if (deal.clauses.includes('performance')) trust += missed ? -3 : 3;
    if (deal.seasonsLeft <= 0) {
      removeDeal(state, deal.id);
      trust += deal.slot === 'boards' ? 0.5 : 2;
      renewals.push({ deal, missed });
      continue;
    }
    if (missed && chance(state.rng, 0.35)) {
      removeDeal(state, deal.id);
      lines.push(`${TheBrand(deal.brand)} encerra o contrato: a meta era o ${deal.target}º lugar.`);
      continue;
    }
    let factor = missed ? RULES.missedTarget : 1;
    if (promoted) factor *= RULES.promotionRaise;
    if (relegated && deal.clauses.includes('relegation')) factor *= RULES.relegationCut;
    if (factor !== 1 && deal.weekly > 0) {
      deal.weekly = roundPay(deal.weekly * factor);
      if (deal.slot !== 'boards') {
        const why = missed && !promoted ? 'meta não cumprida' : promoted ? 'reajuste de acesso' : 'cláusula de rebaixamento';
        lines.push(`${TheBrand(deal.brand)} passa a pagar ${brl(deal.weekly)} por semana: ${why}.`);
      }
    }
  }
  // O nome se constrói aos poucos: teto por temporada e uma puxada de volta para o meio, para 100 não virar rotina.
  moveCredit(state, Math.min(8, trust) + (50 - sponsors.credit) * 0.2);

  if (bonus > 0) {
    book(state, 'gains', bonus);
    lines.push(`Bônus dos patrocinadores pela campanha: ${brl(bonus)}.`);
  }
  memo.lowMood = 0;

  // Quem gostou volta com aumento, se o clube não ficou grande nem pequeno demais para a marca.
  const weights = TIER_WEIGHTS[state.season.division];
  for (const { deal, missed } of renewals) {
    const brand = brandById(deal.brand.id);
    if (!brand || isBanned(state, brand.sector)) continue;
    if (weights[brand.tier] <= 0) {
      lines.push(`${TheBrand(brand)} se despede: ${promoted ? 'o clube ficou grande demais para esse bolso' : 'a marca quer uma vitrine maior'}.`);
      continue;
    }
    if (slotLock(state, deal.slot)) continue;
    const p = clamp(0.35 + sponsors.credit / 200 + Math.min(0.2, deal.loyalty * 0.06) - (missed ? 0.4 : 0), 0.05, 0.9);
    if (!chance(state.rng, p)) continue;
    const offer = addOffer(state, deal.slot, { brand, boost: 1.05 + Math.min(0.15, deal.loyalty * 0.05), weeks: 4, renewal: true, loyalty: deal.loyalty });
    // Fiel e forte: o apego da torcida cresce com o tempo de casa.
    offer.fanEffect = clamp(offer.fanEffect + 1, -10, 10);
  }
  if (renewals.length) lines.push(`${renewals.length} ${renewals.length === 1 ? 'contrato de patrocínio venceu' : 'contratos de patrocínio venceram'}. Confira as propostas na mesa.`);
  seasonOffers(state);

  // Mensalidade acompanha a divisão, mantendo a sua política de preço.
  members.campaigns = 0;
  if (promoted || relegated) {
    const before = RULES.memberPrice[clamp(state.season.division + (promoted ? -1 : 1), 0, DIVISIONS.length - 1)];
    const { min, max } = memberLimits(state);
    const price = clamp(Math.round((members.price * memberRefPrice(state)) / before), min, max);
    if (price !== members.price) {
      members.price = price;
      lines.push(`Mensalidade do sócio-torcedor reajustada para ${brl(price)}.`);
    }
  }
  if (lines.length) addNews(state, 'finance', lines[0]);
  return { lines, bonus };
}
