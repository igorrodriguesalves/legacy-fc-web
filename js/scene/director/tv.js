// Câmera de transmissão: decide o enquadramento a cada quadro a partir do que o diretor está mostrando.
import { GX, BZ, GW, clamp, lerp, hyp } from './const.js';

const OZ = -3;                                   // o gramado fica em z = -3 no mundo
export class TV {
  constructor(rig, D) { this.rig = rig; this.D = D; this.mode = 'tv'; this.vx = 0; this.f = { x: 0, z: 0, h: 9 }; this.kind = ''; this.focus = null; this.t = 0; }
  /** Vista em órbita: centro no gramado, meia-largura visível hw, inclinação e distância. O campo de visão sai da área livre. */
  orbit(x, y, z, hw, hd, pitch, yaw, d) { const r = this.rig, fr = r.free(), F = Math.min(fr.w / 2 / hw, fr.h / 2 / (hd * Math.sin(pitch))) * d, fov = clamp(2 * Math.atan(r.h / 2 / F) * 180 / Math.PI, 8, 74), D = r.des; r.setOffset(); D.x = x; D.y = y; D.z = z + OZ; D.pitch = pitch; D.yaw = yaw; D.d = d; D.fov = fov; }
  /** Vista de um ponto para outro (câmera baixa, atrás do gol, arquibancada). */
  look(px, py, pz, x, y, z, hw) { const r = this.rig, fx = x - px, fy = y - py, fz = z - pz, l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1, fr = r.free(), F = Math.min(fr.w, fr.h * 1.5) / 2 / hw * l, D = r.des; r.setOffset(); let yaw = Math.atan2(-fx, -fz); yaw = r.cur.yaw + Math.atan2(Math.sin(yaw - r.cur.yaw), Math.cos(yaw - r.cur.yaw)); D.x = x; D.y = y; D.z = z + OZ; D.pitch = Math.asin(clamp(-fy / l, -1, 1)); D.yaw = yaw; D.d = l; D.fov = clamp(2 * Math.atan(r.h / 2 / F) * 180 / Math.PI, 10, 80); }
  cut() { this.rig.snap(); }

  update(dt, replay) {
    const { D, rig, f } = this, B = D.ball, C = D.cam, tall = rig.free().w / rig.free().h < 1.3, kind = replay?.on ? 'replay' : this.mode === 'tatica' ? 'tatica' : C.kind, changed = kind !== this.kind; this.t = changed ? 0 : this.t + dt; const from = this.kind; this.kind = kind;
    if (kind === 'replay') return this.replay(dt, replay, changed); let hard = from === 'replay';
    if (kind === 'tatica') { this.orbit(0, 0, 0.4, GX + 1.6, BZ + 1.2, 1.18, 0, 60); rig.rate = 3; if (hard) this.cut(); return; }
    if (kind === 'crowd') { const q = this.focus?.(C.side); if (q) { const n = [Math.sin(q.facing), Math.cos(q.facing)], w = clamp((q.width || 14) * 0.5, 7, 11), dd = 21, side = Math.abs(n[1]) > 0.7 && C.p ? clamp(C.p.x - q.x, -5, 5) : 0, qx = q.x + side; this.look(qx + n[0] * dd, 3.6, q.z + n[1] * dd, qx, Math.max(3.4, (q.y || 2) + 2.2), q.z, w); rig.rate = 3.2; if (changed) this.cut(); this.rig.des.x += Math.sin(this.t * 0.5) * 0.4; return; } }
    hard = hard || from === 'crowd'; let x = B.x, z = B.z * 0.45, hw = tall ? 7.1 : 11.5, hd = 6.4, pitch = tall ? 0.72 : 0.66, rate = 2.6; const low = (v) => (v > 2.5 ? 0.66 : 0.46);
    this.vx += ((B.owner ? B.owner.vx : clamp(B.vx, -14, 14)) - this.vx) * (1 - Math.exp(-dt * 2.2)); const dir = D.poss >= 0 ? D.dir(D.poss) : 0;
    if (kind === 'play' && !D.restart) { x = B.x + this.vx * 0.32 + dir * 1.4; if (B.fl) x = lerp(x, B.fl.x, 0.35); const near = clamp((Math.abs(B.x) - 7) / 6, 0, 1); hw = lerp(hw, tall ? 6.5 : 9.8, near); }
    else if (kind === 'box') { x = lerp(B.x, C.x + Math.sign(C.x) * 1.2, 0.6); z = lerp(B.z * 0.4, 0, 0.5); hw = tall ? 6.8 : 9.5; hd = 5.2; rate = 3.6; }
    else if (kind === 'set') { x = lerp(B.x, C.x, 0.6); z = C.z * 0.5; hw = tall ? 7.4 : 11; }
    else if (kind === 'card') { x = C.p ? C.p.x : C.x; z = C.p ? C.p.z * 0.9 : C.z * 0.9; hw = tall ? 4.4 : 7; hd = 3.6; pitch = low(z); }
    else if (kind === 'celebrate' && C.p) { x = C.p.x + C.p.vx * 0.5; z = (C.p.z + C.p.vz * 0.4) * 0.95; hw = tall ? 4.8 : 7.4; hd = 3.8; pitch = low(z); rate = 3.4; }
    else if (kind === 'lineup') { x = 0; z = -0.4; hw = tall ? 8.5 : 12.5; hd = 4.6; pitch = 0.42; rate = 1.6; }
    else if (kind === 'wide' || D.restart) { x = D.restart && kind === 'play' ? lerp(B.x, D.restart.x, 0.6) : B.x * 0.5; hw = tall ? 9.4 : 13.5; hd = 7.4; }
    const lim = Math.max(0, GX + 2.2 - hw * 0.86); x = clamp(x, -lim, lim); const k = hard ? 1 : 1 - Math.exp(-dt * rate); f.x += (x - f.x) * k; f.z += (z - f.z) * k; this.p = hard || !this.p ? pitch : lerp(this.p, pitch, 1 - Math.exp(-dt * 2)); f.h += (hw - f.h) * (hard ? 1 : 1 - Math.exp(-dt * 1.8)); const fr = rig.free(), half = f.h * fr.h / fr.w / Math.sin(this.p) * 0.86, zz = Math.min(f.z, BZ + 0.9 - half); this.orbit(f.x, kind === 'lineup' ? 0.9 : 0.4, zz, f.h, Math.min(hd * f.h / hw, 5), this.p, 0, 52); rig.rate = 4.2; if (hard) this.cut();
  }
  /** Ângulos de replay: atrás do gol, beira do campo (Canal 100) e rasteira na linha de fundo. */
  replay(dt, R, start) {
    const B = R.ball; if (start) { const d = Math.sign(this.D.goalX || 1), n = Math.floor(this.D.rand() * 3), s = R.L[0].z > 0 ? -1 : 1; this.rp = [{ x: d * (GX + 1.9), y: 3.1, z: s * (GW + 1.2), w: 3.8 }, { x: d * 9.2, y: 1.15, z: BZ + 0.9, w: 3.6 }, { x: d * (GX + 1.4), y: 1, z: s * 7.6, w: 3.5 }][n]; this.q = { x: B.x, y: 0.9, z: B.z }; this.d = d; }
    const q = this.q, p = this.rp, k = start ? 1 : 1 - Math.exp(-dt * 5), after = R.t > R.k, tx = lerp(B.x, after ? this.d * GX : B.x, 0.35), l = hyp(B.x - p.x, B.z - p.z); q.x += (tx - q.x) * k; q.y += (Math.max(0.9, B.y * 0.7) - q.y) * k; q.z += (B.z * 0.9 - q.z) * k; this.look(p.x, p.y, p.z, q.x, q.y, q.z, Math.max(p.w, l * 0.34)); this.cut();
  }
}
