// Estrutura do jogo: HUD, painel de três alturas, barra de abas e o ctx entregue às telas (contrato 6.2 e 6.3).
import { h, icon, money, clubBadge, openSheet, confirmDialog, openSheetCount, toast, emptyState, applyClubColors, SIDE_PANEL } from './kit.js';
import { askEvent, showLines } from './dialogs.js';
import { openFinance } from './screens/finance.js';
import { audio } from '../audio/index.js';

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
};
const MARGIN = 8;
const HEADER = 76; // quanto do conteúdo aparece no peek

// todo clique acorda o áudio: o navegador só deixa tocar dentro de um gesto
document.addEventListener('click', (e) => {
  audio.unlock();
  const b = e.target.closest?.('button');
  if (!b || b.disabled || b.matches('.panel__handle, #set-mute, [data-act="sound"]')) return;
  audio.ui(b.matches('.btn--primary') ? 'confirm' : 'tap');
}, true);

export function createShell({ ui, sim, scene, save, onNewGame }) {
  let running = false;
  let current = null;      // { id, view }
  let token = 0;           // descarta import() que chegou depois de outra troca de aba
  let panelPos = 'half';
  let immersive = false;
  let asking = false;
  let saveStatus = 'local';

  // ---------- estrutura ----------
  const hudClub = h('button', { class: 'hud__club', type: 'button', id: 'hud-club', onClick: () => ctx.go('club') });
  const hudMoney = h('button', { class: 'hud__money', type: 'button', id: 'hud-money', onClick: () => openFinance(ctx) });
  const hudSeason = h('div', { class: 'hud__season' });
  const hud = h('header', { class: 'hud glass' }, hudClub, hudMoney, hudSeason,
    h('button', { class: 'hud__gear', type: 'button', id: 'hud-settings', 'aria-label': 'Ajustes', onClick: openSettings }, icon('settings', 21)));
  const topSlot = h('div', { class: 'topslot' });

  const root = h('div', { class: 'panel__root' });
  const scroller = h('div', { class: 'panel__scroll' }, root);
  const handle = h('button', { class: 'panel__handle', type: 'button', id: 'panel-handle' }, h('i'));
  const panel = h('section', { class: 'panel glass glass--strong' }, handle, scroller);

  const drop = h('span', { class: 'tabbar__drop', 'aria-hidden': 'true' }, h('i'));
  const tabs = TABS.map((t) => h('button', { class: ['tab', 'tab--' + t.id], type: 'button', id: 'tab-' + t.id, onClick: () => tapTab(t.id) },
    h('span', { class: 'tab__icon' }, icon(t.icon, 23)), h('span', { class: 'tab__label' }, t.label)));
  const tabbar = h('nav', { class: 'tabbar glass', 'aria-label': 'Seções' }, drop, tabs);

  const frame = h('div', { class: 'shell', hidden: true }, hud, topSlot, panel, tabbar);
  ui.append(frame);

  // ---------- ctx ----------
  const ctx = {
    state: null, sim, scene, topSlot,
    commit() {
      save.write(ctx.state);
      renderHud();
      safe(() => scene.sync(ctx.state));
      if (current && current.view && current.view.update) safe(() => current.view.update());
      queueEvent();
    },
    go,
    setPanel(pos) { panelPos = pos; layout(); },
    setImmersive,
    /** Extra: reenquadra a cena depois que alguém mexeu nos insets por conta própria. */
    refreshInsets: () => layout(),
  };

  function safe(fn) {
    try { return fn(); } catch (err) { console.error(err); return undefined; }
  }

  // ---------- HUD ----------
  let shownMoney = null;
  let shownWorks = null;     // obras em andamento
  function renderHud() {
    const { club, season } = ctx.state;
    applyClubColors(club.colors);
    hudClub.replaceChildren(clubBadge({ ...club, isPlayer: true }, 28), h('strong', null, club.short));
    hudClub.setAttribute('aria-label', club.name + ', ir para o clube');
    hudMoney.replaceChildren(icon('wallet', 17), h('strong', { class: 'num' }, money(club.money)));
    hudMoney.setAttribute('aria-label', 'Caixa ' + money(club.money) + ', abrir finanças');
    hudMoney.classList.toggle('is-bad', club.money < 0);
    if (shownMoney != null && shownMoney !== club.money && hudMoney.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hudMoney.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    }
    if (shownMoney != null && club.money > shownMoney) audio.ui('cash');
    shownMoney = club.money;
    const works = Object.values(ctx.state.buildings).filter((b) => b.buildWeeksLeft > 0).length;
    if (shownWorks != null && works > shownWorks) audio.ui('build');
    shownWorks = works;
    const round = Math.min(season.round + 1, season.totalRounds);
    hudSeason.replaceChildren(
      h('strong', null, sim.DIVISIONS[season.division].name),
      h('span', null, season.over ? 'Encerrada' : `Rodada ${round}/${season.totalRounds}`));
  }

  // ---------- painel ----------
  function heights() {
    const H = ui.clientHeight;
    const bottom = MARGIN + safeBottom();
    const topEl = immersive ? topSlot : hud;
    const top = topEl.offsetHeight ? topEl.offsetTop + topEl.offsetHeight : MARGIN;
    const dock = immersive ? 0 : tabbar.offsetHeight + MARGIN;
    const full = H - top - MARGIN - bottom;
    return {
      top, bottom, full,
      half: Math.min(full, Math.round(H * 0.52)),
      peek: Math.min(full, handle.offsetHeight + HEADER + dock),
    };
  }
  function safeBottom() { return parseFloat(getComputedStyle(frame).paddingBottom) || 0; }

  function layout() {
    if (!running) return;
    const m = heights();
    const desk = SIDE_PANEL.matches;
    panel.dataset.pos = panelPos;
    handle.setAttribute('aria-label', panelPos === 'full' ? 'Diminuir painel' : 'Aumentar painel');
    panel.style.height = desk ? '' : m[panelPos] + 'px';
    if (desk) scene.setInsets({ top: m.top, right: ui.clientWidth - panel.offsetLeft, bottom: 0, left: 0 });
    // em full a cena está coberta: mantém o enquadramento do half para não mexer a câmera à toa
    else scene.setInsets({ top: m.top, right: 0, bottom: (panelPos === 'peek' ? m.peek : m.half) + m.bottom, left: 0 });
  }

  // alça: toque alterna, arrasto escolhe a altura mais próxima (com impulso)
  let drag = null;
  let dragged = false;
  handle.addEventListener('pointerdown', (e) => {
    if (SIDE_PANEL.matches) return;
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
    drop.style.transform = `translateX(${i * 100}%)`;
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
    const my = ++token;
    leave();
    setImmersive(false);
    current = { id, view: null };
    moveDrop(id);
    let screen;
    try {
      screen = (await import(`./screens/${id}.js`)).default;
    } catch (err) {
      if (my !== token) return;
      console.info(`Tela "${id}" indisponível:`, err && err.message);
      unavailable(id);
      return;
    }
    if (my !== token) return;
    panelPos = screen.panel || 'half';
    layout();
    scroller.scrollTop = 0;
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
    if (current && current.id === 'match') { safe(() => scene.setMode('club')); audio.enterClub(); }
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
  /** Só pergunta com a tela livre: fora da partida e sem outra folha aberta. */
  function queueEvent() {
    if (asking || !running || !ctx.state.pendingEvent) return;
    asking = true;
    const wait = async () => {
      while (running && (immersive || openSheetCount())) await new Promise((r) => setTimeout(r, 300));
      if (!running || !ctx.state.pendingEvent) { asking = false; return; }
      const state = ctx.state;
      const title = state.pendingEvent.title;
      const choice = await askEvent(state);
      const res = choice == null || state !== ctx.state ? null : sim.resolveEvent(state, choice);
      if (res && res.ok) await showLines(title, res.lines);
      else if (res && res.reason) toast(res.reason, 'warn');
      asking = false;
      if (running && res && res.ok) ctx.commit();
    };
    setTimeout(() => wait().catch((err) => { asking = false; console.error(err); }), 350);
  }

  // ---------- ajustes ----------
  let settingsRow = null;
  function renderSaveRow() {
    if (!settingsRow) return;
    const [ic, text, color] = SAVE_TEXT[saveStatus] || SAVE_TEXT.local;
    settingsRow.replaceChildren(h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, text),
        h('span', { class: 'row__sub' }, 'O jogo salva sozinho a cada decisão.')));
  }
  save.onStatus((st) => { saveStatus = st; renderSaveRow(); });

  /** Volume, mudo e narração. Os ajustes ficam guardados no aparelho. */
  function soundRows() {
    const vol = h('input', {
      id: 'set-volume', class: 'slider', type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Volume',
      onInput: () => { audio.setVolume(vol.value / 100); if (audio.muted && vol.value > 0) audio.setMuted(false); paint(); },
      onChange: () => audio.ui('confirm'),
    });
    vol.value = Math.round(audio.volume * 100);
    const flip = (id, label, onClick) => h('button', { id, class: 'switch', type: 'button', role: 'switch', 'aria-label': label, onClick }, h('i'));
    const mute = flip('set-mute', 'Som do jogo', () => { audio.setMuted(!audio.muted); audio.unlock(); paint(); });
    const radio = flip('set-narration', 'Narração de rádio', () => { audio.setNarration(!audio.narration); paint(); });
    const out = h('strong', { class: 'num' });
    const ic = h('span', { class: 'tile', style: { '--tile': '#8a5cf0' } });
    function paint() {
      out.textContent = vol.value + '%';
      vol.style.setProperty('--v', vol.value + '%');
      vol.classList.toggle('is-off', audio.muted);
      ic.replaceChildren(icon(audio.muted ? 'volume-x' : 'volume-2'));
      mute.setAttribute('aria-checked', String(!audio.muted));
      radio.setAttribute('aria-checked', String(audio.narration));
    }
    paint();
    return h('div', { class: 'card card--flush' },
      h('div', { class: 'row' }, ic, h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Som do jogo')), h('span', { class: 'row__end' }, mute)),
      h('div', { class: 'row' }, h('span', { class: 'tile', style: { '--tile': '#2f86d6' } }, icon('sliders-horizontal')),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title volume__t' }, 'Volume', out), vol)),
      audio.canNarrate && h('div', { class: 'row' }, h('span', { class: 'tile', style: { '--tile': '#d7791e' } }, icon('radio')),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Narração de rádio'), h('span', { class: 'row__sub' }, 'Fala os gols, as expulsões, o intervalo e o fim')), h('span', { class: 'row__end' }, radio)));
  }

  function openSettings() {
    settingsRow = h('div', { class: 'row' });
    renderSaveRow();
    const sheet = openSheet({
      title: 'Ajustes',
      content: h('div', { class: 'stack' },
        audio.supported && soundRows(),
        h('div', { class: 'card card--flush' }, settingsRow,
          h('button', { class: 'row row--tap', type: 'button', id: 'new-game', onClick: async () => {
            const ok = await confirmDialog({
              title: 'Começar de novo?',
              text: `O ${ctx.state.club.name} continua salvo até você fundar o próximo clube. Depois disso, não dá para voltar.`,
              confirmLabel: 'Novo jogo', danger: true,
            });
            if (ok) { sheet.close(); onNewGame(); }
          } }, h('span', { class: 'tile', style: { '--tile': '#d8453b' } }, icon('rotate-ccw')),
          h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Novo jogo'), h('span', { class: 'row__sub' }, 'Fundar outro clube do zero')),
          h('span', { class: 'row__end' }, icon('chevron-right', 18)))),
        h('p', { class: 'muted', style: { fontSize: '13px', padding: '0 4px' } }, 'Legacy FC é um jogo independente. Clubes, jogadores e campeonatos são fictícios. Feito com Three.js e ícones Lucide.')),
      onClose: () => { settingsRow = null; },
    });
  }

  // ---------- vida ----------
  const ro = new ResizeObserver(() => layout());
  ro.observe(ui); ro.observe(topSlot); ro.observe(hud);
  SIDE_PANEL.addEventListener('change', layout);

  return {
    ctx,
    get running() { return running; },
    start(state) {
      running = true;
      ctx.state = state;
      shownMoney = shownWorks = null;
      audio.enterClub();
      frame.hidden = false;
      renderHud();
      safe(() => { scene.setMode('club'); scene.focus(null); });
      save.write(state);
      safe(() => scene.sync(state));
      layout();
      go(state.match ? 'match' : 'club');
    },
    stop() {
      token++;
      leave();
      setImmersive(false);
      running = false;
      audio.leaveClub();
      frame.hidden = true;
    },
  };
}
