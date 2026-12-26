// Escolha dos gestos do jogo corrido. O diretor e as jogadas continuam pedindo "passe", "chute", "domínio"; aqui o pedido vira um gesto do
// repertório (moves-play-*.js) conforme distância, ângulo do corpo, pé, pressão, corrida, altura da bola e cansaço, sem repetir o último.
// Também arma o domínio antes de a bola chegar, chama o drible quando o marcador aperta e dá vida ao goleiro longe do lance.
// Não decide nada do jogo: quem toca, para onde e com que resultado vem de fora. Dentro de uma cena (cutscenes, lance decisivo) fica calado.
import { PLAY, contactSpot, startFor, heightFor } from '../moves-play.js';
import { setBody } from '../moves-play2.js';
import { GX, BZ, BOX_Z, CIRCLE, R, V, REAL, X as FX, Z as FZ, XI, ZI, FL, VA, REF, AS1, AS2, COACH, COACH2, clamp, hyp, dist, rng, hash } from './const.js';

const K1 = 1 / FL(1);                            // comprimento no campo → comprimento na grade antiga (os limiares de escolha de gesto estão nela)

const wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), S0 = 1.055;
/** Jeitos de andar e correr que este arquivo põe e tira (o resto das poses é de quem mandou). */
const GAIT = new Set(['play', 'gait-easy', 'gait-drive', 'gait-sprint', 'gait-tired', 'gait-back', 'gait-shuffle', 'gait-coach', 'jockey', 'rf-jog', 'ar-line']);
/** Reações curtas: esperam o gesto em curso acabar em vez de cortá-lo. */
const REACTION = new Set(['lament', 'protest', 'clap', 'celebrate', 'hands-head', 'disbelief', 'face-shirt', 'knees-drop', 'kick-air', 'watch-ball', 'relief', 'clench', 'appeal', 'appeal-hand', 'appeal-offside', 'innocent', 'gk-beaten', 'gk-rage', 'gk-celebrate', 'gk-shout', 'gk-organize', 'gk-point', 'look-flag', 'team-up', 'calm-clap', 'crowd-call', 'knees-rest', 'ask-ball', 'ask-feet', 'point-pass']);
const HIGH = new Set(['trap-chest', 'trap-chest-jump', 'trap-thigh', 'trap-instep', 'trap-head', 'sombrero', 'lambreta', 'flick-up', 'chest-volley']); // a bola sobe com o gesto: precisa da altura dele, não da do gramado

export class Gestures {
  constructor(D) {
    this.D = D; this.r = rng((hash('gestos') ^ Math.floor(D.rand() * 1e9)) >>> 0); this.last = {}; this.foe = null; this.nextTrick = 3; this.idleT = 2; Object.assign(D.contactOf, { pass: 0.27, 'long-pass': 0.42, shot: 0.42, volley: 0.44, header: 0.44, chip: 0.34, dive: 0.42 });
    const P = Object.getPrototypeOf(D); this.base = { act: P.act.bind(D), passTo: P.passTo.bind(D), control: P.control.bind(D), pickPass: P.pickPass.bind(D), setRestart: P.setRestart.bind(D) };
    D.act = (p, n, o) => this.act(p, n, o || {}); D.passTo = (p, x, z, o) => this.passTo(p, x, z, o || {}); D.control = (p) => this.control(p); D.pickPass = (o, lose) => (this.wait(o) > 0 ? false : this.base.pickPass(o, lose)); D.setRestart = (t, team, x, z) => { this.base.setRestart(t, team, x, z); this.signal(t, team, x, z); };
  }
  /** Há cena rodando? Ela pede os gestos dela pelo nome; aqui ninguém troca nada. */
  get mute() { return !!this.D.cuts?.cur; }
  get tired() { const m = this.D.play?.ev?.minute ?? this.D.cuts?.M?.state?.match?.minute ?? 0; return clamp((m - 68) / 20, 0, 1); }
  scale(p) { return this.D.actors.a?.[p.i]?.scale || S0; }
  /** Segundos que faltam para o gesto de p soltar o corpo (com o que ele encadeia). */
  left(p) { const g = p.gst; return g ? g.end - this.D.t : 0; }
  busy(p, tol = 0.25) { return this.left(p) > tol; }
  /** Quanto ainda falta para emendar outro gesto sem cortar este: domínio e drible pedem o corpo por mais tempo. */
  wait(p) { const g = p.gst; if (!g || g.cat === 'conduz' || !/^(recv|toque|drible|bote)$/.test(g.cat)) return 0; return Math.max(0, g.end - this.D.t - g.dur * (g.cat === 'drible' ? 0.06 : 0.32)); }
  /** Pé bom: um em cada quatro é canhoto; sai do jogador, não da hora. */
  good(p) { const k = p.pid ?? 'i' + p.i; if (p.fk !== k) { p.fk = k; p.fb = hash('pé' + k) % 100 < 24 ? -1 : 1; } return p.fb; }
  near(p, team = 1 - p.t) { let b = null, q = 99; for (const e of this.D.sides[team] || []) { if (e.out || e.gk || e === p) continue; const l = dist(e, p); if (l < q) { q = l; b = e; } } return [q, b]; }

  // ---- Sorteio ----
  /** Um da lista [[nome, peso, dados]...], nunca o último da mesma família (nem o último do próprio jogador, se houver outro). */
  pick(cat, L, p = null) {
    let A = L.filter((q) => q[1] > 0 && PLAY[q[0]]); if (!A.length) return null; const last = this.last[cat], me = p && (p.gl ||= {})[cat]; for (const n of [last, me]) if (n) { const F = A.filter((q) => q[0] !== n); if (F.length) A = F; }
    let s = 0; for (const q of A) s += q[1]; let k = this.r() * s, c = A[A.length - 1]; for (const q of A) { k -= q[1]; if (k <= 0) { c = q; break; } } this.last[cat] = c[0]; if (p) p.gl[cat] = c[0]; return c;
  }
  /** Para onde virar o corpo para a bola sair de `ball` rumo a `to` com este gesto e este pé. */
  aim(n, ball, to, m) { const g = PLAY[n].go || [0, 0, 1]; return Math.atan2(to.x - ball.x, to.z - ball.z) - Math.atan2(g[0] * m, g[2]); }
  /** Escolhe gesto e pé para mandar a bola a `to`: pesa o quanto o corpo precisa girar, o pé bom e a perna que já está livre. */
  kickPick(cat, p, L, ball, to, tol = 0.9) {
    const good = this.good(p), C = []; for (const [n, w] of L) { const S = PLAY[n]; if (!S || !(w > 0)) continue; for (const m of [1, -1]) { const f = this.aim(n, ball, to, m), g = wrap(f - p.facing) / tol; C.push([n, w * (m === good ? 1 : 0.42) / (1 + g * g * g * g), { m, f }]); } }
    const c = this.pick(cat, C, p); if (!c) return null; const { m, f } = c[2]; return { name: c[0], foot: m, facing: f, toward: { x: p.x + Math.sin(f) * 20, z: p.z + Math.cos(f) * 20 } };
  }

  // ---- Pedidos antigos viram gestos novos ----
  act(p, name, o) {
    let n = name, q = o; if (!this.mute && p.i < 25) { const f = (p.t < 2 ? MAP : OFICIAL)[name]; if (f && !o.raw) { const c = f(this, p, o); if (c) { n = c.name; q = { ...o, ...c.opts }; delete q.power; if (c.power !== undefined) q.power = c.power; } } }
    if (REACTION.has(n) && !this.mute && this.busy(p, 0.2) && !o.now) { const w = this.left(p) - 0.12; if (w > 2.6) return { contact: 0, duration: 0 }; this.D.at(w, () => { if (!p.out && !this.busy(p, 0.2)) this.act(p, n, { ...q, raw: 1, cat: name }); }); return { contact: w + 0.3, duration: w + (PLAY[n]?.d ?? 1.2) }; }
    const r = this.base.act(p, n, q); p.gst = { name: n, cat: q.cat || name, t0: this.D.t, hit: this.D.t + r.contact, end: this.D.t + r.duration, dur: r.duration, m: q.foot || q.side || 1 }; this.onAct?.(p, n, q, r); return r;
  }
  passTo(p, x, z, o) {
    const D = this.D, to = o.to; if (this.mute) return this.base.passTo(p, x, z, o); if (to) { to.touch1 = o.fixed || o.done ? D.t + 4 : 0; to.recv = null; }
    const w = o.fixed || o.done ? 0 : this.wait(p); if (w > 0.03) { D.pending = (D.pending || 0) + 1; D.at(w, () => { D.pending--; if (D.ball.owner === p) this.passTo(p, x, z, o); }); return w + 0.3 + hyp(x - D.ball.x, z - D.ball.z) / VA(8); } // termina o domínio antes de soltar
    let q = o; if (o.done && !o.fixed && !o.act?.contact) { const L = hyp(x - D.ball.x, z - D.ball.z), k = o.name || ((o.air ?? L > FL(11)) ? 'long-pass' : 'pass'); if (D.contactOf[k] && to) q = { ...o, act: { ...o.act, contact: D.contactOf[k] } }; } // quem chamou já contou o tempo da batida
    if (to && !o.fixed && !o.done && o.y === undefined && !to.gk) { const L = hyp(x - D.ball.x, z - D.ball.z), air = o.air ?? L > FL(11); if (air && this.r() < 0.72) { const [d] = this.near(to), c = this.pick('alta', [['trap-chest', 3], ['trap-thigh', 2], ['trap-instep', to.slot?.line === 'def' ? 0.6 : 1.8], ['trap-chest-jump', d < 1.6 ? 1.4 : 0.6], ['trap-head', 0.5]], to); if (c) { q = { ...q, y: contactSpot(c[0]).y }; to.recv = c[0]; } } }
    return this.base.passTo(p, x, z, q);
  }

  // ---- Domínio ----
  /** Bola a caminho de alguém: escolhe a matada e começa no tempo certo, para o toque coincidir com a chegada. */
  receive() {
    const D = this.D, B = D.ball, f = B.fl, p = f?.to; if (!p || f.got || p.out || p.touch1 > D.t || B.stuck) return; const rem = f.T - f.t; if (rem > 0.5) return;
    if (!f.G) { f.G = this.trap(p, f); if (!f.G) { f.got = true; return; } } const G = f.G; if (rem > G.c + 0.017) return; f.got = true;
    if (this.busy(p, 0.15) && p.gst.hit > D.t) return; const at = { x: f.x, y: f.y, z: f.z }, ex = p.x + p.vx * rem * 0.8, ez = p.z + p.vz * rem * 0.8; if (hyp(ex - f.x, ez - f.z) > 1.75) return; // não chega: corre atrás
    const o = { meet: at, contact: Math.max(0.06, rem), foot: G.m }; if (!PLAY[G.name].carry) o.toward = { x: p.x + Math.sin(G.f) * 20, z: p.z + Math.cos(G.f) * 20 }; this.start(p, G.name, o, 'recv');
  }
  start(p, n, o, cat) { return this.act(p, n, { ...o, raw: 1, cat }); }
  trap(p, f) {
    const D = this.D, B = D.ball, d = D.dir(p.t), v = hyp(B.vx, B.vz) || 1, bx = B.vx / v, bz = B.vz / v, foe = D.pass && D.pass.a.t !== p.t, sp = p.speed, run = sp > 2.3, cos = sp > 0.5 ? (p.vx * bx + p.vz * bz) / sp : 0, [q, k] = this.near(p), back = k ? (k.x - p.x) * d > -0.4 && q < 2.6 : false, face = Math.atan2(-bx, -bz); let L;
    if (f.y > 0.5) { const n = p.recv && PLAY[p.recv] ? p.recv : f.y > 1.6 ? 'trap-chest-jump' : f.y > 1.25 ? 'trap-chest' : f.y > 1.05 ? 'trap-thigh' : 'trap-instep'; return { name: n, c: PLAY[n].c, m: this.good(p), f: face }; }
    if (p.gk) L = [['trap-inside', 3], ['trap-sole', 2]];
    else if (run) L = cos > 0.3 ? [[sp > 3.8 ? 'touch-long' : 'touch-short', 3], ['touch-short', 1.2], ['trap-run', 0.8]] : [['trap-run', foe ? 1.5 : 3], ['intercept', foe ? 5 : 0], ['trap-outside', sp < 3.6 && !foe ? 1.4 : 0], ['touch-short', 1]];
    else L = [['trap-inside', 3], ['trap-sole', q > 2 ? 2.2 : 0.8], ['trap-outside', 1.4], ['trap-turn', !foe && !back && bx * d > 0.35 && Math.abs(p.x * d) < FX(11) ? 3.2 : 0], ['intercept', foe ? 1.6 : 0]];
    const good = this.good(p), C = []; for (const [n, w] of L) for (const m of [1, -1]) { const g = PLAY[n].from || [0, 0, -1], a = PLAY[n].carry ? (sp > 0.5 ? Math.atan2(p.vx, p.vz) : p.facing) : Math.atan2(bx, bz) - Math.atan2(g[0] * m, g[2]); C.push([n, w * (m === good ? 1 : 0.45), { m, f: a }]); }
    const c = this.pick('domínio', C, p); return c && { name: c[0], c: PLAY[c[0]].c, ...c[2] };
  }
  control(p) {
    const D = this.D, g = p.gst; if (this.mute) return this.base.control(p); if (g && this.busy(p, 0.1)) { if (PLAY[g.name]?.lying || /^slide|^fall|^up-/.test(g.name)) { D.want2 = null; return; } if (g.cat === 'recv' && D.t < g.hit + 0.4) { D.give(p); this.lift(p); return; } }
    const s = p.speed; D.give(p); if (p.lock >= D.t || this.busy(p, 0.1)) return; const B = D.ball, near = hyp(B.x - p.x, B.z - p.z); if (near < 0.25) return; // bola já embaixo do corpo: a condução cuida
    const c = this.pick('toque', s > 1.6 ? [['touch-short', 2], ['trap-run', s > 2.4 ? 2 : 0], ['touch-long', s > 4 ? 2 : 0]] : [['trap-inside', 3], ['trap-sole', 2], ['trap-outside', 1]], p); if (!c) return; const f = Math.atan2(B.x - p.x, B.z - p.z), sd = wrap(f - p.facing), m = Math.abs(sd) > 0.25 ? (sd > 0 ? -1 : 1) : this.good(p), o = { foot: m, contact: 0.13 }; if (!PLAY[c[0]].carry) o.toward = { x: p.x + Math.sin(f) * 9, z: p.z + Math.cos(f) * 9 }; this.start(p, c[0], o, 'recv');
  }
  /** Gesto em que a bola sobe: o diretor passa a seguir a altura dela em vez de colar no gramado. */
  lift(p) { const B = this.D.ball; if (B.owner === p && HIGH.has(p.gst?.name)) { B.hold = 'hand'; this.up = p; } }
  settle() { const B = this.D.ball, p = this.up; if (!p) return; if (B.owner !== p || !HIGH.has(p.gst?.name) || !this.busy(p, 0.12) || (this.D.t > p.gst.hit + 0.3 && B.y < R + 0.05)) { if (B.owner === p) B.hold = 'foot'; this.up = null; } }

  // ---- Drible ----
  /** O dono da bola encara o marcador: às vezes sai um drible, e o marcador dá o bote no vazio. */
  trick() {
    const D = this.D, o = D.ball.owner; if (!o || o.gk || o.t > 1 || D.play || D.restart || D.pending || D.t < this.nextTrick || D.t - o.hasT < 0.45 || this.busy(o, 0.1) || o.lock > D.t || D.ball.hold !== 'foot') return; const [q, k] = this.near(o); if (!k || q > 2.35 || q < 1.05 || k.lock > D.t) return;
    const d = D.dir(o.t), f = o.speed > 1 ? Math.atan2(o.vx, o.vz) : o.facing, c = Math.cos(f), n = Math.sin(f), dx = k.x - o.x, dz = k.z - o.z, ahead = dx * n + dz * c, lat = Math.abs(dx * c - dz * n); if (ahead < 0.9 || lat > 1) return; this.nextTrick = D.t + 0.8; const u = o.x * d, art = o.slot.line === 'att' ? 0.62 : o.slot.line === 'mid' ? 0.5 : 0.16; if (this.r() > art * (1 - this.tired * 0.35) * (u < -FX(6) ? 0.4 : 1)) return;
    this.dribble(o, k);
  }
  /** Faz o drible de `o` em cima de `k`. Devolve { hit, exit, end } em segundos, ou null se não há saída. names: lista fechada, se a jogada pedir. */
  dribble(o, k, names = null, dir = null) {
    const D = this.D, d = D.dir(o.t), sp = o.speed, u = XI(o.x) * d, hot = u > -2 ? 1 : 0.15, f0 = dir ?? (sp > 1 ? Math.atan2(o.vx, o.vz) : o.facing), s = this.scale(o), L = names ? names.map((n) => [n, 1]) : [['step-over', 2.2], ['step-over-double', sp < 3 ? 1.2 : 0.3], ['elastico', 1.1 * hot], ['cut-inside', sp > 2.5 ? 2.6 : 1.2], ['cut-outside', sp > 2.5 ? 2.4 : 1.2], ['nutmeg', 0.8 * hot], ['sombrero', 0.4 * hot], ['vaca', sp > 3 ? 1 * hot : 0], ['half-moon', 0.6 * hot], ['roulette', 0.9 * hot], ['body-feint', 2.4], ['fake-shot', u > 6 ? 1.8 : 0.2], ['croqueta', 1.8], ['drag-back', 1.2], ['cruyff', 1.1 * hot], ['stop-go', sp > 2.5 ? 1.4 : 0.4], ['lambreta', 0.22 * hot], ['heel-chop', sp > 3 ? 1.2 * hot : 0]];
    const C = []; for (const [n, w] of L) { const S = PLAY[n]; if (!S?.path || S.exit === undefined || !(w > 0)) continue; for (const m of [1, -1]) { const e = S.path.at(-1), X = e[1] * m * s, Z = e[2] * s, c = Math.cos(f0), q = Math.sin(f0), x = o.x + c * X + q * Z, z = o.z - q * X + c * Z; if (Math.abs(x) > GX - 0.9 || Math.abs(z) > BZ - 0.6) continue; let room = 9; for (const p of D.P) if (p !== o && p !== k && p.i < 23 && !p.out) room = Math.min(room, hyp(p.x - x, p.z - z)); if (room < 0.95) continue; C.push([n, w * Math.min(1, room / 2) * (m === this.good(o) ? 1 : 0.7), { m, x, z }]); } }
    const c = this.pick('drible', C, o); if (!c) return null; const S = PLAY[c[0]], { m, x, z } = c[2], r = this.start(o, c[0], { foot: m, toward: { x: o.x + Math.sin(f0) * 20, z: o.z + Math.cos(f0) * 20 } }, 'drible'), T = r.contact / S.c, ex = S.exit * T; o.task = null; o.lock = D.t + ex; D.actors.halt(o.i); o.hasT = D.t + ex - 0.2; this.nextTrick = D.t + 5 + this.r() * 5; this.lift(o);
    const ux = x - o.x, uz = z - o.z, l = hyp(ux, uz) || 1; D.at(ex - 0.02, () => { if (D.ball.owner === o && !o.task) D.task(o, clamp(x + ux / l * 2.2, -FX(14), FX(14)), clamp(z + uz / l * 2.2, -FZ(9.7), FZ(9.7)), V.fast); });
    if (k && k.lock < D.t) { const w = Math.max(0.02, r.contact - 0.1), fake = -Math.sign(S.side || (this.r() - 0.5)) * m; k.lock = D.t + ex + 0.15; k.task = null; D.actors.halt(k.i); D.at(w, () => { if (this.mute || k.out || this.busy(k)) return; const f = Math.atan2(o.x - k.x, o.z - k.z), n = this.pick('bote', [['tackle-poke', 2], ['tackle-stand', 2], ['stumble', /nutmeg|vaca|elastico|roulette|half-moon/.test(c[0]) ? 1.6 : 0.4]], k); if (!n) return; const g = f - fake * 0.55; this.start(k, n[0], { foot: fake > 0 ? -1 : 1, toward: { x: k.x + Math.sin(g) * 9, z: k.z + Math.cos(g) * 9 } }, 'bote'); k.lock = Math.max(k.lock, D.t + 0.55); }); }
    return { name: c[0], hit: r.contact, exit: ex, end: r.duration };
  }

  /** Marca da cobrança: de onde sai a corrida para `n` pegar a bola parada em `ball` e mandá-la a `to`. */
  mark(p, n, ball, to, foot) { return startFor(n, ball, to, { foot, scale: this.scale(p) }); }

  /** Corredor do chute que vem aí: quem ia ficar na linha fecha pelo lado, porque a bola que vai entrar (ou ser defendida) não pode atravessar um corpo. from: quem chuta ou o ponto da batida. */
  open(from, to, s = 1.2, w = 0.72, max = 99) { this.lanes = (this.lanes || []).filter((k) => k.from !== from); this.lanes.push({ from, to, w, max, end: this.D.t + s }); }
  clear() {
    this.room(); const D = this.D; if (this.lanes?.length) { this.lanes = D.play ? this.lanes.filter((k) => k.end > D.t) : []; for (const k of this.lanes) this.sweep(k); }
  }
  sweep(K) {
    const D = this.D, a = K.from, dx = K.to.x - a.x, dz = K.to.z - a.z, L = hyp(dx, dz) || 1, ux = dx / L, uz = dz / L;
    for (let i = 0; i < 22; i++) { const p = D.P[i]; if (p === a || p.gk || p.out || p.leaving || p.lock > D.t || p === D.ball.owner || p === D.play.hero) continue; const x = p.x - a.x, z = p.z - a.z, u = x * ux + z * uz, v = x * uz - z * ux; if (u < 0.15 || u > Math.min(L, K.max) || Math.abs(v) > K.w + 0.25) continue; const q = (v >= 0 ? 1 : -1) * (K.w + 0.2); p.tx = a.x + ux * u + uz * q; p.tz = a.z + uz * u - ux * q; p.ts = Math.abs(v) < K.w ? V.run : V.jog; p.stop = 0.08; p.face = D.ball; }
  }
  /** Bola parada: ninguém fica em cima da bola nem no caminho da corrida. ball: marca; h: batedor; skip: quem tem lugar marcado (barreira). */
  ring(ball, h, skip = [], s = 6) { this.zone = { x: ball.x, z: ball.z, h, skip, end: this.D.t + s }; }
  room() {
    const D = this.D, K = this.zone; if (!K) return; if (D.t > K.end || !D.play || (D.ball.fl && !D.ball.fl.back)) { this.zone = null; return; }
    for (let i = 0; i <= REF; i++) { const p = D.P[i]; if (p === K.h || p.gk || p.out || p.leaving || K.skip.includes(p) || (p.lock > D.t && i !== REF)) continue; const r = i === REF ? 2.6 : p.t === K.h.t ? 2.2 : REAL ? CIRCLE : 3.2; for (const [c, m] of [[K, r], [K.h, 1.5]]) { const x = p.x - c.x, z = p.z - c.z, l = hyp(x, z) || 0.1; if (l > m) continue; p.tx = c.x + x / l * (m + 0.3); p.tz = c.z + z / l * (m + 0.3); p.ts = V.jog; p.stop = 0.1; p.face = K; } }
  }
  /** Ninguém atravessa ninguém: dois corpos que se encostam se empurram de leve, inclusive no meio de um gesto (o desvio da corrida, no diretor, não alcança quem está com o corpo preso). */
  apart(dt) {
    const D = this.D, A = D.actors.a, B = D.ball; if (!A || D.scene !== 'play' || dt <= 0) return; const low = (p) => /^(fall|slide|up-|gk-dive|gk-roll|gk-smother|diving|shot-slide)/.test(p.gst?.name || '') && this.busy(p, 0.1);
    for (let i = 0; i < 23; i++) { const p = D.P[i]; if (p.out) continue; for (let j = i + 1; j < 23; j++) { const q = D.P[j]; if (q.out) continue; const a = A[i], b = A[j]; let dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(dx) > 0.8 || Math.abs(dz) > 0.8) continue; const l = hyp(dx, dz), r = low(p) || low(q) ? 0.66 : 0.56; if (l >= r) continue; const n = l < 0.02 ? 1 : l; if (l < 0.02) { dx = Math.cos(i); dz = Math.sin(i); } const v = Math.min(1.8, (r - l) * 9) * dt, w = B.owner === p ? 0.25 : B.owner === q ? 0.75 : 0.5; a.x += dx / n * v * w; a.z += dz / n * v * w; b.x -= dx / n * v * (1 - w); b.z -= dz / n * v * (1 - w); } }
  }

  // ---- Arbitragem ----
  /** Bola fora: o assistente daquele lado mostra o que é (escanteio, tiro de meta, para quem é o lateral). */
  signal(type, team, x, z) {
    const D = this.D; if (this.mute || !/corner|goal-kick|throw-in/.test(type)) return; const a = D.P[type === 'throw-in' ? (z > 0 ? AS1 : AS2) : x > 0 ? AS1 : AS2]; if (a.out || a.task || (type === 'throw-in' && Math.abs(a.x - x) > FL(13))) return;
    D.at(0.12, () => { if (this.mute || this.busy(a) || !D.restart) return; const n = type === 'corner' ? 'ar-flag-corner' : type === 'goal-kick' ? 'ar-flag-goal-kick' : 'ar-flag-throw', left = Math.cos(a.facing) * D.dir(team) > 0, foot = type === 'throw-in' ? (left ? -1 : 1) : type === 'corner' ? (Math.cos(a.facing) * Math.sign(x) > 0 ? -1 : 1) : 1; a.lock = D.t + this.act(a, n, { foot, raw: 1 }).duration * 0.8; D.actors.halt(a.i); });
  }

  // ---- Jeito de andar e correr ----
  /** Pose de locomoção pela situação: recompor, atacar o espaço, pique, recuo, marcação de lado, cansaço. Uma por vez e sem ficar trocando. */
  gaits() {
    const D = this.D, B = D.ball, T = this.tired; for (const p of D.P) {
      if ((p.out && !p.leaving) || p.leaving || p.gd > D.t || !(GAIT.has(p.stance) || (p.gk && p.stance === 'gait-keeper')) && !(p.gk && p.stance === 'keeper')) continue; p.gd = D.t + 0.16 + (p.i % 5) * 0.012; const id = p.pid ?? 'i' + p.i; if (p.bd !== id && p.t < 2) { p.bd = id; setBody(D.actors, p.i, hash('corpo' + id) % 997); } if (p.i > AS2 && p.i !== COACH && p.i !== COACH2) continue;
      const sp = p.speed; let n = 'play', o; if (p.i === REF) n = 'rf-jog'; else if (p.i === AS1 || p.i === AS2) n = 'ar-line'; else if (p.i > AS2) { if (sp > 0.3 && sp < 1.9) { n = 'gait-coach'; o = { side: p.vx > 0 ? -1 : 1 }; } }
      else if (p.gk) { if (B.owner === p || this.busy(p)) continue; n = sp > 2.4 ? 'gait-keeper' : 'keeper'; }
      else if (B.owner === p || p.kicking) continue; else {
        const c = sp > 0.8 ? (p.vx * Math.sin(p.facing) + p.vz * Math.cos(p.facing)) / sp : 1, own = D.poss === p.t, l = dist(p, B), ti = T > 0.3 && hash('fôlego' + id) % 100 < 25 + T * 55; p.pq = sp > 5.7 ? (p.pq || 0) + 0.18 : 0;
        if (!own && B.owner && B.owner.t !== p.t && l < 2.8 && sp < 3.4) n = 'jockey'; else if (c < -0.45 && sp > 0.8) n = 'gait-back'; else if (c < 0.55 && sp > 0.8 && sp < 4) n = 'gait-shuffle'; else if (p.pq > 0.8) n = 'gait-sprint'; else if (D.brain.runner?.p === p || (own && sp > 4.4)) n = 'gait-drive'; else if (ti && sp > 1 && sp < 4.6) n = 'gait-tired'; else if (sp > 0.7 && sp < 3.3 && l > FL(6.5)) n = 'gait-easy';
      }
      if (n === p.stance) { p.gn = null; continue; } if (p.gn !== n) { p.gn = n; if (n !== 'jockey' && p.i < 22) continue; } p.gn = null; p.gd = D.t + 0.5; if (o) o.fade = 0.4; D.stance(p, n, o);
    }
  }
  /** Conduzir com toque de verdade: em campo aberto, a bola sai do pé e volta para ele no compasso da corrida. */
  conduct() {
    const D = this.D, o = D.ball.owner; if (!o || o.gk || o.t > 1 || D.ball.hold !== 'foot' || o.kicking || o.speed < 2.2 || o.stance !== 'dribble' || D.t - o.hasT < 0.2 || this.busy(o, 0.03) || D.restart) return; const [q] = this.near(o), a = wrap(Math.atan2(o.vx, o.vz) - o.facing), g = hyp(o.tx - o.x, o.tz - o.z); if (Math.abs(a) > 0.35 || q < 1.3 || g < 0.8) return;
    const n = o.speed < 3.5 ? 'carry-jog' : o.speed < 5.7 ? 'carry-run' : 'carry-sprint'; this.start(o, n, { touches: 1 }, 'conduz');
  }

  // ---- Goleiro e quem está longe ----
  idle(dt) {
    const D = this.D, B = D.ball; for (const L of D.sides) { const g = L[0], l = Math.abs(B.x - g.x); if (!g.gk || g.out) continue; if (g.stance === 'gk-far' && (l < FL(14) || g.task || D.poss !== g.t)) D.stance(g, 'keeper'); else if (g.stance === 'keeper' && l > FL(17) && !g.task && D.poss === g.t && B.owner !== g && !this.busy(g)) D.stance(g, 'gk-far'); }
    if ((this.idleT -= dt) > 0) return; this.idleT = 1.1 + this.r() * 1.6;
    for (const t of [0, 1]) { const g = D.sides[t][0]; if (!g.gk || g.out || g.leaving || this.busy(g) || g.lock > D.t || B.owner === g || g.task || g.speed > 0.5) continue; const l = Math.abs(B.x - g.x); const k = this.r(); if (l > FL(19) && k < 0.16) { const n = this.pick('goleiro', [['gk-organize', 2], ['gk-shout', 2], ['gk-point', 1.4], ['gk-touch-bar', Math.abs(g.z) < 1 && Math.abs(g.x) > FX(15) ? 0.8 : 0]], g); if (n) this.start(g, n[0], { side: this.r() < 0.5 ? 1 : -1 }, 'solto'); } }
    if (this.talk()) return; if (D.play) return; const p = D.P[Math.floor(this.r() * 22)]; if (!p || p.gk || p.out || p.leaving || p.task || p.speed > 0.4 || this.busy(p) || p.lock > D.t || dist(p, B) < FL(9)) return; const T = this.tired; if (this.r() < 0.12 + T * 0.4) { const n = this.pick('longe', [['deep-breath', 1 + T], ['knees-rest', T * 2.4], ['shake-leg', T * 1.2], ['sock-fix', D.restart ? 0.7 : 0], ['spit-water', 0], ['appeal', D.poss === p.t ? 0.5 : 0]], p); if (n) this.start(p, n[0], {}, 'solto'); }
  }
  /** Quem não tem a bola também joga: pede, aponta, manda subir, pede calma. */
  talk() {
    const D = this.D, o = D.ball.owner; if (!o || o.t > 1 || D.restart || this.r() > 0.45) return false; const d = D.dir(o.t), L = D.sides[o.t].filter((p) => p !== o && !p.gk && !p.out && !p.leaving && p.lock < D.t && !this.busy(p) && dist(p, o) < FL(12)); if (!L.length) return false; const p = L[Math.floor(this.r() * L.length)], l = dist(p, o), [q] = this.near(p), run = D.brain.runner?.p === p;
    const c = this.pick('pede', [['ask-ball', p.speed > 1 && q > 1.6 ? 3 : 0], ['point-pass', p.speed > 2 ? (run ? 5 : 1) : 0], ['ask-feet', p.speed < 1.4 && l < FL(8) && q > 1.6 ? 3 : 0], ['team-up', p.slot.line === 'def' && o.x * d > 0 && p.speed < 2 ? 2 : 0], ['calm-clap', p.speed < 1.2 && p.slot.line !== 'att' ? 0.8 : 0]], p); if (!c) return false; this.start(p, c[0], { side: this.good(p), toward: PLAY[c[0]].carry ? undefined : { x: o.x, z: o.z } }, 'solto'); return true;
  }
  /** A cada passo do diretor, depois do cérebro. */
  tick(dt) { this.settle(); if (this.mute) { this.clear(); if (!this.quiet) { this.quiet = true; for (const p of this.D.P) if (p.stance !== 'play' && GAIT.has(p.stance)) this.D.stance(p, 'play'); } return; } this.quiet = false; this.gaits(); this.conduct(); this.receive(); this.trick(); this.idle(dt); this.clear(); this.apart(dt); }

  // ---- Finalização de primeira: escolhe o gesto antes de a bola sair, para a altura e a corrida baterem com ele ----
  /** kind: 'header' | 'volley'. F: ponto da batida; from: de onde vem a bola; to: alvo. Devolve { name, foot, y, start, contact, toward, run }. */
  finish(p, kind, F, from, to, o = {}) {
    const D = this.D, d = D.dir(p.t), far = Math.abs(XI(F.x) - d * XI(GX)), up = p.x * d < F.x * d - 1.2, /* far: distância da linha de fundo, na grade antiga */ L = o.names ? o.names.map((n) => [n, 1]) : kind === 'header' ? [['header-jump', 2.4], ['header-run', up ? 3 : 0], ['header-stand', 0.9], ['header-down', far < 3.6 ? 1.7 : 0.6], ['header-glance', 1.4], ['diving-header', up && far < 3.8 && !o.set ? 1.3 : 0]] : [['shot-volley', 3], ['shot-scissor', 1.3], ['shot-no-bounce', 2], ['shot-half-volley', 1.4], ['bicycle', far < 5 ? 0.8 : 0], ['half-bicycle', far < 5 ? 0.6 : 0], ['shot-slide', up ? 1 : 0]];
    const C = [], ib = Math.atan2(F.x - from.x, F.z - from.z), s = this.scale(p), g = Math.atan2(to.x - F.x, to.z - F.z), good = this.good(p); for (const [n, w] of L) { if (!PLAY[n] || !(w > 0)) continue; for (const m of [1, -1]) { const q = PLAY[n].from, a = q ? Math.abs(wrap(g + (PLAY[n].back ? Math.PI : 0) + Math.atan2(q[0] * m, q[2]) - ib)) : 1; C.push([n, w * (0.25 + Math.max(0, Math.cos(a))) * (PLAY[n].foot === 'auto' && m !== good ? 0.6 : 1), { m }]); } } // a bola tem de vir do lado que o gesto espera
    const c = this.pick(kind, C, p); if (!c) return null; const n = c[0], m = c[2].m, h = kind === 'header' && !/run|stand|diving/.test(n) ? { height: 0.2 + this.r() * 0.3 } : {}, q = contactSpot(n, { foot: m, scale: s, ...h }), S = startFor(n, F, to, { foot: m, scale: s, ...h }), v = PLAY[n].run || 0, i = Math.min(0.5, v * v / 34); return { name: n, foot: m, y: Math.max(R, q.y), contact: PLAY[n].c, start: { x: S.x - Math.sin(S.facing) * i, z: S.z - Math.cos(S.facing) * i }, facing: S.facing, toward: S.toward, run: v, opts: h };
  }
}

// ---------- Tradução dos pedidos genéricos ----------
const face = (p, o) => o.toward || { x: p.x + Math.sin(p.facing) * 9, z: p.z + Math.cos(p.facing) * 9 };
const kicked = (G, c, extra = {}) => c && { name: c.name, opts: { foot: c.foot, toward: c.toward, ...extra } };
/** Contexto de quem bate na bola. */
function ctx(G, p, o) { const D = G.D, B = D.ball, to = face(p, o), d = D.dir(p.t), [q] = G.near(p), L = hyp(to.x - B.x, to.z - B.z) * K1; /* L, u, v e sp na grade e no passo antigos: é neles que os limiares abaixo estão escritos */ return { D, B, to, d, q, L, sp: p.speed, u: XI(p.x) * d, v: ZI(Math.abs(p.z)), turn: Math.abs(wrap(Math.atan2(to.x - B.x, to.z - B.z) - p.facing)), fresh: D.t - (p.hasT ?? -9) < 0.4, box: to.x * d > FX(10) && Math.abs(to.z) < BOX_Z }; }
const MAP = {
  pass(G, p, o) { const c = ctx(G, p, o), hot = c.q < 1.4, art = p.slot?.line === 'def' ? 0.4 : 1; return kicked(G, G.kickPick('passe', p, [['pass-inside', c.L < 9 ? 4 : 2], ['pass-firm', c.L > 6 ? 4.5 : 0.8], ['pass-outside', 1.3 * art], ['pass-first', c.fresh || hot ? 2.6 : 0.8], ['pass-no-look', c.L < 9 ? 0.8 * art : 0], ['pass-heel', c.turn > 2 && c.L < 6 ? 1.4 : 0], ['pass-layoff', c.L < 6 && c.sp < 2 ? 1.6 : 0], ['pass-through', c.L > 6 && (c.to.x - p.x) * c.d > FL(3) ? 2.6 : 0], ['pass-stretch', hot && c.sp > 2 ? 0.8 : 0], ['pass-rabona', c.L < 7 && c.u > 0 ? 0.12 * art : 0], ['pass-scoop', c.L < 8 && c.u > 6 ? 0.3 : 0]], c.B, c.to)); },
  'long-pass'(G, p, o) {
    const c = ctx(G, p, o), wing = c.u > 7 && c.v > 4.5 && c.box, clear = c.u < -6 && c.q < 2.4 && !p.gk, L = wing ? [['cross-run', c.sp > 2.5 ? 4 : 1.6], ['cross-outside', 1.4], ['cross-far', c.L > 9 ? 2.2 : 0.6], ['cross-first', c.fresh ? 2 : 0.5], ['pass-long', 0.5]] : [['pass-long', 4], ['pass-switch', c.L > 12 ? 3 : 0.8], ['pass-scoop', c.L < 9 ? 2.4 : 0], ['clear-boot', clear ? 5 : 0.2], ['cross-outside', c.L < 14 && c.sp > 2 ? 0.8 : 0]]; return kicked(G, G.kickPick(wing ? 'cruzamento' : 'lançamento', p, L, c.B, c.to));
  },
  chip(G, p, o) { const c = ctx(G, p, o); return kicked(G, G.kickPick('cavada', p, [['shot-chip', 1]], c.B, c.to)); },
  shot(G, p, o) {
    const c = ctx(G, p, o), w = o.power ?? 0.8, T = G.tired, L = o.names ? o.names.map((n) => [n, 1]) : c.L > 6.5 ? [['shot-long', w > 0.9 ? 3 : 1], ['shot-instep', 3], ['shot-outside', 1.1], ['shot-placed', w < 0.85 ? 3 : 0.7]] : [['shot-placed', w < 0.75 ? 4 : 2.4], ['shot-instep', w > 0.7 ? 2.4 : 0.6], ['shot-toe', c.q < 1.3 ? 2 : 0.7 + T * 0.6], ['shot-outside', 1], ['shot-tap', c.L < 3.4 ? 3 : 0]]; return kicked(G, G.kickPick('chute', p, L, c.B, c.to));
  },
  header(G, p, o) { const B = G.D.ball, f = B.fl, y = f ? f.y : B.y, at = f ? { x: f.x, z: f.z } : { x: B.x, z: B.z }, far = hyp(face(p, o).x - at.x, face(p, o).z - at.z) * K1, c = G.pick('afasta', [['def-header', far > 6 ? 3 : 0.6], ['header-jump', 2], ['header-down', far < 6 ? 2 : 0.3], ['header-stand', y < 1.75 ? 2.4 : 0], ['pass-head', y < 1.85 && far < 9 ? 1.4 : 0]], p); if (!c) return null; const s = G.scale(p); return { name: c[0], opts: { meet: { x: at.x, y, z: at.z }, height: heightFor(c[0], y, s) } }; },
  control: () => null,
  tackle(G, p, o) {
    const B = G.D.ball, l = hyp(B.x - p.x, B.z - p.z), own = B.owner && B.owner !== p, f = Math.atan2(B.x - p.x, B.z - p.z), c = G.pick('desarme', [['tackle-stand', l < 1.7 ? 3 : 1], ['tackle-poke', 2.4], ['slide-clean', l > 1.45 && p.speed > 2.4 && own ? 1.5 : 0]], p); if (!c) return null; const m = G.r() < 0.5 ? 1 : -1; if (own) { const v = B.owner; G.D.at(PLAY[c[0]].c + 0.03, () => { if (B.owner === v || G.mute || v.out || G.busy(v, 0.3)) return; const n = G.pick('perdeu', [['stumble', v.speed > 2 ? 3 : 0.8], ['collide', v.speed < 2 ? 2 : 0.6], ['disbelief', 0.5], ['fall-side', c[0] === 'slide-clean' ? 2 : 0.3]], v); if (n) { const r = G.start(v, n[0], { side: m }, 'perdeu'); v.lock = G.D.t + Math.min(r.duration, 2.4) * (/^fall/.test(n[0]) ? 1 : 0.5); } }); }
    return { name: c[0], opts: { foot: m, reach: l + 0.1, meet: own || B.fl ? B : undefined, toward: { x: p.x + Math.sin(f) * 9, z: p.z + Math.cos(f) * 9 } } };
  },
  dive(G, p, o) {
    if (!o.toward && !o.side) return null; const dx = (o.toward?.x ?? p.x) - p.x, dz = (o.toward?.z ?? p.z) - p.z, r = o.reach !== undefined ? o.reach * (o.side || 1) : -dx * Math.cos(p.facing) + dz * Math.sin(p.facing), side = r >= 0 ? 1 : -1, reach = Math.abs(r), h = o.height ?? 0.4, meet = o.at; if (o.save && reach < 0.62) { const c = G.pick('corpo', [['gk-spread', h < 0.62 ? 3 : 1], ['gk-kick-save', h < 0.22 ? 3 : 0], ['gk-dive-low', h < 0.3 ? 1.5 : 0.2]], p); if (c) return { name: c[0], opts: { side: c[0] === 'gk-spread' ? -side : side, reach: 0.5, height: h, meet, toward: undefined } }; }
    return { name: 'gk-dive', opts: { side, reach: clamp(reach, 0.4, 2.9), height: h, hold: o.hold, meet, toward: undefined } };
  },
  catch(G, p) { const B = G.D.ball, l = hyp(B.x - p.x, B.z - p.z), high = B.y > 0.75, c = G.pick('agarra', high ? [['gk-catch-chest', 1], ['gk-catch-drop', 1]] : [['gk-scoop', 2], ['gk-smother', l > 1.7 ? 3 : 0]], p), f = Math.atan2(B.x - p.x, B.z - p.z); return c && { name: c[0], opts: { meet: B, toward: { x: p.x + Math.sin(f) * 9, z: p.z + Math.cos(f) * 9 } } }; },
  parry: () => ({ name: 'gk-tip-over', opts: {} }),
  slide(G, p, o) { const B = G.D.ball, own = B.owner && B.owner !== p, l = hyp(B.x - p.x, B.z - p.z), f = Math.atan2(B.x - p.x, B.z - p.z); return { name: 'slide-clean', opts: { foot: G.r() < 0.5 ? 1 : -1, reach: l, contact: 0.34, meet: own ? B : undefined, toward: { x: p.x + Math.sin(f) * 9, z: p.z + Math.cos(f) * 9 } } }; },
  punt(G, p, o) { return { name: 'gk-punt', opts: { foot: G.good(p), toward: o.toward } }; },
  'roll-out'(G, p, o) { const L = (o.toward ? hyp(o.toward.x - p.x, o.toward.z - p.z) : FL(6)) * K1, c = G.pick('reposição', [['gk-roll-out', L < 9 ? 3 : 1], ['gk-throw', L > 6 ? 3 : 0.6]], p); return c && { name: c[0], opts: { foot: 1, toward: o.toward } }; },
  'throw-in': (G, p, o) => (G.last.lateral === 'novo' ? ((G.last.lateral = ''), null) : ((G.last.lateral = 'novo'), { name: 'throw-stand', opts: { toward: o.toward } })),
  jump: (G, p, o) => ({ name: p.stance === 'wall' || /^wall/.test(p.stance) ? 'wall-jump' : 'header-duel', opts: { toward: o.toward, power: undefined }, power: o.power ?? 0.5 }),
  lament(G, p) {
    if (p.gk) { const c = G.pick('gk-triste', [['gk-beaten', 3], ['gk-rage', 1.6]], p); return c && { name: c[0], opts: {} }; } const mine = p === G.D.play?.hero, c = G.pick('lamento', [['hands-head', 3], ['disbelief', 2.2], ['face-shirt', 1.2], ['kick-air', p.speed < 2 ? 1.2 : 0], ['knees-drop', mine && p.speed < 2.6 ? 1.8 : 0.2], ['punch-grass', mine && p.speed < 1.5 ? 0.5 : 0]], p); return c && { name: c[0], opts: {} };
  },
  protest(G, p, o) { const c = G.pick('reclama', [['appeal', 2.4], ['innocent', p.speed < 1.5 ? 2.4 : 0.6], ['appeal-hand', 0.8]], p); return c && { name: c[0], opts: { toward: o.toward } }; },
  celebrate: (G, p, o) => (p.gk ? { name: 'gk-celebrate', opts: { style: o.style } } : null),
  fall(G, p) { if (p.stance === 'down') return null; const c = G.pick('queda', [['fall-side', 3], ['fall-roll', p.speed > 2.4 ? 3 : 0.6], ['fall-forward', p.speed > 2 ? 2 : 0.4], ['fall-back', p.speed < 1.2 ? 1.6 : 0], ['fall-sit', p.speed < 1.2 ? 1 : 0]], p); return c && { name: c[0], opts: { side: G.r() < 0.5 ? 1 : -1 } }; },
};
/** Pedidos ao trio de arbitragem. */
const OFICIAL = {
  advantage: (G, p) => (p.i === REF && p.speed > 1.2 ? { name: 'rf-play-on', opts: {} } : null),
  card: (G, p, o) => ({ name: o.color === 'red' ? 'rf-card-red' : 'rf-card-yellow', opts: { note: 0 } }),
  flag: (G, p) => (p.i === REF ? null : { name: 'ar-flag-offside', opts: { far: Math.round(clamp(Math.abs(G.D.ball.z - p.z) / BZ - 1, -1, 1)) } }),
};
