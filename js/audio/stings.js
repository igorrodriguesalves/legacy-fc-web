// Vinhetas: uma charanga de arquibancada (trompetes, trombones, caixa, surdo e prato) tocando motivos originais em Ré.
// O motivo da casa é Lá, Ré, Mi, Fá sustenido no balanço 3+1+2: vitória e acesso resolvem nele; derrota e empate ficam
// no ar, em aberto, pedindo a próxima rodada.
import { TAU, rng, gen, buf, biquad, mix, finish, lerp, smooth, modes } from './dsp.js';
import { surdo, caixa, tamborim } from './drums.js';
import { pluck } from './prizes.js';

export const STING_RATE = 32000;
const STEP = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
export const hz = (name) => { const [, n, o] = /^([A-G][#b]?)(\d)$/.exec(name); return 440 * 2 ** ((STEP[n] - 9) / 12 + (Number(o) - 4)); };

export const KIND = {
  trompete: { low: 1100, top: 5200, stay: 3200, bump: 1350, breath: 0.05, attack: 0.024, players: 2 },
  trombone: { low: 520, top: 3000, stay: 1700, bump: 680, breath: 0.04, attack: 0.034, players: 2 },
};
/** Um sopro: dente de serra que abre o filtro no ataque, escorrega até a nota e só treme no fim das longas. */
export function horn(sr, seed, f, dur, vel, k) {
  const r = rng(seed), tail = 0.07, out = buf(sr, dur + tail), bend = 1 + (r() - 0.5) * 0.011, vf = 4.8 + r() * 0.9, luck = new Float32Array(out.length);
  r.fill(luck);
  let ph = r(), s1 = 0, s2 = 0, b1 = 0, b2 = 0, g = 0.2, d = 0;
  const short = dur < 0.16, bw = TAU * k.bump / sr, bk = 2 * Math.sin(bw / 2);
  for (let i = 0; i < out.length; i++) {
    if ((i & 15) === 0) {
      const t = i / sr, open = Math.min(1, t / k.attack) * (short ? Math.exp(-Math.max(0, t - 0.03) / 0.09) : lerp(k.stay / k.top, 1, Math.exp(-Math.max(0, t - 0.03) / 0.11)));
      g = 2 * Math.sin(Math.PI * Math.min(0.16, (k.low + (k.top * (0.55 + 0.45 * vel) - k.low) * open) / sr));
      const vib = dur > 0.3 ? smooth(0.22, 0.5, t) * 0.0075 * Math.sin(TAU * vf * t) : 0;
      d = f * bend * (1 - 0.045 * Math.exp(-t / 0.016)) * (1 + vib) / sr;
    }
    ph += d; if (ph >= 1) ph -= 1;
    let v = 2 * ph - 1;
    if (ph < d) { const x = ph / d; v -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; v -= x * x + x + x + 1; }
    v += (luck[i] * 2 - 1) * k.breath;
    s1 += g * (v - s1 - 0.9 * s2); s2 += g * s1;              // passa-baixa de dois polos
    b1 += bk * (s2 - b1 * 0.55 - b2); b2 += bk * b1;          // campana: realce fixo do instrumento
    out[i] = s2 + b1 * 0.32;
  }
  for (let i = 0; i < out.length; i++) {
    const t = i / sr, env = smooth(0, k.attack, t) * lerp(0.78, 1, Math.exp(-t / 0.13)) * (1 - smooth(dur - 0.012, dur + tail, t));
    out[i] = Math.tanh(out[i] * 1.5) * env * vel;
  }
  return out;
}
/** Prato: chiado largo com um fundo de metal. */
function crash(sr, seed, ring) {
  const r = rng(seed), hp = biquad(sr, 'hp', 2600), lp = biquad(sr, 'lp', 9500), out = gen(sr, ring * 3.2, (t) => lp(hp(r() * 2 - 1)) * (Math.exp(-t / ring) * 0.55 + Math.exp(-t / 0.03) * 0.5) * Math.min(1, t * 900));
  return mix(out, modes(sr, ring * 3, [[2130, 0.05, ring], [2987, 0.05, ring * 0.8], [3790, 0.04, ring * 0.7], [5210, 0.03, ring * 0.5]], 0.002));
}

/** Ar de ginásio: quatro atrasos realimentados e escurecidos por lado. Curto, para não embolar. */
function hall(L, R, sr, wet, time) {
  const n = L.length, outs = [L, R].map((dry, side) => {
    const sum = new Float32Array(n);
    for (const ms of [31.7, 37.9, 43.1, 47.3]) {
      const D = Math.floor(sr * (ms + side * 1.9) / 1000), fb = 10 ** (-3 * (D / sr) / time), line = new Float32Array(D);
      let k = 0, lp = 0;
      for (let i = 0; i < n; i++) { const y = line[k]; lp += (y - lp) * 0.42; line[k] = dry[i] + lp * fb; sum[i] += y; if (++k === D) k = 0; }
    }
    return sum;
  });
  for (let i = 0; i < n; i++) { L[i] += outs[0][i] * wet; R[i] += outs[1][i] * wet; }
}

/**
 * Monta a peça. parts: { trompete | trombone: [[passo, duração em passos, 'F#5+D5', força]], caixa: [[passo, força]],
 * surdo: [[passo, força, voz]], tamborim, prato: [[passo, força, cauda]], cavaco: [[passo, 'D5', força]] }.
 */
export function band(sr, seed, { bpm, steps, tail = 0.7, wet = 0.16, time = 0.9, dark = 0 }, parts) {
  const s = 15 / bpm, dur = steps * s + tail, L = buf(sr, dur), R = buf(sr, dur), r = rng(seed);
  const put = (d, t, v, pan) => { const i = Math.max(0, Math.floor(t * sr)), a = (pan + 1) * Math.PI / 4; mix(L, d, i, v * Math.cos(a)); mix(R, d, i, v * Math.sin(a)); };
  let id = seed;
  for (const [inst, k] of Object.entries(KIND)) for (const [at, len, chord, vel = 0.9] of parts[inst] || []) {
    const notes = chord.split('+');
    notes.forEach((n, v) => { for (let p = 0; p < k.players; p++) put(horn(sr, ++id, hz(n), len * s * 0.9, vel, k), at * s + r() * 0.011, 0.34 / Math.sqrt(notes.length), (inst === 'trompete' ? -0.42 : 0.38) + (p - 0.5) * 0.26 + v * 0.1); });
  }
  const hits = { caixa: [0, 1].map((i) => caixa(sr, rng(seed + 60 + i))), tamborim: [tamborim(sr, rng(seed + 64))], surdo: [surdo(sr, 73.4, rng(seed + 66)), surdo(sr, 110, rng(seed + 67))] };
  for (const [at, v] of parts.caixa || []) put(hits.caixa[Math.round(at) & 1], at * s + r() * 0.004, 0.38 * v, 0.06);
  for (const [at, v] of parts.tamborim || []) put(hits.tamborim[0], at * s + r() * 0.004, 0.3 * v, 0.3);
  for (const [at, v, voice = 0] of parts.surdo || []) put(hits.surdo[voice], at * s, 0.36 * v, -0.04);
  for (const [at, v, ring = 0.45] of parts.prato || []) put(crash(sr, seed + 70 + Math.round(at), ring), at * s, 0.36 * v, 0.14);
  for (const [at, n, v] of parts.cavaco || []) n.split('+').forEach((x, i) => put(pluck(sr, ++id, hz(x), 1), at * s + i * 0.013, 0.5 * v, -0.15 + i * 0.12));
  if (dark) for (const c of [L, R]) { const lp = biquad(sr, 'lp', dark); for (let i = 0; i < c.length; i++) c[i] = lp(c[i]); }
  hall(L, R, sr, wet, time);
  const end = Math.floor(sr * Math.min(0.4, tail * 0.7));
  for (const c of [L, R]) for (let i = 0; i < end; i++) c[c.length - 1 - i] *= smooth(0, 1, i / end);
  return finish([L, R], 0.9);
}

/** Rufo em fusas de `a` até `b`, crescendo. */
const roll = (a, b, v0, v1) => Array.from({ length: Math.round((b - a) * 2) }, (_, i, l = (b - a) * 2) => [a + i / 2, lerp(v0, v1, (i / l) ** 1.4)]);
const beat = (from, bars) => Array.from({ length: bars }, (_, b) => [[from + b * 8, 0.8, 1], [from + b * 8 + 4, 1]]).flat();
const samba = (from, bars) => Array.from({ length: bars * 8 }, (_, i) => [from + i, [0.75, 0.28, 0.35, 0.8, 0.3, 0.3, 0.85, 0.32][i % 8] * 0.8]);
/** O motivo da casa, em terças, a partir do passo t. up: sobe meia oitava de cada vez pela letra das notas. */
const motif = (t, a = 'A4+F#4', b = 'D5+A4', c = 'E5+B4', d = 'F#5+D5', len = 3.6) => [[t, 2.6, a, 0.85], [t + 3, 1, b, 0.85], [t + 4, 1.7, c, 0.9], [t + 6, len, d, 1]];

const S = (fn) => { fn.rate = STING_RATE; return fn; };
export const STING_RECIPES = {
  // gol a favor: rufo, o motivo inteiro e três golpes. Entra por cima da torcida
  'vinheta-gol': S((sr) => band(sr, 701, { bpm: 156, steps: 21, tail: 0.75, wet: 0.2 }, {
    trompete: [...motif(3, 'A4+F#4', 'D5+A4', 'E5+B4', 'F#5+D5', 1.6), [11, 1, 'A5+F#5', 1], [13, 1, 'F#5+D5', 0.95], [15, 5.2, 'A5+F#5+D5', 1]],
    trombone: [[3, 2.6, 'D3+A3', 0.9], [6, 2.6, 'G3+B3', 0.85], [9, 1.6, 'D3+A3', 0.9], [11, 1, 'A3+E4', 0.9], [13, 1, 'A3+E4', 0.9], [15, 5.2, 'D3+A3+F#4', 1]],
    caixa: [...roll(0, 3, 0.35, 1), ...samba(3, 1), [11, 1], [13, 1], [15, 1], ...roll(16, 19, 0.7, 0.2)], surdo: [[3, 1], [7, 0.8, 1], [11, 0.9], [13, 0.9, 1], [15, 1.1]], prato: [[3, 0.7], [15, 1, 0.6]],
  })),
  // gol contra: o bumbo murcha e os trombones descem. Curta: ninguém quer ouvir isso duas vezes
  'vinheta-gol-contra': S((sr) => band(sr, 711, { bpm: 120, steps: 9, tail: 0.7, wet: 0.2, dark: 3200 }, {
    trombone: [[0, 1.6, 'F4+D4', 0.8], [2, 1.6, 'E4+C#4', 0.7], [4, 4.6, 'D4+Bb3', 0.75]], surdo: [[0, 0.9, 1], [4, 1]],
  })),
  // três vitórias: a mesma casa, frases diferentes, para a décima rodada não soar igual à primeira
  'vinheta-vitoria-1': S((sr) => band(sr, 721, { bpm: 144, steps: 25, tail: 0.9 }, {
    trompete: [...motif(0), [10, 1, 'F#5+D5', 0.85], [11, 1.6, 'E5+C#5', 0.85], [13, 1, 'D5+B4', 0.8], [14, 2.6, 'E5+C#5', 0.9], [17, 1, 'E5+C#5', 0.9], [18, 6.4, 'F#5+D5+A4', 1]],
    trombone: [[0, 2.6, 'D3+A3', 0.8], [3, 2.6, 'G3+B3', 0.8], [6, 3.6, 'D3+A3', 0.85], [10, 3, 'B3+F#3', 0.8], [14, 3.6, 'A3+E3', 0.85], [18, 6.4, 'D3+A3+D4', 0.95]],
    caixa: [...samba(0, 2), ...roll(16, 18, 0.5, 1), [18, 1]], surdo: [...beat(0, 2), [18, 1.1]], prato: [[0, 0.5], [18, 0.9, 0.55]], tamborim: [[6, 0.8], [8, 0.7], [9, 0.8], [11, 0.8]],
  })),
  'vinheta-vitoria-2': S((sr) => band(sr, 731, { bpm: 144, steps: 25, tail: 0.9 }, {
    trombone: [[0, 1, 'D4+A3', 0.9], [2, 1, 'D4+A3', 0.8], [3, 1.7, 'F#4+D4', 0.9], [6, 2, 'A4+D4', 0.95], [10, 3, 'G3+D4', 0.8], [14, 3.6, 'A3+E4', 0.85], [18, 6.4, 'D3+A3+D4', 0.95]],
    trompete: [[8, 1, 'B4+G4', 0.85], [10, 1, 'D5+B4', 0.85], [11, 2.4, 'E5+B4', 0.9], [14, 1, 'E5+C#5', 0.85], [15, 1, 'F#5+D5', 0.85], [16, 1.7, 'G5+E5', 0.95], [18, 6.4, 'F#5+D5+A4', 1]],
    caixa: [...samba(0, 2), ...roll(16, 18, 0.5, 1), [18, 1]], surdo: [...beat(0, 2), [18, 1.1]], prato: [[18, 0.9, 0.55]], tamborim: [[0, 0.8], [3, 0.8], [6, 0.8], [8, 0.8]],
  })),
  'vinheta-vitoria-3': S((sr) => band(sr, 741, { bpm: 150, steps: 23, tail: 0.9 }, {
    trompete: [[0, 1, 'D5+A4', 0.9], [3, 1, 'D5+A4', 0.9], [6, 1.6, 'E5+B4', 0.95], [9, 0.9, 'A4', 0.75], [10, 0.9, 'B4', 0.8], [11, 0.9, 'D5', 0.85], [12, 0.9, 'E5', 0.9], [13, 2.6, 'F#5+D5', 1], [16, 6.4, 'A5+F#5+D5', 1]],
    trombone: [[0, 1, 'D3+A3', 0.9], [3, 1, 'D3+A3', 0.9], [6, 1.6, 'G3+B3', 0.9], [9, 3.6, 'A3+E3', 0.8], [13, 2.6, 'B3+F#3', 0.85], [16, 6.4, 'D3+A3+D4', 0.95]],
    caixa: [[0, 1], [3, 1], [6, 1], ...roll(9, 13, 0.3, 0.9), [13, 1], [16, 1]], surdo: [[0, 1], [3, 0.9, 1], [6, 1], [13, 0.9, 1], [16, 1.1]], prato: [[0, 0.5], [16, 0.9, 0.55]],
  })),
  // derrota: desce e para no quinto grau, sem fechar. Semana que vem tem mais
  'vinheta-derrota-1': S((sr) => band(sr, 751, { bpm: 96, steps: 15, tail: 0.9, wet: 0.2, dark: 3800 }, {
    trombone: [[0, 2.6, 'D4+F3', 0.75], [3, 1, 'C4+E3', 0.65], [4, 3.4, 'Bb3+D3', 0.75], [8, 6.4, 'A3+E3', 0.7]],
    trompete: [[0, 2.6, 'D5', 0.42], [3, 1, 'C5', 0.38], [4, 3.4, 'Bb4', 0.42], [8, 6.4, 'A4', 0.38]], surdo: [[0, 0.8], [4, 0.6, 1], [8, 0.8]], caixa: [[7, 0.2], [7.5, 0.26]],
  })),
  'vinheta-derrota-2': S((sr) => band(sr, 761, { bpm: 96, steps: 15, tail: 0.9, wet: 0.2, dark: 3800 }, {
    trombone: [[0, 1.7, 'A3+F3', 0.7], [2, 1.7, 'A3+F3', 0.65], [4, 3.4, 'G3+D3', 0.75], [8, 6.4, 'A3+C#3', 0.7]],
    trompete: [[0, 1.7, 'A4', 0.4], [2, 1.7, 'A4', 0.36], [4, 3.4, 'G4', 0.42], [8, 6.4, 'E4', 0.38]], surdo: [[0, 0.8], [4, 0.6, 1], [8, 0.8]], caixa: [[7, 0.2], [7.5, 0.26]],
  })),
  // empate: o motivo para no Mi e fica esperando
  'vinheta-empate': S((sr) => band(sr, 771, { bpm: 132, steps: 15, tail: 0.8, wet: 0.17 }, {
    trompete: [[0, 2.6, 'A4+E4', 0.75], [3, 1, 'D5+A4', 0.75], [4, 1.7, 'E5+B4', 0.8], [8, 1, 'D5+A4', 0.7], [9, 5.4, 'E5+B4', 0.8]], trombone: [[0, 3.6, 'D3+A3', 0.7], [4, 3.6, 'G3+B3', 0.7], [9, 5.4, 'A3+E3', 0.75]],
    tamborim: [[0, 0.8], [2, 0.7], [4, 0.8], [6, 0.8], [7, 0.9], [9, 0.8], [11, 0.7], [12, 0.7]], surdo: [[0, 0.7, 1], [4, 0.8], [9, 0.9]],
  })),
  // acesso: rufo, motivo, motivo um tom acima e a chegada
  'vinheta-acesso': S((sr) => band(sr, 781, { bpm: 144, steps: 41, tail: 1.2, wet: 0.2, time: 1.2 }, {
    trompete: [...motif(8), ...motif(18, 'B4+G4', 'E5+B4', 'F#5+D5', 'G5+E5', 3.6), [28, 1, 'G5+E5', 0.95], [29, 1, 'F#5+D5', 0.9], [30, 1.8, 'E5+C#5', 0.95], [32, 8.4, 'A5+F#5+D5', 1]],
    trombone: [[8, 2.6, 'D3+A3', 0.85], [11, 2.6, 'G3+B3', 0.8], [14, 3.6, 'D3+A3', 0.9], [18, 2.6, 'E3+B3', 0.85], [21, 2.6, 'A3+C#4', 0.8], [24, 3.6, 'E3+B3', 0.9], [28, 3.6, 'A3+E3+C#4', 0.95], [32, 8.4, 'D3+A3+F#4', 1]],
    caixa: [...roll(0, 8, 0.2, 1), ...samba(8, 2), ...samba(24, 0.5), ...roll(28, 32, 0.4, 1), [32, 1]], surdo: [[8, 1], ...beat(12, 2), [28, 0.9, 1], [32, 1.2]], prato: [[8, 0.7], [18, 0.5], [32, 1, 0.9]], tamborim: [[14, 0.8], [16, 0.7], [17, 0.8], [24, 0.8], [26, 0.8]],
  })),
  // título: a charanga inteira, duas frases e o acorde aberto
  'vinheta-titulo': S((sr) => band(sr, 791, { bpm: 144, steps: 65, tail: 1.6, wet: 0.22, time: 1.4 }, {
    trompete: [...motif(8), [18, 1, 'F#5+D5', 0.85], [19, 1.7, 'E5+C#5', 0.85], [21, 1, 'D5+B4', 0.8], [22, 3.4, 'E5+C#5', 0.9], ...motif(26, 'A4+F#4', 'D5+A4', 'E5+B4', 'A5+F#5', 3.6), [36, 1, 'B5+G5', 0.95], [37, 1.7, 'A5+F#5', 0.95], [39, 1, 'G5+E5', 0.9], [40, 1.8, 'F#5+D5', 0.95],
      [42, 1, 'A4+E4', 0.85], [43, 1, 'B4+G4', 0.85], [44, 1, 'D5+A4', 0.9], [45, 1, 'E5+B4', 0.95], [46, 1, 'F#5+D5', 1], [48, 1, 'F#5+D5', 1], [50, 14, 'A5+F#5+D5', 1]],
    trombone: [[8, 2.6, 'D3+A3', 0.85], [11, 2.6, 'G3+B3', 0.8], [14, 3.6, 'D3+A3', 0.9], [18, 3.6, 'B3+F#3', 0.8], [22, 3.6, 'A3+E3', 0.85], [26, 2.6, 'D3+A3', 0.85], [29, 2.6, 'G3+B3', 0.8], [32, 3.6, 'D3+A3+D4', 0.9], [36, 3.6, 'G3+D4', 0.9], [40, 1.8, 'B3+F#3', 0.85], [42, 3.8, 'A3+E3+C#4', 0.9], [46, 1, 'D3+A3', 1], [48, 1, 'D3+A3', 1], [50, 14, 'D3+A3+F#4', 1]],
    caixa: [...roll(0, 8, 0.2, 1), ...samba(8, 4), ...roll(40, 46, 0.3, 1), [46, 1], [48, 1], [50, 1], ...roll(52, 60, 0.7, 0.15)], surdo: [[8, 1], ...beat(12, 3), [36, 0.9, 1], [40, 1], [46, 1], [48, 0.9, 1], [50, 1.2], [54, 0.8, 1], [58, 0.9]],
    prato: [[8, 0.7], [26, 0.6], [46, 0.6, 0.3], [50, 1, 1.1]], tamborim: [[14, 0.8], [16, 0.7], [17, 0.8], [22, 0.8], [24, 0.8], [32, 0.8], [34, 0.7], [35, 0.8], [38, 0.8], [40, 0.8]],
  })),
  // o estádio sobe de nível: a charanga inaugura a casa
  'vinheta-casa': S((sr) => band(sr, 807, { bpm: 138, steps: 29, tail: 1.1, wet: 0.24, time: 1.3 }, {
    trompete: [...motif(4), [14, 1, 'F#5+D5', 0.85], [15, 1, 'G5+E5', 0.9], [16, 1.8, 'E5+C#5', 0.9], [19, 1, 'E5+C#5', 0.9], [20, 8.4, 'F#5+D5+A4', 1]],
    trombone: [[4, 2.6, 'D3+A3', 0.85], [7, 2.6, 'G3+B3', 0.8], [10, 3.6, 'B3+F#3', 0.85], [14, 1.8, 'G3+D4', 0.85], [16, 3.6, 'A3+E3+C#4', 0.9], [20, 8.4, 'D3+A3+F#4', 1]],
    caixa: [...roll(0, 4, 0.3, 1), ...samba(4, 1.5), ...roll(17, 20, 0.4, 1), [20, 1]], surdo: [[4, 1], ...beat(8, 1), [16, 0.9, 1], [20, 1.2]], prato: [[4, 0.6], [20, 1, 0.8]], tamborim: [[10, 0.8], [12, 0.7], [13, 0.8]],
  })),
  // queda: surdo de enterro e os trombones em menor. Sem deboche
  'vinheta-queda': S((sr) => band(sr, 801, { bpm: 72, steps: 19, tail: 1.3, wet: 0.26, time: 1.5, dark: 3000 }, {
    trombone: [[0, 3.6, 'D4+A3', 0.7], [4, 3.6, 'C4+F3', 0.7], [8, 3.6, 'Bb3+D3', 0.7], [12, 6.4, 'A3+D3+F3', 0.65]],
    trompete: [[0, 3.6, 'D5', 0.4], [4, 3.6, 'C5', 0.4], [8, 3.6, 'Bb4', 0.4], [12, 6.4, 'A4+F4', 0.36]], surdo: [[0, 0.8], [4, 0.7], [8, 0.8], [12, 0.9], [16, 0.5]],
  })),
  // fim de temporada no meio da tabela: cavaquinho sozinho, conversa de fim de ano
  'vinheta-temporada': S((sr) => band(sr, 811, { bpm: 108, steps: 17, tail: 1, wet: 0.14 }, {
    cavaco: [[0, 'A4', 0.8], [3, 'D5', 0.8], [4, 'E5', 0.8], [6, 'F#5+D5+A4', 0.95], [9, 'E5', 0.7], [10, 'D5', 0.7], [12, 'D5+A4+F#4', 0.9]], tamborim: [[0, 0.5], [3, 0.5], [6, 0.55], [8, 0.45], [10, 0.5], [12, 0.5]], surdo: [[4, 0.5], [12, 0.6]],
  })),
  // rufar antes de revelar: cresce e para no ar; o golpe vem depois, junto com o resultado
  'rufar': S((sr) => band(sr, 821, { bpm: 120, steps: 9, tail: 0.3, wet: 0.1, time: 0.6 }, { caixa: roll(0, 9, 0.18, 1) })),
  'rufar-curto': S((sr) => band(sr, 823, { bpm: 120, steps: 4, tail: 0.2, wet: 0.1, time: 0.6 }, { caixa: roll(0, 4, 0.25, 1) })),
  'golpe': S((sr) => band(sr, 825, { bpm: 120, steps: 1, tail: 1.3, wet: 0.16 }, { caixa: [[0, 1]], surdo: [[0, 1.1]], prato: [[0, 0.8, 0.4]] })),
};
