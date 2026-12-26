// Gestos da briga de maquete (docs/CONTRATO.md, seção 24): peito com peito, agarrão de camisa, empurrão, dedo na cara e a turma do deixa-disso.
// Ninguém acerta ninguém e ninguém cai: o empurrão faz recuar um passo, e só. Mesmas convenções de moves-show-*.js. Módulo puro.
import { sin, abs, floor, fr, hash, no, win, hit, cl, AR, LH, RH, HH, REST, steps, put, on, BONE, register } from './moves-show-rig.js';

const ACTS = {
  /** Empurrão com as duas mãos no peito do outro (de frente, a 0,62). O outro faz 'br-shoved' junto. */
  'br-shove': () => ({ contact: 0.3, dur: 1.15, in: 0.12, out: 0.35, still: 1, feet: steps([[0.28, 0.13, 0.3, { d: 0.22 }], [0.95, 0.12, 0.09, { d: 0.26 }]], [[1.05, 0.12, 0.02, { d: 0.24 }]]),
    keys: [[0, REST], [0.16, { ...HH(0.17, 0.08, 0.2, 0.3), sp: -4, rp: -3, py: -0.03, hp: -6 }], [0.3, { ...HH(0.13, 0.14, 0.52, 0.1), sp: 14, rp: 8, pz: 0.12, py: -0.06, hp: -14 }], [0.5, { ...HH(0.16, 0.12, 0.46, 0.1), sp: 11, rp: 6, pz: 0.12 }], [0.8, { ...HH(0.24, -0.12, 0.26, 0.5), sp: 4, rp: 1, pz: 0.04, py: -0.02 }], [1.15, REST]] }),
  /** Leva o empurrão: o tronco vai para trás, os braços abrem, recua um passo e volta de peito estufado. */
  'br-shoved': () => ({ contact: 0.3, dur: 1.5, in: 0.12, out: 0.4, still: 1, feet: steps([[0.72, 0.15, -0.3, { d: 0.26 }], [1.3, 0.12, 0.09, { d: 0.28 }]], [[0.48, 0.16, -0.36, { d: 0.2 }], [1.42, 0.12, 0.02, { d: 0.26 }]]),
    keys: [[0, REST], [0.28, { ...AR(10, 20, 40), sp: 2 }], [0.42, { ...AR(46, 58, 30), sp: -14, rp: -9, pz: -0.14, hp: 14, py: -0.04 }], [0.66, { ...AR(30, 66, 24), sp: -8, rp: -5, pz: -0.3, hp: 8, py: -0.05 }], [0.95, { ...AR(-14, 44, 34), sp: -6, rp: 2, pz: -0.2, hp: -10, py: -0.02 }], [1.5, REST]] }),
  /** Dedo na cara, três vezes, com o outro punho na cintura. */
  'br-finger': () => ({ contact: 0.35, dur: 2.2, in: 0.16, out: 0.4, maxv: 1.6, keys: [[0, REST], [0.35, { ...RH(0.03, 0.3, 0.44, 0.2), ...LH(0.2, -0.26, 0.04, 0.8), sp: 9, hp: -8 }], [0.6, { ...RH(0.04, 0.24, 0.34, 0.3), sp: 6 }], [0.82, { ...RH(0.03, 0.32, 0.46, 0.2), sp: 11, hp: -10 }], [1.06, { ...RH(0.05, 0.24, 0.34, 0.3), sp: 6 }], [1.3, { ...RH(0.03, 0.32, 0.46, 0.2), sp: 11, hp: -10 }], [1.65, { ...RH(0.05, 0.22, 0.32, 0.3), sp: 6 }], [2.2, { ...REST, LI: 0, RI: 0 }]] }),
  /** Provocação: a mão na orelha, "não ouvi". */
  'br-ear': () => ({ contact: 0.3, dur: 1.9, in: 0.16, out: 0.4, maxv: 2, keys: [[0, REST], [0.32, { ...RH(0.17, 0.4, 0.06, 0.9), ...LH(0.21, -0.26, 0.04, 0.8), sr: -7, hr: -10, hp: -4, sp: 4 }], [0.9, { ...RH(0.17, 0.41, 0.06, 0.9), sr: -10, hr: -13, sp: 6 }], [1.4, { ...RH(0.17, 0.4, 0.06, 0.9), sr: -7, hr: -8 }], [1.9, { ...REST, LI: 0, RI: 0 }]] }),
};
const POSES = {
  /** Peito com peito, mãos para trás para não levar cartão. Os dois, de frente, a 0,56. */
  'br-chest': { width: 0.17, fn(s, t, a, o) { const h = o.heat ?? 1, u = fr(t * 0.72 + (o.odd ? 0.5 : 0)), b = hit(u * 1.39, 4) * h, w = no(t * 2.1, a.i); s('rp', 5 + 3 * b); s('sp', -7 + 7 * b); s('hp', -7 - 5 * b); s('hr', 6 * no(t * 1.2, a.i + 2)); s('hy', 5 * w); s('py', -0.03); s('pz', 0.015 + 0.07 * b); s('px', 0.02 * w); s('sy', 5 * w); put(s, { ...LH(0.05, -0.28, -0.17, 0.4), ...RH(-0.05, -0.25, -0.19, 0.4) }); } },
  /** Agarrão de camisa, um no outro: puxa e empurra sem sair do lugar. opts.mate; de frente, a 0,66. */
  'br-grab': { width: 0.2, fn(s, t, a, o) { const w = sin(t * 3.3 + (o.odd ? Math.PI : 0)), v = no(t * 1.7, a.i); s('rp', 7 + 5 * w); s('sp', 9 + 4 * w); s('hp', -14); s('hr', 8 * v); s('hy', 8 * no(t * 0.9, a.i + 7)); s('pz', 0.05 * w); s('px', 0.03 * v); s('py', -0.07); s('sy', 7 * v); s('Lq', 40); s('Rq', 40); }, grab: (t, a, b) => (b ? [on(a, b, BONE.chest, -0.12, 0.1, 0.15, 0.3), on(a, b, BONE.chest, 0.12, 0.06, 0.15, 0.3)] : null) },
  /** Deixa-disso: entra no meio de dois com os braços abertos, empurrando para os lados e virando a cabeça de um para o outro. */
  'br-between': { width: 0.22, fn(s, t, a) { const w = sin(t * 2.6 + a.ph), n = abs(sin(t * 4.1 + a.ph)); s('py', -0.09); s('sp', 5 + 3 * n); s('hp', -6); s('hy', 58 * cl(w * 1.6, -1, 1)); s('px', 0.04 * w); s('rr', 3 * w); s('Ls', 14); s('Lo', 84 + 6 * n); s('Le', 16 + 12 * n); s('Rs', 14); s('Ro', 84 - 6 * n); s('Re', 28 - 12 * n); s('Lq', -50); s('Rq', -50); } },
  /** Juiz recuando com o cartão no alto e a outra mão pedindo distância. */
  'br-ref-back': { width: 0.14, fn(s, t, a) { const n = abs(sin(t * 3 + a.ph)); s('sp', -8); s('rp', -4); s('hp', 4); s('hy', 14 * sin(t * 1.3)); s('py', -0.03); s('Rs', 172); s('Ro', 6); s('Re', 4); put(s, LH(0.14, 0.12 + 0.03 * n, 0.44, 0.1)); s('Lq', -50); } },
  /** Correndo e gritando com um braço no alto: "para, para!". Só o tronco e os braços; as pernas são da corrida. */
  'br-stop-run': { fn(s, t, a) { const w = sin(t * 9 + a.ph); s('sp', 6); s('hp', -12); s('Rs', 158 + 10 * w); s('Ro', 16 + 10 * w); s('Re', 12); } },
};
register(ACTS, POSES);
export const FIGHT_MOVES = [...Object.keys(ACTS), ...Object.keys(POSES)];
