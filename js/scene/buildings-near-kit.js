// O construtor de perto: as mesmas peças de geo.js (caixa, janela, porta, telhado, letreiro), com acabamento de verdade.
// A planta de cada prédio é uma só (buildings.js): longe ela é desenhada com Builder, perto com FineBuilder. Tudo cai numa malha só, em vértices compactos (24 bytes).
import * as THREE from './three.js';
import { Builder, C, shade, mix, lum, rng, rectPoly, insetPoly, textBits } from './geo.js';
import { ICONS } from './props.js';
import { KIND, WALLS, fineMats } from './buildings-near-mat.js';
import { cut, sheetOf, hexOf } from './buildings-near-art.js';

const K = KIND, PI = Math.PI, H = PI / 2, TAU = PI * 2, WHITE = '#f7f3ea', STEEL = '#c9d1d6', INK = '#2a3238', LO = '#2b6c8c', HI = '#a8dcec';
const turn = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], n = p[(i + 1) % p.length]; a += q[0] * n[1] - n[0] * q[1]; } return a; }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), iconName = new Map(Object.entries(ICONS).map(([k, v]) => [v, k]));
const u16 = (v) => (v <= 0 ? 0 : v >= 2 ? 65535 : v * 32767.5 + 0.5) | 0;

const UP = [0, 1, 0], wheels = new Map(), spheres = new Map();
/** Senos e cossenos de uma volta em n partes. */
function wheel(n) { let w = wheels.get(n); if (!w) { w = new Float64Array(n * 2 + 2); for (let i = 0; i <= n; i++) { const a = (i % n) / n * TAU; w[i * 2] = Math.cos(a); w[i * 2 + 1] = Math.sin(a); } wheels.set(n, w); } return w; }
/** Esfera unitária em pontos e faces, por nível de detalhe. */
function sphere(d) { let q = spheres.get(d); if (!q) { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, ids = new Map(), v = [], f = []; for (let i = 0; i < p.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], k = c.map((t) => t.toFixed(4)).join(); if (!ids.has(k)) { ids.set(k, v.length); v.push(c); } f.push(ids.get(k)); } g.dispose(); spheres.set(d, q = { v, f }); } return q; }

export class FineBuilder extends Builder {
  constructor(seed = 7) { super(seed); this.fine = true; this.K = K.TINTA; this.roofK = K.TELHA; this.r = rng(seed * 31 + 7); this.n = 0; this.cap = 0; this.grow(9000); this.walls = []; this.prints = []; this.soft = []; this.look = null; }
  grow(n) { if (this.n + n <= this.cap) return; const c = Math.max(this.cap * 2, this.n + n), P = new Float32Array(c * 3), N = new Int8Array(c * 4), A = new Uint16Array(c * 4); if (this.cap) { P.set(this.P); N.set(this.N); A.set(this.A); } Object.assign(this, { P, N, A, cap: c }); }
  /** Tudo o que fn desenhar sai com a superfície k. */
  skin(k, fn) { const o = this.K; this.K = k; fn(this); this.K = o; return this; }
  put(x, y, z, nx, ny, nz, c, k) { const i = this.n++, p = i * 3, q = i * 4, P = this.P, N = this.N, A = this.A; P[p] = x; P[p + 1] = y; P[p + 2] = z; N[q] = nx; N[q + 1] = ny; N[q + 2] = nz; A[q] = u16(c[0]); A[q + 1] = u16(c[1]); A[q + 2] = u16(c[2]); A[q + 3] = k * 1023.98; if (y > this.maxY) this.maxY = y; }
  tri(a, b, c, col, mat = 'matte', cb, cc) {
    const k = mat === 'glow' ? K.LUZ : mat === 'glass' && this.K < 16 ? K.VIDRO : this.K, e = this.m.elements; col = C(col); cb = cb ? C(cb) : col; cc = cc ? C(cc) : col;
    const ax = e[0] * a[0] + e[4] * a[1] + e[8] * a[2] + e[12], ay = e[1] * a[0] + e[5] * a[1] + e[9] * a[2] + e[13], az = e[2] * a[0] + e[6] * a[1] + e[10] * a[2] + e[14], bx = e[0] * b[0] + e[4] * b[1] + e[8] * b[2] + e[12], by = e[1] * b[0] + e[5] * b[1] + e[9] * b[2] + e[13], bz = e[2] * b[0] + e[6] * b[1] + e[10] * b[2] + e[14], cx = e[0] * c[0] + e[4] * c[1] + e[8] * c[2] + e[12], cy = e[1] * c[0] + e[5] * c[1] + e[9] * c[2] + e[13], cz = e[2] * c[0] + e[6] * c[1] + e[10] * c[2] + e[14];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) return; const s = 127 / l; nx *= s; ny *= s; nz *= s;
    this.grow(3); this.put(ax, ay, az, nx, ny, nz, col, k); this.put(bx, by, bz, nx, ny, nz, cb, k); this.put(cx, cy, cz, nx, ny, nz, cc, k);
  }
  /** Triângulo com normais dadas: superfície curva. */
  triN(a, b, c, na, nb, nc, ca, cb = ca, cc = ca, k = this.K) {
    // O lado da face tem de bater com a normal, senão o material (dos dois lados) a vira do avesso.
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; if ((uy * vz - uz * vy) * (na[0] + nb[0] + nc[0]) + (uz * vx - ux * vz) * (na[1] + nb[1] + nc[1]) + (ux * vy - uy * vx) * (na[2] + nb[2] + nc[2]) < 0) { let t = b; b = c; c = t; t = nb; nb = nc; nc = t; t = cb; cb = cc; cc = t; }
    const e = this.m.elements, s = 127 / (Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) || 1); this.grow(3); this.vn(e, s, a, na, ca, k); this.vn(e, s, b, nb, cb, k); this.vn(e, s, c, nc, cc, k);
  }
  vn(e, s, p, n, c, k) { const x = p[0], y = p[1], z = p[2], u = n[0], v = n[1], w = n[2]; this.put(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], (e[0] * u + e[4] * v + e[8] * w) * s, (e[1] * u + e[5] * v + e[9] * w) * s, (e[2] * u + e[6] * v + e[10] * w) * s, c, k); }
  quadN(a, b, c, d, na, nb, nc, nd, lo, hi = lo, k = this.K) { this.triN(a, b, c, na, nb, nc, lo, lo, hi, k); this.triN(a, c, d, na, nc, nd, lo, hi, hi, k); }
  /** Mesma conta de geo.js (ordem YXZ), sem criar objetos: aqui são milhares por prédio. */
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const m = this.m, n = this.pool?.pop() || new THREE.Matrix4(), a = m.elements, r = n.elements, cy = Math.cos(ry), sy = Math.sin(ry), cx = rx ? Math.cos(rx) : 1, sx = rx ? Math.sin(rx) : 0, cz = rz ? Math.cos(rz) : 1, sz = rz ? Math.sin(rz) : 0;
    const l0 = (cy * cz + sy * sx * sz) * s, l1 = cx * sz * s, l2 = (cy * sx * sz - sy * cz) * s, l4 = (sy * sx * cz - cy * sz) * s, l5 = cx * cz * s, l6 = (sy * sz + cy * sx * cz) * s, l8 = sy * cx * s, l9 = -sx * s, l10 = cy * cx * s; this.mul(a, r, l0, l1, l2, l4, l5, l6, l8, l9, l10, x, y, z); this.stack.push(m); this.m = n; return this;
  }
  mul(a, r, l0, l1, l2, l4, l5, l6, l8, l9, l10, x, y, z) { for (let i = 0; i < 3; i++) { const p = a[i], q = a[i + 4], t = a[i + 8]; r[i] = p * l0 + q * l1 + t * l2; r[i + 4] = p * l4 + q * l5 + t * l6; r[i + 8] = p * l8 + q * l9 + t * l10; r[i + 12] = p * x + q * y + t * z + a[i + 12]; } r[3] = r[7] = r[11] = 0; r[15] = 1; }
  pop() { (this.pool ||= []).push(this.m); this.m = this.stack.pop(); return this; }
  /** Tubo entre dois pontos. */
  limb(a, b, r0, r1 = r0, col = '#fff', seg = 6, mat = 'matte') {
    let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const L = Math.sqrt(x * x + y * y + z * z); if (L < 1e-5) return; x /= L; y /= L; z /= L; let ux, uy, uz; if (Math.abs(y) < 0.99) { const q = Math.hypot(x, z); ux = z / q; uy = 0; uz = -x / q; } else { ux = 1; uy = -x / y; uz = 0; const q = Math.hypot(ux, uy); ux /= q; uy /= q; }
    const wx = uy * z - uz * y, wy = uz * x - ux * z, wz = ux * y - uy * x, n = this.pool?.pop() || new THREE.Matrix4(); this.mul(this.m.elements, n.elements, ux, uy, uz, x, y, z, wx, wy, wz, a[0], a[1], a[2]); this.stack.push(this.m); this.m = n; this.cyl(0, 0, 0, r0, r1, L, col, { seg, mat, ao: 0 }); this.pop();
  }

  // ---- Volumes
  prism(poly, y0, y1, col, o = {}) {
    const { bevel = 0, ao = 0.18, top = col, taper = 0, mat = 'matte', cap = true } = o, K0 = this.K; if (o.k !== undefined) this.K = o.k;
    const n = poly.length, lo = C(shade(col, 1 - ao)), c = C(col), yb = y1 - bevel, up = taper ? insetPoly(poly, taper) : poly, cp = bevel ? insetPoly(up, bevel) : up, out = turn(poly) > 0, wall = !taper && mat === 'matte' && yb - y0 > 0.35 && WALLS.has(this.K) && this.m.elements[5] > 0.9999;
    for (let q = 0; q < n; q++) {
      let i = q, j = (q + 1) % n; if (out) [i, j] = [j, i]; const a = poly[i], b = poly[j]; if (o.ledge) { this.wall(a, b, y0, y1, lo, c, o.ledge); continue; }   // rodapé: só a frente e um filete em cima, aberto onde há porta
      if (wall && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.8) this.wall(a, b, y0, yb, lo, c); else this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [up[j][0], yb, up[j][1]], [up[i][0], yb, up[i][1]], lo, mat, c);
      if (bevel) this.quad([up[i][0], yb, up[i][1]], [up[j][0], yb, up[j][1]], [cp[j][0], y1, cp[j][1]], [cp[i][0], y1, cp[i][1]], mix(c, top, 0.5), mat);
    }
    if (o.topK !== undefined) this.K = o.topK; if (cap && !o.ledge) this.flat(cp, y1, top, mat); this.K = K0;
  }
  /** Caixa: sem raio pedido, a quina viva ganha um chanfro fino que pega luz. */
  box(x, y, z, w, h, d, col, o = {}) {
    const m = Math.min(w, d); let r = o.r ?? (m > 1.4 ? 0.16 : 0), bevel = r ? Math.min(r * 0.8, h / 3) : 0; if (o.k !== undefined && WALLS.has(o.k) && h > 2.4 && r) bevel = 0; if (o.mat !== 'glow' && !r) { const s = Math.min(m, h); if (s > 0.035) { bevel = Math.min(0.032, s * 0.2); if (m > 0.3) r = bevel; } }
    this.prism(rectPoly(x, z, w, d, r), y, y + h, col, { bevel, ao: h > 1 ? 0.18 : 0.05, ...o });
  }
  cyl(x, y, z, r0, r1, h, col, o = {}) {
    const { mat = 'matte', top = col, ao = 0.15, cap = true } = o, R = Math.max(r0, r1), seg = o.exact ? o.seg : Math.max(R < 0.025 ? 4 : R < 0.05 ? 6 : R < 0.12 ? 9 : R < 0.3 ? 14 : R < 0.8 ? 20 : 28, R < 0.05 ? 0 : o.seg || 0), k = mat === 'glow' ? K.LUZ : mat === 'glass' ? K.VIDRO : o.k ?? this.K; col = C(col); const lo = ao ? shade(col, 1 - ao) : col, tp = C(top), bv = cap && r1 > 0.05 && h > 0.06 ? Math.min(0.03, r1 * 0.22, h * 0.25) : 0, ny = (r0 - r1) / (h || 1), l = Math.sqrt(1 + ny * ny), yb = y + h - bv, W = wheel(seg), r2 = r1 - bv, yt = y + h, mid = [x, yt, z];
    let A = null; for (let i = 0; i <= seg; i++) { const c = W[i * 2], s = W[i * 2 + 1], B = { n: [c / l, ny / l, s / l], p: [x + c * r0, y, z + s * r0], q: [x + c * r1, yb, z + s * r1], t: cap ? [x + c * r2, yt, z + s * r2] : null }; if (A) { if (r1 > 0.001) this.quadN(B.p, A.p, A.q, B.q, B.n, A.n, A.n, B.n, lo, col, k); else this.triN(B.p, A.p, mid, B.n, A.n, UP, lo, lo, col, k); if (cap && r1 > 0.001) { if (bv) this.quadN(B.q, A.q, A.t, B.t, B.n, A.n, UP, UP, col, tp, k); this.triN(B.t, A.t, mid, UP, UP, UP, tp, tp, tp, k); } } A = B; }
  }
  blob(x, y, z, r, lo, hi, o = {}) {
    if ((o.jit ?? 0.16) > 0.05) return super.blob(x, y, z, r, lo, hi, { ...o, detail: (o.detail ?? 1) + (r > 0.3 ? 1 : 0) }); const { sx = 1, sy = 1, sz = 1 } = o, d = r < 0.08 ? 1 : r < 0.2 ? 2 : r < 0.45 ? 4 : 6, Q = sphere(d), V = []; lo = C(lo); hi = C(hi);
    const iso = sx === sy && sy === sz; for (const p of Q.v) { let n = p; if (!iso) { const a = p[0] / sx, c = p[1] / sy, e = p[2] / sz, l = Math.sqrt(a * a + c * c + e * e); n = [a / l, c / l, e / l]; } V.push([[x + p[0] * r * sx, y + p[1] * r * sy, z + p[2] * r * sz], n, mix(lo, hi, p[1] * 0.5 + 0.5)]); } for (let i = 0; i < Q.f.length; i += 3) { const a = V[Q.f[i]], c = V[Q.f[i + 1]], e = V[Q.f[i + 2]]; this.triN(a[0], c[0], e[0], a[1], c[1], e[1], a[2], c[2], e[2]); }
  }
  /** Perfil [[r, y], …] girado em volta de y: taça, vaso, coluna, copo. */
  lathe(x, y, z, prof, col, o = {}) {
    const seg = o.seg || 14, k = o.k ?? this.K, N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }); col = C(col);
    const W = wheel(seg), cs = o.cols?.map(C); let A = null; for (let i = 0; i <= seg; i++) { const c = W[i * 2], s = W[i * 2 + 1], B = prof.map((p, u) => [[x + c * p[0], y + p[1], z + s * p[0]], [c * N[u][0], N[u][1], s * N[u][0]]]); if (A) for (let j = 0; j < prof.length - 1; j++) { const c0 = cs ? cs[j] : col; this.quadN(B[j][0], A[j][0], A[j + 1][0], B[j + 1][0], B[j][1], A[j][1], A[j + 1][1], B[j + 1][1], c0, c0, k); } A = B; }
  }
  /** Caminho de tubo por vários pontos, com esfera nas dobras. */
  pipe(pts, r, col, seg = 7, joint = true) { for (let i = 0; i < pts.length - 1; i++) { this.limb(pts[i], pts[i + 1], r, r, col, seg); if (joint && i) this.blob(...pts[i], r * 1.02, col, col, { jit: 0 }); } }

  /** Mancha no chão: o mesmo contorno de geo.js, arredondado e com a borda esfiapada. */
  patch(x, z, r, y, col, sx = 1, seg = 9) {
    const R = Array.from({ length: seg }, () => r * (0.72 + this.rand() * 0.5)), n = 64, P = []; for (let i = 0; i < n; i++) { const u = i / n * seg, a = Math.floor(u), f = u - a, k = f * f * (3 - 2 * f), t = i / n * TAU, q = (R[a % seg] * (1 - k) + R[(a + 1) % seg] * k) * (0.95 + this.r() * 0.11 + 0.03 * Math.sin(i * 1.9)); P.push([x + Math.cos(t) * q * sx, z + Math.sin(t) * q]); } this.flat(P, y, col, 'matte');
    for (let i = 0; i < 12; i++) { const t = this.r() * TAU, q = r * (1.02 + this.r() * 0.25), s = 0.04 + this.r() * 0.09, cx = x + Math.cos(t) * q * sx, cz = z + Math.sin(t) * q; this.flat([[cx - s, cz], [cx - s * 0.2, cz - s * 0.7], [cx + s * 1.2, cz - s * 0.2], [cx + s * 0.7, cz + s * 0.6], [cx - s * 0.4, cz + s * 0.8]], y, col, 'matte'); }
  }

  // ---- Paredes com vão
  wall(a, b, y0, y1, lo, hi, ledge = 0) { const e = this.m.elements, P = (x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]], A = P(a[0], y0, a[1]), B = P(b[0], y0, b[1]), L = Math.hypot(B[0] - A[0], B[2] - A[2]), d = [(B[0] - A[0]) / L, (B[2] - A[2]) / L]; this.walls.push({ A, L, d, n: [-d[1], d[0]], h: y1 - y0, lo, hi, k: this.K, ledge, holes: [] }); }
  /** Abre um vão no plano z = 0 atual. Devolve quanto a parede mais saliente avança, ou null se não há parede ali. */
  open(x, y, w, h) {
    const e = this.m.elements, P = (X, Y, Z) => [e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]], O = P(x - w / 2, y, 0), Q = P(x + w / 2, y + h, 0), nx = e[8], nz = e[10]; let f = null;
    for (const r of this.walls) { if (nx * r.n[0] + nz * r.n[1] < 0.995) continue; const off = (O[0] - r.A[0]) * r.n[0] + (O[2] - r.A[2]) * r.n[1]; if (off > 0.05 || off < -0.14) continue; const s0 = (O[0] - r.A[0]) * r.d[0] + (O[2] - r.A[2]) * r.d[1], s1 = (Q[0] - r.A[0]) * r.d[0] + (Q[2] - r.A[2]) * r.d[1], a = clamp(Math.min(s0, s1), 0, r.L), b = clamp(Math.max(s0, s1), 0, r.L), c = clamp(O[1] - r.A[1], 0, r.h), t = clamp(Q[1] - r.A[1], 0, r.h); if (b - a < 0.02 || t - c < 0.02) continue; r.holes.push([a, b, c, t]); f = Math.max(f ?? 0, -off); } return f;
  }
  flush() {
    const keep = this.m, K0 = this.K; this.m = new THREE.Matrix4(); for (const r of this.walls) {
      this.K = r.k; const cutAt = (i, j, max) => [...new Set([0, max, ...r.holes.flatMap((h) => [h[i], h[j]])])].sort((p, q) => p - q).filter((v, i2, l) => !i2 || v - l[i2 - 1] > 1e-4), X = cutAt(0, 1, r.L), Y = cutAt(2, 3, r.h), P = (s, y) => [r.A[0] + r.d[0] * s, r.A[1] + y, r.A[2] + r.d[1] * s];
      for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; if (r.holes.some((h) => cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3])) continue; this.quad(P(X[i], Y[j]), P(X[i + 1], Y[j]), P(X[i + 1], Y[j + 1]), P(X[i], Y[j + 1]), mix(r.lo, r.hi, Y[j] / r.h), 'matte', mix(r.lo, r.hi, Y[j + 1] / r.h)); }
      if (r.ledge) for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2; if (r.holes.some((h) => cx > h[0] && cx < h[1] && h[3] > r.h - 0.02)) continue; const a = P(X[i], r.h), b = P(X[i + 1], r.h), q = r.ledge + 0.02; this.quad(a, b, [b[0] - r.n[0] * q, b[1] + 0.015, b[2] - r.n[1] * q], [a[0] - r.n[0] * q, a[1] + 0.015, a[2] - r.n[1] * q], shade(r.hi, 1.12)); }
    } this.walls = []; this.m = keep; this.K = K0;
  }
  /** Laterais do vão, de zf até o fundo. */
  reveal(x, y, w, h, zf, zb, col, floor = col) { const a = x - w / 2, b = x + w / 2, t = y + h; this.quad([a, y, zb], [a, y, zf], [a, t, zf], [a, t, zb], shade(col, 0.86)); this.quad([b, y, zf], [b, y, zb], [b, t, zb], [b, t, zf], shade(col, 0.7)); this.quad([a, t, zf], [b, t, zf], [b, t, zb], [a, t, zb], shade(col, 0.55)); this.quad([a, y, zf], [b, y, zf], [b, y, zb], [a, y, zb], floor); }

  // ---- Esquadria
  win(x, y, w, h, o = {}) {
    const { frame = WHITE, cols = 1, rows = 1, lit = 0, sill = false, lo = LO, hi = HI } = o, dark = lum(frame) < 0.12, home = sill || (!dark && w * h < 4.5), X0 = x - w / 2, Y0 = y + 0.12, zf = this.open(x, Y0 - 0.05, w + 0.1, h + 0.1), dep = zf === null ? 0 : o.dep ?? (home ? 0.17 : 0.11), zg = zf === null ? 0.05 : -dep, fc = C(frame), hard = shade(frame, 0.8), k0 = this.K, F = zf ?? 0; this.K = K.TINTA;
    if (zf !== null) this.reveal(x, Y0 - 0.05, w + 0.1, h + 0.1, F, zg - 0.02, o.reveal || (dark ? '#4a555c' : '#e4dac8')); else this.quad([X0 - 0.12, Y0 - 0.12, 0.012], [X0 + w + 0.12, Y0 - 0.12, 0.012], [X0 + w + 0.12, Y0 + h + 0.12, 0.012], [X0 - 0.12, Y0 + h + 0.12, 0.012], shade(frame, 0.7));
    const t = dark ? 0.055 : 0.07, zc = zg + 0.045, d = 0.09, bar = (cx, by, bw, bh, z = zc, dd = d) => this.box(cx, by, z, bw, bh, dd, fc, { r: 0, bevel: 0.012 }); bar(x, Y0 - 0.05, w + 0.1, t); bar(x, Y0 + h + 0.05 - t, w + 0.1, t); bar(X0 - 0.05 + t / 2, Y0, t, h); bar(X0 + w + 0.05 - t / 2, Y0, t, h);
    const cw = w / cols, ch = h / rows, slide = home && cols === 2; for (let i = 1; i < cols; i++) bar(X0 + i * cw, Y0, slide ? 0.1 : 0.05, h, zc + (slide ? 0.02 : -0.005)); for (let j = 1; j < rows; j++) bar(x, Y0 + j * ch - 0.02, w, 0.04, zc - 0.012, 0.07);
    // O que há por trás do vidro: cortina, persiana ou sala escura. O acende e apaga sai do mesmo sorteio da versão de longe.
    const q = home ? this.r() : dark && w < 5 ? this.r() * 2.2 : 2, cover = o.cover ?? (q < 0.4 ? 'c' : q < 0.68 ? 'p' : ''), drop = 0.35 + this.r() * 0.55, cc = ['#e8dcc4', '#d9c6b0', '#c9d6d2', '#e6cdb8'][(this.r() * 4) | 0], yp = Y0 + h * (1 - drop), eL = X0 + w * 0.3, eR = X0 + w * 0.7;
    const pane = (x0, y0, x1, y1, k, a, b) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; this.K = k; this.quad([x0, y0, zg], [x1, y0, zg], [x1, y1, zg], [x0, y1, zg], a, 'matte', b); this.K = K.TINTA; };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = this.rand() < lit, m = 0.9 + this.rand() * 0.2, x0 = X0 + i * cw, x1 = x0 + cw, y0 = Y0 + j * ch, y1 = y0 + ch, top = j === rows - 1, sh = top ? Math.min(0.2, ch * 0.22) : 0, a = on ? C('#d98a3a') : shade(lo, m * 0.82), b = on ? C('#ffd98e') : shade(hi, m * 0.86), kk = on ? K.ACESO : K.VIDRO, ym = y1 - sh;
      if (cover === 'p' && !on) { const s = clamp(yp, y0, ym); pane(x0, y0, x1, s, kk, a, mix(a, b, (s - y0) / ch)); pane(x0, s, x1, ym, K.PERSIANA, '#d5d8d2', '#e6e8e2'); } else if (cover === 'c') { for (const [p, r, k] of [[x0, Math.min(x1, eL), 1], [Math.max(x0, eL), Math.min(x1, eR), 0], [Math.max(x0, eR), x1, 1]]) if (r > p) pane(p, y0, r, ym, k ? K.CORTINA : kk, k ? shade(cc, on ? 1.05 : 0.72) : a, k ? shade(cc, on ? 1.15 : 0.84) : b); } else pane(x0, y0, x1, ym, kk, a, b);
      if (sh) pane(x0, ym, x1, y1, kk, shade(mix(a, b, 0.85), 0.62), shade(b, 0.4));
    }
    if (home) { const T = 0.1, z = F + 0.025, bt = (cx, by, bw, bh) => this.box(cx, by, z, bw, bh, 0.06, o.trim || WHITE, { r: 0 }); bt(x, Y0 + h + 0.05, w + 0.1 + T * 2, T); bt(X0 - 0.05 - T / 2, Y0 - 0.05, T, h + 0.1); bt(X0 + w + 0.05 + T / 2, Y0 - 0.05, T, h + 0.1); this.skin(K.CONCRETO, () => { this.box(x, Y0 - 0.14, F + 0.06, w + 0.5, 0.09, 0.3, '#e9e0d0', { r: 0 }); this.box(x, Y0 - 0.2, F + 0.03, w + 0.3, 0.06, 0.1, '#d8cdb9', { r: 0 }); }); if (cols === 2) this.box(x + 0.02, Y0 + h * 0.42, zc + 0.075, 0.035, 0.14, 0.03, STEEL, { r: 0 }); }
    if (o.grade) { const n = Math.round(w / 0.17); for (let i = 0; i <= n; i++) this.limb([X0 + i * w / n, Y0 - 0.03, F + 0.03], [X0 + i * w / n, Y0 + h + 0.03, F + 0.03], 0.012, 0.012, o.grade, 4); for (const q2 of [0.12, 0.5, 0.88]) this.box(x, Y0 + h * q2, F + 0.03, w + 0.04, 0.03, 0.025, o.grade, { r: 0, bevel: 0 }); }
    this.K = k0;
  }
  door(x, w, h, col = '#7a4a2b', o = {}) {
    const zf = this.open(x, -0.01, w, h + 0.03), F = zf ?? 0, dep = zf === null ? -0.03 : 0.13, k0 = this.K, n = w > 1.45 ? 2 : 1, lw = w / n, z = -dep, trim = o.trim || WHITE; this.K = K.TINTA; if (zf !== null) this.reveal(x, 0, w, h + 0.02, F, z - 0.04, '#e4dac8', '#b9ae9a');
    for (let i = 0; i < n; i++) { const c = x - w / 2 + (i + 0.5) * lw, side = n === 2 ? (i ? -1 : 1) : 1;
      if (o.glass) { const f = o.frame || INK; this.skin(K.VIDRO, () => this.quad([c - lw / 2, 0.04, z], [c + lw / 2, 0.04, z], [c + lw / 2, h, z], [c - lw / 2, h, z], '#5b4a33', 'matte', '#d9b87e')); for (const s of [-1, 1]) this.box(c + s * (lw / 2 - 0.03), 0.02, z + 0.02, 0.06, h - 0.02, 0.06, f, { r: 0 }); for (const yy of [0.02, h - 0.08]) this.box(c, yy, z + 0.02, lw, yy < 1 ? 0.14 : 0.08, 0.06, f, { r: 0 }); this.skin(K.CROMO, () => { this.limb([c + side * (lw / 2 - 0.14), 0.75, z + 0.12], [c + side * (lw / 2 - 0.14), 1.55, z + 0.12], 0.022, 0.022, STEEL, 7); for (const yy of [0.8, 1.5]) this.limb([c + side * (lw / 2 - 0.14), yy, z + 0.12], [c + side * (lw / 2 - 0.14), yy, z + 0.03], 0.014, 0.014, STEEL, 5); }); continue; }
      this.skin(o.k ?? K.RIPA, () => this.box(c, 0.03, z, lw - 0.03, h - 0.04, 0.07, col, { r: 0, k: K.TINTA })); const pw = lw - 0.3, P = h > 1.8 ? [[0.22, h * 0.32], [0.22 + h * 0.36, h * 0.5]] : [[0.2, h - 0.45]]; for (const [y0, ph] of P) { this.box(c, y0, z + 0.035, pw, ph, 0.016, shade(col, 0.72), { r: 0, bevel: 0 }); this.box(c, y0 + 0.05, z + 0.042, pw - 0.1, ph - 0.1, 0.03, shade(col, 1.08), { r: 0, bevel: 0.012 }); }
      this.skin(K.CROMO, () => { const hx = c + side * (lw / 2 - 0.13); this.box(hx, h * 0.41, z + 0.045, 0.07, 0.24, 0.02, '#d9c48a', { r: 0 }); this.limb([hx, h * 0.47, z + 0.05], [hx, h * 0.47, z + 0.11], 0.017, 0.017, '#d9c48a', 6); this.limb([hx, h * 0.47, z + 0.11], [hx - side * 0.15, h * 0.47, z + 0.11], 0.017, 0.014, '#d9c48a', 6); }); this.box(c, 0.05, z + 0.038, lw - 0.1, 0.14, 0.012, '#b8a77a', { r: 0, bevel: 0 });
    }
    if (o.trim !== null) { const T = 0.12, zt = F + 0.03; this.box(x, h + 0.02, zt, w + T * 2, T, 0.09, trim, { r: 0 }); for (const s of [-1, 1]) this.box(x + s * (w + T) / 2, 0, zt, T, h + 0.02, 0.09, trim, { r: 0 }); }
    this.skin(K.CONCRETO, () => this.box(x, 0, F + 0.14, w + 0.34, 0.14, 0.36, '#cfc6b4', { r: 0 })); if (o.mat !== 0) this.floorPrint('tapete', [], x, 0.118, F + 0.72, Math.min(1.3, w * 0.9), 0.5); if (o.lamp !== 0) this.sconce(x + w / 2 + 0.42, h * 0.86, F); this.K = k0;
  }
  sconce(x, y, z = 0) { this.box(x, y, z + 0.03, 0.12, 0.22, 0.06, INK, { r: 0 }); this.limb([x, y + 0.16, z + 0.05], [x, y + 0.22, z + 0.2], 0.018, 0.018, INK, 5); this.lathe(x, y + 0.02, z + 0.2, [[0.03, 0.22], [0.095, 0.14], [0.1, 0.1]], '#4a555c', { seg: 12 }); this.cyl(x, y + 0.03, z + 0.2, 0.05, 0.08, 0.09, '#ffe9b0', { mat: 'glow', cap: false }); }

  // ---- Telhados
  slope(a, b, c, d, col) { this.skin(this.roofK, () => { this.quad(a, b, c, d, shade(col, 1.04)); }); }
  /** Fiada de capas meia-cana ao longo de a → b: cumeeira e espigão. */
  caps(a, b, r, col, step = 0.42) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / step)), k0 = this.K; this.K = K.TINTA; for (let i = 0; i < n; i++) { const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; this.limb(p(i / n), p((i + 1.12) / n), r * 1.1, r * 0.92, shade(col, 0.86 + this.r() * 0.26), 8); } this.K = k0; }
  /** Bicas: a ponta das telhas no beiral, de a para b, saindo em dir. */
  eave(a, b, dir, col, step = 0.31) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L / step), k0 = this.K; this.K = K.TINTA; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] - 0.02; this.limb([x - dir[0] * 0.22, y - dir[1] * 0.22, z - dir[2] * 0.22], [x + dir[0] * 0.07, y + dir[1] * 0.07, z + dir[2] * 0.07], 0.125, 0.135, shade(col, 0.84 + this.r() * 0.28), 8); } this.K = k0; }
  /** Calha com condutores: de a para b no beiral, com descidas em `down` (frações do comprimento). */
  gutter(a, b, col = '#dfe3e4', down = [0.02], y0 = 0.1, wallIn = 0.6) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]), k0 = this.K; this.K = K.TINTA; this.push(a[0], a[1], a[2], ry); const S = 6, R = 0.11, z = 0.1; for (let i = 0; i < S; i++) { const t0 = PI + i / S * PI, t1 = PI + (i + 1) / S * PI, p = (t, x, r = R) => [x, Math.sin(t) * r, z + Math.cos(t) * r], n = (t) => [0, Math.sin(t), Math.cos(t)], m = (t) => [0, -Math.sin(t), -Math.cos(t)]; this.quadN(p(t0, 0), p(t0, L), p(t1, L), p(t1, 0), n(t0), n(t0), n(t1), n(t1), C(col), C(col)); this.quadN(p(t0, 0, R * 0.86), p(t0, L, R * 0.86), p(t1, L, R * 0.86), p(t1, 0, R * 0.86), m(t0), m(t0), m(t1), m(t1), shade(col, 0.5), shade(col, 0.5)); }
    this.limb([0, 0, z + R], [L, 0, z + R], 0.02, 0.02, shade(col, 1.05), 5); for (const x of [0, L]) { this.push(x, 0, z, 0, 0, H); this.cyl(0, x ? -0.012 : 0, 0, R, R, 0.012, col, { seg: 12 }); this.pop(); } for (let x = 0.5; x < L; x += 1.6) this.box(x, -R - 0.02, z, 0.05, 0.03, R * 2 + 0.05, shade(col, 0.72), { r: 0, bevel: 0 });
    for (const f of down) { const x = clamp(f * L, 0.12, L - 0.12), yb = y0 - a[1]; this.pipe([[x, -0.08, z], [x, -0.24, z], [x, -0.55, -wallIn + 0.12], [x, yb + 0.16, -wallIn + 0.12], [x, yb + 0.04, -wallIn + 0.3]], 0.06, col, 8); for (const t of [0.3, 0.7]) this.box(x, -0.55 + (yb + 0.7) * t, -wallIn + 0.08, 0.2, 0.05, 0.16, shade(col, 0.75), { r: 0, bevel: 0 }); } this.pop(); this.K = k0;
  }
  gable(x, y, z, w, d, h, col, wall, o = 0.6) {
    const a = w / 2 + o, b = d / 2 + o, e = h * o / (d / 2), t = 0.28, y0 = y - e, k0 = this.K, wk = WALLS.has(this.K) ? this.K : K.REBOCO; const sl = Math.hypot(b, h + e), dir = [0, -(h + e) / sl, b / sl];
    for (const s of [1, -1]) { const l = x - a * s, r = x + a * s, f = z + b * s; this.slope([l, y0 + t, f], [r, y0 + t, f], [r, y + h + t, z], [l, y + h + t, z], col); this.K = K.TINTA; this.quad([l, y0 + 0.02, f], [r, y0 + 0.02, f], [r, y0 + t - 0.04, f], [l, y0 + t - 0.04, f], '#efe4d0'); this.quad([r, y0, f], [l, y0, f], [l, y + h, z], [r, y + h, z], '#7a6753'); this.skin(wk, () => this.tri([x + w / 2 * s, y, z + d / 2 * s], [x + w / 2 * s, y, z - d / 2 * s], [x + w / 2 * s, y + h, z], wall));
      for (const q of [1, -1]) { const E = [r, y0, z + b * q], g = [r, y + h, z], i = [r, y + h + t, z], j = [r, y0 + t, z + b * q]; if (q * s > 0) this.quad(E, g, i, j, '#efe4d0'); else this.quad(j, i, g, E, '#efe4d0'); this.limb([r - 0.05 * s, y + h + t, z], [r - 0.05 * s, y0 + t, z + b * q], 0.11, 0.11, shade(col, 0.95), 8); }
      this.eave([l, y0 + t, f], [r, y0 + t, f], [0, dir[1], dir[2] * s], col); }
    this.caps([x - a, y + h + t + 0.02, z], [x + a, y + h + t + 0.02, z], 0.17, col); this.K = k0;
  }
  hip(x, y, z, w, d, h, col, o = 0.7) {
    const a = w / 2 + o, b = d / 2 + o, t = 0.3, r = Math.max(0.01, a - b), k0 = this.K; this.K = K.TINTA; this.box(x, y, z, 2 * a, t - 0.05, 2 * b, '#f4ead9', { r: 0, top: '#8d7a66' }); const Y = y + t, T = Y + h, A = a - 0.02, B = b - 0.02;
    this.slope([x - A, Y, z + B], [x + A, Y, z + B], [x + r, T, z], [x - r, T, z], col); this.slope([x + A, Y, z - B], [x - A, Y, z - B], [x - r, T, z], [x + r, T, z], col); this.slope([x + A, Y, z + B], [x + A, Y, z - B], [x + r, T, z], [x + r, T, z], col); this.slope([x - A, Y, z - B], [x - A, Y, z + B], [x - r, T, z], [x - r, T, z], col);
    for (const s of [-1, 1]) for (const q of [-1, 1]) this.caps([x + s * A, Y + 0.02, z + q * B], [x + s * r, T + 0.03, z], 0.13, col); if (r > 0.1) this.caps([x - r, T + 0.03, z], [x + r, T + 0.03, z], 0.16, col); for (const s of [-1, 1]) this.blob(x + s * r, T + 0.05, z, 0.19, col, col, { jit: 0 });
    const gp = this.gap; if (gp) { this.gutter([x - a, y + t - 0.03, z + b], [gp[0], y + t - 0.03, z + b], '#e9e4d8', [0.09], 0.1, o); this.gutter([gp[1], y + t - 0.03, z + b], [x + a, y + t - 0.03, z + b], '#e9e4d8', [0.91], 0.1, o); } else this.gutter([x - a, y + t - 0.03, z + b], [x + a, y + t - 0.03, z + b], '#e9e4d8', [0.045, 0.955], 0.1, o); this.gutter([x + a, y + t - 0.03, z + b], [x + a, y + t - 0.03, z - b], '#e9e4d8', [0.96], 0.1, o); this.K = k0;
  }
  flatRoof(x, y, z, w, d, col, floor = '#cfc8bb', ph = 0.5) {
    const p = rectPoly(x, z, w, d, 0.16), q = insetPoly(p, 0.35), k0 = this.K, live = floor === '#7da04e'; this.K = K.ACM; this.prism(p, y, y + ph - 0.05, col, { cap: false, ao: 0 }); this.K = K.TINTA; const o1 = insetPoly(p, -0.05), i1 = insetPoly(p, 0.4), c = shade(col, lum(col) > 0.5 ? 0.97 : 1.3), top = y + ph + 0.015, P = (v, yy) => [v[0], yy, v[1]];
    for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; this.quad(P(o1[j], top - 0.1), P(o1[i], top - 0.1), P(o1[i], top), P(o1[j], top), shade(c, 0.9)); this.quad(P(o1[j], top), P(o1[i], top), P(i1[i], top - 0.03), P(i1[j], top - 0.03), c); this.quad(P(i1[i], top - 0.12), P(i1[j], top - 0.12), P(i1[j], top - 0.03), P(i1[i], top - 0.03), shade(c, 0.7)); this.quad([q[i][0], y + 0.1, q[i][1]], [q[j][0], y + 0.1, q[j][1]], [q[j][0], y + ph - 0.05, q[j][1]], [q[i][0], y + ph - 0.05, q[i][1]], shade(col, 0.62), 'matte', shade(col, 0.8)); }
    for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, L = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]); for (let s = 1.9; s < L - 0.6; s += 1.9) { const u = s / L, m = (A, B) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u], a = m(o1[i], o1[j]), b = m(i1[i], i1[j]); this.limb([a[0], top + 0.004, a[1]], [b[0], top - 0.022, b[1]], 0.018, 0.018, shade(c, 0.8), 4); } }   // emendas do rufo
    this.skin(live ? K.FOLHA : K.BRITA, () => this.flat(q, y + 0.12, live ? '#6f9a44' : floor, 'matte')); const qi = rectPoly(x, z, w - 0.72, d - 0.72), qo = rectPoly(x, z, w - 1.32, d - 1.32); this.skin(live ? K.BRITA : K.CONCRETO, () => this.ring(qi, qo, y + 0.135, live ? '#d8cdb8' : shade(floor, 0.9), 'matte')); // faixa de manta junto à platibanda
    for (const [sx, sz] of [[1, 1], [-1, -1]]) { const X = x + sx * (w / 2 - 0.75), Z = z + sz * (d / 2 - 0.75); this.cyl(X, y + 0.13, Z, 0.15, 0.13, 0.05, '#59646b', { seg: 12 }); for (let i = -1; i < 2; i++) this.box(X + i * 0.07, y + 0.175, Z, 0.025, 0.02, 0.2, '#23282c', { r: 0, bevel: 0 }); }
    if (Math.min(w, d) > 4) for (const [u, v2] of [[-0.42, 0.34], [-0.38, 0.34]]) { const X = x + u * w, Z = z + v2 * d; this.cyl(X, y + 0.12, Z, 0.055, 0.055, 0.42, '#e8ebec'); this.lathe(X, y + 0.5, Z, [[0.02, 0.1], [0.1, 0.05], [0.1, 0]], '#e8ebec', { seg: 9 }); } this.K = k0;
  }
  awning(x, y, w, dep, c1, c2, drop = 0.9) {
    const n = Math.max(3, Math.round(w / 0.75)) | 1, s = w / n, S = 4, k0 = this.K, Z = (t) => 0.06 + (dep - 0.06) * t, Y = (t) => y - drop * (t * 0.55 + t * t * 0.45); this.K = K.LONA; for (let i = 0; i < n; i++) { const a = x - w / 2 + i * s, b = a + s, c = i % 2 ? c2 : c1; for (let q = 0; q < S; q++) this.quad([a, Y((q + 1) / S), Z((q + 1) / S)], [b, Y((q + 1) / S), Z((q + 1) / S)], [b, Y(q / S), Z(q / S)], [a, Y(q / S), Z(q / S)], c);
      const yb = Y(1), m = (a + b) / 2, h = 0.3, R = []; for (let q = 0; q <= 5; q++) { const t = PI * q / 5; R.push([m - Math.cos(t) * s / 2, yb - h * 0.55 - Math.sin(t) * h * 0.45, dep + 0.004]); } this.quad([a, yb - h * 0.55, dep + 0.004], [b, yb - h * 0.55, dep + 0.004], [b, yb, dep], [a, yb, dep], shade(c, 0.88)); for (let q = 1; q < 5; q++) this.tri(R[0], R[q], R[q + 1], shade(c, 0.86)); this.limb([a, yb - h * 0.52, dep + 0.012], [b, yb - h * 0.52, dep + 0.012], 0.012, 0.012, shade(c === c1 ? c2 : c1, 0.9), 4); }
    for (const q of [-1, 1]) for (let i = 0; i < S; i++) this.quad([x + q * w / 2, Y(1), Z(i / S)], [x + q * w / 2, Y(1), Z((i + 1) / S)], [x + q * w / 2, Y((i + 1) / S), Z((i + 1) / S)], [x + q * w / 2, Y(i / S), Z(i / S)], shade(c1, 0.76));
    this.K = K.TINTA; this.limb([x - w / 2 - 0.05, Y(1) - 0.01, dep], [x + w / 2 + 0.05, Y(1) - 0.01, dep], 0.03, 0.03, '#eceff0', 7); this.box(x, y - 0.05, 0.08, w + 0.12, 0.16, 0.16, '#eceff0', { r: 0 }); for (const q of [-1, 1]) this.limb([x + q * w / 2, Y(1), dep], [x + q * w / 2, Y(1) - 0.02, 0.03], 0.022, 0.022, '#d5dadd', 5); this.K = k0;
  }

  // ---- Letra e desenho
  /** Peça recortada com volume no plano z = 0; x é o centro, y a base, h a altura. */
  relief(name, args, x, y, h, col, dep = 0.1, maxW = 99, o = {}) { const S = cut(name, ...args), kx = Math.min(1, maxW / (S.w * h)) * h, c = C(col), sd = C(o.side ?? shade(col, 0.68)), P = (p, z) => [x + p[0] * kx, y + p[1] * h, z], F = [0, 0, 1]; for (const q of S.parts) { for (const [i, j, k] of q.tris) this.triN(P(q.pts[i], dep), P(q.pts[k], dep), P(q.pts[j], dep), F, F, F, c); for (const r of q.rims) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; this.quad(P(a, 0), P(b, 0), P(b, dep), P(a, dep), sd); } } return S.w * kx; }
  bits(src, x, y, s, col, dep = 0.16, mat = 'matte') { const n = iconName.get(src); if (n) this.relief(n, [], x, y - s * 0.2, src.length * s * 1.06, col, dep, src[0].length * s * 1.1); else super.bits(src, x, y, s, col, dep, mat); }
  text(str, x, y, s, col, dep = 0.16) { const w = textBits(str)[0].length * s; this.relief('texto', [String(str).toUpperCase()], x, y - s * 0.9, s * 7, col, dep, w * 1.12); }
  /** Impresso da folha no plano z = 0, com moldura opcional. y é a base. */
  print(name, args, x, y, w, h, o = {}) { const z = o.z ?? 0.012, f = o.frame, t = o.t ?? 0.05; if (f) { const d = o.dep ?? 0.05; for (const s of [-1, 1]) this.box(x + s * (w + t) / 2, y - t, z + d / 2 - 0.01, t, h + t * 2, d, f, { r: 0, bevel: 0.01 }); this.box(x, y + h, z + d / 2 - 0.01, w, t, d, f, { r: 0, bevel: 0.01 }); this.box(x, y - t, z + d / 2 - 0.01, w, t, d, f, { r: 0, bevel: 0.01 }); } this.sheetQuad(name, args, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], o.tint ?? 1, o.glow); }
  floorPrint(name, args, x, y, z, w, d) { this.sheetQuad(name, args, [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]); }
  sheetQuad(name, args, a, b, c, d, tint = 1) { this.prints.push({ at: this.n, name, args: args.map((q) => (Array.isArray(q) ? hexOf(q) : q)), tint }); this.skin(K.IMPRESSO, () => this.quad(a, b, c, d, '#ffffff')); }
  pole(x, y, z, h, w, fh, cols, ry = 0.3) { this.limb([x, y, z], [x, y + h, z], 0.085, 0.05, '#eef0f2', 10); this.blob(x, y + h + 0.1, z, 0.11, '#c9962e', '#ffd975', { jit: 0 }); this.skin(K.CONCRETO, () => { this.cyl(x, y, z, 0.42, 0.36, 0.16, '#cfc6b4'); this.cyl(x, y + 0.16, z, 0.2, 0.14, 0.12, '#dfe3e4'); }); this.limb([x + 0.1, y + 1, z + 0.05], [x + 0.07, y + h - 0.1, z + 0.04], 0.012, 0.012, '#d9d2c0', 4); this.box(x + 0.1, y + 1, z + 0.05, 0.05, 0.18, 0.05, STEEL, { r: 0 }); this.flag(x + 0.08, y + h - fh - 0.1, z, w, fh, cols, ry); }

  /** Cor em texto, para o fundo de um impresso casar com a parede. */
  sheetCol(c) { return hexOf(c); }
  col(c) { return C(c); }

  // ---- Sombra de contato
  /** Mancha escura de borda macia no chão: miolo w × d, borda de largura s. */
  shadow(x, z, w, d, s = 0.35, a = 1, y = 0.1) { const e = this.m.elements, P = (X, Z) => [e[0] * X + e[4] * y + e[8] * Z + e[12], e[1] * X + e[5] * y + e[9] * Z + e[13], e[2] * X + e[6] * y + e[10] * Z + e[14]], i = Math.min(s, w / 2, d / 2) * 0.6, X = [x - w / 2 - s, x - w / 2 + i, x + w / 2 - i, x + w / 2 + s], Z = [z - d / 2 - s, z - d / 2 + i, z + d / 2 - i, z + d / 2 + s]; this.soft.push({ G: Z.map((q) => X.map((p) => P(p, q))), a }); }

  build(mats, { cast = true, room = false, M = fineMats(mats) } = {}) {
    const S = this.prints.length ? sheetOf(M, this.look) : null; this.flush();
    if (S) for (const { at, name, args, tint } of this.prints) { const [u0, v0, u1, v1] = S.cell(name, ...args), t = u16(tint); [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => { const q = (at + i) * 4; this.A[q] = u * 32767.5 + 0.5; this.A[q + 1] = v * 32767.5 + 0.5; this.A[q + 2] = t; }); }
    const top = this.maxY, g = super.build(mats, { cast }); g.userData.maxY = top; if (this.n) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3)); G.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.n * 4), 4, true)); G.setAttribute('aC', new THREE.BufferAttribute(this.A.slice(0, this.n * 4), 4, true)); const m = new THREE.Mesh(G, room ? M.room : M.near); m.name = 'predio'; m.castShadow = cast; m.receiveShadow = true; g.add(m); }
    if (this.soft.length) { const p = [], a = [], I = []; for (const s of this.soft) { const b = p.length / 3; s.G.forEach((row, j) => row.forEach((q, i) => { p.push(...q); a.push(i % 3 && j % 3 ? s.a : 0); })); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const q = b + j * 4 + i; if ((i + j) % 2 === 0 && (i !== 1 || j !== 1) && (i === 0) !== (j === 0)) I.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); else I.push(q, q + 4, q + 5, q, q + 5, q + 1); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('aA', new THREE.Float32BufferAttribute(a, 1)); G.setIndex(I); const m = new THREE.Mesh(G, M.soft); m.name = 'contato'; m.renderOrder = 1; g.add(m); }
    this.P = this.N = this.A = null; this.cap = this.n = 0; this.prints = []; this.soft = []; return g;
  }
}
export { KIND, PI, H, TAU, INK, STEEL, WHITE };
