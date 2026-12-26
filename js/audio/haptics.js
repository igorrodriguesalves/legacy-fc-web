// Vibração curta nos momentos fortes. iPhone não tem a API na página: ali nada acontece.
const PATTERNS = {
  goal: [35, 45, 35, 45, 150], 'goal-against': [160], 'final-whistle': [60, 70, 60, 70, 180],
  win: [40, 60, 90], loss: [120], draw: [50, 60, 50], promoted: [40, 60, 40, 60, 40, 60, 220], title: [60, 70, 60, 70, 60, 70, 320], relegated: [240],
  'plim-up': [30, 40, 60], 'plim-down': [90], decision: [80],
};
export const canVibrate = () => { try { return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches; } catch { return false; } };
/** O navegador só vibra depois de um gesto do jogador; antes disso, chamar já vira aviso no console. */
const touched = () => { const a = navigator.userActivation; return a ? a.hasBeenActive : gestured; };
let last = -1e9, gestured = false;
if (typeof document !== 'undefined') for (const t of ['pointerup', 'keydown']) document.addEventListener(t, () => { gestured = true; }, { capture: true, once: true, passive: true });
export function buzz(name) {
  const p = PATTERNS[name];
  if (!p || !canVibrate() || document.hidden || !touched()) return false;
  const now = performance.now();
  if (now - last < 700) return false;                 // dois momentos colados: vale o primeiro
  try { last = now; return navigator.vibrate(p); } catch { return false; }
}
export function stopBuzz() { try { if (canVibrate() && touched()) navigator.vibrate(0); } catch { /* ok */ } }
