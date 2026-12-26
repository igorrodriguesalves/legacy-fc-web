// Dia a dia do departamento médico e da fisioterapia: maca, banheira de gelo, faixa, exame, degrau, ponte, primeiro trote.
// Dono do gesto a dois: paciente e profissional leem o mesmo relógio e a mesma medida, então a mão encosta onde a perna está.
import { TAU, sin, cos, lerp, cl, sm, fr, no, win, rep, H, put, relax, seat, AIR, arms, LH, RH, HH, idle, clip, clipLoop, loose, actsOf } from './moves-daily-kit.js';
import { DAILY } from './actors-daily.js';

/** Subida da perna na maca, em graus: a mesma conta para quem deita e para quem empurra. */
export const raise = (t) => 34 + 30 * sm(0.5 + 0.62 * sin(t * 0.62)) + 2 * sin(t * 2.3);
const V = (o) => Object.values(o), D = 57.2958;
const kneel = { ...AIR, gnd: 1, Lh: 98, Lk: 96, La: 5, Lf: -4, Rh: 3, Rk: 97, Ra: 5, Rf: 50 };

/** Quem está na água gelada: sopra, esfrega o braço, joga a cabeça para trás, treme de dente cerrado. */
export const COLD = {
  'b-blow': clip(2.2, [[0, {}], [0.4, { hp: -18, sp: 0 }], [0.8, { hp: 4, sp: 16 }], [1.2, { hp: -12, sp: 4 }], [1.6, { hp: 4, sp: 14 }], [2.2, {}]]),
  'b-rub': clip(3.2, [[0, {}], [0.45, { ...LH(-0.13, 0.08, 0.15, 0.6), ...RH(-0.13, 0.11, 0.18, 0.6), hp: 10, sp: 18 }], ...[0.7, 0.95, 1.2, 1.45, 1.7, 1.95, 2.2].map((t, i) => [t, { LY: i % 2 ? 0.14 : 0.0, RY: i % 2 ? 0.02 : 0.16 }]), [3.2, {}]]),
  'b-back': clip(2.8, [[0, {}], [0.5, { hp: -34, sp: -8, hy: 0 }], [1.2, { hp: -36, hy: 8 }], [1.8, { hp: -30, hy: -6 }], [2.8, {}]]),
  'b-face': clip(2.4, [[0, {}], [0.45, { ...HH(0.07, 0.4, 0.15, 0.65), hp: 14 }], [1.0, HH(0.08, 0.46, 0.12, 0.7)], [1.5, HH(0.09, 0.42, 0.12, 0.7)], [2.4, {}]]),
};
/** Médico explicando e paciente ouvindo. */
export const TALK = {
  'm-explain': clip(3.2, [[0, {}], [0.5, { ...RH(0.12, 0.06, 0.36, 0.3), hp: 4, sp: 5 }], [1.0, { ...RH(0.02, 0.0, 0.4, 0.3), hy: 6 }], [1.5, { ...RH(0.2, 0.08, 0.34, 0.3), hy: -6 }], [2.1, { ...RH(0.08, 0.02, 0.4, 0.3), hp: 10 }], [3.2, {}]]),
  'm-weeks': clip(2.8, [[0, {}], [0.45, { ...RH(0.17, 0.28, 0.28, 0.2), Rq: -24, hp: 0 }], [0.8, { RY: 0.2 }], [1.1, { RY: 0.29 }], [1.4, { RY: 0.21 }], [1.8, { ...RH(0.17, 0.27, 0.28, 0.2), hr: 6 }], [2.8, {}]]),
  'p-worry': clip(3.0, [[0, {}], [0.5, { ...RH(0.02, 0.3, 0.17, 0.4), hp: 14 }], [1.2, { hy: 10 }], [1.8, { hy: -8, hp: 8 }], [3.0, {}]], { mir: 1 }),
  'p-relief': clip(2.6, [[0, {}], [0.4, { sp: 4, hp: -20 }], [0.9, { sp: 14, hp: 4 }], [1.3, { ...RH(0.02, -0.02, 0.2, 0.3), hp: -6 }], [2.6, {}]]),
};

const ENTER = {
  /** Entra na banheira pela esquerda dele: perna por cima da borda, a outra, e desce gemendo. O ator começa a 0,82 do centro (x) e termina na pose `tub`. */
  'tub-in': (o) => ({ contact: 1.6, dur: 5.6, in: 0.15, out: 0.5, still: 1, then: 'tub-cold', morph: [4.7, 5.5], root: [[0, 0, 0], [0.5, 0.02, 0], [1.3, 0.36, 0], [2.1, 0.74, 0], [5.6, 0.777, 0]], keys: [
    [0, { gnd: 0, ikL: 1, ikR: 1, jy: 0, sp: 3, rp: 0, rr: 0, sr: 0, hp: 14, py: 0, px: 0, pz: 0, La: 3, Ra: 3, Lh: 0, Lk: 10, Rh: 0, Rk: 10, Lf: 0, Rf: 0, ...arms(4, 14, 24) }],
    [0.45, { ikL: 0.02, Lh: 74, Lk: 104, La: 16, sp: 14, hp: 24, rr: 6, sr: -4, ...arms(24, 52, 30) }], [0.95, { ikL: 0, Lh: 88, Lk: 70, La: 40, rr: 8, sp: 18 }], [1.4, { ikL: 0, Lh: 26, Lk: 30, La: 24, rr: 0, sp: 20, hp: 26, py: -0.02 }],
    [1.6, { ikL: 0, Lh: 14, Lk: 20, La: 14, sp: -10, hp: -26, ...arms(60, 44, 96) }], [1.85, { ikR: 0, Rh: 78, Rk: 108, Ra: 14, sp: 12, hp: 16, sr: 6, ...arms(34, 60, 40) }], [2.3, { ikR: 0, Rh: 20, Rk: 26, Ra: 6, Lh: 8, Lk: 14, La: 6, sr: 0, sp: 6, hp: -14, py: 0 }],
    [2.7, { sp: 18, hp: -24, py: -0.12, Lh: 40, Rh: 40, Lk: 60, Rk: 60, ...arms(70, 40, 100) }], [3.1, { sp: 10, hp: -34, py: -0.16 }], [3.7, { sp: 26, hp: -20, py: -0.46, rp: -4, Lh: 86, Rh: 82, Lk: 104, Rk: 98, Lf: -6, Rf: -6, ...arms(40, 58, 60) }],
    [4.0, { sp: 18, hp: -36 }], [4.7, { sp: 14, hp: -20, py: H(o || {}, 0.2, { scale: 1.055 }) + 0.12 - 0.95, rp: -14, Lh: 101, Rh: 107, Lk: 62, Rk: 74, ...arms(24, 62, 50) }], [5.6, { sp: 12, hp: -4 }]] }),
};
/** O primeiro trote da volta: confere o joelho, bate a perna no chão, sorri. */
const BACK = {
  'knee-check': clip(2.6, [[0, {}], [0.5, { ikR: 0, Rh: 44, Rk: 88, Rf: 6, px: 0.06, hp: 22, sp: 8, ...RH(0.1, -0.36, 0.26, 0.2) }], [0.9, { Rk: 40, Rh: 40 }], [1.3, { Rk: 92, Rh: 46 }], [1.7, { ikR: 0, Rk: 36, Rh: 36 }], [2.0, { ikR: 1, Rh: 6, Rk: 14, px: 0, hp: 4, sp: 4 }], [2.6, { ikR: 1, Rh: 0, Rk: 10, Rf: 0 }]], { still: 1 }),
  'small-hops': clip(1.9, [[0, { py: 0 }], [0.2, { py: -0.09, sp: 10 }], [0.45, { py: 0, ...arms(16, 20, 70) }], [0.62, { py: -0.09, sp: 10 }], [0.9, { py: 0 }], [1.05, { py: -0.09, sp: 10 }], [1.3, { py: 0, hp: -8 }], [1.9, {}]], { jump: [0.26, 0.56, 0.1], still: 1 }),
};
export const CARE_ACTS = { ...actsOf({ ...COLD, ...TALK, ...BACK }), ...ENTER };

const tubHands = DAILY.tub.hands;
export const CARE_STANCES = {
  /** Banheira de gelo, com reação: solta a borda para esfregar o braço, sopra, joga a cabeça para trás. */
  'tub-cold': { full: 1, fn: clipLoop((s, t, a, o) => DAILY.tub.fn(s, t, a, o), V(COLD), { L: 4.2, calm: 0.2 }), hands(t, a, o) { const w = loose(a), h = tubHands(t, a, o); return h.map((q, i) => [q[0], q[1], q[2], q[3], w[i]]); } },
  /** Deitado na maca com a perna direita erguida pelo fisioterapeuta (alongamento de posterior). */
  'lie-raise': { full: 1, fn(s, t, a, o) { DAILY.lie.fn(s, t, a, { ...o, knee: 0, variant: undefined }); const e = raise(t); put(s, { Rh: e, Rk: 6, Rf: 4 - e * 0.12, Ra: 2, Rt: 0, hp: 12 + 14 * sm((e - 52) / 14), sp: 3 + 3 * sm((e - 56) / 8) }); } },
  /** Fisioterapeuta no lado direito da maca (o mesmo ponto da massagem): uma mão no calcanhar, outra acima do joelho. */
  'raise-leg': { width: 0.17, fn(s, t, a, o) { const e = raise(t); a.re = e; put(s, { sp: lerp(18, 6, e / 70), rp: 6, py: -0.05, pz: -0.03, hp: lerp(16, 0, e / 70), hy: 22 - 16 * e / 70 + 10 * no(t * 0.2, a.i), sy: -8, Lq: 20, Rq: 20 }); }, hands(t, a, o) { const e = (a.re || 40) / D, top = H(o, 0.82, a) + 0.12, z = 0.5 / a.scale - 0.1, leg = (r) => [0.42 / a.scale - r * cos(e), top + r * sin(e)], h = leg(0.76), k = leg(0.36); return [[k[0], k[1] + 0.06, z - 0.02, 0.4], [h[0], h[1] - 0.04, z, 0.25]]; } },
  /** Sentado na maca ou na cadeira, inclinado para ver o exame na mão do médico. */
  'look-sheet': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.48, a), 6); put(s, { sp: 18 + 1.5 * sin(t * 1.6), hp: 4 + 5 * no(t * 0.3, a.i), hy: 16 * (o.side || 1) + 6 * no(t * 0.25, a.i + 3), Lq: 34, Rq: 34 }); }, [TALK['p-worry'], TALK['p-relief']], { L: 5.2, calm: 0.25 }), feet: (i) => [(i ? -1 : 1) * 0.14, 0, i ? 0.42 : 0.36, 0, i ? -0.1 : 0.2], hands(t, a) { const [w, w2] = loose(a), l = a.T[12], r = a.T[15]; return [[l[0], l[1] + 0.07, l[2] - 0.05, 0.4, w], [r[0], r[1] + 0.07, r[2] - 0.05, 0.4, w2]]; } },
  /** Médico mostrando o exame: segura no alto com a esquerda e aponta com a direita. */
  'show-sheet': { width: 0.15, fn(s, t, a) { const u = fr(t / 6 + a.ph) * 6, g = win(u, 0.4, 4.6, 0.5), j = no(t * 1.7, a.i); a.sg = g; idle(s, t, a, 0.6); put(s, { sp: 4 + 2 * g, hp: lerp(2, 8, g) + 3 * j, hy: lerp(-14, 24, g) + 4 * no(t * 0.5, 2), Lq: 14, Rq: 0 }); }, hands(t, a) { const g = a.sg || 0, c = a.T[2]; return [[0.24, c[1] + 0.2, 0.34, 0.25], [lerp(-0.16, 0.17 + 0.03 * sin(t * 2.4), g), c[1] + lerp(-0.12, 0.22 + 0.07 * sin(t * 1.3), g), lerp(0.28, 0.4, g), 0.3]]; } },
  /** Ajoelhado, enrola a faixa no tornozelo do paciente da cadeira (ele está a 1,35 com a perna esticada). */
  wrap: { full: 1, fn(s, t, a) { const c = sin(t * 3.4); put(s, { ...kneel, rp: 14, sp: 40 + 2 * c, hp: 4 + 4 * no(t * 0.4, a.i), sr: 2 * c, Lq: 20, Rq: 20 + 20 * c }); }, hands(t, a) { const w = t * 3.4, u = a.up || 0; return [[0.16, 0.2, 0.48, 0.3], [0.1 + 0.085 * cos(w), 0.2 + 0.09 * sin(w), 0.5 - 0.03 * cos(w), 0.3]].map((h) => [h[0], h[1] - u * 0, h[2], h[3]]); } },
  /** Sobe e desce o degrau (topo a 0,30; centro em z 0,40). */
  step: { full: 1, fn(s, t, a, o) { const q = stepAt(t, a); put(s, { gnd: 0, py: -0.02 + q.h, pz: q.z, sp: 6 + 6 * q.w, rp: 4 * q.w, hp: 12 - 8 * q.top, hy: 6 * no(t * 0.3, a.i), Ls: 12 * q.c, Rs: -12 * q.c, Lo: 12, Ro: 12, Le: 50, Re: 50 }); }, feet(i, t, a) { const q = stepAt(t, a), f = q.f[i], k = 0.31 / a.scale; return [(i ? -1 : 1) * 0.11, f.u * k + f.l, lerp(0.02, 0.4 / a.scale, f.u), f.p, i ? -0.08 : 0.08]; } },
  /** Ponte: de costas no colchonete, sobe o quadril e segura. */
  bridge: { full: 1, fn(s, t, a, o) { const q = rep(t, a, { T: o.rate || 3.2, n: 7, rest: 5, up: 0.3, hold: 0.28 }), d = q.d, th = lerp(-88, -112, d); put(s, { gnd: 0, py: 0.13 + 0.2 * d - 0.95, pz: 0, rp: th, sp: lerp(4, 6, d), hp: lerp(12, 20, d), hy: 14 * no(t * 0.2, a.i), Ls: 6, Rs: 6, Lo: 30, Ro: 30, Le: 6, Re: 6, Lq: 0, Rq: 0 }); relax(s, t, a); }, feet: (i) => [(i ? -1 : 1) * 0.12, 0, 0.52, 0, 0], hands: () => [[0.34, 0.05, -0.28, 0.1], [-0.34, 0.05, -0.28, 0.1]] },
  /** Médico orientando em pé, com a prancheta debaixo do braço. */
  'doctor-talk': { width: 0.15, fn: clipLoop((s, t, a) => { idle(s, t, a, 1); put(s, { sp: 3, hp: 5 + 4 * no(t * 0.3, a.i), hy: 10 * no(t * 0.24, a.i + 2), ...LH(0.06, -0.04, 0.2, 0.4), Rs: 0, Ro: 8, Re: 18 }); }, [TALK['m-explain'], TALK['m-weeks']], { L: 4.4, calm: 0.2 }) },
};
/** Ciclo do degrau: direito sobe, esquerdo sobe, respira, direito desce, esquerdo desce. */
function stepAt(t, a) {
  const T = 4.2, u = fr(t / T + a.ph) * T, mv = (t0, t1) => sm((u - t0) / (t1 - t0)), r = mv(0, 0.55) - mv(2.3, 2.85), l = mv(0.75, 1.3) - mv(3.05, 3.6), arc = (t0, t1) => { const w = cl((u - t0) / (t1 - t0)); return sin(w * Math.PI); };
  const up = sm((u - 0.6) / 0.6) - sm((u - 2.6) / 0.9), z = 0.34 * (sm((u - 0.35) / 0.75) - sm((u - 2.55) / 0.95)), k = 0.31 / a.scale;
  return { h: up * k - 0.03 * (1 - up) * win(u, 0.2, 1.1, 0.3), z, w: win(u, 0.2, 1.3, 0.4), top: up, c: sin(u / T * TAU * 2), f: [{ u: l, l: 0.13 * arc(0.75, 1.3) + 0.05 * arc(3.05, 3.6), p: 12 * arc(0.75, 1.3) }, { u: r, l: 0.16 * arc(0, 0.55) + 0.05 * arc(2.3, 2.85), p: 12 * arc(0, 0.55) }] };
}
