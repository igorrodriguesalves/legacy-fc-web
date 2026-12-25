// Gestos e poses dos atores: sequências de poses com tempo, em graus.
// Convenção: positivo = quadril e ombro para a frente (h, s), joelho e cotovelo dobrando (k, e), tronco e cabeça para a frente/baixo (sp, hp, rp),
// abrir para fora (a, o), girar para fora (t, w). rr > 0 inclina para a direita do ator; ry, sy, hy > 0 giram para a esquerda.
// Tudo é escrito para o pé/lado DIREITO e espelhado quando preciso. LX.. RX.. são alvos de mão (metros, no referencial do peito).
export const CH = ['rp', 'rr', 'ry', 'px', 'py', 'pz', 'jy', 'gnd', 'sp', 'sy', 'sr', 'hp', 'hy', 'hr',
  'Lh', 'La', 'Lt', 'Lk', 'Lf', 'ikL', 'Rh', 'Ra', 'Rt', 'Rk', 'Rf', 'ikR',
  'Ls', 'Lo', 'Lw', 'Le', 'Lq', 'LX', 'LY', 'LZ', 'LI', 'LP', 'Rs', 'Ro', 'Rw', 'Re', 'Rq', 'RX', 'RY', 'RZ', 'RI', 'RP'];
export const C = Object.fromEntries(CH.map((k, i) => [k, i])), NC = CH.length;
const NEG = new Set(['rr', 'ry', 'px', 'sy', 'sr', 'hy', 'hr', 'LX', 'RX']);
const swap = (k) => (k === 'ikL' ? 'ikR' : k === 'ikR' ? 'ikL' : k[0] === 'L' ? 'R' + k.slice(1) : k[0] === 'R' ? 'L' + k.slice(1) : k);
export const MIRROR = CH.map((k) => C[swap(k)]), MSIGN = CH.map((k) => (NEG.has(k) ? -1 : 1));

/** Compila [[t, { canal: valor }], ...] em trilhas por canal. */
export function compile(keys, mirror) {
  const tr = [];
  for (const [t, o] of keys) for (const k in o) { let c = C[k], v = o[k]; if (c === undefined) continue; if (mirror < 0) { v *= MSIGN[c]; c = MIRROR[c]; } let q = tr.find((x) => x.c === c); if (!q) tr.push(q = { c, t: [], v: [] }); q.t.push(t); q.v.push(v); }
  return tr;
}
/** Interpolação cúbica monotônica: fluida e sem passar do ponto. */
export function sample(q, t) {
  const T = q.t, V = q.v, n = T.length; if (t <= T[0]) return V[0]; if (t >= T[n - 1]) return V[n - 1]; let i = 0; while (T[i + 1] < t) i++;
  const h = T[i + 1] - T[i] || 1e-4, d = (V[i + 1] - V[i]) / h, s = (j) => { if (j <= 0 || j >= n - 1) return 0; const a = (V[j] - V[j - 1]) / (T[j] - T[j - 1] || 1e-4), b = (V[j + 1] - V[j]) / (T[j + 1] - T[j] || 1e-4); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * V[i] + (u3 - 2 * u2 + u) * h * s(i) + (-2 * u3 + 3 * u2) * V[i + 1] + (u3 - u2) * h * s(i + 1);
}

const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const IK0 = { ikL: 0, ikR: 0 }, IK1 = { ikL: 1, ikR: 1 };
/** Mãos em posição espelhada: x para fora, y e z no referencial do peito. */
const hands = (x, y, z, p = 0.2) => ({ LX: x, LY: y, LZ: z, LI: 1, LP: p, RX: -x, RY: y, RZ: z, RI: 1, RP: p });
const arms = (s, o, e, w = 0) => ({ Ls: s, Lo: o, Le: e, Lw: w, Rs: s, Ro: o, Re: e, Rw: w });

// Caído de lado, encolhido, segurando a canela.
const DOWN = { rp: 8, rr: 84, sp: 34, sr: 0, sy: 0, ry: 0, hp: 22, hy: 0, gnd: 1, py: 0, jy: 0, ...IK0, Rh: 62, Rk: 88, Ra: 4, Rt: 0, Rf: 20, Lh: 84, Lk: 104, La: 6, Lt: 0, Lf: 25, Ls: 62, Le: 28, Lo: 4, Rs: 70, Re: 38, Ro: 6 };
const HEADHANDS = { ...hands(0.095, 0.545, 0.02, 0.85) };

/** Cada gesto: (opts, ator) → { contact, dur, keys, in, out, ... }. */
export const ACTS = {
  pass: (o) => kick(0.24, 0.62, { plant: 1, maxv: 4.5 }, [
    [0, { Rh: 0, Rk: 15, Rt: 10, Ra: 2, Rf: 0, sy: 0, sp: 6, Ls: 0, Lo: 20, Le: 25, Rs: 5, Ro: 16, Re: 30, hp: 8 }],
    [0.12, { Rh: -30, Rk: 52, Rt: 26, sy: -12, sp: 8, Ls: 18, Lo: 48, Rs: -20, Ro: 26, hp: 14 }],
    [0.24, { Rh: 22, Rk: 20, Rt: 52, Rf: -12, sy: 4, sp: 12, Ls: 6, Lo: 44, Rs: -26, hp: 20 }],
    [0.36, { Rh: 46, Rk: 12, Rt: 48, Rf: -8, sy: 14, Ls: -12, Lo: 34, Rs: 14, hp: 4 }],
    [0.62, { Rh: 18, Rk: 22, Rt: 12, sy: 0, sp: 5, Ls: 0, Lo: 16, Rs: 0, Ro: 14, hp: 0 }]]),
  'long-pass': (o) => bigKick(0.38, 0.95, 0.85, { sp: -6, high: 0.9 }),
  chip: (o) => kick(0.28, 0.7, { plant: 1, maxv: 3.5 }, [
    [0, { Rh: 0, Rk: 20, Rt: 0, Ra: 2, Rf: 0, sy: 0, sp: 6, Ls: 0, Lo: 20, Le: 25, Rs: 0, Ro: 16, Re: 30, hp: 10 }],
    [0.15, { Rh: -26, Rk: 78, Rf: 10, sy: -12, sp: 10, Ls: 14, Lo: 62, Rs: -24, Ro: 30 }], [0.28, { Rh: 24, Rk: 30, Rf: -18, sy: 4, sp: -2, Lo: 55, hp: 20 }], [0.4, { Rh: 42, Rk: 44, Rf: -22, sp: -8, Lo: 50, Ro: 40, hp: 0 }], [0.7, { Rh: 10, Rk: 20, Rf: 0, sp: 2, sy: 0, Lo: 16, Rs: 0, Ro: 14 }]]),
  shot: (o) => bigKick(0.4, 1.0, 1, { sp: 15 }),
  volley: (o) => kick(0.38, 1.0, { plant: 1, maxv: 3 }, [
    [0, { Rh: 0, Rk: 20, Rt: 0, Ra: 2, Rf: 0, sy: 0, sp: 2, rr: 0, Ls: 0, Lo: 30, Le: 25, Rs: 0, Ro: 30, Re: 35, hp: 0 }],
    [0.24, { Rh: -14, Rk: 100, Ra: 34, Rf: 40, sy: -34, rr: -14, Ls: 22, Lo: 96, Rs: -26, Ro: 46 }], [0.38, { Rh: 50, Rk: 24, Ra: 34, Rf: 42, sy: 4, rr: -27, sp: 6, Ls: 0, Lo: 98, Rs: -36, Ro: 54, hp: 12 }],
    [0.52, { Rh: 84, Rk: 14, Ra: 26, sy: 32, rr: -20, sp: 12, Ls: -24, Lo: 76, Rs: -8 }], [0.74, { Rh: 42, Rk: 45, Ra: 8, sy: 12, rr: -4, Lo: 40, Rs: 0 }], [1.0, { Rh: 8, Rk: 20, Ra: 2, Rf: 0, sy: 0, rr: 0, sp: 2, Ls: 0, Lo: 14, Ro: 14, hp: 0 }]]),
  header(o) {
    const h = lerp(0.14, 0.46, cl(o.power ?? 0.6)), tw = 0.38;
    return { contact: tw, dur: 0.95, in: 0.08, out: 0.24, maxv: 4, jump: [0.17, tw * 2 - 0.17 + 0.02, h], keys: [
      [0, { py: 0, sp: 6, hp: 0, sy: 0, Lk: 15, Rk: 15, Lh: 5, Rh: 5, Lf: 0, Rf: 0, ...IK1, Ls: 0, Lo: 18, Le: 40, Rs: 0, Ro: 18, Re: 40 }], [0.12, { py: -0.2, sp: 26, hp: -14, ...IK1, Ls: -48, Rs: -48, Lo: 22, Ro: 22, Le: 30, Re: 30 }],
      [0.2, { py: 0.02, sp: 0, ikL: 0.15, ikR: 0.15, Lh: -2, Rh: -2, Lk: 6, Rk: 6, Lf: 50, Rf: 50, Ls: 30, Rs: 30, Lo: 40, Ro: 40, Le: 60, Re: 60 }],
      [0.31, { sp: -24, hp: -20, ...IK0, Lh: -14, Rh: -22, Lk: 62, Rk: 48, Lf: 40, Rf: 40, Ls: 52, Rs: 48, Lo: 52, Ro: 52, Le: 78, Re: 78 }], [tw, { sp: 16, hp: 22, py: 0, Lh: 22, Rh: 14, Lk: 48, Rk: 40, Ls: 8, Rs: 4, Lo: 52, Ro: 52, Le: 88, Re: 88 }],
      [0.5, { sp: 22, hp: 8, Lh: 20, Rh: 6, Lk: 28, Rk: 26, ...IK0, Lf: 25, Rf: 25, Lo: 60, Ro: 60, Le: 60, Re: 60 }], [0.62, { py: -0.14, sp: 24, hp: -8, ...IK1, Ls: 14, Rs: 10, Lo: 46, Ro: 46 }], [0.95, { py: 0, sp: 4, hp: 0, Ls: 0, Rs: 0, Lo: 12, Ro: 12, Le: 25, Re: 25 }]] };
  },
  control: () => kick(0.14, 0.45, { maxv: 4 }, [[0, { Rh: 5, Rk: 15, Rt: 15, Ra: 2, Rf: 0, sp: 4, hp: 10, Lo: 22, Ls: 0, Le: 30, Ro: 22, Rs: 0, Re: 30 }], [0.14, { Rh: 34, Rk: 26, Rt: 46, Rf: -16, sp: 6, hp: 22, Lo: 44, Ro: 36, py: -0.03 }], [0.27, { Rh: 10, Rk: 34, Rt: 40, Rf: -4, Lo: 34, Ro: 30, py: -0.05 }], [0.45, { Rh: 4, Rk: 15, Rt: 8, Rf: 0, Lo: 14, Ro: 14, py: 0, hp: 5 }]]),
  tackle: () => ({ contact: 0.24, dur: 0.7, in: 0.07, out: 0.2, sup: 1, hold: 0.5, maxv: 2.2, root: [[0, 0, 0], [0.24, 0, 0.45], [0.7, 0, 0.55]], keys: [
    [0, { py: 0, sp: 6, sr: 0, ikR: 1, Rh: 10, Rk: 20, Rf: 0, Rt: 0, hp: 6, Ls: 0, Lo: 20, Le: 35, Rs: 0, Ro: 20, Re: 35 }], [0.12, { ikR: 0, Rh: 30, Rk: 55, Rt: 20, py: -0.1, Lo: 45, Ro: 40, Ls: 25, Rs: -20 }], [0.24, { ikR: 0, Rh: 52, Rk: 10, Rt: 44, Rf: -18, py: -0.24, sp: 24, hp: -4, Ls: 38, Lo: 62, Rs: -44, Ro: 52 }], [0.4, { Rh: 46, Rk: 24, Rt: 30, ikR: 0, py: -0.2, sp: 26 }], [0.55, { ikR: 1, Rh: 24, Rk: 30 }], [0.7, { py: 0, sp: 6, hp: 0, Rh: 8, Rk: 20, Rt: 0, ikR: 1, Ls: 0, Lo: 14, Rs: 0, Ro: 14 }]] }),
  slide(o, a) {
    const d = 2 + Math.min(1.4, a.speed * 0.22);
    return { contact: 0.42, dur: 1.55, in: 0.1, out: 0.22, root: [[0, 0, 0], [0.18, 0, d * 0.28], [0.42, 0, d * 0.72], [0.8, 0, d], [1.55, 0, d + 0.1]], keys: [
      [0, { rp: 4, rr: 0, gnd: 0, ...IK1, sp: 8, hp: 0, py: 0, Rh: 20, Rk: 40, Rt: 0, Rf: 0, Lh: 0, Lk: 40, La: 0, Lt: 0, Lf: 0, Ls: 0, Lo: 25, Le: 30, Rs: 0, Ro: 25, Re: 40, sy: 0 }],
      [0.16, { rp: -22, rr: -6, gnd: 0.6, ...IK0, sp: 14, py: -0.36, Rh: 52, Rk: 40, Lh: 30, Lk: 96, La: 22, Lt: 40, Ls: -24, Lo: 34 }],
      [0.32, { rp: -54, rr: -20, gnd: 1, sp: 24, hp: 16, Rh: 40, Rk: 10, Rf: -6, Ra: 4, Lh: 36, Lk: 108, La: 48, Lt: 82, Lf: 35, Ls: -34, Lo: 34, Le: 62, Rs: 26, Ro: 62, Re: 40 }],
      [0.42, { rp: -58, rr: -20, gnd: 1, sp: 26, hp: 20, Rh: 36, Rk: 2, Rf: 12, Ls: -36, Rs: 40, Ro: 66 }], [0.8, { rp: -52, rr: -16, gnd: 1, sp: 30, hp: 16, Rh: 36, Rk: 12, Rf: 0, Lh: 40, Lk: 108, La: 46, Lt: 80, Le: 56, Rs: 44, Ro: 40 }],
      [1.08, { rp: -14, rr: -10, gnd: 1, ...IK0, sp: 40, hp: -4, Rh: 86, Rk: 82, Ra: 6, Rf: -4, Lh: 20, Lk: 106, La: 8, Lt: 4, Lf: 40, Ls: 6, Lo: 26, Rs: 40, Ro: 20, Re: 40 }],
      [1.3, { rp: 14, rr: 0, gnd: 1, ...IK0, sp: 22, Rh: 58, Rk: 62, Rf: -4, Lh: 0, Lk: 46, La: 2, Lf: 30, Lo: 20, Rs: 20 }], [1.44, { ...IK1, gnd: 0.3, py: -0.08 }], [1.55, { rp: 3, gnd: 0, py: -0.01, sp: 6, hp: 0, ...IK1, Rh: 15, Rk: 20, Lh: 0, Lk: 20, Ls: 0, Rs: 0, Lo: 14, Ro: 14 }]] };
  },
  jump: (o) => ({ contact: 0.36, dur: 0.85, in: 0.08, out: 0.2, jump: [0.16, 0.58, lerp(0.15, 0.5, cl(o.power ?? 0.6))], keys: [[0, { py: 0, sp: 5, Ls: 0, Lo: 15, Le: 30, Rs: 0, Ro: 15, Re: 30 }], [0.11, { py: -0.2, sp: 24, Ls: -42, Rs: -42 }], [0.2, { py: 0.02, sp: 0, Ls: 90, Rs: 90 }], [0.36, { py: 0, sp: -4, Ls: 150, Rs: 150, Lo: 22, Ro: 22, Le: 24, Re: 24 }], [0.6, { py: -0.14, sp: 18, Ls: 40, Rs: 40, Lo: 30, Ro: 30 }], [0.85, { py: 0, sp: 4, Ls: 0, Rs: 0, Lo: 12, Ro: 12 }]] }),
  'throw-in': () => ({ contact: 0.62, dur: 1.1, in: 0.14, out: 0.3, still: 1, release: 0.62, keys: [
    [0, { sp: 2, hp: 0, py: 0, ...hands(0.1, 0.12, 0.34) }], [0.3, { sp: -12, hp: -6, py: -0.05, ...hands(0.1, 0.62, -0.1, 0.6) }], [0.46, { sp: -20, hp: -10, py: -0.07, ...hands(0.1, 0.56, -0.2, 0.7) }], [0.62, { sp: 8, hp: 4, py: 0, ...hands(0.1, 0.7, 0.2, 0.5) }], [0.76, { sp: 24, hp: -8, ...hands(0.12, 0.36, 0.46, 0.2) }], [1.1, { sp: 4, hp: 0, ...hands(0.2, -0.2, 0.2) }]] }),
  fall: (o, a) => ({ contact: 0.34, dur: 1.15, in: 0.08, out: 0.01, next: 'get-up', root: [[0, 0, 0], [0.34, 0.1, 0.55 + a.speed * 0.1], [0.75, 0.25, 1.0 + a.speed * 0.16], [1.15, 0.25, 1.02 + a.speed * 0.16]], keys: [
    [0, { rp: 8, rr: 0, ry: 0, gnd: 0, ...IK1, sp: 6, sr: 0, sy: 0, hp: 0, hy: 0, py: 0, jy: 0, Rh: 0, Rk: 30, Ra: 2, Rt: 0, Rf: 10, Lh: 20, Lk: 40, La: 2, Lt: 0, Lf: 10, Ls: 20, Lo: 30, Le: 30, Rs: 20, Ro: 30, Re: 30 }],
    [0.16, { rp: 34, rr: 8, gnd: 0.3, ...IK0, sp: 8, hp: -20, py: -0.2, Rh: -8, Rk: 62, Lh: 34, Lk: 66, Ls: 78, Lo: 28, Rs: 86, Ro: 26, Le: 22, Re: 24 }],
    [0.34, { rp: 66, rr: 26, gnd: 1, sp: 4, hp: -28, Rh: 8, Rk: 36, Lh: 22, Lk: 58, Ls: 104, Rs: 118, Le: 50, Re: 46 }], [0.6, { rp: 34, rr: 72, sp: 18, hp: 0, Rh: 34, Rk: 60, Lh: 58, Lk: 84, Ls: 84, Rs: 104, Le: 50, Re: 50, Lo: 12, Ro: 12 }], [1.0, DOWN], [1.15, DOWN]] }),
  'get-up': (o, a) => ({ contact: 0.6, dur: 1.05, in: a.lying ? 0.01 : 0.2, out: 0.16, still: 1, keys: [
    [0, DOWN], [0.32, { rp: 58, rr: 34, sp: 26, hp: -18, Lh: 96, Lk: 108, Rh: 58, Rk: 112, Lf: 10, Rf: 40, Ls: 72, Rs: 78, Le: 14, Re: 12, Lo: 10, Ro: 10 }], [0.56, { rp: 26, rr: 4, sp: 26, hp: -10, gnd: 1, ...IK0, Lh: 104, Lk: 92, La: 6, Lf: -10, Rh: 6, Rk: 98, Ra: 4, Rf: 40, Ls: 44, Rs: 30, Le: 30, Re: 26, Lo: 20, Ro: 16 }],
    [0.8, { rp: 16, rr: 0, sp: 20, hp: -4, gnd: 1, ...IK0, Lh: 52, Lk: 58, Lf: -4, Rh: -4, Rk: 46, Rf: 30, Ls: 16, Rs: 6, Le: 34, Re: 34 }], [0.93, { ...IK1, gnd: 0.3 }], [1.05, { rp: 3, rr: 0, sp: 5, hp: 0, gnd: 0, ...IK1, py: -0.01, Lh: 10, Lk: 18, Rh: 0, Rk: 18, Lf: 0, Rf: 0, Ls: 0, Rs: 0, Lo: 10, Ro: 10 }]] }),

  // ---- Comemoração ----
  celebrate(o, a) { const s = o.style || 'arms'; if (s === 'knees') return ACTS['knee-slide'](o, a); if (s === 'point') return ACTS['point-sky'](o, a); return s === 'fist' ? ACTS.fist(o, a) : ACTS.arms(o, a); },
  arms: () => ({ contact: 0.35, dur: 2.6, in: 0.22, out: 0.4, keys: [[0, { ...arms(90, 40, 40), sp: -4, hp: -8, sy: 0 }], [0.35, { ...arms(160, 26, 12), sp: -12, hp: -18 }], [0.8, { ...arms(150, 40, 22), sy: 8 }], [1.2, { ...arms(166, 22, 8), sy: -8 }], [1.6, { ...arms(148, 44, 24), sy: 8, hp: -20 }], [2.1, { ...arms(162, 28, 12), sy: 0, sp: -10 }], [2.6, { ...arms(60, 30, 40), sp: 0, hp: 0 }]] }),
  fist: () => ({ contact: 0.52, dur: 1.5, in: 0.12, out: 0.3, maxv: 3, jump: [0.32, 0.76, 0.42], keys: [[0, { py: 0, sp: 6, hp: 0, sy: 0, Rs: 20, Ro: 20, Re: 100, Ls: 10, Lo: 24, Le: 90 }], [0.26, { py: -0.22, sp: 30, sy: -16, Rs: -34, Re: 116, Ls: 34, Le: 96 }], [0.52, { py: 0, sp: -10, hp: -18, sy: 14, Rs: 168, Ro: 10, Re: 14, Ls: -8, Le: 108, Lo: 20 }], [0.66, { Rs: 164, Re: 40 }], [0.84, { py: -0.16, sp: 20, hp: 0, Rs: 96, Re: 112 }], [1.02, { py: 0, sp: 8, Rs: 54, Re: 125, Ls: 40, Le: 122 }], [1.18, { Rs: 26, Re: 95, sp: 14 }], [1.5, { sp: 4, sy: 0, Rs: 0, Re: 40, Ls: 0, Le: 40 }]] }),
  'knee-slide': (o, a) => ({ contact: 0.4, dur: 2.5, in: 0.12, out: 0.22, root: [[0, 0, 0], [0.25, 0, 0.8 + a.speed * 0.08], [0.45, 0, 1.5 + a.speed * 0.13], [1.15, 0, 2.7 + a.speed * 0.2], [2.5, 0, 2.75 + a.speed * 0.2]], keys: [
    [0, { rp: 2, gnd: 0, ...IK1, py: 0, sp: 4, hp: 0, Lh: 20, Lk: 40, La: 4, Lf: 20, Rh: 10, Rk: 50, Ra: 4, Rf: 20, ...arms(20, 30, 50) }], [0.22, { rp: -6, gnd: 0.7, ...IK0, py: -0.3, Lh: 28, Lk: 92, Rh: 20, Rk: 98, Lf: 40, Rf: 40, ...arms(30, 62, 40) }],
    [0.42, { rp: -20, gnd: 1, sp: -10, hp: -6, Lh: 10, Lk: 104, La: 12, Rh: 6, Rk: 106, Ra: 12, Lf: 55, Rf: 55, ...arms(24, 96, 14) }], [1.1, { rp: -16, sp: -16, hp: -20, Lh: 8, Rh: 6, ...arms(40, 118, 10) }], [1.6, { rp: 0, sp: -4, hp: -22, Lh: 0, Rh: 0, Lk: 92, Rk: 92, ...arms(150, 30, 12) }],
    [1.95, { rp: 8, sp: 20, hp: 0, gnd: 1, ...IK0, Lh: 96, Lk: 92, Lf: -4, Rh: -2, Rk: 94, Rf: 40, ...arms(40, 20, 40) }], [2.25, { rp: 14, sp: 16, gnd: 1, ...IK0, Lh: 48, Lk: 54, Rh: -6, Rk: 42, Rf: 28 }], [2.38, { ...IK1, gnd: 0.3 }], [2.5, { rp: 2, gnd: 0, py: -0.01, sp: 4, ...IK1, Lh: 8, Lk: 15, Rh: 0, Rk: 15, ...arms(0, 12, 25) }]] }),
  'point-sky': () => ({ contact: 0.5, dur: 2.5, in: 0.25, out: 0.4, maxv: 2.5, keys: [[0, { ...arms(40, 14, 60), sp: 4, hp: 0 }], [0.5, { ...arms(168, 14, 6), sp: -10, hp: -34 }], [1.3, { ...arms(172, 12, 4), sp: -12, hp: -38 }], [1.9, { ...arms(164, 14, 10), sp: -8, hp: -32 }], [2.5, { ...arms(30, 14, 50), sp: 2, hp: 0 }]] }),
  'kiss-badge': () => ({ contact: 0.7, dur: 2.0, in: 0.2, out: 0.35, maxv: 2.5, keys: [[0, { RX: 0.08, RY: 0.14, RZ: 0.17, RI: 1, RP: 0.5, sp: 2, hp: 0, hy: 0, Ls: 0, Lo: 14, Le: 30 }], [0.35, { RX: 0.08, RY: 0.15, RZ: 0.17, hp: 26, hy: 8 }], [0.7, { RX: 0.05, RY: 0.29, RZ: 0.21, hp: 34, hy: 9, sp: 8 }], [1.0, { RX: 0.05, RY: 0.28, RZ: 0.21, hp: 32, sp: 6 }], [1.3, { RX: 0.08, RY: 0.14, RZ: 0.2, hp: -6, hy: 0, sp: -6, Ls: 60, Lo: 60, Le: 30 }], [1.7, { RX: 0.08, RY: 0.14, RZ: 0.17, hp: -10, Ls: 120, Lo: 40, Le: 20 }], [2.0, { RX: -0.1, RY: -0.05, RZ: 0.22, hp: 0, sp: 0, Ls: 20, Lo: 14 }]] }),
  airplane: () => ({ contact: 0.4, dur: 3.0, in: 0.25, out: 0.4, keys: [[0, { ...arms(0, 70, 10), rr: 0, sp: 10, hp: -8 }], [0.4, { ...arms(-6, 92, 2), rr: 20, sp: 16, hp: -14, hr: -10 }], [1.0, { rr: -22, hr: 12 }], [1.6, { rr: 22, hr: -12 }], [2.2, { rr: -20, hr: 10 }], [2.7, { ...arms(-4, 90, 4), rr: 6, hr: 0, sp: 12 }], [3.0, { ...arms(0, 30, 20), rr: 0, sp: 4, hp: 0 }]] }),
  hug: () => ({ contact: 0.35, dur: 1.9, in: 0.25, out: 0.4, still: 1, keys: [[0, { ...arms(60, 40, 30), sp: 4, hy: 0, hr: 0 }], [0.35, { LX: 0.12, LY: 0.2, LZ: 0.4, LI: 1, LP: 0.7, RX: -0.06, RY: 0.08, RZ: 0.38, RI: 1, RP: 0.3, sp: 12, hp: 4, hy: 24, hr: -10 }], [0.7, { LY: 0.22, sr: 4 }], [1.0, { LY: 0.14, sr: -4 }], [1.3, { LY: 0.22, sr: 4 }], [1.6, { LY: 0.16, sr: 0 }], [1.9, { LX: 0.2, LY: 0, LZ: 0.35, RX: -0.2, RY: 0, RZ: 0.35, sp: 4, hy: 0, hr: 0 }]] }),
  'high-five': () => ({ contact: 0.34, dur: 0.85, in: 0.12, out: 0.25, keys: [[0, { Rs: 40, Ro: 20, Re: 70, sp: 2, sy: 0 }], [0.18, { Rs: 118, Ro: 24, Re: 62, sy: -14 }], [0.34, { Rs: 138, Ro: 6, Re: 16, sy: 10, sp: 6 }], [0.46, { Rs: 122, Re: 40 }], [0.85, { Rs: 20, Ro: 12, Re: 40, sy: 0, sp: 2 }]] }),
  dance: (o) => ({ contact: 0.3, dur: 3.6, in: 0.3, out: 0.4, still: 1, loop: 1, keys: [], proc(s, t) { const w = t * Math.PI * 2 * 1.05, a = Math.sin(w), b = Math.sin(w * 2), c = Math.cos(w); s('px', a * 0.075); s('py', -0.075 + 0.035 * b); s('rr', a * 9); s('ry', c * 16); s('sr', -a * 13); s('sy', -c * 22); s('hp', -4 + b * 5); s('hy', c * 8); s('sp', 7); s('Ls', 52 + a * 34); s('Rs', 52 - a * 34); s('Lo', 30 + c * 10); s('Ro', 30 - c * 10); s('Le', 86 + b * 14); s('Re', 86 - b * 14); } }),
  lament: () => ({ contact: 0.4, dur: 2.2, in: 0.2, out: 0.4, maxv: 1.2, keys: [[0, { ...hands(0.12, 0.4, 0.14, 0.6), sp: 0, hp: 0, py: 0 }], [0.4, { ...HEADHANDS, sp: -8, hp: -14 }], [0.95, { ...HEADHANDS, sp: 8, hp: 16 }], [1.5, { ...HEADHANDS, sp: 26, hp: 26, py: -0.05 }], [1.9, { ...hands(0.13, 0.3, 0.16, 0.5), sp: 16, hp: 16 }], [2.2, { ...hands(0.2, -0.24, 0.12), sp: 4, hp: 4, py: 0 }]] }),
  protest: () => ({ contact: 0.3, dur: 1.7, in: 0.18, out: 0.35, maxv: 2, keys: [[0, { ...arms(20, 20, 60), Lw: 20, Rw: 20, sp: 4, hp: 0, hy: 0 }], [0.3, { ...arms(42, 50, 52), Lw: 60, Rw: 60, sp: 14, hp: -10 }], [0.6, { ...arms(30, 40, 78), Lw: 60, Rw: 60, hy: 10 }], [0.9, { ...arms(48, 54, 44), Lw: 60, Rw: 60, sp: 16, hy: -10 }], [1.25, { ...arms(36, 46, 70), Lw: 60, Rw: 60, hy: 6 }], [1.7, { ...arms(8, 14, 40), Lw: 0, Rw: 0, sp: 4, hp: 0, hy: 0 }]] }),
  clap: () => ({ contact: 0.2, dur: 1.9, in: 0.18, out: 0.3, keys: [], proc(s, t) { const k = 0.03 + 0.15 * Math.pow(Math.abs(Math.cos(t * Math.PI * 2.4)), 0.8); s('LX', k); s('RX', -k); s('LY', 0.26); s('RY', 0.24); s('LZ', 0.36); s('RZ', 0.36); s('LI', 1); s('RI', 1); s('LP', 0.35); s('RP', 0.35); s('sp', 3); } }),

  // ---- Goleiro ----
  dive(o, a) {
    const s = a.scale, reach = Math.max(0.3, o.reach ?? 2.2), h = cl(o.height ?? 0.35), th = lerp(87, 40, Math.pow(h, 0.8)) * lerp(1, cl((reach - 0.2) / 1.2, 0.3, 1), cl(h * 1.3)), r = th * Math.PI / 180, E = 1.06, c = cl(0.3 + reach * 0.065, 0.34, 0.6), y = (0.16 + h * 2) / s - E * Math.cos(r) - 0.95, d = Math.max(-0.7, reach - E * Math.sin(r) * s), flat = th > 40;
    const land = c + 0.12 + 0.2 * Math.max(0, y + 0.8), L = flat ? 88 : 84;
    return { contact: c, dur: land + 0.55, in: 0.06, out: 0.01, next: 'get-up', root: [[0, 0, 0], [c * 0.45, d * 0.2, 0.05], [c, d, 0.1], [land, d + 0.35, 0.1], [land + 0.3, d + 0.55, 0.1]], keys: [
      [0, { rp: 0, rr: 0, ry: 0, gnd: 0, ...IK1, py: -0.12, jy: 0, sp: 20, sr: 0, sy: 0, hp: -8, hy: 0, hr: 0, Rh: 40, Rk: 60, Ra: 14, Rt: 10, Rf: 0, Lh: 40, Lk: 60, La: 14, Lt: 10, Lf: 0, ...arms(30, 30, 60) }],
      [c * 0.38, { rr: th * 0.26, py: -0.26, ikL: 1, ikR: 0.6, sp: 16, sr: 8, Rh: 50, Rk: 74, Ra: 24, Ls: 30, Rs: 30, Lo: 40, Ro: 46, Le: 40, Re: 40 }],
      [c * 0.66, { rr: th * 0.66, py: lerp(-0.26, y, 0.62), ...IK0, sp: 6, sr: 10, Rh: 34, Rk: 54, Ra: 6, Lh: -6, Lk: 12, La: 20, Lf: 45, Ls: 110, Rs: 116, Lo: 18, Ro: 18, Le: 22, Re: 18 }],
      [c, { rr: th, py: y, ...IK0, sp: -4, sr: 4, hp: -10, hr: 0, Rh: 26, Rk: 48, Ra: 0, Rf: 35, Lh: -8, Lk: 8, La: 16, Lf: 45, gnd: 0, Ls: 168, Rs: 172, Lo: 6, Ro: 4, Le: 6, Re: 4 }],
      [land, { rr: L, rp: 4, py: -0.84, gnd: 1, sp: 4, hp: -4, Rh: 26, Rk: 40, Lh: 6, Lk: 26, La: 14, Ls: 148, Rs: 158, Le: 22, Re: 14 }],
      [land + 0.3, { rr: 84, rp: 8, gnd: 1, sp: 26, hp: 10, Rh: 52, Rk: 76, Lh: 62, Lk: 88, La: 6, Lf: 25, Rf: 20, Ls: 92, Rs: 96, Le: 60, Re: 66 }], [land + 0.55, { ...DOWN, Ls: 70, Rs: 74, Le: 50, Re: 52 }]], lying: 1, holdAt: o.hold ? c : 0 };
  },
  catch(o, a) {
    const y = (0.12 + cl(o.height ?? 0.5) * 2.1) / a.scale, up = Math.max(0, y - 1.95), low = cl((0.75 - y) / 0.7), Y = Math.min(0.78, y - up - 1.2 + low * 0.42);
    return { contact: 0.26, dur: 0.85, in: 0.1, out: 0.25, still: 1, holdAt: 0.26, jump: up > 0.03 ? [0.1, 0.46, up] : null, keys: [[0, { sp: 14, py: -0.08, hp: 0, ...hands(0.14, 0.0, 0.34) }], [0.26, { sp: 14 + low * 48, py: -0.06 - low * 0.34, hp: 8, ...hands(0.095, Y - low * 0.1, 0.42 - Math.max(0, Y - 0.4) * 0.5, 0.2) }], [0.52, { sp: 24 + low * 14, py: -0.1 - low * 0.1, hp: 14, ...hands(0.1, 0.02, 0.21, 0.25) }], [0.85, { sp: 8, py: -0.03, hp: 0, ...hands(0.1, 0.02, 0.21, 0.25) }]] };
  },
  parry(o, a) { const y = (0.3 + cl(o.height ?? 0.8) * 2) / a.scale, up = Math.max(0, y - 1.9), Y = Math.min(0.8, y - up - 1.2); return { contact: 0.26, dur: 0.85, in: 0.08, out: 0.25, jump: up > 0.03 ? [0.09, 0.47, up] : null, keys: [[0, { sp: 12, py: -0.1, hp: 0, ...hands(0.12, 0.1, 0.2) }], [0.13, { sp: 8, py: -0.12, ...hands(0.07, 0.2, 0.2, 0.4) }], [0.26, { sp: 6, py: 0, hp: -12, ...hands(0.055, Y, 0.38, 0.4) }], [0.42, { ...hands(0.08, Y - 0.02, 0.36, 0.4) }], [0.6, { py: -0.12, sp: 16, ...hands(0.2, 0.1, 0.32) }], [0.85, { py: -0.04, sp: 10, hp: 0, ...hands(0.22, -0.1, 0.26) }]] }; },
  punt: () => ({ ...kick(0.66, 1.25, { maxv: 1.6, sup: 1, hold: 0.86 }, [
    [0, { sp: 6, hp: 10, sy: 0, ikR: 1, Rh: 0, Rk: 15, Rt: 0, Ra: 2, Rf: 0, ...hands(0.1, 0.02, 0.24, 0.25), Ls: 30, Lo: 40, Le: 20, Rs: 20, Ro: 30, Re: 20 }], [0.32, { sp: 14, hp: 18, ikR: 1, ...hands(0.09, -0.1, 0.42, 0.2) }], [0.44, { ikR: 0, Rh: -30, Rk: 82, Rf: 40, sp: 6, sy: -16, LX: 0.12, LY: -0.12, LZ: 0.44, LI: 0.9, RX: -0.12, RY: -0.12, RZ: 0.44, RI: 0.9 }], [0.52, { LI: 0, RI: 0, Rh: -22, Rk: 98, Ls: 30, Lo: 74, Rs: -10, Ro: 60 }],
    [0.66, { ikR: 0, Rh: 46, Rk: 18, Rf: 45, sp: 2, sy: 6, Ls: 20, Lo: 82, Rs: -34, Ro: 60 }], [0.78, { ikR: 0, Rh: 98, Rk: 6, Rf: 45, sp: 10, sy: 24, hp: -8, Ls: 40, Lo: 64, Rs: -40, Ro: 56 }], [0.95, { ikR: 0, Rh: 60, Rk: 34, sy: 12 }], [1.12, { ikR: 0.6, Rh: 24, Rk: 28 }], [1.25, { ikR: 1, Rh: 8, Rk: 18, Rf: 0, sp: 4, sy: 0, hp: 0, Ls: 0, Lo: 14, Rs: 0, Ro: 14, LI: 0, RI: 0 }]]), release: 0.5 }),
  'roll-out': () => ({ contact: 0.56, dur: 1.05, in: 0.1, out: 0.25, sup: 1, hold: 0.8, still: 1, release: 0.56, keys: [[0, { sp: 10, sy: 0, py: -0.04, hp: 0, RX: -0.1, RY: 0.02, RZ: 0.24, RI: 1, LX: 0.1, LY: 0.02, LZ: 0.24, LI: 1, Rs: 0, Ro: 14, Re: 14, Ls: 30, Lo: 40, Le: 20 }], [0.3, { sp: 26, sy: -30, py: -0.18, hp: -10, RI: 0, LI: 0, Rs: -56, Ro: 14, Re: 8, Ls: 44, Lo: 34 }], [0.56, { sp: 58, sy: 14, py: -0.36, hp: -34, Rs: 44, Ro: 4, Re: 4, Ls: 10, Lo: 50, RI: 0, LI: 0 }], [0.72, { sp: 44, sy: 20, py: -0.24, Rs: 98, hp: -26 }], [1.05, { sp: 6, sy: 0, py: 0, hp: 0, Rs: 10, Ls: 0, Lo: 14 }]] }),

  // ---- Arbitragem ----
  whistle: () => ({ contact: 0.22, dur: 1.5, in: 0.14, out: 0.3, keys: [[0, { RX: -0.12, RY: 0.1, RZ: 0.24, RI: 1, RP: 0.3, hp: 0, sp: 0, Ls: 0, Lo: 12, Le: 14 }], [0.22, { RX: -0.025, RY: 0.35, RZ: 0.17, hp: -6, sp: -5 }], [0.7, { RX: -0.025, RY: 0.35, RZ: 0.17, hp: 2, sp: 4, Ls: 10 }], [0.95, { RX: -0.12, RY: 0.12, RZ: 0.25, Ls: 84, Lo: 6, Le: 4, sp: 0 }], [1.25, { Ls: 86, Le: 2 }], [1.5, { RX: -0.18, RY: -0.1, RZ: 0.2, Ls: 20, Lo: 12, Le: 14 }]] }),
  card: (o) => ({ contact: 0.72, dur: 2.1, in: 0.16, out: 0.35, still: 1, prop: ['card', { color: o.color || 'yellow' }, 0.36, 1.85], keys: [[0, { Rs: 10, Ro: 12, Re: 30, RX: 0.05, RY: 0.12, RZ: 0.15, RI: 0.6, RP: 0.4, sp: 2, hp: 6, Ls: 0, Lo: 12, Le: 14 }], [0.34, { RX: 0.07, RY: 0.12, RZ: 0.145, RI: 1, hp: 16 }], [0.52, { RX: -0.12, RY: 0.3, RZ: 0.32, RI: 1, hp: 4, Rs: 100, Re: 40 }], [0.72, { RI: 0, Rs: 172, Ro: 10, Re: 3, sp: -4, hp: -6 }], [1.6, { RI: 0, Rs: 170, Ro: 10, Re: 4, sp: -2, hp: 0 }], [2.1, { RI: 0, Rs: 20, Ro: 12, Re: 24, sp: 2, hp: 0 }]] }),
  advantage: () => ({ contact: 0.35, dur: 1.5, in: 0.15, out: 0.35, keys: [[0, { ...arms(20, 24, 40), sp: 4 }], [0.35, { ...arms(78, 22, 10), sp: 8 }], [0.7, { ...arms(98, 28, 8), sp: 2 }], [1.0, { ...arms(80, 22, 10), sp: 6 }], [1.5, { ...arms(10, 14, 30), sp: 3 }]] }),
  flag: () => ({ contact: 0.3, dur: 2.2, in: 0.14, out: 0.35, still: 1, prop: ['linesflag', {}, 0, 9], keys: [[0, { Rs: 30, Ro: 14, Re: 20, hp: 0, sp: 2 }], [0.3, { Rs: 174, Ro: 7, Re: 2, sp: -3 }], [1.75, { Rs: 172, Ro: 8, Re: 3 }], [2.2, { Rs: 20, Ro: 12, Re: 14, sp: 2 }]] }),

  // ---- Apoio ----
  kneel: (o) => ({ contact: 0.55, dur: o.duration || 3.2, in: 0.3, out: 0.3, still: 1, keys: [[0, { gnd: 0, ...IK1, py: 0, rp: 4, sp: 14, hp: 8, Lh: 40, Lk: 50, La: 6, Lf: 0, Rh: 0, Rk: 60, Ra: 4, Rf: 20, ...hands(0.12, -0.1, 0.35) }], [0.25, { gnd: 0.8, ...IK0, py: -0.3, sp: 24 }], [0.55, { gnd: 1, rp: 10, sp: 34, hp: 14, Lh: 98, Lk: 96, Lf: -6, Rh: 4, Rk: 98, Rf: 48, ...hands(0.1, -0.22, 0.42) }], ...[0.9, 1.25, 1.6, 1.95, 2.3].filter((t) => t < (o.duration || 3.2) - 0.8).map((t, i) => [t, { ...hands(0.09, i % 2 ? -0.2 : -0.28, 0.44 - (i % 2) * 0.07), sp: 34 + (i % 2) * 4 }]), [(o.duration || 3.2) - 0.7, { gnd: 1, ...IK0, rp: 10, sp: 30, Lh: 98, Lk: 96, Rh: 4, Rk: 98 }], [(o.duration || 3.2) - 0.3, { gnd: 1, ...IK0, rp: 14, sp: 20, Lh: 50, Lk: 56, Rh: -6, Rk: 42, Rf: 28, ...hands(0.2, -0.1, 0.3) }], [(o.duration || 3.2) - 0.12, { ...IK1, gnd: 0.3 }], [o.duration || 3.2, { gnd: 0, rp: 2, sp: 4, hp: 0, py: -0.01, ...IK1 }]] }),
  'raise-board': (o) => ({ contact: 0.6, dur: o.duration || 3, in: 0.2, out: 0.4, still: 1, keys: [], proc(s, t, k) { s('sp', -4 * k); s('hp', -6 * k); }, board: 1 }),
  'wave-on': () => ({ contact: 0.3, dur: 1.4, in: 0.15, out: 0.3, keys: [[0, { Rs: 50, Ro: 30, Re: 30, sy: 0, sp: 4 }], [0.3, { Rs: 104, Ro: 34, Re: 18, sy: -12 }], [0.52, { Rs: 122, Ro: 12, Re: 106, sy: 8 }], [0.76, { Rs: 104, Ro: 34, Re: 18, sy: -12 }], [0.98, { Rs: 122, Ro: 12, Re: 106, sy: 8 }], [1.4, { Rs: 30, Ro: 14, Re: 40, sy: 0 }]] }),
};
/** Chute parado ou correndo: pé de apoio planta ao lado da bola, a outra perna é livre. */
function kick(contact, dur, o, keys) { for (const [t, k] of keys) if (k.ikR === undefined) k.ikR = t >= dur - 0.001 ? 1 : t > contact + 0.2 && t < dur ? 0.35 : 0; return { contact, dur, in: 0.07, out: Math.min(0.26, dur - contact - 0.1), sup: 1, hold: contact + 0.16, keys, ...o }; }
function bigKick(c, d, p, o) {
  return kick(c, d, { plant: 1, maxv: 3.2, hold: c + 0.2 }, [
    [0, { Rh: 0, Rk: 20, Rt: 0, Ra: 3, Rf: 0, sy: 0, sr: 0, rr: 0, sp: 6, py: 0, Ls: 0, Lo: 24, Le: 25, Rs: 0, Ro: 20, Re: 35, hp: 8 }],
    [c * 0.42, { Rh: -20, Rk: 46, Rf: 20, sy: -16, rr: -4, Ls: 10, Lo: 66, Rs: -26, Ro: 34, py: -0.02 }],
    [c * 0.68, { Rh: -46 * p, Rk: 104 * p, Rf: 42, Ra: 10, sy: -30, rr: -10, sp: 0, Ls: 26, Lo: 94, Le: 16, Rs: -40, Ro: 40, py: -0.05, hp: 12 }],
    [c * 0.88, { Rh: 0, Rk: 84 * p, Rf: 45, Ra: -2, sy: -10, rr: -12, sp: o.sp * 0.6, Ls: 24, Lo: 86, py: -0.06, hp: 20 }],
    [c, { Rh: 26, Rk: 24, Rf: 45, Ra: -9, sy: 6, rr: -12, sp: o.sp, Ls: 14, Lo: 78, Rs: -34, py: -0.055, hp: 20 }],
    [c + 0.1, { Rh: 74 * (o.high || 1), Rk: 6, Rf: 45, Ra: -10, sy: 24, rr: -9, sp: o.sp + 6, Ls: 20, Lo: 46, Rs: -52, Ro: 46, py: -0.01, hp: 4 }],
    [c + 0.22, { Rh: 90 * (o.high || 1), Rk: 16, Rf: 40, sy: 30, rr: -5, sp: o.sp + 8, Ls: 38, Lo: 26, Le: 40, Rs: -46, hp: -2 }],
    [c + 0.4, { Rh: 42, Rk: 40, Rf: 15, sy: 12, rr: 0, Ls: 18, Lo: 20, Rs: -14, Ro: 26 }], [d, { Rh: 12, Rk: 22, Rf: 0, Ra: 2, sy: 0, sp: 5, py: 0, Ls: 0, Lo: 14, Rs: 0, Ro: 14, hp: 0 }]]);
}

/** Poses-base: (s, t, a) escreve os canais; t em segundos, a é o ator. width/stride/arm mudam a locomoção. */
export const STANCES = {
  play: {},
  ready: { width: 0.17, fn(s, t, a) { const b = Math.sin(t * 7 + a.ph) * (1 - a.mv); s('py', -0.12 + b * 0.012); s('sp', 20); s('hp', -14); const k = 1 - a.run; if (k > 0.3) { s('Ls', 22 + b * 3); s('Rs', 22 - b * 3); s('Lo', 34); s('Ro', 34); s('Le', 52); s('Re', 52); } } },
  keeper: { width: 0.2, fn(s, t, a) { const b = Math.sin(t * 5.5 + a.ph) * (1 - a.mv); s('py', -0.13 + b * 0.016); s('sp', 22); s('hp', -16); if (a.run < 0.7) { s('Ls', 26 + b * 3); s('Rs', 26 + b * 3); s('Lo', 32); s('Ro', 32); s('Le', 66); s('Re', 66); s('Lw', -10); s('Rw', -10); } } },
  dribble: { stride: 0.8, fn(s, t, a) { s('hp', a.run > 0.5 ? 6 : 14); s('Lo', 26); s('Ro', 26); } },
  lineup: { width: 0.075, fn(s, t, a) { s('sp', -3); s('hp', -4); s('LX', 0.05); s('LY', -0.32); s('LZ', -0.17); s('LI', 1); s('LP', 0.35); s('RX', -0.05); s('RY', -0.29); s('RZ', -0.19); s('RI', 1); s('RP', 0.35); } },
  down: { full: 1, fn(s, t, a) { for (const k in DOWN) s(k, DOWN[k]); const w = Math.sin(t * 2.4 + a.ph); s('rr', 84 + w * 5); s('Rh', 62 + w * 5); s('Lh', 84 + w * 5); s('sp', 34 + w * 4); s('hp', 20 - w * 8); } },
  wall: { width: 0.07, fn(s, t, a) { s('sp', 6); s('hp', 6); s('py', -0.03); s('LX', 0.03); s('LY', -0.34); s('LZ', 0.17); s('LI', 1); s('LP', 0.2); s('RX', -0.03); s('RY', -0.37); s('RZ', 0.18); s('RI', 1); s('RP', 0.2); } },
  party: { width: 0.13, fn(s, t, a) { const b = a.beat * Math.PI * 2 + (a.ph % 0.6), j = Math.abs(Math.sin(b / 2)), amp = 0.2 * (a.ph < 3 && Math.floor(b / 2 / Math.PI) % 2 ? 0.2 : 1) * (0.65 + 0.35 * Math.sin(a.ph * 5)) * a.soft; s('jy', Math.max(0, j - 0.22) * amp * 1.3); s('py', -0.1 * Math.max(0, 1 - j * 2.2) - 0.015); s('sp', -4 + (1 - j) * 12); s('hp', -10); const v = Math.floor(a.ph * 1.6) % 3; if (v === 0) { s('Ls', 148 + j * 18); s('Rs', 148 + j * 18); s('Lo', 26); s('Ro', 26); s('Le', 40 - j * 26); s('Re', 40 - j * 26); } else if (v === 1) { s('Rs', 120 + j * 46); s('Ro', 16); s('Re', 76 - j * 60); s('Ls', 20); s('Lo', 24); s('Le', 70); } else { s('Ls', 150); s('Rs', 150); s('Lo', 34 + 16 * Math.sin(b / 2)); s('Ro', 34 - 16 * Math.sin(b / 2)); s('Le', 12); s('Re', 12); s('sr', 9 * Math.sin(b / 2)); } } },
  tense: { fn(s, t, a) { const w = Math.sin(t * 1.3 + a.ph); for (const k in HEADHANDS) s(k, HEADHANDS[k]); s('sp', 5 + w * 3); s('hp', 5 + w * 4); s('sr', w * 2); s('py', -0.02); } },
  sit: { full: 1, fn(s, t, a) { const w = Math.sin(t * 1.1 + a.ph); s('gnd', 0); s('py', -0.44); s('rp', 0); s('sp', 13 + w * 2); s('hp', -8 + w * 2); s('ikL', 0); s('ikR', 0); s('Lh', 86); s('Rh', 86); s('Lk', 84); s('Rk', 88); s('La', 9); s('Ra', 9); s('Lf', 2); s('Rf', 2); s('LX', 0.13); s('LY', -0.2); s('LZ', 0.36); s('LI', 1); s('RX', -0.13); s('RY', -0.2); s('RZ', 0.36); s('RI', 1); s('LP', 0.25); s('RP', 0.25); } },
  drum: { width: 0.14, drum: 1, fn(s, t, a) { const b = a.beat * Math.PI * 2; s('py', -0.03 + 0.022 * Math.cos(b)); s('px', 0.035 * Math.sin(b / 2)); s('sr', 5 * Math.sin(b / 2)); s('rr', 2 * Math.sin(b / 2)); s('hp', 4 + 7 * Math.max(0, Math.cos(b))); s('sp', -2); s('sy', 5 * Math.sin(b / 2)); } },
  wave: { width: 0.19, wave: 1, fn(s, t, a) { const w = t * 2.5 + a.ph; s('sr', -11 * Math.sin(w)); s('rr', 4 * Math.sin(w)); s('sy', -10 * Math.cos(w)); s('px', -0.04 * Math.sin(w)); s('sp', -5); s('hp', -12); s('py', -0.05); } },
  lean: { fn(s, t, a) { const w = Math.sin(t * 0.8 + a.ph); s('rp', 5); s('pz', -0.13); s('sp', 24 + w * 1.5); s('hp', -14 + w * 2); s('py', -0.035); s('sy', w * 3); s('LX', 0.17); s('LY', -0.12); s('LZ', 0.34); s('LI', 1); s('LP', 0.75); s('RX', -0.09); s('RY', -0.1); s('RZ', 0.37); s('RI', 1); s('RP', 0.75); } },
};
