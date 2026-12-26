// Gestos da briga de maquete (docs/CONTRATO.md, seção 24): peito com peito, agarrão de camisa, empurrão, dedo na cara e a turma do deixa-disso.
// Ninguém acerta ninguém e ninguém cai: o empurrão faz recuar um passo, e só. Mesmas convenções de moves-show-*.js. Módulo puro.
import { sin, abs, floor, fr, hash, no, win, hit, cl, AR, LH, RH, HH, REST, steps, put, on, BONE, register } from './moves-show-rig.js';

// Reações curtas. As mãos saem do mesmo referencial do peito e soltam o alvo no fim.
const free = { ...REST, LI: 0, RI: 0 };
const beat = (dur, keys, contact = .28) => () => ({
  contact, dur, in: .09, out: .18, maxv: 2, keys: [[0, free], ...keys, [dur, free]],
});
const REACTIONS = {
  // Oferece a mão, retira no último instante e usa a mesma mão para ajeitar o cabelo.
  'br-penteia': beat(.92, [
    [.15, { ...RH(.055, -.12, .345, .15), sp: 6, sy: 9, hp: 7 }],
    [.29, { ...RH(.045, -.1, .365, .15), sp: 5, sy: 8, hy: 5 }],
    [.44, { ...RH(.11, .3, .29, .77), sp: -5, sy: -9, hp: -8, sr: 6 }],
    [.56, { ...RH(.07, .5, .09, 1), sp: -4, sy: -14, hr: 7, hp: 6 }],
    [.72, { ...RH(.15, .43, -.06, 1), sp: -3, hr: 5, hy: -18 }],
  ]),
  // Fica no vácuo, olha para a palma da mão vazia e só então encara o rival.
  'br-vacuo': beat(1, [
    [.18, { ...RH(.055, -.11, .315), sp: 6, hp: 6 }],
    [.36, { ...RH(.045, -.09, .345), sp: 8, hp: 11 }],
    [.52, { ...RH(.1, .02, .24, .55), ...LH(.3, -.16, .11), Rq: 74, hp: 29, hy: -16, hr: 12, py: -.04 }],
    [.71, { ...HH(.36, .015, .18, .5), Rq: 68, Lq: 68, sp: -5, hp: -6, hr: -11 }],
  ]),
  // O companheiro desenha uma tela de vídeo com as duas mãos.
  'br-video': beat(1.62, [
    [.26, { ...HH(.035, .31, .32), hp: -7, py: -.03 }],
    [.51, { ...HH(.32, .31, .32), sp: 2, hp: -6 }],
    [.85, { ...HH(.32, -.04, .36), sp: 9, hp: 4 }],
    [1.08, { ...HH(.035, -.04, .36), sp: 10, hp: 7 }],
    [1.32, { ...HH(.43, .08, .23), Lq: 60, Rq: 60, sp: -4, hr: -9 }],
  ]),
  // O cartão sobe. Quem estava reclamando guarda as mãos e olha para o céu.
  'br-santo': beat(1.34, [
    [.16, { ...HH(.36, .22, .2), py: -.04, sp: -8, hp: -7 }],
    [.34, { ...HH(.12, -.24, -.14, .44), sp: -6, hp: -21, hy: 32, sr: -3 }],
    [.8, { ...HH(.08, -.29, -.15, .5), sp: -7, hp: -18, hy: 23 }],
    [1.03, { ...HH(.12, -.23, -.12), hy: -18, hp: -3 }],
  ]),
  // "Eu?" Aponta para o próprio peito, espia por cima do ombro e indica quem está atrás.
  'br-vizinho': beat(1.32, [
    [.17, { ...HH(.085, .085, .17, .88), sp: -7, hp: 9, py: -.05 }],
    [.32, { ...HH(.09, .07, .165, .89), hp: -4, sy: -21, hy: -51, sr: 6 }],
    [.5, { ...RH(.49, .18, -.2, .65), ...LH(.12, .07, .16), sy: -22, hy: -14, hp: -5 }],
    [.75, { ...RH(.47, .22, -.18, .55), ...LH(.26, 0, .17), hy: 19, hr: -11, sy: -18, sp: -4 }],
    [.98, { ...HH(.4, .05, .22), sp: 6, hp: -9 }],
  ]),
  // Arrependimento tardio. Cobre o rosto e abre uma fresta para ver a cor do cartão.
  'br-fresta': beat(1.3, [
    [.17, { ...HH(.08, .33, .175, .72), sp: 9, hp: 8, py: -.065 }],
    [.33, { ...HH(.065, .335, .16, .77), sp: 11, hp: 11, py: -.08 }],
    [.5, { ...RH(.08, .34, .16, .72), ...LH(.26, .3, .16, .72), hy: 12, sp: 4, hp: -3, hr: -10 }],
    [.8, { ...HH(.17, .4, .05, .94), sp: -6, hp: -22, py: -.04 }],
  ]),
  // O goleiro chega confiante, se abaixa com o bate-boca e separa de novo.
  'br-sanduiche': beat(1.74, [
    [.16, { ...AR(15, 88, 12), hy: 42, sp: 6, hp: -8, py: -.055 }],
    [.39, { ...AR(12, 64, 51), hy: -38, hr: 8, py: -.1, sp: 8 }],
    [.57, { ...HH(.16, .36, .02, 1), hp: 19, hy: -12, sp: 16, py: -.24 }],
    [.8, { ...HH(.17, .39, .08, 1), hp: -10, hy: 31, sp: 12, py: -.19 }],
    [1.05, { ...AR(14, 95, 10), py: -.07, sp: 6, hp: -12, hy: -47, px: -.06 }],
    [1.42, { ...AR(12, 83, 19), py: -.05, hp: -7, hy: 48, px: .055 }],
  ], .57),
  // Depois da sequência de vermelhos o juiz confere o braço e solta o pulso cansado.
  'br-pulso': beat(1.42, [
    [.16, { ...RH(.17, .28, .24), ...LH(-.04, .08, .2), hy: -13, hp: 12 }],
    [.38, { ...RH(.14, .14, .285), ...LH(-.09, .05, .24), hp: 18, hy: -13, sp: 7 }],
    [.54, { ...RH(.31, -.09, .2), Rq: 55, hp: 14, hr: -7 }],
    [.68, { ...RH(.27, .12, .28), Rq: -40, hp: 9 }],
    [.82, { ...RH(.33, -.1, .24), Rq: 54, hp: 13 }],
    [1.06, { ...RH(.08, .38, .16, .84), ...LH(.2, -.25, .04), sp: -4, hp: -11, hr: 13 }],
  ]),
};

const ACTS = {
  ...REACTIONS,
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
  // Só o tronco. O motor continua controlando o passo e a bola na mão do gandula.
  'br-fuga': { fn(s, t, a) {
    const w = sin(6.4 * t + a.ph), back = win(fr(t * .8 + a.ph) * 1.25, .03, .94, .23);
    s('sy', 17 * back); s('hy', 52 * back); s('hr', -7 * back); s('hp', -8 + 4 * w);
  } },
  'br-alarme': { fn(s, t, a) {
    const w = sin(7 * t + a.ph);
    s('hy', 30 * sin(t * 3.1 + a.ph)); s('sp', 7); s('hp', -12);
    s('Rs', 124 + 23 * w); s('Ls', 124 - 23 * w); s('Ro', 48); s('Lo', 48);
    s('Re', 25 - 13 * w); s('Le', 25 + 13 * w);
  } },
  // Na fila do túnel ainda dá uma olhada para trás e pede explicação.
  'br-recurso': { fn(s, t, a) {
    const u = win(fr(t * .47 + a.ph) * 2.13, .08, 1.86, .4);
    s('sy', -18 * u); s('hy', -52 * u); s('hr', 8 * u); s('hp', 11 - 20 * u);
    put(s, RH(.36, .12 + .045 * sin(9 * t), .22, .6, u)); s('Rq', 62 * u);
  } },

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
