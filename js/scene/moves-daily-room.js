// Dia a dia do vestiário e da sede: preleção, resenha, cabeça baixa, roupeiro, telefone, contrato, apresentação de reforço, troféu.
import { sin, cos, abs, floor, lerp, sm, fr, hash, no, win, H, put, seat, arms, LH, RH, HH, idle, since, clip, clipLoop, loose, actsOf } from './moves-daily-kit.js';
import { CHAT, HEAR } from './moves-daily-pitch.js';

const V = (o) => Object.values(o), CROSS = { LX: -0.09, LY: 0.03, LZ: 0.19, LI: 1, LP: 1.75, RX: 0.1, RY: 0.075, RZ: 0.225, RI: 1, RP: 1.85, Lq: 4, Rq: 4 };
const beat = (a) => a.beat * Math.PI * 2;
/** Mãos sobre as coxas de quem está sentado; solta quando um trecho usa os braços. */
const lap = (t, a, x = 0, z = -0.05, p = 0.45) => { const [w, w2] = loose(a), l = a.T[12], r = a.T[15]; return [[l[0] + x, l[1] + 0.07, l[2] + z, p, w], [r[0] - x, r[1] + 0.07, r[2] + z, p, w2]]; };
const legs = (z0 = 0.36, z1 = 0.3, w = 0.16) => (i) => [(i ? -1 : 1) * w, 0, i ? z0 : z1, 0, i ? -0.2 : 0.2];

/** Sentado na conversa. */
export const SEATED = {
  's-laugh': clip(2.6, [[0, {}], [0.4, { sp: -8, hp: -20 }], [0.65, { sp: 2, hp: -8 }], [0.9, { sp: -8, hp: -20 }], [1.2, { sp: 24, hp: 6, ...RH(0.1, -0.16, 0.34, 0.3) }], [1.45, { RY: -0.08 }], [1.7, { RY: -0.18, sp: 26 }], [2.6, {}]]),
  's-tell': clip(3.6, [[0, {}], [0.5, { ...HH(0.2, 0.08, 0.36, 0.3), sp: 8 }], [1.0, { ...LH(0.12, 0.18, 0.38, 0.3), ...RH(0.32, 0.0, 0.34, 0.3), hy: 18 }], [1.6, { ...LH(0.34, 0.0, 0.32, 0.3), ...RH(0.1, 0.22, 0.38, 0.3), hy: -18 }], [2.2, { ...HH(0.38, 0.14, 0.26, 0.4), hp: -10, sp: 0 }], [2.8, { ...HH(0.14, 0.04, 0.4, 0.3), hp: 6, sp: 14 }], [3.6, {}]]),
  's-lean': clip(3.4, [[0, {}], [0.6, { sp: -4, ...HH(0.1, 0.5, 0.0, 0.85), hp: -6 }], [2.4, { sp: -5, hp: -8, hy: 14 }], [3.4, {}]]),
  's-nudge': clip(2.0, [[0, {}], [0.35, { hy: 44, sr: 12, sy: 10 }], [0.55, { sr: 5 }], [0.75, { sr: 13 }], [1.2, { hy: 40, hp: -10 }], [2.0, {}]], { mir: 1 }),
  's-note': clip(3.0, [[0, {}], [0.4, { ...RH(0.04, -0.1, 0.36, 0.3), hp: 24, sp: 22 }], ...[0.7, 0.95, 1.2, 1.45, 1.7, 1.95].map((t, i) => [t, { RX: i % 2 ? -0.02 : -0.08, RY: -0.1 - 0.01 * (i % 3) }]), [2.3, { hp: 2 }], [3.0, {}]]),
  's-hand': clip(2.4, [[0, {}], [0.4, { ...RH(0.2, 0.42, 0.14, 0.3), Rq: -10, hp: -6, sp: 2 }], [0.8, { RY: 0.46 }], [1.5, { RY: 0.42 }], [2.4, {}]], { mir: 1 }),
};
/** Presidente na mesa. */
export const BOSS = {
  'd-slap': clip(2.2, [[0, {}], [0.4, { ...LH(0.18, 0.3, 0.3, 0.3), sp: 6 }], [0.55, { ...LH(0.18, -0.1, 0.42, 0.3), sp: 16, hp: -10 }], [1.2, { LY: -0.09 }], [2.2, {}]]),
  'd-spread': clip(2.6, [[0, {}], [0.5, { ...LH(0.4, 0.08, 0.3, 0.4), sp: 2, hp: -6 }], [1.0, { LY: 0.14, hr: 8 }], [1.5, { LY: 0.06 }], [2.6, {}]]),
  'd-lean': clip(3.2, [[0, {}], [0.7, { sp: -10, hp: -10 }], [2.2, { sp: -11, hp: -14, hy: 16 }], [3.2, {}]]),
};
const EXTRA = {
  /** Pendura a camisa no gancho e alisa o pano. */
  'hang-up': clip(3.4, [[0, { ...HH(0.16, -0.08, 0.3, 0.3), sp: 4 }], [0.6, { ...HH(0.14, 0.2, 0.36, 0.3), hp: -6 }], [1.2, { ...HH(0.13, 0.58, 0.34, 0.4), sp: -2, hp: -20, py: 0.02 }], [1.7, { ...HH(0.13, 0.55, 0.37, 0.4) }], [2.1, { ...LH(0.12, 0.26, 0.42, 0.3), ...RH(0.12, 0.26, 0.42, 0.3), hp: -2 }], [2.6, { ...HH(0.13, -0.06, 0.4, 0.3), hp: 10 }], [3.4, { ...arms(4, 12, 26), sp: 2, hp: 0 }]], { contact: 1.7, still: 1 }),
  /** Tira do monte e entrega para quem está à frente. */
  'hand-over': clip(2.0, [[0, { ...HH(0.13, -0.06, 0.26, 0.3), sp: 2 }], [0.5, { ...HH(0.12, 0.06, 0.52, 0.2), sp: 12, hp: 2 }], [1.1, { ...HH(0.13, 0.06, 0.5, 0.2), hp: 8 }], [2.0, { ...arms(4, 12, 26), sp: 2, hp: 0 }]], { contact: 0.6, still: 1 }),
  receive: clip(2.2, [[0, { ...arms(4, 12, 26) }], [0.55, { ...HH(0.13, 0.04, 0.5, 0.2), sp: 8, hp: 6 }], [1.0, { ...HH(0.13, 0.02, 0.4, 0.2) }], [2.2, { ...HH(0.13, -0.02, 0.28, 0.25), sp: 2, hp: 10 }]], { contact: 0.6, still: 1 }),
  /** Foto: enquadra, dispara, confere o visor. */
  snap: clip(3.4, [[0, { ...HH(0.09, 0.02, 0.28, 0.3), hp: 8 }], [0.5, { ...HH(0.075, 0.38, 0.24, 0.4), hp: 3, sp: 8, py: -0.05 }], [1.4, { py: -0.08 }], [1.55, { py: -0.075 }], [2.2, { ...HH(0.075, 0.38, 0.24, 0.4) }], [2.7, { ...HH(0.09, 0.08, 0.3, 0.3), hp: 24, sp: 6, py: 0 }], [3.4, { ...HH(0.09, 0.02, 0.28, 0.3), hp: 8, sp: 3 }]], { contact: 1.5, still: 1 }),
  sip: clip(2.8, [[0, { ...RH(0.14, 0.02, 0.26, 0.2), hp: 2 }], [0.6, { ...RH(0.045, 0.3, 0.24, 0.15), hp: -8, sp: -2, Rq: 14 }], [1.3, { ...RH(0.045, 0.32, 0.23, 0.2), hp: -14, Rq: 24 }], [1.8, { ...RH(0.12, 0.08, 0.28, 0.2), hp: 4, sp: 3, Rq: 6 }], [2.8, { ...RH(0.14, 0.02, 0.26, 0.2), hp: 2, sp: 2 }]]),
};
export const ROOM_CLIPS = { ...SEATED, ...BOSS, ...EXTRA };
export const ROOM_ACTS = actsOf(ROOM_CLIPS);

export const ROOM_STANCES = {
  // ---- No banco do vestiário (height = topo do assento) ----
  /** Atento ao quadro: cotovelo na coxa, mão cruzada. */
  'sit-ready': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.44, a), 4); put(s, { sp: 30 + 1.6 * sin(t * 1.5 + a.ph), hp: -14 + 5 * no(t * 0.28, a.i), hy: 6 * no(t * 0.22, a.i + 3), Lq: 40, Rq: 40 }); }, [...V(HEAR), SEATED['s-lean']], { L: 5.2, calm: 0.25 }), feet: legs(0.34, 0.4, 0.19), hands(t, a) { const [w, w2] = loose(a), l = a.T[12], r = a.T[15], x = (l[0] + r[0]) / 2, z = l[2] + 0.12; return [[x + 0.03, l[1] + 0.0, z, 0.5, w], [x - 0.03, r[1] - 0.015, z + 0.02, 0.5, w2]]; } },
  /** Largado, costas na parede, perna esticada, rindo com os outros. */
  'sit-loose': { full: 1, fn: clipLoop((s, t, a, o) => { const v = hash(a.i * 4.7); seat(s, H(o, 0.44, a), -14); put(s, { sp: 6 + 1.4 * sin(t * 1.3 + a.ph), hp: 4 + 5 * no(t * 0.26, a.i), hy: 24 * no(t * 0.2, a.i + 3), Lq: 24, Rq: 24 }); a.cr0 = v < 0.4; if (a.cr0) put(s, CROSS); }, [...V(SEATED).slice(0, 4), HEAR['l-nod'], HEAR['l-mate']], { L: 4.4, calm: 0.12 }), feet: (i, t, a) => [(i ? -1 : 1) * 0.15, 0, i ? 0.42 : 0.62, i ? 0 : -8, i ? -0.22 : 0.3 + 0.08 * sin(t * 5 + a.ph) * sm(no(t * 0.3, a.i))], hands: (t, a) => (a.cr0 ? null : lap(t, a, 0.02, -0.14)) },
  /** Calça a chuteira: puxa, dá o laço, bate o pé. */
  'sit-boots': { full: 1, fn(s, t, a, o) { const u = fr(t / 9 + a.ph) * 9, g = win(u, 0.3, 7.2, 0.6), c = sin(t * 5.2); a.bg = g; a.bc = c; seat(s, H(o, 0.44, a), lerp(2, 18, g)); put(s, { sp: lerp(20, 76 + 2 * c, g), hp: lerp(-8, 0, g), hy: lerp(16 * no(t * 0.3, a.i), -8, g), Lq: 20, Rq: 20 }); }, feet: (i, t, a) => { const st = i ? 0.05 * abs(sin((fr(t / 9 + a.ph) * 9 - 7.6) * 5)) * win(fr(t / 9 + a.ph) * 9, 7.6, 8.8, 0.1) : 0; return [(i ? -1 : 1) * 0.15, st, i ? 0.3 : 0.42, 0, i ? -0.05 : 0.24]; }, hands(t, a) { const g = a.bg || 0, c = a.bc || 0, r = a.T[16], q = lap(t, a, 0, -0.1), f = [[r[0] + 0.06 + 0.03 * c, r[1] + 0.07 + 0.02 * abs(c), r[2] + 0.08, 0.3], [r[0] - 0.05 - 0.03 * c, r[1] + 0.07 + 0.02 * abs(c), r[2] + 0.08, 0.3]]; return f.map((h, i) => h.map((v, k) => lerp(q[i][k], v, g))); } },
  /** Mostra o telefone para o colega do lado. */
  'sit-phone': { full: 1, prop: 'phone', fn(s, t, a, o) { const m = sm(no(t * 0.16, a.i) * 2 + 0.4), l = win(fr(t / 7 + a.ph) * 7, 4.2, 6.4, 0.3); seat(s, H(o, 0.44, a), 0); put(s, { sp: 20 - 14 * l + 3 * l * sin(t * 13), hp: lerp(22, -10, l), hy: lerp(-6, 34 * (o.side || 1), m), sy: 8 * m * (o.side || 1), Rq: 20, Lq: 20 }); }, feet: legs(0.36, 0.44), hands(t, a, o) { const c = a.T[2], l = a.T[12]; return [[l[0], l[1] + 0.07, l[2] - 0.08, 0.45], [0.02 + 0.05 * (o.side || 1), c[1] - 0.02, c[2] + 0.34, 0.2]]; } },
  /** Toalha na cabeça, cotovelos nos joelhos, longe de todo mundo. */
  'sit-towel': { full: 1, fn(s, t, a, o) { const b = sin(t * 1.2 + a.ph), q = sm(no(t * 0.14, a.i) * 2); seat(s, H(o, 0.44, a), 6); put(s, { sp: 42 + 2.5 * b, hp: 26 + 6 * q, hy: 5 * no(t * 0.13, a.i), Lq: 30, Rq: 30 }); a.tq = q; }, feet: legs(0.3, 0.36, 0.18), hands(t, a) { const q = a.tq || 0, l = a.T[12], r = a.T[15], h = a.T[4]; return [[lerp(l[0] - 0.11, h[0] + 0.09, q), lerp(l[1] - 0.02, h[1] + 0.12, q), lerp(l[2] + 0.12, h[2] + 0.08, q), 0.5], [lerp(r[0] + 0.09, h[0] - 0.09, q), lerp(r[1] - 0.03, h[1] + 0.12, q), lerp(r[2] + 0.12, h[2] + 0.08, q), 0.5]]; } },
  /** Perna balançando de nervoso. */
  'sit-nervous': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.44, a), 6); put(s, { sp: 26, hp: 6 + 6 * no(t * 0.4, a.i), hy: 14 * no(t * 0.35, a.i + 1), Lq: 40, Rq: 40 }); }, [HEAR['l-down'], CHAT['t-scratch'], SEATED['s-lean']], { L: 4.6, calm: 0.3 }), feet: (i, t, a) => [(i ? -1 : 1) * 0.16, 0, 0.3, i ? 16 + 14 * sin(t * 21) * a.soft : 0, i ? -0.1 : 0.2], hands(t, a) { const [w, w2] = loose(a), l = a.T[12], r = a.T[15], x = (l[0] + r[0]) / 2, j = 0.02 * sin(t * 6); return [[x + 0.05 + j, l[1] + 0.04, l[2] + 0.02, 0.5, w], [x - 0.05 + j, r[1] + 0.03, r[2] + 0.03, 0.5, w2]]; } },

  // ---- Em pé no vestiário e na sede ----
  /** Desenha a jogada no quadro (superfície a 0,60 à frente, centro a y 1,45) e olha para trás para ver se entenderam. */
  'draw-board': { width: 0.14, fn(s, t, a, o) { const u = fr(t / 6.5 + a.ph) * 6.5, g = win(u, 0.2, 4.4, 0.45); a.dg = g; idle(s, t, a, 0.7); put(s, { sp: 3, sy: lerp(-26, -6, g), hy: lerp(-62, 4, g), hp: lerp(4, -8, g), Rq: 0, Lq: 14, ...LH(0.19, -0.17, 0.05, 0.62) }); }, hands(t, a, o) { const g = a.dg || 0, x = 0.16 * sin(t * 1.7) + 0.08 * sin(t * 4.1), y = 1.42 + 0.14 * sin(t * 1.15 + 1); return [null, [lerp(-0.26, -0.1 + x, g), lerp(1.24, y, g), lerp(0.34, 0.46, g), 0.3]]; } },
  /** Capitão cobrando o grupo: punho na palma, dedo no peito, olho no olho. */
  rally: { width: 0.17, fn: clipLoop((s, t, a) => { const q = no(t * 1.1, a.i); idle(s, t, a, 0.8); put(s, { sp: 8 + 3 * q, hp: -8, hy: 30 * no(t * 0.4, a.i + 1), ...LH(0.06, 0.04, 0.32, 0.3), ...RH(0.08 + 0.05 * abs(sin(t * 4)), 0.08, 0.3 - 0.02 * abs(sin(t * 4)), 0.4), Rq: 30 }); }, [clip(2.2, [[0, {}], [0.35, { ...arms(60, 26, 70), sp: 4 }], [0.6, { ...arms(40, 14, 96), sp: 16 }], [0.85, { ...arms(62, 26, 66) }], [1.1, { ...arms(38, 14, 98), sp: 16 }], [2.2, {}]]), clip(2.0, [[0, {}], [0.35, { ...RH(-0.02, 0.1, 0.19, 0.5), sp: 2 }], [0.6, { RZ: 0.24 }], [0.8, { RZ: 0.18 }], [2.0, {}]]), CHAT['t-point-mate'], CHAT['t-tell']], { L: 3.2, calm: 0.15 }) },
  /** Aperto de mão demorado; o outro está a 0,95 à frente. A esquerda vai ao braço dele. */
  handshake: { width: 0.13, full: 1, fn(s, t, a, o) { const u = since(o, t), p = sin(u * 9) * sm((u - 0.5) / 0.2) * (1 - sm((u - 2.2) / 0.5)); a.hs2 = p; put(s, { sp: 9 + 2 * p, hp: 2 + 4 * abs(sin(t * 2)) * sm(no(t * 0.6, a.i)), hy: (o.cam || 0) * sm((u - 2.4) / 0.6), sy: -6, px: -0.02 }); }, hands(t, a, o) { const g = (o.gap || 0.95) / a.scale, p = 0.025 * (a.hs2 || 0); return [[0.0, 1.2, g - 0.3, 0.45, o.warm === 0 ? 0 : 0.9], [-0.03, 1.02 + p, g / 2 - 0.02, 0.2]]; } },
  /** Segura a camisa aberta à frente do peito, sorrindo para a foto. */
  'hold-shirt': { width: 0.14, fn(s, t, a, o) { const b = sin(t * 1.5 + a.ph), up = o.up ?? 0; a.hu = up; put(s, { sp: -3 + b, hp: -4 + 3 * no(t * 0.4, a.i), hy: 14 * no(t * 0.3, a.i + 2), sr: 1.5 * b, Lq: -20, Rq: -20 }); }, hands: (t, a) => { const y = 1.3 + 0.6 * (a.hu || 0) + 0.008 * sin(t * 1.5); return [[0.21, y, 0.33, 0.3], [-0.21, y, 0.33, 0.3]]; } },
  /** Lustra a taça apoiada no antebraço. */
  polish: { width: 0.14, fn(s, t, a) { const w = t * 5.4, st = sm(no(t * 0.16, a.i) * 2.4 + 0.4); a.pw = w; a.ps = st; idle(s, t, a, 0.8); put(s, { sp: 6 + 1.5 * sin(w) * st, hp: lerp(4, 18, st), hy: lerp(16 * no(t * 0.3, a.i), 6, st), hr: 5 * no(t * 0.4, 2), Lq: 40, Rq: 10 }); }, hands(t, a) { const w = a.pw || 0, k = 0.5 + 0.5 * (a.ps || 0), c = a.T[2]; return [[0.1, c[1] - 0.14, 0.29, 0.3], [-0.03 + 0.055 * cos(w) * k, c[1] + 0.03 + 0.09 * sin(w * 0.5) * k, 0.36 + 0.03 * sin(w), 0.4]]; } },
  /** Andando ou parado com um monte de roupa nos braços. */
  'carry-pile': { stride: 0.88, fn(s, t, a) { put(s, { sp: -5, hp: 8 + 4 * no(t * 0.3, a.i), hy: 10 * no(t * 0.25, a.i), py: -0.02, sy: 0, ...HH(0.17, -0.13, 0.33, 0.3), Lq: -10, Rq: -10 }); } },
  /** Lendo papel em pé. */
  reading: { width: 0.14, fn(s, t, a) { const u = sm(no(t * 0.2, a.i) * 2 - 0.6); idle(s, t, a, 1); put(s, { sp: 5, hp: lerp(24, 0, u), hy: lerp(6 * sin(t * 0.9), 20 * no(t * 0.4, 1), u), ...HH(0.11, 0.0, 0.32, 0.25), Lq: -30, Rq: -30 }); } },
  /** Copo na mão, conversa mole. */
  coffee: { width: 0.13, fn: clipLoop((s, t, a) => { idle(s, t, a, 1.3); put(s, { sp: 2 + sin(t * 1.4), hp: 3 + 4 * no(t * 0.3, a.i), hy: 14 * no(t * 0.24, a.i), ...RH(0.14, 0.02, 0.26, 0.2), Rq: 6, ...LH(0.19, -0.17, 0.05, 0.62) }); }, [EXTRA.sip, EXTRA.sip, HEAR['l-nod'], clip(2.6, [[0, {}], [0.5, { ...LH(0.2, 0.06, 0.34, 0.3), sp: 6 }], [1.0, { LX: 0.3, hy: 10 }], [1.5, { LX: 0.16, LY: 0.0, hy: -8 }], [2.6, {}]])], { L: 4.4, calm: 0.15 }) },
  /** Escova a chuteira sentado. */
  'brush-boot': { full: 1, fn(s, t, a, o) { const w = t * 7.5, g = sm(no(t * 0.17, a.i) * 3 + 0.8); a.bw3 = sin(w) * g; seat(s, H(o, 0.44, a), 4); put(s, { sp: 24 + 1.5 * a.bw3, hp: lerp(4, 20, g), hy: lerp(20 * no(t * 0.3, a.i), 4, g), hr: 4 * no(t * 0.3, 3), Lq: 30, Rq: 20 }); }, feet: legs(0.34, 0.4, 0.17), hands(t, a) { const c = a.T[2], w = a.bw3 || 0; return [[0.06, c[1] - 0.2, c[2] + 0.28, 0.35], [-0.03, c[1] - 0.12 + 0.012 * abs(w), c[2] + 0.3 + 0.075 * w, 0.4]]; } },

  // ---- Mesa (cadeira a 0,41; tampo a 0,74, borda a 0,35 à frente) ----
  /** No telefone: ouve, fala, gesticula com a mão livre, dá tapa na mesa. */
  'desk-phone': { full: 1, fn: clipLoop((s, t, a, o) => { const n = sm(no(t * 0.3, a.i) * 2 + 0.3), b = no(t * 1.9, a.i); seat(s, H(o, 0.41, a), -4); put(s, { sp: 6 + 5 * n * b, hp: -2 + 4 * n * b, hy: -14 + 12 * no(t * 0.3, a.i + 1), hr: 10, ...RH(0.21, 0.31, 0.1, -1.7), Rq: 10, ...LH(0.18 + 0.08 * n * b, lerp(-0.12, 0.05 + 0.05 * b, n), 0.36, 0.3), Lq: 10 }); }, V(BOSS), { L: 4.8, calm: 0.2 }), feet: legs(0.34, 0.24) },
  /** Digitando. */
  'desk-type': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.41, a), 2); a.ty = sm(no(t * 0.22, a.i) * 3 + 1); put(s, { sp: 11, hp: 6 + 4 * no(t * 0.4, a.i), hy: 6 * no(t * 0.3, a.i + 1), Lq: 0, Rq: 0 }); }, [SEATED['s-lean'], CHAT['t-scratch'], HEAR['l-mate']], { L: 6.5, calm: 0.35 }), feet: legs(0.3, 0.38), hands(t, a) { const [w, w2] = loose(a), y = 0.79, k = 0.014 * (a.ty || 0); return [[0.1 + 0.02 * no(t * 3, 1), y + k * abs(sin(t * 15)), 0.42, 0.35, w], [-0.1 + 0.02 * no(t * 3, 4), y + k * abs(sin(t * 17 + 1)), 0.42, 0.35, w2]]; } },
  /** Assina o contrato: lê, assina, larga a caneta e sorri. */
  'desk-sign': { full: 1, fn(s, t, a, o) { const u = o.loop === 0 ? since(o, t) : fr(t / 9 + a.ph) * 9, g = win(u, 1.6, 5.4, 0.5), r = 1 - sm((u - 1.2) / 0.8), e = sm((u - 5.6) / 0.6); a.sgn = g; seat(s, H(o, 0.41, a), 4 + 6 * g); put(s, { sp: 14 + 10 * g - 12 * e, hp: 16 * r + 20 * g - 6 * e, hy: 8 * sin(t * 0.9) * r + 18 * e * (o.look || 1), Lq: 0, Rq: 10 }); }, feet: legs(0.3, 0.36), hands(t, a) { const g = a.sgn || 0; return [[0.15, 0.79, 0.44, 0.35], [lerp(-0.2, -0.05 + 0.05 * fr(t * 0.45) + 0.012 * sin(t * 21), g), 0.79 + 0.01 * sin(t * 17) * g, lerp(0.42, 0.45 + 0.014 * sin(t * 13), g), 0.35]]; } },
  /** Ouvindo do outro lado da mesa. */
  'sit-visit': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.41, a), -2); put(s, { sp: 8 + 1.4 * sin(t * 1.4 + a.ph), hp: -2 + 4 * no(t * 0.3, a.i), hy: 12 * no(t * 0.24, a.i), Lq: 34, Rq: 34 }); }, [SEATED['s-tell'], HEAR['l-nod'], HEAR['l-nod'], SEATED['s-laugh'], CHAT['t-shrug']], { L: 4.6, calm: 0.2 }), feet: legs(0.4, 0.3), hands: (t, a) => lap(t, a, 0, -0.08) },
  /** Reunião: escuta, anota, levanta a mão, ri. */
  'sit-meet': { full: 1, fn: clipLoop((s, t, a, o) => { seat(s, H(o, 0.41, a), 2); a.mw = hash(a.i * 3.1); put(s, { sp: 13 + 1.2 * sin(t * 1.3 + a.ph), hp: -4 + 5 * no(t * 0.3, a.i), hy: 14 * no(t * 0.22, a.i), Lq: 10, Rq: 10 }); }, [SEATED['s-note'], SEATED['s-hand'], SEATED['s-tell'], HEAR['l-nod'], HEAR['l-mate'], SEATED['s-lean'], SEATED['s-laugh']], { L: 4.8, calm: 0.15 }), feet: legs(0.28, 0.36, 0.13), hands(t, a) { const [w, w2] = loose(a), y = 0.78, c = a.mw > 0.5; return [[c ? 0.03 : 0.17, y, c ? 0.42 : 0.4, 0.4, w], [c ? -0.05 : -0.17, y + (c ? 0.02 : 0), c ? 0.44 : 0.4, 0.4, w2]]; } },

  // ---- Música ----
  /** Dois pra lá, dois pra cá, ombro solto. */
  'groove-side': { width: 0.15, fn(s, t, a) { const b = beat(a) * 0.5, c = sin(b), d = abs(sin(b * 2)); put(s, { px: 0.075 * c, rr: 6 * c, sr: -10 * c, sy: -12 * cos(b), ry: 8 * cos(b), py: -0.05 - 0.03 * d, sp: 6, hp: -2 + 6 * d, hy: 10 * no(t * 0.4, a.i), Ls: 34 + 16 * c, Rs: 34 - 16 * c, Lo: 26, Ro: 26, Le: 84 + 10 * d, Re: 84 + 10 * d, Lq: 10, Rq: 10 }); }, feet(i, t, a) { const b = beat(a) * 0.5, c = sin(b), m = i ? max0(c) : max0(-c); return [(i ? -1 : 1) * 0.15 + 0.045 * c, 0.05 * m, 0.03, 16 * m, (i ? -1 : 1) * 0.2]; } },
  /** Palma no contratempo do pagode, quadril mole. */
  'groove-clap': { width: 0.14, fn(s, t, a) { const b = beat(a), c = sin(b * 0.5), k = Math.pow(abs(cos(b * 0.5)), 2.5), g = 0.02 + 0.13 * (1 - k); put(s, { px: 0.045 * c, rr: 4 * c, sr: -7 * c, py: -0.03 - 0.025 * k, sp: 4, hp: -4 + 7 * k, ...HH(g, 0.16, 0.36, 0.25), Lq: 10, Rq: -10, hy: 14 * no(t * 0.35, a.i) }); } },
  /** Braço no alto, cantando junto. */
  'groove-sing': { width: 0.15, fn(s, t, a) { const b = beat(a) * 0.5, c = sin(b), v = floor(t / 8 + a.ph) % 2; put(s, { px: 0.05 * c, sr: 6 * c, py: -0.03 - 0.02 * abs(c), sp: -4, hp: -14 + 5 * abs(c), hy: 12 * no(t * 0.3, a.i), Rs: 142 + 12 * c, Ro: 22 + 12 * c, Re: 22, ...(v ? { Ls: 138 - 12 * c, Lo: 26, Le: 26 } : LH(0.02, 0.27, 0.24, 0.4)), Lq: 10, Rq: 0 }); } },
  /** Batuca no banco ou na mesa (superfície a `height`, 0,35 à frente). */
  'groove-drum': { full: 1, fn(s, t, a, o) { const b = beat(a); seat(s, H(o, 0.44, a), 2); put(s, { sp: 20 + 3 * abs(sin(b * 0.5)), hp: -6 + 8 * abs(sin(b * 0.5)), sr: 5 * sin(b * 0.5), hy: 16 * no(t * 0.4, a.i), Lq: -20, Rq: -20 }); }, feet: (i, t, a) => [(i ? -1 : 1) * 0.2, 0, 0.34, i ? 12 * abs(sin(beat(a) * 0.5)) : 0, i ? -0.2 : 0.2], hands(t, a) { const b = beat(a), l = a.T[12], r = a.T[15], u = max0(sin(b)), v = max0(sin(b * 2 + 2)); return [[l[0] - 0.02, l[1] + 0.06 + 0.12 * u, l[2] - 0.06, 0.45], [r[0] + 0.02, r[1] + 0.06 + 0.12 * v, r[2] - 0.06, 0.45]]; } },
  /** Pandeiro na esquerda: o aro é um objeto; a direita bate no tempo. */
  'groove-pandeiro': { width: 0.14, fn(s, t, a) { const b = beat(a), c = sin(b * 0.5); a.pb = abs(sin(b)); put(s, { px: 0.04 * c, sr: 6 * c, py: -0.03 - 0.02 * a.pb, sp: 5, hp: 4 + 5 * a.pb, hy: 12 * no(t * 0.4, a.i), Lq: 30, Rq: -30 }); }, hands(t, a) { const c = a.T[2], p = a.pb || 0; return [[0.1, c[1] + 0.05, 0.34, 0.35], [0.03 - 0.06 * p, c[1] + 0.12 + 0.13 * p, 0.33, 0.45]]; } },
};
function max0(v) { return v > 0 ? v : 0; }
