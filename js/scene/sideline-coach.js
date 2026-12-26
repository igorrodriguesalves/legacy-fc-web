// Os treinadores na área técnica e os auxiliares (docs/BEIRA.md). O treinador é ator do diretor (COACH, COACH2): aqui só se escolhe o que ele faz com a bola rolando, pelo
// placar, pelo relógio e por quem ataca. Quem está perdendo cobra e aponta, quem está ganhando pede calma, quem leva três no fim some no banco. Gestos: docs/ANIMACOES.md.
import { BZ, REAL, V, COACH, X as FX } from './director/const.js';
import { STANCES } from './actors-moves.js';
import { BEIRA, sel } from './scale.js';

const TEC = BEIRA.tecnico, FREE = sel(3.2, 0.8);          // até onde ele anda na área técnica, para cada lado
const SAY = {
  aperto: ['coach-shout', 'coach-push-up', 'coach-push-up', 'tap-watch', 'coach-disbelief'],
  perdendo: ['coach-shout', 'coach-push-up', 'coach-disbelief', 'coach-eyes', 'clap'],
  empate: ['coach-shout', 'coach-eyes', 'coach-squeeze', 'coach-push-up', 'clap'],
  ganhando: ['calm-down', 'clap', 'coach-eyes', 'coach-fist'],
  segurando: ['calm-down', 'coach-squeeze', 'calm-down', 'coach-eyes', 'coach-shout'],
  defesa: ['coach-squeeze', 'coach-eyes', 'coach-shout'],
};
const COMMANDS = {
  aperto: 'coach-width', perdendo: 'coach-switch', empate: 'coach-width',
  ganhando: 'coach-hold', segurando: 'coach-hold', defesa: 'coach-squeeze',
};
export class Coaches {
  constructor(S) { this.S = S; this.x = TEC.x; this.reset(); }
  reset() { this.c = [0, 1].map((t) => ({ next: 2 + t * 1.7, calls: t, sit: '', last: '' })); this.hot = null; }
  get D() { return this.S.m.D; }
  say(t, n, o) {
    const D = this.D, p = D.P[COACH + t]; if (p.out || p.lock > D.t + 0.5) return 0;
    p.task = null; p.free = false; D.stance(p, 'play');
    const aim = o?.toward || D.ball;
    D.actors.goTo(p.i, p.x, p.z, { face: aim, speed: 0, stopAt: 0.3 }); D.actors.lookAt(p.i, aim.x, aim.z);
    const r = D.act(p, n, o || {}); p.lock = D.t + r.duration * 0.96; this.c[t].next = this.S.t + r.duration + 1.5 + this.S.rand() * 3; return r.duration;
  }
  /** O alvo de uma tarefa de campo é limitado à linha do bandeirinha. O técnico anda na faixa atrás dele. */
  walk(p, x, z, speed) {
    const D = this.D; p.task = null; p.free = false;
    D.actors.goTo(p.i, x, z, { speed, stopAt: 0.15 }); p.lock = D.t + Math.hypot(x - p.x, z - p.z) / speed + 0.45;
  }

  /** Dez vezes por segundo, com a bola rolando. */
  think() {
    const { S, D } = this, T = S.t, min = S.minute, r = S.rand; for (let t = 0; t < 2; t++) {
      const p = D.P[COACH + t], c = this.c[t]; if (p.out) continue; p.dt = 3; /* o cérebro do diretor não escolhe gesto por ele enquanto a beira está viva */ const d = S.lead(t), s = t ? 1 : -1, gone = REAL && ((d <= -3 && min >= 62) || (d <= -2 && min >= 84));
      if (gone || c.sit) { if (this.bench(t, p, c, gone)) continue; } if (p.lock > D.t || T < c.next) continue;
      const poss = D.poss, foe = poss === 1 - t && D.ball.x * D.dir(1 - t) > FX(5), late = min >= 75, K = foe && d >= 0 ? 'defesa' : d < 0 ? (late ? 'aperto' : 'perdendo') : d > 0 ? (late && d < 3 ? 'segurando' : 'ganhando') : late ? 'aperto' : 'empate', tense = d < 0 || late;
      if (r() < (tense ? 0.62 : 0.42)) { const L = SAY[K].filter((n) => n !== c.last), pick = L[Math.floor(r() * L.length)];
        const alt = COMMANDS[K], n = !S.m.reduced && ++c.calls % 3 === 0 && c.last !== alt ? alt : pick;
        c.last = n; D.stance(p, 'play'); this.hot = t; this.say(t, n); if (tense) c.next -= 1.2; continue; }
      if (r() < (tense ? 0.7 : 0.4)) { const x = s * TEC.x + (r() * 2 - 1) * FREE; D.stance(p, tense ? 'sh-coach-pace' : 'play'); this.walk(p, x, -TEC.z + sel(0.7, 0.1) * r(), V.walk * (tense ? 1.05 : 0.8)); c.next = T + Math.abs(x - p.x) / V.walk + 1.2; }
      else { p.task = null; D.stance(p, d > 0 ? 'sh-coach-cross' : r() < 0.35 ? 'sh-coach-squat' : 'sh-coach-cross'); c.next = T + 3.5 + r() * 4; }
    }
  }
  /** Goleada nas costas: vai para o banco de cabeça baixa e fica lá, com a perna balançando. Um gol dele o traz de volta. */
  bench(t, p, c, gone) {
    const { S, D } = this, Q = S.seat, s = t ? 1 : -1, x = s * (Q.x - 3.1), front = Q.z + 0.85;
    if (!gone) { if (c.sit) { D.stance(p, 'play', {}); this.walk(p, s * TEC.x, -TEC.z, V.jog); } c.sit = ''; c.next = S.t + 3; return false; }
    if (!c.sit) { if (p.lock > D.t) return true; c.sit = 'go'; c.until = S.t + 12; D.stance(p, 'sh-walk-sad'); this.walk(p, x, front, V.walk * 0.85); return true; }
    if (c.sit === 'go') { if (Math.hypot(p.x - x, p.z - front) < 0.5 || S.t > c.until) { c.sit = 'on'; p.task = null; D.place(p, x, Q.z, 0); p.tx = x; p.tz = Q.z; p.ts = 0; D.stance(p, 'sh-bench', { v: 0, tense: 1, height: Q.h }); D.actors.settle?.(p.i); } return true; }
    if (p.stance !== 'sh-bench') { c.sit = ''; return true; } /* uma cena o tirou de lá: volta andando */ p.lock = Math.max(p.lock, D.t + 1); return true;
  }
  goal(t, late) { const D = this.D; for (const k of [t, 1 - t]) { const p = D.P[COACH + k], c = this.c[k]; if (p.out || D.cuts?.cur?.S.used.has(p.i)) continue; if (c.sit === 'on') { if (k !== t) continue; this.bench(k, p, c, false); } p.lock = 0; D.stance(p, 'play'); this.say(k, k === t ? 'coach-leap' : late ? 'coach-knees' : 'coach-disbelief', { sad: k !== t }); } this.hot = 1 - t; }
  /** A defesa olha para o seu goleiro. Aplaude a defesa ou respira aliviada na trave. */
  escape(t, kind) {
    const p = this.D.P[COACH + t];
    if (this.S.m.reduced || this.D.cuts?.cur || this.c[t].sit || p.out || p.lock > this.D.t) return;
    if (kind !== 'save' && kind !== 'post') return;
    const duration = this.say(t, kind === 'save' ? 'coach-salute' : 'coach-relief', { toward: this.D.ball });
    if (duration) this.hot = t;
  }
  /** Falta marcada: quem sofreu pede cartão, o outro não acredita. */
  foul() { const D = this.D, t = D.restart?.team ?? (this.S.rand() < 0.5 ? 0 : 1); if (D.cuts?.cur || this.c[t]?.sit) return; this.hot = t; this.say(t, this.S.rand() < 0.5 ? 'ask-card' : 'coach-disbelief'); this.upset(); }
  card(t, color) { if (this.D.cuts?.cur || this.c[t].sit) return; this.hot = t; this.say(t, color === 'red' ? 'coach-disbelief' : 'coach-shout'); this.upset(); }
  /** O quarto árbitro vem pedir calma. */
  upset() { const u = this.S.u[3]; u.st = 'calm'; u.until = this.S.t + 5; u.next = this.S.t + 0.9; }

  /** O auxiliar: anota na prancheta, chama quem aquece, vai cochichar com o chefe. */
  aide(j, t, u) {
    const { S, D } = this, A = S.A, i = S.i(j), a = A.a[i], p = D.P[COACH + t], s = t ? 1 : -1, q = S.rand(), c = this.c[t];
    const free = !p.out && !c.sit && p.lock <= D.t && !D.cuts?.cur && !S.m.cs;
    if (u.away === 1 && free && Math.hypot(a.x - p.x, a.z - p.z) < 1.5) {
      u.away = 2; u.next = S.t + 2.1; c.next = u.next + 0.2;
      A.goTo(i, a.x, a.z, { speed: 0, face: p }); A.setStance(i, STANCES['coach-talk'] ? 'coach-talk' : 'play', { L: 2 });
      D.task(p, p.x, p.z, 0, { turn: true, face: a }); D.stance(p, 'sh-coach-cross'); return;
    }
    if (u.away) {
      if (p.task?.face === a) p.task = null;
      u.away = 0; A.setStance(i, 'play'); A.goTo(i, u.x, u.z, { speed: 1.5, stopAt: 0.15 }); u.next = S.t + 4; return;
    }
    if (q < 0.24 && free) {
      const x = p.x + s * 0.95, z = Math.max(p.z - 0.3, -(BZ + sel(3.4, 1.2)));
      u.away = 1; A.setStance(i, 'play'); A.goTo(i, x, z, { speed: 1.6, stopAt: 0.15 });
      u.next = S.t + Math.hypot(x - a.x, z - a.z) / 1.6 + 0.5; c.next = Math.max(c.next, u.next + 0.15); return;
    }
    const sub = S.reserve(t);
    u.next = S.t + 5 + S.rand() * 5;
    if (q < 0.42 && sub.active && !S.kids) { A.setStance(i, 'play'); A.goTo(i, a.x, a.z, { speed: 0, face: sub }); A.act(i, 'call-over', { toward: sub }); u.next = S.t + 4; }
    else {
      A.goTo(i, a.x, a.z, { speed: 0, face: D.ball });
      // A prancheta só é desenhada perto da câmera, quando onCut a libera.
      A.setProp(i, 'none', { force: true }); A.setStance(i, q < 0.8 && STANCES.clipboard ? 'clipboard' : 'sh-coach-cross');
    }
  }
}
