// Partida em campo: liga o diretor (js/scene/director/) aos atores, à bola, à torcida, às redes e à câmera de TV.
import * as THREE from './three.js';
import { STADIUM } from './layout.js';
import { C } from './geo.js';
import { solid } from './props.js';
import { Director } from './director/director.js';
import { Replay } from './director/replay.js';
import { TV } from './director/tv.js';
import { mySlots, numberOf } from './director/squad.js';
import { BZ, X as FX, Z as FZ, REF, AS1, AS2, SPARE, EXTRA, COACH, COACH2, AUX, COUNT, clamp, hash } from './director/const.js';
import { BEIRA } from './scale.js';
import { Cuts, SCENES, fightCaption } from './cutscenes.js';
import { eventCaption } from './cutscenes-events.js';
import { riteCaption } from './cutscenes-party-rites.js';
import { Things } from './show-things.js';
import { brandingOf, shirtMarks } from './brands.js';
import { KeyFx } from './keyplays-fx.js';
import { quality } from './quality.js';
import { setBody } from './moves-play2.js';

/** Imprensa: opcional. Falhou na carga ou no meio do jogo, a partida segue sem ela, com um aviso no console. */
const PRESS = await import('./press-set.js').catch((e) => { console.warn('Partida sem imprensa:', e?.message || e); return null; });
/** Lugares que a imprensa ocupa no elenco, depois dos do diretor. */
export const PRESS_CREW = PRESS?.CREW || 0;
/** Intervalo e saída de campo (matchday-break.js): opcional do mesmo jeito. Sem ele, a partida segue como antes. */
const DAY = await import('./matchday-break.js').catch((e) => { console.warn('Partida sem o ritual do intervalo:', e?.message || e); return null; });
/** Beira do campo: mascote, auxiliares, reservas, gandulas (sideline.js, docs/BEIRA.md). Também opcional; ocupa os últimos SIDE_CREW lugares do elenco. */
const SIDE = await import('./sideline.js').catch((e) => { console.warn('Partida sem a beira do campo:', e?.message || e); return null; });
export const SIDE_CREW = SIDE?.CREW || 0;

const Y = 0.1;                                   // piso do gramado
const dist = (a, b) => { a = C(a); b = C(b); return Math.hypot(Math.sqrt(a[0]) - Math.sqrt(b[0]), Math.sqrt(a[1]) - Math.sqrt(b[1]), Math.sqrt(a[2]) - Math.sqrt(b[2])); };
const hex = (c) => (typeof c === 'string' ? c : `#${new THREE.Color(...c).getHexString()}`);
const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'], HAIR = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];

/** Maca de lona com dois varais, para o atendimento nos estádios grandes. */
function makeStretcher() { const g = new THREE.Group(), M = (c) => new THREE.MeshLambertMaterial({ color: c }), box = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); }, pole = M('#c9d1d6'), cloth = M('#e2572b'); for (const s of [-0.29, 0.29]) box(0.05, 0.05, 2.75, s, 0, 0, pole); box(0.56, 0.03, 1.95, 0, 0.0, 0, cloth); g.visible = false; g.userData.dispose = () => { g.traverse((o) => o.geometry?.dispose()); pole.dispose(); cloth.dispose(); }; return g; }

/** Uniformes sem choque: o visitante troca para a reserva se as cores se parecem. */
export function kits(home, away) {
  const h = [solid(home.primary), solid(home.secondary)]; let a = [solid(away.primary), solid(away.secondary)];
  if (dist(h[0], a[0]) < 0.42) a = dist(h[0], a[1]) > 0.42 ? [a[1], a[0]] : dist(h[0], '#f4f4ef') > 0.42 ? [C('#f4f4ef'), a[0]] : [C('#2b333b'), a[0]];
  const keep = (no) => ['#f4d000', '#ff7a1a', '#7a4bd0', '#22b8c7', '#e0408a'].map((c) => [c, Math.min(...no.map((n) => dist(c, n)))]).sort((x, y) => y[1] - x[1])[0][0];
  const g0 = keep([h[0], a[0], C('#5aa845')]); return { h, a, g: [g0, keep([h[0], a[0], C('#5aa845'), C(g0)])] };
}

export class Match {
  constructor({ parent, actors, ball, rig, reduced, emit, time }) {
    this.group = new THREE.Group(); this.group.position.set(STADIUM.x, Y, STADIUM.z); this.group.visible = false; parent.add(this.group); this.group.add(actors.group, ball.group);
    this.actors = actors; this.ballMesh = ball; this.rig = rig; this.reduced = reduced; this.out = emit; this.active = false; this.pace = 1; this.replays = true; this.manual = false; this.cur = null; this.heat = 0.35; this.looks = []; this.netA = [0, 0]; this.netT = [9, 9]; this.nets = []; this._atmo = null; this.crowdRate = 1; this.frozen = false; this.scenes = true; this.cs = null; this.auto = { n: 0, want: false }; this.level = 0; this.stretcher = makeStretcher(); this.group.add(this.stretcher);
    const D = this.D = new Director({ actors, seed: (Date.now() & 0xffffff) + 7, emit: (c) => this.cue(c) }); this.replay = new Replay(actors); this.tv = new TV(rig, D); this.tv.calm = !!reduced; this.cuts = new Cuts(D, this.hooks());
    D.onCrowd = (t, d) => this.atmo?.cue(t, d || {}); D.onStep = () => { if (this.recording() && !(D.scene === 'goal' && D.t > D.goalAt + 0.7) && !(D.nearAt && D.t > D.nearAt + 0.7)) this.replay.record(D.t, D.ball, D.ballHeld); }; D.crowdSpot = (t) => this.crowdSpot(t); D.onFoeSub = (p) => this.swap(p, `r${++this.foeSubs}`); this.tv.focus = (t) => this.crowdSpot(t, true);
    this.media = null; this.pressDo(() => { if (PRESS && actors.count >= COUNT + PRESS.CREW) this.media = new PRESS.MatchPress({ parent: this.group, actors, base: COUNT, time, reduced: !!reduced }); });
    this.fx = new KeyFx({ parent: this.group, reduced: !!reduced }); D.onNet = (v, s, z, out) => { const i = s > 0 ? 1 : 0; this.netA[i] = clamp(v / 22, 0.12, 1); this.netT[i] = 0; this.fx.hit(v, s, D.ball, z, !!out || !D.ball.inNet); };
    D.onCut = () => { this.jump = true; };   // corte seco do diretor (proporção real, docs/ESCALA.md): gente reposicionada, a câmera salta junto
    D.trail = (on, o = {}) => { if (on && quality.near > 0) { const k = this.kit?.[o.t ? 'a' : 'h']; this.fx.trail.start(k ? hex(k[0]) : '#ffffff', o.wide); } else this.fx.trail.stop(); }; D.onHero = (p, ev) => { this.hero = p; this.christen(p, ev); };
    this.day = null; this.dayDo(() => { this.day = DAY?.createRecess(this, time) || null; }); this.side = null; this.sideDo(() => { this.side = SIDE?.createSideline(this) || null; });
  }
  /** Conversa com o recesso (gramado vazio no intervalo e no fim): um erro dele o desliga e não chega à partida. */
  dayDo(fn) { try { return fn(this.day); } catch (e) { console.warn('Partida sem o ritual do intervalo:', e?.message || e); const q = this.day; this.day = null; try { q?.stop(); } catch { /* já caiu */ } return false; } }
  /** Beira do campo: um erro dela a desliga e não chega à partida. */
  sideDo(fn) { try { return fn(this.side); } catch (e) { console.warn('Partida sem a beira do campo:', e?.message || e); const q = this.side; this.side = null; try { q?.dispose(); } catch { /* já caiu */ } return undefined; } }
  /** Toda conversa com a imprensa passa por aqui: um erro dela a desliga e não chega à partida. */
  pressDo(fn, plain = null) { try { return fn(this.media) ?? plain; } catch (e) { console.warn('Partida sem imprensa:', e?.message || e); const q = this.media; this.media = null; try { q?.stop(); } catch { /* já caiu */ } return plain; } }
  // ---- Torcida ----
  get atmo() { return this._atmo; }
  /** A cena principal anima a torcida; aqui só se controla o ritmo dela, para a câmera lenta valer também na arquibancada. */
  set atmo(a) { this._atmo = a; if (a?.update) { const f = a.update.bind(a); a.update = (dt) => f(dt * this.crowdRate); } }
  /** Tudo que as cenas de corte pedem à partida. */
  hooks() {
    const me = this, D = this.D, S = (t) => (t ? 'away' : 'home'), call = (n, ...a) => { try { me._atmo?.[n]?.(...a); } catch (e) { console.warn('Torcida:', e?.message || e); } };
    return {
      get my() { return me.my || 0; }, get level() { return me.level; }, get pace() { return me.pace; }, get enabled() { return me.scenes; }, get reduced() { return !!me.reduced; }, get state() { return me.state; }, get aspect() { const f = me.rig.free(); return f.w / f.h; },
      get tunnel() { return me.tunnel; }, front(t) { let f = me._atmo?.focus?.(S(t)); if (!f?.center) return null; if (f.empty) { const o = me._atmo.focus(S(1 - t)); if (!o.empty) f = o; } const b = me.level === 0 ? 0.6 : 1.2; return { x: f.center.x - STADIUM.x + Math.sin(f.facing) * b, z: f.center.z - STADIUM.z + Math.cos(f.facing) * b, facing: f.facing, width: f.width }; },
      look: (i, role, t) => me.staff(i, role, t), prop: (i, n, o) => me.actors.setProp?.(i, n, o || {}), mood(t, n) { call('_mood', t, n); call('_stances'); },
      show(t) { call('_flares', t, 0.1, 7); call('_paper', t, 0.4, 0.5); if (!t) call('_unroll', 0.2, 5.5); },
      person: (t, id, name) => D.sides[t]?.find((p) => (t === me.my && id ? p.pid === id : !!name && me.who(p).name === name)) || null,
      press: (c, d) => me.pressDo((q) => q?.hook(c, d)),
      stage(c, d) { try { return me._atmo?.stage?.(c, d) ?? null; } catch (e) { console.warn('Torcida:', e?.message || e); return null; } },
      dog(k, e = 1) { const d = me.dog; if (!d?.group.visible) return; if (k === 'cross') { d.place(-1.5 * e, -FZ(7.2), 1.9 * e); d.goTo(3.4 * e, -FZ(9.4), { speed: 2.4 }); } else if (k === 'look') d.setPose('sit'); else if (k && typeof k === 'object') { if (k.place) d.place(...k.place); if (k.to) d.goTo(k.to[0], k.to[1], { speed: k.speed || 3 }); if (k.pose) d.setPose(k.pose); } else { d.place(FX(10.6), -(BZ + 0.75), 0.5); d.setPose('lie'); } },
      board() { const r = me._atmo?.raiz, f = r?.has && r.face; return f ? { x: r.group.position.x + f.position.x - STADIUM.x, y: f.position.y, z: r.group.position.z + f.position.z - STADIUM.z, ry: f.rotation.y } : null; },
      thing(n, at) { (me.things ||= new Things({ parent: me.group })).set(n, at); },   // taça, banco, garrafa, moeda e água das cenas de festa
      swapBoard() { const r = me._atmo?.raiz; if (!r?.has) return; r.shown = [-1, -1]; r.swap = 0.8; try { r.paint(); } catch { /* placar sem tinta: segue */ } },
      stretcher(q) { const g = me.stretcher; g.visible = !!q; if (q) { g.position.set(q.x, q.y, q.z); g.rotation.y = q.f; } }, crowdRate(k) { me.crowdRate = k; },
      replay: () => me.recording(), caption: (n, X) => me.caption(n, X), name: (p) => me.nameOf(p),
    };
  }
  nameOf(p, ev) { const q = p && this.state?.squad?.find((s) => s.id === (p.pid ?? p.id ?? p)); return q ? q.nick || q.name || '' : ev?.playerName || p?.name || ''; }
  caption(n, X = {}) {
    const T = this.teams || [], ev = X.ev, who = this.nameOf(X.h || null, ev), mine = fightCaption(n, X) || eventCaption(n, X, { teams: T, who }) || riteCaption(n, X, { teams: T, who }); if (mine) return mine; const med = this.pressDo(() => PRESS?.pressCaption(n, X, { who: this.nameOf(X.h || X.playerId || null), club: this.state?.club?.name })); if (med) return med; const min = ev?.minute ? `, ${ev.minute}'` : ''; const J = (a, b) => [a, b].filter(Boolean).join(' · ');
    if (n === 'goal') return { title: `Gol do ${T[X.t ?? 0]?.name || 'time'}`, text: who ? who + min : (min ? min.slice(2) : '') }; if (n === 'substitution') return { title: J(X.out && `Sai ${X.out.name || this.nameOf(X.out)}`, X.in && `Entra ${X.in.name || this.nameOf(X.in)}`), text: 'Substituição' };
    if (n === 'card') return { title: X.colors?.at(-1) === 'red' ? 'Cartão vermelho' : 'Cartão amarelo', text: who }; if (n === 'injury') return { title: 'Atendimento', text: who }; if (n === 'entrance') return { title: `${T[0]?.name || ''} × ${T[1]?.name || ''}`, text: 'Os times em campo' };
    if (n === 'lance') { const h = X.h, no = h ? (h.t === this.my ? numberOf(this.state, h.pid) : (h.i % 11) + 1) : 0, q = (ev?.score || this.state?.match?.score || [0, 0]).slice(); if (ev?.type === 'goal') q[X.t] = Math.max(0, q[X.t] - 1); /* o placar é o de antes da batida: a legenda não conta o fim */ return { title: { penalti: 'Pênalti', falta: 'Falta perigosa', cruzamento: X.corner ? 'Escanteio' : 'Bola na área', defesa: ev?.kind === 'one-on-one' || ev?.kind === 'lob' ? 'Cara a cara com o gol' : 'Chute perigoso' }[X.C?.key] || 'Lance decisivo', text: J(who && (no ? `${no} ${who}` : who), J(ev?.minute ? `${ev.minute}'` : '', `${T[0]?.short || ''} ${q[0]} × ${q[1]} ${T[1]?.short || ''}`.trim())) }; }
    const m = this.state?.match, s = m ? `${T[0]?.name || ''} ${m.score[0]} × ${m.score[1]} ${T[1]?.name || ''}` : ''; if (n === 'crowd') return { title: 'Festa na arquibancada', text: T[X.side === 'away' ? 1 : X.side === 'home' ? 0 : this.my]?.name || '' }; if (n === 'halftime') return { title: 'Intervalo', text: s }; if (n === 'return') return { title: 'Segundo tempo', text: s }; if (n === 'fulltime') return { title: X.party ? 'É festa!' : 'Fim de jogo', text: s }; return { title: '', text: '' };
  }
  /** Quem é o ator: identificador estável (dá sempre a mesma cara), nome para as costas e braçadeira. O rival vem do elenco adversário da simulação. */
  who(p, state = this.state) {
    if (p.t === this.my) { const id = String(p.pid || p.i); return { id, name: this.nameOf(p), captain: !!state?.lineup?.captainId && p.pid === state.lineup.captainId }; }
    const club = this.teams?.[p.t], q = /^o/.test(p.pid || '') ? state?.match?.sim?.oppPlayers?.[p.i % 11] : null, name = p.shirtName || q?.name || ''; return { id: `${club?.id || 'rival'}:${q?.name || p.pid || p.i}`, name, captain: p.i % 11 === 5 };
  }
  /** Lance do rival cujo autor não está entre os onze (entrou depois, por exemplo): as costas de quem faz a jogada passam a mostrar o nome certo. */
  christen(p, ev) { if (p.t === this.my || !ev?.playerName || this.who(p).name === ev.playerName) return; p.shirtName = ev.playerName; this.dress(p, this.state); }
  /** Veste quem não joga: treinador, massagista, quarto árbitro, maqueiro, torcedor. */
  staff(i, role, t = 0) {
    if (i === AUX) this.boardT = 0;
    const c = this.teams?.[t]?.colors || { primary: '#0b7a80', secondary: '#f2c14e' }, big = this.level >= 2, sk = { skin: SKINS[(i * 5 + t) % 6], hair: HAIR[(i * 3 + t) % 6] };
    this.look(i, role === 'coach' ? { outfit: big ? 'staff' : 'casual', shirt: big ? hex(solid(c.primary)) : hex(solid(c.secondary)), shorts: '#2b333b', pants: true, cap: big ? false : hex(solid(c.primary)), hair: t ? '#8b8580' : '#4a3a30', belly: 1.25, build: 1.06, ...{ skin: sk.skin } } : role === 'medic' ? { outfit: 'medic', ...sk } : role === 'bearer' ? { outfit: 'medic', coat: false, name: 'MAQUEIRO', ...sk } : role === 'fourth' ? { outfit: 'referee', referee: true, shirt: '#23272c', shorts: '#23272c', socks: '#23272c', trim: '#f2d13c', ...sk } : role === 'guard' ? { outfit: 'staff', shirt: '#2b3138', shorts: '#23282e', trim: '#2b3138', boots: '#16191c', pants: true, cap: '#1d2227', vest: '#f0801f', name: 'SEGURANÇA', build: 1.08, belly: 1.1, ...sk } : role === 'sub' ? { outfit: 'training', shirt: hex(solid(c.primary)), shorts: '#27313b', vest: t ? '#c8e04a' : '#f0801f', ...sk } : role === 'staff' || role === 'photographer' ? { outfit: 'staff', shirt: '#e9e4d8', shorts: '#3b4a5c', pants: true, cap: hex(solid(c.primary)), ...sk } : role === 'gandula' ? { outfit: 'kid', shirt: '#f2c14e', shorts: '#f4f4ef', socks: '#f4f4ef', vest: '#f2c14e', ...sk }
      : { outfit: 'casual', shirt: i % 2 ? c.primary : c.secondary, socks: '#e9e4d8', cap: i % 3 === 0 ? c.secondary : undefined, ...sk });
  }

  /** Cachorro caramelo dormindo na beira do campo, só nos estádios de várzea. */
  addDog(dog, level) { this.dog = dog; this.group.add(dog.group); dog.place(FX(10.6), -(BZ + 0.75), 0.5); dog.setPose('lie'); this.showDog(level); }
  showDog(level) { if (this.dog) this.dog.group.visible = level < 2; }
  get act() { return this.cur ? { name: this.D.lastPlay } : null; }
  recording() { return this.replay.ok && this.replays && this.pace === 1 && !this.reduced && (this.cur?.ev.type === 'goal' ? this.D.lateGoal !== this.cur.ev : !!this.cur?.keyed); } // gol validado pelo vídeo já parou o jogo uma vez: sem replay
  cue(c) {
    this.pressDo((q) => q?.cue(c)); this.sideDo((q) => q?.cue(c));
    if (c.type === 'incident') { const k = `${c.kind}|${c.phase}`; if (k === this.incKey) return; this.incKey = k; } // o lance e a cena avisam; sai um aviso só
    if (c.type === 'attack') { this.heat = Math.max(this.heat, 0.4 + c.danger * 0.5); this.atmo?.cue('attack', c); } else if (c.type === 'goal') { this.heat = 1; this.D.goalX = this.D.ball.x; if (this.cur?.ev.score) this.onScore?.(this.cur.ev); if (!this.reduced) this.rig.shake = 0.35; }
    this.stands(c); this.out(c);
  }
  /** Arquibancada no lance decisivo (contrato 20.3) e o foguetório na boca do túnel. Pênalti visto de cima não tem keyplay: a espera e a batida saem daqui. */
  stands(c) {
    const A = this.atmo, ev = this.cur?.ev, pen = /^penalty/.test(ev?.kind || ''), t = ev?.side === 'away' ? 1 : 0, say = (phase) => A.cue('keyplay', { kind: 'penalty', phase, side: t ? 'away' : 'home', x: this.D.dir(t) }); if (!A) return;
    if (c.type === 'incident') A.cue('incident', c);
    if (c.type === 'keyplay') { if (this.cur) this.cur.keyed = true; A.cue('keyplay', c); } else if (c.type === 'cutscene' && c.on && c.name === 'entrance') A.cue('salute');
    else if (pen && !this.cur.keyed) { if (c.type === 'foul') { this.cur.spot = 1; say('setup'); } else if (this.cur.spot && c.type === 'whistle' && c.kind === 'start') { this.cur.spot = 2; say('run'); } else if (this.cur.spot === 2 && c.type === 'kick') { this.cur.spot = 0; say('strike'); } }
  }
  /** Setor da festa em coordenadas do gramado. */
  crowdSpot(t, full) { const f = this.atmo?.focus?.(t ? 'away' : 'home'); if (!f?.center) return null; const o = this.spot || (this.spot = {}); o.x = f.center.x - STADIUM.x; o.y = f.center.y; o.z = f.center.z - STADIUM.z; o.facing = f.facing; o.width = f.width; if (!full && Math.abs(o.x) > FX(15) && Math.abs(o.z) < FZ(9)) o.x = Math.sign(o.x) * FX(14); return o; }

  start(state, home, away, stadium) {
    this.stop(); const m = state.match, D = this.D, my = this.my = m.isHome === false ? 1 : 0; this.active = true; this.group.visible = true; this.nets = stadium.nets || []; this.tunnel = stadium.spots?.tunnel || null; D.ball.netFree = !this.nets.length; this.foeSubs = 0; this.doneEv = null; this.dirty = false; D.over = null;
    this.teams = [home, away]; this.level = m.venueLevel ?? (my ? home : state.buildings?.stadium)?.level ?? home.stadiumLevel ?? 1; { const q = stadium.spots?.tv; this.tv.venue = q && Number.isFinite(q.y) && Number.isFinite(q.z) ? { level: this.level, cam: { x: q.x || 0, y: q.y, z: q.z } } : null; } /* plataforma de TV do estádio em metros (ESTÁDIO-ESCALA, spots.tv) para a CÂMERA-TV; o estádio antigo não tem: fica null, como sempre */ this.frozen = false; this.auto = { n: 0, want: false }; this.cuts.lastGoal = null; D.keyLog = []; this.fx.trail.clear(); this.kit = this.tv.kit = kits(home.colors, away.colors); for (const p of D.P) p.shirtName = ''; this.marks = brandingOf(state, 'match').shirts; D.foeSide = 1 - my; D.setOpponent(1 - my, (my ? home : away).id); this.shapeKey = ''; for (const p of D.P) { p.out = p.i >= SPARE && p.i !== COACH && p.i !== COACH2; p.low = false; if (p.i >= EXTRA) this.actors.setActive(p.i, !p.out); p.leaving = false; p.exit = null; p.pid = null; }
    this.shape(state); mySlots(state).forEach((s, i) => { const p = D.sides[my][i]; p.pid = s.pid; p.out = !s.pid; }); for (const id of m.sim?.injured || []) { const p = D.sides[my].find((q) => q.pid === id); if (p) p.out = true; }
    D.sides[1 - my].forEach((p, i) => { p.pid = `o${i + 1}`; p.out = i >= 11 - (m.sim?.oppReds || 0); }); for (const p of D.P) if (p.t < 2) this.dress(p, state); this.staff(COACH, 'coach', 0); this.staff(COACH2, 'coach', 1); D.coach(D.P[COACH]); D.coach(D.P[COACH2]);
    for (const i of [REF, AS1, AS2]) { this.look(i, { outfit: 'referee', referee: true, shirt: '#23272c', shorts: '#23272c', socks: '#23272c', trim: '#f2d13c', skin: SKINS[(i * 3) % 6] }); this.actors.setActive(i, true); } for (const i of [AS1, AS2]) this.actors.setProp?.(i, 'linesflag');
    D.team10 = [0, 1].map((t) => D.sides[t].some((p) => p.out)); this.half = m.half === 2 ? 2 : 1; const fresh = !(m.minute > 0) && !(m.events?.length > 1); D.begin(this.half, fresh); const last = m.events?.at(-1)?.type; if (m.finished || last === 'fulltime') D.over = 'fulltime'; else if (last === 'halftime') D.over = 'halftime'; if (D.over) { D.idle(); this.seen = m.events.length; } else this.seen = m.events?.length || 0; this.tv.kind = ''; this.sync(state); this.spoke = false; this.told = null; this.pressDo((q) => q?.start(stadium, state)); this.sideDo((q) => q?.start(stadium, state)); this.draw(); this.tv.update(0.01, null); this.tv.f.x = 0;
  }
  look(i, o) { this.looks[i] = o; this.actors.setLook(i, o); }
  dress(p, state) {
    const k = this.kit, [c1, c2] = p.t ? k.a : k.h, mine = p.t === this.my, W = this.who(p, state), h = hash(W.id), rival = (p.t ? k.h : k.a)[0], light = dist(c2, rival) < 0.42 ? hex(c1) : dist(c1, c2) < 0.3 ? '#f4f4ef' : hex(c2); // calção nunca na cor da camisa rival
    let n = (p.i % 11) + 1; if (mine) n = numberOf(state, p.pid) || n; else if (/^r/.test(p.pid)) n = 11 + +p.pid.slice(1);
    const sk = { ...W, number: n, ...shirtMarks(p.t ? this.marks?.away : this.marks?.home, p.gk ? k.g[p.t] : hex(c1), p.gk ? '#22282e' : light) }; this.look(p.i, p.gk ? { outfit: 'keeper', keeper: true, shirt: k.g[p.t], shorts: '#22282e', socks: '#22282e', ...sk } : { outfit: 'kit', shirt: hex(c1), shorts: light, socks: hex(c1), trim: hex(c2), ...sk }); this.actors.setActive(p.i, !p.out); setBody?.(this.actors, p.i, h % 9973); // passada, braço e postura de cada um
  }
  shape(state) { const S = mySlots(state), key = S.map((s) => s.slot.line + s.slot.v).join(); if (key !== this.shapeKey) { this.shapeKey = key; S.forEach((s, i) => { this.D.sides[this.my][i].slot = s.slot; }); } }
  /** Troca com quem entra vindo da lateral; quem sai caminha para fora vestido como estava. */
  swap(p, pid) { p.shirtName = ''; const old = this.looks[p.i], was = p.pid, sp = this.D.replace(p, pid); if (sp) this.look(sp.i, old); this.dress(p, this.state); this.swapped = { p, sp, out: was, in: pid }; }

  /** Lê o estado: posse, postura, substituições, expulsões, intervalo e fim. Barato e idempotente. */
  sync(state) {
    this.state = state; this.pressDo((q) => q?.sync(state)); const m = state.match, D = this.D; if (!this.active || !m) return; const ps = m.stats?.possession; if (ps) { D.want[0] = clamp(ps[0], 20, 80) / 100; D.want[1] = 1 - D.want[0]; } D.mentality[this.my] = { defensive: -1.3, attacking: 1.5 }[state.lineup?.mentality] || 0; this.tactics(state); this.climate(state);
    if (this.cs || (this.cur && this.D.play)) { this.dirty = true; return; } this.dirty = false; this.shape(state); const S = D.sides[this.my], L = m.sim?.slots ? mySlots(state) : this.keep(S, m.onPitch || []), injured = m.sim?.injured || [], here = (id) => S.some((p) => p.pid === id);
    L.forEach((s, i) => { const p = S[i]; if (s.pid === p.pid) return; if (!s.pid) { if (!p.out && !p.leaving) D.sendOff(p); p.pid = null; return; } if (here(s.pid)) { p.pid = s.pid; this.dress(p, state); return; } this.swap(p, s.pid); });
    for (const p of S) if (p.pid && injured.includes(p.pid) && !p.out && !p.leaving) D.sendOff(p); const gone = D.sides[1 - this.my].filter((p) => p.out || p.leaving).length, reds = m.sim?.oppReds || 0; if (gone < reds) { const f = D.sides[1 - this.my].find((p) => !p.out && !p.leaving && m.sim?.oppPlayers?.some((o) => o.off && o.name === this.who(p).name)) || D.near(1 - this.my, D.ball.x, D.ball.z); if (f) D.sendOff(f); }
    const n = m.events?.length || 0, last = m.events?.[n - 1]; if (n !== this.seen) { this.seen = n; if (last && (last.type === 'halftime' || last.type === 'fulltime') && this.doneEv !== last && D.over !== last.type) this.play(last); } if (m.half === 2 && this.half !== 2 && !this.cur) this.turn(2);
  }
  /** Clima da arquibancada (contrato 16.1): muda na hora se o estado mudar no meio do jogo. */
  climate(state) { const m = state.match, my = m.isHome !== false; if (m.atmosphere) try { this._atmo?.setAtmosphere?.(m.atmosphere, { stakes: m.stakes, supporters: state.supporters, playerIsHome: my, sectorBan: my && state.discipline?.sectorBan > 0 }); } catch (e) { console.warn('Torcida:', e?.message || e); } }
  /** Sem as vagas da simulação: quem segue em campo fica na sua; quem chegou ocupa a de quem saiu. */
  keep(S, ids) { const L = S.map((p) => ({ pid: ids.includes(p.pid) ? p.pid : null })), novos = ids.filter((id) => !S.some((p) => p.pid === id)); for (const agora of [true, false]) L.forEach((l, i) => { if (!l.pid && novos.length && !!S[i].pid === agora) l.pid = novos.shift(); }); return L; }
  turn(h) { this.half = h; this.D.begin(h); this.tv.kind = 'replay'; }

  // ---- Lances ----
  play(ev) {
    if (!this.active || !ev?.type) return Promise.resolve(); if (this.cs) return this.cs.promise.then(() => this.play(ev)); if (this.cur?.ev === ev) return this.cur.promise; if (this.doneEv === ev) return Promise.resolve(); this.finish(); const D = this.D, h = ev.type === 'kickoff' && ev.minute >= 45 ? 2 : this.state?.match?.half; /* a tela chama a saída do 2º tempo antes de a simulação andar */ if (h === 2 && this.half !== 2 && ev.type !== 'halftime') this.turn(2); if (D.over) { if (ev.type === D.over || D.over === 'fulltime') return Promise.resolve(); D.over = null; D.begin(this.half); }
    if (ev.type === 'added') { this.cue({ type: 'added', minutes: ev.added || 0 }); this.boardUp(ev.added || 0); return Promise.resolve(); }
    if (!['goal', 'save', 'miss', 'foul', 'yellow', 'red', 'injury', 'kickoff', 'halftime', 'fulltime', 'incident'].includes(ev.type)) return Promise.resolve();
    if (ev.type === 'kickoff' && !(ev.minute > 0) && !this.spoke && this.state?.press?.conference?.moment === 'pre' && this.cuts.want('conference') && this.media) { this.spoke = true; return this.playCutscene('conference', { moment: 'pre' }).then(() => (this.active ? this.play(ev) : undefined)); } // coletiva de véspera, antes dos times entrarem
    if (ev.type === 'kickoff' && ev.minute >= 45 && this.backFor !== ev && this.day && this.cuts.want('return')) { this.backFor = ev; return this.playCutscene('return').then(() => (this.active ? this.play(ev) : undefined)); } // volta do intervalo, pelo túnel
    const t = ev.side === 'away' ? 1 : 0, hero = t === this.my ? ev.playerId ? D.sides[t].find((p) => p.pid === ev.playerId) : null : ev.playerName ? D.sides[t].find((p) => !p.gk && !p.out && !p.leaving && this.who(p).name === ev.playerName) || null : null, cur = this.cur = { ev }; cur.promise = new Promise((res) => { cur.res = res; }); this.replay.reset(); D.nearAt = D.clearAt = 0; D.replay = (cur.keyed = ev.type === 'save' || ev.type === 'miss', this.recording()) ? this.replay : null; cur.keyed = false; D.goalX = 0; // defesa e pênalti perdido só gravam dentro do lance decisivo (cue 'keyplay')
    cur.left = 40; if (ev.incident) this.cue({ type: 'incident', kind: ev.incident.kind || ev.kind, side: ev.incident.side || ev.side, phase: 'start' }); D.start(ev, hero, () => this.ended(cur)); return ev.type === 'fulltime' ? cur.promise.then(() => this.aftermath(ev)) : cur.promise;
  }
  /** Depois do apito final: o craque na zona mista e, se houver coletiva marcada, o treinador. Sempre resolve. */
  async aftermath(ev) {
    if (!this.active || !this.media || this.told === ev) return; this.told = ev; const m = this.state?.match, P = this.state?.press; if (!m) return; const s = ev.score || m.score || [0, 0], d = s[this.my] - s[1 - this.my], mood = Math.sign(d), id = this.starOf(m, P); if (this.scenes && this.active && id) await this.playCutscene('interview', { playerId: id, mood }); if (this.active && this.state?.match === m && P?.conference?.moment === 'post') await this.playCutscene('conference', { moment: 'post', mood });
  }
  /** Craque do jogo do seu time: a maior nota da imprensa, se as notas já são deste jogo; senão, quem fez o gol decisivo (ou o último). Só vale quem terminou em campo. */
  starOf(m, P) {
    const here = (id) => this.D.sides[this.my].some((p) => p.pid === id && !p.out && !p.leaving), R = P?.ratings, fresh = R && P.ratedRound === m.round; if (fresh) { const L = Object.entries(R).filter(([id, g]) => Number.isFinite(g) && here(id)).sort((a, b) => b[1] - a[1]); if (L[0]) return L[0][0]; }
    const side = this.my ? 'away' : 'home', G = (m.events || []).filter((e) => e.type === 'goal' && e.side === side && e.playerId), key = G[(m.score?.[1 - this.my] || 0)]; for (const e of [key, ...G.slice().reverse()]) if (e && here(e.playerId)) return e.playerId; return null;
  }
  /** Acréscimos: o quarto árbitro mostra a placa na lateral, sem parar o jogo. Se uma cena precisar dele, staff() o entrega a ela. */
  boardUp(n) { const D = this.D, p = D.P[AUX]; if (!n || !p.out || this.cs || this.cur || this.pace > 2) return; this.staff(AUX, 'fourth'); p.out = false; this.actors.setActive(AUX, true); D.place(p, 0, -BEIRA.quarto.z, 0); D.stance(p, 'play'); p.ts = 0; this.actors.setProp?.(AUX, 'board', { out: 0, in: n, led: this.level >= 3 }); const r = D.act(p, 'fo-board-time'), a = r?.duration ? r : D.act(p, 'raise-board', { duration: 3.2 }); p.lock = D.t + 6; this.boardT = Math.max(2.5, a?.duration || 3); }
  boardDown() { this.boardT = 0; const p = this.D.P[AUX]; this.actors.setProp?.(AUX, 'none'); p.out = true; p.lock = 0; this.actors.setActive(AUX, false); }
  ended(cur) { if (this.cur !== cur) return; this.cur = null; this.doneEv = cur.ev; if (cur.ev.incident) this.cue({ type: 'incident', kind: cur.ev.incident.kind || cur.ev.kind, side: cur.ev.incident.side || cur.ev.side, phase: 'end' }); this.replay.reset(); this.moment(cur.ev); this.vignette(cur.ev); if (cur.replaying) this.out({ type: 'replay', on: false }); cur.res(); if (this.dirty && this.state) queueMicrotask(() => this.active && this.sync(this.state)); }
  finish() { if (this.cs) this.endCs(); if (!this.cur) return; const c = this.cur; this.D.abort(); if (this.cur === c) this.ended(c); if (this.active && !this.D.over && !this.D.co) this.D.resume(); }
  setPace(n) { this.pace = n === 2 || n === 4 ? n : 1; if (this.pace !== 1 && this.replay.on) this.endReplay(); if (this.pace === 4 && this.cuts.cur && this.cuts.cur.name !== 'goal') this.skipCutscene(); }
  stop() { this.ballMesh.setBoost?.(1); this.dayDo((q) => q?.stop()); this.active = false; this.pressDo((q) => q?.stop()); this.sideDo((q) => q?.stop()); this.group.visible = false; this.frozen = false; if (this.cur || this.cs) this.finish(); this.cuts.close(); this.stretcher.visible = false; this.things?.clear(); this.rig.release?.();  this.D.idle(); this.replay.reset(); this.nets.forEach((n) => n.scale.set(1, 1, 1)); }

  // ---- Cenas de corte (docs/CONTRATO.md 9.8 e 9.12) ----
  /** Toca uma cena por fora dos lances. Entra na fila se houver lance ou cena em curso. Sempre resolve. */
  playCutscene(name, data) {
    data = { ...(data || {}) }; if (!this.active || !Object.hasOwn(SCENES, name)) return Promise.resolve(); const busy = this.cs || this.cur; if (busy) return busy.promise.then(() => this.playCutscene(name, data));
    if (name === 'goal' || name === 'card' || name === 'injury') { const type = name === 'card' ? (data.color === 'red' ? 'red' : 'yellow') : name; return this.play({ type, kind: null, minute: this.state?.match?.minute || 30, side: data.side || (this.my ? 'away' : 'home'), playerId: data.playerId || null, playerName: data.playerName || '', score: this.state?.match?.score?.slice(), text: '', ...data, ...(type === 'yellow' || type === 'red' ? { kind: data.kind || 'hard-foul' } : {}) }); }
    const D = this.D; if (name === 'substitution' && !this.prepareSub(data)) return Promise.resolve(); if (name === 'fulltime' && !data.result) { const s = this.state?.match?.score || [0, 0], d = s[this.my] - s[1 - this.my]; data.result = d > 0 ? 'W' : d < 0 ? 'L' : 'D'; } if (!this.cuts.want(name)) return Promise.resolve();
    const cs = this.cs = { name, left: 25 }; cs.promise = new Promise((res) => { cs.res = res; }); D.suspend(); D.run(this.cuts.run(name, data), () => this.endCs(cs)); return cs.promise;
  }
  endCs(cs = this.cs) { if (!cs || this.cs !== cs) return; this.cs = null; this.cuts.close(); const D = this.D; if (this.active && !D.over) { D.settle(); D.resume(); } else D.co = null; cs.res(); if (this.dirty && this.state) queueMicrotask(() => this.active && this.sync(this.state)); }
  skipCutscene() { if (!this.cuts.cur) return; if (this.replay.on) this.endReplay(); this.replay.want = false; this.cuts.skip(); this.D.advance(); if (this.frozen) this.tv.update(0.01, null); }
  /** Pausa de verdade: jogo corrido, lances, cenas e replay param onde estão; a torcida segue cantando. */
  setPaused(b) { this.frozen = !!b; }
  /** Acha em campo quem sai e quem entra; a troca pode já ter acontecido no sync. */
  prepareSub(X) {
    if (!X.in && !X.out) return false; if (this.state) { this.dirty = false; this.sync(this.state); } const D = this.D, L = D.sides[this.my], inn = L.find((p) => p.pid === X.in?.id && !p.out && !p.leaving); if (!inn) return false; const w = this.swapped, sp = w && w.p === inn && w.sp && w.out === X.out?.id && !w.sp.out ? w.sp : null, no = (q) => (q ? { ...q, number: q.number || numberOf(this.state, q.id) || 0, name: q.name || this.nameOf(q) } : null);
    const m = this.state?.match, s = m?.score || [0, 0]; X.t = this.my; X.inn = inn; X.outp = sp; if (sp) sp.exit = null; X.out = no(X.out); X.in = no(X.in); X.leading = s[this.my] > s[1 - this.my]; X.pos = D.brain.home(inn, {}); return true;
  }
  /** Festa da torcida por conta própria: depois de virar o placar ou com vantagem no fim. No máximo duas por partida. */
  moment(ev) {
    const C = this.state?.match?.atmosphere; if (C && (C.closedDoors || (this.my ? !C.awayFans : C.protest))) return; // sem gente, ou sem clima, não há festa
    const A = this.auto, s = ev.score, a = this.my, m = this.state?.match; if (!s || A.n >= 2 || !this.active) return; const d = s[a] - s[1 - a];
    if (ev.type === 'goal') { A.want = (ev.side === 'away' ? 1 : 0) === a && d === 1 && s[1 - a] > 0; if (d < 1) A.want = false; return; } if (['kickoff', 'halftime', 'fulltime', 'injury', 'red'].includes(ev.type)) return;
    if (d > 0 && (A.want || (!A.late && (ev.minute || 0) >= 80)) && this.pace < 4 && this.scenes) { if (!A.want) A.late = true; A.want = false; A.n++; const gen = m; queueMicrotask(() => { if (this.active && this.state?.match === gen && !this.cur && !this.cs && !this.D.over) this.playCutscene('crowd'); }); }
  }
  /** Beira de campo por conta própria: a cena de quem perdeu pênalti e, no máximo três vezes por jogo, um instante do banco, do treinador, do gandula ou do cachorro. */
  vignette(ev) {
    if (!this.active || !this.scenes || this.pace > 3 || !ev?.score) return; const A = this.auto, a = this.my, t = ev.side === 'away' ? 1 : 0, min = ev.minute || 0, d = ev.score[a] - ev.score[1 - a], near = ev.type === 'save' || ev.type === 'miss', r = () => this.D.rand();
    let n = null, X = {}; if (near && String(ev.kind || '').startsWith('penalty') && this.hero) { n = 'pen-miss'; X = { h: this.hero, t, saved: ev.type === 'save' }; }
    else if ((A.v || 0) < 3 && min >= 4 && min - (A.vAt ?? -9) >= 9 && ['save', 'miss', 'foul', 'yellow'].includes(ev.type)) {
      const L = [], used = A.used ||= {}, add = (k, x, w) => { if (!used[k]) L.push([k, x, w]); }; if (near && t === a && min >= 65 && d <= 0) add('almost', { t: a }, 3); if (ev.type === 'foul' && min >= 25) add('surround', { t: 1 - t }, 1.4); if (this.level < 2 && this.dog?.group.visible) add('dog', {}, 0.5);
      const lead = ev.score[0] - ev.score[1]; if (min >= 78 && (lead === 1 || lead === 2)) add('gandula', { t: 1 }, 1.6); add('touchline', { t: a, mood: d <= -2 ? 'mad' : near && t === a ? (d < 0 && min >= 70 ? 'despair' : 'hot') : d < 0 ? 'hot' : d > 0 ? (min >= 75 ? 'joy' : 'calm') : r() < 0.5 ? 'calm' : 'hot' }, 1);
      const sum = L.reduce((q, l) => q + l[2], 0); let k = r() * (sum + 1.1); for (const l of L) if ((k -= l[2]) < 0) { [n, X] = l; break; } if (n) { A.v = (A.v || 0) + 1; A.vAt = min; used[n] = 1; }
    }
    if (!n) return; const gen = this.state?.match; queueMicrotask(() => { if (this.active && this.state?.match === gen && !this.cur && !this.cs && !this.D.over) this.playCutscene(n, X); });
  }
  /** Tática visível: só passa ao diretor o que o estado trouxer (contrato 10.1). */
  tactics(state) { const D = this.D, o = this.teams?.[1 - this.my], f = (q) => ({ style: q?.style, pressing: q?.pressing, line: q?.line, tempo: q?.tempo }); D.tactics[this.my] = f(state.lineup?.tactics); D.tactics[1 - this.my] = f(o?.style && typeof o.style === 'object' ? o.style : null); const M = state.match?.opp?.mentality; if (M) D.mentality[1 - this.my] = { defensive: -1.3, attacking: 1.5 }[M] || 0; const cap = state.lineup?.captainId; for (const p of D.sides[this.my]) p.captain = !!cap && p.pid === cap; }

  startReplay() { const D = this.D, k = D.shot?.t ?? D.goalAt - 0.5; if (!this.replay.begin(Math.max(k - 1.1, D.clearAt < k ? D.clearAt + 0.05 : 0), this.cur?.ev.type === 'goal' ? D.goalAt + 0.65 : (D.nearAt || D.t) + 0.6, k)) return this.cutBack(); if (this.cur) this.cur.replaying = true; this.out({ type: 'replay', on: true }); }
  endReplay() { this.replay.on = false; if (this.cur?.replaying) { this.cur.replaying = false; this.out({ type: 'replay', on: false }); } this.cutBack(); }
  /** Volta do replay: corte de TV, com os times já retornando para a saída de bola. */
  cutBack() { this.replay.want = false; if (this.cur && this.cur.ev.type !== 'goal') { this.tv.kind = 'replay'; return; } /* defesa: ninguém sai do lugar, o jogo segue dali */ this.D.clearTasks(); this.D.kickPositions(1.6); this.tv.kind = 'replay'; }
  update(dt) {
    if (!this.active) return; const D = this.D, R = this.replay; let r = null; this.rig.easeInsets?.(dt); const rest = this.dayDo((q) => q?.tick(dt)); /* intervalo: o gramado vive mesmo com a folha aberta, que congela a partida */ if (this.frozen && !rest) { this.tv.update(0, R.on ? R : null); return; }
    const job = this.cs || this.cur; if (job && (job.left -= dt * (this.pace > 1 && !D.cuts.cur ? this.pace : 1)) <= 0) this.finish(); const rate = (rest ? 1 : D.cuts.cur ? [1, 1.3, 1, 1.6][this.pace - 1] : this.pace) * D.slow;
    if (R.on) { r = R; if (!R.wiped && R.end - R.t < 0.36 * 0.24) { R.wiped = true; this.out({ type: 'wipe' }); } if (!R.update(dt)) { r = null; this.endReplay(); D.update(Math.min(dt, 1 / 30)); } } else { D.update(dt * rate); this.dayDo((q) => q?.tick(0)); this.sideDo((q) => q?.update(dt * rate)); if (R.want) { this.startReplay(); if (R.on) { R.update(1e-3); r = R; } } }
    if (this.dog?.group.visible) this.dog.update(dt); this.things?.update(dt * rate); if (this.boardT > 0 && (this.boardT -= dt * rate) <= 0) this.boardDown(); this.draw(r); this.pressDo((q) => q?.update(dt * rate, this.D.ball)); this.ballMesh.update(dt * rate); const jump = this.jump && !this.tv.cuts; this.jump = false; if (jump) { this.tv.kind = ''; this.ballMesh.first = true; } this.tv.update(dt * (1 + (this.pace - 1) * 0.6), r); if (jump) this.rig.snap(); /* sem perseguir a bola de um lado ao outro do campo */ const m = this.state?.match, base = 0.3 + clamp((m?.minute || 0) / 90, 0, 1) * 0.15 + (m && Math.abs(m.score[0] - m.score[1]) < 2 ? 0.08 : 0); this.heat += (base - this.heat) * (1 - Math.exp(-dt * 0.35)); this.atmo?.setIntensity(this.heat); this.atmo?.setMoment?.(m);
    if (this.fx.goals !== this.nets) this.fx.setGoals(this.nets); const K = this.tv.kind, down = (K === 'shot' || K === 'replay') && quality.near > 0; this.fx.update(dt, R.on ? 0.36 : rate, R.on ? { ...r?.ball, inNet: 0 } : D.ball, this.rig.camera, down); // de perto, a rede fina; de cima, a de sempre
    for (let i = 0; i < 2; i++) { const n = this.nets[i]; if (!n || this.netT[i] > 1.8) continue; if (down) { this.netT[i] = 9; n.scale.set(1, 1, 1); continue; } this.netT[i] += dt * (R.on ? 0.4 : this.pace); const T = this.netT[i], k = this.netA[i] * Math.exp(-T * 3.2); if (T > 1.8) n.scale.set(1, 1, 1); else n.scale.set(1 + 0.36 * k * Math.cos(T * 12), 1 - 0.03 * k * Math.sin(T * 15), 1 + 0.025 * k * Math.sin(T * 17)); }
  }
  draw(r) { const B = r ? r.ball : this.D.ball; this.ballMesh.held = r ? !!B.held : this.D.ballHeld; this.ballMesh.side = !r && B.fl && !B.fl.ground ? clamp((B.vz * B.ax - B.vx * B.az) / (B.vx * B.vx + B.vz * B.vz + 1) * -26, -20, 20) : r ? this.ballMesh.side : 0; this.ballMesh.set(B.x, B.y, B.z); }
  debug() { const D = this.D; return { ...D.info(), cam: this.tv.kind === 'shot' ? `${this.cuts.cur?.name || ''}/${D.cam.shot?.kind}` : this.tv.kind, paused: this.frozen, replay: this.replay.on, my: this.my, half: this.half, ball: [D.ball.x, D.ball.y, D.ball.z].map((v) => +v.toFixed(2)), out: D.P.filter((p) => p.i < 22 && p.out).map((p) => p.i), foot: D.ball.owner ? +Math.hypot(D.ball.x - D.ball.owner.x, D.ball.z - D.ball.owner.z).toFixed(2) : null }; }
  dispose() { this.stop(); this.dayDo((q) => q?.dispose()); this.pressDo((q) => q?.dispose()); this.sideDo((q) => q?.dispose()); this.stretcher.userData.dispose(); this.things?.dispose(); this.fx.dispose(); this.dog?.dispose(); this.actors.dispose(); this.ballMesh.dispose(); this.group.removeFromParent(); }
}
