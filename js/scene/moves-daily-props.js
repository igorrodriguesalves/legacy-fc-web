// Objetos do dia a dia: tudo o que alguém segura, empurra ou deixa no chão e que não existe na malha dos atores (camisa, bandeja, troféu, barra da puxada, bola suíça...).
//
// Todas as peças saem numa malha só, refeita a cada quadro com as peças em uso: uma chamada de desenho de perto e nenhuma na visão geral.
//   const T = new Things(actors, mats)
//   T.add(cena, modelo, { who: p, bone, at, rot, level })   presa a um osso do ator p (level: fica na horizontal, só acompanha o rumo)
//   T.add(cena, modelo, { who: p, hands: 1, at, rot })      entre as duas mãos (bar: 1 alinha o eixo x de uma mão à outra)
//   T.add(cena, modelo, { x, y, z, f, rot, s })             parada na cena (coordenadas do lote); fn(peça) roda antes de cada quadro e pode mexer nela
//   T.cord(cena, r, cor, () => [[x, y, z], [x, y, z]])      cabo ou elástico entre dois pontos do mundo
//   T.burst(cena, 'water' | 'note' | 'dust', x, y, z)       punhado de pingos, notas ou poeira que cai e some
// add devolve a peça: mexa em on, x, y, z, f, rot, s, at à vontade; T.drop(peça) tira; T.clear(cena) limpa.
import * as THREE from './three.js';
import { Builder, shade, mix } from './geo.js';
import { jersey, INK, WHITE, STEEL, cone, ball } from './props.js';

const PI = Math.PI, H = PI / 2, WOOD = '#b9793f', PAPER = '#fbfaf4';
/** Modelos: y para cima, origem onde a mão pega (ou no chão, quando a peça fica apoiada). */
const M = {
  // Mão
  cup(b) { b.cyl(0, -0.05, 0, 0.035, 0.045, 0.12, '#f2f4f2', { seg: 8, top: '#8a5a34' }); },
  glass(b) { b.cyl(0, -0.06, 0, 0.035, 0.042, 0.14, '#bfe3ef', { seg: 8, top: '#e9f7fb' }); },
  fork(b) { b.box(0, 0, 0, 0.014, 0.2, 0.014, STEEL, { r: 0 }); b.box(0, 0.2, 0, 0.04, 0.05, 0.012, STEEL, { r: 0 }); },
  pencil(b) { b.cyl(0, -0.05, 0, 0.004, 0.009, 0.04, '#e8c79a', { seg: 5 }); b.cyl(0, -0.01, 0, 0.009, 0.009, 0.15, '#f2b91d', { seg: 5 }); },
  pen(b) { b.cyl(0, -0.05, 0, 0.004, 0.009, 0.19, '#1f4fa0', { seg: 5 }); },
  watch(b) { b.push(0, 0, 0, 0, H); b.cyl(0, -0.012, 0, 0.045, 0.045, 0.028, '#22282c', { seg: 10, top: '#dff2d8' }); b.pop(); b.box(0, 0.045, 0, 0.018, 0.022, 0.016, '#f2b91d', { r: 0 }); },
  phone(b) { b.box(0, -0.07, 0, 0.075, 0.15, 0.012, '#15191c', { r: 0 }); b.box(0, -0.062, 0.007, 0.064, 0.132, 0.003, '#8fd0ff', { r: 0, ao: 0 }); },
  handset(b, c) { b.box(0, -0.1, 0, 0.045, 0.2, 0.035, INK, { r: 0 }); b.box(0, 0.07, 0.026, 0.05, 0.05, 0.03, INK, { r: 0 }); b.box(0, -0.12, 0.026, 0.05, 0.05, 0.03, INK, { r: 0 }); },
  cloth(b) { b.box(0, -0.02, 0, 0.17, 0.03, 0.13, '#f7d774', { r: 0 }); b.box(0.05, -0.06, 0.02, 0.09, 0.05, 0.1, '#f3cc5a', { r: 0 }); },
  roll(b) { b.push(0, 0, 0, 0, 0, H); b.cyl(0, -0.035, 0, 0.045, 0.045, 0.07, '#f7f4ea', { seg: 9, top: '#e0d8c4' }); b.pop(); },
  brush(b) { b.box(0, -0.02, 0, 0.16, 0.03, 0.05, WOOD, { r: 0 }); b.box(0, -0.055, 0, 0.14, 0.035, 0.04, '#efe6cf', { r: 0 }); },
  boot(b) { b.box(0, 0, 0.03, 0.085, 0.07, 0.25, '#e2572b', { r: 0 }); b.box(0, 0.06, -0.05, 0.08, 0.06, 0.1, '#e2572b', { r: 0 }); b.box(0, -0.018, 0.03, 0.09, 0.02, 0.26, WHITE, { r: 0 }); },
  ticket(b, c1, c2) { b.box(0, 0, 0, 0.17, 0.08, 0.006, c2, { r: 0 }); b.box(-0.05, 0.012, 0.004, 0.03, 0.056, 0.003, c1, { r: 0 }); },
  roller(b, c) { b.box(0, -0.03, 0, 0.02, 0.9, 0.02, WOOD, { r: 0 }); },
  hose(b) { b.push(0, 0, 0, 0, H); b.cyl(0, 0, 0, 0.022, 0.03, 0.2, '#f2b91d', { seg: 7 }); b.pop(); },
  // Papel e tela
  sheet(b) { b.box(0, -0.15, 0, 0.21, 0.3, 0.005, PAPER, { r: 0, ao: 0 }); for (let i = 0; i < 6; i++) b.box(-0.01 + (i % 2) * 0.012, 0.09 - i * 0.036, 0.004, 0.15 - (i % 3) * 0.02, 0.008, 0.002, '#8a97a3', { r: 0, ao: 0 }); },
  xray(b) { b.box(0, -0.19, 0, 0.3, 0.38, 0.006, '#16334a', { r: 0, ao: 0 }); for (const s of [-1, 1]) { b.box(s * 0.055, -0.16, 0.005, 0.045, 0.15, 0.003, '#cfeaf5', { r: 0, ao: 0 }); b.box(s * 0.055, 0.02, 0.005, 0.045, 0.14, 0.003, '#cfeaf5', { r: 0, ao: 0 }); b.box(s * 0.055, -0.015, 0.005, 0.062, 0.035, 0.003, '#eaf7fc', { r: 0, ao: 0 }); } b.box(0.055, 0.0, 0.008, 0.075, 0.075, 0.002, '#e8604a', { r: 0, ao: 0 }); b.box(0.055, 0.012, 0.0095, 0.05, 0.05, 0.002, '#eaf7fc', { r: 0, ao: 0 }); },
  book(b, c) { for (const s of [-1, 1]) { b.push(s * 0.075, 0, 0, 0, 0, s * -0.22); b.box(0, -0.012, 0, 0.15, 0.012, 0.21, c, { r: 0 }); b.box(0, 0, 0, 0.138, 0.018, 0.195, PAPER, { r: 0 }); b.pop(); } },
  notebook(b) { b.box(0, 0, 0, 0.21, 0.012, 0.27, PAPER, { r: 0 }); for (let i = 0; i < 5; i++) b.box(0, 0.013, -0.08 + i * 0.04, 0.16, 0.002, 0.008, '#8fa9c4', { r: 0, ao: 0 }); },
  tactics(b) { b.box(0, -0.16, 0, 0.44, 0.32, 0.02, '#dfe3e4', { r: 0 }); b.box(0, -0.14, 0.012, 0.4, 0.28, 0.004, '#3f9c4d', { r: 0, ao: 0 }); b.box(0, -0.14, 0.017, 0.008, 0.28, 0.002, WHITE, { r: 0, ao: 0 }); for (let i = 0; i < 8; i++) b.box(-0.15 + (i % 4) * 0.1, -0.1 + ((i * 5) % 8) * 0.03, 0.017, 0.026, 0.026, 0.006, i % 2 ? '#ffd83b' : '#e8432f', { r: 0, ao: 0 }); },
  // Pano
  shirt(b, c1, c2) { b.push(0, -0.6, 0); jersey(b, 0, 0, 0.38, c1, c2, 0.09); b.pop(); },
  fold(b, c1, c2) { b.box(0, 0, 0, 0.32, 0.05, 0.28, c1, { r: 0 }); b.box(0, 0.05, 0.09, 0.12, 0.012, 0.05, c2, { r: 0 }); },
  pile(b, c1, c2) { for (let i = 0; i < 5; i++) b.box((i % 2) * 0.012, -0.06 + i * 0.052, 0, 0.34, 0.048, 0.28, i % 2 ? c2 : c1, { r: 0 }); },
  towelHead(b) { b.push(0, 0.13, 0.0); b.cyl(0, 0.0, -0.008, 0.14, 0.13, 0.12, '#f7f6f1', { seg: 9, cap: false }); b.cyl(0, 0.12, -0.008, 0.13, 0.05, 0.075, '#ffffff', { seg: 9 }); for (const s of [-1, 1]) b.box(s * 0.115, -0.24, 0.005, 0.045, 0.27, 0.17, '#f7f6f1', { r: 0 }); b.box(0, -0.2, -0.125, 0.22, 0.24, 0.035, '#efede4', { r: 0 }); b.pop(); },
  headphones(b, c) { for (const s of [-1, 1]) { b.push(s * 0.1, 0.115, 0, 0, 0, H); b.cyl(0, -0.02, 0, 0.045, 0.045, 0.045, c, { seg: 8 }); b.pop(); } b.limb([-0.1, 0.14, 0], [-0.07, 0.275, 0], 0.014, 0.014, INK, 4); b.limb([0.1, 0.14, 0], [0.07, 0.275, 0], 0.014, 0.014, INK, 4); b.limb([-0.07, 0.275, 0], [0.07, 0.275, 0], 0.014, 0.014, INK, 4); },
  // Duas mãos
  cake(b, c1, c2) { b.cyl(0, -0.02, 0, 0.2, 0.2, 0.02, '#e9ecee', { seg: 14 }); b.cyl(0, 0, 0, 0.16, 0.16, 0.13, '#f6ead2', { seg: 14, top: c1 }); b.cyl(0, 0.05, 0, 0.163, 0.163, 0.025, c2, { seg: 14 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; b.cyl(Math.cos(a) * 0.09, 0.13, Math.sin(a) * 0.09, 0.008, 0.008, 0.07, '#f7f7f2', { seg: 5 }); b.blob(Math.cos(a) * 0.09, 0.215, Math.sin(a) * 0.09, 0.017, '#ff9a2e', '#ffd84a', { jit: 0, detail: 0, sy: 1.6 }); } },
  tray(b) { b.box(0, -0.02, 0, 0.44, 0.022, 0.32, '#c9713f', { r: 0 }); b.cyl(-0.08, 0.002, 0.0, 0.11, 0.13, 0.03, WHITE, { seg: 10 }); b.blob(-0.11, 0.045, 0.02, 0.055, '#fbf7ea', '#ffffff', { jit: 0.1, detail: 0 }); b.blob(-0.045, 0.04, -0.03, 0.05, '#5b3a26', '#7a4c30', { jit: 0.1, detail: 0 }); b.blob(-0.05, 0.045, 0.05, 0.045, '#3f8a45', '#6fb552', { jit: 0.2, detail: 0 }); b.cyl(0.14, 0.002, -0.07, 0.03, 0.036, 0.1, '#f0a43c', { seg: 7 }); b.blob(0.14, 0.035, 0.07, 0.035, '#d8402f', '#ef6a4f', { jit: 0, detail: 0 }); },
  latbar(b) { b.push(0, 0, 0, 0, 0, H); b.cyl(0, -0.62, 0, 0.018, 0.018, 1.24, STEEL, { seg: 6 }); b.pop(); for (const s of [-1, 1]) { b.push(s * 0.5, 0, 0, 0, 0, s * (H + 0.35)); b.cyl(0, -0.12, 0, 0.022, 0.022, 0.24, INK, { seg: 6 }); b.pop(); } b.box(0, 0, 0, 0.05, 0.08, 0.04, '#9aa3a9', { r: 0 }); },
  /** Barra da várzea: cano com duas latas de cimento. */
  tinbar(b) { b.push(0, 0, 0, 0, 0, H); b.cyl(0, -0.86, 0, 0.02, 0.02, 1.72, '#8a8f8c', { seg: 6 }); for (const s of [-1, 1]) { b.cyl(0, s * 0.7 - 0.13, 0, 0.16, 0.16, 0.26, '#c9c4b8', { seg: 10, top: '#b3ada0' }); for (const e of [-0.1, 0.09]) b.cyl(0, s * 0.7 + e, 0, 0.166, 0.166, 0.018, '#8f8a7e', { seg: 10 }); } b.pop(); },
  medball(b, c) { b.blob(0, 0, 0, 0.17, shade(c, 0.75), c, { jit: 0, detail: 1 }); b.push(0, 0, 0, 0.3, 0.4); b.cyl(0, -0.02, 0, 0.174, 0.174, 0.04, INK, { seg: 12, cap: false }); b.pop(); },
  trophy(b) { const c = '#f0c040'; b.box(0, -0.16, 0, 0.2, 0.1, 0.2, '#5a3b26', { r: 0 }); b.cyl(0, -0.06, 0, 0.035, 0.05, 0.12, c, { seg: 7 }); b.cyl(0, 0.06, 0, 0.06, 0.17, 0.26, c, { seg: 10 }); for (const q of [-1, 1]) { b.limb([q * 0.15, 0.27, 0], [q * 0.25, 0.2, 0], 0.02, 0.02, c, 4); b.limb([q * 0.25, 0.2, 0], [q * 0.09, 0.1, 0], 0.02, 0.02, c, 4); } },
  camera(b) { b.box(0, -0.05, 0, 0.17, 0.11, 0.08, INK, { r: 0 }); b.push(0, 0, 0.04, 0, H); b.cyl(0, 0, 0, 0.042, 0.036, 0.09, '#3a4147', { seg: 9, top: '#7fa9c4' }); b.pop(); b.box(0.03, 0.06, 0, 0.06, 0.03, 0.05, '#e9ecee', { r: 0 }); },
  // Chão e móveis soltos
  cone(b) { cone(b, 0, 0, 1); },
  swiss(b, c) { b.blob(0, 0, 0, 0.38, shade(c, 0.72), c, { jit: 0, detail: 2 }); },
  speaker(b, c) { b.box(0, 0, 0, 0.34, 0.46, 0.26, INK, { r: 0 }); for (const [y, r] of [[0.15, 0.11], [0.34, 0.065]]) { b.push(0, y, 0.13, 0, H); b.cyl(0, 0, 0, r, r * 0.8, 0.02, c, { seg: 10, top: '#3a4147' }); b.pop(); } b.limb([-0.12, 0.46, 0], [0.12, 0.46, 0], 0.02, 0.02, STEEL, 4); },
  suitcase(b, c) { b.box(0, 0.06, 0, 0.36, 0.52, 0.2, c, { r: 0 }); b.box(0, 0.2, 0.101, 0.3, 0.03, 0.01, shade(c, 0.7), { r: 0 }); b.box(0, 0.38, 0.101, 0.3, 0.03, 0.01, shade(c, 0.7), { r: 0 }); for (const s of [-0.13, 0.13]) { b.box(s, 0, 0.06, 0.04, 0.06, 0.06, INK, { r: 0 }); b.box(s * 0.8, 0.58, -0.07, 0.016, 0.42, 0.016, STEEL, { r: 0 }); } b.box(0, 1.0, -0.07, 0.24, 0.03, 0.03, INK, { r: 0 }); },
  backpack(b, c) { b.box(0, -0.12, -0.21, 0.27, 0.36, 0.15, c, { r: 0 }); b.box(0, -0.08, -0.29, 0.2, 0.17, 0.04, shade(c, 0.75), { r: 0 }); for (const s of [-1, 1]) { b.limb([s * 0.1, 0.23, -0.13], [s * 0.1, 0.24, 0.06], 0.02, 0.02, shade(c, 0.7), 4); b.limb([s * 0.1, 0.24, 0.06], [s * 0.11, 0.0, 0.125], 0.02, 0.02, shade(c, 0.7), 4); } },
  sled(b, c) { b.box(0, -0.32, 0, 0.84, 0.64, 0.07, INK, { r: 0 }); b.box(0, -0.28, -0.04, 0.76, 0.56, 0.02, '#59626a', { r: 0 }); for (const s of [-1, 1]) { b.push(s * 0.52, 0, 0.06, 0, 0, H); for (let i = 0; i < 2; i++) b.cyl(0, -0.05 - (s > 0 ? i : -i) * 0.09, 0, 0.22 - i * 0.04, 0.22 - i * 0.04, 0.07, i ? c : '#23282c', { seg: 11 }); b.pop(); } },
  stack(b) { for (let i = 0; i < 5; i++) b.box(0, i * 0.085, 0, 0.34, 0.075, 0.16, i % 2 ? '#3c464c' : '#2a3238', { r: 0 }); b.box(0, 0.42, 0, 0.05, 0.09, 0.05, STEEL, { r: 0 }); },
  step(b, c) { b.box(0, 0, 0, 0.72, 0.28, 0.5, WOOD, { r: 0 }); b.box(0, 0.28, 0, 0.74, 0.03, 0.52, c, { r: 0 }); },
  rake(b) { b.cyl(0, 0, 0, 0.016, 0.016, 1.5, '#cda45f', { seg: 5 }); b.box(0, 0, 0, 0.46, 0.035, 0.035, '#7d868d', { r: 0 }); for (let i = 0; i < 7; i++) b.box(-0.2 + i * 0.067, -0.07, 0.015, 0.014, 0.08, 0.014, '#7d868d', { r: 0 }); },
  ballbag(b) { for (let i = 0; i < 6; i++) ball(b, Math.cos(i * 1.05) * 0.2, 0.17 + (i % 2) * 0.24, Math.sin(i * 1.05) * 0.18, 0.17); b.cyl(0, 0.52, 0, 0.1, 0.03, 0.2, '#2f7f4a', { seg: 7 }); },
  easel(b) { for (const s of [-0.5, 0.5]) b.limb([s, 0, 0.12], [s * 0.8, 1.75, -0.04], 0.035, 0.03, WOOD, 4); b.limb([0, 0, -0.55], [0, 1.6, -0.08], 0.03, 0.03, WOOD, 4); b.push(0, 0.72, 0.0, 0, -0.09); b.box(0, 0, 0, 1.36, 0.95, 0.05, WOOD, { r: 0 }); b.box(0, 0.05, 0.03, 1.26, 0.85, 0.02, '#2f7f4a', { r: 0, ao: 0 }); const L = (x0, y0, x1, y1) => b.limb([x0, y0, 0.055], [x1, y1, 0.055], 0.01, 0.01, WHITE, 3); L(-0.58, 0.1, 0.58, 0.1); L(-0.58, 0.85, 0.58, 0.85); L(-0.58, 0.1, -0.58, 0.85); L(0.58, 0.1, 0.58, 0.85); L(0, 0.1, 0, 0.85); L(-0.35, 0.28, -0.1, 0.5); L(-0.1, 0.5, 0.2, 0.62); for (let i = 0; i < 10; i++) b.box(-0.46 + (i % 5) * 0.22, 0.16 + ((i * 7) % 10) * 0.06, 0.05, 0.05, 0.05, 0.02, i % 2 ? '#ffd83b' : '#e8432f', { r: 0, ao: 0 }); b.pop(); },
  // Efeitos
  drop(b) { b.box(0, 0, 0, 0.035, 0.05, 0.035, '#bfe6f5', { r: 0, ao: 0 }); },
  note(b, c1, c2) { b.blob(-0.045, 0, 0, 0.055, c2, c2, { jit: 0, detail: 0, sy: 0.8 }); b.box(0, 0, 0, 0.02, 0.24, 0.02, c2, { r: 0, ao: 0 }); b.box(0.05, 0.19, 0, 0.1, 0.05, 0.02, c2, { r: 0, ao: 0 }); },
  puff(b) { b.blob(0, 0, 0, 0.09, '#d8bd92', '#ead6b2', { jit: 0.2, detail: 0 }); },
};

const m4 = new THREE.Matrix4(), q4 = new THREE.Matrix4(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Things {
  constructor(actors, mats) { this.A = actors; this.L = []; this.P = []; this.cache = new Map(); this.c1 = '#0b7a80'; this.c2 = '#f2c14e'; this.cap = 0; this.dead = false; this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mats.matte); this.mesh.name = 'objetos'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; }
  /** Vértices, normais e cores do modelo, prontos para copiar. */
  model(name, c1 = this.c1, c2 = this.c2) {
    const key = `${name}|${c1}|${c2}`; let g = this.cache.get(key); if (g) return g; const b = new Builder(5); M[name](b, c1, c2); const p = [], c = []; for (const k of Object.values(b.buckets)) { for (const v of k.p) p.push(v); for (const v of k.c) c.push(v); }
    const n = new Float32Array(p.length); for (let i = 0; i < p.length; i += 9) { const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; for (let k = 0; k < 3; k++) { n[i + k * 3] = x / l; n[i + k * 3 + 1] = y / l; n[i + k * 3 + 2] = z / l; } }
    g = { p: new Float32Array(p), n, c: new Float32Array(c), k: p.length / 3 }; this.cache.set(key, g); return g;
  }
  add(scene, name, o = {}) { if (!M[name]) { console.warn('Objeto desconhecido:', name); return { on: false }; } const t = { scene, name, on: true, s: 1, x: 0, y: 0, z: 0, f: 0, rot: null, at: null, g: this.model(name, o.color, o.color2), ...o }; this.L.push(t); return t; }
  cord(scene, r, color, ends) { const t = { scene, on: true, r, ends, g: this.rope(color) }; this.L.push(t); return t; }
  rope(color) { const key = 'rope|' + color; let g = this.cache.get(key); if (!g) { const b = new Builder(1); b.cyl(0, 0, 0, 1, 1, 1, color, { seg: 5, ao: 0 }); const p = b.buckets.matte.p, n = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const l = Math.hypot(p[i], p[i + 2]) || 1; n[i] = p[i] / l; n[i + 2] = p[i + 2] / l; } g = { p: new Float32Array(p), n, c: new Float32Array(b.buckets.matte.c), k: p.length / 3 }; this.cache.set(key, g); } return g; }
  /** Pingos, notas ou poeira em coordenadas do lote. */
  burst(scene, kind, x, y, z, n = 9) { const name = { water: 'drop', note: 'note', dust: 'puff' }[kind]; for (let i = 0; i < n && this.P.length < 60; i++) { const a = i * 2.4 + x * 3, r = kind === 'water' ? 0.5 + (i % 3) * 0.35 : 0.25; this.P.push({ scene, kind, g: this.model(name), x: x + scene.ox, y, z: z + scene.oz, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: kind === 'water' ? 0.8 + (i % 4) * 0.3 : kind === 'note' ? 0.55 : 0.5, t: -i * (kind === 'note' ? 0.4 : 0.03), T: kind === 'note' ? 2.2 : kind === 'dust' ? 0.7 : 1.1 }); } }
  drop(t) { const i = this.L.indexOf(t); if (i >= 0) this.L.splice(i, 1); if (t) t.on = false; }
  clear(scene) { this.L = this.L.filter((t) => t.scene !== scene); this.P = this.P.filter((t) => t.scene !== scene); }
  /** Matriz da peça no mundo (grupo dos atores). Devolve false se ela não aparece agora. */
  place(t) {
    const A = this.A; if (t.ends) { const e = t.ends(); if (!e) return false; const [a, b] = e; v3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = v3.length() || 1e-4; qt.setFromUnitVectors(UP, v3.divideScalar(l)); m4.compose(v3.set(a[0], a[1], a[2]), qt, one.set(t.r, l, t.r)); return true; }
    if (t.who === undefined || t.who === null) { e3.set(t.rot?.[0] || 0, (t.f || 0) + (t.rot?.[1] || 0), t.rot?.[2] || 0); m4.compose(v3.set(t.x + t.scene.ox, t.y, t.z + t.scene.oz), qt.setFromEuler(e3), one.setScalar(t.s)); return true; }
    const a = A.a[t.who.i ?? t.who]; if (!a?.active) return false; const s = a.scale, c = Math.cos(a.f), n = Math.sin(a.f), k = t.s * Math.min(1, s / 1.03); let R, x, y, z;
    if (t.hands) { const l = a.T[7], r = a.T[10], L = a.R[7], Q = a.R[10], g = 0.085; const lx = l[0] - L[1] * g, ly = l[1] - L[4] * g, lz = l[2] - L[7] * g, rx = r[0] - Q[1] * g, ry = r[1] - Q[4] * g, rz = r[2] - Q[7] * g; x = (lx + rx) / 2; y = (ly + ry) / 2; z = (lz + rz) / 2; const roll = t.bar ? Math.atan2(ly - ry, Math.hypot(lx - rx, lz - rz)) : 0, yaw = t.bar ? -Math.atan2(lz - rz, lx - rx) : 0; e3.set(t.rot?.[0] || 0, (t.rot?.[1] || 0) + yaw, (t.rot?.[2] || 0) + roll); q4.makeRotationFromEuler(e3); }
    else { const b = t.bone ?? 10, m = a.R[b], q = a.T[b]; x = q[0]; y = q[1]; z = q[2]; if (b === 7 || b === 10) { x -= m[1] * 0.085; y -= m[4] * 0.085; z -= m[7] * 0.085; } if (t.level) { e3.set(t.rot?.[0] || 0, t.rot?.[1] || 0, t.rot?.[2] || 0); q4.makeRotationFromEuler(e3); } else { R = m; e3.set(t.rot?.[0] || 0, t.rot?.[1] || 0, t.rot?.[2] || 0); q4.set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1).multiply(m4.makeRotationFromEuler(e3)); } }
    if (t.at) { v3.set(t.at[0], t.at[1], t.at[2]); if (!t.level && !t.hands && R) { x += R[0] * v3.x + R[1] * v3.y + R[2] * v3.z; y += R[3] * v3.x + R[4] * v3.y + R[5] * v3.z; z += R[6] * v3.x + R[7] * v3.y + R[8] * v3.z; } else { x += v3.x; y += v3.y; z += v3.z; } }
    if (t.floor) y = (t.fy || 0) / s; m4.makeRotationY(a.f).multiply(q4); m4.scale(one.setScalar(k)); m4.setPosition(a.x + s * (c * x + n * z), a.base + s * y, a.z + s * (-n * x + c * z)); return true;
  }
  update(dt, on, skip) {
    if (this.dead) return; let n = 0; for (let i = this.P.length - 1; i >= 0; i--) { const p = this.P[i]; p.t += dt; if (p.t > p.T) this.P.splice(i, 1); } if (!on || !(this.L.length + this.P.length)) { this.mesh.visible = false; return; }
    const use = []; for (const t of this.L) { if (!t.on || (skip && skip(t.scene))) continue; if (t.fn) t.fn(t); if (!this.place(t)) continue; use.push([t.g, m4.clone()]); n += t.g.k; }
    for (const p of this.P) { if (p.t < 0 || (skip && skip(p.scene))) continue; const u = p.t, w = p.kind === 'water', y = w ? p.y + p.vy * u - 4.2 * u * u : p.y + p.vy * u, k = p.kind === 'note' ? Math.min(1, u * 4) * Math.min(1, (p.T - u) * 2) : 1 - u / p.T * 0.6; if (y < 0.02) continue; e3.set(0, w ? u * 5 : 0.42, p.kind === 'note' ? 0.3 * Math.sin(u * 5) : 0); m4.compose(v3.set(p.x + p.vx * u + (p.kind === 'note' ? 0.12 * Math.sin(u * 4) : 0), y, p.z + p.vz * u), qt.setFromEuler(e3), one.setScalar(k)); use.push([p.g, m4.clone()]); n += p.g.k; }
    this.mesh.visible = n > 0; if (!n) return; const G = this.mesh.geometry; if (n > this.cap) { this.cap = Math.ceil(n * 1.4); this.mesh.geometry = new THREE.BufferGeometry(); G.dispose(); for (const k of ['position', 'normal', 'color']) { const a = new THREE.BufferAttribute(new Float32Array(this.cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); this.mesh.geometry.setAttribute(k, a); } this.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); }
    const { position: P, normal: N, color: C } = this.mesh.geometry.attributes, p = P.array, q = N.array, c = C.array; let o = 0; for (const [g, m] of use) { const e = m.elements, a = g.p, b = g.n; for (let i = 0; i < a.length; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2], u = b[i], v = b[i + 1], w = b[i + 2]; p[o + i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[o + i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[o + i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; q[o + i] = e[0] * u + e[4] * v + e[8] * w; q[o + i + 1] = e[1] * u + e[5] * v + e[9] * w; q[o + i + 2] = e[2] * u + e[6] * v + e[10] * w; } c.set(g.c, o); o += a.length; }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true; this.mesh.geometry.setDrawRange(0, n);
  }
  dispose() { if (this.dead) return; this.dead = true; this.mesh.geometry.dispose(); this.mesh.removeFromParent(); this.L.length = this.P.length = 0; }
}
void mix;
