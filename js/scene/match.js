// Partida: 22 jogadores, bola, movimentação ambiente e os lances coreografados.
import * as THREE from './three.js';
import { FIELD, STADIUM } from './layout.js';
import { Builder, C, rng } from './geo.js';
import { People, Blobs, SKINS } from './people.js';
import { solid, ball as ballShape } from './props.js';

const GX = FIELD.a, S = 1.2, Y = 0.1, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const SHAPES = [
  [[-0.97, 0], [-0.62, -0.72], [-0.68, -0.25], [-0.68, 0.25], [-0.62, 0.72], [-0.12, -0.74], [-0.22, -0.24], [-0.22, 0.24], [-0.12, 0.74], [0.36, -0.22], [0.36, 0.22]],
  [[-0.97, 0], [-0.62, -0.72], [-0.68, -0.25], [-0.68, 0.25], [-0.62, 0.72], [-0.28, 0], [-0.12, -0.4], [-0.12, 0.4], [0.3, -0.7], [0.4, 0], [0.3, 0.7]],
];
const dist = (a, b) => { a = C(a); b = C(b); return Math.hypot(Math.sqrt(a[0]) - Math.sqrt(b[0]), Math.sqrt(a[1]) - Math.sqrt(b[1]), Math.sqrt(a[2]) - Math.sqrt(b[2])); };

/** Uniformes sem choque: o visitante troca para a reserva se as cores se parecem. */
export function kits(home, away) {
  const h = [solid(home.primary), solid(home.secondary)]; let a = [solid(away.primary), solid(away.secondary)];
  if (dist(h[0], a[0]) < 0.42) a = dist(h[0], a[1]) > 0.42 ? [a[1], a[0]] : dist(h[0], '#f4f4ef') > 0.42 ? [C('#f4f4ef'), a[0]] : [C('#2b333b'), a[0]];
  const keep = (no) => ['#f4d000', '#ff7a1a', '#7a4bd0', '#22b8c7', '#e0408a'].map((c) => [c, Math.min(...no.map((n) => dist(c, n)))]).sort((x, y) => y[1] - x[1])[0][0];
  const g0 = keep([h[0], a[0], C('#5aa845')]); return { h, a, g: [g0, keep([h[0], a[0], C('#5aa845'), C(g0)])] };
}

export class Match {
  constructor(parent, mats, crowd, rig, reduced) {
    this.group = new THREE.Group(); this.group.position.set(STADIUM.x, 0, STADIUM.z); this.group.visible = false; parent.add(this.group);
    this.crowd = crowd; this.rig = rig; this.reduced = reduced; this.rand = rng((Date.now() & 0xffff) + 7); this.people = new People(23, false, mats.time); this.blobs = new Blobs(24); this.blobs.mesh.count = 24; this.people.mesh.count = 23;
    const b = new Builder(2); ballShape(b, 0, 0, 0, 0.27); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, y = i % 2 ? 0.13 : -0.13; b.blob(Math.cos(a) * 0.19, y, Math.sin(a) * 0.19, 0.095, '#28313a', '#28313a', { detail: 0, jit: 0 }); }
    this.ballMesh = b.build(mats, { cast: false }); this.group.add(this.people.mesh, this.blobs.mesh, this.ballMesh);
    // Cartão/sinal que salta sobre o lance, com um anel no chão.
    this.cardMat = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide }); const sh = new THREE.Shape(); const w = 0.62, h = 0.88, r = 0.14; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    this.card = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }), this.cardMat); this.ringMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }); const rg = new THREE.RingGeometry(0.82, 1, 40); rg.rotateX(-Math.PI / 2); this.ring = new THREE.Mesh(rg, this.ringMat); this.ring.renderOrder = 3; this.card.visible = this.ring.visible = false; this.group.add(this.card, this.ring);
    this.cross = new THREE.Group(); const cm = this.crossMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }); for (const [a, c] of [[0.78, 0.26], [0.26, 0.78]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(a, c), cm); m.position.z = 0.13; this.cross.add(m); } this.card.add(this.cross);
    // Papel picado.
    this.cMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }); this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26, 0.4), this.cMat, 150); this.conf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(450), 3); this.conf.frustumCulled = false; this.conf.visible = false; this.confT = 9; this.confP = []; this.group.add(this.conf);
    this.active = false; this.pl = []; this.ball = { x: 0, y: 0.3, z: 0, spin: 0 }; this.act = null; this.o = new THREE.Object3D(); this.half = () => 1; this.last = '';
  }
  start(home, away, half, nets) {
    this.active = true; this.group.visible = true; this.half = half; this.nets = nets; const k = this.kit = kits(home, away), r = this.rand; this.pl = [];
    for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) { const [c1, c2] = t ? k.a : k.h, gk = i === 0, p = { t, i, gk, u: SHAPES[t][i][0], v: SHAPES[t][i][1], x: 0, z: 0, tx: 0, tz: 0, y: 0, vx: 0, vz: 0, ph: r() * 6, sp: 0, face: 0, lean: 0, roll: 0, arms: 0, kick: 0, w: r() * 6.28, max: 5, tw: null, face2: null }; this.pl.push(p); this.people.look(t * 11 + i, gk ? k.g[t] : c1, gk ? '#22282e' : dist(c1, c2) < 0.3 ? '#f4f4ef' : c2, gk ? '#22282e' : c2, SKINS[Math.floor(r() * SKINS.length)]); }
    this.ref = { t: 2, i: 0, x: 1, z: -3, y: 0, tx: 1, tz: -3, vx: 0, vz: 0, ph: 0, sp: 0, face: 0, lean: 0, roll: 0, arms: 0, kick: 0, w: 1, max: 5.5, tw: null }; this.pl.push(this.ref); this.people.look(22, '#23272c', '#23272c', '#f2d13c', SKINS[1]);
    this.kick = 9; this.formation(true); this.pl.forEach((p) => { p.x = p.tx; p.z = p.tz; }); Object.assign(this.ball, { x: 0, y: 0.28, z: 0 }); this.owner = null; this.bt = null; this.wait = 1.5; this.people.flush(true); this.update(0.001);
  }
  /** Troca de lado no 2º tempo: todos já aparecem no campo certo, com a bola no centro. */
  sides() { this.bt = null; this.owner = this.dribble = null; Object.assign(this.ball, { x: 0, y: 0.28, z: 0 }); this.formation(true); for (const p of this.pl) { p.x = p.tx; p.z = p.tz; p.tw = null; } this.wait = 1.2; }
  stop() { this.finish(); this.lastHalf = undefined; this.active = false; this.group.visible = false; this.conf.visible = false; }
  dir(t) { return ((this.half() === 2) !== (t === 1)) ? -1 : 1; }
  formation(kickoff, push = 0) {
    const b = this.ball, side = this.owner?.t;
    for (const p of this.pl) {
      if (p.t === 2) { p.tx = clamp(b.x * 0.8 - 2, -13, 13); p.tz = clamp(b.z * 0.6 + (b.z > 0 ? -3.4 : 3.4), -9, 9); continue; } const d = this.dir(p.t);
      if (p.gk) { p.tx = d * -15.3 + clamp((b.x + d * 15) * 0.05, -0.9, 0.9); p.tz = clamp(b.z * 0.2, -1.5, 1.5); continue; }
      const u = kickoff ? (p.u - 1) * 0.48 - 0.02 : p.u + clamp(b.x * d / GX, -1, 1) * 0.3 + (side === p.t ? 0.12 : -0.06) + push;
      p.tx = clamp(d * u * GX * 0.98 + (kickoff ? 0 : Math.sin(p.w) * 0.8), -15.2, 15.2); p.tz = clamp(p.v * FIELD.b * 0.95 + (kickoff ? 0 : b.z * 0.2 + Math.cos(p.w * 1.3) * 0.8), -10, 10);
    }
  }
  near(t, x, z, skip = []) { let best = null, bd = 1e9; for (const p of this.pl) if (p.t === t && !p.gk && !skip.includes(p)) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; }
  toss(x, y, z, dur, h = 0, done) { const b = this.ball; this.owner = null; this.bt = { x0: b.x, y0: b.y, z0: b.z, x, y, z, dur, h, t: 0, done }; }
  run(p, x, z, dur) { p.tw = { x0: p.x, z0: p.z, x, z, dur: Math.max(0.05, dur), t: 0 }; }

  // ---- Lances ----
  play(ev) {
    if (!this.active) return Promise.resolve(); this.finish(); const f = { goal: 'shot', save: 'shot', miss: 'shot', foul: 'stop_', yellow: 'stop_', red: 'stop_', injury: 'stop_', kickoff: 'kick_', halftime: 'whistle', fulltime: 'whistle' }[ev?.type]; if (!f) return Promise.resolve();
    return new Promise((res) => { this.act = { t: 0, q: [], end: 2.5, res, ev }; this[f](ev, this.act); this.act.q.sort((a, b) => a[0] - b[0]); if (!this.noWall) this.act.wall = setTimeout(() => this.finish(), this.act.end * 1000 / (this.reduced ? 2 : 1) + 1200); });
  }
  finish() { const a = this.act; if (!a) return; this.act = null; clearTimeout(a.wall); this.cleanup(); a.res(); }
  cleanup() { this.card.visible = this.ring.visible = false; this.hold = false; this.zoomTo = null; for (const p of this.pl) { p.tw = null; p.arms = 0; p.lean = p.lean2 = 0; p.roll = p.roll2 = 0; p.y = 0; p.jump = 0; p.face2 = null; p.max = 5; } this.nets?.forEach((n) => n.scale.set(1, 1, 1)); this.wait = 0.8; if (this.bt) { this.bt = null; } this.ball.y = 0.28; this.ball.x = clamp(this.ball.x, -15.5, 15.5); this.ball.z = clamp(this.ball.z, -10, 10); }
  shot(ev, A) {
    const t = ev.side === 'away' ? 1 : 0, d = this.dir(t), r = this.rand, s = r() < 0.5 ? -1 : 1, at = (tt, fn) => A.q.push([tt, fn]);
    const V = { through: [[1, s * 3.5], [8.6, -s * 1.5], [10.6, -s * 1.7]], wing: [[6, s * 6.4], [12.6, s * 8], [12.4, -s * 1.1]], long: [[3, -s * 5], [6.6, s * 2.2], [7.4, s * 2]], cutback: [[8, s * 3], [14, s * 5.6], [11.2, s * 0.5]], corner: [[15.7, s * 10], [13.2, -s * 1.4], [13.2, -s * 1.4]], solo: [[1.5, s * 5], [1.5, s * 5], [10.4, s * 2.2]] };
    const names = Object.keys(V).filter((k) => k !== this.last), name = names[Math.floor(r() * names.length)]; this.last = name; A.name = name;
    const [a, b, c] = V[name].map(([x, z]) => [d * x, z]), pa = name === 'corner' ? this.near(t, a[0] * 0.8, a[1]) : this.near(t, ...a), solo = name === 'solo', two = name === 'corner' || solo, pb = solo ? pa : this.near(t, ...b, [pa]), pc = two || name === 'through' || name === 'long' ? pb : this.near(t, ...c, [pa, pb]); const head = name === 'wing' || name === 'corner';
    const gk = this.pl[t ? 0 : 11], T0 = name === 'corner' ? 0.62 : 0.45, T1 = T0 + (solo ? 0.01 : name === 'corner' ? 0.6 : 0.5), T2 = solo ? T0 + 0.95 : two ? T1 : T1 + (head ? 0.6 : 0.42), fly = name === 'long' ? 0.42 : head ? 0.3 : 0.34, T3 = T2 + fly;
    A.end = T3 + (ev.type === 'goal' ? 1.15 : 0.85); this.owner = pa; this.formation(false, 0.02); this.hold = true; this.pl.forEach((p) => { p.max = 8; if (p.gk || p.t === 2) return; if (p.t === t) p.tx = clamp(p.tx + d * 3.5, -14, 14); else p.tx = clamp(p.tx + d * 2.5, -14.4, 14.4); }); this.owner = null;
    this.zoomTo = { x: d * 11, k: 0.86 };
    this.run(pa, a[0], a[1], T0); this.toss(a[0] + d * 0.4, 0.28, a[1], T0, 0.3); if (!solo) this.run(pb, b[0], b[1], T1 - 0.02); if (pc !== pb) this.run(pc, c[0], c[1], T2 - 0.02);
    // Marcação encosta em quem finaliza.
    const def = [this.near(1 - t, c[0] + d * 1.5, c[1])]; def.push(this.near(1 - t, ...b, def)); this.run(def[0], c[0] + d * 1.4, c[1] * 0.75 + (c[1] > 0 ? -0.6 : 0.6), T2); this.run(def[1], b[0] - d * 0.6, b[1] - Math.sign(b[1] || 1) * 1.2, T1 + 0.1);
    const kick = (p) => { p.kick = 1; };
    if (!solo) { at(T0, () => { kick(pa); this.toss(b[0] + d * (head && two ? 0 : 0.4), head && two ? 1.75 : 0.28, b[1], T1 - T0, name === 'corner' ? 2.6 : 0.15); if (name === 'through') this.run(pb, c[0], c[1], T2 - T0); }); } else at(T0, () => { this.dribble = pa; this.run(pa, c[0], c[1], T2 - T0); });
    if (!two) at(T1, () => { if (pc !== pb) { kick(pb); this.toss(c[0] + d * 0.35, head ? 1.75 : 0.28, c[1], T2 - T1, head ? 2.4 : 0.1); } else { this.dribble = pb; this.run(pb, c[0], c[1], T2 - T1); } });
    const gz = clamp(-Math.sign(c[1] || s) * (0.7 + r() * 1.2), -1.95, 1.95), gy = 0.35 + r() * 1.25; if (head) at(T2 - 0.22, () => { pc.jump = 0.44; def[0].jump = 0.4; });
    at(T2, () => {
      this.dribble = null; kick(pc); const G = d * GX;
      if (ev.type === 'goal') { this.toss(G + d * 1.1, gy * 0.9, gz, fly, name === 'long' ? 0.7 : 0.1, () => { this.toss(G + d * 0.9, 0.28, gz * 0.95, 0.4, 0); }); this.dive(gk, gz * (r() < 0.5 ? 0.72 : -0.7), fly * 1.25, d); }
      else if (ev.type === 'save') { const sx = G - d * 0.7; this.toss(sx, Math.max(0.6, gy), gz, fly, 0.15, () => { const o = r() < 0.5; this.toss(o ? G + d * 2 : G - d * 4.5, 0.28, gz + Math.sign(gz) * (o ? 3.4 : 5), 0.55, 1.1); }); this.dive(gk, gz * 0.86, fly, d, sx); }
      else { const over = r() < 0.4; this.toss(G + d * 2.6, over ? 3.4 : 0.6 + r(), over ? gz * 0.8 : Math.sign(gz) * (3.3 + r() * 0.9), fly * 1.35, over ? 0.5 : 0.1); this.dive(gk, gz * 0.7, fly * 1.3, d); }
    });
    at(T3, () => {
      if (ev.type === 'goal') {
        this.netT = 0; this.netI = d > 0 ? 1 : 0; this.crowd.celebrate(t, 3.4); this.confetti(d, t); if (!this.reduced) this.rig.shake = 0.5; const cx = clamp(d * 13.6, -14, 14), cz = (c[1] >= 0 ? 1 : -1) * 7.6; this.run(pc, cx, cz, 0.95); pc.arms2 = 1; let n = 0;
        for (const p of [...this.pl].sort((q, w) => Math.hypot(q.x - cx, q.z - cz) - Math.hypot(w.x - cx, w.z - cz))) if (p.t === t && !p.gk && p !== pc) { const ang = n++ * 0.75; if (n < 6) this.run(p, cx - d * (1.2 + Math.cos(ang)) , cz - Math.sign(cz) * (0.5 + Math.sin(ang) * 1.5), 1.1); p.arms2 = 0.9; } else if (p.t === 1 - t) { p.tx = p.x; p.tz = p.z; p.max = 1; }
      } else { pc.arms2 = ev.type === 'miss' ? 0.75 : 0; if (ev.type === 'save') this.crowd.celebrate(1 - t, 0.8); }
    });
  }
  dive(g, z, dur, d, x) { g.tw = { x0: g.x, z0: g.z, x: x ?? d * 15.2, z, dur, t: 0 }; g.jump = Math.min(0.5, dur * 1.2); g.face2 = d > 0 ? -Math.PI / 2 : Math.PI / 2; g.roll2 = -Math.sign(z - g.z || 1) * d * 1.25; g.arms2 = 1; }
  stop_(ev, A) {
    const t = ev.side === 'away' ? 1 : 0, r = this.rand, b = this.ball, x = clamp(b.x + (r() - 0.5) * 6, -10, 10), z = clamp(b.z + (r() - 0.5) * 4, -6.5, 6.5), at = (q, fn) => A.q.push([q, fn]); A.end = ev.type === 'foul' ? 2.0 : 2.3; this.hold = true; this.owner = null; this.zoomTo = { x, k: 0.8 };
    const v = this.near(t, x, z), o = this.near(1 - t, x, z), fallen = ev.type === 'injury' ? v : o; this.run(v, x - 0.35, z, 0.42); this.run(o, x + 0.45, z + 0.2, 0.42); this.toss(x, 0.28, z + 0.5, 0.42, 0.2);
    at(0.45, () => { fallen.roll2 = 1.45; fallen.y = 0.12; this.toss(clamp(x + 2.2, -15, 15), 0.28, z + 1.8, 0.7, 0.3); let n = 0; for (const p of [...this.pl].sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z))) { if (p === v || p === o || p.gk || p.t === 2 || n > 6) continue; const a = n++ / 7 * 5.2 + 0.6; this.run(p, x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.1, 0.75 + r() * 0.3); p.look = [x, z]; } this.run(this.ref, x - 1.5, z - 1.3, 0.6); this.ref.look = [x, z]; });
    at(0.95, () => { const col = { yellow: '#ffd21f', red: '#ff3b30', injury: '#ff453a', foul: '#ffffff' }[ev.type]; this.ringMat.color.set(col); this.ring.position.set(x, 0.2, z); this.ring.visible = true; this.flash = 0; this.ref.arms2 = ev.type === 'injury' ? 0 : 1; if (ev.type !== 'foul') { this.cardMat.color.set(col); this.cross.visible = ev.type === 'injury'; this.card.position.set(x, 3, z); this.card.visible = true; } });
    if (ev.type !== 'injury') at(1.55, () => { fallen.roll2 = 0; fallen.y = 0; });
  }
  kick_(ev, A) { A.end = 1.35; this.owner = null; this.hold = true; this.formation(true); this.pl.forEach((p) => { p.max = 14; }); this.ref.tx = 1.6; this.ref.tz = -2.6; this.toss(0, 0.28, 0, 0.5, 0.6); const t = ev.side === 'away' ? 1 : 0, a = this.pl[t * 11 + 9], b = this.pl[t * 11 + 10], d = this.dir(t); a.tx = -d * 0.7; a.tz = -0.2; b.tx = -d * 0.9; b.tz = 2; this.zoomTo = { x: 0, k: 1 }; A.q.push([0.95, () => { a.kick = 1; this.toss(-d * 0.7, 0.28, 1.8, 0.35, 0, () => { this.owner = b; }); }]); }
  whistle(ev, A) { A.end = 0.5; this.hold = true; this.pl.forEach((p) => { p.tx = p.x * 0.8; p.tz = p.z * 0.8; p.max = 2; }); this.ref.arms2 = 1; }
  confetti(d, t) { const r = this.rand, k = t ? this.kit.a : this.kit.h; this.confT = 0; this.conf.visible = true; this.confP = Array.from({ length: 150 }, (_, i) => { const c = C([k[0], k[1], '#ffffff'][i % 3]); this.conf.instanceColor.setXYZ(i, ...c); const s = i % 2 ? 1 : -1; return [d * (12 + r() * 5), 0.5, s * (8 + r() * 4), -d * r() * 6, 8 + r() * 7, -s * r() * 6, r() * 6, 3 + r() * 6]; }); this.conf.instanceColor.needsUpdate = true; }

  update(dt) {
    if (!this.active) return; const hf = this.half(); if (hf !== this.lastHalf) { const first = this.lastHalf === undefined; this.lastHalf = hf; if (!first) this.sides(); }
    const b = this.ball, sp = this.act && this.reduced ? 2 : 1, D = dt * sp;
    if (this.act) { const A = this.act; A.t += D; while (this.act === A && A.q.length && A.q[0][0] <= A.t) A.q.shift()[1](); if (A.t >= A.end) this.finish(); }
    if (this.bt) { const q = this.bt; q.t += D; const k = Math.min(1, q.t / q.dur); b.x = lerp(q.x0, q.x, k); b.z = lerp(q.z0, q.z, k); b.y = lerp(q.y0, q.y, k) + Math.sin(k * Math.PI) * q.h; b.spin += D * 14; if (k >= 1) { this.bt = null; q.done?.(); } } else {
      const o = this.dribble || this.owner; if (o) { const k = 1 - Math.exp(-D * 12); b.x = lerp(b.x, o.x + Math.sin(o.face) * 0.5, k); b.z = lerp(b.z, o.z + Math.cos(o.face) * 0.5, k); b.y = 0.28; b.spin += o.sp * D * 3; }
      if (!this.act) { this.wait -= D; if (this.wait <= 0) this.ambientPass(); }
    }
    if (!this.hold) { for (const p of this.pl) p.w += D * 0.5; this.formation(false); if (this.owner) { const o = this.owner, d = this.dir(o.t); o.tx = clamp(o.x + d * 1.6, -12, 12); o.tz = o.z; } }
    this.pl.forEach((p, i) => {
      const ox = p.x, oz = p.z; if (p.tw) { const w = p.tw; w.t += D; const k = Math.min(1, w.t / w.dur), e = lerp(k, ease(k), 0.5); p.x = lerp(w.x0, w.x, e); p.z = lerp(w.z0, w.z, e); if (k >= 1) { p.tx = p.x; p.tz = p.z; p.tw = null; } } else { const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.hypot(dx, dz), v = Math.min(p.max, l * 1.6); if (l > 0.12) { p.x += dx / l * v * D; p.z += dz / l * v * D; } }
      const v = dt > 0 ? Math.min(14, Math.hypot(p.x - ox, p.z - oz) / Math.max(D, 1e-4)) : 0; p.sp += (v - p.sp) * Math.min(1, D * 10); p.ph += D * (4 + p.sp * 1.7);
      const L = p.look && this.act ? p.look : [b.x, b.z], want = p.face2 ?? (p.sp > 1.1 ? Math.atan2(p.x - ox, p.z - oz) : Math.atan2(L[0] - p.x, L[1] - p.z)); let df = want - p.face; df = Math.atan2(Math.sin(df), Math.cos(df)); p.face += df * Math.min(1, D * 9);
      const s = Math.min(1, D * 11); p.arms += ((this.act ? p.arms2 || 0 : 0) - p.arms) * s; p.roll += ((p.roll2 || 0) - p.roll) * s; p.kick = Math.max(0, p.kick - D * 3.2); let jy = 0; if (p.jump > 0) { p.jT = (p.jT || 0) + D; const k = p.jT / Math.max(0.3, p.jump); if (k >= 1) { p.jump = 0; p.jT = 0; } else jy = Math.sin(k * Math.PI) * 0.75; } if (p.arms2 && this.act?.ev.type === 'goal' && p.t < 2 && !p.gk) jy = Math.abs(Math.sin(p.ph * 0.8)) * 0.3;
      const lying = Math.abs(p.roll) > 0.6 ? 0.18 : 0; this.people.aAnim.setXYZW(i, p.ph, Math.min(1, p.sp * 0.16) + 0.02, p.arms, Math.sin(p.kick * Math.PI) * -1.5); this.people.place(i, p.x, Y + jy + lying, p.z, p.face, S, Math.min(0.22, p.sp * 0.02), p.roll); this.blobs.place(i, p.x + 0.12, 0.19, p.z - 0.05, lying ? 1.9 : 1.25, 1.05);
    });
    if (!this.act) for (const p of this.pl) { p.look = null; p.arms2 = 0; }
    this.people.flush(); this.ballMesh.position.set(b.x, b.y + 0.1, b.z); this.ballMesh.rotation.set(b.spin, 0.4, b.spin * 0.6); const bs = 0.75 + b.y * 0.12; this.blobs.place(23, b.x + b.y * 0.35, 0.2, b.z - b.y * 0.2, bs); this.blobs.mesh.instanceMatrix.needsUpdate = true;
    if (this.netT !== undefined) { this.netT += D; const n = this.nets?.[this.netI], k = Math.exp(-this.netT * 3.5); if (n) n.scale.set(1 + 0.38 * k * Math.abs(Math.cos(this.netT * 13)), 1, 1 + 0.03 * k * Math.sin(this.netT * 17)); if (this.netT > 1.6) { n?.scale.set(1, 1, 1); this.netT = undefined; } }
    if (this.ring.visible) { this.flash += D; const k = this.flash; this.ring.scale.setScalar(1 + ease(Math.min(1, k / 0.6)) * 2.4); this.ringMat.opacity = Math.max(0, 0.75 - k * 0.75); this.card.position.y = 3 + Math.sin(Math.min(1, k * 4) * Math.PI / 2) * 0.8; this.card.scale.setScalar(Math.min(1, k * 5) * 1.05); this.card.rotation.y = this.rig.cur.yaw + Math.sin(k * 3) * 0.35; this.card.rotation.x = -0.35; }
    if (this.conf.visible) { this.confT += D; const o = this.o, q = this.confT; this.confP.forEach((c, i) => { c[3] *= 1 - D; c[5] *= 1 - D; c[4] = Math.max(-2.4, c[4] - 14 * D); c[0] += c[3] * D; c[1] = Math.max(0.2, c[1] + c[4] * D); c[2] += c[5] * D; o.position.set(c[0], c[1], c[2]); o.rotation.set(c[6] + q * c[7], c[6], q * c[7] * 0.6); o.scale.setScalar(q > 3 ? Math.max(0, 4 - q) : 1); o.updateMatrix(); this.conf.setMatrixAt(i, o.matrix); }); this.conf.instanceMatrix.needsUpdate = true; if (q > 4) this.conf.visible = false; }
  }
  ambientPass() {
    const r = this.rand, b = this.ball; this.wait = 0.7 + r() * 0.9; if (!this.owner) { const t = r() < 0.5 ? 0 : 1, p = this.near(t, b.x, b.z); this.toss(p.x, 0.28, p.z, clamp(Math.hypot(p.x - b.x, p.z - b.z) / 12, 0.25, 0.9), 0.1, () => { this.owner = p; }); return; }
    const o = this.owner, lost = r() < 0.2, t = lost ? 1 - o.t : o.t, d = this.dir(o.t), c = this.pl.filter((p) => p.t === t && p !== o && !p.gk).map((p) => [p, Math.abs(Math.hypot(p.x - o.x, p.z - o.z) - 6) - (p.x - o.x) * d * 0.15 + r() * 4]).sort((x, y) => x[1] - y[1]), p = c[0][0], l = Math.hypot(p.x - o.x, p.z - o.z); o.kick = 1; this.toss(p.x, 0.28, p.z, clamp(l / 13, 0.25, 1), l > 9 ? 1.6 : 0.05, () => { this.owner = p; });
  }
  dispose() { this.finish(); this.people.dispose(); this.blobs.dispose(); [this.card, this.ring, this.conf, ...this.cross.children].forEach((m) => m.geometry.dispose()); this.ballMesh.traverse((o) => o.geometry?.dispose()); [this.cardMat, this.ringMat, this.cMat, this.crossMat].forEach((m) => m.dispose()); this.conf.dispose(); this.group.removeFromParent(); }
}
