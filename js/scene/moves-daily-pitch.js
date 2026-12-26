// Dia a dia no campo: aquecimento, escada, barreirinhas, dupla de alongamento, comissão técnica, roda de conversa, oração, cansaço, briga e resenha.
import { build } from './moves-play-kit.js';
import { TAU, sin, cos, abs, floor, lerp, cl, sm, fr, hash, no, win, hit, rep, since, H, put, relax, seat, AIR, arms, LH, RH, HH, mixin, prone, idle, boneAt, BONE, clip, clipLoop, actsOf } from './moves-daily-kit.js';

const TK = (sp, hp = 0, sy = 0, hy = 0, sr = 0) => ({ sp, hp, sy, hy, sr }), RA = (s, o, e, w = 0) => ({ Rs: s, Ro: o, Re: e, Rw: w }), LA = (s, o, e, w = 0) => ({ Ls: s, Lo: o, Le: e, Lw: w });
const OUT = { ...arms(2, 11, 24), sp: 2, hp: 0, sy: 0, hy: 0, sr: 0, hr: 0, px: 0, py: 0, Lq: 10, Rq: 10 };
const HIP = { L: LH(0.2, -0.17, 0.05, 0.62), R: RH(0.2, -0.17, 0.05, 0.62) };

// ---- Trechos ----
/** Treinador e auxiliares orientando. */
export const COACH = {
  'c-point': clip(3.0, [[0, OUT], [0.4, { ...RA(96, 14, 8, 10), ...TK(6, 0, -14, -8), Rq: -4 }], [0.8, RA(84, 20, 26, 10)], [1.1, RA(98, 12, 6, 10)], [1.6, { ...RA(92, 40, 10, 10), ...TK(4, 0, -22, -14) }], [2.2, RA(96, 36, 8, 10)], [3, OUT]], { mir: 1 }),
  'c-push': clip(2.8, [[0, OUT], [0.35, { ...HH(0.16, 0.12, 0.2, 0.5), ...TK(-2, -4), Lq: -40, Rq: -40 }], [0.65, { ...HH(0.17, 0.14, 0.5, 0.5), ...TK(9, -8) }], [1.0, { ...HH(0.16, 0.12, 0.24, 0.5), ...TK(0, -4) }], [1.35, { ...HH(0.18, 0.16, 0.52, 0.5), ...TK(11, -9) }], [1.9, { ...HH(0.18, 0.15, 0.5, 0.5), ...TK(9, -8) }], [2.8, OUT]]),
  'c-close': clip(3.0, [[0, OUT], [0.5, { ...HH(0.46, 0.02, 0.3, 0.3), ...TK(3, 0), Lq: 0, Rq: 0 }], [0.95, { ...HH(0.1, 0.0, 0.42, 0.3), ...TK(9, 6) }], [1.35, { ...HH(0.42, 0.04, 0.32, 0.3), ...TK(3, 0) }], [1.8, { ...HH(0.09, 0.0, 0.42, 0.3), ...TK(10, 6) }], [2.3, HH(0.09, -0.02, 0.42, 0.3)], [3, OUT]]),
  'c-think': clip(2.6, [[0, OUT], [0.45, { ...RH(0.13, 0.42, 0.1, 0.7), ...TK(5, 8, 0, 4, 0), Rq: 0 }], [0.62, RH(0.17, 0.44, 0.12, 0.7)], [0.78, RH(0.12, 0.42, 0.1, 0.7)], [0.94, RH(0.17, 0.44, 0.12, 0.7)], [1.1, RH(0.12, 0.42, 0.1, 0.7)], [1.6, { ...RA(62, 14, 40), hp: -4 }], [2.6, OUT]], { mir: 1 }),
  'c-eyes': clip(2.6, [[0, OUT], [0.42, { ...RH(0.02, 0.36, 0.22, 0.3), ...TK(6, 4), Rq: 10 }], [0.75, RH(0.02, 0.36, 0.22, 0.3)], [1.05, { ...RA(88, 6, 6), ...TK(8, 0, -8), Rq: 0 }], [1.35, RH(0.02, 0.36, 0.22, 0.3)], [1.65, { ...RA(90, 8, 4), ...TK(9, 0, -8) }], [2.6, OUT]], { mir: 1 }),
  'c-count': clip(3.2, [[0, OUT], [0.4, { ...RH(0.16, 0.26, 0.3, 0.2), ...TK(3, 0), Rq: -20 }], [0.65, RH(0.16, 0.18, 0.34, 0.2)], [0.95, RH(0.16, 0.28, 0.3, 0.2)], [1.2, RH(0.14, 0.2, 0.35, 0.2)], [1.5, RH(0.16, 0.3, 0.3, 0.2)], [1.75, { ...RH(0.14, 0.2, 0.36, 0.2), ...LH(0.05, 0.08, 0.3, 0.3), ...TK(6, 6) }], [2.4, { ...LH(0.05, 0.1, 0.3, 0.3), ...RH(0.02, 0.12, 0.34, 0.3) }], [3.2, OUT]], { mir: 1 }),
  'c-clap': clip(2.4, [[0, OUT], [0.35, { ...HH(0.2, 0.08, 0.32, 0.2), ...TK(3, -3), Lq: 0, Rq: 0 }], ...[0.52, 0.86, 1.2, 1.54].flatMap((t) => [[t, HH(0.015, 0.1, 0.38, 0.2)], [t + 0.17, HH(0.17, 0.07, 0.34, 0.2)]]), [2.4, OUT]]),
  'c-shout': clip(2.6, [[0, OUT], [0.45, { ...HH(0.085, 0.33, 0.2, 0.75), ...TK(-3, -6), Lq: 20, Rq: 20 }], [0.7, { sp: 9, hp: -10 }], [1.25, { sp: 5, hp: -8, sy: 10 }], [1.6, { sp: 11, hp: -11, sy: -6 }], [2.0, HH(0.09, 0.32, 0.2, 0.75)], [2.6, OUT]]),
  'c-stop': clip(2.3, [[0, OUT], [0.3, { ...LH(-0.06, 0.02, 0.36, 0.4), ...RH(-0.06, 0.06, 0.4, 0.4), ...TK(6, 4) }], [0.6, { ...HH(0.42, 0.06, 0.3, 0.4), ...TK(2, 0, 0, 14) }], [0.95, { ...LH(-0.05, 0.05, 0.38, 0.4), ...RH(-0.05, 0.02, 0.34, 0.4), hy: -14 }], [1.3, { ...HH(0.44, 0.08, 0.28, 0.4), hy: 12 }], [2.3, OUT]]),
  'c-half-turn': clip(3.4, [[0, OUT], [0.6, { ...arms(26, 48, 20), sy: 34, ry: 18, hy: -40, sp: 8, py: -0.05 }], [1.1, { sy: -30, ry: -16, hy: 34 }], [1.6, { sy: 32, ry: 18, hy: -38, ...arms(20, 56, 14) }], [2.2, { sy: 6, ry: 0, hy: 0, ...RA(80, 16, 14), Lo: 14 }], [3.4, { ...OUT, ry: 0 }]], { mir: 1 }),
  'c-calm': clip(2.8, [[0, OUT], [0.45, { ...HH(0.22, 0.06, 0.38, 0.4), ...TK(2, 4), Lq: -50, Rq: -50 }], [0.85, HH(0.22, -0.12, 0.38, 0.4)], [1.25, HH(0.22, 0.04, 0.38, 0.4)], [1.7, HH(0.23, -0.14, 0.38, 0.4)], [2.8, OUT]]),
  'c-no': clip(2.8, [[0, OUT], [0.5, { ...HIP.L, ...HIP.R, ...TK(-2, 10, 0, 0) }], [0.8, { hy: 22 }], [1.1, { hy: -22 }], [1.4, { hy: 18 }], [1.7, { hy: -12 }], [2.0, { hy: 0, hp: 16, sp: 4 }], [2.8, OUT]]),
  'c-far-call': clip(2.6, [[0, OUT], [0.4, { ...RA(150, 24, 14), ...TK(-4, -8, -10) }], [0.75, RA(118, 14, 108)], [1.05, RA(150, 26, 16)], [1.4, RA(114, 12, 112)], [1.75, RA(140, 22, 20)], [2.6, OUT]], { mir: 1 }),
  'c-ok': clip(2.0, [[0, OUT], [0.4, { ...RA(74, 12, 30), ...TK(6, 8, 6), Rq: -12 }], [0.7, { hp: -4 }], [0.95, { hp: 9 }], [2.0, OUT]], { mir: 1 }),
};
/** Conversa e resenha. */
export const CHAT = {
  't-laugh': clip(2.8, [[0, OUT], [0.4, { ...RH(0.02, -0.1, 0.2, 0.3), ...TK(-8, -16) }], [0.65, { sp: -2, hp: -8 }], [0.9, { sp: -9, hp: -18 }], [1.15, { sp: 6, hp: 4 }], [1.4, { sp: 16, hp: 14, ...LH(0.06, -0.14, 0.2, 0.3) }], [1.7, { sp: 12, hp: 8 }], [2.0, { sp: 15, hp: 12 }], [2.8, OUT]]),
  't-bend-laugh': clip(3.2, [[0, OUT], [0.35, { ...TK(-10, -20), ...arms(20, 26, 60) }], [0.8, { ...TK(38, 10), py: -0.1, ...HH(0.13, -0.34, 0.3, 0.3) }], [1.05, { sp: 32 }], [1.3, { sp: 40 }], [1.55, { sp: 33 }], [1.8, { sp: 39 }], [2.4, { ...TK(-4, -10), py: 0, ...RA(82, 16, 20) }], [3.2, OUT]]),
  't-shrug': clip(2.2, [[0, OUT], [0.45, { ...arms(24, 34, 84, 50), ...TK(-2, -4, 0, 0, 0), hr: 12, Lq: -30, Rq: -30 }], [1.0, { ...arms(26, 38, 80, 54), hr: -8 }], [1.5, { hr: 6 }], [2.2, OUT]]),
  't-tell': clip(4.2, [[0, OUT], [0.5, { ...HH(0.2, 0.08, 0.34, 0.3), ...TK(4, 0) }], [1.0, { ...LH(0.12, 0.2, 0.36, 0.3), ...RH(0.34, -0.02, 0.34, 0.3), hy: 14, sy: 6 }], [1.5, { ...LH(0.36, 0.0, 0.3, 0.3), ...RH(0.1, 0.24, 0.36, 0.3), hy: -14, sy: -6 }], [2.0, { ...HH(0.42, 0.18, 0.24, 0.4), ...TK(-4, -8) }], [2.5, { ...HH(0.12, 0.06, 0.4, 0.3), ...TK(10, 4) }], [3.0, { ...RA(88, 10, 10), hy: 6 }], [3.5, { ...RA(60, 14, 60), hy: 0 }], [4.2, OUT]]),
  't-point-mate': clip(2.4, [[0, OUT], [0.35, { ...RA(84, 8, 6), ...TK(5, -4, 6) }], [0.6, RA(74, 10, 24)], [0.85, RA(86, 8, 4)], [1.2, { ...RH(0.03, -0.1, 0.2, 0.3), ...TK(-6, -14) }], [1.7, { sp: 6, hp: 4 }], [2.4, OUT]], { mir: 1 }),
  't-scratch': clip(2.4, [[0, OUT], [0.5, { ...RH(0.12, 0.5, -0.04, 0.95), ...TK(2, 12, 0, -6), hr: -6 }], [0.7, RH(0.09, 0.53, -0.03, 0.95)], [0.88, RH(0.13, 0.5, -0.05, 0.95)], [1.06, RH(0.09, 0.53, -0.03, 0.95)], [1.24, RH(0.13, 0.5, -0.05, 0.95)], [2.4, OUT]], { mir: 1 }),
  't-neck': clip(3.0, [[0, OUT], [0.6, { hr: 26, hp: 4 }], [1.1, { hp: 24, hr: 6 }], [1.6, { hp: 4, hr: -26 }], [2.1, { hp: -16, hr: 0 }], [3.0, OUT]]),
  't-sock': clip(3.0, [[0, OUT], [0.7, { sp: 58, rp: 24, hp: -6, py: -0.12, pz: -0.12, ...HH(0.1, -0.5, 0.34, 0.2) }], [1.0, { ...HH(0.1, -0.62, 0.36, 0.2), sp: 62 }], [1.45, { ...HH(0.1, -0.46, 0.34, 0.2), sp: 54 }], [1.8, { ...HH(0.1, -0.6, 0.36, 0.2), sp: 60 }], [2.2, { ...HH(0.1, -0.48, 0.34, 0.2) }], [3.0, { ...OUT, rp: 0, pz: 0 }]]),
  't-shirt-wipe': clip(2.4, [[0, OUT], [0.4, { ...HH(0.1, -0.12, 0.16, 0.3), hp: 14 }], [0.8, { ...HH(0.08, 0.3, 0.19, 0.55), sp: 12, hp: 18 }], [1.1, { hy: 10 }], [1.4, { hy: -10 }], [1.8, HH(0.1, -0.1, 0.17, 0.3)], [2.4, OUT]]),
  't-swat': clip(1.8, [[0, OUT], [0.4, { ...RA(66, 26, 50), ...TK(0, -6, 0, 8) }], [0.65, { ...RA(40, 44, 14), hy: 20 }], [1.0, { hy: 14, hp: 4 }], [1.8, OUT]], { mir: 1 }),
  't-toe': clip(2.6, [[0, OUT], [0.5, { ikR: 0, Rh: 14, Rk: 40, Rf: 40, px: 0.05, hp: 22 }], [0.9, { ikR: 0, Rh: 24, Rk: 22, Rf: 10 }], [1.3, { ikR: 0, Rh: 8, Rk: 46, Rf: 40 }], [1.7, { ikR: 0, Rh: 22, Rk: 24, Rf: 10 }], [2.1, { ikR: 1, Rh: 6, Rk: 16, Rf: 0 }], [2.6, { ...OUT, ikR: 1, Rh: 0, Rk: 10, Rf: 0 }]]),
};
/** Quem escuta: acena, coça, olha para o lado. */
export const HEAR = {
  'l-nod': clip(1.8, [[0, { hp: 2 }], [0.3, { hp: 14 }], [0.55, { hp: 0 }], [0.8, { hp: 13 }], [1.1, { hp: 1 }], [1.8, { hp: 2 }]]),
  'l-mate': clip(2.6, [[0, { hy: 0 }], [0.5, { hy: 46, hp: 4, sy: 8 }], [1.2, { hy: 44, hp: 12 }], [1.5, { hy: 46, hp: 2 }], [2.6, { hy: 0, hp: 0, sy: 0 }]], { mir: 1 }),
  'l-down': clip(3.0, [[0, { hp: 2 }], [0.7, { hp: 28, hy: 8 }], [2.0, { hp: 26, hy: -10 }], [3.0, { hp: 2, hy: 0 }]]),
  'l-no': clip(2.0, [[0, { hy: 0 }], [0.3, { hy: 18, hp: 8 }], [0.6, { hy: -18 }], [0.9, { hy: 14 }], [2.0, { hy: 0, hp: 2 }]]),
};
const V = (o) => Object.values(o);

// ---- Ações pontuais que não cabem num trecho simples ----
const EXTRA = {
  /** Um gole longo e o resto da garrafa na cabeça; sacode o cabelo. */
  'pour-head': clip(4.6, [[0, { ...OUT, ...RH(0.16, 0.02, 0.28), Rq: 14 }], [0.5, { ...RH(0.06, 0.285, 0.27, 0.1), hp: -20, sp: -4, Rq: 8 }], [0.9, { ...RH(0.055, 0.34, 0.25, 0.25), hp: -30, sp: -7, Rq: 22 }], [1.35, { hp: -28 }], [1.8, { ...RH(0.1, 0.62, 0.1, 0.8), hp: 26, sp: 26, py: -0.05, Rq: 60 }], [2.6, { ...RH(0.06, 0.66, 0.12, 0.8), hp: 30, sp: 30, Rq: 74 }], [2.8, { hy: 22 }], [2.96, { hy: -24 }], [3.12, { hy: 24 }], [3.28, { hy: -20 }], [3.45, { hy: 10, ...RA(20, 20, 40), Rq: 10 }], [3.8, { hy: 0, sp: 6, hp: -8, py: 0, ...LH(0.02, 0.42, 0.16, 0.9) }], [4.1, LH(0.1, 0.46, 0.1, 0.9)], [4.6, OUT]], { prop: ['bottle', {}, 0, 9], still: 1 }),
  /** Sinal da cruz e beijo nos dedos. */
  'sign-cross': clip(2.8, [[0, OUT], [0.4, { ...RH(0.0, 0.47, 0.16, 0.5), hp: 14, sp: 3 }], [0.75, RH(0.0, 0.0, 0.17, 0.4)], [1.1, RH(-0.13, 0.14, 0.14, 0.4)], [1.5, RH(0.13, 0.14, 0.14, 0.4)], [1.85, { ...RH(0.0, 0.3, 0.17, 0.5), hp: 10 }], [2.2, { ...RA(150, 14, 20), hp: -26, sp: -6 }], [2.8, OUT]], { still: 1 }),
  /** Empurrão com as duas mãos e o passo de quem recebeu. */
  shove: clip(1.3, [[0, OUT], [0.22, { ...HH(0.15, 0.1, 0.2, 0.5), sp: -4, py: -0.04 }], [0.42, { ...HH(0.15, 0.12, 0.54, 0.45), sp: 20, hp: -14, pz: 0.08 }], [0.75, { ...HH(0.22, 0.02, 0.4, 0.4), sp: 12, pz: 0.04 }], [1.3, { ...OUT, pz: 0 }]], { contact: 0.42, in: 0.12, still: 1 }),
  shoved: clip(1.2, [[0, OUT], [0.18, { ...arms(46, 40, 30), sp: -18, hp: 16, pz: -0.05 }], [0.5, { ...arms(20, 62, 30), sp: -8, hp: -4 }], [1.2, { ...OUT, pz: 0 }]], { contact: 0.1, in: 0.06, root: [[0, 0, 0], [0.12, 0, -0.06], [0.5, 0, -0.5], [1.2, 0, -0.52]] }),
  /** Todo mundo põe a mão no meio; no grito, os braços sobem. */
  'huddle-burst': clip(1.7, [[0, {}], [0.2, { ...RA(60, 6, 20), sp: 20, py: -0.12, hp: -6 }], [0.5, { ...arms(168, 16, 10), sp: -8, hp: -16, py: 0.02 }], [0.75, { ...arms(150, 28, 40), py: -0.08, sp: 4 }], [0.95, { ...arms(168, 18, 12), py: 0 }], [1.7, OUT]], { jump: [0.3, 0.68, 0.28], in: 0.08 }),
  /** Abaixa e pega a bola do chão com as mãos. */
  'pick-ball': clip(1.7, [[0, OUT], [0.55, { sp: 52, rp: 26, hp: -10, py: -0.22, pz: -0.14, ...HH(0.16, -0.44, 0.34, 0.2) }], [0.75, { ...HH(0.15, -0.5, 0.36, 0.2), sp: 56 }], [1.2, { sp: 14, rp: 4, py: -0.03, pz: -0.02, hp: 0, ...HH(0.15, -0.1, 0.32, 0.25) }], [1.7, { sp: 4, rp: 0, py: 0, pz: 0, ...HH(0.15, -0.06, 0.3, 0.25) }]], { contact: 0.75, still: 1 }),
  /** Joga a bola com as mãos, por baixo, para dentro do saco. */
  'toss-ball': clip(1.2, [[0, HH(0.15, -0.06, 0.3, 0.25)], [0.3, { ...HH(0.14, -0.3, 0.2, 0.2), sp: 14, py: -0.05 }], [0.55, { ...HH(0.15, 0.06, 0.5, 0.2), sp: 6 }], [1.2, OUT]], { contact: 0.52, in: 0.06 }),
  /** Põe um cone no chão e confere o alinhamento. */
  'place-cone': clip(2.6, [[0, OUT], [0.55, { sp: 50, rp: 22, py: -0.26, pz: -0.12, hp: -8, ...RH(0.1, -0.5, 0.42, 0.2), ...LA(-6, 20, 30) }], [0.9, RH(0.1, -0.54, 0.44, 0.2)], [1.4, { sp: 4, rp: 0, py: 0, pz: 0, hp: 6, ...RA(10, 14, 30) }], [1.7, { ...RA(80, 10, 8), sy: -6 }], [2.0, { hy: 10 }], [2.6, OUT]], { contact: 0.9, still: 1 }),
  /** Toca o cone com a mão, na volta do tiro curto. */
  'touch-cone': clip(0.95, [[0, OUT], [0.3, { sp: 54, rp: 16, py: -0.34, hp: -20, ...RA(66, 12, 4), ...LA(-40, 26, 40), sr: 8 }], [0.46, { sp: 58 }], [0.95, { ...OUT, rp: 0 }]], { contact: 0.38, in: 0.1, out: 0.24, still: 1, mir: 1 }),
  /** Amarra a chuteira ajoelhado. */
  'tie-boot': clip(4.4, [[0, { gnd: 0, ikL: 1, ikR: 1, sp: 4, rp: 0, hp: 4, py: 0, Lh: 10, Lk: 14, La: 3, Lf: 0, Rh: 0, Rk: 14, Ra: 3, Rf: 0, ...HH(0.14, -0.2, 0.3) }], [0.35, { gnd: 0.8, ...AIR, sp: 24, rp: 4, Lh: 60, Lk: 66, Rh: 0, Rk: 62, Rf: 30 }], [0.75, { gnd: 1, ...AIR, rp: 12, sp: 46, hp: 12, Lh: 104, Lk: 96, Lf: -4, Rh: 4, Rk: 100, Rf: 48, ...HH(0.07, -0.46, 0.42, 0.2) }], ...[1.1, 1.4, 1.7, 2.0, 2.3, 2.6, 2.9].map((t, i) => [t, { ...LH(i % 2 ? 0.1 : 0.03, -0.44 - 0.03 * (i % 3), 0.42, 0.2), ...RH(i % 2 ? 0.03 : 0.1, -0.46 + 0.03 * (i % 3), 0.42, 0.2) }]), [3.2, { ...HH(0.14, -0.38, 0.4, 0.2) }], [3.5, { gnd: 1, ...AIR, rp: 14, sp: 26, hp: 0, Lh: 56, Lk: 60, Rh: -4, Rk: 48, Rf: 28 }], [3.95, { ikL: 1, ikR: 1, gnd: 0.3, rp: 4 }], [4.4, { ...OUT, rp: 0, gnd: 0, ikL: 1, ikR: 1, Lh: 8, Lk: 14, Rh: 0, Rk: 14, Rf: 0 }]], { contact: 1.4, still: 1 }),
  /** Tapa nas costas do colega, de lado. */
  'pat-back': clip(1.8, [[0, OUT], [0.35, { ...RA(64, 58, 30), sy: -8, hy: -30 }], [0.55, RA(58, 50, 40)], [0.75, RA(66, 58, 30)], [0.95, RA(58, 50, 40)], [1.8, OUT]], { mir: 1 }),
  /** Salto de barreirinha parado: agacha e explode. */
  'squat-jump': clip(1.25, [[0, OUT], [0.34, { py: -0.34, sp: 36, rp: 10, hp: -24, ...arms(-44, 16, 16) }], [0.5, { py: 0.02, sp: 0, rp: 0, hp: -10, ...arms(120, 14, 14) }], [0.7, arms(150, 14, 12)], [0.92, { py: -0.24, sp: 28, rp: 8, ...arms(40, 24, 30) }], [1.25, { ...OUT, rp: 0 }]], { contact: 0.66, in: 0.08, out: 0.2, jump: [0.46, 0.88, 0.32] }),
  /** Agacha, estende em prancha, volta e salta. */
  burpee: clip(2.5, [[0, { ...OUT, ikL: 1, ikR: 1, gnd: 0, Lh: 0, Rh: 0, Lk: 10, Rk: 10, Lf: 0, Rf: 0, La: 2, Ra: 2 }], [0.35, { ...AIR, gnd: 1, rp: 38, sp: 40, hp: -30, Lh: 118, Rh: 118, Lk: 124, Rk: 124, Lf: 30, Rf: 30, ...arms(74, 8, 4) }], [0.62, { rp: 66, sp: 0, hp: -24, Lh: -3, Rh: -3, Lk: 3, Rk: 3, Lf: -34, Rf: -34, ...arms(72, 6, 4) }], [0.84, { rp: 81, ...arms(40, 34, 84) }], [1.06, { rp: 66, ...arms(68, 6, 4) }], [1.36, { ...AIR, gnd: 1, rp: 36, sp: 40, Lh: 118, Rh: 118, Lk: 122, Rk: 122, Lf: 30, Rf: 30, ...arms(72, 8, 6) }], [1.58, { ikL: 1, ikR: 1, gnd: 0.2, rp: 12, sp: 24, py: -0.24, ...arms(10, 14, 20), Lh: 60, Rh: 60, Lk: 80, Rk: 80 }], [1.76, { gnd: 0, py: 0.02, rp: 0, sp: 0, hp: -12, ...arms(160, 14, 10), Lh: 0, Rh: 0, Lk: 10, Rk: 10, Lf: 0, Rf: 0 }], [2.12, { py: -0.16, sp: 18, ...arms(60, 20, 30) }], [2.5, OUT]], { contact: 1.9, in: 0.06, out: 0.18, still: 1, jump: [1.72, 2.08, 0.34] }),
};
export const PITCH_CLIPS = { ...COACH, ...CHAT, ...HEAR, ...EXTRA };

// ---- Exercícios de chão com pés cravados (fichas do motor da bola rolando) ----
const STEP = 0.4634;
/** Escada: `pat(j)` devolve os toques do quadro j: [pé, x, quanto avança dentro do quadro]. */
function ladder(n, per, tt, pat, o = {}) {
  const L = [], v = STEP / (per * tt); for (let j = 0; j < n; j++) pat(j).forEach(([f, x, u = 0.5], i) => { const k = j * per + i, land = tt * (k + 0.92) + 0.12; L.push([f, land - tt * 0.9, land, x, (j + u) * STEP - v * (land - 0.12) + v * tt * 0.6, 0, o.h ?? 0.13]); });
  const d = n * per * tt + 0.55; return { c: 0.4, d, in: 0.14, out: 0.3, fam: 'escada', path: [[0, 0, 0], [0.12, 0, 0.02], [d - 0.4, 0, n * STEP], [d, 0, n * STEP + 0.42]], steps: L, exit: d - 0.25, rel: 0.25, keys: [[0, { sp: 8, hp: 10, py: -0.03, sy: 0 }], [0.2, { sp: 11, hp: 20, py: -0.05 }], [d - 0.5, { sp: 11, hp: 18, py: -0.05 }], [d, { sp: 8, hp: 0, py: 0 }]], proc(s, t) { const w = t / (tt * 2) * TAU, k = sm(t / 0.2) * sm((d - t) / 0.3), c = sin(w); s('Ls', 4 + 26 * c * k); s('Rs', 4 - 26 * c * k); s('Le', 88 + 8 * c); s('Re', 88 - 8 * c); s('Lo', 14); s('Ro', 14); s('ry', -6 * c * k); s('sy', 7 * c * k); s('py', -0.05 + 0.02 * abs(cos(w)) * k); if (o.sway) s('px', o.sway * sin(t / (per * tt * 2) * TAU) * k); } };
}
const FLOOR = {
  /** Dois toques em cada quadro. */
  'ladder-two': ladder(9, 2, 0.15, () => [['R', -0.08], ['L', 0.08]]),
  /** Dentro, dentro, fora: troca de lado a cada quadro. */
  'ladder-icky': ladder(9, 3, 0.14, (j) => (j % 2 ? [['L', 0.02], ['R', -0.12], ['L', 0.36, 0.75]] : [['R', -0.02], ['L', 0.12], ['R', -0.36, 0.75]]), { sway: 0.09 }),
  /** Um pé por quadro, joelho no alto. */
  'ladder-knees': ladder(9, 1, 0.24, (j) => [[j % 2 ? 'L' : 'R', j % 2 ? 0.08 : -0.08]], { h: 0.34 }),
  /** Cinco barreirinhas em corrida saltada. */
  hurdles: (() => { const n = 10, tt = 0.24, dz = 0.38, d = n * tt + 0.6, L = []; for (let k = 0; k < n; k++) { const land = 0.14 + tt * (k + 0.95); L.push([k % 2 ? 'L' : 'R', land - tt * 1.05, land, k % 2 ? 0.08 : -0.08, 0.25, 0, 0.36]); } return { c: 0.4, d, in: 0.14, out: 0.3, fam: 'barreirinha', path: [[0, 0, 0], [0.12, 0, 0.02], [d - 0.4, 0, n * dz], [d, 0, n * dz + 0.5]], steps: L, exit: d - 0.25, rel: 0.25, keys: [[0, { sp: 6, hp: 6, py: 0 }], [0.3, { sp: 2, hp: 12, py: 0 }], [d, { sp: 8, hp: 0 }]], proc(s, t) { const w = t / (tt * 2) * TAU, c = sin(w), k = sm(t / 0.2) * sm((d - t) / 0.3); s('Ls', 6 + 46 * c * k); s('Rs', 6 - 46 * c * k); s('Le', 92); s('Re', 92); s('Lo', 12); s('Ro', 12); s('ry', -9 * c * k); s('sy', 12 * c * k); s('py', 0.02 * abs(sin(w)) * k); } }; })(),
  /** Afundo andando: passada longa, joelho quase no chão. */
  lunges: (() => { const n = 6, tt = 1.05, dz = 0.66, d = n * tt + 0.6, L = []; for (let k = 0; k < n; k++) L.push([k % 2 ? 'L' : 'R', k * tt + 0.08, k * tt + 0.48, k % 2 ? 0.11 : -0.11, 0.4, 0, 0.1]); const P = [[0, 0, 0]]; for (let k = 0; k < n; k++) P.push([k * tt + 0.55, 0, (k + 0.55) * dz], [k * tt + 0.95, 0, (k + 0.72) * dz]); P.push([d, 0, n * dz + 0.1]); const K = [[0, { sp: 2, hp: 0, py: 0, rp: 0 }]]; for (let k = 0; k < n; k++) K.push([k * tt + 0.2, { py: -0.03 }], [k * tt + 0.68, { py: -0.36, sp: 4, rp: 0 }], [k * tt + 0.8, { py: -0.35 }], [k * tt + 1.02, { py: -0.04 }]); K.push([d, { py: 0, sp: 2 }]); return { c: 0.6, d, in: 0.2, out: 0.35, fam: 'força', path: P, steps: L, keys: K, proc(s) { put(s, { ...LH(0.2, -0.17, 0.05, 0.62), ...RH(0.2, -0.17, 0.05, 0.62) }); } }; })(),
  /** Carioca: corre de lado cruzando a perna. */
  carioca: (() => { const n = 12, tt = 0.21, dx = 0.3, d = n * tt + 0.5, L = []; for (let k = 0; k < n; k++) { const land = 0.12 + tt * (k + 0.95), lead = k % 2 === 0; L.push([lead ? 'L' : 'R', land - tt * 1.02, land, lead ? 0.2 : 0.16, lead ? 0.02 : (k % 4 === 1 ? 0.2 : -0.16), 0, 0.09]); } return { c: 0.4, d, in: 0.16, out: 0.3, fam: 'aquecimento', path: [[0, 0, 0], [0.12, 0.02, 0], [d - 0.35, n * dx, 0], [d, n * dx + 0.12, 0]], steps: L, keys: [[0, { sp: 5, hp: 0, py: 0 }], [0.3, { sp: 7, py: -0.05, hp: -4 }], [d, { sp: 4, py: 0 }]], proc(s, t) { const w = t / (tt * 4) * TAU, k = sm(t / 0.2) * sm((d - t) / 0.3), c = sin(w); s('ry', 26 * c * k); s('sy', -22 * c * k); s('hy', 30 * k); put(s, { Ls: 60, Rs: 60, Lo: 62, Ro: 62, Le: 40, Re: 40 }); } }; })(),
};
for (const k in FLOOR) FLOOR[k].pt = k;
/** Quanto cada exercício anda (len) e quanto antes da primeira marca ele começa (off), em metros do corpo: multiplique pela escala do ator. */
export const RUNS = { 'ladder-two': { len: 4.59, off: 0.14 }, 'ladder-icky': { len: 4.59, off: 0.09 }, 'ladder-knees': { len: 4.59, off: 0.28 }, hurdles: { len: 4.3, off: 0.25 }, lunges: { len: 4.06, off: 0.1 }, carioca: { len: 3.72, off: 0 } };

export const PITCH_ACTS = { ...actsOf(PITCH_CLIPS), ...Object.fromEntries(Object.entries(FLOOR).map(([k, d]) => [k, build(k, d)])) };

// ---- Poses em laço ----
const soft = (s, t, a) => { idle(s, t, a, 1.2); s('sp', 2 + 1.2 * sin(t * 1.7 + a.ph)); s('hp', 3 * no(t * 0.3, a.i)); s('hy', 16 * no(t * 0.24, a.i + 2)); };
const breath = (t, a, f = 1.1) => sin((t * f + a.ph) * TAU);
const kneel = (s, k = 1) => put(s, { ...AIR, gnd: 1, Lh: 98, Lk: 96, La: 5, Lf: -4, Rh: 3, Rk: 97, Ra: 5, Rf: 50, rp: 5 * k });

export const PITCH_STANCES = {
  /** Aquecimento: por cima do trote, roda os braços, abre e fecha, gira o tronco. */
  warm: { fn(s, t, a) { const L = 4.6, x = t / L + a.ph, k = floor(x), u = (x - k) * L, w = win(u, 0, L, 0.45), v = floor(hash(k * 2.9 + a.i) * 5), c = t * 1.15; if (v === 0) { const q = fr(c) * 360; mixin(s, { Ls: 180 - q, Rs: 180 - q, Lo: 14, Ro: 14, Le: 6, Re: 6 }, w > 0.5 ? 1 : 0, { Ls: a.P[26], Rs: a.P[36] }); if (w <= 0.5) return; } else if (v === 1) { const q = 0.5 + 0.5 * sin(c * TAU); mixin(s, { Ls: 84, Rs: 84, Lo: lerp(-24, 84, q), Ro: lerp(-24, 84, q), Le: lerp(34, 6, q), Re: lerp(34, 6, q) }, w, { Lo: 8, Ro: 8, Le: 60, Re: 60 }); } else if (v === 2) { const q = sin(c * TAU * 0.8); mixin(s, { Ls: 72, Rs: 72, Lo: 60, Ro: 60, Le: 112, Re: 112, sy: 30 * q, hy: -22 * q }, w, { Le: 60, Re: 60 }); } else if (v === 3) mixin(s, { ...HH(0.1, 0.56, -0.02, 0.9), hp: -6 }, w, HH(0.1, 0.56, -0.02, 0.9, 0)); s('sp', 5); } },
  /** Mãos nos joelhos, puxando o ar. */
  panting: { width: 0.17, fn(s, t, a) { const b = breath(t, a, 0.95), e = win(fr(t / 11 + a.ph) * 11, 7.5, 10.6, 0.8); put(s, { rp: lerp(24, 4, e), sp: lerp(42 + 4 * b, 4 + 3 * b, e), py: lerp(-0.09, -0.01, e), pz: lerp(-0.13, 0, e), hp: lerp(-14 - 5 * b + 10 * no(t * 0.3, a.i), -16, e), hy: 14 * no(t * 0.25, a.i + 3), Lq: 30, Rq: 30, Lo: 10 }); a.pant = 1 - e; }, hands(t, a) { const w = a.pant ?? 1, l = a.T[12], r = a.T[15]; return [[l[0] + 0.03, l[1] + 0.07, l[2] + 0.06, 0.5, w], [r[0] - 0.03, r[1] + 0.07, r[2] + 0.06, 0.5, w]]; } },
  /** Mãos na cintura, cansado: anda assim também. */
  'hips-tired': { width: 0.15, fn(s, t, a) { const b = breath(t, a, 0.8), k = 1 - a.mv; soft(s, t, a); put(s, { ...HIP.L, ...HIP.R, sp: 3 + 3.5 * b * k + 6 * a.mv, hp: -6 - 5 * b * k + 14 * sm(no(t * 0.2, a.i)), sr: 3 * no(t * 0.2, 4) }); s('LY', -0.17 + 0.012 * b); s('RY', -0.17 + 0.012 * b); } },
  /** Mãos na cabeça, andando para recuperar o fôlego. */
  'head-tired': { width: 0.14, fn(s, t, a) { const b = breath(t, a, 0.85); soft(s, t, a); put(s, { ...HH(0.1, 0.55 + 0.01 * b, 0.0, 0.9), sp: -4 + 3 * b, hp: -8 }); } },
  /** Moral baixa: ombro caído, olho no chão, braço solto. Anda e trota assim. */
  sulk: { stride: 0.9, fn(s, t, a) { const q = no(t * 0.22, a.i); s('hp', 27 + 5 * q); s('sp', 13); s('hy', 10 * no(t * 0.18, a.i + 1)); s('py', -0.03); const k = 1 - a.run; s('Ls', lerp(a.P[26], 4 + 6 * no(t * 0.5, 2), k * 0.75)); s('Rs', lerp(a.P[36], 4 + 6 * no(t * 0.5, 3), k * 0.75)); s('Le', lerp(a.P[29], 10, k)); s('Re', lerp(a.P[39], 10, k)); s('Lo', 5); s('Ro', 5); idle(s, t, a, 0.8); } },
  /** Em pé, escutando: braço cruzado, mão para trás, na cintura ou segurando a gola, cada um do seu jeito. */
  listen: { width: 0.14, fn: clipLoop((s, t, a, o) => { const v = o.way ?? floor(hash(a.i * 2.3) * 4); soft(s, t, a); s('hy', 7 * no(t * 0.2, a.i)); if (v === 0) put(s, { LX: -0.09, LY: 0.03, LZ: 0.19, LI: 1, LP: 1.75, RX: 0.1, RY: 0.075, RZ: 0.225, RI: 1, RP: 1.85, Lq: 4, Rq: 4 }); else if (v === 1) put(s, { LX: 0.05, LY: -0.3, LZ: -0.17, LI: 1, LP: 0.35, RX: -0.05, RY: -0.27, RZ: -0.19, RI: 1, RP: 0.35, sp: -2 }); else if (v === 2) put(s, { ...HIP.L, ...HIP.R }); else put(s, { ...LH(-0.13, -0.06, 0.17, 0.5), Rs: 4, Ro: 6, Re: 22 }); }, [...V(HEAR), CHAT['t-scratch'], CHAT['t-neck'], CHAT['t-toe']], { L: 5.2, calm: 0.3, from: PITCH_CLIPS }) },
  /** De cócoras, antebraços nos joelhos. */
  'crouch-listen': { full: 1, fn: clipLoop((s, t, a) => { const b = breath(t, a, 0.35); put(s, { gnd: 0, py: -0.56 + 0.006 * b, rp: 24, pz: -0.12, sp: 20 + 2 * b, hp: -24 + 5 * no(t * 0.25, a.i), hy: 10 * no(t * 0.2, a.i + 4), Lq: 40, Rq: 40, sr: 3 * no(t * 0.15, a.i) }); }, V(HEAR), { L: 5, calm: 0.35, from: PITCH_CLIPS }), feet: (i) => [(i ? -1 : 1) * 0.17, 0, i ? -0.02 : 0.08, i ? 26 : 8, i ? -0.3 : 0.3], hands(t, a) { const l = a.T[12], r = a.T[15]; return [[l[0] - 0.1, l[1] + 0.05, l[2] + 0.17, 0.5], [r[0] + 0.12, r[1] + 0.03, r[2] + 0.18, 0.5]]; } },
  /** Um joelho no chão, braço apoiado na coxa. */
  'knee-listen': { full: 1, fn: clipLoop((s, t, a) => { kneel(s); put(s, { sp: 12 + 1.5 * breath(t, a, 0.35), hp: -12 + 4 * no(t * 0.25, a.i), hy: 9 * no(t * 0.2, a.i + 4), ...RH(0.2, -0.2, 0.08, 0.5), Lq: 30 }); }, V(HEAR), { L: 5.4, calm: 0.35, from: PITCH_CLIPS }), hands(t, a) { const l = boneAt(a, 12, 0, 0.03, 0.03); return [[l[0], l[1] + 0.06, l[2] + 0.08, 0.5], null]; } },
  /** Sentado na grama ouvindo, braços em volta dos joelhos. */
  'grass-listen': { full: 1, fn: clipLoop((s, t, a) => { put(s, { gnd: 0, py: 0.125 - 0.95, rp: -12, sp: 30 + 1.5 * breath(t, a, 0.3), hp: -16 + 5 * no(t * 0.22, a.i), hy: 10 * no(t * 0.19, a.i + 4), Lq: 40, Rq: 40 }); }, V(HEAR), { L: 5.6, calm: 0.3, from: PITCH_CLIPS }), feet: (i) => [(i ? -1 : 1) * 0.13, 0, i ? 0.5 : 0.46, 0, i ? -0.15 : 0.15], hands(t, a) { const l = a.T[12], r = a.T[15]; return [[l[0] - 0.11, l[1] - 0.12, l[2] + 0.1, 0.4], [r[0] + 0.08, r[1] - 0.1, r[2] + 0.12, 0.4]]; } },
  /** Sentado na bola ou no banco, cotovelos nas coxas, cabeça baixa. height = topo do assento. */
  'sit-low': { full: 1, fn: clipLoop((s, t, a, o) => { const b = breath(t, a, 0.28); seat(s, H(o, 0.34, a), 4); put(s, { sp: 36 + 2 * b, hp: 24 + 6 * no(t * 0.16, a.i), hy: 6 * no(t * 0.15, a.i + 3), Lq: 30, Rq: 30 }); }, [HEAR['l-no'], clip(3.4, [[0, { hp: 24 }], [0.9, { hp: 8, sp: 22, hy: 10 }], [1.9, { hp: 6, hy: -14 }], [3.4, { hp: 24, sp: 36, hy: 0 }]]), clip(3.2, [[0, { hp: 24 }], [0.6, { ...HH(0.09, 0.42, 0.1, 0.6), hp: 30 }], [2.4, { ...HH(0.1, 0.5, 0.04, 0.8), hp: 34 }], [3.2, { hp: 24 }]])], { L: 6.5, calm: 0.35 }), feet: (i) => [(i ? -1 : 1) * 0.17, 0, i ? 0.3 : 0.36, 0, i ? -0.2 : 0.22], hands(t, a) { if (a.P[34] > 0.3) return null; const l = a.T[12], r = a.T[15]; return [[l[0] - 0.12, l[1] - 0.05, l[2] + 0.1, 0.5], [r[0] + 0.1, r[1] - 0.06, r[2] + 0.1, 0.5]]; } },
  /** Largada: um joelho atrás, mãos quase no chão. */
  'on-marks': { width: 0.13, full: 1, fn(s, t, a, o) { const u = o.up ? 1 : 0; put(s, { rp: 42 + 4 * u, sp: 34, py: -0.3, pz: 0.04, hp: -20 + 3 * no(t, a.i), Ls: 78, Le: 6, Lo: 8, Rs: -34, Re: 74, Ro: 10 }); }, feet: (i) => [(i ? -1 : 1) * 0.12, 0, i ? -0.36 : 0.22, i ? 34 : 6, 0] },
  /** Skipping alto no lugar, mais forte que o `skip`. */
  'knees-high': { width: 0.09, fn(s, t, a, o) { const x = t * (o.rate || 1.9) + a.ph, c = sin(x * TAU), b = abs(c); put(s, { sp: 1, rp: 1, hp: -4, py: -0.03 + 0.055 * b, ry: 9 * c, sy: -18 * c, hy: 9 * c, Ls: 52 * c, Rs: -52 * c, Le: 92 + 12 * c, Re: 92 - 12 * c, Lo: 10, Ro: 10 }); }, feet(i, t, a, o) { const u = fr(t * (o.rate || 1.9) + a.ph + (i ? 0 : 0.5)), w = u < 0.5 ? sin(u * TAU) : 0; return [(i ? -1 : 1) * 0.09, 0.52 * w, 0.03 + 0.22 * w, w > 0 ? 22 * (1 - w) + 6 : 0, 0]; } },
  /** Polichinelo. */
  jacks: { width: 0.1, fn(s, t, a, o) { const x = t * (o.rate || 1.05) + a.ph, u = 0.5 - 0.5 * cos(x * TAU), j = abs(sin(x * TAU)); put(s, { jy: 0.05 * j, py: -0.03 + 0.02 * j, sp: 2, hp: -3, Ls: 6, Rs: 6, Lo: lerp(8, 158, u), Ro: lerp(8, 158, u), Le: lerp(10, 26, u), Re: lerp(10, 26, u) }); }, feet(i, t, a, o) { const x = t * (o.rate || 1.05) + a.ph, u = 0.5 - 0.5 * cos(x * TAU), j = abs(sin(x * TAU)); return [(i ? -1 : 1) * lerp(0.07, 0.36, u), 0.02 * j, 0.03, 14 * j, (i ? -1 : 1) * 0.14]; } },
  /** Prancha com joelho ao peito, alternado. */
  climbers: { full: 1, fn(s, t, a, o) { const x = t * (o.rate || 1.5) + a.ph, c = sin(x * TAU), l = max0(c), r = max0(-c); prone(s, a, 0.53, 0); put(s, { hp: -22, Lh: lerp(0, 132, l), Lk: lerp(3, 118, l), Lf: -20, Rh: lerp(0, 132, r), Rk: lerp(3, 118, r), Rf: -20, Lq: 82, Rq: 82 }); }, hands: (t, a) => [[0.22, 0.055, a.pz + 0.5, 0.3], [-0.22, 0.055, a.pz + 0.51, 0.3]] },
  /** Agachamento com o próprio peso ou lata de cimento no ombro. */
  'air-squat': { width: 0.19, full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.1, n: 9, rest: 4, up: 0.45, hold: 0.05 }), d = q.d; put(s, { py: -0.015 - 0.4 * d, pz: -0.12 * d, rp: 20 * d, sp: 6 + 18 * d + 4 * q.r, hp: -6 - 16 * d + 8 * q.r }); if (o.load) put(s, { ...HH(0.33, 0.24, -0.075, 0.12), Lq: -30, Rq: -30 }); else put(s, { Ls: 112 * d - 2, Rs: 112 * d - 2, Lo: 8, Ro: 8, Le: 14 - 8 * d, Re: 14 - 8 * d }); }, feet: (i) => [(i ? -1 : 1) * 0.2, 0, 0.05, 0, i ? -0.38 : 0.38] },

  // ---- Em dupla: um de frente para o outro, a `gap` unidades (padrão entre parênteses) ----
  /** Mãos nos ombros do outro, panturrilha esticada (1,30). */
  'pair-lean': { full: 1, fn(s, t, a, o) { const e = 0.5 + 0.5 * sin(t * 1.4 + a.ph); a.pg = (o.gap || 1.3) / a.scale; const f = floor(t / 7 + (o.salt || 0)) % 2; a.pf = f; put(s, { rp: 14 + 2 * e, sp: 14 + 3 * e, py: -0.12 - 0.015 * e, pz: 0.12, hp: -12 + 5 * no(t * 0.3, a.i), hy: 8 * no(t * 0.3, a.i + 2), Lq: 10, Rq: 10 }); }, feet(i, t, a) { const back = (a.pf === 1) === !i; return [(i ? -1 : 1) * 0.12, 0, back ? -0.42 : 0.2, 0, 0]; }, hands: (t, a) => { const z = (a.pg || 1.2) - 0.24; return [[0.17, 1.36, z, 0.35], [-0.17, 1.36, z, 0.35]]; } },
  /** Segura o próprio pé atrás, a outra mão no ombro do parceiro (1,05). */
  'pair-quad': { full: 1, fn(s, t, a, o) { const e = 0.5 + 0.5 * sin(t * 1.3 + a.ph); a.pg = (o.gap || 1.05) / a.scale; put(s, { ikR: 0, Rh: -10 - 4 * e, Rk: 128 + 4 * e, Ra: 3, Rf: 30, px: 0.07, rr: -2 + 1.5 * no(t * 1.1, a.i), sp: 4, hp: 4 * no(t * 0.3, a.i), hy: 12 * no(t * 0.3, a.i + 2) }); }, hands(t, a) { const f = a.T[16]; return [[0.02 - 0.17, 1.38, (a.pg || 1) - 0.2, 0.4], [f[0] - 0.02, f[1] - 0.01, f[2] - 0.03, 0.1]]; } },
  /** Deitado de costas com a perna direita no alto; quem empurra está de joelhos aos pés dele (0,80). */
  'pair-ham': { full: 1, fn(s, t, a, o) { const e = 0.5 + 0.5 * sin(t * 0.9 + (o.salt || 0)); a.hamE = e; put(s, { ...AIR, gnd: 1, rp: -90, sp: 6, hp: 16 + 5 * no(t * 0.2, a.i), hy: 12 * no(t * 0.17, a.i), Lh: 2, Lk: 6, La: 6, Lf: 30, Rh: 74 + 14 * e, Rk: 6, Ra: 2, Rf: -8, Ls: 8, Lo: 34, Le: 14, Rs: 8, Ro: 36, Re: 16 }); } },
  'pair-ham-push': { full: 1, fn(s, t, a, o) { const e = 0.5 + 0.5 * sin(t * 0.9 + (o.salt || 0)); kneel(s); put(s, { rp: 8 + 6 * e, sp: 14 + 8 * e, hp: 6, hy: 8 * no(t * 0.3, a.i) }); a.hamE = e; }, hands(t, a, o) { const e = a.hamE || 0, th = (74 + 14 * e) / 57.3, z0 = (o.gap || 0.8) / a.scale, x = (o.side ?? 0.1), Y = 0.12 + 0.8 * sin(th), Z = z0 - 0.8 * cos(th); return [[x + 0.05, Y - 0.03, Z + 0.02, 0.3], [x - 0.02, 0.12 + 0.44 * sin(th) + 0.05, z0 - 0.44 * cos(th) - 0.05, 0.3]]; } },

  // ---- Roda ----
  /** Abraçados em roda, cabeça baixa. n = quantos, R = raio (unidades de cena). */
  'ring-hug': { width: 0.13, full: 1, fn(s, t, a, o) { const w = sin(t * 0.7 + 1.1 * (o.k || 0) * TAU / (o.n || 8)); ring(a, o); put(s, { sp: 16 + 2 * w, rp: 6, hp: 22 + 4 * no(t * 0.25, a.i), px: 0.025 * w, sr: 2 * w, py: -0.03, Lq: 20, Rq: 20 }); }, hands: (t, a) => { const [x, z] = a.ring || [0.8, 0]; return [[x - 0.12, 1.34, z - 0.07, 0.75], [-x + 0.12, 1.33, z - 0.07, 0.75]]; } },
  /** De mãos dadas, olhos fechados. */
  'ring-pray': { width: 0.12, full: 1, fn(s, t, a, o) { const w = sin(t * 0.55 + (o.k || 0)); ring(a, o); put(s, { sp: 4 + w, hp: 26 + 3 * no(t * 0.2, a.i), px: 0.015 * w, Lq: 10, Rq: 10 }); }, hands: (t, a) => { const [x, z] = a.ring || [0.8, 0], y = 0.93 + 0.01 * sin(t * 1.1); return [[x / 2, y, z / 2 + 0.05, 0.25], [-x / 2, y, z / 2 + 0.05, 0.25]]; } },
  /** Mão direita no meio da roda, balançando com a contagem. */
  'ring-hands': { width: 0.15, full: 1, fn(s, t, a, o) { const b = abs(sin(t * 2.6)); ring(a, o); a.rb = b; put(s, { sp: 24, rp: 10, py: -0.07 - 0.02 * b, pz: 0.08, hp: -8 + 5 * b, sy: 14, hy: -8, Lq: 10, Rq: 0 }); }, hands: (t, a, o) => [[(a.ring || [0.8])[0] - 0.14, 1.3, (a.ring || [0, 0])[1] - 0.06, 0.7], [0.03, 1.02 - 0.09 * (a.rb || 0) + 0.012 * ((o.k || 0) % 5), (o.R || 1) / a.scale - 0.12, 0.3]] },

  // ---- Comissão ----
  /** Treinador orientando: catorze gestos sorteados sobre o braço cruzado. */
  'coach-talk': { width: 0.16, fn: clipLoop((s, t, a) => { soft(s, t, a); s('hy', 20 * no(t * 0.26, a.i)); const q = sm(no(t * 0.12, a.i + 7) * 2 + 0.6); put(s, { LX: lerp(0.2, -0.09, q), LY: lerp(-0.17, 0.03, q), LZ: lerp(0.05, 0.19, q), LI: 1, LP: lerp(0.62, 1.75, q), RX: lerp(-0.2, 0.1, q), RY: lerp(-0.17, 0.075, q), RZ: lerp(0.05, 0.225, q), RI: 1, RP: lerp(0.62, 1.85, q), Lq: 4, Rq: 4 }); }, V(COACH), { L: 4.4, calm: 0.12, from: PITCH_CLIPS }) },
  /** Bronca: corpo à frente, dedo em riste. */
  scold: { width: 0.17, fn: clipLoop((s, t, a) => { idle(s, t, a, 0.7); put(s, { sp: 9 + 3 * no(t * 1.4, a.i), hp: -8, hy: 6 * no(t * 0.9, a.i), ...HIP.L, Rs: 74 + 14 * sin(t * 7), Ro: 12, Re: 38 - 14 * sin(t * 7), Rq: 0 }); }, [COACH['c-stop'], COACH['c-think'], COACH['c-no'], COACH['c-push'], COACH['c-far-call']], { L: 3.6, calm: 0.3, from: PITCH_CLIPS }) },
  /** Cronômetro na mão: olha o visor, olha o atleta, balança a cabeça na contagem. */
  timing: { width: 0.15, fn(s, t, a) { const u = fr(t / 5 + a.ph), g = win(u * 5, 0.2, 3.1, 0.35); idle(s, t, a, 0.7); put(s, { ...RH(0.05, 0.05 + 0.02 * g, 0.31, 0.2), ...LH(0.19, -0.17, 0.05, 0.62), hp: lerp(-2, 24, g) + 2.5 * abs(sin(t * 3.1)) * g, hy: lerp(16 * no(t * 0.3, a.i), -5, g), sp: 3 + 3 * g, Rq: 20 }); } },

  // ---- Briga de treino ----
  /** Peito inflado, encarando e falando. */
  argue: { width: 0.16, fn: clipLoop((s, t, a) => { const j = no(t * 2.1, a.i); put(s, { sp: 6 + 4 * j, pz: 0.04 + 0.03 * j, hp: -10, hr: 8 * no(t * 0.9, a.i), hy: 6 * no(t * 1.3, a.i + 2), Ls: 20 + 26 * abs(j), Rs: 24 + 30 * abs(no(t * 1.8, a.i + 4)), Lo: 40, Ro: 38, Le: 62 - 24 * j, Re: 58, Lw: 40, Rw: 40, Lq: -20, Rq: -20 }); }, [CHAT['t-point-mate'], COACH['c-stop'], COACH['c-think'], clip(1.6, [[0, OUT], [0.3, { ...arms(30, 60, 30, 60), sp: 14, pz: 0.1, hp: -16 }], [0.9, { ...arms(26, 66, 26, 60) }], [1.6, OUT]])], { L: 2.7, calm: 0.15, from: PITCH_CLIPS }) },
  /** Abre os braços entre dois, uma palma em cada peito. `gap` = distância de cada um. */
  separate: { width: 0.22, full: 1, fn(s, t, a) { const j = no(t * 1.6, a.i); a.sj = j; put(s, { py: -0.07, sp: 6, sr: 4 * j, px: 0.04 * j, hy: 40 * sm(no(t * 0.7, a.i) * 2) - 20, hp: -4, Lq: -46, Rq: -46 }); }, hands: (t, a, o) => { const g = (o.gap || 0.8) / a.scale - 0.17, j = 0.03 * (a.sj || 0); return [[g + j, 1.27, 0.1, 0.4], [-g + j, 1.26, 0.1, 0.4]]; } },
  /** Segura o colega por trás, braços em volta (ele está a 0,42 à frente). */
  'hold-back': { width: 0.2, full: 1, fn(s, t, a) { const j = no(t * 1.9, 3); put(s, { sp: 8, rp: -8, py: -0.09, pz: -0.05 + 0.03 * j, hp: 2, hy: 24, sr: 3 * j }); }, feet: (i) => [(i ? -1 : 1) * 0.2, 0, i ? -0.26 : 0.1, 0, i ? -0.3 : 0.2], hands: (t, a) => { const j = 0.02 * no(t * 1.9, 3); return [[0.05, 1.2 + j, 0.56, 0.45], [-0.06, 1.12 + j, 0.57, 0.45]]; } },
  /** Seguro pelos colegas, ainda querendo ir. */
  'held-back': { width: 0.18, full: 1, fn: clipLoop((s, t, a) => { const j = no(t * 1.9, 3), q = no(t * 2.4, a.i); put(s, { rp: 10 + 4 * q, sp: 12 + 6 * q, py: -0.05, pz: 0.05 + 0.04 * j, hp: -14, hy: 8 * q, sr: 3 * j, Ls: 34, Lo: 46, Le: 40, Rs: 82 + 16 * sin(t * 6), Ro: 10, Re: 20 }); }, [COACH['c-stop'], CHAT['t-point-mate']], { L: 3, calm: 0.3, from: PITCH_CLIPS }), feet: (i) => [(i ? -1 : 1) * 0.16, 0, i ? -0.22 : 0.16, i ? 14 : 0, i ? -0.2 : 0.1] },

  // ---- Resenha ----
  /** Rindo e contando história em pé. */
  banter: { width: 0.14, fn: clipLoop((s, t, a) => { soft(s, t, a); const v = hash(a.i * 5.1); if (v < 0.4) put(s, HIP.L); else if (v < 0.7) put(s, { LX: -0.09, LY: 0.03, LZ: 0.19, LI: 1, LP: 1.75, RX: 0.1, RY: 0.075, RZ: 0.225, RI: 1, RP: 1.85 }); s('hp', -3 + 4 * abs(sin(t * 3)) * sm(no(t * 0.5, a.i))); }, V(CHAT), { L: 4.4, calm: 0.12, from: PITCH_CLIPS }) },
  /** Sentado na grama, apoiado nas mãos, rindo. */
  'grass-lounge': { full: 1, fn: clipLoop((s, t, a) => { const b = breath(t, a, 0.3); put(s, { gnd: 0, py: 0.125 - 0.95, rp: -26, sp: 6 + 2 * b, hp: 4 + 6 * no(t * 0.24, a.i), hy: 26 * no(t * 0.2, a.i + 4), Lq: 70, Rq: 70 }); a.lg = 1; }, [clip(2.4, [[0, { hp: 4 }], [0.4, { hp: -24, sp: -4 }], [0.7, { hp: -14, sp: 4 }], [1.0, { hp: -24, sp: -4 }], [1.3, { hp: -12 }], [2.4, { hp: 4, sp: 6 }]]), HEAR['l-mate'], HEAR['l-nod']], { L: 4.6, calm: 0.2, from: PITCH_CLIPS }), feet: (i, t, a) => [(i ? -1 : 1) * 0.12, 0, i ? 0.52 : 0.72, i ? 0 : -6, i ? -0.2 : 0.3 + 0.1 * no(t * 0.9, a.i)], hands: () => [[0.24, 0.05, -0.32, 0.1], [-0.24, 0.05, -0.3, 0.1]] },
};
function max0(v) { return v > 0 ? v : 0; }
/** Onde está o vizinho da roda, no referencial de quem está nela virado para o centro. */
function ring(a, o) { const n = o.n || 8, R = (o.R || 1.2) / a.scale, w = TAU / n; a.ring = [R * sin(w), R * (1 - cos(w))]; }

