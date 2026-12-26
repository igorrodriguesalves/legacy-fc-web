// Dia a dia na academia: leg press, puxada, bola suíça, elástico, halteres, ajudante no supino e quem descansa entre as séries.
// Medidas dos aparelhos em unidades de cena (altura do ator 1,9), origem no chão sob o quadril, frente em +z: ver o topo de actors.js e life-rooms.js.
import { TAU, sin, lerp, cl, sm, no, rep, H, put, seat, AIR, arms, LH, RH, HH, idle, clip, clipLoop, loose, actsOf } from './moves-daily-kit.js';
import { DAILY } from './actors-daily.js';

const D = 180 / Math.PI, L1 = 0.43, L2 = 0.385;
/** Ângulos (graus) de quadril e joelho para a perna alcançar a distância d. */
const reach = (d) => { d = cl(d, 0.2, L1 + L2 - 0.004); const a = Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)) * D, g = Math.acos(cl((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)) * D; return [a, 180 - g]; };
/** Trilho do leg press: inclinação e curso (metros do corpo, a partir do quadril). */
export const PRESS = { up: 42, near: 0.47, far: 0.79 };
/** Curso da puxada: altura da mão, em cima e embaixo (metros do corpo). */
const PULL = [1.53, 1.13];

/** Entre uma série e outra: enxuga o rosto na toalha, bebe água, sopra, olha o espelho, sacode o braço. */
export const BREAK = {
  'g-towel': clip(3.4, [[0, {}], [0.5, { ...HH(0.09, 0.2, 0.2, 0.4), hp: 10 }], [0.85, { ...HH(0.075, 0.38, 0.17, 0.6), hp: 20, sp: 12 }], [1.1, { hy: 12 }], [1.35, { hy: -12 }], [1.6, { hy: 10 }], [1.9, { ...HH(0.1, 0.44, 0.12, 0.7), hy: 0, hp: 14 }], [2.4, { ...HH(0.15, 0.2, 0.1, 0.5), hp: 0 }], [3.4, {}]]),
  'g-shake': clip(2.6, [[0, {}], [0.3, { ...arms(26, 26, 40), hp: 4 }], ...[0.5, 0.68, 0.86, 1.04, 1.22, 1.4].map((t, i) => [t, { ...arms(i % 2 ? 16 : 34, 28, i % 2 ? 24 : 58), Lq: i % 2 ? 40 : -20, Rq: i % 2 ? -20 : 40 }]), [2.6, {}]]),
  'g-roll': clip(2.6, [[0, {}], [0.5, { ...LH(-0.14, 0.2, 0.1, 0.8), hp: 6, hr: 10, sr: 4 }], [0.8, { LX: -0.12, LY: 0.23 }], [1.1, { LX: -0.15, LY: 0.19, Rs: 20 }], [1.4, { LX: -0.12, LY: 0.23, Rs: -20 }], [1.8, { Rs: 10 }], [2.6, {}]], { mir: 1 }),
  'g-blow': clip(2.0, [[0, {}], [0.5, { hp: -14, sp: -6 }], [1.0, { hp: 6, sp: 10 }], [2.0, {}]]),
};
const V = (o) => Object.values(o);

export const GYM_ACTS = actsOf(BREAK);
export const GYM_STANCES = {
  /** Assento reclinado; a.lp de 0 (recolhido) a 1 (estendido) guia a plataforma. */
  legpress: { full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.7, n: 8, rest: 6, up: 0.42, hold: 0.08 }), shake = 0.006 * no(t * 13, a.i) * q.tired * a.soft, d = a.lp = cl(q.d + shake) * (1 - q.r), [al, k] = reach(lerp(PRESS.near, PRESS.far, d)), h = 90 + PRESS.up - 40 + al; seat(s, H(o, 0.42, a), -40); put(s, { ...AIR, pz: -0.04, sp: 8 - 4 * d, hp: 14 + 6 * d * q.tired + 10 * q.r, hy: 12 * no(t * 0.3, a.i) * (0.3 + q.r), Lh: h, Rh: h, Lk: k, Rk: k, Lf: al - k, Rf: al - k, La: 7, Ra: 7, Lt: 5, Rt: 5, Lq: 30, Rq: 30 }); a.lr = q.r; },
    hands(t, a, o) { const y = H(o, 0.42, a) + 0.04; return [[0.3, y, -0.02, 0.3], [-0.3, y, -0.02, 0.3]]; } },
  /** Puxada na frente: a.pd de 0 (braço esticado) a 1 (barra na clavícula). */
  pulldown: { full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.5, n: 8, rest: 5.5, up: 0.38, hold: 0.12 }), d = a.pl = q.d * (1 - q.r), e = 0.006 * no(t * 12, 2) * q.tired * a.soft; a.ple = e; a.plr = q.r; seat(s, H(o, 0.5, a), -4 - 9 * d); put(s, { sp: 2 - 5 * d, hp: -14 - 6 * d + 26 * q.r, hy: 14 * no(t * 0.3, a.i) * q.r, Lq: -24, Rq: -24 }); },
    feet: (i) => [(i ? -1 : 1) * 0.15, 0, 0.36, 0, i ? -0.12 : 0.12], hands(t, a, o) { const h = H(o, 0.5, a) - 0.474, y = lerp(PULL[0], PULL[1], a.pl || 0) + h, z = lerp(0.12, 0.2, a.pl || 0); return [[0.44, y + (a.ple || 0), z, 0.12], [-0.44, y - (a.ple || 0), z, 0.12]]; } },
  /** Abdominal na bola suíça: a bola fica sob a lombar (raio 0,31; centro em z -0,12). */
  ball: { full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.2, n: 11, rest: 4.5, up: 0.42, hold: 0.06 }), d = q.d, w = 0.02 * no(t * 1.7, a.i); a.sb = d; put(s, { gnd: 0, py: 0.62 / a.scale + 0.08 - 0.95 - 0.03 * d, pz: -0.05 + 0.03 * d, px: w, rp: lerp(-82, -56, d), sp: lerp(-10, 44, sm(d * 1.2)), sy: 6 * (q.n % 2 ? 1 : -1) * d, hp: lerp(4, 20, d), ...HH(0.12, 0.44, 0, 0.75) }); }, feet: (i) => [(i ? -1 : 1) * 0.2, 0, 0.46, 0, i ? -0.2 : 0.2] },
  /** Remada com elástico preso no gancho do poste (z 0,9; y 1,0): a.bd2 = quanto esticou. */
  bandpost: { width: 0.16, full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 1.9, n: 10, rest: 4.5, up: 0.36, hold: 0.14 }), d = a.bp = q.d; put(s, { py: -0.09, rp: 6, sp: 6 - 8 * d + 6 * q.r, hp: -4 + 8 * q.r, pz: -0.04 * d, hy: 14 * no(t * 0.35, a.i) * q.r, Lq: 6, Rq: 6 }); }, feet: (i) => [(i ? -1 : 1) * 0.15, 0, i ? -0.14 : 0.16, 0, i ? -0.14 : 0.1], hands(t, a) { const d = a.bp || 0; return [[lerp(0.1, 0.2, d), lerp(1.06, 1.02, d), lerp(0.56, 0.16, d), 0.25], [-lerp(0.1, 0.2, d), lerp(1.06, 1.02, d), lerp(0.56, 0.16, d), 0.25]]; } },
  /** Corda, com saltos de dois giros de vez em quando. */
  rope: { ...DAILY['jump-rope'], fn(s, t, a, o) { DAILY['jump-rope'].fn(s, t, a, { ...o, rate: o.rate || 0.44 }); s('hy', 10 * no(t * 0.3, a.i)); s('sr', 2 * no(t * 0.8, a.i)); } },
  /** Elevação lateral com halteres. */
  'side-raise': { width: 0.13, prop: 'dumbbell', fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.1, n: 8, rest: 5, up: 0.4, hold: 0.1 }), d = q.d; idle(s, t, a, 0.4); put(s, { sp: 3 + 2 * d, hp: 2 - 8 * d * q.tired + 10 * q.r, Ls: 10 * d, Rs: 10 * d, Lo: lerp(7, 84 - 10 * q.tired, d), Ro: lerp(7, 84 - 14 * q.tired, d), Le: 14, Re: 14, Lq: 4, Rq: 4 }); } },
  /** Afundo com halteres, sem sair do lugar. */
  'split-squat': { width: 0.11, full: 1, prop: 'dumbbell', fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 2.4, n: 7, rest: 5, up: 0.46, hold: 0.06 }), d = q.d; put(s, { py: -0.06 - 0.32 * d, sp: 4 + 3 * d, hp: 4, px: 0.012 * no(t * 1.2, a.i) * d, Ls: -2, Rs: -2, Lo: 10, Ro: 10, Le: 6, Re: 6, Lq: 4, Rq: 4 }); }, feet: (i) => [(i ? -1 : 1) * 0.11, 0, i ? -0.42 : 0.34, i ? 40 : 0, 0] },
  /** Caminhada de recuperação na esteira, mão no apoio. */
  'treadmill-walk': { belt: 1.35, base: 0.2, fn(s, t, a) { put(s, { sp: 7, hp: 4 + 8 * no(t * 0.25, a.i), hy: 14 * no(t * 0.2, a.i + 3) }); }, hands: (t, a) => { const k = 1 / a.scale; return [[0.36 * k, 1.13 * k, 0.42 * k, 0.4], [-0.36 * k, 1.13 * k, 0.42 * k, 0.4]]; } },
  /** Ajudante atrás da cabeça de quem está no supino (0,62 atrás da barra): a mão acompanha a barra. opts.man = ator deitado. */
  spotter: { width: 0.19, full: 1, fn(s, t, a, o) { const d = o.man?.bd || 0; put(s, { rp: 10 + 8 * d, sp: 16 + 12 * d, py: -0.06 - 0.08 * d, pz: -0.05, hp: 14 - 6 * d, hy: 6 * no(t * 0.4, a.i), Lq: 40, Rq: 40 }); }, hands(t, a, o) { const m = o.man, d = m?.bd || 0, y = ((0.46 / 1.055 + lerp(0.68, 0.33, d)) * (m?.scale || 1.055)) / a.scale - 0.05; return [[0.17, y, 0.5, 0.3], [-0.17, y, 0.5, 0.3]]; } },
  /** Sentado na ponta do banco entre as séries: respira, enxuga, bebe. */
  'set-rest': { full: 1, fn: clipLoop((s, t, a, o) => { const b = sin((t * 0.75 + a.ph) * TAU); seat(s, H(o, 0.46, a), 2); put(s, { sp: 26 + 4 * b, hp: -6 - 4 * b + 12 * sm(no(t * 0.25, a.i)), hy: 14 * no(t * 0.22, a.i + 3), Lq: 34, Rq: 34 }); }, V(BREAK), { L: 5.4, calm: 0.15 }), feet: (i) => [(i ? -1 : 1) * 0.18, 0, i ? 0.34 : 0.4, 0, i ? -0.24 : 0.24], hands(t, a) { const [w, w2] = loose(a), l = a.T[12], r = a.T[15]; return [[l[0] - 0.04, l[1] + 0.06, l[2] - 0.06, 0.55, w], [r[0] + 0.04, r[1] + 0.06, r[2] - 0.08, 0.55, w2]]; } },
  /** Em pé, de olho no espelho, entre uma série e outra. */
  'gym-idle': { width: 0.15, fn: clipLoop((s, t, a) => { const b = sin((t * 0.6 + a.ph) * TAU); idle(s, t, a, 1.2); put(s, { sp: 2 + 2 * b, hp: -2 - 2 * b, hy: 18 * no(t * 0.22, a.i), ...LH(0.2, -0.17, 0.05, 0.62), ...RH(0.2, -0.17, 0.05, 0.62) }); }, V(BREAK), { L: 4.6, calm: 0.15 }) },
};
