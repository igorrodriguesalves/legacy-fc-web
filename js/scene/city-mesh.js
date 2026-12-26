// Cidade: malha única indexada (posição, normal, cor + tipo, uv), material com fachadas procedurais e curvatura das ruas.
import * as THREE from './three.js';

const memo = new Map();
/** Cor guardada como raiz do valor linear: cabe em 8 bits sem perder os escuros (o shader eleva ao quadrado). */
export function col(c) {
  if (Array.isArray(c)) return c;
  let v = memo.get(c); if (!v) { const t = new THREE.Color(c); v = [Math.sqrt(t.r), Math.sqrt(t.g), Math.sqrt(t.b)]; memo.set(c, v); } return v;
}
export const tone = (c, k) => { c = col(c); k = Math.sqrt(k); return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; };
export const blend = (a, b, t) => { a = col(a); b = col(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

/** Tipos de superfície, resolvidos no fragment shader. */
/** De perto: 12 em diante só ganham desenho próprio com a câmera próxima; de longe são cor lisa. */
export const T = { ASPH: 12, WALK: 13, MOSAIC: 14, DIAMOND: 15, WIRE: 16, PANE: 18, STRIPE: 19, BLINK: 22, SLAT: 23, BARS: 24, LEAF: 25, ZINC: 26, WATER: 27, GOODS: 28, CERAMIC: 29, NET: 30, CURTAIN: 31, PUFF: 32, LAMP: 34, HILL: 35, PLAIN: 0, WINDOW: 1, GLASS: 2, SIGN: 3, FLAG: 4, TILE: 5, BRICK: 6, SHOP: 7, BALCONY: 8, GROUND: 9, COBBLE: 10, CROP: 11, PAINT: 20, SKIN: 21 };

/** Vértice solto (árvore, poste, fio...): some quando a célula dele está desenhada de perto. O tipo leva +64 e o uv, o centro da peça. */
export const SOFT = 64;
/** Anel em volta do clube que tem versão de perto: células de 32 unidades, 6 por 7. */
export const NEAR = { x: -96, z: -112, s: 32, nx: 6, nz: 7 };
export const cellOf = (x, z) => { const i = Math.floor((x - NEAR.x) / NEAR.s), k = Math.floor((z - NEAR.z) / NEAR.s); return i < 0 || k < 0 || i >= NEAR.nx || k >= NEAR.nz ? -1 : k * NEAR.nx + i; };
/** Deslocamento da sombra por unidade de altura, oposto ao sol de index.js. */
export const SUN = [68 / 84, -74 / 84];

/** As ruas entortam de leve longe do clube, para a malha não parecer tabuleiro. A mesma conta existe em GLSL (WARP). */
export function warp(x, z) {
  const m = Math.max(Math.abs(x) - 52, Math.abs(z) - 64, 0), q = Math.min(1, m / 90), k = q * q * (3 - 2 * q);
  return [x + k * 9 * Math.sin(z * 0.024 + 1.1), z + k * 8 * Math.sin(x * 0.022 + 0.6)];
}
const WARP = `vec2 cityWarp(vec2 p){ float m = max(max(abs(p.x)-52., abs(p.y)-64.), 0.); float k = smoothstep(0., 90., m); return p + k*vec2(9.*sin(p.y*.024+1.1), 8.*sin(p.x*.022+.6)); }`;

const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, l = Math.hypot(1, t), V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => p.map((q) => q / l)); return { V, F: [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]] }; })();

const WOB = new Float64Array(12);
export class Mesher {
  constructor(cap = 60000) { this.n = 0; this.ni = 0; this.soft = false; this.cx = this.cz = 0; this.cull = false; this.alloc(cap); this.place(0, 0, 0, 0); }
  /** Daqui até `hard()`, o que for desenhado é uma peça só, com centro no ponto local (x, z). */
  loose(x = 0, z = 0) { this.cx = this.ox + x * this.c + z * this.s; this.cz = this.oz - x * this.s + z * this.c; this.soft = cellOf(this.cx, this.cz) >= 0; return this; }
  hard() { this.soft = false; return this; }
  /** Face que a câmera do jogo nunca vê (ela olha sempre da frente, de cima e um pouco da direita). */
  away(nx, ny, nz) { return (nx * this.c + nz * this.s) * 0.212 + ny * 0.771 + (nz * this.c - nx * this.s) * 0.601 < -0.34; }
  alloc(cap) {
    const o = this.P ? { P: this.P, N: this.N, C: this.C, U: this.U, I: this.I } : null; this.cap = cap;
    this.P = new Float32Array(cap * 3); this.N = new Int8Array(cap * 4); this.C = new Uint8Array(cap * 4); this.U = new Float32Array(cap * 2); this.I = new Uint32Array(cap * 2);
    if (o) for (const k in o) this[k].set(o[k]);
  }
  reset() { this.n = this.ni = 0; this.place(0, 0, 0, 0); return this; }
  /** Origem local em coordenadas do mundo, sem curvatura. +z local é a frente. */
  place(x, z, ry = 0, y = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(ry); this.s = Math.sin(ry); this.ry = ry; return this; }
  /** Origem local sobre a malha de ruas já curvada. */
  at(x, z, ry = 0, y = 0) { const p = warp(x, z), a = warp(x + 1, z), b = warp(x, z + 1); return this.place(p[0], p[1], ry + ((b[0] - p[0]) - (a[1] - p[1])) / 2, y); }
  v(x, y, z, nx, ny, nz, c, k, t, u, v) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const i = this.n++, p = i * 3, q = i * 4, { c: co, s: si } = this; if (this.soft) { t += SOFT; u = this.cx; v = this.cz; }
    this.P[p] = this.ox + x * co + z * si; this.P[p + 1] = this.oy + y; this.P[p + 2] = this.oz - x * si + z * co;
    this.N[q] = (nx * co + nz * si) * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = (-nx * si + nz * co) * 127;
    this.C[q] = Math.min(255, c[0] * k * 255); this.C[q + 1] = Math.min(255, c[1] * k * 255); this.C[q + 2] = Math.min(255, c[2] * k * 255); this.C[q + 3] = t;
    this.U[i * 2] = u; this.U[i * 2 + 1] = v;
  }
  /** Quadrilátero a,b (base) c,d (topo), anti-horário visto de fora. k0/k1 clareiam base e topo. */
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, k0 = 1, k1 = k0, t = 0, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax + cx - bx, fy = dy - ay + cy - by, fz = dz - az + cz - bz; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; if (this.cull && this.away(nx, ny, nz)) return;
    if (this.n + 4 > this.cap) this.alloc(this.cap * 2); if (this.soft) { t += SOFT; u0 = u1 = this.cx; v0 = v1 = this.cz; }   // escrito direto, sem passar por v(): é o caminho mais quente da reconstrução
    const n = this.n, { P, N, C, U, I, ox, oy, oz, c: co, s: si } = this, X = (nx * co + nz * si) * 127, Y = ny * 127, Z = (nz * co - nx * si) * 127, a = k0 * 255, b = k1 * 255, r0 = Math.min(255, c[0] * a), g0 = Math.min(255, c[1] * a), h0 = Math.min(255, c[2] * a), r1 = Math.min(255, c[0] * b), g1 = Math.min(255, c[1] * b), h1 = Math.min(255, c[2] * b); let p = n * 3, q = n * 4, w = n * 2;
    P[p] = ox + ax * co + az * si; P[p + 1] = oy + ay; P[p + 2] = oz - ax * si + az * co; P[p + 3] = ox + bx * co + bz * si; P[p + 4] = oy + by; P[p + 5] = oz - bx * si + bz * co; P[p + 6] = ox + cx * co + cz * si; P[p + 7] = oy + cy; P[p + 8] = oz - cx * si + cz * co; P[p + 9] = ox + dx * co + dz * si; P[p + 10] = oy + dy; P[p + 11] = oz - dx * si + dz * co;
    for (let k = 0; k < 4; k++, q += 4) { N[q] = X; N[q + 1] = Y; N[q + 2] = Z; if (k < 2) { C[q] = r0; C[q + 1] = g0; C[q + 2] = h0; } else { C[q] = r1; C[q + 1] = g1; C[q + 2] = h1; } C[q + 3] = t; }
    U[w] = U[w + 6] = u0; U[w + 2] = U[w + 4] = u1; U[w + 1] = U[w + 3] = v0; U[w + 5] = U[w + 7] = v1; this.n = n + 4; q = this.ni; I[q] = I[q + 3] = n; I[q + 1] = n + 1; I[q + 2] = I[q + 4] = n + 2; I[q + 5] = n + 3; this.ni = q + 6;
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, c, k0 = 1, k1 = k0, t = 0) {
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = cx - ax, fy = cy - ay, fz = cz - az; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; if (this.cull && this.away(nx, ny, nz)) return;
    if (this.n + 3 > this.cap) this.alloc(this.cap * 2); let u = 0, v = 0; const soft = this.soft; if (soft) { t += SOFT; u = this.cx; v = this.cz; }
    const n = this.n, { P, N, C, U, I, ox, oy, oz, c: co, s: si } = this, X = (nx * co + nz * si) * 127, Y = ny * 127, Z = (nz * co - nx * si) * 127, a = k0 * 255, b = k1 * 255; let p = n * 3, q = n * 4, w = n * 2;
    P[p] = ox + ax * co + az * si; P[p + 1] = oy + ay; P[p + 2] = oz - ax * si + az * co; P[p + 3] = ox + bx * co + bz * si; P[p + 4] = oy + by; P[p + 5] = oz - bx * si + bz * co; P[p + 6] = ox + cx * co + cz * si; P[p + 7] = oy + cy; P[p + 8] = oz - cx * si + cz * co;
    for (let k = 0; k < 3; k++, q += 4) { const e = k < 2 ? a : b; N[q] = X; N[q + 1] = Y; N[q + 2] = Z; C[q] = Math.min(255, c[0] * e); C[q + 1] = Math.min(255, c[1] * e); C[q + 2] = Math.min(255, c[2] * e); C[q + 3] = t; }
    U[w] = u; U[w + 1] = v; U[w + 2] = soft ? u : 1; U[w + 3] = v; U[w + 4] = soft ? u : 0.5; U[w + 5] = soft ? v : 1; this.n = n + 3; q = this.ni; I[q] = n; I[q + 1] = n + 1; I[q + 2] = n + 2; this.ni = q + 3;
  }
  /** Caixa com y na base. `t`: tipo das quatro faces; cu/cv: tamanho da célula de janela. `tp`: afina o topo. */
  box(x, y, z, w, h, d, c, t = 0, top = c, cu = 2.4, cv = 2.7, tp = 0) {
    c = col(c); top = col(top); const a = w / 2, b = d / 2, e = a - tp, f = b - tp, Y = y + h, k0 = h > 1.5 && y < 1 ? 0.84 : 0.95, off = t ? ((Math.abs(this.ox * 3 + this.oz * 7 + x) | 0) % 50) * 4 : 0, nu = Math.max(1, Math.round(w / cu)), nd = Math.max(1, Math.round(d / cu)), nv = Math.max(1, Math.round(h / cv));
    this.quad(x - a, y, z + b, x + a, y, z + b, x + e, Y, z + f, x - e, Y, z + f, c, k0, 1, t, off, 0, off + nu, nv); this.quad(x + a, y, z - b, x - a, y, z - b, x - e, Y, z - f, x + e, Y, z - f, c, k0, 1, t, off + 20, 0, off + 20 + nu, nv);
    this.quad(x + a, y, z + b, x + a, y, z - b, x + e, Y, z - f, x + e, Y, z + f, c, k0, 1, t, off + 40, 0, off + 40 + nd, nv); this.quad(x - a, y, z - b, x - a, y, z + b, x - e, Y, z + f, x - e, Y, z - f, c, k0, 1, t, off + 60, 0, off + 60 + nd, nv);
    this.quad(x - e, Y, z + f, x + e, Y, z + f, x + e, Y, z - f, x - e, Y, z - f, top, 1, 1, t >= 20 ? t : 0);
  }
  /** Painel na fachada da frente (z fixo). */
  panel(x, y, z, w, h, c, t = 0, u0 = 0, v0 = 0, u1 = 1, v1 = 1) { this.quad(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z, col(c), 1, 1, t, u0, v0, u1, v1); }
  /** Telhado de duas águas, cumeeira em x. */
  gable(x, y, z, w, d, h, c, wall, o = 0.5) {
    c = col(c); wall = col(wall); const a = w / 2 + o, b = d / 2 + o, e = y - h * o / (d / 2), Y = y + h, n = Math.max(3, Math.round(b * 1.8));
    this.quad(x - a, e, z + b, x + a, e, z + b, x + a, Y, z, x - a, Y, z, c, 0.96, 1.02, T.TILE, 0, 0, a, n); this.quad(x + a, e, z - b, x - a, e, z - b, x - a, Y, z, x + a, Y, z, c, 0.96, 1.02, T.TILE, 0, 0, a, n);
    this.tri(x + w / 2, y, z + d / 2, x + w / 2, y, z - d / 2, x + w / 2, Y, z, wall); this.tri(x - w / 2, y, z - d / 2, x - w / 2, y, z + d / 2, x - w / 2, Y, z, wall);
    const f = col('#efe4d0'); this.quad(x - a, e - 0.16, z + b, x + a, e - 0.16, z + b, x + a, e, z + b, x - a, e, z + b, f, 0.9);
    this.quad(x + a, e - 0.16, z + b, x + a, Y - 0.16, z, x + a, Y, z, x + a, e, z + b, f, 0.9); this.quad(x - a, Y - 0.16, z, x - a, e - 0.16, z + b, x - a, e, z + b, x - a, Y, z, f, 0.9);
  }
  /** Quatro águas (ou pirâmide). */
  hip(x, y, z, w, d, h, c, o = 0.5) {
    c = col(c); const a = w / 2 + o, b = d / 2 + o, r = Math.max(0.02, a - b), s = Math.max(0.02, b - a), Y = y + h, n = Math.max(3, Math.round(Math.min(a, b) * 1.8));
    this.quad(x - a, y, z + b, x + a, y, z + b, x + r, Y, z + s, x - r, Y, z + s, c, 0.96, 1.02, T.TILE, 0, 0, a, n); this.quad(x + a, y, z - b, x - a, y, z - b, x - r, Y, z - s, x + r, Y, z - s, c, 0.96, 1.02, T.TILE, 0, 0, a, n);
    this.quad(x + a, y, z + b, x + a, y, z - b, x + r, Y, z - s, x + r, Y, z + s, c, 0.96, 1.02, T.TILE, 0, 0, b, n); this.quad(x - a, y, z - b, x - a, y, z + b, x - r, Y, z + s, x - r, Y, z - s, c, 0.96, 1.02, T.TILE, 0, 0, b, n);
  }
  cyl(x, y, z, r0, r1, h, c, seg = 6, top = c) {
    c = col(c); top = col(top); for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); this.quad(x + cb * r0, y, z + sb * r0, x + ca * r0, y, z + sa * r0, x + ca * r1, y + h, z + sa * r1, x + cb * r1, y + h, z + sb * r1, c, 0.88, 1); if (r1 > 0.02) this.tri(x + cb * r1, y + h, z + sb * r1, x + ca * r1, y + h, z + sa * r1, x, y + h, z, top); }
  }
  /** Volume facetado de 20 faces. */
  blob(x, y, z, rx, ry, rz, lo, hi, j = 0) {
    lo = col(lo); hi = col(hi); const { V, F } = ICO, c = [0, 0, 0], J = WOB; for (let i = 0; i < 12; i++) J[i] = j ? 1 + j * Math.sin(i * 12.9 + x * 3.1 + z * 1.7) : 1;
    for (const [i, k, m] of F) { const A = V[i], B = V[k], D = V[m], a = J[i], b = J[k], d = J[m], t = (A[1] + B[1] + D[1]) / 6 + 0.5; c[0] = lo[0] + (hi[0] - lo[0]) * t; c[1] = lo[1] + (hi[1] - lo[1]) * t; c[2] = lo[2] + (hi[2] - lo[2]) * t; this.tri(x + A[0] * rx * a, y + A[1] * ry * a, z + A[2] * rz * a, x + B[0] * rx * b, y + B[1] * ry * b, z + B[2] * rz * b, x + D[0] * rx * d, y + D[1] * ry * d, z + D[2] * rz * d, c); }
  }
  /** Retângulo de chão em coordenadas da malha de ruas, subdividido para acompanhar a curva. */
  ground(x0, z0, x1, z1, y, c, t = 0, step = 12) {
    c = col(c); const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step)), b = this.n, need = b + (nx + 1) * (nz + 1); while (need > this.cap) this.alloc(this.cap * 2); const { P, N, C, U, I } = this, r = c[0] * 255, g = c[1] * 255, l = c[2] * 255; let i = b, q = this.ni;
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= nx; j++, i++) { const x = x0 + (x1 - x0) * j / nx, z = z0 + (z1 - z0) * k / nz, w = warp(x, z), a = i * 3, e = i * 4; P[a] = w[0]; P[a + 1] = y; P[a + 2] = w[1]; N[e] = N[e + 2] = 0; N[e + 1] = 127; C[e] = r; C[e + 1] = g; C[e + 2] = l; C[e + 3] = t; U[i * 2] = x; U[i * 2 + 1] = z; }
    this.n = i; for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) { const a = b + k * (nx + 1) + j, d = a + nx + 1; I[q++] = a; I[q++] = d; I[q++] = d + 1; I[q++] = a; I[q++] = d + 1; I[q++] = a + 1; } this.ni = q;
  }
  /** Polígono convexo no chão, em coordenadas do mundo. */
  poly(pts, y, c, t = 0) { c = col(c); const b = this.n, p = [this.ox, this.oy, this.oz, this.c, this.s]; this.place(0, 0, 0, 0); for (const [x, z] of pts) this.v(x, y, z, 0, 1, 0, c, 1, t, x, z); let a = 0; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; a += pts[i][0] * q[1] - q[0] * pts[i][1]; } for (let i = 1; i < pts.length - 1; i++) { this.I.set(a > 0 ? [b, b + i + 1, b + i] : [b, b + i, b + i + 1], this.ni); this.ni += 3; } [this.ox, this.oy, this.oz, this.c, this.s] = p; }
  /** Faixa entre dois contornos de mesmo número de pontos. */
  band(A, B, y, c, t = 0) { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; this.poly([A[i], A[j], B[j], B[i]], y, c, t); } }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2)); g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1)); return g;
  }
}

const FRAG = `
varying vec4 vC; varying vec2 vU; varying vec3 vW; varying vec3 vNw;
uniform sampler2D uShade; uniform sampler2D uSigns; uniform sampler2D uSun; uniform float uSpan; uniform float uNear; uniform float uTime; uniform float uFade; uniform float uGlow; uniform float uRain; uniform vec2 uCast; uniform bool uUltra;
uniform float uMsaa;
/** Sem suavização de tela (qualidade baixa ao abrir), a cobertura parcial vira pontilhado. */
float cityCut(){ return uMsaa > .5 ? .04 : fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); }
float citySun = 1.; float citySoft = 1.; vec3 cityGlow = vec3(0.); varying float vLife;
float h21(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*1.7); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float bx(float p, float a, float b, float w){ return smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p)); }
/** Vidro: céu e nuvem que correm com a câmera. */
vec3 citySky(float k){ vec3 V = normalize(cameraPosition-vW), R = reflect(-V, vNw); R.y = abs(R.y)+.12; vec2 q = R.xz/R.y; float f = .16+.84*pow(1.-clamp(abs(dot(V,vNw)),0.,1.), 3.), cl = smoothstep(.5,.78,vn(q*2.3+vW.y*.05)); vec3 s = mix(mix(vec3(.62,.70,.70), vec3(.10,.30,.55), smoothstep(.1,.9,R.y)), vec3(.92,.90,.84), cl*.8); if (uUltra) {
    s = mix(s, vec3(.34,.41,.45), uRain*.85);
    s = mix(s, vec3(.035,.062,.11), uGlow*.97);
  }
  return s*f*k; }
/** Sombra do sol no anel de perto: altura do que faz sombra, guardada no ponto do chão onde o raio chega. */
float citySunAt(vec3 p){ p.y = max(p.y, 0.); vec2 q = p.xz+uCast*p.y, uv = vec2(q.x/192.+.5, .5-q.y/224.), e = vec2(.085/192., .085/224.); float s = 0.;
  for (int i=0;i<5;i++){ vec2 o = i==0?vec2(0.):i==1?vec2(1.,.4):i==2?vec2(-.4,1.):i==3?vec2(-1.,-.4):vec2(.4,-1.); float h = texture2D(uSun, uv+o*e).r; s += smoothstep(p.y+.12, p.y+.30, h*h*36.); } return s*.2; }
vec3 citySurface(){
  vec3 c = vC.rgb*vC.rgb; float t = floor(vC.a*255.+.5); vec2 w = min(fwidth(vU), vec2(.5)), p = fract(vU), id = floor(vU);
  bool near = uNear > .004; vec2 g = vNw.y > .6 ? vW.xz : vec2(vW.x+vW.z, vW.y); float px = near ? max(fwidth(g.x), fwidth(g.y)) : 1., fine = uNear*(1.-smoothstep(.05,.16,px));
  if (t == 0. || (t == 35. && !uUltra)) { if (near) { c *= 1.+((vn(g*.7)-.5)*.10+(vn(g*5.)-.5)*.08*fine)*uNear; if (vNw.y > .9 && vW.y > 2.2) { float m = vn(vW.xz*.38+7.), j = abs(fract(vW.x*.55)-.5)/max(px*.55,.004); c *= mix(1., (1.-.16*smoothstep(.56,.72,m))*(1.-.10*(1.-smoothstep(1.,2.2,j)))*(.96+.08*h21(floor(vW.xz*11.))), uNear); } } }
  else if (t == 1. || t == 8.) {
    float r = h21(id+vec2(3.,9.)), fr, gl; vec3 k = mix(vec3(.035,.075,.10), vec3(.16,.27,.32), p.y)*(.7+.7*r);
    if (r > .82) k = mix(k, vec3(.52,.46,.36), .75); if (near) c *= 1.+(vn(g*.7)-.5)*.12*uNear;
    if (t == 1.) { fr = bx(p.x,.2,.8,w.x)*bx(p.y,.26,.82,w.y); gl = bx(p.x,.26,.74,w.x)*bx(p.y,.33,.77,w.y); c = mix(c, min(c*1.35+.05, vec3(.86)), fr); c = mix(c, k, gl); c *= 1.-.1*bx(p.y,.0,.05,w.y); }
    else { gl = bx(p.x,.1,.9,w.x)*bx(p.y,.34,.9,w.y); float sl = bx(p.y,-.1,.3,w.y)*bx(p.x,.06,.94,w.x); c = mix(c, k*.85, gl); c = mix(c, min(c*1.22+.03, vec3(.9)), sl); c *= 1.-.28*bx(p.y,.86,1.02,w.y); }
    if (near) cityGlow += citySky(.5)*gl*uNear;
    if (uGlow > .003) cityGlow += (h21(id+vec2(1.,5.)) > .45 ? vec3(1.,.72,.34)*(.42+.5*r) : vec3(.05,.07,.12))*gl*uGlow;      // noite: janela acesa em parte das casas (sky.js)
  } else if (t == 2.) {
    float r = h21(id+7.), m = bx(p.x,.05,.95,w.x)*bx(p.y,.1,.95,w.y); vec3 k = mix(c*.55, c*1.25+vec3(.03,.05,.06), clamp(vW.y/62.,0.,1.))*(.82+.34*r); k += vec3(.16,.13,.08)*smoothstep(.55,1.,vn(vec2(vU.x*.22+vW.y*.05, vU.y*.09))); c = mix(c*.42+.05, k, m); if (near) cityGlow += citySky(.30)*m*uNear*(.6+.8*r); if (uGlow > .003) cityGlow += (h21(floor(vU*vec2(.5,1.))+3.) > .55 ? vec3(.95,.8,.5)*.5 : vec3(.04,.06,.1))*m*uGlow;
  } else if (t == 3.) { float a = texture2D(uSigns, vU).r; vec3 k = dot(c, vec3(.3,.59,.11)) > .34 ? vec3(.05,.07,.10) : vec3(.92,.90,.84); c = mix(c, k, a); }
  else if (t == 5.) { float q = bx(p.y,.0,.28,w.y); vec3 k = c*(1.06-.24*q*(1.-w.y)); k *= .92+.16*h21(vec2(floor(vU.x*.7),id.y));
    if (near) { vec2 tg = normalize(vec2(vNw.z,-vNw.x)+1e-4); float u = dot(vW.xz,tg)*4.3, fu = 1.-smoothstep(.28,.62,fwidth(u)), h = h21(vec2(floor(u),id.y+floor(vNw.x*9.)*31.)), ro = .5+.5*cos(fract(u)*6.2832); vec3 n = c*(.70+.40*ro)*(.88+.24*h)*(1.-.30*smoothstep(.72,1.,p.y))*(.94+.12*vn(vW.xz*.6)); n = mix(n, n*vec3(.66,.72,.6), smoothstep(.62,.8,vn(vW.xz*.9+3.))*.55); k = mix(k, n*1.05, fu*uNear); } c = k; }
  else if (t == 6.) { vec2 b = vec2(vU.x*4.+floor(vU.y*9.)*.5, vU.y*9.), bw = min(fwidth(vec2(vU.x*4., vU.y*9.)), vec2(.5)), q = fract(b); float m = bx(q.y,.1,.95,bw.y); if (near) m *= mix(1., bx(q.x,.03,.97,bw.x), 1.-bw.x); c = mix(c*1.45, c*(.8+.4*h21(floor(b))), mix(1., m, 1.-bw.y)); float gl = bx(p.x,.28,.72,w.x)*bx(p.y,.34,.76,w.y); c = mix(c, vec3(.05,.08,.1), gl); }
  else if (t == 7.) { float r = h21(id+5.), m = bx(p.x,.08,.92,w.x)*bx(p.y,.0,.74,w.y); vec3 k = r < .4 ? vec3(.33,.36,.38)*(.8+.3*step(.5,fract(p.y*9.))) : mix(vec3(.05,.08,.09), vec3(.42,.36,.24), p.y*.9); c = mix(c, k, m); cityGlow += vec3(1.,.78,.46)*m*uGlow*.3*step(.35,r); }
  else if (t == 9.) { c *= .86+.2*vn(vW.xz*.045)+.12*vn(vW.xz*.21)+.05*h21(floor(vW.xz*1.5)); if (near) { float gr = smoothstep(.0,.05,c.g-c.r), a = vn(vW.xz*1.9), b = vn(vW.xz*7.), l = vn(vec2(vW.x*19.+vW.z*6., vW.z*6.-vW.x*2.)); vec3 k = mix(c*(.94+.12*a)*(.92+.14*b*fine+.02), c*(.86+.26*a)*(1.+(l-.5)*.55*fine)*(1.+(b-.5)*.24*fine), gr); { vec2 pc = floor(vW.xz*5.3), pf = fract(vW.xz*5.3)-.5-(vec2(h21(pc+2.),h21(pc+5.))-.5)*.6; float ps = (1.-gr)*step(.80,h21(pc))*(1.-smoothstep(.10,.16,length(pf*vec2(1.,1.5)))); k *= 1.-.20*ps*fine; } k = mix(k, k*vec3(1.22,1.06,.66), gr*smoothstep(.60,.84,vn(vW.xz*.27+19.))*.5); c = mix(c, k, uNear); } }
  else if (t == 10.) { vec2 b = vec2(vU.x*1.3+floor(vU.y*1.7)*.5, vU.y*1.7), q = fract(b), bw = min(fwidth(vU*1.6), vec2(.5)); float m = bx(q.x,.07,.93,bw.x)*bx(q.y,.07,.93,bw.y); c *= mix(.72, .9+.24*h21(floor(b)), mix(m, .8, max(bw.x,bw.y)*2.)); c *= .9+.16*vn(vW.xz*.08); if (near) { float d = smoothstep(.5,.1,abs(q.x-.42))*smoothstep(.55,.1,abs(q.y-.6)); c *= 1.+(d*.16-.05+(vn(g*9.)-.5)*.14)*m*fine; c = mix(c, vec3(.16,.19,.07), (1.-m)*smoothstep(.5,.75,vn(vW.xz*.5))*.65*fine); } }
  else if (t == 11.) { float q = fract(vU.x*.55), bw = min(fwidth(vU.x*.55), .5); vec3 k = c*(.8+.5*vn(vU*vec2(.55,1.3))); c = mix(vec3(.25,.14,.07), k, mix(bx(q,.2,.86,bw), .66, bw*2.)); }
  else if (t == 12.) { if (near) { vec2 b = floor(vW.xz/6.7), f = fract(vW.xz/6.7), s = vec2(h21(b),h21(b+9.)); float pt = step(.80,h21(b+3.))*step(s.x*.5,f.x)*step(f.x,s.x*.5+.32)*step(s.y*.5,f.y)*step(f.y,s.y*.5+.24), cr = (1.-smoothstep(.0,.010+px*.10,abs(vn(vW.xz*1.3+vn(vW.xz*5.)*.22)-.5)))*smoothstep(.60,.72,vn(vW.xz*.13+5.)); vec3 k = c*(.90+.20*vn(vW.xz*.4))*(1.+(h21(floor(vW.xz*17.))-.5)*.17*fine); k *= 1.-.16*pt; k *= 1.-.26*cr*fine; c = mix(c, k, uNear); } }
  else if (t >= 13. && t <= 15.) { if (near) { vec3 k = c; if (t == 13.) { vec2 b = vU/1.05, q = fract(b), bw = max(fwidth(b), vec2(.004)); float m = bx(q.x,.02,.98,bw.x)*bx(q.y,.02,.98,bw.y); k = c*(.93+.13*h21(floor(b)))*mix(.70,1.,m)*(1.+(vn(g*6.)-.5)*.13*fine); k *= 1.-.14*smoothstep(.6,.78,vn(vW.xz*.7+2.)); }
      else { vec2 st = floor(vW.xz*6.5+vec2(vn(vW.xz*2.)*.8,0.)); float pat = t == 14. ? smoothstep(-.10,.10,sin((vU.x+vU.y)*3.0+1.1*sin((vU.x-vU.y)*2.4))) : step(abs(fract(vU.x*.8)-.5)+abs(fract(vU.y*.8)-.5), .33); vec3 a = mix(vec3(.60,.57,.49), t == 14. ? vec3(.085,.085,.09) : vec3(.36,.16,.12), pat*.92); float h = h21(st); k = a*(.82+.34*h); vec2 q = fract(vW.xz*6.5+vec2(vn(vW.xz*2.)*.8,0.)); k *= mix(1., .72+.28*bx(q.x,.1,.95,.08)*bx(q.y,.1,.95,.08), fine); k = mix(c*.9, k, 1.-smoothstep(.10,.30,px)); } c = mix(c, k, uNear); } }
  #ifdef CLOSE
  else if (t == 18.) { float r = h21(id+vec2(3.,9.)); vec3 k = mix(vec3(.02,.045,.06), vec3(.10,.17,.20), p.y); float cu = step(.45,r)*(1.-bx(p.x,.24,.76,w.x+.01)); k = mix(k, vec3(.55,.50,.42)*(.8+.2*sin(p.x*70.)), cu*.85); if (r > .86) k = mix(k, vec3(.50,.44,.34), .8*step(p.y,.92)); c = k; cityGlow += citySky(.70)*(1.-.6*cu); cityGlow += (r > .4 ? vec3(1.,.72,.34)*.7 : vec3(.04,.06,.1))*uGlow; }
  else if (t == 19.) { float q = fract(vU.x); c = mix(c, vec3(.86,.82,.72), smoothstep(.5-w.x,.5+w.x,q)*(1.-smoothstep(1.-w.x,1.,q))); }
  else if (t == 22.) { float b = step(.5, fract(uTime*.7+vU.x)); cityGlow += c*(.25+1.6*b); }
  else if (t == 23.) { float q = fract(vU.y); c *= mix(.80, .62+.5*smoothstep(.0,.55,q)*(1.-smoothstep(.82,1.,q)), 1.-w.y*2.); }
  else if (t == 24.) { float q = .5-abs(fract(vU.x)-.5), k = max(w.x,.02); citySoft = mix(1.-smoothstep(.13-k*.6,.13+k*.6,q), .30, smoothstep(.30,.48,k)); if (citySoft < cityCut()) discard; }
  else if (t == 25.) { c *= .82+.36*vn(vW.xz*3.1+vW.y*2.3); c *= 1.+(h21(floor((vW.xz+vW.y)*8.))-.5)*.20*fine; }
  else if (t == 26.) { float q = fract(vU.x*3.2), k = min(fwidth(vU.x*3.2),.5); c *= mix(.74+.40*(.5+.5*cos(q*6.2832)), .94, k*2.); c = mix(c, vec3(.33,.15,.07), smoothstep(.60,.82,vn(vW.xz*.8))*.6); }
  else if (t == 27.) { float a = vn(vW.xz*1.6+uTime*.35), b = vn(vW.xz*3.7-uTime*.5); c *= .82+.4*a; cityGlow += vec3(.42,.46,.44)*smoothstep(.68,.86,a*.55+b*.5)+citySky(.35); }
  else if (t == 28.) { vec2 f = p; float h = h21(id+11.), h2 = h21(id+4.); vec3 k = h < .2 ? vec3(.62,.12,.08) : h < .38 ? vec3(.75,.50,.10) : h < .55 ? vec3(.12,.34,.14) : h < .7 ? vec3(.12,.25,.50) : h < .85 ? vec3(.78,.74,.64) : vec3(.62,.30,.10); float m = bx(f.x,.10,.90,w.x)*bx(f.y,.06,.55+.4*h2,w.y); c = mix(c*.35, k, m); }
  else if (t == 29.) { vec2 b = vU*2.6, q = fract(b), bw = min(fwidth(b), vec2(.5)); float m = bx(q.x,.05,.95,bw.x)*bx(q.y,.05,.95,bw.y); c *= mix(.72, .94+.12*h21(floor(b)), mix(m, .85, max(bw.x,bw.y)*2.)); }
  else if (t == 30.) { vec2 b = vec2(vU.x+vU.y, vU.x-vU.y), q = abs(fract(b)-.5); float k = max(max(fwidth(b.x),fwidth(b.y)),.02), e = .5-max(q.x,q.y); citySoft = mix(1.-smoothstep(.06-k*.6,.06+k*.6,e), .24, smoothstep(.30,.55,k)); if (citySoft < cityCut()) discard; }
  else if (t == 32.) { vec3 V = normalize(cameraPosition-vW); float a = smoothstep(.10,.95,abs(dot(V,normalize(vNw)))); citySoft = a*.42*vLife; }
  else if (t == 31.) { c *= .78+.30*(.5+.5*sin(vU.x*38.)); }
  #endif
  #ifdef MOVE
  else if (t == 20.) c = vTint*(.55+.6*c.r);
  else if (t == 33.) { float h = fract(vSkin*3.71); c *= h < .3 ? vec3(.10,.14,.22) : h < .5 ? vec3(.20,.17,.13) : h < .7 ? vec3(.05,.06,.07) : h < .85 ? vec3(.30,.26,.19) : vec3(.12,.20,.30); }
  else if (t == 21.) c = mix(vec3(.12,.06,.035), vec3(.62,.36,.22), fract(vSkin));
  #endif
  #ifdef MOVE
  if (t == 0. && uGlow > .003) { if (c.r > .8 && c.g > .7 && c.b > .4 && c.b < .62) cityGlow += vec3(1.,.93,.7)*uGlow*1.5; else if (c.r > .4 && c.g < .07) cityGlow += vec3(1.,.1,.05)*uGlow*.9; }      // noite: farol e lanterna, pelas duas cores de city-move.js
  #endif
  if (t == 34.) cityGlow += vec3(1.,.74,.35)*2.*uGlow;
  if (t != 4. && t != 20. && t != 33.) c = mix(c, vec3(dot(c, vec3(.3,.59,.11))), .14);
  float in1 = near ? uNear*smoothstep(0.,5.,min(96.-abs(vW.x), 112.-abs(vW.z))) : 0.;
  if (vNw.y > .9 && vW.y < .5) { float s = texture2D(uShade, vec2(vW.x/uSpan+.5, .5-vW.z/uSpan)).r; c *= mix(vec3(1.), vec3(.60,.61,.70), s*(1.-in1)*(1.-.65*max(uGlow,uRain))); }
  if (in1 > .01) { citySun = 1.-citySunAt(vW)*in1*(1.-.58*max(uGlow,uRain)); if (vNw.y < .5) c *= mix(1., mix(.76,1.,smoothstep(-.1,1.1,vW.y)), in1); }
  #ifndef MOVE
  if (uUltra) {
    // Materiais do bairro em coordenadas da maquete, sem outra cena para os reflexos.
    bool roof = t==5. || t==26.;
    bool paving = t>=12. && t<=15.;
    if (t==35.) {
      // Dois planos de serra. Os veios de mata atravessam a emenda das encostas.
      vec2 h = vW.xz*.047;
      float grove = vn(h*1.74+vn(h*.51));
      float crown = vn(h*11.2+grove);
      float canopy = smoothstep(.19,.79,grove*.67+crown*.33);
      float back = smoothstep(248.,321.,length(vW.xz));
      float veil = max(.12+.42*back,.53*uRain);
      c *= mix(vec3(.83,.92,.79),vec3(.23,.45,.55),canopy);
      c *= (.85+.21*crown)*(.91+.10*vn(h*23.));
      c = mix(c, vec3(.235,.33,.38),veil);
      // Na crista, os pequenos vales recortam o céu sem aumentar a malha do bairro.
      if (vU.y > .92+.05*grove+.03*crown) discard;
    } else if (t==25.) {
      float tuft = vn(vW.xz*5.7 + vW.y*2.6);
      c *= mix(vec3(.52,.68,.78),vec3(1.31,1.22,1.04),tuft);
    } else if (roof || paving) {
      float stain = vn(vW.xz*.32+4.);
      float grit = vn(vW.xz*2.7+stain);
      float film = uRain * smoothstep(.18,.78,.7*stain+.3*grit);
      vec3 V = inverseTransformDirection(vViewPosition,viewMatrix);
      vec3 N = normalize(vNw);
      vec3 H = normalize(V+normalize(vec3(-uCast.x,1.,-uCast.y)));
      float glint = pow(max(0.,dot(N,H)),roof ? 22. : 54.);
      float grazing = 1.-clamp(abs(dot(V,N)),0.,1.);
      c *= 1. + .17*(stain-.5) + .12*(grit-.5)*uNear;
      if (roof) {
        c *= vec3(.97,.90,.85);
        cityGlow += vec3(.11,.095,.074)*glint*citySun*(1.-uGlow)*(.47+grit+film);
      } else {
        c *= mix(vec3(.94,.97,1.),vec3(.46,.51,.57),uRain);
        c *= 1.-.22*film;
        vec3 reflected = mix(vec3(.36,.48,.58),vec3(.083,.12,.22),uGlow);
        cityGlow += film*(.06+.63*grazing*grazing)*reflected;
        cityGlow += vec3(.26,.22,.17)*glint*citySun*film*(1.-uGlow);
      }
    } else if (t==1. || t==8. || t==6.) {
      float dust = vn(g*vec2(.91,.24)+3.);
      float runoff = smoothstep(.48,.92,vn(vec2(g.x*4.2,g.y*.53)))*uNear;
      c *= (1.-.18*runoff*uRain)*(1.-.30*(1.-smoothstep(0.,3.1,vW.y))*dust);
    }
  }
  #endif
  return c;
}`;

const VERT = `
attribute vec4 aCol; attribute vec2 aUv; varying vec4 vC; varying vec2 vU; varying vec3 vW; varying vec3 vNw; uniform float uTime; uniform float uAir; uniform highp ivec2 uCells; uniform vec3 uFocus;
bool cityOn(vec2 c){ ivec2 g = ivec2(floor((c-vec2(${NEAR.x}.,${NEAR.z}.))/${NEAR.s}.)); int k = g.y*${NEAR.nx}+g.x; return k < 21 ? ((uCells.x>>k)&1)==1 : ((uCells.y>>(k-21))&1)==1; }
#ifdef MOVE
attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; attribute vec4 iE; varying vec3 vTint; varying float vSkin; ${WARP}
#endif
varying float vLife;
`;
// iA: origem e direção; iB: percurso, velocidade, fase, espécie (-1 carreata sem troca de modelo, 0 rodando, 1 andando, 2 fumaça, 3 parado); iE: trecho visível, altura, onde dobra, para que lado.
// Perto da câmera (uFocus: centro e raio), o veículo simples encolhe até sumir e o detalhado (CLOSE) aparece no mesmo lugar. Gente: iE.x = 1 é quem já virou ator.
const MOVE = `
float mL = iB.x, mq = 0., mS = 1., mY = iE.y; vec2 mD = iA.zw, mB = iA.xy;
if (iB.w < .5) {
  mq = mod(iB.z + uTime*iB.y, mL); mS = smoothstep(0., 5., mq)*smoothstep(0., 5., iE.x-mq); vec2 d2 = vec2(-iA.w, iA.z)*iE.w; float l = iE.z, k = mq-l;
  if (k < -4.) mB += iA.zw*mq; else if (k > 4.) { mB += iA.zw*l + d2*k; mD = d2; } else { float u = (k+4.)/8.; vec2 C = iA.xy+iA.zw*l; mB = mix(mix(C-iA.zw*4., C, u), mix(C, C+d2*4., u), u); mD = normalize(mix(iA.zw, d2, u)); }
} else if (iB.w < 1.5) { float m = mod(iB.z + uTime*iB.y, 2.*mL); mq = mL-abs(m-mL); if (m > mL) mD = -mD; mB += iA.zw*mq; mY += abs(sin(m*2.6))*.07; mS = 1.-iE.x; }
else if (iB.w < 2.5) { mq = fract(iB.z + uTime*iB.y); mY += mq*mL; mS = .35+1.5*mq;
#ifdef CLOSE
  vLife = smoothstep(0.,.12,mq)*(1.-smoothstep(.35,1.,mq));
#else
  mS *= (1.-smoothstep(.6, 1., mq))*step(uFocus.z, .5);
#endif
  mB += vec2(.35,-.2)*mq*mL*.6; }
else mS = 1.-iE.x;
vec2 mW = iB.w < 2.5 ? cityWarp(mB) : mB; if (iB.w < 1.5) mD = normalize(cityWarp(mB+mD)-mW);
if (iB.w >= 0. && iB.w < .5) { float inside = 1.-smoothstep(uFocus.z-3., uFocus.z, distance(mW, uFocus.xy));
#ifdef CLOSE
  mS *= step(.5, inside);
#else
  mS *= 1.-step(.5, inside);
#endif
}
`;
/** Roda gira: o vértice guarda em aUv o eixo (x, altura) e vem marcado com o tipo 40. Braço e perna do pedestre de meia distância balançam: tipo 41 a 43, aUv = (lado, altura da junta). */
const SPIN = `vec3 mR = position; if (mTy > 40.5 && mTy < 43.5) { float a = iB.w > 1.5 ? .06*sin(uTime*1.7+iB.z*9.) : .46*sin(mod(iB.z+uTime*iB.y, 2.*mL)*2.7); if (mTy > 41.5) a *= -.8; a *= aUv.x; float y = mR.y-aUv.y; mR.y = aUv.y+y*cos(a)+mR.x*sin(a); mR.x = mR.x*cos(a)-y*sin(a); mTy = mTy == 41. ? 33. : mTy == 42. ? 20. : 21.; } if (mTy == 40.) { float a = mq/max(.12, aUv.y); vec2 q = mR.xy-aUv; mR.xy = aUv+vec2(q.x*cos(a)+q.y*sin(a), q.y*cos(a)-q.x*sin(a)); mTy = 0.; }`;

/** Só o sol (a luz que faz sombra, sempre a primeira) obedece à sombra da cidade. */
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/(getDirectionalLightInfo\(\s*directionalLight,\s*directLight\s*\);)/, '$1\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= citySun;\n#endif');

/** Material da cidade. move: versão instanciada, com o percurso calculado na placa; close: peças de perto; fade: { value } de 0 a 1, entrada em pontilhado. */
export function cityMaterial(U, move, { close = false, fade = null, soft = false } = {}) {
  const m = new THREE.MeshLambertMaterial(), D = {}; if (move) D.MOVE = 1; if (close) D.CLOSE = 1; if (fade) D.FADE = 1; if (soft) { m.transparent = true; m.depthWrite = false; } else if (close) m.alphaToCoverage = true;   // grade e tela: cobertura parcial, sem serrilhado nem chuvisco
   m.defines = D; m.customProgramCacheKey = () => `city${move ? '-move' : ''}${close ? '-close' : ''}${fade ? '-fade' : ''}${soft ? '-soft' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uFade: fade || { value: 1 } });
    s.vertexShader = VERT + s.vertexShader
      .replace('#include <beginnormal_vertex>', `float mTy = floor(aCol.a*255.+.5); ${move ? `${MOVE} vec3 objectNormal = vec3(mD.x*normal.x - mD.y*normal.z, normal.y, mD.y*normal.x + mD.x*normal.z);` : 'vec3 objectNormal = normal.xyz;'}`)
      .replace('#include <begin_vertex>', (move ? `${SPIN} vec3 mP = mR*mS; vec3 transformed = vec3(mW.x + mD.x*mP.x - mD.y*mP.z, mP.y + mY, mW.y + mD.y*mP.x + mD.x*mP.z); vTint = iC; vSkin = iB.z*7.31;` : `vec3 transformed = position;
        if (mTy == 25. && uAir > .001) {
          float gust = sin(uTime*1.8 + dot(position.xz,vec2(.33,.19)));
          transformed.xz += vec2(.045,.022)*uAir*min(3.,max(0.,position.y-.55))*(gust+.28*sin(4.9*uTime+position.y));
        }
        if (mTy == 4.) transformed += (normal.xyz*sin(uTime*3.8 - aUv.x*3. + position.x*.7 + position.z*.4)*.3 - vec3(0.,.12,0.))*aUv.x;
        if (mTy >= ${SOFT}.) { mTy -= ${SOFT}.; if (cityOn(aUv)) transformed = vec3(0., -90., 0.); }`) + '\nvC = vec4(aCol.rgb, mTy/255.); vU = aUv; vW = transformed; vNw = objectNormal;');
    s.fragmentShader = (move ? 'varying vec3 vTint; varying float vSkin;\n' : '') + s.fragmentShader.replace('void main() {', `${FRAG}\nvoid main() {${fade ? '\nif (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) > uFade) discard;' : ''}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = citySurface(); totalEmissiveRadiance += cityGlow;' + (close ? ' diffuseColor.a = citySoft;' : '')).replace('#include <lights_fragment_begin>', LIGHTS);
  };
  m.side = THREE.DoubleSide; return m;
}

/** Sombra de quem anda: o mesmo modelo achatado no chão. A profundidade sai do plano, então o mesmo ponto não escurece duas vezes (técnica de actors-body.js). */
export function cityShadow(U, y = -0.055) {
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthFunc: THREE.LessDepth, defines: { MOVE: 1, CLOSE: 1 }, uniforms: { ...U, uPlane: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector4() } },
    vertexShader: `uniform vec2 uCast; ${VERT.replace('varying vec4 vC; varying vec2 vU; varying vec3 vW; varying vec3 vNw;', 'varying vec2 vG;')} void main(){ vLife = 1.; vTint = iC; vSkin = 0.; ${MOVE} vec3 q = position*mS; vec2 p = mW+vec2(mD.x*q.x-mD.y*q.z, mD.y*q.x+mD.x*q.z)+uCast*max(0., q.y); vG = p; gl_Position = projectionMatrix*viewMatrix*vec4(p.x, ${y.toFixed(3)}, p.y, 1.); if (mS < .05) gl_Position = vec4(3.,3.,3.,1.); }`,
    fragmentShader: `uniform vec4 uPlane, uView; uniform sampler2D uSun; varying vec2 vG; void main(){ vec2 n = (gl_FragCoord.xy-uView.xy)/uView.zw*2.-1.; gl_FragDepth = clamp(-(uPlane.x*n.x+uPlane.y*n.y+uPlane.w)/uPlane.z*.5+.5, 0., 1.); float h = texture2D(uSun, vec2(vG.x/192.+.5, .5-vG.y/224.)).r; gl_FragColor = vec4(.03,.055,.075, .44*(1.-smoothstep(.2,.5,h*h*36.))); }`,
  });
  const pl = new THREE.Vector4(), pm = new THREE.Matrix4(); m.userData.plane = (r, cam) => { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert().transpose(); pl.set(0, 1, 0, -y).applyMatrix4(pm); m.uniforms.uPlane.value.copy(pl); r.getCurrentViewport(m.uniforms.uView.value); m.uniformsNeedUpdate = true; }; return m;
}

/** Quem faz sombra no anel de perto, visto de cima e escorrido na direção do sol: cada ponto do chão guarda a maior altura que passa por ele. */
export function shadeCaster(uCast = { value: new THREE.Vector2(...SUN) }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fog: false, toneMapped: false,
    uniforms: { uCast },
    vertexShader: `uniform vec2 uCast; attribute vec4 aCol; varying float vH; void main(){ float t = floor(aCol.a*255.+.5); vH = min(position.y, 26.); vec2 p = position.xz+uCast*max(vH,0.); gl_Position = vec4(p.x/96., -p.y/112., 0., 1.); if ((normal.y > .9 && position.y < .3) || t == ${'${T.WIRE}'}. || position.y < -3.) gl_Position = vec4(3., 3., 3., 1.); }`.replace('${T.WIRE}', T.WIRE),
    fragmentShader: 'varying float vH; void main(){ gl_FragColor = vec4(sqrt(clamp(vH, 0., 36.)/36.)); }',
  });
}

/** Céu de verdade em volta: o horizonte tem exatamente a cor da névoa, então o chão some nele sem emenda. */
export function makeDome(hazeHex) {
  const hz = new THREE.Color(hazeHex).getHexString(), rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position*50., 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; void main(){ float y = normalize(vD).y; vec3 c = mix(vec3(${rgb('#' + hz)}), vec3(${rgb('#a3cbe0')}), smoothstep(.02,.26,y)); c = mix(c, vec3(${rgb('#6fa9d2')}), smoothstep(.22,.8,y)); gl_FragColor = vec4(c, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mat); m.frustumCulled = false; m.renderOrder = -100; m.name = 'city-sky'; return m;
}
