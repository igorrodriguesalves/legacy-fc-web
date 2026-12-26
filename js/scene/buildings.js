// As seis obras em volta do estádio, por nível. Frente do prédio em +z local.
import { Builder, shade, rectPoly, roundRect, circlePoly } from './geo.js';
import { PLOTS } from './layout.js';
import * as far from './props.js';
import { solid, inkOn, ICONS, INK, CREAM, CONC, STEEL, WHITE, goal, flood, line, arc, fence } from './props.js';
import { KIND as K, fineMats } from './buildings-near-mat.js';
import { FineBuilder } from './buildings-near-kit.js';
import { PROPS, showcase, boot } from './buildings-near-props.js';
import { emptyLotNear, siteNear } from './buildings-near-site.js';
import { EXTRA, attachNear } from './buildings-near.js';

// A mesma planta serve às duas distâncias. Longe, `b` é o Builder de geo.js; de perto, o FineBuilder, que troca as peças pelas detalhadas (buildings-near-props.js) e entende `k`, a superfície.
const swap = (name, plain) => (b, ...a) => (b.fine ? PROPS[name](b, ...a) : plain(b, ...a)), skin = (b, k, fn) => (b.fine ? b.skin(k, fn) : fn());
const bench = swap('bench', far.bench), planter = swap('planter', far.planter), jersey = swap('jersey', far.jersey), ball = swap('ball', far.ball);

const PAVE = '#dccba8', PAVE2 = '#efe4cc', TERRA = '#c8694a', WOOD = '#b9793f', SLATE = '#46545e';
function padFar(b, w, d, z = 0, col = PAVE) { b.flat(rectPoly(0, z, w + 0.6, d + 0.6, 1), 0.07, PAVE2); b.flat(rectPoly(0, z, w, d, 0.8), 0.09, col); }
function acUnitFar(b, x, y, z) { b.box(x, y, z, 1.3, 0.75, 1, '#dfe3e4', { r: 0.06 }); b.cyl(x, y + 0.75, z, 0.36, 0.36, 0.06, '#59646b', { seg: 9 }); }
function solarFar(b, x, y, z, nx, nz) { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { b.push(x + i * 1.55, y, z + j * 1.35, 0, 0.35); b.box(0, 0.35, 0, 1.4, 0.08, 1.05, '#dfe6ea', { r: 0 }); b.quad([-0.64, 0.45, 0.47], [0.64, 0.45, 0.47], [0.64, 0.45, -0.47], [-0.64, 0.45, -0.47], '#1d3f70', 'glass', '#4d86c0'); b.pop(); } }
function hedgeFar(b, x, z, w, d) { b.prism(rectPoly(x, z, w, d, 0.15), 0, 0.75, '#4f8a3c', { bevel: 0.12, top: '#79ad4d', ao: 0.35 }); }
function signFar(b, icon, x, y, s, bg, fg) { const w = 9 * s; b.box(x, y, 0, w, w, 0.24, bg, { r: 0 }); b.push(0, 0, 0.12); b.bits(ICONS[icon], x, y + s, s, fg, 0.1); b.pop(); }

const pad = swap('pad', padFar), acUnit = swap('acUnit', acUnitFar), solar = swap('solar', solarFar), hedge = swap('hedge', hedgeFar), sign = swap('sign', signFar), rack = swap('rack', rackFar), tire = swap('tire', tireFar), ambulance = swap('ambulance', ambulanceFar);

/** cut: só o quintal (piso, plantas, piscina, campinho). Paredes e telhado saem; o interior é de life-rooms.js. */
export function gym(b, lv, { c1, c2, cut }) {
  if (lv === 1) {
    pad(b, 13, 11);
    if (!cut) b.at(0, 0, -1.2, 0, () => {
      b.box(0, 0, 0, 11, 3.6, 7, '#e9e1d3', { k: K.BLOCO }); b.roofK = K.ONDA; b.face('front', 11, 7, () => { b.win(-1.4, 0.25, 7, 2.6, { cols: 5, rows: 2, frame: INK, lit: 0.15 }); b.door(3.9, 1.3, 2.3, c1); });
      b.face('right', 11, 7, () => { for (const x of [-1.8, 1.2]) b.win(x, 1.5, 1.7, 1.2, { sill: true }); });
      // Telhado de uma água com beiral.
      b.slope([-6.2, 3.55, 4.6], [6.2, 3.55, 4.6], [6.2, 5.1, -4.2], [-6.2, 5.1, -4.2], SLATE, 7); b.quad([-6.2, 3.2, 4.6], [6.2, 3.2, 4.6], [6.2, 3.55, 4.6], [-6.2, 3.55, 4.6], c1);
      for (const s of [-1, 1]) { b.quad([s * 6.2, 3.2, 4.6], [s * 6.2, 4.75, -4.2], [s * 6.2, 5.1, -4.2], [s * 6.2, 3.55, 4.6], c1); b.quad([s * 5.5, 3.5, 3.5], [s * 5.5, 3.5, -3.5], [s * 5.5, 4.75, -3.5], [s * 5.5, 3.5, 3.5], '#e9e1d3'); }
      b.quad([-6.2, 3.2, 4.6], [6.2, 3.2, 4.6], [6.2, 4.75, -4.2], [-6.2, 4.75, -4.2], '#7d6b58');
      b.push(-3.6, 3.9, 3.4, 0, -0.17); sign(b, 'gym', 0, 0, 0.3, c1, WHITE); b.pop();
    });
    if (!cut) rack(b, 3.4, 4); tire(b, -4.6, 4.2);
  } else {
    const big = lv === 3, W = big ? 16 : 13.5, H = big ? 7.4 : 5.6, D = 7.6;
    pad(b, W + 2.6, 13.6, 0.4);
    if (!cut) b.at(-0.6, 0, -2.4, 0, () => {
      b.box(0, 0, 0, W, H, D, '#ece5d8', { k: K.REBOCO }); b.flatRoof(0, H, 0, W + 0.5, D + 0.5, c1, '#c9c3b7', 0.55);
      // Caixa de vidro de pé-direito duplo, com brises de madeira.
      b.box(big ? 1 : 0.6, 0, 1.4, W * 0.72, H - 0.7, D, INK, { r: 0.1, k: K.ACM });
      b.at(big ? 1 : 0.6, 0, 1.4 + D / 2, 0, () => { const w = W * 0.72; b.win(0, 0.2, w - 0.5, H - 1.4, { cols: big ? 9 : 7, rows: big ? 4 : 3, frame: INK, lit: 0.1 }); b.box(0, H - 0.75, 0.4, w + 0.5, 0.35, 1.3, c2, { r: 0 }); if (big) { b.box(0, H * 0.47, 0.25, w, 0.3, 0.6, WHITE, { r: 0 }); } for (let i = 0; i < 6; i++) if (!b.fine || big || i < 2 || i > 4) b.box(w / 2 - 0.35 - i * 0.42, 0.2, 0.42, 0.14, H - 1.1, 0.4, WOOD, { r: 0, k: K.TABUA }); });
      b.at((big ? 1 : 0.6) + W * 0.36, 0, 1.4, Math.PI / 2, () => b.win(0, 0.2, D - 0.8, H - 1.4, { cols: 5, rows: big ? 4 : 3, frame: INK, lit: 0.1 }));
      b.face('left', W, D, () => { for (const x of [-2, 1.4]) b.win(x, H - 2.6, 2, 1.3, {}); });
      b.at(-W / 2 + 1.5, 0, D / 2 + 0.02, 0, () => sign(b, 'gym', 0, H - 3.6, 0.3, c1, WHITE));
      acUnit(b, -W / 2 + 2, H + 0.1, -2); acUnit(b, -W / 2 + 4, H + 0.1, -2); solar(b, big ? -1 : 0, H + 0.1, -1.6, big ? 5 : 3, 2);
    });
    if (!cut) rack(b, W / 2 - 2.2, 5.4); tire(b, W / 2 - 4.7, 5.5);
    if (big) { // piscina de recuperação
      b.box(-4.4, 0, 5.2, 8, 0.32, 3, WHITE, { r: 0.1, k: K.AZULEJO }); skin(b, K.AGUA, () => b.quad([-8.1, 0.34, 6.4], [-0.7, 0.34, 6.4], [-0.7, 0.34, 4], [-8.1, 0.34, 4], '#38b6d6', 'glass', '#8fe3ee')); for (const z of [4.8, 5.6]) line(b, -8, z, -0.8, z, 0.09, 0.36, '#f2c14e');
      if (!b.fine) for (const x of [-7, -5.2]) { b.push(x, 0.3, 7.2, 0.1, -0.12); b.box(0, 0, 0, 0.7, 0.12, 1.4, c2, { r: 0 }); b.pop(); }
    }
  }
}
function rackFar(b, x, z) { b.at(x, 0, z, 0, () => { for (const i of [-1.2, 0, 1.2]) { for (const j of [-0.5, 0.5]) b.limb([i, 0, j], [i, 2.1, j], 0.06, 0.06, '#e0592a', 5); b.limb([i, 2.1, -0.5], [i, 2.1, 0.5], 0.05, 0.05, '#e0592a', 5); } for (const j of [-0.5, 0.5]) b.limb([-1.2, 2.1, j], [1.2, 2.1, j], 0.05, 0.05, '#e0592a', 5); b.push(0, 0.6, 0.9, 0, 0, Math.PI / 2); b.cyl(0, -1, 0, 0.04, 0.04, 2, STEEL, { seg: 5 }); for (const s of [-0.95, 0.8]) b.cyl(0, s, 0, 0.36, 0.36, 0.15, INK, { seg: 10 }); b.pop(); }); }
function tireFar(b, x, z) { b.cyl(x, 0.08, z, 0.75, 0.75, 0.4, '#30363a', { seg: 11, top: '#3d4448' }); b.cyl(x, 0.1, z, 0.36, 0.36, 0.4, '#1c2023', { seg: 9 }); }

const cross = (b, x, y, s, col, dep = 0.2, mat) => { b.box(x, y, dep / 2, s, s * 0.34, dep, col, { r: 0, ao: 0, mat }); b.box(x, y - s * 0.33, dep / 2, s * 0.34, s, dep, col, { r: 0, ao: 0, mat }); };
const RED = '#e0453c', MINT = '#58b8a4';
export function medical(b, lv, { cut } = {}) {
  if (lv === 1) {
    pad(b, 11.5, 10.5); if (!cut) b.at(0, 0, -1.2, 0, () => {
      b.box(0, 0, 0, 9, 3.2, 6, '#f7f6f1', { k: K.REBOCO }); b.box(0, 0, 0, 9.1, 0.7, 6.1, MINT, { r: 0.16, k: K.AZULEJO, ledge: 0.05 }); b.hip(0, 3.2, 0, 9, 6, 1.7, '#5aa595');
      b.face('front', 9, 6, () => { b.door(0, 1.7, 2.3, '#8fd0c2'); for (const x of [-2.9, 2.9]) b.win(x, 1.1, 1.7, 1.3, { cols: 2, sill: true, lit: 0.3 }); b.box(0, 2.6, 0.8, 3, 0.2, 1.8, WHITE, { r: 0 }); for (const x of [-1.3, 1.3]) b.limb([x, 0, 1.5], [x, 2.6, 1.5], 0.08, 0.08, WHITE, 6); });
      b.face('right', 9, 6, () => { for (const x of [-1.3, 1.3]) b.win(x, 1.1, 1.3, 1.3, { sill: true }); });
      b.push(0, 3.5, 3.6); b.cyl(0, 0, -0.1, 0.1, 0.1, 0.8, STEEL); b.push(0, 1.7, -0.1); b.push(0, 0, 0, 0, Math.PI / 2); b.cyl(0, -0.1, 0, 1.15, 1.15, 0.22, WHITE, { seg: 16 }); b.pop(); b.push(0, 0, 0.1); cross(b, 0, -0.24, 1.4, RED, 0.12); b.pop(); b.pop(); b.pop();
    });
    planter(b, -3.6, 3.6, 2.6, 0.8); planter(b, 3.6, 3.6, 2.6, 0.8);
  } else {
    const big = lv === 3, H = big ? 6.6 : 3.8, W = big ? 12.6 : 12;
    pad(b, 14.4, 12.6, 0.2); if (!cut) b.at(0, 0, -2, 0, () => {
      b.prism(roundRect(0, 0, W, 7, big ? 1.4 : 0.5, b.fine ? 7 : 4), 0, H, '#f7f6f1', { k: K.REBOCO }); const band = (y, h, c, m, hi) => { const p = roundRect(0, 0, W + 0.12, 7.12, big ? 1.4 : 0.5, 4); for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; b.quad([p[i][0], y, p[i][1]], [p[j][0], y, p[j][1]], [p[j][0], y + h, p[j][1]], [p[i][0], y + h, p[i][1]], c, m, hi); } };
      const L = big ? [0.9, 4.1] : [1.1]; if (b.fine) clinicWindows(b, W, H, big, L, band); else for (const y of L) { band(y, 1.55, '#22697c', 'glass', '#86c6d2'); band(y - 0.18, 0.18, MINT); for (let i = 0; i < 9; i++) b.box(-W / 2 + 1.2 + i * (W - 2.4) / 8, y, 0, 0.14, 1.55, 7.3, WHITE, { r: 0 }); }
      b.prism(roundRect(0, 0, W + 0.5, 7.5, big ? 1.5 : 0.6, 4), H, H + 0.45, MINT, { top: WHITE, bevel: 0.1 });
      // Cruz grande no telhado, legível de cima.
      b.at(big ? 2.6 : 2.8, H + 0.46, 0, 0, () => { b.flat(circlePoly(0, 0, 2.7, 24), 0.01, '#e8efec', 'matte'); b.box(0, 0, 0, 3.6, 0.3, 1.2, RED, { r: 0 }); b.box(0, 0, 0, 1.2, 0.302, 3.6, RED, { r: 0 }); });
      acUnit(b, -3.6, H + 0.45, -1.6); acUnit(b, -3.6, H + 0.45, 0.4);
      b.at(-3.2, 0, 3.5, 0, () => { if (b.fine) { b.win(-1.2, 0.05, 0.62, 2.3, { frame: WHITE, cover: '' }); b.win(1.2, 0.05, 0.62, 2.3, { frame: WHITE, cover: '' }); b.door(0, 1.7, 2.4, WHITE, { glass: 1, frame: '#e4e8e9', trim: null, lamp: 0, mat: 0 }); } else b.win(0, 0.05, 3.2, 2.5, { cols: 3, rows: 1, frame: WHITE, lit: 0.4 }); b.box(0, 2.75, 1.3, 4.6, 0.35, 2.9, RED); for (const x of [-2, 2]) b.limb([x, 0, 2.4], [x, 2.8, 2.4], 0.11, 0.11, WHITE, 6); b.box(0, 3.1, 1.3, 2, 0.06, 0.66, WHITE, { r: 0 }); b.box(0, 3.1, 1.3, 0.66, 0.062, 2, WHITE, { r: 0 }); });
    });
    if (!cut) { b.push(3.4, 0.05, 4.2, 0.12); ambulance(b); b.pop(); } planter(b, -5.4, 5.2, 2.2, 0.8, ['#ffffff', '#8fd0c2', '#e85d75']);
  }
}
/** Janelas em fita da clínica: caixilho por trecho, persiana em alturas diferentes e vidro curvo na esquina. */
function clinicWindows(b, W, H, big, L, band) {
  const r = big ? 1.4 : 0.5, x1 = W / 2 - r - 0.1; for (const y of L) { const low = y < 2, x0 = low ? -1.25 : -x1, n = low ? 2 : 3, w = (x1 - x0) / n; b.at(0, 0, 3.5, 0, () => { for (let i = 0; i < n; i++) b.win(x0 + (i + 0.5) * w, y - 0.12, w - 0.22, 1.55, { cols: 3, frame: WHITE, cover: ['p', '', 'p'][(i + (low ? 0 : 1)) % 3], lit: 0.06 }); }); b.at(W / 2, 0, 0, Math.PI / 2, () => { for (const s of [-1, 1]) b.win(s * (3.5 - r - 0.05) / 2, y - 0.12, 3.5 - r - 0.32, 1.55, { cols: 2, frame: WHITE, cover: s > 0 ? 'p' : '', trim: WHITE }); }); band(y - 0.2, 0.12, MINT); band(y + 1.58, 0.06, '#e4dac8');
    if (big) for (const [cx, cz, a0] of [[W / 2 - r, 3.5 - r, 0], [-W / 2 + r, 3.5 - r, Math.PI / 2]]) { const S = 7, R = r + 0.02; b.skin(K.VIDRO, () => { for (let i = 0; i < S; i++) { const p = (k) => { const t = a0 + k / S * Math.PI / 2; return [cx + Math.cos(t) * R, cz + Math.sin(t) * R]; }, a = p(i), c = p(i + 1); b.quad([c[0], y, c[1]], [a[0], y, a[1]], [a[0], y + 1.55, a[1]], [c[0], y + 1.55, c[1]], '#1f5a6c', 'matte', '#7fb9c6'); } }); for (let i = 0; i <= S; i++) { const t = a0 + i / S * Math.PI / 2; if (i % 2 === 0) b.limb([cx + Math.cos(t) * R, y, cz + Math.sin(t) * R], [cx + Math.cos(t) * R, y + 1.55, cz + Math.sin(t) * R], 0.03, 0.03, WHITE, 6); } } }
}
function ambulanceFar(b) {
  b.prism(rectPoly(-0.5, 0, 3, 1.7, 0.12), 0.35, 2.05, WHITE, { bevel: 0.1 }); b.prism(rectPoly(1.55, 0, 1.3, 1.6, 0.15), 0.35, 1.05, WHITE, { bevel: 0.08 }); b.prism(rectPoly(1.35, 0, 1, 1.5, 0.12), 1.0, 1.75, '#2d5566', { taper: 0.14, mat: 'glass', top: WHITE, ao: 0 });
  b.box(-0.5, 0.95, 0, 3.05, 0.26, 1.74, RED, { r: 0 }); b.at(-0.6, 0, 0.88, 0, () => cross(b, 0, 1.45, 0.62, RED, 0.03)); b.box(-0.5, 2.06, 0, 1, 0.05, 0.32, RED, { r: 0 }); b.box(-0.5, 2.06, 0, 0.32, 0.055, 1, RED, { r: 0 });
  for (const j of [-0.4, 0.4]) b.box(0.75, 2.05, j, 0.24, 0.2, 0.4, '#3aa0ff', { r: 0, mat: 'glow' });
  for (const i of [-1.3, 1.4]) for (const j of [-0.78, 0.78]) { b.push(i, 0.36, j, 0, Math.PI / 2); b.cyl(0, -0.1, 0, 0.36, 0.36, 0.2, '#23282c', { seg: 10 }); b.pop(); }
}

function miniPitch(b, x, z, w, d, g1, g2, o = {}) {
  b.push(x, 0, z); skin(b, o.border ? K.CARPETE : K.GRAMA, () => { b.flat(rectPoly(0, 0, w + 0.9, d + 0.9), 0.07, o.border || '#9bb35a'); const n = 6; for (let i = 0; i < n; i++) b.flat(rectPoly(-w / 2 + (i + 0.5) * w / n, 0, w / n, d), 0.1, i % 2 ? g1 : g2); });
  const y = 0.13, L = '#f7faf0', a = w / 2 - 0.25, c = d / 2 - 0.25; line(b, -a, -c, a, -c, 0.13, y, L); line(b, -a, c, a, c, 0.13, y, L); line(b, -a, -c, -a, c, 0.13, y, L); line(b, a, -c, a, c, 0.13, y, L); line(b, 0, -c, 0, c, 0.13, y, L); arc(b, 0, 0, d * 0.17, 0, 6.2832, 0.13, y, L, 18);
  for (const s of [-1, 1]) { arc(b, s * a, 0, d * 0.25, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, 0.13, y, L, 10); goal(b, s * a, 0, s > 0 ? 0 : Math.PI, 2.2, 1.25, 0.8, { r: 0.07, col: o.goal || '#ffffff' }); } b.pop();
}
export function academy(b, lv, { c1, c2, cut }) {
  const house = (x, z, w, d, h, r, ry = 0) => b.at(x, 0, z, ry, () => { b.box(0, 0, 0, w, h, d, '#fbeed6', { k: K.REBOCO }); b.box(0, 0, 0, w + 0.1, 0.55, d + 0.1, TERRA, { r: 0.16, k: K.REBOCO, ledge: 0.05 }); b.gable(0, h, 0, w, d, r, TERRA, '#fbeed6'); });
  if (lv === 1) {
    if (!cut) { house(-3.4, -4.6, 9, 5.4, 2.8, 2.2);
    b.at(-3.4, 0, -1.9, 0, () => { b.door(0.2, 1.2, 2.1, c1); b.win(-2.7, 1, 1.6, 1.2, { cols: 2, sill: true, lit: 0.4 }); b.win(2.9, 1, 1.6, 1.2, { cols: 2, sill: true, lit: 0.4 }); });
    b.at(1.1, 0, -4.6, Math.PI / 2, () => b.win(0, 1, 1.5, 1.2, { sill: true })); b.box(-6, 3.6, -5.6, 0.8, 2, 0.8, '#d9a27f', { r: 0, k: K.TIJOLO }); b.box(-6, 5.5, -5.6, 1, 0.2, 1, CREAM, { r: 0 }); }
    if (!cut) b.pole(3.4, 0, -3.4, 5.2, 1.7, 1.05, [c1, c2]); bench(b, 6.4, -2.4, 0); b.at(6.4, 0, -5, 0, () => sign(b, 'academy', 0, 0.9, 0.2, c1, c2)); b.limb([6.4, 0, -5], [6.4, 1, -5], 0.1, 0.1, INK);
    miniPitch(b, 0, 3.6, 14.5, 7.4, '#8fae4c', '#86a446');
  } else if (lv === 2) {
    if (!cut) { house(-3, -5.4, 13, 5.2, 4.4, 2.2); house(5.6, -4.2, 6.2, 4.8, 3.6, 2.4, Math.PI / 2);
    b.at(-3, 0, -2.8, 0, () => { b.door(1.2, 1.5, 2.2, c1); for (const x of [-4.8, -2, 3.7]) for (const y of [0.75, 2.75]) b.win(x, y, 1.4, 1, { cols: 2, sill: true, lit: 0.3 }); b.win(1.2, 2.8, 1.4, 1, { cols: 2, sill: true }); b.awning(1.2, 2.72, 2.6, 1, c1, WHITE, 0.4); });
    b.at(5.6, 0, -1.1, 0, () => { b.win(0, 0.5, 2.6, 2.1, { cols: 3, rows: 2, lit: 0.3 }); b.push(0, 0, 0.05); sign(b, 'academy', 0, 3.3, 0.17, c1, c2); b.pop(); }); b.at(8, 0, -4.2, Math.PI / 2, () => { for (const x of [-1.5, 1.5]) b.win(x, 1.2, 1.3, 1.2, { sill: true }); }); }
    if (!cut) b.pole(-10, 0, -2, 6.2, 1.8, 1.1, [c1, c2]);
    miniPitch(b, 0, 4, 17, 7.4, '#69ab45', '#5f9f3e'); fence(b, [[-9.2, 0], [-9.2, 8.1], [9.2, 8.1], [9.2, 0]], 1.3, { post: WHITE });
  } else {
    pad(b, 21.4, 8, -4.2);
    if (!cut) { b.box(0, 0, -5.6, 19, 6, 5, '#fbeed6', { k: K.REBOCO }); b.flatRoof(0, 6, -5.6, 19.6, 5.6, c1, '#cfc8bb', 0.5); b.box(-7, 0, -4.2, 5.4, 7.4, 6, TERRA, { k: K.TIJOLO }); b.flatRoof(-7, 7.4, -4.2, 5.8, 6.4, WHITE, '#cfc8bb', 0.4);
    b.at(1.8, 0, -3.1, 0, () => { for (let i = 0; i < 5; i++) for (const y of [0.7, 3.5]) if (!(i === 1 && y < 1)) b.win(-4.4 + i * 2.75, y, 2, 1.7, { cols: 2, frame: WHITE, lit: 0.25 }); b.box(0.6, 2.85, 0.35, 14, 0.25, 0.8, c2, { r: 0 }); b.door(-1.65, 1.8, 2.3, c1); });
    b.at(-7, 0, -1.2, 0, () => { b.win(0, 0.3, 3.8, 3, { cols: 4, rows: 2, frame: INK, lit: 0.3 }); sign(b, 'academy', 0, 4.1, 0.3, c1, c2); });
    b.at(9.5, 0, -5.6, Math.PI / 2, () => { for (const y of [0.9, 3.6]) for (const x of [-1.3, 1.3]) b.win(x, y, 1.6, 1.4, {}); }); solar(b, -2, 6.1, -6.4, 6, 2); }
    if (!cut) b.pole(10.4, 0, -1.6, 7, 2, 1.2, [c1, c2]); miniPitch(b, 0, 4.3, 18, 7.2, '#2f8f86', '#2a837b', { border: '#c9674a', goal: c2 }); fence(b, [[-9.9, 0.2], [-9.9, 8.5], [9.9, 8.5], [9.9, 0.2]], 1.5, { post: INK });
    for (const s of [-1, 1]) flood(b, s * 10.4, 8.8, 5.2, s > 0 ? -2.6 : 2.6, 2, 2);
  }
}

/** Balcão da lojinha: o vão aberto, com prateleira, camisas no varão e o que vende em cima da tábua. */
function counter(b, c1, c2) {
  const x = -0.9, F = b.open(x, 1.05, 4, 1.45) ?? 0; b.quad([x - 2, 1.05, -0.9], [x + 2, 1.05, -0.9], [x + 2, 2.5, -0.9], [x - 2, 2.5, -0.9], '#6b4a30', 'matte', '#a8784c'); b.reveal(x, 1.05, 4, 1.45, F, -0.9, '#d9c29a', '#a8703f'); b.skin(K.RIPA, () => { b.box(x, 1.72, -0.76, 3.9, 0.05, 0.28, WOOD, { r: 0 }); }); for (let i = 0; i < 9; i++) { const X = x - 1.75 + i * 0.44; if (i % 3 === 1) PROPS.ball(b, X, 1.9, -0.76, 0.12); else if (i % 3 === 2) { b.cyl(X, 1.77, -0.76, 0.05, 0.06, 0.16, i % 2 ? c1 : c2); b.cyl(X + 0.13, 1.77, -0.76, 0.05, 0.06, 0.16, WHITE); } else b.box(X, 1.77, -0.76, 0.3, 0.12, 0.2, i % 2 ? c2 : c1, { r: 0 }); }
  b.limb([x - 1.9, 2.36, -0.3], [x + 1.9, 2.36, -0.3], 0.018, 0.018, STEEL, 7); for (let i = 0; i < 5; i++) { b.push(x - 1.5 + i * 0.75, 1.52, -0.34, (i - 2) * 0.06); jersey(b, 0, 0, 0.42, i % 2 ? c2 : c1, i % 2 ? c1 : c2, 0.2); b.pop(); } for (let i = 0; i < 4; i++) { const X = x - 1.55 + i * 1.02; if (i === 2) { b.box(X, 1.06, 0.3, 0.42, 0.14, 0.3, '#23282c', { r: 0 }); b.push(X, 1.2, 0.26, 0, -0.5); b.print('caixa', [], 0, 0, 0.36, 0.22, { z: 0.03, frame: '#23282c', t: 0.03 }); b.pop(); } else if (i === 1) boot(b, X, 1.06, 0.32, 1.1, '#d0352a'); else b.box(X, 1.06, 0.32, 0.36, 0.05 + i * 0.02, 0.3, i ? c2 : c1, { r: 0 }); b.push(X + 0.34, 1.06, 0.52, 0, -0.3); b.print('preco', [['R$ 15', 'R$ 79', 'R$ 49', 'R$ 25'][i]], 0, 0, 0.24, 0.16, { z: 0.01 }); b.pop(); }
}
export function store(b, lv, { c1, c2, cut }) {
  const win = (x, w, h, s) => { if (b.fine) { for (let i = Math.round(w / 1.3) * 2; i > 0; i--) b.rand(); showcase(b, x, w, h, s, { c1, c2 }); return; } b.win(x, 0.35, w, h, { cols: Math.round(w / 1.3), frame: INK, lo: '#7a5330', hi: '#ffe3a4' }); for (let i = 0; i < s; i++) { b.push(x + (i - (s - 1) / 2) * w / s, 0.55, 0.16); jersey(b, 0, 0, Math.min(0.9, h / 2.6), i % 2 ? c2 : c1, i % 2 ? c1 : c2, 0.12); b.pop(); } };
  if (lv === 1) {
    pad(b, 10, 9); if (!cut) b.at(0, 0, -1, 0, () => {
      b.box(0, 0, 0, 7, 3, 5, CREAM, { k: K.REBOCO }); b.box(0, 0, 0, 7.1, 0.8, 5.1, c1, { r: 0.16, k: K.REBOCO, ledge: 0.05 }); b.flatRoof(0, 3, 0, 7.6, 5.6, c1, '#cfc8bb', 0.5);
      b.face('front', 7, 5, () => { if (b.fine) counter(b, c1, c2); else b.box(-0.9, 1, 0.02, 4, 1.5, 0.1, '#5a3b26', { r: 0 }); b.box(-0.9, 0.9, 0.3, 4.4, 0.16, 0.7, WOOD, { r: 0, k: K.RIPA }); for (let i = 0; i < (b.fine ? 0 : 3); i++) { b.push(-2.2 + i * 1.3, 1.25, 0.1); jersey(b, 0, 0, 0.55, i % 2 ? c2 : c1, i % 2 ? c1 : c2, 0.1); b.pop(); } b.awning(-0.9, 3, 5, 1.7, c1, '#fff8ea', 0.62); b.door(2.6, 1.1, 2.1, c2); });
      b.face('right', 7, 5, () => b.win(0, 1.1, 2.2, 1.2, { cols: 2, sill: true, lit: 0.5 }));
      b.push(-0.9, 3.5, 1.9); b.box(0, 0, -0.3, 3.8, 1.5, 0.24, WHITE, { r: 0 }); b.push(0, 0, -0.18); b.text('LOJA', 0, 0.28, 0.2, c1, 0.12); b.pop(); b.pop();
    });
    planter(b, 3.6, 3.2, 1.8, 0.8); bench(b, -3.4, 3.4, 0);
  } else if (lv === 2) {
    pad(b, 15, 11.5); if (!cut) b.at(0, 0, -1.4, 0, () => {
      b.box(0, 0, 0, 12, 4, 7, CREAM, { k: K.REBOCO }); b.flatRoof(0, 4, 0, 12.6, 7.6, c1, '#cfc8bb', 0.65); b.box(0, 0, 0, 12.1, 0.4, 7.1, SLATE, { r: 0.16, k: K.AZULEJO, ledge: 0.05 });
      b.face('front', 12, 7, () => { win(-3.5, 3.9, 2.2, 3); win(3.5, 3.9, 2.2, 3); if (b.fine) { for (let i = 0; i < 4; i++) b.rand(); b.door(0, 1.8, 2.5, c2, { glass: 1, frame: c2, trim: null, lamp: 0 }); } else b.win(0, 0.05, 1.8, 2.5, { cols: 2, frame: c2, lit: 1 }); b.awning(-3.5, 3.55, 4.6, 1.5, c1, '#fff8ea', 0.7); b.awning(3.5, 3.55, 4.6, 1.5, c1, '#fff8ea', 0.7); b.box(0, 3, 0.7, 2.4, 0.25, 1.5, c2, { r: 0 }); });
      b.face('right', 12, 7, () => { if (b.fine) showcase(b, 0, 4.4, 1.9, 4, { c1: c2, c2: c1 }, 0.6); else b.win(0, 0.6, 4.4, 1.9, { cols: 4, frame: INK, lo: '#7a5330', hi: '#ffe3a4' }); b.awning(0, 3.4, 5, 1.2, c1, '#fff8ea', 0.6); });
      b.push(0, 4.6, 3); b.box(0, 0, -0.2, 6.2, 1.75, 0.3, c1, { r: 0 }); b.push(0, 0, -0.05); b.text('LOJA', 0, 0.35, 0.24, WHITE, 0.14); b.pop(); b.pop();
      b.push(-3.4, 4.2, -0.9, 0.12, -0.32); jersey(b, 0, 0, 1.3, c1, c2, 0.5); b.pop(); acUnit(b, 4, 4.1, -2);
    });
    planter(b, -6.2, 4.4, 1.8, 0.8); planter(b, 6.2, 4.4, 1.8, 0.8); bench(b, 0, 4.6, 0);
  } else {
    pad(b, 18, 13); if (!cut) b.at(0, 0, -1.6, 0, () => {
      b.box(0, 0, -0.4, 15.5, 6.6, 7.6, CREAM, { k: K.REBOCO }); b.flatRoof(0, 6.6, -0.4, 16, 8.1, c1, '#cfc8bb', 0.6); b.prism(rectPoly(4.6, 0.9, 6.8, 7.6, 1.4), 0, 7.4, INK, { bevel: 0.1, top: c2, k: K.ACM });
      b.at(4.6, 0, 4.7, 0, () => { b.win(0, 0.2, 3.8, 6.4, { cols: 3, rows: 5, frame: INK, lit: 0.42 }); }); b.at(8, 0, 0.9, Math.PI / 2, () => b.win(0, 0.2, 4.6, 6.4, { cols: 4, rows: 5, frame: INK, lit: 0.42 }));
      for (const s of [-1, 1]) b.at(4.6 + s * 2.72, 0, 4.02, s * Math.PI / 4, () => b.win(0, 0.2, 1.55, 6.4, { cols: 1, rows: 5, frame: INK, lit: 0.42 }));
      b.at(-3.4, 0, 3.4, 0, () => { win(-1.9, 3.4, 2.5, 3); win(2.1, 3.4, 2.5, 3); b.awning(0, 3.95, 8, 1.7, c1, '#fff8ea', 0.8); for (const x of [-2.8, 0, 2.8]) b.win(x, 4.4, 2, 1.3, { cols: 2, lit: 0.4 }); });
      b.push(-3.4, 7.1, 3.2); b.box(0, 0, -0.2, 7, 2, 0.34, c1, { r: 0 }); b.push(0, 0, -0.03); b.text('LOJA', 0, 0.38, 0.27, WHITE, 0.16); b.pop(); b.pop();
      b.push(4.6, 7.4, 0.2, 0.15, -0.28); jersey(b, 0, 0, 1.75, c1, c2, 0.65); b.pop(); acUnit(b, -5.4, 6.7, -2.6); acUnit(b, -3.6, 6.7, -2.6);
    });
    if (!cut) for (const x of [-8, -5.4]) b.pole(x, 0, 5.2, 5, 1.2, 1.9, [c1, c1, c2], 0.1); planter(b, 0, 5.2, 2.4, 0.9); bench(b, 4, 5.2, 0); b.push(7.2, 0, 5); b.cyl(0, 0, 0, 0.6, 0.5, 0.9, '#efe6d4', { seg: 8 }); ball(b, 0, 1.6, 0, 0.75, '#ffffff'); b.pop();
  }
}

/** Coluna torneada, com base e capitel. */
function turned(b, x, y, z, r, h) { b.box(x, y, z, r * 3, 0.12, r * 3, '#efe6d6', { r: 0, k: K.CONCRETO }); b.lathe(x, y + 0.12, z, [[r * 1.35, 0], [r * 1.42, 0.05], [r * 1.35, 0.1], [r * 1.05, 0.14], [r, 0.2], [r * 1.02, h * 0.4], [r * 0.8, h - 0.46], [r * 0.98, h - 0.42], [r * 0.98, h - 0.37], [r * 0.82, h - 0.34], [r * 1.25, h - 0.24]], WHITE, { seg: 20 }); b.box(x, y + h - 0.13, z, r * 3, 0.13, r * 3, '#efe6d6', { r: 0, k: K.CONCRETO }); b.shadow(x, z, r * 2.6, r * 2.6, 0.25, 0.8, y + 0.09); }
/** Sacada da sede, com balaústres. */
function balcony(b) { b.skin(K.CONCRETO, () => { for (const [x, z, w, d] of [[0, 2.35, 5.4, 0.16], [-2.62, 1.2, 0.16, 2.3], [2.62, 1.2, 0.16, 2.3]]) { b.box(x, 3.65, z, w, 0.1, d, '#efe6d6', { r: 0 }); b.box(x, 4.3, z, w + 0.06, 0.1, d + 0.06, '#efe6d6', { r: 0 }); } for (const x of [-2.62, -0.9, 0.9, 2.62]) b.box(x, 3.65, 2.35, 0.24, 0.8, 0.24, '#efe6d6', { r: 0 }); }); const bal = (x, z) => b.lathe(x, 3.74, z, [[0.045, 0], [0.05, 0.05], [0.075, 0.17], [0.07, 0.26], [0.035, 0.38], [0.05, 0.42], [0.035, 0.46], [0.05, 0.56]], WHITE, { seg: 9 }); for (let i = 0; i < 21; i++) { const x = -2.42 + i * 0.242; if (Math.abs(Math.abs(x) - 0.9) < 0.16) continue; bal(x, 2.35); } for (let i = 0; i < 8; i++) for (const s of [-2.62, 2.62]) bal(s, 0.3 + i * 0.25); }
export function office(b, lv, { c1, c2, short, cut }) {
  if (lv === 1) {
    pad(b, 13, 11); if (!cut) b.at(0, 0, -1.4, 0, () => {
      b.box(0, 0, 0, 10, 3.5, 6.4, '#f5e4c3', { k: K.REBOCO }); b.box(0, 0, 0, 10.1, 0.6, 6.5, '#b7a68a', { r: 0.16, k: K.CONCRETO, ledge: 0.05 }); b.gap = [-2.35, 2.35]; b.hip(0, 3.5, 0, 10, 6.4, 2.1, c1);
      b.face('front', 10, 6.4, () => { b.door(0, 1.5, 2.3, '#6e4429'); for (const x of [-3.3, 3.3]) { b.win(x, 1, 1.7, 1.6, { cols: 2, rows: 2, sill: true, lit: 0.4 }); for (const s of [-1.12, 1.12]) b.box(x + s, 1, 0.08, 0.4, 1.8, 0.1, c1, { r: 0 }); } b.box(0, 0, 1.2, 4, 0.22, 2.4, '#e2d7c2', { r: 0, k: K.CONCRETO }); for (const x of [-1.6, 1.6]) if (b.fine) turned(b, x, 0.2, 2, 0.2, 2.6); else b.cyl(x, 0.2, 2, 0.2, 0.16, 2.6, WHITE, { seg: 9 }); });
      b.at(0, 2.8, 4.3, Math.PI / 2, () => b.gable(0, 0, 0, 2.6, 4, 1.1, c1, '#fbf3e2', 0.35)); b.face('right', 10, 6.4, () => { for (const x of [-1.5, 1.5]) b.win(x, 1, 1.4, 1.6, { cols: 2, rows: 2, sill: true }); });
    });
    hedge(b, -3.7, 3.4, 3.4, 0.8); bench(b, 3, 4.6, 0);
  } else if (lv === 2) {
    pad(b, 15.4, 11.8); if (!cut) b.at(0, 0, -1.6, 0, () => {
      b.box(0, 0, 0, 12.6, 6.6, 7, '#f5e8cd', { k: K.REBOCO }); b.flatRoof(0, 6.6, 0, 13.4, 7.8, c1, '#cfc8bb', 0.7); b.box(0, 0, 0, 12.7, 0.6, 7.1, '#b7a68a', { r: 0.16, k: K.CONCRETO, ledge: 0.05 });
      const row = (n, w, y, h) => { for (let i = 0; i < n; i++) b.win(-w / 2 + (i + 0.5) * w / n, y, w / n - 0.8, h, { cols: 2, rows: 2, sill: true, lit: 0.25 }); };
      b.face('front', 12.6, 7, () => { row(5, 12, 4, 1.7); for (const x of [-4.8, -2.4 - 0.2, 2.6, 4.8]) b.win(x, 0.9, 1.6, 1.7, { cols: 2, rows: 2, sill: true, lit: 0.3 }); b.door(0, 1.9, 2.5, '#6e4429'); b.box(0, 3.3, 1.2, 5.6, 0.35, 2.5, WHITE); for (const x of [-2.4, -0.95, 0.95, 2.4]) if (b.fine) turned(b, x, 0, 2.1, 0.22, 3.3); else b.cyl(x, 0, 2.1, 0.22, 0.17, 3.3, WHITE, { seg: 10 }); if (b.fine) { balcony(b); return; } for (let i = 0; i <= 12; i++) b.box(-2.7 + i * 0.45, 3.65, 2.35, 0.07, 0.7, 0.07, INK, { r: 0 }); b.box(0, 4.35, 2.35, 5.6, 0.1, 0.12, INK, { r: 0 }); });
      b.face('right', 12.6, 7, () => { row(3, 6.6, 4, 1.7); row(3, 6.6, 0.9, 1.7); });
      b.push(0, 7.3, 3.4); b.box(0, 0, -0.3, 4.4, 1.7, 0.4, WHITE, { r: 0 }); b.push(0, 0, -0.1); b.text(short, 0, 0.34, 0.2, c1, 0.14); b.pop(); b.pop(); acUnit(b, 3.8, 6.7, -1.8); acUnit(b, -3.8, 6.7, -1.8);
    });
    if (!cut) b.pole(6.6, 0, 4.4, 7.6, 2.3, 1.45, [c2, c1]); hedge(b, -4, 4, 3, 0.8); hedge(b, 4, 4, 3, 0.8);
  } else {
    pad(b, 17, 13); if (!cut) b.at(0, 0, -1.8, 0, () => {
      b.box(0, 0, 0.5, 15.4, 4, 7.6, '#f1e6d0', { k: K.REBOCO }); b.flatRoof(0, 4, 0.5, 16, 8.2, WHITE, '#7da04e', 0.45);
      b.face('front', 15.4, 8.6, () => { b.win(-4.6, 0.3, 4.6, 2.9, { cols: 5, rows: 2, frame: INK, lit: 0.3 }); b.win(4.6, 0.3, 4.6, 2.9, { cols: 5, rows: 2, frame: INK, lit: 0.3 }); b.win(0, 0.05, 2.8, 2.7, { cols: 3, frame: INK, lit: 1 }); b.box(0, 3, 1.1, 5.4, 0.36, 2.4, c1); for (const x of [-2.3, 2.3]) b.limb([x, 0, 2], [x, 3, 2], 0.11, 0.11, STEEL, 6); });
      // Torre de vidro com núcleo na cor do clube.
      b.box(-2.9, 0, -1, 3, 14.6, 6, c1, { k: K.ACM }); const x = 2.1, w = 7.6; b.box(x, 4, -1, w, 9, 5.4, '#2c4a58', { r: 0.3, k: K.ACM });
      for (let k = 0; k < 4; k++) { const y = 4.35 + k * 2.2; b.at(x, 0, 1.7, 0, () => b.win(0, y, w - 0.8, 1.75, { cols: 6, frame: '#dfe7e9', lit: 0.18 })); b.at(x + w / 2, 0, -1, Math.PI / 2, () => b.win(0, y, 4.6, 1.75, { cols: 4, frame: '#dfe7e9', lit: 0.18 })); b.box(x + 0.1, y - 0.24, -1, w + 0.5, 0.22, 6.1, WHITE, { r: 0 }); }
      b.flatRoof(x, 13, -1, w + 0.6, 6, c2, '#cfc8bb', 0.5); acUnit(b, x + 1.6, 13.1, -2.2); solar(b, x - 2.2, 13.1, -1.6, 2, 2);
      b.push(-2.9, 0, 2.02); b.box(0, 10.4, 0.05, 2.7, 2.9, 0.14, WHITE, { r: 0 }); b.push(0, 0, 0.12); b.text(short, 0, 11.2, 0.22, c1, 0.12); b.pop(); for (let k = 0; k < 5; k++) b.box(0, 3.9 + k * 1.2, 0.02, 1.4, 0.7, 0.1, '#ffe2a0', { r: 0, mat: 'glow' }); b.pop();
      b.pole(-2.9, 14.6, -1, 4, 2.6, 1.6, [c1, c2]);
    });
    if (!cut) b.pole(7.4, 0, 5, 6.6, 2, 1.3, [c2, c1]); hedge(b, -4.6, 5.2, 3.4, 0.8); planter(b, 4.6, 5.2, 3.2, 0.9);
  }
}

/** Banco de reservas do treino: concha, estrutura e a tábua dos pés. */
function shelter(b, c1, c2) { b.shadow(0, 0.1, 4, 1.1, 0.3, 0.8); for (let i = 0; i < 5; i++) { const x = -1.6 + i * 0.8, c = i === 2 ? c2 : c1; b.box(x, 0.12, -0.02, 0.12, 0.3, 0.12, INK, { r: 0 }); b.prism(roundRect(x, 0, 0.52, 0.46, 0.12, 4), 0.4, 0.48, c, { bevel: 0.03 }); b.push(x, 0.46, -0.21, 0, -0.16); b.push(0, 0, 0, 0, -Math.PI / 2); b.prism(roundRect(0, -0.24, 0.52, 0.52, 0.14, 4), -0.035, 0.035, c, { bevel: 0.025 }); b.pop(); b.pop(); } for (const x of [-2, -0.67, 0.67, 2]) b.pipe([[x, 0.1, -0.36], [x, 1.5, -0.36], [x, 1.76, 0.95]], 0.03, '#eceff0', 7); b.limb([-2, 1.76, 0.95], [2, 1.76, 0.95], 0.03, 0.03, '#eceff0', 7); b.box(2.4, 0.09, 0.2, 0.5, 0.34, 0.34, c1, { r: 0.03 }); b.box(2.4, 0.43, 0.2, 0.52, 0.06, 0.36, WHITE, { r: 0.03 }); for (let i = 0; i < 4; i++) b.cyl(-2.4 + i * 0.11, 0.09, 0.3, 0.04, 0.035, 0.24, '#7cc4ea'); }
/** Torre de análise: porta, escada e o guarda-corpo de quem filma. */
function lookout(b, c1, c2) { b.shadow(0, 0, 3.6, 1.8, 0.4, 0.9); b.at(0, 0, 0.9, 0, () => { b.door(-0.9, 0.95, 1.9, c1, { mat: 0 }); b.win(0.8, 0.75, 1.3, 0.85, { cols: 2, sill: true }); }); b.at(1.8, 0, 0, Math.PI / 2, () => { for (const s of [-0.22, 0.22]) b.limb([s, 0.05, 0.14], [s, 3.1, 0.14], 0.025, 0.025, STEEL, 7); for (let i = 1; i < 10; i++) b.limb([-0.22, i * 0.3, 0.14], [0.22, i * 0.3, 0.14], 0.016, 0.016, STEEL, 6); }); b.at(-0.9, 2.45, 0.35, 0, () => { for (const a of [0.5, 2.6, 4.7]) b.limb([0, 1, 0], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.02, 0.02, INK, 6); b.box(0, 1, 0, 0.2, 0.2, 0.36, INK, { r: 0.03 }); b.push(0, 1.1, 0.18, 0, Math.PI / 2); b.cyl(0, 0, 0, 0.07, 0.08, 0.12, INK); b.pop(); }); b.push(0, 4.2, 1.06); b.text('ANÁLISE', 0, 0.02, 0.05, c2, 0.03); b.pop(); }
export function pitch(b, lv, { c1, c2 }) {
  const W = 20.5, D = 12, g = { 1: ['#83a84a', '#7a9e45'], 2: ['#69ab45', '#5d9b3c'], 3: ['#56b04a', '#46993f'] }[lv];
  skin(b, lv === 3 ? K.CARPETE : K.GRAMA, () => b.flat(rectPoly(0, 0, W + 1.8, D + 1.8, 1.2), 0.05, lv === 3 ? '#c9674a' : '#99ad58')); const n = lv === 1 ? 6 : 12;
  skin(b, K.GRAMA, () => { for (let i = 0; i < n; i++) b.flat(rectPoly(-W / 2 + (i + 0.5) * W / n, 0, W / n, D), 0.09, g[i % 2]); });
  if (lv === 1) skin(b, K.TERRA, () => { for (let i = 0; i < 6; i++) b.patch((b.rand() - 0.5) * 16, (b.rand() - 0.5) * 9, 0.5 + b.rand() * 0.8, 0.1 + i * 0.004, '#ab9c58', 1.5); });
  const y = 0.13, L = '#f7faf0', a = W / 2 - 0.4, c = D / 2 - 0.4, w = 0.16; line(b, -a, -c, a, -c, w, y, L); line(b, -a, c, a, c, w, y, L); line(b, -a, -c, -a, c, w, y, L); line(b, a, -c, a, c, w, y, L); line(b, 0, -c, 0, c, w, y, L); arc(b, 0, 0, 1.9, 0, 6.2832, w, y, L, 24);
  for (const s of [-1, 1]) { line(b, s * a, -3, s * (a - 2.8), -3, w, y, L); line(b, s * a, 3, s * (a - 2.8), 3, w, y, L); line(b, s * (a - 2.8), -3, s * (a - 2.8), 3, w, y, L); goal(b, s * a, 0, s > 0 ? 0 : Math.PI, 3.2, 1.6, 1, { r: 0.08 }); }
  // O material de treino (cones, escada, barreira, bolas) muda com o exercício do dia: ver life-pitch.js.
  if (lv === 1) { b.pole(-W / 2 - 0.4, 0, -D / 2 - 0.3, 4.6, 1.4, 0.9, [c1, c2]); bench(b, 5, -D / 2 - 0.9, Math.PI); }
  if (lv >= 2) {
    fence(b, [[3.1, D / 2 + 0.7], [-W / 2 - 0.7, D / 2 + 0.7], [-W / 2 - 0.7, -D / 2 - 0.7], [W / 2 + 0.7, -D / 2 - 0.7], [W / 2 + 0.7, D / 2 + 0.7], [8.1, D / 2 + 0.7]], 1.35, { post: lv === 3 ? INK : WHITE });
    const F = lv === 3 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, -1], [1, -1]]; for (const [i, j] of F) flood(b, i * (W / 2 + 1), j * (D / 2 + 1), lv === 3 ? 7 : 5.6, Math.atan2(-i * 10, -j * 7), lv === 3 ? 3 : 2, 2);
    b.at(-4.5, 0, -D / 2 - 0.1, 0, () => { b.box(0, 0, 0.1, 4, 0.12, 1.1, CONC, { r: 0 }); b.quad([-2, 0, -0.35], [2, 0, -0.35], [2, 1.5, -0.35], [-2, 1.5, -0.35], '#8cc4d6', 'glass', '#d3edf2'); b.quad([-2, 1.5, -0.35], [2, 1.5, -0.35], [2, 1.75, 0.95], [-2, 1.75, 0.95], c1); if (b.fine) shelter(b, c1, c2); else for (let i = 0; i < 5; i++) b.box(-1.6 + i * 0.8, 0.12, 0, 0.5, 0.45, 0.45, c1, { r: 0 }); });
  }
  if (lv === 3) { // torre de análise e barreira de faixas
    b.at(7, 0, -D / 2 - 1.1, 0, () => { b.box(0, 0, 0, 3.6, 2.2, 1.8, '#f1e6d0', { k: K.REBOCO }); b.box(0, 2.2, 0, 3.9, 0.25, 2.1, c1, { r: 0 }); if (b.fine) lookout(b, c1, c2); for (const i of [-1.4, 1.4]) for (const j of [-0.7, 0.7]) b.limb([i, 2.4, j], [i, 4.2, j], 0.08, 0.08, INK, 5); b.box(0, 4.2, 0, 3.9, 0.25, 2.1, c1); b.win(0, 2.55, 3, 1.3, { cols: 3, frame: INK, lit: 0.3 }); });
    for (let i = 0; i < 7; i++) if (i !== 5) b.box(-W / 2 + 2 + i * 2.75, 0.3, D / 2 + 0.76, 2.4, 0.75, 0.05, i % 2 ? c2 : c1, { r: 0 });
  }
}

const FN = { gym, medical, academy, store, office, pitch };
const DIRT = '#b98d5e';
/** Lote vazio: terra batida, estacas com corda e placa com o símbolo da obra. */
function emptyLot(b, id, { c1, c2 }) {
  if (b.fine) { emptyLotNear(b, id, { c1, c2 }); return; }
  const P = PLOTS[id], w = P.w - 4.5, d = P.d - 4;
  b.flat(rectPoly(0, 0, w, d, 1.4).map(([x, z]) => [x + (b.rand() - 0.5) * 0.7, z + (b.rand() - 0.5) * 0.7]), 0.04, '#c79c69'); for (let i = 0; i < 9; i++) b.patch((b.rand() - 0.5) * (w - 4), (b.rand() - 0.5) * (d - 3.6), 0.7 + b.rand() * 1.5, 0.052 + i * 0.004, i % 3 ? DIRT : '#a7a457', 1.4);
  const q = rectPoly(0, 0, w - 0.8, d - 0.8), pts = []; q.forEach((p, i) => { const n = q[(i + 1) % 4], k = Math.round(Math.hypot(n[0] - p[0], n[1] - p[1]) / 3.6); for (let j = 0; j < k; j++) pts.push([p[0] + (n[0] - p[0]) * j / k, p[1] + (n[1] - p[1]) * j / k]); });
  pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; b.limb([p[0], 0, p[1]], [p[0] + 0.05, 1.05, p[1]], 0.12, 0.09, '#e9d7b4', 5); b.cyl(p[0] + 0.05, 0.85, p[1], 0.13, 0.13, 0.22, '#e8552f', { seg: 5 }); b.limb([p[0], 0.75, p[1]], [n[0], 0.75, n[1]], 0.035, 0.035, i % 2 ? '#ffffff' : '#e8552f', 3); });
  b.at(0, 0, 0.6, 0.12, () => { for (const x of [-1.25, 1.25]) b.limb([x, 0, -0.1], [x, 2.1, -0.1], 0.1, 0.09, '#8a6440', 6); b.push(0, 1, 0, 0, -0.2); b.box(0, 0, 0, 3.7, 3.3, 0.16, WHITE, { r: 0 }); b.box(0, 0.16, 0.08, 3.36, 2.98, 0.05, c1, { r: 0 }); b.push(0, 0, 0.1); b.bits(ICONS[id], 0, 0.42, 0.35, inkOn(c1) === '#ffffff' ? WHITE : INK, 0.08); b.pop(); b.pop(); });
  b.cyl(w / 2 - 2, 0, d / 2 - 2, 0.8, 0.1, 0.55, '#a87c4f', { seg: 7 });
}
/** Canteiro por cima do que existe: tapume, andaime, montes de material. */
function site(b, id, lv) {
  if (b.fine) { siteNear(b, id, lv); return; }
  const P = PLOTS[id], w = P.w - 1.4, d = P.d - 1, st = id === 'stadium';
  const board = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.9)), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.at(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, () => { b.box(0, 0.12, 0, L / n - 0.05, 1.55, 0.12, i % 2 ? '#f4efe4' : '#f08a24', { r: 0 }); b.box(0, 1.67, 0, L / n, 0.12, 0.2, '#d9d2c4', { r: 0 }); }); } };
  const scaff = (x, z, len, h, ry) => b.at(x, 0, z, ry, () => { const n = Math.round(len / 1.8), k = Math.round(h / 1.7); for (let i = 0; i <= n; i++) for (const j of [0, 0.9]) b.limb([-len / 2 + i * len / n, 0, j], [-len / 2 + i * len / n, k * 1.7 + 0.7, j], 0.055, 0.055, '#d9a02b', 4); for (let q = 1; q <= k; q++) { b.box(0, q * 1.7 - 0.12, 0.45, len, 0.12, 0.95, '#b98552', { r: 0 }); b.limb([-len / 2, q * 1.7 + 0.6, 0.9], [len / 2, q * 1.7 + 0.6, 0.9], 0.04, 0.04, '#d9a02b', 4); for (let i = 0; i < n; i++) if ((i + q) % 2) b.limb([-len / 2 + i * len / n, (q - 1) * 1.7, 0.9], [-len / 2 + (i + 1) * len / n, q * 1.7, 0.9], 0.04, 0.04, '#d9a02b', 3); } });
  const pile = (x, z) => { b.cyl(x, 0, z, 1.1, 0.12, 0.95, '#e0bf83', { seg: 8, ao: 0.3 }); }, bricks = (x, z) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.box(x + i * 0.62, 0.1 + j * 0.42, z, 0.56, 0.38, 0.9, (i + j) % 2 ? '#c9603f' : '#b75334', { r: 0 }); b.box(x + 0.62, 0, z, 2, 0.1, 1, '#b98552', { r: 0 }); }, pipes = (x, z) => { for (let i = 0; i < 3; i++) b.limb([x + i * 0.4, 0.2 + (i % 2) * 0.3, z - 1.2], [x + i * 0.4, 0.2 + (i % 2) * 0.3, z + 1.2], 0.19, 0.19, '#8fa3ad', 7); };
  if (st) {
    for (const s of [-1, 1]) { board(s * 28, 14, s * 28, 23); board(s * 28, 23, s * 17, 23); board(s * 28, -23.5, s * 28, -14); }
    scaff(-18, 20.4, 9, lv < 2 ? 3.4 : 6.8, 0); scaff(18.6, 20.4, 7.2, lv < 2 ? 3.4 : 5.1, 0); pile(-24.6, 18.5); pile(24.6, 18); bricks(-26.6, 15.6); pipes(25, 14.5);
    if (lv < 3) { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { b.box(s * 21.5, 0, -8 + i * 4, 0.7, 2.6 + (i % 3) * 0.7, 0.7, CONC, { r: 0 }); for (const q of [-0.18, 0.18]) b.limb([s * 21.5 + q, 2.5, -8 + i * 4], [s * 21.5 + q, 4.1 + (i % 3) * 0.6, -8 + i * 4], 0.035, 0.035, '#a5562f', 3); if (i < 4) b.box(s * 21.5, 2, -6 + i * 4, 0.5, 0.4, 3.4, shade(CONC, 0.92), { r: 0 }); } }
  } else {
    board(-w / 2, -d / 2, -w / 2, d / 2); board(w / 2, d / 2, w / 2, -d / 2); board(-w / 2, d / 2, -2, d / 2); board(1.6, d / 2, w / 2, d / 2);
    if (lv === 0) {
      b.flat(rectPoly(0, 0, w - 0.6, d - 0.6), 0.05, DIRT); if (id !== 'pitch') { b.box(0, 0, -0.8, w - 5, 0.4, d - 5.6, CONC, { r: 0 }); for (let i = 0; i < 4; i++) for (const j of [-1, 1]) { const x = -(w - 7) / 2 + i * (w - 7) / 3, z = -0.8 + j * (d - 7.4) / 2, h = j < 0 ? 3.2 : 2.2 + (i % 2) * 0.8; b.box(x, 0.4, z, 0.55, h, 0.55, '#d7d0c2', { r: 0 }); for (const q of [-0.14, 0.14]) b.limb([x + q, 0.4 + h, z], [x + q, 1.3 + h, z], 0.035, 0.035, '#a5562f', 3); } b.box(0, 0.4, -0.8 - (d - 7.4) / 2, w - 7, 1.7, 0.3, '#c9704d', { r: 0 }); scaff(-1, d / 2 - 4.4, Math.min(8, w - 7), 3.4, 0); } else { for (let i = 0; i < 6; i++) b.flat(rectPoly(-7.5 + i * 3, 0, 1.5, d - 3), 0.07, i % 2 ? '#a87c4f' : '#8fae4c'); b.at(0.5, 0, -1, 0.5, () => digger(b)); }
    } else if (id !== 'pitch') scaff(-w / 4, id === 'academy' ? [0, -1.5, -2.4, -2.7][lv] : d / 2 - 2.6, w / 2 - 1.5, 5.1, 0); else b.at(3, 0.1, 0, 0.5, () => digger(b));
    pile(w / 2 - 2, d / 2 - 1.9); bricks(-w / 2 + 1.1, d / 2 - 1.3); pipes(w / 2 - 4.4, d / 2 - 1.9);
  }
}
function digger(b) { const Y = '#f2b01e'; for (const s of [-0.75, 0.75]) b.prism(roundRect(0, 0, 2.7, 0.55, 0.2, 2).map(([x, z]) => [x, z + s]), 0, 0.65, '#363c41', { bevel: 0.1 }); b.box(0, 0.65, 0, 2, 0.75, 1.6, Y); b.box(0.35, 1.4, 0.3, 1.1, 1, 0.9, '#2d5566', { mat: 'glass', top: Y, r: 0 }); b.box(0.35, 2.4, 0.3, 1.25, 0.12, 1.05, Y, { r: 0 }); b.limb([0.9, 1.2, -0.35], [2.4, 2.7, -0.35], 0.2, 0.16, Y, 5); b.limb([2.4, 2.7, -0.35], [3.3, 1, -0.35], 0.15, 0.12, Y, 5); b.box(3.35, 0.4, -0.35, 0.65, 0.7, 0.9, '#4b5359', { r: 0 }); }

/** Guindaste de torre: base fixa e lança que gira devagar. */
export function makeCrane(mats, x, z, h, reach) {
  const b = new Builder(5), Y = '#f2b01e'; b.push(x, 0, z); b.box(0, 0, 0, 1.7, 0.6, 1.7, CONC);
  const s = 0.36; for (const i of [-s, s]) for (const j of [-s, s]) b.limb([i, 0.5, j], [i, h, j], 0.07, 0.07, Y, 4);
  const n = Math.round(h / 1.1); for (let k = 0; k < n; k++) { const y0 = 0.5 + k * (h - 0.5) / n, y1 = 0.5 + (k + 1) * (h - 0.5) / n, q = k % 2 ? 1 : -1; for (const e of [-s, s]) { b.limb([-s * q, y0, e], [s * q, y1, e], 0.04, 0.04, Y, 3); b.limb([e, y0, -s * q], [e, y1, s * q], 0.04, 0.04, Y, 3); } } b.pop();
  const j = new Builder(6); j.box(0, 0, 0, 1.1, 0.5, 1.1, INK, { r: 0 }); j.box(0.75, -0.3, 0.55, 0.8, 1, 0.8, '#2d5566', { mat: 'glass', r: 0, top: Y }); j.limb([0, 0.4, 0], [0, 2.6, 0], 0.16, 0.08, Y, 4);
  const m = Math.round(reach / 1.2), f = (k) => k * reach / m; for (const e of [-0.32, 0.32]) j.limb([0, 0.5, e], [reach, 0.5, e], 0.06, 0.05, Y, 4); j.limb([0, 1.15, 0], [reach, 0.8, 0], 0.06, 0.05, Y, 4);
  for (let k = 0; k < m; k++) for (const e of [-0.32, 0.32]) { j.limb([f(k), 0.5, e], [f(k + 0.5), 1.05, 0], 0.03, 0.03, Y, 3); j.limb([f(k + 0.5), 1.05, 0], [f(k + 1), 0.5, e], 0.03, 0.03, Y, 3); }
  j.box(-1.8, 0.4, 0, 3.4, 0.16, 0.7, Y, { r: 0 }); j.box(-3, -0.3, 0, 1, 0.9, 0.9, '#8d959b', { r: 0 }); j.limb([0, 2.6, 0], [reach * 0.72, 0.95, 0], 0.025, 0.025, INK, 3); j.limb([0, 2.6, 0], [-3, 0.5, 0], 0.025, 0.025, INK, 3);
  j.limb([reach * 0.7, 0.5, 0], [reach * 0.7, -h * 0.35, 0], 0.025, 0.025, INK, 3); j.box(reach * 0.7, -h * 0.35 - 0.5, 0, 1.6, 0.5, 0.7, '#c9603f', { r: 0 });
  const g = b.build(mats), jib = j.build(mats, { cast: false }); jib.position.set(x, h, z); g.add(jib); g.userData.jib = jib; return g;
}

/** Quintal da obra em corte: o que fica quando o prédio abre. */
export function drawYard(b, id, lv, look) { const f = new FineBuilder(id.length * 97 + lv); f.look = look; FN[id](f, lv, { ...look, cut: true }); EXTRA[id]?.(f, lv, look, true); b.build = (mats, o) => f.build(mats, o); }

/** Uma obra completa (prédio ou lote vazio, mais canteiro). */
export function makeBuilding(mats, id, lv, building, club) {
  const P = PLOTS[id], look = { c1: solid(club.colors.primary), c2: solid(club.colors.secondary), short: club.short || 'FC', id }, max = Math.max(0, Math.min(3, lv | 0));
  const seed = id.length * 97 + max, draw = (b) => { b.look = look; if (max > 0) { FN[id](b, max, look); if (b.fine) EXTRA[id]?.(b, max, look, false); } else if (!building) emptyLot(b, id, look); const top = b.maxY; if (building) site(b, id, max); return top; };
  const b = new Builder(seed), height = Math.max(3.5, draw(b));
  const g = b.build(mats, { merge: true }); g.position.set(P.x, 0, P.z); fineMats(mats).look = look; attachNear(g, mats, () => { const f = new FineBuilder(seed); draw(f); return f.build(mats); });
  if (building) { const c = makeCrane(mats, P.w / 2 - 2.6, -P.d / 2 + 2, Math.max(8, height + 3), P.w * 0.55); c.userData.jib.rotation.y = 2.7; g.add(c); g.userData.jib = c.userData.jib; }
  g.userData.height = height; return g;
}
export function makeStadiumSite(mats, lv, top) {
  const b = new Builder(77); site(b, 'stadium', lv); const g = b.build(mats, { merge: true }), P = PLOTS.stadium; g.position.set(P.x, 0, P.z); attachNear(g, mats, () => { const f = new FineBuilder(77); site(f, 'stadium', lv); return f.build(mats); });
  const c = makeCrane(mats, -25.6, -19, Math.max(12, top + 4), 15); c.userData.jib.rotation.y = -0.7; g.add(c); g.userData.jib = c.userData.jib; return g;
}
