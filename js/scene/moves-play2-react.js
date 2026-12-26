// Reações de jogo vivo, de um a dois segundos: pedir a bola, mostrar o passe, mandar subir, pedir calma, chamar a torcida, a água, o meião, a chuteira, o cansaço.
// Completa moves-play-react.js (as reações coladas no chute, do primeiro animador): aqui estão só as que faltavam. Formato das fichas: moves-play-kit.js.
// As de braço (ask-ball, ask-feet, point-pass, team-up, crowd-call) não travam o corpo: valem parado, andando ou correndo, e `toward` vira o jogador para quem ele chama.
import { T, B, on, LH, RH, HH, free, P } from './moves-play-kit.js';
import { _, STAND, END, UP, FWD, DOWN, ARM, walk, seq, A2, AR } from './moves-play2-kit.js';

const N = { fam: 'reacao', noBall: 1 };
/** Mãos nos joelhos, em metros do corpo (o tronco pode balançar que elas não saem do lugar). */
const KNEES = (y = 0.5, z = 0.17) => [[0.135, y, z, 0.25], [-0.135, y, z, 0.25]];

export const REACT2 = {
  // ---- Pedindo jogo ----
  // Braço reto no alto, a mão abre e fecha uma vez, o peito sobe junto: "aqui!".
  'ask-ball': { ...N, pt: 'Pede a bola com o braço no alto', run: 3, carry: 1, c: 0.3, d: 1.4, in: 0.1, out: 0.36, cams: 'lado,frente,costas',
    keys: seq([0, P(T(8, 0, 0, -4), DOWN('R', 50), DOWN('L', 40))], [0.13, P(T(11, -5, 0, -2), ARM('R', -18, 16, 70), ARM('L', 14, 16, 50))], [0.3, P(UP('R', 6), T(-2, 5, -3, -9), { Rq: -24 }, ARM('L', -12, 20, 44))], [0.42, ARM('R', 160, 9, 12)],
      [0.56, P(UP('R', 4), { Rq: 16 })], [0.72, P(ARM('R', 164, 12, 22), { Rq: -22 })], [0.88, P(UP('R', 5), T(-1, 4, -3, -8), { Rq: 10 })], [1.08, P(ARM('R', 120, 16, 50), T(5, 0, 0, -5))], [1.4, P(T(8, 0, 0, -4), DOWN('R', 50), DOWN('L', 40), { Rq: 10 })]) },
  // Bola no pé: as duas mãos baixas e abertas mostram o chão à frente, duas vezes, com o corpo assentando.
  'ask-feet': { ...N, pt: 'Pede a bola no pé: mãos baixas mostrando o chão', c: 0.34, d: 1.5, in: 0.12, out: 0.36, maxv: 2.2, cams: 'lado,frente,costas',
    keys: seq([0, P(T(8, 0, 0, -4), B(-0.02, 0, 0, 0, 0, 0), A2(4, 16, 40))], [0.16, P(T(10, 0, 0, -6), B(-0.04, 0, 0, 1, 0, 0), A2(24, 22, 70))], [0.34, P(T(17, 0, 0, -12), B(-0.1, 0, 0.02, 4, 0, 0), AR(38, 26, 14, 38, 26, 14, 40, 40), { Lq: -10, Rq: -10 })],
      [0.52, P(T(13, 0, 0, -9), B(-0.07, 0, 0.01, 3, 0, 0), AR(30, 26, 40, 30, 26, 40, 40, 40))], [0.7, P(T(18, 0, 0, -12), B(-0.11, 0, 0.02, 4, 0, 0), AR(40, 28, 12, 40, 28, 12, 40, 40))], [1.0, P(T(15, 0, 0, -10), B(-0.08, 0, 0.01, 3, 0, 0), AR(36, 26, 20, 36, 26, 20, 40, 40))], [1.5, P(T(8, 0, 0, -4), B(-0.02, 0, 0, 0, 0, 0), A2(4, 16, 40, 0), { Lq: 10, Rq: 10 })]) },
  // Mostra o espaço: o braço estica na diagonal da corrida, dá uma segunda estocada, e a cabeça fica em quem tem a bola (do outro lado).
  'point-pass': { ...N, pt: 'Aponta onde quer o passe', run: 3.4, carry: 1, c: 0.32, d: 1.4, in: 0.1, out: 0.36, cams: 'lado,frente,costas',
    keys: seq([0, P(T(9, 0, 0, -4), DOWN('R', 50), DOWN('L', 44))], [0.14, P(T(10, 8, 0, -4, 20), ARM('R', 30, 16, 96), ARM('L', -10, 18, 50))], [0.32, P(FWD('R', -6, 24), T(12, -10, 2, -8, 34), ARM('L', -22, 22, 46))], [0.44, ARM('R', 78, 24, 14)],
      [0.58, P(ARM('R', 60, 22, 60), T(10, -4, 1, -6, 36))], [0.76, P(FWD('R', -4, 26), T(13, -11, 2, -8, 30))], [0.88, ARM('R', 80, 26, 12)], [1.05, P(FWD('R', -6, 24), T(12, -8, 2, -7, 22))], [1.4, P(T(9, 0, 0, -4, 0), DOWN('R', 50), DOWN('L', 44))]) },
  // "Sobe!": os dois braços varrem de baixo para cima e para a frente, duas vezes, com o corpo indo junto.
  'team-up': { ...N, pt: 'Manda o time subir: os braços empurram para a frente e para cima', c: 0.4, d: 1.8, in: 0.1, out: 0.4, maxv: 3, cams: 'lado,frente,costas',
    path: [[0, 0, 0], [0.16, 0, 0.01], [0.42, 0, 0.2], [1.8, 0, 0.22]], steps: walk([['L', 0.4, 0.18], ['R', 1.36, 0.03]]),
    keys: seq([0, P(T(8, 0, 0, -4), B(-0.02, 0, 0, 0, 0, 0), A2(4, 16, 40))], [0.18, P(T(19, 0, 0, -8), B(-0.1, 0, -0.01, 5, 0, 0), AR(-24, 18, 34, -24, 18, 34, 0, 0), { Lq: -30, Rq: -30 })],
      [0.4, P(T(-2, 0, 0, -12), B(0.01, 0, 0.04, -2, 0, 0), AR(124, 14, 16, 124, 14, 16, 0, 0))], [0.54, AR(112, 15, 38, 112, 15, 38, 0, 0)], [0.74, P(T(16, 0, 0, -8), B(-0.09, 0, 0.01, 4, 0, 0), AR(-10, 18, 36, -10, 18, 36, 0, 0))],
      [0.96, P(T(-3, 6, 0, -13, 12), B(0.01, 0, 0.04, -2, 0, 0), AR(128, 15, 14, 120, 13, 20, 0, 0))], [1.12, AR(114, 16, 38, 108, 14, 42, 0, 0)], [1.35, P(T(5, 0, 0, -8, 0), B(-0.02, 0, 0.01, 0, 0, 0), AR(50, 18, 60, 50, 18, 60, 0, 0))], [1.8, P(T(8, 0, 0, -4), B(-0.02, 0, 0, 0, 0, 0), A2(4, 16, 40, 0), { Lq: 10, Rq: 10 })]) },
  // Duas palmas secas na frente do peito e as mãos descem empurrando o ar duas vezes: "calma, calma".
  'calm-clap': { ...N, pt: 'Bate palma e pede calma com as mãos', c: 0.3, d: 2.0, in: 0.12, out: 0.4, maxv: 2, cams: 'lado,frente,costas',
    keys: seq([0, P(T(6, 0, 0, -4), B(-0.01, 0, 0, 0, 0, 0), A2(4, 16, 40))], [0.16, P(HH(0.17, 0.12, 0.34, 0.2), T(5, 0, 0, -8))], [0.3, P(HH(0.022, 0.13, 0.4, 0.2), T(9, 0, 0, -6), B(-0.02, 0, 0.01, 1, 0, 0))], [0.42, HH(0.16, 0.13, 0.35, 0.2)], [0.55, P(HH(0.022, 0.13, 0.4, 0.2), T(9, 3, 0, -6, 10))], [0.7, P(HH(0.2, 0.16, 0.36, 0.2), T(5, 0, 0, -8, 12))],
      [0.95, P(HH(0.3, -0.12, 0.44, 0.1), T(15, 0, 0, -10, 12), B(-0.08, 0, 0.01, 3, 0, 0), { Lq: -40, Rq: -40 })], [1.12, P(HH(0.29, 0.06, 0.4, 0.1), T(9, 0, 0, -8, -6), B(-0.03, 0, 0, 1, 0, 0))], [1.3, P(HH(0.31, -0.14, 0.44, 0.1), T(16, 0, 0, -10, -14), B(-0.09, 0, 0.01, 3, 0, 0))], [1.55, P(HH(0.3, -0.08, 0.4, 0.1), T(11, 0, 0, -8, -6), B(-0.05, 0, 0, 1, 0, 0))], [2.0, P(T(6, 0, 0, -4, 0), B(-0.01, 0, 0, 0, 0, 0), A2(4, 16, 40), free, { Lq: 10, Rq: 10 })]) },
  // Chama a torcida: os braços sobem abertos três vezes, palmas para cima, o corpo vira de um lado para o outro e pula junto.
  'crowd-call': { ...N, pt: 'Chama a torcida: braços subindo abertos', c: 0.34, d: 2.1, in: 0.1, out: 0.4, maxv: 2.4, cams: 'lado,frente,costas',
    keys: seq([0, P(T(6, 0, 0, -6), B(-0.01, 0, 0, 0, 0, 0), A2(4, 16, 40))], [0.16, P(T(13, 0, 0, -6), B(-0.07, 0, 0, 3, 0, 0), AR(10, 50, 40, 10, 50, 40, 70, 70))], [0.34, P(T(-6, 10, 0, -16, 16), B(0.02, 0, 0, -2, 0, 4), AR(40, 124, 26, 40, 124, 26, 70, 70), { Lq: -20, Rq: -20 })],
      [0.54, P(T(9, 6, 0, -8, 12), B(-0.06, 0, 0, 2, 0, 2), AR(14, 62, 44, 14, 62, 44, 70, 70))], [0.76, P(T(-7, -6, 0, -17, -10), B(0.025, 0, 0, -2, 0, -3), AR(44, 128, 24, 44, 128, 24, 70, 70))], [0.96, P(T(9, -10, 0, -8, -16), B(-0.06, 0, 0, 2, 0, -4), AR(14, 62, 44, 14, 62, 44, 70, 70))],
      [1.18, P(T(-8, 0, 0, -18, 0), B(0.03, 0, 0, -2, 0, 0), AR(48, 132, 20, 48, 132, 20, 70, 70))], [1.5, P(T(-5, 0, 0, -14), B(0.01, 0, 0, -1, 0, 0), AR(44, 124, 30, 44, 124, 30, 70, 70))], [2.1, P(T(6, 0, 0, -6), B(-0.01, 0, 0, 0, 0, 0), A2(4, 16, 40, 0), { Lq: 10, Rq: 10 })]) },

  // ---- Bola parada, jogo parado ----
  // Água: aperta a garrafa na boca com a cabeça para trás, bochecha, inclina de lado e cospe; limpa a boca no antebraço. A garrafa aparece sozinha na mão direita.
  'spit-water': { ...N, pt: 'Joga água na boca, bochecha e cospe de lado', c: 1.38, d: 2.3, in: 0.16, out: 0.4, still: 1, prop: ['bottle', {}, 0.06, 1.62], cams: 'lado,frente,costas',
    keys: seq([0, STAND], [0.16, P(RH(0.14, 0.1, 0.3, 0.2), T(4, 0, 0, 2))], [0.36, P(RH(0.05, 0.34, 0.21, 0.35), T(-6, 0, 0, -24), B(0.005, 0, -0.01, -2, 0, 0), { Rq: -40 })], [0.78, P(RH(0.05, 0.345, 0.21, 0.35), T(-8, 0, 0, -27), { Rq: -52 })],
      [0.96, P(RH(0.2, 0.06, 0.27, 0.2), T(2, 0, 0, -4, 8), B(0, 0, 0, 0, 0, 0), { Rq: 0 })], [1.08, T(3, 0, 0, 0, -8)], [1.2, T(2, 6, 0, -6, 10)],
      [1.38, P(T(24, 18, 6, 14, 30), B(-0.06, 0.03, 0.02, 5, -3, 4), RH(0.24, -0.04, 0.2, 0.2), ARM('L', 10, 26, 30))], [1.5, P(T(19, 16, 5, 10, 26), B(-0.05, 0.03, 0.02, 4, -3, 4))],
      [1.72, P(T(8, 4, 0, 6, 4), B(-0.02, 0, 0, 1, 0, 0), LH(-0.02, 0.31, 0.2, 0.7), { RI: 0 }, DOWN('R', 30))], [1.9, P(LH(0.06, 0.3, 0.2, 0.7), T(6, -4, 0, 2, -6))], [2.3, P(END, free)]) },
  // Meião: passo à frente, dobra o tronco, as duas mãos sobem pela canela até debaixo do joelho, e levanta ajeitando o corpo.
  'sock-fix': { ...N, pt: 'Ajeita o meião', c: 0.8, d: 2.0, in: 0.14, out: 0.36, cams: 'lado,frente,costas', view: [0, 0.75, 30],
    path: [[0, 0, 0], [0.12, 0, 0.01], [0.4, 0, 0.1], [2.0, 0, 0.1]], steps: walk([['R', 0.36, 0.3, 0.1]]),
    grip: [[0.34, null, null, 0], [0.56, [-0.02, 0.16, 0.36, 0.3], [-0.2, 0.16, 0.36, 0.2], 1], [0.8, [-0.02, 0.27, 0.37, 0.3], [-0.2, 0.27, 0.37, 0.2], 1], [1.0, [-0.02, 0.4, 0.34, 0.3], [-0.2, 0.4, 0.34, 0.2], 1], [1.12, [-0.02, 0.36, 0.35, 0.3], [-0.2, 0.36, 0.35, 0.2], 1], [1.24, [-0.02, 0.42, 0.34, 0.3], [-0.2, 0.42, 0.34, 0.2], 1], [1.5, null, null, 0]],
    keys: seq([0, STAND], [0.3, P(T(26, -4, 0, 10), B(-0.1, 0.02, -0.03, 8, 0, 0), A2(30, 14, 20))], [0.56, P(T(62, -8, 0, 20), B(-0.24, 0.04, -0.1, 20, 0, -4))], [0.8, P(T(64, -8, 0, 22), B(-0.25, 0.04, -0.1, 21, 0, -4))], [1.0, P(T(56, -8, 0, 18), B(-0.21, 0.04, -0.09, 18, 0, -4))], [1.24, P(T(54, -8, 0, 12), B(-0.2, 0.04, -0.09, 17, 0, -4))],
      [1.55, P(T(22, -2, 0, -4), B(-0.08, 0.02, -0.03, 6, 0, 0), A2(24, 16, 30))], [2.0, END]) },
  // Chuteira: desce num joelho, o outro pé à frente, as mãos dão o laço e puxam; levanta empurrando o joelho.
  'boot-tie': { ...N, pt: 'Ajoelha e amarra a chuteira', c: 1.0, d: 2.5, in: 0.14, out: 0.3, still: 1, cams: 'lado,frente,costas', view: [0, 0.65, 30],
    grip: [[0.4, null, null, 0], [0.62, [-0.03, 0.16, 0.44, 0.3], [-0.2, 0.16, 0.44, 0.25], 1], [0.78, [-0.07, 0.2, 0.46, 0.3], [-0.16, 0.15, 0.43, 0.25], 1], [0.94, [-0.15, 0.16, 0.44, 0.3], [-0.08, 0.2, 0.46, 0.25], 1], [1.1, [-0.02, 0.2, 0.45, 0.3], [-0.22, 0.2, 0.45, 0.25], 1], [1.24, [0.03, 0.23, 0.44, 0.3], [-0.27, 0.23, 0.44, 0.25], 1], [1.4, [-0.04, 0.17, 0.44, 0.3], [-0.19, 0.17, 0.44, 0.25], 1], [1.66, null, null, 0]],
    keys: seq([0, P(STAND, { gnd: 0 })], [0.22, P(T(20, 0, 0, 8), B(-0.2, 0, 0, 6, 0, 0), on, A2(30, 16, 30))], [0.44, P(B(-0.46, 0, -0.02, 10, 0, 0), { gnd: 1, ikL: 0, ikR: 0, Lh: 8, Lk: 100, La: 8, Lt: 0, Lf: 48, Rh: 94, Rk: 98, Ra: 7, Rt: 0, Rf: 0 }, T(34, 0, 0, 18), A2(40, 14, 30))],
      [0.62, P(B(-0.46, 0, -0.02, 14, 0, 0), T(46, -6, 0, 24))], [1.0, P(B(-0.46, 0, -0.02, 15, 0, 0), T(48, -6, 0, 26))], [1.24, P(B(-0.45, 0, -0.02, 13, 0, 0), T(43, -6, 0, 20))], [1.4, P(B(-0.46, 0, -0.02, 14, 0, 0), T(46, -6, 0, 24))],
      [1.72, P(B(-0.44, 0, -0.01, 12, 0, 0), { gnd: 1, Lh: 8, Lk: 100, Lf: 48, Rh: 94, Rk: 98 }, T(30, 0, 0, 6), AR(30, 16, 30, 46, 10, 20))], [2.0, P(B(-0.3, 0, 0.02, 14, 0, 0), { gnd: 1, ikL: 0, ikR: 0, Lh: 0, Lk: 54, La: 5, Lf: 32, Rh: 58, Rk: 62, Ra: 5, Rf: -2 }, T(22, 0, 0, 0), AR(14, 16, 34, 30, 12, 24))],
      [2.24, P(B(-0.09, 0, 0.01, 6, 0, 0), on, { gnd: 0 }, T(13, 0, 0, -4), A2(6, 14, 30))], [2.5, P(END, { gnd: 0 })]) },
  // Cansaço: dobra, mãos nos joelhos, duas puxadas de ar com as costas subindo, levanta a cabeça para ver o jogo e endireita.
  'knees-rest': { ...N, pt: 'Mãos nos joelhos, puxando o ar', c: 0.5, d: 2.3, in: 0.16, out: 0.4, still: 1, cams: 'lado,frente,costas', view: [0, 0.8, 29],
    grip: [[0.24, null, null, 0], [0.5, ...KNEES(0.49, 0.2), 1], [1.75, ...KNEES(0.49, 0.2), 1], [2.0, null, null, 0]],
    keys: seq([0, STAND], [0.24, P(T(24, 0, 0, 8), B(-0.07, 0, -0.04, 6, 0, 0), A2(20, 16, 20))], [0.5, P(T(48, 0, 0, 22), B(-0.15, 0, -0.13, 16, 0, 0))], [0.76, P(T(41, 0, 0, 16), B(-0.13, 0, -0.12, 14, 0, 0))], [1.02, P(T(50, 0, 0, 24), B(-0.16, 0, -0.13, 17, 0, 0))],
      [1.28, P(T(42, 0, 0, 14), B(-0.13, 0, -0.12, 14, 0, 0))], [1.52, P(T(47, 4, 0, -12, 14), B(-0.15, 0, -0.13, 16, 0, 0))], [1.75, P(T(44, 4, 0, -14, 16), B(-0.14, 0, -0.12, 15, 0, 0))], [2.0, P(T(18, 0, 0, -4, 4), B(-0.05, 0, -0.03, 4, 0, 0), A2(16, 16, 24))], [2.3, END]) },
};
void RH; void UP; void _;
