// Malha dos atores: o mesmo esqueleto de actors-body.js, com corpo de atleta, uniforme com volume, mão com dedos, chuteira com trava e cabelo.
// Três níveis do mesmo molde: herói (close), médio (grupo) e longe (câmera de cima, com o custo da malha antiga). Quem escolhe é actors-look.js. Medidas em metros de um adulto de 1,80; frente +z, esquerda do ator +x.
//
// Cada vértice tem dois ossos [pai, filho, peso do filho]. A junta gira em volta do pivô do FILHO (ver SKIN em actors-look-mat.js), por isso joelho e cotovelo não murcham.
// aAlt é a segunda forma do vértice: calça na perna, manga comprida no braço, camisa para dentro no tronco, luva na mão.
import * as THREE from './three.js';
import { STYLES } from './appearance.js';
export { STYLES };

export const PART = { shirt: 1, sleeve: 2, arm: 3, hand: 4, shorts: 5, leg: 6, boot: 7, sole: 8, head: 9, neck: 10, hair: 11, collar: 12, ear: 13, band: 14, whistle: 15, wrist: 16, strap: 17, card: 18, flap: 19, costume: 20 };
/** Peças que só aparecem quando o ator usa (bit na aparência). */
export const OPT = { captain: 1, gloves: 2, ref: 3, polo: 4, wristL: 5, wristR: 6, studs: 7 };

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));
/** Curva suave que passa por todas as linhas da tabela; f vai de 0 a n - 1. */
function curve(T, f) { const n = T.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(f))), t = f - i, a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(n, i + 2)], t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) / 2, h2 = 3 * t2 - 2 * t3, h3 = (t3 - t2) / 2, L = b.length, o = new Array(L); for (let k = 0; k < L; k++) o[k] = h0 * b[k] + h1 * (c[k] - a[k]) + h2 * c[k] + h3 * (d[k] - b[k]); return o; }
/** Lê a tabela pela primeira coluna (altura crescente). */
function at(T, y) { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; return curve(T, i + cl((y - T[i][0]) / (T[i + 1][0] - T[i][0]))); }
/** Elipse mais ou menos quadrada: meia-largura, frente, costas e expoente. */
const oval = (t, x, f, b, n = 2) => { const s = sin(t), c = cos(t), e = 2 / n; return [Math.sign(s) * Math.pow(abs(s), e) * x, Math.sign(c) * Math.pow(abs(c), e) * (c > 0 ? f : b)]; };

export class Mold {
  constructor() { this.p = []; this.a = []; this.b = []; this.x = []; this.i = []; this.m = []; }
  get n() { return this.p.length / 3; }
  /** o: { alt, k: sombra fixa, opt: peça opcional, u, w: livres (balanço do pano, índice do cabelo) } */
  v(P, B, part, o = {}) { const A = o.alt || P; this.p.push(P[0], P[1], P[2]); this.a.push(A[0], A[1], A[2]); this.b.push(B[0], B[1] ?? B[0], B[2] || 0, part); this.x.push(o.k ?? 1, o.opt || 0, o.u || 0, o.w || 0); if (o.nor) this.m.push([this.n - 1, ...o.nor]); return this.n - 1; }
  tri(a, b, c, flip) { if (flip) this.i.push(a, c, b); else this.i.push(a, b, c); }
  /** Malha de linhas × colunas. fn(r, c) devolve o índice do vértice. closed liga a última coluna à primeira. */
  grid(R, C, fn, { closed = true, flip = false, capA = false, capB = false } = {}) {
    const G = []; for (let r = 0; r <= R; r++) { const q = []; for (let c = 0; c < C + (closed ? 0 : 1); c++) q.push(fn(r, c)); G.push(q); }
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const d = closed ? (c + 1) % C : c + 1, a = G[r][c], b = G[r][d], e = G[r + 1][d], f = G[r + 1][c]; this.tri(a, b, e, flip); this.tri(a, e, f, flip); }
    for (const [on, q, f] of [[capA, G[0], !flip], [capB, G[R], flip]]) if (on) for (let c = 1; c < q.length - 1; c++) this.tri(q[0], q[c], q[c + 1], f);
    return G;
  }
  /** Tubo fino por pontos [x, y, z, raio], preso a um osso. Fecha a ponta. */
  rope(P, seg, bone, part, o = {}) {
    const N = P.length, F = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), r = o.ref || [0, 0, 1], u = new THREE.Vector3(...r).cross(d).normalize(), v = d.clone().cross(u); return [u, v]; });
    this.grid(N - 1, seg, (r, c) => { const t = c / seg * TAU, [u, v] = F[r], p = P[r], q = p[3], f = o.flat || 1; const D = [0, 1, 2].map((k) => { const e = k === 0 ? 'x' : k === 1 ? 'y' : 'z'; return cos(t) * u[e] * f + sin(t) * v[e]; }), X = [0, 1, 2].map((k) => p[k] + D[k] * q); return this.v(X, [bone], part, { ...o, alt: o.fat ? [0, 1, 2].map((k) => p[k] + D[k] * (q + o.fat)) : null }); }, { capB: true, flip: o.flip });
  }
  normals(P = this.p, from = 0, to = this.i.length, base = 0) {
    const N = new Float32Array(P.length), A = this.i; for (let k = from; k < to; k += 3) { const a = (A[k] - base) * 3, b = (A[k + 1] - base) * 3, c = (A[k + 2] - base) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
    if (P === this.p) for (const [i, x, y, z, w] of this.m) { const k = i * 3, a = N[k] * (1 - w) + x * w, b = N[k + 1] * (1 - w) + y * w, c = N[k + 2] * (1 - w) + z * w, l = Math.hypot(a, b, c) || 1; N[k] = a / l; N[k + 1] = b / l; N[k + 2] = c / l; } return N;
  }
}

// ---- Medidas ----
// y, meia-largura, frente, costas, expoente, sombra
const TORSO = [[0.862, 0.19, 0.134, 0.15, 2.35, 0.9], [0.9, 0.186, 0.131, 0.148, 2.35, 0.94], [0.95, 0.176, 0.125, 0.139, 2.3, 0.96], [1.0, 0.163, 0.115, 0.118, 2.3, 0.98], [1.05, 0.155, 0.109, 0.106, 2.3, 0.98], [1.11, 0.156, 0.108, 0.106, 2.35, 1], [1.17, 0.163, 0.111, 0.111, 2.4, 1], [1.23, 0.171, 0.116, 0.117, 2.45, 1], [1.29, 0.178, 0.12, 0.121, 2.5, 1], [1.34, 0.182, 0.119, 0.122, 2.5, 1], [1.385, 0.184, 0.111, 0.118, 2.45, 1], [1.412, 0.182, 0.101, 0.111, 2.35, 1], [1.431, 0.171, 0.09, 0.102, 2.25, 1.01], [1.45, 0.142, 0.079, 0.091, 2.15, 1.01], [1.466, 0.102, 0.068, 0.079, 2.05, 1], [1.479, 0.074, 0.062, 0.071, 2, 0.94]];
/** Ponto da camisa: tronco, peitoral, omoplatas, sulco das costas e as dobras grandes do pano. */
function shirtAt(t, y) {
  const [, X, f, b, n] = at(TORSO, y), P = oval(t, X, f, b, n), c = cos(t), x = P[0], ax = abs(x); let d = 0;
  if (c > 0) d += 0.0075 * bell(ax, 0.072, 0.05) * bell(y, 1.315, 0.055) - 0.004 * bell(ax, 0, 0.022) * bell(y, 1.3, 0.09) + 0.003 * bell(y, 1.16, 0.09) * bell(ax, 0, 0.09);
  else d += 0.0085 * bell(ax, 0.092, 0.042) * bell(y, 1.325, 0.062) - 0.0065 * bell(ax, 0, 0.026) * ss(1.02, 1.12, y) * (1 - ss(1.36, 1.43, y)) + 0.004 * bell(ax, 0.13, 0.04) * bell(y, 1.22, 0.07);
  const w = 1 - ss(1.0, 1.24, y), fold = sin(t * 5 + y * 31 + 0.7) * 0.0032 * w + sin(t * 3 - y * 46 + 2.1) * 0.0026 * bell(y, 1.07, 0.09) + sin(t * 8 + 1.3) * 0.0034 * (1 - ss(0.87, 1.0, y)) + sin(ax * 60 - y * 52) * 0.0018 * bell(y, 1.22, 0.07) * ss(0.08, 0.14, ax); d += fold;
  const l = Math.hypot(P[0], P[1]) || 1; return [x + P[0] / l * d, y - 0.014 * ss(1.445, 1.479, y) * Math.pow(Math.max(0, c), 2), P[1] + P[1] / l * d * 1.1]; // o decote desce um dedo na frente
}
const shirtB = ([x, y]) => { const ax = abs(x), th = x >= 0 ? 11 : 14, ar = x >= 0 ? 5 : 8; if (y < 0.96) return [0, th, 0.42 * (1 - ss(0.87, 0.96, y)) * ss(0.02, 0.1, ax)]; if (y < 1.1) return [0, 1, ss(0.96, 1.1, y)]; if (y < 1.28) return [1, 2, ss(1.1, 1.28, y)]; return [2, ar, 0.3 * ss(1.28, 1.36, y) * ss(0.1, 0.17, ax) * (1 - ss(1.43, 1.46, y))]; };

// Concordância entre o tronco e a manga: perto do encontro os dois lados incham juntos e dividem a mesma normal, e o ombro fica inteiriço.
const ROUND = 0.05, grad = (f, p) => { const e = 0.002, d = f(p), n = [f([p[0] + e, p[1], p[2]]) - d, f([p[0], p[1] + e, p[2]]) - d, f([p[0], p[1], p[2] + e]) - d], l = Math.hypot(...n) || 1; return [n.map((v) => v / l), d * e / l]; };
const inTrunk = ([x, y, z]) => { const [, X, f, b, n] = at(TORSO, y), Z = z > 0 ? f : b, q = Math.pow(Math.pow(abs(x) / X, n) + Math.pow(abs(z) / Z, n), 1 / n); return (q - 1) * Math.min(X, Z) + Math.max(0, y - 1.479); };
const inSleeve = ([x, y, z]) => { const ax = abs(x) - 0.193, dy = y > 1.372 ? y - 1.372 : y < 1.2 ? y - 1.2 : 0, r = lerp(0.07, 0.0635, ss(1.24, 1.4, y)); return Math.hypot(ax, dy, (z + 0.003) * 0.94) - r; };
/** Ajusta o ponto P da peça `a` onde ela encontra a peça `b`. Devolve a normal dirigida [x, y, z, peso] ou nada. */
function blend(P, a, b) { const [nb, db] = grad(b, P); if (db > ROUND || P[1] < 1.22) return; const [na] = grad(a, P), h = Math.pow(1 - cl(abs(db) / ROUND), 2) * ss(1.22, 1.3, P[1]), n = na.map((v, k) => v + nb[k]), l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) { n[k] /= l; P[k] += n[k] * h * ROUND * 0.2; } return [...n, db < 0 ? 1 : cl(h * 1.5)]; }

function torso(m, N) {
  const C = N(28, 18, 12, 8), R = N(22, 13, 8, 4), IN = [[[0.915, 0.925, 0.42], [0.866, 0.95, 0.6]], [[0.905, 0.93, 0.5]], []][N(0, 0, 1, 2)], y = (r) => lerp(0.862, 1.478, Math.pow(r / R, 0.96));
  m.grid(R + IN.length, C, (r, c) => {
    const t = (c + 0.5) / C * TAU, q = r < IN.length ? IN[r] : null, yy = q ? q[0] : y(r - IN.length), P = shirtAt(t, q ? Math.max(0.862, q[0]) : yy); if (q) { P[0] *= q[1]; P[2] *= q[1]; P[1] = q[0]; }
    // Camisa para dentro: a barra some sob o cós e o pano sobra um dedo acima dele.
    const T = [...P]; if (yy < 1.1) { const [X, Z] = oval(t, 0.139, 0.094, 0.094, 2.3), k = 1 - ss(0.985, 1.03, yy), s = 1 + 0.055 * bell(yy, 1.05, 0.035); T[0] = lerp(P[0] * s, X, k); T[2] = lerp(P[2] * s, Z, k); T[1] = lerp(yy, 0.985 + (yy - 0.862) * 0.12, k); }
    const B = shirtB(q ? [P[0], 0.862] : P), nor = q ? null : blend(P, inTrunk, inSleeve); if (yy > 1.1) { T[0] = P[0]; T[1] = P[1]; T[2] = P[2]; } return m.v(P, B, PART.shirt, { nor, alt: T, k: q ? q[2] : at(TORSO, yy)[5] * (1 - 0.16 * bell(yy, 1.31, 0.05) * ss(0.15, 0.18, abs(P[0]))), u: 1 - ss(0.87, 1.04, yy), w: q ? 1 : 0 });
  });
}

function collar(m, N) {
  if (N(0, 0, 0, 1)) return; const C = N(20, 14, 9), K = [[1.462, 0.09, 0.078, 0.082, 0.95], [1.476, 0.0815, 0.071, 0.075, 1.04], [1.489, 0.0725, 0.0655, 0.068, 1.06], [1.491, 0.066, 0.06, 0.063, 0.8], [1.466, 0.062, 0.056, 0.058, 0.5]], J = [[1.458, 0.092, 0.08, 0.084], [1.49, 0.08, 0.074, 0.078], [1.532, 0.0745, 0.0735, 0.072], [1.533, 0.069, 0.068, 0.0665], [1.48, 0.065, 0.062, 0.062]];
  const rows = N([0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 2, 4]); m.grid(rows.length - 1, C, (e, c) => { const r = rows[e], t = (c + 0.5) / C * TAU, q = K[r], j = J[r], P = oval(t, q[1], q[2], q[3]), A = oval(t, j[1], j[2], j[3]), dip = 0.012 * Math.pow(Math.max(0, cos(t)), 2); return m.v([P[0], q[0] - dip, P[1]], [2, 3, 0.22], PART.collar, { alt: [A[0], j[0] - dip * 0.4, A[1]], k: q[4] }); });
  // Gola polo: duas abas abertas na frente.
  const F = N(20, 12, 8); m.grid(2, F, (r, c) => { const u = c / F, t = lerp(0.24, TAU - 0.24, u), tip = Math.pow(abs(u * 2 - 1), 7), q = [[1.494, 0.0725, 0.067, 0.07], [1.488, 0.086, 0.079, 0.082], [1.46 - 0.032 * tip, 0.106 + 0.004 * tip, 0.099, 0.099]][r], P = oval(t, q[1], q[2], q[3]); return m.v([P[0], q[0] - 0.012 * Math.max(0, cos(t)) ** 2, P[1] + (r === 2 ? 0.012 * tip : 0)], [2, 3, 0.18], PART.flap, { opt: OPT.polo, k: [0.92, 1.06, 1][r] }); }, { closed: false, flip: true });
}

// y, x, frente, costas (raios), sombra. Lado externo do braço em +x antes do espelho.
const SLEEVE = [[1.436, 0.0006, 0.0006, 0.0006, 1.01], [1.4348, 0.013, 0.014, 0.014, 1.01], [1.431, 0.027, 0.029, 0.031, 1.01], [1.417, 0.045, 0.0485, 0.0515, 1.01], [1.394, 0.0575, 0.062, 0.065, 1], [1.364, 0.0632, 0.0685, 0.0705, 1], [1.335, 0.0655, 0.072, 0.0745, 1], [1.29, 0.0675, 0.0745, 0.0765, 1], [1.25, 0.071, 0.0785, 0.0795, 1], [1.218, 0.0745, 0.0825, 0.083, 0.98], [1.213, 0.0725, 0.08, 0.081, 0.8], [1.217, 0.067, 0.0745, 0.0755, 0.55], [1.262, 0.057, 0.065, 0.065, 0.35]];
const ARM = [[0.872, 0.013, 0.017, 0.017, 0], [0.886, 0.0212, 0.026, 0.026, 0], [0.9, 0.0236, 0.0287, 0.0287, 0], [0.92, 0.0275, 0.0315, 0.031, 0], [0.96, 0.034, 0.036, 0.0355, 0], [1.0, 0.0395, 0.0405, 0.0405, 0], [1.045, 0.0435, 0.044, 0.045, 0], [1.085, 0.0435, 0.0435, 0.045, 0], [1.115, 0.0415, 0.0415, 0.0445, 0], [1.137, 0.0405, 0.0405, 0.046, 0], [1.16, 0.041, 0.0425, 0.0445, 0], [1.195, 0.0435, 0.049, 0.0475, 0], [1.24, 0.0475, 0.0555, 0.0515, 0], [1.29, 0.05, 0.057, 0.055, 0], [1.33, 0.051, 0.056, 0.056, 0]];
/** Raios da manga comprida: nasce na largura do ombro e afina até o punho. */
const longArm = (y) => { const [, x, f, b] = at(ARM, Math.min(1.33, y)), e = 0.0085 + 0.006 * bell(y, 1.13, 0.09) + 0.004 * bell(y, 0.945, 0.05) - 0.004 * bell(y, 0.9, 0.018), k = ss(1.19, 1.31, y); return [lerp(x + e, 0.0655, k), lerp(f + e, 0.0715, k), lerp(b + e, 0.0735, k)]; };
function arm(m, q, N) {
  const ax = 0.195 * q, U = q > 0 ? 5 : 8, F = U + 1, H = U + 2, flip = q < 0, C = N(16, 11, 8, 6), up = (y) => [U, F, 1 - ss(1.09, 1.18, y)];
  // Manga: a cápsula do ombro entra no tronco e a boca abre.
  const SL = N(0, 0, 1) ? [0, 3, 5, 7, 9, 12].map((k) => curve(SLEEVE, k)) : SLEEVE, RS = N(15, 11, 5, 3); m.grid(RS, C, (r, c) => {
    const [y, x, f, b, k] = curve(SL, r / RS * (SL.length - 1)), t = (c + 0.5) / C * TAU, P = oval(t, x, f, b, 2.1), low = 1 - ss(1.24, 1.36, y), rip = 1 + 0.028 * sin(t * 3 + 1.1) * low + 0.02 * sin(t * 5 + y * 60) * low, inn = sin(t) < 0 ? 1 : 0, cx = ax - q * 0.006 * ss(1.38, 1.46, y), X = [cx + q * P[0] * rip, y, P[1] * rip - 0.004];
    const yy = Math.max(1.27, y), L = longArm(yy), A = oval(t, L[0] - 0.013, L[1] - 0.013, L[2] - 0.013, 2.1), h = 1 - ss(1.318, 1.35, y), alt = [lerp(X[0], ax + q * A[0], h), lerp(y, yy, h), lerp(X[2], A[1] - 0.002, h)]; // com manga comprida, a boca da manga curta se esconde dentro do braço
    const nor = r / RS < 0.72 ? blend(X, inSleeve, inTrunk) : null; if (y > 1.33) { alt[0] = X[0]; alt[1] = X[1]; alt[2] = X[2]; } return m.v(X, [2, U, 1 - 0.24 * ss(1.39, 1.46, y)], PART.sleeve, { nor, alt, k: k * (1 - 0.2 * inn * abs(sin(t)) * ss(1.2, 1.3, y)), u: low * 0.8, w: r / RS > 0.84 ? 1 : 0 });
  }, { flip: !flip });
  // Braço: bíceps, cotovelo com osso, antebraço e punho.
  const RA = N(17, 11, 6, 4), C1 = N(13, 9, 6, 4), YA = N(0, 0, [1.26, 1.19, 1.137, 1.09, 1.03, 0.94, 0.874], [1.24, 1.16, 1.1, 1.0, 0.874]); m.grid(RA, C1, (r, c) => {
    const y = YA ? YA[r] : lerp(1.32, 0.872, r / RA), [, x, f, b] = at(ARM, y), t = (c + 0.5) / C1 * TAU, P = oval(t, x, f, b, 2.05), g = 1 + 0.03 * sin(t * 2 + y * 40) * (bell(y, 1.13, 0.07) + bell(y, 0.94, 0.05)), L = longArm(y), A = oval(t, L[0] * g, L[1] * g, L[2] * g, 2.1), z = 0.002 - 0.003 * bell(y, 1.137, 0.03), bow = q * 0.004 * bell(y, 1.03, 0.08);
    return m.v([ax + q * P[0] + bow, y, P[1] + z], y < 0.93 ? [F, H, 1 - ss(0.868, 0.912, y)] : up(y), PART.arm, { alt: [ax + q * A[0] + bow, y, A[1] + z], k: 1 - 0.3 * ss(1.2, 1.24, y) - 0.08 * bell(y, 1.137, 0.02) });
  }, { flip: !flip });
  // Mão: palma virada para a coxa, dedos com curva de descanso e polegar para a frente. A luva engorda tudo.
  const PALM = [[0.79, 0.0095, 0.036], [0.8, 0.0135, 0.0395], [0.82, 0.0155, 0.041], [0.845, 0.0165, 0.0385], [0.866, 0.0195, 0.0325], [0.893, 0.0226, 0.0272]], RP = N(6, 4, 2, 1), CP = N(12, 8, 6, 4), hx = ax - q * 0.004;
  m.grid(RP, CP, (r, c) => { const y = lerp(0.893, 0.79, r / RP), [, x, z] = at(PALM, y), t = (c + 0.5) / CP * TAU, P = oval(t, x, z, z, 2.7), A = oval(t, x + 0.006, z + 0.006, z + 0.006, 2.8); return m.v([hx + q * P[0], y, P[1] + 0.003], [F, H, r === 0 ? 0.6 : 1], PART.hand, { alt: [hx + q * A[0], y, A[1] + 0.003], u: q }); }, { flip: !flip, capB: true });
  // O tubo cria sua própria base orientada, mesmo na mão espelhada.
  const TIPS = N(0, 0, 1) ? [[0.018, 0.07, 0.0155, 0], [-0.018, 0.06, 0.0155, -0.05]] : [[0.031, 0.066, 0.0092, 0.06], [0.0105, 0.076, 0.0097, 0], [-0.0105, 0.071, 0.0095, -0.05], [-0.0305, 0.055, 0.0085, -0.14]];
  TIPS.forEach(([z, len, rad, fan], n) => { const P = [], S = N(4, 3, 2, 1); let a = 0.1, x = hx, y = 0.803, zz = z; for (let i = 0; i <= S; i++) { P.push([x, y, zz, rad * (i === S ? 0.5 : 1 - 0.18 * i / S)]); const st = len / S; a += (0.95 + n * 0.12) / S; x -= q * sin(a) * st; y -= cos(a) * st; zz += fan * st; } m.rope(P, N(6, 4, 3), H, PART.hand, { fat: 0.0055, u: q, k: 0.97 }); });
  if (N(0, 0, 0, 1)) return; { const P = [[0, 0.866, 0.02, 0.013], [0.002, 0.845, 0.036, 0.0135], [0.008, 0.822, 0.0485, 0.0115], [0.013, 0.802, 0.055, 0.0098], [0.017, 0.788, 0.058, 0.005]].map(([x, y, z, r]) => [hx - q * x, y, z, r]); m.rope(N(P, P, [P[0], P[2], P[4]]), N(7, 5, 3), H, PART.hand, { fat: 0.005, u: q }); }
  // Punho da luva, munhequeira e, no braço esquerdo, a faixa de capitão.
  const ring = (y0, y1, g, part, opt, bone, T, off = 0) => { const n = N(14, 9, 6), L = N(3, 3, 1); m.grid(L, n, (e, c) => { const r = L === 1 ? e + 1 : e, y = [y0, y0 + (y1 - y0) * 0.12, y0 + (y1 - y0) * 0.88, y1][L === 1 ? e * 3 : e], [, x, f, b] = at(T, y), t = (c + 0.5) / n * TAU, h = r % 3 ? g : g * 0.25, P = oval(t, x + h, f + h, b + h, 2.1); return m.v([ax + q * P[0], y, P[1] + off], bone, part, { opt, k: r % 3 ? 1 : 0.85, u: q, w: e / L }); }, { flip }); };
  ring(0.868, 0.914, 0.0085, PART.strap, OPT.gloves, [F, H, 0.45], ARM); ring(0.898, 0.93, 0.0055, PART.wrist, q > 0 ? OPT.wristL : OPT.wristR, [F, H, 0.12], ARM);
  if (q > 0) { const T = SLEEVE.slice(3, 9).map(([y, x, f, b]) => [y, x, f, b]).reverse(); ring(1.252, 1.3, 0.004, PART.band, OPT.captain, [2, U, 1], T, -0.004); }
}

// Calção: cada metade nasce no cós, em meia-lua, e vira a boca da perna sem emenda. y, largura, frente, costas, mistura (0 cós, 1 perna), centro, sombra
const SHORTS = [[1.008, 0.149, 0.104, 0.104, 0, 0, 0.92], [0.985, 0.153, 0.107, 0.108, 0, 0, 0.98], [0.95, 0.16, 0.108, 0.117, 0, 0, 0.98], [0.905, 0.167, 0.109, 0.123, 0.04, 0, 0.97], [0.87, 0.171, 0.11, 0.124, 0.25, 0, 0.95], [0.835, 0.089, 0.112, 0.122, 0.68, 0.098, 0.95], [0.8, 0.0905, 0.111, 0.117, 0.95, 0.101, 0.97], [0.75, 0.094, 0.111, 0.115, 1, 0.105, 0.99], [0.69, 0.099, 0.114, 0.117, 1, 0.109, 1], [0.635, 0.1045, 0.118, 0.12, 1, 0.1135, 1], [0.598, 0.108, 0.1215, 0.1225, 1, 0.1165, 0.98], [0.594, 0.105, 0.1185, 0.1195, 1, 0.1165, 0.75], [0.6, 0.0995, 0.113, 0.114, 1, 0.1165, 0.5], [0.67, 0.085, 0.098, 0.1, 1, 0.107, 0.35]];
const LEG = [[0.045, 0.038, 0.046, 0.044, 0], [0.075, 0.0375, 0.045, 0.044, -0.002], [0.11, 0.0365, 0.0415, 0.042, -0.004], [0.15, 0.039, 0.043, 0.0455, -0.005], [0.2, 0.045, 0.0475, 0.055, -0.006], [0.25, 0.052, 0.052, 0.066, -0.007], [0.3, 0.0585, 0.0555, 0.0755, -0.008], [0.345, 0.0605, 0.057, 0.0765, -0.007], [0.385, 0.058, 0.057, 0.069, -0.004], [0.42, 0.0545, 0.0565, 0.06, 0], [0.445, 0.0535, 0.0585, 0.0565, 0.003], [0.472, 0.055, 0.0625, 0.0565, 0.004], [0.5, 0.0565, 0.0635, 0.059, 0.004], [0.54, 0.061, 0.0665, 0.0645, 0.004], [0.6, 0.0685, 0.0735, 0.0725, 0.003], [0.67, 0.075, 0.081, 0.0795, 0.001], [0.75, 0.0785, 0.0855, 0.085, 0], [0.8, 0.079, 0.086, 0.086, 0]];
const PANT = [[0.045, 0.062, 0.078, 0.066, 0.004], [0.075, 0.0605, 0.076, 0.067, 0.002], [0.12, 0.0605, 0.072, 0.069, -0.002], [0.25, 0.067, 0.073, 0.079, -0.006], [0.4, 0.0725, 0.079, 0.08, -0.002], [0.47, 0.074, 0.082, 0.077, 0.002], [0.6, 0.083, 0.09, 0.089, 0], [0.69, 0.0885, 0.0975, 0.099, 0], [0.72, 0.09, 0.1, 0.102, 0], [0.76, 0.082, 0.092, 0.094, 0], [0.8, 0.08, 0.09, 0.092, 0]];
function lower(m, q, N) {
  const T = q > 0 ? 11 : 14, S = T + 1, FT = T + 2, flip = q < 0, C = N(22, 14, 11, 7), x0 = 0.1 * q;
  const ST = N(0, 0, 1, 0) ? [0, 2, 3, 5, 7, 10, 13].map((k) => SHORTS[k]) : N(0, 0, 0, 1) ? [0, 3, 5, 7, 10].map((k) => SHORTS[k]) : SHORTS, RS = N(17, 12, 6, 4); m.grid(RS, C, (r, c) => {
    const [y, X, f, b, mix, cx, k] = curve(ST, r / RS * (ST.length - 1)), Ca = Math.round(C * 0.7), u = c <= Ca ? 0.7 * c / Ca : 0.7 + 0.3 * (c - Ca) / (C - Ca), W = X; let D;
    // Meia-lua do quadril: arco de fora em 70% do contorno, linha do meio no resto.
    if (u <= 0.7) D = oval(u / 0.7 * PI, 0.149 + (0.171 - 0.149) * ss(1.0, 0.87, y), f, b, 2.35); else D = [0, lerp(-b, f, (u - 0.7) / 0.3)];
    const a = u <= 0.7 ? lerp(-0.87, 4.01, u / 0.7) : lerp(4.01, TAU - 0.87, (u - 0.7) / 0.3), rip = mix > 0.9 ? 1 + 0.022 * sin(a * 4 + 0.6) * ss(0.75, 0.6, y) + 0.014 * sin(a * 7 + y * 30) * ss(0.8, 0.6, y) : 1, E = oval(a, W, f, b, 2.15); E[0] = cx + E[0] * rip; E[1] *= rip; const k1 = cl(mix), P = [lerp(D[0], E[0], k1), y, lerp(D[1], E[1], k1)]; if (P[2] < 0) P[2] -= 0.007 * bell(y, 0.885, 0.05) * bell(P[0], 0.078, 0.045); else P[2] += 0.003 * sin(P[0] * 90 + y * 40) * bell(y, 0.84, 0.05);
    const yp = Math.max(0.68, y), in1 = 0.012 * (1 - ss(0.7, 0.735, y)), A = oval(a, lerp(0.0895, 0.0915, ss(0.72, 0.8, y)) - in1, lerp(0.101, 0.109, ss(0.72, 0.8, y)) - in1, lerp(0.103, 0.115, ss(0.72, 0.8, y)) - in1), h = 1 - ss(0.74, 0.85, y), alt = [lerp(P[0], 0.1 + A[0], h), yp, lerp(P[2], A[1], h)], w = (1 - ss(0.8, 0.965, y)) * lerp(0.45, 1, Math.max(ss(0.0, 0.06, P[0]), 1 - ss(0.78, 0.86, y))), inner = u > 0.7 || P[0] < 0.03 ? 1 : 0;
    const seam = u <= 0.7 ? (1 - ss(0, 0.03, P[0])) * ss(0.835, 0.88, y) : 0, nor = seam > 0 ? [0, -0.08, P[2] > 0 ? 1 : -1, seam] : null; // as duas metades dividem a normal na linha do meio
    P[0] *= q; alt[0] *= q; return m.v(P, [0, T, w], PART.shorts, { alt, nor, k: k * (1 - 0.2 * inner * bell(y, 0.77, 0.05)), u: ss(0.76, 0.6, y), w: r / RS > 0.82 ? 1 : 0 });
  }, { flip: !flip });
  // Perna: coxa, joelho com patela, meião com dobra no alto e caneleira marcando.
  const RL = N(29, 19, 10, 6), CL = N(16, 11, 8, 5), Y = N(0, 0, [0.68, 0.6, 0.53, 0.485, 0.43, 0.4185, 0.35, 0.29, 0.2, 0.11, 0.05], [0.66, 0.53, 0.47, 0.41, 0.32, 0.12, 0.05]) || Array.from({ length: RL + 1 }, (_, i) => lerp(0.76, 0.045, i / RL)); if (N(1, 1, 0)) { let k = 0; for (let i = 0; i <= RL; i++) if (abs(Y[i] - 0.422) < abs(Y[k] - 0.422)) k = i; Y[k] = 0.4235; Y[k + 1] = 0.418; Y[k + 2] = lerp(0.418, Y[k + 3], 0.42); }
  m.grid(RL, CL, (r, c) => {
    const y = Y[r], [, x, f, b, cz] = at(LEG, y), t = (c + 0.5) / CL * TAU, sock = y < 0.42 ? 0.0032 + 0.0032 * ss(0.385, 0.392, y) : 0, P = oval(t, x + sock, f + sock, b + sock, 2.08), fr = cos(t); let z = P[1] + cz, X = P[0];
    if (fr > 0) { z += 0.0065 * bell(y, 0.476, 0.026) * bell(X, 0, 0.026) + 0.005 * ss(0.14, 0.17, y) * (1 - ss(0.335, 0.365, y)) * (1 - ss(0.022, 0.036, abs(X))) + 0.005 * bell(y, 0.535, 0.035) * bell(X, -0.03, 0.022); } else { z -= 0.0045 * bell(y, 0.315, 0.05) * bell(abs(X), 0.026, 0.018); X *= 1 + 0.02 * bell(y, 0.33, 0.06); } if (sock) { const g = 0.0014 * sin(y * 210 + sin(t * 2) * 1.6) * (1 - ss(0.12, 0.2, y)); X *= 1 + g * 12; z += g; }
    const p = at(PANT, y), g = 1 + 0.035 * sin(t * 3 + y * 46) * bell(y, 0.45, 0.09) + 0.03 * sin(t * 2 + y * 70) * bell(y, 0.1, 0.06), A = oval(t, p[1] * g, p[2] * g, p[3] * g, 2.2);
    return m.v([x0 + q * X, y, z], y > 0.2 ? [T, S, 1 - ss(0.4, 0.545, y)] : [S, FT, 1 - ss(0.055, 0.115, y)], PART.leg, { alt: [x0 + q * A[0], y, A[1] + p[4]], k: 1 - 0.34 * ss(0.6, 0.68, y) - 0.1 * ss(0.12, 0.06, y) });
  }, { flip: !flip });
  // Chuteira: perfis do calcanhar à ponta, sola, travas. z, meia-largura, altura, desvio do centro
  const B = [[-0.083, 0.008, 0.052, 0], [-0.077, 0.024, 0.082, 0], [-0.06, 0.0345, 0.099, 0], [-0.03, 0.0385, 0.1075, 0], [0.0, 0.039, 0.1075, 0.001], [0.028, 0.0405, 0.094, 0.002], [0.055, 0.044, 0.0755, 0.003], [0.085, 0.048, 0.062, 0.002], [0.115, 0.0485, 0.0525, -0.001], [0.145, 0.0445, 0.0445, -0.005], [0.17, 0.034, 0.036, -0.009], [0.186, 0.018, 0.0265, -0.012], [0.191, 0.005, 0.02, -0.013]], RB = N(14, 10, 7, 4), CB = N(12, 8, 6, 3), BB = N(0, 0, 1) ? [0, 2, 4, 5, 7, 9, 10, 12].map((k) => B[k]) : B, bt = (r) => curve(BB, r / RB * (BB.length - 1));
  m.grid(RB, CB, (r, c) => { const [z, w, h, cx] = bt(r), a = c / CB * PI, s = Math.pow(sin(a), 0.62), x = -cos(a) * w * (1 + 0.05 * sin(a)), y = 0.017 + (h - 0.017) * s; return m.v([x0 + q * (x + cx), y, z], [S, FT, 1 - 0.25 * ss(0.09, 0.11, y)], PART.boot, { k: 1 - 0.18 * ss(0.03, 0.017, y), u: q, w: a / PI }); }, { closed: false, flip: !flip });
  if (N(1, 1, 1, 0)) m.grid(RB, 3, (r, c) => { const [z, w, , cx] = bt(r), x = [-1.05, -0.96, 0.96, 1.05][c] * (w + 0.0006), y = [0.023, 0.0095, 0.0095, 0.023][c]; return m.v([x0 + q * (x + cx), y, z + (z > 0.1 ? 0.002 : z < -0.07 ? -0.002 : 0)], [FT], PART.sole, { k: 0.95, u: q }); }, { closed: false, flip });
  if (N(1, 1, 0)) for (const [z, x] of [[0.045, 0.029], [0.09, 0.034], [0.136, 0.03], [-0.058, 0.022], [-0.022, 0.026]]) for (const s of [-1, 1]) { const cx = at(B, z)[3] + s * x, n = N(6, 4, 4); m.grid(1, n, (r, c) => { const t = c / n * TAU, R = r ? 0.0056 : 0.0082; return m.v([x0 + q * (cx + cos(t) * R), r ? -0.006 : 0.011, z + sin(t) * R], [FT], PART.sole, { opt: OPT.studs, k: r ? 1.1 : 0.8, u: q, w: 1 }); }, { flip, capB: true }); }
}

// ---- Cabeça ----
// y, meia-largura, frente, costas (a partir do eixo do pescoço), expoente
const HEAD = [[1.512, 0.037, 0.076, 0.03, 2.2], [1.52, 0.047, 0.0885, 0.046, 2.25], [1.535, 0.058, 0.0935, 0.058, 2.35], [1.553, 0.0665, 0.0945, 0.068, 2.4], [1.572, 0.0725, 0.0935, 0.077, 2.4], [1.592, 0.077, 0.093, 0.0855, 2.35], [1.615, 0.081, 0.0935, 0.093, 2.3], [1.64, 0.085, 0.0945, 0.099, 2.25], [1.665, 0.088, 0.096, 0.1035, 2.2], [1.69, 0.0895, 0.098, 0.106, 2.15], [1.715, 0.089, 0.0965, 0.1055, 2.1], [1.738, 0.0855, 0.0905, 0.101, 2.05], [1.758, 0.0775, 0.08, 0.091, 2], [1.776, 0.064, 0.064, 0.075, 2], [1.789, 0.046, 0.0445, 0.055, 2], [1.797, 0.025, 0.0235, 0.032, 2], [1.8, 0.004, 0.004, 0.006, 2]];
/** Crânio liso, sem rosto: a base do cabelo. */
const skull = (t, y, e = 0) => { const [, x, f, b, n] = at(HEAD, Math.min(1.8, y)), P = oval(t, x + e, f + e, b + e, n); return [P[0], y, P[1]]; };
function face(P) {
  const [x, y, z] = P, ax = abs(x); if (z < 0.02) return P; const k = ss(0.02, 0.06, z); let d = 0;
  d += 0.0045 * bell(y, 1.686, 0.013) * (1 - ss(0.045, 0.075, ax)) - 0.0075 * bell(y, 1.662, 0.012) * bell(ax, 0.034, 0.018);                                  // arcada e órbita
  const u = cl((1.682 - y) / 0.062), nose = y > 1.61 ? lerp(0.004, 0.0225, Math.pow(u, 1.2)) * ss(1.7, 1.675, y) : 0.0225 * ss(1.598, 1.613, y); d += nose * bell(ax, 0, lerp(0.0075, 0.0125, u)) + 0.0065 * bell(y, 1.6195, 0.0085) * bell(ax, 0.0135, 0.007); // nariz e asas
  d += 0.0035 * bell(ax, 0.054, 0.018) * bell(y, 1.638, 0.018) + (0.0055 * bell(y, 1.5945, 0.0058) + 0.0062 * bell(y, 1.5805, 0.0062) - 0.0045 * bell(y, 1.5875, 0.0028)) * (1 - ss(0.016, 0.03, ax)) - 0.004 * bell(y, 1.567, 0.007) * bell(ax, 0, 0.022) + 0.005 * bell(y, 1.545, 0.013) * bell(ax, 0, 0.02) - 0.003 * bell(ax, 0.05, 0.016) * bell(y, 1.598, 0.02); // maçã, lábios, queixo e bochecha
  return [x, y, z + d * k];
}
/** Atrás do maxilar o crânio se recolhe para dentro do pescoço. */
const nape = (P, t, y) => { const k = ss(1.585, 1.525, y) * ss(0.25, -0.45, cos(t)); P[0] *= 1 - 0.26 * k; P[2] = P[2] < 0 ? P[2] * (1 - 0.3 * k) : P[2]; return P; };
function head(m, N) {
  const C = N(40, 24, 13, 8), Y = [1.513, 1.519, 1.528, 1.538, 1.547, 1.556, 1.565, 1.572, 1.579, 1.5845, 1.589, 1.5945, 1.601, 1.608, 1.614, 1.62, 1.627, 1.635, 1.644, 1.652, 1.66, 1.668, 1.677, 1.686, 1.696, 1.71, 1.726, 1.742, 1.757, 1.771, 1.783, 1.792, 1.797, 1.7998], L = N(Y, Y.filter((_, i) => i % 2 === 0 || i === Y.length - 1 || [15, 23].includes(i)), [1.514, 1.535, 1.565, 1.588, 1.606, 1.62, 1.645, 1.663, 1.686, 1.72, 1.76, 1.788, 1.799], [1.514, 1.55, 1.62, 1.7, 1.77, 1.799]);
  const ang = (c) => { const u = c / C * 2 - 1; return PI * (0.46 * u + 0.54 * u * u * u); };
  m.grid(L.length, C, (r, c) => { const y = r ? L[r - 1] : 1.53, t = ang(c), P = r ? face(nape(skull(t, y), t, y)) : [sin(t) * 0.03, 1.532, 0.022 + cos(t) * 0.028]; return m.v(P, [4], PART.head, { k: r ? 1 - 0.25 * ss(1.53, 1.512, y) - 0.12 * ss(0.5, -0.4, cos(t)) * ss(1.6, 1.55, y) : 0.6 }); }, { capB: true });
  const nr = N(5, 3, 2, 1), nc = N(14, 9, 7, 5); m.grid(nr, nc, (r, c) => { const n = nr, t = (c + 0.5) / nc * TAU, y = lerp(1.425, 1.575, r / n), T = [[1.42, 0.066, 0.058, 0.064, 0], [1.46, 0.0595, 0.055, 0.062, 0], [1.5, 0.0545, 0.052, 0.062, 0], [1.54, 0.056, 0.05, 0.069, 0], [1.58, 0.061, 0.05, 0.081, 0]], [, x, f, b] = at(T, y), P = oval(t, x, f, b, 2.1); return m.v([P[0], y, P[1]], y < 1.495 ? [2, 3, ss(1.43, 1.495, y)] : [3, 4, ss(1.495, 1.56, y)], PART.neck, { k: 1 - 0.3 * ss(1.5, 1.53, y) * ss(0, 0.8, cos(t)) - 0.12 * ss(1.47, 1.44, y) }); });
  if (N(0, 0, 0, 1)) return; for (const q of [1, -1]) { const R = N(6, 4, 3), E = N(12, 8, 5); m.grid(R, E, (r, c) => { const a = r / R * PI, t = c / E * TAU, s = Math.pow(sin(a), 0.7), ey = cos(t) * s, ez = sin(t) * s, h = 0.0315, lobe = ey < -0.4 ? 0.78 : 1, x = 0.0845 + (1 - cos(a)) * 0.0085 - 0.0035 * bell(Math.hypot(ey, ez), 0.25, 0.3) * (a > PI / 2 ? 1 : 0) + 0.006 * Math.max(0, -ez); return m.v([q * x, 1.646 + ey * h + 0.0, -0.006 + ez * 0.0185 * lobe - ey * 0.005], [4], PART.ear, { u: ey, w: ez, k: 0.98 }); }, { flip: q < 0 }); } // orelhas
  // Apito no cordão e cartões no bolso do juiz.
  if (N(1, 1, 0)) m.grid(3, 7, (r, c) => { const t = c / 7 * TAU, R = [0.004, 0.0105, 0.0105, 0.004][r], x = [-0.0095, -0.008, 0.008, 0.0095][r]; return m.v([x, 1.2 + sin(t) * R, 0.137 + cos(t) * R], [2], PART.whistle, { opt: OPT.ref }); }, { capA: true, capB: true });
  if (N(1, 1, 0)) for (const [x, y, z, g] of [[0.071, 1.3725, 0.1215, 0], [0.0885, 1.3685, 0.1195, 1]]) m.grid(1, 4, (r, c) => { const s = [[-1, 1], [1, 1], [1, -1], [-1, -1]][c]; return m.v([x + s[0] * 0.014, y + (r ? 0.018 : -0.02), z + s[1] * 0.0012 - (r ? 0.005 : 0)], [2], PART.card, { opt: OPT.ref, u: g }); }, { capB: true });
}

// ---- Cabelo: a mesma malha para todos os cortes; as posições de cada corte ficam numa textura. ----
/** Linha do cabelo por ângulo: testa, lado, nuca. */
const line = (c, F, S, B) => (c > 0 ? S + (F - S) * Math.pow(c, 0.62) : S + (B - S) * Math.pow(-c, 0.8));
const no = (a, b) => sin(a * 7.3 + b * 3.1) * 0.5 + sin(a * 13.7 - b * 8.3 + 1.7) * 0.3 + sin(a * 23.1 + b * 17.9 + 0.4) * 0.2;
const CUT = {
  buzz: { l: [1.749, 1.705, 1.592], th: () => 0.0045 },
  short: { l: [1.75, 1.715, 1.68], th: (f, c, t) => 0.002 + 0.0125 * ss(0.02, 0.75, f) + 0.003 * no(t * 3, f * 4) * f, lift: (f, c) => 0.006 * f * (0.3 + 0.7 * Math.max(0, c)) },
  quiff: { l: [1.75, 1.72, 1.688], th: (f, c, t) => 0.0025 + 0.013 * ss(0.1, 0.5, f) + 0.012 * Math.max(0, c) * ss(0, 0.35, f) + 0.003 * no(t * 4, f * 3), lift: (f, c) => ss(0.05, 0.45, f) * (0.012 + 0.03 * Math.max(0, c + 0.25)), push: (f, c) => 0.012 * Math.max(0, c) * ss(0.1, 0.5, f) },
  afro: { l: [1.747, 1.672, 1.572], th: (f, c, t) => 0.012 + 0.05 * Math.pow(sin(Math.min(1, f * 1.35 + 0.12) * PI * 0.5), 0.8) + 0.004 * no(t * 5, f * 9), lift: (f) => 0.022 * f },
  long: { l: [1.75, 1.6, 1.462], tuck: 1, th: (f, c, t) => 0.012 + (c < 0.25 ? 0.014 * (1 - f) * ss(0.25, -0.2, c) : 0) + 0.002 * no(t * 9, f), lift: (f) => 0.007 * f },
  mohawk: { l: [1.752, 1.72, 1.67], th: () => 0.0022, extra: 'crest' },
  bun: { l: [1.75, 1.695, 1.6], th: (f, c, t) => 0.0065 + 0.004 * f + 0.0012 * sin(t * 26), extra: 'ball', lift: (f) => 0.004 * f },
  braids: { l: [1.75, 1.69, 1.59], th: () => 0.0085, ropes: 'tails', lift: (f) => 0.004 * f },
  dreads: { l: [1.75, 1.69, 1.6], th: (f, c, t) => 0.013 + 0.005 * abs(sin(t * 9)) + 0.006 * f, ropes: 'long', lift: (f) => 0.01 * f },
  curly: { l: [1.747, 1.718, 1.686], th: (f, c, t) => 0.006 + 0.024 * ss(0.05, 0.45, f) + 0.0075 * no(t * 6, f * 8) * ss(0.05, 0.4, f), lift: (f) => 0.016 * f },
  side: { l: [1.755, 1.672, 1.588], th: (f, c, t) => 0.0075 + 0.009 * f + 0.008 * Math.max(0, sin(t + 0.9)) * f * Math.max(0, c + 0.3), lift: (f, c, t) => f * (0.008 + 0.011 * Math.max(0, sin(t + 0.7))) },
  receding: { l: [1.742, 1.675, 1.588], th: (f, c) => 0.0075 * (1 - ss(0.35, 0.62, f)) * (1 - ss(0.35, 0.75, c)) - 0.004 * Math.max(ss(0.5, 0.7, f), ss(0.55, 0.85, c)) },
  flattop: { l: [1.748, 1.722, 1.694], th: (f, c, t) => { const k = ss(0.02, 0.4, f); return 0.003 + 0.017 * k + 0.002 * no(t * 6, f * 8); }, flat: 1.853 },
  fringe: { l: [1.722, 1.682, 1.6], th: (f, c, t) => 0.009 + 0.01 * f + 0.0035 * no(t * 7, f * 3) + 0.004 * Math.max(0, c) * (1 - f), lift: (f) => 0.009 * f },
  locs: { l: [1.75, 1.69, 1.6], th: (f, c, t) => 0.009 + 0.004 * abs(sin(t * 11)) + 0.003 * f, extra: 'ball', ropes: 'top', lift: (f) => 0.005 * f },
  fauxhawk: { l: [1.75, 1.724, 1.692], th: (f, c, t) => { const x = abs(sin(t)) * (1 - f * 0.75); return 0.0025 + (0.011 + 0.003 * no(t * 5, f * 5)) * ss(0.05, 0.5, f) * (1 - 0.5 * x); }, lift: (f, c, t) => 0.03 * ss(0.3, 0.95, f) * (0.65 + 0.35 * Math.max(0, c)) },
  cap: { l: [1.727, 1.72, 1.704], th: (f, c) => 0.0085 + 0.013 * sin(Math.min(1, f * 1.25) * PI * 0.5) - 0.006 * f, extra: 'brim', lift: (f, c) => 0.016 * f + 0.008 * Math.max(0, c) * sin(f * PI) },
};
function hairGrid(m, N) {
  const C = N(28, 18, 12, 8), R = N(11, 7, 4, 3), start = m.n, i0 = m.i.length, info = { C, R, start }; const put = (r, c, u, w) => m.v([0, 1.66, 0], [4], PART.hair, { u, w });
  m.grid(R, C, (r, c) => put(r, c, c / C, r / R), { capB: true }); info.x = m.n - start; info.XC = N(10, 8, 5, 4); info.XR = N(8, 6, 4, 3); m.grid(info.XR, info.XC, (r, c) => put(r, c, c / info.XC, 2 + r / info.XR), { capA: true, capB: true });
  info.r = m.n - start; info.N = N(13, 11, 7, 4); info.SC = N(5, 4, 3); info.SR = N(5, 3, 2, 1); for (let k = 0; k < info.N; k++) m.grid(info.SR, info.SC, (r, c) => put(r, c, (k + c / info.SC) / info.N, 4 + r / info.SR), { capB: true }); info.count = m.n - start; info.i0 = i0; info.i1 = m.i.length; return info;
}
/** Posições (xyz + sombra) de um corte na malha de cabelo. */
function hairShape(name, H) {
  const S = CUT[name], O = new Float32Array(H.count * 3).fill(0), K = new Float32Array(H.count).fill(1), put = (i, P, k = 1) => { O[i * 3] = P[0]; O[i * 3 + 1] = P[1]; O[i * 3 + 2] = P[2]; K[i] = k; }, hide = [0, 1.66, 0]; for (let i = 0; i < H.count; i++) put(i, hide); if (!S) return { O, K };
  for (let r = 0; r <= H.R; r++) for (let c = 0; c < H.C; c++) {
    const t = (c + 0.5) / H.C * TAU, cc = cos(t), f = r / H.R; let lo = line(cc, ...S.l); if (S.tuck) lo = cc > 0.12 ? lerp(1.672, S.l[0], Math.pow(cl((cc - 0.12) / 0.88), 0.55)) : lerp(1.672, S.l[2], ss(0.12, -0.35, cc));
    const y = lo + (1.7985 - lo) * (1 - Math.pow(1 - f, 1.45)), th = r === 0 ? Math.min(0.0015, S.th(0, cc, t)) : S.th(f, cc, t), P = skull(t, y, th); P[1] += th * 0.55 * f + (S.lift ? S.lift(f, cc, t) : 0); P[2] += S.push ? S.push(f, cc) : 0; if (S.flat) { const k = ss(0.12, 0.45, f); P[1] = lerp(P[1], S.flat - 0.006 * f * f + 0.002 * no(t * 5, f * 9), k); const g = lerp(1, lerp(1.16, 0.9, ss(0.35, 1, f)), k); P[0] *= g; P[2] *= g; } if (r === H.R) { P[0] *= 0.6; P[2] *= 0.6; } if (S.tuck && y < 1.56) P[2] = Math.min(P[2], -0.028);
    put(r * H.C + c, P, 0.78 + 0.3 * f);
  }
  const X = (fn) => { for (let r = 0; r <= H.XR; r++) for (let c = 0; c < H.XC; c++) put(H.x + r * H.XC + c, ...fn(r / H.XR, c / H.XC * TAU)); };
  if (S.extra === 'crest') X((u, t) => { const a = lerp(-0.95, 2.35, u), w = 0.026 * Math.pow(sin(Math.max(0.06, Math.min(PI - 0.06, u * PI))), 0.4), h = 0.038 * Math.pow(sin(lerp(0.3, PI - 0.12, u)), 0.8), y0 = 1.69 + cos(a) * 0.104, z0 = -sin(a) * 0.1 - 0.004, o = cos(t) * 0.5 + 0.5, k = o * h - 0.006, n = [0, cos(a), -sin(a)], w1 = w * (1 - 0.72 * o * o); return [[sin(t) * w1, y0 + n[1] * k, z0 + n[2] * k + 0.005 * sin(u * 46) * o], 0.8 + 0.35 * o]; });
  if (S.extra === 'ball') X((u, t) => { const a = u * PI, r = 0.041 * Math.pow(sin(a), 0.8) + 0.0001, d = lerp(-0.012, 0.058, (1 - cos(a)) / 2), n = [0, 0.55, -0.835], e = [0, 0.835, 0.55]; return [[sin(t) * r, 1.752 + n[1] * d * 1.1 + e[1] * cos(t) * r, -0.098 + n[2] * d * 1.1 + e[2] * cos(t) * r], 0.82 + 0.25 * sin(a) + 0.08 * sin(t * 3 + u * 9)]; });
  if (S.extra === 'brim') X((u, t) => { const a = lerp(-1.05, 1.05, u), o = sin(t) * 0.5 + 0.5, up = cos(t), r0 = skull(a, 1.728, 0.008), len = 0.09 * Math.pow(cos(a * 0.93), 0.5), y = 1.7295 - 0.021 * o - 0.012 * (a * a) * o + up * 0.0022; return [[r0[0] * (1 + 0.1 * o), y, r0[2] + len * o], 0.95]; });
  if (S.ropes) for (let k = 0; k < H.N; k++) { const long = S.ropes === 'long'; if (S.ropes === 'top') { const a = k / H.N * TAU, len = 0.05 + 0.012 * sin(k * 5.1); for (let r = 0; r <= H.SR; r++) for (let c = 0; c < H.SC; c++) { const u = r / H.SR, t = c / H.SC * TAU, d = 0.012 + 0.036 * sin(u * 1.7), rr = 0.008 * (1 - 0.4 * u), dn = u * u * len; put(H.r + (k * (H.SR + 1) + r) * H.SC + c, [sin(a) * d + cos(t) * rr, 1.805 + 0.03 * sin(u * 2.4) - dn, -0.112 + cos(a) * d * 0.8 - 0.02 * u + sin(t) * rr], 1 - 0.15 * u); } continue; } const a0 = lerp(long ? 1.0 : 1.9, TAU - (long ? 1.0 : 1.9), k / (H.N - 1)), len = long ? 0.135 + 0.03 * sin(k * 2.7) : 0.062 + 0.012 * sin(k * 4.1), r0 = long ? 0.0135 : 0.0075, back = cos(a0) < 0 ? 1 : 0, y0 = long ? lerp(1.735, 1.7, -Math.min(0, cos(a0))) : line(cos(a0), 1.75, 1.69, 1.59) + 0.006, P0 = skull(a0, y0, long ? 0.007 : 0.003);
    for (let r = 0; r <= H.SR; r++) for (let c = 0; c < H.SC; c++) { const u = r / H.SR, t = c / H.SC * TAU, out = long ? 0.009 * sin(u * 1.9) : 0.008 * u, rr = r0 * (1 - 0.45 * Math.pow(u, 4)) * (long ? 1 : 1 + 0.22 * sin(u * 22)), px = P0[0] * (1 + out / 0.09) + 0.006 * sin(k * 3.3 + u * 3), pz = P0[2] * (1 + out / 0.09) - 0.008 * u * back; put(H.r + (k * (H.SR + 1) + r) * H.SC + c, [px + cos(t) * rr, P0[1] - len * u, pz + sin(t) * rr], 0.95 - 0.12 * u + 0.16 * sin(u * 24) * (long ? 1 : 0.6)); } }
  return { O, K };
}

/** Monta as malhas (0 herói, 1 médio, 2 longe, 3 só a silhueta, para a sombra de quem está longe) e a textura dos cortes. Guarda o resultado: serve a todos os elencos da página. */
let made = null;
export function nearModel() {
  if (made) return made; const L = [0, 1, 2, 3].map((lod) => { const N = (...o) => o[lod] ?? o[2], m = new Mold(); torso(m, N); collar(m, N); for (const q of [1, -1]) { arm(m, q, N); lower(m, q, N); } head(m, N); const body = m.i.length, H = hairGrid(m, N); return { m, H, body }; });
  const W = L.reduce((s, q) => s + q.H.count, 0), tex = new Float32Array(W * STYLES.length * 2 * 4); let off = 0;
  for (const { m, H } of L) {
    for (let i = 0; i < H.count; i++) m.p[(H.start + i) * 3] = m.a[(H.start + i) * 3] = off + i; // o cabelo guarda na posição o próprio índice na textura
    STYLES.forEach((n, s) => { const { O, K } = hairShape(n, H), N = m.normals(O, H.i0, H.i1, H.start); for (let i = 0; i < H.count; i++) { const a = (s * 2 * W + off + i) * 4, b = a + W * 4, k = i * 3; tex[a] = O[i * 3]; tex[a + 1] = O[i * 3 + 1]; tex[a + 2] = O[i * 3 + 2]; tex[a + 3] = K[i]; tex[b] = N[k]; tex[b + 1] = N[k + 1]; tex[b + 2] = N[k + 2]; } }); off += H.count;
  }
  const attrs = L.map(({ m, H, body }) => { const f = (a, n) => new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); return { position: f(m.p, 3), normal: f(m.normals(m.p, 0, body), 3), aAlt: f(m.a, 3), aBone: f(m.b, 4), aX: f(m.x, 4), index: new THREE.BufferAttribute(new Uint16Array(m.i), 1), body, tris: m.i.length / 3, verts: m.n }; });
  return (made = { attrs, hair: tex, width: W, rows: STYLES.length * 2 });
}
/** Geometria instanciada sobre a malha k (0 herói, 1 médio, 2 longe, 3 silhueta). */
export function nearGeo(k, max) {
  const A = nearModel().attrs[k], g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'aAlt', 'aBone', 'aX']) g.setAttribute(n, A[n]); g.setIndex(A.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aActor', a); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); g.userData.body = A.body; return g;
}
