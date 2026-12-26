// Marcação das cenas de corte: ninguém atravessa ninguém e ninguém tapa quem importa. Só no instante de um corte. Módulo puro.
import { GX, BZ, clamp, hyp } from './director/const.js';

/** Lugar livre mais perto de (x, z): ninguém a menos de `r`. `ok(x, z)` descarta pontos. */
export function vacant(S, x, z, me, r = 0.9, ok = () => true) {
  const { D } = S, L = D.P.filter((o) => o !== me && !(o.out && !o.leaving)), fit = (a, b) => Math.abs(a) < GX && Math.abs(b) < BZ + 0.4 && ok(a, b) && L.every((o) => hyp(o.x - a, o.z - b) > r); if (fit(x, z)) return { x, z };
  for (let q = 0.6; q < 9; q += 0.55) for (let k = 0; k < 12; k++) { const a = x + Math.sin(k * 0.524 + q) * q, b = z + Math.cos(k * 0.524 + q) * q; if (fit(a, b)) return { x: a, z: b }; } return { x, z };
}
/** Chama fn quando p chega de fato em (x, z), a partir de `t` segundos; desiste de esperar em mais 0,7 s. */
export function arrive(S, p, x, z, t, fn, r = 0.15) { const { D } = S; let n = 0; const look = () => { if (hyp(p.x - x, p.z - z) > r && n++ < 14) D.at(0.05, look); else fn(); }; D.at(Math.max(0.05, t), look); }
/** Estaciona quem não é da cena no outro lado do campo, longe da lente. (x, z): meio do bloco. */
export function park(S, L, x, z) { L.forEach((p, i) => { if (!p || (p.out && !p.leaving)) return; const v = vacant(S, clamp(x + (i % 6 - 2.5) * 1.5, -(GX - 0.6), GX - 0.6), clamp(z + (Math.floor(i / 6) - 1) * 1.7, -(BZ - 0.5), BZ - 0.5), p); if (p.low) { S.D.stance(p, 'play'); p.low = false; } S.put(p, v.x, v.z, p.facing); S.hold(p, null); }); }
/** Tira do caminho de a até b (e de um raio em volta de b) quem não é da cena. Só no instante de um corte. */
export function clearPath(S, a, b, keep = [], w = 1.15, round = 0, all = false) {
  const { D } = S, K = new Set(keep), dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2), nx = -dz / l, nz = dx / l; let k = 0;
  for (const p of D.P) { if ((p.out && !p.leaving) || K.has(p) || (p.low && !all) || p.i >= 28) continue; const f = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1), ox = p.x - a.x - dx * f, oz = p.z - a.z - dz * f, o = hyp(ox, oz); if (o > w && hyp(p.x - b.x, p.z - b.z) > round) continue; const s = Math.sign(ox * nx + oz * nz) || (k++ % 2 ? 1 : -1), far = Math.max(w, round) + 0.9 + (k % 3) * 0.5, st = p.stance; let x = a.x + dx * f + nx * s * far, z = a.z + dz * f + nz * s * far; if (Math.abs(z) > BZ + 0.1 || Math.abs(x) > GX - 0.4) { x = a.x + dx * f - nx * s * far; z = a.z + dz * f - nz * s * far; } const v = vacant(S, clamp(x, -(GX - 0.4), GX - 0.4), clamp(z, -(BZ + 0.1), BZ + 0.1), p, 0.9, (X, Z) => { const g = clamp(((X - a.x) * dx + (Z - a.z) * dz) / l2, 0, 1); return hyp(X - a.x - dx * g, Z - a.z - dz * g) > w && hyp(X - b.x, Z - b.z) > round; }); S.put(p, v.x, v.z, p.facing); D.stance(p, p.low && /lie|heap|sit|fish|kneel|starfish|laugh/.test(st) ? 'play' : st); p.low = p.low && p.stance === st; S.hold(p, null); }
}
