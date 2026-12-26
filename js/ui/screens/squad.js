// Elenco: escalação, tática, lista e ficha dos jogadores, vestiário e treino.
import {
  h, s, icon, duo, money, moneyFull, openSheet, confirmDialog, toast,
  ovrBadge, posBadge, meter, emptyState, has, ask, run, moodFace, moodOf,
} from '../kit.js';
// gestao.js também importa daqui: o ciclo é seguro porque tudo só é usado depois que os dois carregam
import { view, onLayout } from '../layout.js';
import { tipFor } from './guide.js';
import { assistantGate } from './tutor.js';
import { playerPressLine } from './press.js';
import {
  tacticsView, lockerView, reportItems, reportList, alertTarget, chemistryCard, makeCaptain, traitInfo, named,
  bondBand, bondBar, BOND_COLOR,
} from './gestao.js';
import { openTalk } from './talk.js';
import { faceOf, headOf } from '../face.js';
import { rotationCard, REST_COST } from './rotation.js';
import { rank, candidate, compareRow, improvise, signedOne, reveal, dragOn, benchChip, byLine, toneIn, ONE, MANY } from './swap.js';

// ---------- compartilhado com Mercado e Jogo ----------
const POS_ORDER = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
export const POS_NAME = { GK: 'Goleiro', DEF: 'Defensor', MID: 'Meio-campista', ATT: 'Atacante' };
export const MENTALITY = {
  defensive: ['shield', 'Retranca'], balanced: ['scale', 'Equilibrado'], attacking: ['swords', 'Pra cima'],
};
export const SECTORS = [['atk', 'Ataque', 'swords'], ['mid', 'Meio', 'workflow'], ['def', 'Defesa', 'shield']];

export const nickOf = (p) => (p ? p.nick || p.name : '');
export const years = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`;
/** Nome de clube para colunas estreitas: abrevia só o prefixo genérico, como nas tabelas de jornal. */
export const clubName = (t) => t.name.replace(/^Associação Recreativa /, 'AR ').replace(/^Associação Atlética /, 'AA ').replace(/^Associação Desportiva /, 'AD ')
  .replace(/^Sociedade Esportiva /, 'SE ').replace(/^Esporte Clube /, 'EC ').replace(/^Grêmio Esportivo /, 'GE ').replace(/^Futebol Clube /, 'FC ');
export const weeksText = (n) => `${n} ${n === 1 ? 'semana' : 'semanas'}`;

/** Segmento genérico: [[id, rótulo, ícone?]] */
export function segmented(options, value, onPick, label) {
  return h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    options.map(([id, text, ic]) => h('button', {
      type: 'button', 'aria-pressed': String(id === value), dataset: { seg: id },
      onClick: () => { if (id !== value) onPick(id); },
    }, ic && icon(ic, 16), text)));
}

export function mentalityControl(ctx, onDone) {
  return segmented(ctx.sim.MENTALITIES.map((m) => [m, MENTALITY[m][1], MENTALITY[m][0]]), ctx.state.lineup.mentality, (m) => {
    const r = ctx.sim.setMentality(ctx.state, m);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    if (onDone) onDone(m); else ctx.commit();
  }, 'Mentalidade');
}

/** Teto do jogador como faixa: o número exato nunca aparece. */
export function potential(p) {
  const gap = p.pot - p.ovr;
  if (gap >= 20) return { label: 'Joia', text: 'Pode ir muito longe', icon: 'gem', kind: 'info' };
  if (gap >= 10) return { label: 'Teto alto', text: 'Tem bastante a crescer', icon: 'trending-up', kind: 'good' };
  if (gap >= 4) return { label: 'Cresce', text: 'Ainda evolui um pouco', icon: 'chevron-up', kind: '' };
  return { label: 'No auge', text: 'Já joga perto do teto', icon: 'minus', kind: '' };
}
export function potentialPill(p) {
  const t = potential(p);
  return h('span', { class: ['pill', t.kind && 'pill--' + t.kind] }, icon(t.icon, 13), t.label);
}
export function stars(value) {
  const full = Math.max(1, Math.min(10, Math.round(value / 10))) / 2;   // meia em meia estrela
  return h('span', { class: 'stars', role: 'img', 'aria-label': `Teto: ${String(full).replace('.', ',')} de 5 estrelas` },
    [1, 2, 3, 4, 5].map((i) => h('span', { class: full >= i ? 'on' : full >= i - 0.5 ? 'half' : '' }, icon('star', 17))));
}

export function shirt(colors, size = 40) {
  const { primary, secondary } = colors;
  return s('svg', { width: size, height: size * 0.94, viewBox: '0 0 60 56', class: 'shirt', 'aria-hidden': 'true' },
    s('path', { d: 'M21 4 9 9 1 23l10 6 4-5v29h30V24l4 5 10-6-8-14-12-5c-3 6-15 6-18 0Z', fill: primary, stroke: 'rgba(255,255,255,.55)', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
    s('path', { d: 'M25.5 8.2h9V53h-9z', fill: secondary, opacity: 0.92 }),
    s('path', { d: 'M21 4c3 6 15 6 18 0', fill: 'none', stroke: secondary, 'stroke-width': 3, 'stroke-linecap': 'round' }),
    s('path', { d: 'M15 24v29h7V8L9 9Z', fill: '#fff', opacity: 0.13 }));
}

export const vital = (ic, label, value, kind) => h('span', { class: 'vital', title: label },
  icon(ic, 13), meter(value, 100, kind), h('span', { class: 'vital__n num' }, Math.round(value)), h('span', { class: 'sr' }, label));

export const vitals = (p) => h('span', { class: 'vitals' }, vital('zap', 'Energia', p.energy),
  p.sharpness == null ? vital('smile', 'Moral', p.morale) : vital('activity', 'Ritmo de jogo', p.sharpness, 'info'));

/** Barra de força por setor (0 a 99). */
function sectorBars(st) {
  return h('div', { class: 'sectors' }, SECTORS.map(([k, label, ic]) => h('div', { class: 'sector' },
    h('span', { class: 'sector__l' }, icon(ic, 15), label), meter(st[k], 99, 'club'), h('strong', { class: 'num' }, Math.round(st[k])))));
}

/** Cada pendência de lineupProblems em linguagem de gente: [ícone, cor, título, complemento]. */
function problemLook(ctx, it) {
  const p = it.playerId && ctx.sim.playerById(ctx.state, it.playerId), who = nickOf(p), many = Number((/\d+/.exec(it.text) || [1])[0]);
  switch (it.kind) {
    case 'injured': return ['cross', '#d8402f', `${who} está machucado`, `Volta em ${weeksText(p.injuredWeeks)}. Escolha outro.`];
    case 'suspended': return ['card-red', '#16242c', `${who} está suspenso`, `${ctx.sim.suspensionInfo?.(ctx.state, p.id)?.text || `Fica fora ${p.suspended === 1 ? 'nesta rodada' : `por ${p.suspended} rodadas`}.`} Escolha outro.`];
    case 'exhausted': return ['battery-warning', '#c25a12', `${who} não aguenta jogar`, 'Está esgotado, e há reserva descansado na posição.'];
    case 'keeper': return ['hand', '#b07a10', `${who} está no gol, mas não é goleiro`, 'Escolha um goleiro de verdade.'];
    case 'missing': return ['user-plus', '#3f7fc4', many === 1 ? 'Falta 1 jogador no time' : `Faltam ${many} jogadores no time`, 'Preencha a vaga aberta.'];
    default: return ['triangle-alert', '#b07a10', it.text, ''];
  }
}
export const blockers = (ctx) => (ask(ctx, 'lineupProblems') || []).filter((x) => x.blocking);
/** O que impede o time de entrar em campo: cada linha abre a vaga que resolve. action: botão que resolve de uma vez. */
export function issuesCard(ctx, list, action) {
  return h('div', { class: 'card fixes', role: 'alert' },
    h('div', { class: 'fixes__h' }, icon('triangle-alert', 19), h('strong', null, 'Resolva para poder jogar'), action),
    list.map((it) => {
      const [ic, color, title, sub] = problemLook(ctx, it), tap = it.slot != null;
      return h(tap ? 'button' : 'div', { type: tap ? 'button' : null, class: ['fixes__r', tap && 'row--tap'], dataset: tap ? { fix: it.slot } : {}, onClick: tap ? () => slotSheet(ctx, it.slot) : null },
        h('span', { class: 'tile tile--sm', style: { '--tile': color } }, signIcon(ic)),
        h('span', { class: 'row__main' }, h('strong', null, title), sub && h('span', { class: 'row__sub' }, sub)),
        tap && icon('chevron-right', 18));
    }));
}
/** Garotos da comunidade: quem são, por que estão aqui e que é só por um jogo. null com o elenco completo. */
export function communityCard(ctx) {
  const kids = ctx.state.squad.filter((p) => p.temp), why = (ask(ctx, 'lineupProblems') || []).find((x) => x.kind === 'noKeeper' || x.kind === 'short');
  if (!kids.length && !why) return null;
  return h('div', { class: 'card kids', role: 'note' }, h('span', { class: 'tile', style: { '--tile': '#2a9d6e' } }, icon('heart-handshake', 20)),
    h('span', { class: 'row__main' }, h('strong', null, kids.length === 1 ? 'Um garoto da comunidade completa o time' : kids.length ? `${kids.length} garotos da comunidade completam o time` : 'A comunidade completa o time'),
      h('span', { class: 'row__sub' }, kids.length ? `${kids.map(nickOf).join(', ')}: ${kids.length === 1 ? 'joga' : 'jogam'} só esta partida, sem salário.` : why.kind === 'noKeeper' ? 'Nenhum goleiro em condições. Um garoto do bairro vai para o gol, só neste jogo.' : 'Falta gente em condições. Garotos do bairro entram só neste jogo.')));
}

export function scrollerOf(el) {
  for (let n = el; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}
/** Troca o conteúdo sem perder a rolagem. */
export function redraw(root, ...nodes) {
  const sc = scrollerOf(root);
  const y = sc ? sc.scrollTop : 0;
  root.replaceChildren(...nodes.flat().filter(Boolean));
  if (sc) sc.scrollTop = y;
}

/** Na mesa, a mesma ficha da folha vira uma seção de leitura. Ela não prende
 * o foco nem entra na pilha de modais. A lista continua disponível à esquerda. */
export function withDetail(rows, { title, content, actions = [] }, close) {
  const head = h('div', { class: 'sheet__head' },
    h('h2', { class: 'sheet__title' }, title),
    h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': 'Fechar', onClick: close }, icon('x', 19)));
  const panel = h('section', { class: 'sheet', 'aria-label': title }, head,
    h('div', { class: 'sheet__body' }, content),
    actions.length && h('div', { class: 'sheet__actions' }, actions.map((a) =>
      h('button', { type: 'button', class: ['btn', a.kind && 'btn--' + a.kind], onClick: a.onClick, disabled: a.disabled }, a.icon && icon(a.icon, 18), a.label))) || null);
  const pair = h('div', { class: 'desk-pair', onKeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } } },
    rows, h('aside', { class: 'sheet-layer desk-detail' }, panel));
  requestAnimationFrame(() => { if (pair.isConnected) fitDetail(pair); });
  return pair;
}

/** O cabeçalho e o rodapé ficam no quadro mesmo com avisos acima da lista. */
function fitDetail(root) {
  const detail = root.querySelector('.desk-detail'), pane = detail?.closest('.panel__scroll');
  if (!pane) return;
  const room = pane.getBoundingClientRect().bottom - detail.getBoundingClientRect().top - 18;
  detail.style.setProperty('--detail-room', Math.max(276, Math.floor(room)) + 'px');
}

/** Uma janela que atravessa o limite do computador volta às folhas normais. */
export function watchDesk(root, update) {
  const pane = root.closest('.panel__scroll');
  let desktop = view.desk, frame;
  const fit = () => { if (!desktop || frame) return; frame = requestAnimationFrame(() => { frame = 0; fitDetail(root); }); };
  const stop = onLayout((v) => { if (desktop !== v.desk) { desktop = v.desk; update(); } else fit(); });
  pane?.addEventListener('scroll', fit, { passive: true });
  return () => { stop(); cancelAnimationFrame(frame); pane?.removeEventListener('scroll', fit); };
}

export function keepPicked(root) {
  const row = root.querySelector('.desk-pair .row[aria-pressed="true"]');
  if (row) { row.focus({ preventScroll: true }); row.scrollIntoView({ block: 'nearest' }); }
}

// Outras telas pedem a aba com openSquadTab('list') antes de ctx.go('squad').
// Ids: lineup, tactics, list, locker, training. O que a simulação ainda não tem volta para a Escalação.
let seg = 'lineup';
export function openSquadTab(id) { seg = id; }
let sort = 'pos';
let filter = 'all';
let allAlerts = false;

// ---------- campinho ----------
export function slotsOf(sim, formation) {
  const f = sim.FORMATIONS[formation];
  const out = [{ pos: 'GK', x: 50, y: 89 }];
  for (const [pos, y, bend] of [['DEF', 69, -4], ['MID', 43, -4], ['ATT', 16, 4]]) {
    const n = f[pos];
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 50 : n === 2 ? 32 + i * 36 : n === 3 ? 20 + i * 30 : (n === 4 ? 13 : 10.5) + (i * (n === 4 ? 74 : 79)) / (n - 1);
      const edge = Math.abs(x - 50) / 40;
      out.push({ pos, x, y: y + (n > 2 ? bend * edge * edge : 0) });
    }
  }
  return out;
}

export function pitchArt() {
  const line = { fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 0.6 };
  return s('svg', { class: 'pitch__art', viewBox: '0 0 100 128', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => s('rect', { x: 0, y: i * 16, width: 100, height: 16, fill: i % 2 ? '#2c8a4b' : '#33985a' })),
    s('g', line,
      s('rect', { x: 3, y: 3, width: 94, height: 122, rx: 1 }),
      s('path', { d: 'M3 64h94' }), s('circle', { cx: 50, cy: 64, r: 12 }),
      s('path', { d: 'M24 3v19h52V3M37 3v7h26V3M41 22a11 9 0 0 0 18 0' }),
      s('path', { d: 'M24 125v-19h52v19M37 125v-7h26v7M41 106a11 9 0 0 1 18 0' })),
    s('circle', { cx: 50, cy: 64, r: 1, fill: 'rgba(255,255,255,.6)' }));
}

/** Linhas de entrosamento entre vizinhos, atrás das fichas. */
function bondLines(ctx, slots) {
  const chem = ask(ctx, 'chemistry');
  if (!chem || !chem.links) return null;
  const { starters } = ctx.state.lineup;
  const at = (id) => { const p = slots[starters.indexOf(id)]; return p && [p.x, p.y * 1.28 - 5]; };
  return s('svg', { class: 'pitch__bonds', viewBox: '0 0 100 128', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    chem.links.map((l) => {
      const a = at(l.a), b = at(l.b);
      if (!a || !b) return null;
      const k = bondBand(l.value);
      const d = `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
      return [s('path', { d, stroke: 'rgba(4,30,16,.55)', 'stroke-width': 2 + k * 0.35 }),
        s('path', { d, stroke: BOND_COLOR[k], 'stroke-width': 0.9 + k * 0.35, 'stroke-dasharray': k === 0 ? '2 1.8' : null })];
    }));
}

const suspended = (p) => (p.suspended || 0) > 0;
/** Condição dele pela simulação: energyBand, oneFromBan (pendurado), risco. */
const fitness = (ctx, p) => ask(ctx, 'playerFitness', p.id) || {};
const onEdge = (ctx, p) => !!fitness(ctx, p).oneFromBan;
const BAND_LOOK = { spent: ['bad', 'battery-low', 'no bagaço'], tired: ['warn', 'battery-low', 'sem pernas'] };
const unhappy = (p) => p.morale < 42;
const tired = (p, ctx) => (fitness(ctx, p).energyBand || 'fresh') !== 'fresh';
const lastSeason = (p) => !p.loan && p.contract && p.contract.seasons <= 1;

/** Avisos do jogador, do mais grave ao mais leve: [gravidade, ícone, texto]. 'card-*' vira cartão desenhado. */
function signs(ctx, p) {
  const f = fitness(ctx, p);
  return [
    p.injuredWeeks > 0 && ['bad', 'cross', 'lesionado'],
    suspended(p) && ['card', 'card-red', 'suspenso'],
    BAND_LOOK[f.energyBand],
    unhappy(p) && ['mood', 'frown', 'insatisfeito'],
    !suspended(p) && f.oneFromBan && ['card', 'card-yellow', 'pendurado'],
  ].filter(Boolean);
}
const signIcon = (name) => (name.startsWith('card-') ? h('i', { class: 'gcard gcard--' + name.slice(5) }) : icon(name, 13));

function token(ctx, slot, index, onPick, move) {
  const p = ctx.sim.playerById(ctx.state, ctx.state.lineup.starters[index]);
  const c = ctx.state.club.colors;
  const colors = slot.pos === 'GK' ? { primary: c.secondary, secondary: c.primary } : c;
  const place = { left: slot.x + '%', top: slot.y + '%' };
  if (!p) {
    return h('button', { type: 'button', class: 'tok tok--empty', style: place, dataset: { slot: index, drop: 'slot:' + index }, 'aria-label': `Vaga aberta: ${POS_NAME[slot.pos]}`, onClick: () => onPick(index, slot) },
      h('span', { class: 'tok__hole' }, icon('plus', 20)), h('span', { class: 'tok__name' }, 'Vaga'));
  }
  const marks = signs(ctx, p);
  const cap = ctx.state.lineup.captainId === p.id;
  return h('button', {
    type: 'button', class: ['tok', (p.injuredWeeks > 0 || suspended(p)) && 'tok--out', move && (move.from === index ? 'is-moving' : move.pos === slot.pos ? 'is-target' : 'is-far')], style: place, dataset: { slot: index, drag: 'slot:' + index, drop: 'slot:' + index },
    'aria-label': `${POS_NAME[slot.pos]}: ${nickOf(p)}${cap ? ', capitão' : ''}, força ${p.ovr}, energia ${Math.round(p.energy)}${p.sharpness == null ? '' : `, ritmo ${Math.round(p.sharpness)}`}${marks.map((m) => ', ' + m[2]).join('')}. Trocar`,
    onClick: () => onPick(index, slot),
  },
  h('span', { class: 'tok__shirt' }, shirt(colors, 42), ovrBadge(p.ovr), cap && h('i', { class: 'armband' }, 'C'),
    marks.length > 0 && h('span', { class: 'tok__signs' }, marks.slice(0, 2).map((m) => h('span', { class: 'tok__sg tok__sg--' + m[0] }, signIcon(m[1]))))),
  h('span', { class: 'tok__name' }, nickOf(p)),
  move ? h('span', { class: ['tok__d num', { good: 'is-good', bad: 'is-bad' }[(move.fit[index] || {}).tone]] }, move.from === index ? 'sai daqui' : !move.fit[index] ? 'entra' : move.fit[index].tone === 'even' ? 'igual' : 'time ' + signedOne(move.fit[index].d.ovr))
    : h('span', { class: 'tok__en' }, meter(p.energy, 100, toneIn(ctx.sim, 'energy', p.energy)), p.sharpness != null && meter(p.sharpness, 100, 'info')),
  !move && (p.temp ? h('span', { class: 'tok__off tok__off--kid' }, 'comunidade') : p.pos !== slot.pos && h('span', { class: 'tok__off' }, 'improvisado')));
}

const strengthOf = (sim, state) => sim.teamStrength(state, sim.playerTeam(state).id);
const delta = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '=');
const fitToPlay = (p) => p && p.injuredWeeks <= 0 && !suspended(p);

/** Desfazer: põe de volta os onze de antes, vaga por vaga. null se alguém deles não pode mais jogar. */
export function undoTo(ctx, old) {
  if (!old.every((id) => fitToPlay(ctx.sim.playerById(ctx.state, id)))) return null;
  return { label: 'Desfazer', onClick: () => {
    old.forEach((id, i) => { if (ctx.state.lineup.starters[i] !== id) ctx.sim.setStarter(ctx.state, i, id); });
    ctx.commit();
  } };
}
/** Quem entrou no time em relação a antes, em uma frase. */
function newcomers(ctx, old) {
  const names = ctx.state.lineup.starters.filter((id) => !old.includes(id)).map((id) => nickOf(ctx.sim.playerById(ctx.state, id))).filter(Boolean);
  return names.length === 0 ? '' : names.length === 1 ? `entrou ${names[0]}` : `entraram ${names.slice(0, 2).join(names.length > 2 ? ', ' : ' e ')}${names.length > 2 ? ` e mais ${names.length - 2}` : ''}`;
}
function autoPick(ctx) {
  const old = ctx.state.lineup.starters.slice();
  const r = ctx.sim.autoLineup(ctx.state);
  if (!r.ok) { toast(r.reason, 'warn'); return; }
  ctx.commit();
  const who = newcomers(ctx, old);
  toast(who ? `Time escalado: ${who}` : 'Este já é o melhor time para hoje', 'good', who && !r.called ? undoTo(ctx, old) : null);
}

/** Os da posição e os improvisados para uma vaga, do melhor para o pior. Só reservas em condição de jogo. */
function optionsFor(ctx, index, pos) {
  const { sim, state } = ctx, on = new Set(state.lineup.starters);
  const free = sim.availablePlayers(state).filter((p) => !on.has(p.id)), cur = sim.playerById(state, state.lineup.starters[index]);
  // vaga vazia não tem com quem comparar: vale a força
  const all = cur ? rank(ctx, cur.id, free.map((p) => p.id)) : free.map((p) => ({ p, d: null, tone: 'even', tie: null, ref: null })).sort((a, b) => b.p.ovr - a.p.ovr);
  return { same: all.filter((c) => c.p.pos === pos), other: all.filter((c) => c.p.pos !== pos).sort((a, b) => (a.p.pos === 'GK') - (b.p.pos === 'GK')) };
}
/** Troca só quem não pode jogar, mantendo o resto da escalação. O que sobrar fica com a escalação automática. */
function fixLineup(ctx) {
  const { sim } = ctx, old = ctx.state.lineup.starters.slice(), pos = sim.slotPositions(ctx.state.lineup.formation);
  for (let n = 0; n < 11; n++) {
    const it = blockers(ctx).find((x) => x.slot != null);
    const { same, other } = it ? optionsFor(ctx, it.slot, pos[it.slot]) : { same: [], other: [] }, best = same[0] || other[0];
    if (!best || !sim.setStarter(ctx.state, it.slot, best.p.id).ok) break;
  }
  if (sim.lineupIssues(ctx.state).length) { const r = sim.autoLineup(ctx.state); if (!r.ok) { toast(r.reason, 'warn'); return; } }
  ctx.commit();
  const kids = ctx.state.squad.filter((p) => p.temp).length;
  toast(`Time pronto: ${newcomers(ctx, old) || 'ninguém de fora'}${kids ? '. Comunidade só por este jogo' : ''}`, 'good');
}

// ---------- pôr alguém numa vaga pelo campinho ----------
let moving = null;       // { id, from }: quem está sendo posicionado e a vaga de onde sai (-1 = veio do banco)
let showMove = null;     // a tela do Elenco, quando aberta, traz o campinho para a vista
/** O efeito de cada vaga possível, medido pela simulação: { id, from, pos, fit: [por vaga: { d, tone }] }. */
function moveInfo(ctx) {
  const { sim, state } = ctx, ids = state.lineup.starters, p = moving && sim.playerById(state, moving.id);
  if (!p) { moving = null; return null; }
  const from = ids.indexOf(p.id), fit = ids.map((id, i) => (i === from || !id ? null : rank(ctx, id, [p.id])[0] || null));
  return { id: p.id, from, pos: p.pos, fit };
}
async function moveTo(ctx, index) {
  if (!await assistantGate(ctx, { kind: 'starter', slot: index, playerId: moving.id }, { min: 'perigo' }) || !moving) return;
  const { sim, state } = ctx, old = state.lineup.starters.slice(), a = sim.playerById(state, moving.id), b = sim.playerById(state, old[index]), swap = old.includes(a.id);
  moving = null;
  if (b === a) { ctx.commit(); return; }
  const r = sim.setStarter(ctx.state, index, a.id);
  if (!r.ok) toast(r.reason, 'warn');
  ctx.commit();
  if (r.ok) toast(!b ? `${nickOf(a)} entrou na vaga` : swap ? `${nickOf(a)} e ${nickOf(b)} trocaram de lugar` : `${nickOf(a)} no lugar de ${nickOf(b)}`, 'good', undoTo(ctx, old));
}
/** O banco embaixo do campinho: tocar escolhe quem entra, e o campo mostra as vagas dele. */
function benchStrip(ctx, refresh) {
  const { state } = ctx, on = new Set(state.lineup.starters);
  const list = state.squad.filter((p) => !on.has(p.id)).sort((a, b) => fitToPlay(b) - fitToPlay(a) || byLine(a, b));
  if (!list.length) return null;
  return h('section', { class: 'benchbox', 'aria-label': 'Banco' },
    h('div', { class: 'swap__g' }, h('strong', null, 'Banco'), h('span', { class: 'muted small' }, view.desk ? 'Arraste ou escolha quem entra' : 'toque em quem entra')),
    h('div', { class: 'bench bench--strip' }, list.map((p) => benchChip(p, {
      picked: moving && moving.id === p.id, drag: 'bench:' + p.id, why: p.injuredWeeks > 0 ? 'machucado' : suspended(p) ? 'suspenso' : null,
      onPick: () => { moving = moving && moving.id === p.id ? null : { id: p.id }; if (moving && showMove) showMove(); else refresh(); },
    }))));
}

/** Quem pode ocupar a vaga: os da posição primeiro, o melhor no alto, cada um comparado com o dono da vaga. */
export function slotSheet(ctx, index) {
  const { sim } = ctx, pos = sim.slotPositions(ctx.state.lineup.formation)[index];
  const old = ctx.state.lineup.starters.slice(), cur = sim.playerById(ctx.state, old[index]), ready = fitToPlay(cur);
  const { same, other } = optionsFor(ctx, index, pos);
  const ref = cur && { p: cur, tie: (same[0] || other[0] || {}).ref?.tie ?? null };
  const out = ctx.state.squad.filter((p) => p.pos === pos && p !== cur && !p.temp && !fitToPlay(p));
  const isCap = cur && ctx.state.lineup.captainId === cur.id;
  let wild = !same.length, sheet;
  const put = async (c) => {
    if (!await assistantGate(ctx, { kind: 'starter', slot: index, playerId: c.p.id }, { min: 'perigo' })) return;      // a folha já compara os dois: ele só fala em caso sério
    const r = sim.setStarter(ctx.state, index, c.p.id);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    sheet.close();
    ctx.commit();
    toast(cur ? `${nickOf(c.p)} no lugar de ${nickOf(cur)}` : `${nickOf(c.p)} entrou no time`, 'good', undoTo(ctx, old));
  };
  const card = (c, i, best) => candidate(sim, c, { ref, slot: pos, best, plain: !ready, onPick: put });
  const small = (ic, label, act, onClick, disabled) => h('button', { type: 'button', class: 'btn btn--sm', disabled, dataset: { act }, onClick }, icon(ic, 17), label);
  const list = h('div', { class: 'stack stack--s' });
  const draw = () => list.replaceChildren(...[
    same.length ? h('h4', { class: 'swap__g' }, `${MANY[pos]} no banco`, h('span', { class: 'muted small' }, 'toque para escalar'))
      : h('p', { class: 'swap__none' }, icon('user-round-x', 18), h('span', null, h('strong', null, `Sem ${ONE[pos]} no banco.`), other.length ? ' Improvise alguém ou procure no mercado.' : ' Procure no mercado.')),
    ...same.map((c, i) => card(c, i, i === 0)),
    improvise(other, wild, () => { wild = !wild; draw(); if (wild) reveal(list.querySelector('.wild')); }, (c, i) => card(c, i, false)),
    out.length > 0 && h('div', { class: 'card card--flush' }, out.map((p) => h('div', { class: 'row outrow' }, h('span', { class: 'tile tile--sm', style: { '--tile': p.injuredWeeks > 0 ? '#d8402f' : '#16242c' } }, signIcon(p.injuredWeeks > 0 ? 'cross' : 'card-red')),
      h('span', { class: 'row__main' }, h('strong', null, nickOf(p)), h('span', { class: 'row__sub' }, p.injuredWeeks > 0 ? `Machucado, volta em ${weeksText(p.injuredWeeks)}` : ctx.sim.suspensionInfo?.(ctx.state, p.id)?.text || `Suspenso por ${p.suspended} ${p.suspended === 1 ? 'rodada' : 'rodadas'}`)), ovrBadge(p.ovr)))),
  ].filter(Boolean));
  draw();
  sheet = openSheet({
    title: `Escolher ${ONE[pos]}`,
    content: h('div', { class: 'stack' },
      cur ? h('div', { class: 'card nowin' },
        h('div', { class: 'nowin__h' }, headOf(cur, { size: 34, colors: ctx.state.club.colors }) || shirt(ctx.state.club.colors, 34), h('div', null, h('span', { class: 'muted small' }, 'Na vaga agora'), h('strong', null, nickOf(cur))), h('div', { class: 'cluster' }, statusPills(ctx, cur).filter((x) => !/Escalado|Titular/.test(x.textContent)), cur.pos !== pos && h('span', { class: 'pill pill--warn' }, icon('shuffle', 13), 'Improvisado'))),
        compareRow(sim, cur, ref.tie, null),
        h('div', { class: 'nowin__a' },
          small('repeat-2', 'Mudar de lugar', 'slot-move', () => { moving = { id: cur.id }; sheet.close(); openSquadTab('lineup'); if (showMove) showMove(); else ctx.go('squad'); }),
          small('id-card', 'Ficha', 'slot-player', () => { sheet.close(); openPlayer(ctx, cur.id); }),
          has(ctx, 'setCaptain') && small('crown', isCap ? 'É capitão' : 'Capitão', 'slot-captain', () => { if (makeCaptain(ctx, cur.id)) sheet.close(); }, isCap)))
        : h('p', { class: 'muted' }, 'A vaga está aberta.'),
      list),
  });
}

export function formationChips(ctx) {
  const { sim, state } = ctx;
  return h('div', { class: 'formbar' },
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Formação' }, Object.keys(sim.FORMATIONS).map((f) => h('button', {
      type: 'button', class: 'chip num', 'aria-pressed': String(f === state.lineup.formation), dataset: { formation: f },
      onClick: () => {
        if (f === ctx.state.lineup.formation) return;
        const r = sim.setFormation(ctx.state, f);
        if (r.ok) ctx.commit(); else toast(r.reason, 'warn');
      },
    }, f))));
}

function lineupView(ctx, refresh, goTab) {
  const { sim, state } = ctx;
  const issues = blockers(ctx);
  const st = strengthOf(sim, state);
  const move = moveInfo(ctx);
  const pick = (i) => (move ? moveTo(ctx, i) : slotSheet(ctx, i));
  const slots = slotsOf(sim, state.lineup.formation);
  // o cartão de cima já fala de quem não pode jogar
  const alerts = reportItems(ctx).filter((a) => !issues.length || !/segue na escalação/.test(a.text));
  const shown = allAlerts ? alerts : alerts.slice(0, 2);
  const bonds = bondLines(ctx, slots);
  return duo([
    issues.length > 0 && issuesCard(ctx, issues, h('button', { type: 'button', class: 'btn btn--sm btn--primary', dataset: { act: 'fix' }, onClick: () => fixLineup(ctx) }, icon('wand-sparkles', 16), 'Resolver')),
    communityCard(ctx),
    // o aviso de posicionar cobre a barra em vez de tomar o lugar dela: o campo não pula embaixo do dedo nem do mouse
    h('div', { class: ['linebar', move && 'is-moving'] }, formationChips(ctx),
      h('button', { type: 'button', class: 'btn btn--sm btn--block autobtn', dataset: { act: 'auto' }, onClick: () => autoPick(ctx) }, icon('wand-sparkles', 18), 'Escalação automática'),
      move && h('div', { class: 'movebar', role: 'status' }, icon('repeat-2', 20), h('span', null, move.from < 0 ? 'Toque na vaga em que entra ' : 'Toque em quem troca de lugar com ', h('strong', null, nickOf(sim.playerById(state, move.id)))),
        h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'move-cancel' }, onClick: () => { moving = null; refresh(); } }, 'Cancelar'))),
    h('div', { class: ['pitch', bonds && 'pitch--deep', move && 'pitch--move'] }, pitchArt(), bonds, slots.map((slot, i) => token(ctx, slot, i, pick, move))),
    bonds && h('div', { class: 'cluster legend plegend' },
      h('span', null, 'Laço'), h('span', { class: 'ramp' }, h('b', null, 'fraco'), BOND_COLOR.map((c) => h('i', { style: { background: c } })), h('b', null, 'forte')),
      h('span', null, h('i', { class: 'bar bar--e' }), 'Energia'), h('span', null, h('i', { class: 'bar bar--r' }), 'Ritmo')),
  ], [
    rotationCard(ctx),
    benchStrip(ctx, refresh),      // embaixo do campo no celular, ao lado dele na tela larga: dá para arrastar
    alerts.length > 0 && h('div', { class: 'alertbox' }, reportList(ctx, shown, (it) => goTab(...alertTarget(it))),
      alerts.length > 2 && h('button', { type: 'button', class: 'more', dataset: { act: 'more-alerts' }, 'aria-expanded': String(allAlerts), onClick: () => { allAlerts = !allAlerts; refresh(); } },
        allAlerts ? 'Mostrar menos' : `Mais ${alerts.length - 2} ${alerts.length === 3 ? 'aviso' : 'avisos'}`, icon(allAlerts ? 'chevron-up' : 'chevron-down', 15))),
    chemistryCard(ctx),
    h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Mentalidade')),
      mentalityControl(ctx)),
    h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Força do time'), ovrBadge(st.ovr)),
      sectorBars(st)),
  ]);
}

// ---------- lista ----------
const ROLE_LOOK = {
  key: ['star', 'Peça-chave'], starter: ['shirt', 'Titular'], rotation: ['refresh-cw', 'Rodízio'], backup: ['armchair', 'Reserva'], prospect: ['sprout', 'Promessa'],
};
const roleInfo = (ctx, id) => { const n = named(ctx.sim.ROLES, id); const [ic, label] = ROLE_LOOK[id] || ['user', id]; return { id, icon: ic, label: (n && n.name) || label, desc: (n && n.desc) || '' }; };
const seasonsText = (n) => (n <= 0 ? 'Contrato vencido' : n === 1 ? 'Última temporada' : `${n} temporadas`);

function statusPills(ctx, p) {
  const { state } = ctx;
  const out = [];
  if (p.injuredWeeks > 0) out.push(h('span', { class: 'pill pill--bad' }, icon('cross', 13), `Lesionado · ${p.injuredWeeks} sem`));
  if (suspended(p)) out.push(h('span', { class: 'pill pill--bad' }, h('i', { class: 'gcard gcard--red' }), `Suspenso · ${p.suspended} ${p.suspended === 1 ? 'rodada' : 'rodadas'}`));
  else if (onEdge(ctx, p)) out.push(h('span', { class: 'pill pill--warn' }, h('i', { class: 'gcard gcard--yellow' }), 'Pendurado'));
  if (state.lineup.starters.includes(p.id)) out.push(h('span', { class: 'pill pill--good' }, p.role ? 'Escalado' : 'Titular'));
  if (state.lineup.captainId === p.id) out.push(h('span', { class: 'pill' }, icon('crown', 13), 'Capitão'));
  if (p.youth) out.push(h('span', { class: 'pill pill--info' }, icon('sprout', 13), 'Base'));
  if (p.loan) out.push(h('span', { class: 'pill pill--info' }, icon('calendar-clock', 13), 'Emprestado'));
  if (p.temp) out.push(h('span', { class: 'pill' }, icon('heart-handshake', 13), 'Comunidade'));
  return out;
}

// ---------- ficha do jogador ----------
let card = null;   // { id, seg, reply, sheet, render } da ficha aberta; update() da tela redesenha junto
/** Abre a ficha do jogador, de qualquer tela. */
export function openPlayer(ctx, id, part = 'bond') {
  if (!ctx.sim.playerById(ctx.state, id)) return;
  if (card) { card.id = id; card.seg = part; card.render(true); return; }
  const me = card = { id, seg: part };
  me.sheet = openSheet({ title: '', content: null, onClose: () => { if (card === me) card = null; } });
  me.render = (fresh) => {
    const p = ctx.sim.playerById(ctx.state, me.id);
    if (!p) { me.sheet.close(); return; }
    const y = me.sheet.body.scrollTop;
    const info = playerDetails(ctx, p, me);
    me.sheet.el.querySelector('.sheet__title').textContent = info.title;
    me.sheet.setContent(info.content);
    me.sheet.setActions(info.actions);
    me.sheet.body.scrollTop = fresh ? 0 : y;
  };
  me.render(true);
}

function playerDetails(ctx, p, me) {
  const deep = has(ctx, 'playerMood') || has(ctx, 'contractInfo');
  const content = h('div', { class: 'stack' }, playerHead(ctx, p, deep), me.inline && quickChanges(ctx, p), playerPressLine(ctx, p.id),
      deep && !p.temp && segmented([['bond', 'Relação', 'message-circle'], ['body', 'Condição', 'heart-pulse'], ['deal', 'Contrato', 'file-pen']], me.seg, (v) => { me.seg = v; me.render(true); }, 'Parte da ficha'),
      !deep || p.temp ? oldCard(ctx, p) : me.seg === 'body' ? bodyCard(ctx, p) : me.seg === 'deal' ? dealCard(ctx, p) : bondCard(ctx, p, me));
  const free = noResale(ctx, p.id);
  const sellBtn = { label: free ? 'Dispensar' : 'Vender', kind: 'danger', icon: free ? 'user-minus' : 'handshake', onClick: () => { sell(ctx, p.id, me.sheet); return false; } };
  return { title: nickOf(p), content, actions: p.temp || p.loan || (deep && me.seg !== 'deal') ? [] : [sellBtn] };
}

/** Primeiro clique escolhe o jogador. O segundo troca com um dos reservas da vaga. */
function quickChanges(ctx, p) {
  const { sim, state } = ctx, slot = state.lineup.starters.indexOf(p.id);
  if (slot < 0 || state.match) return null;
  const { same } = optionsFor(ctx, slot, sim.slotPositions(state.lineup.formation)[slot]);
  if (!same.length) return null;
  return h('div', { class: 'desk-change' },
    h('strong', null, 'No lugar de ', nickOf(p)),
    h('div', { class: 'cluster' }, same.map(({ p: sub }) => h('button', {
      type: 'button', class: 'chip', dataset: { replace: sub.id },
      'aria-label': `Escalar ${nickOf(sub)} no lugar de ${nickOf(p)}`,
      onClick: () => { moving = { id: sub.id }; moveTo(ctx, slot); },
    }, icon('repeat-2', 15), nickOf(sub), ovrBadge(sub.ovr)))));
}

const stat = (ic, label, value) => h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon(ic, 14), label), h('strong', { class: 'stat__value' }, value));
const barLine = (ic, label, v, kind) => h('div', { class: 'sector' }, h('span', { class: 'sector__l' }, icon(ic, 15), label), meter(v, 100, kind), h('strong', { class: 'num' }, Math.round(v)));

function playerHead(ctx, p, deep) {
  const pills = statusPills(ctx, p), ban = ctx.sim.suspensionInfo?.(ctx.state, p.id);
  return h('div', { class: 'card card--tint pcard' },
    h('span', { class: 'pcard__s' }, headOf(p, { size: 74, colors: ctx.state.club.colors }) || shirt(ctx.state.club.colors, 74), deep && moodFace(p.morale, 30)),
    h('div', { class: 'pcard__t' }, h('strong', null, p.name), h('span', { class: 'muted' }, `${POS_NAME[p.pos]}, ${years(p.age)}`)),
    h('div', { class: 'pcard__ovr' }, ovrBadge(p.ovr), h('span', null, 'força')),
    pills.length > 0 && h('div', { class: 'cluster pcard__p' }, pills),
    ban && h('p', { class: 'muted small pcard__p' }, ban.text));
}
const potCard = (p) => h('div', { class: 'card pot' }, h('div', null, h('span', { class: 'stat__label' }, 'Teto'), stars(p.pot)), h('div', { class: 'pot__t' }, potentialPill(p), h('span', { class: 'muted' }, potential(p).text)));
const seasonStats = (p) => [stat('shirt', 'Jogos na temporada', p.apps), stat('goal', 'Gols na temporada', p.goals)];

/** Ficha de antes, para simulação sem relacionamento. */
const oldCard = (ctx, p) => duo([
  potCard(p),
  h('div', { class: 'card stack' }, barLine('zap', 'Energia', p.energy), barLine('smile', 'Moral', p.morale)),
], [
  h('div', { class: 'card grid-2' }, stat('banknote', 'Salário por semana', money(p.wage)), stat('tag', 'Valor de mercado', money(p.value)), seasonStats(p)),
]);

function bondCard(ctx, p, me) {
  const { sim, state } = ctx;
  const mood = ask(ctx, 'playerMood', p.id);
  const so = ask(ctx, 'playerSocial', p.id);
  const options = ask(ctx, 'talkOptions', p.id);
  const talks = state.talks;
  const m = moodOf(mood ? mood.morale : p.morale);
  const left = talks ? Math.max(0, talks.max - talks.used) : null;
  const traits = (p.traits || []).map((t) => traitInfo(ctx, t));
  const tie = (x, bad) => {
    const q = sim.playerById(state, x.id);
    return q && h('button', { type: 'button', class: ['tie', bad && 'tie--bad'], onClick: () => me.inline ? me.pick(q.id) : openPlayer(ctx, q.id) },
      headOf(q, { size: 28, colors: state.club.colors }) || shirt(state.club.colors, 28), h('span', { class: 'tie__n' }, h('strong', null, nickOf(q)), h('span', { class: 'muted small' }, bad ? 'atrito' : x.value >= 85 ? 'amigo de fé' : 'amigo')), bondBar(x.value), h('strong', { class: 'num' }, Math.round(x.value)));
  };
  return duo([
    mood && h('div', { class: 'card stack' },
      h('div', { class: 'mood' }, moodFace(mood.morale, 44), h('div', null, h('strong', null, mood.label || m.label), h('span', { class: 'muted small' }, `Moral ${Math.round(mood.morale)} de 100`)), meter(mood.morale, 100, m.kind || 'warn')),
      mood.talkEffect && h('p', { class: 'tk-lift' }, icon('message-circle', 16), mood.talkEffect),
      mood.reasons && mood.reasons.length > 0 && h('ul', { class: 'why-list' }, mood.reasons.map((r) => h('li', { class: r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : '' },
        icon(r.delta > 0 ? 'plus' : r.delta < 0 ? 'minus' : 'dot', 14), h('span', null, r.text), h('strong', { class: 'num' }, r.delta ? delta(Math.round(r.delta)) : '')))),
      mood.wants && h('p', { class: 'wants' }, icon('quote', 16), h('span', null, h('b', null, 'O que ele quer: '), mood.wants))),
    options && h('div', { class: 'card stack' },
      h('div', { class: 'gh' }, h('span', { class: 'tile tile--sm', style: { '--tile': '#3f7fc4' } }, icon('messages-square', 16)), h('strong', null, 'Conversar'),
        talks && h('span', { class: 'gh__e talks-left', 'aria-label': `${left} de ${talks.max} conversas restantes na semana` }, Array.from({ length: talks.max }, (_, i) => h('i', { class: i < left ? 'on' : '' })), h('span', { class: 'muted small' }, left ? `${left} na semana` : 'acabaram'))),
      options.length ? h('button', { type: 'button', class: 'btn btn--primary btn--block', dataset: { act: 'talk' }, onClick: () => openTalk(ctx, p.id, { onDone: () => { if (card === me) me.render(); } }) }, icon('message-circle', 19), `Chamar ${nickOf(p)}`)
        : h('p', { class: 'muted small' }, left === 0 ? 'As conversas desta semana acabaram. Depois da rodada tem mais.' : state.match ? 'Agora é hora de jogo. Converse depois do apito final.' : 'Com ele, conversa de novo só depois da rodada.')),
  ], [
    p.role && has(ctx, 'setPlayerRole') && roleCard(ctx, p),
    traits.length > 0 && h('div', { class: 'card stack' }, h('strong', null, 'Personalidade'), traits.map((t) => h('div', { class: 'traitrow' },
      h('span', { class: 'tile', style: { '--tile': t.color } }, icon(t.icon, 19)), h('div', null, h('strong', null, t.name), h('span', { class: 'muted small' }, t.desc))))),
    so && h('div', { class: 'card stack' }, h('strong', null, 'No vestiário'),
      so.friends.length || so.rifts.length ? [so.friends.map((x) => tie(x)), so.rifts.map((x) => tie(x, true))] : h('p', { class: 'muted small' }, 'Ainda sem laço forte com ninguém. Jogar junto aproxima.')),
    has(ctx, 'setCaptain') && state.lineup.captainId !== p.id && h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'make-captain' }, onClick: () => { if (makeCaptain(ctx, p.id) && card === me) me.render(); } }, icon('crown', 19), 'Dar a braçadeira'),
  ]);
}

function roleCard(ctx, p) {
  const ids = Array.isArray(ctx.sim.ROLES) ? ctx.sim.ROLES.map((r) => (typeof r === 'string' ? r : r.id)) : ctx.sim.ROLES ? Object.keys(ctx.sim.ROLES) : Object.keys(ROLE_LOOK);
  const now = roleInfo(ctx, p.role);
  return h('div', { class: 'card stack' }, h('div', { class: 'headline' }, h('strong', null, 'Status combinado'), h('span', { class: 'pill' }, icon(now.icon, 13), now.label)),
    h('div', { class: 'roles', role: 'group', 'aria-label': 'Status combinado' }, ids.map((id) => {
      const r = roleInfo(ctx, id);
      return h('button', { type: 'button', class: 'topt', 'aria-pressed': String(id === p.role), dataset: { role: id }, style: { '--tile': 'var(--club)' }, onClick: () => {
        if (id === p.role) return;
        const res = run(ctx, 'setPlayerRole', p.id, id);
        if (res) { toast(res.text || `Combinado: ${nickOf(p)} é ${r.label.toLowerCase()}`, 'good'); if (card) card.render(); }
      } }, icon(r.icon, 18), h('span', null, r.label));
    })),
    h('p', { class: 'muted small' }, now.desc && now.desc.replace(/\.?$/, '. '), 'É uma promessa: ele passa a esperar esse tempo de jogo.'));
}

const RISK = { baixo: 'good', médio: 'warn', alto: 'bad' };
function bodyCard(ctx, p) {
  const f = ask(ctx, 'playerFitness', p.id);
  return duo([
    h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Condição'), f && h('span', { class: ['pill', 'pill--' + (RISK[f.risk] || 'info')] }, icon('activity', 13), `Risco de lesão ${f.risk}`)),
      barLine('zap', 'Energia', f ? f.energy : p.energy), (f || p.sharpness != null) && barLine('activity', 'Ritmo', f ? f.sharpness : p.sharpness, 'info'),
      f && f.text && h('p', { class: 'muted small' }, f.text)),
  ], [
    potCard(p),
    h('div', { class: 'card grid-2' }, seasonStats(p), p.minutes != null && stat('timer', 'Minutos', p.minutes),
      p.yellows != null && stat('rectangle-vertical', 'Amarelos', h('span', { class: 'cards' }, p.yellows, onEdge(ctx, p) && h('span', { class: 'pill pill--warn' }, 'Pendurado')))),
  ]);
}

function dealCard(ctx, p) {
  const c = ask(ctx, 'contractInfo', p.id);
  if (c?.loan) return [
    h('div', { class: 'card stack' }, h('strong', null, 'Empréstimo'), h('p', null, c.text),
      h('p', { class: 'muted small' }, 'Você não pode vender o jogador nem renovar o contrato.')),
    h('div', { class: 'card grid-2' }, stat('banknote', 'Salário por semana', money(c.wage)), stat('tag', 'Valor de mercado', money(p.value))),
  ];
  const d = c && (c.willing || c.seasons < 3) && c.demand;   // contrato longo não se renova: nada a pedir
  return [
    c && h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Contrato'), h('span', { class: ['pill', c.seasons <= 1 && 'pill--warn'] }, icon('calendar-clock', 13), seasonsText(c.seasons))),
      h('div', { class: 'deal' },
        h('div', null, h('span', { class: 'stat__label' }, 'Hoje'), h('strong', { class: 'num' }, money(c.wage)), h('span', { class: 'muted small' }, 'por semana')),
        d && icon('arrow-right', 20),
        d && h('div', null, h('span', { class: 'stat__label' }, 'Ele pede'), h('strong', { class: ['num', d.wage > c.wage && 'is-warn'] }, money(d.wage)), h('span', { class: 'muted small' }, `por ${d.seasons} ${d.seasons === 1 ? 'temporada' : 'temporadas'}`))),
      c.text && h('p', { class: 'muted small' }, c.text),
      c.embargo && h('p', { class: 'why' }, icon('triangle-alert', 17), (ask(ctx, 'debtInfo')?.steps || []).find((x) => x.id === 'embargo')?.text || 'Embargo por dívida.'),
      d && h('button', { type: 'button', class: 'btn btn--primary btn--block', disabled: !c.willing || c.embargo, dataset: { act: 'renew' }, onClick: () => {
        const r = run(ctx, 'renewContract', p.id);
        if (r) { toast(`${nickOf(p)} renovou por ${r.seasons} ${r.seasons === 1 ? 'temporada' : 'temporadas'}`, 'good'); if (card) card.render(); }
      } }, icon('pen-line', 19), c.embargo ? 'Renovação travada pela dívida' : c.willing ? 'Renovar' : 'Não quer renovar agora')),
    h('div', { class: 'card grid-2' }, !c && stat('banknote', 'Salário por semana', money(p.wage)), stat('tag', 'Valor de mercado', money(p.value)), c && ctx.sim.sellPrice && stat('handshake', 'Venda hoje', noResale(ctx, p.id)
      ? h('span', { id: 'no-resale', style: { display: 'block', whiteSpace: 'normal', font: '600 14px/1.25 var(--font)', letterSpacing: '0' } }, 'Sem valor de revenda nesta temporada') : money(ctx.sim.sellPrice(ctx.state, p.id)))),
  ];
}

/** Sair não rende nada (chegou sem clube nesta temporada): a tela fala em dispensa, não em venda. A regra é de sim.sellPrice. */
const noResale = (ctx, id) => !!ctx.sim.sellPrice && !(ctx.sim.sellPrice(ctx.state, id) > 0);

async function sell(ctx, id, sheet) {
  const { sim } = ctx;
  const p = sim.playerById(ctx.state, id);
  const price = sim.sellPrice ? sim.sellPrice(ctx.state, id) : p.value;
  const free = noResale(ctx, id), act = free ? 'dispensa' : 'venda';
  const so = ask(ctx, 'playerSocial', id);
  const pals = so ? so.friends.map((f) => nickOf(sim.playerById(ctx.state, f.id))).filter(Boolean) : [];
  const gets = free ? 'Chegou sem clube e não tem valor de revenda nesta temporada: o clube não recebe nada.' : `O clube recebe ${moneyFull(price)}.`;
  const text = `${gets} O jogador sai do elenco agora e a ${act} não tem volta.${pals.length ? ` ${pals.join(', ')} ${pals.length > 1 ? 'vão' : 'vai'} sentir a falta dele.` : ''}`;
  const heard = await assistantGate(ctx, { kind: 'sell', playerId: id }, { note: `${free ? 'O clube não recebe nada.' : `O clube recebe ${moneyFull(price)}.`} A ${act} não tem volta.` });      // com risco, a pergunta é a do auxiliar
  if (!heard) return;
  const yes = heard === 'forced' || await confirmDialog({ title: `${free ? 'Dispensar' : 'Vender'} ${nickOf(p)}?`, text, confirmLabel: free ? 'Dispensar' : 'Vender', danger: true });
  if (!yes) return;
  const r = sim.sellPlayer(ctx.state, id);
  if (!r.ok) { toast(r.reason, 'warn'); return; }
  sheet.close();
  ctx.commit();
  toast(r.price > 0 ? `${nickOf(p)} vendido por ${moneyFull(r.price)}` : `${nickOf(p)} foi dispensado`, 'good');
}

const SORTS = [['pos', 'Posição'], ['ovr', 'Força'], ['age', 'Idade']];
const FILTERS = [['unhappy', 'Insatisfeitos', 'frown', unhappy], ['tired', 'Cansados', 'battery-low', tired], ['contract', 'Contrato no fim', 'calendar-clock', lastSeason]];
function listView(ctx, refresh, _goTab, detail) {
  const { sim, state } = ctx;
  const cmp = {
    pos: (a, b) => POS_ORDER[a.pos] - POS_ORDER[b.pos] || b.ovr - a.ovr,
    ovr: (a, b) => b.ovr - a.ovr || a.age - b.age,
    age: (a, b) => a.age - b.age || b.ovr - a.ovr,
  }[sort];
  const deep = state.squad.some((p) => p.contract);
  const active = deep && FILTERS.find((f) => f[0] === filter);
  const list = state.squad.filter((p) => !active || (!p.temp && active[3](p, ctx))).sort(cmp);
  const { max } = sim.squadLimits(state);
  const wages = state.squad.reduce((t, p) => t + p.wage, 0);
  const selected = view.desk && list.find((p) => p.id === detail.id);
  const row = (p) => {
    const pills = statusPills(ctx, p);
    const slot = state.lineup.starters.indexOf(p.id);
    const drag = view.desk && !state.match && (slot >= 0 ? 'slot:' + slot : fitToPlay(p) && 'bench:' + p.id);
    const sub = deep && !p.temp
      ? h('span', { class: 'row__sub meta' }, h('span', null, years(p.age)), p.role && h('span', null, icon(roleInfo(ctx, p.role).icon, 12), roleInfo(ctx, p.role).label),
        !p.loan && p.contract && h('span', { class: p.contract.seasons <= 1 && 'is-warn' }, icon('file-pen', 12), p.contract.seasons <= 1 ? 'No fim' : `${p.contract.seasons} temp.`))
      : h('span', { class: 'row__sub' }, p.nick ? `${p.name}, ${years(p.age)}` : years(p.age));
    return h('button', { type: 'button', class: 'row row--tap prow', dataset: { player: p.id, ...(drag && { drag, drop: drag }) },
      'aria-pressed': view.desk ? String(selected === p) : null, onClick: () => view.desk ? detail.pick(p.id) : openPlayer(ctx, p.id) },
      deep ? h('span', { class: 'prow__a' }, posBadge(p.pos), faceOf(p, { size: 40, plain: 28, colors: state.club.colors })) : posBadge(p.pos),
      h('span', { class: 'row__main' },
        h('span', { class: 'row__title' }, nickOf(p), pills), sub, vitals(p)),
      ovrBadge(p.ovr));
  };
  const rows = h('div', { class: 'card card--flush rows-2' }, list.map(row));
  return [
    deep && h('div', { class: 'chips chips--scroll', role: 'group', 'aria-label': 'Filtro' },
      h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!active), dataset: { filter: 'all' }, onClick: () => { filter = 'all'; refresh(); } }, 'Todos'),
      FILTERS.map(([id, label, ic, fn]) => {
        const n = state.squad.filter((p) => !p.temp && fn(p, ctx)).length;
        return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(active && active[0] === id || false), dataset: { filter: id }, onClick: () => { filter = filter === id ? 'all' : id; refresh(); } }, icon(ic, 15), label, h('b', { class: 'num' }, n));
      })),
    h('div', { class: 'headline' }, h('span', { class: 'muted' }, 'Ordenar por'),
      h('div', { class: 'chips' }, SORTS.map(([id, label]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === sort), dataset: { sort: id }, onClick: () => { sort = id; refresh(); } }, label)))),
    list.length ? selected ? withDetail(rows, playerDetails(ctx, selected, detail), detail.sheet.close) : rows
      : active ? h('div', { class: 'card' }, emptyState('circle-check', 'Ninguém nesta lista', { unhappy: 'O vestiário está em paz.', tired: 'O elenco está de perna boa.', contract: 'Nenhum contrato vence nesta temporada.' }[active[0]]))
        : emptyState('users', 'Elenco vazio', 'Contrate jogadores no Mercado.'),
    h('div', { class: 'card grid-2' },
      h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('users', 14), 'Elenco'), h('strong', { class: 'stat__value' }, `${state.squad.filter((p) => !p.temp).length} de ${max}`)),
      h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('banknote', 14), 'Folha por semana'), h('strong', { class: 'stat__value' }, money(wages)))),
    h('button', { type: 'button', class: 'btn btn--block', onClick: () => ctx.go('market') }, icon('arrow-left-right', 19), 'Procurar reforços'),
  ];
}

// ---------- treino ----------
const TRAIN = {
  balanced: ['scale', 'Equilibrado', 'Evolui e recupera energia no ritmo normal.', '#2f9e8f'],
  physical: ['dumbbell', 'Físico', 'Cansa menos no jogo; evolui um pouco menos.', '#e0662f'],
  technical: ['target', 'Técnico', 'Evolui mais rápido, mas cansa.', '#4a7dff'],
  rest: ['bed', 'Descanso', 'Devolve energia e tira ritmo de jogo. Quase ninguém evolui.', '#8d63e6'],
};
// [ícone, rótulo, cor, evolução, cansaço, risco] em três degraus
const INTENSITY = { light: ['feather', 'Leve', '#2f9e8f', 1, 1, 1], normal: ['activity', 'Normal', '#4a7dff', 2, 2, 2], hard: ['flame', 'Forte', '#e0662f', 3, 3, 3] };

function intensityCards(ctx) {
  const { sim, state } = ctx;
  if (!has(ctx, 'setTrainingIntensity')) return null;
  const now = state.training.intensity || 'normal';
  const ids = Array.isArray(sim.INTENSITIES) ? sim.INTENSITIES.map((x) => (typeof x === 'string' ? x : x.id)) : sim.INTENSITIES ? Object.keys(sim.INTENSITIES) : Object.keys(INTENSITY);
  const steps = (label, n, good) => h('span', { class: 'step', 'aria-label': `${label}: ${['', 'baixo', 'médio', 'alto'][n]}` }, h('span', null, label), h('span', { class: ['step__d', good ? 'is-up' : 'is-cost'] }, [1, 2, 3].map((i) => h('i', { class: i <= n ? 'on' : '' }))));
  return h('div', { class: 'grid-3' }, ids.map((id) => {
    const [ic, label, color, evo, cost, risk] = INTENSITY[id] || INTENSITY.normal;
    const n = named(sim.INTENSITIES, id);
    return h('button', { type: 'button', class: 'card focus intens', 'aria-pressed': String(id === now), style: { '--tile': color }, title: (n && n.desc) || null, dataset: { intensity: id }, onClick: () => { if (id !== now) run(ctx, 'setTrainingIntensity', id); } },
      h('span', { class: 'focus__top' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic, 19)), id === now && h('span', { class: 'focus__ok' }, icon('check', 15))),
      h('strong', null, (n && n.name) || label), steps('Evolução', evo, true), steps('Cansaço', cost), steps('Risco', risk));
  }));
}

/** Carga da semana: soma o que o jogador escolheu; a conta fina é da simulação. */
function loadCard(ctx, avg) {
  const { state } = ctx;
  if (!has(ctx, 'setTrainingIntensity')) return null;
  const t = state.lineup.tactics || {};
  const parts = [
    ['dumbbell', 'Treino', { light: -1, normal: 0, hard: 2 }[state.training.intensity] ?? 0],
    ['target', 'Foco', { rest: -1, balanced: 0, physical: 0, technical: 1 }[state.training.focus] ?? 0],
    ['route', 'Tática', (t.pressing === 'high' ? 1 : t.pressing === 'low' ? -1 : 0) + (t.tempo === 'fast' ? 1 : t.tempo === 'slow' ? -1 : 0)],
  ];
  const sum = parts.reduce((a, p) => a + p[2], 0);
  const [kind, label] = sum < 0 ? ['good', 'Semana leve'] : sum < 2 ? ['info', 'Semana normal'] : ['bad', 'Semana pesada'];
  const risky = state.squad.filter((p) => !p.temp && (ask(ctx, 'playerFitness', p.id) || {}).risk === 'alto');
  const real = state.squad.filter((p) => !p.temp && p.sharpness != null), beat = real.length ? real.reduce((n, p) => n + p.sharpness, 0) / real.length : null;
  const word = (n) => (n < 0 ? 'alivia' : n === 0 ? 'neutro' : n === 1 ? 'pesa' : 'pesa muito');
  return h('div', { class: 'card stack' },
    h('div', { class: 'headline' }, h('strong', null, 'Carga da semana'), h('span', { class: 'pill pill--' + kind }, icon('gauge', 13), label)),
    h('div', { class: 'loadparts' }, parts.map(([ic, l, n]) => h('span', { class: n > 0 ? 'is-warn' : n < 0 ? 'is-good' : '' }, icon(ic, 16), h('b', null, l), word(n)))),
    barLine('zap', 'Energia', avg), beat != null && barLine('activity', 'Ritmo', beat, 'info'),
    state.training.focus === 'rest' && h('p', { class: 'small rest-note' }, icon('snowflake', 15), REST_COST),
    h('p', { class: 'small' }, risky.length ? h('span', { class: 'is-bad' }, `Risco alto de lesão: ${risky.slice(0, 4).map(nickOf).join(', ')}${risky.length > 4 ? ` e mais ${risky.length - 4}` : ''}. `) : h('span', { class: 'muted' }, 'Ninguém com risco alto de lesão. '),
      sum >= 2 && avg < 75 && 'Com o elenco assim, vale aliviar o treino ou rodar o time.'));
}

function trainingView(ctx) {
  const { sim, state } = ctx;
  const works = ['pitch', 'gym'].map((id) => sim.buildingInfo(state, id));
  const avg = state.squad.length ? state.squad.reduce((t, p) => t + p.energy, 0) / state.squad.length : 0;
  const intens = intensityCards(ctx);
  return duo([
    h('h3', { class: 'section-title' }, 'Foco da semana'),
    h('div', { class: 'grid-2' }, sim.TRAINING.map((f) => {
      const [ic, label, text, color] = TRAIN[f];
      const on = f === state.training.focus;
      return h('button', {
        type: 'button', class: 'card focus', 'aria-pressed': String(on), style: { '--tile': color }, dataset: { focus: f },
        onClick: () => {
          if (f === ctx.state.training.focus) return;
          const r = sim.setTrainingFocus(ctx.state, f);
          if (r.ok) ctx.commit(); else toast(r.reason, 'warn');
        },
      },
      h('span', { class: 'focus__top' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic, 19)), on && h('span', { class: 'focus__ok' }, icon('check', 15))),
      h('strong', null, label), h('span', { class: 'muted' }, text));
    })),
    intens && h('h3', { class: 'section-title' }, 'Intensidade'),
    intens,
  ], [
    rotationCard(ctx),
    loadCard(ctx, avg) || h('div', { class: 'card stack' }, barLine('zap', 'Energia', avg), h('span', { class: 'muted small' }, 'Média do elenco hoje')),
    h('h3', { class: 'section-title' }, 'Estrutura'),
    h('div', { class: 'card card--flush' }, works.map((b, i) => h('div', { class: 'row' },
      h('span', { class: 'tile', style: { '--tile': i ? '#e0662f' : '#2c9a55' } }, icon(i ? 'dumbbell' : 'land-plot', 19)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, b.name), h('span', { class: 'row__sub' }, b.effectText)),
      h('span', { class: 'lvl', 'aria-label': `Nível ${b.level} de ${b.maxLevel}` },
        b.buildWeeksLeft > 0 ? h('span', { class: 'pill pill--warn' }, icon('hammer', 13), `${b.buildWeeksLeft} sem`) : Array.from({ length: b.maxLevel }, (_, k) => h('i', { class: k < b.level ? 'on' : '' })))))),
    h('button', { type: 'button', class: 'btn btn--block', onClick: () => ctx.go('club') }, icon('hammer', 19), 'Ver obras'),
  ]);
}

export default {
  id: 'squad', label: 'Elenco', icon: 'users', panel: 'full',
  mount(root, ctx) {
    const top = h('div', { class: 'segwrap' });
    const body = h('div', { class: 'stack' });
    root.append(h('div', { class: 'scr stack' }, top, body));
    const goTab = (id, only) => {
      seg = id;
      moving = null;
      if (only) filter = only;
      update();
      const sc = scrollerOf(root);
      if (sc) sc.scrollTop = 0;
    };
    const detail = {
      inline: true, id: null, seg: 'bond',
      pick(id) { this.id = id; this.seg = 'bond'; update(); keepPicked(body); },
      render() { update(); },
      sheet: { close: () => { detail.id = null; update(); } },
    };
    let shownTabs = '';
    const update = () => {
      const tabs = [['lineup', 'Escalação'], has(ctx, 'setTactics') && ['tactics', 'Tática'], ['list', 'Elenco'], has(ctx, 'chemistry') && ['locker', 'Vestiário'], ['training', 'Treino']].filter(Boolean);
      if (!tabs.some((t) => t[0] === seg)) seg = 'lineup';
      if (shownTabs !== seg + tabs.length) {   // redesenha só quando muda: mantém a rolagem lateral
        shownTabs = seg + tabs.length;
        const x = top.scrollLeft;
        top.replaceChildren(segmented(tabs, seg, (id) => goTab(id), 'Seção do elenco'));
        top.scrollLeft = x;
        const on = top.querySelector('[aria-pressed="true"]');
        if (on && top.scrollWidth > top.clientWidth) top.scrollLeft = on.offsetLeft - (top.clientWidth - on.offsetWidth) / 2;
      }
      redraw(body, tipFor(ctx, seg), { list: listView, training: trainingView, tactics: tacticsView, locker: lockerView, lineup: lineupView }[seg](ctx, update, goTab, detail));
      if (card) card.render();
    };
    dragOn(body, {
      start: (key) => { const [side, v] = key.split(':'); moving = { id: side === 'slot' ? ctx.state.lineup.starters[v] : v }; if (seg !== 'list') update(); },
      drop: (a, b) => { const [side, v] = b.split(':'); if (side === 'slot') moveTo(ctx, Number(v)); else if (a.startsWith('slot:')) { moving = { id: v }; moveTo(ctx, Number(a.slice(5))); } else { moving = null; update(); } },
      end: () => { moving = null; update(); },
    });
    showMove = () => {
      seg = 'lineup';
      update();
      reveal(body.querySelector('.movebar'));
    };
    update();
    if (moving != null) requestAnimationFrame(() => showMove && showMove());
    const stop = watchDesk(root, update);
    return { update, unmount() { stop(); moving = null; showMove = null; if (card) card.sheet.close(); } };
  },
};
