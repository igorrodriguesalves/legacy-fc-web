// Vitrine dos patrocínios (docs/VITRINE.md): a folha encolhe para um cartão, a câmera abre o estádio, voa até o espaço à venda e mostra a marca no lugar.
// Quem abre é commercial.js, que carrega este arquivo à parte: sem ele, sem cena 3D ou com o tutorial conduzindo, a proposta aparece na lista de sempre.
// Aqui não mora regra nenhuma: valor, multa, risco e trava vêm da simulação, e os botões são os mesmos do cartão da lista (kit.offerCard).
import { h, icon, money, openSheet } from '../kit.js';
import { view, onLayout } from '../layout.js';
import { registerKeys } from '../keys.js';
import { tutorBusy } from './tutor.js';
import { audio } from '../../audio/index.js';

let broken = false, opening = false;
const list = (v) => (Array.isArray(v) ? v : []);

/** Dá para usar a vitrine agora? O tutorial aponta para os cartões da lista: enquanto ele conduz, vale a lista. */
export const on = (ctx) => !broken && !ctx.state.match && typeof ctx.scene?.showcase === 'function' && !tutorBusy();
/** Lista aberta com a vitrine e o tutorial começou por cima: redesenha com os cartões que ele sabe apontar. */
const watched = new WeakSet();
export function followTutor(hub) {
  if (!hub.sheet || watched.has(hub.sheet)) return;
  watched.add(hub.sheet);
  const id = setInterval(() => { if (!hub.sheet?.el.isConnected) clearInterval(id); else if (tutorBusy()) { clearInterval(id); hub.refresh(); } }, 500);
}
/** Adianta o módulo da cena e o detalhe do estádio enquanto o jogador lê a lista. */
export function warm(ctx) { try { ctx.scene.showcase().then((s) => s?.prepare()).catch(() => {}); } catch { /* a abertura tenta de novo e, se falhar, cai na lista */ } }

/** Linha da proposta na lista: o toque leva ao lugar. */
export function row(o, kit, ctx, open) {
  const last = o.expiresRound - ctx.state.season.round < 1;
  return h('button', { class: 'card row row--tap vt-row', type: 'button', dataset: { offer: o.id, k: 'see-' + o.id }, style: { '--b': kit.brandBg(o.brand) }, onClick: open },
    kit.brandMark(o.brand),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, o.brand.name), h('span', { class: 'row__sub' }, `${o.slotLabel || 'Patrocínio'}, ${kit.seasons(o.seasonsLeft)}`),
      (last || o.blocked) && h('span', { class: ['vt-row__why', 'is-warn'] }, icon(o.blocked ? 'ban' : 'hourglass', 13), o.blocked ? 'Não dá para assinar agora' : 'Última rodada na mesa')),
    h('span', { class: 'row__end' }, o.barter ? h('span', { class: 'row__sub' }, 'Permuta') : h('span', { class: 'vt-row__pay num' }, money(o.weekly), h('small', null, 'por semana')), icon('chevron-right', 18)));
}

/** O estado como fica se a proposta for assinada, só para a cena pintar. Quem sai (`replaces`) é a simulação que diz. */
function preview(state, o) {
  const S = state.sponsors, slots = { ...S.slots };
  if (o.slot === 'boards') slots.boards = [...list(S.slots.boards).filter((d) => !o.replaces || d.id !== o.replaces.id), o];
  else slots[o.slot] = o;
  return { sponsors: { ...S, slots } };
}

/**
 * Abre a vitrine. start: { offer: id } percorre todas as propostas da mesa; { slot } percorre um espaço: propostas, contratos e a vaga livre.
 * Devolve false se a cena não respondeu: quem chamou abre o formato antigo.
 */
export async function open(hub, kit, start) {
  const { ctx } = hub;
  if (opening || document.querySelector('.sheet-layer--vitrine:not(.is-closing)')) return true;
  opening = true;
  let scene = null;
  try { scene = await Promise.race([ctx.scene.showcase(), new Promise((r) => setTimeout(r, 4000, null))]); } catch (err) { console.warn('Vitrine sem cena:', err?.message || err); } finally { opening = false; }
  if (!scene) { broken = true; return false; }

  const items = itemsOf();
  if (!items.length) return false;
  let at = Math.max(0, items.findIndex((x) => x.id === start.offer)), side = 'next', more = view.split === 'lado', flying = false, closed = false, token = 0, found = true;
  const under = hub.sheet?.el?.parentElement, head = h('span', { class: 'vt-head' }), body = h('div', { class: 'vt-body' });
  const inner = { ...hub, refresh() { hub.refresh(); if (!closed) settle(); } };

  function itemsOf() {
    const offers = kit.openOffers(ctx);
    if (!start.slot) return offers.map((o) => ({ kind: 'offer', slot: o.slot, id: o.id }));
    const x = kit.slotStates(ctx)[start.slot];
    if (!x) return [];
    const out = offers.filter((o) => o.slot === start.slot).map((o) => ({ kind: 'offer', slot: o.slot, id: o.id }));
    if (!x.unlocked) return [...out, { kind: 'lock', slot: start.slot }];
    x.deals.forEach((d) => out.push({ kind: 'deal', slot: start.slot, id: d.id }));
    if (!out.some((q) => q.kind === 'offer') && x.deals.length < (x.capacity || 1)) out.push({ kind: 'free', slot: start.slot });
    return out;
  }
  const offerOf = (id) => kit.openOffers(ctx).find((o) => o.id === id) || null;
  const dealOf = (id) => Object.values(kit.slotStates(ctx)).flatMap((x) => x.deals).find((d) => d.id === id) || null;

  // ---------- janela ----------
  const sheet = openSheet({ title: head, content: body, variant: 'vitrine', onClose: leave }), layer = sheet.el.parentElement;
  const count = h('span', { class: 'vt-count glass', 'aria-live': 'polite' }), hint = h('span', { class: 'vt-hint glass' }, icon('fast-forward', 15), 'Toque para pular');
  const arrow = (dir, name, label) => h('button', { class: ['vt-arrow glass', dir < 0 ? 'vt-arrow--l' : 'vt-arrow--r'], type: 'button', 'aria-label': label, dataset: { act: dir < 0 ? 'vt-prev' : 'vt-next' }, onClick: (e) => { e.stopPropagation(); go(at + dir); } }, icon(name, 22));
  const stage = h('div', { class: 'vt-stage', dataset: { act: 'vt-skip', state: 'fly' }, onClick: skip }, count, hint, arrow(-1, 'chevron-left', 'Anterior'), arrow(1, 'chevron-right', 'Próxima'));
  layer.insertBefore(stage, sheet.el);
  const isTop = () => [...document.querySelectorAll('.sheet-layer:not(.is-closing)')].at(-1) === layer;
  const offKeys = registerKeys([
    { key: ['space', 'enter'], show: 'Espaço', label: 'Pular a câmera', group: 'Vitrine', sheet: true, when: () => flying && isTop(), run: skip },
    { key: 'arrowleft', show: '←', label: 'Proposta anterior', group: 'Vitrine', sheet: true, when: () => items.length > 1 && isTop(), run: () => go(at - 1) },
    { key: 'arrowright', show: '→', label: 'Próxima proposta', group: 'Vitrine', sheet: true, when: () => items.length > 1 && isTop(), run: () => go(at + 1) },
    { key: 'c', label: 'Comparar: como está, como fica', group: 'Vitrine', sheet: true, when: () => items[at]?.kind === 'offer' && isTop(), run: () => look(side === 'next' ? 'now' : 'next') },
  ]);
  const offLayout = onLayout(() => requestAnimationFrame(measure)), ro = new ResizeObserver(measure);
  under?.classList.add('is-under');
  document.documentElement.classList.add('has-vitrine');
  ro.observe(sheet.el);
  try { draw(); } catch (err) { console.warn('Vitrine desligada:', err?.message || err); broken = true; sheet.close(); return false; }      // nada de camada pela metade: volta o formato antigo
  fly();
  return true;

  /** A cena enquadra o espaço no que o cartão deixa livre. */
  function measure() {
    if (closed) return;
    const W = layer.clientWidth, H = layer.clientHeight, s = sheet.el, a = view.split === 'lado' ? { top: 0, left: 0, right: W - s.offsetLeft, bottom: 0 } : { top: 0, left: 0, right: 0, bottom: Math.max(H - s.offsetTop, view.split === 'mesa' ? H / 2 : 0) };
    stage.style.right = a.right + 'px'; stage.style.bottom = a.bottom + 'px';
    try { scene.setArea(a); } catch (err) { fail(err); }
  }
  function skip() { if (flying) scene.skip(); }
  function look(which) {
    side = which;
    for (const b of body.querySelectorAll('[data-side]')) b.setAttribute('aria-pressed', String(b.dataset.side === side));
    scene.look(side);
  }
  function go(i) { if (closed || !items.length) return; at = (i + items.length) % items.length; side = 'next'; draw(); fly(); }

  async function fly() {
    const my = ++token, it = items[at], o = it.kind === 'offer' ? offerOf(it.id) : null, now = ctx.state, deals = list(kit.slotStates(ctx)[it.slot]?.deals);
    const next = o && preview(now, o), index = it.slot !== 'boards' ? 0 : o ? next.sponsors.slots.boards.length - 1 : it.kind === 'deal' ? deals.findIndex((d) => d.id === it.id) : deals.length;
    flying = true; stage.dataset.state = 'fly';
    try {
      measure();
      const r = await scene.show({ slot: it.slot, index, now, next, side, won: it.kind === 'deal' });
      if (closed || my !== token) return;
      if (found !== r.found) { found = r.found; draw(); }
      await r.arrived;
    } catch (err) { if (!closed) fail(err); return; }
    if (closed || my !== token) return;
    flying = false; stage.dataset.state = 'still';
  }
  /** A cena falhou no meio: fecha a vitrine e abre o mesmo assunto no formato antigo. */
  function fail(err) { console.warn('Vitrine desligada:', err?.message || err); broken = true; const slot = items[at]?.slot; sheet.close(); hub.refresh(); if (slot) kit.openSlot(hub, slot); }

  // ---------- cartão ----------
  function draw() {
    const it = items[at];
    count.textContent = items.every((x) => x.kind === 'offer') ? `Proposta ${at + 1} de ${items.length}` : `${at + 1} de ${items.length}`;
    layer.classList.toggle('has-many', items.length > 1);
    ({ offer: drawOffer, deal: drawDeal, free: drawEmpty, lock: drawEmpty, signed: drawSigned })[it.kind](it);
    measure();
  }
  function missing() { return !found && h('p', { class: 'vt-note' }, icon('eye-off', 15), h('span', null, 'Este espaço ainda não aparece na maquete.')); }

  function drawOffer(it) {
    const o = offerOf(it.id);
    if (!o) { drop(); return; }
    const full = kit.offerCard(inner, o, 0), pick = (sel) => full.querySelector(sel), n = list(o.clauses).length, risks = list(o.risks).length;
    const parts = { top: pick('.cm-offer__top'), pay: pick('.cm-offer__pay'), act: pick('.cm-offer__act'), swap: pick('.cm-swap'), stop: o.blocked && [...full.querySelectorAll('.cm-offer__due')].at(-1) };
    sheet.el.dataset.offer = o.id;
    sheet.el.style.setProperty('--b', kit.brandBg(o.brand));
    head.replaceChildren(...parts.top.childNodes);
    for (const el of Object.values(parts)) if (el) el.remove();
    const rest = h('div', { class: 'vt-rest', id: 'vt-rest', hidden: !more }, [...full.children]);
    const toggle = h('button', { class: 'vt-more', type: 'button', 'aria-expanded': String(more), 'aria-controls': 'vt-rest', dataset: { act: 'vt-more' }, onClick: () => { more = !more; toggle.setAttribute('aria-expanded', String(more)); rest.hidden = !more; if (more) sheet.body.scrollTop = 0; measure(); } },
      h('span', { class: 'pill' }, icon('calendar-days', 13), kit.seasons(o.seasonsLeft)),
      n ? h('span', { class: 'pill pill--warn' }, icon('triangle-alert', 13), n === 1 ? '1 cláusula' : `${n} cláusulas`) : risks ? h('span', { class: 'pill pill--warn' }, icon('triangle-alert', 13), risks === 1 ? '1 risco' : `${risks} riscos`) : h('span', { class: 'pill pill--good' }, icon('circle-check', 13), 'Sem cláusulas'),
      h('b', null, 'Detalhes'), icon('chevron-down', 18));
    const sides = h('div', { class: 'segmented vt-sides', role: 'group', 'aria-label': 'Comparar' }, [['now', 'Como está'], ['next', 'Como fica']].map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === side), dataset: { side: id }, onClick: () => look(id) }, label)));
    paint(h('div', { class: 'vt-pay' }, parts.pay.firstElementChild, found && sides), missing(), parts.swap, parts.stop, toggle, rest, parts.act);
  }
  function drawDeal(it) {
    const d = dealOf(it.id), x = kit.slotStates(ctx)[it.slot];
    if (!d) { drop(); return; }
    delete sheet.el.dataset.offer;
    sheet.el.style.setProperty('--b', kit.brandBg(d.brand));
    head.replaceChildren(kit.brandMark(d.brand), h('div', null, h('strong', { class: 'cm-offer__name' }, d.brand.name), h('span', { class: 'cluster' }, h('span', { class: 'pill pill--good' }, icon('file-check', 13), 'Em vigor'), h('span', { class: 'pill' }, x.label))));
    paint(h('div', { class: 'vt-pay' }, kit.payLine(d), h('span', { class: 'pill' }, icon('calendar-days', 13), kit.seasons(d.seasonsLeft))), missing(),
      h('div', { class: 'cm-offer__act' }, h('button', { class: 'btn btn--sm', type: 'button', dataset: { act: 'vt-deal' }, onClick: () => kit.openSlot(inner, it.slot) }, icon('file-text', 17), 'Ver contrato'), many()));
  }
  function drawEmpty(it) {
    const x = kit.slotStates(ctx)[it.slot], [ic, color] = kit.slotMeta(it.slot), lock = it.kind === 'lock';
    delete sheet.el.dataset.offer;
    sheet.el.style.setProperty('--b', lock ? '#55636d' : color);
    head.replaceChildren(h('span', { class: 'tile tile--lg', style: { '--tile': lock ? '#55636d' : color } }, icon(lock ? 'lock' : ic, 26)), h('div', null, h('strong', { class: 'cm-offer__name' }, x.label), h('span', { class: 'cluster' }, h('span', { class: ['pill', !lock && 'pill--info'] }, icon(lock ? 'lock' : 'tag', 13), lock ? 'Bloqueado' : 'À venda'))));
    paint(h('p', { class: 'vt-note' }, h('span', null, lock ? x.lockText || 'Ainda não dá para vender este espaço.' : [x.where, ' Quando uma marca se interessar, a proposta aparece aqui.'])), missing(), items.length > 1 && h('div', { class: 'cm-offer__act' }, many()));
  }
  function many() { return items.length > 1 && h('button', { class: 'btn btn--primary btn--sm', type: 'button', dataset: { act: 'vt-other' }, onClick: () => go(at + 1) }, 'Próximo espaço', icon('chevron-right', 17)); }
  function drawSigned(it) {
    const d = dealOf(it.id), left = items.filter((x) => x.kind === 'offer').length, next = () => { items.splice(at, 1); go(at >= items.length ? 0 : at); };
    delete sheet.el.dataset.offer;
    if (d) head.replaceChildren(kit.brandMark(d.brand), h('div', null, h('strong', { class: 'cm-offer__name' }, d.brand.name), h('span', { class: 'cluster' }, h('span', { class: 'pill pill--good' }, icon('signature', 13), 'Contrato assinado'))));
    paint(d && h('div', { class: 'vt-pay' }, kit.payLine(d), h('span', { class: 'pill' }, icon('calendar-days', 13), kit.seasons(d.seasonsLeft))),
      h('div', { class: 'cm-offer__act' }, left > 0 && h('button', { class: 'btn btn--ghost btn--sm', type: 'button', dataset: { act: 'vt-close' }, onClick: () => sheet.close() }, 'Fechar'),
        h('button', { class: 'btn btn--primary btn--sm', type: 'button', dataset: { key: 'next', act: left ? 'vt-after' : 'vt-close' }, onClick: left ? next : () => sheet.close() }, left ? ['Próxima proposta', icon('chevron-right', 17)] : 'Continuar')));
  }
  function paint(...nodes) { body.replaceChildren(...nodes.filter(Boolean)); }

  // ---------- depois de cada comando ----------
  /** Assinou, negociou, recusou ou a marca desistiu: o estado diz qual foi. */
  function settle() {
    const it = items[at];
    if (!it) return;
    if (it.kind === 'offer' && !offerOf(it.id)) {
      if (dealOf(it.id)) { it.kind = 'signed'; draw(); try { scene.sign(ctx.state); audio.cue({ type: 'press', kind: 'flash', count: 4 }); } catch (err) { fail(err); } } else drop();
      return;
    }
    if (it.kind === 'deal' && !dealOf(it.id)) { drop(); return; }
    draw();
  }
  /** O assunto saiu da mesa: passa para o próximo; sem próximo, fecha. Se há outra folha por cima (a resposta da marca), espera ela sair. */
  function drop() {
    if (!isTop()) { setTimeout(() => { if (!closed) drop(); }, 200); return; }
    items.splice(at, 1);
    if (items.length) go(at >= items.length ? 0 : at); else setTimeout(() => sheet.close(), 0);
  }

  function leave() {
    if (closed) return;
    closed = true; token++;
    offKeys(); offLayout(); ro.disconnect();      // tudo o que a abertura ligou
    under?.classList.remove('is-under');
    document.documentElement.classList.remove('has-vitrine');
    try { ctx.refreshInsets?.(); scene.close(); } catch (err) { console.warn('Vitrine ao fechar:', err?.message || err); broken = true; }
  }
}
