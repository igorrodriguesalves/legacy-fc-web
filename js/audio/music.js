// Música dos menus: uma roda de samba de fundo, só percussão (surdo, pandeiro, tamborim, ganzá e agogô).
// As frases são gravadas uma vez; o arranjo entra e sai naipe por naipe, para não virar um laço de dois compassos.
import { LOOKAHEAD, rng, seedOf, buf, gen, biquad, mix, finish, lerp, clamp, modes } from './dsp.js';
import { tamborim, surdo, ganza } from './drums.js';

const BPM = 96, BEAT = 60 / BPM;
export const BAR = BEAT * 4;                                    // dois compassos de samba, dezesseis semicolcheias
const SWING = [0, 0.235, 0.485, 0.735], RATE = 32000;
const when = (s) => (Math.floor(s / 4) + SWING[s % 4]) * BEAT;

/** Pandeiro: polegar (pele grave), ponta e base da mão (platinelas), tapa. */
function pandeiro(sr, r, kind) {
  const hp = biquad(sr, 'bp', 6200, 0.8), lp = biquad(sr, 'lp', 1800);
  const ring = kind === 'tapa' ? 0.03 : 0.022, jing = kind === 'polegar' ? 0.35 : 0.9;
  const out = gen(sr, 0.2, (t) => hp(r() * 2 - 1) * (Math.exp(-t / ring) + 0.25 * Math.exp(-t / 0.055)) * jing * Math.min(1, t * 700));
  if (kind === 'polegar') mix(out, modes(sr, 0.2, [[196, 1, 0.05], [312, 0.5, 0.03], [498, 0.22, 0.016]], 0.001), 0, 0.95);
  if (kind === 'tapa') { mix(out, modes(sr, 0.12, [[430, 0.8, 0.02], [690, 0.6, 0.014], [1080, 0.35, 0.008]], 0.0006)); mix(out, gen(sr, 0.02, (t) => lp(r() * 2 - 1) * Math.exp(-t / 0.004)), 0, 0.8); }
  return out;
}
const softBell = (sr, f) => modes(sr, 0.4, [[f, 1, 0.13], [f * 1.504, 0.2, 0.07], [f * 2.42, 0.2, 0.05]], 0.0016);

const P = 'polegar', T = 'tapa', J = 'ponta';
const row = (text) => [...text.replace(/ /g, '')].map((c, i) => [i, c === '.' ? 0 : Number(c) / 9]).filter(([, v]) => v);
const PARTS = {
  pandeiro: {
    A: [[0, 0.9, P], [1, 0.4, J], [2, 0.5, J], [3, 0.7, P], [4, 0.45, J], [5, 0.4, J], [6, 0.85, T], [7, 0.4, J], [8, 0.9, P], [9, 0.4, J], [10, 0.5, J], [11, 0.45, J], [12, 0.8, P], [13, 0.4, J], [14, 0.85, T], [15, 0.45, J]],
    B: [[0, 0.9, P], [1, 0.4, J], [2, 0.8, T], [3, 0.45, J], [4, 0.6, P], [5, 0.4, J], [6, 0.5, J], [7, 0.8, P], [8, 0.45, J], [9, 0.4, J], [10, 0.85, T], [11, 0.45, J], [12, 0.8, P], [13, 0.6, P], [14, 0.85, T], [15, 0.5, J]],
    V: [[0, 0.9, P], [2, 0.7, T], [3, 0.5, J], [4, 0.6, J], [5, 0.7, T], [6, 0.5, J], [7, 0.8, P], [8, 0.6, J], [9, 0.65, J], [10, 0.7, J], [11, 0.75, J], [12, 0.9, T], [13, 0.6, J], [14, 0.9, T], [15, 0.7, P]],
  },
  tamborim: { A: row('8.76 .8.7 8.7. 87.8'), B: row('.8.7 8.76 .8.7 8..8'), C: row('8..7 ..8. ..7. 8...') },
  ganza: { A: row('7354 7354 7354 7355') },
  surdo: { A: [[4, 0.95, 'a'], [12, 1, 'a'], [0, 0.55, 'b'], [8, 0.6, 'b']], B: [[4, 0.95, 'a'], [12, 1, 'a'], [0, 0.55, 'b'], [8, 0.6, 'b'], [11, 0.5, 'a'], [15, 0.6, 'b']] },
  agogo: { A: [[0, 0.8, 'g'], [3, 0.7, 'g'], [6, 0.8, 'f'], [10, 0.7, 'g'], [12, 0.8, 'f'], [14, 0.6, 'f']], B: [[2, 0.7, 'f'], [4, 0.8, 'g'], [7, 0.7, 'g'], [11, 0.8, 'f']] },
};
const HITS = {
  pandeiro: (sr, r) => ({ [P]: pandeiro(sr, r, P), [T]: pandeiro(sr, r, T), [J]: pandeiro(sr, r, J) }),
  tamborim: (sr, r) => ({ x: tamborim(sr, r) }), ganza: (sr, r) => ({ x: ganza(sr, r) }),
  surdo: (sr, r) => ({ a: surdo(sr, 73.4, r), b: surdo(sr, 98, r, true) }), agogo: () => ({ g: softBell(RATE, 880), f: softBell(RATE, 1174.7) }),
};
function phrase(sr, inst, form) {
  const r = rng(seedOf(inst + form)), hits = HITS[inst](sr, r), out = buf(sr, BAR + 0.6);
  for (const [s, v, voice = 'x'] of PARTS[inst][form]) mix(out, hits[voice], Math.floor(Math.max(0, when(s) + (r() - 0.5) * 0.007) * sr), v * (0.9 + r() * 0.2));
  return finish([out], 0.9);
}
export const MUSIC_RECIPES = {};
for (const [inst, forms] of Object.entries(PARTS)) for (const form of Object.keys(forms)) { const fn = (sr) => phrase(sr, inst, form); fn.rate = RATE; MUSIC_RECIPES[`roda-${inst}-${form}`] = fn; }

const LEVEL = { pandeiro: 0.17, tamborim: 0.1, ganza: 0.07, surdo: 0.24, agogo: 0.045 };
const PAN = { pandeiro: -0.12, tamborim: 0.34, ganza: 0.5, surdo: 0, agogo: -0.42 };
/** Arranjo: quem toca em cada trecho de quatro frases. calm (0) a festa (1). */
const SCENES = [
  { min: 0, on: ['pandeiro'] }, { min: 0, on: ['surdo', 'pandeiro'] }, { min: 0, on: ['surdo', 'pandeiro', 'ganza'] }, { min: 0, on: ['pandeiro', 'tamborim'] },
  { min: 0.35, on: ['surdo', 'pandeiro', 'tamborim'] }, { min: 0.5, on: ['surdo', 'pandeiro', 'tamborim', 'ganza'] }, { min: 0.65, on: ['surdo', 'pandeiro', 'tamborim', 'ganza', 'agogo'] },
];

export class Music {
  constructor(engine, seed = 3) {
    const e = this.e = engine;
    this.r = rng(seed); this.mood = 0.4; this.n = 0; this.scene = null; this.next = 0;
    this.gain = e.ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(e.bus.music);
    this.out = {};
    for (const [k, p] of Object.entries(PAN)) this.out[k] = e.panned(this.gain, p);
  }
  names() { return Object.keys(MUSIC_RECIPES); }
  start(fade = 1.2) {
    if (this.on) return;
    this.on = true; this.n = 0; this.scene = null; this.next = this.e.now + 0.25;
    this.gain.gain.cancelScheduledValues(this.e.now);
    this.gain.gain.setTargetAtTime(1, this.e.now, fade / 3);
    this.e.prepare(this.names());
  }
  stop(fade = 0.8) {
    if (!this.on) return;
    this.on = false;
    this.gain.gain.cancelScheduledValues(this.e.now);
    this.gain.gain.setTargetAtTime(0, this.e.now, fade / 3);
  }
  pick() {
    const list = SCENES.filter((s) => s.min <= this.mood + 0.05 && s !== this.scene), last = this.scene ? this.scene.on.length : 0;
    // muda pouco de cada vez: um naipe entra ou sai, em vez de a roda inteira trocar
    const near = list.filter((s) => Math.abs(s.on.length - last) <= 1), from = near.length ? near : list;
    return from[Math.floor(this.r() * from.length)] || SCENES[0];
  }
  tick(until = this.e.now + LOOKAHEAD) {
    if (!this.on) return;
    const { e, r } = this;
    if (this.next < e.now - 0.2) this.next = e.now + 0.05;
    while (this.next < until) {
      const k = this.n % 4;
      if (k === 0) this.scene = this.pick();
      for (const inst of this.scene.on) {
        const forms = PARTS[inst], turn = k === 3 && inst === 'pandeiro' && this.n % 8 === 7;
        const form = turn ? 'V' : inst === 'surdo' ? (k === 3 ? 'B' : 'A') : k % 2 && forms.B ? (inst === 'tamborim' && r() < 0.25 ? 'C' : 'B') : 'A';
        e.play(`roda-${inst}-${form}`, { t: this.next, gain: LEVEL[inst] * lerp(0.85, 1.1, clamp(this.mood)) * (0.94 + r() * 0.12), out: this.out[inst], bus: 'music' });
      }
      this.next += BAR; this.n++;
    }
  }
}
