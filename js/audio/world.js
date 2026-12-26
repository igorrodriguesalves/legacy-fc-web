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
    if (rise && heat > 0.75) notes.push([0.9, 9, 'o', 0.9]);
    const d = talk(sr, seed + Math.floor(t * 100), f, notes, { force: 0.45 + heat * 0.5 })[0];
    mix(out, d, Math.floor(t * sr), 0.7 + heat * 0.3); t += d.length / sr + (rise ? 0.08 + r() * 0.25 : 0.5 + r() * 0.5); heat = heat > 0.75 ? 0 : clamp(heat + (rise ? 0.14 + r() * 0.12 : 0));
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

export const WORLD_RECIPES = {
  'chuva-grama': at((sr) => rain(sr, 1101, { hiss: 0.34, lp: 5200, drops: 90, drop: (s, r) => { const b = biquad(s, 'bp', 1300 + r() * 1800, 1); return gen(s, 0.02, (t) => b(r() * 2 - 1) * Math.exp(-t / 0.0025)); } }), 24000),
  'chuva-zinco': at((sr) => rain(sr, 1111, { hiss: 0.16, lp: 6000, drops: 210, drop: (s, r) => modes(s, 0.09, [[1100 + r() * 900, 1, 0.012], [2300 + r() * 1500, 0.7, 0.008], [4100 + r() * 1200, 0.3, 0.004]], 0.0003) }), 24000),
  'chuva-lona': at((sr) => rain(sr, 1121, { hiss: 0.2, lp: 2600, drops: 150, drop: (s, r) => modes(s, 0.08, [[210 + r() * 130, 1, 0.018], [430 + r() * 200, 0.6, 0.01]], 0.0008) }), 24000),
  'trovao-1': at((sr) => thunder(sr, 1131), 16000), 'trovao-2': at((sr) => thunder(sr, 1133), 16000),
  'grilos': at((sr) => ring(sr, 6, 0.6, (c) => { const r = rng(1140 + c), P = [[4180, 1.3, 0], [4460, 0.93, 0.4], [3890, 1.13, 0.7]]; return (t) => P.reduce((s, [f, p, o], i) => { const u = ((t + o + c * 0.13) % p) / p; return s + (u < 0.42 ? Math.sin(TAU * f * t) * Math.max(0, Math.sin(TAU * 31 * t + i)) * Math.sin(Math.PI * u / 0.42) : 0) * 0.3; }, 0) + (r() * 2 - 1) * 0.004; }), 24000),
  'refletores': at((sr) => ring(sr, 4, 0.5, (c) => (t) => 0.5 * Math.sin(TAU * 120 * t) + 0.3 * Math.sin(TAU * 240 * t + c) + 0.16 * Math.sin(TAU * 480 * t) + 0.08 * Math.sin(TAU * 960 * t + c)), 16000),
  'locutor': V((sr) => horn(sr, patter(sr, 1151, 6, 138, 0))), 'propaganda': V((sr) => { const d = patter(sr, 1161, 6, 150, 0); for (const [t, f] of [[0, 1], [0.22, 1.26], [0.44, 1.5]]) mix(d, glass(sr, [[0, 523 * f, 1]], 0.16, 0.6)[0], Math.floor(t * sr), 0.4); return horn(sr, d); }),
  'radinho': V((sr) => am(sr, patter(sr, 1171, 11, 172, 1), 1173)),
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

export class World {
  constructor(engine, seed = 31) { this.e = engine; this.r = rng(seed); this.beds = new Map(); this.place = null; this.until = 0; this.loose = []; this.sky = { rain: 0, night: false, roof: null }; this.nextThunder = Infinity; this.last = {}; }

  /** Liga, ajusta ou desliga uma cama. Som que ainda não existe fica pedido e entra no próximo tick. */
  bed(key, name, level, lp = 0, bus = 'world') {
    const { e } = this, b = this.beds.get(key);
    if (b && b.name === name) { if (b.level !== level) { b.level = level; b.loop?.gain.setTargetAtTime(level, e.now, 0.8); } if (level > 0 || !b.loop) { if (level <= 0) this.beds.delete(key); return; } }
    if (b?.loop) { b.loop.gain.setTargetAtTime(0, e.now, 0.5); b.loop.stop(e.now + 3); }
    this.beds.delete(key);
    if (level > 0) this.beds.set(key, { name, level, lp, bus, loop: null });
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
    else if (c.type === 'day') { const p = Object.hasOwn(PLACES, c.what) ? PLACES[c.what] : null; if (!p || c.on === false) { if (!c.what || c.what === this.place) this.go(null); return; } this.go(c.what, 0.4 + 0.6 * near); this.until = e.now + 60; }
  }
  go(what, level = 1) {
    if (what === this.place) return;
    const old = PLACES[this.place], p = PLACES[what];
    if (old) old.beds.forEach((_, i) => this.bed('lugar' + i, '', 0));
    this.place = what; this.loose = [];
    if (p) this.e.hold('lugar', { club: 0.2 }, Infinity, { attack: 0.5, release: 1.2 }); else this.e.free('lugar');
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
  at(crowd, lights) { this.crowd = crowd; this.lights = lights; this.paint(); }
  boom() { const { e, r } = this; e.play('trovao-' + (1 + Math.floor(r() * 2)), { gain: 0.3 + r() * 0.2, bus: 'world', rate: 0.85 + r() * 0.3, pan: r() * 1.4 - 0.7, send: 0.2 }); }
  tick(until) {
    const { e, r } = this;
    for (const b of this.beds.values()) if (!b.loop) { b.loop = e.loop(b.name, { out: e.bus[b.bus], lp: b.lp }); if (b.loop) b.loop.gain.setTargetAtTime(b.level, e.now, 0.9); }
    if (this.nextThunder < e.now) { this.boom(); this.nextThunder = e.now + 14 + r() * 30; }
    if (this.place && e.now > this.until) this.go(null);
    for (const l of this.loose) if (l.next < until) { if (l.next > e.now - 1) e.play(l.names[Math.floor(r() * l.names.length)], { t: l.next, gain: l.v * (0.6 + r() * 0.6), bus: 'world', pan: r() * 1.6 - 0.8, rate: 0.95 + r() * 0.1, send: 0.12 }); l.next = Math.max(l.next, e.now) + l.every * (0.5 + r()); }
  }
}
