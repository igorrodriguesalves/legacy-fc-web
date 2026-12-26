// O vai e vem da arquibancada: quem trabalha nela, quem chega atrasado, quem desce no gol, quem vai embora cedo, a ola e os objetos do povo
// (cadeira de praia, guarda-chuva, carrinho de pipoca, vira-lata). Comandado pelo relógio, pelo placar e pelos cues que chegam em crowd.js.
import { rng } from './geo.js';
import { TYPE } from './crowd-brain.js';
import { staffLook } from './crowd-walk.js';
import { ID } from './crowd-clips.js';

const PI = Math.PI, H = PI / 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hopY = (u) => { u -= Math.floor(u); const t = (u - 0.14) / 0.72; return t > 0 && t < 1 ? 4 * t * (1 - t) : 0; };
/** Por nível: carrinho de pipoca, cadeiras de praia [x, z, giro], gente em cima do muro [x], banheiro químico, vira-lata. Coordenadas do estádio. */
const YARD = [
  { cart: [-15.7, -12.2, 0.25], chairs: [[-18.0, -2.1, H], [-18.0, -1.2, H], [-18.05, 0.7, H], [18.0, 0.6, -H], [18.0, 1.5, -H], [18.05, 3.1, -H], [-4.75, -12.0, 0], [4.7, -12.0, 0], [10.3, -11.95, -0.1], [11.2, -12.0, -0.15]], wall: [-13.2, -12.55, -5.85, 9.15], loo: [-13.4, -17.2, 0.1], dog: [-17.85, 1.75, H], z: -11.42 },
  { cart: [-14.0, -13.6, 0.5], chairs: [], wall: [-11.9, -4.7, 11.8], loo: [15.4, -17.6, -0.1], dog: [14.0, -12.4, 0.2], z: 0 },
  { cart: [20.9, -10.6, -H], chairs: [], wall: [], loo: [-22.6, 9.6, H], dog: null, z: 0 },
];
const CALM = new Set(['base', 'attack', 'worry', 'support', 'relief', 'rest', 'boo']); // humores em que cabe um pregão
const PARASOL = [2, 4, 9, 8, 0, 0];

export class Life {
  constructor(atm) { this.A = atm; this.hopId = ID['umbrella-hop']; this.lv = 0; this.goal = 0; this.crew = []; this.busy = []; this.n = 0; this.later = []; this.shade = []; this.pet = null; this.min = 0; this.half = 1; this.sc = [0, 0]; this.waved = 0; this.next = 30; this.vend = []; this.put = (kind, x, y, z, ry) => this.staff(kind, x, y, z, ry); atm.brain.onAisle = (...a) => this.aisle(...a); atm.brain.onOla = (laps, lap) => this.say({ what: 'ola', laps, lap }); atm.walkers.onSell = (w) => this.cry(w); this.told = [0, 0]; this.cried = -99; }
  get w() { return this.A.walkers; }
  /** Lugares já ocupados por objetos ou por quem trabalha: ninguém da torcida nasce em cima. */
  taken(x, z) { for (const q of this.busy || []) if (Math.abs(q[0] - x) < q[2] && Math.abs(q[1] - z) < q[3]) return true; return false; }

  /** Antes da torcida: quem tem lugar marcado (cadeira, muro, guarda-chuva) entra na lista P. Devolve os objetos fixos para crowd-raiz.js. */
  stage(P, lv, f, r, empty) {
    this.w.clear(); this.later.length = 0; this.shade.length = 0; this.vend.length = 0; this.pet = null; this.crew = []; if (this.key !== lv) { this.key = lv; } const { x: ox, z: oz } = this.A.o, Y = YARD[lv], out = []; if (!Y || empty) return out; const free = (x, z) => !P.some((q) => q.y < 0.1 && Math.abs(q.x - ox - x) < 0.5 && Math.abs(q.z - oz - z) < 0.5);
    for (const [x, z, a] of Y.chairs) { if (r() > 0.55 + 0.5 * f || !free(x, z) || this.A.sec?.hit?.(x, z)) continue; out.push({ kind: 'chair', x, z, ry: a, k: Math.floor(r() * 4) }); P.push({ x: ox + x, y: 0, z: oz + z, ry: a, away: false, stand: false, card: 0, hip: 0.47, type: TYPE.chair }); }
    for (const x of Y.wall) if (r() < 0.5 + 0.5 * f) P.push({ x: ox + x, y: 0, z: oz - 11.74, ry: 0, away: x > 9 && lv === 0, stand: false, card: 0, hip: 0.95, type: TYPE.wall });
    if (Y.loo) out.push({ kind: 'loo', x: Y.loo[0], z: Y.loo[1], ry: Y.loo[2] }, { kind: 'loo', x: Y.loo[0] + (Math.abs(Y.loo[2]) > 1 ? 0 : 1.35), z: Y.loo[1] + (Math.abs(Y.loo[2]) > 1 ? 1.35 : 0), ry: Y.loo[2] }); return out;
  }
  /** Chamado antes de preencher a beira do campo. */
  reserve(lv) { const Y = YARD[lv], B = this.busy = []; if (!Y) return; for (const [x, z] of Y.chairs) B.push([x, z, 0.62, 0.62]); if (Y.cart) B.push([Y.cart[0], Y.cart[1], 1.3, 1.1]); if (Y.dog) B.push([Y.dog[0], Y.dog[1], 0.5, 0.5]); }

  /** Depois da torcida: guarda-chuvas, vendedores e o pessoal atrás do gol. */
  fill(spots, lv, f, rows) {
    const A = this.A, B = A.brain, { x: ox, z: oz } = A.o, r = rng(900 + lv), W = this.w; this.rows = rows; this.lv = lv; this.shade.length = 0; if (A.A?.closedDoors) return;
    // Guarda-chuva contra o sol: só em quem não tapa ninguém (fileiras do alto e fundo da geral).
    let want = Math.round(PARASOL[lv] * (0.4 + 0.6 * f)); if (want) { const top = Math.max(...spots.map((s) => s.y)); for (let g = 0; g < 900 && want > 0; g++) { const i = Math.floor(r() * B.n), p = B.P[i]; if (!p || B.type[i] || p.org || p.away || B.looks[i].body < 0) continue; const back = p.y > 0.3 ? p.y > top * 0.55 : Math.abs(p.x - ox) > (lv ? 20.6 : 19.2) || p.z - oz < -14; if (!back || this.shade.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.7)) continue; B.type[i] = TYPE.umbrella; B.looks[i].hat = 0; this.shade.push({ i, x: p.x, y: p.y, z: p.z, ry: p.ry + B.looks[i].yaw, s: B.looks[i].s, col: [[0.7, 0.05, 0.04], [0.02, 0.2, 0.45], [0.75, 0.5, 0.05], null][want % 4] || A.cols[0][0] }); want--; } }
    this._crew(spots, lv, r); this._vendors(lv, r, f); const Y = YARD[lv]; if (Y?.dog) this.pet = { x: ox + Y.dog[0], y: 0, z: oz + Y.dog[1], ry: Y.dog[2], t: 0 }; if (lv < 3) this._kids(lv, r);
    void W;
  }
  /** Um de colete, parado, virado para ry. role: steward, police, ballboy. */
  staff(role, x, y, z, ry, o = {}) { const { x: ox, z: oz } = this.A.o, i = this.n++, kid = role === 'ballboy', w = this.w.add({ look: staffLook(role, i), x: ox + x, y: y || 0.02, z: oz + z, ry, s: kid ? 0.76 : 1, clip: kid ? 'behind' : ['behind', 'cross', 'hips'][i % 3], tag: 'crew', role, ...o }); if (w) { w.home = ry; this.crew.push(w); } return w; }
  /** Atrás dos gols e nos cantos. Se o estádio disser onde (spots.guards e spots.ballboys: [x, z] ou { x, z, y?, ry? }), vale o que ele disser. */
  _crew(spots, lv, r) {
    const A = this.A, S = A.A, hot = S && (S.hype > 0.5 || S.tension > 0.6), at = (q) => (Array.isArray(q) ? { x: q[0], z: q[1] } : q), G = spots.guards || spots.stewards, K = spots.ballboys; void r;
    // Sem pontos do estádio: a faixa entre a linha de fundo e as placas, fora da rede, dos dois lados de cada meta.
    const gx = [17.5, 18.2, 17.0, A.hint.edge && Math.abs(A.hint.spot?.[0]?.z || 0) > 14 ? 16.95 : 16.95, 16.75, 16.75][lv], line = G ? G.map(at) : [-1, 1].flatMap((s) => (lv < 1 ? [] : lv < 3 ? [3.5, -7.1] : [-3.5, 3.6, -6.9, 7.0]).map((z) => ({ x: s * gx, z: z * s })));
    line.forEach((q, k) => this.staff(hot && k % 3 === 1 ? 'police' : 'steward', q.x, q.y || 0.09, q.z, q.ry ?? (Math.sign(q.x) * H + (k % 2 ? 0.35 : -0.25)))); const kids = K ? K.map(at) : [[-16.8, -5.2], [16.8, -5.3], [-16.8, 5.4], [16.8, 5.2]].map(at); kids.forEach((q, k) => this.staff('ballboy', q.x, q.y || 0.1, q.z, q.ry ?? Math.atan2(-q.x, -q.z * 0.4), { ball: k % 2 === 0 }));
  }
  _vendors(lv, r, f) {
    const { x: ox, z: oz } = this.A.o, W = this.w, B = this.A.brain, Y = YARD[lv]; let n = this.n; const sell = (w) => { const i = B.near(w.x, w.z, 1.5); if (i >= 0) { B.gesture(i, 'hail', 2.2); this.toss(w, i); } };
    if (Y?.cart) { const [x, z, a] = Y.cart, w = W.add({ look: staffLook('popcorn', n++), x: ox + x, y: 0.02, z: oz + z, ry: a, clip: 'push-idle', tag: 'vendor', gear: { kind: 'cart' } }); if (w) w.home = a; }
    if (Y?.z) { const y = 0.08, z = oz + Y.z, a = ox - 4.4, b = ox + 4.6; W.add({ look: staffLook('vendor', n++), x: a, y, z, ry: H, tag: 'vendor', gear: { kind: 'icebox', col: [0.03, 0.22, 0.42] }, loop: true, steps: [{ x: ox - 1, y, z, clip: 'tray' }, { wait: 3.4, clip: 'sell', ry: PI }, { do: sell }, { wait: 2.2, clip: 'tray-idle', ry: PI }, { x: b, y, z, clip: 'tray' }, { wait: 3, clip: 'sell', ry: PI }, { do: sell }, { wait: 1.6, clip: 'tray-idle', ry: PI }, { x: a, y, z, clip: 'tray' }, { wait: 5, clip: 'tray-idle', ry: PI }] }); }
    if (lv < 3) { const s = lv === 1 ? 1 : -1, x = ox + s * [20.7, 21.6, 21.9][lv], y = 0.02; W.add({ look: staffLook('vendor', n++), x, y, z: oz + 7, ry: PI, tag: 'vendor', gear: { kind: 'candy' }, loop: true, steps: [{ x, y, z: oz + 2, clip: 'tray' }, { wait: 5, clip: 'tray-idle', ry: -s * H }, { x, y, z: oz - 5.5, clip: 'tray' }, { wait: 6, clip: 'tray-idle', ry: -s * H }, { x, y, z: oz + 7, clip: 'tray' }, { wait: 4, clip: 'tray-idle', ry: -s * H }] }); }
    // Nas escadas: atrás dos gols primeiro, depois no meio do lado do fundo.
    const C = this.rows.chains.filter((c) => c[0].y < 3 && c[0].z < 9), score = (c) => { const x = c[0].x, z = c[0].z; return Math.abs(x) > 17 ? Math.abs(z) * 0.8 : 3 + Math.abs(Math.abs(x) - 6) * 0.5; }; C.sort((a, b) => score(a) - score(b)); const used = [], kinds = ['icebox', 'tray', 'icebox', 'tray', 'candy']; for (const c of C) { if (used.length >= [0, 1, 2, 4, 5, 5][lv]) break; if (used.some((u) => Math.hypot(u[0].x - c[0].x, u[0].z - c[0].z) < 4.5)) continue; const k = used.push(c) - 1, kind = kinds[k], N = c.length, P = c.map((q) => ({ x: ox + q.x, y: q.y - 0.02, z: oz + q.z })), ry = c[0].ry, steps = [], go = (i) => steps.push({ ...P[i], clip: 'tray' });
      const stop = (i, s) => { go(i); steps.push({ wait: 2.6 + r() * 1.6, clip: 'sell', ry: ry + s * 1.25 }, { do: sell }, { wait: 1.2 + r() * 1.5, clip: 'tray-idle', ry }); }; const a = 1 + Math.floor(r() * 2), b = Math.min(N - 2, a + 2 + Math.floor(r() * 2)); stop(a, 1); if (b > a) stop(b, -1); go(N - 1); steps.push({ wait: 3 + 3 * r(), clip: 'tray-idle', ry }); if (b > a) stop(a + 1, -1); go(0); steps.push({ wait: 2 + 2 * r(), clip: 'sell', ry: ry + 0.6 });
      const i0 = k % 2 ? N - 1 : Math.floor(N / 2); W.add({ look: staffLook('vendor', n++), ...P[i0], ry, tag: 'vendor', gear: { kind, col: kind === 'icebox' ? [[0.03, 0.22, 0.42], [0.55, 0.04, 0.03]][k % 4 ? 1 : 0] : null }, loop: true, steps }); }
    this.n = n; void f;
  }
  /** Menino correndo atrás do outro na beira do campo. */
  _kids(lv, r) { const { x: ox, z: oz } = this.A.o, W = this.w, L = [[-19.9, -7.5, -19.9, 7.6], [21.2, 9.6, 21.2, -5], [-22.4, -8.5, -22.4, 6]][lv], B = this.A.brain, look = (k) => { const i = B.looks.findIndex((q, j) => j > k * 17 && q && q.body < 0 && B.type[j] === TYPE.kid); return i < 0 ? { ...staffLook('ballboy', 5 + k) } : { ...B.looks[i], hat: 0 }; }; for (let k = 0; k < 2; k++) { const [x0, z0, x1, z1] = L, y = 0.02, d = k * 1.3, p = (x, z, c, v) => ({ x: ox + x, y, z: oz + z, clip: c, v }); W.add({ look: look(k), s: 0.62 + 0.06 * k, x: ox + x0, y, z: oz + z0 - d, ry: 0, tag: 'kid', loop: true, steps: [p(x1, z1, k ? 'run-arms' : 'run', 2.6 - 0.15 * k), { wait: 1.1 + k * 0.5, clip: k ? 'kid-jump' : 'kid-spin' }, p(x0 + 0.5, (z0 + z1) / 2, 'run', 2.4), { wait: 2.6 + 2 * r(), clip: k ? 'kid-jump' : 'peek', ry: x0 < 0 ? H : -H }, p(x0, z0 - d, k ? 'run' : 'run-arms', 2.5), { wait: 1.5 + 2 * r(), clip: 'kid-spin' }] }); } }
  /** O picolé (ou o cone) voa da mão do vendedor para a do freguês, que depois come. */
  toss(w, i) { const A = this.A, p = A.brain.P[i], T = 0.55; if (!p || A.items.length > 40) return; const q = { kind: 'cup', x0: w.x, y0: w.y + 1.7, z0: w.z, x1: p.x, y1: p.y + 1.5, z1: p.z, t0: A.t, T, h: 0.5, spin: 5, tilt: 0, ry: 0, up: 0, s: 0.8, col: null, gone: A.t + T + 0.03 }; A.items.push(q); this.at(1.2, () => A.brain.gesture(i, 'eat', 5)); }
  at(s, fn) { this.later.push({ t: this.A.t + s, fn }); }

  /** A festa vai começar: um tanto do povo ainda está na fila lá fora. */
  open() { const A = this.A, h = A.A?.hype || 0; this.waved = 0; this.next = A.t + 26; this.min = 0; this.half = 1; this.sc = [0, 0]; this.told = [0, 0]; this.cried = -99; this.over = null; if (!A.A?.closedDoors) A.brain.setLate(clamp(0.13 - 0.1 * h, 0.03, 0.13), 24); }

  // ---- Avisos para o som: { type: 'stand', what: 'ola' | 'exit' | 'vendor' }
  say(q) { this.A.emit({ type: 'stand', ...q }); }
  /** Pregão: no máximo um a cada 24 s no estádio inteiro (o som aceita um a cada 22), e nunca com a torcida em suspense ou em festa. */
  cry(w) { const A = this.A; if (A.t - this.cried < 24 || A.t - A.keyAt < 8 || !CALM.has(A.side[0].name)) return; this.cried = A.t; this.say({ what: 'vendor', x: +A._cueX(w.x - A.o.x).toFixed(2) }); }
  /** Gente indo embora de vez. Só avisa quando a fração sobe um degrau de 10%; abaixo de 15% ninguém nota. O intervalo não passa por aqui: aquele povo volta. */
  leave(g, k, rate, sad) { const A = this.A, B = A.brain, i = g === 1 ? 1 : 0, s = k < 0.15 ? 0 : Math.round(k * 10); B.setExit(g, k, rate, sad); if (g === 2 || s <= this.told[i] || !B.count?.[i]) return; this.told[i] = s; this.say({ what: 'exit', side: i ? 'away' : 'home', k: s / 10 }); }

  // ---- Relógio e placar
  moment({ minute = 0, half = 1 }) { const m = Math.max(0, +minute || 0), B = this.A.brain; if (m === this.min && half === this.half) return; if (m > 24 && B.late && !B.late.on) { B.late.on = true; B.late.t0 = -99; B.late.dur = 1; } this.min = m; this.half = half; this.exits(); }
  score(h, a) { if (h === this.sc[0] && a === this.sc[1]) return; this.sc = [h, a]; this.exits(); }
  /** Quem já quer ir embora: depende do placar, do minuto e do tamanho do jogo. A organizada fica. */
  exits() {
    const A = this.A, B = A.brain, m = this.min; if (!A.ready || A.sitTo > 0.5 || this.over) return; const h = A.A?.hype || 0, d = this.sc[0] - this.sc[1], need = (k) => { const [m0, top] = k <= -4 ? [52, 0.62] : k === -3 ? [58, 0.46] : k === -2 ? [70, 0.26] : k === -1 ? [84, 0.09] : k >= 3 ? [80, 0.07] : [90, 0]; return !top || m < m0 ? 0 : top * (0.3 + 0.7 * clamp((m - m0) / (90 - m0), 0, 1)) * (1 - 0.5 * h); };
    const N = Math.max(4, B.n / 60); this.leave(0, need(d), N, d < 0); this.leave(1, need(-d) * 0.5, N, d > 0); this.leave(2, need(d) * 0.2, N, d < 0);
  }
  cue(type, d, a) {
    const A = this.A, B = A.brain, r = A.rand; switch (type) {
      case 'kickoff': B.letIn(); this.over = null; if (this.rest) { this.rest = false; B.comeBack(9); this.w.dropTag('queue'); } break;
      case 'goal': this.at(0.5, () => this.rush(a)); this.react(a, 'goal'); if (this.pet) this.pet.t = 2.6; break;
      case 'halftime': this.rest = true; B.setExit(0, 0.3, B.n / 11, false); B.setExit(1, 0.24, B.n / 11, false); B.setExit(2, 0.2, B.n / 11, false); this.queue(); break;
      case 'fulltime': { this.over = true; const w = d.winner === 'home' ? 0 : d.winner === 'away' ? 1 : -1, k = (i) => (w < 0 ? 0.45 : w === i ? 0.1 : 0.72), go = () => { const N = B.n / 16; this.leave(0, k(0), N, w === 1); this.leave(1, k(1), N, w === 0); this.leave(2, k(0) * 0.5, N, w === 1); }; this.at(2.4, go); break; }
      case 'keyplay': if (d.phase === 'strike' || d.phase === 'setup') this.react(a, d.phase); break;
      case 'miss': case 'save': this.react(1 - a, 'save'); break;
      default:
    } void r;
  }
  /** O pessoal de colete reage: o gandula vibra com o time da casa, um segurança espia o campo e volta, os outros não tiram o olho da torcida. */
  react(side, what) {
    const W = this.w, hold = (w, clip, dur, ry) => { W.pose(w, clip); if (ry !== undefined) w.ry = ry; w.busy = this.A.t + dur; }; this.crew.forEach((w, i) => { if (w.dead) return; if (w.role === 'ballboy') { if (what === 'goal') hold(w, side ? 'hold' : i % 2 ? 'kid-jump' : 'jump-fist', side ? 3 : 4.2); else if (what === 'setup') hold(w, i % 2 ? 'rise' : 'nails', 9); else if (what === 'strike') hold(w, 'tiptoe', 2); else if (what === 'save') hold(w, side ? 'hold' : 'applaud', 2.2); } else if ((what === 'strike' || what === 'goal') && i % 3 === 0 && w.tag === 'crew' && Math.abs(w.x) > 16) hold(w, 'behind', what === 'goal' ? 2.4 : 1.8, w.home + PI); else if (what === 'goal' && w.role === 'police') hold(w, 'hips', 5); });
  }
  /** O povo desce os degraus para comemorar junto da mureta, e volta. */
  rush(g) {
    const A = this.A, B = A.brain, W = this.w, { x: ox, z: oz } = A.o, C = this.rows?.chains; if (!C?.length || A.A?.closedDoors || (g === 0 && A.A?.protest)) return; const L = C.filter((c) => c.length > 3 && c[0].z < 9 && c[0].y < 3.2); let n = 0; for (const c of L) { if (n >= 5) break; let k = 0; for (let i = 0; i < B.n && k < 3; i++) { if (B.st[i] || B.type[i] > TYPE.fan || !B.to[i] || Math.abs(B.to[i]) > 1.5 || (B.grp[i] === 1) !== (g === 1)) continue; const p = B.P[i], j = c.findIndex((q) => Math.abs(q.y - p.y) < 0.15), q = c[j]; if (j < 2 || Math.hypot(ox + q.x - p.x, oz + q.z - p.z) > 1.7) continue;
      B.st[i] = 1; B.next[i] = Infinity; A.mass.lay[i].hide(A.mass.slot[i]); const at = (m, s = 0) => ({ x: ox + c[m].x + Math.cos(c[m].ry) * s, y: c[m].y, z: oz + c[m].z - Math.sin(c[m].ry) * s }), e = k, side = (k - 1) * 0.42, back = () => { B.st[i] = 0; A.mass.lay[i].show(A.mass.slot[i]); B.next[i] = A.t; }; const w = W.add({ look: B.looks[i], s: B.looks[i].s, x: p.x, y: p.y, z: p.z, ry: p.ry, tag: 'rush', done: (v) => { W.drop(v); back(); }, steps: [{ ...at(j), clip: 'run-arms' }, { ...at(Math.min(e, j - 1), side), clip: 'run-arms', v: 2.3 }, { wait: 2.6 + 1.4 * A.rand(), clip: ['jump', 'roar-up', 'jump-fist'][k], ry: c[0].ry }, { wait: 1 + A.rand(), clip: 'applaud-up', ry: c[0].ry }, { ...at(j), clip: 'walk' }, { x: p.x, y: p.y, z: p.z, clip: 'walk' }] }); if (!w) back(); k++; } if (k) n++; }
  }
  /** Fila no intervalo: banheiro químico no campo pequeno, boca de acesso no estádio grande. */
  queue() { const A = this.A, Y = YARD[this.lv], B = A.brain, { x: ox, z: oz } = A.o, W = this.w, one = (x, y, z, ry, k) => { const q = B.looks[(k * 37 + 11) % Math.max(1, B.n)]; if (!q || q.body < 0) return; W.add({ look: q, s: q.s, x, y, z, ry, tag: 'queue', clip: ['hold-it', 'text', 'cross', 'hold-it', 'hips', 'idle'][k % 6] }); }; if (Y?.loo) { const [x, z, a] = Y.loo, s = Math.sin(a), c = Math.cos(a); for (let k = 0; k < 6; k++) this.at(0.8 + k * 0.7, () => one(ox + x + s * (1.3 + k * 0.62), 0.02, oz + z + c * (1.3 + k * 0.62), a + PI, k)); return; } const L = this.rows.chains.filter((c) => c.some((q) => q.w > 2) && c[0].z < 9).slice(0, 3); L.forEach((c, m) => { const top = c.findLastIndex ? c.findLastIndex((q) => q.w > 2) : 2; for (let k = 0; k < 5; k++) { const q = c[top + 1 + k]; if (q) this.at(1.5 + k * 0.8 + m * 0.4, () => one(ox + q.x, q.y - 0.02, oz + q.z, q.ry, k + m * 3)); } }); }
  /** O que acontece no corredor quando alguém sai do lugar ('out'), chega ('in') ou larga a beira do campo ('floor'). Devolve true se cuidou dele. */
  aisle(i, how, sad, wait = 0) {
    const A = this.A, B = A.brain, W = this.w, p = B.P[i], q = B.looks[i], { x: ox, z: oz } = A.o, room = W.left > 26; if (how === 'floor') { if (!room || this.lv > 2) return this.lv < 3; const ax = Math.abs(p.x - ox) > 17.5, s = Math.sign(ax ? p.x - ox : p.z - oz), y = 0.02, out = ax ? { x: ox + s * 23.6, y, z: p.z + (p.z > oz ? 3 : 2) } : s < 0 ? { x: p.x * 1.06, y, z: oz - 18.6 } : { x: p.x * 1.05, y, z: oz + 18.4 }; W.add({ look: q, s: q.s, x: p.x, y, z: p.z, ry: p.ry, tag: 'exit', done: (w) => W.drop(w), steps: [{ wait: 0.6, clip: sad ? 'wave-off' : 'idle' }, { ...out, clip: sad ? 'sad-walk' : 'walk' }] }); return true; }
    const c = this._stair(p, B.to[i]); if (!c) return false; const [C, k] = c, at = (m) => ({ x: ox + C[m].x, y: C[m].y - 0.02, z: oz + C[m].z });
    if (how === 'out') { if (room && p.z - oz < 9) this.at(wait - 0.15, () => { const mouth = C.findIndex((v) => v.w > 2), up = mouth < 0 || k > mouth, steps = []; for (let m = k; up ? m < C.length : m >= 0; m += up ? 1 : -1) { steps.push({ ...at(m), clip: sad ? 'sad-walk' : 'walk' }); if (m === mouth) break; } W.add({ look: q, s: q.s, ...at(k), ry: p.ry + (B.to[i] > 0 ? H : -H), tag: 'exit', done: (w) => W.drop(w), steps }); }); return true; }
    if (how === 'in' && room && p.z - oz < 9) { const top = C.length - 1, steps = []; for (let m = top; m >= k; m--) steps.push({ ...at(m), clip: 'walk' }); steps.splice(Math.max(0, steps.length - 2), 0, { wait: 1.3, clip: 'shade', ry: p.ry + 0.6 }); steps.push({ wait: 0.7, clip: 'peek', ry: p.ry + (B.to[i] > 0 ? -H : H) * 0.8 }); return !!W.add({ look: q, s: q.s, ...at(top), ry: p.ry, tag: 'late', done: (w) => { W.drop(w); B.arrive(i); }, steps }); } return false;
  }
  /** Escada mais perto de quem está em p com o corredor a `to` de distância: [corrente, degrau]. */
  _stair(p, to) { const { x: ox, z: oz } = this.A.o, x = p.x - ox + Math.cos(p.ry) * to, z = p.z - oz - Math.sin(p.ry) * to; let b = null, bd = 0.9; for (const c of this.rows.chains) for (let k = 0; k < c.length; k++) { if (Math.abs(c[k].y - p.y) > 0.15) continue; const d = Math.hypot(c[k].x - x, c[k].z - z); if (d < bd) { bd = d; b = [c, k]; } } return b; }

  // ---- Atrás do gol
  /** Onde fica a arquibancada atrás de um gol, para a câmera. */
  behind(g) { const { x: ox, z: oz } = this.A.o, L = this.A.P.filter((p) => (p.x - ox) * g > 17 && Math.abs(p.z - oz) < 8); if (!L.length) return null; const x = L.map((p) => Math.abs(p.x - ox)), y = L.map((p) => p.y); return { x: g * Math.min(...x), y: Math.min(...y), top: Math.max(...y), rows: new Set(y.map((v) => v.toFixed(1))).size, facing: -g * H, away: L.filter((p) => p.away).length / L.length, people: L.length }; }

  update(dt) {
    const A = this.A, t = A.t, L = this.later; for (let k = L.length - 1; k >= 0; k--) if (L[k].t <= t) { const [q] = L.splice(k, 1); q.fn(); } for (const w of this.crew || []) if (w.busy && t > w.busy) { w.busy = 0; w.ry = w.home; this.w.pose(w, w.role === 'ballboy' ? (w.i % 2 ? 'behind' : 'hips') : ['behind', 'cross', 'hips'][w.i % 3]); }
    for (let k = A.items.length - 1; k >= 0; k--) if (A.items[k].gone && t > A.items[k].gone) A.items.splice(k, 1); if (this.pet?.t > 0) this.pet.t -= dt;
    // Ola: estádio grande e cheio, jogo resolvido ou morno, ninguém no ataque.
    if (this.lv > 2 && this.waved < 2 && t > this.next && this.min > 18 && this.min < 84 && this.half) { this.next = t + 5; const S = A.side, calm = S[0].name === 'base' && S[1].name === 'base', d = this.sc[0] - this.sc[1]; if (calm && A.args?.[4] > 0.62 && !A.A?.protest && !(A.sitTo > 0.5) && A.intensity < 0.62 && d >= 0 && A.rand() < (d > 1 ? 0.5 : 0.2)) { this.waved++; this.next = t + 40; A.brain.startOla({ laps: 2, lap: 7 + this.lv * 0.4, dir: A.rand() < 0.5 ? 1 : -1, a0: A.rand() * 6.28 }); } }
  }
  /** Guarda-chuvas e o vira-lata, um a um, no Gear. */
  draw(G, beat, t) { const B = this.A.brain; for (const q of this.shade) { if (B.st[q.i]) continue; const s = Math.sin(q.ry), c = Math.cos(q.ry), up = B.cur[q.i] === this.hopId ? hopY(beat) * 0.12 : 0, k = q.s; G.put('umbrella', q.x - c * 0.08 * k + s * 0.24 * k, q.y + (1.3 + up) * k, q.z + s * 0.08 * k + c * 0.24 * k, q.ry, { s: k, col: q.col, rx: 0.1 + 0.03 * Math.sin(t * 1.1 + q.x), rz: 0.05 * Math.sin(t * 0.8 + q.z) }); } const p = this.pet; if (p) G.put('dog', p.x, p.y + (p.t > 0 ? Math.abs(Math.sin(p.t * 9)) * 0.16 : 0), p.z, p.ry + (p.t > 0 ? 0.5 * Math.sin(p.t * 7) : 0.05 * Math.sin(t * 5) + 0.3 * Math.sin(t * 0.4)), { s: 1.15 }); }
  /** O bandeirão passa por cima das cabeças: aberto, vai sendo levado de mão em mão para o lado. */
  slide(q) { const A = this.A, b = this.big; if (!b || q < 0.01) return; const T = A.bigTo - A.bigFrom, u = clamp((A.t - A.bigFrom - 1) / Math.max(1, T - 0.6), 0, 1), d = b.pass * u * u * (3 - 2 * u), C = A.mass.U.uCover.value; A.big.U.uTop.value.x = b.x + d; C.x = b.a + d; C.y = b.b + d; }
  dispose() { this.w.clear(); this.later.length = 0; }
}
