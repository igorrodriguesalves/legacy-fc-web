// O estádio em metros visto de dentro do campo: bancos de doze lugares, estrutura das placas, guarda-corpo e corrimãos, túnel, o que fica pela beira do gramado,
// e o lado S de cima (escondido na câmera de transmissão), com o povo dele. Montado aos poucos pela lente (stadium-near.js), como o de perto da maquete.
import * as THREE from './three.js';
import { Builder, shade, rectPoly } from './geo.js';
import { P, beam, along } from './stadium-kit.js';
import { cornerFlags } from './stadium-turf.js';
import { nearSide } from './stadium-near-kit.js';
import { INK, STEEL, WHITE, CONC } from './props.js';
import { REAL, GENTE, RECUO } from './scale.js';
import { STADIUM } from './layout.js';
import { spot, span, columns, facets } from './stadium-real-kit.js';

const A = REAL.a, B = REAL.b, PI = Math.PI, H = PI / 2, GRAPH = '#2b3238', YELLOW = '#f0c93a';
const tube = (b, pts, w, col) => { for (let i = 1; i < pts.length; i++) beam(b, pts[i - 1], pts[i], w, w, col); };

/** Banco de reservas de 12 lugares, com a frente em z: casca de acrílico com arcos, poltronas (grandes) ou conchas, isopor e garrafas. */
function dugNear(b, { x, z, d }, o) {
  const { c1, c2, lv } = o, { w, h } = GENTE.banco, top = lv > 3, W = w / 2, prof = [[-d, 0.12], [-d - 0.07, 0.8], [-d + 0.02, 1.4], [-d + 0.3, 1.86], [-d + 0.85, h - 0.04], [-0.1, h]], rib = top ? '#dfe5e7' : '#e6e9e6'; b.at(x, 0, z, 0, () => {
    b.box(0, 0.02, -d / 2, w + 0.2, 0.1, d + 0.1, '#c9c4b8', { r: 0, top: '#39434a' }); b.box(0, 0.02, 0.02, w + 0.2, 0.105, 0.06, YELLOW, { r: 0 });
    for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], full = i >= 3 || !i, c = full ? c1 : '#a9d3de'; b.quad([-W, y0, z0], [W, y0, z0], [W, y1, z1], [-W, y1, z1], full ? shade(c, 0.88) : '#6fa9bb', full ? 'matte' : 'glass', full ? c : '#d3ecf2'); if (full) b.quad([-W, y0 - 0.04, z0 + 0.04], [W, y0 - 0.04, z0 + 0.04], [W, y1 - 0.05, z1], [-W, y1 - 0.05, z1], '#dfe3e2'); }
    for (const s of [-W, W]) { b.quad([s, 0.12, -d], [s, 0.12, -0.5], [s, 1.35, -0.25], [s, 1.4, -d], '#6fa9bb', 'glass', '#cfe9ef'); b.quad([s, 1.4, -d], [s, 1.35, -0.25], [s, h, -0.1], [s, 1.86, -d + 0.3], c1); } for (let k = 0; k <= 6; k++) { const px = -W + w * k / 6; tube(b, prof.map(([pz, y]) => [px, y, pz]), 0.05, rib); }
    b.box(0, h - 0.26, -0.08, w + 0.12, 0.28, 0.08, c1, { r: 0 }); for (const y of [h - 0.29, h + 0.02]) b.box(0, y, -0.08, w + 0.14, 0.035, 0.1, c2, { r: 0 }); if (top) b.box(0, h - 0.3, -0.3, w * 0.9, 0.04, 0.09, '#fff3d0', { r: 0, mat: 'glow' });
    const n = GENTE.banco.lugares, g = (w - 0.6) / n; for (let i = 0; i < n; i++) { b.push(-W + 0.3 + (i + 0.5) * g, 0.12, -d + 0.62); if (top) { b.box(0, 0.05, 0, 0.1, 0.24, 0.24, GRAPH, { r: 0 }); b.prism(rectPoly(0, 0.05, 0.54, 0.5, 0.09), 0.29, 0.44, shade(c1, 1.08), { bevel: 0.05, ao: 0.3 }); b.push(0, 0.4, -0.2, 0, -0.16); b.box(0, 0, 0, 0.54, 0.66, 0.13, c1, { r: 0.05, bevel: 0.04 }); b.box(0, 0.66, 0, 0.34, 0.2, 0.11, c1, { r: 0 }); b.box(0, 0.06, 0.07, 0.26, 0.54, 0.02, c2, { r: 0 }); b.pop(); } else { const c = i % 2 ? c2 : WHITE; b.box(0, 0.32, 0.04, 0.48, 0.05, 0.42, c, { r: 0 }); b.box(0, 0.36, -0.18, 0.48, 0.42, 0.05, c, { r: 0 }); b.box(0, 0, 0, 0.05, 0.32, 0.05, GRAPH, { r: 0 }); } b.pop(); }
    b.box(W - 0.5, 0.12, -0.3, 0.5, 0.32, 0.32, '#f4f4f0', { r: 0 }); b.box(W - 0.5, 0.44, -0.3, 0.54, 0.07, 0.36, '#2f7fb5', { r: 0 }); for (let i = 0; i < 8; i++) b.cyl(-W + 0.4 + i * 0.13, 0.12, -0.25 + (i % 2) * 0.08, 0.037, 0.03, 0.22, i % 2 ? '#bfe3ee' : c2, { seg: 7 }); b.box(-0.8, 0.12, -0.25, 0.46, 0.25, 0.22, '#c8372c', { r: 0 }); b.box(-0.8, 0.2, -0.135, 0.15, 0.04, 0.012, WHITE, { r: 0, ao: 0 }); b.box(-0.8, 0.15, -0.135, 0.04, 0.14, 0.012, WHITE, { r: 0, ao: 0 });
  });
}
/** Placas: pé, tampa e verso. LED com módulo de 1 m; placa fixa com sarrafo e mão francesa. */
function boardNear(b, d, o) {
  const { c1, c2 } = o, { x0, z0, x1, z1, L, ry, h, led } = d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = Math.max(1, Math.round(L / (led ? 1.92 : 3))), w = L / m; b.at(cx, 0, cz, ry, () => {
    b.box(0, h + 0.08, -0.1, L, 0.035, 0.22, led ? '#8b979d' : '#d8d2c2', { r: 0 }); if (led) { b.box(0, h + 0.085, 0.0, L, 0.02, 0.03, c2, { r: 0, ao: 0 }); b.box(0, 0, 0.01, L, 0.05, 0.05, '#0e1215', { r: 0, ao: 0 }); }
    b.quad([L / 2, 0.08, -0.2], [-L / 2, 0.08, -0.2], [-L / 2, h, -0.2], [L / 2, h, -0.2], led ? shade(c1, 0.55) : '#a57d4e', 'matte', led ? shade(c1, 0.8) : '#c0935d');
    for (let i = 0; i <= m; i++) { const x = -L / 2 + i * w; b.box(x, 0.05, -0.22, 0.05, h, 0.05, led ? '#7b868d' : '#94693b', { r: 0 }); beam(b, [x, h * 0.8, -0.24], [x, 0.04, -0.75], 0.05, 0.05, led ? '#56616a' : '#8a6236'); if (i % 2) b.box(x, 0, -0.72, 0.36, 0.08, 0.24, led ? '#7b858b' : '#b9aa86', { r: 0 }); if (led && i < m) b.box(x + w / 2, h * 0.35, -0.25, w * 0.42, h * 0.34, 0.08, '#20272c', { r: 0 }); }
  });
}
/** Guarda-corpo na mureta da primeira fileira, corrimão amarelo nos primeiros degraus dos corredores e juntas do concreto. */
function railNear(b, t, o) {
  const { lv, c1, c2 } = o, y = t.y0 + 0.8, col = lv >= 5 ? '#dfe5e7' : lv === 4 ? c2 : lv === 3 ? '#e8ebe8' : c1; for (const s of t.secs) {
    const S = facets([s], t.off0)[0], L = span(s, t.off0), line = (dy) => S.pts.map((p) => P(p, t.off0 - 0.05, y + dy)); tube(b, line(0.36), 0.06, col); tube(b, line(0.18), 0.035, col); const n = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= n; i++) { const q = spot(s, i / n, t.off0 - 0.05); beam(b, [q.x, y, q.z], [q.x, y + 0.36, q.z], 0.05, 0.05, col); if (t.y0 > 0.9 && i % 2) { const g = spot(s, i / n, t.off0 - 0.152); b.at(g.x, 0.1, g.z, g.ry, () => b.quad([-0.02, 0, 0], [0.02, 0, 0], [0.02, y - 0.25, 0], [-0.02, y - 0.25, 0], '#3a4146', 'matte', '#5b6468')); } }
    const k = columns(s, t.off0); for (let i = 1; i < k; i++) { const at = (r, dy) => { const q = spot(s, i / k, t.off0 + (r + 0.5) * t.step); return [q.x, t.y0 + r * t.rise + dy, q.z]; }, e = Math.min(t.rows - 1, 6); if (e < 3) continue; tube(b, [at(1, 0), at(1, 0.95), at(e, 0.95), at(e, 0)], 0.055, lv > 2 ? YELLOW : col); }
  }
}
/** Miudezas de quem trabalha ali: garrafa e toalha do goleiro, bolas reservas, cones, área dos fotógrafos, tapete do quarto árbitro. */
function edgeNear(b, o) {
  const { lv, c1, c2, spots } = o, g = REAL.goal; for (const s of [-1, 1]) {
    for (const [q, k] of [[g.a - 0.3, 0], [g.a - 0.18, 1]]) b.cyl(s * (A + g.d + 0.1 + k * 0.05), 0.02, q, 0.038, 0.032, 0.2, k ? c2 : '#bfe3ee', { seg: 8 }); b.push(s * (A + g.d + 0.15), 0.02, -g.a + 0.4, 0.4); b.box(0, 0, 0, 0.36, 0.05, 0.24, '#ffffff', { r: 0 }); b.box(0, 0.052, 0, 0.37, 0.008, 0.05, c1, { r: 0, ao: 0 }); b.pop();
    if (RECUO[lv].placa) for (const e of [-1, 1]) { const x = A + RECUO[lv].placa[1] + 1.1, z0 = e * 9, z1 = e * 18; for (const [a, c, p, q] of [[x - 0.6, z0, x - 0.6, z1], [x + 0.7, z0, x + 0.7, z1], [x - 0.6, z0, x + 0.7, z0], [x - 0.6, z1, x + 0.7, z1]]) beam(b, [s * a, 0.045, c], [s * p, 0.045, q], 0.06, 0.02, YELLOW); }
  }
  for (const p of spots.ballboys || []) { b.push(p.x, 0.02, p.z + 0.9, 0.3); b.cyl(0, 0, 0, 0.16, 0.18, 0.3, lv < 2 ? '#8a6440' : GRAPH, { seg: 9, top: c2 }); b.pop(); } b.box(0, 0.02, -(B + 2.6), 2.4, 0.03, 1.2, GRAPH, { r: 0, ao: 0 }); if (lv > 1) { b.box(0.8, 0.05, -(B + 2.8), 0.5, 0.72, 0.4, '#e9ece9', { r: 0 }); b.box(0.8, 0.77, -(B + 2.8), 0.44, 0.3, 0.05, INK, { r: 0 }); }
}
/** Boca do túnel: arcos, tapete e a luz do corredor. */
function tunnelNear(b, d, o) { const { w, h } = GENTE.tunel, a = w / 2; b.at(d.x, 0, d.z, d.ry, () => { const arcAt = (k, m) => Array.from({ length: 11 }, (_, i) => { const t = PI * i / 10; return [-Math.cos(t) * a * m, Math.max(0.02, Math.sin(t) ** 0.55 * h * m), k]; }); tube(b, arcAt(0.05, 1.01), 0.14, WHITE); tube(b, arcAt(0.1, 0.96), 0.07, o.c2); for (let k = 1; k < 4; k++) tube(b, arcAt(-k * d.len / 4, 0.95), 0.05, GRAPH); b.box(0, 0.05, 1.2, w * 0.8, 0.03, 2.6, shade(o.c1, 0.7), { r: 0, ao: 0 }); b.box(0, h * 0.86, -d.len + 0.2, 1.4, 0.06, 0.12, '#fff3d0', { r: 0, mat: 'glow' }); }); }
/** Painéis de luz e caixas de som no forro da coberta do lado N, os que a câmera baixa encontra ao olhar para cima. */
function ceilingNear(b, o) { const t = o.K.tiers.filter((q) => !q.near && q.secs.some((s) => s.name === 'N')).at(-1); if (!t || o.lv < 3) return; const s = t.secs.find((q) => q.name === 'N'), n = Math.max(2, Math.round(span(s, t.off0) / 18)); for (let i = 0; i < n; i++) { const q = along(s, (i + 0.5) / n, t.off0 + 2), y = t.y + (o.lv > 3 ? 5.6 : 6); for (let k = 0; k < 4; k++) { b.push(q.x, y - k * 0.55, q.z, q.ry, 0.12 + k * 0.12); b.box(0, 0, 0, 1.7, 0.5, 0.7, '#1f262b', { r: 0 }); b.pop(); } } }

export function realSteps(o, lens) {
  const F = lens.fine, S = [0, 1, 2].map((i) => new Builder(161 + i)), at = (x) => S[x < -30 ? 0 : x > 30 ? 2 : 1], { K, lv } = o; let mass = null; lens.onDispose = () => { mass?.dispose?.(); };
  return [
    () => { if (o.own) F.add(cornerFlags(S[1], lv, o.c1, o.c2, o.mats, REAL)); K.dug.forEach((d) => dugNear(S[1], d, o)); K.tunnels.forEach((d) => tunnelNear(at(d.x), d, o)); edgeNear(S[1], o); },
    () => K.runs.forEach((d) => boardNear(at((d.x0 + d.x1) / 2), d, o)),
    () => { for (const t of K.tiers) if (!t.near && t.tier === 0 && t.y0 > 0.4) for (const s of t.secs) railNear(at(spot(s, 0.5).x), { ...t, secs: [s] }, o); ceilingNear(S[1], o); },
    () => { for (const b of S) { const g = b.build(o.mats, { merge: true }); for (const m of [...g.children]) { m.castShadow = m.name === 'matte'; F.add(m); } } },
    () => { if (!o.near.children.some((g) => g.children?.length || g.isMesh)) return; const g = lens.side = nearSide(o); g.visible = lens.state === 'low' && !o.near.visible; F.add(g); lowCrowd(o, lens, g).then((m) => { mass = m; }); },
  ];
}
/** Povo dos anéis do lado S, na mesma técnica da torcida de longe (crowd-far.js): uma malha, sem gente articulada. Se o módulo faltar, o anel fica vazio. */
async function lowCrowd(o, lens, g) {
  const L = o.spots.sectorsLow; if (!L?.length || o.spots.lowTaken) return null;
  try {
    const tw = o.spots.lowFar?.(L, { x: STADIUM.x, z: STADIUM.z }); if (tw) { tw.mesh.position.set(-STADIUM.x, 0, -STADIUM.z); lens.far = tw; g.add(tw.mesh); return tw; }   // a mesma torcida da partida (crowd-real.js): cores, humor e retrato em comum
    const { Far } = await import('./crowd-far.js'); if (lens.dead) return null; const f = new Far({ atlas: 1024 }); f.U.uT = o.mats.time; f.build(L, { x: STADIUM.x, z: STADIUM.z }); f.mesh.position.set(-STADIUM.x, 0, -STADIUM.z); f.mesh.name = 'povo-lado-s'; const css = (c) => `#${new THREE.Color(...(Array.isArray(c) ? c : [1, 1, 1])).getHexString()}`, home = { primary: css(o.c1), secondary: css(o.c2) };
    f.set = (k, colors) => { f.colors(colors || home, colors || home); f.fill(0, Math.max(0, Math.min(1, +k || 0)), 0.66); }; f.set(o.far ?? 0.8); lens.far = f; g.add(f.mesh); return f;
  } catch (e) { console.warn('Estádio: lado S sem torcida.', e?.message || e); return null; }
}
void H; void STEEL; void CONC;
