// Motor dos movimentos da bola rolando: transforma uma ficha (dados) numa ação que o Actors já sabe tocar, sem mudar o Actors.
//
// Uma FICHA (ver moves-play-*.js) é um objeto simples:
//   pt, fam      nome em português e família
//   c, d         instante do toque na bola (ou do ápice) e duração, em segundos
//   in, out      entrada e saída do gesto (mistura com a locomoção)
//   keys         [[t, { canal: graus ou metros }], ...] nos canais de actors-moves.js. Pode ser função (o, a) => keys.
//   path         [[t, x, z], ...] deslocamento do corpo em metros, no rumo do começo do gesto (x > 0 = esquerda do ator, z > 0 = frente)
//   turn         [[t, graus], ...] giro do corpo inteiro (positivo = para a esquerda)
//   steps        [['R' | 'L', t0, t1, x, z, giro, altura], ...] passos: o pé sai em t0 e pousa em t1 no ponto (x, z) medido do quadril na hora do pouso.
//                Entre um passo e outro o pé fica cravado no gramado: é o que impede a chuteira de escorregar.
//   exit         a partir deste instante a velocidade do `path` vira corrida de verdade e a locomoção assume
//   carry        1: não freia; o gesto acontece por cima da corrida (drible em velocidade)
//   sup, plantZ, hold, plant, maxv, still, jump, next, lying, holdAt, release, late: iguais aos de actors-moves.js
//   ball         [[t, x, y, z] | [t, 'superfície'], ...] caminho da bola durante o gesto, em metros, no referencial do `path`. Com o nome de uma parte do corpo
//                ('inside', 'instep', 'chest'...) a posição sai da pose e fica gravada em moves-play-hits.js. '^' no fim: bola no ar.
//   short        deslize que aceita `opts.reach` (distância até a bola): o número é quanto o pé fica adiante do quadril no toque
//   from, go     velocidade da bola ao chegar e ao sair (metros por segundo, mesmo referencial): bancada e diretor
// Tudo é escrito para o pé/lado DIREITO; `foot: -1` espelha (inclusive passos, giro, caminho e bola).
import { scale, CAMPO } from './scale.js';
import { CH, C, MIRROR, MSIGN, compile, sample } from './actors-moves.js';
import { HITS } from './moves-play-hits.js';

const D = Math.PI / 180, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
export const BALL_R = scale.real ? CAMPO.ball / 1.0556 : 0.19, GRAV = scale.real ? CAMPO.g / 1.0556 : 10.4;   // raio da bola e gravidade em metros do corpo (0,2 e 11 na cena antiga; na proporção real, os da régua)

// ---- Montadores de pose: valores em ordem, `_` pula ----
export const _ = undefined;
const pk = (names, extra) => { const N = names.split(' '); return (...v) => { const o = { ...extra }; v.forEach((x, i) => { if (x !== undefined) o[N[i]] = x; }); return o; }; };
/** Tronco e cabeça: inclina à frente, gira, tomba de lado; cabeça idem. */
export const T = pk('sp sy sr hp hy hr');
/** Quadril: altura, lado, frente (metros); arfagem, tombo, giro (graus). */
export const B = pk('py px pz rp rr ry');
/** Pernas livres (cinemática direta): quadril, joelho, abre, gira para fora, ponta do pé. */
export const RL = pk('Rh Rk Ra Rt Rf', { ikR: 0 }), LL = pk('Lh Lk La Lt Lf', { ikL: 0 });
/** Pés no chão. */
export const onR = { ikR: 1 }, onL = { ikL: 1 }, on = { ikL: 1, ikR: 1 };
/** Braços: ombro à frente, abre, cotovelo (esquerdo e depois direito) e giro. */
export const AR = pk('Ls Lo Le Rs Ro Re Lw Rw');
/** Os dois braços iguais. */
export const A2 = (s, o, e, w) => { const r = { Ls: s, Lo: o, Le: e, Rs: s, Ro: o, Re: e }; if (w !== undefined) { r.Lw = w; r.Rw = w; } return r; };
/** Alvo de cada mão no referencial do peito (metros); k é o peso. */
export const LH = (x, y, z, p = 0.2, k = 1) => ({ LX: x, LY: y, LZ: z, LP: p, LI: k }), RH = (x, y, z, p = 0.2, k = 1) => ({ RX: -x, RY: y, RZ: z, RP: p, RI: k });
export const HH = (x, y, z, p = 0.2, k = 1) => ({ ...LH(x, y, z, p, k), ...RH(x, y, z, p, k) });
export const free = { LI: 0, RI: 0 };
/** Bola abraçada no peito: uma mão por baixo, outra por cima. */
export const HUG = { ...LH(0.03, -0.13, 0.41, 0.3), ...RH(0.06, 0.16, 0.42, 0.45) };
/** Junta poses. */
export const P = (...o) => Object.assign({}, ...o);
/** Pose de repouso do fim de quase todo gesto. */
export const REST = P(T(4, 0, 0, 0, 0, 0), B(0, 0, 0, 0, 0, 0), AR(0, 13, 28, 0, 13, 30, 0, 0));

/** Caído: de costas, de bruços e de lado (segurando a canela). `gnd: 1` encosta o ponto mais baixo no gramado. */
export const SUPINE = P(B(0, 0, 0, -86, 0, 0), { gnd: 1, jy: 0 }, T(10, 0, 0, 20, 0, 0), RL(26, 50, 5, 0, 20), LL(44, 78, 5, 0, 10), AR(24, 56, 34, 20, 60, 30, 0, 0));
export const PRONE = P(B(0, 0, 0, 86, 0, 0), { gnd: 1, jy: 0 }, T(-8, 0, 0, -26, 0, 0), RL(-4, 16, 8, 0, 45), LL(-6, 10, 9, 0, 45), AR(70, 46, 118, 66, 50, 122, 0, 0));
export const SIDE = P(B(0, 0, 0, 8, 84, 0), { gnd: 1, jy: 0 }, T(32, 0, 0, 22, 0, 0), RL(62, 88, 4, 0, 20), LL(84, 104, 6, 0, 25), AR(62, 4, 28, 70, 6, 38, 0, 0));
/** Fim de todo carrinho, e começo de `up-slide`: sentado no quadril, uma perna dobrada por baixo. */
export const SLIDE_END = P(T(38, 0, 0, -10, 0, 0), B(-0.83, 0, 0, -32, -8, 0), { gnd: 1, jy: 0 }, RL(58, 42, 5, 0, -6), LL(80, 134, 30, 76, 36), AR(-30, 30, 30, 44, 24, 40, 0, 0));
/** Passos de corrida: lista de pousos [[pé, instante], ...]. O pé sai do chão quando o outro pousa (menos `air`). */
export function strides(L, { x = 0.09, z = 0.3, air = 0.03, h, w } = {}) { const last = { L: 0, R: 0 }, r = []; L.forEach(([f, t, zz, xx, ww], i) => { const o = f === 'L' ? 'R' : 'L', t0 = Math.max(0.01, i ? L[i - 1][1] - air : t - 0.24); r.push([f, Math.max(t0, last[f] + 0.02), t, (f === 'L' ? 1 : -1) * (xx ?? x), zz ?? z, ww ?? w, h]); last[f] = t; void o; }); return r; }

/** Curva suave por chaves [[t, a, b]...]: valor da coluna k. */
export function curve(K, t, k = 1) { if (!K.q) K.q = []; const q = K.q[k] || (K.q[k] = { t: K.map((r) => r[0]), v: K.map((r) => r[k]) }); return sample(q, t); }
const SW = MIRROR.map((m) => m);

/** Números de uma ação: a mesma semente dá sempre a mesma pequena variação. */
const hash = (n) => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
const ARM = new Set(['Ls', 'Lo', 'Le', 'Lw', 'Rs', 'Ro', 'Re', 'Rw'].map((k) => C[k])), HEAVY = new Set(['Lh', 'Rh', 'Lk', 'Rk'].map((k) => C[k]));

/** Perna livre que só aparece no meio do gesto: até a chave anterior ela está no chão. `flip` espelha as chaves de fábrica. */
function legs(L, S) {
  if (L.ok) return L; L.ok = true; if (S.flip) L.forEach((q) => { q[1] = flip(q[1]); });
  for (const c of ['ikL', 'ikR']) { const i = L.findIndex((q) => c in q[1]); if (i > 0 && L[i][1][c] < 1) L[i - 1][1] = { ...L[i - 1][1], [c]: 1 }; }
  for (const c of ['LI', 'RI']) { const i = L.findIndex((q) => c in q[1]); if (i > 0 && L[i][1][c] > 0) L[i - 1][1] = { ...L[i - 1][1], [c]: 0 }; } return L;
}
/** Pose espelhada: esquerda vira direita. */
export function flip(k) { const r = {}; for (const c in k) { const i = C[c]; if (i === undefined) r[c] = k[c]; else r[CH[SW[i]]] = k[c] * MSIGN[i]; } return r; }

/** O corpo passa por cima do pé de apoio: quanto o quadril avança num chute de quem está parado (metros). Quem já vem correndo tem isso de graça. */
const over = (c, d) => [[0, 0, 0], [c * 0.55, 0, 0.07], [c, 0, 0.2], [c + 0.2, 0, 0.29], [d, 0, 0.33]];
/** Ficha com as partes que dependem das opções (`dyn`: altura do salto, alcance do voo, bola) e da velocidade do ator (avanço do corpo). */
export function resolve(s, o = {}, a = { scale: 1.055 }) {
  let r = typeof s.dyn === 'function' ? { ...s, bk: null, ...s.dyn(o, a) } : s; if (r.jump && o.height !== undefined && s.dyn) r.j0 = s.dyn(s.opts || {}, a).jump?.[2];
  if (o.reach !== undefined && s.short && s.path) { const p = s.path, k = cl((o.reach / (a.scale || 1.055) - s.short) / curve(p, s.c, 2), 0.35, 1.05); r = { ...r, bk: null, path: p.map((q) => [q[0], q[1], q[2] * k]), shift: p.map((q) => [q[0], 0, q[2] * (1 - k)]) }; if (r.ball) r.ball = r.ball.map((q) => (typeof q[1] === 'string' ? q : [q[0], q[1], q[2], q[3] - curve(r.shift, q[0], 2), q[4]])); } // carrinho curto: mesma pose, menos chão
  if (!r.sup || r.carry || r.c < 0.2 || (r.plantZ ?? 0.4) < 0.28) return r;
  const k = 1 - cl(((a.speed || 0) / a.scale - 0.4) / 1.6), Q = over(r.c, r.d), t = [...new Set([...Q, ...(r.path || [])].map((q) => q[0]))].sort((x, y) => x - y), B = r.path || [[0, 0, 0], [r.d, 0, 0]], q = { ...r, bk: null, shift: Q.map((x) => [x[0], 0, x[2] * (1 - k)]) };
  if (k > 0.01 || r.path) q.path = t.map((x) => [x, curve(B, x, 1), curve(B, x, 2) + curve(Q, x, 2) * k]); return q;
}

/** Ficha → função (opções, ator) que o Actors chama em act(). */
export function build(name, s) {
  const fn = (o, a) => {
    const seed = o.seed ?? ((a.i ?? 0) * 13.7 + (a.vn = ((a.vn || 0) + 1) % 997) * 3.1), z = o.plain ? 0 : 1, h = (k) => (hash(seed + k * 7.3) - 0.5) * 2 * z;
    // Variação: braços mais ou menos abertos, tronco um tico diferente, ritmo de cada um, passada do biotipo.
    const va = 1 + 0.13 * h(1) + ((a.kA ?? 1) - 1) * 0.35 * z, vl = 2.2 * h(2), vt = 1 + 0.035 * h(3), asym = 5 * h(4), head = 2.5 * h(5);
    const sp = resolve(s, o, a), w = (t) => t * vt, keys = legs(typeof sp.keys === 'function' ? sp.keys(o, a) : sp.keys, sp).map(([t, k]) => [w(t), k]);
    const mov = !!(sp.path || sp.turn), act = {
      contact: w(sp.c), dur: w(sp.d), in: sp.in ?? 0.09, out: sp.out ?? (sp.next ? Number.MIN_VALUE : 0.22), late: sp.late ?? 0, keys, spec: sp, vt,
      root: !sp.carry && (mov || sp.root) ? [[0, 0, 0], [w(sp.d), 0, 0]] : null, jump: sp.jump ? [w(sp.jump[0]), w(sp.jump[1]), sp.jump[2]] : null,
      proc(set, t) { run(this, a, set, t / vt, { va, vl, asym, head }); },
    };
    for (const k of ['sup', 'plant', 'plantZ', 'maxv', 'still', 'next', 'lying', 'loop', 'prop', 'board', 'arms', 'keep']) if (sp[k] !== undefined) act[k] = sp[k];
    for (const k of ['hold', 'holdAt', 'release']) if (sp[k] !== undefined) act[k] = w(sp[k]);
    if (sp.sup && sp.plant === undefined) act.plant = 1; // o pé de apoio sempre dá o último passo
    if (sp.sup && sp.hold === undefined) act.hold = w(sp.c + 0.18); // sem isto o motor não leva o pé de apoio até o lado da bola
    if (sp.ball || sp.hit) act.ballAt = (b, out) => ballWorld(name, sp, act.A || b.act, b, act.vt, out);
    if (sp.grip) act.grip = (t, b) => grips(name, sp, b.act, b, t / vt);
    return act;
  };
  fn.auto = s.foot === 'auto'; fn.spec = s; return fn;
}

function run(A, a, set, t, v) {
  const S = A.spec, m = A.m, P = a.P, live = A === a.act;
  // Variação dos braços e do tronco por cima das chaves.
  const e = sm(t / 0.2) * sm((S.d - t) / 0.3); if (!S.exact) { P[C.sp] += v.vl * e; P[C.hp] += (v.head - v.vl * 0.5) * e; for (const c of ARM) P[c] += (P[c] * (v.va - 1) * (c === C.Le || c === C.Re ? 0.5 : 1)) * e; P[C.Lo] += v.asym * e * 0.6; P[C.Ro] -= v.asym * e * 0.6; }
  if (S.proc) S.proc(m < 0 ? (k, x) => { const c = C[k]; set(CH[SW[c]], x * MSIGN[c]); } : set, t, a, A);
  if (!live) return;
  if (!A.K && A.o.toward && (S.turn || S.path) && !S.carry) A.o = { ...A.o, toward: undefined, rumo: Math.atan2(A.o.toward.x - a.x, A.o.toward.z - a.z) }; // o rumo do gesto manda no corpo; o motor não disputa o giro
  const K = A.K || (A.K = { t: 0, x: 0, z: 0, w: 0, f: A.o.rumo ?? (A.o.toward ? Math.atan2(A.o.toward.x - a.x, A.o.toward.z - a.z) : a.f), F: [{}, {}] }), s = a.scale, c = Math.cos(K.f), n = Math.sin(K.f), out = S.exit !== undefined && t >= S.exit;
  if (A.o.meet && t < S.c) meet(A, a, K, t, S, c, n, s);
  const at = (q) => (S.path ? [curve(S.path, q, 1) * m * s, curve(S.path, q, 2) * s] : [0, 0]), tw = (q) => (S.turn ? curve(S.turn, q, 1) * m * D : 0);
  if (!out) {
    const p = at(t), dx = p[0] - K.x, dz = p[1] - K.z; a.x += c * dx + n * dz; a.z += -n * dx + c * dz; K.x = p[0]; K.z = p[1];
    if (A.o.rumo !== undefined) a.f += wrap(K.f + K.w - a.f) * (1 - Math.exp(-(t - K.t) * 16)); K.t = t;
    if (S.turn) { const w = tw(t), d = w - K.w; K.w = w; a.f += d; if (S.carry && d) { const cd = Math.cos(d), sd = Math.sin(d), x = a.vx; a.vx = x * cd + a.vz * sd; a.vz = -x * sd + a.vz * cd; } }
  } else if (!K.ex) { // o que era gesto vira corrida
    K.ex = true; if (S.turn) { const d = tw(S.exit) - K.w; a.f += d; K.w += d; } if (S.path) { const q = at(S.exit), r = at(S.exit - 0.05), k = A.rate / 0.05 / A.vt, dx = (q[0] - r[0]) * k, dz = (q[1] - r[1]) * k; a.vx += c * dx + n * dz; a.vz += -n * dx + c * dz; } A.root = null; A.still = 0; a.fv = 0; stride(a);
  }
  if (!S.steps || out || t >= S.d - (S.rel ?? 0.34)) return; const brake = S.path || S.still ? 1.9 : 1; if (!S.run && !S.carry && a.speed > (K.go ? brake * 0.6 : brake)) { K.go = true; K.F[0].on = K.F[1].on = false; return; } // ainda embalado (ou gesto só de tronco, andando): os pés são da corrida até o corpo frear
  K.go = false; feet(A, a, K, t, S, m, at, tw, c, n, s);
}

/** `opts.meet = { x, y, z }`: a bola está (ou vai estar) nesse ponto do mundo no instante do toque. O corpo corrige o caminho aos poucos,
 *  contando com o deslocamento que o gesto ainda vai fazer e com a inércia da corrida, para a parte certa do corpo cair em cima dela. */
function meet(A, a, K, t, S, c, n, s) {
  const M = A.o.meet, q = ballAt(A.name, S, S.c, A.m), t0 = K.mt ?? t, k = A.vt / A.rate, dt = (t - t0) * k, rem = (S.c - t) * k; K.mt = t; if (!q || dt <= 0) return;
  const v = a.speed, cap = A.root || A.still || !a.goal ? 0 : Math.min(v, S.maxv ?? v), br = A.root || A.still ? 13 : 10, tb = Math.min(rem, (v - cap) / br), run = v > 0.05 ? (v * tb - br * tb * tb / 2 + cap * (rem - tb)) / v : 0;
  const x = q[0] * s - K.x, z = q[2] * s - K.z, ex = M.x - (a.x + c * x + n * z + a.vx * run), ez = M.z - (a.z - n * x + c * z + a.vz * run), l = Math.hypot(ex, ez), g = Math.min(1, dt / Math.max(rem, dt)), m = l > 1e-4 ? Math.min(l * g, (M.v ?? 3.2) * dt) / l : 0; if (l > (M.far ?? 1.6)) return; a.x += ex * m; a.z += ez * m;
}
/** Entrada na corrida com um pé no ar: a fase da passada sai de onde o pé cravado está, e o outro termina a passada que já vinha dando. */
function stride(a) {
  const F = a.foot, v = Math.hypot(a.vx, a.vz), k = F[0].plant ? 0 : 1, q = F[k], o = F[1 - k]; a.gait = false; if (!q.plant || o.plant || v < 0.3) return;
  const vm = v / a.scale, du = curve(GAIT, vm, 1), L = curve(GAIT, vm, 2) * (a.kS ?? 1) * a.scale * du, fw = ((q.x - a.x) * a.vx + (q.z - a.z) * a.vz) / v, p = du * cl(0.43 - fw / L, 0.05, 0.9);
  a.gait = true; a.phase = (p + k * 0.5) % 1; o.x0 = o.x; o.z0 = o.z; o.w0 = o.yaw; o.p0 = o.p; o.s = (p + 0.5) % 1; if (o.s < du) o.s = 0.999; else o.s = Math.min(o.s, 0.9);
}
/** Velocidade → fração de apoio e comprimento da passada (as tabelas DU e ST de actors.js). */
const GAIT = [[0, 0.72, 0.55], [0.8, 0.65, 1], [1.5, 0.61, 1.4], [2.3, 0.47, 1.85], [3.5, 0.37, 2.5], [5, 0.31, 3.3], [7, 0.26, 4.1], [9, 0.23, 4.6]];

/** Quanto o pé cravado pode ficar longe do quadril antes de pedir um passo (metros). */
const REACH = 0.72;
/** Pés cravados: cada um fica onde pousou até o passo seguinte. */
function feet(A, a, K, t, S, m, at, tw, c, n, s) {
  const P = a.P, k = A.vt / A.rate; a.gait = false;
  for (let i = 0; i < 2; i++) {
    const q = a.foot[i], F = K.F[i], me = (i === 1) === (m > 0) ? 'R' : 'L'; q.idle = false;
    if (P[i ? C.ikR : C.ikL] < 0.04) { F.on = false; continue; }
    if (!F.on) { F.on = true; F.x = q.x; F.z = q.z; F.y = q.y; F.p = q.p; F.w = q.yaw; F.k = -1; }
    let j = -1; for (let l = 0; l < S.steps.length; l++) { const g = S.steps[l]; if (g[0] === me && g[1] <= t) j = l; }
    const g = S.steps[j];
    if (g && t < g[2]) {
      if (F.k !== j) { F.k = j; F.x0 = F.x; F.z0 = F.z; F.w0 = F.w; F.y0 = F.y; F.p0 = F.p; F.t0 = t; }
      const u = cl((t - F.t0) / Math.max(0.03, g[2] - F.t0)), r = (g[2] - t) * k, p1 = at(g[2]), dx = p1[0] - K.x, dz = p1[1] - K.z, f1 = a.f + tw(g[2]) - K.w, cf = Math.cos(f1), sf = Math.sin(f1), ox = g[3] * m * s, oz = g[4] * s, yaw = f1 + (g[5] === undefined ? (me === 'R' ? -9 : 9) : g[5]) * m * D;
      const X = a.x + a.vx * r + c * dx + n * dz + cf * ox + sf * oz, Z = a.z + a.vz * r - n * dx + c * dz - sf * ox + cf * oz, e = sm(u), L = Math.hypot(X - F.x0, Z - F.z0) / s, fw = ((X - F.x0) * Math.sin(yaw) + (Z - F.z0) * Math.cos(yaw)) / s, h = g[6] ?? Math.min(0.17, 0.045 + L * 0.1);
      F.x = lerp(F.x0, X, e); F.z = lerp(F.z0, Z, e); F.w = F.w0 + wrap(yaw - F.w0) * e; F.y = lerp(F.y0, 0, u) + h * Math.sin(Math.PI * Math.pow(u, 0.85));
      const push = Math.sin(Math.PI * cl(u / 0.62)) * lerp(12, 34, cl(L)), land = cl(fw / 0.5, -0.7) * -13 * sm((u - 0.5) / 0.3) * (1 - sm((u - 0.88) / 0.12)); F.p = lerp(F.p0, 0, sm(u * 1.4)) + push + land; q.plant = false;
      F.a = null;
    } else {
      if (g && F.k !== j && g[2] <= t) { F.k = j; } const hx = (me === 'L' ? 0.11 : -0.11) * m * s, hz = 0.05 * s, cf = Math.cos(a.f), sf = Math.sin(a.f), vx = a.vx, vz = a.vz; // entrou embalado e o corpo passou do pé: um passo a mais para não ficar de perna aberta
      if (!F.a && K.F[1 - i].on !== false && !K.F[1 - i].air && Math.hypot(F.x - a.x, F.z - a.z) > REACH * s && t < S.d - 0.3) F.a = { t0: t, x: F.x, z: F.z, w: F.w, y: F.y, p: F.p };
      if (F.a) { const u = cl((t - F.a.t0) / 0.2), r = (0.2 - (t - F.a.t0)) * k, e = sm(u), X = a.x + vx * r * 0.7 + cf * hx + sf * hz, Z = a.z + vz * r * 0.7 - sf * hx + cf * hz; F.x = lerp(F.a.x, X, e); F.z = lerp(F.a.z, Z, e); F.w = F.a.w + wrap(a.f + (me === 'R' ? -9 : 9) * m * D - F.a.w) * e; F.y = lerp(F.a.y, 0, u) + 0.1 * Math.sin(Math.PI * u); F.p = lerp(F.a.p, 0, e) + 24 * Math.sin(Math.PI * cl(u / 0.7)); q.plant = false; if (u >= 1) { F.a = null; F.y = 0; F.p = 0; q.plant = true; } }
      else { F.y = Math.max(0, F.y - 0.02); F.p *= 0.6; q.plant = true; }
    }
    F.air = !q.plant;
    q.x = F.x; q.z = F.z; q.y = F.y; q.p = F.p; q.yaw = F.w;
  }
}

/** Mãos presas a alguma coisa: `grip: [[t, [x, y, z, cotovelo] | 'ball' | null (esquerda), idem (direita), peso], ...]`, em metros do corpo no referencial do ator. */
function grips(name, S, A, a, t) {
  const L = typeof S.grip === 'function' ? S.grip(A.o, a) : S.grip, m = A.m; let i = -1; while (i < L.length - 1 && L[i + 1][0] <= t) i++; const p = L[Math.max(0, i)], q = L[Math.min(L.length - 1, i + 1)], u = q === p ? 1 : sm((t - p[0]) / (q[0] - p[0] || 1)), wt = i < 0 ? 0 : lerp(p[3] ?? 1, q[3] ?? 1, u); if (wt < 0.002) return null;
  let B = null; const side = (row, h) => { // h: 1 esquerda, 2 direita
    let g = row[h]; if (g !== 'ball' && m < 0) g = row[3 - h]; if (!g) return null; if (g !== 'ball') return [m * g[0], g[1], g[2], g[3] ?? 0.2];
    if (!B) { const bk = S.bk || (S.bk = ballKeys(name, S)), w = ballAt(name, S, S.from ? Math.max(t, bk[0][0]) : t, m, [0, 0, 0]), Q = A.K || { x: 0, z: 0, f: a.f }, d = a.f - Q.f, c = Math.cos(d), n = Math.sin(d), x = w[0] - Q.x / a.scale, z = w[2] - Q.z / a.scale; B = [c * x - n * z, w[1], n * x + c * z]; }
    return [B[0] + (h === 1 ? 1 : -1) * (S.wide ?? 0.165), B[1] + (S.under ?? -0.03), B[2] - (S.behind ?? 0.02), S.elbow ?? 0.3]; };
  const mix = (h) => { const x = side(p, h), y = side(q, h); if (!x || !y) { const o = x || y; return o && [o[0], o[1], o[2], o[3], (x ? 1 - u : u) * wt]; } return [lerp(x[0], y[0], u), lerp(x[1], y[1], u), lerp(x[2], y[2], u), lerp(x[3], y[3], u), wt]; };
  return [mix(1), mix(2)];
}

// ---- Bola durante o gesto ----
/** Bola encaixada: entre as duas mãos, colada no peito (ou em `carryAt`, no referencial do ator, para quem leva a bola debaixo do braço). */
function handBall(a, S, out) {
  const { T, R } = a, c = Math.cos(a.f), n = Math.sin(a.f), s = a.scale; let x, y, z; if (S.carryAt) { x = S.carryAt[0] * a.act.m + a.T[0][0]; y = S.carryAt[1] + a.T[0][1] - 0.95; z = S.carryAt[2] + a.T[0][2]; }
  else { const h = [0, 1, 2].map((k) => (T[7][k] + T[10][k] + (R[7][k * 3 + 1] + R[10][k * 3 + 1]) * -0.09) / 2), d = [0, 1, 2].map((k) => h[k] - T[2][k]), l = Math.hypot(d[0], d[1], d[2]) || 1, e = lerp(0.31 - l, 0, sm((l - 0.47) / 0.13)); x = h[0] + d[0] / l * e; y = Math.max(BALL_R, h[1] + d[1] / l * e); z = h[2] + d[2] / l * e; }
  return out.set(a.x + s * (c * x + n * z), y * s + a.base, a.z + s * (-n * x + c * z));
}
/** Bola do gesto no mundo (coordenadas do grupo dos atores), ou null depois que ela sai do corpo. */
function ballWorld(name, S, A, a, vt, out) {
  if (S.keepBall !== undefined && A.t / vt > S.keepBall) return handBall(a, S, out); const t = A.t / vt, L = S.bk || (S.bk = ballKeys(name, S)); if (!L || t > L[L.length - 1][0] + 0.02) return null; const q = ballAt(name, S, Math.min(L[L.length - 1][0], Math.max(t, S.from ? L[0][0] : t)), A.m), K = A.K || { x: 0, z: 0, f: A.o.rumo ?? (A.o.toward ? Math.atan2(A.o.toward.x - a.x, A.o.toward.z - a.z) : a.f) }, c = Math.cos(K.f), n = Math.sin(K.f), s = a.scale, x = q[0] * s - K.x, z = q[2] * s - K.z; return out.set(a.x + c * x + n * z, q[1] * s + a.base, a.z - n * x + c * z);
}

/** Fração da altura do salto no instante t (parábola do motor). */
export const arc = (S, t) => { const u = S.jump ? (t - S.jump[0]) / (S.jump[1] - S.jump[0]) : 0; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
/** Chaves da bola já resolvidas: [t, x, y, z, preso]. */
export function ballKeys(name, S) {
  if (!S.ball && !S.hit) return null; const L = S.ball || [[S.c, S.hit]], H = HITS[name] || [], hop = S.j0 === undefined ? 0 : (S.jump[2] - S.j0) * arc(S, S.c); let k = 0;
  return L.map((q) => (typeof q[1] === 'string' ? (() => { const p = H[k++] || [0, BALL_R, 0.5]; return [q[0], p[0], p[1] + hop, p[2] - (S.shift ? curve(S.shift, q[0], 2) : 0), q[4] ?? q[2]]; })() : [q[0], q[1], q[2], q[3], q[4]]));
}
/** Posição da bola em t (segundos da ficha), em metros no referencial do caminho: [x, y, z]. m espelha. */
export function ballAt(name, S, t, m = 1, out = [0, 0, 0]) {
  const L = S.bk || (S.bk = ballKeys(name, S)); if (!L) return null; const n = L.length, a = L[0], b = L[n - 1]; let x, y, z;
  if (t <= a[0]) { const v = S.from || [0, 0, 0], d = a[0] - t; x = a[1] - v[0] * d; z = a[3] - v[2] * d; y = a[2] - v[1] * d - (v[1] || a[2] > BALL_R + 0.05 ? GRAV / 2 * d * d : 0); if (S.from && y < BALL_R) y = BALL_R + Math.min(0.5, (BALL_R - y) * 0.5); }
  else if (t >= b[0]) { const v = S.go || [0, 0, 0], d = t - b[0]; x = b[1] + v[0] * d; z = b[3] + v[2] * d; y = b[2] + v[1] * d - (v[1] || b[2] > BALL_R + 0.05 ? GRAV / 2 * d * d : 0); if (!S.stay && y < BALL_R) y = BALL_R; if (S.stay) y = b[2]; }
  else { let i = 0; while (L[i + 1][0] < t) i++; const p = L[i], q = L[i + 1], u = (t - p[0]) / (q[0] - p[0]); x = curve(L, t, 1); z = curve(L, t, 3); if (!p[4] && (p[2] > BALL_R + 0.03 || q[2] > BALL_R + 0.03)) { x = lerp(p[1], q[1], u); z = lerp(p[3], q[3], u); y = lerp(p[2], q[2], u) + GRAV / 2 * (t - p[0]) * (q[0] - t); } else y = curve(L, t, 2); }
  out[0] = x * m; out[1] = Math.max(BALL_R, y); out[2] = z; return out;
}
export { C, CH, compile, sample, cl, lerp, sm };
