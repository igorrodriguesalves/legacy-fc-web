// Seção "Progresso" dos Ajustes: levar o jogo de um lugar para o outro (Claude, site, outro aparelho) em forma de texto.
import { h, icon, openSheet, confirmDialog, toast } from '../kit.js';
import { openCopies } from './saves.js';

export const when = (ms) => (ms ? new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ms)) : 'sem data');

export function where(sim, { season }) {
  const name = sim.DIVISIONS[season.division].name;
  return season.over ? `${name}, temporada encerrada` : `${name}, rodada ${Math.min(season.round + 1, season.totalRounds)} de ${season.totalRounds}`;
}

const area = (attrs) => h('textarea', {
  class: 'input', rows: 5, tabindex: 0, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off',
  style: { display: 'block', padding: '12px 14px', resize: 'none', font: '16px/1.4 var(--font)', color: 'inherit', wordBreak: 'break-all' }, ...attrs,
});

/** Copia. O navegador pode negar a área de transferência (dentro de um iframe, por exemplo): aí tenta pelo campo selecionado. */
async function copy(text, field) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* segue pelo caminho antigo */ }
  try { field.focus({ preventScroll: true }); field.select(); return document.execCommand('copy'); } catch { return false; }
}

function download(text, club) {
  downloadText(text, 'legacy-fc-' + (String(club.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clube'));
}

export function downloadText(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = h('a', { href: url, download: `${name}-${new Date().toLocaleDateString('sv-SE')}.txt` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---------- exportar ----------
export async function openExport({ save, state }) {
  let text = null;
  try { text = await save.exportText(state); } catch (err) { console.error(err); }
  if (!text) { toast('Não deu para preparar o progresso. Tente de novo.', 'bad'); return; }

  const field = area({ readonly: true, id: 'backup-text', 'aria-label': 'Texto do progresso' });
  field.value = text;
  const status = h('div', { class: 'row', style: { padding: '0 2px' }, role: 'status' });
  const say = (ok) => status.replaceChildren(
    h('span', { class: 'tile', style: { '--tile': ok ? '#1fae4b' : '#d7791e' } }, icon(ok ? 'check' : 'text-select')),
    h('span', { class: 'row__main' },
      h('span', { class: 'row__title' }, ok ? 'Progresso copiado' : 'Copie o texto abaixo'),
      h('span', { class: 'row__sub' }, ok
        ? 'No outro lugar, abra o jogo, toque em Importar progresso e cole.'
        : 'O navegador não deixou copiar sozinho. Toque no texto, copie tudo e cole no outro lugar.')));
  field.addEventListener('focus', () => field.select());
  openSheet({
    title: 'Exportar progresso',
    content: h('div', { class: 'stack' }, status, field,
      h('p', { class: 'muted', style: { fontSize: '13px' } }, 'É uma cópia do momento. O que você jogar depois não entra nela.')),
    actions: [
      { label: 'Baixar arquivo', icon: 'file-down', onClick: () => { download(text, state.club); return false; } },
      { label: 'Copiar', icon: 'clipboard-copy', kind: 'primary', onClick: () => { copy(text, field).then(say); return false; } },
    ],
  });
  say(await copy(text, field));
}

// ---------- importar ----------
export function openImport({ sim, save, current, onImport }) {
  let busy = false;
  const error = h('div', { class: 'field__error', id: 'backup-error', role: 'alert' });
  const fail = (text) => {
    error.replaceChildren(...(text ? [icon('circle-alert', 15), h('span', null, text)] : []));
    if (text) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
  };
  const field = area({ id: 'backup-paste', placeholder: 'Cole o texto aqui', 'aria-label': 'Texto do progresso', 'aria-describedby': 'backup-error', onInput: () => fail('') });
  const file = h('input', { type: 'file', id: 'backup-file', accept: '.txt,text/plain', hidden: true, onChange: async () => {
    const [f] = file.files;
    file.value = '';
    if (!f) return;
    try { field.value = f.size < 9e6 ? await f.text() : ''; } catch { field.value = ''; }
    if (field.value) check(); else fail('Não deu para ler esse arquivo.');
  } });
  const paste = navigator.clipboard && navigator.clipboard.readText && h('button', { class: 'btn btn--sm', type: 'button', id: 'backup-read', onClick: async () => {
    try { field.value = await navigator.clipboard.readText(); fail(''); } catch { fail('O navegador não deixou colar sozinho. Toque e segure no campo e escolha Colar.'); }
  } }, icon('clipboard-paste', 17), 'Colar');

  async function check() {
    if (busy) return;
    busy = true;
    try {
      const got = await save.importText(field.value, { dry: true });
      if (!got.ok) { fail(got.reason); return; }
      fail('');
      const mine = current();
      const ok = await confirmDialog({
        title: `Trazer o ${got.state.club.name}?`,
        text: `${where(sim, got.state)}. Salvo em ${when(got.savedAt)}.${mine ? ` Ele entra no lugar do ${mine.club.name} (${where(sim, mine)}), que vai para as cópias de segurança.` : ''}`,
        confirmLabel: mine ? 'Substituir' : 'Trazer', danger: !!mine,
      });
      if (!ok) return;
      const done = await save.importText(field.value);
      if (!done.ok) { fail(done.reason); return; }
      sheet.close();
      toast(done.kept ? `${done.state.club.name} está em campo.` : 'Progresso aberto, mas este navegador não deixou salvar. Vale só até fechar a página.', done.kept ? 'good' : 'warn');
      onImport(done.state);
    } catch (err) {
      console.error(err);
      fail('Não deu para trazer o progresso. Tente de novo.');
    } finally { busy = false; }
  }

  const sheet = openSheet({
    title: 'Importar progresso',
    content: h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'No lugar onde você jogava, abra Ajustes e toque em Exportar progresso. Depois cole o texto aqui.'),
      field, error,
      h('div', { class: 'cluster' }, paste, h('button', { class: 'btn btn--sm', type: 'button', onClick: () => file.click() }, icon('file-up', 17), 'Escolher arquivo'), file)),
    actions: [{ label: 'Continuar', kind: 'primary', onClick: () => { check(); return false; } }],
  });
}

const row = (id, color, ic, title, sub, onClick) => h('button', { class: 'row row--tap', type: 'button', id, onClick },
  h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)),
  h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, title), h('span', { class: 'row__sub' }, sub)),
  h('span', { class: 'row__end' }, icon('chevron-right', 18)));

/** Cartão dos Ajustes. onImport(state) recebe o jogo que chegou, já gravado e pronto para abrir. */
export function progressCard({ sim, save, getState, onImport }) {      // openCopies vem de saves.js, que também usa este arquivo
  return h('div', { class: 'card card--flush', id: 'progress-card' },
    row('backup-export', '#8a5cf0', 'arrow-up-from-line', 'Exportar progresso', 'Copia este jogo para continuar em outro lugar', () => openExport({ save, state: getState() })),
    row('backup-import', '#2f86d6', 'arrow-down-to-line', 'Importar progresso', 'Continua aqui um jogo que veio de outro lugar', () => openImport({ sim, save, current: getState, onImport })),
    row('backup-copies', '#12989a', 'history', 'Cópias de segurança', 'Volta para um jogo guardado neste aparelho', () => openCopies({ sim, save, onOpen: onImport })));
}

/**
 * "Importar progresso" também na tela de título: quem abre o site pela primeira vez ainda não tem clube nem Ajustes.
 * O título é refeito toda vez que se volta a ele, por isso o botão entra quando ele aparece.
 */
export function offerOnTitle({ ui, sim, save, onImport }) {
  const add = () => {
    const start = ui.querySelector('.intro #btn-new');
    if (!start || ui.querySelector('#btn-import')) return;
    const saved = () => { const entry = save.load(); try { return entry && sim.migrate(entry.state); } catch { return null; } };
    start.parentElement.style.flexWrap = 'wrap';
    start.after(h('button', { class: 'btn btn--ghost btn--block', type: 'button', id: 'btn-import', style: { minHeight: '44px' }, onClick: () => openImport({ sim, save, current: saved, onImport }) },
      icon('arrow-down-to-line', 18), 'Importar progresso'));
  };
  new MutationObserver(add).observe(ui, { childList: true });
  add();
}
