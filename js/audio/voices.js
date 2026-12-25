// Gente: coro de gritos, burburinho, vaia, assobio e palma. Geradas a 20 kHz (voz não precisa de mais).
import { TAU, rng, buf, biquad, mix, finish, loopify, clamp, lerp, smooth } from './dsp.js';

export const VOICE_RATE = 20000;
const VOWEL = { u: [330, 760, 2300], o: [470, 900, 2500], a: [760, 1250, 2550], e: [430, 1900, 2600], i: [300, 2200, 2950] };
const FGAIN = [1, 0.62, 0.22];

/** Dente de serra sem serrilhado: parece a prega vocal, o formante faz o resto. */
function saw(ph, d) {
  let v = 2 * ph - 1;
  if (ph < d) { const x = ph / d; v -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; v -= x * x + x + x + 1; }
  return v;
}

/** Coro gritando uma vogal. pitch(p): multiplicador ao longo de 0..1; env(p): volume. */
function choir(sr, dur, seed, { n, f0 = [150, 300], vowels, pitch = () => 1, env, late = 0.12, breath = 0.12, wobble = 0.012, groups = 4 }) {
  const r = rng(seed), L = buf(sr, dur), R = buf(sr, dur);
  for (let g = 0; g < groups; g++) {
    const sum = buf(sr, dur), mine = Math.ceil((n - g) / groups);
    if (mine < 1) continue;
    for (let k = 0; k < mine; k++) {
      const f = lerp(f0[0], f0[1], r() ** 1.2), t0 = r() * late, stretch = 0.82 + r() * 0.36, amp = 0.55 + r() * 0.45;
      const vf = 4 + r() * 3, vp = r() * TAU, rough = 0.1 + r() * 0.3;
      let ph = r(), drift = 0;
      for (let i = Math.floor(t0 * sr); i < sum.length; i++) {
        const t = i / sr - t0, p = t / (dur - late) * stretch;
        if (p >= 1) break;
        if ((i & 63) === 0) drift += (r() - 0.5) * wobble - drift * 0.05;
        const d = (f * pitch(p) * (1 + drift + 0.012 * Math.sin(TAU * vf * t + vp))) / sr;
        ph += d; if (ph >= 1) ph -= 1;
        sum[i] += saw(ph, d) * env(p) * amp * (1 - rough * r());
      }
    }
    const size = 0.92 + r() * 0.18, bank = [0, 1, 2].map(() => biquad(sr, 'bp', 500, 7)), out = sum;
    for (let i = 0; i < sum.length; i++) {
      if ((i & 127) === 0) {
        const q = clamp((i / sr - late / 2) / (dur - late)) * (vowels.length - 1), a = Math.floor(q), b = Math.min(a + 1, vowels.length - 1);
        for (let k = 0; k < 3; k++) bank[k].set(lerp(VOWEL[vowels[a]][k], VOWEL[vowels[b]][k], q - a) * size, 5 + k * 2);
      }
      const x = sum[i] + (r() * 2 - 1) * breath * Math.sqrt(mine) * env(clamp(i / sum.length));
      out[i] = bank[0](x) * FGAIN[0] + bank[1](x) * FGAIN[1] + bank[2](x) * FGAIN[2];
    }
    const a = groups > 1 ? (g / (groups - 1)) * Math.PI / 2 : Math.PI / 4;
    mix(L, out, 0, 0.25 + Math.cos(a)); mix(R, out, 0, 0.25 + Math.sin(a));
  }
  return finish([L, R], 0.9);
}

/** Conversa de arquibancada: sílabas soltas, cada um no seu assunto. Laço. */
function babble(sr, dur, seed, n) {
  const r = rng(seed), L = buf(sr, dur + 0.6), R = buf(sr, dur + 0.6), keys = ['a', 'e', 'o', 'u', 'i', 'a', 'o'];
  for (let k = 0; k < n; k++) {
    const f = 105 + r() * 130, amp = 0.35 + r() ** 2 * 0.65, pan = r() * Math.PI / 2, gl = Math.cos(pan), gr = Math.sin(pan), size = 0.9 + r() * 0.25;
    const bank = [0, 1, 2].map(() => biquad(sr, 'bp', 500, 6));
    let ph = 0, i = Math.floor(r() * sr * 0.8);
    while (i < L.length) {
      const words = 3 + Math.floor(r() * 9), mood = 0.9 + r() * 0.35;
      for (let w = 0; w < words && i < L.length; w++) {
        const len = Math.floor(sr * (0.09 + r() * 0.13)), v = VOWEL[keys[Math.floor(r() * keys.length)]], tone = f * mood * (1.12 - 0.25 * w / words) * (0.95 + r() * 0.12), stress = 0.45 + r() * 0.55;
        for (let b = 0; b < 3; b++) bank[b].set(v[b] * size, 6);
        const hiss = r() < 0.3 ? 0.5 : 0.06;
        for (let j = 0; j < len && i < L.length; j++, i++) {
          const p = j / len, d = (tone * (1 + 0.05 * Math.sin(p * 3))) / sr;
          ph += d; if (ph >= 1) ph -= 1;
          const x = (saw(ph, d) + (r() * 2 - 1) * (p < 0.25 ? hiss : 0.05)) * Math.sin(Math.PI * p) ** 0.7 * stress * amp;
          const y = bank[0](x) + bank[1](x) * 0.6 + bank[2](x) * 0.25;
          L[i] += y * gl; R[i] += y * gr;
        }
      }
      i += Math.floor(sr * (0.25 + r() * r() * 3));
    }
  }
  return finish([loopify(L, sr), loopify(R, sr)], 0.8, 0);
}

function clapHit(sr, r) {
  const bp = biquad(sr, 'bp', 850 + r() * 1500, 1.1 + r()), hp = biquad(sr, 'hp', 500), d = 0.006 + r() * 0.008, two = 0.004 + r() * 0.006;
  const out = buf(sr, 0.09);
  for (let i = 0; i < out.length; i++) { const t = i / sr; out[i] = hp(bp((r() * 2 - 1) * (Math.exp(-t / d) + (t > two ? 0.7 * Math.exp(-(t - two) / d) : 0)))); }
  return finish([out], 1)[0];
}
/** Aplauso: cada pessoa bate no próprio passo; env(p) dá a densidade. */
function applause(sr, dur, seed, n, env) {
  const r = rng(seed), hits = Array.from({ length: 10 }, () => clapHit(sr, r)), L = buf(sr, dur), R = buf(sr, dur);
  for (let k = 0; k < n; k++) {
    const pan = r() * Math.PI / 2, step = 0.19 + r() * 0.11, amp = 0.3 + r() ** 2 * 0.7, h = hits[k % hits.length];
    for (let t = r() * 0.5; t < dur - 0.1; t += step * (0.93 + r() * 0.14)) {
      const e = env(t / dur);
      if (r() > e * 1.4) continue;
      const at = Math.floor(t * sr); mix(L, h, at, Math.cos(pan) * amp * e); mix(R, h, at, Math.sin(pan) * amp * e);
    }
  }
  return finish([L, R], 0.9);
}
/** Uma palma da arquibancada inteira, quase junta. */
function clapTogether(sr, seed, n) {
  const r = rng(seed), L = buf(sr, 0.24), R = buf(sr, 0.24);
  for (let k = 0; k < n; k++) {
    const pan = r() * Math.PI / 2, at = Math.floor(sr * (n > 5 ? (r() + r()) * 0.028 : r() * 0.02)), a = 0.4 + r() * 0.6, h = clapHit(sr, r);
    mix(L, h, at, Math.cos(pan) * a); mix(R, h, at, Math.sin(pan) * a);
  }
  return finish([L, R], 0.9);
}
/** Assobios de vaia: "fiu" com dois dedos, subindo e caindo. */
function whistles(sr, dur, seed, n) {
  const r = rng(seed), L = buf(sr, dur), R = buf(sr, dur);
  for (let k = 0; k < n; k++) {
    const pan = r() * Math.PI / 2, amp = 0.35 + r() * 0.65;
    let t = r() * 0.5;
    while (t < dur - 0.3) {
      const len = Math.min(0.3 + r() * 0.6, dur - t - 0.05), a = 1700 + r() * 700, top = a * (1.25 + r() * 0.4), end = a * (0.8 + r() * 0.5);
      let ph = 0; const bp = biquad(sr, 'bp', 2500, 4), s0 = Math.floor(t * sr), N = Math.floor(len * sr);
      for (let i = 0; i < N; i++) {
        const p = i / N, f = p < 0.4 ? lerp(a, top, smooth(0, 0.4, p)) : lerp(top, end, smooth(0.4, 1, p));
        ph += f / sr;
        const y = (Math.sin(TAU * ph) + bp(r() * 2 - 1) * 0.35) * amp * Math.min(1, p * 12) * Math.min(1, (1 - p) * 8);
        L[s0 + i] += y * Math.cos(pan); R[s0 + i] += y * Math.sin(pan);
      }
      t += len + 0.15 + r() * 0.7;
    }
  }
  return finish([L, R], 0.9);
}

const hill = (a, b) => (p) => smooth(0, a, p) * (1 - smooth(b, 1, p));
// "uuuh": sobe com o lance e desaba quando a bola não entra
const uuhPitch = (p) => (p < 0.28 ? lerp(0.95, 1.18, smooth(0, 0.28, p)) : lerp(1.18, 0.66, smooth(0.28, 1, p)));

const V = (fn) => { fn.rate = VOICE_RATE; return fn; };
export const VOICE_RECIPES = {
  'burburinho-perto': V((sr) => babble(sr, 9, 21, 6)),
  'burburinho': V((sr) => babble(sr, 8, 22, 16)),
  'uuh-pouca': V((sr) => choir(sr, 1.7, 31, { n: 7, f0: [140, 260], vowels: ['u', 'u'], pitch: uuhPitch, env: hill(0.16, 0.5), late: 0.25 })),
  'uuh': V((sr) => choir(sr, 2.2, 32, { n: 30, f0: [140, 290], vowels: ['o', 'u', 'u'], pitch: uuhPitch, env: hill(0.18, 0.45), late: 0.3, breath: 0.3 })),
  'gol-pouca': V((sr) => choir(sr, 2.6, 41, { n: 9, f0: [190, 380], vowels: ['o', 'o', 'o', 'u'], pitch: (p) => 1.05 - 0.2 * smooth(0.6, 1, p), env: hill(0.05, 0.62), late: 0.3, breath: 0.2 })),
  'gol-coro': V((sr) => choir(sr, 3.4, 42, { n: 32, f0: [180, 390], vowels: ['o', 'o', 'o', 'u'], pitch: (p) => 1.05 - 0.2 * smooth(0.6, 1, p), env: hill(0.05, 0.6), late: 0.45, breath: 0.5 })),
  'vaia-pouca': V((sr) => choir(sr, 2.4, 51, { n: 7, f0: [110, 190], vowels: ['u', 'u'], pitch: (p) => 1.04 - 0.1 * p, env: hill(0.12, 0.65), late: 0.4 })),
  'vaia': V((sr) => choir(sr, 3, 52, { n: 30, f0: [105, 210], vowels: ['u', 'u'], pitch: (p) => 1.04 - 0.1 * p, env: hill(0.15, 0.6), late: 0.6, breath: 0.35 })),
  'grito-vai': V((sr) => choir(sr, 0.65, 61, { n: 1, groups: 1, f0: [235, 236], vowels: ['a', 'a', 'i'], pitch: (p) => 0.9 + 0.35 * Math.sin(Math.PI * clamp(p)), env: hill(0.1, 0.5), late: 0.01, breath: 0.06 })),
  'grito-e': V((sr) => choir(sr, 0.8, 62, { n: 2, groups: 2, f0: [210, 290], vowels: ['e', 'e'], pitch: (p) => 1.12 - 0.25 * p, env: hill(0.08, 0.5), late: 0.08, breath: 0.06 })),
  'grito-o': V((sr) => choir(sr, 0.55, 63, { n: 1, groups: 1, f0: [190, 191], vowels: ['o', 'u'], pitch: (p) => 1.2 - 0.3 * p, env: hill(0.08, 0.4), late: 0.01, breath: 0.06 })),
  'aplauso-pouca': V((sr) => applause(sr, 2.6, 71, 9, (p) => smooth(0, 0.08, p) * (1 - smooth(0.4, 1, p)))),
  'aplauso': V((sr) => applause(sr, 3.2, 72, 90, (p) => smooth(0, 0.12, p) * (1 - smooth(0.4, 1, p)))),
  'palmas-soltas': V((sr) => applause(sr, 3, 73, 3, (p) => 0.55 * smooth(0, 0.1, p) * (1 - smooth(0.6, 1, p)))),
  'palma-pouca': V((sr) => clapTogether(sr, 81, 5)),
  'palma': V((sr) => clapTogether(sr, 82, 40)),
  'assobios-pouca': V((sr) => whistles(sr, 1.8, 91, 2)),
  'assobios': V((sr) => whistles(sr, 2.8, 92, 9)),
};
