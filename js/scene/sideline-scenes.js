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
  const Q = LIVE, mk = Q?.mk; if (!mk?.m) return;
  const { D } = S, h = mk.place.home, s = Math.sign(h.x) || 1, down = X.kind === 'down', trip = X.kind === 'trip';
  // O tropeço corre na direção do posto. Largar um pouco além dele evita trocar o posto até mesmo ao pular a cena.
  const x = h.x + s * (trip ? 0.1 : -1.5), z = -(BZ + sel(1.5, 0.75));
  still(S); S.officials(-s * FX(9)); mk.drop(); mk.put(x, z, -s * (trip ? 0.55 : down ? 1.18 : 0.12)); Q.hide(0, false);
  mk.play(trip ? 'tropeco' : down ? 'tv-desaba' : 'tv-danca'); D.warm(0.12);

  // Acompanhar a pelúcia com folga à frente da corrida. O olhar desce com o tombo e sobe a tempo do “tá tudo bem”.
  const focus = { x, z, y: 1.32 }, start = D.t;
  const follow = () => {
    const a = mk.at(), t = D.t - start;
    const floor = trip ? clamp((t - 1.7) * 2, 0, 1) * clamp((4.55 - t) * 2, 0, 1) : clamp((t - 1.25) * 2, 0, 1);
    focus.x = a.x - s * (trip ? 0.48 * clamp((4.8 - t) / 0.9, 0, 1) : -0.14 * floor);
    focus.z = a.z; focus.y = 1.32 - 0.66 * floor;
    return focus;
  };
  const at = trip || down ? follow : { x, z, y: 1.57 };
  S.cut(low(D, at, -s * (trip ? 0.44 : down ? 0.15 : 0.32), {
    fix: true, d: 7.6, h: down ? 1.9 : trip ? 1.42 : 1.04, w: trip ? 1.96 : down ? 2.12 : 1.5, t: trip || down ? 1.72 : 1.82,
    lag: 9, lead: 0, clip: 0.35, sweep: trip ? { x: -s * 3.8 } : undefined,
    move: { d: -0.18, az: s * (trip ? -0.055 : 0.075), w: down ? -0.04 : 0 },
  }));
  yield trip ? S.T(5.6, 3.4) : down ? S.T(3.7, 2.4) : S.T(3.3, 2);
}
mascot.end = thaw;

/** Parada para água: os dois times na beira, o treinador aproveita para falar, e o mascote derrete dentro da fantasia. */
export function* hydration(S) {
  const { D, M } = S, my = M.my, ref = D.P[REF], Q = LIVE; still(S); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'stop' });
  const ring = (t) => {
    // Na proporção antiga as duas rodas se tocariam entre os treinadores. Abrir o corredor também para a arbitragem.
    const s = t ? 1 : -1, K = { x: s * Math.max(BEIRA.tecnico.x, 4.2), z: -BZ + sel(1.5, 2.1) }, L = S.team(t, true), c = D.P[COACH + t];
    if (!c.out) { S.used.add(c.i); S.put(c, K.x, K.z + 1.4, PI, 'play'); c.lock = D.t + 20; }
    L.forEach((p, i) => {
      const a = PI + (i - (L.length - 1) / 2) * (3.9 / L.length), r = i % 2 ? 2.52 : 1.86;
      const x = K.x + Math.sin(a) * r, z = K.z + Math.cos(a) * r * 0.78, to = c.out ? K : c;
      S.put(p, x, z, Math.atan2(to.x - x, to.z - z), 'play'); S.hold(p, to);
    });
    return { K, L, c, s };
  };
  const A = ring(my), O = ring(1 - my); S.officials(-A.s * FX(9)); S.put(ref, -0.4, -BZ + 2.6, 0, 'play'); S.act(ref, 'wipe-sweat', {}); const drink = (L, f = 2) => L.forEach((p, i) => { const k = i % f; if (k === 0) D.at(0.05 + i * 0.07, () => S.act(p, i === 4 ? 'spit-water' : 'drink', {}, 12)); else if (k === 1) { D.stance(p, i % 4 === 1 ? 'sh-hands-knees' : 'cs-hips', { fade: 0.01 }); p.low = true; } }); drink(A.L); drink(O.L, 3); S.act(A.c, 'coach-eyes', {}, 12);
  if (Q?.mk.m) { const mk = Q.mk; mk.drop(); mk.put(A.K.x - A.s * 2.5, -(BZ + sel(0.9, 0.45)), 1.25 * A.s); Q.hide(0, false); mk.play('tv-triste'); } D.warm(0.3);
  S.cut(low(D, A.K, 0.42 * A.s, { fix: true, d: 9.5, h: 3.15, w: 3.1, t: 1.9, y: 0.95, lead: 0, clip: 0.3, skip: D.P, move: { d: -0.2 } })); yield S.T(2.8, 1.8); if (!S.full || A.c.out) return;
  // Contracampo de dentro da roda, à frente das duas fileiras. A lente antiga só via as costas dos jogadores.
  S.act(A.c, 'rally', {}, 12); S.cut(low(D, A.c, PI + 0.2 * A.s, { fix: true, d: 2.32, h: 1.72, w: 1.08, t: 1.14, y: 1.13, lead: 0, clip: 0.45, skip: D.P, move: { d: -0.12, az: -0.08 * A.s } })); yield 1.9;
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
