// Sons de recompensa: caixa, contagem, assinatura, obra, evolução, tabela e gol em outro jogo.
import { TAU, rng, gen, buf, biquad, mix, finish, smooth, modes } from './dsp.js';
import { thump } from './effects.js';
import { wood, bell, plate, put, at, fence } from './touch.js';

/** Moeda caindo no balcão e quicando. */
function coin(sr, seed, bounces = 3) {
  const r = rng(seed), out = buf(sr, 0.42), f = 2350 * (0.92 + r() * 0.18);
  let t = 0, gap = 0.085 + r() * 0.02, v = 1;
  for (let i = 0; i < bounces; i++) {
    mix(out, modes(sr, 0.3, [[f, 1, 0.055], [f * 1.47, 0.6, 0.045], [f * 2.09, 0.4, 0.03], [f * 2.9, 0.16, 0.02], [f * 0.5, 0.35, 0.02]], 0.0005), at(sr, t), v);
    t += gap; gap *= 0.62; v *= 0.55;
  }
  return out;
}
/** Caixa registradora: tecla, sino e gaveta. A gaveta bate em madeira. */
function register(sr, seed, coins) {
  const r = rng(seed), bp = biquad(sr, 'bp', 1150, 0.8), out = buf(sr, 0.9 + coins * 0.05);
  mix(out, wood(sr, seed, 990, { ring: 0.01, knock: 0.8, dur: 0.06, soft: 3600 }), 0, 0.5);
  mix(out, wood(sr, seed + 1, 860, { ring: 0.01, knock: 0.8, dur: 0.06, soft: 3600 }), at(sr, 0.055), 0.45);
  mix(out, modes(sr, 0.7, [[1760, 1, 0.16], [2349, 0.85, 0.19], [3520, 0.25, 0.08], [4740, 0.12, 0.04]], 0.001), at(sr, 0.12), 0.62);
  mix(out, gen(sr, 0.17, (t) => bp(r() * 2 - 1) * smooth(0, 0.09, t) * (1 - smooth(0.12, 0.17, t))), at(sr, 0.13), 0.7);
  mix(out, thump(sr, seed + 2, { f0: 330, f1: 196, body: 0.03, slap: 0.01, slapF: 1500, slapGain: 1, dur: 0.18 }), at(sr, 0.29), 0.85);
  for (let i = 0; i < coins; i++) mix(out, coin(sr, seed + 10 + i, 2), at(sr, 0.3 + i * 0.047 + r() * 0.02), 0.28 + r() * 0.2);
  return finish([out]);
}
/** Caneta no papel: um rabisco por traço. */
function pen(sr, seed, strokes) {
  const r = rng(seed), out = buf(sr, 0.6), bp = biquad(sr, 'bp', 2600, 0.8);
  let t = 0;
  for (let i = 0; i < strokes; i++) {
    const d = 0.055 + r() * 0.06, f = 2100 + r() * 1300, v = 0.6 + r() * 0.4;
    let k = 0;
    mix(out, gen(sr, d, (x) => { const p = x / d; if ((k++ & 63) === 0) bp.set(f * (0.85 + 0.4 * Math.sin(p * 3)), 0.8); return bp(r() * 2 - 1) * Math.sin(Math.PI * p) ** 0.7 * (0.55 + 0.45 * Math.sin(TAU * 74 * x)); }), at(sr, t), v);
    t += d + 0.012 + r() * 0.02;
  }
  return out;
}
/** Carimbo: borracha no papel, em cima da mesa de madeira. */
const stamp = (sr, seed) => mix(thump(sr, seed, { f0: 260, f1: 128, body: 0.04, slap: 0.014, slapF: 900, slapGain: 1.5, dur: 0.24 }), wood(sr, seed + 1, 392, { ring: 0.03, knock: 0.4, dur: 0.16, soft: 1600 }), 0, 0.6);
/** Martelada curta na tábua. */
const nail = (sr, seed, f) => mix(thump(sr, seed, { f0: 540, f1: 300, body: 0.022, slap: 0.006, slapF: 2300, slapGain: 1.2, dur: 0.16 }), modes(sr, 0.14, [[f, 0.35, 0.026], [f * 1.71, 0.18, 0.018]]), 0, 1);

/** Cavaquinho: corda pinçada (Karplus-Strong) com o corpo pequeno do instrumento. */
export function pluck(sr, seed, f, dur, { bright = 0.6, hold = 0.996 } = {}) {
  const r = rng(seed), P = sr / f - 0.5, n = Math.floor(P), frac = P - n, line = new Float32Array(n + 1), out = buf(sr, dur), a = biquad(sr, 'bp', 420, 1.2), b = biquad(sr, 'bp', 1150, 1.1);
  let lp = 0;
  for (let i = 0; i <= n; i++) { lp += (r() * 2 - 1 - lp) * bright; line[i] = lp; }
  const pick = Math.max(2, Math.floor(n * 0.18));                       // onde a palheta pega: apaga alguns harmônicos
  const seedline = line.slice(); for (let i = 0; i <= n; i++) line[i] = seedline[i] - 0.8 * seedline[(i + pick) % (n + 1)];
  let k = 0, last = 0;
  for (let i = 0; i < out.length; i++) {
    const j = (k + 1) % (n + 1), x = line[k] * frac + line[j] * (1 - frac), y = (x + last) * 0.5 * hold;
    last = x; out[i] = x; line[k] = y; k = j;
  }
  for (let i = 0; i < out.length; i++) { const x = out[i]; out[i] = x * 0.6 + a(x) * 0.7 + b(x) * 0.5; }
  const end = Math.floor(sr * 0.05);
  for (let i = 0; i < end; i++) out[out.length - 1 - i] *= i / end;
  return out;
}

const N = { A4: 440, B4: 493.9, D5: 587.3, E5: 659.3, 'F#5': 740, A5: 880, B5: 987.8, D6: 1174.7 };

export const PRIZE_RECIPES = {
  'moeda-1': (sr) => finish([coin(sr, 511)]), 'moeda-2': (sr) => finish([coin(sr, 512)]), 'moeda-3': (sr) => finish([coin(sr, 513)]),
  'caixa-1': (sr) => register(sr, 520, 2), 'caixa-2': (sr) => register(sr, 540, 4), 'caixa-cheia': (sr) => register(sr, 560, 11),
  // semana no vermelho: a gaveta fecha seca, sem sino
  'caixa-fecha': (sr) => {
    const r = rng(571), bp = biquad(sr, 'bp', 900, 0.8);
    return put(sr, 0.5, [[0, gen(sr, 0.16, (t) => bp(r() * 2 - 1) * smooth(0, 0.05, t) * (1 - smooth(0.11, 0.16, t))), 0.6], [0.15, thump(sr, 572, { f0: 360, f1: 200, body: 0.034, slap: 0.012, slapF: 1200, slapGain: 1.1, dur: 0.24 }), 1], [0.155, wood(sr, 573, 392, { ring: 0.036, knock: 0.4, dur: 0.2, soft: 1600 }), 0.7]]);
  },
  // um passo da contagem: ficha de madeira com um fio de moeda; a afinação sobe a cada passo (rate)
  'conta': (sr) => put(sr, 0.09, [[0, wood(sr, 581, 587, { ring: 0.014, knock: 0.35, dur: 0.07 }), 0.8], [0.001, modes(sr, 0.08, [[2349, 1, 0.012], [3520, 0.4, 0.008]], 0.0006), 0.2]]),
  // assinatura: rabisco, carimbo e a nota do acerto
  'assina-1': (sr) => put(sr, 1.05, [[0, pen(sr, 591, 5), 0.34], [0.5, stamp(sr, 592), 1], [0.56, bell(sr, N.A5, { ring: 0.08, dur: 0.3, shine: 0.7 }), 0.3], [0.65, bell(sr, N.D6, { ring: 0.12, dur: 0.4, shine: 0.8 }), 0.42]]),
  'assina-2': (sr) => put(sr, 1.05, [[0, pen(sr, 595, 6), 0.34], [0.52, stamp(sr, 596), 1], [0.58, bell(sr, N.A5, { ring: 0.08, dur: 0.3, shine: 0.7 }), 0.3], [0.67, bell(sr, N.D6, { ring: 0.12, dur: 0.38, shine: 0.8 }), 0.42]]),
  // obra começa: três marteladas no balanço do samba e o ferro que cai no chão
  'obra-comeca': (sr) => put(sr, 0.95, [[0, nail(sr, 601, 2100), 0.75], [0.2, nail(sr, 602, 2170), 0.6], [0.33, nail(sr, 603, 2240), 0.9], [0.56, fence(sr, 604, { hits: 9, span: 0.14, dur: 0.32 }), 0.32], [0.56, thump(sr, 605, { f0: 200, f1: 118, body: 0.06, slap: 0.014, slapF: 800, slapGain: 0.8, dur: 0.3 }), 0.55]]),
  // obra pronta: a tesoura corta a fita e o agogô canta a assinatura inteira
  'obra-pronta': (sr) => {
    const r = rng(611), hp = biquad(sr, 'bp', 3400, 0.9), snip = gen(sr, 0.13, (t) => hp(r() * 2 - 1) * (Math.exp(-Math.abs(t - 0.02) / 0.008) * 0.6 + Math.exp(-Math.abs(t - 0.1) / 0.005)));
    return put(sr, 1.5, [[0, snip, 0.5], ...[[0.2, 'A4'], [0.41, 'D5'], [0.48, 'E5'], [0.62, 'F#5']].map(([t, k], i) => [t, bell(sr, N[k], { ring: 0.11, dur: 0.5 }), 0.7 + i * 0.05]), [0.83, bell(sr, N.A5, { ring: 0.2, dur: 0.65 }), 0.75], [0.83, bell(sr, N.D6, { ring: 0.22, dur: 0.65, shine: 0.7 }), 0.55]]);
  },
  // jogador evoluiu: cavaquinho subindo
  'evolui-1': (sr) => put(sr, 0.95, ['A4', 'D5', 'F#5', 'A5'].map((k, i) => [i * 0.085, pluck(sr, 621 + i, N[k], i === 3 ? 0.65 : 0.4), 0.7 + i * 0.1])),
  'evolui-2': (sr) => put(sr, 0.95, ['B4', 'D5', 'E5', 'A5'].map((k, i) => [i * 0.085, pluck(sr, 626 + i, N[k], i === 3 ? 0.65 : 0.4), 0.7 + i * 0.1])),
  // caderno do pai: a folha vira e o cavaquinho dele lembra três notas
  ...Object.fromEntries([1, 2].map((i) => ['caderno-' + i, (sr) => { const r = rng(690 + i), bp = biquad(sr, 'bp', 1700, 0.7), turn = gen(sr, 0.42, (t) => bp(r() * 2 - 1) * Math.sin(Math.PI * t / 0.42) ** 2 * (0.5 + 0.5 * r())); return put(sr, 1.7, [[0, turn, 0.8], ...(i === 1 ? ['D5', 'E5', 'A4'] : ['A4', 'F#5', 'E5']).map((k, j) => [0.38 + j * 0.24, pluck(sr, 695 + i * 5 + j, N[k], j === 2 ? 1 : 0.6, { bright: 0.4 }), 0.55])]); }])),
  'caderno-foto': (sr) => put(sr, 1.9, [[0, wood(sr, 707, 392, { ring: 0.03, knock: 0.5, dur: 0.14, soft: 1500 }), 0.4], ...['D5', 'A4', 'B4', 'D5'].map((k, j) => [0.12 + j * 0.27, pluck(sr, 708 + j, N[k], j === 3 ? 1 : 0.6, { bright: 0.35 }), 0.6])]),
  // tabela: a placa de madeira muda de lugar. A subida ou a descida vem da afinação de cada passo (rate)
  'placa-1': (sr) => finish([plate(sr, 631, 587)]), 'placa-2': (sr) => finish([plate(sr, 635, 576)]),
  'sobe-fim': (sr) => put(sr, 0.7, [[0, bell(sr, N['F#5'], { ring: 0.09, dur: 0.4 }), 0.6], [0.09, bell(sr, N.A5, { ring: 0.17, dur: 0.6 }), 0.85]]),
  'desce-fim': (sr) => put(sr, 0.5, [[0, wood(sr, 641, 440, { ring: 0.036, knock: 0.4, dur: 0.2, soft: 1700 }), 0.8], [0.12, wood(sr, 642, 349, { ring: 0.05, knock: 0.4, dur: 0.3, soft: 1500 }), 1]]),
  // gol em outro jogo: um toque só. Quando mexe com a sua posição, o rádio de pilha chama e o agogô responde
  'plim-1': (sr) => put(sr, 0.5, [[0, wood(sr, 651, 880, { ring: 0.012, knock: 0.3, dur: 0.06 }), 0.2], [0.002, bell(sr, N.A5, { ring: 0.14, dur: 0.5, shine: 0.8 }), 0.9]]),
  'plim-2': (sr) => put(sr, 0.5, [[0, wood(sr, 653, 880, { ring: 0.012, knock: 0.3, dur: 0.06 }), 0.2], [0.002, bell(sr, N.B5, { ring: 0.13, dur: 0.5, shine: 0.8 }), 0.9]]),
  'plim-forte': (sr) => {
    const r = rng(655), bp = biquad(sr, 'bp', 1700, 1.2), hiss = gen(sr, 0.26, (t) => bp(r() * 2 - 1) * smooth(0, 0.03, t) * (1 - smooth(0.12, 0.26, t)) * (0.7 + 0.3 * Math.sin(TAU * 17 * t)));
    return put(sr, 1.05, [[0, hiss, 0.42], [0.1, bell(sr, N.D6, { ring: 0.09, dur: 0.3 }), 0.8], [0.2, bell(sr, N.D6, { ring: 0.09, dur: 0.3 }), 0.65], [0.34, bell(sr, N.A5, { ring: 0.1, dur: 0.35 }), 0.75], [0.46, bell(sr, N.D6, { ring: 0.22, dur: 0.6 }), 1]]);
  },
  // o gol de lá atrapalha: o mesmo chamado, caindo
  'plim-ruim': (sr) => {
    const r = rng(657), bp = biquad(sr, 'bp', 1300, 1.2), hiss = gen(sr, 0.26, (t) => bp(r() * 2 - 1) * smooth(0, 0.03, t) * (1 - smooth(0.12, 0.26, t)) * (0.7 + 0.3 * Math.sin(TAU * 17 * t)));
    return put(sr, 1, [[0, hiss, 0.42], [0.1, bell(sr, N.D6, { ring: 0.09, dur: 0.3, shine: 0.7 }), 0.7], [0.2, bell(sr, N.D6, { ring: 0.09, dur: 0.3, shine: 0.7 }), 0.6], [0.34, bell(sr, N.B5, { ring: 0.1, dur: 0.35, shine: 0.6 }), 0.7], [0.48, bell(sr, 698.5, { ring: 0.2, dur: 0.5, shine: 0.5 }), 0.95]]);
  },
};
