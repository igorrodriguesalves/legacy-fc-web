// Sons do jogo, do foguetório e dos acontecimentos da partida.
import { TAU, rng, gen, buf, biquad, mix, finish, lerp, smooth, clamp, modes } from './dsp.js';

/** Apito de juiz com bolinha: dois tons próximos e trinado de ~38 Hz. */
export function whistle(sr, seed, dur) {
  const r = rng(seed), bp = biquad(sr, 'bp', 2750, 2.5);
  let a = 0, b = 0, jit = 0;
  return finish([gen(sr, dur, (t) => {
    if (r() < 0.004) jit = (r() - 0.5) * 4;
    const tr = Math.sin(TAU * (38 + jit * 0.3) * t), rise = 0.94 + 0.06 * smooth(0, 0.05, t) - 0.05 * smooth(dur - 0.07, dur, t);
    a += ((2620 + 95 * tr) * rise) / sr; b += ((2835 + 60 * tr) * rise) / sr;
    const env = smooth(0, 0.018, t) * (1 - smooth(dur - 0.05, dur, t));
    return (Math.sin(TAU * a) + 0.55 * Math.sin(TAU * b) + 0.12 * Math.sin(TAU * a * 2) + bp(r() * 2 - 1) * 0.7) * (0.62 + 0.38 * tr) * env;
  })]);
}

/** Pancada: corpo grave que cai + estalo de couro. */
export function thump(sr, seed, { f0, f1, body, slap, slapF, slapQ = 0.9, slapGain, dur = 0.22 }) {
  const r = rng(seed), bp = biquad(sr, 'bp', slapF, slapQ);
  let ph = 0;
  return gen(sr, dur, (t) => {
    ph += lerp(f1, f0, Math.exp(-t / 0.018)) / sr;
    return Math.sin(TAU * ph) * Math.exp(-t / body) * Math.min(1, t * 2500) + bp(r() * 2 - 1) * Math.exp(-t / slap) * slapGain;
  });
}

function post(sr) {
  const r = rng(5), lp = biquad(sr, 'lp', 2500);
  const out = modes(sr, 2.4, [[392, 1, 0.5], [398.5, 0.6, 0.45], [1080, 0.75, 0.38], [1093, 0.4, 0.3], [2118, 0.5, 0.2], [3490, 0.3, 0.12], [5180, 0.18, 0.06], [118, 0.9, 0.05]], 0.00025);
  return finish([mix(out, gen(sr, 0.09, (t) => lp(r() * 2 - 1) * Math.exp(-t / 0.008) * 2.5))]);
}

function net(sr) {
  const r = rng(6), bp = biquad(sr, 'bp', 3200, 0.8);
  let grain = 1, k = 0;
  return finish([gen(sr, 0.5, (t) => {
    if (k++ % 90 === 0) { grain = 0.35 + r() * 0.65; bp.set(lerp(3800, 1500, clamp(t / 0.4)), 0.8); }
    return bp(r() * 2 - 1) * grain * (smooth(0, 0.03, t) * Math.exp(-t / 0.12));
  })]);
}

/** Subida do rojão de vara: chiado que afina e some lá em cima. */
function launch(sr, seed) {
  const r = rng(seed), dur = 0.95, bp = biquad(sr, 'bp', 1500, 5), wide = biquad(sr, 'hp', 2500);
  let ph = 0, k = 0;
  return finish([gen(sr, dur, (t) => {
    const p = t / dur, f = lerp(1050, 3300, p ** 0.7);
    if (k++ % 32 === 0) bp.set(f, 6);
    ph += (f * (1 + 0.012 * Math.sin(TAU * 31 * t))) / sr;
    const n = r() * 2 - 1;
    return (bp(n) * 2.2 + 0.34 * Math.sin(TAU * ph) + wide(n) * 0.28 * Math.exp(-t / 0.15)) * smooth(0, 0.05, t) * (1 - smooth(0.55, 1, p) * 0.95);
  })]);
}

/** Estouro: estalo de banda larga, soco grave, ronco e ecos do estádio. */
function burst(sr, seed, big) {
  const r = rng(seed), dur = big ? 2.4 : 1.1, lpA = biquad(sr, 'lp', big ? 1500 : 2600), lpB = biquad(sr, 'lp', big ? 380 : 620), lpC = biquad(sr, 'lp', 210);
  let ph = 0;
  const dry = gen(sr, dur, (t) => {
    const n = r() * 2 - 1;
    ph += (big ? lerp(38, 95, Math.exp(-t / 0.05)) : lerp(62, 150, Math.exp(-t / 0.03))) / sr;
    // o estalo domina; o grave dá corpo sem virar bumbo
    const crack = n * Math.exp(-t / (big ? 0.007 : 0.005)) * 2.6 + lpA(n) * Math.exp(-t / (big ? 0.05 : 0.022)) * 2.4;
    const body = Math.sin(TAU * ph) * Math.exp(-t / (big ? 0.16 : 0.05)) * (big ? 1 : 0.5)
      + lpB(n) * Math.exp(-t / (big ? 0.34 : 0.12)) * (big ? 1.3 : 0.7) + lpC(n) * Math.exp(-t / (big ? 0.6 : 0.2)) * (big ? 1 : 0.2);
    return Math.tanh(crack + body * 0.8);
  });
  const out = dry.slice();
  for (const [d, g, f] of [[0.17, 0.2, 1500], [0.31, 0.15, 1000], [0.53, 0.09, 700]]) {
    const lp = biquad(sr, 'lp', f), e = dry.map((x) => lp(x));
    mix(out, e, Math.floor(d * sr), g * (big ? 1.3 : 1));
  }
  const fade = Math.floor(sr * 0.25);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return finish([out], 0.95);
}

function flare(sr) {
  const r = rng(8), hp = biquad(sr, 'hp', 1800), lp = biquad(sr, 'lp', 7000);
  return finish([gen(sr, 1.6, (t) => lp(hp(r() * 2 - 1)) * (0.6 + 0.4 * r()) * smooth(0, 0.08, t) * Math.exp(-t / 0.55))]);
}

/** Toque de vidro: parciais de taça, curtos e macios. notes: [atraso, frequência, força]. */
export function glass(sr, notes, decay = 0.09, dur = 0.4) {
  const out = buf(sr, dur);
  for (const [t0, f, a] of notes) {
    const n = gen(sr, dur - t0, (t) => (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.02) + 0.1 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t / 0.008)) * Math.exp(-t / decay) * smooth(0, 0.003, t));
    mix(out, n, Math.floor(t0 * sr), a);
  }
  return finish([out], 0.9);
}

export const FX_RECIPES = {
  'apito-curto': (sr) => whistle(sr, 1, 0.3),
  'apito-medio': (sr) => whistle(sr, 2, 0.55),
  'apito-longo': (sr) => whistle(sr, 3, 1.15),
  'toque': (sr) => finish([thump(sr, 11, { f0: 210, f1: 105, body: 0.028, slap: 0.007, slapF: 1100, slapGain: 0.7, dur: 0.24 })]),
  'chute': (sr) => finish([thump(sr, 12, { f0: 190, f1: 68, body: 0.06, slap: 0.013, slapF: 1500, slapGain: 1.4, dur: 0.42 })]),
  'cabecada': (sr) => finish([thump(sr, 13, { f0: 330, f1: 190, body: 0.022, slap: 0.01, slapF: 620, slapGain: 1, dur: 0.12 })]),
  'quique': (sr) => finish([thump(sr, 14, { f0: 150, f1: 92, body: 0.035, slap: 0.012, slapF: 420, slapGain: 0.6, dur: 0.32 })]),
  'luva': (sr) => finish([thump(sr, 15, { f0: 170, f1: 120, body: 0.02, slap: 0.02, slapF: 1050, slapQ: 0.6, slapGain: 1.8, dur: 0.18 })]),
  'dividida': (sr) => {
    const out = buf(sr, 0.4), r = rng(16), bp = biquad(sr, 'bp', 900, 0.7);
    mix(out, thump(sr, 17, { f0: 200, f1: 90, body: 0.035, slap: 0.012, slapF: 800, slapGain: 1.2 }), 0, 1);
    mix(out, thump(sr, 18, { f0: 240, f1: 120, body: 0.025, slap: 0.01, slapF: 1200, slapGain: 1 }), Math.floor(0.045 * sr), 0.7);
    mix(out, gen(sr, 0.35, (t) => bp(r() * 2 - 1) * smooth(0, 0.05, t) * Math.exp(-t / 0.09) * 0.8), 0, 1);    // raspada no chão
    return finish([out]);
  },
  'trave': post, 'rede': net,
  'rojao-sobe-1': (sr) => launch(sr, 41), 'rojao-sobe-2': (sr) => launch(sr, 42),
  'rojao-1': (sr) => burst(sr, 51), 'rojao-2': (sr) => burst(sr, 52), 'rojao-3': (sr) => burst(sr, 53),
  'bomba-1': (sr) => burst(sr, 61, true),
  'sinalizador': flare,
  // cortina do replay: pano passando na frente da câmera
  'cortina': (sr) => {
    const r = rng(71), bp = biquad(sr, 'bp', 500, 0.9), D = 0.5;
    let k = 0;
    return finish([gen(sr, D, (t) => { const p = t / D; if (k++ % 32 === 0) bp.set(lerp(450, 2400, Math.sin(Math.PI * p)), 0.9); return bp(r() * 2 - 1) * Math.sin(Math.PI * p) ** 2; })]);
  },
  // mão com mão na beira do campo
  'toca-aqui': (sr) => finish([thump(sr, 72, { f0: 480, f1: 300, body: 0.012, slap: 0.009, slapF: 1500, slapQ: 0.7, slapGain: 2, dur: 0.12 })]),
  // coração do estádio durante a revisão de vídeo: dois golpes surdos, com harmônicos que o celular alcança
  'coracao': (sr) => {
    const beat = (seed, f, v) => thump(sr, seed, { f0: f * 1.6, f1: f, body: 0.07, slap: 0.012, slapF: 420, slapGain: 0.5, dur: 0.3 }).map((x) => Math.tanh(x * 2.6 * v) * 0.7);
    const out = buf(sr, 0.62);
    mix(out, beat(81, 88, 1), 0, 1); mix(out, beat(82, 74, 0.8), Math.floor(0.2 * sr), 0.75);
    return finish([out]);
  },
  // a bola a poucos metros: couro estalando, com o corpo onde o celular ainda responde
  'batida-perto': (sr) => {
    const r = rng(87), hp = biquad(sr, 'bp', 2700, 0.7), out = thump(sr, 88, { f0: 340, f1: 150, body: 0.034, slap: 0.016, slapF: 1500, slapQ: 0.6, slapGain: 2.4, dur: 0.4 });
    mix(out, modes(sr, 0.16, [[410, 0.7, 0.022], [690, 0.4, 0.014], [1180, 0.22, 0.008]], 0.0004));
    mix(out, gen(sr, 0.05, (t) => hp(r() * 2 - 1) * Math.exp(-t / 0.005) * 1.5));
    mix(out, gen(sr, 0.35, (t) => hp(r() * 2 - 1) * smooth(0, 0.05, t) * Math.exp(-t / 0.09) * 0.12));                 // o vento da bola que saiu
    return finish([out.map((x) => Math.tanh(x * 0.9))]);
  },
  'trave-perto': (sr) => { const out = post(sr)[0]; return finish([mix(out, thump(sr, 89, { f0: 420, f1: 210, body: 0.03, slap: 0.01, slapF: 2000, slapGain: 2, dur: 0.2 }), 0, 0.8)]); },
  // balde d'água no treinador
  'balde': (sr) => { const r = rng(90), a = biquad(sr, 'bp', 900, 0.6), b = biquad(sr, 'bp', 2600, 0.6); return finish([gen(sr, 0.9, (t) => { const n = r() * 2 - 1; return (a(n) * Math.exp(-t / 0.1) * 1.6 + b(n) * 0.5 * smooth(0.03, 0.12, t) * Math.exp(-t / 0.24)) * smooth(0, 0.012, t) * (r() < 0.5 + 0.5 * Math.exp(-t / 0.2) ? 1 : 0.35); })]); },
  // comunicação do juiz: dois bipes com voz de rádio
  'radio-juiz': (sr) => {
    const bp = biquad(sr, 'bp', 1500, 1.3), r = rng(83), out = gen(sr, 0.34, (t) => ((t < 0.07 || (t > 0.12 && t < 0.19) ? Math.sin(TAU * 1174.7 * t) * 0.8 : 0) + (r() * 2 - 1) * 0.16 * smooth(0, 0.02, t) * (1 - smooth(0.2, 0.34, t))));
    return finish([out.map((x) => Math.tanh(bp(x) * 2.2))]);
  },
  // copo e garrafa plástica caindo no gramado
  ...Object.fromEntries([1, 2].map((i) => ['objeto-' + i, (sr) => {
    const out = buf(sr, 0.36), f = i === 1 ? 520 : 410;
    [[0, 1], [0.11, 0.5], [0.18, 0.28]].forEach(([t, v], k) => mix(out, mix(thump(sr, 84 + i * 4 + k, { f0: f, f1: f * 0.7, body: 0.012, slap: 0.008, slapF: 1500, slapQ: 0.6, slapGain: 1.4, dur: 0.1 }), modes(sr, 0.1, [[f * 2.3, 0.3, 0.014], [f * 3.7, 0.2, 0.009]])), Math.floor(t * sr), v));
    return finish([out]);
  }])),
};
