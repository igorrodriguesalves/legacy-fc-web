// Cuidado com o progresso: aviso de que não está salvando, escolha entre dois jogos, cópias de segurança e recuperação.
// A regra (quando gravar, o que comparar, o que guardar) está toda em js/save.js; aqui só se pergunta e se mostra.
import { h, icon, openSheet, openSheetCount, confirmDialog, toast, clubBadge } from '../kit.js';
import { openExport, downloadText, openImport, when, where } from './backup.js';

const WHY = { rodada: 'Deste jogo, antes da última rodada', trocado: 'Trocado por outro jogo', nuvem: 'Estava na nuvem', ruim: 'Não abre nesta versão' };

const card = (sim, state, title, note, attrs = {}) => h(attrs.onClick ? 'button' : 'div', { class: 'card card--tint savecard', type: attrs.onClick && 'button', ...attrs },
  clubBadge({ ...state.club, isPlayer: true }, 40),
  h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, title),
    h('span', { class: 'row__sub' }, `Temporada ${state.season.number ?? 1}, ${where(sim, state)}`), h('span', { class: 'row__sub' }, note)));

/** Guarda em arquivo o save que não abre, sem mexer em nada dele. */
const exportRaw = (raw) => downloadText(raw, 'legacy-fc-save-bruto');

// ---------- com o jogo aberto ----------
/** Liga o aviso e a pergunta. free(): a tela está livre para perguntar; running(): há jogo aberto. onOpen(state) troca o jogo. */
export function guardSaves({ sim, save, running, free, getState, onOpen }) {
  let bar = null, clouded = false, wait = 0, asking = false;
  const hide = () => { clearTimeout(wait); wait = 0; if (bar) bar.remove(); bar = null; };
  const show = () => {
    if (bar || !running()) return;
    bar = h('div', { class: 'savewarn glass glass--strong', id: 'save-warning', role: 'alert', style: {
      position: 'fixed', zIndex: 56, left: '12px', right: '12px', top: 'calc(var(--safe-t) + var(--m) + var(--hud-h) + 10px)', maxWidth: '430px', margin: '0 auto',
      display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 8px 8px 12px', borderRadius: '26px', lineHeight: 1.25 } },
    h('span', { class: 'tile tile--sm', style: { '--tile': '#d8453b' } }, icon('triangle-alert', 16)),
    h('span', { class: 'row__main', style: { fontWeight: 600 } }, 'Não consegui salvar neste aparelho. Exporte o progresso agora.'),
    h('button', { class: 'btn btn--sm btn--primary', type: 'button', id: 'save-warning-export', onClick: () => openExport({ save, state: getState() }) }, 'Exportar'));
    document.body.append(bar);
  };
  save.onStatus((st) => {
    if (st === 'cloud') clouded = true;
    if (st === 'syncing') return;
    if (st !== 'memory') hide();
    else if (!clouded) show();
    else if (!wait) wait = setTimeout(show, 9000);      // sem espaço no aparelho, mas a nuvem vinha salvando: dá tempo de ela confirmar
  });

  async function ask() {
    if (asking) return;
    asking = true;
    while (running() && (!free() || openSheetCount())) await new Promise((r) => setTimeout(r, 400));
    const both = running() && save.conflict;
    if (!both) { asking = false; return; }
    if (!save.usable(sim, both.cloud)) { save.settle('mine'); asking = false; return; }      // o da nuvem não abre: fica nas cópias e este segue
    let picked = false;
    const choose = (keep) => {
      const done = save.settle(keep);
      if (!done.ok) { toast('Não coube uma cópia de segurança do outro jogo. Exporte este progresso antes de escolher.', 'bad'); return false; }
      picked = true;
      toast('O outro jogo ficou nas cópias de segurança, em Ajustes.', 'good');
      if (done.state) onOpen(done.state);
      return true;
    };
    openSheet({
      title: 'Qual jogo vale?',
      content: h('div', { class: 'stack', id: 'save-conflict' },
        h('p', { class: 'muted' }, 'A nuvem guarda um jogo diferente do que está aberto aqui. Escolha um. O outro vira cópia de segurança neste aparelho.'),
        card(sim, both.mine.state, `Neste aparelho: ${both.mine.state.club.name}`, 'Salvo em ' + when(both.mine.savedAt)),
        card(sim, both.cloud.state, `Na nuvem: ${both.cloud.state.club.name}`, 'Salvo em ' + when(both.cloud.savedAt))),
      actions: [
        { label: 'Usar o da nuvem', icon: 'cloud-download', onClick: () => choose('cloud') },
        { label: 'Ficar com este', icon: 'smartphone', onClick: () => choose('mine') },
      ],
      onClose: () => { asking = false; if (!picked && running()) toast('Nada sobe para a nuvem até você escolher, em Ajustes.', 'warn'); },
    });
  }
  save.onConflict(() => { ask().catch((err) => { asking = false; console.error(err); }); });
  return { ask, start() { if (save.conflict) ask(); }, hide };
}

// ---------- cópias de segurança ----------
const copyRow = (sim, c, open) => (c.state
  ? card(sim, c.state, c.state.club.name, `${WHY[c.why] || 'Cópia'}. Salvo em ${when(c.savedAt)}`, { onClick: () => open(c) })
  : h('div', { class: 'card card--flush' }, h('button', { class: 'row row--tap', type: 'button', onClick: () => exportRaw(c.raw) },
    h('span', { class: 'tile', style: { '--tile': '#7a8a94' } }, icon('file-down')),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Save que não abre'), h('span', { class: 'row__sub' }, `Guardado em ${when(c.at)}. Toque para baixar o arquivo.`)))));

/** Folha com as cópias. Abrir uma troca o jogo atual, que também vira cópia. */
export function openCopies({ sim, save, onOpen }) {
  const list = save.copies(sim);
  const sheet = openSheet({
    title: 'Cópias de segurança',
    content: h('div', { class: 'stack' },
      h('p', { class: 'muted' }, list.length ? 'Ficam só neste aparelho. O jogo guarda as mais recentes.' : 'Ainda não há nenhuma. A primeira aparece depois de uma rodada.'),
      list.map((c) => copyRow(sim, c, async () => {
        const ok = await confirmDialog({ title: `Abrir o ${c.state.club.name}?`, text: 'O jogo de agora vai para as cópias de segurança.', confirmLabel: 'Abrir' });
        if (ok) { sheet.close(); onOpen(c.state); }
      }))),
  });
}

// ---------- o save não abriu ----------
/** Tela de recuperação: diz o que houve, guarda o save bruto e oferece as saídas. onOpen(state), onNew(). */
export function openRecovery({ ui, sim, save, reason, raw, onOpen, onNew }) {
  const old = ui.querySelector('#recovery');
  if (old) old.remove();
  // some só quando o jogo abriu: a cena pode levar alguns segundos, e a tela não fica vazia nesse meio-tempo
  const leave = (then) => () => { layer.inert = true; Promise.resolve(then()).finally(() => layer.remove()); };
  const mine = save.inspect(sim), others = save.copies(sim).filter((c) => c.state);
  const ways = h('div', { class: 'stack' },
    mine && mine.ok && card(sim, mine.state, `Abrir o ${mine.state.club.name}`, `Neste aparelho. Salvo em ${when(mine.savedAt)}`, { id: 'recovery-local', onClick: leave(() => onOpen(mine.state)) }),
    others.map((c, i) => card(sim, c.state, `Abrir a cópia do ${c.state.club.name}`, `${WHY[c.why] || 'Cópia'}. Salvo em ${when(c.savedAt)}`, { id: 'recovery-copy-' + i, onClick: leave(() => onOpen(c.state)) })));
  const guarded = raw && save.copies(sim).some((c) => c.raw === raw);
  const layer = h('div', { class: 'intro', id: 'recovery' }, h('div', { class: 'intro__card glass glass--strong' },
    h('div', { class: 'intro__scroll stack' },
      h('h2', { class: 'section-title' }, 'O jogo salvo não abriu'),
      h('p', null, reason || 'O jogo encontrou um problema ao abrir este progresso.'),
      h('p', { class: 'muted' }, guarded ? 'Nada foi apagado: o save está guardado neste aparelho do jeito que estava. Baixe o arquivo para pedir ajuda.' : raw ? 'Baixe o arquivo do save agora: não coube uma cópia de segurança neste aparelho.' : ''),
      ways,
      h('div', { class: 'cluster' },
        raw && h('button', { class: 'btn btn--sm', type: 'button', id: 'recovery-export', onClick: () => exportRaw(raw) }, icon('file-down', 17), 'Exportar o save'),
        h('button', { class: 'btn btn--sm', type: 'button', id: 'recovery-import', onClick: () => openImport({ sim, save, current: () => null, onImport: (st) => leave(() => onOpen(st))() }) }, icon('arrow-down-to-line', 17), 'Importar progresso'))),
    h('div', { class: 'intro__foot' }, h('button', { class: 'btn btn--block', type: 'button', id: 'recovery-new', onClick: leave(onNew) }, icon('flag', 19), 'Novo jogo'))));
  ui.append(layer);
  Promise.resolve(save.cloudLatest()).then((c) => {
    if (!c || !layer.isConnected) return;
    const found = save.usable(sim, c);
    if (found) ways.prepend(card(sim, found.state, `Abrir o ${found.state.club.name}`, `Na nuvem. Salvo em ${when(found.savedAt)}`, { id: 'recovery-cloud', onClick: leave(() => onOpen(found.state)) }));
  }).catch(() => {});
}
