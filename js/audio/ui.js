// Liga a interface ao som sem espalhar chamadas: um ouvinte no documento para os gestos e observadores para folhas,
// avisos e altura do painel. Um elemento pode escolher o próprio som com data-sound="nome", ou calar com data-sound="none".
//
// O contato soa na hora do toque; a consequência (folha que abriu, comando que deu certo ou não) entra logo depois.
// Quando um gesto só causa várias consequências, toca a mais importante.
/** Quem abre a conversa com o auxiliar ou anda no tutorial. */
const AIDE = '#ask-assistant, .tt-mini, .tt-layer [data-act]';
const PRESS = 'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [data-sound]';
const RANK = ['prize', 'error', 'deny', 'care', 'dilemma', 'assist', 'good', 'open', 'confirm', 'close'];
const TAB_NOTES = [0, 2, 5, 7, 9];                       // cada aba tem a sua nota
const semi = (n) => 2 ** (n / 12);
import { hearTalk } from './talkroom.js';

let api = null, gesture = null, lastHandle = -1e9;
const slid = new WeakMap();

/** Uma consequência: dentro de um gesto espera as outras; fora dele toca já. Devolve false se ninguém está ouvindo. */
export function outcome(name) {
  if (gesture) gesture.found.add(name); else if (!api) return false; else if (name !== 'prize') api.play(name);
  return true;
}
function flush() {
  const g = gesture;
  gesture = null;
  if (!g) return;
  if (g.found.has('prize')) return;                      // a recompensa já está tocando
  const asked = [...g.found].find((n) => !RANK.includes(n)), best = asked || RANK.find((n) => g.found.has(n));      // pedido direto da tela vem antes
  if (best) api.play(best);
}
function begin(first) {
  if (gesture) flush();
  gesture = { found: new Set(first ? [first] : []) };
  setTimeout(flush, 0);                                  // depois dos ouvintes do clique e dos observadores
}

function onPress(e) {
  api.unlock();
  const el = e.target.closest?.(PRESS);
  if (!el) return;
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') { api.play('deny'); return; }
  const own = e.target.closest('[data-sound]')?.dataset.sound;
  if (own) { begin(); if (own !== 'none') api.play(own); return; }
  if (el.matches('.panel__handle')) { lastHandle = e.timeStamp; begin(); return; }
  const checked = el.getAttribute('aria-checked'), pressed = el.getAttribute('aria-pressed');
  if (checked != null) { begin(); api.play(checked === 'true' ? 'off' : 'on'); return; }
  if (el.matches('.tab')) {
    const all = [...el.parentElement.querySelectorAll('.tab')], i = all.indexOf(el);
    begin();
    if (el.matches('.tab--match')) api.warm?.();              // vai ter jogo: busca as gravações do estádio
    if (el.getAttribute('aria-current')) api.play('tap'); else api.play('tab', { rate: semi(TAB_NOTES[i % 5]), pan: ((i + 0.5) / all.length - 0.5) * 0.6 });
    return;
  }
  if (el.closest('.viewbar')) { begin(); api.play(el.classList.contains('is-off') ? 'on' : 'select'); return; }
  if (pressed != null) { begin(); api.play(pressed === 'true' ? 'tap' : 'select'); return; }
  if (el.matches(AIDE)) { begin('assist'); return; }
  const closes = el.closest('.sheet__head') || el.matches('.cine');
  begin(el.matches('.btn--primary') ? 'confirm' : el.matches('.cine') ? 'close' : null);
  if (!closes) api.play('tap');
}
function onSlide(e) {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || el.type !== 'range' || el.dataset.sound === 'none') return;
  const min = Number(el.min) || 0, max = Number(el.max) || 100, v = (Number(el.value) - min) / Math.max(1e-6, max - min), was = slid.get(el);
  if (was != null && Math.abs(v - was) < 0.034) return;
  slid.set(el, v);
  api.play('slide', { rate: 0.82 + v * 0.62 });
}
function onChange(e) {
  const el = e.target;
  if (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && ['checkbox', 'radio', 'color'].includes(el.type))) api.play('select');
}

const TOAST = { '--good': 'good', '--warn': 'deny', '--bad': 'error' };
function onToast(el) {
  const tint = el.dataset?.kind ? '--' + el.dataset.kind : (/--\w+/.exec(el.querySelector?.('.tile')?.style.getPropertyValue('--tile') || '') || [])[0];
  if (TOAST[tint]) outcome(TOAST[tint]);
}
function watch() {
  const closing = new MutationObserver((list) => {
    for (const { target } of list) if (target.classList.contains('is-closing') && !target.dataset.heard) { target.dataset.heard = '1'; outcome('close'); api.reading?.(!!document.querySelector('.sheet-layer:not(.is-closing)')); }
  });
  const toasts = new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) onToast(n); });
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.classList.contains('sheet-layer')) {
        api.reading?.(true);                                   // alguém vai ler ou conversar: o mundo abaixa a voz
        if (n.classList.contains('sheet-layer--talk')) { const off = hearTalk(n, api), gone = new MutationObserver(() => { if (n.isConnected && !n.classList.contains('is-closing')) return; gone.disconnect(); off(); }); gone.observe(n, { attributes: true, attributeFilter: ['class'] }); gone.observe(document.body, { childList: true }); }
        closing.observe(n, { attributes: true, attributeFilter: ['class'] });
        outcome(n.querySelector('[data-open-sound]')?.dataset.openSound || (n.querySelector('.tt-gate') ? 'care' : n.querySelector('.dilemma__option') ? 'dilemma' : 'open'));      // data-open-sound: a folha escolhe o som de chegada
      } else if (n.classList.contains('toasts')) { toasts.observe(n, { childList: true }); for (const c of n.children) onToast(c); }
    }
  }).observe(document.body, { childList: true });
  // altura do painel: só soa quando foi a mão que mexeu na alça
  const ORDER = ['peek', 'half', 'full'], ui = document.getElementById('ui');
  if (ui) {
    new MutationObserver((list) => {
      const m = list.find((x) => x.target.classList.contains('panel') && x.oldValue && x.oldValue !== x.target.dataset.pos);
      if (m && performance.now() - lastHandle < 900) outcome(ORDER.indexOf(m.target.dataset.pos) > ORDER.indexOf(m.oldValue) ? 'open' : 'close');
    }).observe(ui, { subtree: true, attributes: true, attributeFilter: ['data-pos'], attributeOldValue: true });
  }
}

let wired = false;
/** api: { unlock(), play(nome, opções) }. Chamar uma vez. */
export function listen(to) {
  api = to;
  if (wired || typeof document === 'undefined') return;
  wired = true;
  document.addEventListener('click', onPress, true);
  // o navegador só libera som dentro de um gesto; o dedo que sai da tela já conta, e chega antes do clique
  for (const type of ['pointerup', 'touchend', 'keydown']) document.addEventListener(type, () => api.unlock(), { capture: true, passive: true });
  document.addEventListener('pointerup', (e) => { if (e.target.closest?.('.panel__handle')) lastHandle = performance.now(); }, { capture: true, passive: true });
  document.addEventListener('input', onSlide, true);
  document.addEventListener('change', onChange, true);
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch, { once: true });
}
