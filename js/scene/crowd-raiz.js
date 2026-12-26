// O entorno de várzea: barraca de tropeiro, churrasqueira, isopor, guarda-sol, alambrado improvisado e o placar manual.
import * as THREE from './three.js';
import { Builder, shade, lum } from './geo.js';
import { solid } from './props.js';

const WOOD = '#9a6b3f', hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
function umbrella(b, x, z, c1, c2, r = 1.25, h = 2.3, tilt = 0.12) { b.push(x, 0, z, x, tilt); b.limb([0, 0, 0], [0, h + 0.25, 0], 0.045, 0.04, '#e9e6de', 5); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, d = (i + 1) / 8 * 6.283, c = i % 2 ? c1 : c2; b.tri([Math.cos(a) * r, h - 0.28, Math.sin(a) * r], [Math.cos(d) * r, h - 0.28, Math.sin(d) * r], [0, h + 0.2, 0], shade(c, 0.9), 'matte', shade(c, 0.9), c); } b.pop(); }
function cooler(b, x, z, ry, col = '#2f7fb5') { b.at(x, 0, z, ry, () => { b.box(0, 0, 0, 0.85, 0.52, 0.55, '#f6f6f2', { r: 0 }); b.box(0, 0.52, 0, 0.92, 0.13, 0.62, col, { r: 0 }); b.box(0, 0.26, 0.29, 0.86, 0.1, 0.02, col, { r: 0 }); }); }
function stall(b, x, z, ry, c1, word) {
  b.at(x, 0, z, ry, () => {
    for (const i of [-1, 1]) for (const k of [-1, 1]) b.limb([i * 1.7, 0, k * 0.95], [i * 1.7, k > 0 ? 2.25 : 2.65, k * 0.95], 0.06, 0.05, '#8a6038', 5);
    for (let i = 0; i < 9; i++) { const a = -2 + i * 4 / 9, c = i % 2 ? '#fbf3e2' : c1; b.quad([a, 2.18, 1.35], [a + 4 / 9, 2.18, 1.35], [a + 4 / 9, 2.72, -1.15], [a, 2.72, -1.15], c); b.quad([a, 1.92, 1.36], [a + 4 / 9, 1.92, 1.36], [a + 4 / 9, 2.18, 1.35], [a, 2.18, 1.35], shade(c, 0.88)); }
    b.box(0, 0, 0.65, 3.4, 0.95, 0.6, '#c98d4e', { r: 0 }); b.box(0, 0.95, 0.65, 3.6, 0.08, 0.75, '#efe3c8', { r: 0 }); b.box(0, 0.22, 0.97, 3, 0.5, 0.04, '#fbf3e2', { r: 0 }); b.push(0, 0, 0.98); b.text(word, 0, 0.3, 2.7 / (word.length * 4), '#a8322a', 0.04); b.pop();
    b.cyl(-1.1, 1.03, 0.62, 0.3, 0.33, 0.28, '#4b5157', { seg: 9, top: '#7a4a24' }); b.cyl(-0.35, 1.03, 0.62, 0.25, 0.28, 0.22, '#8d9499', { seg: 9, top: '#e8d9a8' }); for (let i = 0; i < 4; i++) b.cyl(0.4 + i * 0.24, 1.03, 0.6 + (i % 2) * 0.15, 0.06, 0.06, 0.28, i % 2 ? '#3d7d46' : '#7b4a22', { seg: 5 });
  });
}
function grill(b, x, z, ry) { b.at(x, 0, z, ry, () => { for (const i of [-0.55, 0.55]) for (const k of [-0.2, 0.2]) b.limb([i, 0, k], [i, 0.75, k], 0.035, 0.035, '#2a3034', 4); b.box(0, 0.72, 0, 1.4, 0.26, 0.55, '#3a4046', { r: 0, top: '#e2622a' }); for (let i = 0; i < 6; i++) { b.limb([-0.55 + i * 0.22, 1.02, -0.38], [-0.55 + i * 0.22, 1.02, 0.42], 0.02, 0.02, '#d9c29a', 3); b.box(-0.55 + i * 0.22, 0.99, -0.02, 0.1, 0.09, 0.42, '#7b3b20', { r: 0 }); } }); }
function table(b, x, z, col) { b.cyl(x, 0, z, 0.05, 0.05, 0.72, '#e9e6de', { seg: 5 }); b.cyl(x, 0.72, z, 0.55, 0.55, 0.06, col, { seg: 8 }); for (const [i, k] of [[0.9, 0.1], [-0.85, 0.3]]) { b.box(x + i, 0, z + k, 0.4, 0.42, 0.4, col, { r: 0 }); b.box(x + i * 1.2, 0.42, z + k, 0.06, 0.45, 0.4, col, { r: 0 }); } for (const q of [-0.15, 0.2]) b.cyl(x + q, 0.78, z + q, 0.05, 0.04, 0.24, '#7b4a22', { seg: 5 }); }

/** Cadeira de praia de lona listrada, reclinada. Assento a 0,38. */
function beachChair(b, x, z, ry, k) { const c = ['#2f7fb5', '#d8432f', '#3d9a55', '#e8a92e'][k % 4]; b.at(x, 0, z, ry, () => { for (const s of [-1, 1]) { b.limb([s * 0.27, 0, 0.3], [s * 0.27, 0.42, -0.28], 0.017, 0.017, '#dfe5e8', 4); b.limb([s * 0.27, 0, -0.36], [s * 0.27, 0.4, 0.26], 0.017, 0.017, '#dfe5e8', 4); b.limb([s * 0.27, 0.36, -0.2], [s * 0.27, 0.95, -0.52], 0.017, 0.017, '#dfe5e8', 4); b.box(s * 0.29, 0.56, -0.04, 0.05, 0.03, 0.44, '#f4f1e8', { r: 0 }); } for (let i = 0; i < 5; i++) { const a = -0.26 + i * 0.104, q = i % 2 ? '#fbf6e6' : c; b.quad([a, 0.38, 0.28], [a + 0.104, 0.38, 0.28], [a + 0.104, 0.35, -0.2], [a, 0.35, -0.2], q); b.quad([a, 0.35, -0.2], [a + 0.104, 0.35, -0.2], [a + 0.104, 0.94, -0.52], [a, 0.94, -0.52], q); } }); }
/** Arquibancada de tábua, dessas que o povo monta: cavaletes e pranchas, um degrau por fileira. */
function plankSteps(b, { x, z, ry, n, up, w, rd = 0.74 }) { b.at(x, 0, z, ry, () => { for (let i = 0; i < n; i++) { const y = (i + 1) * up, d = -0.38 - i * rd, m = Math.round(w / 2.9); for (let k = 0; k < m; k++) { const L = w / m; b.box(-w / 2 + L * (k + 0.5), y - 0.07, d, L - 0.05, 0.07, 0.6, shade('#b07f4d', 0.82 + b.rand() * 0.32), { r: 0 }); } b.box(0, y - 0.24, d + 0.29, w - 0.1, 0.17, 0.05, shade('#8d6239', 0.9), { r: 0 }); for (let k = 0; k <= m; k++) { const X = -w / 2 + 0.12 + (w - 0.24) * k / m; b.limb([X, 0, d + 0.24], [X, y - 0.06, d + 0.2], 0.05, 0.045, '#7c5533', 4); b.limb([X, 0, d - 0.3], [X, y - 0.06, d - 0.2], 0.05, 0.045, '#7c5533', 4); } } }); }
/** Banheiro químico azul, com o telhado translúcido e a plaquinha. */
function loo(b, x, z, ry) { b.at(x, 0, z, ry, () => { b.box(0, 0, 0, 1.16, 0.14, 1.16, '#2a3036', { r: 0 }); b.box(0, 0.14, 0, 1.12, 1.98, 1.12, '#2f7fb5', { r: 0 }); b.box(0, 2.12, 0, 1.2, 0.16, 1.2, '#e9f0f2', { r: 0 }); b.box(0, 0.24, 0.566, 0.84, 1.78, 0.02, '#4a9bd0', { r: 0 }); b.box(-0.32, 1.12, 0.58, 0.07, 0.12, 0.02, '#c8302a', { r: 0 }); b.box(0.04, 1.62, 0.58, 0.3, 0.3, 0.012, '#f7f3e8', { r: 0 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * 0.565, 1.68 + i * 0.09, 0, 0.012, 0.035, 0.7, '#1f5d8a', { r: 0 }); }); }

export class Raiz {
  constructor() {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.group = new THREE.Group(); this.group.name = 'raiz'; this.smokeAt = []; this.board = null; this.score = [0, 0]; this.shown = [0, 0]; this.swap = 0; this.has = false;
    this.cv = document.createElement('canvas'); this.cv.width = 512; this.cv.height = 288; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.fmat = new THREE.MeshLambertMaterial({ map: this.tex, emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: 0.15 });
  }
  /** Só existe do nível 0 ao 2. Coordenadas locais do estádio. */
  fill(lv, home, away, names, seed, place = null, extra = []) {
    this.clear(); this.home = home; this.away = away; this.names = names; this.has = lv <= 2; if (!this.has) return; const b = new Builder(seed), c1 = solid(home.primary), c2 = solid(home.secondary);
    const L = [
      { board: [-9.2, -15.6, 0.06], stall: [7.2, -16.6, -0.05, 'TROPEIRO'], grill: [11, -16, -0.1], um: [[2.4, -15.6], [14.3, -15.4], [-16.5, -14.9], [-20.6, 3.5], [21.2, 5]], cool: [[3.6, -15.1, 0.2], [-15.2, -14.6, -0.3], [20.6, 3.4, 1.4]], tab: [[-3.4, -16.4]] },
      { board: [15.3, -14.3, -0.25], stall: [-21.6, 5.4, 1.45, 'TROPEIRO'], grill: [-21.4, 1.6, 1.5], um: [[-21.6, -0.6], [21.4, -4.2], [21.6, 6.5], [-14.4, -14.4]], cool: [[21, -2.9, 1.3], [-20.8, 0.2, 1.4]], tab: [[21.6, 9]] },
      { board: [-17.7, -14.6, 0.3], stall: [21.7, -8, -1.5, 'TROPEIRO'], grill: [21.6, -4.4, -1.5], um: [[21.8, 2.6], [-21.6, -4.5], [-21.7, 5]], cool: [[21, 1.3, 1.3], [-21, -3.2, 1.4]], tab: [[-22, 1.4]] },
    ][lv]; if (place) Object.assign(L, place); // outro desenho de estádio, outro canto para a barraca
    stall(b, ...L.stall.slice(0, 3), c1, L.stall[3]); grill(b, ...L.grill); this.smokeAt.push([L.grill[0], 1.25, L.grill[1]]); L.um.forEach(([x, z], i) => umbrella(b, x, z, [c1, '#d8432f', '#2f7fb5', '#e8a92e', c1][i % 5], i % 2 ? '#fbf3e2' : c2)); L.cool.forEach((q, i) => cooler(b, ...q, i % 2 ? '#c8372c' : '#2f7fb5')); L.tab.forEach((q) => table(b, ...q, '#f0c93a')); for (const q of extra) if (q.kind === 'chair') beachChair(b, q.x, q.z, q.ry, q.k); else if (q.kind === 'loo') loo(b, q.x, q.z, q.ry); else if (q.kind === 'steps') plankSteps(b, q);
    // Placar: tábuas, travessa e duas estacas.
    const [bx, bz, br] = L.board, y0 = lv ? 2.6 : 2.1; b.at(bx, 0, bz, br, () => { for (const x of [-1.75, 1.75]) { b.limb([x, 0, -0.12], [x, y0 + 2.75, -0.12], 0.11, 0.09, '#7c5533', 5); b.limb([x, y0 * 0.75, -0.14], [x * 0.95, 0, -1], 0.07, 0.07, '#7c5533', 4); } for (let i = 0; i < 4; i++) b.box(0, y0 + i * 0.62, -0.02, 4.5, 0.58, 0.1, shade(WOOD, 0.85 + b.rand() * 0.3), { r: 0 }); b.box(0, y0 + 2.48, 0, 4.7, 0.12, 0.3, '#7c5533', { r: 0 }); });
    const g = b.build({ matte: this.mat }); this.group.add(g); const face = this.face = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 2.42), this.fmat); face.position.set(bx + Math.sin(br) * 0.06, y0 + 1.23, bz + Math.cos(br) * 0.06); face.rotation.y = br; this.group.add(face); this.shown = [...this.score]; this.paint();
  }
  setScore(h, a) { h = Math.max(0, Math.min(99, h | 0)); a = Math.max(0, Math.min(99, a | 0)); if (h === this.score[0] && a === this.score[1]) return; this.score = [h, a]; if (!this.has) return; this.swap = 0.9; this.paint(); }
  /** A placa velha sai, o gancho fica vazio um instante, e a nova entra. */
  update(dt) { if (this.swap > 0) { this.swap -= dt; if (this.swap <= 0) { this.shown = [...this.score]; this.paint(); } } }
  paint() {
    const g = this.cv.getContext('2d'), W = 512, H = 288; g.fillStyle = '#8f6238'; g.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { g.fillStyle = ['#8a5d35', '#9a6b40', '#83562f', '#946539'][i]; g.fillRect(0, i * 72, W, 69); g.fillStyle = 'rgba(60,34,14,.35)'; for (let k = 0; k < 5; k++) g.fillRect((k * 131 + i * 57) % 480, i * 72 + 12 + k * 11, 90, 2); g.fillStyle = '#4d331c'; g.fillRect(0, i * 72 + 69, W, 3); }
    const T = [this.home, this.away]; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const i of [0, 1]) {
      const x = i ? 384 : 128, c = hex(T[i].primary), n = this.names[i] || (i ? 'VISITA' : 'CASA'); g.fillStyle = '#f4ecd8'; g.fillRect(x - 108, 14, 216, 62); g.fillStyle = c; g.fillRect(x - 108, 66, 216, 10); g.fillStyle = '#2b2119'; g.font = `900 ${n.length > 4 ? 40 : 50}px ${'"Arial Black",Impact,Arial,sans-serif'}`; g.fillText(n, x, 41);
      if (this.swap > 0 && this.score[i] !== this.shown[i]) { g.fillStyle = '#3a2614'; g.beginPath(); g.arc(x - 40, 100, 6, 0, 7); g.arc(x + 40, 100, 6, 0, 7); g.fill(); continue; }
      g.save(); g.translate(x, 182); g.rotate(i ? 0.025 : -0.02); g.fillStyle = 'rgba(40,22,8,.5)'; g.fillRect(-72, -80, 154, 172); g.fillStyle = '#16211c'; g.fillRect(-78, -86, 154, 172); g.strokeStyle = '#efe7d2'; g.lineWidth = 6; g.strokeRect(-72, -80, 142, 160); g.fillStyle = '#fbf7ea'; const s = String(this.shown[i]); g.font = `900 ${s.length > 1 ? 104 : 142}px "Arial Black",Impact,Arial,sans-serif`; g.fillText(s, 0, 8); g.restore();
    }
    g.fillStyle = '#f4ecd8'; g.font = '900 64px Arial,sans-serif'; g.fillText('x', 256, 180); this.tex.needsUpdate = true;
  }
  clear() { this.group.traverse((o) => o.geometry?.dispose()); this.group.clear(); this.smokeAt.length = 0; this.swap = 0; }
  dispose() { this.clear(); this.mat.dispose(); this.fmat.dispose(); this.tex.dispose(); this.group.removeFromParent(); }
}
