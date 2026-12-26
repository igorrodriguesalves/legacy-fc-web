// Gramado (ou terrão), marcação de cal e, no desenho com pista, o atletismo em volta.
import { roundRect, circlePoly, rectPoly } from './geo.js';
import { FIELD } from './layout.js';
import { line, arc } from './props.js';

const { a: FA, b: FB } = FIELD;
const G = [null, ['#8f9f4a', '#87984a'], ['#74a844', '#69a03f'], ['#68ab43', '#579b3a'], ['#5fae45', '#4c9a3b'], ['#5ab548', '#449c3d'], ['#57b64a', '#3f9b3e']], ROUND = [null, '#93a552', '#7da64c', '#b9b09c', '#4a8f3b', '#3f7f38', '#3f7f38'];
/**
 * o.around: [meia largura, meia profundidade, raio, cor] do piso em volta do campo.
 * O gramado entra primeiro na malha 'flat' e termina em `b.head`: de perto, stadium-near.js pula esse trecho e mostra o de stadium-turf.js. `b.bald`: manchas de terra [x, z, rx, rz], as mesmas nas duas versões.
 */
export function pitchField(b, lv, o = {}) {
  b.bald = [];
  if (lv === 0) {
    const J = (P, k) => P.map(([x, z]) => [x + (b.rand() - 0.5) * k, z + (b.rand() - 0.5) * k]); b.flat(J(roundRect(0, 0, 39, 27.5, 5, 5), 1.5), 0.03, '#a3904f'); b.flat(J(roundRect(0, 0, 35.5, 24.4, 3.5, 5), 1.3), 0.055, '#c08d58');
    for (let i = 0; i < 26; i++) b.patch((b.rand() - 0.5) * 30, (b.rand() - 0.5) * 19, 0.8 + b.rand() * 2.2, 0.075 + i * 0.0012, ['#cb9a64', '#b5824e', '#c6935c', '#ad7b49'][i % 4], 1.6);
    for (let i = 0; i < 30; i++) { const e = i % 2, x = e ? (b.rand() - 0.5) * 34 : (b.rand() < 0.5 ? -1 : 1) * (12 + b.rand() * 5), z = e ? (b.rand() < 0.5 ? -1 : 1) * (8 + b.rand() * 4) : (b.rand() - 0.5) * 20; b.patch(x, z, 0.5 + b.rand() * 1.3, 0.11 + i * 0.001, ['#8f9a4c', '#9ba353', '#7f9145'][i % 3], 1.5); }
    b.patch(6.5, -3.4, 1.7, 0.15, '#8a6a48', 1.7, 12); b.patch(6.5, -3.4, 1.3, 0.16, '#8fb0b8', 1.7, 12); b.patch(-9, 5, 0.9, 0.155, '#8fb0b8', 1.8, 11);
  } else {
    const [aw, ad, ar, ac] = o.around || [18.3, 12.9, 4, ROUND[lv]]; o.after = () => { b.flat(roundRect(0, 0, aw * 2, ad * 2, ar, 6), 0.03, ac);
    if (o.track) { const [w, d, r, k] = o.track, q = (m) => roundRect(0, 0, (w - m) * 2, (d - m) * 2, r - m, 8); b.ring(q(0), q(k), 0.05, '#b5533c'); for (let i = 0; i <= 4; i++) { const m = i * k / 4; b.ring(q(Math.max(0, m - 0.04)), q(m + 0.04), 0.062, '#f0dccb'); } b.flat(q(k), 0.04, '#76a648'); } };
    const n = lv === 1 ? 8 : 16; b.flat(rectPoly(0, 0, FA * 2 + 1.6, FB * 2 + 1.4), 0.045, G[lv][1]);
    for (let i = 0; i < n; i++) { const x0 = -FA + i * 2 * FA / n; b.flat([[x0, -FB - 0.7], [x0 + 2 * FA / n, -FB - 0.7], [x0 + 2 * FA / n, FB + 0.7], [x0, FB + 0.7]], 0.06, G[lv][i % 2]); }
    if (lv === 1) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.patch(s * (14.4 - i * 1.3), (b.rand() - 0.5) * 2, 1.7 - i * 0.25, 0.075 + i * 0.002, '#bb9560'); for (let i = 0; i < 9; i++) { const x = (b.rand() - 0.5) * 20, z = (b.rand() - 0.5) * 14, r = 0.5 + b.rand() * 1.1; b.patch(x, z, r, 0.085 + i * 0.001, i % 2 ? '#b0a05a' : '#a7985a', 1.5); b.bald.push([x, z, r * 1.6, r * 1.1]); } }
    if (lv === 2) { for (const s of [-1, 1]) b.patch(s * 15, 0, 1.2, 0.08, '#a79a58'); b.patch(0, 0, 0.9, 0.078, '#93a552', 1.4); }
  }
  const w = lv < 2 ? 0.17 : 0.2, y = 0.13 + (lv ? 0 : 0.05), base = lv === 0 ? '#e0cfae' : lv === 1 ? '#eeefd8' : '#f7faf0';
  const seg = (x0, z0, x1, z1) => { if (lv) return line(b, x0, z0, x1, z1, w, y, base); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.3); for (let i = 0; i < n; i++) if (b.rand() < 0.68) line(b, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, x0 + (x1 - x0) * (i + 0.9) / n, z0 + (z1 - z0) * (i + 0.9) / n, w * (0.6 + b.rand() * 0.6), y, base); };
  seg(-FA, -FB, FA, -FB); seg(-FA, FB, FA, FB); seg(-FA, -FB, -FA, FB); seg(FA, -FB, FA, FB); seg(0, -FB, 0, FB);
  if (lv) { arc(b, 0, 0, 2.9, 0, Math.PI * 2, w, y, base, 32); b.flat(circlePoly(0, 0, 0.25, 8), y, base); } else for (let i = 0; i < 18; i++) if (b.rand() < 0.65) arc(b, 0, 0, 2.9, i / 18 * 6.283, (i + 0.9) / 18 * 6.283, w * 0.8, y, base, 2);
  for (const s of [-1, 1]) {
    seg(s * FA, -6, s * (FA - 4.9), -6); seg(s * FA, 6, s * (FA - 4.9), 6); seg(s * (FA - 4.9), -6, s * (FA - 4.9), 6);
    if (lv) { seg(s * FA, -3.3, s * (FA - 1.8), -3.3); seg(s * FA, 3.3, s * (FA - 1.8), 3.3); seg(s * (FA - 1.8), -3.3, s * (FA - 1.8), 3.3); const m = s > 0 ? Math.PI : 0; arc(b, s * (FA - 3.4), 0, 2.7, m - 0.98, m + 0.98, w, y, base, 10); b.flat(circlePoly(s * (FA - 3.4), 0, 0.2, 8), y, base); }
  }
  b.head = b.bucket('flat').p.length / 3; o.after?.();
}
