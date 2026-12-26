// Cozinha de sons: gera cada som uma vez, fora da linha principal, na ordem em que o jogo vai precisar.
// Começa antes do primeiro toque (gerar não depende do AudioContext) e serve a qualquer contexto depois.
import { cook } from './recipes.js';
import { kBlocks, loudest } from './dsp.js';
import { MEASURED } from './palette.js';

export const RATE = 44100;
const AHEAD = 2;               // pedidos no worker ao mesmo tempo: poucos, para a ordem poder mudar
const PATIENCE = 9000;         // ms sem nenhuma resposta do worker: volta para a linha principal

/** Gera um som e mede o volume dele, quando a tabela pede volume em LUFS. Roda no worker ou na página. */
export function make(name) {
  const made = cook(name, RATE);
  if (made && MEASURED.has(name)) { const b = kBlocks(made.channels, made.rate); made.loud = { short: loudest(b, 0.1), long: loudest(b, 0.4) }; }
  return made;
}

export class Bank {
  constructor() {
    this.raw = new Map(); this.buffers = new Map(); this.loud = {}; this.bad = new Set();
    this.queue = []; this.sent = new Set(); this.worker = null; this.restUntil = 0;
    this.rest = 2.5;                  // sem worker: descanso entre dois sons, em vezes o custo do último
    this.onDrop = () => {};           // o worker não vingou
    this.log = [];                    // [nome, ms desde o começo]: a bancada lê para medir a fila
    this.born = typeof performance === 'undefined' ? 0 : performance.now();
  }
  ready(name) { return this.buffers.has(name) || this.raw.has(name); }
  keep(name, made) {
    if (!made) { this.bad.add(name); return; }
    this.raw.set(name, made);
    if (made.loud) this.loud[name] = made.loud;
    this.log.push([name, Math.round(performance.now() - this.born)]);
  }
  /** Som pronto para tocar em `ctx`; now: gera na hora se ainda não existir (só bancada e sons minúsculos). */
  buffer(name, ctx, now = false) {
    const done = this.buffers.get(name);
    if (done) return done;
    if (!this.raw.has(name)) { if (!now || this.bad.has(name)) return null; this.keep(name, make(name)); }
    const made = this.raw.get(name);
    if (!made) return null;
    const b = ctx.createBuffer(made.channels.length, made.channels[0].length, made.rate);
    made.channels.forEach((d, i) => b.copyToChannel(d, i));
    this.buffers.set(name, b); this.raw.delete(name);
    return b;
  }
  /** Pede sons. Quem pede por último passa na frente, a menos que diga que pode esperar. */
  want(names, later = false) {
    const mine = [...new Set(names)].filter((n) => !this.ready(n) && !this.sent.has(n) && !this.bad.has(n));
    if (!mine.length) return;
    if (later) { const has = new Set(this.queue); this.queue.push(...mine.filter((n) => !has.has(n))); } else { const has = new Set(mine); this.queue = [...mine, ...this.queue.filter((n) => !has.has(n))]; }
    this.feed();
  }
  /** Esquece um som: canto que já passou não ocupa memória. */
  drop(name) { this.buffers.delete(name); this.raw.delete(name); }
  feed() {
    if (!this.worker) return;
    while (this.sent.size < AHEAD && this.queue.length) {
      const name = this.queue.shift();
      if (this.ready(name)) continue;
      this.sent.add(name);
      this.worker.postMessage(name);
    }
  }
  /** Liga o worker. Se o navegador ou a página não deixar, a fila anda em idle(). */
  useWorker(url) {
    try {
      const w = this.worker = new Worker(url, { type: 'module' });
      const drop = () => { if (this.worker !== w) return; this.worker = null; this.queue = [...this.sent, ...this.queue]; this.sent.clear(); w.terminate(); this.onDrop(); };
      const watch = setTimeout(drop, PATIENCE);
      w.onmessage = ({ data }) => {
        clearTimeout(watch);
        this.sent.delete(data.name);
        if (!this.ready(data.name)) this.keep(data.name, data.made);
        this.feed();
      };
      w.onerror = (ev) => { ev.preventDefault?.(); clearTimeout(watch); drop(); };
    } catch { this.worker = null; }
  }
  /** Sem worker: um som por vez, descansando entre eles, para a cena não engasgar. */
  idle() {
    if (this.worker || !this.queue.length) return;
    const t = performance.now();
    if (t < this.restUntil) return;
    const name = this.queue.shift();
    if (!this.ready(name)) this.keep(name, make(name));
    this.restUntil = performance.now() + Math.max(20, (performance.now() - t) * this.rest);
  }
}
