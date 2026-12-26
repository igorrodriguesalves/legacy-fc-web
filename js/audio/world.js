// O mundo em volta do jogo: chuva, noite, a rua no dia da partida, o alto-falante do estádio, o radinho e a semana do clube.
// Tudo entra por cue e sai sozinho: ambiente sem renovação ou sem `on: false` desaparece em um minuto.
import { TAU, rng, gen, buf, biquad, mix, finish, loopify, clamp, lerp, smooth, modes } from './dsp.js';
import { babble, VOICE_RATE } from './voices.js';
import { thump, glass } from './effects.js';
import { talk } from './field.js';

const at = (fn, rate) => { fn.rate = rate; return fn; }, V = (fn) => at(fn, VOICE_RATE);
const ring = (sr, D, over, make) => finish([make(1), make(2)].map((fn) => loopify(gen(sr, D + over, fn), sr, over)), 0.8, 0);
/** Chuva: chiado de fundo e milhares de pingos. drop: som de cada pingo, conforme onde bate. */
function rain(sr, seed, { hiss, lp, drops, drop }) {
  const D = 7, over = 1;
  return finish([1, 2].map((c) => {
    const r = rng(seed + c), hp = biquad(sr, 'hp', 500), low = biquad(sr, 'lp', lp), out = gen(sr, D + over, () => low(hp(r() * 2 - 1)) * hiss), bank = Array.from({ length: 14 }, () => drop(sr, r));
    for (let i = 0; i < drops * (D + over); i++) mix(out, bank[Math.floor(r() * 14)], Math.floor(r() * (D + over - 0.1) * sr), 0.15 + r() ** 3);
    return loopify(out, sr, over);
  }), 0.8, 0);
}
function thunder(sr, seed) {
  const r = rng(seed), D = 6, a = biquad(sr, 'lp', 260), b = biquad(sr, 'lp', 700); let g = 1, goal = 1, k = 0;
  return finish([gen(sr, D, (t) => { if (k++ % 900 === 0) goal = 0.3 + r() * 1.2; g += (goal - g) * 0.0012; const n = r() * 2 - 1; return Math.tanh((a(n) * 5 + b(n) * 1.1 * Math.exp(-t / 0.7)) * g * smooth(0, 0.35, t) * Math.exp(-t / 1.9) * 1.6); })]);
}
/** Fala corrida e indistinta: sílabas em rajada que sobem com o lance. rise: 0 locutor de estádio, 1 narrador de rádio. */
function patter(sr, seed, dur, f, rise) {
  const r = rng(seed), out = buf(sr, dur); let t = 0.05, heat = 0;
  while (t < dur - 1) {
    const n = 5 + Math.floor(r() * 9), notes = Array.from({ length: n }, (_, i) => [rise ? 0.075 + r() * 0.055 : 0.13 + r() * 0.09, 2 + heat * 5 + Math.sin(i * 1.3) * 1.6 - (i / n) * 2, 'aeioaeo'[Math.floor(r() * 7)], 0.35 + r() * 0.6]);
    if (rise) {
      // O locutor respira por frases. Acentua uma palavra, engole a próxima e alonga a última vogal.
      const stress = Math.floor(n * (0.35 + r() * 0.4));
      for (let i = 0; i < n; i++) {
        const accent = i === stress, tail = i === n - 1;
        notes[i][0] *= tail ? 1.65 : accent ? 1.34 : 0.86 + r() * 0.31;
        notes[i][1] = heat * 4 + (accent ? 3 : tail ? -2 : r() * 1.8) - i / n;
        notes[i][3] = accent ? 0.86 : 0.18 + r() * 0.41;
      }
      if (heat > 0.75) notes.push([0.75, 7, 'o', 0.82]);
    }
    const d = talk(sr, seed + Math.floor(t * 100), f, notes, { force: 0.45 + heat * 0.5 })[0];
    mix(out, d, Math.floor(t * sr), 0.7 + heat * 0.3); t += d.length / sr + (rise ? 0.15 + r() * 0.36 : 0.5 + r() * 0.5); heat = heat > 0.75 ? 0 : clamp(heat + (rise ? 0.14 + r() * 0.12 : 0));
  }
  return out;
}
/** Rádio de pilha: meio da faixa, chiado e o sinal que vai e volta. */
function am(sr, d, seed) {
  const r = rng(seed), hp = biquad(sr, 'hp', 480), hp2 = biquad(sr, 'hp', 420), lp = biquad(sr, 'lp', 2900), n = biquad(sr, 'bp', 2100, 0.5);
  return finish([loopify(d.map((x, i) => { const t = i / sr, fade = 0.8 + 0.2 * Math.sin(TAU * 0.23 * t + 1); return Math.tanh(lp(hp2(hp(x))) * 2.6 * fade) + n(r() * 2 - 1) * (0.09 + 0.07 * (1 - fade)) + 0.012 * Math.sin(TAU * 1210 * t) * (1 - fade); }), sr, 0.5)], 0.8, 0);
}
/** Uma frase dita em tom de conversa, como se ouve do outro lado da mesa. */
function murmur(sr, seed, f, n) {
  const r = rng(seed), lp = biquad(sr, 'lp', 2300), notes = Array.from({ length: n }, (_, i) => [0.1 + r() * 0.07, 2 + Math.sin(i * 1.4) * 1.8 - (i / n) * 3, 'aeoaieu'[Math.floor(r() * 7)], 0.35 + r() * 0.5]);
  return finish([talk(sr, seed, f, notes, { force: 0.22 })[0].map(lp)], 0.8);
}
/** Alto-falante de corneta: some o grave, sobra o meio, e a arquibancada do outro lado devolve. */
function horn(sr, d) {
  const hp = biquad(sr, 'hp', 520), lp = biquad(sr, 'lp', 3400), pk = biquad(sr, 'bp', 1300, 1.2), dry = d.map((x) => { const y = hp(x); return Math.tanh((lp(y) + pk(y)) * 2); }), out = buf(sr, d.length / sr + 0.9);
  for (const [t, g] of [[0, 1], [0.19, 0.5], [0.34, 0.35], [0.58, 0.2]]) mix(out, dry, Math.floor(t * sr), g);
  return finish([out]);
}
const carHorn = (sr, f, beeps) => { const o = buf(sr, beeps.reduce((m, [t, d]) => Math.max(m, t + d), 0) + 0.1); for (const [t, d] of beeps) mix(o, gen(sr, d, (x) => [1, 2, 3, 4, 5].reduce((s, k) => s + (Math.sin(TAU * f * k * x) + Math.sin(TAU * f * 1.26 * k * x)) / k ** 0.7, 0) * 0.2 * smooth(0, 0.015, x) * (1 - smooth(d - 0.03, d, x))), Math.floor(t * sr)); const lp = biquad(sr, 'lp', 2600); return finish([o.map((x) => lp(x))]); };

/** Dois pares de chuteiras no cimento. O segundo toque da trava e as reflexões já vêm no mesmo som. */
function tunnel(sr) {
  const out = buf(sr, 2.3), r = rng(1271);
  for (let i = 0; i < 10; i++) {
    const t = 0.04 + Math.floor(i / 2) * 0.46 + (i % 2) * 0.16 + r() * 0.06;
    const foot = thump(sr, 1272 + i, { f0: 260 + r() * 70, f1: 130, body: 0.023, slap: 0.008, slapF: 1700 + r() * 600, slapGain: 1.4, dur: 0.16 });
    mix(foot, modes(sr, 0.07, [[1360 + r() * 180, 0.65, 0.012], [2710, 0.3, 0.009]], 0.0005), Math.floor(sr * (0.025 + r() * 0.024)));
    for (const [d, g] of [[0, 1], [0.056, 0.28], [0.11, 0.13]]) mix(out, foot, Math.floor((t + d) * sr), g * (i % 2 ? 0.44 : 0.86));
  }
  return finish([out]);
}

export const WORLD_RECIPES = {
  'passos-tunel': at(tunnel, 24000),
  'chamada-taca': V((sr) => horn(sr, talk(sr, 1284, 137, [[0.15, 1, 'a'], [0.18, 4, 'e'], [0.14, 2, 'i'], [0.2, 5, 'o', 0.85], [0.46, 7, 'a'], [0.22, 3, 'o']], { force: 0.63 })[0])),
  'moeda-campo': at((sr) => finish([modes(sr, 0.48, [[2430, 1, 0.1], [4180, 0.65, 0.075], [6720, 0.34, 0.043], [940, 0.44, 0.008]], 0.0004)]), 24000),
  'tecido': at((sr) => {
    const r = rng(1285), bp = biquad(sr, 'bp', 1900, 0.6);
    return finish([gen(sr, 0.9, (t) => bp(r() * 2 - 1) * (Math.exp(-(((t - 0.19) / 0.085) ** 2)) + 0.65 * Math.exp(-(((t - 0.56) / 0.14) ** 2))))]);
  }, 16000),
  'chuva-grama': at((sr) => rain(sr, 1101, { hiss: 0.34, lp: 5200, drops: 90, drop: (s, r) => { const b = biquad(s, 'bp', 1300 + r() * 1800, 1); return gen(s, 0.02, (t) => b(r() * 2 - 1) * Math.exp(-t / 0.0025)); } }), 24000),
  'chuva-zinco': at((sr) => rain(sr, 1111, { hiss: 0.16, lp: 6000, drops: 210, drop: (s, r) => modes(s, 0.09, [[1100 + r() * 900, 1, 0.012], [2300 + r() * 1500, 0.7, 0.008], [4100 + r() * 1200, 0.3, 0.004]], 0.0003) }), 24000),
  'chuva-lona': at((sr) => rain(sr, 1121, { hiss: 0.2, lp: 2600, drops: 150, drop: (s, r) => modes(s, 0.08, [[210 + r() * 130, 1, 0.018], [430 + r() * 200, 0.6, 0.01]], 0.0008) }), 24000),
  'trovao-1': at((sr) => thunder(sr, 1131), 16000), 'trovao-2': at((sr) => thunder(sr, 1133), 16000),
  'grilos': at((sr) => ring(sr, 6, 0.6, (c) => { const r = rng(1140 + c), P = [[4180, 1.3, 0], [4460, 0.93, 0.4], [3890, 1.13, 0.7]]; return (t) => P.reduce((s, [f, p, o], i) => { const u = ((t + o + c * 0.13) % p) / p; return s + (u < 0.42 ? Math.sin(TAU * f * t) * Math.max(0, Math.sin(TAU * 31 * t + i)) * Math.sin(Math.PI * u / 0.42) : 0) * 0.3; }, 0) + (r() * 2 - 1) * 0.004; }), 24000),
  'refletores': at((sr) => ring(sr, 4, 0.5, (c) => (t) => 0.5 * Math.sin(TAU * 120 * t) + 0.3 * Math.sin(TAU * 240 * t + c) + 0.16 * Math.sin(TAU * 480 * t) + 0.08 * Math.sin(TAU * 960 * t + c)), 16000),
  'locutor': V((sr) => horn(sr, patter(sr, 1151, 6, 138, 0))), 'propaganda': V((sr) => { const d = patter(sr, 1161, 6, 150, 0); for (const [t, f] of [[0, 1], [0.22, 1.26], [0.44, 1.5]]) mix(d, glass(sr, [[0, 523 * f, 1]], 0.16, 0.6)[0], Math.floor(t * sr), 0.4); return horn(sr, d); }),
  'radinho': V((sr) => am(sr, patter(sr, 1171, 11, 140, 1), 1173)),
  'catraca': (sr) => { const o = buf(sr, 0.6); for (let i = 0; i < 6; i++) mix(o, modes(sr, 0.07, [[1650 + i * 20, 1, 0.009], [2900, 0.5, 0.006], [620, 0.7, 0.012]], 0.0004), Math.floor((0.02 + i * 0.043 + i * i * 0.002) * sr), 0.8 - i * 0.05); return finish([mix(o, thump(sr, 1181, { f0: 260, f1: 150, body: 0.03, slap: 0.01, slapF: 1200, slapGain: 1, dur: 0.2 }), Math.floor(0.33 * sr), 0.9)]); },
  'buzina-1': at((sr) => carHorn(sr, 392, [[0, 0.12], [0.2, 0.12], [0.4, 0.5]]), 24000), 'buzina-2': at((sr) => carHorn(sr, 330, [[0, 0.7]]), 24000), 'buzina-3': at((sr) => carHorn(sr, 440, [[0, 0.09], [0.15, 0.09], [0.3, 0.09], [0.52, 0.09], [0.67, 0.22]]), 24000),
  'talheres': at((sr) => { const D = 6, over = 0.5, r = rng(1191), o = buf(sr, D + over); for (let i = 0; i < 46; i++) { const f = 2100 + r() * 2600; mix(o, modes(sr, 0.16, [[f, 1, 0.03 + r() * 0.03], [f * 1.7, 0.5, 0.02], [f * 0.42, 0.4, 0.02]], 0.0004), Math.floor(r() * (D + over - 0.2) * sr), 0.12 + r() ** 2 * 0.5); } return finish([loopify(o, sr, over)], 0.8, 0); }, 24000),
  'passos-rua': at((sr) => { const D = 6, over = 0.5; return finish([1, 2].map((c) => { const r = rng(1200 + c), o = buf(sr, D + over), S = Array.from({ length: 6 }, (_, i) => thump(sr, 1210 + i + c * 10, { f0: 200, f1: 120, body: 0.012, slap: 0.014, slapF: 700 + i * 160, slapGain: 1.2, dur: 0.1 })); for (let i = 0; i < 150; i++) mix(o, S[i % 6], Math.floor(r() * (D + over - 0.12) * sr), 0.1 + r() * 0.35); return loopify(o, sr, over); }), 0.8, 0); }, 16000),
  // conversa de portas fechadas: fala baixa, sem palavra
  'fala-prof': V((sr) => murmur(sr, 1241, 118, 9)), 'fala-atleta-1': V((sr) => murmur(sr, 1251, 152, 6)), 'fala-atleta-2': V((sr) => murmur(sr, 1261, 168, 4)),
  'vestiario': V((sr) => babble(sr, 7, 1221, 8, { f0: [120, 260], rest: 1.2 })),
};

/** Lugares: camas [som, volume, passa-baixa] e eventos soltos [sons, a cada quantos segundos, volume]. */
const PLACES = {
  street: { beds: [['conversa-rua', 0.26, 3600], ['passos-rua', 0.2, 0]], loose: [[['buzina-1', 'buzina-2'], 9, 0.05], [['pregao-1', 'pregao-2'], 8, 0.12], [['rojao-1'], 14, 0.05]] },
  gates: { beds: [['conversa-rua', 0.22, 3000], ['passos-rua', 0.16, 0]], loose: [[['catraca'], 0.9, 0.2], [['pregao-2'], 12, 0.09]] },
  before: { beds: [['conversa-rua', 0.16, 1800]], loose: [[['locutor', 'propaganda'], 13, 0.2], [['toque', 'bola-1'], 1.5, 0.16], [['apito-curto'], 13, 0.07]] },
  break: { beds: [['conversa-rua', 0.1, 1800]], loose: [[['propaganda', 'locutor'], 9, 0.22]] },
  lap: { beds: [], loose: [[['gol-pouca', 'aplauso-pouca'], 2.2, 0.36], [['rojao-1', 'rojao-2', 'rojao-3'], 2.2, 0.28]] },
  horns: { beds: [['conversa-rua', 0.2, 3000]], loose: [[['buzina-1', 'buzina-2', 'buzina-3'], 1.1, 0.13], [['gol-pouca'], 5, 0.12], [['rojao-2', 'rojao-3'], 4, 0.1]] },
  lockers: { beds: [['vestiario', 0.2, 0]], loose: [[['caixinha'], 7, 0.13], [['riso-1', 'riso-2'], 6, 0.12], [['chuveiro'], 5, 0.07]] },
  dressing: { beds: [['vestiario', 0.07, 1500]], loose: [] },
  office: { beds: [['grilos', 0.03, 0]], loose: [] },
  canteen: { beds: [['vestiario', 0.18, 0], ['talheres', 0.13, 0]], loose: [[['riso-1', 'riso-2'], 9, 0.1]] },
};
/** Cada tempo da cena: [chuva, trovão ao longe]. */
const SKY = { clear: [0, 0], cloudy: [0, 0], drizzle: [0.34, 0], rain: [0.75, 0], storm: [1, 1], fog: [0, 0], heat: [0, 0] };
const BED = { 'conversa-rua': 'burburinho' };
// [som, volume, espera, lado, passa-baixa, velocidade]. Terceira camada só com movimento e qualidade normais.
// A cena já marca o grito da roda, o clarão da foto e a água caindo. Aqui entram os gestos que os precedem.
const RITES = {
  tunnel: [['passos-tunel', 0.32], ['fala-prof', 0.17, 0.2, -0.3, 1150], ['fala-atleta-2', 0.12, 1.1, 0.32, 1350]],
  boo: [['vaia', 0.19, 0, -0.23, 3500], ['assobios-pouca', 0.065, 0.5, 0.4, 3700], ['vaia-pouca', 0.16, 1.8, 0.25, 2600, 0.91]],
  thanks: [['palmas-soltas', 0.24], ['fala-atleta-2', 0.16, 0.3, -0.21]],
  shirts: [['tecido', 0.17, 0.4], ['fala-atleta-1', 0.14, 0.05, -0.23], ['fala-atleta-2', 0.12, 1, 0.27]],
  handshake: [['toca-aqui', 0.22, 0.38, 0, 2600, 0.83], ['fala-prof', 0.15, 0.1], ['palmas-soltas', 0.12, 0.55]],
  huddle: [['fala-atleta-1', 0.24, 0.1, 0, 0, 0.94], ['trava-1', 0.16, 0.92, -0.25]],
  coin: [['moeda-campo', 0.16, 0.62], ['toca-aqui', 0.14, 1.22, 0, 2300]],
  photo: [['fala-atleta-2', 0.16, 0.02, 0.16], ['foto-2', 0.14, 0.81, -0.15]],
  blessing: [['trava-2', 0.16, 0.12], ['folego-1', 0.18, 0.72, 0, 2150]],
  bath: [['balde', 0.14, 0.09, -0.27, 850, 0.76], ['riso-1', 0.17, 1.3, 0.28]],
  defeat: [['gemido-1', 0.105, 0.56, -0.48, 1250, 0.84], ['folego-2', 0.12, 1.4]],
  street: [['pregao-1', 0.18, 0, -0.42, 3100], ['buzina-2', 0.05, 0.82, 0.52, 1600]],
  gates: [['catraca', 0.29, 0.13, -0.21], ['catraca', 0.24, 1.09, 0.26, 0, 0.92]],
  horns: [['buzina-1', 0.13, 0.05, 0.36], ['buzina-3', 0.09, 0.67, -0.49], ['grito-e', 0.12, 1.2]],
  leave: [['fala-atleta-2', 0.11, 0.34, 0.41, 1350, 0.87], ['trava-3', 0.14, 0.62, -0.26]],
};
const BUS = [['onibus', 0.36], ['buzina-2', 0.085, 0.31, -0.4, 2200]];
const VERDICT = {
  party: [['gol-pouca', 0.24], ['aplauso', 0.18, 0.47]],
  boo: [['vaia-pouca', 0.15, 0, 0.28, 2300]],
  applause: [['aplauso-pouca', 0.22]],
  loss: [['palmas-soltas', 0.17], ['suspiro', 0.1, 0.24]],
};
const CEREMONY = {
  title: {
    // A medalha vem no mesmo instante do palco. A chamada continua por cima da fila.
    stage: [['chamada-taca', 0.24]],
    medals: [['ferro-2', 0.12, 0.39, 0.15, 0, 1.33], ['aplauso-pouca', 0.13, 0.66]],
    cup: [['coracao', 0.18], ['gol-pouca', 0.24, 1.32], ['rojao-1', 0.115, 1.52, -0.37]],
    photo: [['foto-2', 0.18, 0.36, -0.34], ['foto-3', 0.16, 0.93, 0.29]],
  },
  promotion: {
    fence: [['chamada-taca', 0.22, 0, 0, 0, 1.05], ['gol-pouca', 0.24, 0.94], ['ferro-3', 0.15, 0.58]],
    crossbar: [['ferro-1', 0.17, 0.32, 0, 0, 0.79], ['grito-roda', 0.24, 0.54], ['rojao-2', 0.1, 0.83]],
  },
  relegation: {
    silence: RITES.defeat,
    leaving: [['passos-rua', 0.12, 0, 0, 1150]],
    consolation: [['folego-1', 0.14], ['fala-prof', 0.1, 0.82, 0.2, 1600, 0.92]],
  },
};
const FANS = new Set(['vaia', 'vaia-pouca', 'assobios-pouca', 'palmas-soltas', 'aplauso', 'aplauso-pouca', 'gol-pouca', 'suspiro', 'grito-e']);
const OUTSIDE = ['street', 'gates', 'horns'];
const MATCH_PLACES = [...OUTSIDE, 'before', 'break', 'lap'];
const lightMix = (e) => e.light || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function score(c) {
  if (c.what === 'ceremony') {
    const steps = Object.hasOwn(CEREMONY, c.kind) && CEREMONY[c.kind];
    return steps && Object.hasOwn(steps, c.step) && steps[c.step];
  }
  if (c.what === 'verdict') {
    if (c.mood === 'boo') return VERDICT.boo;
    if (c.mood === 'party' || c.result === 'W') return VERDICT.party;
    return c.result === 'L' ? VERDICT.loss : VERDICT.applause;
  }
  // Na chegada, street.js usa horns com o mando do jogo. Na saída, a distância distingue a festa da dispersão.
  if (c.what === 'horns' && c.home !== undefined) return BUS;
  if (c.what === 'street' && c.near < 0.6) return RITES.leave;
  return Object.hasOwn(RITES, c.what) && RITES[c.what];
}

export class World {
  shots = [];
  warm() {
    this.e.prepare(['onibus', 'catraca', 'pregao-1', 'buzina-2', 'passos-tunel', 'fala-prof', 'passos-rua']);
    const lists = [...Object.values(RITES), ...Object.values(VERDICT), ...Object.values(CEREMONY).flatMap(Object.values)];
    const light = lightMix(this.e);
    this.e.prepare([...new Set(lists.flatMap((list) => light ? list.slice(0, 2) : list).map(([name]) => name))], true);
  }
  silence(what) {
    const { e } = this;
    this.shots = this.shots.filter(({ key, voice }) => {
      if (voice.end <= e.now) return false;
      if (what && key !== what) return true;
      voice.fade(e.now, 0.025); return false;
    });
    if (!what || what === this.hush) { e.free('rito'); this.hush = null; }
    if (what === this.place || (!what && MATCH_PLACES.includes(this.place))) this.go(null);
  }
  day(c, near) {
    const { e } = this, { what } = c;
    if (c.on === false) { this.silence(what); return; }
    const notes = score(c), level = 0.4 + 0.6 * near;
    if (Object.hasOwn(PLACES, what)) {
      this.until = e.now + 60;
      if (what === this.place) return;
      this.go(what, level);
      if (notes === RITES.leave) this.loose = [];
      else if (notes) for (const l of this.loose) l.next += 2.3;
    }
    if (!notes) return;
    const light = lightMix(e);
    const mourning = what === 'defeat' || (what === 'ceremony' && c.kind === 'relegation');
    if (mourning || what === 'tunnel' || (what === 'ceremony' && c.step === 'stage')) {
      this.hush = what;
      e.hold('rito', { crowd: mourning ? 0.06 : 0.29, drums: 0.04, fire: 0.06 }, mourning ? 3.4 : 1.8, { attack: 0.18, release: 0.65 });
    }
    this.shots = this.shots.filter(({ voice }) => voice.end > e.now);
    for (const [name, gain, wait = 0, pan = 0, lp = 0, rate = 1] of light ? notes.slice(0, 2) : notes) {
      const fans = FANS.has(name);
      if (fans && this.lights && !this.crowd) continue;
      const voice = e.play(name, { bus: fans ? 'crowd' : 'world', gain: gain * level, t: e.now + wait, pan: light ? 0 : pan, lp, rate, send: light ? 0 : 0.12 });
      if (voice) this.shots.push({ key: what, voice });
    }
  }
  constructor(engine, seed = 31) { this.e = engine; this.r = rng(seed); this.beds = new Map(); this.place = null; this.until = 0; this.loose = []; this.sky = { rain: 0, night: false, roof: null }; this.nextThunder = Infinity; this.last = {}; }

  /** Liga, ajusta ou desliga uma cama. Som que ainda não existe fica pedido e entra no próximo tick. */
  bed(key, name, level, lp = 0, bus = 'world') {
    const { e } = this, b = this.beds.get(key);
    if (b && b.name === name) { if (b.level !== level) { b.level = level; b.loop?.gain.setTargetAtTime(level, e.now, 0.8); } if (level > 0 || !b.loop) { if (level <= 0) this.beds.delete(key); return; } }
    if (b?.loop) { const fade = OUTSIDE.includes(this.place) && key.startsWith('lugar') ? 0.08 : 0.5; b.loop.gain.setTargetAtTime(0, e.now, fade); b.loop.stop(e.now + 6 * fade); }
    this.beds.delete(key);
    if (level > 0) this.beds.set(key, { name, level, lp, bus, loop: null, attack: OUTSIDE.includes(this.place) && key.startsWith('lugar') ? 0.12 : 0.9 });
  }
  /**
   * { type: 'weather', rain: 0 a 1, night, roof: 'zinco' | 'lona' | null, thunder }. Vale no clube e na partida, até mudar.
   * { type: 'day', what: street | gates | before | break | lap | horns | lockers | canteen, on, near }.
   * { type: 'radio', on, near }: radinho de pilha ou cabine perto da câmera.
   */
  /** { type: 'sky', hour, weather, wet }: a frente de clima conta o céu; aqui ele vira chuva, trovão, grilo e refletor. */
  heaven({ hour, weather }) {
    const h = Number(hour), kind = SKY[weather] || SKY.clear;
    Object.assign(this.sky, { rain: kind[0], storm: kind[1] }, Number.isFinite(h) ? { night: h >= 18.4 || h < 5.6 } : null);
    this.paint();
  }
  /** Sala do treinador e vestiário: o lugar, a fala do treinador e a resposta. */
  talk(step, where, tone) {
    const { e } = this, say = (name, gain, dt = 0, rate = 1) => { if (e.ready(name)) e.play(name, { t: e.now + 0.03 + dt, gain, rate, bus: 'prize' }); else e.prepare([name]); };
    if (step === 'open') { this.go(where); this.until = Infinity; e.prepare(['fala-prof', 'fala-atleta-1', 'fala-atleta-2', 'grito-roda', 'gemido-1']); }
    else if (step === 'close') { if (this.place === where) this.go(null); }
    else if (step === 'say') say('fala-prof', 0.12, 0.05, where === 'dressing' ? 1.06 : 1);
    else if (where === 'office') say(tone === 'bad' ? 'fala-atleta-2' : 'fala-atleta-1', tone === 'bad' ? 0.09 : 0.12, 0.25, tone === 'good' ? 1.08 : tone === 'bad' ? 0.9 : 1);
    else if (tone === 'good') say('grito-roda', 0.2, 0.25); else if (tone === 'bad') say('gemido-1', 0.12, 0.25);
  }
  cue(c) {
    const { e } = this, near = clamp(c.near ?? 1);
    if (c.type === 'sky') { this.heaven(c); return; }
    if (c.type === 'weather') { Object.assign(this.sky, Object.fromEntries(['rain', 'night', 'roof'].filter((k) => c[k] !== undefined).map((k) => [k, c[k]]))); this.paint(); if (c.thunder) this.boom(); }
    else if (c.type === 'radio') this.bed('radinho', 'radinho', c.on === false ? 0 : 0.05 + 0.13 * near, near < 0.5 ? 1900 : 0, 'voice');
    else if (c.type === 'day') this.day(c, near);
    else if (c.type === 'cutscene' && c.on === false) this.silence();
  }
  go(what, level = 1) {
    if (what === this.place) return;
    const old = PLACES[this.place], p = PLACES[what];
    if (old) old.beds.forEach((_, i) => this.bed('lugar' + i, '', 0));
    for (const l of this.loose) if (l.voice?.end > this.e.now) l.voice.fade(this.e.now, 0.04);
    this.place = what; this.loose = [];
    // A câmera saiu do estádio. A bateria fica atrás da parede até a passagem pela catraca.
    const outside = OUTSIDE.includes(what);
    if (p) this.e.hold('lugar', outside ? { club: 0.2, crowd: 0.23, drums: 0.12, field: 0.35 } : { club: 0.2 },
      Infinity, { attack: outside ? 0.12 : 0.5, release: 1.2 });
    else this.e.free('lugar');
    if (!p) return;
    p.beds.forEach(([n, v, lp], i) => this.bed('lugar' + i, BED[n] || n, v * level, lp));
    this.loose = p.loose.map(([names, every, v]) => ({ names, every, v: v * level, next: this.e.now + every * this.r() }));
    this.e.prepare(p.loose.flatMap(([n]) => n));
  }
  paint() {
    const { rain: w, night, roof } = this.sky, wet = clamp(Number(w) || 0);
    this.bed('chuva', 'chuva-grama', wet * 0.3, lerp(3200, 7000, wet));
    this.bed('teto', roof === 'zinco' ? 'chuva-zinco' : 'chuva-lona', roof ? wet * (roof === 'zinco' ? 0.24 : 0.3) : 0);
    this.bed('grilos', 'grilos', night && wet < 0.15 && this.crowd < 2000 ? 0.05 : 0);
    this.bed('refletores', 'refletores', night && this.lights ? 0.035 : 0);
    const thunder = this.sky.storm ?? (wet > 0.55 ? 1 : 0);
    if (thunder && wet > 0.3 && this.nextThunder === Infinity) this.nextThunder = this.e.now + 6 + this.r() * 14; else if (!thunder || wet <= 0.3) this.nextThunder = Infinity;
  }
  /** O lugar decide o que da noite se ouve: grilo só longe da multidão, zumbido só com refletor. */
  at(crowd, lights) {
    if (lights && !this.lights) this.warm();
    if (!lights && this.lights) this.silence();
    this.crowd = crowd; this.lights = lights; this.paint();
  }
  boom() { const { e, r } = this; e.play('trovao-' + (1 + Math.floor(r() * 2)), { gain: 0.3 + r() * 0.2, bus: 'world', rate: 0.85 + r() * 0.3, pan: r() * 1.4 - 0.7, send: 0.2 }); }
  tick(until) {
    const { e, r } = this;
    for (const b of this.beds.values()) if (!b.loop) { b.loop = e.loop(b.name, { out: e.bus[b.bus], lp: b.lp }); if (b.loop) b.loop.gain.setTargetAtTime(b.level, e.now, b.attack); }
    if (this.nextThunder < e.now) { this.boom(); this.nextThunder = e.now + 14 + r() * 30; }
    if (this.place && e.now > this.until) this.go(null);
    for (const l of this.loose) if (l.next < until) { if (l.next > e.now - 1) l.voice = e.play(l.names[Math.floor(r() * l.names.length)], { t: l.next, gain: l.v * (0.6 + r() * 0.6), bus: 'world', pan: r() * 1.6 - 0.8, rate: 0.95 + r() * 0.1, send: 0.12 }); l.next = Math.max(l.next, e.now) + l.every * (0.5 + r()); }
  }
}
