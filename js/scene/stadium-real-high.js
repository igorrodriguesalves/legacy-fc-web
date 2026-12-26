// Estádios grandes da partida em metros: interior (3), gigante de concreto (4), arena (5) e o de 100 mil (6). Os mesmos desenhos de stadium-big.js e stadium-tent.js,
// refeitos na proporção de verdade: fileira de 0,8 × 0,42, anéis empilhados e a cobertura lá em cima. Cada função recebe K (stadium-real.js) e devolve a altura.
// O lado S (o da câmera de TV) tem os anéis de cima, a cobertura e a fachada em `nb`, escondidos na partida; o anel de baixo fica.
import { rectPoly } from './geo.js';
import { oval } from './stadium-kit.js';
import { RECUO, GENTE } from './scale.js';
import { A, B, H, P, side, loft, beam, grad, shade, mix, INK, CREAM, CONC, STEEL, WHITE, SEATS, BARE, WORD, rounded, pick, isS, halves, lite, spot, terrace, boxes, band, cover, portico, glaze, lamps, lattice, mast, display, hoardings, shelter, tunnelMouth, wireFence, cabin, brickWall, banner, nameplate } from './stadium-real-kit.js';

const RAW = '#cfc8ba', PRE = '#d6d0c3', BACK = GENTE.refletor;
const blocks = (K, every = 4) => (s, u, r, k) => (k % every === every - 1 ? { c1: K.c2, c2: K.c1 } : null);   // um bloco de cadeiras na segunda cor a cada tantos
const visit = (s, u) => s === 'NE' || (s === 'E' && u < 0.42), gang = (s, u) => s === 'W' && Math.abs(u - 0.5) < 0.24;   // visitante no canto direito do fundo; organizada atrás do gol da esquerda
const mid = (K, k = 1) => ({ every: 2, r0: Math.round(7 * k), r1: Math.round(7 * k) + 5 });
/** Refletores em réguas ao longo da borda da cobertura. */
function racks(b, secs, off, y, per = 16, n = 6, m = 2) { for (const s of secs) { let L = 0; for (let i = 1; i < s.pts.length; i++) L += Math.hypot(s.pts[i].x - s.pts[i - 1].x, s.pts[i].z - s.pts[i - 1].z); const k = Math.max(1, Math.round(L / per)); for (let i = 0; i < k; i++) { const q = spot(s, (i + 0.5) / k, off); b.push(q.x, y, q.z, q.ry); lamps(b, 0, n, m, 0.5, 0.9); b.pop(); } } }
/** Bancos, túnel no meio da lateral N e o contorno de placas: igual nos quatro portes. */
function beira(K, wall, o = {}) { const d = Math.min(GENTE.banco.d, wall - 4.7); hoardings(K, K.lv, o); for (const s of [-1, 1]) K.bench(s * 11, -(B + 4.6), d); if (o.tunnel !== false) tunnelMouth(K, 0, -(B + Math.max(4.4, wall - 2.6)), 0, Math.max(2.4, wall - Math.max(4.4, wall - 2.6) + 1.6)); }
/** Pórtico de entrada do lado da rua (o nome fica na cobertura do lado N, de frente para a câmera). */
function gatehouse(K, z, w, h) { const b = K.nb; b.at(26, 0, z, 0, () => { b.box(0, 0, 0, w, h, 5, WHITE, { r: 0 }); b.box(0, h, 0.4, w + 1.6, 1.1, 6.4, K.c1, { r: 0 }); for (let i = 0; i < 6; i++) { const x = -w / 2 + w * (i + 0.5) / 6; b.quad([x - w / 14, 0.1, 2.53], [x + w / 14, 0.1, 2.53], [x + w / 14, h - 2.4, 2.53], [x - w / 14, h - 2.4, 2.53], '#26414f', 'glass', '#8fc3d2'); } }); }

// ---- 3 · Estádio do interior
export function interior(K) {
  const { b, nat, c1, c2, style, ads } = K, r = RECUO[3], y0 = r.alto; K.floor = PRE;
  if (style === 1) return horseshoe(K);
  if (style === 2) return track(K);
  // Quatro setores de pré-moldado, soltos nas quinas; só a principal é coberta.
  const zN = B + r.side, xE = A + r.end, N = side('N', -48, 48, zN, 12), S = side('S', -48, 48, zN, 12), E = side('E', -29, 29, xE, 8), W = side('W', -29, 29, xE, 8);
  const t = terrace(K, [N], { rows: 22, off0: 0, y0, kind: WORD, mouths: mid(K), caps: true, roof: true, back: 1.1, tier: 0 }), q = terrace(K, [S], { rows: 14, y0, caps: true, paint: blocks(K, 3), back: 1.1 }), e = terrace(K, [E, W], { rows: 16, y0, caps: true, paint: blocks(K, 3), away: (s) => s === 'E', org: gang, back: 1.1 });
  portico(b, [N], t, { col: PRE, band: c1, top: 6.4 }); portico(b, [S], q, { col: PRE, band: c1, every: 2, top: 1.4 }); portico(b, [E, W], e, { col: PRE, band: c1, every: 2, top: 1.4 });
  const yR = t.y + 7.2; cover(b, [N], { oIn: 4.2, oOut: t.off + 1.6, yIn: yR + 1.2, yOut: yR, th: 0.6, c1, c2, main: '#dfe2de', ends: true, ribs: 2 }); cabin(K, 0, t.y + 1.3, -(zN + t.off - 1.3), 0, 6);
  for (const x of [-40, -20, 20, 40]) banner(b, x, yR + 0.8, -(zN + t.off + 1), 6, Math.abs(x) > 30 ? [c1, c2] : [c2, c1]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) lattice(b, x * 60, z * 47, BACK[3], Math.atan2(-x * 60, -z * 47), 5, 3);
  display(K, xE + e.off + 1.5, e.y + 2, 0, -H, 13, 5.2, { legs: 1 }); beira(K, r.side); yard(K, 84, 66); nameplate(K, 0, yR + 2.4, -(zN + 4.4));
  for (const x of [-70, -56, 58, 72]) nat.push(['ipeY', x, -64, 1.9]); for (const z of [-22, -4, 16, 34]) nat.push([z % 3 ? 'cypress' : 'ipeP', 78, z, 1.9], ['cypress', -78, z + 5, 1.9]); return yR + 3;
}
/** Terreno em volta do estádio do interior: muro, piso e bilheteria. */
function yard(K, X, Z, h = 2.8) { const { b, c1, ads } = K, W = [[-X, -Z, X, -Z], [X, -Z, X, Z], [-X, Z, -X, -Z]]; W.forEach(([a, c, d, e], i) => { const ry = brickWall(b, a, c, d, e, h, c1), n = 6; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; ads.wall(i * 2 + k, a + (d - a) * t + Math.sin(ry) * 0.13, 0.3, c + (e - c) * t + Math.cos(ry) * 0.13, ry, 9, h - 0.6); } }); brickWall(K.nb, X, Z, 34, Z, h, c1); brickWall(K.nb, 18, Z, -X, Z, h, c1); gatehouse(K, Z, 15, 5); }
/** Ferradura: anel único aberto para as árvores no fundo leste, com a coberta em abóbadas. */
function horseshoe(K) {
  const { b, nat, c1, c2, ads } = K, r = RECUO[3], y0 = r.alto, zN = B + r.side, xW = A + r.end, R = 8, N = side('N', -(xW - R), 46, zN, 12), S = side('S', -(xW - R), 46, zN, 12), L = rounded(xW, zN, R, 6), U = [N, ...pick(L, 'NW', 'W', 'SW'), S];
  const t = terrace(K, U, { rows: 19, y0, kind: SEATS, mouths: mid(K), away: (s) => s === 'SW' || (s === 'S' && false), org: gang, back: 1.6, backCol: '#ece6d8', paint: (s, u, a, k) => (s.name === 'N' ? { kind: WORD } : blocks(K, 3)(s, u, a, k)), ring: false });
  for (const [s, i] of [[N, 1], [S, 0]]) { const p = i ? s.pts.at(-1) : s.pts[0]; b.quad(P(p, 0, 0), P(p, t.off, 0), P(p, t.off, t.y + 1.6), P(p, 0, y0 + 0.8), shade(c1, 0.86), 'matte', c1); }
  loft(b, lite(U.filter((s) => !isS(s))), [[t.off + 0.25, 0], [t.off + 0.25, t.y + 1.6]], () => grad('#cfc8b6', '#ece6d8'));
  const n = 9, x0 = -50, w = 94 / n, y = t.y + 8, z0 = -(zN + 3), z1 = -(zN + t.off + 1.4); for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) { const a0 = Math.PI * k / 8, a1 = Math.PI * (k + 1) / 8, xm = x0 + w * (i + 0.5), xa = xm - Math.cos(a0) * w / 2, xb = xm - Math.cos(a1) * w / 2, ya = y + Math.sin(a0) * 2.7, yb = y + Math.sin(a1) * 2.7; b.quad([xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z1], shade(i % 2 ? c1 : WHITE, 0.9 + k * 0.025)); b.quad([xa, ya - 0.6, z0], [xb, yb - 0.6, z0], [xb, yb, z0], [xa, ya, z0], i % 2 ? c2 : c1); }
  for (let i = 0; i <= n; i++) { const x = x0 + w * i; beam(b, [x, 0, z1 + 1], [x, y, z1 + 1], 0.7, 0.9, PRE); beam(b, [x, y - 4, z1 + 1], [x, y - 0.4, z0 + 0.4], 0.45, 0.7, PRE); }
  // Fundo aberto: muro pintado, placar em pé e o arvoredo.
  brickWall(b, 62, -34, 62, 34, 3, c1); for (let i = 0; i < 6; i++) ads.wall(i, 61.86, 0.3, -27.5 + i * 11, -H, 9.4, 2.4); display(K, 66, 7.4, 0, -H, 14, 5.6, { legs: 1 });
  for (const z of [-1, 1]) { mast(b, 64, z * 45, BACK[3], Math.atan2(-60, -z * 40), 5, 3); mast(b, -80, z * 58, BACK[3] + 3, Math.atan2(60, -z * 40), 5, 3); }
  cabin(K, 0, t.y + 1.2, -(zN + t.off - 1.3), 0, 5); beira(K, r.side, { tunnel: false }); tunnelMouth(K, 53.4, -(zN + 1.4), -0.35, 4.6); yard(K, 86, 68); nameplate(K, -3, y + 3.4, z0 - 0.5);
  for (let i = 0; i < 14; i++) nat.push([['cypress', 'ipeY', 'oak', 'ipeP'][i % 4], 70 + (i % 3) * 4, -34 + i * 5.2, 1.9 + (i % 3) * 0.2]); return y + 6;
}
/** Pista de atletismo em volta e duas grandes laterais, longe do campo. */
function track(K) {
  const { b, nat, c1, c2, ads } = K, zN = B + 13.5, o = { step: 0.8, rise: 0.46, y0: 1.8, caps: true, back: 1.1 }, N = side('N', -56, 56, zN, 14), S = side('S', -52, 52, zN, 13), t = terrace(K, [N], { ...o, rows: 22, kind: WORD, mouths: mid(K), away: (s, u) => u > 0.84, org: (s, u) => u < 0.14, roof: true }), q = terrace(K, [S], { ...o, rows: 15, paint: blocks(K, 3) });
  portico(b, [N], t, { col: PRE, band: c2, top: 7 }); portico(b, [S], q, { col: PRE, band: c2, every: 2, top: 1.4 }); const y = t.y + 7.6; cover(b, [N], { oIn: 3.4, oOut: t.off + 1.8, yIn: y + 2.6, yOut: y, th: 1.2, c1, c2, main: PRE, under: '#8b8a84', ends: true, ribs: 2 }); cabin(K, 0, t.y + 1.3, -(zN + t.off - 1.3), 0, 7);
  for (const s of [-1, 1]) { for (const z of [-1, 1]) lattice(b, s * 76, z * 52, BACK[3], Math.atan2(-s * 60, -z * 40), 5, 3); brickWall(b, s * 78, -s * 34, s * 78, s * 34, 2.6, c1); for (let i = 0; i < 6; i++) ads.wall(i + (s > 0 ? 3 : 0), s * 77.86, 0.25, -27.5 + i * 11, -s * H, 9.4, 2.1); wireFence(b, [[s * 73, -36], [s * 73, 36]], { h: 1.3, post: WHITE }); K.sectors.push({ id: `geral${s}`, x: s * 75, y: 0, z: 0, ry: -s * H, w: 60, rows: 2, step: 0.8, rise: 0, seat: 0.6, away: s > 0, org: false, roof: false, stand: true, side: s > 0 ? 'E' : 'W', tier: 0, front: true }); }
  // A pista é usada durante a semana: colchão do salto em altura, caixa de areia e barreiras.
  b.box(61, 0.05, -20, 4, 0.75, 6, '#2f6fb0', { r: 0 }); b.flat(rectPoly(-62, 12, 3, 9), 0.09, '#e6cf9c'); for (let i = 0; i < 5; i++) b.at(60 + i * 0.3, 0, 12 + i * 2.2, 0.2, () => { b.box(0, 0.9, 0, 0.08, 0.14, 1.2, WHITE, { r: 0 }); for (const s of [-0.55, 0.55]) b.box(0, 0, s, 0.06, 0.9, 0.06, INK, { r: 0 }); });
  beira(K, 12, { tunnel: false }); tunnelMouth(K, -50, -(zN + 0.6), 0.25, 5); display(K, 82, 6, 0, -H, 14, 5.4, { legs: 1 }); yard(K, 92, 72); nameplate(K, 0, y + 4.4, -(zN + 3.6)); for (const z of [-40, 40]) nat.push(['oak', 88, z, 2], ['ipeY', -88, z, 2]); return y + 4;
}

// ---- 4 · Gigante de concreto
/** Rampa em caracol, a marca dos gigantes. */
function spiral(b, x, z, r, h, turns, a0, c1) { const n = Math.round(turns * 12); b.cyl(x, 0, z, 1.8, 1.8, h + 1.4, shade(RAW, 0.82), { seg: 8 }); for (let i = 0; i < n; i++) { const t0 = a0 + i / 12 * Math.PI * 2, t1 = t0 + Math.PI / 6, y0 = h * i / n, y1 = h * (i + 1) / n, q = (t, k, y) => [x + Math.cos(t) * k, y, z + Math.sin(t) * k]; b.quad(q(t0, r, y0 + 0.4), q(t1, r, y1 + 0.4), q(t1, 1.6, y1 + 0.4), q(t0, 1.6, y0 + 0.4), shade(RAW, 1.05)); b.quad(q(t0, r, y0 - 0.3), q(t1, r, y1 - 0.3), q(t1, r, y1 + 1.6), q(t0, r, y0 + 1.6), shade(RAW, 0.86), 'matte', i % 12 === 5 ? c1 : shade(RAW, 1.02)); } }
export function giant(K) {
  const { b, nb, c1, c2, style, lv } = K, r = RECUO[4], y0 = r.alto; K.floor = RAW;
  if (style === 1) return square(K);
  if (style === 2) return cauldron(K);
  // Oval de dois anéis, marquise em balanço, costelas de concreto e rampas em caracol.
  const O = oval(A + 12.5, B + 10.5, 6.5, 44, 24, [12, 7, 6]), [far, near] = halves(O), t = terrace(K, O, { rows: 20, y0, ring: true, kind: SEATS, front: grad(shade(c1, 0.7), c1), mouths: mid(K), away: visit, org: gang, paint: (s, u, a, k) => (s.name === 'N' ? { kind: WORD } : blocks(K, 3)(s, u, a, k)), stair: ['#a8a294', '#efe9dc'] }), up = (S, hide) => { const q = hide ? nb : b, g = boxes(K, S, t, { h: 4, over: 2.6, near: hide, ribbon: false, lip: 1.2 }); loft(q, lite(S), [[g.off0 - 0.2, g.y0 - 0.5], [g.off0 - 0.2, g.y0 + 0.9]], () => grad(shade(RAW, 0.86), shade(RAW, 1.05))); return terrace(K, S, { ...g, parapet: 0.95, rows: 25, step: 0.8, rise: 0.54, ring: true, mouths: { every: 2, r0: 0, r1: 5, phase: 1 }, front: RAW, c1: shade(c1, 0.96), c2, roof: true, tier: 1, near: hide, crowd: !hide, away: visit, stair: ['#a8a294', '#efe9dc'] }); };
  const h = up(far, false); up(near, true); const oB = h.off + 0.5, yR = h.y + 7;
  for (const [q, S] of [[b, far], [nb, near]]) {
    loft(q, S, [[oB, t.y + 2], [oB, h.y + 2.4], [oB - 0.5, h.y + 2.4]], (k, g) => (k ? shade(RAW, 1.1) : g % 2 ? grad(shade(RAW, 0.8), shade(RAW, 0.98)) : grad(shade(RAW, 0.74), shade(RAW, 0.92)))); loft(q, lite(S), [[oB + 0.06, h.y + 0.4], [oB + 0.06, h.y + 1.7]], () => c1); loft(q, S, [[t.off + 2.4, 0], [t.off + 2.4, t.y + 2]], (k, g) => (g % 3 ? grad('#2a3338', '#4a565c') : grad(shade(RAW, 0.7), shade(RAW, 0.9))));
    cover(q, S, { oIn: h.off - 15, oOut: oB + 1.6, yIn: yR + 2.2, yOut: yR - 1, th: 1, main: shade(RAW, 1.1), under: '#8b8a84', c1: RAW, c2: RAW, ribs: 2, deep: 2.4 });
    for (const s of S) s.pts.forEach((p, i) => { if (i === s.pts.length - 1) return; beam(q, P(p, oB + 1.5, 0), P(p, oB + 1, yR), 0.9, 1.9, shade(RAW, 1.02)); });
  }
  for (const [x, z, a] of [[-1, -1, -0.6], [1, -1, 3.6], [-1, 1, 0.6], [1, 1, 2.4]]) spiral(z > 0 ? nb : b, x * 86, z * 62, 7, h.y + 1, 3, a, c1);
  racks(b, far, h.off - 14.4, yR + 3.6, 18, 7, 2); display(K, -58, yR + 4, -50, 0.72, 20, 7.6, { tilt: 0.06 }); beam(b, [-64, 20, -54], [-64, yR + 4, -54], 0.9, 0.9, STEEL); beam(b, [-52, 20, -58], [-52, yR + 4, -58], 0.9, 0.9, STEEL);
  beira(K, 10.5); cabin(K, 0, h.y0 - 3.6, -(B + 10.5 + t.off - 0.2), 0, 7); gatehouse(K, B + 10.5 + oB + 4, 22, 8); for (const s of far) s.pts.forEach((p, i) => { if (i % 4 === 2) { const q = P(p, oB + 1.2, yR); banner(b, ...q, 7, i % 8 === 2 ? [c1, c2] : [c2, c1]); } }); nameplate(K, 6, yR + 3.8, -(B + 10.5 + h.off - 14.6), 30, 3.2); return yR + 6;
}
/** Retangular de dois andares, com pórticos de concreto por cima e torres nas quinas. */
function square(K) {
  const { b, nb, c1, c2 } = K, r = RECUO[4], y0 = r.alto, zN = B + r.side, xE = A + r.end, N = side('N', -56, 56, zN, 14), S = side('S', -56, 56, zN, 14), E = side('E', -36, 36, xE, 9), W = side('W', -36, 36, xE, 9), st = { stair: ['#a8a294', '#efe9dc'], front: grad(shade(c1, 0.7), c1) };
  const t = terrace(K, [N, S], { rows: 19, y0, ...st, mouths: mid(K), caps: true, paint: (s, u, a, k) => (s.name === 'N' ? { kind: WORD } : blocks(K, 3)(s, u, a, k)), away: (s, u) => s === 'N' && u > 0.86 }), deck = (s, hide) => { const g = boxes(K, [s], t, { h: 4.2, over: 5, near: hide, ribbon: false, lip: 1.3 }); return terrace(K, [s], { ...g, rows: 24, step: 0.78, rise: 0.55, tier: 1, near: hide, crowd: !hide, roof: true, front: RAW, caps: true, ...{ stair: st.stair }, away: (n, u) => u > 0.86, mouths: { every: 2, r0: 0, r1: 5, phase: 1 } }); }, h = deck(N, false); deck(S, true); const oB = h.off + 0.6, yR = h.y + 7;
  for (const [q, s] of [[b, N], [nb, S]]) { loft(q, [s], [[oB, 0], [oB, 6], [oB, h.y + 2.2], [oB - 0.5, h.y + 2.2]], (k, g) => (k === 0 ? (g % 2 ? grad('#2a3338', '#4a565c') : grad(shade(RAW, 0.7), shade(RAW, 0.86))) : k === 1 ? (g % 2 ? grad(shade(RAW, 0.86), shade(RAW, 1.04)) : grad(shade(c1, 0.8), c1)) : RAW)); cover(q, [s], { oIn: 4, oOut: oB + 1.4, yIn: yR, yOut: yR, th: 0.9, c1: c2, c2: RAW, main: '#e6e1d6', under: '#8b8a84', ribs: 0, ends: true, arch: 0.1 }); s.pts.forEach((p, i) => { if (i % 2) return; beam(q, P(p, oB + 1.2, 0), P(p, oB + 1.2, yR + 4.6), 1.4, 2.4, RAW); beam(q, P(p, oB + 2.2, yR + 4.2), P(p, 3.2, yR + 3.2), 1.3, 2, shade(RAW, 1.05)); for (const o of [9, 18]) beam(q, P(p, o, yR + 0.9), P(p, o, yR + 3), 0.4, 0.4, STEEL); }); }
  const e = terrace(K, [E, W], { rows: 30, rise: 0.46, y0, ...st, mouths: mid(K, 1.4), caps: true, paint: blocks(K, 3), away: (s) => s === 'E', org: gang, back: 1.4 }); portico(b, [E, W], e, { col: RAW, band: c1, every: 2, w: 1.1, d: 1.6, top: 2 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = z > 0 ? nb : b, px = x * 69, pz = z * 55, hh = h.y + 5; q.box(px, 0, pz, 10, hh, 10, shade(RAW, 0.98), { r: 0 }); q.box(px, hh, pz, 11, 1.2, 11, c1, { r: 0 }); for (let i = 0; i < 6; i++) q.at(px - x * 5.05, 3 + i * 4.4, pz, -x * H, () => q.quad([-3.6, 0, 0], [3.6, 1.6, 0], [3.6, 3.4, 0], [-3.6, 1.8, 0], '#2f3a40')); q.push(px, hh + 1, pz, Math.atan2(-x * 60, -z * 40)); beam(q, [0, 0, 0], [0, 10, 0], 1, 1, STEEL); lamps(q, 9.4, 8, 4); q.pop(); }
  display(K, xE + e.off + 2, e.y + 3, 0, -H, 24, 9, { legs: 1 }); beira(K, r.side); cabin(K, 0, h.y0 - 3.7, -(zN + t.off - 0.2), 0, 7); gatehouse(K, zN + oB + 5, 22, 8); nameplate(K, 0, yR + 1.4, -(zN + 4.4), 30, 3.2); return yR + 8;
}
/** Caldeirão: anel único e descoberto num talude de grama; só a social tem marquise. */
function cauldron(K) {
  const { b, c1, c2, ads } = K, r = RECUO[4], y0 = r.alto, O = oval(A + 12.5, B + 10.5, 6.5, 44, 24, [12, 7, 6]), ringS = O.filter((s) => s.name !== 'E'), st = ['#a8a294', '#efe9dc'];
  const t = terrace(K, ringS, { rows: 34, step: 0.8, rise: 0.46, y0, kind: BARE, seat: 0.5, c1: '#d9d2c4', c2: c1, ring: true, front: grad(shade(c1, 0.7), c1), stair: st, mouths: mid(K, 1.5), away: (s) => s === 'NE', org: gang, paint: (s) => (s.name === 'N' ? { kind: WORD, c1, c2 } : null) }), E = O.find((s) => s.name === 'E');
  for (const [n, e] of [['NE', 1], ['SE', 0]]) { const s = ringS.find((q) => q.name === n), p = e ? s.pts.at(-1) : s.pts[0]; b.quad(P(p, 0, 0), P(p, t.off, 0), P(p, t.off, t.y + 0.8), P(p, 0, y0 + 0.8), shade(RAW, 0.86), 'matte', RAW); }
  loft(b, ringS, [[t.off, t.y - 0.2], [t.off + 0.5, t.y + 2], [t.off + 1.2, t.y + 2], [t.off + 1.2, t.y - 4]], (k) => (k === 1 ? shade(RAW, 1.1) : k ? grad(shade(RAW, 0.8), RAW) : RAW)); loft(b, ringS.filter((s) => !isS(s)), [[t.off + 1.2, t.y - 4], [t.off + 5, t.y - 5], [t.off + 13, 0]], (k, g) => shade(['#7fa84b', '#8cb253', '#759f46'][(g * 7 + k) % 3], 0.95));
  const N = O[0], yR = t.y + 8.5; cover(b, [N], { oIn: t.off - 18, oOut: t.off + 2.4, yIn: yR + 3.4, yOut: yR, th: 1.1, c1, c2, main: '#e6e1d6', under: '#8b8a84', ribs: 2, ends: true, deep: 2.4 }); N.pts.forEach((p, i) => { if (i % 2 === 0) beam(b, P(p, t.off + 1.4, t.y - 2), P(p, t.off + 1.4, yR + 0.6), 1.2, 1.8, RAW); });
  for (const x of [-1, 1]) for (const z of [-1, 1]) mast(b, x * 84, z * 62, BACK[4] + 8, Math.atan2(-x * 60, -z * 40), 7, 5);
  // Fundo leste aberto: placar gigante, mastros e o muro.
  display(K, 78, 11, 0, -H, 28, 10.6, { legs: 1 }); brickWall(b, 72, -18, 72, 18, 4.4, c1, RAW); for (let i = 0; i < 3; i++) ads.wall(i === 1 ? -1 : i, 71.86, 0.4, -12 + i * 12, -H, 10.6, 3.6); for (const z of [-26, -21, 21, 26]) banner(b, 76, 0, z, 18, Math.abs(z) > 24 ? [c1, c2] : [c2, c1], -0.4, 5, 3.2);
  b.flat(rectPoly(70, 0, 22, 52), 0.02, '#b9b3a4'); beira(K, 10.5); cabin(K, 0, yR - 3.6, -(B + 10.5 + t.off - 3), 0, 7); gatehouse(K, B + 10.5 + t.off + 12, 22, 8); nameplate(K, 0, yR + 5.1, -(B + 10.5 + t.off - 17.6), 30, 3.2); void E; return yR + 7;
}

// ---- 5 · Arena
export function arena(K) {
  const { b, nb, c1, c2, style, nat } = K, r = RECUO[5], y0 = r.alto; K.floor = '#c9cbc9'; K.arena = true; const st = ['#aab0b2', '#f4f5f2'];
  /** Tigela de dois anéis com camarotes no meio. */
  const bowl = (secs, o = {}) => {
    const t = terrace(K, secs, { rows: 24, y0, ring: true, mouths: mid(K, 1.2), stair: st, away: visit, org: gang, front: c1, paint: (s, u, a, k) => (s.name === 'N' ? { kind: WORD } : blocks(K, 4)(s, u, a, k)), ...o }), [far, near] = halves(secs);
    const deck = (S, hide) => terrace(K, S, { ...boxes(K, S, t, { h: 4, over: 4.4, near: hide }), rows: 28, step: 0.78, rise: 0.57, ring: !o.caps, caps: o.caps, tier: 1, near: hide, crowd: !hide, roof: true, front: WHITE, stair: st, away: visit, mouths: { every: 2, r0: 0, r1: 5, phase: 1 }, c1: shade(c1, 0.96) }); const h = deck(far, false); if (near.length) deck(near, true); return { t, h, far, near };
  };
  if (style === 1) return ringed(K, bowl);
  if (style === 2) return hung(K, bowl);
  // Retangular, colada no campo, cobertura inteira de vidro e chapa, arcos sobre as laterais.
  const L = rounded(A + r.end, B + r.side, 12, 5, 12), { t, h, far, near } = bowl(L), E = h.off + 0.6, T = h.y + 7.6, skin = (g, k) => mix(c1, '#ffffff', [0.03, 0.12, 0.2, 0.07, 0.15, 0][(g * 5 + k) % 6]);
  for (const [q, S] of [[b, far], [nb, near]]) {
    loft(q, S, [[E + 0.4, 0], [E + 0.4, 6], [E + 2.2, 7], [E + 2.9, T * 0.6], [E + 1.9, T - 1.4], [E + 1.9, T - 0.5], [E + 1, T + 0.4]], (k, g) => (k === 0 ? glaze(k, g) : k === 1 ? WHITE : k === 4 ? grad('#fff2c8', '#fff2c8', 'glow') : k === 5 ? WHITE : g % 9 === 4 ? c2 : skin(g, k)));
    cover(q, S, { oIn: 4, oOut: E + 2.2, yIn: T + 1.8, yOut: T + 0.3, th: 1.1, c1, c2: WHITE, main: '#f3f2ec', glass: 7.5, ribs: 1, deep: 2.2, arch: 0.5 });
  }
  racks(b, far, 5.2, T - 0.4, 15, 7, 2); for (const [q, z] of [[b, -1], [nb, 1]]) truss(q, z * (B + r.side + 6), T + 3, A + 30, 15, c1); display(K, 0, T + 4.6, -(B + r.side + 4), 0, 26, 9.4, { tilt: 0.1 }); display(K, -(A + r.end + t.off + 0.6), h.y0 + 9, 0, H, 17, 6.4, { tilt: 0.1 });
  beira(K, r.side); cabin(K, 0, h.y0 - 3.7, -(B + r.side + t.off - 0.2), 0, 8); gatehouse(K, B + r.side + E + 5, 24, 9); plaza(K); nameplate(K, -36, T + 3.4, -(B + r.side + 4.4), 28, 3); return T + 16;
}
/** Arco treliçado sobre a cobertura da lateral. */
function truss(b, z, y, half, h, c1) { const n = 18, at = (i, o, d) => { const u = i / n * 2 - 1; return [u * half, y + h * (1 - u * u) + o * (1 - u * u * 0.6), z + d]; }; for (let i = 0; i < n; i++) { for (const [o, d] of [[2.4, 0], [0, -1.3], [0, 1.3]]) beam(b, at(i, o, d), at(i + 1, o, d), 0.6, 0.6, WHITE); const k = i % 2 ? 1.3 : -1.3; beam(b, at(i, 0, -k), at(i + 1, 2.4, 0), 0.28, 0.28, '#d5dcde'); if (i && i % 2 === 0) beam(b, at(i, 0, 0), [at(i, 0, 0)[0], y - 1.6, z], 0.2, 0.2, '#dfe5e7'); } for (const x of [-half, half]) b.box(x, y - 4, z, 3, 5, 4, c1, { r: 0 }); }
/** Esplanada com mastros e palmeiras nas quinas. */
function plaza(K) { const { b, nat, c1, c2 } = K; for (const x of [-1, 1]) for (let i = 0; i < 3; i++) nat.push(['palm', x * (96 + i * 5), -76 + i * 4, 2.4]); for (const x of [-66, -58, -50]) banner(b, x, 0, -88, 16, x === -58 ? [c2, c1] : [c1, c2], 0.3, 4.6, 2.9); }
/** Oval com cobertura de membrana em anel, plissada e em sela. */
function ringed(K, bowl) {
  const { b, nb, c1, c2 } = K, O = oval(A + 12.5, B + 10.5, 6.5, 44, 24, [12, 8, 6]), { t, h, far, near } = bowl(O), E = h.off + 0.6, T = h.y + 7, all = O.flatMap((s) => s.pts.slice(0, -1).map((p, i) => [s, p, s.pts[i + 1]])), sad = (p) => 4 * (Math.abs(p.nz) - Math.abs(p.nx)), lift = (p, off, y) => { const q = P(p, off, y); q[1] += sad(p) + 3.4; return q; };
  all.forEach(([s, p, q], g) => { const k = isS(s) ? nb : b, m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, nx: (p.nx + q.nx) / 2, nz: (p.nz + q.nz) / 2 }, w = g % 2 ? WHITE : '#e9ece9', o0 = 4, o1 = E + 2.8;
    for (const [a, c, sh] of [[p, m, 1.02], [m, q, 0.84]]) { const pa = a === m ? 1.7 : -0.3, pc = c === m ? 1.7 : -0.3; k.quad(lift(a, o0, T - 1 + pa * 0.5), lift(c, o0, T - 1 + pc * 0.5), lift(c, o1, T + pc), lift(a, o1, T + pa), shade(w, sh)); } // pano dobrado
    k.quad(lift(p, o0, T - 2), lift(q, o0, T - 2), lift(q, o0, T - 0.6), lift(p, o0, T - 0.6), c1); k.quad(lift(p, o0 + 0.4, T - 1.6), lift(q, o0 + 0.4, T - 1.6), lift(q, o0 + 1.7, T - 1.6), lift(p, o0 + 1.7, T - 1.6), '#fff2c8', 'glow'); k.quad(lift(p, o0, T - 1.7), lift(q, o0, T - 1.7), lift(q, o1, T - 1), lift(p, o1, T - 1), '#7d8890', 'glow', '#59636b'); beam(k, lift(p, o1, T), lift(q, o1, T), 1.2, 1.2, WHITE); beam(k, lift(p, o0, T - 1.3), lift(p, o1, T - 0.4), 0.4, 0.6, '#c5cdd0');
    const y0 = 7, yT = (r) => T - 0.6 + sad(r) + 3.4, W = (r, y, o) => P(r, o, y), md = (r) => (y0 + yT(r)) / 2, gl = glaze(0, g); k.quad(P(p, E + 0.4, 0), P(q, E + 0.4, 0), P(q, E + 0.4, y0), P(p, E + 0.4, y0), gl.lo, gl.mat, gl.hi); k.quad(P(p, E + 0.4, y0), P(q, E + 0.4, y0), P(q, E + 2.4, y0), P(p, E + 2.4, y0), WHITE); k.quad(P(p, E + 1.4, y0), P(q, E + 1.4, y0), P(q, E + 1.8, yT(q)), P(p, E + 1.8, yT(p)), shade(c1, 0.92 + (g % 3) * 0.1), 'matte', shade(c1, 1.3));
    for (const [a, c] of [[W(p, y0, E + 2.5), W(m, md(m), E + 2.8)], [W(m, md(m), E + 2.8), W(q, y0, E + 2.5)], [W(p, yT(p), E + 2.6), W(m, md(m), E + 2.8)], [W(m, md(m), E + 2.8), W(q, yT(q), E + 2.6)]]) beam(k, a, c, 0.4, 0.4, WHITE); if (g % 3 === 0) beam(k, lift(p, E + 2.8, T), lift(p, E + 2.8, T + 5.6), 0.4, 0.4, c2); });
  racks(b, far, 5, T + 1.4, 16, 7, 2); for (const n of ['NW', 'NE']) { const q = spot(O.find((s) => s.name === n), 0.5, 11); display(K, q.x, h.y - 6, q.z, q.ry, 18, 6.8, { tilt: 0.1 }); }
  beira(K, 10.5); cabin(K, 0, h.y0 - 3.7, -(B + 10.5 + t.off - 0.2), 0, 8); gatehouse(K, B + 10.5 + E + 6, 24, 9); plaza(K); nameplate(K, 0, T + 7.4, -(B + 10.5 + 4.6), 30, 3.2); return T + 12;
}
/** Quatro arquibancadas soltas e íngremes, penduradas em quatro torres nas quinas. */
function hung(K, bowl) {
  const { b, nb, c1, c2 } = K, r = RECUO[5], N = side('N', -56, 56, B + r.side, 14), S = side('S', -56, 56, B + r.side, 14), E = side('E', -36, 36, A + r.end, 10), W = side('W', -36, 36, A + r.end, 10), L = [N, E, S, W], { t, h, far, near } = bowl(L, { caps: { col: c1 }, ring: false, away: (s) => s === 'E' }), o = h.off + 0.6, T = h.y + 7;
  for (const [q, s] of [...far.map((s) => [b, s]), ...near.map((s) => [nb, s])]) { loft(q, [s], [[o, 0], [o, 7.4], [o + 1.1, 8], [o + 1.1, T - 1.2], [o, T]], (k, g) => (k === 0 ? glaze(k, g) : k === 2 ? (g % 2 ? grad(shade(c1, 0.8), c1) : grad('#3d6275', '#a5d3df', 'glass')) : WHITE)); for (const p of [s.pts[0], s.pts.at(-1)]) b.quad(P(p, h.off0, h.yb), P(p, o, h.yb), P(p, o, h.y + 0.6), P(p, h.off0, h.y0 + 0.8), c1); cover(q, [s], { oIn: 3.4, oOut: o + 2.8, yIn: T + 3.4, yOut: T, th: 1, c1: c2, c2: c1, main: c1, glass: 5, ribs: 2, ends: true, deep: 2.4 }); s.pts.forEach((p, i) => { if (i % 2 === 0) beam(q, P(p, o + 1.3, 8), P(p, o + 1.3, T), 0.5, 0.8, WHITE); }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const px = x * 72, pz = z * 53, hh = T + 18, k = z > 0 ? nb : b; k.prism(rectPoly(px, pz, 11, 11, 2.2), 0, hh - 10, '#eef0ee', { taper: 1.1, ao: 0.22 }); k.prism(rectPoly(px, pz, 9, 9, 2), hh - 10, hh - 8.6, c2, { ao: 0 }); beam(k, [px, hh - 8.6, pz], [px, hh + 2, pz], 1.6, 1.6, WHITE); for (let i = 0; i < 4; i++) k.prism(rectPoly(px, pz, 10.9 - i * 0.4, 10.9 - i * 0.4, 2.2), 7 + i * 8, 10 + i * 8, i % 2 ? c1 : '#7fb4c4', { ao: 0, mat: i % 2 ? 'matte' : 'glass', cap: false }); k.push(px, hh - 8, pz, Math.atan2(-x * 60, -z * 40)); lamps(k, 4, 8, 4); k.pop(); for (const [ex, ez] of [[x * 42, z * 48], [x * 55, z * 62], [x * 66, z * 24], [x * 80, z * 32]]) beam(Math.abs(ez) > 40 ? k : b, [px, hh + 1.4, pz], [ex, T + 4.6, ez], 0.3, 0.3, '#dfe5e7'); }
  racks(b, far, 4.8, T + 1.4, 16, 7, 2); display(K, 0, T + 5.4, -(B + r.side + 5), 0, 26, 9.4, { tilt: 0.1 }); display(K, A + r.end + t.off + 0.6, h.y0 + 9, 0, -H, 16, 6, { tilt: 0.1 }); beira(K, r.side); cabin(K, 0, h.y0 - 3.7, -(B + r.side + t.off - 0.2), 0, 8); gatehouse(K, B + r.side + o + 5, 24, 9); plaza(K); nameplate(K, -34, T + 5, -(B + r.side + 3.8), 26, 3); return T + 14;
}
