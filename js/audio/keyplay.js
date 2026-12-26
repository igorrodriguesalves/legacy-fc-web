// Lance decisivo (contrato 20.3), visto de dentro do campo: a torcida prende o ar, a bola estala na cara, o estádio responde.
// A câmera lenta é só da imagem: o som segue no tempo real, com o ambiente preso até o desfecho. Nada desafina.
import { lerp } from './dsp.js';

const LIMIT = 16;             // sequência que se perdeu: o estádio volta sozinho

export class KeyPlay {
  constructor(match) { this.m = match; this.on = null; this.closeUntil = -9; }
  names() { return ['batida-perto', 'trave-perto', 'luva', 'rufar-curto']; }
  /** A câmera está no gramado: bola, rede e luva soam na frente. */
  get close() { return this.m.e.now < this.closeUntil; }

  cue({ kind, phase, side, outcome, x }) {
    const { m } = this, { e } = m;
    this.closeUntil = e.now + (phase === 'result' ? 1.6 : 12);
    this.pan = Math.max(-1, Math.min(1, Number(x) || 0)) * 0.25;
    if (phase === 'setup') this.setup(kind, side);
    else if (phase === 'run') this.run();
    else if (phase === 'strike') this.strike(kind);
    else if (phase === 'result') this.result(kind, side, outcome);
  }
  setup(kind, side) {
    this.m.field.set(3);
    const { m } = this, { e } = m, dead = kind === 'penalty' || kind === 'free-kick';
    if (this.on) this.release(true);
    this.on = { kind, side, dead, at: e.now, was: m.band.mode };
    e.cancel('fallback'); m.songLeft = 0; m.nextSong = Math.max(m.nextSong, e.now + 12);
    e.after(LIMIT, () => this.release(), 'key-limit');
    if (m.people < 1) { m.drama.shout(e.now + 0.3, 1.2); return; }
    m.hush = dead ? (side === 'home' ? 0.3 : 0.45) : 0.65; m.hushUntil = e.now + LIMIT;
    if (!dead) { m.danger = Math.max(m.danger, 0.6); return; }
    if (kind === 'free-kick') m.field.wall(side);
    m.band.hold();                                                    // paradinha: só o surdo marca
    const g = m.few ? 0.3 : lerp(0.24, 0.36, m.size);
    if (side === 'away') {                                            // batedor visitante: a casa tenta desconcentrar
      let turn = 0;
      const jeer = () => { m.group(turn++ % 2 ? 'assobios' : 'vaia', { gain: g * (turn % 2 ? 0.75 : 0.3), attack: 0.25, rate: 0.95 + m.r() * 0.08 }); e.after(1.5 + m.r() * 0.7, jeer, 'key'); };
      e.after(0.25, jeer, 'key');
    } else {                                                          // batedor da casa: silêncio de reza, uma voz ou outra
      m.crowd('grito-vai', { t: e.now + 0.9, gain: lerp(0.12, 0.05, m.size), pan: 0.4, lp: 2200, send: 0.2 });
      m.group('ooh', { t: e.now + 0.1, gain: g * 0.35, rate: 0.9, lp: 1100, attack: 0.3 });
    }
  }
  run() {
    const { m } = this, { e } = m;
    e.cancel('key');
    e.play('rufar-curto', { gain: m.people < 1 ? 0 : m.few ? 0.07 : 0.11, bus: 'drums', rate: 1.05 });
    if (m.people > 0) { m.hush = Math.max(m.hush, 0.6); m.danger = 1; m.group('ooh', { gain: m.few ? 0.16 : lerp(0.13, 0.2, m.size), rate: 1.12, attack: 0.55, lp: 2600 }); }
  }
  strike() {
    const { m } = this, { e } = m;
    e.cancel('key');
    // um respiro de um quinto de segundo em volta do estalo, e o ar preso até a bola chegar
    e.hold('batida', { crowd: 0.3, drums: 0.3, music: 0.2 }, 0.2, { attack: 0.01, release: 0.35 });
    e.hold('ar-preso', { crowd: 0.62, drums: 0.45 }, 2.2, { attack: 0.05, release: 0.2 });
    e.play('batida-perto', { gain: 0.72, bus: 'close', pan: this.pan, rate: 0.97 + m.r() * 0.06, send: 0.14 + m.echo });
  }
  result(kind, side, outcome) {
    const { m } = this, { e } = m, was = this.on;
    e.free('ar-preso');
    e.after(2.2, () => { if (!this.on) m.field.set(1); }, 'view');
    if (outcome === 'post') e.play('trave-perto', { gain: 0.6, bus: 'close', pan: this.pan, send: 0.35 });
    else if (outcome === 'save') e.play('luva', { gain: 0.62, bus: 'close', pan: this.pan, send: 0.2 });
    this.release();
    // o `near` ou o `goal` do diretor trazem a reação; se não vierem, ela sai daqui
    if (outcome !== 'goal' && was) e.after(0.45, () => { if (!(e.now - (m.last.near ?? -9) < 2.5)) m.cue({ type: 'near', side: side || was.side, kind: outcome || 'miss' }); }, 'key');
  }
  release(quiet = false) {
    const { m } = this, { e } = m, was = this.on;
    e.cancel('key'); e.cancel('key-limit'); e.free('ar-preso');
    this.on = null;
    if (!was || m.people < 1) return;
    m.hushUntil = 0; m.hush = Math.max(m.hush, 0.85);
    if (!quiet && was.dead && was.was === 'full') e.after(1.6, () => { if (m.band.mode === 'break' && !m.stopped) m.band.explode(); }, 'mood');
  }
  leave() { for (const t of ['key', 'key-limit']) this.m.e.cancel(t); this.m.e.free('ar-preso'); this.m.e.free('batida'); }
}
