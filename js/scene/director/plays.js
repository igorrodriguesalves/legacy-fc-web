// Jogadas narradas. Cada função é um roteiro (generator): cede segundos ou condições e o diretor continua quando elas se cumprem.
// Coordenadas de ataque: u cresce até 16 na linha do gol adversário; v é a lateral, espelhada por `s` para variar o lado.
import { BallSim } from './ballsim.js';
import { GX, BZ, GW, GH, SPOT, R, V, REF, AS1, AS2, clamp, hyp, dist } from './const.js';

const FOUL = new Set(['foul', 'yellow', 'red', 'injury']);
const side = (t) => (t ? 'away' : 'home');

export function* playFor(D, e) {
  const { ev, t } = e, d = D.dir(t), r = D.rand; if (ev.type === 'halftime' || ev.type === 'fulltime') return yield* whistleEnd(D, ev);
  if (ev.type === 'kickoff') return yield* kickoff(D, ev);
  if (!ev.side) return;
  const s = r() < 0.7 ? (D.ball.z >= 0 ? 1 : -1) : r() < 0.5 ? -1 : 1, C = { D, e, ev, t, d, s, r, gk: D.gk(1 - t), kind: ev.kind, B: D.ball };
  C.W = (u, v) => ({ x: d * u, z: C.s * v }); C.h = e.hero = e.hero && !e.hero.out && !e.hero.leaving ? e.hero : pickHero(C);
  if (!C.h) return; D.cam.kind = 'play';
  if (FOUL.has(ev.type)) return yield* (ev.type === 'injury' ? injury(C) : foul(C));
  const play = (ev.type === 'goal' ? GOAL : ev.type === 'save' ? SAVE : MISS)[ev.kind] || generic; yield* play(C);
  if (ev.type === 'goal') { yield* D.until(() => D.scored, 1); yield* celebrate(D, C.h, e); } else yield 0.95;
}

/** Protagonista quando o evento não traz um jogador seu: posição coerente com a jogada e sem repetir sempre o mesmo. */
function pickHero(C) {
  const { D, t, ev, kind } = C, w = FOUL.has(ev.type) ? { def: 3, mid: 2.4, att: 0.7 } : /header/.test(kind) ? { def: 1.2, mid: 1, att: 4 } : /long|free/.test(kind) ? { def: 0.4, mid: 4, att: 1.6 } : { def: 0.2, mid: 1.6, att: 4 }; let b = null, bs = -1;
  const foul = FOUL.has(ev.type); for (const p of D.sides[t]) { if (p.gk || p.out || p.leaving) continue; const s = w[p.slot.line] * (0.35 + D.rand()) * (p === D.last[t] ? 0.4 : 1) * (foul ? 3 / (3 + hyp(p.x - D.ball.x, p.z - D.ball.z)) : 1); if (s > bs) { bs = s; b = p; } } D.last[t] = b; return b;
}

// ---------- Construção ----------
/** O time t fica com a bola: mantém, intercepta, desarma ou cobra a bola parada. Devolve quem está com ela. */
function* acquire(D, t, max = 4.5) {
  const B = D.ball, e = D.t + max;
  while (D.t < e) {
    if (D.pending) yield () => !D.pending; const o = B.owner;
    if (D.restart) { const mine = D.restart.team === t; yield* D.takeRestart(mine ? { quick: true } : { quick: true, loseTo: t }); yield 0.03; continue; }
    if (o && o.t === t) return o;
    if (o) {
      o.task = null; const k = D.near(t, o.x, o.z), d = D.dir(o.t); if (!o.gk) D.task(o, clamp(o.x + d * 0.8, -13, 13), o.z, V.walk); else D.task(o, o.x, o.z, V.walk);
      D.task(k, o.x, o.z, V.sprint, { fn: (p, q) => { q.x = B.x; q.z = B.z; }, stop: 0.55 }); const got = yield* D.until(() => B.owner !== o || dist(k, o) < 1.1 || D.pending, 1.7); k.task = null;
      if (B.owner === o && !D.pending) { if (got) { D.tackle(k, o); o.task = null; yield () => !D.pending; yield* D.until(() => B.owner && B.owner !== o, 0.8); } else { const m = D.freeMate(o.t, o, 3, 9), c = m && D.cutter(t, m.x, m.z, false); o.task = null; if (c) { D.passTo(o, c.x, c.z, { to: c.k, va: c.va }); yield () => !D.pending; } } }
      continue;
    }
    // Em voo: espera chegar, com alguém do time já apertando.
    const to = B.fl?.to; if (to && to.t !== t) { const k = D.near(t, B.fl.x, B.fl.z); D.task(k, B.fl.x, B.fl.z, V.sprint, { stop: 1 }); } else if (!B.fl && !D.want2) D.want2 = D.near(t, B.x, B.z);
    yield* D.until(() => B.owner || D.restart, 1.8);
  }
  const k = B.owner?.t === t ? B.owner : D.near(t, B.x, B.z); return k;
}
const got = (D, p, to = 2.2) => D.until(() => D.ball.owner === p, to);
/** Conduz até o ponto. */
function* run(D, p, x, z, v = V.fast, tol = 0.7, to = 3) { D.task(p, x, z, v, { stop: 0.1 }); yield* D.until(() => hyp(p.x - x, p.z - z) < tol, to); }

/** Leva a bola até alguém do time perto do ponto (que não seja o protagonista, salvo se `who`). */
function* bring(C, F, who = null) {
  const { D, t, d, h, B } = C; let c = yield* acquire(D, t); const spent = D.t - C.e.t0, L = hyp(c.x - F.x, c.z - F.z);
  let p = who || (c !== h && !c.gk && L < 6 ? c : D.near(t, F.x, F.z, [h, c])) || c;
  if (p === c) { if (B.owner !== c) yield* got(D, c); yield* run(D, c, F.x, F.z, V.fast, 0.8, 2.4); return c; }
  D.task(p, F.x, F.z, V.sprint, { stop: 0.2 });
  if (L > 12 && spent < 2.4 && B.owner === c) { // passe intermediário
    const mx = (c.x + F.x) / 2, mz = (c.z + F.z) / 2 + (C.r() - 0.5) * 3, m = D.near(t, mx, mz, [h, p, c]); if (m && dist(m, c) > 2.5) { D.passTo(c, clamp(m.x + d * 1.4, -13, 13), clamp(m.z, -9, 9), { to: m }); yield () => !D.pending; yield* got(D, m); if (B.owner?.t === t) c = B.owner; }
  }
  if (B.owner !== c) { c = yield* acquire(D, t, 2); if (c === p) return yield* bring(C, F, who); }
  const T = (l) => (l > 11 ? 0.8 + l * 0.068 : 0.18 + BallSim.groundTime(l, 5.5)), lx = clamp(c.x + d * 3, -12, 11); if (!c.gk) D.task(c, lx, c.z + (F.z - c.z) * 0.15, V.jog * 1.2);
  yield* D.until(() => D.eta(p, F.x, F.z) < T(hyp(c.x - F.x, c.z - F.z)) + 0.1, 2.6); if (B.owner !== c) { c = B.owner?.t === t ? B.owner : yield* acquire(D, t, 1.5); if (c === p) { yield* run(D, p, F.x, F.z); return p; } }
  c.task = null; D.passTo(c, F.x, F.z, { to: p, va: 5.5 }); yield () => !D.pending; if (c !== h && c.slot.line !== 'def') D.task(c, clamp(F.x + d * 1, -12, 12), c.z, V.jog); if (!(yield* got(D, p, 3))) { D.want2 = p; yield* got(D, p, 1.2); } return p;
}
/** Protagonista se aproxima do ponto de espera; a defesa acompanha. */
function stage(C, u, v, speed = V.fast) { const { D, h } = C, P = C.W(u, v); D.task(h, P.x, P.z, D.eta(h, P.x, P.z) > 1.6 ? V.sprint : speed, { face: null, stop: 0.3 }); }
function shadow(C, off = 1.15, lag = 0) {
  const { D, h, t, d } = C, k = D.near(1 - t, h.x + d * 1.5, h.z, [C.gk, C.k2]); C.k = k; D.task(k, h.x, h.z, V.fast, { fn: (p, q) => { q.x = clamp(h.x + d * off, -15, 15); q.z = h.z * 0.88; q.speed = lag ? V.run : V.fast; q.face = dist(p, h) < 3 ? D.ball : null; }, stop: 0.2 }); return k;
}
const setGk = (C, x = 15.1, z = 0, v = V.run) => C.D.task(C.gk, C.d * x, z, v, { face: C.B, stop: 0.12 });
const boxCam = (C) => { C.D.cam.kind = 'box'; C.D.cam.x = C.d * 12.4; C.D.cam.z = 0; };

/** Passe para o protagonista chegando em movimento no ponto F. */
function* feed(C, p, F, o = {}) {
  const { D, h, B } = C, L = hyp(B.x - F.x, B.z - F.z), air = o.air ?? L > 11, T = D.contactOf[air ? 'long-pass' : 'pass'] + (air ? o.T ?? 0.5 + L * 0.068 : BallSim.groundTime(L, o.va ?? 6)); D.task(h, F.x, F.z, V.sprint, { stop: 0.1 });
  if (D.eta(h, F.x, F.z) > T) { if (p.speed < 1) D.task(p, p.x + C.d * 0.8, p.z, V.jog); yield* D.until(() => D.eta(h, F.x, F.z) < T, 2.6); } else yield* hold(C, F, T); p.task = null;
  D.passTo(p, F.x, F.z, { to: h, air, va: o.va ?? 6, T: o.T, curl: o.curl }); yield () => !D.pending; if (!(yield* got(D, h, 2.6))) { D.want2 = h; yield* got(D, h, 1); }
  if (B.owner !== h && !o.again) { const c = yield* acquire(D, C.t, 3); if (c !== h) yield* feed(C, c, F, { va: o.va, again: true }); else yield* run(D, h, F.x, F.z); }
}
/** Se o protagonista já está no ponto, ele recua um passo para atacar a bola em movimento. */
function* hold(C, F, T) { const { D, h } = C; if (D.eta(h, F.x, F.z) > T * 0.45) return; const b = { x: F.x - C.d * 2.2, z: F.z + (h.z > F.z ? 0.6 : -0.6) }; D.task(h, b.x, b.z, V.run); yield* D.until(() => hyp(h.x - b.x, h.z - b.z) < 0.6, 0.5); D.task(h, F.x, F.z, V.sprint, { stop: 0.1 }); }
/** Cruzamento ou passe para finalizar de primeira. fin(): solta a bola no toque. */
function* meet(C, p, F, o, fin) {
  const { D, h, B } = C, L = hyp(B.x - F.x, B.z - F.z), air = o.air !== false, act = o.act, T = o.T ?? (air ? 0.55 + L * 0.06 : L / 8), pc = D.contactOf[air ? 'long-pass' : 'pass']; let hitP = false;
  D.task(h, F.x, F.z, V.sprint, { stop: 0.1 }); if (D.eta(h, F.x, F.z) > pc + T) yield* D.until(() => D.eta(h, F.x, F.z) < pc + T, 2.4); else if (!o.still) yield* hold(C, F, pc + T); p.task = null;
  const tot = D.passTo(p, F.x, F.z, { to: h, air, y: o.y, T, fixed: true, curl: o.curl, va: o.va ?? 5, done: () => { if (!hitP) B.stuck = 0.3; } }), w = tot - D.contactOf[act]; yield Math.max(0.02, w);
  if (act === 'header' || act === 'volley') { const k = C.k; if (k && act === 'header' && dist(k, h) < 2.2 && k.lock < D.t) { D.act(k, 'jump', {}); k.lock = D.t + 0.6; } }
  h.task = null; D.kick(h, act, { toward: { x: C.d * GX, z: 0 }, head: act === 'header', power: o.power ?? 0.85 }, () => { hitP = true; B.stuck = 0; B.owner = null; B.fl = null; fin(); }); yield () => !D.pending;
}

// ---------- Finalização ----------
/** Solta o chute agora (no toque): alvo em altura e lateral de mundo; devolve o tempo de voo. */
function loose(C, o) {
  const { D, B, d } = C, x = o.x ?? d * (GX + 0.35), L = hyp(x - B.x, o.z - B.z), T = o.T ?? L / (o.v ?? 19); B.fly(x, o.y, o.z, T, { curl: o.curl, done: o.done }); B.last = C.t; D.setPiece = 0; D.shot = { t: D.t, T }; C.arr = D.t + T; boxCam(C); if (o.gk) keeperMove(C, T, o); return T;
}
/** Chute com a bola no pé: gesto, contato e voo. */
function* strike(C, o) {
  const { D, h, d } = C, act = o.act || 'shot'; if (D.ball.owner !== h) { D.want2 = h; yield* got(D, h, 0.8); if (D.ball.owner !== h) { D.give(h); } } h.task = null; D.shotFrom = D.t; D.kick(h, act, { toward: { x: d * GX, z: o.z }, power: o.power ?? 0.9 }, () => loose(C, o)); yield () => !D.pending; yield* D.until(() => D.t >= C.arr, 2);
}
/** Goleiro no lance: 'save' chega na bola; 'beat' pula mas não alcança; 'wrong' vai para o outro lado; 'stay' só olha. */
function keeperMove(C, T, o) {
  const { D, gk } = C, m = o.gk, c = 0.38, go = (z, y, w) => { const k = clamp(w + c, 0.17, 0.5); D.at(Math.max(0, w), () => { if (gk.out) return; gk.task = null; D.act(gk, 'dive', { toward: { x: gk.x, z }, height: clamp(y / GH, 0, 1), contact: w < 0 ? k : c }); gk.lock = D.t + 1.9; }); };
  if (m === 'save') go(o.z, o.y, T - c); else if (m === 'beat') go(clamp(o.z * 0.62 + gk.z * 0.38, -1.7, 1.7), o.y * 0.8, T - c + 0.05); else if (m === 'wrong') go(-Math.sign(o.z || 1) * 1.3, 0.4, T - c - 0.05); else D.at(0.1, () => D.actors.lookAt(gk.i, D.ball.x, D.ball.z));
}
const corner = (C, far = true) => { const { h, r } = C, sg = Math.sign(h.z || C.s); return (far ? -sg : sg) * (1.65 + r() * 0.4); };
/** O goleiro toca na bola: desvia, encaixa ou larga. */
function touch(C, kind = 'save') { const { D, B, t } = C; B.last = 1 - t; D.emit('save', { x: D.sx() }); D.emit('near', { side: side(t), kind }); D.onCrowd?.('save', { side: side(t) }); }
function rebound(C, x, z, T = 0.7, y = R) { C.B.fly(x, y, z, T, {}); C.D.want2 = C.D.near(1 - C.t, x, z); }
function missed(C, kind = 'miss') { const { D, t, h } = C; D.emit('near', { side: side(t), kind }); D.onCrowd?.('miss', { side: side(t) }); if (!h.out) D.at(0.25, () => { if (h.lock < D.t + 0.5) { D.act(h, 'lament', {}); h.lock = D.t + 1; } }); }
function* savedShot(C, o, after) { const { gk, d } = C, sd = o.side ?? (C.r() < 0.5 ? -1 : 1), z = clamp(gk.z + sd * (o.reach ?? 1.3), -2.2, 2.2); yield* strike(C, { ...o, x: gk.x - d * 0.25, z, gk: 'save', done: () => { touch(C); after(z); } }); }

/** Chance dentro da área: três construções possíveis. */
function* boxChance(C, F, deep) {
  const { D, r } = C, v = deep || Math.floor(r() * 3); shadow(C);
  if (v === 0) { stage(C, F.u - 4.5, F.v * 0.6); const p = yield* bring(C, C.W(5.5, -3.5)); setGk(C); yield* feed(C, p, C.W(F.u, F.v)); }            // enfiada entre os zagueiros
  else if (v === 1) { stage(C, F.u - 3.5, F.v - 2.5); const p = yield* bring(C, C.W(11.5, 7)); setGk(C, 15.2, C.s * 1.1); yield* feed(C, p, C.W(F.u, F.v)); } // da ponta para trás
  else { stage(C, F.u - 5.5, F.v + 1.8); yield* tabela(C, F); }
  boxCam(C);
}
/** Tabela: o protagonista toca, passa e recebe na frente. */
function* tabela(C, F) { const { D, h } = C, a = C.W(F.u - 5.5, F.v + 1.8); yield* bring(C, a, h); const m = D.near(C.t, C.d * (F.u - 2), C.s * -1, [h]), b = C.W(F.u - 2.6, F.v - 2.6); D.task(m, b.x, b.z, V.sprint); yield* D.until(() => D.eta(m, b.x, b.z) < 0.8, 1.2); h.task = null; D.passTo(h, b.x, b.z, { to: m }); yield () => !D.pending; const f = C.W(F.u, F.v); D.task(h, f.x, f.z, V.sprint); yield* got(D, m, 2); setGk(C); yield* feed(C, m, f); }
const atGoal = (C, u, v) => { const P = C.W(u, v); C.D.task(C.h, P.x, P.z, V.fast); };

const GOAL = {
  *'area-finish'(C) { yield* boxChance(C, { u: 12.4, v: 2 }); atGoal(C, 13.6, 1.8); yield 0.22; yield* strike(C, { y: 0.3 + C.r() * 0.6, z: corner(C), v: 19, gk: 'beat' }); },
  *header(C) { const F = { x: C.d * 13.2, z: C.s * (-0.5 + C.r()) }; yield* cross(C, F, 2.0, 'header', () => loose(C, { y: 0.35 + C.r() * 1, z: (C.r() < 0.6 ? -1 : 1) * C.s * 1.8, v: 14, gk: 'beat' })); yield* D_arr(C); },
  *'long-shot'(C) { yield* longChance(C); yield* strike(C, { y: 1.72, z: corner(C, C.r() < 0.6), v: 19, curl: (C.r() < 0.5 ? -1 : 1) * 0.45, power: 1, gk: 'beat' }); },
  *rebound(C) {
    const { D, B, d, h } = C, a = C.W(8.2, 3), hot = D.near(C.t, a.x, a.z, [h]); stage(C, 10.6, -1.8); shadow(C, 0.9, 1); yield* bring(C, a, hot); setGk(C, 15.1, C.s * 0.7); D.task(hot, a.x + d * 1.2, a.z, V.fast); yield 0.3; const F = C.W(13.7, -1.5); let spill = false; hot.task = null; C.h = hot;
    if (C.r() < 0.35) yield* strike(C, { y: 1.2, z: C.s * GW, x: d * (GX - 0.15), v: 19, gk: 'beat', done: () => { D.emit('post', { x: D.sx() }); B.fly(F.x, R, F.z, 0.42, { done: () => { spill = true; B.vx *= 0.2; B.vz *= 0.2; } }); } }); else yield* savedShot(C, { y: 0.5, side: C.s, reach: 1, v: 18 }, () => { B.fly(F.x, R, F.z, 0.42, { done: () => { spill = true; B.vx *= 0.2; B.vz *= 0.2; } }); }); C.h = h;
    D.noChase = true; D.task(h, F.x, F.z, V.sprint, { stop: 0.35 }); yield* D.until(() => spill && hyp(h.x - B.x, h.z - B.z) < 0.9, 1.6); D.noChase = false; D.give(h); yield* strike(C, { y: 0.35, z: -C.s * 1.7, v: 15, power: 0.6, act: 'shot', gk: 'stay' });
  },
  *'round-keeper'(C) {
    const { D, gk, s } = C; stage(C, 6, 0.4); shadow(C, -1.3, 1); const p = yield* bring(C, C.W(3.6, -4)); setGk(C, 14.9, 0); yield* feed(C, p, C.W(10.6, 0.8), { va: 6.5 }); boxCam(C); const c = C.W(13.2, 0.7); D.task(gk, c.x, c.z, V.fast, { face: C.B }); yield* run(D, C.h, C.d * 12.1, s * 0.9, V.fast, 0.6, 1); gk.task = null; D.act(gk, 'dive', { toward: { x: gk.x, z: gk.z - s }, height: 0.05 }); gk.lock = D.t + 1.4; yield* run(D, C.h, C.d * 12.9, s * 2.5, V.fast, 0.6, 0.9); yield* run(D, C.h, C.d * 14.1, s * 2.3, V.fast, 0.6, 0.8); yield* strike(C, { y: 0.25, z: -s * 0.4, v: 12, act: 'pass', power: 0.45, gk: 'none' });
  },
  *counter(C) {
    const { D, d, h } = C, wide = 3; stage(C, 0.5, wide, V.sprint); const p = yield* bring(C, C.W(-4.5, -1.5)); const k = shadow(C, -1.2, 1); C.k2 = k; for (const m of [D.near(C.t, d * -1, -C.s * 6, [h, p])]) D.task(m, d * 11.5, -C.s * 3.5, V.sprint * 0.93); yield* feed(C, p, C.W(6.5, wide), { air: true, T: 1.15 }); setGk(C, 14.6, C.s * 0.6); yield* run(D, h, d * 11.4, C.s * 2.4, V.sprint, 0.7, 1.6); yield* strike(C, { y: 0.35 + C.r() * 0.7, z: corner(C), v: 20, gk: 'beat' });
  },
  *'cross-volley'(C) { const F = { x: C.d * 12.6, z: C.s * (-1 + C.r()) }; yield* cross(C, F, 0.85, 'volley', () => loose(C, { y: 0.9 + C.r() * 0.7, z: C.s * (C.r() < 0.5 ? 1.8 : -1.8), v: 20, gk: 'beat' })); yield* D_arr(C); },
  *'free-kick'(C) { yield* freeKick(C, { y: 1.55, z: C.s * 1.95, gk: 'beat' }); },
  *penalty(C) { const mid = /meio/.test(C.ev.text || ''), z = mid ? 0.3 : (C.r() < 0.5 ? -1 : 1) * 1.85; yield* penalty(C, { y: mid ? 1 : 0.35 + C.r() * 0.6, z, v: mid ? 21 : 17, gk: 'wrong' }); },
};
const D_arr = (C) => C.D.until(() => C.D.t >= (C.arr || 0), 2);

const SAVE = {
  *'power-shot'(C) {
    const { D, B, d } = C, two = /dois tempos/.test(C.ev.text || ''); yield* longChance(C); if (!two) { yield* savedShot(C, { y: 0.7 + C.r() * 0.8, side: C.r() < 0.5 ? -1 : 1, v: 21, power: 1 }, (z) => rebound(C, d * 13.4, Math.sign(z) * 5.5, 0.75)); return; }
    setGk(C, 15.1, 0); yield* savedShot(C, { y: 1.05, reach: 0.35, v: 21, power: 1 }, (z) => { D.noChase = true; B.fly(C.gk.x - d * 1.2, R, z * 0.8, 0.45, {}); }); yield 0.55; D.task(C.gk, B.x, B.z, V.fast, { stop: 0.4 }); C.gk.lock = 0; yield* D.until(() => dist(C.gk, B) < 0.8, 1.2); yield* catchIt(C);
  },
  *header(C) { const { d } = C, F = { x: d * 13, z: C.s * 0.2 }; setGk(C, 15.2, 0); yield* cross(C, F, 2.0, 'header', () => { const z = -C.s * 1.45; loose(C, { x: C.gk.x - d * 0.2, y: 0.4, z, v: 13, gk: 'save', done: () => { touch(C); rebound(C, d * 14, z * 3.4, 0.7); } }); }); yield* D_arr(C); },
  *'one-on-one'(C) { const { D, B, gk, d, s } = C; stage(C, 5.5, 1); shadow(C, -1.3, 1); const p = yield* bring(C, C.W(3.4, -4)); setGk(C, 14.8, 0); yield* feed(C, p, C.W(10.4, 1.2), { va: 6.5 }); boxCam(C); D.task(gk, d * 13.6, s * 0.7, V.sprint, { face: B }); yield* run(D, C.h, d * 11.6, s * 1.1, V.fast, 0.6, 0.8); yield* strike(C, { x: d * 13.35, z: s * 0.75 + (C.r() - 0.5) * 0.5, y: 0.55, v: 17, gk: 'save', done: () => { touch(C); rebound(C, d * 10.5, s * (C.r() < 0.5 ? 6 : -5), 0.85); } }); },
  *'placed-corner'(C) { const { D, d } = C; yield* longChance(C, 10.4, 3.4); const sg = -Math.sign(C.h.z || 1); setGk(C, 15.3, -sg * -0.5); yield 0.05; yield* strike(C, { x: C.gk.x + 0, y: 1.75, z: clamp(C.gk.z + sg * 1.35, -2, 2), v: 14, curl: 0.5 * C.s * d, power: 0.7, gk: 'save', done: () => { touch(C); C.B.fly(d * (GX + 1.7), 1.2, sg * 4.2, 0.9, {}); } }); },
  *lob(C) { const { D, d, gk } = C; stage(C, 5.5, 1.5); shadow(C, -1.2, 1); setGk(C, 12.8, 0); const p = yield* bring(C, C.W(2.5, -3)); setGk(C, 12.9, 0); yield* feed(C, p, C.W(8.8, 1.2)); D.task(gk, d * 13, 0, V.jog, { face: C.B }); yield 0.1; D.at(D.contactOf.chip, () => D.task(gk, d * 15.2, C.s * 0.2, V.sprint, { face: null, stop: 0.1 })); yield* strike(C, { act: 'chip', x: d * 15.2, y: 1.75, z: C.s * 0.35, T: 1.05, power: 0.45, done: () => { touch(C); D.act(gk, 'parry', {}); gk.lock = D.t + 0.5; const z = C.s * 4.5; C.B.fly(d * (GX + 1.7), 1, z, 0.95, {}); } }); },
  *penalty(C) { const { d } = C, z = (C.r() < 0.5 ? -1 : 1) * 1.5; yield* penalty(C, { x: d * 15.55, y: 0.6 + C.r() * 0.5, z, v: 16, gk: 'save', done: () => { touch(C); rebound(C, d * 13.6, Math.sign(z) * 5.6, 0.7); } }); },
};
function* catchIt(C) { const { D, gk } = C; D.act(gk, 'catch', {}); gk.task = null; yield 0.2; D.noChase = false; D.give(gk, 'hand'); D.setRestart('keeper', gk.t, gk.x, gk.z); }

const MISS = {
  *'mishit-wide'(C) { yield* boxChance(C, { u: 11.8, v: 2.6 }, C.r() < 0.5 ? 2 : 1); const z = -C.s * (4 + C.r() * 1.4); yield* strike(C, { x: C.d * (GX + 0.3), y: R + 0.1, z, v: 11, power: 0.45, curl: 0.6 * C.s * C.d, gk: 'stay' }); missed(C); },
  *'long-shot-wide'(C) { yield* longChance(C); const z = corner(C) > 0 ? 3.15 : -3.15; yield* strike(C, { x: C.d * (GX + 0.3), y: 0.7 + C.r() * 0.8, z, v: 20, power: 1, curl: 0.35, gk: 'beat' }); missed(C); },
  *post(C) { const { D, d, s } = C, bar = C.r() < 0.35; if (C.r() < 0.5) yield* longChance(C, 9, 2.6); else yield* boxChance(C, { u: 11.8, v: 2.2 }); const z = bar ? -s * 0.9 : -s * GW; yield* strike(C, { x: d * (GX - 0.12), y: bar ? GH + 0.05 : 0.9, z, v: 20, gk: 'beat', done: () => { D.emit('post', { x: D.sx() }); C.B.last = C.t; rebound(C, d * (bar ? 12.4 : 11.6), z * (bar ? 1.6 : 2.1), 0.75); } }); missed(C, 'post'); },
  *'header-over'(C) { const F = { x: C.d * 12.8, z: C.s * 0.3 }; yield* cross(C, F, 2.05, 'header', () => loose(C, { x: C.d * (GX + 0.3), y: 3.1, z: -C.s * 1, v: 12, gk: 'stay' })); yield* D_arr(C); missed(C); },
  *blocked(C) { const { D, d, s } = C; yield* boxChance(C, { u: 11.4, v: 1.6 }, 2); const h = C.h, k = C.k || D.near(1 - C.t, h.x, h.z), P = { x: h.x + d * 1.8, z: h.z * 0.85 }; D.task(k, P.x, P.z, V.sprint, { stop: 0.1 }); yield* D.until(() => hyp(k.x - P.x, k.z - P.z) < 0.6, 0.7); yield 0.1; D.at(0.05, () => { D.act(k, 'slide', { toward: { x: h.x, z: h.z } }); k.lock = D.t + 1; }); yield* strike(C, { x: k.x - d * 0.35, y: 0.35, z: k.z, v: 16, gk: 'stay', done: () => { D.emit('tackle', { x: D.sx() }); C.B.last = 1 - C.t; rebound(C, d * (9 + C.r() * 2), s * (C.r() < 0.5 ? 8 : -5), 0.9); } }); missed(C); },
  *'side-net'(C) { const { D, d, s } = C; stage(C, 9, 3.5); shadow(C, -1.1, 1); const p = yield* bring(C, C.W(6, 0)); setGk(C, 15.3, s * 1.6); yield* feed(C, p, C.W(12.6, 5)); boxCam(C); yield* run(D, C.h, d * 13.6, s * 4.6, V.fast, 0.6, 0.7); yield* strike(C, { x: d * (GX + 0.65), y: 0.7, z: s * (GW + R), v: 17, gk: 'stay', done: () => { D.onNet?.(8, d, s * GW, true); D.emit('net', { x: D.sx(), power: 0.4 }); C.B.vz *= -0.2; C.B.vx *= 0.25; } }); missed(C); },
  *over(C) { if (C.r() < 0.5) yield* longChance(C, 9.6, 1.4); else yield* boxChance(C, { u: 11.6, v: 1.8 }, 2); yield* strike(C, { x: C.d * (GX + 0.3), y: 3.3 + C.r() * 0.6, z: corner(C) * 0.7, v: 18, power: 1, gk: 'stay' }); missed(C); },
  *'penalty-over'(C) { yield* penalty(C, { x: C.d * (GX + 0.3), y: 3.1, z: C.s * 0.9, v: 12, gk: 'wrong' }); missed(C); },
  *'penalty-post'(C) { const { D, d } = C, z = (C.r() < 0.5 ? -1 : 1) * GW; yield* penalty(C, { x: d * (GX - 0.12), y: 0.8, z, v: 19, gk: 'wrong', done: () => { D.emit('post', { x: D.sx() }); rebound(C, d * 11.8, z * 2.2, 0.7); } }); missed(C, 'post'); },
};
/** Tipo desconhecido: chance na área com o desfecho do evento. */
function* generic(C) {
  const { ev, d } = C; if (ev.type === 'goal') return yield* GOAL['area-finish'](C); if (ev.type === 'save') { yield* boxChance(C, { u: 11.8, v: 2 }); return yield* savedShot(C, { y: 0.8, v: 19 }, (z) => rebound(C, d * 13.4, Math.sign(z) * 5.5, 0.75)); } return yield* MISS['mishit-wide'](C);
}

/** Arma o chute de média distância. */
function* longChance(C, u = 7.6, v = 1.6) {
  const { D, d, r } = C, wide = r() < 0.5; stage(C, u - 2.6, v + 1); shadow(C, 2.4); const p = yield* bring(C, wide ? C.W(8, 7.2) : C.W(3.6, -3.4)); setGk(C, 15, C.s * v * 0.25); const F = C.W(u - 0.6, v); yield* feed(C, p, F); D.cam.kind = 'play'; const q = C.k; if (q) D.task(q, d * (u + 3), F.z * 0.9 + 1.4 * C.s, V.run, { face: C.B }); yield* run(D, C.h, d * (u + 0.7), F.z * 0.9, V.run, 0.5, 0.7);
}
/** Cruzamento da ponta ou escanteio para o protagonista finalizar de primeira. */
function* cross(C, F, y, act, fin) {
  const { D, d } = C, K = D.restart; if (K?.type === 'corner' && K.team === C.t) { C.s = Math.sign(K.z); setGk(C, 15.3, -C.s * 0.3); const taker = yield* D.cornerSetup(true, C.h); shadow(C, 0.9); boxCam(C); return yield* meet(C, taker, F, { y, act, T: 1.05, curl: -C.s * d * 0.6 }, fin); }
  stage(C, 9.8, F.z * C.s - 2); shadow(C, 1); const b = D.near(C.t, d * 11, -C.s * 3, [C.h]); D.task(b, d * 11.6, -C.s * 3.4, V.run); const p = yield* bring(C, C.W(9.5, 8)); setGk(C, 15.2, C.s * 0.8); D.task(C.h, d * 10, F.z - C.s * 1.6, V.run); yield* run(D, p, d * 12.7, C.s * 8.2, V.fast, 0.7, 1.4); boxCam(C); setGk(C, 15.2, 0); yield* meet(C, p, F, { y, act, curl: -C.s * d * 0.5 }, fin);
}
/** Defesa e ataque fora da área, com sobra para quem entrou nela. */
function clearBox(C, P, keep) { const { D, d } = C; D.setPiece = d; for (const L of D.sides) L.forEach((p, i) => { if (p.gk || p.out || p.leaving || keep.includes(p)) return; const u = Math.max(p.x * d, p.task ? p.task.x * d : -99); if (p.task) p.task = null; if (u > 6.5) D.task(p, d * Math.min(u, 10.1 - (i % 3) * 0.5), Math.sign(p.z || 1) * clamp(Math.abs(p.z), 1.8, 8), V.run, { face: P }); }); }
function* award(C, x, z, victim, foulBy) { // falta marcada: tombo, apito, juiz chega
  const { D, B } = C, ref = D.P[REF]; victim.lock = D.t + D.act(victim, 'fall').duration; victim.task = null; B.owner = null; B.roll(clamp(x, -15, 15), clamp(z, -9.8, 9.8), 0.6); D.noChase = true; D.emit('tackle', { x: D.sx() }); D.task(ref, x - 1.8, z + (z > 0 ? -1.8 : 1.8), V.sprint, { face: { x, z } }); yield 0.28; D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); D.emit('foul', { side: side(foulBy.t) }); D.onCrowd?.('foul', { side: side(foulBy.t) });
}
function* freeKick(C, shot) {
  const { D, d, s, h, B } = C, X = d * 8.4, Z = s * 2.8; stage(C, 6.4, 3.4); const v0 = yield* bring(C, C.W(7.6, 2.9)), k = D.near(1 - C.t, v0.x, v0.z); D.task(k, v0.x, v0.z, V.sprint, { fn: (p, q) => { q.x = v0.x + d * 0.7; q.z = v0.z; } }); D.task(v0, X, Z, V.jog); yield* D.until(() => dist(k, v0) < 1.15, 1); D.act(k, 'tackle', { toward: v0 }); k.lock = D.t + 0.6; yield* award(C, X, Z, v0, k);
  D.cam.kind = 'set'; D.cam.x = d * 12; D.cam.z = Z * 0.5; const gx = d * GX - X, gz = s * 1 - Z, l = hyp(gx, gz), W = []; for (let i = 0; i < 4; i++) { const w = D.near(1 - C.t, X + d * 3, Z, W.concat(C.gk)); if (!w) break; W.push(w); const q = (i - 1.5) * 0.72; D.task(w, X + gx / l * 3 - gz / l * q, Z + gz / l * 3 + gx / l * q, V.sprint, { face: { x: X, z: Z } }); } clearBox(C, { x: X, z: Z }, [h, ...W]); setGk(C, 15.4, -s * 0.7); D.returnBall(X, Z); D.task(h, X - d * 1.9, Z + s * 0.7, V.fast, { face: { x: d * GX, z: 0 } });
  yield* D.until(() => W.every((w) => hyp(w.x - w.task?.x, w.z - w.task?.z) < 0.6) && hyp(h.x - X, h.z - Z) < 2.4, 2.4); W.forEach((w) => D.stance(w, 'wall')); D.act(D.P[REF], 'whistle'); D.emit('whistle', { kind: 'start' }); yield 0.3; D.task(h, X - d * 0.45, Z, V.run); yield* D.until(() => hyp(h.x - X, h.z - Z) < 0.75, 0.9); D.give(h); D.noChase = false; D.at(D.contactOf.shot + 0.1, () => W.forEach((w) => { D.act(w, 'jump'); w.lock = D.t + 0.7; })); yield* strike(C, { T: 1.02, curl: -s * d * 0.5, power: 0.75, ...shot }); W.forEach((w) => D.stance(w, 'play'));
}
function* penalty(C, shot) {
  const { D, d, s, h, B, gk } = C, X = d * SPOT; stage(C, 9, -1); const v0 = yield* bring(C, C.W(11.2, 3.4)), k = D.near(1 - C.t, v0.x, v0.z); D.task(k, v0.x, v0.z, V.sprint, { fn: (p, q) => { q.x = v0.x + d * 0.7; q.z = v0.z; } }); D.task(v0, d * 13, s * 3, V.jog); yield* D.until(() => dist(k, v0) < 1.15, 1); D.act(k, 'slide', { toward: v0 }); k.lock = D.t + 1; yield* award(C, v0.x + d * 0.6, v0.z, v0, k); D.cam.kind = 'set'; D.cam.x = d * 12.6; D.cam.z = 0;
  const ref = D.P[REF]; D.task(ref, d * 12.6, -s * 4.4, V.fast, { face: { x: d * GX, z: 0 } }); D.returnBall(X, 0); clearBox(C, { x: X, z: 0 }, [h]); D.task(gk, d * 15.75, 0, V.run, { face: { x: X, z: 0 } }); D.task(h, X - d * 2.6, 0.7, V.run, { face: { x: d * GX, z: 0 } }); yield 0.7; clearBox(C, { x: X, z: 0 }, [h]);
  yield* D.until(() => !B.fl && hyp(h.x - X + d * 2.6, h.z - 0.7) < 0.7 && D.P.every((p) => p.t > 1 || p.out || p.gk || p === h || p.x * d < 11.3 || Math.abs(p.z) > 6), 2); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'start' }); yield 0.3; D.task(h, X - d * 0.45, 0.1, V.fast); yield* D.until(() => hyp(h.x - X, h.z) < 0.75, 1.2); D.give(h); D.noChase = false; gk.task = null; yield* strike(C, { v: 17, ...shot });
}

// ---------- Faltas, cartões, lesão ----------
function* foul(C) {
  const { D, t, d, h, ev, kind, B, r } = C, ref = D.P[REF], v = 1 - t, dv = -d, dissent = kind === 'dissent', o = dissent ? D.near(t, B.x, B.z, [h]) || h : h; let c = yield* acquire(D, v, 4);
  // A vítima conduz para longe da área defendida por quem faz a falta; o infrator chega.
  const far = hyp(o.x - c.x, o.z - c.z); if (c.gk || far > 11) { const m = D.near(v, o.x, o.z, [c]) || c; if (m !== c) { D.passTo(c, clamp(m.x, -9, 9), clamp(m.z, -8.5, 8.5), { to: m }); yield () => !D.pending; D.task(o, clamp(m.x, -9, 9), clamp(m.z, -8, 8), V.sprint, { stop: 1.5 }); yield* got(D, m, 2.4); c = m; } } if (B.owner !== c && B.owner?.t === v) c = B.owner;
  const quickRun = kind === 'tactical', behind = kind === 'late' || kind === 'shirt-pull' || kind === 'tactical' ? -1 : 1, tx = clamp(c.x + dv * (quickRun ? 4.5 : 1.8), -9.2, 9.2), tz = clamp(c.z + (o.z - c.z) * 0.25, -8.5, 8.5); D.task(c, tx, tz, quickRun ? V.run : V.jog); D.task(o, c.x, c.z, V.sprint, { fn: (p, q) => { q.x = c.x + (behind < 0 ? -dv * 0.8 : dv * 0.9); q.z = c.z + (behind < 0 ? 0.25 : 0); q.stop = 0.1; } });
  yield* D.until(() => dist(o, c) < (kind === 'slide' || kind === 'studs-up' ? 1.7 : 1.15), 2.6); const slide = kind === 'slide' || kind === 'studs-up' || (kind === 'hard-foul' && r() < 0.5), pull = kind === 'shirt-pull'; if (pull) { D.act(o, 'tackle', { toward: c, power: 0.2 }); } else D.act(o, slide ? 'slide' : 'tackle', { toward: { x: c.x + c.vx * 0.2, z: c.z + c.vz * 0.2 }, power: 0.9 }); o.lock = D.t + (slide ? 1.5 : 0.5); o.task = null; yield slide ? 0.25 : 0.18;
  const X = clamp(c.x, -10.5, 10.5), Z = clamp(c.z, -9, 9); yield* award(C, X + dv * 0.9, Z + 0.4, c, o); D.cam.kind = 'card'; D.cam.x = X; D.cam.z = Z; D.setRestart('free-kick', v, X, Z); ev.type === 'foul' || gather(C, X, Z, [h, c, o]); D.actors.lookAt(o.i, ref.x, ref.z);
  if (ev.type === 'foul') { D.at(0.35, () => { if (o.lock < D.t + 0.3) { D.act(o, 'protest'); o.lock = D.t + 0.9; } }); yield 1.25; return; }
  if (dissent) { D.task(h, X, Z, V.fast, { fn: (p, q) => { q.x = ref.x + 1.2; q.z = ref.z; q.face = ref; }, stop: 0.4 }); yield* D.until(() => dist(h, ref) < 1.8, 2.2); D.act(h, 'protest'); h.lock = D.t + 1; yield 0.8; } else { }
  D.task(ref, h.x, h.z, V.run, { fn: (p, q) => { q.x = h.x - d * 1.4; q.z = h.z + 0.6; q.face = h; }, stop: 0.2 }); yield* D.until(() => dist(ref, h) < 2, 1.8); ref.task = null; const show = (color) => { const a = D.act(ref, 'card', { color, toward: { x: h.x, z: h.z } }); ref.lock = D.t + a.duration; D.at(a.contact, () => { D.emit('card', { side: side(t), color }); D.onCrowd?.('card', { side: side(t), color }); }); return a; };
  if (ev.type === 'red' && kind === 'second-yellow') { const a = show('yellow'); yield a.contact + 0.55; }
  const a = show(ev.type === 'red' ? 'red' : 'yellow'); yield a.contact + 0.35; if (ev.type === 'red') { D.act(h, 'lament'); h.lock = D.t + 0.5; yield 0.5; h.lock = 0; C.e.settled = true; D.sendOff(h); D.cam.p = h; yield 1.1; } else { if (r() < 0.6) { D.act(h, 'protest'); h.lock = D.t + 0.7; } yield 0.7; }
}
function gather(C, x, z, skip, n = 4) { const { D } = C, L = D.P.filter((p) => p.t < 2 && !p.gk && !p.out && !p.leaving && !skip.includes(p)).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)).slice(0, n); L.forEach((p, i) => { const a = i / n * 5.2 + 0.7; D.task(p, x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.2, V.jog, { face: { x, z } }); }); }
function* injury(C) {
  const { D, t, d, h, kind, B } = C, ref = D.P[REF], clash = kind === 'clash' && !h.gk; let foe = null;
  if (h.gk) yield 0.3; else if (kind === 'muscle') { const c = yield* acquire(D, t, 3); if (c !== h && !c.gk) { D.task(h, clamp(h.x + d * 5, -11, 11), h.z, V.sprint); yield 0.9; } else { D.task(h, clamp(h.x + d * 4, -11, 11), h.z, V.sprint); yield 0.9; } }
  else { const F = { x: clamp(h.x + d * 1.5, -10, 10), z: clamp(h.z, -8, 8) }; yield* bring(C, F, h); if (clash) { foe = D.near(1 - t, h.x, h.z); D.task(foe, h.x, h.z, V.sprint, { fn: (p, q) => { q.x = h.x + d * 0.8; q.z = h.z; } }); D.task(h, h.x + d * 2, h.z, V.run); yield* D.until(() => dist(foe, h) < 1.2, 1.8); D.act(foe, 'tackle', { toward: h }); foe.lock = D.t + 0.6; D.emit('tackle', { x: D.sx() }); yield 0.15; } else { D.task(h, h.x + d * 1.5, h.z + 2 * (h.z > 0 ? -1 : 1), V.run); yield 0.5; } } D.stance(h, 'down');
  h.task = null; if (B.owner === h) { B.owner = null; B.roll(clamp(B.x + d * 1.5, -15, 15), clamp(B.z + 0.8, -9.8, 9.8), 0.6); } D.noChase = true; const a = D.act(h, 'fall'); h.lock = D.t + 60; yield Math.min(1.1, a.duration * 0.8); const X = clamp(h.x, -10.5, 10.5), Z = clamp(h.z, -9, 9);
  D.task(ref, h.x - 1.3, h.z + (h.z > 0 ? -1.3 : 1.3), V.sprint, { face: h }); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); D.cam.kind = 'card'; D.cam.x = h.x; D.cam.z = h.z; if (B.owner) { B.owner = null; B.roll(B.x + 0.4, B.z, 0.3); } D.setRestart('free-kick', t, X, Z); gather(C, h.x, h.z, [h], 5); D.onCrowd?.('foul', { side: side(1 - t) }); yield 1.9;
  D.stance(h, 'play'); D.act(h, 'get-up'); yield 1.05; h.lock = 0; C.e.settled = true; D.sendOff(h, V.limp); D.cam.p = h; if (t === D.foeSide) D.at(2.2, () => D.onFoeSub?.(h)); yield 1;
}

// ---------- Comemoração, entrada, apitos ----------
export function* celebrate(D, h, e) {
  const t = h.t, d = D.dir(t), r = D.rand; D.emit('goal', { side: side(t), x: D.sx() }); D.onCrowd?.('goal', { side: side(t), x: d }); D.scene = 'goal'; D.goalAt = D.t; D.noChase = true; const f = D.crowdSpot(t), K = f ? { x: clamp(f.x, -13.5, 13.5), z: clamp(f.z, -BZ - 0.2, BZ + 0.2) } : { x: d * 11.5, z: -BZ }; if (hyp(K.x - h.x, K.z - h.z) > 13) { K.x = d * 12; K.z = -BZ; }   // torcida longe: corre para a beira do campo mais perto da câmera de fundo
  const st = ['arms', 'knees', 'fist', 'point'][Math.floor(r() * 4)], edge = st === 'knees' ? 7 : 9.8; if (Math.abs(K.z) > edge) K.z = Math.sign(K.z) * edge; if (st === 'knees') K.x = clamp(K.x, -11.5, 11.5);
  D.setRestart('kickoff', 1 - t, 0, 0); D.cam.kind = 'celebrate'; D.cam.p = h; h.lock = Math.min(h.lock, D.t + 0.25); D.task(h, K.x, K.z, V.fast, { stop: 0.3 }); const ref = D.P[REF]; D.task(ref, 0, -3, V.jog);
  const L = D.sides[t].filter((p) => p !== h && !p.gk && !p.out && !p.leaving).sort((a, b) => dist(a, h) - dist(b, h)), foes = D.sides[1 - t].filter((p) => !p.out && !p.leaving); foes.forEach((p, i) => { p.task = null; if (p.lock < D.t && i % 3 === 0) { D.act(p, 'lament'); p.lock = D.t + 1.2; } const s = D.brain.kickoffSpot(p, {}); D.task(p, p.x + (s.x - p.x) * 0.5, p.z + (s.z - p.z) * 0.5, V.walk, { stop: 0.6 }); });
  const dx = K.x - h.x, dz = K.z - h.z, l = hyp(dx, dz) || 1, ax = dx / l, az = dz / l; L.forEach((p, i) => { if (i < 5) { const q = (i - 2) * 0.95; D.task(p, K.x - ax * (1 + Math.abs(i - 2) * 0.25) - az * q, K.z - az * (1 + Math.abs(i - 2) * 0.25) + ax * q, V.sprint * 0.95, { stop: 0.25, face: null }); } else D.task(p, clamp(K.x * 0.55 - i * 0.6, -11, 11), clamp(K.z * 0.35 + (i % 3) * 1.8, -8, 8), V.jog); });
  const g = D.gk(t); if (g) { D.at(0.4, () => { D.act(g, 'celebrate', { style: 'fist' }); }); } const T0 = D.t; yield* D.until(() => hyp(h.x - K.x, h.z - K.z) < 1.5, 1.9); if (h.lock < D.t) { D.act(h, 'celebrate', { style: st, toward: { x: K.x * 1.2, z: K.z * 1.6 } }); h.lock = D.t + 1.6; }
  D.at(0.7, () => { D.cam.kind = 'crowd'; D.cam.side = t; }); for (const p of L.slice(0, 5)) D.at(0.35 + r() * 0.7, () => { if (p.lock < D.t && dist(p, h) < 5) { D.act(p, 'celebrate', { style: ['arms', 'fist', 'point'][Math.floor(r() * 3)], toward: { x: K.x, z: K.z * 1.5 } }); p.lock = D.t + 1.2; } });
  yield Math.max(0.5, 4.3 - (D.t - T0)); if (e && D.replay) { D.replay.want = true; yield () => !D.replay.want; }
  D.clearTasks(); D.noChase = false; D.cam.kind = 'play'; D.cam.p = null;
}
/** Os dois times perfilados no meio-campo, de frente para a câmera. */
export function* lineup(D) {
  D.scene = 'lineup'; D.cam.kind = 'lineup'; for (const p of D.P) { if (p.out) continue; if (p.t === 2) { const x = { [REF]: 0, [AS1]: 0.95, [AS2]: -0.95 }[p.i]; D.place(p, x, 0.4, 0); } else { const s = D.dir(p.t) > 0 ? -1 : 1, k = p.i % 11; D.place(p, s * (2.1 + k * 0.95), 0.4, 0); } D.stance(p, 'lineup'); } D.ball.put(0, 1.3); D.ball.dead = true; for (const p of D.P) if (!p.out) p.task = { x: p.x, z: p.z, speed: 0, face: { x: p.x, z: 20 } }; D.setRestart('kickoff', 0, 0, 0); D.restart.whistle = true; D.poss = 0; D.brain.reset(); yield 2.5;
}
function* kickoff(D, ev) {
  if ((ev.minute || 0) < 1) { if (D.scene !== 'lineup') yield* lineup(D); else yield 0.1; D.emit('entrance', {}); D.onCrowd?.('entrance'); D.cam.kind = 'lineup'; yield 2.4; for (const p of D.P) if (!p.leaving) { D.stance(p, p.gk ? 'keeper' : 'play'); p.task = null; } D.cam.kind = 'play'; D.scene = 'play'; }
  if (D.restart?.type !== 'kickoff') D.setRestart('kickoff', ev.side === 'away' ? 1 : 0, 0, 0); D.restart.whistle = true; yield* D.takeRestart({ quick: (ev.minute || 0) > 0 }); yield 0.7;
}
function* whistleEnd(D, ev) {
  const ref = D.P[REF], end = ev.type === 'fulltime', s = ev.score || [0, 0], winner = s[0] > s[1] ? 'home' : s[1] > s[0] ? 'away' : null; D.act(ref, 'whistle'); D.emit('whistle', { kind: end ? 'end' : 'half' }); D.emit(ev.type, end ? { winner } : {}); D.onCrowd?.(ev.type, { winner }); D.scene = 'over'; D.over = ev.type; D.cam.kind = 'wide'; D.noChase = true; const B = D.ball; if (B.owner) { B.owner = null; B.roll(B.x + 0.5, B.z, 0.3); }
  for (const p of D.P) if (!p.out && !p.leaving && p.t < 2) { const w = winner && (winner === 'home') === (p.t === 0); if (end) { D.at(D.rand() * 0.8, () => { D.act(p, w ? 'celebrate' : winner ? 'lament' : 'clap', { style: 'arms' }); p.lock = D.t + 1.3; }); D.task(p, p.x * 0.7, p.z * 0.7, V.walk); } else D.task(p, clamp(p.x * 0.35, -5, 5), -9.4 + (p.i % 11) * 0.35, V.walk * 1.2); } D.task(ref, 0, 0, V.walk); yield end ? 2.6 : 1.4;
}
