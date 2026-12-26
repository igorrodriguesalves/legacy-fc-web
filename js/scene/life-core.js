// Palco do cotidiano: atores emprestados de um elenco fixo, bolas, rotinas em corrotina e o controle dos sons.
//
// Uma rotina é um generator. Ela pede tempo com `yield segundos` ou espera a chegada com `yield p.go(x, z)`; entre um pedido e outro não custa nada.
import * as THREE from './three.js';
import { rng } from './geo.js';

export const GO = -1;                      // valor de yield: "espere eu chegar"
const TAU = Math.PI * 2, FREE = new Set(['play', 'ready', 'keeper', 'dribble', 'carry', 'crutch', 'limp', 'mow', 'paint-line', 'skip', 'sweep', 'clipboard', 'shop', 'queue', 'coach', 'talk', 'wave']);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Qualquer coisa com rotina própria: um ator ou um exercício inteiro. */
class Runner {
  constructor(seed) { this.rand = rng(seed); this.t = 0; this.wait = 0; this.gen = null; this.dead = false; }
  run(gen) { this.gen = gen; this.wait = 0; return this; }
  r(a = 0, b = 1) { return a + (b - a) * this.rand(); }
  pick(list) { return list[Math.floor(this.rand() * list.length)]; }
  chance(p) { return this.rand() < p; }
  tick(dt) {
    this.t += dt; if (!this.gen) return; if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return; }
    let n = 0; while (this.gen && n++ < 6) { let v; try { v = this.gen.next(); } catch (e) { console.error('Cotidiano:', e); this.gen = null; return; } if (v.done) { this.gen = null; return; } if (v.value === GO || v.value > 0) { this.wait = v.value; return; } }
    this.wait = 0.1;
  }
}

/** Um ator com papel. Coordenadas locais da cena dele (ox, oz = centro do lote). */
export class Agent extends Runner {
  constructor(stage, i, o) { super(o.seed ?? i * 131 + 7); this.s = stage; this.A = stage.actors; this.i = i; this.ox = o.ox || 0; this.oz = o.oz || 0; this.pace = o.pace || 1; this.limit = 0; this.stop = 0; this.gx = this.gz = 0; this.st = 'play'; this.id = o.id || null; this.name = o.name || ''; this.role = o.role || ''; this.spot = null; }
  get a() { return this.A.a[this.i]; }
  get x() { return this.A.a[this.i].x - this.ox; }
  get z() { return this.A.a[this.i].z - this.oz; }
  tick(dt) {
    if (this.wait === GO) { this.limit -= dt; const a = this.a, d = Math.hypot(this.gx - a.x, this.gz - a.z); if (d > 0.2 + this.stop && this.limit > 0) { this.t += dt; return; } this.wait = 0; }
    super.tick(dt);
  }
  place(x, z, f = this.r(0, TAU)) { this.A.place(this.i, x + this.ox, z + this.oz, f); this.A.setActive(this.i, true); return this; }
  /** Anda até o ponto. face: [x, z] para olhar enquanto anda. Uso: `yield p.go(...)`. */
  go(x, z, speed = 1.35, face = null, stop = 0) {
    if (!FREE.has(this.st)) this.pose('play'); speed *= this.pace; this.gx = x + this.ox; this.gz = z + this.oz; this.stop = stop;
    const a = this.a, d = Math.hypot(this.gx - a.x, this.gz - a.z); this.limit = d / Math.max(0.4, speed) * 1.7 + 1.6; if (d < 0.12) return 0.05;
    this.A.goTo(this.i, this.gx, this.gz, { speed, stopAt: stop, face: face ? { x: face[0] + this.ox, z: face[1] + this.oz } : null }); this.A.lookAt(this.i, null); return GO;
  }
  halt() { this.A.halt(this.i); }
  /** Some ou reaparece (entrou no prédio, saiu pelo portão). */
  show(on) { this.hidden = !on; this.A.setActive(this.i, on); }
  pose(name, o) { this.st = name; this.A.setStance(this.i, name, o); if (!FREE.has(name)) this.A.halt(this.i); return 0.01; }
  /** Encaixa no aparelho: ponto e rumo exatos, sem teleporte visível (o ator já está ao lado). */
  fit(x, z, f, base = null) { const a = this.a; this.A.halt(this.i); this.slide = { x0: a.x, z0: a.z, f0: a.f, x: x + this.ox, z: z + this.oz, f, u: 0 }; this.A.setBase?.(this.i, base); if (!this.s.sliding.includes(this)) this.s.sliding.push(this); return 0.5; }
  base(y = null) { this.A.setBase?.(this.i, y); }
  face(x, z) { this.A.lookAt(this.i, x + this.ox, z + this.oz); }
  noLook() { this.A.lookAt(this.i, null); }
  prop(n, o) { this.A.setProp(this.i, n, o); }
  /** Gesto pontual; devolve a duração, para `yield p.act('drink')`. */
  act(name, o) { const q = this.A.act(this.i, name, o); this.contact = q.contact || 0; return Math.max(0.05, q.duration || 0.05); }
  to(x, z) { return { x: x + this.ox, z: z + this.oz }; }
  dist(x, z) { return Math.hypot(this.x - x, this.z - z); }
  /** Pausa humana: bebe água, enxuga o suor, olha em volta, alonga. */
  *breather(long = 1) {
    const k = this.rand(); if (k < 0.32) yield this.act('drink'); else if (k < 0.6) yield this.act('wipe-sweat'); else if (k < 0.8) { this.pose('stretch'); yield this.r(3, 5.5) * long; this.pose('play'); } else { this.face(this.x + this.r(-4, 4), this.z + this.r(-4, 4)); yield this.r(1.2, 2.8) * long; this.noLook(); }
  }
}
/** Exercício coletivo: comanda vários atores e bolas. */
export class Task extends Runner { constructor(stage, seed) { super(seed); this.s = stage; } }

// ---- Bolas ----
const BALLS = 14, O = new THREE.Object3D(), AX = new THREE.Vector3(), DQ = new THREE.Quaternion(), P = new THREE.Vector3();
export class Balls {
  constructor(actors) {
    this.actors = actors; this.R = 0.17; const g = this.geo = new THREE.IcosahedronGeometry(1, 3), n = g.attributes.position.count, c = new Float32Array(n * 3), q = [], f = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-f, f]) q.push([0, a, b], [a, b, 0], [b, 0, a]);
    for (let i = 0; i < n; i += 3) { AX.set(0, 0, 0); for (let k = 0; k < 3; k++) AX.add(P.fromBufferAttribute(g.attributes.position, i + k)); AX.normalize(); let m = 0; for (const v of q) m = Math.max(m, (v[0] * AX.x + v[1] * AX.y + v[2] * AX.z) / Math.hypot(1, f)); const w = m > 0.93 ? 0.07 : 0.95; for (let k = 0; k < 9; k++) c[i * 3 + k] = w; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.mesh = new THREE.InstancedMesh(g, this.mat, BALLS); this.mesh.frustumCulled = false; this.mesh.count = 0;
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), r = x.createRadialGradient(16, 16, 2, 16, 16, 16); r.addColorStop(0, 'rgba(10,24,18,.55)'); r.addColorStop(1, 'rgba(10,24,18,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); this.tex = new THREE.CanvasTexture(cv); this.sm = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }); this.sg = new THREE.PlaneGeometry(1, 1); this.sg.rotateX(-Math.PI / 2); this.shade = new THREE.InstancedMesh(this.sg, this.sm, BALLS); this.shade.frustumCulled = false; this.shade.renderOrder = 1; this.shade.count = 0;
    this.group = new THREE.Group(); this.group.name = 'bolas'; this.group.add(this.mesh, this.shade); this.b = Array.from({ length: BALLS }, () => ({ on: false, x: 0, y: 0, z: 0, px: 0, pz: 0, q: new THREE.Quaternion(), mode: 0, who: null, hand: false, ease: 1, t: 0, T: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, h: 0 }));
  }
  /** Pega uma bola livre e a põe no ponto (coordenadas de mundo). Sem bola livre, devolve uma de mentira, que ninguém desenha. */
  take(x, z) { const b = this.b.find((q) => !q.on) || { ...this.b[0], q: new THREE.Quaternion(), ghost: true }; Object.assign(b, { on: true, x, z, y: this.R, px: x, pz: z, mode: 0, who: null }); return b; }
  free(b) { if (b) { b.on = false; b.who = null; b.mode = 0; } }
  /** Viagem até (x, y, z) em T segundos; h: altura extra no meio do caminho; ease > 1: bola rasteira que perde força. */
  fly(b, x, z, T, { y = this.R, h = 0, ease = 1.35 } = {}) { Object.assign(b, { mode: 1, who: null, x0: b.x, y0: b.y, z0: b.z, x1: x, y1: y, z1: z, T: Math.max(0.05, T), t: 0, h, ease }); }
  hold(b, p, hand = false) { b.mode = 2; b.who = p; b.hand = hand; }
  update(dt, y) {
    const R = this.R; let n = 0; for (const b of this.b) {
      if (!b.on) continue;
      if (b.mode === 1) { b.t += dt; const u = Math.min(1, b.t / b.T), e = 1 - Math.pow(1 - u, b.ease); b.x = b.x0 + (b.x1 - b.x0) * e; b.z = b.z0 + (b.z1 - b.z0) * e; b.y = b.y0 + (b.y1 - b.y0) * u + b.h * 4 * u * (1 - u); if (u >= 1) b.mode = b.y > R * 1.5 ? 3 : 0; b.vy = 0; }
      else if (b.mode === 2 && b.who) { b.hand ? this.actors.handPoint(b.who.i, P) : this.actors.footPoint(b.who.i, P); const k = Math.min(1, dt * 16); b.x += (P.x - b.x) * k; b.z += (P.z - b.z) * k; b.y += ((b.hand || b.who.st === 'juggle' ? P.y : R) - b.y) * (b.who.st === 'juggle' ? 1 : k); }
      else if (b.mode === 3) { b.vy -= 11 * dt; b.y += b.vy * dt; if (b.y < R) { b.y = R; b.vy *= -0.45; if (Math.abs(b.vy) < 0.7) b.mode = 0; } }
      const dx = b.x - b.px, dz = b.z - b.pz, d = Math.hypot(dx, dz); if (d > 1e-4 && d < 3 && !(b.mode === 2 && b.hand)) { /* na mão a bola não rola */ AX.set(dz / d, 0, -dx / d); b.q.premultiply(DQ.setFromAxisAngle(AX, d / R)); } b.px = b.x; b.pz = b.z;
      O.position.set(b.x, b.y, b.z); O.quaternion.copy(b.q); O.scale.setScalar(R); O.updateMatrix(); this.mesh.setMatrixAt(n, O.matrix); const s = R * 3.2 / (1 + b.y * 0.5); O.position.set(b.x + 0.04, 0.034, b.z - 0.04); O.quaternion.identity(); O.scale.set(s, 1, s); O.updateMatrix(); this.shade.setMatrixAt(n, O.matrix); n++;
    }
    this.mesh.count = this.shade.count = n; this.mesh.visible = this.shade.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.dispose(); this.shade.dispose(); for (const q of [this.geo, this.mat, this.tex, this.sm, this.sg]) q.dispose(); }
}

/** Tudo que é compartilhado pelas cenas. */
export class Stage {
  constructor(actors, balls, emit) { this.actors = actors; this.balls = balls; this.out = emit; this.used = new Array(actors.count).fill(false); this.runners = []; this.sliding = []; this.focus = null; this.clock = 0; this.lastCue = -9; this.cues = new Map(); this.tempo = 1; }
  /** Reserva um ator. Devolve null se o elenco acabou. */
  agent(scene, look, o = {}) {
    const i = this.used.indexOf(false); if (i < 0) return null; this.used[i] = true; const A = this.actors, p = new Agent(this, i, { ox: scene.ox, oz: scene.oz, ...o }); A.setProp(i, 'none'); A.setBase?.(i, null); A.setStance(i, 'play'); A.setLook(i, look); p.scene = scene; scene.people.push(p); this.runners.push(p); return p;
  }
  task(scene, gen, seed = 3) { const t = new Task(this, seed); t.scene = scene; scene.tasks.push(t); this.runners.push(t); t.run(gen(t)); return t; }
  drop(p) { const k = this.runners.indexOf(p); if (k >= 0) this.runners.splice(k, 1); p.gen = null; p.dead = true; if (p instanceof Agent) { const s = this.sliding.indexOf(p); if (s >= 0) this.sliding.splice(s, 1); this.used[p.i] = false; this.actors.setActive(p.i, false); this.actors.setProp(p.i, 'none'); this.actors.setBase?.(p.i, null); } }
  clear(scene) { for (const p of [...scene.people, ...scene.tasks]) this.drop(p); for (const b of scene.balls) this.balls.free(b); scene.people.length = scene.tasks.length = scene.balls.length = 0; }
  ball(scene, x, z) { const b = this.balls.take(x + scene.ox, z + scene.oz); scene.balls.push(b); return b; }
  /** Som de um instante. No máximo uns três por segundo no total; o som da obra em foco tem preferência. */
  cue(id, sound, gap = 0.5) {
    const near = this.focus === id ? 1 : 0, key = id + sound, k = this.clock; if (this.focus && !near) return; if (k - this.lastCue < 0.34 || k - (this.cues.get(key) ?? -9) < gap * (near ? 1 : 2.4)) return; this.lastCue = k; this.cues.set(key, k); this.out({ type: 'life', id, sound, near });
  }
  /** Avança rotinas. `skip(scene)`: cena fora de vista, congelada. */
  update(dt, skip) {
    this.clock += dt; const L = this.runners; for (let k = 0; k < L.length; k++) { const p = L[k]; if (!skip || !skip(p.scene)) p.tick(dt); }
    for (let k = this.sliding.length - 1; k >= 0; k--) { const p = this.sliding[k], s = p.slide, a = p.a; s.u = Math.min(1, s.u + dt / 0.42); const e = s.u * s.u * (3 - 2 * s.u); a.x = s.x0 + (s.x - s.x0) * e; a.z = s.z0 + (s.z - s.z0) * e; const d = s.f - s.f0; a.f = s.f0 + (d - TAU * Math.round(d / TAU)) * e; a.vx = a.vz = a.speed = 0; if (s.u >= 1) { this.sliding.splice(k, 1); this.actors.lookAt(p.i, null); } }
    this.apart(dt);
  }
  /** Quem anda desvia de quem está perto. */
  apart(dt) {
    const A = this.actors.a; for (const p of this.runners) { if (p.i === undefined) continue; const a = A[p.i]; if (!a.active || a.speed < 0.25 || p.close) continue; for (let j = 0; j < A.length; j++) { const b = A[j]; if (j === p.i || !b.active) continue; const dx = a.x - b.x, dz = a.z - b.z, d = dx * dx + dz * dz; if (d > 0.55 || d < 1e-5) continue; const q = Math.sqrt(d), k = (0.74 - q) * Math.min(1, dt * 5), s = (dx * a.vz - dz * a.vx) > 0 ? 1 : -1; a.x += dx / q * k * 0.6 + s * a.vz / a.speed * k * 0.5; a.z += dz / q * k * 0.6 - s * a.vx / a.speed * k * 0.5; } }
  }
}
