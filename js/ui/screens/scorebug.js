// Placar da partida como na TV: entra no lance, some sozinho e deixa o campo limpo (pedido do dono, 26/12/2026).
// Aparece no pontapé inicial de cada tempo, no gol (com quem marcou e o minuto), no intervalo, no apito final e quando se toca no campo.
// A faixa da rodada só vem quando um gol em outro jogo muda a sua posição, ou junto do placar quando é você quem chama.
// Com o painel aberto, placar, minuto e posição ficam numa linha no alto dele; no "só o jogo", o minuto mora na barra mínima.
// Ajustes → Tela → Placar na partida: 'lances' (padrão) ou 'sempre' (o cartão fixo de antes). A escolha é do aparelho, fora do save.
// Aqui não há regra: placar, minuto, posição e lances chegam prontos de match.js e de world.js.
import { h, icon, clubBadge, onColor } from '../kit.js';
import { face, rivalFace } from '../portrait.js';

const KEY = 'legacyfc.placar.v1', KNOWS = 'legacyfc.placar.toque.v1';
let pref = 'lances';
try { if (localStorage.getItem(KEY) === 'sempre') pref = 'sempre'; } catch { /* sem armazenamento: vale o padrão */ }
const listeners = new Set();
export const scorePref = () => pref;
export const scoreAlways = () => pref === 'sempre';
export function setScorePref(v) {
  pref = v === 'sempre' ? 'sempre' : 'lances';
  try { localStorage.setItem(KEY, pref); } catch { /* ok */ }
  for (const fn of [...listeners]) try { fn(pref); } catch (err) { console.error(err); }
}

/** Quantas vezes a dica "toque no campo" já apareceu; quem tocou uma vez não a vê mais. */
const hints = { get n() { try { return +localStorage.getItem(KNOWS) || 0; } catch { return 9; } }, set n(v) { try { localStorage.setItem(KNOWS, String(v)); } catch { /* ok */ } } };
const LEAVE = 300;                                                    // ms da saída (css/polimento.css)
const STAY = { start: 4600, goal: 6200, half: 5200, end: 6400, red: 5200, peek: 4200, hint: 3400, round: 4600 };      // em 1×
const HOW = { penalty: 'de pênalti', 'free-kick': 'de falta' };
const EMPTY = '#scene, .backdrop, #ui, body, html';                    // o que há por baixo da interface: tocar aí é tocar no campo

/**
 * Liga o placar a uma partida ao vivo.
 *   root: o .board montado por match.js;  home, away: os times;  round: a faixa da rodada (world.js) ou null
 *   pace(): velocidade do jogo (1, 2, 4);  openRound(): abre a folha da rodada
 * Devolve { head, start, goal, half, end, peek, news, place, paint, destroy }.
 */
export function createScorebug(ctx, { root, home, away, isHome, round, pace = () => 1, openRound }) {
  const tag = h('div', { class: 'bug__tag', role: 'status' });
  root.querySelector('.board__main').after(tag);
  let why = '', timer = 0, gone = 0, rTimer = 0, rGone = 0, started = 0, alive = true;
  const [tl, tr] = root.querySelectorAll('.board__t');
  for (const [el, t] of [[tl, home], [tr, away]]) { el.style.setProperty('--t', t.colors.primary); el.style.setProperty('--on', onColor(t.colors.primary)); }
  const ms = (k) => STAY[k] / ({ 2: 1.25, 4: 1.6 }[pace()] || 1);

  // ---------- entra e sai ----------
  function setTag(kind, ...nodes) {
    const list = nodes.flat().filter(Boolean);
    tag.className = 'bug__tag' + (kind ? ' bug__tag--' + kind : '');
    tag.style.cssText = '';
    tag.replaceChildren(...list);
    tag.hidden = !list.length;
  }
  function on(kind, stay = ms(kind)) {
    if (!alive || scoreAlways()) return;
    clearTimeout(timer); clearTimeout(gone);
    const again = root.dataset.bug === 'on' && kind !== 'goal';      // já está na tela: só troca o recado; o gol entra de novo
    why = kind;
    root.dataset.why = kind;
    if (!again) { root.dataset.bug = 'off'; void root.offsetWidth; }
    root.dataset.bug = 'on';
    timer = setTimeout(off, stay);
  }
  function off() {
    clearTimeout(timer); clearTimeout(gone);
    if (root.dataset.bug !== 'on') return;
    const was = why;
    root.dataset.bug = 'out';
    gone = setTimeout(() => { root.dataset.bug = 'off'; why = ''; if (was === 'start') hint(); }, LEAVE);
  }
  function showRound(stay = ms('round')) {
    if (!round || !alive || scoreAlways()) return;
    clearTimeout(rTimer); clearTimeout(rGone);
    root.dataset.round = 'on';
    rTimer = setTimeout(hideRound, stay);
  }
  function hideRound() {
    clearTimeout(rTimer); clearTimeout(rGone);
    if (root.dataset.round !== 'on') return;
    root.dataset.round = 'out';
    rGone = setTimeout(() => { root.dataset.round = 'off'; }, LEAVE);
  }
  /** Uma linha pequena, nas primeiras partidas, para se saber que o placar volta com um toque. */
  function hint() {
    if (!alive || scoreAlways() || hints.n >= 3 || document.querySelector('.tt-layer:not(.is-away), .sheet-layer:not(.is-closing), .cine:not(.is-out)')) return;
    hints.n += 1;
    setTag('hint', icon('pointer', 16), 'Toque no campo para ver o placar');
    root.dataset.bug = 'hint';
    clearTimeout(timer);
    timer = setTimeout(() => { if (root.dataset.bug === 'hint') root.dataset.bug = 'off'; }, STAY.hint);
  }

  // ---------- toque no campo ----------
  let press = null;
  const down = (e) => { press = e.isPrimary !== false && e.button === 0 && e.target.matches?.(EMPTY) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; };
  const up = (e) => {
    const p = press;
    press = null;
    if (!p || scoreAlways() || !e.target.matches?.(EMPTY) || performance.now() - p.t > 450 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    hints.n = 9;
    api.toggle();
  };
  document.addEventListener('pointerdown', down);
  document.addEventListener('pointerup', up);
  root.querySelector('.board__main').addEventListener('click', () => { if (!scoreAlways()) { off(); hideRound(); } });      // tocar no próprio placar dispensa

  // ---------- a linha no alto do painel ----------
  const n = { a: h('b'), b: h('b'), clock: h('strong', { class: 'num' }), half: h('span'), add: h('b', { class: 'board__add num', hidden: true }), bar: h('i') };
  const pos = h('button', { type: 'button', class: 'mw-pos', dataset: { act: 'round' }, hidden: true, onClick: () => openRound?.() });
  const total = h('span', { class: 'score num' }, n.a, h('i', null, '×'), n.b);
  const head = h('div', { class: 'livehead', style: { '--a': home.colors.primary, '--b': away.colors.primary } },
    h('span', { class: 'livehead__p' }, pos),
    h('span', { class: 'livehead__s' }, clubBadge(home, 24), h('strong', { class: isHome ? 'is-me' : '' }, home.short), total, h('strong', { class: isHome ? '' : 'is-me' }, away.short), clubBadge(away, 24)),
    h('span', { class: 'livehead__c' }, n.clock, n.half, n.add),
    h('span', { class: 'livehead__b' }, n.bar));

  function mode() {
    root.dataset.score = pref;
    head.hidden = scoreAlways();
    if (!scoreAlways()) return;
    clearTimeout(timer); clearTimeout(gone); clearTimeout(rTimer); clearTimeout(rGone);
    root.dataset.bug = 'off'; root.dataset.round = 'off';
  }
  const api = {
    head,
    /** Bola rolando: sky é o selo do horário e do tempo (sim.matchSky). back: voltou a uma partida pela metade. */
    start(key, { sky, back } = {}) {
      if (started === key) return;
      started = key;
      setTag('info', back ? [icon('play', 15), 'De volta ao jogo'] : key === 2 ? [icon('play', 15), 'Começa o 2º tempo'] : sky?.label ? [icon(sky.icon, 16), sky.label] : [icon('play', 15), 'Bola rolando']);
      on('start');
    },
    goal(ev) {
      const mine = (ev.side === 'home') === !!isHome, t = ev.side === 'home' ? home : away, name = ev.playerName || t.name;
      const p = mine && ev.playerId != null ? ctx.sim.playerById(ctx.state, ev.playerId) : null;
      const head = p ? face(p, { size: 34, mood: 'elated' }) : !mine && ev.playerName ? rivalFace(t, { name: ev.playerName }, { size: 34, mood: 'elated' }) : null;
      setTag('goal', head || icon('goal', 19), h('b', null, 'Gol'), h('strong', null, name), HOW[ev.kind] && h('span', { class: 'bug__how' }, HOW[ev.kind]), h('span', { class: 'num' }, ev.minute + "'"));
      tag.style.setProperty('--t', t.colors.primary);
      tag.style.setProperty('--on', onColor(t.colors.primary));
      root.dataset.side = ev.side;
      on('goal');
    },
    half() { setTag('info', icon('coffee', 15), 'Intervalo'); on('half'); },
    end() { setTag('info', icon('flag', 15), 'Fim de jogo'); on('end'); },
    /** Expulsão, e a briga que rende mais de uma: quem saiu e o minuto. Nada a fazer se o lance não teve vermelho. */
    red(ev) {
      const list = ev.type === 'red' ? [{ side: ev.side, playerName: ev.playerName }] : [], fight = (ev.incident?.cards || []).filter((c) => c.color === 'red');
      for (const c of fight) if (!list.some((x) => x.playerName === c.playerName)) list.push(c);
      if (!list.length) return;
      const names = list.map((c) => c.playerName).filter(Boolean), some = list.length > 2 ? `${list.length} jogadores` : names.join(' e ');
      setTag('red', h('i', { class: 'gcard gcard--red' }), h('b', null, list.length > 1 ? 'Expulsos' : 'Expulso'), h('strong', null, some), h('span', { class: 'num' }, ev.minute + "'"));
      on('red');
    },
    /** Quem chamou foi o jogador: placar e rodada juntos. */
    peek() { if (root.dataset.bug !== 'on') { setTag(''); on('peek'); } showRound(ms('peek')); },
    toggle() { if (root.dataset.bug === 'on' && why !== 'goal' && why !== 'red') { off(); hideRound(); } else api.peek(); },
    /** Gol em outro jogo que mudou a sua posição: a faixa vem, conta e vai embora. */
    news() { showRound(); },
    /** Quem não aparece não conta: com o placar nos lances, só interessa o gol que mexe com você. */
    get picky() { return !scoreAlways(); },
    /** A sua posição agora (world.js já fez a conta e escolheu a cor). */
    place({ pos: at, cls, label, dir }) {
      pos.hidden = false;
      pos.className = cls;
      pos.setAttribute('aria-label', label);
      pos.replaceChildren(h('b', { class: 'num' }, at + 'º'), h('i', { class: 'mw-pos__a ' + (dir > 0 ? 'is-up' : dir < 0 ? 'is-down' : '') }, icon(dir > 0 ? 'chevron-up' : dir < 0 ? 'chevron-down' : 'minus', 15)));
    },
    paint({ score, clock, half, added, share }) {
      if (n.a.textContent !== String(score[0])) n.a.textContent = score[0];
      if (n.b.textContent !== String(score[1])) n.b.textContent = score[1];
      total.setAttribute('aria-label', `${score[0]} a ${score[1]}`);
      n.clock.textContent = clock;
      n.half.textContent = half;
      n.add.hidden = !added;
      n.add.textContent = '+' + added;
      n.bar.style.width = share * 100 + '%';
    },
    destroy() {
      alive = false;
      for (const t of [timer, gone, rTimer, rGone]) clearTimeout(t);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      listeners.delete(mode);
    },
  };
  root.dataset.bug = 'off';
  root.dataset.round = 'off';
  setTag('');
  listeners.add(mode);
  mode();
  return api;
}
