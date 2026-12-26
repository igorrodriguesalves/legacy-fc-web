// Treinador, banco, aquecimento e gente de beira de campo: gandula, massagista, roupeiro e quem corre atrás do caramelo.
// Mesmas convenções de actors-moves.js; montadores e recursos extras em moves-show-rig.js.
import { TAU, sin, cos, abs, floor, lerp, cl, sm, fr, hash, no, win, hit, LA, RA, AR, LH, RH, HH, LL, RL, LG, AIR, STAND, REST, steps, put, on, BONE } from './moves-show-rig.js';

const KNEE = -0.455, HEAD = (y = 0.5) => HH(0.13, y, 0.05, 0.8), MOUTH = HH(0.105, 0.27, 0.215, -0.35);
const knee2 = (t0, t1, t2) => steps([[t1 + 0.22, 0.13, -0.36, { d: 0.26, p: 74, lift: 0.04 }], [t2 - 0.18, 0.13, 0.3, { d: 0.32, lift: 0.08 }], [t2 + 0.34, 0.115, 0.09, { d: 0.26 }]], [[t1, 0.13, -0.36, { d: t1 - t0, p: 74, lift: 0.05 }], [t2 + 0.14, 0.115, 0.02, { d: 0.3, lift: 0.1 }]]);
const knee1 = (t0, t1, t2, w = 0.12) => steps([[t0 + 0.1, w, 0.3, { d: 0.26 }], [t2 + 0.1, 0.115, 0.09, { d: 0.3 }]], [[t1, w, -0.36, { d: t1 - t0, p: 74, lift: 0.05 }], [t2, 0.115, 0.02, { d: 0.32, lift: 0.1 }]]);
const wide = (t0, t1, w = 0.2) => steps([[t0, w, 0.1, { d: 0.22 }], [t1, 0.115, 0.09]], [[t0 + 0.08, w, -0.02, { d: 0.22 }], [t1 + 0.14, 0.115, 0.02]]);

// A reação só troca a parte de cima do corpo. A subida do assento, a volta e os
// apoios continuam iguais em cada lugar, inclusive no banco de degrau mais alto.
function disbelief(v, q, z) {
  const pose = (u, a, b) => [q + u, { ...a, ...b }];
  switch (v) {
    case 1: // quase comemorou. Leva as duas mãos à boca e solta o ar.
      return [pose(.78, AR(108, 28, 40), { hp: -9 }), pose(1.12, MOUTH, { sp: 5, hp: -3 }),
        pose(1.7, MOUTH, { sp: 13, hp: 4, sr: -4, pz: z, py: -.045 })];
    case 2: // procura o companheiro do lado com os braços abertos
      return [pose(.78, AR(82, 49, 28), { sp: 1 }), pose(1.15, HH(.46, .02, .31, -.4), { sy: 11, hy: 18 }),
        pose(1.7, HH(.42, -.09, .29, -.2), { sp: 5, hy: 31, sy: 16, pz: z, py: -.02 })];
    case 3: // uma mão na testa, a outra cai
      return [pose(.77, AR(126, 25, 24), { sp: -5, hp: -10 }), pose(1.09, RH(.07, .4, .19, .55), { ...LA(40, 22, 32), hp: -5, hr: -6 }),
        pose(1.7, RH(.07, .42, .16, .55), { ...LA(8, 10, 19), sp: 14, hp: 13, sr: 5, pz: z, py: -.04 })];
    default:
      return [pose(.8, AR(156, 30, 14), { sp: -9, hp: -16 }), pose(1.15, HEAD(), { sp: -8, hp: -14, py: -.02 }),
        pose(1.7, HEAD(.49), { sp: 8, hp: 12, sr: 4, pz: z, py: -.03 })];
  }
}

// Ações sem deslocamento. A mão aponta o corredor antes de o olhar voltar à bola.
const instruction = (dur, keys) => ({ contact: .46, dur, in: .17, out: .36, maxv: 1.2, keys: [[0, REST], ...keys, [dur, REST]] });
export const BENCH_ACTS = {
  'coach-width': () => instruction(2.7, [
    [.29, { ...HH(.08, .05, .35), sp: 8, hp: -6, py: -.035 }],
    [.62, { ...HH(.60, .13, .16, -.1), sp: 2, hy: 25 }],
    [1.02, { ...HH(.21, .08, .32), sp: 6, hy: 5 }],
    [1.39, { ...HH(.64, .12, .11, -.1), hp: -6, hy: -26, sy: -8 }],
    [1.96, { ...HH(.54, .06, .17), sy: -4, hy: -7 }],
  ]),
  'coach-switch': () => instruction(2.8, [
    [.36, { ...LH(.09, .26, .16), ...RH(.46, .16, .25), sy: -18, hy: -15, sp: 6 }],
    [.68, { ...RH(-.02, .43, .34), sy: 4, hy: 26, sr: -5 }],
    [1.03, { ...RH(-.31, .14, .29), ...LA(6, 31, 22), LI: 0, sy: 26, sr: 1, hp: -3 }],
    [1.39, { ...RH(-.11, .08, .32), sy: 17, hy: 17 }],
    [1.66, { ...RH(-.32, .13, .30), sy: 28, sp: 9, hp: -6 }],
    [2.16, { ...RH(-.21, .04, .28), sy: 17, sp: 6, hy: 8 }],
  ]),
  'coach-hold': () => instruction(2.45, [
    [.29, { ...HH(.28, .18, .35), Rq: -45, Lq: -45, sp: 5 }],
    [.62, { ...HH(.3, -.12, .37), sp: 14, hp: -9, py: -.05 }],
    [.96, { ...HH(.24, .12, .35), sp: 6, hp: -3, py: -.01, hy: -14 }],
    [1.28, { ...HH(.29, -.16, .4), sp: 15, hp: -10, py: -.06, hy: 7 }],
    [1.8, { ...HH(.32, -.12, .36), sp: 9, py: -.035, hy: 18 }],
  ]),
  'coach-relief': () => instruction(2.85, [
    [.35, { ...RH(.04, .24, .19), ...LA(45, 19, 23), sp: 16, hp: -12, py: -.08 }],
    [.78, { ...RH(.05, .22, .18), ...LA(9, 18, 25), sp: -7, hp: -16, py: 0 }],
    [1.29, { ...RH(.03, .03, .16), sp: -3, hp: -6, hr: -6 }],
    [1.84, { ...RH(.04, .05, .15), sp: 11, hp: 9, py: -.025 }],
    [2.32, { ...RH(.10, -.11, .18), sp: 7, hp: -3 }],
  ]),
  'coach-salute': () => instruction(2.65, [
    [.25, { ...HH(.16, .16, .29), sp: 9, hp: -8 }],
    [.4, { ...HH(.036, .19, .32, -.10), sp: 11, py: -.03 }],
    [.55, { ...HH(.16, .18, .30), sp: 6 }],
    [.71, { ...HH(.036, .19, .32, -.10), sp: 10, py: -.035 }],
    [.88, { ...HH(.16, .17, .29), sp: 5 }],
    [1.07, { ...HH(.036, .18, .32, -.10), sp: 9, py: -.02 }],
    [1.41, { ...RH(.27, .53, .21), ...LA(22, 20, 60), LI: 0, Rq: -10, sp: 3, hy: -10 }],
    [1.88, { ...RH(.29, .48, .29), hp: 3, hy: 3 }],
  ]),
  // ---- Treinador ----
  /** Grita com as mãos em concha e completa a ordem com o braço. */
  'coach-shout': () => ({ contact: 0.45, dur: 3.2, in: 0.18, out: 0.4, maxv: 1, keys: [[0, REST], [0.4, { ...MOUTH, sp: -3, hp: -8 }], [0.55, { ...MOUTH, sp: 14, hp: -16, py: -0.04 }], [0.95, { ...MOUTH, sp: 12, hy: 14 }], [1.1, { ...MOUTH, sp: 3, hy: 4, py: 0 }], [1.25, { ...MOUTH, sp: 15, hp: -16, hy: -8, py: -0.04 }], [1.6, { ...MOUTH, sp: 12 }], [1.95, { LI: 0, RI: 0, Rs: 60, Ro: 40, Re: 80, Ls: 14, Lo: 24, Le: 50, sp: 4, hy: 0, py: 0, sy: -14 }], [2.2, { Rs: 88, Ro: 34, Re: 8, sp: 12, sy: 8, hp: -12 }], [2.45, { Rs: 70, Ro: 14, Re: 40, sp: 6 }], [2.65, { Rs: 90, Ro: 34, Re: 8, sp: 12 }], [3.2, { ...REST, LI: 0, RI: 0 }]] }),
  /** Não acredita: braços abertos para o campo, vira para o banco e pergunta se alguém viu aquilo. */
  'coach-disbelief': () => ({ contact: 0.4, dur: 4.0, in: 0.16, out: 0.4, still: 1, turn: [[0, 0], [1.35, 0], [1.9, 160], [3.1, 160], [3.7, 0]], feet: (i, t) => { const k = sm((t - 1.35) / 0.56) - sm((t - 3.1) / 0.6), r = k * 160 / 180 * Math.PI, sg = i ? -1 : 1, x = sg * 0.14, z = i ? 0 : 0.07, m = k > 0.001 && k < 0.999 ? 1 : 0; return [x * cos(r) + z * sin(r), m * 0.05 * abs(sin(k * TAU + (i ? 0 : 1.57))), -x * sin(r) + z * cos(r), m * 14, r + sg * 0.2]; }, keys: [[0, REST], [0.38, { ...AR(28, 64, 30, 60), sp: 12, hp: -18, py: -0.06, Lq: -20, Rq: -20 }], [0.7, { ...AR(18, 52, 50, 56), sp: 4, py: -0.02 }], [1.05, { ...AR(32, 70, 24, 60), sp: 12, py: -0.06 }], [1.5, { ...AR(14, 40, 60, 50), sp: 0, py: 0 }], [2.0, { ...AR(36, 50, 50, 66), sp: 8, hp: -8, hr: 9 }], [2.35, { ...AR(26, 40, 70, 60), hr: -8, sp: 3 }], [2.7, { ...AR(38, 54, 46, 66), hr: 6, sp: 9 }], [3.2, { ...HEAD(0.49), sp: -4, hp: -8, hr: 0, LI: 1, RI: 1 }], [3.6, { ...HEAD(0.47), sp: 6, hp: 12 }], [4.0, { ...REST, ...HH(0.21, -0.28, 0.05, 0.75) }]] }),
  /** Chuta a garrafa d'água e se arrepende do dedo. A garrafa sai em `contact`, à frente do pé direito. */
  'coach-kick-bottle': () => ({ contact: 0.56, dur: 3.0, in: 0.1, out: 0.4, still: 1, keys: [[0, { ...REST, ikR: 1, ...RL(0, 20) }], [0.22, { ...AR(4, 34, 60), sp: 10, hp: 20, py: -0.05 }], [0.42, { ikR: 0, ...RL(-26, 66, 20, 5), Ls: 24, Lo: 60, Rs: -24, Ro: 34, sy: -16, sp: 6 }], [0.56, { ikR: 0, ...RL(34, 14, 10, -2), sy: 8, sp: 10, Ls: -4, Rs: 14, hp: 16 }], [0.72, { ikR: 0, ...RL(62, 18, 10, -4), sy: 18, sp: 2, hp: -6 }], [1.0, { ikR: 0, ...RL(20, 34, 0, 2), sy: 0 }], [1.12, { ikR: 1 }], [1.3, { ...AR(90, 44, 50), sp: -6, hp: -14 }], [1.5, { ...AR(-14, 34, 14), sp: 18, hp: 12, py: -0.05 }], [1.9, { ...HH(0.21, -0.28, 0.05, 0.75), sp: 4, hp: 6, hy: 40, py: 0 }], [2.4, { ...HH(0.21, -0.28, 0.05, 0.75), sp: 8, hp: 22, hy: 0 }], [3.0, { ...REST, ikR: 1, ...HH(0.21, -0.28, 0.05, 0.75) }]], feet: (i, t) => (i ? (t < 1.08 ? null : [-0.115, 0, 0.08, 0, -0.16]) : [0.115, 0, 0.09, 0, 0.24]) }),
  /** Cai de joelhos na área técnica: os punhos no alto (gol) ou as mãos na cabeça (opts.sad). */
  'coach-knees': (o) => ({ contact: 0.85, dur: 4.4, in: 0.16, out: 0.4, still: 1, feet: knee2(0.3, 0.7, 3.7), keys: o.sad ? [[0, REST], [0.36, { ...HEAD(), sp: -10, hp: -16 }], [1.0, { ...HEAD(0.48), py: KNEE, sp: 14, hp: 16 }], [2.0, { ...HEAD(0.46), py: KNEE - 0.02, sp: 24, hp: 24, sr: 4 }], [2.9, { ...HH(0.075, 0.27, 0.185, -0.7), py: KNEE - 0.02, sp: 26, hp: 26, sr: 0 }], [3.5, { ...HH(0.16, -0.16, 0.28, 0.4), py: KNEE, sp: 14, hp: 8 }], [4.4, { ...REST, hp: 14 }]] : [[0, REST], [0.3, { ...AR(60, 20, 110), sp: 14, hp: 4, py: -0.14 }], [0.9, { py: KNEE, ...AR(150, 24, 26), sp: -8, hp: -26 }], [1.15, { ...AR(96, 14, 112), sp: 10, hp: -10 }], [1.4, { ...AR(166, 18, 8), sp: -13, hp: -32 }], [1.7, { ...AR(100, 14, 112), sp: 12, hp: -8 }], [1.95, { ...AR(168, 18, 6), sp: -14, hp: -34 }], [2.8, { ...AR(158, 26, 12), sp: -12, hp: -30, sr: 4 }], [3.3, { py: KNEE, ...HH(0.1, 0.3, 0.2, -0.6), sp: 16, hp: 14, sr: 0 }], [3.8, { py: -0.26, LI: 0, RI: 0, ...AR(30, 16, 60), sp: 18, hp: 0 }], [4.4, REST]] }),
  /** "Sobe! Sobe!": empurra o time com os dois braços. */
  'coach-push-up': () => ({ contact: 0.4, dur: 2.6, in: 0.16, out: 0.38, maxv: 1.4, keys: [], proc(s, t) { const w = fr((t - 0.12) / 0.7), u = w < 0.42 ? sm(w / 0.42) : 1 - sm((w - 0.42) / 0.5); put(s, HH(lerp(0.18, 0.24, u), lerp(-0.02, 0.2, u), lerp(0.2, 0.5, u), -0.2)); s('sp', lerp(2, 15, u)); s('hp', -10); s('Lq', lerp(20, -44, u)); s('Rq', lerp(20, -44, u)); s('py', -0.05 * u); s('pz', 0.05 * u); s('hy', 16 * sin(t * 1.7)); } }),
  /** "Fecha! Junta!": os braços vêm de fora para dentro. */
  'coach-squeeze': () => ({ contact: 0.45, dur: 2.7, in: 0.16, out: 0.38, maxv: 1.4, keys: [], proc(s, t) { const w = fr((t - 0.1) / 0.78), u = w < 0.45 ? sm(w / 0.45) : 1 - sm((w - 0.45) / 0.5); put(s, HH(lerp(0.52, 0.12, u), 0.1, lerp(0.22, 0.4, u), lerp(0.1, -0.2, u))); s('sp', lerp(2, 11, u)); s('hp', -8); s('py', -0.05 * u); s('hy', 14 * sin(t * 1.4)); } }),
  /** "Olho nele!": dois dedos nos olhos e aponta. */
  'coach-eyes': () => ({ contact: 0.4, dur: 2.8, in: 0.16, out: 0.38, maxv: 1.2, keys: [[0, REST], [0.36, { ...RH(0.075, 0.33, 0.2, -0.5), hp: 4, sp: 4 }], [0.56, { ...RH(0.09, 0.3, 0.28, -0.5) }], [0.74, { ...RH(0.075, 0.33, 0.2, -0.5), hp: 8 }], [1.05, { RI: 0, Rs: 90, Ro: 20, Re: 5, sp: 12, sy: 10, hp: -8 }], [1.3, { Rs: 78, Re: 24 }], [1.5, { Rs: 92, Re: 4 }], [1.9, { ...RH(0.14, 0.42, 0.1, 0.6), sp: 4, sy: 0, hp: 0 }], [2.1, { ...RH(0.2, 0.42, 0.16, 0.6) }], [2.8, { ...REST, RI: 0 }]] }),
  /** Comemora para dentro: puxa o punho três vezes e já pede concentração. */
  'coach-fist': () => ({ contact: 0.3, dur: 3.0, in: 0.12, out: 0.38, maxv: 1.6, keys: [[0, REST], [0.14, { Rs: 70, Ro: 14, Re: 70, sp: -4, hp: -10 }], [0.32, { Rs: 6, Ro: 14, Re: 122, sp: 20, py: -0.1, sy: 8, Ls: 20, Lo: 24, Le: 90 }], [0.54, { Rs: 64, Re: 76, sp: 4, py: -0.02, sy: -4 }], [0.72, { Rs: 4, Re: 124, sp: 22, py: -0.11, sy: 8 }], [0.94, { Rs: 64, Re: 76, sp: 4, py: -0.02, sy: -4 }], [1.14, { Rs: 2, Re: 126, sp: 24, py: -0.13, sy: 9, hp: 6 }], [1.6, { ...AR(20, 24, 60), sp: 4, py: 0, sy: 0, hp: -10 }], [2.0, { ...HH(0.15, 0.46, 0.04, 0.8), sp: 6, hp: -4 }], [2.25, { ...HH(0.22, 0.44, 0.12, 0.7) }], [2.5, { ...HH(0.15, 0.46, 0.04, 0.8) }], [3.0, { ...REST, LI: 0, RI: 0 }]] }),
  /** Corrida solta de gol: salta de punho fechado duas vezes. */
  'coach-leap': () => ({ contact: 0.4, dur: 2.2, in: 0.1, out: 0.36, maxv: 4, keys: [], proc(s, t) { const j = (q) => { const u = (t - q) / 0.44; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; }, h = Math.max(j(0.2), j(0.92)), c = Math.max(win(t, 0.02, 0.24, 0.1), win(t, 0.62, 0.96, 0.12), win(t, 1.32, 1.62, 0.12)); s('jy', 0.3 * h); s('py', -0.18 * c * (1 - h)); s('sp', 18 * c - 9 * h); s('hp', -14); const u = Math.max(sm(h * 1.6), 0.3); s('Rs', lerp(40, 168, u)); s('Re', lerp(120, 12, u)); s('Ro', 14); s('Ls', lerp(20, 130, u)); s('Le', lerp(110, 40, u)); s('Lo', 26); } }),

  // ---- Banco: sentado em sit (assento a 0,54), pés plantados em z 0,42 ----
  /** Quase gol: o banco levanta junto, e a mão vai à cabeça na hora de sentar. opts.goal: sobe e pula. opts.late: atraso. opts.step: passo à frente ao levantar, para sair de baixo da cobertura; opts.height: assento. */
  'bench-rise': (o, a) => { const y0 = (o.height || 0.54) / a.scale + 0.125 - 0.95, q = o.late || 0, st = (o.step || 0) / a.scale, zz = 0.36 + st; return { contact: q + 0.42, dur: q + (o.goal ? 1.5 : 3.0), in: 0.12, out: o.goal ? 0.2 : 0.4, still: 1, feet: (i, t) => { const u = t - q, d = i ? 0.09 : 0, f = st * (sm((u - 0.16 - d) / 0.24) - (o.goal ? 0 : sm((u - 1.75 - d) / 0.28))), mv = st && ((u > 0.16 + d && u < 0.4 + d) || (!o.goal && u > 1.75 + d && u < 2.03 + d)); return [(i ? -1 : 1) * 0.15, mv ? 0.06 : 0, (i ? 0.38 : 0.42) + f, 0, (i ? -1 : 1) * 0.12]; }, keys: [[0, { ...REST, ...STAND, py: y0, rp: 0, sp: 13, hp: -8, ...HH(0.13, -0.2, 0.36, 0.25) }], [q + 0.01, { sp: 14 }], [q + 0.18, { py: y0 + 0.04, pz: 0.12, sp: 36, hp: -24, LI: 1, RI: 1 }], [q + 0.42, { py: -0.02, pz: zz, sp: -6, hp: -12, LI: 0, RI: 0, ...AR(150, 26, 20) }], ...(o.goal ? [[q + 0.62, { py: -0.14, sp: 12, ...AR(110, 24, 90) }], [q + 0.8, { py: 0, jy: 0.22, sp: -8, ...AR(168, 20, 8), LI: 0, RI: 0, pz: zz }], [q + 1.0, { jy: 0, py: -0.1, sp: 10, ...AR(120, 24, 80) }], [q + 1.5, { ...REST, pz: zz }]] : [...disbelief(o.v, q, zz), [q + 2.15, { ...HH(.16, .09, .29), py: y0 + 0.16, pz: 0.12, sp: 34, sr: 0 }], [q + 2.45, { ...HH(0.13, -0.12, 0.36, 0.3), py: y0 - 0.01, pz: 0, sp: 24, hp: 10 }], [q + 3.0, { py: y0, sp: 13, hp: 2, ...HH(0.13, -0.2, 0.36, 0.25) }]])] }; },

  // ---- Beira de campo ----
  /** Gandula devolve a bola com as duas mãos. A bola sai em `contact`. */
  'boy-throw': () => ({ contact: 0.62, dur: 1.5, in: 0.12, out: 0.34, still: 1, release: 0.62, feet: steps([[0.55, 0.12, 0.3, { d: 0.26 }], [1.35, 0.115, 0.09]], []), keys: [[0, { ...REST, ...HH(0.11, 0.02, 0.26, 0) }], [0.34, { ...HH(0.11, -0.12, 0.1, 0.5), sp: 22, py: -0.12, hp: -16 }], [0.62, { ...HH(0.13, 0.24, 0.46, 0), sp: 2, py: 0, hp: -12, pz: 0.08 }], [0.85, { ...HH(0.17, 0.32, 0.42, 0), sp: -4 }], [1.5, { ...REST, LI: 0, RI: 0 }]] }),
  /** Cera: faz que vai entregar, esconde a bola nas costas, olha para o outro lado e só então rola. */
  'boy-stall': () => ({ contact: 4.35, dur: 5.2, in: 0.2, out: 0.36, still: 1, release: 4.35, keys: [[0, { ...REST, ...HH(0.12, 0.02, 0.24, 0) }], [0.6, { ...HH(0.13, 0.06, 0.46, 0), sp: 12, hp: -8 }], [0.85, { ...HH(0.13, 0.06, 0.47, 0) }], [1.1, { ...HH(0.12, 0.02, 0.22, 0), sp: -6, hp: 0 }], [1.5, { ...HH(0.12, 0.02, 0.22, 0), sy: 34, hy: 40, sp: 0 }], [2.2, { ...HH(0.12, 0.0, 0.22, 0), sy: 36, hy: 44, hp: -16 }], [2.6, { sy: 10, hy: -20, hp: 0 }], [3.0, { ...HH(0.12, 0.02, 0.22, 0), sy: 0, hy: 0, sp: -3, hr: 10, py: -0.02 }], [3.5, { ...HH(0.13, 0.06, 0.44, 0), sp: 8, hr: 0 }], [4.0, { ...HH(0.12, -0.2, 0.16, 0.5), sp: 34, py: -0.2, hp: -20 }], [4.35, { ...HH(0.13, -0.28, 0.5, 0), sp: 48, py: -0.28, hp: -34 }], [4.6, { ...HH(0.18, -0.1, 0.46, 0), sp: 26, py: -0.1 }], [5.2, { ...REST, LI: 0, RI: 0 }]] }),
  /** Massagista: ajoelha, spray no tornozelo, sacode e dá a palmada de "tá novo". Paciente a 0,55 à frente. */
  'medic-spray': () => ({ contact: 0.8, dur: 4.2, in: 0.2, out: 0.38, still: 1, feet: knee1(0.2, 0.6, 3.6, 0.15), prop: ['bottle', { color: '#e8e4da' }, 0.5, 3.0], keys: [[0, REST], [0.65, { py: KNEE, sp: 22, hp: 20, rp: 5, ...LH(0.1, -0.24, 0.42, 0.2), ...RH(0.1, -0.02, 0.38, 0.1) }], [3.0, { py: KNEE, sp: 24, hp: 22, ...LH(0.1, -0.24, 0.42, 0.2), ...RH(0.1, -0.04, 0.38, 0.1) }], [3.3, { ...RH(0.02, 0.06, 0.34, 0.4), hp: 0 }], [3.45, { ...RH(0.0, -0.2, 0.46, 0.2), hp: 10 }], [3.75, { LI: 0, RI: 0, py: -0.3, sp: 22, hp: 0 }], [4.2, { ...REST, LI: 0, RI: 0 }]], hands(t) { const k = win(t, 0.9, 2.95, 0.2), w = sin(t * 7), z = 0.05 * sin(t * 2.2); return k > 0 ? [null, [-0.05 + z, 0.42 + 0.025 * w, 0.52 + 0.03 * cos(t * 7), 0.15, k]] : null; } }),
  /** Massagista pede a troca: gira um braço no outro para o banco. */
  'medic-sub': () => ({ contact: 0.4, dur: 2.6, in: 0.18, out: 0.4, maxv: 1.4, keys: [], proc(s, t) { const w = t * TAU * 1.5; put(s, { LX: 0.16, LY: 0.2 + 0.085 * sin(w), LZ: 0.3 + 0.085 * cos(w), LI: 1, LP: 0.5, RX: -0.16, RY: 0.2 - 0.085 * sin(w), RZ: 0.3 - 0.085 * cos(w), RI: 1, RP: 0.5 }); s('sp', 2); s('hp', -10); s('hy', 10 * sin(t * 1.4)); } }),
  /** Roupeiro: abaixa, junta o material do chão e levanta com a mão nas costas. */
  'kit-pick': () => ({ contact: 0.8, dur: 2.8, in: 0.2, out: 0.4, still: 1, feet: wide(0.4, 2.6, 0.17), keys: [[0, REST], [0.8, { py: -0.34, rp: 26, sp: 50, hp: 6, pz: -0.12, Rs: 74, Ro: 4, Re: 6, ...LH(0.2, -0.24, 0.12, 0.6) }], [1.15, { Rs: 64, Re: 20, sp: 48, py: -0.32 }], [1.4, { Rs: 78, Re: 4, sp: 52, py: -0.35 }], [2.0, { py: -0.04, rp: 0, sp: 4, pz: 0, hp: -8, Rs: 20, Re: 70, LX: 0.12, LY: -0.24, LZ: -0.12, LI: 1, LP: 0.6 }], [2.35, { sp: -9, LI: 1, hp: -12 }], [2.8, { ...REST, LI: 0 }]] }),
  /** Joga a toalha ou a garrafa por baixo para alguém. Sai em `contact`. */
  'kit-toss': () => ({ contact: 0.55, dur: 1.5, in: 0.14, out: 0.36, still: 1, keys: [[0, { ...REST, ...RH(0.14, 0.0, 0.3, -0.2) }], [0.32, { RI: 0, Rs: -40, Ro: 10, Re: 10, sp: 18, sy: -16, py: -0.08 }], [0.55, { RI: 0, Rs: 70, Ro: 6, Re: 6, sp: 6, sy: 10, py: 0, hp: -8 }], [0.8, { Rs: 104, Re: 16, sp: -2 }], [1.5, { ...REST, RI: 0 }]] }),
  /** Chama o cachorro: agacha, bate na coxa e estala os dedos. */
  'dog-lure': () => ({ contact: 0.7, dur: 4.0, in: 0.2, out: 0.38, still: 1, feet: wide(0.35, 3.6, 0.17), keys: [[0, REST], [0.65, { py: -0.4, rp: 14, sp: 30, hp: -18, pz: -0.08, ...LH(0.2, -0.14, 0.34, 0.3), ...RH(0.14, -0.04, 0.46, 0) }], [3.3, { py: -0.4, rp: 14, sp: 32, hp: -16, pz: -0.08 }], [4.0, { ...REST, LI: 0, RI: 0 }]], hands(t) { const k = win(t, 0.7, 3.4, 0.2), w = hit(fr(t / 0.42) * 0.42, 9), v = t > 2 ? 1 : 0; return [null, v ? [-0.12 + 0.03 * sin(t * 15), 0.62 + 0.05 * w, 0.62, 0.1, k] : [-0.17, 0.52 + 0.14 * (1 - w), 0.42, 0.3, k]]; } }),
  /** Dá o bote no cachorro e fica com a grama na mão. Levanta sozinho, com a mão vazia. */
  'dog-lunge': (o, a) => { const d = 1.6 + a.speed * 0.2; return { contact: 0.44, dur: 2.7, in: 0.07, out: 0.26, root: [[0, 0, 0], [0.2, 0, d * 0.3], [0.5, 0, d * 0.85], [0.8, 0, d], [2.7, 0, d]], keys: [[0, { ...REST, gnd: 0, ...STAND, ...LG(4, 30) }], [0.18, { py: -0.3, rp: 24, sp: 26, hp: -24, ...AR(70, 20, 20), ikL: 0.3, ikR: 0.3, ...LG(20, 60, 30) }], [0.42, { rp: 74, sp: 2, hp: -36, py: -0.5, gnd: 0.5, ...AIR, ...LG(-10, 22, 45, 8), ...AR(150, 14, 10) }], [0.6, { rp: 88, sp: -8, hp: -34, gnd: 1, py: 0, ...AR(160, 6, 14), ...LG(-6, 34, 45, 10) }], [0.95, { rp: 88, sp: -2, hp: -10, gnd: 1, ...AIR, ...AR(150, 20, 30), ...LG(0, 20, 45, 10) }], [1.2, { rp: 84, sp: -6, hp: 6, Ls: 74, Rs: 74, Lo: 26, Ro: 26, Le: 96, Re: 96, ...LG(-4, 20, 45, 6) }], [1.55, { rp: 52, sp: 14, hp: -26, gnd: 1, Ls: 66, Rs: 66, Lo: 14, Ro: 14, Le: 12, Re: 12, Lh: 64, Lk: 112, Rh: 20, Rk: 84, Lf: 20, Rf: 45 }], [1.9, { rp: 22, sp: 22, hp: -12, gnd: 1, ...AIR, Ls: 36, Rs: 30, Le: 40, Re: 40, Lh: 100, Lk: 92, Lf: -8, Rh: 2, Rk: 92, Rf: 42 }], [2.2, { rp: 12, sp: 16, gnd: 1, ...AIR, Lh: 46, Lk: 52, Lf: -2, Rh: -4, Rk: 42, Rf: 26 }], [2.34, { ...STAND, gnd: 0.3 }], [2.5, { ...REST, ...STAND, ...AR(20, 40, 60, 40), ...LG(6, 16) }], [2.7, REST]] }; },
};

export const BENCH_STANCES = {
  /** Treinador andando na área técnica: mãos nos bolsos, olhar no gramado; para e observa. */
  'sh-coach-pace': { width: 0.14, stride: 0.9, fn(s, t, a) { const m = a.mv, w = no(t * 0.35, a.i); s('sp', 5 + 5 * m); s('hp', lerp(-4 + 5 * w, 13, m)); s('hy', lerp(26 * no(t * 0.3, a.i), 14 * w, m)); s('px', 0.04 * w * (1 - m)); s('rr', -2 * w * (1 - m)); s('sr', 3 * w * (1 - m)); put(s, HH(0.235, -0.3, 0.03, 0.55)); s('Lq', 0); s('Rq', 0); } },
  /** Braços cruzados; de vez em quando a mão vai ao queixo. */
  'sh-coach-cross': { width: 0.17, fn(s, t, a) { const L = 6.5, u = (fr(t / L + a.ph)) * L, g = win(u, 3.4, 6.2, 0.5), w = no(t * 0.3, a.i); s('sp', 1 + 3 * g); s('hp', 3 + 7 * g); s('hy', 22 * no(t * 0.33, a.i + 3)); s('px', 0.04 * w); s('rr', -2 * w); s('sr', 3 * w); s('LX', -0.075); s('LY', 0.03); s('LZ', 0.19); s('LI', 1); s('LP', 1.75); s('RX', lerp(0.085, -0.05, g)); s('RY', lerp(0.075, 0.25, g)); s('RZ', lerp(0.225, 0.2, g)); s('RI', 1); s('RP', lerp(1.85, 0, g)); } },
  /** Agachado na beira do campo, antebraços nas coxas, mãos juntas. */
  'sh-coach-squat': { full: 1, fn(s, t, a) { const w = no(t * 0.4, a.i); s('py', -0.44); s('pz', -0.1); s('rp', 16); s('sp', 30 + 2 * w); s('hp', -22); s('hy', 20 * no(t * 0.33, a.i + 2)); }, feet: (i) => [(i ? -1 : 1) * 0.19, 0, i ? -0.02 : 0.12, i ? 34 : 12, (i ? -1 : 1) * 0.42], hands: (t, a) => { const l = a.T[12], r = a.T[15], m = 0.02 * no(t * 1.3, a.i); return [[0.055, Math.max(l[1], r[1]) + 0.05 + m, Math.max(l[2], r[2]) + 0.09, 0.3], [-0.055, Math.max(l[1], r[1]) + 0.05 + m, Math.max(l[2], r[2]) + 0.09, 0.3]]; } },
  /** Reserva no banco (assento a 0,54, ou opts.height). Cada um do seu jeito; opts.tense: roendo a unha, perna balançando. */
  'sh-bench': { full: 1, fn(s, t, a, o) { const v = o.v ?? a.i % 4, w = sin(t * 1.1 + a.ph), x = no(t * 0.3, a.i), n = o.tense ? 1 : 0, sh = n ? 4 * sin(t * 24 + a.ph) * win(fr(t / 5 + a.ph), 0.1, 0.8, 0.1) : 0; s('gnd', 0); s('ikL', 0); s('ikR', 0); s('jy', 0); s('py', (o.height || 0.54) / a.scale + 0.125 - 0.95); s('hy', 22 * no(t * 0.35, a.i + 2)); s('La', 10); s('Ra', 10); s('Lf', 2); s('Rf', 2); s('Lh', 86); s('Rh', 86 + sh); s('Lk', 84); s('Rk', 88 + sh); s('Lq', 36); s('Rq', 36);
    if (v === 0 || n) { s('rp', 8); s('sp', 34 + 2 * w); s('hp', -24 + 4 * x); put(s, n && a.i % 2 ? { ...LH(0.05, 0.27, 0.2, -0.6), ...RH(0.12, -0.06, 0.34, 0.3) } : HH(0.05, -0.1, 0.4, 0.3)); } else if (v === 1) { s('rp', -12); s('sp', 6 + w); s('hp', 0); s('Lh', 74); s('Rh', 72); s('Lk', 40); s('Rk', 38); s('Lf', -4); s('Rf', -4); put(s, { LX: -0.075, LY: 0.02, LZ: 0.19, LI: 1, LP: 1.75, RX: 0.085, RY: 0.06, RZ: 0.225, RI: 1, RP: 1.85 }); } else if (v === 2) { s('rp', -4); s('sp', 14 + w); s('hp', -8); put(s, { ...LH(0.13, -0.2, 0.36, 0.25), ...RH(0.13, -0.2, 0.36, 0.25) }); } else { const c = Math.pow(abs(cos(t * 3.1)), 0.8); s('rp', 0); s('sp', 16); s('hp', -12); put(s, HH(0.06 + 0.1 * c, 0.02, 0.34, -0.3)); } } },
  /** Aquecimento atrás do gol: círculos de braço no trote parado, "abrir o portão" e saltito de lado. */
  'sh-warm-arms': { width: 0.12, fn(s, t, a, o) { const w = (t * 1.3 + a.ph) * TAU, d = floor(t / 4 + a.ph) % 2 ? -1 : 1, b = abs(sin(t * 6)); s('Ls', 90 + 90 * sin(w * d)); s('Rs', 90 + 90 * sin(w * d + 0.5)); s('Lo', 30 + 34 * cos(w * d)); s('Ro', 30 + 34 * cos(w * d + 0.5)); s('Le', 8); s('Re', 8); s('sp', 2); s('hp', -4); s('py', -0.02 - 0.02 * b); }, feet(i, t, a) { const u = fr(t * 1.5 + a.ph + (i ? 0.5 : 0)), h = u < 0.42 ? sin(u / 0.42 * Math.PI) : 0; return [(i ? -1 : 1) * 0.11, 0.09 * h, i ? 0.02 : 0.05, 24 * h, (i ? -1 : 1) * 0.12]; }, full: 1 },
  'sh-warm-gate': { width: 0.12, full: 1, fn(s, t, a) { const T = 1.5, x = t / T + a.ph, k = floor(x), u = fr(x), R = k % 2 ? 1 : 0, e = sm(u / 0.26) * (1 - sm((u - 0.72) / 0.24)), q = sm((u - 0.26) / 0.36), n = R ? 'R' : 'L', m = R ? 1 : -1; s('ik' + n, 1 - Math.min(1, e * 1.6)); s(n + 'h', 92 * e); s(n + 'k', 92 * e + 8); s(n + 'a', 4 + 52 * q * e); s(n + 't', 10 * q * e); s(n + 'f', 4); s('px', m * 0.06 * e); s('rr', -m * 3 * e); s('sr', m * 4 * e); s('sp', 4); s('hp', -2); s('Ls', 20); s('Rs', 20); s('Lo', 46); s('Ro', 46); s('Le', 40); s('Re', 40); s('py', -0.02); }, feet: (i) => [(i ? -1 : 1) * 0.11, 0, i ? 0.02 : 0.05, 0, (i ? -1 : 1) * 0.16] },
  /** Gandula sentado na bola (0,4 de altura). */
  'sh-boy-sit': { full: 1, fn(s, t, a) { const w = no(t * 0.6, a.i); s('gnd', 0); s('ikL', 1); s('ikR', 1); s('py', 0.4 / a.scale + 0.11 - 0.95); s('px', 0.02 * w); s('rp', 2); s('sp', 26 + 3 * w); s('hp', -20); s('hy', 26 * no(t * 0.4, a.i + 1)); put(s, HH(0.09, 0.24, 0.24, -0.4)); }, feet: (i) => [(i ? -1 : 1) * 0.17, 0, i ? 0.4 : 0.34, 0, (i ? -1 : 1) * 0.2] },
};
