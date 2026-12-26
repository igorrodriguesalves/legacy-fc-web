// Câmera de maquete: enquadramento automático na área livre, arrasto, pinça, roda, inércia e voo suave.
import * as THREE from './three.js';
import { LOT } from './layout.js';
import { ENTORNO } from './scale.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FOV = 24;

export class Rig {
  constructor(canvas) {
    this.canvas = canvas; this.camera = new THREE.PerspectiveCamera(FOV, 1, 20, 900); this.w = this.h = 1; this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.cur = { x: 0, y: 0, z: 0, d: 260, yaw: 0.34, pitch: 0.88, ox: 0, oy: 0, fov: FOV, near: 0 }; this.des = { ...this.cur }; this.rate = 3.2; this.mode = 'all'; this.enabled = true; this.fitD = 260; this.vel = { x: 0, z: 0 }; this.shake = 0; this.onTap = this.onHover = this.onDouble = null; this.lens = false; this.mz = this.mzTo = 1; this.moving = 0; this.points = [];
    this.bind();
  }
  resize(w, h) { this.w = w; this.h = h; this.camera.aspect = w / h; }
  /** Na partida as margens deslizam (o painel sobe e desce nas cenas de corte) em vez de saltar. */
  easeInsets(dt) { const S = this.soft, I = this.insets; if (!S || !(dt > 0)) { this.soft = { ...I }; return; } const k = 1 - Math.exp(-dt * 7); for (const n in I) S[n] += (I[n] - S[n]) * k; }
  free() { const i = this.mode === 'match' && this.soft || this.insets, w = Math.max(80, this.w - i.left - i.right), h = Math.max(80, this.h - i.top - i.bottom); return { w, h, cx: i.left + w / 2, cy: i.top + h / 2 }; }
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
  /** Sai do modo partida: as margens voltam a valer direto. */
  release() { this.soft = null; this.des.near = this.cur.near = 0; }
  limit() { const D = this.des, z = clamp((this.fitD * 1.12 - D.d) / (this.fitD * 0.55), 0, 1); D.d = clamp(D.d, Math.min(52, this.fitD * 0.4), this.fitD * 1.12); D.x = clamp(D.x, -LOT.hw * (0.2 + 0.72 * z), LOT.hw * (0.2 + 0.72 * z)); D.z = clamp(D.z, -LOT.hd * (0.2 + 0.72 * z), LOT.hd * (0.2 + 0.72 * z)); D.y = 0; }
  pan(dx, dy) { const D = this.des, k = this.cur.d / this.focal, a = -dx * k, b = -dy * k / Math.sin(this.cur.pitch), s = Math.sin(this.cur.yaw), c = Math.cos(this.cur.yaw), wx = c * a + s * b, wz = -s * a + c * b; D.x += wx; D.z += wz; this.limit(); this.cur.x = D.x; this.cur.z = D.z; return [wx, wz]; }
  /** k < 1 aproxima. Com (x, y) em px do canvas, o ponto do chão embaixo do cursor fica parado. */
  zoom(k, x, y) {
    this.free1(); const D = this.des, g = x === undefined ? null : this.ground(x, y), d0 = D.d; D.d *= k; this.limit(); const q = D.d / d0;
    if (g && q !== 1) { D.x += (g[0] - D.x) * (1 - q); D.z += (g[1] - D.z) * (1 - q); this.limit(); } this.rate = 9;
  }
  /** Ponto do chão (y = 0) embaixo de um pixel do canvas, na pose de destino; null acima do horizonte. */
  ground(x, y) {
    const D = this.des, { r, u, f } = this.basis(D.yaw, D.pitch), F = this.h / 2 / Math.tan(D.fov * Math.PI / 360), sx = x - (this.w / 2 - D.ox), sy = (this.h / 2 - D.oy) - y, v = [0, 1, 2].map((i) => f[i] * F + r[i] * sx + u[i] * sy); if (v[1] >= -1e-3) return null;
    const c = [D.x - f[0] * D.d, D.y - f[1] * D.d, D.z - f[2] * D.d], t = -c[1] / v[1]; return [clamp(c[0] + v[0] * t, -LOT.hw * 1.4, LOT.hw * 1.4), clamp(c[2] + v[2] * t, -LOT.hd * 1.4, LOT.hd * 1.4)];
  }
  /** Gira em volta do centro da vista (botão direito ou Alt). */
  turn(dx, dy) { this.free1(); const D = this.des; D.yaw -= dx * 0.006; D.pitch = clamp(D.pitch + dy * 0.004, 0.42, 1.32); this.rate = 12; this.moving = 0.5; }
  free1() { if (this.mode === 'free') return; this.mode = 'free'; for (const k of ['x', 'z', 'd']) this.des[k] = this.cur[k]; }
  bind() {
    const el = this.canvas, pts = new Map(); let start = null, pinch = 0, moved = 0, last = 0, spin = null, tap = 0, hover = 0, pad = null; el.style.touchAction = 'none'; const cursor = (c) => { if (el.style.cursor !== c) el.style.cursor = c; };
    const pos = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = (e) => { if (!this.enabled) return; const p = pos(e); if (e.pointerType === 'mouse' && (e.button === 2 || (e.button === 0 && e.altKey))) { spin = p; try { el.setPointerCapture(e.pointerId); } catch { /* ok */ } this.vel.x = this.vel.z = 0; cursor('move'); return; } if (e.button && e.pointerType === 'mouse') return; pts.set(e.pointerId, p); try { el.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ } this.vel.x = this.vel.z = 0; if (pts.size === 1) { start = { ...p, t: performance.now() }; moved = 0; } else { start = null; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } };
    const move = (e) => {
      if (spin && this.enabled) { const p = pos(e); this.turn(p.x - spin.x, p.y - spin.y); spin = p; return; } const o = pts.get(e.pointerId); if (!o || !this.enabled) { if (e.pointerType === 'mouse' && !o) { const now = performance.now(); if (now - hover > 60) { hover = now; const p = pos(e); cursor(!this.enabled ? '' : this.onHover?.(p.x, p.y) ? 'pointer' : 'grab'); } } return; } const p = pos(e), dx = p.x - o.x, dy = p.y - o.y; pts.set(e.pointerId, p); moved += Math.hypot(dx, dy); this.moving = 0.5;
      if (pts.size === 1) { if (moved < 7 && start) return; if (start) { start = null; this.free1(); if (e.pointerType === 'mouse') cursor('grabbing'); } const now = performance.now(), dt = Math.max(8, now - last) / 1000; last = now; const [wx, wz] = this.pan(dx, dy); this.vel.x = this.vel.x * 0.6 + wx / dt * 0.4; this.vel.z = this.vel.z * 0.6 + wz / dt * 0.4; } else { const [a, b] = [...pts.values()], q = Math.hypot(a.x - b.x, a.y - b.y); this.free1(); this.pan(dx / 2, dy / 2); if (pinch > 10 && q > 10) this.zoom(pinch / q); pinch = q; }
    };
    const up = (e) => {
      if (spin) { spin = null; cursor('grab'); return; } if (!pts.delete(e.pointerId)) return; if (e.pointerType === 'mouse') cursor('grab');
      if (start && e.type === 'pointerup' && performance.now() - start.t < 650 && this.enabled) { const { x, y } = start; clearTimeout(tap); if (e.pointerType !== 'mouse') this.onTap?.(x, y); else tap = setTimeout(() => { if (this.enabled) this.onTap?.(x, y); }, 210); }   // no mouse, espera para saber se é duplo clique
      if (performance.now() - last > 90) this.vel.x = this.vel.z = 0; start = null; };
    const wheel = (e) => {
      const u = e.deltaMode ? 24 : 1, now = performance.now(), dy = clamp(e.deltaY * u, -240, 240), p = pos(e); if (!this.enabled) { if (this.mode === 'match') { e.preventDefault(); this.mzTo = clamp(this.mzTo * Math.exp(dy * 0.0012), 0.62, 1.4); } return; } e.preventDefault(); this.moving = 0.5;
      // pinça do touchpad chega como roda com Ctrl; dois dedos chegam como roda miúda ou com deltaX. O gesto mantém o tipo até parar.
      if (!pad || now - pad.t > 260) pad = { two: !e.ctrlKey && !e.deltaMode && (e.deltaX !== 0 || Math.abs(e.deltaY) < 40) }; pad.t = now;
      if (e.ctrlKey) this.zoom(Math.exp(dy * 0.011), p.x, p.y); else if (pad.two) { this.free1(); this.pan(-e.deltaX, -e.deltaY); } else this.zoom(Math.exp(dy * 0.0016), p.x, p.y);
    };
    const twice = (e) => { clearTimeout(tap); if (this.mode === 'match') { this.mzTo = 1; return; } if (this.enabled) { const p = pos(e); this.onDouble?.(p.x, p.y); } };
    const menu = (e) => e.preventDefault();
    const L = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel, { passive: false }], ['dblclick', twice], ['contextmenu', menu]]; L.forEach(([n, f, o]) => el.addEventListener(n, f, o)); this.unbind = () => L.forEach(([n, f, o]) => el.removeEventListener(n, f, o));
  }
  update(dt) {
    const D = this.des, K = this.cur; this.moving = Math.max(0, this.moving - dt);
    if (this.mode === 'free' && (Math.abs(this.vel.x) + Math.abs(this.vel.z)) > 0.4) { D.x += this.vel.x * dt; D.z += this.vel.z * dt; const f = Math.exp(-dt * 5.5); this.vel.x *= f; this.vel.z *= f; this.limit(); this.moving = 0.3; }
    const e = 1 - Math.exp(-dt * this.rate); let delta = 0; for (const k in K) { const q = D[k] - K[k]; delta += Math.abs(q); K[k] += q * e; } if (delta > 0.02) this.moving = Math.max(this.moving, 0.1);
    this.apply(dt);
  }
  apply(dt = 0) {
    const K = this.cur, c = this.camera, { f } = this.basis(K.yaw, K.pitch); let sx = 0, sy = 0; if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const a = this.shake * 0.5; sx = Math.sin(performance.now() * 0.05) * a; sy = Math.cos(performance.now() * 0.043) * a; }
    c.position.set(K.x - f[0] * K.d + sx, K.y - f[1] * K.d + sy, K.z - f[2] * K.d); c.lookAt(K.x + sx, K.y + sy, K.z); this.mz += ((this.mode === 'match' && this.lens ? this.mzTo : 1) - this.mz) * (this.lens ? 1 - Math.exp(-dt * 8) : 1); if (this.mode !== 'match') this.mzTo = 1; c.fov = Math.min(84, K.fov * this.mz); c.near = this.mode === 'match' ? K.near || clamp(K.d * 0.1, 0.6, 6) : Math.max(4, K.d * 0.2); c.far = K.d + 260 * (this.mode === 'match' ? ENTORNO : 1);   // na partida de proporção real o lote e a cidade ficam ENTORNO vezes mais longe
    c.setViewOffset(this.w, this.h, K.ox, K.oy, this.w, this.h); c.updateMatrixWorld();
  }
}
