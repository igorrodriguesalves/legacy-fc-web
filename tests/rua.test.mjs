// Rua e catraca (docs/RUA.md): o que a última rodada decidiu, lido no apito final, e o plano da chegada.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { clone } from './helpers.mjs';
import { clubIn, decide, fresh, kickOff, step, whistle } from './world-harness.mjs';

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
