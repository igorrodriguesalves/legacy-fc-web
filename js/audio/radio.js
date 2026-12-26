// Narração de rádio. Dentro do Claude fala pelo recurso `tts`; em qualquer outro lugar, pela voz do próprio aparelho
// (speechSynthesis). Sem nenhum dos dois, a opção some e nada falha.
// A fila tem uma vaga: frase que esperou demais é descartada, porque narração atrasada estraga o lance seguinte.
const FRESH = 4000;            // ms que uma frase ainda vale esperando a vez
const STUCK = 14000;           // ms: navegador que nunca avisa o fim da fala
const URGENT = /^\s*(gol|é gol|golaço|acabou|fim de jogo)/i;

/** Voz do aparelho. */
function deviceVoice() {
  const synth = typeof window !== 'undefined' && window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return null;
  let voices = [], keep = null;
  const load = () => { try { voices = synth.getVoices() || []; } catch { voices = []; } };
  load();
  try { if (synth.addEventListener) synth.addEventListener('voiceschanged', load); else synth.onvoiceschanged = load; } catch { /* lista fixa */ }
  const tag = (v) => String(v.lang || '').replace('_', '-').toLowerCase();
  /** pt-BR primeiro, e entre elas a que o aparelho roda sem internet; na falta, qualquer português. */
  const pick = () => {
    const br = voices.filter((v) => tag(v) === 'pt-br'), pt = br.length ? br : voices.filter((v) => tag(v).startsWith('pt'));
    return pt.find((v) => v.localService && v.default) || pt.find((v) => v.localService) || pt[0] || null;
  };
  return {
    kind: 'device',
    /** Há vozes instaladas, mas nenhuma em português: melhor calada do que lendo com sotaque errado. */
    get mute() { return voices.length > 0 && !pick(); },
    say(text, { volume, urgent }) {
      return new Promise((done) => {
        if (this.mute) { done(); return; }
        const u = keep = new window.SpeechSynthesisUtterance(text), voice = pick();      // guardada: sem referência, há navegador que perde o aviso de fim
        if (voice) u.voice = voice;
        u.lang = voice ? voice.lang.replace('_', '-') : 'pt-BR';
        u.rate = urgent ? 1.12 : 1.2; u.pitch = urgent ? 1.18 : 0.96; u.volume = volume;      // locutor: rápido e firme; no gol, mais alto e mais solto
        const end = () => { if (keep === u) keep = null; done(); };
        u.onend = end; u.onerror = end;
        if (synth.paused) synth.resume();
        synth.speak(u);
      });
    },
    stop() { keep = null; synth.cancel(); },
    /** iPhone só fala depois de uma frase pedida dentro de um toque: esta é vazia. */
    prime() { const u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'pt-BR'; synth.speak(u); },
  };
}
const claudeVoice = (tts, refused) => ({
  kind: 'claude', mute: false,
  async say(text, { urgent }) { try { await tts.speak(text, { language: 'pt-BR', rate: urgent ? 1.1 : 1.15 }); } catch (err) { if (err && err.code === 'not_granted') refused(); } },
  stop() { const p = tts.stop(); if (p && p.catch) p.catch(() => {}); },
  prime() {},
});

export class Radio {
  /** onAir(bool): começou ou acabou de falar. onChange(): a disponibilidade mudou. */
  constructor({ onAir = () => {}, onChange = () => {} } = {}) {
    this.onAir = onAir; this.onChange = onChange;
    this.voice = null; this.waiting = null; this.busy = 0; this.turn = 0; this.primed = false;
    this.ready = this.find();
  }
  async find() {
    const { claude } = globalThis;
    let tts = null;
    if (claude && typeof claude.use === 'function') { try { tts = await claude.use('tts'); } catch { tts = null; } }
    try { this.voice = tts ? claudeVoice(tts, () => { this.voice = null; this.onChange(); }) : deviceVoice(); } catch { this.voice = null; }
    this.onChange();
  }
  get available() { return !!this.voice; }
  /** A voz existe, mas não fala português. */
  get wrongTongue() { return !!this.voice && this.voice.mute; }
  /** Dentro de um toque: libera a voz no iPhone. */
  prime() { if (this.primed || !this.voice) return; this.primed = true; try { this.voice.prime(); } catch { /* segue mudo */ } }

  say(text, volume = 1) {
    if (!this.voice || !text) return;
    const item = { text: String(text), at: performance.now(), volume: Math.max(0, Math.min(1, volume)), urgent: URGENT.test(text) };
    if (this.busy && item.urgent) {                                // gol interrompe qualquer assunto
      this.cut();
      const me = this.busy = ++this.turn;
      setTimeout(() => { if (this.busy === me) this.speak(item); }, 80);      // há navegador que engole a fala pedida logo depois do cancelamento
      return;
    }
    if (this.busy) { this.waiting = item; return; }                // só uma espera; a mais nova toma o lugar
    this.speak(item);
  }
  async speak(item) {
    const me = this.busy = ++this.turn;
    this.onAir(true);
    let timer = 0;
    try { await Promise.race([this.voice.say(item.text, item), new Promise((r) => { timer = setTimeout(() => { if (this.busy === me) this.mute(); r(); }, STUCK); })]); } catch { /* sem voz: silêncio */ }
    clearTimeout(timer);
    if (this.busy !== me) return;                                  // foi cortada: quem cortou já cuidou do resto
    this.busy = 0;
    const next = this.waiting;
    this.waiting = null;
    if (next && this.voice && performance.now() - next.at < FRESH) this.speak(next); else this.onAir(false);
  }
  mute() { try { this.voice?.stop(); } catch { /* ok */ } }
  cut() { this.busy = 0; this.waiting = null; this.mute(); }
  stop() { const was = this.busy; this.cut(); if (was) this.onAir(false); }
}
