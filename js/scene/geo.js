// Construtor de geometria: junta tudo em poucas malhas facetadas com cor por vértice.
import * as THREE from './three.js';

const cache = new Map();
/** Cor em espaço linear, como [r,g,b]. Aceita '#hex' ou [r,g,b]. */
export function C(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) { const t = new THREE.Color(c); v = [t.r, t.g, t.b]; cache.set(c, v); }
  return v;
}
export const shade = (c, k) => { c = C(c); return [c[0] * k, c[1] * k, c[2] * k]; };
export const mix = (a, b, t) => { a = C(a); b = C(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const lum = (c) => { c = C(c); return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; };

/** Gerador pseudoaleatório determinístico (a maquete é sempre a mesma). */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Fonte de pixels 3x5 para letreiros e para as letras nas cadeiras.
const F = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '78b97', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '9ff99',
  N: '9db99', O: '75557', P: '75744', Q: '75571', R: '65655', S: '7861e', T: '72222', U: '55557', V: '55552', W: '99ff9', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716', '-': '00700', ' ': '00000',
};
/** Linhas de bits (5 linhas x 3 colunas) de uma letra. */
export function glyph(ch) {
  const k = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const g = F[k] || F['-'];
  const wide = /[89a-f]/.test(g); // letras largas usam 4 colunas
  return [...g].map((q) => { const n = parseInt(q, 16), r = [n & 4 ? 1 : 0, n & 2 ? 1 : 0, n & 1]; return wide ? [n & 8 ? 1 : 0, ...r] : r; });
}
export function textBits(str) {
  const rows = [[], [], [], [], []];
  [...str].forEach((ch, i) => glyph(ch).forEach((r, y) => { if (i) rows[y].push(0); rows[y].push(...r); }));
  return rows;
}

/** Dobro da área com sinal: positiva quando o polígono roda de +x para +z (rectPoly, roundRect e circlePoly rodam assim). */
const turn = (poly) => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
export function insetPoly(poly, d) {
  const n = poly.length, s = turn(poly) > 0 ? 1 : -1;
  return poly.map((p, i) => {
    const a = poly[(i + n - 1) % n], c = poly[(i + 1) % n];
    let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1 * s, e1[0] / l1 * s], n2 = [-e2[1] / l2 * s, e2[0] / l2 * s];
    const mx = n1[0] + n2[0], my = n1[1] + n2[1], k = 2 / Math.max(0.5, mx * mx + my * my);
    return [p[0] + mx * k * d, p[1] + my * k * d];
  });
}
export function rectPoly(x, z, w, d, c = 0) {
  const a = w / 2, b = d / 2;
  if (!c) return [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
  return [[x - a + c, z - b], [x + a - c, z - b], [x + a, z - b + c], [x + a, z + b - c], [x + a - c, z + b], [x - a + c, z + b], [x - a, z + b - c], [x - a, z - b + c]];
}
export function roundRect(x, z, w, d, r, seg = 5) {
  const out = [], a = w / 2 - r, b = d / 2 - r;
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => {
    for (let i = 0; i <= seg; i++) { const t = (q + i / seg) * Math.PI / 2; out.push([x + sx * a + Math.cos(t) * r, z + sz * b + Math.sin(t) * r]); }
  });
  return out;
}
export function circlePoly(x, z, r, seg = 24, rot = 0) {
  return Array.from({ length: seg }, (_, i) => { const t = rot + i / seg * Math.PI * 2; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
}

const v = new THREE.Vector3();
const GLASS_LO = '#2b6c8c', GLASS_HI = '#a8dcec';

export class Builder {
  constructor(seed = 7) {
    this.buckets = {}; this.m = new THREE.Matrix4(); this.stack = []; this.maxY = 0; this.rand = rng(seed);
  }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)));
    return this;
  }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry, fn) { this.push(x, y, z, ry); fn(this); return this.pop(); }
  bucket(name) { return this.buckets[name] || (this.buckets[name] = { p: [], c: [], uv: [], dir: [] }); }
  vert(bk, p, c) {
    v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    bk.p.push(v.x, v.y, v.z); bk.c.push(c[0], c[1], c[2]);
    if (v.y > this.maxY) this.maxY = v.y;
  }
  tri(a, b, c, col, mat = 'matte', cb, cc) {
    const bk = this.bucket(mat); col = C(col);
    this.vert(bk, a, col); this.vert(bk, b, cb ? C(cb) : col); this.vert(bk, c, cc ? C(cc) : col);
  }
  /** Quadrilátero a,b (base) c,d (topo). `top` dá degradê vertical. */
  quad(a, b, c, d, col, mat = 'matte', top) {
    col = C(col); const t = top ? C(top) : col;
    this.tri(a, b, c, col, mat, col, t); this.tri(a, c, d, col, mat, t, t);
  }
  /** Tela/rede com UV por comprimento. */
  net(a, b, c, d, col = '#ffffff', cell = 0.5) {
    const bk = this.bucket('net'); col = C(col);
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / cell, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / cell;
    [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]].forEach(([p, u, t]) => { this.vert(bk, p, col); bk.uv.push(u, t); });
  }
  flat(poly, y, col, mat = 'flat') {
    const tris = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const [i, j, k] of tris) this.tri([poly[i][0], y, poly[i][1]], [poly[k][0], y, poly[k][1]], [poly[j][0], y, poly[j][1]], col, mat);
  }
  ring(outer, inner, y, col, mat = 'flat') {
    const p = (q) => [q[0], y, q[1]], up = turn(outer) > 0;
    for (let k = 0; k < outer.length; k++) { let i = k, j = (k + 1) % outer.length; if (up) [i, j] = [j, i]; this.quad(p(outer[i]), p(outer[j]), p(inner[j]), p(inner[i]), col, mat); }
  }
  /** Mancha irregular no chão. */
  patch(x, z, r, y, col, sx = 1, seg = 9) {
    this.flat(Array.from({ length: seg }, (_, i) => { const t = i / seg * Math.PI * 2, k = r * (0.72 + this.rand() * 0.5); return [x + Math.cos(t) * k * sx, z + Math.sin(t) * k]; }), y, col);
  }
  /** Prisma de polígono com chanfro no topo. As faces saem viradas para fora, rode o polígono para que lado rodar: a sombra desloca o ponto pela normal (normalBias), e uma parede do avesso sombreia a si mesma. */
  prism(poly, y0, y1, col, o = {}) {
    const { bevel = 0, ao = 0.18, top = col, taper = 0, mat = 'matte', cap = true } = o;
    const n = poly.length, lo = shade(col, 1 - ao), c = C(col), yb = y1 - bevel;
    const up = taper ? insetPoly(poly, taper) : poly, cp = bevel ? insetPoly(up, bevel) : up, out = turn(poly) > 0;
    for (let k = 0; k < n; k++) {
      let i = k, j = (k + 1) % n; if (out) [i, j] = [j, i];
      this.quad([poly[i][0], y0, poly[i][1]], [poly[j][0], y0, poly[j][1]], [up[j][0], yb, up[j][1]], [up[i][0], yb, up[i][1]], lo, mat, c);
      if (bevel) this.quad([up[i][0], yb, up[i][1]], [up[j][0], yb, up[j][1]], [cp[j][0], y1, cp[j][1]], [cp[i][0], y1, cp[i][1]], mix(c, top, 0.5), mat);
    }
    if (cap) this.flat(cp, y1, top, mat);
  }
  /** Caixa com cantos e topo chanfrados; y é a base. */
  box(x, y, z, w, h, d, col, o = {}) {
    const m = Math.min(w, d), r = o.r ?? (m > 1.4 ? 0.16 : 0);
    this.prism(rectPoly(x, z, w, d, r), y, y + h, col, { bevel: r ? Math.min(r * 0.8, h / 3) : 0, ao: h > 1 ? 0.18 : 0.05, ...o });
  }
  cyl(x, y, z, r0, r1, h, col, o = {}) {
    const { seg = 10, mat = 'matte', top = col, ao = 0.15, cap = true } = o;
    const lo = shade(col, 1 - ao);
    for (let i = 0; i < seg; i++) {
      const b = i / seg * Math.PI * 2, a = (i + 1) / seg * Math.PI * 2;   // de b para a: faces para fora, tampa para cima
      const p = (t, r, yy) => [x + Math.cos(t) * r, yy, z + Math.sin(t) * r];
      if (r1 > 0.001) this.quad(p(a, r0, y), p(b, r0, y), p(b, r1, y + h), p(a, r1, y + h), lo, mat, col); else this.tri(p(a, r0, y), p(b, r0, y), [x, y + h, z], lo, mat, lo, col);
      if (cap && r1 > 0.001) this.tri(p(a, r1, y + h), p(b, r1, y + h), [x, y + h, z], top, mat);
    }
  }
  /** Tubo afilado entre dois pontos. */
  limb(a, b, r0, r1 = r0, col = '#fff', seg = 6, mat = 'matte') {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(); if (len < 1e-5) return;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(len));
    this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)));
    this.cyl(0, 0, 0, r0, r1, len, col, { seg, mat, ao: 0 }); this.pop();
  }
  /** Volume orgânico facetado, com degradê de baixo para cima. */
  blob(x, y, z, r, lo, hi, o = {}) {
    const { sx = 1, sy = 1, sz = 1, jit = 0.16, detail = 1, mat = 'matte' } = o;
    const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, off = new Map();
    lo = C(lo); hi = C(hi);
    const P = [], K = [];
    for (let i = 0; i < pos.count; i++) {
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], key = p.map((q) => q.toFixed(2)).join();
      if (!off.has(key)) off.set(key, 1 + (this.rand() - 0.5) * 2 * jit);
      const k = off.get(key); P.push([x + p[0] * r * sx * k, y + p[1] * r * sy * k, z + p[2] * r * sz * k]); K.push(mix(lo, hi, p[1] * 0.5 + 0.5));
    }
    for (let i = 0; i < P.length; i += 3) this.tri(P[i], P[i + 1], P[i + 2], K[i], mat, K[i + 1], K[i + 2]);
    g.dispose();
  }
  /** Água de telhado com fiadas: a,b no beiral; c,d na cumeeira. */
  slope(a, b, c, d, col, rows = 5) {
    const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = (i + 1) / rows;
      this.quad(L(a, d, t0), L(b, c, t0), L(b, c, t1), L(a, d, t1), shade(col, i % 2 ? 1.08 : 0.93), 'matte', shade(col, i % 2 ? 1.0 : 0.86));
    }
  }
  /** Telhado de duas águas, cumeeira em x. */
  gable(x, y, z, w, d, h, col, wall, o = 0.6) {
    const a = w / 2 + o, b = d / 2 + o, e = h * o / (d / 2), t = 0.28, y0 = y - e;
    for (const s of [1, -1]) {
      const l = x - a * s, r = x + a * s, f = z + b * s;   // esquerda e direita de quem olha esta água de fora
      this.slope([l, y0 + t, f], [r, y0 + t, f], [r, y + h + t, z], [l, y + h + t, z], col);
      this.quad([l, y0, f], [r, y0, f], [r, y0 + t, f], [l, y0 + t, f], '#f4ead9');
      this.quad([r, y0, f], [l, y0, f], [l, y + h, z], [r, y + h, z], '#8d7a66');
      this.tri([x + w / 2 * s, y, z + d / 2 * s], [x + w / 2 * s, y, z - d / 2 * s], [x + w / 2 * s, y + h, z], wall);
      for (const q of [1, -1]) { const e = [r, y0, z + b * q], g = [r, y + h, z], i = [r, y + h + t, z], j = [r, y0 + t, z + b * q]; if (q * s > 0) this.quad(e, g, i, j, '#f4ead9'); else this.quad(j, i, g, e, '#f4ead9'); }
    }
    this.box(x, y + h + t - 0.08, z, w + 2 * o, 0.18, 0.36, shade(col, 0.8));
  }
  /** Telhado de quatro águas. */
  hip(x, y, z, w, d, h, col, o = 0.7) {
    const a = w / 2 + o, b = d / 2 + o, t = 0.3, r = Math.max(0.01, a - b);
    this.box(x, y, z, 2 * a, t, 2 * b, '#f4ead9', { r: 0 });
    const Y = y + t, T = Y + h, A = a - 0.08, B = b - 0.08;
    this.slope([x - A, Y, z + B], [x + A, Y, z + B], [x + r, T, z], [x - r, T, z], col);
    this.slope([x + A, Y, z - B], [x - A, Y, z - B], [x - r, T, z], [x + r, T, z], col);
    this.slope([x + A, Y, z + B], [x + A, Y, z - B], [x + r, T, z], [x + r, T, z], col);
    this.slope([x - A, Y, z - B], [x - A, Y, z + B], [x - r, T, z], [x - r, T, z], col);
  }
  /** Laje plana com platibanda. */
  flatRoof(x, y, z, w, d, col, floor = '#cfc8bb', ph = 0.5) {
    const p = rectPoly(x, z, w, d, 0.16), q = insetPoly(p, 0.35);
    this.prism(p, y, y + ph, col, { cap: false, ao: 0 }); this.ring(p, q, y + ph, shade(col, 1.06), 'matte');
    for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; this.quad([q[i][0], y + 0.1, q[i][1]], [q[j][0], y + 0.1, q[j][1]], [q[j][0], y + ph, q[j][1]], [q[i][0], y + ph, q[i][1]], shade(col, 0.8)); }
    this.flat(q, y + 0.12, floor, 'matte');
  }
  /** Executa fn com z=0 no plano da fachada pedida (+z local para fora). */
  face(side, w, d, fn) {
    const T = { front: [0, d / 2, 0], back: [0, -d / 2, Math.PI], right: [w / 2, 0, Math.PI / 2], left: [-w / 2, 0, -Math.PI / 2] }[side];
    return this.at(T[0], 0, T[1], T[2], fn);
  }
  /** Janela ou pano de vidro no plano z=0. */
  win(x, y, w, h, o = {}) {
    const { frame = '#f7f3ea', cols = 1, rows = 1, lit = 0, t = 0.12, sill = false, lo = GLASS_LO, hi = GLASS_HI } = o;
    this.box(x, y, t / 2 - 0.02, w + 0.24, h + 0.24, t, frame, { r: 0, ao: 0 });
    const cw = w / cols, ch = h / rows, g = 0.1, z = t + 0.01;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x0 = x - w / 2 + i * cw + g / 2, x1 = x0 + cw - g, y0 = y + 0.12 + j * ch + g / 2, y1 = y0 + ch - g;
      const on = this.rand() < lit, k = 0.9 + this.rand() * 0.2;
      this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], on ? '#e9a04a' : shade(lo, k), on ? 'glow' : 'glass', on ? '#ffe2a0' : shade(hi, k));
    }
    if (sill) this.box(x, y - 0.1, 0.16, w + 0.5, 0.14, 0.42, '#e9e0d0', { r: 0 });
  }
  door(x, w, h, col = '#7a4a2b') { this.box(x, 0, 0.05, w + 0.3, h + 0.15, 0.14, '#f7f3ea', { r: 0 }); this.box(x, 0, 0.12, w, h, 0.12, col, { r: 0 }); this.box(x + w * 0.3, h * 0.45, 0.2, 0.1, 0.1, 0.1, '#f2c14e', { r: 0 }); }
  /** Toldo listrado no plano z=0. */
  awning(x, y, w, dep, c1, c2, drop = 0.9) {
    const n = Math.max(3, Math.round(w / 0.75)) | 1, s = w / n;
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + i * s, b = a + s, c = i % 2 ? c2 : c1;
      this.quad([a, y - drop, dep], [b, y - drop, dep], [b, y, 0.05], [a, y, 0.05], c);
      this.quad([a, y - drop - 0.32, dep], [b, y - drop - 0.32, dep], [b, y - drop, dep], [a, y - drop, dep], shade(c, 0.9));
    }
    for (const q of [-1, 1]) this.tri([x + q * w / 2, y - drop, dep], [x + q * w / 2, y - drop, 0.05], [x + q * w / 2, y, 0.05], shade(c1, 0.8));
  }
  /** Bits (linhas de 0/1) em relevo no plano z=0, centrado em x; y é a base. */
  bits(src, x, y, s, col, dep = 0.16, mat = 'matte') {
    const rows = src.map((r) => [...r].map(Number));
    const w = rows[0].length;
    rows.forEach((r, j) => { let i = 0; while (i < w) { if (!r[i]) { i++; continue; } let k = i; while (k < w && r[k]) k++; this.box(x + ((i + k) / 2 - w / 2) * s, y + (rows.length - 1 - j) * s, dep / 2, (k - i) * s, s, dep, col, { r: 0, ao: 0, mat }); i = k; } });
  }
  text(str, x, y, s, col, dep, mat) { this.bits(textBits(str), x, y, s, col, dep, mat); }
  flag(x, y, z, w, h, cols, ry = 0) {
    this.push(x, y, z, ry);
    const N = 6, bk = this.bucket('flag'), d = new THREE.Vector3();
    for (let i = 0; i < N; i++) for (let k = 0; k < cols.length; k++) {
      const a = i / N, b = (i + 1) / N, y0 = h - (k + 1) * h / cols.length, y1 = h - k * h / cols.length, c = C(cols[k]);
      [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]].forEach(([u, yy]) => { this.vert(bk, [u * w, yy, 0], c); d.set(0, 0, u).transformDirection(this.m).multiplyScalar(u * w * 0.2); bk.dir.push(d.x || 0, d.y || 0, d.z || 0); });
    }
    this.pop();
  }
  pole(x, y, z, h, w, fh, cols, ry = 0.3) { this.limb([x, y, z], [x, y + h, z], 0.1, 0.06, '#eef0f2'); this.cyl(x, y + h, z, 0.14, 0.05, 0.18, '#f2c14e', { seg: 6 }); this.flag(x + 0.08, y + h - fh - 0.1, z, w, fh, cols, ry); }

  /** merge: junta pisos e detalhes na malha principal (uma chamada de desenho a menos por grupo). Não serve para milhares de cadeiras, que assim projetariam sombra. */
  build(mats, { cast = true, merge = false } = {}) {
    const g = new THREE.Group();
    if (merge) for (const k of ['flat', 'deco']) { const s = this.buckets[k]; if (!s) continue; const m = this.bucket('matte'); for (const q of ['p', 'c']) for (const n of s[q]) m[q].push(n); delete this.buckets[k]; }
    for (const [name, bk] of Object.entries(this.buckets)) {
      if (!bk.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.p, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.c, 3));
      if (bk.uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
      if (bk.dir.length) geo.setAttribute('aDir', new THREE.Float32BufferAttribute(bk.dir, 3));
      if (name !== 'glow' && name !== 'net') geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mats[name]); m.name = name;
      m.castShadow = cast && (name === 'matte' || name === 'glass');
      m.receiveShadow = name === 'matte' || name === 'flat' || name === 'deco' || name === 'glass';
      if (name === 'net') m.renderOrder = 2;
      g.add(m);
    }
    g.userData.maxY = this.maxY; this.buckets = {}; if (this.lights?.length) g.userData.lights = this.lights;   // postes e refletores anotados por props.js, para a noite (sky-lamps.js)
    return g;
  }
}
export function disposeGroup(g) { g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); }); g.removeFromParent(); }

/** Materiais compartilhados por toda a cena. */
export function makeMaterials() {
  const time = { value: 0 };
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  const S = { vertexColors: true, side: THREE.DoubleSide };
  // Face vista por trás (o quad solto não tem lado certo): a luz já vira a normal, e aqui a sombra vira junto. Sem isso o normalBias empurra o ponto para dentro da parede, que sombreia a si mesma.
  const facing = (s) => { s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', 'if (dot(transformedNormal, mvPosition.xyz) > 0.0) transformedNormal = -transformedNormal;\n#include <shadowmap_vertex>'); };
  // De perto (near de 0 a 1, conforme a distância da câmera) a superfície ganha grão, mancha leve e escurece junto ao chão. Na visão geral nada muda.
  const near = { value: 0 }, VARY = 'varying vec3 vWp; varying float vWu;\n';
  const finish = (s, body) => {
    facing(s); s.uniforms.uNear = near;
    s.vertexShader = VARY + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 q = vec4(transformed, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
      q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
      #endif
      vWp = (modelMatrix * q).xyz; vWu = abs(normalize(mat3(modelMatrix) * n).y); }`);
    s.fragmentShader = VARY + `uniform float uNear;
      float gh(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*1.7); }
      float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nif (uNear > .001) { ${body} }`);
  };
  // Textura procedural some antes de ficar menor que um pixel: não cintila.
  const WALL = `vec2 g = vWu > .6 ? vWp.xz : vec2(vWp.x+vWp.z, vWp.y); float px = max(fwidth(g.x), fwidth(g.y));
    float k = 1. + (gn(g*.55)-.5)*.10 + (gn(g*3.1)-.5)*.07*(1.-smoothstep(.1,.3,px)) + (gn(g*17.)-.5)*.09*(1.-smoothstep(.015,.05,px));
    if (vWu > .9) { float v = smoothstep(.03, .13, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); k += v*((gn(vec2(g.x*7.+g.y*2., g.y*22.))-.5)*.5*(1.-smoothstep(.02,.08,px)) + (gn(g*.8+4.)-.5)*.14); }   // piso verde é grama
    if (vWu < .6) k *= mix(.74, 1., smoothstep(-.05, .55, vWp.y)); diffuseColor.rgb *= mix(1., k, uNear);`;
  const GRASS = `vec2 g = vWp.xz; float px = max(fwidth(g.x), fwidth(g.y)), a = gn(g*.38), b = gn(g*1.3+7.), f = 1.-smoothstep(.03,.11,px); mat2 R = mat2(.8,.6,-.6,.8);
    float s = gn((R*g)*vec2(16.,5.))*.5 + gn((g*R)*vec2(5.,18.)+3.)*.5; vec3 c = diffuseColor.rgb; c *= 1. + (a-.5)*.30 + (b-.5)*.20 + (s-.5)*.75*f; c = mix(c, c*vec3(1.28,1.08,.62), smoothstep(.62,.86,gn(g*.21+19.))*.55); diffuseColor.rgb = mix(diffuseColor.rgb, c, uNear);`;
  const patch = (m, key, body) => { m.onBeforeCompile = (s) => finish(s, body); m.customProgramCacheKey = () => key; return m; };
  const lit = (Type, o) => patch(new Type({ ...S, ...o }), 'maquete', WALL);
  /** Material do chão de grama do lote, com a textura `map`. */
  const lawn = (map) => patch(new THREE.MeshLambertMaterial({ map }), 'gramado', GRASS);
  const flag = new THREE.MeshLambertMaterial(S);
  flag.onBeforeCompile = (s) => {
    facing(s);
    s.uniforms.uTime = time;
    s.vertexShader = 'attribute vec3 aDir; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fl = length(aDir)*9.0; transformed += aDir * sin(uTime*4.6 - fl + position.x*0.7)*1.5; transformed.y -= length(aDir)*0.35;');
  };
  const M = {
    matte: lit(THREE.MeshLambertMaterial),
    flat: lit(THREE.MeshLambertMaterial),
    deco: lit(THREE.MeshLambertMaterial), // recebe sombra mas não projeta (cadeiras, detalhes miúdos)
    glass: (() => { const m = new THREE.MeshPhongMaterial({ ...S, shininess: 60, specular: 0x8a7a5a }); m.onBeforeCompile = facing; return m; })(),
    leaf: (() => { const m = new THREE.MeshLambertMaterial(S); m.onBeforeCompile = (s) => { facing(s); s.fragmentShader = s.fragmentShader.replace('faceDirection = gl_FrontFacing ? 1.0 : - 1.0', 'faceDirection = 1.0').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; m.customProgramCacheKey = () => 'folha'; return m; })(),   // folha e capim: a luz não muda quando a face vira
    glow: new THREE.MeshBasicMaterial({ ...S, toneMapped: false }),
    net: new THREE.MeshBasicMaterial({ ...S, map: tex, transparent: true, opacity: 0.75, depthWrite: false }),
    flag,
  };
  const sky = { banks: { value: 0 }, cloud: { value: 0 }, drift: { value: 0 }, night: { value: 0 }, glow: { value: 0 }, wet: { value: 0 } };   // hora e tempo (sky.js): noite de 0 a 1, janelas e postes acesos, chão molhado
  return { ...M, time, near, sky, lawn, dispose() { tex.dispose(); Object.values(M).forEach((m) => m.dispose()); } };
}
