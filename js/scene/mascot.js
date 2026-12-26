// O que o mascote faz (docs/BEIRA.md): cada comportamento é um roteiro curto (gerador) tocado em cima dos atores que já existem. Quem ele é e como se veste vem de
// js/sim/mascot.js e mascot-costumes.js; os gestos de pelúcia, de mascot-moves.js; todo o resto é do inventário (docs/ANIMACOES.md).
//   const mk = new Mascot({ actors, i, kids: [índices], seed, reduced }); mk.dress(mascotOf(clube, estado)); mk.setPlace({ home, crowd, posts });
//   mk.play('danca')   começa um comportamento (devolve quanto dura, em segundos)      mk.update(dt)   anda com o relógio de quem o hospeda
//   mk.auto = true     sem nada para fazer, ele inventa: anima a torcida, muda de ponto, faz a mania da espécie, tropeça
// Serve à partida (sideline.js) e ao clube em dia sem jogo (mascot-club.js). Módulo puro: sem Three.js e sem DOM.
import { Actors } from './actors.js';
import { mascotLook } from './mascot-costumes.js';
import { installPlush } from './mascot-moves.js';
import { rng } from './director/const.js';

installPlush(Actors);
const PI = Math.PI, hyp = Math.hypot, WALK = 1.5, JOG = 3.1, RUN = 4.4;
/** A dança de cada um: [a de sempre, a segunda]. */
const DANCE = { sapo: ['mk-groove', 'sh-frevo'], coruja: ['mk-flap', 'mk-groove'], boi: ['mk-belly', 'mk-groove'], jegue: ['sh-passinho', 'mk-belly'], peixe: ['mk-flap', 'sh-samba'], espantalho: ['mk-scarecrow', 'sh-frevo'], bode: ['mk-groove', 'sh-passinho'], jacare: ['mk-belly', 'sh-samba'], tatu: ['mk-groove', 'mk-belly'], onca: ['sh-samba', 'mk-groove'], periquito: ['mk-flap', 'sh-passinho'], capivara: ['mk-belly', 'mk-groove'], galo: ['mk-flap', 'mk-groove'], caramelo: ['mk-groove', 'sh-frevo'] };
/** A mania de cada espécie, a mesma que a ficha dele conta. [tipo, nome, segundos] */
const HABIT = {
  sapo: [['act', 'mk-hop'], ['act', 'front-flip'], ['act', 'mk-bow']], coruja: [['act', 'binoculars'], ['act', 'nap']], boi: [['pose', 'sh-bull', 2.4], ['act', 'mk-bow']], jegue: [['pose', 'sh-sit-grass', 5], ['act', 'shrug']], peixe: [['run', 'belly-slide'], ['pose', 'sh-clap', 2]],
  espantalho: [['pose', 'mk-scarecrow', 6]], bode: [['act', 'header-stand'], ['act', 'header-stand'], ['act', 'flex']], jacare: [['lie', 'sh-starfish', 5]], tatu: [['run', 'roll'], ['run', 'roll'], ['act', 'shrug']], onca: [['act', 'coach-eyes'], ['pose', 'sh-pose-cross', 3]],
  periquito: [['act', 'coach-shout'], ['pose', 'mk-flap', 2.4]], capivara: [['pose', 'sh-sit-grass', 6]], galo: [['act', 'coach-shout'], ['pose', 'mk-flap', 3]], caramelo: [['circle', '', 2], ['act', 'mk-bow']],
};
const kidsOf = (T) => T.kids.filter((k) => T.A.a[k]);

export const MASCOT_ACTS = {
  entrada: { pt: 'Vem na frente das crianças', T: 7.5, wide: { d: 15 }, *run(T, o) {
    const P = T.place, K = kidsOf(T), a = o.from || P.tunnel || P.home, b = o.to || P.centre || P.home, l = hyp(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, f = Math.atan2(ux, uz), v = o.v || WALK; T.put(a.x, a.z, f); T.pose('mk-march');
    K.forEach((k, i) => { const e = 1.35 + i * 0.85, s = (i % 2 ? 1 : -1) * 0.12, x = a.x - ux * e + uz * s, z = a.z - uz * e - ux * s; T.kid(k, x, z, f, 'play'); T.A.goTo(k, b.x - ux * e + uz * s, b.z - uz * e - ux * s, { speed: v }); }); T.go(b.x, b.z, v);
    yield Math.min(2, l / v * 0.4); T.act('wave-fans'); K.forEach((k, i) => i % 2 || T.A.act(k, 'celebrate', { style: 'arms' })); yield () => T.there(b.x, b.z, 0.4); T.face(b.x + ux, b.z + 6); K.forEach((k) => T.A.act(k, 'jump', { power: 0.25 })); yield T.act('mk-hop'); T.pose(T.dance[0]); yield 2.2; T.pose('play'); } },
  danca: { pt: 'Gol da casa', T: 10.5, *run(T, o) {
    yield T.act('mk-hop') * 0.95; const c = T.place.crowd, a = T.at(), far = hyp(c.x - a.x, c.z - a.z); if (far > 1.6) { T.A.act(T.i, 'run-arms', {}); yield* T.walk(c.x, c.z, RUN, 5); } T.look(null); T.cheer(); yield T.act('raise-crowd') * 0.95; T.face(T.at().x, T.at().z + 6);
    T.pose(T.dance[0]); yield o.brief ? 2 : 3.2; T.pose(T.dance[1]); yield o.brief ? 1.4 : 2.8; T.pose('play'); yield T.act('mk-bow') * 0.9; } },
  desaba: { pt: 'Gol sofrido', T: 11, *run(T, o) {
    yield T.r(0.1, 0.5); T.look(null); if (T.m?.species === 'tatu' && T.chance(0.5)) { yield* T.habit(['run', 'roll']); yield* T.habit(['run', 'roll']); } yield T.act('mk-splat'); yield o.brief ? 1.2 : T.r(2.4, 4); T.pose('play'); yield T.act('up-back') * 0.95; T.pose('sh-hands-knees'); yield 1.4; T.pose('sh-walk-sad'); const h = T.place.home; yield* T.walk(h.x, h.z, 0.95, 6); T.pose('play'); yield T.act('shrug'); } },
  tropeco: { pt: 'Tropeça e disfarça', T: 8.2, *run(T) { const a = T.at(), h = T.place.home, d = h.x >= a.x ? 1 : -1; T.look(null); T.face(a.x + d * 6, a.z); yield 0.45; T.go(a.x + d * 2.4, a.z, JOG); yield 0.62; yield T.act('mk-trip'); T.cheer(); yield 0.15; yield T.act('mk-bow'); } },
  anima: { pt: 'Anima a torcida', T: 11, *run(T) { T.look(null); T.cheer(); yield 0.5; yield T.act('raise-crowd') * 0.96; T.pose('sh-clap', { high: 1 }); yield T.r(2, 3.4); T.pose('play'); yield T.act(T.pick(['cup-ear', 'raise-crowd', 'heart-hands', 'wave-fans'])) * 0.96; T.pose('sh-wave-arms'); yield T.r(1.8, 3); T.pose('play'); } },
  passeia: { pt: 'Muda de ponto acenando', T: 9, *run(T) { const L = T.place.posts || [T.place.home], a = T.at(), q = T.want || L.reduce((b, p) => (hyp(p.x - a.x, p.z - a.z) > hyp(b.x - a.x, b.z - a.z) ? p : b), L[0]); T.want = null; T.place.home = q; T.look(null); T.pose('mk-march'); const far = hyp(q.x - a.x, q.z - a.z); T.go(q.x, q.z, far > 12 ? JOG : WALK); yield Math.min(1.6, far * 0.2); T.act('wave-fans'); yield* T.until(() => T.there(q.x, q.z, 0.35), 24); T.pose('play'); T.face(q.x, q.z + 6); yield 0.6; } },
  mania: { pt: 'A mania da espécie', T: 6.5, *run(T) { T.look(null); T.face(T.at().x, T.at().z + 6); yield 0.4; for (const h of HABIT[T.m?.species] || HABIT.galo) yield* T.habit(h); T.pose('play'); } },
  imita: { pt: 'Arremeda o treinador', T: 6, *run(T, o) { T.look(null); T.face(T.at().x, T.at().z + 6); yield 0.3; yield T.act(o.as || 'coach-shout') * 0.95; T.pose('sh-coach-cross'); yield 2; T.pose('play'); } },
  festa: { pt: 'Festa de título', T: 14, *run(T) { for (let n = 0; n < 40; n++) { yield T.act('mk-hop') * 0.95; T.pose(T.dance[n % 2]); yield T.r(2.6, 3.6); T.pose('sh-frevo'); yield 2.2; T.pose('play'); yield T.act(T.pick(['raise-crowd', 'camera-kiss', 'flex', 'mk-bow'])) * 0.95; } } },
  ciranda: { pt: 'Ciranda com a criançada', T: 10, wide: { d: 12 }, *run(T) { const K = kidsOf(T), a = T.at(), R = 1.75; T.look(null); K.forEach((k, i) => { const u = i / K.length * PI * 2; T.kid(k, a.x + Math.sin(u) * R, a.z + Math.cos(u) * R, u + PI / 2, 'play'); }); T.pose('mk-groove');
    for (let t = 0; t < 9; t += 0.3) { K.forEach((k, i) => { const u = i / K.length * PI * 2 + t * 0.85 + 0.7; T.A.goTo(k, a.x + Math.sin(u) * R, a.z + Math.cos(u) * R, { speed: 1.75 }); }); yield 0.3; } K.forEach((k) => { T.A.halt(k); T.A.act(k, 'celebrate', { style: 'arms' }); }); T.pose('play'); yield T.act('mk-hop'); } },
  // ---- Pontas nas cenas de corte (sideline.js): duram até o próximo corte
  'tv-abre': { pt: 'Abre-alas dos times', T: 4, *run(T, o) { T.look(null); T.pose('mk-march', { fade: 0.01 }); T.A.goTo(T.i, T.at().x + o.e * 40, T.at().z, { speed: o.v }); yield 0.5; T.act('wave-fans'); yield 3; } },
  'tv-festa': { pt: 'Festa no fundo do plano', T: 5, *run(T) { T.pose(T.dance[Math.floor(T.rand() * 2)], { fade: 0.01 }); yield 5; } },
  'tv-triste': { pt: 'Não aguentou', T: 5, *run(T) { if (T.chance(0.5)) { T.pose('sh-starfish', { fade: 0.01 }); T.A.settle?.(T.i); yield 6; } else { yield T.act('mk-splat'); yield 3; } } },
  'tv-imita': { pt: 'Arremeda o treinador', T: 5, *run(T) { T.pose('sh-coach-cross', { fade: 0.01 }); yield 0.45; yield T.act('coach-shout'); yield 1; } },
  'tv-danca': { pt: 'A TV mostra a dança', T: 4, *run(T) { T.look(null); T.pose(T.dance[0], { fade: 0.01 }); yield 1.25; yield T.act('mk-hop') * 0.92; T.pose(T.dance[1]); yield 3; } },
  'tv-desaba': { pt: 'A TV mostra o desabamento', T: 6, *run(T) { T.look(null); yield T.act('mk-splat'); yield 4; } },
  selfie: { pt: 'Foto com a criançada', T: 6, wide: { d: 12 }, *run(T) { const K = kidsOf(T), a = T.at(), L = [[-0.95, 0.35], [0.95, 0.3], [-1.55, 0.05], [1.5, 0]]; T.look(null); T.face(a.x, a.z + 6); K.forEach((k, i) => { T.kid(k, a.x + L[i][0] * 2.2, a.z + 2 + i * 0.4, PI, 'play'); T.A.goTo(k, a.x + L[i][0], a.z + L[i][1], { speed: 2.6, face: { x: a.x, z: a.z + 8 } }); }); yield 1.5; T.pose('sh-pose-flex'); K.forEach((k, i) => T.A.setStance(k, ['sh-pose-cross', 'sh-wave-arms', 'sh-pose-flex', 'sh-wave-arms'][i % 4])); yield 2.6; K.forEach((k) => T.A.setStance(k, 'play')); T.pose('play'); yield T.act('heart-hands') * 0.9; } },
};

export class Mascot {
  constructor({ actors, i, kids = [], seed = 1, reduced = false }) { this.A = actors; this.i = i; this.kids = kids; this.rand = rng(seed); this.reduced = reduced; this.m = null; this.dance = DANCE.galo; this.place = { home: { x: 0, z: 0, f: 0 }, crowd: { x: 0, z: -4, f: PI }, posts: null }; this.auto = false; this.gen = null; this.wait = 0; this.name = ''; this.next = 2; this.mood = 0; this.ball = null; this.want = null; this.last = ''; this.trips = 0; this.t = 0; }
  dress(m) { this.m = m; this.dance = DANCE[m?.species] || DANCE.galo; this.A.setLook(this.i, mascotLook(m)); this.A.setProp(this.i, 'none'); this.A.setActive(this.i, true); this.trips = 0; return this; }
  setPlace(p) { this.place = { ...this.place, ...p }; return this; }
  show(on) { this.A.setActive(this.i, !!on); if (!on) for (const k of this.kids) if (this.lent) this.A.setActive(k, false); if (!on) this.lent = false; }
  get busy() { return !!this.gen; }

  // ---- O que os roteiros usam ----
  r(a, b) { return a + (b - a) * this.rand(); } chance(p) { return this.rand() < p; } pick(L) { return L[Math.floor(this.rand() * L.length)]; }
  at() { return this.A.a[this.i]; }
  put(x, z, f = 0) { this.A.setBase?.(this.i, null); this.A.place(this.i, x, z, f); this.A.settle?.(this.i); }
  act(n, o) { return this.A.act(this.i, n, o || {}).duration || 0.5; }
  pose(n, o) { this.A.setStance(this.i, n, o); }
  go(x, z, v, o) { this.A.goTo(this.i, x, z, { speed: v, stopAt: 0.12, ...o }); }
  there(x, z, d = 0.3) { const a = this.at(); return hyp(a.x - x, a.z - z) < d; }
  *until(f, to = 10) { const e = this.t + to; yield () => f() || this.t >= e; }
  *walk(x, z, v, to = 12) { this.go(x, z, v); yield* this.until(() => this.there(x, z, 0.35), to); this.A.halt(this.i); }
  face(x, z) { const a = this.at(); this.A.goTo(this.i, a.x, a.z, { speed: 0.3, face: { x, z }, stopAt: 0.6 }); }
  look(p) { this.eyes = p; if (!p) this.A.lookAt(this.i, null); }
  /** Vira para a arquibancada da frente. */
  cheer() { const a = this.at(), c = this.place.crowd; this.face(a.x + Math.sin(c.f ?? PI) * 6, a.z + Math.cos(c.f ?? PI) * 6); }
  kid(k, x, z, f, st = 'play') { this.lent = true; this.A.setActive(k, true); this.A.setStance(k, st, { fade: 0.01 }); this.A.place(k, x, z, f); }
  *habit([kind, n, T]) {
    if (kind === 'act') yield this.act(n) * 0.96; else if (kind === 'pose') { this.pose(n); yield T || 3; this.pose('play'); yield 0.35; }
    else if (kind === 'lie') { this.pose(n, { fade: 0.8 }); yield T || 4; this.pose('play'); yield this.act('up-back') * 0.95; }
    else if (kind === 'run') { const a = this.at(), h = this.place.home, d = h.x >= a.x ? 1 : -1; this.face(a.x + d * 6, a.z); yield 0.4; this.go(a.x + d * 5, a.z, JOG); yield 0.5; const t = this.act(n); this.A.halt(this.i); yield t * 0.98; }
    else if (kind === 'circle') { const a = this.at(), x = a.x, z = a.z + 1.1, f0 = PI; for (let k = 1; k <= (T || 2) * 8; k++) { const u = f0 + k * PI / 4; this.go(x + Math.sin(u) * 1.1, z + Math.cos(u) * 1.1, JOG); yield 0.27; } this.A.halt(this.i); yield 0.3; }
  }

  /** Começa um comportamento agora, largando o que estava fazendo. */
  play(name, o = {}) { const S = MASCOT_ACTS[name]; if (!S || !this.m) return 0; this.drop(); this.name = name; this.gen = S.run(this, o); this.wait = 0; return S.T; }
  /** Larga o que estava fazendo e fica em pé (quem estava no chão levanta). */
  drop() { if (!this.gen) return; this.gen = null; this.name = ''; const a = this.at(); if (a.st !== 'play') { this.pose('play'); } if (this.lent) { for (const k of this.kids) this.A.setActive(k, false); this.lent = false; } }
  /** Sem compromisso: escolhe o que fazer. mood: 1 ganhando, 0 empate, -1 perdendo. */
  choose() {
    if (this.want) return 'passeia'; const L = [['anima', this.mood < 0 ? 3.2 : 2.6], ['mania', 1.7], ['passeia', (this.place.posts?.length || 0) > 1 ? 1.1 : 0], ['imita', this.last === 'imita' ? 0 : 0.7], ['tropeco', this.trips < 2 && this.t > 25 && !this.reduced ? 0.9 : 0]].filter(([n]) => n !== this.last || n === 'anima'); let k = this.rand() * L.reduce((s, q) => s + q[1], 0); for (const [n, w] of L) if ((k -= w) < 0) return n; return 'anima';
  }
  update(dt) {
    this.t += dt; const E = this.eyes || (!this.gen ? this.ball : null); if (E) this.A.lookAt(this.i, E.x, E.z);
    if (!this.gen) { if (this.auto && this.m && (this.next -= dt) <= 0) { const n = this.choose(); if (n === 'tropeco') this.trips++; this.last = n; this.play(n); } else return; }
    for (let n = 0; n < 6; n++) { if (typeof this.wait === 'function' ? !this.wait() : (this.wait -= n ? 0 : dt) > 0) return; const q = this.gen?.next(); if (!q || q.done) { this.gen = null; this.name = ''; this.next = this.r(3, 7); if (this.lent && this.auto) { for (const k of this.kids) this.A.setActive(k, false); this.lent = false; } return; } this.wait = q.value ?? 0; }
  }
  stop() { this.gen = null; this.show(false); }
}
