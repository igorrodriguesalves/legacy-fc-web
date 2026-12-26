// Estrutura do jogo: HUD, painel de três alturas, barra de abas e o ctx entregue às telas (contrato 6.2 e 6.3).
import { h, icon, money, clubBadge, openSheet, confirmDialog, openSheetCount, toast, emptyState, applyClubColors, duo } from './kit.js';
import { view, isSheet, onLayout, setScreen } from './layout.js';
import { displaySection } from './screens/display.js';
import { registerKeys, tabKeys, holdNext, attachMeterPreview } from './keys.js';
import { askEvent, showLines } from './dialogs.js';
import { askWorldEvent } from './screens/world.js';
import { openFinance } from './screens/finance.js';
import { guideSettings } from './screens/guide.js';
import { autoTutor } from './screens/tutor.js';
import { mountAssistant } from './screens/tutor-ask.js';
import { soundSection } from './screens/sound.js';
import { progressCard } from './screens/backup.js';
import { guardSaves } from './screens/saves.js';
import { installCard, versionLabel, versionTime } from '../pwa.js';
import { audio } from '../audio/index.js';
import { bindFaces } from './portrait.js';      // retratos: ao carregar, o desenho se apresenta a face.js (docs/ROSTOS.md)
import { newPageMoment } from './screens/legacy.js';      // caderno do pai: a página nova espera a tela ficar livre (docs/LEGADO.md)

const TABS = [
  { id: 'club', label: 'Clube', icon: 'stadium' },
  { id: 'squad', label: 'Elenco', icon: 'users' },
  { id: 'match', label: 'Jogo', icon: 'play' },
  { id: 'league', label: 'Liga', icon: 'trophy' },
  { id: 'market', label: 'Mercado', icon: 'arrow-left-right' },
];
const SAVE_TEXT = {
  local: ['smartphone', 'Salvo neste aparelho', '#7a8a94'],
  syncing: ['cloud-upload', 'Enviando para a nuvem', '#0a84ff'],
  cloud: ['cloud', 'Salvo na nuvem', '#1fae4b'],
  conflict: ['cloud-alert', 'Salvo só neste aparelho', '#d7791e', 'A nuvem guarda outro jogo. Toque para escolher qual vale.'],
  memory: ['triangle-alert', 'Este navegador não está salvando', '#d8453b', 'Exporte o progresso antes de fechar a página.'],
};
const HEADER = 76; // quanto do conteúdo aparece no peek
/** Fração da altura em cada posição do painel. Em pé e aberto (pilha), a cena nunca some. */
const TALL = { folha: { half: 0.52, full: 1 }, pilha: { half: 0.52, full: 0.68 } };
audio.listen();      // todo gesto acorda o áudio e tem o seu som (js/audio/ui.js)

export function createShell({ ui, sim, scene, save, onNewGame, onImport }) {
  try { audio.linkScene?.(scene); } catch (err) { console.warn('Som sem ligação com a cena:', err?.message || err); }   // ritmo da bateria para a arquibancada e qualidade gráfica para o som
  let running = false;
  let current = null;      // { id, view }
  let token = 0;           // descarta import() que chegou depois de outra troca de aba
  let panelPos = 'half';
  let immersive = false;
  let asking = false;
  let saveStatus = 'local';
  let held = 0;            // espera do toque longo na engrenagem; 'fim' quando ele já valeu

  // ---------- estrutura ----------
  const hudClub = h('button', { class: 'hud__club', type: 'button', id: 'hud-club', onClick: () => ctx.go('club') });
  const hudMoney = h('button', { class: 'hud__money', type: 'button', id: 'hud-money', onClick: () => openFinance(ctx) });
  const hudSeason = h('div', { class: 'hud__season' });
  const hud = h('header', { class: 'hud glass' }, hudClub, hudMoney, hudSeason,
    h('button', { class: 'hud__gear', type: 'button', id: 'hud-settings', 'aria-label': 'Ajustes', onPointerdown: holdGear, onPointerup: dropGear, onPointerleave: dropGear, onPointercancel: dropGear, onContextmenu: (e) => e.preventDefault(), onClick: () => { if (held === 'fim') { held = 0; return; } openSettings(); } }, icon('settings', 21)));
  const topSlot = h('div', { class: 'topslot' });

  const root = h('div', { class: 'panel__root' });
  const scroller = h('div', { class: 'panel__scroll' }, root);
  const handle = h('button', { class: 'panel__handle', type: 'button', id: 'panel-handle' }, h('i'));
  const panel = h('section', { class: 'panel glass glass--strong' }, handle, scroller);

  const drop = h('span', { class: 'tabbar__drop', 'aria-hidden': 'true' }, h('i'));
  const tabs = TABS.map((t) => h('button', { class: ['tab', 'tab--' + t.id], type: 'button', id: 'tab-' + t.id, dataset: { tip: t.label }, onClick: () => tapTab(t.id) },
    h('span', { class: 'tab__icon' }, icon(t.icon, 23)), h('span', { class: 'tab__label' }, t.label)));
  const tabbar = h('nav', { class: 'tabbar glass', 'aria-label': 'Seções' }, drop, tabs);

  const frame = h('div', { class: 'shell', hidden: true }, hud, topSlot, panel, tabbar);
  ui.append(frame);

  // ---------- ctx ----------
  const ctx = {
    state: null, sim, scene, topSlot,
    commit() {
      audio.commit(null, ctx.state, sim);      // compara com o retrato anterior e toca a recompensa certa
      save.write(ctx.state);
      renderHud();
      safe(() => scene.sync(ctx.state));
      if (current && current.view && current.view.update) safe(() => current.view.update());
      queueEvent();
      safe(() => newPageMoment(ctx));      // depois do dilema, do relatório e do tutorial: só abre com a tela livre
    },
    go,
    setPanel(pos) { panelPos = pos; layout(); },
    setImmersive,
    /** Extra: abre a decisão que está na mesa assim que a tela ficar livre. */
    askPending: () => { refused = 0; queueEvent(); },
    /** Extra: reenquadra a cena depois que alguém mexeu nos insets por conta própria. */
    refreshInsets: () => layout(),
  };

  bindFaces(() => ctx.state);      // os retratos leem daqui as cores do clube e o capitão

  /** Som padrão da cena: todo cue vai para o áudio. A tela da partida põe o ouvinte dela enquanto dura o jogo. */
  const hearScene = (cue) => audio.cue(cue);

  function safe(fn) {
    try { return fn(); } catch (err) { console.error(err); return undefined; }
  }

  // ---------- HUD ----------
  let shownMoney = null;
  function renderHud() {
    const { club, season } = ctx.state;
    applyClubColors(club.colors);
    hudClub.replaceChildren(clubBadge({ ...club, isPlayer: true }, 28), h('strong', null, club.short));
    hudClub.setAttribute('aria-label', club.name + ', ir para o clube');
    const deals = safe(() => sim.commercialAlerts?.(ctx.state)), offers = deals?.offers || 0, bare = !!deals?.vacant?.includes('master');
    hudMoney.replaceChildren(icon('wallet', 17), h('strong', { class: 'num' }, money(club.money)), (offers > 0 || bare) && h('b', { class: 'cm-segdot' }, offers || '!') || '');
    hudMoney.setAttribute('aria-label', 'Caixa ' + money(club.money) + (offers ? `, ${offers} ${offers === 1 ? 'proposta' : 'propostas'} de patrocínio` : bare ? ', camisa sem patrocinador máster' : '') + ', abrir finanças');
    hudMoney.classList.toggle('is-bad', club.money < 0);
    if (shownMoney != null && shownMoney !== club.money && hudMoney.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hudMoney.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    }
    shownMoney = club.money;
    const round = Math.min(season.round + 1, season.totalRounds);
    hudSeason.replaceChildren(
      h('strong', null, sim.DIVISIONS[season.division].name),
      h('span', null, season.over ? 'Encerrada' : `Rodada ${round}/${season.totalRounds}`));
  }

  // ---------- painel ----------
  function heights() {
    const H = ui.clientHeight, k = TALL[view.split] || TALL.folha, css = getComputedStyle(frame);
    const margin = parseFloat(css.getPropertyValue('--m')) || 8;
    const bottom = margin + (parseFloat(css.paddingBottom) || 0);
    const topEl = immersive ? topSlot : hud;
    const top = topEl.offsetHeight ? topEl.offsetTop + topEl.offsetHeight : margin;
    const dock = immersive ? 0 : tabbar.offsetHeight + 8;
    const full = Math.min(H - top - margin - bottom, Math.round(H * k.full));
    return {
      top, bottom, full,
      half: Math.min(full, Math.round(H * (view.short ? k.half + 0.03 : k.half))),
      peek: Math.min(full, handle.offsetHeight + HEADER + dock),
    };
  }

  function layout() {
    if (!running) return;
    const m = heights();
    panel.dataset.pos = panelPos;
    handle.setAttribute('aria-label', panelPos === 'full' ? 'Diminuir painel' : 'Aumentar painel');
    panel.style.height = isSheet() ? m[panelPos] + 'px' : '';
    scene.setInsets(freeArea(m));
  }
  /** Quanto da janela a interface cobre em cada lado. A cena enquadra o lote ou o campo no que sobra. */
  function freeArea(m) {
    const bar = frame.classList.contains('is-cut') ? 34 : 0;      // tarja de baixo da cena de corte, quando o painel não recolhe
    const solo = frame.classList.contains('is-solo') && frame.querySelector('.solobar');      // só o jogo (screens/solo.js): o painel saiu, a cena fica com a tela toda menos a barra mínima
    if (solo) return { top: m.top, right: 0, bottom: view.split === 'lado' ? bar : Math.max(bar, ui.clientHeight - solo.offsetTop + 6), left: 0 };      // na tela larga a barra fica no canto, fora do campo
    if (view.split === 'lado') return { top: m.top, right: ui.clientWidth - panel.offsetLeft, bottom: bar, left: immersive ? 0 : view.rail };
    if (view.split === 'mesa') return { top: m.top, right: 0, bottom: ui.clientHeight - panel.offsetTop + bar, left: 0 };
    // na folha em full a cena está coberta: mantém o enquadramento do half para não mexer a câmera à toa
    const pos = panelPos === 'full' && view.split === 'folha' ? 'half' : panelPos;
    return { top: m.top, right: 0, bottom: m[pos] + m.bottom, left: 0 };
  }

  // alça: toque alterna, arrasto escolhe a altura mais próxima (com impulso)
  let drag = null;
  let dragged = false;
  handle.addEventListener('pointerdown', (e) => {
    if (!isSheet()) return;
    drag = { y: e.clientY, h: panel.offsetHeight, last: e.clientY, t: e.timeStamp, v: 0 };
    dragged = false;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (!dragged && Math.abs(dy) < 6) return;
    dragged = true;
    panel.classList.add('is-dragging');
    const m = heights();
    panel.style.height = Math.max(m.peek - 14, Math.min(m.full, drag.h - dy)) + 'px';
    drag.v = (e.clientY - drag.last) / Math.max(1, e.timeStamp - drag.t);
    drag.last = e.clientY; drag.t = e.timeStamp;
  });
  const endDrag = () => {
    if (!drag) return;
    const { v } = drag;
    drag = null;
    panel.classList.remove('is-dragging');
    if (!dragged) return;
    const m = heights();
    const goal = panel.offsetHeight - v * 220;
    ctx.setPanel(['peek', 'half', 'full'].reduce((a, b) => (Math.abs(m[b] - goal) < Math.abs(m[a] - goal) ? b : a)));
  };
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);
  handle.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }
    ctx.setPanel(panelPos === 'half' ? 'full' : 'half');
  });
  handle.addEventListener('keydown', (e) => {
    const order = ['peek', 'half', 'full'];
    const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    ctx.setPanel(order[Math.max(0, Math.min(2, order.indexOf(panelPos) + step))]);
  });

  // ---------- abas ----------
  function moveDrop(id) {
    const i = TABS.findIndex((t) => t.id === id);
    drop.style.setProperty('--i', i);
    if (drop.firstChild.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drop.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.24, .86)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    }
    tabs.forEach((b, n) => { if (n === i) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }

  function tapTab(id) {
    if (current && current.id === id) {
      if (panelPos === 'peek') ctx.setPanel('half');
      else scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    go(id);
  }

  async function go(id) {
    const my = ++token, at = (x) => TABS.findIndex((t) => t.id === x), dir = current ? Math.sign(at(id) - at(current.id)) : 0;      // para que lado se tocou: a tela entra de lá
    leave();
    setImmersive(false);
    current = { id, view: null };
    moveDrop(id);
    let screen;
    // rede lenta: em vez de um painel vazio, o contorno do que vem
    const slow = setTimeout(() => { if (my === token) root.replaceChildren(h('div', { class: 'skel', role: 'status', 'aria-label': 'Carregando' }, h('i'), h('i'), h('i'))); }, 160);
    try {
      screen = (await import(`./screens/${id}.js`)).default;
    } catch (err) {
      clearTimeout(slow);
      if (my !== token) return;
      console.info(`Tela "${id}" indisponível:`, err && err.message);
      unavailable(id);
      return;
    }
    clearTimeout(slow);
    if (my !== token) return;
    root.replaceChildren();
    panelPos = screen.panel || 'half';
    setScreen(id);
    layout();
    scroller.scrollTop = 0;
    root.dataset.dir = dir;
    root.classList.remove('is-in');
    void root.offsetWidth; // reinicia a entrada
    root.classList.add('is-in');
    try {
      current.view = screen.mount(root, ctx) || {};
    } catch (err) {
      console.error(err);
      unavailable(id);
    }
    queueEvent();
  }

  function unavailable(id) {
    const t = TABS.find((x) => x.id === id);
    panelPos = 'half';
    root.replaceChildren(emptyState('construction', t.label + ' em construção', 'Esta parte do clube ainda não abriu.'));
    layout();
  }

  function leave() {
    if (current && current.view && current.view.unmount) safe(() => current.view.unmount());
    if (current && current.id === 'match') { safe(() => scene.setMode('club')); scene.onCue = hearScene; audio.enterClub(); }
    current = null;
    root.replaceChildren();
  }

  function setImmersive(on) {
    if (immersive === !!on) return;
    immersive = !!on;
    frame.classList.toggle('is-immersive', immersive);
    if (!immersive) topSlot.replaceChildren();
    layout();
    if (!immersive) queueEvent();
  }

  // ---------- dilemas ----------
  /** Só pergunta com a tela livre: fora da partida (também a salva pela metade, que a simulação não deixa responder) e sem outra folha aberta. */
  let refused = 0;
  function queueEvent() {
    if (asking || !running || !ctx.state.pendingEvent) return;
    asking = true;
    const wait = async () => {
      while (running && (immersive || openSheetCount() || ctx.state.match)) await new Promise((r) => setTimeout(r, 300));
      if (!running || !ctx.state.pendingEvent) { asking = false; return; }
      const state = ctx.state;
      const title = state.pendingEvent.title;
      const choice = await (askWorldEvent(ctx) || askEvent(ctx));
      const res = choice == null || state !== ctx.state ? null : sim.resolveEvent(state, choice);
      if (res && res.ok) await showLines(title, res.lines);
      else if (res && res.reason) toast(res.reason, 'warn');
      asking = false;
      if (running && res && res.ok) { refused = 0; ctx.commit(); } else if (res && ++refused < 2) queueEvent();      // recusada: volta na hora, uma vez só; depois espera a próxima ação
    };
    setTimeout(() => wait().catch((err) => { asking = false; console.error(err); }), 350);
  }

  // ---------- ajustes ----------
  let settingsRow = null;
  function renderSaveRow() {
    if (!settingsRow) return;
    const [ic, text, color, hint] = SAVE_TEXT[saveStatus] || SAVE_TEXT.local;
    settingsRow.replaceChildren(h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, text),
        h('span', { class: 'row__sub' }, hint || 'O jogo salva sozinho a cada decisão.')), saveStatus === 'memory' ? h('span', { class: 'btn btn--sm btn--primary' }, 'Exportar') : '');
    settingsRow.disabled = saveStatus !== 'conflict' && saveStatus !== 'memory';
  }
  save.onStatus((st) => { saveStatus = st; renderSaveRow(); });
  const guard = guardSaves({ sim, save, running: () => running, free: () => !immersive && !asking && !ctx.state?.pendingEvent, getState: () => ctx.state, onOpen: (st) => onImport(st) });

  /** Toque longo na engrenagem: abre ou fecha o medidor de desempenho (js/ui/medidor.js), que só é baixado aí. */
  function holdGear() { clearTimeout(held); held = setTimeout(() => { held = 'fim'; import('./medidor.js').then((m) => m.toggleMeter(scene)).catch((err) => console.info('Medidor:', err?.message)); }, 700); }
  function dropGear() { if (held !== 'fim') { clearTimeout(held); held = 0; } }

  function openSettings() {
    settingsRow = h('button', { class: 'row row--tap', type: 'button', id: 'save-status', onClick: () => { if (saveStatus === 'conflict') { sheet.close(); guard.ask(); } else if (saveStatus === 'memory') guard.exportNow(); } });
    renderSaveRow();
    const sheet = openSheet({
      title: 'Ajustes',
      content: duo([displaySection()], [soundSection(),
        guideSettings(ctx),
        h('div', { class: 'card card--flush' }, settingsRow,
          h('button', { class: 'row row--tap', type: 'button', id: 'new-game', onClick: async () => {
            const ok = await confirmDialog({
              title: 'Começar de novo?',
              text: `O ${ctx.state.club.name} continua salvo até você fundar o próximo clube. Depois disso, vai para as cópias de segurança.`,
              confirmLabel: 'Novo jogo', danger: true,
            });
            if (ok) { sheet.close(); onNewGame(); }
          } }, h('span', { class: 'tile', style: { '--tile': '#d8453b' } }, icon('rotate-ccw')),
          h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Novo jogo'), h('span', { class: 'row__sub' }, 'Fundar outro clube do zero')),
          h('span', { class: 'row__end' }, icon('chevron-right', 18)))),
        progressCard({ sim, save, getState: () => ctx.state, onImport: (st) => { sheet.close(); onImport(st); } }), installCard(),
        h('div', { id: 'game-version', class: 'card card--flush' },
          h('div', { class: 'row' },
            h('span', { class: 'tile', style: { '--tile': '#365274' } }, icon('clock')),
            h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, versionLabel()),
              h('span', { class: 'row__sub num' }, versionTime())))),
        h('p', { class: 'muted', style: { fontSize: '13px', padding: '0 4px' } }, 'Legacy FC é um jogo independente. Clubes, jogadores e campeonatos são fictícios. Feito com Three.js e ícones Lucide.')]),
      onClose: () => { settingsRow = null; },
    });
  }

  // ---------- vida ----------
  const ro = new ResizeObserver(() => layout());
  ro.observe(ui); ro.observe(topSlot); ro.observe(hud);
  onLayout(layout);
  holdNext(() => running && !immersive && !!(asking || ctx.state?.pendingEvent));
  attachMeterPreview(scene);
  registerKeys(tabKeys(TABS, { active: () => running && !immersive, go: tapTab }));
  registerKeys([{ key: 'f10', show: 'F10', label: 'Ajustes', group: 'Geral', when: () => running && !openSheetCount(), run: openSettings }]);

  return {
    ctx,
    get running() { return running; },
    start(state) {
      running = true;
      ctx.state = state;
      shownMoney = null;
      scene.onCue = hearScene;
      audio.enterClub();
      audio.commit(state, state, sim);         // só o retrato: jogo carregado não é recompensa
      frame.hidden = false;
      renderHud();
      safe(() => { scene.setMode('club'); scene.focus(null); });
      save.write(state, { opening: true });
      safe(() => scene.sync(state));
      layout();
      mountAssistant(ctx);
      go(state.match ? 'match' : 'club').then(() => { if (running && ctx.state === state) { safe(() => autoTutor(ctx)); safe(() => newPageMoment(ctx)); } });      // clube novo: o auxiliar conduz a primeira semana; página do caderno que ficou por ler volta a pedir a vez
      setTimeout(() => { for (const t of TABS) import(`./screens/${t.id}.js`).catch(() => {}); }, 1200);      // as outras abas abrem na hora
    },
    stop() {
      token++;
      leave();
      setImmersive(false);
      running = false;
      audio.leaveClub();
      guard.hide();
      frame.hidden = true;
    },
  };
}
