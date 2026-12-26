// Esqueleto, tintas, adereços, placa e sombra dos atores, com ossos lidos de uma textura (uma linha por ator), sem arquivo de modelo.
// O corpo que se vê na tela está em actors-look-mesh.js e actors-look-mat.js. A malha simples daqui (bodyGeo) serve de conferência para tools/tiras.mjs.
// Medidas em "metros" de um adulto de 1,80; frente +z, esquerda do ator +x.
import * as THREE from './three.js';

export const BONES = 19, BW = BONES * 3, LW = 37; // colunas 28 a 36: pintura (LK, em actors-look-mat.js)
// 0 quadril, 1 cintura, 2 peito, 3 pescoço, 4 cabeça, 5/6/7 braço E, 8/9/10 braço D, 11/12/13 perna E, 14/15/16 perna D, 17/18 adereços
export const BIND = [[0, 0.95, 0], [0, 1.04, 0], [0, 1.2, 0], [0, 1.46, -0.01], [0, 1.53, 0.005], [0.195, 1.41, -0.005], [0.195, 1.135, -0.005], [0.195, 0.885, -0.005], [-0.195, 1.41, -0.005], [-0.195, 1.135, -0.005], [-0.195, 0.885, -0.005], [0.1, 0.9, 0], [0.1, 0.47, 0], [0.1, 0.085, 0], [-0.1, 0.9, 0], [-0.1, 0.47, 0], [-0.1, 0.085, 0], [0, 0, 0], [0, 0, 0]];
// Tintas por ator (colunas da textura de aparência)
export const SLOT = { shirt: 0, trim: 1, sleeve: 2, arm: 3, hand: 4, shorts: 5, thigh: 6, shin: 7, boot: 8, sole: 9, skin: 10, hair: 11, dark: 12, cap: 13, cuff: 14, stripe: 15, p1: 16, p2: 17, num: 18, board: 19, x1: 20, x2: 21, spon: 22, sponBg: 23, sponBack: 24, sponArm: 25, sponLeg: 26, sponKit: 27 };
// Partes opcionais, por bit: a malha tem todas e o shader recolhe as que o ator não usa.
export const HAIRS = ['bald', 'buzz', 'short', 'quiff', 'afro', 'long', 'mohawk', 'bun'];
export const V_CAP = 9, V_BEARD = 10, V_CREST = 11;
export const PROPS = { none: 0, flag: 1, surdo: 2, tamborim: 3, board: 4, card: 5, bucket: 6, cooler: 7, linesflag: 8,
  barbell: 9, dumbbell: 10, clipboard: 11, bottle: 12, crutches: 13, band: 14, rope: 15, phone: 16,
  mower: 20, 'line-marker': 21, hammer: 22, box: 23, sack: 24, broom: 25, bag: 26 };
/** Extras que convivem com o adereço da mão: bit na coluna x1 da aparência. */
export const EXTRAS = { whistle: 0, towel: 1, 'ice-pack': 2, 'ice-ankle': 3, vest: 4, helmet: 5, coat: 6 };
export const propSet = (id) => (id >= 20 ? 2 : id >= 9 ? 1 : 0);

class Geo {
  constructor() { this.p = []; this.b = []; this.s = []; this.i = []; this.c = []; this.u = []; }
  v(p, b0, b1 = b0, w = 0, slot = 0, shade = 1, variant = 0) { this.p.push(p[0], p[1], p[2]); this.b.push(b0, b1, w, variant); this.s.push(slot, shade); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** Tubo por anéis { y, x, z (raios), cx, cz, b: [osso, osso2, peso], slot, k }. O slot do anel vale para a faixa que começa nele. */
  tube(R, seg, o = {}) {
    const { phase = 0.5, variant = 0, capTop = true, capBot = true, facet } = o;
    const pt = (r, i) => { const t = (i + phase) / seg * Math.PI * 2; return [(r.cx || 0) + Math.sin(t) * r.x, r.y, (r.cz || 0) + Math.cos(t) * r.z]; };
    const vt = (r, i, slot) => this.v(pt(r, i), r.b[0], r.b[1] ?? r.b[0], r.b[2] || 0, slot, r.k ?? 1, variant);
    for (let k = 0; k < R.length - 1; k++) {
      const a = R[k], b = R[k + 1];
      if (facet) for (let i = 0; i < seg; i++) { const s = facet(i, k) ?? a.slot; this.quad(vt(a, i, s), vt(a, i + 1, s), vt(b, i + 1, s), vt(b, i, s)); }
      else { const q = []; for (const r of [a, b]) for (let i = 0; i < seg; i++) q.push(vt(r, i, a.slot)); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.quad(q[i], q[j], q[seg + j], q[seg + i]); } }
    }
    for (const [r, on, sl] of [[R[0], capBot, R[0].slot], [R.at(-1), capTop, R.at(-2).slot]]) if (on) { const q = []; for (let i = 0; i < seg; i++) q.push(vt(r, i, sl)); for (let i = 1; i < seg - 1; i++) this.tri(q[0], q[i], q[i + 1]); }
  }
  /** Caixa chanfrada simples presa a um osso. */
  box(x, y, z, w, h, d, bone, slot, o = {}) {
    const { shade = 1, variant = 0, taper = 1, rot } = o, a = w / 2, b = d / 2, q = [];
    for (const [yy, k] of [[-h / 2, 1], [h / 2, taper]]) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { let p = [sx * a * k, yy, sz * b * k]; if (rot) p = rot(p); q.push(this.v([x + p[0], y + p[1], z + p[2]], bone, bone, 0, slot, shade, variant)); }
    this.quad(q[0], q[1], q[2], q[3]); this.quad(q[4], q[5], q[6], q[7]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(q[i], q[j], q[j + 4], q[i + 4]); }
  }
  build(max, extra) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.b, 4)); g.setAttribute('aSlot', new THREE.Float32BufferAttribute(this.s, 2));
    if (this.c.length) g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); if (this.u.length) g.setAttribute('aDec', new THREE.Float32BufferAttribute(this.u, 4));
    g.setIndex(this.i); const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aActor', a); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return Object.assign(g, extra);
  }
}

const TORSO = [[0.862, 0.187, 0.136, 0, 0], [0.96, 0.162, 0.118, 0, 0.2], [1.05, 0.146, 0.106, 0.002, 0.9], [1.17, 0.163, 0.113, 0.004, 1.6], [1.29, 0.19, 0.124, 0.002, 2], [1.375, 0.196, 0.115, -0.004, 2], [1.432, 0.15, 0.088, -0.008, 2], [1.465, 0.078, 0.066, -0.006, 2]];
const torsoBone = (f) => (f <= 1 ? [0, 1, f] : [1, 2, f - 1]);
const HEAD = [[1.508, 0.042, 0.045, 0.034], [1.54, 0.066, 0.074, 0.02], [1.595, 0.083, 0.094, 0.008], [1.66, 0.0905, 0.103, 0.002], [1.72, 0.087, 0.101, -0.004], [1.768, 0.067, 0.08, -0.009], [1.797, 0.026, 0.032, -0.012]];
const headAt = (y) => { let k = 0; while (k < HEAD.length - 2 && HEAD[k + 1][0] < y) k++; const a = HEAD[k], b = HEAD[k + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a.map((q, i) => q + (b[i] - q) * t); };
/** Superfície das costas num ponto (x, y), acompanhando as facetas, para o número assentar. */
function backZ(x, y) {
  let k = 0; while (k < TORSO.length - 2 && TORSO[k + 1][0] < y) k++; const a = TORSO[k], b = TORSO[k + 1], t = (y - a[0]) / (b[0] - a[0]), r = a.map((q, i) => q + (b[i] - q) * t), ax = Math.abs(x);
  const P = [3.5, 2.5, 1.5].map((i) => { const u = i / 8 * Math.PI * 2; return [Math.abs(Math.sin(u)) * r[1], r[3] + Math.cos(u) * r[2]]; }); let j = ax > P[1][0] ? 1 : 0; if (ax <= P[0][0]) return { z: P[0][1], f: r[4] };
  const s = Math.min(1, (ax - P[j][0]) / (P[j + 1][0] - P[j][0])); return { z: P[j][1] + (P[j + 1][1] - P[j][1]) * s, f: r[4] };
}

export function bodyGeo(max) {
  const g = new Geo(), S = SLOT;
  // Tronco: camisa solta na barra, cintura, peito e ombros.
  g.tube(TORSO.map(([y, x, z, cz, f], i) => ({ y, x, z, cz, b: torsoBone(f), slot: S.shirt, k: [0.8, 0.88, 0.94, 1, 1.03, 1.03, 1.02, 1][i] })), 8);
  g.tube([{ y: 1.452, x: 0.092, z: 0.078, cz: -0.006, b: [2], slot: S.trim }, { y: 1.485, x: 0.066, z: 0.066, cz: -0.004, b: [2, 3, 0.5], slot: S.trim }], 8, { capTop: false, capBot: false }); // gola
  g.box(0.085, 1.335, 0.112, 0.042, 0.05, 0.02, 2, S.trim, { taper: 0.9, variant: V_CREST }); // escudo
  // Quadril e pernas do calção.
  g.tube([{ y: 0.8, x: 0.07, z: 0.07, b: [0], slot: S.shorts, k: 0.7 }, { y: 0.84, x: 0.135, z: 0.105, b: [0], slot: S.shorts, k: 0.8 }, { y: 0.93, x: 0.155, z: 0.112, b: [0], slot: S.shorts, k: 0.9 }, { y: 1.0, x: 0.14, z: 0.1, b: [0, 1, 0.3], slot: S.shorts, k: 0.9 }], 8);
  for (const q of [1, -1]) {
    const L = q > 0, th = L ? 11 : 14, sh = th + 1, ft = th + 2, x = 0.1 * q, ua = L ? 5 : 8, fa = ua + 1, ha = ua + 2, ax = 0.195 * q;
    g.tube([{ y: 0.575, x: 0.112, z: 0.116, cx: x + q * 0.012, b: [th], slot: S.shorts, k: 0.92 }, { y: 0.7, x: 0.107, z: 0.112, cx: x + q * 0.006, b: [th], slot: S.shorts, k: 0.98 }, { y: 0.83, x: 0.09, z: 0.108, cx: x - q * 0.006, b: [th, 0, 0.12], slot: S.shorts, k: 1 }, { y: 0.93, x: 0.058, z: 0.09, cx: x - q * 0.018, b: [th, 0, 0.6], slot: S.shorts, k: 0.92 }], 6, { phase: 0, capTop: false });
    g.tube([{ y: 0.435, x: 0.055, z: 0.058, cx: x, b: [sh], slot: S.thigh }, { y: 0.48, x: 0.062, z: 0.066, cx: x, cz: 0.006, b: [th, sh, 0.5], slot: S.thigh, k: 1.04 }, { y: 0.54, x: 0.07, z: 0.073, cx: x, cz: 0.004, b: [th, sh, 0.05], slot: S.thigh }, { y: 0.7, x: 0.078, z: 0.08, cx: x, b: [th], slot: S.thigh }], 7, { capTop: false, capBot: false });
    g.tube([{ y: 0.06, x: 0.04, z: 0.044, cx: x, cz: -0.004, b: [sh, ft, 0.7], slot: S.shin, k: 0.92 }, { y: 0.13, x: 0.042, z: 0.047, cx: x, cz: -0.004, b: [sh, ft, 0.1], slot: S.shin }, { y: 0.24, x: 0.058, z: 0.064, cx: x, cz: -0.01, b: [sh], slot: S.shin }, { y: 0.335, x: 0.067, z: 0.074, cx: x, cz: -0.013, b: [sh], slot: S.shin }, { y: 0.395, x: 0.064, z: 0.069, cx: x, cz: -0.006, b: [sh], slot: S.cuff }, { y: 0.44, x: 0.063, z: 0.067, cx: x, cz: 0, b: [sh, th, 0.12], slot: S.cuff }], 7, { capBot: false });
    { const q0 = [[0.573, 0.112, 0.012], [0.7, 0.107, 0.006], [0.83, 0.09, -0.006]].map(([y, r, c], k) => [-1, 1].map((e) => g.v([x + q * (c + 0.866 * r + 0.003), y, e * 0.017], th, 0, k === 2 ? 0.12 : 0, S.stripe))); for (let k = 0; k < 2; k++) g.quad(q0[k][0], q0[k][1], q0[k + 1][1], q0[k + 1][0]); } // faixa lateral
    // Chuteira: perfis ao longo de z.
    const prof = [[-0.072, 0.03, 0.07], [-0.055, 0.041, 0.1], [0, 0.044, 0.115], [0.05, 0.046, 0.088], [0.1, 0.053, 0.062], [0.15, 0.047, 0.05], [0.19, 0.022, 0.03]], ring = (z, w, h, slot) => [[-w, 0.018], [-w * 0.94, h * 0.62], [-w * 0.5, h], [w * 0.5, h], [w * 0.94, h * 0.62], [w, 0.018]].map(([a, b]) => g.v([x + a, b, z], ft, ft, 0, slot));
    for (let k = 0; k < prof.length - 1; k++) {
      const a = ring(...prof[k], S.boot), b = ring(...prof[k + 1], S.boot); for (let i = 0; i < 5; i++) g.quad(a[i], a[i + 1], b[i + 1], b[i]);
      const so = (z, w) => [[-w * 1.03, 0.022], [-w, 0], [w, 0], [w * 1.03, 0.022]].map(([p, r]) => g.v([x + p, r, z], ft, ft, 0, S.sole)), c = so(prof[k][0], prof[k][1]), d = so(prof[k + 1][0], prof[k + 1][1]); for (let i = 0; i < 3; i++) g.quad(c[i], c[i + 1], d[i + 1], d[i]);
    }
    for (const p of [prof[0], prof.at(-1)]) { const a = ring(...p, S.boot); for (let i = 1; i < 5; i++) g.tri(a[0], a[i], a[i + 1]); }
    // Braço: ombro, manga com punho, antebraço, mão com polegar.
    g.tube([{ y: 1.235, x: 0.068, z: 0.072, cx: ax, b: [ua], slot: S.trim }, { y: 1.262, x: 0.07, z: 0.074, cx: ax, b: [ua], slot: S.sleeve }, { y: 1.36, x: 0.069, z: 0.078, cx: ax - q * 0.008, b: [ua], slot: S.sleeve, k: 1.02 }, { y: 1.418, x: 0.058, z: 0.074, cx: ax - q * 0.026, b: [ua, 2, 0.2], slot: S.sleeve, k: 1.04 }, { y: 1.452, x: 0.034, z: 0.05, cx: ax - q * 0.066, b: [ua, 2, 0.5], slot: S.sleeve, k: 1.04 }], 7);
    g.tube([{ y: 0.88, x: 0.031, z: 0.035, cx: ax, b: [fa], slot: S.arm }, { y: 0.96, x: 0.037, z: 0.041, cx: ax, b: [fa], slot: S.arm }, { y: 1.07, x: 0.048, z: 0.05, cx: ax, cz: 0.002, b: [fa], slot: S.arm }, { y: 1.135, x: 0.046, z: 0.047, cx: ax, b: [ua, fa, 0.5], slot: S.arm }, { y: 1.19, x: 0.05, z: 0.053, cx: ax, b: [ua, fa, 0.05], slot: S.arm }, { y: 1.29, x: 0.054, z: 0.058, cx: ax, b: [ua], slot: S.arm }], 6, { capTop: false });
    g.tube([{ y: 0.735, x: 0.013, z: 0.028, cx: ax - q * 0.026, cz: 0.012, b: [ha], slot: S.hand, k: 0.95 }, { y: 0.785, x: 0.02, z: 0.044, cx: ax - q * 0.012, cz: 0.006, b: [ha], slot: S.hand }, { y: 0.85, x: 0.023, z: 0.045, cx: ax, b: [ha], slot: S.hand }, { y: 0.895, x: 0.026, z: 0.031, cx: ax, b: [ha, fa, 0.4], slot: S.hand }], 6);
    g.box(ax - q * 0.012, 0.82, 0.055, 0.024, 0.07, 0.026, ha, S.hand, { taper: 0.9 });
  }
  g.tube([{ y: 1.42, x: 0.058, z: 0.06, b: [2, 3, 0.5], slot: S.skin, k: 0.86 }, { y: 1.5, x: 0.052, z: 0.056, cz: 0.002, b: [3], slot: S.skin, k: 0.88 }, { y: 1.56, x: 0.054, z: 0.058, cz: -0.004, b: [4], slot: S.skin, k: 0.9 }], 7, { capTop: false, capBot: false });
  g.tube(HEAD.map(([y, x, z, cz], i) => ({ y, x, z, cz, b: [4], slot: S.skin, k: [0.9, 0.96, 1, 1.02, 1.02, 1, 1][i] })), 8);
  const bodyEnd = g.i.length;
  // Rosto.
  g.tube([{ y: 1.606, x: 0.017, z: 0.018, cz: 0.108, b: [4], slot: S.skin, k: 0.94 }, { y: 1.662, x: 0.007, z: 0.006, cz: 0.103, b: [4], slot: S.skin }], 4, { phase: 0 });
  for (const q of [1, -1]) { g.box(q * 0.036, 1.663, 0.0935, 0.021, 0.02, 0.012, 4, S.dark); g.box(q * 0.037, 1.687, 0.094, 0.034, 0.008, 0.014, 4, S.hair); g.box(q * 0.09, 1.645, -0.004, 0.018, 0.05, 0.03, 4, S.skin, { shade: 0.92, taper: 1.15 }); }
  g.box(0, 1.571, 0.0895, 0.04, 0.0085, 0.012, 4, S.skin, { shade: 0.5 });
  // Cabelos: casca sobre o crânio com a linha do cabelo por ângulo.
  const shell = (variant, slot, lowF, lowS, lowB, thick, o = {}) => {
    const { seg = 10, rows = 4, top = 1.803, up = 0, front = 0, keep } = o, G = [];
    for (let k = 0; k <= rows; k++) { const r = []; for (let i = 0; i < seg; i++) {
      const t = (i + 0.5) / seg * Math.PI * 2, c = Math.cos(t), low = c > 0 ? lowS + (lowF - lowS) * Math.pow(c, 0.7) : lowS + (lowB - lowS) * Math.pow(-c, 0.8), f = k / rows, y = low + (top - low) * (1 - Math.pow(1 - f, 1.35)), h = headAt(Math.min(1.794, y)), th = (typeof thick === 'function' ? thick(f, c, t) : thick) * (k === rows ? 0.7 : 1);
      r.push(g.v([Math.sin(t) * (h[1] + th), y + (f > 0.55 ? th * 0.75 + up * (f - 0.55) * 2 * (0.5 + 0.5 * c) : 0), h[3] + c * (h[2] + th) + front * Math.max(0, c) * f], 4, 4, 0, slot, 0.88 + f * 0.2, variant));
    } G.push(r); }
    for (let k = 0; k < rows; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; if (keep && !keep((i + 0.5) / seg * Math.PI * 2)) continue; g.quad(G[k][i], G[k][j], G[k + 1][j], G[k + 1][i]); }
    for (let i = 1; i < seg - 1; i++) g.tri(G[rows][0], G[rows][i], G[rows][i + 1]);
  };
  shell(1, S.hair, 1.752, 1.7, 1.6, 0.0085, { rows: 3 });
  shell(2, S.hair, 1.748, 1.69, 1.585, (f) => 0.012 + 0.012 * f);
  shell(3, S.hair, 1.742, 1.7, 1.59, (f, c) => 0.01 + 0.016 * f + 0.012 * Math.max(0, c) * f, { up: 0.016, front: 0.02 });
  shell(4, S.hair, 1.742, 1.655, 1.56, (f, c) => 0.032 + 0.026 * Math.sin(f * 2.6) + (c < 0 ? 0.008 : 0), { rows: 5, up: 0.012 });
  shell(5, S.hair, 1.746, 1.55, 1.44, (f, c) => 0.014 + (c < 0.2 ? 0.014 * (1 - f) : 0.004), { rows: 5 });
  shell(6, S.hair, 1.752, 1.7, 1.61, 0.0085, { rows: 3 }); for (let i = 0; i < 6; i++) { const t = i / 5, z = 0.075 - t * 0.17, y = 1.795 + Math.sin(t * 2.4 + 0.5) * 0.012 - t * t * 0.05; g.box(0, y + 0.012, z, 0.034, 0.062, 0.04, 4, S.hair, { taper: 0.5, variant: 6 }); }
  shell(7, S.hair, 1.75, 1.67, 1.56, 0.013); g.tube([{ y: 1.7, x: 0.02, z: 0.02, cz: -0.13, b: [4], slot: S.hair }, { y: 1.725, x: 0.046, z: 0.042, cz: -0.138, b: [4], slot: S.hair }, { y: 1.77, x: 0.044, z: 0.04, cz: -0.132, b: [4], slot: S.hair }, { y: 1.795, x: 0.018, z: 0.018, cz: -0.122, b: [4], slot: S.hair }], 6, { variant: 7 });
  shell(V_CAP, S.cap, 1.728, 1.712, 1.7, 0.021, { rows: 3, up: 0.012 }); { const n = 5, a = [], b = []; for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * 1.9; a.push(g.v([Math.sin(t) * 0.108, 1.735, Math.cos(t) * 0.115], 4, 4, 0, S.trim, 0.95, V_CAP)); b.push(g.v([Math.sin(t) * 0.1, 1.722, 0.03 + Math.cos(t) * 0.185], 4, 4, 0, S.trim, 1, V_CAP)); } for (let i = 0; i < n; i++) g.quad(a[i], a[i + 1], b[i + 1], b[i]); }
  { const seg = 8, rows = [[1.502, 0.05, 0.053, 0.034], [1.54, 0.072, 0.08, 0.02], [1.588, 0.087, 0.099, 0.008], [1.64, 0.0925, 0.104, 0.004]], G = rows.map(([y, x, z, cz], k) => Array.from({ length: seg }, (_, i) => { const t = (i + 0.5) / seg * Math.PI * 2, c = Math.cos(t), yy = c > 0.8 && k >= 2 ? (k === 2 ? 1.562 : 1.562) : y; return g.v([Math.sin(t) * x, yy, cz + c * z], 4, 4, 0, S.hair, 0.9, V_BEARD); })); for (let k = 0; k < 3; k++) for (const i of [0, 1, 5, 6, 7]) if (!(k === 2 && i === 7)) g.quad(G[k][i], G[k][(i + 1) % seg], G[k + 1][(i + 1) % seg], G[k + 1][i]); }
  const geo = g.build(max); geo.userData.bodyEnd = bodyEnd; return geo;
}

/** Mesma malha, só o corpo, para a sombra projetada. */
export function shadowGeo(src) {
  const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'aBone', 'aSlot', 'aActor']) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); if (src.userData.bodyEnd) g.setDrawRange(0, src.userData.bodyEnd); if (src.attributes.aCol) g.setAttribute('aCol', src.attributes.aCol); g.instanceCount = 0; g.boundingSphere = src.boundingSphere; return g;
}

/** Números da placa de substituição: de quem sai (esquerda de quem lê) e de quem entra. aDec = [qual, u, v, linha do atlas]. Os da camisa são pintados em actors-look-mat.js. */
export function decalGeo(max) {
  const g = new Geo(); [[3, -0.285], [4, -0.135], [5, 0.135], [6, 0.285]].forEach(([id, cx]) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { g.u.push(id, a * 0.5 + 0.5, b * 0.5 + 0.5, 1); return g.v([cx + a * 0.075, b * 0.135, 0.034], 17); }); g.quad(...q); });
  return g.build(max);
}

export function propGeo(max, set = 0) {
  const g = new Geo(), hex = new THREE.Color(), col = (c, wave = 0) => { const n = g.p.length / 3, m = g.c.length / 4; hex.set(c); for (let i = m; i < n; i++) g.c.push(hex.r, hex.g, hex.b, wave); };
  const at = (fn, m) => { const s = g.p.length; fn(); const v = new THREE.Vector3(); for (let i = s; i < g.p.length; i += 3) { v.fromArray(g.p, i).applyMatrix4(m); v.toArray(g.p, i); } }, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  const cyl = (y0, y1, r0, r1, seg, bone, variant, slot = -1, k = 1) => g.tube([{ y: y0, x: r0, z: r0, b: [bone], slot, k: 0.92 * k }, { y: y1, x: r1, z: r1, b: [bone], slot, k }], seg, { variant });
  const P = PROPS; if (set) { (set === 1 ? gymProps : set === 2 ? workProps : wearProps)(g, { col, at, M, cyl, P }); return g.build(max); }
  // Bandeira: bambu com nós e pano em três faixas; o balanço é do shader.
  for (let i = 0; i < 6; i++) { cyl(i * 0.52, i * 0.52 + 0.5, 0.021, 0.019, 5, 17, P.flag); col(i % 2 ? '#c9a45a' : '#d8b76c'); cyl(i * 0.52 + 0.49, i * 0.52 + 0.525, 0.027, 0.027, 5, 17, P.flag); col('#8d6b34'); }
  const cloth = (variant, y0, h, len, nx, cols) => { cols.forEach((slot, k) => { for (let i = 0; i < nx; i++) { const a = y0 + h * k / cols.length, b = y0 + h * (k + 1) / cols.length, X = [i / nx * len, (i + 1) / nx * len], q = [[X[0], a], [X[1], a], [X[1], b], [X[0], b]].map(([x, y]) => { const v = g.v([x + 0.02, y, 0], 17, 17, 0, slot, 1, variant); g.c.push(1, 1, 1, x / len); return v; }); g.quad(...q); } }); };
  cloth(P.flag, 1.98, 1.08, 1.6, 9, [SLOT.p1, SLOT.p2, SLOT.p1]);
  cyl(-0.12, 0.62, 0.012, 0.01, 5, 17, P.linesflag); col('#f1efe8'); cloth(P.linesflag, 0.28, 0.33, 0.4, 4, [SLOT.p1, SLOT.p2]);
  // Surdo: casco com aros, pele clara, talabarte no peito; baqueta no osso 18.
  const drum = (r, h, seg, v) => { cyl(-h / 2, h / 2, r, r, seg, 17, v, SLOT.p1); col('#fff'); for (const y of [-h / 2, h / 2 - 0.035]) { cyl(y, y + 0.035, r * 1.05, r * 1.05, seg, 17, v); col('#dfe3e6'); } g.tube([{ y: h / 2 + 0.001, x: r * 0.97, z: r * 0.97, b: [17], slot: -1 }, { y: h / 2 + 0.008, x: r * 0.96, z: r * 0.96, b: [17], slot: -1 }], seg, { variant: v }); col('#f6efdc'); };
  drum(0.235, 0.46, 12, P.surdo); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283 + 0.26; at(() => { cyl(-0.2, 0.2, 0.009, 0.009, 4, 17, P.surdo); }, M(Math.sin(t) * 0.243, 0, Math.cos(t) * 0.243)); col('#c9ced2'); }
  at(() => { cyl(-0.05, 0.3, 0.012, 0.011, 5, 18, P.surdo); }, M(0, 0, 0)); col('#e2bd80'); g.tube([{ y: 0.28, x: 0.02, z: 0.02, b: [18], slot: -1 }, { y: 0.31, x: 0.045, z: 0.045, b: [18], slot: -1 }, { y: 0.35, x: 0.045, z: 0.045, b: [18], slot: -1 }, { y: 0.375, x: 0.02, z: 0.02, b: [18], slot: -1 }], 6, { variant: P.surdo }); col('#f3ece0');
  // talabarte: faixa do ombro esquerdo até o quadril direito, na frente e nas costas
  for (const f of [1, -1]) { const N = 6, q = []; for (let i = 0; i <= N; i++) { const t = i / N, x = 0.12 - 0.27 * t, y = 1.47 - 0.5 * t, s = backZ(x, Math.min(1.44, y)), z = f > 0 ? -s.z + 0.012 : s.z - 0.012, w = 0.024; for (const e of [-1, 1]) q.push(g.v([x + e * w, y + e * w * 0.5 + 0.006, z * (t < 0.08 ? 0.75 : 1)], ...torsoBone(s.f), -1, 1, P.surdo)); } for (let i = 0; i < N; i++) g.quad(q[i * 2], q[i * 2 + 1], q[i * 2 + 3], q[i * 2 + 2]); } col('#f1ede4');
  drum(0.105, 0.055, 10, P.tamborim); cyl(-0.04, 0.27, 0.008, 0.006, 4, 18, P.tamborim); col('#f0d9a8');
  // Placa: moldura e fundo usam p1/p2 (madeira e quadro-negro, ou LED).
  g.box(0, 0, 0, 0.84, 0.4, 0.04, 17, SLOT.p1, { variant: P.board }); col('#fff'); g.box(0, 0, 0.012, 0.76, 0.32, 0.036, 17, SLOT.p2, { variant: P.board }); col('#fff'); g.box(0, 0, 0.016, 0.018, 0.32, 0.034, 17, SLOT.p1, { variant: P.board }); col('#fff'); for (const q of [-1, 1]) { g.box(q * 0.36, -0.27, 0, 0.035, 0.2, 0.035, 17, SLOT.p1, { variant: P.board, shade: 0.85 }); col('#fff'); }
  g.box(0, 0.075, 0, 0.1, 0.145, 0.008, 17, SLOT.p1, { variant: P.card }); col('#fff');
  g.tube([{ y: -0.36, x: 0.095, z: 0.095, b: [17], slot: SLOT.p1, k: 0.85 }, { y: -0.12, x: 0.13, z: 0.13, b: [17], slot: SLOT.p1 }], 10, { variant: P.bucket, capTop: false }); g.tube([{ y: -0.16, x: 0.122, z: 0.122, b: [17], slot: -1 }, { y: -0.155, x: 0.12, z: 0.12, b: [17], slot: -1 }], 10, { variant: P.bucket }); col('#8fc4d8'); g.box(0.04, -0.13, 0.03, 0.1, 0.07, 0.075, 17, -1, { variant: P.bucket, taper: 0.85 }); col('#f2c14e');
  for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI, u = (i + 1) / 6 * Math.PI, m = (t + u) / 2, L = 0.071; at(() => g.box(0, 0, 0, 0.01, L, 0.01, 17, -1, { variant: P.bucket }), M(Math.cos(m) * 0.127, -0.12 + Math.sin(m) * 0.12, 0, 0, 0, m)); col('#7d868d'); }
  g.box(0, 0, 0, 0.5, 0.32, 0.32, 17, -1, { variant: P.cooler, taper: 1.05 }); col('#f7f7f2'); g.box(0, 0.19, 0, 0.55, 0.06, 0.37, 17, -1, { variant: P.cooler, taper: 0.96 }); col('#e9ebe8'); g.box(0, -0.02, 0.166, 0.34, 0.12, 0.012, 17, SLOT.p1, { variant: P.cooler }); col('#fff');
  for (const q of [-1, 1]) at(() => g.box(0, 0, 0, 0.035, 0.38, 0.012, 17, -1, { variant: P.cooler }), M(q * 0.16, 0.31, -0.235, -0.51)); col('#3a4650');
  return g.build(max);
}

/** Treino, academia e fisioterapia, mais os extras vestidos (apito, toalha, gelo, colete, capacete, jaleco). */
function gymProps(g, { col, at, M, cyl, P }) {
  const S = SLOT, X = Math.PI / 2, disc = (x, r, w, v, c, bone = 17) => { at(() => cyl(-w / 2, w / 2, r, r, 12, bone, v), M(x, 0, 0, 0, 0, X)); col(c); };
  // Barra no eixo x do osso 17, com anilhas.
  at(() => cyl(-0.98, 0.98, 0.014, 0.014, 6, 17, P.barbell), M(0, 0, 0, 0, 0, X)); col('#cfd5d9'); for (const q of [-1, 1]) { disc(q * 0.72, 0.215, 0.05, P.barbell, '#23282c'); disc(q * 0.785, 0.165, 0.045, P.barbell, '#c23a34'); disc(q * 0.835, 0.11, 0.035, P.barbell, '#e8b53c'); disc(q * 0.66, 0.03, 0.05, P.barbell, '#9aa3a9'); disc(q * 0.722, 0.09, 0.056, P.barbell, '#59626a'); }
  for (const [b, x] of [[7, 0.18], [10, -0.18]]) { at(() => cyl(-0.09, 0.09, 0.013, 0.013, 6, b, P.dumbbell), M(x, 0.8, 0.02, X)); col('#cfd5d9'); for (const q of [-1, 1]) { at(() => cyl(-0.032, 0.032, 0.062, 0.062, 6, b, P.dumbbell), M(x, 0.8, 0.02 + q * 0.095, X)); col('#262c31'); at(() => cyl(-0.006, 0.006, 0.04, 0.04, 6, b, P.dumbbell), M(x, 0.8, 0.02 + q * 0.13, X)); col('#c23a34'); } }
  // Prancheta (plano xy do osso 17) e caneta na mão direita.
  g.box(0, 0, 0, 0.21, 0.29, 0.012, 17, -1, { variant: P.clipboard }); col('#8a5b34'); g.box(0, -0.012, 0.008, 0.18, 0.24, 0.006, 17, -1, { variant: P.clipboard }); col('#fbfaf4'); g.box(0, 0.128, 0.012, 0.08, 0.03, 0.014, 17, -1, { variant: P.clipboard }); col('#aab2b8'); for (let i = 0; i < 5; i++) { g.box(-0.012 + (i % 2) * 0.01, 0.075 - i * 0.034, 0.0115, 0.12 - (i % 3) * 0.02, 0.007, 0.002, 17, -1, { variant: P.clipboard }); col('#5a6a78'); }
  at(() => cyl(-0.05, 0.07, 0.006, 0.006, 5, 10, P.clipboard), M(-0.18, 0.755, 0.05, 1.0, 0, 0.2)); col('#1f4fa0');
  // Garrafa em pé quando o antebraço está na horizontal.
  at(() => { g.tube([{ y: -0.07, x: 0.034, z: 0.034, b: [10], slot: S.p1 }, { y: 0.075, x: 0.036, z: 0.036, b: [10], slot: S.p1 }, { y: 0.105, x: 0.018, z: 0.018, b: [10], slot: -1 }, { y: 0.135, x: 0.017, z: 0.017, b: [10], slot: -1 }], 8, { variant: P.bottle }); }, M(-0.175, 0.795, 0.045, X)); col('#f4f7f8');
  // Muletas: ponta em y = 0, apoio de axila no alto; 17 esquerda, 18 direita.
  for (const b of [17, 18]) { for (const q of [-1, 1]) { at(() => cyl(0, 0.98, 0.012, 0.012, 5, b, P.crutches), M(0, 0.33, q * 0.02, q * 0.035)); col('#c9a067'); } cyl(0, 0.36, 0.014, 0.016, 6, b, P.crutches); col('#d5dadd'); cyl(-0.005, 0.045, 0.024, 0.02, 6, b, P.crutches); col('#2a2f33'); g.box(0, 1.315, 0, 0.045, 0.045, 0.17, b, -1, { variant: P.crutches }); col('#33393e'); at(() => cyl(-0.05, 0.05, 0.015, 0.015, 6, b, P.crutches), M(0, 0.8, 0, X)); col('#33393e'); }
  // Elástico: duas fitas do tornozelo esquerdo (17) ao direito (18).
  for (const q of [-1, 1]) { const a = [[17, -0.022], [17, 0.022], [18, 0.022], [18, -0.022]].map(([b, y]) => g.v([(b === 17 ? 1 : -1) * 0.045 * (q > 0 ? 1 : 0.6), y, q * 0.056], b, b, 0, S.p1, 1, P.band)); g.quad(...a); } for (const b of [17, 18]) { const e = b === 17 ? 1 : -1, a = [[-0.056, -0.022], [0.056, -0.022], [0.056, 0.022], [-0.056, 0.022]].map(([z, y]) => g.v([e * 0.052, y, z], b, b, 0, S.p1, 0.9, P.band)); g.quad(...a); } col('#fff');
  // Corda: laço no plano xy, gira em torno do eixo das mãos.
  { const N = 14, pt = []; for (let i = 0; i <= N; i++) { const t = i / N * Math.PI, e = Math.sin(t); pt.push([-Math.cos(t) * (0.31 + 0.12 * e), -Math.pow(e, 0.8) * 0.965, 0]); } for (let i = 0; i < N; i++) for (const [dx, dz] of [[0.009, 0], [0, 0.009]]) { const a = pt[i], b = pt[i + 1]; g.quad(g.v([a[0] - dx, a[1] - dx, -dz], 17, 17, 0, S.p1, 1, P.rope), g.v([a[0] + dx, a[1] + dx, dz], 17, 17, 0, S.p1, 1, P.rope), g.v([b[0] + dx, b[1] + dx, dz], 17, 17, 0, S.p1, 1, P.rope), g.v([b[0] - dx, b[1] - dx, -dz], 17, 17, 0, S.p1, 1, P.rope)); } col('#fff'); for (const [b, x] of [[7, 0.18], [10, -0.18]]) { at(() => cyl(-0.05, 0.09, 0.014, 0.012, 6, b, P.rope), M(x, 0.8, 0.02, 0, 0, x > 0 ? -1.3 : 1.3)); col('#2b3136'); } }
  g.box(-0.172, 0.79, 0.028, 0.012, 0.075, 0.145, 10, -1, { variant: P.phone }); col('#15191c'); g.box(-0.165, 0.79, 0.028, 0.004, 0.066, 0.132, 10, -1, { variant: P.phone }); col('#9fd2ff');
}
/** Extras vestidos. */
function wearProps(g, { col, at, M, cyl }) {
  const S = SLOT, X = Math.PI / 2;
  const E = (k) => 40 + EXTRAS[k];
  // Apito no cordão.
  for (const q of [-1, 1]) { const a = [[0.062, 1.462, 0.05], [0.07, 1.4, 0.108], [0.03, 1.27, 0.134], [0.0, 1.22, 0.135]].map(([x, y, z]) => [x * q, y, z]); for (let i = 0; i < 3; i++) { const p = a[i], r = a[i + 1]; g.quad(g.v([p[0] - 0.005, p[1], p[2]], 2, 2, 0, -1, 1, E('whistle')), g.v([p[0] + 0.005, p[1], p[2]], 2, 2, 0, -1, 1, E('whistle')), g.v([r[0] + 0.005, r[1], r[2]], 2, 2, 0, -1, 1, E('whistle')), g.v([r[0] - 0.005, r[1], r[2]], 2, 2, 0, -1, 1, E('whistle'))); } } col('#1c2226'); at(() => cyl(-0.014, 0.014, 0.02, 0.02, 7, 2, E('whistle')), M(0, 1.205, 0.143, 0, 0, X)); col('#e9ecee'); g.box(0.0, 1.216, 0.165, 0.02, 0.014, 0.035, 2, -1, { variant: E('whistle') }); col('#e9ecee');
  // Toalha nos ombros.
  for (const q of [-1, 1]) { const L = [[0.05, 1.485, -0.085], [0.085, 1.5, -0.03], [0.09, 1.482, 0.05], [0.086, 1.4, 0.115], [0.082, 1.29, 0.137], [0.08, 1.19, 0.135]].map(([x, y, z]) => [x * q, y, z]); for (let i = 0; i < L.length - 1; i++) { const w = 0.042, p = L[i], r = L[i + 1], k = i === 4 ? 0.86 : 1; g.quad(...[[p, -w], [p, w], [r, w], [r, -w]].map(([c, e]) => g.v([c[0] + e, c[1] - Math.abs(e) * 0.1 - (i < 2 ? e * q * 0.35 : 0), c[2] + (i === 0 ? 0 : 0.004)], 2, 2, 0, S.x2, k, E('towel')))); } } g.quad(...[[-0.09, 1.46, -0.088], [0.09, 1.46, -0.088], [0.09, 1.505, -0.075], [-0.09, 1.505, -0.075]].map((p) => g.v(p, 2, 2, 0, S.x2, 1, E('towel')))); col('#fff');
  // Bolsa de gelo no joelho e no tornozelo direitos.
  const ice = (y0, h, r, cz, b, v) => { g.tube([{ y: y0, x: r, z: r * 1.08, cx: -0.1, cz, b, slot: -1, k: 0.92 }, { y: y0 + h * 0.5, x: r * 1.14, z: r * 1.22, cx: -0.1, cz: cz + 0.006, b, slot: -1, k: 1.04 }, { y: y0 + h, x: r, z: r * 1.08, cx: -0.1, cz, b, slot: -1 }], 8, { variant: v }); col('#8fd0ee'); g.tube([{ y: y0 + h * 0.36, x: r * 1.19, z: r * 1.27, cx: -0.1, cz: cz + 0.006, b, slot: -1 }, { y: y0 + h * 0.62, x: r * 1.19, z: r * 1.27, cx: -0.1, cz: cz + 0.006, b, slot: -1 }], 8, { variant: v, capTop: false, capBot: false }); col('#f4f2ea'); };
  ice(0.405, 0.15, 0.076, 0.012, [14, 15, 0.5], E('ice-pack')); ice(0.085, 0.13, 0.062, 0.0, [15, 16, 0.25], E('ice-ankle'));
  // Capacete de obra: casco, aba e nervura.
  { const n = 9, R = [[1.712, 0.108, 0.124, -0.004], [1.745, 0.112, 0.128, -0.006], [1.79, 0.1, 0.114, -0.01], [1.826, 0.064, 0.074, -0.014], [1.838, 0.02, 0.024, -0.016]]; g.tube(R.map(([y, x, z, cz]) => ({ y, x, z, cz, b: [4], slot: S.x1 })), n, { variant: E('helmet'), capBot: false }); g.tube([{ y: 1.706, x: 0.128, z: 0.15, cz: 0.012, b: [4], slot: S.x1, k: 0.9 }, { y: 1.72, x: 0.108, z: 0.124, cz: -0.002, b: [4], slot: S.x1, k: 0.95 }], n, { variant: E('helmet'), capTop: false }); g.box(0, 1.822, -0.012, 0.026, 0.045, 0.17, 4, S.x1, { variant: E('helmet'), taper: 0.7, shade: 1.08 }); col('#fff'); }
  // Jaleco: saia aberta na frente, com pregas, que acompanha a coxa; gola e estetoscópio.
  { const n = 20, Y = [[1.02, 0.166, 0.124, 0], [0.94, 0.186, 0.141, 0.06], [0.86, 0.203, 0.158, 0.3], [0.76, 0.212, 0.17, 0.62], [0.66, 0.218, 0.181, 0.8], [0.56, 0.224, 0.192, 0.88]], Q = Y.map(([y, x, z, w], k) => Array.from({ length: n + 1 }, (_, i) => { const t = 0.13 + i / n * (Math.PI * 2 - 0.26), r = 1 + 0.012 * k * Math.sin(t * 7), sx = Math.sin(t) * x * r; return g.v([sx, y, Math.cos(t) * z * r], 0, sx > 0 ? 11 : 14, w * Math.min(1, Math.abs(sx) / 0.07 + 0.3), S.x2, [0.95, 0.98, 1, 1, 0.99, 0.96][k], E('coat')); })); for (let k = 0; k < Y.length - 1; k++) for (let i = 0; i < n; i++) g.quad(Q[k][i], Q[k][i + 1], Q[k + 1][i + 1], Q[k + 1][i]); col('#fff');
    for (const q of [-1, 1]) { g.quad(...[[0.012, 1.2, 0.128], [0.055, 1.34, 0.134], [0.09, 1.42, 0.104], [0.058, 1.462, 0.084]].map(([x, y, z]) => g.v([x * q, y, z + 0.004], 2, 2, 0, S.x2, 0.88, E('coat')))); col('#fff'); g.quad(...[[0.052, 1.46, 0.076], [0.062, 1.46, 0.076], [0.052, 1.24, 0.14], [0.042, 1.24, 0.14]].map(([x, y, z]) => g.v([x * q, y, z + 0.004], 2, 2, 0, -1, 1, E('coat')))); col('#2b3136'); } g.quad(...[[-0.006, 1.11, 0.12], [0.006, 1.11, 0.12], [0.006, 1.22, 0.134], [-0.006, 1.22, 0.134]].map((p) => g.v(p, 1, 2, 0.6, -1, 0.7, E('coat')))); col('#c9ced2'); g.box(-0.085, 1.33, 0.122, 0.05, 0.05, 0.012, 2, S.x2, { variant: E('coat'), shade: 0.85 }); col('#fff'); }
}
/** Obra e zeladoria. Aparelhos de empurrar: origem no chão, sob o eixo das rodas; guidão em y = 0,98 e z = -0,58. */
function workProps(g, { col, at, M, cyl, P }) {
  const S = SLOT, X = Math.PI / 2, wheel = (x, z, r, w, v) => { at(() => cyl(-w / 2, w / 2, r, r, 10, 17, v), M(x, r, z, 0, 0, X)); col('#22272b'); at(() => cyl(-w / 2 - 0.004, w / 2 + 0.004, r * 0.5, r * 0.5, 7, 17, v), M(x, r, z, 0, 0, X)); col('#d9dde0'); };
  const bar = (a, b, r, v, c) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); at(() => cyl(0, l, r, r, 5, 17, v), new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1))); col(c); };
  let v = P.mower; g.box(0, 0.17, 0, 0.5, 0.13, 0.6, 17, S.p1, { variant: v, taper: 0.88 }); g.box(0, 0.255, 0.02, 0.36, 0.05, 0.4, 17, S.p1, { variant: v, taper: 0.8, shade: 0.8 }); col('#fff'); cyl(0.27, 0.39, 0.13, 0.11, 9, 17, v); col('#2c3237'); cyl(0.39, 0.42, 0.075, 0.06, 9, 17, v); col('#d8dde0'); for (const q of [-1, 1]) { wheel(q * 0.275, 0.23, 0.1, 0.055, v); wheel(q * 0.275, -0.23, 0.12, 0.055, v); bar([q * 0.2, 0.22, -0.24], [q * 0.2, 0.98, -0.58], 0.013, v, '#3a4147'); } bar([-0.2, 0.98, -0.58], [0.2, 0.98, -0.58], 0.018, v, '#1c2124'); bar([-0.2, 0.6, -0.41], [0.2, 0.6, -0.41], 0.01, v, '#3a4147'); g.box(0, 0.3, -0.42, 0.36, 0.3, 0.26, 17, -1, { variant: v, taper: 1.05 }); col('#39434a');
  v = P['line-marker']; g.box(0, 0.42, 0, 0.3, 0.28, 0.4, 17, S.p1, { variant: v, taper: 1.15 }); col('#fff'); g.box(0, 0.555, 0, 0.31, 0.02, 0.41, 17, -1, { variant: v }); col('#fbfbf7'); for (const q of [-1, 1]) { wheel(q * 0.2, 0.16, 0.14, 0.04, v); bar([q * 0.15, 0.4, -0.18], [q * 0.2, 0.98, -0.58], 0.013, v, '#7a838a'); bar([q * 0.12, 0.3, -0.15], [q * 0.12, 0.02, -0.24], 0.012, v, '#7a838a'); } bar([-0.2, 0.98, -0.58], [0.2, 0.98, -0.58], 0.018, v, '#1c2124'); wheel(0, -0.02, 0.09, 0.09, v); g.quad(...[[-0.05, 0.012, -0.55], [0.05, 0.012, -0.55], [0.05, 0.012, -0.06], [-0.05, 0.012, -0.06]].map((p) => g.v(p, 17, 17, 0, -1, 1, v))); col('#fbfbf7');
  v = P.hammer; { const m = M(-0.178, 0.795, 0.03, 2.4); at(() => cyl(-0.08, 0.25, 0.013, 0.012, 6, 10, v), m); col('#c98f4e'); at(() => g.box(0, 0.255, 0.01, 0.038, 0.038, 0.12, 10, -1, { variant: v }), m); col('#59626a'); at(() => g.box(0, 0.255, 0.075, 0.05, 0.05, 0.022, 10, -1, { variant: v }), m); col('#8b949b'); }
  v = P.box; g.box(0, 0, 0, 0.42, 0.3, 0.32, 17, S.p1, { variant: v }); col('#fff'); g.box(0, 0.002, 0, 0.424, 0.3, 0.06, 17, S.p1, { variant: v, shade: 1.25 }); col('#fff'); g.box(0, 0.152, 0, 0.425, 0.008, 0.012, 17, -1, { variant: v }); col('#6b4a2a');
  v = P.sack; at(() => g.tube([{ y: -0.34, x: 0.07, z: 0.05, b: [17], slot: S.p1, k: 0.85 }, { y: -0.26, x: 0.145, z: 0.1, b: [17], slot: S.p1 }, { y: 0, x: 0.165, z: 0.115, b: [17], slot: S.p1, k: 1.04 }, { y: 0.26, x: 0.145, z: 0.1, b: [17], slot: S.p1 }, { y: 0.34, x: 0.07, z: 0.05, b: [17], slot: S.p1, k: 0.85 }], 8, { variant: v }), M(0, 0, 0, X)); col('#fff');
  // Vassoura: cerdas em y = 0, cabo para cima.
  v = P.broom; cyl(0.1, 1.42, 0.013, 0.013, 6, 17, v); col('#cda45f'); g.box(0, 0.13, 0, 0.32, 0.05, 0.055, 17, -1, { variant: v }); col('#8c4a2c'); g.box(0, 0.055, 0, 0.35, 0.11, 0.085, 17, -1, { variant: v, taper: 0.82 }); col('#e3c36a');
  v = P.bag; g.box(0, -0.29, 0, 0.09, 0.27, 0.25, 17, S.p1, { variant: v, taper: 1.0 }); col('#fff'); g.box(0, -0.3, 0, 0.094, 0.08, 0.255, 17, S.p2, { variant: v }); col('#fff'); for (const q of [-1, 1]) { g.quad(...[[q * 0.03, -0.155, -0.07], [q * 0.03, -0.155, -0.055], [q * 0.008, 0, -0.012], [q * 0.008, 0, -0.025]].map((p) => g.v(p, 17, 17, 0, -1, 1, v))); g.quad(...[[q * 0.03, -0.155, 0.07], [q * 0.03, -0.155, 0.055], [q * 0.008, 0, 0.012], [q * 0.008, 0, 0.025]].map((p) => g.v(p, 17, 17, 0, -1, 1, v))); } col('#f1ede4');
}

// ---- Sombreadores ----
const HEAD_GLSL = `
uniform highp sampler2D tBone; uniform highp sampler2D tLook; attribute float aActor; attribute vec4 aBone; attribute vec2 aSlot; varying vec3 vCol;
mat4 boneM(float b){ int r=int(aActor+.5), c=int(b+.5)*3; return transpose(mat4(texelFetch(tBone,ivec2(c,r),0),texelFetch(tBone,ivec2(c+1,r),0),texelFetch(tBone,ivec2(c+2,r),0),vec4(0.,0.,0.,1.))); }
vec4 look(int c){ return texelFetch(tLook,ivec2(c,int(aActor+.5)),0); }
mat4 skinM(){ mat4 m=boneM(aBone.x); if(aBone.z>.001) m=m*(1.-aBone.z)+boneM(aBone.y)*aBone.z; return m; }
`;
const inject = (m, U, key, vertBegin, head = '', frag) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = HEAD_GLSL + head + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 BM=skinM(); objectNormal=normalize(mat3(BM)*vec3(0.,1.,0.));').replace('#include <begin_vertex>', `vec3 transformed=vec3(position);\n${vertBegin}`);
    s.fragmentShader = 'varying vec3 vCol;\n' + s.fragmentShader; if (frag) s.fragmentShader = frag(s.fragmentShader); else s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vCol;');
  }; m.customProgramCacheKey = () => key; return m;
};
const ON = (e) => `if(!(${e})) transformed=vec3(0.,-50.,0.);`;
const PROP_ON = `int K=int(aBone.w+.5); bool on = K>=40 ? ((int(look(20).a+.5)>>(K-40))&1)==1 : int(look(1).a+.5)==K;`;
const PROP_WAVE = `{ float k=aCol.w; if(k>0.){ float L=position.x; transformed.z+=(sin(uTime*7.-k*7.5+aActor*1.7)*.17+sin(uTime*4.3-k*4.+position.y*2.)*.07)*L; transformed.y-=k*k*L*.16+sin(uTime*5.-k*5.)*.03*L; transformed.x*=1.-.06*k; } }`;
export function makeMats(U) {
  const base = { side: THREE.DoubleSide, flatShading: true };
  const prop = inject(new THREE.MeshLambertMaterial(base), U, 'actor-prop', `${PROP_WAVE} transformed=(BM*vec4(transformed,1.)).xyz; ${PROP_ON} ${ON('on')} vCol=aSlot.x<-.5?aCol.rgb*aSlot.y:look(int(aSlot.x+.5)).rgb*aSlot.y;`, 'attribute vec4 aCol; uniform float uTime;\n');
  const decal = inject(new THREE.MeshLambertMaterial({ ...base, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), U, 'actor-decal', `{ vec4 q=look(19); if((aDec.x>3.5&&aDec.x<4.5&&q.x<9.5)||(aDec.x>5.5&&q.y<9.5)) transformed.x-=.075; } transformed=(BM*vec4(transformed,1.)).xyz; vec4 bb=look(19); int id=int(aDec.x+.5); float dg=-1., row=0.; vGlow=0.;
    if(int(look(1).a+.5)==4){ float v=id<5?bb.x:bb.y; dg=(id==3||id==5)?floor(v/10.):mod(v,10.); if((id==3||id==5)&&v<9.5) dg=-1.; row=bb.z>.5?2.:1.; vGlow=row>1.5?1.:.35; vCol=row>1.5?(id<5?vec3(1.,.09,.05):vec3(.1,1.,.25)):vec3(.95,.94,.88); }
    vUv2=vec2((dg+aDec.y)/10.,1.-(row+1.-aDec.z)/3.); ${ON('dg>-.5')}`, 'attribute vec4 aDec; varying vec2 vUv2; varying float vGlow;\n',
  (f) => 'uniform sampler2D tDigits; varying vec2 vUv2; varying float vGlow;\n' + f.replace('#include <color_fragment>', 'vec4 dt=texture2D(tDigits,vUv2); if(dt.a<.06) discard; diffuseColor.rgb*=vCol*dt.rgb; diffuseColor.a*=dt.a; totalEmissiveRadiance+=vCol*dt.rgb*vGlow;'));
  // Sombra do sol no gramado: a malha achatada, com profundidade analítica do plano para não escurecer duas vezes o mesmo ponto.
  const pshadow = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthFunc: THREE.LessDepth, uniforms: { ...U, uSun: U.uSun, uPlane: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector4() }, uAlpha: U.uAlpha },
    vertexShader: HEAD_GLSL + 'attribute vec4 aCol; uniform float uTime;\n' + `uniform vec2 uSun; void main(){ vec3 transformed=position; ${PROP_WAVE} mat4 BM=skinM(); transformed=(BM*vec4(transformed,1.)).xyz; ${PROP_ON}${ON('on')} vCol=vec3(0.); float h=max(0.,transformed.y); vec4 w=modelMatrix*vec4(transformed.x+uSun.x*h,${LIFT},transformed.z+uSun.y*h,1.); if(transformed.y<-20.) w.y=-50.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec4 uPlane, uView; uniform float uAlpha; varying vec3 vCol; void main(){ vec2 n=(gl_FragCoord.xy-uView.xy)/uView.zw*2.-1.; gl_FragDepth=clamp(-(uPlane.x*n.x+uPlane.y*n.y+uPlane.w)/uPlane.z*.5+.5,0.,1.); gl_FragColor=vec4(.03,.075,.06,uAlpha); }` });
  return { prop, decal, pshadow };
}
export const LIFT = '0.035';
const pl = new THREE.Vector4(), pm = new THREE.Matrix4();
/** Atualiza o plano do chão em coordenadas de recorte (chamado antes de desenhar a sombra). */
export function shadowPlane(renderer, camera, mesh) {
  const u = mesh.material.uniforms; pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert().transpose(); pl.set(0, 1, 0, -(mesh.matrixWorld.elements[13] + parseFloat(LIFT))).applyMatrix4(pm); u.uPlane.value.copy(pl); const t = renderer.getRenderTarget(); if (t) u.uView.value.copy(t.viewport); else renderer.getCurrentViewport(u.uView.value); mesh.material.uniformsNeedUpdate = true;
}

/** Atlas de marcas: 16 linhas, vermelho = letras, verde = tarja. A cor vem de cada camisa, então o mesmo texto é reaproveitado. */
export class SponsorAtlas {
  constructor() { const c = this.c = document.createElement('canvas'); c.width = 512; c.height = 2048; this.g = c.getContext('2d'); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 512, 2048); this.tex = new THREE.CanvasTexture(c); this.tex.anisotropy = 8; this.rows = Array(16).fill(null); }
  /** Linha (1 a 16) do texto; `used` são as linhas em uso por outros atores. */
  row(text, used) {
    const t = String(text ?? '').trim().toUpperCase().slice(0, 10).trim(); if (!t) return 0; let i = this.rows.indexOf(t); if (i >= 0) return i + 1; i = this.rows.indexOf(null); if (i < 0) i = this.rows.findIndex((_, k) => !used.has(k + 1)); if (i < 0) return 0;
    this.rows[i] = t; const g = this.g, y = i * 128; g.save(); g.beginPath(); g.rect(0, y, 512, 128); g.clip(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, y, 512, 128); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "Arial Black", Arial, sans-serif'; const w = g.measureText(t).width || 1, k = Math.min(1.12, 440 / w), sy = Math.max(k, Math.min(1, k * 1.9));
    g.fillStyle = '#0f0'; g.beginPath(); const hw = Math.min(252, w * k / 2 + 30); g.roundRect(256 - hw, y + 6, hw * 2, 116, 22); g.fill(); g.translate(256, y + 67); g.scale(k, sy); g.fillStyle = '#f00'; g.fillText(t, 0, 0); g.restore(); this.tex.needsUpdate = true; return i + 1;
  }
}
/** Atlas de algarismos da placa: liso, giz e LED. */
export function digitsTexture() {
  const c = document.createElement('canvas'), W = 64, H = 96; c.width = W * 10; c.height = H * 3; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    const x = i * W + W / 2; g.save(); g.translate(x, H * 0.53); g.scale(0.92, 1); g.font = '900 92px "Arial Narrow", "Roboto Condensed", Arial, sans-serif'; g.lineJoin = 'round'; g.fillStyle = '#fff'; g.fillText(i, 0, 2, 58); g.restore();
    g.save(); g.translate(x, H * 1.53); g.rotate((i % 3 - 1) * 0.05); g.font = '700 82px "Comic Sans MS", "Segoe Print", "Bradley Hand", Arial, sans-serif'; g.fillStyle = '#fff'; g.fillText(i, 0, 2, 54); g.restore(); g.save(); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 46; k++) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * W + (k * 37 % W), H + (k * 53 % H), 3, 2); } g.restore();
    const on = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'][i], a = i * W + 13, b = i * W + W - 13, t = H * 2 + 12, m = H * 2 + 48, d = H * 3 - 12, seg = [[a, t, b, t], [a, t, a, m], [b, t, b, m], [a, m, b, m], [a, m, a, d], [b, m, b, d], [a, d, b, d]];
    g.fillStyle = '#fff'; seg.forEach(([x0, y0, x1, y1], k) => { if (on[k] !== '1') return; const n = 5; for (let q = 0; q <= n; q++) { g.beginPath(); g.arc(x0 + (x1 - x0) * q / n, y0 + (y1 - y0) * q / n, 5, 0, 7); g.fill(); } });
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
