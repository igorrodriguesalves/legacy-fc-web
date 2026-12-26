// Quem fica onde na arquibancada dos eventos: setor da organizada atrás do gol, formação da bateria, desenho do mosaico e a divisa com o visitante.
// Só geometria: recebe as vagas do estádio (stadium.spots) e devolve posições. Quem desenha é crowd.js.
import { textBits } from './geo.js';

const PI2 = Math.PI / 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (a, b) => Math.abs(wrap(a - b)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Formação por nível de bateria: [lugar na fila, fileira, instrumento]. Fileira -1 é o mestre, de frente para os músicos. */
export const LINEUP = [
  [],
  [[-0.55, 0, 'surdo'], [0.6, 0, 'tamborim']],
  [[-1.65, 0, 'tamborim'], [-0.6, 0, 'repique'], [0.5, 0, 'caixa'], [1.6, 0, 'tamborim'], [-1.15, 1, 'surdo'], [0, 1, 'caixa'], [1.15, 1, 'surdo']],
  [[-2.75, 0, 'tamborim'], [-1.65, 0, 'chocalho'], [-0.55, 0, 'repique'], [0.55, 0, 'caixa'], [1.65, 0, 'repique'], [2.75, 0, 'tamborim'], [-2.2, 1, 'surdo'], [-1.1, 1, 'caixa'], [0, 1, 'surdo'], [1.1, 1, 'caixa'], [2.2, 1, 'surdo'], [0, -1, 'mestre']],
];

/**
 * Setor da organizada do mandante, em coordenadas locais do estádio. `k`: tamanho, 0 a 1. Três casos: 'stand' (arquibancada atrás do gol da esquerda),
 * 'ground' (campo pequeno: em pé, na beira) e 'side' (estádio sem lance atrás do gol, ou com o visitante lá: meio do lado do fundo).
 */
export function sector(spots, lv, k) {
  const w = 6.6 + 5 * clamp(k, 0, 1), E = spots.filter((s) => !s.away && s.x < -17 && s.y > 0.3 && near(s.ry, PI2) < 0.42), mid = clearMid(E, w), W = E.filter((s) => Math.abs(s.z - mid) < w / 2), foe = spots.some((s) => s.away && s.x < -17 && s.y > 0.3);
  if (W.length >= 26 && lv > 0) return onStand('stand', W, PI2, w, mid);
  if (lv < 3 && !foe) return onGround(lv, w, k);
  return onStand('side', spots.filter((s) => !s.away && s.z < -12 && s.y > 0.3 && near(s.ry, 0) < 0.3 && Math.abs(s.x) < w / 2), 0, w, 0);
}
/** Meio do bloco: o mais perto do gol em que as primeiras fileiras não têm boca de acesso no lugar da bateria. */
function clearMid(L, w) {
  let best = -0.9, bs = 1e9; if (L.length < 26) return best; const y = [...new Set(L.map((s) => s.y.toFixed(1)))].sort((a, b) => a - b).slice(1, 3);
  for (const m of [-0.9, 0, -2, -3, 1.2, -4, -5, 2.4, -6]) { let gap = 0, n = 0; for (const q of y) { const Z = L.filter((s) => s.y.toFixed(1) === q && Math.abs(s.z - m) < 3.6).map((s) => s.z).sort((a, b) => a - b); n += Z.length; for (let i = 1; i < Z.length; i++) gap = Math.max(gap, Z[i] - Z[i - 1]); if (Z.length < 6) gap = 9; } const s = gap * 3 + Math.abs(m + 0.9) * 0.35 - n * 0.02; if (s < bs) { bs = s; best = m; } }
  return best;
}
function onStand(kind, L, ry, w, mid) {
  const by = new Map(); for (const s of L) { const q = s.y.toFixed(1); (by.get(q) || by.set(q, []).get(q)).push(s); } const all = [...by.values()].filter((r) => r.length > 3).sort((a, b) => a[0].y - b[0].y).slice(0, 7), rows = all.length ? all : [L], set = new Set(rows.flat()), side = kind === 'side';
  const u = [Math.cos(ry), -Math.sin(ry)], n = [Math.sin(ry), Math.cos(ry)], lat = (s) => (side ? s.x - mid : mid - s.z), pick = (r, a) => rows[clamp(r, 0, rows.length - 1)].reduce((b, s) => (Math.abs(lat(s) - a) < Math.abs(lat(b) - a) ? s : b)), f0 = pick(0, 0), out = new Set(), y0 = f0.y;
  return {
    kind, ry, w, u, n, rows: rows.length, y: pick(1, 0).y, top: rows.at(-1)[0].y, has: (s) => set.has(s) && !out.has(s), off: (s) => out.has(s), people: [], cx: f0.x, cz: f0.z,
    /** Lugar de um músico ou porta-bandeira; tira do caminho quem está na cadeira dele e na da frente. */
    place(a, row) {
      const r = row + 1, s = pick(r, a); out.add(s); for (const q of rows[clamp(r, 0, rows.length - 1)]) if (Math.hypot(q.x - s.x, q.z - s.z) < 0.68) out.add(q); if (r > 0) for (const q of rows[r - 1] || []) if (Math.abs(lat(q) - lat(s)) < 0.58) out.add(q);
      return { x: s.x, y: s.y, z: s.z, ry: row < 0 ? s.ry + Math.PI : s.ry };
    },
    /** A geral não fica em pé na frente da faixa. */
    hit: side ? null : (x, z) => x < f0.x + 2 && Math.abs(z - mid) < w / 2 + 0.2,
    name: { x: f0.x + n[0] * 0.44, y: y0 + 1.02, z: side ? f0.z + 0.44 : mid, ry, w: Math.min(w * 0.95, 9.4), h: 0.98 },
  };
}
/** Em pé no chão: fileiras apertadas atrás do alambrado ou da corda, com a faixa em duas varas por cima das cabeças. */
function onGround(lv, w, k) {
  const xf = [-18.5, -19.5, -19.9][lv], zc = [-1.4, -4.3, -3.2][lv], D = 3 + Math.round(k * 2), P = [], back = 0.85, UP = [0, 0.3, 0.42][lv], high = (x) => Math.max(0, Math.round((xf - x) / 0.7)) * UP; let r = 97; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < D; i++) { const n = Math.floor(w / 0.6); for (let j = 0; j < n; j++) P.push({ x: xf - i * 0.7 - rnd() * 0.12, y: i * UP, z: zc - w / 2 + (j + 0.5 + (i % 2) * 0.4 - 0.2) * w / n, ry: PI2, away: false }); }
  const out = new Set(); return {
    kind: 'ground', ry: PI2, w, u: [0, -1], n: [1, 0], rows: D, y: 0, top: 0, has: () => false, off: () => false, cx: xf, cz: zc, get people() { return P.filter((p) => !out.has(p)); },
    place(a, row) { const x = xf - (row < 0 ? -0.12 : back + row * 0.95) * 1, z = zc - a; for (const p of P) if (Math.abs(p.z - z) < 0.62 && p.x > x - 0.45) out.add(p); return { x, y: row < 0 ? 0 : high(x), z, ry: row < 0 ? -PI2 : PI2 }; },
    steps: UP ? { kind: 'steps', x: xf + 0.05, z: zc, ry: PI2, n: D - 1, up: UP, w: w + 0.6, rd: 0.7 } : null,
    /** Ninguém de fora do bloco parado em cima dele. */
    hit: (x, z) => x < xf + 0.7 && x > xf - D * 0.7 - 0.6 && Math.abs(z - zc) < w / 2 + 0.4,
    name: { x: xf - D * 0.7 - 0.1, y: 3.5 + (D - 1) * UP, z: zc, ry: PI2, w: Math.min(w * 0.9, 8.6), h: 0.98, poles: true },
  };
}

/**
 * Mosaico: escreve em cada vaga (`card`) a cor do cartão, 1 principal, 2 segunda, 3 branco. Com fileiras de sobra, a sigla do clube sai em branco no meio,
 * entre duas faixas; sem espaço para letra, vira faixa diagonal. Devolve as vagas que precisam de gente para o desenho fechar.
 */
export function mosaic(L, word) {
  const by = new Map(); for (const s of L) { const q = s.y.toFixed(1); (by.get(q) || by.set(q, []).get(q)).push(s); } const rows = [...by.values()].sort((a, b) => a[0].y - b[0].y), bits = word ? textBits(word) : null, cols = bits ? bits[0].length : 0;
  // Um lance por vez: entre o de baixo e o de cima há um vão, e a letra não atravessa vão. O maior lance leva a sigla.
  const tiers = [[]]; rows.forEach((R, i) => { if (i && R[0].y - rows[i - 1][0].y > 1.1) tiers.push([]); tiers.at(-1).push(R); }); const main = tiers.reduce((a, t) => (t.length > a.length ? t : a));
  const x0 = Math.min(...L.map((s) => s.x)), x1 = Math.max(...L.map((s) => s.x)), c = (x0 + x1) / 2, cell = clamp((x1 - x0 - 3) / Math.max(1, cols), 0.6, 1.55), n = main.length, letters = bits && n >= 5 && cell > 1.05 && cols * cell < x1 - x0, base = letters ? Math.floor((n - 5) / 2) : 0;
  for (const t of tiers) t.forEach((R, i) => { for (const s of R) {
    if (!letters || t !== main) { s.card = Math.floor((((s.x + s.y * 1.6 + 60) / 3.4) % 2)) + 1; continue; }
    const row = base + 4 - i, col = Math.floor((s.x - c) / cell + cols / 2), on = row >= 0 && row < 5 && col >= 0 && col < cols && bits[row][col]; s.card = on ? 3 : i < base || i > base + 4 || Math.abs(s.x - c) > cols * cell / 2 + 1.6 ? 2 : 1;
  } });
  return new Set(L);
}

/**
 * Divisa entre as torcidas, onde a confusão acontece. `P`: gente já colocada, em coordenadas de mundo. Prefere o lado do fundo, que a câmera vê.
 * Devolve { x, z, y, ry, u, n, rows: [{ x, y, z }] } com as fileiras da frente para trás; null sem gente que chegue.
 */
export function rift(P, prefer = null) {
  const V = P.filter((p) => p.away), H = P.filter((p) => !p.away); if (H.length < 8) return null; let best = null, bs = -1;
  const crowdAt = (L, x, z, r) => { let n = 0; for (const p of L) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) n++; return n; };
  // Só interessa visitante com mandante por perto: uma grade de 5 em 5 acha esses sem comparar todo mundo com todo mundo.
  const cell = (x, z) => (Math.floor(x / 5) + 50) * 100 + Math.floor(z / 5) + 50, G5 = new Set(H.map((p) => cell(p.x, p.z))), E = V.filter((p) => { for (const a of [-5, 0, 5]) for (const b of [-5, 0, 5]) if (G5.has(cell(p.x + a, p.z + b))) return true; return false; }), step = Math.max(1, Math.floor(E.length / 40));
  if (V.length > 6) for (let i = 0; i < E.length; i += step) {
    const v = E[i]; let h = null, bd = 5.5; for (const q of H) { const dx = q.x - v.x, dz = q.z - v.z; if (dx > bd || dx < -bd || dz > bd || dz < -bd || Math.abs(q.y - v.y) > 0.6) continue; const d = Math.sqrt(dx * dx + dz * dz); if (d < bd && near(q.ry, v.ry) <= 0.5) { bd = d; h = q; } } if (!h) continue;
    const x = (v.x + h.x) / 2, z = (v.z + h.z) / 2, s = Math.min(crowdAt(V, x, z, 4), crowdAt(H, x, z, 4) * 0.8) * (v.z < -8 ? 1.7 : v.z > 8 ? 0.6 : 1) * (v.y > 0.3 ? 1.2 : 1); if (s > bs) { bs = s; best = { x, z, ry: v.ry }; }
  }
  if (!best || bs < 1.5) best = prefer; if (!best) return null; const ry = best.ry, u = [Math.cos(ry), -Math.sin(ry)], n = [Math.sin(ry), Math.cos(ry)], G = new Map();
  for (const p of P) { const dx = p.x - best.x, dz = p.z - best.z, a = dx * u[0] + dz * u[1], d = dx * n[0] + dz * n[1]; if (Math.abs(a) > 2.6 || Math.abs(d) > 7 || near(p.ry, ry) > 0.6) continue; const k = p.y > 0.3 ? 'y' + p.y.toFixed(1) : 'd' + Math.round(d / 0.8), g = G.get(k) || G.set(k, { y: 0, d: 0, n: 0 }).get(k); g.y += p.y; g.d += d; g.n++; }
  const rows = [...G.values()].filter((g) => g.n > 0).map((g) => ({ y: g.y / g.n, d: g.d / g.n })).sort((a, b) => b.d - a.d).slice(0, 8).map((g) => ({ y: g.y, x: best.x + n[0] * g.d, z: best.z + n[1] * g.d })); if (!rows.length) return null;
  return { x: rows[0].x, z: rows[0].z, y: rows[0].y, ry, u, n, rows };
}
