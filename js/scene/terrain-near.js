// O lote visto de perto: o que só aparece quando a câmera chega (capim, juntas da calçada, bicicleta, lixeira, folhas da cerca viva…).
// Tudo fica num grupo chamado 'perto', invisível na visão geral. Quem liga e desliga é index.js, pela distância da câmera.
import * as THREE from './three.js';
import { Builder, C, shade, rng } from './geo.js';
import { LOT, GATE, PLAZA, PLOTS, IDS, halfWidthAt } from './layout.js';
import { line, INK, STEEL, WHITE } from './props.js';
import { Blobs } from './people.js';

const PI = Math.PI;
/** Junta instâncias de uma peça pequena: put(x, y, z, ry, escala, cor). */
class Scatter {
  constructor() { this.L = []; }
  put(x, y, z, ry, s, col, rx = 0) { this.L.push([x, y, z, ry, s, C(col), rx]); }
  mesh(geo, mat) {
    const m = new THREE.InstancedMesh(geo, mat, this.L.length), d = new THREE.Object3D(), c = new THREE.Color(); d.rotation.order = 'YXZ';
    this.L.forEach(([x, y, z, ry, s, q, rx], i) => { d.position.set(x, y, z); d.rotation.set(rx, ry, 0); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setRGB(...q)); });
    m.receiveShadow = true; m.computeBoundingSphere(); return m;
  }
}
const piece = (mats, fn) => { const b = new Builder(5); fn(b); return b.build(mats, { merge: true }).children[0].geometry; };
/** Folha: losango dobrado, com normal para cima para não virar mancha preta. */
export const leafGeo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0.3, 0.12, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, -0.3, 0.12, 0].map((v) => v), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(18).fill(1), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0.35, 0.94, 0, 0.35, 0.94, 0, 0.35, 0.94, 0, -0.35, 0.94, 0, -0.35, 0.94, 0, -0.35, 0.94, 0], 3)); return g; };

/** Gramado livre: fora de obra, estádio, praça, caminho e rua. */
function onGrass(x, z, lv) {
  if (z > 45.6 || Math.abs(x) > halfWidthAt(Math.min(z, 34), 2.2) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.7) return false;
  if (x > -36 && x < -28.4 && z > 23 && z < 28.4) return false; // vestiário anexo ao campo de treino (js/scene/life.js): sem capim nem flor atravessando o piso
  const sx = Math.max(0, Math.abs(x) - 18), sz = Math.max(0, Math.abs(z + 3) - 12.4), q = Math.hypot(sx, sz); if (lv > 1 ? q < 15 : q > 11.8 && q < 14.4 || Math.abs(x) < 19.5 && Math.abs(z + 3) < 14) return false;
  for (const id of IDS) { if (id === 'stadium') continue; const p = PLOTS[id], px = p.x + (id === 'pitch' ? 2 : 0); if (Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2) return false; if (Math.abs(x - px) < 1.9 && Math.abs(z) < Math.abs(p.z) && z * p.z > 0) return false; }
  return !(Math.abs(x - PLAZA.x) < 2.7 && z > 18);
}

function bike(b, x, z, ry, col, tilt = 0.16) {
  b.push(x, 0.05, z, ry, 0, tilt); b.push(0, 0, 0, PI / 2);
  for (const q of [-0.52, 0.52]) { for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, c = (i + 1) / 12 * 2 * PI, p = (t) => [q + Math.cos(t) * 0.33, 0.34 + Math.sin(t) * 0.33, 0]; b.limb(p(a), p(c), 0.028, 0.028, INK, 4); if (i % 3 === 0) b.limb([q, 0.34, 0], p(a), 0.008, 0.008, STEEL, 3); } b.limb([q, 0.34, -0.05], [q, 0.34, 0.05], 0.035, 0.035, STEEL, 5); }
  for (const [p, q] of [[[-0.52, 0.34], [-0.16, 0.8]], [[-0.52, 0.34], [-0.05, 0.32]], [[-0.05, 0.32], [-0.18, 0.92]], [[-0.05, 0.32], [0.38, 0.78]], [[-0.16, 0.8], [0.36, 0.84]], [[0.52, 0.34], [0.34, 0.98]]]) b.limb([...p, 0], [...q, 0], 0.024, 0.024, col, 5);
  b.box(-0.2, 0.92, 0, 0.26, 0.05, 0.13, INK, { r: 0 }); b.limb([0.33, 0.99, -0.24], [0.33, 0.99, 0.24], 0.02, 0.02, STEEL, 4); b.box(-0.55, 0.72, 0, 0.36, 0.03, 0.15, STEEL, { r: 0 }); b.pop(); b.pop();
}
function bin(b, x, z, ry, col) { b.at(x, 0.05, z, ry, () => { for (const s of [-0.24, 0.24]) b.limb([s, 0, 0], [s, 1.05, 0], 0.03, 0.03, INK, 5); b.cyl(0, 0.32, 0, 0.17, 0.22, 0.55, col, { seg: 12, top: '#1f2529' }); b.cyl(0, 0.83, 0, 0.235, 0.235, 0.05, shade(col, 1.2), { seg: 12, top: '#1f2529' }); b.box(0, 0.52, 0.2, 0.16, 0.14, 0.03, WHITE, { r: 0 }); }); }
function fountain(b, x, z, ry, col) { b.at(x, 0.05, z, ry, () => { b.box(0, 0, 0, 0.62, 0.82, 0.42, '#d9d2c4', { r: 0.05, bevel: 0.04 }); b.box(0, 0.82, 0.03, 0.74, 0.1, 0.54, STEEL, { r: 0.05, bevel: 0.03 }); b.box(0, 0.925, 0.05, 0.5, 0.005, 0.3, '#7fb9cc', { r: 0 }); b.box(0, 0.82, -0.22, 0.74, 0.34, 0.07, col, { r: 0 }); for (const s of [-0.16, 0.16]) { b.limb([s, 0.9, -0.16], [s, 1.08, -0.12], 0.018, 0.018, STEEL, 5); b.limb([s, 1.08, -0.12], [s, 1.04, 0.02], 0.018, 0.014, STEEL, 5); } }); }
function signPost(b, x, z, ry, kind) { b.at(x, 0.05, z, ry, () => { b.limb([0, 0, 0], [0, 2.35, 0], 0.035, 0.035, STEEL, 6); b.push(0, 2.05, 0.05, 0, PI / 2); if (kind === 'pare') { b.cyl(0, 0, 0, 0.36, 0.36, 0.03, WHITE, { seg: 8 }); b.cyl(0, 0.03, 0, 0.32, 0.32, 0.01, '#c8322b', { seg: 8 }); b.pop(); b.push(0, 0, 0.09); b.text('PARE', 0, 1.99, 0.034, WHITE, 0.01); } else { b.cyl(0, 0, 0, 0.32, 0.32, 0.03, '#c8322b', { seg: 16 }); b.cyl(0, 0.03, 0, 0.25, 0.25, 0.01, WHITE, { seg: 16 }); b.pop(); b.push(0, 0, 0.09); b.text('30', 0, 1.96, 0.045, INK, 0.01); } b.pop(); }); }
/** Acabamento dos carros parados (props.js, car): para-choque, placa, maçaneta, retrovisor, colunas. `old`: bagageiro e ferrugem. */
function carTrim(b, x, z, ry, col, old) {
  b.push(x, 0, z, ry); const cr = old ? '#c3c9cb' : '#23282c';
  for (const s of [-1, 1]) {
    b.box(s * 1.58, 0.32, 0, 0.12, 0.15, 1.36, cr, { r: 0 }); b.box(s * 1.65, 0.34, 0, 0.02, 0.11, 0.36, '#e9e9e4', { r: 0 }); b.box(0, 0.52, s * 0.732, 2.5, 0.035, 0.02, old ? cr : shade(col, 0.75), { r: 0 });
    for (const q of [-0.62, 0.32]) { b.box(q, 0.67, s * 0.738, 0.15, 0.035, 0.03, cr, { r: 0 }); b.box(q + 0.32, 0.36, s * 0.728, 0.02, 0.44, 0.012, shade(col, 0.6), { r: 0 }); } b.box(0.62, 0.86, s * 0.76, 0.1, 0.12, 0.14, cr, { r: 0 });
    b.limb([-0.12, 0.85, s * 0.655], [-0.14, 1.35, s * 0.46], 0.035, 0.03, col, 4); for (const q of [-0.95, 0.95]) for (let i = 0; i < 6; i++) { const a = i / 6 * PI, c = (i + 1) / 6 * PI, p = (t) => [q + Math.cos(t) * 0.36, 0.3 + Math.sin(t) * 0.36, s * 0.735]; b.limb(p(a), p(c), 0.028, 0.028, shade(col, 0.7), 4); }
  }
  for (let i = -2; i < 3; i++) b.box(1.555, 0.5, i * 0.09, 0.03, 0.14, 0.05, INK, { r: 0 });
  if (old) { for (const s of [-0.38, 0.38]) b.limb([-0.75, 1.46, s], [0.45, 1.46, s], 0.022, 0.022, cr, 4); for (let i = 0; i < 6; i++) b.limb([-0.7 + i * 0.22, 1.46, -0.4], [-0.7 + i * 0.22, 1.46, 0.4], 0.018, 0.018, cr, 4); b.box(-0.45, 1.47, 0.05, 0.5, 0.2, 0.34, '#8a5a34', { r: 0 }); b.box(-0.45, 1.55, 0.05, 0.52, 0.03, 0.36, '#c9a15e', { r: 0 }); b.box(-1.12, 0.36, 0.734, 0.3, 0.12, 0.014, '#9a5a34', { r: 0 }); b.box(1.2, 0.36, 0.734, 0.24, 0.09, 0.014, '#a4623a', { r: 0 }); b.box(0.9, 0.855, -0.3, 0.34, 0.006, 0.26, '#a06a48', { r: 0 }); }
  b.pop();
}

export function makeNear(mats, lv, { trees, hedges, walls, lamps }) {
  const g = new THREE.Group(); g.name = 'perto'; g.visible = false; const b = new Builder(19), r = rng(61), tuft = new Scatter(), bloom = new Scatter(), leaf = new Scatter(), blobs = [], junk = [];
  const drop = (x, z, w, d = w, y = 0.115) => blobs.push([x, y, z, w, d]);
  // Capim em touceira: mais alto junto de árvore, cerca e muro, ralo no meio do gramado.
  const G = lv ? ['#5f9238', '#74a844', '#86b552', '#9dbb5a'] : ['#6f9440', '#8aa24b', '#a5a558', '#bdb066']; const blade = (x, z, s) => tuft.put(x, 0, z, r() * 6.3, s, G[(r() * 4) | 0]);
  for (let i = 0; i < 5200; i++) { const x = (r() - 0.5) * 88, z = -54 + r() * 100; if (Math.sin(x * 0.31 + z * 0.17) + Math.sin(z * 0.43 - x * 0.11) < r() * 2.4 - 1.5 || !onGrass(x, z, lv)) continue; blade(x, z, (lv > 1 ? 0.75 : lv ? 1.05 : 1.4) * (0.6 + r() * 0.7)); if (r() < (lv ? 0.05 : 0.09)) bloom.put(x + 0.2, 0.16 + r() * 0.08, z, r() * 6, 0.7 + r() * 0.5, ['#f7f3e6', '#f2c93c', '#f7f3e6', '#d987c0'][(r() * 4) | 0]); }
  for (const [sp, x, z, s] of trees) { if (sp === 'tuft') continue; const bush = sp === 'bush'; drop(x, z, (bush ? 2.4 : 1.7) * s); for (let i = 0; i < (bush ? 4 : 9); i++) { const a = r() * 6.3, q = (bush ? 0.75 : 0.35) * s + r() * 0.35; blade(x + Math.cos(a) * q, z + Math.sin(a) * q, 0.8 + r() * 0.6); } if (!bush && sp !== 'palm') { const c = { ipeY: ['#f6c21c', '#ffdf5a'], ipeP: ['#e879b4', '#f7a9d0'] }[sp] || ['#8a9a45', '#a98a4a', '#6f8f3f']; for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = 0.5 + Math.sqrt(r()) * 2.1 * s; leaf.put(x + Math.cos(a) * q, 0.1 + (z > 47 ? 0.03 : 0), z + Math.sin(a) * q, r() * 6.3, 0.2 + r() * 0.12, c[(r() * c.length) | 0]); } } }
  // Cerca viva: folha solta na superfície, para a caixa aparada virar planta.
  for (const [x, z, L, ry, h, w] of hedges) { const c = Math.cos(ry), s = Math.sin(ry), n = Math.round(L * 15); for (let i = 0; i < n; i++) { const u = (r() - 0.5) * L, top = r() < 0.55, v = top ? (r() - 0.5) * w : (r() < 0.8 ? 1 : -1) * w * 0.51, y = top ? h + 0.01 : 0.12 + r() * (h - 0.2); leaf.put(x + u * c + v * s, y, z - u * s + v * c, r() * 6.3, 0.2 + r() * 0.16, shade(['#5c9a40', '#79b04c', '#8fc25a'][(r() * 3) | 0], top ? 1.05 : 0.8), top ? (r() - 0.5) * 0.9 : (r() - 0.5) * 2.4); } }
  for (const [x, z] of lamps) { drop(x, z, 0.95); b.cyl(x, 0.04, z, 0.3, 0.27, 0.07, '#b9b2a4', { seg: 10 }); b.cyl(x, 0.95, z, 0.095, 0.095, 0.05, STEEL, { seg: 8 }); }
  for (const a of [0.5, 2.64, 3.7, 5.7]) drop(PLAZA.x + Math.cos(a) * 4.3, PLAZA.z + Math.sin(a) * 4.3, 2.3, 2.3, 0.1);

  // A estátua do pai: cabelo, gola, número nas costas, calção e meião por cima da figura (terrain.js, monument).
  { const k = lv ? 1.45 : 1.3, m = lv ? '#a06f38' : '#946736', dk = shade(m, 0.7), li = shade(m, 1.3); b.push(PLAZA.x, lv ? 0.05 : 0.03, PLAZA.z, 0.45); b.push(0, lv ? 2.3 : 1.24, 0, 0, 0, 0, k);
    b.blob(0, 2.2, -0.035, 0.235, dk, m, { jit: 0.09, detail: 2, sy: 0.95 }); b.box(0, 2.1, 0.215, 0.045, 0.09, 0.05, li, { r: 0 }); for (const s of [-1, 1]) { b.box(s * 0.085, 2.17, 0.205, 0.07, 0.02, 0.03, dk, { r: 0 }); b.blob(s * 0.235, 2.1, 0, 0.05, m, li, { detail: 0 }); } b.box(0, 2.02, 0.21, 0.1, 0.018, 0.03, dk, { r: 0 });
    b.cyl(0, 1.84, 0, 0.17, 0.12, 0.05, li, { seg: 12, cap: false }); b.cyl(0, 1.17, 0, 0.275, 0.272, 0.05, dk, { seg: 12, cap: false }); b.cyl(-0.09, 0.8, 0, 0.205, 0.2, 0.14, li, { seg: 10 }); for (const y of [0.42, 0.36]) b.cyl(-0.115, y, 0, 0.155, 0.155, 0.03, li, { seg: 10 }); b.at(0, 0, 0, PI, () => b.at(0, 1.34, 0.31, 0, () => b.text('10', 0, 0, 0.05, li, 0.06))); b.pop();
    b.box(0, lv ? 1.27 : 0.66, lv ? 1.0 : 0.915, 0.66, 0.05, 0.02, '#6b4a1e', { r: 0 }); b.box(0, lv ? 1.4 : 0.77, lv ? 1.0 : 0.915, 0.5, 0.04, 0.02, '#6b4a1e', { r: 0 }); if (lv) b.box(0, 1.53, 1.0, 0.58, 0.05, 0.02, '#6b4a1e', { r: 0 }); b.pop(); }

  if (lv) {
    const seam = lv > 1 ? '#b9b09f' : '#ad9a72', y = 0.062;
    for (let x = -45; x < 46; x += 1.2) line(b, x, 47.42, x, 48.46, 0.035, y, seam); line(b, -46.4, 47.95, 46.4, 47.95, 0.03, y, seam); for (let x = -45; x < 46; x += 1.2) if (Math.abs(x - GATE.x) > 4.6) line(b, x, 54.14, x, 55.1, 0.035, y, seam);
    for (const z of [48.6, 54]) for (let x = -45.5; x < 46; x += 1) if (z < 50 || Math.abs(x - GATE.x) > 4.4) b.box(x, 0.02, z, 0.025, 0.146, 0.232, '#b3aa99', { r: 0, ao: 0 });   // juntas do meio-fio
    for (let z = 39.6; z < 47.2; z += 0.85) line(b, GATE.x - 2.05, z, GATE.x + 2.05, z, 0.035, y, '#c0a882'); for (let z = 23; z < 30.4; z += 0.85) line(b, PLAZA.x - 2.05, z, PLAZA.x + 2.05, z, 0.035, y, '#c0a882');
    for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI; line(b, PLAZA.x + Math.cos(a) * 3.05, PLAZA.z + Math.sin(a) * 3.05, PLAZA.x + Math.cos(a) * 5.1, PLAZA.z + Math.sin(a) * 5.1, 0.035, 0.1, '#bda67c'); }
    // Rua usada: tampa de bueiro, boca de lobo, remendo, marca de pneu, folha na sarjeta.
    if (lv > 1) { for (const [x, w, d] of [[-30, 2.2, 1.3], [-8.5, 1.5, 1.8], [26, 2.6, 1.2], [38, 1.4, 1.5]]) b.patch(x, 50.2 + (x & 1), 0.9 * w / 2, 0.038, '#535960', 1.5, 9); for (const s of [-0.7, 0.7]) for (const z of [50, 52.7]) line(b, -46, z + s, 46, z + s, 0.3, 0.036, '#575e64'); for (let i = 0; i < 16; i++) { let x = -44 + r() * 88, z = 49.2 + r() * 4.2; for (let k = 0; k < 5; k++) { const nx = x + 0.3 + r() * 0.4, nz = z + (r() - 0.5) * 0.5; line(b, x, z, nx, nz, 0.03, 0.043, '#43494f'); x = nx; z = nz; } } }
    for (const x of [-24, 12.6, 33]) { b.cyl(x, 0.03, 51.3, 0.42, 0.42, 0.024, '#474c50', { seg: 14, top: '#6b7175' }); for (let i = -2; i < 3; i++) line(b, x - 0.28, 51.3 + i * 0.12, x + 0.28, 51.3 + i * 0.12, 0.04, 0.058, '#474c50'); }
    for (const x of [-33, -9, 28]) { b.box(x, 0.02, 48.68, 0.95, 0.05, 0.3, '#5a6065', { r: 0 }); for (let i = 0; i < 6; i++) b.box(x - 0.38 + i * 0.15, 0.04, 48.68, 0.06, 0.04, 0.26, '#1c2023', { r: 0 }); }
    for (let i = 0; i < 150; i++) { const x = -45 + r() * 90; leaf.put(x, 0.075, (r() < 0.6 ? 48.8 + r() * r() * 0.8 : 47.5 + r()) , r() * 6.3, 0.14 + r() * 0.12, ['#b98f45', '#8a9a45', '#d9b04a'][(r() * 3) | 0]); }
    bin(b, 3.7, 47.68, 0, lv > 1 ? '#2f7d5a' : '#c8792f'); bin(b, 25.4, 47.68, 0, lv > 1 ? '#2f6fb0' : '#c8792f'); bin(b, 13.6, 36.6, -PI / 2, lv > 1 ? '#2f7d5a' : '#c8792f'); fountain(b, 2.2, 36.4, PI / 2, '#5aa595'); for (const [x, z] of [[3.7, 47.68], [25.4, 47.68], [13.6, 36.6]]) drop(x, z, 0.95); drop(2.2, 36.4, 1.5);
    bike(b, 16.9, 47.0, PI / 2 + 0.05, '#c8322b', -0.2); bike(b, 18.8, 47.02, PI / 2 - 0.04, '#2f6fb0', -0.2); bike(b, -9.4, 47.0, -PI / 2, '#3a8a55', 0.2); for (const x of [16.9, 18.8, -9.4]) drop(x, 47.1, 1.9, 0.7);
    signPost(b, 44.2, 48.1, 0.3, 'pare'); signPost(b, -28, 48.1, 0.1, '30'); drop(44.2, 48.1, 0.6); drop(-28, 48.1, 0.6);
    for (const [x, z, a, c] of [[-14, 53.05, 0, '#d9483b'], [21, 49.55, PI, '#3f7fb5'], ...(lv > 1 ? [[27.5, 53.05, 0.02, '#f1ede2']] : [])]) { carTrim(b, x, z, a, c); drop(x, z, 4.1, 2.4, 0.075); }
    // Muro da vila: reboco caído com o tijolo à mostra e umidade na base; na cidade, chapim e friso do pilar.
    if (lv < 2) for (const [x0, x1] of walls) { for (let x = x0 + 1; x < x1 - 1; x += 1.6 + r() * 2.6) { const w = 0.3 + r() * 0.7, h = 0.14 + r() * 0.3; b.box(x, r() < 0.5 ? 0.06 : 0.3 + r() * 0.3, GATE.z + 0.172, w, h, 0.012, '#b4714e', { r: 0, ao: 0 }); b.box(x + 0.1, 0.07, GATE.z + 0.176, w * 0.8, 0.025, 0.012, '#d9cbb0', { r: 0, ao: 0 }); } for (let x = x0; x < x1; x += 0.44) b.box(x + 0.22, 1.18, GATE.z, 0.02, 0.012, 0.52, '#8f4a34', { r: 0, ao: 0 }); }
    // Portal: base de pedra, friso e interfone.
    for (const s of [-2.9, 2.9]) { b.box(GATE.x + s, 0.6, GATE.z, 1.18, 0.07, 1.18, '#c3b59c', { r: 0 }); b.box(GATE.x + s, 3.0, GATE.z, 1.18, 0.09, 1.18, '#c3b59c', { r: 0 }); b.box(GATE.x + s, 1.5, GATE.z + 0.56, 0.62, 0.9, 0.03, '#e2d6bf', { r: 0 }); drop(GATE.x + s, GATE.z, 2.2); } b.box(GATE.x + 2.9, 1.55, GATE.z + 0.6, 0.22, 0.32, 0.05, INK, { r: 0 }); b.box(GATE.x + 2.9, 1.72, GATE.z + 0.63, 0.13, 0.08, 0.01, '#8fe0c0', { r: 0 });
  } else {
    carTrim(b, 17.4, 49.2, 0.12, '#8fb0bb', true); drop(17.4, 49.2, 4.1, 2.5, 0.06); bike(b, 12.1, 47.0, PI / 2 + 0.06, '#7a4a34', -0.22); drop(12.1, 47.1, 1.9, 0.7);
    // Pedrinha solta, trilha riscada de pneu, galinhas no terreiro.
    for (let i = 0; i < 260; i++) { const x = -46 + r() * 92, z = 49 + r() * 4.6, s = 0.05 + r() * r() * 0.12; b.push(x, 0.02, z, r() * 6); b.box(0, 0, 0, s * 1.5, s * 0.8, s, ['#9d8f7c', '#c9b596', '#86796a'][i % 3], { r: 0, ao: 0 }); b.pop(); }
    for (const q of [-1.15, 1.15]) for (let x = -46; x < 46; x += 0.34) line(b, x, 51.3 + q - 0.22, x + 0.1, 51.3 + q + 0.22, 0.05, 0.05, '#946c46');
    for (const [x, z, a, c] of [[13.5, 32, 0.4, '#f3ede0'], [14.4, 31.2, 2.2, '#a5562f'], [15.2, 32.4, 4, '#f3ede0'], [1.2, 33.2, 1.2, '#3a2f2a'], [0.6, 32.1, 5, '#a5562f']]) { b.push(x, 0.02, z, a, 0, 0, 1.15); b.blob(0, 0.27, 0, 0.17, shade(c, 0.8), c, { detail: 1, jit: 0.04, sz: 1.35, sy: 0.95 }); b.limb([0, 0.33, 0.14], [0, 0.52, 0.23], 0.07, 0.045, c, 6); b.blob(0, 0.54, 0.25, 0.062, c, c, { detail: 1, jit: 0 }); b.box(0, 0.58, 0.25, 0.018, 0.06, 0.09, '#d0352a', { r: 0 }); b.limb([0, 0.535, 0.29], [0, 0.52, 0.36], 0.02, 0.002, '#e8a83a', 4); b.limb([0, 0.3, -0.16], [0, 0.48, -0.32], 0.08, 0.02, shade(c, 0.75), 5); for (const s of [-0.05, 0.05]) b.limb([s, 0, 0.02], [s, 0.17, 0], 0.012, 0.014, '#e8a83a', 3); b.pop(); drop(x, z, 0.65, 0.65, 0.06); }
    for (const s of [-2.9, 2.9]) { drop(GATE.x + s, GATE.z, 1.3, 1.3, 0.06); for (const y of [0.9, 1.0, 1.1]) b.cyl(GATE.x + s, y, GATE.z, 0.295, 0.29, 0.03, '#6b6f70', { seg: 8, cap: false }); }
  }
  g.add(b.build(mats, { merge: true }));
  const T = piece(mats, (q) => { for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, h = 0.22 + (i * 37 % 10) * 0.018, k = 0.05, o = 0.13 + (i % 3) * 0.04, c = Math.cos(a), s = Math.sin(a); q.tri([-s * k, 0, c * k], [s * k, 0, -c * k], [c * o, h, s * o], [0.62, 0.62, 0.62], 'matte', [0.62, 0.62, 0.62], [1.25, 1.25, 1.15]); } }), n = T.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.25, 1, n.getZ(i) * 0.25);
  const F = piece(mats, (q) => { for (let i = 0; i < 5; i++) { const a = i * 1.257, c = Math.cos(a), s = Math.sin(a); q.tri([0, 0.02, 0], [c * 0.09 - s * 0.04, 0.035, s * 0.09 + c * 0.04], [c * 0.09 + s * 0.04, 0.035, s * 0.09 - c * 0.04], '#ffffff'); } });
  g.add(tuft.mesh(T, mats.leaf), bloom.mesh(F, mats.leaf), leaf.mesh(leafGeo(), mats.leaf));
  const B = new Blobs(blobs.length); blobs.forEach(([x, y, z, w, d], i) => B.place(i, x, y, z, w, d)); B.mesh.count = blobs.length; B.mat.opacity = 0.55; g.add(B.mesh); junk.push(B);
  g.userData.dispose = () => junk.forEach((q) => q.dispose()); return g;
}
