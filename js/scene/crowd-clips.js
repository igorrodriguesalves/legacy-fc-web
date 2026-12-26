// Biblioteca de movimentos da arquibancada: cada gesto é uma função de u (0 a 1), assada numa textura que o shader da torcida lê (crowd-mass.js).
// Uma pessoa mistura dois gestos por vez, cada uma com fase, velocidade e lado próprios; quem escolhe o gesto é crowd-brain.js.
//
// Medidas em metros de um adulto de 1,90; frente +z, lado esquerdo do corpo +x. Tudo é escrito para o lado esquerdo e o espelho sai de graça.
//   L(x, y, z, fora) e R(...)  leva a mão ao ponto (x positivo = para o lado daquele braço); `fora`: 0 cotovelo para baixo, 1 cotovelo aberto
//   T(frente, lado, giro)      tronco, em graus        H(baixo, lado, inclina)  cabeça, em graus
//   G(quadrilE, joelhoE, quadrilD, joelhoD)  pernas    crouch(k)  flexiona as duas      sit(k)  sentado, 0 a 1
//   root(y, x, giro)           corpo inteiro           mouth(k)  boca aberta, 0 a 1
import * as THREE from './three.js';

export const FRAMES = 40, ROWS = 6;
const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, D = Math.PI / 180, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
/** Sobe de 0 a 1 entre a e b. */
const up = (u, a, b) => sm((u - a) / (b - a));
/** Morro: sobe em a, fica, desce em b (com rampas de largura r). */
const hump = (u, a, b, r = 0.12) => up(u, a, a + r) * (1 - up(u, b - r, b));
const w = (u, k = 1, p = 0) => S(TAU * (k * u + p));
/** Pulo: no ar em 72% do ciclo, agachando para pegar impulso no resto. */
const hop = (u) => { const a = 0.14, b = 0.86; if (u < a || u > b) { const t = (u > b ? u - b : u + 1 - b) / (1 - b + a); return -0.34 * S(t * Math.PI); } const t = (u - a) / (b - a); return 4 * t * (1 - t); };

export const ITEM = { none: 0, phone: 1, radio: 2, cup: 3, bag: 4, scarf: 5, shirt: 6, pop: 7, cone: 8, flag: 9 };
const SHO = [0.225, 1.39, 0], L1 = 0.27, L2 = 0.32;
/** Mão no ponto: devolve [levanta, abre, torce, dobra] do braço, em radianos. */
export function reach(x, y, z, out = 0.35) {
  let dx = x - SHO[0], dy = y - SHO[1], dz = z - SHO[2], l = Math.hypot(dx, dy, dz) || 1e-3; const m = L1 + L2 - 0.004; if (l > m) { const k = m / l; dx *= k; dy *= k; dz *= k; l = m; } if (l < 0.09) { const k = 0.09 / l; dx *= k; dy *= k; dz *= k; l = 0.09; }
  const nx = dx / l, ny = dy / l, nz = dz / l; let px = lerp(0.15, 1, out), py = lerp(-1, -0.25, out), pz = lerp(-0.45, -0.2, out); const q = px * nx + py * ny + pz * nz; px -= q * nx; py -= q * ny; pz -= q * nz; const pl = Math.hypot(px, py, pz) || 1;
  const a = cl((L1 * L1 - L2 * L2 + l * l) / (2 * l), -L1, L1), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)) / pl, ex = nx * a + px * h, ey = ny * a + py * h, ez = nz * a + pz * h;
  const ux = ex / L1, uy = ey / L1, uz = ez / L1, roll = Math.asin(cl(ux, -1, 1)); let pitch = Math.atan2(uz, -uy); if (pitch < -Math.PI * 0.62) pitch += TAU;
  const vx = (dx - ex) / L2, vy = (dy - ey) / L2, vz = (dz - ez) / L2, cp = C(pitch), sp = S(pitch), y1 = vy * cp - vz * sp, z1 = vy * sp + vz * cp, cr = C(roll), sr = S(roll), x2 = vx * cr + y1 * sr, y2 = -vx * sr + y1 * cr;
  return [pitch, roll, Math.atan2(-x2, z1), Math.acos(cl(-y2, -1, 1))];
}

/** Estado de um quadro. Cada gesto começa com o corpo em pé, braços caídos. */
class Pose {
  reset() { this.c = new Float32Array(24); this.L(0.27, 0.81, 0.05); this.R(0.27, 0.81, 0.05); return this; }
  L(x, y, z, o) { this.c.set(reach(x, y, z, o), 0); return this; } R(x, y, z, o) { this.c.set(reach(x, y, z, o), 4); return this; } both(x, y, z, o) { this.L(x, y, z, o); return this.R(x, y, z, o); }
  T(p = 0, r = 0, y = 0) { this.c[12] += p * D; this.c[13] += r * D; this.c[14] += y * D; return this; } H(p = 0, y = 0, r = 0) { this.c[15] += p * D; this.c[20] += y * D; this.c[21] += r * D; return this; }
  G(a = 0, b = 0, c = 0, d = 0) { this.c[8] += a * D; this.c[9] += b * D; this.c[10] += c * D; this.c[11] += d * D; return this; }
  root(y = 0, x = 0, yaw = 0) { this.c[16] += y; this.c[17] += x; this.c[18] += yaw * D; return this; } mouth(k) { this.c[22] = cl(k); return this; }
  crouch(k) { k = Math.max(0, k); this.G(k, k * 2, k, k * 2); this.c[16] -= 0.88 * (1 - C(k * D)); return this; }
  sit(k = 1, open = 0) { this.c[19] = k; this.G(84 * k + open, 80 * k, 84 * k + open, 80 * k); return this; }
  /** Passada: a perna da frente pisa, a de trás dobra. k: amplitude em graus. */
  step(u, k, lift = 1) { const a = w(u) * k, b = 30 * lift; return this.G(a, 6 + b * Math.max(0, C(TAU * u)), -a, 6 + b * Math.max(0, -C(TAU * u))); }
  /** Pulinho no lugar: h em metros. */
  hop(u, h, tuck = 16) { const y = hop(u); if (y < 0) return this.crouch(-y * 46); this.root(y * h); return this.G(tuck * y * 0.5, tuck * y * 1.7, tuck * y * 0.7, tuck * y * 2.1); }
  /** Dança das pernas de quem está em pé e não para. */
  sway(u, k = 1, n = 1) { return this.root(0, 0.03 * k * w(u, n)).T(0, 2.4 * k * w(u, n), 0).G(0, 5 * Math.max(0, w(u, n)), 0, 5 * Math.max(0, -w(u, n))); }
}

const F = {};
/** clip(nome, { dur | beats, once, item, sit, amp }, função) */
const clip = (name, o, fn) => { F[name] = { ...o, fn }; };

// ---------- Em pé, vendo o jogo ----------
clip('idle', { dur: 6.5 }, (p, u) => p.sway(u).both(0.27, 0.81, 0.05 + 0.02 * w(u, 2)).H(4 + 3 * w(u, 2), 22 * w(u) + 8 * w(u, 3)).T(1.5 + w(u, 2)));
clip('hips', { dur: 7 }, (p, u) => p.sway(u, 1.3).both(0.2, 0.98, 0.06, 0.95).T(2 + 1.5 * w(u, 2), 0, 4 * w(u)).H(3 + 3 * w(u, 3), 20 * w(u, 1, 0.1)));
clip('hip-one', { dur: 6 }, (p, u) => p.sway(u, 1.6).L(0.2, 0.98, 0.05, 0.95).R(0.27, 0.82, 0.04 + 0.03 * w(u, 2)).T(1, 3, 0).H(2, 18 * w(u, 1, 0.3), -4));
clip('cross', { dur: 7.5 }, (p, u) => p.sway(u, 0.7).L(-0.09, 1.17, 0.18, 0.4).R(-0.1, 1.12, 0.22, 0.4).T(-2 + 1.2 * w(u, 2)).H(5 + 4 * w(u, 2, 0.2), 16 * w(u), 3 * w(u, 1, 0.4)));
clip('pockets', { dur: 5.6 }, (p, u) => p.both(0.19, 0.88, 0.1, 0.8).T(-1 + 3 * w(u, 2)).root(0.012 * Math.max(0, w(u, 2))).H(6, 14 * w(u)).G(2 * w(u, 2), 2, 2 * w(u, 2), 2));
clip('behind', { dur: 8 }, (p, u) => p.sway(u, 0.6).both(0.06, 0.93, -0.16, 0.7).T(-3).H(2 + 3 * w(u, 2), 20 * w(u)));
clip('chin', { dur: 7 }, (p, u) => p.sway(u, 0.6).L(-0.12, 1.13, 0.2, 0.35).R(0.02, 1.5, 0.19, 0.15).T(3).H(6 + 3 * w(u, 2), 10 * w(u), 5));
clip('radio', { dur: 6, item: ITEM.radio }, (p, u) => p.sway(u, 0.6).R(0.19, 1.66, 0.05, 0.75).L(-0.06, 1.12, 0.2, 0.4).T(3 + 1.5 * w(u, 2), -2).H(7 + 3 * w(u, 3), -8 + 12 * w(u), -13));
clip('film', { dur: 8, item: ITEM.phone }, (p, u) => p.sway(u, 0.4).R(0.02, 1.7, 0.42, 0.4).L(0.06, 1.64, 0.4, 0.4).T(-2, 0, 16 * w(u)).H(-3));
clip('film-up', { dur: 6, item: ITEM.phone }, (p, u) => p.sway(u, 0.5).R(0.14, 1.94, 0.2, 0.3).L(0.2, 1.0, 0.1, 0.8).T(-3, 0, 12 * w(u)).H(-20));
clip('text', { dur: 6, item: ITEM.phone }, (p, u) => p.sway(u, 0.5).R(0.03, 1.22, 0.27, 0.2).L(0.05 + 0.01 * w(u, 9), 1.2, 0.25, 0.2).T(4).H(32 - 26 * hump(u, 0.62, 0.86), 6 * w(u)));
clip('drink', { dur: 5, item: ITEM.cup }, (p, u) => { const k = hump(u, 0.35, 0.75, 0.16); p.sway(u, 0.8).R(lerp(0.16, 0.03, k), lerp(1.12, 1.56, k), lerp(0.28, 0.2, k), 0.3 + 0.4 * k).H(lerp(3, -20, k), 14 * w(u) * (1 - k)).T(lerp(1, -5, k)); });
clip('eat', { dur: 4, item: ITEM.bag }, (p, u) => { const k = 0.5 - 0.5 * w(u * 2, 1, 0.25), e = u < 0.5 ? k : k * 0.9; p.sway(u, 0.5).R(0.02, 1.14, 0.27, 0.2).L(lerp(0.0, 0.03, e), lerp(1.2, 1.55, e), lerp(0.28, 0.17, e), 0.5).H(6 + 4 * w(u, 4), 12 * w(u)).mouth(0.35 * up(e, 0.75, 1)); });
clip('talk', { dur: 4.4 }, (p, u) => { const g = w(u, 3); p.sway(u, 0.8).root(0, 0.04, 34).T(2, 4, 8).L(0.24, 1.16 + 0.12 * g, 0.3 + 0.05 * w(u, 2), 0.35).R(0.2, 0.98, 0.06, 0.9).H(2 + 4 * w(u, 3), 22 + 8 * w(u), 4 * w(u, 2)).mouth(0.28 + 0.28 * w(u, 7)); });
clip('listen', { dur: 5 }, (p, u) => p.sway(u, 0.7).root(0, 0.03, 26).L(-0.08, 1.14, 0.19, 0.4).R(-0.1, 1.1, 0.22, 0.4).T(1, 5, 6).H(4 + 6 * Math.max(0, w(u, 3)), 28, 8));
clip('point', { dur: 3.6 }, (p, u) => { const k = hump(u, 0.08, 0.92, 0.12); p.sway(u, 0.6).L(lerp(0.27, 0.2, k), lerp(0.85, 1.42 + 0.03 * w(u, 5), k), lerp(0.06, 0.6, k)).R(0.2, 0.98, 0.05, 0.9).T(5 * k, 0, -8 * k).H(2, -14 * k + 30 * hump(u, 0.55, 0.85), 0).mouth(0.4 * k * Math.max(0, w(u, 6))); });
clip('peek', { dur: 3.8 }, (p, u) => { const s = w(u); p.both(0.29, 0.86, 0.08).root(0.05 + 0.02 * w(u, 2), 0.06 * s).T(5, 9 * s).H(-8, 12 * s, -9 * s).G(0, 0, 0, 0); });
clip('watch', { dur: 3.2 }, (p, u) => { const k = hump(u, 0.12, 0.72); p.sway(u, 0.5).L(lerp(0.26, 0.02, k), lerp(0.84, 1.22, k), lerp(0.06, 0.27, k), 0.55).H(lerp(3, 30, k), 6 * k).T(3 * k); });
clip('scratch', { dur: 3 }, (p, u) => { const k = hump(u, 0.05, 0.85); p.sway(u, 0.5).R(lerp(0.26, 0.09, k), lerp(0.84, 1.82 + 0.015 * w(u, 9), k), lerp(0.05, -0.02, k), 0.8).H(5 * k, 0, 7 * k); });
clip('lean', { dur: 7 }, (p, u) => p.both(0.2, 1.08, 0.4, 0.75).T(24 + 2 * w(u, 2), 0, 4 * w(u)).G(8, 4, -6, 14).root(-0.02).H(-18 + 3 * w(u, 2), 18 * w(u, 1, 0.2)));
clip('lean-chin', { dur: 6 }, (p, u) => p.L(0.02, 1.4, 0.3, 0.4).R(0.1, 1.06, 0.4, 0.8).T(22).G(10, 6, -8, 18).root(-0.02).H(-12, 14 * w(u), 6));
clip('cling', { dur: 2.6 }, (p, u) => p.L(0.26, 1.66, 0.34, 0.5).R(0.24, 1.58, 0.34, 0.5).T(9 + 7 * w(u, 2)).H(-10, 16 * w(u)).G(6, 8, -4, 12).mouth(0.5 * Math.max(0, w(u, 4))));
clip('shake-fence', { dur: 0.62 }, (p, u) => p.L(0.27, 1.62, 0.3 + 0.07 * w(u), 0.5).R(0.27, 1.62, 0.3 + 0.07 * w(u), 0.5).T(6 + 13 * w(u, 1, 0.1)).H(-14).root(0.03 * Math.max(0, w(u))).G(10, 14, -6, 18).mouth(1));
clip('couple', { dur: 7 }, (p, u) => p.sway(u, 0.8).root(0, 0.07, 8).L(0.6, 1.36, -0.03, 0.7).R(0.2, 0.96, 0.05, 0.9).T(0, 3).H(3, 10 + 14 * w(u), 7));
clip('couple-in', { dur: 7 }, (p, u) => p.sway(u, 0.8).root(0, 0.09, 12).L(0.34, 1.06, 0.16, 0.5).R(-0.12, 1.14, 0.22, 0.4).T(1, 7).H(4, 4 + 14 * w(u), 15));
clip('shoulders', { dur: 5 }, (p, u) => p.sway(u, 0.7).both(0.13, 1.3, 0.2, 0.75).T(4).H(9, 10 * w(u)));
clip('shoulders-hop', { beats: 1 }, (p, u) => p.hop(u, 0.13, 8).both(0.13, 1.3, 0.2, 0.75).T(3).H(2).mouth(0.9));
clip('umbrella', { dur: 6 }, (p, u) => p.sway(u, 0.4).R(0.08, 1.3, 0.24, 0.25).L(0.26, 0.83, 0.05).H(3, 16 * w(u)));
clip('umbrella-hop', { beats: 1 }, (p, u) => p.hop(u, 0.12, 8).R(0.08, 1.34, 0.24, 0.25).L(0.3, 1.88, 0.1).H(-6).mouth(0.9));
clip('fan', { dur: 1.4 }, (p, u) => p.R(0.1, 1.45 + 0.02 * w(u, 4), 0.3 + 0.05 * w(u, 4), 0.4).L(0.2, 0.98, 0.05, 0.95).T(-4).H(-6, 8 * w(u)));
clip('shade', { dur: 4.4 }, (p, u) => p.sway(u, 0.5).R(0.05, 1.76, 0.2, 0.85).L(0.2, 0.98, 0.05, 0.95).T(4, 0, 22 * w(u)).H(0, 26 * w(u)));
clip('stretch', { dur: 3.4 }, (p, u) => { const k = hump(u, 0.1, 0.85, 0.2); p.both(lerp(0.27, 0.2, k), lerp(0.82, 1.97, k), lerp(0.05, -0.06, k), 0.6 * k).T(-9 * k, 6 * w(u) * k).H(-14 * k).root(0.03 * k).mouth(0.9 * hump(u, 0.35, 0.7)); });

// ---------- Sentado ----------
clip('sit', { dur: 6.5, sit: 1 }, (p, u) => p.sit().both(0.13, 0.97, 0.36, 0.5).T(5 + 2 * w(u, 2), 0, 4 * w(u)).H(-2, 22 * w(u) + 6 * w(u, 3)));
clip('sit-lean', { dur: 6, sit: 1 }, (p, u) => p.sit(1, 0).both(0.05, 1.05, 0.46, 0.55).T(30 + 2 * w(u, 2)).H(-26, 18 * w(u)));
clip('sit-back', { dur: 7, sit: 1 }, (p, u) => p.sit().both(0.3, 0.93, -0.28, 0.4).T(-15 + 1.5 * w(u, 2)).H(12, 20 * w(u)).G(-6, -22, 4, -10));
clip('sit-cross', { dur: 7, sit: 1 }, (p, u) => p.sit().L(-0.09, 1.16, 0.18, 0.4).R(-0.1, 1.11, 0.22, 0.4).T(-6 + w(u, 2)).H(8, 18 * w(u), 3).G(0, 0, 14, -4));
clip('sit-chin', { dur: 6.5, sit: 1 }, (p, u) => p.sit().R(0.02, 1.49, 0.18, 0.2).L(-0.02, 1.02, 0.3, 0.5).T(20).H(-14, 14 * w(u), 6));
clip('sit-radio', { dur: 6, sit: 1, item: ITEM.radio }, (p, u) => p.sit().R(0.19, 1.66, 0.05, 0.75).L(0.12, 0.98, 0.34, 0.5).T(6 + 2 * w(u, 2), -3).H(2 + 3 * w(u, 3), 14 * w(u), -13));
clip('sit-eat', { dur: 4, sit: 1, item: ITEM.bag }, (p, u) => { const e = 0.5 - 0.5 * w(u * 2, 1, 0.25); p.sit().R(0.0, 1.1, 0.3, 0.3).L(lerp(0.0, 0.03, e), lerp(1.17, 1.55, e), lerp(0.3, 0.17, e), 0.5).T(4).H(2 + 4 * w(u, 4), 14 * w(u)).mouth(0.35 * up(e, 0.75, 1)); });
clip('sit-drink', { dur: 5, sit: 1, item: ITEM.cup }, (p, u) => { const k = hump(u, 0.35, 0.75, 0.16); p.sit().R(lerp(0.12, 0.03, k), lerp(1.03, 1.56, k), lerp(0.34, 0.2, k), 0.3 + 0.4 * k).L(0.13, 0.97, 0.36, 0.5).T(lerp(5, -5, k)).H(lerp(0, -20, k), 14 * w(u) * (1 - k)); });
clip('sit-talk', { dur: 4.4, sit: 1 }, (p, u) => { const g = w(u, 3); p.sit().root(0, 0, 14).T(4, 6, 22).L(0.22, 1.2 + 0.12 * g, 0.32, 0.4).R(0.13, 0.97, 0.36, 0.5).H(0, 34 + 8 * w(u), 5).mouth(0.28 + 0.28 * w(u, 7)); });
clip('sit-listen', { dur: 5, sit: 1 }, (p, u) => p.sit().root(0, 0, 10).both(0.1, 0.98, 0.36, 0.5).T(3, 8, 14).H(3 + 6 * Math.max(0, w(u, 3)), 34, 8));
clip('sit-text', { dur: 6, sit: 1, item: ITEM.phone }, (p, u) => p.sit().R(0.03, 1.16, 0.32, 0.3).L(0.05 + 0.01 * w(u, 9), 1.14, 0.3, 0.3).T(12).H(26 - 28 * hump(u, 0.62, 0.86)));
clip('sit-tap', { dur: 1.6, sit: 1 }, (p, u) => p.sit().both(0.02, 1.05, 0.33, 0.6).T(16).H(-12, 8 * w(u)).G(2 * w(u, 4), 0, 0, 0));
clip('sit-clap', { beats: 1, sit: 1 }, (p, u) => { const k = Math.pow(Math.abs(w(u, 0.5, 0.25)), 0.7); p.sit().both(0.03 + 0.13 * (1 - k), 1.28, 0.34, 0.4).T(6 + 1.5 * k).H(0).mouth(0.5); });
clip('sit-fan', { dur: 1.4, sit: 1 }, (p, u) => p.sit().R(0.1, 1.45 + 0.02 * w(u, 4), 0.3 + 0.05 * w(u, 4), 0.4).L(0.14, 0.97, 0.34, 0.5).T(-6).H(-6, 8 * w(u)));
clip('sit-legs', { dur: 2, sit: 1 }, (p, u) => p.sit().both(0.22, 0.92, 0.02, 0.6).T(4 + 2 * w(u)).H(0, 16 * w(u)).G(0, 24 * w(u), 0, -24 * w(u)));
clip('sit-chair', { dur: 8, sit: 1 }, (p, u) => p.sit().L(0.3, 1.02, 0.24, 0.6).R(0.3, 1.02, 0.24, 0.6).T(-20 + w(u, 2)).H(17, 18 * w(u)).G(-8, -40, -4, -34));
clip('ride', { dur: 5, sit: 1 }, (p, u) => p.sit(1, -26).both(0.1, 1.02, 0.26, 0.5).T(4 + 2 * w(u, 2)).H(4, 22 * w(u)).G(0, 34, 0, 34));
clip('ride-hop', { beats: 1, sit: 1 }, (p, u) => p.sit(1, -26).root(Math.max(0, hop(u)) * 0.13).both(0.3, 1.9, 0.1).H(-8).G(0, 34, 0, 34).mouth(1));

// ---------- O lance cresce ----------
clip('edge', { dur: 1.9, sit: 1 }, (p, u) => p.sit(0.8).both(0.06, 1.12, 0.34, 0.6).T(27 + 2 * w(u, 2)).H(-24, 6 * w(u)).mouth(0.25));
clip('rise', { dur: 1.7 }, (p, u) => p.crouch(13 + 2 * w(u, 2)).both(0.24, 1.18 + 0.03 * w(u, 3), 0.32, 0.5).T(13).H(-12, 8 * w(u)).mouth(0.45));
clip('rise-arms', { dur: 1.5 }, (p, u) => p.crouch(9 + 3 * w(u, 2)).both(0.34, 1.6 + 0.04 * w(u, 3), 0.26, 0.5).T(9).H(-12).root(0.01 * w(u, 2)).mouth(0.7));
clip('nails', { dur: 2.4 }, (p, u) => p.sway(u, 0.8).R(0.02, 1.53 + 0.006 * w(u, 8), 0.17, 0.2).L(-0.1, 1.14, 0.2, 0.4).T(8 + 2 * w(u, 2)).H(8, 8 * w(u)).crouch(3));
clip('nails-both', { dur: 2 }, (p, u) => p.both(0.03, 1.53 + 0.006 * w(u, 8), 0.17, 0.15).T(10 + 3 * w(u)).H(6, 6 * w(u)).crouch(6 + 2 * w(u, 2)));
clip('pray', { dur: 3 }, (p, u) => p.both(0.012, 1.4 + 0.02 * w(u), 0.26, 0.45).T(8 + 4 * w(u)).H(16 + 4 * w(u)).crouch(4).mouth(0.15 + 0.15 * w(u, 5)));
clip('pray-up', { dur: 2.6 }, (p, u) => p.both(0.03, 1.8 + 0.04 * w(u, 2), 0.24, 0.4).T(-7).H(-24).mouth(0.3 + 0.3 * w(u, 3)));
clip('cover', { dur: 3.4 }, (p, u) => { const k = hump(u, 0.55, 0.85, 0.08); p.both(0.05 + 0.07 * k, 1.63 - 0.05 * k, 0.16, 0.55).T(12 - 5 * k).H(16 - 20 * k).crouch(8); });
clip('away', { dur: 3.2 }, (p, u) => p.root(0, 0, 176 + 6 * w(u)).both(0.07, 1.82, -0.02, 0.95).T(9 + 2 * w(u, 2)).H(17).crouch(5));
clip('squat', { dur: 3 }, (p, u) => p.crouch(62).both(0.07, 1.8, 0.02, 0.9).T(24 + 2 * w(u, 2)).H(8));
clip('hold', { dur: 3.4 }, (p, u) => p.sway(u, 0.7).both(0.08, 1.84, -0.01, 0.95).T(-3 + 2 * w(u, 2)).H(1, 8 * w(u)).mouth(0.3));
clip('neck', { dur: 4 }, (p, u) => p.sway(u, 0.7).both(0.05, 1.57, -0.13, 0.9).T(-6).H(-15 + 4 * w(u), 7 * w(u)));
clip('clutch', { dur: 2 }, (p, u) => p.root(0, 0.1, 14).L(0.44, 1.16, 0.16, 0.4).R(-0.24, 1.2, 0.3, 0.3).T(8, 7).H(-4, -6, 8).crouch(7 + 2 * w(u, 3)).mouth(0.3));

// ---------- Bola parada: atrapalhar o batedor, ou não respirar ----------
clip('jeer', { dur: 0.84 }, (p, u) => { const s = w(u); p.L(0.3 + 0.24 * s, 1.92 - 0.05 * Math.abs(s), 0.14, 0.45).R(0.3 + 0.24 * s, 1.92 - 0.05 * Math.abs(s), 0.14, 0.45).root(0.03 * Math.abs(w(u, 2)), 0.03 * w(u)).T(2, 3 * w(u)).H(-9).mouth(1); });
clip('jeer-cross', { dur: 0.7 }, (p, u) => { const k = 0.5 + 0.5 * w(u); p.both(lerp(-0.12, 0.5, k), 1.86, 0.2, 0.5).T(3).H(-9).root(0.02 * k).mouth(0.95); });
clip('jeer-flap', { dur: 0.6 }, (p, u) => p.both(0.3, 1.5 + 0.2 * w(u), 0.44 - 0.06 * w(u), 0.5).T(9 + 3 * w(u)).H(-10).crouch(4).mouth(0.9));
clip('jeer-jump', { dur: 0.5 }, (p, u) => p.hop(u, 0.18, 12).L(0.44, 1.84, 0.1, 0.5).R(0.3, 1.9, 0.2, 0.4).T(0, 6 * w(u)).H(-9).mouth(1));
clip('linked', { dur: 3.2 }, (p, u) => p.root(0, 0.025 * w(u)).both(0.6, 1.38, -0.03, 0.7).T(5 + 1.5 * w(u, 2), 2 * w(u)).H(6 + 3 * w(u, 2), 5 * w(u)).crouch(5).mouth(0.12));
clip('tiptoe', { dur: 0.75, once: 1 }, (p, u) => { const k = up(u, 0, 0.6); p.crouch(12 * hump(u, 0, 0.35, 0.12)).root(0.07 * k).both(lerp(0.2, 0.34, k), lerp(1.2, 1.62, k), lerp(0.24, 0.26, k), 0.5).T(lerp(10, 4, k)).H(-12 * k).mouth(0.25 + 0.6 * k); });
clip('keeper-cheer', { dur: 0.9 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 2); p.hop((u * 2) % 1, 0.1, 6).both(0.26, 1.7 + 0.14 * k, 0.34 - 0.1 * k, 0.45).T(6 - 4 * k).H(-10).mouth(1); });

// ---------- Gol ----------
// A mão começa a subir antes da saída do chão. O tronco absorve a chegada e o queixo acompanha o grito.
function lift(p, u, height, chant) {
  const k = 0.5 - 0.5 * C(TAU * (u + 0.07)), load = Math.max(0, -hop(u)) / 0.34;
  p.hop(u, height, chant ? 12 : 16).both(0.27 + k * 0.09, lerp(chant ? 1.54 : 1.32, 1.96, k), 0.31 - 0.22 * k, 0.4)
    .T(7 * load - 4 * k).H(-5 - 8 * k).mouth(0.56 + 0.44 * k);
}
clip('jump', { dur: 0.56 }, (p, u) => lift(p, u, 0.3, false));
clip('jump-fist', { dur: 1.12 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 1); p.hop((u * 2) % 1, 0.27).L(lerp(0.22, 0.24, k), lerp(1.5, 1.97, k), lerp(0.24, 0.1, k), 0.4).R(lerp(0.24, 0.22, k), lerp(1.97, 1.5, k), lerp(0.1, 0.24, k), 0.4).T(2, 5 * w(u)).H(-10).mouth(1); });
clip('jump-turn', { dur: 2.4 }, (p, u) => p.hop((u * 4) % 1, 0.26).root(0, 0, 360 * u).both(0.38, 1.88, 0.02, 0.5).H(-14).mouth(1));
clip('jump-tuck', { dur: 0.72 }, (p, u) => { p.hop(u, 0.42, 60); const y = Math.max(0, hop(u)); p.both(0.26, lerp(1.25, 1.95, y), 0.16, 0.5).T(6 * y).H(-8).mouth(1); });
clip('roar', { dur: 1.5 }, (p, u) => p.crouch(11 + 2 * w(u, 4)).both(0.4, 1.04 + 0.03 * w(u, 5), 0.2, 0.7).T(-9 + 3 * w(u, 2), 0, 14 * w(u)).H(-16, 6 * w(u, 3)).mouth(1));
clip('roar-up', { dur: 1.3 }, (p, u) => p.crouch(6 + 3 * w(u, 3)).both(0.4, 1.78 + 0.04 * w(u, 4), 0.1, 0.8).T(-10 + 2 * w(u, 2)).H(-20, 8 * w(u)).mouth(1));
clip('hug', { dur: 0.94 }, (p, u) => p.hop(u, 0.1, 8).root(0, 0.17, 62 + 6 * w(u)).L(0.12, 1.36, 0.4, 0.55).R(0.08, 1.3, 0.4, 0.5).T(6, 3 * w(u)).H(-6, -14, 11).mouth(0.9));
clip('hug-swing', { dur: 1.9 }, (p, u) => p.sway(u, 2, 2).root(0, 0.17, 62 + 16 * w(u, 2)).L(0.1, 1.4, 0.38, 0.6).R(0.06, 1.26, 0.4, 0.5).T(4, 7 * w(u, 2)).H(8, -18, 14).mouth(0.5));
clip('hug-lift', { dur: 1.6 }, (p, u) => p.crouch(9).root(0, 0.17, 64).both(0.1, 1.12, 0.38, 0.6).T(-13 + 4 * w(u)).H(-10, -12, 8).mouth(1));
clip('spin-shirt', { dur: 0.52, item: ITEM.shirt }, (p, u) => p.hop(u, 0.12, 8).R(0.2 + 0.06 * w(u), 1.95, 0.02 + 0.06 * w(u, 1, 0.25), 0.4).L(0.3, 1.3, 0.24, 0.7).T(-3, 3 * w(u)).H(-10).mouth(1));
clip('run-spot', { dur: 0.46 }, (p, u) => p.step(u, 34, 2.4).root(0.05 * Math.abs(w(u))).both(0.34, 1.86, 0.1, 0.5).T(7).H(-14).mouth(1));
clip('knees', { dur: 2.2 }, (p, u) => p.root(-0.42).G(6, 92, 6, 92).both(0.42, 1.72 + 0.05 * w(u, 2), 0.1, 0.6).T(-13 + 4 * w(u, 2)).H(-20).mouth(1));
clip('sky', { dur: 2.4 }, (p, u) => p.sway(u, 1).both(0.13, 1.96, 0.1 + 0.02 * w(u, 2), 0.3).T(-10).H(-30).mouth(0.4));
clip('plane', { dur: 1.7 }, (p, u) => p.sway(u, 2).both(0.8, 1.42, 0.02, 0.6).T(9, 18 * w(u), 8 * w(u, 1, 0.2)).H(-12).step(u * 3 % 1, 14).mouth(0.8));
clip('faint', { dur: 2.6 }, (p, u) => p.crouch(5).L(0.5, 1.4, -0.12, 0.6).R(0.07, 1.78, 0.12, 0.9).T(-20 + 4 * w(u), 6 * w(u)).H(-20, 10 * w(u)).mouth(0.8));
clip('scarf-hop', { dur: 0.56, item: ITEM.scarf }, (p, u) => p.hop(u, 0.24).both(0.42, 1.9, 0.06, 0.4).H(-10).mouth(1));

// ---------- Quase ----------
clip('ooh', { dur: 1.7, once: 1 }, (p, u) => { const a = up(u, 0.02, 0.16), b = up(u, 0.2, 0.4); p.both(lerp(lerp(0.27, 0.36, a), 0.08, b), lerp(lerp(0.9, 1.8, a), 1.84, b), lerp(lerp(0.06, 0.24, a), 0, b), lerp(0.4, 0.95, b)).T(lerp(6, -13, b) + 7 * up(u, 0.6, 1)).H(lerp(-8, -20, b) + 24 * up(u, 0.6, 1)).crouch(15 * hump(u, 0, 0.5, 0.2)).mouth(1 - 0.7 * up(u, 0.55, 1)); });
clip('facepalm', { dur: 2.1, once: 1 }, (p, u) => { const k = up(u, 0.05, 0.22), s = S(TAU * u * 4) * (1 - u); p.R(lerp(0.27, 0.03, k), lerp(0.9, 1.68, k), lerp(0.1, 0.16, k), 0.6).L(0.2, 0.98, 0.05, 0.95).T(lerp(-5, 12, k)).H(lerp(-8, 24, k), 11 * s); });
clip('slap', { dur: 1.3, once: 1 }, (p, u) => { const a = hump(u, 0, 0.36, 0.14), b = hump(u, 0.26, 0.7, 0.1); p.R(0.24, lerp(0.9, 1.6, a) - 0.05 * b, lerp(0.08, 0.2, a) + 0.1 * b, 0.4).L(0.25, 0.86, 0.1).T(-6 * a + 22 * b, 0, 18 * b).H(-8 * a + 14 * b, 20 * b).crouch(12 * b).mouth(1 - u); });
clip('kick-air', { dur: 1.2, once: 1 }, (p, u) => { const a = hump(u, 0, 0.32, 0.14), b = hump(u, 0.24, 0.62, 0.12); p.G(-22 * a + 52 * b, 40 * a + 4 * b, 4, 8).both(0.36, 1.0 + 0.2 * b, 0.04 + 0.1 * b, 0.6).T(5 * a - 9 * b).H(4).mouth(0.8 * (1 - u)); });
clip('spin-away', { dur: 2.8, once: 1 }, (p, u) => { const k = hump(u, 0.02, 0.98, 0.2); p.root(0, 0, 178 * k).both(lerp(0.27, 0.07, k), lerp(0.9, 1.83, k), lerp(0.08, -0.01, k), 0.95).T(8 * k).H(12 * k).G(10 * w(u, 2) * k, 8, -10 * w(u, 2) * k, 8); });
clip('slump', { dur: 2.2, once: 1, sit: 1 }, (p, u) => { const k = up(u, 0.12, 0.42), h = up(u, 0.4, 0.7); p.sit(k).both(lerp(lerp(0.34, 0.16, k), 0.05, h), lerp(lerp(1.7, 1.0, k), 1.58, h), lerp(lerp(0.1, 0.34, k), 0.2, h), 0.5).T(lerp(-6, 30, up(u, 0.2, 0.6))).H(lerp(-14, 12, h)).mouth(1 - k); });
clip('phew', { dur: 2.2, once: 1 }, (p, u) => { const k = hump(u, 0.05, 0.75, 0.16); p.R(lerp(0.26, lerp(-0.1, 0.16, up(u, 0.25, 0.6)), k), lerp(0.86, 1.76, k), lerp(0.06, 0.17, k), 0.85).L(0.2, 0.98, 0.05, 0.95).T(-6 * k + 6 * up(u, 0.6, 1)).H(-5).mouth(0.6 * hump(u, 0.5, 0.95)); });

// ---------- Contra o juiz, contra o time ----------
clip('boo', { dur: 0.95 }, (p, u) => p.R(0.2, 1.3 + 0.15 * w(u), 0.56, 0.5).L(0.2, 0.98, 0.06, 0.95).T(12 + 3 * w(u)).H(-10, 6 * w(u)).crouch(4).mouth(0.9));
clip('thumbs-down', { dur: 1.5 }, (p, u) => p.both(0.24, 1.28 + 0.09 * w(u, 2), 0.52, 0.8).T(9).H(-6, 10 * w(u)).mouth(0.85));
clip('point-ref', { dur: 0.86 }, (p, u) => { const k = 0.5 + 0.5 * w(u); p.R(0.14, 1.48, lerp(0.36, 0.6, k), 0.35).L(0.3, 0.92, -0.05, 0.6).T(9 + 9 * k, 0, 13).H(-9 - 3 * k, -8).G(16, 8, -12, 10).mouth(0.5 + 0.5 * k); });
clip('fist', { dur: 0.6 }, (p, u) => p.R(0.24, 1.74 + 0.05 * w(u), 0.26 + 0.05 * w(u, 1, 0.25), 0.5).L(0.2, 0.98, 0.05, 0.95).T(8 + 2 * w(u)).H(-9).mouth(0.9));
clip('megaphone', { dur: 1.8 }, (p, u) => { const k = 0.5 + 0.5 * w(u); p.both(0.075, 1.55, 0.21, 0.65).T(4 + 12 * k).H(-8 - 9 * k, 7 * w(u, 1, 0.3)).crouch(3).mouth(0.6 + 0.4 * k); });
clip('open-arms', { dur: 2.3 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 2); p.both(0.62, 1.16 + 0.14 * k, 0.28, 0.35).T(-3 + 5 * k, 0, 16 * w(u)).H(-7, 24 * w(u)).mouth(0.8); });
clip('glasses', { dur: 2.2 }, (p, u) => p.both(0.075, 1.67, 0.19, 0.9).T(13 + 3 * w(u, 2), 0, 8 * w(u)).H(-9, 8 * w(u)).mouth(0.7));
clip('whistle', { dur: 1.5 }, (p, u) => p.both(0.04, 1.56, 0.18, 0.75).T(2 + 7 * w(u)).H(-13));
clip('wave-off', { dur: 1.9 }, (p, u) => { const k = hump(u, 0.1, 0.6, 0.18); p.R(lerp(0.24, 0.3, k), lerp(0.98, 1.72, k), lerp(0.16, 0.16, k), 0.5).L(0.2, 0.98, 0.05, 0.95).root(0, 0, 32 * k).T(-5 * k).H(6 * k, 26 * k).mouth(0.7 * k); });

// ---------- Canto: no tempo da bateria ----------
clip('clap', { beats: 1 }, (p, u) => { const k = Math.pow(Math.abs(C(Math.PI * u)), 0.7); p.both(0.028 + 0.14 * (1 - k), 1.33 + 0.02 * k, 0.32, 0.45).T(3 + 2 * k).H(-2).crouch(4 * k).mouth(0.6); });
clip('clap-over', { beats: 1 }, (p, u) => { const k = Math.pow(Math.abs(C(Math.PI * u)), 0.7); p.both(0.03 + 0.24 * (1 - k), 1.93 - 0.05 * (1 - k), 0.12, 0.6).T(-2 + 2 * k).H(-10).root(0.02 * k).mouth(0.8); });
clip('clap-two', { beats: 4 }, (p, u) => { const b = u * 4, k = b < 2 ? Math.pow(Math.abs(C(Math.PI * b)), 0.7) : 0, h = up(b, 2, 2.4) * (1 - up(b, 3.5, 4)); p.both(lerp(0.028 + 0.14 * (1 - k), 0.36, h), lerp(1.36, 1.9, h), lerp(0.32, 0.12, h), 0.45).H(-4 - 6 * h).root(0.03 * h).crouch(4 * k).mouth(0.5 + 0.4 * h); });
clip('sing-arm', { beats: 2 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 1, 0.25); p.R(0.24, lerp(1.62, 1.86, k), lerp(0.5, 0.3, k), 0.3).L(0.2, 0.96, 0.08, 0.9).T(1 + 6 * (1 - k), 0, -9).H(-9).crouch(5 * (1 - k)).mouth(0.45 + 0.45 * w(u, 1, 0.1)); });
clip('sing-both', { beats: 2 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 1, 0.25); p.both(0.3, lerp(1.5, 1.9, k), lerp(0.48, 0.2, k), 0.4).T(5 * (1 - k)).H(-9).crouch(6 * (1 - k)).mouth(0.5 + 0.4 * k); });
clip('sing-point', { beats: 1 }, (p, u) => p.R(0.2, 1.94 - 0.07 * Math.abs(w(u, 0.5)), 0.12, 0.35).L(0.27, 0.86, 0.06).T(0, 2).H(-10).crouch(5 * Math.abs(w(u, 0.5))).mouth(0.8));
clip('sway-arms', { beats: 4 }, (p, u) => { const s = w(u); p.L(0.2 + 0.3 * s, 1.9 - 0.06 * Math.abs(s), 0.08, 0.4).R(0.2 - 0.3 * s, 1.9 - 0.06 * Math.abs(s), 0.08, 0.4).root(0, 0.05 * s).T(0, 9 * s).H(-6, 0, 6 * s).G(0, 8 * Math.max(0, s), 0, 8 * Math.max(0, -s)).mouth(0.6 + 0.2 * w(u, 2)); });
clip('jump-sync', { beats: 1 }, (p, u) => lift(p, u, 0.25, true));
clip('jump-sync-one', { beats: 1 }, (p, u) => p.hop(u, 0.22, 12).R(0.24, 1.94, 0.12, 0.35).L(0.3, 1.02, 0.14, 0.6).H(-8).mouth(0.85));
clip('jump-side', { beats: 4 }, (p, u) => { const s = w(u); p.hop((u * 4) % 1, 0.19, 12).root(0, 0.13 * s).both(0.52, 1.44, 0.04, 0.6).T(0, 6 * s).H(-8).mouth(0.85); });
clip('chain', { beats: 4 }, (p, u) => { const s = w(u); p.root(0.02 * Math.abs(w(u, 2)), 0.07 * s).both(0.6, 1.4, -0.04, 0.7).T(0, 7 * s).H(-7, 0, 5 * s).G(0, 7 * Math.max(0, s), 0, 7 * Math.max(0, -s)).mouth(0.6 + 0.3 * w(u, 2)); });
clip('chain-hop', { beats: 1 }, (p, u) => p.hop(u, 0.19, 12).both(0.6, 1.4, -0.04, 0.7).H(-8).mouth(0.9));
clip('scarf', { beats: 4, item: ITEM.scarf }, (p, u) => { const s = w(u); p.both(0.42, 1.88, 0.06, 0.4).root(0, 0.04 * s).T(0, 7 * s).H(-9, 0, 4 * s).mouth(0.6); });
clip('scarf-low', { dur: 5, item: ITEM.scarf }, (p, u) => p.sway(u).both(0.4, 1.42 + 0.02 * w(u, 2), 0.3, 0.5).T(-2).H(-3, 14 * w(u)).mouth(0.3 * Math.max(0, w(u, 2))));
clip('hands-wave', { beats: 4 }, (p, u) => { const k = 0.5 + 0.5 * w(u, 1, -0.25); p.both(0.3, lerp(1.2, 1.94, k), lerp(0.42, 0.06, k), 0.35).T(9 * (1 - k) - 5 * k).H(-12 * k).crouch(9 * (1 - k)).mouth(0.3 + 0.6 * k); });
clip('samba', { beats: 2 }, (p, u) => { const s = w(u); p.root(0.015 * Math.abs(w(u, 2)), 0.05 * s).L(0.32, 1.16 + 0.14 * s, 0.22, 0.6).R(0.32, 1.16 - 0.14 * s, 0.22, 0.6).T(4, -5 * s, 12 * s).H(-3, -9 * s, 4 * s).G(8 + 12 * s, 14 + 12 * s, 8 - 12 * s, 14 - 12 * s).mouth(0.5); });
clip('dance-up', { beats: 2 }, (p, u) => { const s = w(u); p.root(0.03 * Math.abs(s), 0.06 * s).L(0.34, 1.7 + 0.16 * s, 0.12, 0.7).R(0.34, 1.7 - 0.16 * s, 0.12, 0.7).T(0, 7 * s, 8 * s).H(-7, 0, 6 * s).G(4, 9 + 9 * s, 4, 9 - 9 * s).mouth(0.7); });

// ---------- Ola, aplauso, despedida ----------
clip('ola', { dur: 1.5, once: 1 }, (p, u) => { const a = up(u, 0.06, 0.36), b = 1 - up(u, 0.56, 0.92), k = a * b; p.both(lerp(0.27, 0.24, k), lerp(0.84, 1.97, k), lerp(0.12, 0.04, k) + 0.34 * k * (1 - k), 0.3).root(0.12 * hump(u, 0.24, 0.56, 0.12)).crouch(17 * hump(u, 0, 0.24, 0.1) + 8 * hump(u, 0.6, 0.95, 0.12)).T(10 * hump(u, 0, 0.26, 0.1) - 5 * k).H(-13 * k).mouth(k); });
clip('ola-sit', { dur: 1.9, once: 1, sit: 1 }, (p, u) => { const a = up(u, 0.08, 0.38), b = 1 - up(u, 0.56, 0.88), k = a * b; p.sit(1 - k).both(lerp(0.13, 0.24, k), lerp(0.97, 1.97, k), lerp(0.36, 0.05, k), 0.4).T(lerp(5, -5, k) + 24 * hump(u, 0.02, 0.32, 0.12) + 18 * hump(u, 0.58, 0.9, 0.12)).H(-12 * k).mouth(k); });
clip('applaud', { dur: 0.36 }, (p, u) => { const k = Math.pow(Math.abs(C(Math.PI * u)), 0.6); p.both(0.028 + 0.1 * (1 - k), 1.32, 0.31, 0.45).T(3).H(1 + k); });
clip('applaud-up', { dur: 0.42 }, (p, u) => { const k = Math.pow(Math.abs(C(Math.PI * u)), 0.6); p.both(0.03 + 0.13 * (1 - k), 1.78, 0.22, 0.55).T(-2).H(-6).mouth(0.5); });
clip('wave', { dur: 1.1 }, (p, u) => p.R(0.34 + 0.13 * w(u), 1.9 - 0.02 * Math.abs(w(u)), 0.1, 0.5).L(0.26, 0.86, 0.06).T(0, -3).H(-5, 6 * w(u)).mouth(0.5));
clip('heart', { beats: 2 }, (p, u) => { const k = Math.pow(Math.abs(C(Math.PI * u * 2)), 0.8); p.R(-0.05, 1.3, lerp(0.3, 0.14, k), 0.55).L(0.27, 0.86, 0.05).T(-3).H(-7).mouth(0.55); });
clip('flag-wave', { beats: 2, item: ITEM.flag }, (p, u) => p.R(0.3 + 0.2 * w(u), 1.86 - 0.05 * Math.abs(w(u)), 0.16, 0.45).L(0.26, 0.84, 0.05).T(0, -4 * w(u)).H(-7, 8 * w(u)).root(0.02 * Math.abs(w(u))).mouth(0.6));
clip('hail', { dur: 1.3 }, (p, u) => p.L(0.32 + 0.05 * w(u, 2), 1.92, 0.12, 0.4).R(0.25, 0.92, 0.12).T(0, 5, 14).H(-3, 26).mouth(0.7 * Math.max(0, w(u, 2))));
clip('cloth', { dur: 2.4 }, (p, u) => p.L(0.24, 1.9 + 0.05 * w(u), 0.12, 0.35).R(0.24, 1.9 + 0.05 * w(u, 1, 0.3), 0.12, 0.35).T(-2).H(-14).mouth(0.4));

// ---------- Depois da pancada ----------
clip('down', { dur: 5.5 }, (p, u) => p.sway(u, 0.6).both(0.2, 0.98, 0.05, 0.95).T(9 + w(u, 2)).H(27 + 3 * w(u, 2), 7 * w(u)));
clip('shake-head', { dur: 3 }, (p, u) => p.sway(u, 0.6).both(0.26, 0.82, 0.05).T(6).H(13, 25 * w(u, 2) * (0.6 + 0.4 * w(u))));
clip('stare', { dur: 6 }, (p, u) => p.both(0.05, 1.58, -0.13, 0.95).T(-7 + w(u)).H(-25 + 3 * w(u, 2), 7 * w(u)));
clip('sit-sad', { dur: 5, sit: 1 }, (p, u) => p.sit().both(0.055, 1.57, 0.19, 0.4).T(33 + 2 * w(u)).H(10, 5 * w(u)));
clip('sit-down', { dur: 6, sit: 1 }, (p, u) => p.sit().both(0.12, 0.9, 0.44, 0.4).T(28 + w(u, 2)).H(26 + 3 * w(u)));
clip('sit-hold', { dur: 4, sit: 1 }, (p, u) => p.sit().both(0.08, 1.83, 0, 0.95).T(14 + 2 * w(u, 2)).H(7, 8 * w(u)));
clip('wipe', { dur: 2.6 }, (p, u) => p.R(0.03 + 0.05 * w(u, 2), 1.67, 0.16, 0.8).L(0.26, 0.82, 0.05).T(9).H(18));
clip('shoulder-pat', { dur: 1.6 }, (p, u) => p.root(0, 0.05, 28).L(0.52, 1.32 + 0.05 * Math.max(0, w(u, 2)), 0.1, 0.5).R(0.24, 0.86, 0.05).T(3, 5).H(9, 24, 5));

// ---------- Andando ----------
clip('walk', { dur: 1.06 }, (p, u) => { const s = w(u); p.step(u, 23).L(0.25, 0.85 + 0.03 * Math.abs(s), 0.05 - 0.2 * s, 0.2).R(0.25, 0.85 + 0.03 * Math.abs(s), 0.05 + 0.2 * s, 0.2).root(-0.02 + 0.025 * Math.abs(C(TAU * u))).T(3, 0, -5 * s).H(1); });
clip('walk-side', { dur: 1.0 }, (p, u) => { const s = w(u); p.step(u, 17).root(-0.02 + 0.02 * Math.abs(C(TAU * u)), 0, 76).L(0.2, 1.06, 0.2 - 0.05 * s, 0.4).R(0.2, 1.06, 0.2 + 0.05 * s, 0.4).T(5).H(9, 10 * s); });
clip('sad-walk', { dur: 1.3 }, (p, u) => { const s = w(u); p.step(u, 18).both(0.19, 0.88, 0.1, 0.8).root(-0.02).T(9, 0, -4 * s).H(24, 6 * s); });
clip('climb', { dur: 0.95 }, (p, u) => { const s = w(u); p.G(24 + 22 * s, 34 + 26 * s, 24 - 22 * s, 34 - 26 * s).root(-0.03).L(0.24, 0.94, 0.08 - 0.14 * s, 0.3).R(0.24, 0.94, 0.08 + 0.14 * s, 0.3).T(14, 0, -5 * s).H(-4); });
clip('descend', { dur: 0.86 }, (p, u) => { const s = w(u); p.G(9 + 20 * s, 22 + 18 * s, 9 - 20 * s, 22 - 18 * s).root(-0.02).L(0.3, 0.94, 0.06 - 0.1 * s, 0.5).R(0.3, 0.94, 0.06 + 0.1 * s, 0.5).T(-3, 0, -5 * s).H(18); });
clip('run', { dur: 0.58 }, (p, u) => { const s = w(u); p.step(u, 42, 2.6).root(0.05 * Math.abs(s)).L(0.2, 1.16, 0.2 - 0.3 * s, 0.3).R(0.2, 1.16, 0.2 + 0.3 * s, 0.3).T(13, 0, -9 * s).H(-6); });
clip('run-arms', { dur: 0.5 }, (p, u) => { const s = w(u); p.step(u, 40, 2.4).root(0.05 * Math.abs(s)).both(0.38, 1.82, 0.06, 0.5).T(8, 5 * s).H(-14).mouth(1); });
clip('tray', { dur: 1.06 }, (p, u) => p.step(u, 21).both(0.2, 1.0, 0.36, 0.6).root(-0.02 + 0.02 * Math.abs(C(TAU * u))).T(-4).H(4, 14 * w(u)));
clip('tray-stairs', { dur: 1.1 }, (p, u) => { const s = w(u); p.G(20 + 20 * s, 30 + 24 * s, 20 - 20 * s, 30 - 24 * s).both(0.2, 1.0, 0.36, 0.6).root(-0.03).T(3).H(8, 10 * s); });
clip('tray-idle', { dur: 5 }, (p, u) => p.sway(u, 0.8).both(0.2, 1.0, 0.36, 0.6).T(-4).H(0, 26 * w(u)).mouth(0.4 * Math.max(0, w(u, 3))));
clip('sell', { dur: 2.4, item: ITEM.pop }, (p, u) => p.sway(u, 0.8).R(0.26, 1.92 + 0.02 * w(u, 2), 0.14, 0.4).L(0.2, 1.0, 0.36, 0.6).T(-4, 0, 12 * w(u)).H(-4, 22 * w(u)).mouth(0.45 + 0.45 * w(u, 2)));
clip('toss', { dur: 1.2, once: 1 }, (p, u) => { const a = hump(u, 0, 0.42, 0.16), b = hump(u, 0.34, 0.85, 0.1); p.L(0.2, 1.0, 0.36, 0.6).R(lerp(0.24, 0.3, b), 1.05 + 0.42 * a + 0.62 * b, lerp(0.3, 0.1, a) + 0.36 * b, 0.5).T(-7 * a + 6 * b, 0, -14 * a + 16 * b).H(-6).mouth(0.5); });
clip('push', { dur: 1.1 }, (p, u) => p.step(u, 20).both(0.2, 1.02, 0.44, 0.4).root(-0.03).T(13).H(-8));
clip('push-idle', { dur: 5 }, (p, u) => p.sway(u, 0.8).R(0.2, 1.02, 0.42, 0.4).L(0.2, 0.98, 0.05, 0.95).T(2).H(0, 28 * w(u)).mouth(0.4 * Math.max(0, w(u, 3))));
clip('hold-it', { dur: 0.9 }, (p, u) => p.crouch(11 + 5 * w(u, 2)).G(8, 0, -6, 0).root(0, 0.03 * w(u), 0).both(0.03, 0.9, 0.2, 0.4).T(15, 4 * w(u)).H(-9, 12 * w(u)).mouth(0.2));
clip('kid-jump', { dur: 0.6 }, (p, u) => p.hop(u, 0.36, 40).both(0.34, 1.9, 0.08, 0.5).H(-10).mouth(1));
clip('kid-spin', { dur: 1.6 }, (p, u) => p.step(u * 4 % 1, 16).root(0, 0, 360 * u).both(0.76, 1.44, 0, 0.6).T(0, 8).mouth(0.8));

// A arquibancada responde ao lance. Tudo aqui é amostrado uma vez ao montar a textura;
// as curvas das mãos incluem o preparo, o contato e o recuo. +x é a esquerda da pessoa.
clip('sit-sweep', { dur: 3.4, sit: 1 }, (p, u) => {
  const a = hump(u, .08, .76, .19), x = w(u, 1, .06);
  p.sit().L(.19, .98, .39).R(.22 + .24*x*a, 1.02 + .45*a, .36 + .12*a)
    .T(8 + 6*a, -3*a, 18*x*a).H(-6, 18*x*a).mouth(.5*a);
});
clip('sit-grip', { dur: 2.25, sit: 1 }, (p, u) => {
  const a = .5 - .5*C(TAU*u);
  p.sit().both(.19 - .14*a, 1.07 + .31*a, .35, .42).T(11 + 11*a).H(-6 - 10*a).mouth(.16*a);
});
clip('sit-drop', { dur: 2.6, sit: 1, once: 1 }, (p, u) => {
  const a = up(u, .08, .5), b = up(u, .42, .73);
  p.sit().L(.2, 1.3 - .31*a, .34).R(.2 - .15*b, 1.12 + .54*b, .38 - .2*b, .58)
    .T(3 + 21*a, 5*b).H(16*b, -9*w(u, 2)*b).mouth(.45*(1-a));
});
// Atrás da jogada, o corpo pede o passe e o braço aponta para o espaço vazio.
clip('send-wide', { dur: 1.45 }, (p, u) => {
  const a = hump(u, .03, .92, .23), b = hump(u, .2, .82, .26);
  p.L(.14, 1.23 + .08*a, .25).R(.2 + .39*b, 1.12 + .42*a, .31 + .19*a - .15*b)
    .crouch(6 + 4*a).T(4 + 8*a, -6*b, 18*b).H(-8, -22*b).mouth(.27 + .65*a);
});
clip('get-up', { dur: 1.42 }, (p, u) => {
  const a = .5 - .5*C(2*TAU*u), b = w(u);
  p.both(.29 + a*.08, 1.14 + .56*a, .38 - .1*a, .42)
    .crouch(13 - 9*a).T(11 - 10*a, 4*b).H(-7, 10*b).mouth(.37 + .56*a);
});
clip('peek-fingers', { dur: 2.8 }, (p, u) => {
  const a = hump(u, .22, .82, .18);
  p.L(.075, 1.66, .19, .76).R(.065 + .105*a, 1.66 - .13*a, .19, .68)
    .crouch(8).T(10 - 7*a, -6*a).H(7 - 15*a, 6*a).mouth(.28*a);
});
clip('chest-hold', { dur: 2.6 }, (p, u) => {
  const a = .5 - .5*C(TAU*u);
  p.R(-.04, 1.32 + .04*a, .19).L(.16, 1.1, .2, .72).T(4 + 4*a).H(-6, 6*w(u)).mouth(.27*a);
});
clip('catch-breath', { dur: 1.96, once: 1 }, (p, u) => {
  const up1 = up(u, .04, .28), down = up(u, .26, .72), k = up1 - down;
  p.both(.14 + .18*up1, 1.4 + .31*up1 - .78*down, .2 + .13*k)
    .T(-8*k + 15*down).H(-12*k + 8*down).crouch(7 + 10*down).mouth(.7*k);
});
clip('almost', { dur: 1.68, once: 1 }, (p, u) => {
  const a = up(u, .02, .19), b = up(u, .21, .4), c = up(u, .4, .76);
  p.both(.3 + .12*a - .27*b, 1.31 + .55*a - .17*b, .29 - .24*b, .55 + .37*b)
    .crouch(12*c).T(-9*a + 23*c).H(-13*a + 25*c, 13*w(u,3)*c).mouth(.9 - .7*c);
});
clip('appeal', { dur: 1.72 }, (p, u) => {
  const a = hump(u, .02, .9, .22), b = w(u, 2);
  p.R(.22, 1.21 + .68*a, .33 - .22*a).L(.2 + .23*a, 1.15 + .24*a, .28 + .12*a)
    .crouch(5).T(4 + 6*a, 5*b, -9*a).H(-7, 14*b).mouth(.25 + .64*a);
});
// Um retângulo com as duas mãos e a cobrança do telão.
clip('review', { dur: 2.1 }, (p, u) => {
  const a = up(u, .07, .28) - up(u, .53, .74), b = up(u, .3, .5) - up(u, .76, .98);
  p.both(.045 + .29*a, 1.71 - .42*b, .4, .51).T(6 + 4*b).H(-6, 6*w(u)).mouth(.7);
});
// Duas pessoas se viram juntas. De cada lado, a mão de fora vai ao meio da vaga.
clip('high-five', { dur: 1.32, once: 1 }, (p, u) => {
  const a = hump(u, .02, .97, .25), b = hump(u, .24, .63, .16);
  p.L(.14, 1.18 + .13*a, .16).R(.17 - .125*b, 1.09 + .67*a, .16 + .104*b, .54)
    .root(.045*b, .045*b, 55*a).T(4*b, 2*a).H(-6*a, 16*a).mouth(.75*a);
});
clip('badge', { dur: 1.82 }, (p, u) => {
  const beat = .5 - .5*C(TAU*3*u), a = .5 - .5*C(TAU*u);
  p.R(-.07, 1.31, .18 + .15*beat, .52).L(.28, 1.63 + .28*a, .23 - .14*a)
    .sway(u).T(-6*a, 0, -8*beat).H(-7, 7*w(u)).mouth(.53 + .42*a);
});
clip('punch-up', { dur: 1.18 }, (p, u) => {
  const a = .5 - .5*C(TAU*2*(u+.025)), b = w(u);
  p.hop((u*2)%1, .21, 15).L(.3, 1.36 + .21*b, .25, .7).R(.19 + .12*a, 1.19 + .77*a, .32 - .27*a)
    .T(10 - 13*a, 5*b, -12*b).H(-7 - 9*a).mouth(.62 + .38*a);
});
clip('bounce-call', { beats: 4 }, (p, u) => {
  const a = hump(u, .03, .9, .22), k = .5 - .5*C(TAU*4*u);
  p.both(.074 + .27*a, 1.55 + .34*a, .2 - .11*a, .68)
    .crouch(4 + 9*(1-a)).root(.06*k*a).T(14 - 19*a).H(-10, 12*w(u)).mouth(.58 + .4*k);
});
clip('clap-arc', { beats: 4 }, (p, u) => {
  const a = .5 - .5*C(TAU*u), k = Math.abs(S(4*Math.PI*u)), x = .115*w(u);
  p.L(.037 + .2*k + x, 1.32 + .56*a, .34 - .21*a, .56)
    .R(.037 + .2*k - x, 1.32 + .56*a, .34 - .21*a, .56)
    .root(0, .04*w(u)).crouch(7*k).T(3, 6*w(u)).H(-8).mouth(.62);
});
clip('scarf-roll', { beats: 4, item: ITEM.scarf }, (p, u) => {
  const tilt = w(u), y = 1.38 + .055*w(u, 2);
  p.L(.42, y + .13*tilt, .31, .58).R(.42, y - .13*tilt, .31, .58)
    .sway(u,1.2).T(0, 4*tilt).H(-7, 6*tilt).mouth(.65);
});
clip('ears', { dur: 2.14 }, (p, u) => {
  const a = hump(u, .1, .88, .28);
  p.both(.28 - .105*a, 1.18 + .46*a, .2 - .18*a, .91)
    .T(2 + 7*a, 4*w(u)).H(-7, 19*w(u)).mouth(.4 + .48*a);
});
clip('farewell', { dur: 2.63 }, (p, u) => {
  const a = w(u, 3);
  p.R(.28 + .18*a, 1.85 - .05*a*a, .14, .53).L(.02, 1.31, .18, .51)
    .sway(u).T(2, 3*w(u)).H(-4, 13*w(u)).mouth(.39);
});

// O susto anda pelo degrau. Quem se abaixou só levanta a cabeça depois de uma espiada.
clip('duck-peek', { dur: 2.36, once: 1 }, (p, u) => {
  const a = hump(u, .02, .96, .18), b = hump(u, .36, .69, .12), k = a - .45*b;
  p.crouch(47*k).both(.25 - .11*k, 1.12 + .64*k, .23 - .14*k + .78*k*(1-k), .39 + .56*k)
    .T(29*k, -6*b).H(9*k - 22*b, 25*b).mouth(.68*a);
});
// Um braço faz de telhado para o amigo, o outro pede calma.
clip('mind-head', { dur: 2.31, once: 1 }, (p, u) => {
  const a = hump(u, .03, .93, .2), b = hump(u, .34, .85, .16);
  p.L(.22 + .29*a, 1.11 + .55*a, .2 - .14*a, .4).R(.23, 1.05 + .39*b + .1*w(u, 3)*b, .22 + .29*b)
    .T(4*a, -6*a, 9*a).H(17*a, 34*a - 30*b).mouth(a);
});
// A prioridade é não derramar o refresco. Confere o copo antes de olhar para o gramado.
clip('save-cup', { dur: 2.54, once: 1, item: ITEM.cup }, (p, u) => {
  const a = hump(u, .04, .7, .17), b = hump(u, .59, .95, .14);
  p.R(.15, 1.11 + .71*a, .34 - .17*a + .44*a*(1-a)).L(.22 - .12*a, 1.03 + .66*a, .26 - .18*a + .88*a*(1-a), .38 + .56*a)
    .crouch(32*a).T(8*a, 6*a).H(-8*a + 28*b, -20*b).mouth(.7*a);
});
// Perde de vista quem correu e vira para o outro lado, atrasado.
clip('wrong-way', { dur: 2.68, once: 1 }, (p, u) => {
  const a = hump(u, .02, .48, .14), b = hump(u, .36, .98, .2), k = a - b;
  p.L(.19, 1.07 + .55*a, .22 + .28*a).R(.19, 1.07 + .55*b, .22 + .28*b)
    .root(0, .055*k, 20*k).T(10, -8*k, 23*k).H(-9, 28*k).mouth(.75*(a+b));
});
clip('binoculars', { dur: 2.81, once: 1 }, (p, u) => {
  const a = hump(u, .06, .97, .18), b = a*w(u, 1.45);
  p.both(.23 - .16*a, 1.07 + .64*a, .24 - .055*a + .48*a*(1-a), .58)
    .root(0, .046*b).T(14*a, 6*b, 20*b).H(-12*a, 19*b);
});
// O juiz do degrau tira o cartão imaginário do bolso. O vizinho garante que foi na bola.
clip('balcony-ref', { dur: 2.12, once: 1 }, (p, u) => {
  const a = hump(u, .03, .46, .15), b = hump(u, .28, .99, .16);
  p.R(.2 - .09*a, 1.09 + .21*a + .87*b, .27 - .09*a - .16*b + .78*b*(1-b), .43)
    .L(.2, .98 + .39*b, .14 + .39*b).T(5*a - 6*b, 0, 12*b).H(18*a, 15*b).mouth(b);
});
clip('all-ball', { dur: 2.22, once: 1 }, (p, u) => {
  const a = hump(u, .03, .62, .17), b = hump(u, .47, .99, .19);
  p.both(.24 - .1*a + .21*b, 1.21 - .16*a + .17*b, .19 + .22*a + .13*b, .54)
    .crouch(16*a).T(22*a - 7*b).H(-17*a, b*18*w(u, 4)).mouth(.87*(a+b));
});
// Desconta as expulsões nos dedos e, sem acreditar, leva as mãos à cabeça.
clip('lost-count', { dur: 2.44, once: 1 }, (p, u) => {
  const a = hump(u, .02, .64, .16), b = hump(u, .5, 1, .17);
  p.L(.18 - .08*a, 1.26 + .18*a + .54*b, .2 + .2*a - .12*b + .67*b*(1-b), .47)
    .R(.22 - .25*a + .075*w(u, 3)*a, 1.22 + .18*a + .58*b, .23 + .1*a - .15*b + .7*b*(1-b), .47)
    .T(8*a - 6*b).H(19*a - 9*b, 12*a + 10*w(u, 4)*b).mouth(.85*b);
});

// Do peito até acima da cabeça. Abre os cotovelos e leva o tecido para a frente ao passar pelo rosto.
function liftScarf(p, h, tilt) {
  const y = 1.34 + .57*h, z = .32 - .24*h + .56*h*(1-h);
  return p.L(.38, y + tilt, z, .58).R(.38, y - tilt, z, .58).T(8 - 12*h, tilt*36).H(-7, tilt*39).mouth(.33 + .63*h);
}
clip('scarf-call', { beats: 4, item: ITEM.scarf }, (p, u) => {
  const k = hump(u, .015, .58, .18);
  liftScarf(p, k, .073*w(u)).crouch(10*(1-k)).root(0, .035*w(u));
});
clip('scarf-echo', { dur: 2.55, once: 1, item: ITEM.scarf }, (p, u) => {
  const k = hump(u, .03, .33, .12) + hump(u, .43, .99, .17);
  liftScarf(p, k, .064*w(u, 2));
  if (u < .33) p.hop(u/.33, .16);
  else p.crouch(-hop(1) * 46 * (1 - up(u, .33, .42)));
});

export const NAMES = Object.keys(F);
export const ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
/** Ficha de cada gesto: { dur (s) ou beats, once, sit, item }. `k` é a velocidade que o shader entende: laço livre (0 a 100), preso à batida (100 + laços por batida) ou uma vez só (negativa). */
export const CLIPS = NAMES.map((name) => { const q = F[name]; return { name, dur: q.dur || (q.beats || 1) * 60 / 140, beats: q.beats || 0, once: !!q.once, sit: !!q.sit, item: q.item || 0, k: q.beats ? 100 + 1 / q.beats : q.once ? -1 / q.dur : 1 / q.dur }; });

/** Canais de um gesto num instante, para quem precisa da pose na CPU. */
export function sampleClip(name, u) { const p = new Pose().reset(); F[name].fn(p, u); return p.c; }

let TEX = null, USERS = 0;
/** Textura com todos os gestos (uma só, repartida entre as malhas). Linhas de cada gesto: braço E, braço D, pernas, tronco + cabeça, corpo, rosto. */
export function clipTexture() {
  USERS++; if (TEX) return TEX; const W = FRAMES + 1, H = NAMES.length * ROWS, half = THREE.DataUtils.toHalfFloat, A = new Uint16Array(W * H * 4), p = new Pose(), prev = new Float32Array(24);
  NAMES.forEach((name, i) => {
    const q = F[name]; for (let f = 0; f <= FRAMES; f++) {
      p.reset(); q.fn(p, q.once ? f / FRAMES : (f % FRAMES) / FRAMES); const c = p.c; c[23] = q.item || 0; if (f === FRAMES && !q.once && Math.abs(prev[18]) > 5) c[18] = TAU; // volta inteira: o último quadro fecha o giro
      if (f) for (const k of [0, 2, 4, 6]) { while (c[k] - prev[k] > Math.PI) c[k] -= TAU; while (c[k] - prev[k] < -Math.PI) c[k] += TAU; } prev.set(c); for (let r = 0; r < ROWS; r++) for (let k = 0; k < 4; k++) A[((i * ROWS + r) * W + f) * 4 + k] = half(c[r * 4 + k]);
    }
  });
  const t = TEX = new THREE.DataTexture(A, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
export function releaseClips() { if (--USERS > 0 || !TEX) return; TEX.dispose(); TEX = null; USERS = 0; }
