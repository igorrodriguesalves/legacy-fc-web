// Contato e queda: só o que faltava em moves-play-contact.js e moves-play-defense.js (do primeiro animador), sem repetir nomes.
// Puxão de camisa em plena corrida (os dois lados), queda teatral, a mão estendida para levantar o adversário (e quem é levantado),
// o salto por cima de quem caiu, e levantar poupando a perna para sair mancando. Formato das fichas: moves-play-kit.js.
// `duo` é só para a bancada (tools/tiras2.mjs): o segundo ator, onde fica (metros, no referencial do primeiro), virado para onde (graus) e com que atraso.
import { T, B, RL, LL, onR, onL, on, AR, A2, LH, free, P, REST, SIDE } from './moves-play-kit.js';
import { STAND, END, FWD, DOWN, ARM, afterRun, walk, seq } from './moves-play2-kit.js';

const K = { fam: 'contato', noBall: 1 }, G = { gnd: 1 }, FEET = { ikL: 1, ikR: 1, gnd: 0 }, TAU = Math.PI * 2;
const RUN = P(T(12, 0, 0, -6), B(-0.03, 0, 0, 3, 0, 0), AR(-14, 16, 70, 14, 16, 74));
/** Braços de corrida para o pé que acabou de pousar (o braço do outro lado vai à frente). */
const arms = (foot, k = 1, open = 18) => (foot === 'L' ? AR(-34 * k - 6, open, 78, 38 * k - 4, open, 88) : AR(38 * k - 4, open, 88, -34 * k - 6, open, 78));

/** Queda teatral: voa 0,5 s na velocidade da corrida e gasta o resto rolando. Metros andados em t. */
const DRAMA_Z = (t) => { const v = 3.8, u = Math.min(1, Math.max(0, (t - 0.54) / 1.6)); return t < 0.54 ? v * t : v * 0.54 + v * 1.6 * (u - u * u / 2) * 0.86; };
/** Rolamento: o giro acompanha o chão percorrido depois do pouso, para o corpo rolar e não deslizar. Termina em -986° (duas voltas e dois terços). */
const DRAMA_R = (t) => -40 - 946 * Math.min(1, (DRAMA_Z(t) - DRAMA_Z(0.6)) / (DRAMA_Z(2.14) - DRAMA_Z(0.6)));
/** Salto: mantém a corrida (5,2 m/s) por cima do obstáculo. */
const LEAP_Z = (t) => 5.0 * t;

export const CONTACT2 = {
  // ---- Puxão de camisa correndo ----
  // Quem puxa: estica o braço na corrida, agarra entre os ombros, joga o peso para trás com o cotovelo dobrando e solta. Os dois perdem velocidade juntos.
  'tug-run': { ...K, pt: 'Puxa a camisa em plena corrida', run: 5, carry: 1, maxv: 2.9, c: 0.3, d: 1.45, in: 0.08, out: 0.34, cams: 'lado,frente,costas', view: [0.35, 0.95, 31], duo: ['tugged-run', { x: 0.04, z: 0.7, f: 0, at: 0 }], par: ['tugged-run', 0.04, 0.7, 0, 0],
    keys: seq([0, RUN], [0.16, P(T(18, -8, 0, -10), B(-0.04, 0, 0.02, 5, 0, -4), ARM('R', 68, 8, 34), ARM('L', -30, 20, 70))], [0.3, P(T(21, -14, 0, -12), B(-0.05, 0, 0.04, 7, 0, -6), FWD('R', 4, 1), ARM('L', -36, 22, 64))],
      [0.5, P(T(2, -6, 0, -6), B(-0.11, 0, -0.04, -6, 0, -2), ARM('R', 86, 3, 36), ARM('L', -8, 42, 50))], [0.8, P(T(-5, 0, 0, -4), B(-0.12, 0, -0.06, -9, 0, 0), ARM('R', 82, 5, 54), ARM('L', 12, 48, 50))],
      [1.0, P(T(6, 6, 0, -6), B(-0.07, 0, -0.01, 0, 0, 2), ARM('R', 48, 16, 30), ARM('L', 20, 30, 50))], [1.45, RUN]) },
  // Quem é puxado: o peito estufa, a cabeça vai para trás, os braços sobem abrindo; olha por cima do ombro reclamando e, solto, cai para a frente e recupera a passada.
  'tugged-run': { ...K, pt: 'É puxado pela camisa na corrida', run: 5, carry: 1, maxv: 2.9, c: 0.42, d: 1.5, in: 0.08, out: 0.34, cams: 'lado,frente,costas',
    keys: seq([0, RUN], [0.3, P(T(13, 0, 0, -7), B(-0.03, 0, 0, 3, 0, 0), AR(14, 16, 74, -14, 16, 70))], [0.42, P(T(-17, 10, 0, -24), B(-0.06, 0, -0.07, -11, 0, 6), AR(64, 58, 30, 72, 50, 40))], [0.62, P(T(-21, 14, 4, -10), B(-0.09, 0.02, -0.09, -13, 3, 8), AR(40, 86, 20, 82, 60, 30))],
      [0.85, P(T(-8, 8, 0, 4, -34), B(-0.08, 0, -0.05, -6, 0, 4), AR(30, 72, 40, 52, 50, 50))], [1.05, P(T(16, -6, 0, -6, 0), B(-0.07, 0, 0.03, 5, 0, -2), AR(54, 40, 40, -10, 52, 40))], [1.25, P(T(21, 4, 0, -13), B(-0.05, 0, 0.03, 6, 0, 0), AR(-22, 30, 62, 32, 26, 72))], [1.5, RUN]) },

  // ---- Queda teatral ----
  // Sente o toque e voa: braços para o céu, costas arqueadas, pernas soltas; aterrissa de lado, rola duas vezes e meia e termina encolhido, segurando a canela e balançando.
  'fall-drama': { ...K, pt: 'Queda teatral: voa de braços abertos e rola', run: 4, c: 0.14, d: 2.8, in: 0.08, next: 'up-side', jump: [0.1, 0.54, 0.3], cams: 'lado,frente,costas', view: [0.3, 0.75, 37], shots: [0.02, 0.2, 0.36, 0.6, 0.98, 1.4, 1.9, 2.7],
    path: afterRun(4, 2.8, DRAMA_Z),
    keys: seq([0, P(B(-0.03, 0, 0, 3, 0, 0), { gnd: 0 }, T(12, 0, 0, 0), on, AR(10, 26, 50, 10, 26, 50))],
      [0.14, P(B(0.02, 0, 0, 22, 0, -14), { gnd: 0 }, T(-10, 0, 0, -30), RL(-34, 70, 6, 0, 36), LL(-14, 44, 6, 0, 36), AR(122, 50, 12, 138, 44, 12))],
      [0.32, P(B(-0.02, 0, 0, 54, 0, -44), { gnd: 0 }, T(-21, 0, 0, -36), RL(-30, 46, 12, 0, 40), LL(-12, 70, 12, 0, 40), AR(160, 36, 10, 168, 30, 10))],
      [0.5, P(B(-0.5, 0, 0, 84, -14, -84), { gnd: 0.6 }, T(-6, 0, 0, -22), RL(-6, 36, 8, 0, 34), LL(8, 60, 8, 0, 34), AR(140, 30, 30, 140, 30, 30))],
      [0.6, P(B(-0.78, 0, 0, 90, -40, -90), G, T(8, 0, 0, -8), RL(10, 44, 6, 0, 30), LL(20, 62, 8, 0, 30), AR(110, 24, 60, 110, 24, 60))],
      ...[[0.82, 16, 14, 24, 50, 34, 66, 60, 24, 80], [1.04, 14, 6, 30, 60, 44, 76, 70, 30, 60], [1.26, 6, -6, 14, 34, 22, 50, 110, 56, 24], [1.48, 16, 10, 28, 56, 40, 72, 64, 24, 80], [1.7, 20, 14, 40, 70, 54, 84, 60, 16, 70], [1.92, 26, 18, 54, 82, 72, 96, 62, 8, 44]]
        .map(([t, sp, hp, rh, rk, lh, lk, as, ao, ae]) => [t, P(B(-0.8, 0, 0, 90, DRAMA_R(t), -90), G, T(sp, 0, 0, hp), RL(rh, rk, 8, 0, 20), LL(lh, lk, 8, 0, 20), AR(as, ao, ae, as + 4, ao, ae))]),
      [2.14, P(B(-0.8, 0, 0, 90, -986, -90), G, T(32, 0, 0, 22), RL(62, 88, 4, 0, 20), LL(84, 104, 6, 0, 25), AR(62, 4, 28, 70, 6, 38))], [2.36, P(B(-0.8, 0, 0, 90, -972, -90), G, T(38, 0, 0, 28), RL(72, 98, 4, 0, 20), LL(78, 100, 6, 0, 25), AR(66, 4, 24, 74, 6, 32))],
      [2.58, P(B(-0.8, 0, 0, 90, -994, -90), G, T(30, 0, 0, 16), RL(58, 84, 4, 0, 20), LL(88, 106, 6, 0, 25), AR(60, 4, 30, 68, 6, 40))], [2.8, P(B(-0.8, 0, 0, 90, -986, -90), G, T(32, 0, 0, 22), RL(62, 88, 4, 0, 20), LL(84, 104, 6, 0, 25), AR(62, 4, 28, 70, 6, 38))]) },

  // ---- Fair play ----
  // Um passo até quem caiu, dobra com a mão estendida, firma os pés, puxa jogando o peso para trás e termina com dois tapinhas no ombro.
  'hand-up': { ...K, pt: 'Estende a mão e levanta o adversário', c: 0.56, d: 2.4, in: 0.14, out: 0.4, cams: 'lado,frente,costas', view: [0.5, 0.85, 33], duo: ['up-helped', { x: -0.2, z: 1.26, f: 180, at: 0.12, stance: 'down' }], par: ['up-helped', -0.2, 1.26, 180, 0.12],
    path: [[0, 0, 0], [0.14, 0, 0.02], [0.42, 0, 0.3], [2.4, 0, 0.3]], steps: walk([['L', 0.4, 0.24, 0.14]]),
    grip: [[0.3, null, null, 0], [0.56, null, [-0.1, 0.66, 0.56, 0.2], 1], [0.82, null, [-0.1, 0.6, 0.52, 0.2], 1], [1.08, null, [-0.11, 0.78, 0.48, 0.2], 1], [1.32, null, [-0.12, 1.0, 0.44, 0.2], 1], [1.5, null, [-0.14, 1.0, 0.4, 0.2], 0.6], [1.64, null, null, 0]],
    keys: seq([0, STAND], [0.3, P(T(16, 0, 0, 10), B(-0.06, 0, 0, 3, 0, 0), ARM('R', 30, 12, 40), DOWN('L', 30))], [0.56, P(T(40, -10, 0, 12), B(-0.2, 0.02, -0.06, 14, 0, -4), ARM('L', -12, 26, 44))], [0.82, P(T(44, -10, 0, 12), B(-0.23, 0.02, -0.08, 15, 0, -4))],
      [1.08, P(T(22, -4, 0, 2), B(-0.17, 0, -0.11, 3, 0, 0), ARM('L', 10, 34, 50))], [1.32, P(T(5, 0, 0, -4), B(-0.05, 0, -0.04, -2, 0, 0), ARM('L', 30, 30, 60))],
      [1.62, P(T(8, 6, 0, -2, 8), B(-0.02, 0, 0, 0, 0, 0), LH(0.13, 0.21, 0.5, 0.3), DOWN('R', 30))], [1.76, LH(0.13, 0.15, 0.48, 0.3)], [1.9, LH(0.13, 0.21, 0.5, 0.3)], [2.04, P(LH(0.13, 0.15, 0.48, 0.3), T(7, 4, 0, -2, 6))], [2.4, P(END, free)]) },
  // Quem é levantado: do chão apoia no cotovelo, senta, dá a mão, traz os pés para baixo do corpo e sobe no puxão; agradece com um toque no braço.
  'up-helped': { ...K, pt: 'Dá a mão e é levantado do chão', stance: 'down', start: 'SIDE', keep: 1, still: 1, c: 0.62, d: 2.2, in: 0.01, out: 0.3, cams: 'lado,frente,costas', view: [0, 0.75, 33],
    grip: [[0.4, null, null, 0], [0.62, null, [-0.1, 0.7, 0.44, 0.2], 1], [0.95, null, [-0.1, 0.8, 0.46, 0.2], 1], [1.2, null, [-0.11, 0.98, 0.44, 0.2], 1], [1.4, null, [-0.12, 1.0, 0.42, 0.2], 0.6], [1.55, null, null, 0]],
    keys: seq([0, SIDE], [0.34, P(B(0, 0, 0, -6, 40, 0), G, T(30, 0, -10, 0), RL(70, 96, 8, 0, 14), LL(86, 104, 10, 0, 16), AR(50, 30, 40, 70, 20, 20))],
      [0.62, P(B(-0.8, 0, 0, -12, 0, 0), G, T(30, 0, 0, -14), RL(84, 96, 10, 0, 6), LL(78, 80, 10, 0, 4), AR(20, 30, 40, 60, 10, 20))], [0.95, P(B(-0.5, 0, 0.04, 16, 0, 0), G, T(26, 0, 0, -16), RL(100, 110, 8, 0, 0), LL(90, 108, 8, 0, 4), AR(30, 30, 40, 80, 10, 20))],
      [1.2, P(B(-0.2, 0, 0.03, 10, 0, 0), FEET, T(16, 0, 0, -8), AR(10, 24, 40, 80, 10, 30))], [1.45, P(REST, FEET, B(-0.01, 0, 0, 2, 0, 0), T(6, 0, 0, -4))],
      [1.72, P(LH(0.12, 0.12, 0.44, 0.3), T(8, 4, 0, 6, 6))], [1.86, LH(0.12, 0.08, 0.42, 0.3)], [2.0, P(LH(0.12, 0.12, 0.44, 0.3), T(7, 2, 0, -2, 4))], [2.2, P(REST, FEET, free, T(4, 0, 0, -4, 0))]) },

  // ---- Por cima de quem caiu ----
  // Não perde a passada: junta no pé de impulso, o joelho da frente sobe, a perna de trás recolhe aberta como na barreira do atletismo, e ele pousa correndo.
  'leap-over': { ...K, pt: 'Salta por cima de quem caiu sem perder a corrida', run: 5.5, c: 0.46, d: 1.24, in: 0.08, out: 0.3, exit: 0.94, rel: 0.1, exitSpeed: 5.5, jump: [0.24, 0.64, 0.42], cams: 'perfil,frente,costas', view: [0, 1.0, 32], duo: [null, { x: 0.45, z: 2.2, f: 0, stance: 'down' }],
    path: afterRun(5.5, 1.24, LEAP_Z), steps: [['L', 0.01, 0.14, 0.09, 0.3], ['R', 0.3, 0.64, -0.09, 0.34], ['L', 0.66, 0.92, 0.09, 0.3]],
    keys: seq([0, P(RUN, on, arms('R', 0.9))], [0.14, P(T(17, 6, 0, -9), B(-0.11, 0, 0, 6, 0, 4), arms('L', 1.1))],
      [0.26, P(T(8, -8, 0, -10), B(0.02, 0, 0.02, 2, 0, -6), RL(74, 84, 4, 0, 10), AR(98, 30, 40, -40, 40, 50))], [0.36, P(T(14, -10, 0, -8), B(0.02, 0, 0.04, 6, 0, -8), RL(82, 58, 4, 0, 0), LL(-34, 60, 22, 0, 40), AR(112, 40, 30, -30, 60, 40))],
      [0.46, P(T(21, 0, 0, -11), B(0, 0, 0.04, 8, 0, 0), RL(70, 26, 2, 0, -10), LL(-8, 112, 42, 20, 30), AR(80, 52, 40, 22, 70, 40))], [0.56, P(T(14, 8, 0, -8), B(0, 0, 0.02, 6, 0, 6), RL(38, 14, 2, 0, -6), LL(42, 104, 26, 10, 20), AR(20, 50, 50, 62, 40, 60))],
      [0.62, onR], [0.67, P(T(19, 8, 0, -11), B(-0.12, 0, 0, 7, 0, 4))], [0.74, LL(54, 70, 6, 0, 10)], [0.8, onL], [0.92, P(T(15, -6, 0, -8), B(-0.07, 0, 0, 5, 0, -4), arms('L', 0.9))], [1.24, P(RUN, arms('R', 0.5))]) },

  // ---- Levanta e sai mancando ----
  // Do chão: cotovelo, senta segurando a canela, levanta só com a perna boa (a direita mal encosta), testa o peso, sente e volta para a outra. Depois: pose-base 'gait-limp'.
  'up-limp': { ...K, pt: 'Levanta poupando a perna e testa o peso', stance: 'down', start: 'SIDE', keep: 1, still: 1, then: 'gait-limp', c: 2.16, d: 2.8, in: 0.01, out: 0.3, cams: 'lado,frente,costas', view: [0, 0.75, 33], shots: [0.02, 0.4, 0.86, 1.34, 1.66, 1.92, 2.16, 2.7],
    grip: [[0.5, null, null, 0], [0.72, [-0.05, 0.31, 0.45, 0.3], [-0.21, 0.31, 0.45, 0.2], 1], [1.04, [-0.05, 0.33, 0.44, 0.3], [-0.21, 0.33, 0.44, 0.2], 1], [1.2, null, null, 0], [2.02, null, null, 0], [2.16, null, [-0.17, 0.72, 0.08, 0.35], 1], [2.8, null, [-0.17, 0.73, 0.08, 0.35], 1]],
    keys: seq([0, SIDE], [0.36, P(B(0, 0, 0, -10, 44, 0), G, T(34, 0, -8, 4), RL(60, 70, 6, 0, 16), LL(84, 100, 8, 0, 14), AR(60, 20, 30, 74, 16, 20))],
      [0.72, P(B(-0.8, 0, 0, -12, 0, 0), G, T(42, 0, 0, 18), RL(80, 84, 12, 0, 8), LL(76, 98, 12, 0, 4), A2(50, 10, 20))], [1.04, P(B(-0.8, 0, 0, -8, 0, 0), G, T(47, 0, 0, 24), RL(82, 86, 12, 0, 8), LL(76, 98, 12, 0, 4))],
      [1.34, P(B(0, 0, 0.02, 22, -4, 0), G, T(28, 0, 4, -10), LL(104, 96, 6, 0, -8), RL(20, 84, 8, 0, 30), AR(52, 20, 26, 40, 30, 20))], [1.66, P(B(0, 0, 0.02, 16, -5, 0), G, T(22, 0, 5, -8), LL(60, 64, 5, 0, -4), RL(8, 40, 6, 0, 26), AR(20, 30, 34, 16, 30, 36))],
      [1.92, P(FEET, B(-0.05, 0.06, 0, 4, -4, 0), T(12, 0, 5, -4), AR(6, 26, 30, 4, 22, 30))], [2.16, P(B(-0.1, 0.015, 0, 6, 3, 0), T(21, 0, -6, 8), AR(10, 40, 30, 20, 16, 30))], [2.38, P(B(-0.04, 0.065, 0, 4, -4, 0), T(13, 0, 5, 6))], [2.8, P(T(14, 0, 4, 6), B(-0.03, 0.055, 0, 2, -3, 0), AR(4, 18, 30, 0, 20, 30))]) },
};

/** Poses-base de contato. */
export const CONTACT2_STANCES = {
  // Sai mancando da perna direita: o passo dela é curto e rápido, o corpo cai para o lado bom, a mão vai à coxa, a cabeça baixa a cada apoio. Parado, o peso fica na perna boa.
  'gait-limp': { pt: 'Sai mancando da perna direita, mão na coxa', speed: '0,7 a 1,8', limp: 1, stride: 0.72, width: 0.12,
    fn(s, t, a) { const m = a.mv, p = Math.max(0, Math.cos((a.phase - 0.27 + 0.57) * TAU)), w = Math.sin(t * 1.7 + a.ph); s('rr', 6 * p * m - 2.5 * m); s('sr', 8 * p * m); s('px', -0.025 * p * m); s('py', -0.02 - 0.05 * p * m); s('sp', 10 + 8 * p * m + w * (1 - m)); s('hp', 9 * p * m + 5 + 2 * w * (1 - m)); s('Lo', 12 + 14 * p * m); s('Ls', 12 * p * m); s('Le', 30 + 14 * p * m);
      if (m < 0.4) { s('px', 0.055); s('rr', -2.5); } },
    hands() { return [null, [-0.17, 0.73, 0.08, 0.35]]; } },
};
void onR; void onL; void A2; void LH;
