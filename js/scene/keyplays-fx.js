// O que os lances de dentro do campo desenham além dos atores: a rede fina que estufa onde a bola entra e o rastro que deixa ler a curva da bola.
// Só enfeite: lê a bola e o cue do diretor, nunca muda o lance. Quem liga tudo é match.js.
import * as THREE from './three.js';
import { CAMPO } from './scale.js';
import { finishNet } from './stadium-goal.js';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), GX = CAMPO.a;

// ---------- Rede ----------
const W = CAMPO.goal.a * 2, H = CAMPO.goal.h, TOP = CAMPO.goal.t, DEEP = CAMPO.goal.d, Y0 = CAMPO.goal.y, CELL = 0.17;   // medidas do gol da partida (scale.js)
function netTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i <= 4; i++) { const p = i * 64; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); } g.fillStyle = '#fff'; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { g.beginPath(); g.arc(i * 64, j * 64, 6.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** Panos da rede, em grade, no referencial do gol (x para o fundo, z ao longo da linha). Cada ponto guarda o quanto está solto (0 preso no ferro ou no chão). */
function netGeo() {
  const P = [], U = [], F = [], I = []; const pano = (nu, nv, at, lu, lv, free) => { const k = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = at(u, v); P.push(...p); U.push(u * lu / CELL / 4, v * lv / CELL / 4); F.push(free(u, v)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, d, a, d, c); } };
  const e = (x) => Math.sqrt(cl(x * 5)), slope = Math.hypot(DEEP - TOP, H);
  pano(26, 12, (u, v) => [TOP + (DEEP - TOP) * v, Y0 + H * (1 - v), (u - 0.5) * W], W, slope, (u, v) => e(u) * e(1 - u) * (0.35 + 0.65 * e(v)) * e(1 - v));
  pano(26, 4, (u, v) => [TOP * v, Y0 + H, (u - 0.5) * W], W, TOP, (u, v) => e(u) * e(1 - u) * e(v) * 0.6);
  for (const s of [-1, 1]) pano(7, 10, (u, v) => [u * (TOP + (DEEP - TOP) * v), Y0 + H * (1 - v), s * W / 2], (TOP + DEEP) / 2, H, (u, v) => e(u) * e(1 - u) * e(v) * e(1 - v));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.userData = { base: Float32Array.from(P), free: Float32Array.from(F) }; return g;
}
class Net {
  constructor(goal, mat, sign) { this.goal = goal; this.s = sign; this.on = false; this.mesh = new THREE.Mesh(netGeo(), mat); this.mesh.name = 'rede-fina'; this.mesh.renderOrder = 2; this.mesh.frustumCulled = false; this.mesh.visible = false; goal.add(this.mesh); this.a = 0; this.v = 0; this.r = 0; this.t = 9; this.h = [1, 0.5, 0]; this.dir = [1, 0, 0]; this.dirty = true; this.shape(0); }
  /** Uma rede por vez: com a fina à mostra, somem a de longe ('net') e qualquer outra de perto. */
  show(b) { if (!b && !this.on) return; this.on = b; for (const m of this.goal.children) if (m === this.mesh) m.visible = b; else if (m.name === 'net') m.visible = !b; else if (m.name === 'rede-perto' && b) m.visible = false; }
  /** Bola bateu na rede com velocidade v no ponto (x, y, z) do gramado; vx, vz: rumo dela. */
  hit(v, x, y, z, vx = 1, vz = 0, out = false) { const s = this.s; this.h = [s * x - GX, y, s * z]; const l = Math.hypot(vx, vz) || 1; this.dir = out ? [0, 0.05, -Math.sign(this.h[2])] : [Math.max(0.55, s * vx / l), 0.12, s * vz / l * 0.7]; this.v = Math.min(9, v * (out ? 0.22 : 0.4)); this.r = cl(v / 22, 0.15, 1) * 0.12; this.t = 0; }
  /** Bola encostada: a rede acompanha o fundo que ela empurra. */
  push(depth, x, y, z) { if (depth > this.a) { this.a = depth; this.v = Math.max(this.v, 0); } const s = this.s, k = 0.35; this.h[0] += (s * x - GX - this.h[0]) * k; this.h[1] += (y - this.h[1]) * k; this.h[2] += (s * z - this.h[2]) * k; }
  update(dt) {
    if (this.t > 2.6 && Math.abs(this.a) < 0.004) { if (this.dirty) { this.a = this.r = 0; this.shape(0); this.dirty = false; } return; } this.dirty = true; this.t += dt; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.a * 95 - this.v * 7.5) * h; this.a = cl(this.a + this.v * h, -0.22, 0.62); } if (this.mesh.visible) this.shape(this.t);
  }
  shape(t) {
    const g = this.mesh.geometry, { base: B, free: F } = g.userData, P = g.attributes.position.array, [hx, hy, hz] = this.h, [dx, dy, dz] = this.dir, a = this.a, r = this.r * Math.exp(-t * 2.4);
    for (let i = 0, k = 0; i < F.length; i++, k += 3) { const x = B[k], y = B[k + 1], z = B[k + 2], q = Math.hypot((x - hx) * 0.8, y - hy, z - hz), w = F[i], o = (a * Math.exp(-q * q / 0.62) + 0.35 * a * Math.exp(-q * q / 3.6) + r * Math.sin(q * 6.5 - t * 19) * Math.exp(-q * 0.6)) * w, sag = 0.03 * w * Math.sin(z * 2.1 + y * 1.3); P[k] = x + o * dx + sag; P[k + 1] = y + o * dy - 0.03 * w; P[k + 2] = z + o * dz; }
    g.attributes.position.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.show(false); this.mesh.removeFromParent(); }
}

// ---------- Rastro ----------
const N = 90, LIFE = 1.0;
class Trail {
  constructor(parent) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 64); [[0, 0], [0.22, 0.18], [0.42, 0.62], [0.5, 1], [0.58, 0.62], [0.78, 0.18], [1, 0]].forEach(([t, a]) => k.addColorStop(t, `rgba(255,255,255,${a})`)); g.fillStyle = k; g.fillRect(0, 0, 4, 64);
    this.tex = new THREE.CanvasTexture(c); this.mat = new THREE.MeshBasicMaterial({ map: this.tex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); const G = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(N * 6); this.c = new Float32Array(N * 8); const uv = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) { uv.set([0.5, 0, 0.5, 1], i * 4); if (i < N - 1) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); }
    G.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); G.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(I); this.mesh = new THREE.Mesh(G, this.mat); this.mesh.name = 'rastro'; this.mesh.renderOrder = 4; this.mesh.frustumCulled = false; this.mesh.visible = false; parent.add(this.mesh); this.L = []; this.on = false; this.tint = new THREE.Color('#fff'); this.eye = new THREE.Vector3();
  }
  start(color, w = 0.17) { this.L.length = 0; this.on = true; this.w = w; this.tint.set(color); const h = {}; this.tint.getHSL(h); if (h.l < 0.42) this.tint.setHSL(h.h, Math.min(1, h.s * 1.1), 0.55); }
  stop() { this.on = false; }
  clear() { this.L.length = 0; this.on = false; this.mesh.visible = false; }
  update(dt, B, camera) {
    const L = this.L; if (!this.on && !L.length) return; for (const q of L) q.a += dt; while (L.length && L[0].a > LIFE) L.shift(); const e = L.at(-1); if (this.on && (!e || Math.hypot(B.x - e.x, B.y - e.y, B.z - e.z) > 0.1)) { L.push({ x: B.x, y: B.y, z: B.z, a: 0 }); if (L.length > N) L.shift(); }
    const n = L.length; this.mesh.visible = n > 2; if (n < 3) return; const p = this.p, c = this.c, E = this.eye.copy(camera.position); this.mesh.parent.worldToLocal(E); const T = this.tint;
    for (let i = 0; i < n; i++) { const q = L[i], a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)]; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const ex = E.x - q.x, ey = E.y - q.y, ez = E.z - q.z; let ux = dy * ez - dz * ey, uy = dz * ex - dx * ez, uz = dx * ey - dy * ex; const l = Math.hypot(ux, uy, uz) || 1, f = 1 - q.a / LIFE, u = i / (n - 1), far = Math.hypot(ex, ey, ez), w = this.w * (0.35 + 0.65 * u) * (0.6 + 0.4 * f) * cl(far / 7, 0.45, 1.5) / l; ux *= w; uy *= w; uz *= w; p.set([q.x + ux, q.y + uy, q.z + uz, q.x - ux, q.y - uy, q.z - uz], i * 6); const k = cl((u - 0.55) / 0.45), r = T.r + (1 - T.r) * k * 0.8, g = T.g + (1 - T.g) * k * 0.8, v = T.b + (1 - T.b) * k * 0.8, o = f * f * (3 - 2 * f) * cl(u * 6) * 0.92; c.set([r, g, v, o, r, g, v, o], i * 8); }
    this.geo.setDrawRange(0, (n - 1) * 6); this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); this.mesh.removeFromParent(); }
}

export class KeyFx {
  constructor({ parent, reduced = false }) { this.parent = parent; this.reduced = reduced; this.tex = netTexture(); this.mat = new THREE.MeshBasicMaterial({ map: this.tex, color: '#f3f6f2', transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }); this.nets = []; this.goals = null; this.trail = new Trail(parent); }
  /** Gols do estádio em cena: [esquerdo, direito], os grupos de stadium.nets. */
  setGoals(goals) { if (this.goals === goals) return; this.releaseNet?.(); for (const n of this.nets) n.dispose(); this.goals = goals; this.nets = (goals || []).map((g, i) => new Net(g, this.mat, i ? 1 : -1)); this.releaseNet = finishNet(this.nets.map(n => n.mesh), true); }
  hit(v, s, B, z, out) { const n = this.nets[s > 0 ? 1 : 0]; if (n) n.hit(v, B.x, B.y, out ? z : B.z, out ? 0 : s * 1, out ? 1 : (B.nz || 0), out); }
  /** near: a câmera está no gramado (aí vale a rede fina). rate: passo do jogo sobre o do relógio, para a câmera lenta valer na rede. */
  update(dt, rate, B, camera, near) { const n = this.nets[B.inNet > 0 ? 1 : 0]; if (B.inNet && n && B.pen > 0.02) n.push(B.pen, B.x, B.y, B.z); for (const q of this.nets) { q.show(near); q.update(dt * rate); } this.trail.update(dt, B, camera); }
  dispose() { this.setGoals(null); this.trail.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
