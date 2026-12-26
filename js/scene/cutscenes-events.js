// Cenas de corte dos eventos de jogo (docs/CONTRATO.md 16.5): revisão do vídeo, confusão na arquibancada ou no campo e gol anulado.
// Mesmo padrão das outras cenas (ver cutscenes.js): roteiros que cedem segundos ou condições, S.put() só no instante de um S.cut(). Módulo puro, sem Three.js.
// O que é da arquibancada vai por M.stage(comando, dados), que é Atmosphere.stage() em crowd.js; sem ela (testes), a cena roda com posições de reserva.
import './crowd-poses.js';
import { GX, BZ, V, REF, AS1, AS2, AUX, FAN, clamp, hyp, X as FX, Z as FZ, EX, EZ, REAL } from './director/const.js';
import { shot, close, low, fans } from './director/shots.js';
import { clearPath } from './cutscenes-staging.js';

const PI = Math.PI, side = (t) => (t ? 'away' : 'home'), ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), team = (X, D) => X.t ?? (X.side === 'away' ? 1 : X.side === 'home' ? 0 : D.cuts?.M.my || 0);
const stage = (S, c, d) => S.M.stage?.(c, d) ?? null;
/** Frente do setor para a câmera: a organizada, se estiver em arquibancada; senão o meio do lado do fundo. y: altura do piso do setor. */
function stand(S, t, main = false) {
  let q = stage(S, 'front', { side: side(t), main }); if (q?.org && q.y < 0.5) q = stage(S, 'front', { side: side(t), main: true }); if (!q) return { ...S.front(t), y: 0, empty: false };
  const s = Math.sin(q.facing), c = Math.cos(q.facing); return { x: q.x, z: q.z, n: [s, c], u: [c, -s], a: q.facing, width: q.width, y: q.y, empty: q.empty, org: q.org };
}
/** A arquibancada inteira do setor, e um pedaço dela de perto. */
const wide = (S, F, o = {}) => fans(F, { d: 17, h: 2.8 + F.y * 0.7, w: S.wide(clamp(F.width * 0.56, 4.8, 7.6)), t: 4, y: 3.1 + F.y * 0.55, move: { w: -0.05 }, ...o });
const tight = (S, F, o = {}) => fans(F, { d: 11, h: 1.8 + F.y, w: 2.5, t: 1.8, y: 1.75 + F.y, a: F.width < 8 ? 0.3 : S.M.level < 2 ? 3.4 : 2.2, sway: 1, ...o });
/** Jogo parado: ninguém corre atrás da bola e ela fica quieta onde está (ou no ponto dado). */
function freeze(S, x, z) { const { D } = S, B = D.ball; D.noChase = true; B.owner = null; B.fl = null; if (x !== undefined) B.put(x, z); B.dead = true; B.isOut = false; for (const p of D.P) if (p.i <= AS2) { p.task = null; p.dt = 0; } }
/** Bola presa no quadril do juiz, que espera. */
function ballHip(S, p) { const { D } = S, was = D.poss; D.give(p, 'hand'); D.poss = was; S.st(p, 'ev-wait'); D.actors.update(1 / 30); const h = D.actors.handPoint(p.i, D.v), B = D.ball; B.x = h.x; B.y = h.y; B.z = h.z; }
/** Larga a bola que ficou na mão do juiz e devolve o jogo. */
function drop(S) { const { D } = S, B = D.ball; if (B.owner?.t === 2 || B.y > 0.6) { B.owner = null; B.put(clamp(B.x, -FX(13), FX(13)), clamp(B.z, -FZ(8), FZ(8))); } }
/** Abre espaço: quem está a menos de r do ponto e não é da cena vai para trás, longe da lente. Só junto de um corte. */
function room(S, c, r, keep) { const { D } = S; let k = 0; for (const p of D.P) { if (p.i > AS2 || (p.out && !p.leaving) || keep.includes(p) || hyp(p.x - c.x, p.z - c.z) > r) continue; const a = PI + (k % 2 ? -1 : 1) * (0.35 + k * 0.17), q = r + 0.6 + (k % 3) * 0.7; k++; S.put(p, clamp(c.x + Math.sin(a) * q, -FX(15), FX(15)), clamp(c.z + Math.cos(a) * q, -FZ(9.8), FZ(9.8)), ang({ x: c.x + Math.sin(a) * q, z: c.z + Math.cos(a) * q }, c), 'play'); S.hold(p, c); } }
/** Meia-largura de um plano de gente: no celular em pé fecha um pouco, para o assunto não ficar miúdo. */
const near = (S, w) => (S.M.aspect < 1 ? w * 0.8 : w);
const mood = (S, t, name) => stage(S, 'mood', { side: side(t), name });
/** Quem protagoniza: o jogador do evento, ou o atacante mais perto do lance. */
function star(S, X, t) { const L = S.team(t); return X.h && !X.h.out ? X.h : L.filter((p) => p.slot?.line === 'att')[0] || L[0]; }

// ---------- Revisão do vídeo ----------
/**
 * X: { decision: 'goal-off' | 'penalty' | 'red' | 'confirmed' | 'no-penalty' | 'no-red', side, call?, goal?, favors?, h?, keep? }. `side` é o time do lance: quem perde o gol,
 * quem pediu o pênalti, quem levaria o vermelho, quem vê o gol confirmado. `call: 'no-penalty'` com 'confirmed': o vídeo confirma que não foi. `favors` corrige quem saiu
 * ganhando quando não for o óbvio. keep: a jogada que chamou continua daqui (pênalti batido, comemoração do gol validado).
 */
export function* varCheck(S, X) {
  const { D } = S, ref = D.P[REF], dec = X.decision || 'confirmed', t = team(X, D), card = dec === 'red' ? 'red' : dec === 'no-red' ? 'yellow' : null, off = dec === 'goal-off' || dec === 'no-penalty' || (dec === 'confirmed' && X.call === 'no-penalty'), area = dec === 'penalty' || dec === 'no-penalty' || X.call === 'no-penalty', good = X.favors ? (X.favors === 'away' ? 1 : 0) : off || dec === 'red' ? 1 - t : t, bad = 1 - good, d = D.dir(card ? 1 - t : t), h = star(S, X, t), C = { x: clamp(d * 7, -8, 8), z: 0.8 };
  freeze(S, C.x + d * 3.4, C.z - 3); S.officials(-d * FX(11)); S.benches(); D.emit('var', { phase: 'check', decision: null, side: side(t) }); mood(S, 0, 'hush'); mood(S, 1, 'hush');
  // Mão no ouvido, e a roda em volta reclamando.
  const f = 0.2 * -d, crew = [...S.near(t, C, 2), ...S.near(1 - t, C, 2)], A = [1.45, -2.35, -1.4, 2.3]; S.put(ref, C.x, C.z, f, 'ev-ear'); S.hold(ref, { x: C.x + Math.sin(f) * 6, z: C.z + Math.cos(f) * 6 });
  room(S, C, 4.2, [ref, ...crew]); crew.forEach((p, i) => { const a = f + A[i], r = 1.5 + (i % 2) * 0.35; S.put(p, C.x + Math.sin(a) * r, C.z + Math.cos(a) * r, a + PI, 'play'); S.hold(p, ref); D.at(0.1 + i * 0.22, () => S.act(p, i === 1 ? 'clap' : 'protest', { toward: ref })); }); D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); D.warm(0.35); ref.lock = 0;
  S.cut(low(D, ref, f - d * 0.2, { fix: true, d: 7.5, h: 1.15, w: near(S, 1.75), t: 1.5, y: 1.3, skip: crew, move: { d: -0.35 } })); yield S.T(1.75, 0.8);
  // A tela desenhada no ar.
  crew.forEach((p, i) => S.put(p, C.x + [1.5, -1.6, 2.5, -2.7][i], C.z - 1.5 - (i > 1 ? 0.6 : 0), 0, i === 1 ? 'cs-hips' : 'play')); crew.forEach((p) => S.hold(p, ref)); S.st(ref, 'ev-screen', {}); stage(S, 'screen', { x: ref.x + Math.sin(f) * 0.56, y: 1.13, z: ref.z + Math.cos(f) * 0.56, ry: f });
  S.cut(low(D, ref, f + d * 0.16, { fix: true, d: 6, h: 1.35, w: near(S, 1.3), t: 1.25, y: 1.4, skip: crew, move: { d: -0.2 } })); yield S.T(1.5, 0.95); stage(S, 'screen', null);
  // Estádio em suspense.
  const H = stand(S, 0), G = stand(S, good), L = stand(S, bad); if (!H.empty && S.mode < 2) { S.cut(tight(S, H, { w: S.wide(3.4), t: 2.1, d: 12, move: { d: -0.35 } })); yield S.T(1.3, 0.6); }
  // No monitor, na beira do campo, com o quarto árbitro segurando a fila.
  const mx = d * 4.5, mz = -BZ - 0.72, four = S.extra(AUX, 'fourth'); stage(S, 'monitor', { x: mx, z: mz, ry: 0 }); S.put(ref, mx - 0.12, mz + 0.98, PI, 'ev-peek'); S.hold(ref, { x: mx, z: mz - 3 }); S.put(four, mx - d * 1.75, mz + 1.15, 0.3 * -d, 'ev-calm'); S.hold(four, { x: mx - d * 2.4, z: 4 }); crew.forEach((p, i) => { S.put(p, mx - d * (2.3 + i * 0.85), mz + 2.9 + (i % 2) * 0.7, PI, i % 2 ? 'cs-hips' : 'play'); S.hold(p, ref); });
  D.warm(0.25); S.cut(low(D, { x: mx - d * 0.35, z: mz + 0.55 }, d * 0.62, { fix: true, d: 7, h: 1.65, w: near(S, 1.7), t: 1.45, y: 1.2, skip: [ref, four, ...crew], move: { d: -0.45 } })); yield S.T(2.0, 0.95);
  // Volta e decide.
  const spot = { x: d * FX(12.6), z: 0 }, P = area ? { x: d * FX(10.3), z: -1.5 } : C, look = dec === 'penalty' ? spot : card ? h : off ? { x: P.x, z: 20 } : { x: -d * 6, z: 0.2 }; S.used.add(AUX); S.put(four, FX(9) * -d, -BZ - 0.8, 0, 'play');
  S.put(ref, P.x - d * 1.7, P.z - 1.2, ang({ x: P.x - d * 1.7, z: P.z - 1.2 }, P), 'play'); S.go(ref, P.x, P.z, V.run, { stop: 0.08, free: true }); const win = [...S.near(good, P, 2)], lose = [...S.near(bad, P, 2)].filter((p) => p !== h); if (card) { S.put(h, P.x + d * 1.45, P.z + 0.1, -d * PI / 2, 'play'); S.hold(h, ref); }
  room(S, P, 3.6, [ref, h, ...win, ...lose]); win.forEach((p, i) => { S.put(p, P.x - d * (1.6 + i * 0.7), P.z - 1.5 - i * 0.5, d * PI / 2, 'play'); S.hold(p, ref); }); lose.forEach((p, i) => { S.put(p, P.x + d * (card ? 2.6 : 1.9 + i * 0.6), P.z - 1.4 - i * 0.7, -d * PI / 2, 'play'); S.hold(p, ref); });
  D.warm(0.12); S.cut(low(D, P, -d * 0.12, { fix: true, d: 8.5, h: 1.15, w: near(S, 2.1), t: 1.6, y: 1.25, skip: [ref, h, ...win, ...lose], move: { d: -0.4 } })); yield* D.until(() => hyp(ref.x - P.x, ref.z - P.z) < 0.25, 0.9); S.hold(ref, look); yield 0.12;
  let c = 0.2; if (card) c = S.act(ref, 'card', { color: card, toward: { x: h.x, z: h.z } }).contact; else S.st(ref, off ? 'ev-nogoal' : 'ev-point', { low: dec === 'penalty' }); yield c;
  D.emit('whistle', { kind: 'foul' }); D.emit('var', { phase: 'decision', decision: dec, side: side(t) }); if (card) D.emit('card', { side: side(t), color: card }); const big = !card && X.call !== 'no-penalty'; mood(S, good, big ? 'goal' : 'relief'); mood(S, bad, big ? 'gutted' : 'boo');
  win.forEach((p, i) => D.at(0.08 + i * 0.16, () => S.act(p, 'celebrate', { style: i ? 'arms' : 'fist' }))); lose.forEach((p, i) => D.at(0.1 + i * 0.2, () => S.act(p, i ? 'protest' : 'lament', { toward: ref }))); if (card) D.at(0.15, () => S.act(h, dec === 'red' ? 'lament' : 'clap')); yield S.T(1.45, 0.95); if (X.goal) return; // a festa vem na cena do gol
  // Uma arquibancada explode, a outra murcha.
  if (!G.empty) { S.cut(wide(S, G)); yield S.T(1.5, 1.0); } if (S.full && !X.keep && !L.empty) { S.cut(tight(S, L, { w: S.wide(3), t: 2 })); yield 1.05; }
}
varCheck.end = (S, X) => {
  const { D } = S, t = team(X, D), d = D.dir(t); stage(S, 'clear'); for (const p of D.P) if (p.i <= AS2) p.lock = Math.min(p.lock, D.t + 0.2); D.clearTasks(); if (X.keep) { D.noChase = true; return; } D.noChase = false; if (D.over) return;
  if (X.decision === 'goal-off') D.setRestart('free-kick', 1 - t, d * EX(12.2), -1.5); else if (X.decision === 'confirmed' && X.goal) D.setRestart('kickoff', 1 - t, 0, 0); else if (!D.restart) D.setRestart('free-kick', X.decision === 'penalty' ? t : 1 - t, clamp(D.ball.x, -FX(10), FX(10)), clamp(D.ball.z, -FZ(8), FZ(8)));
};

// ---------- Confusão ----------
/** X: { kind: 'brawl' | 'objects' | 'invasion' | 'flares', side }. `side`: de que torcida saiu. Vista de longe, em tom de notícia: ninguém cai, ninguém se machuca. */
export function* trouble(S, X) { const { D } = S, k = String(X.kind || 'brawl').replace('crowd:', ''); X.what = KINDS[k] ? k : 'brawl'; D.emit('incident', { kind: `crowd:${X.what}`, side: side(team(X, D)), phase: 'start' }); X.told = true; S.benches(); yield* KINDS[X.what](S, X, team(X, D)); }
trouble.end = (S, X) => {
  const { D } = S; if (X.told) D.emit('incident', { kind: `crowd:${X.what}`, side: side(team(X, D)), phase: 'end' }); stage(S, 'clear'); if (X.what === 'brawl') stage(S, 'brawl', { on: false }); D.clearTasks(); D.noChase = false; const B = D.ball; drop(S); B.dead = false; if (D.over || X.keep) return;
  if (!D.restart) D.setRestart('free-kick', D.poss === 1 ? 1 : 0, clamp(B.x, -FX(10), FX(10)), clamp(B.z, -FZ(8), FZ(8)));
};
const KINDS = {
  *brawl(S, X, t) {
    const { D, M } = S, ref = D.P[REF], q = stage(S, 'brawl', { on: true, side: side(t) }), F0 = S.front(M.my), Z = q ? { x: q.x, z: q.z, n: q.n, u: q.u, a: q.facing, y: q.y, top: q.top, width: q.width } : { ...F0, y: 0, top: 0 }, mid = (Z.y + Z.top) / 2, deep = Z.top - Z.y; freeze(S);
    // De longe: abre-se um clarão entre as duas torcidas.
    S.cut(fans(Z, { d: 18, h: 3.4 + mid, w: S.wide(7.4), t: 3.6 + deep * 0.3, y: 1.5 + mid, back: 1, move: { w: -0.06 } })); D.at(0.8, () => { D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); }); yield S.T(2.3, 1.5); stage(S, 'police');
    // Jogo parado: o juiz guarda a bola, os capitães pedem calma.
    const E = S.field(clamp(Z.x + Z.n[0] * 9, -FX(10), FX(10)), clamp(Z.z + Z.n[1] * 8, -FZ(5.5), FZ(5.5))), a = 0.25, P = [0, 1].map((k) => S.near(k, E, 2)); S.put(ref, E.x, E.z, a, 'play'); S.hold(ref, null); ballHip(S, ref);
    P.forEach((L, k) => L.forEach((p, i) => { const s = k ? 1 : -1; S.put(p, E.x + s * (1.3 + i * 1.15), E.z - 0.5 - i * 0.55, s * -0.5, i ? 'cs-hips' : 'ev-calm'); S.hold(p, i ? { x: Z.x, z: Z.z } : null); })); D.warm(0.2);
    S.cut(low(D, { x: E.x, z: E.z - 0.2 }, a, { fix: true, d: 9, h: 1.2, w: near(S, 2.3), t: 1.6, y: 1.2, skip: [ref, ...P.flat()], ball: true, move: { d: -0.35 } })); yield S.T(1.6, 0.9);
    // O cordão sobe pelo clarão, escudo contra escudo.
    S.cut(fans(Z, { d: 13, h: 2.6 + mid, w: S.wide(4.8), t: 2.5 + deep * 0.3, y: 1.15 + mid, back: 0.8, az: 0.12, move: { d: -0.4 } })); yield S.T(2.3, 1.5);
    if (S.full) { // na beira do campo, um de cada time virado para a arquibancada
      const K = S.field(Z.x + Z.n[0] * 3.2, Z.z + Z.n[1] * 3.2); [P[0][0], P[1][0], P[0][1]].forEach((p, i) => { if (!p) return; const o = [-0.75, 0.75, 2][i]; S.put(p, K.x + Z.u[0] * o, K.z + Z.u[1] * o + 0.1 * i, Z.a + PI + (i ? -0.25 : 0.25), 'ev-calm'); S.hold(p, { x: Z.x, z: Z.z }); }); D.warm(0.2);
      S.cut(low(D, K, Z.a + 0.62, { fix: true, d: 9, h: 1.7, w: near(S, 2.4), t: 2, y: 1.75, skip: P.flat(), move: { d: -0.4 } })); yield 1.75;
    }
    mood(S, 0, 'boo'); mood(S, 1, 'boo'); S.cut(fans(Z, { d: 20, h: 5.5 + mid, w: S.wide(8.2), t: 4 + deep * 0.3, y: 1.3 + mid, back: 1, az: -0.1, move: { w: 0.05 } })); yield S.T(1.4, 0.8);
  },
  *objects(S, X, t) {
    const { D } = S, s = X.at ?? (t ? 1 : -1), ref = D.P[REF], K = { x: s * EX(14.9), z: -EZ(9.5) }, foe = S.near(1 - t, K, 3), p = foe[0]; freeze(S, s * (GX - 0.35), -BZ + 0.35); mood(S, t, 'riot');
    // Chuva de copo e chinelo em quem foi bater o escanteio.
    S.put(p, K.x - s * 0.1, K.z + 0.35, s * 0.95, 'play'); S.go(p, K.x - s * 3.2, K.z + 2.2, V.walk * 1.1, { face: { x: s * GX, z: -BZ - 2 }, free: true }); D.at(0.75, () => S.act(p, 'protest', { toward: { x: s * GX, z: -BZ - 3 } }, 0)); stage(S, 'objects', { x: s * EX(14.6), z: -EZ(9.1), n: 16, side: side(t), gap: 0.13 });
    S.cut(low(D, { x: s * EX(13.9), z: -EZ(8.8) }, -s * 0.62, { fix: true, d: 10, h: 1.7, w: near(S, 2.5), t: 1.75, y: 0.95, skip: [p], ball: true, move: { d: -0.3 } })); yield S.T(2.3, 1.5);
    // O juiz para o jogo e aponta a sujeira.
    D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); if (S.mode < 2) { S.put(ref, s * EX(11.6), -EZ(6.9), 0.2, 'play'); S.put(p, s * EX(10.2), -EZ(6.6), s * 0.9, 'play'); S.hold(p, ref); S.act(p, 'protest', { toward: ref }); S.hold(ref, { x: s * EX(12.5), z: 8 }); D.at(0.12, () => S.act(ref, 'whistle')); D.warm(0.1); S.cut(low(D, { x: s * EX(11), z: -EZ(6.8) }, -s * 0.25, { fix: true, d: 8, h: 1.15, w: near(S, 1.8), t: 1.5, y: 1.25, skip: [ref, p] })); yield S.T(1.3, 0.8); }
    // Gandula recolhendo; o juiz sai de quadro.
    const g = S.extra(FAN, 'gandula', t); let L = stage(S, 'left') || []; const N = (q) => L.reduce((b, o) => (!b || hyp(o.x - q.x, o.z - q.z) < hyp(b.x - q.x, b.z - q.z) ? o : b), null); S.put(g, s * EX(11.8), -EZ(8.4), s * PI / 2, 'play'); S.put(ref, s * EX(5.5), -EZ(3), s * PI / 2, 'play'); S.hold(ref, K); S.put(p, s * EX(6.6), -EZ(4.6), s * PI / 2, 'cs-hips'); S.hold(p, K); room(S, { x: s * EX(13.6), z: -EZ(8.8) }, 5, [g, ref, p]); D.warm(0.1);
    S.cut(low(D, g, -s * 0.55, { fix: true, d: 8, h: 1.25, w: near(S, 1.9), t: 1.35, y: 0.75, lead: 0.1, ball: true, sweep: { x: s * 2.6, z: -0.8 } })); const T = D.t + S.T(2.9, 1.6);
    for (let k = 0; k < 3 && D.t < T - 0.5; k++) { const o = N(g); if (!o) break; const x = clamp(o.x, -FX(15.6), FX(15.6)), z = clamp(o.z, -EZ(10.2), -EZ(5)), a = ang(g, { x, z }); S.go(g, x - Math.sin(a) * 0.35, z - Math.cos(a) * 0.35, V.run, { stop: 0.1, free: true }); yield* D.until(() => hyp(g.x - x, g.z - z) < 0.6 || D.t >= T, 1.1); S.act(g, 'kneel', { duration: 0.75, toward: o }); yield 0.42; for (let j = 0; j < 3; j++) stage(S, 'collect', { x: g.x + Math.sin(g.facing) * 0.4, z: g.z + Math.cos(g.facing) * 0.4, r: 1.25 }); L = stage(S, 'left') || []; yield 0.33; }
    yield () => D.t >= T; const F = stand(S, t); if (!F.empty) { mood(S, t, 'boo'); S.cut(tight(S, F, { w: S.wide(3.6), t: 2.2, d: 13 })); yield S.T(1.2, 0.7); }
  },
  *invasion(S, X, t) {
    const { D, M } = S, z0 = -BZ - 0.55, e = X.at ?? (D.rand() < 0.5 ? -1 : 1), i = S.extra(FAN, 'fan', t), G = [S.extra(FAN + 1, 'guard', 0), S.extra(FAN + 2, 'guard', 1)], zs = REAL ? 10.5 - BZ : 0 /* na real a cena inteira fica à mesma distância, em metros de corpo, da lateral de onde ele pula */, W = [{ x: -e * 2.6, z: -5.2 + zs }, { x: e * 2.2, z: 0.4 + zs }, { x: e * 7.2, z: -2.6 + zs }], A = { x: -e * 9.5, z: z0 }; freeze(S, e * 9.5, 6.5); mood(S, t, 'party'); mood(S, 1 - t, 'relief');
    // Pulou a grade: um torcedor de braços abertos e a segurança atrás.
    const h0 = ang(A, W[0]); S.put(i, A.x, A.z, h0, 'play'); G.forEach((g, k) => S.put(g, A.x - e * (2.7 + k * 1.1), A.z + 0.35 + k * 0.5, h0, 'play')); S.go(i, W[0].x, W[0].z, V.fast * 1.02, { stop: 0.4, free: true }); G.forEach((g, k) => S.go(g, i.x, i.z, V.fast * (0.94 - k * 0.03), { fn: (p, q) => { const l = hyp(i.x - p.x, i.z - p.z) || 1, o = (k ? 1 : -1) * 0.62; q.x = i.x - (i.z - p.z) / l * o; q.z = i.z + (i.x - p.x) / l * o; }, stop: 1.5 + k * 0.5, free: true })); /* um de cada lado, sem se encavalar */ clearPath(S, A, W[0], [i, ...G], 1.6, 0, true); D.warm(0.5); S.act(i, 'airplane', {}, 0);
    S.cut(low(D, i, h0 + e * 0.75, { fix: true, d: 10, h: 1.15, w: near(S, 2.5), t: 1.7, lead: 0.12, skip: G, sweep: { x: W[0].x - A.x, z: W[0].z - A.z } })); yield S.T(1.6, 1.1);
    // Do alto: o drible, com os jogadores só olhando.
    const chase = S.near(0, W[1], 3).concat(S.near(1, W[1], 3)); chase.forEach((p) => S.st(p, 'cs-hips')); clearPath(S, W[0], W[1], [i, ...G], 1.5, 1.7, true); clearPath(S, W[1], W[2], [i, ...G], 1.5, 1.4, true); S.go(i, W[1].x, W[1].z, V.fast * 1.08, { stop: 0.3, free: true }); S.cut(shot('alto', { at: () => ({ x: i.x * 0.7 + W[1].x * 0.3, z: i.z * 0.7 + W[1].z * 0.3 }), from: { az: 0.1, d: 24, h: 15 }, free: true, w: S.wide(7.4), t: 4.2, y: 0.8, clip: 0.3, lag: 3, sway: 0 }));
    yield* D.until(() => hyp(i.x - W[1].x, i.z - W[1].z) < 0.6, 1.6); S.go(i, W[2].x, W[2].z, V.fast * 1.05, { stop: 0.3, free: true }); D.at(0.12, () => S.act(i, 'celebrate', { style: 'arms' }, 0)); yield S.T(1.3, 0.7);
    // Acaba em abraço no ídolo e saída de braço dado com a segurança.
    const h = star(S, X, M.my), Q = { x: e * 6, z: -2.2 + zs }; S.put(h, Q.x, Q.z, -e * PI / 2, 'play'); S.put(i, Q.x - e * 2.6, Q.z + 0.1, e * PI / 2, 'play'); G.forEach((g, k) => S.put(g, Q.x - e * (4.9 + k * 0.8), Q.z + (k ? 1 : -0.7), e * PI / 2, 'play')); S.go(i, Q.x - e * 0.62, Q.z, V.run, { stop: 0.05, free: true }); S.hold(h, i); room(S, Q, 4.4, [h, i, ...G]); D.warm(0.12); G.forEach((g, k) => S.go(g, Q.x - e * 1.35, Q.z + (k ? 0.75 : -0.75), V.jog, { stop: 0.12, free: true, face: i }));
    S.cut(low(D, { x: Q.x - e * 0.5, z: Q.z }, 0.3 * -e, { fix: true, d: 8, h: 1.15, w: near(S, 1.95), t: 1.5, y: 1.2, skip: [h, i, ...G], move: { d: -0.3 } })); yield* D.until(() => hyp(i.x - h.x, i.z - h.z) < 0.85, 0.8); S.hold(i, h); S.act(i, 'hug', { toward: h }); S.act(h, 'hug', { toward: i }); mood(S, t, 'applause'); yield S.T(1.45, 0.9);
    if (S.mode < 2) { const O = { x: Q.x - e * 7, z: Q.z - 5 }, a = ang(Q, O), ux = Math.sin(a), uz = Math.cos(a); [i, ...G].forEach((p, k) => { const o = [0, 0.68, -0.68][k]; S.put(p, Q.x - e * 1.2 + uz * o - ux * (k ? 0.15 : 0), Q.z - ux * o - uz * (k ? 0.15 : 0), a, 'play'); S.go(p, O.x + uz * o, O.z - ux * o, V.walk, { free: true }); }); D.at(0.3, () => S.act(i, 'clap', {}, 0)); S.put(h, Q.x + e * 1.6, Q.z + 0.6, a, 'cs-hips'); room(S, { x: Q.x - e * 1.8, z: Q.z - 0.6 }, 4, [h, i, ...G]); D.warm(0.4); S.cut(low(D, i, a + e * 0.55, { fix: true, d: 8.5, h: 1.15, w: near(S, 1.9), t: 1.5, skip: [...G, h], lead: 0.15, sweep: { x: ux * 2.4, z: uz * 2.4 } })); yield S.T(1.6, 0.9); }
  },
  *flares(S, X, t) {
    const { D } = S, ref = D.P[REF], F0 = stage(S, 'front', { side: side(t) }), F = F0?.org ? { x: F0.x, z: F0.z, n: [Math.sin(F0.facing), Math.cos(F0.facing)], u: [Math.cos(F0.facing), -Math.sin(F0.facing)], a: F0.facing, width: F0.width, y: F0.y, low: F0.y < 0.5 } : stand(S, t), n = F.n; freeze(S); mood(S, t, 'party'); stage(S, 'flares', { side: side(t), dur: S.T(9, 6), n: 7 }); const K = S.field2(F.x + n[0] * 1.6, F.z + n[1] * 1.6); stage(S, 'smoke', { side: side(t), x: K.x, z: K.z, dx: n[0], dz: n[1], w: Math.min(F.width, 12), reach: 15, dur: S.T(9, 6.5), n: 130 });
    S.cut(wide(S, F, { d: 17, ...(F.low ? { h: 5.6, y: 2.3, d: 15 } : {}), move: { w: 0.05 } })); D.at(0.9, () => { D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); }); yield S.T(1.9, 1.3);
    // A fumaça escorre para dentro do campo e ninguém enxerga a bola.
    const E = S.field(clamp(F.x + n[0] * 6.5, -FX(11), FX(11)), clamp(F.z + n[1] * 6, -FZ(6), FZ(6))), L = [...S.near(0, E, 2), ...S.near(1, E, 2)]; L.forEach((p, i) => { S.put(p, E.x + F.u[0] * (i - 1.5) * 1.35 + n[0] * (i % 2) * 0.8, E.z + F.u[1] * (i - 1.5) * 1.35 + n[1] * (i % 2) * 0.8, F.a + [0.5, -0.4, 0.2, -0.7][i], i % 2 ? 'cs-hips' : 'play'); S.hold(p, null); }); D.at(0.3, () => S.act(L[0], 'wipe-sweat')); D.at(0.7, () => S.act(L[2], 'wave-on', {}));
    D.warm(0.2); S.cut(low(D, E, F.a + 0.2, { fix: true, d: 10, h: 1.3, w: near(S, 2.9), t: 1.8, y: 1.25, skip: L, move: { d: -0.3 } })); yield S.T(2.0, 1.2);
    // Bola debaixo do braço, esperando baixar.
    const R = { x: E.x + n[0] * 3, z: E.z + n[1] * 3 }, c = S.near(1 - t, R, 1)[0]; S.put(ref, R.x, R.z, F.a + 0.2, 'play'); S.hold(ref, null); ballHip(S, ref); S.put(c, R.x + F.u[0] * 1.35, R.z + F.u[1] * 1.35, F.a - 0.9, 'play'); S.hold(c, ref); S.act(c, 'protest', { toward: ref }); D.warm(0.1); S.cut(low(D, { x: R.x + F.u[0] * 0.5, z: R.z + F.u[1] * 0.5 }, F.a + 0.1, { fix: true, d: 7.5, h: 1.15, w: near(S, 1.6), t: 1.5, y: 1.25, skip: [ref, c], ball: true })); yield S.T(1.5, 0.8);
    S.cut(shot('alto', { at: { x: F.x * 0.45 + n[0] * 2, z: (F.z + n[1] * 5) * 0.7 }, from: { az: 0.06, d: 27, h: 18 }, free: true, w: S.wide(11), t: 6.4, y: 1, clip: 0.3, sway: 0, move: { d: -0.8 } })); yield S.T(1.8, 1.0);
  },
};

// ---------- Gol anulado ----------
/** X: { reason: 'offside' | 'var', side (quem fez o gol que não valeu), h? }. A festa começa de verdade e é cortada pela bandeira ou pelo vídeo. */
export function* goalOff(S, X) {
  const { D } = S, t = team(X, D), foe = 1 - t, d = D.dir(t), h = star(S, X, t), byVar = X.reason === 'var', ref = D.P[REF], as = D.P[AS2], mates = S.near(t, h, 3), F = stand(S, t), G = stand(S, foe); D.noChase = true; S.officials(-d * FX(9)); S.benches(); const B = D.ball; B.owner = null; if (!B.inNet && Math.abs(B.x) < GX) { B.put(d * (GX + 0.75), 0.9); } B.dead = true;
  // Corre para o abraço: por um segundo é gol.
  const A = { x: d * EX(12), z: -3.4 }, K = { x: d * EX(7.6), z: 1.8 }, a = ang(A, K); room(S, { x: d * EX(8.5), z: 1 }, 5, [h, ...mates]); S.put(h, A.x, A.z, a, 'play'); mates.forEach((p, i) => S.put(p, A.x + d * (0.5 + i * 0.55) - d * (i % 2), A.z - 0.8 - i * 0.6, a, 'play')); S.go(h, K.x, K.z, V.fast, { stop: 0.2, free: true }); mates.forEach((p, i) => S.go(p, K.x + d * (0.9 + i * 0.6) - d * (i % 2) * 1.9, K.z - 0.7 - i * 0.6, V.fast, { stop: 0.2, free: true })); D.warm(0.4); S.act(h, 'celebrate', { style: 'arms' }, 0); mates.slice(0, 2).forEach((p) => S.act(p, 'celebrate', { style: 'arms' }, 0)); mood(S, t, 'goal'); mood(S, foe, 'gutted');
  S.cut(low(D, h, a + d * 0.42, { fix: true, d: 10, h: 1.1, w: near(S, 2.3), t: 1.7, skip: mates, lead: 0.15, sweep: { x: K.x - A.x, z: K.z - A.z } })); yield S.T(1.25, 0.9, 0.7);
  if (S.full && !F.empty) { S.cut(wide(S, F, { d: 16 })); yield 0.95; }
  // Cortou: bandeira em pé, ou a mão no ouvido e o gesto de que não valeu.
  if (byVar) {
    const P = { x: d * EX(6.4), z: 1 }; D.emit('var', { phase: 'check', decision: null, side: side(t) }); S.put(ref, P.x, P.z, -d * 0.2, 'ev-ear'); S.hold(ref, null); D.warm(0.2); S.cut(low(D, ref, -d * 0.1, { fix: true, d: 6.5, h: 1.15, w: near(S, 1.4), t: 1.45, y: 1.35, move: { d: -0.3 } })); yield S.T(1.0, 0.6); S.st(ref, 'ev-nogoal'); D.emit('whistle', { kind: 'foul' }); D.emit('var', { phase: 'decision', decision: 'goal-off', side: side(t) });
  } else { S.put(as, d * FX(10.9), -BZ - 0.42, -d * 0.18, 'play'); S.hold(as, null); const c = S.act(as, 'flag', {}, 2.2).contact; D.warm(0.12); S.cut(low(D, as, -d * 0.3, { fix: true, d: 8, h: 1.15, w: near(S, 1.5), t: 1.75, y: 1.55, move: { d: -0.3 } })); yield c; D.emit('whistle', { kind: 'foul' }); }
  mood(S, t, 'gutted'); mood(S, foe, 'goal'); yield S.T(1.15, 0.75);
  // Quem comemorava leva as mãos à cabeça.
  const Q = { x: K.x + d * 0.4, z: K.z + 1.6 }, q = -0.25 * d; S.put(h, Q.x, Q.z, q, 'play'); h.lock = 0; room(S, Q, 4, [h, ...mates]); mates.forEach((p, i) => { S.put(p, Q.x + d * [1.4, -1.5, 2.5][i], Q.z - 0.9 - i * 0.35, [q, -d * PI / 2, q][i], i === 2 ? 'cs-hips' : 'play'); S.hold(p, i === 1 ? { x: Q.x - d * 8, z: Q.z } : null); }); S.hold(h, null); S.act(h, 'lament'); if (mates[0]) S.act(mates[0], 'lament'); if (mates[1]) S.act(mates[1], 'protest', { toward: { x: Q.x - d * 8, z: Q.z } }); D.warm(0.15);
  S.cut(low(D, h, q + 0.1 * d, { fix: true, d: 7.5, h: 1.05, w: near(S, 1.8), t: 1.45, y: 1.25, skip: mates, move: { d: -0.35 } })); yield S.T(1.4, 0.9, 0.6);
  if (S.mode === 2) return; if (S.full && !F.empty) { S.cut(tight(S, F, { w: S.wide(3), t: 2 })); yield 1.05; }
  if (!G.empty) { S.cut(wide(S, G)); yield S.T(1.4, 0.9); } else { const L = S.near(foe, { x: d * EX(11), z: 0 }, 3); L.forEach((p, i) => { S.put(p, d * (EX(12) - i * 0.9), 0.6 - i * 0.5, -d * 0.4, 'play'); S.act(p, 'celebrate', { style: i % 2 ? 'arms' : 'fist' }); }); S.cut(low(D, L[1] || L[0], -d * 0.2, { fix: true, d: 8, w: near(S, 1.9), t: 1.5, skip: L })); yield S.T(1.2, 0.8); }
}
/** Falta para a defesa dentro da área; a bola volta de lá. */
goalOff.end = (S, X) => { const { D } = S, t = team(X, D), d = D.dir(t), B = D.ball; D.clearTasks(); D.noChase = false; for (const p of D.P) p.lock = Math.min(p.lock, D.t + 0.2); B.inNet = 0; B.stuck = 0; B.isOut = false; D.scored = null; B.put(d * EX(12.4), -1.6); B.dead = true; if (!D.over) D.setRestart('free-kick', 1 - t, d * EX(12.4), -1.6); };

/** Setor da festa: a organizada onde ela estiver, com o piso dela. Para a cena da torcida (cutscenes-game.js). */
export function sectorOf(S, t) { const q = stage(S, 'front', { side: side(t) }); if (!q) return { ...S.front(t), y: 0, empty: false }; const s = Math.sin(q.facing), c = Math.cos(q.facing); return { x: q.x, z: q.z, n: [s, c], u: [c, -s], a: q.facing, width: q.width, y: q.y, empty: q.empty, org: q.org }; }
export const eventScenes = { var: varCheck, trouble, 'goal-off': goalOff };
/** Legenda das cenas novas. A decisão do vídeo não aparece antes da hora. */
export function eventCaption(n, X = {}, { teams = [], who = '' } = {}) {
  const T = teams[X.t ?? (X.side === 'away' ? 1 : 0)]?.name || ''; if (n === 'var') return { title: 'Revisão no vídeo', text: 'O árbitro vai ao monitor' }; if (n === 'goal-off') return { title: 'Gol anulado', text: X.reason === 'var' ? ['Decisão do vídeo', T].filter(Boolean).join(' · ') : ['Impedimento', who || T].filter(Boolean).join(' · ') };
  if (n === 'crowd' && X.ev?.incident) { const t = { mosaic: 'Mosaico na arquibancada', protest: 'Protesto na arquibancada', flares: 'Festa com sinalizador', chant: 'O canto para o jogo' }[X.kind]; return t ? { title: t, text: T ? `Torcida: ${T}` : '' } : null; }
  if (n === 'trouble') { const k = String(X.kind || '').replace('crowd:', ''); return { title: { brawl: 'Confusão na arquibancada', objects: 'Objetos no gramado', invasion: 'Invasão de campo', flares: 'Fumaça no gramado' }[k] || 'Jogo parado', text: k === 'brawl' ? 'Jogo parado' : k === 'flares' ? 'O árbitro espera baixar' : T ? `Torcida: ${T}` : 'Jogo parado' }; } return null;
}
