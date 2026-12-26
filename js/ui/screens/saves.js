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
  let clouded = false, wait = 0, asking = false;
  const warn = saveWarning({ running, free, getState, onExport: () => openExport({ save, state: getState() }) });
  save.onStatus((st) => {
    if (st === 'cloud') clouded = true;
    if (st === 'syncing') return;
    if (st !== 'memory') { clearTimeout(wait); wait = 0; warn.stop(); }
    else if (!clouded) warn.begin();
    else if (!wait) wait = setTimeout(warn.begin, 9000);      // sem espaço no aparelho, mas a nuvem vinha salvando: dá tempo de ela confirmar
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
  return { ask, hide: warn.hide, exportNow: () => openExport({ save, state: getState() }) };
}

/** Primeira altura, de cima para baixo, em que a faixa não encosta em nada. Sem lugar, null. Caixas: { left, top, right, bottom }. */
export function freeSlot({ left, width, height, from, to, boxes }) {
  for (let y = from; y + height <= to; y += 4) {
    if (!boxes.some((b) => b.left < left + width + 4 && b.right > left - 4 && b.top < y + height + 4 && b.bottom > y - 4)) return y;
  }
  return null;
}

/** A faixa vale mostrar inteira ao abrir o jogo e a cada rodada fechada; no resto do tempo fica o selo. */
export const warningMoment = (state) => (state ? `${state.club.name}|${state.season.number ?? 1}|${state.season.round}` : '');

const TOUCHY = 'button, a[href], input, .hud, .panel, .tabbar, .topslot, .sheet, .toast, .novaver, .tt-layer > *';

/**
 * Aviso de que o jogo não está sendo salvo. Inteiro só onde não tapa nada; depois do X, de 8 s sem toque ou se algo passar a ocupar
 * o lugar, vira um selo na engrenagem. Enquanto não houver lugar, espera com o selo aceso. begin(): começou a falhar; stop(): salvou.
 */
function saveWarning({ running, free, getState, onExport }) {
  const STAY = 8000, LOOK = 300;
  let bar = null, clock = 0, until = 0, moment = '', remaining = 0;
  const gear = () => document.getElementById('hud-settings');
  const seal = (on) => {
    const g = gear(), old = document.getElementById('save-seal');
    if (!g || on === !!old) return;
    if (old) old.remove();
    else {
      g.style.position = 'relative';
      g.append(h('b', { id: 'save-seal', 'aria-hidden': 'true', style: { position: 'absolute', top: '5px', right: '5px', width: '12px', height: '12px', borderRadius: '50%', background: '#e5392e', boxShadow: '0 0 0 2px rgba(20, 32, 40, .8)', pointerEvents: 'none' } }));
    }
    g.setAttribute('aria-label', on ? 'Ajustes. Este navegador não está salvando' : 'Ajustes');
  };
  // O caderno do pai ou outra folha pode surgir logo depois da rodada.
  // A leitura continua quando houver espaço. Só o X, a exportação e o fim do tempo dispensam o aviso.
  const hide = () => {
    if (!bar) return;
    if (bar.style.visibility !== 'hidden') remaining = Math.max(0, until - Date.now());
    bar.remove(); bar = null;
  };
  const dismiss = () => { hide(); remaining = 0; };
  function slot(el) {
    const hud = document.querySelector('.hud').getBoundingClientRect(), width = Math.min(430, hud.width), left = hud.left + (hud.width - width) / 2;      // com dois painéis, a barra do topo tem a largura da cena
    el.style.left = left + 'px'; el.style.width = width + 'px';
    const boxes = [...document.querySelectorAll(TOUCHY)].filter((x) => !el.contains(x) && (!x.checkVisibility || x.checkVisibility({ visibilityProperty: true }))).map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height);
    const { height } = el.getBoundingClientRect(), now = parseFloat(el.style.top);
    const stay = now >= 0 ? freeSlot({ left, width, height, from: now, to: now + height, boxes }) : null;      // se ainda cabe onde está, não se mexe
    return stay ?? freeSlot({ left, width, height, from: hud.bottom + 8, to: window.innerHeight || 1e4, boxes });
  }
  function make() {
    const el = h('div', { class: 'savewarn glass glass--strong', id: 'save-warning', role: 'alert', style: {
      position: 'fixed', zIndex: 56, visibility: 'hidden', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', padding: '6px 6px 8px 12px', borderRadius: '26px', lineHeight: 1.25 } },
    h('span', { class: 'tile tile--sm', style: { '--tile': '#d8453b' } }, icon('triangle-alert', 16)),
    h('span', { class: 'row__main', style: { fontWeight: 600 } }, 'Não consegui salvar neste aparelho.'),
    h('button', { class: 'btn btn--sm btn--primary', type: 'button', id: 'save-warning-export', onClick: () => { dismiss(); onExport(); } }, 'Exportar agora'),
    h('button', { class: 'btn btn--icon btn--ghost', type: 'button', id: 'save-warning-close', 'aria-label': 'Recolher o aviso', onClick: dismiss }, icon('x', 18)));
    el.addEventListener('pointerdown', () => { until = Date.now() + STAY; });
    return el;
  }
  function look() {
    if (!clock) return;
    if (!running()) { hide(); moment = ''; return; }      // saiu para o título: ao abrir de novo, avisa de novo
    seal(true);
    const next = warningMoment(getState());
    if (next !== moment) { hide(); moment = next; remaining = STAY; }
    if (!remaining || !free() || openSheetCount() || (bar && Date.now() >= until)) { hide(); return; }
    const fresh = !bar;
    if (fresh) { bar = make(); document.body.append(bar); }
    const top = slot(bar);
    if (top == null) { hide(); return; }
    bar.style.top = top + 'px';
    if (fresh) { bar.style.visibility = ''; until = Date.now() + remaining; }
  }
  // o toque que abre outra aba muda a tela na hora: confere no quadro seguinte, sem esperar o relógio
  const soon = () => { if (bar) requestAnimationFrame(look); };
  return {
    begin() { if (!clock) { clock = setInterval(look, LOOK); document.addEventListener('click', soon); look(); } },
    stop() { clearInterval(clock); clock = 0; moment = ''; document.removeEventListener('click', soon); hide(); seal(false); },
    hide,
  };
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
