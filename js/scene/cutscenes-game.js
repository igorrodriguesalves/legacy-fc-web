// As outras cenas: entrada em campo, substituição, festa da torcida, cartão, atendimento, intervalo e fim de jogo.
import { GX, BZ, V, R, FL, X as FX, Z as FZ, REF, AS1, AS2, COACH, DOC, AUX, AUX2, FAN, clamp, hyp } from './director/const.js';
import { shot, close, low, fans, aerial, dolly } from './director/shots.js';
import { sectorOf } from './cutscenes-events.js';
import { clearPath, RITES } from './cutscenes-party.js';
import { kids, dismiss } from './cutscenes-party-rites.js';
/** Saída de campo pelo túnel (matchday-walk.js): opcional. Sem ela, as cenas terminam com os times no gramado. */
const WALK = await import('./matchday-walk.js').catch((e) => { console.warn('Cenas sem a saída de campo:', e?.message || e); return null; });

const PI = Math.PI, side = (t) => (t ? 'away' : 'home'), ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const mid = (a, b) => { const q = { x: 0, z: 0 }; return () => { q.x = (a.x + b.x) / 2; q.z = (a.z + b.z) / 2; return q; }; };

// ---------- Entrada em campo ----------
export function* entrance(S) {
  const { D, M } = S, B = D.ball, ref = D.P[REF]; D.scene = 'lineup'; D.setRestart('kickoff', 0, 0, 0); D.restart.whistle = true; D.poss = 0; D.noChase = true; S.benches();
  // Fila indiana dos dois times: sai do túnel (ou do portão) do estádio e segue pela beira do campo, juiz na frente com a bola debaixo do braço.
  const v = V.walk * 1.12, z0 = -BZ + 0.35, K = M.tunnel || { x: -(GX + 1.4), z: -(BZ + 1.2), ry: 0.95, kind: 'corner', w: 2 }, e = K.x > 0 ? -1 : 1, files = [S.team(0, true), S.team(1, true)], walk = path(S, K, e, v), file = (x) => { walk.reset(); files.forEach((L, t) => L.forEach((p, i) => walk.put(p, x * e, 1.5 + i * 1.02, z0 + t * 1.15, t * 1.15 - 0.55))); [REF, AS1, AS2].forEach((i, k) => walk.put(D.P[i], x * e, [0, 0.75, 0.75][k], z0 + 0.55 + [0, 0.75, -0.75][k], [0, 0.75, -0.75][k])); D.give(ref, 'hand'); D.poss = 0; const h = D.actors.handPoint(ref.i, D.v); B.x = h.x; B.y = h.y; B.z = h.z; };
  file(-FX(8.5)); D.warm(0.3); S.cut(aerial(M.my ? -1 : 1, M.aspect < 1 ? { w: 24, y: -1 } : {})); if (!S.full) M.dog('look');
  D.at(0.12, () => { D.emit('entrance', {}); D.onCrowd?.('entrance'); }); yield S.T(2.9, 2.2);   // foguetório com os times pisando no gramado, e tempo para ver
  if (S.full) {
    M.dog('cross', e); file(-2.2); D.warm(0.6); S.cut(low(D, { get x() { return ref.x - 0.9 * e; }, z: z0 + 0.55, vx: v * e, vz: 0 }, e * (PI / 2 - 0.55), { fix: true, d: 9, h: 0.95, w: 2.1, t: 1.7, lead: 0, y: 1.15, clip: 0.3, skip: D.P, move: { az: -0.03 * e } })); yield 2.1;
    // Perfilados, de frente para a câmera: travelling no rosto do time do jogador.
    walk.reset(); lineUp(S); const K = kids(S), s = D.dir(M.my) > 0 ? -1 : 1; D.warm(0.3); S.cut(dolly({ x: s * 9.6, z: 0.4 }, { x: s * 3.2, z: 0.4 }, 1.6, { from: { az: s * 0.22, d: 6.5, h: 1.3 }, w: 1.55, t: 1.45, y: 1.2, skip: D.P })); yield 1.7; dismiss(S, K);
  }
  // Um ritual por jogo, sem repetir o do jogo passado: o grito de guerra, a foto, a moeda ou a bênção.
  if (S.full) { const L = ['huddle', 'coin', 'team-photo', 'blessing'].filter((k) => k !== D.cuts.rite), k = D.cuts.rite = S.M.state?.match?.stakes?.decisive && D.cuts.rite !== 'huddle' ? 'huddle' : L[Math.floor(D.rand() * L.length)]; yield* RITES[k](S, { t: M.my }); for (const p of D.P) if (p.i <= AS2 && p.low) { D.stance(p, 'play'); p.low = false; p.lock = 0; } }
  const F = S.front(M.my); S.cut(fans(F, { d: 18, h: 2.4, w: S.wide(clamp(F.width * 0.6, 5, 8)), t: 4.4, y: 3.4, move: { w: -0.05 } })); yield S.T(1.7, 1.5);
}
/** Caminho da entrada: da boca do túnel em linha reta até a faixa da beira do campo e daí para o outro lado. Quem ainda está lá dentro só aparece na hora de sair. */
function path(S, K, e, v) {
  const { D } = S, s = Math.sin(K.ry), c = Math.cos(K.ry), deep = K.kind === 'tunnel' ? (K.len || 3) * 0.7 : K.kind === 'gate' ? 3.6 : 2.2; let turn = 0; const show = () => { for (const p of D.P) if (p.i <= AS2 && !p.out) D.actors.setActive(p.i, true); };
  return {
    reset() { turn++; show(); },
    /** p a `back` do primeiro da fila, que está em xh na faixa z; `lat` é o lugar dele na largura da boca. */
    put(p, xh, back, z, lat) {
      const k = clamp(lat * 0.75, 0.35 - K.w / 2, K.w / 2 - 0.35), ax = K.x - c * e * k, az = K.z + s * e * k, far = c > 0.25 ? (z - az) / c : 0, jx = far > 0.4 && far < 7 ? ax + s * far : ax + e * 1.6, dx = jx - ax, dz = z - az, leg = hyp(dx, dz) || 1, q = e * (xh - jx) - back, go = () => { let on = q >= 0; S.go(p, on ? (GX + 4) * e : jx, z, v, on ? {} : { fn: (a, t) => { if (on ||= hyp(a.x - jx, a.z - z) < 0.5) t.x = a.x + 2.2 * e; } }); };
      if (q >= 0) { S.put(p, jx + e * q, z, e * PI / 2, 'play'); go(); return; } const r = leg + q, at = Math.max(r, -deep), f = Math.atan2(dx, dz); S.put(p, ax + dx / leg * at, az + dz / leg * at, f, 'play'); if (r >= -deep) { go(); return; }
      S.hold(p); D.actors.setActive(p.i, false); const mine = turn; D.at((-deep - r) / v, () => { if (mine !== turn) return; D.actors.setActive(p.i, true); go(); });
    },
  };
}
function lineUp(S) { const { D } = S; for (const p of D.P) { if (p.out || p.i > AS2) continue; if (p.t === 2) S.put(p, { [REF]: 0, [AS1]: 0.95, [AS2]: -0.95 }[p.i], 0.4, 0, 'lineup'); else { const s = D.dir(p.t) > 0 ? -1 : 1; S.put(p, s * (2.1 + (p.i % 11) * 0.95), 0.4, 0, 'lineup'); } S.hold(p, { x: p.x, z: 20 }); } D.ball.put(0, 1.3); D.ball.dead = true; }
entrance.end = (S) => { const { D } = S; for (const p of D.P) if (p.i <= AS2 && !p.out) D.actors.setActive(p.i, true); D.scene = 'play'; D.kickPositions(); S.M.dog('rest'); };

// ---------- Substituição ----------
export function* substitution(S, X) {
  const { D, M } = S, inn = X.inn, B = D.ball, t = X.t ?? M.my, big = M.level >= 2, tx = big ? 0.2 : t ? 5.4 : -5.4 /* na várzea a charanga ocupa o meio da beira */, tz = -BZ - 0.72, led = M.level >= 3, coach = S.extra(COACH + t, 'coach', t); let out = X.outp;
  S.benches(coach); stop(S); S.officials(tx > 0.5 ? -8.5 : 8.5); const holder = big ? S.extra(AUX, 'fourth') : coach;
  if (big) S.put(coach, tx - 2.7, tz - 0.05, 0.3, 'play'); S.put(holder, tx - 0.75, tz, 0, 'play'); S.hold(holder, { x: tx - 0.75, z: 9 }); M.prop(holder.i, 'board', { out: X.out?.number || 0, in: X.in?.number || 0, led }); S.put(inn, tx + 0.45, tz, 0, 'play'); S.hold(inn, { x: tx, z: 9 });
  const lead = X.leading, from = lead ? S.T(2.6, 2.0) : S.T(4.2, 3.2), A = { x: tx + 1.5 + from * 0.45, z: tz + 0.55 + from }, M0 = { x: tx + 0.62, z: tz + 0.62 }; if (out) { S.put(out, A.x, A.z, PI, 'play'); S.hold(out, inn); }
  S.act(holder, 'raise-board', { duration: S.T(2.2, 1.5) }); S.act(inn, 'jump', { power: 0.25 }, 0.6); D.at(0.85, () => S.act(inn, 'jump', { power: 0.3 }, 0.6)); M.mood(t, 'applause');
  S.cut(low(D, { x: tx - 0.2, z: tz }, 0.28, { fix: true, d: 8, h: 1.15, w: 1.35, t: 1.4, y: 1.45, skip: [holder, inn, coach], move: { d: -0.35 } })); yield S.T(1.65, 1.05);
  // Quem sai vem trotando (ou sem pressa nenhuma, ganhando) e bate na mão de quem entra.
  M.prop(holder.i, 'none'); if (holder !== coach) S.hold(holder, inn);
  if (out) {
    S.go(out, M0.x, M0.z, lead ? V.walk * 1.05 : V.jog, { stop: 0.08, free: true }); D.warm(0.35); if (lead) S.act(out, 'applaud-high', {}, 0); S.hold(inn, out); S.cut(low(D, { x: tx + 0.75, z: tz + 1.1 }, 1.2, { fix: true, d: 9, h: 1.15, w: 1.7, t: 1.55, y: 1.15, skip: [out, inn, holder, coach], move: { az: -0.06 } }));
    yield* D.until(() => hyp(out.x - M0.x, out.z - M0.z) < 0.35, S.T(3, 2)); S.hold(out, inn); yield 0.12; const c = S.act(out, 'high-five', { toward: inn }); S.act(inn, 'high-five', { toward: out }); D.at(c.contact || 0.3, () => D.emit('clap', { x: 0 })); yield S.T(0.75, 0.5);
  } else yield 0.3;
  // Um tapinha do treinador de um lado, o pique de quem entra do outro.
  const P = S.field(clamp(X.pos?.x ?? 0, -FX(9), FX(9)), Math.max(-5, X.pos?.z ?? -3)); inn.lock = 0; S.go(inn, P.x, P.z, V.sprint, { stop: 0.4, free: true });
  if (out && S.full) { const Q = { x: coach.x + 0.8, z: coach.z + 0.35 }; if (!big) S.put(coach, tx - 1.6, tz, 0.6, 'play'); else S.hold(coach, out); Q.x = coach.x + 0.8; S.put(out, Q.x + 1.1, Q.z + 0.1, -PI / 2, 'play'); S.go(out, Q.x, Q.z, V.walk, { stop: 0.06, free: true }); S.put(inn, tx + 5, tz + 6, 0, 'play'); D.warm(0.15); D.at(0.45, () => { S.hold(out, coach); S.hold(coach, out); S.act(coach, 'hug', { toward: out }); S.act(out, 'hug', { toward: coach }); }); S.cut(low(D, mid(out, coach), 0.45, { d: 6.5, h: 1.2, w: 1.35, t: 1.35, skip: [out, coach, holder] })); yield 1.55; S.put(inn, tx + 0.5, tz + 1.4, ang(inn, P), 'play'); S.go(inn, P.x, P.z, V.sprint, { stop: 0.4, free: true }); D.warm(0.5); }
  clearPath(S, inn, P, [inn, out, coach, holder], 1.5, 1.6); S.act(inn, 'raise-crowd', {}, 0); S.cut(low(D, inn, ang(inn, P) + PI + 0.22, { fix: true, d: 4.6, h: 1.25, w: 1.4, t: 1.45, clip: 0.25, lag: 9, lead: 0 })); yield S.T(1.25, 0.85);
}
substitution.end = (S, X) => { const { D } = S, o = X.outp; if (o) { o.out = true; o.leaving = false; o.exit = null; o.task = null; D.actors.setActive(o.i, false); } if (X.inn && X.inn.z < -BZ) D.place(X.inn, X.inn.x, -BZ + 0.8, 0); resumeBall(S); };
/** Bola parada na lateral mais próxima: é quando o juiz deixa trocar. */
function stop(S) { const { D } = S, B = D.ball; D.noChase = true; if (!D.restart && !D.over) { const t = D.poss >= 0 && D.poss < 2 ? D.poss : 0, z = (Math.sign(B.z) || 1) * (BZ + 0.25); D.setRestart('throw-in', t, clamp(B.x, -FX(12), FX(12)), z); B.put(D.restart.x, z); B.dead = true; } for (const p of D.P) if (p.i <= AS2) { p.task = null; p.dt = 0; } }
function resumeBall(S) { const { D } = S; D.noChase = false; D.clearTasks(); }

// ---------- Festa da torcida ----------
/** X: { side?, kind?: 'mosaic' | 'protest' | 'flares' | 'chant' }. Com organizada no estádio, a festa é no setor dela (sectorOf). */
export function* crowd(S, X) {
  const { D, M } = S, t = X.side === 'away' ? 1 : X.side === 'home' ? 0 : M.my, F = sectorOf(S, t), s = D.rand() < 0.5 ? -1 : 1, Y = F.y, sad = X.kind === 'protest'; D.noChase = true; for (const p of D.P) if (p.t < 2 && p !== D.ball.owner) p.task = null; if (!sad) { if (X.kind === 'mosaic') M.stage('mosaic', { dur: S.T(8, 6) }); else M.show(t); M.mood(t, 'party'); } S.benches();
  if (X.kind === 'mosaic') { const N = S.front(t); S.cut(fans(N, { d: 20, h: 5, w: S.wide(9.5), t: 4.4, y: 4, back: 1, move: { w: -0.05 } })); yield S.T(2.4, 1.6); S.cut(aerial(s, { w: M.aspect < 1 ? 15 : 22, t: 11, y: 1 })); yield S.T(1.8, 1.2); return; }
  const U = (a) => ({ x: F.x + F.u[0] * a - F.n[0] * 0.3, z: F.z + F.u[1] * a - F.n[1] * 0.3 }), r = Math.min(3.4, F.width * 0.4), low0 = F.org && Y < 0.5; // os ritmistas, de ponta a ponta
  S.cut(dolly(U(-s * r), U(s * r), 1.9, { from: { az: F.a + s * 0.25, d: 9, h: 1.3 + Y * 1.35 }, clip: 0.7, w: Y ? 2.1 : 1.75, t: Y ? 1.8 : 1.5, y: 1.45 + Y })); yield S.T(1.8, 1.3);
  if (S.full && !sad) { S.slow(0.55); S.cut(fans(F, { a: s * (F.width < 8 ? 0.6 : F.org ? 3.4 : M.level < 2 ? 4.2 : 1.8), d: 10, h: 1.5 + Y * 1.2, w: 1.6, t: 1.6, y: 1.65 + Y, sway: 1.2 })); yield 0.75; S.slow(1); }
  if (sad) { const N = S.front(t); S.cut(fans(N, { d: 14, h: 2.4, w: S.wide(5.2), t: 3, y: 2.3, a: -s * 3, move: { w: -0.04 } })); yield S.T(1.5, 0.9); }
  S.cut(fans(F, { d: low0 ? 15 : 18, h: low0 ? 5.6 : 3 + Y, w: S.wide(clamp(F.width * 0.62, 5, 8.5)), t: 4.6, y: low0 ? 2.3 : 3.5 + Y * 0.5, a: F.org ? 0 : -s * 2, move: { az: s * 0.05, w: -0.05 } })); yield S.T(2, 1.5);
}
crowd.end = (S) => { S.D.noChase = false; };

// ---------- Cartão ----------
/** X: { h: punido, t, colors: ['yellow'] | ['yellow', 'red'], victim }. */
export function* card(S, X) {
  const { D, M } = S, ref = D.P[REF], { h, t } = X; let dx = h.x - ref.x, dz = h.z - ref.z, l = hyp(dx, dz) || 1; dx /= l; dz /= l; S.put(ref, h.x - dx * 1.45, h.z - dz * 1.45, Math.atan2(dx, dz), 'play'); S.hold(ref, h); S.hold(h, ref); const crew = S.near(t, h, 1), foe = S.near(1 - t, h, 1);
  crew.forEach((p) => { if (hyp(p.x - h.x, p.z - h.z) < 1.2) S.put(p, h.x - dz * 1.7, h.z + dx * 1.7, ang(p, ref)); S.hold(p, ref); }); foe.forEach((p) => { if (hyp(p.x - h.x, p.z - h.z) < 1.2) S.put(p, h.x + dz * 1.8, h.z - dx * 1.8, ang(p, h)); S.hold(p, h); });
  S.cut(close(D, ref, Math.atan2(dx, dz) + 0.6, { fix: true, d: 5.4, h: 0.75, y: 1.62, w: 1.2, t: 1.45, skip: [h], span: 0.6, depth: 0.95, move: { d: -0.3 } }));
  for (const [k, color] of X.colors.entries()) { const a = S.act(ref, color === 'red' ? 'ref-red' : 'ref-yellow', { toward: { x: h.x, z: h.z } }); yield a.contact; D.emit('card', { side: side(t), color }); D.onCrowd?.('card', { side: side(t), color }); yield k < X.colors.length - 1 ? 0.45 : S.T(0.8, 0.6); }
  const red = X.colors.at(-1) === 'red'; S.hold(h, ref); S.act(h, (red ? ['plead', 'why-me', 'shirt-face', 'ball-mime'] : ['ball-mime', 'dive-mime', 'my-bad', 'plead', 'protest'])[Math.floor(D.rand() * (red ? 4 : 5))], { toward: ref }); if (crew[0] && !red) S.act(crew[0], 'calm-down', { toward: h });
  S.cut(close(D, h, Math.atan2(-dx, -dz) - 0.5, { d: 5.6, h: 1.15, w: 1.15, t: 1.35, depth: 0.97, span: 0.8 })); yield S.T(1.35, 0.9);
  if (red && S.full) { // o caminho mais comprido do futebol: de cabeça baixa, com um companheiro do lado
    const q = crew[0], s = h.z > 0 && Math.abs(h.z) > FZ(3) ? 1 : -1, E = { x: clamp(h.x * 0.8, -FX(12), FX(12)), z: s * (BZ + 1.5) }, a = ang(h, E); h.lock = 0; clearPath(S, h, E, [h, q], 1.4, 0, true); S.st(h, 'sh-walk-sad'); h.low = true; S.go(h, E.x, E.z, V.walk * 0.85, { free: true }); if (q) { S.put(q, h.x + Math.cos(a) * 0.75 - Math.sin(a) * 0.3, h.z - Math.sin(a) * 0.75 - Math.cos(a) * 0.3, a, 'play'); S.go(q, E.x + Math.cos(a) * 0.75, E.z - Math.sin(a) * 0.75, V.walk * 0.85, { free: true }); D.at(0.5, () => S.act(q, 'clap', {}, 0)); D.at(1.6, () => { S.hold(q, h); }); } D.warm(0.4); S.cut(low(D, h, a + (E.x > h.x ? -0.75 : 0.75), { d: 7.5, w: 1.45, t: 1.45, skip: [q], lead: 0.15, sweep: { x: Math.sin(a) * 3.4, z: Math.cos(a) * 3.4 } })); yield 2.3;
  }
  if (S.full) { const mine = t === M.my, F = S.front(M.my); S.cut(fans(F, { a: F.width < 8 ? 0 : mine ? 2.5 : -2.5, d: 11, h: 1.45, w: 2, t: 1.7, y: 1.5 })); yield 0.95; }
}

// ---------- Atendimento ----------
/** X: { h, t }. Do nível 4 para cima, sai de maca. */
export function* injury(S, X) {
  const { D, M } = S, { h, t } = X, ref = D.P[REF], doc = S.extra(DOC, 'medic', t), cart = M.level >= 4, s = -1; if (hyp(h.x, h.z) > FL(17)) return; h.lock = D.t + 60; D.stance(h, 'down'); h.low = true;
  // Roda de gente do lado de lá, para a lente ver quem está no chão; a bola fica longe.
  const B = D.ball; B.owner = null; B.put(clamp(h.x + (h.x > 0 ? -4 : 4), -FX(14), FX(14)), clamp(h.z - 3.5, -(BZ - 1), BZ - 1.5)); B.dead = true; [...S.near(t, h, 2), ...S.near(1 - t, h, 2)].forEach((p, i) => { const a = PI + [-0.95, 0.75, -0.35, 1.25][i], r = 1.9 + (i % 2) * 0.35; S.put(p, h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, a + PI, i === 1 ? 'cs-hips' : 'play'); p.low = i === 1; S.hold(p, h); }); S.put(ref, h.x - 1.7, h.z + 0.2, PI / 2, 'play'); S.hold(ref, h); S.act(ref, 'call-over', { toward: { x: h.x, z: -(BZ + 3.5) } });
  if (S.full) { S.cut(low(D, h, 0.5, { d: 6.5, h: 0.8, y: 0.6, w: 1.5, t: 1.15, move: { d: -0.3 } })); yield 1.05; }
  // Balde e esponja: entra correndo.
  const Q = { x: h.x + 0.15, z: h.z + s * 0.72 }, L = S.T(5.2, 3.6), A = { x: clamp(h.x - Math.sign(h.x || 1) * L * 0.55, -(GX - 1), GX - 1), z: clamp(h.z + s * L, -BZ - 0.8, BZ - 0.5) }; S.put(doc, A.x, A.z, ang(A, h), 'play'); M.prop(doc.i, 'bucket'); S.go(doc, Q.x, Q.z, V.run, { stop: 0.1, free: true }); clearPath(S, A, Q, [doc, h], 1.5, 0, true); D.warm(0.35);
  S.cut(low(D, doc, ang(A, h) + 0.95, { route: [A, Q, 1.1], d: 9, w: 1.9, t: 1.5, skip: [h], lead: 0.35, sweep: { x: Q.x - A.x, z: Q.z - A.z } })); yield* D.until(() => hyp(doc.x - Q.x, doc.z - Q.z) < 0.35, S.T(2, 1.4));
  S.hold(doc, h); S.act(doc, cart ? 'kneel' : 'medic-spray', { duration: S.T(2.2, 1.7), toward: h }, S.T(2.2, 1.7)); yield 0.3;
  S.cut(low(D, { x: h.x, z: h.z - 0.3 }, 0.3, { d: 6, h: 0.95, y: 0.75, w: 1.5, t: 1.25, skip: [h, doc], move: { az: 0.1 } })); yield S.T(1.75, 1.2);
  if (cart) { // maca: dois maqueiros, o massagista do lado
    const a = S.extra(AUX, 'bearer'), b = S.extra(AUX2, 'bearer'), e = { x: h.x * 0.8 - Math.sign(h.x || 1), z: -BZ - 1 }, f = ang(h, e), ux = Math.sin(f), uz = Math.cos(f), v = V.walk * 1.15; M.prop(doc.i, 'none'); X.carried = true; h.lock = D.t + 60; clearPath(S, h, { x: h.x + ux * 6, z: h.z + uz * 6 }, [a, b, h, doc], 1.9, 2.4, true);
    [[a, 1.12], [b, -1.12]].forEach(([p, k]) => { S.put(p, h.x + ux * k, h.z + uz * k, f, 'cs-bearer'); S.go(p, h.x + ux * (k + 9), h.z + uz * (k + 9), v, { free: true }); }); S.put(doc, h.x - uz * 0.9, h.z + ux * 0.9, f, 'play'); S.go(doc, doc.x + ux * 9, doc.z + uz * 9, v, { free: true }); D.warm(0.4);
    const base = 0.74, c = mid(a, b), fix = () => { const q = c(); D.actors.place(h.i, q.x, q.z, f + PI); h.x = q.x; h.z = q.z; M.stretcher({ x: q.x, z: q.z, f, y: base }); }; D.stance(h, 'lie', { base, height: 0.05, fade: 0.01 }); h.low = true; X.carry = fix; fix(); S.cut(low(D, c, f + (ux > 0 ? -0.95 : 0.95), { d: 7.5, w: 1.95, t: 1.5, h: 1.3, y: 1.0, skip: [a, b, h, doc], sweep: { x: ux * 4.4, z: uz * 4.4 } })); const T = D.t + S.T(2, 1.4); yield () => { fix(); return D.t >= T; };
  } else { h.lock = 0; D.stance(h, 'limp'); S.act(h, 'get-up'); yield 1.0; const e = { x: h.x * 0.8, z: -(BZ + 1.5) }, f = ang(h, e); h.low = true; h.lock = 0; S.go(h, e.x, e.z, V.limp, { free: true }); S.hold(doc, h); doc.lock = 0; S.go(doc, e.x + 0.7, e.z, V.limp, { free: true }); if (S.full) { S.put(doc, h.x + Math.cos(f) * 0.62, h.z - Math.sin(f) * 0.62, f, 'play'); S.go(doc, e.x + Math.cos(f) * 0.62, e.z, V.limp, { free: true }); D.warm(0.3); S.cut(low(D, h, f + 0.7, { d: 7, w: 1.5, t: 1.4, skip: [doc], sweep: { x: Math.sin(f) * 1.8, z: Math.cos(f) * 1.8 } })); M.mood(t, 'applause'); yield 1.4; } }
}
injury.end = (S, X) => { const { D } = S, h = X.h; D.actors.setBase?.(h.i, null); D.stance(h, 'limp', {}); h.low = false; h.lock = 0; if (X.carried) X.gone = true; };

// ---------- Intervalo ----------
export function* halftime(S) {
  const { D, M } = S, ref = D.P[REF]; D.noChase = true; S.hold(ref, { x: ref.x, z: 20 }); S.act(ref, 'whistle'); D.emit('whistle', { kind: 'half' }); S.cut(close(D, ref, 0.35, { d: 6, h: 1.0, y: 1.5, w: 1.05, t: 1.3 })); yield S.T(0.95, 0.7);
  D.emit('halftime', {}); D.onCrowd?.('halftime', {}); if (WALK) yield* WALK.leave(S);   // os times descem pelo túnel, em grupos, e o trio de arbitragem fecha a fila
  const Q = S.full ? M.board() : null; if (Q) { const n = { x: Math.sin(Q.ry), z: Math.cos(Q.ry) }, p = S.extra(FAN, 'gandula'); S.put(p, Q.x + n.x * 0.75, Q.z + n.z * 0.75, Q.ry + PI, 'cs-reach'); S.hold(p, Q); D.warm(0.2); M.swapBoard(); S.cut(shot('board', { at: { x: Q.x, y: Q.y - 0.75, z: Q.z }, from: { az: Q.ry + 0.12, d: 8, h: 3.9 }, w: 2.4, t: 2, clip: 0.62, move: { d: -0.4 } })); yield S.T(1.5, 0.95); }
}
/** Com a folha do intervalo aberta o gramado fica vazio (matchday-break.js cuida do resto). */
halftime.end = (S) => { S.D.clearTasks(); WALK?.clear(S.D); };

// ---------- Fim de jogo ----------
/** X: { result: 'W' | 'D' | 'L', party: festa grande (acesso, título), cup: há taça (padrão: igual a party) }. */
export function* fulltime(S, X) {
  const { D, M } = S, my = M.my, ref = D.P[REF], win = X.result === 'W' || X.party, L = S.team(my, true), O = S.team(1 - my, true), F = S.front(my), [nx, nz] = F.n, [ux, uz] = F.u; D.noChase = true; D.scene = 'over'; const coach = S.extra(COACH + my, 'coach', my);
  S.benches(coach); D.ball.owner = null; D.ball.put(-8, 7.5); D.ball.dead = true; S.put(ref, 0, 0.8, 0, 'play'); clearPath(S, { x: 0, z: 0.8 }, { x: 0.6, z: 5 }, [ref], 1.3, 0, true); S.hold(ref, { x: 0, z: 20 }); S.act(ref, 'ref-end', {}); S.cut(close(D, ref, 0.2, { d: 6, h: 0.8, y: 1.5, w: 1.1, t: 1.45 })); if (S.full) yield 1.5; else yield 0.7; S.officials(10);
  if (L.length < 5) { if (WALK && !X.stay) yield* WALK.leave(S, { brief: true }); return; }   // sobrou meia dúzia depois da confusão: não há roda nem festa, descem logo
  if (!win) { yield* RITES[X.result === 'L' ? 'defeat' : 'farewell'](S, { t: my, result: X.result }); if (S.full) { M.mood(my, 'applause'); S.cut(fans(F, { a: F.width < 8 ? 0 : -2.4, d: 12, h: 1.7, w: 2.6, t: 1.9, y: 1.6, move: { d: 0.3 } })); yield 1.4; } if (WALK && !X.stay) yield* WALK.leave(S, { brief: true }); return; }
  // O abraço no meio do campo: uma roda pulando, o resto em volta; quem perdeu fica pelo chão.
  const c = { x: -1, z: -2.5 }, R = L.slice(0, 6), n = R.length, r = n * 0.125, hold = (p, st, o = {}) => { D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 30; };
  R.forEach((p, i) => { const a = i / n * PI * 2; S.put(p, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + PI); hold(p, 'sh-huddle-jump', { gap: 2 * Math.sin(PI / n) * r / 1.055 }); }); L.slice(6).forEach((p, i) => { const a = PI + (i - 2) * 0.75; S.put(p, c.x + Math.sin(a) * 2.3, c.z + Math.cos(a) * 2.0, a + PI); hold(p, ['party', 'sh-kneel', 'sh-wave-arms', 'party', 'sh-starfish'][i % 5]); });
  O.forEach((p, i) => { S.put(p, 5.6 + (i % 4) * 2.3, 4 - (i >> 2) * 2.5, -1 + i); hold(p, p.gk ? 'cs-beaten' : ['cs-hips', 'sh-sit-grief', 'sh-hands-knees', 'sh-lie-grief'][i % 4]); });
  D.warm(0.3); S.cut(low(D, c, 0.3, { fix: true, d: 8, h: 0.95, w: 1.95, t: 1.55, lead: 0, skip: L, move: { az: 0.1, d: -0.3 }, clip: 0.3 })); yield S.T(1.8, 1.1); M.show(my); M.mood(my, 'win');
  if (X.party) { if (S.full) yield* RITES.bath(S, { t: my }); if (X.cup ?? true) { yield* RITES.lap(S, { t: my }); } }
  else { // corrida para a torcida
    const K = (i) => { const k = (i - (L.length - 1) / 2) * 0.98; return S.field2(F.x + nx * (i % 2 ? 1 : 1.75) + ux * k, F.z + nz * (i % 2 ? 1 : 1.75) + uz * k); }; L.forEach((p, i) => { const q = K(i); S.put(p, clamp(q.x + nx * 6.5, -(GX - 1), GX - 1), clamp(q.z + nz * 6.5, -(BZ - 0.5), BZ - 0.5), F.a + PI, 'play'); p.low = false; S.go(p, q.x, q.z, V.fast * (0.92 + (i % 4) * 0.05), { stop: 0.15, free: true, face: null }); if (i % 3 === 0) S.act(p, i % 2 ? 'run-spin' : 'run-arms', {}, 0); D.at(1.15 + (i % 5) * 0.09, () => { hold(p, ['party', 'sh-wave-arms', 'party', 'sh-clap'][i % 4], { high: 1, fade: 0.3 }); }); }); D.warm(0.5);
    S.cut(shot('run', { at: { x: F.x + nx * 1.2, z: F.z + nz * 1.2 }, from: { az: F.a + 0.32, d: 15, h: 1.7 }, w: 3.6, t: 2.3, y: 1.6, clip: 0.25, skip: L, move: { d: -0.9 } })); yield S.T(2.3, 1.5); if (S.full && D.rand() < 0.5) yield* RITES.farewell(S, { t: my, result: 'W' });
  }
  S.cut(fans(F, { d: 18, h: 2.8, w: S.wide(clamp(F.width * 0.6, 5, 8)), t: 4.6, y: 3.5, skip: D.P, move: { w: -0.05 }, clip: X.party ? 0.3 : 0.45 })); yield S.T(1.8, 1.0); if (WALK && !X.party && !X.stay) yield* WALK.leave(S, { brief: true });   // e descem para o vestiário
}
fulltime.end = (S, X, skipped) => { const { D, M } = S; for (const k of ['cup', 'bench', 'splash', 'bottle']) M.thing(k, null); for (const p of D.P) if (p.i <= AS2 && !p.leaving) { p.lock = 0; p.task = null; p.tx = p.x; p.tz = p.z; p.ts = 0; } D.scene = 'over'; if (X.result === 'W' || X.party) for (const p of S.team(M.my, true)) D.stance(p, 'party'); D.ball.put(0, 0); WALK?.after(S, X); };
