// Jogadas narradas. Cada função é um roteiro (generator): cede segundos ou condições e o diretor continua quando elas se cumprem.
// Coordenadas de ataque: u cresce até 16 na linha do gol adversário; v é a lateral, espelhada por `s` para variar o lado.
import { BallSim } from './ballsim.js';
import { GX, BZ, GW, GH, SPOT, BOX_X, BOX_Z, CIRCLE, R, V, REAL, X as FX, Z as FZ, ZG as FG, Y as FY, ZA, FL, TM, VA, VS, airT, REF, AS1, AS2, COACH, clamp, hyp, dist } from './const.js';
import { decisive, clues } from './keyrule.js';
import { ACTS } from '../actors-moves.js';

const FOUL = new Set(['foul', 'yellow', 'red', 'injury']);
// O que muda de valor (e não só de lugar) na proporção real. Sem a chave, os números de sempre.
const RCH = REAL ? 1.5 : 1, RB = REAL ? 1.6 : 1, CURL = REAL ? 2.6 : 1;       // alcance do goleiro num voo, tempo de um rebote, desvio de uma bola com efeito
const CT = REAL ? 2.0 : 1.05, LT = REAL ? 1.6 : 1.05, FKT = REAL ? 1.3 : 1.02, WALL = REAL ? CIRCLE : 3; // voo do escanteio, da cavadinha e da falta; distância da barreira
const NEARBY = REAL ? 14 : 11, GKICK = REAL ? 5.5 : 1.7, REACH = 24;       // de quão longe se vai buscar a falta; lado do tiro de meta; até onde a bola está "perto" do lance (sem corte)                     // de quão longe se vai buscar a falta; lado do tiro de meta
const side = (t) => (t ? 'away' : 'home');

export function* playFor(D, e) {
  const { ev, t } = e, d = D.dir(t), r = D.rand; if (ev.type === 'halftime' || ev.type === 'fulltime') return yield* whistleEnd(D, ev);
  if (ev.type === 'kickoff') return yield* kickoff(D, ev);
  if (ev.type === 'incident') return yield* crowdEvent(D, ev);
  if (!ev.side) return;
  const s = r() < 0.7 ? (D.ball.z >= 0 ? 1 : -1) : r() < 0.5 ? -1 : 1, C = { D, e, ev, t, d, s, r, gk: D.gk(1 - t), kind: ev.kind, B: D.ball };
  C.W = (u, v) => ({ x: d * FX(u), z: C.s * ZA(u, v) }); C.h = e.hero = e.hero && !e.hero.out && !e.hero.leaving ? e.hero : pickHero(C);
  if (!C.h) return; D.onHero?.(C.h, ev); D.cam.kind = 'play'; const inc = C.inc = ev.incident || null; C.video = inc?.kind === 'ref:var'; C.key = keyOf(D, ev);
  if (/^fight:/.test(ev.kind || '')) return yield* fight(C);
  if (FOUL.has(ev.type)) return yield* (ev.type === 'injury' ? injury(C) : foul(C));
  if (inc && ev.kind === 'blocked' && (inc.call === 'penalty' || inc.call === 'no-penalty')) { yield* noPenalty(C); yield 0.4; return; }
  const play = (ev.type === 'goal' ? GOAL : ev.type === 'save' ? SAVE : MISS)[ev.kind] || generic; yield* play(C);
  if (ev.type === 'goal') { yield* D.until(() => D.scored, 1); if (C.video && ev.kind !== 'penalty') { yield 0.35; yield* video(C, 'confirmed', { goal: true }); D.lateGoal = ev; /* marca no diretor: o evento é do estado, a cena só lê */ } C.result?.(); yield* celebrate(D, C.h, e); } else { yield C.keyed ? (C.key === 'penalti' ? 0.03 : 0.3) : 0.95; C.result?.(); }
}

// ---------- Lance decisivo (keyrule.js diz quais; keyplays.js mostra de dentro do campo) ----------
/** Sequência que cabe neste lance agora, ou null. Sem cenas (ajuste desligado ou ritmo 4×), tudo fica na câmera de cima. */
function keyOf(D, ev) { try { if (!D.cuts?.want('lance')) return null; const L = D.keyLog || (D.keyLog = []), k = decisive(ev, { stakes: D.cuts.M.state?.match?.stakes, log: L }); if (k) L.push({ min: ev.minute || 0, save: ev.type === 'save' && ev.kind !== 'penalty' }); return k; } catch (e) { console.warn('Lance decisivo:', e?.message || e); return null; } }
/** Roda a sequência. Devolve true se a bola já saiu do pé (ou da cabeça) dentro dela; se não, quem chamou resolve o lance de cima, como sempre. */
function* keyPlay(C, X) { const { D } = C; C.keyed = true; C.hit = false; yield* D.cuts.run('lance', { C, h: C.h, t: C.t, ev: C.ev, ...X }); if (C.hit && !D.scored) yield* D.until(() => D.t >= (C.arr || 0) || D.scored, 2); return C.hit; }

/** Protagonista quando o evento não traz um jogador seu: posição coerente com a jogada e sem repetir sempre o mesmo. */
function pickHero(C) {
  const { D, t, ev, kind } = C, w = FOUL.has(ev.type) ? { def: 3, mid: 2.4, att: 0.7 } : /header/.test(kind) ? { def: 1.2, mid: 1, att: 4 } : /long|free/.test(kind) ? { def: 0.4, mid: 4, att: 1.6 } : { def: 0.2, mid: 1.6, att: 4 }; let b = null, bs = -1;
  const foul = FOUL.has(ev.type); for (const p of D.sides[t]) { if (p.gk || p.out || p.leaving) continue; const s = w[p.slot.line] * (0.35 + D.rand()) * (p === D.last[t] ? 0.4 : 1) * (foul ? 3 / (3 + hyp(p.x - D.ball.x, p.z - D.ball.z)) : 1); if (s > bs) { bs = s; b = p; } } D.last[t] = b; return b;
}

// ---------- Construção ----------
/** O time t fica com a bola: mantém, intercepta, desarma ou cobra a bola parada. Devolve quem está com ela. */
function* acquire(D, t, max = TM(4.5)) {
  const B = D.ball, e = D.t + max;
  while (D.t < e) {
    if (D.pending) yield () => !D.pending; const o = B.owner;
    if (D.restart) { const mine = D.restart.team === t; yield* D.takeRestart(mine ? { quick: true } : { quick: true, loseTo: t }); yield 0.03; continue; }
    if (o && o.t === t) return o;
    if (o) {
      o.task = null; const k = D.near(t, o.x, o.z), d = D.dir(o.t); if (!o.gk) D.task(o, clamp(o.x + d * 0.8, -FX(13), FX(13)), o.z, V.walk); else D.task(o, o.x, o.z, V.walk);
      D.task(k, o.x, o.z, V.sprint, { fn: (p, q) => { q.x = B.x; q.z = B.z; }, stop: 0.55 }); const got = yield* D.until(() => B.owner !== o || dist(k, o) < 1.1 || D.pending, TM(1.7)); k.task = null;
      if (B.owner === o && !D.pending) { if (got) { D.tackle(k, o); o.task = null; yield () => !D.pending; yield* D.until(() => B.owner && B.owner !== o, 0.8); } else { const m = D.freeMate(o.t, o, FL(3), FL(9)), c = m && D.cutter(t, m.x, m.z, false); o.task = null; if (c) { D.passTo(o, c.x, c.z, { to: c.k, va: c.va }); yield () => !D.pending; } } }
      continue;
    }
    // Em voo: espera chegar, com alguém do time já apertando.
    const to = B.fl?.to; if (to && to.t !== t) { const k = D.near(t, B.fl.x, B.fl.z); D.task(k, B.fl.x, B.fl.z, V.sprint, { stop: 1 }); } else if (!B.fl && !D.want2) D.want2 = D.near(t, B.x, B.z);
    yield* D.until(() => B.owner || D.restart, TM(1.8));
  }
  const k = B.owner?.t === t ? B.owner : D.near(t, B.x, B.z); return k;
}
const got = (D, p, to = 2.2) => D.until(() => D.ball.owner === p, TM(to));
/** Conduz até o ponto. */
function* run(D, p, x, z, v = V.fast, tol = 0.7, to = 3) { D.task(p, x, z, v, { stop: 0.1 }); yield* D.until(() => hyp(p.x - x, p.z - z) < tol, TM(to)); }

/** Proporção real: o lance começa perto. Se a bola está longe do ponto de armação F (ou não está com o time), corta: os dois times aparecem armados em volta
 *  de quem vai levar a bola, a uns 10 m de F, e quem já tinha destino na jogada (o protagonista a caminho do ponto de espera) aparece a poucos metros dele.
 *  A câmera corta junto (D.cutMark). Com a bola já por perto não há corte: o jogo corrido emenda no lance. t, d: o time que fica com a bola e o rumo dele. */
function* closeIn(C, F, who = null, t = C.t, d = C.d) {
  const { D, B } = C, o = B.owner, O = D.o, hero = t === C.t ? C.h : null; if (o && o.t === t && !o.gk && !D.restart && hyp(B.x - F.x, B.z - F.z) < REACH) return; if (D.pending) yield () => !D.pending;
  const S = { x: clamp(F.x - d * 10, -FX(13.5), FX(13.5)), z: clamp(F.z - Math.sign(F.z || C.s) * 4, -FZ(9.6), FZ(9.6)) }, c = who || D.near(t, S.x, S.z, [hero]) || D.near(t, S.x, S.z);
  D.restart = null; D.want2 = null; D.poss = t; B.owner = null; B.put(S.x, S.z); B.dead = false; B.isOut = false; D.brain.reset(); // o bloco dos dois times se arma para a bola neste ponto
  for (const p of D.P) {
    if (p.t > 1 || p.out || p.leaving || p === c) continue; const k = p.task && !p.task.chase && !p.task.recv ? p.task : null; let x, z; if (p.gk) { x = -D.dir(p.t) * (GX - 1.8); z = 0; } else { D.brain.home(p, O); x = O.x; z = O.z; }
    if (k && !k.fn) { const l = hyp(x - k.x, z - k.z), m = p === hero ? 11 : 8; /* o protagonista chega ao ponto de espera junto com a bola, sem ficar parado esperando */ if (l > m) { x = k.x + (x - k.x) / l * m; z = k.z + (z - k.z) / l * m; } }
    D.place(p, x, z, Math.atan2(S.x - x, S.z - z)); p.task = k; D.stance(p, p.gk ? 'keeper' : 'play');
  }
  for (const p of D.P) { const k = p.task; if (p.t > 1 || !k?.fn || p.out || p.leaving || p === c) continue; k.fn(p, k); const l = hyp(p.x - k.x, p.z - k.z); if (l > 3) { D.place(p, k.x + (p.x - k.x) / l * 3, k.z + (p.z - k.z) / l * 3, Math.atan2(S.x - p.x, S.z - p.z)); p.task = k; } } // quem segue alguém (o marcador do protagonista) aparece colado nele
  D.place(c, S.x, S.z, d > 0 ? Math.PI / 2 : -Math.PI / 2); D.give(c); const ref = D.P[REF], rq = D.brain.refSpot(d); D.brain.rg = d; D.brain.rp = t; D.brain.rt = D.t; D.place(ref, rq.x, rq.z, Math.atan2(S.x - rq.x, S.z - rq.z)); /* o juiz aparece onde o cérebro o poria para esta bola: não sai correndo no primeiro quadro */
  for (const [i, sg] of [[AS1, 1], [AS2, -1]]) { const a = D.P[i], at = D.dir(0) === sg ? 0 : 1; D.place(a, sg * clamp(Math.max(D.brain.line[at], B.x * sg), 0, GX), sg * (BZ + 0.55), sg > 0 ? Math.PI : 0); }
  D.cutMark(); D.warm(0.4);
}
/** Leva a bola até alguém do time perto do ponto (que não seja o protagonista, salvo se `who`). */
function* bring(C, F, who = null) {
  if (REAL && !C.close) { C.close = true; yield* closeIn(C, F, who); }
  const { D, t, d, h, B } = C; let c = yield* acquire(D, t); const spent = D.t - C.e.t0, L = hyp(c.x - F.x, c.z - F.z);
  let p = who || (c !== h && !c.gk && L < FL(6) ? c : D.near(t, F.x, F.z, [h, c])) || c;
  if (p === c) { if (B.owner !== c) yield* got(D, c); yield* run(D, c, F.x, F.z, V.fast, 0.8, 2.4); return c; }
  D.task(p, F.x, F.z, V.sprint, { stop: 0.2 });
  if (L > FL(12) && spent < TM(2.4) && B.owner === c) { // passe intermediário
    const mx = (c.x + F.x) / 2, mz = (c.z + F.z) / 2 + (C.r() - 0.5) * FL(3), m = D.near(t, mx, mz, [h, p, c]); if (m && dist(m, c) > FL(2.5)) { D.passTo(c, clamp(m.x + d * FL(1.4), -FX(13), FX(13)), clamp(m.z, -FZ(9), FZ(9)), { to: m }); yield () => !D.pending; yield* got(D, m); if (B.owner?.t === t) c = B.owner; }
  }
  if (B.owner !== c) { c = yield* acquire(D, t, TM(2)); if (c === p) return yield* bring(C, F, who); }
  const T = (l) => (l > FL(11) ? (REAL ? 0.3 + airT(l) : 0.8 + l * 0.068) : 0.18 + BallSim.groundTime(l, VA(5.5))), lx = clamp(c.x + d * FL(3), -FX(12), FX(11)); if (!c.gk) D.task(c, lx, c.z + (F.z - c.z) * 0.15, V.jog * 1.2);
  yield* D.until(() => D.eta(p, F.x, F.z) < T(hyp(c.x - F.x, c.z - F.z)) + 0.1, TM(2.6)); if (B.owner !== c) { c = B.owner?.t === t ? B.owner : yield* acquire(D, t, TM(1.5)); if (c === p) { yield* run(D, p, F.x, F.z); return p; } }
  c.task = null; D.passTo(c, F.x, F.z, { to: p, va: VA(5.5) }); yield () => !D.pending; if (c !== h && c.slot.line !== 'def') D.task(c, clamp(F.x + d * 1, -FX(12), FX(12)), c.z, V.jog); if (!(yield* got(D, p, 3))) { D.want2 = p; yield* got(D, p, 1.2); } return p;
}
/** Protagonista se aproxima do ponto de espera; a defesa acompanha. */
function stage(C, u, v, speed = V.fast) { const { D, h } = C, P = C.W(u, v); D.task(h, P.x, P.z, D.eta(h, P.x, P.z) > TM(1.6) ? V.sprint : speed, { face: null, stop: 0.3 }); }
function shadow(C, off = 1.15, lag = 0) {
  const { D, h, t, d } = C, k = D.near(1 - t, h.x + d * 1.5, h.z, [C.gk, C.k2]); C.k = k; D.task(k, h.x, h.z, V.fast, { fn: (p, q) => { q.x = clamp(h.x + d * off, -FX(15), FX(15)); q.z = h.z * 0.88; q.speed = lag ? V.run : V.fast; q.face = dist(p, h) < 3 ? D.ball : null; }, stop: 0.2 }); return k;
}
const setGk = (C, x = 15.1, z = 0, v = V.run) => C.D.task(C.gk, C.d * FX(x), FG(z), v, { face: C.B, stop: 0.12 });   // x e z na grade antiga
const boxCam = (C) => { C.D.cam.kind = 'box'; C.D.cam.x = C.d * FX(12.4); C.D.cam.z = 0; };

/** Passe para o protagonista chegando em movimento no ponto F. */
function* feed(C, p, F, o = {}) {
  const { D, h, B } = C, L = hyp(B.x - F.x, B.z - F.z), air = o.air ?? L > FL(11), T = D.contactOf[air ? 'long-pass' : 'pass'] + (air ? o.T ?? airT(L) : BallSim.groundTime(L, o.va ?? VA(6))); D.task(h, F.x, F.z, V.sprint, { stop: 0.1 });
  if (D.eta(h, F.x, F.z) > T) { if (REAL || p.speed < 1) D.task(p, p.x + C.d * (REAL ? 5 : 0.8), p.z, V.jog); yield* D.until(() => D.eta(h, F.x, F.z) < T, TM(2.6)); } else yield* hold(C, F, T); p.task = null;
  D.passTo(p, F.x, F.z, { to: h, air, va: o.va ?? VA(6), T: o.T, curl: o.curl }); yield () => !D.pending; if (!(yield* got(D, h, 2.6))) { D.want2 = h; yield* got(D, h, 1); }
  if (B.owner !== h && !o.again) { const c = yield* acquire(D, C.t, TM(3)); if (c !== h) yield* feed(C, c, F, { va: o.va, again: true }); else yield* run(D, h, F.x, F.z); }
}
/** Se o protagonista já está no ponto, ele recua um passo para atacar a bola em movimento. */
function* hold(C, F, T) { const { D, h } = C; if (D.eta(h, F.x, F.z) > T * 0.45) return; const b = { x: F.x - C.d * 2.2, z: F.z + (h.z > F.z ? 0.6 : -0.6) }; D.task(h, b.x, b.z, V.run); yield* D.until(() => hyp(h.x - b.x, h.z - b.z) < 0.6, 0.5); D.task(h, F.x, F.z, V.sprint, { stop: 0.1 }); }
/** Cruzamento ou passe para finalizar de primeira. O gesto é escolhido antes de a bola sair (gestures.js): dele vêm a altura do passe, o ponto de onde o
 *  protagonista parte e a hora de saltar. o.shot: o chute que vem depois (alvo e goleiro). fin(): solta a bola no toque. */
function* meet(C, p, F, o, fin) {
  const { D, h, B, d } = C, G = D.brain.G, air = o.air !== false, sh = o.shot || { z: 0 }, g = G.finish(h, o.act, F, B, { x: d * GX, z: clamp(sh.z || 0, -(GW - 0.3), GW - 0.3) }, { set: o.set, names: o.names }), T = o.T ?? (air ? 0.55 + hyp(B.x - F.x, B.z - F.z) * (REAL ? 0.036 : 0.06) : hyp(B.x - F.x, B.z - F.z) / VA(8)), pc = D.contactOf[air ? 'long-pass' : 'pass'] + G.wait(p), S = g.start, ux = Math.sin(g.facing), uz = Math.cos(g.facing), back = g.run ? 1.6 : 0.9, W = { x: S.x - ux * back, z: S.z - uz * back }; let hitP = false; G.open(F, { x: d * GX, z: clamp(sh.z || 0, -(GW - 0.3), GW - 0.3) }, pc + T + 3.2); if (air) G.open(p, F, pc + 2.6, 0.6, 3.2); // quem marca o cruzador fecha pelo lado: a bola sai por cima do gramado, não de dentro dele
  D.task(h, W.x, W.z, V.sprint, { stop: 0.12, face: g.run ? null : B }); yield* D.until(() => D.eta(h, S.x, S.z) < pc + T - g.contact + 0.05, TM(2.4)); p.task = null; if (G.wait(p) > 0.03) yield G.wait(p);
  const tot = D.passTo(p, F.x, F.z, { to: h, air, y: g.y, T, fixed: true, keepTask: true, curl: (o.curl || 0) * CURL, va: o.va ?? VA(5), done: () => { if (!hitP) B.stuck = 0.3; } }), tA = D.t + tot - g.contact, arr = D.t + tot;
  // Ataca o ponto da batida no compasso da bola: quem chega cedo espera, quem finaliza na corrida entra embalado.
  D.task(h, S.x, S.z, V.run, { stop: 0.06, fn: (q, k) => { const left = Math.max(0.03, tA - D.t), l = hyp(S.x - q.x, S.z - q.z), v = g.run || 2.6; if (g.run) { const go = l / v >= left - 0.12 || l > 2.4; k.x = go ? S.x + ux * 1.4 : W.x; k.z = go ? S.z + uz * 1.4 : W.z; k.speed = go ? clamp(l / left, v * 0.8, V.sprint) : V.jog; k.face = null; } else { const go = l / v >= left - 0.1; k.x = go ? S.x : W.x; k.z = go ? S.z : W.z; k.speed = go ? clamp(l / left * 1.15, 1, V.sprint) : V.jog; k.face = l < 1.6 ? B : null; } } }); yield () => D.t >= tA - 1e-6;
  const k = C.k, late = Math.max(0.12, arr - D.t); h.task = null; if (k && k !== h && k.lock < D.t && !k.out) { const l = dist(k, F); if (o.act === 'header' && l < 2.1 && dist(k, h) > 0.75 && !/diving|run/.test(g.name)) { k.task = null; D.act(k, 'header-duel', { toward: { x: F.x, z: F.z }, power: 0.4, contact: late + 0.05 }); k.lock = D.t + 1.2; } }
  const c = D.kick(h, g.name, { ...g.opts, foot: g.foot, toward: { x: h.x + ux * 20, z: h.z + uz * 20 }, meet: { x: F.x, y: g.y, z: F.z }, contact: late, head: o.act === 'header', power: o.power ?? 0.85 }, () => { hitP = true; B.stuck = 0; B.owner = null; B.fl = null; fin(); }); early(C, c, F, sh); yield () => !D.pending;
}
/** O goleiro lê o corpo de quem vai bater: o voo dele é contado desde a armação do chute, não desde o toque. from: de onde a bola vai sair. */
function early(C, c, from, o) { if (!o.gk || o.gk === 'none' || C.live) return; const T = o.T ?? hyp((o.x ?? C.d * (GX + 0.35)) - from.x, o.z - from.z) / VS(o.v ?? 19); C.gkSet = true; keeperMove(C, c + T, o); return T; }

// ---------- Finalização ----------
/** Solta o chute agora (no toque): alvo em altura e lateral de mundo; devolve o tempo de voo. */
export function loose(C, o) {
  const { D, B, d } = C, x = o.x ?? d * (GX + 0.35), L = hyp(x - B.x, o.z - B.z), T = o.T ?? L / VS(o.v ?? 19); B.fly(x, o.y, o.z, T, { curl: (o.curl || 0) * CURL, done: o.done }); /* o.v vem na escala antiga; VS converte */ B.last = C.t; D.setPiece = 0; D.shot = { t: D.t, T }; C.arr = D.t + T; if (!C.live) { boxCam(C); if (o.gk && !C.gkSet) keeperMove(C, T, o); C.gkSet = false; } return T;
}
/** Chute com a bola no pé: gesto, contato e voo. */
function* strike(C, o) {
  if (C.key === 'defesa' && !C.keyed && (yield* keyPlay(C, { shot: o }))) return; const { D, h, d, B } = C, act = o.act || 'shot'; if (D.ball.owner !== h) { D.want2 = h; yield* got(D, h, 0.8); if (D.ball.owner !== h) { D.give(h); } } h.task = null; if (!o.on) D.brain.G.open(h, { x: d * GX, z: clamp(o.z, -(GW + 0.1), GW + 0.1) }, 1.3); { const w = D.brain.G.wait(h); if (w > 0.03) yield w; } D.shotFrom = D.t; const v = { x: B.x, z: B.z }, c = D.kick(h, act, { toward: { x: d * GX, z: o.z }, power: o.power ?? 0.9, names: o.names }, () => loose(C, o)); v.x += h.vx * c * 0.5; v.z += h.vz * c * 0.5; const T = early(C, c, v, o); o.on?.(c, T ?? 0.1); yield () => !D.pending; yield* D.until(() => D.t >= C.arr, 2);
}
/** Goleiro no lance: 'save' chega na bola; 'beat' pula mas não alcança; 'wrong' vai para o outro lado; 'stay' só olha. T: segundos até a bola chegar. */
export function keeperMove(C, T, o) {
  const { D, gk } = C, m = o.gk, c = D.contactOf.dive, save = m === 'save', X = o.x ?? gk.x - C.d * 0.25, go = (z, y, w) => D.at(Math.max(0, w), () => { if (gk.out) return; gk.task = null; const r = D.act(gk, 'dive', { toward: { x: gk.x, z }, height: clamp(y / GH, 0, 1), contact: clamp(c + Math.min(0, w), 0.17, 0.5), save, at: save ? { x: X, y, z } : undefined }); gk.lock = D.t + r.duration; if (!save) D.at(r.duration + 0.05, () => { if (D.scene === 'goal' && !gk.out && gk.lock <= D.t) { gk.task = null; gk.lock = D.t + D.act(gk, 'lament').duration; } }); });
  if (save) go(o.z, o.y, T - c); else if (m === 'beat') go(clamp(o.z * 0.62 + gk.z * 0.38, -FG(1.7), FG(1.7)), o.y * 0.8, T - c + 0.05); else if (m === 'wrong') go(-Math.sign(o.z || 1) * FG(1.3), 0.4, T - c - 0.05); else D.at(0.1, () => { D.actors.lookAt(gk.i, D.ball.x, D.ball.z); if (m === 'stay' && !D.cuts?.cur && gk.lock < D.t && gk.speed < 1.5) { const n = D.brain.G.pick('gk-olha', [['gk-split', 2], ['gk-frozen', 1], ['watch-ball', 1.4]], gk); if (n) { gk.task = null; gk.lock = D.t + Math.min(0.9, D.act(gk, n[0]).duration); } } });
}
const corner = (C, far = true) => { const { h, r } = C, sg = Math.sign(h.z || C.s); return (far ? -sg : sg) * FG(1.65 + r() * 0.4); };
/** O goleiro toca na bola: desvia, encaixa ou larga. */
export function touch(C, kind = 'save') { const { D, B, t } = C; B.last = 1 - t; D.emit('save', { x: D.sx() }); D.emit('near', { side: side(t), kind }); D.onCrowd?.('save', { side: side(t) }); const h = C.h; if (!C.live && !D.cuts?.cur && D.rand() < 0.6) D.at(0.3, () => { if (!h.out && h.lock < D.t + 0.3 && D.ball.owner !== h) h.lock = D.t + Math.min(1.1, D.act(h, 'lament').duration); }); }
export function rebound(C, x, z, T = 0.7, y = R) { C.B.fly(x, y, z, T * RB, {}); C.D.want2 = C.D.near(1 - C.t, x, z); }
export function missed(C, kind = 'miss') { const { D, t, h } = C; if (C.told) return; C.told = true; D.emit('near', { side: side(t), kind }); D.onCrowd?.('miss', { side: side(t) }); if (!h.out && !C.live) D.at(0.25, () => { if (h.lock < D.t + 0.5) { D.act(h, 'lament', {}); h.lock = D.t + 1.3; } }); if (!C.live && C.r() < 0.6) D.at(0.9, () => { const k = C.r() < 0.5 && C.k ? C.k : C.gk; if (!k.out && k.lock < D.t && !D.cuts?.cur) D.act(k, k.gk ? D.brain.G.pick('gk-alívio', [['gk-shout', 1], ['gk-organize', 1], ['relief', 1.2]], k)[0] : 'relief'); }); }
function* savedShot(C, o, after) { const { gk, d } = C, sd = o.side ?? (C.r() < 0.5 ? -1 : 1), z = clamp(gk.z + sd * (o.reach ?? 1.3) * RCH, -(GW - 0.3), GW - 0.3); yield* strike(C, { ...o, x: gk.x - d * 0.25, z, gk: 'save', done: () => { touch(C); after(z); } }); }

/** Chance dentro da área: três construções possíveis. */
function* boxChance(C, F, deep) {
  const { D, r } = C, v = deep || Math.floor(r() * 3); shadow(C);
  if (v === 0) { stage(C, F.u - 4.5, F.v * 0.6); const p = yield* bring(C, C.W(5.5, -3.5)); setGk(C); way(C, 5); yield* feed(C, p, C.W(F.u, F.v)); }            // enfiada entre os zagueiros
  else if (v === 1) { stage(C, F.u - 3.5, F.v - 2.5); const p = yield* bring(C, C.W(11.5, 7)); setGk(C, 15.2, C.s * 1.1); way(C, 5); yield* feed(C, p, C.W(F.u, F.v)); } // da ponta para trás
  else { stage(C, F.u - 5.5, F.v + 1.8); yield* tabela(C, F); }
  boxCam(C);
}
const way = (C, s) => C.D.brain.G.open(C.h, { x: C.d * GX, z: 0 }, s);
/** Tabela: o protagonista toca, passa e recebe na frente. */
function* tabela(C, F) { const { D, h } = C, a = C.W(F.u - 5.5, F.v + 1.8), b = C.W(F.u - 2.6, F.v - 2.6); let m = null; if (REAL) { m = D.near(C.t, b.x, b.z, [h]); if (m) D.task(m, b.x, b.z, V.run, { stop: 0.4 }); } /* na proporção real o parceiro da tabela já sai a caminho: o corte do lance o põe perto */ yield* bring(C, a, h); if (!m || m.out) m = D.near(C.t, C.d * FX(F.u - 2), C.s * -FG(1), [h]); D.task(m, b.x, b.z, V.sprint); yield* D.until(() => D.eta(m, b.x, b.z) < (REAL ? 1.25 : 0.8), TM(1.2)); h.task = null; D.passTo(h, b.x, b.z, { to: m }); yield () => !D.pending; const f = C.W(F.u, F.v); D.task(h, f.x, f.z, V.sprint); yield* got(D, m, 2); setGk(C); way(C, 4); yield* feed(C, m, f); }
/** Antes de bater: às vezes o protagonista limpa o marcador. */
function* trick(C, names, chance = 0.4) {
  const { D, h, d, r } = C, G = D.brain.G; if (r() > chance || D.ball.owner !== h || G.busy(h, 0.3)) return; const [q, k] = G.near(h), t = G.dribble(h, q < 2.8 && q > 0.8 ? k : null, names, Math.atan2(d * GX - h.x, -h.z * 0.4)); if (t) yield t.exit - 0.04;
}
const atGoal = (C, u, v) => { const P = C.W(u, v); C.D.task(C.h, P.x, P.z, V.fast); };

const GOAL = {
  *'area-finish'(C) { yield* boxChance(C, { u: 12.4, v: 2 }); atGoal(C, 13.6, 1.8); yield 0.22; yield* trick(C, ['cut-inside', 'body-feint', 'croqueta', 'fake-shot'], 0.35); yield* strike(C, { y: FY(0.3 + C.r() * 0.6), z: corner(C), v: 19, gk: 'beat' }); },
  *header(C) { const fv = -0.5 + C.r(), F = { x: C.d * FX(13.2), z: C.s * FG(fv), v: fv }; const o = { y: FY(0.35 + C.r() * 1), z: (C.r() < 0.6 ? -1 : 1) * C.s * FG(1.8), v: 14, gk: 'beat' }; yield* cross(C, F, 2.0, 'header', () => loose(C, o), o); yield* D_arr(C); },
  *'long-shot'(C) { yield* longChance(C); yield* trick(C, ['cut-inside', 'step-over', 'body-feint', 'croqueta'], 0.35); yield* strike(C, { y: FY(1.72), z: corner(C, C.r() < 0.6), v: 19, curl: (C.r() < 0.5 ? -1 : 1) * 0.45, power: 1, gk: 'beat' }); },
  *rebound(C) {
    const { D, B, d, h } = C, a = C.W(8.2, 3), hot = D.near(C.t, a.x, a.z, [h]); stage(C, 10.6, -1.8); shadow(C, 0.9, 1); yield* bring(C, a, hot); setGk(C, 15.1, C.s * 0.7); D.task(hot, a.x + d * 1.2, a.z, V.fast); yield 0.3; const F = C.W(13.7, -1.5); let spill = false; hot.task = null; C.h = hot;
    if (C.r() < 0.35) yield* strike(C, { y: FY(1.2), z: C.s * GW, x: d * (GX - 0.15), v: 19, gk: 'beat', done: () => { D.emit('post', { x: D.sx() }); B.fly(F.x, R, F.z, 0.42 * RB, { done: () => { spill = true; B.vx *= 0.2; B.vz *= 0.2; } }); } }); else yield* savedShot(C, { y: FY(0.5), side: C.s, reach: 1, v: 18 }, () => { B.fly(F.x, R, F.z, 0.42 * RB, { done: () => { spill = true; B.vx *= 0.2; B.vz *= 0.2; } }); }); C.h = h;
    D.noChase = true; D.task(h, F.x, F.z, V.sprint, { stop: 0.35 }); yield* D.until(() => spill && hyp(h.x - B.x, h.z - B.z) < 0.9, TM(1.6)); D.noChase = false; D.give(h); yield* strike(C, { y: FY(0.35), z: -C.s * FG(1.7), v: 15, power: 0.6, act: 'shot', names: ['shot-tap', 'shot-toe', 'shot-placed', 'shot-instep'], gk: 'none' });
  },
  *'round-keeper'(C) {
    const { D, gk, s } = C; stage(C, 6, 0.4); shadow(C, -1.3, 1); const p = yield* bring(C, C.W(3.6, -4)); setGk(C, 14.9, 0); yield* feed(C, p, C.W(10.6, 0.8), { va: VA(6.5) }); boxCam(C); const c = C.W(13.2, 0.7); D.task(gk, c.x, c.z, V.fast, { face: C.B }); yield* run(D, C.h, C.d * FX(12.1), s * FG(0.9), V.fast, 0.6, 1); gk.task = null; D.act(gk, 'dive', { toward: { x: gk.x, z: gk.z - s }, height: 0.05 }); gk.lock = D.t + 1.4; yield* run(D, C.h, C.d * FX(12.9), s * FG(2.5), V.fast, 0.6, 0.9); yield* run(D, C.h, C.d * FX(14.1), s * FG(2.3), V.fast, 0.6, 0.8); yield* strike(C, { y: FY(0.25), z: -s * FG(0.4), v: 12, names: ['shot-tap', 'shot-placed', 'pass-inside', 'pass-firm'], power: 0.45, gk: 'none' });
  },
  *counter(C) {
    const { D, d, h } = C, wide = 3; stage(C, 0.5, wide, V.sprint); const p = yield* bring(C, C.W(-4.5, -1.5)); const k = shadow(C, -1.2, 1); C.k2 = k; for (const m of [D.near(C.t, d * -FX(1), -C.s * FZ(6), [h, p])]) D.task(m, d * FX(11.5), -C.s * FG(3.5), V.sprint * 0.93); yield* feed(C, p, C.W(6.5, wide), { air: true, T: REAL ? null : 1.15 }); setGk(C, 14.6, C.s * 0.6); yield* run(D, h, d * FX(11.4), C.s * FG(2.4), V.sprint, 0.7, 1.6); yield* trick(C, ['step-over', 'body-feint', 'stop-go', 'cut-inside', 'cut-outside'], 0.35); yield* strike(C, { y: FY(0.35 + C.r() * 0.7), z: corner(C), v: 20, gk: 'beat' });
  },
  *'cross-volley'(C) { const fv = -1 + C.r(), F = { x: C.d * FX(12.6), z: C.s * FG(fv), v: fv }; const o = { y: FY(0.9 + C.r() * 0.7), z: C.s * (C.r() < 0.5 ? FG(1.8) : -FG(1.8)), v: 20, gk: 'beat' }; yield* cross(C, F, 0.85, 'volley', () => loose(C, o), o); yield* D_arr(C); },
  *'free-kick'(C) { yield* freeKick(C, { y: FY(1.55), z: C.s * FG(1.95), gk: 'beat' }); },
  *penalty(C) { const mid = /meio/.test(C.ev.text || ''), z = mid ? 0.3 : (C.r() < 0.5 ? -1 : 1) * FG(1.85); yield* penalty(C, { y: mid ? 1 : FY(0.35 + C.r() * 0.6), z, v: mid ? 21 : 17, gk: 'wrong' }); },
};
const D_arr = (C) => C.D.until(() => C.D.t >= (C.arr || 0) || (C.keyed && !!C.D.scored), 2);

const SAVE = {
  *'power-shot'(C) {
    const { D, B, d } = C, two = /dois tempos/.test(C.ev.text || ''); yield* longChance(C); if (!two) { yield* savedShot(C, { y: FY(0.7 + C.r() * 0.8), side: C.r() < 0.5 ? -1 : 1, v: 21, power: 1 }, (z) => rebound(C, d * FX(13.4), Math.sign(z) * FG(5.5), 0.75)); return; }
    setGk(C, 15.1, 0); yield* savedShot(C, { y: FY(1.05), reach: 0.35, v: 21, power: 1 }, (z) => { D.noChase = true; B.fly(C.gk.x - d * 1.2, R, z * 0.8, 0.45, {}); }); yield 0.55; D.task(C.gk, B.x, B.z, V.fast, { stop: 0.4 }); C.gk.lock = 0; yield* D.until(() => dist(C.gk, B) < 0.8, 1.2); yield* catchIt(C);
  },
  *header(C) { const { d } = C, F = { x: d * FX(12.7), z: C.s * FG(0.2), v: 0.2 }, o = { x: d * FX(15), y: FY(0.4 + C.r() * 0.9), z: -C.s * 1.45 * RCH, v: 13, gk: 'save' }; setGk(C, 15.2, 0); yield* cross(C, F, 2.0, 'header', () => loose(C, { ...o, done: () => { touch(C); rebound(C, d * FX(14), o.z * 3.4, 0.7); } }), o); yield* D_arr(C); },
  *'one-on-one'(C) { const { D, B, gk, d, s } = C; stage(C, 5.5, 1); shadow(C, -1.3, 1); const p = yield* bring(C, C.W(3.4, -4)); setGk(C, 14.8, 0); yield* feed(C, p, C.W(10.4, 1.2), { va: VA(6.5) }); boxCam(C); D.task(gk, d * FX(13.6), s * FG(0.7), V.sprint, { face: B }); yield* run(D, C.h, d * FX(11.6), s * FG(1.1), V.fast, 0.6, 0.8); yield* strike(C, { x: REAL ? gk.x - d * 0.45 : d * 13.35, z: REAL ? gk.z + (C.r() - 0.5) * 0.9 : s * 0.75 + (C.r() - 0.5) * 0.5, y: 0.55, v: 17, gk: 'save', done: () => { touch(C); rebound(C, d * FX(10.5), s * FZ(C.r() < 0.5 ? 6 : -5), 0.85); } }); },
  *'placed-corner'(C) { const { D, d } = C; yield* longChance(C, 10.2, 3.4); yield* trick(C, ['cut-inside', 'fake-shot', 'cruyff', 'heel-chop'], 0.55); const sg = -Math.sign(C.h.z || 1); setGk(C, 15.3, -sg * -0.5); yield 0.05; yield* strike(C, { x: C.gk.x + 0, y: FY(1.75), z: clamp(C.gk.z + sg * 1.35 * RCH, -(GW - 0.5), GW - 0.5), v: 14, curl: 0.5 * C.s * d, power: 0.7, names: ['shot-placed', 'shot-outside'], gk: 'save', done: () => { touch(C); C.B.fly(d * (GX + 1.7), 1.2, sg * FG(4.2), 0.9 * RB, {}); } }); },
  *lob(C) { const { D, d, gk } = C; stage(C, 5.5, 1.5); shadow(C, -1.2, 1); setGk(C, 12.8, 0); const p = yield* bring(C, C.W(2.5, -3)); setGk(C, 12.9, 0); yield* feed(C, p, C.W(8.8, 1.2)); D.task(gk, d * FX(13), 0, V.jog, { face: C.B }); yield 0.1; const X = d * FX(14.9), Z = C.s * 0.3, Y = 2.5; yield* strike(C, { act: 'chip', x: X, y: Y, z: Z, T: LT, power: 0.45, on: (c) => { D.at(c * 0.8, () => D.task(gk, d * FX(14.35), Z, V.fast, { face: C.B, stop: 0.05 })); D.at(c + LT - 0.46, () => { gk.task = null; gk.lock = D.t + D.act(gk, 'parry', { contact: 0.46, meet: { x: X, y: Y, z: Z }, toward: { x: gk.x - d * 9, z: gk.z } }).duration; }); }, done: () => { touch(C); C.B.fly(d * (GX + 1.7), 1, C.s * FG(3.6), 0.8 * RB, {}); } }); },
  *penalty(C) { const { d } = C, z = (C.r() < 0.5 ? -1 : 1) * 1.5 * RCH; yield* penalty(C, { x: d * (GX - 0.45), y: FY(0.6 + C.r() * 0.5), z, v: 16, gk: 'save', done: () => { touch(C); rebound(C, d * FX(13.6), Math.sign(z) * FG(5.6), 0.7); } }); },
};
function* catchIt(C) { const { D, gk } = C; D.act(gk, 'catch', {}); gk.task = null; yield 0.2; D.noChase = false; D.give(gk, 'hand'); D.setRestart('keeper', gk.t, gk.x, gk.z); }

const MISS = {
  *'mishit-wide'(C) { yield* boxChance(C, { u: 11.8, v: 2.6 }, C.r() < 0.5 ? 2 : 1); const z = -C.s * (REAL ? GW + 1.8 + C.r() * 3 : 4 + C.r() * 1.4); yield* strike(C, { x: C.d * (GX + 0.3), y: R + 0.1, z, v: 11, power: 0.45, curl: 0.6 * C.s * C.d, gk: 'stay' }); missed(C); },
  *'long-shot-wide'(C) { yield* longChance(C); const z = corner(C) > 0 ? GW + 0.65 : -(GW + 0.65); yield* strike(C, { x: C.d * (GX + 0.3), y: FY(0.7 + C.r() * 0.8), z, v: 20, power: 1, curl: 0.35, gk: 'beat' }); missed(C); },
  *post(C) { const { D, d, s } = C, bar = C.r() < 0.35; if (C.r() < 0.5) yield* longChance(C, 9, 2.6); else yield* boxChance(C, { u: 11.8, v: 2.2 }); const z = bar ? -s * FG(0.9) : -s * GW; yield* strike(C, { x: d * (GX - 0.12), y: bar ? GH + 0.05 : FY(0.9), z, v: 20, gk: 'beat', done: () => { D.emit('post', { x: D.sx() }); C.B.last = C.t; rebound(C, d * FX(bar ? 12.4 : 11.6), z * (bar ? 1.6 : 2.1), 0.75); } }); missed(C, 'post'); },
  *'header-over'(C) { const F = { x: C.d * FX(12.8), z: C.s * FG(0.3), v: 0.3 }; const o = { x: C.d * (GX + 0.3), y: FY(3.1), z: -C.s * FG(1), v: 12, gk: 'stay' }; yield* cross(C, F, 2.05, 'header', () => loose(C, o)); yield* D_arr(C); missed(C); },
  *'goal-off:offside'(C) { yield* offGoal(C, 'offside'); }, *'goal-off:var'(C) { yield* offGoal(C, 'var'); },
  *blocked(C) {
    const { D, d, s, r } = C, G = D.brain.G; yield* boxChance(C, { u: 11.2, v: 1.6 }, 2); const h = C.h, k = C.k || D.near(1 - C.t, h.x, h.z), n = G.pick('bloqueio', [['slide-block', 3], ['block-stand', 2]], k)[0], slide = n === 'slide-block', P = { x: h.x + d * (slide ? 3 : 2.1), z: h.z * 0.85 }; D.task(k, P.x, P.z, V.sprint, { stop: 0.1, face: D.ball }); yield* D.until(() => hyp(k.x - P.x, k.z - P.z) < 0.6, 0.7); yield 0.05;
    const l = hyp(d * GX - h.x, h.z) || 1, Q = { x: h.x + (d * GX - h.x) / l * 1.75, y: slide ? 0.36 : 0.68, z: h.z - h.z / l * 1.75 }; yield* strike(C, { ...Q, v: 16, power: 0.9, gk: 'stay', on: (c, T) => { const t = c + Math.min(T, 0.1), g = slide ? 0.42 : 0.32; D.at(Math.max(0, t - g), () => { const f = Math.atan2(Q.x - k.x, Q.z - k.z), e = D.act(k, n, { foot: r() < 0.5 ? 1 : -1, toward: { x: k.x + Math.sin(f) * 9, z: k.z + Math.cos(f) * 9 }, reach: hyp(Q.x - k.x, Q.z - k.z), meet: Q, contact: Math.min(g, t) }); k.task = null; k.lock = D.t + e.duration * 0.9; }); }, done: () => { D.emit('tackle', { x: D.sx() }); C.B.last = 1 - C.t; rebound(C, d * FX(9 + r() * 2), s * FZ(r() < 0.5 ? 8 : -5), 0.9); } }); missed(C);
  },
  *'side-net'(C) { const { D, d, s } = C; stage(C, 9, 3.5); shadow(C, -1.1, 1); const p = yield* bring(C, C.W(6, 0)); setGk(C, 15.3, s * 1.6); yield* feed(C, p, C.W(12.6, 5)); boxCam(C); yield* run(D, C.h, d * FX(13.6), s * FG(4.6), V.fast, 0.6, 0.7); yield* strike(C, { x: d * (GX + 0.65), y: FY(0.7), z: s * (GW + R), v: 17, gk: 'stay', done: () => { D.onNet?.(VS(8), d, s * GW, true); D.emit('net', { x: D.sx(), power: 0.4 }); C.B.vz *= -0.2; C.B.vx *= 0.25; } }); missed(C); },
  *over(C) { if (C.r() < 0.5) yield* longChance(C, 9.6, 1.4); else yield* boxChance(C, { u: 11.6, v: 1.8 }, 2); yield* strike(C, { x: C.d * (GX + 0.3), y: FY(3.3 + C.r() * 0.6), z: corner(C) * 0.7, v: 18, power: 1, gk: 'stay' }); missed(C); },
  *'penalty-over'(C) { yield* penalty(C, { x: C.d * (GX + 0.3), y: FY(3.1), z: C.s * FG(0.9), v: 12, gk: 'wrong' }); missed(C); },
  *'penalty-post'(C) { const { D, d } = C, z = (C.r() < 0.5 ? -1 : 1) * GW; yield* penalty(C, { x: d * (GX - 0.12), y: FY(0.8), z, v: 19, gk: 'wrong', done: () => { D.emit('post', { x: D.sx() }); rebound(C, d * FX(11.8), z * 2.2, 0.7); } }); missed(C, 'post'); },
};
/** Tipo desconhecido: chance na área com o desfecho do evento. */
function* generic(C) {
  const { ev, d } = C; if (ev.type === 'goal') return yield* GOAL['area-finish'](C); if (ev.type === 'save') { yield* boxChance(C, { u: 11.8, v: 2 }); return yield* savedShot(C, { y: FY(0.8), v: 19 }, (z) => rebound(C, d * FX(13.4), Math.sign(z) * FG(5.5), 0.75)); } return yield* MISS['mishit-wide'](C);
}

/** Arma o chute de média distância. */
function* longChance(C, u = 7.6, v = 1.6) {
  const { D, d, r } = C, wide = r() < 0.5; stage(C, u - 2.6, v + 1); shadow(C, 2.4); const p = yield* bring(C, wide ? C.W(8, 7.2) : C.W(3.6, -3.4)); setGk(C, 15, C.s * v * 0.25); const F = C.W(u - 0.6, v); way(C, 5); yield* feed(C, p, F); D.cam.kind = 'play'; const q = C.k; if (q) D.task(q, d * FX(u + 3), F.z * 0.9 + 1.4 * C.s, V.run, { face: C.B }); yield* run(D, C.h, d * FX(u + 0.7), F.z * 0.9, V.run, 0.5, 0.7);
}
/** Antes do cruzamento decisivo, ainda de cima: a bola chega na ponta ou sai em escanteio depois do corte da zaga. */
function* wing(C, act) {
  const { D, B, d, r } = C; const tight = D.cuts.M.level === 1, K = D.restart; if (K?.type === 'corner' && K.team === C.t && !(tight && K.z < 0)) { C.s = Math.sign(K.z); yield 0.5; return null; } const say = clues(C.ev.text, `${C.ev.type}/${C.ev.kind}`), cor = (C.ev.type === 'goal' && say.corner) || (!say.wing && r() < (act === 'header' ? 0.42 : 0.2)); if (cor && tight) C.s = 1; /* no campo de várzea com arquibancada, o banco de madeira tapa o canto do fundo: o escanteio sai do lado da câmera */ stage(C, 9.4, -1.5); const p = yield* bring(C, cor ? C.W(10.6, 7.4) : C.W(8.4, 8)); if (!cor) return p;
  const k = D.near(1 - C.t, p.x + d, p.z, [C.gk]); D.task(p, d * FX(12.4), C.s * FZ(7.8), V.jog * 1.2); D.task(k, p.x, p.z, V.sprint, { fn: (q, o) => { o.x = p.x + d * 0.6; o.z = p.z - C.s * 0.2; }, stop: 0.1 }); yield* D.until(() => dist(k, p) < 1.3, TM(1.6));
  D.act(k, 'slide', { toward: p }); k.lock = D.t + 1.4; k.task = null; yield 0.3; B.owner = null; D.emit('tackle', { x: D.sx() }); B.last = 1 - C.t; B.roll(d * (GX + 1.3), C.s * FZ(8.9), VA(3.4)); B.last = 1 - C.t; p.task = null; yield* D.until(() => D.restart?.type === 'corner', TM(1.6)); const a = D.P[d > 0 ? AS1 : AS2]; if (ACTS['ar-flag-corner']) { D.act(a, 'ar-flag-corner'); a.lock = D.t + 1; } yield 0.45; return null;
}
/** Cruzamento da ponta ou escanteio para o protagonista finalizar de primeira. */
function* cross(C, F, y, act, fin, shot) {
  if (C.key === 'cruzamento' && !C.keyed && shot) { const by = yield* wing(C, act); if (yield* keyPlay(C, { F, act, shot, by, corner: C.D.restart?.type === 'corner' && C.D.restart.team === C.t })) return; }
  const { D, d } = C, K = D.restart; if (K?.type === 'corner' && K.team === C.t) { C.s = Math.sign(K.z); setGk(C, 15.3, -C.s * 0.3); const taker = yield* D.cornerSetup(true, C.h); shadow(C, 0.9); boxCam(C); return yield* meet(C, taker, F, { act, T: CT, set: true, shot, curl: -C.s * d * 0.6 }, fin); }
  stage(C, 9.8, F.v - 2); shadow(C, 1); const b = D.near(C.t, d * FX(11), -C.s * FG(3), [C.h]); D.task(b, d * FX(11.6), -C.s * FG(3.4), V.run); const p = yield* bring(C, C.W(9.5, 8)); setGk(C, 15.2, C.s * 0.8); D.task(C.h, d * FX(10), REAL ? C.s * FG(F.v - 1.6) : F.z - C.s * 1.6, V.run); yield* run(D, p, d * FX(12.7), C.s * FZ(8.2), V.fast, 0.7, 1.4); boxCam(C); setGk(C, 15.2, 0); yield* meet(C, p, F, { act, shot, curl: -C.s * d * 0.5 }, fin); void y;
}
/** Defesa e ataque fora da área, com sobra para quem entrou nela. */
function clearBox(C, P, keep) { const { D, d } = C; D.setPiece = d; for (const L of D.sides) L.forEach((p, i) => { if (p.gk || p.out || p.leaving || keep.includes(p)) return; const u = Math.max(p.x * d, p.task ? p.task.x * d : -99); if (p.task) p.task = null; if (u > FX(6.5)) D.task(p, d * Math.min(u, FX(10.1 - (i % 3) * 0.5)), Math.sign(p.z || 1) * clamp(Math.abs(p.z), FZ(1.8), FZ(8)), V.run, { face: P }); }); }
function* award(C, x, z, victim, foulBy, fall = 'fall', o = {}, sign = null) { // falta marcada: tombo, apito, juiz chega
  const { D, B } = C, ref = D.P[REF]; victim.lock = D.t + D.act(victim, fall, o).duration; victim.task = null; B.owner = null; B.roll(clamp(x, -FX(15), FX(15)), clamp(z, -FZ(9.8), FZ(9.8)), VA(0.6)); D.noChase = true; D.emit('tackle', { x: D.sx() }); D.task(ref, x - 1.8, z + (z > 0 ? -1.8 : 1.8), V.sprint, { face: { x, z } }); yield 0.28; { const to = { x: victim.x, z: victim.z }, f = Math.atan2(to.x - ref.x, to.z - ref.z), n = sign || (C.ev.type === 'foul' ? 'rf-foul-arm' : 'whistle'), up = D.act(ref, n, { toward: to, foot: Math.cos(f) * D.dir(victim.t) > 0 ? 1 : -1 }); if (n !== 'whistle') ref.lock = D.t + up.duration * 0.8; } D.emit('whistle', { kind: 'foul' }); D.emit('foul', { side: side(foulBy.t) }); D.onCrowd?.('foul', { side: side(foulBy.t) });
}
/** Cobrança com corrida: escolhe a batida, leva o batedor à marca, o juiz autoriza e a bola sai do chão no toque. go(c): c é o tempo até o toque. */
function* bate(C, names, b, shot, go, wall, seat) {
  const { D, d, h, B } = C, G = D.brain.G, ref = D.P[REF], to = { x: d * GX, z: shot.z }, foot = G.good(h), n = G.pick('cobrança', names.map((k) => [k, 1]), h)[0], P = G.mark(h, n, b, to, foot); if (!seat) { const l = hyp(to.x - b.x, to.z - b.z) || 1, px = -(to.z - b.z) / l * 3.4, pz = (to.x - b.x) / l * 3.4, e = hyp(b.x + px - P.x, b.z + pz - P.z) > hyp(b.x - px - P.x, b.z - pz - P.z) ? 1 : -1; seat = { x: b.x + px * e, z: b.z + pz * e }; } G.ring(b, h, wall); ref.lock = Math.min(ref.lock, D.t + 0.2); D.task(ref, seat.x, seat.z, V.fast, { face: b, stop: 0.3 }); D.task(h, P.x, P.z, V.run, { face: to, stop: 0.05 }); yield* D.until(() => !B.fl && hyp(h.x - P.x, h.z - P.z) < 0.22 && h.speed < 0.6 && hyp(ref.x - seat.x, ref.z - seat.z) < 0.7, TM(2.6)); ref.task = null;
  const w = D.act(ref, 'rf-whistle-go', { contact: 0.5, toward: b }); ref.lock = D.t + w.duration * 0.8; yield w.contact; D.emit('whistle', { kind: 'start' }); yield 0.25; h.task = null; const c = D.kick(h, n, { foot, toward: P.toward, meet: { x: b.x, y: R, z: b.z }, power: shot.power ?? 0.75 }, () => loose(C, shot)); D.noChase = false; early(C, c, b, shot); go?.(c); yield () => !D.pending; yield* D.until(() => D.t >= C.arr, 2);
}
function* freeKick(C, shot) {
  const { D, d, s, h, B } = C, X = d * FX(8.4), Z = s * FZ(2.8); stage(C, 6.4, 3.4); const v0 = yield* bring(C, C.W(7.6, 2.9)), k = D.near(1 - C.t, v0.x, v0.z); D.task(k, v0.x, v0.z, V.sprint, { fn: (p, q) => { q.x = v0.x + d * 0.7; q.z = v0.z; } }); D.task(v0, X, Z, V.jog); yield* D.until(() => dist(k, v0) < 1.15, TM(1)); { const E = entrada(C, k, v0, C.r() < 0.35 ? 'slide' : 'pé'); yield E.c; yield* award(C, X, Z, v0, k, E.fall, { side: E.m }); } if (C.key === 'falta') { yield 0.55; if (yield* keyPlay(C, { shot, x: X, z: Z })) return; }
  D.cam.kind = 'set'; D.cam.x = d * FX(12); D.cam.z = Z * 0.5; const gx = d * GX - X, gz = s * FG(1) - Z, l = hyp(gx, gz), W = []; for (let i = 0; i < 4; i++) { const w = D.near(1 - C.t, X + d * WALL, Z, W.concat(C.gk)); if (!w) break; W.push(w); const q = (i - 1.5) * 0.72; D.task(w, X + gx / l * WALL - gz / l * q, Z + gz / l * WALL + gx / l * q, V.sprint, { face: { x: X, z: Z } }); } clearBox(C, { x: X, z: Z }, [h, ...W]); setGk(C, 15.4, -s * 0.7); D.returnBall(X, Z); D.task(h, X - d * 2.4, Z + s * 0.7, V.fast, { face: { x: d * GX, z: 0 } }); const ref = D.P[REF], wx = X + gx / l * WALL, wz = Z + gz / l * WALL; D.task(ref, X + gx / l * WALL * 0.5 - gz / l * 1.9 * s * d, Z + gz / l * WALL * 0.5 + gx / l * 1.9 * s * d, V.fast, { face: { x: wx, z: wz } }); D.closeUp(5, [...W, h, ref, C.gk]); D.at(1.2, () => { if (D.cuts?.cur) return; ref.lock = D.t + D.act(ref, 'rf-wall-back', { toward: { x: wx, z: wz }, contact: 0.4 }).duration * 0.6; });
  yield* D.until(() => W.every((w) => hyp(w.x - w.task?.x, w.z - w.task?.z) < 0.6) && hyp(h.x - X, h.z - Z) < (REAL ? 3.2 : 2.4), TM(2.4)); W.forEach((w) => D.stance(w, 'wall-cover')); ref.task = null; const q = { T: FKT, curl: -s * d * 0.5, power: 0.75, ...shot }; yield* bate(C, ['fk-over-2', 'fk-over', 'fk-dry', 'fk-outside'], { x: X, z: Z }, q, (c) => W.forEach((w, i) => D.at(Math.max(0, c + q.T * WALL / l - 0.42 + C.r() * 0.07), () => { if (w.out) return; w.lock = D.t + D.act(w, i === 3 && C.r() < 0.4 ? 'wall-flinch' : (i + W[0].i) % 3 ? 'wall-jump' : 'wall-jump-turn', { power: 0.35 + C.r() * 0.5 }).duration; })), W); D.at(1, () => W.forEach((w) => D.stance(w, 'play')));
}
/** A entrada faltosa: quem chega, como chega e como o outro cai. Devolve { c, fall, m }: segundos até o contato e a queda que combina. */
function entrada(C, o, v, kind) {
  const { D, r } = C, G = D.brain.G, m = r() < 0.5 ? 1 : -1, l = dist(o, v), f0 = Math.atan2(v.x + v.vx * 0.25 - o.x, v.z + v.vz * 0.25 - o.z), f = f0 + (kind === 'slide' ? m * Math.asin(clamp(0.34 / (l || 1), 0, 0.6)) : 0) /* o corpo passa ao lado, a perna é que pega */, front = (o.x - v.x) * Math.sin(v.facing) + (o.z - v.z) * Math.cos(v.facing) > 0.35 * l, fast = v.speed > 2.2, side = Math.sign(-(o.x - v.x) * Math.cos(v.facing) + (o.z - v.z) * Math.sin(v.facing)) || 1, q = { foot: m, toward: { x: o.x + Math.sin(f) * 9, z: o.z + Math.cos(f) * 9 } }, K = {
    slide: [['slide-foul', 1]], pull: o.speed > 3.4 && v.speed > 3 ? [['tug-run', 1]] : [['shirt-pull', 1]], clash: [['shoulder', o.speed > 2 ? 2 : 0], ['collide', 1]], pé: [['tackle-stand', 2], ['tackle-poke', 2]] }[kind], n = G.pick('falta', K, o)[0], falls = { slide: [['fall-roll', 3], ['fall-forward', 2], ['fall-side', 1]], pull: [['fall-forward', 2], ['fall-side', 1.5], ['fall-back', fast ? 0 : 1.5]], clash: [['fall-side', 3], ['fall-back', fast ? 0.5 : 2], ['fall-sit', 0.8]], pé: [['fall-side', 3], ['fall-drama', fast ? 1.2 : 0], ['fall-roll', fast ? 2 : 0.4], ['fall-forward', fast ? 2 : 0.6], ['fall-sit', fast ? 0 : 1]] }[kind];
  if (kind === 'slide') q.reach = l + 0.25; const a = D.act(o, n, q); o.task = null; o.lock = D.t + (kind === 'slide' ? a.duration : Math.min(a.duration, 0.75)); if (kind === 'pull') { D.act(v, n === 'tug-run' ? 'tugged-run' : 'shirt-pulled', { foot: m, contact: a.contact }); v.lock = D.t + a.contact + 0.35; }
  return { c: a.contact + (kind === 'pull' ? 0.22 : -0.04), fall: G.pick('queda', falls.map(([a, w]) => [a, front && /forward|roll|drama/.test(a) ? w * 0.05 : a === 'fall-back' && front ? w + 1.5 : w]), v)[0], m: -side };
}
/** Contato na área: o atacante conduz, o zagueiro chega e ele cai. Devolve quem caiu, quem chegou e a entrada. */
function* boxFoul(C) {
  const { D, d, s } = C; stage(C, 9, -1); const v0 = yield* bring(C, C.W(11.2, 3.4)), k = D.near(1 - C.t, v0.x, v0.z); D.task(k, v0.x, v0.z, V.sprint, { fn: (p, q) => { q.x = v0.x + d * 0.7; q.z = v0.z; } }); D.task(v0, d * FX(13), s * FG(3), V.jog); yield* D.until(() => dist(k, v0) < 1.5, TM(1)); const E = entrada(C, k, v0, C.r() < 0.6 ? 'slide' : 'pé'); yield E.c; return [v0, k, E];
}
function* penalty(C, shot) {
  const { D, d, s, h, B, gk, r } = C, X = d * SPOT, [v0, k, E] = yield* boxFoul(C); yield* award(C, v0.x + d * 0.6, v0.z, v0, k, E.fall, { side: E.m }, C.video || C.key === 'penalti' ? null : 'rf-penalty-run'); if (C.video) { yield 0.5; yield* video(C, 'penalty'); } if (C.key === 'penalti') { yield 0.55; if (yield* keyPlay(C, { shot })) return; } D.cam.kind = 'set'; D.cam.x = d * SPOT; D.cam.z = 0;
  const ref = D.P[REF], rs = REAL ? Math.sign(ref.z) || -s : -s, rz = REAL ? 9 : FG(4.4); /* na real o juiz fica do lado em que já está, a 9 m da marca: atravessar a área são 20 m */ D.task(ref, d * SPOT, rs * rz, V.fast, { face: { x: d * GX, z: 0 } }); D.returnBall(X, 0); clearBox(C, { x: X, z: 0 }, [h]); D.task(gk, d * (GX - 0.25), 0, V.run, { face: { x: X, z: 0 } }); D.task(h, X - d * 2.6, 0.7, V.run, { face: { x: d * GX, z: 0 } }); D.closeUp(5); yield 0.7; D.at(0.4, () => { if (D.cuts?.cur || gk.out) return; const n = D.brain.G.pick('guerra', [['gk-arms', 2], ['gk-point', 1], ['gk-ready', 1.4]], gk)[0]; gk.lock = D.t + Math.min(1.6, D.act(gk, n, { side: r() < 0.5 ? 1 : -1 }).duration); }); clearBox(C, { x: X, z: 0 }, [h]);
  yield* D.until(() => !B.fl && hyp(h.x - X + d * 2.6, h.z - 0.7) < 0.7 && D.P.every((p) => p.t > 1 || p.out || p.gk || p === h || p.x * d < (REAL ? BOX_X + 0.3 : 11.3) || Math.abs(p.z) > BOX_Z), TM(2)); const q = { v: 17, ...shot }; gk.lock = 0; yield* bate(C, q.y > FY(1.5) ? ['pen-power-3', 'pen-power'] : ['pen-placed', 'pen-placed-2', 'pen-low', 'pen-power-3', 'pen-stutter'], { x: X, z: 0 }, q, () => { gk.task = null; }, [], { x: d * FX(13.4), z: rs * (REAL ? rz : FG(4.6)) });
}

// ---------- Faltas, cartões, lesão ----------
function* foul(C) {
  const { D, t, d, h, ev, kind, B, r } = C, ref = D.P[REF], v = 1 - t, dv = -d, dissent = kind === 'dissent', o = dissent ? D.near(t, B.x, B.z, [h]) || h : h; if (REAL) { const n0 = D.cam.cut; yield* closeIn(C, { x: clamp(o.x + dv * 4, -FX(9), FX(9)), z: clamp(o.z, -FZ(8), FZ(8)) }, null, v, dv); const q = B.owner; if (D.cam.cut !== n0 && q && q.t === v && o.lock <= D.t) { const k = o.task; D.place(o, clamp(q.x + dv * 7, -FX(15), FX(15)), clamp(q.z + (q.z > 0 ? -2.5 : 2.5), -FZ(10), FZ(10)), Math.atan2(q.x - o.x, q.z - o.z)); o.task = k; } } /* no corte, quem vai fazer a falta aparece na frente de quem leva a bola */ let c = yield* acquire(D, v, TM(4));
  // A vítima conduz para longe da área defendida por quem faz a falta; o infrator chega.
  const far = hyp(o.x - c.x, o.z - c.z); if (c.gk || far > NEARBY) { const m = D.near(v, o.x, o.z, [c]) || c; if (m !== c) { D.passTo(c, clamp(m.x, -FX(9), FX(9)), clamp(m.z, -FZ(8.5), FZ(8.5)), { to: m }); yield () => !D.pending; D.task(o, clamp(m.x, -FX(9), FX(9)), clamp(m.z, -FZ(8), FZ(8)), V.sprint, { stop: 1.5 }); yield* got(D, m, 2.4); c = m; } } if (B.owner !== c && B.owner?.t === v) c = B.owner;
  const quickRun = kind === 'tactical', behind = kind === 'late' || kind === 'shirt-pull' || kind === 'tactical' ? -1 : 1, tx = clamp(c.x + dv * (quickRun ? (REAL ? 8 : 4.5) : 1.8), -FX(9.2), FX(9.2)), tz = clamp(c.z + (o.z - c.z) * 0.25, -FZ(8.5), FZ(8.5)); D.task(c, tx, tz, quickRun ? V.run : V.jog); D.task(o, c.x, c.z, V.sprint, { fn: (p, q) => { q.x = c.x + (behind < 0 ? -dv * 0.8 : dv * 0.9); q.z = c.z + (behind < 0 ? 0.25 : 0); q.stop = 0.1; } });
  const how = kind === 'slide' || kind === 'studs-up' || (kind === 'hard-foul' && r() < 0.5) || (kind === 'late' && r() < 0.3) ? 'slide' : kind === 'shirt-pull' || (kind === 'tactical' && r() < 0.5) ? 'pull' : kind === 'midfield-clash' ? 'clash' : 'pé'; yield* D.until(() => dist(o, c) < (how === 'slide' ? 1.8 : 1.15), TM(2.6)); const E = entrada(C, o, c, how); yield E.c;
  const X = clamp(c.x, -FX(10.5), FX(10.5)), Z = clamp(c.z, -FZ(9), FZ(9)); yield* award(C, X + dv * 0.9, Z + 0.4, c, o, E.fall, { side: E.m }); D.cam.kind = 'card'; D.cam.x = X; D.cam.z = Z; D.setRestart('free-kick', v, X, Z); ev.type === 'foul' || gather(C, X, Z, [h, c, o]); D.actors.lookAt(o.i, ref.x, ref.z); if (REAL && !o.task) D.task(o, o.x, o.z, V.walk, { face: ref, stop: 1 }); /* na real a posição dele no bloco fica longe: sem isto ele vai embora e o juiz corre atrás */
  if (ev.type === 'foul') { D.at(0.35, () => { if (o.lock < D.t + 0.3) o.lock = D.t + Math.min(1.8, D.act(o, 'protest', { toward: ref }).duration); }); yield 1.25; return; }
  if (dissent) { D.task(h, X, Z, V.fast, { fn: (p, q) => { q.x = ref.x + 1.2; q.z = ref.z; q.face = ref; }, stop: 0.4 }); yield* D.until(() => dist(h, ref) < 1.8, TM(2.2)); D.act(h, 'protest'); h.lock = D.t + 1; yield 0.8; } else { }
  D.task(ref, h.x, h.z, REAL ? V.fast : V.run, { fn: (p, q) => { q.x = h.x - d * 1.4; q.z = h.z + 0.6; q.face = h; }, stop: 0.2 }); yield* D.until(() => dist(ref, h) < 2, TM(1.8)); ref.task = null; if (C.video) { C.e.settled = ev.type !== 'red'; yield* video(C, ev.type === 'red' ? 'red' : 'no-red', { h }); C.e.settled = true; if (ev.type === 'red') D.sendOff(h); yield 0.3; return; } if (D.cuts?.want('card')) { C.e.settled = ev.type !== 'red'; const X = { h, t, ev, colors: ev.type === 'red' ? (kind === 'second-yellow' ? ['yellow', 'red'] : ['red']) : ['yellow'] }; yield* D.cuts.run('card', X); C.e.settled = true; if (ev.type === 'red') D.sendOff(h); yield 0.3; return; } const show = (color) => { const a = D.act(ref, 'card', { color, toward: { x: h.x, z: h.z } }); ref.lock = D.t + a.duration; D.at(a.contact, () => { D.emit('card', { side: side(t), color }); D.onCrowd?.('card', { side: side(t), color }); }); return a; };
  if (ev.type === 'red' && kind === 'second-yellow') { const a = show('yellow'); yield a.contact + 0.55; }
  const a = show(ev.type === 'red' ? 'red' : 'yellow'); yield a.contact + 0.35; if (ev.type === 'red') { D.act(h, 'lament'); h.lock = D.t + 0.5; yield 0.5; h.lock = 0; C.e.settled = true; D.sendOff(h); D.cam.p = h; yield 1.1; } else { if (r() < 0.6) { D.act(h, 'protest'); h.lock = D.t + 0.7; } yield 0.7; }
}
function gather(C, x, z, skip, n = 4) { const { D } = C, L = D.P.filter((p) => p.t < 2 && !p.gk && !p.out && !p.leaving && !skip.includes(p)).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)).slice(0, n); L.forEach((p, i) => { const a = i / n * 5.2 + 0.7; D.task(p, x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.2, V.jog, { face: { x, z } }); }); }
function* injury(C) {
  const { D, t, d, h, kind, B } = C, ref = D.P[REF], clash = kind === 'clash' && !h.gk; let foe = null;
  if (h.gk) yield 0.3; else if (kind === 'muscle') { if (REAL && !C.close) { C.close = true; yield* closeIn(C, { x: clamp(h.x + d * 9, -FX(11), FX(11)), z: clamp(h.z * 0.8, -FZ(8), FZ(8)) }); } const c = yield* acquire(D, t, TM(3)); if (c !== h && !c.gk) { D.task(h, clamp(h.x + d * FL(5), -FX(11), FX(11)), h.z, V.sprint); yield 0.9; } else { D.task(h, clamp(h.x + d * FL(4), -FX(11), FX(11)), h.z, V.sprint); yield 0.9; } }
  else { const F = { x: clamp(h.x + d * 1.5, -FX(10), FX(10)), z: clamp(h.z, -FZ(8), FZ(8)) }; yield* bring(C, F, h); if (clash) { foe = D.near(1 - t, h.x, h.z); D.task(foe, h.x, h.z, V.sprint, { fn: (p, q) => { q.x = h.x + d * 0.8; q.z = h.z; } }); D.task(h, h.x + d * 2, h.z, V.run); yield* D.until(() => dist(foe, h) < 1.2, TM(1.8)); D.act(foe, 'tackle', { toward: h }); foe.lock = D.t + 0.6; D.emit('tackle', { x: D.sx() }); yield 0.15; } else { D.task(h, h.x + d * 1.5, h.z + 2 * (h.z > 0 ? -1 : 1), V.run); yield 0.5; } } D.stance(h, 'down');
  h.task = null; if (B.owner === h) { B.owner = null; B.roll(clamp(B.x + d * 1.5, -FX(15), FX(15)), clamp(B.z + 0.8, -FZ(9.8), FZ(9.8)), VA(0.6)); } D.noChase = true; const a = D.act(h, 'fall'); h.lock = D.t + 60; yield Math.min(1.1, a.duration * 0.8); const X = clamp(h.x, -FX(10.5), FX(10.5)), Z = clamp(h.z, -FZ(9), FZ(9));
  D.task(ref, h.x - 1.3, h.z + (h.z > 0 ? -1.3 : 1.3), V.sprint, { face: h }); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); D.cam.kind = 'card'; D.cam.x = h.x; D.cam.z = h.z; if (B.owner) { B.owner = null; B.roll(B.x + 0.4, B.z, VA(0.3)); } D.setRestart('free-kick', t, X, Z); gather(C, h.x, h.z, [h], 5); D.onCrowd?.('foul', { side: side(1 - t) });
  if (D.cuts?.want('injury')) { yield 0.7; const Y = { h, t, ev: C.ev }; yield* D.cuts.run('injury', Y); h.lock = 0; C.e.settled = true; D.sendOff(h, V.limp); if (Y.gone && h.exit) { const f = h.exit; h.exit = null; f(); } else D.stance(h, 'limp'); if (t === D.foeSide) D.at(1.2, () => D.onFoeSub?.(h)); yield 0.4; return; }
  D.at(1, () => { if (dist(ref, h) < 4) ref.lock = D.t + D.act(ref, 'rf-call-medic', { toward: h }).duration * 0.7; }); yield 1.9;
  D.stance(h, 'gait-limp'); D.act(h, 'up-limp', { foot: 1 }); yield 2.75; h.lock = 0; C.e.settled = true; D.sendOff(h, V.limp); D.stance(h, 'gait-limp'); D.cam.p = h; if (t === D.foeSide) D.at(2.2, () => D.onFoeSub?.(h)); yield 1;
}

// ---------- Vídeo, gol anulado, pênalti que não houve, arquibancada ----------
/** Consulta ao vídeo no meio da jogada. No ritmo 4× não há cena: o juiz desenha a tela, decide e segue. X.keep: quem chamou cuida da continuação. */
function* video(C, decision, X = {}) {
  const { D, t, h } = C, ref = D.P[REF], sd = side(t); if (D.cuts?.want('var')) { yield* D.cuts.run('var', { decision, t, side: sd, ev: C.ev, call: C.inc?.call, h, keep: true, ...X }); return; }
  D.noChase = true; ref.task = null; D.emit('var', { phase: 'check', decision: null, side: sd }); D.stance(ref, 'ev-screen', {}); yield 0.9; D.emit('var', { phase: 'decision', decision, side: sd }); D.stance(ref, 'play'); if (decision === 'red' || decision === 'no-red') { const color = decision === 'red' ? 'red' : 'yellow', a = D.act(ref, 'card', { color, toward: h }); yield a.contact; D.emit('card', { side: sd, color }); D.onCrowd?.('card', { side: sd, color }); yield 0.4; }
}
/** Gol que não valeu: a jogada é de gol até a rede balançar; aí sobe a bandeira ou o juiz é chamado pelo vídeo. */
function* offGoal(C, reason) {
  const { D, B, d, t, h, r } = C, pass = reason === 'offside' || r() < 0.6; if (pass) yield* boxChance(C, { u: 12.2, v: 1.6 }, 0); else yield* boxChance(C, { u: 12.4, v: 2 }); atGoal(C, 13.5, 1.6); yield 0.22; yield* strike(C, { y: FY(0.3 + r() * 0.6), z: corner(C), v: 19, gk: 'beat' }); yield* D.until(() => D.scored || B.inNet, 1);
  C.e.annulled = true; D.scored = null; D.noChase = true; D.act(h, 'celebrate', { style: 'arms' }); h.lock = D.t + 0.4; yield 0.45;
  if (D.cuts?.want('goal-off')) yield* D.cuts.run('goal-off', { reason, t, side: side(t), h, ev: C.ev });
  else { const a = D.P[d > 0 ? AS1 : AS2]; if (reason === 'var') yield* video(C, 'goal-off'); else { D.act(a, 'flag', {}); a.lock = D.t + 2; } D.act(D.P[REF], 'whistle'); D.emit('whistle', { kind: 'foul' }); D.onCrowd?.('miss', { side: side(t) }); D.act(h, 'lament'); h.lock = D.t + 1; yield 0.8; }
  D.scored = null; if (D.restart?.type !== 'free-kick') D.setRestart('free-kick', 1 - t, d * FX(12.4), -FG(1.6));
}
/** Lance de área em que o pênalti não sai: o juiz manda seguir, ou o vídeo desmarca. */
function* noPenalty(C) {
  const { D, B, d, t, inc, video: tv } = C, ref = D.P[REF], [v0, k, E] = yield* boxFoul(C), given = inc.call === 'penalty', near = () => D.sides[t].filter((p) => !p.gk && !p.out && p !== v0).sort((a, b) => dist(a, ref) - dist(b, ref)).slice(0, 2);
  if (given) { yield* award(C, v0.x + d * 0.6, v0.z, v0, k, E.fall, { side: E.m }); yield 0.5; } else { v0.lock = D.t + D.act(v0, E.fall, { side: E.m }).duration; v0.task = null; B.owner = null; B.roll(d * FX(15), v0.z * 0.4, VA(1.2)); D.emit('tackle', { x: D.sx() }); D.noChase = true; D.task(ref, v0.x - d * 2.6, v0.z + 1, V.sprint, { face: v0 }); D.at(0.35, () => { D.act(ref, 'advantage'); }); D.cam.kind = 'box'; D.cam.x = d * FX(12.4); D.cam.z = 0; D.onCrowd?.('miss', { side: side(t) }); yield 0.7; for (const p of near()) { D.task(p, ref.x - d * 1.2 + (D.rand() - 0.5), ref.z + (D.rand() - 0.5) * 2, V.fast, { face: ref, stop: 0.6 }); D.at(0.6, () => { D.act(p, 'protest', { toward: ref }); p.lock = D.t + 1.2; }); } yield 1.3; }
  if (tv) yield* video(C, given ? 'no-penalty' : 'confirmed'); D.clearTasks(); D.noChase = false; D.setRestart('goal-kick', 1 - t, d * FX(14.2), GKICK);
}
/** Briga entre dois (event.kind 'fight:*', contrato seção 24): cena própria. Em 4× ou com as cenas desligadas, os dois se estranham ali mesmo, e o juiz mostra o vermelho. */
function* fight(C) {
  const { D, ev, t, h } = C, inc = ev.incident || {}, ref = D.P[REF], reds = (inc.cards || []).filter((c) => c.color === 'red'), out = new Set([h]); for (const c of reds) { const p = D.cuts?.M.person?.(c.side === 'away' ? 1 : 0, c.playerId, c.playerName); if (p) out.add(p); }
  if (D.pending) yield () => !D.pending; D.noChase = true;
  if (D.cuts?.want('clash')) yield* D.cuts.run('clash', { ev, inc, h, t });
  else {
    const foe = [...out].find((p) => p.t !== t) || D.near(1 - t, h.x, h.z), X = clamp(h.x, -FX(10), FX(10)), Z = clamp(h.z, -FZ(8), FZ(8)); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); if (foe) { D.task(foe, h.x, h.z, V.sprint, { fn: (p, q) => { q.x = h.x + (p.x > h.x ? 0.8 : -0.8); q.z = h.z; q.face = h; }, stop: 0.2 }); yield* D.until(() => dist(foe, h) < 1.2, TM(1.6)); D.act(foe, 'protest', { toward: h }); D.act(h, 'protest', { toward: foe }); }
    gather(C, X, Z, [h, foe]); yield 0.6; for (const c of reds) { const a = D.act(ref, 'card', { color: 'red', toward: h }); yield Math.min(0.5, a.contact); D.emit('card', { side: c.side, color: 'red' }); D.onCrowd?.('card', { side: c.side, color: 'red' }); yield 0.25; } D.setRestart('free-kick', 1 - t, X, Z);
  }
  C.e.settled = true; D.noChase = false; for (const p of out) D.sendOff(p); yield 0.3;
}
/** Ocorrência de arquibancada (event.type 'incident'). A que para o jogo é cena de confusão; a que é festa ou protesto é cena de torcida. */
function* crowdEvent(D, ev) {
  const inc = ev.incident || {}, kind = String(ev.kind || inc.kind || '').replace('crowd:', ''), stops = ['brawl', 'objects', 'invasion'].includes(kind) || (kind === 'flares' && inc.stops > 0), name = stops ? 'trouble' : 'crowd'; if (D.pending) yield () => !D.pending;
  if (D.cuts?.want(name)) { yield* D.cuts.run(name, { kind, side: ev.side, ev }); return; }
  const M = D.cuts?.M, i = { side: ev.side }; if (kind === 'brawl') { M?.stage('brawl', { on: true, ...i }); D.at(0.3, () => M?.stage('police')); } else if (kind === 'flares') M?.stage('flares', { ...i, dur: 5 }); if (stops) { D.act(D.P[REF], 'whistle'); D.emit('whistle', { kind: 'foul' }); D.cam.kind = 'wide'; } yield stops ? 1.6 : 0.3; if (kind === 'brawl') M?.stage('brawl', { on: false }); D.cam.kind = 'play';
}

// ---------- Comemoração, entrada, apitos ----------
export function* celebrate(D, h, e) {
  const t = h.t, d = D.dir(t), r = D.rand; D.emit('goal', { side: side(t), x: D.sx() }); D.onCrowd?.('goal', { side: side(t), x: d }); D.scene = 'goal'; D.goalAt = D.t; D.noChase = true; const f = D.crowdSpot(t), K = f ? { x: clamp(f.x, -FX(13.5), FX(13.5)), z: clamp(f.z, -BZ - 0.2, BZ + 0.2) } : { x: d * FX(11.5), z: -BZ }; if (REAL) { if (hyp(K.x - h.x, K.z - h.z) > 24) { K.x = d * Math.min(GX - 3, Math.abs(h.x) + 9); K.z = clamp(h.z + (h.z > 0 ? 14 : -14), -BZ, BZ); } } else if (hyp(K.x - h.x, K.z - h.z) > 13) { K.x = d * 12; K.z = -BZ; }   // torcida longe: corre para a beira do campo mais perto da câmera de fundo
  if (D.cuts?.want('goal')) { D.setRestart('kickoff', 1 - t, 0, 0); if (e?.hold) { D.cam.kind = 'shot'; D.cam.shot = e.hold; } else { D.cam.kind = 'box'; D.cam.x = d * FX(12.4); } h.lock = Math.min(h.lock, D.t + 0.25); D.task(h, K.x, K.z, V.fast, { stop: 0.3 }); for (const p of D.sides[t]) if (p !== h && !p.gk && !p.out && !p.leaving) { D.task(p, h.x + (p.x - h.x) * 0.4, h.z + (p.z - h.z) * 0.4, V.run); if (p.lock < D.t && dist(p, h) < (REAL ? 18 : 9)) D.act(p, 'celebrate', { style: 'arms' }); } D.sides[1 - t].forEach((p, i) => { p.task = null; if (p.lock < D.t && i % 2 === 0 && !p.out) { D.act(p, 'lament'); p.lock = D.t + 1.4; } }); const c = D.P[COACH + t]; if (!c.out) D.act(c, 'celebrate', { style: 'fist' }); yield* D.cuts.run('goal', { h, ev: e?.ev, t }); return; }
  const st = ['arms', 'knees', 'fist', 'point'][Math.floor(r() * 4)], edge = FZ(st === 'knees' ? 7 : 9.8); if (Math.abs(K.z) > edge) K.z = Math.sign(K.z) * edge; if (st === 'knees') K.x = clamp(K.x, -FX(11.5), FX(11.5));
  D.setRestart('kickoff', 1 - t, 0, 0); D.cam.kind = 'celebrate'; D.cam.p = h; h.lock = Math.min(h.lock, D.t + 0.25); D.task(h, K.x, K.z, V.fast, { stop: 0.3 }); const ref = D.P[REF]; D.task(ref, 0, -3, V.jog);
  const L = D.sides[t].filter((p) => p !== h && !p.gk && !p.out && !p.leaving).sort((a, b) => dist(a, h) - dist(b, h)), foes = D.sides[1 - t].filter((p) => !p.out && !p.leaving); foes.forEach((p, i) => { p.task = null; if (p.lock < D.t && i % 3 === 0) { D.act(p, 'lament'); p.lock = D.t + 1.2; } const s = D.brain.kickoffSpot(p, {}); D.task(p, p.x + (s.x - p.x) * 0.5, p.z + (s.z - p.z) * 0.5, V.walk, { stop: 0.6 }); });
  const dx = K.x - h.x, dz = K.z - h.z, l = hyp(dx, dz) || 1, ax = dx / l, az = dz / l; L.forEach((p, i) => { if (i < 5) { const q = (i - 2) * 0.95; D.task(p, K.x - ax * (1 + Math.abs(i - 2) * 0.25) - az * q, K.z - az * (1 + Math.abs(i - 2) * 0.25) + ax * q, V.sprint * 0.95, { stop: 0.25, face: null }); } else D.task(p, clamp(K.x * 0.55 - i * 0.6, -FX(11), FX(11)), clamp(K.z * 0.35 + (i % 3) * 1.8, -FZ(8), FZ(8)), V.jog); });
  const g = D.gk(t); if (g) { D.at(0.4, () => { D.act(g, 'celebrate', { style: 'fist' }); }); } const T0 = D.t; yield* D.until(() => hyp(h.x - K.x, h.z - K.z) < 1.5, TM(1.9)); if (h.lock < D.t) { D.act(h, 'celebrate', { style: st, toward: { x: K.x * 1.2, z: K.z * 1.6 } }); h.lock = D.t + 1.6; }
  D.at(0.7, () => { D.cam.kind = 'crowd'; D.cam.side = t; }); for (const p of L.slice(0, 5)) D.at(0.35 + r() * 0.7, () => { if (p.lock < D.t && dist(p, h) < (REAL ? 9 : 5)) { D.act(p, 'celebrate', { style: ['arms', 'fist', 'point'][Math.floor(r() * 3)], toward: { x: K.x, z: K.z * 1.5 } }); p.lock = D.t + 1.2; } });
  yield Math.max(0.5, (REAL ? 5.6 : 4.3) - (D.t - T0)); if (e && D.replay) { D.replay.want = true; yield () => !D.replay.want; }
  D.clearTasks(); D.noChase = false; D.cam.kind = 'play'; D.cam.p = null;
}
/** Os dois times perfilados no meio-campo, de frente para a câmera. */
export function* lineup(D) {
  D.scene = 'lineup'; D.cam.kind = 'lineup'; for (const p of D.P) { if (p.out || p.i > AS2) continue; if (p.t === 2) { const x = { [REF]: 0, [AS1]: 0.95, [AS2]: -0.95 }[p.i]; D.place(p, x, 0.4, 0); } else { const s = D.dir(p.t) > 0 ? -1 : 1, k = p.i % 11; D.place(p, s * (2.1 + k * 0.95), 0.4, 0); } D.stance(p, 'lineup'); } D.ball.put(0, 1.3); D.ball.dead = true; for (const p of D.P) if (!p.out && p.i <= AS2) p.task = { x: p.x, z: p.z, speed: 0, face: { x: p.x, z: 20 }, turn: true }; D.setRestart('kickoff', 0, 0, 0); D.restart.whistle = true; D.poss = 0; D.brain.reset(); yield 2.5;
}
function* kickoff(D, ev) {
  D.veil?.(false);
  if ((ev.minute || 0) < 1 && D.cuts?.want('entrance')) { yield* D.cuts.run('entrance', { ev }); D.kickPositions(); } else if ((ev.minute || 0) < 1) { if (D.scene !== 'lineup') yield* lineup(D); else yield 0.1; D.emit('entrance', {}); D.onCrowd?.('entrance'); D.cam.kind = 'lineup'; yield 2.4; for (const p of D.P) if (!p.leaving) { D.stance(p, p.gk ? 'keeper' : 'play'); p.task = null; } D.cam.kind = 'play'; D.scene = 'play'; }
  if (D.restart?.type !== 'kickoff') D.setRestart('kickoff', ev.side === 'away' ? 1 : 0, 0, 0); D.restart.whistle = true; yield* D.takeRestart({ quick: (ev.minute || 0) > 0 }); yield 0.7;
}
function* whistleEnd(D, ev) {
  if (ev.type === 'halftime' && D.cuts?.want('halftime')) { D.over = 'halftime'; D.scene = 'over'; D.cam.kind = 'wide'; const B = D.ball; if (B.owner) { B.owner = null; B.roll(B.x + 0.5, B.z, 0.3); } yield* D.cuts.run('halftime', { ev }); return; }
  const ref = D.P[REF], end = ev.type === 'fulltime', s = ev.score || [0, 0], winner = s[0] > s[1] ? 'home' : s[1] > s[0] ? 'away' : null; D.act(ref, end ? 'rf-full-time' : 'whistle', end ? { contact: 0.6 } : {}); D.emit('whistle', { kind: end ? 'end' : 'half' }); D.emit(ev.type, end ? { winner } : {}); D.onCrowd?.(ev.type, { winner }); D.scene = 'over'; D.over = ev.type; D.cam.kind = 'wide'; D.noChase = true; const B = D.ball; if (B.owner) { B.owner = null; B.roll(B.x + 0.5, B.z, 0.3); }
  for (const p of D.P) if (!p.out && !p.leaving && p.t < 2) { const w = winner && (winner === 'home') === (p.t === 0); if (end) { D.at(D.rand() * 0.8, () => { D.act(p, w ? 'celebrate' : winner ? 'lament' : 'clap', { style: 'arms' }); p.lock = D.t + 1.3; }); D.task(p, p.x * 0.7, p.z * 0.7, V.walk); } else D.task(p, clamp(p.x * 0.35, -FX(5), FX(5)), -(BZ - 1.1) + (p.i % 11) * 0.35, V.walk * 1.2); } D.task(ref, 0, 0, V.walk); yield end ? (D.cuts?.want('fulltime') ? 0.9 : 2.6) : 1.4;
  if (end && ev.incident?.kind === 'fight:final' && D.cuts?.want('melee')) yield* D.cuts.run('melee', { ev, inc: ev.incident });   // o tempo fecha antes de os times descerem
}
