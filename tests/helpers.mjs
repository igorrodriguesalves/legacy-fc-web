import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';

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
    int(t.stadiumLevel, 0, 5, 'stadiumLevel');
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
  }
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
