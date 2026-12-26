// O corpo e os gestos do mascote de pelúcia (docs/BEIRA.md). Duas coisas:
//   installPlush(Actors)   acerta o motor para quem está de fantasia (setLook com costume): braço por fora da barriga, mão que não entra no cabeção, andar de pato e
//                          barriga que apoia no chão quando ele deita. Quem não está de fantasia não passa por nenhuma conta a mais.
//   ACTS e STANCES "mk-"   só o que o repertório não tinha: o tropeção com "tá tudo bem", a queda de prancha, o pulo girando e três dancinhas de pelúcia.
// O resto (samba, passinho, frevo, reger a arquibancada, luneta, soneca…) é do inventário de docs/ANIMACOES.md. Convenções: moves-show-rig.js.
import { TAU, sin, cos, abs, lerp, cl, sm, fr, no, win, AR, HH, LL, RL, LG, AIR, STAND, REST, steps, put, register, C } from './moves-show-rig.js';

// ---- Corpo de pelúcia ----
const HY = 0.63, HZ = 0.03, HR = 0.37, BX = 0.37, BZ = 0.39;   // cabeção e barriga no referencial do peito, em metros do corpo
/** Mexe nos canais antes de resolver o esqueleto. */
function plush(a) {
  const P = a.P, mv = a.mv, w = sin(TAU * a.phase); P[C.rr] += 5.5 * mv * w; P[C.sr] -= 3 * mv * w; P[C.py] -= 0.018 * mv * abs(w); P[C.hr] -= 5 * mv * w;   // andar de pato
  for (const h of [C.Ls, C.Rs]) {
    const up = sm((abs(P[h]) - 60) / 60); P[h + 1] += 14 + 12 * up; if (!(P[h + 8] > 0.01)) continue;
    let x = P[h + 5], y = P[h + 6], z = P[h + 7]; const dy = y - HY, dz = z - HZ, l = Math.sqrt(x * x + dy * dy + dz * dz);
    if (l < HR) { const k = HR / (l || 1); x *= k; y = HY + dy * k; z = HZ + dz * k; } else if (y < 0.3) { const q = Math.sqrt((x / BX) ** 2 + (z / BZ) ** 2); if (q < 1) { if (q < 0.05) z = BZ; else { x /= q; z /= q; } } }
    P[h + 5] = x; P[h + 6] = y; P[h + 7] = z;
  }
}
/** Deitado, quem encosta no chão é a barriga e o cabeção: o corpo sobe a diferença. */
function rest(a) { const m = a.R[2], lie = cl((Math.min(1, abs(m[1]) + abs(m[7])) - 0.55) / 0.4), up = 0.155 * lie * lie; if (up > 0.001) for (let b = 0; b < 17; b++) a.T[b][1] += up; }
export function installPlush(Actors) {
  const P = Actors.prototype; if (P.plushRig) return; P.plushRig = true; const follow = P.follow, props = P.props;
  P.follow = function (a) { if (this.art?.who[a.i]?.costume) plush(a); follow.call(this, a); };
  P.props = function (a) { if (this.art?.who[a.i]?.costume) rest(a); props.call(this, a); };
}

// ---- Gestos ----
const TADA = { ...AR(96, 62, 8), sp: -9, hp: -16, py: 0, rp: 0 };
export const MASCOT_MOVES = {
  /** Tropeça, cata cavaco com os braços rodando, se estabaca de barriga, espia para os dois lados e levanta de braços abertos: tá tudo bem. Anda 2 m para a frente. */
  'mk-trip': () => ({ contact: 1.0, dur: 4.7, in: 0.08, out: 0.35, still: 1, root: [[0, 0, 0], [0.2, 0, 0.24], [0.42, 0, 0.66], [0.62, 0, 1.06], [0.84, 0, 1.45], [1.0, 0, 1.72], [1.35, 0, 1.95], [4.7, 0, 1.95]],
    feet: steps([[0.36, 0.13, 0.62, { d: 0.18, lift: 0.12 }], [0.7, 0.12, 1.3, { d: 0.18, lift: 0.1 }], [2.4, 0.14, 2.02, { d: 0.2 }]], [[0.18, 0.12, 0.34, { d: 0.17, p: 20, lift: 0.05 }], [0.53, 0.13, 1.0, { d: 0.17, lift: 0.12 }], [2.5, 0.14, 1.92, { d: 0.2 }]]),
    keys: [[0, { ...REST, ...STAND, ...LG(4, 24) }], [0.12, { sp: 24, hp: -14, ...AR(70, 30, 20) }], [0.3, { rp: 12, sp: 20, hp: -22, Ls: 165, Lo: 30, Le: 8, Rs: -34, Ro: 40, Re: 10 }], [0.5, { rp: 20, sp: 16, Ls: -34, Rs: 168 }], [0.7, { rp: 30, sp: 10, hp: -30, Ls: 168, Rs: 20 }],
      // No impacto vira a cara e levanta o queixo, para não enterrar o focinho na grama.
      [0.84, { rp: 52, sp: 2, hp: -34, gnd: 0.6, ...AIR, ...LG(-6, 26, 40, 10), ...AR(140, 30, 10) }], [1.0, { rp: 88, sp: -8, hp: -34, gnd: 1, ...AR(164, 26, 6), ...LG(-4, 10, 45, 16) }], [1.07, { jy: 0.07 }], [1.16, { jy: 0, ...LG(-8, 96, 45, 16), sp: -12, hp: -32, hy: -16 }], [1.32, { ...LG(-8, 88, 45, 16) }], [1.5, { ...LG(-2, 12, 45, 16), hp: -34, sp: -8, hy: -31 }],
      [2.0, { hp: -34, hy: -20, ...AR(150, 40, 60) }], [2.2, { hp: -46, hy: 0, sp: -12, ...AR(84, 34, 100) }], [2.45, { hy: 42 }], [2.62, { hy: 42 }], [2.82, { hy: -42 }], [3.0, { hy: -42 }],
      [3.2, { hy: 0, rp: 52, sp: 14, hp: -26, ...AR(66, 20, 14), ...LL(64, 112, 20), ...RL(20, 84, 45) }], [3.42, { rp: 20, sp: 20, hp: -12, ...AR(30, 24, 40), ...LL(96, 92, -8), ...RL(2, 92, 42) }], [3.62, { ...STAND, gnd: 0.2, rp: 8, sp: 8, ...LG(10, 20) }], [3.85, { ...TADA, gnd: 0 }], [4.3, { ...TADA, hr: 8, sr: 4 }], [4.7, REST]] }),
  /** Gol contra: mãos no cabeção, balança para um lado e para o outro e cai duro de costas, feito prancha; uma perna sobe e desaba depois. Fica deitado (sh-starfish). */
  'mk-splat': (o) => ({ contact: 1.78, dur: 3.1, in: 0.16, out: 0.1, still: 1, then: o.stance || 'sh-starfish', morph: [2.75, 3.05], root: [[0, 0, 0], [1.32, 0, 0], [1.55, 0, -0.32], [1.78, 0, -0.9], [3.1, 0, -0.94]], keys: [[0, { ...REST, ...STAND }], [0.34, { ...HH(0.2, 0.62, 0.3, 0.7), sp: -6, hp: -14, py: -0.03 }], [0.68, { sr: 11, rr: 6, px: 0.06 }], [1.04, { sr: -11, rr: -6, px: -0.06, sp: 4 }], [1.28, { sr: 0, rr: 0, px: 0, sp: -4, hp: -8, rp: -5, LI: 0, RI: 0, ...AR(14, 8, 6) }],
      [1.4, { ...AIR, gnd: 1, ...LG(0, 2, 0, 5), rp: -14 }], [1.56, { rp: -38 }], [1.78, { rp: -88, sp: -2, hp: 2, ...AR(80, 66, 4), ...LG(4, 2, 20, 9) }], [1.87, { jy: 0.08, ...LG(16, 6, 20, 10) }], [1.98, { jy: 0 }], [2.12, { ...RL(66, 4, 10, 8), ...LL(4, 4, 24, 9) }], [2.4, { ...RL(70, 4, 14, 8) }], [2.62, { ...RL(3, 6, 24, 10) }], [3.1, { rp: -89, gnd: 1, ...AIR, py: 0 }]] }),
  /** Pulo de alegria com giro inteiro no ar, pouso de barriga balançando e mais um pulinho. */
  'mk-hop': () => { const j = (t) => { const f = (a, b) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; }; return [0.42 * f(0.3, 0.86), 0.24 * f(1.12, 1.5)]; }, T = [[0, 0], [0.26, 0], [0.9, 360], [2.0, 360]]; return { contact: 0.3, dur: 2.0, in: 0.1, out: 0.3, still: 1, turn: T, feet: (i, t) => { const r = sm((t - 0.26) / 0.64) * TAU, sg = i ? -1 : 1, x = sg * 0.17, z = i ? 0 : 0.05; return [x * cos(r) + z * sin(r), 0, -x * sin(r) + z * cos(r), 0, r + sg * 0.2]; }, keys: [], proc(s, t) { const [a, b] = j(t), h = a + b, c = Math.max(win(t, 0.04, 0.34, 0.12), win(t, 0.86, 1.14, 0.08), win(t, 1.5, 1.8, 0.1)); s('jy', h); s('py', -0.2 * c); s('sp', 18 * c - 8 * (h > 0.02 ? 1 : 0)); s('hp', -12 + 10 * c); const u = sm(h * 5); for (const q of 'LR') { s(q + 's', lerp(36, 160, u)); s(q + 'o', lerp(34, 40, u)); s(q + 'e', lerp(80, 12, u)); s(q + 'I', 0); } s('sr', 6 * sin(t * 21) * win(t, 0.88, 1.12, 0.05) + 6 * sin(t * 21) * win(t, 1.5, 1.9, 0.08)); } }; },
  /** Agradece o tombo (ou o aplauso) com uma reverência de circo e quase perde o equilíbrio. */
  'mk-bow': () => ({ contact: 0.6, dur: 2.4, in: 0.16, out: 0.36, still: 1, keys: [[0, REST], [0.3, { ...AR(100, 66, 10), sp: -8, hp: -14 }], [0.75, { ...HH(0.1, -0.1, 0.42, 0.3), Rs: 0, RI: 0, Ro: 70, Re: 10, sp: 46, hp: 6, py: -0.05, rp: 8 }], [1.2, { sp: 50, sr: 7, rr: 5, px: 0.05 }], [1.45, { sp: 40, sr: -6, rr: -4, px: -0.04, ...AR(60, 80, 10), LI: 0 }], [1.8, { ...TADA, sr: 0, rr: 0, px: 0 }], [2.4, REST]] }),
};
const wide = (w = 0.2) => (i) => [(i ? -1 : 1) * w, 0, i ? 0 : 0.05, 0, (i ? -1 : 1) * 0.32];
export const MASCOT_POSES = {
  /** Rebolado no tempo da bateria: o quadril vai, a barriga vai atrás, um braço de cada vez no alto. */
  'mk-groove': { full: 1, width: 0.2, feet: wide(0.21), fn(s, t, a) { const b = (a.beat || t * 2) * Math.PI, k = sin(b), e = abs(cos(b)), h = sin(b / 2); s('px', 0.1 * k); s('rr', 10 * k); s('sr', -13 * k); s('ry', 9 * h); s('py', -0.05 - 0.05 * e); s('sp', 6); s('hr', 8 * k); s('hp', -8 + 6 * e); s('hy', 12 * h); const u = sm(0.5 + 0.7 * h); s('Ls', lerp(34, 158, u)); s('Lo', 34); s('Le', lerp(96, 26, u)); s('Rs', lerp(158, 34, u)); s('Ro', 34); s('Re', lerp(26, 96, u)); s('Lq', 14); s('Rq', 14); } },
  /** Bate asa (ou nadadeira, ou pata) com pulinho. */
  'mk-flap': { full: 1, width: 0.16, feet: (i, t, a) => { const u = abs(sin((a.beat || t * 2) * Math.PI)); return [(i ? -1 : 1) * 0.17, 0.05 * u, i ? 0 : 0.04, 22 * u, (i ? -1 : 1) * 0.3]; }, fn(s, t, a) { const b = (a.beat || t * 2) * Math.PI, u = abs(sin(b)), f = 0.5 + 0.5 * sin(b * 4); s('jy', 0.09 * u); s('py', -0.07 * (1 - u)); s('sp', 10); s('hp', -14 + 10 * abs(sin(b * 2))); s('hy', 18 * sin(b / 4)); s('sr', 3 * sin(b)); s('Ls', 14); s('Rs', 14); s('Lo', lerp(26, 92, f)); s('Ro', lerp(26, 92, f)); s('Le', lerp(76, 30, f)); s('Re', lerp(76, 30, f)); s('Lq', 0); s('Rq', 0); } },
  /** Mão na pança e a pança tremendo: a dança de quem almoçou bem. */
  'mk-belly': { full: 1, width: 0.2, feet: wide(0.2), fn(s, t, a) { const b = (a.beat || t * 2) * Math.PI, k = sin(b * 2), w = sin(b / 2); s('px', 0.05 * w); s('pz', 0.05 * abs(k)); s('rp', -7 - 5 * abs(k)); s('sp', 6 + 6 * abs(k)); s('sr', 5 * k); s('rr', 4 * w); s('py', -0.06 - 0.04 * abs(k)); s('hp', 2); s('hr', 9 * w); s('hy', 16 * w); put(s, HH(0.24 + 0.03 * k, -0.16 + 0.05 * k, 0.4, 0.35)); } },
  /** Espantalho em serviço: braços abertos, corpo mole ao vento. */
  'mk-scarecrow': { full: 1, width: 0.16, feet: wide(0.16), fn(s, t, a) { const w = no(t * 0.8, a.i), q = sin(t * 2.1); s('Ls', 6 + 5 * q); s('Rs', 6 - 5 * q); s('Lo', 74 + 4 * w); s('Ro', 74 - 4 * w); s('Le', 6 + 26 * (0.5 + 0.5 * sin(t * 2.6))); s('Re', 6 + 26 * (0.5 - 0.5 * sin(t * 2.6))); s('Lq', 40); s('Rq', 40); s('sr', 6 * q); s('rr', -3 * q); s('px', 0.05 * q); s('hr', 12 * sin(t * 1.3)); s('hp', 6); s('sp', 2); } },
  /** Marcha de abre-alas: joelho alto e braço grande, para vir na frente das crianças. */
  'mk-march': { width: 0.13, stride: 0.86, fn(s, t, a) { const m = a.mv, w = sin(TAU * a.phase); s('Ls', lerp(20, 24 - 70 * w, m)); s('Rs', lerp(20, 24 + 70 * w, m)); s('Lo', 22); s('Ro', 22); s('Le', lerp(50, 58, m)); s('Re', lerp(50, 58, m)); s('sp', -4); s('hp', -8 + 5 * abs(w) * m); s('hy', 20 * sin(t * 1.3)); } },
};
void fr;
register(MASCOT_MOVES, MASCOT_POSES);
