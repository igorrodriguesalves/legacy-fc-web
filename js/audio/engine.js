// Mesa: canais por grupo, abaixamento por prioridade, reverberação, equalização de saída, limitador e fila de
// tarefas no relógio do contexto. Funciona igual em AudioContext e OfflineAudioContext.
//
//   torcida, bateria, bola, clube, voz ─► canal ─► compressor da cena ─┐
//   rojões ─────────────────────────────► canal ───────────────────────┤
//   interface, recompensa ──────────────► canal ─► frente (sobe com o barulho) ┼─► saída (EQ) ─► limitador ─► curva ─► volume
//   vinheta, música ────────────────────► canal ───────────────────────┘
// canal = volume da cena ─► abaixamento ─► volume do grupo escolhido em Ajustes
import { rng, biquad, finish, clamp, lerp } from './dsp.js';
import { Bank } from './bank.js';

const MAX_VOICES = 44, FEW_VOICES = 24;       // a segunda, em aparelho que pediu qualidade baixa
const CEILING = 0.8;                  // teto da curva de saída, com folga para o pico entre amostras
const LIMIT = -5;                     // dB em que o limitador começa a segurar

/** Canal → grupo de volume (Ajustes) e ponto da mesa em que entra. */
const CHANNELS = {
  crowd: ['crowd', 'scene', 1], drums: ['drums', 'scene', 0.5], fx: ['fx', 'scene', 1], voice: ['fx', 'scene', 1], club: ['fx', 'scene', 0.42], world: ['fx', 'scene', 0.6], fire: ['fx', 'post', 0.96], field: ['fx', 'post', 1], close: ['fx', 'post', 1],
  ui: ['ui', 'fore', 1], prize: ['ui', 'fore', 1], sting: ['ui', 'post', 1], music: ['music', 'post', 1],
};
const FRONT = new Set(['ui', 'prize', 'sting', 'close']);      // nunca é cortado por falta de voz livre

/** Resposta do estádio: tapas das arquibancadas e cauda difusa que escurece. size 0 (várzea) a 1 (arena). empty: concreto vazio, sem gente para absorver. */
function impulse(ctx, size, empty) {
  const sr = ctx.sampleRate, dur = lerp(0.5, 2.6, size) * (empty ? 1.5 : 1), r = rng(77), out = [];
  for (let c = 0; c < 2; c++) {
    const d = new Float32Array(Math.ceil(sr * dur)), lp = biquad(sr, 'lp', 5000);
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      if ((i & 255) === 0) lp.set(lerp(empty ? 7500 : 5200, empty ? 1700 : 900, clamp(t / (dur * 0.7))));
      d[i] = lp(r() * 2 - 1) * Math.exp(-t / (dur * (empty ? 0.24 : 0.2))) * Math.min(1, t / 0.03) * 0.5;
    }
    for (const [t, g] of [[0.045, 0.7], [0.083, 0.5], [0.14, 0.55], [0.21, 0.4], [0.29, 0.3]]) {
      const at = Math.floor((t * lerp(0.6, 1.25, size) + c * 0.006 + r() * 0.004) * sr);
      for (let k = 0; k < 90 && at + k < d.length; k++) d[at + k] += (r() * 2 - 1) * g * (empty ? 1.7 : 1) * Math.exp(-k / 28);
    }
    out.push(d);
  }
  finish(out, 0.6);
  let e = 0; for (const v of out[0]) e += v * v;
  const b = ctx.createBuffer(2, out[0].length, sr);
  out.forEach((d, c) => { for (let i = 0; i < d.length; i++) d[i] /= Math.sqrt(e); b.copyToChannel(d, c); });
  return b;
}

/** O DynamicsCompressor devolve volume por conta própria (Web Audio, makeup gain): isto desfaz, para o limitador só limitar. */
const undoMakeup = (threshold, ratio) => 10 ** ((0.6 * (threshold - threshold / ratio)) / 20);

export class Engine {
  constructor(ctx, { bank = new Bank(), lazy = false } = {}) {
    this.ctx = ctx; this.bank = bank;
    this.lazy = lazy;                   // true: som que ainda não foi gerado é pulado (e pedido), nunca trava a página
    this.quiet = () => false;           // true: toques pontuais são descartados (mudo, aba oculta)
    this.tapes = null;                  // tapes.js: gravações do manifesto, quando houver
    this.maxVoices = MAX_VOICES; this.light = false;
    this.live = []; this.tasks = []; this.holds = new Map();
    this.front = null;                   // front.js: interface, recompensas e vinhetas (quem monta a mesa liga)
    this.solo = null;                    // só na bancada: ouvir um canal isolado, inclusive na reverberação
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const filter = (type, f, q, g, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = g; if (to) n.connect(to); return n; };

    // ---------- saída ----------
    this.volume = gain(1, ctx.destination);
    // última defesa: curva que dobra suave e nunca passa do teto
    const shaper = ctx.createWaveShaper(), N = 4097, curve = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = Math.abs((i / (N - 1)) * 2 - 1) * 4, knee = 0.6;
      const y = x < knee ? x : knee + (CEILING - knee) * Math.tanh((x - knee) / (CEILING - knee));
      curve[i] = i < N / 2 ? -y : y;
    }
    shaper.curve = curve;
    shaper.oversample = '2x';              // segura também o pico entre amostras
    shaper.connect(this.volume);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMIT; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.11;
    limiter.connect(gain(0.25 * undoMakeup(LIMIT, 20), shaper));          // 0,25: a curva cobre ±4
    // equalização para onde se ouve: dois passa-altas, presença e ar
    this.trim = gain(1, limiter);
    this.eq = { air: filter('highshelf', 6500, 0.7, 0, this.trim) };
    this.eq.presence = filter('peaking', 2400, 0.7, 0, this.eq.air);
    this.eq.cut2 = filter('highpass', 30, 1.31, 0, this.eq.presence);
    this.eq.cut1 = filter('highpass', 30, 0.54, 0, this.eq.cut2);
    this.post = gain(1, this.eq.cut1);
    // o alto-falante do celular não toca o grave do surdo: gera os harmônicos dele, e o ouvido completa a nota
    const ghost = ctx.createWaveShaper(), gc = new Float32Array(1025);
    for (let i = 0; i < gc.length; i++) { const x = (i / 512 - 1) * 3; gc[i] = Math.tanh(x + 0.7) - Math.tanh(0.7) - x * 0.2; }
    ghost.curve = gc;
    this.ghost = gain(0, this.post);
    ghost.connect(filter('highpass', 170, 0.6, 0, filter('lowpass', 900, 0.6, 0, this.ghost)));
    this.sub = filter('lowpass', 150, 0.6, 0, ghost);

    // ---------- cena ----------
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.22;
    comp.connect(gain(0.72, this.post));
    this.scene = gain(1, comp);
    this.fore = gain(1, this.post);       // interface e vinhetas passam por fora do compressor: a torcida não as engole
    this.room = ctx.createConvolver();
    this.room.normalize = false;

    this.channels = {}; this.bus = {};
    for (const [name, [group, to, base]] of Object.entries(CHANNELS)) {
      const vol = gain(1, this[to]), duck = gain(1, vol);
      this.channels[name] = { group, vol, duck, send: gain(1, this.room), in: gain(base, duck) };
      this.bus[name] = this.channels[name].in;
    }
    for (const n of ['drums', 'fire', 'music']) this.channels[n].vol.connect(this.sub);
    this.wetDuck = gain(1, this.scene);
    this.wet = gain(0.3, this.wetDuck);
    this.room.connect(filter('highpass', 190, 0.5, 0, this.wet));        // eco sem o grave: não embola com os surdos
    this.crowdSend = gain(0.25, this.room); this.channels.crowd.vol.connect(this.crowdSend);
    this.drumSend = gain(0.25, this.room); this.channels.drums.vol.connect(this.drumSend);
    this.setRoom(0);
    this.setOutput('speaker', 0);
  }
  get now() { return this.ctx.currentTime; }

  /** Volume de cada grupo: { crowd, fx, ui, music }, 0 a 1. Em 0,8 a mixagem está como foi desenhada. */
  setMix(mix, tau = 0.03) {
    const t = this.now;
    this.mix = { ...this.mix, ...mix };
    for (const { group, vol, send } of Object.values(this.channels)) {
      const v = clamp(this.mix[group] ?? 0.8), g = (v / 0.8) ** 1.6;
      for (const p of [vol.gain, send.gain]) if (tau) p.setTargetAtTime(g, t, tau); else p.value = g;
    }
  }
  /** Onde se ouve. 'speaker': alto-falante do aparelho. 'phones': fone ou caixa de som, com o grave de volta e menos volume. */
  setOutput(kind, tau = 0.05) {
    const small = kind !== 'phones', { eq } = this;
    this.output = small ? 'speaker' : 'phones';
    for (const [p, v] of [[eq.cut1.frequency, small ? 105 : 28], [eq.cut2.frequency, small ? 105 : 28], [eq.presence.gain, small ? 2 : 0], [eq.air.gain, small ? 0 : -1.5], [this.trim.gain, small ? 0.85 : 0.6], [this.ghost.gain, small ? 0.5 : 0]]) {
      if (tau) p.setTargetAtTime(v, this.now, tau); else p.value = v;
    }
  }
  /** Quanto a interface precisa subir para aparecer por cima do lugar (1 no clube, até 2 numa arena cheia). */
  setFront(v) { this.fore.gain.setTargetAtTime(v, this.now, 0.4); }

  // ---------- prioridade ----------
  /**
   * Abaixa canais enquanto algo mais importante toca. depth: { canal: 0 a 1 }; time em segundos (Infinity até free).
   * Pedidos se somam pelo mais fundo; quando o último acaba, o canal volta devagar.
   */
  hold(id, depth, time = Infinity, { at = this.now, attack = 0.05, release = 0.5 } = {}) {
    this.holds.set(id, { depth, from: at, until: at + time, attack, release });
    this.balance();
  }
  free(id) { if (this.holds.delete(id)) this.balance(); }
  balance() {
    const t = this.now, now = [];
    for (const [id, h] of this.holds) { if (h.until <= t) { this.holds.delete(id); this.lastRelease = h.release; } else if (h.from <= t + 0.07) now.push(h); }
    for (const [name, c] of Object.entries(this.channels)) {
      let goal = 1, attack = 0.05;
      for (const h of now) { const d = h.depth[name] ?? 1; if (d < goal) { goal = d; attack = h.attack; } }
      if (goal === (c.goal ?? 1)) continue;
      const down = goal < (c.goal ?? 1), tau = (down ? attack : this.lastRelease || 0.5) / 2.3;
      c.goal = goal;
      c.duck.gain.cancelScheduledValues(t); c.duck.gain.setTargetAtTime(goal, t, tau);
      if (name === 'crowd') { this.wetDuck.gain.cancelScheduledValues(t); this.wetDuck.gain.setTargetAtTime(goal, t, tau); }
    }
  }

  /** Aparelho fraco: menos vozes e eco mais curto, que é a conta mais cara da mesa. */
  setLight(on) { this.light = !!on; this.maxVoices = on ? FEW_VOICES : MAX_VOICES; }
  setRoom(size, empty = false) {
    if (this.light) size *= 0.35;
    const key = size + (empty ? 'v' : '');
    if (this.roomSize === key) return;
    this.roomSize = key;
    this.room.buffer = impulse(this.ctx, size, empty);
    this.wet.gain.value = lerp(0.12, 0.42, size) * (empty ? 1.5 : 1);
  }

  get(name) {
    const b = this.tapes?.get(name) || this.bank.buffer(name, this.ctx, !this.lazy);
    if (!b && this.lazy) this.bank.want([name]);
    return b;
  }
  /** Há gravação no lugar deste som? */
  taped(name) { return !!this.tapes && this.tapes.has(name); }
  loudOf(name) { return this.taped(name) ? this.tapes.loud(name) : this.bank.loud[name]; }
  /** Já dá para tocar? */
  ready(name) { return this.taped(name) || this.bank.ready(name); }
  /** Pede sons para depois. Quem pede por último passa na frente: entrou na partida, a partida não espera o clube. */
  prepare(names, later = false) { if (this.lazy) this.bank.want(names.filter((n) => !this.taped(n)), later); }

  panned(to, x) {
    const { ctx } = this;
    if (!ctx.createStereoPanner) return to;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(x, -1, 1);
    p.connect(to);
    return p;
  }

  /** Toca uma vez. opts: t, gain, rate, pan, out | bus, send (0..1), lp (Hz), offset, attack, limit (vozes no canal). */
  play(name, { t = 0, gain = 1, rate = 1, pan = 0, out = null, bus = 'fx', send = 0, lp = 0, offset = 0, attack = 0, limit = 0 } = {}) {
    if (this.quiet() || gain <= 0.0005) return null;
    const { ctx, now } = this;
    this.live = this.live.filter((v) => v.end > now);
    if (limit && this.live.filter((v) => v.bus === bus).length >= limit) return null;
    if (this.live.length >= this.maxVoices) {
      if (!FRONT.has(bus)) return null;
      const old = this.live.find((v) => !FRONT.has(v.bus) && v.at < now);      // a interface toma o lugar da voz mais velha do fundo
      if (old) old.fade(now, 0.02);
    }
    const buffer = this.get(name);
    if (!buffer) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain(), at = Math.max(t, now);
    src.buffer = buffer; src.playbackRate.value = rate;
    g.gain.value = gain;
    if (attack) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + attack); }
    let head = src;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; head.connect(f); head = f; }
    head.connect(g);
    const dest = out || this.bus[bus], tail = pan ? this.panned(dest, pan) : dest;
    if (pan && tail !== dest) g.connect(tail); else g.connect(dest);
    let s = null;
    if (send && (!this.solo || this.solo === bus)) { s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(this.channels[bus].send); }
    src.start(at, offset);
    const voice = { bus, at, end: at + (buffer.duration - offset) / rate, g, src };
    voice.fade = (when, tau) => {
      g.gain.cancelScheduledValues(when); g.gain.setTargetAtTime(0, when, tau);
      try { src.stop(when + tau * 6); } catch { /* já parou */ }
      voice.end = Math.min(voice.end, when + tau * 6);
    };
    src.onended = () => { g.disconnect(); if (s) s.disconnect(); if (tail !== dest) tail.disconnect(); };
    this.live.push(voice);
    return voice;
  }

  /** Laço contínuo; at: começa exatamente nesse instante, do início (bateria). Devolve { gain (AudioParam), filter, stop(t) }, ou null se o som ainda não existe. */
  loop(name, { gain = 0, out, lp = 0, hp = 0, rate = 1, from = 0, length = 0, at = null }) {
    const { ctx } = this, buffer = this.get(name);
    if (!buffer) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffer; src.loop = true; src.playbackRate.value = rate;
    if (length) { src.loopStart = from; src.loopEnd = from + length; }
    g.gain.value = gain;
    let head = src, filter = null;
    for (const [type, f] of [['highpass', hp], ['lowpass', lp]]) {
      if (!f) continue;
      const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.5;
      head.connect(n); head = n;
      if (type === 'lowpass') filter = n;
    }
    head.connect(g); g.connect(out);
    if (at != null) src.start(Math.max(at, this.now)); else src.start(this.now, from + Math.random() * 3 * (this.deterministic ? 0 : 1));
    src.onended = () => g.disconnect();
    return { gain: g.gain, rate: src.playbackRate, filter, stop: (t = this.now) => { try { src.stop(t); } catch { /* já parou */ } } };
  }

  /** Tarefa no relógio do contexto, executada pelo tick(). */
  after(dt, fn, tag) { this.tasks.push({ at: this.now + dt, fn, tag }); }
  cancel(tag) { this.tasks = this.tasks.filter((x) => x.tag !== tag); }
  tick() {
    const { now } = this, due = this.tasks.filter((x) => x.at <= now);
    if (due.length) { this.tasks = this.tasks.filter((x) => x.at > now); due.forEach((x) => x.fn()); }
    if (this.holds.size) this.balance();
    if (this.lazy) this.bank.idle();
  }
}
