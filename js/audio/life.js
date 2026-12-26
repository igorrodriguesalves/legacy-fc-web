// O dia a dia do clube (contrato 9.11): sons curtos de cada obra e as camas de lugar.
// Só receitas aqui; quem decide o que toca é club.js.
import { TAU, rng, gen, buf, biquad, mix, finish, loopify, clamp, lerp, smooth, modes } from './dsp.js';
import { whistle, thump, glass } from './effects.js';
import { choir, babble, VOICE_RATE } from './voices.js';

const at = (sr, t) => Math.floor(t * sr);
/** Taxa menor para o que é longo ou abafado: menos memória e geração mais rápida. */
const slow = (fn, rate = 24000) => { fn.rate = rate; return fn; };
/** Ruído em laço, dois canais diferentes, já emendado. */
const stereo = (sr, D, over, make) => finish([make(1), make(2)].map((fn) => loopify(gen(sr, D + over, fn), sr, over)), 0.8, 0);
/** Período inteiro dentro do laço: some a emenda. */
const whole = (f, D) => Math.round(f * D) / D;

/** Bola de treino: mais alta, curta e seca que a da partida, com o couro na frente. */
const ball = (sr, seed, f) => finish([thump(sr, seed, { f0: f * 1.9, f1: f, body: 0.02, slap: 0.006, slapF: 1900, slapGain: 1.3, dur: 0.15 })]);

function pips(sr, seed, list) {
  const out = buf(sr, list[list.length - 1][0] + list[list.length - 1][1] + 0.05);
  list.forEach(([t, d], i) => mix(out, whistle(sr, seed + i, d)[0], at(sr, t)));
  return finish([out]);
}
/** Comando do preparador: uma ou duas sílabas fortes na garganta, sem palavra. */
const shout = (sr, seed, dur, f, vowels, beats) => choir(sr, dur, seed, {
  n: 1, groups: 1, f0: [f, f + 1], vowels, late: 0.01, breath: 0.35, q: 4,
  pitch: (p) => 1.12 - 0.3 * p + 0.12 * Math.sin(TAU * p * beats.length),
  env: (p) => beats.reduce((s, [a, b, v]) => s + v * smooth(a, a + 0.07, p) * (1 - smooth(b - 0.12, b, p)), 0),
});

/** Ferro: modos inarmônicos de anilha, o batente e o baque no tapete. */
function iron(sr, seed, { hits, base, ring, floor = 0 }) {
  const r = rng(seed), out = buf(sr, 1.1), bar = Array.from({ length: 11 }, (_, i) => [base * (1 + i * 0.83 + r() * 0.5), 1 / (1 + i * 0.35), ring * (0.4 + r()) / (1 + i * 0.22)]);
  for (const [t0, v] of hits) {
    const shift = 1 + (r() - 0.5) * 0.02;
    mix(out, modes(sr, 1.1 - t0, bar.map(([f, a, d]) => [f * shift, a * 0.3, d]), 0.00017), at(sr, t0), v);
    mix(out, gen(sr, 0.04, (t) => (r() * 2 - 1) * Math.exp(-t / 0.003) * 0.9 * Math.min(1, t * 6000)), at(sr, t0), v);
  }
  if (floor) mix(out, thump(sr, seed + 1, { f0: 130, f1: 62, body: 0.07, slap: 0.02, slapF: 300, slapGain: 0.8, dur: 0.4 }), at(sr, floor), 1.1);
  return finish([out]);
}

/** Esteira: motor, lona raspando e a passada de quem corre. */
function treadmill(sr) {
  const r = rng(301), D = 3.6, out = buf(sr, D), bp = biquad(sr, 'bp', 1900, 0.7), lp = biquad(sr, 'lp', 500);
  let ph = 0;
  mix(out, gen(sr, D, (t) => {
    ph += (118 + 2 * Math.sin(TAU * 1.4 * t)) / sr;
    const n = r() * 2 - 1;
    return (0.2 * Math.sin(TAU * ph) + 0.13 * Math.sin(TAU * ph * 2) + 0.07 * Math.sin(TAU * ph * 5) + bp(n) * 0.1 + lp(n) * 0.14) * smooth(0, 0.6, t) * (1 - smooth(D - 0.7, D, t));
  }));
  for (let t = 0.35, i = 0; t < D - 0.45; t += 0.36, i++) {
    const v = smooth(0, 0.7, t) * (1 - smooth(D - 0.9, D - 0.2, t));
    mix(out, thump(sr, 310 + (i % 4), { f0: i % 2 ? 150 : 172, f1: 82, body: 0.03, slap: 0.018, slapF: 750, slapGain: 0.9, dur: 0.2 }), at(sr, t + (r() - 0.5) * 0.014), v * (0.8 + r() * 0.25));
  }
  return finish([out]);
}

/** Água: bolhas são gotas de seno que sobem; o chuveiro é chiado com pingos por cima. */
function water(sr, seed, shower) {
  const r = rng(seed), D = 2.6;
  return finish([0, 1].map(() => {
    const hp = biquad(sr, 'hp', shower ? 1600 : 300), lp = biquad(sr, 'lp', shower ? 7500 : 1100);
    let swell = 1, goal = 1, k = 0;
    const out = gen(sr, D, (t) => {
      if (k++ % 512 === 0) { goal = shower ? 0.85 + r() * 0.3 : 0.35 + r(); }
      swell += (goal - swell) * 0.0015;
      return lp(hp(r() * 2 - 1)) * swell * (shower ? 0.55 : 0.35) * smooth(0, 0.35, t) * (1 - smooth(D - 0.8, D, t));
    });
    for (let i = 0; i < (shower ? 45 : 60); i++) {
      const t0 = 0.1 + r() * (D - 0.6), f = shower ? 1400 + r() * 2600 : 320 + r() ** 2 * 1300, d = shower ? 0.008 + r() * 0.01 : 0.02 + r() * 0.05;
      let ph = 0;
      mix(out, gen(sr, d * 5, (t) => { ph += f * (1 + t / d * 0.12) / sr; return Math.sin(TAU * ph) * Math.exp(-t / d) * Math.min(1, t * 900); }), at(sr, t0), (0.1 + r() * 0.35) * (1 - smooth(D - 0.9, D - 0.3, t0)));
    }
    return out;
  }));
}

/** Criança gritando de longe: agudo, curto, boca pequena. */
const kids = (sr, seed, n, vowels, dur) => choir(sr, dur, seed, {
  n, groups: Math.min(n, 4), f0: [390, 620], vowels, tract: 1.24, late: dur * 0.42, breath: 0.22, wobble: 0.03, q: 4.5,
  pitch: (p) => 0.92 + 0.32 * Math.sin(Math.PI * clamp(p * 1.15)), env: (p) => smooth(0, 0.12, p) * (1 - smooth(0.55, 1, p)),
});

/** Caixa registradora: tecla, sino e a gaveta correndo. */
function till(sr) {
  const out = buf(sr, 1), r = rng(331), bp = biquad(sr, 'bp', 1300, 0.8);
  mix(out, thump(sr, 332, { f0: 700, f1: 420, body: 0.008, slap: 0.005, slapF: 3000, slapGain: 1, dur: 0.06 }), 0, 0.45);
  mix(out, glass(sr, [[0, 2093, 1], [0.004, 3140, 0.5]], 0.2, 0.8)[0], at(sr, 0.09), 0.5);
  mix(out, gen(sr, 0.26, (t) => bp(r() * 2 - 1) * smooth(0, 0.1, t) * (1 - smooth(0.2, 0.26, t))), at(sr, 0.12), 0.7);
  mix(out, thump(sr, 333, { f0: 260, f1: 150, body: 0.025, slap: 0.012, slapF: 1400, slapGain: 1.1, dur: 0.18 }), at(sr, 0.38), 0.8);
  return finish([out]);
}
/** Sacola: estalinhos de plástico em cachos. */
function bag(sr) {
  const r = rng(335), out = buf(sr, 1.1);
  for (let c = 0, t = 0.03; c < 5; c++, t += 0.12 + r() * 0.12) {
    for (let i = 0; i < 26; i++) {
      const bp = biquad(sr, 'bp', 2400 + r() * 4200, 1.4), d = 0.0015 + r() * 0.004;
      mix(out, gen(sr, d * 6, (x) => bp(r() * 2 - 1) * Math.exp(-x / d)), at(sr, t + r() * r() * 0.16), 0.2 + r() ** 2);
    }
  }
  return finish([out]);
}

/** Cortador de grama: explosões do motorzinho e a lâmina, passando na frente. */
function mower(sr) {
  const r = rng(341), D = 5, lp = biquad(sr, 'lp', 1500), bp = biquad(sr, 'bp', 2600, 0.6), body = biquad(sr, 'bp', 330, 0.9), hp = biquad(sr, 'hp', 110);
  let ph = 0, jit = 1, k = 0;
  return finish([gen(sr, D, (t) => {
    const near = Math.exp(-(((t - 2.5) / 1.15) ** 2)), f = 58 * (1.025 - 0.05 * smooth(1.6, 3.4, t));     // cai de tom depois que passa
    if (k++ % 200 === 0) lp.set(lerp(700, 3200, near));
    ph += f / sr; if (ph >= 1) { ph -= 1; jit = 0.8 + r() * 0.4; }
    const n = r() * 2 - 1, bang = Math.exp(-ph * 9) * jit, x = lp(n * bang * 1.5 + Math.sin(TAU * ph) * 0.1 + (bang - 0.1) * 0.8);
    return hp(x + body(x) * 1.6 + bp(n) * (0.2 + 0.24 * Math.sin(TAU * ph * 2) ** 2) * near) * (0.12 + 0.88 * near) * smooth(0, 0.5, t) * (1 - smooth(D - 0.6, D, t));
  })]);
}

/** Martelo: a madeira responde grave, o prego canta mais agudo a cada batida. */
function hammer(sr, seed, n) {
  const r = rng(seed), out = buf(sr, 0.35 * n + 0.4);
  for (let i = 0, t = 0.01; i < n; i++, t += 0.3 + r() * 0.06) {
    const nail = 2300 * (1 + i * 0.07), v = 0.7 + r() * 0.3;
    mix(out, thump(sr, seed + i, { f0: 520, f1: 290, body: 0.026, slap: 0.006, slapF: 2600, slapGain: 1.5, dur: 0.2 }), at(sr, t), v);
    mix(out, gen(sr, 0.2, (x) => (Math.sin(TAU * nail * x) + 0.6 * Math.sin(TAU * nail * 1.71 * x)) * Math.exp(-x / 0.03) * 0.3), at(sr, t), v);
  }
  return finish([out]);
}
/** Serrote: vai com força, volta leve. */
function saw(sr) {
  const r = rng(355), D = 2.5, bp = biquad(sr, 'bp', 2100, 1.2), lo = biquad(sr, 'bp', 620, 2), T = 0.47;
  let k = 0;
  return finish([gen(sr, D, (t) => {
    const s = (t % T) / T, go = s < 0.55, p = go ? s / 0.55 : (s - 0.55) / 0.45, v = Math.sin(Math.PI * p) ** 0.6 * (go ? 1 : 0.4);
    if (k++ % 64 === 0) bp.set(lerp(1500, go ? 2700 : 2100, p), 1.2);
    const teeth = 0.55 + 0.45 * Math.sin(TAU * 88 * t * (go ? 1 : 0.8)), n = (r() * 2 - 1) * teeth;
    return (bp(n) + lo(n) * 0.7) * v * (1 - smooth(D - 0.2, D, t));
  })]);
}

/** Latido: tom que pula e despenca, com a garganta raspando. */
function bark(sr, seed, times) {
  const r = rng(seed), out = buf(sr, times[times.length - 1] + 0.4);
  for (const t0 of times) {
    const f1 = biquad(sr, 'bp', 820, 2.4), f2 = biquad(sr, 'bp', 1650, 3), D = 0.17 + r() * 0.04, top = 400 + r() * 70;
    let ph = 0;
    mix(out, gen(sr, D, (t) => {
      const p = t / D, f = p < 0.25 ? lerp(top * 0.65, top, smooth(0, 0.25, p)) : lerp(top, top * 0.5, smooth(0.25, 1, p));
      ph += (f * (1 + (r() - 0.5) * 0.25)) / sr;
      const x = Math.tanh(Math.sin(TAU * ph) * 2 + 0.9 * Math.sin(TAU * ph * 2) + (r() * 2 - 1) * 0.8);
      return (f1(x) + f2(x) * 0.8 + x * 0.15) * smooth(0, 0.08, p) * (1 - smooth(0.6, 1, p));
    }), at(sr, t0), 0.85 + r() * 0.15);
  }
  return finish([out]);
}

// ---------- camas ----------
/** Sala com ar-condicionado: sopro grave constante e o zumbido da rede. */
function aircon(sr) {
  const D = 8;
  return stereo(sr, D, 1, (c) => {
    const r = rng(360 + c), lp = biquad(sr, 'lp', 480), bp = biquad(sr, 'bp', 1500, 0.5);
    return (t) => { const n = r() * 2 - 1; return lp(n) * (0.9 + 0.1 * Math.sin(TAU * t / 4)) + bp(n) * 0.13 + 0.035 * Math.sin(TAU * 120 * t) + 0.02 * Math.sin(TAU * 240 * t); };
  });
}
/** Som ambiente da academia, do outro lado da parede: bumbo, contratempo e um acorde parado. Sem melodia. */
function pulse(sr) {
  const T = 0.5, D = 8 * T, out = buf(sr, D), r = rng(371), lp = biquad(sr, 'lp', 900), hp = biquad(sr, 'hp', 1500);
  const put = (d, t, v) => { for (let i = 0, a = at(sr, t); i < d.length; i++) out[(a + i) % out.length] += d[i] * v; };     // a cauda volta para o começo
  for (let b = 0; b < 8; b++) {
    put(gen(sr, 0.3, (t) => Math.sin(TAU * (52 * t + 2.2 * (1 - Math.exp(-t / 0.03)))) * Math.exp(-t / 0.09)), b * T, 1);
    put(gen(sr, 0.32, (t) => [110, 164.8, 220, 329.6].reduce((s, f) => s + Math.sin(TAU * f * t), 0) * 0.13 * smooth(0, 0.02, t) * Math.exp(-t / 0.13)), (b + 0.5) * T, 1);
    put(gen(sr, 0.06, (t) => hp(r() * 2 - 1) * Math.exp(-t / 0.018)), (b + 0.5) * T, 0.4);
  }
  for (let i = 0; i < out.length; i++) lp(out[i]);             // duas voltas: o filtro já chega assentado na emenda
  return finish([out.map((x) => lp(x))], 0.8, 0);
}
/** Betoneira: motor e brita rolando dentro do tambor. */
function mixer(sr) {
  const D = 8, turn = 5 / D;
  return stereo(sr, D, 1, (c) => {
    const r = rng(380 + c), lp = biquad(sr, 'lp', 420), bp = biquad(sr, 'bp', 1500, 0.8), f = whole(73, D);
    let stone = 0;
    return (t) => {
      const n = r() * 2 - 1, fall = 0.5 + 0.5 * Math.sin(TAU * turn * t);
      if (r() < 0.004 * fall) stone = 0.5 + r();
      stone *= 0.993;
      return lp(n) * 0.5 + 0.16 * Math.sin(TAU * f * t) + 0.1 * Math.sin(TAU * f * 2 * t) + 0.05 * Math.sin(TAU * f * 4 * t) + bp(n) * (0.12 + 0.2 * fall + stone * 0.6);
    };
  });
}

/** Risada de gente do time: sílabas curtas que descem, cada um no seu compasso. */
const laugh = (sr, seed, n, dur) => choir(sr, dur, seed, { n, groups: n, f0: [150, 270], vowels: ['a', 'a', 'e'], late: 0.22, breath: 0.4, q: 4.5, pitch: (p) => 1.22 - 0.36 * p, env: (p) => Math.max(0, Math.sin(Math.PI * 2 * p * dur * 2.6)) ** 0.8 * (1 - smooth(0.5, 1, p)) });
/** Ônibus na rua: diesel chegando e indo embora, com o suspiro do freio a ar. */
function bus(sr) {
  const r = rng(411), D = 3.4, lp = biquad(sr, 'lp', 900), hp = biquad(sr, 'hp', 1700); let ph = 0;
  return finish([gen(sr, D, (t) => { const near = Math.exp(-(((t - 1.5) / 0.8) ** 2)), n = r() * 2 - 1; ph += (84 * (1.03 - 0.06 * smooth(1, 2.2, t))) / sr; const p = ph % 1; return ((Math.exp(-p * 6) - 0.17) * 0.8 + lp(n) * 0.5 + 0.2 * Math.sin(TAU * ph * 3)) * near + hp(n) * 0.16 * smooth(1.7, 1.75, t) * Math.exp(-Math.max(0, t - 1.75) / 0.22); })]);
}
export const LIFE_RECIPES = {
  'riso-1': slow((sr) => laugh(sr, 401, 3, 1.2), VOICE_RATE), 'riso-2': slow((sr) => laugh(sr, 403, 4, 1.5), VOICE_RATE),
  'gemido-1': slow((sr) => choir(sr, 0.75, 405, { n: 1, groups: 1, f0: [128, 129], vowels: ['e', 'u'], late: 0.01, breath: 0.4, q: 4, pitch: (p) => 1.14 - 0.3 * p, env: (p) => smooth(0, 0.12, p) * (1 - smooth(0.35, 1, p)) }), VOICE_RATE),
  'gemido-2': slow((sr) => choir(sr, 0.6, 407, { n: 1, groups: 1, f0: [152, 153], vowels: ['a', 'i'], late: 0.01, breath: 0.45, q: 4, pitch: (p) => 1.2 - 0.26 * p, env: (p) => smooth(0, 0.08, p) * (1 - smooth(0.3, 1, p)) }), VOICE_RATE),
  'onibus': slow(bus),
  'bola-1': (sr) => ball(sr, 201, 118), 'bola-2': (sr) => ball(sr, 202, 132), 'bola-3': (sr) => ball(sr, 203, 146),
  'preparador-1': (sr) => pips(sr, 211, [[0, 0.13], [0.19, 0.3]]), 'preparador-2': (sr) => pips(sr, 214, [[0, 0.42]]), 'preparador-3': (sr) => pips(sr, 216, [[0, 0.1], [0.16, 0.1], [0.32, 0.16]]),
  'comando-1': slow((sr) => shout(sr, 221, 0.5, 168, ['e', 'a'], [[0, 0.42, 0.8], [0.45, 1, 1]]), VOICE_RATE),
  'comando-2': slow((sr) => shout(sr, 222, 0.42, 150, ['o', 'a'], [[0, 0.95, 1]]), VOICE_RATE),
  'comando-3': slow((sr) => shout(sr, 223, 0.62, 184, ['a', 'e', 'o'], [[0, 0.3, 0.8], [0.32, 0.6, 0.8], [0.62, 1, 1]]), VOICE_RATE),
  'ferro-1': (sr) => iron(sr, 231, { hits: [[0, 0.8], [0.07, 1]], base: 640, ring: 0.16 }),
  'ferro-2': (sr) => iron(sr, 233, { hits: [[0, 1], [0.045, 0.5], [0.1, 0.3]], base: 820, ring: 0.22 }),
  'ferro-3': (sr) => iron(sr, 235, { hits: [[0.01, 0.6], [0.06, 0.5], [0.13, 0.35]], base: 470, ring: 0.12, floor: 0.001 }),
  'esteira': slow(treadmill), 'banheira': slow((sr) => water(sr, 321, false)), 'chuveiro': slow((sr) => water(sr, 325, true), 32000),
  'crianca-1': slow((sr) => kids(sr, 241, 2, ['e', 'a'], 0.75), VOICE_RATE), 'crianca-2': slow((sr) => kids(sr, 242, 4, ['a', 'i'], 1.15), VOICE_RATE), 'crianca-3': slow((sr) => kids(sr, 243, 1, ['o', 'i'], 0.55), VOICE_RATE),
  'caixa-loja': till, 'sacola': bag, 'cortador': slow(mower),
  'martelo-1': (sr) => hammer(sr, 351, 3), 'martelo-2': (sr) => hammer(sr, 357, 5), 'serrote': slow(saw),
  'latido-1': slow((sr) => bark(sr, 361, [0.01, 0.3])), 'latido-2': slow((sr) => bark(sr, 365, [0.01])), 'latido-3': slow((sr) => bark(sr, 367, [0.01, 0.26, 0.62])),
  'cama-ar': slow(aircon, 16000), 'cama-pulso': slow(pulse), 'cama-obra': slow(mixer, 16000),
  'cama-patio': slow((sr) => babble(sr, 9, 391, 11, { f0: [270, 460], tract: 1.22, rest: 2.2 }), VOICE_RATE),
};

/**
 * Como cada `sound` toca: v (volume de perto), names (sorteia sem repetir), rare (nome que entra de vez em quando),
 * gap (segundos mínimos entre dois), vary (desvio de afinação).
 */
export const LIFE = {
  // só com a câmera perto (close); de longe não existem
  laugh: { v: 0.2, names: ['riso-1', 'riso-2'], gap: 5, vary: 0.08, close: true }, huddle: { v: 0.24, names: ['grito-roda'], gap: 9, vary: 0.05, close: true },
  music: { v: 0.17, names: ['caixinha'], gap: 16, vary: 0, close: true }, groan: { v: 0.15, names: ['gemido-1', 'gemido-2'], gap: 7, vary: 0.08, close: true },
  flash: { v: 0.24, names: ['foto-1', 'foto-2', 'foto-3'], gap: 0.6, vary: 0.06, close: true }, bus: { v: 0.26, names: ['onibus'], gap: 9, vary: 0.05, close: true },
  kick: { v: 0.6, names: ['bola-1', 'bola-2', 'bola-3'], gap: 0.16, vary: 0.12 },
  whistle: { v: 0.13, names: ['preparador-1', 'preparador-2', 'preparador-3'], gap: 2.4, vary: 0.05 },
  coach: { v: 0.17, names: ['comando-1', 'comando-2', 'comando-3'], gap: 1.6, vary: 0.1 },
  weights: { v: 0.34, names: ['ferro-1', 'ferro-2', 'ferro-3'], gap: 0.35, vary: 0.14 },
  treadmill: { v: 0.34, names: ['esteira'], gap: 2.9, vary: 0.05 },
  water: { v: 0.3, names: ['banheira', 'chuveiro'], gap: 1.9, vary: 0.08 },
  kids: { v: 0.2, names: ['crianca-1', 'crianca-2', 'crianca-3'], gap: 0.8, vary: 0.12 },
  till: { v: 0.38, names: ['caixa-loja', 'sacola'], gap: 1.2, vary: 0.06 },
  mower: { v: 0.3, names: ['cortador'], gap: 5, vary: 0.05 },
  hammer: { v: 0.44, names: ['martelo-1', 'martelo-2'], rare: 'serrote', gap: 1.1, vary: 0.1 },
  bark: { v: 0.28, names: ['latido-1', 'latido-2', 'latido-3'], gap: 1, vary: 0.08 },
};

/**
 * Camas de lugar. beds: [som, volume, passa-baixa, afinação]; outside: quanto sobra do ar livre; echo: sala (0 = ao ar livre).
 */
export const PLACES = {
  gym: { beds: [['cama-ar', 0.16, 0, 1.1], ['cama-pulso', 0.3, 0, 1]], outside: 0.06, echo: 0.5 },
  medical: { beds: [['cama-ar', 0.3, 0, 1]], outside: 0.05, echo: 0.22 },
  field: { beds: [['brisa', 0.34, 0, 0.93], ['burburinho-perto', 0.14, 900, 0.96]], outside: 0.8, echo: 0 },
  youth: { beds: [['cama-patio', 0.28, 3800, 1], ['brisa', 0.12, 0, 1.05]], outside: 0.6, echo: 0.06 },
  store: { beds: [['burburinho', 0.26, 3000, 1.02], ['cama-ar', 0.1, 0, 1.15]], outside: 0.08, echo: 0.16 },
  site: { beds: [['cama-obra', 0.32, 0, 1], ['brisa', 0.14, 0, 1]], outside: 0.55, echo: 0 },
  office: { beds: [['cama-ar', 0.2, 0, 1.06]], outside: 0.1, echo: 0.14 },
};
const BY_ID = { gym: 'gym', medical: 'medical', academy: 'youth', pitch: 'field', stadium: 'field', store: 'store', office: 'office' };
const BY_SOUND = { weights: 'gym', treadmill: 'gym', water: 'medical', kids: 'youth', till: 'store' };
export const placeOf = (id, sound) => (sound === 'hammer' ? 'site' : BY_ID[id] || BY_SOUND[sound] || 'field');
