// Movimento que explica o que mudou: quem saiu sai, quem entrou entra, quem ficou desliza até o lugar novo.
// Tudo é enfeite por cima de um estado já decidido: sem animação (ou com "reduzir movimento") a tela fica pronta na hora.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRING = 'cubic-bezier(.32, 1.42, .5, 1)', EASE = 'cubic-bezier(.22, .8, .22, 1)';
const play = (el, frames, opts) => (el && el.animate && !calm() ? el.animate(frames, opts) : null);

/** Sai de cena e só então resolve. dir: para onde vai (-1 esquerda, 1 direita). */
export async function leave(els, dir = -1, ms = 190) {
  const list = [].concat(els).filter(Boolean).map((el, i) => play(el, [{}, { transform: `translateX(${dir * 46}px)`, opacity: 0 }], { duration: ms, delay: i * 35, easing: 'ease-in', fill: 'forwards' })).filter(Boolean);
  if (list.length) await Promise.race([Promise.all(list.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, ms + 400))]);
}
/** Refaz a lista e desliza cada item (sel, com chave data-<key>) do lugar antigo para o novo. O que é novo entra pela direita. */
export function flip(box, sel, key, change) {
  const old = new Map([...box.querySelectorAll(sel)].map((el) => [el.dataset[key], el.getBoundingClientRect()]));
  change();
  if (calm()) return;
  let fresh = 0;
  for (const el of box.querySelectorAll(sel)) {
    const a = old.get(el.dataset[key]);
    if (!a) { play(el, [{ transform: 'translateX(34px)', opacity: 0 }, {}], { duration: 340, delay: 60 + 45 * fresh++, easing: SPRING, fill: 'backwards' }); continue; }
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 1) play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, {}], { duration: 360, easing: EASE });
  }
}
/** O elemento nasce no centro de onde foi tocado e voa até o lugar dele. */
export function fly(el, from) {
  if (!from || !from.width) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  // só anda e encolhe por igual: esticar entortaria a letra
  play(el, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(.94)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: EASE });
}
/** Conta de a até b no próprio texto. */
export function count(el, a, b, ms = 900) {
  el.textContent = b;
  if (calm() || a === b || !globalThis.requestAnimationFrame) return;
  const t0 = performance.now();
  const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); el.textContent = Math.round(a + (b - a) * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); };
  el.textContent = a;
  requestAnimationFrame(tick);
  setTimeout(() => { el.textContent = b; }, ms + 80);
}
