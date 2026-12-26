// Imprensa (contrato 19.5): vinhetas originais de rádio e de TV, a capa do jornal, o canal do torcedor e o clima da coletiva.
import { TAU, rng, gen, buf, biquad, mix, finish, lerp, smooth, clamp, modes } from './dsp.js';
import { choir, babble, VOICE_RATE } from './voices.js';
import { thump } from './effects.js';
import { wood, put, at } from './touch.js';
import { band, STING_RATE } from './stings.js';

const S = (fn) => { fn.rate = STING_RATE; return fn; }, V = (fn) => { fn.rate = VOICE_RATE; return fn; };

/** Rádio de pilha: só o meio da faixa, com um pouco de esforço. */
function amRadio(channels, sr, { drive = 2.2, hiss = 0.02, seed = 1 } = {}) {
  const r = rng(seed), hp = biquad(sr, 'hp', 420), hp2 = biquad(sr, 'hp', 380), lp = biquad(sr, 'lp', 3300), n = channels[0].length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let x = 0; for (const c of channels) x += c[i]; out[i] = Math.tanh(lp(hp2(hp(x / channels.length + (r() * 2 - 1) * hiss))) * drive) * Math.min(1, (n - i) / (sr * 0.3)); }
  return finish([out], 0.9);
}
/** Papel: estalos curtos e largos sobre um sopro. */
function paper(sr, seed, dur, busy) {
  const r = rng(seed), bp = biquad(sr, 'bp', 2100, 0.6), out = gen(sr, dur, (t) => { const p = t / dur; return bp(r() * 2 - 1) * Math.sin(Math.PI * p) ** 1.5 * 0.5; });
  for (let i = 0; i < busy; i++) { const f = 1200 + r() * 2800, d = 0.002 + r() * 0.004, c = biquad(sr, 'bp', f, 1.1); mix(out, gen(sr, d * 6, (t) => c(r() * 2 - 1) * Math.exp(-t / d)), at(sr, r() * dur * 0.85), 0.4 + r() * 0.8); }
  return out;
}
/** Câmera: cortina que abre e fecha, e o capacitor do flash recarregando lá no fundo. */
function flash(sr, seed) {
  const r = rng(seed), a = biquad(sr, 'bp', 2600 + r() * 700, 0.9), b = biquad(sr, 'bp', 1700 + r() * 400, 0.9), out = buf(sr, 0.4), gap = 0.052 + r() * 0.03;
  mix(out, gen(sr, 0.05, (t) => a(r() * 2 - 1) * Math.exp(-t / 0.006)), 0, 1);
  mix(out, gen(sr, 0.05, (t) => b(r() * 2 - 1) * Math.exp(-t / 0.008)), at(sr, gap), 0.8);
  mix(out, modes(sr, 0.06, [[1450, 0.4, 0.008], [820, 0.4, 0.01]]), at(sr, gap), 0.6);
  let ph = 0;
  mix(out, gen(sr, 0.3, (t) => { ph += lerp(2300, 3900, t / 0.3) / sr; return Math.sin(TAU * ph) * smooth(0, 0.05, t) * (1 - smooth(0.12, 0.3, t)); }), at(sr, gap + 0.02), 0.028);
  return finish([out]);
}
/** Repórteres pedindo a palavra ao mesmo tempo, sem palavra que se entenda, e a cadeira que range. */
function question(sr, seed) {
  const r = rng(seed), hill = (a, b) => (p) => smooth(0, a, p) * (1 - smooth(b, 1, p)), vowels = ['o', 'e', 'o', 'a', 'i'];
  const call = (k, f, d) => choir(sr, d, seed + k, { n: 1, groups: 1, f0: [f, f + 4], vowels: [vowels[k % 5], vowels[(k + 2) % 5], vowels[(k + 3) % 5]], late: 0.01, breath: 0.14, q: 5, pitch: (p) => 1.08 - 0.2 * p + 0.09 * Math.sin(TAU * p * 2), env: (p) => hill(0.08, 0.7)(p) * (0.55 + 0.45 * Math.abs(Math.sin(Math.PI * 3 * p))) });
  const L = buf(sr, 1.35), R = buf(sr, 1.35);
  [[0.02, 176, 0.62], [0.16, 232, 0.55], [0.3, 138, 0.7], [0.55, 205, 0.5]].forEach(([t, f, d], k) => { const v = call(k, f, d)[0], p = r(); mix(L, v, at(sr, t), (k ? 0.6 : 1) * Math.cos(p * 1.5)); mix(R, v, at(sr, t), (k ? 0.6 : 1) * Math.sin(p * 1.5)); });
  return finish([L, R], 0.9);
}
/** Corneta de plástico de arquibancada: uma nota só, rouca. */
function plasticHorn(sr, seed, f, dur) {
  const r = rng(seed), lp = biquad(sr, 'lp', 2600), form = biquad(sr, 'bp', 1050, 1.6);
  let ph = 0;
  return gen(sr, dur, (t) => {
    ph += f * (1 - 0.05 * Math.exp(-t / 0.03) + 0.006 * Math.sin(TAU * 7 * t)) / sr; if (ph >= 1) ph -= 1;
    const x = lp(Math.tanh((ph < 0.34 ? 1 : -0.52) * 1.4 + (r() * 2 - 1) * 0.12));
    return (x * 0.6 + form(x) * 0.9) * smooth(0, 0.025, t) * (1 - smooth(dur - 0.06, dur, t));
  });
}

export const PRESS_RECIPES = {
  // Dois contatos do relé e o painel ganhando luz.
  'placa-acesa': (sr) => {
    const click = (s, f) => wood(sr, s, f, { ring: 0.009, knock: 0.5, dur: 0.09, soft: 3100 });
    let ph = 0;
    const glow = gen(sr, 0.48, (t) => {
      ph += lerp(220, 440, smooth(0, 0.18, t)) / sr;
      return (Math.sin(TAU * ph) + 0.2 * Math.sin(2 * TAU * ph)) * smooth(0, 0.06, t) * (1 - smooth(0.16, 0.48, t));
    });
    return put(sr, 0.56, [[0, click(995, 850), 0.7], [0.045, click(996, 640), 0.55], [0.05, glow, 0.27]]);
  },
  // Mãos se encontram, as duas mangas roçam.
  'aperto-mao': (sr) => {
    const r = rng(997), bp = biquad(sr, 'bp', 1500, 0.75);
    const sleeve = () => gen(sr, 0.16, (t) => bp(r() * 2 - 1) * Math.sin(Math.PI * t / 0.16) ** 2);
    const palm = thump(sr, 998, { f0: 380, f1: 210, body: 0.018, slap: 0.013, slapF: 1300, slapGain: 1.5, dur: 0.16 });
    return put(sr, 0.39, [[0, sleeve(), 0.6], [0.05, palm, 1], [0.2, sleeve(), 0.46]]);
  },
  'reforco': S((sr) => band(sr, 999, { bpm: 138, steps: 7, tail: 0.45, wet: 0.08, time: 0.5 }, {
    cavaco: [[0, 'F#5+D5', 0.77], [1.5, 'A4', 0.5], [3, 'B4+G4', 0.62], [5, 'F#5+D5+A4', 0.86]],
    tamborim: [[0, 0.35], [3, 0.2], [5, 0.4]],
  })),
  // jornal: voa, cai na mesa e a capa abre
  'capa-1': (sr) => put(sr, 0.8, [[0, paper(sr, 901, 0.2, 14), 0.8], [0.17, thump(sr, 902, { f0: 430, f1: 262, body: 0.02, slap: 0.02, slapF: 1500, slapGain: 2, dur: 0.2 }), 0.9], [0.36, paper(sr, 903, 0.36, 34), 0.75]]),
  'capa-2': (sr) => put(sr, 0.8, [[0, paper(sr, 905, 0.18, 12), 0.8], [0.16, thump(sr, 906, { f0: 450, f1: 280, body: 0.018, slap: 0.018, slapF: 1600, slapGain: 2.1, dur: 0.2 }), 0.9], [0.33, paper(sr, 907, 0.4, 38), 0.75]]),
  // resenha de rádio: cavaquinho e pandeirada curta, espremidos no rádio de pilha
  'radio-resenha': S((sr) => amRadio(band(sr, 911, { bpm: 138, steps: 13, tail: 0.6, wet: 0.06, time: 0.5 }, {
    cavaco: [[0, 'D5+B4', 0.9], [2, 'D5+B4', 0.6], [3, 'E5+C#5', 0.9], [6, 'B4+G4', 0.8], [7, 'D5+A4', 0.8], [9, 'F#5+D5+A4', 1]],
    tamborim: [[0, 0.8], [2, 0.6], [3, 0.8], [5, 0.7], [6, 0.8], [8, 0.7], [9, 0.9], [11, 0.6]], caixa: [[1, 0.2], [4, 0.24], [7, 0.22], [8, 0.4], [9, 0.6]], surdo: [[0, 0.5, 1], [4, 0.7], [9, 0.8]],
  }), sr, { seed: 912 })),
  // caixinha de som no gramado do treino: dois compassos de cavaquinho e tamborim
  'caixinha': S((sr) => amRadio(band(sr, 915, { bpm: 104, steps: 32, tail: 0.5, wet: 0.03, time: 0.4 }, {
    cavaco: [[0, 'D5+A4', 0.8], [3, 'D5+A4', 0.6], [6, 'F#5+D5', 0.8], [8, 'E5+C#5', 0.8], [11, 'E5+C#5', 0.6], [14, 'C#5+A4', 0.7], [16, 'D5+B4', 0.8], [19, 'D5+B4', 0.6], [22, 'E5+B4', 0.8], [24, 'E5+C#5', 0.8], [27, 'A4+E4', 0.6], [30, 'B4+G4', 0.6]],
    tamborim: [0, 2, 3, 5, 7, 8, 10, 12, 13, 15, 16, 18, 19, 21, 23, 24, 26, 28, 29, 31].map((t, i) => [t, i % 3 ? 0.4 : 0.6]), surdo: [[4, 0.5], [12, 0.6], [20, 0.5], [28, 0.6]],
  }), sr, { seed: 916, hiss: 0.004 })),
  // mesa-redonda na TV: três golpes, uma volta e o acorde. Cheia, para soar "maior" que o rádio
  'tv-mesa': S((sr) => band(sr, 921, { bpm: 126, steps: 15, tail: 0.9, wet: 0.14, time: 0.8 }, {
    trompete: [[0, 0.9, 'D5+B4', 0.9], [3, 0.9, 'D5+B4', 0.85], [5, 0.9, 'E5+C#5', 0.9], [7, 0.9, 'B4+G4', 0.8], [8, 5.4, 'E5+C#5+A4', 1]],
    trombone: [[0, 0.9, 'G3+D3', 0.95], [3, 0.9, 'G3+D3', 0.9], [5, 0.9, 'A3+E3', 0.95], [8, 5.4, 'A3+E3+C#4', 1]],
    surdo: [[0, 1], [3, 0.8, 1], [5, 0.9], [6, 0.7, 1], [7, 0.8, 1], [8, 1.1]], caixa: [[0, 0.7], [3, 0.7], [5, 0.7], ...[6, 6.5, 7, 7.5].map((t, i) => [t, 0.4 + i * 0.15]), [8, 0.9]], prato: [[8, 0.7, 0.4]],
  })),
  // "ao vivo": o sinal entra no ar
  'tv-ao-vivo': (sr) => {
    const r = rng(931), bp = biquad(sr, 'bp', 700, 1.1); let k = 0;
    const air = gen(sr, 0.32, (t) => { const p = t / 0.32; if ((k++ & 31) === 0) bp.set(lerp(600, 2900, p * p), 1.1); return bp(r() * 2 - 1) * p * p * (1 - smooth(0.9, 1, p)); });
    const ring = (f, d) => modes(sr, 0.5, [[f, 1, d], [f * 2, 0.22, d * 0.5], [f * 3, 0.08, d * 0.3]], 0.003);
    return put(sr, 0.95, [[0, air, 0.5], [0.3, ring(784, 0.1), 0.8], [0.3, wood(sr, 932, 392, { ring: 0.03, knock: 0.4, dur: 0.14, soft: 1800 }), 0.5], [0.42, ring(987.8, 0.16), 0.9]]);
  },
  // vídeo novo no canal do torcedor: corneta de plástico e palmas em cima
  'canal-video': (sr) => {
    const r = rng(941), clap = (s) => { const q = rng(s), bp = biquad(sr, 'bp', 1250 + q() * 500, 1.1); return gen(sr, 0.09, (t) => bp(q() * 2 - 1) * (Math.exp(-t / 0.007) + (t > 0.009 ? 0.6 * Math.exp(-(t - 0.009) / 0.01) : 0))); };
    return put(sr, 0.95, [[0, plasticHorn(sr, 942, 370, 0.13), 0.55], [0.17, plasticHorn(sr, 943, 370, 0.34), 0.7], ...[0.5, 0.62, 0.74].flatMap((t, i) => [0, 1, 2].map((n) => [t + r() * 0.012, clap(944 + i * 3 + n), 0.55]))]);
  },
  'foto-1': (sr) => flash(sr, 951), 'foto-2': (sr) => flash(sr, 952), 'foto-3': (sr) => flash(sr, 953),
  'pergunta-1': V((sr) => question(sr, 961)), 'pergunta-2': V((sr) => question(sr, 971)),
  // microfone: dois toques com o dedo e um fio de microfonia
  'microfone': (sr) => {
    const tap = (s) => thump(sr, s, { f0: 520, f1: 330, body: 0.026, slap: 0.008, slapF: 1300, slapGain: 1, dur: 0.16 });
    let ph = 0;
    return put(sr, 0.95, [[0, tap(981), 0.9], [0.17, tap(982), 1], [0.32, gen(sr, 0.5, (t) => { ph += (1660 + 60 * smooth(0, 0.4, t)) / sr; return Math.sin(TAU * ph) * smooth(0, 0.22, t) * (1 - smooth(0.3, 0.5, t)); }), 0.075]]);
  },
  // sala de imprensa: pouca gente falando baixo, perto
  'sala-imprensa': V((sr) => babble(sr, 8, 991, 9, { f0: [110, 240], rest: 1.8 })),
};

/** Nome da tabela para cada aba da banca. */
export const NEWSSTAND = { paper: 'paper', radio: 'radio', tv: 'tv', video: 'video', live: 'live', bulletin: 'news' };

export class Press {
  constructor(engine, seed = 21) { this.e = engine; this.r = rng(seed); this.last = {}; this.bed = null; this.until = 0; }
  names() { return ['foto-1', 'foto-2', 'foto-3', 'sala-imprensa', 'pergunta-1', 'pergunta-2', 'microfone']; }
  recent(k, dt) { const { now } = this.e, was = this.last[k]; if (was != null && now - was < dt) return true; this.last[k] = now; return false; }

  /** A caneta e o carimbo vêm de rewards.js. Aqui entram a placa ou o aperto de mão e as fotos. */
  contract(signing) {
    const { e } = this, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const photos = still ? [] : (signing ? [0.95, 1.3, 1.75] : [1.05, 1.3]).slice(0, e.light ? 1 : 3);
    const sound = signing ? 'aperto-mao' : 'placa-acesa';
    const play = (dt, name, gain, pan = 0, bus = 'prize') => e.after(dt, () => e.play(name, { bus, gain, pan }), 'contract');
    e.cancel('contract');
    e.prepare([sound, ...(signing && !still ? ['reforco'] : []), ...photos.map((_, i) => 'foto-' + (i + 1))]);
    play(still ? 0.14 : signing ? 0.83 : 0.76, sound, 0.18);
    if (signing && !still) play(1.02, 'reforco', 0.15, 0, 'sting');
    photos.forEach((dt, i) => play(dt, 'foto-' + (i + 1), i ? 0.1 : 0.15, i % 2 ? 0.4 : -0.35));
  }
  /** Devolve false se o tipo não é da sala. */
  cue({ kind, x, on, count, near = 1 }) {
    const { e, r } = this, pan = clamp(Number(x) || r() * 1.4 - 0.7, -1, 1) * 0.8;
    if (!['flash', 'murmur', 'question', 'mic', 'sponsor', 'signing'].includes(kind)) return false;
    if (Number(near) < 0.5) return true;                    // coletiva acontecendo na maquete, com a câmera longe
    if (kind === 'sponsor' || kind === 'signing') {
      if (on === false) e.cancel('contract');
      else if (!this.recent(kind, 1)) this.contract(kind === 'signing');
      return true;
    }
    e.prepare(this.names());
    if (kind === 'flash') {
      if (this.recent('flash', 0.07)) return true;
      const n = clamp(Math.round(count) || 1 + Math.floor(r() * 3), 1, 6);                  // um flash puxa outros
      for (let i = 0, dt = 0; i < n; i++, dt += 0.06 + r() * 0.2) e.play('foto-' + (1 + Math.floor(r() * 3)), { t: e.now + dt, gain: (i ? 0.16 : 0.26) * (0.8 + r() * 0.4), rate: 0.92 + r() * 0.16, pan: i ? r() * 1.6 - 0.8 : pan, limit: 14 });
    } else if (kind === 'murmur') { if (on === false) this.quiet(); else this.room(); }
    else if (kind === 'question') {
      if (this.recent('question', 0.8)) return true;
      this.dip(1.5);
      e.play('pergunta-' + (1 + Math.floor(r() * 2)), { bus: 'voice', gain: 0.3, rate: 0.94 + r() * 0.12, pan: pan * 0.6 });
    } else if (!this.recent('mic', 1)) { this.dip(2.6); e.play('microfone', { gain: 0.36 }); }
    return true;
  }
  /** Burburinho da sala. Cada cue `murmur` renova o prazo; sem renovação, some em doze segundos. */
  room(renew = true) {
    const { e } = this;
    if (renew) this.until = e.now + 12;
    if (this.bed) return;
    this.bed = e.loop('sala-imprensa', { out: e.bus.voice, hp: 180 });
    if (!this.bed) return;                                           // ainda não foi gerado: o próximo tick tenta de novo
    this.bed.gain.setTargetAtTime(0.19, e.now, 0.4);
    e.hold('imprensa', { club: 0.3, music: 0.2, crowd: 0.5, drums: 0.35 }, Infinity, { attack: 0.3, release: 0.9 });
  }
  dip(time) {                                                        // alguém vai falar: a sala baixa a voz
    const { e, bed } = this;
    if (!bed) return;
    bed.gain.cancelScheduledValues(e.now); bed.gain.setTargetAtTime(0.06, e.now, 0.12); bed.gain.setTargetAtTime(0.19, e.now + time, 0.6);
    this.until = Math.max(this.until, e.now + 12);
  }
  quiet() {
    const { e, bed } = this;
    this.until = 0; this.bed = null;
    e.free('imprensa');
    if (bed) { bed.gain.cancelScheduledValues(e.now); bed.gain.setTargetAtTime(0, e.now, 0.35); bed.stop(e.now + 2.5); }
  }
  tick() { if (!this.until) return; if (this.e.now > this.until) this.quiet(); else if (!this.bed) this.room(false); }
}
