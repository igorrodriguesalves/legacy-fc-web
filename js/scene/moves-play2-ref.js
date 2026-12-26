// Arbitragem vista de dentro do campo: o juiz, os dois assistentes e o quarto árbitro. Formato das fichas: moves-play-kit.js.
// Tudo escrito para o lado DIREITO (apito e cartão na mão direita, bandeira na direita); `foot: -1` espelha o gesto inteiro.
// `who` diz quem faz (a bancada veste o ator e põe o adereço): 'juiz', 'bandeira' (setProp 'linesflag') ou 'quarto' (setProp 'board', { out, in, led }).
// Os gestos de `moves-show-ref.js` (ref-*, as-*) são os da festa e das cenas de corte, parados; estes têm passo, peso e entrada da corrida para a câmera baixa.
import { T, B, RL, LL, onR, onL, on, LH, RH, HH, free, P, REST, C } from './moves-play-kit.js';
import { _, STAND, END, UP, FWD, OUT, DOWN, ARM, blow, unblow, afterRun, brakeZ, walk, gait, seq, A2, AR, cl, lerp } from './moves-play2-kit.js';

const J = { fam: 'juiz', who: 'juiz', noBall: 1 }, C_SP = C.sp, C_HP = C.hp, TW = -90; // giro do braço para o pano da bandeira cair de pé quando ela fica deitada
/** Palma aberta para a frente (punho dobrado para trás). */
const PALM = { Lq: -52 }, PALMS = { Lq: -52, Rq: -52 };

/** Corrida do pênalti: segue na velocidade por meio segundo e freia em 1,25 s. */
const PEN_Z = (t) => (t < 0.5 ? 3.98 * t : 1.99 + brakeZ(4.2, 1.25)(t - 0.5));

/** Apito na boca (mão direita). */
const MOUTH = RH(0.045, 0.285, 0.185, -0.1);
/** Retângulo do vídeo: os indicadores saem juntos do alto, abrem, descem e fecham embaixo. Dura 0,96 s a partir de t0. */
const BOX = (t0) => [[t0 - 0.2, P(HH(0.1, 0.14, 0.34, 0, 0.9), T(4, 0, 0, -2))], [t0, P(HH(0.035, 0.27, 0.5, -0.3), T(-2, 0, 0, -4), B(0.008, 0, 0, -1, 0, 0))], [t0 + 0.24, HH(0.27, 0.27, 0.5, -0.3)], [t0 + 0.31, HH(0.285, 0.245, 0.5, -0.3)],
  [t0 + 0.55, P(HH(0.285, 0.0, 0.5, -0.3), T(3, 0, 0, 2))], [t0 + 0.62, HH(0.27, -0.02, 0.5, -0.3)], [t0 + 0.86, P(HH(0.035, -0.02, 0.5, -0.3), T(5, 0, 0, 4), B(-0.01, 0, 0, 0, 0, 0))], [t0 + 0.96, HH(0.035, -0.02, 0.5, -0.3)]];
/** Caderneta: a esquerda segura, a direita escreve; no meio levanta os olhos para conferir o número. */
const NOTE = (t0, len) => [[t0, P(LH(0.06, 0.03, 0.3, -0.1), RH(0.05, 0.09, 0.31, 0), T(7, 0, 0, 26, 0), B(-0.015, 0, 0, 1, 0, 0))], [t0 + len * 0.5, T(7, 0, 0, 26, 0)], [t0 + len * 0.62, T(5, 4, 0, 2, 14)], [t0 + len * 0.78, T(7, 0, 0, 26, 0)], [t0 + len, P(LH(0.06, 0.03, 0.3, -0.1), RH(0.03, 0.08, 0.31, 0), T(7, 0, 0, 24, 0))]];
/** A mão que escreve: tremidinho da caneta e o avanço da linha, entre t0 e t1. */
const scribble = (t0, t1) => function (set, t) { if (t < t0 || t > t1) return; const k = Math.min(1, (t - t0) / 0.15, (t1 - t) / 0.15), u = (t - t0) * 0.9, f = u - Math.floor(u); set('RX', -(0.05 + (0.012 * Math.sin(t * 19) - 0.03 * f) * k)); set('RY', 0.09 + 0.008 * Math.cos(t * 25) * k - 0.012 * Math.floor(u) * k); };
/** Dois passinhos de pivô para o corpo girar no lugar a partir de t. */
function pivot(t) { return [['L', t, t + 0.24, 0.115, 0.06], ['R', t + 0.26, t + 0.5, -0.115, 0.0]]; }

/** Passos contados de costas e a marcação. Devolve a parte da ficha que depende da distância. */
function pace(o = {}, a = {}) {
  const sc = a.scale || 1.055, dist = Math.max(1.4, (o.dist ?? 9.65) / sc), n = o.steps || cl(Math.round(dist / 0.78), 2, 16), L = dist / n, Ts = 0.46, t0 = 0.5, te = t0 + n * Ts, tm = te + 0.3, tw = tm + 0.6;
  const path = [[0, 0, 0], [t0 - 0.14, 0, 0]], steps = [], keys = [[0, STAND], [0.3, P(T(9, 0, 0, 24), B(-0.03, 0, 0, 1, 0, 0), AR(-6, 20, 30, -6, 20, 30))]];
  for (let k = 0; k < n; k++) {
    const tl = t0 + (k + 0.6) * Ts, f = k % 2 ? 'L' : 'R', sg = f === 'L' ? 1 : -1; path.push([t0 + (k + 1) * Ts, 0, -L * (k + 1)]); steps.push([f, Math.max(0.06, tl - 0.4), tl, sg * 0.105, -0.44 * L, undefined, 0.08]);
    keys.push([tl, P(B(-0.075, sg * 0.024, _, 3, -sg * 1.6, sg * 5), T(10, -sg * 5, _, k < 3 ? 24 : 12 + (k % 2) * 6), AR(sg * 12 - 4, 20, 30, -sg * 12 - 4, 20, 30))], [tl + Ts * 0.5, B(-0.035, _, _, 2)]);
  }
  const last = n % 2 ? 'L' : 'R'; steps.push([last, te + 0.02, te + 0.28, (last === 'L' ? 1 : -1) * 0.11, -0.04]); path.push([tm, 0, -dist], [tw + 2.2, 0, -dist]);
  steps.push(['L', tm + 0.02, tm + 0.28, 0.12, 0.04, 20], ['R', tm + 0.3, tm + 0.58, -0.12, 0.0]);
  keys.push([tm, P(T(5, 0, 0, 4, 0), B(-0.02, 0, 0, 0, 0, 0), A2(0, 14, 30))], [tw, P(T(8, 10, 0, 6, 10), B(-0.03, 0, 0, 1, 0, 0), ARM('R', 20, 12, 50), ARM('L', -6, 16, 30))],
    [tw + 0.3, P(T(40, 20, 0, 18, 6), B(-0.16, 0.02, -0.03, 12, 0, 6), ARM('R', 74, -4, 6), ARM('L', -24, 26, 30))], [tw + 0.6, P(T(42, 0, 0, 20, 0), B(-0.17, 0, -0.03, 12, 0, 0), ARM('R', 70, 10, 4))], [tw + 0.9, P(T(40, -20, 0, 18, -6), B(-0.16, -0.02, -0.03, 12, 0, -6), ARM('R', 70, 30, 6), ARM('L', -20, 24, 34))],
    [tw + 1.25, P(T(10, 0, 0, -6, 0), B(-0.04, 0, 0, 2, 0, 0), HH(0.22, 0.1, 0.3, -0.1), PALMS)], [tw + 1.5, P(T(12, 0, 0, -8), B(-0.05, 0, 0.02, 3, 0, 0), HH(0.25, 0.12, 0.52, 0))], [tw + 1.8, P(T(8, 0, 0, -4), HH(0.25, 0.1, 0.46, 0))], [tw + 2.2, P(END, free, { Lq: 10, Rq: 10 })]);
  return { c: +tm.toFixed(2), d: +(tw + 2.2).toFixed(2), path, steps, turn: [[0, 0], [tm, 0], [tm + 0.6, 180], [tw + 2.2, 180]], keys: seq(keys), shots: [0.02, t0 + Ts * 0.6, t0 + Ts * 1.6, te - 0.2, tm + 0.3, tw + 0.3, tw + 0.9, tw + 1.5] };
}

/** Cartão: bolso, braço no alto, (vermelho: mostra o vestiário), anotação. `note: 0` encurta. */
function card(color) {
  const red = color === 'red', c = red ? 1.15 : 1.0;
  const lift = red
    ? [[0, STAND], [0.3, P(T(8, -4, 0, -2), B(-0.03, 0, 0.02, 2, 0, 0), FWD('L', -30, 8), PALM, ARM('R', -20, 14, 40))], [0.52, P(RH(0.17, -0.27, -0.14, 0.5), T(4, -12, 0, 0))], [0.7, RH(0.17, -0.25, -0.15, 0.5)], [0.92, P(RH(0.27, 0.08, 0.2, 0.2), T(2, -6, 0, -2))],
      [1.15, P({ RI: 0, Lq: 10 }, UP('R'), T(-8, 4, -2, -8), B(0.016, 0.02, 0.01, -2, 1, 0), DOWN('L', 10))], [1.27, ARM('R', 167, 8, 8)], [1.4, UP('R')], [2.5, P(UP('R'), T(-6, 3, -2, -5, 0))], [2.85, P(ARM('R', 90, 14, 80), T(2, 0, 0, 0, 0), DOWN('L', 10))],
      [3.15, P(OUT('L', 4), T(4, 6, -4, -2, 32), B(-0.01, 0.02, 0.01, 0, 1, 0), ARM('R', 20, 14, 50))], [3.29, ARM('L', 8, 87, 10)], [3.43, OUT('L', 3)], [3.9, P(OUT('L', 2), T(4, 5, -3, 0, 28))]]
    : [[0, STAND], [0.14, P(T(6, _, _, 8), B(-0.02, 0.012, 0, 0, 0, 0))], [0.34, P(RH(-0.05, 0.13, 0.2, 0.6), T(5, 6, 0, 20), FWD('L', -34, 10), PALM)], [0.54, P(RH(-0.04, 0.14, 0.19, 0.6), T(5, 6, 0, 22))], [0.74, P(RH(0.1, 0.25, 0.34, 0.2), T(2, -2, 0, 2))],
      [1.0, P({ RI: 0, Lq: 10 }, UP('R'), T(-5, -3, -2, -6), B(0.013, 0.015, 0, -1, 1, 0), DOWN('L', 12))], [1.13, ARM('R', 165, 9, 10)], [1.27, UP('R')], [1.9, P(UP('R', 1), T(-3, -2, -2, 4, 0))], [2.2, P(ARM('R', 100, 14, 70), T(3, 0, 0, 8))]];
  const t1 = red ? 3.95 : 2.25, tn = t1 + 0.22, len = 1.25, d = tn + len + 0.6, short = t1 + (red ? 0.5 : 0.65);
  const full = seq(lift, NOTE(tn, len), [tn + len + 0.25, P(HH(0.2, -0.12, 0.24, 0.2, 0.5), T(5, 0, 0, 4))], [d, P(END, free)]), quick = seq(lift, [short, P(END, { RI: 0 })]);
  const base = { ...J, c, in: 0.14, out: 0.4, cams: 'lado,frente,costas', ...(red ? { path: [[0, 0, 0], [0.1, 0, 0.02], [0.34, 0, 0.24], [3.0, 0, 0.24], [3.2, 0, 0.3], [9, 0, 0.3]], steps: walk([['L', 0.32, 0.2], ['R', 3.2, 0.03]]) } : { still: 1 }) };
  return { ...base, pt: red ? 'Cartão vermelho: bolso de trás, braço seco no alto, mostra o vestiário e anota' : 'Cartão amarelo: bolso do peito, braço no alto e anota', d: +d.toFixed(2), prop: ['card', { color }, red ? 0.72 : 0.6, red ? 2.95 : 2.4], proc: scribble(tn + 0.05, tn + len - 0.05), keys: full,
    dyn: (o) => (o.note === 0 ? { d: +short.toFixed(2), keys: quick, proc: undefined } : {}) };
}
/** Impedimento: no alto e depois na faixa (far 1 = lado de lá: 38° acima; 0 = meio: horizontal; -1 = lado de cá: 36° abaixo). */
function offside(far) { const deg = [-36, 0, 38][cl(Math.round(far), -1, 1) + 1], F = ARM('R', 88 + deg, 5, 3, TW, 0); return seq([0, STAND], flagUp(0.34), [1.55, P(UP('R'), T(-4, 0, -2, -3, 14))], [1.85, P(F, T(2, -3, 0, 0, 0), B(0, 0, 0, 0, 0, 0))], [1.98, ARM('R', 82 + deg, 5, 9, TW)], [2.12, F], [2.9, P(F, T(2, -3, 0, 0, -6))], [3.4, P(END, { Rw: 0 })]); }

export const REF = {
  // ---- Falta ----
  // Um passo para dentro do lance, apito e o braço esquerdo sobe reto; depois o braço desce e mostra o lado da cobrança, com a cabeça acompanhando.
  'rf-foul-arm': { ...J, pt: 'Apita a falta com o braço erguido e mostra o lado', c: 0.32, d: 2.4, in: 0.1, out: 0.36,
    path: [[0, 0, 0], [0.1, 0, 0.02], [0.32, 0, 0.22], [1.55, 0, 0.22], [1.82, 0, 0.3], [2.4, 0, 0.3]], steps: walk([['L', 0.3, 0.2], ['R', 1.8, 0.03]]),
    keys: seq([0, STAND], [0.13, P(T(10, 0, 0, 3), B(-0.04, 0, 0.01, 3, 0, 0), ARM('L', -18, 16, 44))], blow(0.32, 0.5, 1.1),
      [0.32, P(UP('L'), T(-7, -4, 3), B(0.012, 0.02, 0.02, -2, -2, 0))], [0.45, ARM('L', 165, 9, 10)], [0.6, UP('L')], [0.86, P(UP('L', 2), T(6, -3, 2, 3, 0), B(-0.01, 0.02, 0.02, 1, -1, 0))], unblow(0.88),
      [1.14, P(OUT('L', 2), T(4, 5, -4, -1, 30, 0), B(-0.015, 0.025, 0.02, 0, 2, 0))], [1.28, ARM('L', 8, 85, 10)], [1.42, OUT('L', 0)], [1.85, P(OUT('L', -2), T(3, 4, -3, 0, 24, 0), B(-0.01, 0.01, 0.02, 0, 1, 0))], [2.4, END]) },

  // ---- Pênalti ----
  // Vem correndo: apita ainda na corrida, o braço esquerdo crava na marca e fica cravado enquanto ele freia em quatro passos; parado, confirma com uma segunda estocada.
  'rf-penalty-run': { ...J, pt: 'Apita e aponta a marca do pênalti correndo', run: 4.2, halt: 1, c: 0.44, d: 2.9, in: 0.12, out: 0.4, cams: 'lado,frente,costas', view: [0, 0.92, 28],
    path: afterRun(4.2, 2.9, PEN_Z), steps: gait(PEN_Z, [['L', 0.15, 0.3, 0.08], ['R', 0.5, 0.3, 0.08], ['L', 0.86, 0.27, 0.09], ['R', 1.22, 0.22, 0.1], ['L', 1.56, 0.16, 0.11], ['R', 1.9, -0.1, 0.11]]),
    keys: seq([0, P(T(12, 0, 0, -4), B(-0.03, 0, 0, 4, 0, 0), on, AR(-10, 14, 70, 10, 14, 70))], blow(0.4, 0.5, 1.2),
      [0.24, P(ARM('L', 20, 18, 80), T(10, 8, 0, -6))], [0.44, P(FWD('L', -30, 4), T(16, -12, 0, -8, 6), B(-0.05, 0, 0.02, 6, 0, -6))], [0.56, ARM('L', 62, 5, 12)], [0.7, FWD('L', -29, 4)], unblow(0.92, 0.3),
      [0.9, P(T(15, -10, 0, -7, 4), B(-0.06, 0, 0.02, 5, 0, -5))], [1.25, P(T(7, -8, 0, -4, 3), B(-0.1, 0, -0.01, -1, 0, -4), ARM('R', -14, 22, 50))], [1.58, P(T(2, -6, 0, 0, 2), B(-0.12, 0, -0.03, -4, 0, -2), FWD('L', -30, 4), ARM('R', -16, 20, 46))],
      [1.82, P(T(8, -6, 0, -2), B(-0.08, 0, 0, 1, 0, -2), ARM('L', 66, 6, 34))], [1.98, P(T(18, -14, 0, 2, 6), B(-0.09, 0, 0.04, 5, 0, -6), FWD('L', -24, 3), ARM('R', -10, 16, 52))], [2.1, ARM('L', 68, 4, 9)], [2.24, FWD('L', -23, 3)], [2.5, P(T(16, -12, 0, 0, 5), B(-0.08, 0, 0.04, 4, 0, -5), FWD('L', -23, 3), ARM('R', -8, 16, 50))], [2.9, END]) },

  // ---- Barreira ----
  // De frente para a barreira: dois passos para cima dela, três empurrões de palma aberta, e termina com uma palma segurando e o dedo mostrando a linha no chão.
  'rf-wall-back': { ...J, pt: 'Manda a barreira recuar com as duas mãos', c: 0.52, d: 3.1, in: 0.14, out: 0.4, cams: 'lado,frente,costas',
    path: [[0, 0, 0], [0.2, 0, 0.02], [0.5, 0, 0.26], [0.85, 0, 0.3], [1.1, 0, 0.52], [3.1, 0, 0.54]], steps: walk([['L', 0.48, 0.2], ['R', 1.08, 0.18], ['L', 2.5, 0.07]]),
    keys: seq([0, STAND], [0.3, P(HH(0.22, 0.1, 0.22, -0.1), PALMS, T(4, 0, 0, 0), B(-0.03, 0, 0, 0, 0, 0))], [0.52, P(HH(0.25, 0.14, 0.56, 0), T(17, 0, 0, -11), B(-0.06, 0, 0.04, 4, 0, 0))],
      [0.84, P(HH(0.22, 0.1, 0.24, -0.1), T(5, 4, 0, -2, 14), B(-0.03, 0.01, 0, 0, 0, 0))], [1.08, P(HH(0.26, 0.14, 0.56, 0), T(17, 5, 0, -11, 14), B(-0.06, 0.01, 0.04, 4, 0, 0))],
      [1.4, P(HH(0.22, 0.1, 0.24, -0.1), T(5, -4, 0, -2, -14), B(-0.03, -0.01, 0, 0, 0, 0))], [1.62, P(HH(0.26, 0.14, 0.56, 0), T(18, -5, 0, -11, -14), B(-0.06, -0.01, 0.04, 4, 0, 0))],
      [1.96, P(LH(0.2, 0.14, 0.5, 0), PALM, { RI: 0, Rq: 0 }, ARM('R', 48, 8, 6), T(16, -8, 0, 4, 0), B(-0.06, 0, 0.02, 3, 0, 0))], [2.12, ARM('R', 56, 8, 16)], [2.28, ARM('R', 46, 8, 5)], [2.6, P(LH(0.2, 0.13, 0.48, 0), ARM('R', 47, 8, 6), T(14, -6, 0, -4, 0))],
      [3.1, P(END, free, { Lq: 10, Rq: 10 })]) },

  // ---- Autoriza a cobrança ----
  // Braço reto no alto, confere o goleiro e o batedor com a cabeça, apita e o braço cai mostrando o gol; sai de lado em dois passos para não atrapalhar.
  'rf-whistle-go': { ...J, pt: 'Apita autorizando a cobrança', c: 1.08, d: 2.4, in: 0.14, out: 0.36,
    path: [[0, 0, 0], [1.2, 0, 0], [1.5, -0.1, -0.2], [1.85, -0.2, -0.42], [2.4, -0.22, -0.44]], steps: walk([['R', 1.5, -0.14, 0.14], ['L', 1.84, -0.04, 0.1]]),
    keys: seq([0, STAND], [0.3, P(UP('L'), T(-3, 0, 2, -4, 0), B(0.005, 0.01, 0, -1, 0, 0))], [0.42, ARM('L', 166, 9, 9)], [0.55, P(UP('L'), T(-3, -6, 2, -2, -42))], [0.82, P(UP('L'), T(-2, 5, 2, 2, 34), DOWN('R', 30))], blow(1.08, 0.4, 1.2),
      [1.06, P(UP('L'), T(-6, 0, 2, -8, 4))], [1.3, P(FWD('L', -8, 5), T(8, -8, 0, 0, 0), B(-0.03, 0, 0.01, 2, 0, -4))], [1.42, ARM('L', 84, 6, 12)], unblow(1.5, 0.3), [1.56, FWD('L', -8, 5)], [1.9, P(ARM('L', 40, 12, 20), T(5, -3, 0, -2, 0), B(-0.02, 0, 0, 0, 0, -2))], [2.4, END]) },

  // ---- Vantagem ----
  // Sem parar de correr: os dois braços vão à frente, palmas para cima, e empurram o jogo duas vezes.
  'rf-play-on': { ...J, pt: 'Vantagem: os dois braços à frente, correndo', run: 4, carry: 1, c: 0.42, d: 1.8, in: 0.12, out: 0.4,
    keys: seq([0, P(T(10, 0, 0, -4), AR(-10, 14, 60, 10, 14, 60))], [0.18, P(A2(-22, 20, 50), T(13, _, _, -8))], [0.42, P(AR(96, 10, 8, 100, 12, 8, 0, 0), T(8, _, _, -10), { Lq: -20, Rq: -20 })],
      [0.66, P(AR(78, 12, 40, 82, 14, 40, 0, 0), T(11, 4, _, -8))], [0.9, P(AR(102, 11, 6, 106, 13, 6, 0, 0), T(7, -3, _, -11))], [1.25, P(AR(96, 11, 10, 98, 13, 10, 0, 0), T(8, _, _, -9))], [1.8, P(T(10, 0, 0, -4), AR(-6, 14, 60, 6, 14, 60, 0, 0), { Lq: 10, Rq: 10 })]) },

  // ---- Distância da barreira ----
  // Sai da bola andando de costas em passos largos e contados (a cabeça marca cada um), vira para a barreira, abaixa e risca a linha no gramado com a mão; termina com as palmas: "aqui".
  // opts.dist: distância em unidades de cena (padrão 9,65 = 9,15 m); opts.steps força o número de passos. A duração acompanha (0,46 s por passo).
  'rf-wall-pace': { ...J, pt: 'Conta os passos da barreira de costas e marca a distância', ...pace(), dyn: (o, a) => pace(o, a), in: 0.14, out: 0.4, cams: 'lado,frente,costas' },

  // ---- Cartões ----
  // Amarelo: a palma esquerda segura o jogador, a direita vai ao bolso do peito, o cartão sobe reto com o corpo crescendo; depois anota (opts.note: 0 pula a anotação).
  'rf-card-yellow': card('yellow'),
  // Vermelho: um passo para cima do jogador, bolso de trás, o braço sobe seco e fica; depois o esquerdo mostra o vestiário e ele anota.
  'rf-card-red': card('red'),
  // Só a anotação, para colar depois de qualquer um dos dois.
  'rf-book': { ...J, pt: 'Anota o cartão na caderneta', c: 0.5, d: 2.3, in: 0.2, out: 0.4, still: 1, proc: scribble(0.45, 1.75), keys: seq([0, STAND], NOTE(0.42, 1.4), [2.3, P(END, free)]) },

  // ---- Conversa dura ----
  // Um passo para dentro, o dedo em riste bate três vezes na altura do rosto, a outra mão pede calma, e fecha com "estou de olho": dois dedos nos olhos e no jogador.
  'rf-finger': { ...J, pt: 'Conversa dura com o dedo em riste', c: 0.5, d: 3.3, in: 0.14, out: 0.4, cams: 'lado,frente,costas',
    path: [[0, 0, 0], [0.12, 0, 0.02], [0.4, 0, 0.22], [3.3, 0, 0.24]], steps: walk([['L', 0.38, 0.2], ['R', 2.8, 0.02]]),
    keys: seq([0, STAND], [0.3, P(RH(0.12, 0.24, 0.3, -0.4), T(8, -4, 0, 0), B(-0.03, 0, 0.02, 2, 0, 0), DOWN('L', 20))],
      [0.5, P(RH(0.12, 0.42, 0.36, -0.6), T(18, -8, 0, -2), B(-0.06, 0.02, 0.05, 5, 0, -4), { Rq: -30 })], [0.66, P(RH(0.12, 0.27, 0.5, -0.5), T(22, -8, 0, 6))], [0.82, P(RH(0.12, 0.42, 0.36, -0.6), T(17, -8, 0, -2))], [0.98, P(RH(0.12, 0.27, 0.5, -0.5), T(22, -8, 0, 6))], [1.14, P(RH(0.12, 0.42, 0.36, -0.6), T(17, -6, 0, -2))], [1.3, P(RH(0.12, 0.28, 0.5, -0.5), T(21, -6, 0, 5))],
      [1.6, P(RH(0.14, 0.3, 0.36, -0.4), LH(0.22, 0.08, 0.4, 0.1), T(12, 4, 0, 2), B(-0.04, 0.01, 0.03, 3, 0, 0), { Lq: -30 })], [1.8, P(LH(0.22, -0.06, 0.42, 0.1), T(14, 4, 0, 6))], [2.0, P(LH(0.22, 0.07, 0.4, 0.1), T(12, 4, 0, 2))], [2.2, P(LH(0.22, -0.06, 0.42, 0.1), T(14, 4, 0, 6))],
      [2.44, P(RH(0.05, 0.37, 0.17, -0.2), { LI: 0, Lq: 10 }, DOWN('L', 24), T(5, 0, 0, -3), B(-0.02, 0, 0.02, 1, 0, 0))], [2.68, P(RH(0.12, 0.3, 0.5, -0.4), T(14, -6, 0, 4), B(-0.05, 0.01, 0.04, 4, 0, -3))], [2.9, P(RH(0.12, 0.3, 0.5, -0.4), T(13, -6, 0, 3))], [3.3, P(END, free, { Rq: 10 })]) },

  // ---- Separa a briga ----
  // Entra de ombro entre os dois num passo largo, os braços abrem na altura do peito, empurra um, depois o outro, e baixa as palmas: "chega".
  'rf-split': { ...J, pt: 'Entra no meio e separa os jogadores', c: 0.34, d: 2.9, in: 0.1, out: 0.4, cams: 'lado,frente,costas',
    path: [[0, 0, 0], [0.1, 0, 0.03], [0.34, 0, 0.5], [0.62, 0, 0.56], [1.95, 0, 0.56], [2.35, 0, 0.4], [2.9, 0, 0.38]], steps: walk([['R', 0.32, 0.3, 0.17], ['L', 0.62, 0.0, 0.2], ['R', 2.3, -0.04, 0.12], ['L', 2.56, 0.06, 0.11]]),
    keys: seq([0, STAND], [0.14, P(T(15, 0, 0, -6), B(-0.07, 0, 0.02, 5, 0, 0), A2(-12, 20, 64))],
      [0.34, P(AR(30, 78, 10, 30, 78, 10), PALMS, T(10, 0, 0, -8), B(-0.12, 0, 0.04, 4, 0, 0))], [0.5, AR(26, 84, 18, 26, 84, 18)],
      [0.78, P(AR(66, 58, 8, 14, 84, 26), T(11, 22, 3, -6, 36), B(-0.11, 0.03, 0.03, 3, -2, 8))], [1.06, P(AR(56, 64, 18, 16, 82, 22), T(9, 20, 3, -4, 30))],
      [1.32, P(AR(14, 84, 26, 66, 58, 8), T(11, -22, -3, -6, -36), B(-0.11, -0.03, 0.03, 3, 2, -8))], [1.6, P(AR(16, 82, 22, 56, 64, 18), T(9, -20, -3, -4, -30))],
      [1.95, P(AR(22, 66, 30, 22, 66, 30), T(6, 0, 0, -2, 0), B(-0.06, 0, 0.01, 1, 0, 0))], [2.35, P(AR(30, 38, 54, 30, 38, 54), T(4, 0, 0, 0, 0), B(-0.03, 0, 0, 0, 0, 0))], [2.9, P(END, { Lq: 10, Rq: 10 })]) },

  // ---- Vídeo ----
  // Escuta a cabine: dedo no ouvido, cabeça inclinada, a outra palma parando o jogo.
  'rf-var-check': { ...J, pt: 'Dedo no ouvido: escuta a cabine do vídeo', c: 0.5, d: 2.9, in: 0.16, out: 0.4, still: 1,
    keys: seq([0, STAND], [0.3, P(RH(0.14, 0.2, 0.2, 0.5), FWD('L', -30, 12), PALM, T(4, 0, 0, 4))],
      [0.5, P(RH(0.105, 0.365, 0.035, 0.55), T(2, -4, 3, 6, -10, 8), B(-0.012, -0.015, 0, 0, 1, 0), FWD('L', -4, 14))], [1.2, P(RH(0.105, 0.36, 0.035, 0.7), T(3, -5, 3, 12, -14, 9), FWD('L', -6, 14))], [1.7, T(2, -3, 3, 2, -6, 7)], [1.95, P(T(3, -3, 3, 10, -8, 8), FWD('L', -6, 14), RH(0.105, 0.36, 0.035, 0.7))],
      [2.36, P(RH(0.14, 0.2, 0.22, 0.5), ARM('L', 50, 14, 30), T(4, 0, 0, 2, 0, 0), B(-0.005, 0, 0, 0, 0, 0))], [2.9, P(END, free, { Lq: 10 })]) },
  // O retângulo no ar: os dois indicadores saem juntos do alto, abrem, descem e fecham embaixo, com cantos marcados.
  'rf-var-box': { ...J, pt: 'Sinal de revisão: o retângulo no ar', c: 0.34, d: 2.0, in: 0.14, out: 0.4, still: 1, keys: seq([0, STAND], BOX(0.34), [1.5, P(HH(0.2, -0.02, 0.3, 0.2, 0.6), T(4, 0, 0, 0))], [2.0, P(END, free)]) },
  // Decisão: pênalti. Refaz o retângulo, apita e crava o braço na marca com um passo.
  'rf-var-penalty': { ...J, pt: 'Decisão do vídeo: pênalti', c: 1.56, d: 3.2, in: 0.14, out: 0.4, cams: 'lado,frente,costas',
    path: [[0, 0, 0], [1.3, 0, 0], [1.56, 0, 0.24], [3.2, 0, 0.26]], steps: walk([['L', 1.54, 0.2], ['R', 2.7, 0.02]]),
    keys: seq([0, STAND], BOX(0.3), [1.26, ARM('L', 60, 10, 70)], [1.42, P({ LI: 0 }, ARM('L', 30, 16, 80), T(6, 6, 0, -4))], blow(1.5, 0.45, 1.2),
      [1.56, P(FWD('L', -24, 4), T(16, -12, 0, 0, 5), B(-0.06, 0, 0.04, 5, 0, -5))], [1.68, ARM('L', 68, 5, 10)], [1.82, FWD('L', -23, 4)], unblow(2.0, 0.3), [2.5, P(FWD('L', -23, 4), T(14, -10, 0, 0, 4), B(-0.05, 0, 0.03, 4, 0, -4))], [3.2, END]) },
  // Decisão: gol confirmado. Retângulo e o braço aponta o centro do campo (use `toward` para virar o corpo para lá).
  'rf-var-goal': { ...J, pt: 'Decisão do vídeo: gol, aponta o centro', c: 1.5, d: 3.0, in: 0.14, out: 0.4, maxv: 1.2,
    keys: seq([0, STAND], BOX(0.3), [1.26, ARM('L', 60, 10, 70)], [1.4, P({ LI: 0 }, ARM('L', 44, 14, 80), T(4, 4, 0, -4))], blow(1.46, 0.4, 1),
      [1.5, P(FWD('L', 4, 5), T(6, -8, 0, -4, 0), B(-0.02, 0, 0.02, 2, 0, -3))], [1.62, ARM('L', 90, 6, 11)], [1.76, FWD('L', 4, 5)], unblow(1.9, 0.3), [2.4, P(FWD('L', 3, 5), T(5, -6, 0, -3))], [3.0, END]) },
  // Decisão: nada. Retângulo e os braços cortam o ar duas vezes na altura da cintura.
  'rf-var-off': { ...J, pt: 'Decisão do vídeo: nada, os braços cortam o ar', c: 1.5, d: 3.0, in: 0.14, out: 0.4, still: 1,
    keys: seq([0, STAND], BOX(0.3), [1.28, P(HH(-0.07, -0.06, 0.36, 0.3), T(9, 0, 0, 2), B(-0.03, 0, 0, 1, 0, 0))], [1.5, P(HH(0.46, -0.02, 0.24, 0.2), T(2, 0, 0, -8), B(0, 0, 0, -1, 0, 0))],
      [1.74, P(HH(-0.07, -0.06, 0.36, 0.3), T(9, 0, 0, 0, 12), B(-0.03, 0, 0, 1, 0, 0))], [1.96, P(HH(0.47, 0.0, 0.22, 0.2), T(2, 0, 0, -6, -8))], [2.4, P(HH(0.42, -0.06, 0.22, 0.2), T(3, 0, 0, -2, 0))], [3.0, P(END, free)]) },

  // ---- Fim de jogo ----
  // Dois apitos curtos e um longo, com o braço esquerdo no alto e o tronco esvaziando; depois os dois braços apontam o centro e descem.
  'rf-full-time': { ...J, pt: 'Fim de jogo: apito longo e os braços', c: 1.25, d: 4.0, in: 0.14, out: 0.45, still: 1,
    keys: seq([0, STAND], [0.12, RH(0.13, 0.08, 0.27, 0.1, 0.9)], [0.3, P(MOUTH, T(-6, _, _, -8))], [0.5, P(MOUTH, T(5, _, _, 2))], [0.72, P(MOUTH, T(-6, _, _, -8), DOWN('L', 30))], [0.92, P(MOUTH, T(5, _, _, 2), ARM('L', 40, 20, 60))],
      [1.25, P(MOUTH, UP('L'), T(-10, 0, 2, -12), B(0.016, 0.01, 0, -2, 0, 0))], [1.38, ARM('L', 166, 9, 9)], [1.52, UP('L')], [2.2, P(MOUTH, UP('L', 3), T(15, 0, 2, 6), B(-0.045, 0.01, 0.01, 3, 0, 0))], unblow(2.22, 0.3),
      [2.62, P(A2(126, 14, 12), T(-2, 0, 0, -8), B(0, 0, 0, -1, 0, 0))], [2.96, P(A2(86, 12, 5), T(7, 0, 0, -2), B(-0.02, 0, 0.01, 1, 0, 0))], [3.08, A2(92, 12, 12)], [3.45, P(A2(86, 12, 6), T(6, 0, 0, -2))], [4.0, END]) },

  // ---- Atendimento ----
  // Inclina sobre quem caiu com a palma pedindo que fique, levanta, vira para o banco e chama com o braço alto duas vezes, o outro apontando o jogador.
  'rf-call-medic': { ...J, pt: 'Chama o médico para o campo', c: 1.25, d: 3.2, in: 0.16, out: 0.4, cams: 'lado,frente,costas',
    turn: [[0, 0], [0.72, 0], [1.16, 64], [3.2, 64]], steps: [['L', 0.74, 0.96, 0.13, 0.03, 14], ['R', 0.96, 1.2, -0.12, 0.0]],
    keys: seq([0, STAND], [0.3, P(T(26, 0, 0, 16), B(-0.1, 0, -0.03, 6, 0, 0), ARM('R', 42, 10, 14), { Rq: -30 }, ARM('L', 20, 14, 50))], [0.6, P(T(30, 0, 0, 18, 0), B(-0.12, 0, -0.03, 7, 0, 0), ARM('R', 46, 10, 8))],
      [0.88, P(T(10, 14, 0, -4, 30), B(-0.04, 0, 0, 2, 0, 0), ARM('R', 34, 22, 20), ARM('L', 60, 30, 60))], [1.25, P(T(-2, 6, -3, -8, 10), B(0.012, 0, 0, -1, 0, 0), ARM('L', 150, 26, 12), ARM('R', 40, 36, 8), { Rq: 0 })],
      [1.5, P(ARM('L', 124, 20, 104), T(4, 4, -2, -2, 8))], [1.75, P(ARM('L', 150, 26, 14), T(-2, 6, -3, -8, 10))], [2.0, P(ARM('L', 124, 20, 104), T(4, 4, -2, -2, 8))], [2.25, P(ARM('L', 150, 26, 14), T(-2, 6, -3, -8, 10), ARM('R', 40, 36, 8))], [2.55, P(ARM('L', 110, 20, 90), T(3, 2, -1, 0, 4), ARM('R', 30, 24, 20))], [3.2, END]) },

  // ---- Bola ao chão ----
  // Começa com a bola nas mãos: olha um jogador, olha o outro, dobra os joelhos, estende os braços, abre as mãos e sai de costas em dois passos.
  'rf-drop-ball': { ...J, noBall: 0, pt: 'Bola ao chão: solta a bola e sai de costas', c: 0.85, d: 2.1, in: 0.14, out: 0.4, wide: 0.16, under: 0, go: [0, 0, 0],
    ball: [[0, 0, 1.06, 0.3, 1], [0.5, 0, 0.97, 0.5, 1], [0.85, 0, 0.95, 0.54]], grip: [[0, 'ball', 'ball', 1], [0.85, 'ball', 'ball', 1], [0.98, [0.27, 0.99, 0.5, 0.2], [-0.27, 0.99, 0.5, 0.2], 1], [1.3, [0.3, 0.9, 0.3, 0.2], [-0.3, 0.9, 0.3, 0.2], 0.6], [1.6, null, null, 0]],
    path: [[0, 0, 0], [1.0, 0, 0], [1.4, 0, -0.24], [1.8, 0, -0.46], [2.1, 0, -0.48]], steps: walk([['R', 1.38, -0.16], ['L', 1.76, -0.02]]),
    keys: seq([0, P(STAND, T(6, 0, 0, 10))], [0.3, P(T(8, 0, 0, 4, 28), B(-0.03, 0, 0, 1, 0, 0))], [0.56, P(T(12, 0, 0, 6, -28), B(-0.08, 0, 0.02, 4, 0, 0))], [0.8, P(T(15, 0, 0, 16, 0), B(-0.1, 0, 0.03, 5, 0, 0))], [1.05, P(T(8, 0, 0, 14), B(-0.05, 0, 0, 2, 0, 0))], [1.5, P(T(5, 0, 0, 10), B(-0.03, 0, 0, 0, 0, 0))], [2.1, END]) },
};

// ---- Assistentes: a bandeira vai na mão direita e continua a linha do braço ----
const A = { fam: 'juiz', who: 'bandeira', noBall: 1, stance: 'ar-line', view: [0, 1.2, 34] }, TALL = P(T(-5, 0, -2, -4), B(0.014, 0, 0, -1, 0, 0), ARM('L', 0, 7, 6));
/** Sobe a bandeira reta, com a esticada e o assentar; t é o instante em que ela chega ao alto. */
const flagUp = (t) => [[t - 0.22, P(T(6, _, _, 2), B(-0.03, _, _, 1), ARM('R', -10, 12, 30))], [t, P(UP('R'), TALL)], [t + 0.12, ARM('R', 166, 8, 9)], [t + 0.26, UP('R')]];
Object.assign(REF, {
  // Impedimento: para, pés juntos, bandeira reta no alto olhando o juiz; quando ele apita, baixa para mostrar onde foi: opts.far 1 lado de lá, 0 meio, -1 lado de cá.
  'ar-flag-offside': { ...A, pt: 'Impedimento: bandeira no alto e depois na faixa do campo', c: 0.34, d: 3.4, in: 0.1, out: 0.36, still: 1, keys: offside(0), dyn: (o) => ({ keys: offside(o.far ?? 0) }) },
  // Escanteio: dois passos de lado para a quina e a bandeira aponta para baixo, na direção dela.
  'ar-flag-corner': { ...A, pt: 'Escanteio: aponta a quina com a bandeira baixa', c: 0.36, d: 2.5, in: 0.1, out: 0.36,
    path: [[0, 0, 0], [0.1, -0.01, 0], [0.36, -0.17, 0], [0.7, -0.32, 0], [2.5, -0.32, 0]], steps: [['R', 0.1, 0.34, -0.2, 0.02], ['L', 0.42, 0.68, 0.07, 0.05]],
    keys: seq([0, STAND], [0.14, P(T(7, _, _, 2), B(-0.03, 0, 0, 1, 0, 0), ARM('R', 20, 30, 50))], [0.36, P(ARM('R', 36, 40, 3, TW), T(9, -14, 3, 8, -26), B(-0.03, -0.02, 0, 1, 2, 0), ARM('L', -6, 10, 14))], [0.48, ARM('R', 42, 40, 10, TW)], [0.62, ARM('R', 36, 40, 3, TW)], [1.9, P(ARM('R', 36, 40, 3, TW), T(8, -12, 3, 6, -22), B(-0.02, -0.02, 0, 1, 2, 0))], [2.5, P(END, { Rw: 0 })]) },
  // Tiro de meta: bandeira na horizontal, apontando a pequena área.
  'ar-flag-goal-kick': { ...A, pt: 'Tiro de meta: bandeira na horizontal', c: 0.34, d: 2.4, in: 0.1, out: 0.36, still: 1,
    keys: seq([0, STAND], [0.14, P(T(6, _, _, 2), B(-0.025, 0, 0, 1, 0, 0), ARM('R', 10, 12, 50))], [0.34, P(ARM('R', 86, 3, 3, TW), T(2, -4, 0, -2), B(0.005, 0, 0, 0, 0, 0), ARM('L', -4, 8, 10))], [0.46, ARM('R', 80, 4, 9, TW)], [0.6, ARM('R', 86, 3, 3, TW)], [1.85, P(ARM('R', 86, 3, 3, TW), T(2, -4, 0, -2))], [2.4, P(END, { Rw: 0 })]) },
  // Lateral: bandeira em diagonal no alto para o lado de quem cobra (o direito do assistente; `foot: -1` para o outro lado, com a bandeira na mão esquerda).
  'ar-flag-throw': { ...A, pt: 'Lateral: bandeira em diagonal para o lado da cobrança', c: 0.34, d: 2.5, in: 0.1, out: 0.36, still: 1,
    keys: seq([0, STAND], [0.14, P(T(5, _, _, 2), B(-0.025, 0, 0, 1, 0, 0), ARM('R', 4, 30, 40))], [0.34, P(OUT('R', 42, 6), T(-2, -6, -3, -4, -28), B(0.01, -0.015, 0, 0, 1, 0), ARM('L', 0, 8, 8))], [0.46, ARM('R', 6, 128, 9)], [0.6, OUT('R', 42, 6)], [1.9, P(OUT('R', 42, 6), T(-2, -5, -3, -3, -24))], [2.5, END]) },
  // Substituição: pega a ponta com a outra mão e segura a bandeira deitada acima da cabeça.
  'ar-flag-sub': { ...A, pt: 'Substituição: bandeira deitada acima da cabeça', c: 0.6, d: 3.2, in: 0.14, out: 0.4, still: 1,
    keys: seq([0, STAND], [0.3, P(RH(0.3, 0.26, 0.24, 0.5), LH(0.3, 0.2, 0.24, 0.5), T(5, 0, 0, -4), B(-0.02, 0, 0, 1, 0, 0), { Rq: 6 })], [0.6, P(RH(0.3, 0.6, 0.07, 0.62), LH(0.3, 0.62, 0.07, 0.62), T(-4, 0, 0, -6), B(0.012, 0, 0, -1, 0, 0), { Rq: 30 })], [0.74, P(RH(0.3, 0.57, 0.07, 0.62), LH(0.3, 0.59, 0.07, 0.62))], [0.9, P(RH(0.3, 0.6, 0.07, 0.62), LH(0.3, 0.62, 0.07, 0.62))],
      [2.5, P(RH(0.3, 0.6, 0.07, 0.62), LH(0.3, 0.62, 0.07, 0.62), T(-3, 0, 0, -4, 12), { Rq: 30 })], [2.85, P(RH(0.26, 0.1, 0.26, 0.4), LH(0.26, 0.06, 0.26, 0.4), T(5, 0, 0, 4, 0), { Rq: 8 })], [3.2, P(END, free, { Rq: 10 })]) },
});

// ---- Quarto árbitro: a placa nas duas mãos (setProp 'board'); é o motor que sobe e desce a placa, o gesto dá o passo, o corpo e o giro ----
const FO = { fam: 'juiz', who: 'quarto', noBall: 1 }, board = (extra) => function (set, t, a, A) { A.board = 1; if (extra) extra(set, t); };
Object.assign(REF, {
  // Acréscimos: passo até a linha, a placa sobe inteira, ele mostra para um lado e para o outro (o corpo todo gira nos pés) e baixa.
  'fo-board-time': { ...FO, pt: 'Quarto árbitro: placa dos acréscimos para os dois lados', c: 0.7, d: 4.8, in: 0.2, out: 0.4, cams: 'lado,frente,costas', view: [0, 1.15, 31],
    path: [[0, 0, 0], [0.12, 0, 0.02], [0.5, 0, 0.3], [4.8, 0, 0.3]], turn: [[0, 0], [1.3, 0], [1.9, 44], [2.5, 44], [3.5, -44], [4.0, -44], [4.6, 0]],
    steps: [...walk([['L', 0.34, 0.16], ['R', 0.6, 0.0]]), ...pivot(1.36), ...pivot(2.56), ...pivot(3.02), ...pivot(4.04)], proc: board(),
    keys: seq([0, P(T(4, 0, 0, 0), B(0, 0, 0, 0, 0, 0), on)], [0.4, P(T(8, 0, 0, 6), B(-0.04, 0, 0.02, 2, 0, 0))], [0.7, P(T(-6, 0, 0, -10), B(0.014, 0, 0, -2, 0, 0))], [0.9, P(T(-3, 0, 0, -7), B(0, 0, 0, -1, 0, 0))],
      [1.9, P(T(-5, 4, 0, -8, 10), B(0.005, 0, 0, -1, 0, 0))], [2.5, P(T(-4, 0, 0, -8, 0))], [3.5, P(T(-5, -4, 0, -8, -10))], [4.0, P(T(-4, 0, 0, -6, 0))], [4.5, P(T(4, 0, 0, 2), B(-0.03, 0, 0, 1, 0, 0))], [4.8, P(T(4, 0, 0, 0), B(0, 0, 0, 0, 0, 0))]) },
  // Substituição: passo até a linha, placa no alto de frente para o campo, olha o jogador que vai entrar ao lado, confirma com a cabeça e baixa.
  'fo-board-sub': { ...FO, pt: 'Quarto árbitro: placa da substituição', c: 0.7, d: 3.6, in: 0.2, out: 0.4, cams: 'lado,frente,costas', view: [0, 1.15, 31],
    path: [[0, 0, 0], [0.12, 0, 0.02], [0.5, 0, 0.3], [3.6, 0, 0.3]], steps: walk([['L', 0.34, 0.16], ['R', 0.6, 0.0]]), proc: board(),
    keys: seq([0, P(T(4, 0, 0, 0), B(0, 0, 0, 0, 0, 0), on)], [0.4, P(T(8, 0, 0, 6), B(-0.04, 0, 0.02, 2, 0, 0))], [0.7, P(T(-6, 0, 0, -10), B(0.014, 0, 0, -2, 0, 0))], [0.9, P(T(-3, 0, 0, -6), B(0, 0, 0, -1, 0, 0))],
      [1.7, P(T(-4, 3, 2, -4, 0), B(0, 0.01, 0, -1, 0, 0))], [2.1, P(T(-3, -6, -2, -2, -46), B(0, -0.012, 0, -1, 0, 0))], [2.4, P(T(-2, -6, -2, 6, -46))], [2.6, P(T(-3, -6, -2, -2, -44))], [3.1, P(T(0, 0, 0, -2, 0), B(-0.01, 0, 0, 0, 0, 0))], [3.6, P(T(4, 0, 0, 0), B(0, 0, 0, 0, 0, 0))]) },
});

/** Poses-base da arbitragem. */
export const REF_STANCES = {
  // Assistente na linha: bandeira baixa e quieta na mão direita (do lado do campo), o outro braço corre. Parado, fica de frente para o campo com os pés juntos.
  'ar-line': { pt: 'Assistente na linha: corre de lado ou de frente com a bandeira baixa e quieta', who: 'bandeira', speed: '0 a 7', width: 0.1,
    fn(s, t, a) { const m = a.mv, r = a.run, c = Math.cos(Math.PI * 2 * a.phase), w = Math.sin(t * 0.8 + a.ph); s('Rs', 6 + 10 * r + 3 * c * m); s('Ro', 11 + 2 * r); s('Re', 8 + 26 * r); s('Rw', 0); s('Rq', 4); s('sp', a.P[C_SP] - 2 * (1 - m)); s('hp', a.P[C_HP] - 3 * (1 - m) + w); } },
};

void RL; void LL; void onR; void onL; void DOWN; void lerp; void cl; void REST;
