// Acontecimentos da partida (contrato 16.5): clima do jogo, incidentes de arquibancada e de arbitragem, árbitro de vídeo
// e gol em outro campo. Trabalha por cima do estádio de match.js, como as cenas de corte de cuts.js.
import { lerp, clamp } from './dsp.js';

const LONGEST = 45;            // incidente ou revisão sem fim: o estádio volta sozinho
const SHOUTS = ['comando-1', 'comando-2', 'comando-3', 'grito-vai', 'grito-o', 'grito-e', 'comando-2', 'grito-vai'];

export class Drama {
  constructor(match) { this.m = match; this.now = null; this.checking = false; this.loops = []; this.nextShout = 0; this.lastSide = null; }
  names() { return ['coracao', 'radio-juiz', 'objeto-1', 'objeto-2', 'tumulto', 'burburinho', 'brisa', 'comando-1', 'comando-2', 'comando-3']; }

  cue(c) {
    if (c.type === 'atmosphere') this.mood(c);
    else if (c.type === 'incident') { if (c.phase === 'end') this.settle(c.kind); else this.start(c); }
    else if (c.type === 'var') { if (c.phase === 'decision') this.decide(c); else this.check(c); }
    else if (c.type === 'other-goal') this.elsewhere(c);
    else if (c.type === 'stand') this.stand(c);
  }

  // ---------- vida da arquibancada ----------
  /** { what: 'ola', laps, lap, delay } | { what: 'vendor', x } | { what: 'exit', side, k }: k é a fração que vai embora. */
  stand({ what, laps = 2, lap = 8, delay = 1.8, x = 0, side, k = 0.3 }) {
    const { m } = this, { e, r } = m;
    if (m.people < 25) return;
    if (what === 'ola') {                    // o "ôôô" dá a volta no estádio, da esquerda para a direita e de volta
      if (m.recent('ola', 12)) return;
      const n = Math.min(3, Math.max(1, Math.round(laps))), step = lap / 6, g = m.few ? 0.14 : lerp(0.13, 0.22, m.size);
      m.songLeft = 0; m.nextSong = Math.max(m.nextSong, e.now + delay + n * lap);
      for (let i = 0; i < n * 6; i++) e.after(delay + i * step, () => { if (!m.stopped && !m.key.on) m.group('ooh', { gain: g * (0.8 + 0.2 * Math.sin(i)), pan: 0.8 * Math.sin((i / 6) * Math.PI * 2 - Math.PI / 2), rate: 1.12, attack: 0.18, lp: 5200 }); }, 'ola');
      e.after(delay + n * lap, () => { if (!m.stopped) m.group('aplauso', { gain: g * 1.2, attack: 0.3 }); }, 'ola');
    } else if (what === 'vendor') {
      if (m.recent('vendor', 22) || m.hush < 0.6 || m.key.on) return;      // ninguém apregoa na hora do pênalti
      m.crowd('pregao-' + (1 + Math.floor(r() * 2)), { gain: lerp(0.2, 0.12, m.size), pan: Math.max(-0.8, Math.min(0.8, Number(x) || 0)), lp: 3600, rate: 0.96 + r() * 0.08, send: 0.1 });
    } else if (what === 'exit') {            // o estádio esvazia: a cama baixa devagar e o canto rareia
      m.left = clamp(Math.max(m.left, (Number(k) || 0) * (side === 'away' ? 0.25 : 1)));
      m.leaving = true; m.level(); m.leaving = false;
      m.nextSong = Math.max(m.nextSong, e.now + 25 * m.left);
      if (side !== 'away' && !m.recent('exit', 20)) { m.organized *= 0.5; m.group('assobios', { t: e.now + 0.6, gain: 0.05, lp: 3000 }); }
    }
  }

  // ---------- clima ----------
  /** A cena repete este cue a cada saída de bola: valor igual não faz nada, e o que muda entra devagar pelo tick(). */
  mood({ band, organized, closedDoors, awayFans, tension, protest, hype }) {
    const { m } = this, key = JSON.stringify([band, organized, closedDoors, awayFans, tension, protest, hype]);
    if (key === this.moodKey) return;
    this.moodKey = key;
    if (typeof awayFans === 'boolean') m.visitors = awayFans;
    if (Number.isFinite(organized)) m.organized = clamp(organized);
    if (Number.isFinite(tension)) m.tension = clamp(tension + (Number.isFinite(hype) ? clamp(hype > 1 ? hype / 100 : hype) * 0.15 : 0));
    if (protest === true) m.organized = 0;                       // organizada de costas não canta
    if (closedDoors === true) this.closeDoors();
    else if (Number.isFinite(band)) m.setBand(band);
  }
  /** Portões fechados: ninguém na arquibancada. Sobra o vento, o eco do concreto e a voz de quem está em campo. */
  closeDoors() {
    const { m } = this, { e } = m;
    if (m.empty) return;
    m.empty = true; m.people = 0; m.visitors = false;
    m.beds.forEach((b) => { b.gain.cancelScheduledValues(e.now); b.gain.setTargetAtTime(0, e.now, 0.3); b.stop(e.now + 2); });
    m.beds = []; m.want = [];
    m.band.stop(0.2); m.band.set = null;
    e.setRoom(Math.max(0.3, m.wall), true);
    e.setFront(1);
    m.echo = 0.34;
    e.bus.fx.gain.value = 0.55;            // sem torcida para disputar, a bola não precisa gritar
    e.prepare(['brisa', 'aplauso-pouca', 'gol-pouca', ...SHOUTS]);
    this.nextShout = e.now + 1.2;
  }
  /** Voz solta no estádio vazio: o técnico na beira do campo e o time se falando. */
  shout(t, gain = 1, pan = null) {
    const { m } = this, { e, r } = m, coach = r() < 0.4, name = coach ? 'comando-' + (1 + Math.floor(r() * 3)) : SHOUTS[Math.floor(r() * SHOUTS.length)];
    e.play(name, { t, bus: 'voice', gain: (0.13 + r() * 0.1) * gain, pan: pan ?? (coach ? (m.isHome ? -0.35 : 0.35) : r() * 1.5 - 0.75), rate: 0.92 + r() * 0.16, send: 0.34, lp: 4200 });
  }
  tick(until) {
    const { m } = this, { e, r } = m;
    if (!m.empty) return;
    if (!this.wind) { this.wind = e.loop('brisa', { gain: 0, out: e.bus.voice, lp: 1400, rate: 0.9 }); if (this.wind) this.wind.gain.setTargetAtTime(0.07, e.now, 0.8); }
    if (this.nextShout < e.now - 1) this.nextShout = e.now + 0.5;
    while (this.nextShout < until) {
      this.shout(this.nextShout);
      if (r() < 0.45) this.shout(this.nextShout + 0.5 + r() * 0.5, 0.7);           // alguém responde
      this.nextShout += lerp(4.2, 1.7, clamp(m.danger)) * (0.6 + r() * 0.9);
    }
  }

  // ---------- incidentes ----------
  bed(name, level, opts = {}) {
    const { m } = this, l = m.e.loop(name, { out: m.out, ...opts });
    if (!l) return;
    l.gain.setTargetAtTime(level, m.e.now, 0.5);
    this.loops.push(l);
  }
  dropBeds(tau = 0.6) {
    const t = this.m.e.now;
    for (const l of this.loops) { l.gain.cancelScheduledValues(t); l.gain.setTargetAtTime(0, t, tau); l.stop(t + tau * 6); }
    this.loops = [];
  }
  /** Repete uma ação em intervalos irregulares enquanto o incidente durar. */
  every(a, b, fn, first = 0) {
    const { m } = this, { e, r } = m, turn = () => { fn(); e.after(lerp(a, b, r()), turn, 'drama'); };
    e.after(first + lerp(a, b, r()) * 0.5, turn, 'drama');
  }
  silence(hush) {                          // a bateria para e a torcida fica em suspenso
    const { m } = this;
    m.e.cancel('mood'); m.e.cancel('song');
    this.was = this.was || m.band.mode;
    m.stopped = true; m.hush = hush; m.hushUntil = m.e.now + LONGEST;
    m.band.stop(0.25);
  }
  resume(delay = 1.2, call = true) {
    const { m } = this, was = this.was;
    this.was = null;
    m.stopped = false; m.hushUntil = 0; m.hush = Math.max(m.hush, 0.7);
    if (was && was !== 'off') m.e.after(delay, () => { if (m.band.mode === 'off' && !m.stopped) m.band.start(m.e.now, 'full', call); }, 'mood');
  }

  start({ kind = '', side, favors }) {
    const { m } = this, { e } = m, [group, what] = String(kind).split(':');
    if (this.now) this.settle(this.now, true);
    this.lastSide = side || null;
    if (group === 'ref') { this.whistled(what, favors ?? (what === 'penalty' || what === 'goal-on' ? side : what === 'var' ? null : side === 'home' ? 'away' : side === 'away' ? 'home' : null)); return; }
    if (group !== 'crowd' && group !== 'fight') return;
    this.now = kind;
    e.after(LONGEST, () => this.settle(kind), 'drama-limit');
    if (group === 'fight') { this.fight(what === 'final', side); return; }
    if (m.people < 1) return;
    const g = m.few ? 0.4 : lerp(0.3, 0.46, m.size), pan = side === 'away' ? 0.6 : -0.25, t = e.now, r = m.r;
    if (what === 'flares') {                 // festa: a fumaça sobe e a bateria responde
      this.every(0.5, 1.6, () => e.play('sinalizador', { gain: 0.08 + r() * 0.06, rate: 0.85 + r() * 0.3, pan: pan + (r() - 0.5) * 0.5, send: 0.2 }));
      m.lift = 0.7; m.heat = 0.8; m.group('ooh', { t: t + 0.2, gain: g * 0.5, rate: 1.06 }); m.group('aplauso', { t: t + 0.9, gain: g * 0.8, attack: 0.3 });
      if (side !== 'away') m.singSoon(1.5);
    } else if (what === 'mosaic') {          // o estádio prende o ar, vê o mosaico e aplaude
      m.lift = 0.6; m.group('ooh', { t: t + 0.3, gain: g * 0.7, attack: 0.25 });
      m.group('aplauso', { t: t + 1.6, gain: g, attack: 0.5 }); m.group('aplauso', { t: t + 3.6, gain: g * 0.8, rate: 1.04, attack: 0.4 });
      m.singSoon(3);
    } else if (what === 'protest') {         // bateria calada, vaia em ondas e palma lenta
      this.silence(0.55);
      this.every(3.2, 4.6, () => { m.group('vaia', { gain: g * (0.7 + r() * 0.3), rate: 0.94 + r() * 0.08, attack: 0.3 }); if (r() < 0.6) m.group('assobios', { t: e.now + 0.6, gain: g * 0.24 }); });
      this.every(0.92, 0.94, () => m.group('palma', { gain: g * 0.45 }), 2);
    } else if (what === 'brawl') {           // tumulto na arquibancada
      this.silence(0.4);
      this.bed('tumulto', m.few ? 0.17 : lerp(0.18, 0.25, m.size), { rate: 1.03 });
      if (!m.few) this.bed('tumulto', 0.12, { rate: 0.88, from: 2.5 });
      m.group('ooh', { t: t + 0.1, gain: g });
      this.every(1.4, 3, () => e.play('apito-curto', { gain: 0.1 + r() * 0.05, rate: 0.96 + r() * 0.1, pan: pan * 0.5, send: 0.4 }), 0.6);
      this.every(2.6, 5, () => m.group(r() < 0.6 ? 'vaia' : 'assobios', { gain: g * (r() < 0.6 ? 0.6 : 0.28), attack: 0.2 }), 1.5);
      this.every(1.1, 2.2, () => m.crowd(['grito-e', 'grito-o', 'grito-vai'][Math.floor(r() * 3)], { gain: 0.15, pan: pan + (r() - 0.5) * 0.4, rate: 0.9 + r() * 0.25 }));
    } else if (what === 'objects') {         // copo e garrafa plástica no gramado
      this.silence(0.6);
      m.group('vaia', { t: t + 0.1, gain: g }); m.group('assobios', { t: t + 0.4, gain: g * 0.3 });
      this.every(0.25, 1.1, () => e.play('objeto-' + (1 + Math.floor(r() * 2)), { gain: 0.1 + r() * 0.12, rate: 0.85 + r() * 0.35, pan: pan + (r() - 0.5) * 0.7, send: 0.15 }));
      this.every(3, 5, () => m.group('vaia', { gain: g * 0.7, attack: 0.3 }), 2);
      e.play('apito-curto', { t: t + 0.9, gain: 0.2, send: 0.3 });
    } else if (what === 'invasion') {        // alguém entra correndo: susto, farra e assobio
      this.silence(0.75);
      m.group('ooh', { t: t + 0.05, gain: g * 0.9, rate: 1.08 }); if (m.e.taped('risada')) m.crowd('risada', { t: t + 1.2, gain: g * 0.6 }); m.group('assobios', { t: t + 0.7, gain: g * 0.36 });
      this.every(1.5, 2.6, () => { m.group(r() < 0.5 ? 'aplauso' : 'uuh', { gain: g * 0.6, rate: 1.05 + r() * 0.1, attack: 0.15 }); });
      this.every(2, 4, () => e.play('apito-curto', { gain: 0.14, send: 0.35 }), 0.8);
    } else if (what === 'chant') {           // canto que rende punição: o som é o do estádio reprovando e do jogo parado
      m.band.stop(0.3); this.was = 'full'; m.stopped = true; m.hush = 0.6; m.hushUntil = t + LONGEST;
      e.play('apito-longo', { t: t + 0.8, gain: 0.2, send: 0.35 });
      m.group('vaia', { t: t + 1.4, gain: g * 0.8 }); this.bed('burburinho', m.few ? 0.1 : 0.16, { lp: 900, rate: 0.86 });
    }
  }
  /** No gramado, até de portões fechados. As travas dos dois lados convergem para o bolo. */
  fight(final, side) {
    const { m } = this, { e, r, field } = m, dir = side === 'away' ? 1 : -1;
    const short = e.light || m.pace >= 4 || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const play = (dt, name, pan, gain, rate = 1, lp = 4600) =>
      e.after(dt, () => field.play(name, { gain, pan, rate, lp }), 'drama');
    if (!final && m.people) this.silence(0.55);
    // O primeiro choque e o apito já vêm da cena. Deixe passar os três apitos do fim.
    const t = final ? 1.3 : 0.12;
    play(t, 'pede-1', dir * 0.3, 0.22, 0.94);
    play(t + 0.28, 'zaga-1', -dir * 0.27, 0.21);
    play(t + 0.74, 'toca-aqui', 0.12, 0.19, 0.72, 1300);
    play(t + 1.34, 'banco-1', dir * 0.56, 0.25, 0.92);
    if (short) return;
    for (let i = 0; i < (final ? 10 : 5); i++) {
      const p = i / (final ? 10 : 5);
      play(t + 1.3 + i * 0.145 + r() * 0.06, 'trava-' + (1 + i % 3), (i % 2 ? dir : -dir) * (0.72 - p * 0.6), 0.12 + p * 0.1, 0.9 + r() * 0.24);
    }
    play(t + 2.13, 'tecnico-2', -dir * 0.46, 0.2);
    play(t + 2.7, 'toca-aqui', -0.16, 0.17, 0.8, 1400);
    this.every(1.7, 3.2, () => m.whistle('foul'), final ? 2 : 0.85);
    this.every(2.4, 4.2, () => field.any('zaga', 3, { gain: 0.16, pan: r() - 0.5, rate: 0.92 + r() * 0.14 }), 2.2);
    if (final) {
      play(3.3, 'banco-1', -dir * 0.32, 0.2, 1.08);
      play(5, 'juiz-1', 0.1, 0.23);
      if (m.people && e.taped('risada')) e.after(6, () => m.crowd('risada', { gain: 0.12, pan: -0.4 }), 'drama');
    }
  }
  /** Lance polêmico do juiz. favors: quem saiu ganhando. */
  whistled(what, favors) {
    const { m } = this, { e } = m, t = e.now, g = m.few ? 0.42 : lerp(0.32, 0.5, m.size);
    if (m.people < 1) { for (const dt of [0.15, 0.45, 0.8]) this.shout(t + dt, 1.5); return; }
    if (favors === 'home') { m.group('aplauso', { t: t + 0.2, gain: g }); m.crowd('gol-pouca', { t: t + 0.1, gain: g * 0.6 }); m.heat = clamp(m.heat + 0.25); }
    else if (favors === 'away') {
      m.group('uuh', { t, gain: g * 0.7, rate: 0.9 });
      m.group('vaia', { t: t + 0.35, gain: g }); m.group('assobios', { t: t + 0.6, gain: g * 0.36 });
      e.after(2.4, () => m.group('vaia', { gain: g * 0.75, rate: 0.93, attack: 0.3 }), 'mood');
    } else m.group('ooh', { t: t + 0.1, gain: g * 0.8 });
  }
  /** Fim do incidente: alívio, aplauso curto e a bateria de volta. */
  settle(kind, abrupt = false) {
    const { m } = this, { e } = m;
    if (!this.now || (kind && kind !== this.now)) return;
    const [group, what] = this.now.split(':');
    this.now = null;
    e.cancel('drama'); e.cancel('drama-limit');
    this.dropBeds();
    if (group === 'fight') {
      if (this.was && !abrupt) this.resume(1.5, false);
      else if (this.was) { this.was = null; m.stopped = false; m.hushUntil = 0; }
      return;
    }
    m.lift = 0;
    if (abrupt || m.people < 1 || what === 'flares' || what === 'mosaic') { this.was = null; m.stopped = false; m.hushUntil = 0; return; }
    m.group('aplauso', { t: e.now + 0.4, gain: m.few ? 0.3 : lerp(0.22, 0.34, m.size), attack: 0.3 });
    this.resume(what === 'protest' ? 3 : 1.8);
  }

  // ---------- árbitro de vídeo ----------
  /** O juiz leva a mão ao ouvido: a bateria morre, o estádio cochicha e o coração bate cada vez mais perto. */
  check({ side }) {
    const { m } = this, { e } = m;
    if (this.checking) return;
    if (side) this.lastSide = side;
    this.checking = true;
    e.play('radio-juiz', { gain: 0.16, t: e.now + 0.05 });
    if (m.people > 0) {
      m.group('ooh', { t: e.now + 0.15, gain: m.few ? 0.26 : 0.26 });
      this.silence(0.3);
      this.bed('burburinho', m.few ? 0.1 : lerp(0.13, 0.19, m.size), { lp: 1100, rate: 0.9, from: 1 });
    }
    let gap = 1.15;
    const beat = () => { e.play('coracao', { gain: lerp(0.34, 0.5, clamp((1.15 - gap) / 0.5)), send: 0.12 }); e.hold('coracao', { crowd: 0.7 }, 0.3, { attack: 0.05, release: 0.4 }); gap = Math.max(0.62, gap * 0.955); e.after(gap, beat, 'var'); };
    e.after(0.8, beat, 'var');
    e.after(LONGEST, () => { if (this.checking) this.decide({}); }, 'var');
  }
  decide({ decision, side, favors }) {
    const { m } = this, { e } = m, t = e.now, team = side || this.lastSide, g = m.few ? 0.44 : lerp(0.36, 0.56, m.size);
    this.checking = false;
    e.cancel('var');
    this.dropBeds(0.2);
    e.front?.play('hit', { db: -2 });
    const other = team === 'home' ? 'away' : team === 'away' ? 'home' : null;
    const won = favors || (['penalty', 'confirmed', 'no-red'].includes(decision) ? team : decision ? other : null);
    if (won) m.tell('decision', won === (m.isHome ? 'home' : 'away'));
    if (m.people < 1) { for (const dt of [0.1, 0.3, 0.55, 0.9]) this.shout(t + dt, 1.6); return; }
    if (won === 'home') {
      m.stopped = false; m.hush = 1; m.hushUntil = 0; m.party = 0.8; m.heat = 0.85;
      m.roar(lerp(0.12, 0.6, Math.sqrt(m.size)), { short: 0.55 });
      m.crowd(m.few ? 'gol-pouca' : 'gol-coro', { t: t + 0.05, gain: m.few ? 0.4 : 0.26 });
      this.was = null;
      e.after(1.1, () => m.band.start(e.now, 'full', false), 'mood');
    } else if (won === 'away') {
      m.group('vaia', { t: t + 0.12, gain: g }); m.group('assobios', { t: t + 0.4, gain: g * 0.34 });
      e.after(2.6, () => m.group('vaia', { gain: g * 0.75, rate: 0.93, attack: 0.3 }), 'mood');
      if (m.visitors) m.crowd('gol-pouca', { t: t + 0.2, gain: 0.15, pan: 0.65 });
      this.resume(5.5);
    } else { m.group('ooh', { t: t + 0.1, gain: g * 0.8 }); this.resume(2.5); }
  }

  /** Gol em outro campo: o rádio de pilha avisa. Quando mexe com a tabela, a arquibancada também reage. */
  elsewhere({ important, good }) {
    const { m } = this;
    if (!important || m.people < 1 || !m.isHome) return;
    const g = m.few ? 0.26 : lerp(0.18, 0.28, m.size), t = m.e.now + 0.7;
    if (good === false) m.group('ooh', { t, gain: g * 0.8 }); else { m.crowd('gol-pouca', { t, gain: g * 0.55 }); m.group('aplauso', { t: t + 0.25, gain: g }); }
  }

  leave() { this.m.e.cancel('drama'); this.m.e.cancel('drama-limit'); this.m.e.cancel('var'); this.m.e.cancel('ola'); this.dropBeds(0.2); if (this.wind) this.wind.stop(this.m.e.now + 1.5); }
}
