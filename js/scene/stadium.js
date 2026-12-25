// Estádio de 0 (terreno herdado) a 5 (arena). Tudo sai de seções em volta do gramado e perfis "esticados" ao longo delas.
import * as THREE from './three.js';
import { Builder, C, shade, roundRect, circlePoly, rectPoly, textBits } from './geo.js';
import { FIELD, STADIUM } from './layout.js';
import { makeNature } from './nature.js';
import { goal, line, arc, fence, flood, solid, INK, CREAM, CONC, STEEL, WHITE, lamp, planter } from './props.js';

const { a: FA, b: FB } = FIELD, BA = 18, BB = 12.6, BR = 4;
/** Seções do anel: cada uma é uma lista de pontos com a normal para fora. */
function ringSecs(sa = 20, sb = 12, sc = 6) {
  const X = BA - BR, Z = BB - BR, S = [];
  const L = (name, x0, z0, x1, z1, nx, nz, n) => S.push({ name, straight: true, pts: Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, nx, nz })) });
  const A = (name, cx, cz, t0) => S.push({ name, pts: Array.from({ length: sc + 1 }, (_, i) => { const t = t0 + i / sc * Math.PI / 2, nx = Math.cos(t), nz = Math.sin(t); return { x: cx + nx * BR, z: cz + nz * BR, nx, nz }; }) });
  L('N', -X, -BB, X, -BB, 0, -1, sa); A('NE', X, -Z, -Math.PI / 2); L('E', BA, -Z, BA, Z, 1, 0, sb); A('SE', X, Z, 0);
  L('S', X, BB, -X, BB, 0, 1, sa); A('SW', -X, Z, Math.PI / 2); L('W', -BA, Z, -BA, -Z, -1, 0, sb); A('NW', -X, -Z, Math.PI);
  return S;
}
const straightSec = (side, half, n = 20) => {
  const T = { N: [-half, -BB, half, -BB, 0, -1], S: [half, BB, -half, BB, 0, 1], E: [BA, -half, BA, half, 1, 0], W: [-BA, half, -BA, -half, -1, 0] }[side];
  return { name: side, straight: true, pts: Array.from({ length: n + 1 }, (_, i) => ({ x: T[0] + (T[2] - T[0]) * i / n, z: T[1] + (T[3] - T[1]) * i / n, nx: T[4], nz: T[5] })) };
};
const P = (p, off, y) => [p.x + p.nx * off, y, p.z + p.nz * off];

function loft(b, secs, prof, col, mat = 'matte') {
  let g = 0;
  for (const s of secs) for (let j = 0; j < s.pts.length - 1; j++, g++) for (let k = 0; k < prof.length - 1; k++) {
    const c = col(k, g, s, j); if (!c) continue;
    const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], p = s.pts[j], q = s.pts[j + 1];
    b.quad(P(p, o0, y0), P(q, o0, y0), P(q, o1, y1), P(p, o1, y1), Array.isArray(c) && c.lo ? c.lo : c, c.mat || mat, c.hi);
  }
}
const grad = (lo, hi, mat) => Object.assign([...C(lo)], { lo: C(lo), hi: C(hi), mat });
/** Fecha a lateral de um trecho reto com o polígono do perfil (off,y). */
function endCap(b, s, prof, col) {
  for (const p of [s.pts[0], s.pts[s.pts.length - 1]]) for (let k = 0; k < prof.length - 1; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1]; if (Math.abs(o1 - o0) > 0.01) b.quad(P(p, o0, 0), P(p, o1, 0), P(p, o1, y1), P(p, o0, y0), col); }
}

/** Arquibancada em degraus com cadeiras. Devolve o topo e o fundo. */
function stand(b, secs, o, spots) {
  const { rows, rd = 0.72, rh = 0.46, off0 = 0.7, y0 = 0.9, tierAt = 99, tierUp = 1.3, tierGap = 0.5, seat, wood = false, closed = false, front = CONC, floor = CONC, away } = o;
  const prof = [[off0, 0], [off0, y0]], tr = []; let off = off0, y = y0;
  for (let i = 0; i < rows; i++) {
    if (i === tierAt) { prof.push([off, y + tierUp]); y += tierUp; prof.push([off + tierGap, y]); off += tierGap; }
    y += rh; prof.push([off, y]); prof.push([off + rd, y]); tr.push([off, y]); off += rd;
  }
  const light = shade(floor, 1.06), dark = shade(floor, 0.78);
  loft(b, secs, prof, (k) => (k === 0 ? front : prof[k][0] === prof[k + 1][0] ? (prof[k + 1][1] - prof[k][1] > rh + 0.2 ? grad('#1d3d4d', '#8cc4d6', 'glass') : dark) : light));
  if (!closed) secs.forEach((s) => endCap(b, s, prof, shade(floor, 0.9)));
  for (const s of secs) {
    tr.forEach(([o0, yy], i) => {
      const at = o0 + rd * 0.55, pts = s.pts, L = [0];
      for (let j = 1; j < pts.length; j++) { const p = P(pts[j - 1], at, 0), q = P(pts[j], at, 0); L.push(L[j - 1] + Math.hypot(q[0] - p[0], q[2] - p[2])); }
      const len = L.at(-1), n = Math.floor((len - (s.straight ? 0.4 : 0.9)) / 0.66), pad = (len - n * 0.66) / 2; let j = 1;
      for (let q = 0; q < n; q++) {
        if (s.straight && n > 24 && (q === Math.round(n / 4) || q === n - 1 - Math.round(n / 4))) continue; // corredores
        const d = pad + (q + 0.5) * 0.66; while (j < L.length - 1 && L[j] < d) j++;
        const t = (d - L[j - 1]) / (L[j] - L[j - 1]), A = pts[j - 1], B = pts[j], nx = A.nx + (B.nx - A.nx) * t, nz = A.nz + (B.nz - A.nz) * t, l = Math.hypot(nx, nz), N = [nx / l, nz / l];
        const pa = P(A, at, 0), pb = P(B, at, 0), x = pa[0] + (pb[0] - pa[0]) * t, z = pa[2] + (pb[2] - pa[2]) * t;
        const c = seat ? seat(s.name, i, q, n) : null, isAway = away ? away(s.name, q / n) : false;
        spots.push({ x: x - N[0] * 0.05, y: yy, z: z - N[1] * 0.05, ry: Math.atan2(-N[0], -N[1]), away: isAway });
        if (!c) continue;
        const T = [-N[1], N[0]], w = 0.26, pt = (u, o1, h) => [x + T[0] * u + N[0] * o1, yy + h, z + T[1] * u + N[1] * o1];
        b.quad(pt(-w, -0.2, 0), pt(w, -0.2, 0), pt(w, -0.2, 0.24), pt(-w, -0.2, 0.24), shade(c, 0.75), 'deco');
        b.quad(pt(-w, -0.2, 0.24), pt(w, -0.2, 0.24), pt(w, 0.12, 0.22), pt(-w, 0.12, 0.22), c, 'deco');
        b.quad(pt(-w, 0.12, 0.2), pt(w, 0.12, 0.2), pt(w, 0.24, 0.6), pt(-w, 0.24, 0.6), shade(c, 0.92), 'deco', shade(c, 1.1));
      }
    });
    if (wood) tr.forEach(([o0, yy]) => { const p = s.pts[0], q = s.pts.at(-1); for (const h of [0.12, 0.36]) b.limb(P(p, o0 + h, yy + 0.06), P(q, o0 + h, yy + 0.06), 0.09, 0.09, shade('#c08a54', 0.9 + b.rand() * 0.25), 4); });
  }
  return { off, y, prof };
}

function pitchField(b, lv) {
  const G = { 0: null, 1: ['#8f9f4a', '#87984a'], 2: ['#74a844', '#69a03f'], 3: ['#68ab43', '#579b3a'], 4: ['#5fae45', '#4c9a3b'], 5: ['#5ab548', '#449c3d'] }[lv];
  if (lv === 0) {
    b.flat(roundRect(0, 0, 39, 27.5, 5, 5).map(([x, z]) => [x + (b.rand() - 0.5) * 1.5, z + (b.rand() - 0.5) * 1.5]), 0.03, '#a3904f');
    b.flat(roundRect(0, 0, 35.5, 24.4, 3.5, 5).map(([x, z]) => [x + (b.rand() - 0.5) * 1.3, z + (b.rand() - 0.5) * 1.3]), 0.055, '#c08d58');
    for (let i = 0; i < 26; i++) b.patch((b.rand() - 0.5) * 30, (b.rand() - 0.5) * 19, 0.8 + b.rand() * 2.2, 0.075 + i * 0.0012, ['#cb9a64', '#b5824e', '#c6935c', '#ad7b49'][i % 4], 1.6);
    for (let i = 0; i < 30; i++) { const e = i % 2, x = e ? (b.rand() - 0.5) * 34 : (b.rand() < 0.5 ? -1 : 1) * (12 + b.rand() * 5), z = e ? (b.rand() < 0.5 ? -1 : 1) * (8 + b.rand() * 4) : (b.rand() - 0.5) * 20; b.patch(x, z, 0.5 + b.rand() * 1.3, 0.11 + i * 0.001, ['#8f9a4c', '#9ba353', '#7f9145'][i % 3], 1.5); }
    b.patch(6.5, -3.4, 1.7, 0.15, '#8a6a48', 1.7, 12); b.patch(6.5, -3.4, 1.3, 0.16, '#8fb0b8', 1.7, 12); b.patch(-9, 5, 0.9, 0.155, '#8fb0b8', 1.8, 11);
  } else {
    b.flat(roundRect(0, 0, BA * 2 + 0.6, BB * 2 + 0.6, BR, 6), 0.03, lv === 1 ? '#93a552' : lv === 2 ? '#7da64c' : lv === 3 ? '#b8654a' : '#4a8f3b');
    const n = lv === 1 ? 8 : 16; b.flat(rectPoly(0, 0, FA * 2 + 1.6, FB * 2 + 1.4), 0.045, G[1]);
    for (let i = 0; i < n; i++) { const x0 = -FA + i * 2 * FA / n; b.flat([[x0, -FB - 0.7], [x0 + 2 * FA / n, -FB - 0.7], [x0 + 2 * FA / n, FB + 0.7], [x0, FB + 0.7]], 0.06, G[i % 2]); }
    if (lv === 1) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.patch(s * (14.4 - i * 1.3), (b.rand() - 0.5) * 2, 1.7 - i * 0.25, 0.075 + i * 0.002, '#bb9560'); for (let i = 0; i < 9; i++) b.patch((b.rand() - 0.5) * 20, (b.rand() - 0.5) * 14, 0.5 + b.rand() * 1.1, 0.085 + i * 0.001, i % 2 ? '#b0a05a' : '#a7985a', 1.5); }
    if (lv === 2) for (const s of [-1, 1]) b.patch(s * 15, 0, 1.2, 0.08, '#a79a58');
  }
  // Marcações de cal.
  const w = lv < 2 ? 0.17 : 0.2, y = 0.13 + (lv ? 0 : 0.05), base = lv === 0 ? '#e0cfae' : lv === 1 ? '#eeefd8' : '#f7faf0';
  const seg = (x0, z0, x1, z1) => { if (lv) return line(b, x0, z0, x1, z1, w, y, base); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.3); for (let i = 0; i < n; i++) if (b.rand() < 0.68) line(b, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, x0 + (x1 - x0) * (i + 0.9) / n, z0 + (z1 - z0) * (i + 0.9) / n, w * (0.6 + b.rand() * 0.6), y, base); };
  seg(-FA, -FB, FA, -FB); seg(-FA, FB, FA, FB); seg(-FA, -FB, -FA, FB); seg(FA, -FB, FA, FB); seg(0, -FB, 0, FB);
  if (lv) { arc(b, 0, 0, 2.9, 0, Math.PI * 2, w, y, base, 36); b.flat(circlePoly(0, 0, 0.25, 8), y, base); } else for (let i = 0; i < 18; i++) if (b.rand() < 0.65) arc(b, 0, 0, 2.9, i / 18 * 6.283, (i + 0.9) / 18 * 6.283, w * 0.8, y, base, 2);
  for (const s of [-1, 1]) {
    seg(s * FA, -6, s * (FA - 4.9), -6); seg(s * FA, 6, s * (FA - 4.9), 6); seg(s * (FA - 4.9), -6, s * (FA - 4.9), 6);
    if (lv) { seg(s * FA, -3.3, s * (FA - 1.8), -3.3); seg(s * FA, 3.3, s * (FA - 1.8), 3.3); seg(s * (FA - 1.8), -3.3, s * (FA - 1.8), 3.3); const m = s > 0 ? Math.PI : 0; arc(b, s * (FA - 3.4), 0, 2.7, m - 0.98, m + 0.98, w, y, base, 12); b.flat(circlePoly(s * (FA - 3.4), 0, 0.2, 8), y, base); }
  }
}

function boards(b, sides, c1, c2, h = 0.75) {
  const cols = [c1, WHITE, c2, INK], seg = 2.5; let i = 0;
  const run = (x0, z0, x1, z1, ry) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / seg); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, c = cols[i++ % 4]; b.at(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, () => { b.box(0, 0.06, 0, L / n - 0.06, h, 0.14, c, { r: 0, ao: 0 }); const ink = i % 4 === 1 ? c2 : i % 4 === 2 ? c1 : i % 4 === 3 ? c1 : c2; b.box(-L / n * 0.22, h * 0.36, 0.09, 0.34, 0.34, 0.03, ink, { r: 0 }); b.box(L / n * 0.12, h * 0.4, 0.09, L / n * 0.42, 0.16, 0.03, ink, { r: 0 }); }); } };
  if (sides.includes('N')) run(-15, -FB - 1.45, 15, -FB - 1.45, 0);
  if (sides.includes('S')) run(-15, FB + 1.45, 15, FB + 1.45, Math.PI);
  for (const s of [-1, 1]) if (sides.includes(s > 0 ? 'E' : 'W')) { run(s * (FA + 1.75), -9, s * (FA + 1.75), -3.4, -s * Math.PI / 2); run(s * (FA + 1.75), 3.4, s * (FA + 1.75), 9, -s * Math.PI / 2); }
}
function dugouts(b, c1) {
  for (const x of [-5.2, 5.2]) b.at(x, 0.05, -FB - 0.95, 0, () => { const p = []; for (let i = 0; i <= 5; i++) { const t = i / 5 * 1.45; p.push([-0.45 + Math.sin(t) * 0.1 - (1 - Math.cos(t)) * -0.75, Math.sin(t) * 1.25]); } for (let i = 0; i < 5; i++) b.quad([-1.6, p[i][1], p[i][0]], [1.6, p[i][1], p[i][0]], [1.6, p[i + 1][1], p[i + 1][0]], [-1.6, p[i + 1][1], p[i + 1][0]], i > 2 ? c1 : '#9fd0de', i > 2 ? 'matte' : 'glass'); for (let i = 0; i < 5; i++) b.box(-1.25 + i * 0.62, 0, -0.1, 0.45, 0.5, 0.4, c1, { r: 0 }); });
}
/** Parede externa com arcadas, faixa e parapeito. */
function backWall(b, secs, off, h, c1, c2, o = {}) {
  const { step = 2 } = o;
  loft(b, secs, [[off, 0], [off, h * 0.52], [off, h - 0.75], [off + 0.12, h - 0.75], [off + 0.12, h], [off - 0.18, h]], (k, g, s, j) => {
    if (k === 0) return j % step ? grad('#20303a', '#4d7488', 'glass') : grad(shade(CREAM, 0.72), shade(CREAM, 0.9)); if (k === 1) return grad(shade(CREAM, 0.9), CREAM); if (k === 3) return c1; if (k === 4) return shade(c1, 1.1); return shade(c1, 0.8);
  });
  secs.forEach((s) => s.pts.forEach((p, j) => { if (j % step === 0) b.limb(P(p, off + 0.12, 0), P(p, off + 0.12, h - 0.75), 0.17, 0.13, '#fbf3e4', 4); }));
}
/** Cobertura em gomos com nervuras, testeira e lado de baixo. */
function roof(b, secs, oIn, oOut, yIn, yOut, o) {
  const { c1, c2, main = WHITE, th = 0.35, rib = true, glassIn = 0, closed = false } = o;
  const cut = oIn + glassIn, yc = yIn + (yOut - yIn) * glassIn / (oOut - oIn);
  if (glassIn) loft(b, secs, [[oIn, yIn + th], [cut, yc + th]], (k, g) => grad(shade('#6fb0c4', 0.95 + g % 2 * 0.1), '#d5f0f5', 'glass'));
  loft(b, secs, [[cut, yc + th], [(cut + oOut) / 2, (yc + yOut) / 2 + th + 0.12], [oOut, yOut + th]], (k, g) => shade(main, g % 2 ? 1 : 0.93));
  loft(b, secs, [[cut, yc], [oOut, yOut]], () => '#6c747a');
  loft(b, secs, [[oIn, yIn - 0.1], [oIn, yIn + th + 0.08], [oIn + 0.3, yIn + th + 0.08]], () => c1); loft(b, secs, [[oOut, yOut - 0.1], [oOut, yOut + th + 0.06], [oOut - 0.3, yOut + th + 0.08]], () => c2);
  if (rib) secs.forEach((s) => s.pts.forEach((p, j) => { if (j % 2 === 0) b.limb(P(p, oIn, yIn + th + 0.02), P(p, oOut, yOut + th + 0.05), 0.07, 0.07, glassIn ? '#e8eef0' : shade(main, 0.82), 4); }));
  if (!closed) secs.forEach((s) => { for (const p of [s.pts[0], s.pts.at(-1)]) b.quad(P(p, oIn, yIn - 0.05), P(p, oOut, yOut - 0.05), P(p, oOut, yOut + th + 0.05), P(p, oIn, yIn + th + 0.05), c1); });
}

function makeScreen(w, h) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return { cv, tex, mat, mesh };
}

/**
 * Monta o estádio. `look`: { colors, short }. Devolve { group, spots, near, nets, height, setScreen, dispose }.
 * `near` é a cobertura do lado da câmera, escondida durante a partida.
 */
export function makeStadium(mats, level, look, building) {
  const lv = Math.max(0, Math.min(5, level | 0)), group = new THREE.Group(), near = new THREE.Group(), spots = [];
  group.position.set(STADIUM.x, 0, STADIUM.z);
  const b = new Builder(40 + lv), nb = new Builder(50 + lv), c1 = solid(look.colors.primary), c2 = solid(look.colors.secondary), nat = [];
  pitchField(b, lv);
  const bits = textBits((look.short || 'FC').slice(0, 3));
  const seat = (word, from) => (s, i, q, n) => {
    if (word && s === 'N') { const W = bits[0].length * 2, x0 = Math.round((n - W) / 2), px = Math.floor((q - x0) / 2), r = from + 4 - i; if (r >= 0 && r < 5 && bits[r][px]) return c2; return shade(c1, 1); }
    if (s.length === 2) return i % 4 === 3 ? c2 : c1; return Math.floor(q / 6) % 4 === 3 ? shade(c2, 1) : shade(c1, 0.96 + (q % 2) * 0.06);
  };
  const awayEnd = (s, f) => s === 'NE' || (s === 'E' && f < 0.55);
  let height = 3.4, outer = 0;

  // Anel de circulação.
  const rp = (o) => roundRect(0, 0, (31 + o) * 2, (25.4 + o) * 2, 13, 9);
  if (lv < 2) { b.ring(rp(0.9), rp(-0.9), 0.06, lv ? '#d3bd92' : '#cfb083'); } else { b.ring(rp(1.6), rp(-1.6), 0.045, '#efe4cc'); b.ring(rp(1.35), rp(-1.35), 0.06, '#dccba8'); if (lv >= 3) b.ring(rp(-1.6), roundRect(0, 0, BA * 2, BB * 2, BR, 9), 0.025, lv >= 4 ? '#d3cbbb' : '#c9bf9f'); }
  if (lv >= 2) for (const [x, z] of [[-24, 24.6], [-10, 24.6], [20, 24.6]]) lamp(b, x, z + 2.3, 3.6, Math.PI / 2);

  if (lv === 0) {
    for (const s of [-1, 1]) goal(b, s * FA, 0, s > 0 ? 0 : Math.PI, 4.8, 1.95, 1.4, { col: '#9a7048', r: 0.1, net: false, wonky: s > 0 ? 1 : -0.7 });
    for (let i = 0; i < 74; i++) { const t = b.rand() * 6.283, k = 1 + b.rand() * 0.32, x = Math.max(-1, Math.min(1, Math.cos(t) * 1.25)) * 18.6 * k, z = Math.max(-1, Math.min(1, Math.sin(t) * 1.25)) * 12.9 * k; nat.push([b.rand() < 0.86 ? 'tuft' : 'bush', x, z, 0.8 + b.rand() * 0.9]); }
    [['oak', -23.5, -15.5, 1.25], ['oak', 23.5, -17, 1.15], ['ipeY', 24, 14, 1.15], ['oak', -25, 15.5, 1], ['bush', -22, 8, 1.4], ['bush', 21.5, -8, 1.3], ['cypress', -24.5, -9, 0.9]].forEach((q) => nat.push(q));
    // Banco de tábua, pneus e tambor: a herança.
    b.box(-6, 0.42, -13.6, 4.2, 0.12, 0.5, '#a8794a', { r: 0 }); for (const x of [-7.7, -4.3]) b.cyl(x, 0, -13.6, 0.26, 0.3, 0.42, '#7c5533', { seg: 7 });
    b.box(5, 0.42, -13.8, 3.4, 0.12, 0.5, '#96693f', { r: 0 }); for (const x of [3.8, 6.2]) b.cyl(x, 0, -13.8, 0.26, 0.3, 0.42, '#7c5533', { seg: 7 });
    for (let i = 0; i < 5; i++) { b.cyl(-18.8 + i * 0.95, 0, 14.3, 0.42, 0.42, 0.34, i % 2 ? '#e9e2d2' : '#3a4046', { seg: 9, top: '#2a3034' }); }
    b.cyl(19.6, 0, -11.6, 0.42, 0.42, 1.1, '#3f7fa8', { seg: 10, top: '#2f6283' });
    b.at(-15, 0, 13.9, 0.2, () => { b.limb([-0.9, 0, 0], [-0.9, 2, 0], 0.08, 0.07, '#8a6440', 5); b.limb([0.9, 0, 0], [0.95, 1.9, 0], 0.08, 0.07, '#8a6440', 5); b.push(0, 0, 0, 0, 0, -0.05); b.box(0, 1.05, 0.1, 2.4, 0.95, 0.1, '#efe3c8', { r: 0 }); b.push(0, 0, 0.15); b.text(look.short || 'FC', 0, 1.24, 0.12, '#7a4a2b', 0.03); b.pop(); b.pop(); });
    for (let i = 0; i < 34; i++) { const n = i < 22, x = n ? -14.5 + i * 1.35 : -13 + (i - 22) * 2.4; spots.push({ x: x + b.rand() * 0.5, y: 0, z: n ? -12.7 - b.rand() * 1.8 : 13 + b.rand(), ry: n ? 0 : Math.PI, away: n ? i > 18 : i < 24 }); }
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; spots.push({ x: s * (18.6 + b.rand()), y: 0, z: -9 + i * 1.6, ry: -s * Math.PI / 2, away: s > 0 && i < 6 }); }
  } else {
    for (const s of [-1, 1]) for (const q of [-1, 1]) { b.limb([s * FA, 0.05, q * FB], [s * FA, 1.05, q * FB], 0.04, 0.04, '#ffffff', 4); b.flag(s * FA, 0.68, q * FB, 0.55, 0.36, [c2], 0.4); }
    if (lv > 1) dugouts(b, c1);
  }
  if (lv === 1) {
    fence(b, [[-19, -11.9], [-19, 13.8], [2.2, 13.8]], 1.35, { post: '#e9efe9' }); fence(b, [[5.8, 13.8], [19, 13.8], [19, -11.9], [15.2, -11.9]], 1.35, { post: '#e9efe9' }); fence(b, [[-19, -11.9], [-14.6, -11.9]], 1.35, { post: '#e9efe9' });
    const t = stand(b, [straightSec('N', 12, 12)], { rows: 5, rd: 0.78, rh: 0.46, off0: 0.3, y0: 0.25, wood: true, front: '#8f623a', floor: '#b58453' }, spots); height = 6.4;
    const s = straightSec('N', 12, 8); s.pts.forEach((p) => b.limb(P(p, t.off + 0.05, 0), P(p, t.off + 0.05, t.y + 1), 0.1, 0.1, '#8a6038', 5)); for (const h of [0.5, 0.95]) b.limb(P(s.pts[0], t.off + 0.05, t.y + h), P(s.pts.at(-1), t.off + 0.05, t.y + h), 0.06, 0.06, '#a9764a', 4);
    for (const x of [-11.5, 0, 11.5]) b.pole(x, 0, -12.6 - t.off - 0.25, 6, 1.7, 1.05, x ? [c1, c2] : [c2, c1]);
    // Faixa estendida na frente e bar de madeira.
    for (let i = 0; i < 6; i++) b.box(-10 + i * 4, 0.35, 13.92, 3.3, 0.72, 0.05, i % 2 ? c2 : c1, { r: 0 });
    b.at(-23.2, 0, -8, Math.PI / 2, () => { b.box(0, 0, 0, 5, 2.4, 3, '#e8c98f'); b.at(0, 0, 1.52, 0, () => { b.box(0, 1, 0, 3.4, 1.1, 0.06, '#3b3029', { r: 0 }); b.box(0, 0.9, 0.2, 3.7, 0.12, 0.5, '#a8703f', { r: 0 }); b.awning(0, 2.75, 4.2, 1.5, c1, '#fff6e6', 0.6); b.text('BAR', 0, 2.75, 0.17, c1, 0.1); }); b.push(0, 2.4, -0.1); b.slope([-2.9, 0.1, 1.7], [2.9, 0.1, 1.7], [2.9, 0.7, -1.8], [-2.9, 0.7, -1.8], '#b9654a', 4); b.pop(); });
    for (const z of [-3.6, -1.6]) { b.cyl(-22.6, 0, z, 0.08, 0.08, 0.8, INK, { seg: 5 }); b.cyl(-22.6, 0.8, z, 0.6, 0.6, 0.08, '#f1ebdc', { seg: 9 }); }
    [['oak', 24.5, -15, 1.1], ['ipeY', 24.3, 14.6, 1.1], ['oak', -24.8, 15.5, 1], ['bush', 22, 3, 1.1], ['ipeP', 24.4, 1.5, 0.95], ['tuft', -20, 15, 1], ['tuft', 16, 15.2, 1.2], ['tuft', 20.5, -13, 1.2]].forEach((q) => nat.push(q));
    for (let i = 0; i < 26; i++) spots.push({ x: -13.5 + i * 1.1, y: 0, z: 14.5 + b.rand() * 0.6, ry: Math.PI, away: i > 20 });
  }
  if (lv === 2 || lv === 3) {
    const N = straightSec('N', 15, 20), rN = lv === 2 ? 7 : 9;
    const t = stand(b, [N], { rows: rN, seat: seat(true, lv === 2 ? 1 : 2), front: c1, away: lv === 2 ? (s, f) => f > 0.84 : null }, spots);
    backWall(b, [N], t.off, t.y + 0.9, c1, c2); const rx = lv === 2 ? '#e9e4da' : WHITE;
    roof(b, [N], 1.5, t.off + 0.9, t.y + 3.5, t.y + 2.5, { c1, c2, main: lv === 2 ? c1 : rx, th: 0.3 });
    for (let i = 0; i <= 20; i += 4) { const p = N.pts[i]; b.limb(P(p, t.off - 0.2, 0), P(p, t.off - 0.2, t.y + 2.7), 0.16, 0.16, STEEL, 6); b.limb(P(p, t.off - 0.2, t.y + 0.9), P(p, t.off - 3, t.y + 2.9), 0.09, 0.09, STEEL, 5); }
    height = t.y + 4.6;
    for (const x of [-14, -7, 0, 7, 14]) b.pole(x, t.y + 2.8, -BB - t.off - 0.5, 2.6, 1.6, 1, x % 14 ? [c2, c1] : [c1, c2]);
    boards(b, lv === 2 ? ['N', 'E', 'W', 'S'] : ['N'], c1, c2);
    if (lv === 2) {
      fence(b, [[-15.6, -13], [-19.4, -13], [-19.4, 14.2], [19.4, 14.2], [19.4, -13], [15.6, -13]], 1.7, { post: WHITE });
      const S = straightSec('S', 9, 12); const q = stand(b, [S], { rows: 3, seat: (s, i, k) => (Math.floor(k / 5) % 2 ? c1 : c2), off0: 2.2, y0: 0.35, front: CONC }, spots); loft(b, [S], [[q.off, 0], [q.off, q.y + 0.7]], () => grad(shade(CREAM, 0.8), CREAM)); loft(b, [S], [[q.off + 0.02, q.y + 0.35], [q.off + 0.02, q.y + 0.72]], () => c1);
      [['ipeY', 25, 12, 1.1], ['oak', -25.4, 13, 1], ['oak', 25.5, -14, 1.05], ['ipeP', -25.5, -13, 1.05], ['cypress', 25, -2, 0.9], ['cypress', -25, 0, 0.9]].forEach((k) => nat.push(k)); outer = 20;
    } else {
      const E = straightSec('E', 9.4, 12), W = straightSec('W', 9.4, 12), S = straightSec('S', 14, 20);
      const e = stand(b, [E, W], { rows: 6, seat: seat(false), front: c1, away: (s) => s === 'E' }, spots); backWall(b, [E, W], e.off, e.y + 0.9, c1, c2);
      const s = stand(b, [S], { rows: 5, seat: seat(false), front: c1 }, spots); backWall(b, [S], s.off, s.y + 0.9, c1, c2);
      for (const x of [-1, 1]) for (const z of [-1, 1]) flood(b, x * 20.6, z * 15.2 - (z < 0 ? 1 : 0), 9.5, Math.atan2(-x * 20, -z * 14));
      height = 10; outer = 17.5;
      [['ipeY', 26.2, 16.4, 0.9], ['ipeP', -26.2, 16.4, 0.9], ['cypress', 26.4, -16, 0.9], ['cypress', -26.4, -16, 0.9]].forEach((k) => nat.push(k));
    }
    // Bilheteria.
    b.at(1.2, 0, 21.2, 0, () => { b.box(0, 0, 0, 5, 2.6, 2.4, CREAM); b.flatRoof(0, 2.6, 0, 5.6, 3, c1, '#cfc8bb', 0.4); b.at(0, 0, 1.2, 0, () => { for (const x of [-1.45, 0, 1.45]) { b.win(x, 0.95, 0.9, 0.95, { lit: 0.7 }); b.box(x, 0.86, 0.25, 1.1, 0.1, 0.4, c2, { r: 0 }); } b.awning(0, 2.7, 4.8, 1, c1, '#fff7ea', 0.42); }); b.push(0, 0, 1.45); b.text('INGRESSOS', 0, 3.05, 0.11, WHITE, 0.1); b.pop(); });
  }
  let screen = null;
  if (lv >= 4) {
    const five = lv === 5, S = ringSecs(20, 12, 7), rows = five ? 11 : 9, isNear = (s) => ['S', 'SE', 'SW'].includes(s.name), far = S.filter((s) => !isNear(s)), nr = S.filter(isNear);
    const t = stand(b, S, { rows, rd: five ? 0.7 : 0.74, rh: five ? 0.5 : 0.48, seat: seat(true, five ? 1 : 2), front: c1, closed: true, tierAt: five ? 6 : 99, away: awayEnd }, spots);
    boards(b, ['N', 'S', 'E', 'W'], c1, c2, 0.62); outer = BB + t.off;
    if (!five) {
      backWall(b, S, t.off + 0.05, t.y + 1.1, c1, c2);
      const args = [t.off - 5.2, t.off + 0.9, t.y + 3.6, t.y + 2.5, { c1, c2, main: WHITE, th: 0.32, closed: true }];
      roof(b, far, ...args); roof(nb, nr, ...args);
      for (const [q, list] of [[b, far], [nb, nr]]) list.forEach((s) => s.pts.forEach((p, i) => { if (i % 4 === 0) { q.limb(P(p, t.off - 0.1, t.y + 0.6), P(p, t.off - 0.1, t.y + 2.8), 0.15, 0.15, STEEL, 5); q.limb(P(p, t.off - 0.1, t.y + 1), P(p, t.off - 2.8, t.y + 3.2), 0.08, 0.08, STEEL, 4); } }));
      for (const s of S) if (s.straight && s.name.length === 1 && s.name !== 'S') for (let i = 2; i < s.pts.length - 1; i += 4) { const p = s.pts[i], q = P(p, t.off - 5.1, t.y + 4.05); b.at(q[0], q[1], q[2], Math.atan2(-p.nx, -p.nz), () => { b.box(0, 0, 0, 1.7, 0.66, 0.16, INK, { r: 0 }); for (const x of [-0.5, 0, 0.5]) b.box(x, 0.12, 0.1, 0.38, 0.42, 0.06, '#fff4cf', { r: 0, mat: 'glow' }); }); }
      height = t.y + 5; for (const s of far) s.pts.forEach((p, i) => { if (i % 5 === 2) { const q = P(p, t.off + 0.8, t.y + 2.8); b.pole(...q, 2.2, 1.5, 0.9, i % 2 ? [c1, c2] : [c2, c1]); } });
    } else {
      const E = t.off + 0.05, T = t.y + 2.6, skin = (g) => (g % 5 === 4 ? c2 : shade(c1, [1.12, 0.96, 0.82, 1.0][g % 5]));
      const face = [[E + 0.5, 0], [E + 0.5, 1.7], [E + 1.3, 2.1], [E + 1.9, T * 0.55], [E + 1.55, T - 0.7], [E + 1.55, T - 0.35], [E + 1.2, T]];
      loft(b, S, face, (k, g) => (k === 0 ? (g % 2 ? (g % 6 === 1 ? grad('#d98f3c', '#ffe3a6', 'glow') : grad('#26414f', '#8fc3d2', 'glass')) : grad(shade(CREAM, 0.75), CREAM)) : k === 1 ? WHITE : k === 4 ? grad('#fff0c0', '#fff0c0', 'glow') : k === 5 ? WHITE : skin(g + (k === 3 ? 1 : 0))));
      // Aletas inclinadas na fachada.
      let g = 0; for (const s of S) for (let j = 0; j < s.pts.length - 1; j++, g++) { const p = s.pts[j], q = s.pts[j + 1]; b.limb(P(p, E + 1.4, 2.1), P(p, E + 2.02, T * 0.55), 0.09, 0.09, WHITE, 4); b.limb(P(p, E + 2.02, T * 0.55), P(q, E + 1.62, T - 0.7), 0.09, 0.09, WHITE, 4); }
      const args = [2.6, E + 1.5, T + 0.9, T - 0.1, { c1, c2: WHITE, main: WHITE, th: 0.4, glassIn: 2.4, closed: true }];
      roof(b, far, ...args); roof(nb, nr, ...args);
      for (const [q, list] of [[b, far], [nb, nr]]) loft(q, list, [[2.7, T + 0.72], [3.2, T + 0.72]], () => grad('#fff2c8', '#fff2c8', 'glow'));
      height = T + 4.6;
      for (const s of far) s.pts.forEach((p, i) => { if (i % 6 === 3) { const q = P(p, E + 0.9, T + 0.35); b.pole(...q, 2.6, 1.7, 1, i % 4 === 1 ? [c1, c2] : [c2, c1]); } });
      // Telão sobre a cobertura do fundo, inclinado para a câmera, e estrutura.
      b.at(0, T + 1.1, -BB - 2.9, 0, () => { b.push(0, 0, 0, 0, -0.42); b.box(0, 0, -0.25, 11.2, 4.1, 0.4, INK); b.box(0, 4.05, -0.2, 11.4, 0.22, 0.6, c2, { r: 0 }); b.pop(); for (const x of [-4.6, 4.6]) { b.limb([x, 0, -3.4], [x, 3.2, -1.6], 0.12, 0.1, STEEL, 5); b.limb([x, -0.3, -0.2], [x, 0.4, -0.2], 0.16, 0.16, STEEL, 5); } });
      screen = makeScreen(10.7, 3.65); screen.mesh.position.set(0, T + 1.1 + Math.cos(0.42) * 2.05 , -BB - 2.9 - Math.sin(0.42) * 2.05 + 0.02); screen.mesh.rotation.x = -0.42; screen.mesh.translateZ(0.0); group.add(screen.mesh);
    }
    // Pórtico de entrada voltado para a praça.
    const z = outer + (five ? 2.1 : 0.4), q = b;
    q.at(8, 0, z, 0, () => { q.box(0, 0, 0, 7.6, five ? 5 : 4, 2.6, WHITE); q.box(0, five ? 5 : 4, 0.3, 8.4, 0.4, 3.6, c1); q.at(0, 0, 1.3, 0, () => { q.win(0, 0.05, 6.4, five ? 3.1 : 2.4, { cols: 6, rows: 2, frame: INK, lit: 0.35 }); q.text(look.short || 'FC', 0, five ? 3.65 : 2.95, 0.17, c1, 0.14); }); for (const x of [-3.7, 3.7]) q.limb([x, 0, 1.8], [x, five ? 5 : 4, 1.8], 0.12, 0.12, STEEL, 6); });
    for (const x of [1.6, 14.4]) planter(b, x, z + 1.6, 2.6, 0.9);
    [['ipeY', 27.6, 22.2, 0.85], ['ipeP', -27.6, 22.2, 0.85], ['ipeP', 27.8, -21.6, 0.85], ['ipeY', -27.8, -21.6, 0.85]].forEach((k) => nat.push(k));
  }
  group.add(b.build(mats)); const nearG = nb.build(mats); near.add(nearG); group.add(near);
  // Gols separados: a rede balança no gol.
  const nets = [];
  if (lv > 0) for (const s of [-1, 1]) { const gb = new Builder(1); goal(gb, 0, 0, 0, 5, 2.05, 1.5, { r: 0.1 }); const G = gb.build(mats); G.position.set(s * FA, 0, 0); G.rotation.y = s > 0 ? 0 : Math.PI; group.add(G); nets.push(G); }
  if (nat.length) group.add(makeNature(nat, mats));
  const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
  const setScreen = (home, away, score) => {
    if (!screen) return; const g = screen.cv.getContext('2d'); g.fillStyle = '#0d1a24'; g.fillRect(0, 0, 256, 96);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (score) { g.fillStyle = hex(home.colors.primary); g.fillRect(0, 0, 82, 96); g.fillStyle = hex(away.colors.primary); g.fillRect(174, 0, 82, 96); g.fillStyle = hex(home.colors.secondary); g.fillRect(0, 84, 82, 12); g.fillStyle = hex(away.colors.secondary); g.fillRect(174, 84, 82, 12); g.fillStyle = '#fff'; g.font = '800 34px system-ui,sans-serif'; g.fillText(home.short, 41, 42); g.fillText(away.short, 215, 42); g.font = '800 48px system-ui,sans-serif'; g.fillText(`${score[0]}-${score[1]}`, 128, 50); } else { const k = g.createLinearGradient(0, 0, 256, 96); k.addColorStop(0, hex(look.colors.primary)); k.addColorStop(1, '#0d1a24'); g.fillStyle = k; g.fillRect(0, 0, 256, 96); g.fillStyle = hex(look.colors.secondary); g.fillRect(0, 86, 256, 10); g.fillStyle = '#fff'; g.font = '900 60px system-ui,sans-serif'; g.fillText(look.short || 'FC', 128, 46); }
    screen.tex.needsUpdate = true;
  };
  setScreen();
  return { group, near, spots, nets, height, outer, setScreen, dispose() { screen?.tex.dispose(); screen?.mat.dispose(); } };
}
