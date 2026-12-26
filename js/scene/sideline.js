// A beira do campo viva (docs/BEIRA.md): mascote do mandante, auxiliar com prancheta, quarto árbitro, gandulas e reservas, em volta dos treinadores que o diretor já tem.
// Só LÊ a partida (placar, minuto, bola, cenas) e mexe em atores que são dela (os últimos CREW do elenco) e na área técnica. Nenhuma regra de jogo passa por aqui.
// Quem chama é match.js: start(estádio, estado), update(dt), cue(c), stop(). Um erro aqui desliga a beira e a partida segue (sideDo, em match.js).
// Lugares: a régua (scale.js). Nas cenas de corte ninguém daqui fica entre a lente e o assunto (lens), e o mascote ganha uma ponta em algumas delas (cameo).
// As cenas próprias (mascote, parada para água) estão em sideline-scenes.js; os treinadores, em sideline-coach.js. Custo: nenhuma malha nova; a fantasia são duas chamadas.
import { GX, BZ, REAL, EDGE_X, EDGE_Z, REF, AS1, AS2, SPARE, EXTRA, COACH, AUX, COUNT, clamp, hyp, rng } from './director/const.js';
import { BEIRA, RECUO, sel } from './scale.js';
import { resolve } from './director/shots.js';
import { decisive } from './director/keyrule.js';
import { STANCES, ACTS } from './actors-moves.js';
import { numberOf } from './director/squad.js';
import { quality } from './quality.js';
import { solid } from './props.js';
import { mascotOf } from '../sim/mascot.js';
import { Mascot } from './mascot.js';
import { Coaches } from './sideline-coach.js';
import { installScenes } from './sideline-scenes.js';

export const CREW = 14;
/** Lugar de cada um dentro do elenco emprestado: mascote, auxiliares, quarto árbitro, gandulas (fundo e frente) e quatro reservas por time. */
const M0 = 0, AID = 1, FOURTH = 3, BOY = 4, SUB = 6, PI = Math.PI;
const WARM = ['sh-warm-arms', 'jacks', 'sh-warm-gate', 'knees-high'];
// Medidas da beira: na proporção real saem de BEIRA; na clássica, da faixa de metro e pouco entre a linha e a placa.
const Z = sel({ mk: BZ + 2.7, aid: BZ + 3.1, four: BZ + 2.7, boy: BZ + 2.9, warm: BEIRA.aquece.z, front: BZ + 1.0, crowd: BZ + 1.9 }, { mk: BZ + 1.15, aid: BZ + 1.2, four: BZ + 1.2, boy: BZ + 1.05, warm: BZ + 0.85, front: BZ + 0.7, crowd: BZ + 0.95 });
const X = sel({ mk: 21, aid: 9.6, warm: BEIRA.aquece.x, run: 6.5, gap: 0.78, boy: EDGE_X - 4 }, { mk: 12.4, aid: 3.9, warm: 9.4, run: 2.2, gap: 0.64, boy: 14.5 });

export class Sideline {
  constructor(m) {
    this.m = m; this.A = m.actors; this.base = this.A.count - CREW; this.on = false; this.rand = rng(77); this.t = 0; this.acc = 0; this.veil = new Uint8Array(CREW); this.live = new Uint8Array(CREW); this.u = Array.from({ length: CREW }, () => ({ st: '', next: 0, until: 0, x: 0, z: 0, k: 0 }));
    this.mk = new Mascot({ actors: this.A, i: this.base + M0, kids: [0, 1, 2, 3].map((k) => this.base + SUB + 4 + k), seed: 11, reduced: m.reduced }); this.co = new Coaches(this); this.undo = installScenes(this); this.out = {}; this.shotOf = null; this.cuts = 0; this.sw = null; this.ev = null; this.rush = 0; this.calls = [];
    // A bola que volta passa pela mão do gandula: ele devolve depressa com o time da casa perdendo e sem pressa nenhuma com ele ganhando no fim.
    const D = m.D, back = this.back = D.returnBall; D.returnBall = (...a) => { let r; try { r = this.on ? this.giveBack(back, a) : undefined; } catch (e) { console.warn('Gandula fora:', e?.message || e); } return r ?? back.apply(D, a); };
  }
  get level() { return this.m.level; } get low() { return !(quality.near > 0); } get score() { return this.m.state?.match?.score || [0, 0]; } get minute() { return this.m.state?.match?.minute || 0; }
  /** Vantagem do time t. */
  lead(t) { const s = this.score; return s[t] - s[1 - t]; }
  reserve(t) { return this.at(SUB + t * 4); }
  i(k) { return this.base + k; } at(k) { return this.A.a[this.base + k]; } pick(L) { return L[Math.floor(this.rand() * L.length)]; }

  // ---------- Começo e fim ----------
  start(stadium, state) {
    this.ev = null; this.goalAt = this.lastSide = null; this.side = 0; this.leading = this.played = this.tripped = false;
    this.warmMoves = WARM.filter((n) => Object.hasOwn(STANCES, n));
    const { m, A } = this; this.on = true; this.t = 0; this.acc = 0; this.shotOf = null; this.sw = m.swapped || null; this.foe = m.foeSubs || 0; this.rush = 0; this.calls.length = 0; this.water = 0; this.shown = 0; this.lastCam = -99; this.veil.fill(0); this.live.fill(0); this.spots = stadium?.spots || null; this.over = null; this.scene = null;
    const lv = this.level, b = REAL ? Math.min(1.7, (RECUO[lv]?.side ?? 6) - 4.7) : 0; // onde se senta: concha, ou tábua nos portes 0 e 1
    this.seat = REAL ? { x: BEIRA.banco.x, z: lv < 2 ? -(BZ + 4.95) : -(BZ + 4.6) - b * 0.62, h: 0.4, step: lv < 2 ? 0 : 0.7 } : { x: lv < 2 ? 14.9 : 5.2, z: lv < 2 ? -(BZ + 1.25) : -(BZ + 1.06), h: 0.44, step: lv < 2 ? 0 : 0.5 };
    this.mk.stop(); try { this.mk.dress(mascotOf(m.teams?.[0], state)); } catch (e) { console.warn('Sem mascote:', e?.message || e); this.mk.m = null; }
    const p = [-1, 1].map((s) => ({ x: s * X.mk, z: -Z.mk, f: 0 })); this.mk.setPlace({ home: p[0], posts: p, crowd: { x: p[0].x, z: -Z.crowd, f: PI } }); this.mk.auto = true; this.mk.next = 3; this.mk.ball = m.D.ball; this.dressAll(); this.settle(true); this.co.reset();
  }
  dressAll() {
    const { m } = this; for (const t of [0, 1]) { const c = m.teams?.[t]?.colors || { primary: '#0b7a80', secondary: '#f2c14e' }; void c; for (let k = 0; k < 4; k++) m.staff(this.i(SUB + t * 4 + k), 'sub', t);
      const a = this.i(AID + t); m.look(a, { outfit: 'staff', shirt: css(m, t), trim: '#f4f1e8', shorts: '#27313b', pants: true, cap: false, belly: 1.1, hairStyle: t ? 'short' : 'side', skin: t ? '#b97a50' : '#e6b48c', hair: t ? '#17110e' : '#3a2416' }); }
    m.staff(this.i(FOURTH), 'fourth'); m.staff(this.i(BOY), 'gandula'); m.staff(this.i(BOY + 1), 'gandula');
  }
  /** Crianças do mascote: usam os lugares dos reservas visitantes, que estão sentados e fora do plano nessa hora. */
  kidLooks() { const c = this.m.teams?.[0]?.colors, sk = ['#d9a077', '#8d5836', '#f1c7a3', '#5f3a25'], hr = ['#17110e', '#231812', '#3a2416', '#0f0c0b']; for (let k = 0; k < 4; k++) this.m.look(this.i(SUB + 4 + k), { outfit: 'kid', id: `crianca${k}`, shirt: css(this.m, 0), shorts: '#f4f4ef', socks: css(this.m, 0), trim: c ? hexOf(c.secondary) : '#f2c14e', scale: 0.66 + k * 0.03, skin: sk[k], hair: hr[k] }); this.kids = true; }
  /** Todo mundo no seu lugar, na hora (começo, volta de cena, corte). */
  settle(hard = false) {
    const low = this.low, { m } = this; if (this.kids) { this.kids = false; for (let k = 0; k < 4; k++) m.staff(this.i(SUB + 4 + k), 'sub', 1); }
    for (const t of [0, 1]) { const s = t ? 1 : -1; this.want(AID + t, !low); if (hard) this.put(AID + t, s * X.aid, -Z.aid, 0, 'play'); for (let k = 0; k < 4; k++) { const j = SUB + t * 4 + k, warm = k < 2, on = low ? !t && warm : k < 3 || this.level > 1; this.want(j, on); if (hard && on) this.sit(j, t, k); } }
    this.want(FOURTH, !low); this.want(BOY, !low); this.want(BOY + 1, !low); if (!hard) return; this.put(FOURTH, 0, -Z.four, 0, 'play'); this.put(BOY, X.boy * 0.5, -Z.boy, 0, 'play'); this.put(BOY + 1, -X.boy * 0.3, Z.boy, PI, 'play');
  }
  want(k, on) { this.live[k] = on ? 1 : 0; this.A.setActive(this.i(k), !!on && !this.veil[k]); }
  put(k, x, z, f, st, o) { const i = this.i(k), u = this.u[k]; this.A.setProp(i, 'none'); this.A.setStance(i, st, { ...o, fade: 0.01 }); this.A.place(i, x, z, f); this.A.settle?.(i); u.st = ''; u.away = u.until = 0; u.next = this.t + 0.5 + this.rand() * 3; u.x = x; u.z = z; }
  sit(k, t, n) { const s = t ? 1 : -1, S = this.seat; this.put(k, s * S.x + (n - 1.5) * X.gap, S.z, 0, 'sh-bench', { v: (n + t) % 4, height: S.h }); const u = this.u[k]; u.st = 'sit'; u.n = n; u.team = t; }
  stop() { this.on = false; this.mk.stop(); for (let k = 0; k < CREW; k++) { this.live[k] = 0; this.A.setProp(this.i(k), 'none'); this.A.setActive(this.i(k), false); } }
  dispose() { this.stop(); this.undo?.(); this.m.D.returnBall = this.back; }

  // ---------- O que acontece em campo ----------
  cue(c) {
    if (!this.on) return; const { m } = this, home = c.side === 'home';
    if (c.type === 'goal') { const t = home ? 0 : 1, late = this.minute >= 80 && Math.abs(this.lead(t)) <= 1; this.mk.mood = home ? 1 : -1; this.goalAt = this.t; this.co.goal(t, late); if (this.mk.m && !this.party) this.mk.play(home ? 'danca' : 'desaba'); this.benchGoal(t, late); return; }
    if (c.type === 'near' && !this.low) this.co.escape(home ? 1 : 0, c.kind);
    if (c.type === 'attack' && c.danger > 0.78 || c.type === 'near') this.rise(home ? 0 : 1, c.type === 'near');
    if (c.type === 'whistle' && c.kind === 'foul') this.co.foul(); if (c.type === 'card') this.co.card(home ? 0 : 1, c.color); if (c.type === 'save' && this.mk.m && !this.mk.busy) this.mk.next = 0.4;
    if (c.type === 'cutscene') { this.scene = c.on ? c.name : null; this.cuts = 0; this.shotOf = null; this.played = false; if (!c.on) this.afterScene(c.name); }
    void m;
  }
  /** O banco se levanta com o quase gol. */
  rise(t, near) { if (this.t - (this.roseAt?.[t] ?? -99) < (near ? 4 : 16) || this.rush > 0 || this.low) return; (this.roseAt ||= [-99, -99])[t] = this.t; for (let k = 0; k < 4; k++) { const j = SUB + t * 4 + k; if (this.u[j].st !== 'sit' || !this.live[j]) continue; const r = this.A.act(this.i(j), 'bench-rise', { v: this.m.reduced ? 0 : (k + this.minute) % 4, goal: false, late: 0.05 + this.rand() * 0.25, height: this.seat.h, step: this.seat.step }); this.u[j].next = this.t + r.duration + 2; } }
  /** Gol: quem está sentado pula; no gol que decide, o banco inteiro invade a lateral e volta. */
  benchGoal(t, late) {
    const s = t ? 1 : -1; for (let k = 0; k < 4; k++) { const j = SUB + t * 4 + k, u = this.u[j]; if (!this.live[j] || u.st === 'call') continue; u.st = 'joy'; u.until = this.t + (late ? 7.5 : 4.5); u.late = late; u.go = this.t + 0.12 + k * 0.09; u.tx = late ? s * (this.co.x + (k - 1.2) * 1.15) : s * this.seat.x + (k - 1.5) * X.gap * 1.25; u.tz = -(late ? Z.front : BZ + sel(3.5, 0.95)); u.step = 0; }
    if (late) { this.rush = this.t + 8; const a = this.u[AID + t]; a.st = 'joy'; a.until = this.t + 7.5; a.go = this.t + 0.2; a.tx = s * (this.co.x + 2.6); a.tz = -Z.front; a.step = 0; const f = this.u[FOURTH]; f.st = 'calm'; f.until = this.t + 6; f.next = this.t + 1.2; }
  }

  // ---------- Relógio ----------
  update(dt) {
    if (!this.on || dt <= 0) return; this.t += dt; const { m } = this, D = m.D, C = m.cuts.cur;
    if (C && D.cam.shot !== this.shotOf && D.cam.kind === 'shot') { this.shotOf = D.cam.shot; this.cuts++; this.onCut(C.name, D.cam.shot, C.data); } if (D.over !== this.over) this.whenOver(D.over);
    this.mk.mood = Math.sign(this.lead(0)); if (this.mk.m) this.mk.update(dt); if ((this.acc += dt) < 0.1) return; const h = this.acc; this.acc = 0;
    if (D.veiled && !this.hid) { this.hid = true; this.A.setActive(this.i(M0), false); } else if (!D.veiled && this.hid) { this.hid = false; this.A.setActive(this.i(M0), !!this.mk.m && !this.veil[M0]); }
    if (D.over) return; const live = !m.cs && !C; if (live) { this.co.think(h); this.follow(); this.subs(); this.moments(); } this.fourth(live); this.crew(); if (live) this.boys();
  }
  /** O mascote acompanha o lado do campo em que o jogo está, sem correr atrás de cada passe. */
  follow() { const x = this.m.D.ball.x, H = this.mk.place, s = Math.sign(H.home.x) || -1; this.side = (this.side || 0) * 0.985 + (x > 0 ? 0.015 : -0.015); if (this.side * s < -0.5 && !this.mk.want) this.mk.want = H.posts[s < 0 ? 1 : 0]; H.crowd.x = clamp(this.mk.at().x, -EDGE_X + 6, EDGE_X - 6); }
  /** Reservas: sentados, aquecendo em dupla, chamados na troca, pulando no gol. */
  crew() {
    const { A } = this, T = this.t, min = this.minute, warmOn = min >= 14 || this.m.half === 2, calm = this.m.reduced;
    for (let t = 0; t < 2; t++) for (let k = 0; k < 4; k++) {
      const j = SUB + t * 4 + k, u = this.u[j], i = this.i(j), a = A.a[i], s = t ? 1 : -1; if (!this.live[j] || (this.kids && t)) continue;
      if (u.st === 'joy') { if (u.step === 0 && T >= u.go) { u.step = 1; A.setStance(i, 'play', { fade: 0.2 }); if (Math.abs(a.z - u.tz) + Math.abs(a.x - u.tx) > 0.6) A.goTo(i, u.tx, u.tz, { speed: u.late ? 5.2 : 3, stopAt: 0.2 }); else A.act(i, 'coach-leap'); } else if (u.step === 1 && (Math.abs(a.x - u.tx) + Math.abs(a.z - u.tz) < 0.7 || T > u.go + 2)) { u.step = 2; A.halt(i); A.setStance(i, calm ? 'sh-clap' : ['party', 'sh-wave-arms', 'sh-clap', 'party'][k]); } else if (T > u.until) { A.setStance(i, 'play'); this.home(j, t, k); } continue; }
      if (u.st === 'back') { if (Math.hypot(a.x - u.tx, a.z - u.tz) < 0.35 || T > u.until) this.sit(j, t, k); continue; }
      if (u.st === 'call') { if (Math.abs(a.x - u.tx) < 0.8 || T > u.until) { u.st = 'gone'; u.until = T + 25; A.setActive(i, false); } continue; }
      if (u.st === 'gone') { if (T > u.until) { this.sit(j, t, k); if (!this.veil[j]) A.setActive(i, true); } continue; }
      if (T < u.next) continue; const turn = warmOn && k < 2;
      if (u.st === 'sit') {
        if (!turn) { u.next = T + 1; continue; }
        // A dupla sai em sequência. Renovar next antes de passar o atraso deixava o segundo no banco para sempre.
        if (T < u.next + k * 0.8) continue;
        u.st = 'out'; A.setStance(i, 'play', { fade: 0.5 }); u.tx = s * (X.warm + (k ? -1.1 : 1.1)); u.tz = -Z.warm;
        A.goTo(i, u.tx, u.tz, { speed: 2.6, stopAt: 0.2 }); u.until = T + 20; u.next = T + 0.3; continue;
      }
      if (u.st === 'out') { if (Math.hypot(a.x - u.tx, a.z - u.tz) < 0.5 || T > u.until) { u.st = 'warm'; u.k = k; u.next = T; } continue; }
      if (u.st === 'warm') {
        const n = u.k++;
        if (!calm && n % 3 === 2) {
          const far = (n / 3 | 0) % 2 ? 1 : -1; A.setStance(i, 'play');
          u.x = s * (X.warm + far * X.run + (k ? -1.1 : 1.1));
          A.goTo(i, u.x, -Z.warm + sel(0.46, 0.17) * (k ? 1 : -1), { speed: 3.4, stopAt: 0.25 }); u.next = T + X.run * 0.62 + 1;
        } else {
          A.goTo(i, a.x, a.z, { speed: 0.2, face: { x: a.x, z: a.z + 6 }, stopAt: 0.5 });
          A.setStance(i, this.warmMoves[(n + t) % this.warmMoves.length] || 'play'); u.next = T + 3.6 + k * 0.7;
        }
      }
    }
    for (let t = 0; t < 2; t++) { const j = AID + t, u = this.u[j]; if (!this.live[j]) continue; if (u.st === 'joy') { const i = this.i(j); if (u.step === 0 && T >= u.go) { u.step = 1; A.goTo(i, u.tx, u.tz, { speed: 4.6, stopAt: 0.2 }); } else if (u.step === 1 && T > u.go + 1.6) { u.step = 2; A.act(i, 'coach-leap'); } else if (T > u.until) { u.st = ''; A.goTo(i, (t ? 1 : -1) * X.aid, -Z.aid, { speed: 1.6, stopAt: 0.2 }); u.next = T + 6; } } else if (T >= u.next) this.co.aide(j, t, u); }
  }
  /** Volta para o banco andando. */
  home(j, t, k) { const u = this.u[j], s = t ? 1 : -1; if (k < 2 && (this.minute >= 14 || this.m.half === 2)) { u.st = 'out'; u.tx = s * (X.warm + (k ? -1.1 : 1.1)); u.tz = -Z.warm; } else { u.st = 'back'; u.tx = s * this.seat.x + (k - 1.5) * X.gap; u.tz = this.seat.z + 0.75; } u.until = this.t + 12; this.A.goTo(this.i(j), u.tx, u.tz, { speed: 2.2, stopAt: 0.2 }); }
  /** Quarto árbitro: entre os bancos; some quando a partida traz o dela (placa de troca ou de acréscimos), pede calma a quem reclama. */
  fourth(live) {
    const { A, m } = this, D = m.D, u = this.u[FOURTH], i = this.i(FOURTH); if (!this.live[FOURTH]) return; const busy = !D.P[AUX].out || !D.P[AUX + 1].out; if (busy !== !!this.veil[FOURTH] && live) this.hide(FOURTH, busy); if (!live || this.t < u.next || busy) return;
    if (u.st === 'calm' && this.t < u.until) { const s = this.co.hot ?? 0; A.act(i, 'calm-down', { toward: D.P[COACH + s] }); u.next = this.t + 3.2; return; } u.st = ''; const q = this.rand(); if (q < 0.3) { u.x = (this.rand() - 0.5) * sel(5, 1.6); A.setStance(i, 'play'); A.goTo(i, u.x, -Z.four, { speed: 1.2, stopAt: 0.15 }); u.next = this.t + 4; } else { A.setStance(i, this.pick(['cs-hips', 'sh-coach-cross', 'play'])); u.next = this.t + 6 + this.rand() * 6; }
  }
  /** Troca: o auxiliar chama, o reserva larga o aquecimento e vai para o meio da lateral; sem cena, o quarto árbitro levanta a placa. */
  subs() {
    const { m, A } = this, S = m.swapped; if (S && S !== this.sw) { this.sw = S; this.call(m.my, S); } if ((m.foeSubs || 0) > this.foe) { this.foe = m.foeSubs; this.call(1 - m.my, null); }
    for (let n = this.calls.length - 1; n >= 0; n--) { const c = this.calls[n]; if (this.t < c.at) continue; this.calls.splice(n, 1); if (this.live[FOURTH] && !this.veil[FOURTH] && m.D.P[AUX].out) { const i = this.i(FOURTH); if (c.off) { A.setProp(i, 'none'); continue; } A.halt(i); A.setStance(i, 'play'); A.setProp(i, 'board', { out: c.out, in: c.in, led: this.level >= 3 }); const r = A.act(i, ACTS['fo-board-sub'] ? 'fo-board-sub' : 'raise-board', {}); this.u[FOURTH].next = this.t + 5; this.calls.push({ at: this.t + Math.max(2.4, r.duration), off: 1 }); } }
  }
  call(t, S) {
    const { m, A } = this, s = t ? 1 : -1; for (const k of [0, 1, 2]) { const j = SUB + t * 4 + k, u = this.u[j]; if (!this.live[j] || !['warm', 'out', 'sit'].includes(u.st)) continue; const i = this.i(j); u.st = 'call'; A.setStance(i, 'play'); u.tx = s * sel(1.6, 1); u.until = this.t + 9; A.goTo(i, u.tx, -(BZ + sel(1.9, 0.9)), { speed: 5, stopAt: 0.2 }); break; }
    if (this.live[AID + t]) { A.act(this.i(AID + t), 'call-over', {}); this.u[AID + t].next = this.t + 4; } if (this.low || !S || m.cuts.want?.('substitution') && m.pace < 4) return; const st = m.state; this.calls.push({ at: this.t + 0.4, out: numberOf(st, S.out) || 0, in: numberOf(st, S.in) || 0 });
  }

  // ---------- Gandulas ----------
  /** Um de cada lado do campo. Acompanha a bola de longe e corre (ou passeia) até ela quando sai. */
  boys() {
    const { A, m } = this, D = m.D, B = D.ball, out = B.isOut || (D.restart && !B.owner && Math.abs(B.z) > BZ); for (let n = 0; n < 2; n++) {
      const j = BOY + n, i = this.i(j), a = A.a[i], u = this.u[j]; if (!this.live[j] || this.t < u.until) continue; const s = n ? 1 : -1, mine = out && Math.sign(B.z) === s && Math.abs(B.z) > BZ - 0.5, w = this.lead(0), late = this.minute >= 72;
      if (mine) {
        const v = w > 0 && late ? 1.4 : w < 0 && this.minute > 55 ? 6.4 : 4.2;
        const x = clamp(B.x + 0.3, -EDGE_X + 0.6, EDGE_X - 0.6), z = s * clamp(Math.abs(B.z) + 0.35, BZ + 0.65, EDGE_Z - 0.4);
        A.setStance(i, 'play'); A.lookAt(i, B.x, B.z);
        if (Math.hypot(a.x - x, a.z - z) > 0.5) A.goTo(i, x, z, { speed: v, stopAt: 0.3 }); else A.halt(i);
        u.next = this.t + 0.4; continue;
      }
      if (this.t < u.next) continue; const x = clamp(B.x * 0.72 + (n ? -4 : 4) * sel(1, 0.4), -X.boy, X.boy), d = Math.abs(a.x - x); if (d > sel(9, 3)) { A.setStance(i, 'play'); A.goTo(i, x, s * Z.boy, { speed: d > sel(22, 8) ? 4.4 : 2.6, stopAt: 0.3 }); u.next = this.t + 1.2; } else { if (Math.abs(a.z - s * Z.boy) > 0.6) A.goTo(i, a.x, s * Z.boy, { speed: 1.8, stopAt: 0.2 }); else { A.halt(i); A.lookAt(i, B.x, B.z); A.setStance(i, this.pick(['play', 'cs-hips', 'play'])); } u.next = this.t + 3 + this.rand() * 4; }
    }
  }
  /** returnBall com o gandula no meio. Devolve quanto demora, ou undefined para seguir o caminho de sempre. */
  giveBack(back, [x, z, y, slow = 1]) {
    const { m, A } = this, D = m.D, B = D.ball; if (this.low || D.play || m.cuts.cur || D.over || Math.abs(B.z) < BZ - 0.3) return undefined; const n = B.z > 0 ? 1 : 0, j = BOY + n, i = this.i(j), a = A.a[i]; if (!this.live[j] || this.veil[j] || Math.hypot(a.x - B.x, a.z - B.z) > 4) return undefined;
    const w = this.lead(0), stall = w > 0 && w < 3 && this.minute >= 72 && D.restart?.type === 'throw-in' && D.restart.team === 1 && this.rand() < 0.75, u = this.u[j]; A.halt(i);
    if (!stall) { const r = A.act(i, 'boy-throw', { contact: 0.3, toward: { x, z } }); u.until = this.t + r.duration; return back.call(D, x, z, y, slow); }
    // A cera clássica: pega a bola, abraça, olha para o outro lado, ajeita e só então joga. A bola passa pela mão dele no caminho.
    const r = A.act(i, 'boy-stall', { contact: 2.1, toward: { x, z } }), hx = a.x + Math.sin(Math.atan2(x - a.x, z - a.z)) * 0.3, hz = a.z + Math.cos(Math.atan2(x - a.x, z - a.z)) * 0.3; u.until = this.t + r.duration + 0.5; B.isOut = true; B.owner = null; this.stalled = (this.stalled || 0) + 1;
    B.fly(hx, 0.95, hz, 0.35, { back: true, done: () => { B.fly(hx, 1.0, hz, 1.6, { back: true, done: () => { back.call(D, x, z, y, 1); } }); } }); return 2.6;
  }

  // ---------- Cenas de corte ----------
  hide(k, on) { this.veil[k] = on ? 1 : 0; this.A.setActive(this.i(k), !on && !!this.live[k]); if (k === M0) this.A.setActive(this.i(M0), !on && !!this.mk.m); }
  /** Onde está o olho do plano e para onde ele olha: { x, z, ux, uz, l, w }. */
  eye(sh) {
    const o = this.out, q = typeof sh.at === 'function' ? sh.at() : sh.at; if (sh.view) { const e = typeof sh.eye === 'function' ? sh.eye(0, sh) : sh.eye, L = sh.see?.(0, sh) || []; let x = 0, z = 0; for (const p of L) { x += p[0]; z += p[2]; } const n = L.length || 1; return this.ray(o, e[0], e[2], x / n, z / n, 3.2); }
    if (!q && !sh.from) return null; const r = resolve({ ...sh, p: null, time: 0 }, 0, this.r0 || (this.r0 = {}), true); return this.ray(o, r.px, r.pz, r.x, r.z, Math.max(sh.w, sh.t * (this.m.cuts.M?.aspect || 1)));
  }
  ray(o, x, z, tx, tz, w) { const l = hyp(tx - x, tz - z) || 1; o.x = x; o.z = z; o.ux = (tx - x) / l; o.uz = (tz - z) / l; o.l = l; o.w = w; return o; }
  /** Um plano novo: quem taparia o assunto some até o próximo corte; quem faria dupla com a gente da cena também. O mascote pode ganhar uma ponta. */
  onCut(name, sh, X0) {
    // A pose cruzada prende os punhos mesmo durante o salto. Libera as mãos para o gesto da cena.
    if (name === 'touchline' && X0?.mood !== 'calm') {
      this.m.D.stance(this.m.D.P[COACH + (X0?.t ?? this.m.my)], 'play', { fade: 0.08 });
      if (X0?.mood === 'joy') { sh.t = 1.62; sh.y = 1.3; } // espaço para as duas mãos no alto do salto
    }
    const D = this.m.D, E = this.eye(sh); if (!E) return; if (name === 'entrance') this.opening(sh); if (E.w > 8) { for (let k = 0; k < CREW; k++) if (this.live[k] || k === M0) this.hide(k, false); return; } const crowd = D.P.some((p) => p.i > EXTRA + 1 && !p.out); // cena com figurante próprio: reserva, massagista, gandula, quarto árbitro
    for (let k = 1; k < CREW; k++) { if (this.kids && k >= SUB + 4) continue; const a = this.at(k), dx = a.x - E.x, dz = a.z - E.z, f = dx * E.ux + dz * E.uz, e = Math.abs(dx * E.uz - dz * E.ux), front = f > -0.6 && f < E.l * 0.93 && e < E.w * Math.max(f, 0) / E.l + 0.8, near = Math.hypot(a.x - E.x - E.ux * E.l, a.z - E.z - E.uz * E.l) < 1.3; const no = front || near || (crowd && (k === FOURTH || k >= BOY) && f < E.l + 9 && e < E.w * 2.2); this.hide(k, no); if ((k === AID || k === AID + 1) && this.live[k]) this.A.setProp(this.i(k), !no && f > 0 && f < 20 && e < E.w * 1.6 ? 'clipboard' : 'none', { force: true }); }   // a prancheta só existe de perto: lá do alto ela não se vê e custaria duas chamadas
    if (!this.mk.m) return; if (name === 'mascot' || this.leading) return; if (this.cameo(name, sh, E, X0)) return; const a = this.at(M0), dx = a.x - E.x, dz = a.z - E.z, f = dx * E.ux + dz * E.uz, e = Math.abs(dx * E.uz - dz * E.ux); this.hide(M0, f > -1 && f < E.l * 1.05 && e < E.w * Math.max(f, 0) / E.l + 1);
  }
  /** Sem interferência na transmissão dos lances decisivos, mesmo quando a câmera não desceu. */
  reserved(ev) {
    const m = this.m;
    return m.pace !== 1 || !m.scenes || this.shown >= 2 || this.minute - this.lastCam < 12 ||
      ev?.incident || decisive(ev, { stakes: m.state?.match?.stakes }) || (this.minute >= 80 && Math.abs(this.lead(0)) <= 1);
  }
  /** Pontas do mascote: atrás do assunto, de lado, inteiro no quadro. Contam no mesmo limite dos planos próprios. */
  cameo(name, sh, E, X0) {
    if (this.played || this.reserved(this.m.cur?.ev || this.m.doneEv)) return false;
    if (name === 'touchline' && (X0?.mood === 'despair' || X0?.mood === 'mad')) return false;
    const { m, mk } = this, D = m.D, party = X0?.party || X0?.result === 'W' && !m.my || X0?.result === 'L' && !!m.my, rule = { entrance: 1, 'team-photo': 1, goal: X0?.h?.t === 0 ? 0.5 : 0.35, fulltime: party ? 0.85 : 0.3, touchline: 0.4, bath: 1, lap: 1 }[name]; if (!rule || sh.view || sh.kind === 'aerial' || sh.kind === 'fans' || E.w > 6 || this.rand() > rule) return false; const nx = -E.uz, nz = E.ux, P = D.P;
    for (const b of name === 'touchline' ? [1.3, 1.9] : [1.5, 2.3, 3.2]) for (const q of this.rand() < 0.5 ? [0.62, -0.62, 0.36, -0.36] : [-0.62, 0.62, -0.36, 0.36]) {
      const d = E.l + b, w = E.w * d / E.l, x = E.x + E.ux * d + nx * q * w, z = E.z + E.uz * d + nz * q * w; if (Math.abs(x) > EDGE_X - 0.8 || z > EDGE_Z - 0.8 || z < -(BZ + sel(3.2, 1.2))) continue; let ok = true;
      for (const p of P) { if (p.out && !p.leaving) continue; const px = p.x - E.x, pz = p.z - E.z, f = px * E.ux + pz * E.uz, l = px * nx + pz * nz; if (Math.hypot(p.x - x, p.z - z) < 1.05 || (f > 0.5 && f < d && Math.abs(l * d / f - q * w) < 0.62)) { ok = false; break; } } if (!ok) continue;
      this.played = true; this.shown++; this.lastCam = this.minute;
      mk.drop(); mk.put(x, z, Math.atan2(E.x - x, E.z - z)); this.hide(M0, false); mk.look(null); const sad = name === 'goal' && X0?.h?.t !== 0 || name === 'fulltime' && !party && this.lead(0) < 0; mk.play(sad ? 'tv-triste' : name === 'touchline' ? 'tv-imita' : name === 'fulltime' && party ? 'festa' : 'tv-festa', { cx: E.x, cz: E.z }); return true;
    }
    return false;
  }
  /** Entrada dos times: no plano baixo do túnel o mascote vem na frente, com a criançada; perfilados, ele espia por trás da fila. */
  opening(sh) {
    const D = this.m.D, ref = D.P[REF], mk = this.mk; if (!mk.m || !(sh.kind === 'low' && sh.at && typeof sh.at === 'object' && sh.sweep === undefined && Math.abs(ref.vx) > 0.3 && this.cuts === 2)) { if (this.leading) { this.leading = false; mk.drop(); for (let k = 0; k < 4; k++) this.want(SUB + 4 + k, false); } return; }
    this.leading = true; this.kidLooks(); const e = Math.sign(ref.vx), v = Math.abs(ref.vx), x = ref.x + e * 0.55, z = -(BZ + sel(0.95, 0.5)); mk.drop(); mk.put(x, z, e * PI / 2); this.hide(M0, false); mk.play('tv-abre', { e, v }); for (let k = 0; k < 4; k++) { const j = SUB + 4 + k, i = this.i(j), kx = x + e * [0.75, 0.35, -0.9, -1.7][k], kz = z + [0.55, -0.75, -0.35, -0.6][k] * sel(1, 0.6); this.live[j] = 1; this.veil[j] = 0; this.A.setActive(i, true); this.A.setStance(i, 'play', { fade: 0.01 }); this.A.place(i, kx, kz, e * PI / 2); this.A.goTo(i, kx + e * 30, kz, { speed: v }); if (k % 2 === 0) this.A.act(i, 'celebrate', { style: 'arms' }); }
  }
  afterScene(name) {
    if (!this.on) return; const { mk } = this; this.leading = false; this.veil.fill(0); for (let k = 0; k < CREW; k++) if (this.live[k]) this.A.setActive(this.i(k), true); this.settle(name === 'entrance' || name === 'return' || name === 'halftime'); if (name === 'goal') this.rush = 0;
    if (name === 'goal' || name === 'mascot') for (let k = SUB; k < SUB + 8; k++) { const u = this.u[k]; if (u.st === 'joy') { u.st = ''; this.sit(k, k < SUB + 4 ? 0 : 1, (k - SUB) % 4); u.next = this.t + 1; } }
    if (!mk.m) return; if (this.m.D.over) { this.hide(M0, false); return; } const h = mk.place.home; if (name !== 'mascot' || mk.busy) mk.drop(); mk.put(h.x, h.z, 0); this.hide(M0, false); mk.next = 1.5; if (name === 'goal' && this.t - (this.goalAt ?? -99) < 40) mk.play(this.mk.mood > 0 || this.lastSide === 0 ? 'anima' : 'mania');
  }
  /** Intervalo e apito final: a beira esvazia; fica o mascote. */
  whenOver(k) {
    this.over = k; const { mk, m } = this; if (!k) { this.settle(true); if (mk.m) { mk.drop(); mk.put(mk.place.home.x, mk.place.home.z, 0); this.hide(M0, false); } return; } for (let j = 1; j < CREW; j++) this.want(j, false); if (!mk.m) return;
    if (k === 'halftime') { const a = m.day?.at || null, x = a ? a.s * (a.x - 2.9) : mk.place.home.x, z = a ? a.z - 1.1 : -Z.mk; mk.drop(); mk.put(x, Math.max(z, -(BZ + sel(3.6, 1.2))), 0); this.hide(M0, false); mk.play('mania'); } else if (!m.cuts.cur) { const w = this.lead(0); mk.play(w > 0 ? 'festa' : w < 0 ? 'desaba' : 'anima'); }
  }

  // ---------- Momentos com câmera ----------
  /** Depois de um gol, ou num respiro do jogo, a TV mostra o mascote (no máximo duas vezes por partida, só em 1×); no calorão, a parada para água dos dois tempos. */
  moments() {
    const { m } = this, D = m.D, min = this.minute, st = m.state?.match;
    if (!st || m.cur || m.cs || D.play || m.frozen) return;
    if (!m.scenes || m.pace > 2) { this.ev = m.doneEv; return; }
    const hot = st.weather?.kind === 'heat', half = m.half === 2 ? 2 : 1;
    if (hot && !(this.water & half) && min >= (half === 2 ? 68 : 23) && min < (half === 2 ? 86 : 42) && m.cuts.want('hydration')) { this.water |= half; m.playCutscene('hydration', {}); return; }
    const last = m.doneEv;
    if (!last || last === this.ev) return;
    this.ev = last; // Não guardar o gol para mostrá-lo muitos minutos depois ou quando voltar a 1×.
    if (!this.mk.m || this.reserved(last) || !m.cuts.want('mascot') || min - last.minute > 1 || min === m.auto?.vAt) return;
    let kind = null;
    if (last.type === 'goal') { this.lastSide = last.side === 'home' ? 0 : 1; if (this.rand() < (this.shown ? 0.4 : 0.85)) kind = this.lastSide ? 'down' : 'dance'; }
    else if (['foul', 'save', 'miss'].includes(last.type) && min > 15 && !this.tripped && this.rand() < 0.3) { kind = 'trip'; this.tripped = true; }
    if (!kind) return; if (m.auto) m.auto.vAt = min; this.shown++; this.lastCam = min; m.playCutscene('mascot', { kind });
  }
}
const hexOf = (c) => { const v = solid(c); if (typeof v === 'string') return v; return '#' + v.map((q) => { const s = q <= 0.0031308 ? q * 12.92 : 1.055 * Math.pow(q, 1 / 2.4) - 0.055; return Math.round(clamp(s, 0, 1) * 255).toString(16).padStart(2, '0'); }).join(''); };
const css = (m, t) => hexOf(m.kit?.[t ? 'a' : 'h']?.[0] || m.teams?.[t]?.colors?.primary || '#0b7a80');
/** Cria a beira da partida; null se o elenco não tiver lugar para ela. */
export const createSideline = (m) => (m.actors?.count >= COUNT + CREW && m.actors.a && new URLSearchParams(globalThis.location?.search).get('beira') !== '0' ? new Sideline(m) : null);
void AS1; void AS2; void SPARE; void GX;
