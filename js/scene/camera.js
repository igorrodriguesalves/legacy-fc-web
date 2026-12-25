// Câmera de maquete: enquadramento automático na área livre, arrasto, pinça, roda, inércia e voo suave.
import * as THREE from './three.js';
import { LOT } from './layout.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FOV = 24;

export class Rig {
  constructor(canvas) {
    this.canvas = canvas; this.camera = new THREE.PerspectiveCamera(FOV, 1, 20, 900); this.w = this.h = 1; this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.cur = { x: 0, y: 0, z: 0, d: 260, yaw: 0.34, pitch: 0.88, ox: 0, oy: 0, fov: FOV }; this.des = { ...this.cur }; this.rate = 3.2; this.mode = 'all'; this.enabled = true; this.fitD = 260; this.vel = { x: 0, z: 0 }; this.shake = 0; this.onTap = null; this.moving = 0; this.points = [];
    this.bind();
  }
  resize(w, h) { this.w = w; this.h = h; this.camera.aspect = w / h; }
  free() { const i = this.insets, w = Math.max(80, this.w - i.left - i.right), h = Math.max(80, this.h - i.top - i.bottom); return { w, h, cx: i.left + w / 2, cy: i.top + h / 2 }; }
  setOffset() { const f = this.free(); this.des.ox = this.w / 2 - f.cx; this.des.oy = this.h / 2 - f.cy; }
  get focal() { return this.h / 2 / Math.tan(FOV * Math.PI / 360); }
  basis(yaw, pitch) { const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch); return { r: [c, 0, -s], u: [-s * sp, cp, -c * sp], f: [-s * cp, -sp, -c * cp] }; }
  /** Menor distância e centro que põem todos os pontos dentro da área livre. */
  fit(points, yaw, pitch, mx = 0.95, my = 0.95) {
    const { r, u, f } = this.basis(yaw, pitch), F = this.focal, fr = this.free(), dot = (a, p, T) => a[0] * (p[0] - T[0]) + a[1] * (p[1] - T[1]) + a[2] * (p[2] - T[2]); const T = [0, 0, 0]; let d = 220;
    for (let k = 0; k < 24; k++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of points) { const z = Math.max(5, d + dot(f, p, T)), x = dot(r, p, T) / z * F, y = dot(u, p, T) / z * F; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const mvx = (x0 + x1) / 2 * d / F, mvy = (y0 + y1) / 2 * d / F / Math.sin(pitch); T[0] += r[0] * mvx - Math.sin(yaw) * mvy; T[2] += r[2] * mvx - Math.cos(yaw) * mvy;
      d *= clamp(Math.max((x1 - x0) / (fr.w * mx), (y1 - y0) / (fr.h * my)), 0.5, 2);
    }
    return { x: T[0], y: 0, z: T[2], d };
  }
  frameAll() { const f = this.fit(this.points, 0.34, 0.88); this.fitD = f.d; Object.assign(this.des, f, { yaw: 0.34, pitch: 0.88, fov: FOV }); this.mode = 'all'; this.rate = 3.2; this.vel.x = this.vel.z = 0; }
  frameBox(p, h) { const q = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, h]) q.push([p.x + sx * p.w / 2, y, p.z + sz * p.d / 2]); const f = this.fit(q, 0.42, 0.84, 0.86, 0.8); f.d = Math.max(f.d, 48); Object.assign(this.des, f, { yaw: 0.42, pitch: 0.84, fov: FOV }); this.mode = 'focus'; this.box = [p, h]; this.rate = 3.4; this.vel.x = this.vel.z = 0; }
  relayout() { this.setOffset(); if (this.mode === 'all') this.frameAll(); else if (this.mode === 'focus') this.frameBox(...this.box); else if (this.mode === 'free') { this.fitD = this.fit(this.points, 0.34, 0.88).d; this.limit(); } }
  snap() { Object.assign(this.cur, this.des); }
  limit() { const D = this.des, z = clamp((this.fitD * 1.12 - D.d) / (this.fitD * 0.55), 0, 1); D.d = clamp(D.d, Math.min(52, this.fitD * 0.4), this.fitD * 1.12); D.x = clamp(D.x, -LOT.hw * (0.2 + 0.72 * z), LOT.hw * (0.2 + 0.72 * z)); D.z = clamp(D.z, -LOT.hd * (0.2 + 0.72 * z), LOT.hd * (0.2 + 0.72 * z)); D.y = 0; }
  pan(dx, dy) { const D = this.des, k = this.cur.d / this.focal, a = -dx * k, b = -dy * k / Math.sin(this.cur.pitch), s = Math.sin(this.cur.yaw), c = Math.cos(this.cur.yaw), wx = c * a + s * b, wz = -s * a + c * b; D.x += wx; D.z += wz; this.limit(); this.cur.x = D.x; this.cur.z = D.z; return [wx, wz]; }
  zoom(k) { this.des.d *= k; this.free1(); this.limit(); this.rate = 9; }
  free1() { if (this.mode === 'free') return; this.mode = 'free'; for (const k of ['x', 'z', 'd']) this.des[k] = this.cur[k]; }
  bind() {
    const el = this.canvas, pts = new Map(); let start = null, pinch = 0, moved = 0, last = 0; el.style.touchAction = 'none';
    const pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = (e) => { if (!this.enabled || (e.button && e.pointerType === 'mouse')) return; const p = pos(e); pts.set(e.pointerId, p); try { el.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ } this.vel.x = this.vel.z = 0; if (pts.size === 1) { start = { ...p, t: performance.now() }; moved = 0; } else { start = null; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } };
    const move = (e) => {
      const o = pts.get(e.pointerId); if (!o || !this.enabled) return; const p = pos(e), dx = p.x - o.x, dy = p.y - o.y; pts.set(e.pointerId, p); moved += Math.hypot(dx, dy); this.moving = 0.5;
      if (pts.size === 1) { if (moved < 7 && start) return; if (start) { start = null; this.free1(); } const now = performance.now(), dt = Math.max(8, now - last) / 1000; last = now; const [wx, wz] = this.pan(dx, dy); this.vel.x = this.vel.x * 0.6 + wx / dt * 0.4; this.vel.z = this.vel.z * 0.6 + wz / dt * 0.4; } else { const [a, b] = [...pts.values()], q = Math.hypot(a.x - b.x, a.y - b.y); this.free1(); this.pan(dx / 2, dy / 2); if (pinch > 10 && q > 10) this.zoom(pinch / q); pinch = q; }
    };
    const up = (e) => { if (!pts.delete(e.pointerId)) return; if (start && e.type === 'pointerup' && performance.now() - start.t < 650 && this.enabled) this.onTap?.(start.x, start.y); if (performance.now() - last > 90) this.vel.x = this.vel.z = 0; start = null; };
    const wheel = (e) => { if (!this.enabled) return; e.preventDefault(); this.moving = 0.5; this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * 0.0016)); };
    const L = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel, { passive: false }]]; L.forEach(([n, f, o]) => el.addEventListener(n, f, o)); this.unbind = () => L.forEach(([n, f, o]) => el.removeEventListener(n, f, o));
  }
  update(dt) {
    const D = this.des, K = this.cur; this.moving = Math.max(0, this.moving - dt);
    if (this.mode === 'free' && (Math.abs(this.vel.x) + Math.abs(this.vel.z)) > 0.4) { D.x += this.vel.x * dt; D.z += this.vel.z * dt; const f = Math.exp(-dt * 5.5); this.vel.x *= f; this.vel.z *= f; this.limit(); this.moving = 0.3; }
    const e = 1 - Math.exp(-dt * this.rate); let delta = 0; for (const k in K) { const q = D[k] - K[k]; delta += Math.abs(q); K[k] += q * e; } if (delta > 0.02) this.moving = Math.max(this.moving, 0.1);
    this.apply(dt);
  }
  apply(dt = 0) {
    const K = this.cur, c = this.camera, { f } = this.basis(K.yaw, K.pitch); let sx = 0, sy = 0; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const a = this.shake * 0.5; sx = Math.sin(performance.now() * 0.05) * a; sy = Math.cos(performance.now() * 0.043) * a; }
    c.position.set(K.x - f[0] * K.d + sx, K.y - f[1] * K.d + sy, K.z - f[2] * K.d); c.lookAt(K.x + sx, K.y + sy, K.z); c.fov = K.fov; c.near = this.mode === 'match' ? clamp(K.d * 0.1, 0.6, 6) : Math.max(4, K.d * 0.2); c.far = K.d + 260;
    c.setViewOffset(this.w, this.h, K.ox, K.oy, this.w, this.h); c.updateMatrixWorld();
  }
}
