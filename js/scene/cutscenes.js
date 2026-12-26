// Cenas de corte da partida (docs/CONTRATO.md 9.8 e 9.12). Cada cena é um roteiro (generator) que o diretor executa no lugar do jogo corrido:
// cede segundos ou condições, move atores com as ordens do diretor e troca de plano com S.cut(). Módulo puro: sem Three.js e sem DOM,
// então roda no node com StubActors (tests em director/selftest.js, runScenes).
// Regra da casa: S.put() (teleporte) só no mesmo instante de um S.cut(). O corte esconde o reposicionamento.
import './cutscenes-poses.js';
import { goal } from './cutscenes-goal.js';
import { entrance, substitution, crowd, card, injury, halftime, fulltime } from './cutscenes-game.js';
import { eventScenes } from './cutscenes-events.js';
import { RITES } from './cutscenes-party.js';
import { lance } from './director/keyplays.js';
import { resolve } from './director/shots.js';
import { GX, BZ, REAL, OUT_Z, EDGE_X, EDGE_Z, X as FX, REF, AS1, AS2, EXTRA, COACH, COACH2, clamp, hyp } from './director/const.js';
import { BEIRA } from './scale.js';

/** As cenas da imprensa são opcionais: se o módulo delas falhar, as outras seguem. */
const { pressScenes } = await import('./cutscenes-press.js').catch((e) => { console.warn('Sem cenas da imprensa:', e?.message || e); return { pressScenes: {} }; });
/** Briga em campo (contrato, seção 24): também opcional. Sem ela, a expulsão sai como cartão comum e o apito final segue direto. */
export const { fightScenes, fightCaption } = await import('./cutscenes-fight.js').catch((e) => { console.warn('Sem cenas de briga:', e?.message || e); return { fightScenes: {}, fightCaption: () => null }; });

export const SCENES = { entrance, goal, substitution, crowd, card, injury, halftime, fulltime, lance, ...RITES, ...eventScenes, ...pressScenes, ...fightScenes };

/** O que o diretor não sabe e a partida informa. Os padrões servem para os testes. */
const HOOKS = {
  my: 0, level: 1, pace: 1, aspect: 1, enabled: true, reduced: false, state: null,
  tunnel: null,                                  // boca do túnel ou portão do estádio: { x, z, ry, kind, w, len }
  front: () => null,                             // (time) → frente do setor da torcida
  look() {}, prop() {}, mood() {}, show() {},    // veste, dá adereço, muda o humor da torcida, acende sinalizador e bandeirão
  person: () => null,                            // (time, id, nome) → o ator que é aquele jogador, ou null
  press: () => null,                             // cenário e gente da imprensa: MatchPress.hook(comando, dados), em press-set.js
  stage: () => null,                             // pedidos à arquibancada dos eventos: Atmosphere.stage(comando, dados)
  thing() {},                                    // objeto de cena (nome, lugar ou null): 'cup', 'bench', 'bottle', 'coin', 'splash', em show-things.js
  dog() {}, board: () => null, swapBoard() {}, stretcher() {}, crowdRate() {}, replay: () => false, caption: () => null, name: () => '',
};

/** Poses de gente em pé: quem está numa delas e tapa o assunto sai da frente como qualquer outro. Deitado, sentado e abraçado ficam. */
const UPRIGHT = /^(cs-hips|sh-clap|sh-wave-arms|sh-hands-knees|sh-argue|party|tense)$/;
/** O ponto cai no caminho [a, b, largura] que alguém vai percorrer no plano? */
const routed = ([a, b, w], x, z) => { const dx = b.x - a.x, dz = b.z - a.z, f = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return hyp(x - a.x - dx * f, z - a.z - dz * f) < w; };
/** Ferramentas de quem dirige uma cena. */
class Set0 {
  constructor(D, M, name) { this.D = D; this.M = M; this.name = name; this.mode = M.pace >= 4 ? 2 : M.pace >= 2 ? 1 : 0; this.full = this.mode === 0; this.calm = !!M.reduced; }
  /** Duração por ritmo: 1×, 2×, 4×. */
  T(a, b = a * 0.6, c = b * 0.7) { return [a, b, c][this.mode]; }
  cut(s) { const C = this.D.cam; C.kind = 'shot'; C.shot = s; C.p = null; this.cutAt = this.D.t; for (const p of this.D.P) if (p.i < EXTRA && !p.leaving && !this.claimed.has(p) && p.task) p.task = null; if (!s.free) this.open(s); return s; }
  /** Abre o quadro: no instante do corte, quem ficaria entre a lente e o assunto vai para fora do enquadramento. `sweep`: deslocamento do assunto durante o plano; `route`: [a, b, largura], caminho que tem que ficar livre. */
  open(s) {
    const D = this.D, q = resolve({ ...s, p: null, time: 0 }, 0, {}, true), W = Math.max(s.w, s.t * (this.M.aspect || 1)), keep = new Set([s.at, ...(s.skip || [])]), L = s.sweep ? [0, 0.33, 0.66, 1] : [0], SX = s.sweep?.x || 0, SZ = s.sweep?.z || 0, dx = q.x - q.px, dz = q.z - q.pz, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l;
    const off = (x, z) => { let m = 0; for (const k of L) { const rx = x - q.px - SX * k, rz = z - q.pz - SZ * k, f = (rx * ux + rz * uz) / l, e = Math.abs(rz * ux - rx * uz), h = W * Math.max(f, 0) + 0.75; if (f > -0.02 && f < (s.depth ?? 0.86) && e < h) m = Math.max(m, h - e); } return m; };
    const B = D.ball; if (!B.owner && !s.ball && off(B.x, B.z)) { let to = null; for (let r = 1.5; r < 16 && !to; r += 1.5) for (let a = 0; a < 10 && !to; a++) { const x = B.x + Math.sin(a * 0.63) * r, z = B.z + Math.cos(a * 0.63) * r; if (Math.abs(x) < GX - 1 && Math.abs(z) < BZ - 0.9 && !off(x, z)) to = [x, z]; } if (to) { B.put(to[0], to[1]); B.dead = true; } } // a bola não fica de primeiro plano
    for (const p of D.P) {
      if ((p.out && !p.leaving) || (p.low && !UPRIGHT.test(p.stance)) || keep.has(p) || !off(p.x, p.z)) continue; let best = null, bd = 1e9; // o lugar livre mais perto
      for (let r = 1; r < 14 && !best; r += 0.8) for (let a = 0; a < 12; a++) { const x = p.x + Math.sin(a * 0.524) * r, z = p.z + Math.cos(a * 0.524) * r; if (Math.abs(x) > GX - 0.2 || Math.abs(z) > BZ + 0.3 || off(x, z) || (s.route && routed(s.route, x, z))) continue; const c = Math.min(...D.P.map((o) => (o === p || (o.out && !o.leaving) ? 9 : hyp(o.x - x, o.z - z)))); if (c > 0.8 && r - c * 0.1 < bd) { bd = r - c * 0.1; best = [x, z]; } }
      if (!best) continue; const f0 = p.facing, st = p.stance; if (p.i < EXTRA) { this.put(p, best[0], best[1], f0); D.stance(p, st); this.hold(p, null); } else D.place(p, best[0], best[1], f0);
    }
  }
  /** Quem a cena já dirigiu; os outros param no primeiro corte, para ninguém entrar em quadro por acaso. */
  claimed = new Set();
  put(p, x, z, f = 0, st) { if (!p) return; this.claimed.add(p); const D = this.D; if (p.i >= EXTRA) { p.out = false; D.actors.setActive(p.i, true); } if (p.out && !p.leaving) return; D.place(p, x, z, f); p.tx = x; p.tz = z; p.ts = 0; p.face = null; p.free = false; p.stick = null; p.dt = 0.2; if (st) D.stance(p, st, {}); }
  go(p, x, z, v, o) { this.claimed.add(p); return this.D.task(p, x, z, v, o); }
  /** Parado onde está, olhando para um ponto. */
  hold(p, face = null) { this.claimed.add(p); this.D.task(p, p.x, p.z, 0, { face, stop: 9, turn: true }); }
  /** Gesto que prende o ator até terminar (ou por `lock` segundos). */
  act(p, name, o = {}, lock) { if (!p || (p.out && !p.leaving)) return { contact: 0, duration: 0 }; const r = this.D.act(p, name, o); p.lock = this.D.t + (lock ?? r.duration * 0.92); return r; }
  st(p, n, o) { if (p && !(p.out && !p.leaving)) this.D.stance(p, n, o); }
  slow(k) { k = this.calm ? 1 : k; this.D.slow = k; this.M.crowdRate(k); }
  /** Frente do setor da torcida do time t: { x, z, n: normal para o campo, u: ao longo da fila }. */
  front(t) { const q = this.M.front(t) || { x: t ? FX(11) : 0, z: -(OUT_Z + 0.1), facing: 0, width: t ? 6 : 12 }, s = Math.sin(q.facing), c = Math.cos(q.facing); return { x: q.x, z: q.z, n: [s, c], u: [c, -s], a: q.facing, width: q.width || 10 }; }
  team(t, gk = false) { return this.D.sides[t].filter((p) => !p.out && !p.leaving && (gk || !p.gk)); }
  near(t, p, n, skip = []) { return this.team(t).filter((q) => q !== p && !skip.includes(q)).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z)).slice(0, n); }
  extra(i, role, t = this.M.my) { const p = this.D.P[i]; this.M.look(i, role, t); this.M.prop(i, 'none'); this.used.add(i); return p; }
  used = new Set();
  /** Até a beira da placa ou do alambrado. */
  field2(x, z) { const ex = REAL ? EDGE_X - 0.6 : 16.9, e0 = REAL ? EDGE_Z - 0.6 : BZ + 0.95, e1 = REAL ? EDGE_Z - 0.6 : BZ + 0.9; return { x: clamp(x, -ex, ex), z: clamp(z, -e0, e1) }; }
  /** Juiz e bandeiras para longe da festa. */
  officials(x) { [REF, AS1, AS2].forEach((i, k) => { const p = this.D.P[i]; this.put(p, x + k * 0.5, [3, BZ + 0.55, -BZ - 0.55][k], k === 1 ? Math.PI : 0); this.hold(p, null); }); }
  /** Treinadores fora do quadro quando a câmera olha a torcida; um deles pode ficar. */
  benches(keep = null) { for (const i of [COACH, COACH2]) { const p = this.D.P[i]; if (p === keep || p.out) continue; this.used.add(i); this.put(p, i === COACH ? -FX(8.4) : FX(8.4), REAL ? -BEIRA.tecnico.z : -BZ - (this.M.level < 2 ? 0.85 : 1.05), 0); } }
  /** Meia-largura de um geral: no celular em pé fecha mais, para a torcida não virar uma tira. */
  wide(w) { return this.M.aspect < 1 ? w * 0.62 : w; }
  field(x, z) { return { x: clamp(x, -(GX - 0.6), GX - 0.6), z: clamp(z, -BZ - 0.4, BZ + 0.2) }; }
}

export class Cuts {
  constructor(D, hooks = {}) { this.D = D; this.M = Object.create(HOOKS, Object.getOwnPropertyDescriptors(hooks)); this.cur = null; D.cuts = this; }
  /** A cena cabe agora? Em 4× só a de gol. */
  want(name) { return this.M.enabled && !this.cur && !!SCENES[name] && (this.M.pace < 4 || name === 'goal'); }
  /** Roteiro completo de uma cena: anuncia, roda, e deixa tudo no estado final, mesmo se for pulada. */
  *run(name, data = {}) {
    const D = this.D; D.veil?.(false); const S = new Set0(D, this.M, name), c = this.cur = { name, S, data, skip: false, t0: D.t }; D.slow = 1; D.emit('cutscene', { name, on: true, side: name === 'substitution' ? ((data.t ?? this.M.my) ? 'away' : 'home') : undefined, caption: this.M.caption(name, data) }); const g = SCENES[name](S, data);
    for (;;) {
      if (c.skip) { g.return(); break; } let r; try { r = g.next(); } catch (e) { console.error(`Cena ${name}:`, e); break; } if (r.done) break; const w = r.value, end = typeof w === 'number' ? D.t + w : 0;
      yield () => this.cur !== c || c.skip || (typeof w === 'number' ? D.t >= end - 1e-6 : typeof w === 'function' ? w() : true); if (this.cur !== c) return;
    }
    this.close();
  }
  skip() { if (this.cur) this.cur.skip = true; }
  /** Fecha a cena em curso: estado final, gente de apoio fora, câmera de volta. Pode ser chamado a qualquer momento. */
  close() {
    const c = this.cur; if (!c) return; this.cur = null; const D = this.D, S = c.S; D.slow = 1; this.M.crowdRate(1); D.timers.length = 0; D.pending = 0; for (const p of D.P) { p.kicking = false; p.lock = Math.min(p.lock, D.t + 0.4); if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } }
    try { SCENES[c.name].end?.(S, c.data, c.skip); } catch (e) { console.error(e); }
    for (const i of S.used) { const p = D.P[i]; this.M.prop(i, 'none'); if (i === COACH || i === COACH2) { this.M.look(i, 'coach', i - COACH); D.coach(p); } else { p.out = true; p.leaving = false; p.exit = null; p.task = null; D.actors.setActive(i, false); } }
    this.M.stretcher(null); D.cam.kind = D.over ? 'wide' : 'play'; D.cam.p = null; D.cam.shot = null; D.emit('cutscene', { name: c.name, on: false });
  }
}
