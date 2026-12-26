// Atalhos de teclado, dicas ao passar o mouse e tela cheia (contrato, seção 21).
//
//   const off = registerKeys([{ key: 's', label: 'Substituição', group: 'Partida', run: () => …, when: () => true }]);   // off() no unmount
//
// key: letra minúscula, dígito, 'space', 'enter', 'home', '?', 'f10'… Vários: ['space', 'enter']. show: como aparece na ajuda.
// when: só vale quando devolver verdade. sheet: true = vale também com folha aberta. O último registrado ganha.
// Botão com data-act já tem atalho pronto aqui embaixo (ACTS): a tela não precisa registrar nada.
import { h, icon, openSheet, openSheetCount } from './kit.js';

const KEY = 'legacyfc.teclado.v1';
const desktop = () => document.documentElement.hasAttribute('data-desk');
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* ok */ }
export const keysOn = () => on;
export function setKeysOn(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ok */ } }

const bank = [];
export function registerKeys(list) {
  const mine = (Array.isArray(list) ? list : [list]).map((k) => ({ group: 'Geral', ...k, keys: [].concat(k.key) }));
  bank.push(...mine);
  return () => mine.forEach((k) => { const i = bank.indexOf(k); if (i >= 0) bank.splice(i, 1); });
}

// ---------- botões da tela ----------
const visible = (el) => !!el && !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const find = (sel) => { const all = [...document.querySelectorAll(sel)].filter(visible); return all[all.length - 1] || null; };
/** Aciona o botão visível que casa com o seletor. Devolve false se não há. */
export function click(sel) { const el = find(sel); if (!el) return false; el.click(); return true; }

const live = () => !!document.querySelector('.is-immersive') && !!find('[data-act="pause"]');
const act = (key, name, label, extra) => ({ key, label, group: 'Partida', when: () => !!find(`[data-act="${name}"]`), run: () => click(`[data-act="${name}"]`), ...extra });
const NEXT = ['[data-key="next"]', '[data-act="second"]', '[data-act="resume"]', '[data-act="close"]', '[data-act="continue"]', '[data-act="next"]', '[data-act="play"]', '#go-match', '#btn-continue'];
const ACTION = '.sheet__actions .btn--primary';
const safeNext = (el) => el.dataset.key === 'next' || (desktop() ? /^(Continuar|Começar o 2º tempo|Vamos lá|Entendi)$/ : /^(Continuar|Começar o|Vamos lá|Entendi)/).test(el.textContent.trim());
/** O botão que toca o jogo para a frente. Numa folha, só o que não gasta nada: data-key="next" ou um rótulo de seguir. */
function nextButton() {
  if (openSheetCount()) {
    const top = [...document.querySelectorAll('.sheet-layer:not(.is-closing)')].pop(), b = top && [...top.querySelectorAll('[data-key="next"], .sheet__actions .btn--primary')].filter(visible)[0];
    return b && safeNext(b) ? b : null;
  }
  for (const s of NEXT) { const b = find(s); if (b) return b; }
  return null;
}

// Trava do avanço: um toque anda uma tela só. Vale o intervalo mínimo, a tecla precisa ter sido solta e nada pode estar esperando resposta.
const GAP = 450;
let lastNext = -1e4, released = true, waiting = () => false;
/** A casca diz quando há pergunta na fila (dilema que ainda não abriu): enquanto houver, Espaço e Enter não avançam. */
export function holdNext(fn) { waiting = fn; }
const isNext = (el) => !!el && (NEXT.some((s) => el.matches(s)) || (desktop() && el.matches(ACTION) && safeNext(el)));
/** Desde quando cada botão de avançar está na tela: quem apertou antes de ver o botão não queria apertá-lo. */
const since = new WeakMap();
const buttons = NEXT.join(','), deskButtons = buttons + ',' + ACTION;
const notice = () => { for (const b of document.querySelectorAll(desktop() ? deskButtons : buttons)) if (!since.has(b)) since.set(b, performance.now()); };
new MutationObserver(notice).observe(document.body, { childList: true, subtree: true });
const mayNext = (b, at) => released && at - lastNext >= GAP && at - (since.get(b) ?? at - GAP) >= GAP && (openSheetCount() > 0 || !waiting());
document.addEventListener('click', (e) => { if (isNext(e.target.closest?.('button'))) lastNext = performance.now(); }, true);      // clique e tecla contam juntos
addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') released = true; }, true);
addEventListener('blur', () => { released = true; });

registerKeys([
  { key: ['space', 'enter'], show: 'Espaço', label: 'Continuar ou jogar; na partida, pausar', group: 'Geral', sheet: true, when: () => !!nextButton() || live(), run: (e) => { if (document.querySelector('.cine:not(.is-out)')) return click('.cine:not(.is-out)'); const b = nextButton(); if (b) { if (!mayNext(b, e.timeStamp)) return; lastNext = performance.now(); released = false; b.click(); } else if (!openSheetCount()) click('[data-act="pause"]'); } },
  act('p', 'pause', 'Pausar e continuar'),
  ...[1, 2, 4].map((n) => ({ key: String(n), label: `Velocidade ${n}×`, group: 'Partida', when: live, run: () => click(`[data-speed="${n}"]`) })),
  act('s', 'sub', 'Substituição'),
  act('v', 'camera', 'Trocar a câmera'),
  act('r', 'replays', 'Ligar ou desligar os replays'),
  { key: 'j', label: 'Ocultar ou mostrar o menu', group: 'Partida', desk: true, when: live, run: () => click('.is-solo [data-act="solo-off"]') || click('[data-act="solo"]') },
  act('t', 'round', 'Tabela e rodada ao vivo', { desk: true }),
  { key: 'm', label: 'Ligar ou desligar o som', sheet: true, run: () => { if (!click('[data-act="sound"]')) import('../audio/index.js').then(({ audio }) => { audio.setMuted(!audio.muted); audio.unlock(); }); } },
  { key: 'f', label: 'Tela cheia', sheet: true, when: () => fullscreen.can, run: () => fullscreen.toggle() },
  { key: '?', label: 'Esta lista de atalhos', sheet: true, run: () => openHelp() },
]);
/** Atalhos 1 a 5 das abas; durante a partida os números são da velocidade. */
export const tabKeys = (tabs, { active, go }) => tabs.map((t, i) => ({ key: String(i + 1), label: t.label, group: 'Ir para', when: active, run: () => go(t.id) }));

// ---------- tela cheia ----------
export const fullscreen = {
  get can() { return !!document.fullscreenEnabled; },
  get on() { return !!document.fullscreenElement; },
  toggle() { const p = this.on ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }); p?.catch?.(() => {}); },
};

// ---------- teclado ----------
const typing = (el) => !!el?.closest?.('input:not([type=range], [type=checkbox], [type=radio]), textarea, select, [contenteditable=""], [contenteditable="true"]');
const nameOf = (e) => (e.key === ' ' ? 'space' : e.key.toLowerCase());
const ACROSS = '.segmented, .tabbar, .chips, .screens__opts, .topts, .roles, .swatches, [role="tablist"]', DOWN = '.card--flush, .rows-2, .table, .talks, .dilemma__options, .works';

function arrows(e, el) {
  const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
  if (!dir) return false;
  if (el?.matches?.('input[type=range], .panel__handle')) return false;
  const rail = el?.closest?.('.tabbar') && 'desk' in document.documentElement.dataset;
  const box = el?.closest?.(vertical && !rail ? DOWN : ACROSS);
  if (box) {
    const all = [...box.querySelectorAll('button, a[href]')].filter(visible), i = all.indexOf(el), to = all[i + dir];
    if (i >= 0) { if (to) to.focus(); return true; }
  }
  if (vertical && !(el?.matches?.(':focus-visible') && el !== document.body && !el.matches('.sheet'))) {      // nada escolhido: rola a folha ou o painel
    const pane = find('.sheet-layer:not(.is-closing) .sheet__body') || find('.panel__scroll');
    if (pane && pane.scrollHeight > pane.clientHeight) { pane.scrollBy({ top: dir * 90 }); return true; }
  }
  return false;
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const el = document.activeElement;
  if (typing(el)) return;
  if (arrows(e, el)) { e.preventDefault(); return; }
  if (e.key === 'Escape' && !openSheetCount()) { if (click('.cine:not(.is-out)') || click('#watch-back')) e.preventDefault(); return; }
  const k = nameOf(e), go = k === 'space' || k === 'enter';
  // botão de avançar em foco: o navegador clicaria sozinho (e repetiria com a tecla presa), então a trava vale aqui também
  if (go && isNext(el) && (e.repeat || !mayNext(el, e.timeStamp))) { e.preventDefault(); return; }
  if (go && isNext(el) && el.matches(':focus-visible')) released = false;
  if (!on || e.repeat) return;
  // Espaço e Enter são do controle em foco quando o foco veio do teclado; depois de um clique do mouse, valem como atalho
  if (go && el && el !== document.body && el.matches('button, a[href], input, summary, [role="button"], [tabindex="0"]') && el.matches(':focus-visible')) return;
  const open = openSheetCount() > 0;
  for (let i = bank.length - 1; i >= 0; i--) {
    const b = bank[i];
    if (!b.keys.includes(k) || (b.desk && !desktop()) || (open && !b.sheet) || (b.when && !b.when())) continue;
    e.preventDefault();
    try { b.run(e); } catch (err) { console.error(err); }
    return;
  }
});
/** A tela redesenhou o grupo e o botão em foco sumiu: devolve o foco ao que ficou no lugar dele. */
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button'), box = b?.closest('[role="group"][aria-label], .segmented');
  if (!b || !box || !b.matches(':focus-visible')) return;
  const label = box.getAttribute('aria-label'), at = [...box.querySelectorAll('button')].indexOf(b);
  setTimeout(() => {
    if (b.isConnected || document.activeElement !== document.body || !label) return;
    [...document.querySelectorAll(`[aria-label="${CSS.escape(label)}"]`)].filter(visible)[0]?.querySelectorAll('button')[at]?.focus({ preventScroll: true });
  }, 40);
});

// ---------- ajuda ----------
const SHOW = { space: 'Espaço', enter: 'Enter', home: 'Home' };
function deskHelp(groups) {
  const general = groups.get('Geral');
  general[0] = ['Espaço / Enter', 'Avançar, jogar ou pausar'];
  general.push(['Esc', 'Fechar, voltar ou pular a cena'], ['Tab', 'Próximo controle'], ['Shift + Tab', 'Controle anterior'], ['← → ↑ ↓', 'Percorrer listas e abas ou rolar']);
  // Os atalhos das telas temporárias também aparecem antes de abri-las.
  if (!groups.has('Ir para')) {
    groups.set('Ir para', ['Clube', 'Elenco', 'Jogo', 'Liga', 'Mercado'].map((title, i) => [String(i + 1), title]));
    general.push(['F10', 'Ajustes'], ['A', 'Perguntar ao auxiliar']);
  }
  groups.set('Vitrine', [['Espaço / Enter', 'Pular a câmera'], ['← →', 'Trocar de proposta'], ['C', 'Comparar propostas']]);
  groups.set('Caderno', [['← →', 'Virar a página']]);
  groups.set('Mouse', [['Ponteiro', 'Ver dados do jogador ou o medidor na engrenagem'], ['Clique', 'Abrir a obra'], ['Duplo clique', 'Ver de perto ou voltar à vista geral'], ['Arrastar', 'Mover a maquete ou trocar jogadores'], ['Botão direito', 'Girar a maquete com o arrasto ou usar Alt'], ['Roda', 'Aproximar ou afastar']]);
}
export function openHelp() {
  if (document.querySelector('.keys')) return;
  const groups = new Map(), seen = new Set();
  for (const b of bank) { if (b.desk && !desktop()) continue; const k = b.show || SHOW[b.keys[0]] || b.keys[0].toUpperCase(), id = k + b.group; if (seen.has(id)) continue; seen.add(id); if (!groups.has(b.group)) groups.set(b.group, []); groups.get(b.group).push([k, b.label]); }
  if (desktop()) deskHelp(groups);
  else {
  groups.get('Geral')?.push(['Esc', 'Fechar a folha ou voltar'], ['← → ↑ ↓', 'Andar por abas e listas; rolar o painel'], ['Tab', 'Próximo botão']);
  groups.set('Mouse', [['Clique', 'Abrir a obra'], ['Duplo clique', 'Ver a obra de perto; no chão, ver tudo'], ['Arrastar', 'Mover a maquete'], ['Botão direito', 'Girar (ou Alt e arrastar)'], ['Roda', 'Aproximar e afastar, também na partida']]);
  }
  openSheet({ title: 'Atalhos', content: h('div', { class: 'keys' }, [...groups].map(([name, list]) => h('section', { class: 'card keys__g' }, h('h3', null, name), h('dl', null, list.map(([k, t]) => h('div', null, h('dt', null, h('kbd', null, k)), h('dd', null, t))))))) });
}

// ---------- dicas do mouse ----------
/** O medidor pertence à prévia apenas se já não estava fixado por toque longo. */
export function attachMeterPreview(scene) {
  const gear = document.getElementById('hud-settings');
  let pending = 0, preview = null;
  function end() {
    clearTimeout(pending); pending = 0;
    preview?.close(); preview = null;
  }
  gear.addEventListener('pointerenter', (e) => {
    if (!desktop() || e.pointerType !== 'mouse' || e.buttons || document.getElementById('medidor')) return;
    const id = pending = setTimeout(async () => {
      try {
        const { openMeter } = await import('./medidor.js');
        if (pending === id && desktop() && gear.matches(':hover') && !document.getElementById('medidor')) {
          preview = openMeter(scene);
          preview.el.inert = true;
        }
      } catch (err) { console.info('Medidor:', err?.message); }
    }, 700);
  });
  for (const ev of ['pointerleave', 'pointerdown', 'pointercancel']) gear.addEventListener(ev, end);
  for (const ev of ['keydown', 'blur', 'resize']) window.addEventListener(ev, end);
}
const TIP_KEYS = { pause: 'P', sub: 'S', camera: 'V', replays: 'R', sound: 'M' };
const PLAYERS = '.tok, .bchip, .ftok, [data-tired]';
let tip = null, timer = 0, over = null;
const hush = () => { clearTimeout(timer); over = null; if (tip) { tip.remove(); tip = null; } };
function showTip(el) {
  if (!el.isConnected) return;
  const gear = desktop() && el.id === 'hud-settings';
  const text = gear ? 'Ajustes · Segure para fixar ou fechar o medidor' : el.dataset.tip || el.getAttribute('aria-label') || el.textContent.trim();
  const n = el.closest('.tabbar') ? [...el.parentElement.querySelectorAll('.tab')].indexOf(el) + 1 : 0, k = gear ? 'F10' : n || TIP_KEYS[el.dataset.act];
  tip = h('div', { class: 'tip', 'aria-hidden': 'true' }, text, k && on && h('kbd', null, k));
  document.body.append(tip);
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect(), side = !!el.closest('.tabbar') && r.left < 120;
  const x = side ? r.right + 10 : Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)), y = side ? r.top + r.height / 2 - t.height / 2 : r.bottom + 8 + t.height > innerHeight ? r.top - t.height - 8 : r.bottom + 8;
  tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const el = e.target.closest?.('button[data-tip], button[aria-label], [data-tip]');
  if (el === over) return;
  hush();
  if (!el || el.title || (!el.dataset.tip && el.textContent.trim() && !TIP_KEYS[el.dataset.act] && !(desktop() && el.matches(PLAYERS))) || el.matches('.cine, .panel__handle, .gd-tip')) return;      // na dica do auxiliar, data-tip é o nome dela, não um texto
  over = el; timer = setTimeout(() => showTip(el), 420);
});
for (const n of ['pointerdown', 'keydown', 'wheel', 'blur']) addEventListener(n, hush, { capture: true, passive: true });
