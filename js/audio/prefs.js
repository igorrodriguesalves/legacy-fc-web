// Preferências de som, guardadas no aparelho. A chave v1 (volume, mudo, narração) é aproveitada uma vez.
import { clamp } from './dsp.js';

const KEY = 'legacyfc.audio.v2', OLD = 'legacyfc.audio.v1';
export const GROUPS = ['master', 'crowd', 'drums', 'fx', 'ui', 'music'];
const guess = () => { try { return matchMedia('(pointer: coarse)').matches ? 'speaker' : 'phones'; } catch { return 'speaker'; } };

export function loadPrefs() {
  const p = { mix: { master: 1, crowd: 0.8, drums: 0.8, fx: 0.8, ui: 0.8, music: 0.6 }, muted: false, music: false, narration: false, vibration: true, output: guess() };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)), old = saved ? null : JSON.parse(localStorage.getItem(OLD));
    const from = saved || old || {};
    for (const g of GROUPS) if (Number.isFinite(from.mix?.[g])) p.mix[g] = clamp(from.mix[g]);
    if (from.mix && !Number.isFinite(from.mix.drums) && Number.isFinite(from.mix.crowd)) p.mix.drums = p.mix.crowd;      // a bateria morava no volume da torcida
    if (old && Number.isFinite(old.volume) && Math.abs(old.volume - 0.8) > 0.001) p.mix.master = clamp(old.volume);     // 0,8 era o padrão de fábrica
    for (const k of ['muted', 'music', 'narration', 'vibration']) if (typeof from[k] === 'boolean') p[k] = from[k];
    if (from.output === 'speaker' || from.output === 'phones') p.output = from.output;
  } catch { /* sem armazenamento ou guardado com defeito: vale o padrão */ }
  return p;
}
export function savePrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem armazenamento */ } }
