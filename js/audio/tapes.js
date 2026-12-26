// Gravações: vagas que assets/audio/manifesto.json preenche com zero ou mais arquivos. Vaga com arquivo toca a gravação,
// sorteando entre os arquivos dela; vaga vazia, arquivo que falta ou que não decodifica deixam a síntese no lugar.
// Cada trecho entra no volume da síntese que substitui, então a mixagem não muda quando chega um arquivo novo.
import { kBlocks, loudest, loopify, clamp } from './dsp.js';

const group = (n, k) => Array.from({ length: k }, (_, i) => `${n}-${i + 1}`);
/**
 * sons: nomes do catálogo que a vaga substitui. quando: em que momento baixar ('jogo' = ao entrar na partida, 'clube', 'toque' =
 * depois do primeiro gesto). lufs: volume de referência, medido na síntese; curto: janela de 0,1 s em vez de 0,4 s. laco: roda sem parar.
 */
export const SLOTS = {
  'estadio-cama': { sons: ['laco'], quando: 'jogo', lufs: -14.5, laco: true }, 'estadio-cama-pequeno': { sons: ['burburinho-perto'], quando: 'jogo', lufs: -13, laco: true },
  gol: { sons: ['gol'], quando: 'jogo', lufs: -8.9 }, 'gol-pequeno': { sons: ['gol-pouca'], quando: 'jogo', lufs: -10.2 },
  vaia: { sons: ['vaia'], quando: 'jogo', lufs: -10.2 }, 'vaia-pequena': { sons: ['vaia-pouca'], quando: 'jogo', lufs: -10.9 },
  'quase-gol': { sons: ['uuh'], quando: 'jogo', lufs: -10.1 }, 'quase-gol-pequeno': { sons: ['uuh-pouca'], quando: 'jogo', lufs: -9.2 },
  aplauso: { sons: ['aplauso'], quando: 'jogo', lufs: -11 }, 'aplauso-pequeno': { sons: ['aplauso-pouca'], quando: 'jogo', lufs: -14.9 },
  bateria: { sons: ['bateria'], quando: 'jogo', lufs: -14, laco: true }, 'bateria-cheia': { sons: ['bateria-cheia'], quando: 'jogo', lufs: -14, laco: true },
  bafo: { sons: ['bafo'], quando: 'jogo', lufs: -10 }, risada: { sons: ['risada'], quando: 'jogo', lufs: -10 }, 'bola-murcha': { sons: ['bola-murcha'], quando: 'jogo', lufs: -14 },
  rojao: { sons: group('rojao', 3), quando: 'jogo', lufs: -8.3, curto: true }, bomba: { sons: ['bomba-1'], quando: 'jogo', lufs: -6, curto: true },
  apito: { sons: ['apito-curto'], quando: 'jogo', lufs: -4.4, curto: true }, 'apito-longo': { sons: ['apito-longo', 'apito-medio'], quando: 'jogo', lufs: -5 },
  passe: { sons: ['toque'], quando: 'jogo', lufs: -10.8, curto: true }, chute: { sons: ['chute'], quando: 'jogo', lufs: -10.5, curto: true },
  defesa: { sons: ['luva'], quando: 'jogo', lufs: -13.3, curto: true }, trave: { sons: ['trave'], quando: 'jogo', lufs: -10.2, curto: true }, rede: { sons: ['rede'], quando: 'jogo', lufs: -9.5, curto: true },
  caixa: { sons: ['caixa-1', 'caixa-2', 'caixa-cheia'], quando: 'clube', lufs: -5, curto: true }, sala: { sons: ['sala-imprensa'], quando: 'clube', lufs: -12.7, laco: true }, conversa: { sons: ['burburinho'], quando: 'clube', lufs: -12.6, laco: true },
  ...Object.fromEntries(Object.entries({
    toque: group('ui-toque', 4), aba: group('ui-aba', 3), abrir: group('ui-abre', 2), fechar: group('ui-fecha', 2), ligar: ['ui-liga'], desligar: ['ui-desliga'], escolher: group('ui-escolhe', 3),
    deslizar: group('ui-catraca', 2), confirmar: group('ui-confirma', 3), negar: group('ui-nega', 2), erro: ['ui-erro'], aviso: ['ui-bom'],
  }).map(([k, sons]) => [k, { sons, quando: 'toque', lufs: -10, curto: true }])),
};
const OWNER = Object.fromEntries(Object.entries(SLOTS).flatMap(([id, s]) => s.sons.map((n) => [n, id])));
const LONGEST = 90;            // segundos: teto por trecho, para a memória do celular

export class Tapes {
  /** base: pasta das gravações, com o manifesto dentro. */
  constructor(ctx, base) { this.ctx = ctx; this.base = base; this.slots = {}; this.clips = {}; this.jobs = {}; this.turn = {}; this.cache = {}; this.errors = []; }

  /** Lê o manifesto uma vez. Sem ele, tudo é síntese. */
  open() {
    this.opening ??= (async () => {
      try {
        const res = await fetch(new URL('manifesto.json', this.base));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const { vagas } = await res.json();
        for (const [id, list] of Object.entries(vagas || {})) if (SLOTS[id] && Array.isArray(list)) this.slots[id] = list.filter((c) => c && typeof c.arquivo === 'string');
      } catch (err) { console.info('Manifesto de gravações indisponível, uso a síntese:', err && err.message); }
    })();
    return this.opening;
  }
  /** Baixa as vagas de um momento. Pode chamar quantas vezes quiser: cada arquivo vem uma vez só. */
  async load(when) { await this.open(); await Promise.all(Object.keys(this.slots).filter((id) => SLOTS[id].quando === when).map((id) => this.fill(id))); }
  fill(id) { return (this.jobs[id] ??= Promise.all((this.slots[id] || []).map((c) => this.fetch(c.arquivo).then((b) => this.add(id, b, c)).catch((err) => { this.errors.push(c.arquivo); console.info(`Gravação "${c.arquivo}" indisponível, uso a síntese:`, err && err.message); })))); }
  fetch(file) {
    return (this.cache[file] ??= (async () => {
      const res = await fetch(new URL(file, this.base));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return this.decode(await res.arrayBuffer());
    })());
  }
  decode(bytes) { return new Promise((ok, no) => { const p = this.ctx.decodeAudioData(bytes, ok, no); if (p && p.catch) p.catch(no); }); }
  /** Corta, emenda e nivela um trecho e o põe na vaga. c: { inicio, fim, ganho (dB), emenda (s), peso (quantas vezes mais ele sai no sorteio) }. */
  add(id, buffer, { inicio = 0, fim = null, ganho = 0, emenda = 1, peso = 1 } = {}) {
    const slot = SLOTS[id], sr = buffer.sampleRate, a = Math.round(clamp(inicio, 0, buffer.duration) * sr), b = Math.round(Math.min(fim || Infinity, buffer.duration, inicio + LONGEST) * sr);
    if (b - a < sr * 0.01) throw new Error('trecho vazio');
    let ch = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i).slice(a, b));
    if (slot.laco && emenda > 0) { const over = Math.min(emenda, (b - a) / sr / 3); ch = ch.map((d) => loopify(d, sr, over)); }
    else if (!slot.laco) for (const d of ch) for (let i = 0, n = Math.min(Math.round(sr * 0.004), d.length >> 2); i < n; i++) { if (i < 24) d[i] *= i / 24; d[d.length - 1 - i] *= i / n; }     // sem estalo no corte
    const now = loudest(kBlocks(ch, sr), slot.curto ? 0.1 : 0.4), g = Math.min(20, 10 ** ((slot.lufs + ganho - now) / 20));
    if (!Number.isFinite(g) || now < -70) throw new Error('trecho em silêncio');
    const out = this.ctx.createBuffer(ch.length, ch[0].length, sr);
    ch.forEach((d, i) => { for (let k = 0; k < d.length; k++) d[k] *= g; out.copyToChannel(d, i); });
    out.peso = Math.max(0.1, Number(peso) || 1);
    (this.clips[id] ??= []).push(out);
    return { out, medido: now, ganho: 20 * Math.log10(g) };
  }
  /** Gravação para um som do catálogo, ou null. Sorteia pelo peso; só o arquivo de peso maior que 1 pode sair duas vezes seguidas. */
  get(name) {
    const id = OWNER[name], list = id && this.clips[id];
    if (!list || !list.length) return null;
    const pool = list.length < 2 ? list : list.filter((b) => b.peso > 1 || b !== this.turn[id]);
    let x = Math.random() * pool.reduce((s, b) => s + b.peso, 0), pick = pool[0];
    for (const b of pool) { pick = b; if ((x -= b.peso) < 0) break; }
    return (this.turn[id] = pick);
  }
  has(name) { const list = this.clips[OWNER[name]]; return !!(list && list.length); }
  loud(name) { const v = SLOTS[OWNER[name]].lufs; return { short: v, long: v }; }
}
