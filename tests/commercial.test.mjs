import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../js/sim/setup.js';
import { createRng } from '../js/sim/rng.js';
import { brl } from '../js/sim/util.js';
import * as com from '../js/sim/commercial.js';
import { BRANDS, RULES, SLOTS, BOARDS, VENTURES } from '../js/sim/commercial-data.js';
import { addOffer, allDeals, makeDeal, signDeal } from '../js/sim/commercial-sponsors.js';
import { typicalClub } from './commercial-batch.mjs';
import { checkCommercial as check, clone } from './helpers.mjs';

const start = (seed = 'comercial') => {
  const state = newGame({ clubName: 'Teste FC', shortName: 'TST', seed });
  for (const key of ['sponsors', 'members', 'ventures']) delete state[key];
  delete state.sim.commercial;
  return com.initCommercial(state);
};
const refused = (r) => {
  assert.equal(r.ok, false);
  assert.ok(typeof r.reason === 'string' && r.reason.length > 5);
};
const brand = (id) => BRANDS.find((b) => b.id === id);
const clear = (state) => {
  for (const slot of com.SPONSOR_SLOTS) state.sponsors.slots[slot] = slot === 'boards' ? [] : null;
  state.sponsors.offers = [];
};
// Contrato e proposta sob medida, para testar regra sem depender do sorteio.
const sign = (state, slot, id, extra = {}) => signDeal(state, { ...makeDeal(state, slot, brand(id), 'short'), clauses: [], target: null, ...extra });
const put = (state, slot, id, extra = {}) => Object.assign(addOffer(state, slot, { brand: brand(id), shape: 'short' }), { clauses: [], target: null }, extra);

test('catálogo: marcas únicas, nome curto e duas cores', () => {
  assert.ok(BRANDS.length >= 60);
  for (const key of ['id', 'name', 'short']) assert.equal(new Set(BRANDS.map((b) => b[key])).size, BRANDS.length, key);
  for (const b of BRANDS) {
    assert.ok(b.short.length <= 10, b.short);
    assert.ok(com.SECTORS[b.sector], b.sector);
    assert.match(b.colors.primary + b.colors.secondary, /^#[0-9a-f]{6}#[0-9a-f]{6}$/);
  }
  for (const tier of com.TIERS) assert.ok(BRANDS.some((b) => b.tier === tier && b.sector === 'material'), `material ${tier}`);
});

test('initCommercial cria os campos do contrato e não repete', () => {
  const s = start();
  check(s);
  assert.deepEqual(Object.keys(s.sponsors), ['slots', 'offers', 'credit']);
  assert.deepEqual(s.members, { price: 20, count: 0, clubs: 0, campaigns: 0, history: [] });
  assert.deepEqual(s.ventures, Object.fromEntries(com.VENTURE_IDS.map((id) => [id, { level: 0, buildWeeksLeft: 0 }])));
  assert.equal(s.sponsors.slots.boards.length, 1);
  assert.ok(s.sponsors.offers.filter((o) => o.slot === 'master').length >= 2, 'há escolha de máster na largada');
  const before = clone(s);
  com.initCommercial(s);
  assert.deepEqual(s, before);
});

test('save antigo entra com contratos, sócios e propostas', () => {
  for (let d = 0; d < 6; d++) {
    const s = typicalClub(d, `migra${d}`);
    check(s);
    assert.ok(s.sponsors.slots.master && s.sponsors.slots.boards.length);
    assert.equal(s.sponsors.slots.naming, null, 'ninguém vende o nome do estádio pelo jogador');
    assert.ok(s.members.count > 0);
  }
});

test('consultas seguem o contrato e não mexem no estado', () => {
  const s = start();
  const before = clone(s);
  const slots = com.sponsorSlots(s);
  assert.deepEqual(slots.map((x) => x.slot), com.SPONSOR_SLOTS);
  for (const x of slots) {
    for (const key of ['label', 'where', 'unlocked', 'lockText', 'capacity', 'deals', 'weekly']) assert.ok(key in x, key);
    assert.equal(x.unlocked, !x.lockText);
  }
  assert.deepEqual(slots.filter((x) => x.unlocked).map((x) => x.slot), ['master', 'kit', 'boards']);
  for (const o of com.sponsorOffers(s)) {
    for (const key of ['slotLabel', 'fitText', 'risks', 'replaces', 'penalty', 'blocked', 'untilSeason']) assert.ok(key in o, key);
    assert.equal(com.counterOptions(s, o.id).length, 4);
  }
  const sum = com.commercialSummary(s);
  assert.equal(sum.total, sum.weekly.sponsors + sum.weekly.members + sum.weekly.ventures + sum.weekly.store);
  assert.ok(sum.lines.length);
  const m = com.membersInfo(s);
  for (const key of ['count', 'clubs', 'price', 'min', 'max', 'weekly', 'potential', 'text', 'canCampaign', 'campaignCost']) assert.ok(key in m, key);
  const v = com.listVentures(s);
  assert.deepEqual(v.map((x) => x.id), com.VENTURE_IDS);
  for (const x of v) assert.ok(!x.unlocked && x.lockText && x.next.cost > 0 && !x.canBuild.ok);
  assert.deepEqual(com.counterOptions(s, 'nada'), []);
  assert.deepEqual(s, before);
});

test('placas acompanham o estádio: muro, placa e LED', () => {
  const s = start();
  const kinds = BOARDS.capacity.map((capacity, level) => {
    s.buildings.stadium.level = level;
    const x = com.sponsorSlots(s).at(-1);
    assert.equal(x.capacity, capacity);
    return x.kind;
  });
  assert.deepEqual(kinds, ['wall', 'wall', 'static', 'static', 'led', 'led', 'led']);      // o nível 6 (100 mil) segue no LED
});

test('fechar contrato ocupa a vaga, mexe no humor e recusa o que não pode', () => {
  const s = start();
  clear(s);
  const o = put(s, 'master', 'seutonho', { fanEffect: 5 });
  const mood = s.club.fansMood;
  const r = com.acceptSponsor(s, o.id);
  assert.equal(r.ok, true);
  assert.equal(s.sponsors.slots.master.id, o.id);
  assert.equal('expiresRound' in s.sponsors.slots.master, false);
  assert.equal(s.club.fansMood, mood + 5);
  assert.equal(s.sponsors.offers.length, 0);
  refused(com.acceptSponsor(s, o.id));
  refused(com.acceptSponsor(s, null));
  const naming = put(s, 'naming', 'carretacheia');
  refused(com.acceptSponsor(s, naming.id));   // estádio pequeno
  s.match = {};
  refused(com.acceptSponsor(s, naming.id));
  refused(com.dropSponsor(s, o.id));
  refused(com.counterSponsor(s, naming.id, 'money'));
  refused(com.runMemberCampaign(s));
  refused(com.buildVenture(s, 'bar'));
  s.match = null;
  s.season.over = true;
  refused(com.acceptSponsor(s, naming.id));
  check({ ...s, sponsors: { ...s.sponsors, offers: [] } });
});

test('troca de contrato cobra multa e credibilidade; sem caixa, nada muda', () => {
  const s = start();
  clear(s);
  const old = sign(s, 'master', 'parafusao', { weekly: 1000, seasonsLeft: 3 });
  const o = put(s, 'master', 'seutonho', { weekly: 5000, fanEffect: 0 });
  const info = com.sponsorOffers(s)[0];
  assert.equal(info.replaces.id, old.id);
  assert.equal(info.penalty, 1000 * 14 * 3 * RULES.penaltyShare);
  assert.equal(info.blocked, '', 'com caixa para a multa, a proposta vem livre');
  s.club.money = info.penalty - 1;
  const before = clone(s);
  assert.equal(com.sponsorOffers(s)[0].blocked, com.acceptSponsor(clone(s), o.id).reason, 'sem caixa para a multa, a proposta já vem travada, com o motivo do comando');
  assert.match(com.sponsorOffers(s)[0].blocked, /^Falta caixa para a multa de R\$ /);
  refused(com.acceptSponsor(s, o.id));
  assert.deepEqual(s, before);
  s.club.money = info.penalty + 10;
  assert.equal(com.sponsorOffers(s)[0].blocked, '');
  const ledger = s.sim.ledger.fines;
  const r = com.acceptSponsor(s, o.id);
  assert.equal(r.penalty, info.penalty);
  assert.equal(s.club.money, 10);
  assert.equal(s.sim.ledger.fines, ledger + info.penalty);
  assert.ok(s.sponsors.credit < 50);
  assert.equal(s.sponsors.slots.master.id, o.id);
});

test('um setor por vez no uniforme, e exclusividade vale para o clube todo', () => {
  const s = typicalClub(3, 'setor');
  clear(s);
  sign(s, 'master', 'garoa');
  const rival = put(s, 'back', 'canelafina');
  assert.match(com.sponsorOffers(s)[0].blocked, /Cerveja Mesa de Lata/);
  refused(com.acceptSponsor(s, rival.id));
  const board = put(s, 'boards', 'konigost');
  assert.equal(com.acceptSponsor(s, board.id).ok, true, 'fora do uniforme pode');
  clear(s);
  sign(s, 'master', 'garoa', { clauses: ['exclusive'] });
  refused(com.acceptSponsor(s, put(s, 'boards', 'konigost').id));
  // Trocar a própria marca do setor é permitido.
  assert.equal(com.acceptSponsor(s, put(s, 'master', 'canelafina').id).ok, true);
});

test('placas lotadas: a proposta entra no lugar da que paga menos', () => {
  const s = start();
  clear(s);
  sign(s, 'boards', 'barescanteio', { weekly: 90 });
  const weak = sign(s, 'boards', 'espumaboa', { weekly: 30 });
  const o = put(s, 'boards', 'pneucareca', { weekly: 120 });
  assert.equal(com.sponsorOffers(s)[0].replaces.id, weak.id);
  assert.equal(com.acceptSponsor(s, o.id).ok, true);
  assert.deepEqual(s.sponsors.slots.boards.map((d) => d.brand.id), ['barescanteio', 'pneucareca']);
});

test('contraproposta: uma por oferta, com risco e efeito certo', () => {
  const seen = { yes: 0, no: 0, gone: 0 };
  for (let i = 0; i < 60; i++) {
    const s = typicalClub(2, `contra${i}`);
    clear(s);
    const ask = ['money', 'shorter', 'bonus', 'no-clause'][i % 4];
    const o = put(s, 'master', 'carretacheia', { seasonsLeft: 3, clauses: ['performance', 'relegation'], target: 4 });
    const old = clone(o);
    const r = com.counterSponsor(s, o.id, ask);
    assert.equal(r.ok, true);
    assert.ok(r.text.length > 10);
    if (r.accepted) {
      seen.yes += 1;
      if (ask === 'money') assert.ok(r.offer.weekly > old.weekly);
      if (ask === 'shorter') assert.equal(r.offer.seasonsLeft, 2);
      if (ask === 'bonus') assert.ok(r.offer.bonus.win > old.bonus.win && r.offer.weekly < old.weekly);
      if (ask === 'no-clause') assert.ok(r.offer.clauses.length === 1 && r.offer.target === null);
    } else if (s.sponsors.offers.length) seen.no += 1;
    else seen.gone += 1;
    if (s.sponsors.offers.length) refused(com.counterSponsor(s, o.id, 'money'));
    check(s);
  }
  assert.ok(seen.yes > 10 && seen.no > 3 && seen.gone > 3, JSON.stringify(seen));
  const s = start();
  clear(s);
  const o = put(s, 'master', 'seutonho');
  refused(com.counterSponsor(s, o.id, 'shorter'));
  refused(com.counterSponsor(s, o.id, 'no-clause'));
  refused(com.counterSponsor(s, o.id, 'toString'));
  assert.equal(o.countered, false, 'pedido inválido não gasta a contraproposta');
});

test('credibilidade melhora a negociação e o valor', () => {
  const rate = (credit) => {
    let yes = 0;
    for (let i = 0; i < 200; i++) {
      const s = start(`cred${i}`);
      clear(s);
      s.sponsors.credit = credit;
      if (com.counterSponsor(s, put(s, 'master', 'seutonho').id, 'money').accepted) yes += 1;
    }
    return yes / 200;
  };
  assert.ok(rate(90) > rate(10) + 0.25);
});

test('rescindir cobra multa e derruba a credibilidade', () => {
  const s = start();
  const deal = sign(s, 'master', 'seutonho', { weekly: 500 });
  const r = com.dropSponsor(s, deal.id);
  assert.equal(r.ok, true);
  assert.ok(r.penalty > 0 && s.sponsors.credit === 43);
  assert.equal(s.club.money, 30000 - r.penalty);
  assert.equal(s.sponsors.slots.master, null);
  refused(com.dropSponsor(s, deal.id));
  const other = sign(s, 'master', 'seutonho', { weekly: 500 });
  s.club.money = 0;
  refused(com.dropSponsor(s, other.id));
});

test('semana: soma dos contratos, bônus só na vitória, permuta vira humor', () => {
  const s = start();
  clear(s);
  sign(s, 'master', 'parafusao', { weekly: 400, bonus: { win: 100, promotion: 0, title: 0 }, fanEffect: 0 });
  sign(s, 'boards', 'boicontente');
  assert.equal(allDeals(s)[1].barter, 'churrasco');
  s.members.count = 40;
  s.club.fans = 900;   // torcida que sustenta os 40
  const money = s.club.money;
  const lose = com.commercialWeek(clone(s), { diff: -1, isHome: false });
  assert.equal(lose.sponsors, 400);
  assert.equal(lose.members, 200);
  const mood = s.club.fansMood;
  const win = com.commercialWeek(s, { diff: 2, isHome: true });
  assert.equal(win.sponsors, 500);
  assert.ok(s.club.fansMood >= mood + 2);
  assert.equal(s.club.money, money, 'quem fecha a semana é que mexe no caixa');
  s.sponsors.slots.master.suspended = 1;
  assert.equal(com.commercialWeek(s, { diff: 1 }).sponsors, 0);
  assert.equal(com.commercialWeek(s, { diff: 1 }).sponsors, 500);
});

test('propostas vencem e respeitam vaga, setor e limite ao longo de temporadas', () => {
  for (let d = 0; d < 6; d++) {
    const s = typicalClub(d, `longo${d}`);
    for (let w = 0; w < 80; w++) {
      const won = w % 3 === 0;
      com.commercialWeek(s, { diff: won ? 1 : -1, isHome: w % 2 === 0 });
      s.season.round += 1;
      s.sim.week += 1;
      if (s.season.round >= s.season.totalRounds) {
        s.season.number += 1;
        s.season.round = 0;
        com.commercialSeason(s, { position: 4 });
      }
      for (const o of com.sponsorOffers(s)) {
        assert.ok(o.expiresRound >= s.season.round);
        assert.ok(com.sponsorSlots(s).find((x) => x.slot === o.slot).unlocked);
      }
      if (w % 4 === 0) for (const o of com.sponsorOffers(s)) com.acceptSponsor(s, o.id);
      s.pendingEvent ??= com.commercialEvent(s);
      if (s.pendingEvent && !com.resolveCommercialEvent(s, w % 2).ok) assert.equal(com.resolveCommercialEvent(s, 1).ok, true);
      check(s);
    }
  }
});

test('imagem: torcida revoltada por semanas faz a marca sair', () => {
  const s = start();
  clear(s);
  sign(s, 'master', 'carretacheia', { clauses: ['image'] });
  for (let i = 0; i < RULES.crisisWeeks; i++) {
    assert.ok(s.sponsors.slots.master);
    s.club.fansMood = 10;
    com.commercialWeek(s, { diff: -1 });
  }
  assert.equal(s.sponsors.slots.master, null);
});

test('virada: acesso paga bônus e reajusta, queda corta só quem tem cláusula', () => {
  const up = start();
  clear(up);
  up.season.division = 1;
  sign(up, 'master', 'seutonho', { weekly: 1000, seasonsLeft: 2, bonus: { win: 0, promotion: 3000, title: 7000 } });
  const money = up.club.money;
  const r = com.commercialSeason(up, { position: 2, promoted: true });
  assert.equal(r.bonus, 3000);
  assert.equal(up.club.money, money + 3000);
  assert.equal(up.sponsors.slots.master.weekly, 1500);
  assert.equal(up.sponsors.slots.master.seasonsLeft, 1);
  assert.equal(up.members.price, RULES.memberPrice[1]);
  assert.ok(up.sponsors.offers.length >= 3);

  for (const [clauses, weekly] of [[['relegation'], 450], [[], 1000]]) {
    const down = start();
    clear(down);
    sign(down, 'master', 'carretacheia', { weekly: 1000, seasonsLeft: 2, clauses });
    com.commercialSeason(down, { position: 8, relegated: true });
    assert.equal(down.sponsors.slots.master.weekly, weekly);
  }
});

test('desempenho: meta perdida corta ou encerra, meta cumprida dá credibilidade', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = start(`meta${i}`);
    clear(s);
    sign(s, 'master', 'seutonho', { weekly: 1000, seasonsLeft: 2, clauses: ['performance'], target: 3 });
    com.commercialSeason(s, { position: 6 });
    seen.add(s.sponsors.slots.master?.weekly ?? 'saiu');
    assert.ok(s.sponsors.credit < 50);
  }
  assert.deepEqual([...seen].sort(), [750, 'saiu'].sort());
  const s = start();
  clear(s);
  sign(s, 'master', 'seutonho', { seasonsLeft: 2, clauses: ['performance'], target: 3 });
  com.commercialSeason(s, { position: 3 });
  assert.ok(s.sponsors.credit > 50);
});

test('contrato vencido abre a vaga e o fiel volta com proposta de renovação', () => {
  let renewed = 0;
  for (let i = 0; i < 40; i++) {
    const s = start(`fiel${i}`);
    clear(s);
    sign(s, 'master', 'seutonho');
    com.commercialSeason(s, { position: 4 });
    assert.equal(s.sponsors.slots.master, null);
    const offer = s.sponsors.offers.find((o) => o.renewal);
    if (offer) {
      renewed += 1;
      assert.equal(offer.brand.id, 'seutonho');
      assert.equal(offer.loyalty, 1);
    }
  }
  assert.ok(renewed > 12 && renewed < 38, `${renewed} renovações`);
});

test('assinar no fim da temporada não rende bônus de acesso nem gasta o prazo', () => {
  const s = start();
  clear(s);
  s.season.round = 13;
  const o = put(s, 'master', 'seutonho', { bonus: { win: 0, promotion: 9000, title: 9000 } });
  assert.equal(com.sponsorOffers(s)[0].untilSeason, 2);
  com.acceptSponsor(s, o.id);
  const r = com.commercialSeason(s, { position: 1, champion: true, promoted: true });
  assert.equal(r.bonus, 0);
  assert.equal(s.sponsors.slots.master.seasonsLeft, 1);
  assert.equal(s.sponsors.slots.master.late, false);
});

test('sócios crescem até o potencial, fogem do preço alto e ouvem campanha', () => {
  const s = typicalClub(2, 'socios');
  s.members.count = 0;
  for (let i = 0; i < 40; i++) com.commercialWeek(s, { diff: 0 });
  const full = s.members.count;
  assert.ok(Math.abs(full - com.membersInfo(s).potential) < full * 0.3);
  const { max } = com.membersInfo(s);
  assert.deepEqual(com.setMemberPrice(s, 1e9), { ok: true, price: max, min: 5, max });
  for (let i = 0; i < 10; i++) com.commercialWeek(s, { diff: 0 });
  assert.ok(s.members.count < full / 2);
  refused(com.setMemberPrice(s, NaN));
  refused(com.setMemberPrice(s, '30'));
  com.setMemberPrice(s, 32);
  const { count } = s.members;
  const { money } = s.club;
  const r = com.runMemberCampaign(s);
  assert.equal(s.club.money, money - r.cost);
  assert.ok(s.members.count > count);
  assert.equal(com.runMemberCampaign(s).ok, true);
  refused(com.runMemberCampaign(s));
  s.members.campaigns = 0;
  s.club.money = 0;
  refused(com.runMemberCampaign(s));
});

test('sócios: nem preço extremo nem sanfona rendem mais que o preço justo', () => {
  const income = (priceAt) => {
    const s = typicalClub(3, 'preco');
    let total = 0;
    for (let w = 0; w < 60; w++) {
      com.setMemberPrice(s, priceAt(w));
      s.club.fansMood = 60;
      s.club.fans = 44000;
      const { members } = com.commercialWeek(s, { diff: 0 });
      if (w >= 20) total += members;
    }
    return total;
  };
  const fair = income(() => 40);
  assert.ok(fair > income(() => 5) && fair > income(() => 126));
  // Nem partindo de preço de amigo, que enche a base antes da cobrança cheia.
  for (const gap of [2, 3, 4, 6]) for (const low of [40, 25, 15]) assert.ok(fair > income((w) => (w % gap ? low : 126)), `sanfona de ${low} a cada ${gap}`);
  for (const gap of [2, 4]) assert.ok(fair > income((w) => (w % gap ? 25 : 63)), 'sanfona curta');
});

test('fã-clubes seguem a torcida e engordam a caravana', () => {
  const small = typicalClub(0, 'fa');
  const big = typicalClub(4, 'fa');
  assert.ok(big.members.clubs > small.members.clubs * 5);
  assert.ok(com.caravanFans(big) > com.caravanFans(small));
});

test('negócios: trava, obra, inauguração e renda', () => {
  const s = start();
  refused(com.buildVenture(s, 'bar'));
  refused(com.buildVenture(s, 'toString'));
  s.buildings.stadium.level = 1;
  assert.equal(com.listVentures(s)[0].unlocked, true);
  const r = com.buildVenture(s, 'bar');
  assert.equal(r.ok, true);
  assert.equal(s.club.money, 30000 - r.cost);
  assert.equal(s.sim.ledger.construction, r.cost);
  refused(com.buildVenture(s, 'bar'));
  assert.equal(com.venturesIncome(s), 0);
  for (let i = 0; i < r.weeks; i++) com.commercialWeek(s, { diff: 0 });
  assert.equal(s.ventures.bar.level, 1);
  assert.ok(com.venturesIncome(s) > com.venturesUpkeep(s));
  refused(com.buildVenture(s, 'bar'));   // próximo nível exige estádio maior
  const big = typicalClub(5, 'shopping');
  for (const id of com.VENTURE_IDS) big.ventures[id].level = VENTURES[id].levels.length - 1;
  const list = com.listVentures(big);
  assert.equal(list.reduce((a, b) => (b.weekly > a.weekly ? b : a)).id, 'mall');
  for (const v of list) {
    assert.equal(v.next, null);
    assert.ok(v.weekly > v.upkeep);
    refused(v.canBuild);
  }
});

test('dilemas: formato de pendingEvent, efeito e recusa', () => {
  const s = typicalClub(3, 'dilema');
  clear(s);
  sign(s, 'master', 'betzebra', { weekly: 50000 });
  sign(s, 'back', 'moedaboa', { weekly: 20000 });
  sign(s, 'boards', 'seutonho', { weekly: 500 });
  s.ventures.mall.level = 1;
  const seen = new Set();
  for (let i = 0; i < 4000 && seen.size < 8; i++) {
    const t = clone(s);
    t.rng = createRng(`dilema${i}`);
    t.sim.week = 50;
    if (i % 2) t.club.fansMood = 35;
    const event = com.commercialEvent(t);
    if (!event) continue;
    seen.add(event.id);
    assert.ok(com.isCommercialEvent(event.id));
    assert.deepEqual(Object.keys(event), ['id', 'title', 'body', 'options', 'data']);
    assert.equal(event.options.length, 2);
    for (const o of event.options) assert.ok(o.label && o.effectText);
    assert.ok(!/undefined|NaN|null/.test(JSON.stringify([event.title, event.body, event.options])));
    for (const option of [0, 1]) {
      const u = clone(t);
      u.pendingEvent = clone(event);
      refused(com.resolveCommercialEvent(u, 2));
      const r = com.resolveCommercialEvent(u, option);
      assert.equal(r.ok, true, `${event.id}: ${r.reason}`);
      assert.equal(r.lines.length, 1);
      assert.equal(u.pendingEvent, null);
      check(u);
    }
  }
  assert.ok(seen.size >= 8, [...seen].join());
  refused(com.resolveCommercialEvent(s, 0));
  // Contrato que sumiu no meio do caminho não quebra nem cobra.
  s.pendingEvent = { id: 'com:threat', title: 'x', body: 'x', options: [], data: { dealId: 'nada', cost0: 1e12 } };
  assert.equal(com.resolveCommercialEvent(s, 0).ok, true);
});

test('mesma semente, mesmo comercial', () => {
  const run = () => {
    const s = typicalClub(2, 'igual');
    for (let i = 0; i < 20; i++) {
      com.commercialWeek(s, { diff: (i % 3) - 1, isHome: i % 2 === 0 });
      s.season.round += 1;
      for (const o of com.sponsorOffers(s)) com.acceptSponsor(s, o.id);
    }
    com.commercialSeason(s, { position: 1, champion: true, promoted: true });
    return s;
  };
  assert.deepEqual(run(), run());
});

test('valores sobem com a divisão e com a torcida', () => {
  const master = (state) => {
    let sum = 0;
    for (let i = 0; i < 40; i++) sum += makeDeal(state, 'master', brand('carretacheia'), 'short').weekly;
    return sum / 40;
  };
  const values = [0, 1, 2, 3, 4, 5].map((d) => master(typicalClub(d, 'escada')));
  for (let i = 1; i < 6; i++) assert.ok(values[i] > values[i - 1] * 1.3, values.map(brl).join(' '));
  const small = typicalClub(3, 'escada');
  small.club.fans = 15000;
  assert.ok(master(small) < values[3] * 0.85);
  assert.ok(SLOTS.master.share > SLOTS.back.share);
});
