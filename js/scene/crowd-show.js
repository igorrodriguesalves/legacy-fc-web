// O espetáculo da arquibancada na proporção real, por cima da massa (crowd-far.js): mosaico de cartões num lado inteiro do estádio, bandeirão descendo de mão em mão,
// chuva de papel, balões, mar de luzes de celular, guarda-chuvas e capas, e o que está escrito nas faixas. Quem chama é crowd-real.js.
// A festa cresce com o porte do estádio e com o tamanho do jogo: na várzea são meia dúzia de bandeiras e dois rojões; no estádio de 100 mil, o paredão inteiro.
import { Sheet, DESIGNS } from './crowd-show-cards.js';
import { Cloth } from './crowd-show-cloth.js';
import { Air } from './crowd-show-air.js';
import { rng, lum } from './geo.js';
import { solid } from './props.js';
import { quality } from './quality.js';
import * as THREE from './three.js';

const PI = Math.PI, H = PI / 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Tamanho da festa por porte, 0 a 1. */
const GRAND = [0.05, 0.16, 0.32, 0.5, 0.7, 0.88, 1], PAPER = [0.93, 0.92, 0.88], FONT = '"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif';
const PHRASE = ['JUNTOS ATÉ O FIM', 'AQUI É NOSSA CASA', 'RAÇA E CORAÇÃO'], WORDS = { any: ['AQUI É RAIZ', 'RAÇA E CORAÇÃO', 'ATÉ O APITO FINAL', 'DOMINGO É SAGRADO', 'CANTA MAIS ALTO', 'DE PAI PARA FILHO', 'NUNCA SOZINHO'], title: ['FALTA POUCO', 'EU VI ESSE TIME NASCER', 'HOJE É PARA A HISTÓRIA'], promotion: ['O LUGAR É LÁ EM CIMA', 'HOJE É PARA SUBIR', 'EU ACREDITO'], relegation: ['DAQUI NINGUÉM CAI', 'A GENTE SEGURA JUNTO', 'EU ACREDITO'], derby: ['A CIDADE TEM DONO', 'CLÁSSICO NÃO SE EXPLICA'], cold: ['QUEREMOS RAÇA', 'CADÊ O MEU TIME?'], small: ['AQUI É RAIZ', 'DOMINGO É SAGRADO', 'DA VÁRZEA COM ORGULHO'] };

/** Letra cheia na folha de cartões, desenhada com fonte de verdade: só onde há fileira que chegue. Devolve false sem canvas. */
function type(S, str, cx, cy, w, h, col, out) {
  try {
    const cv = document.createElement('canvas'), k = 4, W = cv.width = Math.max(8, S.w), Hh = cv.height = S.h * k, g = cv.getContext('2d', { willReadFrequently: true }); let s = h * k * 1.28; const sx = 1 / (S.ax * k); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 ${s}px ${FONT}`; const m = g.measureText(str).width * sx; if (m > w) { s *= w / m; g.font = `900 ${s}px ${FONT}`; }
    const draw = (c, line) => { g.clearRect(0, 0, W, Hh); g.save(); g.translate(cx, Hh - cy * k + s * 0.36); g.scale(sx, 1); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; if (line) { g.lineWidth = line; g.strokeText(str, 0, 0); } g.fillText(str, 0, 0); g.restore(); const d = g.getImageData(0, 0, W, Hh).data; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { let a = 0; for (let j = 0; j < k; j++) a += d[((Hh - 1 - y * k - j) * W + x) * 4 + 3]; if (a > 127 * k) S.set(x, y, c); } }; if (out >= 0) draw(out, k * 2.6); draw(col, 0); return s > 6 * k;
  } catch { return false; }
}

export class Show {
  constructor(atm) {
    this.A = atm; this.group = new THREE.Group(); this.group.name = 'espetaculo'; this.big = new Cloth(); this.air = new Air(rng(31), quality.crowd); this.group.add(this.big.mesh, this.air.group); this.cards = 0; this.furl = 0; this.roll = 0; this.phones = 0; this.rain = 0; this.walls = []; this.area = null; this.flip = 0; this.mosT = [-9, -9]; this.lightTo = 0; this.k = quality.crowd; this.g = 0.3; this.big.U.uGather.value = 0;
  }
  off() { this.reset(); this.big.mesh.visible = false; this.air.clear(); }
  reset() { this.cards = this.furl = this.roll = this.flip = 0; this.mosT = [-9, -9]; this.pulse = 0; this.lightTo = 0; this.phones = 0; const U = this.A.far?.U; if (U) { U.uMosK.value.set(0, 0, 0, 0); U.uCovB.value.w = 0; U.uOpt.value.z = 0; } this.air.clear(); this.big.mesh.visible = false; }
  setQuality(k) { this.k = k; this.air.k = k; }

  /** Lado inteiro do estádio que olha para `ry`: setores, medida e a folha de cartões dele. */
  _wall(L, ry, tol, only, ring = false) {
    const S = L.filter((q) => !q.away && near(q.ry, ry) < tol && only(q)); if (!S.length) return null; const u = [Math.cos(ry), -Math.sin(ry)], a = (q) => q.x * u[0] + q.z * u[1], hw = (q) => q.w / 2 * Math.max(0.3, Math.cos(near(q.ry, ry))); let a0 = 1e9, a1 = -1e9; for (const q of S) { a0 = Math.min(a0, a(q) - hw(q)); a1 = Math.max(a1, a(q) + hw(q)); }
    const tiers = []; for (const q of [...S].sort((x, y) => x.y - y.y)) { const t = tiers.at(-1), r = t ? Math.round((q.y - t.y) / q.rise) : 0; if (!t || q.y > t.top + 0.9) tiers.push({ y: q.y, top: q.y + q.rows * q.rise, rows: q.rows, L: [q], R: [0] }); else { t.rows = Math.max(t.rows, r + q.rows); t.top = Math.max(t.top, q.y + q.rows * q.rise); t.L.push(q); t.R.push(r); } } /* a boca de acesso corta o anel em blocos: a fileira sai da altura */ if (ring && tiers.length > 1) { tiers.length = 1; const keep = new Set(tiers[0].L); S.splice(0, S.length, ...S.filter((q) => keep.has(q))); } let rows = 0; const at = new Map(); for (const t of tiers) { t.L.forEach((q, k) => at.set(q.i, rows + t.R[k])); rows += t.rows; } const seat = S[0].seat, cols = Math.min(330, Math.round((a1 - a0) / seat));
    return { S, ry, u, a0, a1, a, hw, at, rows, cols, ax: (a1 - a0) / cols / 0.72, tiers: tiers.length };
  }
  /** Prepara a festa deste jogo: paredões do mosaico, lugar do bandeirão, tamanho de tudo. */
  plan({ lv, L, org, f, empty, hype, hs }) {
    const A = this.A, at = A.A, far = A.far; this.lv = lv; this.g = clamp(GRAND[lv] + 0.15 * hype) * (empty ? 0 : 1); this.f = f; this.hype = hype; this.walls = []; this.area = null; const col = A.home, c1 = solid(col.primary), c2 = solid(col.secondary); this.pal = [c1, c2, [0.9, 0.88, 0.8], [0.012, 0.018, 0.024]]; this.ink = { ink: lum(c1) > 0.34 ? 3 : 2, ink2: lum(c2) > 0.34 ? 3 : 2 }; far.mapMosaic(() => null);
    this.can = !empty && !at?.protest && lv > 1 && (at ? at.mosaic || (hype > 0.5 && lv > 3) : lv > 3); if (this.can) {
      const o = org[0], W = []; if (o) W.push(this._wall(L, o.ry, 0.62, (q) => Math.sign(q.x || 1) === Math.sign(o.x || 1) && Math.abs(o.x) > Math.abs(o.z) ? true : near(o.ry, q.ry) < 0.2, lv < 5)); if (!o || near(o.ry, 0) > 0.6) if (lv > 2) W.push(this._wall(L, 0, 0.35, (q) => q.z < 0, true));
      this.walls = W.filter((w) => w && w.rows > 4 && w.cols > 16); let x = 0; const hh = Math.max(1, ...this.walls.map((w) => w.rows)); for (const w of this.walls) { w.x = x; x += w.cols; } const sw = x, S2 = this.walls; if (S2.length) {
        const sheets = S2.map((w, i) => [this._draw(w, i, 0, hs), this._draw(w, i, 1, hs)]); far.sheet(sw, hh); for (const layer of [0, 1]) far.paint(layer, (i, j) => { const k = S2.findIndex((w) => i >= w.x && i < w.x + w.cols), w = S2[k]; return j < w.rows ? this.pal[sheets[k][layer].d[j * w.cols + i - w.x]] : this.pal[0]; });
        this.sheets = sheets; const rect = new Map(); S2.forEach((w) => { for (const q of w.S) rect.set(q.i, [(w.x + (w.a(q) - w.hw(q) - w.a0) / (w.a1 - w.a0) * w.cols) / sw, w.at.get(q.i) / hh, w.hw(q) * 2 / (w.a1 - w.a0) * w.cols / sw, q.rows / hh]); }); this.rect = rect; far.mapMosaic((s) => rect.get(s.q.i) || null); this.sw = sw; this.hh = hh;
      }
    }
    this._place(L, org, lv);
  }
  _draw(w, i, back, hs) {
    const S = new Sheet(w.cols, w.rows, w.ax), o = { short: hs || 'FC', word: PHRASE[(this.lv + i) % 3], ...this.ink }, big = w.rows >= 14; if (back) return i ? DESIGNS.cores(S, o) : big ? DESIGNS.escudo(S, o) && this._mono(S, o) : DESIGNS.barras(S, o); if (!big) return DESIGNS.sigla(S, o);
    if (i === 0) { // o paredão da organizada: raios nas cores, escudo no meio e a sigla enorme
      S.stripes(Math.max(10, Math.round(S.h * 0.6)), 0, 1, 2); const h = Math.round(S.h * 0.62), y0 = Math.round((S.h - h) / 2); S.rect(0, y0, S.w, y0 + h, 0).rect(0, y0 - 2, S.w, y0, 2).rect(0, y0 + h, S.w, y0 + h + 2, 2); if (!type(S, o.short, S.w / 2, S.h / 2, S.w * 0.8, h * 0.74, o.ink, o.ink === 3 ? 2 : 3)) S.text(o.short, S.w / 2, S.h / 2, S.fit(o.short, S.w * 0.8, h * 0.8), o.ink, -1); return S;
    }
    const e = Math.max(1, Math.round(S.h / 7)); S.fill(1).rect(0, 0, S.w, e, 0).rect(0, S.h - e, S.w, S.h, 0).rect(0, e, S.w, e + 1, 2).rect(0, S.h - e - 1, S.w, S.h - e, 2); if (!type(S, o.word, S.w / 2, S.h / 2, S.w * 0.9, (S.h - e * 2) * 0.72, o.ink2, -1)) S.text(o.word, S.w / 2, S.h / 2, S.fit(o.word, S.w * 0.92, S.h - e * 2 - 2), o.ink2, -1); return S;
  }
  /** Sigla dentro do escudo, com letra de verdade. */
  _mono(S, o) { const r = Math.min(S.h * 0.36, S.w * S.ax * 0.3); S.shield(S.w / 2, S.h * 0.5, r, 0, 2, 1); type(S, o.short, S.w / 2, S.h * 0.5 + r * 0.42, r * 1.5 / S.ax, r * 0.5, o.ink, o.ink === 3 ? 2 : 3); return S; }
  /** Cor do cartão (1 a 3) de um lugar da frente, para a massa articulada segurar o mesmo desenho. */
  cardAt(q, i, k) { const r = this.can && this.rect?.get(q.i), S = this.sheets; if (!r || !S) return 0; const n = Math.floor(q.w / q.seat), x = (r[0] + (i + 0.5) / n * r[2]) * this.sw, w = this.walls.findIndex((v) => x >= v.x && x < v.x + v.cols); if (w < 0) return 0; const v = this.walls[w], c = S[w][0].d[(v.at.get(q.i) + k) * v.cols + Math.floor(x - v.x)]; return c === 0 ? 1 : c === 1 ? 2 : 3; }

  /** Onde o bandeirão desce: meio do lado do fundo no estádio grande, setor da organizada nos menores. */
  _place(L, org, lv) {
    if (!this.g || lv < 1) return; const N = L.filter((q) => !q.away && !q.org && near(q.ry, 0) < 0.1 && q.z < 0).sort((a, b) => a.y - b.y || Math.abs(a.x) - Math.abs(b.x)), base = lv > 2 && N[0] ? N[0] : org[0] || N[0]; if (!base) return; let all = base.rows; for (let g = 0; g < 8; g++) for (const q of L) if (near(q.ry, base.ry) < 0.03 && Math.abs(q.rise - base.rise) < 0.01 && Math.abs((q.x - base.x) * Math.cos(base.ry) - (q.z - base.z) * Math.sin(base.ry)) < 30) { const k = Math.round((q.y - base.y) / base.rise), d = -((q.x - base.x) * Math.sin(base.ry) + (q.z - base.z) * Math.cos(base.ry)); if (k > 0 && k <= all + 1 && Math.abs(d - k * base.step) < 0.5) all = Math.max(all, k + q.rows); } if (all < 5) return; const S = L.filter((q) => near(q.ry, base.ry) < 0.03 && Math.abs(q.y - base.y) < 0.05 && Math.abs((q.x - base.x) * Math.sin(base.ry) + (q.z - base.z) * Math.cos(base.ry)) < 0.2 && !q.away), u = [Math.cos(base.ry), -Math.sin(base.ry)], n = [Math.sin(base.ry), Math.cos(base.ry)], a = (q) => (q.x - base.x) * u[0] + (q.z - base.z) * u[1];
    let a0 = -base.w / 2, a1 = base.w / 2; for (let g = 0; g < 9; g++) for (const q of S) { const x = a(q); if (x - q.w / 2 < a1 + 3 && x + q.w / 2 > a1) a1 = x + q.w / 2; if (x + q.w / 2 > a0 - 3 && x - q.w / 2 < a0) a0 = x - q.w / 2; } const want = [0, 9, 14, 22, 34, 48, 66][lv], mid = clamp((a0 + a1) / 2, -want / 3, want / 3), w = Math.min(want, 2 * Math.min(a1 - mid, mid - a0) - 0.6), r0 = Math.min(3, all - 4), r1 = Math.min(all - 1, r0 + Math.round([0, 4, 7, 11, 16, 20, 26][lv])); if (w < 5) return;
    const { x: ox, z: oz } = this.A.o, l = (r1 - r0) * Math.hypot(base.step, base.rise), cx = ox + base.x + u[0] * mid, cz = oz + base.z + u[1] * mid, d1 = r1 * base.step, c = Math.hypot(base.step, base.rise); this.area = { cx, cz, u, w, d0: r0 * base.step - 0.4, d1: d1 + 0.4 }; this.big.place([cx - n[0] * d1, base.y + r1 * base.rise + 2.25, cz - n[1] * d1], u, [n[0] * base.step / c, -base.rise / c, n[1] * base.step / c], w, l); this.big.paint(this.A.home, this.A.names?.[0], lv > 2 ? ['NOSSA', 'CASA'] : null, lv % 3); this.A.far.U.uCovA.value.set(cx, cz, u[0], u[1]);
  }
  /** O que está escrito nas faixas: a fase, o clássico, o que está em jogo. */
  words() {
    const A = this.A, st = A.opts?.stakes || {}, sup = A.opts?.playerIsHome !== false ? A.opts?.supporters : null, hs = A.names?.[0], r = rng(77 + (A.opts?.round || 0) * 13 + A.porte), pick = (L, n) => { const q = [...L]; for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = q[i]; q[i] = q[j]; q[j] = t; } return q.slice(0, n); }, W = []; if (hs) W.push(`${hs} DO POVO`); if (st.decisive && WORDS[st.decisive]) W.push(...pick(WORDS[st.decisive], 2)); if (st.derby) W.push(...pick(WORDS.derby, 1)); if (sup && (sup.relation < 38 || sup.heat > 70)) W.push(...pick(WORDS.cold, 1)); W.push(...pick(A.porte < 2 ? WORDS.small : WORDS.any, 6)); return W.slice(0, 7);
  }

  // ---- Momentos
  salute() { if (this.g > 0.3) this.paper(0, 1.5, 0.4); }
  /** O time pisa no gramado. */
  entrance() {
    const A = this.A, t = A.t, g = this.g; if (!g) return; const cards = this.can && this.walls.length; A._volley(0, 0.35, 12, null); A._flares(0, cards ? 5 : 0.2, 9); A._flares(1, 1, 6); A._paper(0, cards ? 6 : 0.5, 1); A._paper(1, 1.2, 0.5); if (cards) this.mosaic(8.5); else this.cloth(0.6, 8);
    if (!A._mute(0) && g > 0.4 && this.hype > 0.4) this.air.balloons(t + 1.5, 4, A.O.length ? A.O.concat(A.N) : A.N, Math.round(60 + 150 * g), [...A.cols[0], PAPER]); if (this.night > 0.5) this.lights(7);
  }
  goal(i, gx) { void gx; if (!i) this.cloth(3.4, 6); this.pulse = 1; }
  /** Chuva de papel sobre um lado: cada caixa de 8 × 5 m solta um punhado grande. */
  paper(i, t0, k) {
    const A = this.A, L = i ? A.V : A.N.concat(A.O), g = this.g * this.k; if (!L.length || g < 0.12) return; const r = A.rand, m = Math.round((i ? 5 : 16) * (0.4 + g)), cols = [...A.cols[i], PAPER, PAPER, PAPER]; for (let j = 0; j < m; j++) { const p = L[Math.floor(r() * L.length)], a = Math.sin(p.ry), b = Math.cos(p.ry); this.air.rain(A.t + t0 + r() * 0.8, 3.2, { x0: p.x - 5, x1: p.x + 5, y0: p.y + 2.4, y1: p.y + 6, z0: p.z - 3, z1: p.z + 3 }, Math.round(170 * k * g), cols, [a * 3.4, b * 3.4], 2.4); }
  }
  cloth(t0, dur) { const A = this.A; if (!this.area || A._mute(0)) return; if (A.mosaicT > A.t) return; A.bigFrom = A.t + t0; A.bigTo = A.t + t0 + dur; }
  mosaic(dur) { const A = this.A; if (!this.can || !this.walls.length) return; A.mosaicT = A.t + dur; A.bigFrom = A.bigTo = A.t; this.mosT = [A.t, A.t + dur]; this.flip = 0; A.far.U.uMosK.value.y = 0; }
  /** Mar de celulares por `dur` segundos. */
  lights(dur) { this.lightTo = Math.max(this.lightTo, this.A.t + dur); }

  update(dt, t, beat) {
    const A = this.A, U = A.far.U, on = A.mosaicT > t, calm = A.reduced ? 0.5 : 1, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), ramp = (v, to, s) => (v < to ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s));
    // Cartões: sobem em onda, no meio do tempo viram para o segundo desenho, e descem.
    this.cards = ramp(this.cards, on ? 1 : 0, on ? 1.7 : 1.3); const len = this.mosT[1] - this.mosT[0], turn = on && len > 5 && t > this.mosT[0] + len * 0.52 && !A.reduced; if (this.cards > 0.99 || !on) this.flip = this.cards <= 0 ? 0 : turn ? Math.min(1, this.flip + dt / 1.5) : this.flip; U.uMosK.value.set(this.cards, this.flip, 0, this.cards > 0 ? 1 : 0); this.furl = this.cards;
    // Bandeirão: desce em 2 s, fica, e recolhe para cima.
    const open = t > A.bigFrom && t < A.bigTo && this.area; this.roll = clamp(this.roll + (open ? dt / 2 : -dt / 1.6)); const q = this.roll * this.roll * (3 - 2 * this.roll), C = this.big, a = this.area; C.mesh.visible = q > 0.01 && !!a; if (C.mesh.visible) { C.U.uRoll.value = q; C.U.uT.value = t * calm; C.U.uBeat.value = beat; C.U.uPulse.value = ease(C.U.uPulse.value, A.side[0].name === 'goal' || A.side[0].name === 'party' ? 1 : 0.35, 3) * calm; U.uCovB.value.set(a.w / 2, a.d1 - q * (a.d1 - a.d0), a.d1, 1); } else U.uCovB.value.w = 0;
    // Luzes de celular: à noite, na entrada, na espera do pênalti e quando a vitória está na mão.
    const night = this.night = A.sky?.night?.value ?? 0, S = A.side[0], m = A.life.min || 0, win = A.life.sc && A.life.sc[0] > A.life.sc[1] && m > 82; if (night > 0.5 && this.lv > 1 && (S.name === 'hope' || S.name === 'hush' || (win && S.name === 'base'))) this.lights(0.4); const to = night > 0.5 && !A.A?.closedDoors && this.lightTo > t ? 0.3 + 0.35 * this.g : night > 0.5 && this.lv > 1 ? 0.012 : 0; this.phones = ease(this.phones, to, 0.9); U.uOpt.value.z = this.phones < 0.004 ? 0 : this.phones;
    this.rain = ease(this.rain, A.opts?.weather === 'rain' ? 0.9 : 0, 0.5); U.uOpt.value.x = this.rain < 0.02 ? 0 : this.rain; const light = 1 - 0.35 * night; this.air.setLight(light); this.air.update(t);
  }
  dispose() { this.big.dispose(); this.air.dispose(); this.group.removeFromParent(); }
}
void H;
