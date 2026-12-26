// Tutorial guiado: aponta o elemento de verdade, escurece o resto e espera o jogador agir.
// Nunca trava: sem alvo, o passo vira cartão; com pergunta ou folha por cima, ele se recolhe e volta depois.
// Importar este módulo liga as trilhas no guia (dicas, manual e ajustes). O progresso mora nas anotações do guia, no aparelho.
import { h, icon, ask, has, openSheet, toast } from '../kit.js';
import { onLayout } from '../layout.js';
import { COACH, byMouse, coachFace, gesture, goTo, look, notes, plugTutor, saveNotes } from './guide.js';
import { assistantCheck } from './tutor-check.js';
import { TRAILS, trailById, snapshot } from './tutor-trails.js';

const BEAT = 90;            // ms entre conferências do alvo
const PATIENCE = 1500;      // sem alvo por este tempo, o passo vira cartão
const safe = (fn, back = null) => { try { return fn(); } catch (err) { console.info('Tutorial:', err && err.message); return back; } };

// ---------- anotações ----------
/** { done: { id: 1 }, off: { id: 1 }, at: { id: passo }, active, offered: { id: semana }, div, moved } */
function memo(ctx) {
  const g = notes(ctx), t = (g.tutor ||= { done: {}, off: {}, at: {}, active: null, offered: {}, div: ctx.state.season.division, season: ctx.state.season.number, moved: 0 });
  const { number, division } = ctx.state.season;
  if (t.season !== number) { t.moved = Math.sign(division - t.div); t.div = division; t.season = number; for (const id of ['acesso', 'queda']) if (!t.done[id]) delete t.off[id]; saveNotes(); }
  return t;
}
/** O que as trilhas consultam. */
const scope = (ctx) => ({ ctx, state: ctx.state, sim: ctx.sim, ask: (n, ...a) => (has(ctx, n) ? ask(ctx, n, ...a) : null), moved: () => (ctx.state.season.round <= 2 ? memo(ctx).moved : 0) });

// ---------- alvo ----------
const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden'; };
function seek(step, c) {
  let at = typeof step.at === 'function' ? safe(() => step.at(c)) : step.at;
  if (!at) return null;
  if (at instanceof Element) return shown(at) ? at : null;
  for (const sel of [].concat(at)) for (const el of document.querySelectorAll(sel)) if (shown(el) && !el.closest('.is-closing')) return el;
  return null;
}
const topSheet = () => [...document.querySelectorAll('.sheet-layer:not(.is-closing)')].at(-1) || null;

/** Quem rola em volta do alvo. */
function clipOf(el) {
  let box = { l: 0, t: 0, r: innerWidth, b: innerHeight };
  for (let n = el.parentElement; n; n = n.parentElement) if (/(auto|scroll|hidden)/.test(getComputedStyle(n).overflowY) && n !== document.body && n !== document.documentElement) {
    const r = n.getBoundingClientRect(), dock = n.classList.contains('panel__scroll') ? parseFloat(getComputedStyle(n).scrollPaddingBottom) || 0 : 0;
    box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom - dock) };
  }
  return box;
}

// ---------- motor ----------
let run = null;        // { ctx, trail, i, step, since, base, shape, el, mode }
let ui = null;         // elementos da camada

function build() {
  const walls = ['t', 'l', 'r', 'b'].map((k) => h('div', { class: 'tt-wall tt-wall--' + k, onClick: nudge }));
  const ring = h('div', { class: 'tt-ring' }, h('i'));
  const box = h('section', { class: 'tt-card glass glass--strong', role: 'dialog', 'aria-labelledby': 'tt-title', 'aria-describedby': 'tt-text', tabindex: '-1' });
  const arrow = h('i', { class: 'tt-arrow', 'aria-hidden': 'true' });
  const layer = h('div', { class: 'tt-layer is-away' }, walls, ring, arrow, box);
  document.body.append(layer);
  return { layer, walls, ring, box, arrow };
}
function nudge() { ui.box.classList.remove('is-nudge'); void ui.box.offsetWidth; ui.box.classList.add('is-nudge'); }

/** Começa (ou retoma) uma trilha. Devolve false quando não cabe agora. */
export function startTrail(ctx, id, { from } = {}) {
  const trail = trailById(id);
  if (!trail) return false;
  if (ctx.state.match && !trail.inMatch) { toast('Agora é hora de jogo. O tutorial continua depois do apito.', 'info'); return false; }
  halt();
  const m = memo(ctx);
  m.active = id;
  delete m.off[id];
  run = { ctx, state: ctx.state, trail, i: -1, timer: 0, slips: 0 };
  ui = build();
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('click', onClick, true);
  run.off = onLayout(() => { if (run) { run.shape = ''; run.scrolled = 0; tick(); } });
  // falha repetida nunca deixa a camada presa por cima do jogo: ela sai, e o ponto fica guardado
  run.timer = setInterval(() => { try { tick(); if (run) run.slips = 0; } catch (err) { console.info('Tutorial:', err && err.message); if (run && ++run.slips > 5) halt(); } }, BEAT);
  enter(Math.min(from ?? m.at[id] ?? 0, trail.steps.length - 1));
  return true;
}

function enter(i) {
  const { trail, ctx } = run, c = scope(ctx);
  while (i < trail.steps.length && trail.steps[i].skip && safe(() => trail.steps[i].skip(c), false)) i++;
  if (i >= trail.steps.length) { finish(); return; }
  Object.assign(run, { i, step: trail.steps[i], since: Date.now(), base: safe(() => snapshot(c), {}), shape: '', drawn: '', el: null, scrolled: 0, tapped: false, lost: 0, pull: 0 });
  memo(ctx).at[trail.id] = i;
  saveNotes();
  tick();
}
export const nextStep = () => { if (!run) return; if (run.step?.mark && run.el) safe(() => look(run.ctx, run.step.mark)); enter(run.i + 1); };

function finish() {
  const { ctx, trail } = run, m = memo(ctx);
  m.done[trail.id] = 1;
  delete m.at[trail.id];
  m.active = null;
  saveNotes();
  halt();
  const next = trail.next && trailById(trail.next);
  if (next && !m.done[next.id]) startTrail(ctx, next.id);
}
/** Tira a camada da tela sem mexer nas anotações. */
function halt() {
  if (!run) return;
  clearInterval(run.timer);
  run.off?.();
  document.removeEventListener('keydown', onKey, true);
  document.removeEventListener('click', onClick, true);
  ui.layer.remove();
  run = ui = null;
}
/** Guarda o ponto e sai. Para retomar: resumeTrail, a dica do Clube ou "Aprender jogando". */
export function pauseTrail({ quiet = false } = {}) {
  if (!run) return;
  const { ctx } = run;
  halt();
  if (!quiet) toast('Tutorial parado. O convite para continuar fica no Clube.', 'info');
  safe(() => ctx.commit?.());
}
export function dropTrail(ctx, id) { const m = memo(ctx); m.off[id] = 1; if (m.active === id) m.active = null; saveNotes(); if (run?.trail.id === id) halt(); }
export function resumeTrail(ctx) { const { active } = memo(ctx); return active ? startTrail(ctx, active) : false; }
export const tutorBusy = () => !!run;

// ---------- a cada batida ----------
function tick() {
  if (!run) return;
  if (run.ctx.state !== run.state) { halt(); return; }      // outro clube, ou jogo importado
  const { step, ctx } = run, c = scope(ctx);
  if (!ctx.state || document.querySelector('.intro')) { away(); return; }
  if (step.until && safe(() => step.until(c, run.base), false)) { nextStep(); return; }
  const top = topSheet(), el = seek(step, c), inside = top && el && top.contains(el);
  // folha ainda subindo: medir agora apontaria para o lugar errado
  if (inside && top.querySelector('.sheet')?.getAnimations?.().some((x) => x.playState === 'running')) { run.since = Date.now(); away(); return; }
  // pergunta, cena de corte ou folha alheia por cima: o jogador resolve primeiro
  if (document.querySelector('.cine:not(.is-out)') || (top && (top.classList.contains('sheet-layer--alert') || (!inside && !(step.sheet && !el))))) { away(); return; }
  run.el = el;
  if (el) { run.since = Date.now(); if (!run.scrolled) { run.scrolled = Date.now(); bring(el, true); } else if (run.scrolled > 1 && Date.now() - run.scrolled > 480) { run.scrolled = 1; bring(el, true); }      // de novo, uma vez: a folha pode ter crescido depois
    paint('spot', el); return; }
  if (!step.at) { paint('card', null); return; }
  if (step.patient && step.skip && safe(() => step.skip(c), false)) { nextStep(); return; }      // a vez passou enquanto esperava
  if (step.patient || Date.now() - run.since < PATIENCE) { away(); return; }
  paint('card', null);
}
function away() { if (run.shape !== 'away') { run.shape = 'away'; ui.layer.classList.add('is-away'); } }

function bring(el, tidy) {
  const clip = clipOf(el), r = el.getBoundingClientRect(), beside = Math.max(r.left, innerWidth - r.right) > 370;
  // alvo alto demais para dividir a altura com o cartão: começa do alto, e o cartão fica embaixo
  if (tidy && !beside && r.height > innerHeight - (ui.box.offsetHeight || 170) - 60) { el.scrollIntoView({ block: 'start', behavior: 'instant' }); return; }
  if (r.top < clip.t + 4 || r.bottom > clip.b - 4) el.scrollIntoView({ block: r.height > clip.b - clip.t ? 'start' : 'center', behavior: 'instant' });      // direto: rolagem suave deixaria o recorte correndo atrás do alvo
}

function paint(mode, el) {
  if (el) {      // ainda rolando até o alvo: espera ele aparecer, sem mostrar o cartão no lugar errado
    const r = el.getBoundingClientRect(), k = clipOf(el), seen = Math.min(r.bottom, k.b) - Math.max(r.top, k.t) > Math.min(14, r.height / 2) && Math.min(r.right, k.r) - Math.max(r.left, k.l) > 10;
    if (seen) run.lost = 0;
    else { run.lost ||= Date.now(); if (Date.now() - run.lost < PATIENCE) { if (Date.now() - (run.pull || 0) > 600) { run.pull = Date.now(); bring(el); } away(); return; } }
  }
  const key = run.i + mode;
  if (run.drawn !== key) { fillCard(mode); run.drawn = key; run.shape = ''; }
  let hole = null;
  if (el) {
    const r = el.getBoundingClientRect(), k = clipOf(el), pad = 6;
    hole = { l: Math.max(4, r.left - pad, k.l - pad), t: Math.max(4, r.top - pad, k.t - pad), r: Math.min(innerWidth - 4, r.right + pad, k.r + pad), b: Math.min(innerHeight - 4, r.bottom + pad, k.b + pad) };
    if (hole.b - hole.t < 14 || hole.r - hole.l < 14) hole = null;
  }
  const shape = [mode, hole && [hole.l, hole.t, hole.r, hole.b].map(Math.round), innerWidth, innerHeight, ui.box.offsetHeight].join();
  if (shape === run.shape) return;
  const first = ui.layer.classList.contains('is-away') || run.focused !== key;
  run.shape = shape;
  ui.layer.classList.remove('is-away');
  ui.layer.dataset.mode = hole ? 'spot' : 'card';
  seat(hole);
  if (hole) {
    const css = (n, o) => Object.assign(n.style, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v) + 'px'])));
    const [t, l, r, b] = ui.walls;
    css(t, { left: 0, top: 0, width: innerWidth, height: hole.t });
    css(b, { left: 0, top: hole.b, width: innerWidth, height: innerHeight - hole.b });
    css(l, { left: 0, top: hole.t, width: hole.l, height: hole.b - hole.t });
    css(r, { left: hole.r, top: hole.t, width: innerWidth - hole.r, height: hole.b - hole.t });
    css(ui.ring, { left: hole.l, top: hole.t, width: hole.r - hole.l, height: hole.b - hole.t });
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
    ui.ring.style.borderRadius = Math.min(radius + 6, (hole.b - hole.t) / 2) + 'px';
  }
  if (first && run.focused !== key) { run.focused = key; ui.box.focus({ preventScroll: true }); }
}

/** Escolhe o lado com espaço; sem espaço, encosta na borda que menos cobre o alvo. */
function seat(hole) {
  const W = innerWidth, H = innerHeight, m = 10, gap = 14, w = Math.min(340, W - m * 2);
  ui.box.style.width = w + 'px';
  const bh = ui.box.offsetHeight, clampX = (x) => Math.max(m, Math.min(W - w - m, x)), clampY = (y) => Math.max(m, Math.min(H - bh - m, y));
  let x, y, side = '';
  if (!hole) {
    const over = topSheet(), desk = 'desk' in document.documentElement.dataset, bar = !desk && document.querySelector('.tabbar')?.getBoundingClientRect(), panel = document.querySelector('.panel')?.getBoundingClientRect();
    x = clampX(panel && !over && panel.left > W / 4 ? panel.left + (panel.width - w) / 2 : (W - w) / 2);
    y = over ? m : clampY((bar && getComputedStyle(document.querySelector('.tabbar')).visibility !== 'hidden' && bar.width > bar.height ? bar.top : H) - bh - 12);
  } else {
    const cx = (hole.l + hole.r) / 2, cy = (hole.t + hole.b) / 2, room = { b: H - hole.b, t: hole.t, l: hole.l, r: W - hole.r };
    if (room.b >= bh + gap + m) side = 'b'; else if (room.t >= bh + gap + m) side = 't'; else if (room.l >= w + gap + m) side = 'l'; else if (room.r >= w + gap + m) side = 'r';
    if (side === 'b' || side === 't') { x = clampX(cx - w / 2); y = side === 'b' ? hole.b + gap : hole.t - gap - bh; }
    else if (side) { y = clampY(cy - bh / 2); x = side === 'l' ? hole.l - gap - w : hole.r + gap; }
    else {      // não cabe de lado nenhum: o recorte cede o pedaço que o cartão ocupa, sempre com o maior resto à vista
      x = clampX(cx - w / 2);
      const under = H - bh - m, over = m + bh, low = under - gap - hole.t, high = hole.b - over - gap;
      if (low >= Math.min(200, high)) {      // o alto do alvo diz o que ele é: na dúvida, é ele que fica à vista
        y = under; hole.b = Math.max(hole.t + 40, under - gap); side = 'b0'; } else { y = m; hole.t = Math.min(hole.b - 40, over + gap); side = 't0'; }
    }
    const a = ui.arrow.style;
    ui.arrow.dataset.side = side;
    if (side === 'b' || side === 't') { a.left = Math.max(x + 18, Math.min(x + w - 34, cx - 8)) + 'px'; a.top = (side === 'b' ? y - 8 : y + bh - 8) + 'px'; }
    else if (side.length === 1) { a.top = Math.max(y + 18, Math.min(y + bh - 34, cy - 8)) + 'px'; a.left = (side === 'r' ? x - 8 : x + w - 8) + 'px'; }
  }
  if (!side || side.length > 1) ui.arrow.dataset.side = '';
  ui.box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

function fillCard(mode) {
  const { trail, step, i, ctx } = run, c = scope(ctx), waits = step.tap || step.until, total = trail.steps.length;
  const text = typeof step.text === 'function' ? safe(() => step.text(c), '') : step.text, words = gesture(text);
  const act = (label, cls, fn, name) => h('button', { type: 'button', class: ['btn btn--sm', cls], dataset: { act: name }, onClick: fn }, label);
  // com o alvo na tela, "Me mostra" toca nele (só para navegar) ou leva ao lugar; o que gasta ou assina fica sempre com o jogador
  const reveal = async () => {
    const { el } = run;
    if (el && step.tap) { el.click(); return; }
    if (step.show) { run.scrolled = 0; run.since = Date.now(); await goTo(ctx, typeof step.show === 'function' ? step.show(scope(ctx)) : step.show); if (run && run.step === step && step.tap) { if (step.press) seek(step, scope(ctx))?.click(); nextStep(); } } else if (el) { bring(el); ui.ring.classList.remove('is-ping'); void ui.ring.offsetWidth; ui.ring.classList.add('is-ping'); }
  };
  ui.box.replaceChildren(
    h('div', { class: 'tt-card__h' }, coachFace(ctx, 'info', 42),
      h('div', null, h('span', { class: 'tt-card__w' }, `${COACH.nick} · ${i + 1} de ${total}`), h('h2', { id: 'tt-title' }, step.title)),
      h('button', { type: 'button', class: 'gd-x', 'aria-label': 'Parar o tutorial', dataset: { act: 'tour-pause' }, onClick: () => pauseTrail() }, icon('pause', 17))),
    h('p', { id: 'tt-text' }, words),
    h('div', { class: 'tt-prog', 'aria-hidden': 'true' }, h('i', { style: { width: ((i + 1) / total) * 100 + '%' } })),
    h('div', { class: 'tt-card__a' },
      step.skipAll ? act(step.skipAll, 'btn--ghost', () => { dropTrail(ctx, trail.id); if (trail.next) dropTrail(ctx, trail.next); toast('Combinado. Se precisar, o manual tem tudo.', 'good'); }, 'tour-out') : (waits || mode === 'card' && step.at) && act('Pular', 'btn--ghost', nextStep, 'tour-skip'),
      waits ? (step.tap ? step.show || mode === 'spot' : step.show && mode !== 'spot') && act('Me mostra', 'tt-main', reveal, 'tour-show')      // com o alvo à vista e o toque sendo do jogador, o botão não teria o que fazer
        : mode === 'card' && step.at && step.show ? act('Me mostra', 'btn--primary tt-main', reveal, 'tour-show')
          : act(step.ok || (i + 1 === total ? 'Fechar' : 'Entendi'), 'btn--primary tt-main', nextStep, 'tour-ok')));
}

// ---------- toque e teclado ----------
function onClick(e) {
  if (!run || !run.step.tap || run.tapped || !run.el || ui.layer.classList.contains('is-away')) return;
  if (!run.el.contains(e.target)) return;
  const mine = run.step;
  run.tapped = true;
  setTimeout(() => { if (run && run.step === mine) nextStep(); }, 260);
}
/** O foco circula entre o cartão e o alvo; Esc para o tutorial. */
function onKey(e) {
  if (!run || ui.layer.classList.contains('is-away')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); pauseTrail(); return; }
  // Enter (ou Espaço) avança quando o foco está no cartão ou em lugar nenhum; num botão ou no alvo, vale o próprio botão
  const { activeElement: now } = document, held = now !== ui.box && (ui.box.contains(now) || (run.el && run.el.contains(now)) || (ui.layer.dataset.mode === 'card' && now.matches(':focus-visible') && now !== document.body));
  if ((e.key === 'Enter' || e.key === ' ') && !held) { e.preventDefault(); e.stopImmediatePropagation(); ui.box.querySelector('.tt-main')?.click(); return; }
  if (e.key !== 'Tab') return;
  const can = 'button:not(:disabled), input, textarea, [href], [tabindex="0"]', mine = [...ui.box.querySelectorAll(can)], { el } = run;
  const theirs = el ? (el.matches(can) ? [el] : [...el.querySelectorAll(can)].filter(shown)) : [];
  if (ui.layer.dataset.mode === 'card') return;      // sem recorte, a tela toda está livre
  const list = [...mine, ...theirs], at = list.indexOf(document.activeElement);
  e.preventDefault(); e.stopImmediatePropagation();
  list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus();
}

// ---------- convite na primeira vez ----------
/** O que acabou de acontecer vem antes do que pode esperar. */
const NEWS = ['virada', 'queda', 'acesso', 'recuperacao', 'lesao', 'tribunal', 'vestiario', 'coletiva', 'classico', 'cartao', 'manchete'];
const ORDER = [...NEWS.map(trailById), ...TRAILS.filter((t) => !NEWS.includes(t.id))];
/** Cartão "quer que eu te mostre?" deste lugar, ou null. No máximo um assunto novo por semana. */
export function trailOffer(ctx, place = 'club') {
  if (run || ctx.state.match) return null;
  const m = memo(ctx), c = scope(ctx), week = ctx.state.stats.played;
  for (const x of TRAILS) if (x.again && (m.done[x.id] || m.off[x.id]) && week - (m.offered[x.id] ?? 0) >= x.again) { delete m.done[x.id]; delete m.off[x.id]; delete m.offered[x.id]; }      // fase ruim pode voltar
  const resume = place === 'club' && m.active && trailById(m.active);
  if (resume && !(resume.inMatch)) return offerCard(ctx, resume, true);
  const used = Object.values(m.offered).includes(week) && !Object.entries(m.offered).some(([id, w]) => w === week && !m.done[id] && !m.off[id]);
  const t = ORDER.find((x) => !m.done[x.id] && !m.off[x.id] && !x.inMatch && [].concat(x.place || 'club').includes(place) && (!used || place !== 'club' || m.offered[x.id] === week) && safe(() => x.when(c), false));
  if (!t) return null;
  if (m.offered[t.id] !== week) {
    const first = m.offered[t.id] == null;
    m.offered[t.id] = week; saveNotes();
    // hora que não se repete (acesso, queda): o auxiliar chega sozinho, se a tela estiver livre
    if (t.strong && first && place === 'club') setTimeout(() => { if (!run && !topSheet() && !ctx.state.match && document.querySelector('#tab-club[aria-current]') && safe(() => t.when(scope(ctx)), false)) startTrail(ctx, t.id); }, 1100);
  }
  return offerCard(ctx, t, false);
}
function offerCard(ctx, t, resume) {
  const go = () => { el.remove(); startTrail(ctx, t.id); };
  const el = h('section', { class: 'gd-tip gd-tip--good tt-offer', role: 'note', 'aria-label': 'Convite para o tutorial', dataset: { trail: t.id } }, coachFace(ctx, 'good'),
    h('div', { class: 'gd-tip__b' }, h('span', { class: 'gd-tip__who' }, resume ? 'Parou no meio' : 'Primeira vez'),
      h('p', null, resume ? `${t.title}: continuo de onde paramos?` : `${t.title}: ${t.about.charAt(0).toLowerCase() + t.about.slice(1)}. Quer que eu te mostre?`),
      h('div', { class: 'gd-tip__a' }, h('button', { type: 'button', class: 'btn btn--sm gd-tip__go', dataset: { act: 'trail-go' }, onClick: go }, resume ? 'Continuar' : 'Me mostra', icon('arrow-right', 16)),
        h('button', { type: 'button', class: 'btn btn--sm btn--ghost', dataset: { act: 'trail-no' }, onClick: () => { dropTrail(ctx, t.id); el.remove(); } }, 'Agora não'))));
  return el;
}
/** Primeira abertura de um clube novo: a semana de estreia começa sozinha. Chame depois que o Clube aparecer. */
export function autoTutor(ctx) {
  if (run && run.state !== ctx.state) halt();
  const m = memo(ctx), t = TRAILS.find((x) => x.auto);
  if (run || m.active || m.done[t.id] || m.off[t.id] || !safe(() => t.when(scope(ctx)), false)) return false;
  return startTrail(ctx, t.id);
}

/** Todas as trilhas, para começar, retomar ou refazer. */
export function openTrails(ctx) {
  const m = memo(ctx), live = !!ctx.state.match;
  const sheet = openSheet({ title: 'Aprender jogando', content: h('div', { class: 'stack' },
    h('p', { class: 'muted' }, live ? 'Tem jogo rolando. Os tutoriais voltam depois do apito final.' : `${COACH.nick} aponta na tela e espera você ${byMouse() ? 'clicar' : 'tocar'}. Dá para parar e voltar quando quiser.`),
    h('div', { class: 'card card--flush rows-2' }, TRAILS.filter((t) => (!t.inMatch || live) && (!t.desk || byMouse())).map((t) => {
      const [label, kind] = m.active === t.id ? ['No meio', 'warn'] : m.done[t.id] ? ['Feito', 'good'] : ['', ''];
      return h('button', { type: 'button', class: 'row row--tap', disabled: live && !t.inMatch, dataset: { trail: t.id }, onClick: () => {
        if (m.active !== t.id) delete m.at[t.id];
        for (const x of [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__head [aria-label="Fechar"]')].reverse()) x.click();
        setTimeout(async () => { if (t.id !== 'semana' && !t.inMatch) await goTo(ctx, { market: 'market', patrocinios: 'finance:patrocinios', socios: 'finance:socios' }[[].concat(t.place)[0]] || 'club'); startTrail(ctx, t.id); }, 260);
      } }, h('span', { class: 'tile', style: { '--tile': t.color } }, icon(t.icon, 20)), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, t.title), h('span', { class: 'row__sub' }, t.about)),
      h('span', { class: 'row__end' }, label && h('span', { class: 'pill pill--' + kind }, label), icon('chevron-right', 17)));
    }))) });
  sheet.el.classList.add('tt-trails');
  return sheet;
}

// ---------- aviso antes da decisão ----------
/**
 * Mostra o risco e deixa o jogador decidir. Resolve 'ok' (nada a dizer), 'forced' (viu e seguiu) ou false (desistiu).
 * Quem recebe 'forced' não precisa perguntar de novo.
 */
const told = new Map();
/** Quem já ouviu não ouve de novo toda hora: na coletiva, uma vez por temporada; antes do jogo, o aviso leve descansa quatro rodadas. */
function heard(ctx, decision, w) {
  if (decision.kind !== 'press' && !(decision.kind === 'play' && w.nivel !== 'perigo')) return false;
  const key = [ctx.state.sim?.seed, ctx.state.club.name, ctx.state.season.number, w.titulo].join('|'), last = told.get(key), now = ctx.state.stats.played;
  if (last != null && (decision.kind === 'press' || now - last < 4)) return true;
  told.set(key, now);
  return false;
}
/** O aviso que esta decisão merece, ou null. min: 'perigo' cala os mais leves, para tela que já mostra o efeito. */
export function assistantWarns(ctx, decision, { min } = {}) {
  const w = assistantCheck(ctx.state, decision, ctx.sim);
  return w && w.nivel !== 'dica' && (min !== 'perigo' || w.nivel === 'perigo') ? w : null;
}
/** note: o que a pergunta da tela diria (preço, prazo), para caber tudo em uma pergunta só. */
export function assistantGate(ctx, decision, { min, note } = {}) {
  const w = assistantWarns(ctx, decision, { min });
  if (!w || heard(ctx, decision, w)) return Promise.resolve('ok');
  return new Promise((resolve) => {
    let answer = false, then = null;
    openSheet({
      title: w.titulo, variant: 'alert',
      content: h('div', { class: ['tt-gate', 'tt-gate--' + w.nivel] }, coachFace(ctx, w.nivel === 'perigo' ? 'bad' : 'warn', 50),
        h('div', null, h('p', { class: 'tt-gate__p' }, w.porque), w.outros.slice(0, 2).map((x) => h('p', { class: 'tt-gate__o' }, icon('triangle-alert', 15), h('span', null, h('b', null, x.titulo + '. '), x.porque))),
          h('p', { class: 'tt-gate__s' }, icon('lightbulb', 16), h('span', null, w.sugestao)), note && h('p', { class: 'tt-gate__n' }, note))),
      actions: [
        { label: w.seguirMesmoAssim, kind: 'ghost', onClick: () => { answer = 'forced'; } },
        { label: w.atalho?.label || 'Vou pensar', kind: 'primary', onClick: () => { then = w.atalho?.go; } },
      ],
      onClose: () => {
        resolve(answer);
        if (!then) return;
        for (const x of [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__head [aria-label="Fechar"]')].reverse()) x.click();      // o atalho leva a outra tela: a folha da decisão sai da frente
        setTimeout(() => goTo(ctx, then), 240);
      },
    });
  });
}

/** O mesmo aviso em uma linha, para controle que se mexe aos poucos (ingresso). null quando não há o que dizer. */
export function assistantNote(ctx, decision) {
  const w = assistantCheck(ctx.state, decision, ctx.sim);
  return w && w.nivel !== 'dica' ? h('p', { class: ['tt-note1', 'tt-note1--' + w.nivel] }, coachFace(ctx, w.nivel === 'perigo' ? 'bad' : 'warn', 34), h('span', null, w.porque)) : null;
}

export const tutorMemo = memo;
plugTutor({ busy: tutorBusy, offer: trailOffer, openTrails });
