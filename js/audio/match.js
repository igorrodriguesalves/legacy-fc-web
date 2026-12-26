// O som do estádio: torcida, reações, batucada, fogos e jogo, regidos pelos cues da cena (contrato 9.5).
import { LOOKAHEAD, rng, clamp, lerp } from './dsp.js';
import { Bateria, HALF, BEAT } from './drums.js';
import { CutSound } from './cuts.js';
import { Drama } from './drama.js';
import { KeyPlay } from './keyplay.js';
import { Chorus } from './chorus.js';
import { Field } from './field.js';


const OPEN = 19000;         // filtro aberto: não muda nada

export class MatchSound {
  /** info: isHome, attendance, capacity, stadiumLevel e, quando houver, atmosphere e stakes (contrato 16.1). */
  constructor(engine, { isHome = true, attendance = 0, capacity = 0, stadiumLevel = 0, atmosphere = null, stakes = null, names = {}, mood = 0.6 } = {}, seed = 11) {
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
    this.tell = () => {};                                                                // avisa quem cuida de vibração e de placar final
    this.goals = [0, 0]; this.mood = mood; this.level6 = stadiumLevel >= 6;                // placar visto daqui; ânimo da torcida; o de 100 mil, coberto
    this.left = 0;                                                                       // fração da torcida que já foi embora
    this.empty = false; this.echo = 0; this.visitors = true;                             // estádio vazio, eco a mais, torcida visitante
    this.organized = 0.4; this.tension = stakes && (stakes.derby || stakes.decisive) ? 0.7 : 0.25;
    e.setRoom(this.level6 ? 1.3 : this.wall);                                              // a tenda segura o som: cauda mais longa
    e.bus.fx.gain.value = 1;
    e.setFront(this.people > 0 ? lerp(1.15, 2, this.size) : 1);                          // a interface sobe junto com o barulho
    e.crowdSend.gain.value = lerp(0.05, 0.4, this.wall);
    e.drumSend.gain.value = lerp(0.08, 0.42, this.wall);
    e.bus.drums.gain.value = lerp(0.22, 0.27, this.size);

    this.out = e.ctx.createGain();
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(1, e.now, 0.5);
    // entre a arquibancada e a mesa: volume e filtro das cenas de corte e da câmera lenta
    const stage = (bus) => {
      const f = e.ctx.createBiquadFilter(), g = e.ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = OPEN; f.Q.value = 0.4;
      f.connect(g); g.connect(bus);
      return { in: f, tone: f.detune, g: g.gain, end: g };
    };
    this.crowdStage = stage(e.bus.crowd); this.drumStage = stage(e.bus.drums);
    this.out.connect(this.crowdStage.in);
    this.lift = 0; this.rise = 0; this.front = 1; this.back = 1; this.slow = false; this.indoor = false;
    this.cut = new CutSound(this);
    this.beds = []; this.want = [];
    if (this.people > 0) this.buildBed();
    this.drama = new Drama(this);
    this.key = new KeyPlay(this);
    this.field = new Field(this);
    this.band = new Bateria(e, this.people);
    this.band.gain.disconnect(); this.band.gain.connect(this.drumStage.in);
    if (this.people > 0) e.after(0.9, () => { if (this.band.mode === 'off' && !this.stopped) this.band.start(e.now); }, 'match');
    this.nextLoose = e.now + 1.5; this.nextClap = e.now + 14; this.clapLeft = 0;
    this.choir = new Chorus(this, names);
    e.prepare(this.names());
    if (atmosphere) this.drama.mood(atmosphere);
  }
  setBand(level) {
    const was = this.band.set, playing = this.band.mode;
    this.band.setBand(this.people, clamp(Math.round(level), 0, 3));
    if (this.band.set === was) return;
    this.e.prepare(this.band.names());
    if (!was && this.band.set && playing === 'off' && !this.stopped && this.people > 0) this.e.after(0.9, () => { if (this.band.mode === 'off' && !this.stopped) this.band.start(this.e.now); }, 'match');
  }

  names() {
    const s = this.few ? '-pouca' : '';
    return [...this.band.names(), 'apito-longo', 'apito-curto', 'apito-medio', 'toque', 'chute', 'cabecada', 'quique', 'luva', 'dividida', 'trave', 'rede', 'cortina', 'toca-aqui',
      'rojao-1', 'rojao-2', 'rojao-3', 'bomba-1', 'rojao-sobe-1', 'rojao-sobe-2', 'sinalizador',
      this.few ? 'gol-pouca' : 'gol-coro', 'uuh' + s, 'vaia' + s, 'aplauso' + s, 'palma' + s, 'assobios' + s, 'gol-pouca', 'aplauso-pouca', 'palmas-soltas', 'grito-vai', 'grito-e', 'grito-o',
      'ooh' + s, 'pregao-1', 'pregao-2', 'burburinho', ...(this.people >= 15 ? ['repique:C:1'] : []), ...this.drama.names(), ...this.key.names(), ...this.field.names(), 'grito-roda', 'balde', 'foto-1', 'latido-2'];
  }

  // ---------- cama ----------
  buildBed() {
    const { e, size } = this;
    // cama que ainda não foi gerada entra assim que ficar pronta (tick)
    const add = (name, opts, level) => this.want.push({ name, opts: { ...opts, out: this.out }, level });
    // gravação real em laço: some na várzea, manda na arena
    if (e.taped('laco')) add('laco', { lp: 900, hp: 120 }, (x) => lerp(0.03, 0.27, size ** 1.05) * (0.55 + 1.25 * x));
    else add('burburinho', { lp: 900, rate: 0.8 }, (x) => 0.2 * size * (0.5 + 1.4 * x));       // sem arquivo: multidão sintetizada
    // conversa: perto e seca com pouca gente, um tapete com muita
    if (this.few) add('burburinho-perto', {}, (x) => lerp(0.12, 0.21, this.people / 400) * (0.75 + 0.5 * x));
    else {
      add('burburinho', { rate: 1 }, (x) => lerp(0.24, 0.045, size) * (0.8 + 0.5 * x));
      add('burburinho', { rate: 0.89, from: 3 }, (x) => lerp(0.18, 0.045, size) * (0.8 + 0.5 * x));
    }
    this.layBeds();
    this.waitTape = !e.taped('laco') && !this.few;
  }
  layBeds() {
    this.want = this.want.filter(({ name, opts, level }) => {
      const l = this.e.loop(name, opts);
      if (l) { this.beds.push({ ...l, level }); this.bedKey = null; }
      return !l;
    });
  }
  paintBed() {
    const { e } = this, t = e.now, x = clamp(this.danger * 0.85 + this.heat * 0.3 + this.party * 0.3 + this.rise * 0.45);
    if (t < this.hushUntil) { /* segura o silêncio */ } else this.hush += (1 - this.hush) * 0.02;
    const key = Math.round(x * 40) + ':' + Math.round(this.hush * 40) + ':' + this.left;
    if (key === this.bedKey) return;
    this.bedKey = key;
    for (const b of this.beds) {
      b.gain.setTargetAtTime(b.level(x) * this.hush * lerp(0.7, 1, this.full) * (1 - 0.25 * this.left), t, this.hush < 0.5 ? 0.07 : 0.35);
      if (b.filter) b.filter.frequency.setTargetAtTime(lerp(1100, 6500, x ** 1.3), t, 0.4);
    }
  }

  tick() {
    const { e } = this, now = e.now, dt = clamp(now - (this.prev ?? now), 0, 0.5);
    this.prev = now;
    if (this.closed) return;
    if (this.want.length) this.layBeds();
    if (this.waitTape && e.taped('laco')) { this.waitTape = false; this.beds.forEach((b) => { b.gain.setTargetAtTime(0, now, 0.6); b.stop(now + 4); }); this.beds = []; this.want = []; this.buildBed(); }      // a gravação chegou depois do apito
    this.drama.tick(now + LOOKAHEAD);
    this.field.tick(now + LOOKAHEAD);
    this.danger *= Math.exp(-dt * Math.sqrt(this.pace) / 3.2);
    this.party *= Math.exp(-dt / 9);
    this.rise += (this.lift - this.rise) * (1 - Math.exp(-dt / 1.1));
    this.heat += (0.28 - this.heat) * dt / 25;
    this.paintBed();
    this.band.heat = clamp(this.heat + this.danger * 0.35 + this.party);
    const { diff } = this.game();
    this.band.want = this.band.groove === 'lento' ? 0.9 : clamp(1 + (this.danger - 0.25) * 0.09 + (this.heat - 0.28) * 0.05 + (this.band.groove === 'corrida' ? 0.025 : 0) - (diff < -1 ? 0.03 : 0), 0.92, 1.1);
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
    this.choir.tick(until); this.closing(until);
    if (this.band.mode !== 'full') { this.nextClap = Math.max(this.nextClap, e.now + 6); return; }
    if (this.nextClap < until && !this.clapLeft && !this.choir.now) { this.clapLeft = this.few ? 4 : 8; this.clapAt = this.band.next; this.nextClap = e.now + 26 + r() * 14; }
    while (this.clapLeft && this.clapAt < until) {       // palma nos tempos fortes, presa ao relógio da bateria
      for (const b of this.clapLeft % 2 ? [0, 0.5, 1] : [0, 1]) this.crowd('palma' + (this.few ? '-pouca' : ''), { t: this.clapAt + b * BEAT / this.band.speed, gain: lerp(0.2, 0.3, this.size) });
      this.clapAt += HALF / this.band.speed; this.clapLeft--;
    }
  }
  /** Quanto a arquibancada está para cantar: organizada, clássico, decisão, calor do jogo. 0 a 1. */
  get voice() { return clamp(0.2 + this.organized * 0.45 + this.tension * 0.35 + this.party * 0.3); }
  singSoon(dt) { this.nextSong = Math.min(this.nextSong, this.e.now + dt); }
  // quem manda no canto é o maestro (chorus.js); estes dois nomes continuam para cenas e lances que calam ou adiam
  get nextSong() { return this.choir.next; }
  set nextSong(t) { if (this.choir) this.choir.next = t; }
  set songLeft(v) { if (!v && this.choir?.now) this.choir.pause(3); }
  /** Placar e minuto do ponto de vista da casa. Quem liga a partida troca por dados de verdade. */
  game() { return { diff: this.goals[0] - this.goals[1], minute: 30 }; }
  /** Fim de jogo na arquibancada: ganhando, o assobio pede o apito; perdendo feio, a vaia desce. */
  closing(until) {
    const { diff, minute } = this.game(), { e, r } = this;
    if (minute < 86 || this.stopped || this.people < 60) return;
    if ((this.nextNag ?? 0) < e.now - 1) this.nextNag = e.now + 1;
    if (this.nextNag > until) return;
    if (diff > 0) this.group('assobios', { t: this.nextNag, gain: lerp(0.06, 0.16, clamp((minute - 86) / 7)), attack: 0.2, rate: 0.96 + r() * 0.1 });
    else if (diff < -1) this.group('vaia', { t: this.nextNag, gain: 0.16, attack: 0.4, rate: 0.92 + r() * 0.06 });
    this.nextNag += (diff > 0 ? 4.5 : 7) * (0.7 + r() * 0.6);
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
  // Em um lance de perto o diretor pode avisar tanto pelo contato físico quanto
  // pela fase da câmera. As duas ordens compartilham um único som por contato.
  closeHit(kind, pan) {
    const { e } = this;
    if (this.recent(kind === 'save' ? 'glove' : kind, kind === 'save' ? .4 : .07)) return;
    if (kind === 'strike') e.play('batida-perto', { gain: .72, bus: 'close', pan, rate: .97 + this.r() * .06, send: .14 + this.echo });
    if (kind === 'post') e.play('trave-perto', { gain: .6, bus: 'close', pan, send: .35 });
    if (kind === 'save') e.play('luva', { gain: .62, bus: 'close', pan, send: .2 });
  }
  cue(c) {
    if (this.closed || !c) return;
    const { e, echo } = this, x = clamp(Number(c.x) || 0, -1, 1), pan = x * 0.8;
    const pw = clamp(c.power ?? 0.4);
    switch (c.type) {
      case 'kick': {
        if (this.recent('kick', 0.05)) return;
        if (this.key.on && pw >= .55) return this.closeHit('strike', x * .25);
        const hard = pw > .62;
        const gain = hard ? lerp(.32, .62, (pw - .62) / .38) : lerp(.1, .36, pw / .62);
        this.field.contact(hard ? 'chute' : 'toque', pan, gain, .12 + .2*this.wall + echo, .94 + this.r()*.12, hard);
        return;
      }
      case 'header': this.field.contact('cabecada', pan, .36, .2 + echo); return;
      case 'escape':
        if (this.people && !e.light && e.taped('risada') && !this.recent('escape', 1)) this.crowd('risada', { gain: .12, pan: -.4 });
        return;
      case 'tackle':
        if (this.recent('tackle', .15)) return;
        if (c.kind === 'shove') {
          // Palma na camisa e a trava de quem recua. Sem som de chute nem grito de dor.
          this.field.play('toca-aqui', { gain: .22, pan: pan*.6, rate: .72, lp: 1300 });
          this.field.play('trava-2', { t: e.now + .13, gain: .13, pan: pan*.6 + .06, rate: .86 });
        } else { this.field.contact('dividida', pan, .38, .15 + echo); this.field.tackle(pan); }
        return;
      case 'bounce': if (!this.recent('bounce', .08)) this.field.contact('quique', pan, lerp(.1, .24, c.power ?? .5), echo, .95 + this.r()*.1); return;
      case 'save':
      case 'post':
        if (this.key.close) return this.closeHit(c.type, x * .25);
        if (c.type === 'save' && !this.recent('glove', .4)) this.field.contact('luva', pan, .5, .25 + echo, 1, true);
        if (c.type === 'post' && !this.recent('post', .07)) this.field.contact('trave', pan, .5, .4 + echo*.5, 1, true);
        return;
      case 'net':
        if (!this.recent('net', .7)) {
          if (this.key.close) e.play('rede', { gain: .5, pan: pan*.4, bus: 'close', send: .1 + echo });
          else this.field.contact('rede', pan, .4, .1 + echo);
        }
        return;
      case 'whistle': this.whistle(c.kind); return;
      case 'attack': {
        const d = clamp(c.danger ?? 0.5) * (c.side === 'home' ? 1 : 0.6);
        this.pressed = c.side; this.danger = Math.max(this.danger, d); this.heat = clamp(this.heat + d * 0.05);
        return;
      }
      case 'goal': if (!this.recent('goal' + c.side, 2.5)) this.goal(c.side, x); return;
      case 'near': if (!this.recent('near', 1.2)) this.near(c); return;
      case 'foul': this.complain(c); return;
      case 'card': this.lastCard = { side: c.side, at: e.now }; this.complain(c); this.cut.card(c.side); return;
      case 'cutscene': this.cut.cue(c); return;
      case 'entrance': if (!this.recent('entrance', 5)) this.entrance(); return;
      case 'halftime': if (!this.recent('halftime', 5)) this.half(); return;
      case 'fulltime': if (!this.recent('fulltime', 5)) this.end(c.winner); return;
      case 'wipe': if (!this.recent('wipe', 0.25)) e.play('cortina', { gain: 0.13, rate: 0.95 + this.r() * 0.1 }); return;
      case 'clap': if (!this.recent('clap', 0.1)) e.play('toca-aqui', { gain: 0.2, pan, rate: 0.95 + this.r() * 0.1, send: 0.08 }); return;
      case 'replay': this.replay(!!c.on); return;
      case 'view': this.field.follow(Number(c.level) || 1); return;
      case 'keyplay': this.key.cue(c); return;
      case 'added': if (!this.recent('added', 3)) { e.front?.play('added'); this.group('ooh', { t: e.now + 0.7, gain: this.few ? 0.12 : 0.13, attack: 0.3 }); } return;
      case 'huddle': if (!this.recent('huddle', 3)) e.play('grito-roda', { gain: 0.3, bus: 'voice', send: 0.15 + echo }); return;
      case 'splash': if (!this.recent('splash', 1)) e.play('balde', { gain: 0.42, pan, send: 0.1 }); return;
      case 'camera': if (!this.recent('camera', 0.5)) e.play('foto-1', { gain: 0.3, pan }); return;
      case 'life':                                                            // cachorro e treinador no gramado; o resto do clube não toca aqui
        if (c.sound === 'bark') { if (!this.recent('bark', 1.5)) e.play('latido-2', { gain: 0.22, pan, send: 0.15 + echo }); } else if (c.sound === 'coach' && !this.recent('coach', 2)) this.drama.shout(e.now + 0.02, 1);
        return;
      case 'atmosphere': case 'stand': case 'incident': case 'var': case 'other-goal': this.drama.cue(c); return;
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
    const { e } = this, t = e.now + 0.01, opts = { gain: 0.24, send: 0.2 + 0.3 * this.wall + this.echo };
    if (kind === 'start') {
      this.kicked = e.now;
      if (this.left) { this.left = 0; this.level(); }               // voltou todo mundo do intervalo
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
    if (this.e.taped('gol')) this.roaring = this.crowd('gol', { t, gain: level, lp, pan, offset: 0.12, attack: 0.04 });
    else {
      this.roaring = this.crowd('uuh', { t, gain: level * 0.7, rate: 1.25, pan });
      for (let i = 0; i < 3; i++) this.crowd('gol-coro', { t: t + i * 1.6, gain: level * (0.8 - i * 0.2), rate: 1.05 - i * 0.06, pan });
    }
    if (this.roaring && short < 1) this.roaring.fade(t + 11 * short, 0.9);
  }

  goal(side, x = 0) {
    const { e, size } = this, t = e.now, home = side === 'home', short = this.pace > 1 ? 1 / Math.sqrt(this.pace) : 1;
    e.cancel('fallback'); e.cancel('mood');
    this.danger = 0; this.stopped = false;
    // a vinheta entra meio segundo depois da rede: primeiro o estádio, depois a charanga
    const mine = home === this.isHome;
    this.net = (this.net || 0) + (mine ? 1 : -1);
    this.goals[home ? 0 : 1]++;
    this.tell(mine ? 'goal' : 'goal-against');
    if (this.pace < 4 || !this.recent('sting', 7)) e.front?.play(mine ? 'goal' : 'goal-against', { dt: mine ? 0.5 : 0.75, db: this.people < 1 ? -5 : this.few ? -1.5 : 0 });
    if (this.people < 1) { this.emptyGoal(home); return; }
    this.choir.cut(home ? 0.1 : 0.05);                                                    // gol desmancha o canto; depois, um só reorganiza todo mundo
    this.choir.want(home ? 'gol' : 'sofreu', (home ? 6.5 : 11) * short, home ? 0.72 : 0.12);
    if (home) {
      this.hushUntil = 0; this.hush = 1; this.party = 1; this.heat = 0.9;
      if (this.people > 0) {
        this.roar(lerp(0.09, 0.82, Math.sqrt(size)), { short });
        if (this.people > 62000) {                                                         // nível 6: a explosão vem em ondas, o anel de cima chega depois
          this.crowd('gol-coro', { t: t + 0.55, gain: 0.34, rate: 0.9, pan: .5*x, lp: 2600, send: 0.3 }); this.crowd('gol-coro', { t: t + 1.7, gain: 0.32, rate: 0.96, pan: -.36*x, lp: 3000, send: 0.3 });
          this.crowd('gol-coro', { t: t + 3.4, gain: 0.3, rate: 0.86, lp: 2200, send: 0.3 });
        }
        this.crowd(this.few ? 'gol-pouca' : 'gol-coro', { t: t + 0.05, pan: x*.26, gain: this.few ? 0.4 : 0.3 });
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
        const near = this.isHome ? 1 : 1.45;                                       // jogando fora, a câmera está com os nossos
        this.group('uuh', { t: t + 0.08, gain: 0.1, rate: 0.72, lp: 900 });
        if (this.visitors) this.crowd('gol-pouca', { t: t + 0.12, gain: 0.17 * near, pan: 0.62 });
        if (this.visitors) {                                                         // torcida única: ninguém comemora
          this.crowd('gol-pouca', { t: t + 1.5, gain: 0.11 * near, pan: 0.7, rate: 1.08 });
          this.crowd('aplauso-pouca', { t: t + 1, gain: 0.12 * near, pan: 0.65 });
          if (size > 0.3) this.away = this.roarAway(t, 0.13 * size * near);
          if (!this.isHome || size > 0.3) this.fireSoon(4, false, 0.45);
        }
      }
      e.after(7 * short, () => { this.stopped = false; this.band.start(e.now); this.band.heat = 0.1; }, 'mood');
    }
  }
  /** Gol sem ninguém na arquibancada: só o time comemorando, e o eco. */
  emptyGoal(home) {
    const { e } = this, t = e.now, pan = home ? -0.3 : 0.3;
    e.play('gol-pouca', { t: t + 0.12, gain: 0.2, pan, bus: 'voice', send: 0.4, lp: 5000 });
    e.play('gol-pouca', { t: t + 1.5, gain: 0.11, pan: pan * 1.6, rate: 1.08, bus: 'voice', send: 0.4, lp: 4000 });
    e.play('aplauso-pouca', { t: t + 1.1, gain: 0.12, pan, bus: 'voice', send: 0.4 });
  }
  roarAway(t, gain) { return this.crowd(this.e.taped('gol') ? 'gol' : 'gol-coro', { t, gain, pan: 0.6, lp: 2600, offset: 0.12, attack: 0.05 }); }

  near({ side, kind }) {
    if (this.people < 1) { this.danger = Math.max(this.danger, 0.75); for (const dt of [0.1, 0.5]) this.drama.shout(this.e.now + dt, 1.5); return; }
    const { size } = this, g = this.few ? 0.42 : lerp(0.34, 0.5, size), big = kind === 'post' ? 1.15 : 1;
    this.danger = Math.max(this.danger, 0.75);
    if (!this.few && this.e.taped('bafo')) this.crowd('bafo', { gain: g * (side === 'home' ? 0.5 : 0.22), rate: 0.96 + this.r() * 0.08 });      // gravação por baixo do "uuh"
    this.field.tired();
    const fear = lerp(0.7, 1.15, clamp(this.danger));                            // o tamanho do "uuuh" é o tamanho do perigo
    this.choir.pause(this.few ? 3 : 2.2);
    if (kind === 'post' && !this.few) this.crowd('suspiro', { t: this.e.now + 1.7, gain: 0.3 });
    if (side === 'home') {
      this.group('uuh', { gain: g * big * fear, rate: 0.98 + this.r() * 0.06 });
      this.heat = clamp(this.heat + 0.15);
      this.group('aplauso', { t: this.e.now + 1.5, gain: g * 0.45 });               // reconhece a tentativa
    } else if (kind === 'save') {
      this.group('aplauso', { t: this.e.now + 0.15, gain: g * 0.9 });
      this.crowd('grito-e', { t: this.e.now + 0.1, gain: 0.16, pan: -0.3 });
    } else this.group('uuh', { gain: g * 0.4 * big, rate: 0.84 });                  // susto e alívio
  }

  /** side é quem cometeu: contra a casa a torcida vaia o juiz; a favor, reclama e aplaude. */
  complain({ type, side, color }) {
    if (this.people < 1) { if (!this.recent('complain', 1.4)) for (const dt of [0.2, 0.55]) this.drama.shout(this.e.now + dt, 1.4); return; }
    const g = this.few ? 0.38 : lerp(0.26, 0.4, this.size), card = type === 'card', red = color === 'red';
    if (this.recent('complain' + (card ? color : ''), 1.4)) return;
    this.field.complain((side === 'home') === this.isHome);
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
    if (this.cut.name === 'entrance') return;                      // a cena segura a bateria cheia e faz a paradinha no fim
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
    this.danger = 0; this.choir.cut(0.3); this.choir.over = 1;
    if (winner === 'home') this.choir.want('ganhando', 7, 0.8); else if (winner === 'away') this.choir.want('derrota', 9, 0.35);      // quem perde também sai cantando
    // depois do último apito, a vinheta do resultado de quem está jogando
    const result = !winner ? 'draw' : (winner === 'home') === this.isHome ? 'win' : 'loss';
    this.tell('final', result);
    if (this.net <= -3) e.play('bola-murcha', { t: e.now + 5.6, gain: 0.3, bus: 'ui' });       // goleada sofrida: a bola murcha
    e.front?.play(result, { dt: 2.1, db: this.people < 1 ? -4 : lerp(0, 2.5, this.size) });
    if (!this.people) return;
    if (winner === 'home') {
      this.party = 1; this.heat = 0.8;
      this.roar(lerp(0.22, 0.75, Math.sqrt(size)), { t: e.now + 0.2 });
      if (this.band.mode !== 'full') this.band.start(e.now + 0.4);
      this.fireSoon(12, false);
    } else if (winner === 'away') {
      this.party = 0; this.hush = 0.45; this.hushUntil = e.now + 6; this.stopped = true;
      e.after(8, () => { this.stopped = false; this.hush = Math.max(this.hush, 0.7); }, 'mood');       // depois do baque, um canto lento de quem fica
      this.band.stop(0.2);
      this.group('vaia', { t: e.now + 1.2, gain: this.few ? 0.3 : 0.32 });
      this.group('assobios', { t: e.now + 1.4, gain: 0.08 });
      if (this.visitors) this.crowd('gol-pouca', { t: e.now + 0.5, gain: 0.15, pan: 0.65 });
    } else {
      this.party = 0; this.heat = 0.2;
      this.group('aplauso', { t: e.now + 0.6, gain: 0.35 });
      this.group('aplauso', { t: e.now + 2.6, gain: 0.25, rate: 0.95 });
      this.band.stop(0.5);
    }
  }
  /** Volume e brilho da torcida e da bateria, somando câmera lenta e cena de corte. */
  level() {
    const { e } = this, t = e.now, { slow } = this, tau = slow ? 0.12 : this.leaving ? 2.2 : 0.3;
    for (const [st, v, lp] of [[this.crowdStage, this.back * (this.field?.spot.crowd ?? 1) * (1 - 0.6 * this.left), 620], [this.drumStage, this.front * (this.field?.spot.drums ?? 1) * (1 - 0.7 * this.left), 420]]) {
      st.g.setTargetAtTime(v * (slow ? 0.5 : 1), t, tau);
      st.tone.setTargetAtTime(slow || this.indoor ? 1200 * Math.log2((slow ? lp : 520) / OPEN) : 0, t, slow ? 0.1 : 0.3);      // em cents: varre por igual no ouvido
    }
  }
  /** Câmera lenta: a torcida e a bateria ficam abafadas, como debaixo d'água; a bola continua nítida. */
  replay(on) {
    this.e.cancel('slow');
    this.slow = on;
    this.level();
    if (on) this.e.after(15, () => { this.slow = false; this.level(); }, 'slow');       // o fim se perdeu: volta sozinho
  }

  leave(fade = 0.7) {
    if (this.closed) return;
    this.closed = true;
    const { e } = this;
    ['match', 'fallback', 'fire', 'mood', 'cut', 'cut-limit', 'slow', 'song'].forEach((t) => e.cancel(t));
    this.drama.leave(); this.key.leave(); this.choir.leave(); e.free('contato');
    if (this.empty) e.after(fade * 2, () => { e.bus.fx.gain.value = 1; });
    e.setFront(1);
    this.band.stop(fade / 3);
    this.out.gain.cancelScheduledValues(e.now);
    this.out.gain.setTargetAtTime(0, e.now, fade / 3);
    this.beds.forEach((b) => b.stop(e.now + fade * 2.5));
    if (this.cut.murmur) this.cut.murmur.stop(e.now + fade * 2.5);
    e.after(fade * 2.5 + 0.3, () => { for (const n of [this.out, this.band.gain, this.crowdStage.in, this.crowdStage.end, this.drumStage.in, this.drumStage.end]) n.disconnect(); });
  }
}
