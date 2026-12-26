// Cachorro caramelo: anda, trota, senta e deita. Uma chamada de desenho (peças instanciadas).
// const dog = new Dog({ size: 0.62, time }); parent.add(dog.group); dog.place(x, z, facing); dog.goTo(x, z, { speed }); dog.setPose('stand' | 'sit' | 'lie'); dog.update(dt); dog.dispose()
import * as THREE from './three.js';
import { C } from './geo.js';

const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, M = 21;
const CAR = '#c98a4b', LIGHT = '#e6bd85', DARK = '#8a5a30', INK = '#1d1815';
export class Dog {
  constructor({ size = 0.62, time = { value: 0 } } = {}) {
    this.k = size; this.time = time; this.group = new THREE.Group(); this.group.name = 'caramelo'; this.geo = new THREE.SphereGeometry(0.5, 7, 5); this.mat = new THREE.MeshLambertMaterial({ flatShading: true }); this.mesh = new THREE.InstancedMesh(this.geo, this.mat, M); this.mesh.frustumCulled = false; this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(M * 3), 3); this.group.add(this.mesh);
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, 'rgba(10,24,18,.6)'); r.addColorStop(1, 'rgba(10,24,18,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); this.tex = new THREE.CanvasTexture(c); this.sm = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }); this.sg = new THREE.PlaneGeometry(1, 1); this.sg.rotateX(-Math.PI / 2); this.shadow = new THREE.Mesh(this.sg, this.sm); this.shadow.renderOrder = 1; this.group.add(this.shadow);
    Object.assign(this, { x: 0, z: 0, f: 0, v: 0, ph: 0, t: 0, goal: null, pose: 'stand', sit: 0, lie: 0, o: new THREE.Object3D(), a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), dead: false }); this.update(0);
  }
  place(x, z, f = this.f) { this.x = x; this.z = z; this.f = f; this.v = 0; this.goal = null; }
  goTo(x, z, { speed = 2 } = {}) { this.goal = { x, z, speed }; this.pose = 'stand'; }
  setPose(p) { this.pose = p; if (p !== 'stand') this.goal = null; }
  get() { return { x: this.x, z: this.z, facing: this.f, speed: this.v, moving: !!this.goal }; }
  update(dt) {
    if (this.dead) return; dt = Math.min(0.1, dt || 0); this.t += dt; const q = Math.min(1, dt * 5); this.sit += ((this.pose === 'sit' ? 1 : 0) - this.sit) * q; this.lie += ((this.pose === 'lie' ? 1 : 0) - this.lie) * q; let want = 0;
    if (this.goal) { const dx = this.goal.x - this.x, dz = this.goal.z - this.z, d = Math.hypot(dx, dz), e = Math.atan2(dx, dz) - this.f, w = e - Math.PI * 2 * Math.round(e / Math.PI / 2); if (d < 0.08) this.goal = null; else { this.f += cl(w * 8, -6, 6) * dt; want = Math.min(this.goal.speed, d * 4) * cl(Math.cos(w), 0.15); } }
    this.v += cl(want - this.v, -9 * dt, 6 * dt); this.x += Math.sin(this.f) * this.v * dt; this.z += Math.cos(this.f) * this.v * dt; const k = this.k, vm = this.v / k, st = lerp(0.7, 1.7, cl(vm / 5)); this.ph += this.v * dt / (st * k); this.group.position.x = this.x; this.group.position.z = this.z; this.group.rotation.y = this.f; this.group.scale.setScalar(k);
    // Medidas com cernelha em 1.
    const t = this.t, go = cl(vm / 0.6), s = this.sit, l = this.lie, bob = Math.abs(Math.sin(this.ph * Math.PI * 2)) * 0.05 * go, sh = lerp(0.82 + bob, 0.3, l), hip = lerp(lerp(0.8 + bob, 0.27, s), 0.27, l), hz = lerp(-0.42, -0.26, s), fz = 0.38; let n = 0;
    const put = (ax, ay, az, bx, by, bz, w, h, col, ext = 0.5) => { const { o, a, b } = this; a.set(ax, ay, az); b.set(bx, by, bz).sub(a); const L = b.length() || 1e-3; o.position.set(ax, ay, az).addScaledVector(b, 0.5); o.quaternion.setFromUnitVectors(this.up, b.divideScalar(L)); o.scale.set(w, L + w * ext, h); o.updateMatrix(); this.mesh.setMatrixAt(n, o.matrix); this.mesh.instanceColor.setXYZ(n++, ...C(col)); };
    put(0, hip, hz, 0, sh, fz, 0.36, 0.4, CAR, 0.9); put(0, sh - 0.05, 0.2, 0, sh - 0.02, 0.46, 0.38, 0.42, CAR, 0.6); put(0, sh - 0.14, 0.24, 0, sh - 0.1, 0.52, 0.27, 0.28, LIGHT); const pant = Math.sin(t * 9) * 0.008, hy = lerp(1.2, 1.35, s) - 0.55 * l + bob * 0.6 + pant, hd = 0.66 - 0.1 * s, look = Math.sin(t * 0.7) * 0.1 * (1 - go);
    put(0, sh + 0.05, 0.42, look * 0.5, hy - 0.08, hd - 0.06, 0.24, 0.24, CAR); put(look, hy, hd - 0.1, look, hy, hd + 0.08, 0.29, 0.28, CAR); put(look * 1.4, hy - 0.06, hd + 0.1, look * 1.7, hy - 0.08, hd + 0.3, 0.15, 0.14, LIGHT, 0.4); put(look * 1.8, hy - 0.03, hd + 0.31, look * 1.8, hy - 0.05, hd + 0.33, 0.06, 0.05, INK);
    for (const e of [-1, 1]) { put(look + e * 0.12, hy + 0.1, hd - 0.04, look + e * 0.21, hy - 0.05, hd - 0.02, 0.1, 0.05, DARK); put(look + e * 0.08, hy + 0.05, hd + 0.105, look + e * 0.08, hy + 0.05, hd + 0.12, 0.035, 0.04, INK); }
    const wag = Math.sin(t * (go > 0.4 ? 9 : 13)) * 0.2, ty = lerp(hip + 0.42, 0.14, Math.max(s, l)); put(0, hip + 0.06, hz - 0.16, wag * 0.6, (hip + ty) / 2 + 0.05, hz - 0.34, 0.09, 0.09, CAR); put(wag * 0.6, (hip + ty) / 2 + 0.05, hz - 0.34, wag * 1.3, ty, hz - 0.42, 0.07, 0.07, LIGHT);
    // Pernas: trote em diagonal; sentado e deitado recolhem.
    for (const [e, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
      const p = this.ph + ((e > 0) === !!front ? 0.5 : 0), u = p - Math.floor(p), a = st * 0.25, stp = u < 0.5 ? a - 4 * a * u : -a + 4 * a * (u - 0.5), lift = u < 0.5 ? 0 : Math.sin((u - 0.5) * Math.PI * 2) * 0.16, x = e * 0.13, top = front ? sh - 0.1 : hip - 0.02, z0 = front ? fz - 0.02 : hz; let fx = x, fy = 0.04 + lift * go, fzz = z0 + stp * go + (front ? 0.02 : -0.04), kx = x, ky = (top + fy) / 2, kz = (z0 + fzz) / 2 + (front ? -0.05 : 0.09) - lift * go * (front ? -0.5 : 0.3);
      if (front) { fzz = lerp(fzz, z0 + 0.42, l); ky = lerp(ky, 0.09, l); kz = lerp(kz, z0 - 0.02, l); } else { const w = Math.max(s, l); fzz = lerp(fzz, hz + 0.36, w); fx = lerp(fx, x * 1.7, w); kx = lerp(kx, x * 1.8, w); ky = lerp(ky, 0.27, w); kz = lerp(kz, hz + 0.24, w); }
      put(x, top, z0, kx, ky, kz, front ? 0.15 : 0.2, front ? 0.16 : 0.22, CAR); put(kx, ky, kz, fx, fy + 0.02, fzz, 0.1, 0.1, LIGHT, 0.7);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; this.shadow.position.set(0, 0.045 / k, 0); this.shadow.scale.set(0.9, 1, 1.7);
  }
  dispose() { if (this.dead) return; this.dead = true; this.mesh.dispose(); for (const r of [this.geo, this.mat, this.tex, this.sm, this.sg]) r.dispose(); this.group.removeFromParent(); }
}
