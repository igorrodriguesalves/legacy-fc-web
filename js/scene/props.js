// Peças pequenas reaproveitadas: postes, carros, traves, bancos, pictogramas, figuras.
import { shade, rectPoly, circlePoly, C, mix, lum } from './geo.js';

export const INK = '#2a3238', CREAM = '#f4ead9', STEEL = '#c9d1d6', CONC = '#cdc6b9', WHITE = '#f8f6f0';
/** Tinta legível sobre uma cor. */
export const inkOn = (c) => (lum(c) > 0.35 ? '#20303a' : '#ffffff');
/** Evita cores tão claras/escuras que o volume some. */
export const solid = (c) => { const l = lum(c); return l > 0.85 ? mix(c, '#cfd6dc', 0.35) : l < 0.02 ? mix(c, '#39424c', 0.45) : C(c); };

export const ICONS = {
  gym: ['0100010', '1100011', '1100011', '1111111', '1100011', '1100011', '0100010'],
  medical: ['0011100', '0011100', '1111111', '1111111', '1111111', '0011100', '0011100'],
  pitch: ['0001000', '0001000', '0011100', '0011100', '0111110', '0111110', '1111111'],
  academy: ['0001000', '0011100', '1111111', '0111110', '0011100', '0110110', '1100011'],
  store: ['0110110', '1111111', '1111111', '0111110', '0111110', '0111110', '0111110'],
  office: ['1111110', '1111110', '1111110', '1000000', '1000000', '1000000', '1000000'],
  stadium: ['0011100', '0100010', '1010101', '1001001', '1010101', '0100010', '0011100'],
}
/** Anota onde fica a luz (0 poste, 1 refletor), no espaço do construtor: de noite sky-lamps.js acende o halo e a poça de luz ali. */
function note(b, x, y, z, kind) { const e = b.m.elements; (b.lights ||= []).push([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], kind]); }
export function lamp(b, x, z, h = 3.6, ry = 0) {
  b.push(x, 0, z, ry); b.cyl(0, 0, 0, 0.2, 0.12, 0.3, INK, { seg: 6 }); b.limb([0, 0, 0], [0, h, 0], 0.07, 0.05, INK, 4); b.limb([0, h, 0], [0.7, h + 0.25, 0], 0.05, 0.05, INK, 4);
  b.box(0.8, h + 0.12, 0, 0.7, 0.12, 0.3, INK, { r: 0 }); b.box(0.8, h + 0.05, 0, 0.55, 0.08, 0.22, '#ffe9b0', { r: 0, mat: 'glow' }); note(b, 0.8, h, 0, 0); b.pop();
}
export function bench(b, x, z, ry = 0) { b.at(x, 0, z, ry, () => { for (const i of [0, 1, 2]) b.box(0, 0.42, -0.18 + i * 0.2, 1.7, 0.08, 0.16, '#a8703f', { r: 0 }); b.box(0, 0.7, -0.32, 1.7, 0.32, 0.08, '#a8703f', { r: 0 }); for (const s of [-0.65, 0.65]) b.box(s, 0, 0, 0.1, 0.42, 0.5, INK, { r: 0 }); }); }

export function car(b, x, z, ry, col, pane = 'glass') {
  b.push(x, 0, z, ry);
  b.prism(rectPoly(0, 0, 3.1, 1.45, 0.25), 0.28, 0.85, col, { bevel: 0.12, ao: 0.3 });
  b.push(-0.15, 0.85, 0);
  b.prism(rectPoly(0, 0, 1.8, 1.3, 0.2), 0, 0.52, '#24404f', { taper: 0.2, ao: 0, mat: pane, top: col }); b.pop();
  for (const i of [-1, 1]) for (const j of [-1, 1]) { b.push(i * 0.95, 0.3, j * 0.66, 0, Math.PI / 2); b.cyl(0, -0.12, 0, 0.3, 0.3, 0.24, '#23282c', { seg: 9, top: '#23282c' }); b.cyl(0, j > 0 ? 0.12 : -0.14, 0, 0.15, 0.15, 0.02, STEEL, { seg: 7 }); b.pop(); }
  for (const j of [-0.45, 0.45]) { b.box(1.54, 0.5, j, 0.06, 0.16, 0.3, '#fff3c4', { r: 0, mat: 'glow' }); b.box(-1.54, 0.5, j, 0.06, 0.16, 0.3, '#d8402f', { r: 0 }); }
  b.pop();
}
export function bus(b, x, z, ry, c1, c2) {
  b.push(x, 0, z, ry);
  b.prism(rectPoly(0, 0, 7, 2, 0.3), 0.35, 2.5, c1, { bevel: 0.2, ao: 0.2, top: WHITE });
  b.box(0, 0.7, 0, 7.06, 0.28, 2.06, c2, { r: 0 });
  for (const s of [0, Math.PI]) b.at(0, 0, 0, s, () => { for (let i = 0; i < 6; i++) b.quad([-3 + i, 1.3, 1.02], [-2.1 + i, 1.3, 1.02], [-2.1 + i, 2.1, 1.02], [-3 + i, 2.1, 1.02], '#23475a', 'glass', '#9fd0e0'); });
  b.quad([3.52, 1.05, -0.8], [3.52, 1.05, 0.8], [3.52, 2.15, 0.8], [3.52, 2.15, -0.8], '#23475a', 'glass', '#9fd0e0');
  for (const i of [-2.2, 2.2]) for (const j of [-0.95, 0.95]) { b.push(i, 0.42, j, 0, Math.PI / 2); b.cyl(0, -0.12, 0, 0.42, 0.42, 0.24, '#23282c', { seg: 10 }); b.pop(); }
  b.pop();
}
/** Trave com rede. Abertura voltada para -x local quando ry=0 (gol à direita). */
export function goal(b, x, z, ry, w = 5, h = 2, d = 1.5, o = {}) {
  const { col = '#ffffff', r = 0.09, net = true, y = 0.05, wonky = 0 } = o, a = w / 2;
  b.push(x, y, z, ry);
  b.limb([0, 0, -a], [wonky * 0.2, h, -a + wonky * 0.15], r, r, col, 6); b.limb([0, 0, a], [-wonky * 0.15, h - wonky * 0.12, a + wonky * 0.2], r, r, col, 6); b.limb([wonky * 0.2, h, -a - 0.1], [-wonky * 0.15, h - wonky * 0.12, a + 0.1 + wonky * 0.2], r, r, col, 6);
  if (net) {
    const s = r * 0.5, t = d * 0.45; for (const q of [-a, a]) { b.limb([0, h, q], [t, h, q], s, s, STEEL, 4); b.limb([t, h, q], [d, 0, q], s, s, STEEL, 4); }
    b.net([0, h, -a], [0, h, a], [t, h, a], [t, h, -a]); b.net([d, 0, -a], [d, 0, a], [t, h, a], [t, h, -a]);
    for (const q of [-a, a]) b.net([0, 0, q], [d, 0, q], [t, h, q], [0, h, q]);
  }
  b.pop();
}
/** Torre de refletor voltada para +z local. */
export function flood(b, x, z, h, ry, n = 4, m = 3) {
  b.push(x, 0, z, ry); b.box(0, 0, 0, 1.1, 0.5, 1.1, CONC);
  const s = 0.34; for (const i of [-s, s]) for (const j of [-s, s]) b.limb([i, 0, j], [i * 0.5, h, j * 0.5], 0.07, 0.05, STEEL, 4);
  const N = Math.round(h / 1.4); for (let k = 0; k < N; k++) { const f = (q) => s * (1 - 0.5 * q / N), y0 = k / N * h, y1 = (k + 1) / N * h, p = f(k), q = f(k + 1), sg = k % 2 ? 1 : -1; b.limb([-p * sg, y0, p], [q * sg, y1, q], 0.035, 0.035, STEEL, 3); b.limb([p, y0, -p * sg], [q, y1, q * sg], 0.035, 0.035, STEEL, 3); }
  b.push(0, h, 0.2, 0, 0.32); const w = n * 0.62, H = m * 0.62; b.box(0, -0.1, 0, w + 0.2, H + 0.2, 0.18, INK, { r: 0 });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { b.push((i + 0.5) * 0.62 - w / 2, (j + 0.5) * 0.62, 0.09, 0, Math.PI / 2); b.cyl(0, 0, 0, 0.2, 0.26, 0.1, '#ffffff', { seg: 8, mat: 'glow', top: '#fff6d6' }); b.pop(); }
  note(b, 0, H * 0.5, 0.3, 1); b.pop(); b.pop();
}
/** Boneco esculpido (estátua, manequim, barreira). */
export function figure(b, col, pose = 'stand') {
  const k = pose === 'kick', hi = shade(col, 1.12);
  if (k) { b.limb([-0.12, 0, 0], [-0.08, 0.95, 0], 0.13, 0.17, col, 7); b.limb([0.14, 0.95, 0], [0.4, 0.6, 0.35], 0.17, 0.13, col, 7); b.limb([0.4, 0.6, 0.35], [0.3, 0.35, 0.95], 0.12, 0.09, col, 7); b.limb([0.3, 0.35, 0.95], [0.32, 0.5, 1.2], 0.1, 0.07, col, 6); b.limb([-0.12, 0.06, -0.08], [-0.12, 0.05, 0.28], 0.1, 0.07, col, 6); } else for (const s of [-0.15, 0.15]) { b.limb([s, 0, 0], [s, 0.95, 0], 0.11, 0.16, col, 7); b.limb([s, 0.05, -0.08], [s, 0.05, 0.25], 0.1, 0.07, col, 6); }
  b.cyl(0, 0.88, 0, 0.3, 0.27, 0.32, shade(col, 0.92), { seg: 8 }); b.cyl(0, 1.18, 0, 0.26, 0.38, 0.55, hi, { seg: 8 }); b.cyl(0, 1.73, 0, 0.38, 0.12, 0.16, hi, { seg: 8 });
  b.cyl(0, 1.85, 0, 0.1, 0.1, 0.12, col, { seg: 6 }); b.blob(0, 2.12, 0, 0.23, col, hi, { jit: 0.03, sy: 1.15 });
  const arm = (s, e, h) => { b.limb([s * 0.34, 1.68, 0], e, 0.12, 0.09, hi, 6); b.limb(e, h, 0.09, 0.07, col, 6); };
  if (k) { arm(-1, [-0.72, 1.55, 0.1], [-1.05, 1.8, 0.2]); arm(1, [0.62, 1.4, -0.25], [0.85, 1.2, -0.6]); } else if (pose === 'cup') { arm(-1, [-0.5, 2.05, 0.05], [-0.2, 2.55, 0.05]); arm(1, [0.5, 2.05, 0.05], [0.2, 2.55, 0.05]); } else { arm(-1, [-0.48, 1.3, 0], [-0.44, 0.95, 0.06]); arm(1, [0.48, 1.3, 0], [0.44, 0.95, 0.06]); }
}
export function ball(b, x, y, z, r, col = '#ffffff') { b.blob(x, y, z, r, shade(col, 0.85), col, { jit: 0, detail: 1 }); }
/** Camisa em volume no plano z=0. */
export function jersey(b, x, y, s, c1, c2, dep = 0.35) {
  const P = [[-0.3, 1.9], [-0.55, 1.85], [-1.15, 1.35], [-0.85, 0.9], [-0.58, 1.12], [-0.58, 0], [0.58, 0], [0.58, 1.12], [0.85, 0.9], [1.15, 1.35], [0.55, 1.85], [0.3, 1.9], [0.12, 1.68], [-0.12, 1.68]];
  b.push(x, y, 0, 0, 0, 0, s); b.push(0, 0, 0, 0, Math.PI / 2);
  b.prism(P.map(([a, q]) => [a, -q]), 0, dep, c1, { ao: 0.25 });
  b.pop(); b.box(0, 0.62, dep, 1.16, 0.36, 0.06, c2, { r: 0, ao: 0 });
  for (const q of [-1, 1]) b.quad([q * 1.15, 1.35, dep + 0.02], [q * 0.85, 0.9, dep + 0.02], [q * 0.74, 1.0, dep + 0.02], [q * 1.0, 1.46, dep + 0.02], c2);
  b.pop();
}
export function planter(b, x, z, w, d, cols = ['#f2c14e', '#e85d75', '#ffffff']) {
  b.box(x, 0, z, w, 0.4, d, '#b98b62', { r: 0 }); b.flat(rectPoly(x, z, w - 0.2, d - 0.2), 0.42, '#4d7a35', 'matte');
  const n = Math.round(w * d * 2.2); for (let i = 0; i < n; i++) b.blob(x + (b.rand() - 0.5) * (w - 0.35), 0.52, z + (b.rand() - 0.5) * (d - 0.35), 0.15, '#4d7a35', cols[i % cols.length], { detail: 0 });
}
export function cone(b, x, z, s = 1) { b.push(x, 0, z, 0, 0, 0, s); b.box(0, 0, 0, 0.42, 0.06, 0.42, '#f26b21', { r: 0 }); b.cyl(0, 0.06, 0, 0.17, 0.09, 0.22, '#f26b21', { seg: 7, cap: false }); b.cyl(0, 0.28, 0, 0.09, 0.07, 0.1, '#fff', { seg: 7, cap: false }); b.cyl(0, 0.38, 0, 0.07, 0.03, 0.14, '#f26b21', { seg: 7 }); b.pop(); }
/** Linha pintada no chão entre dois pontos. */
export function line(b, x0, z0, x1, z1, w, y, col) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; b.quad([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], col, 'flat'); }
export function arc(b, x, z, r, t0, t1, w, y, col, seg = 24) { for (let i = 0; i < seg; i++) { const a = t0 + (t1 - t0) * i / seg, c = t0 + (t1 - t0) * (i + 1) / seg; const p = (t, q) => [x + Math.cos(t) * q, y, z + Math.sin(t) * q]; b.quad(p(a, r - w / 2), p(c, r - w / 2), p(c, r + w / 2), p(a, r + w / 2), col, 'flat'); } }
export function fence(b, pts, h = 1.6, o = {}) {
  const { post = STEEL, net = true, rail = post, gap = 2.6, col = '#e8eef0' } = o;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / gap));
    for (let k = 0; k <= n; k++) { const t = k / n; b.limb([x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, h, z0 + (z1 - z0) * t], 0.06, 0.06, post, 5); }
    b.limb([x0, h, z0], [x1, h, z1], 0.045, 0.045, rail, 4); if (net) b.net([x0, 0.05, z0], [x1, 0.05, z1], [x1, h, z1], [x0, h, z0], col, 0.42);
  }
}
export { circlePoly };
