// Ambiente do clube fora da partida: brisa, passarinhos daqui, um treino ao longe e o dia a dia das obras (contrato 9.11).
import { TAU, rng, gen, buf, biquad, mix, finish, loopify, clamp, lerp, smooth } from './dsp.js';
import { LIFE, PLACES, placeOf } from './life.js';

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

const LEVEL = 1.45;         // clube inteiro: entre -32 e -28 LUFS na visão geral
const CLOSE = 0.6;          // near a partir daqui é obra em foco
const CLUB_VOICES = 9;      // teto de sons do cotidiano ao mesmo tempo

/** Eco curto de sala azulejada, para as obras cobertas. */
function roomImpulse(ctx) {
  const sr = ctx.sampleRate, r = rng(91), D = 0.42, b = ctx.createBuffer(2, Math.ceil(sr * D), sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), lp = biquad(sr, 'lp', 4200);
    let e = 0;
    for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = lp(r() * 2 - 1) * Math.exp(-t / 0.085) * smooth(0.004, 0.012, t); e += d[i] * d[i]; }
    for (let i = 0; i < d.length; i++) d[i] /= Math.sqrt(e);
  }
  return b;
}

export class ClubAmbience {
  constructor(engine, seed = 5) {
    const e = this.e = engine;
    this.r = rng(seed);
    const { ctx } = e, node = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.gain = node(0, e.bus.club);
    this.outside = node(1, this.gain);        // brisa, pássaros e o treino ao longe: recua quando uma obra entra em foco
    this.far = ctx.createBiquadFilter();      // o que está longe perde o agudo
    this.far.type = 'lowpass'; this.far.frequency.value = 1500;
    this.far.connect(this.outside);
    this.life = node(1, this.gain);
    this.echo = ctx.createConvolver();
    this.echo.normalize = false; this.echo.buffer = roomImpulse(ctx);
    this.echo.connect(this.gain);
    this.echoIn = node(0, this.echo); this.life.connect(this.echoIn);
    this.wind = null;
    this.gain.gain.setTargetAtTime(LEVEL, e.now, 0.8);
    this.bird = e.now + 1.6; this.drill = e.now + 3;
    this.last = {}; this.turn = {}; this.playing = [];
    this.place = null; this.want = null; this.held = null; this.beds = [];
    this.seen = -9; this.hold = 2; this.id = null; this.realBall = -99;
    e.after(3, () => { if (!this.left) e.setRoom(0); }, 'club');      // o eco do estádio só sai depois que o som da partida acabou
  }
  names() {
    const life = Object.values(LIFE).flatMap((l) => (l.rare ? [...l.names, l.rare] : l.names));
    const beds = Object.values(PLACES).flatMap((p) => p.beds.map(([n]) => n));
    return [...new Set(['brisa', 'bem-te-vi', 'sabia-1', 'sabia-2', 'toque', 'apito-curto', 'grito-vai', 'grito-o', ...life, ...beds])];
  }

  // ---------- cotidiano ----------
  cue(c) {
    if (this.left || !c || c.type !== 'life') return;
    if (c.sound === 'place') { this.enter(c); return; }
    const kind = Object.hasOwn(LIFE, c.sound) ? LIFE[c.sound] : null, { e, r } = this, now = e.now;
    if (!kind || e.quiet()) return;
    const near = clamp(Number(c.near) || 0);
    if (kind.close && near < CLOSE) return;
    if (near >= CLOSE) this.look(c, now); else if (c.id != null && c.id === this.id && this.want && !this.held) this.want = null;       // a mesma obra voltou a soar longe: a folha fechou
    const gap = kind.gap * lerp(2.6, 1, near) * (0.85 + r() * 0.4), was = this.last[c.sound];
    if (was != null && now - was < gap) return;
    this.playing = this.playing.filter((v) => v.end > now);
    if (this.playing.length >= CLUB_VOICES) return;
    let name = kind.names[0];
    if (kind.rare && r() < 0.16) name = kind.rare;
    else if (kind.names.length > 1) {                          // nunca o mesmo duas vezes seguidas
      const n = kind.names.length, i = this.turn[c.sound] == null ? Math.floor(r() * n) : (this.turn[c.sound] + 1 + Math.floor(r() * (n - 1))) % n;
      this.turn[c.sound] = i; name = kind.names[i];
    }
    if (!e.ready(name)) { e.prepare([name]); return; }
    this.last[c.sound] = now;
    if (c.sound === 'kick') this.realBall = now;
    const back = this.want && near < CLOSE ? 0.35 : 1;         // com uma obra em foco, o resto recua
    const v = e.play(name, {
      gain: kind.v * lerp(0.32, 1, near ** 1.3) * back * (0.75 + r() * 0.4), rate: 1 + (r() - 0.5) * 2 * kind.vary,
      pan: (r() * 2 - 1) * lerp(0.75, 0.3, near), lp: near > 0.95 ? 0 : 1300 * (12 ** near) * (0.85 + r() * 0.3),
      out: this.life, bus: 'club', send: 0.16 * (1 - near),
    });
    if (v) this.playing.push(v);
  }
  /** Uma obra está de perto: aprende o ritmo dos cues dela para não trocar de cama entre um e outro. */
  look(c, now) {
    const since = now - this.seen;
    if (c.id === this.id && since < 6) this.hold = clamp(Math.max(this.hold * 0.98, since * 1.4), 2, 5); else this.hold = 2;
    this.id = c.id; this.seen = now;
    if (c.sound === 'hammer') this.site = now;
    // martelo manda na obra enquanto durar, mesmo com outros sons do prédio no meio
    this.want = this.want === 'site' && now - this.site < 5 ? 'site' : this.held || placeOf(c.id, c.sound);
  }
  /** A interface abriu ou fechou uma obra: a cama fica enquanto ela estiver aberta, mesmo que ninguém faça barulho ali. */
  enter(c) {
    const on = Number(c.near) >= CLOSE, inside = on ? placeOf(c.id) : null;
    // canteiro soa como canteiro; prédio que ainda não existe é só terreno ao ar livre
    this.held = !on ? null : c.site ? 'site' : c.open === false && PLACES[inside].outside < 0.2 ? 'field' : inside;
    this.want = this.held; this.id = on ? c.id : null; this.seen = this.e.now;
  }
  settle(now) {
    if (this.want && this.want !== this.held && now - this.seen > this.hold) this.want = this.held;
    if (this.want === this.place) return;
    const { e } = this, p = this.want && PLACES[this.want];
    if (p && !p.beds.every(([n]) => e.ready(n))) { e.prepare(p.beds.map(([n]) => n)); return; }
    for (const b of this.beds) { b.gain.cancelScheduledValues(now); b.gain.setTargetAtTime(0, now, 0.45); b.stop(now + 3); }
    this.beds = [];
    this.place = this.want;
    if (p) for (const [name, level, lp, rate] of p.beds) {
      const b = e.loop(name, { out: this.gain, lp, rate });
      if (b) { b.gain.setTargetAtTime(level, now, 0.4); this.beds.push(b); }
    }
    this.outside.gain.setTargetAtTime(p ? p.outside : 1, now, p ? 0.4 : 0.8);
    this.echoIn.gain.setTargetAtTime(p ? p.echo : 0, now, 0.3);
  }

  tick(until) {
    const { e, r } = this;
    if (this.left) return;
    if (!this.wind && e.ready('brisa')) {
      this.wind = e.loop('brisa', { gain: 0, out: this.outside });
      if (this.wind) this.wind.gain.setTargetAtTime(0.24, e.now, 0.5);
    }
    this.settle(e.now);
    if (this.bird < e.now - 1) this.bird = this.drill = e.now + 1;
    if (this.bird < until) {
      const k = r(), name = k < 0.42 ? 'bem-te-vi' : k < 0.72 ? 'sabia-1' : 'sabia-2', pan = r() * 1.6 - 0.8, rate = 0.96 + r() * 0.08, g = 0.05 + r() * 0.05;
      const send = 0.25 * (this.place ? PLACES[this.place].outside : 1);
      if (e.ready(name)) {
        e.play(name, { t: this.bird, gain: g, pan, rate, out: this.outside, send });
        if (name === 'bem-te-vi' && r() < 0.6) e.play(name, { t: this.bird + 1.9 + r(), gain: g * 0.45, pan: -pan, rate: rate * 1.03, out: this.outside, send });   // outro responde
      }
      this.bird += 5 + r() * 9;
    }
    if (this.drill < until) {
      // treino inventado: só enquanto a maquete não manda o de verdade
      const k = r(), pan = r() * 0.8 - 0.4, name = k < 0.8 ? 'toque' : k < 0.9 ? 'apito-curto' : r() < 0.5 ? 'grito-vai' : 'grito-o';
      if (e.now - this.realBall > 15 && !this.place && e.ready(name)) {
        if (k < 0.8) for (let i = 0, t = this.drill; i < 2 + r() * 4; i++, t += 0.7 + r() * 0.8) e.play(name, { t, gain: 0.1 + r() * 0.08, pan, out: this.far });
        else e.play(name, { t: this.drill, gain: k < 0.9 ? 0.03 : 0.07, pan, out: this.far });
      }
      this.drill += 4 + r() * 6;
    }
  }
  leave(fade = 0.5) {
    if (this.left) return;
    this.left = true;
    const { e } = this, end = e.now + fade * 2;
    e.cancel('club');
    this.gain.gain.cancelScheduledValues(e.now);
    this.gain.gain.setTargetAtTime(0, e.now, fade / 3);
    if (this.wind) this.wind.stop(end);
    this.beds.forEach((b) => b.stop(end));
    this.playing.forEach((v) => v.fade(e.now, fade / 3));
    e.after(fade * 2 + 0.5, () => { for (const n of [this.gain, this.outside, this.far, this.life, this.echo, this.echoIn]) n.disconnect(); });
  }
}
