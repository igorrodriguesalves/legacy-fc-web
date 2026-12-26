// Substituto cinemático de Actors, com a mesma API do contrato (9.2) e a mesma locomoção de actors.js (aceleração, freada, curva,
// tempos de contato e deslocamento dos gestos): é o que roda no campo 2D e nos testes, sem Three.js.
import { clamp, lerp, hyp } from './const.js';

// [contato, duração, velocidade máxima durante o gesto, parado?, deslocamento próprio [[t, lado, frente]...]]
export const ACTS = {
  pass: [0.24, 0.62, 4.5], 'long-pass': [0.38, 0.95, 3.2], chip: [0.28, 0.7, 3.5], shot: [0.4, 1, 3.2], volley: [0.38, 1, 3], header: [0.38, 0.95, 4], control: [0.14, 0.45, 4], tackle: [0.24, 0.7, 2.2, 0, [[0, 0, 0], [0.24, 0, 0.45], [0.7, 0, 0.55]]],
  slide: [0.42, 1.55, 0, 0, [[0, 0, 0], [0.18, 0, 0.74], [0.42, 0, 1.92], [0.8, 0, 2.66], [1.55, 0, 2.76]]], jump: [0.36, 0.85], 'throw-in': [0.62, 1.1, 0, 1], fall: [0.34, 1.15, 0, 0, [[0, 0, 0], [0.34, 0.1, 0.85], [0.75, 0.25, 1.48], [1.15, 0.25, 1.5]]], 'get-up': [0.6, 1.05, 0, 1],
  celebrate: [0.35, 2.6], lament: [0.4, 2.2, 1.2], protest: [0.3, 1.7, 2], clap: [0.2, 1.9], dive: [0.38, 1.12, 0, 0, [[0, 0, 0], [0.38, 0.39, 0.1], [1.12, 0.74, 0.1]]], catch: [0.26, 0.85, 0, 1], parry: [0.26, 0.85], punt: [0.66, 1.25, 1.6], 'roll-out': [0.56, 1.05, 0, 1], whistle: [0.22, 1.5], card: [0.72, 2.1, 0, 1], advantage: [0.35, 1.5], flag: [0.3, 2.2, 0, 1],
};
/** O repertório novo (moves-play-*.js) entra com os tempos e o caminho de cada ficha; ali x > 0 é a esquerda do ator, aqui é a direita. */
const PLAY = (await import('../moves-play.js').catch(() => null))?.PLAY || {};
for (const [k, S] of Object.entries(PLAY)) if (!ACTS[k]) ACTS[k] = [S.c, S.d, S.path || S.still ? 0 : S.maxv, S.still || S.path ? 1 : 0, S.path && !S.carry ? S.path.map(([t, x, z]) => [t, -x * 1.055, z * 1.055]) : null];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export class StubActors {
  constructor({ count = 28, height = 1.9 } = {}) { this.h = height; this.a = Array.from({ length: count }, () => ({ x: 0, z: 0, vx: 0, vz: 0, facing: 0, speed: 0, busy: false, active: false, gx: 0, gz: 0, gs: 0, go: false, stop: 0, face: null, act: null, A: null, t: 0, rate: 1, m: 1, r: [0, 0], f0: 0, toward: null, stance: 'play', look: null, seen: null })); }
  setLook(i, o) { this.a[i].look = o; } setActive(i, b) { this.a[i].active = b; } setProp() {} hold() {}
  place(i, x, z, f = 0) { const p = this.a[i]; p.x = x; p.z = z; p.vx = p.vz = p.speed = 0; p.facing = f; p.go = false; p.act = p.A = null; p.busy = false; }
  goTo(i, x, z, o = {}) { const p = this.a[i]; p.gx = x; p.gz = z; p.gs = o.speed ?? 5; p.stop = o.stopAt || 0; p.face = o.face || null; p.go = true; }
  halt(i) { this.a[i].go = false; this.a[i].face = null; }
  lookAt(i, x, z) { this.a[i].seen = { x, z }; }
  setStance(i, n) { this.a[i].stance = n; }
  act(i, name, o = {}) {
    const p = this.a[i], A = ACTS[name]; if (!A) return { contact: 0, duration: 0 }; p.act = name; p.A = A; p.t = 0; p.busy = true; p.r = [0, 0]; p.f0 = p.facing; p.toward = name === 'dive' ? null : o.toward || null; p.m = 1; p.rate = o.contact > 0 ? clamp(A[0] / o.contact, 0.35, 2.5) : 1; p.k = 1;
    if (name === 'dive' && o.toward) { const s = -(o.toward.x - p.x) * Math.cos(p.facing) + (o.toward.z - p.z) * Math.sin(p.facing); p.m = s >= 0 ? 1 : -1; p.k = clamp((Math.abs(s) - 0.95) / 0.39, 0, 3); } else if (name === 'dive') p.m = o.side || 1;
    p.up = (name === 'fall' && p.stance !== 'down') || name === 'dive'; return { contact: A[0] / p.rate, duration: (A[1] + (p.up ? 1.05 : 0)) / p.rate };
  }
  get(i) { return this.a[i]; }
  pt(i, f, y, o) { const p = this.a[i], r = o || {}; r.x = p.x + Math.sin(p.facing) * f; r.y = y; r.z = p.z + Math.cos(p.facing) * f; return r; }
  footPoint(i, o) { return this.pt(i, 0.46 + this.a[i].speed * 0.05, 0.2, o); } headPoint(i, o) { return this.pt(i, 0.15, this.h * 0.92, o); } handPoint(i, o) { return this.pt(i, 0.4, this.h * 0.6, o); }
  update(dt) {
    for (const p of this.a) {
      if (!p.active) continue; let tx = 0, tz = 0, face = null, k = 1, cap = 1e9; const A = p.A;
      if (A) { const e = sm(p.t / 0.2) * (1 - sm((p.t - A[1] + 0.3) / 0.3)); if (A[3] || A[4]) k = 1 - e; if (A[2]) cap = lerp(12, A[2], e); } else if (p.stance === 'down') k = 0;
      if (p.go) { const dx = p.gx - p.x, dz = p.gz - p.z, d = hyp(dx, dz), r = Math.max(0, d - p.stop); if (r >= 0.04 || p.speed >= 0.35) { let v = Math.min(p.gs, Math.sqrt(14 * r), r * 6); if (p.speed > 1.2 && d > 1e-3) { const c = (dx * p.vx + dz * p.vz) / (d * p.speed), s = Math.sqrt(Math.max(0, 1 - c * c)); v = c > 0 ? Math.min(v, Math.max(1.6, Math.sqrt(13 * d / (2 * s + 0.02)))) : Math.min(v, 1.6 + (1 + c) * 2.4); } if (d > 1e-3) { tx = dx / d * v; tz = dz / d * v; } } if (p.face) face = Math.atan2(p.face.x - p.x, p.face.z - p.z); }
      tx *= k; tz *= k; const tv = hyp(tx, tz); if (tv > cap) { tx *= cap / tv; tz *= cap / tv; }
      let ex = tx - p.vx, ez = tz - p.vz, ux = Math.sin(p.facing), uz = Math.cos(p.facing); const v0 = p.speed; if (v0 > 0.4) { ux = p.vx / v0; uz = p.vz / v0; } else if (tv > 0.01) { ux = tx / tv; uz = tz / tv; }
      const al = ex * ux + ez * uz, la = -ex * uz + ez * ux, turn = tv > 0.3 && !face ? Math.max(0.3, 0.4 + 0.6 * Math.cos(Math.atan2(tx, tz) - p.facing)) : 1, up = lerp(8, 3, clamp(v0 / 8, 0, 1)) * turn, am = (al > 0 ? up : k < 1 || cap < 12 ? 13 : 10) * dt, ac = clamp(al, -am, am), lc = clamp(la, -13 * dt, 13 * dt);
      p.vx += ux * ac - uz * lc; p.vz += uz * ac + ux * lc; p.x += p.vx * dt; p.z += p.vz * dt; const v = p.speed = hyp(p.vx, p.vz);
      let want = p.facing; if (face !== null) want = face; else if (v > 0.5 || tv > 0.4) want = Math.atan2(p.vx || tx, p.vz || tz); else if (p.seen) want = Math.atan2(p.seen.x - p.x, p.seen.z - p.z); if (A) { if (p.act === 'dive' || A[4]) want = p.f0; if (p.toward && p.t < A[0]) want = Math.atan2(p.toward.x - p.x, p.toward.z - p.z); }
      p.facing = wrap(p.facing + clamp(wrap(want - p.facing), -9 * dt, 9 * dt));
      if (A) { p.t += dt * p.rate; const R = A[4]; if (R) { let i = 0; while (i < R.length - 2 && R[i + 1][0] < p.t) i++; const u = clamp((p.t - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1), K = p.act === 'dive' ? p.k : 1, rx = lerp(R[i][1], R[i + 1][1], u) * K, rz = lerp(R[i][2], R[i + 1][2], u), dx = -(rx - p.r[0]) * p.m, dz = rz - p.r[1], c = Math.cos(p.f0), n = Math.sin(p.f0); p.r[0] = rx; p.r[1] = rz; p.x += c * dx + n * dz; p.z += -n * dx + c * dz; } if (p.t >= A[1]) { if (p.up) { p.up = false; p.act = 'get-up'; p.A = ACTS['get-up']; p.t = 0; } else { p.act = p.A = null; p.busy = false; } } }
    }
  }
  dispose() {}
}
