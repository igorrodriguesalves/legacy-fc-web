// Ferramentas de síntese em JavaScript puro: tudo vira Float32Array uma vez e depois só toca.
// Sem nós de áudio aqui; por isso o resultado é idêntico em AudioContext e OfflineAudioContext.

export const TAU = Math.PI * 2;

/** Aleatório com semente: o mesmo som sai igual em toda execução. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedOf = (text) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };

export const buf = (sr, dur) => new Float32Array(Math.ceil(sr * dur));

/** Gera um som amostra a amostra: fn(t) devolve o valor no instante t. */
export function gen(sr, dur, fn) {
  const out = buf(sr, dur);
  for (let i = 0; i < out.length; i++) out[i] = fn(i / sr);
  return out;
}

/** Biquad (fórmulas RBJ). type: 'lp' | 'hp' | 'bp'. f.set(freq, q) muda em voo. */
export function biquad(sr, type, freq, q = 0.707) {
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const f = (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
  f.set = (fr, qq = q) => {
    const w = TAU * Math.min(fr, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * qq), n = 1 + al;
    if (type === 'lp') { b1 = (1 - c) / n; b0 = b2 = b1 / 2; }
    else if (type === 'hp') { b1 = -(1 + c) / n; b0 = b2 = -b1 / 2; }
    else { b0 = al / n; b1 = 0; b2 = -b0; }
    a1 = (-2 * c) / n; a2 = (1 - al) / n;
  };
  f.set(freq, q);
  return f;
}

export function filter(data, f) { for (let i = 0; i < data.length; i++) data[i] = f(data[i]); return data; }

export function mix(dst, src, at = 0, gain = 1) {
  const n = Math.min(src.length, dst.length - at);
  for (let i = Math.max(0, -at); i < n; i++) dst[at + i] += src[i] * gain;
  return dst;
}

/** Leva o pico de todos os canais para `peak` e tira cliques das pontas. */
export function finish(channels, peak = 0.9, fade = 64) {
  let m = 1e-9;
  for (const c of channels) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > m) m = v; }
  const g = peak / m;
  for (const c of channels) {
    for (let i = 0; i < c.length; i++) c[i] *= g;
    for (let i = 0; i < fade && i < c.length; i++) c[c.length - 1 - i] *= i / fade;
  }
  return channels;
}

/** Dobra a sobra do fim sobre o começo: o resultado roda em laço sem emenda. */
export function loopify(data, sr, over = 0.6) {
  const x = Math.floor(sr * over), L = data.length - x, out = data.slice(0, L);
  for (let i = 0; i < x; i++) { const a = (i / x) * Math.PI / 2; out[i] = data[i] * Math.sin(a) + data[L + i] * Math.cos(a); }
  return out;
}

/** Soma `n` execuções da mesma peça com atraso e afinação de gente de verdade; devolve estéreo. */
export function ensemble(sr, n, seed, make, { jitter = 0.009, spread = 0.7 } = {}) {
  const r = rng(seed), parts = [];
  for (let k = 0; k < n; k++) parts.push([make(rng(seed + k * 101), k), n > 1 ? r() * jitter : 0, n > 1 ? (k / (n - 1) - 0.5) * 2 * spread : 0]);
  const len = Math.max(...parts.map(([d, t]) => d.length + Math.ceil(t * sr)));
  const L = new Float32Array(len), R = new Float32Array(len);
  for (const [d, t, p] of parts) {
    const at = Math.floor(t * sr), a = (p + 1) * Math.PI / 4;
    mix(L, d, at, Math.cos(a)); mix(R, d, at, Math.sin(a));
  }
  return [L, R];
}
