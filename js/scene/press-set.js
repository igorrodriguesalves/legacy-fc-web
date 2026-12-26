// Os cenários das cenas de corte da imprensa (cutscenes-press.js) e a ligação da imprensa com a partida.
//
// MatchPress é o que match.js precisa conhecer: start(estádio, estado), update(dt, bola), cue(c), stop() e hook(comando, dados), que vira `press` nos ganchos
// das cenas. O roteiro pede o cenário ('open'), recebe gente emprestada da beira do campo ('cast') e devolve tudo no fim ('close').
import * as THREE from './three.js';
import { C, shade, mix } from './geo.js';
import { solid } from './props.js';
import { brandingOf } from './brands.js';
import { pressOf } from './press.js';
import { PressMesh, mic, shoulderCam, tvHead, tripod, photoCam, star, chestTag, notepad, panelCell, deskMic, radinho, crest, INK, STEEL } from './press-mesh.js';
import { CREW, chair } from './press-kit.js';

export { pressCaption } from './cutscenes-press.js';
export { CREW };
const PI = Math.PI, H = PI / 2, SKINS = ['#f1c7a3', '#b97a50', '#d9a077', '#8d5836', '#e6b48c', '#5f3a25'], HAIRS = ['#17110e', '#3a2416', '#0f0c0b', '#5b3a1e', '#231812', '#8b8580'], hex = (c) => `#${new THREE.Color(...C(c)).getHexString()}`;

// ---- Desenho
/** Painel de entrevista em pé: na várzea, lona em dois bambus; nos outros, estrutura de alumínio com base. (x, z) é o meio, de frente para +z. */
function backdrop(k, B, club, x, z, W, Hh, y0, rag) {
  const cols = 7, rows = 5; k.push(x, 0, z); const cell = panelCell(k, B, club, { cols, rows, w: 896, h: 448, rag });
  if (rag) { for (const s of [-1, 1]) { k.limb([s * (W / 2 + 0.12), 0, -0.02], [s * (W / 2 + 0.08), Hh + y0 + 0.4, -0.02], 0.045, 0.035, '#c9a45a', 6); for (const h of [0.7, 1.4, 2.1]) k.cyl(s * (W / 2 + 0.1), h, -0.02, 0.052, 0.052, 0.04, '#8d6b34', { seg: 6 }); for (const h of [y0 + 0.08, y0 + Hh - 0.08]) k.limb([s * W / 2, h, 0], [s * (W / 2 + 0.12), h + 0.05, 0], 0.012, 0.012, '#efe6d0', 3); k.limb([s * (W / 2 + 0.1), Hh, 0], [s * (W / 2 + 0.75), 0, -0.6], 0.01, 0.01, '#efe6d0', 3); } }
  else { k.box(0, y0 - 0.06, -0.06, W + 0.12, Hh + 0.12, 0.07, '#c9d1d6', { r: 0, ao: 0 }); for (const s of [-1, 1]) { k.box(s * W * 0.36, 0, -0.1, 0.1, y0 + 0.1, 0.1, STEEL, { r: 0 }); k.box(s * W * 0.36, 0, -0.05, 0.12, 0.05, 1, STEEL, { r: 0 }); } }
  // Pano em gomos: a lona da várzea embarriga um pouco.
  if (!rag) k.label(cell, 0, y0, -0.02, 0, W, Hh); else { const n = 10, bow = (u) => -0.09 * Math.sin(u * PI) - 0.02 * Math.sin(u * 23), G = k.glow; for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, P = [[u, 0], [v, 0], [v, 1], [u, 1]]; for (const q of [0, 1, 2, 0, 2, 3]) { const [a, b] = P[q]; k.white = [cell, a, 1 - b]; k.vert(k.B, [(a - 0.5) * W, y0 + b * Hh - (1 - b) * 0 - 0.05 * Math.sin(a * PI) * b, bow(a)], [1, 1, 1]); } } k.white = null; k.glow = G; k.quad([-W / 2, y0, -0.12], [W / 2, y0, -0.12], [W / 2, y0 + Hh - 0.06, -0.12], [-W / 2, y0 + Hh - 0.06, -0.12], '#cfc6ae'); } k.pop();
}
const bottle = (k, x, y, z) => { k.cyl(x, y, z, 0.035, 0.035, 0.19, '#a9d8ea', { seg: 7 }); k.cyl(x, y + 0.19, z, 0.016, 0.016, 0.04, '#2f6fb0', { seg: 6 }); k.cyl(x, y + 0.06, z, 0.0365, 0.0365, 0.07, '#ffffff', { seg: 7, cap: false }); };
/** Mesa de coletiva com saia nas cores do clube, o escudo, os microfones dos veículos e as plaquetas. (x, z) é o meio; a plateia fica em +z. */
export function confTable(k, x, z, W, press, club, { seats = 2, names = true, rag = false, top = 0.78 } = {}) {
  k.push(x, 0, z); if (rag) { for (const i of [-1, 1]) for (const j of [-0.25, 0.25]) k.limb([i * (W / 2 - 0.06), 0, j], [i * (W / 2 - 0.12), top, j * 0.9], 0.026, 0.026, '#d9dde0', 5); k.box(0, top - 0.05, 0, W, 0.05, 0.66, '#f0bd1f', { r: 0 }); for (let i = 0; i < Math.round(W / 0.24); i++) k.quad([-W / 2 + i * 0.24, top - 0.34, 0.345], [-W / 2 + (i + 1) * 0.24, top - 0.34, 0.345], [-W / 2 + (i + 1) * 0.24, top, 0.335], [-W / 2 + i * 0.24, top, 0.335], i % 2 ? '#fbf6e6' : hex(club.c1)); }
  else { k.box(0, 0.02, 0.05, W, top - 0.07, 0.56, club.c1, { r: 0, ao: 0.25 }); k.box(0, top - 0.06, 0, W + 0.16, 0.06, 0.74, '#f3f1ea', { r: 0 }); k.box(0, 0.02, 0.335, W + 0.02, 0.1, 0.02, club.c2, { r: 0 }); const c = k.cell('escudo-mesa', 128, 128, (g, w, h) => { g.fillStyle = hex(club.c1); g.fillRect(0, 0, w, h); crest(g, w / 2, h / 2, h * 0.84, hex(club.c1), hex(club.c2), club.short); }); k.label(c, 0, 0.17, 0.346, 0, 0.5, 0.5); }
  const L = press.outlets, n = Math.max(rag ? 3 : 4, Math.min(L.length, rag ? 4 : 7)), foam = [null, '#c8231f', null, '#f2b81c', '#2f6fb0', null, '#f07a1a']; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0; deskMic(k, L[i % L.length], u * Math.min(W * 0.36, 0.17 * n), top, 0.13 + 0.09 * Math.cos(u * PI), u * 0.7, { h: 0.2 + (i % 3) * 0.05, foam: foam[i % 7], lean: 0.55 }); }
  if (rag) { radinho(k, W * 0.36, top, 0.02, -0.3, 0.8); for (const [a, b] of [[-0.42, 0.18], [0.34, 0.2]]) { k.push(a, top, b, a); k.box(0, 0, 0, 0.09, 0.015, 0.17, '#15181b', { r: 0 }); k.box(0, 0.015, 0, 0.075, 0.003, 0.15, '#7fc4e0', { r: 0, mat: 'glow' }); k.pop(); } bottle(k, -W * 0.36, top, -0.05); }
  else for (let i = 0; i < seats; i++) { const a = (i - (seats - 1) / 2) * (W / Math.max(2, seats)) * 0.95; bottle(k, a + 0.36, top, -0.12); if (names) { k.push(a - 0.42, top, 0.24, 0, -0.3); k.box(0, 0, 0, 0.4, 0.12, 0.015, '#ffffff', { r: 0 }); k.box(0, 0.02, 0.009, 0.3, 0.03, 0.002, hex(club.c1), { r: 0 }); k.box(0, 0.065, 0.009, 0.22, 0.02, 0.002, '#8d989e', { r: 0 }); k.pop(); } } k.pop();
}
/** Sala fechada da coletiva: piso, quatro paredes, forro com luminárias, porta e o relógio. */
function hall(k, club, x0, x1, z0, z1, h) {
  const wall = mix('#eef0ec', club.c1, 0.06), base = shade(mix(club.c1, '#20262b', 0.35), 1), q = (a, b, c, d, col, top) => k.quad(a, b, c, d, col, 'matte', top), y = 0.012; q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], '#5d676d', '#6c777d'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) { const a = x0 + (x1 - x0) * i / 6, b = z0 + (z1 - z0) * j / 6, c = (x1 - x0) / 6, d = (z1 - z0) / 6; q([a, y + 0.0015, b + d], [a + c, y + 0.0015, b + d], [a + c, y + 0.0015, b], [a, y + 0.0015, b], '#566067', '#566067'); }
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) { q([a[0], 0.9, a[1]], [b[0], 0.9, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], shade(wall, 0.9), wall); q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 0.9, b[1]], [a[0], 0.9, a[1]], shade(base, 0.8), base); }
  k.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], '#8f9698', 'glow'); for (const i of [-0.27, 0.27]) for (const j of [0.2, 0.52, 0.84]) { const a = (x0 + x1) / 2 + (x1 - x0) * i, b = z0 + (z1 - z0) * j; k.quad([a - 0.75, h - 0.02, b + 0.32], [a + 0.75, h - 0.02, b + 0.32], [a + 0.75, h - 0.02, b - 0.32], [a - 0.75, h - 0.02, b - 0.32], '#fffbe8', 'glow'); }
  // Fundo da plateia: porta dupla, quadro e o rodapé claro. Lado: escudo grande.
  k.push(2.4, 0, z1 - 0.03, PI); k.box(0, 0, 0, 1.7, 2.25, 0.06, '#f7f3ea', { r: 0 }); for (const s of [-0.4, 0.4]) { k.box(s, 0, 0.03, 0.76, 2.12, 0.05, '#7a4a2b', { r: 0 }); k.box(s * 0.25, 1, 0.07, 0.05, 0.2, 0.05, '#f2c14e', { r: 0 }); } k.pop(); k.push(-1.8, 1.25, z1 - 0.03, PI); k.box(0, 0, 0, 1.9, 1.05, 0.05, INK, { r: 0 }); k.box(0, 0.05, 0.03, 1.76, 0.93, 0.02, '#4f9e4a', { r: 0, mat: 'glow' }); k.box(0, 0.05, 0.045, 0.02, 0.93, 0.01, '#e9f5e4', { r: 0, mat: 'glow' }); k.pop();
  const c = k.cell('escudo-parede', 128, 128, (g, w, hh) => { g.fillStyle = hex(wall); g.fillRect(0, 0, w, hh); crest(g, w / 2, hh / 2, hh * 0.88, hex(club.c1), hex(club.c2), club.short); }); for (const s of [-1, 1]) k.label(c, s > 0 ? x1 - 0.02 : x0 + 0.02, 1.15, -0.6, -s * H, 1.3, 1.3);
}

// ---- Cenários. `L` é o que o roteiro precisa saber: pontos em coordenadas do campo.
const FIELD_X = 10.2, ROOM = { x0: -4.7, x1: 4.7, z0: -3.7, z1: 5.3, h: 3.05 };
function build(kind, tier, press, B, club, side, time) {
  const k = new PressMesh({ time, size: 1024, seed: 21 }), rag = tier === 0, L = { tier, parts: {}, kind }, ox = side * FIELD_X, oz = -8.9, O = press.outlets, o = (i) => O[i % O.length], lead = press.liveBy || press.by.tv || press.by.radio || o(0); let room = false;
  if (kind === 'interview') { backdrop(k, B, club, ox, oz, 5.4, 2.5, 0.16, rag); Object.assign(L, { x: ox, z: oz, star: [ox + 0.1, oz + 1.0] }); if (tier > 1) for (const s of [-1, 1]) { k.push(ox + s * 3.4, 0, oz + 1.2, s * 0.5); k.box(0, 0, 0, 0.05, 1, 0.05, STEEL, { r: 0 }); k.cyl(0, 0, 0, 0.18, 0.16, 0.04, INK, { seg: 9 }); k.pop(); k.box(ox + s * 3.05, 0.86, oz + 0.7, 0.05, 0.07, 1.15, club.c1, { r: 0 }); } }
  else if (rag) { backdrop(k, B, club, ox, oz, 4.6, 2.35, 0.2, true); confTable(k, ox, oz + 1.55, 2.3, press, club, { rag }); chair(k, ox, oz + 0.95, 0, '#f3f1ea'); chair(k, ox + 0.85, oz + 0.95, 0, '#d8432f'); const S = [[-1.5, 5.0], [-0.5, 5.25], [0.55, 5.15], [1.55, 4.95], [-1.0, 6.35], [1.05, 6.4]].map(([a, b]) => [ox + a, oz + b]); S.forEach(([x, z], i) => chair(k, x, z, PI, ['#f3f1ea', '#d8432f', '#f3f1ea', '#f0bd1f'][i % 4])); Object.assign(L, { x: ox, z: oz, coach: [ox, oz + 0.95], aide: [ox + 0.85, oz + 0.95], table: [ox, oz + 1.55], seats: S, sit: 0.44, enter: [ox + side * -3.4, oz + 0.72], photo: [[ox - 1.9, oz + 2.4], [ox + 1.95, oz + 2.5]], cam: [ox + 2.8, oz + 4.6] }); }
  else {
    room = true; const R = ROOM; hall(k, club, R.x0, R.x1, R.z0, R.z1, R.h); const cell = panelCell(k, B, club, { cols: 7, rows: 5, w: 896, h: 448 }); k.box(0, 0.36, R.z0 + 0.06, 6.1, 2.52, 0.06, '#c9d1d6', { r: 0, ao: 0 }); k.label(cell, 0, 0.42, R.z0 + 0.1, 0, 5.98, 2.4); confTable(k, 0, -1.95, tier > 1 ? 3.7 : 3, press, club, { seats: 3 }); for (const x of [-1.16, 0, 1.16]) chair(k, x, -2.6, 0, x ? '#3b434a' : hex(club.c1));
    const S = []; for (const z of [0.55, 1.75]) for (const x of [-2.75, -1.5, 1.5, 2.75]) S.push([x + (z > 1 ? 0.25 : 0), z]); S.forEach(([x, z]) => chair(k, x, z, PI, '#e8e6de')); for (const [x, i] of [[-2.15, 0], [2.2, 1]]) { tripod(k, x, 3.5, 1.3, 0, PI); k.push(x, 1.34, 3.5, PI + x * 0.14, 0.05); tvHead(k, [lead, o(1)][i], press.live); k.pop(); }
    Object.assign(L, { x: 0, z: R.z0, coach: [0, -2.58], aide: [1.16, -2.58], table: [0, -1.95], seats: S, sit: 0.44, enter: [-4.1, -2.95], photo: [[-3.7, -0.75], [3.75, -0.6]], cam: [-3.6, 3.4], room: R });
  }
  // Equipamento de mão, para quem o roteiro vestir.
  const P = L.parts; P.mic = [lead, press.by.radio || o(1), o(2)].map((q) => k.part(() => mic(k, q, { size: 1.12, foam: rag ? '#f07a1a' : null }))); P.tag = [lead, press.by.radio || o(1), lead].map((q) => k.part(() => chestTag(k, q))); P.cam = [k.part(() => shoulderCam(k, lead, true))]; P.photo = [0, 1].map(() => k.part(() => photoCam(k, false))); P.star = [0, 1].map(() => k.part(() => star(k, 0.42))); P.pad = [0, 1, 2, 3].map(() => k.part(() => notepad(k)));
  const m = k.finish({ cast: false }); m.receiveShadow = !room; m.visible = false; return { k, L };
}

/** Gente emprestada da beira do campo para uma cena: mesmos comandos, um por linha do roteiro. */
class Extra {
  constructor(M, i, n) { this.M = M; this.A = M.actors; this.i = i; this.n = n; }
  look(role, o = {}) { const n = this.n, sk = { skin: SKINS[(n * 5 + 2) % 6], hair: HAIRS[(n * 7 + 1) % 6] }, col = o.color || ['#f4f1e8', '#c9dbe6', '#7fa3b8', '#e0c9a0', '#8a5a4a', '#4d6b5a', '#dfe8ee', '#b8654a'][n % 8]; this.A.setLook(this.i, { outfit: 'casual', pants: true, cap: false, shirt: col, shorts: n % 2 ? '#2b333b' : '#4d4438', beard: n % 3 === 0, hairStyle: ['short', 'bun', 'quiff', 'long', 'afro', 'buzz'][n % 6], ...(role === 'press' ? { vest: o.vest } : role === 'aide' ? { outfit: 'staff', shirt: hex(this.M.club.c1), trim: hex(this.M.club.c2), cap: false } : {}), ...sk, ...o.extra }); return this; }
  put(x, z, f, pose, o) { const A = this.A; A.setProp(this.i, 'none'); A.setBase?.(this.i, null); if (A.a?.[this.i]) A.a[this.i].base = 0; A.setActive(this.i, true); A.setStance(this.i, pose || 'play', { ...o, fade: 0.01 }); A.place(this.i, x, z, f); return this; }
  pose(name, o) { this.A.setStance(this.i, name, o); return this; }
  /** Muda uma opção da pose sem trocar de pose. */
  opt(o) { Object.assign(this.A.a[this.i].so, o); return this; }
  face(x, z) { this.A.lookAt(this.i, x, z); return this; }
  go(x, z, v, o) { this.A.goTo(this.i, x, z, { speed: v, ...o }); return this; }
  act(name, o) { return this.A.act(this.i, name, o); }
  /** Põe na mão (ou no peito) uma peça do cenário. */
  gear(kind, n = 0) { const S = this.M.set, k = S?.L.parts[kind]?.[n]; if (k) S.k.hold(k, this.A, this.i, { mic: 10, tag: 2, cam: 'gear', photo: 'gear', pad: 7 }[kind]); if (kind === 'photo') this.star = S?.L.parts.star[n]; return this; }
}

export class MatchPress {
  /** parent: grupo do campo (match.group); actors: elenco com CREW lugares livres a partir de `base`; ready(dt): avança esse elenco, quando ele não é o da partida. */
  constructor({ parent, actors, base, time, reduced = false, own = false }) { this.parent = parent; this.actors = actors; this.base = base; this.time = time; this.reduced = reduced; this.own = own; this.stadium = null; this.set = null; this.cache = new Map(); this.flashes = []; this.t = 0; this.club = { c1: C('#0b7a80'), c2: C('#f2c14e'), short: 'FC' }; }
  /** Chame em match.start(), com o estádio já de pé e stadium.setPress() feito. */
  start(stadium, state) { this.stop(); this.stadium = stadium?.press || null; this.ground = stadium?.group || null; this.sync(state); this.stadium?.enter(this.actors, this.base); }
  sync(state) { this.state = state; const c = state?.club; if (c?.colors) this.club = { c1: solid(c.colors.primary), c2: solid(c.colors.secondary), short: (c.short || 'FC').slice(0, 3) }; }
  cue(c) { this.stadium?.cue(c); }
  update(dt, ball) { this.t += dt; if (this.own) this.actors.update(dt); this.stadium?.update(dt, ball); if (this.set) { const k = this.set.k; k.follow(); for (const f of this.flashes) if (f.k) { if (this.t < f.to && this.t >= f.at) k.M[f.k].copy(k.M[f.g]).multiply(FRONT); else k.hide(f.k); } this.flashes = this.flashes.filter((f) => this.t < f.to); } }
  stop() { this.close(); this.stadium?.leave(); this.stadium = null; }
  /** Comandos do roteiro. Sem imprensa em cena, devolve null e o roteiro segue sem cenário. */
  hook(cmd, d = {}) {
    if (cmd === 'open') {
      this.close(); const state = this.state, press = pressOf(state, 'match'), B = brandingOf(state, 'club'), office = state?.buildings?.office, lv = d.tier ?? (d.kind === 'conference' ? Math.max(0, Math.min(3, office?.level | 0)) : Math.min(3, Math.max(0, press.level - 1))), side = d.side || -1, key = JSON.stringify([d.kind, lv, press.key, side, B.boards, B.training, B.shirts.home, this.club]); let S = this.cache.get(key);
      if (!S) { for (const q of this.cache.values()) q.k.dispose(); this.cache.clear(); S = build(d.kind, lv, press, B, this.club, side, this.time); this.cache.set(key, S); } this.set = S; this.parent.add(S.k.mesh); S.k.mesh.visible = true; if (S.L.room && this.ground) this.ground.visible = false; /* sala fechada: o estádio não aparece nem custa */ S.k.held.length = 0; S.k.M.forEach((m, i) => i && m.makeScale(0, 0, 0)); this.crew = this.stadium?.lend(true) || { actors: this.actors, base: this.base, count: CREW }; return S.L;
    }
    if (cmd === 'cast') { const n = Math.min(d.n || 1, this.crew?.count || 0); return Array.from({ length: n }, (_, i) => new Extra(this, this.base + i, i)); }
    if (cmd === 'flash') { const e = d.who, S = this.set; if (!S || !e?.star || this.reduced) return false; const g = S.L.parts.photo[S.L.parts.star.indexOf(e.star)]; this.flashes.push({ k: e.star, g, at: this.t, to: this.t + 0.085 }); return true; }
    if (cmd === 'lens') { this.set?.k.follow(); return null; } if (cmd === 'close') { this.close(); return null; } return null;
  }
  close() { if (!this.set) return; if (this.ground) this.ground.visible = true; this.set.k.mesh.visible = false; this.set.k.mesh.removeFromParent(); this.set.k.held.length = 0; this.set = null; this.flashes.length = 0; for (let i = 0; i < CREW; i++) this.actors.setActive(this.base + i, false); this.stadium?.lend(false); }
  dispose() { this.stop(); for (const q of this.cache.values()) q.k.dispose(); this.cache.clear(); }
}
const FRONT = new THREE.Matrix4().makeTranslation(-0.02, 0.12, 0.14);

