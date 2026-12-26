// Troca de jogadores: a substituição guiada da partida e as peças de comparação que a Escalação também usa.
// Nenhuma conta nem limiar mora aqui: vaga, efeito, veredito e sugestão vêm de pitchSlots, subPreview e subAdvice (contrato, 10.5).
import { h, icon, toast, openSheet, ovrBadge, posBadge, meter, versus, ask } from '../kit.js';
import { headOf } from '../face.js';
// squad.js também importa daqui: o ciclo é seguro porque tudo só é usado depois que os dois carregam
import { nickOf, shirt, SECTORS, POS_NAME } from './squad.js';
import { bondBand, BOND_COLOR } from './gestao.js';

export const ONE = { GK: 'goleiro', DEF: 'defensor', MID: 'meio-campista', ATT: 'atacante' };
export const MANY = { GK: 'Goleiros', DEF: 'Defensores', MID: 'Meio-campistas', ATT: 'Atacantes' };
const WHERE = { GK: 'no gol', DEF: 'na defesa', MID: 'no meio', ATT: 'no ataque' };
/** +1,5 ou −0,3: uma casa, com vírgula e sinal de menos de verdade. Zero vira "=". */
export const signedOne = (n) => { const v = Math.round(n * 10) / 10; return v ? (v > 0 ? '+' : '−') + String(Math.abs(v)).replace('.', ',') : '='; };
export const subsText = (n) => (n < 1 ? 'Acabaram as trocas' : n === 1 ? 'Resta 1 troca' : `Restam ${n} trocas`);

// ---------- o que a simulação responde ----------
/**
 * Quem pode ocupar o lugar de alguém, do melhor para o pior: [{ p, d: { atk, mid, def, ovr }, tone, tie, ref }].
 * Na partida testa a substituição; fora dela, a escalação. ref é quem está na vaga, para comparar.
 */
export function rank(ctx, outId, ids) {
  return ids.map((id) => {
    const v = ctx.sim.subPreview(ctx.state, outId, id), p = ctx.sim.playerById(ctx.state, id);
    return v && p && { p, d: v.delta, tone: { melhora: 'good', piora: 'bad' }[v.verdict] || 'even', tie: v.in.tie, ref: v.out };
  }).filter(Boolean).sort((a, b) => b.d.ovr - a.d.ovr || b.p.energy - a.p.energy);
}

/** O que a troca faz com o time, em uma linha: no máximo os dois setores que mais mudam. */
export function effectText(c, { whole = false, energy = null } = {}) {
  const parts = SECTORS.filter(([k]) => signedOne(c.d[k]) !== '=').sort((a, b) => Math.abs(c.d[b[0]]) - Math.abs(c.d[a[0]])).slice(0, 2).map(([k, label]) => `${label.toLowerCase()} ${signedOne(c.d[k])}`);
  const tail = parts.length ? `: ${parts.join(', ')}.` : '.';
  if (whole) return `O time volta a ficar completo${tail}`;
  return (c.tone === 'good' ? `O time melhora${tail}` : c.tone === 'bad' ? `O time perde força${tail}` : 'A força do time não muda.')
    + (parts.length < 2 && energy != null && c.p.energy - energy >= 25 ? ' Entra perna nova.' : '');
}

// ---------- mouse: arrastar e soltar ----------
/**
 * [data-drag] largado em cima de [data-drop], só com o mouse: no toque o dedo continua rolando a tela e vale o toque simples.
 * root precisa ser fixo (o conteúdo pode ser redesenhado no meio do caminho). start(chave), drop(de, para), end() se largou fora.
 */
export function dragOn(root, { start, drop, end }) {
  root.addEventListener('pointerdown', (e) => {
    const from = e.pointerType === 'mouse' && e.button === 0 && e.target.closest('[data-drag]');
    if (!from) return;
    const key = from.dataset.drag, stop = new AbortController(), on = (type, fn) => addEventListener(type, fn, { signal: stop.signal });
    let ghost = null, spot = null;
    const hover = (el) => { if (el === spot) return; spot?.classList.remove('is-over'); spot = el; spot?.classList.add('is-over'); };
    const finish = () => { stop.abort(); hover(null); ghost?.remove(); root.classList.remove('is-dragging'); };
    on('pointermove', (v) => {
      if (!ghost) {
        if (Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 7) return;
        const box = from.getBoundingClientRect();
        ghost = h('div', { class: 'ghost', 'aria-hidden': 'true', style: { width: box.width + 'px', margin: `${box.top - e.clientY}px 0 0 ${box.left - e.clientX}px` } });
        const copy = from.cloneNode(true);
        copy.removeAttribute('style');
        ghost.append(copy);
        document.body.append(ghost);
        root.classList.add('is-dragging');
        start?.(key);
      }
      ghost.style.transform = `translate(${v.clientX}px, ${v.clientY}px)`;
      const el = document.elementFromPoint(v.clientX, v.clientY)?.closest('[data-drop]');
      hover(el && root.contains(el) && el.dataset.drop !== key ? el : null);
    });
    on('pointerup', () => {
      const to = spot?.dataset.drop, moved = !!ghost;
      finish();
      if (!moved) return;
      const mute = (c) => { c.stopPropagation(); c.preventDefault(); };      // o clique que o navegador dispara ao soltar
      addEventListener('click', mute, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', mute, { capture: true }), 0);
      if (to != null) drop(key, to); else end?.();
    });
    on('pointercancel', () => { const moved = !!ghost; finish(); if (moved) end?.(); });
  });
}

/** Reserva em ficha pequena: posição, nome, energia e força. why: motivo de não poder jogar. */
export function benchChip(p, { picked, why, onPick, drag, far }) {
  return h('button', { type: 'button', class: ['bchip', far && 'is-far'], disabled: !!why, 'aria-pressed': String(!!picked), dataset: { bench: p.id, ...(drag && !why ? { drag, drop: drag } : {}) }, title: why || null,
    'aria-label': `${nickOf(p)}, ${ONE[p.pos]}, força ${p.ovr}, energia ${Math.round(p.energy)}${why ? ', ' + why : ''}`, onClick: () => onPick(p) },
  posBadge(p.pos), h('span', { class: 'bchip__m' }, h('strong', null, nickOf(p)), why ? h('span', { class: 'is-bad' }, why) : meter(p.energy)), ovrBadge(p.ovr));
}
const ORDER = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
export const byLine = (a, b) => ORDER[a.pos] - ORDER[b.pos] || b.ovr - a.ovr;

// ---------- cartão do candidato ----------
/** Tom de um valor pelas faixas da simulação (bands): 'good' | 'warn' | 'bad'. */
let BANDS = null;
export function toneIn(sim, kind, value) { BANDS ??= sim.bands?.() || {}; return (BANDS[kind] || []).find((b) => b.below == null || value < b.below)?.tone || 'good'; }
/** Força, energia, ritmo e entrosamento. ref: { p, tie } de quem está na vaga; null = sem comparação. */
export function compareRow(sim, p, tie, ref) {
  return h('span', { class: 'vsrow' },
    versus('dumbbell', 'Força', p.ovr, ref && ref.p.ovr, { badge: ovrBadge(p.ovr) }),
    versus('zap', 'Energia', p.energy, ref && ref.p.energy, { color: `var(--${toneIn(sim, 'energy', p.energy)})` }),
    p.sharpness != null && versus('activity', 'Ritmo', p.sharpness, ref && ref.p.sharpness, { color: '#6cc4ff' }),
    tie != null && versus('link', 'Entros.', tie, ref && ref.tie, { color: BOND_COLOR[bondBand(tie)] }));
}

const VERDICT = { good: ['trending-up', 'Melhora', 'good'], even: ['equal', 'Igual', ''], bad: ['trending-down', 'Piora', 'bad'] };
/**
 * Um candidato à vaga. opts: ref (para comparar), slot (posição da vaga), best (o primeiro da lista), picked (true/false: vira escolha
 * única; undefined: o toque já resolve), plain (sem veredito, quando não há com quem comparar), onPick, onTwice (duplo clique confirma).
 */
export function candidate(sim, c, { ref, slot, best, picked, plain, onPick, onTwice }) {
  const { p } = c, off = p.pos !== slot, now = picked == null, blind = plain || !c.d;
  const [ic, label, kind] = best ? ['star', 'Melhor opção', 'best'] : VERDICT[c.tone] || VERDICT.even;
  const cost = off ? (p.pos === 'GK' ? 'Goleiro na linha: só no desespero.' : slot === 'GK' ? 'Vai para o gol sem ser goleiro.' : `${POS_NAME[p.pos]} jogando ${WHERE[slot]}.`) : p.temp ? 'Garoto da comunidade, só por este jogo.' : '';
  const effect = !blind && (off || now) ? effectText(c) : '';
  return h('button', { type: 'button', class: ['cand', off && 'cand--off'], 'aria-pressed': now ? null : String(picked), dataset: { player: p.id, ...(onTwice ? { drag: 'in:' + p.id, drop: 'in:' + p.id } : {}) }, onClick: () => onPick(c), onDblclick: onTwice ? () => onTwice(c) : null },
    h('span', { class: 'cand__t' },
      h('span', { class: ['cand__o', now && 'cand__o--go'] }, icon(now ? 'arrow-up' : 'check', 15)),
      headOf(p, { size: 34 }), h('strong', null, nickOf(p)), posBadge(p.pos),
      (!blind || best) && h('span', { class: ['pill cand__v', kind && 'pill--' + kind] }, icon(ic, 13), label, !best && c.tone !== 'even' && h('b', { class: 'num' }, signedOne(c.d.ovr)))),
    compareRow(sim, p, c.tie, blind ? null : ref),
    (cost || effect) && h('span', { class: ['cand__c', !off && 'cand__c--soft'] }, icon(off ? 'shuffle' : p.temp ? 'heart-handshake' : { good: 'trending-up', bad: 'trending-down' }[c.tone] || 'equal', 14), h('span', null, [cost, effect].filter(Boolean).join(' '))));
}

/** Traz para a vista o que acabou de abrir. */
export const reveal = (el) => el && el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

/** Grupo "Improvisar", recolhido até alguém tocar. */
export function improvise(list, open, onToggle, draw) {
  if (!list.length) return null;
  return h('div', { class: 'wild' },
    h('button', { type: 'button', class: 'wild__h', 'aria-expanded': String(open), dataset: { act: 'improvise' }, onClick: onToggle },
      h('span', { class: 'tile tile--sm', style: { '--tile': '#8d63e6' } }, icon('shuffle', 16)),
      h('span', { class: 'row__main' }, h('strong', null, 'Improvisar'), h('span', { class: 'muted small' }, `${list.length} de outra posição, rendem menos`)),
      icon(open ? 'chevron-up' : 'chevron-down', 18)),
    open && list.map(draw));
}

// ---------- o olho do auxiliar ----------
const cardMark = (cls = '') => h('i', { class: 'gcard gcard--yellow ' + cls });
const WHY_LOOK = { keeper: ['bad', 'hand'], injured: ['bad', 'cross'], tired: ['warn', 'battery-low'], booked: ['warn', 'card'], poor: ['info', 'trending-down'] };

/** As trocas que o auxiliar faria agora, a mais importante primeiro: [{ out, why: { key, tag, text, kind, icon, urgent }, pick }]. */
export function advice(ctx) {
  const { sim, state } = ctx;
  return (ask(ctx, 'subAdvice') || []).map((a) => {
    const [kind, ic] = a.reason === 'tired' && a.urgency === 'high' ? ['bad', 'battery-warning'] : WHY_LOOK[a.reason] || WHY_LOOK.poor;
    return { out: sim.playerById(state, a.outId), pick: { p: sim.playerById(state, a.inId) }, why: { key: a.reason, tag: a.tag, text: a.text, kind, icon: ic, urgent: a.urgency === 'high' } };
  }).filter((a) => a.out && a.pick.p);
}
/** Notas ao vivo da imprensa: { id: { rating, trend } }. rating null = ainda é cedo para dar nota. */
const ratingsOf = (ctx) => Object.fromEntries((ask(ctx, 'matchRatings') || []).map((r) => [r.playerId, r]));

const whyIcon = (why, size = 17) => (why.icon === 'card' ? cardMark('gcard--l') : icon(why.icon, size));
/** Sugestão pronta: ler, tocar em "Trocar agora" e pronto. onOpen abre o fluxo com a dupla já escolhida; onHush dispensa. */
export function adviceCard(a, { onSwap, onOpen, onHush, cls }) {
  if (!a) return null;
  return h('section', { class: ['advice', 'advice--' + a.why.kind, cls], 'aria-label': 'Sugestão do auxiliar', dataset: { advice: a.out.id } },
    h('button', { type: 'button', class: 'advice__t', dataset: { act: 'advice-open' }, onClick: () => onOpen(a) },
      h('span', { class: 'advice__i' }, whyIcon(a.why)),
      h('span', { class: 'advice__m' }, h('strong', null, `Sai ${nickOf(a.out)}, entra ${nickOf(a.pick.p)}`), h('span', null, a.why.text))),
    h('button', { type: 'button', class: 'btn btn--sm btn--primary advice__go', dataset: { act: 'advice-swap' }, onClick: () => onSwap(a.out, a.pick.p) }, 'Trocar agora'),
    onHush && h('button', { type: 'button', class: 'advice__x', 'aria-label': 'Dispensar a sugestão', dataset: { act: 'advice-hush' }, onClick: () => onHush(a) }, icon('x', 16)));
}

/** Os mais cansados em botões: o toque abre o fluxo com o jogador já escolhido para sair. */
export function tiredChips(ctx, onPick, n = 3) {
  const list = ctx.sim.pitchSlots(ctx.state).map((s) => s.id && ctx.sim.playerById(ctx.state, s.id)).filter(Boolean).sort((a, b) => a.energy - b.energy).slice(0, n);
  return h('div', { class: 'legs' }, list.map((p) => h('button', { type: 'button', class: 'legs__p', dataset: { tired: p.id }, 'aria-label': `${nickOf(p)}, energia ${Math.round(p.energy)}. Escolher quem entra`, onClick: () => onPick(p.id) },
    h('strong', null, nickOf(p)), h('span', { class: 'legs__e num' }, icon('zap', 12), Math.round(p.energy)), meter(p.energy, 100, toneIn(ctx.sim, 'energy', p.energy)))));
}

// ---------- campinho da partida ----------
const numberOf = (ctx, p) => ctx.state.legacy?.shirts?.[p.id] || ctx.state.squad.findIndex((q) => q.id === p.id) + 1;      // camisa fixa da memória do clube; sem ela, a ordem do elenco

function fieldToken(ctx, slot, picked, flagged, onPick, want, grade) {
  const p = slot.id && ctx.sim.playerById(ctx.state, slot.id);
  if (!p) return h('span', { class: 'ftok ftok--gone' }, h('span', { class: 'ftok__hole' }, h('i', { class: 'gcard gcard--red gcard--l' })), h('span', { class: 'ftok__n' }, 'Expulso'));
  const c = ctx.state.club.colors, yellow = !!slot.booked, edge = !!slot.oneFromBan;
  const why = flagged && flagged.why, hurt = p.injuredWeeks > 0, note = grade?.rating ?? null, noteText = note == null ? '–' : note.toFixed(1).replace('.', ',');
  return h('button', {
    type: 'button', class: ['ftok', why && 'ftok--' + why.kind, picked && 'is-out', want && (want.pos === slot.pos ? 'is-target' : 'is-far')], 'aria-pressed': String(picked), dataset: { out: p.id, drag: 'out:' + p.id, drop: 'out:' + p.id },
    'aria-label': `${POS_NAME[slot.pos]}: ${nickOf(p)}, força ${p.ovr}, energia ${Math.round(p.energy)}${note != null ? `, nota ${noteText}` : ''}${yellow ? ', com amarelo' : ''}${edge ? ', pendurado' : ''}${why ? ', ' + why.tag : ''}`,
    onClick: () => onPick(p.id),
  },
  h('span', { class: 'ftok__s' }, shirt(slot.pos === 'GK' ? { primary: c.secondary, secondary: c.primary } : c, 38), ovrBadge(p.ovr),
    (yellow || edge) && h('span', { class: 'ftok__c' }, cardMark(edge ? 'gcard--edge' : '')), hurt ? h('span', { class: 'ftok__c ftok__c--hurt' }, icon('cross', 12)) : grade && h('span', { class: ['ftok__r num', note == null ? 'is-none' : { good: 'is-hi', bad: 'is-lo' }[toneIn(ctx.sim, 'rating', note)]] }, noteText)),
  h('span', { class: 'ftok__n' }, nickOf(p)),
  h('span', { class: 'ftok__e' }, meter(p.energy, 100, toneIn(ctx.sim, 'energy', p.energy)), h('b', { class: 'num' }, Math.round(p.energy))), (why || p.temp) && h('span', { class: ['ftok__w', !why && 'ftok__w--kid'] }, why ? why.tag : 'comunidade'));
}

function field(ctx, outId, onPick, want) {
  const slots = ctx.sim.pitchSlots(ctx.state), flags = advice(ctx), grades = ratingsOf(ctx), line = (pos) => slots.filter((s) => s.pos === pos);
  return h('div', { class: 'campo', dataset: { tutor: 'sai' } }, h('i', { class: 'campo__a', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    ['ATT', 'MID', 'DEF', 'GK'].map((pos) => h('div', { class: 'campo__l', role: 'group', 'aria-label': MANY[pos] },
      line(pos).map((s) => fieldToken(ctx, s, !!s.id && s.id === outId, flags.find((f) => f.out.id === s.id), onPick, want, grades[s.id])))));
}

/** Legenda só com o que está no campo agora. */
function fieldLegend(ctx) {
  const slots = ctx.sim.pitchSlots(ctx.state), yellow = slots.some((s) => s.booked), edge = slots.some((s) => s.oneFromBan);
  return h('div', { class: 'cluster legend flegend' }, h('span', null, icon('zap', 13), 'Energia'), !!ctx.sim.matchRatings && h('span', null, h('i', { class: 'ftok__r ftok__r--key num' }, '6,5'), 'Nota'), yellow && h('span', null, cardMark(), 'Amarelo hoje'), edge && h('span', null, cardMark('gcard--edge'), 'Pendurado'));
}

// ---------- fluxo da substituição ----------
/**
 * Folha guiada: quem sai → quem entra → confirmar. Na folha larga os dois passos ficam lado a lado.
 * opts: open (abre a folha; a partida passa a dela, que segura o relógio), outId (já escolhido), inId, info (placar e minuto, pronto),
 * onSwap(sai, entra) → true se a troca valeu.
 */
export function openSwap(ctx, { open = openSheet, outId = null, inId = null, info, onSwap }) {
  const { sim } = ctx;
  const at = { out: null, inn: null, step: 'out', wild: false, want: null };   // want: o reserva escolhido antes de quem sai (tela larga)
  const cache = new Map();
  const box = h('div', { class: 'swap' }), left = h('section', { class: 'swap__p swap__p--out', 'aria-label': 'Quem sai' }), right = h('section', { class: 'swap__p swap__p--in', 'aria-label': 'Quem entra' });
  box.append(left, right);
  const foot = h('div', { class: 'swap__f' });
  const slotOf = (id) => sim.pitchSlots(ctx.state).find((s) => s.id === id);
  const player = (id) => id && sim.playerById(ctx.state, id);
  /** { same, other } do banco para a vaga de quem sai, do melhor para o pior. */
  const optionsFor = (id) => {
    if (!cache.has(id)) {
      const all = rank(ctx, id, ctx.state.match.bench), { pos } = slotOf(id);
      const fit = (c) => (c.p.pos === 'GK') === (pos === 'GK');       // goleiro na linha, ou sem goleiro no gol: último caso
      cache.set(id, { pos, same: all.filter((c) => c.p.pos === pos), other: all.filter((c) => c.p.pos !== pos).sort((a, b) => fit(b) - fit(a)) });
    }
    return cache.get(id);
  };
  const choose = (id, inn) => {
    if (!slotOf(id)) return;
    const { same } = optionsFor(id);
    Object.assign(at, { want: null, out: id, inn: inn || (same[0] ? same[0].p.id : null), step: 'in', wild: !same.length || (!!inn && !same.some((c) => c.p.id === inn)) });
  };
  const picked = () => { if (!at.out || !at.inn) return null; const o = optionsFor(at.out); return [...o.same, ...o.other].find((c) => c.p.id === at.inn) || null; };
  const confirm = (po, pi) => { if (onSwap(po, pi)) sheet.close(); };
  const back = () => { at.step = 'out'; draw(true); };

  function drawLeft(hint) {
    const m = ctx.state.match;
    left.replaceChildren(
      h('div', { class: 'swap__h' }, h('h3', null, h('span', { class: 'only-wide' }, 'Quem sai?'), h('span', { class: 'only-narrow muted' }, 'Toque em quem vai sair')), h('span', { class: 'pill' }, icon('arrow-left-right', 13), subsText(m.subsLeft))),
      hint && adviceCard(hint, { cls: 'only-narrow', onSwap: confirm, onOpen: (a) => { choose(a.out.id, a.pick.p.id); draw(true); } }) || '',
      field(ctx, at.out, (id) => { if (id !== at.out) choose(id, at.want); else at.step = 'in'; draw(true); }, player(at.want)), fieldLegend(ctx));
  }

  function drawRight(hint) {
    const po = player(at.out);
    if (!po) {
      right.replaceChildren(h('div', { class: 'swap__h' }, h('h3', null, 'Quem entra?')),
        hint && adviceCard(hint, { onSwap: confirm, onOpen: (a) => { choose(a.out.id, a.pick.p.id); draw(true); } }) || '',
        h('p', { class: 'muted small swap__tip' }, at.want ? `${nickOf(player(at.want))} entra no lugar de quem? Toque no campinho.` : 'Escolha quem sai no campinho, ou comece por quem entra.'),
        h('div', { class: 'bench' }, ctx.state.match.bench.map(player).filter(Boolean).sort(byLine).map((p) => benchChip(p, { picked: p.id === at.want, drag: 'in:' + p.id, onPick: () => { at.want = at.want === p.id ? null : p.id; draw(); } }))));
      return;
    }
    const { same, other, pos } = optionsFor(at.out), pi = player(at.inn), hurt = po.injuredWeeks > 0;
    const ref = { p: po, tie: (same[0] || other[0] || {}).ref?.tie ?? null };
    const card = (c, i, best) => candidate(sim, c, { ref, slot: pos, best, picked: c.p.id === at.inn, onPick: () => { at.inn = c.p.id; draw(); }, onTwice: () => confirm(po, c.p) });
    right.replaceChildren(
      h('div', { class: 'swap__h only-wide' }, h('h3', null, 'Quem entra?')),
      h('div', { class: 'plate' },
        h('div', { class: 'plate__r' },
          h('button', { type: 'button', class: 'plate__s plate__s--out', 'aria-label': `Sai ${nickOf(po)}. Trocar a escolha`, dataset: { act: 'swap-back' }, onClick: back },
            h('span', { class: 'led' }, numberOf(ctx, po)), h('span', { class: 'plate__n' }, h('span', null, icon('arrow-down', 13), 'Sai'), h('strong', null, nickOf(po)))),
          h('div', { class: ['plate__s plate__s--in', !pi && 'is-empty'] },
            h('span', { class: 'plate__n' }, h('span', null, 'Entra', icon('arrow-up', 13)), h('strong', null, pi ? nickOf(pi) : 'Quem?')), h('span', { class: 'led' }, pi ? numberOf(ctx, pi) : '--'))),
        h('div', { class: 'plate__b' }, compareRow(sim, po, ref.tie, null)),
        hurt && h('p', { class: 'plate__w' }, icon('cross', 15), `${nickOf(po)} se machucou e não volta.`)),
      same.length ? h('h4', { class: 'swap__g' }, `${MANY[pos]} no banco`)
        : h('p', { class: 'swap__none' }, icon('user-round-x', 18), h('span', null, h('strong', null, `Sem ${ONE[pos]} no banco.`), other.length ? ' Dá para improvisar alguém de outra posição.' : ' Não há mais ninguém para entrar.')),
      ...same.map((c, i) => card(c, i, i === 0)),
      improvise(other, at.wild, () => { at.wild = !at.wild; draw(); if (at.wild) reveal(right.querySelector('.wild')); }, (c, i) => card(c, i, false)) || '');
  }

  function drawFoot() {
    const c = picked(), po = player(at.out);
    foot.dataset.step = at.step;
    foot.replaceChildren(
      h('p', { class: ['swap__e', c && 'is-' + (po.injuredWeeks > 0 ? 'good' : c.tone)], 'aria-live': 'polite' },
        c ? [icon(po.injuredWeeks > 0 || c.tone === 'good' ? 'trending-up' : c.tone === 'bad' ? 'trending-down' : 'equal', 16), effectText(c, { whole: po.injuredWeeks > 0, energy: po.energy })]
          : po ? 'Escolha quem entra.' : 'Escolha quem sai no campinho.'),
      h('div', { class: 'swap__a' },
        h('button', { type: 'button', class: 'btn btn--icon only-narrow', 'aria-label': 'Voltar para quem sai', dataset: { act: 'swap-prev' }, onClick: back }, icon('arrow-left', 20)),
        h('button', { type: 'button', class: 'btn btn--primary', disabled: !c, dataset: { act: 'swap-ok', tutor: 'entra' }, onClick: () => { if (c) confirm(po, c.p); } }, icon('arrow-left-right', 19),
          h('span', null, c ? `Sai ${nickOf(po)}, entra ${nickOf(c.p)}` : 'Fazer a troca'))));
  }

  /** fresh: mudou de passo ou de jogador, então a lista volta ao topo. */
  function draw(fresh) {
    const hot = document.activeElement, key = hot && box.contains(hot) ? hot.dataset : null;
    const y = [sheet.body.scrollTop, right.scrollTop];
    const [hint] = at.out ? [] : advice(ctx);
    box.dataset.step = at.step;
    drawLeft(hint); drawRight(hint); drawFoot();
    sheet.body.scrollTop = fresh ? 0 : y[0];
    right.scrollTop = fresh ? 0 : y[1];
    sheet.el.querySelector('.sheet__title').replaceChildren(h('span', { class: 'only-wide' }, 'Substituição'), h('span', { class: 'only-narrow' }, at.step === 'in' ? 'Quem entra?' : 'Quem sai?'));
    const same = key && (key.player ? `[data-player="${key.player}"]` : key.out ? `[data-out="${key.out}"]` : key.bench ? `[data-bench="${key.bench}"]` : key.act ? `[data-act="${key.act}"]` : null);
    const next = same && box.querySelector(same);
    if (next && next.offsetParent) next.focus({ preventScroll: true }); else if (key) sheet.el.focus({ preventScroll: true });
  }

  // arrastar um para cima do outro escolhe a dupla; o botão (ou o duplo clique) confirma
  dragOn(box, {
    start: (key) => { const [side, id] = key.split(':'); if (side === 'in' && !at.out) { at.want = id; draw(); } },
    drop: (a, b) => { const pair = Object.fromEntries([a, b].map((k) => k.split(':'))); if (pair.in && pair.out) choose(pair.out, pair.in); at.want = null; draw(true); },
    end: () => { at.want = null; draw(); },
  });
  const sheet = open({ title: 'Substituição', variant: 'swap', content: box });
  sheet.el.append(foot);
  if (info) sheet.el.querySelector('.sheet__head .btn')?.before(h('span', { class: 'pill swap__s num' }, info));
  if (outId) choose(outId, inId);
  draw(true);
  return sheet;
}
