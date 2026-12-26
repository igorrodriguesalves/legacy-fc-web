// Quem toca o que está na frente da mesa: interface, recompensas e vinhetas (tabela em palette.js).
import { rng, clamp } from './dsp.js';
import { UI } from './palette.js';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];                 // pentatônica maior, em semitons
const semi = (n) => 2 ** (n / 12);
/** Quanto cada canal abaixa quando algo pede atenção com força d (0 = tudo, 1 = nada). O apito e a bola cedem menos. */
const depth = (d) => ({ crowd: d, drums: d, music: d * 0.6, club: d, world: d, field: Math.min(1, d + 0.25), voice: Math.min(1, d + 0.15), fire: Math.min(1, d + 0.3), fx: Math.min(1, d + 0.4) });

export class Front {
  constructor(engine, seed = 9) { this.e = engine; this.r = rng(seed); this.last = {}; this.turn = {}; this.planned = []; this.crowded = false; }

  /** Sorteia entre as variações sem repetir a última. */
  pick(name, list) {
    const n = list.length;
    if (n < 2) return list[0];
    const was = this.turn[name], i = was == null ? Math.floor(this.r() * n) : (was + 1 + Math.floor(this.r() * (n - 1))) % n;
    this.turn[name] = i;
    return this.e.lazy && !this.e.ready(list[i]) ? list.find((x) => this.e.ready(x)) || list[i] : list[i];
  }
  /** Toca um nome da tabela. dt: daqui a quantos segundos; db: ajuste fino; force: ignora o intervalo mínimo. Devolve a duração (0 se não tocou). */
  play(name, { dt = 0, rate = 1, pan = 0, db = 0, force = false } = {}) {
    const u = Object.hasOwn(UI, name) ? UI[name] : null, { e } = this;
    if (!u || e.quiet()) return 0;
    const t = e.now + dt;
    if (!force && this.last[name] != null && Math.abs(t - this.last[name]) < u.gap) return 0;
    const sound = this.pick(name, u.s), buffer = e.get(sound), loud = e.loudOf(sound);
    if (!buffer || !loud) return 0;
    this.last[name] = t;
    const gain = 10 ** ((u.lufs + db + (this.crowded ? u.crowd || 0 : 0) - (u.sting ? loud.long : loud.short)) / 20);
    const v = e.play(sound, { t, gain, pan, rate: rate * (1 + (this.r() - 0.5) * 2 * (u.vary || 0)), bus: u.sting ? 'sting' : u.prize ? 'prize' : 'ui' });
    if (!v) return 0;
    if (dt > 0) this.planned = [...this.planned.filter((x) => x.at > e.now), v];
    const dur = buffer.duration / rate;
    if (u.duck) e.hold('frente:' + name, depth(u.duck), dur * 0.78, { at: t, attack: 0.05, release: u.sting ? 0.9 : 0.5 });
    else if (this.crowded) e.hold('toque', { crowd: 0.72, drums: 0.72, fire: 0.85 }, 0.1, { at: t, attack: 0.012, release: 0.22 });     // na arena, um toque abre uma fresta
    return dur;
  }
  /** Desiste do que ainda ia tocar: o jogador já seguiu em frente. O que está soando termina. */
  skip() {
    const { now } = this.e;
    for (const v of this.planned) if (v.at > now + 0.02) { v.fade(now, 0.005); for (const k of [...this.e.holds.keys()]) if (k.startsWith('frente:') && this.e.holds.get(k).from > now) this.e.free(k); }
    this.planned = [];
  }

  /** Contagem: fichas que aceleram e sobem (ou descem) de nota. Devolve quanto dura. */
  count(dt, n = 12, up = true) {
    let t = dt, gap = 0.1;
    for (let i = 0; i < n; i++) {
      const k = Math.round((i / Math.max(1, n - 1)) * (SCALE.length - 1));
      this.play('count', { dt: t, rate: semi(up ? SCALE[k] : 9 - SCALE[k] * 0.62), db: up ? i * 0.25 : -i * 0.2, pan: ((i % 2) - 0.5) * 0.24, force: true });
      t += gap; gap = Math.max(0.046, gap * 0.93);
    }
    return t - dt;
  }
  /** Tabela: uma placa por posição, até quatro, e o fecho. */
  climb(dt, places) {
    const n = clamp(Math.abs(places), 1, 4), up = places > 0;
    for (let i = 0; i < n; i++) this.play('plate', { dt: dt + i * 0.125, rate: semi(up ? [0, 2, 4, 7][i] : [0, -2, -3, -5][i]), pan: -0.1 + i * 0.06, force: true });
    return n * 0.125 + this.play(up ? 'up' : 'down', { dt: dt + n * 0.125 + 0.02, force: true });
  }
}
