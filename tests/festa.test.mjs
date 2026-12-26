// Comemorações, rituais e broncas sem desenho: os dados dos gestos são válidos, toda coreografia termina, ninguém salta fora de um corte
// e a escolha da comemoração respeita o contexto e não repete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOW_ACTS, SHOW_STANCES, CATALOG } from '../js/scene/moves-show.js';
import { ACTS, STANCES, C } from '../js/scene/actors-moves.js';
import { PARTY, RITES, context, pickParty } from '../js/scene/cutscenes-party.js';
import { Cuts } from '../js/scene/cutscenes.js';
import { makeTest } from '../js/scene/director/selftest.js';

const actor = { scale: 1.05, speed: 3, i: 1, ph: 1, beat: 0, mv: 0, phase: 0, T: Array.from({ length: 19 }, () => [0, 0.5, 0]), R: Array.from({ length: 19 }, () => [1, 0, 0, 0, 1, 0, 0, 0, 1]) };

test('gestos: canais que existem, números finitos, tempo em ordem', () => {
  for (const n of Object.keys(SHOW_ACTS)) {
    const d = ACTS[n]({}, actor); assert.ok(d.dur > 0 && d.contact >= 0 && d.contact <= d.dur, `${n}: contato ${d.contact} e duração ${d.dur}`);
    d.keys.forEach(([t, o], i) => { assert.ok(!i || t >= d.keys[i - 1][0], `${n}: chave ${t} fora de ordem`); for (const c in o) assert.ok(C[c] !== undefined && Number.isFinite(o[c]), `${n} ${t} ${c}=${o[c]}`); });
    for (let t = 0; t <= d.dur; t += 0.05) { if (d.feet) for (const i of [0, 1]) { const h = d.feet(i, t, actor, {}); if (h) assert.ok(h.length === 5 && h.every(Number.isFinite), `${n}: pé em ${t}`); } d.proc?.((c, v) => assert.ok(C[c] !== undefined && Number.isFinite(v), `${n} ${c}=${v} em ${t}`), t, 1); }
  }
  for (const [n, s] of Object.entries(SHOW_STANCES)) for (let t = 0; t < 8; t += 0.13) { s.fn?.((c, v) => assert.ok(C[c] !== undefined && Number.isFinite(v), `${n} ${c}=${v} em ${t}`), t, actor, {}); s.feet && [0, 1].forEach((i) => assert.ok(s.feet(i, t, actor, {}).every(Number.isFinite), n)); }
  for (const n in CATALOG) assert.ok(ACTS[n] || STANCES[n], `catálogo sem dado: ${n}`);
});

/** Roda uma cena inteira com atores de mentira e devolve { t, jumps }. */
function play(name, X, { level = 1, pace = 1, seed = 3, cut = 0 } = {}) {
  const T = makeTest(seed), { D } = T, K = new Cuts(D, { level, pace }), dt = 1 / 30; D.begin(1); for (let k = 0; k < 60; k++) D.step(dt); let done = false, t = 0, prev = null; const data = X(D); D.suspend(); D.run(K.run(name, data), () => { done = true; }); const jumps = [];
  while (!done && t < 45) { const was = D.cam.shot; D.step(dt); t += dt; if (cut && t > cut) { K.skip(); cut = 0; } const now = D.P.map((p) => { const g = D.actors.get(p.i); return g.active && !(p.out && !p.leaving) ? [g.x, g.z] : null; }); if (prev && D.cam.shot === was && K.cur) now.forEach((q, i) => { if (q && prev[i] && Math.hypot(q[0] - prev[i][0], q[1] - prev[i][1]) > 0.42) jumps.push(`${i} em ${t.toFixed(2)}`); }); prev = now; }
  return { t, done, jumps, D, low: D.P.filter((p) => p.low).length, extra: D.P.filter((p) => p.i >= 30 && !p.out).length };
}
test('comemorações: todas terminam, sem salto fora de corte, nos três ritmos', () => {
  for (const style of Object.keys(PARTY)) for (const pace of [1, 2, 4]) for (const level of [0, 4]) { const r = play('goal', (D) => ({ h: D.P[9], t: 0, ev: { minute: 60, score: [2, 1], style } }), { level, pace }); const id = `${style} ${pace}× n${level}`; assert.ok(r.done, `${id}: não terminou`); assert.deepEqual(r.jumps, [], id); assert.equal(r.low, 0, `${id}: alguém ficou preso na pose`); assert.equal(r.extra, 0, `${id}: figurante esquecido`); assert.ok(r.t < (pace === 1 ? 19 : pace === 2 ? 11 : 5.5), `${id}: longa demais, ${r.t.toFixed(1)} s`); }
  for (const cut of [0.4, 1.5, 3.2, 5.5]) for (const style of ['pile', 'title', 'bench', 'shoulders', 'hurry', 'ballboy']) { const r = play('goal', (D) => ({ h: D.P[9], t: 0, ev: { minute: 88, score: [2, 1], style } }), { cut }); assert.ok(r.done && r.low === 0 && r.extra === 0, `pular ${style} em ${cut}`); }
});
test('rituais: todos terminam e devolvem o campo', () => {
  for (const name of Object.keys(RITES)) for (const pace of [1, 2]) { const r = play(name, (D) => ({ t: 0, h: D.P[9], saved: true, mood: ['mad', 'calm', 'joy', 'despair'][pace] }), { pace }); assert.ok(r.done, name); assert.deepEqual(r.jumps, [], `${name} ${pace}×`); assert.equal(r.low, 0, `${name}: preso na pose`); assert.equal(r.extra, 0, `${name}: figurante esquecido`); }
});
test('escolha: contexto manda, personalidade pesa, não repete em seguida', () => {
  const T = makeTest(5), { D } = T, K = new Cuts(D, {}), S = { D, M: K.M }, h = D.P[9], ctx = (ev, x = {}) => ({ ...context(S, { h, ev, ...x }), ...x });
  assert.equal(pickParty(S, ctx({ minute: 70, score: [1, 0] }, { ex: true })), 'respect'); assert.equal(pickParty(S, ctx({ minute: 70, score: [1, 3] })), 'hurry'); assert.equal(pickParty(S, ctx({ minute: 89, score: [2, 1] }, { title: true })), 'title');
  let last = null; const n = {}; for (let i = 0; i < 600; i++) { const k = pickParty(S, ctx({ minute: 50, score: [3, 1] }, { traits: new Set(['joker']) })); assert.notEqual(k, last); last = k; n[k] = (n[k] || 0) + 1; } assert.ok(Object.keys(n).length > 30, `${Object.keys(n).length} comemorações diferentes`); assert.ok((n.samba || 0) > (n.preen || 0));
});
