// Poses da gente da imprensa, somadas às de actors-moves.js com o prefixo "pr-". Módulo puro (mesmas convenções de canais de lá).
// Quem segura equipamento deixa o lugar dele em `a.gear` = { p: [x, y, z], r: matriz 3×3 por linhas }, em metros do corpo e no referencial do ator:
// as mãos vão até lá e press-mesh.js desenha a peça no mesmo ponto.
import { STANCES } from './actors-moves.js';

const sin = Math.sin, cos = Math.cos, D = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, fr = (v) => v - Math.floor(v);
const hash = (n) => fr(sin(n * 127.1 + 311.7) * 43758.5453), no = (t, k = 0) => { const i = Math.floor(t), u = sm(t - i); return lerp(hash(i + k * 57.3), hash(i + 1 + k * 57.3), u) * 2 - 1; };
/** Valor que persegue o alvo dado pelas opções da pose, para trocar de gesto sem trocar de pose. */
const chase = (a, k, to, t, rate = 7) => { const K = a.prk || (a.prk = {}), q = K[k] || (K[k] = { v: to, t }), dt = cl(t - q.t, 0, 0.2); q.t = t; q.v += (to - q.v) * (1 - Math.exp(-dt * rate)); return q.v; };
const hand = (s, q, x, y, z, p, i = 1) => { s(q + 'X', x); s(q + 'Y', y); s(q + 'Z', z); s(q + 'P', p); s(q + 'I', i); };
const sway = (s, t, a, k = 1) => { const w = no(t * 0.2, a.i + 20); s('px', 0.035 * w * k * (1 - a.mv)); s('rr', -2 * w * k); s('sr', 3 * w * k); };
/** Quadril sobre um assento de altura h, em unidades de cena. */
const seat = (s, h, a, rp = 0) => { s('gnd', 0); s('jy', 0); s('ikL', 0); s('ikR', 0); s('py', h / a.scale + 0.125 - 0.95); s('rp', rp); };
const legs = (s, h, k, o, f = 2) => { s('Lh', h); s('Rh', h + 1); s('Lk', k); s('Rk', k + 3); s('La', o); s('Ra', o); s('Lf', f); s('Rf', f); };

/** Monta a matriz por linhas de um giro em y (yaw) e depois em x (pitch > 0 aponta para baixo). */
const turn = (r, yaw, pitch) => { const a = cos(yaw), b = sin(yaw), e = cos(pitch), f = sin(pitch); r[0] = a; r[1] = b * f; r[2] = b * e; r[3] = 0; r[4] = e; r[5] = -f; r[6] = -b; r[7] = a * f; r[8] = a * e; return r; };
const at = (g, x, y, z) => { const r = g.r; return [g.p[0] + r[0] * x + r[1] * y + r[2] * z, g.p[1] + r[3] * x + r[4] * y + r[5] * z, g.p[2] + r[6] * x + r[7] * y + r[8] * z]; };
const gear = (a) => a.gear || (a.gear = { p: [0, 0, 0], r: new Float64Array(9) });
/** Ponto do osso b (posição e giro já resolvidos pelo ator) em metros do corpo. */
const bone = (a, b, x, y, z) => { const R = a.R[b], T = a.T[b]; return [T[0] + R[0] * x + R[1] * y + R[2] * z, T[1] + R[3] * x + R[4] * y + R[5] * z, T[2] + R[6] * x + R[7] * y + R[8] * z]; };

const POSES = {
  /** Repórter. ask 0..1: 1 fala no próprio microfone, 0 estica o braço para o entrevistado; idle: microfone no peito, olhando o jogo. */
  'pr-mic': { width: 0.12, fn(s, t, a, o) {
    const k = chase(a, 'ask', o.idle ? 0.6 : o.ask ?? 0, t), q = chase(a, 'idle', o.idle ? 1 : 0, t), b = no(t * 2.1, a.i), far = o.reach ?? 0.47; sway(s, t, a, 0.8); s('sp', lerp(7, 2, k)); s('hp', lerp(2, -2, k) + 3 * no(t * 0.8, 3) + 3 * k * Math.abs(sin(t * 3.4))); s('hy', 7 * no(t * 0.35, a.i)); s('hr', 4 * no(t * 0.3, 5));
    hand(s, 'R', lerp(lerp(-0.03, -0.035, k), -0.1, q), lerp(lerp(0.27, 0.13, k), 0.05, q), lerp(lerp(far, 0.25, k), 0.25, q), lerp(0.05, 0.2, k)); s('Rq', lerp(-6, 10, k));
    if (o.ear) hand(s, 'L', 0.12, 0.43, 0.06, 0.9); else hand(s, 'L', lerp(0.13, 0.2 + 0.07 * b, k * (1 - q)), lerp(-0.02, 0.02 + 0.07 * no(t * 2.6, 7), k * (1 - q)), lerp(0.24, 0.33, k * (1 - q)), 0.2); s('Lq', 10 + 20 * b * k); } },
  /** Cinegrafista com a câmera no ombro direito. */
  'pr-cam': { width: 0.17, fn(s, t, a, o) { sway(s, t, a, 0.35); s('sp', 1 + no(t * 0.4, 1)); s('py', -0.03); s('hr', 9); s('hy', -7); s('hp', 3); s('Lq', 0); s('Rq', 0); const g = gear(a); a.gtilt = chase(a, 'tilt', o.tilt || 0, t, 4); g.p[1] = 0; },
    hands(t, a) { const g = gear(a), R = a.R[2], q = Math.atan2(R[2], R[8]); g.p = bone(a, 2, -0.155, 0.375, 0.13); turn(g.r, q - 0.05, (a.gtilt || 0) + 0.02 * no(t * 0.7, 2)); return [[...at(g, 0.07, -0.05, 0.33), 0.05], [...at(g, -0.075, -0.06, 0.2), 0.05]]; } },
  /** Cinegrafista atrás do tripé: as mãos nas varetas. A peça é fixa no chão. */
  'pr-tripod': { width: 0.15, fn(s, t, a) { sway(s, t, a, 0.5); s('sp', 9); s('hp', 6 + 2 * no(t * 0.4, 1)); s('hr', 4); hand(s, 'L', 0.15, 0.03, 0.4, 0.15); hand(s, 'R', -0.15, 0.05, 0.38, 0.15); s('Lq', 0); s('Rq', 0); } },
  /** Fotógrafo no banquinho (height), com a teleobjetiva. up 0..1: máquina no colo ou no olho; aim: giro para o lance, em radianos. */
  'pr-photo': { full: 1, fn(s, t, a, o) { const u = a.gup = chase(a, 'up', o.up ? 1 : 0, t, 9); seat(s, o.height ?? 0.4, a, 4); legs(s, 84, 82, 22, 4); s('sp', lerp(16, 12, u) + no(t * 0.4, a.i)); s('hp', lerp(-6 + 5 * no(t * 0.4, 2), 5, u)); s('hy', 14 * no(t * 0.3, a.i) * (1 - u)); s('sy', chase(a, 'aim', cl(o.aim || 0, -0.8, 0.8), t, 5) / D); s('Lq', 6); s('Rq', 6); },
    hands: (t, a) => shoot(t, a) },
  /** O mesmo fotógrafo em pé (coletiva, zona mista). */
  'pr-snap': { width: 0.15, fn(s, t, a, o) { const u = a.gup = chase(a, 'up', o.up === 0 ? 0 : 1, t, 9); sway(s, t, a, 0.6); s('py', -0.04 * u); s('sp', lerp(4, 8, u)); s('hp', lerp(0, 4, u)); s('Lq', 6); s('Rq', 6); }, hands: (t, a) => shoot(t, a) },
  /** Locutor à mesa (height do banco), microfone na mão. heat 0..1: do bom-dia ao lance de perigo. */
  'pr-desk': { full: 1, fn(s, t, a, o) {
    const h = chase(a, 'heat', o.heat ?? 0.3, t, 4), b = no(t * (1.6 + 2.2 * h), a.i), w = no(t * (0.35 + h), 4); seat(s, o.height ?? 0.46, a, lerp(2, 9, h)); legs(s, 84, 84, 13); s('sp', lerp(4, 17, h) + 3 * b * h); s('sy', 7 * w); s('hp', lerp(-3, -15, h) + 4 * Math.abs(sin(t * (3 + 3 * h)))); s('hy', 16 * w); s('hr', 5 * b * h);
    hand(s, 'R', -0.04, 0.13, 0.25, 0.2); s('Rq', 10); if (h > 0.55) { s('LI', 0); s('Ls', 96 + 34 * b); s('Lo', 26); s('Le', 34 - 20 * b); s('Lq', -10); } else { hand(s, 'L', 0.17 + 0.05 * b * h, -0.2 + 0.1 * h * (1 + b), 0.4, 0.3); s('Lq', 20); } } },
  /** Comentarista de ocasião: sentado no isopor (height), radinho colado na orelha, conferindo se a transmissão está saindo. */
  'pr-radio': { full: 1, fn(s, t, a, o) { const w = no(t * 0.4, a.i); seat(s, o.height ?? 0.47, a, -3); legs(s, 82, 78, 15); s('sp', 10 + 3 * w); s('hp', 4 + 5 * Math.abs(sin(t * 1.7)) * sm(no(t * 0.3, 2) + 0.4)); s('hr', 13); s('hy', 8 * w); hand(s, 'R', -0.15, 0.42, 0.09, 0.45); s('Rq', 20); hand(s, 'L', 0.14, -0.22, 0.34, 0.3); s('Lq', 24); } },
  /** "Gooool": de pé, cabeça jogada para trás, microfone na boca e a outra mão lá em cima, até faltar ar. */
  'pr-gol': { width: 0.15, fn(s, t, a) { const v = sin(t * 31) * 0.8, w = sin(t * 2.2); s('sp', -13 + 3 * w); s('hp', -23 + v); s('hr', 3 * w); s('px', 0.03 * w); s('py', -0.03 + 0.02 * sin(t * 6)); hand(s, 'R', -0.03, 0.2, 0.24, 0.35); s('Rq', 14); s('Ls', 150 + 12 * w); s('Lo', 24); s('Le', 20 - 12 * w); s('Lq', -12); } },
  /** Dono do canal: ajeita o celular no tripé; turn 1: de costas para ele, gravando a própria reação. */
  'pr-film': { width: 0.13, fn(s, t, a) { const k = sm(no(t * 0.24, a.i) * 2 + 0.4); sway(s, t, a); s('sp', 5 + 6 * k); s('hp', 6 + 5 * k); s('hy', 8 * no(t * 0.4, 2)); hand(s, 'R', -0.05, lerp(-0.16, 0.12, k), lerp(0.26, 0.42, k), 0.2); hand(s, 'L', 0.16, lerp(-0.22, 0.06, k), lerp(0.18, 0.38, k), 0.25); } },
  'pr-vlog': { width: 0.15, fn(s, t, a) { const b = no(t * 2.6, a.i), c = no(t * 2.9, 6); s('sp', -2 + 6 * Math.abs(b)); s('hp', -6 + 6 * Math.abs(sin(t * 4))); s('hy', 12 * no(t * 0.8, 1)); s('hr', 8 * c); s('sy', 8 * b); s('py', -0.03 + 0.02 * sin(t * 5)); s('Ls', 58 + 34 * b); s('Lo', 34 + 18 * c); s('Le', 66 - 30 * b); s('Rs', 84 + 30 * c); s('Ro', 26 + 16 * b); s('Re', 40 - 26 * c); s('Lq', 20 * b); s('Rq', 20 * c); } },
  /** Jornalista na cadeira. up: mão levantada; ask: microfone na boca, perguntando; senão anota no bloquinho. */
  'pr-seat': { full: 1, fn(s, t, a, o) {
    const u = chase(a, 'up', o.up ? 1 : 0, t, 8), k = chase(a, 'ask', o.ask ? 1 : 0, t, 7), w = (1 - u) * (1 - k), j = sin(t * 11 + a.ph) * 0.012; seat(s, o.height ?? 0.41, a, -2 + 4 * u); legs(s, 86, 84, 7); s('sp', lerp(12, 3, Math.max(u, k)) + no(t * 0.5, a.i)); s('hp', lerp(lerp(20, -4, sm(no(t * 0.23, a.i) * 2 + 0.6)), -5, Math.max(u, k))); s('hy', 8 * no(t * 0.3, a.i));
    if (u > 0.5) { const v = no(t * 2, a.i); s('RI', 0); s('Rs', 160 + 8 * v); s('Ro', 10 + 5 * v); s('Re', 12 + 10 * v); s('Rq', -6); } else if (k > 0.35) hand(s, 'R', -0.04, 0.13, 0.25, 0.2); else hand(s, 'R', -0.02 + j * w, -0.11 + 0.01 * no(t * 3, 2), 0.29, 0.3); hand(s, 'L', 0.11, lerp(-0.16, -0.2, 1 - w), 0.3, 0.3); s('Lq', 20); s('Rq', u > 0.5 ? -6 : 26); } },
  /** Treinador à mesa da coletiva (assento height, tampo `top`). talk 0..1 gesticula; sad 0..1 fala para baixo; lean: chega perto do microfone. */
  'pr-coach': { full: 1, fn(s, t, a, o) {
    const n = chase(a, 'talk', o.talk ?? 0, t, 5), d = chase(a, 'sad', o.sad ?? 0, t, 4), e = chase(a, 'lean', o.lean ?? 0, t, 5), b = no(t * 1.8, a.i), c = no(t * 2.2, 5); seat(s, o.height ?? 0.44, a, 3 + 6 * e); legs(s, 84, 84, 10); s('sp', 9 + 9 * e + 5 * d + 2 * b * n); s('sy', 6 * c * n * (1 - d)); s('hp', -5 - 7 * e + 17 * d + 4 * n * Math.abs(sin(t * 3))); s('hy', lerp(13, 6, d) * no(t * 0.4, 2)); s('hr', 4 * no(t * 0.5, 3));
    const g = n * (1 - 0.7 * d); hand(s, 'L', 0.17 + 0.08 * g * (1 + b), -0.21 + 0.19 * g * (1 + 0.6 * b), 0.4 - 0.03 * g, 0.25); hand(s, 'R', -0.13 - 0.05 * g * (1 + c), -0.21 + 0.13 * g * (1 + c), 0.41, 0.25); s('Lq', 18 + 18 * b * g); s('Rq', 18 + 18 * c * g); } },
  /** Craque dando entrevista, mãos na cintura e fôlego curto. sad: cabisbaixo. */
  'pr-star': { width: 0.15, fn(s, t, a, o) {
    const d = chase(a, 'sad', o.sad ?? 0, t, 4), n = chase(a, 'talk', o.talk ?? 0, t, 5), puff = sin(t * 4.6), b = no(t * 1.9, a.i), c = no(t * 2.3, 4); sway(s, t, a, 0.7); s('sp', 3 + 1.8 * puff + 7 * d); s('hp', lerp(-3, 21, d) + 3 * n * Math.abs(sin(t * 3.2)) - 9 * d * n * sm(no(t * 0.5, 1))); s('hy', lerp(8, 12, d) * no(t * 0.4, 2)); s('hr', 5 * no(t * 0.45, 3)); s('py', -0.012 + 0.006 * puff);
    hand(s, 'L', 0.2, -0.3, 0.05, 0.75); if (n > 0.5 && d < 0.5) { s('RI', 0); s('Rs', 40 + 22 * b); s('Ro', 22 + 12 * c); s('Re', 76 - 26 * b); s('Rw', 22); } else hand(s, 'R', -0.2, -0.3, 0.05, 0.75); s('Rq', 14); } },
  /** Companheiro fazendo chifrinho no craque, que está à direita dele: braço direito levantado, na ponta do pé, rindo. */
  'pr-horns': { width: 0.12, fn(s, t, a) { const w = sin(t * 7); s('sp', 6); s('sr', -5); s('hp', -6 + 3 * Math.abs(w)); s('hr', 10 + 3 * w); s('hy', 14); s('py', 0.01); s('Rs', 120 + 4 * w); s('Ro', 4); s('Re', 40 + 7 * w); s('Rw', -30); s('Rq', 10 * w); s('Ls', -4); s('Lo', 12); s('Le', 40); } },
};
/** Máquina no olho ou no colo, com as duas mãos nela. */
function shoot(t, a) {
  const g = gear(a), u = sm(a.gup ?? 1), e = bone(a, 4, 0.0, 0.135, 0.17), l = bone(a, 2, 0, -0.1, 0.25), R = a.R[4], C2 = a.R[2], q = lerp(Math.atan2(C2[2], C2[8]), Math.atan2(R[2], R[8]), u); for (let i = 0; i < 3; i++) g.p[i] = lerp(l[i], e[i], u); turn(g.r, q, lerp(1.3, 0.06, u) + 0.012 * no(t * 1.4, a.i)); return [[...at(g, 0.02, -0.055, 0.22), 0.1], [...at(g, -0.085, -0.02, 0.0), 0.12]];
}
for (const k in POSES) if (!STANCES[k]) STANCES[k] = POSES[k];
export const PRESS_POSES = Object.keys(POSES);
