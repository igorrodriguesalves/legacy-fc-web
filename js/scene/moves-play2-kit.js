// Ferramentas do Repertório 2 (moves-play2-*.js): poses de partida, braços prontos e caminhos que emendam com a corrida.
// O formato das fichas é o de moves-play-kit.js (de onde vêm os montadores T, B, RL, LL, AR, A2, LH, RH, HH e P). Nada aqui toca no motor.
import { _, T, B, AR, A2, RH, on, P, REST, cl, lerp, sm } from './moves-play-kit.js';

/** Em pé, pés no chão, braços soltos: começo e fim de quase todo gesto parado. */
export const STAND = P(REST, on, { gnd: 0 });
/** Fim de gesto: volta ao repouso olhando um pouco para cima (para o lance). */
export const END = P(REST, on, T(4, 0, 0, -6, 0, 0));

// ---- Braços prontos (graus: ombro à frente, abre, cotovelo). `side`: 'L' ou 'R' ----
const arm = (side, s, o, e, w, q) => { const r = { [side + 's']: s, [side + 'o']: o, [side + 'e']: e }; if (w !== undefined) r[side + 'w'] = w; if (q !== undefined) r[side + 'q'] = q; return r; };
/** Braço reto no alto. */
export const UP = (side, lean = 0) => arm(side, 172 - lean, 8, 3, 0, 0);
/** Braço esticado para a frente; `deg` acima (+) ou abaixo (-) da horizontal. */
export const FWD = (side, deg = 0, open = 6) => arm(side, 88 + deg, open, 3, 0, 0);
/** Braço esticado para o lado; `deg` acima (+) ou abaixo (-) da horizontal. */
export const OUT = (side, deg = 0, fwd = 8) => arm(side, fwd, 92 + deg, 3, 0, 0);
/** Braço solto ao lado do corpo. */
export const DOWN = (side, e = 28) => arm(side, 0, 13, e, 0, 10);
/** Braço qualquer: ombro, abre, cotovelo, giro, punho. */
export const ARM = arm;

/** Apito na boca com a mão direita (o peito enche e solta): chaves a partir de t0; termina em t0 + len. `k` é a força do sopro. */
export function blow(t0 = 0, len = 0.5, k = 1) {
  const M = RH(0.045, 0.285, 0.185, -0.1);
  return [[t0 - 0.2, RH(0.13, 0.06, 0.27, 0.1, 0.9)], [t0, P(M, T(-7 * k, _, _, -8), B(0.012 * k, _, _, -2 * k))], [t0 + len * 0.3, P(M, T(-2 * k, _, _, -3))], [t0 + len, P(M, T(7 * k, _, _, 3), B(-0.012 * k, _, _, 1.5 * k))]];
}
/** A mão do apito desce: braço dobrado na altura do peito e depois solto. */
export const unblow = (t, d = 0.34) => [[t + d * 0.5, P(RH(0.12, 0.1, 0.27, 0.1, 0.5), ARM('R', 26, 14, 64))], [t + d, P({ RI: 0 }, ARM('R', 10, 14, 44))]];

/**
 * Caminho de quem ENTRA CORRENDO a `v` unidades por segundo. O motor freia a corrida sozinho (13 u/s²) quando o gesto assume o deslocamento,
 * então o caminho do gesto é só o que falta: z desejado menos o que o embalo ainda anda. `zOf(t)`: metros à frente desejados em t; `xOf(t)`: para a esquerda.
 */
export function afterRun(v, d, zOf, xOf = () => 0, dt = 0.06) {
  const s = 1.055, tb = v / 13, res = (t) => (t < tb ? v * t - 6.5 * t * t : v * v / 26) / s, p = []; let last = 0;
  for (let t = 0; t < d + 1e-6; t += dt) { const tt = Math.min(d, t), z = Math.max(last, zOf(tt) - res(tt)); p.push([+tt.toFixed(3), +xOf(tt).toFixed(3), +z.toFixed(3)]); last = z; }
  return p;
}
/** Freada uniforme de v até zero em T segundos: metros andados em t (v em u/s; devolve metros do corpo). */
export const brakeZ = (v, T) => (t) => { const u = cl(t / T); return v / 1.055 * T * (u - u * u / 2); };

/** Passos em sequência: [[pé, pouso, z à frente do quadril, x para fora (positivo), giro, altura]...] → `steps` do kit. O pé sai `fly` segundos antes de pousar. */
export function walk(L, fly = 0.26) { return L.map(([f, t, z = 0.12, x = 0.11, w, h]) => [f, Math.max(0.01, t - fly), t, (f === 'L' ? 1 : -1) * x, z, w, h]); }

/**
 * Passos de quem corre e freia. `zOf(t)` é o deslocamento desejado do corpo; L = [[pé, pouso, z à frente do quadril, x para fora, giro, altura]...].
 * Cada pé sai do chão quando ficou `back` metros para trás do quadril (apoio curto na corrida, longo quando o corpo já quase parou), nunca menos de `fly` s antes de pousar.
 */
export function gait(zOf, L, { back = 0.42, fly = 0.24 } = {}) {
  const last = {};
  return L.map(([f, t, z = 0.2, x = 0.09, w, h]) => {
    let t0 = Math.max(0.01, t - 0.44); const p = last[f];
    if (p) { let u = p.t; const z0 = zOf(p.t) + p.z; while (u < t - fly && zOf(u) - z0 < back) u += 0.01; t0 = Math.max(p.t + 0.06, Math.min(u, t - fly)); }
    last[f] = { t, z }; return [f, +t0.toFixed(3), t, (f === 'L' ? 1 : -1) * x, z, w, h];
  });
}

/** Junta chaves soltas e listas de chaves numa lista só, em ordem de tempo; chaves no mesmo instante se somam. */
export function seq(...L) {
  const all = []; for (const x of L) { if (!x) continue; if (typeof x[0] === 'number') all.push(x); else all.push(...x); } all.sort((a, b) => a[0] - b[0]);
  const out = []; for (const [t, k] of all) { const q = out[out.length - 1]; if (q && Math.abs(q[0] - t) < 1e-4) q[1] = { ...q[1], ...k }; else out.push([Math.max(0, +t.toFixed(4)), { ...k }]); } return out;
}

/** Balanço de peso de quem está parado falando com o corpo: pequeno vaivém do quadril. */
export const sway = (u, k = 1) => B(-0.012 - 0.01 * k * Math.abs(u), 0.022 * k * u, 0, 0, -1.6 * k * u, 0);
export { _, cl, lerp, sm, A2, AR };
