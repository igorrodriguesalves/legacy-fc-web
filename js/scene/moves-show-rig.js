// Base dos gestos do espetáculo (moves-show-*.js): montadores de pose e quatro recursos a mais no motor de atores.
// Um gesto (ACTS) ou pose (STANCES) deste repertório pode ter, além do que actors-moves.js já aceita:
//   act.feet(i, t, a, o) → [x, y, z, inclinação, giro] ou null   pé i (0 = esquerdo) no referencial do INÍCIO do gesto: o corpo anda e gira, o pé plantado não escorrega
//   act.turn = [[t, graus], ...]                                 giro do corpo inteiro (positivo = para a esquerda do ator)
//   act.hands(t, a, b, o, rig) → [mãoE, mãoD]                    cada mão [x, y, z, cotovelo, peso] no referencial do ator, ou null; b é o parceiro (opts.mate)
//   pose.grab(t, a, b, o, rig) → igual, na pose-base             (b vem de setStance(i, nome, { mate: j }))
//   act.tool(t, a, R, T, eul)                                    lugar do adereço da mão durante o gesto: escreve a matriz R e a posição T[17]
//   pose.ride = 1                                                o ator vai montado num osso do parceiro: { on: j, bone, at: [x, y, z], yaw, hop }
// Nada disso muda o esqueleto nem pesa em quem não usa: sem esses campos, tudo cai no caminho antigo.
import { ACTS, STANCES, C, sample } from './actors-moves.js';

export const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, floor = Math.floor;
export const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, fr = (v) => v - floor(v);
export const hash = (n) => fr(sin(n * 127.1 + 311.7) * 43758.5453);
/** Ruído suave de -1 a 1. */
export const no = (t, k = 0) => { const i = floor(t), u = sm(t - i); return lerp(hash(i + k * 57.3), hash(i + 1 + k * 57.3), u) * 2 - 1; };
/** Janela: sobe em a, fica, desce até b. */
export const win = (u, a, b, e = 0.2) => sm((u - a) / e) * sm((b - u) / e);
/** Pulso que sobe rápido e solta devagar: batida, palma, soco. */
export const hit = (u, k = 5) => (u < 0 ? 0 : Math.min(1, u * 14) * Math.exp(-k * Math.max(0, u - 0.07)));

// ---- Montadores de pose (graus; mãos em metros no referencial do peito, x sempre PARA FORA do corpo) ----
export const LA = (s, o, e, w = 0) => ({ Ls: s, Lo: o, Le: e, Lw: w }), RA = (s, o, e, w = 0) => ({ Rs: s, Ro: o, Re: e, Rw: w }), AR = (s, o, e, w = 0) => ({ ...LA(s, o, e, w), ...RA(s, o, e, w) });
export const LH = (x, y, z, p = 0.2, i = 1) => ({ LX: x, LY: y, LZ: z, LP: p, LI: i }), RH = (x, y, z, p = 0.2, i = 1) => ({ RX: -x, RY: y, RZ: z, RP: p, RI: i }), HH = (x, y, z, p = 0.2, i = 1) => ({ ...LH(x, y, z, p, i), ...RH(x, y, z, p, i) });
export const LL = (h, k, f = 0, a = 2, t = 0) => ({ Lh: h, Lk: k, Lf: f, La: a, Lt: t }), RL = (h, k, f = 0, a = 2, t = 0) => ({ Rh: h, Rk: k, Rf: f, Ra: a, Rt: t }), LG = (h, k, f = 0, a = 2, t = 0) => ({ ...LL(h, k, f, a, t), ...RL(h, k, f, a, t) });
export const AIR = { ikL: 0, ikR: 0 }, FLOOR = { ikL: 0, ikR: 0, gnd: 1 }, STAND = { ikL: 1, ikR: 1, gnd: 0 };
export const TK = (sp, hp = 0, py = 0, sy = 0, sr = 0) => ({ sp, hp, py, sy, sr });
/** Posição de descanso, para começar e terminar sem tranco. */
export const REST = { ...AR(0, 12, 26), sp: 3, hp: 0, hy: 0, hr: 0, sy: 0, sr: 0, py: 0, px: 0, pz: 0, rp: 0, rr: 0, ry: 0, Lq: 10, Rq: 10 };
export const put = (s, o) => { for (const k in o) s(k, o[k]); };

/**
 * Passos marcados. Cada pé recebe [[t de chegada, x para fora, z, { d: duração do passo, y, p, w, lift }], ...]; entre dois passos ele fica cravado.
 * p: inclinação (positivo levanta o calcanhar); w: giro para fora, em radianos; lift: altura do passo.
 */
export function steps(L, R) {
  const T = [L, R].map((q, i) => { const sg = i ? -1 : 1, H = [0, 0.115, i ? 0.02 : 0.09, {}]; return (q[0]?.[0] === 0 ? q : [H, ...q]).map(([t, x, z, o = {}]) => ({ t, x: x * sg, z, y: o.y || 0, p: o.p || 0, w: (o.w ?? 0.16) * sg, d: o.d ?? 0.26, l: o.lift ?? 0.07 })); });
  return (i, t) => { const q = T[i]; let k = 0; while (k < q.length - 1 && q[k + 1].t <= t) k++; const a = q[k], b = q[k + 1]; if (!b || t < b.t - b.d) return [a.x, a.y, a.z, a.p, a.w]; const u = cl((t - b.t + b.d) / b.d), e = sm(u), g = sin(u * Math.PI); return [lerp(a.x, b.x, e), Math.max(0, lerp(a.y, b.y, e) + g * b.l), lerp(a.z, b.z, e), lerp(a.p, b.p, e) + g * 15, lerp(a.w, b.w, e)]; };
}

// ---- Geometria entre dois atores ----
const Q = [0, 0, 0];
/** Ponto (x, y, z) do osso `bone` do ator b, em coordenadas da cena. */
export function boneW(b, bone, x = 0, y = 0, z = 0, out = Q) { const m = b.R[bone], t = b.T[bone], X = t[0] + m[0] * x + m[1] * y + m[2] * z, Y = t[1] + m[3] * x + m[4] * y + m[5] * z, Z = t[2] + m[6] * x + m[7] * y + m[8] * z, s = b.scale, c = cos(b.f), n = sin(b.f); out[0] = b.x + s * (c * X + n * Z); out[1] = b.base + s * Y; out[2] = b.z + s * (-n * X + c * Z); return out; }
/** Ponto da cena no referencial do ator a, em metros do corpo. */
export function localOf(a, p) { const dx = p[0] - a.x, dz = p[2] - a.z, c = cos(a.f), n = sin(a.f), s = a.scale; return [(c * dx - n * dz) / s, (p[1] - a.base) / s, (n * dx + c * dz) / s]; }
/** Alvo de mão no corpo do parceiro: osso, deslocamento, cotovelo e peso. */
export const on = (a, b, bone, x, y, z, p = 0.3, w = 1) => (b ? [...localOf(a, boneW(b, bone, x, y, z)), p, w] : null);
/** Ossos: 2 peito, 4 cabeça, 5/8 braço, 6/9 antebraço, 7/10 mão, 11/14 coxa, 12/15 canela, 13/16 pé (esquerdo/direito). */
export const BONE = { hip: 0, chest: 2, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16 };

/** Matriz por linhas dos giros y, z e x, em radianos (a mesma ordem do motor). */
export function euler(o, y, z, x) { const a = cos(y), b = sin(y), c = cos(z), d = sin(z), e = cos(x), f = sin(x); o[0] = a * c; o[1] = -a * d * e + b * f; o[2] = a * d * f + b * e; o[3] = d; o[4] = c * e; o[5] = -c * f; o[6] = -b * c; o[7] = b * d * e + a * f; o[8] = -b * d * f + a * e; return o; }
const wrap = (a) => a - TAU * Math.round(a / TAU), mateOf = (rig, o) => (o && o.mate >= 0 ? rig.a[o.mate] : null);
function blend(a, L, w) { if (!L || w <= 0.001) return; const H = a.hand || (a.hand = [null, null]); for (let i = 0; i < 2; i++) { const h = L[i]; if (!h) continue; const k = w * (h[4] ?? 1), q = H[i]; if (k <= 0.001) continue; if (!q || !(q.w > 0)) H[i] = { x: h[0], y: h[1], z: h[2], p: h[3] ?? 0.2, w: k }; else { q.x = lerp(q.x, h[0], k); q.y = lerp(q.y, h[1], k); q.z = lerp(q.z, h[2], k); q.p = lerp(q.p, h[3] ?? 0.2, k); q.w = Math.max(q.w, k); } } }

/** Liga os recursos acima numa classe Actors. Pode ser chamada mais de uma vez. Na fase 2 estes quatro ganchos entram no próprio actors.js. */
export function installShow(Actors) {
  const P = Actors.prototype; if (P.showRig) return; P.showRig = true; const feet = P.feet, aim = P.aim, pose = P.pose, update = P.update, props = P.props, place = P.place;
  P.feet = function (a, dt) {
    const A = a.act; if (A?.turn) { const T = A.turnT || (A.turnT = { t: A.turn.map((q) => q[0]), v: A.turn.map((q) => q[1]) }), v = sample(T, A.t) * Math.PI / 180 * A.m; a.f += v - (A.turnV || 0); A.turnV = v; }
    feet.call(this, a, dt); if (!A?.feet) return;
    if (!A.fo) { if (a.speed > 0.9 && A.t < 0.5) return; A.fo = { x: a.x, z: a.z, r: [A.r0[0], A.r0[1]], f: a.f - (A.turnV || 0), t: A.t, live: true }; }
    const O = A.fo, s = a.scale; // enquanto ele ainda freia ou vira para o alvo, a origem acompanha; depois fica cravada
    if (O.live) { const c = cos(A.f0), n = sin(A.f0), dx = -A.r0[0] * A.m, dz = A.r0[1]; O.x = a.x - (c * dx + n * dz); O.z = a.z - (-n * dx + c * dz); O.f = a.f - (A.turnV || 0); if (a.speed < 0.05 && (!A.o.toward || A.t >= Math.min(A.contact, 0.4))) O.live = false; }
    const k = A.t - O.t < 0.24 ? 1 - Math.pow(1 - sm((A.t - O.t) / 0.24), 0.6) : 1, c = cos(O.f), n = sin(O.f);
    for (let i = 0; i < 2; i++) {
      const q = a.foot[i]; if (q.free) continue; const j = A.m < 0 ? 1 - i : i, h = A.feet(j, A.t, a, A.o); if (!h) { q.plant = true; q.idle = false; q.y = 0; continue; }
      const x = h[0] * A.m, X = O.x + s * (c * x + n * h[2]), Z = O.z + s * (-n * x + c * h[2]); q.x += (X - q.x) * k; q.z += (Z - q.z) * k; q.y += (h[1] - q.y) * k; q.p += (h[3] - q.p) * k; q.yaw += wrap(O.f + h[4] * A.m - q.yaw) * k; q.plant = h[1] < 0.006; q.idle = false; if (q.y < 0) q.y = 0;
    }
  };
  P.aim = function (a) {
    aim.call(this, a); const A = a.act, S = STANCES[a.st]; if (S.grab) blend(a, S.grab(this.clock, a, mateOf(this, a.so), a.so || {}, this), sm(a.sw) * (1 - a.actW));
    if (A?.hands) { let L = A.hands(A.t, a, mateOf(this, A.o), A.o, this); if (L && A.m < 0) L = [L[1] && [-L[1][0], ...L[1].slice(1)], L[0] && [-L[0][0], ...L[0].slice(1)]]; blend(a, L, sm(A.t / A.in) * sm((A.dur - A.t) / A.out)); }
  };
  P.props = function (a) { props.call(this, a); const A = a.act; if (A?.tool && a.pn !== 'none') A.tool(A.t, a, a.R[17], a.T, euler); };
  P.pose = function (a) {
    const o = a.so; if (STANCES[a.st].ride && o && o.on >= 0) { // montado: o quadril vai para o ponto do osso do parceiro
      const b = this.a[o.on], p = boneW(b, o.bone ?? 2, ...(o.at || [0, 0.3, 0])), y = p[1] - (0.95 + (o.dy || 0)) * a.scale, f = b.f + (o.yaw || 0); if (!a.rd || a.rd.on !== o.on || a.sw < 0.02) a.rd = { on: o.on, x: a.x, z: a.z, y: a.base, f: a.f }; const R = a.rd, e = a.sw >= 1 ? 1 : sm(a.sw);
      a.x = lerp(R.x, p[0], e); a.z = lerp(R.z, p[2], e); a.base = lerp(R.y, y, e) + (o.hop || 0) * 4 * e * (1 - e); a.f = R.f + wrap(f - R.f) * e; a.vx = b.vx; a.vz = b.vz; this.riders = this.clock;
    } else if (a.rd) a.rd = null;
    pose.call(this, a);
  };
  /** Encosta o ator no piso da pose na hora, sem a subida suave: para usar junto de um corte. */
  P.settle = function (i) { const a = this.a[i]; if (!a) return; a.sw = 1; a.rd = null; if (!STANCES[a.st].ride) a.base = a.baseT ?? a.so?.base ?? STANCES[a.st].base ?? 0; };
  P.place = function (i, ...q) { const a = this.a[i]; if (a?.rd) { a.rd = null; a.base = 0; } place.call(this, i, ...q); };
  P.update = function (dt) { // a mancha de contato de quem está no alto fica no chão
    update.call(this, dt); if (this.riders !== this.clock) return; const me = this.blob.instanceMatrix.array; let n = 0; for (const a of this.a) { if (!a.active) continue; if (a.rd) me[n * 16 + 13] = 0.028; n++; }
  };
}

/**
 * Completa as chaves de um gesto: canal que não aparece numa chave fica onde estava e só se mexe perto da chave que o muda (sem isso ele derivaria o gesto inteiro).
 * Mão com alvo (LX, RX) e braço por ângulo (Ls, Rs) se revezam sozinhos: quem a chave cita é quem manda.
 */
export function tidy(d) {
  const K = d.keys; if (!K?.length) return d; for (const [H, X, A] of [['LI', 'LX', 'Ls'], ['RI', 'RX', 'Rs']]) { if (!K.some(([, o]) => X in o)) continue; let v = 0; for (const [, o] of K) { if (!(H in o)) o[H] = X in o ? 1 : A in o ? 0 : v; v = o[H]; } }
  const last = {}, add = []; K.forEach(([t, o], i) => { for (const c in o) { const p = last[c]; if (p && p.i < i - 1) { const at = Math.max(p.t, Math.min(K[i - 1][0], t - 0.34)); if (at > p.t + 0.03) add.push([at, { [c]: p.v }]); } last[c] = { i, t, v: o[c] }; } });
  for (const [t, o] of add) { const q = K.find((k) => abs(k[0] - t) < 1e-6); if (q) Object.assign(q[1], o); else K.push([t, o]); } K.sort((a, b) => a[0] - b[0]); return d;
}
/** Soma um repertório às tabelas do motor, sem trocar o que já existe. */
export function register(acts = {}, stances = {}) { for (const k in acts) if (!ACTS[k]) { const f = acts[k]; ACTS[k] = (o, a) => tidy(f(o, a)); } for (const k in stances) if (!STANCES[k]) STANCES[k] = stances[k]; }
export { C };
