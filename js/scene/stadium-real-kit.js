// Peças do estádio da partida em metros (docs/ESCALA.md): traçados, lances com setores de torcida, cobertura, fachada, placas, bancos, túnel, torres e bairro.
// O que é do tamanho de gente vem de GENTE e não estica; o que é do tamanho do campo vem de REAL e RECUO. Coordenadas locais: origem no centro do gramado.
import * as THREE from './three.js';
import { C, shade, mix, Builder } from './geo.js';
import { INK, CREAM, CONC, STEEL, WHITE } from './props.js';
import { P, side, round, lerpP, loft, beam, grad } from './stadium-kit.js';
import { REAL, GENTE, RECUO } from './scale.js';
import { SEATS, STAIR, BARE, WORD } from './stadium-real-mat.js';

export const A = REAL.a, B = REAL.b, PI = Math.PI, H = PI / 2;
export const AISLE = 1.2, MOUTH = 2.6;             // largura do corredor e da boca de acesso
export { P, side, loft, beam, grad, shade, mix, INK, CREAM, CONC, STEEL, WHITE, SEATS, BARE, WORD };

// ---- Traçados: as mesmas seções de stadium-kit.js, em metros
/** Retângulo de cantos redondos: a e c são as meias-medidas do pé da primeira fileira, r o raio da quina. */
export function rounded(a, c, r, n = 6, long = 8) {
  return [side('N', -(a - r), a - r, c, long), round('NE', a - r, -(c - r), r, -H, n), side('E', -(c - r), c - r, a, Math.max(2, long - 3)), round('SE', a - r, c - r, r, 0, n), side('S', -(a - r), a - r, c, long), round('SW', -(a - r), c - r, r, H, n), side('W', -(c - r), c - r, a, Math.max(2, long - 3)), round('NW', -(a - r), -(c - r), r, PI, n)];
}
export const pick = (secs, ...names) => secs.filter((s) => names.includes(s.name));
export const isS = (s) => s.name[0] === 'S';
export const halves = (secs) => [secs.filter((s) => !isS(s)), secs.filter(isS)];
/** Seções retas com um trecho só: muro, fita e laje não precisam de mais. */
export const lite = (secs) => secs.map((s) => (s.straight ? { ...s, pts: [s.pts[0], s.pts.at(-1)] } : s));
const unit = (p) => { const l = Math.hypot(p.nx, p.nz) || 1; return { x: p.x, z: p.z, nx: p.nx / l, nz: p.nz / l }; };
/** Ponto da seção na fração u, afastado off, com a normal unitária. */
export function spot(s, u, off = 0) { const n = s.pts.length - 1, k = Math.min(n - 1, Math.max(0, Math.floor(u * n))), p = unit(lerpP(s.pts[k], s.pts[k + 1], u * n - k)); return { x: p.x + p.nx * off, z: p.z + p.nz * off, nx: p.nx, nz: p.nz, ry: Math.atan2(-p.nx, -p.nz) || 0 }; }
export function span(s, off = 0) { let L = 0; for (let i = 1; i < s.pts.length; i++) { const p = P(s.pts[i - 1], off, 0), q = P(s.pts[i], off, 0); L += Math.hypot(q[0] - p[0], q[2] - p[2]); } return L; }

/** Quantos blocos cabem numa seção, para um lance que começa em off0. */
export const columns = (s, off0, block = 11) => Math.max(1, Math.round(span(s, off0 + 6) / block));
/** A seção quebrada nas divisas dos blocos: mureta, laje e fita da curva seguem a frente reta de cada bloco, senão a arquibancada atravessa o muro. */
export const facets = (secs, off0, block) => secs.map((s) => { if (s.straight) return lite([s])[0]; const n = columns(s, off0, block); return { ...s, pts: Array.from({ length: n + 1 }, (_, i) => { const q = spot(s, i / n); return { x: q.x, z: q.z, nx: q.nx, nz: q.nz }; }) }; });

// ---- Lance
/**
 * Um lance de arquibancada ao longo das seções. o: { rows, step, rise, off0 (afastamento da frente), y0 (piso da primeira fileira), yb (base da mureta), kind, seat, c1, c2,
 * block (largura de um bloco), mouths: { every, r0, r1, only } (bocas de acesso), parapet, front (cor da mureta), crowd (anota setores), away(seção, fração), org(seção, fração), roof, ring (anel fechado:
 * corredor também nas emendas), caps (cor das pontas soltas), back (altura do parapeito de trás), tier, near (vai no lado escondido) }. Devolve { off, y, off0, y0, rows, step, rise, secs, sectors }.
 */
export function terrace(K, secs, o) {
  const { rows, step = GENTE.degrau.d, rise = GENTE.degrau.h, off0 = 0, y0, yb = 0, kind = SEATS, seat = GENTE.assento.w, c1 = K.c1, c2 = K.c2, block = 11, mouths = null, parapet = 0.8, front = K.c1, cap = null, crowd = true, away = null, org = null, roof = false, ring = false, caps = null, back = 0, backCol = null, tier = 0, near = false, stair = ['#a39d90', '#f1ecdf'], paint = null } = o;
  const b = near ? K.nb : K.b, sl = near ? K.slab.nb : K.slab.b, Y = (v) => y0 + (v - 1) * rise, offE = off0 + rows * step, yE = y0 + (rows - 1) * rise, out = []; let col = 0;
  if (parapet !== null) loft(b, facets(secs, off0, block), [[off0 - 0.14, yb], [off0 - 0.14, y0 + parapet], [off0 + 0.04, y0 + parapet], [off0 + 0.04, y0 - 0.1]], (k) => (k === 0 ? front : k === 1 ? cap || shade(CONC, 1.12) : shade(CONC, 0.8)));
  for (const s of secs) {
    const n = columns(s, off0, block), p0 = spot(s, 0), p1 = spot(s, 1), turn = Math.acos(Math.max(-1, Math.min(1, p0.nx * p1.nx + p0.nz * p1.nz))) / n, M = mouths && (!mouths.only || mouths.only.includes(s.name)) ? mouths : null;
    const door = (k) => !!M && k > 0 && k < n && (k + (M.phase || 0)) % (M.every || 2) === 0, cuts = new Set([0, rows]), deep = turn > 0.02 ? Math.max(4, Math.min(rows, Math.round(1.5 / (turn * step)))) : rows; for (let r = deep; r < rows - 2; r += deep) cuts.add(r);
    if (M) { const list = [...cuts].filter((r) => r === 0 || r === rows || (Math.abs(r - M.r0) > 1 && Math.abs(r - M.r1) > 1)); cuts.clear(); for (const r of [...list, M.r0, M.r1]) cuts.add(r); } const R = [...cuts].sort((x, y) => x - y);
    for (let k = 0; k < n; k++, col++) for (let j = 0; j < R.length - 1; j++) {
      const r0 = R[j], r1 = R[j + 1], e = (u, r) => spot(s, u, off0 + r * step), [a, c, d, f] = [e(k / n, r0), e((k + 1) / n, r0), e((k + 1) / n, r1), e(k / n, r1)], mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, w0 = Math.hypot(c.x - a.x, c.z - a.z), tx = (c.x - a.x) / w0, tz = (c.z - a.z) / w0, nx = tz, nz = -tx, ry = Math.atan2(-nx, -nz) || 0;
      const inM = M && r0 >= M.r0 && r1 <= M.r1, il = inM && door(k) ? MOUTH / 2 + 0.15 : k || ring ? AISLE / 2 : 0.1, ir = inM && door(k + 1) ? MOUTH / 2 + 0.15 : k < n - 1 || ring ? AISLE / 2 : 0.1, uv = (q) => [(q.x - mx) * tx + (q.z - mz) * tz, ((q.x - mx) * nx + (q.z - mz) * nz) / step];
      const uL = -w0 / 2 + il, uR = w0 / 2 - ir, ns = Math.max(1, Math.floor((uR - uL) / seat)), uc = (uL + uR) / 2, sh = ns % 2 ? seat / 2 : 0, L = [uv(a), uv(c), uv(d), uv(f)]; [il, -ir, -ir, il].forEach((v, i) => { L[i][0] += v - Math.sign(v) * (inM ? 0 : 0.1); });
      const pq = paint ? paint(s, (k + 0.5) / n, r0, k, n) : null, Q = L.map(([u, v]) => [mx + tx * u + nx * v * step, Y(r0 + v), mz + tz * u + nz * v * step]);
      sl.add(Q, L.map(([u, v]) => [u - uc + sh, v]), { step, rise, seat, kind: pq?.kind ?? kind, ry, row: r0, col, c1: pq?.c1 || c1, c2: pq?.c2 || c2 });
      if (crowd) { const u = (k + 0.5) / n, q = { id: `${s.name}${tier}-${k}-${j}`, x: mx + tx * uc + nx * step / 2, y: y0 + r0 * rise, z: mz + tz * uc + nz * step / 2, ry, w: ns * seat, rows: r1 - r0, step, rise, seat, away: !!away?.(s.name, u), org: !!org?.(s.name, u), roof: !!roof, stand: kind === BARE, side: s.name, tier, front: r0 === 0 }; K.sectors.push(q); out.push(q); }
    }
    // Escadas dos corredores e bocas de acesso.
    for (let k = ring ? 0 : 1; k < n; k++) {
      const u = k / n, q = spot(s, u), tx = -q.nz, tz = q.nx, ry = Math.atan2(-q.nx, -q.nz), runs = door(k) ? [[0, M.r0], [M.r1, rows]] : [[0, rows]], W = AISLE / 2 + 0.02;
      for (const [r0, r1] of runs) { if (r1 - r0 < 1) continue; const at = (h, r) => { const p = spot(s, u, off0 + r * step); return [p.x + tx * h, Y(r) + 0.03, p.z + tz * h]; }; sl.add([at(-W, r0), at(W, r0), at(W, r1), at(-W, r1)], [[-W, 0], [W, 0], [W, r1 - r0], [-W, r1 - r0]], { step, rise, kind: STAIR, ry, c1: stair[0], c2: stair[1] }); }
      if (door(k)) gateway(b, s, u, { off: off0, step, rise, y0, r0: M.r0, r1: M.r1, col: K.floor });
    }
  }
  const T = { off: offE, y: yE, off0, y0, yb, rows, step, rise, secs, sectors: out, tier, near, parapet, block };
  if (caps) for (const s of secs) for (const e of caps === true ? [0, 1] : caps.ends || [0, 1]) { const p = unit(e ? s.pts.at(-1) : s.pts[0]), col2 = caps === true ? shade(K.floor, 0.9) : caps.col || shade(K.floor, 0.9); b.quad(P(p, off0 - 0.14, yb), P(p, offE, yb), P(p, offE, yE + 0.75), P(p, off0 - 0.14, y0 + 0.75), shade(col2, 0.8), 'matte', col2); }
  if (back) loft(b, lite(secs), [[offE, yE - 0.4], [offE, yE + back], [offE + 0.22, yE + back]], (k) => (k ? shade(CONC, 1.1) : backCol || shade(K.floor, 0.92)));
  K.tiers.push(T); return T;
}
/** Boca de acesso no corredor: piso, paredes em rampa com guarda, verga e o escuro lá dentro com a luz do saguão. */
function gateway(b, s, u, { off, step, rise, y0, r0, r1, col }) {
  const q = spot(s, u), tx = -q.nz, tz = q.nx, W = MOUTH / 2, at = (h, r, y) => { const p = spot(s, u, off + r * step); return [p.x + tx * h, y, p.z + tz * h]; }, f = y0 + r0 * rise, t = y0 + r1 * rise, dk = shade(col, 0.72), lt = shade(col, 1.08);
  (b.exits ||= []).push({ ...spot(s, u, off + r1 * step), y: t });
  b.quad(at(-W, r0, f), at(W, r0, f), at(W, r1, f), at(-W, r1, f), shade(col, 0.6)); b.quad(at(-W, r1, f), at(W, r1, f), at(W, r1, t + 0.05), at(-W, r1, t + 0.05), '#12181c', 'matte', '#3b464c'); b.quad(at(-W * 0.55, r1 - 0.03, f + 0.1), at(W * 0.55, r1 - 0.03, f + 0.1), at(W * 0.55, r1 - 0.03, f + 1.7), at(-W * 0.55, r1 - 0.03, f + 1.7), '#a8743a', 'glow', '#e9c078');
  for (const e of [-1, 1]) { b.quad(at(e * W, r0, f - 0.1), at(e * W, r1, f - 0.1), at(e * W, r1, t + 0.9), at(e * W, r0, f + 0.9), dk, 'matte', lt); b.quad(at(e * W, r0, f + 0.9), at(e * (W + 0.18), r0, f + 0.9), at(e * (W + 0.18), r1, t + 0.9), at(e * W, r1, t + 0.9), lt); }
  b.quad(at(-W, r1, t), at(W, r1, t), at(W, r1, t + 0.95), at(-W, r1, t + 0.95), lt); b.quad(at(-W, r1, t + 0.95), at(W, r1, t + 0.95), at(W, r1 + 0.25, t + 0.95), at(-W, r1 + 0.25, t + 0.95), shade(lt, 1.05));
}
/** Camarotes: faixa de vidro entre dois lances, com a laje e a fita luminosa. A fita vai na malha da publicidade (LED) quando o porte tem painel. Devolve a altura do piso do lance de cima. */
export function boxes(K, secs, t, { h = 3.4, over = 4, near = false, ribbon = true, lip = 0.9, led = K.ads.led } = {}) {
  const b = near ? K.nb : K.b, o = t.off, y = t.y, o1 = t.off - over, y1 = y + h; loft(b, secs, [[o + 0.3, y - 0.2], [o + 0.3, y + 0.7], [o + 0.3, y1 - 0.25]], (k, g) => (k === 0 ? shade(CONC, 0.82) : g % 5 === 2 ? grad('#c98a3e', '#ffe0a0', 'glow') : grad('#1b333f', '#7fb6c8', 'glass')));
  const Fc = facets(secs, o1); loft(b, Fc, [[o + 0.4, y1 - 0.25], [o1 - 0.14, y1 - 0.25]], () => grad('#6c7579', '#474f54')); loft(b, Fc, [[o1 - 0.14, y1 - 0.3], [o1 - 0.14, y1 + lip]], () => WHITE);
  if (ribbon) band(K, Fc, o1 - 0.2, y1 - 0.18, lip + 0.02, near, led); return { off0: o1, y0: y1 + 0.35, yb: y1 - 0.3 };
}
/** Fita de LED ao longo das seções: marcas em rodízio, junto com as placas do gramado (e grita gol com elas). Sem painel, uma faixa pintada na cor do clube. */
export function band(K, secs, off, y, h, near = false, led = K.ads.led) {
  if (!led || near) { loft(near ? K.nb : K.b, lite(secs), [[off, y], [off, y + h]], () => (led ? grad(shade(K.c1, 1.1), shade(K.c1, 1.25), 'glow') : grad(shade(K.c1, 0.85), K.c1))); return; }
  for (const s of lite(secs)) { const L = span(s, off), per = h * 7.6; if (s.straight) { const p = P(s.pts[0], off, 0), q = P(s.pts[1], off, 0); K.ads.strip(p[0], p[2], q[0], q[2], y, h, Math.max(1, Math.round(L / per)), false); } else { const n = s.pts.length - 1, each = Math.max(1, Math.round(L / per)) / n; for (let i = 0; i < n; i++) { const p = P(s.pts[i], off, 0), q = P(s.pts[i + 1], off, 0); K.ads.strip(p[0], p[2], q[0], q[2], y, h, each, false); } K.ads.s = Math.ceil(K.ads.s); } }
}

// ---- Cobertura e fachada
/** Cobertura: laje ou telha com testeira, forro, tesouras por baixo e a calha de luz na borda de dentro. o: { oIn, oOut, yIn, yOut, th, main, under, c1, c2, glass (faixa de vidro na borda), ribs (a cada quantos pontos), deep (altura da tesoura), light, ends } */
export function cover(b, secs, o) {
  const { oIn, oOut, yIn, yOut, th = 0.9, main = '#eceae2', under = '#7d8890', c1 = WHITE, c2 = c1, glass = 0, ribs = 1, deep = 1.4, light = true, ends = false, arch = 0.3, stripe = true } = o, W = oOut - oIn, cut = oIn + glass, y = (f) => yIn + (yOut - yIn) * f, yc = y(glass / W);
  (b.trusses ||= []).push({ secs, oIn, oOut, yIn, yOut, deep, ribs, ends });
  if (glass) loft(b, secs, [[oIn, yIn + th], [cut, yc + th]], (k, g) => grad(shade('#7fb9ca', 0.95 + g % 2 * 0.1), '#dcf2f6', 'glass'));
  loft(b, secs, [[cut, yc + th], [(cut + oOut) / 2, (yc + yOut) / 2 + th + arch], [oOut, yOut + th]], (k, g) => shade(main, stripe && g % 2 ? 1.03 : 0.94)); loft(b, lite(secs), [[cut, yc], [oOut, yOut]], () => grad(under, shade(under, 0.55), 'glow'));
  loft(b, lite(secs), [[oIn, yIn - 0.35], [oIn, yIn + th + 0.25], [oIn + 0.7, yIn + th + 0.25]], () => c1); loft(b, lite(secs), [[oOut, yOut - 0.3], [oOut, yOut + th + 0.25], [oOut - 0.6, yOut + th + 0.25]], () => c2); if (light) loft(b, lite(secs), [[oIn + 0.5, yIn - 0.12], [oIn + 1.5, yIn - 0.1]], () => grad('#fff2c8', '#fff2c8', 'glow'));
  if (ribs) for (const s of secs) s.pts.forEach((p, j) => { if (j % ribs || (j === s.pts.length - 1 && !ends)) return; beam(b, P(p, oIn + 0.4, yIn - 0.1), P(p, oOut - 0.4, yOut - deep), 0.35, 0.5, '#c9d0d2'); beam(b, P(p, oIn + 0.2, yIn + th + 0.2), P(p, oOut, yOut + th + 0.35), 0.4, 0.4, glass ? '#eef2f2' : shade(main, 0.84)); });
  if (ends) for (const s of secs) for (const p of [s.pts[0], s.pts.at(-1)]) b.quad(P(p, oIn, yIn - 0.3), P(p, oOut, yOut - 0.3), P(p, oOut, yOut + th + 0.25), P(p, oIn, yIn + th + 0.25), c1);
}
/** Pilares e tesouras inclinadas atrás do lance, com a face de concreto: a estrutura de quem não tem fachada. */
export function portico(b, secs, t, { col = CONC, every = 1, top = 2.4, w = 0.7, d = 1.0, wall = 1.2, band = null, open = true } = {}) {
  loft(b, lite(secs), [[t.off + 0.25, open ? t.y - 1.5 : 0], [t.off + 0.25, t.y + wall], [t.off, t.y + wall]], (k) => (k ? shade(col, 1.12) : band ? grad(shade(band, 0.84), band) : grad(shade(col, 0.82), col))); if (open) loft(b, lite(secs), [[t.off0 + 1.6, 0], [t.off0 + 1.6, t.y0 + 0.6]], () => grad('#2b3236', '#4a5358'));
  for (const s of secs) s.pts.forEach((p, j) => { if (j % every) return; beam(b, P(p, t.off + 0.7, 0), P(p, t.off + 0.7, t.y + top), w, d, shade(col, 0.97)); beam(b, P(p, t.off0 + 2.6, t.y0 - 0.2), P(p, t.off + 0.5, t.y - 1.3), w * 0.8, d, shade(col, 0.86)); });
}
/** Vidraça com esquadria: térreo iluminado das arenas. */
export const glaze = (k, g) => (g % 4 === 1 ? grad('#d98f3c', '#ffe3a6', 'glow') : grad('#26414f', '#8fc3d2', 'glass'));

// ---- Luz e placar
/** Painel de refletores na ponta de um mastro, voltado para +z local; anota o ponto de luz da noite. */
export function lamps(b, y, n, m, tilt = 0.42, size = 1) { b.push(0, y, 0.5, 0, tilt); b.note?.('lamps', { s: Math.min(11, 2.4 + n * 0.8 * size) }); const c = 0.95 * size, W = n * c, Hh = m * c; b.box(0, -0.15, 0, W + 0.3, Hh + 0.3, 0.3, INK, { r: 0, ao: 0 }); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = (i + 0.5) * c - W / 2, q = (j + 0.5) * c, r = c * 0.38; b.quad([x - r, q - r, 0.17], [x + r, q - r, 0.17], [x + r, q + r, 0.17], [x - r, q + r, 0.17], '#fff6d6', 'glow'); } b.pop(); }
/** Torre treliçada de aço (portes pequenos e médios). h: altura do painel. */
export function lattice(b, x, z, h, ry, n = 4, m = 3, col = STEEL) {
  b.push(x, 0, z, ry); const r0 = h * 0.045 + 0.35, f = (k) => r0 * (1 - 0.62 * k), N = Math.max(3, Math.round(h / 4.4)); b.box(0, 0, 0, r0 * 2 + 1.2, 0.6, r0 * 2 + 1.2, CONC, { r: 0 }); for (const i of [-1, 1]) for (const j of [-1, 1]) beam(b, [i * r0, 0.3, j * r0], [i * f(1), h, j * f(1)], 0.2, 0.2, col);
  for (let k = 0; k < N; k++) { const y0 = h * k / N, y1 = h * (k + 1) / N, p = f(k / N), q = f((k + 1) / N), s = k % 2 ? 1 : -1; beam(b, [-p * s, y0, p], [q * s, y1, q], 0.09, 0.09, col); beam(b, [p, y0, -p * s], [q, y1, q * s], 0.09, 0.09, col); beam(b, [-p, y0, p * s], [-q, y1, -q * s], 0.09, 0.09, col); } lamps(b, h - 0.4, n, m); b.pop();
}
/** Poste tubular de concreto ou aço, afinando, com painel grande (gigantes) ou régua de projetores (estádio pequeno). */
export function mast(b, x, z, h, ry, n = 5, m = 4, col = '#d8d1c3') { b.push(x, 0, z, ry); b.cyl(0, 0, 0, h * 0.022 + 0.22, h * 0.01 + 0.14, h, col, { seg: 8 }); b.box(0, 0, 0, h * 0.05 + 1.2, 0.5, h * 0.05 + 1.2, CONC, { r: 0 }); lamps(b, h - 0.5, n, m); b.pop(); }
/** Telão ou placar de lâmpadas de w × h metros, com moldura e marca; `legs`: altura das pernas até o chão. */
export function display(K, x, y, z, ry, w, h, { tilt = 0, legs = 0, near = false } = {}) {
  const b = near ? K.nb : K.b, s = Math.max(1, h / 3.2); b.push(x, y, z, ry, tilt, 0, s); const M = K.newScreen(b, 0, 0, 0, 0, w / s, h / s, 0); new THREE.Matrix4().copy(b.m).multiply(new THREE.Matrix4().makeTranslation(0, h / s / 2, 0.02)).decompose(M.position, M.quaternion, M.scale); b.pop();
  if (legs) b.at(x, 0, z, ry, () => { for (const q of [-w * 0.34, w * 0.34]) { beam(b, [q, 0, -0.9], [q, y + h, -0.9], 0.6, 0.6, STEEL); beam(b, [q, 0, -3.2], [q, y + h * 0.5, -1.1], 0.4, 0.4, STEEL); } });
}

/** Nome do estádio (o vendido, se houver) em letreiro de pé na borda da cobertura do lado N, de frente para o campo e para a câmera. */
export function nameplate(K, x, y, z, w = 24, h = 2.5, ry = 0, text = `${K.arena ? 'ARENA' : 'ESTÁDIO'} ${K.short}`) { const { b } = K, s = Math.sin(ry), c = Math.cos(ry); b.at(x, y, z, ry, () => { b.box(0, 0, -0.2, w + 0.5, h + 0.4, 0.3, '#20272c', { r: 0, ao: 0 }); for (const q of [-0.36, 0.36]) beam(b, [q * w, -1.2, -0.6], [q * w, h * 0.8, -0.35], 0.24, 0.24, STEEL); }); K.ads.venue(text, x + s * 0.02, y + 0.2, z + c * 0.02, ry, w, h); }

// ---- Beira do campo
/** Placas em volta do gramado, em RECUO[porte].placa: módulos fixos de 6 m até o porte 3, painel de LED contínuo dos grandes. O lado N abre para os bancos e o túnel; as quinas fecham em diagonal nos grandes. */
export function hoardings(K, lv, o = {}) {
  const r = RECUO[lv].placa; if (!r) return; const { b, ads } = K, h = GENTE.placa.h, zs = B + r[0], xe = A + r[1], { X = lv > 3 ? A + 5.2 : A - 2.5, Z = lv > 3 ? B + 3.8 : B - 1.5, sides = 'NSEW', gapN = lv > 2 ? [[-16.4, -5.6], [-2.6, 2.6], [5.6, 16.4]] : [[-16.4, -5.6], [5.6, 16.4]], corner = lv > 3 } = o; let i = 0;
  const run = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0); if (L < 1.4) return; const ry = Math.atan2(-(z1 - z0), x1 - x0), nx = Math.sin(ry), nz = Math.cos(ry), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = { x0, z0, x1, z1, L, ry, h, led: ads.led }; K.runs.push(d);
    if (ads.led) { b.at(cx - nx * 0.1, 0, cz - nz * 0.1, ry, () => b.box(0, 0.02, 0, L, h + 0.06, 0.18, '#171c21', { r: 0, ao: 0 })); ads.strip(x0, z0, x1, z1, 0.06, h - 0.02, Math.max(1, Math.round(L / 7.6))); return; }
    const n = Math.max(1, Math.round(L / GENTE.placa.w)), w = L / n; d.n = n; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; b.at(x - nx * 0.08, 0, z - nz * 0.08, ry, () => b.box(0, 0.04, 0, w - 0.08, h, 0.12, '#e9e6dd', { r: 0, ao: 0 })); ads.board(i++, x + nx * 0.005, 0.08, z + nz * 0.005, ry, w - 0.18, h - 0.08); }
  };
  if (sides.includes('N')) { let x = -X; for (const [p, q] of [...gapN, [X, X]]) { run(x, -zs, p, -zs); x = q; } } if (sides.includes('S')) run(X, zs, -X, zs); if (sides.includes('E')) run(xe, -Z, xe, Z); if (sides.includes('W')) run(-xe, Z, -xe, -Z);
  if (corner) { if (sides.includes('N')) { run(X, -zs, xe, -Z); run(-xe, -Z, -X, -zs); } if (sides.includes('S')) { run(xe, Z, X, zs); run(-X, zs, -xe, Z); } }
}
/** Banco de reservas de 9 × 1,7 × 2,2 (GENTE.banco), com a frente em BEIRA.banco: visto de cima. O de perto é de stadium-real-near.js. */
export function shelter(b, x, z, c1, d = GENTE.banco.d) {
  const { w, h } = GENTE.banco, prof = [[-d, 0.1], [-d - 0.05, 1.1], [-d + 0.2, 1.75], [-d + 0.7, h - 0.05], [-0.1, h]]; b.at(x, 0, z, 0, () => {
    b.box(0, 0, -d / 2, w + 0.3, 0.12, d + 0.2, '#c9c4b8', { r: 0 }); for (let i = 0; i < 4; i++) b.quad([-w / 2, prof[i][1], prof[i][0]], [w / 2, prof[i][1], prof[i][0]], [w / 2, prof[i + 1][1], prof[i + 1][0]], [-w / 2, prof[i + 1][1], prof[i + 1][0]], i > 1 || !i ? shade(c1, 0.9 + i * 0.04) : '#8fc3d2', i > 1 || !i ? 'matte' : 'glass');
    for (const s of [-1, 1]) { const q = s * w / 2; b.quad([q, 0.1, -d], [q, 0.1, -0.35], [q, 1.35, -0.2], [q, 1.1, -d - 0.05], '#7fb4c4', 'glass'); b.quad([q, 1.1, -d - 0.05], [q, 1.35, -0.2], [q, h, -0.1], [q, h - 0.05, -d + 0.7], c1); } b.box(0, h - 0.22, -0.1, w + 0.1, 0.26, 0.1, c1, { r: 0, ao: 0 });
    b.box(0, 0.12, -d * 0.62, w - 0.4, 0.38, 0.46, shade(c1, 0.8), { r: 0 }); b.box(0, 0.5, -d * 0.62 - 0.22, w - 0.4, 0.5, 0.1, c1, { r: 0 });
  });
}
/** Boca do túnel no muro do lance (portes 3 a 6): vão escuro, pórtico na cor do clube e o tapete sanfonado até a beira das placas. (x, z) é a boca; ry aponta para o campo. */
export function tunnelMouth(K, x, z, ry, len = 4) {
  const { w, h } = GENTE.tunel, { b, c1, c2 } = K, a = w / 2; b.at(x, 0, z, ry, () => {
    const N = 8, pt = (i, k = 1) => { const t = PI * i / N; return [-Math.cos(t) * a * k, Math.sin(t) ** 0.55 * h * k]; }, R = Math.max(2, Math.round(len / 1.1)); for (let k = 0; k < R; k++) for (let i = 0; i < N; i++) { const [ax, ay] = pt(i), [cx, cy] = pt(i + 1), z0 = -k * len / R, z1 = -(k + 1) * len / R, e = k % 2 ? 0.96 : 1, e1 = k % 2 ? 1 : 0.96; b.quad([ax * e, ay * e, z0], [cx * e, cy * e, z0], [cx * e1, cy * e1, z1], [ax * e1, ay * e1, z1], k % 2 ? c2 : c1); }
    b.quad([-a, 0, -len], [a, 0, -len], [a, h, -len], [-a, h, -len], '#0d1215', 'matte', '#1d262b'); b.quad([-a, 0.06, 0.2], [a, 0.06, 0.2], [a, 0.06, -len], [-a, 0.06, -len], '#39434a');
  }); K.tunnels.push({ x, z, ry, len }); K.exit(x, z, ry, 'tunnel', w, len);
}
/** Portão no alambrado ou na cerca (portes 0 a 2): dois mourões, a verga na cor do clube e as folhas abertas. */
export function gateway2(K, x, z, ry, w = 4, h = GENTE.alambrado.h, col = WHITE) { const { b, c1 } = K; b.at(x, 0, z, ry, () => { for (const s of [-1, 1]) { beam(b, [s * w / 2, 0, 0], [s * w / 2, h + 0.7, 0], 0.16, 0.16, c1); b.at(s * w / 2, 0, 0, s * 2.1 + (s > 0 ? PI : 0), () => { const W = w * 0.48; for (const y of [0.12, h * 0.5, h]) beam(b, [0, y, 0], [W, y, 0], 0.06, 0.06, col); for (const q of [0.03, W]) beam(b, [q, 0.12, 0], [q, h, 0], 0.06, 0.06, col); b.net([0, 0.12, 0], [W, 0.12, 0], [W, h, 0], [0, h, 0], '#e8eef0', 0.5); }); } b.box(0, h + 0.55, 0, w + 0.4, 0.34, 0.14, c1, { r: 0 }); }); K.exit(x, z, ry, 'gate', w, 2); }
/** Alambrado de 2,2 m com mourão a cada 2,5 m. pts: [[x, z], ...]. */
export function wireFence(b, pts, { h = GENTE.alambrado.h, post = STEEL, col = '#dfe7ea', gap = GENTE.alambrado.poste * 2, base = null } = {}) {
  for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / gap)), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; beam(b, [x, 0, z], [x, h, z], 0.1, 0.1, post); } beam(b, [x0, h, z0], [x1, h, z1], 0.08, 0.08, post); beam(b, [x0, h * 0.52, z0], [x1, h * 0.52, z1], 0.05, 0.05, post); if (base) b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => b.box(0, 0, 0, L, 0.45, 0.2, base, { r: 0 })); b.net([x0, base ? 0.45 : 0.06, z0], [x1, base ? 0.45 : 0.06, z1], [x1, h, z1], [x0, h, z0], col, 0.3); }
}
/** Cabine de rádio e TV: caixa de vidro de n módulos de 2,6 m, com a tarja. (x, y, z) é o meio da base, voltada para ry. */
export function cabin(K, x, y, z, ry, n, text = 'IMPRENSA', near = false) { const b = near ? K.nb : K.b, w = n * 2.6, h = 2.7, d = 2.8, s = Math.sin(ry), c = Math.cos(ry), f = d / 2 + 0.01; b.at(x, y, z, ry, () => { b.box(0, 0, 0, w, h, d, CREAM, { r: 0 }); b.box(0, h, 0, w + 0.5, 0.25, d + 0.7, K.c1, { r: 0 }); for (let i = 0; i < n; i++) { const q = -w / 2 + 1.3 + i * 2.6; b.quad([q - 1.18, 0.95, f], [q + 1.18, 0.95, f], [q + 1.18, 2.3, f], [q - 1.18, 2.3, f], '#26475a', 'glass', '#a8dcec'); } }); if (near) return; K.ads.booth ||= { x: x + s * f, y, z: z + c * f, ry, w, h }; K.ads.sign(text, x + s * (f + 0.02), y + 0.08, z + c * (f + 0.02), ry, Math.min(w - 0.4, 7), 0.72); }

// ---- Bairro e lote
const WALLS = ['#e8d3a8', '#d9a07a', '#cfd8d2', '#e6c46a', '#b9cfd6', '#d98c78', '#f0e6d2', '#a9c2a0', '#c9b6d0'], TILE = ['#b9654a', '#a8573f', '#c4775a', '#9a9d98', '#b06a48'];
/** Casa de bairro em tamanho de gente: um ou dois andares, porta, janelas, telha ou laje com caixa-d'água. Frente em +z local. */
export function house(b, x, z, ry, { y = 0, w = 7, d = 7, fl = 1, i = 0 } = {}) {
  const c = WALLS[i % 9], h = fl * 2.8, brick = i % 5 === 3 && fl > 1; b.push(x, y, z, ry); b.box(0, -2.5, 0, w, h + 2.5, d, c, { r: 0, ao: 0.1 }); if (brick) b.box(0, 2.8, 0, w + 0.03, 2.8, d + 0.03, '#b5704e', { r: 0 });
  for (let f = 0; f < fl; f++) for (const q of f ? [-0.28, 0.28] : [0.24]) b.quad([w * q - 0.6, f * 2.8 + 1, d / 2 + 0.03], [w * q + 0.6, f * 2.8 + 1, d / 2 + 0.03], [w * q + 0.6, f * 2.8 + 2.1, d / 2 + 0.03], [w * q - 0.6, f * 2.8 + 2.1, d / 2 + 0.03], '#2f4a56', 'matte', '#7fa3ae'); b.quad([-w * 0.3 - 0.45, 0, d / 2 + 0.03], [-w * 0.3 + 0.45, 0, d / 2 + 0.03], [-w * 0.3 + 0.45, 2.1, d / 2 + 0.03], [-w * 0.3 - 0.45, 2.1, d / 2 + 0.03], ['#7a4a2b', '#3f6f8c', '#5d7a4a'][i % 3]);
  if (i % 3 === 1) { b.box(0, h, 0, w + 0.3, 0.2, d + 0.3, '#bdb7aa', { r: 0 }); b.cyl(w * 0.22, h + 0.2, -d * 0.2, 0.62, 0.74, 0.95, '#3f86b8', { seg: 7 }); } else { const t = TILE[i % 5], e = 0.5, r = 1.1 + d * 0.06; for (const s of [-1, 1]) b.quad([-s * (w / 2 + e), h - 0.12, s * (d / 2 + e)], [s * (w / 2 + e), h - 0.12, s * (d / 2 + e)], [s * (w / 2 + e), h + r, 0], [-s * (w / 2 + e), h + r, 0], shade(t, s > 0 ? 1.04 : 0.9)); for (const s of [-1, 1]) b.tri([s * w / 2, h, d / 2], [s * w / 2, h, -d / 2], [s * w / 2, h + r - 0.1, 0], shade(c, 0.94)); }
  b.pop();
}
/** Muro de alvenaria com pilaretes e a pintura do clube: L em metros, voltado para +z local do trecho. */
export function brickWall(b, x0, z0, x1, z1, h, c1, col = '#e9e1cf') { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => { b.box(0, 0, 0, L, h, 0.22, col, { r: 0 }); b.box(0, h, 0, L + 0.1, 0.12, 0.34, c1, { r: 0 }); }); return ry; }
/** Mastro com bandeira de torcida ou do clube. */
export function banner(b, x, y, z, h, cols, ry = 0.3, w = 3, fh = 1.9) { b.limb([x, y, z], [x, y + h, z], 0.12, 0.07, '#eef0f2', 5); b.flag(x + 0.1, y + h - fh - 0.15, z, w, fh, cols, ry); }

// Tesouras da cobertura. As diagonais partem dos banzos já existentes.
// Terças e contraventamentos ficam abaixo da telha para dar profundidade ao forro.
function truss(b, { secs, oIn, oOut, yIn, yOut, deep, ribs, ends }) {
  if (!ribs) return;
  const point = (p, r, h) => P(p, oIn + (oOut - oIn) * r, yIn + (yOut - yIn) * r - h);
  const bay = Math.max(4, Math.min(12, 2 * Math.round((oOut - oIn) / 8)));
  for (const s of secs) {
    const pts = s.pts;
    for (let j = 0; j < pts.length; j += ribs) {
      const p = pts[j], q = pts[j + ribs];
      if (q) {
        beam(b, point(p, .05, .55), point(q, .05, .55), .22, .28, '#465561');
        for (let k = 2; k < bay; k += 2) {
          const r = k / bay;
          beam(b, point(p, r, .19), point(q, r, .19), .18, .28, '#617281');
        }
        if (s.straight) for (const [a, c] of [[p, q], [q, p]]) beam(b, point(a, .1, .3), point(c, .89, deep), .11, .11, '#a5b6bc');
      }
      if (!ends && j === pts.length - 1) continue;
      let a = point(p, .05, .53);
      for (let k = 1; k <= bay; k++) {
        const r = .05 + .93 * k / bay, c = point(p, r, k % 2 ? .08 : .1 + deep * r);
        beam(b, a, c, .16, .18, '#e5e8e6'); a = c;
      }
    }
  }
}

function exitSign(b, p) {
  // Seta de saída em esmalte verde e pingadeira sobre a boca do túnel.
  b.push(p.x, p.y, p.z, p.ry);
  const plate = (x, y, w, h, z, color) => b.quad([x-w,y,z], [x+w,y,z], [x+w,y+h,z], [x-w,y+h,z], color);
  plate(0, .75, 1.5, .15, .05, '#4b5a63');
  plate(0, .03, .64, .62, .08, '#f7f8ed');
  plate(0, .06, .61, .56, .10, '#007955');
  plate(0, .21, .046, .33, .12, WHITE);
  for (const e of [-1,1]) b.quad([0,.11,.13],[.24*e,.35,.13],[.18*e,.41,.13],[0,.23,.13], WHITE);
  b.pop();
}

/** Um lote por lado, oculto junto com o anel que sustenta a cobertura. */
export function standExtras(K, group, near, mats) {
  const out = [];
  for (const [q, target] of [[K.b, group], [K.nb, near]]) {
    const b = new Builder(74);
    for (const roof of q.trusses || []) truss(b, roof);
    for (const [a, m, c] of q.stays || []) {
      const below = p => [p[0], p[1] - 1.5, p[2]];
      for (const u of [a, c]) {
        beam(b, below(m[3]), below(u[0]), .19, .19, STEEL);
        beam(b, below(m[3]), below(u.at(-1)), .19, .19, STEEL);
      }
      for (let i = 1; i < a.length; i++) beam(b, below(a[i - 1]), below(a[i]), .32, .32, WHITE);
    }
    for (const p of q.exits || []) exitSign(b, p);
    for (const t of K.tiers) {
      if (t.near !== (target === near) || t.parapet === null || t.parapet < .4 || t.yb > t.y0) continue;
      const h = t.y0 + t.parapet, x = t.off0 - .18;
      loft(b, facets(t.secs,t.off0,t.block), [[x,h-.29],[x,h-.16],[x,h-.05],[x-.03,h]], k => [shade(K.c1,.56),K.c2,'#e7e3d9'][k]);
    }
    const lot = b.build(mats, { cast: false });
    if (lot.children.length) { lot.name = 'estrutura-ultra'; target.add(lot); out.push(lot); }
  }
  return out;
}
