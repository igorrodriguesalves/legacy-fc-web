// O estádio da partida na proporção real, em metros (docs/ESCALA.md). Só nasce com a chave de escala ligada e em modo partida: a maquete do clube continua sendo stadium.js.
// Montagem aqui; peças em stadium-real-kit.js, arquibancada em stadium-real-mat.js, desenhos em stadium-real-low.js (0 a 2), stadium-real-high.js (3 a 5) e stadium-real-tent.js (6), perto em stadium-real-near.js.
import * as THREE from './three.js';
import { Builder, C, roundRect, rectPoly, circlePoly, textBits, lum, shade } from './geo.js';
import { STADIUM } from './layout.js';
import { REAL, RECUO, BEIRA, GENTE, ENTORNO } from './scale.js';
import { solid, inkOn, line, arc } from './props.js';
import { Screen, woodBench, beam } from './stadium-kit.js';
import { Ads } from './stadium-ads.js';
import { finishPitch } from './stadium-surface.js';
import { turfNoise } from './stadium-turf.js';
import { pitchField } from './stadium-field.js';
import { farFrame, farNet, finishNet } from './stadium-goal.js';
import { NoteBuilder, Lens } from './stadium-near.js';
import { StadiumLight, ceremony } from './stadium-light.js';
import { raiseTent } from './stadium-tent.js';
import { Slabs, slabs, finishStands } from './stadium-real-mat.js';
import { shelter, standExtras } from './stadium-real-kit.js';
import { realSteps } from './stadium-real-near.js';
import { lot, varzea, municipal } from './stadium-real-low.js';
import { interior, giant, arena } from './stadium-real-high.js';
import { colossus } from './stadium-real-tent.js';

const A = REAL.a, B = REAL.b, H = Math.PI / 2, BUILD = [lot, varzea, municipal, interior, giant, arena, colossus];
const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
/** Chão entre a grama e a mureta: [cor, sobra além do pé da primeira fileira, raio]. */
const FLOOR = [null, ['#93a552', 0, 6], ['#8ea85a', 0, 6], ['#c3bba9', 1.5, 8], ['#b9b3a4', 2, 14], ['#3f7f38', 1.5, 14], ['#3f7f38', 1.5, 17]];
/** Lote em volta, até a cidade: [meia largura, meia profundidade, raio, cor]. */
const LOTE = [[100, 82, 22, '#a3904f'], [100, 82, 16, '#a59a5c'], [100, 84, 14, '#b7ae8e'], [104, 84, 14, '#cdc3a6'], [112, 92, 26, '#d3cbbb'], [116, 98, 26, '#d3cbbb'], [128, 104, 30, '#d9d3c5']];

/** Campo simples de reserva: só entra se o gramado da frente ESCALA ainda não souber desenhar em metros. */
function plainPitch(b, lv, around) {
  const G = [['#c08d58', '#b98550'], ['#8f9f4a', '#87984a'], ['#74a844', '#69a03f'], ['#68ab43', '#579b3a'], ['#5fae45', '#4c9a3b'], ['#5ab548', '#449c3d'], ['#57b64a', '#3f9b3e']][lv], n = 18, X = A + REAL.apron.x, Z = B + REAL.apron.z, w = REAL.line, y = 0.1; b.bald = []; b.flat(rectPoly(0, 0, X * 2, Z * 2), 0.05, G[1]); for (let i = 0; i < n; i++) b.flat(rectPoly(-X + (i + 0.5) * X * 2 / n, 0, X * 2 / n, Z * 2), 0.07, G[i % 2]);
  const c = '#f7faf0', L = (x0, z0, x1, z1) => line(b, x0, z0, x1, z1, w, y, c); L(-A, -B, A, -B); L(-A, B, A, B); L(-A, -B, -A, B); L(A, -B, A, B); L(0, -B, 0, B); arc(b, 0, 0, REAL.circle, 0, Math.PI * 2, w, y, c, 40); b.flat(circlePoly(0, 0, 0.14, 8), y, c);
  for (const s of [-1, 1]) { const q = REAL.box, k = REAL.six; L(s * A, -q.z, s * q.x, -q.z); L(s * A, q.z, s * q.x, q.z); L(s * q.x, -q.z, s * q.x, q.z); L(s * A, -k.z, s * k.x, -k.z); L(s * A, k.z, s * k.x, k.z); L(s * k.x, -k.z, s * k.x, k.z); const m = s > 0 ? Math.PI : 0; arc(b, s * REAL.spot.x, 0, REAL.arc.r, m - REAL.arc.a, m + REAL.arc.a, w, y, c, 14); b.flat(circlePoly(s * REAL.spot.x, 0, REAL.spot.r, 8), y, c); }
  b.head = 0; if (around) b.flat(roundRect(0, 0, around[0] * 2, around[1] * 2, around[2], 8), 0.03, around[3]);
}
function plainGoal(b, s) { const g = REAL.goal; for (const q of [-g.a, g.a]) { beam(b, [s * A, 0, q], [s * A, g.h, q], 0.12, 0.12, '#ffffff'); beam(b, [s * A, g.h, q], [s * (A + g.t), g.h, q], 0.07, 0.07, '#c9d1d6'); beam(b, [s * (A + g.t), g.h, q], [s * (A + g.d), 0, q], 0.07, 0.07, '#c9d1d6'); } beam(b, [s * A, g.h, -g.a - 0.06], [s * A, g.h, g.a + 0.06], 0.12, 0.12, '#ffffff'); }

/** Lugares da imprensa em metros, no formato de pressSpots() (press-kit.js): câmeras e fotógrafos atrás das placas de fundo, repórteres ao lado dos bancos. */
function pressReal(lv) {
  const r = RECUO[lv], x = A + (r.placa ? r.placa[1] + 1.1 : r.end - 0.8), z = B + (r.placa ? r.placa[0] + 0.9 : 3.4), big = lv > 2;
  return { desk: lv === 0 ? { x: -24, z: -(B + 3.7), ry: 0.12 } : lv === 1 ? { x: 24, z: -(B + 3.2), ry: -0.1 } : null, fan: { x: -(A + r.end + 0.6), z: -13, ry: H }, reporters: [[-18.6, -z], [18.6, -z], [20, -z]], cams: big ? [['plat', A + r.end - 2.2, -(B + r.side - 2.6)], ['tri', -x, -12], ['sho', 21.4, -z], ['tri', x, 15]] : [['tri', x, -14], ['tri', x, 13]], photos: [[x, -10.5], [-x, 11], [x, 11.6], [-x, -9.8], [x, 16.4]], truck: lv > 2 ? { x: -(LOTE[lv][0] - 6), z: 50 } : { x: -76, z: 40 } };
}

/** H: { addPress(group, opções, press, lugares) } de stadium.js. O mesmo contrato de makeStadium, com `real: true`. */
export function makeRealStadium(mats, level, look, opts = {}, help = {}) {
  const lv = Math.max(0, Math.min(6, level | 0)), style = lv && lv < 6 ? Math.max(0, Math.min(2, opts.style | 0)) : 0, r = RECUO[lv], reduced = !!opts.reduced;
  const group = new THREE.Group(), near = new THREE.Group(), spots = [], short = (look.short || 'FC').slice(0, 3), c1 = solid(look.colors.primary), c2 = solid(look.colors.secondary); group.position.set(STADIUM.x, 0, STADIUM.z); group.name = 'estadio-real';
  const b = new NoteBuilder(140 + lv + style * 7), nb = new NoteBuilder(150 + lv), ads = new Ads(lv, short, c1, c2, { time: mats.time, reduced, board: 6 }), hint = {}; let screen = null;
  const K = { b, nb, lv, style, c1, c2, short, spots, ads, hint, nat: [], trees: null, sectors: [], tiers: [], runs: [], tunnels: [], dug: [], planks: [], slab: { b: new Slabs(), nb: new Slabs() }, floor: '#c9cbc9', arena: false,
    newScreen(q, ...a) { screen ||= new Screen(lv < 5 ? 'lamp' : 'led', look, hex); const m = screen.panel(q, ads, ...a); (q === nb ? near : group).add(m); return m; },
    exit(x, z, ry, kind = 'gate', w = 4, len = 2) { spots.tunnel = { x, z, ry, kind, w, len }; },
    bench(x, z, d) { K.dug.push({ x, z, d }); b.defer(() => shelter(b, x, z, c1, d)); ads.sign(x < 0 ? `BANCO DO ${short}` : 'VISITANTE', x, GENTE.banco.h - 0.2, z - 0.04, 0, 4.4, 0.24); }, plank(x, z) { K.planks.push({ x, z }); woodBench(b, x, z, c1); } };
  // Gramado e chão. O campo é da frente ESCALA; enquanto ele não vier em metros, entra o de reserva.
  const F = FLOOR[lv], around = F && [A + r.end + F[1], B + r.side + F[1], F[2], F[0]]; let own = false; pitchField(b, lv, { around, R: REAL }); { const p = b.buckets.flat?.p || []; let m = 0; for (let i = 0; i < p.length; i += 3) m = Math.max(m, Math.abs(p[i])); let q = 0; for (let i = 0; i < b.head * 3; i += 3) q = Math.max(q, Math.abs(p[i])); own = Math.min(m, b.head ? q : m) > A - 1; } if (!own) { delete b.buckets.flat; delete b.buckets.matte; plainPitch(b, lv, around); }
  const [lw, ld, lr, lc] = LOTE[lv]; b.flat(roundRect(0, 0, lw * 2, ld * 2, lr, 8), 0.012, lc);
  K.trees = null; const height = BUILD[lv](K); if (!spots.tunnel) K.exit(-A + 8, -(B + r.side), 0, 'gate');
  for (const s of [-1, 1]) if (lv) b.defer(() => (own ? farFrame(b, s, REAL) : plainGoal(b, s)));
  if (lv) for (const s of [-1, 1]) for (const q of [-1, 1]) b.defer(() => { const f = REAL.flag; beam(b, [s * A, 0, q * B], [s * A, f.h, q * B], 0.06, 0.06, '#ffffff'); b.flag(s * A, f.h - f.t, q * B, f.w, f.t, [c2], 0.4); }); else if (own) for (const s of [-1, 1]) b.defer(() => logs(b, s));
  // Malhas: o que é de concreto e ferro, os lances (uma malha só) e o lado escondido da câmera.
  const words = textBits(short), wide = words[0].length, main = K.tiers.find((t) => !t.near && t.secs[0].name === 'N'), cellR = lv > 3 ? 3 : 2, span = wide * cellR * 0.86, ink = Math.abs(lum(c1) - lum(c2)) < 0.06 ? inkOn(c1) : c2; void ink;
  const slab = slabs(K.floor, main ? { bits: words, x0: -span / 2 + main.secs[0].pts.reduce((a, p) => a + p.x, 0) / main.secs[0].pts.length, x1: span / 2 + main.secs[0].pts.reduce((a, p) => a + p.x, 0) / main.secs[0].pts.length, row0: Math.max(3, Math.round((main.rows - 5 * cellR) / 2)), rows: 5 * cellR } : null);
  const shell = b.finish().build(mats); group.add(shell); near.add(nb.finish().build(mats)); group.add(near); const m1 = K.slab.b.mesh(slab.mat), m2 = K.slab.nb.mesh(slab.mat); if (m1) group.add(m1); if (m2) near.add(m2);
  const releasePitch = finishPitch(shell.getObjectByName('flat'), mats, lv, b.head, turfNoise);
  const tent = K.glowing ? raiseTent(K, group, near, { time: mats.time, reduced, tall: ENTORNO > 1 ? ENTORNO : 3.281 }) : null; ads.set(opts.sponsors); const paint = ads.build(); if (paint) group.add(paint);
  const nets = []; if (lv > 0) for (const s of [-1, 1]) { const gb = new Builder(1); if (own) farNet(gb, REAL); else { const g = REAL.goal; gb.net([0, g.h, -g.a], [0, g.h, g.a], [g.t, g.h, g.a], [g.t, g.h, -g.a], '#ffffff', 0.3); gb.net([g.d, 0, -g.a], [g.d, 0, g.a], [g.t, g.h, g.a], [g.t, g.h, -g.a], '#ffffff', 0.3); for (const q of [-g.a, g.a]) gb.net([0, 0, q], [g.d, 0, q], [g.t, g.h, q], [0, g.h, q], '#ffffff', 0.3); } const G = gb.build(mats); G.position.set(s * A, 0, 0); G.rotation.y = s > 0 ? 0 : Math.PI; group.add(G); nets.push(G); }
  // Pontos do estádio para as outras frentes.
  places(K, lv, main, height); const zone = null;
  const lens = new Lens({ mats, lv, style, b, nb, group: shell, near, nets, ads, c1, c2, short, spots, zone, around, steps: realSteps, reduced, R: REAL, own, K, tent }); spots.ceremony = ceremony(lv, spots.tunnel);
  const v3 = new THREE.Vector3(), lampsAt = [...b.log.lamps, ...nb.log.lamps].map((q) => [...v3.set(...(q.p || [0, 0.8, 0.3])).applyMatrix4(q.m).toArray(), q.s * (q.p ? 1.6 : 1)]), light = new StadiumLight({ group, near, lens, tent, ads, time: mats.time, lv, lamps: lampsAt, R: REAL });
  { const same = lv === 1 ? { ipeP: 'ipeY', bush: 'tuft' } : lv === 2 ? { ipeP: 'ipeY', ...(style === 1 ? { oak: 'ipeY' } : { cypress: 'oak' }) } : {}; for (const L of [K.nat, K.trees || []]) for (const q of L) q[0] = same[q[0]] || q[0]; } // cada espécie é uma chamada de desenho: nos portes pequenos, menos espécies
  lens.tick = () => screen?.tick(mats.time.value); group.add(lens); group.children.unshift(group.children.pop()); if ((K.nat.length || K.trees) && help.plant) group.add(help.plant(K.nat, K.trees, mats));
  const setScreen = (home, away, score) => screen?.set(home, away, score); setScreen(); spots.booth = ads.booth || null; const press = help.addPress?.(group, { level: Math.min(lv, 5), style, spots, hint, time: mats.time, c1, c2, reduced }, opts.press, pressReal(lv)) || null; spots.hint = hint;
  const releaseNet = finishNet(nets.map(n => n.getObjectByName('net')));
  const releaseStands = finishStands(shell, near, lens, () => standExtras(K, group, near, mats));
  return { real: true, group, near, spots, nets, height, outer: Math.max(LOTE[lv][0], LOTE[lv][1]), press, setScreen, setSponsors: (br) => ads.set(br), setPress(p) { try { return !!(p && press?.set(p)); } catch (e) { console.warn('Imprensa:', e?.message || e); return false; } },
    flash(kind, colors, s = 6) { if (screen && kind === 'goal') screen.shout(colors, mats.time.value, s); else if (screen && kind === 'off') screen.tick(Infinity); tent?.flash(kind, colors, s); return ads.flash(kind, colors, s); },
    setLight(o) { const q = light.set(o), p = light.made?.pool; if (p && p.scale.x === 1) p.scale.set(REAL.kx, 1, REAL.kz); return q; }, warm: () => lens.warm(), setNear: (v) => lens.set(v), setFar: (f, colors) => lens.fill(f, colors), lens,
    dispose() { releaseNet(); releaseStands(); releasePitch(); lens.dispose(); light.dispose(); tent?.dispose(); screen?.dispose(); ads.dispose(); slab.dispose(); press?.dispose(); } };
}
/** Traves de pau do terreno herdado, vistas de cima, no vão do gol real. */
function logs(b, s) { const g = REAL.goal, x = s * A; for (const q of [-1, 1]) b.limb([x, 0, q * g.a], [x + s * 0.12 * q, g.h, q * (g.a - 0.06)], 0.11, 0.09, '#8a6038', 6); b.limb([x - 0.1, g.h, -g.a - 0.3], [x + 0.08, g.h - 0.1, g.a + 0.3], 0.09, 0.08, '#94693f', 6); }

/** Tudo que o estádio conta às outras frentes: setores, primeiras fileiras vaga a vaga, segurança, gandulas, dicas e onde ficam as câmeras altas. */
function places(K, lv, main, height) {
  const { spots, sectors, hint } = K, r = RECUO[lv]; spots.sectors = sectors; spots.sectorsLow = lowSectors(K); spots.capacity = sectors.reduce((a, q) => a + q.rows * Math.floor(q.w / q.seat + 1e-6), 0);
  // Vagas soltas das três primeiras fileiras (o lado N inteiro e o meio dos fundos), para quem põe gente articulada: até 1.600.
  const L = sectors.filter((q) => q.front && q.side !== 'S').map((q) => { const n = Math.floor(q.w / q.seat + 1e-6), c = Math.cos(q.ry), s = Math.sin(q.ry), P = []; for (let i = 0; i < Math.min(3, q.rows); i++) for (let k = 0; k < n; k++) { const u = (k + 0.5) * q.seat - n * q.seat / 2, o = i * q.step; P.push({ x: q.x + c * u - s * o, y: q.y + i * q.rise, z: q.z - s * u - c * o, ry: q.ry, away: q.away }); } return P; }), all = L.flat(), skip = Math.max(1, Math.ceil(all.length / 1600)); all.forEach((p, i) => { if (i % skip === 0) spots.push(p); });
  // Seguranças de frente para o povo; gandulas atrás da linha.
  const gx = A + r.end - 0.9, gz = B + r.side - 0.8, G = []; if (lv) for (const s of [-1, 1]) { for (const z of lv > 2 ? [-24, -9, 9, 24] : [-14, 14]) G.push({ x: s * gx, z, ry: s * H }); if (lv > 2) for (const x of [24, 42]) G.push({ x: s * x, z: -gz, ry: Math.PI }); } spots.guards = G;
  spots.ballboys = []; for (const s of [-1, 1]) { for (const z of [-1, 1]) spots.ballboys.push({ x: s * BEIRA_X, z: z * 20 + s * 0.6, ry: -s * H }); spots.ballboys.push({ x: s * 32, z: -(B + 2.8), ry: 0 }); }
  // Dicas: bateria e canto da visita, gente rente ao muro, bandeirão e faixas na mureta.
  const wallN = lv < 3 ? (K.fenceN || B + r.side) : B + r.side, yb = r.alto + 0.75; hint.spot = [{ x: -24, z: -(wallN - 1), ry: 0 }, { x: gx, z: -18, ry: -H }]; hint.edge = (u, k, v) => (u < 0.6 ? [-46 + k * 92, -(wallN - 0.4 - v * 0.4), 0] : [(u < 0.8 ? -1 : 1) * (A + r.end - 0.4 - v * 0.4), -26 + k * 52, u < 0.8 ? H : -H, u >= 0.8]);
  if (main && lv > 1) { const z = (i) => -(-main.secs[0].pts[0].z + main.off0 + (i + 0.5) * main.step), n = Math.min(14, main.rows) - 1; hint.big = { x0: -40, x1: -16, zF: z(0), yF: main.y0, zB: z(n), yB: main.y0 + n * main.rise }; }
  hint.bn = lv < 2 ? [[-34, 1.7, -(wallN + 0.12), 0, 9], [34, 1.7, -(wallN + 0.12), 0, 9], [-(A + r.end + 0.12), 1.7, -12, H, 9], [-(A + r.end + 0.12), 1.7, 12, H, 9], [A + r.end + 0.12, 1.7, 14, -H, 8], [A + r.end + 0.12, 1.7, -14, -H, 8]] : [[-32, yb, -(B + r.side - 0.2), 0, 11], [32, yb, -(B + r.side - 0.2), 0, 11], [-(A + r.end - 0.2), yb, -14, H, 11], [-(A + r.end - 0.2), yb, 14, H, 11], [A + r.end - 0.2, yb, 15, -H, 10], [A + r.end - 0.2, yb, -15, -H, 10]];
  // Cada lado, de fora a fora: frente e topo da arquibancada (com e sem os anéis escondidos), para a câmera de transmissão. Distâncias a partir do centro do gramado.
  const face = (n) => { const T = K.tiers.filter((t) => t.secs.some((s) => s.name === n)); if (!T.length) return null; const s0 = T[0].secs.find((s) => s.name === n), base = Math.min(...s0.pts.map((p) => Math.abs(n === 'N' || n === 'S' ? p.z : p.x))), one = (t) => ({ front: base + t.off0, y0: t.y0, back: base + t.off, y1: t.y, rows: t.rows, hidden: !!t.near }); const L2 = T.map(one).sort((a, q) => a.y0 - q.y0); return { side: n, front: L2[0].front, y0: L2[0].y0, back: Math.max(...L2.map((t) => t.back)), top: Math.max(...L2.map((t) => t.y1)), seen: L2.filter((t) => !t.hidden).reduce((a, t) => (t.y1 > a.y1 ? { back: t.back, y1: t.y1 } : a), { back: base, y1: 0 }), tiers: L2 }; };
  const S = face('S'), N = face('N'), flat = (n) => ({ side: n, front: B + r.side, y0: 0, back: B + r.side + 2, top: 0, seen: { back: B + r.side + 2, y1: 0 }, tiers: [] }); spots.stands = { S: S || flat('S'), N: N || flat('N'), E: face('E'), W: face('W'), height };
  const s = spots.stands.S, tall = s.tiers.length > 1 ? s.tiers[1] : null; spots.tv = { side: 'S', x: 0, y: tall ? tall.y0 + 1.6 : Math.max(s.top + 3, [6, 7, 9, 12, 16, 20, 22][lv]), z: tall ? tall.front + 1 : s.back + 1, ry: Math.PI, level: lv };   // plataforma da transmissão: na frente do segundo anel do lado S, ou em cima do lance único
}
const BEIRA_X = A + 3.6;
/** Setores dos anéis que só aparecem com a câmera dentro do campo (lado S de cima e cobertura): mesmo formato, para o povo de lá. */
function lowSectors(K) {
  const out = []; for (const t of K.tiers) { if (!t.near) continue; for (const s of t.secs) { const pts = s.straight ? [s.pts[0], s.pts.at(-1)] : s.pts, n = s.straight ? 6 : pts.length - 1; for (let k = 0; k < n; k++) { const at = (u) => { if (!s.straight) return pts[Math.round(u * n)]; const [p, q] = pts; return { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u, nx: p.nx, nz: p.nz }; }, p = at(k / n), q = at((k + 1) / n), l = Math.hypot(p.nx, p.nz) || 1, l2 = Math.hypot(q.nx, q.nz) || 1, a = [p.x + p.nx / l * t.off0, p.z + p.nz / l * t.off0], c = [q.x + q.nx / l2 * t.off0, q.z + q.nz / l2 * t.off0], w = Math.hypot(c[0] - a[0], c[1] - a[1]), tx = (c[0] - a[0]) / w, tz = (c[1] - a[1]) / w, W = Math.floor((w - 1.2) / 0.5) * 0.5; if (W < 1) continue; out.push({ id: `${s.name}-${t.tier}-${k}`, x: (a[0] + c[0]) / 2 + tz * t.step / 2, y: t.y0, z: (a[1] + c[1]) / 2 - tx * t.step / 2, ry: Math.atan2(-tz, tx), w: W, rows: t.rows, step: t.step, rise: t.rise, seat: 0.5, away: false, org: false, roof: true, stand: false, side: s.name, tier: t.tier, low: true }); } } } return out;
}
void shade; void C; void BEIRA;
