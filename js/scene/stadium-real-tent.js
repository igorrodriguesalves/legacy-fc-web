// Nível 6 da partida em metros: o estádio de 100 mil de stadium-tent.js na proporção de verdade. Paredão de lance único atrás de cada gol, três anéis nas laterais,
// pele de vidro furta-cor e o manto em tenda por cima. Manto, pele e fitas usam a mesma malha e o mesmo material da maquete (Shell e raiseTent).
import { rectPoly } from './geo.js';
import { oval } from './stadium-kit.js';
import { RECUO, GENTE } from './scale.js';
import * as TENDA from './stadium-tent.js';
import { A, B, H, P, loft, beam, grad, shade, INK, STEEL, WHITE, WORD, rounded, pick, isS, halves, lite, spot, span, terrace, boxes, glaze, lamps, display, hoardings, tunnelMouth, cabin, banner, nameplate } from './stadium-real-kit.js';

const TENT = 0, SKIN = 1, RIBBON = 2, LIGHT = 3, PALE = '#eef1f2', U = 0.42;   // U: o desenho do vidro e da fita é 2,4 vezes maior que na maquete
/** Faixa do manto ao longo das seções; v0 e v1 são a coordenada vertical do desenho (nas fitas, de 0 a 1). */
function wrap(S, secs, prof, kind) { let u = 0; for (const s of secs) for (let j = 0; j < s.pts.length - 1; j++) { const p = s.pts[j], q = s.pts[j + 1], o9 = prof[prof.length >> 1][0], a = P(p, o9, 0), c = P(q, o9, 0), L = Math.hypot(c[0] - a[0], c[2] - a[2]); for (let k = 0; k < prof.length - 1; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], K = kind(k), strip = K === RIBBON; S.quad([P(p, o0, y0), P(q, o0, y0), P(q, o1, y1), P(p, o1, y1)], K, WHITE, [u * U, strip ? 0.04 : y0 * U, (u + L) * U, strip ? 0.96 : y1 * U]); } u += L; } }

export function colossus(K) {
  K.arena = true; K.floor = '#cfd0cc'; const { b, nb, c1, c2, short, nat } = K, r = RECUO[6], y0 = r.alto, AX = A + r.end, D = B + r.side, L = rounded(AX, D, 16, 6, 14), [far, near] = halves(L), sh = { b: new TENDA.Shell(), nb: new TENDA.Shell() }, st = ['#b0b5b6', '#f6f7f4'];
  const visit = (s, u) => s === 'NE' || (s === 'E' && u < 0.3), gang = (s, u) => s === 'W' && Math.abs(u - 0.5) < 0.3, stripes = (s, u, row, k) => (s.name === 'N' ? { kind: WORD } : k % 4 === 3 ? { c1: c2, c2: c1 } : null);
  // Paredões: um lance só do gramado ao saguão de cima, dobrando nas quinas. Nas quinas do lado da câmera, só as fileiras de baixo ficam na partida.
  const W0 = { step: 0.8, rise: 0.56, y0, ring: true, front: c1, stair: st, away: visit, org: gang, paint: (s, u, row, k) => (row > 0 && (k + (s.name === 'W' ? 0 : 1)) % 3 === 1 ? { c1: c2, c2: c1 } : null) }, wall = terrace(K, pick(L, 'E', 'W', 'NE', 'NW'), { ...W0, rows: 50, back: 2, backCol: WHITE, mouths: { every: 2, r0: 14, r1: 18, only: ['E', 'W'] } }), foot = terrace(K, pick(L, 'SE', 'SW'), { ...W0, rows: 18 });
  terrace(K, pick(L, 'SE', 'SW'), { ...W0, rows: 32, off0: foot.off, y0: foot.y + 0.56, yb: foot.y, parapet: null, near: true, crowd: false });
  // Laterais em três anéis, com camarotes acesos e fita de LED entre eles.
  const N = pick(L, 'N'), S = pick(L, 'S'), caps = { col: '#e4e7e6' }, t = terrace(K, [...N, ...S], { rows: 26, y0, front: c1, stair: st, caps, mouths: { every: 2, r0: 9, r1: 14 }, paint: stripes }), up = (s, T, rows, step, rise, tier, hide) => terrace(K, s, { ...boxes(K, s, T, { h: 4, over: tier === 1 ? 4 : 4.6, near: hide }), rows, step, rise, tier, near: hide, crowd: !hide, roof: true, front: WHITE, stair: st, caps, c1: shade(c1, tier === 1 ? 0.95 : 1.02), mouths: { every: 2, r0: 0, r1: 5, phase: tier } });
  const h2 = up(N, t, 16, 0.78, 0.52, 1, false), h3 = up(N, h2, 26, 0.76, 0.6, 2, false); up(S, up(S, t, 16, 0.78, 0.52, 1, true), 26, 0.76, 0.6, 2, true);
  // Saguão envidraçado em cima dos paredões, com a fita e o telão deitado.
  const top = h3.y + 2.6, E = Math.max(wall.off, h3.off) + 1.6; loft(b, pick(L, 'E', 'W', 'NE', 'NW'), [[wall.off + 1.6, wall.y + 1.6], [wall.off + 1.6, wall.y + 5.4], [wall.off + 0.6, wall.y + 5.6], [wall.off + 0.6, wall.y + 6.8]], (k, g) => (k === 0 ? (g % 3 === 1 ? grad('#d9953f', '#ffe3a6', 'glow') : grad('#1f3947', '#8cc4d6', 'glass')) : WHITE)); wrap(sh.b, lite(pick(L, 'E', 'W')).concat(pick(L, 'NE', 'NW')), [[wall.off + 0.54, wall.y + 5.65], [wall.off + 0.54, wall.y + 6.75]], () => RIBBON);
  for (const [q, Q, s] of [[b, sh.b, far], [nb, sh.nb, near]]) { loft(q, s, [[E + 0.3, 0], [E + 0.3, 6.6], [E + 2.4, 7.4], [E + 2.4, 8.2]], (k, g) => (k ? WHITE : glaze(k, g))); wrap(Q, s, [[E + 2.2, 8.2], [E + 2.4, 10.8], [E + 3, 11.6], [E + 3.4, 22], [E + 2.4, 34], [E + 0.8, top]], (k) => (k ? SKIN : RIBBON)); wrap(Q, s, [[E + 0.8, top], [E + 0.2, top + 0.4]], () => LIGHT); }
  // Manto: grade entre a boca oval e a borda de fora, com um pico no meio de cada vão.
  const SUB = 6, seg = [4 * SUB, 3 * SUB, 2 * SUB], I = oval(AX + 5.5, D + 5, 5.6, 46, 26, seg), O = oval(AX + E + 5, D + E + 3.4, 4.6, 56, 36, seg), VS = [0, 0.13, 0.28, 0.44, 0.6, 0.78, 1], yI = top + 7, yO = top + 1, peaks = [], rows = [], R = 17.5;
  for (let i = 0; i < I.length; i++) for (let j = 0; j < I[i].pts.length; j++) if (j % SUB === SUB / 2) { const p = I[i].pts[j], q = O[i].pts[j]; peaks.push({ x: p.x + (q.x - p.x) * 0.44, z: p.z + (q.z - p.z) * 0.44, s: I[i], a: I[i].name.length > 1 ? 14 : 19 }); }
  const Hy = (x, z, v, f) => { let y = yI + (yO - yI) * v - Math.sin(v * Math.PI); y += Math.sin(f * Math.PI) * 3.4 * (Math.abs(v - 0.5) * 2) ** 2; let k = 0; for (const m of peaks) { const d = 1 - Math.hypot(x - m.x, z - m.z) / R; if (d > 0) k = Math.max(k, m.a * d ** 2.1); } return y + k; };
  for (let i = 0; i < I.length; i++) for (let j = 0; j < I[i].pts.length; j++) { if (i && !j) continue; const p = I[i].pts[j], q = O[i].pts[j], f = (j % SUB) / SUB; rows.push({ sec: I[i], j, P: VS.map((v) => { const x = p.x + (q.x - p.x) * v, z = p.z + (q.z - p.z) * v; return [x, Hy(x, z, v, f), z]; }) }); }
  const n = rows.length - 1, at = (i) => rows[((i % n) + n) % n].P, norm = (i, k) => { const G = at(i), a = at(i - 1)[k], c = at(i + 1)[k], d = G[Math.max(0, k - 1)], e = G[Math.min(VS.length - 1, k + 1)], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [e[0] - d[0], e[1] - d[1], e[2] - d[2]], m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = (Math.hypot(...m) || 1) * (m[1] < 0 ? -1 : 1); return m.map((q) => q / l); };
  for (let i = 0; i < n; i++) { const s = (rows[i + 1].j ? rows[i + 1] : rows[i]).sec, Q = isS(s) ? sh.nb : sh.b, G = at(i), M = at(i + 1); for (let k = 0; k < VS.length - 1; k++) Q.quad([G[k], M[k], M[k + 1], G[k + 1]], TENT, k === 3 || k === 2 ? '#fffaf0' : PALE, [i / 3, VS[k] * 7, (i + 1) / 3, VS[k + 1] * 7], [norm(i, k), norm(i + 1, k), norm(i + 1, k + 1), norm(i, k + 1)]); for (const [k, d] of [[0, -1.3], [VS.length - 1, -1.5]]) Q.quad([[G[k][0], G[k][1] + d, G[k][2]], [M[k][0], M[k][1] + d, M[k][2]], M[k], G[k]], LIGHT, WHITE); }
  // Tirantes ancorados no mesmo perfil da lona, sem uma malha por vão.
  for (let i = 0; i < n; i += SUB) {
    const q = isS(rows[i + 1].sec) ? nb : b;
    (q.stays ||= []).push([at(i), at(i + SUB / 2), at(i + SUB)]);
  }
  // Colunas inclinadas em V, da praça até a borda, e o mastro de cada pico.
  for (let i = 0; i < n; i += SUB) { const s = rows[i + 1].sec, q = isS(s) ? nb : b, c = at(i + SUB / 2).at(-1), base = [c[0] * 0.985, 0.1, c[2] * 0.985]; for (const e of [i, i + SUB]) { const g = at(e).at(-1); beam(q, base, [g[0], g[1] - 1.2, g[2]], 1.1, 1.4, WHITE); } q.box(base[0], 0, base[2], 3.4, 0.9, 3.4, '#c9c2b4', { r: 0 }); }
  peaks.forEach((m, i) => { const q = isS(m.s) ? nb : b, y = Hy(m.x, m.z, 0.44, 0.5); q.limb([m.x, y - 1.6, m.z], [m.x, y + 5, m.z], 0.4, 0.15, STEEL, 5); q.box(m.x, y + 5, m.z, 0.8, 0.8, 0.8, '#fff3c8', { r: 0, mat: 'glow', ao: 0 }); if (i % 2 === 0) q.flag(m.x, y + 2.2, m.z, 4, 2.5, i % 4 ? [c2, c1] : [c1, c2], 0.35); });
  // Telões: um deitado em cima de cada paredão e o placar na boca do manto. Refletores na borda de dentro.
  for (const s of [-1, 1]) display(K, s * (AX + wall.off + 0.2), wall.y + 7.4, 0, -s * H, 38, 10, { tilt: 0.08 }); display(K, 0, yI + 1.6, -(D + 4.4), 0, 27, 9.6, { tilt: 0.1 });
  for (const s of I.filter((x) => !isS(x))) { const k = Math.max(1, Math.round(span(s) / 14)); for (let i = 0; i < k; i++) { const q = spot(s, (i + 0.5) / k, 1.4); b.push(q.x, yI - 2.4, q.z, q.ry); lamps(b, 0, 7, 2, 0.5, 0.95); b.pop(); } }
  hoardings(K, 6); for (const s of [-1, 1]) K.bench(s * 11, -(B + 4.6), GENTE.banco.d); tunnelMouth(K, 0, -(B + 7), 0, 4.6); cabin(K, 0, h2.y0 - 3.7, -(D + t.off - 0.2), 0, 9);
  nb.at(-14, 30, D + E + 4, 0, () => TENDA.crest(nb, short, 0, 0, 6, c1, c2)); b.at(0, yI + 15, -(D + 5), 0, () => TENDA.crest(b, short, 0, 0, 2.6, c1, c2)); nameplate(K, -36, yI + 1.4, -(D + 4.2), 30, 3.4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.flat(rectPoly(x * 92, z * 74, 20, 14, 5), 0.07, '#6f9c45'); b.flat(rectPoly(x * 93, z * 74, 9, 5, 2), 0.085, '#7fc3d6'); nat.push(['palm', x * 99, z * 78, 2.8], ['palm', x * 92, z * 82, 2.4], ['bush', x * 86, z * 76, 1.8]); }
  for (const x of [-70, -62, -54]) banner(b, x, 0, -(D + E + 9), 18, x === -62 ? [c2, c1] : [c1, c2], 0.3, 5, 3.2); K.glowing = sh; void INK; return yI + 16;
}
