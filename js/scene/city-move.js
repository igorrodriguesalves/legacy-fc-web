// Cidade: o que anda. Carros, ônibus, motos, trem, gente e fumaça, instanciados; o percurso inteiro é calculado no shader.
import * as THREE from './three.js';
import { CARS as models } from './city-near-cars.js';
import { rng } from './geo.js';
import { Mesher, T, col } from './city-mesh.js';

const LOOP = 440, SPEED = 7.5;                          // todo veículo tem o mesmo ciclo: dá para garantir de antemão que ninguém bate
const OCC = new Uint8Array(110 * 176 * 176);
const PAINT = [1, 1, 1], DARK = '#22282c', G0 = '#2c4654', G1 = '#7fa9b8';

function wheels(m, xs, z, r) { for (const x of xs) for (const s of [-1, 1]) m.box(x, 0, s * z, r * 2, r * 1.7, 0.22, DARK); }
const MODEL = {
  carreata(m) {
    models.pickup(m, PAINT, T.PAINT, true);
    m.box(0, 0.015, 0, 3.5, 0.018, 1.6, '#383940');
    m.cyl(-0.74, 0.86, -0.56, 0.04, 0.034, 2.08, '#544533', 6);
    m.box(-1.52, 1.89, -0.56, 1.61, 1.02, 0.044, PAINT, T.PAINT);
    for (const h of [2.05, 2.67]) m.box(-1.52, h, -0.56, 1.61, 0.08, 0.057, '#fff7db');
  },
  car(m) { m.box(0, 0.02, 0, 3.4, 0.02, 1.7, '#30353a'); m.box(0, 0.3, 0, 3.1, 0.55, 1.45, PAINT, T.PAINT, PAINT, 9, 9, 0.06); m.box(-0.2, 0.85, 0, 1.8, 0.5, 1.3, G0, 0, PAINT, 9, 9, 0.18); m.box(-0.2, 1.34, 0, 1.4, 0.03, 0.92, PAINT, T.PAINT, PAINT); wheels(m, [-0.95, 0.95], 0.66, 0.3); m.box(1.55, 0.5, 0, 0.04, 0.14, 1.2, '#f2e6bd'); m.box(-1.55, 0.5, 0, 0.04, 0.14, 1.2, '#b8392c'); },
  bus(m) { m.box(0, 0.02, 0, 8, 0.02, 2.3, '#30353a'); m.box(0, 0.4, 0, 7.6, 2.2, 2.1, PAINT, T.PAINT, PAINT, 99, 99); m.box(0, 1.35, 0, 7.66, 0.75, 2.16, G0, 0, G1); m.box(0, 2.6, 0, 7.4, 0.12, 1.9, '#e6e2d8'); m.box(0, 0.75, 0, 7.66, 0.25, 2.16, '#e6e2d8'); wheels(m, [-2.4, 2.4], 0.98, 0.42); },
  moto(m) { m.box(0, 0.02, 0, 1.7, 0.02, 0.5, '#30353a'); m.box(0, 0.42, 0, 1.1, 0.35, 0.26, PAINT, T.PAINT, PAINT, 9, 9); for (const x of [-0.6, 0.6]) m.box(x, 0, 0, 0.5, 0.5, 0.14, DARK); m.box(-0.15, 0.75, 0, 0.36, 0.7, 0.46, '#4a5a68'); m.blob(-0.1, 1.62, 0, 0.21, 0.23, 0.21, '#c9c4b8', '#efece2'); },
  man(m) { m.box(0, 0, 0.1, 0.24, 0.85, 0.2, '#3b4652'); m.box(0, 0, -0.1, 0.24, 0.85, 0.2, '#46505a'); m.box(0, 0.8, 0, 0.3, 0.72, 0.5, PAINT, T.PAINT, PAINT, 9, 9); for (const s of [-1, 1]) m.box(0, 0.75, s * 0.31, 0.16, 0.62, 0.13, PAINT, T.SKIN, PAINT, 9, 9); const n = m.n; m.blob(0, 1.72, 0, 0.19, 0.23, 0.19, PAINT, PAINT); for (let i = n; i < m.n; i++) m.C[i * 4 + 3] = T.SKIN; m.box(-0.05, 1.84, 0, 0.3, 0.13, 0.32, '#3a2c24'); },
  train(m) { for (let i = 0; i < 4; i++) { const x = i * -11; m.box(x, 0.5, 0, 10.4, 2.7, 2.5, '#d9d8d2', 0, '#a9adad', 99, 99); m.box(x, 1.7, 0, 10.44, 0.85, 2.54, G0, 0, G1); m.box(x, 0.75, 0, 10.45, 0.4, 2.55, PAINT, T.PAINT, PAINT, 99, 99); m.box(x, 0, 0, 8.6, 0.5, 1.8, DARK); } },
  puff(m) { m.blob(0, 0, 0, 0.7, 0.6, 0.7, '#cfcac0', '#f2efe8', 0.15); },
};
const m0 = new Mesher(2000), base = {};
const model = (k) => { if (!base[k]) { MODEL[k](m0.reset()); base[k] = m0.geometry(); } return base[k]; };

const CARS = ['#e8e5de', '#c3c7c9', '#3a4248', '#b5463a', '#3f6f9b', '#8d9494', '#d9b04a', '#e8e5de', '#5f7f5a', '#7a2f35'], WEAR = ['#d9d3c6', '#b5584a', '#4a7096', '#d5a848', '#6d8a5c', '#8a5f86', '#e9e2d2', '#3f5560'];

/** Junta instâncias e devolve as malhas. lanes: { x, z, dx, dz, len, bend, turn, y, off }. */
export class Movers {
  constructor(mat) { this.mat = mat; this.list = []; }
  begin() { this.q = { car: [], carreata: [], bus: [], moto: [], man: [], train: [], puff: [] }; }
  add(k, a, b, c, e) { this.q[k].push([a, b, c, e]); }
  /** Distribui n veículos nas faixas sem que dois ocupem o mesmo lugar em nenhum instante do ciclo. */
  traffic(lanes, n, mix, look, F, seed = 5) {
    if (!lanes.length) return; const r = rng(seed), S = 110, W = 176, C = 2.5, occ = OCC.fill(0), cells = new Int32Array(S), sp = 1, wsum = []; let tot = 0; for (const l of lanes) { tot += (l.w || 1) * (l.len + 40); wsum.push(tot); }
    const step = LOOP / S;
    for (let i = 0; i < n; i++) {
      const u = r(), kind = u < mix[0] ? 'bus' : u < mix[0] + mix[1] ? 'moto' : 'car', half = kind === 'bus' ? 2 : 1, cr = r(); let hit = true, l, ph;
      for (let k = 0; k < 14 && hit; k++) {
        const p = r() * tot; l = lanes[wsum.findIndex((q) => q >= p)]; ph = r() * LOOP; hit = false;
        for (let s = 0; s < S; s++) { const q = (ph + s * step) % LOOP; cells[s] = -1; if (q > l.len) continue; let x = l.x, z = l.z; if (q < l.bend) { x += l.dx * q; z += l.dz * q; } else { const e = q - l.bend; x += l.dx * l.bend - l.dz * l.turn * e; z += l.dz * l.bend + l.dx * l.turn * e; } const a = (x / C + W / 2) | 0, b = (z / C + W / 2) | 0; if (a < 2 || b < 2 || a >= W - 2 || b >= W - 2) continue; const id = s * W * W + b * W + a; cells[s] = id; if (occ[id] & (l.y > 1 ? 2 : 1)) { hit = true; break; } }
      }
      if (hit) continue; for (let s = 0; s < S; s++) if (cells[s] >= 0) for (let a = -half; a <= half; a++) for (let b = -half; b <= half; b++) occ[cells[s] + a + b * W] |= l.y > 1 ? 2 : 1;
      const paint = kind === 'bus' ? (cr < 0.35 + F * 0.4 ? look[0] : cr < 0.7 ? '#c9b26a' : '#7fa0b0') : cr < F * 0.12 ? look[1] : CARS[(cr * 97 | 0) % 10]; this.add(kind, [l.x, l.z, l.dx, l.dz], [LOOP, SPEED * sp, ph, 0], paint, [l.len, l.y || -0.08, l.bend, l.turn]);
    }
  }
  walkers(paths, n, look, F, seed = 9) { if (!paths.length) return; const r = rng(seed); let tot = 0; const w = paths.map((p) => (tot += p.w || 1)); for (let i = 0; i < n; i++) { const u = r() * tot, p = paths[w.findIndex((q) => q >= u)], f = r(), o = (r() - 0.5) * 0.9, dx = p.x1 - p.x0, dz = p.z1 - p.z0, L = Math.hypot(dx, dz) || 1; this.add('man', [p.x0 - dz / L * o, p.z0 + dx / L * o, dx / L, dz / L], [L, 0.8 + r() * 0.7, r() * L * 2, 1], f < 0.08 + F * 0.6 ? look[f * 50 & 1] : WEAR[r() * 8 | 0], [0, 0, 0, 0]); } }
  stills(list, look, F) { for (let i = 0; i < list.length; i += 4) { const a = list[i + 2]; this.add('man', [list[i], list[i + 1], Math.sin(a), Math.cos(a)], [1, 0, i * 0.37 + 0.2, 3], (i / 4) % 5 < F * 5 ? look[(i >> 2) & 1] : WEAR[(i >> 2) % 8], [0, list[i + 3], 0, 0]); } }
  smoke(list) { for (let i = 0; i < list.length; i += 3) for (let k = 0; k < 4; k++) this.add('puff', [list[i], list[i + 2], 1, 0], [5, 0.16, k / 4 + i * 0.13, 2], '#ffffff', [0, list[i + 1], 0, 0]); }
  end(parent) {
    this.clear();
    for (const [k, L] of Object.entries(this.q)) {
      if (!L.length) continue; const src = model(k), g = new THREE.InstancedBufferGeometry(); for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index); g.instanceCount = L.length; const n = L.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), D = new Float32Array(n * 3), E = new Float32Array(n * 4);
      L.forEach(([a, b, c, e], i) => { A.set(a, i * 4); B.set(b, i * 4); const q = col(c); D.set([q[0] * q[0], q[1] * q[1], q[2] * q[2]], i * 3); E.set(e, i * 4); });
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(D, 3)); g.setAttribute('iE', new THREE.InstancedBufferAttribute(E, 4));
      const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.name = 'city-' + k; parent.add(m); this.list.push(m);
    }
  }
  clear() { for (const m of this.list) { m.geometry.dispose(); m.removeFromParent(); } this.list = []; }
}
export function disposeModels() { for (const k in base) { base[k].dispose(); delete base[k]; } }
