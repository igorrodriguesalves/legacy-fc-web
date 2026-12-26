// Cenas de corte da imprensa (docs/CONTRATO.md 19.5): entrevista na zona mista e coletiva do treinador.
// Mesmo padrão das outras (ver cutscenes.js): roteiros que cedem segundos ou condições, S.put() só no instante de um S.cut(). Módulo puro, sem Three.js.
// O cenário e a gente da imprensa vêm por M.press(comando, dados), que é MatchPress.hook() em press-set.js. Sem ela (testes), a cena roda sem painel e sem figurantes.
import './press-poses.js';
import './cutscenes-poses.js';
import { V, AS2, COACH, hyp, X as FX, EZ } from './director/const.js';
import { shot, close, low } from './director/shots.js';
import { toneOf } from './press.js';

const PI = Math.PI, ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), ask = (S, c, d) => S.M.press?.(c, d) ?? null;
/** Figurante de mentira: aceita todos os comandos e não faz nada. */
const NOBODY = new Proxy({}, { get: (_, k) => (k === 'act' ? () => ({ contact: 0, duration: 0 }) : () => NOBODY) });
const cast = (S, n) => { const L = ask(S, 'cast', { n }) || []; return Array.from({ length: n }, (_, i) => L[i] || NOBODY); };
/** Clarões espaçados: nunca mais de dois por segundo, e nenhum com movimento reduzido. */
function flashes(S, who, times) { const { D } = S; times.forEach((t, i) => D.at(t, () => { if (S.calm) return; ask(S, 'flash', { who: who[i % who.length] }); D.emit('press', { kind: 'flash' }); })); }
/** Fora da cena: todo mundo que não é dela some até o fim. */
function clear(S, keep) { const { D } = S, B = D.ball; D.noChase = true; B.owner = null; B.fl = null; B.put(-8, 7.5); B.dead = true; for (const p of D.P) { if (p.i <= AS2) { p.task = null; p.dt = 0; } if (!keep.includes(p)) D.actors.setActive(p.i, false); } }
function restore(S) { const { D } = S; ask(S, 'close'); for (const p of D.P) { if (!p.out) D.actors.setActive(p.i, true); if (p.i <= AS2) p.lock = Math.min(p.lock, D.t); } D.noChase = false; if (!D.over) { D.clearTasks(); D.ball.dead = false; } }

// ---------- Entrevista ----------
/** X: { playerId, mood, h? }. mood: toneOf(). O craque suado na frente do painel; na vitória, o companheiro faz chifrinho; na derrota, resposta curta e cabeça baixa. */
export function* interview(S, X) {
  const { D, M } = S, sad = toneOf(X.mood) < 0, L = S.team(M.my, true), h = X.h && !X.h.out ? X.h : L.find((p) => p.pid === X.playerId) || L.at(-1), mate = S.near(M.my, h, 1)[0], side = (M.tunnel?.x ?? -17) > 0 ? 1 : -1; if (!h) return; X.star = h;
  const K = ask(S, 'open', { kind: 'interview', side }) || { x: side * FX(10.2), z: -EZ(8.9) }, at = (x, z) => ({ x: K.x + x, z: K.z + z }), Q = at(0.1, 1), [rep, radio, cam, pic] = cast(S, 4); clear(S, [h, mate]);
  const near = (w) => (M.aspect < 1 ? w * 0.82 : w), R1 = at(-0.98, 1.62), R2 = at(1.72, 1.85), C = at(2.45, 3.7), P = at(-2.2, 3.4);
  rep.look('press', { color: '#f4f1e8', vest: '#1b4fa3' }).put(R1.x, R1.z, ang(R1, Q), 'pr-mic', { ask: 1 }).gear('mic', 0).gear('tag', 0).face(Q.x, Q.z); radio.look('press', { color: '#7fa3b8', vest: '#c8231f' }).put(R2.x, R2.z, ang(R2, Q), 'pr-mic', { ask: 0, reach: 0.43 }).gear('mic', 1).gear('tag', 1).face(Q.x, Q.z);
  cam.look('press', { color: '#3b434a', vest: '#2b333b' }).put(C.x, C.z, ang(C, Q), 'pr-cam').gear('cam').gear('tag', 2); pic.look('plain', { color: '#8a5a4a' }).put(P.x, P.z, ang(P, Q), 'pr-snap', { up: 1 }).gear('photo', 0);
  D.emit('press', { kind: 'mic' });
  if (sad) { // chega devagar, de cabeça baixa; ninguém tem pressa de perguntar
    const A = at(2.9, 0.75); S.put(h, A.x, A.z, -PI / 2, 'cs-hips'); h.low = true; S.go(h, Q.x, Q.z, V.walk * 1.05, { stop: 0.06, free: true }); D.warm(0.3); S.cut(low(D, at(0.35, 1.1), 0.24, { fix: true, d: 7.6, h: 1.4, w: near(2.1), t: 1.5, y: 1.2, clip: 0.2, skip: D.P, move: { d: -0.22 } })); yield* D.until(() => hyp(h.x - Q.x, h.z - Q.z) < 0.3, S.T(2.4, 1.5));
    S.put(h, Q.x, Q.z, 0, 'play'); S.st(h, 'pr-star', { sad: 1, talk: 0 }); S.hold(h, { x: R1.x, z: R1.z + 1 }); D.emit('press', { kind: 'question' }); D.warm(0.35); D.at(S.T(0.75, 0.4), () => { rep.opt({ ask: 0 }); S.st(h, 'pr-star', { sad: 1, talk: 1 }); });
    S.cut(close(D, h, 0.2, { fix: true, d: 5.2, h: 1.2, y: 1.5, w: near(1.0), t: 1.05, clip: 0.3, skip: D.P, move: { d: -0.2 } })); flashes(S, [pic], [1.3]); yield S.T(2.6, 1.5);
    if (S.full && mate) { const m = at(1.05, 0.55); S.put(mate, at(3, 0.45).x, at(3, 0.45).z, -PI / 2, 'cs-hips'); mate.low = true; S.go(mate, m.x, m.z, V.walk, { stop: 0.06, free: true }); S.hold(h, null); D.warm(0.5); D.at(0.85, () => { S.hold(mate, h); S.act(mate, 'hug', { toward: h }); }); rep.opt({ ask: 0.6 }); S.cut(low(D, at(0.35, 0.9), -0.34, { fix: true, d: 6.6, h: 1.25, w: near(1.7), t: 1.45, y: 1.2, clip: 0.2, skip: D.P, move: { d: 0.3 } })); yield 2.1; }
    return;
  }
  S.put(h, Q.x, Q.z, 0, 'play'); S.st(h, 'pr-star', { talk: 0 }); S.hold(h, { x: R1.x, z: R1.z + 1 }); S.act(h, 'wipe-sweat', {}, 0); D.emit('press', { kind: 'question' }); D.warm(0.3); D.at(S.T(1.15, 0.7), () => rep.opt({ ask: 0 }));
  S.cut(low(D, at(0.25, 1.15), 0.3, { fix: true, d: 7.6, h: 1.45, w: near(2.05), t: 1.5, y: 1.2, clip: 0.2, skip: D.P, move: { d: -0.3 } })); flashes(S, [pic], [0.9]); yield S.T(1.9, 1.15);
  // Close: ele fala, e o companheiro aparece por trás fazendo chifrinho.
  S.st(h, 'pr-star', { talk: 1 }); S.hold(h, { x: K.x - 0.4, z: K.z + 5 }); if (mate) { const m = at(0.6, 0.62), a = at(2.4, 0.55); S.put(mate, a.x, a.z, -PI / 2, 'play'); S.go(mate, m.x, m.z, V.jog, { stop: 0.05, free: true }); D.at(S.T(1.05, 0.75), () => { S.st(mate, 'pr-horns'); mate.low = true; S.hold(mate, { x: K.x, z: K.z + 6 }); }); }
  D.warm(0.12); S.cut(close(D, at(0.3, 1), 0.06, { fix: true, d: 5.4, h: 1.25, y: 1.5, w: near(1.15), t: 1.1, clip: 0.3, skip: D.P, move: { d: -0.14 } })); flashes(S, [pic], [1.6, 2.2]); yield S.T(2.9, 1.7);
  // Percebeu: empurrão, abraço e risada.
  if (S.full && mate) { S.hold(h, mate); S.hold(mate, h); S.st(mate, 'play'); mate.low = false; S.act(h, 'hug', { toward: mate }); D.at(0.12, () => S.act(mate, 'hug', { toward: h })); rep.opt({ ask: 0.6 }); D.warm(0.1); S.cut(low(D, at(0.35, 0.95), -0.32, { fix: true, d: 6.8, h: 1.25, w: near(1.75), t: 1.45, y: 1.2, clip: 0.2, skip: D.P, move: { az: 0.05, d: -0.15 } })); flashes(S, [pic], [0.5, 1.1]); yield 1.9; }
}
interview.end = (S, X) => { const { D } = S, h = X.star; if (h) { h.low = false; D.stance(h, h.gk ? 'keeper' : 'play'); } restore(S); };

// ---------- Coletiva ----------
/** X: { moment: 'pre' | 'post', mood }. O treinador chega à mesa, os flashes, as mãos levantadas e o close nos microfones. */
export function* conference(S, X) {
  const { D, M } = S, my = M.my, tone = toneOf(X.mood), sad = tone < 0, coach = S.extra(COACH + my, 'coach', my), side = (M.tunnel?.x ?? -17) > 0 ? 1 : -1, K = ask(S, 'open', { kind: 'conference', side }) || { x: 0, z: -3.7, coach: [0, -2.58], aide: [1.16, -2.58], table: [0, -1.95], seats: [], sit: 0.44, enter: [-4.1, -2.95], photo: [[-3.7, -0.75], [3.75, -0.6]], cam: [-3.6, 3.4] };
  clear(S, [coach]); const N = Math.min(8, K.seats.length), G = cast(S, N + 4), aide = G[N], cam = G[N + 1], pics = [G[N + 2], G[N + 3]], seats = G.slice(0, N), [cx, cz] = K.coach, T = { x: cx, z: cz }, room = !!K.room, near = (w) => (M.aspect < 1 ? w * 0.8 : w);
  seats.forEach((p, i) => { const [x, z] = K.seats[i]; p.look('plain').put(x, z, ang({ x, z }, T), 'pr-seat', { height: K.sit }).gear('pad', i).face(cx, cz); }); aide.look('aide').put(K.aide[0], K.aide[1], 0, 'pr-coach', { height: K.sit }); cam.look('press', { color: '#3b434a', vest: '#2b333b' }).put(K.cam[0], K.cam[1], ang({ x: K.cam[0], z: K.cam[1] }, T), 'pr-cam').gear('cam').gear('tag', 0); pics.forEach((p, i) => { const [x, z] = K.photo[i]; p.look('plain', { color: i ? '#8a5a4a' : '#4d6b5a' }).put(x, z, ang({ x, z }, T), 'pr-snap', { up: 1 }).gear('photo', i); });
  // Entra por trás da mesa, com a sala fotografando.
  const f = K.enter[0] < cx ? PI / 2 : -PI / 2; S.put(coach, K.enter[0], K.enter[1], f, sad ? 'cs-hips' : 'play'); coach.low = sad; S.go(coach, cx - Math.sin(f) * 0.25, K.enter[1], V.walk * (sad ? 1.05 : 1.3), { stop: 0.06, free: true }); D.warm(0.35); D.emit('press', { kind: 'murmur' }); flashes(S, pics, S.full ? [0.35, 0.85, 1.35, 1.9] : [0.3, 0.8]);
  S.cut(shot('sala', { at: { x: K.x, y: room ? 1.2 : 1.15, z: cz }, from: { az: 0.13 * -Math.sign(f), d: room ? 6.7 : 8.6, h: room ? 1.85 : 2.1 }, w: near(room ? 3 : 2.7), t: 1.45, clip: 0.12, skip: D.P, move: { d: -0.3 } })); yield* D.until(() => Math.abs(coach.x - cx) < 0.4, S.T(2.7, 1.5)); yield 0.1;
  // Sentado, chega perto do microfone.
  S.put(coach, cx, cz, 0, 'play'); coach.low = true; S.st(coach, 'pr-coach', { height: K.sit, lean: 1, talk: 0.2, sad: sad ? 1 : 0, fade: 0.01 }); S.hold(coach, { x: cx - 1.4, z: cz + 6 }); aide.face(cx, cz); D.warm(0.3); D.at(0.5, () => S.st(coach, 'pr-coach', { height: K.sit, lean: sad ? 0.7 : 0.4, talk: 1, sad: sad ? 1 : 0 }));
  S.cut(shot('mesa', { at: { x: cx, y: 1.12, z: cz + 0.2 }, from: { az: 0.36, d: 3.9, h: 1.36 }, w: near(1.3), t: 0.95, clip: 0.15, skip: D.P, move: { az: -0.05, d: -0.12 } })); flashes(S, pics, S.full ? [0.45, 1.2] : [0.4]); yield S.T(2.1, 1.3);
  // Contraplano: as mãos sobem e um deles ganha a palavra.
  if (S.mode < 2 && N) { seats.forEach((p, i) => { p.opt({ up: 0 }); D.at(0.12 + ((i * 5) % 7) * 0.09, () => i % 3 !== 2 && p.opt({ up: 1 })); }); D.at(0.15, () => D.emit('press', { kind: 'murmur' })); if (S.full) D.at(1.15, () => { seats.forEach((p) => p.opt({ up: 0 })); seats[2].gear('mic', 1).opt({ ask: 1 }); D.emit('press', { kind: 'question' }); }); else D.emit('press', { kind: 'question' });
    const q = K.seats[Math.min(2, N - 1)]; S.cut(shot('plateia', { at: { x: K.x + (q[0] - K.x) * 0.35, y: 1.12, z: q[1] + 0.3 }, from: { x: cx - 0.95, y: 1.78, z: cz - 0.55 }, w: near(2.5), t: 1.25, clip: 0.08, free: true, skip: D.P, move: { x: 0.12 } })); yield S.T(2.2, 1.1); }
  // Os microfones na frente, a resposta atrás.
  D.emit('press', { kind: 'mic' }); S.st(coach, 'pr-coach', { height: K.sit, lean: 0.8, talk: sad ? 0.3 : 0.8, sad: sad ? 0.8 : 0 }); S.cut(shot('microfones', { at: { x: cx, y: 1.06, z: K.table[1] }, from: { az: -0.22, d: 2.6, h: 1.12 }, w: near(0.85), t: 0.68, clip: 0.12, sway: 0.3, skip: D.P, move: { d: -0.14, az: 0.05 } })); flashes(S, pics, [0.7]); yield S.T(1.9, 1.1);
}
conference.end = (S) => { const c = S.D.P[COACH + S.M.my]; c.low = false; S.D.stance(c, 'play'); restore(S); };

export const pressScenes = { interview, conference };
/** Tarja das cenas da imprensa, no formato de Match.caption(). T: times; who: nome do craque; club: nome do seu clube. */
export function pressCaption(n, X = {}, { who = '', club = '' } = {}) { if (n === 'interview') return { title: who || 'Zona mista', text: toneOf(X.mood) < 0 ? 'De cabeça baixa, na zona mista' : 'Craque do jogo, na zona mista' }; if (n === 'conference') return { title: 'Coletiva do professor', text: [club, X.moment === 'pre' ? 'antes do jogo' : 'depois do jogo'].filter(Boolean).join(', ') }; return null; }
