// Os prédios do clube de perto: o que cada um ganha a mais quando a câmera chega, e a troca entre a versão de longe e a de perto.
// A troca segue a convenção da cena: a versão de perto mora num grupo chamado 'perto', que index.js liga e desliga pela distância. Ela só é montada na primeira vez em que o prédio
// aparece na tela de perto, um punhado por quadro: subir de nível não fica mais lento e a visão geral não paga nada.
import * as THREE from './three.js';
import { shade, mix, lum, rectPoly, C } from './geo.js';
import { inkOn } from './props.js';
import { fineMats, KIND as K } from './buildings-near-mat.js';
import { FineBuilder } from './buildings-near-kit.js';
import { PROPS as P, badge, tank, dish, aerial, bin, bikeRack, rail, gas, meter, clothesline, pot, portal, parasol, wheelchair, flowerBox, tuft, flower, pile, mixer, barrow, bags, brickStack, toilet, cone3, boot } from './buildings-near-props.js';

const slot = { frame: -1, ms: 0 }, BUDGET = 9, NEAR = 100, FAR = 108;   // ms de montagem por quadro; distância da câmera ao prédio em que a troca acontece
/** Compila o material de perto com antecedência, fora do quadro, para o primeiro zoom não engasgar. */
function warm(M, renderer, scene, camera) {
  if (M.warm) return; M.warm = true; const go = () => { try { const b = new FineBuilder(1); b.tri([0, 0, 0], [1e-3, 0, 0], [0, 1e-3, 0], '#ffffff'); const G = b.build({ time: null }, { M }), done = () => G.traverse((o) => o.geometry?.dispose()); renderer.compileAsync ? renderer.compileAsync(G, camera, scene).then(done, done) : done(); } catch { /* compila no uso */ } }; setTimeout(go, 1200);
}
/** Prende a versão de perto ao grupo g do prédio. draw() devolve o grupo detalhado, já em coordenadas de g. */
export function attachNear(g, mats, draw) {
  const M = fineMats(mats), far = g.children.filter((c) => c.isMesh), p = new THREE.Group(); p.name = 'perto'; let on = false, made = null, close = false;
  const swap = () => { const s = on && close && !!made; for (const m of far) m.visible = !s; if (made) made.visible = s; }, gap = (camera) => (camera ? camera.position.distanceTo(g.position) : 0); Object.defineProperty(p, 'visible', { configurable: true, enumerable: true, get: () => on, set(v) { on = !!v; swap(); } });
  const make = (renderer, scene, camera) => {
    warm(M, renderer, scene, camera); if (!on || gap(camera) > NEAR) return; close = true; if (made) { swap(); renderer.shadowMap.needsUpdate = true; return; } const f = renderer.info.render.frame; if (slot.frame !== f) { slot.frame = f; slot.ms = 0; } if (slot.ms > BUDGET) return;
    const t = performance.now(); try { made = draw(); p.add(made); const m = made.children.find((c) => c.name === 'predio'); if (m) m.onBeforeRender = (r, s, c) => { if (gap(c) > FAR) { close = false; swap(); r.shadowMap.needsUpdate = true; } }; } catch (e) { console.error('Prédio de perto:', e); made = null; far.forEach((m) => { m.onBeforeRender = () => {}; }); } slot.ms += performance.now() - t; swap(); renderer.shadowMap.needsUpdate = true;
  };
  for (const m of far) m.onBeforeRender = make; g.add(p); return p;
}

// ---- Peças que só aparecem aqui
const PI = Math.PI, H = PI / 2, TAU = PI * 2, WHITE = '#f8f6f0', STEEL = '#c9d1d6', INK = '#2a3238', WOOD = '#b9793f', MINT = '#58b8a4';
/** Exaustor eólico: a cebola que gira no telhado de galpão. */
function turbine(b, x, y, z, s = 1) { b.push(x, y, z, 0, 0, 0, s); b.cyl(0, -0.2, 0, 0.2, 0.2, 0.34, '#aeb8bd'); b.lathe(0, 0.14, 0, [[0.2, 0], [0.31, 0.14], [0.33, 0.24], [0.27, 0.38], [0.12, 0.47], [0.001, 0.49]], '#d3dadd', { seg: 22, k: K.CROMO }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, p = (r, h, o = 0) => [Math.cos(a + o) * r, 0.14 + h, Math.sin(a + o) * r]; b.limb(p(0.205, 0.01), p(0.34, 0.22, 0.12), 0.014, 0.014, '#8d989e', 4); b.limb(p(0.34, 0.22, 0.12), p(0.14, 0.46, 0.26), 0.014, 0.01, '#8d989e', 4); } b.pop(); }
/** Claraboia de acrílico. */
function skylight(b, x, y, z, w = 1.3, d = 1.3) { b.box(x, y, z, w + 0.16, 0.24, d + 0.16, '#e8ebec', { r: 0 }); b.skin(K.VIDRO, () => { const a = w / 2, c = d / 2, h = y + 0.24, t = y + 0.52, q = 0.55; b.quad([x - a, h, z + c], [x + a, h, z + c], [x + a * q, t, z + c * q], [x - a * q, t, z + c * q], '#7fb4c6', 'matte', '#cfe9f0'); b.quad([x + a, h, z + c], [x + a, h, z - c], [x + a * q, t, z - c * q], [x + a * q, t, z + c * q], '#6fa6ba', 'matte', '#bfdfe8'); b.quad([x - a, h, z - c], [x - a, h, z + c], [x - a * q, t, z + c * q], [x - a * q, t, z - c * q], '#8cc0d0', 'matte', '#d8eef4'); b.quad([x - a * q, t, z + c * q], [x + a * q, t, z + c * q], [x + a * q, t, z - c * q], [x - a * q, t, z - c * q], '#cfe9f0'); }); b.shadow(x, z, w, d, 0.3, 0.8, y + 0.02); }
/** Veneziana de ventilação no plano da parede. */
function louver(b, x, y, w, h, col = '#9aa5aa') { b.box(x, y - 0.05, 0.03, w + 0.1, h + 0.1, 0.06, shade(col, 0.8), { r: 0 }); const n = Math.round(h / 0.1); for (let i = 0; i < n; i++) { b.push(x, y + (i + 0.3) * h / n, 0.07, 0, 0.6); b.box(0, 0, 0, w, 0.09, 0.015, col, { r: 0, bevel: 0 }); b.pop(); } }
/** Eletroduto e descida d'água na parede. */
const drop = (b, x, y0, y1, r = 0.055, col = '#e4e0d6') => { b.limb([x, y0, 0.09], [x, y1, 0.09], r, r, col, 9); for (let y = y0 + 0.5; y < y1; y += 1.4) b.box(x, y, 0.06, r * 3, 0.05, 0.12, shade(col, 0.75), { r: 0, bevel: 0 }); };
/** Canos do ar-condicionado e bandeja de cabos correndo pela laje. */
const roofPipe = (b, pts, r = 0.05, col = '#e8ebec') => { b.pipe(pts, r, col, 8); for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]], L = Math.hypot(c[0] - a[0], c[2] - a[2]); for (let t = 0.6; t < L; t += 1.3) b.box(a[0] + (c[0] - a[0]) * t / L, a[1] - 0.12, a[2] + (c[2] - a[2]) * t / L, 0.16, 0.1, 0.16, '#8d959b', { r: 0 }); } };
/** Escada de marinheiro. */
function ladder(b, x, y0, y1, z = 0.12) { for (const s of [-0.2, 0.2]) b.limb([x + s, y0, z], [x + s, y1 + 0.5, z], 0.022, 0.022, '#8d989e', 6); for (let y = y0 + 0.2; y < y1; y += 0.3) b.limb([x - 0.2, y, z], [x + 0.2, y, z], 0.014, 0.014, '#8d989e', 5); }
const kettle = (b, x, z, s, c) => { b.shadow(x, z, 0.2 * s, 0.2 * s, 0.14, 0.8, 0.1); b.blob(x, 0.1 + 0.15 * s, z, 0.16 * s, shade(c, 0.7), c, { jit: 0 }); b.pipe([[x - 0.09 * s, 0.1 + 0.26 * s, z], [x - 0.08 * s, 0.1 + 0.4 * s, z], [x + 0.08 * s, 0.1 + 0.4 * s, z], [x + 0.09 * s, 0.1 + 0.26 * s, z]], 0.022 * s, INK, 6); };
/** Corda naval enrolada no chão. */
const coil = (b, x, z) => { let p = null; for (let i = 0; i < 44; i++) { const a = i * 0.42, r = 0.2 + i * 0.011, q = [x + Math.cos(a) * r, 0.13 + (i % 9) * 0.002, z + Math.sin(a) * r]; if (p) b.limb(p, q, 0.032, 0.032, i % 2 ? '#c9a15e' : '#b58c4c', 6); p = q; } };
const letters = (b, t, x, y, h, col, w, side) => b.relief('texto', [t], x, y - h * 0.13, h * 1.36, col, h * 0.16, w, { side });
/** Texto pintado no piso, lido por quem vem da frente. */
const onFloor = (b, t, x, z, h, col, w = 9) => { b.push(x, 0.097, z, 0, -H); b.relief('texto', [t], 0, -h / 2, h, col, 0.004, w); b.pop(); };
const stripe = (b, x0, z0, x1, z1, w, col, y = 0.099) => { const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2; b.quad([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], col); };
const lounger = (b, x, z, col) => { b.at(x, 0.1, z, 0.1, () => { b.shadow(0, 0, 0.62, 1.7, 0.25, 0.7, 0.01); for (const s of [-1, 1]) { b.limb([s * 0.31, 0.3, -0.85], [s * 0.31, 0.3, 0.4], 0.025, 0.025, WHITE, 7); b.limb([s * 0.31, 0.3, 0.4], [s * 0.31, 0.72, 0.95], 0.025, 0.025, WHITE, 7); for (const q of [-0.7, 0.3]) b.limb([s * 0.31, 0, q], [s * 0.31, 0.3, q], 0.022, 0.022, WHITE, 6); } b.skin(K.PANO, () => { b.quad([-0.3, 0.32, -0.85], [-0.3, 0.32, 0.4], [0.3, 0.32, 0.4], [0.3, 0.32, -0.85], col); b.quad([-0.3, 0.32, 0.4], [-0.3, 0.73, 0.94], [0.3, 0.73, 0.94], [0.3, 0.32, 0.4], col); b.box(0, 0.33, -0.3, 0.5, 0.03, 0.5, WHITE, { r: 0 }); }); }); };

/** O que cada obra ganha de perto, por fora. cut: com a sala aberta, só o que fica no quintal. */
export const EXTRA = {
  gym(b, lv, look, cut) {
    const { c1, c2 } = look; if (lv === 1) {
      if (!cut) {
        b.gutter([-6.2, 3.5, 3.4], [6.2, 3.5, 3.4], '#b9bdb6', [0.965], 0.1, 1.1); const ry = (z) => 3.55 + (3.4 - z) * 0.1761; b.skin(K.ONDA, () => { for (const x of [-1.6, 2.2]) b.quad([x, ry(1.2) + 0.025, 1.2], [x + 1.1, ry(1.2) + 0.025, 1.2], [x + 1.1, ry(-3.6) + 0.025, -3.6], [x, ry(-3.6) + 0.025, -3.6], '#a9c3c4'); }); turbine(b, 4.4, ry(-2.2), -2.2); turbine(b, 0.6, ry(-4) + 0.05, -4); b.limb([-6.2, 5.14, -5.4], [6.2, 5.14, -5.4], 0.09, 0.09, '#59646b', 8);
        b.at(0, 0, 2.3, 0, () => { meter(b, 2.62, 1.15, 0); b.print('aviso', ['#24323b', '#ffe58a', 'ABERTO', '6h às 21h'], 5.02, 1.25, 0.56, 0.42, { frame: WOOD, z: 0.02 }); }); b.at(5.5, 0, -1.2, H, () => { b.print('raca', [b.sheetCol('#e9e1d3')], -0.3, 0.14, 2.5, 1.22, { z: 0.014 }); drop(b, 3.2, 0.1, 3.4, 0.05); louver(b, -3, 2.2, 0.6, 0.6); });
        b.skin(K.BLOCO, () => b.box(7.7, 0, -4.6, 1.5, 1.7, 1.5, '#cfc6b4', { r: 0 })); tank(b, 7.7, 1.7, -4.6, 0.95); b.shadow(7.7, -4.6, 1.5, 1.5, 0.4, 0.9, 0.02); b.shadow(0, -1.2, 11, 7, 0.55, 0.9);
      }
      P.bench(b, -1.1, 4.7, 0); kettle(b, -2.9, 4.5, 1, '#3c464c'); kettle(b, -2.5, 4.75, 1.2, '#c23a34'); kettle(b, -3.3, 4.8, 0.85, '#2f6fb0'); coil(b, 0.8, 4.7); return;
    }
    const big = lv === 3, W = big ? 16 : 13.5, T = big ? 7.4 : 5.6, gx = big ? 0.4 : 0, w = W * 0.72;
    if (!cut) {
      portal(b, big ? 3 : 3.25, 2.8, 1.25, 2.35, c1, { mat: 1 }); b.push(0, T - 0.4, 3.62); letters(b, 'ACADEMIA', gx - w * 0.16, 0, 0.78, WHITE, w * 0.6, shade(c1, 0.8)); b.pop(); const y = T + 0.12, x0 = -0.6; for (const x of big ? [-5, -1.6, 1.8, 5] : [-4, -0.6, 2.8]) skylight(b, x, y, 0.1, 1.5, 1.1);
      roofPipe(b, [[x0 - W / 2 + 1.1, y + 0.16, -5.4], [x0 + W / 2 - 1.4, y + 0.16, -5.4], [x0 + W / 2 - 1.4, y + 0.16, -1.2]]); b.box(x0 + W / 2 - 1.5, y, -0.8, 1, 0.7, 0.9, '#dfe3e4', { r: 0.05 }); b.push(x0 + W / 2 - 1.5, y, -0.35); louver(b, 0, 0.15, 0.7, 0.4); b.pop(); if (big) { aerial(b, 6.2, y, 0.6, 2.2); dish(b, 4.9, y, -4.9, 0.5); }
      b.at(x0 + W / 2, 0, -2.4, H, () => { badge(b, -0.1, T * 0.34, big ? 2.7 : 2.1, 0.02, look, 0.07); drop(b, 3.45, 0.1, T, 0.06); louver(b, 2.3, 0.5, 0.9, 0.8); b.sconce(-1.9, T * 0.55); if (big) louver(b, 2.3, 4.6, 0.9, 0.8); }); b.shadow(x0, -2.4, W, 7.6, 0.6, 0.9); b.shadow(gx, -1, w, 7.6, 0.5, 0.8);
    }
    if (!big) { P.planter(b, -2.6, 3.75, 3.4, 0.6); bikeRack(b, -6.4, 6, 4); bin(b, -3.6, 6.3, c1); } else {
      b.skin(K.TABUA, () => b.box(-4.4, 0.06, 7, 8.3, 0.06, 0.9, '#c08a52', { r: 0 })); for (const z of [4.8, 5.6]) for (let i = 0; i < 15; i++) b.limb([-7.85 + i * 0.5, 0.37, z], [-7.62 + i * 0.5, 0.37, z], 0.05, 0.05, i % 2 ? WHITE : c1, 7); b.skin(K.CROMO, () => { for (const z of [4.55, 4.95]) b.pipe([[-0.95, 0.1, z], [-0.95, 0.72, z], [-0.6, 0.86, z], [-0.3, 0.72, z], [-0.3, 0.32, z]], 0.028, STEEL, 8); }); for (const x of [-7, -5.2]) lounger(b, x, 7.1, c2); parasol(b, 0.75, 5.6, c1, c2);
      b.at(-8.75, 0.1, 6.2, 0, () => { b.limb([0, 0, 0], [0, 2.2, 0], 0.04, 0.04, STEEL, 9); b.limb([0, 2.15, 0], [0.35, 2.2, 0], 0.025, 0.025, STEEL, 7); b.cyl(0.36, 2.08, 0, 0.1, 0.05, 0.1, STEEL); b.box(0, 0.95, 0.05, 0.12, 0.16, 0.06, c1, { r: 0 }); b.skin(K.PORCELANA, () => b.cyl(0.2, 0, 0, 0.5, 0.48, 0.05, WHITE)); }); onFloor(b, '1,20 m', -7.4, 3.35, 0.34, '#2f6fb0');
    }
    kettle(b, big ? 1.9 : 0.6, big ? 6.7 : 6.4, 1.1, '#c23a34'); kettle(b, big ? 2.3 : 1, big ? 6.9 : 6.6, 0.9, '#2f6fb0');
  },
  medical(b, lv, look, cut) {
    if (lv === 1) {
      if (!cut) { b.push(0, 0, 3.5); b.box(0, 2.72, 0, 3.3, 0.52, 0.08, MINT, { r: 0 }); b.push(0, 0, 0.042); letters(b, 'DEPARTAMENTO MÉDICO', 0, 2.86, 0.26, WHITE, 3, shade(MINT, 0.6)); b.pop(); b.pop(); b.skin(K.CONCRETO, () => { b.quad([-0.95, 0.1, 3.35], [0.95, 0.1, 3.35], [0.95, 0.235, 2.3], [-0.95, 0.235, 2.3], '#cfc6b4'); for (const s of [-1, 1]) b.box(s * 1, 0.05, 2.82, 0.12, 0.24, 1.1, '#d8cfbd', { r: 0 }); }); for (const s of [-1, 1]) rail(b, [[s * 1, 0.25, 2.35], [s * 1, 0.25, 3.3]], 0.85); P.acUnit(b, 5.15, 0.1, -3.4); b.skin(K.BLOCO, () => b.box(5.0, 0, -5.1, 1.2, 2.7, 1.2, '#e6e2d6', { r: 0 })); tank(b, 5, 2.7, -5.1, 0.85); b.shadow(5, -5.1, 1.2, 1.2, 0.4, 0.9); b.at(4.5, 0, -1.2, H, () => { meter(b, 0, 1.2, 0.05); }); b.shadow(0, -1.2, 9, 6, 0.55, 0.9); b.at(0, 0, 1.8, 0, () => b.print('aviso', ['#eef4f1', '#2a6f62', 'FISIOTERAPIA', 'CURATIVO', 'EXAME'], -1.38, 1.15, 0.62, 0.46, { frame: MINT, z: 0.02 })); }
      wheelchair(b, 1.75, 2.75, -0.5); bin(b, -1.75, 2.6, MINT); return;
    }
    const big = lv === 3, T = big ? 6.6 : 3.8, W = big ? 12.6 : 12, y = T + 0.47;
    if (!cut) {
      b.push(0, 0, 1.53); if (big) letters(b, 'DEPARTAMENTO MÉDICO', 1.35, 3.0, 0.52, MINT, 7.4, shade(MINT, 0.6)); else letters(b, 'DEPARTAMENTO MÉDICO', 2.2, 2.98, 0.4, MINT, 6.6, shade(MINT, 0.6)); b.pop(); b.push(-3.2, 2.86, 4.27); b.relief('texto', ['EMERGÊNCIA'], 0, -0.02, 0.27, WHITE, 0.03, 3.6); b.pop();
      roofPipe(b, [[-5, y + 0.16, -3.6], [-5, y + 0.16, 0.4], [-0.6, y + 0.16, 0.4]]); b.box(-0.2, y - 0.02, -4.4, 1.2, 0.85, 1.1, '#e4e8e9', { r: 0.05 }); b.push(-0.2, y, -3.85); louver(b, 0, 0.12, 0.8, 0.5); b.pop(); for (const x of [-1.7, -2.3]) { b.cyl(x, y, -4.9, 0.09, 0.09, 0.6, '#dfe3e4'); b.lathe(x, y + 0.6, -4.9, [[0.02, 0.12], [0.16, 0.05], [0.16, 0]], '#dfe3e4', { seg: 12 }); } if (big) rail(b, [[-W / 2 + 0.9, y, 1.1], [-2, y, 1.1], [2, y, 1.1], [W / 2 - 1.2, y, 1.1], [W / 2 - 0.4, y, 0.2], [W / 2 - 0.4, y, -2], [W / 2 - 0.4, y, -4.6]], 0.75);
      b.at(-3.2, 0, 1.5, 0, () => { b.skin(K.CONCRETO, () => b.quad([-1.5, 0.095, 1.5], [1.5, 0.095, 1.5], [1.5, 0.15, 0.35], [-1.5, 0.15, 0.35], '#cfc6b4')); b.floorPrint('tapete', [], 0, 0.158, 0.7, 1.4, 0.55); b.sconce(1.95, 2.1, 0.02); }); b.shadow(0, -2, W, 7, 0.55, 0.9);
    }
    for (const [x0, z0, x1, z1] of [[1.1, 3, 1.1, 5.5], [5.7, 3, 5.7, 5.5], [1.1, 3, 5.7, 3]]) stripe(b, x0, z0, x1, z1, 0.09, '#f2c14e'); if (cut) stripe(b, 1.1, 5.5, 5.7, 3, 0.09, '#f2c14e'), stripe(b, 1.1, 3, 5.7, 5.5, 0.09, '#f2c14e'); onFloor(b, 'SÓ AMBULÂNCIA', 3.4, 5.85, 0.36, '#f2c14e'); wheelchair(b, -5.6, 2.9, 0.7); wheelchair(b, -6.3, 2.6, 0.9); bin(b, -0.6, 2.6, MINT); for (const x of [0.75, 6.05]) { b.cyl(x, 0.09, 4.2, 0.07, 0.07, 0.75, '#f2c14e'); b.cyl(x, 0.6, 4.2, 0.074, 0.074, 0.1, INK, { cap: false }); }
  },
  academy(b, lv, look, cut) {
    const { c1, c2 } = look, F = ['#e85d75', '#f2c14e', '#ffffff', '#d987c0'];
    if (lv === 1) {
      if (!cut) {
        b.at(-3.4, 0, -1.9, 0, () => { for (const x of [-2.7, 2.9]) { shutters(b, x, 1.12, 1.6, 1.2, c1); flowerBox(b, x, 0.72, 1.7, F); } b.print('letreiro', ['ESCOLINHA', WHITE, null, 'categorias de base'], 0.2, 2.22, 1.9, 0.42, { frame: WOOD, z: 0.02 }); b.sconce(-0.75, 1.75); pot(b, -0.85, 0.42, 0.85); pot(b, 1.25, 0.42, 0.85, '#8d5a3c', 1); }); b.at(1.1, 0, -4.6, H, () => { louver(b, 0, 3.4, 0.7, 0.5, '#d9c7a4'); meter(b, -1.7, 1.1, 0.05); drop(b, 2.35, 0.1, 2.7, 0.05); }); aerial(b, -1.4, 5.3, -4.9, 1.6); b.shadow(-3.4, -4.6, 9, 5.4, 0.55, 0.9, 0.03);
        b.skin(K.TIJOLO, () => { b.box(-6, 5.68, -5.6, 0.7, 0.22, 0.7, '#8a5540', { r: 0 }); }); b.cyl(-6, 5.9, -5.6, 0.2, 0.16, 0.3, '#a05a40');
      }
      b.skin(K.REBOCO, () => b.box(6.2, 0, -7.75, 6.4, 1.75, 0.2, '#f3ead6', { r: 0, bevel: 0 })); b.skin(K.TELHA, () => b.box(6.2, 1.75, -7.75, 6.5, 0.07, 0.36, '#c8694a', { r: 0 })); b.shadow(6.2, -7.7, 6.4, 0.2, 0.4, 0.9, 0.03); b.push(0, 0, -7.65); b.print('mural', [b.sheetCol('#f3ead6')], 5.4, 0.16, 3.6, 1.5, { z: 0.008 }); b.push(8.4, 0.45, 0.01); badge(b, 0, 0, 0.95, 0.004, look, 0.02); b.pop(); b.pop(); clothesline(b, 3.6, -6.4, 9.8, -5.9, c1, c2, 7); signPost(b, 6.4, -4.86, look); P.ball(b, 5.2, 0.25, -1.6, 0.2); P.ball(b, 7.6, 0.24, -2.9, 0.19); b.shadow(5.2, -1.6, 0.26, 0.26, 0.15, 0.8, 0.03); b.shadow(7.6, -2.9, 0.26, 0.26, 0.15, 0.8, 0.03);
    } else if (lv === 2) {
      if (!cut) {
        b.at(-3, 0, -2.8, 0, () => { for (const x of [-4.8, -2, 3.7]) flowerBox(b, x, 0.48, 1.5, F); drop(b, 6.1, 0.1, 4, 0.055); pot(b, 0.1, 0.45, 0.9); pot(b, 2.3, 0.45, 0.9, '#8d5a3c', 1); }); b.at(5.6, 0, -1.1, 0, () => { b.print('letreiro', ['CATEGORIAS DE BASE', c1], 0, 2.82, 3, 0.36, { frame: c2, z: 0.02 }); drop(b, -2.1, 0.1, 3.4, 0.055); drop(b, 2.1, 0.1, 3.4, 0.055); }); b.at(8, 0, -4.2, H, () => { louver(b, 0, 2.8, 0.8, 0.4, '#d9c7a4'); }); aerial(b, 1.2, 6.8, -5.4, 1.6); b.shadow(-3, -5.4, 13, 5.2, 0.5, 0.9, 0.03); b.shadow(5.6, -4.2, 4.8, 6.2, 0.5, 0.9, 0.03);
      }
      bikeRack(b, 9.5, -5.6, 3, H); P.ball(b, 9.8, 0.24, -1.8, 0.19);
    } else {
      if (!cut) {
        b.push(1.8 + 0.6, 3.1, -2.38); letters(b, 'CATEGORIAS DE BASE', -0.4, 0, 0.6, WHITE, 9.5, shade(c1, 0.7)); b.pop(); b.at(-4.3, 0, -4.2, H, () => b.print('tenda', [], -2.05, 2.4, 1.5, 1.9, { frame: c2, z: 0.03 })); b.at(1.8, 0, -3.1, 0, () => { b.sconce(-3, 2.05); drop(b, 7.45, 0.1, 6, 0.06); pot(b, -3.1, 0.55, 1); pot(b, -0.2, 0.55, 1, '#8d5a3c', 1); }); b.at(9.5, 0, -5.6, H, () => { ladder(b, -2.1, 2.2, 6.1); louver(b, 0, 0.35, 0.7, 0.9); drop(b, 2.3, 0.1, 6, 0.06); });
        P.acUnit(b, 6.6, 6.12, -4.4); P.acUnit(b, 8, 6.12, -4.4); skylight(b, -2.6, 6.12, -4.3, 1.4, 0.9); skylight(b, 0.4, 6.12, -4.3, 1.4, 0.9); skylight(b, 3.4, 6.12, -4.3, 1.4, 0.9); P.acUnit(b, -7.8, 7.52, -5.6); dish(b, -5.6, 7.52, -5.8, 0.55); tank(b, -7.9, 7.52, -3, 0.8); b.shadow(0, -5.6, 19, 5, 0.5, 0.9); b.shadow(-7, -4.2, 5.4, 6, 0.5, 0.9);
      }
      bikeRack(b, 8, -1.3, 3); P.bench(b, 4.4, -1.3, 0); bin(b, 3.1, -1.4, c1); P.bench(b, -1.6, -1.3, 0);
    }
  },
  store(b, lv, look, cut) {
    const { c1, c2 } = look; if (lv === 1) {
      if (!cut) {
        b.at(0, 0, 1.5, 0, () => { b.box(-0.9, 2.55, 0.12, 4.2, 0.26, 0.24, '#aeb8bd', { r: 0 }); }); b.at(3.5, 0, -1, H, () => { b.print('camisa', [10], -1.75, 0.95, 0.9, 1.2, { frame: WOOD, z: 0.02 }); meter(b, 1.8, 1.2, 0.05); }); aerial(b, 2.6, 3.12, -2.4, 1.5); P.acUnit(b, -2, 3.12, -2.2); b.shadow(0, -1, 7, 5, 0.5, 0.9);
      }
      b.at(-3.9, 0.09, 2.2, 0.3, () => { b.shadow(0, 0, 0.7, 0.5, 0.2, 0.7, 0.01); b.push(0, 0, 0.1, 0, -0.22); b.print('aviso', ['#27323a', '#ffe58a', 'CAMISA', 'NOVA', 'CHEGOU!'], 0, 0.12, 0.7, 0.85, { frame: WOOD, z: 0.02 }); b.pop(); b.push(0, 0, -0.1, PI, -0.22); b.box(0, 0.05, 0, 0.8, 1, 0.03, WOOD, { r: 0 }); b.pop(); }); bin(b, 4.4, 2.6, c1); return;
    }
    if (lv === 2) {
      if (!cut) { roofPipe(b, [[3.1, 2.7 + 1.58, -3.4], [3.1, 4.28, 0.4], [-4.8, 4.28, 0.4]]); skylight(b, 1.4, 4.12, -3.2, 1.6, 1); skylight(b, -1, 4.12, -3.2, 1.6, 1); aerial(b, 5.2, 4.12, -4.2, 1.6); b.push(0, 3.24, 1.3 + 0.62 + 0.75); letters(b, 'ABERTA', 0, 0.02, 0.26, lum(c2) > 0.35 ? c1 : WHITE, 2, shade(c1, 0.5)); b.pop(); b.at(6, 0, -1.4, H, () => { drop(b, 3.2, 0.1, 4, 0.055); badge(b, -2.75, 1.5, 0.9, 0.02, look, 0.05); }); b.shadow(0, -1.4, 12, 7, 0.5, 0.9); }
      bin(b, -4.6, 4.4, c1); bin(b, 4.4, 4.5, c2); bikeRack(b, 2.6, 5, 3); return;
    }
    if (!cut) {
      skylight(b, -1.6, 6.72, -3.2, 1.8, 1.1); skylight(b, 0.8, 6.72, -3.2, 1.8, 1.1); roofPipe(b, [[-6.6, 6.9, -3.8], [-6.6, 6.9, -0.4], [0.2, 6.9, -0.4]]); aerial(b, -7, 6.72, -5.2, 1.8); b.push(-3.4, 0, 1.83); for (const x of [-2.8, 0, 2.8]) flowerBox(b, x, 4.05, 2.1, ['#f2c14e', '#ffffff', '#e85d75']); b.pop(); b.at(7.75, 0, -2, H, () => { b.print('tenda', [], 2.5, 1.6, 2.2, 2.4, { frame: c2, z: 0.03 }); drop(b, 3.5, 0.1, 6.6, 0.06); }); b.shadow(0, -2, 15.5, 7.6, 0.5, 0.9); b.shadow(4.6, -0.7, 6.8, 7.6, 0.5, 0.9);
      portal(b, 4.6, 3.12, 1.7, 2.4, c2, { mat: 1 });
    }
    bin(b, -1.7, 5.4, c1); bikeRack(b, -4.2, 5.7, 4); for (const x of [2.6, 6.4]) pot(b, x, 4.1, 1.25, '#e9e4d8', 1);
  },
  office(b, lv, look, cut) {
    const { c1, c2, short } = look; if (lv === 1) {
      if (!cut) {
        b.at(0, 0, 1.8 + 2.72 - 0.3, 0, () => { b.print('letreiro', ['SEDE', shade(c1, 1)], 0, 2.42, 1.7, 0.36, { frame: WHITE, z: 0.03 }); badge(b, 0, 2.95, 0.62, 0.1, look, 0.04); }); b.at(0, 0, 1.8, 0, () => { for (const x of [-3.3, 3.3]) flowerBox(b, x, 0.78, 1.8, ['#e85d75', '#ffffff', '#f2c14e'], 0.3); pot(b, -1.25, 0.5, 0.95); pot(b, 1.25, 0.5, 0.95); b.sconce(1.5, 1.8); b.sconce(-1.05, 1.8); }); b.at(5, 0, -1.4, H, () => { meter(b, 0, 1.2, 0.05); }); b.skin(K.TIJOLO, () => { b.box(3, 5, -3.2, 0.7, 1.5, 0.7, '#b8664a', { r: 0 }); b.box(3, 6.5, -3.2, 0.86, 0.14, 0.86, '#a05a40', { r: 0 }); }); aerial(b, -2.2, 5.6, -1.5, 1.4); b.shadow(0, -1.4, 10, 6.4, 0.55, 0.9);
      }
      bin(b, 5.2, 3.2, c1); P.planter(b, 4.9, 4.7, 1.2, 0.7); return;
    }
    if (lv === 2) {
      if (!cut) {
        b.at(0, 0, 1.9, 0, () => { b.push(0, 0, 2.47); letters(b, 'SEDE', 0, 3.33, 0.2, c1, 2, shade(c1, 0.6)); b.pop(); badge(b, 0, 4.15, 1.35, 0.03, look, 0.07); for (const x of [-6.05, -3.62, 3.62, 6.05]) pilaster(b, x, 0.6, 5.9); b.skin(K.CONCRETO, () => { b.box(0, 3.3, 0.06, 12.9, 0.16, 0.2, '#e9e0d0', { r: 0 }); b.box(0, 6.28, 0.1, 13, 0.3, 0.3, '#efe6d6', { r: 0 }); for (let i = 0; i < 26; i++) b.box(-6.25 + i * 0.5, 6.12, 0.1, 0.2, 0.16, 0.22, '#e4dac8', { r: 0, bevel: 0 }); }); pot(b, -1.6, 0.6, 1.1, '#e9e4d8'); pot(b, 1.6, 0.6, 1.1, '#e9e4d8'); b.sconce(1.35, 2.05); b.sconce(-1.1, 2.05); steps3(b, 0, 2.45, 5.8, 3); }); b.at(6.3, 0, -1.6, H, () => { for (const x of [-3.35, 3.35]) pilaster(b, x, 0.6, 5.9); b.skin(K.CONCRETO, () => { b.box(0, 3.3, 0.06, 7.2, 0.16, 0.2, '#e9e0d0', { r: 0 }); b.box(0, 6.28, 0.1, 7.3, 0.3, 0.3, '#efe6d6', { r: 0 }); }); });
        roofPipe(b, [[3.2, 6.9, -4.2], [-4.6, 6.9, -4.2]]); skylight(b, 0, 6.72, -2.6, 2, 1.2); dish(b, 5.4, 6.72, -4.4, 0.6); aerial(b, -5.4, 6.72, -4.2, 1.9); b.shadow(0, -1.6, 12.6, 7, 0.5, 0.9);
      }
      P.bench(b, -6.4, 3.4, 0.3); bin(b, 6.6, 3, c1); return;
    }
    if (!cut) {
      b.push(0, 3.36, 3.6 + 0.0); letters(b, 'SEDE', 0, 0, 0.62, WHITE, 4, shade(c1, 0.55)); b.pop(); b.at(-2.9, 0, 0.23, 0, () => badge(b, 0, 8.05, 1.9, 0.03, look, 0.08)); b.at(7.7, 0, -1.3, H, () => { badge(b, 0.8, 1, 1.9, 0.02, look, 0.06); louver(b, -2.6, 0.6, 1.1, 1); drop(b, 3.4, 0.1, 4, 0.06); });
      for (const [x, z, s] of [[-6.4, 1.9, 1.3], [-5.2, -3.4, 1.2], [-6.6, -1, 1.5], [6.9, 1.8, 1.3], [0.4, 2, 1], [3.2, 2.1, 1.2], [6.9, -3.6, 1.3], [-5, 1.6, 1]]) { shrub(b, x, 4.13, z, s); } for (let i = 0; i < 130; i++) { const x = -7.2 + b.r() * 14.4, z = -4.6 + b.r() * 6.8; if (x > -4.5 && x < 6.2 && z < 0.9) continue; tuft(b, x, 4.12, z, 0.16 + b.r() * 0.14, i % 3 ? '#7fae4a' : '#a8c45e', 4); if (i % 6 === 0) flower(b, x, 4.38, z, 0.1, ['#f2c14e', '#e85d75', '#ffffff'][i % 3]); } P.bench(b, 4.6, 1.75, 0); const top = 13.12; dish(b, 4.6, top, -3.2, 0.7); aerial(b, 5.2, top, -1.2, 2.6); roofPipe(b, [[3.5, top + 0.16, -4.8], [0, top + 0.16, -4.8], [0, top + 0.16, -2]]); b.box(-0.6, top, -3.4, 1.3, 1.1, 1.2, '#dfe3e4', { r: 0.05 }); b.shadow(0, -1.3, 15.4, 7.6, 0.55, 0.9);
    }
    for (const x of [-1.9, 1.9]) pot(b, x, 3.5, 1.3, INK, 1); P.bench(b, -6.6, 3.7, 0); bin(b, -5.1, 3.7, c1); bikeRack(b, 6.2, 3.6, 3); void short;
  },
  pitch(b, lv, look) {
    const { c1, c2 } = look, W = 20.5, D = 12; if (lv > 1) { bin(b, -9.6, -7.2, c1); for (const s of [-1, 1]) for (const q of [-1, 1]) { b.limb([s * (W / 2 - 0.4), 0.1, q * (D / 2 - 0.4)], [s * (W / 2 - 0.4), 1, q * (D / 2 - 0.4)], 0.022, 0.022, WHITE, 6); b.flag(s * (W / 2 - 0.4), 0.68, q * (D / 2 - 0.4), 0.4, 0.28, [c2], 0.4); } }
    if (lv === 1) { for (let i = 0; i < 90; i++) { const x = (b.r() - 0.5) * (W + 1.4), z = (b.r() - 0.5) * (D + 1.4); if (Math.abs(x) < W / 2 - 0.8 && Math.abs(z) < D / 2 - 0.8 && b.r() < 0.7) continue; tuft(b, x, 0.1, z, 0.16 + b.r() * 0.12, '#8fae4c', 4); } }
  },
};
function shutters(b, x, y, w, h, col) { for (const s of [-1, 1]) { const X = x + s * (w / 2 + 0.38); b.box(X, y - 0.06, 0.07, 0.5, h + 0.12, 0.07, col, { r: 0 }); for (let i = 0; i < 9; i++) { b.push(X, y + 0.04 + i * h / 9.4, 0.108, 0, 0.5); b.box(0, 0, 0, 0.38, 0.085, 0.012, shade(col, 1.18), { r: 0, bevel: 0 }); b.pop(); } } }
const pilaster = (b, x, y0, y1) => b.skin(K.REBOCO, () => { b.box(x, y0, 0.04, 0.42, y1 - y0, 0.12, '#efe4cc', { r: 0 }); b.box(x, y0, 0.06, 0.54, 0.2, 0.18, '#e4dac8', { r: 0 }); b.box(x, y1 - 0.2, 0.06, 0.56, 0.2, 0.2, '#e4dac8', { r: 0 }); });
const steps3 = (b, x, z, w, n) => b.skin(K.CONCRETO, () => { for (let i = 0; i < n; i++) b.box(x, 0.06, z - 1.2 + (n - 1 - i) * 0.14, w - i * 0.1, 0.06 * (i + 1), 2.4, '#e2d7c2', { r: 0, bevel: 0.015 }); });
function shrub(b, x, y, z, s) { b.shadow(x, z, 0.5 * s, 0.5 * s, 0.3 * s, 0.6, y + 0.02); b.skin(K.FOLHA, () => { for (const [dx, dz, r] of [[0, 0, 0.42], [0.28, 0.1, 0.3], [-0.24, 0.18, 0.28]]) b.blob(x + dx * s, y + r * s * 0.8, z + dz * s, r * s, '#4a7f36', '#8fc25a', { jit: 0.1, detail: 1 }); }); }
function signPost(b, x, z, look) { b.at(x, 0, z, 0, () => { b.print('letreiro', ['CATEGORIAS DE BASE', WHITE], 0, 0.52, 1.8, 0.32, { frame: WOOD, z: 0.02 }); }); void look; }
