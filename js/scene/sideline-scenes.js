// Cenas de corte da beira do campo (docs/BEIRA.md): a TV mostra o mascote e a parada para hidratação dos jogos de calorão. Roteiros no molde de cutscenes.js:
// S.put() só junto de um S.cut(). Quem as pede é sideline.js (moments); a tela e o som não precisam saber delas.
import { SCENES } from './cutscenes.js';
import { low } from './director/shots.js';
import { BZ, V, REF, AS2, COACH, clamp, X as FX } from './director/const.js';
import { BEIRA, sel } from './scale.js';

const PI = Math.PI; let LIVE = null;
const still = (S) => { const { D } = S, B = D.ball; D.noChase = true; if (B.owner) { const o = B.owner; D.actors.hold?.(o.i, false); B.owner = null; B.put(clamp(o.x, -FX(14), FX(14)), clamp(o.z, -BZ + 1, BZ - 1)); } B.dead = true; for (const p of D.P) if (p.i <= AS2) { p.task = null; p.dt = 0; } };
const thaw = (S) => { const { D } = S; D.noChase = false; for (const p of D.P) { if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } p.lock = 0; } D.clearTasks(); D.ball.dead = false; };

/** X: { kind: 'dance' (gol da casa) | 'down' (gol sofrido) | 'trip' (tropeção) }. */
export function* mascot(S, X = {}) {
  const Q = LIVE, mk = Q?.mk; if (!mk?.m) return; const { D } = S, h = mk.place.home, x = h.x - Math.sign(h.x) * 1.5, z = -(BZ + sel(1.5, 0.75)), down = X.kind === 'down', trip = X.kind === 'trip', s = Math.sign(x) || 1; still(S); S.officials(-s * FX(9)); mk.drop(); mk.put(trip ? x + s * 1.6 : x, z, down ? 0.75 * -s : 0.1); Q.hide(0, false);
  if (trip) { mk.place.home = { ...h, x: x - s * 9 }; mk.play('tropeco'); } else mk.play(down ? 'tv-desaba' : 'tv-danca'); D.warm(0.12);
  S.cut(low(D, { x: trip ? x - s * 0.7 : x + (down ? 0.25 * s : 0), z }, trip || down ? 0.35 * -s : 0.2 * -s, { fix: true, d: 7.6, h: down ? 1.3 : 1.05, w: trip ? 2.5 : down ? 1.7 : 1.4, t: trip ? 1.6 : 1.55, y: down ? 0.95 : 1.2, lead: 0, clip: 0.35, move: { d: -0.16 } })); yield trip ? S.T(5.6, 3.4) : down ? S.T(3.7, 2.4) : S.T(3.3, 2); if (trip) mk.place.home = h;
}
mascot.end = thaw;

/** Parada para água: os dois times na beira, o treinador aproveita para falar, e o mascote derrete dentro da fantasia. */
export function* hydration(S) {
  const { D, M } = S, my = M.my, ref = D.P[REF], Q = LIVE; still(S); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'stop' });
  const ring = (t) => { const s = t ? 1 : -1, K = { x: s * BEIRA.tecnico.x, z: -BZ + 1.5 }, L = S.team(t, true), n = L.length, c = D.P[COACH + t]; L.forEach((p, i) => { const back = i % 3 === 2, a = PI + (i - (n - 1) / 2) * (3.9 / n), r = back ? 2.35 : 1.6; S.put(p, K.x + Math.sin(a) * r, K.z + Math.cos(a) * r * 0.82, a + PI, 'play'); S.hold(p, c); }); if (!c.out) { S.used.add(c.i); S.put(c, K.x + 0.95, K.z + 0.95, PI + 0.75, 'play'); c.lock = D.t + 20; } return { K, L, c, s }; };
  const A = ring(my), O = ring(1 - my); S.officials(0); S.put(ref, -0.4, -BZ + 2.6, 0, 'play'); S.act(ref, 'wipe-sweat', {}); const drink = (L, f = 2) => L.forEach((p, i) => { const k = i % f; if (k === 0) D.at(0.05 + i * 0.07, () => S.act(p, 'drink', {}, 12)); else if (k === 1) { D.stance(p, i % 4 === 1 ? 'sh-hands-knees' : 'cs-hips', { fade: 0.01 }); p.low = true; } }); drink(A.L); drink(O.L, 3); S.act(A.c, 'coach-eyes', {}, 12);
  if (Q?.mk.m) { const mk = Q.mk; mk.drop(); mk.put(A.K.x - A.s * 2.5, -(BZ + sel(0.9, 0.45)), 0.5 * A.s); Q.hide(0, false); mk.play('tv-triste'); } D.warm(0.3);
  S.cut(low(D, A.K, 0.22 * A.s, { fix: true, d: 9.5, h: 1.7, w: 3.1, t: 1.75, y: 0.95, lead: 0, clip: 0.3, skip: D.P, move: { d: -0.2 } })); yield S.T(2.8, 1.8); if (!S.full) return;
  S.act(A.c, 'rally', {}, 12); S.cut(low(D, A.c, PI + 0.75 - 0.5, { fix: true, d: 5.6, h: 1.25, w: 1.35, t: 1.35, y: 1.2, lead: 0, clip: 0.3, skip: D.P })); yield 1.9;
}
/** O jogo volta com lateral para quem estava com a bola, cada um no seu lugar. */
hydration.end = (S) => {
  const { D } = S, B = D.ball; thaw(S); for (const p of D.P) if (p.t < 2 && !p.out && !p.leaving) { const h = p.gk ? { x: -D.dir(p.t) * FX(14.6), z: 0 } : D.brain.home(p, {}); D.stance(p, p.gk ? 'keeper' : 'play'); if (h && Number.isFinite(h.x)) D.place(p, h.x, h.z, D.dir(p.t) * PI / 2); }
  if (!D.restart && !D.over) { const t = D.poss === 1 ? 1 : 0, z = (Math.sign(B.z) || 1) * (BZ + 0.25), x = clamp(B.x, -FX(9), FX(9)); D.setRestart('throw-in', t, x, z); B.put(x, z); B.dead = true; } void V;
};

const SAID = { dance: 'Faz a festa na beira do campo', down: 'Não aguentou o gol', trip: 'Tropeçou e disse que era ensaiado' };
/** Registra as cenas e as legendas delas nesta partida. Devolve como desfazer. */
export function installScenes(side) {
  LIVE = side; const m = side.m, own = m.caption; SCENES.mascot ||= mascot; SCENES.hydration ||= hydration;
  m.caption = (n, X = {}) => { if (n === 'mascot' && side.mk.m) return { title: side.mk.m.line, text: SAID[X.kind] || '' }; if (n === 'hydration') return { title: 'Parada para hidratação', text: `${m.state?.match?.minute || 0}' · Calorão` }; return own.call(m, n, X); };
  return () => { delete m.caption; if (LIVE === side) LIVE = null; };
}
