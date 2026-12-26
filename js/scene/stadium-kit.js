// Peças de estádio: traçados em volta do gramado, arquibancada em degraus, cobertura, muros, alambrado, túnel e placar.
import * as THREE from './three.js';
import { C, shade, textBits } from './geo.js';
import { INK, CREAM, CONC, STEEL, WHITE, inkOn } from './props.js';

export const SEAT = 0.66;
/** Ponto do traçado p afastado `off` para fora, na altura y. A normal pode ser maior que 1 (quinas esquadrejadas). */
export const P = (p, off, y) => [p.x + p.nx * off, y, p.z + p.nz * off];
export const grad = (lo, hi, mat) => Object.assign([...C(lo)], { lo: C(lo), hi: C(hi), mat });
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerpP = (A, B, t) => ({ x: lerp(A.x, B.x, t), z: lerp(A.z, B.z, t), nx: lerp(A.nx, B.nx, t), nz: lerp(A.nz, B.nz, t) });

// ---- Traçados. Seção: { name, straight, pts: [{ x, z, nx, nz }] }, sempre da esquerda para a direita de quem olha do campo (N vai de -x a +x).
/** Lado reto N, S, E ou W entre `a` e `c` (em x ou z), a `base` do centro, com n trechos. */
export function side(name, a, c, base, n = 1) {
  const T = { N: [a, -base, c, -base, 0, -1], S: [c, base, a, base, 0, 1], E: [base, a, base, c, 1, 0], W: [-base, c, -base, a, -1, 0] }[name];
  return { name, straight: true, face: [T[4], T[5]], pts: Array.from({ length: n + 1 }, (_, i) => ({ x: lerp(T[0], T[2], i / n), z: lerp(T[1], T[3], i / n), nx: T[4], nz: T[5] })) };
}
/** Retângulo de quinas chanfradas: k diz quanto a quina avança (1 = canto vivo). Em `n`, os trechos de cada lado reto; os lados se abrem para encontrar a quina. */
export function boxRing(a, c, k = 0.5, n = 1) {
  const open = (s) => { s.pts.forEach((p, i) => { const o = lerp(-k, k, i / n); if (p.nz) p.nx = -p.nz * o; else p.nz = p.nx * o; }); return s; }, corner = (name, sx, sz, first) => { const u = { x: sx * a, z: sz * c, nx: sx, nz: sz * k }, v = { x: sx * a, z: sz * c, nx: sx * k, nz: sz }; return { name, pts: first ? [v, u] : [u, v] }; };
  return [open(side('N', -a, a, c, n)), corner('NE', 1, -1, true), open(side('E', -c, c, a, n)), corner('SE', 1, 1, false), open(side('S', -a, a, c, n)), corner('SW', -1, 1, true), open(side('W', -c, c, a, n)), corner('NW', -1, -1, false)];
}
/** Oval (superelipse de expoente e), com N e S cobrindo |x| < X e E e W cobrindo |z| < Z. */
export function oval(a, c, e, X, Z, n = [10, 6, 6]) {
  const at = (t) => { const ct = Math.cos(t), st = Math.sin(t), x = a * Math.sign(ct) * Math.abs(ct) ** (2 / e), z = c * Math.sign(st) * Math.abs(st) ** (2 / e), gx = Math.sign(x) * Math.abs(x / a) ** (e - 1) / a, gz = Math.sign(z) * Math.abs(z / c) ** (e - 1) / c, l = Math.hypot(gx, gz) || 1; return { x, z, nx: gx / l, nz: gz / l }; };
  const M = 1440, L = [0], Q = [at(0)]; for (let i = 1; i <= M; i++) { Q.push(at(i / M * Math.PI * 2)); L.push(L[i - 1] + Math.hypot(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z)); } const len = L[M];
  const pick = (s) => { s = ((s % len) + len) % len; let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } const p = lerpP(Q[lo], Q[hi], (s - L[lo]) / (L[hi] - L[lo] || 1)), l = Math.hypot(p.nx, p.nz); p.nx /= l; p.nz /= l; return p; };
  let iz = 0; while (Q[iz].z < Z) iz++; let ix = iz; while (Q[ix].x > X) ix++; const sz = L[iz], sx = L[ix], q = len / 4, H = len / 2; // medidas do leste (0) para o sul (q)
  const sec = (name, s0, s1, k) => ({ name, pts: Array.from({ length: k + 1 }, (_, i) => pick(lerp(s0, s1, i / k))) });
  return [sec('N', H + sx, len - sx, n[0]), sec('NE', len - sx, len - sz, n[2]), sec('E', -sz, sz, n[1]), sec('SE', sz, sx, n[2]), sec('S', sx, H - sx, n[0]), sec('SW', H - sx, H - sz, n[2]), sec('W', H - sz, H + sz, n[1]), sec('NW', H + sz, H + sx, n[2])];
}
/** Cantos redondos de raio r entre dois lados retos. */
export function round(name, cx, cz, r, t0, n = 5) { return { name, pts: Array.from({ length: n + 1 }, (_, i) => { const t = t0 + i / n * Math.PI / 2, nx = Math.cos(t), nz = Math.sin(t); return { x: cx + nx * r, z: cz + nz * r, nx, nz }; }) }; }
export const only = (secs, ...names) => secs.filter((s) => names.includes(s.name));
export const isNear = (s) => s.name[0] === 'S';
/** Ponto a uma fração t da seção, com a rotação de quem olha para o campo. */
export function along(s, t, off = 0) { const k = Math.min(s.pts.length - 2, Math.max(0, Math.floor(t * (s.pts.length - 1)))), p = lerpP(s.pts[k], s.pts[k + 1], t * (s.pts.length - 1) - k), [fx, fz] = s.face || [p.nx, p.nz]; return { x: p.x + p.nx * off, z: p.z + p.nz * off, ry: Math.atan2(-fx, -fz) || 0 }; }

// ---- Superfícies
export function loft(b, secs, prof, col, mat = 'matte') {
  let g = 0;
  for (const s of secs) for (let j = 0; j < s.pts.length - 1; j++, g++) for (let k = 0; k < prof.length - 1; k++) {
    const c = typeof col === 'function' ? col(k, g, s, j) : col; if (!c) continue; const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], p = s.pts[j], q = s.pts[j + 1];
    b.quad(P(p, o0, y0), P(q, o0, y0), P(q, o1, y1), P(p, o1, y1), c.lo || c, c.mat || mat, c.hi);
  }
}
/** Fecha as pontas de um lance com o polígono do perfil, até a altura yb. */
export function endCap(b, s, prof, col, yb = 0) { for (const p of [s.pts[0], s.pts.at(-1)]) for (let k = 0; k < prof.length - 1; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1]; if (Math.abs(o1 - o0) > 0.01) b.quad(P(p, o0, yb), P(p, o1, yb), P(p, o1, y1), P(p, o0, y0), col); } }
/** Viga ou pilar de seção retangular entre dois pontos: mais barato e mais "concreto" que um tubo. */
export function beam(b, a, c, w, h, col) {
  const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...d) || 1; d.forEach((v, i) => { d[i] = v / l; }); const hz = Math.hypot(d[0], d[2]); const r = hz > 0.05 ? [-d[2] / hz, 0, d[0] / hz] : [1, 0, 0], u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
  const pt = (o, i, j) => [o[0] + r[0] * i * w / 2 + u[0] * j * h / 2, o[1] + r[1] * i * w / 2 + u[1] * j * h / 2, o[2] + r[2] * i * w / 2 + u[2] * j * h / 2], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const m = K[i], n = K[(i + 1) % 4]; b.quad(pt(a, ...m), pt(a, ...n), pt(c, ...n), pt(c, ...m), col); }
}
/** Corrimão ao longo das seções. */
export function rail(b, secs, off, y, h, col = STEEL, every = 1) { for (const s of secs) s.pts.forEach((p, j) => { if (j) beam(b, P(s.pts[j - 1], off, y + h), P(p, off, y + h), 0.07, 0.07, col); if (j % every === 0) beam(b, P(p, off, y), P(p, off, y + h), 0.06, 0.06, col); }); }

/**
 * Arquibancada em degraus. o: rows, rd (fundo), rh (altura), off0, y0 (mureta), yb (base), floor, front, line (cor pintada na quina do degrau),
 * seat(seção, fileira, lugar, n, x) → cor ou null, away(seção, f, x, z), aisle (vão entre corredores), mouths { seção: [frações] } (bocas de acesso), dens, noSpots.
 */
export function stand(b, secs, o, spots) {
  const { rows, rd = 0.7, rh = 0.44, off0 = 0, y0 = 0.9, yb = 0, floor = CONC, front = CONC, line = null, seat = null, away = null, closed = false, aisle = 8.5, mouths = {}, dens = 1, noSpots = false, cap = shade(floor, 0.9) } = o;
  const prof = [[off0, yb], [off0, y0]], tr = []; let off = off0, y = y0; for (let i = 0; i < rows; i++) { y += rh; prof.push([off, y], [off + rd, y]); tr.push([off, y]); off += rd; }
  const light = shade(floor, 1.06), dark = shade(floor, 0.76), lineC = line && C(line);
  loft(b, secs, prof, (k) => (k === 0 ? front : k % 2 ? (lineC ? grad(dark, lineC) : dark) : light)); if (!closed) secs.forEach((s) => endCap(b, s, prof, cap, yb));
  const memo = b.log && { secs, t: null, cuts: {}, mouths, seats: [], closed, yb, front, line, rows, solid: !seat }; if (memo) b.note('stands', memo);
  for (const s of secs) {
    const open = mouths[s.name] || [], pts = s.pts; let total = 0; for (let j = 1; j < pts.length; j++) total += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].z - pts[j - 1].z);
    const nA = s.name.length > 1 ? 1 : Math.max(0, Math.round(total / aisle) - 1), word = s.name === 'N' && seat?.gaps, big = word && total / SEAT > seat.gaps.at(-1) * 2 / SEAT * 2 + 2 ? 2 : 1, mx = (pts[0].x + pts.at(-1).x) / 2, cuts = word ? seat.gaps.map((x) => (x * big - (seat.wx || 0) - mx) / total + 0.5).filter((u) => u > 0.03 && u < 0.97) : Array.from({ length: nA }, (_, i) => (i + 1) / (nA + 1)); // corredores com degrau de escada, entre as letras no lado da sigla
    if (memo) memo.cuts[s.name] = cuts; for (const u of cuts) { const k = Math.min(pts.length - 2, Math.floor(u * (pts.length - 1))), q = lerpP(pts[k], pts[k + 1], u * (pts.length - 1) - k), l = Math.hypot(q.nx, q.nz), tx = -q.nz / l * 0.3, tz = q.nx / l * 0.3, sh = (v, m) => [v[0] + tx * m, v[1], v[2] + tz * m]; tr.forEach(([o0, yy]) => { const lo = P(q, o0 - rd * 0.45, yy - rh * 0.5), hi = P(q, o0 + 0.02, yy - rh * 0.5), base = P(q, o0 - rd * 0.45, yy - rh); b.quad(sh(base, -1), sh(base, 1), sh(lo, 1), sh(lo, -1), '#a8a294'); b.quad(sh(lo, -1), sh(lo, 1), sh(hi, 1), sh(hi, -1), '#efe9dc'); }); }
    for (const u of open) mouth(b, s, u, tr, Math.min(1, rows - 4), rh, floor);
    tr.forEach(([o0, yy], i) => {
      const at = o0 + rd * 0.55, L = [0]; for (let j = 1; j < pts.length; j++) { const p = P(pts[j - 1], at, 0), q = P(pts[j], at, 0); L.push(L[j - 1] + Math.hypot(q[0] - p[0], q[2] - p[2])); }
      const len = L.at(-1), n = Math.floor((len - (s.straight ? 0.4 : 0.15)) / SEAT), pad = (len - n * SEAT) / 2; let j = 1;
      for (let q = 0; q < n; q++) {
        const d = pad + (q + 0.5) * SEAT, f = d / len; if (cuts.some((u) => Math.abs(f - u) * len < 0.5) || (i > 0 && i < 4 && open.some((u) => Math.abs(f - u) * len < 1.1))) continue; while (j < L.length - 1 && L[j] < d) j++;
        const a = lerpP(pts[j - 1], pts[j], (d - L[j - 1]) / (L[j] - L[j - 1])), [fx, fz] = s.face || [a.nx, a.nz], l = Math.hypot(fx, fz), nx = fx / l, nz = fz / l, x = a.x + a.nx * at, z = a.z + a.nz * at, ry = Math.atan2(-nx, -nz);
        if (!noSpots && (dens === 1 || b.rand() < dens)) spots.push({ x: x - nx * 0.05, y: yy, z: z - nz * 0.05, ry: Math.abs(ry) < 1e-6 ? 0 : ry, away: away ? !!away(s.name, f, x, z) : false });
        const c = seat ? seat(s.name, i, q, n, mx + (f - 0.5) * total) : null; if (!c) continue; if (memo) memo.seats.push([x, yy, z, nx, nz, c, i]);
        const w = 0.27, pt = (u, o1, h) => [x - nz * u + nx * o1, yy + h, z + nx * u + nz * o1];
        b.quad(pt(-w, -0.24, 0.17), pt(w, -0.24, 0.17), pt(w, 0.14, 0.24), pt(-w, 0.14, 0.24), c, 'deco'); b.quad(pt(-w, 0.12, 0.2), pt(w, 0.12, 0.2), pt(w, 0.25, 0.62), pt(-w, 0.25, 0.62), shade(c, 0.86), 'deco', shade(c, 1.1));
      }
    });
  }
  const t = { off, y, prof, tr, rd, rh, y0, off0 }; if (memo) b.log.stands.at(-1).t = t; return t;
}
/** Boca de acesso: vão escuro com moldura, no meio do lance. */
function mouth(b, s, u, tr, i, rh, floor) { const q = along(s, u, tr[i][0] + 0.05), y = tr[i][1]; b.at(q.x, y, q.z, q.ry, () => { b.quad([-0.62, 0, 0], [0.62, 0, 0], [0.62, 1.5, 0], [-0.62, 1.5, 0], '#141b20', 'matte', '#37434a'); for (const k of [-0.75, 0.75]) b.box(k, 0, -0.75, 0.24, 1.72, 1.7, shade(floor, 1.02), { r: 0 }); b.box(0, 1.5, -0.75, 1.74, 0.24, 1.72, shade(floor, 1.1), { r: 0 }); }); }

/** Cores das cadeiras: a sigla no lado N, listras e blocos no resto. `from` é a fileira de baixo das letras; `wide` encolhe a letra nos lances curtos. */
export function seatWord(short, c1, c2, from, sides = null) {
  const bits = textBits((short || 'FC').slice(0, 3)), ink = Math.abs(lumOf(c1) - lumOf(c2)) < 0.06 ? C(inkOn(c1)) : c2;
  const fn = (s, i, q, n, x) => {
    if (s === 'N' && from !== null) { const W = bits[0].length, k = n >= W * 2 + 2 ? 2 : 1, px = Math.floor((x / SEAT + W * k / 2) / k), r = from + 4 - i; return r >= 0 && r < 5 && bits[r][px] ? ink : shade(c1, 0.97 + (q % 2) * 0.05); }
    if (sides) return sides(s, i, q, n); if (s.length === 2) return i % 4 === 3 ? c2 : c1; return Math.floor(q / 7) % 4 === 3 ? c2 : shade(c1, 0.96 + (q % 2) * 0.06);
  };
  const W = bits[0].length, gap = []; for (let i = 1; i < W - 1; i++) if (from !== null && bits.every((r) => !r[i])) gap.push(((i + 0.5) - W / 2) * SEAT); fn.gaps = from === null ? null : [-(W / 2) * SEAT - 0.35, ...gap, (W / 2) * SEAT + 0.35]; return fn; // corredores entre as letras
}
const lumOf = (c) => { c = C(c); return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; };

// ---- Estrutura
/** Pórticos de concreto pré-moldado por baixo do lance: pilar de trás, viga inclinada e pilar do meio. */
export function frames(b, secs, t, step, o = {}) {
  const { col = CONC, extra = 0.7, wall = 0.9 } = o; loft(b, secs, [[t.off0 + 0.4, t.y0 - 0.25], [t.off, t.y - 0.5]], () => shade('#8d8577', 0.9)); loft(b, secs, [[t.off, t.y - 0.55], [t.off, t.y + wall], [t.off - 0.14, t.y + wall]], (k) => (k ? shade(col, 1.12) : o.band ? grad(shade(o.band, 0.86), o.band) : grad(shade(col, 0.86), col)));
  for (const s of secs) s.pts.forEach((p, j) => { if (j % step) return; beam(b, P(p, t.off + 0.12, 0), P(p, t.off + 0.12, t.y + extra), 0.34, 0.42, shade(col, 0.95)); beam(b, P(p, t.off0 + 0.7, t.y0 - 0.1), P(p, t.off, t.y - 0.62), 0.3, 0.46, shade(col, 0.88)); if (t.off - t.off0 > 3.4) beam(b, P(p, (t.off + t.off0) / 2 + 0.3, 0), P(p, (t.off + t.off0) / 2 + 0.3, (t.y + t.y0) / 2 - 0.5), 0.3, 0.34, shade(col, 0.88)); });
}
/** Parede de fundo rebocada, com faixa e parapeito. */
export function backWall(b, secs, off, h, c1, o = {}) {
  const { base = CREAM, holes = true } = o;
  loft(b, secs, [[off, 0], [off, h * 0.42], [off, h - 0.8], [off + 0.1, h - 0.8], [off + 0.1, h], [off - 0.16, h]], (k, g) => (k === 0 ? grad(shade(base, 0.68), shade(base, 0.86)) : k === 1 ? (holes && g % 2 ? grad('#26333b', '#4d6570') : grad(shade(base, 0.88), base)) : k === 3 ? c1 : k === 4 ? shade(c1, 1.12) : shade(c1, 0.8)));
}
/** Cobertura em gomos: testeira, forro e nervuras. `rise(p)` soma altura por ponto. */
export function roof(b, secs, oIn, oOut, yIn, yOut, o) {
  const { c1, c2 = c1, main = WHITE, th = 0.3, step = 1, glassIn = 0, closed = false, under = '#7d8890', ribs = true, arch = 0.1 } = o, W = oOut - oIn, cut = oIn + glassIn, yc = lerp(yIn, yOut, glassIn / W); b.log && b.note('roofs', { secs, oIn, oOut, yIn, yOut, step, glassIn, c1 });
  if (glassIn) loft(b, secs, [[oIn, yIn + th], [cut, yc + th]], (k, g) => grad(shade('#7fb9ca', 0.95 + g % 2 * 0.1), '#dcf2f6', 'glass'));
  loft(b, secs, [[cut, yc + th], [(cut + oOut) / 2, (yc + yOut) / 2 + th + arch], [oOut, yOut + th]], (k, g) => shade(main, g % 2 ? 1.02 : 0.9)); loft(b, secs, [[cut, yc], [oOut, yOut]], () => grad(under, shade(under, 0.6), 'glow')); // forro sem luz própria da cena: a do chão deixaria tudo marrom
  loft(b, secs, [[oIn, yIn - 0.12], [oIn, yIn + th + 0.06], [oIn + 0.26, yIn + th + 0.06]], () => c1); loft(b, secs, [[oOut, yOut - 0.1], [oOut, yOut + th + 0.06], [oOut - 0.26, yOut + th + 0.06]], () => c2);
  if (ribs) secs.forEach((s) => s.pts.forEach((p, j) => { if (j % step === 0) beam(b, P(p, oIn, yIn + th + 0.05), P(p, oOut, yOut + th + 0.05), 0.12, 0.12, glassIn ? '#eef2f2' : shade(main, 0.8)); }));
  if (!closed) secs.forEach((s) => { for (const p of [s.pts[0], s.pts.at(-1)]) b.quad(P(p, oIn, yIn - 0.05), P(p, oOut, yOut - 0.05), P(p, oOut, yOut + th + 0.05), P(p, oIn, yIn + th + 0.05), c1); });
}
/** Treliças em balanço por baixo da cobertura, com o pilar atrás. */
export function brackets(b, secs, step, oBack, oTip, y, yBack, yTip, col = STEEL) { for (const s of secs) s.pts.forEach((p, j) => { if (j % step) return; beam(b, P(p, oBack, y), P(p, oBack, yBack), 0.2, 0.2, col); beam(b, P(p, oBack, y + (yBack - y) * 0.35), P(p, oTip, yTip), 0.13, 0.13, col); beam(b, P(p, oBack, yBack - 0.15), P(p, oTip - 1, yTip + 0.1), 0.12, 0.12, col); }); }

// ---- Beira do campo
/** Alambrado: mourões quadrados (de cima ninguém vê o redondo; o de perto é de stadium-near-kit.js), arame por cima e a tela. pts: [[x, z], ...]. */
export function fence(b, pts, h = 1.6, { post = STEEL, net = true, gap = 2.6, col = '#e8eef0' } = {}) {
  for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / gap)); for (let k = i ? 1 : 0; k <= n; k++) { const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n); beam(b, [x, 0, z], [x, h, z], 0.11, 0.11, post); } beam(b, [x0, h, z0], [x1, h, z1], 0.08, 0.08, post); if (net) b.net([x0, 0.05, z0], [x1, 0.05, z1], [x1, h, z1], [x0, h, z0], col, 0.42); }
}
const DUG = [3.42, 6.98];                          // vão ocupado por cada banco de reservas, em |x|
/** Placas em volta do gramado: fixas até o nível 3, painel de LED contínuo nos grandes. No lado N, os trechos param nos bancos, que tapariam a marca. */
export function boards(b, ads, sides, o = {}) {
  const { zN = 11.72, zS = 11.95, x = 17.75, half = 15, ends = [3.4, 9], first = 0, dug = true } = o, led = ads.led, h = led ? 0.86 : 0.7; let i = first;
  const run = (x0, z0, x1, z1, step = 4.4) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), nx = Math.sin(ry), nz = Math.cos(ry), at = (t, off) => [lerp(x0, x1, t) + nx * off, lerp(z0, z1, t) + nz * off];
    b.log && b.note('boards', { x0, z0, x1, z1, L, ry, h, led, n: Math.max(1, Math.round(L / step)) });
    if (led) { const [cx, cz] = at(0.5, -0.09); b.at(cx, 0, cz, ry, () => { b.box(0, 0.04, 0, L, h + 0.08, 0.16, '#171c21', { r: 0, ao: 0 }); }); /* pés, cabos e traseira: stadium-near-kit.js */ const [ax, az] = at(0.004, 0.006), [ex, ez] = at(0.996, 0.006); ads.strip(ax, az, ex, ez, 0.08, h, Math.max(1, Math.round(L / 9))); return; }
    const n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) { const w = L / n - 0.12, [cx, cz] = at((k + 0.5) / n, 0); b.at(cx, 0, cz, ry, () => { b.box(0, 0.05, -0.06, w, h, 0.12, '#e9e6dd', { r: 0, ao: 0 }); }); ads.board(i++, cx + nx * 0.012, 0.08, cz + nz * 0.012, ry, w - 0.05, h - 0.06); }
  };
  if (sides.includes('N')) { if (dug) { const [p, q] = DUG; run(-half, -zN, -q, -zN); run(-p, -zN, p, -zN); run(q, -zN, half, -zN); } else run(-half, -zN, half, -zN); }
  if (sides.includes('E')) { run(x, -ends[1], x, -ends[0], 6); if (led) run(x + 0.47, -ends[0] + 0.1, x + 0.47, ends[0] - 0.1, 9); run(x, ends[0], x, ends[1], 6); } if (sides.includes('S')) run(half, zS, -half, zS, 5.2); if (sides.includes('W')) { run(-x, ends[1], -x, ends[0], 6); if (led) run(-x - 0.47, ends[0] - 0.1, -x - 0.47, -ends[0] + 0.1, 9); run(-x, -ends[0], -x, -ends[1], 6); }
}
/** Mureta de alvenaria na beira do campo, pintada à mão. L: trechos [x0, x1, [vagas]]; `old`: topo comido e tijolo à mostra. */
export function lowWall(b, ads, L, c1, { z = -11.74, h = 0.8, old = false } = {}) {
  b.log && b.note('walls', { L, z, h, old });
  for (const [x0, x1, ids] of L) {
    const n = ids.length, W = (x1 - x0) / n; b.box((x0 + x1) / 2, 0, z, x1 - x0, h, 0.17, '#e6dec9', { r: 0 }); ids.forEach((i, k) => ads.wall(i, x0 + W * (k + 0.5), 0.05, z + 0.092, 0, W - 0.12, h - 0.09, true));
    if (!old) { b.box((x0 + x1) / 2, h, z, x1 - x0 + 0.08, 0.07, 0.25, c1, { r: 0 }); continue; }
    for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.42) { const q = b.rand(); if (q < 0.5) b.box(x, h, z, 0.38, 0.1 + (q < 0.16 ? 0.11 : 0), 0.16, q < 0.3 ? '#b06a48' : '#d8cdb3', { r: 0 }); } for (const x of [x0 - 0.12, x1 + 0.12]) { b.box(x, 0, z, 0.26, h * 0.45, 0.17, '#a9603f', { r: 0 }); b.box(x + (x < x0 ? -0.2 : 0.2), 0, z + 0.05, 0.3, 0.14, 0.2, '#b5704e', { r: 0 }); }
  }
}
/** Banco de reservas coberto: concha de acrílico. */
export function dugouts(b, c1, z = -11.45) {
  if (b.defer) { b.note('dug', { z }); return b.defer(() => shells(b, c1, z)); } shells(b, c1, z);
}
function shells(b, c1, z) {
  for (const x of [-5.2, 5.2]) b.at(x, 0.05, z, 0, () => { const p = []; for (let i = 0; i <= 4; i++) { const t = i / 4 * 1.45; p.push([-0.45 + Math.sin(t) * 0.1 + (1 - Math.cos(t)) * 0.75, Math.sin(t) * 1.25]); } for (let i = 0; i < 4; i++) b.quad([-1.7, p[i][1], p[i][0]], [1.7, p[i][1], p[i][0]], [1.7, p[i + 1][1], p[i + 1][0]], [-1.7, p[i + 1][1], p[i + 1][0]], i > 1 ? c1 : '#9fd0de', i > 1 ? 'matte' : 'glass'); for (const s of [-1.7, 1.7]) for (let i = 0; i < 4; i++) b.tri([s, 0, 0.1], [s, p[i][1], p[i][0]], [s, p[i + 1][1], p[i + 1][0]], shade(c1, 0.8)); for (let i = 0; i < 5; i++) b.box(-1.3 + i * 0.65, 0, -0.1, 0.48, 0.5, 0.4, c1, { r: 0 }); });
}
/** Fosso: vala escura com as bordas de concreto. */
export function moat(b, x0, z0, x1, z1, w = 0.6) { b.log && b.note('moats', { x0, z0, x1, z1, w }); const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, q = (o) => [[x0 + nx * o, z0 + nz * o], [x1 + nx * o, z1 + nz * o]]; const band = (a, c, y, col) => { const [A, B] = q(a), [D, E] = q(c); b.quad([A[0], y, A[1]], [B[0], y, B[1]], [E[0], y, E[1]], [D[0], y, D[1]], col, 'flat'); }; band(-w / 2 - 0.16, w / 2 + 0.16, 0.085, '#d9d2c3'); band(-w / 2, w / 2, 0.1, '#1d2a2f'); band(w * 0.12, w / 2, 0.105, '#35525b'); }
/** Túnel sanfonado de entrada em campo, aberto para +z local. */
export function tunnel(b, x, z, ry, c1, c2, len = 3.2) { b.at(x, 0, z, ry, () => { const N = 6, R = 1.05, H = 1.95, pt = (i) => { const t = Math.PI * i / N; return [-Math.cos(t) * R, Math.sin(t) ** 0.7 * H]; }; for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const [ax, ay] = pt(i), [cx, cy] = pt(i + 1), z0 = -k * len / 4, z1 = z0 - len / 4; b.quad([ax, ay, z0], [cx, cy, z0], [cx * 0.95, cy * 0.96, z1], [ax * 0.95, ay * 0.96, z1], k % 2 ? c2 : c1); } b.quad([-R, 0, -len + 0.1], [R, 0, -len + 0.1], [R * 0.7, H, -len + 0.1], [-R * 0.7, H, -len + 0.1], '#11181c'); b.quad([-R, 0.09, 0], [R, 0.09, 0], [R, 0.09, -len], [-R, 0.09, -len], '#3a444a'); }); }
/** Por onde os times entram: marca o ponto para a cena de entrada e tira torcida e faixa do caminho. (x, z) é a boca, ry aponta para o campo. */
export function exit(K, x, z, ry, kind = 'gate', w = 1.6, len = 1.4) {
  K.spots.tunnel = { x, z, ry, kind, w, len }; const s = Math.sin(ry), c = Math.cos(ry), hit = (px, pz, m, far) => { const a = (px - x) * c - (pz - z) * s, d = (px - x) * s + (pz - z) * c; return Math.abs(a) < w / 2 + m && d < 1.2 && d > -far; }, old = K.hint.edgeGap;
  K.hint.edgeGap = (px, pz) => hit(px, pz, 0.45, 5) || !!old?.(px, pz); if (kind === 'tunnel') for (let i = K.spots.length - 1; i >= 0; i--) if (K.spots[i].y < 2 && hit(K.spots[i].x, K.spots[i].z, 0.25, len + 0.4)) K.spots.splice(i, 1);
}
/** Túnel sanfonado com o ponto de entrada na boca. */
export function tunnelExit(K, x, z, ry, len = 3.2) { K.b.log && K.b.note('tunnels', { x, z, ry, len }); tunnel(K.b, x, z, ry, K.c1, K.c2, len); exit(K, x, z, ry, 'tunnel', 1.9, len); }
/** Portão aberto no alambrado: dois mourões e a folha encostada. */
export function gateExit(K, x, z, ry, w = 1.6, h = 1.7, col = WHITE) { const { b } = K; b.at(x, 0, z, ry, () => { for (const q of [-1, 1]) b.limb([q * w / 2, 0, 0], [q * w / 2, h + 0.55, 0], 0.08, 0.08, K.c1, 6); b.box(0, h + 0.5, 0, w + 0.3, 0.16, 0.12, K.c1, { r: 0 }); b.at(-w / 2, 0, 0, 2.2, () => { b.limb([w * 0.92, 0.1, 0], [w * 0.92, h, 0], 0.05, 0.05, col, 5); for (const y of [0.12, h]) b.limb([0, y, 0], [w * 0.92, y, 0], 0.04, 0.04, col, 4); b.net([0, 0.12, 0], [w * 0.92, 0.12, 0], [w * 0.92, h, 0], [0, h, 0], '#e8eef0', 0.42); }); }); exit(K, x, z, ry, 'gate', w); }
/** Banco de reservas de madeira, com telhadinho. */
export function woodBench(b, x, z, c1) { const K = [b.rand(), b.rand(), b.rand()]; if (b.defer) { b.note('benches', { x, z }); return b.defer(() => plankBench(b, x, z, c1, K)); } plankBench(b, x, z, c1, K); }
function plankBench(b, x, z, c1, K) { b.at(x, 0, z, 0, () => { for (const s of [-1.35, 1.35]) { b.limb([s, 0, 0.45], [s, 1.5, 0.45], 0.06, 0.05, '#7c5533', 5); b.limb([s, 0, -0.35], [s, 1.75, -0.35], 0.06, 0.05, '#7c5533', 5); } for (let i = 0; i < 3; i++) b.box(0, 0.35 + i * 0.42, -0.36, 2.8, 0.36, 0.07, shade('#a8754a', 0.88 + K[i] * 0.25), { r: 0 }); b.box(0, 0.42, -0.05, 2.6, 0.09, 0.42, '#b98552', { r: 0 }); b.quad([-1.6, 1.42, 0.75], [1.6, 1.42, 0.75], [1.6, 1.86, -0.55], [-1.6, 1.86, -0.55], c1); b.quad([-1.6, 1.36, 0.75], [1.6, 1.36, 0.75], [1.6, 1.42, 0.75], [-1.6, 1.42, 0.75], shade(c1, 0.7)); }); }
/** Poste de concreto com refletores simples, voltado para +z local. */
export function postLight(b, x, z, h, ry, n = 2) { b.note?.('lamps', { s: 1.7, p: [x, h, z] }); b.push(x, 0, z, ry); b.cyl(0, 0, 0, 0.17, 0.1, h, '#c4bdae', { seg: 6 }); b.box(0, h - 0.2, 0, n * 0.7 + 0.2, 0.12, 0.14, INK, { r: 0 }); for (let i = 0; i < n; i++) { b.push((i + 0.5) * 0.7 - n * 0.35, h - 0.08, 0.12, 0, 0.5); b.box(0, 0, 0, 0.52, 0.42, 0.16, INK, { r: 0 }); b.quad([-0.2, 0.05, 0.09], [0.2, 0.05, 0.09], [0.2, 0.37, 0.09], [-0.2, 0.37, 0.09], '#fff4cf', 'glow'); b.pop(); } b.pop(); }
/** Caixa-d'água sobre quatro pilares. */
export function waterTower(b, x, z, h, c1) { b.push(x, 0, z, 0.3); for (const i of [-0.75, 0.75]) for (const j of [-0.75, 0.75]) beam(b, [i, 0, j], [i, h, j], 0.22, 0.22, '#cfc7b7'); for (const y of [h * 0.45]) { for (const s of [-0.75, 0.75]) { beam(b, [-0.75, y, s], [0.75, y, s], 0.14, 0.18, '#bdb5a5'); beam(b, [s, y, -0.75], [s, y, 0.75], 0.14, 0.18, '#bdb5a5'); } } b.box(0, h, 0, 2.1, 0.16, 2.1, '#cfc7b7', { r: 0 }); b.cyl(0, h + 0.16, 0, 0.82, 1.02, 1.2, '#3f86b8', { seg: 10, ao: 0.2 }); b.cyl(0, h + 1.36, 0, 1.08, 0.2, 0.32, '#5b9ecb', { seg: 10 }); b.cyl(0, h + 0.62, 0, 0.955, 0.985, 0.22, c1, { seg: 10, cap: false }); b.limb([0.95, 0, 0.95], [0.95, h + 0.3, 0.95], 0.035, 0.035, STEEL, 3); b.pop(); }
/** Barranco de grama com um muro de arrimo baixo na frente. Devolve f(u, v) → [x, y, z] sobre a rampa (u ao longo, v subindo). */
export function hill(b, name, a, c, base, depth, h, o = {}) {
  const { n = 14, wall = 0, taper = 0.16, top = 0.66 } = o, S = side(name, a, c, base, n), dirt = '#a98a55', V = [0, 0.22, 0.44, top, 0.82, 1], J = Array.from({ length: (n + 1) * V.length }, () => b.rand());
  const env = (u) => Math.min(1, Math.sin(Math.min(1, u / taper) * Math.PI / 2), Math.sin(Math.min(1, (1 - u) / taper) * Math.PI / 2)), prof = (v) => (v <= top ? wall + (h - wall) * Math.sin(v / top * Math.PI / 2) ** 0.92 : h * Math.cos((v - top) / (1 - top) * Math.PI / 2));
  const f = (u, v) => { const p = lerpP(S.pts[0], S.pts.at(-1), u), e = env(u), q = P(p, v * depth, prof(v) * (v ? e : 1)); if (!v) q[1] = wall * e; return q; };
  const node = (i, k) => { const q = f(i / n, V[k]); if (k && k < 5 && i && i < n) { q[1] += (J[i * 6 + k] - 0.5) * 0.2; } return q; }, G = ['#84ab4e', '#8bb152', '#7fa64b', '#8fb556', '#7ba248'];
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const c0 = J[i * 6 + k] < 0.05 && k < 3 ? dirt : G[Math.floor(J[i * 6 + k] * 97) % 5]; const A = node(i, k), B = node(i + 1, k), D = node(i + 1, k + 1), E = node(i, k + 1), c = shade(c0, 0.95); if ((i + k) % 2) { b.tri(A, B, D, c); b.tri(A, D, E, c0); } else { b.tri(A, B, E, c0); b.tri(B, D, E, c); } }
  if (wall) for (let i = 0; i < n; i++) { const A = f(i / n, 0), B = f((i + 1) / n, 0); b.quad([A[0], 0, A[2]], [B[0], 0, B[2]], B, A, shade('#efe8d8', 0.85), 'matte', '#efe8d8'); }
  return f;
}
/** Gente espalhada na rampa. */
export function hillSpots(b, f, name, rows, n, spots, o = {}) { const { v0 = 0.07, v1 = 0.6, away = null, pad = 0.1, dens = 0.9 } = o, ry = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[name]; for (let i = 0; i < rows; i++) for (let q = 0; q < n; q++) { if (b.rand() > dens) continue; const u = pad + (1 - 2 * pad) * (q + 0.5 + (i % 2) * 0.4 - 0.2 + (b.rand() - 0.5) * 0.3) / n, p = f(u, v0 + (v1 - v0) * i / (rows - 1)); spots.push({ x: p[0], y: p[1] - 0.03, z: p[2], ry, away: away ? !!away(p[0], p[2]) : false }); } }

// ---- Placar eletrônico: 'lamp' (lâmpadas âmbar) ou 'led' (telão). Pode ter mais de uma face com a mesma imagem.
export class Screen {
  constructor(kind, look, hex) { this.kind = kind; this.look = look; this.hex = hex; this.cv = document.createElement('canvas'); this.cv.width = 768; this.cv.height = 288; this.cv.getContext('2d').scale(3, 3); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }); this.faces = []; }
  /** Moldura com o painel; (x, y, z) é o meio da base, `tilt` inclina para baixo. */
  panel(b, ads, x, y, z, ry, w, h, tilt = 0, frame = INK, trim = STEEL) { b.push(x, y, z, ry, tilt); ads.frame(b, w, h); b.box(0, -0.16, -0.24, w + 0.44, h + 0.36, 0.4, frame, { r: 0 }); b.box(0, h + 0.2, -0.14, w + 0.6, 0.18, 0.62, trim, { r: 0 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); m.position.set(0, h / 2, 0.02).applyMatrix4(b.m); m.quaternion.setFromRotationMatrix(b.m); b.pop(); this.faces.push(m); return m; }
  /** Grito de gol no painel por `s` segundos do relógio da cena; depois volta o placar mais novo. */
  shout(colors, now, s = 6) { this.until = now + s; this.gol = colors || {}; this.half = -1; this.tick(now); }
  tick(now) {
    if (!this.until) return; if (now >= this.until || now < this.until - 60) { this.until = 0; this.set(...(this.last || [])); return; } const f = Math.floor(now * 2.5) % 2; if (f === this.half) return; this.half = f;
    const g = this.cv.getContext('2d'), W = 256, H = 96, lamp = this.kind === 'lamp', A = this.hex(this.gol.primary || this.look.colors.primary), B = this.hex(this.gol.secondary || this.look.colors.secondary); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = lamp ? '#14130f' : f ? B : A; g.fillRect(0, 0, W, H); g.fillStyle = lamp ? (f ? '#ffd36a' : '#ffb52e') : inkOn(C(f ? B : A)); g.font = `900 ${f ? 86 : 78}px system-ui,sans-serif`; g.fillText('GOL!', W / 2, 52, W * 0.94);
    if (lamp) { if (f) for (let x = 6; x < W; x += 14) { g.fillRect(x, 3, 6, 6); g.fillRect(x, H - 9, 6, 6); } g.fillStyle = 'rgba(12,11,8,.62)'; for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1.7, H); for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1.7); } this.tex.needsUpdate = true;
  }
  set(home, away, score) {
    this.last = [home, away, score]; if (this.until) return; const g = this.cv.getContext('2d'), W = 256, H = 96, lamp = this.kind === 'lamp', F = 'system-ui,sans-serif', c = this.look.colors; g.fillStyle = lamp ? '#14130f' : '#0d1a24'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (lamp) { g.fillStyle = '#ffb52e'; if (score) { g.font = `900 34px ${F}`; g.fillText(home.short, 58, 26); g.fillText(away.short, 198, 26); g.font = `900 50px ${F}`; g.fillText(score[0], 58, 68); g.fillText(score[1], 198, 68); g.fillRect(122, 40, 12, 8); g.fillRect(122, 62, 12, 8); } else { g.font = `900 66px ${F}`; g.fillText(this.look.short || 'FC', 128, 52); } g.fillStyle = 'rgba(12,11,8,.62)'; for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1.7, H); for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1.7); } else if (score) {
      [[home, 0], [away, 174]].forEach(([t, x]) => { g.fillStyle = this.hex(t.colors.primary); g.fillRect(x, 0, 82, 96); g.fillStyle = this.hex(t.colors.secondary); g.fillRect(x, 84, 82, 12); g.fillStyle = inkOn(C(this.hex(t.colors.primary))); g.font = `800 34px ${F}`; g.fillText(t.short, x + 41, 42); }); g.fillStyle = '#fff'; g.font = `800 48px ${F}`; g.fillText(`${score[0]}-${score[1]}`, 128, 50);
    } else { const k = g.createLinearGradient(0, 0, W, H); k.addColorStop(0, this.hex(c.primary)); k.addColorStop(1, '#0d1a24'); g.fillStyle = k; g.fillRect(0, 0, W, H); g.fillStyle = this.hex(c.secondary); g.fillRect(0, 86, W, 10); g.fillStyle = '#fff'; g.font = `900 60px ${F}`; g.fillText(this.look.short || 'FC', 128, 46); }
    this.tex.needsUpdate = true;
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}

/** Gente em pé rente ao muro do anel (a geral), para crowd.js. Devolve edge(u, k, v) → [x, z, ry]. */
export function ringEdge(secs, w = [0.6, 0.2, 0.2], off = 0.35, deep = 0.45) {
  const by = [only(secs, 'N')[0], only(secs, 'E')[0], only(secs, 'W')[0]]; const g = (s, k, v) => { const q = along(s, 0.02 + k * 0.96, -off - v * deep); return [q.x, q.z, q.ry]; };
  return (u, k, v) => (u < w[0] || !by[1] ? g(by[0], k, v) : u < w[0] + w[1] ? g(by[1], k, v) : g(by[2] || by[0], k, v));
}
/** Onde o bandeirão desenrola: das primeiras fileiras do lance t (lado N, a `base` do centro) até a fileira `rows`. */
export function flagOn(t, base, x0, x1, rows) { const z = (i) => -(base + t.tr[i][0] + t.rd * 0.55), n = Math.min(rows, t.tr.length) - 1; return { x0, x1, zF: z(0), yF: t.tr[0][1], zB: z(n), yB: t.tr[n][1] }; }
/** Onde as faixas penduram: [seção, fração, afastamento, altura do topo, largura?] → [x, y, z, ry, w]. */
export const hang = (secs, list) => list.map(([name, t, off, y, w]) => { const q = along(only(secs, name)[0], t, off); return [q.x, y, q.z, q.ry, w]; });
