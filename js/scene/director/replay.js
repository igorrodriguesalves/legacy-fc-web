// Replay: guarda os últimos segundos de pose e bola e reexibe em câmera lenta de outro ângulo.
import { lerp } from './const.js';

const N = 300;                                   // de 5 s (60 quadros por segundo) a 10 s: o lance decisivo tem trechos em câmera lenta, que gastam mais quadros
export class Replay {
  constructor(actors) { this.actors = actors; this.ok = !!(actors.capture && actors.playback); this.f = []; this.i = 0; this.on = false; this.want = false; }
  reset() { this.i = 0; for (const f of this.f) f.t = -1; this.on = this.want = false; }
  record(t, B, held = false) { if (!this.ok) return; const f = this.f[this.i] || (this.f[this.i] = { t: -1, p: null, x: 0, y: 0, z: 0 }); f.p = this.actors.capture(f.p); f.t = t; f.x = B.x; f.y = B.y; f.z = B.z; f.held = held; this.i = (this.i + 1) % N; }
  /** Prepara o trecho de a até b, com o toque decisivo em k. */
  begin(a, b, k) { const L = this.f.filter((f) => f.t >= a && f.t <= b).sort((p, q) => p.t - q.t); this.want = false; this.wiped = false; if (L.length < 12) return false; this.L = L; this.t = L[0].t; this.end = L.at(-1).t; this.k = k; this.j = 0; this.on = true; this.ball = { x: L[0].x, y: L[0].y, z: L[0].z }; return true; }
  update(dt) {
    const L = this.L; this.t += dt * (this.t < this.k - 0.3 ? 0.8 : 0.36); if (this.t >= this.end) { this.on = false; return false; } while (this.j < L.length - 2 && L[this.j + 1].t < this.t) this.j++;
    const a = L[this.j], b = L[this.j + 1], u = Math.min(1, Math.max(0, (this.t - a.t) / Math.max(1e-4, b.t - a.t))); this.actors.playback(a.p, b.p, u); this.ball.x = lerp(a.x, b.x, u); this.ball.y = lerp(a.y, b.y, u); this.ball.z = lerp(a.z, b.z, u); this.ball.held = !!(a.held && b.held); return true;
  }
}
