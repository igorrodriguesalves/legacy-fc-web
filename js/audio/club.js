// Ambiente do clube fora da partida: brisa, passarinhos daqui e um treino ao longe.
import { TAU, rng, gen, buf, biquad, mix, finish, loopify, lerp, smooth } from './dsp.js';

/** Assobio de ave: pontos [tempo, Hz, força] ligados por curvas suaves. */
function song(sr, points, { harm = 0.12, dur } = {}) {
  let ph = 0, k = 0;
  const end = dur || points[points.length - 1][0] + 0.03;
  return gen(sr, end, (t) => {
    while (k < points.length - 2 && t > points[k + 1][0]) k++;
    const a = points[k], b = points[k + 1], p = smooth(a[0], b[0], t);
    ph += lerp(a[1], b[1], p) / sr;
    return (Math.sin(TAU * ph) + harm * Math.sin(TAU * ph * 2) + harm * 0.4 * Math.sin(TAU * ph * 3)) * lerp(a[2], b[2], p);
  });
}
/** "Bem... te... VI": sobe, um toque curto, e o grito que cai. */
const bemTeVi = (sr) => finish([song(sr, [
  [0, 2350, 0], [0.04, 2600, 0.7], [0.17, 3350, 0.9], [0.22, 3000, 0], [0.29, 3050, 0],
  [0.32, 3300, 0.6], [0.38, 3150, 0.5], [0.41, 3000, 0], [0.45, 3300, 0],
  [0.49, 4050, 1], [0.6, 3700, 1], [0.78, 2750, 0.6], [0.86, 2450, 0]], { harm: 0.3 })]);
/** Sabiá-laranjeira: frase aflautada, notas ligadas entre 1,7 e 3 kHz. */
function sabia(sr, seed) {
  const r = rng(seed), scale = [1760, 1976, 2093, 2349, 2637, 2794], pts = [[0, 2000, 0]];
  let t = 0.03;
  for (let i = 0; i < 9; i++) {
    const f = scale[Math.floor(r() * scale.length)], len = 0.11 + r() * 0.13, v = 0.6 + r() * 0.4;
    pts.push([t, f * 0.97, v * 0.6], [t + len * 0.5, f * (1 + (r() - 0.4) * 0.09), v], [t + len, f, v * 0.5], [t + len + 0.03, f, 0]);
    t += len + 0.05 + (i % 3 === 2 ? 0.13 : 0);
  }
  pts.push([t + 0.03, 2000, 0]);
  return finish([song(sr, pts, { harm: 0.08 })]);
}
function breeze(sr) {
  const make = (seed) => {
    const r = rng(seed), lp = biquad(sr, 'lp', 520), hp = biquad(sr, 'hp', 120), leaf = biquad(sr, 'bp', 3300, 0.6), D = 11;
    return loopify(gen(sr, D, (t) => {
      const n = r() * 2 - 1, g = 0.55 + 0.3 * Math.sin(TAU * t * 2 / (D - 1.5) + seed) + 0.15 * Math.sin(TAU * t * 5 / (D - 1.5));
      return hp(lp(n)) * g + leaf(n) * 0.06 * g * g;
    }), sr, 1.5);
  };
  return finish([make(1), make(2)], 0.8, 0);
}
breeze.rate = 24000;

export const CLUB_RECIPES = {
  'bem-te-vi': bemTeVi, 'sabia-1': (sr) => sabia(sr, 7), 'sabia-2': (sr) => sabia(sr, 19), 'brisa': breeze,
};

export class ClubAmbience {
  constructor(engine, seed = 5) {
    this.e = engine;
    this.r = rng(seed);
    const { ctx } = engine;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(engine.bus.club);
    this.far = ctx.createBiquadFilter();      // o que está longe perde o agudo
    this.far.type = 'lowpass'; this.far.frequency.value = 1500;
    this.far.connect(this.gain);
    this.wind = engine.loop('brisa', { gain: 0.24, out: this.gain });
    this.gain.gain.setTargetAtTime(1, engine.now, 0.8);
    this.bird = engine.now + 1.6; this.drill = engine.now + 3;
  }
  names() { return ['brisa', 'bem-te-vi', 'sabia-1', 'sabia-2', 'toque', 'apito-curto', 'grito-vai', 'grito-o']; }
  tick(until) {
    const { e, r } = this;
    if (this.bird < e.now - 1) this.bird = this.drill = e.now + 1;
    if (this.bird < until) {
      const k = r(), name = k < 0.42 ? 'bem-te-vi' : k < 0.72 ? 'sabia-1' : 'sabia-2', pan = r() * 1.6 - 0.8, rate = 0.96 + r() * 0.08, g = 0.05 + r() * 0.05;
      e.play(name, { t: this.bird, gain: g, pan, rate, out: this.gain, send: 0.2 });
      if (name === 'bem-te-vi' && r() < 0.6) e.play(name, { t: this.bird + 1.9 + r(), gain: g * 0.45, pan: -pan, rate: rate * 1.03, out: this.gain, send: 0.3 });   // outro responde
      this.bird += 5 + r() * 9;
    }
    if (this.drill < until) {
      const k = r(), pan = r() * 0.8 - 0.4;
      if (k < 0.8) for (let i = 0, t = this.drill; i < 2 + r() * 4; i++, t += 0.7 + r() * 0.8) e.play('toque', { t, gain: 0.1 + r() * 0.08, pan, out: this.far });
      else if (k < 0.9) e.play('apito-curto', { t: this.drill, gain: 0.03, pan, out: this.gain, send: 0.3 });
      else e.play(r() < 0.5 ? 'grito-vai' : 'grito-o', { t: this.drill, gain: 0.07, pan, out: this.far });
      this.drill += 4 + r() * 6;
    }
  }
  leave(fade = 0.5) {
    this.gain.gain.cancelScheduledValues(this.e.now);
    this.gain.gain.setTargetAtTime(0, this.e.now, fade / 3);
    this.wind.stop(this.e.now + fade * 2);
    this.e.after(fade * 2 + 0.5, () => { this.gain.disconnect(); this.far.disconnect(); });
  }
}
