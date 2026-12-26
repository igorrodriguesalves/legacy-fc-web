// Gramado (ou terrão), marcação de cal e, no desenho com pista, o atletismo em volta.
import { C, roundRect, circlePoly, rectPoly } from './geo.js';
import { MAQUETE } from './scale.js';
import { stripeCount } from './stadium-optics.js';
import { line, arc } from './props.js';

const G = [null, ['#8f9f4a', '#87984a'], ['#74a844', '#69a03f'], ['#68ab43', '#579b3a'], ['#5fae45', '#4c9a3b'], ['#5ab548', '#449c3d'], ['#57b64a', '#3f9b3e']], ROUND = [null, '#93a552', '#7da64c', '#b9b09c', '#4a8f3b', '#3f7f38', '#3f7f38'];
// ---- Terrão da partida em metros: uma malha só, com a cor em cada ponto. A mancha nasce e morre no degradê, sem borda dura, e o tamanho é de chão
// de verdade (de 1 a 10 m), não de campo ampliado. Ruído próprio, sem gastar o sorteio do estádio.
const soft = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const dice = (i, j, k) => { let t = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
/** Ruído macio de 0 a 1 com manchas de `s` metros; k: qual das camadas. */
const haze = (x, z, s, k) => { x = x / s + k * 17.3; z = z / s - k * 9.1; const i = Math.floor(x), j = Math.floor(z), u = soft(0, 1, x - i), v = soft(0, 1, z - j), a = dice(i, j, k), c = dice(i, j + 1, k); return (a + (dice(i + 1, j, k) - a) * u) * (1 - v) + (c + (dice(i + 1, j + 1, k) - c) * u) * v; };
function dirtPitch(b, R) {
  const FA = R.a, FB = R.b, X = FA + 9, Z = FB + 7, S = 1.4, [dry, dust, damp, worn, g1, g2, straw, rim] = ['#bd8a55', '#c99a65', '#ab7b4a', '#d0a673', '#8e9a4b', '#7c8f44', '#a89c58', '#a3904f'].map((c) => C(c)), mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], spot = (x, z, rx, rz) => Math.max(0, 1 - Math.hypot(x / rx, z / rz));
  const color = (x, z) => {
    const ax = Math.abs(x), az = Math.abs(z), big = haze(x, z, 10, 1), mid = haze(x, z, 4.4, 2), fine = haze(x, z, 1.9, 3); let c = mix(mix(dry, dust, soft(0.25, 0.8, big * 0.55 + mid * 0.45)), damp, soft(0.5, 0.8, haze(x, z, 6.5, 4) * 0.6 + fine * 0.4) * 0.6);
    // pisado: boca do gol, marca do pênalti, saída de bola e o corredor do meio, por onde o jogo passa
    const w = Math.min(1, Math.max(1.5 * spot(ax - FA + 3.5, z, 9, 10), spot(ax - R.spot.x, z, 5, 5), 1.3 * spot(x, z, 9, 9), 0.6 * spot(x, z, 50, 17))); c = mix(c, worn, w * (0.45 + 0.4 * mid));
    // grama rala: toma conta das laterais e dos cantos, e resiste em tufos no meio
    const out = Math.max(ax - FA, az - FB), t = 0.6 * soft(0.6, 1.02, az / FB) + 0.4 * soft(0.78, 1.04, ax / FA) * soft(5, 15, az) + 0.3 * soft(0, 3, out) + (mid - 0.5) * 0.72 + (fine - 0.5) * 0.6 + (big - 0.5) * 0.45 - w * 0.75; c = mix(c, mix(mix(g1, g2, fine), straw, soft(0.45, 0.9, big) * 0.6), soft(0.3, 0.6, t) * 0.88);
    const k = 0.94 + 0.12 * haze(x, z, 1.2, 5); return mix(c.map((q) => q * k), rim, soft(4.5, 6.8, Math.max(ax - FA, az - FB + 1)));
  };
  const nx = Math.round(2 * X / S), nz = Math.round(2 * Z / S), P = [], K = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const e = i && j && i < nx && j < nz ? 0.7 : 0, x = -X + i * 2 * X / nx + (dice(i, j, 8) - 0.5) * S * e, z = -Z + j * 2 * Z / nz + (dice(i, j, 9) - 0.5) * S * e; P.push([x, 0.075, z]); K.push(color(x, z)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + 1, d = a + nx + 1, e = d + 1, T = (i + j) % 2 ? [[a, d, c], [c, d, e]] : [[a, d, e], [a, e, c]]; for (const [p, q, r] of T) b.tri(P[p], P[q], P[r], K[p], 'flat', K[q], K[r]); }
  // miudeza por cima: tufo de capim, torrão e pegada, do tamanho de um pé
  for (let i = 0; i < 420; i++) { const x = (b.rand() - 0.5) * 2 * (FA + 5), z = (b.rand() - 0.5) * 2 * (FB + 3), side = Math.abs(z) / FB, tuft = b.rand() < 0.25 + 0.6 * soft(0.55, 1, side); if (tuft) b.patch(x, z, 0.12 + b.rand() * 0.3, 0.1 + (i % 40) * 0.0004, ['#87954a', '#929d50', '#7a8c42'][i % 3], 1.3, 7); else b.patch(x, z, 0.09 + b.rand() * 0.2, 0.09 + (i % 40) * 0.0002, ['#a67748', '#b3834f', '#cfa572'][i % 3], 1.5, 6); }
}
/** Falha de grama num campo de 105 m: um miolo pequeno de terra batida e a borda esfarelada em tufos e farelos, em tons que vão da terra para o capim. */
function scuff(b, x, z, r, i, tone = ['#a99a58', '#9f9954', '#99984f', '#94974c']) {
  const n = 16 + Math.round(r * 9); b.patch(x, z, r * 0.62, 0.082 + (i % 30) * 0.0002, tone[1], 1.5, 14); b.patch(x + r * 0.1, z, r * 0.4, 0.09 + (i % 30) * 0.0002, tone[0], 1.5, 12);
  for (let k = 0; k < n; k++) { const t = b.rand() * 6.283, d = r * (0.45 + 0.75 * Math.sqrt(b.rand())), q = Math.min(3, Math.floor((d / r - 0.45) * 5)); b.patch(x + Math.cos(t) * d * 1.5, z + Math.sin(t) * d, r * (0.1 + b.rand() * 0.16) * (1.25 - d / r * 0.5), 0.086 + (k % 12) * 0.0003, tone[Math.max(0, q)], 1.4, 7); }
}
/** Cal de várzea: o carrinho falha aqui e ali, a linha afina e some, e onde se pisa mais ela já virou poeira. `at(t)`: ponto a t metros do começo. */
function chalk(b, at, len, w, y) {
  const n = Math.max(1, Math.round(len / 0.7)), hi = C('#ece0c6'), lo = C('#cfae82'); let prev = at(0);
  for (let i = 1; i <= n; i++) { const p = at(i / n * len), mx = (p[0] + prev[0]) / 2, mz = (p[1] + prev[1]) / 2, k = haze(mx, mz, 3.4, 6) * 0.62 + haze(mx, mz, 1.1, 7) * 0.38, t = soft(0.3, 0.52, k); if (t > 0.06) line(b, prev[0], prev[1], p[0] + (p[0] - prev[0]) * 0.06, p[1] + (p[1] - prev[1]) * 0.06, w * (0.5 + 0.6 * t), y, lo.map((q, j) => q + (hi[j] - q) * t)); prev = p; }
}

/**
 * o.around: [meia largura, meia profundidade, raio, cor] do piso em volta do campo. o.R: a régua (scale.js); sem ela, a da maquete.
 * O gramado entra primeiro na malha 'flat' e termina em `b.head`: de perto, stadium-near.js pula esse trecho e mostra o de stadium-turf.js. `b.bald`: manchas de terra [x, z, rx, rz], as mesmas nas duas versões.
 */
export function pitchField(b, lv, o = {}) {
  const R = o.R || MAQUETE, FA = R.a, FB = R.b, real = R.real, kx = R.kx, kz = R.kz, ks = real ? 1.9 : 1, nk = real ? 3 : 1;   // kx, kz: onde fica; ks: tamanho da mancha; nk: quantas
  b.bald = [];
  if (lv === 0 && real) { b.flat(roundRect(0, 0, 2 * (FA + 12), 2 * (FB + 10), 9, 6), 0.03, '#a3904f'); dirtPitch(b, R); }   // sem poça: quem molha o chão é a chuva (sky-rain.js)
  else if (lv === 0) {
    const J = (P, k) => P.map(([x, z]) => [x + (b.rand() - 0.5) * k, z + (b.rand() - 0.5) * k]); b.flat(J(roundRect(0, 0, 39 * kx, 27.5 * kz, 5 * ks, 5), 1.5 * ks), 0.03, '#a3904f'); b.flat(J(roundRect(0, 0, 35.5 * kx, 24.4 * kz, 3.5 * ks, 5), 1.3 * ks), 0.055, '#c08d58');
    for (let i = 0; i < 26 * nk; i++) b.patch((b.rand() - 0.5) * 30 * kx, (b.rand() - 0.5) * 19 * kz, (0.8 + b.rand() * 2.2) * ks, 0.075 + i * 0.0012 / nk, ['#cb9a64', '#b5824e', '#c6935c', '#ad7b49'][i % 4], 1.6);
    for (let i = 0; i < 30 * nk; i++) { const e = i % 2, x = e ? (b.rand() - 0.5) * 34 * kx : (b.rand() < 0.5 ? -1 : 1) * (12 + b.rand() * 5) * kx, z = e ? (b.rand() < 0.5 ? -1 : 1) * (8 + b.rand() * 4) * kz : (b.rand() - 0.5) * 20 * kz; b.patch(x, z, (0.5 + b.rand() * 1.3) * ks, 0.11 + i * 0.001 / nk, ['#8f9a4c', '#9ba353', '#7f9145'][i % 3], 1.5); }
    b.patch(6.5 * kx, -3.4 * kz, 1.7 * ks, 0.15, '#8a6a48', 1.7, 12); b.patch(6.5 * kx, -3.4 * kz, 1.3 * ks, 0.16, '#8fb0b8', 1.7, 12); b.patch(-9 * kx, 5 * kz, 0.9 * ks, 0.155, '#8fb0b8', 1.8, 11);
  } else {
    const [aw, ad, ar, ac] = o.around || (real ? [FA + 6.5, FB + 5, 6, ROUND[lv]] : [18.3, 12.9, 4, ROUND[lv]]); o.after = () => { b.flat(roundRect(0, 0, aw * 2, ad * 2, ar, 6), 0.03, ac);
    if (o.track) { const [w, d, r, k] = o.track, q = (m) => roundRect(0, 0, (w - m) * 2, (d - m) * 2, r - m, 8); b.ring(q(0), q(k), 0.05, '#b5533c'); for (let i = 0; i <= 4; i++) { const m = i * k / 4; b.ring(q(Math.max(0, m - 0.04)), q(m + 0.04), 0.062, '#f0dccb'); } b.flat(q(k), 0.04, '#76a648'); } };
    const n = stripeCount(lv, R), ax = R.apron.x, az = R.apron.z; b.flat(rectPoly(0, 0, FA * 2 + 2 * ax, FB * 2 + 2 * az), 0.045, G[lv][1]);
    for (let i = 0; i < n; i++) { const x0 = -FA + i * 2 * FA / n; b.flat([[x0, -FB - az], [x0 + 2 * FA / n, -FB - az], [x0 + 2 * FA / n, FB + az], [x0, FB + az]], 0.06, G[lv][i % 2]); }
    if (lv === 1) { if (real) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) scuff(b, s * (FA - 1.7 - i * 2.7), (b.rand() - 0.5) * 2.4, 2.7 - i * 0.45, i, ['#bb9560', '#b39657', '#a69950', '#99984c']); else for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.patch(s * (FA - (1.6 + i * 1.3) * ks), (b.rand() - 0.5) * 2 * ks, (1.7 - i * 0.25) * ks, 0.075 + i * 0.002, '#bb9560'); for (let i = 0; i < 9 * nk; i++) { const x = (b.rand() - 0.5) * 20 * kx, z = (b.rand() - 0.5) * 14 * kz, r = (0.5 + b.rand() * 1.1) * ks; if (real) scuff(b, x, z, r * 1.15, i); else b.patch(x, z, r, 0.085 + i * 0.001 / nk, i % 2 ? '#b0a05a' : '#a7985a', 1.5); b.bald.push([x, z, r * 1.6, r * 1.1]); } }
    if (lv === 2) { for (const s of [-1, 1]) b.patch(s * (FA - ks), 0, 1.2 * ks, 0.08, '#a79a58'); b.patch(0, 0, 0.9 * ks, 0.078, '#93a552', 1.4); }
  }
  // Cal. De cima, num campo de 105 m, a linha de 12 cm some no celular: a de longe fica um pouco mais grossa que a real (a de perto, de stadium-turf.js, tem a medida certa).
  const w = real ? (lv < 2 ? 0.2 : 0.22) : lv < 2 ? 0.17 : 0.2, y = 0.13 + (lv ? 0 : 0.05), base = lv === 0 ? '#e0cfae' : lv === 1 ? '#eeefd8' : '#f7faf0', bx = R.box.x, bz = R.box.z, sx = R.six.x, sz = R.six.z, px = R.spot.x;
  const seg = (x0, z0, x1, z1) => { if (!lv && real) { const l = Math.hypot(x1 - x0, z1 - z0); return chalk(b, (t) => [x0 + (x1 - x0) * t / l, z0 + (z1 - z0) * t / l], l, w, y); } if (lv) return line(b, x0, z0, x1, z1, w, y, base); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.3); for (let i = 0; i < n; i++) if (b.rand() < 0.68) line(b, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, x0 + (x1 - x0) * (i + 0.9) / n, z0 + (z1 - z0) * (i + 0.9) / n, w * (0.6 + b.rand() * 0.6), y, base); };
  seg(-FA, -FB, FA, -FB); seg(-FA, FB, FA, FB); seg(-FA, -FB, -FA, FB); seg(FA, -FB, FA, FB); seg(0, -FB, 0, FB);
  if (lv) { arc(b, 0, 0, R.circle, 0, Math.PI * 2, w, y, base, 96);   /* 96 lados no círculo e 28 na meia-lua (pedido da frente de nitidez): com a imagem nítida, 32 e 10 mostravam os cantos */ b.flat(circlePoly(0, 0, real ? 0.3 : 0.25, 8), y, base); } else if (real) chalk(b, (t) => [Math.cos(t / R.circle) * R.circle, Math.sin(t / R.circle) * R.circle], Math.PI * 2 * R.circle, w * 0.9, y); else { const n = 18; for (let i = 0; i < n; i++) if (b.rand() < 0.65) arc(b, 0, 0, R.circle, i / n * 6.283, (i + 0.9) / n * 6.283, w * 0.8, y, base, 2); }
  for (const s of [-1, 1]) {
    seg(s * FA, -bz, s * bx, -bz); seg(s * FA, bz, s * bx, bz); seg(s * bx, -bz, s * bx, bz);
    if (lv) { seg(s * FA, -sz, s * sx, -sz); seg(s * FA, sz, s * sx, sz); seg(s * sx, -sz, s * sx, sz); const m = s > 0 ? Math.PI : 0; arc(b, s * px, 0, R.arc.r, m - R.arc.a, m + R.arc.a, w, y, base, 28); b.flat(circlePoly(s * px, 0, real ? 0.22 : 0.2, 8), y, base);
      if (real) for (const q of [-1, 1]) { const a0 = s > 0 ? (q > 0 ? Math.PI : Math.PI / 2) : q > 0 ? -Math.PI / 2 : 0; arc(b, s * FA, q * FB, R.corner, a0, a0 + Math.PI / 2, w * 0.8, y, base, 5); } }   // quarto de círculo do escanteio
  }
  b.head = b.bucket('flat').p.length / 3; o.after?.();
}
