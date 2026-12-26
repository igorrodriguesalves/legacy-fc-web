// Base dos gestos do dia a dia (actors-daily.js e moves-daily-*.js): ruído, séries, assentos e montadores de pose.
// Unidades: graus nos canais, metros do corpo de 1,80 nas mãos e nos pés; x > 0 é a esquerda do ator e z > 0 a frente.
import { ACTS, STANCES, C, compile, sample } from './actors-moves.js';

export const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor, max = Math.max, min = Math.min;
export const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, fr = (v) => v - floor(v);
export const hash = (n) => fr(sin(n * 127.1 + 311.7) * 43758.5453);
/** Ruído suave de -1 a 1; nunca repete igual. */
export const no = (t, k = 0) => { const i = floor(t), u = sm(t - i); return lerp(hash(i + k * 57.3), hash(i + 1 + k * 57.3), u) * 2 - 1; };
/** Janela: sobe em `a`, fica, desce até `b` (mesma unidade de u). */
export const win = (u, a, b, e = 0.4) => sm((u - a) / e) * sm((b - u) / e);
/** Pulso curto: sobe rápido e solta devagar. */
export const hit = (u, k = 5) => (u < 0 ? 0 : min(1, u * 14) * Math.exp(-k * max(0, u - 0.07)));
/** Repetições com séries: d de 0 (repouso) a 1 (fim do movimento), subida e descida em tempos diferentes, com cansaço e pausa (r) entre as séries. */
export function rep(t, a, { T = 2.4, n = 8, rest = 5, up = 0.36, hold = 0.12 } = {}) {
  t += a.ph * 3.7; const S = n * T + rest, k = floor(t / S), x = t - k * S; if (x > n * T) return { d: 0, r: win(x, n * T + 0.2, S - 0.1, 0.7), n: 0, k, x: x - n * T, tired: 0, u: 0 };
  const j = floor(x / T), tired = j / n, U = up + 0.1 * tired; let u = x / T - j; u = cl(u * (1 + 0.05 * hash(j + k * 9))); const d = u < U ? sm(u / U) : u < U + hold ? 1 : 1 - sm((u - U - hold) / (0.93 - U - hold));
  return { d: d * (1 - 0.06 * tired * hash(j)), r: 0, n: j, k, tired, u, x };
}
/** Segundos desde que a pose começou (o objeto de opções é novo a cada setStance). */
export const since = (o, t) => t - (o.t0 ??= t);
/** Altura de aparelho, dada em unidades de cena, em metros do corpo. */
export const H = (o, d, a) => (o.height ?? d) / a.scale;
export const put = (s, o) => { for (const k in o) s(k, o[k]); };
export const relax = (s, t, a) => { s('Lq', 14 + 6 * no(t * 0.5, a.i)); s('Rq', 16 + 6 * no(t * 0.45, a.i + 9)); };
/** Sentado: quadril sobre um assento de altura h (metros do corpo). */
export const seat = (s, h, rp = 0) => { s('gnd', 0); s('py', h + 0.125 - 0.95); s('rp', rp); s('jy', 0); };
/** Pés no ar: as pernas obedecem aos ângulos. */
export const AIR = { ikL: 0, ikR: 0 };
/** Os dois braços iguais; mãos espelhadas no referencial do peito (x para fora). */
export const arms = (s, o, e, w = 0) => ({ Ls: s, Lo: o, Le: e, Lw: w, Rs: s, Ro: o, Re: e, Rw: w });
export const LH = (x, y, z, p = 0.2, i = 1) => ({ LX: x, LY: y, LZ: z, LP: p, LI: i }), RH = (x, y, z, p = 0.2, i = 1) => ({ RX: -x, RY: y, RZ: z, RP: p, RI: i }), HH = (x, y, z, p = 0.2, i = 1) => ({ ...LH(x, y, z, p, i), ...RH(x, y, z, p, i) });
/** Mistura um conjunto de canais com peso w sobre os valores de `base` (ou 0). */
export const mixin = (s, o, w, base = {}) => { for (const k in o) s(k, lerp(base[k] ?? 0, o[k], w)); };
/** Braços soltos, para voltar deles. */
export const LOOSE = { Ls: -2, Lo: 8, Le: 15, Lw: 0, Rs: -2, Ro: 8, Re: 15, Rw: 0, LI: 0, RI: 0 };
/** Prancha: corpo reto, apoiado na ponta dos pés, ombros à altura hs. */
export function prone(s, a, hs, sag) { const th = Math.asin(cl((hs - 0.1) / 1.33, 0.02, 0.6)), d = 0.93; a.pz = -0.04; put(s, { ...AIR, gnd: 0, rp: 90 - th * 57.3 + sag, py: 0.1 + d * sin(th) - 0.95 - sag * 0.006, pz: a.pz, sp: -sag * 1.6, Lh: -sag * 0.6, Rh: -sag * 0.6, Lk: 3, Rk: 3, La: 1, Ra: 1, Lf: -34, Rf: -34 }); }
/** Troca de peso e respiração de quem está em pé sem pressa. */
export function idle(s, t, a, k = 1) { const w = no(t * 0.17, a.i + 20) * 1.5, q = cl(w, -1, 1), m = 1 - a.mv; if (m < 0.05) return; s('px', 0.045 * q * k * m); s('rr', -2.4 * q * k * m); s('sr', 3.6 * q * k * m); s('py', -0.012 - 0.008 * abs(q) * m); }
/** Frase de gestos: a cada `L` segundos sorteia um dos `n` jeitos e devolve { v: qual, u: segundos dentro da frase, k: número da frase }. */
export const phrase = (t, a, L, n, salt = 0) => { const x = t / L + a.ph * 1.7 + salt, k = floor(x); return { v: floor(hash(k * 3.7 + a.i * 1.3 + salt) * n), u: (x - k) * L, k }; };
/** Ponto de um osso no referencial do ator (metros do corpo). */
export const boneAt = (a, b, x = 0, y = 0, z = 0) => { const m = a.R[b], q = a.T[b]; return [q[0] + m[0] * x + m[1] * y + m[2] * z, q[1] + m[3] * x + m[4] * y + m[5] * z, q[2] + m[6] * x + m[7] * y + m[8] * z]; };
export const BONE = { hip: 0, chest: 2, head: 4, handL: 7, handR: 10, thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16 };

// ---- Trechos: gestos curtos que servem de ação (act) e de recheio de uma pose em laço ----
/**
 * Completa as chaves: canal que não aparece numa chave fica onde estava e só se mexe perto da chave que o muda.
 * Mão com alvo (LX, RX) e braço por ângulo (Ls, Rs) se revezam sozinhos: quem a chave cita é quem manda.
 */
export function tidy(K) {
  for (const [I, X, A] of [['LI', 'LX', 'Ls'], ['RI', 'RX', 'Rs']]) { if (!K.some(([, o]) => X in o)) { if (K.some(([, o]) => A in o)) for (const [, o] of K) o[I] = 0; continue; } let v = K.find(([, o]) => X in o || A in o)[1]; v = X in v ? 1 : 0; for (const [, o] of K) { if (!(I in o)) o[I] = X in o ? 1 : A in o ? 0 : v; v = o[I]; } }
  const last = {}, add = []; K.forEach(([t, o], i) => { for (const c in o) { const p = last[c]; if (p && p.i < i - 1) { const at = max(p.t, min(K[i - 1][0], t - 0.34)); if (at > p.t + 0.03) add.push([at, { [c]: p.v }]); } last[c] = { i, t, v: o[c] }; } });
  for (const [t, o] of add) { const q = K.find((k) => abs(k[0] - t) < 1e-6); if (q) Object.assign(q[1], o); else K.push([t, o]); } return K.sort((a, b) => a[0] - b[0]);
}
const LEFT = new Set(['Ls', 'Lo', 'Le', 'LI'].map((k) => C[k])), RIGHT = new Set(['Rs', 'Ro', 'Re', 'RI'].map((k) => C[k]));
/** Trecho de `dur` segundos. `mir`: pode sair espelhado. O resto das opções segue para a ação (prop, still, maxv, contact...). */
export function clip(dur, keys, o = {}) { const K = tidy(keys.map(([t, q]) => [t, { ...q }])); return { dur, keys: K, tr: compile(K, 1), tm: o.mir ? compile(K, -1) : null, in: 0.28, out: 0.42, ...o }; }
const armed = (tr, side) => tr.some((q) => side.has(q.c));
/** Peso das mãos presas de uma pose em laço: a mão que o trecho está usando se solta. */
export const loose = (a) => [1 - (a.clipL || 0), 1 - (a.clipR || 0)];
/** Trecho → ação pontual do motor. */
export const actOf = (c) => () => { const { tr, tm, mir, ...d } = c; return { contact: c.dur * 0.4, maxv: 2.4, ...d }; };
export const actsOf = (list) => Object.fromEntries(Object.entries(list).map(([k, c]) => [k, actOf(c)]));
const AIM = new Set(['LX', 'LY', 'LZ', 'LP', 'RX', 'RY', 'RZ', 'RP'].map((k) => C[k])), NAME = Object.fromEntries(Object.entries(C).map(([k, v]) => [v, k]));
/**
 * Pose em laço: `base` o tempo todo e, a cada L segundos, um dos trechos por cima, sem repetir o anterior. Cada ator tem a própria sequência.
 * setStance(i, nome, { clips: [nomes], L, calm }) troca a lista, o ritmo e a chance de ficar só na base.
 */
export const clipLoop = (base, clips, { L = 5.5, calm = 0.2, from = null } = {}) => (s, t, a, o) => {
  const B = {}; base((k, v) => { B[k] = v; }, t, a, o); const N = (o.clips && from ? o.clips.map((k) => from[k]).filter(Boolean) : clips), n = N.length, T = o.L || L, x = t / T + a.ph * 1.7 + (o.salt || 0), k = floor(x), quiet = (o.calm ?? calm) + (a.soft < 1 ? 0.45 : 0); a.clipL = a.clipR = 0;
  if (n && hash(k * 5.9 + a.i * 0.7) >= quiet) {
    const pick = (q) => floor(hash(q * 3.7 + a.i * 1.3) * n); let v = pick(k); if (n > 1 && v === pick(k - 1)) v = (v + 1) % n; const c = N[v], D = min(c.dur, T - 0.1), u = (x - k) * T - (T - D) * 0.7 * hash(k * 2.3 + a.i);
    if (u > 0 && u < D) { const w = sm(u / c.in) * sm((D - u) / c.out), tr = c.tm && hash(k * 7.7 + a.i) > 0.5 ? c.tm : c.tr; if (armed(tr, LEFT)) a.clipL = w; if (armed(tr, RIGHT)) a.clipR = w; for (const q of tr) { const K = NAME[q.c], v2 = sample(q, u), b = B[K]; B[K] = b === undefined && AIM.has(q.c) ? v2 : lerp(b ?? a.P[q.c], v2, w); } }
  }
  for (const K in B) s(K, B[K]);
};

/** Soma o repertório às tabelas do motor sem trocar o que já existe. */
export function register(acts = {}, stances = {}) { for (const k in acts) if (!ACTS[k]) ACTS[k] = acts[k]; for (const k in stances) if (!STANCES[k]) STANCES[k] = stances[k]; }
