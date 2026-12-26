// Patrocínio: valor das propriedades, propostas, negociação e contratos.
import { BALANCE, DIVISIONS } from './constants.js';
import { BUILDINGS } from './buildings.js';
import { divisionInfo, divisionText } from './league.js';
import { boardFactor } from './board.js';
import { chance, hashString, int, pick, range, weighted } from './rng.js';
import { addNews, book, brl, clamp, fail, fill, nextId } from './util.js';
import { BARTERS, BOARDS, brandLite, BRANDS, CLAUSES, COUNTER_ASKS, RULES, SECTORS, SLOTS, SPONSOR_BASE, SPONSOR_SLOTS, theBrand, TheBrand, TIERS, TIER_HOME, TIER_TASTE, TIER_WEIGHTS, UNIFORM_SLOTS } from './commercial-data.js';
import { formShare } from './commercial-members.js';

const stadium = (state) => state.buildings.stadium.level;
export const boardKind = (state) => BOARDS.kind[stadium(state)];
export const boardCapacity = (state) => BOARDS.capacity[stadium(state)];
const step = (v) => (v < 200 ? 5 : v < 1000 ? 10 : v < 10000 ? 50 : v < 100000 ? 500 : 5000);
export const roundPay = (v) => (v <= 0 ? 0 : Math.max(5, Math.round(v / step(v)) * step(v)));

// ---------- Contratos ----------
// Assinou na segunda metade: a temporada em curso não conta no prazo nem nos bônus de acesso e título.
const isLate = (state) => state.season.round > state.season.totalRounds / 2;
export const allDeals = (state) => SPONSOR_SLOTS.flatMap((slot) => (slot === 'boards' ? state.sponsors.slots.boards : state.sponsors.slots[slot] ? [state.sponsors.slots[slot]] : []));
export const findDeal = (state, id) => allDeals(state).find((d) => d.id === id) ?? null;
export const dealPay = (deal) => (deal.suspended > 0 ? 0 : deal.weekly);
export const sponsorsIncome = (state) => allDeals(state).reduce((s, d) => s + dealPay(d), 0);
export const moveCredit = (state, n) => { state.sponsors.credit = clamp(Math.round(state.sponsors.credit + n), 0, 100); };
export const moveMood = (state, n) => { state.club.fansMood = clamp(Math.round(state.club.fansMood + n), 0, 100); };

// Leis e economia do mundo vivo (contrato, 16.1). Sem o módulo de mundo, tudo vale 1 e nada é proibido.
export const isBanned = (state, sector) => !!state.world?.rules?.bannedSectors?.includes(sector);
// Badalação na imprensa (contrato, seção 19): 40 é o normal; de 0 a 100, o valor vai de -12% a +18%.
const hype = (state) => 1 + (clamp(state.press?.hype ?? RULES.hypeBase, 0, 100) - RULES.hypeBase) * RULES.hypeSlope;
const market = (state) => (state.world?.rules?.sponsorMarket ?? 1) * hype(state);

// Marca coberta por lei continua no contrato, mas some da camisa, da placa e do LED.
export const shown = (deal) => (deal && !deal.covered ? deal : null);
// O máster do seu time na lista da liga acompanha o contrato.
export function syncOwnSponsor(state) {
  const me = state.teams.find((t) => t.isPlayer);
  if (me) me.sponsor = brandLite(shown(state.sponsors.slots.master)?.brand);
}

export function removeDeal(state, id) {
  const { slots } = state.sponsors;
  const deal = findDeal(state, id);
  if (!deal) return null;
  if (deal.slot === 'boards') slots.boards = slots.boards.filter((d) => d.id !== id);
  else slots[deal.slot] = null;
  if (deal.slot === 'master') syncOwnSponsor(state);
  return deal;
}

export const weeksLeft = (state, deal) => {
  const { round, totalRounds, over } = state.season;
  return (over ? 0 : totalRounds - round) + (deal.seasonsLeft - (deal.late ? 0 : 1)) * totalRounds;
};
// Lei que proíbe o setor encerra o contrato sem multa para ninguém.
export const penaltyOf = (state, deal) => (deal.weekly <= 0 || deal.covered ? 0
  : roundPay(deal.weekly * Math.max(RULES.penaltyMinWeeks, weeksLeft(state, deal) * RULES.penaltyShare)));

// ---------- Valor ----------
// Retrato do clube para o mercado; cada parte perto de 1 num clube comum da divisão.
export function exposureParts(state) {
  const { division } = state.season;
  const { fans, fansMood, reputation } = state.club;
  const target = BALANCE.fansTarget[division];
  const casual = BALANCE.casual[division];
  const crowd = Math.min(BUILDINGS.stadium.capacity[stadium(state)], (fans * 0.55 + casual) * (0.6 + fansMood / 150));
  return {
    fans: clamp((fans / target) ** 0.7, 0.2, 1.5),
    crowd: clamp(crowd / (target * 0.55 + casual), 0.1, 1.3),
    form: 0.5 + formShare(state),
    fame: clamp(1 + (reputation - BALANCE.reputation[division]) / 25, 0.4, 1.5),
    mood: clamp(fansMood / 60, 0.3, 1.4),
  };
}

function exposure(state, tier) {
  const parts = exposureParts(state);
  const taste = TIER_TASTE[tier];
  const sum = Object.keys(taste).reduce((s, key) => s + taste[key] * parts[key], 0);
  return clamp(0.35 + 0.65 * sum, 0.4, 1.4);
}

// Quanto vale por semana uma vaga da propriedade para uma marca da faixa.
export function slotValue(state, slot, tier) {
  const { division } = state.season;
  const share = slot === 'boards' ? (SLOTS.boards.share * BOARDS.value[stadium(state)]) / boardCapacity(state) : SLOTS[slot].share;
  const reach = clamp(1 + 0.15 * (TIERS.indexOf(tier) - TIER_HOME[division]), 0.75, 1.3);
  return SPONSOR_BASE[division] * share * exposure(state, tier) * reach
    * (0.8 + 0.4 * (state.sponsors.credit / 100)) * BUILDINGS.office.sponsor[state.buildings.office.level] * boardFactor(state) * market(state);
}

// ---------- Vagas ----------
export function slotLock(state, slot) {
  const rule = SLOTS[slot];
  if (state.season.division < rule.division) return `As marcas só compram este espaço a partir ${divisionText(rule.division, 'de')}.`;
  if (stadium(state) < (rule.stadium ?? 0)) return `Exige o estádio no nível ${rule.stadium}: ${BUILDINGS.stadium.levels[rule.stadium]}.`;
  if (state.buildings.pitch.level < (rule.pitch ?? 0)) return `Exige o campo de treino no nível ${rule.pitch}: ${BUILDINGS.pitch.levels[rule.pitch]}.`;
  return '';
}

export const slotLabel = (state, slot) => (slot === 'boards' ? BOARDS.label[boardKind(state)] : SLOTS[slot].label);

export const sponsorSlots = (state) => SPONSOR_SLOTS.map((slot) => {
  const boards = slot === 'boards';
  // penalty: quanto custa rescindir hoje. São cópias: quem quer mexer no contrato usa os comandos.
  const deals = allDeals(state).filter((d) => d.slot === slot).map((d) => ({ ...d, penalty: penaltyOf(state, d) }));
  const lockText = slotLock(state, slot);
  return {
    slot,
    label: slotLabel(state, slot),
    where: boards ? BOARDS.where[boardKind(state)] : SLOTS[slot].where,
    kind: boards ? boardKind(state) : null,
    unlocked: !lockText,
    lockText,
    capacity: boards ? boardCapacity(state) : 1,
    deals,
    weekly: deals.reduce((s, d) => s + dealPay(d), 0),
  };
});

// Contrato que sai se a proposta for aceita: o da vaga ou, com as placas lotadas, o que paga menos.
export function replacedBy(state, offer) {
  if (offer.slot !== 'boards') return state.sponsors.slots[offer.slot];
  const { boards } = state.sponsors.slots;
  return boards.length < boardCapacity(state) ? null : boards.reduce((a, d) => (d.weekly < a.weekly ? d : a));
}

// Choque de setor: um por vez no uniforme, e quem tem exclusividade não divide o clube.
export function sectorClash(state, offer, replaced = replacedBy(state, offer)) {
  const { sector } = offer.brand;
  if (isBanned(state, sector)) return `A lei proíbe patrocínio de ${SECTORS[sector].label.toLowerCase()} em clube de futebol.`;
  const uniform = UNIFORM_SLOTS.includes(offer.slot);
  for (const deal of allDeals(state)) {
    if (deal === replaced) continue;
    if (deal.brand.id === offer.brand.id) return `${TheBrand(deal.brand)} já tem contrato com o clube.`;
    if (deal.brand.sector !== sector) continue;
    const what = SECTORS[sector].label.toLowerCase();
    if (deal.clauses.includes('exclusive')) return `${TheBrand(deal.brand)} tem exclusividade no setor: ${what}.`;
    if (offer.clauses.includes('exclusive')) return `${TheBrand(offer.brand)} exige exclusividade, e o clube já tem contrato com ${theBrand(deal.brand)}.`;
    if (uniform && UNIFORM_SLOTS.includes(deal.slot)) return `O uniforme já tem uma marca do setor (${what}): ${deal.brand.name}.`;
  }
  return '';
}

// ---------- Propostas ----------
const SHAPES = {
  short: { pay: 0.94, win: 0.1, seasons: [1, 1] },      // menos dinheiro, liberdade
  long: { pay: 1.1, win: 0.1, seasons: [2, 3] },        // paga bem e amarra
  bonus: { pay: 0.7, win: 0.6, seasons: [1, 2] },       // aposta no time
};

export const FIT_SLOTS = {
  master: (b) => b.sector !== 'material',
  back: (b) => b.sector !== 'material',
  sleeve: (b) => b.sector !== 'material' && b.sector !== 'funeraria',
  shorts: (b) => b.sector !== 'material',
  kit: (b) => b.sector === 'material',
  screen: (b) => b.sector !== 'material',
  naming: (b) => b.sector !== 'material' && b.tier !== 'local' && !['cerveja', 'funeraria'].includes(b.sector),
  training: (b) => ['saude', 'educacao', 'farmacia', 'servicos', 'construcao', 'banco', 'tecnologia', 'cafe', 'mercado', 'energia', 'veiculos'].includes(b.sector),
  boards: (b) => b.sector !== 'material',
};

function pickClauses(state, slot, brand, shape) {
  const { rng } = state;
  if (slot === 'boards') return brand.tier !== 'local' && chance(rng, 0.12) ? ['exclusive'] : [];
  if (brand.tier === 'local') return shape === 'bonus' && chance(rng, 0.4) ? ['performance'] : [];
  const out = [];
  if (chance(rng, shape === 'bonus' ? 0.6 : shape === 'long' ? 0.35 : 0.2)) out.push('performance');
  if (divisionInfo(state).relegate > 0 && shape !== 'short' && chance(rng, 0.65)) out.push('relegation');
  if (slot !== 'kit' && chance(rng, slot === 'master' ? 0.3 : 0.15)) out.push('exclusive');
  if (chance(rng, brand.tier === 'global' ? 0.5 : 0.25)) out.push('image');
  return out.slice(0, 2);
}

function targetFor(state) {
  const { teams, relegate } = divisionInfo(state);
  const base = state.board?.objective?.target ?? Math.ceil(teams / 2);
  return clamp(base + int(state.rng, -1, 2), 1, Math.max(1, teams - relegate));
}

export const publicBrand = ({ id, name, short, sector, tier, colors }) => ({ id, name, short, sector, tier, colors: { ...colors } });

export function makeDeal(state, slot, brand, shape, { boost = 1, floor = 0 } = {}) {
  const { rng } = state;
  const plan = SHAPES[shape];
  const sector = SECTORS[brand.sector];
  const barter = brand.barter && slot === 'boards' && state.season.division <= 1 ? brand.barter : null;
  const clauses = barter ? [] : pickClauses(state, slot, brand, shape);
  const premium = clauses.reduce((s, c) => s * CLAUSES[c].premium, 1);
  const value = barter ? 0 : Math.max(floor, slotValue(state, slot, brand.tier) * sector.pay * boost * range(rng, 0.88, 1.12)) * premium;
  const weekly = barter ? 0 : roundPay(value * plan.pay);
  const top = state.season.division === DIVISIONS.length - 1;
  const lump = value * (shape === 'bonus' ? 5 : 2);
  const local = brand.tier === 'local' ? 1 : 0;
  return {
    id: nextId(state, 'c'),
    slot,
    brand: publicBrand(brand),
    weekly,
    bonus: {
      win: slot === 'boards' ? 0 : roundPay(value * plan.win),
      promotion: slot === 'boards' || top ? 0 : roundPay(lump),
      title: slot === 'boards' ? 0 : roundPay(lump * (top ? 2 : 1)),
    },
    seasonsLeft: int(rng, ...plan.seasons),
    clauses,
    target: clauses.includes('performance') ? targetFor(state) : null,
    // Vender o nome do estádio sempre dói um pouco.
    fanEffect: clamp(sector.fan + local + int(rng, -1, 1) - (slot === 'naming' ? 4 : 0), -10, 10),
    barter,
    suspended: 0,
    loyalty: 0,
  };
}

const offerLimit = (state) => 4 + state.buildings.office.level;
const busyBrands = (state) => new Set([...allDeals(state), ...state.sponsors.offers].map((d) => d.brand.id));

export function pickBrand(state, slot, filter = () => true) {
  const weights = TIER_WEIGHTS[state.season.division];
  const busy = busyBrands(state);
  const probe = (brand) => sectorClash(state, { slot, brand, clauses: [] });
  const pool = BRANDS.filter((b) => weights[b.tier] > 0 && FIT_SLOTS[slot](b) && !busy.has(b.id) && filter(b) && !probe(b));
  if (!pool.length) return null;
  const size = Object.fromEntries(TIERS.map((t) => [t, pool.filter((b) => b.tier === t).length]));
  // Clube com bom nome na praça atrai marca maior.
  const pull = (state.sponsors.credit - 50) / 100;
  return weighted(state.rng, pool, (b) => (weights[b.tier] / size[b.tier]) * Math.max(0.2, 1 + pull * (TIERS.indexOf(b.tier) - TIER_HOME[state.season.division]))
    * (b.sector === 'funeraria' ? 0.5 : 1));
}

export function addOffer(state, slot, { shape, filter, boost, brand, floor, weeks = 3, renewal = false, loyalty = 0, round = state.season.round } = {}) {
  const chosen = brand ?? pickBrand(state, slot, filter);
  if (!chosen) return null;
  const form = shape ?? pick(state.rng, slot === 'boards' ? ['short', 'short', 'long'] : ['short', 'long', 'bonus']);
  const deal = makeDeal(state, slot, chosen, form, { boost, floor });
  const offer = { ...deal, loyalty, expiresRound: round + weeks, countered: false, renewal };
  state.sponsors.offers.push(offer);
  return offer;
}

// Vaga vazia chama proposta; vaga ocupada recebe assédio de vez em quando.
function pickSlot(state) {
  const { offers } = state.sponsors;
  const open = SPONSOR_SLOTS.filter((slot) => !slotLock(state, slot));
  const weight = (slot) => {
    const waiting = offers.filter((o) => o.slot === slot).length;
    if (slot === 'boards') {
      const free = boardCapacity(state) - state.sponsors.slots.boards.length - waiting;
      return free > 0 ? 0.4 + free * 0.18 : waiting ? 0 : 0.1;
    }
    if (waiting >= 2) return 0;
    return (state.sponsors.slots[slot] ? 0.12 : 1) / (1 + waiting) * (0.6 + SLOTS[slot].share * 2);
  };
  return weighted(state.rng, open, weight);
}

export function weekOffers(state, nextRound) {
  const { sponsors, rng } = state;
  sponsors.offers = sponsors.offers.filter((o) => o.expiresRound >= nextRound);
  const p = 0.32 + state.buildings.office.level * 0.08 + sponsors.credit / 330;
  for (let i = 0; i < 2; i++) {
    if (sponsors.offers.length >= offerLimit(state) || !chance(rng, i ? p * 0.4 : p)) continue;
    const slot = pickSlot(state);
    // Com a vaga ocupada, metade das marcas nem liga.
    if (replacedBy(state, { slot }) && chance(rng, 0.5)) continue;
    addOffer(state, slot, { round: nextRound, weeks: int(rng, 2, 4) });
  }
}

// Janela comercial da virada: a mesa enche, com disputa pelo máster se ele estiver vago.
export function seasonOffers(state) {
  const { slots, offers } = state.sponsors;
  if (!slots.master && !offers.some((o) => o.slot === 'master')) {
    addOffer(state, 'master', { shape: 'long', weeks: 4 });
    addOffer(state, 'master', { shape: 'short', weeks: 4, filter: (b) => SECTORS[b.sector].fan >= 1 });
  }
  for (let tries = 0; tries < 12 && offers.length < offerLimit(state) + 1; tries++) addOffer(state, pickSlot(state), { weeks: 4 });
}

export const joinText = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1)}` : list[0]);
const TASTE_TEXT = { crowd: 'estádio cheio', fans: 'tamanho da torcida', mood: 'torcida feliz', form: 'boa fase', fame: 'reputação' };
export function fitText(state, offer) {
  if (offer.barter) return `${BARTERS[offer.barter].text} ${BARTERS[offer.barter].effect}.`;
  if (offer.renewal) return 'Patrocinador fiel: gostou da parceria e voltou com aumento.';
  const taste = TIER_TASTE[offer.brand.tier];
  const likes = Object.keys(taste).filter((k) => taste[k] >= 0.25).sort((a, b) => taste[b] - taste[a]).map((k) => TASTE_TEXT[k]);
  const love = offer.fanEffect >= 3 ? ' A torcida gosta da marca.' : offer.fanEffect <= -3 ? ' A torcida torce o nariz.' : '';
  return `${SECTORS[offer.brand.sector].label}. Esta marca paga por ${joinText(likes)}.${love}`;
}

export function dealRisks(state, deal) {
  const out = [];
  if (deal.clauses.includes('performance')) out.push(`Desempenho: terminar abaixo do ${deal.target}º lugar corta o pagamento ou encerra o contrato.`);
  if (deal.clauses.includes('relegation')) out.push(`Rebaixamento: se o time cair, o valor semanal cai ${Math.round((1 - RULES.relegationCut) * 100)}%.`);
  if (deal.clauses.includes('exclusive')) out.push(`Exclusividade: nenhuma outra marca do setor no clube (${SECTORS[deal.brand.sector].label.toLowerCase()}).`);
  if (deal.clauses.includes('image')) out.push(`Imagem: ${RULES.crisisWeeks} semanas seguidas de torcida revoltada e a marca vai embora. Confusão de arquibancada pode custar o contrato ou ${Math.round((1 - RULES.imageCut) * 100)}% do valor.`);
  if (deal.brand.sector === 'apostas') out.push('Casa de apostas: parte da torcida não gosta, e escândalo ou lei nova pode parar o pagamento.');
  if (deal.brand.sector === 'cripto') out.push('Criptomoeda: se a moeda despencar, o pagamento pode parar no meio do contrato.');
  if (deal.slot === 'naming') out.push('O estádio muda de nome, e a arquibancada sente.');
  if (deal.seasonsLeft >= 3) out.push('Contrato longo: se o clube crescer, este valor fica para trás e sair custa multa.');
  return out;
}

const CLOSED_WINDOW = 'A temporada acabou. A janela comercial abre com a próxima.';
export const sponsorOffers = (state) => state.sponsors.offers.map((offer) => {
  const replaces = replacedBy(state, offer);
  const penalty = replaces ? penaltyOf(state, replaces) : 0;
  return {
    ...offer,
    slotLabel: slotLabel(state, offer.slot),
    sectorLabel: SECTORS[offer.brand.sector].label,
    fitText: fitText(state, offer),
    risks: dealRisks(state, offer),
    replaces,
    penalty,
    untilSeason: state.season.number + offer.seasonsLeft - (isLate(state) ? 0 : 1),   // última temporada do contrato
    // '' = pode assinar. Sem caixa para a multa do contrato que sai, já vem travada com o motivo (o mesmo de acceptSponsor)
    blocked: state.season.over ? CLOSED_WINDOW : sectorClash(state, offer, replaces) || (penalty > 0 && penalty > state.club.money ? `Falta caixa para a multa de ${brl(penalty)} do contrato atual.` : ''),
  };
});

// ---------- Comandos ----------
const NO_MATCH = 'Bola rolando: contrato só depois do apito final.';
const findOffer = (state, id) => state.sponsors.offers.find((o) => o.id === id);
export const dropOffer = (state, id) => { state.sponsors.offers = state.sponsors.offers.filter((o) => o.id !== id); };

export function signDeal(state, offer) {
  const { expiresRound, countered, renewal, ...deal } = offer;
  deal.late = isLate(state);
  if (deal.slot === 'boards') state.sponsors.slots.boards.push(deal);
  else state.sponsors.slots[deal.slot] = deal;
  if (deal.slot === 'master') syncOwnSponsor(state);
  return deal;
}

export function acceptSponsor(state, offerId) {
  if (state.match) return fail(NO_MATCH);
  if (state.season.over) return fail(CLOSED_WINDOW);
  const offer = findOffer(state, offerId);
  if (!offer) return fail('Essa proposta não está mais na mesa.');
  const lock = slotLock(state, offer.slot);
  if (lock) return fail(lock);
  const replaced = replacedBy(state, offer);
  const clash = sectorClash(state, offer, replaced);
  if (clash) return fail(clash);
  const penalty = replaced ? penaltyOf(state, replaced) : 0;
  if (penalty > 0 && penalty > state.club.money) return fail(`Falta caixa para a multa de ${brl(penalty)} do contrato atual.`);
  if (replaced) {
    if (penalty) book(state, 'fines', -penalty);
    removeDeal(state, replaced.id);
    if (!replaced.covered) moveCredit(state, replaced.slot === 'boards' ? -1 : -4);
  }
  dropOffer(state, offer.id);
  const deal = signDeal(state, offer);
  const mood = Math.round(deal.fanEffect * SLOTS[deal.slot].mood);
  moveMood(state, mood);
  const text = deal.barter ? `${deal.brand.name} fecha com o clube: ${BARTERS[deal.barter].text}`
    : `${deal.brand.name} assina por ${brl(deal.weekly)} por semana. Espaço: ${slotLabel(state, deal.slot).toLowerCase()}.`;
  addNews(state, 'finance', text);
  return { ok: true, deal, penalty, mood, text };
}

// Tira a proposta da mesa. Recusar não custa nada: ninguém fica de mal por ouvir um não.
export function declineSponsor(state, offerId) {
  if (state.match) return fail(NO_MATCH);
  const offer = findOffer(state, offerId);
  if (!offer) return fail('Essa proposta não está mais na mesa.');
  dropOffer(state, offerId);
  return { ok: true, text: `Proposta recusada: ${offer.brand.name}.` };
}

export function dropSponsor(state, dealId) {
  if (state.match) return fail(NO_MATCH);
  const deal = findDeal(state, dealId);
  if (!deal) return fail('Este contrato não existe mais.');
  const penalty = penaltyOf(state, deal);
  if (penalty > 0 && penalty > state.club.money) return fail(`Falta caixa para a multa de ${brl(penalty)}.`);
  if (penalty) book(state, 'fines', -penalty);
  removeDeal(state, deal.id);
  const credit = deal.covered ? 0 : deal.slot === 'boards' ? -2 : -7;
  moveCredit(state, credit);
  if (deal.barter) moveMood(state, -2);
  const text = `Contrato rescindido: ${deal.brand.name}.${penalty ? ` Multa de ${brl(penalty)}.` : ''}`;
  addNews(state, 'finance', text);
  return { ok: true, penalty, credit, text };
}

const CLAUSE_ORDER = ['performance', 'exclusive', 'relegation', 'image'];
const ASKS = {
  money: { label: 'Pedir mais dinheiro', hint: 'Valor semanal maior', odds: 0 },
  shorter: { label: 'Encurtar o contrato', hint: 'Uma temporada a menos, por um pouco menos', odds: 0.1 },
  bonus: { label: 'Trocar fixo por bônus', hint: 'Menos por semana, mais por vitória', odds: 0.15 },
  'no-clause': { label: 'Tirar uma cláusula', hint: 'Menos risco, por um pouco menos', odds: -0.05 },
};

function askBlock(offer, ask) {
  if (offer.countered) return 'Esta marca já respondeu a uma contraproposta.';
  if (offer.barter && ask !== 'money') return 'Permuta é no fio do bigode: não há o que mudar.';
  if (ask === 'shorter' && offer.seasonsLeft <= 1) return 'O contrato já é de uma temporada só.';
  if (ask === 'bonus' && offer.slot === 'boards') return 'Placa de campo não tem bônus por vitória.';
  if (ask === 'no-clause' && !offer.clauses.length) return 'Esta proposta não tem cláusula para tirar.';
  return '';
}

const askOdds = (state, offer, ask) => clamp(0.2 + state.sponsors.credit / 170 + state.buildings.office.level * 0.04 + ASKS[ask].odds + (offer.renewal ? 0.1 : 0), 0.1, 0.9);
const oddsText = (p) => (p >= 0.65 ? 'chance boa' : p >= 0.45 ? 'chance média' : 'chance baixa');

// Para a interface: o que dá para pedir em cada proposta, com o clima da negociação.
export function counterOptions(state, offerId) {
  const offer = findOffer(state, offerId);
  if (!offer) return [];
  return COUNTER_ASKS.map((ask) => {
    const reason = askBlock(offer, ask);
    return { ask, label: ASKS[ask].label, hint: `${ASKS[ask].hint}; ${oddsText(askOdds(state, offer, ask))}`, ok: !reason, reason };
  });
}

// Resposta da marca, em discurso direto. A escolha da frase não gasta o gerador da partida.
const SPEECH = {
  gone: ['Obrigado pelo café, mas assim não fecha. Boa sorte no campeonato.', 'Vim para assinar, não para leilão. Fica para outra temporada.', 'Com esse pedido, eu patrocino o rival. Passar bem.'],
  stay: ['Não mudo uma vírgula. A proposta original continua de pé.', 'Já cheguei ao meu limite. O que vale é a proposta original.', 'Isso eu não consigo aprovar lá em cima. É a proposta original ou nada.'],
  barter: ['Está certo, permuta não paga conta de luz. Fica {pay} por semana, em dinheiro.', 'Você venceu: {pay} por semana, em dinheiro, e o resto fica por conta da amizade.'],
  money: ['Fechado, mas não conta para ninguém: {pay} por semana.', 'Você negocia bem. {pay} por semana, e não se fala mais nisso.', 'Pelo tamanho dessa torcida, vale: {pay} por semana.'],
  shorter: ['Que seja {time}, então. Se der certo, a gente renova. Fica {pay} por semana.', 'Prazo menor, risco menor para os dois: {time}, por {pay} por semana.'],
  bonus: ['Aposta no seu time? Eu também: {pay} por semana e {win} a cada vitória.', 'Combinado: {pay} fixos por semana e {win} por vitória. Agora é ganhar.'],
  clause: ['Tirei a cláusula de {clause}. Em troca, fica {pay} por semana.', 'Sem a cláusula de {clause}, eu pago {pay} por semana. Aperta aqui.'],
};
const say = (offer, kind, vars = {}) => fill(SPEECH[kind][hashString(`${offer.id}:${kind}`) % SPEECH[kind].length], vars);

export function counterSponsor(state, offerId, ask) {
  if (state.match) return fail(NO_MATCH);
  if (state.season.over) return fail(CLOSED_WINDOW);
  const offer = findOffer(state, offerId);
  if (!offer) return fail('Essa proposta não está mais na mesa.');
  if (!COUNTER_ASKS.includes(ask)) return fail('Contraproposta desconhecida.');
  const block = askBlock(offer, ask);
  if (block) return fail(block);
  const { rng } = state;
  offer.countered = true;
  if (!chance(rng, askOdds(state, offer, ask))) {
    if (chance(rng, ask === 'money' ? 0.5 : 0.3)) {
      dropOffer(state, offer.id);
      return { ok: true, accepted: false, text: say(offer, 'gone') };
    }
    return { ok: true, accepted: false, offer, text: say(offer, 'stay') };
  }
  let text;
  if (ask === 'money' && offer.barter) {
    offer.barter = null;
    offer.weekly = roundPay(slotValue(state, offer.slot, offer.brand.tier) * 0.7);
    text = say(offer, 'barter', { pay: brl(offer.weekly) });
  } else if (ask === 'money') {
    offer.weekly = Math.max(offer.weekly + 5, roundPay(offer.weekly * range(rng, 1.1, 1.2)));
    text = say(offer, 'money', { pay: brl(offer.weekly) });
  } else if (ask === 'shorter') {
    offer.seasonsLeft -= 1;
    offer.weekly = roundPay(offer.weekly * 0.94);
    text = say(offer, 'shorter', { pay: brl(offer.weekly), time: offer.seasonsLeft === 1 ? 'uma temporada' : 'duas temporadas' });
  } else if (ask === 'bonus') {
    const cut = offer.weekly * 0.15;
    offer.weekly = roundPay(offer.weekly - cut);
    offer.bonus.win = roundPay(offer.bonus.win + cut * 3);
    text = say(offer, 'bonus', { pay: brl(offer.weekly), win: brl(offer.bonus.win) });
  } else {
    const gone = CLAUSE_ORDER.find((c) => offer.clauses.includes(c));
    offer.clauses = offer.clauses.filter((c) => c !== gone);
    if (gone === 'performance') offer.target = null;
    offer.weekly = roundPay(offer.weekly * 0.94);
    text = say(offer, 'clause', { pay: brl(offer.weekly), clause: CLAUSES[gone].name.toLowerCase() });
  }
  return { ok: true, accepted: true, offer, text };
}
