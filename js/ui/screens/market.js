// Mercado: jogadores à venda, comparação com o elenco e contratação.
import { h, icon, money, moneyFull, openSheet, toast, ovrBadge, posBadge, meter, emptyState, POS_LABEL } from '../kit.js';
import { POS_NAME, nickOf, years, potential, potentialPill, stars, shirt, segmented, redraw, openSquadTab } from './squad.js';

let filter = 'all';

/** Titular mais fraco da mesma posição, ou null se não houver. */
function weakestStarter(ctx, pos) {
  return ctx.state.lineup.starters.map((id) => ctx.sim.playerById(ctx.state, id)).filter((p) => p && p.pos === pos)
    .sort((a, b) => a.ovr - b.ovr)[0] || null;
}
const squadSize = (state) => state.squad.filter((p) => !p.temp).length;   // garoto da comunidade não ocupa vaga
const upgrade = (ctx, p) => { const w = weakestStarter(ctx, p.pos); return w ? p.ovr - w.ovr : 0; };

function blocked(ctx, l) {
  const { sim, state } = ctx;
  if (squadSize(state) >= sim.squadLimits(state).max) return 'Elenco cheio. Venda alguém para abrir vaga.';
  if (state.club.money < l.price) return `Faltam ${moneyFull(l.price - state.club.money)} no caixa.`;
  return '';
}

function offerSheet(ctx, id) {
  const { state } = ctx;
  const l = state.market.listings.find((x) => x.id === id);
  if (!l) return;
  const p = l.player;
  const mine = state.squad.filter((x) => x.pos === p.pos).sort((a, b) => b.ovr - a.ovr);
  const why = blocked(ctx, l);
  const cmp = (label, q, isNew) => h('div', { class: ['cmp', isNew && 'cmp--new'] },
    h('span', { class: 'cmp__l' }, h('strong', null, nickOf(q)), h('span', { class: 'muted' }, label)),
    meter(q.ovr, 99, isNew ? 'club' : 'info'), ovrBadge(q.ovr));
  const stat = (ic, label, value) => h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon(ic, 14), label), h('strong', { class: 'stat__value' }, value));
  openSheet({
    title: nickOf(p),
    content: h('div', { class: 'stack' },
      h('div', { class: 'card card--tint pcard' }, shirt({ primary: '#8b9aa5', secondary: '#dfe7ec' }, 74),
        h('div', { class: 'pcard__t' }, h('strong', null, p.name), h('span', { class: 'muted' }, `${POS_NAME[p.pos]}, ${years(p.age)}`)),
        h('div', { class: 'pcard__ovr' }, ovrBadge(p.ovr), h('span', null, 'força'))),
      h('div', { class: 'card pot' }, h('div', null, h('span', { class: 'stat__label' }, 'Teto'), stars(p.pot)), h('div', { class: 'pot__t' }, potentialPill(p), h('span', { class: 'muted' }, potential(p).text))),
      h('div', { class: 'card stack' },
        h('strong', null, 'Comparado ao seu elenco'),
        mine.length ? [
          cmp(mine.length > 1 ? 'Seu melhor na posição' : 'Seu único na posição', mine[0]),
          cmp('À venda', p, true),
          mine.length > 1 && cmp('Seu pior na posição', mine[mine.length - 1]),
        ] : h('span', { class: 'muted' }, 'Você não tem ninguém nesta posição.')),
      h('div', { class: 'card grid-2' }, stat('banknote', 'Salário por semana', money(p.wage)), stat('tag', 'Valor de mercado', money(p.value))),
      why && h('p', { class: 'why' }, icon('triangle-alert', 17), why)),
    actions: [{
      label: `Contratar por ${money(l.price)}`, kind: 'primary', icon: 'pen-line', disabled: !!why,
      onClick: () => {
        const r = ctx.sim.buyPlayer(ctx.state, id);
        if (!r.ok) { toast(r.reason, 'warn'); return false; }
        ctx.commit();
        toast(`${nickOf(p)} assinou com o clube`, 'good');
      },
    }],
  });
}

export default {
  id: 'market', label: 'Mercado', icon: 'arrow-left-right', panel: 'full',
  mount(root, ctx) {
    const body = h('div', { class: 'scr stack' });
    root.append(body);
    const update = () => {
      const { sim, state } = ctx;
      const room = Math.max(0, sim.squadLimits(state).max - squadSize(state));
      const all = state.market.listings;
      const list = all.filter((l) => filter === 'all' || l.player.pos === filter);
      redraw(body,
        h('div', { class: 'card card--tint grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('wallet', 14), 'Caixa'), h('strong', { class: ['stat__value', state.club.money < 0 && 'is-bad'] }, money(state.club.money))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('user-plus', 14), 'Vagas no elenco'), h('strong', { class: ['stat__value', !room && 'is-warn'] }, room || 'Cheio'))),
        segmented([['all', 'Todos'], ...sim.POSITIONS.map((p) => [p, POS_LABEL[p]])], filter, (id) => { filter = id; update(); }, 'Filtrar por posição'),
        list.length ? h('div', { class: 'card card--flush' }, list.map((l) => {
          const p = l.player;
          const up = upgrade(ctx, p);
          return h('button', { type: 'button', class: 'row row--tap offer', dataset: { listing: l.id }, onClick: () => offerSheet(ctx, l.id) },
            posBadge(p.pos),
            h('span', { class: 'row__main' },
              h('span', { class: 'row__title' }, nickOf(p)),
              h('span', { class: 'row__sub' }, `${years(p.age)}, salário ${money(p.wage)}`),
              h('span', { class: 'cluster' }, up > 0 && h('span', { class: 'pill pill--good' }, `Titular +${up}`), potentialPill(p))),
            h('span', { class: 'offer__r' }, ovrBadge(p.ovr), h('strong', { class: ['num', l.price > state.club.money && 'is-bad'] }, money(l.price))));
        })) : h('div', { class: 'card' }, all.length
          ? emptyState('search-x', 'Ninguém nesta posição', 'Veja as outras posições ou volte depois da rodada.')
          : emptyState('store', 'Mercado parado', 'Nenhum jogador à venda agora. A lista muda com as rodadas.')),
        h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'sell' }, onClick: () => { openSquadTab('list'); ctx.go('squad'); } }, icon('handshake', 19), 'Vender alguém do elenco'));
    };
    update();
    return { update };
  },
};
