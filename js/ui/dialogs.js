// Dilemas da história e resultado das escolhas.
import { h, openSheet } from './kit.js';
import { choiceRows } from './screens/world.js';

/** Mostra state.pendingEvent e devolve o índice da opção escolhida. O que o caixa não paga aparece travado, com o motivo. */
export function askEvent(ctx) {
  const ev = ctx.state.pendingEvent;
  if (!ev) return Promise.resolve(null);
  return new Promise((resolve) => {
    let choice = null;
    const sheet = openSheet({
      title: ev.title,
      dismissible: false,
      content: h('div', { class: 'stack' }, h('p', { class: 'dilemma__text' }, ev.body), choiceRows(ctx, ev, (i) => { choice = i; sheet.close(); })),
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
