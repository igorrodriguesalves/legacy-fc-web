// Bola clássica de gomos (12 pretos, 20 brancos), com giro pelo deslocamento e sombra no gramado.
import * as THREE from './three.js';
import { C } from './geo.js';

function ballGeo(r) {
  const p = (1 + Math.sqrt(5)) / 2, I = []; for (const a of [-1, 1]) for (const b of [-p, p]) I.push([0, a, b], [a, b, 0], [b, 0, a]); const V = I.map((q) => new THREE.Vector3(...q).normalize()), near = (i) => V.map((q, j) => [q.distanceTo(V[i]), j]).filter(([d, j]) => j !== i && d < 1.1).map(([, j]) => j);
  const P = [], K = [], ink = C('#1d2227'), white = C('#fbfbf6'), seam = C('#8f979d'); const tri = (a, b, c, k) => { for (const q of [a, b, c]) { const n = q.clone().normalize(); P.push(n.x, n.y, n.z); K.push(...k); } };
  const cut = (i, j) => V[i].clone().lerp(V[j], 1 / 3), face = (L, col) => { const c = L.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(L.length), n = L.length; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], m = a.clone().add(b).multiplyScalar(0.5), k = 0.94, A = c.clone().lerp(a, k), B = c.clone().lerp(b, k), M = c.clone().lerp(m, k), h = (q) => c.clone().lerp(q, 0.5); tri(c, h(a), h(b), col); for (const [u, v] of [[a, m], [m, b]]) { const U = c.clone().lerp(u, k), W = c.clone().lerp(v, k); tri(h(u), U, W, col); tri(h(u), W, h(v), col); tri(U, u, v, col === ink ? ink : seam); tri(U, v, W, col === ink ? ink : seam); } } };
  const order = (L, ax) => { const u = new THREE.Vector3().subVectors(L[0], ax.clone().multiplyScalar(L[0].dot(ax))).normalize(), w = ax.clone().cross(u); return L.sort((a, b) => Math.atan2(a.dot(w), a.dot(u)) - Math.atan2(b.dot(w), b.dot(u))); };
  for (let i = 0; i < 12; i++) face(order(near(i).map((j) => cut(i, j)), V[i]), ink);
  for (let i = 0; i < 12; i++) for (const j of near(i)) for (const k of near(i)) if (i < j && j < k && near(j).includes(k)) { const L = [cut(i, j), cut(j, i), cut(j, k), cut(k, j), cut(k, i), cut(i, k)]; face(order(L, V[i].clone().add(V[j]).add(V[k]).normalize()), white); }
  const g = new THREE.BufferGeometry(); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.slice(), 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(P.map((q) => q * r), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
const soft = (hard) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 2, 32, 32, 31); k.addColorStop(0, 'rgba(8,20,16,1)'); k.addColorStop(hard, 'rgba(8,20,16,.8)'); k.addColorStop(1, 'rgba(8,20,16,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
const ax = new THREE.Vector3(), dq = new THREE.Quaternion();

export class Ball {
  constructor({ radius = 0.2 } = {}) {
    this.radius = radius; this.group = new THREE.Group(); this.group.name = 'bola'; this.geo = ballGeo(radius); this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
    this.tex = [soft(0.3), soft(0.7)]; this.plane = new THREE.PlaneGeometry(1, 1); this.plane.rotateX(-Math.PI / 2); const M = (map, opacity) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false }); this.mats = [M(this.tex[0], 0.6), M(this.tex[1], 0.3)]; [this.contact, this.sun] = this.mats.map((m) => { const q = new THREE.Mesh(this.plane, m); q.renderOrder = 1; q.frustumCulled = false; return q; });
    this.sunDir = [0.81, -0.88]; this.group.add(this.mesh, this.contact, this.sun); this.d = new THREE.Vector3(); this.spin = new THREE.Vector3(); this.first = true; this.held = false; this.dead = false; this.boost = 1; this.y = radius; this.set(0, radius, 0);
  }
  /** y é a altura do centro da bola (em repouso: y = radius). */
  set(x, y, z) {
    if (this.dead || !isFinite(x + y + z)) return; const p = this.mesh.position; if (!this.first && Math.hypot(x - p.x, z - p.z) < 3) { this.d.x += x - p.x; this.d.z += z - p.z; } this.first = false; const b = this.boost; this.y = y; p.set(x, y + (b - 1) * this.radius, z);   // com realce a malha sobe o que cresceu: continua apoiada no chão, sem afundar
    const h = Math.max(0, y - this.radius), k = 1 / (1 + h * 0.55), s = this.radius * (2.9 * (0.35 + 0.65 * k)); this.contact.position.set(x, 0.045, z); this.contact.scale.set(s * b, 1, s * b); this.mats[0].opacity = 0.62 * k * k; const q = this.radius * 2.15; this.sun.position.set(x + this.sunDir[0] * h, 0.04, z + this.sunDir[1] * h); this.sun.scale.set(q * 1.15 * b, 1, q * 1.15 * b); this.mats[1].opacity = 0.3 * cl(h * 3);
  }
  /** held: a bola está na mão, no braço ou parada na marca (quem posiciona avisa). Aí ela não rola: nem gira nem herda o giro de antes. */
  update(dt) {
    if (this.dead || !(dt > 0)) return; if (this.held) { this.d.set(0, 0, 0); this.spin.set(0, 0, 0); return; } const l = this.d.length(), air = this.mesh.position.y - (this.boost - 1) * this.radius > this.radius * 1.6; if (l > 1e-5) { ax.set(this.d.z, 0, -this.d.x).multiplyScalar(1 / (this.radius * this.boost) / dt); if (air && this.side) { ax.multiplyScalar(0.45); ax.y = this.side; } /* chute com efeito: gira de lado */ this.spin.lerp(ax, air ? (this.side ? 0.3 : 0.08) : 0.75); } else this.spin.multiplyScalar(air ? 0.99 : Math.exp(-dt * 12)); this.d.set(0, 0, 0);
    const w = Math.min(26, this.spin.length()); if (w > 0.01) { dq.setFromAxisAngle(ax.copy(this.spin).normalize(), w * dt); this.mesh.quaternion.premultiply(dq).normalize(); }
  }
  /** Realce para a câmera (pedido da CÂMERA-TV: no celular em pé a bola da proporção real tem 3 pixels). k de 1 a 3: a malha e as duas sombras crescem k vezes,
   *  com a bola apoiada no mesmo chão. Só o desenho muda: `radius`, a física e o ponto em que o pé encontra a bola continuam os da régua. Quem pede renova
   *  quando quiser; volta a 1 quando a partida para (Match.stop) e quando a bola é escondida. */
  setBoost(k = 1) { k = Number.isFinite(k) ? Math.min(3, Math.max(1, k)) : 1; if (this.dead || k === this.boost) return k; this.boost = k; this.mesh.scale.setScalar(k); const p = this.mesh.position, f = this.first; this.first = true; this.set(p.x, this.y, p.z); this.first = f; return k; }
  setVisible(v) { this.group.visible = !!v; if (!v) this.setBoost(1); }
  dispose() { if (this.dead) return; this.dead = true; this.geo.dispose(); this.mat.dispose(); this.plane.dispose(); this.tex.forEach((t) => t.dispose()); this.mats.forEach((m) => m.dispose()); this.group.removeFromParent(); }
}
const cl = (v) => Math.min(1, Math.max(0, v));
