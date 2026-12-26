// Rua e catraca (docs/RUA.md): o que a última rodada decidiu, lido no apito final, e o plano da chegada.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { clone } from './helpers.mjs';
import { clubIn, decide, fresh, kickOff, step, whistle } from './world-harness.mjs';
import { arrivalPlan, exitPlan, townMood, weekKey } from '../js/scene/street-plan.js';

// Começa fora, alterna o mando e deixa a estreia em casa para a segunda rodada.
function calendar(round) {
  const teams = [{ id: 'meu', isPlayer: true, rivalId: 'rival' }, { id: 'rival' }];
  const fixtures = Array.from({ length: 20 }, (_, n) => [n % 2 ? { homeId: 'meu', awayId: 'rival' } : { homeId: 'rival', awayId: 'meu' }]);
  return { teams, season: { number: 1, round, fixtures, totalRounds: fixtures.length }, match: { ...fixtures[round][0], isHome: !!(round % 2), score: [1, 0] } };
}

test('rua só em casa, com torcida e na transmissão completa', () => {
  const away = calendar(0), closed = calendar(1), home = calendar(1);
  away.match.stakes = { derby: true }; closed.match.atmosphere = { closedDoors: true };
  for (const plan of [arrivalPlan, exitPlan]) {
    assert.equal(plan(away), null); assert.equal(plan(closed), null);
    assert.equal(plan(home, { full: false }), null); assert.equal(plan({}), null);
    const old = clone(away); delete old.match.isHome;
    assert.equal(plan(old), null, 'o mando pode ser conferido pelos clubes');
  }
});

test('chegada determinística conta jogos em casa e não grava nada no estado', () => {
  const full = ['street', 'bus', 'gates'];
  for (const [n, want] of [full, ['bus'], null, full, null, ['street'], null, full, null, full].entries()) {
    const s = calendar(n * 2 + 1), copy = clone(s), p = arrivalPlan(s);
    assert.deepEqual(p?.beats ?? null, want, 'jogo em casa ' + (n + 1));
    assert.deepEqual(arrivalPlan(clone(s)), p); assert.deepEqual(s, copy);
    if (p) {
      assert.ok(p.T.reduce((a, b) => a + b, 0) < 7);
      p.beats.pop(); assert.deepEqual(arrivalPlan(s).beats, want, 'planos independentes');
    }
    const calm = arrivalPlan(s, { calm: true });
    assert.ok((calm?.beats.length || 0) + Number(!!exitPlan(s, { calm: true })) <= 1, 'um plano no jogo todo');
    if (!want) assert.equal(calm, null);
    else { assert.equal(calm.beats.length, 1); assert.notEqual(calm.beats[0], 'bus'); }
  }
  const s = calendar(5);
  for (const stakes of [{ derby: true }, { decisive: 'promotion' }]) {
    s.match.stakes = stakes; assert.deepEqual(arrivalPlan(s).beats, full);
    assert.equal(arrivalPlan(s, { calm: true }).beats.length, 1);
  }
});

test('saída respeita o resultado, a cerimônia e o tempo disponível depois do apito', () => {
  const s = calendar(5); assert.equal(exitPlan(s), null);
  s.match.score = [3, 0]; assert.equal(exitPlan(s).mood, 'win');
  assert.equal(exitPlan(s, { party: true }), null);
  s.match.score = [0, 3]; assert.equal(exitPlan(s).ugly, true);
  s.match.score = [1, 1]; assert.equal(exitPlan(s, { fate: 'relegation' }).mood, 'sad');
  s.match.stakes = { derby: true };
  const p = exitPlan(s, { spent: 17 }); assert.equal(p.mood, 'plain'); assert.ok(17 + p.T < 20);
  assert.equal(exitPlan(s, { spent: 17.1 }), null);
  s.match.events = [{ type: 'fulltime', incident: { kind: 'fight:final' } }]; assert.equal(exitPlan(s), null);
});

test('cidade lê a vitória fora, a véspera em casa e o desfecho da temporada', () => {
  const s = calendar(1), S = s.season; S.fixtures[0][0].score = [1, 2];
  const copy = clone(s), key = weekKey(s);
  assert.equal(townMood(s).win, 2, 'clássico fora'); assert.equal(townMood(s).eve, true);
  assert.deepEqual(s, copy);
  s.teams[0].rivalId = 'outro'; assert.equal(townMood(s).win, 1);
  S.fixtures[0][0].score = [0, 3]; assert.equal(townMood(s).win, 2);
  S.over = true; S.summary = { relegated: true }; assert.notEqual(weekKey(s), key);
  assert.equal(townMood(s).win, 0); assert.equal(townMood(s).eve, false); assert.equal(townMood(s).gloom, true);
  S.summary = { promoted: true }; assert.equal(townMood(s).parade, 'promotion');
  S.summary.champion = true; assert.equal(townMood(s).parade, 'title');
});

const toEnd = (s) => { while (step(s)); };
/** Leva a temporada até a última rodada e joga essa ao vivo, com o time puxado para cima ou para baixo. */
function lastRound(s, power = 0) {
  if (power) for (const p of s.squad) p.ovr = Math.max(5, Math.min(97, p.ovr + power));
  while (s.season.round < s.season.totalRounds - 1) { if (s.pendingEvent) decide(s); if (sim.lineupIssues(s).length) sim.autoLineup(s); const r = sim.quickSim(s); assert.ok(r.ok, r.reason); }
  if (s.pendingEvent) decide(s);
  kickOff(s);
}

test('matchFate acerta o que o fim da temporada vai dizer', () => {
  const seen = { title: 0, promotion: 0, relegation: 0, none: 0 };
  for (const [division, seed, power] of [[0, 'rua-a', 0], [0, 'rua-b', 25], [1, 'rua-c', -30], [2, 'rua-f', 25], [3, 'rua-g', -25], [3, 'rua-h', 7], [5, 'rua-j', -30], [5, 'rua-k', 30]]) {
    const s = clubIn(division, seed); lastRound(s, power);
    assert.equal(sim.matchFate(s), null, 'antes do apito ninguém sabe');
    toEnd(s); const was = clone(s), fate = sim.matchFate(s);
    assert.deepEqual(clone(s), was, 'consulta pura');
    whistle(s); const q = s.season.summary, want = q.champion ? 'title' : q.promoted ? 'promotion' : q.relegated ? 'relegation' : null;
    if (!(s.season.penalty > (was.season.penalty ?? 0))) assert.equal(fate, want, `${seed}: ${q.position}º`);
    seen[want ?? 'none']++;
  }
  assert.ok(seen.title && seen.relegation, `os casos precisam aparecer: ${JSON.stringify(seen)}`);
});

test('matchFate não responde fora da última rodada nem sem os outros placares', () => {
  const s = fresh('rua-cedo'); kickOff(s); toEnd(s);
  assert.equal(sim.matchFate(s), null);
  const t = clubIn(1, 'rua-velho'); lastRound(t, -30); toEnd(t); delete t.match.others;
  assert.equal(sim.matchFate(t), null, 'partida de save antigo');
  whistle(t); assert.equal(sim.matchFate(t), null, 'sem partida');
});
