// Física da bola: rolagem com atrito, voo com gravidade e curva, quique, rede e placas. As equações são as mesmas
// usadas para mirar, então a bola chega exatamente onde e quando a jogada pede.
import { GX, BZ, GW, GH, R, G, ROLL, REAL, OUT_X, OUT_Z, NET_T, NET_D, VA, clamp, hyp } from './const.js';

const END = REAL ? OUT_X : 18.4, SIDE = REAL ? OUT_Z : 12.1;          // placa atrás do gol e ao lado: a bola para aqui
const FREE = END - (REAL ? 0.3 : 0.2);                              // gol sem rede: até onde a bola vai
const SLOPE = REAL ? NET_D - NET_T : 0.82, SIDE_NET = REAL ? NET_D - 0.1 : 1.4, VA0 = VA(4.5); // caimento do fundo da rede, comprimento da rede lateral, chegada de um passe sem pressa

export class BallSim {
  constructor() {
    this.x = this.z = 0; this.y = R; this.vx = this.vy = this.vz = 0; this.ax = this.az = 0;
    this.owner = null; this.hold = 'foot';       // dono e onde a bola está presa: 'foot' | 'hand'
    this.fl = null;                              // voo mirado: { t, T, x, y, z, ground, to, done }
    this.dead = true; this.inNet = 0; this.stuck = 0; this.last = -1;
    this.cross = []; this.on = () => {}; this.netFree = false; this.pen = 0; this.nz = 0; this.soft = false;
  }
  get speed() { return hyp(this.vx, this.vz); }
  put(x, z, y = R) { this.x = x; this.y = y; this.z = z; this.stop(); }
  stop() { this.vx = this.vy = this.vz = this.ax = this.az = 0; this.fl = null; this.inNet = 0; this.pen = 0; this.soft = false; }
  /** Tempo que um passe rasteiro leva para cobrir L chegando com velocidade va. */
  static groundTime(L, va = VA0) { return (Math.sqrt(va * va + 2 * ROLL * L) - va) / ROLL; }
  /** Rasteira até (x, z). */
  roll(x, z, va = VA0, o = {}) {
    const dx = x - this.x, dz = z - this.z, L = Math.max(0.05, hyp(dx, dz)), v0 = Math.sqrt(va * va + 2 * ROLL * L), T = (v0 - va) / ROLL;
    this.free(); this.y = R; this.vy = 0; this.vx = dx / L * v0; this.vz = dz / L * v0; this.ax = this.az = 0;
    this.fl = { t: 0, T, x, y: R, z, ground: true, ...o }; return T;
  }
  /** Pelo alto até (x, y, z) em T segundos; curl é o desvio lateral máximo (unidades) no meio do caminho. */
  fly(x, y, z, T, o = {}) {
    const dx = x - this.x, dz = z - this.z, L = Math.max(0.05, hyp(dx, dz)), c = (o.curl || 0) * 8 / (T * T);
    this.free(); this.ax = dz / L * c; this.az = -dx / L * c;
    this.vx = dx / T - this.ax * T / 2; this.vz = dz / T - this.az * T / 2; this.vy = (y - this.y + G * T * T / 2) / T;
    this.fl = { t: 0, T, x, y, z, ground: false, ...o }; return T;
  }
  /** Acerta o fim de um voo em curso sem quebrar a curva: a bola chega em (x, y, z) daqui a T segundos. */
  retarget(x, y, z, T) { if (!this.fl || T <= 0.02) return; this.vx = (x - this.x) / T - this.ax * T / 2; this.vz = (z - this.z) / T - this.az * T / 2; this.vy = (y - this.y + G * T * T / 2) / T; Object.assign(this.fl, { t: 0, T, x, y, z, ground: false }); }
  free() { this.owner = null; this.dead = false; this.inNet = 0; this.stuck = 0; this.pen = 0; this.soft = false; }
  /** Onde a bola estará daqui a s segundos (sem quiques). */
  at(s, o) { const v = this.speed; if (this.y <= R + 0.02 && Math.abs(this.vy) < 0.5 && v > 0.01) { const t = Math.min(s, v / ROLL), L = v * t - ROLL * t * t / 2; o.x = this.x + this.vx / v * L; o.z = this.z + this.vz / v * L; } else { o.x = this.x + this.vx * s; o.z = this.z + this.vz * s; } return o; }

  step(dt) {
    if (this.owner) return;
    const f = this.fl;
    if (f && !this.stuck) { const left = f.T - f.t; f.t += dt; if (f.t >= f.T) { this.move(Math.max(0, left), true); this.x = f.x; this.y = f.y; this.z = f.z; this.fl = null; this.ax = this.az = 0; const rest = f.t - f.T; f.done?.(); if (!this.owner && !this.stuck && this.fl === null) this.move(rest); return; } }
    if (this.stuck > 0) { this.stuck -= dt; return; }
    this.move(dt);
  }
  move(dt, aimed = false) {
    if (dt <= 0) return; const px = this.x, pz = this.z, py = this.y, ground = this.y <= R + 0.01 && this.vy <= 0.01;
    if (ground) {
      const v = this.speed; this.y = R; this.vy = 0;
      if (v > 0) { const k = this.dead ? 0 : Math.max(0, v - ROLL * (Math.abs(px) > GX + 0.6 || Math.abs(pz) > BZ + 0.6 ? 3 : 1) * dt), m = (v + k) / 2 * dt; this.x += this.vx / v * m; this.z += this.vz / v * m; this.vx *= k / v; this.vz *= k / v; }
    } else {
      this.x += this.vx * dt + this.ax * dt * dt / 2; this.z += this.vz * dt + this.az * dt * dt / 2; this.y += this.vy * dt - G * dt * dt / 2;
      this.vx += this.ax * dt; this.vz += this.az * dt; this.vy -= G * dt;
      if (this.y < R && !aimed) { this.y = R; const hard = -this.vy; this.vy = hard > 1.4 ? hard * 0.52 : 0; this.vx *= 0.82; this.vz *= 0.82; this.ax = this.az = 0; if (hard > 2.4) this.on('bounce', hard); }
    }
    // Linha de fundo: gol, trave por fora ou saída.
    const s = this.x > 0 ? 1 : -1, ax = Math.abs(this.x), apx = Math.abs(px);
    if (ax > GX && apx <= GX && px * this.x > 0) {
      const k = (GX - apx) / Math.max(1e-6, ax - apx), y = py + (this.y - py) * k, z = pz + (this.z - pz) * k, goal = Math.abs(z) < GW && y < GH;
      this.cross.push({ s, y, z, goal }); if (goal) { this.inNet = s; this.on('line', s, y, z); }
    }
    if (this.inNet) this.net(dt); else this.outside(px, pz);
  }
  net(dt) {
    const s = this.inNet; if (this.netFree) { if (Math.abs(this.x) > FREE) { this.x = s * FREE; this.vx *= -0.2; } return; }
    const back = GX + NET_D - SLOPE * clamp(this.y / GH, 0, 1) - R; let hit = 0;
    const deep = this.x * s - back; this.pen = Math.max(0, deep); // rede fofa: a bola afunda, para e escorre para o chão
    if (deep > 0) { const v = this.vx * s; if (!this.soft) { this.soft = true; hit = Math.max(hit, Math.abs(v)); this.nz = this.vz / (Math.abs(v) || 1); this.vz *= 0.4; this.vy *= 0.45; } const q = (v - deep * 150 * dt) / (1 + 24 * dt); this.vx = s * Math.max(-1.1, q); if (deep > 0.5) { this.x = s * (back + 0.5); this.vx = Math.min(0, this.vx * s) * s; } } else if (deep < -0.12) this.soft = false;
    if (Math.abs(this.z) > GW - R) { this.z = Math.sign(this.z) * (GW - R); this.vz *= -0.1; }
    if (this.y > GH - R) { this.y = GH - R; this.vy = Math.min(0, this.vy); }
    if (this.x * s < GX + 0.25 && this.vx * s < 0) { this.x = s * Math.max(this.x * s, GX + 0.05); this.vx = 0; } // já entrou: não volta para o campo
    if (hit > 1.5) this.on('net', hit, s, this.z); const k = Math.exp(-dt * 2.5); this.vx *= k; this.vz *= k; this.ax = this.az = 0;
  }
  outside(px, pz) {
    if (this.dead || this.fl?.back) return; const s = Math.sign(this.x);
    // Rede pelo lado de fora.
    if (Math.abs(this.x) > GX + 0.1 && Math.abs(this.x) < GX + SIDE_NET && this.y < GH && Math.abs(this.z) < GW + R && Math.abs(pz) >= GW + R - 0.02) { this.z = Math.sign(pz) * (GW + R); this.on('net', Math.abs(this.vz), s, this.z); this.vz *= -0.18; this.vx *= 0.3; }
    if (Math.abs(this.x) > END) { this.x = s * END; this.vx *= -0.22; this.vz *= 0.5; } if (Math.abs(this.z) > SIDE) { this.z = Math.sign(this.z) * SIDE; this.vz *= -0.22; this.vx *= 0.5; }
    if (!this.isOut && Math.abs(px) <= GX + R && Math.abs(pz) <= BZ + R && (Math.abs(this.x) > GX + R || Math.abs(this.z) > BZ + R)) { this.isOut = true; this.on('out'); }
  }
}
