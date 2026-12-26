// Festa da arquibancada: leitura das arquibancadas a partir de quem está nelas. Só geometria, sem desenho (roda em node).
// Uma "face" é um lado inteiro do estádio visto do gramado: fundo (de frente para a câmera), os dois gols e o lado da câmera.
// Em cada face a gente tem duas medidas: `u`, ao longo da fileira, crescendo para a direita de quem olha do campo, e a fileira, de baixo para cima.

const H = Math.PI / 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), med = (L) => { if (!L.length) return 0; const s = [...L].sort((a, b) => a - b); return s[s.length >> 1]; };
export const FACE = ['back', 'left', 'front', 'right'];   // ry 0, +90°, 180°, -90°

/**
 * P: gente em coordenadas de mundo ({ x, y, z, ry, away, org }); n: quantos valem; o: centro do estádio { x, z }; skip(i): quem não conta (fora do lugar, criança no ombro).
 * Devolve, por face com gente em degrau: { id, ry, u: [x, z], n: [x, z], L: [índices], U: Float32Array (u de cada um), R: Int16Array (fileira),
 *   rows: [{ y, d }] (altura e recuo médio), u0, u1 (extremos), sp (vão entre vizinhos), pitch (comprimento do degrau na rampa), ang (inclinação), cx, cz, top }.
 */
export function standFaces(P, n, o, skip = null, want = (p) => !p.away) {
  const B = FACE.map((id, k) => ({ id, ry: k === 3 ? -H : k * H, I: [] }));
  for (let i = 0; i < n; i++) { const p = P[i]; if (!p || p.y < 0.3 || !want(p) || (skip && skip(i))) continue; const k = Math.round(wrap(p.ry) / H), f = B[(k + 4) % 4]; if (Math.abs(wrap(p.ry - f.ry)) < 0.32) f.I.push(i); }
  const out = [];
  for (const f of B) {
    if (f.I.length < 12) continue; const c = Math.cos(f.ry), s = Math.sin(f.ry), u = [c, -s], nr = [s, c], by = new Map();
    for (const i of f.I) { const k = P[i].y.toFixed(2); (by.get(k) || by.set(k, []).get(k)).push(i); }
    const rows = [...by.values()].filter((r) => r.length > 2).sort((a, b) => P[a[0]].y - P[b[0]].y); if (rows.length < 2) continue;
    const L = rows.flat(), U = new Float32Array(L.length), R = new Int16Array(L.length), info = []; let j = 0, u0 = 1e9, u1 = -1e9; const gaps = [];
    rows.forEach((r, k) => { let d = 0; const us = []; for (const i of r) { const p = P[i], a = (p.x - o.x) * u[0] + (p.z - o.z) * u[1]; U[j] = a; R[j] = k; j++; us.push(a); d -= (p.x - o.x) * nr[0] + (p.z - o.z) * nr[1]; if (a < u0) u0 = a; if (a > u1) u1 = a; } us.sort((a, b) => a - b); for (let q = 1; q < us.length; q++) { const g = us[q] - us[q - 1]; if (g > 0.3 && g < 1.3) gaps.push(g); } info.push({ y: P[r[0]].y, d: d / r.length }); });
    const dy = [], dd = []; for (let k = 1; k < info.length; k++) { const a = info[k].y - info[k - 1].y; if (a < 1.1) { dy.push(a); dd.push(Math.max(0.2, info[k].d - info[k - 1].d)); } }
    const ry = med(dy) || 0.44, rd = med(dd) || 0.62, mid = (u0 + u1) / 2, dm = med(info.map((q) => q.d));
    out.push({ id: f.id, ry: f.ry, u, n: nr, L, U, R, rows: info, u0, u1, sp: med(gaps) || 0.8, pitch: Math.hypot(ry, rd), ang: Math.atan2(ry, rd), cx: o.x + u[0] * mid - nr[0] * dm, cz: o.z + u[1] * mid - nr[1] * dm, top: info.at(-1).y });
  }
  return out;
}

/** Lances de uma face: fileiras seguidas sem vão entre elas. Devolve [[primeira, última]]. */
export function tiersOf(face) { const T = [[0, 0]]; for (let k = 1; k < face.rows.length; k++) { if (face.rows[k].y - face.rows[k - 1].y > 1.1) T.push([k, k]); else T.at(-1)[1] = k; } return T; }

/** Trecho de uma face entre dois valores de `u` (um setor): mesma forma, com os índices filtrados. */
export function slice(face, a, b) {
  const keep = []; for (let j = 0; j < face.L.length; j++) if (face.U[j] >= a && face.U[j] <= b) keep.push(j); if (keep.length < 8) return null;
  return { ...face, L: keep.map((j) => face.L[j]), U: Float32Array.from(keep, (j) => face.U[j]), R: Int16Array.from(keep, (j) => face.R[j]), u0: Math.max(a, Math.min(...keep.map((j) => face.U[j]))), u1: Math.min(b, Math.max(...keep.map((j) => face.U[j]))) };
}
