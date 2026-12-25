// Mesa: barramentos, reverberação, limitador, banco de sons e fila de tarefas no relógio do contexto.
// Recebe o contexto pronto; funciona igual em AudioContext e OfflineAudioContext.
import { rng, biquad, finish, clamp, lerp } from './dsp.js';
import { cook } from './recipes.js';

const MAX_VOICES = 44;
const CEILING = 0.74;                 // teto da curva de saída, com folga para o pico entre amostras
export const LOOKAHEAD = 0.28;

/** Resposta do estádio: tapas das arquibancadas e cauda difusa que escurece. size 0 (várzea) a 1 (arena). */
function impulse(ctx, size) {
  const sr = ctx.sampleRate, dur = lerp(0.5, 2.6, size), r = rng(77), out = [];
  for (let c = 0; c < 2; c++) {
    const d = new Float32Array(Math.ceil(sr * dur)), lp = biquad(sr, 'lp', 5000);
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      if ((i & 255) === 0) lp.set(lerp(5200, 900, clamp(t / (dur * 0.7))));
      d[i] = lp(r() * 2 - 1) * Math.exp(-t / (dur * 0.2)) * Math.min(1, t / 0.03) * 0.5;
    }
    for (const [t, g] of [[0.045, 0.7], [0.083, 0.5], [0.14, 0.55], [0.21, 0.4], [0.29, 0.3]]) {
      const at = Math.floor((t * lerp(0.6, 1.25, size) + c * 0.006 + r() * 0.004) * sr);
      for (let k = 0; k < 90 && at + k < d.length; k++) d[at + k] += (r() * 2 - 1) * g * Math.exp(-k / 28);
    }
    out.push(d);
  }
  finish(out, 0.6);
  let e = 0; for (const v of out[0]) e += v * v;
  const b = ctx.createBuffer(2, out[0].length, sr);
  out.forEach((d, c) => { for (let i = 0; i < d.length; i++) d[i] /= Math.sqrt(e); b.copyToChannel(d, c); });
  return b;
}

export class Engine {
  constructor(ctx) {
    this.ctx = ctx;
    this.quiet = () => false;           // true: toques pontuais são descartados (mudo, aba oculta)
    this.bank = new Map(); this.files = {}; this.pending = new Set();
    this.live = []; this.tasks = [];
    this.solo = null;                    // só na bancada: ouvir um barramento isolado, inclusive na reverberação
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    this.volume = gain(1, ctx.destination);
    // saída: compressor lento + curva que dobra suave e nunca passa do teto
    const shaper = ctx.createWaveShaper(), N = 4097, curve = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = Math.abs((i / (N - 1)) * 2 - 1) * 4, knee = 0.55;
      const y = x < knee ? x : knee + (CEILING - knee) * Math.tanh((x - knee) / (CEILING - knee));
      curve[i] = i < N / 2 ? -y : y;
    }
    shaper.curve = curve;
    shaper.oversample = '2x';              // segura também o pico entre amostras
    shaper.connect(this.volume);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.22;
    const makeup = gain(0.25 * 0.72, shaper);          // 0,25: a curva cobre ±4
    comp.connect(makeup);
    this.master = gain(1, comp);

    this.duck = gain(1, this.master);     // abaixa torcida e bateria enquanto o narrador fala
    // os rojões entram depois do compressor: furam a torcida em vez de abaixá-la
    this.bus = {
      crowd: gain(1, this.duck), drums: gain(0.5, this.duck),
      fx: gain(1, this.master), fire: gain(0.24, shaper), club: gain(0.3, this.master), ui: gain(1, this.master),
    };
    this.room = ctx.createConvolver();
    this.room.normalize = false;
    this.wet = gain(0.3, this.master);
    const thin = ctx.createBiquadFilter();        // eco sem o grave: não embola com os surdos
    thin.type = 'highpass'; thin.frequency.value = 190; thin.Q.value = 0.5;
    this.room.connect(thin); thin.connect(this.wet);
    this.crowdSend = gain(0.25, this.room); this.bus.crowd.connect(this.crowdSend);
    this.drumSend = gain(0.25, this.room); this.bus.drums.connect(this.drumSend);
    this.setRoom(0);
  }
  get now() { return this.ctx.currentTime; }

  setRoom(size) {
    if (this.roomSize === size) return;
    this.roomSize = size;
    this.room.buffer = impulse(this.ctx, size);
    this.wet.gain.value = lerp(0.12, 0.42, size);
  }

  /** Áudio gravado; se falhar, `files[name]` fica vazio e quem usa cai na síntese. */
  async load(name, url) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const bytes = await res.arrayBuffer();
      this.files[name] = await new Promise((ok, no) => { const p = this.ctx.decodeAudioData(bytes, ok, no); if (p && p.catch) p.catch(no); });
    } catch (err) {
      console.info(`Som "${name}" indisponível, uso a síntese:`, err && err.message);
    }
  }

  get(name) {
    if (this.files[name]) return this.files[name];
    let b = this.bank.get(name);
    if (b) return b;
    b = this.store(name, cook(name, this.ctx.sampleRate));
    return b;
  }
  store(name, made) {
    this.pending.delete(name);
    if (!made) return null;
    const b = this.ctx.createBuffer(made.channels.length, made.channels[0].length, made.rate);
    made.channels.forEach((d, i) => b.copyToChannel(d, i));
    this.bank.set(name, b);
    return b;
  }
  /** Pede sons para depois: no worker quando houver, senão tick() gera um por vez. */
  prepare(names) {
    for (const n of names) {
      if (this.bank.has(n) || this.pending.has(n)) continue;
      this.pending.add(n);
      if (this.worker) this.worker.postMessage({ name: n, sampleRate: this.ctx.sampleRate });
    }
  }
  /** Liga o worker. Se o navegador ou a página não deixar, a fila volta para o tick(). */
  useWorker(url) {
    try {
      const w = this.worker = new Worker(url, { type: 'module' });
      w.onmessage = ({ data }) => { if (!this.bank.has(data.name)) this.store(data.name, data.made); };
      w.onerror = (ev) => { ev.preventDefault?.(); this.worker = null; w.terminate(); };
    } catch { this.worker = null; }
  }

  panned(to, x) {
    const { ctx } = this;
    if (!ctx.createStereoPanner) return to;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(x, -1, 1);
    p.connect(to);
    return p;
  }

  /** Toca uma vez. opts: t, gain, rate, pan, out | bus, send (0..1), lp (Hz), offset, attack. */
  play(name, { t = 0, gain = 1, rate = 1, pan = 0, out = null, bus = 'fx', send = 0, lp = 0, offset = 0, attack = 0, limit = 0 } = {}) {
    if (this.quiet() || gain <= 0.0005) return null;
    const { ctx, now } = this;
    this.live = this.live.filter((v) => v.end > now);
    if (this.live.length >= MAX_VOICES || (limit && this.live.filter((v) => v.bus === bus).length >= limit)) return null;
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
    if (send && (!this.solo || this.solo === bus)) { s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(this.room); }
    src.start(at, offset);
    const voice = { bus, end: at + (buffer.duration - offset) / rate, g, src };
    voice.fade = (when, tau) => {
      g.gain.cancelScheduledValues(when); g.gain.setTargetAtTime(0, when, tau);
      try { src.stop(when + tau * 6); } catch { /* já parou */ }
    };
    src.onended = () => { g.disconnect(); if (s) s.disconnect(); if (tail !== dest) tail.disconnect(); };
    this.live.push(voice);
    return voice;
  }

  /** Laço contínuo; devolve { gain (AudioParam), filter, stop(t) }. */
  loop(name, { gain = 0, out, lp = 0, hp = 0, rate = 1, from = 0, length = 0 }) {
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
    src.start(this.now, from + Math.random() * 3 * (this.deterministic ? 0 : 1));
    src.onended = () => g.disconnect();
    return { gain: g.gain, filter, stop: (t = this.now) => { try { src.stop(t); } catch { /* já parou */ } } };
  }

  /** Tarefa no relógio do contexto, executada pelo tick(). */
  after(dt, fn, tag) { this.tasks.push({ at: this.now + dt, fn, tag }); }
  cancel(tag) { this.tasks = this.tasks.filter((x) => x.tag !== tag); }
  tick() {
    const { now } = this, due = this.tasks.filter((x) => x.at <= now);
    if (due.length) { this.tasks = this.tasks.filter((x) => x.at > now); due.forEach((x) => x.fn()); }
    if (this.worker) return;
    const [name] = this.pending;
    if (name) this.get(name);
  }
}
