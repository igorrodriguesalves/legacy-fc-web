// Rua do estádio em dia de jogo: o cenário (docs/RUA.md). Um pedaço de rua em medida de gente (1 unidade = 1 metro), desenhado com as peças da cidade
// (city-kit.js, city-near-kit.js) e montado à parte da partida: enquanto ele aparece, estádio, lote e cidade ficam fora do quadro.
// Eixos do gramado: x corre pela rua, a fachada fica no fundo (z = FRONT, virada para +z) e a câmera olha da direita para a esquerda (é o lado que as peças têm).
// Três portes: várzea (0 e 1), municipal e interior (2 e 3), gigante e arena (4 a 6).
import * as THREE from './three.js';
import { rng } from './geo.js';
import { Mesher, T, col, tone, blend } from './city-mesh.js';
import { Kit } from './city-kit.js';
import { NearKit } from './city-near-kit.js';
import './city-near-street.js';

const PI = Math.PI, H = PI / 2, WHITE = '#efeadd', CAL = '#ece4d3', CONC = '#b9b2a4', STEEL = '#aeb5b8', IRON = '#333b40', WOOD = '#8a5f3c', DARK = '#2a2f33', CLAY = '#b0603f';
/** Medidas que a câmera, a gente e os veículos também usam. Rua entre z = R0 e R1; passeio do estádio de FRONT a R0. gate: meia-largura da entrada; lanes: x de cada catraca. */
export const PLAN = [
  { front: -11, gate: 2.2, lanes: [0], cabins: [], r0: -1.5, r1: 5.0 },
  { front: -11, gate: 3.1, lanes: [-1.2, 1.2], cabins: [-2.4, 0, 2.4], r0: -1.5, r1: 5.4 },
  { front: -14, gate: 8.4, lanes: [-6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3], cabins: [-7.2, -5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4, 7.2], r0: -1.5, r1: 6.4 },
];
export const tierOf = (lv) => (lv < 2 ? 0 : lv < 4 ? 1 : 2);

/** Folha de letreiros da rua: branco sobre preto; a tinta sai da cor do painel, no shader. Mesma chamada de Signs (city-kit.js), numa folha pequena. */
const SANS = '"Arial Narrow","Roboto Condensed",Arial,sans-serif', SW = 1024, SH = 640;
export class Letters {
  constructor() { const c = this.cv = document.createElement('canvas'); c.width = SW; c.height = SH; const g = this.g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; this.tex = new THREE.CanvasTexture(c); this.tex.format = THREE.RedFormat; this.tex.anisotropy = 4; this.map = new Map(); this.x = this.y = this.h = 0; }
  uv(word, _kind, ar = 5) {
    const old = this.map.get(word); if (old) return old; const h = ar > 6 ? 56 : 80, w = Math.min(SW - 4, Math.round(h * Math.min(ar, 9))); if (this.x + w > SW) { this.x = 0; this.y += this.h; this.h = 0; } if (this.y + h > SH) return [0, 0, 0, 0]; const { x, y, g } = this; this.x += w; this.h = Math.max(this.h, h);
    const [t, sub] = String(word).split('|'), line = (s, base, size) => { g.font = `900 ${size}px ${SANS}`; const k = Math.min(1.12, (w - h * 0.24) / Math.max(1, g.measureText(s).width)); g.save(); g.translate(x + w / 2, y + base); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); }; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (sub) { line(t, h * 0.6, h * 0.6); line(sub, h * 0.91, h * 0.25); } else line(t, h * 0.79, h * 0.78); g.restore();
    const q = [(x + 1) / SW, 1 - (y + h - 1) / SH, (x + w - 1) / SW, 1 - (y + 1) / SH]; this.map.set(word, q); this.tex.needsUpdate = true; return q;
  }
}
/** Aqui a câmera olha de baixo e de lado: nenhuma face é descartada por não aparecer na câmera alta da cidade. */
const uncut = (m) => Object.defineProperty(m, 'cull', { get: () => false, set() {} });
const NOSHADE = { clear() {}, box() {}, round() {}, tex: null };

/** Peças que a cidade não tem: barraca, grelha, varal de camisa, muro pintado, escudo, torre de luz, grade. */
class Bits {
  constructor(K, N) { this.K = K; this.N = N; this.m = K.m; this.smoke = []; this.lamps = []; this.top = []; this.fire = []; }
  at(x, z, ry, fn, y = 0) { const { m } = this, q = [m.ox, m.oz, m.ry, m.oy]; m.place(x, z, ry, y); fn(); m.place(...q); }
  /** Peça com o desenho de perto: as funções de NearKit usam a origem corrente da malha. */
  near(x, z, ry, fn, y = 0) { const { m, N } = this; m.cull = false; this.at(x, z, ry, () => { N.r = rng(((x + 90) * 131 + (z + 90) * 17) | 0); fn(N); }, y); }
  sign(x, y, z, w, h, word, bg) { this.K.sign(x, y, z, w, h, word, bg); }
  disc(x, y, z, r, c, n = 14) { const { m } = this; c = col(c); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; m.tri(x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + Math.cos(b) * r, y + Math.sin(b) * r, z, x, y, z, c, 1, 1); } }
  /** Escudo do clube em pé, com a sigla. */
  crest(x, y, z, s) {
    const { m } = this, { c1, c2, short } = this.K, P = (k) => [[-0.5, 0.56], [0.5, 0.56], [0.5, -0.02], [0.3, -0.4], [0, -0.62], [-0.3, -0.4], [-0.5, -0.02]].map(([a, b]) => [x + a * s * k, y + b * s * k]), face = (k, c, dz) => { const L = P(k); for (let i = 0; i < L.length; i++) { const [a, b] = [L[(i + 1) % L.length], L[i]]; m.tri(a[0], a[1], z + dz, b[0], b[1], z + dz, x, y, z + dz, col(c), 1, 1); } };
    face(1.12, WHITE, 0); face(1, c1, 0.02); m.quad(x - s * 0.5, y - s * 0.02, z + 0.035, x + s * 0.5, y - s * 0.02, z + 0.035, x + s * 0.5, y + s * 0.24, z + 0.035, x - s * 0.5, y + s * 0.24, z + 0.035, c2, 1); const u = this.K.uv(short, s * 0.84, s * 0.2); m.panel(x, y + s * 0.02, z + 0.05, s * 0.84, s * 0.2, c2, T.SIGN, ...u); this.disc(x, y - s * 0.24, z + 0.05, s * 0.13, WHITE, 10); this.disc(x, y - s * 0.24, z + 0.06, s * 0.05, DARK, 5); this.disc(x, y + s * 0.4, z + 0.05, s * 0.07, c2, 5);
  }
  /** Guarda-sol de barraca. */
  shade(x, z, r = 1.35, y = 2.25, c = this.K.c1) { const { m, N } = this; m.cyl(x, 0, z, 0.035, 0.03, y + 0.4, WHITE, 6); m.box(x, 0, z, 0.42, 0.1, 0.42, CONC); N.parasol(x, z, y, r, c); }
  cooler(x, z, c = '#2f6f9b', ry = 0) { const { m } = this; this.sub(x, z, ry, () => { m.box(0, 0.04, 0, 0.74, 0.42, 0.46, WHITE); m.box(0, 0.46, 0, 0.78, 0.09, 0.5, c); m.box(0, 0.2, 0.235, 0.6, 0.12, 0.01, c); m.box(0, 0.55, 0, 0.3, 0.03, 0.06, IRON); }); }
  sub(x, z, ry, fn, y = 0) { const { m } = this, q = [m.ox, m.oz, m.ry, m.oy]; m.place(q[0] + x * m.c + z * m.s, q[1] - x * m.s + z * m.c, q[2] + ry, q[3] + y); fn(); m.place(...q); }
  /** Churrasquinho: carrinho de lata com brasa, espetos, isopor, guarda-sol e a placa. A fumaça sai de `smoke`. */
  grill(x, z, ry, word = 'ESPETINHO|na brasa') {
    const { m } = this; this.at(x, z, ry, () => {
      m.box(0, 0.55, 0, 1.5, 0.3, 0.56, '#3b4146'); m.box(0, 0.8, 0, 1.44, 0.03, 0.5, '#1c1f21'); for (let i = 0; i < 9; i++) m.box(-0.6 + i * 0.15, 0.815, 0.02 * (i % 3), 0.1, 0.035, 0.34, i % 3 ? '#e0531c' : '#ffab3a'); m.box(0, 0.93, 0.19, 1.5, 0.02, 0.02, STEEL); m.box(0, 0.93, -0.19, 1.5, 0.02, 0.02, STEEL);
      for (let i = 0; i < 8; i++) { const X = -0.6 + i * 0.17; m.box(X, 0.95, 0.06, 0.02, 0.018, 0.74, '#d8b98a'); for (let k = 0; k < 4; k++) m.box(X, 0.94, -0.18 + k * 0.1, 0.066, 0.055, 0.08, k === 1 ? '#d9b04a' : i % 2 ? '#7a3a20' : '#8f4b28'); }
      for (const s of [-1, 1]) { m.box(s * 0.66, 0.05, 0.2, 0.05, 0.5, 0.05, STEEL); m.box(s * 0.66, 0.05, -0.2, 0.05, 0.5, 0.05, STEEL); } for (const s of [-1, 1]) m.cyl(s * 0.5, 0.02, 0.3, 0.02, 0.02, 0.02, DARK, 4); m.box(0.98, 0.72, 0, 0.42, 0.04, 0.5, '#c9a36a'); m.cyl(0.92, 0.76, 0.08, 0.05, 0.045, 0.2, '#c8402f', 6); m.cyl(1.06, 0.76, -0.04, 0.05, 0.045, 0.2, '#e2b53c', 6); m.box(0.96, 0.76, 0.18, 0.2, 0.05, 0.12, WHITE);
      const u = this.K.uv(word, 1.4, 0.36); m.box(0, 0.12, 0.3, 1.46, 0.42, 0.03, '#c8402f'); m.panel(0, 0.14, 0.32, 1.4, 0.36, '#c8402f', T.SIGN, ...u); this.shade(-0.2, -0.42, 1.45, 2.3, '#c8402f'); this.cooler(1.55, -0.2, '#2f6f9b', 0.3);
    }); const s = Math.sin(ry), c = Math.cos(ry); for (const a of [-0.45, 0.1, 0.5]) this.smoke.push([x + c * a, 1.0, z - s * a]); this.fire.push([x, 0.95, z, 1.1]);
  }
  /** Varal de camisas e cachecóis do clube, com o vendedor atrás. */
  shirts(x, z, ry, w = 3.4) {
    const { m } = this, { c1, c2, short } = this.K; this.at(x, z, ry, () => {
      for (const s of [-1, 1]) { m.box(s * w / 2, 0, 0, 0.07, 2.35, 0.07, WOOD); m.box(s * w / 2, 0, 0, 0.09, 0.08, 1.0, WOOD); } for (const y of [2.28, 1.32]) m.box(0, y, 0, w, 0.03, 0.03, WHITE); const n = Math.floor(w / 0.56);
      for (const [y, k] of [[1.44, 0], [0.48, 1]]) for (let i = 0; i < n; i++) { const X = -w / 2 + (i + 0.5) * w / n, a = (i + k) % 3 === 1 ? c2 : (i + k) % 3 === 2 ? col(WHITE) : c1, b = (i + k) % 3 === 1 ? c1 : c2, Q = (x0, y0, x1, y1, c, dz = 0) => m.quad(X + x0, y + y0, dz, X + x1, y + y0, dz, X + x1, y + y1, dz, X + x0, y + y1, dz, col(c), 1, 1.02); Q(-0.19, 0.02, 0.19, 0.78, a); m.quad(X - 0.32, y + 0.42, 0, X - 0.19, y + 0.5, 0, X - 0.15, y + 0.78, 0, X - 0.3, y + 0.62, 0, a, 0.92); m.quad(X + 0.19, y + 0.5, 0, X + 0.32, y + 0.42, 0, X + 0.3, y + 0.62, 0, X + 0.15, y + 0.78, 0, a, 0.92); Q(-0.19, 0.4, 0.19, 0.52, b, 0.012); Q(-0.06, 0.7, 0.06, 0.8, tone(a, 0.5), 0.013); Q(-0.19, 0.4, 0.19, 0.52, b, -0.012); }
      m.box(0, 2.42, 0, Math.min(w, 2.6), 0.42, 0.05, c1); const u = this.K.uv(`O MANTO|camisa do ${short}`, 2.4, 0.36); m.panel(0, 2.45, 0.03, Math.min(w, 2.6) - 0.1, 0.36, c1, T.SIGN, ...u);
    });
  }
  /** Grade de isolamento, com a cor do clube na placa. */
  rail(x, z, ry, n = 1) { const { m } = this; this.at(x, z, ry, () => { for (let k = 0; k < n; k++) { const X = (k - (n - 1) / 2) * 2.2; for (const y of [0.12, 1.06]) m.box(X, y, 0, 2.1, 0.045, 0.045, STEEL); for (const s of [-1.03, 1.03]) { m.box(X + s, 0, 0, 0.045, 1.1, 0.045, STEEL); m.box(X + s, 0.02, 0, 0.05, 0.04, 0.55, STEEL); } m.panel(X, 0.14, 0, 2.02, 0.92, STEEL, T.BARS, 0, 0, 13, 1); } }); }
  /** Torre de refletores vista de fora: treliça e a cabeça de lâmpadas. */
  tower(x, z, h, w = 1.5, rows = 3, aim = 0.3) {
    const { m } = this, c = '#c4cacc', a = w / 2; this.at(x, z, aim, () => { for (const i of [-1, 1]) for (const k of [-1, 1]) m.quad(i * a - 0.07, 0, k * a, i * a + 0.07, 0, k * a, i * a * 0.5 + 0.06, h, k * a * 0.5, i * a * 0.5 - 0.06, h, k * a * 0.5, col(c), 0.82, 1.02); const n = Math.round(h / 2.2); m.cull = false; for (let i = 0; i < n; i++) { const y0 = i / n * h, y1 = (i + 1) / n * h, r0 = a * (1 - 0.5 * i / n), r1 = a * (1 - 0.5 * (i + 1) / n), s = i % 2 ? 1 : -1; for (const k of [-1, 1]) { m.quad(-r0 * s, y0, k * r0, -r0 * s, y0 + 0.11, k * r0, r1 * s, y1 + 0.11, k * r1, r1 * s, y1, k * r1, col(c), 0.9); m.quad(k * r0, y0, -r0 * s, k * r0, y0 + 0.11, -r0 * s, k * r1, y1 + 0.11, r1 * s, k * r1, y1, r1 * s, col(c), 0.86); } m.box(0, y1, 0, r1 * 2, 0.07, r1 * 2, tone(c, 0.9)); }
      const W = 3.6, L = rows * 0.72; m.box(0, h, 0, W, L, 0.3, '#59626a'); for (let j = 0; j < rows; j++) for (let i = 0; i < 5; i++) { const X = -W / 2 + (i + 0.5) * W / 5, Y = h + 0.1 + j * 0.72; for (const s of [-1, 1]) m.box(X, Y, s * 0.24, 0.52, 0.52, 0.2, '#e9ecea', 0, '#e9ecea'); m.box(X, Y + 0.06, -0.35, 0.4, 0.4, 0.03, '#fff6d8'); } m.box(0, h - 0.1, 0.35, W + 0.3, 0.06, 0.7, '#8d9698'); }); this.lamps.push([x, h + L0(rows), z, 5.2, 1]);
  }
  /** Poste baixo de calçada, com globo. */
  post(x, z, h = 4.4) { const { m } = this; m.cyl(x, 0, z, 0.1, 0.06, h, '#3f4a4f', 7); m.cyl(x, 0, z, 0.2, 0.14, 0.3, '#3f4a4f', 8); for (const s of [-1, 1]) { m.box(x + s * 0.4, h - 0.14, z, 0.8, 0.06, 0.06, '#3f4a4f'); m.blob(x + s * 0.8, h + 0.05, z, 0.2, 0.2, 0.2, '#f3ead0', '#fff8e6'); this.lamps.push([x + s * 0.8, h + 0.05, z, 1.7, 0]); } }
}
const L0 = (rows) => rows * 0.36;

/**
 * Monta a rua. lv: nível do estádio; look: { primary, secondary } em '#hex'; o: { name, short, brands, F, fine, big }.
 * → { geometry, letters, smoke, lamps, fire, top (lugares altos com gente), seats (gente sentada nas mesas), pool (poças de luz), tier, P }
 */
export function buildSet(lv, look, o = {}) {
  const tier = tierOf(lv), P = PLAN[tier], letters = new Letters(), m = uncut(new Mesher(90000)), K = Object.assign(Object.create(Kit.prototype), { m, sh: NOSHADE, signs: letters, smoke: [], still: [], notes: new Map() }), N = Object.assign(Object.create(NearKit.prototype), { m, signs: letters, cuts: [], people: [] }), F = o.F ?? 0.7;
  const name = String(o.name || 'CLUBE').toUpperCase().slice(0, 26), short = String(o.short || 'FC').slice(0, 4).toUpperCase(), kit = { F, c1: col(look.primary), c2: col(look.secondary), short, L: [1, 2, 4][tier] }; K.begin({ ...kit, trains: null }); N.begin(kit); const B = new Bits(K, N), S = { K, N, B, m, lv, name, short, brands: (o.brands || []).slice(0, 4), r: rng(71 + lv * 13), F, P, big: !!o.big };
  // O letreiro do time e o ônibus têm prioridade na folha compartilhada com as lojas.
  letters.uv(short, '', 4.6); letters.uv(name, '', 7.5);
  [varzea, medio, grande][tier](S);
  m.place(0, 0, 0);
  if (tier) {
    // Travessia em frente ao estádio e balizadores de luz quente acima das filas.
    for (let z = P.r0 + 0.65; z < P.r1 - 0.85; z += 0.9) m.ground(6.3, z, 9.4, z + 0.45, -0.103, '#ded9c9', 0, 9);
    const y = tier === 2 ? 4.86 : 3.23, z = P.front + (tier === 2 ? 2.08 : 0.45);
    for (const x of P.lanes) {
      m.box(x, y, z, 1.12, 0.065, 0.2, '#ffe4ae');
      B.lamps.push([x, y - 0.04, z + 0.1, 0.98, 2]);
    }
  } else {
    // Bandeirolas de pano da comunidade, presas à porteira por dois mastros.
    const z = P.front + 0.14, h = (x) => 4.26 + 0.075 * x * x;
    for (const x of [-2.35, 2.35]) m.cyl(x, 2.5, z, 0.045, 0.035, 2.24, WOOD, 6);
    for (let i = 0; i < 10; i++) {
      const a = -2.35 + 0.47 * i, b = a + 0.47;
      m.quad(a, h(a), z, b, h(b), z, b, h(b) + 0.02, z, a, h(a) + 0.02, z, col(DARK));
      m.tri(a, h(a), z, b, h(b), z, a + 0.23, h(a) - 0.43, z + 0.08, i % 2 ? kit.c1 : kit.c2);
    }
  }
  // Desenho de perto das casas, árvores e postes: os recados que as peças da cidade deixaram (o mesmo laço de NearKit.draw, na mesma malha).
  if (o.fine !== false) { m.hard(); m.cull = false; for (const L of K.notes.values()) for (const n of L) { const fn = N[n[0]]; if (!fn) continue; m.place(n[1], n[2], n[3], n[4]); N.r = rng((((n[1] + 500) * 97 | 0) * 7919 + ((n[2] + 500) * 89 | 0) * 104729) >>> 0); N.r(); fn.call(N, n[5]); } }
  for (let i = 0; i < K.smoke.length; i += 3) B.smoke.push([K.smoke[i], K.smoke[i + 1], K.smoke[i + 2]]);
  return { geometry: m.geometry(), letters, smoke: B.smoke, lamps: B.lamps, fire: B.fire, top: B.top, seats: N.people, tier, P, tris: m.ni / 3 | 0 };
}

// ---------- pedaços comuns ----------
/** Chão: terreno, pista, passeio dos dois lados e meio-fio. */
function street({ m, P, N }, { land, road, rt, walk, wt, far = 34, dirt }) {
  const X = 78; m.ground(-X, -70, X, 40, -0.16, land, T.GROUND, 14); m.ground(-X, P.r0, X, P.r1, dirt ? -0.05 : -0.12, road, rt, 6); m.ground(-X, P.front - 6, X, P.r0, 0, walk, wt, 6); m.ground(-X, P.r1, X, P.r1 + 4.2, 0, walk, wt, 6); void far;
  if (dirt) { for (const z of [0.2, 3.1]) m.ground(-X, z - 0.32, X, z + 0.32, -0.04, tone(road, 0.86), T.GROUND, 5); return; } const lip = '#d8d2c3'; for (const [z, s] of [[P.r0, -1], [P.r1, 1]]) { m.ground(-X, Math.min(z, z + s * 0.2), X, Math.max(z, z + s * 0.2), 0.02, lip, 0, 8); m.box(0, -0.14, z, X * 2, 0.155, 0.03, tone(lip, 0.84)); m.ground(-X, Math.min(z, z - s * 0.42), X, Math.max(z, z - s * 0.42), -0.112, '#8d8a81', 0, 8); } void N;
}
const place = (m, x, z, ry, fn) => { m.place(x, z, ry); fn(); m.place(0, 0, 0); };
/** Morro ao longe, em duas camadas que a névoa apaga. */
function hills(m, L) { for (const [x, z, a, h, c] of L) m.blob(x, -2, z, a, h, a * 0.5, tone(c, 0.8), c, 0.08); }
/** Folha de papel colada no muro. */
const poster = ({ K, m }, x, y, z, w, h, word, bg) => { const u = K.uv(word, w, h); m.panel(x, y, z, w, h, bg, T.SIGN, ...u); };

// ---------- várzea ----------
function varzea(S) {
  const { K, N, B, m, lv, r, name, short, P } = S, { c1, c2 } = K, Z = P.front, mud = lv === 0; street(S, mud ? { land: '#8f9a55', road: '#bf9663', rt: T.GROUND, walk: '#b98d5d', wt: T.GROUND, dirt: true } : { land: '#8f9a55', road: '#a79c8c', rt: T.COBBLE, walk: '#c8ab7c', wt: T.GROUND });
  // Do outro lado da cerca: o campo de verdade, com a trave, a cal e o morro.
  m.ground(-52, -62, 40, Z - 1.2, -0.02, mud ? '#a98a55' : '#79953f', T.GROUND, 10); for (const [x0, z0, x1, z1] of [[-44, -18.4, 26, -18.2], [-44, -58.2, 26, -58], [-44.1, -58, -43.9, -18.2], [25.9, -58, 26.1, -18.2], [-9.1, -58, -8.9, -18.2]]) m.ground(x0, z0, x1, z1, 0.0, '#e9e5d6', 0, 20);
  for (const [x, s] of [[-44, 1], [26, -1]]) place(m, x, -38, s * H, () => { for (const a of [-3.66, 3.66]) m.box(a, 0, 0, 0.12, 2.44, 0.12, WHITE); m.box(0, 2.38, 0, 7.44, 0.12, 0.12, WHITE); m.quad(-3.66, 0, -1.9, 3.66, 0, -1.9, 3.66, 2.4, -0.4, -3.66, 2.4, -0.4, col('#e9e5da'), 1, 1, T.NET, 0, 0, 30, 10); });
  for (const x of [-24, -17]) place(m, x, -60.5, 0, () => { m.box(0, 0, 0, 5, 1.0, 0.9, '#8d6a48', T.SLAT, '#a8703f', 9, 0.3); m.box(0, 2.3, -0.2, 5.4, 0.1, 1.8, '#a9b0b2'); for (const s of [-2.5, 2.5]) m.box(s, 0, -0.9, 0.12, 2.3, 0.12, WOOD); });
  hills(m, [[-120, -120, 64, 26, '#7f9a63'], [-40, -140, 80, 31, '#86a06a'], [50, -132, 60, 22, '#7f9a63'], [-150, -40, 60, 24, '#8aa36e'], [-160, 40, 60, 20, '#86a06a']]);
  if (mud) { // cerca de arame, mourão torto e a porteira aberta
    for (let x = -46; x < 40; x += 2.9) { if (Math.abs(x) < 3.2) continue; m.box(x + r() * 0.2, 0, Z, 0.15, 1.35 + r() * 0.12, 0.15, r() < 0.3 ? '#6d5138' : '#8a6d4f'); } for (const y of [0.4, 0.8, 1.2]) for (const [a, b] of [[-46, -2.6], [2.6, 40]]) m.box((a + b) / 2, y, Z + 0.09, b - a, 0.022, 0.022, '#8f8a7c');
    for (const s of [-1, 1]) m.box(s * 2.35, 0, Z, 0.26, 2.9, 0.26, '#7a5638'); m.box(0, 2.62, Z, 5.5, 0.2, 0.14, '#7a5638'); m.box(0, 2.84, Z + 0.02, 4.7, 0.82, 0.07, c1); B.sign(0, 2.88, Z + 0.065, 4.5, 0.74, `CAMPO DO ${short}|entrada franca, respeito obrigatório`, c1); place(m, -2.2, Z + 0.1, -1.15, () => { for (const y of [0.25, 0.6, 0.95]) m.box(1.1, y, 0, 2.2, 0.11, 0.05, '#a8845c'); m.box(1.1, 0.25, 0.03, 2.4, 0.09, 0.04, '#a8845c'); });
  } else { // muro caiado baixo, faixa pintada à mão e o portão de ferro
    for (const [a, b] of [[-46, -P.gate], [P.gate, 40]]) { const x = (a + b) / 2, w = b - a; m.box(x, 0, Z - 0.1, w, 2.05, 0.24, CAL); m.box(x, 0, Z - 0.08, w, 0.62, 0.26, c1); m.box(x, 0.62, Z - 0.08, w, 0.09, 0.265, c2); m.box(x, 2.05, Z - 0.1, w, 0.09, 0.36, CONC); } for (let x = -42; x < 38; x += 4) if (Math.abs(x) > 3.6) m.box(x, 0, Z - 0.06, 0.3, 2.14, 0.34, tone(CAL, 0.95));
    for (const s of [-1, 1]) { m.box(s * (P.gate + 0.35), 0, Z, 0.7, 3.5, 0.7, c1); m.box(s * (P.gate + 0.35), 3.5, Z, 0.9, 0.16, 0.9, WHITE); K.mast(s * (P.gate + 0.35), Z, 2.6, 1.5, 3.6); } m.box(0, 3.1, Z, P.gate * 2, 0.95, 0.2, WHITE); B.sign(0, 3.14, Z + 0.12, P.gate * 2 - 0.2, 0.86, name, WHITE); for (const s of [-1, 1]) place(m, s * P.gate, Z + 0.1, s > 0 ? -1.9 : -1.24, () => { m.panel(1.2, 0.1, 0, 2.4, 2.1, IRON, T.BARS, 0, 0, 14, 1); m.box(1.2, 2.18, 0, 2.4, 0.06, 0.05, IRON); m.box(1.2, 0.08, 0, 2.4, 0.06, 0.05, IRON); });
    B.sign(-9.5, 0.86, Z + 0.06, 6.4, 0.96, `AQUI É ${short}|desde o tempo do meu pai`, CAL); B.sign(10.5, 0.86, Z + 0.06, 5.2, 0.96, 'PROIBIDO XINGAR A MÃE DO JUIZ', CAL); B.sign(-19.5, 0.9, Z + 0.06, 4.6, 0.86, S.brands[0]?.short || 'VENDE-SE FRANGO', c2);
  }
  // Mesa da entrada, tambor de lixo, bicicletas encostadas, banco de tábua.
  B.near(2.9, Z + 1.5, -0.5, () => { m.box(0, 0.68, 0, 1.1, 0.05, 0.6, '#c9a36a'); for (const a of [-0.48, 0.48]) m.box(a, 0, 0, 0.05, 0.68, 0.5, WOOD); m.box(-0.2, 0.73, 0, 0.34, 0.14, 0.24, '#3f7f56'); m.cyl(0.3, 0.73, 0.1, 0.05, 0.05, 0.2, '#c98a4b', 6); m.box(0, 0.24, 0.29, 1.0, 0.36, 0.02, WHITE); B.sign(0, 0.26, 0.31, 0.96, 0.32, mud ? 'BINGO DO TIME' : 'INGRESSO', WHITE); }); N.r = rng(5); B.near(-5.2, Z + 0.7, 0, (q) => q.bin(true)); B.near(5.4, Z + 1.0, 0.1, (q) => q.bench(true));
  B.grill(8.6, -5.2, -0.42, 'CHURRASQUINHO|de quê? é bom'); B.shirts(-7.4, -7.2, 0.35, 2.4); B.near(-12.4, -6.2, 0.2, () => { B.shade(0, 0, 1.3, 2.15, '#2f6f9b'); B.cooler(0.1, 0.4, '#c8402f'); B.cooler(-0.8, 0.2, '#3f7f56', 0.4); });
  // A rua: casas de telha, capelinha no fim, árvore de sombra.
  const row = [[-20, 8.4, 7], [-31, 9, 7.4], [-42, 8, 7], [-53, 8.6, 7]]; for (const [x, w, d] of row.slice(mud ? 2 : 1)) place(m, x - 12, Z - 5, 0, () => K.house(w, d, r, { near: true, rural: mud, porch: r() < 0.6 })); place(m, -70, 1.6, H, () => K.church(1.15, false)); for (const [x, z] of [[-74, -13], [-73, 16]]) place(m, x, z, H, () => K.house(8.4, 7, r, { near: true, porch: z > 0 }));
  for (const [x, z, s, k] of [[-24, Z + 1.4, 1.7, 0], [-38, 7.6, 1.9, 4], [-54, 7.8, 1.6, 1], [16.5, Z - 3, 2, 0], [-13, Z - 5, 1.5, 2], [-30, -30, 1.8, 0], [30, -26, 2.1, 0], [-60, -24, 2, 4]]) K.tree(x, z, s, k); for (const x of [-46, -26, -7, 13]) place(m, x, P.r1 + 0.6, PI, () => K.pole(() => 0.9)); for (const [a, b] of [[-46, -26], [-26, -7], [-7, 13]]) K.wire([a, P.r1 + 0.6], [b, P.r1 + 0.6], 6.1);
  m.place(0, 0, 0); if (!mud) { K.bunting(-5, Z, -5, P.r1 + 1, 4.6); K.bunting(-15, Z, -15, P.r1 + 1, 4.6); } K.bunting(3, Z, 10, Z - 0.1, 3.0); for (const x of [-11, -16.5, 6.4]) K.mast(x, Z - 0.5, 4.4, 1.7);
  for (let i = 0; i < 42; i++) B.near(-44 + r() * 80, i % 3 ? Z + 0.3 + r() * 0.5 : P.r1 + r() * 2.4, 0, (q) => q.tuft(0, 0, 1.2 + r() * 0.6, 0));
}

// ---------- municipal e interior ----------
/** Fundo da arquibancada: colunas, vigas inclinadas, laje escura e a mureta de cima, com gente e bandeira. */
function stands(S, x0, x1, z, H0, o = {}) {
  const { m, K, B } = S, { c1, c2 } = K, w = x1 - x0, x = (x0 + x1) / 2, n = Math.max(1, Math.round(w / 4)), e = w / n, y0 = o.y0 ?? 0; m.box(x, y0, z - 5, w, H0 - 1.4 - y0, 0.4, '#6f6a62', 0, '#6f6a62'); m.quad(x0, y0 + (H0 - y0) * 0.42, z - 5, x1, y0 + (H0 - y0) * 0.42, z - 5, x1, H0 - 1.3, z - 0.2, x0, H0 - 1.3, z - 0.2, col('#8b8579'), 0.72, 0.95);
  for (let i = 0; i <= n; i++) { const X = x0 + i * e; m.box(X, y0, z, 0.46, H0 - 1.2 - y0, 0.6, CONC); m.quad(X + 0.2, H0 - 2.1, z + 0.25, X + 0.2, y0 + (H0 - y0) * 0.36, z - 4.9, X + 0.2, y0 + (H0 - y0) * 0.44, z - 4.9, X + 0.2, H0 - 1.3, z + 0.25, col(CONC), 0.8, 0.95); }
  for (const y of o.floors || []) { m.box(x, y, z - 1.6, w, 0.24, 3.4, CONC); m.panel(x, y + 0.24, z + 0.02, w, 1.0, STEEL, T.BARS, 0, 0, Math.round(w / 0.16), 1); m.box(x, y + 1.22, z + 0.02, w, 0.06, 0.06, STEEL); }
  m.box(x, H0 - 1.35, z + 0.1, w, 1.5, 0.34, WHITE); m.box(x, H0 - 1.35, z + 0.13, w, 0.5, 0.34, c1); m.box(x, H0 - 0.85, z + 0.13, w, 0.1, 0.35, c2); m.box(x, H0 + 0.15, z + 0.1, w, 0.08, 0.44, CONC); for (let X = x0 + 0.8; X < x1; X += 1.15) B.top.push([X, H0 - 0.75, z - 0.6]); return { n, e };
}
function medio(S) {
  const { K, N, B, m, lv, r, name, short, P } = S, { c1, c2 } = K, Z = P.front, G = P.gate, tall = lv > 2; street(S, tall ? { land: '#a59b84', road: '#5a6269', rt: T.ASPH, walk: '#c3bcae', wt: T.WALK } : { land: '#a59b84', road: '#a79c8c', rt: T.COBBLE, walk: '#c6bba5', wt: T.WALK }); if (tall) for (let x = -70; x < 40; x += 4.4) m.ground(x, 1.88, x + 2.3, 2.02, -0.112, '#dcb550', 0, 9);
  // Fachada: muro pintado, pórtico com o nome, portão por onde se vê o gramado.
  const TX = G + 1.0, HW = 3.3; for (const [a, b] of [[-34, -TX - 0.9], [TX + 0.9, 26]]) { const x = (a + b) / 2, w = b - a, n = Math.round(w / 4.2); m.box(x, 0, Z - 0.2, w, HW, 0.4, CAL); m.box(x, 0, Z - 0.17, w, 1.15, 0.4, c1); m.box(x, 1.15, Z - 0.17, w, 0.13, 0.405, c2); m.box(x, HW, Z - 0.2, w, 0.14, 0.6, CONC); for (let i = 0; i <= n; i++) { const X = a + i * w / n; m.box(X, 0, Z - 0.1, 0.42, HW + 0.05, 0.5, tone(CAL, 0.94)); m.box(X, 0, Z - 0.09, 0.44, 1.15, 0.51, tone(c1, 0.84)); } }
  for (const s of [-1, 1]) { const x = s * TX; m.box(x, 0, Z + 0.1, 1.9, 7.0, 2.0, c1); m.box(x, 0, Z + 0.12, 2.0, 0.5, 2.06, tone(c1, 0.72)); m.box(x, 0.5, Z + 1.12, 0.42, 6.1, 0.04, c2); m.box(x, 7.0, Z + 0.1, 2.2, 0.24, 2.3, WHITE); m.box(x, 7.24, Z + 0.1, 1.5, 0.4, 1.6, WHITE); K.mast(x, Z + 0.1, 3.4, 2.1, 7.6); }
  m.box(0, 3.35, Z + 0.1, G * 2, 2.35, 1.5, CAL); m.box(0, 3.35, Z + 0.14, G * 2, 0.2, 1.5, c2); m.box(0, 5.7, Z + 0.1, G * 2, 0.2, 1.8, WHITE); B.sign(0, 3.72, Z + 0.87, G * 2 - 0.2, 1.72, `${name}|estádio municipal`.replace('municipal', tall ? 'da nossa gente' : 'municipal'), CAL); m.tri(-2.4, 5.9, Z + 0.6, 2.4, 5.9, Z + 0.6, 0, 7.9, Z + 0.6, c1); m.tri(-2.0, 5.98, Z + 0.62, 2.0, 5.98, Z + 0.62, 0, 7.6, Z + 0.62, col(WHITE)); B.crest(0, 6.72, Z + 0.66, 1.25);
  // Corredor: teto baixo, paredes na sombra e, no fim, o verde.
  for (const s of [-1, 1]) m.quad(s * G, 0, Z + (s > 0 ? 0.8 : -9), s * G, 0, Z + (s > 0 ? -9 : 0.8), s * G, 3.4, Z + (s > 0 ? -9 : 0.8), s * G, 3.4, Z + (s > 0 ? 0.8 : -9), tone(c1, 0.6), 0.9); m.quad(-G, 3.3, Z - 9, G, 3.3, Z - 9, G, 3.36, Z + 0.8, -G, 3.36, Z + 0.8, col('#4b4a47')); m.ground(-G, Z - 9, G, Z, 0.005, '#8d897f', T.WALK, 4); field(S, Z - 9, 46);
  cabins(S, Z + 0.2); B.sign(0, 2.86, Z + 0.86, 2.3, 0.44, 'ENTRADA|torcida da casa', c1);
  // Bilheteria com telhadinho, cartazes e o nome pintado no muro.
  B.at(12.2, Z + 0.7, 0, () => { m.box(0, 0, 0, 5.6, 2.75, 1.5, CAL); m.box(0, 0, 0.02, 5.62, 0.85, 1.5, c2); for (let i = -1; i < 2; i++) { m.box(i * 1.75, 1.0, 0.72, 1.15, 0.95, 0.1, DARK); m.panel(i * 1.75, 1.0, 0.79, 1.15, 0.95, WHITE, T.BARS, 0, 0, 8, 1); m.box(i * 1.75, 0.92, 0.86, 1.3, 0.07, 0.34, CONC); } m.box(0, 2.08, 0.77, 4.2, 0.5, 0.06, c1); B.sign(0, 2.1, 0.805, 4.0, 0.46, 'BILHETERIA', c1); m.quad(-3.1, 2.7, 1.5, 3.1, 2.7, 1.5, 3.1, 3.25, -0.6, -3.1, 3.25, -0.6, col(CLAY), 1, 1, T.TILE, 0, 0, 3, 5); });
  B.sign(-11.2, 1.5, Z + 0.05, 7.2, 1.5, `AQUI É ${short}`, CAL); B.sign(-24.5, 1.5, Z + 0.05, 5.6, 1.4, 'NOSSA CASA|nossas regras, nosso grito', CAL); [[S.brands[0]?.short || 'PADARIA DO GOL', '#c8402f', -17.5], [S.brands[1]?.short || 'TINTAS ARCO-ÍRIS', '#2f6f9b', -29.6], [S.brands[2]?.short || 'HOJE TEM JOGO', '#e2b53c', 7.6]].forEach(([t, c, x]) => { m.box(x, 1.5, Z + 0.03, x > 0 ? 1.6 : 3.4, 1.4, 0.05, c); B.sign(x, 1.75, Z + 0.065, x > 0 ? 1.5 : 3.2, 0.8, t, c); });
  // Arquibancada por trás do muro e as torres de luz.
  const HS = tall ? 10.6 : 8.2; stands(S, -34, -TX - 1.1, Z - 2.2, HS, { y0: 0 }); stands(S, TX + 1.1, 26, Z - 2.2, HS, { y0: 0 }); stands(S, -TX - 1.1, TX + 1.1, Z - 3.4, HS, { y0: 3.5 }); if (tall) { const y = HS + 4.6; m.quad(-34, y, Z - 0.4, 26, y, Z - 0.4, 26, y - 1.7, Z - 13, -34, y - 1.7, Z - 13, c1, 1.05); m.quad(26, y - 0.3, Z - 0.4, -34, y - 0.3, Z - 0.4, -34, y - 2, Z - 13, 26, y - 2, Z - 13, col('#d9d8d2'), 0.75); m.box(-4, y - 0.34, Z - 0.35, 60, 0.4, 0.12, WHITE); for (let x = -32; x < 26; x += 6.4) { m.box(x, HS, Z - 2.6, 0.24, 4.5, 0.24, STEEL); m.quad(x, HS + 1.4, Z - 2.6, x + 0.12, HS + 1.4, Z - 2.6, x + 0.12, y - 0.3, Z - 0.6, x, y - 0.3, Z - 0.6, col(STEEL)); } }
  B.tower(-21, Z - 6.5, tall ? 21 : 16, 1.6, 3, 0.25); B.tower(17.5, Z - 6.5, tall ? 21 : 16, 1.6, 3, -0.25);
  // Barracas, grades, poste, árvore.
  B.grill(9.4, -5.0, -0.5); B.shirts(-9.4, -4.6, 0.3, 3.4); B.near(-14.6, -5.0, 0.35, () => popcorn(S)); B.near(-19.6, -4.4, 0.2, () => { B.shade(0, 0, 1.35, 2.2, '#2f6f9b'); B.cooler(0.1, 0.4, '#c8402f'); B.cooler(-0.8, 0.2, '#e2b53c', 0.4); }); for (const [x, n] of [[-G - 0.6, 2], [G + 0.6, 2]]) B.rail(x, Z + 3.6, H, n);
  for (const x of [-46, -28, -10, 8]) place(m, x, P.r1 + 0.7, PI, () => K.pole(() => 0.9)); for (const [a, b] of [[-46, -28], [-28, -10], [-10, 8]]) K.wire([a, P.r1 + 0.7], [b, P.r1 + 0.7], 6.1); for (const [x, z, s, k] of [[-19, P.r1 + 1.5, 1.35, 1], [-37, P.r1 + 1.6, 1.5, 2], [-55, P.r1 + 1.6, 1.4, 0], [-31, -2.8, 1.2, 0], [21, -3, 1.4, 2]]) K.tree(x, z, s, k, 0, 1); m.place(0, 0, 0); for (const x of [-4.5, -13.5, -22.5]) K.bunting(x, Z + 0.2, x, P.r1 + 1.2, 5.4); m.place(0, 0, 0); for (const x of [-32, -3, 15]) B.post(x, -2.3);
  // O resto da rua: bar com mesa na calçada, sobrado, loja e a matriz no fim.
  place(m, -41, Z - 5, 0, () => { K.shop(8.6, 8, r, 'BAR DO APITO FINAL', { near: true, c: '#e6c98f', bg: '#b5463a' }); }); place(m, -50.5, Z - 5, 0, () => K.sobrado(8.4, 8, r, { near: true, shop: true, word: 'FERRAGENS', club: true })); place(m, -60, Z - 5, 0, () => K.house(8.6, 7.6, r, { near: true })); place(m, 33, Z - 5, 0, () => K.sobrado(8.4, 8, r, { near: true })); place(m, 43, Z - 5, 0, () => K.apt(9, 8, 4, r, { near: true })); for (const x of [-38.6, -41.4]) { m.place(x, Z + 1.2, 0.2); K.note('table'); } m.place(0, 0, 0);
  place(m, -79, 1.6, H, () => K.church(1.5, true)); place(m, -76, -15, H, () => K.apt(10, 8, 4, r, { near: true })); place(m, -76, 18, H, () => K.sobrado(9, 8, r, { near: true, shop: true, word: 'FARMÁCIA' })); hills(m, [[-150, -90, 60, 24, '#8aa36e'], [-160, 30, 64, 28, '#86a06a']]); void N;
}
/** O campo visto pelo fim do corredor: gramado, linha e a arquibancada cheia do outro lado. */
function field({ m, K }, z, d) { const y = -0.4; m.ground(-24, z - d, 24, z, y, '#58a043', T.GROUND, 12); m.ground(-24, z - 4.2, 24, z - 4.05, y + 0.01, '#f1efe4', 0, 24); m.ground(-0.08, z - d, 0.08, z, y + 0.01, '#f1efe4', 0, 24); const Z = z - d; m.box(0, y, Z, 48, 1.2, 0.3, K.c1); for (let i = 0; i < 6; i++) { m.box(0, y + 1.2 + i * 1.5, Z - 1 - i * 2, 48, 0.3, 2, CONC); m.quad(-24, y + 1.4 + i * 1.5, Z - 1.4 - i * 2, 24, y + 1.4 + i * 1.5, Z - 1.4 - i * 2, 24, y + 2.7 + i * 1.5, Z - 1.6 - i * 2, -24, y + 2.7 + i * 1.5, Z - 1.6 - i * 2, i % 2 ? K.c1 : K.c2, 1, 1, T.GOODS, i * 7, 0, i * 7 + 74, 1); } }
/** Cabines das catracas: caixa de aço com a cor do clube, tampo e luz verde. O rotor é de street-things.js. */
function cabins({ m, K, P }, z) { for (const x of P.cabins) { m.box(x, 0, z, 0.34, 1.02, 1.35, STEEL, 0, '#c9ced0'); m.box(x, 0.12, z, 0.36, 0.5, 1.2, K.c1); m.box(x, 1.02, z + 0.42, 0.26, 0.2, 0.3, DARK, 0, DARK); m.panel(x, 1.08, z + 0.58, 0.14, 0.08, '#2fd06a', T.BLINK, x * 0.37 + 3, 0, x * 0.37 + 3.01, 1); } }
/** Carrinho de pipoca: base vermelha, vitrine cheia, toldo listrado. */
function popcorn({ m, K }) {
  for (const s of [-1, 1]) { m.cyl(s * 0.46, 0.02, 0.12, 0.02, 0.02, 0.02, DARK, 3); m.box(s * 0.5, 0, 0.1, 0.06, 0.48, 0.48, DARK); m.box(s * 0.4, 0.9, -0.62, 0.04, 0.04, 0.6, STEEL); m.box(s * 0.44, 0.95, 0.3, 0.035, 0.85, 0.035, '#e9c34a'); m.box(s * 0.44, 0.95, -0.3, 0.035, 0.85, 0.035, '#e9c34a'); } m.box(0, 0.34, 0, 0.96, 0.6, 0.72, '#c8302a'); const u = K.uv('PIPOCA', 0.8, 0.26); m.box(0, 0.48, 0.365, 0.84, 0.3, 0.01, WHITE); m.panel(0, 0.5, 0.375, 0.8, 0.26, WHITE, T.SIGN, ...u);
  m.box(0, 0.94, 0, 0.86, 0.3, 0.6, '#f6e7b0', 0, '#fffbe6'); for (let i = 0; i < 9; i++) m.blob(-0.32 + (i % 5) * 0.16, 1.24 + (i > 4 ? 0.08 : 0), 0.16 - (i > 4 ? 0.2 : 0), 0.1, 0.08, 0.1, '#f4dfa0', '#fffbe6', 0.2); for (let i = 0; i < 6; i++) { const x = -0.6 + i * 0.2, c = col(i % 2 ? WHITE : '#c8302a'); m.quad(x, 1.74, 0.5, x + 0.2, 1.74, 0.5, x + 0.2, 1.98, 0, x, 1.98, 0, c); m.quad(x + 0.2, 1.74, -0.5, x, 1.74, -0.5, x, 1.98, 0, x + 0.2, 1.98, 0, c, 0.9); m.quad(x, 1.6, 0.502, x + 0.2, 1.6, 0.502, x + 0.2, 1.74, 0.502, x, 1.74, 0.502, c, 0.94); }
}

// ---------- gigante e arena ----------
function grande(S) {
  const { K, N, B, m, lv, r, name, short, P } = S, { c1, c2 } = K, Z = P.front, G = P.gate, arena = lv > 4, HT = arena ? 27 : 24, X0 = -58, X1 = 40; street(S, { land: '#98938a', road: '#565e65', rt: T.ASPH, walk: '#c9c4b8', wt: arena ? T.WALK : T.MOSAIC }); for (let x = -70; x < 40; x += 4.4) for (const z of [2.45]) m.ground(x, z - 0.07, x + 2.3, z + 0.07, -0.112, '#dcb550', 0, 9);
  for (let i = 0; i < 9; i++) m.ground(-19 + i * 0.95, P.r0 + 0.5, -18.45 + i * 0.95, P.r1 - 0.5, -0.11, '#e9e5da', 0, 9);
  // Térreo recuado com vidro e marquise; em cima, costelas altas na cor da casa.
  const seg = (a, b) => { const w = b - a, x = (a + b) / 2; m.box(x, 0, Z - 0.5, w, 4.6, 0.4, '#3f4a50', T.GLASS, CONC, 2.4, 4.6); m.box(x, 0, Z - 0.4, w, 0.7, 0.5, tone(CONC, 0.9)); }; seg(X0, -G - 1.4); seg(G + 1.4, X1); m.box((X0 + X1) / 2, 4.6, Z + 0.6, X1 - X0, 0.55, 3.6, WHITE); m.box((X0 + X1) / 2, 4.66, Z + 2.42, X1 - X0, 0.42, 0.06, c1);
  if (arena) { m.box((X0 + X1) / 2, 5.1, Z - 2, X1 - X0, HT - 9, 0.5, tone(c1, 0.8), T.GLASS, c1, 2.2, 2.9); for (let x = X0; x <= X1; x += 5.4) { const c = Math.round((x - X0) / 5.4) % 4 === 1 ? c2 : col(WHITE); m.quad(x - 0.24, 5.1, Z - 0.2, x + 0.24, 5.1, Z - 0.2, x + 0.24, HT, Z + 3.4, x - 0.24, HT, Z + 3.4, c, 0.94, 1.02); m.quad(x + 0.24, 5.1, Z - 0.2, x + 0.24, 5.1, Z - 1.8, x + 0.24, HT, Z + 1.4, x + 0.24, HT, Z + 3.4, c, 0.82, 0.92); m.quad(x - 0.24, 5.1, Z - 1.8, x - 0.24, 5.1, Z - 0.2, x - 0.24, HT, Z + 3.4, x - 0.24, HT, Z + 1.4, c, 0.8, 0.9); } m.box((X0 + X1) / 2, HT, Z + 0.4, X1 - X0, 1.0, 7.2, WHITE, 0, '#d9dcd8'); m.box((X0 + X1) / 2, HT + 0.2, Z + 4.03, X1 - X0, 0.5, 0.06, c1); }
  else { const fl = [8.4, 12.6, 16.8]; stands(S, X0, X1, Z - 0.6, HT, { y0: 5.1, floors: fl }); for (const y of fl) for (let x = X0 + 1; x < X1; x += 1.7) if (r() < 0.6) B.top.push([x + r(), y + 0.24, Z - 1.5]); for (let k = 0; k < 3; k++) { const a = -40 + k * 28, y = fl[k] - 4.2 + (k ? 0 : 0.9); m.quad(a, y, Z + 1.0, a + 12, fl[k], Z + 1.0, a + 12, fl[k] + 1.1, Z + 1.0, a, y + 1.1, Z + 1.0, c1, 0.95); m.quad(a, y - 0.35, Z + 1.02, a + 12, fl[k] - 0.35, Z + 1.02, a + 12, fl[k], Z + 1.02, a, y, Z + 1.02, col(CONC), 0.9); } m.box((X0 + X1) / 2, HT + 3.6, Z - 4, X1 - X0, 0.5, 9, '#d9d8d2'); for (let x = X0 + 3; x < X1; x += 8) m.box(x, HT, Z - 3, 0.5, 3.7, 0.5, CONC); }
  // Pórtico, letreiro grande e as catracas.
  for (const s of [-1, 1]) { m.box(s * (G + 0.7), 0, Z + 0.8, 1.4, 9.2, 3.0, c1); m.box(s * (G + 0.7), 0.6, Z + 2.33, 0.4, 8.2, 0.04, c2); } m.box(0, 5.15, Z + 0.9, G * 2 + 2.8, 4.4, 3.2, c1); m.box(0, 9.55, Z + 0.9, G * 2 + 3.2, 0.3, 3.5, WHITE); B.sign(1.4, 6.0, Z + 2.53, 12.6, 2.5, name, c1); B.crest(-6.7, 7.5, Z + 2.53, 2.5); for (let x = -G; x <= G; x += 2.8) K.mast(x, Z + 1.6, 4.4, 2.4, 9.8);
  for (const s of [-1, 1]) m.quad(s * G, 0, Z + (s > 0 ? 1 : -10), s * G, 0, Z + (s > 0 ? -10 : 1), s * G, 4.7, Z + (s > 0 ? -10 : 1), s * G, 4.7, Z + (s > 0 ? 1 : -10), tone(c1, 0.55), 0.9); m.quad(-G, 4.6, Z - 10, G, 4.6, Z - 10, G, 4.62, Z + 1, -G, 4.62, Z + 1, col('#5d605f')); m.ground(-G, Z - 10, G, Z + 1, 0.005, '#9b978c', T.WALK, 4); field(S, Z - 10, 60); cabins(S, Z + 1.0); for (const x of P.lanes) { m.box(x, 3.35, Z + 1.2, 1.2, 0.62, 0.1, DARK); B.sign(x, 3.42, Z + 1.27, 1.1, 0.46, `PORTÃO ${P.lanes.indexOf(x) + 1}`, DARK); }
  // Praça: grades em corredor, mastros altos, barracas, gente vendendo.
  for (const s of [-1, 1]) B.rail(s * (G + 0.5), Z + 6.2, H, 3); B.rail(-3.6, Z + 5.2, H, 2); B.rail(3.6, Z + 5.2, H, 2); B.grill(12.6, -6.4, -0.5); B.shirts(-13.4, -5.4, 0.28, 4.4); B.shirts(-22, -6.4, 0.2, 3.4); B.near(-17.4, -6.2, 0.35, () => popcorn(S)); B.near(-27.4, -5, 0.2, () => { B.shade(0, 0, 1.4, 2.25, c1); B.cooler(0.1, 0.4, '#c8402f'); B.cooler(-0.8, 0.2, '#e2b53c', 0.4); B.cooler(0.9, 0.0, '#2f6f9b', -0.3); });
  for (const x of [-34, -25, 19]) { m.cyl(x, 0, -4, 0.14, 0.08, 11, STEEL, 8); for (const [c, i] of [[c1, 0], [c2, 1]]) for (let k = 0; k < 3; k++) { const u = k / 3, v = (k + 1) / 3, y = 9.2 - i * 0.85; m.quad(x + u * 3, y, -4, x + v * 3, y, -4, x + v * 3, y + 0.85, -4, x + u * 3, y + 0.85, -4, c, 1, 1, T.FLAG, u, 0, v, 1); } } for (const x of [-42, -30, -9, 14.8]) B.post(x, -2.6, 5.4);
  for (const [x, z, s, k] of [[-20, P.r1 + 1.8, 1.6, 0], [-33, P.r1 + 1.8, 1.7, 1], [-48, P.r1 + 1.8, 1.7, 3], [-39, -4, 1.4, 3], [-47, -4, 1.4, 3], [24, -4, 1.5, 3]]) K.tree(x, z, s, k, 0, 1);
  if (S.brands.length) S.brands.slice(0, 3).forEach((b, i) => { m.box(-30 - i * 9, 5.4, Z + 2.5, 7, 1.5, 0.12, b.c || c2); B.sign(-30 - i * 9, 5.5, Z + 2.58, 6.6, 1.3, b.short, b.c || c2); }); else B.sign(-34, 5.5, Z + 2.5, 11, 1.6, `AQUI É ${short}`, c1);
  place(m, -84, -10, H, () => K.tower(16, 14, 48, r, { near: true })); place(m, -82, 12, H, () => K.mid(15, 12, 12, r, { near: true })); place(m, -88, 32, H, () => K.tower(16, 14, 60, r, { near: true })); place(m, -70, 21, PI, () => K.mid(14, 11, 9, r, { near: true })); place(m, -104, -34, H, () => K.mid(16, 12, 14, r, {})); place(m, 54, Z - 8, 0, () => K.mid(14, 11, 10, r, { near: true })); void N; void blend;
}
