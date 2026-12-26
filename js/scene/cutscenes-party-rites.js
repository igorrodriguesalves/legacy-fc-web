// Rituais, banco, bronca e beira de campo: o que acontece em volta da bola quando ela para.
// Cada item de RITES é um roteiro completo de cena de corte (S, X), registrado em SCENES com o próprio nome; as cenas da casa também usam os pedaços soltos.
// X traz { t } (time em foco, 0 mandante e 1 visitante) e o que cada uma pede no comentário. Módulo puro: sem Three.js e sem DOM.
import './moves-show.js';
import { GX, BZ, V, REF, AS1, AS2, COACH, COACH2, DOC, AUX, AUX2, FAN, clamp, hyp, X as FX, Z as FZ } from './director/const.js';
import { shot, low, close, fans } from './director/shots.js';

const PI = Math.PI, ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), cap = (S, t) => S.D.sides[t].find((p) => p.captain && !p.out && !p.leaving) || S.team(t)[0];
/** Prende na pose; solta quem ficar preso. */
const pose = (S, p, st, o = {}) => { if (!p) return; const { D } = S; D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 40; };
const soft = (S, p, st, o = {}) => { if (!p) return; S.D.stance(p, st, o); p.low = true; p.lock = S.D.t + 40; };
const set = (S, p, x, z, f, st = 'play', o) => { if (!p) return p; S.put(p, x, z, f); pose(S, p, st, o); if (st === 'play') p.low = false; return p; };
const act = (S, p, n, o = {}) => (p ? S.act(p, n, o, 40) : { contact: 0, duration: 0 });
const go = (S, p, x, z, v, o = {}) => { if (!p) return; p.lock = 0; S.go(p, x, z, v, { stop: 0.08, free: true, ...o }); };
/** Quem estava com a bola na mão ou no pé a solta: a cena a põe onde precisa. */
const drop = (S) => { const { D } = S, B = D.ball; if (B.owner) { D.actors.hold?.(B.owner.i, false); B.owner = null; } };
const freeze = (S) => { const { D } = S, B = D.ball; D.noChase = true; if (B.owner) { const o = B.owner; B.owner = null; B.put(clamp(o.x, -FX(14), FX(14)), clamp(o.z, -FZ(9.5), FZ(9.5))); } B.dead = true; for (const p of D.P) if (p.i <= AS2) { p.task = null; p.dt = 0; } };
const thaw = (S) => { const { D } = S; D.noChase = false; for (const p of D.P) { if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } D.actors.setBase?.(p.i, null); D.actors.settle?.(p.i); p.lock = 0; } D.clearTasks(); S.M.thing('cup', null); S.M.thing('bench', null); D.ball.dead = false; };

// ---------- Antes do jogo ----------
/** Roda fechada: o capitão fala, as mãos vão ao centro e sai o grito. */
export function* huddle(S, X = {}) {
  const { D } = S, t = X.t ?? S.M.my, s = D.dir(t) > 0 ? -1 : 1, c = { x: s * 5.2, z: 0.6 }, L = S.team(t, true), n = L.length, r = n * 0.118, C = cap(S, t); drop(S); D.ball.put(0, 0); D.ball.dead = true; L.sort((a, b) => (a === C ? -1 : b === C ? 1 : 0)); const A0 = 2.6;
  L.forEach((p, i) => { const a = A0 + i / n * PI * 2; set(S, p, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + PI, 'sh-huddle', { gap: 2 * Math.sin(PI / n) * r / 1.055, heat: 0.25 }); }); D.warm(0.3); act(S, C, 'huddle-talk', {}); S.cut(low(D, c, 0.35 * s, { fix: true, d: 8, h: 0.85, w: 1.9, t: 1.5, y: 1.05, lead: 0, skip: L, move: { az: 0.12, d: -0.2 } })); yield S.T(1.7, 1.2);
  if (S.full) { S.cut(shot('low', { at: { x: c.x, z: c.z }, from: { az: 0.3 * s, d: 0.8, h: 0.42 }, free: true, w: 1.0, t: 0.85, y: 1.7, clip: 0.05, sway: 0.2, move: { az: 0.35 } })); yield 1.2; }
  L.forEach((p) => { soft(S, p, 'play', { fade: 0.25 }); p.low = true; act(S, p, 'hands-in', {}); }); S.cut(low(D, c, -0.3 * s, { fix: true, d: 8.5, h: 1.0, w: 2.0, t: 1.6, y: 1.15, lead: 0, skip: L })); yield 2.1; D.emit('huddle', { side: t ? 'away' : 'home' }); D.onCrowd?.('attack', { side: t ? 'away' : 'home' }); yield S.T(0.8, 0.5);
}
/** Foto oficial: seis em pé, cinco agachados, a bola na frente e o fotógrafo de costas. */
export function* teamPhoto(S, X = {}) {
  const { D } = S, t = X.t ?? S.M.my, s = D.dir(t) > 0 ? -1 : 1, c = { x: s * 5, z: -1.4 }, L = S.team(t, true).sort((a, b) => (a.gk ? -1 : b.gk ? 1 : 0)), back = L.slice(0, 6), front = L.slice(6), C = cap(S, t), ph = S.extra(AUX2, 'staff'); { const i = front.indexOf(C), m = front.length >> 1; if (i >= 0) [front[i], front[m]] = [front[m], front[i]]; }
  back.forEach((p, i) => set(S, p, c.x + (i - (back.length - 1) / 2) * 0.56, c.z, 0, 'sh-photo-stand')); front.forEach((p, i) => set(S, p, c.x + (i - (front.length - 1) / 2) * 0.6, c.z + 0.78, 0, 'sh-photo-squat', { ball: i === front.length >> 1 })); set(S, ph, c.x - 0.1, c.z + 4.4, PI); S.officials(s * 13); drop(S); D.ball.put(c.x, c.z + 1.3); D.ball.dead = true; D.warm(0.3); act(S, ph, 'photo-click', {});
  S.cut(low(D, { x: c.x - 0.1, z: c.z + 1.6 }, 0.78, { fix: true, d: 9, h: 1.3, w: 2.7, t: 1.6, y: 1.0, lead: 0, ball: true, skip: [...L, ph] })); yield S.T(1.5, 1.0); D.emit('camera', {}); set(S, ph, c.x - 5, c.z + 6.5, PI); S.cut(low(D, { x: c.x, z: c.z + 0.4 }, 0, { fix: true, d: 7.5, h: 1.1, w: 1.95, t: 1.4, y: 0.98, lead: 0, ball: true, clip: 0.55, sway: 0, skip: [...L, ph] })); yield S.T(1.6, 1.0);
}
/** Cara ou coroa de verdade: moeda no ar, capitães olhando, aperto de mão. */
export function* coinToss(S) {
  const { D, M } = S, ref = D.P[REF], c = [0, 1].map((t) => cap(S, t)); if (!c[0] || !c[1]) return; drop(S); D.kickPositions(); D.ball.put(0, 0.9); D.ball.dead = true; set(S, ref, 0, -0.55, 0); c.forEach((p, t) => { const e = D.dir(t) > 0 ? -1 : 1; set(S, p, e * 0.72, 0.18, -e * (PI / 2 + 0.55)); S.D.actors.lookAt(p.i, 0, -0.3); }); [AS1, AS2].forEach((i, k) => { S.put(D.P[i], (k ? 1 : -1) * 1.5, -1.1, 0); S.hold(D.P[i], { x: 0, z: 0 }); }); D.warm(0.1); c.forEach((p) => S.D.actors.lookAt(p.i, 0, 0.2));
  const r = act(S, ref, 'ref-coin', {}); D.at(r.contact, () => { const h = D.actors.handPoint(ref.i, { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }); M.thing('coin', { x: h.x, y: h.y, z: h.z + 0.08, up: 1.15, T: 0.6 }); }); S.cut(low(D, { x: 0, z: -0.15 }, 0.3, { fix: true, d: 6.4, h: 1.0, w: 1.4, t: 1.4, y: 1.2, lead: 0, ball: true, skip: [ref, ...c, D.P[AS1], D.P[AS2]], move: { az: 0.05 } })); yield S.T(2.1, 1.3);
  c.forEach((p, t) => { const e = D.dir(t) > 0 ? -1 : 1; S.put(p, e * 0.43, 0.3, -e * PI / 2); act(S, p, 'handshake', { mate: c[1 - t].i }); }); D.warm(0.12); S.cut(low(D, { x: 0, z: 0.2 }, 0.2, { fix: true, d: 5.4, h: 1.0, w: 1.05, t: 1.3, y: 1.2, lead: 0, ball: true, skip: [ref, ...c] })); yield S.T(1.5, 0.9);
}
/** Crianças de mão dada com os jogadores perfilados: chame depois de perfilar. Devolve quem entrou. */
export function kids(S, t = S.M.my, n = 5) { const L = S.team(t, true).slice(0, n), K = [DOC, AUX, AUX2, FAN, FAN + 1, FAN + 2]; L.forEach((p, i) => { const k = S.extra(K[i], 'gandula', t); set(S, k, p.x + 0.52, p.z + 0.06, 0, 'sh-kid-hand'); pose(S, p, 'sh-with-kid', { mate: k.i }); }); return L.map((p, i) => S.D.P[K[i]]); }

/** Tira de cena os figurantes dados, junto de um corte. */
export function dismiss(S, L) { for (const p of L) { if (!p) continue; p.out = true; p.leaving = false; p.task = null; p.low = false; p.lock = 0; S.D.stance(p, 'play'); S.D.actors.setActive(p.i, false); } }
/** Entra em campo, toca a grama e se benze: o goleador, o capitão ou quem é de fé. */
export function* blessing(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, sq = M.state?.squad, L = S.team(t), of = (p) => sq?.find((q) => q.id === p.pid)?.traits || [], h = X.h || L.find((p) => of(p).some((q) => q === 'loyal' || q === 'quiet' || q === 'homebody')) || cap(S, t); if (!h) return; drop(S); const z = -BZ + 0.6; set(S, h, -0.6, z - 1.5, 0.1); h.low = false; go(S, h, -0.5, z, V.walk); L.filter((p) => p !== h).slice(0, 5).forEach((p, i) => { set(S, p, 1.6 + i * 1.0, z - 1.3 + (i % 2) * 0.5, 0.3); p.low = false; go(S, p, 3.2 + i * 1.3, z + 7, V.jog); }); D.warm(0.35); D.at(0.4, () => act(S, h, 'touch-grass', {})); S.officials(12);
  S.cut(low(D, { x: -0.5, z }, 0.32, { fix: true, d: 6, h: 0.75, w: 1.35, t: 1.35, y: 1.0, lead: 0, skip: [h], move: { d: -0.2 } })); yield S.T(3.7, 2.2);
}
// ---------- Banco e área técnica ----------
/** Um plano do treinador. X: { t, mood: 'calm' | 'hot' | 'mad' | 'joy' | 'despair' }. */
export function* touchline(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, c = D.P[COACH + t]; if (!c || (c.out && !c.i)) return; freeze(S); S.officials(t ? -11 : 11); S.used.add(c.i); const s = t ? 1 : -1, x = s * (M.level < 2 ? 6.4 : 3.2), z = -BZ - 0.95, r = D.rand, mood = X.mood || 'hot', cam = (o = {}) => S.cut(low(D, c, 0.35 * s, { fix: true, d: 6.4, h: 1.05, w: 1.15, t: 1.4, y: 1.12, lead: 0.1, clip: 0.4, skip: [c], ...o }));
  if (mood === 'calm') { const k = r() < 0.5; set(S, c, x - 1.4 * s, z, s * PI / 2, k ? 'sh-coach-pace' : 'sh-coach-squat'); if (k) go(S, c, x + 2.4 * s, z, 1.15); D.warm(0.4); cam(); yield S.T(2.2, 1.4); return; }
  set(S, c, x, z, 0, 'sh-coach-cross'); D.warm(0.2); if (mood === 'mad') { M.thing('bottle', { x: x - 0.12 * s, z: z + 0.52 }); const a = act(S, c, 'coach-kick-bottle', {}); D.at(a.contact, () => M.thing('bottle', { x: x - 0.12 * s, z: z + 0.52, vx: (r() - 0.5) * 2, vy: 3.4, vz: 7 })); cam({ w: 1.5 }); yield S.T(2.4, 1.6); M.thing('bottle', null); return; }
  const N = mood === 'joy' ? ['coach-fist', 'coach-leap'] : mood === 'despair' ? ['coach-disbelief', 'coach-knees'] : ['coach-shout', 'coach-push-up', 'coach-squeeze', 'coach-eyes'], n = N[Math.floor(r() * N.length)]; act(S, c, n, { sad: mood === 'despair' }); D.emit('life', { id: 'coach', sound: 'coach', near: 0.7 }); cam({ move: { d: -0.2 } }); yield S.T(n === 'coach-disbelief' || n === 'coach-knees' ? 3.0 : 2.4, 1.5);
}
touchline.end = thaw;
/** Quase gol: o banco sobe junto e desaba, e o treinador não acredita. X: { t }. */
export function* almost(S, X = {}) { const { D, M } = S, t = X.t ?? M.my, { benchShot, coachShot } = yield* parts(); freeze(S); S.benches(D.P[COACH + t]); S.officials(t ? -12 : 12); X.t = t; yield* benchShot(S, X, false, 1.6); if (S.full) yield* coachShot(S, X, 'coach-disbelief', 1.8); }
almost.end = thaw;
let PARTS = null;
/** Os planos de banco e de treinador moram em cutscenes-party.js; a ligação é feita na chegada para não haver importação circular na carga. */
export const link = (o) => { PARTS = o; };
function* parts() { return PARTS; }

// ---------- Bronca ----------
/** Cercam o juiz. X: { t: time que reclama, x?, z?, calm?: o capitão tira a turma }. */
export function* surround(S, X = {}) {
  const { D } = S, t = X.t ?? S.M.my, ref = D.P[REF], c = { x: clamp(X.x ?? ref.x, -FX(12), FX(12)), z: clamp(X.z ?? ref.z, -FZ(7), FZ(7)) }, L = S.near(t, c, 5), C = cap(S, t); freeze(S); const crew = L.filter((p) => p !== C).slice(0, 4), A = [0.75, -0.8, 1.9, -1.95]; set(S, ref, c.x, c.z, 0, 'sh-ref-surround'); crew.forEach((p, i) => { const r = 0.95 + (i > 1 ? 0.1 : 0), a = A[i]; set(S, p, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + PI, 'sh-argue', { back: i === 1 ? 1 : 0, heat: 1 }); }); const f = S.near(1 - t, c, 1)[0]; if (f) set(S, f, c.x + 2.1, c.z - 1.3, -0.9, 'cs-hips'); D.warm(0.3); if (crew[2]) act(S, crew[2], 'plead', {}); if (crew[0]) act(S, crew[0], 'ask-card', {});
  S.cut(low(D, c, 0.2, { fix: true, d: 7.5, h: 1.05, w: 1.7, t: 1.5, y: 1.2, lead: 0, skip: [ref, ...crew, f], move: { az: 0.07, d: -0.25 } })); yield S.T(2.1, 1.3); if (!C || C === ref) return;
  crew.slice(0, 2).forEach((p, i) => { set(S, p, c.x + (i ? -1.5 : 1.7), c.z + (i ? 0.7 : -0.2), i ? 1.9 : -1.6, 'play'); go(S, p, p.x + (i ? -1.3 : 1.2), p.z - 0.3, V.walk, { face: ref }); }); set(S, C, c.x + 2.6, c.z + 2.4, -2.3); C.low = false; go(S, C, c.x + 0.2, c.z + 0.95, V.run); D.at(0.75, () => { act(S, C, 'calm-down', { toward: ref }); act(S, ref, 'ref-warn', { toward: C }); }); S.cut(low(D, c, -0.45, { fix: true, d: 8, h: 1.05, w: 1.9, t: 1.5, y: 1.15, lead: 0, skip: [ref, ...crew, C, f] })); yield S.T(2.3, 1.2);
}
surround.end = thaw;
/** Pênalti perdido ou defendido. X: { h: quem bateu, t: time dele, saved: boolean, gk? }. A cena começa onde o lance terminou: quem bateu fica parado na marca. */
export function* penMiss(S, X = {}) {
  const { D, M } = S, h = X.h, t = X.t ?? h.t, d = D.dir(t), gk = X.gk || D.gk(1 - t); if (!h) return; freeze(S); const mates = S.near(t, h, 3), foes = S.near(1 - t, gk, 4, [gk]), a = -d * PI / 2; h.lock = 0; D.stance(h, 'play'); act(S, h, 'pen-despair', {}); h.low = true; S.officials(-d * 9); PARTS.clearPath(S, h, { x: h.x + d * 5, z: h.z - 1.8 }, [h, gk], 1.5, 0, true);
  S.cut(low(D, h, d * PI / 2 - d * 0.35, { fix: true, d: 6.2, h: 0.75, w: 1.15, t: 1.4, y: 1.0, lead: 0, skip: [h], move: { d: -0.25 } })); if (S.full) { yield 1.3; S.slow(0.6); yield 0.7; S.slow(1); yield 0.6; } else yield S.T(2, 1.4);
  if (X.saved !== false) { const g = { x: d * (GX - 1.2), z: clamp(gk.z, -1.2, 1.2) }; set(S, gk, g.x, g.z, a); foes.forEach((p, i) => { set(S, p, g.x - d * (3.2 + (i % 2) * 1.1), g.z + (i - 1.5) * 1.1, d * PI / 2); p.low = false; go(S, p, g.x - d * [0.62, 0.1, 0.78, -0.42][i], g.z + [-0.3, -0.72, 0.42, -0.42][i], V.sprint); D.at(0.75 + i * 0.07, () => soft(S, p, 'sh-mob', { mate: gk.i })); }); D.warm(0.15); act(S, gk, 'roar', {}); D.at(1.25, () => soft(S, gk, 'sh-mobbed', { fade: 0.3 })); S.cut(low(D, g, a + d * 1.2, { fix: true, d: 7.5, h: 0.85, w: 1.75, t: 1.5, y: 1.1, lead: 0, skip: [gk, ...foes] })); M.mood(1 - t, 'goal'); yield S.T(2.2, 1.2); }
  if (!S.full) return; // o companheiro levanta quem errou
  set(S, h, h.x, h.z, a + PI + 0.4 * d, 'sh-sit-grief'); mates.slice(0, 2).forEach((p, i) => { set(S, p, h.x - d * [2.4, 1.6][i], h.z + [1.1, -2.4][i], d * PI / 2); go(S, p, h.x - d * [0.5, -0.1][i], h.z + [0.18, -0.68][i], V.jog); D.at(1.0 + i * 0.2, () => soft(S, p, i ? 'sh-hands-knees' : 'sh-kneel-hug', { mate: h.i })); }); D.warm(0.2); PARTS.clearPath(S, h, { x: h.x + d * 4, z: h.z + 2 }, [h, ...mates.slice(0, 2)], 1.6, 0, true); S.cut(low(D, h, d * PI / 2 - d * 0.75, { fix: true, d: 6, h: 0.8, w: 1.4, t: 1.25, y: 0.8, lead: 0, skip: [h, ...mates], move: { az: 0.05 } })); M.mood(t, 'applause'); yield 2.2;
}
penMiss.end = thaw;

// ---------- Beira de campo ----------
/** O gandula ganha tempo para o time da casa; o adversário corre atrás da bola. */
export function* gandula(S, X = {}) {
  const { D } = S, t = X.t ?? 1, k = S.extra(FAN, 'gandula', 0), B = D.ball, x = S.M.level < 2 && Math.abs(B.x) < 5.4 ? (B.x < 0 ? -5.4 : 5.4) : clamp(B.x, -FX(10), FX(10)), z = -BZ - 0.85, p = S.near(t, { x, z: -BZ }, 1)[0]; freeze(S); if (!p) return; set(S, k, x, z, 0); set(S, p, x + 1.5, z + 2.9, ang({ x: x + 1.5, z: z + 2.9 }, k)); p.low = false; go(S, p, x + 0.3, z + 1.5, V.run); D.give(k, 'hand'); D.poss = t; D.warm(0.15); const r = act(S, k, 'boy-stall', {}); D.at(r.contact - 0.02, () => { D.actors.hold?.(k.i, false); B.owner = null; B.roll?.(x + 0.6, z + 3.4, 3.4); });
  D.at(1.5, () => act(S, p, 'plead', {})); D.at(3.1, () => act(S, p, 'blame', { toward: k })); S.officials(x > 0 ? -12 : 12); PARTS.clearPath(S, { x: x + 4, z: z + 1 }, { x: x - 3, z: z + 1 }, [k, p], 2, 0, true); S.cut(low(D, { x: x + 0.15, z: z + 0.8 }, 1.05, { fix: true, d: 7, h: 0.95, w: 1.7, t: 1.35, y: 0.95, lead: 0, ball: true, skip: [k, p] })); if (S.full) { yield 2.4; S.cut(low(D, { x: x + 0.05, z: z + 0.35 }, -0.8, { fix: true, d: 5, h: 0.9, w: 1.05, t: 1.1, y: 0.95, lead: 0, ball: true, skip: [k, p] })); yield 2.4; } else { yield 1.2; }
}
gandula.end = (S) => { const { D } = S, B = D.ball; if (B.owner && B.owner.i >= FAN) { D.actors.hold?.(B.owner.i, false); B.owner = null; B.put(clamp(B.x, -FX(13), FX(13)), -BZ + 0.6); } thaw(S); };
/** O caramelo entra em campo; o gandula e um jogador correm atrás. Só onde há cachorro. */
export function* dogInvasion(S) {
  const { D, M } = S, k = S.extra(FAN, 'gandula', 0), h = S.team(M.my)[4] || S.team(M.my)[0], u = S.team(1 - M.my)[5] || S.team(1 - M.my)[0], ref = D.P[REF]; freeze(S); PARTS.clearPath(S, { x: -8, z: -8.6 }, { x: 6, z: -2 }, [k, ref], 5, 0, true); M.dog({ place: [-5.5, -8.6, 1.4], to: [2.2, -4.2], speed: 4.2 }); set(S, k, -7.6, -9.4, 1.2); k.low = false; go(S, k, 1.4, -4.8, V.run); S.officials(12); set(S, ref, 3.4, -7.4, -1.6, 'cs-hips'); set(S, u, 2.0, -7.9, -1.2, 'sh-laugh'); D.act(ref, 'whistle'); D.warm(0.2);
  S.cut(low(D, k, 0.3, { d: 8.5, h: 0.95, w: 2.1, t: 1.5, y: 0.75, lead: 0.3, skip: [k, h, u, ref] })); yield S.T(1.7, 1.3); M.dog({ to: [-1.2, -2.2], speed: 4.6 }); D.emit('life', { id: 'dog', sound: 'bark', near: 1 }); set(S, h, 3.4, -1.0, -1.9); h.low = false; go(S, h, 0.2, -2.0, V.fast); D.warm(0.1); D.at(0.4, () => { h.lock = 0; act(S, h, 'dog-lunge', {}); }); D.at(0.55, () => M.dog({ to: [-6, -4.5], speed: 5.4 })); soft(S, k, 'play'); go(S, k, 0.4, -3.6, V.run);
  S.cut(low(D, { x: 0.6, z: -1.9 }, -0.2, { fix: true, d: 9, h: 0.8, w: 2.9, t: 1.6, y: 0.7, lead: 0, skip: [k, h, u, ref] })); yield S.T(2.0, 1.4); if (!S.full) return; const q = { x: -4.2, z: -6.4 }; M.dog({ place: [q.x + 2.1, q.z + 1.1, -1.9], to: [q.x + 0.98, q.z + 0.5], speed: 1.6 }); set(S, k, q.x, q.z, 1.0); act(S, k, 'dog-lure', {}); D.at(1.3, () => M.dog({ pose: 'sit' })); set(S, h, q.x + 3.6, q.z - 0.5, -1.2, 'sh-laugh'); D.warm(0.1); S.cut(low(D, { x: q.x + 0.7, z: q.z + 0.2 }, 0.3, { fix: true, d: 6.4, h: 0.75, w: 1.6, t: 1.15, y: 0.6, lead: 0, skip: [k, h] })); D.onCrowd?.('clap', {}); yield 2.3;
}
dogInvasion.end = (S) => { S.M.dog('rest'); thaw(S); };

// ---------- Depois do jogo ----------
/** Banho no treinador: chegam por trás com o balde. */
export function* bath(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, c = S.extra(COACH + t, 'coach', t), L = S.team(t), b = L.at(-1), w = L.slice(-6, -1), x = t ? 3 : -3, z = -BZ + 1.8; set(S, c, x, z, 0.2, 'sh-coach-cross'); set(S, b, x - 0.75 * Math.sin(0.2) - 1.1, z - 2.7, 0.4); b.low = false; M.prop(b.i, 'bucket'); go(S, b, x - 0.72 * Math.sin(0.2), z - 0.72, V.jog); w.forEach((p, i) => set(S, p, x + [-1.7, 1.5, 2.3, -2.6, 0.9][i], z + [-0.2, -0.9, -1.3, 0.3, -1.9][i], [0.9, -0.9, -1.5, 1.6, -0.4][i], i % 2 ? 'sh-clap' : 'party')); S.officials(t ? -12 : 12); PARTS.clearPath(S, { x, z: z - 2 }, { x: x + 3.5, z: z + 5 }, [c, b, ...w], 2.4, 0, true); D.warm(0.35);
  S.cut(low(D, { x, z: z - 0.3 }, 0.75, { fix: true, d: 7.5, h: 1.05, w: 1.75, t: 1.55, y: 1.2, lead: 0, skip: [c, b, ...w] })); yield* D.until(() => hyp(b.x - x, b.z - z) < 0.95, 1.6); S.put(b, b.x, b.z, ang(b, c)); const r = act(S, b, 'bucket-dump', {}); D.at(r.contact, () => { M.thing('splash', { x, y: 1.95, z }); act(S, c, 'soaked', {}); D.emit('splash', {}); }); if (S.full) { yield 0.85; S.slow(0.45); yield 0.75; S.slow(1); yield 0.6; S.cut(low(D, c, 0.15, { fix: true, d: 5.2, h: 0.9, w: 1.05, t: 1.3, y: 1.15, lead: 0, skip: [c, b, ...w] })); yield 1.7; } else yield 2.0; M.prop(b.i, 'none');
}
bath.end = (S) => { S.M.thing('splash', null); };
/** Ergue a taça e dá a volta olímpica. */
export function* lap(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, F = S.front(t), [nx, nz] = F.n, [ux, uz] = F.u, C = cap(S, t), L = S.team(t, true).filter((p) => p !== C), P = (u, n) => ({ x: F.x + ux * u + nx * n, z: F.z + uz * u + nz * n }), A = (p, u, n, rel, st, o) => { const q = P(u, n); return set(S, p, q.x, q.z, F.a + rel, st, o); }, cup = () => { const h = D.actors.handPoint(C.i, D.v); M.thing('cup', { x: h.x, y: h.y - 0.12, z: h.z, ry: C.facing }); }; if (!C) return; PARTS.clearPath(S, P(-9, 3), P(12, 3), [C, ...L], 5, 0, true); S.officials(0); [REF, AS1, AS2, COACH, COACH2].forEach((i, k) => { const p = D.P[i]; if (p.out) return; S.put(p, F.x + nx * 15 + ux * k, F.z + nz * 15 + uz * k, 0); if (i >= COACH) S.used.add(i); });
  A(C, 0, 2.6, 0, 'sh-cup-hold'); L.forEach((p, i) => { const k = i - (L.length - 1) / 2; A(p, k * 0.62, 2.6 - 0.75 - (i % 2) * 0.55, 0, i % 3 === 1 ? 'sh-wave-arms' : 'party'); }); D.warm(0.3); act(S, C, 'cup-lift', {}); const run = function* (T) { const e = D.t + T; yield () => { cup(); return D.t >= e; }; }; cup(); S.cut(low(D, P(0, 2.2), F.a + 0.12, { fix: true, d: 8.5, h: 0.95, w: 2.3, t: 1.7, y: 1.35, lead: 0, skip: [C, ...L], move: { d: -0.25 } })); yield* run(1.5); D.onCrowd?.('goal', { side: t ? 'away' : 'home' }); D.onCrowd?.('entrance'); M.show?.(t); if (S.full) { S.slow(0.55); yield* run(0.8); S.slow(1); } yield* run(S.T(1.5, 1.2));
  A(C, -5.5, 1.5, PI / 2, 'sh-cup-run'); C.low = true; { const q = P(9.2, 1.65); go(S, C, q.x, q.z, 3.1); } L.slice(8).forEach((p, i) => A(p, 6 + i * 1.1, 0.5, 0, 'party')); L.slice(0, 8).forEach((p, i) => { A(p, -6.6 - (i >> 1) * 1.15, 1.0 + (i % 2) * 1.15, PI / 2); p.low = false; const q = P(8 - (i >> 1) * 1.15, 1.1 + (i % 2) * 1.15); go(S, p, q.x, q.z, 3.1); D.at(0.2 + i * 0.12, () => S.act(p, ['applaud-high', 'run-arms', 'wave-fans', 'run-spin'][i % 4], {}, 0)); }); D.warm(0.5); cup(); S.cut(low(D, C, F.a + 0.35, { fix: true, d: 9, h: 1.0, w: 2.4, t: 1.8, y: 1.4, lead: 0.15, skip: [C, ...L] })); yield* run(S.T(2.6, 1.8));
}
lap.end = (S) => { S.M.thing('cup', null); };
/** Cumprimentos e aplauso para a torcida. X: { t, result }. */
export function* farewell(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, L = S.team(t, true), O = S.team(1 - t, true), F = S.front(t), [nx, nz] = F.n, [ux, uz] = F.u, n = Math.min(4, L.length, O.length); L.forEach((p, i) => { const o = O[i], x = -4.2 + (i % 4) * 2.6 + (i >> 2) * 0.8, z = 1.5 - (i >> 2) * 2.6, k = i < n; S.put(p, x, z, PI / 2); if (o) S.put(o, x + 0.86, z, -PI / 2); if (o) { D.at(0.05 + (i % 4) * 0.16, () => { act(S, p, i % 4 === 2 ? 'hug' : 'handshake', { mate: o.i, toward: i % 4 === 2 ? o : undefined }); act(S, o, i % 4 === 2 ? 'hug' : 'handshake', { mate: p.i, toward: i % 4 === 2 ? p : undefined }); }); } return k; });
  D.warm(0.1); S.cut(low(D, { x: -1.4, z: 1.5 }, 0.3, { fix: true, d: 8, h: 1.0, w: 2.3, t: 1.5, y: 1.1, lead: 0, skip: [...L.slice(0, 4), ...O.slice(0, 4)], move: { az: 0.05 } })); yield S.T(2.0, 1.3); if (!S.full) return;
  L.forEach((p, i) => { const k = (i - (L.length - 1) / 2) * 0.92, q = { x: F.x + nx * (1.7 + (i % 2) * 0.6) + ux * k, z: F.z + nz * (1.7 + (i % 2) * 0.6) + uz * k }; set(S, p, clamp(q.x, -FX(15.4), FX(15.4)), clamp(q.z, -FZ(10.8), FZ(10.4)), F.a + PI); act(S, p, i % 4 === 3 ? 'wave-fans' : 'applaud-high', {}); }); S.officials(F.x > 6 ? -10 : 13); D.warm(0.2); M.mood(t, 'applause'); S.cut(shot('low', { at: { x: F.x + nx * 1.2, z: F.z + nz * 1.2 }, from: { az: F.a + 0.4, d: 11, h: 1.5 }, w: 3.2, t: 2.1, y: 1.7, clip: 0.3, skip: L, move: { d: -0.4 } })); yield 2.0;
}
/** Derrota: gente no chão, o consolo e a caminhada para o vestiário. X: { t }. */
export function* defeat(S, X = {}) {
  const { D, M } = S, t = X.t ?? M.my, L = S.team(t, true), O = S.team(1 - t), c = S.extra(COACH + t, 'coach', t), st = ['sh-sit-grief', 'sh-hands-knees', 'sh-lie-grief', 'cs-hips', 'cs-beaten']; S.benches(c); S.officials(12); L.forEach((p, i) => set(S, p, -5.5 + (i % 4) * 3.1 + (i >> 2) * 0.9, 1.6 - (i >> 2) * 2.7, 0.4 + i * 0.9, p.gk ? 'cs-beaten' : st[i % 5])); O.forEach((p, i) => set(S, p, 8 + (i % 4) * 1.1, 5.5 - (i >> 2) * 1.2, -1.2, 'party')); const [a, b, e] = [L[1], L[4] || L[0], L[2]]; set(S, a, 0, 0.6, 0.35, 'sh-sit-grief'); set(S, b, -1.3, 0.1, PI / 2); go(S, b, -0.52, 0.42, V.walk); D.at(0.8, () => soft(S, b, 'sh-kneel-hug', { mate: a.i })); if (e) set(S, e, 1.9, -0.6, -0.5, 'sh-hands-knees'); if (L[6] && L[6] !== e) set(S, L[6], 4.4, -3.2, -0.8, 'cs-hips'); D.warm(0.3);
  S.cut(low(D, { x: 0, z: 0.4 }, 0.35, { fix: true, d: 7.5, h: 0.85, w: 1.7, t: 1.35, y: 0.85, lead: 0, skip: L, move: { az: 0.05, d: -0.25 } })); yield S.T(2.3, 1.5);
  const Z = -7.4, W = L.filter((p) => !p.gk).slice(0, 7); W.forEach((p, i) => { set(S, p, 0.9 + i * 1.18, Z + (i % 2) * 0.75 + (i ? 0 : 0.2), -PI / 2 - 0.12, 'sh-walk-sad'); p.low = true; go(S, p, p.x - 14, p.z - 1.6, 1.02 + (i % 3) * 0.05); }); const q = W[0]; if (q) { set(S, c, q.x + 0.03, q.z + 0.54, -PI / 2 - 0.12, 'sh-console', { mate: q.i }); go(S, c, c.x - 14, c.z - 1.6, 1.02); } D.warm(0.5); S.cut(low(D, { x: 0.6, z: Z + 0.6 }, 0.3, { fix: true, d: 9, h: 0.95, w: 2.4, t: 1.55, y: 1.0, lead: 0, skip: [...W, c], clip: 0.3, move: { x: 0, az: -0.05 } })); M.mood(t, 'applause'); yield S.T(2.4, 1.5);
}
defeat.end = thaw;

const T = (fn, pt, end) => { fn.pt = pt; if (end && !fn.end) fn.end = end; return fn; };
/** Cenas completas, pelo nome com que entram em SCENES. */
export const RITES = {
  huddle: T(huddle, 'Roda e grito de guerra', thaw), 'team-photo': T(teamPhoto, 'Foto oficial', thaw), coin: T(coinToss, 'Cara ou coroa', thaw), blessing: T(blessing, 'Bênção no gramado', thaw),
  touchline: T(touchline, 'Treinador na área técnica'), almost: T(almost, 'O banco no quase gol'), surround: T(surround, 'Cercam o juiz'), 'pen-miss': T(penMiss, 'Pênalti perdido'),
  gandula: T(gandula, 'Gandula faz cera'), dog: T(dogInvasion, 'O caramelo invade'), bath: T(bath, 'Banho no treinador'), lap: T(lap, 'Taça e volta olímpica'), farewell: T(farewell, 'Cumprimentos e aplauso', thaw), defeat: T(defeat, 'Cabisbaixos'),
};
/** Legendas das cenas daqui, no formato de Match.caption. */
export function riteCaption(name, X = {}, { teams = [], who = '' } = {}) {
  const club = teams[X.t ?? 0]?.name || ''; const C = { huddle: ['Grito de guerra', club], 'team-photo': ['Foto oficial', club], coin: ['Cara ou coroa', ''], blessing: ['Com fé', club], touchline: ['Na área técnica', club], almost: ['Quase!', club], surround: ['Reclamação', club], 'pen-miss': [X.saved === false ? 'Pênalti para fora' : 'Pênalti defendido', who], gandula: ['Sem pressa', 'O gandula ajuda como pode'], dog: ['Invasão de campo', 'O caramelo quer jogar'], bath: ['Banho no treinador', club], lap: ['É campeão!', club], farewell: ['Fim de jogo', ''], defeat: ['Fim de jogo', club] }[name];
  return C ? { title: C[0], text: C[1] } : null;
}
