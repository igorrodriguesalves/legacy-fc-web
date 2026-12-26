// Hora do dia na maquete do clube: escolha do jogador, guardada no aparelho (fora do save). Sem Three.js: a tela de Ajustes importa daqui.
//   skyPref.mode   'auto' (relógio do aparelho) | 'manha' | 'tarde' | 'noite'
const KEY = 'legacyfc.ceu.v1';
export const SKY_MODES = ['auto', 'manha', 'tarde', 'noite'];
const FIXED = { manha: 8.4, tarde: 15, noite: 21 };
const listeners = new Set();

export const skyPref = { mode: 'tarde' };      // padrão: clube sempre legível; quem quiser o relógio do aparelho escolhe Automática em Ajustes → Tela
/** Escolha do jogador. Avisa a cena na hora. */
export function setSkyMode(mode) {
  if (!SKY_MODES.includes(mode)) return;
  skyPref.mode = mode;
  try { localStorage.setItem(KEY, JSON.stringify({ mode })); } catch { /* ok */ }
  for (const fn of [...listeners]) try { fn(skyPref); } catch (err) { console.error(err); }
}
/** Avisa quando a escolha muda. Devolve quem cancela. */
export function onSkyMode(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Hora da maquete agora (0 a 24): a do relógio de quem joga, ou a fixa escolhida. */
export function clubHour(now = new Date()) { return FIXED[skyPref.mode] ?? now.getHours() + now.getMinutes() / 60; }

try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && SKY_MODES.includes(s.mode)) skyPref.mode = s.mode; } catch { /* sem armazenamento: fica o padrão */ }
