// O som do estádio: torcida, reações, batucada, fogos e jogo, regidos pelos cues da cena (contrato 9.5).
import { rng, clamp, lerp } from './dsp.js';
import { Bateria, HALF, BEAT } from './drums.js';
import { LOOKAHEAD } from './engine.js';

export const LOOP = { from: 0.25, length: 600474 / 44100 };   // período exato do laço em assets/audio/torcida-laco.mp3

export class MatchSound {
  constructor(engine, { isHome = true, attendance = 0, capacity = 0, stadiumLevel = 0 } = {}, seed = 11) {
    const e = this.e = engine;
    this.r = rng(seed);
    this.isHome = isHome;
    this.people = Math.max(0, attendance || 0);
    this.size = this.people < 1 ? 0 : clamp(Math.log10(this.people / 40) / 3.176);     // 40 pessoas = 0; 60 mil = 1
    this.few = this.people < 400;                                                       // dá para contar as vozes
    this.full = capacity ? clamp(this.people / capacity) : 0.7;
    this.wall = clamp(stadiumLevel / 5);                                                // quanto o estádio devolve de som
    this.pace = 1;
    this.heat = 0.25; this.danger = 0; this.hush = 1; this.hushUntil = 0; this.party = 0;
    this.closed = false; this.sceneFire = false; this.last = {};
    e.setRoom(this.wall);
    e.crowdSend.gain.value = lerp(0.05, 0.4, this.wall);
    e.drumSend.gain.value = lerp(0.08, 0.42, this.wall);
    e.bus.drums.gain.value = lerp(0.22, 0.27, this.size);

    this.out = e.ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(e.bus.crowd);
    this.out.gain.setTargetAtTime(1, e.now, 0.5);
    this.beds = [];
    if (this.people > 0) this.buildBed();
    this.band = new Bateria(e, this.people);
    if (this.people > 0) e.after(0.9, () => { if (this.band.mode === 'off' && !this.stopped) this.band.start(e.now); }, 'match');
    this.nextLoose = e.now + 1.5; this.nextClap = e.now + 14; this.clapLeft = 0;
    e.prepare(this.names());
  }

  names() {
    const s = this.few ? '-pouca' : '';
    return [...this.band.names(), 'apito-longo', 'apito-curto', 'apito-medio', 'toque', 'chute', 'cabecada', 'quique', 'luva', 'dividida', 'trave', 'rede',
      'rojao-1', 'rojao-2', 'rojao-3', 'bomba-1', 'rojao-sobe-1', 'rojao-sobe-2', 'sinalizador',
      this.few ? 'gol-pouca' : 'gol-coro', 'uuh' + s, 'vaia' + s, 'aplauso' + s, 'palma' + s, 'assobios' + s, 'gol-pouca', 'aplauso-pouca', 'palmas-soltas', 'grito-vai', 'grito-e', 'grito-o'];
  }

  // ---------- cama ----------
  buildBed() {
    const { e, size } = this;
    const add = (name, opts, level) => { const l = e.loop(name, { ...opts, out: this.out }); if (l) this.beds.push({ ...l, level }); };
    // gravação real em laço: some na várzea, manda na arena
    if (e.files.laco) add('laco', { lp: 900, hp: 120, ...LOOP }, (x) => lerp(0.03, 0.27, size ** 1.05) * (0.55 + 1.25 * x));
    else add('burburinho', { lp: 900, rate: 0.8 }, (x) => 0.2 * size * (0.5 + 1.4 * x));       // sem arquivo: multidão sintetizada
    // conversa: perto e seca com pouca gente, um tapete com muita
    if (this.few) add('burburinho-perto', {}, (x) => lerp(0.12, 0.21, this.people / 400) * (0.75 + 0.5 * x));
    else {
      add('burburinho', { rate: 1 }, (x) => lerp(0.24, 0.045, size) * (0.8 + 0.5 * x));
      add('burburinho', { rate: 0.89, from: 3 }, (x) => lerp(0.18, 0.045, size) * (0.8 + 0.5 * x));
    }
  }
  paintBed() {
    const { e } = this, t = e.now, x = clamp(this.danger * 0.85 + this.heat * 0.3 + this.party * 0.3);
    if (t < this.hushUntil) { /* segura o silêncio */ } else this.hush += (1 - this.hush) * 0.02;
    const key = Math.round(x * 40) + ':' + Math.round(this.hush * 40);
    if (key === this.bedKey) return;
    this.bedKey = key;
    for (const b of this.beds) {
      b.gain.setTargetAtTime(b.level(x) * this.hush * lerp(0.7, 1, this.full), t, this.hush < 0.5 ? 0.07 : 0.35);
      if (b.filter) b.filter.frequency.setTargetAtTime(lerp(1100, 6500, x ** 1.3), t, 0.4);
    }
  }

  tick() {
    const { e } = this, now = e.now, dt = clamp(now - (this.prev ?? now), 0, 0.5);
    this.prev = now;
    if (this.closed) return;
    this.danger *= Math.exp(-dt * Math.sqrt(this.pace) / 3.2);
    this.party *= Math.exp(-dt / 9);
    this.heat += (0.28 - this.heat) * dt / 25;
    this.paintBed();
    this.band.heat = clamp(this.heat + this.danger * 0.35 + this.party);
    this.band.tick(now + LOOKAHEAD);
    if (this.people > 0 && !this.stopped) this.looseSounds(now + LOOKAHEAD);
  }

  /** Palmas esparsas, um grito aqui e outro ali; e de vez em quando a arquibancada puxa o ritmo. */
  looseSounds(until) {
    const { e, r } = this;
    if (this.nextLoose < e.now - 1) this.nextLoose = e.now + 1;
    if (this.nextLoose < until) {
      const k = r(), near = lerp(0.2, 0.08, this.size), pan = r() * 1.6 - 0.8;
      if (this.hush > 0.6) {
        if (k < 0.4) this.crowd('palmas-soltas', { t: this.nextLoose, gain: near * 0.95, pan });
        else this.crowd(['grito-vai', 'grito-e', 'grito-o'][Math.floor(r() * 3)], { t: this.nextLoose, gain: near * (0.5 + r() * 0.5), pan, rate: 0.92 + r() * 0.2 });
      }
      this.nextLoose += lerp(3.2, 5.5, this.size) * (0.5 + r());
    }
    if (this.band.mode !== 'full') { this.nextClap = Math.max(this.nextClap, e.now + 6); return; }
    if (this.nextClap < until && !this.clapLeft) { this.clapLeft = this.few ? 4 : 8; this.clapAt = this.band.next; this.nextClap = e.now + 26 + r() * 14; }
    while (this.clapLeft && this.clapAt < until) {       // palma nos tempos fortes, presa ao relógio da bateria
      for (const b of this.clapLeft % 2 ? [0, 0.5, 1] : [0, 1]) this.crowd('palma' + (this.few ? '-pouca' : ''), { t: this.clapAt + b * BEAT, gain: lerp(0.2, 0.3, this.size) });
      this.clapAt += HALF; this.clapLeft--;
    }
  }
  crowd(name, opts) { return this.e.play(name, { out: this.out, bus: 'crowd', ...opts }); }
  group(name, opts) { return this.crowd(name + (this.few ? '-pouca' : ''), opts); }

  // ---------- fogos ----------
  burst(x, size, t = 0, level = 1) {
    const { e, r } = this, big = size === true || size === 'big' || size === 'large' || size === 'grande' || (typeof size === 'number' && size >= 0.8);
    const s = typeof size === 'number' ? clamp(size) : big ? 1 : 0.5;
    const far = lerp(0.8, 0.75, this.size);
    e.play(big ? 'bomba-1' : 'rojao-' + (1 + Math.floor(r() * 3)), { t, gain: (big ? 1.05 : lerp(0.5, 0.78, s)) * far * level, rate: 0.93 + r() * 0.14, pan: clamp(x ?? r() * 1.4 - 0.7, -1, 1) * 0.85, bus: 'fire', send: lerp(0.25, 0.7, this.wall), limit: 16 });
  }
  launch(x, t = 0) {
    this.e.play('rojao-sobe-' + (1 + Math.floor(this.r() * 2)), { t, gain: 0.15, rate: 0.9 + this.r() * 0.25, pan: clamp(x ?? 0, -1, 1) * 0.85, bus: 'fire', send: 0.2, limit: 5 });
  }
  /** Foguete 12 por 1: doze tiros correndo e a bomba no fim. Agendado por partes, no relógio do contexto. */
  rockets(x = -0.4, shots = 12, level = 1) {
    const { e } = this;
    this.launch(x, e.now + 0.02);
    let dt = 0.75;
    for (let i = 0; i < shots; i++) {
      const at = dt;
      e.after(at, () => this.burst(x + (this.r() - 0.5) * 0.3, 0.35 + this.r() * 0.3, e.now + 0.03, level), 'fire');
      dt += (0.17 - 0.05 * (i / shots)) * (0.75 + this.r() * 0.5);
    }
    e.after(dt + 0.42, () => this.burst(x, 1, e.now + 0.03, level), 'fire');
  }
  /** Se a cena não soltar fogos em 1,5 s, solta daqui. */
  fireSoon(shots, both, level = 1) {
    if (this.sceneFire) return;
    this.e.after(1.5, () => { this.rockets(this.r() < 0.5 ? -0.5 : 0.5, shots, level); }, 'fallback');
    if (both) this.e.after(3.3, () => this.rockets(0.6, shots), 'fallback');
  }

  // ---------- cues ----------
  recent(key, dt) {                       // evita o mesmo som duas vezes no mesmo lance
    const { now } = this.e, was = this.last[key];
    if (was != null && now - was < dt) return true;
    this.last[key] = now;
    return false;
  }
  cue(c) {
    if (this.closed || !c) return;
    const { e } = this, x = clamp(Number(c.x) || 0, -1, 1), pan = x * 0.8;
    const pw = clamp(c.power ?? 0.4);
    switch (c.type) {
      case 'kick': {
        if (this.recent('kick', 0.05)) return;
        const hard = pw > 0.62;
        e.play(hard ? 'chute' : 'toque', { gain: hard ? lerp(0.32, 0.62, (pw - 0.62) / 0.38) : lerp(0.1, 0.36, pw / 0.62), rate: 0.94 + this.r() * 0.12, pan, send: 0.12 + 0.2 * this.wall });
        return;
      }
      case 'header': e.play('cabecada', { gain: 0.36, pan, send: 0.2 }); return;
      case 'tackle': if (!this.recent('tackle', 0.15)) e.play('dividida', { gain: 0.38, pan, send: 0.15 }); return;
      case 'bounce': if (!this.recent('bounce', 0.08)) e.play('quique', { gain: lerp(0.1, 0.24, c.power ?? 0.5), pan, rate: 0.95 + this.r() * 0.1 }); return;
      case 'save': e.play('luva', { gain: 0.5, pan, send: 0.25 }); return;
      case 'post': e.play('trave', { gain: 0.5, pan, send: 0.4 }); return;
      case 'net': e.play('rede', { gain: 0.4, pan, send: 0.1 }); return;
      case 'whistle': this.whistle(c.kind); return;
      case 'attack': {
        const d = clamp(c.danger ?? 0.5) * (c.side === 'home' ? 1 : 0.6);
        this.danger = Math.max(this.danger, d); this.heat = clamp(this.heat + d * 0.05);
        return;
      }
      case 'goal': if (!this.recent('goal' + c.side, 2.5)) this.goal(c.side); return;
      case 'near': if (!this.recent('near', 1.2)) this.near(c); return;
      case 'foul': case 'card': this.complain(c); return;
      case 'entrance': if (!this.recent('entrance', 5)) this.entrance(); return;
      case 'halftime': if (!this.recent('halftime', 5)) this.half(); return;
      case 'fulltime': if (!this.recent('fulltime', 5)) this.end(c.winner); return;
      case 'replay': this.replay(!!c.on); return;
      case 'firework-launch': this.heardFire(); if (!this.recent('launch', 0.22)) this.launch(x); return;      // 12 varas juntas: basta ouvir algumas
      case 'firework-burst': this.heardFire(); this.burst(x, c.size); return;
      case 'flare': if (!this.recent('flare', 0.3)) e.play('sinalizador', { gain: 0.1, pan }); return;
      case 'confetti': if (!this.recent('confetti', 2)) e.play('sinalizador', { gain: 0.03, rate: 1.5 }); return;
      default:
    }
  }
  heardFire() { this.sceneFire = true; this.e.cancel('fallback'); }

  whistle(kind) {
    if (this.recent('whistle' + kind, 1)) return;
    const { e } = this, t = e.now + 0.01, opts = { gain: 0.24, send: 0.2 + 0.3 * this.wall };
    if (kind === 'start') {
      e.play('apito-longo', { ...opts, t });
      e.cancel('mood');
      this.stopped = false;
      this.hush = Math.max(this.hush, 0.8); this.hushUntil = 0;
      if (this.band.mode === 'break') this.band.explode(); else if (this.band.mode !== 'full') this.band.start(t + 1);
      this.heat = Math.max(this.heat, 0.4);
    } else if (kind === 'half') { e.play('apito-longo', { ...opts, t }); e.play('apito-longo', { ...opts, t: t + 1.35 }); }
    else if (kind === 'end') { e.play('apito-medio', { ...opts, t }); e.play('apito-medio', { ...opts, t: t + 0.72 }); e.play('apito-longo', { ...opts, t: t + 1.44 }); }
    else e.play('apito-curto', { ...opts, t, gain: 0.22 });
  }

  /** A gravação do Mineirão inteira. Sem o arquivo, camadas de coro. */
  roar(level, { t = this.e.now, lp = 0, pan = 0, short = 1 } = {}) {
    if (this.roaring) this.roaring.fade(t, 0.15);
    if (this.e.files.gol) this.roaring = this.crowd('gol', { t, gain: level, lp, pan, offset: 0.12, attack: 0.04 });
    else {
      this.roaring = this.crowd('uuh', { t, gain: level * 0.7, rate: 1.25, pan });
      for (let i = 0; i < 3; i++) this.crowd('gol-coro', { t: t + i * 1.6, gain: level * (0.8 - i * 0.2), rate: 1.05 - i * 0.06, pan });
    }
    if (this.roaring && short < 1) this.roaring.fade(t + 11 * short, 0.9);
  }

  goal(side) {
    const { e, size } = this, t = e.now, home = side === 'home', short = this.pace > 1 ? 1 / Math.sqrt(this.pace) : 1;
    e.cancel('fallback'); e.cancel('mood');
    this.danger = 0; this.stopped = false;
    if (home) {
      this.hushUntil = 0; this.hush = 1; this.party = 1; this.heat = 0.9;
      if (this.people > 0) {
        this.roar(lerp(0.09, 0.82, Math.sqrt(size)), { short });
        this.crowd(this.few ? 'gol-pouca' : 'gol-coro', { t: t + 0.05, gain: this.few ? 0.4 : 0.3 });
        if (this.few) { this.crowd('gol-pouca', { t: t + 1.7, gain: 0.33, rate: 1.07 }); this.crowd('aplauso-pouca', { t: t + 1.2, gain: 0.3 }); }
        this.band.stop(0.05);
        e.after(1.25, () => this.band.start(e.now, 'full', false), 'mood');       // volta explodindo, sem chamada
        this.fireSoon(12, size > 0.35);
      }
    } else {
      // susto: a casa cala, sobra um murmúrio e a festa do cantinho visitante
      this.party = 0; this.heat = 0.15; this.stopped = true;
      this.hush = 0.12; this.hushUntil = t + 5.5 * short;
      if (this.roaring) { this.roaring.fade(t, 0.12); this.roaring = null; }
      this.band.stop(0.03);
      if (this.people > 0) {
        const mine = this.isHome ? 1 : 1.45;                                       // jogando fora, a câmera está com os nossos
        this.group('uuh', { t: t + 0.08, gain: 0.1, rate: 0.72, lp: 900 });
        this.crowd('gol-pouca', { t: t + 0.12, gain: 0.17 * mine, pan: 0.62 });
        this.crowd('gol-pouca', { t: t + 1.5, gain: 0.11 * mine, pan: 0.7, rate: 1.08 });
        this.crowd('aplauso-pouca', { t: t + 1, gain: 0.12 * mine, pan: 0.65 });
        if (size > 0.3) this.away = this.roarAway(t, 0.13 * size * mine);
        if (!this.isHome || size > 0.3) this.fireSoon(4, false, 0.45);
      }
      e.after(7 * short, () => { this.stopped = false; this.band.start(e.now); this.band.heat = 0.1; }, 'mood');
    }
  }
  roarAway(t, gain) { return this.crowd(this.e.files.gol ? 'gol' : 'gol-coro', { t, gain, pan: 0.6, lp: 2600, offset: 0.12, attack: 0.05 }); }

  near({ side, kind }) {
    const { size } = this, g = this.few ? 0.42 : lerp(0.34, 0.5, size), big = kind === 'post' ? 1.15 : 1;
    this.danger = Math.max(this.danger, 0.75);
    if (side === 'home') {
      this.group('uuh', { gain: g * big, rate: 0.98 + this.r() * 0.06 });
      this.heat = clamp(this.heat + 0.15);
      this.group('aplauso', { t: this.e.now + 1.5, gain: g * 0.45 });               // reconhece a tentativa
    } else if (kind === 'save') {
      this.group('aplauso', { t: this.e.now + 0.15, gain: g * 0.9 });
      this.crowd('grito-e', { t: this.e.now + 0.1, gain: 0.16, pan: -0.3 });
    } else this.group('uuh', { gain: g * 0.4 * big, rate: 0.84 });                  // susto e alívio
  }

  /** side é quem cometeu: contra a casa a torcida vaia o juiz; a favor, reclama e aplaude. */
  complain({ type, side, color }) {
    const g = this.few ? 0.38 : lerp(0.26, 0.4, this.size), card = type === 'card', red = color === 'red';
    if (this.recent('complain' + (card ? color : ''), 1.4)) return;
    if (side === 'home') {
      this.group('vaia', { t: this.e.now + 0.2, gain: g * (red ? 1.25 : card ? 1 : 0.7) });
      this.group('assobios', { t: this.e.now + 0.3, gain: g * (red ? 0.42 : card ? 0.34 : 0.2) });
    } else {
      this.crowd('grito-e', { t: this.e.now + 0.1, gain: lerp(0.22, 0.12, this.size), pan: 0.2 });
      if (card) this.group('aplauso', { t: this.e.now + 0.35, gain: g * (red ? 1 : 0.6) });
      else this.group('assobios', { t: this.e.now + 0.15, gain: g * 0.14 });
    }
  }

  entrance() {
    const { e, size } = this;
    this.party = 0.8; this.heat = 0.6; this.stopped = false;
    if (!this.people) return;
    this.roar(lerp(0.2, 0.7, Math.sqrt(size)));
    this.group('aplauso', { t: e.now + 0.4, gain: 0.3 });
    if (this.band.mode === 'off') this.band.start(e.now + 0.3);
    this.fireSoon(12, size > 0.35);
    e.after(1.3, () => this.band.pause(), 'mood');                // vira e faz a paradinha até o juiz apitar
    e.after(12, () => { if (this.band.mode === 'break') this.band.explode(); }, 'mood');
  }
  half() {
    const { e } = this;
    e.cancel('mood');
    this.danger = 0; this.party = 0; this.heat = 0.1;
    if (!this.people) return;
    this.group('aplauso', { t: e.now + 0.6, gain: 0.25 });
    this.band.stop(0.4);
    e.after(4, () => { if (this.band.mode === 'off') this.band.start(e.now, 'light', false); }, 'mood');
  }
  end(winner) {
    const { e, size } = this;
    e.cancel('mood');
    this.danger = 0;
    if (!this.people) return;
    if (winner === 'home') {
      this.party = 1; this.heat = 0.8;
      this.roar(lerp(0.22, 0.75, Math.sqrt(size)), { t: e.now + 0.2 });
      if (this.band.mode !== 'full') this.band.start(e.now + 0.4);
      this.fireSoon(12, false);
    } else if (winner === 'away') {
      this.party = 0; this.hush = 0.45; this.hushUntil = e.now + 6; this.stopped = true;
      this.band.stop(0.2);
      this.group('vaia', { t: e.now + 1.2, gain: this.few ? 0.3 : 0.32 });
      this.group('assobios', { t: e.now + 1.4, gain: 0.08 });
      this.crowd('gol-pouca', { t: e.now + 0.5, gain: 0.15, pan: 0.65 });
    } else {
      this.party = 0; this.heat = 0.2;
      this.group('aplauso', { t: e.now + 0.6, gain: 0.35 });
      this.group('aplauso', { t: e.now + 2.6, gain: 0.25, rate: 0.95 });
      this.band.stop(0.5);
    }
  }
  replay(on) {        // câmera lenta: a torcida fica ao fundo
    this.out.gain.setTargetAtTime(on ? 0.55 : 1, this.e.now, 0.25);
  }

  leave(fade = 0.7) {
    if (this.closed) return;
    this.closed = true;
    const { e } = this;
    ['match', 'fallback', 'fire', 'mood'].forEach((t) => e.cancel(t));
    this.band.stop(fade / 3);
    this.out.gain.cancelScheduledValues(e.now);
    this.out.gain.setTargetAtTime(0, e.now, fade / 3);
    this.beds.forEach((b) => b.stop(e.now + fade * 2.5));
    e.after(fade * 2.5 + 0.3, () => { this.out.disconnect(); this.band.gain.disconnect(); });
  }
}
