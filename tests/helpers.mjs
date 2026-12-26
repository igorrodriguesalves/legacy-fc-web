import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { UNIFORM_SLOTS, VENTURES } from '../js/sim/commercial-data.js';
import { allDeals } from '../js/sim/commercial-sponsors.js';

export const clone = (x) => JSON.parse(JSON.stringify(x));
export const start = (seed = 'teste') => sim.newGame({ clubName: 'Teste FC', shortName: 'TST', colors: { primary: '#112233', secondary: '#ffffff' }, seed });

export function answer(state, option = 1) {
  if (state.pendingEvent) assert.equal(sim.resolveEvent(state, option).ok, true);
}

export function playSeason(state) {
  while (!state.season.over) {
    answer(state);
    sim.autoLineup(state);
    const r = sim.quickSim(state);
    assert.equal(r.ok, true, r.reason);
  }
}

// Contratos, propostas, sócios, negócios e marcas na cena.
export function checkCommercial(state) {
  assert.deepEqual(clone(state), state, 'o estado precisa ser JSON puro');
  const int = (v, min, max, label) => assert.ok(Number.isInteger(v) && v >= min && v <= max, `${label} = ${v}`);
  const { slots, offers, credit } = state.sponsors;
  assert.deepEqual(Object.keys(slots).sort(), sim.SPONSOR_SLOTS.slice().sort());
  int(credit, 0, 100, 'credit');
  int(state.club.fansMood, 0, 100, 'fansMood');
  int(state.club.fans, 0, 1e7, 'fans');
  int(state.club.money, -1e12, 1e12, 'money');
  const deals = allDeals(state);
  for (const d of [...deals, ...offers]) {
    assert.ok(sim.SPONSOR_SLOTS.includes(d.slot));
    assert.deepEqual(Object.keys(d.brand), ['id', 'name', 'short', 'sector', 'tier', 'colors']);
    int(d.weekly, 0, 1e8, 'weekly');
    if (!d.barter) assert.ok(d.weekly > 0, `${d.brand.name} sem pagamento`);
    for (const key of ['win', 'promotion', 'title']) int(d.bonus[key], 0, 1e9, key);
    int(d.seasonsLeft, 1, 3, 'seasonsLeft');
    int(d.fanEffect, -10, 10, 'fanEffect');
    assert.equal(d.target !== null, d.clauses.includes('performance'));
    assert.equal(d.slot === 'kit', d.brand.sector === 'material');
  }
  for (const o of offers) {
    int(o.expiresRound, 0, 60, 'expiresRound');
    assert.equal(typeof o.countered, 'boolean');
  }
  assert.equal(new Set(deals.map((d) => d.brand.id)).size, deals.length, 'marca repetida');
  assert.equal(new Set([...deals, ...offers].map((d) => d.id)).size, deals.length + offers.length);
  const uniform = deals.filter((d) => UNIFORM_SLOTS.includes(d.slot)).map((d) => d.brand.sector);
  assert.equal(new Set(uniform).size, uniform.length, 'dois do mesmo setor no uniforme');
  for (const d of deals.filter((x) => x.clauses.includes('exclusive'))) {
    assert.equal(deals.filter((x) => x.brand.sector === d.brand.sector).length, 1, 'exclusividade furada');
  }
  for (const key of ['price', 'count', 'clubs', 'campaigns']) int(state.members[key], 0, 1e7, key);
  for (const id of sim.VENTURE_IDS) int(state.ventures[id].level, 0, VENTURES[id].levels.length - 1, id);
  assert.ok(state.members.history.length <= 20);
  for (const h of state.members.history) { int(h.round, 1, 60, 'history.round'); int(h.count, 0, 1e7, 'history.count'); }
  for (const n of state.news) assert.ok(n.text && !/[{}]|undefined|NaN|null/.test(n.text), n.text);
  for (const d of deals) assert.ok(!d.covered || d.suspended > 0, 'marca coberta sem pausa');
  // Marcas para a cena: formato fixo, sem referência repetida.
  const lite = (x) => { if (x) { assert.deepEqual(Object.keys(x), ['name', 'short', 'colors']); assert.deepEqual(Object.keys(x.colors), ['primary', 'secondary']); } };
  const shirt = (x) => { assert.deepEqual(Object.keys(x), ['master', 'back', 'sleeve', 'shorts', 'kit']); Object.values(x).forEach(lite); };
  for (const t of state.teams) if ('sponsor' in t) lite(t.sponsor);
  const all = [sim.clubBranding(state), state.match?.branding].filter(Boolean);
  for (const b of all) {
    assert.ok(b.venueName && Array.isArray(b.boards) && b.boards.every(Boolean));
    b.boards.forEach(lite);
    for (const key of ['screen', 'naming']) { assert.notEqual(b[key], undefined, key); lite(b[key]); }
    shirt(b.shirts.home);
    shirt(b.shirts.away);
  }
}


// Tudo que precisa ser verdade em qualquer momento do jogo.
export function checkState(state) {
  assert.deepEqual(clone(state), state, 'o estado precisa ser JSON puro');
  const int = (v, min, max, label) => assert.ok(Number.isInteger(v) && v >= min && v <= max, `${label} = ${v}`);
  int(state.club.money, -1e12, 1e12, 'money');
  int(state.club.fans, 0, 1e7, 'fans');
  int(state.club.fansMood, 0, 100, 'fansMood');
  int(state.club.reputation, 0, 100, 'reputation');
  int(state.season.division, 0, 5, 'division');
  int(state.season.round, 0, state.season.totalRounds, 'round');
  const n = state.teams.length;
  assert.equal(state.season.totalRounds, (n - 1) * 2);
  assert.equal(state.season.fixtures.length, state.season.totalRounds);
  for (const key of ['id', 'name', 'short']) assert.equal(new Set(state.teams.map((t) => t[key])).size, n, key);
  for (const t of state.teams) {
    int(t.stadiumLevel, 0, t.isPlayer ? 6 : 5, 'stadiumLevel');      // o nível 6 (100 mil) é só do jogador
    int(t.stadiumStyle, 0, t.isPlayer ? 0 : 2, 'stadiumStyle');
  }
  for (const t of state.teams) for (const k of ['atk', 'mid', 'def']) int(t[k], 1, 99, `${t.name}.${k}`);
  const real = state.squad.filter((p) => !p.temp);
  assert.ok(real.length >= 14 && real.length <= 25, `elenco com ${real.length}`);
  assert.equal(new Set(state.squad.map((p) => p.id)).size, state.squad.length);
  for (const p of [...state.squad, ...state.market.listings.map((l) => l.player)]) {
    assert.ok(sim.POSITIONS.includes(p.pos));
    assert.ok(p.name && p.nick);
    int(p.ovr, 1, 99, 'ovr');
    int(p.pot, p.ovr, 99, 'pot');
    int(p.energy, 0, 100, 'energy');
    int(p.morale, 0, 100, 'morale');
    int(p.injuredWeeks, 0, 20, 'injuredWeeks');
    int(p.wage, 0, 1e9, 'wage');
    int(p.value, 0, 1e10, 'value');
    int(p.sharpness, 0, 100, 'sharpness');
    int(p.yellows, 0, 2, 'yellows');
    int(p.suspended, 0, 3, 'suspended');
    int(p.minutes, 0, 90 * 40, 'minutes');
    int(p.contract.seasons, 1, 3, 'contract');
    assert.ok(p.traits.length <= 2 && p.traits.every((t) => sim.TRAITS.some((x) => x.id === t)), 'traits');
    assert.ok(sim.ROLES.some((r) => r.id === p.role), 'role');
    assert.ok(p.memos.length <= 5);
  }
  for (const [key, value] of Object.entries(state.bonds)) {
    const pair = key.split('|');
    assert.ok(value >= 0 && value <= 100 && pair.length === 2 && pair[0] !== pair[1], key);
    assert.ok(pair.every((id) => sim.playerById(state, id)), `laço de quem saiu: ${key}`);
  }
  assert.ok(sim.playerById(state, state.lineup.captainId), 'sem capitão');
  int(state.board.confidence, 0, 100, 'confidence');
  int(state.board.objective.target, 1, n, 'target');
  int(state.talks.used, 0, state.talks.max, 'talks');
  for (const o of state.offers) assert.ok(sim.playerById(state, o.playerId), 'proposta por quem já saiu');
  for (const t of state.teams) if (!t.isPlayer) assert.ok(t.coach.name && t.form >= -3 && t.form <= 3 && t.style.style);
  checkCommercial(state);
  for (const k of ['relation', 'heat']) int(state.supporters[k], 0, 100, k);
  int(state.supporters.band, 0, 3, 'band');
  for (const k of ['closedDoors', 'sectorBan', 'awayBan', 'touchlineBan']) int(state.discipline[k], 0, 5, k);
  for (const k of ['sponsorMarket', 'ticketDemand', 'barIncome', 'wageDemand', 'marketPrices', 'prizes', 'buildCost', 'youthGrowth', 'recovery']) assert.ok(state.world.rules[k] >= 0.5 && state.world.rules[k] <= 1.6, k);
  for (const t of state.teams) assert.equal(state.teams.find((x) => x.id === t.rivalId)?.rivalId, t.id, 'rixa é dos dois');
  for (const t of state.teams) assert.notEqual(t.sponsor, undefined, `${t.name} sem campo de patrocínio`);
  if (state.match) assert.ok(state.match.branding, 'partida sem marcas');
  assert.equal(state.lineup.starters.length, 11);
  assert.equal(new Set(state.lineup.starters).size, 11);
  for (const id of state.lineup.starters) assert.ok(sim.playerById(state, id), 'titular fora do elenco');
  assert.ok(state.news.length <= 40 && state.finance.history.length <= 40);
  for (const n of state.news) assert.ok(n.text && !/[{}]|undefined|NaN|null/.test(n.text), n.text);
  for (const w of state.finance.history) {
    const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    assert.equal(w.net, total(w.income) - total(w.expense));
  }
  // O caixa de uma semana é o da anterior mais o resultado.
  for (let i = 0; i + 1 < state.finance.history.length; i++) {
    const [now, before] = [state.finance.history[i], state.finance.history[i + 1]];
    assert.equal(now.balance, before.balance + now.net, 'saldo não fecha');
  }
}
