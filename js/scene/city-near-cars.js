// Cidade de perto: veículos. Os mesmos desenhos servem ao trânsito (instanciado, cor de cada um) e ao que está estacionado.
// Frente em +x, centro em (0, 0). `c` e `t`: cor e tipo da pintura (T.PAINT no trânsito, cor pronta no resto).
import { T, col, tone } from './city-mesh.js';

const RUB = '#1d2124', HUB = '#c9ced1', INK = '#2a2f33', GLASS = '#22343d', LAMP = '#fff1c4', TAIL = '#c4301f', CHROME = '#d5d9da';
const SPIN = 40;   // roda: gira no shader do trânsito (o uv leva o eixo: x e altura)

/** Roda de verdade: pneu, face e calota raiada. s: lado (+1 ou -1 em z). */
export function wheel(m, x, z, r, w = 0.2, spin = false, seg = 9) {
  const s = Math.sign(z) || 1, o = z + s * w / 2, i = z - s * w / 2, rub = col(RUB), hub = col(HUB), n0 = m.n;
  for (let k = 0; k < seg; k++) {
    const a = k / seg * 6.2832, b = (k + 1) / seg * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), q = r * 0.62;
    m.quad(x + ca * r, r + sa * r, i, x + cb * r, r + sb * r, i, x + cb * r, r + sb * r, o, x + ca * r, r + sa * r, o, rub, 1);
    m.quad(x + ca * q, r + sa * q, o, x + cb * q, r + sb * q, o, x + cb * r, r + sb * r, o, x + ca * r, r + sa * r, o, rub, 1.5);
    m.tri(x + ca * q, r + sa * q, o + s * 0.012, x + cb * q, r + sb * q, o + s * 0.012, x, r, o + s * 0.03, hub, k % 3 ? 1 : 0.42);
  }
  if (spin) for (let k = n0; k < m.n; k++) { m.C[k * 4 + 3] = SPIN; m.U[k * 2] = x; m.U[k * 2 + 1] = r; }
}
/** Tronco de caixa: base (y0) e topo (y1) com recuos diferentes na frente e atrás. */
function hull(m, xa, xb, y0, y1, w0, w1, fa, fb, c, t, top = c, tt = t) {
  c = col(c); top = col(top); const a = w0 / 2, b = w1 / 2, A = xa + fa, B = xb - fb;
  m.quad(xa, y0, a, xb, y0, a, B, y1, b, A, y1, b, c, 0.9, 1, t); m.quad(xb, y0, -a, xa, y0, -a, A, y1, -b, B, y1, -b, c, 0.9, 1, t); m.quad(xb, y0, a, xb, y0, -a, B, y1, -b, B, y1, b, c, 0.9, 1, t); m.quad(xa, y0, -a, xa, y0, a, A, y1, b, A, y1, -b, c, 0.9, 1, t);
  m.quad(A, y1, b, B, y1, b, B, y1, -b, A, y1, -b, top, 1, 1, tt);
}
/** Vidros em volta da cabine, um tico para fora da lataria. */
function glass(m, xa, xb, y0, y1, w0, w1, fa, fb, posts, pane = T.PANE) {
  const g = col(GLASS), e = 0.012, h = y1 - y0, P = (k) => [xa + fa * k, xb - fb * k, (w0 + (w1 - w0) * k) / 2 + e], lo = P(0.12), hi = P(0.9), a = y0 + h * 0.12, b = y0 + h * 0.9;
  const n = posts.length - 1; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const p = (L, u) => L[0] + 0.1 + (L[1] - L[0] - 0.2) * u, u0 = posts[i] + 0.025, u1 = posts[i + 1] - 0.025, q = [p(lo, u0), p(lo, u1), p(hi, u1), p(hi, u0)]; if (s > 0) m.quad(q[0], a, lo[2], q[1], a, lo[2], q[2], b, hi[2], q[3], b, hi[2], g, 1, 1, pane, 7, 0, 8, 1); else m.quad(q[1], a, -lo[2], q[0], a, -lo[2], q[3], b, -hi[2], q[2], b, -hi[2], g, 1, 1, pane, 7, 0, 8, 1); }
  const f = 0.86; m.quad(lo[1] + e, a, lo[2] * f, lo[1] + e, a, -lo[2] * f, hi[1] + e, b, -hi[2] * f, hi[1] + e, b, hi[2] * f, g, 1, 1, pane, 7, 0, 8, 1); m.quad(lo[0] - e, a, -lo[2] * f, lo[0] - e, a, lo[2] * f, hi[0] - e, b, hi[2] * f, hi[0] - e, b, -hi[2] * f, g, 1, 1, pane, 7, 0, 8, 1);
}
function ends(m, xf, xb, y, w, h = 0.16) {   // faróis, lanternas, para-choques e placas
  for (const s of [-1, 1]) { m.box(xf, y, s * (w / 2 - 0.24), 0.05, h, 0.34, LAMP); m.box(xb, y, s * (w / 2 - 0.2), 0.05, h, 0.26, TAIL); }
  m.box(xf, y - 0.02, 0, 0.04, h * 0.8, w - 0.96, INK); for (const [x, d] of [[xf + 0.02, 1], [xb - 0.02, -1]]) { m.box(x, 0.24, 0, 0.14, 0.17, w + 0.02, '#3a4045'); m.box(x + d * 0.08, 0.27, 0, 0.02, 0.12, 0.42, '#d9dcd8'); }
}
const seams = (m, xs, y0, y1, z) => { for (const x of xs) for (const s of [-1, 1]) { m.box(x, y0, s * z, 0.025, y1 - y0, 0.012, '#23282c'); m.box(x - 0.14, y1 - 0.12, s * (z + 0.012), 0.14, 0.035, 0.02, CHROME); } };

export const CARS = {
  /** Hatch popular. */
  hatch(m, c, t, spin) { hull(m, -1.52, 1.55, 0.26, 0.74, 1.46, 1.42, 0.04, 0.05, c, t); hull(m, -1.5, 1.5, 0.74, 0.92, 1.42, 1.34, 0.02, 0.34, c, t); hull(m, -1.42, 0.86, 0.9, 1.42, 1.34, 1.06, 0.26, 0.62, c, t); glass(m, -1.42, 0.86, 0.9, 1.42, 1.34, 1.06, 0.26, 0.62, [0, 0.3, 0.64, 1]); ends(m, 1.55, -1.52, 0.56, 1.42); seams(m, [0.44, -0.34], 0.34, 0.88, 0.728); for (const s of [-1, 1]) m.box(0.62, 0.92, s * 0.74, 0.12, 0.1, 0.12, c, t); for (const x of [-0.95, 0.98]) for (const s of [-1, 1]) wheel(m, x, s * 0.66, 0.29, 0.18, spin); },
  /** Sedã. */
  sedan(m, c, t, spin) { hull(m, -1.8, 1.72, 0.26, 0.74, 1.48, 1.44, 0.05, 0.05, c, t); hull(m, -1.78, 1.68, 0.74, 0.9, 1.44, 1.38, 0.08, 0.22, c, t); hull(m, -1.2, 0.86, 0.88, 1.38, 1.34, 1.04, 0.5, 0.6, c, t); glass(m, -1.2, 0.86, 0.88, 1.38, 1.34, 1.04, 0.5, 0.6, [0, 0.46, 1]); ends(m, 1.72, -1.8, 0.58, 1.44); seams(m, [0.5, -0.3], 0.34, 0.86, 0.738); for (const s of [-1, 1]) m.box(0.62, 0.9, s * 0.76, 0.12, 0.1, 0.12, c, t); m.box(0.2, 1.4, -0.3, 0.02, 0.3, 0.02, INK); for (const x of [-1.08, 1.08]) for (const s of [-1, 1]) wheel(m, x, s * 0.67, 0.29, 0.18, spin); },
  /** Picapinha com carga na caçamba. */
  pickup(m, c, t, spin) { hull(m, -1.85, 1.7, 0.32, 0.86, 1.5, 1.46, 0.02, 0.05, c, t); hull(m, 0.5, 1.68, 0.86, 0.98, 1.44, 1.36, 0, 0.2, c, t); hull(m, -0.42, 0.92, 0.86, 1.46, 1.4, 1.1, 0.1, 0.52, c, t); glass(m, -0.42, 0.92, 0.9, 1.46, 1.4, 1.1, 0.1, 0.52, [0, 1]); m.box(-1.16, 0.87, 0, 1.24, 0.02, 1.24, '#2f3539'); for (const s of [-1, 1]) m.box(-1.14, 0.84, s * 0.7, 1.4, 0.14, 0.07, c, t); m.box(-1.83, 0.84, 0, 0.07, 0.14, 1.44, c, t); m.box(-0.9, 0.88, -0.22, 0.62, 0.34, 0.6, '#b98a58'); m.box(-1.46, 0.88, 0.2, 0.5, 0.26, 0.56, '#d8d2c2'); m.box(-0.85, 0.88, 0.42, 0.4, 0.42, 0.34, '#c9603f'); ends(m, 1.7, -1.85, 0.62, 1.46); seams(m, [0.52], 0.4, 0.94, 0.748); for (const x of [-1.15, 1.05]) for (const s of [-1, 1]) wheel(m, x, s * 0.69, 0.32, 0.2, spin); },
  /** Van de passeio, alta e de duas cores. */
  van(m, c, t, spin) { const w = '#ece7da'; hull(m, -1.78, 1.72, 0.3, 0.98, 1.58, 1.56, 0.02, 0.02, c, t); hull(m, -1.76, 1.72, 0.98, 1.72, 1.56, 1.34, 0.1, 0.34, w, 0); glass(m, -1.76, 1.72, 0.98, 1.68, 1.56, 1.34, 0.1, 0.34, [0, 0.24, 0.48, 0.74, 1]); m.box(-0.1, 1.72, 0, 2.6, 0.04, 1.0, w); m.box(0, 0.95, 0, 3.52, 0.05, 1.6, CHROME); ends(m, 1.73, -1.78, 0.6, 1.5, 0.2); seams(m, [0.92, -0.2, -0.9], 0.36, 0.92, 0.79); for (const x of [-1.05, 1.12]) for (const s of [-1, 1]) wheel(m, x, s * 0.72, 0.3, 0.19, spin); },
  /** Táxi: sedã com luminoso. */
  taxi(m, c, t, spin) { CARS.sedan(m, '#e9e5da', 0, spin); m.box(-0.12, 1.39, 0, 0.24, 0.15, 0.5, '#f2c14e'); for (const s of [-1, 1]) m.box(0.1, 0.6, s * 0.745, 1.9, 0.1, 0.01, '#2f6f9b'); },
};
/** Ônibus de linha, com itinerário, portas, faixas e passageiros. `route`: recorte do letreiro na folha de placas (ou nada). */
export function bus(m, c, t, spin, route) {
  const L = 7.7, w = 2.14, w2 = '#eee9dd'; hull(m, -L / 2, L / 2, 0.36, 1.18, w, w, 0.02, 0.03, c, t); hull(m, -L / 2, L / 2, 1.18, 2.72, w, w - 0.1, 0.05, 0.12, w2, 0, '#dcd8cd', 0); m.box(0, 1.12, 0, L + 0.03, 0.09, w + 0.03, c, t); glass(m, -L / 2, L / 2, 1.2, 2.42, w, w - 0.06, 0.05, 0.1, [0, 0.13, 0.26, 0.39, 0.52, 0.65, 0.78, 0.9, 1]);
  for (const x of [2.98, -0.4]) { m.box(x, 0.42, w / 2 + 0.012, 0.95, 1.86, 0.02, '#2b3338'); m.box(x, 0.48, w / 2 + 0.026, 0.05, 1.74, 0.01, CHROME); for (const s of [-1, 1]) m.panel(x + s * 0.23, 0.62, w / 2 + 0.028, 0.36, 1.5, GLASS, T.PANE, 7, 0, 8, 1); }
  m.box(L / 2 - 0.02, 2.36, 0, 0.12, 0.34, w - 0.3, '#14181a'); const x = L / 2 + 0.045; if (route) m.quad(x, 2.39, 0.8, x, 2.39, -0.8, x, 2.67, -0.8, x, 2.67, 0.8, col('#e2932b'), 1, 1, T.SIGN, ...route);
  for (const q of [-1.7, 0.9]) { m.box(q, 2.72, 0, 1.0, 0.14, 0.9, '#cfcabd'); m.box(q, 2.86, 0, 0.8, 0.03, 0.7, '#aeb3b3'); } for (const s of [-1, 1]) { m.box(L / 2 + 0.01, 0.6, s * 0.78, 0.05, 0.2, 0.36, LAMP); m.box(-L / 2 - 0.01, 0.7, s * 0.84, 0.05, 0.34, 0.2, TAIL); m.box(L / 2 + 0.2, 1.9, s * 1.12, 0.1, 0.36, 0.2, INK); }
  m.box(L / 2, 0.36, 0, 0.16, 0.2, w, '#3a4045'); m.box(-L / 2, 0.36, 0, 0.14, 0.2, w, '#3a4045'); for (const q of [-2.35, 2.05]) for (const s of [-1, 1]) wheel(m, q, s * 0.96, 0.43, 0.24, spin, 10);
}
/** Gente em duas rodas: rosto e roupa tomam a cor da instância no trânsito. */
function rider(m, x, y, lean, c, t, sk, helmet, foot) {
  const S = sk ? T.SKIN : 0, skin = sk ? [1, 1, 1] : '#a8714c'; const seg = (ax, ay, az, bx, by, bz, w, c2, tt) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2, q = w / 2; c2 = col(c2); for (const s of [1, -1]) m.quad(ax - nx, ay - ny, az + s * q, bx - nx, by - ny, bz + s * q, bx + nx, by + ny, bz + s * q, ax + nx, ay + ny, az + s * q, c2, 1, 1, tt); m.quad(ax + nx, ay + ny, az + q, bx + nx, by + ny, bz + q, bx + nx, by + ny, bz - q, ax + nx, ay + ny, az - q, c2, 1.05, 1.05, tt); m.quad(ax - nx, ay - ny, az - q, bx - nx, by - ny, bz - q, bx - nx, by - ny, bz + q, ax - nx, ay - ny, az + q, c2, 0.9, 0.9, tt); };
  const hx = x + lean * 0.5, hy = y + 0.56; seg(x, y, 0, hx, hy, 0, 0.32, c, t); seg(x - 0.02, y + 0.14, 0, hx, hy + 0.04, 0, 0.3, c, t);
  for (const s of [-1, 1]) { seg(hx, hy - 0.06, s * 0.21, x + lean * 0.5 + 0.2, y + 0.32, s * 0.27, 0.11, c, t); seg(x + lean * 0.5 + 0.2, y + 0.32, s * 0.27, foot.hand[0], foot.hand[1], s * 0.27, 0.09, skin, S); seg(x, y + 0.02, s * 0.12, foot.knee[0], foot.knee[1] + s * foot.d, s * 0.14, 0.16, '#33424f', 0); seg(foot.knee[0], foot.knee[1] + s * foot.d, s * 0.14, foot.foot[0], foot.foot[1] + s * foot.d, s * 0.14, 0.12, foot.bare ? skin : '#33424f', foot.bare ? S : 0); m.box(foot.foot[0] + 0.05, foot.foot[1] + s * foot.d - 0.06, s * 0.14, 0.24, 0.08, 0.1, '#23282c'); }
  if (helmet) { m.blob(hx + 0.05, hy + 0.25, 0, 0.18, 0.19, 0.17, tone(helmet, 0.8), helmet); m.box(hx + 0.17, hy + 0.2, 0, 0.08, 0.1, 0.24, '#1b2024'); } else { const n = m.n; m.blob(hx + 0.05, hy + 0.23, 0, 0.14, 0.17, 0.13, skin, skin); if (sk) for (let i = n; i < m.n; i++) m.C[i * 4 + 3] = T.SKIN; m.blob(hx + 0.02, hy + 0.32, 0, 0.16, 0.11, 0.155, '#1c1512', '#33261e'); }
}
/** Moto com baú de entrega. */
export function moto(m, c, t, sk, spin) { for (const x of [-0.6, 0.62]) { wheel(m, x, 0.045, 0.27, 0.09, spin, 9); wheel(m, x, -0.045, 0.27, 0.09, spin, 9); } m.box(0, 0.36, 0, 0.6, 0.26, 0.2, '#3a4045'); m.box(0.12, 0.6, 0, 0.52, 0.2, 0.26, c, t, c, 9, 9, 0.04); m.box(-0.36, 0.66, 0, 0.62, 0.1, 0.24, '#23282c'); m.box(-0.55, 0.5, 0, 0.42, 0.14, 0.12, c, t); m.box(0.5, 0.45, 0, 0.08, 0.5, 0.18, '#59626a'); m.box(0.5, 0.94, 0, 0.06, 0.05, 0.6, INK); m.box(0.62, 0.74, 0, 0.12, 0.16, 0.2, LAMP); m.box(-0.35, 0.28, 0.15, 0.7, 0.09, 0.09, CHROME); m.box(-0.78, 0.76, 0, 0.44, 0.4, 0.46, '#c8402f'); m.box(-0.78, 1.16, 0, 0.46, 0.04, 0.48, '#e9e5da'); rider(m, -0.2, 0.78, 0.36, '#4a5a68', 0, sk, '#e9e5da', { hand: [0.46, 0.98], knee: [0.24, 0.72], foot: [0.06, 0.36], d: 0 }); }
/** Bicicleta de feira, com cestinha. */
export function bike(m, c, t, sk, spin) { for (const x of [-0.5, 0.52]) { wheel(m, x, 0.018, 0.33, 0.035, spin, 11); wheel(m, x, -0.018, 0.33, 0.035, spin, 11); } const bar = (ax, ay, bx, by, w = 0.045) => { const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2, k = col('#b5463a'); for (const s of [1, -1]) m.quad(ax - nx, ay - ny, s * w / 2, bx - nx, by - ny, s * w / 2, bx + nx, by + ny, s * w / 2, ax + nx, ay + ny, s * w / 2, k); m.quad(ax + nx, ay + ny, w / 2, bx + nx, by + ny, w / 2, bx + nx, by + ny, -w / 2, ax + nx, ay + ny, -w / 2, k, 1.1); }; bar(-0.5, 0.33, -0.05, 0.3); bar(-0.05, 0.3, -0.18, 0.8); bar(-0.05, 0.3, 0.38, 0.78); bar(-0.18, 0.76, 0.38, 0.78); bar(0.52, 0.33, 0.36, 0.92); bar(-0.5, 0.33, -0.18, 0.72); m.box(-0.2, 0.82, 0, 0.26, 0.06, 0.16, INK); m.box(0.34, 0.94, 0, 0.05, 0.04, 0.5, INK); m.box(0.66, 0.72, 0, 0.3, 0.24, 0.34, '#c9a36a', T.SLAT, '#7d6340', 9, 0.07); m.box(-0.6, 0.7, 0, 0.34, 0.04, 0.16, '#59626a'); rider(m, -0.2, 0.88, 0.3, c, t, sk, null, { hand: [0.32, 0.98], knee: [0.16, 0.76], foot: [0, 0.36], d: 0.09, bare: true }); }
/** Carroça de burro, carregada de leite e capim. */
export function cart(m, c, t, sk, spin) {
  const W = '#9a7348', B = '#6d5a48'; for (const s of [-1, 1]) wheel(m, -0.9, s * 0.72, 0.52, 0.1, spin, 12); m.box(-0.9, 0.56, 0, 1.9, 0.1, 1.24, W); for (const s of [-1, 1]) { m.box(-0.9, 0.66, s * 0.6, 1.9, 0.3, 0.05, W, T.SLAT, W, 9, 0.15); m.box(0.75, 0.66, s * 0.34, 1.9, 0.06, 0.06, '#7d5c38'); } m.box(-1.83, 0.66, 0, 0.05, 0.3, 1.2, W); m.blob(-1.35, 0.95, 0.05, 0.5, 0.36, 0.52, '#7d8a3a', '#c3b85a', 0.15); for (const z of [-0.3, 0.3]) { m.cyl(-0.6, 0.66, z, 0.17, 0.17, 0.42, '#c3c8ca', 8); m.cyl(-0.6, 1.08, z, 0.11, 0.09, 0.1, '#aeb4b7', 7); }
  // o burro
  m.box(1.35, 0.72, 0, 1.12, 0.5, 0.44, B, 0, tone(B, 1.15), 9, 9, 0.05); m.quad(1.7, 1.0, 0.13, 2.02, 1.36, 0.1, 1.86, 1.52, 0.1, 1.5, 1.22, 0.13, col(B), 1); m.quad(2.02, 1.36, -0.1, 1.7, 1.0, -0.13, 1.5, 1.22, -0.13, 1.86, 1.52, -0.1, col(B), 1); m.quad(1.5, 1.22, 0.13, 1.86, 1.52, 0.1, 1.86, 1.52, -0.1, 1.5, 1.22, -0.13, col('#3f3328'), 1); m.box(2.08, 1.24, 0, 0.42, 0.22, 0.2, tone(B, 1.1)); m.box(2.28, 1.22, 0, 0.12, 0.18, 0.19, '#d8cdb8'); for (const s of [-1, 1]) m.box(1.9, 1.46, s * 0.09, 0.07, 0.3, 0.05, B); for (const x of [0.92, 1.8]) for (const s of [-1, 1]) m.box(x, 0, s * 0.15, 0.13, 0.76, 0.12, tone(B, 0.8)); m.box(0.76, 0.6, 0, 0.06, 0.5, 0.07, '#3f3328'); m.box(1.35, 1.22, 0, 0.5, 0.05, 0.48, '#a5432f');
  rider(m, -0.12, 0.72, 0.2, c, t, sk, null, { hand: [0.42, 1.0], knee: [0.36, 0.84], foot: [0.42, 0.42], d: 0 }); m.cyl(-0.0, 1.62, 0, 0.34, 0.3, 0.03, '#d9c48a', 9); m.cyl(-0.0, 1.64, 0, 0.17, 0.13, 0.14, '#d9c48a', 8);
}
export const FLEET = ['hatch', 'sedan', 'hatch', 'pickup', 'hatch', 'sedan', 'van', 'hatch', 'taxi', 'sedan'];
