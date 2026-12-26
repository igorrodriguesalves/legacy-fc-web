// Comercial ligado ao resto do jogo: caixa, virada, dilemas, marcas na cena, mundo vivo e catálogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { divisionText } from '../js/sim/league.js';
import { awayDemand } from '../js/sim/economy.js';
import { BRANDS, RULES, SECTORS, TheBrand, theBrand, TIER_WEIGHTS } from '../js/sim/commercial-data.js';
import { addOffer, allDeals, makeDeal, signDeal, slotValue } from '../js/sim/commercial-sponsors.js';
import { commercialEvent, commercialOnIncident, commercialOnRules, lawEvent, venturesIncome } from '../js/sim/commercial.js';
import { createRng } from '../js/sim/rng.js';
import { BASE_RULES } from '../js/sim/world-data.js';
import { typicalClub } from './commercial-batch.mjs';
import { checkCommercial, checkState, clone, start } from './helpers.mjs';

const refused = (r) => { assert.equal(r.ok, false); assert.ok(typeof r.reason === 'string' && r.reason.length > 5); };
const brand = (id) => BRANDS.find((b) => b.id === id);
const sign = (s, slot, id, extra = {}) => signDeal(s, { ...makeDeal(s, slot, brand(id), 'short'), clauses: [], target: null, ...extra });
const clear = (s) => { for (const slot of sim.SPONSOR_SLOTS) s.sponsors.slots[slot] = slot === 'boards' ? [] : null; s.sponsors.offers = []; };
const week = (s) => {
  if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) assert.equal(sim.resolveEvent(s, 0).ok, true);
  sim.autoLineup(s);
  const r = sim.quickSim(s);
  assert.equal(r.ok, true, r.reason);
  return r.report;
};
// Leva um jogo de verdade para outra divisão, com liga, tabela e contratos coerentes.
function club(division, seed) {
  const s = start(seed);
  while (s.season.division < division) {
    if (!s.finance.history.length) week(s);      // o prêmio da virada entra na última semana fechada
    s.season.over = true;
    s.season.summary = { position: 2, champion: false, promoted: true, relegated: false, prize: 1 };
    assert.equal(sim.startNextSeason(s).ok, true);
  }
  s.buildings.stadium.level = Math.min(5, division + 1);
  s.club.money = 1e8;
  s.finance.history = [];                        // caixa mudado à mão: a corrente de saldos recomeça
  return s;
}

test('caixa: contratos, sócios e negócios entram na semana e batem com a previsão', () => {
  const s = start('caixa');
  s.buildings.stadium.level = 2;
  Object.assign(s.club, { fans: 3000, money: 90000 });
  clear(s);
  sign(s, 'master', 'seutonho', { weekly: 700, bonus: { win: 90, promotion: 0, title: 0 } });
  s.members.count = 150;
  assert.equal(sim.buildVenture(s, 'bar').ok, true);
  const seen = { bonus: 0, plain: 0 };
  for (let i = 0; i < 10; i++) {
    if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0);
    const f = sim.weeklyForecast(s);
    const { losses, gains } = s.sim.ledger;
    const win = allDeals(s).reduce((n, d) => n + (d.suspended ? 0 : d.bonus.win), 0);
    const { week: w, result } = week(s);
    const bonus = result === 'W' ? win : 0;
    seen[bonus ? 'bonus' : 'plain'] += 1;
    assert.equal(w.income.members, f.income.members);
    assert.equal(w.income.ventures, f.income.ventures);
    assert.equal(w.income.sponsor, f.income.sponsor + bonus);
    assert.ok(w.income.extras >= gains);
    assert.equal(w.expense.upkeep, f.expense.upkeep);
    assert.ok(w.expense.misc >= losses);
    assert.equal(w.balance, s.club.money);
    checkState(s);                               // confere também saldo anterior + resultado = saldo
  }
  assert.ok(seen.bonus && seen.plain);
  assert.equal(s.ventures.bar.level, 1);
  assert.ok(sim.weeklyForecast(s).income.ventures > 0 && s.finance.history[0].income.ventures > 0);
  // Multa e campanha no meio da semana aparecem no relatório, e o saldo fecha.
  sim.runMemberCampaign(s);
  const { penalty } = sim.dropSponsor(s, s.sponsors.slots.master.id);
  assert.ok(penalty > 0);
  const { week: w } = week(s);
  assert.ok(w.expense.fines >= penalty && w.expense.misc > 0);
  checkState(s);
});

test('começo: sem renda automática, com aviso claro até assinar o máster', () => {
  const s = start('largada');
  assert.ok(sim.weeklyForecast(s).income.sponsor < 100);
  const warn = () => sim.squadReport(s).filter((x) => /máster/.test(x.text));
  assert.deepEqual(warn().map((x) => x.severity), ['warn']);
  assert.match(sim.commercialSummary(s).lines[0], /máster/);
  const alerts = sim.commercialAlerts(s);
  assert.equal(alerts.offers, s.sponsors.offers.length);
  assert.deepEqual(alerts.vacant, ['master', 'kit', 'boards']);
  assert.equal(alerts.expiring, 0);
  s.sponsors.offers[0].expiresRound = 0;
  assert.equal(sim.commercialAlerts(s).expiring, 1);
  const offer = sim.sponsorOffers(s).find((o) => o.slot === 'master');
  assert.equal(sim.acceptSponsor(s, offer.id).ok, true);
  assert.deepEqual(warn(), []);
  assert.ok(sim.weeklyForecast(s).income.sponsor >= 300, 'o máster paga boa parte dos salários');
  assert.equal(sim.playerTeam(s).sponsor.name, offer.brand.name);
  assert.ok(!sim.commercialAlerts(s).vacant.includes('master'));
});

test('recusar proposta, multa na consulta e histórico de sócios', () => {
  const s = start('pedidos');
  const [o] = s.sponsors.offers;
  const before = clone(s);
  assert.equal(sim.declineSponsor(s, o.id).ok, true);
  assert.equal(s.sponsors.offers.length, before.sponsors.offers.length - 1);
  assert.equal(s.sponsors.credit, before.sponsors.credit);
  assert.deepEqual(s.rng, before.rng);
  refused(sim.declineSponsor(s, o.id));
  sign(s, 'master', 'seutonho', { weekly: 500 });
  const slot = sim.sponsorSlots(s).find((x) => x.slot === 'master');
  assert.equal(slot.deals[0].penalty, sim.dropSponsor(clone(s), slot.deals[0].id).penalty);
  assert.equal('penalty' in s.sponsors.slots.master, false, 'consulta não escreve no contrato');
  for (let i = 0; i < 24; i++) { if (s.season.over) sim.startNextSeason(s); week(s); }
  const { history, count } = s.members;
  assert.equal(history.length, 20);
  assert.equal(history[0].count, count);
  assert.equal(history[0].round, s.season.round);
});

test('contraproposta: a marca responde em discurso direto', () => {
  const seen = { yes: new Set(), stay: new Set(), gone: new Set() };
  for (let i = 0; i < 240; i++) {
    const s = typicalClub(2, `fala${i}`);
    clear(s);
    s.sim.nextId += i;                           // a frase sai do número da proposta
    const o = Object.assign(addOffer(s, 'master', { brand: brand('carretacheia'), shape: 'long' }), { seasonsLeft: 2 + (i % 2), clauses: ['performance', 'image'], target: 4 });
    const news = s.news.length;
    const r = sim.counterSponsor(s, o.id, ['money', 'shorter', 'bonus', 'no-clause'][i % 4]);
    assert.equal(r.ok, true);
    assert.ok(!r.text.startsWith(o.brand.name) && !/undefined|[{}]|NaN/.test(r.text), r.text);
    assert.match(r.text, /^[A-ZÉÁ]/);
    if (r.accepted) { assert.match(r.text, /R\$ /); assert.doesNotMatch(r.text, /original/); }
    else if (s.sponsors.offers.length) assert.match(r.text, /original/);
    seen[r.accepted ? 'yes' : s.sponsors.offers.length ? 'stay' : 'gone'].add(r.text.replace(/R\$ [\d.]+/g, '#'));
    assert.equal(s.news.length, news);
  }
  assert.ok(seen.yes.size >= 7 && seen.stay.size === 3 && seen.gone.size === 3, JSON.stringify([...seen.yes]));
});

test('migrate: save de qualquer divisão ganha comercial e marcas sem perder nada', () => {
  for (let d = 0; d < 6; d++) {
    const s = club(d, `migra${d}`);
    week(s);
    if (sim.lineupIssues(s).length) sim.autoLineup(s);
    sim.startMatch(s);
    const old = clone(s);
    for (const key of ['sponsors', 'members', 'ventures']) delete old[key];
    delete old.sim.commercial;
    for (const t of old.teams) delete t.sponsor;
    delete old.match.branding;
    const kept = clone(old);
    const m = sim.migrate(clone(old));
    assert.deepEqual(sim.migrate(clone(m)), m, 'migrar duas vezes não muda nada');
    assert.deepEqual([m.club.money, m.season, m.stats, m.buildings], [kept.club.money, kept.season, kept.stats, kept.buildings]);
    assert.ok(m.sponsors.slots.master && m.members.count >= 0 && m.match.branding.venueName);
    checkState(m);
    while (sim.stepMatch(m));
    assert.equal(sim.finishMatch(m).ok, true);
    checkState(m);
  }
  // Contrato salvo com o nome antigo da marca acompanha o catálogo.
  const s = start('nome');
  s.sponsors.slots.boards[0].brand.name = 'Nome Velho';
  assert.equal(sim.migrate(s).sponsors.slots.boards[0].brand.name, brand('barescanteio').name);
});

test('dilemas comerciais: entram na fila comum, com três semanas de respiro', () => {
  let found = 0;
  const kinds = new Set();
  // 24 sementes: com 12 a contagem ia de 7 a 23 conforme a semente (média 15), e o piso de 12 quebrava a cada
  // mudança de balanceamento que mexesse nos placares. Com 24 a média é 30 e o piso fica longe do acaso.
  for (let i = 0; i < 24; i++) {
    const s = start(`fila${i}`);
    let last = -3;
    for (let n = 0; n < 30; n++) {
      if (s.season.over) sim.startNextSeason(s);
      for (const o of sim.sponsorOffers(s)) if (!o.blocked && !o.replaces) sim.acceptSponsor(s, o.id);
      week(s);
      if (!s.pendingEvent) continue;
      if (!/^(torcida|juiz|briga):/.test(s.pendingEvent.id)) assert.ok(n - last >= 3);   // assunto do jogo e do tribunal tem prazo
      last = n;
      if (!s.pendingEvent.id.startsWith('com:')) continue;
      found += 1;
      kinds.add(s.pendingEvent.id);
      const option = n % 2;
      const r = sim.resolveEvent(s, option);
      if (!r.ok) assert.equal(sim.resolveEvent(s, 1 - option).ok, true, r.reason);
      assert.equal(s.pendingEvent, null);
      checkState(s);
    }
  }
  assert.ok(found >= 12 && kinds.size >= 3, `${found}: ${[...kinds]}`);
});

test('virada: bônus de acesso entra no caixa uma vez só e aparece na primeira semana', () => {
  const s = start('bonus');
  clear(s);
  sign(s, 'master', 'seutonho', { weekly: 600, seasonsLeft: 2, bonus: { win: 0, promotion: 4000, title: 9000 } });
  while (!s.season.over) { for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = 1; week(s); if (!s.sponsors.slots.master) return; }
  const { summary } = s.season;
  const cash = s.club.money;
  const r = sim.startNextSeason(s);
  const expected = (summary.promoted ? 4000 : 0) + (summary.champion ? 9000 : 0);
  assert.equal(r.sponsorBonus, expected);
  assert.equal(s.club.money, cash + summary.prize + expected + r.tvQuota);      // a cota de TV da divisão nova entra junto
  const first = week(s).week;
  assert.ok(first.income.extras >= expected);      // o bônus da campanha sai na linha de receitas avulsas desde que o extrato ganhou linhas próprias
  assert.equal(first.income.tv, r.tvQuota);
  checkState(s);
});

test('fora de casa: a caravana dos fã-clubes engrossa o público', () => {
  const s = start('caravana');
  const home = s.teams[1];
  const base = awayDemand(s, home);
  Object.assign(s.members, { clubs: 10, count: 500 });
  assert.equal(Math.round(awayDemand(s, home) - base), 50);
});

test('marcas dos clubes: todos têm, sem repetir, do porte da divisão e estáveis na temporada', () => {
  for (let d = 0; d < 6; d++) {
    const s = club(d, `liga${d}`);
    const list = s.teams.filter((t) => !t.isPlayer).map((t) => t.sponsor);
    assert.ok(list.every(Boolean));
    assert.equal(new Set(list.map((x) => x.name)).size, list.length);
    for (const x of list) {
      const b = BRANDS.find((y) => y.name === x.name);
      assert.ok(TIER_WEIGHTS[d][b.tier] > 0 && b.sector !== 'material', `${d}: ${x.name}`);
    }
    const look = () => JSON.stringify(s.teams.filter((t) => !t.isPlayer).map((t) => [t.id, t.sponsor]));
    const before = look();
    for (let i = 0; i < 4; i++) week(s);
    assert.equal(look(), before);
  }
});

test('match.branding: casa, fora, recarga e semente própria', () => {
  const s = club(3, 'cena');
  clear(s);
  sign(s, 'master', 'garoa');
  sign(s, 'kit', 'suindara');
  sign(s, 'naming', 'zuptentrega');
  sign(s, 'screen', 'sombrinha');
  for (const id of ['carcara', 'umbu', 'ipezao']) sign(s, 'boards', id);
  sim.autoLineup(s);
  const rng = clone(s.rng);
  const c = sim.clubBranding(s);
  assert.deepEqual(s.rng, rng);
  assert.equal(c.venueName, 'Arena Chegou Quente Entregas');
  assert.equal(c.training, null);
  assert.deepEqual(c.boards.map((x) => x.short), ['POEIRÃO', 'PASSOU', 'TANQUE']);
  assert.ok(sim.startMatch(s).ok);
  let b = s.match.branding;
  const opp = () => sim.nextFixture(s).opponent;
  assert.equal(s.match.isHome, true);
  assert.deepEqual([b.venueName, b.screen.short, b.naming.short], ['Arena Chegou Quente Entregas', 'ZAGA', 'QUENTE']);
  assert.deepEqual([b.shirts.home.master.short, b.shirts.home.kit.short, b.shirts.home.back], ['MESA', 'TAMANDUÁ', null]);
  assert.deepEqual(b.shirts.away.master, opp().sponsor);
  assert.ok(b.shirts.away.kit && !('training' in b));
  while (sim.stepMatch(s));
  sim.finishMatch(s);
  // Fora: placas do mandante, sempre as mesmas, e o seu uniforme no lado visitante.
  sim.autoLineup(s);
  if (s.pendingEvent) s.pendingEvent = null;
  const twin = clone(s);
  sim.startMatch(s);
  sim.startMatch(twin);
  b = s.match.branding;
  assert.equal(s.match.isHome, false);
  assert.deepEqual(twin.match.branding, b);
  assert.equal(b.shirts.away.master.short, 'MESA');
  assert.deepEqual(b.shirts.home.master, opp().sponsor);
  assert.ok(b.boards.length >= 1 && b.boards.length <= 10);
  assert.equal(new Set(b.boards.map((x) => x.name)).size, b.boards.length);
  assert.equal(b.naming ? b.venueName : 'Arena', b.naming ? `Arena ${b.naming.name}` : 'Arena');
  checkCommercial(s);
});

// ---------- mundo vivo ----------
const rules = (extra = {}) => ({ ...BASE_RULES, ...extra });
function change(s, next) {
  const before = s.world.rules;
  s.world.rules = next;
  return commercialOnRules(s, before, next);
}

test('mundo: setor proibido cobre a marca, para o pagamento e vira dilema; liberado, volta', () => {
  const s = club(3, 'lei');
  s.world = { ...s.world, rules: rules(), active: [] };
  s.sim.world.plan.rounds = [];          // só a lei deste teste
  clear(s);
  sign(s, 'master', 'betzebra', { weekly: 40000 });
  sign(s, 'boards', 'apostae', { weekly: 4000 });
  sign(s, 'back', 'garoa', { weekly: 9000 });
  addOffer(s, 'sleeve', { brand: brand('luckora') });
  s.teams[1].sponsor = { name: brand('betvaro').name, short: 'BILHETÃO', colors: { ...brand('betvaro').colors } };
  s.world.active = [{ id: 'betBan', weeksLeft: 30, effects: { bannedSectors: ['apostas'] } }];
  const { lines } = change(s, rules({ bannedSectors: ['apostas'] }));
  assert.equal(lines.length, 1);
  assert.equal(sim.weeklyForecast(s).income.sponsor, 9000);
  assert.equal(s.sponsors.offers.length, 0);
  assert.equal(s.teams[1].sponsor, null);
  assert.equal(sim.playerTeam(s).sponsor, null);
  assert.equal(sim.clubBranding(s).shirts.home.master, null);
  assert.equal(sim.clubBranding(s).boards.length, 0);
  assert.equal(sim.sponsorSlots(s)[0].deals[0].penalty, 0, 'a lei encerra sem multa');
  checkCommercial(s);
  for (let i = 0; i < 60; i++) { const o = addOffer(s, 'boards'); assert.ok(o.brand.sector !== 'apostas'); s.sponsors.offers = []; }
  assert.match(sim.sponsorOffers(Object.assign(s, { sponsors: { ...s.sponsors, offers: [{ ...makeDeal(s, 'sleeve', brand('luckora'), 'short'), expiresRound: 9, countered: false }] } }))[0].blocked, /lei proíbe/);
  s.sponsors.offers = [];

  // Esperar: a pausa não vence sozinha enquanto a lei vale.
  const wait = clone(s);
  wait.sim.lastEventWeek = wait.sim.week - 3;
  week(wait);
  assert.equal(wait.pendingEvent.id, 'com:betLaw');
  assert.equal(sim.resolveEvent(wait, 0).ok, true);
  for (let i = 0; i < 9; i++) week(wait);
  assert.ok(wait.sponsors.slots.master.covered && wait.finance.history[0].income.sponsor < 40000);
  checkState(wait);
  assert.match(change(wait, rules()).lines[0], /voltam a aparecer/);
  assert.equal(wait.sponsors.slots.master.covered, undefined);
  assert.ok(sim.weeklyForecast(wait).income.sponsor >= 40000);
  assert.equal(sim.playerTeam(wait).sponsor.name, brand('betzebra').name);
  checkState(wait);

  // Encerrar: todos os contratos do setor saem sem multa.
  s.pendingEvent = lawEvent(s);
  const cash = s.club.money;
  const credit = s.sponsors.credit;
  assert.equal(sim.resolveEvent(s, 1).ok, true);
  assert.ok(allDeals(s).every((d) => d.brand.sector !== 'apostas'));
  assert.equal(s.club.money, cash);
  assert.equal(s.sponsors.credit, credit + 3);
  assert.equal(lawEvent(s), null);
  assert.deepEqual(change(s, rules()).lines, []);
});

test('mundo: com o módulo de mundo ligado, a lei das apostas não nasce do acaso', () => {
  const ids = (world) => {
    const out = new Set();
    for (let i = 0; i < 300; i++) {
      const s = typicalClub(3, `acaso${i % 6}`);
      clear(s);
      if (world) s.world = { rules: rules(), active: [] };
      else delete s.world;
      sign(s, 'master', 'betzebra');
      s.sim.week = 40;
      s.rng = createRng(`acaso${i}`);
      const e = commercialEvent(s);
      if (e) out.add(e.id);
    }
    return out;
  };
  assert.ok(ids(false).has('com:betLaw'));
  assert.ok(!ids(true).has('com:betLaw') && ids(true).has('com:betScandal'));
});

test('mundo: mercado de patrocínio e bar mexem no valor', () => {
  const s = typicalClub(4, 'economia');
  s.ventures.bar.level = 3;
  s.ventures.downtown.level = 2;
  const [value, income] = [slotValue(s, 'master', 'nacional'), venturesIncome(s)];
  const master = s.sponsors.slots.master.weekly;
  s.world = { rules: rules({ sponsorMarket: 0.8, barIncome: 0.5 }), active: [] };
  assert.ok(Math.abs(slotValue(s, 'master', 'nacional') - value * 0.8) < 1);
  assert.equal(s.sponsors.slots.master.weekly, master, 'contrato assinado não muda');
  s.press = { hype: 90 };
  assert.ok(Math.abs(slotValue(s, 'master', 'nacional') - value * 0.8 * 1.15) < 1);
  s.press.hype = 40;
  assert.ok(Math.abs(slotValue(s, 'master', 'nacional') - value * 0.8) < 1, 'badalação normal não mexe');
  delete s.press;
  const bar = sim.listVentures(s)[0].weekly;
  assert.ok(Math.abs(income - venturesIncome(s) - bar) <= 1, 'só o bar cai, e pela metade');
});

test('mundo: confusão de torcida aciona a cláusula de imagem', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const s = club(2, `briga${i % 4}`);
    s.season.round = i % 12;
    clear(s);
    sign(s, 'master', 'carretacheia', { weekly: 5000, clauses: ['image'] });
    sign(s, 'back', 'coadorzao', { weekly: 3000 });
    assert.deepEqual(commercialOnIncident(s, { kind: 'crowd:mosaic' }).lines, []);
    assert.deepEqual(commercialOnIncident(s, { kind: 'crowd:flares' }).lines, [], 'fumaça sozinha não derruba contrato');
    const rng = clone(s.rng);
    const { lines } = commercialOnIncident(s, { kind: 'crowd:brawl', severity: 3 });
    assert.deepEqual(s.rng, rng);
    assert.equal(lines.length, 1);
    seen.add(s.sponsors.slots.master ? s.sponsors.slots.master.weekly : 'saiu');
    assert.equal(s.sponsors.slots.back.weekly, 3000, 'quem não tem a cláusula fica');
    checkCommercial(s);
  }
  assert.deepEqual([...seen].sort(), [5000 * RULES.imageCut, 'saiu']);
});

// ---------- texto e catálogo ----------
test('divisões: preposição e artigo certos', () => {
  assert.deepEqual([0, 1, 2, 5].map((i) => divisionText(i, 'de')), ['da Várzea', 'do Estadual', 'da Série D', 'da Série A']);
  assert.deepEqual([divisionText(1, 'a'), divisionText(3, 'a'), divisionText(1, 'para')], ['ao Estadual', 'à Série C', 'para o Estadual']);
  assert.deepEqual(sim.DIVISIONS.map((d) => d.id), ['varzea', 'estadual', 'serie-d', 'serie-c', 'serie-b', 'serie-a']);
  assert.match(sim.sponsorSlots(start()).find((x) => x.slot === 'back').lockText, /a partir do Estadual/);
});

const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Fica de fora o que também é palavra comum do futebol ou da língua (gol, inter, vivo, extra).
const REAL = `Adidas|Nike|Puma|Umbro|Penalty|Topper|Kappa|Reebok|Mizuno|Olympikus|Lupo|Diadora|Lotto|Volt|New Balance|Under Armour|Asics|Itaú|Bradesco|Santander|Banco do Brasil|Caixa|Caixa Econômica|Nubank|C6 Bank|BMG|Banrisul|BRB|Citibank|HSBC|PagBank|PagSeguro|PicPay|PayPal|Mercado Pago|Cielo|Crefisa|Casas Bahia|Magazine Luiza|Magalu|Americanas|Havan|Ponto Frio|Shopee|Amazon|Mercado Livre|Riachuelo|Renner|Carrefour|Assaí|Atacadão|Pão de Açúcar|Coca-Cola|Pepsi|Fanta|Sprite|Guaraná Antarctica|Kuat|Dolly|Brahma|Skol|Antarctica|Itaipava|Budweiser|Heineken|Amstel|Velho Barreiro|Pitú|Ypióca|Telefônica|Brisanet|iFood|Rappi|Uber|aiqfome|Zé Delivery|Latam|CVC|Decolar|Hurb|Fiat|Chevrolet|Volkswagen|Ford|Toyota|Honda|Hyundai|Jeep|Tesla|BYD|Yamaha|Ipiranga|Petrobras|Shell|Texaco|Esso|Netflix|Spotify|Globo|YouTube|Google|Microsoft|Apple|Samsung|Sony|LG|Unimed|Hapvida|Amil|Prevent Senior|Drogasil|Droga Raia|Pague Menos|Pacheco|Panvel|Estácio|Anhanguera|Unip|Wizard|Fisk|CCAA|CNA|Sadia|Perdigão|Friboi|Seara|Itambé|Piracanjuba|Danone|Nestlé|Pilão|3 Corações|Melitta|Votorantim|Tigre|MRV|Tenda|Porto Seguro|Jadlog|FedEx|DHL|Correios|Cometa|Itapemirim|1001`.split('|').map(plain);
// Casas de apostas e moedas conhecidas: nesses setores nem a lembrança pode existir.
const RISKY = `betano|bet365|betfair|betsson|sportingbet|superbet|pixbet|vaidebet|vai de bet|estrela bet|estrelabet|esportes da sorte|novibet|blaze|stake|betnacional|rei do pitaco|pitaco|kto|rivalo|galerabet|parimatch|aposta ganha|casa de apostas|sorte online|obabet|brabet|reals|onabet|betfast|vupi|betesporte|1xbet|zebet|7k|brazino|tigrinho|receba|segurobet|megabet|viva sorte|betao|lance de sorte|bitcoin|ethereum|binance|mercado bitcoin|dogecoin|solana|cardano|tether|terra luna|luna|foxbit|novadax|socios|chiliz|ftx|braiscompany`.split('|');
const distance = (a, b) => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce((out, _, j) => { out.push(j ? Math.min(out[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])) : i); return out; }, []);
  return row.at(-1);
};
const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);

test('catálogo: placa legível e nenhuma marca de verdade', () => {
  for (const b of BRANDS) {
    assert.match(b.short, /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ -]{1,9}$/, b.short);
    const [light, dark] = [luminance(b.colors.primary), luminance(b.colors.secondary)].sort((x, y) => y - x);
    assert.ok((light + 0.05) / (dark + 0.05) >= 4, `${b.name}: contraste baixo`);
    const names = [plain(b.name), plain(b.short)];
    for (const real of REAL) assert.ok(!names.includes(real) && !new RegExp(`(^|\\s)${real.replace(/[-+]/g, '.')}(\\s|$)`).test(names[0]), `${b.name} usa o nome de ${real}`);
    if (!['apostas', 'cripto'].includes(b.sector)) continue;
    assert.doesNotMatch(names.join(' '), /bet|coin|\d/, b.name);
    for (const real of RISKY) assert.ok(names.every((n) => distance(n, real) >= 3), `${b.name} lembra ${real}`);
  }
  assert.ok(Object.keys(SECTORS).every((s) => BRANDS.some((b) => b.sector === s)), 'setor sem marca');
  assert.deepEqual([theBrand(brand('trocado'), 'de'), theBrand(brand('vortik')), TheBrand(brand('seutonho'))], ['do Banco Sem Fila', 'a Canela de Ferro Esportes', 'O Mercadinho do Seu Tonho']);
});
