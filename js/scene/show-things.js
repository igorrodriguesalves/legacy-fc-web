// Objetos das cenas de festa: taça, banco de reservas avulso, garrafa chutada, moeda do sorteio e a água do banho. Só existem enquanto a cena pede.
// const T = new Things({ parent }); T.set(nome, lugar | null); T.update(dt); T.dispose()
//   'cup'    { x, y, z, ry }        base da taça (0,5 de altura)          'bench'  { x, z }   assento a 0,54, 3,6 de largura, virado para +z
//   'bottle' { x, z, vx, vy, vz }   parada ou voando                      'coin'   { x, y, z, up, T }   sobe `up` e volta em T segundos
//   'splash' { x, y, z }            água caindo de y
import * as THREE from './three.js';

const G = 9.5, N = 54;
export class Things {
  constructor({ parent }) { this.parent = parent; this.on = {}; this.made = {}; this.mats = {}; this.o = new THREE.Object3D(); }
  mat(c, o = {}) { const k = c + JSON.stringify(o); return (this.mats[k] ||= new THREE.MeshLambertMaterial({ color: c, flatShading: !o.smooth, transparent: !!o.a, opacity: o.a || 1 })); }
  mesh(geo, c, x = 0, y = 0, z = 0, o = {}) { const m = new THREE.Mesh(geo, this.mat(c, o)); m.position.set(x, y, z); m.castShadow = false; return m; }
  make(name) {
    if (this.made[name]) return this.made[name]; const g = new THREE.Group(); g.name = `cena:${name}`;
    if (name === 'cup') { const gold = '#f3c33c', pts = [[0.045, 0.1], [0.03, 0.16], [0.045, 0.2], [0.1, 0.25], [0.145, 0.34], [0.155, 0.46], [0.165, 0.485], [0.145, 0.48], [0.12, 0.36], [0.02, 0.27]].map((p) => new THREE.Vector2(...p)); g.add(this.mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.07, 12), '#3a2517', 0, 0.035, 0), this.mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.035, 12), gold, 0, 0.087, 0), this.mesh(new THREE.LatheGeometry(pts, 14), gold, 0, 0, 0, { smooth: 1 })); for (const s of [-1, 1]) { const h = this.mesh(new THREE.TorusGeometry(0.075, 0.014, 6, 12, Math.PI * 1.25), gold, s * 0.15, 0.37, 0); h.rotation.z = s > 0 ? -Math.PI * 0.62 : Math.PI * 0.37; g.add(h); } }
    else if (name === 'bench') { const w = 3.6; g.add(this.mesh(new THREE.BoxGeometry(w, 0.07, 0.42), '#b98552', 0, 0.505, -0.03), this.mesh(new THREE.BoxGeometry(w, 0.3, 0.05), '#a8754a', 0, 0.86, -0.27)); for (const x of [-1.55, 0, 1.55]) g.add(this.mesh(new THREE.BoxGeometry(0.09, 0.47, 0.36), '#7c5533', x, 0.235, -0.03), this.mesh(new THREE.BoxGeometry(0.07, 0.98, 0.05), '#7c5533', x, 0.5, -0.29)); }
    else if (name === 'bottle') { g.add(this.mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 8), '#5fb3e6', 0, 0.1, 0), this.mesh(new THREE.CylinderGeometry(0.018, 0.035, 0.05, 8), '#ffffff', 0, 0.225, 0)); }
    else if (name === 'coin') { g.add(this.mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 12), '#ffd86b', 0, 0, 0)); }
    else if (name === 'splash') { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.034, 0), this.mat('#cfeeff', { a: 0.86 }), N); m.frustumCulled = false; g.add(m); g.userData.drops = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, d: 0, s: 1 })); }
    this.parent.add(g); g.visible = false; return (this.made[name] = g);
  }
  set(name, at) {
    if (!at) { if (this.made[name]) this.made[name].visible = false; delete this.on[name]; return; } const g = this.make(name); g.visible = true; g.rotation.set(0, at.ry || 0, 0); if (name !== 'splash') g.position.set(at.x, at.y || 0, at.z); this.on[name] = { ...at, t: 0, x0: at.x, y0: at.y || 0, z0: at.z, y: at.y || 0 };
    if (name === 'splash') for (const [i, d] of g.userData.drops.entries()) { const a = i * 2.4, r = 0.05 + 0.13 * ((i * 7) % 10) / 10; Object.assign(d, { x: at.x + Math.sin(a) * r, y: at.y + 0.1 * ((i * 3) % 7) / 7, z: at.z + Math.cos(a) * r, vx: Math.sin(a) * (0.3 + (i % 5) * 0.28), vz: Math.cos(a) * (0.3 + (i % 4) * 0.3), vy: 0.7 + (i % 6) * 0.22, d: (i % 9) * 0.05, s: 0.7 + (i % 5) * 0.28 }); }
  }
  update(dt) {
    const { bottle: b, coin: c, splash: s } = this.on; dt = Math.min(dt, 0.05);
    if (b?.vy !== undefined) { const g = this.made.bottle; b.t += dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.04) { b.y = 0.04; b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.6; b.vz *= 0.6; } g.position.set(b.x, b.y, b.z); g.rotation.x += Math.hypot(b.vx, b.vz) * dt * 2.6; g.rotation.z = 1.2; }
    if (c?.up) { const g = this.made.coin; c.t += dt; const u = Math.min(1, c.t / c.T); g.position.set(c.x0, c.y0 + c.up * 4 * u * (1 - u), c.z0); g.rotation.x = u * 42; if (u >= 1) this.set('coin', null); }
    if (s) { const g = this.made.splash, m = g.children[0], o = this.o; s.t += dt; g.userData.drops.forEach((d, i) => { if (s.t > d.d) { d.vy -= G * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < 0.03) { d.y = 0.03; d.vx *= 0.7; d.vz *= 0.7; d.vy = Math.abs(d.vy) * 0.18; } } const k = d.s * Math.max(0, 1 - Math.max(0, s.t - 1.1) / 0.5), v = Math.min(2.2, 1 + Math.abs(d.vy) * 0.22); o.position.set(d.x, d.y, d.z); o.scale.set(k, k * v, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; if (s.t > 1.7) this.set('splash', null); }
  }
  clear() { for (const k of Object.keys(this.on)) this.set(k, null); }
  dispose() { for (const g of Object.values(this.made)) { g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); g.removeFromParent(); } for (const m of Object.values(this.mats)) m.dispose(); this.made = {}; this.on = {}; }
}
