// Poses dos eventos de jogo e da bateria, somadas às de actors-moves.js com o prefixo "ev-". Módulo puro: roda no node.
// Canais em graus e metros de um adulto de 1,80 m; mãos (LX..RP) partem do peito, a uns 1,20 m do chão.
import { STANCES } from './actors-moves.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const L = (s, x, y, z, p = 0.3) => { s('LX', x); s('LY', y); s('LZ', z); s('LI', 1); s('LP', p); }, R = (s, x, y, z, p = 0.3) => { s('RX', -x); s('RY', y); s('RZ', z); s('RI', 1); s('RP', p); };
/** Ginga de quem toca em pé: o joelho cai no tempo, o tronco vai de um lado para o outro. */
const groove = (s, a, k = 1) => { const b = a.beat * PI * 2; s('py', -0.03 + 0.022 * C(b) * k); s('px', 0.04 * S(b / 2) * k); s('rr', 2.4 * S(b / 2) * k); s('sr', 4 * S(b / 2) * k); s('hp', 3 + 7 * Math.max(0, C(b)) * k); s('sy', 5 * S(b / 2) * k); };
/** Ponto do contorno da tela que as mãos desenham no ar, de cima ao meio até embaixo ao meio (u de 0 a 1): [afastamento do meio, altura]. */
const W = 0.43, H = 0.47, PER = W * 2 + H, trace = (u) => { let q = cl(u) * PER; if (q < W) return [q, H]; q -= W; if (q < H) return [W, H - q]; return [W - (q - H), 0]; };
export const TRACE = 0.95;                       // segundos para fechar o desenho da tela

const POSES = {
  // ---- Bateria ----
  /** Caixa: duas baquetas alternadas, na altura da cintura. */
  'ev-caixa': { width: 0.14, fn(s, t, a) { groove(s, a); const u = Math.abs(S(a.beat * PI * 2)), v = Math.abs(C(a.beat * PI * 2)), k = Math.floor(a.beat) % 2 ? 1 : 0.7; L(s, 0.11, -0.2 + 0.13 * v, 0.36, 0.25); R(s, 0.1, -0.2 + 0.15 * u * k, 0.37, 0.25); s('Lq', -14 - 26 * v); s('Rq', -14 - 30 * u); s('sp', 6); } },
  /** Repique: tambor comprido na diagonal, baqueta de um lado e mão do outro. */
  'ev-repique': { width: 0.14, fn(s, t, a) { groove(s, a); const q = a.beat * 2, u = Math.pow(Math.abs(S(q * PI)), 0.8), v = Math.pow(Math.abs(S((q + 0.5) * PI)), 1.5); R(s, 0.12, -0.06 + 0.24 * u, 0.36, 0.35); L(s, 0.2, -0.12 + 0.1 * v, 0.3, 0.6); s('Rq', -20 - 30 * u); s('sp', 2); } },
  /** Chocalho no alto, com os dois braços. */
  'ev-chocalho': { width: 0.15, fn(s, t, a) { groove(s, a, 1.2); const u = S(a.beat * PI * 4), up = 0.05 * S(a.beat * PI / 2); L(s, 0.2, 0.3 + up + 0.05 * u, 0.34 + 0.05 * u, 0.4); R(s, 0.2, 0.3 + up + 0.05 * u, 0.34 + 0.05 * u, 0.4); s('sp', -4); } },
  /** Mestre de bateria: de costas para o campo, regendo com os braços. */
  'ev-mestre': { width: 0.17, fn(s, t, a) { groove(s, a, 1.3); const b = a.beat * PI, f = Math.floor(a.beat / 8) % 2, u = S(b * 2), v = S(b); if (f) { L(s, 0.34, 0.5 + 0.09 * u, 0.2, 0.5); R(s, 0.34, 0.5 - 0.09 * u, 0.2, 0.5); } else { L(s, 0.12, 0.62 + 0.04 * u, 0.1, 0.4); R(s, 0.3 + 0.14 * v, 0.16 + 0.16 * u, 0.4, 0.4); } s('sp', -3 + 3 * u); s('hy', 24 * S(b / 8)); } },
  // ---- Arquibancada e gramado ----
  /** Braços cruzados, de cara fechada. */
  'ev-cross': { width: 0.15, fn(s, t, a) { const w = S(t * 0.7 + a.ph); L(s, -0.12, 0.03, 0.23, 0.6); R(s, -0.13, -0.02, 0.27, 0.6); s('sp', 1 + w); s('hp', 6 + 3 * w); s('hy', 10 * S(t * 0.33 + a.ph)); s('px', 0.02 * w); } },
  /** Pedindo calma: palmas para baixo, empurrando o ar. */
  'ev-calm': { width: 0.14, fn(s, t, a) { const w = S(t * 5.2 + a.ph), u = 0.09 * w; L(s, 0.24, -0.02 + u, 0.44, 0.45); R(s, 0.24, -0.02 + u, 0.44, 0.45); s('Lq', -46); s('Rq', -46); s('sp', 7 - 3 * w); s('hp', -9 + 4 * w); s('hy', 12 * S(t * 0.9 + a.ph)); s('py', -0.03 - 0.02 * cl(-w)); } },
  // ---- Arbitragem ----
  /** Mão no ouvido, a outra segurando os jogadores: a cabine está falando. */
  'ev-ear': { width: 0.13, fn(s, t, a) { const w = S(t * 1.4 + a.ph), c = S(t * 3.1); R(s, 0.13, 0.46 + 0.006 * w, 0.03, 0.95); L(s, 0.24, 0.1 + 0.03 * c, 0.46, 0.35); s('Lq', -58); s('sp', 5 + w); s('hp', 9 + 3 * w); s('hr', -9); s('hy', -12 + 6 * w); s('sr', -2); } },
  /** Desenha a tela no ar com as duas mãos e, no fim, mostra o quadro pronto. */
  'ev-screen': { width: 0.15, fn(s, t, a, o = {}) { if (o.at === undefined) o.at = t; const [x, y] = trace(sm((t - o.at - 0.18) / TRACE)), z = 0.44 - x * 0.16; L(s, x + 0.02, y - 0.02, z, 0.45); R(s, x + 0.02, y - 0.02, z, 0.45); s('Lq', -24); s('Rq', -24); s('sp', -3); s('hp', -4); } },
  /** Debruçado no monitor, uma mão na aba. */
  'ev-peek': { width: 0.16, fn(s, t, a) { const w = S(t * 1.1 + a.ph); L(s, 0.21, 0.06, 0.4, 0.5); R(s, 0.24, -0.34, 0.16, 0.7); s('sp', 30 + 2 * w); s('rp', 7); s('hp', 1 + 4 * w); s('hy', 5 * S(t * 0.8)); s('py', -0.06); s('px', 0.02 * w); } },
  /** Braço esticado apontando em frente; `low` aponta para a marca no chão. */
  'ev-point': { width: 0.16, fn(s, t, a, o = {}) { const w = S(t * 2.2); s('Rs', (o.low ? 62 : 86) + 1.5 * w); s('Ro', 5); s('Re', 3); s('Rw', 0); s('Ls', -6); s('Lo', 16); s('Le', 34); s('sy', 12); s('sp', 5); s('hp', o.low ? 8 : -2); s('py', -0.03); } },
  /** Não valeu: os dois braços abertos cruzam embaixo, uma vez atrás da outra. */
  'ev-nogoal': { width: 0.17, fn(s, t, a) { const u = 0.5 + 0.5 * S(t * 6.2), e = sm(u); L(s, 0.66 - 0.8 * e, 0.02 - 0.16 * e, 0.26 + 0.2 * e, 0.3); R(s, 0.66 - 0.8 * e, -0.02 - 0.18 * e, 0.26 + 0.14 * e, 0.3); s('sp', 7); s('hp', -7); s('hy', 14 * S(t * 1.1)); s('py', -0.05); } },
  /** Bola no quadril, uma mão por baixo e a outra por cima. */
  'ev-wait': { width: 0.15, fn(s, t, a) { const w = S(t * 0.8 + a.ph); R(s, 0.31, -0.33, 0.17, 0.6); L(s, -0.2, -0.13, 0.27, 0.5); s('Lq', -30); s('Rq', 34); s('sp', 1 + w); s('hp', 2 + 3 * w); s('hy', 20 * S(t * 0.5 + a.ph)); s('px', 0.02 * w); } },
};
for (const k in POSES) if (!STANCES[k]) STANCES[k] = POSES[k];
export const EV_POSES = Object.keys(POSES);
