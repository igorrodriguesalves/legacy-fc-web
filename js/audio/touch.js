// Sons de interface: madeira de placar, couro, alambrado, pano de bandeira, agogô e apito.
// Tudo curto, baixo e com a força entre 500 Hz e 4 kHz, que é onde o alto-falante do celular responde.
import { TAU, rng, gen, buf, biquad, mix, finish, lerp, smooth, modes } from './dsp.js';
import { whistle, thump } from './effects.js';

export const at = (sr, t) => Math.floor(t * sr);

/** Bloco de madeira: três modos curtos e o contato da mão. f é a nota; ring, quanto a madeira canta. */
export function wood(sr, seed, f, { ring = 0.02, knock = 0.5, dur = 0.12, soft = 2600 } = {}) {
  const r = rng(seed), lp = biquad(sr, 'lp', soft), j = 1 + (r() - 0.5) * 0.03;
  const out = modes(sr, dur, [[f, 1, ring], [f * 2.41 * j, 0.36, ring * 0.5], [f * 4.05, 0.12, ring * 0.3], [f * 0.53, 0.3, ring * 1.3]], 0.0008);
  return mix(out, gen(sr, 0.02, (t) => lp(r() * 2 - 1) * Math.exp(-t / 0.0028) * knock * Math.min(1, t * 2500)));
}
/** Agogô de mão leve: menos brilho que o da bateria. */
export const bell = (sr, f, { ring = 0.13, dur = 0.45, shine = 1 } = {}) => modes(sr, dur, [[f, 1, ring], [f * 1.504, 0.2 * shine, ring * 0.5], [f * 2.42, 0.26 * shine, ring * 0.4], [f * 3.31, 0.09 * shine, ring * 0.22]], 0.0014);
/** Alambrado: a tela balança e os elos batem uns nos outros. */
export function fence(sr, seed, { hits = 7, span = 0.12, dur = 0.26 } = {}) {
  const r = rng(seed), out = buf(sr, dur), lp = biquad(sr, 'lp', 5200);
  for (let i = 0; i < hits; i++) {
    const f = 1500 + r() * 1700, v = (0.35 + r() * 0.65) * (1 - 0.6 * i / hits);
    mix(out, modes(sr, 0.09, [[f, 1, 0.012 + r() * 0.012], [f * 1.63, 0.6, 0.009], [f * 2.27, 0.3, 0.006], [760 + r() * 160, 0.5, 0.016]], 0.0004), at(sr, (i / hits + r() * 0.1) * span), v);
  }
  for (let i = 0; i < out.length; i++) out[i] = lp(out[i]);
  return out;
}
/** Pano de bandeira: sopro que varre, com o tremor do tecido. */
export function cloth(sr, seed, from, to, dur) {
  const r = rng(seed), bp = biquad(sr, 'bp', from, 1.1), flap = 23 + r() * 8;
  let k = 0;
  return gen(sr, dur, (t) => {
    const p = t / dur;
    if ((k++ & 31) === 0) bp.set(lerp(from, to, smooth(0, 1, p)), 1.1);
    return bp(r() * 2 - 1) * smooth(0, 0.28, p) * (1 - smooth(0.45, 1, p)) * (0.75 + 0.25 * Math.sin(TAU * flap * t));
  });
}
/** Placa de madeira do placar trocada à mão: duas batidas quase juntas. */
export function plate(sr, seed, f) {
  const out = buf(sr, 0.16);
  mix(out, wood(sr, seed, f, { ring: 0.03, knock: 1, dur: 0.15, soft: 3400 }), 0, 0.7);
  mix(out, wood(sr, seed + 1, f * 1.32, { ring: 0.022, knock: 0.8, dur: 0.14, soft: 3400 }), at(sr, 0.011), 0.8);
  return out;
}
/** Monta um som de várias peças: [segundo, dados, volume]. */
export const put = (sr, dur, list) => { const out = buf(sr, dur); for (const [t, d, v] of list) mix(out, d, at(sr, t), v); return finish([out]); };

export const TOUCH_RECIPES = {
  // quarto árbitro ergue a placa: a madeira sobe e dois toques chamam
  'ui-acrescimo': (sr) => put(sr, 0.75, [[0, plate(sr, 505, 494), 0.7], [0.15, bell(sr, 880, { ring: 0.09, dur: 0.3 }), 0.75], [0.29, bell(sr, 880, { ring: 0.16, dur: 0.45 }), 0.9]]),
  // o auxiliar: prancheta apoiada e dois riscos de caneta
  'ui-auxiliar': (sr) => {
    const r = rng(507), bp = biquad(sr, 'bp', 2500, 0.9), line = (d) => gen(sr, d, (t) => bp(r() * 2 - 1) * Math.sin(Math.PI * t / d) ** 0.7 * (0.6 + 0.4 * Math.sin(TAU * 70 * t)));
    return put(sr, 0.42, [[0, wood(sr, 508, 523, { ring: 0.022, knock: 0.6, dur: 0.12, soft: 2200 }), 0.8], [0.12, line(0.07), 0.4], [0.22, line(0.09), 0.45], [0.33, wood(sr, 509, 784, { ring: 0.016, dur: 0.08 }), 0.4]]);
  },
  // aviso antes de decisão arriscada: a mão espalmada na mesa, duas vezes, sem susto
  'ui-cuidado': (sr) => put(sr, 0.5, [[0, wood(sr, 511, 466, { ring: 0.03, knock: 0.8, dur: 0.16, soft: 2000 }), 0.9], [0.15, wood(sr, 512, 466, { ring: 0.03, knock: 0.8, dur: 0.16, soft: 2000 }), 0.75], [0.155, bell(sr, 698.5, { ring: 0.12, dur: 0.34, shine: 0.5 }), 0.4]]),
  // toque: nó do dedo na madeira. Quatro tampos parecidos, para não cansar
  ...Object.fromEntries([660, 698, 622, 740].map((f, i) => ['ui-toque-' + (i + 1), (sr) => finish([wood(sr, 401 + i, f, { ring: 0.014, knock: 0.42, dur: 0.075 })])])),
  // troca de aba: passe curto, couro e depois madeira. A nota muda com a aba (rate)
  ...Object.fromEntries([1, 2, 3].map((i) => ['ui-aba-' + i, (sr) => put(sr, 0.17, [
    [0, thump(sr, 410 + i, { f0: 300, f1: 190, body: 0.018, slap: 0.006, slapF: 1300, slapGain: 0.7, dur: 0.1 }), 0.55], [0.042 + i * 0.002, wood(sr, 415 + i, 587, { ring: 0.026, knock: 0.35, dur: 0.12 }), 0.8]])])),
  // folha: a bandeira abre para cima e recolhe para baixo
  'ui-abre-1': (sr) => put(sr, 0.26, [[0, cloth(sr, 421, 520, 1700, 0.2), 1], [0.14, wood(sr, 422, 587, { ring: 0.02, knock: 0.2, dur: 0.11 }), 0.1]]),
  'ui-abre-2': (sr) => put(sr, 0.26, [[0, cloth(sr, 425, 480, 1850, 0.21), 1], [0.15, wood(sr, 426, 587, { ring: 0.02, knock: 0.2, dur: 0.1 }), 0.1]]),
  'ui-fecha-1': (sr) => put(sr, 0.22, [[0, cloth(sr, 431, 1500, 480, 0.16), 1], [0.09, wood(sr, 432, 440, { ring: 0.022, knock: 0.25, dur: 0.12 }), 0.14]]),
  'ui-fecha-2': (sr) => put(sr, 0.22, [[0, cloth(sr, 435, 1600, 430, 0.15), 1], [0.085, wood(sr, 436, 440, { ring: 0.022, knock: 0.25, dur: 0.12 }), 0.14]]),
  // alternador: o trinco do portão do alambrado, Lá para Ré ligando e Ré para Lá desligando
  'ui-liga': (sr) => put(sr, 0.24, [[0, fence(sr, 441, { hits: 3, span: 0.02, dur: 0.1 }), 0.3], [0.004, wood(sr, 442, 880, { ring: 0.018, dur: 0.1 }), 0.6], [0.07, wood(sr, 443, 1174.7, { ring: 0.026, dur: 0.12 }), 0.8]]),
  'ui-desliga': (sr) => put(sr, 0.24, [[0, fence(sr, 446, { hits: 3, span: 0.02, dur: 0.1 }), 0.3], [0.004, wood(sr, 447, 1174.7, { ring: 0.018, dur: 0.1 }), 0.6], [0.07, wood(sr, 448, 880, { ring: 0.024, dur: 0.12 }), 0.7]]),
  // escolha num controle dividido: tamborim abafado com o dedo
  ...Object.fromEntries([1, 2, 3].map((i) => ['ui-escolhe-' + i, (sr) => finish([modes(sr, 0.09, [[784 + i * 9, 1, 0.013], [784 * 1.62, 0.45, 0.008], [784 * 2.5, 0.2, 0.005], [390, 0.35, 0.012]], 0.0006)])])),
  // deslizador: um dente de catraca
  'ui-catraca-1': (sr) => finish([modes(sr, 0.04, [[1040, 1, 0.006], [2300, 0.35, 0.003], [560, 0.5, 0.008]], 0.0005)]),
  'ui-catraca-2': (sr) => finish([modes(sr, 0.04, [[1075, 1, 0.006], [2210, 0.35, 0.003], [545, 0.5, 0.008]], 0.0005)]),
  // confirma: a assinatura curta do jogo, Lá e Ré no agogô, com madeira no ataque
  ...Object.fromEntries([1, 2, 3].map((i) => ['ui-confirma-' + i, (sr) => put(sr, 0.44, [
    [0, wood(sr, 450 + i, 660, { ring: 0.014, knock: 0.4, dur: 0.07 }), 0.35], [0.002, bell(sr, 880, { ring: 0.07, dur: 0.24, shine: 0.7 }), 0.62], [0.082 + i * 0.003, bell(sr, 1174.7, { ring: 0.1, dur: 0.34, shine: 0.8 }), 0.85]])])),
  // nega: duas batidas de couro e madeira que descem, sem brilho
  'ui-nega-1': (sr) => put(sr, 0.32, [[0, wood(sr, 461, 440, { ring: 0.026, knock: 0.6, dur: 0.14, soft: 1900 }), 0.9], [0.105, wood(sr, 462, 349, { ring: 0.034, knock: 0.6, dur: 0.2, soft: 1700 }), 1]]),
  'ui-nega-2': (sr) => put(sr, 0.32, [[0, wood(sr, 465, 440, { ring: 0.024, knock: 0.7, dur: 0.14, soft: 1800 }), 0.9], [0.112, wood(sr, 466, 349, { ring: 0.036, knock: 0.55, dur: 0.2, soft: 1600 }), 1]]),
  // erro: o juiz pega, de longe, e o alambrado treme
  'ui-erro': (sr) => {
    const lp = biquad(sr, 'lp', 3000, 0.6), w = whistle(sr, 471, 0.13)[0];
    for (let i = 0; i < w.length; i++) w[i] = lp(w[i]);
    return put(sr, 0.42, [[0, w, 0.32], [0.14, wood(sr, 472, 349, { ring: 0.034, knock: 0.7, dur: 0.18, soft: 1800 }), 1], [0.145, fence(sr, 473, { hits: 6, span: 0.1, dur: 0.24 }), 0.22]]);
  },
  // aviso bom: uma nota só
  'ui-bom': (sr) => put(sr, 0.4, [[0, wood(sr, 481, 740, { ring: 0.012, knock: 0.3, dur: 0.06 }), 0.25], [0.003, bell(sr, 1174.7, { ring: 0.11, dur: 0.38, shine: 0.7 }), 0.9]]),
  // bola rolando: apito curto e a virada que chama o jogo
  'ui-jogar': (sr) => {
    const out = buf(sr, 0.95), w = whistle(sr, 485, 0.24)[0], lp = biquad(sr, 'lp', 3600);
    for (let i = 0; i < w.length; i++) w[i] = lp(w[i]);
    mix(out, w, 0, 0.36);
    // repique chama em três toques e o surdo responde
    [[0.26, 392, 0.5], [0.37, 392, 0.55], [0.48, 494, 0.7], [0.62, 294, 0.75]].forEach(([t, f, v], i) => mix(out, thump(sr, 486 + i, { f0: f * 1.35, f1: f, body: i === 3 ? 0.07 : 0.03, slap: 0.008, slapF: 1900, slapGain: 0.9, dur: 0.3 }), at(sr, t), v));
    mix(out, thump(sr, 490, { f0: 190, f1: 110, body: 0.12, slap: 0.01, slapF: 700, slapGain: 0.4, dur: 0.33 }), at(sr, 0.62), 0.6);
    return finish([out]);
  },
  // batem na porta da sala: chegou um dilema
  'ui-porta': (sr) => {
    const knock = (seed, v) => { const o = modes(sr, 0.26, [[247, 0.8, 0.05], [412, 1, 0.036], [690, 0.75, 0.024], [1180, 0.42, 0.013], [1950, 0.18, 0.006]], 0.0006), r = rng(seed), lp = biquad(sr, 'lp', 1900); return mix(o, gen(sr, 0.03, (t) => lp(r() * 2 - 1) * Math.exp(-t / 0.004) * 1.2 * v)); };
    return put(sr, 0.86, [[0, knock(491, 1), 0.75], [0.16, knock(492, 1), 0.8], [0.44, knock(493, 1), 1]]);
  },
  // telefone da sede: campainha antiga, um toque só
  'ui-telefone': (sr) => {
    const out = buf(sr, 0.95), r = rng(495), lp = biquad(sr, 'lp', 4200);
    for (let i = 0; i < 11; i++) mix(out, modes(sr, 0.5, i % 2 ? [[1480, 1, 0.09], [1480 * 2.74, 0.32, 0.035], [1480 * 1.02, 0.4, 0.08]] : [[1174.7, 1, 0.1], [1174.7 * 2.71, 0.35, 0.04], [1174.7 * 1.015, 0.4, 0.09]], 0.0008), at(sr, i * 0.041 + r() * 0.002), 0.5 + 0.5 * smooth(0, 2, i));
    for (let i = 0; i < out.length; i++) out[i] = lp(out[i]);
    return finish([out]);
  },
  // plantão: o rádio procura a estação e a batida chama a atenção
  'ui-plantao': (sr) => {
    const r = rng(501), D = 1.25, bp = biquad(sr, 'bp', 900, 1.4), out = buf(sr, D), air = biquad(sr, 'bp', 1500, 0.7);
    let k = 0, ph = 0;
    mix(out, gen(sr, 0.5, (t) => {
      const p = t / 0.5;
      if ((k++ & 63) === 0) bp.set(lerp(700, 2600, Math.abs(Math.sin(p * 5.3))), 1.6);
      ph += lerp(1900, 640, smooth(0.1, 0.85, p)) / sr;      // o assobio da sintonia
      return (bp(r() * 2 - 1) * 1.1 + 0.16 * Math.sin(TAU * ph)) * smooth(0, 0.08, p) * (1 - smooth(0.75, 1, p)) * (0.7 + 0.3 * Math.sin(TAU * 13 * t));
    }), 0, 0.5);
    for (const [t, f, v] of [[0.52, 587, 0.8], [0.62, 587, 0.6], [0.72, 880, 1], [0.88, 740, 0.85]]) mix(out, bell(sr, f, { ring: 0.07, dur: 0.3, shine: 0.6 }), at(sr, t), v);
    let y = 0;
    for (let i = 0; i < out.length; i++) { y = air(out[i]); out[i] = Math.tanh((y * 1.6 + out[i] * 0.35) * 1.4); }           // voz de rádio de pilha
    return finish([out]);
  },
};

