// Batucada: cada tambor é sintetizado e as levadas são gravadas em frases de meio ciclo (8 semicolcheias).
// Tocar uma frase custa um nó, não oito: a bateria inteira usa menos de 15 nós por segundo.
import { TAU, rng, seedOf, buf, gen, biquad, mix, finish, ensemble, modes } from './dsp.js';

export const BPM = 140;
export const BEAT = 60 / BPM;
export const HALF = BEAT * 2;                      // duração de uma frase
const SWING = [0, 0.24, 0.475, 0.73];              // a 3ª e a 4ª semicolcheia chegam antes: é o balanço do samba
export const stepTime = (s) => (Math.floor(s / 4) + SWING[((s % 4) + 4) % 4]) * BEAT;

// ---------- tambores ----------
export function surdo(sr, f0, r, muffled) {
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
export function caixa(sr, r) {
  const hp = biquad(sr, 'hp', 1700), bp = biquad(sr, 'bp', 4300, 0.6), tune = 0.97 + r() * 0.06;
  return gen(sr, 0.26, (t) => {
    const n = r() * 2 - 1;
    const skin = (Math.sin(TAU * 196 * tune * t) + 0.6 * Math.sin(TAU * 331 * tune * t)) * Math.exp(-t / 0.045);
    return skin * 0.55 + (hp(n) * 0.45 + bp(n) * 0.9) * (Math.exp(-t / 0.055) * 0.9 + Math.exp(-t / 0.012) * 0.6);
  });
}
export function repique(sr, r, rim) {
  const hp = biquad(sr, 'hp', 2600), f0 = rim ? 420 : 318;
  let ph = 0;
  return gen(sr, 0.3, (t) => {
    ph += (f0 * (1 + 0.16 * Math.exp(-t / 0.012))) / sr;
    return (Math.sin(TAU * ph) * Math.exp(-t / 0.075) + 0.5 * Math.sin(TAU * ph * 1.59) * Math.exp(-t / 0.05)
      + 0.28 * Math.sin(TAU * ph * 2.3) * Math.exp(-t / 0.03)) * 0.8 + hp(r() * 2 - 1) * Math.exp(-t / 0.007) * (rim ? 1.1 : 0.6);
  });
}
export function tamborim(sr, r) {
  const hp = biquad(sr, 'hp', 3000), f0 = 735 * (0.95 + r() * 0.1);
  return gen(sr, 0.14, (t) => {
    const p = TAU * f0 * t * (1 + 0.05 * Math.exp(-t / 0.006));
    return (Math.sin(p) * Math.exp(-t / 0.028) + 0.55 * Math.sin(p * 1.62) * Math.exp(-t / 0.018) + 0.3 * Math.sin(p * 2.51) * Math.exp(-t / 0.01)) * 0.8
      + hp(r() * 2 - 1) * Math.exp(-t / 0.004) * 0.9;
  });
}
export function agogo(sr, r, low) {
  const f0 = low ? 880 : 1174.7;                 // Lá e Ré: o tom de tudo que canta neste jogo
  return modes(sr, 0.5, [[1, 1, 0.2], [1.504, 0.35, 0.11], [2.42, 0.5, 0.09], [3.31, 0.22, 0.05], [4.76, 0.14, 0.03]].map(([m, a, d]) => [f0 * m, a * 0.5, d]), 0.00067);
}
export function ganza(sr, r) {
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
    S: [[0, 1], [1, 0.4], [2, 0.5], [3, 1], ...roll(4, 6, 0.4, 0.8), [6, 1], [7, 0.6]],          // solo de quem não tem repique
    F: seq([0.8, 0, 0.3, 0.6, 0, 0.3, 0.7, 0]),
    M: [...seq([1, 0, 0.35, 0.4, 0.95, 0, 0, 0]), [6, 0.6], [6.5, 0.4], [7, 0.75]],                    // marchinha
    G: seq([0.9, 0.4, 0.75, 0.4, 0.9, 0.4, 0.8, 0.6]),                                           // corrida: tudo dobrado
    L: seq([0.6, 0, 0, 0.3, 0.7, 0, 0, 0]),
  },
  repique: {
    A: [...seq([0.9, 0, 0.35, 0.8, 0, 0.4, 0.95, 0.35])],
    B: [...seq([0, 0.8, 0.35, 0, 0.9, 0.4, 0, 0]), [6, 0.8, 1], [7, 0.8, 1]],
    V: [...seq([1, 0, 0, 1, 0, 0, 1, 0], 1), ...roll(4, 8, 0.5, 1)],
    C: [[0, 1, 1], [2, 0.7], [3, 0.9], [4, 0.6], [5, 0.9, 1], ...roll(6, 8, 0.6, 1)],          // chamada
    S: [[0, 1, 1], [1, 0.45], [2, 0.6], [3, 0.95, 1], ...roll(4, 6, 0.45, 0.9), [6, 1, 1], [7, 0.7]],        // solo
    T: [...roll(0, 2, 0.5, 0.9), [2, 1, 1], [3, 0.5], [4, 0.95, 1], [5, 0.95, 1], ...roll(6, 8, 0.6, 1)],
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
const DUO = { tier: -1 };                 // meia dúzia de gente: um bumbo e um apito
const LINEUPS = [
  { tier: 0, caixa: 1, tamborim: 1 },
  { tier: 1, caixa: 1, repique: 1, tamborim: 2, ganza: 1 },
  { tier: 2, caixa: 3, repique: 1, tamborim: 3, agogo: 1, ganza: 2 },
  { tier: 3, caixa: 5, repique: 2, tamborim: 6, agogo: 2, ganza: 3 },
];
/**
 * Formação por tamanho de público: várzea é um surdo, uma caixa e um tamborim. `band` (0 a 3) é o que a organizada
 * tem de instrumento: 0 cala a bateria, 3 traz a bateria completa mesmo em estádio pequeno.
 */
export function lineupFor(people, band = null) {
  if (people < 15 || band === 0) return null;
  if (people < 45 && !(band > 1)) return DUO;
  const crowd = people < 250 ? 0 : people < 2000 ? 1 : people < 9000 ? 2 : 3;
  return LINEUPS[band == null ? crowd : band === 1 ? Math.min(1, crowd) : band === 2 ? Math.max(1, Math.min(2, crowd)) : Math.max(2, crowd)];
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
    this.speed = 1; this.want = 1;      // andamento: sobe com o ataque, desce quando o jogo esfria. A afinação vai junto
    this.groove = 'samba'; this.quiet = 0;
    this.gain = engine.ctx.createGain();
    this.gain.gain.value = 1;
    this.gain.connect(engine.bus.drums);
    this.out = {};
    for (const [k, p] of Object.entries(PAN)) this.out[k] = engine.panned(this.gain, p);
  }
  /** Troca a formação no meio do jogo; sem instrumento, a bateria para. */
  setBand(people, band) {
    this.set = lineupFor(people, band);
    if (!this.set && this.mode !== 'off') this.stop(0.2);
  }
  /** Sons que esta formação usa, para gerar antes da hora. */
  names() {
    if (!this.set) return [];
    const out = ['surdo1', 'surdo-abafado', 'mestre-longo', 'mestre-curto', 'repique:C:1'];
    if (this.set.tier > 0) out.push('surdo2');
    if (this.set.tier > 1) out.push('surdo3');
    for (const k of Object.keys(PHRASES)) if (this.set[k]) for (const f of Object.keys(PHRASES[k])) if (!(k === 'caixa' && f === 'S' && this.set.repique)) out.push(`${k}:${f}:${this.set[k]}`);
    return out;
  }
  setGroove(g) { this.groove = g || 'samba'; }
  /** Virada curta que avisa o canto: k frases a partir de agora. */
  cue(k = 1) { if (this.mode === 'full') this.queue = k > 1 ? [null, 'roll'] : ['roll']; }
  /** A bateria cala e deixa só as vozes por k frases; volta virando. */
  tacet(k) { this.quiet = k; }
  /** Entra com a chamada do mestre e do repique. */
  start(at, mode = 'full', call = true) {
    if (!this.set) return;
    this.mode = mode;
    this.next = Math.max(at, this.e.now + 0.03); this.n = 0;
    this.queue = call ? ['call'] : [];
    if (call) this.callAt = this.next;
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
    this.cutTape(fade);
  }
  cutTape(fade) { if (this.tape) { this.tape.stop(this.e.now + fade * 6 + 0.05); this.tape = null; } }
  pause() { if (this.mode === 'full') { this.queue = ['roll']; this.mode = 'break'; } }        // paradinha: vira e segura
  /** Segura já, sem virada: a torcida prende o ar. */
  hold() { if (this.mode === 'full') { this.queue = []; this.mode = 'break'; if (this.tape) this.tape.gain.setTargetAtTime(0.1, this.e.now, 0.12); } }
  explode() { if (this.mode === 'off') return; this.mode = 'full'; this.queue = ['roll']; this.n = 0; }
  /** Solo curto: repique sozinho sobre o surdo, a bateria responde, vira e volta cheia. */
  solo() {
    if (!this.set) return;
    if (this.mode === 'off') this.start(this.e.now + 0.05, 'full', false);
    this.mode = 'full'; this.queue = ['roll', 'solo', 'solo2', 'answer', 'solo2', 'roll']; this.n = 0;
  }
  tick(until) {
    if (this.mode === 'off' || !this.set) return;
    if (this.next < this.e.now - 0.2) this.next = this.e.now + 0.05;    // voltou de uma pausa do contexto
    while (this.next < until) {
      if (this.n % 2 === 0) this.speed += Math.max(-0.014, Math.min(0.014, this.want - this.speed));      // muda devagar, só na virada do compasso
      this.half(this.next);
      this.next += HALF / this.speed;
      this.n++;
    }
  }
  hit(name, t, v, ch) { this.e.play(name, { t, gain: v * (LEVEL[ch] ?? LEVEL.surdo), out: this.out[ch] || this.gain }); }
  phrase(inst, form, t, v) { if (this.set[inst]) this.e.play(`${inst}:${form}:${this.set[inst]}`, { t, gain: v * LEVEL[inst], out: this.out[inst], rate: this.speed }); }
  surdos(list, t, v) {
    const { tier } = this.set;
    for (const [step, who, f] of list) {
      const s = who === 3 && tier < 2 ? null : who === 2 && tier < 1 ? 'surdo-abafado' : 'surdo' + who;
      if (s) this.hit(s, t + stepTime(step) / this.speed, v * f * (s === 'surdo-abafado' ? 0.55 : 1), 'surdo' + (who === 2 && tier < 1 ? 1 : who));
    }
  }
  /** Bateria gravada para esta formação. Na várzea são três ritmistas: ali fica a síntese, que soa como três ritmistas. */
  get tapeName() { const { e, set } = this; return !set || set.tier < 1 ? null : set.tier > 2 && e.taped('bateria-cheia') ? 'bateria-cheia' : e.taped('bateria') ? 'bateria' : null; }
  /** O laço tem 32 tempos a 140 bpm e entra no primeiro tempo: canto e palma continuam presos ao mesmo relógio. */
  playTape(t, name) {
    const { e } = this;
    if (this.tape && this.tape.name !== name) this.cutTape(0.2);
    if (!this.tape) { if (this.n % 2) return false; this.tape = e.loop(name, { out: this.gain, at: t }); if (!this.tape) return false; this.tape.name = name; }
    this.tape.rate?.setValueAtTime(this.speed, t);
    this.tape.gain.setTargetAtTime(this.mode === 'break' ? 0.12 : this.mode === 'light' ? 0.35 : 0.72 + 0.4 * this.heat, t, 0.1);
    return true;
  }
  /** Relógio do ritmo, para a cena alinhar os ritmistas: fase do compasso de dois tempos (0 a 1) e segundos até o próximo. */
  beat() {
    if (this.mode === 'off' || !this.set) return null;
    const H = HALF / this.speed, left = (((this.next - this.e.now) % H) + H) % H;
    return { bpm: BPM * this.speed, phase: 1 - left / H, next: left };
  }
  half(t) {
    if (this.quiet > 0) {                                        // só as vozes; no fim, a virada chama todo mundo de volta
      if (this.tape) this.tape.gain.setTargetAtTime(0, t, 0.06);
      if (--this.quiet === 0) this.roll(t, 0.95); else if (this.n % 2 === 0) this.surdos([[0, 1, 0.55]], t, 0.6);
      return;
    }
    const special = this.queue.shift(), h = this.heat, own = this.groove === 'marcha' || this.groove === 'lento' || this.groove === 'bumbo', tape = special || own ? null : this.tapeName;
    if (own && this.tape) this.cutTape(0.12);                    // esses jeitos de tocar só a síntese sabe
    if (tape && this.playTape(t, tape)) return;
    if (special && this.tape) this.tape.gain.setTargetAtTime(0.25, t, 0.05);
    const v = 0.62 + 0.38 * h;
    if (special === 'call') {
      this.hit('mestre-longo', t, 1, 'mestre');
      this.hit('mestre-curto', t + stepTime(5) / this.speed, 1, 'mestre'); this.hit('mestre-curto', t + stepTime(6) / this.speed, 1, 'mestre');
      if (this.set.repique) this.phrase('repique', 'C', t, 1.1); else this.phrase('caixa', 'V', t, 0.9);
      this.surdos([[6, 2, 0.8], [7, 1, 0.8]], t, v);
      this.n = -1;
      return;
    }
    if (special === 'solo' || special === 'solo2') {
      this.surdos(special === 'solo' ? [[0, 1, 1]] : [[0, 2, 0.7], [4, 1, 1]], t, v * 0.8);
      if (this.set.repique) this.phrase('repique', special === 'solo' ? 'S' : 'T', t, 1.35); else this.phrase('caixa', 'S', t, 1.2);
      return;
    }
    if (special === 'answer') {
      for (const k of ['caixa', 'tamborim', 'agogo']) this.phrase(k, 'V', t, v * 1.1);
      this.surdos([[0, 1, 1], [3, 2, 0.9], [6, 1, 1]], t, v);
      return;
    }
    if (special === 'roll') { this.roll(t, v); return; }
    if (this.mode === 'break') {          // só um surdo marcando e o tamborim cochichando
      this.surdos([[0, 1, 1]], t, v);
      this.phrase('tamborim', this.n % 2 ? 'B' : 'A', t, 0.5);
      return;
    }
    if (this.set.tier < 0) { this.duo(t, v); return; }
    const b = this.n % 2 === 1, last = this.n % 16 === 15;
    if (this.mode === 'light') {
      this.surdos(b ? [[4, 1, 0.8]] : [[0, 2, 0.6], [4, 1, 0.8]], t, 0.5);
      this.phrase('tamborim', b ? 'B' : 'A', t, 0.45);
      if (this.n % 8 > 3) this.phrase('ganza', 'A', t, 0.5);
      return;
    }
    if (this.groove !== 'samba' && this.mode === 'full' && !last && this.pattern(t, v, b)) return;
    if (last) { this.hit('mestre-curto', t - stepTime(2), 0.8, 'mestre'); this.roll(t, v); return; }
    this.surdos([[0, 2, 0.85], [4, 1, 1]], t, v);
    if (h > 0.2) this.surdos(b ? [[2, 3, 0.7], [3, 3, 0.8], [6, 3, 0.7], [7, 3, 0.9]] : [[3, 3, 0.7], [6, 3, 0.85]], t, v * 0.8);
    if (h > 0.5 && b) this.surdos([[7, 1, 0.6]], t, v);
    for (const k of Object.keys(NEEDS)) if (h >= NEEDS[k]) this.phrase(k, k === 'ganza' ? 'A' : b ? 'B' : 'A', t, v);
  }
  /** Outros jeitos de tocar. Devolve false quando a levada é o samba de sempre. */
  pattern(t, v, b) {
    const { tier } = this.set, each = (form, ks) => ks.forEach((k) => this.phrase(k, form, t, v));
    if (this.groove === 'marcha') { this.surdos([[0, 1, 1], [4, 2, 0.7], ...(b ? [[6, 1, 0.6], [7, 1, 0.7]] : [])], t, v); each('M', ['caixa']); if (b) each('V', ['agogo']); return true; }
    if (this.groove === 'lento') { this.surdos(b ? [[0, 1, 0.9], [3, 1, 0.4]] : [[0, 1, 1]], t, v * 0.9); each('L', ['caixa']); if (b) this.phrase('tamborim', 'B', t, v * 0.4); return true; }
    if (this.groove === 'corrida') { this.surdos([[0, 2, 0.9], [2, 1, 0.7], [4, 1, 1], [6, tier > 1 ? 3 : 1, 0.8], [7, 1, 0.5]], t, v); each('G', ['caixa']); each(b ? 'B' : 'A', ['repique', 'tamborim']); each('A', ['ganza']); return true; }
    if (this.groove === 'bumbo') { this.surdos(b ? [[0, 1, 1], [3, 1, 0.6], [4, 1, 0.9]] : [[0, 1, 1], [4, 1, 0.8], [7, 1, 0.5]], t, v); each('F', ['caixa']); if (tier > 0) each('A', ['tamborim']); return true; }
    if (this.groove === 'palma') { this.surdos([[0, 1, 1], [3, 1, 0.75], [6, 1, 0.9]], t, v); each('V', ['tamborim', 'agogo']); if (b) each('F', ['caixa']); return true; }
    return false;
  }
  /** Um bumbo e um apito na beira do campo. */
  duo(t, v) {
    const k = this.n % 8;
    this.surdos(k === 7 ? [[0, 1, 1], [2, 1, 0.8], [3, 1, 0.8], [4, 1, 1], [6, 1, 0.9]] : k % 2 ? [[0, 1, 0.9], [3, 1, 0.55], [4, 1, 0.8]] : [[0, 1, 1], [4, 1, 0.7]], t, v);
    if (k === 0 || k === 4) for (const s of k ? [0, 2, 4] : [0, 3, 4, 6]) this.hit('mestre-curto', t + stepTime(s) / this.speed, 0.7, 'mestre');
  }
  roll(t, v) {
    for (const k of ['caixa', 'repique', 'tamborim', 'agogo']) this.phrase(k, 'V', t, v * 1.1);
    this.surdos([[0, 1, 1], [0, 2, 0.8], [3, 2, 0.9], [6, 1, 1], [6, 3, 0.8], [7, 2, 0.9]], t, v);
  }
}
