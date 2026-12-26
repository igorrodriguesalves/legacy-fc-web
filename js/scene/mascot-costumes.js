// Fantasias dos mascotes: uma por espécie de js/sim/mascot.js, montadas com registerCostume (actors-look.js) nos mesmos 17 ossos dos atores.
// Gente de fantasia, não bicho de verdade: cabeção, barriga, luva e pé de pelúcia, com a camisa e o calção do clube por cima.
//
// Tintas (cada vértice aponta um SLOT, que setLook pinta por ator):
//   pelo → hair      barriga, focinho → skin      detalhe do bicho (crista, casco, pinta) → cap      segunda cor fixa (bico, chifre, língua) → shin
//   camisa → shirt   gola, barra, faixa → trim    calção → shorts      luva e pé → boot      branco do olho e dente → sole      preto → dark
// mascotLook(m) devolve o que passar a actors.setLook para vestir o mascote `m` (o objeto de mascotOf / mascotInfo).
// Custo: a fantasia é uma malha à parte (duas chamadas de desenho quando há alguém vestido em quadro: corpo e sombra), de 2 a 3 mil triângulos.
import { registerCostume } from './actors-look.js';
import { SLOT as S } from './actors-body.js';
import { PART } from './actors-look-mesh.js';

const FUR = S.hair, BELLY = S.skin, DET = S.cap, EX = S.shin, WHITE = S.sole, DARK = S.dark, HEAD = 4, HIP = 0;
const ss = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const torso = (P) => (P[1] < 1.1 ? [0, 1, ss(0.9, 1.1, P[1])] : [1, 2, ss(1.1, 1.28, P[1])]);
const armBone = (U) => (P) => [U, U + 1, 1 - ss(1.07, 1.2, P[1])], legBone = (H) => (P) => [H, H + 1, 1 - ss(0.39, 0.55, P[1])];

/** Cabeção de mascote: o que é preso ao osso da cabeça cresce BIG vezes em volta do pescoço. */
const BIG = 1.52, NECK = 1.5, up = (y) => NECK + (y - NECK) * BIG;
const grow = (t) => ({
  tube: (T, C, bone, slot, o = {}) => (bone === HEAD ? t.tube(T.map(([y, x, f, b = f]) => [up(y), x * BIG, f * BIG, b * BIG]), C, bone, slot, { ...o, cx: (o.cx || 0) * BIG, cz: (o.cz || 0) * BIG }) : t.tube(T, C, bone, slot, o)),
  ball: (c, r, bone, slot, o) => (bone === HEAD ? t.ball([c[0] * BIG, up(c[1]), c[2] * BIG], r.map((v) => v * BIG), bone, slot, o) : t.ball(c, r, bone, slot, o)),
});
/** Cone ou rabo por pontos [x, y, z, raio]: `ref` é um eixo que não pode ser paralelo ao rumo da peça. */
function horn(m, P, bone, slot, { pelo = 0, seg = 7, ref } = {}) {
  if (bone === HEAD) P = P.map(([x, y, z, r]) => [x * BIG, up(y), z * BIG, r * BIG]);
  const a = P[0], b = P.at(-1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ax = Math.abs(d[0]), ay = Math.abs(d[1]), az = Math.abs(d[2]);
  m.rope(P, seg, bone, PART.costume, { u: slot, w: pelo, ref: ref || (az >= ax && az >= ay ? [0, 1, 0] : ay >= ax ? [0, 0, 1] : [0, 1, 0]) });
}
/** Olho de pelúcia: branco grande, pupila preta na direção `d` e um ponto de brilho no alto (é ele que dá vida ao bicho). */
function eye(t, x, y, z, r, d = [0, 0, 1], o = {}) {
  r *= o.big ?? 1.24; const f = (k) => 1 - 0.45 * Math.abs(d[k]), w = o.white ?? WHITE; t.ball([x, y, z], [r * f(0), r * 1.12 * f(1), r * f(2)], HEAD, w, { pelo: 0, lados: 11, voltas: 8 });
  const q = r * (o.pupil ?? 0.58), k = Math.sign(x) || 1, px = x + d[0] * r * 0.5 - k * r * 0.1, py = y + d[1] * r * 0.5 + (o.dy || 0), pz = z + d[2] * r * 0.5; t.ball([px, py, pz], [q * (1 - 0.5 * Math.abs(d[0])), q * 1.14, q * (1 - 0.5 * Math.abs(d[2]))], HEAD, DARK, { pelo: 0, lados: 9, voltas: 6 });
  t.ball([px + q * 0.3 + d[0] * q * 0.34, py + q * 0.46, pz + d[2] * q * 0.42], [q * 0.27, q * 0.27, q * 0.2], HEAD, WHITE, { pelo: 0, lados: 6, voltas: 4 });
}
/** Boca sorrindo: um risco escuro em arco, colado no focinho. w: meia-largura; c: quanto o canto sobe; b: quanto a curva do focinho recua nos cantos. */
function smile(m, y, z, w, c = 0.03, b = 0.03, slot = DARK, r = 0.0085) { const P = []; for (let k = 0; k <= 8; k++) { const u = k / 4 - 1; P.push([u * w, y + c * u * u, z - b * u * u, r * (1.15 - 0.45 * u * u)]); } horn(m, P, HEAD, slot, { seg: 5, ref: [0, 1, 0] }); }
/** Sobrancelha grossa em arco, para dar cara de gente ao bicho. up: quanto a ponta de fora cai (alegre) ou, negativo, a de dentro sobe (preocupado). */
function brows(m, x, y, z, w = 0.042, up = 0.012, slot = DARK) { for (const q of [1, -1]) horn(m, [[q * (x - w), y + 0.004 - Math.min(0, up), z, 0.007], [q * x, y + 0.02, z + 0.004, 0.0115], [q * (x + w), y + 0.004 - Math.abs(up), z - 0.014, 0.006]], HEAD, slot, { seg: 5, ref: [0, 0, 1] }); }
const eyes = (t, x, y, z, r, o) => { eye(t, x, y, z, r, [0, 0, 1], o); eye(t, -x, y, z, r, [0, 0, 1], o); };

/**
 * Corpo de pelúcia com o uniforme. K: fat (barriga), top/hip (tinta da camisa e do calção), arm, leg, hand, foot (tintas), sleeve (manga curta),
 * footL (comprimento do pé), footW, handR, long (manga comprida: braço na cor da camisa), pants (perna na cor do calção).
 */
function plush(t, K = {}) {
  const { fat = 1, top = S.shirt, hip = S.shorts, arm = FUR, leg = FUR, hand = S.boot, foot = S.boot, sleeve = true, footL = 0.2, footW = 0.118, handR = 0.092, long = false, pants = false, crest = true } = K, f = fat * 1.05, FL = footL * 1.22, FW = footW * 1.16, HR = handR * 1.2;
  t.tube([[0.64, 0.17 * f, 0.15 * f], [0.73, 0.25 * f, 0.225 * f, 0.21 * f], [0.87, 0.268 * f, 0.268 * f, 0.234 * f]], 16, torso, hip);
  t.tube([[0.835, 0.287 * f, 0.29 * f, 0.254 * f], [0.885, 0.294 * f, 0.301 * f, 0.26 * f]], 16, torso, S.trim, { tampa: false });
  t.tube([[0.87, 0.284 * f, 0.289 * f, 0.252 * f], [0.98, 0.306 * f, 0.326 * f, 0.266 * f], [1.12, 0.302 * f, 0.326 * f, 0.262 * f], [1.27, 0.26 * f, 0.262 * f, 0.225 * f], [1.4, 0.215, 0.185, 0.166], [1.5, 0.14, 0.13]], 16, torso, top);
  t.tube([[1.455, 0.158, 0.148], [1.53, 0.142, 0.132]], 12, 3, S.trim, { tampa: false });
  if (crest) { const z = 0.255 * f + 0.012; t.ball([0.115, 1.245, z - 0.012], [0.066, 0.075, 0.03], 2, WHITE, { pelo: 0, lados: 10, voltas: 6 }); t.ball([0.115, 1.247, z - 0.002], [0.052, 0.06, 0.027], 2, S.trim, { pelo: 0, lados: 10, voltas: 6 }); t.ball([0.115, 1.247, z + 0.012], [0.024, 0.024, 0.017], 2, top, { pelo: 0, lados: 7, voltas: 4 }); } // escudo de feltro costurado no peito
  for (const q of [1, -1]) {
    const U = q > 0 ? 5 : 8, H = q > 0 ? 11 : 14;
    t.tube([[0.9, 0.074, 0.074], [1.0, 0.086, 0.086], [1.135, 0.09, 0.09], [1.27, 0.098, 0.1]], 9, armBone(U), long ? top : arm, { cx: q * 0.2 });
    if (sleeve) { t.tube([[1.17, 0.112, 0.114], [1.2, 0.112, 0.114]], 10, armBone(U), S.trim, { cx: q * 0.202 }); t.tube([[1.195, 0.108, 0.11], [1.32, 0.114, 0.116], [1.44, 0.084, 0.09]], 10, armBone(U), top, { cx: q * 0.202 }); }
    t.ball([q * 0.2, 0.822, 0.014], [HR, HR * 1.14, HR], U + 2, hand, { lados: 10, voltas: 7 }); t.ball([q * (0.2 - HR * 0.72), 0.846, 0.05], [HR * 0.36, HR * 0.5, HR * 0.36], U + 2, hand, { lados: 7, voltas: 5 });   // luvona com polegar
    t.tube([[0.09, 0.108, 0.108], [0.3, 0.112, 0.112], [0.47, 0.116, 0.118], [0.7, 0.132, 0.136], [0.84, 0.136, 0.14]], 10, legBone(H), pants ? hip : leg, { cx: q * 0.112 });
    if (!pants) { t.tube([[0.53, 0.158, 0.16], [0.565, 0.158, 0.16]], 11, legBone(H), S.shirt, { cx: q * 0.12 }); t.tube([[0.56, 0.153, 0.156], [0.72, 0.156, 0.166], [0.86, 0.15, 0.16]], 11, legBone(H), hip, { cx: q * 0.118 }); }   // perna do calção, com a barra na cor da camisa
    t.ball([q * 0.118, 0.072, FL * 0.36], [FW, 0.082, FL], H + 2, foot, { lados: 10, voltas: 7 });
  }
}
const head = (t, c, r, slot = FUR, o = {}) => t.ball(c, r, HEAD, slot, { lados: 16, voltas: 11, ...o });
const bit = (t, c, r, slot, o = {}) => t.ball(c, r, o.bone ?? HEAD, slot, { lados: o.lados ?? 9, voltas: o.voltas ?? 6, pelo: o.pelo ?? 1 });
const dot = (t, c, r, slot, bone = HEAD) => t.ball(c, r, bone, slot, { lados: 6, voltas: 4, pelo: 0 });

// ---- As espécies ----
const BUILD = {
  galo(t, m) {
    plush(t, { fat: 1.02, hand: FUR, foot: EX, footL: 0.21, handR: 0.088 }); head(t, [0, 1.73, 0], [0.2, 0.21, 0.2]);
    horn(m, [[0, 1.71, 0.16, 0.075], [0, 1.69, 0.26, 0.05], [0, 1.66, 0.36, 0.008]], HEAD, EX);
    for (const [y, z, r] of [[1.955, 0.1, 0.065], [1.995, 0.01, 0.085], [1.95, -0.09, 0.07]]) bit(t, [0, y, z], [0.032, r, r * 0.85], DET);
    for (const q of [1, -1]) bit(t, [q * 0.035, 1.575, 0.165], [0.03, 0.062, 0.03], DET);
    eyes(t, 0.1, 1.785, 0.158, 0.046); brows(m, 0.1, 1.862, 0.158);
    for (const [x, a] of [[0, 1], [0.09, 0.85], [-0.09, 0.85]]) horn(m, [[x * 0.3, 0.98, -0.2, 0.06], [x * 0.7, 1.2 * a + 0.05, -0.36, 0.055], [x, 1.42 * a + 0.05, -0.47, 0.04], [x * 1.2, 1.5 * a, -0.6, 0.01]], HIP, S.trim, { pelo: 1, ref: [1, 0, 0] });
  },
  bode(t, m) {
    plush(t, { hand: DET, foot: DET, footL: 0.18 }); head(t, [0, 1.73, -0.01], [0.17, 0.2, 0.19]); head(t, [0, 1.64, 0.15], [0.11, 0.1, 0.15], BELLY, { lados: 12, voltas: 8 });
    bit(t, [0, 1.665, 0.29], [0.045, 0.028, 0.022], DARK, { pelo: 0 });
    for (const q of [1, -1]) { horn(m, [[q * 0.08, 1.88, -0.01, 0.045], [q * 0.14, 2.02, -0.08, 0.036], [q * 0.2, 2.02, -0.2, 0.024], [q * 0.22, 1.93, -0.28, 0.006]], HEAD, EX, { ref: [0, 0, 1] }); bit(t, [q * 0.225, 1.75, -0.02], [0.095, 0.035, 0.05], FUR); }
    horn(m, [[0, 1.57, 0.17, 0.05], [0, 1.47, 0.2, 0.03], [0, 1.38, 0.21, 0.004]], HEAD, DET, { pelo: 1 });
    eyes(t, 0.088, 1.79, 0.142, 0.042); smile(m, 1.6, 0.294, 0.055, 0.02, 0.022); brows(m, 0.09, 1.858, 0.13, 0.038); bit(t, [0, 0.98, -0.25], [0.05, 0.06, 0.05], FUR, { bone: HIP });
  },
  capivara(t, m) {
    plush(t, { fat: 1.08, hand: DET, foot: DET, footL: 0.18 }); head(t, [0, 1.73, -0.03], [0.2, 0.19, 0.2]); head(t, [0, 1.69, 0.16], [0.165, 0.14, 0.175], FUR, { lados: 12, voltas: 8 });
    bit(t, [0, 1.6, 0.2], [0.125, 0.06, 0.135], BELLY); bit(t, [0, 1.725, 0.33], [0.07, 0.035, 0.022], DARK, { pelo: 0 });
    for (const q of [1, -1]) { bit(t, [q * 0.022, 1.575, 0.325], [0.02, 0.032, 0.012], WHITE, { pelo: 0 }); bit(t, [q * 0.14, 1.905, -0.07], [0.047, 0.052, 0.03], DET); eye(t, q * 0.125, 1.81, 0.115, 0.036); bit(t, [q * 0.125, 1.836, 0.112], [0.053, 0.032, 0.05], FUR); } smile(m, 1.634, 0.326, 0.095, 0.026, 0.05);
  },
  jacare(t, m) {
    plush(t, { fat: 1.0, hand: FUR, foot: FUR, footL: 0.2, footW: 0.11 }); head(t, [0, 1.71, -0.01], [0.19, 0.17, 0.19]); head(t, [0, 1.675, 0.26], [0.13, 0.085, 0.26], FUR, { lados: 12, voltas: 8 });
    bit(t, [0, 1.6, 0.23], [0.115, 0.05, 0.235], BELLY);
    for (const q of [1, -1]) { bit(t, [q * 0.1, 1.86, 0.05], [0.062, 0.062, 0.062], FUR); eye(t, q * 0.1, 1.872, 0.095, 0.042); bit(t, [q * 0.04, 1.742, 0.47], [0.018, 0.012, 0.018], DARK, { pelo: 0 }); for (let k = 0; k < 5; k++) dot(t, [q * (0.118 - k * 0.012), 1.622, 0.16 + k * 0.075], [0.014, 0.026, 0.014], DET); }
    for (let k = 0; k < 4; k++) bit(t, [0, 1.36 - k * 0.14, -0.2 - (k === 1 || k === 2 ? 0.035 : 0)], [0.03, 0.05, 0.04], FUR, { bone: k < 2 ? 2 : 1 });
    horn(m, [[0, 0.92, -0.18, 0.13], [0, 0.66, -0.42, 0.105], [0, 0.36, -0.62, 0.07], [0, 0.16, -0.84, 0.015]], HIP, FUR, { pelo: 1, ref: [1, 0, 0] });
  },
  tatu(t, m) {
    plush(t, { fat: 0.98, hand: DET, foot: DET, footL: 0.18 }); head(t, [0, 1.72, 0], [0.17, 0.18, 0.18]);
    horn(m, [[0, 1.69, 0.1, 0.105], [0, 1.66, 0.26, 0.07], [0, 1.63, 0.4, 0.028]], HEAD, FUR, { pelo: 1 }); bit(t, [0, 1.63, 0.41], [0.034, 0.03, 0.03], DARK, { pelo: 0 });
    bit(t, [0, 1.83, -0.03], [0.155, 0.09, 0.165], DET); for (const q of [1, -1]) { bit(t, [q * 0.11, 1.97, -0.04], [0.04, 0.1, 0.028], FUR); bit(t, [q * 0.11, 1.97, -0.022], [0.024, 0.075, 0.018], BELLY); }
    eyes(t, 0.088, 1.775, 0.135, 0.04);
    t.ball([0, 1.18, -0.17], [0.285, 0.37, 0.2], torso, DET, { lados: 14, voltas: 10 }); for (const y of [1.02, 1.18, 1.34]) t.ball([0, y, -0.2], [0.292 - Math.abs(y - 1.18) * 0.25, 0.028, 0.185], torso, FUR, { lados: 14, voltas: 4 });
    horn(m, [[0, 0.9, -0.2, 0.05], [0, 0.6, -0.36, 0.035], [0, 0.34, -0.42, 0.008]], HIP, DET, { pelo: 1, ref: [1, 0, 0] });
  },
  periquito(t, m) {
    plush(t, { fat: 0.98, hand: FUR, foot: EX, footL: 0.2, handR: 0.098 }); head(t, [0, 1.73, 0], [0.2, 0.2, 0.2]);
    for (const q of [1, -1]) { bit(t, [q * 0.125, 1.675, 0.115], [0.06, 0.05, 0.05], BELLY); t.ball([q * 0.2, 0.78, 0.0], [0.05, 0.15, 0.09], q > 0 ? 7 : 10, S.trim, { lados: 9, voltas: 6 }); t.ball([q * 0.045, 0.62, -0.23], [0.05, 0.3, 0.03], HIP, S.trim, { lados: 8, voltas: 6 }); }
    bit(t, [0, 1.7, 0.19], [0.062, 0.062, 0.075], EX, { pelo: 0 }); horn(m, [[0, 1.69, 0.245, 0.036], [0, 1.64, 0.262, 0.024], [0, 1.59, 0.235, 0.004]], HEAD, EX, { ref: [1, 0, 0] });
    for (const k of [-1, 0, 1]) horn(m, [[k * 0.04, 1.9, 0.0, 0.035], [k * 0.07, 2.02, -0.05, 0.028], [k * 0.1, 2.1, -0.13, 0.006]], HEAD, S.trim, { pelo: 1, ref: [1, 0, 0] });
    eyes(t, 0.11, 1.79, 0.145, 0.046);
  },
  onca(t, m) {
    plush(t, { fat: 1.0, footL: 0.19 }); head(t, [0, 1.73, 0], [0.21, 0.2, 0.2]); head(t, [0, 1.655, 0.155], [0.115, 0.08, 0.095], BELLY, { lados: 12, voltas: 8 }); bit(t, [0, 1.69, 0.245], [0.036, 0.026, 0.02], DARK, { pelo: 0 });
    for (const q of [1, -1]) { bit(t, [q * 0.155, 1.905, -0.02], [0.066, 0.066, 0.036], FUR); bit(t, [q * 0.155, 1.905, -0.046], [0.056, 0.056, 0.03], DET);
      for (const [x, y, z] of [[0.125, 1.875, 0.095], [0.195, 1.76, 0.03], [0.07, 1.915, -0.1], [0.18, 1.68, -0.07], [0.12, 1.8, -0.15]]) dot(t, [q * x, y, z], [0.03, 0.03, 0.03], DET);
      for (const [x, y, z, b] of [[0.26, 1.06, 0.01, 1], [0.2, 0.96, 0.06, 1], [0.105, 0.64, 0.11, 0], [0.2, 0.5, 0.0, 0], [0.105, 0.3, 0.085, 1], [0.03, 0.74, -0.1, 0]]) dot(t, [q * x * 1.12, y, z * 1.15], [0.03, 0.032, 0.03], DET, y > 0.9 ? (q > 0 ? 6 : 9) : (q > 0 ? 11 : 14) + b); }
    dot(t, [0, 1.925, 0.04], [0.03, 0.03, 0.03], DET); eyes(t, 0.092, 1.785, 0.15, 0.046); smile(m, 1.636, 0.25, 0.06, 0.02, 0.03);
    horn(m, [[0, 0.93, -0.2, 0.05], [0, 0.72, -0.42, 0.045], [0, 0.78, -0.62, 0.04], [0, 1.0, -0.7, 0.036]], HIP, FUR, { pelo: 1, ref: [1, 0, 0] }); bit(t, [0, 1.03, -0.7], [0.046, 0.056, 0.046], DET, { bone: HIP });
  },
  peixe(t) {
    plush(t, { fat: 0.98, hand: BELLY, foot: BELLY, footL: 0.21, footW: 0.125, handR: 0.098 }); head(t, [0, 1.75, 0.02], [0.2, 0.25, 0.25]);
    bit(t, [0, 1.668, 0.25], [0.105, 0.04, 0.07], DET, { pelo: 0 }); bit(t, [0, 1.612, 0.235], [0.092, 0.036, 0.062], DET, { pelo: 0 }); bit(t, [0, 1.64, 0.27], [0.06, 0.012, 0.03], DARK, { pelo: 0 });
    for (const q of [1, -1]) { eye(t, q * 0.125, 1.835, 0.185, 0.072, [q * 0.45, 0, 0.88]); bit(t, [q * 0.225, 1.67, -0.04], [0.1, 0.075, 0.022], BELLY); bit(t, [q * 0.19, 1.71, 0.03], [0.012, 0.09, 0.055], DARK, { pelo: 0 }); for (let k = 0; k < 3; k++) dot(t, [q * (0.17 - k * 0.012), 1.86 - k * 0.07, -0.1 - k * 0.03], [0.02, 0.035, 0.035], BELLY); }
    bit(t, [0, 2.0, -0.05], [0.022, 0.13, 0.17], BELLY); for (const y of [1.16, 0.86]) bit(t, [0, y, -0.36], [0.026, 0.17, 0.1], BELLY, { bone: HIP }); bit(t, [0, 1.01, -0.28], [0.05, 0.1, 0.09], FUR, { bone: HIP });
  },
  espantalho(t, m) {
    plush(t, { fat: 0.86, top: BELLY, arm: BELLY, long: true, pants: true, hip: S.shorts, hand: FUR, foot: DARK, footL: 0.19, sleeve: false, handR: 0.07, crest: false }); head(t, [0, 1.72, 0], [0.19, 0.2, 0.19]);
    t.tube([[1.855, 0.02, 0.02], [1.865, 0.37, 0.37], [1.885, 0.37, 0.37], [1.895, 0.175, 0.175], [2.0, 0.155, 0.155], [2.09, 0.07, 0.07], [2.115, 0.01, 0.01]], 14, HEAD, DET);
    t.tube([[1.893, 0.182, 0.182], [1.935, 0.176, 0.176]], 14, HEAD, S.shirt, { tampa: false });
    horn(m, [[0, 1.71, 0.17, 0.045], [0, 1.7, 0.27, 0.03], [0, 1.685, 0.37, 0.004]], HEAD, EX);
    for (const q of [1, -1]) { bit(t, [q * 0.082, 1.775, 0.168], [0.036, 0.038, 0.018], DARK, { pelo: 0 }); for (let k = 0; k < 3; k++) bit(t, [q * (0.03 + k * 0.045), 1.615 + k * k * 0.012, 0.172 - k * 0.012], [0.012, 0.014, 0.01], DARK, { pelo: 0 });
      const U = q > 0 ? 7 : 10, H = q > 0 ? 13 : 16; for (const [dx, dz] of [[0.05, 0.02], [-0.05, 0.03], [0, -0.05], [0.02, 0.06]]) { horn(m, [[q * 0.198, 0.9, 0.012, 0.03], [q * 0.198 + dx, 0.78, 0.012 + dz, 0.004]], U, FUR, { pelo: 1, seg: 5, ref: [1, 0, 0] }); horn(m, [[q * 0.105 + dx * 0.4, 0.16, dz * 0.4, 0.05], [q * 0.105 + dx * 2.2, 0.12, dz * 2.4 + 0.02, 0.006]], H, FUR, { pelo: 1, seg: 5, ref: [0, 1, 0] }); }
      horn(m, [[q * 0.12, 1.5, 0.05, 0.04], [q * 0.24, 1.47, 0.09, 0.006]], 3, FUR, { pelo: 1, seg: 5, ref: [0, 1, 0] }); horn(m, [[q * 0.2, 1.87, 0.02, 0.035], [q * 0.3, 1.8, 0.04, 0.005]], HEAD, FUR, { pelo: 1, seg: 5, ref: [0, 1, 0] }); }
    bit(t, [0.1, 1.1, 0.24], [0.065, 0.065, 0.03], S.trim, { pelo: 0, bone: 1 }); bit(t, [-0.09, 1.3, 0.205], [0.045, 0.045, 0.025], S.shirt, { pelo: 0, bone: 2 });
  },
  coruja(t, m) {
    plush(t, { fat: 1.06, hand: FUR, foot: EX, footL: 0.18, handR: 0.088 }); head(t, [0, 1.73, 0], [0.24, 0.2, 0.2]);
    for (const q of [1, -1]) { bit(t, [q * 0.105, 1.745, 0.125], [0.115, 0.115, 0.075], BELLY); bit(t, [q * 0.105, 1.745, 0.182], [0.068, 0.068, 0.032], DET, { pelo: 0 }); bit(t, [q * 0.105, 1.745, 0.206], [0.036, 0.038, 0.02], DARK, { pelo: 0 }); bit(t, [q * 0.105 + 0.014, 1.762, 0.222], [0.012, 0.012, 0.008], WHITE, { pelo: 0, lados: 6, voltas: 4 });
      horn(m, [[q * 0.17, 1.85, 0, 0.065], [q * 0.22, 1.95, -0.01, 0.04], [q * 0.26, 2.03, -0.03, 0.006]], HEAD, FUR, { pelo: 1, ref: [0, 0, 1] }); t.ball([q * 0.2, 0.8, 0.0], [0.05, 0.14, 0.085], q > 0 ? 7 : 10, FUR, { lados: 9, voltas: 6 }); }
    horn(m, [[0, 1.705, 0.19, 0.038], [0, 1.66, 0.225, 0.022], [0, 1.62, 0.215, 0.004]], HEAD, EX, { ref: [1, 0, 0] });
  },
  sapo(t) {
    plush(t, { fat: 1.06, hand: FUR, foot: FUR, footL: 0.22, footW: 0.135, handR: 0.09 }); head(t, [0, 1.7, 0.02], [0.265, 0.15, 0.225]); head(t, [0, 1.625, 0.05], [0.245, 0.09, 0.205], BELLY, { lados: 14, voltas: 7 });
    bit(t, [0, 1.662, 0.12], [0.215, 0.012, 0.135], DARK, { pelo: 0 }); bit(t, [0.05, 1.615, 0.245], [0.042, 0.022, 0.05], DET, { pelo: 0 });
    for (const q of [1, -1]) { bit(t, [q * 0.145, 1.845, 0.04], [0.088, 0.088, 0.088], FUR); eye(t, q * 0.145, 1.862, 0.105, 0.06); }
  },
  boi(t, m) {
    plush(t, { fat: 1.08, hand: DET, foot: DET, footL: 0.19, footW: 0.11 }); head(t, [0, 1.73, 0], [0.19, 0.2, 0.19]); head(t, [0, 1.635, 0.15], [0.145, 0.09, 0.115], EX, { lados: 12, voltas: 8 });
    for (const q of [1, -1]) { bit(t, [q * 0.05, 1.645, 0.258], [0.022, 0.022, 0.012], DARK, { pelo: 0 }); horn(m, [[q * 0.13, 1.87, 0, 0.048], [q * 0.26, 1.9, 0, 0.04], [q * 0.33, 1.99, 0.01, 0.026], [q * 0.34, 2.07, 0.02, 0.005]], HEAD, WHITE, { ref: [0, 0, 1] }); bit(t, [q * 0.245, 1.765, -0.03], [0.085, 0.04, 0.045], FUR); bit(t, [q * 0.11, 0.6 - q * 0.08, 0.1], [0.06, 0.08, 0.04], DET, { bone: q > 0 ? 11 : 14 }); }
    bit(t, [0.1, 1.8, 0.115], [0.085, 0.085, 0.06], DET); bit(t, [-0.12, 1.88, -0.06], [0.07, 0.06, 0.07], DET); eyes(t, 0.09, 1.785, 0.15, 0.045); smile(m, 1.6, 0.26, 0.08, 0.024, 0.036); brows(m, 0.092, 1.868, 0.14, 0.04);
    { const R = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI * 2; R.push([Math.sin(a) * 0.04, 1.575 - Math.cos(a) * 0.04 + 0.03, 0.262 + Math.abs(Math.sin(a)) * 0.004, 0.011]); } m.rope(R, 5, HEAD, PART.costume, { u: S.trim, w: 0, ref: [0, 0, 1] }); }
    horn(m, [[0, 0.93, -0.2, 0.03], [0, 0.66, -0.34, 0.024], [0, 0.42, -0.36, 0.02]], HIP, FUR, { pelo: 1, ref: [1, 0, 0] }); bit(t, [0, 0.38, -0.36], [0.05, 0.075, 0.05], DET, { bone: HIP });
  },
  jegue(t, m) {
    plush(t, { fat: 1.02, hand: DET, foot: DET, footL: 0.18 }); head(t, [0, 1.73, -0.02], [0.17, 0.19, 0.19]); head(t, [0, 1.65, 0.13], [0.12, 0.135, 0.17], FUR, { lados: 12, voltas: 8 }); bit(t, [0, 1.59, 0.235], [0.108, 0.088, 0.092], BELLY);
    for (const q of [1, -1]) { bit(t, [q * 0.045, 1.6, 0.322], [0.018, 0.02, 0.01], DARK, { pelo: 0 }); bit(t, [q * 0.026, 1.528, 0.298], [0.024, 0.032, 0.012], WHITE, { pelo: 0 }); }
    bit(t, [0.1, 2.03, -0.04], [0.046, 0.18, 0.03], FUR); bit(t, [0.1, 2.03, -0.018], [0.028, 0.14, 0.02], BELLY);
    horn(m, [[-0.1, 1.86, -0.04, 0.046], [-0.15, 2.05, -0.04, 0.044], [-0.25, 2.1, 0.0, 0.036], [-0.32, 2.0, 0.03, 0.008]], HEAD, FUR, { pelo: 1, ref: [0, 0, 1] });
    for (const [y, z] of [[1.93, -0.05], [1.87, -0.15], [1.77, -0.2], [1.66, -0.2]]) bit(t, [0, y, z], [0.04, 0.062, 0.052], DET);
    eyes(t, 0.085, 1.795, 0.138, 0.045, { dy: -0.006 }); smile(m, 1.556, 0.322, 0.066, 0.02, 0.03); brows(m, 0.086, 1.868, 0.128, 0.038, -0.014);
    horn(m, [[0, 0.93, -0.2, 0.028], [0, 0.66, -0.33, 0.022], [0, 0.44, -0.35, 0.018]], HIP, FUR, { pelo: 1, ref: [1, 0, 0] }); bit(t, [0, 0.4, -0.35], [0.045, 0.07, 0.045], DET, { bone: HIP });
  },
  caramelo(t, m) {
    plush(t, { fat: 1.0, footL: 0.19 }); head(t, [0, 1.73, 0], [0.2, 0.2, 0.2]); head(t, [0, 1.655, 0.165], [0.105, 0.088, 0.135], BELLY, { lados: 12, voltas: 8 }); bit(t, [0, 1.7, 0.292], [0.042, 0.03, 0.026], DARK, { pelo: 0 });
    bit(t, [0.02, 1.575, 0.25], [0.036, 0.055, 0.02], EX, { pelo: 0 }); bit(t, [-0.2, 1.77, -0.02], [0.05, 0.125, 0.075], DET); bit(t, [0.15, 1.96, -0.03], [0.055, 0.095, 0.03], DET); bit(t, [-0.09, 1.79, 0.13], [0.07, 0.07, 0.05], BELLY);
    eyes(t, 0.09, 1.792, 0.15, 0.046); smile(m, 1.616, 0.292, 0.062, 0.026, 0.03); brows(m, 0.092, 1.868, 0.145, 0.038);
    horn(m, [[0, 0.95, -0.2, 0.042], [0, 1.1, -0.38, 0.04], [0, 1.3, -0.41, 0.034], [0, 1.4, -0.3, 0.012]], HIP, FUR, { pelo: 1, ref: [1, 0, 0] });
  },
};

/** Tintas fixas por espécie: segunda cor (bico, chifre, focinho, língua), luva e pé, tamanho. */
const INK = {
  galo: { extra: '#f2b233', scale: 1.0 }, bode: { extra: '#d9cfae' }, capivara: { scale: 0.98 }, jacare: { scale: 1.03 }, tatu: { scale: 0.96 }, periquito: { extra: '#f2a03a', scale: 0.97 }, onca: { feet: '#f6ead0' },
  peixe: { scale: 1.0 }, espantalho: { extra: '#e8842c', scale: 1.04 }, coruja: { extra: '#f2a03a', scale: 0.97 }, sapo: { scale: 0.98 }, boi: { extra: '#e9b3a4', scale: 1.05 }, jegue: { scale: 1.02 }, caramelo: { extra: '#e98a94', feet: '#f0d9b0' },
};
export const COSTUMES = Object.keys(BUILD);
for (const id of COSTUMES) registerCostume(`mascote-${id}`, (t, m) => BUILD[id](grow(t), m));

/** O que passar a actors.setLook para vestir o mascote (objeto de mascotOf / mascotInfo, js/sim/mascot.js). Espécie desconhecida veste o galo. */
export function mascotLook(m) {
  const id = BUILD[m?.species] ? m.species : 'galo', K = INK[id] || {}, c = m?.colors || {}, shirt = c.shirt || '#0b7a80', trim = c.trim || '#f2c14e';
  return { outfit: 'kit', costume: `mascote-${id}`, id: m?.id || `mascote:${id}`, hairStyle: 'short', beard: false, shirt, trim, shorts: trim, socks: K.extra || '#f2a03a', boots: K.feet || '#f4f1e6', skin: c.belly || '#f0e2c0', hair: c.fur || '#c98a3c', cap: c.detail || '#3a2a1c', scale: K.scale || 1 };
}
