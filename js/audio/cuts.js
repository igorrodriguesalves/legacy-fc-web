// Som das cenas de corte (contrato 9.12), por cima do que os cues normais da partida já fazem.
// Cada cena tem um começo e, quando precisa, um fim. O rugido do gol, os rojões e a vaia do cartão continuam em match.js.
import { lerp } from './dsp.js';

const LONGEST = 25;         // se o fim da cena nunca chegar, o estádio volta sozinho

export class CutSound {
  constructor(match) { this.m = match; this.name = null; }

  cue({ name, on, side }) {
    if (on === false) { if (!name || name === this.name) this.end(); return; }
    this.end();
    if (typeof name !== 'string' || !Object.hasOwn(STARTS, name)) return;
    const { m } = this;
    this.name = name; this.at = m.e.now; this.side = side;
    if (m.people > 0) STARTS[name](this, m, m.e);
    m.level();
    m.e.after(name === 'conference' || name === 'interview' ? 60 : LONGEST, () => this.end(), 'cut-limit');
  }
  end() {
    if (!this.name) return;
    const { m } = this, name = this.name;
    this.name = null;
    m.e.cancel('cut'); m.e.cancel('cut-limit');
    m.lift = 0; m.front = 1; m.back = 1; m.indoor = false;
    if (this.murmur) {
      const { murmur } = this, t = m.e.now;
      this.murmur = null;
      murmur.gain.cancelScheduledValues(t); murmur.gain.setTargetAtTime(0, t, 0.5); murmur.stop(t + 3.5);
    }
    if (m.people > 0 && ENDS[name]) ENDS[name](this, m, m.e);
    m.level();
  }
  /** O cartão pode ser erguido antes ou no meio da cena: a reação espera saber de quem é. */
  card(side) {
    if (this.name !== 'card' || this.judged || !side) return;
    this.judged = true;
    this.m.e.cancel('cut');
    const { m } = this, { e } = m, g = m.few ? 0.38 : lerp(0.3, 0.46, m.size);
    // contra a casa: segunda onda de vaia, depois da primeira que o cue do cartão já soltou. Contra o visitante: "óóó"
    if (side === 'home') e.after(1.7, () => m.group('vaia', { gain: g * 0.8, rate: 0.93, attack: 0.3 }), 'cut');
    else m.group('ooh', { t: e.now + 0.15, gain: g });
  }
}

const STARTS = {
  entrance(cut, m, e) {
    m.lift = 1;                                                             // a torcida cresce por baixo
    e.cancel('mood');
    const { band } = m;
    if (band.set && (band.mode === 'off' || !(e.now - band.callAt < 4))) {  // sem repetir uma chamada recém-tocada
      band.start(e.now + 0.35);
      if (!band.set.repique) band.hit('repique:C:1', band.next, 1, 'repique');   // na várzea alguém traz um repique só para chamar
    }
  },
  substitution(cut, m, e) {
    const mine = (cut.side || (m.isHome ? 'home' : 'away')) === 'home', g = m.few ? 0.42 : lerp(0.3, 0.46, m.size);
    if (mine) {
      m.group('aplauso', { t: e.now + 0.35, gain: g });
      e.after(1.9, () => m.group('aplauso', { gain: g * 0.8, rate: 1.05, attack: 0.25 }), 'cut');
      m.crowd('grito-vai', { t: e.now + 1.2, gain: lerp(0.2, 0.08, m.size), pan: -0.35 });
    } else {
      m.crowd('aplauso-pouca', { t: e.now + 0.35, gain: 0.22, pan: 0.6 });       // só o cantinho visitante aplaude
      e.after(2, () => m.crowd('aplauso-pouca', { gain: 0.16, pan: 0.65, rate: 1.06, attack: 0.2 }), 'cut');
    }
  },
  card(cut, m, e) {
    cut.judged = false;
    const last = m.lastCard, side = cut.side || (last && e.now - last.at < 6 ? last.side : null);
    if (side) cut.card(side);
    else e.after(2.5, () => { cut.judged = true; m.group('ooh', { gain: m.few ? 0.3 : 0.3 }); }, 'cut');      // ninguém disse de quem é: reprovação geral
  },
  injury(cut, m, e) {
    cut.band = m.band.mode;
    e.cancel('mood');
    m.stopped = true; m.danger = 0; m.party = 0;
    m.hush = 0.35; m.hushUntil = e.now + LONGEST;
    m.band.stop(0.35);
    cut.murmur = e.loop('burburinho', { out: m.out, lp: 750, rate: 0.84, from: 1 });
    if (cut.murmur) cut.murmur.gain.setTargetAtTime(m.few ? 0.12 : lerp(0.14, 0.2, m.size), e.now, 0.7);
  },
  crowd(cut, m, e) {
    m.stopped = false;
    m.front = 1.75; m.back = 0.6; m.lift = 0.4;                             // bateria na frente, massa atrás
    m.band.solo();
  },
  halftime(cut, m, e) {
    m.back = 0.8;
    const cry = (dt, name, pan, gain) => e.after(dt, () => m.crowd(name, { gain, pan, lp: 3400, send: 0.12, rate: 0.97 + m.r() * 0.06 }), 'cut');
    const g = lerp(0.16, 0.15, m.size);
    cry(3, 'pregao-1', -0.55, g * 0.8); cry(6.6, 'pregao-2', -0.1, g); cry(10.6, 'pregao-1', 0.45, g * 0.7);
  },
  interview(cut, m) { m.back = 0.5; m.front = 0.45; },                      // zona mista: o estádio continua ali do lado
  conference(cut, m) { m.back = 0.3; m.front = 0.3; m.indoor = true; },      // sala fechada: a festa chega pela parede
  'goal-off'(cut, m, e) {                                                    // a festa começa e é cortada: não há cue `goal` nem vinheta
    const g = m.few ? 0.4 : lerp(0.3, 0.45, m.size), t = e.now;
    if (cut.side === 'away') { m.group('ooh', { t, gain: g * 0.5 }); m.group('aplauso', { t: t + 1.3, gain: g }); return; }
    const joy = m.crowd('gol-pouca', { t: t + 0.05, gain: g * 0.9 });
    if (joy) joy.fade(t + 1.1, 0.12);
    m.group('ooh', { t: t + 1.15, gain: g });
  },
  goal() {}, fulltime() {},                                                 // já resolvidos pelos cues `goal` e `fulltime`
};

const ENDS = {
  entrance(cut, m, e) {                                                     // paradinha até o juiz apitar
    if (m.kicked > cut.at || m.band.mode !== 'full') return;
    m.band.pause();
    e.after(12, () => { if (m.band.mode === 'break') m.band.explode(); }, 'mood');
  },
  injury(cut, m, e) {
    m.stopped = false; m.hushUntil = 0; m.hush = Math.max(m.hush, 0.75);
    const g = m.few ? 0.4 : lerp(0.3, 0.44, m.size);
    m.group('aplauso', { t: e.now + 0.15, gain: g, attack: 0.15 });
    // volta mesmo se já estava calada: a volta depois de um gol sofrido foi cancelada no começo da cena
    e.after(1.8, () => { if (m.band.mode === 'off' && !m.stopped) m.band.start(e.now, cut.band === 'light' ? 'light' : 'full', cut.band !== 'light'); }, 'mood');
  },
};
