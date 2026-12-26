// Diretor da partida: estado dos 22 jogadores, arbitragem e bola; jogo corrido, bolas paradas e execução dos lances.
// Independente de renderização: fala só com a API de Actors (9.2) e com a BallSim.
import { GX, BZ, GW, BOX_X, R, ROLL, V, REAL, EDGE_Z, X as FX, Z as FZ, ZG as FG, FL, TM, VA, VS, airT, REF, AS1, AS2, SPARE, EXTRA, COACH, COACH2, COUNT, clamp, hyp, dist, rng } from './const.js';
import { BEIRA, CAMPO } from '../scale.js';
import { BallSim } from './ballsim.js';
import { Brain } from './brain.js';
import { slotsFor, opponentFormation } from './squad.js';
import { playFor, celebrate, lineup } from './plays.js';

const CONTACT = { pass: 0.24, 'long-pass': 0.38, shot: 0.4, volley: 0.38, header: 0.38, chip: 0.28, dive: 0.38 };
const STEP = 1 / 30;
// O que muda de valor (e não só de lugar) com a proporção real. Sem a chave, os números de sempre.
const LEAD = REAL ? 0.8 : 0.45, HZ = REAL ? 2.4 : 1.4, KO = REAL ? 0.5 : 1;   // antecipação do passe (s), horizonte de previsão da bola (s), quanto vale um metro de linha de passe livre
const EXIT_Z = REAL ? BZ + 2.4 : 11.4, SUB_Z = BEIRA.troca.z, TEC = BEIRA.tecnico; // onde quem sai some, por onde entra o substituto, área técnica
const PASS0 = CAMPO.kick.pass[0], SOFT = REAL ? 10 : 4;                         // velocidade mínima de um passe rasteiro ao sair do pé; chegada de uma bola tocada para fora
const ETA = REAL ? [0.9, 0.85, 0.1] : [0.55, 0.4, 0.075];                       // tempo perdido na arrancada: [parado, o que o embalo devolve no máximo, por m/s de embalo]. Até 8,5 m/s a arrancada é mais longa
const HOLD = REAL ? 1.7 : 1, TKL = REAL ? 1.7 : 1.35;                           // quanto tempo se fica com a bola antes do passe (o marcador vem de mais longe) e de onde sai o bote
const CT = REAL ? 2.0 : 1.05, CURL = REAL ? 2.6 : 1;                       // voo do escanteio (s) e quanto a curva desvia a bola

export class Director {
  constructor({ actors, emit, seed = 1 }) {
    this.actors = actors; this.emitCue = emit || (() => {}); this.rand = rng(seed); this.t = 0; this.o = { x: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }; this.contactOf = { ...CONTACT };
    this.ball = new BallSim(); this.ball.on = (k, a, b, c) => this.ballEvent(k, a, b, c);
    this.P = Array.from({ length: COUNT }, (_, i) => ({ i, t: i < 11 ? 0 : i < 22 ? 1 : 2, gk: i === 0 || i === 11, slot: null, pid: null, x: 0, z: 0, vx: 0, vz: 0, facing: 0, speed: 0, busy: false, tx: 0, tz: 0, ts: 0, face: null, stop: 0.2, dt: 0, lock: 0, task: null, out: i >= SPARE, stance: 'play', nx: 0, nz: 0, nw: i, ax: 0, az: 0, moving: false, stick: null, free: false }));
    this.sides = [this.P.slice(0, 11), this.P.slice(11, 22)]; this.brain = new Brain(this); this.half = 1; this.mentality = [0, 0]; this.team10 = [false, false]; this.want = [0.5, 0.5]; this.held = [1, 1];
    this.timers = []; this.co = null; this.play = null; this.poss = -1; this.restart = null; this.attackT = 0; this.scene = 'play'; this.shot = null; this.cam = { kind: 'play', p: null, x: 0, z: 0 }; this.crowdSpot = () => null; this.last = {}; this.netFree = false; this.acts = null; this.lastPlay = ''; this.lateGoal = null; this.cuts = null; this.slow = 1; this.tactics = [{}, {}];
    for (const s of [0, 1]) this.shape(s, '4-4-2');
  }
  dir(t) { return ((this.half === 2) !== (t === 1)) ? -1 : 1; }
  shape(t, name) { const S = slotsFor(name); this.sides[t].forEach((p, i) => { p.slot = S[i]; }); }
  setOpponent(t, id) { this.shape(t, opponentFormation(id)); }
  emit(type, data) { this.emitCue({ type, ...data }); }
  sx() { return clamp(this.ball.x / GX, -1, 1); }

  // ---- Relógio, temporizadores e roteiros ----
  at(s, fn) { this.timers.push({ t: this.t + s, fn }); }
  run(gen, done) { this.co = { gen, w: null, done }; }
  advance() {
    for (let k = 0; k < 12; k++) {
      const c = this.co; if (!c) return; if (typeof c.w === 'number') { if (this.t < c.w - 1e-6) return; } else if (c.w && !c.w()) return;
      let r; try { r = c.gen.next(); } catch (e) { console.error('Diretor:', e); r = { done: true }; }
      if (this.co !== c) return; if (r.done) { this.co = null; c.done?.(); return; } c.w = typeof r.value === 'number' ? this.t + r.value : r.value || null; if (!r.value) return;
    }
  }
  *until(f, to = 3) { const e = this.t + to; let ok = false; yield () => (ok = !!f()) || this.t >= e; return ok; }

  // ---- Ordens ----
  act(p, name, o = {}) { if (name === 'slide' || name === 'fall' || name === 'celebrate') this.actors.halt(p.i); const r = this.actors.act(p.i, name, o) || { contact: 0.25, duration: 0.7 }; if (!o.contact) this.contactOf[name] = r.contact; if (name === 'slide' || name === 'fall' || name === 'dive' || name === 'celebrate') (this.lowT ||= {})[p.i] = this.t + 1.6; this.acts?.push({ t: this.t, i: p.i, name, o }); return r; }
  stance(p, n, o) { if (p.stance !== n || o) { p.stance = n; this.actors.setStance(p.i, n, o); } }
  task(p, x, z, speed = V.run, o = {}) { if (!p || p.out) return; p.task = { x, z, speed, ...o }; p.dt = 0; return p.task; }
  /** Adianta só os atores (sem relógio, bola nem roteiro): depois de um corte, todo mundo já entra em cena andando. */
  warm(s) { for (let k = Math.round(s * 30); k-- > 0;) { this.read(); this.brain.think(STEP); this.steer(); this.actors.update(STEP); } this.read(); }
  /** Interrompe o jogo corrido para uma cena: ninguém disputa a bola e nada do que estava agendado acontece. */
  suspend() { this.timers.length = 0; this.pending = 0; this.co = null; for (const p of this.P) { p.kicking = false; if (!p.leaving) p.task = null; } this.want2 = null; this.noChase = true; }
  /** Corte seco: a cena saltou (gente reposicionada). A câmera fica sabendo por `cam.cut` (um contador), a gravação do replay recomeça e quem observa é avisado (onCut). */
  cutMark() { this.cam.cut = (this.cam.cut || 0) + 1; this.replay?.reset?.(); this.onCut?.(this.cam.cut); }
  /** Encurta o caminho de quem tem destino: quem está a mais de 1,5 × m do destino aparece a m dele, no mesmo rumo. Devolve quantos saltaram (quem chama marca o corte). */
  shorten(m = 8, L = this.P) { let n = 0; for (const p of L) { const k = p?.task; if (!k || p.out || p.leaving || p.lock > this.t || this.ball.owner === p) continue; if (k.fn) k.fn(p, k); const dx = p.x - k.x, dz = p.z - k.z, l = hyp(dx, dz); if (!(l > m * 1.5)) continue; this.place(p, k.x + dx / l * m, k.z + dz / l * m, Math.atan2(-dx, -dz)); p.task = k; n++; } return n; }
  /** Proporção real: bola parada começa armada. Quem ainda está longe do seu lugar aparece perto dele, com corte de câmera. */
  closeUp(m, L) { if (!REAL || !this.shorten(m, L)) return false; this.cutMark(); this.warm(0.3); return true; }
  clearTasks(keep) { for (const p of this.P) if (p !== keep && !p.leaving) p.task = null; }
  eta(p, x, z, v = V.sprint) { const l = hyp(x - p.x, z - p.z); return l < 0.15 ? 0 : l / v + ETA[0] - Math.min(ETA[1], ((x - p.x) * p.vx + (z - p.z) * p.vz) / l * ETA[2]); }
  near(t, x, z, skip, gk = false) { let b = null, bd = 1e9; for (const p of this.sides[t]) { if (p.out || (p.gk && !gk) || skip?.includes(p) || p.leaving) continue; const d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; }
  gk(t) { const L = this.sides[t]; return L[0].out ? this.near(t, -this.dir(t) * GX, 0) : L[0]; }

  give(p, hold = 'foot') { const B = this.ball; if (this.actors.hold && (hold === 'hand' || p.gk)) this.actors.hold(p.i, hold === 'hand'); B.stop(); B.owner = p; B.hold = hold; B.dead = false; B.last = p.t; if (this.poss !== p.t) (this.won ||= [-9, -9])[p.t] = this.t; this.poss = p.t; this.want2 = null; p.hasT = this.t; if (p.task?.recv || p.task?.chase) p.task = null; for (const q of this.P) if (q.task?.chase) q.task = null; }
  control(p) { const s = p.speed; this.give(p); if (s < 1.6 && p.lock < this.t) { const r = this.act(p, 'control', { toward: this.ball }); p.lock = this.t + Math.min(0.25, r.duration); } }
  /** Gesto com contato: a bola só sai no instante do toque. */
  kick(p, name, o, fn) { const r = this.act(p, name, o); p.lock = this.t + (name === 'pass' ? r.contact + 0.08 : Math.min(r.duration, r.contact + 0.35)); p.kicking = true; this.pending = (this.pending || 0) + 1; this.at(r.contact, () => { this.pending--; p.kicking = false; const B = this.ball; if (B.owner && B.owner !== p) return; if (o.head) { this.emit('header', { x: this.sx() }); } else if (!o.hand) this.emit('kick', { power: o.power ?? 0.4, x: this.sx() }); B.last = p.t; this.restart = null; B.isOut = false; fn(); }); return r.contact; }
  passTo(p, x, z, o = {}) {
    const B = this.ball, L = hyp(x - B.x, z - B.z), air = o.air ?? L > FL(11), T = air ? o.T ?? airT(L) : BallSim.groundTime(L, o.va ?? VA(6)), to = o.to, name = o.name || (air ? 'long-pass' : 'pass');
    const c = this.kick(p, name, { toward: { x, z }, power: o.power ?? clamp(L / FL(18), 0.2, 0.8), hand: o.hand, head: o.head, ...(o.act || {}) }, () => {
      const f = { to, done: o.done || (() => this.arrive(to)) }, need = to && !o.fixed ? this.eta(to, x, z) * 0.97 - 0.05 : 0; let va = o.va ?? VA(6); if (!air) { const l = hyp(x - B.x, z - B.z), lo = REAL && l > 4 ? Math.max(VA(2), Math.sqrt(Math.max(0, PASS0 * PASS0 - 2 * ROLL * l))) : VA(2); /* na proporção real o passe não sai do pé abaixo de 12 m/s: se o companheiro ainda vem longe, a bola espera por ele lá */ while (va > lo && BallSim.groundTime(l, va) < need) va -= VA(0.5); B.roll(x, z, Math.max(va, REAL ? lo : va), f); } else B.fly(x, o.y ?? R, z, o.fixed ? T : clamp(need, T, T + 0.5), { ...f, curl: o.curl }); this.poss = to ? to.t : p.t; this.pass = { a: p, b: to, t: this.t, x, z };
    });
    if (to && !o.keepTask) { const l = hyp(x - to.x, z - to.z), need = l / Math.max(0.2, c + T - 0.12); this.task(to, x, z, clamp(need * 1.25, V.jog, V.sprint), { recv: true, face: l < 2.5 ? B : null, stop: 0.15 }); }
    return c + T;
  }
  arrive(p) { const B = this.ball; if (p && !p.out && hyp(p.x - B.x, p.z - B.z) < 1.15) this.control(p); else { this.want2 = p; B.vx *= 0.45; B.vz *= 0.45; } }
  tackle(k, o) {
    const B = this.ball, r = this.act(k, 'tackle', { toward: { x: B.x, z: B.z } }); k.lock = this.t + r.contact + 0.1; this.pending = (this.pending || 0) + 1;
    this.at(r.contact, () => { this.pending--; if (B.owner !== o || o.kicking) return; this.emit('tackle', { x: this.sx() }); const a = Math.atan2(k.x - o.x, k.z - o.z) + (this.rand() - 0.5) * 1.6; B.last = k.t; B.roll(clamp(B.x + Math.sin(a) * 1.5, -FX(15.3), FX(15.3)), clamp(B.z + Math.cos(a) * 1.5, -FZ(9.9), FZ(9.9)), VA(1), { to: k, done: () => this.arrive(k) }); o.lock = this.t + 0.45; this.actors.halt(o.i); this.poss = k.t; this.task(k, B.fl.x, B.fl.z, V.fast, { recv: true }); });
  }
  /** Adversário que consegue cortar a linha do passe. */
  cutter(t, x, z, air, va = VA(6), lead = 0.18) {
    const B = this.ball, L = hyp(x - B.x, z - B.z), v0 = Math.sqrt(va * va + 2 * ROLL * L); let best = null, bm = 0;
    for (const k of this.sides[t]) { if (k.gk || k.out || k.leaving || k.lock > this.t + 0.1) continue; for (let f = air ? 1 : 0.4; f <= 1.001; f += 0.15) { const xx = B.x + (x - B.x) * f, zz = B.z + (z - B.z) * f, vf = Math.sqrt(Math.max(1, v0 * v0 - 2 * ROLL * L * f)), tb = lead + (air ? airT(L) : (v0 - vf) / ROLL), m = tb - Math.max(0, hyp(k.x - xx, k.z - zz) - 0.35) / V.sprint - 0.22 + (1 - f) * 0.1; if (m > bm) { bm = m; best = { k, x: xx, z: zz, va: vf }; } } }
    return best;
  }

  // ---- Jogo corrido ----
  *live() {
    for (;;) {
      if (this.restart) { yield* this.takeRestart(); continue; } const o = this.ball.owner;
      if (!o) { yield* this.until(() => this.ball.owner || this.restart, TM(6)); if (!this.ball.owner && !this.restart && !this.ball.fl) { this.ball.inNet = 0; this.ball.dead = false; if (Math.abs(this.ball.x) > GX || Math.abs(this.ball.z) > BZ) this.goOut(); } continue; } if (this.pending) { yield () => !this.pending; continue; }
      yield* this.carry(o); yield 0.05;
    }
  }
  lossChance(t) { const tot = this.held[0] + this.held[1], share = this.held[t] / tot; return clamp(0.2 + (share - this.want[t]) * 2.6, 0.03, 0.85); }
  pressure(o) { let b = 9, k = null; for (const e of this.sides[1 - o.t]) if (!e.out && !e.gk) { const d = dist(e, o); if (d < b) { b = d; k = e; } } return [b, k]; }
  *carry(o) {
    const r = this.rand, d = this.dir(o.t), X = this.tactics[o.t], end = this.t + (o.gk ? 0.8 : (0.35 + r() * 1.1) * HOLD * ({ slow: 1.45, fast: 0.65 }[X.tempo] || 1) * (X.style === 'possession' ? 0.75 : 1)), lose = r() < this.lossChance(o.t);
    while (this.ball.owner === o) {
      const [q, k] = this.pressure(o); if (lose && q < TKL && k.lock < this.t && this.t - o.hasT > 0.45 && !o.gk) { o.task = null; this.tackle(k, o); yield () => !this.pending; return; }
      if (this.t > end || (q < 1.3 && this.t - o.hasT > 0.3 && r() < 0.5)) { if (this.pickPass(o, lose)) { yield () => !this.pending; return; } }
      let tx = o.x + d * 2.4, tz = o.z + (r() - 0.5) * 1.2; if (k && q < 3.4 && (k.x - o.x) * d > -0.5) { tz += (o.z > k.z ? 1 : -1) * 2; tx = o.x + d * (q < 2 ? 0.3 : 1.5); } if (o.x * d > FX(11.4)) { tx = o.x - d * 1.6; tz = o.z + (o.z > 0 ? 1 : -1) * 1.5; } if (!o.gk) this.task(o, clamp(tx, -FX(13.5), FX(13.5)), clamp(tz, -FZ(9.7), FZ(9.7)), q < 2.2 ? V.jog * 1.25 : V.jog); yield 0.18;
    }
  }
  pickPass(o, lose) {
    const r = this.rand, d = this.dir(o.t), deep = o.x * d > FX(9), k1 = 1 / FL(1), st = this.tactics[o.t].style, far = st === 'direct' ? 0.06 : st === 'possession' ? 0.36 : 0.22, fw = st === 'direct' || (st === 'counter' && this.t - (this.won?.[o.t] || -9) < 5) ? 0.42 : st === 'possession' ? 0.1 : 0.22; let best = null, bs = -1e9;
    for (const m of this.sides[o.t]) {
      if (m === o || m.out || m.leaving || m.lock > this.t + 0.3) continue; const l = dist(o, m); if (l < FL(2.4) || l > FL(17) || (m.gk && (l > FL(11) || o.x * d > -FX(4)))) continue; const lead = LEAD, x = clamp(m.x + m.vx * lead, -FX(14.6), FX(14.6)), z = clamp(m.z + m.vz * lead, -FZ(9.9), FZ(9.9));
      let open = 9; const dx = x - o.x, dz = z - o.z, L2 = dx * dx + dz * dz || 1; for (const e of this.sides[1 - o.t]) { if (e.out || e.gk) continue; const f = clamp(((e.x - o.x) * dx + (e.z - o.z) * dz) / L2, 0.1, 1); open = Math.min(open, hyp(e.x - o.x - dx * f, e.z - o.z - dz * f)); }
      open *= KO; const run = this.brain.runner?.p === m, prog = dx * d * k1, s = Math.min(open, 2.4) * 1.5 - Math.abs(l * k1 - (st === 'direct' ? 9.5 : 6)) * far + clamp(prog, -5, 6) * (deep ? -0.18 : fw) + (run && !deep ? 2.6 : 0) + (m === this.lastFrom ? -1.4 : 0) - (m.gk ? 1.5 : 0) + r() * 2.2; if (s > bs) { bs = s; best = { m, x, z, l, open }; }
    }
    if (!best) return false; const { m, l, open } = best, air = l > FL(11.5) || (open < 0.7 && l > FL(7.5)); let { x, z } = best; this.lastFrom = o; o.task = null;
    if (lose && Math.abs(o.z) > FZ(5) && r() < 0.3) { const s = Math.sign(o.z); this.passTo(o, clamp(o.x + d * FL(2.5 + r() * 3), -FX(14), FX(14)), s * (BZ + 1.2), { air: false, va: SOFT, done: () => {} }); return true; }
    if (lose && deep && r() < 0.45) { const oz = clamp(-o.z * 0.5, -FZ(6), FZ(6)) + (Math.abs(o.z) < FZ(5) ? FZ(5) * (Math.sign(o.z) || 1) : 0); this.passTo(o, d * (GX + 1.6), oz, { air: true, y: 3, T: REAL ? airT(hyp(d * (GX + 1.6) - o.x, oz - o.z)) * 0.85 : 1, done: () => {} }); return true; }
    if (lose) { const c = this.cutter(1 - o.t, x, z, air); if (c) { this.passTo(o, c.x, c.z, { to: c.k, air, va: c.va }); return true; }
      if (r() < 0.55 && Math.abs(o.z) > FZ(4)) { const s = Math.sign(o.z); z = s * (BZ + 1.2); x = clamp(o.x + d * FL(3 + r() * 3), -FX(14), FX(14)); this.passTo(o, x, z, { air: false, va: SOFT, done: () => {} }); return true; } }
    if (m === this.brain.runner?.p) { x = clamp(m.x + d * FL(2.4), -FX(14.2), FX(14.2)); z = clamp(m.z + m.vz * 0.4, -FZ(9.8), FZ(9.8)); } this.passTo(o, x, z, { to: m, air }); return true;
  }
  chase() {
    const B = this.ball; if (B.owner || B.fl || B.dead || B.inNet || this.restart || this.noChase || B.isOut) return; const L = this.want2 ? [this.want2] : null, o = this.o;
    for (let t = 0; t < 2; t++) {
      let p = null, bt = 1e9; for (const q of L || this.sides[t]) { if (q.t !== t || q.out || q.leaving || (q.gk && Math.abs(B.x) < FX(11.5)) || q.lock > this.t + 0.2) continue; let e = this.eta(q, B.x, B.z); B.at(Math.min(e, HZ), o); e = this.eta(q, o.x, o.z); if (q.task?.chase) e -= 0.2; if (e < bt) { bt = e; p = q; } }
      if (!p) continue; for (const q of this.sides[t]) if (q !== p && q.task?.chase) q.task = null; B.at(Math.min(bt * 0.9, HZ), o); const x = clamp(o.x, -FX(15.8), FX(15.8)), z = clamp(o.z, -FZ(10.4), FZ(10.4)); if (p.task?.chase) { p.task.x = x; p.task.z = z; } else if (!p.task || p.task.recv || p === this.want2) this.task(p, x, z, V.sprint, { chase: true, stop: 0.05 });
      if (B.y < 1 && hyp(p.x - B.x, p.z - B.z) < 0.75 && p.lock < this.t) { p.task = null; this.control(p); return; }
    }
  }

  // ---- Bola parada ----
  ballEvent(k, a, b, c) {
    if (k === 'bounce') this.emit('bounce', { x: this.sx(), power: clamp(a / 8, 0, 1) }); else if (k === 'net') { this.onNet?.(a, b, c); this.emit('net', { x: this.sx(), power: clamp(a / VS(18), 0, 1) }); } else if (k === 'line') { this.scored = { s: a, y: b, z: c, t: this.t }; this.onLine?.(a, b, c); } else if (k === 'out' && !this.restart && !this.scored) this.goOut();
  }
  goOut() {
    const B = this.ball, last = B.last, zz = Math.sign(B.z) || 1; this.want2 = null; for (const p of this.P) if (p.task?.chase || p.task?.recv) p.task = null;
    if (Math.abs(B.x) > GX) { const s = Math.sign(B.x), def = this.dir(0) === s ? 1 : 0; if (last === def) this.setRestart('corner', 1 - def, s * (GX - 0.25), zz * (BZ - 0.25)); else this.setRestart('goal-kick', def, s * FX(14.2), zz * (REAL ? 5.5 : 1.7)); } else this.setRestart('throw-in', last === 0 ? 1 : 0, clamp(B.x, -FX(14.5), FX(14.5)), zz * (BZ + 0.25));
  }
  setRestart(type, team, x, z) { this.restart = { type, team, x, z, t: this.t }; this.poss = team; this.want2 = null; this.brain.runner = null; }
  /** Gandula: a bola volta rolando ou pelo alto até a marca. */
  returnBall(x, z, y = R, slow = 1) { const B = this.ball, l = hyp(x - B.x, z - B.z); if (l < 0.12 && Math.abs(B.y - y) < 0.1) { B.put(x, z, y); B.dead = true; return 0; } const T = clamp(Math.max(l / (REAL ? 17 : 11), B.y / 8), 0.25, REAL ? 2.6 : 1.5) * slow; B.isOut = true; B.owner = null; B.fly(x, y, z, T, { back: true, done: () => { B.put(x, z, y); B.dead = true; B.isOut = false; } }); return T; }
  *takeRestart(o = {}) {
    const K = this.restart, B = this.ball, t = K.team, d = this.dir(t), r = this.rand, q = !!o.quick, spot = { x: K.x, z: K.z }; let taker, to = o.to || null;
    const lose = o.loseTo !== undefined, deliver = (p, m, x, z, a) => { if (lose) { const c = this.cutter(o.loseTo, x, z, a.air); if (c) { m = c.k; x = c.x; z = c.z; a = { ...a, va: c.va }; } } this.passTo(p, x, z, { ...a, to: m }); };
    if (K.type === 'keeper') { taker = B.owner || this.gk(t); this.stance(taker, 'keeper'); this.task(taker, -d * FX(13.2), clamp(taker.z, -FG(3), FG(3)), V.jog); yield q ? 0.45 : 1.3; if (B.owner !== taker) return; taker.task = null; const m = to || this.freeMate(t, taker, FL(5), FL(12)), long = !to && r() < 0.35 && !lose; if (long) { const f = this.near(t, d * FX(3), FZ(r() * 8 - 4), [taker]); deliver(taker, f, clamp(f.x, -FX(10), FX(10)), f.z, { air: true, name: 'punt', power: 0.9 }); } else deliver(taker, m, m.x + m.vx * 0.3, m.z + m.vz * 0.3, { air: false, name: 'roll-out', hand: true }); yield () => !this.pending; return; }
    if (K.type === 'throw-in') {
      const s = Math.sign(K.z); taker = this.near(t, K.x, K.z); if (!q) yield 0.35; this.task(taker, K.x, s * (BZ + 0.5), V.sprint, { face: { x: K.x, z: 0 } }); yield* this.until(() => hyp(taker.x - K.x, taker.z - s * (BZ + 0.5)) < 0.45, TM(q ? 2 : 3.2)); this.returnBall(taker.x, taker.z - s * 0.2, 1.4); yield* this.until(() => !B.fl, TM(1.6)); this.give(taker, 'hand'); this.stance(taker, 'play'); yield q ? 0.15 : 0.5; const m = to || this.freeMate(t, taker, FL(2.6), REAL ? 17 : 8); if (B.owner !== taker) return; const x = clamp(m.x + m.vx * 0.3, -FX(14.5), FX(14.5)), z = clamp(m.z, -FZ(9.6), FZ(9.6)); deliver(taker, m, x, z, { air: true, T: REAL ? 0.45 + hyp(x - taker.x, z - taker.z) * 0.06 : 0.62, name: 'throw-in', hand: true }); yield () => !this.pending; taker.task = null; return;
    }
    if (K.type === 'goal-kick') {
      taker = this.gk(t); this.task(taker, K.x - d * 0.75, K.z, V.run * (q ? 1.3 : 1), { face: { x: 0, z: 0 } }); if (!q) yield 0.4; if (B.owner !== taker) this.returnBall(K.x, K.z); yield* this.until(() => !B.fl && hyp(taker.x - K.x, taker.z - K.z) < 1.05, TM(q ? 2.2 : 4)); this.give(taker); yield q ? 0.05 : 0.7; const short = to || (!lose && r() < 0.45), m = to || (short ? this.freeMate(t, taker, FL(4), FL(9)) : this.near(t, d * FX(1 + r() * 4), FZ(r() * 12 - 6), [taker])); taker.task = null; if (short) deliver(taker, m, m.x, m.z, { air: false }); else deliver(taker, m, clamp(m.x, -FX(9), FX(9)), m.z, { air: true, power: 0.85 }); yield () => !this.pending; return;
    }
    if (K.type === 'corner' && !q) { taker = yield* this.cornerSetup(q); const m = this.near(1 - t, d * FX(13), 0), x = d * FX(12.6 + r()), z = FG(r() * 3 - 1.5); this.passTo(taker, x, z, { air: true, y: 1.85, T: CT, to: m, curl: -Math.sign(K.z) * d * 0.7 * CURL, done: () => {} }); const c = this.contactOf['long-pass'] + CT; this.at(Math.max(0, c - this.contactOf.header), () => { if (m.out) return; const hx = REAL ? d * (BOX_X - 5 - r() * 9) : d * (3 + r() * 4); this.passTo(m, hx, clamp(z + FZ((r() - 0.5) * (REAL ? 9 : 14)), -FZ(8), FZ(8)), { air: true, T: REAL ? 1.35 : 0.85, name: 'header', head: true, to: this.near(r() < 0.5 ? t : 1 - t, REAL ? hx : d * 5, 0, [m]) }); }); yield c + 0.2; this.clearTasks(); return; }
    if (K.type === 'kickoff') {
      const L = this.sides[t].filter((p) => !p.out && !p.gk).sort((a, b) => Math.abs(a.x) + (a.slot.line === 'att' ? -FL(8) : 0) - Math.abs(b.x) - (b.slot.line === 'att' ? -FL(8) : 0)); taker = L[0]; const mate = L[1] || L[0]; for (const p of this.P) if (p.t < 2 && !p.out && !p.leaving && p !== taker && p !== mate) { const s = this.brain.kickoffSpot(p, {}); this.task(p, s.x, s.z, o.rush ? V.fast : V.run, { stop: 0.5 }); }
      if (hyp(B.x, B.z) > 0.15 || B.owner) this.returnBall(0, 0); this.task(taker, -d * 0.55, 0.05, V.fast, { face: { x: 0, z: 0 } }); this.task(mate, -d * 1.5, 2.6, V.fast, { face: { x: 0, z: 0 } }); const r2 = this.P[REF]; r2.task = null; this.task(r2, -d * 0.5, -3.6, V.run, { face: { x: 0, z: 0 } }); this.closeUp(7);
      const ok = () => !B.fl && hyp(taker.x, taker.z) < 1 && this.P.every((p) => p.t > 1 || p.out || p.leaving || p.x * this.dir(p.t) < 0.6); yield* this.until(ok, TM(q ? 2 : 5)); if (K.whistle || !q) { this.act(r2, 'whistle'); this.emit('whistle', { kind: 'start' }); this.emit('kickoff', {}); this.onCrowd?.('kickoff'); yield 0.25; } r2.task = null; this.give(taker); this.clearTasks(taker); taker.task = null; const m = to || this.near(t, -d * FX(4), 1, [taker]); deliver(taker, m, m.x, m.z, { air: false }); yield () => !this.pending; return;
    }
    // Falta (ou escanteio curto, com pressa): toque e segue o jogo.
    taker = this.near(t, K.x, K.z); this.task(taker, K.x - d * 0.55, K.z, V.fast, { face: { x: K.x + d * 3, z: K.z } }); if (hyp(B.x - K.x, B.z - K.z) > 0.12) this.returnBall(K.x, K.z); yield* this.until(() => !B.fl && hyp(taker.x - K.x, taker.z - K.z) < 0.95, TM(q ? 1.8 : 3)); if (!q) yield 0.7; this.give(taker); taker.task = null; yield 0.05; const m = to || this.freeMate(t, taker, FL(3), FL(9)); deliver(taker, m, m.x + m.vx * 0.3, m.z + m.vz * 0.3, { air: false }); yield () => !this.pending;
  }
  freeMate(t, o, lo, hi) { let b = null, bs = -1e9; for (const m of this.sides[t]) { if (m === o || m.out || m.gk || m.leaving) continue; const l = dist(m, o); let op = FL(6); for (const e of this.sides[1 - t]) if (!e.out) op = Math.min(op, dist(e, m)); const s = Math.min(op * KO, 4) - (l < lo ? lo - l : l > hi ? l - hi : 0) * 1.4 / FL(1) + this.rand(); if (s > bs) { bs = s; b = m; } } return b; }
  *cornerSetup(q, hero) {
    const K = this.restart, t = K.team, d = this.dir(t), s = Math.sign(K.z), B = this.ball, taker = this.near(t, K.x, K.z, [hero]); this.task(taker, K.x + d * 0.35, K.z + s * 0.45, V.sprint, { face: { x: d * FX(12), z: 0 } }); this.returnBall(K.x, K.z);
    const A = this.sides[t].filter((p) => p !== taker && !p.out && !p.gk && !p.leaving).sort((a, b) => b.x * d - a.x * d), D = this.sides[1 - t].filter((p) => !p.out && !p.gk && !p.leaving).sort((a, b) => b.x * d - a.x * d), AS = [[11.4, -1.6], [12.2, 1.6], [11, 3.4], [10.6, -3.6], [9.6, 0.4], [7.2, 3.5]], DS = [[14.8, s * -1.9], [14.6, s * 2], [13.4, -0.6], [13, 2.6], [12.4, -2.8], [12, 0.8], [9, 2]];
    if (hero) { const i = A.indexOf(hero); if (i > 0) { A.splice(i, 1); A.unshift(hero); } else if (i < 0) A.unshift(hero); } A.slice(0, 6).forEach((p, i) => this.task(p, d * FX(AS[i][0]), s * FG(AS[i][1]), V.fast, { face: B })); D.slice(0, 7).forEach((p, i) => this.task(p, d * FX(DS[i][0]), FG(DS[i][1]), V.fast, { face: B })); this.closeUp(6, [taker, ...A.slice(0, 6), ...D.slice(0, 7)]);
    yield* this.until(() => !B.fl && hyp(taker.x - K.x, taker.z - K.z) < 1.1 && (!hero || hyp(hero.x - d * FX(AS[0][0]), hero.z - s * FG(AS[0][1])) < 1.5), TM(q ? 3 : 4.2)); if (!q) yield 0.5; this.give(taker); taker.task = null; return taker;
  }

  // ---- Lances narrados ----
  start(ev, hero, done) {
    this.abort(); const e = { ev, t: ev.side === 'away' ? 1 : 0, hero, done, t0: this.t }; this.play = e; this.lastPlay = `${ev.type}/${ev.kind || ''}`; this.scored = null; this.ball.cross.length = 0; this.shot = null; const self = this;
    this.run((function* () { if (self.pending) yield () => !self.pending; yield* playFor(self, e); })(), () => this.endPlay());
  }
  endPlay() { const e = this.play; if (!e) return; this.play = null; this.settle(); e.done?.(); if (!this.play && !this.co && !this.over) this.resume(); }
  /** Encerra já, sem saltos: todos seguem de onde estão. */
  abort() { const e = this.play; this.cuts?.close(); this.timers.length = 0; this.pending = 0; for (const p of this.P) p.kicking = false; this.co = null; if (!e) return; if (!e.settled) this.forceResult(e); this.play = null; this.settle(); e.done?.(); }
  forceResult(e) { const { ev, t } = e, B = this.ball; if (/^goal-off/.test(ev.kind || '')) { this.scored = null; if (e.annulled || B.inNet) { this.restart = null; this.setRestart('free-kick', 1 - t, this.dir(t) * FX(12.4), -FG(1.6)); } } else if (ev.type === 'goal') { this.scored = { s: this.dir(t) }; } else if (ev.type === 'red' && e.hero) this.sendOff(e.hero); else if (ev.type === 'injury' && e.hero && !e.hero.leaving) this.sendOff(e.hero, V.limp * 1.3); if (B.inNet && ev.type !== 'goal') B.inNet = 0; if (B.stuck) B.stuck = 0; if (['foul', 'yellow', 'red', 'injury'].includes(ev.type) && !this.restart) this.setRestart('free-kick', ev.type === 'injury' ? t : 1 - t, clamp(B.x, -FX(10), FX(10)), clamp(B.z, -FZ(9), FZ(9))); }
  settle() { if (this.over) return; this.noChase = false; this.setPiece = 0; this.clearTasks(); this.scene = 'play'; this.cam.kind = 'play'; this.cam.p = null; for (const p of this.P) if (!p.leaving) this.stance(p, p.gk ? 'keeper' : 'play'); if (this.scored) { const loser = this.dir(0) === this.scored.s ? 1 : 0; if (this.restart?.type !== 'kickoff') this.setRestart('kickoff', loser, 0, 0); this.scored = null; } if (!this.ball.owner && !this.restart && this.ball.isOut) this.goOut(); this.ball.stuck = 0; if (!this.ball.owner && !this.ball.fl && !this.restart && !this.ball.isOut) this.ball.dead = false; }
  resume() { this.veil(false); this.run(this.live()); }
  idle() { this.co = null; }
  /** Começo da partida: perfilados, ou já em posição (retomada, 2º tempo). */
  begin(half = 1, lined = false) {
    this.abort(); this.half = half; this.over = null; this.restart = null; this.scored = null; this.held = [1, 1]; for (const p of this.P) { if (p.exit && p.leaving) { const f = p.exit; p.exit = null; f(); } p.leaving = false; p.exit = null; p.task = null; p.lock = 0; p.stance = ''; this.actors.setActive(p.i, !p.out); } this.veiled = false;
    if (lined) { this.lineup(); if (REAL) this.curtain(); return; } this.setRestart('kickoff', half === 2 ? 1 : 0, 0, 0); this.restart.whistle = true; this.kickPositions(); this.resume();
  }
  /** Antes da primeira cena (proporção real): o estádio visto do alto, com o gramado ainda vazio. Sem isto o primeiro quadro pegava os 22 no ponto em
   *  que nascem, amontoados no meio do campo. Quem não tem a entrada (cenas desligadas, 4×) já vê os times perfilados. */
  curtain() { this.advance(); if (!this.cuts?.want('entrance')) return; this.veil(true); this.cam.kind = 'aerial'; this.cam.side = 0; this.co = null; }
  /** Esconde (true) ou devolve os 22 e o trio. Qualquer lance ou cena devolve. */
  veil(on) { if (!!this.veiled === on) return; this.veiled = on; for (const p of this.P) if (p.i <= AS2 && !p.out) this.actors.setActive(p.i, !on); }
  kickPositions(spread = 0) { const B = this.ball; B.put(0, 0); B.dead = true; B.isOut = false; for (const p of this.P) { if (p.out || p.leaving) continue; if (p.i > AS2) { if (p.i === COACH || p.i === COACH2) this.coach(p); continue; } if (p.t === 2) { const s = p.i === AS1 ? 1 : -1; if (p.i === REF) this.place(p, -1, -3.6, 0); else this.place(p, s * FX(3), s * (BZ + 0.55), s > 0 ? Math.PI : 0); this.stance(p, 'play'); continue; } const o = this.brain.kickoffSpot(p, {}), d = this.dir(p.t); this.place(p, clamp(o.x + (this.rand() - 0.5) * spread, -FX(15.4), FX(15.4)) + (spread && !p.gk ? d * this.rand() * spread * (o.x * d < -FX(3) ? 1 : 0) : 0), clamp(o.z + (this.rand() - 0.5) * spread, -FZ(10), FZ(10)), d > 0 ? Math.PI / 2 : -Math.PI / 2); this.stance(p, p.gk ? 'keeper' : 'play'); } this.brain.reset(); }
  /** Treinador na área técnica, entre os bancos. */
  coach(p) { this.place(p, p.i === COACH ? -TEC.x : TEC.x, -TEC.z, 0); this.stance(p, 'play'); p.tx = p.x; p.tz = p.z; p.ts = 0; }
  lineup() { this.abort(); this.run(lineup(this), () => { this.settle(); this.resume(); }); }
  celebrate(p) { return celebrate(this, p); }

  /** Sai de campo andando pela lateral mais próxima. */
  sendOff(p, speed = V.walk * 1.35) { if (!p || p.out || p.leaving) return; p.leaving = true; if (this.ball.owner === p) { this.ball.owner = null; this.ball.roll(this.ball.x + 0.5, this.ball.z, 0.4); } const s = p.z > 0 && Math.abs(p.z) > FZ(3) ? 1 : -1; this.stance(p, 'play'); this.task(p, clamp(p.x * 0.8, -FX(12), FX(12)), s * EDGE_Z, speed, { free: false, stop: 0.2 }); p.exit = () => { p.out = true; p.leaving = false; p.task = null; this.actors.setActive(p.i, false); this.team10[p.t] = true; }; }
  /** Substituição: quem sai vira um figurante que caminha para fora; quem entra vem correndo da lateral. */
  replace(p, pid) {
    const from = p.out ? null : { x: p.x, z: p.z, f: p.facing }; p.pid = pid; const sp = this.P.slice(SPARE, EXTRA).find((q) => q.out); let look = null;
    if (from && sp) { look = sp; sp.out = false; sp.t = 2; this.actors.setActive(sp.i, true); this.actors.place(sp.i, from.x, from.z, from.f); sp.x = from.x; sp.z = from.z; sp.leaving = true; sp.task = { x: clamp(from.x * 0.7, -FX(10), FX(10)), z: -EDGE_Z, speed: V.jog }; sp.exit = () => { sp.out = true; sp.leaving = false; sp.task = null; this.actors.setActive(sp.i, false); }; }
    if (this.ball.owner === p) { this.ball.owner = null; this.ball.roll(this.ball.x + 0.4, this.ball.z, 0.3); }
    p.leaving = false; p.out = false; p.exit = null; p.task = null; p.lock = 0; this.actors.setActive(p.i, true); if (!from || sp) { const x = clamp((from?.x || 0) * 0.4, -FX(5), FX(5)); this.actors.place(p.i, x, -SUB_Z, 0); p.x = x; p.z = -SUB_Z; } this.team10[p.t] = this.sides[p.t].some((q) => q.out); return look;
  }

  // ---- Quadro ----
  place(p, x, z, f = 0) { this.actors.place(p.i, x, z, f); p.x = x; p.z = z; p.vx = p.vz = p.speed = 0; p.facing = f; p.task = null; p.lock = 0; p.dt = 0; }
  /** A bola está presa: na mão de alguém (juiz, goleiro, gandula, lateral) ou morta na marca. Matada, chapéu e embaixada usam a altura da mão, mas ali ela está solta. */
  get ballHeld() { const B = this.ball; return B.owner ? B.hold === 'hand' && this.brain.G?.up !== B.owner : B.dead && !B.fl; }
  update(dt) { if (dt <= 0) return; const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)); for (let k = 0; k < n; k++) this.step(dt / n); }
  read() { for (const p of this.P) { if (p.out && !p.leaving) continue; const g = this.actors.get(p.i); p.x = g.x; p.z = g.z; p.vx = g.vx; p.vz = g.vz; p.facing = g.facing; p.speed = g.speed; p.busy = g.busy; } }
  step(dt) {
    this.t += dt; const A = this.actors, B = this.ball; this.read(); for (const p of this.P) if (p.exit && Math.abs(p.z) > EXIT_Z && !(p.out && !p.leaving)) { const f = p.exit; p.exit = null; f(); }
    if (this.timers.length) { const L = this.timers; for (let i = 0; i < L.length; i++) if (L[i].t <= this.t + 1e-6) { const f = L[i].fn; L.splice(i--, 1); f(); if (this.timers !== L) break; } }
    this.advance(); this.brain.think(dt); this.chase(); this.steer(); A.update(dt);
    if (B.owner) { const p = B.owner, own = B.hold === 'hand' ? null : A.ballPoint?.(p.i, this.v), v = own || (B.hold === 'hand' ? A.handPoint(p.i, this.v) : A.footPoint(p.i, this.v)), /* own: o gesto (matada, chapéu, embaixada) tem caminho próprio para a bola, com altura */ px = B.x, pz = B.z, far = hyp(v.x - px, v.z - pz), k = Math.min(1 - Math.exp(-dt * (B.hold === 'hand' ? 22 : 16)), (14 + p.speed) * dt / (far || 1)); B.x += (v.x - B.x) * k; B.z += (v.z - B.z) * k; B.y += ((B.hold === 'hand' ? v.y : own ? Math.max(R, v.y) : R) - B.y) * k; B.vx = (B.x - px) / dt; B.vz = (B.z - pz) / dt; B.vy = 0; if (!p.gk && B.hold !== 'hand') { this.stance(p, 'dribble'); this.carrier = p; } if (!this.restart && !this.play && !this.cuts?.cur) this.held[p.t] += dt; const u = B.x * this.dir(p.t); if (u > FX(6) && !this.cuts?.cur && this.t > this.attackT) { this.attackT = this.t + 1.05; this.emit('attack', { side: p.t ? 'away' : 'home', danger: clamp((u - FX(5)) / FL(9), 0, 1), x: this.sx() }); } } else B.step(dt);
    if (this.carrier && B.owner !== this.carrier) { if (this.carrier.stance === 'dribble') this.stance(this.carrier, 'play'); this.carrier = null; }
    this.onStep?.(dt);
  }
  /** Passa a intenção aos atores, desviando de quem está no caminho. */
  steer() {
    const P = this.P, D0 = 0.95; for (const p of P) p.ax = p.az = 0;
    for (let i = 0; i < 23; i++) { const p = P[i]; if (p.out && !p.leaving) continue; const px = p.x + p.vx * 0.18, pz = p.z + p.vz * 0.18; for (let j = i + 1; j < 23; j++) { const q = P[j]; if (q.out && !q.leaving) continue; const dx = px - q.x - q.vx * 0.18, dz = pz - q.z - q.vz * 0.18, l2 = dx * dx + dz * dz; const D1 = Math.abs(px) > FX(9.5) && p.t !== q.t && p !== this.ball.owner && q !== this.ball.owner && !p.gk && !q.gk ? 1.2 : D0; if (l2 > D1 * D1) continue; const l = Math.sqrt(l2) || 0.01, f = (D1 - l) / D1, w = q === this.ball.owner ? 1.6 : p === this.ball.owner ? 0.3 : 1; p.ax += dx / l * f * w; p.az += dz / l * f * w; q.ax -= dx / l * f * (2 - w); q.az -= dz / l * f * (2 - w); } }
    const A = this.actors; for (const p of P) {
      if (p.out && !p.leaving) continue; if (p.lock > this.t && !p.free) continue; const push = p.free ? 0 : Math.abs(p.ax) + Math.abs(p.az), O = this.go || (this.go = {}); O.face = p.face; O.stopAt = p.stop;
      if (p.i < 23 && !p.gk && Math.abs(p.tx) > FX(15.3) && Math.abs(p.tz) < GW + 0.7) p.tx = Math.sign(p.tx) * FX(15.3); let dx = p.tx - p.x, dz = p.tz - p.z; const l = hyp(dx, dz), sp = l > p.stop ? p.ts : 0;
      if (push > 0.02) { const m = sp > 0 ? Math.min(l, 2) / (l || 1) : 0; dx = dx * m + p.ax * 2.6; dz = dz * m + p.az * 2.6; O.stopAt = 0.05; O.speed = Math.max(sp, 1.7); A.goTo(p.i, p.x + dx, p.z + dz, O); } else if (sp <= 0 && p.face && p.task?.turn) { O.speed = 0.01; O.stopAt = 9; A.goTo(p.i, p.x, p.z, O); } else if (sp <= 0) { A.halt(p.i); if (p.face) A.lookAt(p.i, p.face.x, p.face.z); } else { O.speed = sp; A.goTo(p.i, p.tx, p.tz, O); }
    }
  }
  info() { return { t: +this.t.toFixed(2), play: this.play ? this.lastPlay : null, restart: this.restart?.type || null, poss: this.poss, share: +(this.held[0] / (this.held[0] + this.held[1])).toFixed(2), owner: this.ball.owner?.i ?? null }; }
}
