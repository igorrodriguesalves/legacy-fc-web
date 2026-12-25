// Batucada: cada tambor é sintetizado e as levadas são gravadas em frases de meio ciclo (8 semicolcheias).
// Tocar uma frase custa um nó, não oito: a bateria inteira usa menos de 15 nós por segundo.
import { TAU, rng, seedOf, buf, gen, biquad, mix, finish, ensemble } from './dsp.js';

export const BPM = 140;
export const BEAT = 60 / BPM;
export const HALF = BEAT * 2;                      // duração de uma frase
const SWING = [0, 0.24, 0.475, 0.73];              // a 3ª e a 4ª semicolcheia chegam antes: é o balanço do samba
export const stepTime = (s) => (Math.floor(s / 4) + SWING[((s % 4) + 4) % 4]) * BEAT;

// ---------- tambores ----------
function surdo(sr, f0, r, muffled) {
  const lp = biquad(sr, 'lp', 520), ring = muffled ? 0.06 : 0.2;
  let ph = 0, ph2 = 0;
  return gen(sr, muffled ? 0.35 : 1.1, (t) => {
    const f = f0 * (1 + 0.42 * Math.exp(-t / 0.028));
    ph += f / sr; ph2 += (f * 1.59) / sr;
    const body = Math.sin(TAU * ph) * Math.exp(-t / ring) + 0.32 * Math.sin(TAU * ph2) * Math.exp(-t / (ring * 0.4));
    const mallet = lp(r() * 2 - 1) * Math.exp(-t / 0.014) * 1.5;
    return Math.tanh((body + mallet) * 1.7) * 0.75;  // a saturação põe harmônicos que o alto-falante do celular alcança
  });
}
function caixa(sr, r) {
  const hp = biquad(sr, 'hp', 1700), bp = biquad(sr, 'bp', 4300, 0.6), tune = 0.97 + r() * 0.06;
  return gen(sr, 0.26, (t) => {
    const n = r() * 2 - 1;
    const skin = (Math.sin(TAU * 196 * tune * t) + 0.6 * Math.sin(TAU * 331 * tune * t)) * Math.exp(-t / 0.045);
    return skin * 0.55 + (hp(n) * 0.45 + bp(n) * 0.9) * (Math.exp(-t / 0.055) * 0.9 + Math.exp(-t / 0.012) * 0.6);
  });
}
function repique(sr, r, rim) {
  const hp = biquad(sr, 'hp', 2600), f0 = rim ? 420 : 318;
  let ph = 0;
  return gen(sr, 0.3, (t) => {
    ph += (f0 * (1 + 0.16 * Math.exp(-t / 0.012))) / sr;
    return (Math.sin(TAU * ph) * Math.exp(-t / 0.075) + 0.5 * Math.sin(TAU * ph * 1.59) * Math.exp(-t / 0.05)
      + 0.28 * Math.sin(TAU * ph * 2.3) * Math.exp(-t / 0.03)) * 0.8 + hp(r() * 2 - 1) * Math.exp(-t / 0.007) * (rim ? 1.1 : 0.6);
  });
}
function tamborim(sr, r) {
  const hp = biquad(sr, 'hp', 3000), f0 = 735 * (0.95 + r() * 0.1);
  return gen(sr, 0.14, (t) => {
    const p = TAU * f0 * t * (1 + 0.05 * Math.exp(-t / 0.006));
    return (Math.sin(p) * Math.exp(-t / 0.028) + 0.55 * Math.sin(p * 1.62) * Math.exp(-t / 0.018) + 0.3 * Math.sin(p * 2.51) * Math.exp(-t / 0.01)) * 0.8
      + hp(r() * 2 - 1) * Math.exp(-t / 0.004) * 0.9;
  });
}
function agogo(sr, r, low) {
  const f0 = low ? 905 : 1210;
  const parts = [[1, 1, 0.2], [1.504, 0.35, 0.11], [2.42, 0.5, 0.09], [3.31, 0.22, 0.05], [4.76, 0.14, 0.03]];
  return gen(sr, 0.5, (t) => parts.reduce((s, [m, a, d]) => s + a * Math.sin(TAU * f0 * m * t) * Math.exp(-t / d), 0) * 0.5 * Math.min(1, t * 1500));
}
function ganza(sr, r) {
  const bp = biquad(sr, 'bp', 6800, 0.9);
  return gen(sr, 0.09, (t) => bp(r() * 2 - 1) * (t < 0.014 ? t / 0.014 : Math.exp(-(t - 0.014) / 0.017)) * 1.8);
}
/** Apito do mestre: mais agudo e seco que o do juiz, em soprinhos. */
function mestre(sr, r, dur) {
  let ph = 0;
  const bp = biquad(sr, 'bp', 3400, 3);
  return gen(sr, dur, (t) => {
    const tr = Math.sin(TAU * 27 * t);
    ph += (3350 + 130 * tr) / sr;
    return (Math.sin(TAU * ph) * (0.65 + 0.35 * tr) + bp(r() * 2 - 1) * 0.5) * Math.min(1, t / 0.008) * Math.min(1, (dur - t) / 0.02);
  });
}

// ---------- frases: [semicolcheia, força, voz?] ----------
const seq = (vals, voice) => vals.map((v, i) => [i, v, voice]).filter(([, v]) => v > 0);
const roll = (from, to, v0, v1, voice) => {     // rufo em fusas, crescendo
  const out = [], n = (to - from) * 2;
  for (let i = 0; i < n; i++) out.push([from + i / 2, v0 + ((v1 - v0) * i) / n, voice]);
  return out;
};
const PHRASES = {
  caixa: {
    A: seq([1, 0.28, 0.32, 0.85, 0.3, 0.28, 0.95, 0.3]),
    B: seq([0.4, 0.9, 0.28, 0.34, 0.95, 0.28, 0.85, 0.42]),
    V: [...seq([1, 0, 0, 1, 0, 0, 1, 0]), ...roll(4, 8, 0.3, 1)],
    F: seq([0.8, 0, 0.3, 0.6, 0, 0.3, 0.7, 0]),
  },
  repique: {
    A: [...seq([0.9, 0, 0.35, 0.8, 0, 0.4, 0.95, 0.35])],
    B: [...seq([0, 0.8, 0.35, 0, 0.9, 0.4, 0, 0]), [6, 0.8, 1], [7, 0.8, 1]],
    V: [...seq([1, 0, 0, 1, 0, 0, 1, 0], 1), ...roll(4, 8, 0.5, 1)],
    C: [[0, 1, 1], [2, 0.7], [3, 0.9], [4, 0.6], [5, 0.9, 1], ...roll(6, 8, 0.6, 1)],          // chamada
  },
  tamborim: {
    A: seq([1, 0, 0.8, 0, 0.9, 0, 0.85, 1]),
    B: seq([0, 0.95, 0, 0.8, 0, 0.9, 1, 0]),
    V: [...seq([1, 0, 0, 1, 0, 0, 1, 0]), [7, 1]],
  },
  agogo: {
    A: [[0, 0.9], [2, 0.8], [4, 0.9, 1], [5, 0.6, 1], [7, 0.9]],
    B: [[1, 0.8], [3, 0.9, 1], [5, 0.8, 1], [6, 0.9]],
    V: [[0, 1], [3, 1, 1], [6, 1]],
  },
  ganza: { A: seq([1, 0.35, 0.5, 0.8, 0.95, 0.35, 0.5, 0.85]) },
};
const HIT = {
  caixa: (sr, r) => [caixa(sr, r)],
  repique: (sr, r) => [repique(sr, r, false), repique(sr, r, true)],
  tamborim: (sr, r) => [tamborim(sr, r)],
  agogo: (sr, r) => [agogo(sr, r, false), agogo(sr, r, true)],
  ganza: (sr, r) => [ganza(sr, r)],
};

/** name: 'caixa:A:3' (instrumento, frase, quantos tocam juntos). */
function phrase(sr, name) {
  const [inst, form, n] = name.split(':');
  const notes = PHRASES[inst][form] || PHRASES[inst].A;
  const one = (r) => {
    const hits = HIT[inst](sr, r), out = buf(sr, HALF + 0.55);
    for (const [step, v, voice] of notes) {
      const whole = Math.floor(step), t = stepTime(whole) + (step - whole) * (stepTime(whole + 1) - stepTime(whole));
      mix(out, hits[voice || 0], Math.floor(Math.max(0, t + (r() - 0.5) * 0.008) * sr), v * (0.9 + r() * 0.2));
    }
    return out;
  };
  return finish(ensemble(sr, Number(n), seedOf(name), one, { jitter: 0.011 }), 0.9);
}

export const DRUM_RECIPES = {
  'surdo1': (sr) => finish([surdo(sr, 63, rng(3))]),
  'surdo2': (sr) => finish([surdo(sr, 79, rng(5))]),
  'surdo3': (sr) => finish([surdo(sr, 102, rng(7))]),
  'surdo-abafado': (sr) => finish([surdo(sr, 72, rng(9), true)]),
  'mestre-longo': (sr) => finish([mestre(sr, rng(11), 0.42)]),
  'mestre-curto': (sr) => finish([mestre(sr, rng(12), 0.11)]),
};
export const drumRecipe = (name) => (PHRASES[name.split(':')[0]] ? (sr) => phrase(sr, name) : null);

// ---------- quem toca ----------
/** Formação por tamanho de público: várzea é um surdo, uma caixa e um tamborim. */
export function lineupFor(people) {
  if (people < 15) return null;
  if (people < 250) return { tier: 0, caixa: 1, tamborim: 1 };
  if (people < 2000) return { tier: 1, caixa: 1, repique: 1, tamborim: 2, ganza: 1 };
  if (people < 9000) return { tier: 2, caixa: 3, repique: 1, tamborim: 3, agogo: 1, ganza: 2 };
  return { tier: 3, caixa: 5, repique: 2, tamborim: 6, agogo: 2, ganza: 3 };
}
const LEVEL = { caixa: 0.72, repique: 0.6, tamborim: 0.62, agogo: 0.24, ganza: 0.34, surdo: 0.62, mestre: 0.2 };
const PAN = { caixa: -0.2, repique: 0.25, tamborim: 0.42, agogo: -0.45, ganza: 0.5, surdo1: -0.12, surdo2: 0.14, surdo3: 0.3, mestre: 0.05 };
const NEEDS = { tamborim: 0, caixa: 0, ganza: 0.12, repique: 0.25, agogo: 0.35 };   // calor mínimo para o naipe entrar

export class Bateria {
  constructor(engine, people) {
    this.e = engine;
    this.set = lineupFor(people);
    this.mode = 'off';          // 'off' | 'light' | 'full' | 'break' (paradinha)
    this.heat = 0.3;
    this.next = 0; this.n = 0; this.queue = [];
    this.gain = engine.ctx.createGain();
    this.gain.gain.value = 1;
    this.gain.connect(engine.bus.drums);
    this.out = {};
    for (const [k, p] of Object.entries(PAN)) this.out[k] = engine.panned(this.gain, p);
  }
  /** Sons que esta formação usa, para gerar antes da hora. */
  names() {
    if (!this.set) return [];
    const out = ['surdo1', 'surdo-abafado', 'mestre-longo', 'mestre-curto', 'repique:C:1'];
    if (this.set.tier > 0) out.push('surdo2');
    if (this.set.tier > 1) out.push('surdo3');
    for (const k of Object.keys(PHRASES)) if (this.set[k]) for (const f of Object.keys(PHRASES[k])) out.push(`${k}:${f}:${this.set[k]}`);
    return out;
  }
  /** Entra com a chamada do mestre e do repique. */
  start(at, mode = 'full', call = true) {
    if (!this.set) return;
    this.mode = mode;
    this.next = Math.max(at, this.e.now + 0.03); this.n = 0;
    this.queue = call ? ['call'] : [];
    const g = this.gain.gain;
    g.cancelScheduledValues(this.e.now);
    g.setTargetAtTime(0, this.e.now, 0.02);
    g.setValueAtTime(1, this.next - 0.01);
  }
  /** Para em seco (gol sofrido) ou devagar (intervalo). */
  stop(fade = 0.04) {
    this.mode = 'off';
    this.gain.gain.cancelScheduledValues(this.e.now);
    this.gain.gain.setTargetAtTime(0, this.e.now, fade);
  }
  pause() { if (this.mode === 'full') { this.queue = ['roll']; this.mode = 'break'; } }        // paradinha: vira e segura
  explode() { if (this.mode === 'off') return; this.mode = 'full'; this.queue = ['roll']; this.n = 0; }
  tick(until) {
    if (this.mode === 'off' || !this.set) return;
    if (this.next < this.e.now - 0.2) this.next = this.e.now + 0.05;    // voltou de uma pausa do contexto
    while (this.next < until) {
      this.half(this.next);
      this.next += HALF;
      this.n++;
    }
  }
  hit(name, t, v, ch) { this.e.play(name, { t, gain: v * (LEVEL[ch] ?? LEVEL.surdo), out: this.out[ch] || this.gain }); }
  phrase(inst, form, t, v) { if (this.set[inst]) this.hit(`${inst}:${form}:${this.set[inst]}`, t, v, inst); }
  surdos(list, t, v) {
    const { tier } = this.set;
    for (const [step, who, f] of list) {
      const s = who === 3 && tier < 2 ? null : who === 2 && tier < 1 ? 'surdo-abafado' : 'surdo' + who;
      if (s) this.hit(s, t + stepTime(step), v * f * (s === 'surdo-abafado' ? 0.55 : 1), 'surdo' + (who === 2 && tier < 1 ? 1 : who));
    }
  }
  half(t) {
    const special = this.queue.shift(), h = this.heat;
    const v = 0.62 + 0.38 * h;
    if (special === 'call') {
      this.hit('mestre-longo', t, 1, 'mestre');
      this.hit('mestre-curto', t + stepTime(5), 1, 'mestre'); this.hit('mestre-curto', t + stepTime(6), 1, 'mestre');
      if (this.set.repique) this.phrase('repique', 'C', t, 1.1); else this.phrase('caixa', 'V', t, 0.9);
      this.surdos([[6, 2, 0.8], [7, 1, 0.8]], t, v);
      this.n = -1;
      return;
    }
    if (special === 'roll') { this.roll(t, v); return; }
    if (this.mode === 'break') {          // só um surdo marcando e o tamborim cochichando
      this.surdos([[0, 1, 1]], t, v);
      this.phrase('tamborim', this.n % 2 ? 'B' : 'A', t, 0.5);
      return;
    }
    const b = this.n % 2 === 1, last = this.n % 16 === 15;
    if (this.mode === 'light') {
      this.surdos(b ? [[4, 1, 0.8]] : [[0, 2, 0.6], [4, 1, 0.8]], t, 0.5);
      this.phrase('tamborim', b ? 'B' : 'A', t, 0.45);
      if (this.n % 8 > 3) this.phrase('ganza', 'A', t, 0.5);
      return;
    }
    if (last) { this.hit('mestre-curto', t - stepTime(2), 0.8, 'mestre'); this.roll(t, v); return; }
    this.surdos([[0, 2, 0.85], [4, 1, 1]], t, v);
    if (h > 0.2) this.surdos(b ? [[2, 3, 0.7], [3, 3, 0.8], [6, 3, 0.7], [7, 3, 0.9]] : [[3, 3, 0.7], [6, 3, 0.85]], t, v * 0.8);
    if (h > 0.5 && b) this.surdos([[7, 1, 0.6]], t, v);
    for (const k of Object.keys(NEEDS)) if (h >= NEEDS[k]) this.phrase(k, k === 'ganza' ? 'A' : b ? 'B' : 'A', t, v);
  }
  roll(t, v) {
    for (const k of ['caixa', 'repique', 'tamborim', 'agogo']) this.phrase(k, 'V', t, v * 1.1);
    this.surdos([[0, 1, 1], [0, 2, 0.8], [3, 2, 0.9], [6, 1, 1], [6, 3, 0.8], [7, 2, 0.9]], t, v);
  }
}
