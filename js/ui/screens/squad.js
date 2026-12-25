// Elenco: escalação no campinho, lista de jogadores e treino.
import {
  h, s, icon, money, moneyFull, openSheet, confirmDialog, toast,
  ovrBadge, posBadge, meter, emptyState,
} from '../kit.js';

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

export const vital = (ic, label, value) => h('span', { class: 'vital', title: label },
  icon(ic, 13), meter(value), h('span', { class: 'vital__n num' }, Math.round(value)), h('span', { class: 'sr' }, label));

export const vitals = (p) => h('span', { class: 'vitals' }, vital('zap', 'Energia', p.energy), vital('smile', 'Moral', p.morale));

/** Barra de força por setor (0 a 99). */
function sectorBars(st) {
  return h('div', { class: 'sectors' }, SECTORS.map(([k, label, ic]) => h('div', { class: 'sector' },
    h('span', { class: 'sector__l' }, icon(ic, 15), label), meter(st[k], 99, 'club'), h('strong', { class: 'num' }, Math.round(st[k])))));
}

export function issuesCard(list, action) {
  return h('div', { class: 'card notice', role: 'alert' },
    h('span', { class: 'tile', style: { '--tile': 'var(--warn)' } }, icon('triangle-alert', 19)),
    h('div', { class: 'notice__t' }, h('strong', null, list.length > 1 ? 'Ajuste antes de jogar' : 'Falta um ajuste para jogar'),
      list.map((t) => h('span', null, t))),
    action);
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

// Outras telas pedem a aba com openSquadTab('list') antes de ctx.go('squad')
let seg = 'lineup';
export function openSquadTab(id) { seg = id; }
let sort = 'pos';

// ---------- campinho ----------
function slotsOf(sim, formation) {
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

function pitchArt() {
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

function token(ctx, slot, index, onPick) {
  const p = ctx.sim.playerById(ctx.state, ctx.state.lineup.starters[index]);
  const c = ctx.state.club.colors;
  const colors = slot.pos === 'GK' ? { primary: c.secondary, secondary: c.primary } : c;
  const place = { left: slot.x + '%', top: slot.y + '%' };
  if (!p) {
    return h('button', { type: 'button', class: 'tok tok--empty', style: place, dataset: { slot: index }, 'aria-label': `Vaga aberta: ${POS_NAME[slot.pos]}`, onClick: () => onPick(index, slot) },
      h('span', { class: 'tok__hole' }, icon('plus', 20)), h('span', { class: 'tok__name' }, 'Vaga'));
  }
  const sign = p.injuredWeeks > 0 ? ['bad', 'cross', 'lesionado'] : p.energy < 55 ? [p.energy < 35 ? 'bad' : 'warn', 'battery-low', 'cansado'] : null;
  return h('button', {
    type: 'button', class: ['tok', p.injuredWeeks > 0 && 'tok--out'], style: place, dataset: { slot: index },
    'aria-label': `${POS_NAME[slot.pos]}: ${nickOf(p)}, força ${p.ovr}, energia ${Math.round(p.energy)}${sign ? ', ' + sign[2] : ''}. Trocar`,
    onClick: () => onPick(index, slot),
  },
  h('span', { class: 'tok__shirt' }, shirt(colors, 42), ovrBadge(p.ovr), sign && h('span', { class: 'tok__sign tok__sign--' + sign[0] }, icon(sign[1], 13))),
  h('span', { class: 'tok__name' }, nickOf(p)),
  h('span', { class: 'tok__en' }, meter(p.energy)),
  p.pos !== slot.pos && h('span', { class: 'tok__off' }, 'improvisado'));
}

function slotSheet(ctx, index, slot) {
  const { sim, state } = ctx;
  const current = state.lineup.starters[index];
  const starters = new Set(state.lineup.starters);
  const all = sim.availablePlayers(state).slice().sort((a, b) => b.ovr - a.ovr);
  const cur = sim.playerById(state, current);
  let sheet;
  const line = (p) => h('button', {
    type: 'button', class: ['row row--tap', p.id === current && 'is-current'], dataset: { player: p.id },
    onClick: () => {
      if (p.id === current) { sheet.close(); return; }
      const r = sim.setStarter(ctx.state, index, p.id);
      if (!r.ok) { toast(r.reason, 'warn'); return; }
      sheet.close();
      ctx.commit();
    },
  },
  posBadge(p.pos),
  h('span', { class: 'row__main' },
    h('span', { class: 'row__title' }, nickOf(p),
      p.id === current ? h('span', { class: 'pill pill--good' }, 'Nesta vaga') : starters.has(p.id) && h('span', { class: 'pill' }, icon('arrow-left-right', 13), 'Troca de vaga')),
    vitals(p)),
  ovrBadge(p.ovr));
  const first = all.filter((p) => p.pos === slot.pos);
  const rest = all.filter((p) => p.pos !== slot.pos);
  sheet = openSheet({
    title: `Escolher ${POS_NAME[slot.pos].toLowerCase()}`,
    content: h('div', { class: 'stack' },
      cur && cur.injuredWeeks > 0 && h('p', { class: 'muted' }, `${nickOf(cur)} está fora por ${weeksText(cur.injuredWeeks)}.`),
      first.length ? h('div', { class: 'card card--flush' }, first.map(line)) : emptyState('user-x', 'Ninguém da posição', 'Escolha alguém improvisado ou procure no mercado.'),
      rest.length > 0 && h('h3', { class: 'section-title' }, 'Improvisar'),
      rest.length > 0 && h('div', { class: 'card card--flush' }, rest.map(line))),
  });
}

function lineupView(ctx) {
  const { sim, state } = ctx;
  const issues = sim.lineupIssues(state);
  const st = sim.teamStrength(state, sim.playerTeam(state).id);
  const auto = () => {
    const r = sim.autoLineup(ctx.state);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    ctx.commit();
    toast('Melhor time escalado', 'good');
  };
  const pick = (i, slot) => slotSheet(ctx, i, slot);
  return [
    issues.length > 0 && issuesCard(issues, h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'fix' }, onClick: auto }, 'Resolver')),
    h('div', { class: 'formbar' },
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Formação' }, Object.keys(sim.FORMATIONS).map((f) => h('button', {
        type: 'button', class: 'chip num', 'aria-pressed': String(f === state.lineup.formation), dataset: { formation: f },
        onClick: () => {
          if (f === ctx.state.lineup.formation) return;
          const r = sim.setFormation(ctx.state, f);
          if (r.ok) ctx.commit(); else toast(r.reason, 'warn');
        },
      }, f)))),
    h('div', { class: 'pitch' }, pitchArt(), slotsOf(sim, state.lineup.formation).map((slot, i) => token(ctx, slot, i, pick))),
    h('button', {
      type: 'button', class: 'btn btn--block', dataset: { act: 'auto' },
      onClick: auto,
    }, icon('wand-sparkles', 19), 'Melhor time'),
    h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Mentalidade')),
      mentalityControl(ctx)),
    h('div', { class: 'card stack' },
      h('div', { class: 'headline' }, h('strong', null, 'Força do time'), ovrBadge(st.ovr)),
      sectorBars(st)),
  ];
}

// ---------- lista ----------
function statusPills(state, p) {
  const out = [];
  if (p.injuredWeeks > 0) out.push(h('span', { class: 'pill pill--bad' }, icon('cross', 13), `Lesionado · ${p.injuredWeeks} sem`));
  if (state.lineup.starters.includes(p.id)) out.push(h('span', { class: 'pill pill--good' }, 'Titular'));
  if (p.youth) out.push(h('span', { class: 'pill pill--info' }, icon('sprout', 13), 'Base'));
  if (p.temp) out.push(h('span', { class: 'pill' }, icon('heart-handshake', 13), 'Comunidade'));
  return out;
}

function playerSheet(ctx, id) {
  const { sim, state } = ctx;
  const p = sim.playerById(state, id);
  if (!p) return;
  const pot = potential(p);
  const pills = statusPills(state, p);
  const stat = (ic, label, value) => h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon(ic, 14), label), h('strong', { class: 'stat__value' }, value));
  const sheet = openSheet({
    title: nickOf(p),
    content: h('div', { class: 'stack' },
      h('div', { class: 'card card--tint pcard' },
        shirt(state.club.colors, 74),
        h('div', { class: 'pcard__t' }, h('strong', null, p.name), h('span', { class: 'muted' }, `${POS_NAME[p.pos]}, ${years(p.age)}`), pills.length > 0 && h('div', { class: 'cluster' }, pills)),
        h('div', { class: 'pcard__ovr' }, ovrBadge(p.ovr), h('span', null, 'força'))),
      h('div', { class: 'card pot' }, h('div', null, h('span', { class: 'stat__label' }, 'Teto'), stars(p.pot)), h('div', { class: 'pot__t' }, potentialPill(p), h('span', { class: 'muted' }, pot.text))),
      h('div', { class: 'card stack' },
        [['zap', 'Energia', p.energy], ['smile', 'Moral', p.morale]].map(([ic, l, v]) => h('div', { class: 'sector' }, h('span', { class: 'sector__l' }, icon(ic, 15), l), meter(v), h('strong', { class: 'num' }, Math.round(v))))),
      h('div', { class: 'card grid-2' },
        stat('banknote', 'Salário por semana', money(p.wage)), stat('tag', 'Valor de mercado', money(p.value)),
        stat('shirt', 'Jogos na temporada', p.apps), stat('goal', 'Gols na temporada', p.goals))),
    actions: p.temp ? [] : [{
      label: 'Vender', kind: 'danger', icon: 'handshake',
      onClick: () => { sell(ctx, id, sheet); return false; },
    }],
  });
}

async function sell(ctx, id, sheet) {
  const { sim } = ctx;
  const p = sim.playerById(ctx.state, id);
  const price = sim.sellPrice ? sim.sellPrice(ctx.state, id) : p.value;
  const yes = await confirmDialog({
    title: `Vender ${nickOf(p)}?`,
    text: `O clube recebe ${moneyFull(price)}. O jogador sai do elenco agora e a venda não tem volta.`,
    confirmLabel: 'Vender', danger: true,
  });
  if (!yes) return;
  const r = sim.sellPlayer(ctx.state, id);
  if (!r.ok) { toast(r.reason, 'warn'); return; }
  sheet.close();
  ctx.commit();
  toast(`${nickOf(p)} vendido por ${moneyFull(r.price)}`, 'good');
}

const SORTS = [['pos', 'Posição'], ['ovr', 'Força'], ['age', 'Idade']];
function listView(ctx, refresh) {
  const { sim, state } = ctx;
  const cmp = {
    pos: (a, b) => POS_ORDER[a.pos] - POS_ORDER[b.pos] || b.ovr - a.ovr,
    ovr: (a, b) => b.ovr - a.ovr || a.age - b.age,
    age: (a, b) => a.age - b.age || b.ovr - a.ovr,
  }[sort];
  const list = state.squad.slice().sort(cmp);
  const { max } = sim.squadLimits(state);
  const wages = state.squad.reduce((t, p) => t + p.wage, 0);
  return [
    h('div', { class: 'headline' }, h('span', { class: 'muted' }, 'Ordenar por'),
      h('div', { class: 'chips' }, SORTS.map(([id, label]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(id === sort), dataset: { sort: id }, onClick: () => { sort = id; refresh(); } }, label)))),
    list.length ? h('div', { class: 'card card--flush' }, list.map((p) => {
      const pills = statusPills(state, p);
      return h('button', { type: 'button', class: 'row row--tap prow', dataset: { player: p.id }, onClick: () => playerSheet(ctx, p.id) },
        posBadge(p.pos),
        h('span', { class: 'row__main' },
          h('span', { class: 'row__title' }, nickOf(p), pills),
          h('span', { class: 'row__sub' }, p.nick ? `${p.name}, ${years(p.age)}` : years(p.age)),
          vitals(p)),
        ovrBadge(p.ovr));
    })) : emptyState('users', 'Elenco vazio', 'Contrate jogadores no Mercado.'),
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
  rest: ['bed', 'Descanso', 'Recupera energia; quase ninguém evolui.', '#8d63e6'],
};
function trainingView(ctx) {
  const { sim, state } = ctx;
  const works = ['pitch', 'gym'].map((id) => sim.buildingInfo(state, id));
  const avg = state.squad.length ? state.squad.reduce((t, p) => t + p.energy, 0) / state.squad.length : 0;
  return [
    h('div', { class: 'card stack' }, h('div', { class: 'sector' }, h('span', { class: 'sector__l' }, icon('zap', 15), 'Energia'), meter(avg), h('strong', { class: 'num' }, Math.round(avg))),
      h('span', { class: 'muted small' }, 'Média do elenco hoje')),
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
    h('h3', { class: 'section-title' }, 'Estrutura'),
    h('div', { class: 'card card--flush' }, works.map((b, i) => h('div', { class: 'row' },
      h('span', { class: 'tile', style: { '--tile': i ? '#e0662f' : '#2c9a55' } }, icon(i ? 'dumbbell' : 'land-plot', 19)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, b.name), h('span', { class: 'row__sub' }, b.effectText)),
      h('span', { class: 'lvl', 'aria-label': `Nível ${b.level} de ${b.maxLevel}` },
        b.buildWeeksLeft > 0 ? h('span', { class: 'pill pill--warn' }, icon('hammer', 13), `${b.buildWeeksLeft} sem`) : Array.from({ length: b.maxLevel }, (_, k) => h('i', { class: k < b.level ? 'on' : '' })))))),
    h('button', { type: 'button', class: 'btn btn--block', onClick: () => ctx.go('club') }, icon('hammer', 19), 'Ver obras'),
  ];
}

export default {
  id: 'squad', label: 'Elenco', icon: 'users', panel: 'full',
  mount(root, ctx) {
    const top = h('div');
    const body = h('div', { class: 'stack' });
    root.append(h('div', { class: 'scr stack' }, top, body));
    const update = () => {
      top.replaceChildren(segmented([['lineup', 'Escalação'], ['list', 'Elenco'], ['training', 'Treino']], seg, (id) => {
        seg = id;
        update();
        const sc = scrollerOf(root);
        if (sc) sc.scrollTop = 0;
      }, 'Seção do elenco'));
      const view = seg === 'list' ? listView(ctx, update) : seg === 'training' ? trainingView(ctx) : lineupView(ctx);
      redraw(body, view);
    };
    update();
    return { update };
  },
};
