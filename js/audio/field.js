// O calor do campo: goleiro, zaga, treinador, banco, travas, fôlego. Vozes curtas e sem palavra que se entenda.
// Quanto se ouve depende de onde está a câmera: 1 de cima, 2 fechada no lance, 3 dentro do gramado.
import { rng, gen, buf, biquad, mix, finish, clamp, lerp, smooth } from './dsp.js';
import { choir, VOICE_RATE } from './voices.js';
import { thump } from './effects.js';

const V = (fn) => { fn.rate = VOICE_RATE; return fn; };
/**
 * Uma garganta falando ou gritando. notes: [segundos, semitons, vogal, corte antes (0 a 1)]. f: tom de repouso; force: 0 fala, 1 berro.
 */
export function talk(sr, seed, f, notes, { force = 0.6, tract = 1 } = {}) {
  const dur = notes.reduce((s, x) => s + x[0], 0), at = []; let t0 = 0; for (const x of notes) { at.push(t0); t0 += x[0]; }
  const find = (t) => { let k = 0; while (k < at.length - 1 && t >= at[k + 1]) k++; return k; };
  const T = (p) => p * dur;
  const out = choir(sr, dur + 0.03, seed, {
    n: 1, groups: 1, f0: [f, f * 1.01], late: 0.004, loose: 0, breath: lerp(0.1, 0.34, force), wobble: 0.02, q: lerp(6, 3.8, force), tract,
    pitch: (p) => { const t = T(p), k = find(t), x = t - at[k], b = k ? notes[k - 1][1] : notes[k][1] - 2; return 2 ** ((lerp(b, notes[k][1], smooth(0, 0.05, x)) - 2.5 * smooth(0.5, 1, x / notes[k][0]) * (k === notes.length - 1 ? 1 : 0.3)) / 12); },
    env: (p) => { const t = T(p), k = find(t), x = t - at[k], d = notes[k][0]; return smooth(0, 0.03, x) * (1 - (k === notes.length - 1 ? 1 : notes[k + 1][3] ?? 0.5) * smooth(d - 0.04, d, x)) * (0.8 + 0.2 * Math.exp(-x / 0.08)); },
    say: (p) => { const t = T(p), k = find(t); return [k ? notes[k - 1][2] : notes[k][2], notes[k][2], smooth(0, 0.045, t - at[k])]; },
  });
  if (force > 0.4) for (const d of out) { const c = biquad(sr, 'bp', 1150, 0.8); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] * 0.7 + c(d[i]) * 0.9) * (1 + force)); }
  return finish([out[0]], 0.9);
}
/** Travas na grama: três cravos e o tufo que cede. */
function studs(sr, seed) {
  const r = rng(seed), bp = biquad(sr, 'bp', 1500 + r() * 900, 0.7), out = thump(sr, seed + 1, { f0: 230, f1: 130, body: 0.016, slap: 0.01, slapF: 900, slapGain: 0.7, dur: 0.14 });
  for (let i = 0; i < 4; i++) mix(out, gen(sr, 0.04, (t) => bp(r() * 2 - 1) * Math.exp(-t / 0.006)), Math.floor(r() * 0.045 * sr), 0.5 + r() * 0.4);
  return finish([out]);
}
/** Fôlego depois do pique: puxa e solta, duas vezes. */
function breath(sr, seed) {
  const r = rng(seed), a = biquad(sr, 'bp', 1500, 1), b = biquad(sr, 'bp', 780, 1.1), D = 1.5;
  return finish([gen(sr, D, (t) => { const u = (t % 0.75) / 0.75, n = r() * 2 - 1; return u < 0.42 ? a(n) * Math.sin(Math.PI * u / 0.42) * 0.7 : b(n) * Math.sin(Math.PI * (u - 0.42) / 0.58) ** 0.7; })]);
}
export const FIELD_RECIPES = {
  'zaga-1': V((sr) => talk(sr, 1001, 232, [[0.16, 0, 'a'], [0.13, 2, 'i', 0.7], [0.34, 4, 'a', 0.9]], { force: 1 })),
  'zaga-2': V((sr) => talk(sr, 1003, 220, [[0.12, 3, 'e'], [0.12, 3, 'e', 1], [0.12, 3, 'e', 1], [0.4, 5, 'a', 0.9]], { force: 1 })),
  'zaga-3': V((sr) => talk(sr, 1005, 246, [[0.42, 4, 'o'], [0.3, 1, 'a', 0.8]], { force: 1 })),
  'pede-1': V((sr) => talk(sr, 1007, 262, [[0.2, 3, 'e']], { force: 0.8 })), 'pede-2': V((sr) => talk(sr, 1009, 247, [[0.1, 2, 'a'], [0.24, 5, 'i', 0.8]], { force: 0.8 })),
  'pede-3': V((sr) => talk(sr, 1011, 277, [[0.11, 4, 'o'], [0.11, 4, 'o', 1], [0.18, 6, 'o', 1]], { force: 0.8 })), 'pede-4': V((sr) => talk(sr, 1013, 233, [[0.12, 1, 'e'], [0.2, 3, 'u', 0.7]], { force: 0.7 })),
  'tecnico-1': V((sr) => talk(sr, 1015, 176, [[0.2, 5, 'o'], [0.13, 5, 'a', 0.8], [0.13, 4, 'e', 0.9], [0.45, 7, 'a', 0.8]], { force: 1 })), 'tecnico-2': V((sr) => talk(sr, 1017, 165, [[0.5, 7, 'a'], [0.16, 4, 'i', 0.6], [0.3, 2, 'o', 0.7]], { force: 1 })),
  'tecnico-3': V((sr) => talk(sr, 1019, 185, [[0.12, 4, 'e'], [0.12, 4, 'e', 0.9], [0.12, 4, 'e', 0.9], [0.12, 4, 'e', 0.9], [0.36, 6, 'a', 0.9]], { force: 0.95 })),
  'banco-1': V((sr) => { const o = buf(sr, 1.3), P = [[0, 205, 6], [0.12, 240, 5], [0.2, 180, 7], [0.42, 225, 4]]; P.forEach(([t, f, k], i) => mix(o, talk(sr, 1021 + i, f, Array.from({ length: k }, (_, j) => [0.11 + (j % 3) * 0.03, 3 + ((j * 5 + i) % 4), 'aeoia'[(j + i) % 5], 0.7]), { force: 0.9 })[0], Math.floor(t * sr), 0.7)); return finish([o]); }),
  'ai-1': V((sr) => talk(sr, 1031, 270, [[0.28, 5, 'a'], [0.12, 1, 'i', 0.2]], { force: 0.9 })), 'ai-2': V((sr) => talk(sr, 1033, 236, [[0.2, 4, 'u'], [0.2, 0, 'o', 0.2]], { force: 0.7 })),
  'juiz-1': V((sr) => talk(sr, 1035, 170, [[0.13, 3, 'e'], [0.13, 4, 'o', 0.8], [0.2, 2, 'u', 0.8], [0.14, 1, 'a', 0.9]], { force: 0.6 })),
  'trava-1': (sr) => studs(sr, 1041), 'trava-2': (sr) => studs(sr, 1043), 'trava-3': (sr) => studs(sr, 1045),
  'folego-1': V((sr) => breath(sr, 1051)), 'folego-2': V((sr) => breath(sr, 1053)),
  // alívio coletivo: o ar que todo mundo segurava
  'suspiro': V((sr) => { const L = choir(sr, 1.7, 1061, { n: 26, f0: [115, 210], vowels: ['a', 'a', 'u'], late: 0.3, breath: 1.5, wash: 1.3, groups: 6, q: 2.6, pitch: (p) => 1.04 - 0.3 * p, env: (p) => smooth(0, 0.12, p) * (1 - smooth(0.2, 1, p)) }); return L; }),
};

const SPOT = { 1: { field: 0.32, crowd: 1, drums: 1 }, 2: { field: 0.7, crowd: 0.82, drums: 0.7 }, 3: { field: 1, crowd: 0.66, drums: 0.5 } };
export class Field {
  constructor(match) {
    this.m = match; this.level = 1; this.busy = 0; this.next = { step: 0, call: 0, keeper: 0, coach: match.e.now + 6 }; this.run = 0;
    this.wet = 0; this.camera = 1;
    this.set(1, 0);
  }
  names() { return [...Object.keys(FIELD_RECIPES)]; }
  get spot() { return SPOT[this.level]; }
  /** Onde está a câmera. A arquibancada recua e o campo chega; quem muda é o ouvido, não o volume geral. */
  set(level, tau = 0.35) {
    const l = level >= 3 ? 3 : level >= 2 ? 2 : 1, { m } = this;
    if (l === this.level && tau) return;
    this.level = l;
    const g = m.e.bus.field.gain, v = SPOT[l].field * (m.people < 1 ? 1.15 : 1);
    if (tau) g.setTargetAtTime(v, m.e.now, tau); else g.value = v;
    if (m.crowdStage) m.level();
  }
  play(name, o) { return this.m.e.play(name, { bus: 'field', send: 0.06 + this.m.echo + (this.level < 2 ? 0.1 : 0), ...o }); }
  any(base, k, o) { return this.play(base + '-' + (1 + Math.floor(this.m.r() * k)), o); }
  follow(level) {
    this.camera = level;
    if (!this.m.key.on) this.set(level);
  }
  weather(c) {
    if (c?.place === 'match') this.wet = clamp(Number(c.wet ?? c.rain) || 0);
  }
  // A transmissão escolhe o microfone do lance. Na geral entra mais estádio.
  // Ao fechar a câmera, o som direto se aproxima do centro e recupera os agudos.
  contact(name, pan, gain, send, rate = 1, focus = false) {
    const { m, level } = this, { e } = m;
    const direct = level === 3 ? 1 : level === 2 ? .58 : 0;
    const ground = name === 'quique' || name === 'dividida';
    const damp = ground ? this.wet : 0;
    const lp = e.light || (direct === 1 && !damp) ? 0 : lerp(6800, 14500, direct) * (1 - .38*damp);
    const sound = e.play(name, {
      gain: gain * lerp(.96, 1.12, direct) * (1 - .12*damp),
      pan: pan * lerp(.92, .51, direct), rate: rate * (1 - .055*damp),
      send: clamp(send * lerp(1.06, .68, direct)), lp,
    });
    if (sound && focus && m.people && !m.slow && !m.recent('fieldFocus', .36)) {
      e.hold('contato', { crowd: .87, drums: .82 }, .11, { attack: .012, release: .22 });
    }
  }
  /** Barulho de quem está com a bola perto do gol. */
  tick(until) {
    const { m, next } = this, { e, r } = m, near = this.level >= 2, hot = clamp(m.danger);
    if (m.stopped || m.slow) return;
    for (const k of Object.keys(next)) if (next[k] < e.now - 0.5) next[k] = e.now + r();
    if (near && next.step < until) {                              // travas: só com a câmera embaixo, no passo de quem corre
      const pan = Math.sin(e.now * 0.7) * 0.4;
      this.any('trava', 3, { t: next.step, gain: lerp(0.1, 0.22, hot) * (0.7 + r() * 0.5), pan: pan + (r() - 0.5) * 0.2, rate: 0.9 + r() * 0.25 });
      next.step += lerp(0.34, 0.15, hot) * (0.8 + r() * 0.5) + (r() < 0.12 ? 0.6 : 0);
    }
    if (next.call < until) { this.any('pede', 4, { t: next.call, gain: lerp(0.12, 0.26, hot) * (0.7 + r() * 0.5), pan: r() * 1.4 - 0.7, rate: 0.9 + r() * 0.22 }); next.call += lerp(near ? 4.5 : 9, near ? 1.5 : 4, hot) * (0.6 + r()); }
    if (next.keeper < until) { if (m.pressed && hot > 0.35 || r() < 0.2) this.any('zaga', 3, { t: next.keeper, gain: 0.22 + 0.12 * hot, pan: (m.pressed === 'home' ? 1 : -1) * 0.6, rate: 0.94 + r() * 0.12 }); next.keeper += lerp(8, 2.6, hot) * (0.7 + r() * 0.7); }
    if (next.coach < until) { this.any('tecnico', 3, { t: next.coach, gain: 0.2 + r() * 0.08, pan: m.isHome ? -0.45 : 0.45, rate: 0.94 + r() * 0.12 }); next.coach += lerp(13, 6, hot) * (0.6 + r() * 0.9); }
  }
  tackle(pan) { if (this.m.r() < 0.5) this.any('ai', 2, { t: this.m.e.now + 0.06, gain: 0.26, pan, rate: 0.92 + this.m.r() * 0.2 }); }
  /** O banco levanta, e o juiz responde. */
  complain(mine) { const { e, r } = this.m; this.play('banco-1', { t: e.now + 0.35, gain: 0.26, pan: mine ? -0.5 : 0.5, rate: 0.95 + r() * 0.1 }); if (this.level > 1) this.play('juiz-1', { t: e.now + 1.1, gain: 0.22, pan: 0.1 }); }
  /** Antes da falta: o goleiro arruma a barreira. */
  wall(side) { const { e, r } = this.m; for (const dt of [0.5, 1.4, 2.1]) this.any('zaga', 3, { t: e.now + dt + r() * 0.2, gain: 0.3, pan: side === 'home' ? 0.35 : -0.35, rate: 0.95 + r() * 0.1 }); this.play('juiz-1', { t: e.now + 0.9, gain: 0.2 }); }
  tired() { this.any('folego', 2, { t: this.m.e.now + 0.3, gain: 0.2, pan: (this.m.r() - 0.5) * 0.5 }); }
}
