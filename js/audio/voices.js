// Gente: coro de gritos, burburinho, vaia, assobio e palma. Geradas a 20 kHz (voz não precisa de mais).
import { TAU, rng, gen, buf, biquad, mouth, mix, finish, loopify, clamp, lerp, smooth } from './dsp.js';

export const VOICE_RATE = 20000;
const VOWEL = { u: [330, 760, 2300], o: [470, 900, 2500], a: [760, 1250, 2550], e: [430, 1900, 2600], i: [300, 2200, 2950] };
const FGAIN = [1, 0.62, 0.22];
const LUCK = new Float32Array(1024);         // sorteios em bloco
const TALK = new Float32Array(8192), TALKING = [1, 0.6, 0.25];
const SYLLABLE = Float32Array.from({ length: 257 }, (_, i) => Math.sin(Math.PI * Math.min(1, i / 256)) ** 0.7);      // abre e fecha a boca

/** Dente de serra sem serrilhado: parece a prega vocal, o formante faz o resto. */
function saw(ph, d) {
  let v = 2 * ph - 1;
  if (ph < d) { const x = ph / d; v -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; v -= x * x + x + x + 1; }
  return v;
}

/** Um trecho de prega vocal, somado em `sum`. Fica numa função só dela para o navegador compilar sem gerar lixo. */
function throat(sum, i, n, ph, step, bend, e, de, m, dm, vib, dv, rough, breath) {
  for (let j = 0; j < n; j++, i++, e += de, m += dm, vib += dv) {
    const d = step * m * (bend + vib), n0 = LUCK[j];
    ph += d; if (ph >= 1) ph -= 1;
    let v = 2 * ph - 1;
    if (ph < d) { const x = ph / d; v -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; v -= x * x + x + x + 1; }
    // o sopro acompanha a prega vocal: mais ar quando ela abre
    sum[i] += (v * (1 - rough * n0) + (n0 * 2 - 1) * breath * (0.5 + ph)) * e;
  }
  return ph;
}
/** Uma sílaba de conversa em `out`, que chega cheio de sorteios. */
function syllable(out, n, len, ph, step, hiss, amp) {
  for (let j = 0; j < n; j++) {
    const p = j / len, d = step * (1 + 0.15 * p - 0.2 * p * p * p);
    ph += d; if (ph >= 1) ph -= 1;
    let v = 2 * ph - 1;
    if (ph < d) { const x = ph / d; v -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; v -= x * x + x + x + 1; }
    out[j] = (v + (out[j] * 2 - 1) * (p < 0.25 ? hiss : 0.05)) * SYLLABLE[(p * 256) | 0] * amp;
  }
  return ph;
}

/**
 * Coro gritando uma vogal. pitch(p): multiplicador ao longo de 0..1; env(p): volume.
 * Cada pessoa entra na sua hora, sobe do seu jeito e perde o fôlego antes ou depois; cada grupo tem um tamanho
 * de boca (tract: 1 adulto, ~1,25 criança). breath é o sopro na garganta; wash, o chiado da multidão atrás.
 * loose: quanto cada um faz do seu jeito (0 = todos no tempo e no tom, para canto). say(p): [vogal, próxima, mistura].
 */
export function choir(sr, dur, seed, { n, f0 = [150, 300], vowels = ['o'], pitch = () => 1, env, late = 0.12, breath = 0.12, wash = 0, wobble = 0.012, groups = 4, tract = 1, q = 5, loose = 1, say = null }) {
  const r = rng(seed), L = buf(sr, dur), R = buf(sr, dur);
  for (let g = 0; g < groups; g++) {
    const sum = buf(sr, dur), mine = Math.ceil((n - g) / groups);
    if (mine < 1) continue;
    for (let k = 0; k < mine; k++) {
      const f = lerp(f0[0], f0[1], r() ** 1.2), t0 = r() * late, stretch = 1 + (r() * 0.36 - 0.18) * loose, amp = 0.55 + r() * 0.45;
      const vf = 4 + r() * 3, vp = r() * TAU, rough = 0.1 + r() * 0.3, own = n > 2 ? 1 + (r() * 0.6 - 0.3) * loose : 1, bend = n > 2 ? 1 + (r() * 0.4 - 0.2) * loose : 1;
      let ph = r(), drift = 0;
      // volume e tom são calculados a cada 32 amostras e ligados por reta: um quinto do custo, mesmo som
      const at = (i) => clamp((i / sr - t0) / (dur - late) * stretch), first = Math.floor(t0 * sr), mul = (i) => 1 + (pitch(clamp(at(i) ** bend)) - 1) * own;
      let e = env(at(first)), m = mul(first), vib = Math.sin(vp);
      const last = Math.min(sum.length, Math.ceil(((dur - late) / stretch + t0) * sr));
      for (let i = first; i < last;) {
        const stop = Math.min((i | 31) + 1, last), n = stop - i, e1 = env(at(stop)), m1 = mul(stop), vib1 = Math.sin(TAU * vf * (stop / sr - t0) + vp);
        if ((i & 63) === 0) drift += (r() - 0.5) * wobble - drift * 0.05;
        r.fill(LUCK, n);
        ph = throat(sum, i, n, ph, f / sr, 1 + drift, e * amp, (e1 - e) * amp / n, m, (m1 - m) / n, vib * 0.012, (vib1 - vib) * 0.012 / n, rough, breath);
        i = stop;
        e = e1; m = m1; vib = vib1;
      }
    }
    const size = (0.9 + r() * 0.22) * tract, lips = mouth(sr), out = sum;
    let gust = 1, goal = 1;
    for (let i = 0; i < sum.length; i += 128) {
      const stop = Math.min(i + 128, sum.length);
      const at = clamp((i / sr - late / 2) / (dur - late)) * (vowels.length - 1), a = Math.floor(at), b = Math.min(a + 1, vowels.length - 1);
      const [va, vb, x] = say ? say(clamp((i / sr - late / 2) / (dur - late))) : [vowels[a], vowels[b], at - a];
      for (let k = 0; k < 3; k++) lips.set(k, lerp(VOWEL[va][k], VOWEL[vb][k], x) * size, q + k * 2);
      if (r() < 0.06) goal = 0.6 + r() * 0.8;
      gust += (goal - gust) * 0.12;
      if (wash) {
        const air = wash * Math.sqrt(mine) * env(clamp(i / sum.length)) * gust;
        r.fill(LUCK, stop - i);
        for (let j = i; j < stop; j++) sum[j] += (LUCK[j - i] * 2 - 1) * air;
      }
      lips.run(sum, i, stop, FGAIN);
    }
    const a = groups > 1 ? (g / (groups - 1)) * Math.PI / 2 : Math.PI / 4;
    mix(L, out, 0, 0.25 + Math.cos(a)); mix(R, out, 0, 0.25 + Math.sin(a));
  }
  return finish([L, R], 0.9);
}

/**
 * Uma voz entoando uma melodia sem palavras. notes: [início, duração, Hz, vogal]; o tom e a boca escorregam de
 * uma nota para a outra, com vibrato só no fim das longas.
 */
export function chant(sr, dur, seed, notes, { tract = 1, breath = 0.1 } = {}) {
  const r = rng(seed), bank = [0, 1, 2].map(() => biquad(sr, 'bp', 500, 6)), v = [...VOWEL[notes[0][3]]];
  let ph = 0, f = notes[0][2] * 0.92, k = 0;
  return finish([gen(sr, dur, (t) => {
    while (k < notes.length - 1 && t >= notes[k + 1][0]) k++;
    const [at, len, hz, key] = notes[k], x = t - at;
    f += (hz - f) / (sr * 0.028);
    for (let i = 0; i < 3; i++) v[i] += (VOWEL[key][i] - v[i]) / (sr * 0.035);
    if ((Math.floor(t * sr) & 63) === 0) for (let i = 0; i < 3; i++) bank[i].set(v[i] * tract, 6 + i * 2);
    const vib = smooth(0.25, 0.5, x) * 0.022 * Math.sin(TAU * 5.4 * t), d = (f * (1 + vib)) / sr, n = r() * 2 - 1;
    ph += d; if (ph >= 1) ph -= 1;
    const e = smooth(0, 0.035, x) * (1 - smooth(len - 0.07, len, x)), y = (saw(ph, d) * (1 - 0.15 * r()) + n * breath * (0.5 + ph)) * e;
    return bank[0](y) * 0.8 + bank[1](y) * 0.8 + bank[2](y) * 0.45;       // meio anasalado, de quem quer ser ouvido longe
  })]);
}

/** Conversa de arquibancada: sílabas soltas, cada um no seu assunto. Laço. */
export function babble(sr, dur, seed, n, { f0 = [105, 235], tract = 1, rest = 3 } = {}) {
  const r = rng(seed), L = buf(sr, dur + 0.6), R = buf(sr, dur + 0.6), keys = ['a', 'e', 'o', 'u', 'i', 'a', 'o'];
  for (let k = 0; k < n; k++) {
    const f = lerp(f0[0], f0[1], r()), amp = 0.35 + r() ** 2 * 0.65, pan = r() * Math.PI / 2, gl = Math.cos(pan), gr = Math.sin(pan), size = (0.9 + r() * 0.25) * tract;
    const lips = mouth(sr);
    let ph = 0, i = Math.floor(r() * sr * 0.8);
    while (i < L.length) {
      const words = 3 + Math.floor(r() * 9), mood = 0.9 + r() * 0.35;
      for (let w = 0; w < words && i < L.length; w++) {
        const len = Math.floor(sr * (0.09 + r() * 0.13)), v = VOWEL[keys[Math.floor(r() * keys.length)]], tone = f * mood * (1.12 - 0.25 * w / words) * (0.95 + r() * 0.12), stress = 0.45 + r() * 0.55;
        for (let b = 0; b < 3; b++) lips.set(b, v[b] * size, 6);
        const hiss = r() < 0.3 ? 0.5 : 0.06, n = Math.min(len, L.length - i), word = TALK.length < len ? new Float32Array(len) : TALK;
        r.fill(word, n);
        ph = syllable(word, n, len, ph, tone / sr, hiss, stress * amp);
        lips.run(word, 0, n, TALKING);
        for (let j = 0; j < n; j++, i++) { L[i] += word[j] * gl; R[i] += word[j] * gr; }
      }
      i += Math.floor(sr * (0.25 + r() * r() * rest));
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
  'uuh-pouca': V((sr) => choir(sr, 1.7, 31, { n: 7, f0: [140, 260], vowels: ['u', 'u'], pitch: uuhPitch, env: hill(0.16, 0.5), late: 0.25, breath: 0.3, groups: 6, q: 4 })),
  'uuh': V((sr) => choir(sr, 2.2, 32, { n: 44, f0: [125, 320], vowels: ['o', 'u', 'u'], pitch: uuhPitch, env: hill(0.18, 0.45), late: 0.42, breath: 0.45, wash: 1.1, groups: 8, q: 3 })),
  'gol-pouca': V((sr) => choir(sr, 2.6, 41, { n: 9, f0: [190, 380], vowels: ['o', 'o', 'o', 'u'], pitch: (p) => 1.05 - 0.2 * smooth(0.6, 1, p), env: hill(0.05, 0.62), late: 0.3, breath: 0.2 })),
  'gol-coro': V((sr) => choir(sr, 3.4, 42, { n: 32, f0: [180, 390], vowels: ['o', 'o', 'o', 'u'], pitch: (p) => 1.05 - 0.2 * smooth(0.6, 1, p), env: hill(0.05, 0.6), late: 0.45, breath: 0.35, wash: 0.9, groups: 6 })),
  'vaia-pouca': V((sr) => choir(sr, 2.4, 51, { n: 7, f0: [110, 190], vowels: ['u', 'u'], pitch: (p) => 1.04 - 0.1 * p, env: hill(0.12, 0.65), late: 0.5, breath: 0.35, groups: 6, q: 4 })),
  'vaia': V((sr) => choir(sr, 3, 52, { n: 44, f0: [95, 240], vowels: ['u', 'o', 'u'], pitch: (p) => 1.04 - 0.14 * p, env: hill(0.15, 0.6), late: 0.8, breath: 0.45, wash: 1.1, groups: 8, q: 3 })),
  'grito-vai': V((sr) => choir(sr, 0.65, 61, { n: 1, groups: 1, f0: [235, 236], vowels: ['a', 'a', 'i'], pitch: (p) => 0.9 + 0.35 * Math.sin(Math.PI * clamp(p)), env: hill(0.1, 0.5), late: 0.01, breath: 0.06 })),
  'grito-e': V((sr) => choir(sr, 0.8, 62, { n: 2, groups: 2, f0: [210, 290], vowels: ['e', 'e'], pitch: (p) => 1.12 - 0.25 * p, env: hill(0.08, 0.5), late: 0.08, breath: 0.06 })),
  'grito-o': V((sr) => choir(sr, 0.55, 63, { n: 1, groups: 1, f0: [190, 191], vowels: ['o', 'u'], pitch: (p) => 1.2 - 0.3 * p, env: hill(0.08, 0.4), late: 0.01, breath: 0.06 })),
  // cenas de corte: o "óóó" que cai de reprovação e o pregão do ambulante (melodia de chamada, sem palavra)
  'ooh': V((sr) => choir(sr, 2.6, 35, { n: 40, f0: [120, 290], vowels: ['o', 'o', 'u'], pitch: (p) => 1.14 - 0.42 * smooth(0.2, 0.95, p), env: hill(0.14, 0.45), late: 0.5, breath: 0.4, wash: 0.9, groups: 8, q: 3.5 })),
  'ooh-pouca': V((sr) => choir(sr, 2.1, 36, { n: 8, f0: [130, 260], vowels: ['o', 'o', 'u'], pitch: (p) => 1.14 - 0.4 * smooth(0.2, 0.95, p), env: hill(0.14, 0.45), late: 0.4, breath: 0.3, groups: 6, q: 4 })),
  'pregao-1': V((sr) => chant(sr, 2.5, 37, [[0.02, 0.2, 262, 'o'], [0.24, 0.2, 262, 'a'], [0.48, 0.72, 392, 'o'], [1.28, 0.18, 349, 'e'], [1.48, 0.92, 294, 'a']])),
  'pregao-2': V((sr) => chant(sr, 2.1, 38, [[0.02, 0.62, 349, 'e'], [0.7, 0.16, 392, 'o'], [0.88, 0.16, 349, 'a'], [1.06, 0.95, 262, 'o']], { tract: 1.06 })),
  // roda antes do jogo: o grupo grita junto duas vezes, sem palavra
  'grito-roda': V((sr) => choir(sr, 1.25, 149, { n: 10, groups: 5, f0: [135, 215], vowels: ['e', 'e', 'o', 'o'], late: 0.05, loose: 0.3, breath: 0.24, q: 4.5, pitch: (p) => (p < 0.42 ? 1.02 : 1.14 - 0.1 * p), env: (p) => smooth(0, 0.05, p) * (1 - smooth(0.26, 0.36, p)) * 0.8 + smooth(0.42, 0.48, p) * (1 - smooth(0.78, 1, p)) })),
  // confusão na arquibancada: todo mundo falando alto ao mesmo tempo, sem pausa
  'tumulto': V((sr) => babble(sr, 7, 95, 22, { f0: [150, 350], rest: 0.7 })),
  'aplauso-pouca': V((sr) => applause(sr, 2.6, 71, 9, (p) => smooth(0, 0.08, p) * (1 - smooth(0.4, 1, p)))),
  'aplauso': V((sr) => applause(sr, 3.2, 72, 90, (p) => smooth(0, 0.12, p) * (1 - smooth(0.4, 1, p)))),
  'palmas-soltas': V((sr) => applause(sr, 3, 73, 3, (p) => 0.55 * smooth(0, 0.1, p) * (1 - smooth(0.6, 1, p)))),
  'palma-pouca': V((sr) => clapTogether(sr, 81, 5)),
  'palma': V((sr) => clapTogether(sr, 82, 40)),
  'assobios-pouca': V((sr) => whistles(sr, 1.8, 91, 2)),
  'assobios': V((sr) => whistles(sr, 2.8, 92, 9)),
};
