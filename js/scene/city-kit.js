// Cidade: as peças. Casa de telha, sobrado de laje, comércio, prédio, igreja, coreto, árvore. Tudo desenhado direto na malha (frente em +z).
import * as THREE from './three.js';
import { Mesher, T, col, tone, blend, cellOf } from './city-mesh.js';
import { tintOf, handOf, business } from './city-names.js';

export const SPAN = 460, TEX = 1536;                    // área coberta pelo mapa de sombra falsa
const SX = 68 / 84, SZ = -74 / 84;                      // sombra por unidade de altura, oposta ao sol de index.js
const WALL = ['#e9dcc0', '#e6c98f', '#d9a07a', '#b9cfd6', '#c4d3ae', '#e4b9ad', '#ece8dc', '#d8b45f', '#9fb9c4', '#dfd2b8'], ROOF = ['#a9583a', '#b5653f', '#9a4e36', '#bd7148', '#8d4a38'], TRIM = ['#2f5f8a', '#7a4a2b', '#2f6b4a', '#8a2f2f', '#efe8d8', '#345d6b'];
const APT = ['#ddd3c0', '#c9bfae', '#d7b48c', '#b8c2c4', '#d9c6b6', '#c3a58c', '#e6e0d2', '#a9b7b0'], GLASSC = ['#5f8fa6', '#6fa0ab', '#4d7690', '#7f9fae', '#5c8a88', '#86907f'], AWN = ['#b5463a', '#2f6f9b', '#3f7f56', '#d59a34'];
/** Folha de letreiros: uma máscara em tons de cinza (a tinta sai da cor do painel, no shader). Cada placa entra quando a cidade pede. */
const SHEET = [2048, 1536], CELL = { faixa: [340, 56], longe: [168, 28], painel: [340, 104], empena: [168, 80] };   // pixels por tipo de placa
const SANS = '"Arial Narrow","Roboto Condensed",Arial,sans-serif', SERIF = 'Georgia,"Noto Serif",serif';
/** Uma linha de texto com a base em `y`: condensa até 0,6 e só depois encolhe. */
function line(g, t, W, y, size, wide = 1.12, face = `900 ${size}px ${SANS}`) { g.font = face; const k = Math.min(wide, W / Math.max(1, g.measureText(t).width)), s = k < 0.6 ? k / 0.6 : 1; g.save(); g.translate(0, y - size * 0.36 * (1 - s)); g.scale(k, s); g.fillText(t, 0, 0); g.restore(); }
/** Quebra o nome em até `n` linhas parecidas. */
function rows(t, n) { const w = t.split(' '); let best = [t], len = t.length; const go = (i, L) => { if (i === w.length) { const m = Math.max(...L.map((q) => q.length)); if (m < len) { len = m; best = L; } return; } go(i + 1, [...L.slice(0, -1), `${L.at(-1)} ${w[i]}`]); if (L.length < n) go(i + 1, [...L, w[i]]); }; go(1, [w[0]]); return best; }
export class Signs {
  constructor() { this.cv = document.createElement('canvas'); [this.cv.width, this.cv.height] = SHEET; this.map = new Map(); this.tex = new THREE.CanvasTexture(this.cv); this.tex.format = THREE.RedFormat; this.tex.anisotropy = 4; this.set(); }
  /** Folha em branco, para uma cidade nova. */
  set() { this.map.clear(); this.shelf = {}; this.y = 0; const g = this.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, ...SHEET); this.tex.needsUpdate = true; }
  /** Recorte de uma placa 'NOME|frase'; ar: proporção da peça de verdade, para a letra não esticar. */
  uv(word, kind = 'faixa', ar = 6) {
    if (word[0] === '~') { word = word.slice(1); kind = 'longe'; } const key = `${kind}:${word}`, old = this.map.get(key); if (old) return old;
    const [w, h] = CELL[kind], [SW, SH] = SHEET; let q = this.shelf[kind]; if (!q || q.x + w > SW) { if (this.y + h > SH) { console.warn(`Cidade: folha de letreiros cheia em "${word}"`); return this.map.values().next().value || [0, 0, 0, 0]; } q = this.shelf[kind] = { x: 0, y: this.y }; this.y += h; }
    const { x, y } = q, g = this.cv.getContext('2d'); q.x += w; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x + w / 2, y); g.scale(w / (h * ar), 1); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; this.write(g, word, kind, h * ar, h); g.restore();
    const u = [x / SW + 0.0015, 1 - (y + h - 1.5) / SH, (x + w) / SW - 0.0015, 1 - (y + 1.5) / SH]; this.map.set(key, u); this.tex.needsUpdate = true; return u;
  }
  write(g, word, kind, W, h) {
    const [t, sub] = word.split('|'), w = W - h * 0.24;
    if (kind === 'longe') return line(g, t, w, 21, 22);
    if (kind === 'empena') { const L = rows(t, 3), n = L.length, s = [36, 34, 23][n - 1]; return L.forEach((q, i) => line(g, q, w, [[53], [34, 71], [24, 49, 74]][n - 1][i], s, 2.4)); }
    if (kind === 'faixa') { const k = handOf(word), face = (s) => (k === 0 ? `900 ${s}px ${SERIF}` : `${k === 1 ? 'italic ' : ''}900 ${s}px ${SANS}`); if (!sub) return line(g, t, w, 44, 43, 1.12, face(43)); line(g, t, w, 33, 33, 1.12, face(33)); return line(g, sub, w, 50, 18, 1.05, `700 18px ${SANS}`); }
    g.globalAlpha = 0.5; g.lineWidth = 2; g.strokeRect(5 - W / 2, 5, W - 10, h - 10); g.globalAlpha = 1; const L = t.length > 15 ? rows(t, 2) : [t], two = L.length > 1, m = W - h * 0.36;
    if (!sub) return L.forEach((q, i) => line(g, q, m, two ? 48 + i * 40 : 77, two ? 42 : 70)); L.forEach((q, i) => line(g, q, m, two ? 36 + i * 31 : 59, two ? 34 : 56)); line(g, sub, m, 91, two ? 20 : 27, 1.05, `700 ${two ? 20 : 27}px ${SANS}`);
  }
}

/** Mapa de sombra falsa: um só canvas em tons de cinza, visto de cima. Sombras se somam sem escurecer em dobro. */
export class Shade {
  constructor() { this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = TEX; this.g = this.cv.getContext('2d'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.format = THREE.RedFormat; this.tex.anisotropy = 4; this.forms = []; this.sx = SX; this.sz = SZ; this.clear(); }
  clear() { this.forms.length = 0; this.erase(); }
  erase() { const { g } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, TEX, TEX); const k = TEX / SPAN; g.setTransform(k, 0, 0, k, TEX / 2, TEX / 2); g.fillStyle = '#fff'; }
  // Uma planta por prédio ou copa. Ao mudar o sol, só se redesenha este mapa,
  // sem remontar a cidade, reler a malha ou alocar outra textura.
  aim(sun) {
    if (!sun || sun === this.last) return;
    this.last = sun;
    if (Math.abs(this.sx - sun[0]) + Math.abs(this.sz - sun[1]) < 0.09) return;
    [this.sx, this.sz] = sun;
    const a = this.forms;
    if (!a.length) return;
    this.erase();
    for (let i = 0; i < a.length; i += 8) this.project(i);
    this.tex.needsUpdate = true;
    return true;
  }
  box(m, x, z, w, d, h, y0 = 0) {
    const a = w / 2, b = d / 2;
    const end = this.forms.push(m.ox + x*m.c + z*m.s, m.oz - x*m.s + z*m.c,
      m.c*a, -m.s*a, m.s*b, m.c*b, Math.min(h, 26), y0);
    this.project(end - 8);
  }
  round(m, x, z, r, h, y0 = 0) {
    const end = this.forms.push(m.ox + x*m.c + z*m.s, m.oz - x*m.s + z*m.c, r, 0, 0, 0, h, y0);
    this.project(end - 8);
  }
  project(i) {
    const { g, sx: SX, sz: SZ, forms: a } = this;
    const X = a[i], Z = a[i+1], ux = a[i+2], uz = a[i+3], vx = a[i+4], vz = a[i+5], h = a[i+6], y0 = a[i+7];
    if (!vx && !vz) {
      const y = (h + y0) / 2, len = (h - y0) * .3 * Math.hypot(SX, SZ);
      g.beginPath(); g.ellipse(X + SX*y, Z + SZ*y, ux + len, ux, Math.atan2(SZ, SX), 0, 6.3); g.fill();
      return;
    }
    const ax = SX*y0, az = SZ*y0, bx = SX*h, bz = SZ*h;
    const sd = SX * ux + SZ * uz > 0 ? 1 : -1, td = SX * vx + SZ * vz > 0 ? 1 : -1; g.beginPath(); g.moveTo(X + ax - ux * sd - vx * td, Z + az - uz * sd - vz * td); g.lineTo(X + ax + ux * sd - vx * td, Z + az + uz * sd - vz * td); g.lineTo(X + bx + ux * sd - vx * td, Z + bz + uz * sd - vz * td); g.lineTo(X + bx + ux * sd + vx * td, Z + bz + uz * sd + vz * td); g.lineTo(X + bx - ux * sd + vx * td, Z + bz - uz * sd + vz * td); g.lineTo(X + ax - ux * sd + vx * td, Z + az - uz * sd + vz * td); g.fill();
  }
}

export class Kit {
  constructor() { this.m = new Mesher(120000); this.sh = new Shade(); this.signs = new Signs(); this.smoke = []; this.still = []; this.notes = new Map(); }
  begin(o) { Object.assign(this, o); this.m.reset(); this.sh.clear(); this.smoke.length = this.still.length = 0; this.notes = new Map(); this.how = new Map(); }
  /** Recado para a versão de perto (city-near.js): o que existe aqui e com que medidas. Custa um registro; a peça só é desenhada se a câmera chegar. */
  note(kind, o = {}, x = 0, z = 0, y = 0) { const { m } = this, X = m.ox + x * m.c + z * m.s, Z = m.oz - x * m.s + z * m.c, i = cellOf(X, Z); if (i < 0) return; let L = this.notes.get(i); if (!L) this.notes.set(i, L = []); L.push([kind, X, Z, m.ry, m.oy + y, o]); }
  sign(x, y, z, w, h, word, bg) { const u = this.uv(word, w, h); this.m.panel(x, y, z, w, h, bg, T.SIGN, u[0], u[1], u[2], u[3]); }
  uv(word, w, h) { return this.signs.uv(word, w / h > 4.6 ? 'faixa' : 'painel', w / h); }
  /** Letreiro solto, legível dos dois lados. */
  sign2(x, y, z, w, h, word, bg) { this.sign(x, y, z + 0.08, w, h, word, bg); const u = this.uv(word, w, h), a = w / 2; this.m.quad(x + a, y, z - 0.08, x - a, y, z - 0.08, x - a, y + h, z - 0.08, x + a, y + h, z - 0.08, col(bg), 1, 1, T.SIGN, u[0], u[1], u[2], u[3]); }
  /** o: como a pessoa aparece de perto ({ sit: altura do assento, pose }). */
  person(x, z, ry = 0, o = null) { const { m } = this; if (o) (this.how ||= new Map()).set(this.still.length, o); this.still.push(m.ox + x * m.c + z * m.s, m.oz - x * m.s + z * m.c, m.ry + ry, m.oy); }
  /** Bandeira do clube pendurada na fachada (z fixo) ou em mastro. */
  hang(x, y, z, w = 1.1, h = 1.5) { const { m, c1, c2 } = this; m.panel(x - w / 4, y, z, w / 2, h, c1); m.panel(x + w / 4, y, z, w / 2, h, c2); }
  mast(x, z, h = 4, w = 1.7, y = 0) { const { m, c1, c2 } = this; this.note('mast', { h }, x, z, y); m.box(x, y, z, 0.12, h, 0.12, '#d9d9d2'); for (const [c, i] of [[c1, 0], [c2, 1]]) { const a = y + h - 1.15 + i * 0.55; for (let k = 0; k < 3; k++) { const u = k / 3, v = (k + 1) / 3; m.quad(x + u * w, a, z, x + v * w, a, z, x + v * w, a + 0.55, z, x + u * w, a + 0.55, z, col(c), 1, 1, T.FLAG, u, 0, v, 1); } } }
  tree(x, z, s = 1, kind = 0, y = 0, pit = 0) {
    const { m } = this, h = 1.5 * s; this.note('tree', { s, kind, pit }, x, z, y); m.loose(x, z); if (kind === 3) { m.cyl(x, y, z, 0.2 * s, 0.13 * s, 5 * s, '#8b765c', 4); for (let i = 0; i < 6; i++) { const a = i * 1.047 + x, c = Math.cos(a), q = Math.sin(a), t = 5 * s + y, r = 1.9 * s, w = 0.42 * s; m.quad(x - q * w, t - 0.1, z + c * w, x + q * w, t - 0.1, z - c * w, x + c * r + q * w * 0.4, t - 0.75 * s, z + q * r - c * w * 0.4, x + c * r - q * w * 0.4, t - 0.75 * s, z + q * r + c * w * 0.4, col('#54803f'), 1, 1.25); } m.hard(); this.sh.round(m, x, z, 1.4 * s, 5 * s, 4 * s); return; }
    const [lo, hi] = [['#3a6b38', '#86ac58'], ['#c98a1c', '#ecc94e'], ['#a84a83', '#e6a3c8'], 0, ['#4d6f36', '#a4b163'], ['#2f5b35', '#6f9a50']][kind]; m.cyl(x, y, z, 0.2 * s, 0.14 * s, h + 0.4 * s, '#6d5139', 4);
    m.blob(x - 0.5 * s, y + h + 0.7 * s, z, 1.25 * s, 1.0 * s, 1.2 * s, lo, hi, 0.12); m.blob(x + 0.6 * s, y + h + 1.15 * s, z + 0.25 * s, 1.15 * s, 1.05 * s, 1.15 * s, lo, hi, 0.12); m.hard(); this.sh.round(m, x, z, 1.35 * s, h + 2 * s, h * 0.5);
  }
  tank(x, y, z) { this.note('tank', {}, x, z, y); this.m.loose(x, z).cyl(x, y, z, 0.55, 0.68, 0.8, '#3f7fb8', 7, '#5a96c8'); this.m.hard(); }
  line(x0, z0, x1, z1) {   // varal
    const { m } = this; this.note('line', { x: (x1 - x0) / 2, z: (z1 - z0) / 2 }, (x0 + x1) / 2, (z0 + z1) / 2); m.loose((x0 + x1) / 2, (z0 + z1) / 2); const C = ['#e8e4da', '#c65a4a', '#5b86b0', '#e2c25c', '#efeae0']; for (const [x, z] of [[x0, z0], [x1, z1]]) m.box(x, 0, z, 0.1, 1.7, 0.1, '#7d6a55'); for (let i = 0; i < 5; i++) { const t = (i + 0.7) / 6, u = t + 0.11, X = x0 + (x1 - x0) * t, Z = z0 + (z1 - z0) * t, A = x0 + (x1 - x0) * u, B = z0 + (z1 - z0) * u; m.quad(X, 0.8 + (i % 2) * 0.2, Z, A, 0.8 + (i % 2) * 0.2, B, A, 1.62, B, X, 1.62, Z, col(i === 2 && this.F > 0.15 ? this.c1 : C[i]), 1, 1, T.FLAG, 0.1, 0, 0.3, 1); } m.hard();
  }
  wallPick(r, p = this.F * 0.3) { return r() < p ? [this.c1, this.c2, true] : [WALL[r() * WALL.length | 0], TRIM[r() * TRIM.length | 0], false]; }

  /** Casa térrea de telha de barro. o: { rural, porch, near, club } */
  house(w, d, r, o = {}) {
    const { m } = this, wp = this.wallPick(r), club = o.club || wp[2], c = o.club ? this.c1 : wp[0], t = o.club ? this.c2 : wp[1], h = 2.5 + r() * 0.4, roof = ROOF[r() * 5 | 0], k = r(), hip = k < 0.4, nu = Math.max(2, Math.round(w / 2.2));
    m.box(0, 0, 0, w, h, d, c, T.WINDOW, c, 2.3, 2.5); const nt = { w, d, h, c, t, club, hip, roof, door: (nu >> 1) + 0.5, nu, porch: o.porch, rural: o.rural }; this.note('house', nt); if (o.near) { m.box(0, 0, 0, w + 0.06, 0.55, d + 0.06, tone(t, 0.95)); const x = -w / 2 + w / nu * ((nu >> 1) + 0.5); m.panel(x, 0, d / 2 + 0.05, w / nu * 0.98, h - 0.25, c); m.panel(x, 0, d / 2 + 0.08, 0.95, 1.95, t); }
    if (hip) m.hip(0, h, 0, w, d, nt.rh = 1.25 + r() * 0.3, roof); else m.gable(0, h, 0, w, d, nt.rh = 1.3 + r() * 0.5, roof, c); this.sh.box(m, 0, 0, w + 0.8, d + 0.8, h + 0.7);
    if (o.porch) { const y = h - 0.35; m.quad(-w / 2 - 0.4, y - 0.55, d / 2 + 2, w / 2 + 0.4, y - 0.55, d / 2 + 2, w / 2 + 0.4, y + 0.15, d / 2, -w / 2 - 0.4, y + 0.15, d / 2, col(roof), 1, 1, T.TILE, 0, 0, w / 2, 4); for (let i = 0; i < 4; i++) m.box(-w / 2 + i * w / 3, 0, d / 2 + 1.8, 0.16, y - 0.5, 0.16, '#e9e2d2'); m.box(0, 0, d / 2 + 1, w + 0.5, 0.14, 2, '#b98d6a'); }
    if (o.near && (o.rural || r() < 0.18)) { nt.flue = 1; m.box(w * 0.3, h, -d * 0.22, 0.55, 1.9, 0.55, '#a8684c'); this.smoke.push(...this.world(w * 0.3, h + 1.9, -d * 0.22)); } else if (o.near && r() < 0.35) this.tank(w * 0.28, h + 0.8, -d * 0.2);
    if (club || (o.near && r() < this.F * 0.55)) this.hang(-w * 0.3, 0.75, d / 2 + 0.1); if (o.club) this.mast(w / 2 - 0.2, d / 2 + 0.9, 5);
  }
  world(x, y, z) { const { m } = this; return [m.ox + x * m.c + z * m.s, m.oy + y, m.oz - x * m.s + z * m.c]; }
  /** Sobrado de laje: segundo andar às vezes no tijolo, caixa d'água, varal, ferro de espera. */
  sobrado(w, d, r, o = {}) {
    const { m } = this, wp = this.wallPick(r), c = o.club ? this.c1 : wp[0], n = 2 + (r() < 0.3 ? 1 : 0), brick = r() < 0.42, f = 2.6, H = n * f, slab = '#c9c1b2'; this.note('sobrado', { w, d, n, f, H, c, t: wp[1], brick, shop: !!o.shop, club: o.club || wp[2] });
    m.box(0, 0, 0, w, f, d, c, o.shop ? T.SHOP : T.WINDOW, slab, o.shop ? 3 : 2.3, f); m.box(0, f, 0, w + 0.35, 0.16, d + 0.7, slab); m.box(0, f + 0.14, 0, w, H - f - 0.14, d, brick ? '#a9603f' : tone(c, 1.06), brick ? T.BRICK : T.WINDOW, slab, 2.3, f); m.box(0, H, 0, w + 0.25, 0.18, d + 0.35, slab); this.sh.box(m, 0, 0, w, d, H + 0.3);
    if (o.near) { for (const [x, z, a, b] of [[0, d / 2, w, 0.12], [0, -d / 2, w, 0.12], [w / 2, 0, 0.12, d], [-w / 2, 0, 0.12, d]]) m.box(x, H + 0.16, z, a, 0.65, b, brick ? '#a9603f' : c); this.tank(w * 0.25, H + 0.9, -d * 0.25); m.box(w * 0.25, H + 0.16, -d * 0.25, 1, 0.75, 1, '#b7ae9f'); if (r() < 0.55) { const y = m.oy; m.oy += H + 0.16; this.line(-w * 0.38, -d * 0.1, w * 0.1, d * 0.25); m.oy = y; } if (r() < this.F * 0.7) this.hang(-w * 0.22, f + 0.5, d / 2 + 0.22, 1.2, 1.7); }
    if (o.shop) this.front(w, d, r, o.word); if (o.club) { this.hang(-w * 0.22, f + 0.5, d / 2 + 0.22, 1.4, 1.8); this.mast(w * 0.3, d * 0.3, 3.4, 1.9, H); }
  }
  /** Faixa de letreiro e toldo de uma loja. `word` pode ser função: o nome só é gasto se a placa existir. */
  front(w, d, r, word, bg, y = 2.05) { if (typeof word === 'function') word = word(); this.note('front', { w, d, y, word }); const { m } = this, any = bg || (r() < this.F * 0.35 ? this.c1 : ['#2f5f8a', '#b5463a', '#e2b64a', '#3f7f56', '#e9e2d2'][r() * 5 | 0]), c = bg || tintOf(word) || any, W = Math.min(w - 0.3, 5.6), a = col(AWN[r() * 4 | 0]), z = d / 2; m.box(0, y, z + 0.1, w, 0.95, 0.24, c); this.sign(0, y + 0.03, z + 0.26, W, 0.9, word, c); m.quad(-w / 2, y - 0.55, z + 1.25, w / 2, y - 0.55, z + 1.25, w / 2, y - 0.02, z + 0.1, -w / 2, y - 0.02, z + 0.1, a, 0.9, 1.05); }
  shop(w, d, r, word, o = {}) { const { m } = this, c = o.c || WALL[r() * WALL.length | 0], h = 3.1; this.note('shop', { w, d, h, c }); m.box(0, 0, 0, w, h, d, c, T.SHOP, '#b9b1a2', 2.8, h); m.box(0, h, d / 2 - 0.1, w, 0.75, 0.3, c); m.box(w * 0.25, h, -d * 0.2, 1.3, 0.6, 1.1, '#aeb3b3'); this.sh.box(m, 0, 0, w, d, h + 0.5); this.front(w, d, r, word, o.bg); if (o.near && r() < 0.2 + this.F * 0.8) this.hang(w * 0.34, 0.5, d / 2 + 0.14, 1, 1.4); }
  /** Prédio baixo, 3 a 5 andares. */
  apt(w, d, n, r, o = {}) {
    const { m } = this, c = APT[r() * APT.length | 0], f = 2.7, H = n * f, b = r() < 0.5, word = o.word; this.note('apt', { w, d, n, f, H, c, b, word: !!word }); m.box(0, 0, 0, w, f, d, tone(c, 0.8), T.SHOP, c, 3, f); m.box(0, f, 0, w, H - f, d, c, b ? T.BALCONY : T.WINDOW, '#b9b2a6', b ? 3.2 : 2.4, f); m.box(0, H, 0, w + 0.3, 0.45, d + 0.3, tone(c, 0.9), 0, '#aaa395'); m.box(w * 0.15, H + 0.45, -d * 0.12, 3, 1.7, 2.6, tone(c, 0.92)); this.sh.box(m, 0, 0, w, d, H + 0.5);
    if (o.near) { this.tank(-w * 0.25, H + 0.45, d * 0.1); if (word) this.front(w, d, r, word); for (let k = 0; k < 4; k++) if (r() < this.F * 0.75) this.hang((r() - 0.5) * (w - 2.5), f * (1 + (r() * (n - 1) | 0)) + 0.3, d / 2 + 0.1, 1.3, 1.8); }
  }
  /** Prédio de 8 a 15 andares, com pilotis, sacadas e faixa de cor. */
  mid(w, d, n, r, o = {}) {
    const { m } = this, c = APT[r() * APT.length | 0], ac = r() < this.F * 0.4 ? this.c1 : TRIM[r() * TRIM.length | 0], f = 2.7, H = n * f, W = w * (0.72 + r() * 0.2), D = d * (0.72 + r() * 0.2), bal = r() < 0.6; this.note('mid', { w, d, W, D, n, f, H, c, ac, bal, glass: !!o.glass }); m.box(0, 0, 0, w, 3.4, d, tone(c, 0.82), T.SHOP, '#a9a596', 3, 3.4); m.box(0, 3.4, 0, W, H - 3.4, D, o.glass ? GLASSC[r() * GLASSC.length | 0] : c, o.glass ? T.GLASS : bal ? T.BALCONY : T.WINDOW, '#aca698', o.glass ? 1.9 : bal ? 3 : 2.3, f);
    if (r() < 0.6) { m.box(0, 3.4, D / 2, W * 0.16, H - 3, 0.5, ac); m.box(0, 3.4, -D / 2, W * 0.16, H - 3, 0.5, ac); } m.box(0, H, 0, W + 0.3, 0.8, D + 0.3, tone(c, 0.9), 0, '#a39d90'); m.box(W * 0.1, H + 0.8, 0, W * 0.4, 2.6, D * 0.42, tone(c, 0.94)); this.sh.box(m, 0, 0, W, D, H + 1); this.sh.box(m, 0, 0, w, d, 3.4);
    if (o.near) for (let k = 0; k < 7; k++) if (r() < this.F * 0.8) this.hang((r() - 0.5) * (W - 2.5), f * (2 + (r() * (n - 3) | 0)) + 0.4, D / 2 + 0.12, 1.4, 1.9);
  }
  /** Arranha-céu de vidro. */
  tower(w, d, H, r, o = {}) {
    const { m } = this, g = GLASSC[r() * GLASSC.length | 0], k = r(), W = w * 0.86, D = d * 0.86; this.note('tower', { w, d, W, D, H, k }); m.box(0, 0, 0, w, 4.4, d, '#b8b4aa', T.SHOP, '#9d9a90', 3.4, 4.4); this.sh.box(m, 0, 0, w, d, 4.4); this.sh.box(m, 0, 0, W, D, H);
    if (k < 0.34) { m.box(0, 4.4, 0, W, H - 4.4, D, g, T.GLASS, '#8f979a', 1.9, 2.9, 1.3); m.box(0, H, 0, W * 0.4, 2, D * 0.4, '#8f979a'); m.cyl(0, H + 2, 0, 0.22, 0.05, H * 0.16, '#d5d8d8', 4); } else if (k < 0.67) { const h1 = H * 0.62, h2 = H * 0.85; m.box(0, 4.4, 0, W, h1 - 4.4, D, g, T.GLASS, '#8f979a', 1.9, 2.9); m.box(0, h1, 0, W * 0.78, h2 - h1, D * 0.78, g, T.GLASS, '#8f979a', 1.9, 2.9); m.box(0, h2, 0, W * 0.5, H - h2, D * 0.5, g, T.GLASS, '#8f979a', 1.9, 2.9); } else { m.box(-W * 0.14, 4.4, 0, W * 0.7, H - 4.4, D, g, T.GLASS, '#8f979a', 1.9, 2.9); m.box(W * 0.34, 4.4, 0, W * 0.32, H * 0.84, D * 0.8, '#cfcabd', T.WINDOW, '#a39d90', 1.6, 2.9); }
    if (o.near && r() < this.F * 0.8) { const h = Math.min(16, H * 0.3); this.hang(-W * 0.14, H * 0.5, D / 2 + 0.15, 4.2, h); }
  }
  /** Capela (s pequeno) e matriz (duas torres). */
  church(s, big) {
    const { m } = this, w = 5 * s, d = 8 * s, h = 3.6 * s, c = '#efe9dc', b = big ? '#c9a24a' : '#4f7fa8'; this.note('church', { s, big, w, d, h, b }); m.box(0, 0, 0, w, h, d, c, T.WINDOW, c, 2.6 * s, h); m.box(0, 0, 0, w + 0.1, 0.5, d + 0.1, b); m.gable(0, h, 0, 0.01, 0.01, 0.01, c, c, 0); m.place(m.ox, m.oz, m.ry + Math.PI / 2, m.oy); m.gable(0, h, 0, d - 0.3, w, 1.9 * s, ROOF[0], c, 0.35); m.place(m.ox, m.oz, m.ry - Math.PI / 2, m.oy);
    const z = d / 2, T0 = big ? [-1, 1] : [0]; m.panel(0, 0, z + 0.06, w, h + 0.4, c); m.tri(-w / 2, h + 0.4, z + 0.06, w / 2, h + 0.4, z + 0.06, 0, h + 2.2 * s, z + 0.06, col(c)); m.panel(0, 0, z + 0.12, 1.2 * s, 2.2 * s, b); m.panel(0, 2.6 * s, z + 0.12, 0.8 * s, 0.8 * s, '#39505e'); this.sh.box(m, 0, 0, w, d, h + 1.2 * s);
    for (const q of T0) { const x = big ? q * w * 0.62 : 0, zz = big ? z - 0.7 * s : -0.2 + z - 0.9 * s, a = 1.7 * s, H = big ? 7.2 * s : 5.6 * s; m.box(x, big ? 0 : h, zz, a, big ? H : H - h + 0.6, a, c); m.panel(x, H - 1.3 * s, zz + a / 2 + 0.05, 0.7 * s, 1 * s, '#39505e'); m.box(x, H, zz, a + 0.25, 0.2, a + 0.25, b); m.hip(x, H + 0.2, zz, a, a, 1.6 * s, b, 0); m.box(x, H + 1.7 * s, zz, 0.12, 1.1, 0.12, '#5a4a35'); m.box(x, H + 1.7 * s + 0.6, zz, 0.6, 0.12, 0.12, '#5a4a35'); this.sh.box(m, x, zz, a, a, H + 1.5 * s); }
  }
  coreto(x, z) { const { m } = this; this.note('coreto', {}, x, z); m.cyl(x, 0, z, 2.5, 2.4, 0.8, '#d9cfb8', 8, '#c6b896'); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.box(x + Math.cos(a) * 2.1, 0.8, z + Math.sin(a) * 2.1, 0.14, 2.1, 0.14, '#efe9dc'); } m.cyl(x, 2.9, z, 2.9, 0.25, 1.4, '#a9583a', 8); m.cyl(x, 4.3, z, 0.3, 0.02, 0.6, '#e0b85a', 5); this.sh.round(m, x, z, 2.7, 3.2); }
  fountain(x, z, s = 1) { const { m } = this; this.note('fountain', { s }, x, z); m.cyl(x, 0, z, 3.4 * s, 3.4 * s, 0.6, '#cfc6b2', 12, '#7fb4c4'); m.cyl(x, 0.5, z, 0.5 * s, 0.4 * s, 1.3 * s, '#d9d0bc', 6); m.cyl(x, 1.7 * s, z, 0.5 * s, 1.4 * s, 0.35, '#d9d0bc', 8, '#9ccbd6'); m.cyl(x, 1.9 * s, z, 0.25, 0.05, 1.2 * s, '#dff0f2', 5); this.sh.round(m, x, z, 2 * s, 1.6); }
  ox(x, z, a, c) { const { m } = this, q = [m.ox, m.oz, m.ry]; m.at(x, z, a); this.note('ox', { c }); m.loose(); m.box(0, 0.65, 0, 0.75, 0.8, 1.7, c); m.box(0, 1.15, 1.05, 0.42, 0.5, 0.6, tone(c, 0.9)); m.box(0, 1.5, 1, 1, 0.1, 0.12, '#e9e0cc'); for (const i of [-0.25, 0.25]) for (const j of [-0.65, 0.65]) m.box(i, 0, j, 0.18, 0.7, 0.18, tone(c, 0.75)); m.hard(); this.sh.box(m, 0, 0, 0.8, 1.9, 1.3); m.place(...q); }
  fence(x0, z0, x1, z1) { const { m } = this, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4)); let p = null; for (let i = 0; i <= n; i++) { const t = i / n; m.at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); this.note('post', { to: p }); m.loose(); m.box(0, 0, 0, 0.2, 1.25, 0.2, '#7a6046'); const q = [m.ox, m.oz]; if (p) { m.place(0, 0); for (const y of [0.55, 1.05]) m.quad(p[0], y, p[1], q[0], y, q[1], q[0], y + 0.07, q[1], p[0], y + 0.07, p[1], col('#8f8a7c')); } m.hard(); p = q; } }
  /** Fio com barriga entre dois pontos do mundo. */
  wire(a, b, y) { const { m } = this, dx = b[0] - a[0], dz = b[1] - a[1]; m.place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); this.note('wire', { a, b, y }); m.loose(); m.ox = m.oz = 0; const c = col('#3a3d40'); for (let i = 0; i < 4; i++) { const t = i / 4, u = (i + 1) / 4, s = (q) => y - 4 * q * (1 - q) * 0.7; m.quad(a[0] + dx * t, s(t), a[1] + dz * t, a[0] + dx * u, s(u), a[1] + dz * u, a[0] + dx * u, s(u) + 0.075, a[1] + dz * u, a[0] + dx * t, s(t) + 0.075, a[1] + dz * t, c); } m.hard(); }
  pole(r) { const { m } = this; this.note('pole', {}); m.loose(); m.cyl(0, 0, 0, 0.16, 0.11, 6.6, '#a39b8c', 5); m.box(0, 5.9, 0, 1.7, 0.14, 0.14, '#7d6a55'); if (r() < 0.3) m.cyl(0.35, 4.7, 0, 0.3, 0.3, 0.8, '#8d9494', 6); m.box(0, 5.2, 0.9, 0.1, 0.1, 1.7, '#8d9494'); m.box(0, 5.05, 1.7, 0.22, 0.14, 0.5, '#e9e2c8', T.LAMP); m.hard(); this.sh.box(m, 0, 0, 0.22, 0.22, 6.4); return [m.ox, m.oz]; }
  /** Bandeirolas atravessando a rua, em coordenadas da malha. */
  bunting(x0, z0, x1, z1, y = 5) { const { m } = this; m.at(x0, z0); const a = [m.ox, m.oz]; m.at(x1, z1); const b = [m.ox, m.oz]; m.place(0, 0); const n = Math.max(6, Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8 | 0), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = y - 4 * t * (1 - t) * 0.8, X = a[0] + dx * i, Z = a[1] + dz * i; m.tri(X + dx * 0.5, q - 0.75, Z + dz * 0.5, X + dx * 0.95, q, Z + dz * 0.95, X, q, Z, col(i % 2 ? this.c1 : this.c2)); } }
  billboard(w, h, y, word, bg) { const { m } = this; this.note('billboard', { w, h, y }); for (const x of [-w * 0.3, w * 0.3]) m.box(x, 0, 0, 0.28, y, 0.28, '#6f7678'); m.box(0, y, 0, w + 0.3, h + 0.3, 0.12, '#4b5254'); this.sign2(0, y + 0.15, 0, w, h, word, bg); this.sh.box(m, 0, 0, w, 0.3, y + h, y); }
  crane(h) { const { m } = this; m.box(0, 0, 0, 0.7, h, 0.7, '#e0a63a'); m.box(2.6, h, 0, 11, 0.5, 0.5, '#e0a63a'); m.box(-2.2, h - 0.8, 0, 1.4, 1, 1, '#8d9494'); m.box(6, h - 4, 0, 0.08, 4, 0.08, '#3a3d40'); this.sh.box(m, 2.6, 0, 11, 0.6, h, h - 0.5); }
  site(w, d, h) { const { m } = this; for (const [x, z, a, b] of [[0, d / 2, w, 0.15], [0, -d / 2, w, 0.15], [w / 2, 0, 0.15, d], [-w / 2, 0, 0.15, d]]) m.box(x, 0, z, a, 2.1, b, this.c1, 0, this.c2); this.sign(0, 0.45, d / 2 + 0.12, Math.min(w * 0.7, 7), 1.3, business('site', this.short), this.c1); const n = Math.max(1, Math.round(h / 3)); for (let k = 0; k < n; k++) { m.box(0, 0.3 + k * 3 + 2.6, 0, w * 0.7, 0.3, d * 0.65, '#b9b2a4'); for (const i of [-1, 0, 1]) for (const j of [-1, 1]) m.box(i * w * 0.31, k * 3, j * d * 0.28, 0.4, 3, 0.4, '#a39c8e'); } this.sh.box(m, 0, 0, w * 0.7, d * 0.65, n * 3); const q = [m.ox, m.oz, m.ry, m.oy]; m.place(m.ox + w * 0.42 * m.c, m.oz - w * 0.42 * m.s, 0.5); this.crane(n * 3 + 7); m.place(...q); for (const x of [-2, 1.5]) this.person(x, d / 2 - 1.2); }
}
export { T, col, tone, blend };
