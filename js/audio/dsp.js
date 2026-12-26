// Ferramentas de síntese em JavaScript puro: tudo vira Float32Array uma vez e depois só toca.
// Sem nós de áudio aqui; por isso o resultado é idêntico em AudioContext e OfflineAudioContext.

export const TAU = Math.PI * 2;
/** Segundos de antecedência com que bateria e música são agendadas. */
export const LOOKAHEAD = 0.28;

/** Aleatório com semente: o mesmo som sai igual em toda execução. */
export function rng(seed = 1) {
  const s = new Int32Array(1);             // estado em array tipado: variável solta viraria lixo a cada amostra
  s[0] = seed;
  const r = () => {
    const a = s[0] = s[0] + 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.fill = (out, n = out.length) => {      // n sorteios de uma vez, na mesma ordem, sem chamada por amostra
    let a = s[0];
    for (let i = 0; i < n; i++) {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    s[0] = a;
    return out;
  };
  return r;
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

/**
 * Soma de modos que decaem: [Hz, força, segundos até cair a 37%, fase em voltas]. É o corpo de madeira, metal e sino.
 * Cada modo é um ressonador de duas multiplicações, dezenas de vezes mais barato que seno vezes exponencial.
 */
export function modes(sr, dur, list, attack = 0.0006) {
  const out = buf(sr, dur), n = out.length;
  for (const [f, a, d, ph = 0] of list) {
    if (f >= sr * 0.48 || !a) continue;
    const w = TAU * f / sr, k = Math.exp(-1 / (d * sr)), c = 2 * k * Math.cos(w), k2 = k * k, end = Math.min(n, Math.ceil(d * sr * 10));
    let y2 = a * Math.sin(TAU * ph - w) / k, y1 = a * Math.sin(TAU * ph);      // y[-1] e y[0]
    for (let i = 0; i < end; i++) { out[i] += y1; const y = c * y1 - k2 * y2; y2 = y1; y1 = y; }
  }
  for (let i = 0, m = Math.min(n, attack * sr); i < m; i++) out[i] *= i / m;
  return out;
}

/** Biquad (fórmulas RBJ). type: 'lp' | 'hp' | 'bp'. f.set(freq, q) muda em voo. */
export function biquad(sr, type, freq, q = 0.707) {
  const z = new Float64Array(9);           // b0 b1 b2 a1 a2 x1 x2 y1 y2
  const f = (x) => {
    const y = z[0] * x + z[1] * z[5] + z[2] * z[6] - z[3] * z[7] - z[4] * z[8];
    z[6] = z[5]; z[5] = x; z[8] = z[7]; z[7] = y;
    return y;
  };
  f.set = (fr, qq = q) => {
    const w = TAU * Math.min(fr, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * qq), n = 1 + al;
    if (type === 'lp') { z[1] = (1 - c) / n; z[0] = z[2] = z[1] / 2; }
    else if (type === 'hp') { z[1] = -(1 + c) / n; z[0] = z[2] = -z[1] / 2; }
    else { z[0] = al / n; z[1] = 0; z[2] = -z[0]; }
    z[3] = (-2 * c) / n; z[4] = (1 - al) / n;
  };
  f.set(freq, q);
  return f;
}

/** Três passa-faixas em paralelo (a boca): data de `from` até `to`, no próprio lugar ou somando em dois canais. */
export function mouth(sr) {
  const c = new Float64Array(9), z = new Float64Array(12);      // por formante: b0, a1, a2 | x1, x2, y1, y2
  return {
    set(k, freq, q) {
      const w = TAU * Math.min(freq, sr * 0.47) / sr, al = Math.sin(w) / (2 * q), n = 1 + al;
      c[k * 3] = al / n; c[k * 3 + 1] = (-2 * Math.cos(w)) / n; c[k * 3 + 2] = (1 - al) / n;
    },
    run(data, from, to, gains, out = data) {
      for (let k = 0; k < 3; k++) MOUTH[k] = gains[k];
      const [g0, g1, g2] = MOUTH, [a, a1, a2, b, b1, b2, d, d1, d2] = c;
      let [p1, p2, u1, u2, , , v1, v2, , , w1, w2] = z;
      for (let i = from; i < to; i++) {
        const x = data[i], dx = x - p2;
        const u = a * dx - a1 * u1 - a2 * u2, v = b * dx - b1 * v1 - b2 * v2, w = d * dx - d1 * w1 - d2 * w2;
        p2 = p1; p1 = x; u2 = u1; u1 = u; v2 = v1; v1 = v; w2 = w1; w1 = w;
        out[i] = u * g0 + v * g1 + w * g2;
      }
      z[0] = p1; z[1] = p2; z[2] = u1; z[3] = u2; z[6] = v1; z[7] = v2; z[10] = w1; z[11] = w2;
    },
  };
}
const MOUTH = new Float64Array(3);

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
    for (let i = 0, n = Math.min(12, fade); i < n; i++) c[i] *= i / n;                  // 0,3 ms de entrada: ataque seco, sem degrau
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

/** Peso K da ITU-R BS.1770, para qualquer taxa: o quanto o ouvido percebe em cada faixa. */
function kWeight(sr) {
  const shelf = () => {
    const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan(Math.PI * f0 / sr), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  };
  const high = () => { const f0 = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan(Math.PI * f0 / sr), a0 = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; };
  return [shelf(), high()];
}
/** Energia com peso K em blocos de 10 ms, somando os canais. Som de um canal conta duas vezes: sai nos dois lados. */
export function kBlocks(channels, sr) {
  const step = Math.round(sr / 100), n = Math.ceil(channels[0].length / step), out = new Float64Array(n), [A, B] = kWeight(sr);
  for (const d of channels) {
    let x1 = 0, x2 = 0, u1 = 0, u2 = 0, v1 = 0, v2 = 0;
    for (let b = 0, i = 0; b < n; b++) {
      let e = 0;
      for (const end = Math.min(d.length, i + step); i < end; i++) {
        const x = d[i], u = A[0] * x + A[1] * x1 + A[2] * x2 - A[3] * u1 - A[4] * u2, v = u - 2 * u1 + u2 - B[3] * v1 - B[4] * v2;
        x2 = x1; x1 = x; u2 = u1; u1 = u; v2 = v1; v1 = v;
        e += v * v;
      }
      out[b] += (e / step) * (channels.length === 1 ? 2 : 1);
    }
  }
  return out;
}
/** Maior volume percebido numa janela de `win` segundos, em LUFS (0,1 para toques, 0,4 para o resto). */
export function loudest(blocks, win) {
  const w = Math.max(1, Math.round(win * 100));
  let sum = 0, top = 0;
  for (let i = 0; i < blocks.length + w; i++) { sum += (blocks[i] || 0) - (i >= w ? blocks[i - w] || 0 : 0); if (sum > top) top = sum; }
  return -0.691 + 10 * Math.log10(top / w + 1e-12);
}
