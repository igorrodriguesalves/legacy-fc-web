// Gestão do grupo: tática, vestiário e os cartões que outras telas usam (contrato v1.2, seção 10).
// Cada peça devolve um elemento pronto ou null quando a simulação ainda não tem aquilo.
import {
  h, s, icon, duo, money, moneyFull, openSheet, confirmDialog, toast, ovrBadge, posBadge, meter, formDots, clubBadge,
  has, ask, run, moodFace, moodOf, ring, effectPills,
} from '../kit.js';
import { helpDot } from './guide.js';
import { headOf } from '../face.js';
import { staffFace, rivalFace, signedBy } from '../portrait.js';
import { assistantGate } from './tutor.js';
import { openTalk, openTeamTalk, wantsTalk } from './talk.js';
import { openRotation } from './rotation.js';
import { nickOf, clubName, slotSheet, openSquadTab, mentalityControl, formationChips, slotsOf, pitchArt, shirt, openPlayer, MENTALITY } from './squad.js';

// ---------- vocabulário ----------
/** Ícone, cor e rótulo de reserva; rótulo e frase oficiais vêm de tacticsInfo(). */
const TACTIC = {
  style: ['Estilo', 'route', {
    possession: ['waypoints', 'Posse de bola', '#2f9e8f'], balanced: ['scale', 'Equilibrado', '#6b7f8c'],
    counter: ['zap', 'Contra-ataque', '#d98a1c'], direct: ['move-up-right', 'Jogo direto', '#d2553d'],
  }],
  pressing: ['Pressão', 'flame', {
    low: ['shield', 'Baixa', '#4a7dff'], mid: ['footprints', 'Média', '#8d63e6'], high: ['flame', 'Alta', '#e0662f'],
  }],
  line: ['Linha de defesa', 'fold-vertical', {
    deep: ['chevrons-down', 'Recuada', '#4a7dff'], normal: ['minus', 'Normal', '#6b7f8c'], high: ['chevrons-up', 'Alta', '#e0662f'],
  }],
  tempo: ['Ritmo', 'gauge', {
    slow: ['turtle', 'Cadenciado', '#2f9e8f'], normal: ['activity', 'Normal', '#6b7f8c'], fast: ['rabbit', 'Acelerado', '#e0662f'],
  }],
};
const DEFAULT_TACTICS = { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' };
const tacticLabel = (key, id, info) => {
  const o = info && info.options && (info.options[key] || []).find((x) => x.id === id);
  return (o && o.label) || (TACTIC[key][2][id] || [])[1] || id;
};
const tacticsOf = (state) => ({ ...DEFAULT_TACTICS, ...(state.lineup.tactics || {}) });

/** A constante da simulação pode ser lista ou objeto; devolve { id, name, desc } ou null. */
export function named(source, id) {
  if (!source || !id) return null;
  const x = Array.isArray(source) ? source.find((v) => v === id || (v && v.id === id)) : source[id];
  return x && typeof x === 'object' ? { id, ...x, name: x.name || x.label || id, desc: x.desc || x.text || '' } : typeof x === 'string' && x !== id ? { id, name: x, desc: '' } : null;
}

const TRAIT_LOOK = {
  leader: ['crown', '#d79a1e', 'Líder'], professional: ['briefcase', '#3f7fc4', 'Profissional'], ambitious: ['rocket', '#c0463c', 'Ambicioso'],
  loyal: ['anchor', '#2a8f7e', 'Fiel ao clube'], joker: ['drama', '#c25db4', 'Brincalhão'], quiet: ['feather', '#66808f', 'Calado'],
  vain: ['gem', '#8a63e0', 'Vaidoso'], party: ['party-popper', '#d9652b', 'Da noitada'], hothead: ['flame', '#d8402f', 'Pavio curto'], homebody: ['house', '#4c9a4f', 'Caseiro'],
};
export function traitInfo(ctx, id) {
  const [ic, color, fallback] = TRAIT_LOOK[id] || ['user', '#66808f', id];
  const t = named(ctx.sim.TRAITS, id);
  return { id, icon: ic, color, name: (t && t.name) || fallback, desc: (t && t.desc) || '' };
}
export function traitPills(ctx, p) {
  return (p.traits || []).map((id) => {
    const t = traitInfo(ctx, id);
    return h('span', { class: 'pill trait', style: { '--tile': t.color } }, icon(t.icon, 13), t.name);
  });
}

/** Faixa do laço entre dois jogadores, da mais fraca à mais forte. Neutro é 40. */
export const bondBand = (v) => (v < 30 ? 0 : v < 55 ? 1 : v < 75 ? 2 : 3);
export const BOND_COLOR = ['#ff6a5e', '#ffc83d', '#b9f15a', '#4ff5df'];
export const bondBar = (v) => h('span', { class: 'bondbar', role: 'meter', 'aria-valuenow': Math.round(v), 'aria-valuemin': 0, 'aria-valuemax': 100, style: { '--c': BOND_COLOR[bondBand(v)] } }, h('i', { style: { width: Math.max(4, Math.min(100, v)) + '%' } }));

const head = (ic, title, color, end) => h('div', { class: 'gh' },
  h('span', { class: 'tile tile--sm', style: { '--tile': color } }, icon(ic, 16)), h('strong', null, title), end && h('span', { class: 'gh__e' }, end));

// ---------- avisos do auxiliar ----------
const SEVERITY = { bad: [0, 'octagon-alert', 'Urgente'], warn: [1, 'triangle-alert', 'Atenção'], info: [2, 'info', 'Aviso'] };
export function reportItems(ctx) {
  return (ask(ctx, 'squadReport') || []).slice().sort((a, b) => (SEVERITY[a.severity] || SEVERITY.info)[0] - (SEVERITY[b.severity] || SEVERITY.info)[0]);
}
/** Onde se resolve um aviso, pelo tipo que a simulação dá: [aba do Elenco, filtro da lista]. */
const PLACE = { tactics: ['tactics'], training: ['training'], contract: ['list', 'contract'], contractBench: ['list', 'contract'], unhappy: ['list', 'unhappy'], angry: ['list', 'unhappy'], minutes: ['list', 'unhappy'], tired: ['list', 'tired'], spent: ['list', 'tired'],
  rusty: ['list', 'all'], banned: ['list', 'all'], oneFromBan: ['list', 'all'], noCaptain: ['locker'], captainOut: ['locker'], clique: ['locker'], rift: ['locker'], apart: ['locker'], chemistry: ['locker'] };
export const alertTarget = ({ kind }) => PLACE[kind] || ['lineup'];
/** O que resolve cada recado, em um toque: [rótulo, ícone, ação]. */
function alertAction(ctx, it, onOther) {
  const { sim, state } = ctx, id = it.playerId || it.playerIds[0];
  const slot = id ? state.lineup.starters.indexOf(id) : -1, turn = () => openRotation(ctx);
  switch (it.kind) {
    case 'injured': case 'suspended': if (slot >= 0) return ['Trocar', 'arrow-left-right', () => slotSheet(ctx, slot)]; break;
    case 'promise': case 'rusty': return ['Dar chance', 'arrow-up', turn];
    case 'spent': case 'tired': return ['Rodar', 'refresh-cw', turn];
    case 'training': return ['Aliviar', 'feather', turn];
    case 'contract': case 'contractBench': if (id && it.playerIds.length === 1) return ['Renovar', 'pen-line', () => openPlayer(ctx, id, 'deal')]; break;
    case 'angry': case 'unhappy': case 'minutes': case 'clique': case 'rift': {
      const line = [...new Set([it.playerId, ...it.playerIds, ...wantsTalk(ctx)])].filter((x) => x && (ask(ctx, 'talkOptions', x) || []).length);
      if (line.length) return ['Conversar', 'message-circle', () => openTalk(ctx, line[0], { queue: line })];
      break;
    }
    case 'sponsor': return ['Ver', 'handshake', async () => (await import('./commercial.js')).openCommercial(ctx, 'patrocinios')];
    case 'noCaptain': case 'captainOut': return ['Escolher', 'crown', () => captainSheet(ctx)];
    case 'offer': return ['Responder', 'mail', () => ctx.go('market')];
    case 'tactics': return ['Ajustar', 'route', () => (onOther ? onOther(it) : (openSquadTab('tactics'), ctx.go('squad')))];
  }
  if (it.playerIds.length > 1 && onOther) return ['Ver', 'list', () => onOther(it)];      // é de vários: a lista já filtrada
  if (id && sim.playerById(state, id)) return ['Ver', 'id-card', () => openPlayer(ctx, id)];
  return onOther ? ['Ver', 'chevron-right', () => onOther(it)] : null;
}
/** Lista de avisos: cada recado traz o botão que resolve. */
export function reportList(ctx, items, onOther) {
  return h('div', { class: 'card card--flush alerts' }, items.map((it) => {
    const [, ic, label] = SEVERITY[it.severity] || SEVERITY.info;
    const [act, actIcon, tap] = alertAction(ctx, it, onOther) || [];
    const who = ask(ctx, 'staffForAlert', it), face = who && staffFace(who, { size: 28 });      // cada recado tem dono: a médica fala de lesão, o preparador de cansaço
    return h(tap ? 'button' : 'div', { type: tap ? 'button' : null, class: ['row alert', 'alert--' + it.severity, tap && 'row--tap'], dataset: { alert: it.severity }, onClick: tap || null },
      h('span', { class: ['alert__i', face && 'alert__i--who'], title: face ? who.by : null }, face ? [face, h('i', null, icon(ic, 9))] : icon(ic, 17), h('span', { class: 'sr' }, face ? `${who.by}. ${label}` : label)),
      h('span', { class: 'row__main alert__t' }, it.text),
      tap && h('span', { class: 'alert__go' }, icon(actIcon, 15), act));
  }));
}

// ---------- entrosamento ----------
export const LINES = [['def', 'Defesa', 'shield'], ['mid', 'Meio', 'workflow'], ['att', 'Ataque', 'swords']];
const chemKind = (v) => (v >= 60 ? 'good' : v >= 40 ? 'warn' : 'bad');
export function chemistryCard(ctx) {
  const c = ask(ctx, 'chemistry');
  if (!c) return null;
  return h('div', { class: 'card chem' },
    h('div', { class: 'chem__r' }, ring(c.overall, { size: 78, label: 'Entrosamento geral', kind: chemKind(c.overall) }), h('span', null, 'Entrosamento')),
    h('div', { class: 'chem__m' },
      LINES.map(([k, label, ic]) => h('div', { class: 'chem__l' }, h('span', null, icon(ic, 14), label), meter(c.lines[k], 100, chemKind(c.lines[k])), h('strong', { class: 'num' }, Math.round(c.lines[k])))),
      c.text && h('p', { class: 'muted small' }, c.text)));
}

// ---------- tática ----------
const Y_DEF = { deep: 77, normal: 69, high: 57 };
const Y_ATT = { low: 36, mid: 26, high: 15 };
const WIDE = { possession: 1.06, balanced: 0.94, counter: 0.78, direct: 0.86 };
const PACE = { slow: '2.6s', normal: '1.5s', fast: '.75s' };

/** Desenho do time em campo: altura do bloco, largura, setas de pressão e o caminho da bola. */
function tacticBoard(ctx, t) {
  const { primary, secondary } = ctx.state.club.colors;
  const yd = Y_DEF[t.line] ?? 69, ya = Math.min(Y_ATT[t.pressing] ?? 26, yd - 24);
  const wide = WIDE[t.style] ?? 0.94;
  const dots = slotsOf(ctx.sim, ctx.state.lineup.formation).map((d) => ({
    pos: d.pos, x: 50 + (d.x - 50) * (d.pos === 'GK' ? 1 : wide),
    y: 1.28 * (d.pos === 'GK' ? (t.line === 'high' ? 85 : 91) : d.pos === 'DEF' ? yd + (d.y - 69) : d.pos === 'MID' ? (yd + ya) / 2 + (d.y - 43) : ya + (d.y - 16)),
  }));
  const of = (pos) => dots.filter((d) => d.pos === pos);
  const [D, M, A] = [of('DEF'), of('MID'), of('ATT')];
  const P = (d) => `${d.x.toFixed(1)} ${d.y.toFixed(1)}`;
  const last = (l) => l[l.length - 1], midOf = (l) => l[Math.floor(l.length / 2)];
  const goal = '50 6';
  const path = {
    possession: `M${P(D[0])} L${P(M[0])} L${P(midOf(D))} L${P(midOf(M))} L${P(last(M))} L${P(last(A))} L${goal}`,
    balanced: `M${P(D[1])} L${P(M[1])} L${P(last(M))} L${P(last(A))} L${goal}`,
    counter: `M${P(D[1])} L${P(M[1])} Q 6 ${(ya * 1.28 + 8).toFixed(0)} 22 22 L${goal}`,
    direct: `M${P(D[1])} L${P(A[0])} L${goal} M${P(last(D))} L${P(last(A))}`,
  }[t.style] || '';
  const hunters = t.pressing === 'high' ? [...A, ...M] : t.pressing === 'mid' ? A : [];
  const top = ya * 1.28 - 5, bottom = yd * 1.28 + 6;
  return h('div', { class: 'tboard', role: 'img', 'aria-label': `Bloco ${tacticLabel('line', t.line).toLowerCase()}, pressão ${tacticLabel('pressing', t.pressing).toLowerCase()}` },
    pitchArt(),
    s('svg', { class: 'tboard__s', viewBox: '0 0 100 128', 'aria-hidden': 'true' },
      s('rect', { x: 50 - 45 * Math.min(1, wide), y: top, width: 90 * Math.min(1, wide), height: bottom - top, rx: 7, class: 'tb-block' }),
      s('path', { d: `M5 ${bottom - 3}H95`, class: 'tb-line' }),
      s('path', { d: path, class: 'tb-ball', style: `animation-duration:${PACE[t.tempo] || '1.5s'}` }),
      hunters.map((d) => s('path', { d: `M${d.x} ${d.y - 6}v-8m-3 3.2l3-3.2 3 3.2`, class: 'tb-press' })),
      dots.map((d) => s('circle', { cx: d.x, cy: d.y, r: 4, fill: d.pos === 'GK' ? secondary : primary, stroke: d.pos === 'GK' ? primary : '#fff', 'stroke-width': 1.3 }))));
}

function applyPlan(ctx, plan) {
  const { sim } = ctx;
  if (plan.tactics) { const r = sim.setTactics(ctx.state, plan.tactics); if (!r.ok) { toast(r.reason, 'warn'); return false; } }
  if (plan.mentality) { const r = sim.setMentality(ctx.state, plan.mentality); if (!r.ok) { toast(r.reason, 'warn'); return false; } }
  ctx.commit();
  toast('Tática do olheiro no quadro', 'good');
  return true;
}
/** O que mudaria com a sugestão: [[ícone, rótulo]]; vazio = já está assim. */
function planDiff(ctx, plan, info) {
  const now = tacticsOf(ctx.state);
  const out = Object.keys(TACTIC).filter((k) => plan.tactics && plan.tactics[k] && plan.tactics[k] !== now[k])
    .map((k) => [TACTIC[k][2][plan.tactics[k]]?.[0] || TACTIC[k][1], `${TACTIC[k][0].replace(' de defesa', '')}: ${tacticLabel(k, plan.tactics[k], info)}`]);
  if (plan.mentality && plan.mentality !== ctx.state.lineup.mentality) out.push(MENTALITY[plan.mentality]);
  return out;
}
function suggestion(ctx, plan, label, act) {
  if (!plan || !has(ctx, 'setTactics')) return null;
  const diff = planDiff(ctx, plan, ask(ctx, 'tacticsInfo'));
  return h('div', { class: 'plan' },
    plan.text && h('p', null, icon('lightbulb', 17), h('span', null, plan.text)),
    diff.length ? [
      h('div', { class: 'cluster' }, diff.map(([ic, text]) => h('span', { class: 'pill' }, icon(ic, 13), text))),
      h('button', { type: 'button', class: 'btn btn--sm btn--block', dataset: { act }, onClick: () => applyPlan(ctx, plan) }, icon('binoculars', 17), label),
    ] : h('span', { class: 'plan__ok' }, icon('circle-check', 16), 'O time já está armado assim'));
}

/** Quatro escolhas táticas. Serve também no intervalo: onDone(chave, valor) depois do comando; sem ele, ctx.commit(). */
export function tacticsControls(ctx, onDone) {
  if (!has(ctx, 'setTactics')) return null;
  const info = ask(ctx, 'tacticsInfo');
  const now = tacticsOf(ctx.state);
  return h('div', { class: 'stack' }, Object.entries(TACTIC).map(([key, [title, , look]]) => {
    const ids = info && info.options && info.options[key] ? info.options[key].map((o) => o.id) : (ctx.sim.TACTICS && ctx.sim.TACTICS[key]) || Object.keys(look);
    const cur = info && info.options && (info.options[key] || []).find((o) => o.id === now[key]);
    return h('div', { class: 'tgroup', role: 'group', 'aria-label': title },
      h('strong', { class: 'tgroup__t' }, title),
      h('div', { class: 'topts' }, ids.map((id) => {
        const [ic, , color] = look[id] || ['circle', id, '#6b7f8c'];
        const o = info && info.options && (info.options[key] || []).find((x) => x.id === id);
        return h('button', {
          type: 'button', class: 'topt', 'aria-pressed': String(id === now[key]), title: (o && o.desc) || null, style: { '--tile': color }, dataset: { tactic: `${key}-${id}` },
          onClick: () => {
            if (id === tacticsOf(ctx.state)[key]) return;
            const r = ctx.sim.setTactics(ctx.state, { [key]: id });
            if (!r.ok) { toast(r.reason, 'warn'); return; }
            if (onDone) onDone(key, id); else ctx.commit();
          },
        }, icon(ic, 20), h('span', null, tacticLabel(key, id, info)));
      })),
      cur && cur.desc && h('p', { class: 'muted small tgroup__d' }, cur.desc));
  }));
}

export function tacticsView(ctx) {
  const info = ask(ctx, 'tacticsInfo');
  const scout = ask(ctx, 'scoutReport');
  const t = tacticsOf(ctx.state);
  const fit = info && info.fit, load = info && info.load;
  return duo([
    h('div', { class: 'card tcard' }, tacticBoard(ctx, t),
      h('div', { class: 'tcard__r' },
        fit && h('div', { class: 'tcard__fit' }, h('span', { class: 'stat__label' }, 'Casa com o seu time?'), ring(fit.score, { size: 70, label: 'Quanto a tática casa com o elenco' }), h('p', { class: 'small' }, fit.text)),
        load && h('div', { class: 'tcard__load' }, h('span', { class: 'stat__label' }, icon('battery-medium', 15), 'Quanto cansa'), h('p', { class: 'small' }, load.text)))),
    scout && scout.suggestion && h('div', { class: 'card stack' }, head('binoculars', 'Olheiro', '#7b5cd6', scout.opponent && h('span', { class: 'muted small' }, 'contra ' + opponentName(ctx, scout))),
      suggestion(ctx, scout.suggestion, 'Usar a sugestão do olheiro', 'scout-plan')),
  ], [
    h('div', { class: 'card' }, tacticsControls(ctx)),
    h('div', { class: 'card stack' }, h('strong', null, 'Esquema'), formationChips(ctx), h('strong', null, 'Mentalidade'), mentalityControl(ctx)),
  ]);
}

// ---------- vestiário ----------
const avg = (list) => (list.length ? list.reduce((t, v) => t + v, 0) / list.length : 0);

/** Amizades e atritos do grupo, sem repetir o par. */
function relations(ctx, ids) {
  const set = new Set(ids), seen = new Set(), good = [], bad = [];
  for (const id of ids) {
    const so = ask(ctx, 'playerSocial', id);
    if (!so) continue;
    for (const [list, out] of [[so.friends, good], [so.rifts, bad]]) {
      for (const o of list || []) {
        const key = id < o.id ? id + '|' + o.id : o.id + '|' + id;
        if (!set.has(o.id) || seen.has(key)) continue;
        seen.add(key);
        out.push({ a: id, b: o.id, value: o.value });
      }
    }
  }
  good.sort((x, y) => y.value - x.value);
  bad.sort((x, y) => x.value - y.value);
  return { good, bad };
}

/** Panelinhas: grupos de 3 ou mais em que todo mundo é amigo de todo mundo. */
function cliques(good) {
  const near = {};
  for (const { a, b } of good) { (near[a] ||= new Set()).add(b); (near[b] ||= new Set()).add(a); }
  const out = [];
  for (const { a, b } of good) {
    const g = [a, b];
    for (const c of near[a]) if (!g.includes(c) && g.every((x) => near[x].has(c))) g.push(c);
    if (g.length > 2 && !out.some((o) => g.filter((x) => o.includes(x)).length > 1)) out.push(g);
  }
  return out.slice(0, 3);
}

let picked = null;   // jogador em destaque no mapa
let everyWarning = false;

/** Mapa de relações: titulares em roda, amigos perto uns dos outros. */
function socialMap(ctx, refresh) {
  const { sim, state } = ctx;
  const ids = state.lineup.starters.filter((id) => sim.playerById(state, id));
  const { good, bad } = relations(ctx, ids);
  if (!ids.includes(picked)) picked = null;
  // roda: começa na dupla mais forte e vai puxando o mais próximo da ponta
  const order = good.length ? [good[0].a, good[0].b] : ids.slice(0, 1);
  const w = (a, b) => { const v = ask(ctx, 'bond', a, b); return v == null ? 40 : v; };
  while (order.length < ids.length) {
    const tail = order[order.length - 1];
    order.push(ids.filter((id) => !order.includes(id)).sort((a, b) => w(tail, b) - w(tail, a))[0]);
  }
  const at = Object.fromEntries(order.map((id, i) => {
    const a = (i / order.length) * Math.PI * 2 - Math.PI / 2;
    return [id, [50 + 40 * Math.cos(a), 47 + 39 * Math.sin(a)]];
  }));
  const edge = (r, kind) => {
    const [[x1, y1], [x2, y2]] = [at[r.a], at[r.b]];
    const on = !picked || r.a === picked || r.b === picked;
    const pull = 0.35;
    const cx = ((x1 + x2) / 2) * (1 - pull) + 50 * pull, cy = ((y1 + y2) / 2) * (1 - pull) + 47 * pull;
    return s('path', { d: `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`, class: `edge edge--${kind}${on ? '' : ' is-off'}`, 'stroke-width': kind === 'bad' ? 1.1 : 0.5 + Math.max(0, r.value - 50) / 32 });
  };
  const linked = new Set(picked ? [picked, ...[...good, ...bad].filter((r) => r.a === picked || r.b === picked).flatMap((r) => [r.a, r.b])] : ids);
  const map = h('div', { class: 'smap' },
    s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, good.map((r) => edge(r, 'good')), bad.map((r) => edge(r, 'bad'))),
    order.map((id) => {
      const p = sim.playerById(state, id);
      return h('button', {
        type: 'button', class: ['snode', !linked.has(id) && 'is-off'], 'aria-pressed': String(id === picked), dataset: { node: id },
        style: { left: at[id][0] + '%', top: at[id][1] + '%' }, 'aria-label': `${nickOf(p)}, ${moodOf(p.morale).label.toLowerCase()}`,
        onClick: () => { picked = picked === id ? null : id; refresh(); },
      }, h('span', { class: 'snode__f' }, moodFace(p.morale, 34), state.lineup.captainId === id && h('i', { class: 'armband' }, 'C')), h('span', { class: 'snode__n' }, nickOf(p)));
    }),
    !good.length && !bad.length && h('p', { class: 'smap__e muted small' }, 'O grupo ainda está se conhecendo. As amizades aparecem jogando junto.'));
  const p = picked && sim.playerById(state, picked);
  const foot = p ? h('div', { class: 'smap__p' },
    h('div', null, h('strong', null, nickOf(p)), h('span', { class: 'muted small' }, describe(ctx, picked))),
    h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'open-node' }, onClick: () => openPlayer(ctx, picked) }, 'Ver ficha'))
    : h('div', { class: 'cluster legend' }, h('span', null, h('i', { class: 'lg lg--good' }), 'Parceria'), h('span', null, h('i', { class: 'lg lg--bad' }), 'Atrito'), h('span', null, 'Toque em alguém para ver os laços dele'));
  return h('div', { class: 'card stack' }, head('waypoints', 'Quem se dá com quem', '#c25db4', [h('span', { class: 'muted small' }, 'titulares'), helpDot(ctx, 'grupo')]), map, foot);
}
function describe(ctx, id) {
  const so = ask(ctx, 'playerSocial', id) || {};
  const names = (l) => (l || []).map((x) => nickOf(ctx.sim.playerById(ctx.state, x.id))).filter(Boolean).join(', ');
  const f = names(so.friends), r = names(so.rifts);
  return [f && 'Fecha com ' + f, r && 'Não se bica com ' + r].filter(Boolean).join('. ') || 'Ainda sem laços fortes no grupo';
}

function pairRow(ctx, r, bad) {
  const [a, b] = [r.a, r.b].map((id) => ctx.sim.playerById(ctx.state, id));
  const who = (p) => h('button', { type: 'button', class: 'pair__w', onClick: () => openPlayer(ctx, p.id) }, moodFace(p.morale, 24), h('span', null, nickOf(p)));
  return h('div', { class: ['pair', bad && 'pair--bad'] }, who(a), h('span', { class: 'pair__m' }, icon(bad ? 'zap' : 'heart-handshake', 16), h('strong', { class: 'num' }, Math.round(r.value)), bondBar(r.value)), who(b));
}

export function captainSheet(ctx) {
  const { sim, state } = ctx;
  const order = (p) => ((p.traits || []).includes('leader') ? 1000 : 0) + (state.lineup.starters.includes(p.id) ? 100 : 0) + p.age;
  let sheet;
  const list = state.squad.filter((p) => !p.temp).sort((a, b) => order(b) - order(a));
  sheet = openSheet({
    title: 'Quem usa a braçadeira?',
    content: h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, 'Um líder em campo segura o vestiário. Tirar a braçadeira de alguém mexe com o humor dele.'),
      h('div', { class: 'card card--flush' }, list.map((p) => h('button', {
        type: 'button', class: ['row row--tap', p.id === state.lineup.captainId && 'is-current'], dataset: { captain: p.id },
        onClick: () => { if (p.id === state.lineup.captainId || makeCaptain(ctx, p.id)) sheet.close(); },
      }, moodFace(p.morale, 30), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, nickOf(p), p.id === state.lineup.captainId && h('span', { class: 'pill pill--good' }, 'Capitão')),
        h('span', { class: 'cluster traits' }, h('span', { class: 'muted small' }, `${p.age} anos${state.lineup.starters.includes(p.id) ? ', titular' : ''}`), traitPills(ctx, p))), ovrBadge(p.ovr))))),
  });
}
export function makeCaptain(ctx, id) {
  const r = run(ctx, 'setCaptain', id);
  if (r) toast(r.text || `${nickOf(ctx.sim.playerById(ctx.state, id))} é o novo capitão`, 'good');
  return !!r;
}

export function lockerView(ctx, refresh, goTab) {
  const { sim, state } = ctx;
  const chem = ask(ctx, 'chemistry');
  const squad = state.squad.filter((p) => !p.temp);
  const morale = avg(squad.map((p) => p.morale));
  const low = squad.filter((p) => p.morale < 42).length;
  const items = reportItems(ctx);
  const shown = everyWarning ? items : items.slice(0, 4);
  const { good, bad } = relations(ctx, squad.map((p) => p.id));
  const groups = cliques(good);
  const cap = sim.playerById(state, state.lineup.captainId);
  const leaders = squad.filter((p) => (p.traits || []).includes('leader') && p !== cap);
  return duo([
    h('div', { class: 'card card--tint lock' },
      h('div', { class: 'lock__g' }, ring(chem ? chem.overall : 0, { size: 76, label: 'Entrosamento', kind: chemKind(chem ? chem.overall : 0) }), h('span', null, 'Entrosamento')),
      h('div', { class: 'lock__g' }, ring(morale, { size: 76, label: 'Moral média' }), h('span', null, 'Moral do grupo')),
      h('div', { class: 'lock__c' }, cap ? [h('span', { class: 'snode__f' }, headOf(cap, { size: 54, colors: state.club.colors }) || shirt(state.club.colors, 54), h('i', { class: 'armband' }, 'C')), h('strong', null, nickOf(cap)), h('span', null, 'Capitão')] : [icon('user-x', 40), h('strong', null, 'Sem capitão')]),
      h('p', { class: 'lock__t' }, chem && chem.text, low > 0 && ` ${low === 1 ? 'Um jogador está' : low + ' jogadores estão'} de cara fechada.`)),
    items.length > 0 && h('h3', { class: 'section-title' }, 'Recado do auxiliar'),
    items.length > 0 && reportList(ctx, shown, (it) => goTab(...alertTarget(it))),
    items.length > 4 && h('button', { type: 'button', class: 'btn btn--sm btn--ghost btn--block', dataset: { act: 'all-warnings' }, onClick: () => { everyWarning = !everyWarning; refresh(); } }, everyWarning ? 'Mostrar menos' : `Ver mais ${items.length - 4}`),
    has(ctx, 'playerSocial') && socialMap(ctx, refresh),
  ], [
    good.length > 0 && h('div', { class: 'card stack' }, head('heart-handshake', 'Duplas que mais combinam', '#2a9d6e'), good.slice(0, 4).map((r) => pairRow(ctx, r))),
    bad.length > 0 && h('div', { class: 'card stack' }, head('zap', 'Onde tem faísca', '#d8402f'), bad.slice(0, 4).map((r) => pairRow(ctx, r, true)),
      h('p', { class: 'muted small' }, 'Enquanto durar, o entrosamento dos dois quase não cresce. Abra a ficha de um deles e chame para fazer as pazes.')),
    groups.length > 0 && h('div', { class: 'card stack' }, head('users', groups.length > 1 ? 'Panelinhas' : 'Panelinha', '#d98a1c'),
      groups.map((g) => h('div', { class: 'clique' }, g.map((id) => { const p = sim.playerById(state, id); return h('button', { type: 'button', class: 'clique__p', onClick: () => openPlayer(ctx, id) }, moodFace(p.morale, 24), nickOf(p)); }))),
      h('p', { class: 'muted small' }, 'Jogam melhor juntos. Vender ou barrar um deles mexe com os outros.')),
    has(ctx, 'setCaptain') && h('div', { class: 'card stack' }, head('crown', 'Lideranças', '#d79a1e'),
      h('p', { class: 'small' }, leaders.length ? `Além do capitão, o grupo ouve ${leaders.map(nickOf).join(', ')}.` : cap && (cap.traits || []).includes('leader') ? `${nickOf(cap)} é o único líder do elenco.` : 'Falta um líder nato no elenco. Vale procurar um no mercado.'),
      h('button', { type: 'button', class: 'btn btn--sm btn--block', dataset: { act: 'captain' }, onClick: () => captainSheet(ctx) }, icon('crown', 17), cap ? 'Trocar o capitão' : 'Escolher o capitão')),
  ]);
}

// ---------- cartões para outras telas ----------
const PROFILE = { attacking: 'Ofensivo', defensive: 'Defensivo', balanced: 'Equilibrado', cautious: 'Cauteloso', bold: 'Ousado', pragmatic: 'Pragmático' };
const isObj = (x) => x && typeof x === 'object';
export function coachText(ctx, coach) {
  if (!coach) return null;
  if (!isObj(coach)) return { name: String(coach), profile: '' };
  const p = named(ctx.sim.COACH_PROFILES || ctx.sim.COACHES, coach.profile);
  return { name: coach.name || '', profile: coach.profileText || coach.profileName || (p && p.name) || PROFILE[coach.profile] || (isObj(coach.profile) ? coach.profile.name : coach.profile) || '', desc: (p && p.desc) || '' };
}
/** Jeito de jogar em etiquetas: aceita texto pronto ou o objeto de team.style. */
export function stylePills(ctx, style) {
  if (!style) return null;
  if (!isObj(style)) return h('span', { class: 'pill' }, icon('route', 13), TACTIC.style[2][style]?.[1] || style);
  const info = ask(ctx, 'tacticsInfo');
  return ['style', 'pressing', 'line', 'tempo'].filter((k) => style[k] && (k === 'style' || !['mid', 'normal'].includes(style[k])))
    .map((k) => h('span', { class: 'pill' }, icon(TACTIC[k][2][style[k]]?.[0] || 'route', 13), (k === 'style' ? '' : TACTIC[k][0].replace(' de defesa', '') + ' ') + (k === 'style' ? tacticLabel(k, style[k], info) : tacticLabel(k, style[k], info).toLowerCase())));
}
const opponentTeam = (ctx, r) => {
  if (isObj(r.opponent) && r.opponent.colors) return r.opponent;
  const nf = ctx.sim.nextFixture(ctx.state);
  return ctx.sim.teamById(ctx.state, isObj(r.opponent) ? r.opponent.id : r.opponent) || (nf && nf.opponent) || null;
};
const opponentName = (ctx, r) => { const t = opponentTeam(ctx, r); return t ? clubName(t) : String((isObj(r.opponent) ? r.opponent.name : r.opponent) || ''); };

/** Relatório do olheiro sobre o próximo adversário. */
export function scoutCard(ctx) {
  const r = ask(ctx, 'scoutReport');
  if (!r) return null;
  const t = opponentTeam(ctx, r);
  const coach = coachText(ctx, r.coach);
  const k = r.keyPlayer;
  const list = (items, good) => items && items.length > 0 && h('div', { class: ['swot', good ? 'swot--up' : 'swot--down'] },
    h('strong', null, icon(good ? 'shield-alert' : 'target', 15), good ? 'Cuidado com' : 'Dá para explorar'), h('ul', null, items.map((x) => h('li', null, x))));
  return h('div', { class: 'card stack scout' },
    head('binoculars', 'Relatório do olheiro', '#7b5cd6', [r.form && r.form.length > 0 && formDots(r.form), helpDot(ctx, 'tatica')]),
    h('div', { class: 'scout__h' }, t && clubBadge(t, 44),
      h('div', null, h('strong', null, opponentName(ctx, r)),
        coach && coach.name && h('span', { class: 'muted small' }, `Técnico ${coach.name}${coach.profile ? ', ' + String(coach.profile).toLowerCase() : ''}`))),
    h('div', { class: 'cluster' }, stylePills(ctx, r.style)),
    h('div', { class: 'swots' }, list(r.strengths, true), list(r.weaknesses, false)),
    k && h('div', { class: 'keyp' }, (t && rivalFace(t, k, { size: 40, badge: 'star' })) || h('span', { class: 'tile', style: { '--tile': '#d79a1e' } }, icon('star', 19)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, k.name, ' ', k.pos && posBadge(k.pos)), h('span', { class: 'row__sub' }, k.text))),
    r.suggestion && suggestion(ctx, r.suggestion, 'Aplicar', 'apply-scout'), signedBy(ask(ctx, 'staffFor', 'opponent'), { prefix: 'Relatório de ' }));
}

const TALK_LOOK = [
  [/^believe$/, 'trophy', '#d79a1e'], [/^respect$/, 'shield-check', '#3f7fc4'], [/^scold$/, 'megaphone', '#d2553d'], [/^encourage$/, 'hand-heart', '#2a9d6e'],
  [/calm|tranq|solt/i, 'feather', '#2f9e8f'], [/cobr|demand|brav|bronca|push|exig|critic/i, 'megaphone', '#d2553d'], [/elog|prais|confi|support|apoi/i, 'thumbs-up', '#2a9d6e'],
  [/motiv|raça|fire|inspir|garra|vibr/i, 'flame', '#e0662f'], [/promet|promis|chance/i, 'handshake', '#3f7fc4'], [/pacien|patien|wait/i, 'hourglass', '#8d63e6'],
  [/brig|paz|peace|mediat|medi|atrito/i, 'heart-handshake', '#c25db4'], [/foc|concent|focus|ajust|tatic/i, 'target', '#4a7dff'], [/rest|descan|folga/i, 'bed', '#8d63e6'],
];
/** [ícone, cor] do tom de uma fala. */
export function talkLook(o) { const [, ic, color] = TALK_LOOK.find(([re]) => re.test(o.id)) || TALK_LOOK.find(([re]) => re.test(o.label)) || [0, 'message-circle', '#66808f']; return [ic, color]; }
/** Opções de conversa em linhas tocáveis (conversa individual e preleção). */
export function talkRows(options, onPick) {
  return h('div', { class: 'talks' }, options.map((o) => {
    const [ic, color] = talkLook(o);
    return h('button', { type: 'button', class: 'talk', dataset: { talk: o.id }, onClick: () => onPick(o) },
      h('span', { class: 'tile', style: { '--tile': color } }, icon(ic, 19)), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, o.label), o.hint && h('span', { class: 'row__sub' }, o.hint)));
  }));
}
export const replyBubble = (r) => h('div', { class: 'bubble', role: 'status' }, h('p', null, r.text), effectPills(r.effects));

let speech = null;   // última preleção: { key, label, text, effects }
/** Preleção: moment 'pre' ou 'half'. Depois de falar mostra o resultado, e some ao tocar em "Entendido" (ou na partida seguinte). */
export function teamTalkCard(ctx, moment, open) {
  const { season } = ctx.state;
  const key = [season.number, season.round, moment].join('|');
  const title = moment === 'half' ? 'Conversa do intervalo' : 'Preleção';
  const options = ask(ctx, 'teamTalkOptions', moment);
  if (options && options.length) speech = null;   // ainda dá para falar: o que houver guardado é de outro jogo
  if (speech && speech.key === key) {
    if (speech.closed) return null;
    const card = h('div', { class: 'card stack' }, head('mic', title, '#d98a1c', h('span', { class: 'pill' }, speech.label)), replyBubble(speech),
      h('button', { type: 'button', class: 'btn btn--sm btn--block', dataset: { act: 'talk-ok' }, onClick: () => { speech.closed = true; card.remove(); } }, 'Entendido'));
    return card;
  }
  if (!options || !options.length) return null;
  const card = h('div', { class: 'card stack stack--s' }, head('mic', title, '#d98a1c', h('span', { class: 'muted small' }, 'uma fala só')),
    h('p', { class: 'small' }, moment === 'half' ? 'O grupo está sentado, esperando você. O tom vale o segundo tempo.' : 'O grupo espera a sua palavra antes de entrar em campo.'),
    h('div', { class: 'talks' }, h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'team-talk' }, onClick: () => openTeamTalk(ctx, moment, { open, onSaid: (r, o) => {
      speech = { key, label: o.label, text: r.text, effects: r.effects };
      // se a tela não se redesenha no commit (partida ao vivo), o próprio cartão mostra o resultado; se já se redesenhou sem saber, refaz
      const old = card.isConnected ? card : document.querySelector(`[data-speech="${moment}"]`);
      const fresh = old && teamTalkCard(ctx, moment, open);
      if (fresh) old.replaceWith(fresh); else ctx.commit();
    } }) }, icon('messages-square', 18), 'Falar com o time')));
  card.dataset.speech = moment;
  return card;
}

const GOAL = { acima: ['good', 'trending-up', 'Acima da meta'], 'na meta': ['info', 'check', 'Na meta'], abaixo: ['bad', 'trending-down', 'Abaixo da meta'] };
/** Meta da diretoria e confiança. */
export function objectiveCard(ctx) {
  const o = ask(ctx, 'objectives');
  if (!o) return null;
  const [kind, ic, label] = GOAL[o.status] || GOAL['na meta'];
  return h('div', { class: 'card stack' },
    head('flag', o.text, '#3f7fc4', [h('span', { class: ['pill', 'pill--' + kind] }, icon(ic, 13), label), helpDot(ctx, 'meta')]),
    h('div', { class: 'goal' },
      h('div', { class: 'goal__p' }, h('strong', { class: ['num', kind === 'bad' && 'is-bad', kind === 'good' && 'is-good'] }, o.position ? o.position + 'º' : '–'), h('span', null, `meta ${o.target}º`)),
      h('div', { class: 'goal__c' }, h('span', { class: 'stat__label' }, icon('landmark', 14), 'Confiança da diretoria', h('strong', { class: 'num' }, Math.round(o.confidence))), meter(o.confidence))),
    o.text2 && h('p', { class: 'muted small' }, o.text2));
}

/** Propostas de outros clubes por jogadores seus. */
export function offersCard(ctx) {
  const { sim, state } = ctx;
  if (!has(ctx, 'respondOffer')) return null;
  const list = (state.offers || []).map((o) => [o, sim.playerById(state, o.playerId)]).filter(([, p]) => p);
  if (!list.length) return null;
  const answer = async (o, p, yes) => {
    const text = `${o.fromName} paga ${moneyFull(o.price)}. O jogador sai agora e a venda não tem volta.`;
    const heard = await assistantGate(ctx, { kind: yes ? 'accept-bid' : 'refuse-bid', offerId: o.id }, { note: yes ? text : null });      // o auxiliar já perguntou: não repete
    if (!heard) return;
    if (yes && heard !== 'forced' && !(await confirmDialog({ title: `Vender ${nickOf(p)}?`, text, confirmLabel: 'Vender', danger: true }))) return;
    const r = run(ctx, 'respondOffer', o.id, yes);
    if (r) toast(r.text || (yes ? `${nickOf(p)} vendido por ${moneyFull(r.price ?? o.price)}` : `Proposta por ${nickOf(p)} recusada`), yes ? 'good' : 'info');
  };
  return h('div', { class: 'card stack' }, head('mail', list.length > 1 ? 'Propostas na mesa' : 'Proposta na mesa', '#d98a1c', h('span', { class: 'count' }, list.length)),
    list.map(([o, p]) => {
      const from = sim.teamById(state, o.fromTeamId);
      const left = o.expiresRound == null ? null : o.expiresRound - state.season.round;
      return h('div', { class: 'bid', dataset: { offer: o.id } },
        h('button', { type: 'button', class: 'bid__h', onClick: () => openPlayer(ctx, p.id) },
          from ? clubBadge(from, 34) : h('span', { class: 'tile' }, icon('briefcase', 19)),
          h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, nickOf(p), ' ', posBadge(p.pos)), h('span', { class: 'row__sub' }, o.fromName || (from && from.name))),
          h('span', { class: 'bid__v' }, h('strong', { class: 'num' }, money(o.price)), h('span', { class: ['small', p.value > o.price ? 'is-warn' : 'is-good'] }, `vale ${money(p.value)}`))),
        h('p', { class: 'small bid__t' }, icon(...bidMood(ctx, p)), h('span', null, bidText(ctx, p), left != null && h('span', { class: 'muted' }, left <= 0 ? ' Última rodada para responder.' : ` Vale por mais ${left} ${left === 1 ? 'rodada' : 'rodadas'}.`))),
        h('div', { class: 'grid-2' },
          h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'refuse' }, onClick: () => answer(o, p, false) }, icon('x', 17), 'Recusar'),
          h('button', { type: 'button', class: 'btn btn--sm btn--primary', dataset: { act: 'accept' }, onClick: () => answer(o, p, true) }, icon('check', 17), 'Aceitar')));
    }));
}
const wantsOut = (p) => (p.traits || []).includes('ambitious') || p.morale < 42;
const bidMood = (ctx, p) => ((p.traits || []).includes('loyal') ? ['anchor', 16] : wantsOut(p) ? ['rocket', 16] : ['meh', 16]);
function bidText(ctx, p) {
  const so = ask(ctx, 'playerSocial', p.id);
  const pals = so && (so.friends || []).map((f) => nickOf(ctx.sim.playerById(ctx.state, f.id))).filter(Boolean).slice(0, 2);
  const mine = (p.traits || []).includes('loyal') ? 'Ele é fiel ao clube e prefere ficar.' : wantsOut(p) ? 'Ele quer ir: recusar pode azedar o humor.' : 'Ele aceita o que você decidir.';
  return mine + (pals && pals.length ? ` ${pals.join(' e ')} ${pals.length > 1 ? 'vão' : 'vai'} sentir a saída.` : '');
}

