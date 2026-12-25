// Partida em campo: liga o diretor (js/scene/director/) aos atores, à bola, à torcida, às redes e à câmera de TV.
import * as THREE from './three.js';
import { STADIUM } from './layout.js';
import { C } from './geo.js';
import { solid } from './props.js';
import { Director } from './director/director.js';
import { Replay } from './director/replay.js';
import { TV } from './director/tv.js';
import { mySlots, numberOf } from './director/squad.js';
import { REF, AS1, AS2, clamp, hash } from './director/const.js';

const Y = 0.1;                                   // piso do gramado
const dist = (a, b) => { a = C(a); b = C(b); return Math.hypot(Math.sqrt(a[0]) - Math.sqrt(b[0]), Math.sqrt(a[1]) - Math.sqrt(b[1]), Math.sqrt(a[2]) - Math.sqrt(b[2])); };
const hex = (c) => (typeof c === 'string' ? c : `#${new THREE.Color(...c).getHexString()}`);
const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'], HAIR = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];

/** Uniformes sem choque: o visitante troca para a reserva se as cores se parecem. */
export function kits(home, away) {
  const h = [solid(home.primary), solid(home.secondary)]; let a = [solid(away.primary), solid(away.secondary)];
  if (dist(h[0], a[0]) < 0.42) a = dist(h[0], a[1]) > 0.42 ? [a[1], a[0]] : dist(h[0], '#f4f4ef') > 0.42 ? [C('#f4f4ef'), a[0]] : [C('#2b333b'), a[0]];
  const keep = (no) => ['#f4d000', '#ff7a1a', '#7a4bd0', '#22b8c7', '#e0408a'].map((c) => [c, Math.min(...no.map((n) => dist(c, n)))]).sort((x, y) => y[1] - x[1])[0][0];
  const g0 = keep([h[0], a[0], C('#5aa845')]); return { h, a, g: [g0, keep([h[0], a[0], C('#5aa845'), C(g0)])] };
}

export class Match {
  constructor({ parent, actors, ball, rig, reduced, emit }) {
    this.group = new THREE.Group(); this.group.position.set(STADIUM.x, Y, STADIUM.z); this.group.visible = false; parent.add(this.group); this.group.add(actors.group, ball.group);
    this.actors = actors; this.ballMesh = ball; this.rig = rig; this.reduced = reduced; this.out = emit; this.active = false; this.pace = 1; this.replays = true; this.manual = false; this.cur = null; this.heat = 0.35; this.looks = []; this.netA = [0, 0]; this.netT = [9, 9]; this.atmo = null; this.nets = [];
    const D = this.D = new Director({ actors, seed: (Date.now() & 0xffffff) + 7, emit: (c) => this.cue(c) }); this.replay = new Replay(actors); this.tv = new TV(rig, D);
    D.onCrowd = (t, d) => this.atmo?.cue(t, d || {}); D.onStep = () => { if (this.recording()) this.replay.record(D.t, D.ball); }; D.crowdSpot = (t) => this.crowdSpot(t); D.onFoeSub = (p) => this.swap(p, `r${++this.foeSubs}`); this.tv.focus = (t) => this.crowdSpot(t, true);
    D.onNet = (v, s) => { const i = s > 0 ? 1 : 0; this.netA[i] = clamp(v / 22, 0.12, 1); this.netT[i] = 0; };
  }
  /** Cachorro caramelo dormindo na beira do campo, só nos estádios de várzea. */
  addDog(dog, level) { this.dog = dog; this.group.add(dog.group); dog.place(10.6, -11.25, 0.5); dog.setPose('lie'); this.showDog(level); }
  showDog(level) { if (this.dog) this.dog.group.visible = level < 2; }
  get act() { return this.cur ? { name: this.D.lastPlay } : null; }
  recording() { return this.replay.ok && this.replays && this.pace === 1 && !this.reduced && this.cur?.ev.type === 'goal'; }
  cue(c) {
    if (c.type === 'attack') { this.heat = Math.max(this.heat, 0.4 + c.danger * 0.5); this.atmo?.cue('attack', c); } else if (c.type === 'goal') { this.heat = 1; this.D.goalX = this.D.ball.x; if (this.cur?.ev.score) this.onScore?.(this.cur.ev); if (!this.reduced) this.rig.shake = 0.35; }
    this.out(c);
  }
  /** Setor da festa em coordenadas do gramado. */
  crowdSpot(t, full) { const f = this.atmo?.focus?.(t ? 'away' : 'home'); if (!f?.center) return null; const o = this.spot || (this.spot = {}); o.x = f.center.x - STADIUM.x; o.y = f.center.y; o.z = f.center.z - STADIUM.z; o.facing = f.facing; o.width = f.width; if (!full && Math.abs(o.x) > 15 && Math.abs(o.z) < 9) o.x = Math.sign(o.x) * 14; return o; }

  start(state, home, away, stadium) {
    this.stop(); const m = state.match, D = this.D, my = this.my = m.isHome === false ? 1 : 0; this.active = true; this.group.visible = true; this.nets = stadium.nets || []; D.ball.netFree = !this.nets.length; this.foeSubs = 0; this.doneEv = null; this.dirty = false; D.over = null;
    this.kit = kits(home.colors, away.colors); D.foeSide = 1 - my; D.setOpponent(1 - my, (my ? home : away).id); this.shapeKey = ''; for (const p of D.P) { p.out = p.i >= 25; p.leaving = false; p.exit = null; p.pid = null; }
    this.shape(state); mySlots(state).forEach((s, i) => { const p = D.sides[my][i]; p.pid = s.pid; p.out = !s.pid; }); for (const id of m.sim?.injured || []) { const p = D.sides[my].find((q) => q.pid === id); if (p) p.out = true; }
    D.sides[1 - my].forEach((p, i) => { p.pid = `o${i + 1}`; p.out = i >= 11 - (m.sim?.oppReds || 0); }); for (const p of D.P) if (p.t < 2 && !(p.i >= 25)) this.dress(p, state);
    for (const i of [REF, AS1, AS2]) { this.look(i, { outfit: 'referee', referee: true, shirt: '#23272c', shorts: '#23272c', socks: '#23272c', trim: '#f2d13c', skin: SKINS[(i * 3) % 6] }); this.actors.setActive(i, true); } for (const i of [AS1, AS2]) this.actors.setProp?.(i, 'linesflag');
    D.team10 = [0, 1].map((t) => D.sides[t].some((p) => p.out)); this.half = m.half === 2 ? 2 : 1; const fresh = !(m.minute > 0) && !(m.events?.length > 1); D.begin(this.half, fresh); const last = m.events?.at(-1)?.type; if (m.finished || last === 'fulltime') D.over = 'fulltime'; else if (last === 'halftime') D.over = 'halftime'; if (D.over) { D.idle(); this.seen = m.events.length; } else this.seen = m.events?.length || 0; this.tv.kind = ''; this.sync(state); this.draw(); this.tv.update(0.01, null); this.tv.f.x = 0;
  }
  look(i, o) { this.looks[i] = o; this.actors.setLook(i, o); }
  dress(p, state) {
    const k = this.kit, [c1, c2] = p.t ? k.a : k.h, mine = p.t === this.my, h = hash(p.pid || p.i), rival = (p.t ? k.h : k.a)[0], light = dist(c2, rival) < 0.42 ? hex(c1) : dist(c1, c2) < 0.3 ? '#f4f4ef' : hex(c2); // calção nunca na cor da camisa rival
    let n = (p.i % 11) + 1; if (mine) n = numberOf(state, p.pid) || n; else if (/^r/.test(p.pid)) n = 11 + +p.pid.slice(1);
    const sk = { skin: SKINS[h % 6], hair: HAIR[(h >> 4) % 6], number: n }; this.look(p.i, p.gk ? { outfit: 'keeper', keeper: true, shirt: k.g[p.t], shorts: '#22282e', socks: '#22282e', ...sk } : { outfit: 'kit', shirt: hex(c1), shorts: light, socks: hex(c1), trim: hex(c2), ...sk }); this.actors.setActive(p.i, !p.out);
  }
  shape(state) { const S = mySlots(state), key = S.map((s) => s.slot.line + s.slot.v).join(); if (key !== this.shapeKey) { this.shapeKey = key; S.forEach((s, i) => { this.D.sides[this.my][i].slot = s.slot; }); } }
  /** Troca com quem entra vindo da lateral; quem sai caminha para fora vestido como estava. */
  swap(p, pid) { const old = this.looks[p.i], sp = this.D.replace(p, pid); if (sp) this.look(sp.i, old); this.dress(p, this.state); }

  /** Lê o estado: posse, postura, substituições, expulsões, intervalo e fim. Barato e idempotente. */
  sync(state) {
    this.state = state; const m = state.match, D = this.D; if (!this.active || !m) return; const ps = m.stats?.possession; if (ps) { D.want[0] = clamp(ps[0], 20, 80) / 100; D.want[1] = 1 - D.want[0]; } D.mentality[this.my] = { defensive: -1.3, attacking: 1.5 }[state.lineup?.mentality] || 0;
    if (this.cur && this.D.play) { this.dirty = true; return; } this.dirty = false; this.shape(state); const S = D.sides[this.my], L = m.sim?.slots ? mySlots(state) : this.keep(S, m.onPitch || []), injured = m.sim?.injured || [], here = (id) => S.some((p) => p.pid === id);
    L.forEach((s, i) => { const p = S[i]; if (s.pid === p.pid) return; if (!s.pid) { if (!p.out && !p.leaving) D.sendOff(p); p.pid = null; return; } if (here(s.pid)) { p.pid = s.pid; this.dress(p, state); return; } this.swap(p, s.pid); });
    for (const p of S) if (p.pid && injured.includes(p.pid) && !p.out && !p.leaving) D.sendOff(p); const gone = D.sides[1 - this.my].filter((p) => p.out || p.leaving).length, reds = m.sim?.oppReds || 0; if (gone < reds) { const f = D.near(1 - this.my, D.ball.x, D.ball.z); if (f) D.sendOff(f); }
    const n = m.events?.length || 0, last = m.events?.[n - 1]; if (n !== this.seen) { this.seen = n; if (last && (last.type === 'halftime' || last.type === 'fulltime') && this.doneEv !== last && D.over !== last.type) this.play(last); } if (m.half === 2 && this.half !== 2 && !this.cur) this.turn(2);
  }
  /** Sem as vagas da simulação: quem segue em campo fica na sua; quem chegou ocupa a de quem saiu. */
  keep(S, ids) { const L = S.map((p) => ({ pid: ids.includes(p.pid) ? p.pid : null })), novos = ids.filter((id) => !S.some((p) => p.pid === id)); for (const agora of [true, false]) L.forEach((l, i) => { if (!l.pid && novos.length && !!S[i].pid === agora) l.pid = novos.shift(); }); return L; }
  turn(h) { this.half = h; this.D.begin(h); this.tv.kind = 'replay'; }

  // ---- Lances ----
  play(ev) {
    if (!this.active || !ev?.type) return Promise.resolve(); if (this.cur?.ev === ev) return this.cur.promise; if (this.doneEv === ev) return Promise.resolve(); this.finish(); const D = this.D, h = this.state?.match?.half; if (h === 2 && this.half !== 2 && ev.type !== 'halftime') this.turn(2); if (D.over) { if (ev.type === D.over || D.over === 'fulltime') return Promise.resolve(); D.over = null; D.begin(this.half); }
    if (!['goal', 'save', 'miss', 'foul', 'yellow', 'red', 'injury', 'kickoff', 'halftime', 'fulltime'].includes(ev.type)) return Promise.resolve();
    const t = ev.side === 'away' ? 1 : 0, hero = ev.playerId && t === this.my ? D.sides[t].find((p) => p.pid === ev.playerId) : null, cur = this.cur = { ev }; cur.promise = new Promise((res) => { cur.res = res; }); this.replay.reset(); D.replay = this.recording() ? this.replay : null; D.goalX = 0;
    if (!this.manual) cur.wall = setTimeout(() => this.finish(), 19000 / this.pace); D.start(ev, hero, () => this.ended(cur)); return cur.promise;
  }
  ended(cur) { if (this.cur !== cur) return; this.cur = null; this.doneEv = cur.ev; clearTimeout(cur.wall); this.replay.reset(); if (cur.replaying) this.out({ type: 'replay', on: false }); cur.res(); if (this.dirty && this.state) queueMicrotask(() => this.active && this.sync(this.state)); }
  finish() { if (!this.cur) return; const c = this.cur; this.D.abort(); if (this.cur === c) this.ended(c); if (this.active && !this.D.over && !this.D.co) this.D.resume(); }
  setPace(n) { this.pace = n === 2 || n === 4 ? n : 1; if (this.pace !== 1 && this.replay.on) this.endReplay(); const c = this.cur; if (c?.wall) { clearTimeout(c.wall); c.wall = setTimeout(() => this.finish(), 19000 / this.pace); } }
  stop() { this.active = false; this.group.visible = false; if (this.cur) this.finish(); this.D.idle(); this.replay.reset(); this.nets.forEach((n) => n.scale.set(1, 1, 1)); }

  startReplay() { const D = this.D, k = D.shot?.t ?? D.goalAt - 0.5; if (!this.replay.begin(k - 1.1, D.goalAt + 0.65, k)) return this.cutBack(); if (this.cur) this.cur.replaying = true; this.out({ type: 'replay', on: true }); }
  endReplay() { this.replay.on = false; if (this.cur?.replaying) { this.cur.replaying = false; this.out({ type: 'replay', on: false }); } this.cutBack(); }
  /** Volta do replay: corte de TV, com os times já retornando para a saída de bola. */
  cutBack() { this.replay.want = false; this.D.clearTasks(); this.D.kickPositions(1.6); this.tv.kind = 'replay'; }
  update(dt) {
    if (!this.active) return; const D = this.D, R = this.replay; let r = null;
    if (R.on) { r = R; if (!R.update(dt)) { r = null; this.endReplay(); D.update(Math.min(dt, 1 / 30)); } } else { D.update(dt * this.pace); if (R.want) { this.startReplay(); if (R.on) { R.update(1e-3); r = R; } } }
    if (this.dog?.group.visible) this.dog.update(dt); this.draw(r); this.ballMesh.update(dt * this.pace); this.tv.update(dt * (1 + (this.pace - 1) * 0.6), r); const m = this.state?.match, base = 0.3 + clamp((m?.minute || 0) / 90, 0, 1) * 0.15 + (m && Math.abs(m.score[0] - m.score[1]) < 2 ? 0.08 : 0); this.heat += (base - this.heat) * (1 - Math.exp(-dt * 0.35)); this.atmo?.setIntensity(this.heat);
    for (let i = 0; i < 2; i++) { const n = this.nets[i]; if (!n || this.netT[i] > 1.8) continue; this.netT[i] += dt * (R.on ? 0.4 : this.pace); const T = this.netT[i], k = this.netA[i] * Math.exp(-T * 3.2); if (T > 1.8) n.scale.set(1, 1, 1); else n.scale.set(1 + 0.36 * k * Math.cos(T * 12), 1 - 0.03 * k * Math.sin(T * 15), 1 + 0.025 * k * Math.sin(T * 17)); }
  }
  draw(r) { const B = r ? r.ball : this.D.ball; this.ballMesh.set(B.x, B.y, B.z); }
  debug() { const D = this.D; return { ...D.info(), cam: this.tv.kind, replay: this.replay.on, my: this.my, half: this.half, ball: [D.ball.x, D.ball.y, D.ball.z].map((v) => +v.toFixed(2)), out: D.P.filter((p) => p.i < 22 && p.out).map((p) => p.i), foot: D.ball.owner ? +Math.hypot(D.ball.x - D.ball.owner.x, D.ball.z - D.ball.owner.z).toFixed(2) : null }; }
  dispose() { this.stop(); this.dog?.dispose(); this.actors.dispose(); this.ballMesh.dispose(); this.group.removeFromParent(); }
}
