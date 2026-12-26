// Marca do centro de treinamento (contrato de `training`): portão do CT e faixas no alambrado do campo de treino, que são o fundo de toda foto e entrevista.
// Sem contrato, o portão leva só o nome do clube e a placa do alambrado fica vaga ("SUA MARCA AQUI"). Uma malha e uma textura pequena, repintada quando a marca muda.
import * as THREE from './three.js';
import { plate, blankPlate, sign, put, inkFor, inkOver } from './brands.js';

const GATE = { x: 5.6, z: 6.86, w: 4.8, h: 0.84, y: 2.12 }, N = -6.6;   // o alambrado fica em ±10,95 × ±6,7 do centro do lote (buildings.js, pitch)
/** Placa vaga do alambrado: em branco, com o recado escrito à mão. */
const vacant = (g, w, h) => { blankPlate(g, w, h, 3); g.fillStyle = '#6d6a5c'; put(g, 'SUA MARCA AQUI', w / 2, h * 0.47, w - h * 1.1, h * 0.42, { wide: 1 }); };
export class CtBrand {
  constructor() { this.cv = document.createElement('canvas'); this.cv.width = 512; this.cv.height = 192; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.mat = new THREE.MeshLambertMaterial({ map: this.tex }); this.key = ''; }
  /** Pilares, viga e as chapas de trás, no mesmo desenho do material de treino. */
  frame(b, c1, c2) {
    const { x, z, w, h, y } = GATE; for (const s of [-1, 1]) { b.box(x + s * (w / 2 + 0.16), 0, z, 0.34, y + h + 0.1, 0.34, '#f1ede2', { r: 0 }); b.box(x + s * (w / 2 + 0.16), 0, z, 0.38, 0.55, 0.38, c1, { r: 0 }); } b.box(x, y - 0.07, z, w + 0.1, h + 0.14, 0.2, '#20272c', { r: 0 }); b.box(x, y + h + 0.07, z, w + 0.8, 0.12, 0.42, c2, { r: 0 }); for (const q of this.spots()) b.box(q[0], q[1] - 0.05, q[2] - 0.05, q[3] + 0.1, q[4] + 0.1, 0.07, '#e9e6dd', { r: 0 });
  }
  spots() { return [[0.7, 0.36, N, 4.2, 0.86], [5.3, 0.36, N, 4.2, 0.86]]; }
  mesh() {
    const p = [], n = [], u = [], quad = (x, y, z, w, h, s, v0, v1) => { for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(x + s * (i - 0.5) * w, y + j * h, z); n.push(0, 0, s); u.push(0.004 + i * 0.992, j ? v0 : v1); } }, G = GATE;
    for (const s of [1, -1]) quad(G.x, G.y, G.z + s * 0.11, G.w, G.h, s, 0.995, 0.505); for (const q of this.spots()) quad(q[0], q[1], q[2], q[3], q[4], 1, 0.495, 0.005);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.name = 'marca-ct'; return m;
  }
  paint(brand, club, short) {
    const key = JSON.stringify([brand, club, short]); if (key === this.key) return; this.key = key; const g = this.cv.getContext('2d'), at = (y, ar, fn) => { g.save(); g.beginPath(); g.rect(0, y, 512, 96); g.clip(); g.translate(0, y); g.scale(512 / (96 * ar), 1); fn(96 * ar, 96); g.restore(); };
    at(0, GATE.w / GATE.h, (w, h) => { const bg = brand ? brand.colors.primary : club.primary; sign(g, w, h, `CT ${brand ? brand.short : short}`, bg, brand ? inkFor(bg, brand.colors.secondary) : inkOver(bg)); }); at(96, 4.2 / 0.86, (w, h) => (brand ? plate(g, w, h, brand, { pad: 0.9 }) : vacant(g, w, h))); this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}
