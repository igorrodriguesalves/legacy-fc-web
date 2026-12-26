// Cérebro coletivo: bloco tático, pressão, cobertura, apoio, infiltração, goleiro e arbitragem.
// Só decide para onde cada um quer ir; o director.js transforma isso em ordens aos atores.
import { GX, BZ, GW, V, REAL, CIRCLE, X as FX, Z as FZ, ZG as FG, FL, XI, ZI, TM, REF, AS1, AS2, SPARE, EXTRA, clamp, hyp, dist } from './const.js';
import { BEIRA } from '../scale.js';
import { Gestures } from './gestures.js';

const BASE = { def: -10, mid: -4.5, att: 2 };       // alturas das linhas, na grade antiga (o bloco pensa na grade; home() converte para o campo)
// Distâncias de gente em volta de gente que mudam de valor na proporção real: num campo maior o bloco é mais aberto. Sem a chave, os números de sempre.
const GO = REAL ? 2.2 : 1, MK = REAL ? 2 : 1.2, FREE = REAL ? CIRCLE + 0.4 : 3.2, TRAP = REAL ? 3.2 : 1.7, COVER = REAL ? 7 : 3, G2 = REAL ? 2 : 1, RD = REAL ? 5.5 : 3, TEC = BEIRA.tecnico;
const REFK = REAL ? [0.9, 7, 0.75, 9] : [0.86, 2.6, 0.55, 3.6];   // juiz no jogo corrido: fração do x da bola, quanto fica atrás dela, fração do z, quanto fica de lado. Na real ele acompanha de 11 a 18 m (com os números da miniatura ampliados ficava a 25)

export class Brain {
  constructor(D) { this.D = D; this.b = { x: 0, z: 0 }; this.A = [{ ...BASE, w: 8, sh: 0 }, { ...BASE, w: 8, sh: 0 }]; this.line = [0, 0]; this.press = [null, null]; this.cover = [null, null]; this.trap = [null, null]; this.tick = 0; this.runT = 2; this.runner = null; this.tmp = { x: 0, z: 0 }; this.G = new Gestures(D); }
  reset() { const B = this.D.ball; this.b.x = B.x; this.b.z = B.z; this.runner = null; this.press.fill(null); this.cover.fill(null); for (let k = 0; k < 60; k++) this.anchors(0.1); }

  /** Altura e largura de cada linha, com inércia: o time anda junto, em bloco. */
  anchors(dt) {
    const D = this.D, B = D.ball, k = 1 - Math.exp(-dt * 3), q = 1 - Math.exp(-dt * 1.6); this.b.x += (B.x - this.b.x) * k; this.b.z += (B.z - this.b.z) * k;
    for (let t = 0; t < 2; t++) {
      const d = D.dir(t), bu = XI(this.b.x) * d, a = this.A[t], own = D.poss === t, X = D.tactics[t], up = { deep: -1.7, high: 1.8 }[X.line] || 0, pr = { low: -1.5, high: 1.7 }[X.pressing] || 0, m = D.mentality[t] + up * (own ? 0.5 : 1) + (own ? 0 : pr * 0.7); let def, len;
      if (own) { def = clamp(bu - 8.5 + m, -11.6, 0.5); len = clamp(16 - Math.max(0, bu) * 0.25, 11.5, 15); } else { def = clamp(bu - 7 + m * 0.7, -12.4, -2.5); len = clamp(10.5 + (bu + 12) * 0.12, 9.5, 12); }
      a.def += (def - a.def) * q; a.att += (clamp(def + len, -3.5, 12.6) - a.att) * q; a.mid = a.def + (a.att - a.def) * (own ? 0.52 : 0.46);
      a.w += ((own ? 9.3 : 6.4) - a.w) * q; a.sh += (ZI(this.b.z) * (own ? 0.14 : 0.42) - a.sh) * q;
    }
    // Linha de impedimento: penúltimo defensor (o goleiro costuma ser o último).
    for (let t = 0; t < 2; t++) { const d = D.dir(t); let a = -99, b = -99; for (const p of D.sides[1 - t]) { if (p.out) continue; const u = p.x * d; if (u > a) { b = a; a = u; } else if (u > b) b = u; } this.line[t] = Math.max(b, bu0(B, d), 0); }
  }
  home(p, o) {
    const D = this.D, s = p.slot, a = this.A[p.t], d = D.dir(p.t), own = D.poss === p.t, bu = XI(this.b.x) * d, bz = ZI(this.b.z); let u = a[s.line] + s.u * (own ? 1 : 0.5), z = s.v * d * a.w + a.sh;   // tudo na grade antiga até a última linha
    if (own && s.role === 'fb' && Math.sign(z) === Math.sign(bz) && bu > -4) u += 2.2;           // lateral passa
    if (own && s.role === 'dm') { u = Math.min(u, bu - 2.4); z = z * 0.5 + bz * 0.25; }           // volante cobre
    if (!own && s.line === 'att') u = Math.min(u, bu + 3.5);
    if (own && s.line === 'att') u = Math.min(u, XI(this.line[p.t] - 0.35));
    if (D.team10[p.t] && s.line === 'mid') z *= 0.85;
    o.x = d * FX(clamp(u + p.nx, -13.6, 13.4)); o.z = clamp(FZ(z + p.nz), -BZ + 0.7, BZ - 0.7); return o;
  }
  kickoffSpot(p, o) { const d = this.D.dir(p.t), s = p.slot, base = { gk: -15.2, def: -10.2, mid: -5.6, att: -1.6 }[s.line]; o.x = d * FX(Math.min(base + s.u * 0.7, -0.7)); o.z = FZ(clamp(s.v * d * 8.6, -9.4, 9.4)); if (this.D.restart?.team !== p.t && hyp(o.x, o.z) < FX(3.3)) { o.x = d * -FX(3.2); } return o; }

  think(dt) {
    const D = this.D; this.anchors(dt); this.tick -= dt; if (this.tick <= 0) { this.tick = 0.22; this.pickPressers(); this.pickRunner(); }
    for (const p of D.P) if (p.t < 2 && !p.out) { p.dt -= dt; if (p.task) this.follow(p); else if (D.cuts?.cur && D.cam.kind === 'shot') { p.ts = 0; p.face = null; } else if (p.dt <= 0) { p.dt = 0.14 + D.rand() * 0.2; if (p.gk) this.keeper(p); else this.player(p); } else if (p.stick) this.stick(p); }
    this.officials(dt); this.extras(dt); this.G.tick(dt);
  }
  /** Tarefa dada por uma jogada: ponto fixo ou função. */
  follow(p) { const k = p.task; if (k.fn) k.fn(p, k); p.tx = p.leaving ? k.x : clamp(k.x, -GX - 0.4, GX + 0.4); p.tz = p.leaving ? k.z : clamp(k.z, -BZ - 0.55, BZ + 0.55); p.ts = k.speed; p.face = k.face || null; p.stop = k.stop ?? 0.12; p.free = !!k.free; p.stick = null; }
  pickPressers() {
    const D = this.D, B = D.ball; for (let t = 0; t < 2; t++) {
      if (D.poss === t || D.restart || D.setPiece) { this.press[t] = this.cover[t] = this.trap[t] = null; continue; } let a = null, b = null, da = 1e9, db = 1e9; const d = D.dir(t);
      for (const p of D.sides[t]) { if (p.gk || p.out || p.task || p.lock > D.t) continue; let q = hyp(p.x - B.x, p.z - B.z) + (p.x * d > B.x * d + FL(1) ? FL(1.6) : 0) - (p === this.press[t] ? FL(0.9) : 0); if (q < da) { b = a; db = da; a = p; da = q; } else if (q < db) { b = p; db = q; } }
      this.press[t] = a; this.cover[t] = b;
      // Pressão alta: um terceiro homem fecha a saída no campo do adversário. Pressão baixa: ninguém caça a bola lá na frente.
      const P = D.tactics[t].pressing, u = B.x * d; this.trap[t] = null; if (P === 'high' && u > -FX(5)) { let c = null, dc = FL(7); for (const p of D.sides[t]) { if (p.gk || p.out || p.task || p === a || p === b || p.lock > D.t || p.slot.line === 'def') continue; const q = hyp(p.x - B.x - d * FL(2), p.z - B.z); if (q < dc) { dc = q; c = p; } } this.trap[t] = c; } else if (P === 'low' && u > FX(3)) { this.press[t] = null; this.cover[t] = a; }
    }
  }
  /** Infiltração nas costas da zaga: um atacante ou meia arranca de tempos em tempos. */
  pickRunner() {
    const D = this.D; if (D.restart || D.poss < 0) { this.runner = null; return; } this.runT -= 0.22; const r = this.runner; if (r && (r.p.t !== D.poss || r.p.task || D.t > r.end || D.ball.owner === r.p)) this.runner = null;
    if (this.runner || this.runT > 0 || !D.ball.owner) return; const t = D.poss, d = D.dir(t), L = D.sides[t].filter((p) => !p.gk && !p.out && !p.task && p !== D.ball.owner && (p.slot.line === 'att' || p.slot.role === 'wm' || p.slot.role === 'fb') && p.x * d < FX(11)); if (!L.length) return;
    const p = L[Math.floor(D.rand() * L.length)]; this.runT = (2.2 + D.rand() * 2.5) * (REAL ? 1.5 : 1); this.runner = { p, end: D.t + TM(1.7), x: d * Math.min(FX(13), Math.max(p.x * d, this.line[t]) + FL(3.6)), z: clamp(p.z * (p.slot.line === 'att' ? 0.75 : 1.02), -FZ(9.4), FZ(9.4)) }; p.dt = 0;
  }
  player(p) {
    const D = this.D, B = D.ball, o = D.o, own = D.poss === p.t, d = D.dir(p.t); p.face = null; p.stop = 0.25; p.stick = null; p.free = false; let urgent = 0;
    p.nw += 0.35; p.nx = Math.sin(p.nw * 0.7 + p.i) * 0.7; p.nz = Math.cos(p.nw * 0.53 + p.i * 2) * 0.7;
    if (D.restart?.type === 'kickoff') { this.kickoffSpot(p, o); return this.go(p, o.x, o.z, 0.6); }
    this.home(p, o); let x = o.x, z = o.z;
    if (D.restart) { if (D.restart.team !== p.t) { const dx = x - D.restart.x, dz = z - D.restart.z, l = hyp(dx, dz) || 1, m = D.restart.type === 'throw-in' ? 1.8 : FREE; if (l < m) { x += dx / l * (m - l); z += dz / l * (m - l); } } return this.go(p, x, z, 0.3); }
    if (own) {
      const r = this.runner; if (r?.p === p) { p.tx = r.x; p.tz = r.z; p.ts = V.sprint; return; }
      const c = B.owner || B.fl?.to; if (c && c !== p && !c.gk) { // apoio em triângulo dos dois mais próximos
        const q = this.rank(p, c); if (q < 2) { const a = (q ? 1 : -1) * (c.z > 0 ? -1 : 1), ux = x - c.x, uz = z - c.z, l = hyp(ux, uz), R0 = FL(4.6); if (l < FL(3.2) || l > FL(7.5)) { x = c.x + d * FL(q ? -1.6 : 2.6); z = clamp(c.z + a * R0 * 0.85, -FZ(9.6), FZ(9.6)); } urgent = 0.4; }
      }
    } else {
      if (this.press[p.t] === p) { p.stick = 'press'; return this.stick(p); }
      if (this.trap[p.t] === p) { p.stick = 'trap'; return this.stick(p); }
      if (this.cover[p.t] === p) { p.stick = 'cover'; return this.stick(p); }
      // Fecha quem está na sua zona, entre ele e o gol e um pouco dentro da linha de passe.
      let m = null, q = FL(4.6); for (const e of D.sides[1 - p.t]) { if (e.gk || e.out || e === B.owner) continue; const k = hyp(e.x - x, e.z - z); if (k < q) { q = k; m = e; } }
      if (m) { const w = p.slot.line === 'def' ? 0.55 : 0.4, gx = -d * GX, l = hyp(gx - m.x, m.z) || 1, mx = m.x + (gx - m.x) / l * MK + (B.x - m.x) * 0.06, mz = m.z - m.z / l * MK + (B.z - m.z) * 0.06; x += (mx - x) * w; z += (mz - z) * w; if (p.slot.line === 'def') x = d * Math.max(x * d, FX(this.A[p.t].def - 1.2)); }
      if (p.x * d > B.x * d + FL(2)) urgent = 1; // recomposição
    }
    this.go(p, x, z, urgent);
  }
  rank(p, c) { let n = 0; const q = dist(p, c); for (const m of this.D.sides[p.t]) if (m !== p && m !== c && !m.gk && !m.out && !m.task && dist(m, c) < q) n++; return n; }
  /** Escolhe o passo pela distância: perto anda, longe trota ou corre; pique só quando é urgente. */
  go(p, x, z, urgent = 0) {
    const sp = this.D.setPiece; if (sp && x * sp > FX(10.3) && Math.abs(z) < FG(7)) x = sp * FX(10.3);
    const l = hyp(x - p.x, z - p.z), far = hyp(this.D.ball.x - p.x, this.D.ball.z - p.z) > FL(9) && !urgent; p.tx = x; p.tz = z; p.stop = p.moving ? 0.25 : 0.8 * GO; if (l < p.stop) { p.ts = 0; p.moving = false; } else { p.moving = true; p.ts = l < 1.4 * GO ? V.walk : l < 4 * GO ? (far ? V.walk * 1.25 : V.jog) : l < 7 * GO ? (urgent ? V.fast : V.jog * 1.15) : urgent ? V.sprint * 0.94 : V.run; if (urgent >= 1 && l > 2.5 * GO) p.ts = Math.max(p.ts, V.fast); }
    p.face = l < 5 * GO ? this.D.ball : null;
  }
  stick(p) {
    const D = this.D, B = D.ball, d = D.dir(p.t), gx = -d * GX, l = hyp(gx - B.x, B.z) || 1, r = p.stick === 'press' ? 1.15 : p.stick === 'trap' ? TRAP : COVER, side = p.stick === 'cover' ? (B.z > 0 ? -1 : 1) * 1.2 * G2 : p.stick === 'trap' ? (p.z > B.z ? 1 : -1) * 2.2 * G2 : 0; const x = B.x + (gx - B.x) / l * r + (B.vx || 0) * 0.1, z = B.z - B.z / l * r + side, q = hyp(x - p.x, z - p.z);
    p.tx = x; p.tz = z; p.stop = 0.2; p.ts = q < 0.25 ? 0 : q < 1 * GO ? V.jog : q < 3 * GO ? V.run : p.stick === 'press' ? V.sprint * 0.96 : V.fast; p.face = q < 3.2 * GO ? B : null;
  }
  /** Goleiro: no arco entre a bola e o gol; adiantado quando o time ataca. */
  keeper(p) {
    const D = this.D, B = D.ball, d = D.dir(p.t), gx = -d * GX, dx = B.x - gx, dz = B.z, l = hyp(dx, dz) || 1, out = REAL ? (D.restart?.type === 'kickoff' ? 1.6 : l > FL(20) ? 13 : l > FL(11) ? 1.6 + (l - FL(11)) * 11.4 / FL(9) : 1.6) : D.restart?.type === 'kickoff' ? 0.9 : l > 20 ? 4 : l > 11 ? 0.9 + (l - 11) * 0.34 : 0.9; p.tx = gx + dx / l * out; p.tz = clamp(dz / l * out * 1.15, -(GW - 0.4), GW - 0.4); const q = hyp(p.tx - p.x, p.tz - p.z); p.stop = 0.15; p.ts = q < 0.2 ? 0 : q < 1.5 ? V.walk * 1.3 : V.jog * 1.2; p.face = B; p.free = false; p.stick = null;
  }
  /** Quem sai na substituição, treinadores, massagista: seguem a tarefa que tiverem; sem tarefa, ficam olhando o jogo. */
  extras(dt) {
    const D = this.D; for (let i = SPARE; i < D.P.length; i++) {
      const p = D.P[i]; if (p.out && !p.leaving) continue; if (p.task) { this.follow(p); continue; } p.ts = 0; p.face = D.ball; p.stop = 0.2; if (i < EXTRA || D.cuts?.cur || i > EXTRA + 1) continue;
      p.dt -= dt; if (p.dt > 0) continue; p.dt = 2.5 + D.rand() * 5; const t = p.t2 ?? i - EXTRA, own = D.poss === t, u = D.ball.x * D.dir(D.poss >= 0 ? D.poss : 0), k = D.rand(); if (D.restart || k < 0.25) { const h = i === EXTRA ? -TEC.x : TEC.x; p.tx = h + (D.rand() - 0.5) * 1.3; p.ts = V.walk; D.task(p, p.tx, -TEC.z, V.walk, { stop: 0.15, face: D.ball }); D.at(1.4, () => { if (p.task?.z === -TEC.z) p.task = null; }); } else if (u > FX(5)) D.act(p, own ? (k < 0.6 ? 'wave-on' : 'clap') : 'protest'); else D.act(p, k < 0.6 ? 'call-over' : 'wave-on');
    }
  }
  /** Onde o juiz fica no jogo corrido para a bola de agora: atrás da bola (no rumo dg do ataque), puxado para o meio, nunca a menos de RD dela. */
  refSpot(dg) { const B = this.D.ball; let x = clamp(B.x * REFK[0] - dg * REFK[1], -FX(11.5), FX(11.5)), z = clamp(B.z * REFK[2] + (x * dg > 0 ? -REFK[3] : REFK[3]), -FZ(8.5), FZ(8.5)); const dx = x - B.x, dz = z - B.z, l = hyp(dx, dz) || 1; if (l < RD) { x = B.x + dx / l * RD; z = B.z + dz / l * RD; } return { x, z }; }
  officials(dt) {
    const D = this.D, B = D.ball, r = D.P[REF]; r.dt -= dt; if (D.cuts?.cur && D.cam.kind === 'shot') { for (const i of [REF, AS1, AS2]) { const p = D.P[i]; if (p.task) this.follow(p); else p.ts = 0; } return; }
    if (r.task) this.follow(r); else if (r.dt <= 0) { r.dt = 0.25; if (D.poss !== this.rp) { this.rp = D.poss; this.rt = D.t; } if (this.rg === undefined || D.t - this.rt > 1.6 || D.restart) this.rg = D.poss >= 0 ? D.dir(D.poss) : 1; const dg = this.rg; let { x, z } = this.refSpot(dg); { const ax = x - r.x, az = z - r.z, L2 = ax * ax + az * az || 1, f = clamp(((B.x - r.x) * ax + (B.z - r.z) * az) / L2, 0, 1), cx = r.x + ax * f - B.x, cz = r.z + az * f - B.z, c = hyp(cx, cz); if (f > 0.05 && f < 0.98 && c < RD - 0.8) { const e = c > 0.05 ? [cx / c, cz / c] : [-az / Math.sqrt(L2), ax / Math.sqrt(L2)]; x = B.x + e[0] * (RD + 0.2) + ax * 0.12; z = clamp(B.z + e[1] * (RD + 0.2) + az * 0.12, -FZ(9.6), FZ(9.6)); } } /* contorna o lance em vez de passar por dentro dele */ const q = hyp(x - r.x, z - r.z); r.tx = x; r.tz = z; r.stop = 0.6 * GO; r.ts = q < 0.8 * GO ? 0 : q < 2.5 * GO ? V.jog * 0.8 : q < 6 * GO ? V.run : V.fast; r.face = q < 4 * GO ? B : null; }
    for (const [i, s] of [[AS1, 1], [AS2, -1]]) { const p = D.P[i]; if (p.task) { this.follow(p); continue; } p.dt -= dt; if (p.dt > 0) continue; p.dt = 0.18; const at = D.dir(0) === s ? 0 : 1, x = s * clamp(Math.max(this.line[at], bu0(B, s)), 0, GX); p.tx = x; p.tz = s * (BZ + 0.55); const q = Math.abs(x - p.x); p.stop = 0.25; p.ts = q < 0.3 ? 0 : q < 1.5 * GO ? V.jog : q < 4 * GO ? V.run : V.sprint * 0.95; p.face = { x: p.x + (q > 2 ? Math.sign(x - p.x) * 2 : 0), z: 0 }; }
  }
}
const bu0 = (B, d) => clamp(B.x * d, -GX, GX);
