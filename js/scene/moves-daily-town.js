// Dia a dia da base, da loja, da rua e da zeladoria: estudo, beliche, refeitório, prova de camisa, fila de ingresso, rastelo, varal, delegação chegando.
import { TAU, sin, abs, lerp, sm, fr, hash, no, win, H, put, seat, AIR, arms, LH, RH, HH, idle, clip, clipLoop, loose, actsOf } from './moves-daily-kit.js';
import { CHAT, HEAR } from './moves-daily-pitch.js';
import { SEATED } from './moves-daily-room.js';

const HIP = { L: LH(0.2, -0.17, 0.05, 0.62), R: RH(0.2, -0.17, 0.05, 0.62) }, OUT = { ...arms(2, 11, 24), sp: 2, hp: 0, hy: 0, sy: 0 };

/** Fila: impaciência de quem quer ingresso. */
export const QUEUE = {
  'q-watch': clip(2.6, [[0, {}], [0.45, { ...LH(-0.02, 0.1, 0.3, 0.6), hp: 26, hy: 6 }], [1.2, { hp: 24 }], [1.6, { hp: -6, hr: 8 }], [2.6, {}]]),
  'q-tiptoe': clip(3.0, [[0, { py: 0 }], [0.6, { hy: 24, sr: 10, px: 0.06, hp: -10, py: 0.0 }], [1.3, { hy: -4, sr: 12, px: 0.09, hp: -14 }], [1.9, { hy: -28, sr: -9, px: -0.06 }], [3.0, { px: 0, sr: 0, hy: 0, hp: 0 }]]),
  'q-money': clip(3.4, [[0, {}], [0.5, { ...LH(0.05, 0.0, 0.3, 0.3), ...RH(0.02, 0.02, 0.32, 0.3), hp: 24 }], ...[0.8, 1.05, 1.3, 1.55, 1.8].map((t, i) => [t, { RX: i % 2 ? -0.1 : -0.01, RZ: i % 2 ? 0.36 : 0.31 }]), [2.3, { ...RH(0.17, -0.16, 0.1, 0.4) }], [3.4, {}]]),
  'q-sigh': clip(2.2, [[0, {}], [0.4, { sp: -5, hp: -14 }], [0.9, { sp: 10, hp: 10, ...arms(6, 8, 10) }], [2.2, {}]]),
};
/** Refeitório. */
export const MEAL = {
  'e-fork': clip(2.4, [[0, {}], [0.4, { ...RH(0.06, -0.12, 0.4, 0.3), hp: 20, sp: 20 }], [0.95, { ...RH(0.03, 0.27, 0.24, 0.35), hp: 6, sp: 14 }], [1.15, { RZ: 0.2 }], [1.5, { ...RH(0.1, -0.06, 0.38, 0.3), hp: 0 }], [1.75, { hp: 4 }], [1.95, { hp: 0 }], [2.4, {}]]),
  'e-drink': clip(2.6, [[0, {}], [0.5, { ...LH(0.18, -0.06, 0.42, 0.3) }], [1.0, { ...LH(0.04, 0.29, 0.24, 0.3), hp: -12, sp: 2 }], [1.6, { LY: 0.32, hp: -20 }], [2.1, { ...LH(0.18, -0.06, 0.42, 0.3), hp: 4 }], [2.6, {}]]),
};
const EXTRA = {
  /** Aluno que sabe a resposta: braço no alto, quase saindo da cadeira. */
  'raise-hand': clip(2.6, [[0, {}], [0.35, { ...RH(0.12, 0.62, 0.1, 0.4), sp: -4, hp: -10, sr: -6 }], [0.6, { RX: -0.18 }], [0.85, { RX: -0.08 }], [1.1, { RX: -0.18 }], [1.4, { RX: -0.1 }], [2.6, {}]]),
  yawn: clip(3.2, [[0, OUT], [0.6, { ...HH(0.3, 0.46, 0.04, 0.8), sp: -8, hp: -18 }], [1.3, { ...HH(0.36, 0.52, -0.02, 0.8), sp: -13, hp: -26 }], [1.9, { ...HH(0.3, 0.4, 0.06, 0.8), sp: -6 }], [2.4, { ...RH(0.03, 0.34, 0.18, 0.4), hp: 8, sp: 4 }], [3.2, OUT]]),
  'wave-fans': clip(2.8, [[0, OUT], [0.4, { ...arms(6, 12, 24), Rs: 152, Ro: 24, Re: 30, sp: -2, hp: -8, hy: -10 }], [0.65, { Ro: 40, Re: 14 }], [0.9, { Ro: 16, Re: 44 }], [1.15, { Ro: 40, Re: 14 }], [1.4, { Ro: 16, Re: 44 }], [1.65, { Ro: 38, Re: 16 }], [2.0, { Rs: 90, Re: 60 }], [2.8, OUT]], { mir: 1 }),
  /** Ingresso na mão: beija e ergue. */
  'ticket-up': clip(2.8, [[0, OUT], [0.35, { ...RH(0.02, 0.32, 0.2, 0.4), hp: 8 }], [0.7, { Rs: 164, Ro: 14, Re: 10, sp: -8, hp: -18, ...arms(164, 14, 10), Ls: 30, Lo: 30, Le: 90 }], [1.0, { Rs: 150, Re: 40 }], [1.3, { Rs: 168, Re: 8 }], [1.8, { Rs: 158, Re: 20 }], [2.8, OUT]], { jump: [0.8, 1.14, 0.18] }),
  pay: clip(2.2, [[0, OUT], [0.4, { ...RH(0.17, -0.18, 0.02, 0.5), hp: 14 }], [0.9, { ...RH(0.04, 0.02, 0.5, 0.2), sp: 9, hp: 4 }], [1.4, { RZ: 0.46 }], [2.2, OUT]], { contact: 0.95, still: 1 }),
  /** Prega o pano no varal: pregador numa ponta, pregador na outra. */
  'peg-cloth': clip(3.8, [[0, { ...HH(0.16, -0.06, 0.3, 0.3), sp: 3 }], [0.7, { ...HH(0.2, 0.5, 0.36, 0.4), hp: -18, sp: -2, py: 0.015 }], [1.2, { ...LH(0.22, 0.52, 0.38, 0.4), ...RH(0.02, 0.5, 0.38, 0.4) }], [1.7, { ...LH(0.02, 0.52, 0.38, 0.4), ...RH(0.22, 0.5, 0.38, 0.4) }], [2.3, { ...HH(0.18, 0.3, 0.42, 0.3), hp: -8 }], [2.8, { ...HH(0.18, 0.1, 0.42, 0.3), hp: 6 }], [3.8, { ...OUT, py: 0 }]], { contact: 1.4, still: 1 }),
};
export const TOWN_CLIPS = { ...QUEUE, ...MEAL, ...EXTRA };
export const TOWN_ACTS = actsOf(TOWN_CLIPS);

export const TOWN_STANCES = {
  // ---- Base ----
  /** Carteira: escreve, pensa com o lápis na boca, olha o quadro. A criança senta a 0,30 e o tampo fica a 0,45. */
  study: { full: 1, fn: clipLoop((s, t, a, o) => { const g = a.st2 = sm(no(t * 0.24, a.i) * 2.4 + 0.5); seat(s, H(o, 0.3, a), 2); put(s, { sp: lerp(8, 26, g), hp: lerp(-8, 20, g), hy: lerp(8 * no(t * 0.3, a.i), 8, g), sr: 3 * g, Lq: 10, Rq: 10 }); }, [SEATED['s-hand'], SEATED['s-nudge'], CHAT['t-scratch'], HEAR['l-mate'], EXTRA['raise-hand']], { L: 5, calm: 0.3 }), feet: (i, t, a) => [(i ? -1 : 1) * 0.12, 0, i ? 0.3 : 0.24, i ? 0 : 10 + 8 * sin(t * 6 + a.ph) * sm(no(t * 0.3, a.i)), 0], hands(t, a) { const [w, w2] = loose(a), y = 0.45 / a.scale + 0.05, g = a.st2 || 0, c = a.T[4]; return [[0.14, y, 0.42, 0.45, w], [lerp(c[0] - 0.02, -0.05 + 0.03 * no(t * 4, a.i), g), lerp(c[1] + 0.02, y + 0.008 * sin(t * 15), g), lerp(c[2] + 0.17, 0.44, g), 0.4, w2]]; } },
  /** Deitado no beliche lendo, joelho dobrado, pé batendo. height = topo do colchão. */
  'bunk-read': { full: 1, fn(s, t, a, o) { const u = win(fr(t / 9 + a.ph) * 9, 6.6, 8.2, 0.4); a.bu = u; put(s, { ...AIR, gnd: 0, py: H(o, 1.48, a) + 0.12 - 0.95, rp: -84, sp: 14, hp: 26 + 3 * sin(t * 0.8), hy: 8 * sin(t * 0.7 + a.ph), Lh: 42, Lk: 78, La: 4, Lf: 30, Rh: 58, Rk: 40, Ra: 22, Rt: 40, Rf: 10 + 12 * sin(t * 4.6) * sm(no(t * 0.3, a.i) * 2), Lq: 30, Rq: 30 }); }, hands(t, a) { const h = a.T[4], u = a.bu || 0; return [[h[0] + 0.1, h[1] + 0.33, h[2] + 0.17, 0.4], [h[0] - lerp(0.1, 0.02, u), h[1] + 0.33 + 0.03 * u, h[2] + 0.17, 0.4]]; } },
  /** Sentado na beira do beliche de cima, balançando as pernas. */
  'bunk-legs': { full: 1, fn: clipLoop((s, t, a, o) => { const c = sin(t * 2.2 + a.ph); seat(s, H(o, 1.48, a), 0); put(s, { ...AIR, sp: 14 + 2 * c, hp: 6 + 6 * no(t * 0.3, a.i), hy: 20 * no(t * 0.25, a.i + 1), Lh: 82, Rh: 82, Lk: 74 + 24 * c, Rk: 74 - 24 * c, La: 6, Ra: 6, Lf: 14, Rf: 14, Lq: 60, Rq: 60 }); }, [SEATED['s-laugh'], SEATED['s-tell'], HEAR['l-nod']], { L: 4.4, calm: 0.2 }), hands(t, a) { const [w, w2] = loose(a), p = a.T[0]; return [[p[0] + 0.24, p[1] - 0.06, p[2] + 0.06, 0.2, w], [p[0] - 0.24, p[1] - 0.06, p[2] + 0.06, 0.2, w2]]; } },
  /** Andando com a bandeja. */
  'tray-walk': { stride: 0.86, fn(s, t, a) { put(s, { sp: -2, hp: 14 + 6 * no(t * 0.4, a.i), hy: 14 * no(t * 0.3, a.i), sy: 0, py: -0.02, ...HH(0.21, -0.12, 0.33, 0.3), Lq: -60, Rq: -60 }); } },
  /** Comendo: garfada, gole, conversa com a boca cheia. Banco a 0,41 e mesa a 0,72. */
  eat: { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.41, a), 4); put(s, { sp: 15 + sin(t * 1.4), hp: 10 + 5 * no(t * 0.4, a.i) + 2.5 * abs(sin(t * 5.2)) * sm(no(t * 0.3, a.i + 5) + 0.4), hy: 14 * no(t * 0.25, a.i), Lq: 14, Rq: 14 }); }, [MEAL['e-fork'], MEAL['e-fork'], MEAL['e-drink'], MEAL['e-fork'], SEATED['s-tell'], SEATED['s-laugh'], HEAR['l-mate']], { L: 3.6, calm: 0.08 }), feet: (i) => [(i ? -1 : 1) * 0.12, 0, i ? 0.26 : 0.34, 0, 0], hands(t, a) { const [w, w2] = loose(a), y = 0.72 / a.scale + 0.05; return [[0.18, y, 0.4, 0.45, w], [-0.14, y + 0.02, 0.42, 0.45, w2]]; } },
  /** Cozinheira servindo: concha na panela, concha no prato (balcão a 0,55, topo 0,90). */
  serve: { width: 0.15, fn(s, t, a, o) { const u = fr(t / 3.4 + a.ph) * 3.4; a.sv2 = u; idle(s, t, a, 0.6); put(s, { sp: 14, hp: 16 + 6 * no(t * 0.3, a.i), sy: 14 * sin(u / 3.4 * TAU), hy: 10 * no(t * 0.35, a.i), Lq: 0, Rq: 20 }); }, hands(t, a) { const u = a.sv2 || 0, k = sm((u - 0.9) / 0.6) - sm((u - 2.5) / 0.6), dip = win(u, 0.1, 0.9, 0.25), y = 0.9 / a.scale; return [[0.2, y + 0.08, 0.42, 0.35], [lerp(-0.26, 0.06, k), y + 0.24 - 0.08 * dip - 0.06 * win(u, 1.5, 2.3, 0.25) + 0.1 * sin(k * Math.PI), 0.46, 0.45]]; } },

  // ---- Loja e rua ----
  /** Prova a camisa em frente ao espelho: encosta no peito, vira de um lado e do outro, confere as costas. */
  mirror: { width: 0.13, fn(s, t, a) { const u = fr(t / 9 + a.ph) * 9, tw = 30 * win(u, 1.2, 3.4, 0.5) - 34 * win(u, 3.8, 6.2, 0.5), ch = win(u, 6.6, 8.6, 0.4); a.mr = ch; put(s, { sp: -3, hp: lerp(16, -2, ch), ry: tw * 0.35, sy: tw * 0.7, hy: -tw * 0.95, sr: 3 * sin(t * 0.9), px: 0.02 * sin(t * 0.7), py: -0.012, Lq: -20, Rq: -20 }); }, hands(t, a) { const m = a.R[2], q = a.T[2], c = a.mr || 0, P = (x, y, z) => [q[0] + m[0] * x + m[1] * y + m[2] * z, q[1] + m[3] * x + m[4] * y + m[5] * z, q[2] + m[6] * x + m[7] * y + m[8] * z]; return [[...P(0.16, 0.12 - 0.1 * c, 0.2 + 0.16 * c), 0.35], [...P(-0.16, 0.12 - 0.1 * c, 0.2 + 0.16 * c), 0.35]]; } },
  /** Mexe nas camisas da arara: puxa um cabide, olha a etiqueta, empurra. */
  browse: { width: 0.13, fn(s, t, a) { const u = fr(t / 5.2 + a.ph) * 5.2, g = win(u, 0.3, 3.9, 0.4); a.br = u; a.bg2 = g; idle(s, t, a, 0.8); put(s, { sp: 6 + 5 * g, hp: lerp(4, 14, g), hy: lerp(30 * no(t * 0.3, a.i), 12 * sin(u * 1.4), g), Lq: 0, Rq: 0 }); }, hands(t, a) { const g = a.bg2 || 0, u = a.br || 0, x = -0.16 + 0.3 * sm((u - 0.6) / 1.4), p = win(u, 2.0, 3.6, 0.35); return [[lerp(0.24, 0.12, g), lerp(0.82, 1.14, g), lerp(0.1, 0.42 - 0.08 * p, g), 0.4, g], [lerp(-0.24, x, g), lerp(0.82, 1.2 - 0.08 * p, g), lerp(0.1, 0.46 - 0.16 * p, g), 0.4, g]]; } },
  /** Espera na fila: confere a hora, estica o pescoço, conta o dinheiro, suspira. */
  'queue-wait': { width: 0.12, fn: clipLoop((s, t, a) => { const v = hash(a.i * 6.3); idle(s, t, a, 1.6); put(s, { sp: 2, hp: 3 + 4 * no(t * 0.3, a.i), hy: 22 * no(t * 0.24, a.i + 1) }); if (v < 0.35) put(s, { LX: -0.09, LY: 0.03, LZ: 0.19, LI: 1, LP: 1.75, RX: 0.1, RY: 0.075, RZ: 0.225, RI: 1, RP: 1.85 }); else if (v < 0.6) put(s, { ...HIP.L, ...HIP.R }); }, [...Object.values(QUEUE), CHAT['t-tell'], CHAT['t-neck'], CHAT['t-laugh']], { L: 4.8, calm: 0.15 }) },

  // ---- Delegação ----
  /** Puxa a mala de rodinha com a direita, um pouco atrás do corpo. */
  'pull-case': { stride: 0.95, fn(s, t, a) { const q = sm(no(t * 0.2, a.i) * 2); put(s, { sp: 5, sy: -5, hp: 6 + 10 * q, hy: 18 * no(t * 0.24, a.i) * (1 - q) }); }, hands: (t, a) => [null, [-0.3, 0.86, -0.12 - 0.02 * sin(a.phase * TAU) * a.mv, 0.2]] },

  // ---- Zeladoria ----
  /** Rastelo: alcança longe e puxa para perto. */
  'rake-ground': { width: 0.18, stride: 0.7, fn(s, t, a) { const u = fr(t * 0.62 + a.ph), r = u < 0.42 ? sm(u / 0.42) : 1 - sm((u - 0.42) / 0.58); a.rk = r; a.rl = u < 0.42 ? sin(u / 0.42 * Math.PI) : 0; put(s, { sp: lerp(10, 26, r), rp: 4 * r, pz: 0.05 * r, py: -0.03 - 0.03 * r, sy: lerp(12, -8, r), hp: lerp(16, 8, r), hy: 6 * no(t * 0.3, a.i), Lq: -10, Rq: -10 }); }, hands(t, a) { const r = a.rk || 0; return [[0.06, lerp(0.98, 0.94, r), lerp(0.36, 0.62, r), 0.35], [-0.1, lerp(1.16, 1.18, r), lerp(0.04, 0.24, r), 0.4]]; } },
  /** Mangueira: rega em leque. */
  'water-hose': { width: 0.16, stride: 0.8, fn(s, t, a) { const c = sin(t * 0.8 + a.ph); a.hz = c; put(s, { sp: 4, sy: 20 * c, hy: 8 * c, hp: 12, px: 0.02 * c, Lq: 0, Rq: 0 }); }, hands(t, a) { const c = a.hz || 0; return [[0.02 + 0.12 * c, 0.98, 0.32, 0.4], [-0.08 + 0.2 * c, 1.06, 0.42, 0.35]]; } },
};
