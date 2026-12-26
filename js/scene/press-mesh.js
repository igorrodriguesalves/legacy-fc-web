// A malha da imprensa: móveis, equipamento, letreiros, luzes e o que se leva na mão, tudo numa chamada de desenho só.
//
// PressMesh é um Builder (geo.js) que junta tudo num balde. Cada vértice sabe a que peça pertence: a peça 0 fica parada; as outras seguem uma matriz
// por quadro (microfone na mão, câmera no ombro, cabeça do tripé, clarão do flash). Os textos vêm de um atlas em canvas; o resto usa um ponto branco dele.
import * as THREE from './three.js';
import { Builder, C, shade } from './geo.js';
import { put, inkFor, contrast, tint } from './brands.js';
import { panelBrands } from './press.js';

export const INK = '#20262b', STEEL = '#aeb7bc';
const MAX = 32, PAD = 2, FOAM = '#23282c', PI = Math.PI;
const css = (c) => (typeof c === 'string' ? c : `#${new THREE.Color(...C(c)).getHexString()}`);

export class PressMesh extends Builder {
  /** time: relógio da cena; size: lado do atlas. */
  constructor({ time = { value: 0 }, size = 512, seed = 5 } = {}) { super(seed); this.time = time; this.size = size; this.cells = new Map(); this.item = 0; this.glow = 0; this.blink = 0; this.n = 1; this.held = []; this.B = { p: [], c: [], uv: [], q: [], fx: [], it: [], dir: [] }; this.white = null; }
  bucket() { return this.B; }
  vert(bk, p, c) { super.vert(bk, p, c); bk.q.push(this.white); bk.fx.push(this.glow, this.blink); bk.it.push(this.item); }
  tri(a, b, c, col, mat = 'matte', cb, cc) { const g = this.glow; if (mat === 'glow') this.glow = 1; super.tri(a, b, c, col, mat, cb, cc); this.glow = g; }
  /** Luz que pisca (câmera no ar) ou fica acesa. */
  light(on, fn) { const b = this.blink, g = this.glow; this.blink = on === 'blink' ? 1 : 0; this.glow = 1; fn(); this.blink = b; this.glow = g; return this; }
  /** Célula do atlas em pixels; `paint(g, w, h)` desenha com a origem no canto de cima. */
  cell(key, w, h, paint) { let c = this.cells.get(key); if (!c) this.cells.set(key, c = { key, w, h, paint }); return c; }
  /** Letreiro: retângulo de w × h com base em (x, y, z), virado para ry (e inclinado rx). `lit` acende. */
  label(c, x, y, z, ry, w, h, { rx = 0, lit = 0, blink = 0 } = {}) {
    this.push(x, y, z, ry, rx); const g = this.glow, b = this.blink; this.glow = lit; this.blink = blink; const P = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]], U = [[c, 0, 1], [c, 1, 1], [c, 1, 0], [c, 0, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) { this.white = U[i]; this.vert(this.B, P[i], [1, 1, 1]); } this.white = null; this.glow = g; this.blink = b; this.pop(); return this;
  }
  /** Peça móvel: tudo que `fn` desenhar segue uma matriz própria. Devolve o número dela. */
  part(fn) { if (this.n >= MAX) return 0; const k = this.n++, was = this.item, m = this.m, s = this.stack; this.item = k; this.m = new THREE.Matrix4(); this.stack = []; fn(this); this.item = was; this.m = m; this.stack = s; return k; }

  /** Fecha a malha. Depois disto só mudam as matrizes e a tinta. */
  finish({ cast = true } = {}) {
    const B = this.B, S = this.size; let x = 8, y = 0, row = 8; for (const c of [...this.cells.values()].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + c.w > S) { x = 0; y += row; row = 0; } row = Math.max(row, c.h); c.x = x; c.y = y; x += c.w; } this.used = y + row; if (this.used > S) console.warn(`Imprensa: atlas passou de ${S} px (${this.used})`);
    const uv = B.q.flatMap((t) => (t ? [(t[0].x + PAD + t[1] * (t[0].w - 2 * PAD)) / S, 1 - (t[0].y + PAD + t[2] * (t[0].h - 2 * PAD)) / S] : [3 / S, 1 - 3 / S])), F = (a, n) => new THREE.Float32BufferAttribute(a, n), G = this.geo = new THREE.BufferGeometry();
    G.setAttribute('position', F(B.p, 3)); G.setAttribute('color', F(B.c, 3)); G.setAttribute('uv', F(uv, 2)); G.setAttribute('aFx', F(B.fx, 2)); G.setAttribute('aItem', F(B.it, 1)); G.computeVertexNormals(); this.tris = B.p.length / 9; this.B = null;
    const cv = this.cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); for (const c of this.cells.values()) { g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.translate(c.x, c.y); c.paint(g, c.w, c.h); g.restore(); }
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.M = Array.from({ length: MAX }, () => new THREE.Matrix4().makeScale(0, 0, 0)); this.M[0].identity(); this.U = { uItem: { value: this.M }, uT: this.time };
    const move = (s, depth) => { Object.assign(s.uniforms, this.U); s.vertexShader = `attribute float aItem; attribute vec2 aFx; varying vec2 vFx; uniform mat4 uItem[${MAX}];\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvFx = aFx; transformed = (uItem[int(aItem + .5)] * vec4(transformed, 1.)).xyz;`); if (!depth) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mat3(uItem[int(aItem + .5)]) * objectNormal + vec3(1e-6));').replace('#include <shadowmap_vertex>', 'if (dot(transformedNormal, mvPosition.xyz) > 0.0) transformedNormal = -transformedNormal;\n#include <shadowmap_vertex>'); };
    const mat = this.mat = new THREE.MeshLambertMaterial({ map: this.tex, vertexColors: true, side: THREE.DoubleSide }); mat.customProgramCacheKey = () => 'imprensa'; mat.onBeforeCompile = (s) => { move(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx; uniform float uT;').replace('#include <emissivemap_fragment>', 'if (vFx.x > .01) { float on = vFx.y > .5 ? step(.42, fract(uT * .85)) : 1.; vec3 q = diffuseColor.rgb; totalEmissiveRadiance += q * vFx.x * mix(.12, .95, on); diffuseColor.rgb *= mix(1., mix(.45, .18, on), vFx.x); }'); };
    const dep = this.dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dep.onBeforeCompile = (s) => move(s, true);
    const m = this.mesh = new THREE.Mesh(G, mat); m.name = 'imprensa'; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = dep; m.frustumCulled = false; return m;
  }

  // ---- Peças móveis
  /** Prende a peça k a um ator: `b` é o osso ou 'gear' (o equipamento que a pose segura); off: matriz local. on() decide se aparece. */
  hold(k, actors, i, b, off = null) { if (k) this.held.push({ k, A: actors, i, b, off, on: true }); return this.held.at(-1); }
  hide(k) { this.M?.[k]?.makeScale(0, 0, 0); }
  /** Copia para as peças a pose que os atores têm agora. (ox, oy, oz): origem dos atores no referencial da malha. */
  follow(ox = 0, oy = 0, oz = 0) {
    for (const h of this.held) {
      const a = h.A?.a?.[h.i], M = this.M[h.k]; if (!h.on || !a?.active || (h.b === 'gear' && !a.gear)) { M.makeScale(0, 0, 0); continue; } const R = h.b === 'gear' ? a.gear.r : a.R[h.b], T = h.b === 'gear' ? a.gear.p : a.T[h.b], c = Math.cos(a.f), n = Math.sin(a.f), s = a.scale;
      const r = (k) => [(c * R[k] + n * R[6 + k]) * s, R[3 + k] * s, (-n * R[k] + c * R[6 + k]) * s], X = r(0), Y = r(1), Z = r(2); M.set(X[0], Y[0], Z[0], ox + a.x + s * (c * T[0] + n * T[2]), X[1], Y[1], Z[1], oy + a.base + T[1] * s, X[2], Y[2], Z[2], oz + a.z + s * (-n * T[0] + c * T[2]), 0, 0, 0, 1); if (h.off) M.multiply(h.off);
    }
  }
  dispose() { this.geo?.dispose(); this.tex?.dispose(); this.mat?.dispose(); this.dep?.dispose(); this.mesh?.removeFromParent(); }
}

// ---- Tinta
/** Letreiro chapado: texto na cor do veículo. */
export const tagCell = (k, o, w = 160, h = 48) => k.cell(`t:${o.tag}|${o.color}|${w}`, w, h, (g, W, H) => { g.fillStyle = o.color; g.fillRect(0, 0, W, H); g.fillStyle = o.ink; put(g, o.tag, W / 2, H / 2, W * 0.9, H * 0.86); });
export const textCell = (k, text, bg, ink, w = 192, h = 48, fit = 0.9) => k.cell(`x:${text}|${bg}|${w}`, w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ink; put(g, text, W / 2, H / 2, W * fit, H * 0.82); });
/** Placa de "AO VIVO": bolinha vermelha e o texto. */
export const onAir = (k) => k.cell('onair', 160, 48, (g, W, H) => { g.fillStyle = '#b3161a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffd9d2'; g.lineWidth = 3; g.strokeRect(4, 4, W - 8, H - 8); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(H * 0.52, H / 2, H * 0.17, 0, 7); g.fill(); put(g, 'AO VIVO', W * 0.6, H / 2, W * 0.66, H * 0.62); });
/** Faixa de pano pintada à mão, para a rádio da várzea. */
export const clothCell = (k, lines, bg, ink) => k.cell(`c:${lines.join('|')}`, 256, 96, (g, W, H) => {
  g.fillStyle = '#efe6d0'; g.fillRect(0, 0, W, H); for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(120,100,70,.07)'; g.fillRect((i * 53) % W, 0, 5 + (i % 4) * 5, H); } g.fillStyle = bg; g.fillRect(0, H * 0.86, W, H * 0.14); g.fillRect(0, 0, W, H * 0.05); const c = contrast('#efe6d0', bg) > 3 ? bg : INK;
  g.save(); g.rotate(-0.018); g.fillStyle = INK; put(g, lines[0], W * 0.5, H * 0.23, W * 0.62, H * 0.24); g.fillStyle = 'rgba(60,40,20,.25)'; put(g, lines[1], W * 0.5 + 2, H * 0.57 + 2, W * 0.92, H * 0.5); g.fillStyle = c; put(g, lines[1], W * 0.5, H * 0.57, W * 0.92, H * 0.5); g.restore();
});

/** Escudo do clube: o mesmo formato de sempre, com a sigla. */
export function crest(g, x, y, s, c1, c2, short, bare = false) {
  g.save(); g.translate(x, y); g.scale(s, s); const path = (k) => { g.beginPath(); g.moveTo(-0.42 * k, -0.5 * k); g.lineTo(0.42 * k, -0.5 * k); g.quadraticCurveTo(0.44 * k, 0.22 * k, 0, 0.54 * k); g.quadraticCurveTo(-0.44 * k, 0.22 * k, -0.42 * k, -0.5 * k); g.fill(); }; if (!bare) { g.fillStyle = '#ffffff'; path(1.12); } g.fillStyle = c2; path(1); g.fillStyle = c1; path(0.86); g.fillStyle = c2; g.fillRect(-0.36, 0.12, 0.72, 0.07); g.restore(); g.fillStyle = inkFor(c1, c2); put(g, short, x, y - s * 0.13, s * 0.6, s * 0.32);
}
/**
 * Painel de fundo de entrevista: xadrez com o máster, o treino e os demais contratos, e o escudo entre um e outro. Sem contrato, só o escudo e as cores do clube.
 * B: brandingOf(state, 'club'); club: { c1, c2, short }. cols × rows casas.
 */
export function panelCell(k, B, club, { cols = 6, rows = 6, w = 768, h = 432, rag = false } = {}) {
  const L = panelBrands(B), c1 = css(club.c1), c2 = css(club.c2), short = (club.short || 'FC').slice(0, 3);
  return k.cell('painel', w, h, (g, W, H) => {
    const cw = W / cols, ch = H / rows; g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * cw, y = j * ch, odd = (i + j) % 2; if (!L.length) { g.fillStyle = odd ? c1 : c2; g.fillRect(x, y, cw + 1, ch + 1); if (odd) crest(g, x + cw / 2, y + ch / 2, ch * 0.72, c1, c2, short); else { g.fillStyle = inkFor(c2, c1); put(g, short, x + cw / 2, y + ch / 2, cw * 0.7, ch * 0.55); } continue; }
      if (odd) { crest(g, x + cw / 2, y + ch / 2, ch * 0.78, c1, c2, short, true); continue; } const q = Math.floor(i / 2) + j * Math.ceil(cols / 2), b = L[(q + Math.floor(j / 2)) % L.length], bg = b.colors.primary, m = ch * 0.1; g.fillStyle = bg; g.fillRect(x + m * 0.4, y + m, cw - m * 0.8, ch - 2 * m); g.fillStyle = contrast(bg, b.colors.secondary) > 1.35 ? b.colors.secondary : tint(bg, -0.25); g.fillRect(x + m * 0.4, y + ch - 2.1 * m, cw - m * 0.8, m * 1.1); g.fillStyle = inkFor(bg, b.colors.secondary); put(g, b.short, x + cw / 2, y + ch * 0.47, cw * 0.84, ch * 0.52);
    }
    if (rag) { g.fillStyle = 'rgba(120,96,60,.13)'; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % W, 0, 2 + (i % 3) * 5, H); g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 3; for (const y of [H * 0.36, H * 0.7]) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 9, W * 0.7, y - 9, W, y + 5); g.stroke(); } } // lona dobrada no porta-malas
  });
}

// ---- Equipamento. Medidas em metros do corpo; `o` é o veículo { tag, color, ink }.
/** Microfone de mão, com a espuma e o cubo da marca. Pivô no punho (ossos 7 e 10); o cabo sobe para a frente (+z local) e o nome se lê nos quatro lados. */
export function mic(k, o, { size = 1, foam = null } = {}) {
  k.push(0, -0.075, 0.03, 0, 0.62, 0, size); k.limb([0, 0, -0.1], [0, 0, 0.1], 0.017, 0.021, '#3a4147', 6); k.box(0, -0.055, 0.115, 0.11, 0.11, 0.075, o.color, { r: 0, ao: 0 }); const c = tagCell(k, o, 128, 64);
  for (let i = 0; i < 4; i++) { k.push(0, 0, 0, 0, 0, i * PI / 2); k.label(c, 0, -0.0565, 0.08, 0, 0.108, 0.07, { rx: PI / 2 }); k.pop(); } k.blob(0, 0, 0.21, 0.058, foam ? shade(foam, 0.7) : FOAM, foam || '#454d53', { jit: 0.04, detail: 1, sz: 1.15 }); k.pop();
}
/** Câmera de ombro. Origem no centro do corpo, lente em +z. `live`: luz de "no ar". */
export function shoulderCam(k, o, live = false) {
  k.box(0, -0.1, -0.05, 0.14, 0.2, 0.42, '#2a3036', { r: 0 }); k.box(0, 0.1, -0.02, 0.05, 0.04, 0.34, '#3b434a', { r: 0 }); k.box(0, -0.09, -0.31, 0.12, 0.17, 0.1, '#16191c', { r: 0 }); k.push(0, 0.01, 0.16, 0, PI / 2); k.cyl(0, 0, 0, 0.066, 0.06, 0.2, '#15181b', { seg: 9 }); k.cyl(0, 0.05, 0, 0.074, 0.074, 0.05, '#4d565d', { seg: 9 }); k.cyl(0, 0.2, 0, 0.074, 0.09, 0.07, '#23292e', { seg: 9, top: '#5fa8c9' }); k.pop();
  k.box(0.1, 0.0, 0.07, 0.07, 0.07, 0.14, '#1c2024', { r: 0 }); k.box(0.1, 0.0, -0.01, 0.05, 0.05, 0.03, '#0c0e10', { r: 0 }); k.box(-0.03, 0.14, 0.12, 0.05, 0.05, 0.16, '#454d53', { r: 0 }); const c = tagCell(k, o, 160, 48); k.label(c, 0.0712, -0.06, -0.06, PI / 2, 0.36, 0.12); k.label(c, -0.0712, -0.06, -0.06, -PI / 2, 0.36, 0.12); k.light(live ? 'blink' : 'on', () => k.box(-0.045, 0.1, 0.16, 0.035, 0.035, 0.03, live ? '#ff2a1f' : '#5a1512', { r: 0 }));
}
/** Cabeça de câmera de TV para o tripé: corpo maior, lente comprida, para-sol, monitor e as varetas. Unidades de cena; pivô no topo do tripé. */
export function tvHead(k, o, live = false) {
  k.box(0, -0.02, 0, 0.16, 0.08, 0.3, '#4d565d', { r: 0 }); k.box(0, 0.06, -0.04, 0.26, 0.3, 0.52, '#2a3036', { r: 0 }); k.push(0, 0.21, 0.22, 0, PI / 2); k.box(0, 0, 0, 0.2, 0.42, 0.22, '#e6e4dc', { r: 0 }); k.cyl(0, 0.42, 0, 0.1, 0.13, 0.12, '#15181b', { seg: 8, top: '#5fa8c9' }); k.pop(); k.box(0, 0.36, -0.12, 0.24, 0.17, 0.05, '#15181b', { r: 0 }); k.box(0, 0.385, -0.148, 0.2, 0.12, 0.008, '#7fc4e0', { r: 0, mat: 'glow' });
  for (const s of [-1, 1]) k.limb([s * 0.1, 0.02, -0.12], [s * 0.17, -0.09, -0.52], 0.018, 0.022, '#15181b', 4); const c = tagCell(k, o, 160, 48); k.label(c, 0.132, 0.12, -0.04, PI / 2, 0.46, 0.16); k.label(c, -0.132, 0.12, -0.04, -PI / 2, 0.46, 0.16); k.light(live ? 'blink' : 'on', () => k.box(0, 0.36, 0.18, 0.09, 0.07, 0.06, live ? '#ff2a1f' : '#5a1512', { r: 0 }));
}
export function tripod(k, x, z, h = 1.12, y = 0, ry = 0, col = '#2b3238') { k.push(x, y, z, ry); k.cyl(0, h - 0.14, 0, 0.07, 0.09, 0.14, col, { seg: 7 }); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + 0.5, s = Math.sin(a), c = Math.cos(a); k.limb([s * 0.05, h - 0.1, c * 0.05], [s * 0.42, 0, c * 0.42], 0.032, 0.022, i ? col : shade(col, 1.3), 5); } k.limb([0, h - 0.5, 0], [0, h - 0.1, 0], 0.03, 0.03, STEEL, 5); k.pop(); }
/** Máquina com teleobjetiva branca, como as de beira de campo. Origem atrás do visor. */
export function photoCam(k, tele = true) { k.box(-0.02, -0.055, 0.03, 0.16, 0.11, 0.075, '#1c2024', { r: 0 }); k.box(-0.02, 0.05, 0.03, 0.07, 0.04, 0.06, '#1c2024', { r: 0 }); k.push(-0.02, 0, 0.065, 0, PI / 2); if (tele) { k.cyl(0, 0, 0, 0.038, 0.042, 0.1, '#23292e', { seg: 8 }); k.cyl(0, 0.1, 0, 0.044, 0.056, 0.2, '#ece9df', { seg: 8 }); k.cyl(0, 0.3, 0, 0.06, 0.064, 0.1, '#23292e', { seg: 8, top: '#5fa8c9' }); } else k.cyl(0, 0, 0, 0.044, 0.05, 0.12, '#23292e', { seg: 8, top: '#5fa8c9' }); k.pop(); if (!tele) k.box(-0.02, 0.09, 0.03, 0.08, 0.07, 0.05, '#2c3238', { r: 0 }); }
/** Clarão do flash: estrela chapada, desenhada só no instante do disparo. */
export function star(k, r = 0.34) { k.light('on', () => { for (const [a, s] of [[0, 1], [PI / 4, 0.62]]) for (let i = 0; i < 4; i++) { const t = a + i * PI / 2, c = Math.cos(t), n = Math.sin(t); k.tri([-n * 0.05, c * 0.05, 0], [n * 0.05, -c * 0.05, 0], [c * r * s, n * r * s, 0], '#ffffff', 'matte', '#ffffff', '#fff6cf'); } k.box(0, -0.05, -0.02, 0.1, 0.1, 0.04, '#ffffff', { r: 0 }); }); }
/** Fones do locutor, sobre a cabeça (osso 4). */
export function headphones(k, col = '#d8332a') { const N = 7; for (let i = 0; i < N; i++) { const a = -0.15 + i / N * (PI + 0.3), b = -0.15 + (i + 1) / N * (PI + 0.3), p = (t) => [Math.cos(t) * 0.112, 0.12 + Math.sin(t) * 0.165, -0.005]; k.limb(p(a), p(b), 0.014, 0.014, '#23282c', 4); } for (const s of [-1, 1]) { k.push(s * 0.1, 0.115, 0, 0, 0, -s * PI / 2); k.cyl(0, 0, 0, 0.052, 0.045, 0.045, '#23282c', { seg: 8, top: col }); k.pop(); } }
/** Etiqueta do veículo no peito e nas costas, por cima do colete (osso 2). */
export function chestTag(k, o) { const c = tagCell(k, o, 160, 48), d = textCell(k, 'IMPRENSA', '#f4f2ea', INK, 160, 40); k.label(c, 0, -0.01, 0.152, 0, 0.25, 0.085, { rx: -0.06 }); k.label(d, 0, 0.03, -0.152, PI, 0.27, 0.078, { rx: -0.05 }); }
/** Bloquinho na mão esquerda (osso 7). */
export const notepad = (k) => { k.push(0, -0.09, 0.05, 0.2, -1.2); k.box(0, 0, 0, 0.11, 0.16, 0.014, '#fbfaf4', { r: 0 }); k.box(0, 0.15, 0.002, 0.11, 0.018, 0.018, '#c8231f', { r: 0 }); k.pop(); };
/** Celular num tripé magro, com o anel de luz do canal. Unidades de cena; a tela olha para -z e a câmera para +z. */
export function phoneRig(k, o, x, z, ry, ring = true) {
  tripod(k, x, z, 1.18, 0, ry, '#3b434a'); k.push(x, 1.2, z, ry); k.box(0, 0, 0, 0.17, 0.33, 0.025, '#15181b', { r: 0 }); k.box(0, 0.02, -0.014, 0.145, 0.28, 0.006, '#58b56a', { r: 0, mat: 'glow' }); k.box(0.04, 0.27, 0.014, 0.05, 0.05, 0.01, '#4d565d', { r: 0 }); k.light('blink', () => k.box(-0.045, 0.27, -0.018, 0.03, 0.03, 0.006, '#ff2a1f', { r: 0 }));
  if (ring) { const N = 14, R = 0.27; for (let i = 0; i < N; i++) { const a = i / N * PI * 2, b = (i + 1) / N * PI * 2, p = (t, r) => [Math.cos(t) * r, 0.17 + Math.sin(t) * r, 0.0]; k.quad(p(a, R - 0.035), p(b, R - 0.035), p(b, R + 0.035), p(a, R + 0.035), '#fffbe8', 'glow'); } } if (o) { k.label(tagCell(k, o, 160, 48), 0, -0.34, 0.075, 0, 0.42, 0.13); k.label(tagCell(k, o, 160, 48), 0, -0.34, -0.075, PI, 0.42, 0.13); k.box(0, -0.35, 0, 0.44, 0.15, 0.14, o.color, { r: 0, ao: 0 }); } k.pop();
}
/** Microfone de mesa: base, haste e o cubo do veículo virado para a plateia (+z local). */
export function deskMic(k, o, x, y, z, ry, { h = 0.3, foam = null, lean = 0.5 } = {}) { k.push(x, y, z, ry); k.cyl(0, 0, 0, 0.065, 0.055, 0.025, '#23282c', { seg: 8 }); k.limb([0, 0.02, 0], [0, h * 0.75, -0.02], 0.011, 0.01, '#4d565d', 4); k.push(0, h * 0.72, -0.02, 0, -lean); k.limb([0, 0, 0], [0, 0.1, 0], 0.018, 0.02, '#3a4147', 6); k.box(0, 0.07, 0, 0.135, 0.09, 0.075, o.color, { r: 0, ao: 0 }); const c = tagCell(k, o, 128, 64); k.label(c, 0, 0.075, 0.039, 0, 0.13, 0.08); k.label(c, 0, 0.075, -0.039, PI, 0.13, 0.08); k.blob(0, 0.205, 0, 0.05, foam ? shade(foam, 0.7) : FOAM, foam || '#454d53', { jit: 0.04, detail: 1, sy: 1.2 }); k.pop(); k.pop(); }
/** Radinho de pilha com a palha de aço na ponta da antena. */
export function radinho(k, x, y, z, ry, s = 1) { k.push(x, y, z, ry, 0, 0, s); k.box(0, 0, 0, 0.34, 0.22, 0.1, '#c8372c', { r: 0 }); k.box(0, 0.22, 0, 0.3, 0.02, 0.06, '#e8dcc0', { r: 0 }); k.box(-0.08, 0.04, 0.051, 0.13, 0.14, 0.006, '#2a3036', { r: 0 }); for (let i = 0; i < 3; i++) k.box(-0.08, 0.06 + i * 0.04, 0.056, 0.11, 0.012, 0.004, '#8d989e', { r: 0 }); k.box(0.085, 0.12, 0.051, 0.12, 0.045, 0.006, '#fff1c4', { r: 0, mat: 'glow' }); k.push(0.085, 0.06, 0.05, 0, PI / 2); k.cyl(0, 0, 0, 0.028, 0.028, 0.016, '#e8dcc0', { seg: 8 }); k.pop(); for (const q of [-0.13, 0.13]) k.limb([q, 0.22, 0], [q, 0.3, 0], 0.01, 0.01, '#4d565d', 4); k.limb([-0.13, 0.3, 0], [0.13, 0.3, 0], 0.014, 0.014, '#4d565d', 4); k.limb([0.15, 0.22, -0.03], [0.34, 0.86, -0.05], 0.009, 0.006, '#dfe5e8', 4); k.blob(0.345, 0.88, -0.05, 0.055, '#6d767b', '#c9d1d6', { jit: 0.45, detail: 1 }); k.pop(); }
