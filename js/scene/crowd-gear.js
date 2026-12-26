// O que não é torcedor na arquibancada e na beira do campo: instrumentos, copos e chinelos, monitor e tela do vídeo, grades (Gear)
// e o pessoal de serviço: policiais com escudo, seguranças e gandulas (Guards). Uma InstancedMesh para cada um; cada instância mostra só o modelo dela.
import * as THREE from './three.js';
import { Builder, C } from './geo.js';
import { SKINS } from './people.js';

const TINT = [-1, 0, 0], SKIN = [-2, 0, 0];      // cores que vêm da instância
/** Junta os modelos numa geometria. Cada um é uma função (Builder); o nome do material do Builder vira membro ou brilho. */
function pack(models, limbs) {
  const P = [], K = [], V = []; models.forEach((fn, k) => { const b = new Builder(3 + k); fn(b); for (const [name, q] of Object.entries(b.buckets)) { const e = limbs[name] || [0, 0]; for (let i = 0; i < q.p.length; i += 3) { const r = q.c[i], t = r === -1 || (r < 0 && r > -1.5) ? 1 : r <= -1.5 ? 2 : 0; P.push(q.p[i], q.p[i + 1], q.p[i + 2]); K.push(t ? 1 : r, t ? 1 : q.c[i + 1], t ? 1 : q.c[i + 2]); V.push(k, e[0], t, e[1]); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(V, 4)); g.computeVertexNormals(); return g;
}
/** Tinta da instância com sombra pintada: o Builder escurece a base multiplicando, e o marcador precisa chegar inteiro. */
const flatCyl = (b, x, y, z, r0, r1, h, col, seg, mat, top) => b.cyl(x, y, z, r0, r1, h, col, { seg, mat, ao: 0, top: top || col }), flatBox = (b, x, y, z, w, h, d, col, mat) => b.box(x, y, z, w, h, d, col, { r: 0, ao: 0, mat });

function mesh(geo, max, name, attrs, head, color, pose, U) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), A = {}; mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = `attribute vec3 aCol; attribute vec4 aV; ${head} varying float vGlow;\n` + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n{ vGlow=aV.w; ${color} }`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{ ${pose} }`);
    s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow;');
  }; mat.customProgramCacheKey = () => 'atm-' + name;
  for (const k of attrs) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, A[k]); }
  const m = new THREE.InstancedMesh(geo, mat, max); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; m.name = name; return { m, A };
}
const O3 = new THREE.Object3D();

// ---------- Objetos ----------
export const GEAR = { caixa: 0, repique: 1, chocalho: 2, cup: 3, flip: 4, paper: 5, monitor: 6, screen: 7, rail: 8, icebox: 9, tray: 10, candy: 11, umbrella: 12, cart: 13, dog: 14 };
const MODELS = [
  (b) => { flatCyl(b, 0, -0.09, 0, 0.215, 0.215, 0.18, TINT, 11, 'matte', '#f7f3e8'); for (const y of [-0.1, 0.07]) flatCyl(b, 0, y, 0, 0.23, 0.23, 0.035, '#d4dade', 11, 'matte', '#f7f3e8'); b.limb([-0.16, 0.05, -0.12], [-0.2, 0.5, -0.36], 0.018, 0.018, '#f1ede4', 4); },
  (b) => { b.push(0, 0, 0, 0, 0.5, 0.42); flatCyl(b, 0, -0.27, 0, 0.165, 0.165, 0.46, TINT, 10, 'matte', '#f7f3e8'); for (const y of [-0.28, -0.05, 0.165]) flatCyl(b, 0, y, 0, 0.178, 0.178, 0.03, '#d4dade', 10, 'matte', '#f7f3e8'); b.pop(); b.limb([-0.12, 0.16, -0.06], [-0.18, 0.52, -0.34], 0.018, 0.018, '#f1ede4', 4); },
  (b) => { for (const y of [-0.1, 0.1]) b.limb([-0.31, y, 0], [0.31, y, 0], 0.018, 0.018, '#cfd6da', 5); for (const x of [-0.31, 0.31]) b.limb([x, -0.1, 0], [x, 0.1, 0], 0.018, 0.018, '#cfd6da', 5); for (let i = 0; i < 6; i++) for (const y of [-0.05, 0.05]) flatBox(b, -0.235 + i * 0.094, y - 0.035, 0, 0.062, 0.07, 0.06, i % 2 ? '#f0c64a' : '#e9edf0', 'matte'); },
  (b) => { flatCyl(b, 0, 0, 0, 0.055, 0.08, 0.17, '#fbfbf8', 8, 'soft', '#e2c15a'); },
  (b) => { b.flat([[-0.07, -0.17], [0.07, -0.17], [0.085, 0.06], [0.05, 0.17], [-0.05, 0.17], [-0.085, 0.06]], 0.045, TINT, 'soft'); b.flat([[-0.075, -0.18], [0.075, -0.18], [0.09, 0.06], [0.055, 0.18], [-0.055, 0.18], [-0.09, 0.06]], 0.012, '#f4f1e8', 'matte'); for (const s of [-1, 1]) b.limb([0, 0.05, 0.1], [s * 0.075, 0.06, -0.02], 0.014, 0.014, '#f4f1e8', 4); },
  (b) => b.blob(0, 0.07, 0, 0.08, '#d9d7d0', '#ffffff', { detail: 0, jit: 0.3 }),
  // Monitor do vídeo: mesa, caixa com aba e a tela com o lance parado, virada para +z.
  (b) => {
    for (const x of [-0.42, 0.42]) { b.limb([x, 0, -0.2], [x, 0.95, -0.1], 0.03, 0.03, '#3a4147', 5); b.limb([x, 0, 0.18], [x, 0.95, -0.02], 0.03, 0.03, '#3a4147', 5); } flatBox(b, 0, 0.93, -0.05, 1.12, 0.05, 0.5, '#4a5259', 'matte'); flatBox(b, 0, 0.98, -0.12, 1.02, 0.66, 0.16, '#20262b', 'matte');
    b.quad([-0.6, 1.66, -0.2], [0.6, 1.66, -0.2], [0.56, 1.76, 0.34], [-0.56, 1.76, 0.34], '#2b3238'); for (const s of [-1, 1]) b.quad([s * 0.56, 1.0, -0.05], [s * 0.56, 1.0, 0.1], [s * 0.56, 1.75, 0.34], [s * 0.6, 1.66, -0.2], '#2b3238');
    const z = -0.034, Q = (x0, y0, x1, y1, c, d = 0) => b.quad([x0, y0, z + d], [x1, y0, z + d], [x1, y1, z + d], [x0, y1, z + d], c, 'screen'); Q(-0.45, 1.03, 0.45, 1.58, '#3fae4a'); Q(-0.45, 1.44, 0.45, 1.58, '#2a6f8a', 0.001); for (const x of [-0.3, 0, 0.3]) Q(x - 0.075, 1.03, x + 0.075, 1.44, '#58c25f', 0.001); Q(0.16, 1.03, 0.175, 1.44, '#ffffff', 0.002); Q(-0.45, 1.27, 0.45, 1.282, '#ffffff', 0.002);
    for (const [x, y, c] of [[-0.2, 1.2, '#ffd21f'], [-0.02, 1.12, '#e0342b'], [0.24, 1.22, '#ffd21f']]) { Q(x - 0.035, y, x + 0.035, y + 0.12, c, 0.003); Q(x - 0.02, y + 0.12, x + 0.02, y + 0.165, '#8d5836', 0.003); Q(x - 0.03, y - 0.07, x + 0.03, y, '#ffffff', 0.003); }
  },
  // Tela desenhada no ar: o traço nasce de cima, no meio, e fecha embaixo.
  (b) => {
    const w = 0.52, h = 0.66, t = 0.03, per = w * 2 + h, at = (q) => (q < w ? [q, h] : q < w + h ? [w, h - (q - w)] : [w - (q - w - h), 0]), N = 14; for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const [ax, ay] = at(i / N * per), [cx, cy] = at((i + 1) / N * per), l = Math.hypot(cx - ax, cy - ay) || 1, nx = -(cy - ay) / l * t, ny = (cx - ax) / l * t, ex = (cx - ax) / l * t, ey = (cy - ay) / l * t; b.quad([s * (ax - nx - ex), ay - ny - ey, 0], [s * (cx - nx + ex), cy - ny + ey, 0], [s * (cx + nx + ex), cy + ny + ey, 0], [s * (ax + nx - ex), ay + ny - ey, 0], '#ffffff', 'line' + i); }
  },
  // Grade de contenção.
  (b) => { for (const y of [0.16, 1.06]) b.limb([-1.05, y, 0], [1.05, y, 0], 0.028, 0.028, '#dfe5e8', 5); for (const x of [-1.05, 1.05]) { b.limb([x, 0.02, 0], [x, 1.06, 0], 0.03, 0.03, '#dfe5e8', 5); b.limb([x, 0.03, -0.3], [x, 0.03, 0.3], 0.025, 0.025, '#aeb7bc', 4); } for (let i = 1; i < 11; i++) b.limb([-1.05 + i * 0.191, 0.16, 0], [-1.05 + i * 0.191, 1.06, 0], 0.012, 0.012, '#c3ccd1', 3); flatBox(b, 0, 0.62, 0.02, 0.9, 0.3, 0.02, TINT, 'soft'); },
  // Isopor do picolé: caixa branca com a tampa de cor, alça no pescoço. Encosta na barriga (+z para fora).
  (b) => { flatBox(b, 0, -0.14, 0.17, 0.52, 0.32, 0.34, '#fbfbf7', 'soft'); flatBox(b, 0, 0.18, 0.17, 0.55, 0.07, 0.37, TINT, 'soft'); flatBox(b, 0, 0.0, 0.342, 0.4, 0.13, 0.005, TINT, 'soft'); for (const s of [-1, 1]) b.limb([s * 0.25, 0.16, 0.06], [s * 0.1, 0.5, -0.08], 0.018, 0.018, '#3a4147', 3); },
  // Tabuleiro de amendoim: lata aquecida e os cones de papel em pé.
  (b) => { flatBox(b, 0, -0.06, 0.18, 0.5, 0.05, 0.34, '#b98552', 'matte'); for (const s of [-1, 1]) { flatBox(b, s * 0.24, -0.06, 0.18, 0.03, 0.12, 0.34, '#a06f41', 'matte'); b.limb([s * 0.24, 0.04, 0.05], [s * 0.1, 0.5, -0.08], 0.016, 0.016, '#3a4147', 3); } flatCyl(b, -0.12, -0.01, 0.18, 0.1, 0.1, 0.17, '#c9d1d6', 8, 'soft', '#e2622a'); for (let i = 0; i < 6; i++) { const x = 0.04 + (i % 3) * 0.075, z = 0.1 + (i > 2 ? 0.14 : 0); flatCyl(b, x, -0.01, z, 0.012, 0.036, 0.17, '#f4ecd6', 5, 'soft', '#c98a4b'); } },
  // Vara de algodão-doce: saquinhos cor-de-rosa, azuis, brancos e amarelos.
  (b) => { b.limb([0, -0.55, 0], [0, 1.5, 0], 0.022, 0.022, '#b98552', 4); for (let i = 0; i < 11; i++) { const a = i * 2.4, y = 0.45 + i * 0.105, r = 0.24 - i * 0.008; b.blob(Math.cos(a) * r, y, Math.sin(a) * r, 0.125, ['#f29bb7', '#9fd0ea', '#fbfaf4', '#f6dd86'][i % 4], ['#ffc4d6', '#c9ecfa', '#ffffff', '#fff2b8'][i % 4], { detail: 0, jit: 0.1 }); } },
  // Guarda-chuva aberto contra o sol; a origem é a mão.
  (b) => { b.limb([0, -0.12, 0], [0, 0.86, 0], 0.014, 0.014, '#23282c', 4); const R = 0.66, p = (i, r, y) => { const a = i / 8 * 6.2832; return [Math.cos(a) * r, y, Math.sin(a) * r]; }; for (let i = 0; i < 8; i++) { const c = i % 2 ? '#1f252a' : TINT; b.tri(p(i, R, 0.62), p(i + 1, R, 0.62), [0, 0.88, 0], c, 'soft'); } },
  // Carrinho de pipoca: rodas, base vermelha, vitrine acesa, toldo.
  (b) => {
    for (const s of [-1, 1]) { b.push(s * 0.42, 0.24, -0.18, 0, 0, Math.PI / 2); flatCyl(b, 0, -0.03, 0, 0.24, 0.24, 0.06, '#23282c', 10, 'matte', '#c9d1d6'); b.pop(); b.limb([s * 0.4, 0.95, -0.35], [s * 0.36, 1.0, -0.78], 0.02, 0.02, '#c9d1d6', 4); b.limb([s * 0.38, 0, 0.3], [s * 0.38, 0.4, 0.3], 0.025, 0.025, '#c9d1d6', 4); } b.limb([-0.36, 1.0, -0.78], [0.36, 1.0, -0.78], 0.022, 0.022, '#c9d1d6', 4);
    flatBox(b, 0, 0.34, 0, 0.86, 0.56, 0.7, '#c8302a', 'matte'); flatBox(b, 0, 0.5, 0.355, 0.7, 0.24, 0.012, '#fbf3e2', 'soft'); flatBox(b, 0, 0.9, 0, 0.8, 0.34, 0.6, '#f6e7b0', 'screen'); for (let i = 0; i < 9; i++) b.blob(-0.3 + (i % 5) * 0.15, 0.98 + (i > 4 ? 0.12 : 0), 0.22 - (i > 4 ? 0.1 : 0), 0.085, '#f7e6a4', '#fffbe6', { detail: 0, jit: 0.2 }); for (const i of [-0.4, 0.4]) for (const k of [-0.3, 0.3]) b.limb([i, 0.9, k], [i, 1.62, k], 0.02, 0.02, '#e9c34a', 4);
    for (let i = 0; i < 6; i++) { const x = -0.54 + i * 0.18, c = i % 2 ? '#fbf3e2' : '#c8302a'; b.quad([x, 1.6, 0.46], [x + 0.18, 1.6, 0.46], [x + 0.18, 1.84, 0], [x, 1.84, 0], c, 'soft'); b.quad([x, 1.6, -0.46], [x + 0.18, 1.6, -0.46], [x + 0.18, 1.84, 0], [x, 1.84, 0], c, 'soft'); b.quad([x, 1.48, 0.462], [x + 0.18, 1.48, 0.462], [x + 0.18, 1.6, 0.462], [x, 1.6, 0.462], c, 'soft'); }
  },
  // Vira-lata sentado, de frente para +z.
  (b) => { b.limb([0, 0.16, -0.16], [0, 0.44, 0.06], 0.13, 0.1, '#c98a4b', 6); b.limb([0, 0.44, 0.06], [0, 0.6, 0.1], 0.075, 0.07, '#c98a4b', 5); flatBox(b, 0, 0.56, 0.13, 0.15, 0.14, 0.16, '#c98a4b', 'matte'); flatBox(b, 0, 0.565, 0.25, 0.08, 0.075, 0.12, '#e6bd85', 'matte'); flatBox(b, 0, 0.61, 0.31, 0.035, 0.03, 0.02, '#1d1815', 'matte'); for (const s of [-1, 1]) { b.limb([s * 0.06, 0.34, 0.12], [s * 0.065, 0.02, 0.17], 0.03, 0.026, '#c98a4b', 4); b.limb([s * 0.1, 0.12, -0.14], [s * 0.12, 0.04, 0.02], 0.055, 0.03, '#b97a3f', 4); b.limb([s * 0.06, 0.7, 0.1], [s * 0.1, 0.6, 0.1], 0.03, 0.02, '#8a5a30', 3); flatBox(b, s * 0.035, 0.635, 0.212, 0.018, 0.02, 0.006, '#1d1815', 'matte'); } b.limb([0, 0.1, -0.26], [0.1, 0.2, -0.44], 0.03, 0.018, '#c98a4b', 4); },
];
/** Modo imediato: begin(), put() para cada objeto do quadro, end(). */
export class Gear {
  constructor(max = 72) {
    const limbs = { matte: [0, 0], soft: [0, 0.18], screen: [0, 0.9] }; for (let i = 0; i < 14; i++) limbs['line' + i] = [(i + 0.5) / 14, 1.1]; const g = pack(MODELS, limbs); this.max = max; this.n = 0; this.U = { uT: { value: 0 } };
    const { m, A } = mesh(g, max, 'objetos', ['aI'], 'attribute vec4 aI; uniform float uT;', 'vColor.xyz=aV.z>.5?vColor.xyz:aCol; if(aV.x>5.5&&aV.x<6.5&&aV.w>.5) vGlow*=.82+.18*sin(uT*9.);', 'if(abs(aV.x-aI.x)>.5||aV.y>aI.y) transformed=vec3(0.,-60.,0.);', this.U); this.mesh = m; this.A = A;
  }
  begin() { this.n = 0; }
  /** p: quanto do traço da tela já foi desenhado (0 a 1). */
  put(kind, x, y, z, ry = 0, { rx = 0, rz = 0, s = 1, col = null, p = 1 } = {}) {
    if (this.n >= this.max) return; const i = this.n++; O3.position.set(x, y, z); O3.rotation.set(rx, ry, rz, 'YXZ'); O3.scale.setScalar(s); O3.updateMatrix(); this.mesh.setMatrixAt(i, O3.matrix); this.A.aI.setXYZW(i, GEAR[kind], p, 0, 0); const c = col || [1, 1, 1]; this.mesh.instanceColor.setXYZ(i, c[0], c[1], c[2]);
  }
  end(t) { const m = this.mesh; this.U.uT.value = t; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.A.aI.needsUpdate = true; } }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

// ---------- Pessoal de serviço ----------
export const GUARD = { police: 0, steward: 1, ballboy: 2 };
function person(b, o) {
  const { pants, boot = '#16191c', arm, shirt = TINT, legR = 0.105 } = o; for (const s of [-1, 1]) { const l = s < 0 ? 'legL' : 'legR'; flatCyl(b, s * 0.12, 0.1, 0, legR * 0.85, legR * 1.2, 0.7, pants, 6, l); flatBox(b, s * 0.12, 0, 0.045, 0.15, 0.12, 0.31, boot, l); }
  flatCyl(b, 0, 0.74, 0, 0.19, 0.27, 0.46, shirt, 7, 'matte'); flatCyl(b, 0, 1.2, 0, 0.27, 0.15, 0.22, shirt, 7, 'matte'); flatCyl(b, 0, 1.4, 0, 0.07, 0.07, 0.1, SKIN, 6, 'matte'); flatCyl(b, 0, 1.47, 0.01, 0.1, 0.175, 0.13, SKIN, 7, 'matte'); flatCyl(b, 0, 1.6, 0.01, 0.175, 0.13, 0.17, SKIN, 7, 'matte');
  for (const s of [-1, 1]) for (const [p, q, r, c] of arm(s)) b.limb([s * p[0], p[1], p[2]], [s * q[0], q[1], q[2]], r, r * 0.92, c, 5, s < 0 ? 'armL' : 'armR');
}
const STAFF = [
  // Policial de choque: farda escura, capacete com viseira e o escudo na frente.
  (b) => {
    person(b, { pants: '#262d36', arm: () => [[[0.3, 1.33, 0], [0.3, 1.08, 0.2], 0.075, '#2d3641'], [[0.3, 1.08, 0.2], [0.17, 1.1, 0.4], 0.06, '#2d3641'], [[0.17, 1.1, 0.4], [0.15, 1.1, 0.46], 0.062, '#15191d']] }); flatCyl(b, 0, 0.78, 0, 0.225, 0.285, 0.4, '#1a2027', 7, 'matte');
    flatCyl(b, 0, 1.56, -0.01, 0.225, 0.225, 0.1, '#e9edf0', 9, 'matte'); flatCyl(b, 0, 1.66, -0.01, 0.225, 0.17, 0.13, '#e9edf0', 9, 'matte'); flatCyl(b, 0, 1.79, -0.01, 0.17, 0.04, 0.07, '#e9edf0', 9, 'matte'); b.quad([-0.19, 1.5, 0.17], [0.19, 1.5, 0.17], [0.2, 1.68, 0.21], [-0.2, 1.68, 0.21], '#9fc0cf', 'shield');
    const N = 6, X = (i) => (i / N * 2 - 1) * 0.36, Z = (i) => 0.62 - (i / N * 2 - 1) ** 2 * 0.13, y0 = 0.3, y1 = 1.44; for (let i = 0; i < N; i++) { const q = (a, d, c, m, e = 0) => b.quad([X(i), a, Z(i) + e], [X(i + 1), a, Z(i + 1) + e], [X(i + 1), d, Z(i + 1) + e], [X(i), d, Z(i) + e], c, m); q(y0, y1, '#bcd8e4', 'shield'); q(y1 - 0.05, y1, '#5d7682', 'shield', 0.006); q(y0, y0 + 0.05, '#5d7682', 'shield', 0.006); q(1.0, 1.2, '#26323c', 'shield', 0.007); if (i > 0 && i < N - 1) q(1.07, 1.13, '#f3f6f8', 'shield', 0.012); } for (const s of [0, N]) b.limb([X(s), y0, Z(s)], [X(s), y1, Z(s)], 0.018, 0.018, '#5d7682', 4, 'shield');
  },
  // Segurança: calça preta, colete de cor, mãos para trás.
  (b) => { person(b, { pants: '#23282e', shirt: '#2b3138', arm: () => [[[0.3, 1.33, 0], [0.34, 1.04, -0.05], 0.07, '#2b3138'], [[0.34, 1.04, -0.05], [0.08, 0.86, -0.24], 0.055, '#2b3138'], [[0.08, 0.86, -0.24], [0.0, 0.84, -0.26], 0.055, SKIN]] }); flatCyl(b, 0, 0.8, 0, 0.225, 0.29, 0.42, TINT, 7, 'soft'); flatCyl(b, 0, 1.22, 0, 0.29, 0.2, 0.15, TINT, 7, 'soft'); flatCyl(b, 0, 0.94, 0, 0.255, 0.265, 0.07, '#f4f6ee', 7, 'glow'); flatCyl(b, 0, 1.63, -0.01, 0.2, 0.17, 0.12, '#1d2227', 8, 'matte'); flatCyl(b, 0, 1.75, -0.01, 0.17, 0.05, 0.05, '#1d2227', 8, 'matte'); flatBox(b, 0, 1.63, 0.2, 0.26, 0.025, 0.2, '#1d2227', 'matte'); },
  // Gandula: menino de colete e bermuda.
  (b) => { person(b, { pants: SKIN, boot: '#f2f2ee', legR: 0.085, arm: () => [[[0.29, 1.33, 0], [0.34, 1.06, 0.02], 0.075, TINT], [[0.34, 1.06, 0.02], [0.33, 0.8, 0.1], 0.05, SKIN]] }); for (const s of [-1, 1]) flatCyl(b, s * 0.12, 0.46, 0, 0.15, 0.15, 0.34, '#f4f4ef', 6, s < 0 ? 'legL' : 'legR'); flatCyl(b, 0, 1.6, -0.03, 0.205, 0.18, 0.13, '#231812', 7, 'matte'); flatCyl(b, 0, 1.73, -0.03, 0.18, 0.05, 0.07, '#231812', 7, 'matte'); },
];
const PACE = 2.6;
/** Gente que anda pouco e devagar: cada um segue uma lista de pontos [x, y, z] e para virado para `ry`. */
export class Guards {
  constructor(max = 40) {
    const g = pack(STAFF, { matte: [0, 0], legL: [1, 0], legR: [2, 0], armL: [3, 0], armR: [4, 0], shield: [5, 0.22], soft: [0, 0.14], glow: [0, 0.5] }); this.max = max; this.L = []; this.U = { uT: { value: 0 } }; this.dirty = false;
    const { m, A } = mesh(g, max, 'servico', ['aI', 'aS'], 'attribute vec4 aI; attribute vec4 aS; uniform float uT;', 'vColor.xyz=aV.z>1.5?aS.xyz:aV.z>.5?vColor.xyz:aCol;', `
      if(abs(aV.x-aI.x)>.5) transformed=vec3(0.,-60.,0.); else {
        float w=aI.z, ph=aI.y, sw=sin(ph)*w, l=aV.y, br=aI.w;
        if(l>.5&&l<2.5){ float a=(l<1.5?sw:-sw)*.75, y=transformed.y-.78, c=cos(a), s=sin(a); transformed.yz=vec2(.78+c*y-s*transformed.z, s*y+c*transformed.z); transformed.z+=(l<1.5?1.:-1.)*.1*br; }
        else if(l>2.5&&l<4.5&&aV.x>.5){ float a=(l<3.5?-sw:sw)*.5, y=transformed.y-1.34, c=cos(a), s=sin(a); transformed.yz=vec2(1.34+c*y-s*transformed.z, s*y+c*transformed.z); }
        if(l>4.5||(aV.x<.5&&l>2.5)) { transformed.z+=.05*br*sin(uT*3.+ph)+.04*sw; transformed.y+=.06*br; }
        if(l<.5||l>2.5){ transformed.z+=(transformed.y-.7)*(.16*br+.02*sin(uT*1.2+ph)); transformed.x+=(transformed.y-.7)*.02*sin(uT*.7+ph*2.); }
        transformed.y+=.035*w*abs(cos(ph)); }`, this.U); this.mesh = m; this.A = A;
  }
  clear() { this.L.length = 0; this.dirty = true; }
  /** o: { kind, x, y, z, ry, col?, scale?, path?: [[x, y, z]], wait?, brace?, tag? } */
  add(o) {
    if (this.L.length >= this.max) return null; const i = this.L.length, k = GUARD[o.kind] ?? 1, q = { k, x: o.x, y: o.y || 0, z: o.z, ry: o.ry || 0, f: o.ry || 0, ph: i * 2.4, w: 0, s: o.scale || (k === 2 ? 0.76 : 1.02 + (i % 4) * 0.02), col: C(o.col || (k === 0 ? '#2d3641' : k === 1 ? '#f0801f' : '#f2c14e')), skin: C(SKINS[(i * 5 + 1) % SKINS.length]), path: o.path || null, j: 0, wait: o.wait || 0, brace: o.brace || 0, tag: o.tag || '', v: o.speed || PACE }; this.L.push(q); this.dirty = true; return q;
  }
  has(tag) { return this.L.some((q) => q.tag === tag); }
  drop(tag) { this.L = this.L.filter((q) => q.tag !== tag); this.dirty = true; }
  update(dt, t) {
    this.U.uT.value = t; const m = this.mesh, n = m.count = this.L.length; m.visible = n > 0; if (!n) return; let move = this.dirty;
    for (const q of this.L) {
      if (!q.path || q.j >= q.path.length) { if (q.w > 0.01) { q.w *= Math.exp(-dt * 8); move = true; } const d = Math.atan2(Math.sin(q.ry - q.f), Math.cos(q.ry - q.f)); if (Math.abs(d) > 0.01) { q.f += d * (1 - Math.exp(-dt * 7)); move = true; } continue; }
      if (q.wait > 0) { q.wait -= dt; continue; } move = true; const p = q.path[q.j], dx = p[0] - q.x, dz = p[2] - q.z, l = Math.hypot(dx, dz), v = q.v * dt; q.w += (1 - q.w) * (1 - Math.exp(-dt * 8)); q.ph += dt * 4.4 * q.v / 1.6; if (l > 0.02) { const a = Math.atan2(dx, dz), d = Math.atan2(Math.sin(a - q.f), Math.cos(a - q.f)); q.f += d * (1 - Math.exp(-dt * 10)); }
      if (l <= v || l < 0.02) { q.x = p[0]; q.y = p[1]; q.z = p[2]; q.j++; } else { const k = v / l; q.x += dx * k; q.z += dz * k; q.y += (p[1] - q.y) * k; }
    }
    if (!move) return; this.dirty = false; for (let i = 0; i < n; i++) { const q = this.L[i]; O3.position.set(q.x, q.y, q.z); O3.rotation.set(0, q.f, 0); O3.scale.setScalar(q.s); O3.updateMatrix(); m.setMatrixAt(i, O3.matrix); m.instanceColor.setXYZ(i, ...q.col); this.A.aI.setXYZW(i, q.k, q.ph, q.w, q.brace); this.A.aS.setXYZW(i, ...q.skin, 0); }
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = this.A.aI.needsUpdate = this.A.aS.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
