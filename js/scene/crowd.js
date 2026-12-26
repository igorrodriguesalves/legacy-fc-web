// Atmosfera da partida: torcida, bateria, bandeiras, bandeirão, faixas, sinalizadores, papel, foguetório e o entorno de várzea.
// API em docs/CONTRATO.md, 9.4, 9.7 e 16.5. Tudo sai de sementes e do relógio próprio (update), sem Math.random.
//
// Mundo vivo (16.5): fill(..., { atmosphere, stakes, supporters }) ou setAtmosphere(state.match.atmosphere, { stakes, supporters }) a cada mudança. Sem `atmosphere`
// (save antigo), a arquibancada é a de sempre. O que o estado descreve é o lado do MANDANTE; a torcida do jogador, quando ele visita, leva o nome dela na faixa do canto.
// stage(comando, dados) é o que as cenas de corte pedem à arquibancada, em coordenadas do gramado: ver a tabela no método.
import * as THREE from './three.js';
import { rng, lum, mix } from './geo.js';
import { solid } from './props.js';
import { CAMPO } from './scale.js';
import { SKINS } from './people.js';
import { Mass } from './crowd-mass.js';
import { Brain, aisles, TYPE } from './crowd-brain.js';
import { Walkers } from './crowd-walk.js';
import { Life } from './crowd-life.js';
import { quality, onQuality } from './quality.js';
import { Flags, BigFlag, Banners } from './crowd-cloth.js';
import { Raiz } from './crowd-raiz.js';
import { Fx } from './fx.js';
import { Gear, Guards } from './crowd-gear.js';
import { LINEUP, sector, mosaic, rift } from './crowd-org.js';
import { TRACE } from './crowd-poses.js';

const BPS = 140 / 60;          // batidas por segundo: o mesmo andamento da batucada em js/audio/drums.js
const MAX = 4200, NEAR = 360, WALK = 96, ACT = 22, fr = (v) => v - Math.floor(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SAY = ['AQUI É RAIZ', 'RAÇA E CORAÇÃO', 'ATÉ O APITO FINAL', 'DOMINGO É SAGRADO', 'CANTA MAIS ALTO'];
// Humor de um lado: [canta, pula, tenso, murcho, palmas, vaia, bandeiras, duração, próximo]. Pula > 1 é explosão: cada um no seu tempo.
const MOOD = {
  goal: [0.3, 1.75, 0, 0, 0, 0, 1, 5, 'party'], party: [1.2, 0.95, 0, 0, 0, 0, 0.85, 4.6, null], entrance: [1.15, 0.75, 0, 0, 0, 0, 1, 9, null], win: [0.6, 1.3, 0, 0, 0, 0, 1, 7, 'party'],
  lost: [0.04, 0, 0.42, 1, 0, 0, 0.04, 9, null], hands: [0.05, 0, 1.05, 0.15, 0, 0, 0.12, 1.9, 'support'], support: [0.7, 0.12, 0, 0, 0.75, 0, 0.4, 2, null], relief: [0.5, 0.25, 0, 0, 0.95, 0, 0.5, 2.4, null],
  hush: [0.02, 0, 0.78, 0.15, 0, 0, 0.03, 14, null], riot: [0.2, 0.3, 0.1, 0, 0, 0.8, 0.2, 7, 'boo'], gutted: [0.03, 0, 1.0, 0.5, 0, 0, 0.03, 5, 'lost'],
  hope: [0.05, 0, 0.6, 0, 0, 0, 0.14, 12, 'base'], jeer: [0.2, 0.3, 0, 0, 0, 0.9, 1, 12, 'base'], strike: [0, 0, 0.9, 0, 0, 0, 0.3, 2.4, 'support'], saved: [0.4, 1.4, 0, 0, 0.3, 0, 1, 4.2, 'support'],   // bola parada: quem espera, quem atrapalha, a batida, a defesa
  boo: [0.1, 0.05, 0.12, 0, 0, 0.95, 0.15, 2.6, null], applause: [0.05, 0, 0, 0, 1.1, 0, 0.4, 8, null], rest: [0.03, 0, 0, 0, 0.05, 0, 0, 1e9, null], attack: null, worry: null, base: null,
};
const RANK = { hope: 3, jeer: 3, strike: 4, saved: 4, hush: 5, riot: 4, gutted: 5, goal: 5, win: 5, lost: 5, party: 3, entrance: 3, applause: 3, hands: 2, relief: 2, support: 2, boo: 2, attack: 1, worry: 1, rest: 0, base: 0 };
// Por nível: bandeirão [x0, x1, fileiras], bandeiras, gente a mais na beira do campo.
const SHOUT = ['QUEREMOS RAÇA', 'RESPEITEM A CAMISA', 'ACABOU A PACIÊNCIA']; // faixas de protesto
const BIG = [[-15.6, -10.6, 0], [-11.4, -4.6, 5], [-13.6, -5.4, 7], [-14, -4.6, 8], [-14.2, -4.4, 9], [-14.2, -4.4, 6]], FLAGS = [9, 16, 22, 34, 46, 58], EXTRA = [170, 110, 90, 70, 90, 110];

export class Atmosphere {
  constructor({ time = null, emit = null, reducedMotion = false } = {}) {
    void time; this.reduced = !!reducedMotion; this.group = new THREE.Group(); this.group.name = 'atmosfera'; this.ready = false; this.dead = false; this.t = 0; this.beat = 0; this.bps = BPS; this.drift = 0; this.intensity = 0.35; this.quality = 'high'; this.level = 0;
    const out = (cue) => { if (!emit) return; try { emit(cue); } catch (e) { console.error(e); } };
    this.mass = new Mass(MAX, NEAR, WALK); this.brain = new Brain(this.mass, this.reduced); this.walkers = new Walkers(this.mass); this.life = new Life(this); this.flags = new Flags(80); this.big = new BigFlag(); this.banners = new Banners(); this.raiz = new Raiz(); this.fx = new Fx({ emit: out, rand: rng(77), reducedMotion: this.reduced }); this.flags.U.uHole = this.mass.U.uHole; this.gear = new Gear(); this.guards = new Guards(); this.emit = out;
    this.group.add(this.mass.mesh, this.flags.mesh, this.big.mesh, this.banners.mesh, this.raiz.group, this.fx.group, this.gear.mesh, this.guards.mesh);
    this.A = null; this.key = ''; this.told = ''; this.tell = false; this.sec = null; this.band = []; this.rails = []; this.items = []; this.shown = { monitor: null, screen: null }; this.hole = { k: 0, to: 0, f: 0, fTo: 0 }; this.zone = null; this.waveT = 30; this.org = null;
    this.side = [0, 1, 2].map(() => ({ name: 'base', left: 0, d: 0, cur: new Float32Array(7), to: new Float32Array(7), wave: 99, ox: 0, oz: 0 }));
    this.brain.bind(this.side); this.sitTo = 0; this.mosaic = 0; this.mosaicT = 0; this.roll = 0; this.bigFrom = 0; this.bigTo = 0; this.smokeT = 0; this.o = { x: 0, z: 0 }; this.spot = [null, null]; this.foc = [0, 1, 2].map(() => ({ center: new THREE.Vector3(), facing: 0, width: 10, height: 5 })); this.cast = []; this.actors = null; this.time = { value: 0 };
    this.rich = quality; this.offQuality = onQuality((q) => { if (this.ready) this.setQuality(q); else this.rich = q; });
    // Gente articulada na frente do setor. Sem actors.js, a massa segura a cena sozinha.
    this.loading = import('./actors.js').then((m) => { if (!this.dead) { this.Actors = m.Actors; if (this.ready) this._cast(); } }).catch((e) => { console.info('Torcida sem atores de primeiro plano:', e?.message || e); });
    if (this.reduced) this.mass.U.uCalm.value = 0.45;
  }

  /** Monta tudo nas vagas do estádio. opts: { level, playerIsHome, homeShort?, awayShort? }. */
  fill(spots, origin, home, away, fraction = 0.5, opts = {}) {
    if (this.dead || !Array.isArray(spots) || !home || !away) return 0; this.args = [spots, origin, home, away, fraction, opts]; if ('atmosphere' in opts) this.setAtmosphere(opts.atmosphere, opts, true);
    const A = this.A, empty = !!A?.closedDoors, lone = empty || !!A && !A.awayFans, pro = !!A?.protest, hype = A?.hype || 0; // portões fechados; sem visitante; protesto; clássico ou decisão
    const lv = this.level = clamp(opts.level ?? this._guess(spots), 0, 5) | 0, /* o de 100 mil (nível 6) é uma arena maior: tudo aqui segue o 5 e as dicas do próprio estádio */ ox = origin?.x || 0, oz = origin?.z || 0, f = clamp(+fraction || 0, 0.05, 1), r = rng(1234 + lv * 17), P = [], hint = this.hint = spots.hint || {}; // o que este desenho de estádio tem de diferente (js/scene/stadium.js)
    this.o.x = ox; this.o.z = oz; this.home = home; this.away = away; this.opts = opts; this.rand = this.fx.rand = rng(4321 + lv);
    const hs = this.hs = opts.homeShort || home.short || '', as = opts.awayShort || away.short || '';
    this.cols = [home, away].map((c) => [solid(c.primary), solid(c.secondary)]);
    // Onde ferve: mandante no meio do lado do fundo, de frente para a câmera; visitante no canto dele.
    const front = lv === 0 ? -12.15 : lv === 1 ? -12.05 : -12.3, S = this.spot;
    S[0] = { x: 0, z: front, ry: 0 }; S[1] = lv === 0 ? { x: 12.6, z: front, ry: 0 } : lv === 1 ? { x: 11, z: 14.35, ry: Math.PI } : lv === 2 ? { x: 12.6, z: front, ry: 0 } : { x: 18.25, z: lv === 3 ? 0 : -4.5, ry: -Math.PI / 2 };
    [0, 1].forEach((i) => { if (hint.spot?.[i]) S[i] = hint.spot[i]; });
    const heat = (p, cold) => { const s = S[p.away ? 1 : 0], dx = p.x - ox - s.x, dz = (p.z - oz - s.z) * 0.8; const end = !cold && Math.abs(p.x - ox) > 17 ? 0.82 * Math.exp(-((p.z - oz) ** 2) / 60) : 0; return Math.max(end, Math.exp(-(dx * dx + dz * dz) / (p.away ? 60 : 85))); }; const near = this.rows = aisles(spots), K = near.adj, split = lv > 2 && !lone; this.spots = spots;
    const bg = hint.big ? [hint.big.x0, hint.big.x1, 0] : BIG[lv], rows = [...new Set(spots.filter((s) => Math.abs(s.ry) < 0.01 && s.z < 0).map((s) => +s.z.toFixed(2)))].sort((a, b) => b - a), yAt = (z) => spots.find((s) => Math.abs(s.z - z) < 0.02 && Math.abs(s.ry) < 0.01)?.y || 0;
    let zF = -12.5, yF = 0, zB = -14.9, yB = 0.15; if (lv > 0 && rows.length) { zF = rows[0]; yF = yAt(zF); zB = rows[Math.min(rows.length, bg[2]) - 1]; yB = yAt(zB); } if (hint.big) ({ zF, yF, zB, yB } = hint.big);
    // Setor da organizada: primeiro a bateria escolhe os lugares, depois a torcida ocupa o resto.
    const sec = this.sec = A && !empty && !A.ban && A.organized > 0.08 ? sector(spots, lv, A.organized) : null; this.band = []; let must = null;
    if (sec) { const pit = sec.kind === 'side'; for (const [a, row, inst] of LINEUP[A.band]) this.band.push({ inst, ...(pit ? { x: a, y: 0, z: S[0].z - row * 0.66 + (row < 0 ? 0.1 : 0), ry: row < 0 ? Math.PI : 0 } : sec.place(a, row)) }); const e = A.band === 3 ? 3.7 : A.band === 2 ? 2.7 : 1.7; for (const a of [-e, e]) this.band.push({ inst: 'flag', ...(pit ? { x: a, y: 0, z: S[0].z - 0.1, ry: 0 } : sec.place(a, 0)) }); }
    if (A) for (const s of spots) s.card = 0; if (A?.mosaic && !empty) { const L = spots.filter((s) => !s.away && s.z < -12 && Math.abs(s.ry) < 0.3); if (L.length > 12) must = mosaic(L, hs); for (const s of spots) if (sec?.has(s) && !s.card) s.card = Math.floor((s.z + s.y * 1.6 + 60) / 2.6) % 3 + 1; }
    for (let q = 0; q < spots.length; q++) {
      const s = spots[q]; if (empty || (lone && s.away) || sec?.off(s)) continue; if (split && ((K[q] && spots[q - 1].away !== s.away) || (K[q + 1] && spots[q + 1].away !== s.away))) continue; // uma cadeira vazia de cada lado da divisa
      const patch = 1 + 0.6 * (1 - f) * Math.sin(s.x * 0.55 + s.y * 1.1 + s.z * 0.21 + lv) * Math.sin(s.x * 0.23 - s.z * 0.61 + s.y * 0.7); // jogo morno tem buraco em mancha, não salpicado
      if (A) { const org = !!sec?.has(s); if (!org && !must?.has(s) && r() > clamp(f * (0.88 + 0.35 * heat({ x: ox + s.x, z: oz + s.z, away: s.away }) + 0.12 * hype) * patch, 0, 1)) continue; if (A.ban && s.x < -17 && Math.abs(s.z) < 5.5) continue; P.push({ x: ox + s.x, y: s.y, z: oz + s.z, ry: s.ry, away: !!s.away, stand: org || lv === 0 || s.y === 0, card: s.card, org, k: q }); continue; }
      const k = r(), p = { x: ox + s.x, y: s.y, z: oz + s.z, ry: s.ry, away: !!s.away, stand: lv === 0 || s.y === 0, card: 0, k: q }; if (k > clamp(f * (0.88 + 0.35 * heat(p)) * patch, 0, 1)) continue;
      if (lv >= 4 && s.z < -13 && Math.abs(s.x) < 14.6 && !(s.x < bg[1] + 0.2 && s.z >= zB - 0.1)) p.card = Math.floor((((s.x + s.y * 1.6 + 60) / 2.6) % 3)) + 1; // mosaico em faixas diagonais
      P.push(p);
    }
    if (sec?.steps && !empty) this.steps0 = [sec.steps]; else this.steps0 = [];
    if (sec) for (const s of sec.people) P.push({ x: ox + s.x, y: s.y, z: oz + s.z, ry: s.ry, away: false, stand: true, card: A.mosaic ? Math.floor((s.z + s.x + 60) / 2.6) % 3 + 1 : 0, org: true });
    if (!empty) { this.life.reserve(lv); this._behind(P, lv, f, r, spots); this._edge(P, lv, f, r); } const extra = this.life.stage(P, lv, f, r, empty).concat(empty ? [] : [...this.steps, ...this.steps0]);
    this.brain.A = A; this.brain.fill(P, { home: this.cols[0], away: this.cols[1], level: lv, heat, seed: 99 + lv, rows: near, hype, rain: opts.weather === 'rain', center: this.o });
    const pass = lv ? (bg[0] + bg[1] < 0 ? 3 : -3) : 0; // quanto o bandeirão anda por cima das cabeças enquanto está aberto
    // Bandeiras: a maioria perto da festa, nenhuma na frente da câmera nem debaixo do bandeirão.
    const want = empty ? 0 : Math.round(FLAGS[lv] * (0.45 + 0.55 * f) * (1 + 0.3 * hype) * (pro ? 0.45 : 1)), nA = lone ? 0 : Math.max(2, Math.round(want * 0.16)), F = [], under = (p) => { const x = p.x - ox, z = p.z - oz; return z < zF + 0.4 && z > zB - 0.4 && x > bg[0] - 0.6 + Math.min(0, pass) && x < bg[1] + 0.6 + Math.max(0, pass); };
    const close = (p, d2) => { for (const q of F) { const a = q.x - p.x, b = q.z - p.z; if (a * a + b * b < d2) return true; } return false; };
    for (const aw of [false, true]) { const L = P.filter((p) => p.away === aw && !p.org && (p.z - oz < 11 || (lv === 1 && aw)) && !under(p)); let n = aw ? nA : want - nA; for (let g = 0; g < 2400 && n > 0 && L.length; g++) { const p = L[Math.floor(r() * L.length)], end = Math.abs(p.x - ox) > 17; if (r() > (end ? 0.2 : 0.13) + heat(p, true) || close(p, end ? 3.6 : 1.1)) continue; /* atrás do gol, bandeira sem tapar rosto */ F.push({ x: p.x, y: p.y, z: p.z, ry: p.ry, away: aw, size: 1.45 + r() * (lv > 2 ? 1.1 : 0.8) }); n--; } }
    // As da organizada são maiores e ficam juntas, atrás da bateria.
    this.O = P.filter((p) => p.org); if (sec) { const big = lv > 3 ? 2.1 : lv ? 2.5 : 2.2, deep = (x, z) => (x - ox - sec.cx) * sec.n[0] + (z - oz - sec.cz) * sec.n[1], along = (x, z) => Math.abs((x - ox - sec.cx) * sec.u[0] + (z - oz - sec.cz) * sec.u[1]), bk = Math.min(0, ...this.band.map((b) => deep(b.x + ox, b.z + oz))), bw = Math.max(0, ...this.band.map((b) => along(b.x + ox, b.z + oz))), L = this.O.filter((p) => deep(p.x, p.z) < bk - 0.5 || along(p.x, p.z) > bw + 1); /* nenhuma na frente dos ritmistas */ let n = Math.round((3 + 3.5 * A.organized + 2 * hype) * (pro ? 0.5 : 1)); for (let g = 0; g < 900 && n > 0 && L.length; g++) { const p = L[Math.floor(r() * L.length)]; if (close(p, 1.82)) continue; F.push({ x: p.x, y: p.y, z: p.z, ry: p.ry, away: false, org: true, size: big + r() * 0.7 }); n--; } }
    for (let i = F.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = F[i]; F[i] = F[j]; F[j] = t; } this.flags.fill(F, home, away, r);
    // Bandeirão.
    const B = this.big.U, w = bg[1] - bg[0]; B.uTop.value.set(ox + (bg[0] + bg[1]) / 2, yB + 2.4, oz + zB - 0.25); B.uSlope.value.set(0, yF + 2.2 - yB - 2.4, zF + 0.55 - zB + 0.25); B.uW.value = w; this.big.paint(home, hs, w > 6 ? (lv < 3 ? ['RAÇA', 'RAIZ'] : ['NOSSA', 'CASA']) : null, w / B.uSlope.value.length(), lv); this.mass.U.uCover.value.set(ox + bg[0], ox + bg[1], oz + zF, oz + zB); this.life.big = { x: B.uTop.value.x, a: ox + bg[0], b: ox + bg[1], pass };
    this._banners(lv, ox, oz, hs, as);
    this.raiz.fill(lv, home, away, [hs, as], 300 + lv, hint.raiz, extra); this.raiz.group.position.set(ox, 0, oz); this.P = P; this.zone = null;
    this.launch = lv < 2; this.zBack = lv < 2 ? -17.5 - lv : Math.min(...spots.map((s) => s.z)) - 2.2; this.top = lv < 2 ? 1 + lv * 2 : Math.max(...spots.map((s) => s.y)) + 3; this.N = P.filter((p) => p.z - oz < -12 && !p.away); this.V = P.filter((p) => p.away);
    [0, 1].forEach((i) => { const s = S[i], q = this.foc[i], up = lv === 0 ? 1.3 : i === 1 && lv === 1 ? 1.3 : 2.1, back = lv === 0 ? 0.6 : 1.2; q.center.set(ox + s.x - Math.sin(s.ry) * back, up, oz + s.z - Math.cos(s.ry) * back); q.facing = s.ry; q.width = i ? (lv < 3 ? 6 : 9) : lv ? 13 : 10; q.height = lv === 0 ? 3.2 : 5; q.empty = i ? lone : empty; q.y = 0; });
    if (sec) { const q = this.foc[2], b = sec.kind === 'side' ? 0.4 : 0.8; q.center.set(ox + sec.cx - sec.n[0] * b, sec.y + 1.6, oz + sec.cz - sec.n[1] * b); q.facing = sec.ry; q.width = sec.w; q.height = 5; q.empty = false; q.y = sec.kind === 'side' ? 0 : sec.y; } this._crew(spots, lv, r); this.life.fill(spots, lv, f, near);
    this._reset(); this.ready = true; this.life.open(); this.setQuality(this.rich); this._cast(); return this.mass.full;
  }
  /** Clima da partida (state.match.atmosphere). x: { stakes, supporters, playerIsHome, sectorBan }. Refaz a arquibancada só quando muda quem está nela; o resto muda na hora. */
  setAtmosphere(a, x = {}, filling = false) {
    const k = x.stakes, sup = x.supporters, me = (x.playerIsHome ?? this.opts?.playerIsHome) !== false, num = (v) => clamp(+v || 0, 0, 1);
    const A = a && typeof a === 'object' ? { organized: num(a.organized), band: clamp(Math.round(+a.band || 0), 0, 3), flares: !!a.flares, mosaic: !!a.mosaic, protest: !!a.protest, tension: num(a.tension), closedDoors: !!a.closedDoors, awayFans: a.awayFans !== false, hype: k ? Math.min(1, (k.derby ? 0.6 : 0) + (k.decisive ? 0.6 : 0)) : this.A?.hype || 0, name: String((me && sup?.name) || (sup ? '' : this.A?.name) || ''), guest: String((!me && sup?.name) || (sup ? '' : this.A?.guest) || ''), guestBand: me ? 0 : clamp(+(sup?.band ?? this.A?.guestBand) || 0, 0, 3), ban: !!x.sectorBan } : null;
    const told = JSON.stringify(A), key = A ? [Math.round(A.organized * 4), A.band, A.mosaic, A.closedDoors, A.awayFans, A.hype, A.name, A.guest, A.guestBand, A.ban].join('|') : ''; if (told === this.told) return; const was = this.A; this.told = told; this.A = A; this.tell = !!A; const again = key !== this.key; this.key = key;
    if (filling || !this.args || !this.ready) return; if (again) { const o = { ...this.args[5] }; delete o.atmosphere; this.fill(...this.args.slice(0, 5), o); } else { if (was?.protest !== A?.protest) this._hang(); this._stances(); }
  }
  /** Pessoal de serviço: gandulas nos cantos, seguranças de frente para a torcida; policiais em clássico, tensão e no canto vazio do visitante. */
  _crew(spots, lv, r) {
    const G = this.guards, A = this.A, { x: ox, z: oz } = this.o, H = Math.PI / 2; G.clear(); this.rails.length = 0; if (!A) return; const hot = A.hype > 0.5 || A.tension > 0.6, put = (kind, x, y, z, ry, o) => G.add({ kind, x: ox + x, y: y || 0.02, z: oz + z, ry, ...o });
    const S = this.sec, guard = hot ? 'police' : 'steward'; if (lv > 1) for (const x of [-12.7, 12.7]) if (spots.guards && lv > 2) break; else if (hot) put(guard, x, 0.05, -11.55, Math.PI); else this.life.staff('steward', x, 0.05, -11.55, Math.PI);
    if (S && S.kind !== 'side') { const d = S.kind === 'stand' ? 1.35 : lv ? 1.5 : 1.0; for (const a of hot ? [-4.4, -2.9, 2.9, 4.4] : [-3.8, 3.8]) if ((hot && lv) || !spots.guards) (hot ? put : this.life.put)(guard, S.cx + S.n[0] * d, 0.05, S.cz - a, S.ry + Math.PI); }
    if (A.closedDoors) { const L = spots.filter((s) => s.y > 0.3 && s.z < 9), T = []; for (let g = 0; g < 600 && T.length < 9 && L.length; g++) { const s = L[Math.floor(r() * L.length)]; if (T.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 6)) continue; T.push(s); this.life.staff('steward', s.x, s.y, s.z, s.ry + (r() - 0.5) * 0.6); } if (!T.length) for (const [x, z, a] of [[-9, -12.9, 0], [6, -13.2, 0], [18.9, 1.5, -H], [-18.9, 4, H]]) this.life.staff('steward', x, 0, z, a); return; }
    if (!A.awayFans && spots.some((s) => s.away)) { const V = this.spot[1], s = Math.sin(V.ry), c = Math.cos(V.ry); for (const a of [-3.45, -1.15, 1.15, 3.45]) this.rails.push({ x: ox + V.x + c * a, y: 0.02, z: oz + V.z - s * a, ry: V.ry }); for (const a of [-2.3, 0, 2.3]) put('police', V.x + c * a - s * 0.7, 0.02, V.z - s * a - c * 0.7, V.ry); } // canto do visitante vazio, com grade e polícia
    const need = !A.awayFans && spots.some((s) => s.away) || hot && this.P.some((p) => p.away); if (!need) return; const Z = this.zone = rift(A.awayFans ? this.P : spots.map((s) => ({ x: ox + s.x, y: s.y, z: oz + s.z, ry: s.ry, away: !!s.away }))); if (!Z) return; Z.rows.slice(0, 6).forEach((q, i) => { const a = (i % 2 ? 0.5 : -0.1); G.add({ kind: 'police', x: q.x + Z.u[0] * a, y: q.y, z: q.z + Z.u[1] * a, ry: Z.ry + (A.awayFans && i % 2 ? 1 : -1) * 1.2, tag: 'line' }); });
  }
  /** Tira um ponto (coordenadas do gramado) de dentro da meta e da rede: vai para trás dela, ou para o lado se estiver na frente. */
  _offGoal(x, z) { const s = Math.sign(x) || 1, a = Math.abs(x); if (a < 14.6 || a > 18.05 || Math.abs(z) > 3.3) return [x, z]; return a > 16.9 ? [s * 18.1, z] : [x, (Math.sign(z) || 1) * 3.6]; }
  _guess(spots) { const n = spots.length; return n < 80 ? 0 : n < 250 ? 1 : n < 500 ? 2 : n < 1200 ? 3 : n < 2000 ? 4 : 5; }
  /** Gente em pé colada na beira do campo ou no alambrado; nos estádios grandes, a geral. */
  _edge(P, lv, f, r) {
    const { x: ox, z: oz } = this.o, S = this.spot, A = this.A, lone = !!A && !A.awayFans, held = [A && this.sec?.kind !== 'side' ? [-3.4, 3.4] : [-3.9, -2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7, 3.9], [-1.9, -0.8, 1.1]], n = Math.round(EXTRA[lv] * (0.25 + 0.75 * f) * (1 + 0.25 * (A?.hype || 0))), low = P.filter((q) => q.y < 0.1), clash = (x, z) => { for (const q of low) if (Math.abs(q.x - ox - x) < 0.5 && Math.abs(q.z - oz - z) < 0.42) return true; return false; };
    for (let i = 0, g = 0; i < n && g < n * 8; g++) {
      const u = r(), k = r(), v = r(); let x, z, ry, side; if (this.hint.edge) { [x, z, ry, side] = this.hint.edge(u, k, v); if (this.hint.edgeGap?.(x, z)) continue; }
      else if (lv === 0) { if (u < 0.56) { x = -17 + k * 34; z = -12.25 - v * v * 2.5; ry = 0; if (z < -13 && (Math.abs(x + 6) < 2.5 || Math.abs(x - 5) < 2.1)) continue; } else if (u < 0.86) { const s = u < 0.71 ? -1 : 1; x = s * (18.2 + v * v * 2.2); z = -10 + k * 21; ry = -s * Math.PI / 2; } else { x = -12 + k * 29; z = 12.6 + v * 1.2; ry = Math.PI; } } // beira do campo
      else if (lv === 1) { if (u < 0.6) { const s = u < 0.3 ? -1 : 1; x = s * (19.4 + v * v * 1.6); z = -10.5 + k * 23; ry = -s * Math.PI / 2; } else if (u < 0.78) { x = -18 + k * 35; z = 14.3 + v * v * 1.2; ry = Math.PI; if (x > 2 && x < 6) continue; } else { x = (k < 0.5 ? -1 : 1) * (4.8 + k * 7.5); z = -12.1 - v * 0.4; ry = 0; } }
      else if (lv === 2) { if (u < 0.7) { const s = u < 0.35 ? -1 : 1; x = s * (19.85 + v * v * 1.5); z = -11.5 + k * 24.5; ry = -s * Math.PI / 2; } else { x = -14 + k * 28; z = -12.5 - v * 0.35; ry = 0; } }
      else { if (u < 0.75) { x = -13.8 + k * 27.6; z = -12.45 - v * 0.45; ry = 0; } else { const s = u < 0.87 ? -1 : 1; x = s * 18.3; z = -9 + k * 18; ry = -s * Math.PI / 2; } }
      const away = side !== undefined ? side : lv === 1 ? z > 14 && x > 7.5 : ry < -1 ? lv > 2 && z < 2 || lv === 0 && z < 0 : ry === 0 && x > 10 && (lv === 0 || lv === 2); if (lone && away) { i++; continue; } if (this.sec?.hit?.(x, z)) { i++; continue; } let bad = clash(x, z);
      if (this.hint.edgeGap?.(x, z) || this.life.taken(x, z)) bad = true; for (const j of [0, 1]) { const s = S[j], c = Math.cos(s.ry), q = Math.sin(s.ry), a = (x - s.x) * c - (z - s.z) * q, d = Math.abs((x - s.x) * q + (z - s.z) * c); if (d < 0.7 && a < 5 && held[j].some((h) => Math.abs(a - h) < 0.56)) bad = true; } if (bad) continue; // lugar dos atores
      const q = { x: ox + x, y: 0, z: oz + z, ry, away, stand: true, rail: this._rail(x, z, lv), card: A?.mosaic && !away && ry === 0 ? Math.floor((x + 60) / 2.6) % 3 + 1 : 0 }; P.push(q); low.push(q); i++;
    }
  }
  /** Primeira linha do alambrado: quem dá para se pendurar nele. */
  _rail(x, z, lv) { const a = Math.abs(x); return lv === 1 ? (a > 19.2 && a < 19.75) || (z > 14.1 && z < 14.5) : lv === 2 ? a > 19.6 && a < 20.1 : false; }
  /** Campo pequeno não tem arquibancada atrás do gol: o povo se junta em pé, colado no alambrado, mais cheio no meio. É o fundo do pênalti e da falta. */
  _behind(P, lv, f, r, spots) {
    this.steps = []; if (lv > 2) return; const low = P.filter((q) => Math.abs(q.x - this.o.x) > 17); const { x: ox, z: oz } = this.o, A = this.A, S = this.spot, lone = !!A && !A.awayFans, x0 = [18.55, 19.48, 19.86][lv], n = [2, 3, 4][lv], up = [0, 0.3, 0.46][lv]; // tábuas em degrau, para a fila de trás enxergar
    for (const s of [-1, 1]) { if (spots.some((q) => q.y > 0.3 && q.x * s > 17 && q.x * s < 22 && Math.abs(q.z) < 5)) continue; if (up) { const org = !!this.sec?.hit?.(s * (x0 + 0.5), 0); if (!org) { this.steps.push({ kind: 'steps', x: s * (x0 + 0.42), z: 0, ry: -s * Math.PI / 2, n: n - 1, up, w: 17.2 }); this.life.busy.push([s * (x0 + 0.4 + (n - 1) * 0.37), 0, (n - 1) * 0.37 + 0.3, 8.7]); } } for (let i = 0; i < n; i++) for (let z = -8.4 + (i % 2) * 0.31; z < 8.6; z += 0.64) {
      if (r() > clamp((0.35 + 0.75 * f) * (1.15 - 0.1 * i) - Math.abs(z) * 0.03, 0.05, 0.97)) continue; const x = s * (x0 + i * 0.74 + r() * 0.14), q = z + (r() - 0.5) * 0.16, away = lv === 0 && s > 0 && q < -1.5; if ((lone && away) || this.sec?.hit?.(x, q) || this.hint.edgeGap?.(x, q) || (!i && this.life.taken(x, q))) continue; if (S.some((k) => Math.abs(k.x - x) < 1.4 && Math.abs(k.z - q) < 3.2)) continue; const y = i && up && !this.sec?.hit?.(s * (x0 + 0.5), 0) ? i * up : 0; if (low.some((k) => Math.abs(k.y - y) < 0.1 && Math.abs(k.x - ox - x) < 0.5 && Math.abs(k.z - oz - q) < 0.5)) continue;
      const m = { x: ox + x, y, z: oz + q, ry: -s * Math.PI / 2, away, stand: true, rail: i === 0 && lv > 0, card: 0 }; P.push(m); low.push(m);
    } }
  }
  _banners(lv, ox, oz, hs, as) {
    const L = [], H = Math.PI / 2, add = (x, y, z, ry, w, h, text, away = false) => L.push({ x: ox + x, y, z: oz + z, ry, w, h, text, away }), A = hs ? `${hs} DO POVO` : SAY[4], V = this.A?.guest ? this.A.guest.toUpperCase() : as ? `${as} PRESENTE` : 'VIEMOS DE LONGE';
    if (this.hint.bn) { [A, SAY[1], SAY[3], SAY[0], lv === 2 ? SAY[2] : hs ? `${hs} RAIZ` : SAY[4], lv === 2 ? SAY[4] : V, lv < 5 ? V : `${hs} ATÉ O FIM`, SAY[2]].forEach((t, i) => { const q = this.hint.bn[i]; if (q) add(q[0], q[1], q[2], q[3], q[4] || 6.4, q[5] || 0.9, t, t === V); }); }
    else if (lv === 0) { add(-9.6, 0.92, -11.75, 0, 5.4, 0.72, A); add(7.9, 0.92, -11.75, 0, 4.6, 0.72, SAY[0]); add(-18, 0.92, 4.5, H, 5, 0.72, SAY[3]); add(18, 0.92, 5, -H, 4.6, 0.72, SAY[1]); }
    else if (lv === 1) { add(-8.7, 0.98, -11.65, 0, 6, 0.82, A); add(8.7, 0.98, -11.65, 0, 6, 0.82, SAY[0]); add(-18.86, 1.25, -5, H, 6, 0.85, SAY[3]); add(-18.86, 1.25, 4.5, H, 6, 0.85, SAY[1]); add(18.86, 1.25, -3, -H, 6, 0.85, SAY[2]); add(18.86, 1.25, 6, -H, 5, 0.85, hs ? `${hs} RAIZ` : SAY[4]); }
    else {
      add(-10.2, 1.06, -13.22, 0, 7, 0.94, A); add(9.4, 1.06, -13.22, 0, lv === 2 ? 4.6 : 7, 0.94, SAY[1]); const x = lv === 2 ? 19.26 : 18.62, y = lv === 2 ? 1.6 : 1.06, h = lv === 2 ? 0.95 : 0.94;
      add(-x, y, -5.5, H, 6.6, h, SAY[3]); add(-x, y, 4.5, H, 6.6, h, SAY[0]); add(x, y, 5.6, -H, 6, h, SAY[2]); add(x, y, lv === 3 ? -5.8 : -6.3, -H, 5.4, h, lv === 2 ? SAY[4] : V, lv > 2);
      if (lv === 5) { add(-2.2, 6.25, -17.66, 0, 6.4, 1.05, hs ? `${hs} ATÉ O FIM` : SAY[4]); add(6.6, 6.25, -17.66, 0, 8, 1.05, SAY[2]); }
    }
    this.bn = L; this._hang();
  }
  /** Pendura as faixas conforme o clima: nome da organizada na grade do setor; no protesto, panos pretos e as outras de cabeça para baixo; portões fechados, nenhuma. */
  _hang() {
    const A = this.A, S = this.sec, { x: ox, z: oz } = this.o; let L = this.bn; if (A?.closedDoors) L = []; else if (A) {
      L = L.filter((q) => A.awayFans || !q.away); const nm = S && { ...S.name, x: ox + S.name.x, z: oz + S.name.z, text: (A.name || (this.hs ? `TORCIDA ${this.hs}` : 'A NOSSA TORCIDA')).toUpperCase(), away: false, main: true, inv: A.protest };
      if (S) L = L.filter((q) => Math.hypot(q.x - nm.x, q.z - nm.z) > nm.w / 2 + 1.6 || Math.abs(q.ry - nm.ry) > 0.6 || (S.kind !== 'ground' && q.y < nm.y - nm.h)); L = nm ? [nm, ...L] : L; let k = 0; if (A.protest) L = L.map((q) => (q === nm || q.away ? q : k < 3 && Math.abs(q.ry) < 0.6 || k === 0 ? { ...q, y: this.level > 1 ? q.y + 1.3 : q.y, text: SHOUT[k++ % 3], dark: true } : { ...q, inv: true }));
      if (A.protest && S && S.kind !== 'ground') { const b = (S.rows + 0.6) * 0.8; L.splice(1, 0, { x: nm.x - S.n[0] * b, y: S.top + 3.5, z: nm.z - S.n[1] * b, ry: nm.ry, w: Math.min(8.4, nm.w), h: 1.1, text: SHOUT[0], dark: true, poles: true }); }
    }
    this.banners.fill(L, this.home, this.away);
  }

  /** Ritmistas, porta-bandeiras e a primeira fila. Papéis: d surdo/tamborim, f bandeira, p torcedor, l encostado no alambrado. */
  _cast() {
    if (!this.Actors || !this.ready) return; const lv = this.level, r = rng(555 + lv), S = this.spot, L = this.cast = []; const put = (sd, role, a, d, prop) => { const s = S[sd], c = Math.cos(s.ry), q = Math.sin(s.ry); L.push({ sd, role, prop, x: this.o.x + s.x + a * c - d * q, z: this.o.z + s.z - a * q - d * c, ry: s.ry, k: r() }); };
    if (this.A) this._castA(put); else {
    [[-2.7, 'surdo'], [-1.8, 'tamborim'], [-0.9, 'surdo'], [0, 'tamborim'], [0.9, 'surdo'], [1.8, 'tamborim'], [2.7, 'tamborim']].forEach(([a, p]) => put(0, 'd', a, 0, p)); put(0, 'f', -3.9, 0.1, 'flag'); put(0, 'f', 3.9, 0.1, 'flag');
    put(1, 'f', -1.9, 0.1, 'flag'); put(1, 'd', -0.8, 0, 'surdo'); if (this.opts.playerIsHome === false) { put(1, 'd', -0.3, 0.68, 'tamborim'); put(1, 'f', 2.3, 0.1, 'flag'); } }
    if ((lv === 1 || lv === 2) && !this.A) for (const z of [-7.5, -1.2]) L.push({ sd: 0, role: 'l', x: this.o.x - (lv === 1 ? 19.45 : 19.85), z: this.o.z + z, ry: Math.PI / 2, k: r() });
    try {
      if (!this.actors) { this.actors = new this.Actors({ count: ACT, height: 1.9, time: this.time, reducedMotion: this.reduced }); this.group.add(this.actors.group); }
      this.actors.bpm = this.bps * 60; // a mão cai no mesmo tempo do pulo da arquibancada e no andamento do som
      const A = this.actors, hair = ['#17110d', '#2b1a10', '#4a2c16', '#0f0d0c', '#8b8580'], legs = ['#33445a', '#4a4640', '#262b30', '#8a8172'];
      for (let i = 0; i < ACT; i++) {
        const q = L[i]; A.setActive(i, !!q); if (!q) continue; A.setBase?.(i, q.y || 0); const T = q.sd === 1 ? this.away : this.home, two = r() < 0.72;
        A.setLook(i, { outfit: 'casual', shirt: two ? T.primary : T.secondary, shorts: legs[Math.floor(r() * 4)], socks: '#e9e4d8', skin: SKINS[Math.floor(r() * SKINS.length)], hair: hair[Math.floor(r() * 5)], cap: q.role === 'm' || r() < 0.35 ? T.secondary : undefined, pants: q.role === 'm' || undefined });
        A.setProp(i, q.prop || 'none', q.prop ? { color: T.primary, color2: T.secondary } : {}); A.place(i, q.x, q.z, q.ry); q.st = '';
      }
      this._stances(); this.setQuality(this.rich);
    } catch (e) { console.warn('Torcida: atores desligados,', e?.message || e); this._dropActors(); }
  }
  /** Elenco com o estado mandando: bateria e bandeiras da organizada no setor dela, duas bandeiras no meio do lado do fundo e a batucada do canto visitante. Torcedor comum é da massa. */
  _castA(put) {
    const A = this.A, L = this.cast, r = rng(777 + this.level), PLAY = { caixa: 'ev-caixa', repique: 'ev-repique', chocalho: 'ev-chocalho' }; if (A.closedDoors) return;
    for (const b of this.band) { const own = b.inst === 'surdo' || b.inst === 'tamborim' || b.inst === 'flag'; L.push({ sd: 2, role: b.inst === 'flag' ? 'f' : b.inst === 'mestre' ? 'm' : 'd', prop: own ? b.inst : undefined, gear: own || b.inst === 'mestre' ? null : b.inst, play: PLAY[b.inst] || (b.inst === 'mestre' ? 'ev-mestre' : 'drum'), x: this.o.x + b.x, y: b.y, z: this.o.z + b.z, ry: b.ry, k: r() }); }
    if (this.sec?.kind !== 'side') { put(0, 'f', -3.4, 0.1, 'flag'); put(0, 'f', 3.4, 0.1, 'flag'); }
    if (A.awayFans) { put(1, 'f', -1.9, 0.1, 'flag'); put(1, 'd', -0.8, 0, 'surdo'); if (A.guestBand > 1) put(1, 'd', 1.1, 0, 'tamborim'); }
    L.length = Math.min(L.length, ACT);
  }
  _dropActors() { try { this.actors?.group?.removeFromParent(); this.actors?.dispose?.(); } catch { /* já caiu */ } this.actors = null; this.Actors = null; this.cast = []; }
  _stances() {
    if (!this.actors) return;
    for (let i = 0; i < this.cast.length; i++) {
      const q = this.cast[i], s = this.side[q.sd], n = s.wave < 0.35 ? 'hands' : s.name, up = n === 'goal' || n === 'win' || n === 'party' || n === 'entrance', bad = n === 'lost' || n === 'hands' || n === 'worry', rest = n === 'rest'; let st;
      if (q.sd !== 1 && this.A?.protest && n !== 'goal') st = q.role === 'f' || q.prop ? 'play' : 'ev-cross'; else if (n === 'hush' || n === 'gutted') st = q.role === 'f' || q.prop === 'surdo' ? 'play' : q.k < 0.7 ? 'tense' : 'play'; else if (n === 'riot') st = q.role === 'p' ? 'party' : 'play';
      else if (q.role === 'd' || q.role === 'm') st = n === 'lost' ? (q.k < 0.5 && !q.gear ? 'tense' : 'play') : rest ? 'play' : q.play || 'drum'; else if (q.role === 'f') st = n === 'lost' || rest ? 'play' : 'wave'; else if (q.role === 'l') st = up ? 'party' : bad ? 'tense' : 'lean'; else st = bad ? 'tense' : rest ? 'play' : up || q.k < 0.35 + this.intensity * 0.6 ? 'party' : 'play';
      if (st !== q.st) { q.st = st; this.actors.setStance(i, st); }
    }
  }

  setVisible(v) { v = !!v; if (this.group.visible === v) return; this.group.visible = v; if (!v) this._reset(); }
  setIntensity(v) { this.intensity = clamp(+v || 0, 0, 1); }
  /** 'high' | 'low', ou o objeto de quality.js: { crowd: 0..1, near: 0..1 }. crowd é a riqueza (corpo de perto, faces, bandeiras, fumaça), nunca a lotação. */
  setQuality(q) {
    const o = q && typeof q === 'object' ? { crowd: clamp(+(q.crowd ?? 1), 0, 1), near: clamp(+(q.near ?? 1), 0, 1) } : q === 'low' ? { crowd: 0.5, near: 0 } : { crowd: 1, near: 1 }, lo = o.crowd < 0.65; this.rich = o; this.quality = lo ? 'low' : 'high'; this.mass.setQuality({ near: NEAR * o.near * (lo ? 0 : o.crowd), lite: lo }); this.flags.mesh.count = Math.round(this.flags.full * (lo ? 0.5 : 1)); this.fx.setQuality(this.quality);
    if (this.actors) this.cast.forEach((c, i) => { try { this.actors.setActive(i, !lo || c.role !== 'p' || c.sd === 1); } catch { /* segue */ } });
  }
  /** A batida do som, para palma, pulo e bandeira caírem juntos: { bpm, phase } de audio.beat() (fase de um compasso de dois tempos). Chame a cada 0,1 a 0,5 s; null volta ao passo próprio, 140 por minuto. */
  setBeat(b) { if (!b || !(b.bpm > 40 && b.bpm < 260)) { this.drift = 0; this.bps = BPS; return; } this.bps = b.bpm / 60; if (this.reduced) return; let d = 2 * fr(+b.phase || 0) - (this.beat % 2); d -= 2 * Math.round(d / 2); this.drift = Math.abs(d) < 0.02 ? 0 : d; }
  /** Em que pé está o jogo: { minute, half }. Comanda quem chega atrasado, a ola e quem vai embora cedo; o placar vem de setScore. */
  setMoment(m) { this.life.moment(m || {}); }
  setScore(h, a) { this.raiz.setScore(+h || 0, +a || 0); this.life.score(+h || 0, +a || 0); }
  focus(side) { return this.foc[side === 'away' || side === 1 ? 1 : 0]; }

  _reset() { this.fx.clear(); this.fx.t = 0; this.items.length = 0; this.shown.monitor = this.shown.screen = null; Object.assign(this.hole, { k: 0, to: 0, f: 0, fTo: 0 }); this.mass.U.uHole.value.w = this.mass.U.uHole2.value.y = 0; this.guards.drop('cordon'); this.waveT = 22; this.tell = !!this.A; for (const s of this.side) { s.name = 'base'; s.left = 0; s.wave = 99; } this.brain.reset(); this.sitTo = this.mosaic = this.mosaicT = this.roll = 0; this.bigFrom = this.bigTo = 0; this.t = 0; this.saluteAt = this.keyAt = -99; this.beat = this.drift = 0; this.side.forEach((s) => { this._target(s); s.cur.set(s.to); }); }
  _mood(i, name, d = 0, force = false) {
    if (i === 0 && this.sec) this._mood(2, name === 'lost' && (this.A?.organized ?? 0.6) > 0.5 && !force ? 'support' : name, d, force || name === 'lost'); // a organizada não para de cantar quando o time leva
    const s = this.side[i]; if (!force && s.left > 0 && RANK[name] < RANK[s.name]) return; s.name = name; s.d = d; s.left = MOOD[name] ? MOOD[name][7] : 2.2; this._target(s); }
  /** Alvo de cada humor; os sem tabela dependem da intensidade do jogo ou do perigo do lance. */
  _target(s) {
    const A = this.A, I = A ? clamp(this.intensity + 0.16 * A.hype + 0.1 * A.tension, 0, 1) : this.intensity, d = s.d, M = MOOD[s.name], to = s.to, org = s === this.side[2]; s.still = s.name === 'hush' ? 1 : s.name === 'gutted' || s.name === 'hope' ? 0.6 : 0; s.prot = A?.protest ? (org ? 1 : this.sec ? 0.22 : 0.45) * (s.name === 'goal' || s.name === 'party' ? 0.3 : 1) : 0;
    if (org && !M) { const k = A?.organized || 0; to[0] = 1.15; to[1] = clamp(0.35 + 0.5 * k + 0.3 * I, 0, 1); to[2] = s.name === 'worry' ? 0.12 * d : 0; to[3] = to[5] = 0; to[4] = 0; to[6] = 0.55 + 0.3 * I; return; } if (org && s.name === 'rest') { to.fill(0); to[0] = 0.35; to[4] = 0.4; to[6] = 0.02; return; }
    if (M) { for (let k = 0; k < 7; k++) to[k] = M[k]; return; }
    if (s.name === 'attack') { to[0] = 0.75 + 0.3 * d; to[1] = 0.12 + 0.3 * I + 0.25 * d; to[2] = 0.34 * d; to[3] = to[4] = to[5] = 0; to[6] = 0.35 + 0.3 * d; } else if (s.name === 'worry') { to[0] = 0.3; to[1] = 0; to[2] = 0.22 + 0.4 * d; to[3] = to[4] = 0; to[5] = 0.12 + 0.25 * d; to[6] = 0.12; } else if (A?.protest && s === this.side[0]) { to[0] = 0.12; to[1] = to[2] = 0; to[3] = 0.25; to[4] = 0; to[5] = 0.22; to[6] = 0.06; } else { to[0] = 0.42 + 0.6 * I; to[1] = 0.03 + 0.62 * I * I; to[2] = 0; to[3] = 0; to[4] = 0.1; to[5] = 0; to[6] = 0.2 + 0.35 * I; }
  }
  cue(type, data = {}) {
    if (!this.ready || !this.group.visible) return; const d = data || {}, a = d.side === 'away' ? 1 : 0, b = 1 - a; this.life.cue(type, d, a);
    if (type === 'goal' || type === 'miss' || type === 'save' || type === 'keyplay' || type === 'halftime' || type === 'fulltime') this.brain.replyUntil = 0;
    switch (type) {
      case 'salute': this.sitTo = 0; this._salute(); break;
      case 'entrance': this.sitTo = 0; this._mood(0, 'entrance'); this._mood(1, 'entrance'); this._entrance(); break;
      case 'kickoff': this.sitTo = 0; this.tell = !!this.A; for (const s of this.side) if (RANK[s.name] < 3 || s.left < 2) { s.name = 'base'; s.left = 0; } else s.left = Math.min(s.left, 2.5); this.mosaicT = this.A ? Math.min(this.mosaicT, this.t + 3) : 0; this.bigTo = Math.min(this.bigTo, this.t + 1.5); break;
      case 'attack': { const k = clamp(d.danger ?? 0.5, 0, 1); this.sitTo = 0; this._mood(a, 'attack', k); if (k > 0.3) this._mood(b, 'worry', k); break; }
      case 'goal': this.sitTo = 0; this._mood(a, 'goal'); this._mood(b, 'lost'); this._goal(a, d); break;
      case 'miss': case 'save': { const k = this.t - this.keyAt < 7; this._mood(a, 'hands', 0, k); this._mood(b, k ? 'saved' : 'relief', 0, k); this.keyAt = -99; break; }
      case 'keyplay': this._keyplay(d, a, b); break;
      case 'incident': if (d.phase === 'start') this.brain.commotion(d.kind, a); return;
      case 'foul': case 'card':
        this._mood(b, 'boo');
        if (type === 'card') {
          this._mood(a, d.color === 'red' ? 'hands' : 'boo');
          this.brain.commotion(d.color, a);
        }
        break;
      case 'halftime': this.sitTo = 1; this._mood(0, 'rest'); this._mood(1, 'rest'); for (const s of this.side) if (s.name !== 'rest') { s.name = 'rest'; s.left = 1e9; s.d = 0; this._target(s); } break;
      case 'fulltime': this.sitTo = 0; if (d.winner === 'home' || d.winner === 'away') { const w = d.winner === 'away' ? 1 : 0; this._mood(w, 'win'); this._mood(1 - w, 'lost'); this._volley(w, 0.5, 12, null); this._flares(w, 0.4, 8); this._paper(w, 0.3, 0.6); } else { this._mood(0, 'applause'); this._mood(1, 'applause'); } break;
      default: return;
    }
    this._stances();
  }

  /**
   * Lance decisivo visto do gramado (contrato 20.3). `side`: o time que ataca. Na espera, a torcida do goleiro atrapalha o batedor e a do batedor não respira;
   * na batida todo mundo levanta junto; o desfecho vem de goal, save ou miss (ou de `result`, se nenhum deles chegar).
   */
  _keyplay(d, a, b) {
    const pen = d.kind === 'penalty', still = pen || d.kind === 'free-kick'; switch (d.phase) {
      case 'setup': this.keyAt = this.t; this._mood(a, 'hope', pen ? 1 : 0.6, true); this._mood(b, still ? 'jeer' : 'worry', 0.8, true); break;
      case 'run': this.keyAt = this.t; if (still) { this._mood(a, 'hope', 1, true); this._mood(b, 'jeer', 1, true); } else { this._mood(a, 'attack', 1, true); this._mood(b, 'worry', 1, true); } break;
      case 'strike': this.keyAt = this.t; for (const i of [a, b]) { this._mood(i, 'strike', 0, true); this.side[i].wave = 0; } break;
      case 'result': if (d.outcome !== 'goal' && (this.side[a].name === 'strike' || this.side[a].name === 'hope' || d.kind === 'save')) { if (d.outcome || d.kind === 'save') { this._mood(a, 'hands', 0, true); this._mood(b, 'saved', 0, true); } else { this.side[a].left = Math.min(this.side[a].left, 0.6); this.side[b].left = Math.min(this.side[b].left, 0.6); } } this.keyAt = this.t; break;
      default:
    }
  }

  // ---- Festa
  _col(i) { return this.cols[i]; }
  _smokeCol(i) { const c = this.cols[i][lum(this.cols[i][0]) < 0.03 ? 1 : 0], l = lum(c); return l < 0.09 ? mix(c, '#ffffff', 0.12) : c; }
  _cueX(x) { return clamp(x / CAMPO.a, -1, 1); }
  /** Doze em sequência e um estouro maior no fim, mais fogos nas cores. `gx`: de que lado do campo a festa puxa. */
  _volley(i, t0, n, gx) {
    if (this._mute(i)) return;
    const r = this.rand, { x: ox, z: oz } = this.o, fx = this.fx, T = fx.t + t0, low = this.quality === 'low', roofed = !this.launch, S = this.spot[i], step = 0.27; const C1 = this._smokeCol(i), C2 = this.cols[i][1], cols = [C1.map((v) => Math.min(1, v * 1.25 + 0.04)), C2.map((v) => Math.min(1, v * 1.25 + 0.04))];
    const site = (x, k) => { // com cobertura, parte sai da geral e estoura na frente dela; parte sai de trás e estoura por cima
      const over = roofed && k; let bx = clamp(x, -16.5, 16.5), y = over ? this.top + 1.6 + r() * 2 : 5.2 + r() * 1.7, z = over ? this.zBack + 4 : -12.6 - r() * 1.4, fz = roofed && !k ? -12.7 : this.zBack, fy = over ? this.top - 1 : roofed ? 0.8 : 0.4; return [[ox + bx * 1.04 + (r() - 0.5) * 2.4, fy, oz + fz], [ox + bx, y, oz + z]];
    };
    for (let k = 0; k < n; k++) { const pull = gx === null ? (i ? S.x : 0) : gx, w = k % 3 === 2 ? 0.75 : 0.15, base = ((k * 5) % 12 / 11 * 2 - 1) * 15, x = base + (pull - base) * w + (r() - 0.5) * 2, [f, t] = site(x, k % 4 === 3); fx.rocket(T + k * step + r() * 0.06, f, t, { size: 0.35 + r() * 0.2, cueX: this._cueX(x) }); }
    const x = gx === null ? (i ? S.x * 0.8 : 0) : gx * 0.7, [f, t] = site(x, false); fx.rocket(T + n * step + 0.45, f, [t[0], t[1] + 0.5, t[2]], { size: 1, cueX: this._cueX(x) });
    const m = low ? 2 : 5; for (let k = 0; k < m; k++) { const q = (k % 2 ? 1 : -1) * (4 + (k * 3.7) % 11), X = q + ((gx ?? S.x) - q) * 0.35, [f2, t2] = site(X, k === 3); fx.rocket(T + 1.1 + k * 0.85, f2, t2, { size: 0.6, col: k % 2 ? [cols[1], cols[0]] : [cols[0], cols[0], [1, 1, 1]], cueX: this._cueX(X) }); }
  }
  /** Lado sem festa: arquibancada vazia, sem visitante, ou a casa em protesto. */
  _mute(i) { const A = this.A; return !!A && (A.closedDoors || (i ? !A.awayFans : A.protest)); }
  /** `n`: quantos sinalizadores; `L`: de quem. Com o estado mandando, só acende se match.atmosphere.flares for verdadeiro (force: o próprio incidente). */
  _flares(i, t0, dur, n = 0, L = null, force = false) {
    if (this.A && !force && (!this.A.flares || this._mute(i))) return; const org = this.A && !i && this.sec?.kind !== 'side' && this.O.length; if (!n && org) { this._flares(0, t0 + 0.15, dur, 3 + Math.round(this.A.organized * 2), this.O, force); n = 3; }
    const r = this.rand, S = this.spot[i]; L = L || (i ? this.V : this.N); n = Math.min(L.length, n || (this.quality === 'low' ? 2 : 4) + (this.level > 3 && !i ? 2 : 0)); const mix1 = i || L === this.O, c = this._smokeCol(i); if (!n) return; for (let k = 0; k < n; k++) { let best = L[0], bd = 1e9; const ax = i ? S.x : (k / (n - 1 || 1) * 2 - 1) * 9.5 + 1.5; for (let g = 0; g < 16; g++) { const p = L[Math.floor(r() * L.length)], e = mix1 ? r() : Math.abs(p.x - this.o.x - ax) + Math.abs(p.z - this.o.z - S.z) * 0.35; if (e < bd) { bd = e; best = p; } } this.fx.flare(this.fx.t + t0 + k * 0.35, best.x + 0.3, best.y + 2.25, best.z + 0.1, k % 3 === 2 ? mix(this.cols[i][1], '#ffffff', 0.1) : c, dur - k * 0.35, this._cueX(best.x - this.o.x)); }
  }
  _paper(i, t0, k) {
    if (this._mute(i)) return;
    const r = this.rand, L = i ? this.V : this.O?.length ? this.N.concat(this.O) : this.N, cols = [...this.cols[i], [0.93, 0.92, 0.88], [0.93, 0.92, 0.88]]; if (!L.length) return; const T = this.fx.t + t0, m = Math.round((i ? 6 : 12) * (0.6 + k * 0.4)); this.fx.at(T, 'confetti', 0);
    for (let j = 0; j < m; j++) { const p = L[Math.floor(r() * L.length)]; this.fx.burstPaper(T + r() * 1.6, p.x, p.y + 2.1, p.z, Math.round(62 * k * (this.level ? 1 : 0.6)), cols, Math.sin(p.ry), Math.cos(p.ry)); }
    for (let j = 0, n = Math.round(26 * k * this.fx.k); j < n; j++) { const p = L[Math.floor(r() * L.length)], v = 3.5 + r() * 3.5, s = (r() - 0.5) * 4, a = Math.sin(p.ry), b = Math.cos(p.ry); this.fx.roll(T + r() * 2.4, p.x, p.y + 2.2, p.z, a * v + b * s, 6.5 + r() * 3.5, b * v - a * s); }
  }
  _unroll(t0, dur) { if (this._mute(0)) return; this.bigFrom = this.t + t0; this.bigTo = this.t + t0 + dur; }
  /** Os times apontaram no túnel: o foguetório começa antes de eles pisarem no gramado, um rojão atrás do outro. */
  _salute() { if (this._mute(0)) return; this.fx.clear(); this.saluteAt = this.t; const r = this.rand, { x: ox, z: oz } = this.o, roofed = !this.launch, n = this.quality === 'low' ? 6 : 11; for (let k = 0; k < n; k++) { const x = ((k * 5) % 12 / 11 * 2 - 1) * 14 + (r() - 0.5) * 3, over = roofed && k % 3 === 2, y = over ? this.top + 1.8 + r() * 2 : 5.4 + r() * 1.8; this.fx.rocket(this.fx.t + 0.15 + k * 0.62 + r() * 0.2, [ox + x * 1.03, over ? this.top - 1 : 0.6, oz + (roofed && !over ? -12.7 : this.zBack)], [ox + x, y, oz + (over ? this.zBack + 4 : -12.8 - r() * 1.4)], { size: 0.4 + r() * 0.35, cueX: this._cueX(x) }); } this._flares(0, 1.2, 8); this._flares(1, 2.4, 6); this._mood(0, 'entrance'); this._mood(1, 'entrance'); }
  _entrance() { if (this.t - this.saluteAt > 14) this.fx.clear(); const M = this.A?.mosaic; if (M) this._showMosaic(7.5); this._volley(0, 0.35, 12, null); this._flares(0, M ? 5 : 0.2, 9); this._flares(1, 1, 6); this._paper(0, M ? 6 : 0.5, 1); this._paper(1, 1.2, 0.5); if (this.A?.mosaic) return; this._unroll(0.6, 7.5); if (this.level >= 4 && !this.A) this.mosaicT = this.t + 5.5; }
  /** Cartões para o alto. O bandeirão espera a vez dele para não cobrir o desenho. */
  _showMosaic(dur) { this.mosaicT = this.t + dur; this.bigFrom = this.bigTo = this.t; }
  _goal(i, d) {
    for (const s of i || !this.sec ? [] : [this.side[2]]) { s.wave = 0; s.ox = this.o.x + this.sec.cx; s.oz = this.o.z + this.sec.cz; }
    const s = this.side[i], S = this.spot[i], gx = Number.isFinite(d.x) ? Math.sign(d.x) * CAMPO.a : null; this.fx.clear();
    s.wave = 0; s.ox = this.o.x + (gx ?? S.x); s.oz = this.o.z + (gx === null ? S.z : 0);
    this._volley(i, 0.45, i ? 7 : 12, gx); this._flares(i, 0.5, 8.5); this._paper(i, 0.25, i ? 0.7 : 1); if (!i) this._unroll(3.2, 5);
  }

  update(dt) {
    if (!this.ready || !this.group.visible || !(dt > 0)) return; dt = Math.min(dt, 0.5); const calm = this.reduced ? 0.6 : 1; this.t += dt; this.time.value = this.t; { const k = dt * this.bps * (this.reduced ? 0.5 : 1), j = clamp(this.drift, -k * 0.3, k * 0.3); this.beat += k + j; this.drift -= j; }
    const U = this.mass.U, F = this.flags.U, e = 1 - Math.exp(-dt * 5); U.uT.value = this.t; U.uBeat.value = this.beat; let change = false; if (this.A) this._live(dt);
    for (let i = 0; i < 3; i++) {
      const s = this.side[i], was = s.wave; if (s.wave < 90) s.wave += dt; if (was < 0.35 && s.wave >= 0.35) change = true;
      if (s.left > 0) { s.left -= dt; if (s.left <= 0) { const n = MOOD[s.name]?.[8]; s.name = n || 'base'; s.left = n ? MOOD[n][7] : 0; change = true; } } this._target(s);
      const c = s.cur, to = s.to, snap = s.wave < 0.1 ? 1 : e; for (let k = 0; k < 7; k++) c[k] += (to[k] - c[k]) * snap;
      s.sNow = (s.sNow || 0) + ((s.still || 0) - (s.sNow || 0)) * e; s.pNow = (s.pNow || 0) + ((s.prot || 0) - (s.pNow || 0)) * e * 0.6; U.uP.value[i].set(0, 0, s.sNow, s.pNow);
      const w = c[6] * calm * (1 - 0.8 * s.pNow), up = clamp(0.25 + c[6] * 3, 0, 1) * (1 - 0.75 * s.pNow); F.uWave.value.setComponent(i, w); F.uUp.value.setComponent(i, up);
    }
    F.uT.value = this.t * calm; F.uBeat.value = this.beat; this.brain.I = this.A ? clamp(this.intensity + 0.16 * this.A.hype + 0.1 * this.A.tension, 0, 1) : this.intensity; this.brain.bps = this.bps; this.brain.update(dt, this.t, this.beat); this.walkers.update(dt, this.t); this.life.update(dt); this.mosaic += ((this.mosaicT > this.t ? 1 : 0) - this.mosaic) * (1 - Math.exp(-dt * 3.2)); U.uMosaic.value = this.mosaic < 0.01 ? 0 : this.mosaic; F.uFurl.value = this.A ? this.mosaic : 0; // as bandeiras do lance do mosaico descem enquanto os cartões estão no alto
    // Bandeirão desce em 1,4 s e recolhe em 1,2 s.
    const on = this.t > this.bigFrom && this.t < this.bigTo; this.roll = clamp(this.roll + (on ? dt / 1.4 : -dt / 1.2), 0, 1); const q = this.roll * this.roll * (3 - 2 * this.roll); this.big.mesh.visible = q > 0.01; this.big.U.uRoll.value = q; this.big.U.uT.value = this.t * calm; U.uCover2.value.x = q > 0.01 ? q : -1; this.life.slide(q); this.banners.U.uT.value = this.t * calm;
    const G = this.raiz.smokeAt; if (G.length && !this.A?.closedDoors) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.32; for (let i = 0; i < G.length; i++) this.fx.puff(this.o.x + G[i][0], G[i][1], this.o.z + G[i][2]); } } this.raiz.update(dt);
    if (change) this._stances(); if (this.actors) { try { this.actors.bpm = this.bps * 60; if (!this.reduced) this.actors.clock = this.beat / this.bps - dt; this.actors.update(dt); } catch (err) { console.warn('Torcida: atores desligados,', err?.message || err); this._dropActors(); } }
    this._gear(); this.guards.update(dt, this.t); this.fx.update(dt);
  }
  /** O que o estado comanda quadro a quadro: aviso para o som, ondas de sinalizador e o clarão da confusão. */
  _live(dt) {
    const A = this.A, H = this.hole, U = this.mass.U, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); if (this.tell) { this.tell = false; this.emit({ type: 'atmosphere', band: A.closedDoors ? 0 : A.band, organized: A.closedDoors ? 0 : A.organized, closedDoors: A.closedDoors, awayFans: A.awayFans, tension: A.tension, flares: A.flares, mosaic: A.mosaic, protest: A.protest, hype: A.hype }); }
    if (A.flares && !this._mute(0) && this.sitTo < 0.5) { this.waveT -= dt; if (this.waveT <= 0) { this.waveT = (34 + this.rand() * 26) * (1 - 0.35 * A.hype); this._flares(0, 0, 7, 2 + (A.hype > 0.5 ? 1 : 0), this.O.length ? this.O : null); } }
    H.k = Math.abs(H.to - H.k) < 0.002 ? H.to : ease(H.k, H.to, 1.6); if (H.f > 0.5 && this.guards.has('cordon') && this.guards.L.every((q) => q.tag !== 'cordon' || !q.path || q.j >= q.path.length)) H.fTo = 0; H.f = ease(H.f, H.fTo, 1.8); U.uHole.value.w = H.k; U.uHole2.value.y = H.f;
  }
  /** Instrumentos na mão dos ritmistas, coisas no gramado, monitor, tela no ar e grades. */
  _gear() {
    const G = this.gear, b = this.beat, t = this.t; G.begin(); if (this.actors) { const lo = this.cols[0]; for (const q of this.cast) if (q.gear) { const s = Math.sin(q.ry), c = Math.cos(q.ry), at = { caixa: [0.02, 0.95, 0.37], repique: [0.1, 1.0, 0.33], chocalho: [0, 1.58, 0.44] }[q.gear], on = q.st === q.play, bob = on ? 0.02 * Math.cos(b * 6.283) : 0, sh = q.gear === 'chocalho' ? (on ? 0.055 * Math.sin(b * Math.PI * 4) : -0.42) : 0; G.put(q.gear, q.x + c * at[0] + s * (at[2] + sh * 0.6), (q.y || 0) + at[1] + bob + sh, q.z - s * at[0] + c * (at[2] + sh * 0.6), q.ry, { s: 1.05, col: lo[q.k < 0.5 ? 0 : 1], rx: q.gear === 'caixa' ? 0.16 : 0 }); } }
    for (const q of this.items) { const u = t - q.t0; if (u < 0) continue; const k = Math.min(1, u / q.T), e = u - q.T, b1 = e > 0 && e < 0.34 ? 0.3 * Math.sin(e / 0.34 * Math.PI) * q.up : 0, y = q.y0 + (q.y1 - q.y0) * k + 4 * q.h * k * (1 - k) + b1, sp = Math.min(u, q.T + 0.3); G.put(q.kind, q.x0 + (q.x1 - q.x0) * k, y, q.z0 + (q.z1 - q.z0) * k, q.ry + sp * q.spin, { rx: q.tilt * k + (k < 1 || e < 0.3 ? sp * q.spin * 1.3 * (1 - Math.max(0, e) / 0.3) : 0), s: q.s, col: q.col }); }
    this.walkers.carry(G, b); this.life.draw(G, b, t); for (const q of this.rails) G.put('rail', q.x, q.y, q.z, q.ry, { col: [0.86, 0.6, 0.08] }); const M = this.shown.monitor, S = this.shown.screen; if (M) G.put('monitor', M.x, M.y, M.z, M.ry); if (S) { const p = clamp((t - S.t0 - 0.18) / TRACE, 0, 1); G.put('screen', S.x, S.y, S.z, S.ry, { p: p * p * (3 - 2 * p), s: 1.02 }); }
    G.end(t);
  }
  /**
   * Pedidos das cenas de corte, em coordenadas do gramado (as do diretor). Devolve o que a câmera precisa para enquadrar, ou null.
   *   front  { side }          frente do setor mais animado; para o mandante com organizada, o setor dela: { x, y, z, facing, width, empty, org }
   *   mood   { side, name }    humor à força: 'hush' (suspense), 'gutted' (festa cortada), 'riot', 'goal', 'boo', 'relief'...
   *   brawl  { on }            abre o clarão na divisa das torcidas e começa o empurra-empurra → { x, y, z, facing, width, u, n, rows }; on: false deixa o clarão menor, com a polícia no meio
   *   police {}                cordão com escudo sobe pelo clarão → segundos até fechar
   *   objects { x, z, n }      copos e chinelos caem perto do ponto; collect { x, z } recolhe o mais perto → { x, z } ou null
   *   flares { side, dur, n }  sinalizadores do incidente, mesmo com match.atmosphere.flares falso; smoke { x, z, dx, dz, w, reach, dur } banco de fumaça no gramado
   *   behind { goal: -1 | 1 }  arquibancada atrás de um gol: { x (primeira fila), y, top, rows, facing, away: fração de visitantes, people }
   *   ola { laps, lap }        começa a ola; hurry {} desce o povo pelos degraus até a mureta; exit { side, k, rate } gente indo embora
   *   monitor { x, z, ry } | null, screen { x, y, z, ry } | null, mosaic { dur }, clear
   */
  stage(cmd, d = {}) {
    if (!this.ready) return null; d = d || {}; const { x: ox, z: oz } = this.o, Y = 0.1, i = d.side === 'away' || d.side === 1 ? 1 : 0, r = this.rand, view = (z, w) => ({ x: z.x - ox, y: z.y, z: z.z - oz, facing: z.ry, width: w, u: z.u, n: z.n, rows: z.rows.length, top: z.rows.at(-1).y });
    switch (cmd) {
      case 'front': { const org = !i && this.sec && this.sec.kind !== 'side' && !d.main, q = this.foc[org ? 2 : i], b = org ? 0.8 : this.level ? 1.2 : 0.6; return { x: q.center.x - ox + Math.sin(q.facing) * b, y: q.y || 0, z: q.center.z - oz + Math.cos(q.facing) * b, facing: q.facing, width: q.width, empty: !!q.empty, org: !!org }; }
      case 'mood': this._mood(i, d.name, d.k || 0, true); this._stances(); return null;
      case 'behind': return this.life.behind(d.goal < 0 ? -1 : 1);
      case 'ola': this.brain.startOla(d); return null;
      case 'hurry': this.life.rush(i); return null;
      case 'exit': this.life.leave(i, d.k ?? 0.3, d.rate || 12, true); if (!i) this.life.leave(2, (d.k ?? 0.3) * 0.4, d.rate || 12, true); return null;
      case 'brawl': {
        const H = this.hole, U = this.mass.U; if (d.on === false) { H.fTo = 0; H.to = this.zone && H.k > 0 ? 0.62 : 0; return null; } const S = this.sec, back = S ? { x: ox + S.cx + S.u[0] * S.w * 0.5, z: oz + S.cz + S.u[1] * S.w * 0.5, ry: S.ry } : { x: ox + (this.level ? 6 : 5), z: oz + (this.spot[0].z - 0.5), ry: 0 }; const Z = this.zone = this.zone || rift(this.P, back); if (!Z) return null;
        this.brain.commotion('crowd:brawl', i, Z);
        const f = Z.rows[0], l = Z.rows.at(-1), dep = Math.hypot(l.x - f.x, l.z - f.z), R = this.level > 2 ? 2.3 : this.level ? 2 : 1.7; U.uHole.value.set(Z.x, Z.z, R, H.k); U.uHoleU.value.set(Z.u[0], Z.u[1], Z.n[0], Z.n[1]); U.uHole2.value.set(dep / 2 + 0.5, H.f, -dep / 2); H.to = 1; H.fTo = 1; if (this.actors) this.cast.forEach((q, j) => { if (Math.hypot(q.x - Z.x, q.z - Z.z) < R + 1.6) this.actors.setActive(j, false); }); /* no corte: ritmista não fica no meio do clarão */ this._mood(0, 'riot', 0, true); this._mood(1, 'riot', 0, true); this._stances();
        this.fx.plume(this.fx.t + 0.4, f.x - Z.n[0] * 0.8, f.y + 0.3, f.z - Z.n[1] * 0.8, [0.82, 0.82, 0.84], 5, 34, 0.8); if (dep > 2) this.fx.plume(this.fx.t + 1.6, l.x, l.y + 0.3, l.z, this._smokeCol(1), 4.5, 26, 0.8); return view(Z, R * 2 + 5);
      }
      case 'police': { const Z = this.zone; if (!Z) return 0; const G = this.guards; if (G.has('cordon')) return 0; G.drop('line'); const F = Z.rows[0], base = [F.x + Z.n[0] * 1.15, F.y > 0.3 ? 0.05 : 0, F.z + Z.n[1] * 1.15], rows = Z.rows.slice(0, 7).filter((q, i, L) => !i || q.y > 0.3 || i % 2 === 0 || L.length < 3), safe = (x, y, z) => { const [a, b] = this._offGoal(x - ox, z - oz); return [a + ox, y, b + oz]; }, P = (q, a) => safe(q.x + Z.u[0] * a, q.y, q.z + Z.u[1] * a), B = (a) => safe(base[0] + Z.u[0] * a, base[1], base[2] + Z.u[1] * a); let k = 0; // no chão, uma dupla a cada duas fileiras: ninguém em cima de ninguém
        for (let j = rows.length - 1; j >= 0; j--) for (const s of [-1, 1]) { const a = s * 0.62, start = B(s * (3.2 + 0.85 * (k >> 1))); G.add({ kind: 'police', x: start[0], y: start[1], z: start[2], ry: Math.atan2(Z.u[0] * s, Z.u[1] * s) + s * 0.35, path: [B(a), ...rows.slice(0, j + 1).map((q) => P(q, a))], wait: (k >> 1) * 0.34, brace: 1, tag: 'cordon', speed: 3.1 }); k++; }
        for (const s of [-1, 1]) for (const m of [1.75, 2.75]) { const q = B(s * (m + 6)), e = B(s * m); G.add({ kind: 'police', x: q[0], y: q[1], z: q[2], ry: Z.ry + Math.PI, path: [e], wait: 0.3 + m * 0.2, brace: 1, tag: 'cordon', speed: 3.1 }); } return 1.6 + rows.length * 0.46; }
      case 'objects': { const f = this.stage('front', { side: d.side, main: true }), n = Math.min(d.n || 12, this.reduced ? 7 : 18), K = ['cup', 'flip', 'cup', 'paper', 'flip', 'cup'], T = this.t, sx = Math.sign(d.x || 1), from = d.from || (this.level > 2 || !f ? [d.x + sx * 4.5, 3, d.z + Math.sign(d.z || -1) * 4] : [d.x + sx * 3, 1.8, d.z + Math.sign(d.z || -1) * 2.6]); for (let j = 0; j < n; j++) { const a = r() * 6.28, q = 0.35 + Math.sqrt(r()) * 2, k = K[j % 6]; this.items.push({ kind: k, x0: ox + from[0] + (r() - 0.5) * 3, y0: from[1] + r() * 1.4, z0: oz + from[2] + (r() - 0.5) * 3, x1: ox + d.x - sx * 0.5 + Math.sin(a) * q, y1: Y + (k === 'cup' ? 0.07 : 0.01), z1: oz + d.z - Math.sign(d.z || -1) * 0.5 + Math.cos(a) * q, t0: T + (d.gap ?? 0.12) * j + r() * 0.1, T: 0.75 + r() * 0.3, h: 1.1 + r() * 0.9, spin: 6 + r() * 8, tilt: k === 'cup' ? 1.5 : 0, ry: r() * 6, up: k === 'flip' ? 1 : 0.7, s: k === 'flip' ? 1.35 : 1.45, col: k === 'flip' ? this.cols[r() < 0.6 ? 0 : 1][j % 2] : null }); } return { n }; }
      case 'collect': { let b = -1, bd = d.r || 1.2; this.items.forEach((q, j) => { if (q.gone) return; const l = Math.hypot(q.x1 - ox - d.x, q.z1 - oz - d.z); if (l < bd) { bd = l; b = j; } }); if (b < 0) return null; const [q] = this.items.splice(b, 1); return { x: q.x1 - ox, z: q.z1 - oz }; }
      case 'left': return this.items.filter((q) => !q.gone).map((q) => ({ x: q.x1 - ox, z: q.z1 - oz }));
      case 'flares': this._flares(i, d.at || 0, d.dur || 8, d.n || 5, i ? this.V : this.O?.length ? this.O : this.N, true); return null;
      case 'smoke': this.fx.bank(this.fx.t + (d.at || 0), ox + d.x, oz + d.z, d.dx, d.dz, d.w || 9, d.reach || 14, mix(this._smokeCol(i), '#ffffff', 0.3), d.dur || 6, d.n || 90); return null;
      case 'monitor': this.shown.monitor = d.x === undefined ? null : { x: ox + d.x, y: Y, z: oz + d.z, ry: d.ry || 0 }; return null;
      case 'screen': this.shown.screen = d.x === undefined ? null : { x: ox + d.x, y: Y + (d.y || 0), z: oz + d.z, ry: d.ry || 0, t0: this.t }; return null;
      case 'mosaic': if (this.A?.mosaic) this._showMosaic(d.dur || 6); return null;
      case 'clear': this.items.length = 0; this.shown.monitor = this.shown.screen = null; return null;
      default: return null;
    }
  }
  dispose() { if (this.dead) return; this.dead = true; this.ready = false; this._dropActors(); this.offQuality(); this.life.dispose(); this.mass.dispose(); this.flags.dispose(); this.big.dispose(); this.banners.dispose(); this.raiz.dispose(); this.fx.dispose(); this.gear.dispose(); this.guards.dispose(); this.group.removeFromParent(); }
}
