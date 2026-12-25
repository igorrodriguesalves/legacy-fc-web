// Dilemas da história e resultado das escolhas.
import { h, icon, openSheet } from './kit.js';

/** Mostra state.pendingEvent e devolve o índice da opção escolhida. */
export function askEvent(state) {
  const ev = state.pendingEvent;
  if (!ev) return Promise.resolve(null);
  return new Promise((resolve) => {
    let choice = null;
    const sheet = openSheet({
      title: ev.title,
      dismissible: false,
      content: h('div', { class: 'stack' },
        h('p', { class: 'dilemma__text' }, ev.body),
        ev.options.map((o, i) => h('button', {
          class: 'card dilemma__option', type: 'button', id: 'event-option-' + i,
          onClick: () => { choice = i; sheet.close(); },
        },
        h('span', { class: 'row__main' },
          h('span', { class: 'row__title' }, o.label),
          o.effectText && h('span', { class: 'row__sub' }, o.effectText)),
        icon('chevron-right', 20)))),
      onClose: () => resolve(choice),
    });
  });
}

/** Folha com as linhas de um resultado. Resolve ao fechar. */
export function showLines(title, lines) {
  if (!lines || !lines.length) return Promise.resolve();
  return new Promise((resolve) => {
    openSheet({
      title,
      content: h('div', { class: 'stack' }, lines.map((l) => h('p', { class: 'dilemma__text' }, l))),
      actions: [{ label: 'Continuar', kind: 'primary' }],
      onClose: resolve,
    });
  });
}
