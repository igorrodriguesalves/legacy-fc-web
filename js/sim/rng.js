// Gerador sfc32 com estado em JSON puro ({ a, b, c, d }).
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function createRng(seed) {
  const n = hashString(String(seed));
  const rng = { a: n, b: n ^ 0x9e3779b9, c: 0x243f6a88, d: 1 };
  for (let i = 0; i < 15; i++) random(rng);
  return rng;
}

export function random(rng) {
  const a = rng.a | 0;
  const b = rng.b | 0;
  const c = rng.c | 0;
  const t = (((a + b) | 0) + rng.d) | 0;
  rng.d = (rng.d + 1) | 0;
  rng.a = b ^ (b >>> 9);
  rng.b = (c + (c << 3)) | 0;
  rng.c = (((c << 21) | (c >>> 11)) + t) | 0;
  return (t >>> 0) / 4294967296;
}

export const chance = (rng, p) => random(rng) < p;
export const range = (rng, min, max) => min + random(rng) * (max - min);
export const int = (rng, min, max) => min + Math.floor(random(rng) * (max - min + 1));
export const pick = (rng, list) => list[Math.floor(random(rng) * list.length)];

// Soma de 4 uniformes: perto da normal, com cauda limitada.
export function gauss(rng, mean = 0, sd = 1) {
  const s = random(rng) + random(rng) + random(rng) + random(rng) - 2;
  return mean + s * 1.732 * sd;
}

export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function weighted(rng, list, weightOf) {
  let total = 0;
  for (const item of list) total += weightOf(item);
  let r = random(rng) * total;
  for (const item of list) {
    r -= weightOf(item);
    if (r < 0) return item;
  }
  return list[list.length - 1];
}
