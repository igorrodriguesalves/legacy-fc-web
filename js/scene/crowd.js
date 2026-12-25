// Atmosfera da partida: torcida, bateria, bandeiras, bandeirão, faixas, sinalizadores, papel, foguetório e o entorno de várzea.
// API em docs/CONTRATO.md, 9.4 e 9.7. Tudo sai de sementes e do relógio próprio (update), sem Math.random.
import * as THREE from './three.js';
import { rng, lum, mix } from './geo.js';
import { solid } from './props.js';
import { FIELD } from './layout.js';
import { SKINS } from './people.js';
import { Mass } from './crowd-mass.js';
import { Flags, BigFlag, Banners } from './crowd-cloth.js';
import { Raiz } from './crowd-raiz.js';
import { Fx } from './fx.js';

const BPS = 140 / 60;          // batidas por segundo: o mesmo andamento da batucada em js/audio/drums.js
const MAX = 5000, ACT = 22, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SAY = ['AQUI É RAIZ', 'RAÇA E CORAÇÃO', 'ATÉ O APITO FINAL', 'DOMINGO É SAGRADO', 'CANTA MAIS ALTO'];
// Humor de um lado: [canta, pula, tenso, murcho, palmas, vaia, bandeiras, duração, próximo]. Pula > 1 é explosão: cada um no seu tempo.
const MOOD = {
  goal: [0.3, 1.75, 0, 0, 0, 0, 1, 5, 'party'], party: [1.2, 0.95, 0, 0, 0, 0, 0.85, 4.6, null], entrance: [1.15, 0.75, 0, 0, 0, 0, 1, 9, null], win: [0.6, 1.3, 0, 0, 0, 0, 1, 7, 'party'],
  lost: [0.04, 0, 0.42, 1, 0, 0, 0.04, 9, null], hands: [0.05, 0, 1.05, 0.15, 0, 0, 0.12, 1.9, 'support'], support: [0.7, 0.12, 0, 0, 0.75, 0, 0.4, 2, null], relief: [0.5, 0.25, 0, 0, 0.95, 0, 0.5, 2.4, null],
  boo: [0.1, 0.05, 0.12, 0, 0, 0.95, 0.15, 2.6, null], applause: [0.05, 0, 0, 0, 1.1, 0, 0.4, 8, null], rest: [0.03, 0, 0, 0, 0.05, 0, 0.06, 1e9, null], attack: null, worry: null, base: null,
};
const RANK = { goal: 5, win: 5, lost: 5, party: 3, entrance: 3, applause: 3, hands: 2, relief: 2, support: 2, boo: 2, attack: 1, worry: 1, rest: 0, base: 0 };
// Por nível: bandeirão [x0, x1, fileiras], bandeiras, gente a mais na beira do campo.
const BIG = [[-15.6, -10.6, 0], [-11.4, -4.6, 5], [-13.6, -5.4, 7], [-14, -4.6, 8], [-14.2, -4.4, 9], [-14.2, -4.4, 6]], FLAGS = [9, 16, 22, 34, 46, 58], EXTRA = [170, 110, 90, 70, 90, 110];

export class Atmosphere {
  constructor({ time = null, emit = null, reducedMotion = false } = {}) {
    void time; this.reduced = !!reducedMotion; this.group = new THREE.Group(); this.group.name = 'atmosfera'; this.ready = false; this.dead = false; this.t = 0; this.beat = 0; this.intensity = 0.35; this.quality = 'high'; this.level = 0;
    const out = (cue) => { if (!emit) return; try { emit(cue); } catch (e) { console.error(e); } };
    this.mass = new Mass(MAX); this.flags = new Flags(80); this.big = new BigFlag(); this.banners = new Banners(); this.raiz = new Raiz(); this.fx = new Fx({ emit: out, rand: rng(77), reducedMotion: this.reduced });
    this.group.add(this.mass.mesh, this.flags.mesh, this.big.mesh, this.banners.mesh, this.raiz.group, this.fx.group);
    this.side = [0, 1].map(() => ({ name: 'base', left: 0, d: 0, cur: new Float32Array(7), to: new Float32Array(7), wave: 99, ox: 0, oz: 0 }));
    this.sit = 0; this.sitTo = 0; this.mosaic = 0; this.mosaicT = 0; this.roll = 0; this.bigFrom = 0; this.bigTo = 0; this.smokeT = 0; this.o = { x: 0, z: 0 }; this.spot = [null, null]; this.foc = [0, 1].map(() => ({ center: new THREE.Vector3(), facing: 0, width: 10, height: 5 })); this.cast = []; this.actors = null; this.time = { value: 0 };
    // Gente articulada na frente do setor. Sem actors.js, a massa segura a cena sozinha.
    this.loading = import('./actors.js').then((m) => { if (!this.dead) { this.Actors = m.Actors; if (this.ready) this._cast(); } }).catch((e) => { console.info('Torcida sem atores de primeiro plano:', e?.message || e); });
    if (this.reduced) this.mass.U.uCalm.value = 0.45;
  }

  /** Monta tudo nas vagas do estádio. opts: { level, playerIsHome, homeShort?, awayShort? }. */
  fill(spots, origin, home, away, fraction = 0.5, opts = {}) {
    if (this.dead || !Array.isArray(spots) || !home || !away) return 0;
    const lv = this.level = clamp(opts.level ?? this._guess(spots), 0, 5) | 0, ox = origin?.x || 0, oz = origin?.z || 0, f = clamp(+fraction || 0, 0.05, 1), r = rng(1234 + lv * 17), P = [], hint = this.hint = spots.hint || {}; // o que este desenho de estádio tem de diferente (js/scene/stadium.js)
    this.o.x = ox; this.o.z = oz; this.home = home; this.away = away; this.opts = opts; this.rand = this.fx.rand = rng(4321 + lv);
    const hs = opts.homeShort || home.short || '', as = opts.awayShort || away.short || '';
    this.cols = [home, away].map((c) => [solid(c.primary), solid(c.secondary)]);
    // Onde ferve: mandante no meio do lado do fundo, de frente para a câmera; visitante no canto dele.
    const front = lv === 0 ? -12.15 : lv === 1 ? -12.05 : -12.3, S = this.spot;
    S[0] = { x: 0, z: front, ry: 0 }; S[1] = lv === 0 ? { x: 12.6, z: front, ry: 0 } : lv === 1 ? { x: 11, z: 14.35, ry: Math.PI } : lv === 2 ? { x: 12.6, z: front, ry: 0 } : { x: 18.25, z: lv === 3 ? 0 : -4.5, ry: -Math.PI / 2 };
    [0, 1].forEach((i) => { if (hint.spot?.[i]) S[i] = hint.spot[i]; });
    const heat = (p) => { const s = S[p.away ? 1 : 0], dx = p.x - ox - s.x, dz = (p.z - oz - s.z) * 0.8; return Math.exp(-(dx * dx + dz * dz) / (p.away ? 60 : 85)); };
    const bg = hint.big ? [hint.big.x0, hint.big.x1, 0] : BIG[lv], rows = [...new Set(spots.filter((s) => Math.abs(s.ry) < 0.01 && s.z < 0).map((s) => +s.z.toFixed(2)))].sort((a, b) => b - a), yAt = (z) => spots.find((s) => Math.abs(s.z - z) < 0.02 && Math.abs(s.ry) < 0.01)?.y || 0;
    let zF = -12.5, yF = 0, zB = -14.9, yB = 0.15; if (lv > 0 && rows.length) { zF = rows[0]; yF = yAt(zF); zB = rows[Math.min(rows.length, bg[2]) - 1]; yB = yAt(zB); } if (hint.big) ({ zF, yF, zB, yB } = hint.big);
    for (const s of spots) {
      const k = r(), p = { x: ox + s.x, y: s.y, z: oz + s.z, ry: s.ry, away: !!s.away, stand: lv === 0 || s.y === 0, card: 0 }; if (k > clamp(f * (0.88 + 0.35 * heat(p)), 0, 1)) continue;
      if (lv >= 4 && s.z < -13 && Math.abs(s.x) < 14.6 && !(s.x < bg[1] + 0.2 && s.z >= zB - 0.1)) p.card = Math.floor((((s.x + s.y * 1.6 + 60) / 2.6) % 3)) + 1; // mosaico em faixas diagonais
      P.push(p);
    }
    this._edge(P, lv, f, r);
    this.mass.fill(P, home, away, heat, 99 + lv);
    // Bandeiras: a maioria perto da festa, nenhuma na frente da câmera nem debaixo do bandeirão.
    const want = Math.round(FLAGS[lv] * (0.45 + 0.55 * f)), nA = Math.max(2, Math.round(want * 0.16)), F = [], under = (p) => { const x = p.x - ox, z = p.z - oz; return z < zF + 0.4 && z > zB - 0.4 && x > bg[0] - 0.6 && x < bg[1] + 0.6; };
    for (const aw of [false, true]) { const L = P.filter((p) => p.away === aw && (p.z - oz < 11 || (lv === 1 && aw)) && !under(p)); let n = aw ? nA : want - nA; for (let g = 0; g < 2400 && n > 0 && L.length; g++) { const p = L[Math.floor(r() * L.length)]; if (r() > 0.13 + heat(p) || F.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.05)) continue; F.push({ x: p.x, y: p.y, z: p.z, ry: p.ry, away: aw, size: 1.45 + r() * (lv > 2 ? 1.1 : 0.8) }); n--; } }
    for (let i = F.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = F[i]; F[i] = F[j]; F[j] = t; } this.flags.fill(F, home, away, r);
    // Bandeirão.
    const B = this.big.U, w = bg[1] - bg[0]; B.uTop.value.set(ox + (bg[0] + bg[1]) / 2, yB + 2.4, oz + zB - 0.25); B.uSlope.value.set(0, yF + 2.2 - yB - 2.4, zF + 0.55 - zB + 0.25); B.uW.value = w; this.big.paint(home, hs, w > 6 ? (lv < 3 ? ['RAÇA', 'RAIZ'] : ['NOSSA', 'CASA']) : null, w / B.uSlope.value.length(), lv); this.mass.U.uCover.value.set(ox + bg[0], ox + bg[1], oz + zF, oz + zB);
    this._banners(lv, ox, oz, hs, as);
    this.raiz.fill(lv, home, away, [hs, as], 300 + lv, hint.raiz); this.raiz.group.position.set(ox, 0, oz);
    this.launch = lv < 2; this.zBack = lv < 2 ? -17.5 - lv : Math.min(...spots.map((s) => s.z)) - 2.2; this.top = lv < 2 ? 1 + lv * 2 : Math.max(...spots.map((s) => s.y)) + 3; this.N = P.filter((p) => p.z - oz < -12 && !p.away); this.V = P.filter((p) => p.away);
    [0, 1].forEach((i) => { const s = S[i], q = this.foc[i], up = lv === 0 ? 1.3 : i === 1 && lv === 1 ? 1.3 : 2.1, back = lv === 0 ? 0.6 : 1.2; q.center.set(ox + s.x - Math.sin(s.ry) * back, up, oz + s.z - Math.cos(s.ry) * back); q.facing = s.ry; q.width = i ? (lv < 3 ? 6 : 9) : lv ? 13 : 10; q.height = lv === 0 ? 3.2 : 5; });
    this._reset(); this.ready = true; this.setQuality(this.quality); this._cast(); return this.mass.full;
  }
  _guess(spots) { const n = spots.length; return n < 80 ? 0 : n < 250 ? 1 : n < 500 ? 2 : n < 1200 ? 3 : n < 2000 ? 4 : 5; }
  /** Gente em pé colada na beira do campo ou no alambrado; nos estádios grandes, a geral. */
  _edge(P, lv, f, r) {
    const { x: ox, z: oz } = this.o, S = this.spot, n = Math.round(EXTRA[lv] * (0.25 + 0.75 * f)), clash = (x, z) => { for (const q of P) if (q.y < 0.1 && Math.abs(q.x - ox - x) < 0.5 && Math.abs(q.z - oz - z) < 0.42) return true; return false; };
    for (let i = 0, g = 0; i < n && g < n * 8; g++) {
      const u = r(), k = r(), v = r(); let x, z, ry, side; if (this.hint.edge) { [x, z, ry, side] = this.hint.edge(u, k, v); if (this.hint.edgeGap?.(x, z)) continue; }
      else if (lv === 0) { if (u < 0.56) { x = -17 + k * 34; z = -12.25 - v * v * 2.5; ry = 0; if (z < -13 && (Math.abs(x + 6) < 2.5 || Math.abs(x - 5) < 2.1)) continue; } else if (u < 0.86) { const s = u < 0.71 ? -1 : 1; x = s * (18.2 + v * v * 2.2); z = -10 + k * 21; ry = -s * Math.PI / 2; } else { x = -12 + k * 29; z = 12.6 + v * 1.2; ry = Math.PI; } } // beira do campo
      else if (lv === 1) { if (u < 0.6) { const s = u < 0.3 ? -1 : 1; x = s * (19.4 + v * v * 1.6); z = -10.5 + k * 23; ry = -s * Math.PI / 2; } else if (u < 0.78) { x = -18 + k * 35; z = 14.3 + v * v * 1.2; ry = Math.PI; if (x > 2 && x < 6) continue; } else { x = (k < 0.5 ? -1 : 1) * (4.8 + k * 7.5); z = -12.1 - v * 0.4; ry = 0; } }
      else if (lv === 2) { if (u < 0.7) { const s = u < 0.35 ? -1 : 1; x = s * (19.85 + v * v * 1.5); z = -11.5 + k * 24.5; ry = -s * Math.PI / 2; } else { x = -14 + k * 28; z = -12.5 - v * 0.35; ry = 0; } }
      else { if (u < 0.75) { x = -13.8 + k * 27.6; z = -12.45 - v * 0.45; ry = 0; } else { const s = u < 0.87 ? -1 : 1; x = s * 18.3; z = -9 + k * 18; ry = -s * Math.PI / 2; } }
      const away = side !== undefined ? side : lv === 1 ? z > 14 && x > 7.5 : ry < -1 ? lv > 2 && z < 2 || lv === 0 && z < 0 : ry === 0 && x > 10 && (lv === 0 || lv === 2); let bad = clash(x, z);
      for (const j of [0, 1]) { const s = S[j], c = Math.cos(s.ry), q = Math.sin(s.ry), a = Math.abs((x - s.x) * c - (z - s.z) * q), d = Math.abs((x - s.x) * q + (z - s.z) * c); if (a < (j ? 3.2 : 5.4) && d < (lv ? 1 : 0.95)) bad = true; } if (bad) continue; // lugar dos atores
      P.push({ x: ox + x, y: 0, z: oz + z, ry, away, stand: true, card: 0 }); i++;
    }
  }
  _banners(lv, ox, oz, hs, as) {
    const L = [], H = Math.PI / 2, add = (x, y, z, ry, w, h, text, away = false) => L.push({ x: ox + x, y, z: oz + z, ry, w, h, text, away }), A = hs ? `${hs} DO POVO` : SAY[4], V = as ? `${as} PRESENTE` : 'VIEMOS DE LONGE';
    if (this.hint.bn) { [A, SAY[1], SAY[3], SAY[0], lv === 2 ? SAY[2] : hs ? `${hs} RAIZ` : SAY[4], lv === 2 ? SAY[4] : V, lv < 5 ? V : `${hs} ATÉ O FIM`, SAY[2]].forEach((t, i) => { const q = this.hint.bn[i]; if (q) add(q[0], q[1], q[2], q[3], q[4] || 6.4, q[5] || 0.9, t, t === V); }); }
    else if (lv === 0) { add(-9.6, 0.92, -11.75, 0, 5.4, 0.72, A); add(7.9, 0.92, -11.75, 0, 4.6, 0.72, SAY[0]); add(-18, 0.92, 4.5, H, 5, 0.72, SAY[3]); add(18, 0.92, 5, -H, 4.6, 0.72, SAY[1]); }
    else if (lv === 1) { add(-8.7, 0.98, -11.65, 0, 6, 0.82, A); add(8.7, 0.98, -11.65, 0, 6, 0.82, SAY[0]); add(-18.86, 1.25, -5, H, 6, 0.85, SAY[3]); add(-18.86, 1.25, 4.5, H, 6, 0.85, SAY[1]); add(18.86, 1.25, -3, -H, 6, 0.85, SAY[2]); add(18.86, 1.25, 6, -H, 5, 0.85, hs ? `${hs} RAIZ` : SAY[4]); }
    else {
      add(-10.2, 1.06, -13.22, 0, 7, 0.94, A); add(9.4, 1.06, -13.22, 0, lv === 2 ? 4.6 : 7, 0.94, SAY[1]); const x = lv === 2 ? 19.26 : 18.62, y = lv === 2 ? 1.6 : 1.06, h = lv === 2 ? 0.95 : 0.94;
      add(-x, y, -5.5, H, 6.6, h, SAY[3]); add(-x, y, 4.5, H, 6.6, h, SAY[0]); add(x, y, 5.6, -H, 6, h, SAY[2]); add(x, y, lv === 3 ? -5.8 : -6.3, -H, 5.4, h, lv === 2 ? SAY[4] : V, lv > 2);
      if (lv === 5) { add(-2.2, 6.25, -17.66, 0, 6.4, 1.05, hs ? `${hs} ATÉ O FIM` : SAY[4]); add(6.6, 6.25, -17.66, 0, 8, 1.05, SAY[2]); }
    }
    this.banners.fill(L, this.home, this.away);
  }

  /** Ritmistas, porta-bandeiras e a primeira fila. Papéis: d surdo/tamborim, f bandeira, p torcedor, l encostado no alambrado. */
  _cast() {
    if (!this.Actors || !this.ready) return; const lv = this.level, r = rng(555 + lv), S = this.spot, L = this.cast = []; const put = (sd, role, a, d, prop) => { const s = S[sd], c = Math.cos(s.ry), q = Math.sin(s.ry); L.push({ sd, role, prop, x: this.o.x + s.x + a * c - d * q, z: this.o.z + s.z - a * q - d * c, ry: s.ry, k: r() }); };
    [[-2.7, 'surdo'], [-1.8, 'tamborim'], [-0.9, 'surdo'], [0, 'tamborim'], [0.9, 'surdo'], [1.8, 'tamborim'], [2.7, 'tamborim']].forEach(([a, p]) => put(0, 'd', a, 0, p)); put(0, 'f', -3.9, 0.1, 'flag'); put(0, 'f', 3.9, 0.1, 'flag'); put(0, 'p', -4.9, 0); put(0, 'p', 4.9, 0); put(0, 'p', -2.2, 0.68); put(0, 'p', 0.45, 0.68); put(0, 'p', 2.3, 0.68);
    put(1, 'f', -1.9, 0.1, 'flag'); put(1, 'd', -0.8, 0, 'surdo'); put(1, 'p', 0.2, 0); put(1, 'p', 1.1, 0.1); if (this.opts.playerIsHome === false) { put(1, 'd', -0.3, 0.68, 'tamborim'); put(1, 'f', 2.3, 0.1, 'flag'); }
    if (lv === 1 || lv === 2) for (const z of [-7.5, -1.2]) L.push({ sd: 0, role: 'l', x: this.o.x - (lv === 1 ? 19.45 : 19.85), z: this.o.z + z, ry: Math.PI / 2, k: r() });
    try {
      if (!this.actors) { this.actors = new this.Actors({ count: ACT, height: 1.9, time: this.time, reducedMotion: this.reduced }); this.group.add(this.actors.group); }
      const A = this.actors, hair = ['#17110d', '#2b1a10', '#4a2c16', '#0f0d0c', '#8b8580'], legs = ['#33445a', '#4a4640', '#262b30', '#8a8172'];
      for (let i = 0; i < ACT; i++) {
        const q = L[i]; A.setActive(i, !!q); if (!q) continue; const T = q.sd ? this.away : this.home, two = r() < 0.72;
        A.setLook(i, { outfit: 'casual', shirt: two ? T.primary : T.secondary, shorts: legs[Math.floor(r() * 4)], socks: '#e9e4d8', skin: SKINS[Math.floor(r() * SKINS.length)], hair: hair[Math.floor(r() * 5)], cap: r() < 0.35 ? T.secondary : undefined });
        A.setProp(i, q.prop || 'none', q.prop ? { color: T.primary, color2: T.secondary } : {}); A.place(i, q.x, q.z, q.ry); q.st = '';
      }
      this._stances(); this.setQuality(this.quality);
    } catch (e) { console.warn('Torcida: atores desligados,', e?.message || e); this._dropActors(); }
  }
  _dropActors() { try { this.actors?.group?.removeFromParent(); this.actors?.dispose?.(); } catch { /* já caiu */ } this.actors = null; this.Actors = null; this.cast = []; }
  _stances() {
    if (!this.actors) return;
    for (let i = 0; i < this.cast.length; i++) {
      const q = this.cast[i], s = this.side[q.sd], n = s.wave < 0.35 ? 'hands' : s.name, up = n === 'goal' || n === 'win' || n === 'party' || n === 'entrance', bad = n === 'lost' || n === 'hands' || n === 'worry', rest = n === 'rest'; let st;
      if (q.role === 'd') st = n === 'lost' ? (q.k < 0.5 ? 'tense' : 'play') : rest ? 'play' : 'drum'; else if (q.role === 'f') st = n === 'lost' || rest ? 'play' : 'wave'; else if (q.role === 'l') st = up ? 'party' : bad ? 'tense' : 'lean'; else st = bad ? 'tense' : rest ? 'play' : up || q.k < 0.35 + this.intensity * 0.6 ? 'party' : 'play';
      if (st !== q.st) { q.st = st; this.actors.setStance(i, st); }
    }
  }

  setVisible(v) { v = !!v; if (this.group.visible === v) return; this.group.visible = v; if (!v) this._reset(); }
  setIntensity(v) { this.intensity = clamp(+v || 0, 0, 1); }
  setQuality(q) {
    this.quality = q === 'low' ? 'low' : 'high'; const lo = this.quality === 'low'; this.mass.setDensity(lo ? 0.55 : 1); this.flags.mesh.count = Math.round(this.flags.full * (lo ? 0.5 : 1)); this.fx.setQuality(this.quality);
    if (this.actors) this.cast.forEach((c, i) => { try { this.actors.setActive(i, !lo || c.role !== 'p' || c.sd === 1); } catch { /* segue */ } });
  }
  setScore(h, a) { this.raiz.setScore(+h || 0, +a || 0); }
  focus(side) { return this.foc[side === 'away' || side === 1 ? 1 : 0]; }

  _reset() { this.fx.clear(); this.fx.t = 0; for (const s of this.side) { s.name = 'base'; s.left = 0; s.wave = 99; } this.sit = this.sitTo = this.mosaic = this.mosaicT = this.roll = 0; this.bigFrom = this.bigTo = 0; this.t = this.beat = 0; this.side.forEach((s) => { this._target(s); s.cur.set(s.to); }); }
  _mood(i, name, d = 0) { const s = this.side[i]; if (s.left > 0 && RANK[name] < RANK[s.name]) return; s.name = name; s.d = d; s.left = MOOD[name] ? MOOD[name][7] : 2.2; this._target(s); }
  /** Alvo de cada humor; os sem tabela dependem da intensidade do jogo ou do perigo do lance. */
  _target(s) {
    const I = this.intensity, d = s.d, M = MOOD[s.name], to = s.to; if (M) { for (let k = 0; k < 7; k++) to[k] = M[k]; return; }
    if (s.name === 'attack') { to[0] = 0.75 + 0.3 * d; to[1] = 0.12 + 0.3 * I + 0.25 * d; to[2] = 0.34 * d; to[3] = to[4] = to[5] = 0; to[6] = 0.35 + 0.3 * d; } else if (s.name === 'worry') { to[0] = 0.3; to[1] = 0; to[2] = 0.22 + 0.4 * d; to[3] = to[4] = 0; to[5] = 0.12 + 0.25 * d; to[6] = 0.12; } else { to[0] = 0.42 + 0.6 * I; to[1] = 0.03 + 0.62 * I * I; to[2] = 0; to[3] = 0; to[4] = 0.1; to[5] = 0; to[6] = 0.2 + 0.35 * I; }
  }
  cue(type, data = {}) {
    if (!this.ready || !this.group.visible) return; const d = data || {}, a = d.side === 'away' ? 1 : 0, b = 1 - a;
    switch (type) {
      case 'entrance': this.sitTo = 0; this._mood(0, 'entrance'); this._mood(1, 'entrance'); this._entrance(); break;
      case 'kickoff': this.sitTo = 0; for (const s of this.side) if (RANK[s.name] < 3 || s.left < 2) { s.name = 'base'; s.left = 0; } else s.left = Math.min(s.left, 2.5); this.mosaicT = 0; this.bigTo = Math.min(this.bigTo, this.t + 1.5); break;
      case 'attack': { const k = clamp(d.danger ?? 0.5, 0, 1); this.sitTo = 0; this._mood(a, 'attack', k); if (k > 0.3) this._mood(b, 'worry', k); break; }
      case 'goal': this.sitTo = 0; this._mood(a, 'goal'); this._mood(b, 'lost'); this._goal(a, d); break;
      case 'miss': case 'save': this._mood(a, 'hands'); this._mood(b, 'relief'); break;
      case 'foul': case 'card': this._mood(b, 'boo'); if (type === 'card') this._mood(a, d.color === 'red' ? 'hands' : 'boo'); break;
      case 'halftime': this.sitTo = 1; this._mood(0, 'rest'); this._mood(1, 'rest'); for (const s of this.side) if (s.name !== 'rest') { s.name = 'rest'; s.left = 1e9; s.d = 0; this._target(s); } break;
      case 'fulltime': this.sitTo = 0; if (d.winner === 'home' || d.winner === 'away') { const w = d.winner === 'away' ? 1 : 0; this._mood(w, 'win'); this._mood(1 - w, 'lost'); this._volley(w, 0.5, 12, null); this._flares(w, 0.4, 8); this._paper(w, 0.3, 0.6); } else { this._mood(0, 'applause'); this._mood(1, 'applause'); } break;
      default: return;
    }
    this._stances();
  }

  // ---- Festa
  _col(i) { return this.cols[i]; }
  _smokeCol(i) { const c = this.cols[i][lum(this.cols[i][0]) < 0.03 ? 1 : 0], l = lum(c); return l < 0.09 ? mix(c, '#ffffff', 0.12) : c; }
  _cueX(x) { return clamp(x / FIELD.a, -1, 1); }
  /** Doze em sequência e um estouro maior no fim, mais fogos nas cores. `gx`: de que lado do campo a festa puxa. */
  _volley(i, t0, n, gx) {
    const r = this.rand, { x: ox, z: oz } = this.o, fx = this.fx, T = fx.t + t0, low = this.quality === 'low', roofed = !this.launch, S = this.spot[i], step = 0.27; const C1 = this._smokeCol(i), C2 = this.cols[i][1], cols = [C1.map((v) => Math.min(1, v * 1.25 + 0.04)), C2.map((v) => Math.min(1, v * 1.25 + 0.04))];
    const site = (x, k) => { // com cobertura, parte sai da geral e estoura na frente dela; parte sai de trás e estoura por cima
      const over = roofed && k; let bx = clamp(x, -16.5, 16.5), y = over ? this.top + 1.6 + r() * 2 : 5.2 + r() * 1.7, z = over ? this.zBack + 4 : -12.6 - r() * 1.4, fz = roofed && !k ? -12.7 : this.zBack, fy = over ? this.top - 1 : roofed ? 0.8 : 0.4; return [[ox + bx * 1.04 + (r() - 0.5) * 2.4, fy, oz + fz], [ox + bx, y, oz + z]];
    };
    for (let k = 0; k < n; k++) { const pull = gx === null ? (i ? S.x : 0) : gx, w = k % 3 === 2 ? 0.75 : 0.15, base = ((k * 5) % 12 / 11 * 2 - 1) * 15, x = base + (pull - base) * w + (r() - 0.5) * 2, [f, t] = site(x, k % 4 === 3); fx.rocket(T + k * step + r() * 0.06, f, t, { size: 0.35 + r() * 0.2, cueX: this._cueX(x) }); }
    const x = gx === null ? (i ? S.x * 0.8 : 0) : gx * 0.7, [f, t] = site(x, false); fx.rocket(T + n * step + 0.45, f, [t[0], t[1] + 0.5, t[2]], { size: 1, cueX: this._cueX(x) });
    const m = low ? 2 : 5; for (let k = 0; k < m; k++) { const q = (k % 2 ? 1 : -1) * (4 + (k * 3.7) % 11), X = q + ((gx ?? S.x) - q) * 0.35, [f2, t2] = site(X, k === 3); fx.rocket(T + 1.1 + k * 0.85, f2, t2, { size: 0.6, col: k % 2 ? [cols[1], cols[0]] : [cols[0], cols[0], [1, 1, 1]], cueX: this._cueX(X) }); }
  }
  _flares(i, t0, dur) {
    const r = this.rand, L = i ? this.V : this.N, S = this.spot[i], n = Math.min(L.length, (this.quality === 'low' ? 2 : 4) + (this.level > 3 && !i ? 2 : 0)), c = this._smokeCol(i); if (!n) return; for (let k = 0; k < n; k++) { let best = L[0], bd = 1e9; const ax = i ? S.x : (k / (n - 1 || 1) * 2 - 1) * 9.5 + 1.5; for (let g = 0; g < 16; g++) { const p = L[Math.floor(r() * L.length)], e = i ? r() : Math.abs(p.x - this.o.x - ax) + Math.abs(p.z - this.o.z - S.z) * 0.35; if (e < bd) { bd = e; best = p; } } this.fx.flare(this.fx.t + t0 + k * 0.35, best.x + 0.3, best.y + 2.25, best.z + 0.1, k % 3 === 2 ? mix(this.cols[i][1], '#ffffff', 0.1) : c, dur - k * 0.35, this._cueX(best.x - this.o.x)); }
  }
  _paper(i, t0, k) {
    const r = this.rand, L = i ? this.V : this.N, cols = [...this.cols[i], [0.93, 0.92, 0.88], [0.93, 0.92, 0.88]]; if (!L.length) return; const T = this.fx.t + t0, m = Math.round((i ? 6 : 12) * (0.6 + k * 0.4)); this.fx.at(T, 'confetti', 0);
    for (let j = 0; j < m; j++) { const p = L[Math.floor(r() * L.length)]; this.fx.burstPaper(T + r() * 1.6, p.x, p.y + 2.1, p.z, Math.round(62 * k * (this.level ? 1 : 0.6)), cols, Math.sin(p.ry), Math.cos(p.ry)); }
    for (let j = 0, n = Math.round(26 * k * this.fx.k); j < n; j++) { const p = L[Math.floor(r() * L.length)], v = 3.5 + r() * 3.5, s = (r() - 0.5) * 4, a = Math.sin(p.ry), b = Math.cos(p.ry); this.fx.roll(T + r() * 2.4, p.x, p.y + 2.2, p.z, a * v + b * s, 6.5 + r() * 3.5, b * v - a * s); }
  }
  _unroll(t0, dur) { this.bigFrom = this.t + t0; this.bigTo = this.t + t0 + dur; }
  _entrance() { this.fx.clear(); this._volley(0, 0.35, 12, null); this._flares(0, 0.2, 9); this._flares(1, 1, 6); this._paper(0, 0.5, 1); this._paper(1, 1.2, 0.5); this._unroll(0.6, 7.5); if (this.level >= 4) this.mosaicT = this.t + 5.5; }
  _goal(i, d) {
    const s = this.side[i], S = this.spot[i], gx = Number.isFinite(d.x) ? Math.sign(d.x) * FIELD.a : null; this.fx.clear();
    s.wave = 0; s.ox = this.o.x + (gx ?? S.x); s.oz = this.o.z + (gx === null ? S.z : 0);
    this._volley(i, 0.45, i ? 7 : 12, gx); this._flares(i, 0.5, 8.5); this._paper(i, 0.25, i ? 0.7 : 1); if (!i) this._unroll(3.2, 5);
  }

  update(dt) {
    if (!this.ready || !this.group.visible || !(dt > 0)) return; dt = Math.min(dt, 0.5); const calm = this.reduced ? 0.6 : 1; this.t += dt; this.time.value = this.t; this.beat += dt * BPS * (this.reduced ? 0.5 : 1);
    const U = this.mass.U, F = this.flags.U, e = 1 - Math.exp(-dt * 5); U.uT.value = this.t; U.uBeat.value = this.beat; let change = false;
    for (let i = 0; i < 2; i++) {
      const s = this.side[i], was = s.wave; if (s.wave < 90) s.wave += dt; if (was < 0.35 && s.wave >= 0.35) change = true;
      if (s.left > 0) { s.left -= dt; if (s.left <= 0) { const n = MOOD[s.name]?.[8]; s.name = n || 'base'; s.left = n ? MOOD[n][7] : 0; change = true; } } this._target(s);
      const c = s.cur, to = s.to, snap = s.wave < 0.1 ? 1 : e; for (let k = 0; k < 7; k++) c[k] += (to[k] - c[k]) * snap;
      U.uM.value[i].set(c[0], c[1], c[2], c[3]); U.uP.value[i].set(c[4], c[5]); U.uN.value[i].set(s.ox, s.oz, s.wave);
      const w = c[6] * calm, up = clamp(0.25 + c[6] * 3, 0, 1); if (i) { F.uWave.value.y = w; F.uUp.value.y = up; } else { F.uWave.value.x = w; F.uUp.value.x = up; }
    }
    F.uT.value = this.t * calm; this.sit += (this.sitTo - this.sit) * (1 - Math.exp(-dt * 2)); U.uSit.value = this.sit; this.mosaic += ((this.mosaicT > this.t ? 1 : 0) - this.mosaic) * (1 - Math.exp(-dt * 3.2)); U.uMosaic.value = this.mosaic < 0.01 ? 0 : this.mosaic;
    // Bandeirão desce em 1,4 s e recolhe em 1,2 s.
    const on = this.t > this.bigFrom && this.t < this.bigTo; this.roll = clamp(this.roll + (on ? dt / 1.4 : -dt / 1.2), 0, 1); const q = this.roll * this.roll * (3 - 2 * this.roll); this.big.mesh.visible = q > 0.01; this.big.U.uRoll.value = q; this.big.U.uT.value = this.t * calm; U.uCover2.value.x = q > 0.01 ? q : -1; this.banners.U.uT.value = this.t * calm;
    const G = this.raiz.smokeAt; if (G.length) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.32; for (let i = 0; i < G.length; i++) this.fx.puff(this.o.x + G[i][0], G[i][1], this.o.z + G[i][2]); } } this.raiz.update(dt);
    if (change) this._stances(); if (this.actors) { try { this.actors.update(dt); } catch (err) { console.warn('Torcida: atores desligados,', err?.message || err); this._dropActors(); } }
    this.fx.update(dt);
  }
  dispose() { if (this.dead) return; this.dead = true; this.ready = false; this._dropActors(); this.mass.dispose(); this.flags.dispose(); this.big.dispose(); this.banners.dispose(); this.raiz.dispose(); this.fx.dispose(); this.group.removeFromParent(); }
}
