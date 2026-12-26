// Biblioteca de planos das cenas de corte. Um plano é um objeto simples; quem o transforma em câmera é tv.js.
// at:   ator, ponto { x, y?, z } ou função que devolve um ponto. O plano acompanha.
// from: { az, d, h } em volta do alvo (az 0 = do lado da câmera de TV, +z) ou { x, y, z } fixo.
// w, t: meia-largura e meia-altura visíveis, em unidades de cena. y: altura do olhar. move: deriva por segundo { az, d, h, x, y, z }.
// clip: fração da distância que a lente ignora (tira da frente quem está colado na câmera).
import { GX, BZ, REAL, FL, clamp, hyp } from './const.js';

const LX = REAL ? GX + 4 : GX + 1.1, LZ = REAL ? BZ + 3 : BZ + 1;   // a câmera de campo não sai daqui: além disso há placas, alambrado e gente (na proporção real o recuo é maior: CAMPO.out)
const point = (a) => (typeof a === 'function' ? a() : a);
export const shot = (kind, o) => ({ kind, w: 2.4, t: 1.5, y: 1.25, clip: 0.52, lag: 7, sway: 0.5, time: 0, ...o });

/** Azimute livre: o mais perto de `want` em que ninguém tapa o alvo e a câmera cabe no campo. */
export function clearAz(D, at, want, d, skip = [], span = 1.5) {
  const q = point(at), all = [q, ...skip]; let best = want, bs = 1e9;
  for (let k = 0; k <= 12; k++) for (const s of k ? [-1, 1] : [1]) {
    const a = want + s * k * span / 12, cx = clamp(q.x + Math.sin(a) * d, -LX, LX), cz = clamp(q.z + Math.cos(a) * d, -LZ, LZ), l = hyp(cx - q.x, cz - q.z) || 1; let c = Math.abs(a - want) * 0.9 + (l < d * 0.6 ? 2.5 * (1 - l / d) : 0);
    for (const p of D.P) { if ((p.out && !p.leaving) || all.includes(p)) continue; const f = ((p.x - q.x) * (cx - q.x) + (p.z - q.z) * (cz - q.z)) / (l * l); if (f < 0.03 || f > 0.66) continue; const o = hyp(p.x - q.x - (cx - q.x) * f, p.z - q.z - (cz - q.z) * f); if (o < 0.85) c += 1.3 - o; }
    if (c < bs - 1e-6) { bs = c; best = a; }
  }
  return best;
}

/** Close de jogador: teleobjetiva baixa, na altura do peito. */
export const close = (D, p, az, o = {}) => { const d = o.d ?? 7; return shot('close', { at: p, from: { az: o.fix ? az : clearAz(D, p, az, d, o.skip), d, h: o.h ?? 1.05 }, w: 1.15, t: 1.3, y: 1.35, ...o }); };
/** Plano médio de lado, baixo, com o fundo comprimido: a imagem clássica de cinejornal. */
export const low = (D, p, az, o = {}) => { const d = o.d ?? 10; return shot('low', { at: p, from: { az: o.fix ? az : clearAz(D, p, az, d, o.skip), d, h: o.h ?? 1.1 }, w: 2.3, t: 1.7, y: 1.2, lead: 0.25, ...o }); };
/** Torcida vista do campo. `f`: frente do setor { x, z, n: [x, z], u: [x, z] }; a: deslocamento ao longo dela. */
export const fans = (f, o = {}) => { const { a = 0, d = 11, h = 1.7, w = 2.4, y = 1.5, back = 0.4 } = o; return shot('fans', { at: { x: f.x + f.u[0] * a - f.n[0] * back, z: f.z + f.u[1] * a - f.n[1] * back }, from: { az: Math.atan2(f.n[0], f.n[1]) + (o.az || 0), d, h }, clip: 0.72, t: 2, ...o, w, y }); };
/** Geral alto do estádio, descendo devagar. */
export const aerial = (s = 1, o = {}) => shot('aerial', { at: { x: 0, z: -FL(2) }, from: { x: s * FL(27), y: FL(31), z: FL(49) }, free: true, w: FL(27), t: FL(17), y: 2.4, clip: 0.1, move: { x: -s * FL(2.6), y: -FL(2.2), z: -FL(1.6) }, sway: 0, ...o });   // o estádio inteiro: cresce com o campo
/** Travelling: o olhar corre do ponto a ao b em T segundos. */
export const dolly = (a, b, T, o = {}) => { const s = shot('dolly', { from: { az: 0, d: 6, h: 1.2 }, lag: 99, ...o }), q = { x: a.x, z: a.z }; s.at = () => { const u = clamp(s.time / T, 0, 1), e = u * u * (3 - 2 * u) * 0.6 + u * 0.4; q.x = a.x + (b.x - a.x) * e; q.z = a.z + (b.z - a.z) * e; return q; }; return s; };

/** Resolve o plano no instante atual: posição da câmera, ponto olhado e abertura. */
export function resolve(s, dt, out, calm) {
  const q = point(s.at), v = s.lead && q.vx !== undefined ? s.lead : 0, y = q.y !== undefined && q.i === undefined ? q.y : s.y, tx = q.x + (q.vx || 0) * v, tz = q.z + (q.vz || 0) * v, k = s.p ? 1 - Math.exp(-dt * s.lag) : 1, p = s.p || (s.p = { x: tx, y, z: tz }); s.time += dt; p.x += (tx - p.x) * k; p.y += (y - p.y) * k; p.z += (tz - p.z) * k;
  const F = s.from, m = calm ? {} : s.move || {}, T = s.time; let x, h, z; if (F.az !== undefined) { const a = F.az + (m.az || 0) * T, d = F.d + (m.d || 0) * T; x = p.x + Math.sin(a) * d; h = F.h + (m.h || 0) * T; z = p.z + Math.cos(a) * d; if (!s.free) { x = clamp(x, -LX, LX); z = clamp(z, -LZ, LZ); } } else { x = F.x + (m.x || 0) * T; h = F.y + (m.y || 0) * T; z = F.z + (m.z || 0) * T; }
  const w = calm ? 0 : s.sway * Math.min(s.w, 4) * 0.018; out.x = p.x + w * Math.sin(T * 1.7 + s.w * 9); out.y = p.y + w * Math.sin(T * 2.3 + 1); out.z = p.z; out.px = x; out.py = Math.max(0.35, h); out.pz = z; out.w = s.w * (1 + (m.w || 0) * T); out.t = s.t * (1 + (m.w || 0) * T); out.clip = s.clip; return out;
}

// ---- Planos de dentro do campo (lances decisivos) ----
/** Olho no gramado e lista do que tem que caber: { eye: [x, y, z] ou função(tempo, plano), see: função que devolve [[x, y, z], ...] }.
 *  A câmera vira para o conjunto e abre o quanto precisa na área livre da tela, em pé ou deitada, então o mesmo plano serve às duas.
 *  m: margem [lado, altura] em fração da área livre. ax, ay: para onde vai a sobra (-1 esquerda ou embaixo, 1 direita ou em cima).
 *  fov: [mínimo, máximo] em graus. drift: deriva do olho por segundo. lag: rapidez com que acompanha. near: plano de corte (tira o que está colado na lente). */
export const view = (kind, o) => ({ kind, view: true, free: true, m: [0.05, 0.05], ax: 0, ay: 0, fov: [9, 72], near: 0.22, lag: 9, sway: 0.5, time: 0, w: 2.4, t: 1.5, y: 1.2, ...o });

/** Resolve o plano: posição do olho, rumo, inclinação e abertura vertical, em unidades de cena e radianos. `fr`: área livre { w, h }; H: altura da tela. */
export function solveView(s, dt, fr, H, calm, out = {}) {
  s.time += dt; const T = s.time, e = typeof s.eye === 'function' ? s.eye(T, s) : s.eye, k = calm ? 0 : T, dr = s.drift || [0, 0, 0], ex = e[0] + dr[0] * k, ey = Math.max(0.24, e[1] + dr[1] * k), ez = e[2] + dr[2] * k, L = s.see(T, s);
  let mx = 0, my = 0, mz = 0; for (const q of L) { mx += q[0]; my += q[1]; mz += q[2]; } const n = L.length, dx = mx / n - ex, dy = my / n - ey, dz = mz / n - ez; let yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(-dy, hyp(dx, dz)), hx = 0.1, hy = 0.1;
  for (let i = 0; i < 6; i++) {
    const sn = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const q of L) { const X = q[0] - ex, Y = q[1] - ey, Z = q[2] - ez, f = Math.max(0.35, -sn * cp * X - sp * Y - c * cp * Z), a = (c * X - sn * Z) / f, b = (-sn * sp * X + cp * Y - c * sp * Z) / f; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
    hx = Math.max(0.02, (x1 - x0) / 2); hy = Math.max(0.02, (y1 - y0) / 2); yaw -= Math.atan((x0 + x1) / 2); pitch -= Math.atan((y0 + y1) / 2);
  }
  const lo = H / 2 / Math.tan(s.fov[1] * Math.PI / 360), hi = H / 2 / Math.tan(s.fov[0] * Math.PI / 360); let F = clamp(Math.min(fr.w * (0.5 - s.m[0]) / hx, fr.h * (0.5 - s.m[1]) / hy), lo, hi); if (s.zoom && !calm) F *= 1 + s.zoom * T;
  if (s.ax) yaw -= Math.atan(s.ax * Math.max(0, fr.w * (0.5 - s.m[0]) / F - hx)); if (s.ay) pitch -= Math.atan(s.ay * Math.max(0, fr.h * (0.5 - s.m[1]) / F - hy));
  const K = s.k; if (!K) s.k = { yaw, pitch, F: Math.log(F) }; else { const u = 1 - Math.exp(-dt * s.lag), w = Math.atan2(Math.sin(yaw - K.yaw), Math.cos(yaw - K.yaw)); K.yaw += w * u; K.pitch += (pitch - K.pitch) * u; K.F += (Math.log(F) - K.F) * u * 0.7; }
  const a = calm ? 0 : s.sway * 0.0032; out.px = ex; out.py = ey; out.pz = ez; out.yaw = s.k.yaw + a * Math.sin(T * 1.9 + ex); out.pitch = s.k.pitch + a * Math.sin(T * 2.6 + 1); out.fov = clamp(2 * Math.atan(H / 2 / Math.exp(s.k.F)) * 180 / Math.PI, 4, 88); out.near = s.near; return out;
}
