// Mercado: jogadores à venda, comparação com o elenco e contratação.
import { signingScene } from './signing.js';
import { h, icon, duo, money, moneyFull, openSheet, toast, ovrBadge, posBadge, meter, emptyState, has, POS_LABEL } from '../kit.js';
import { POS_NAME, nickOf, years, potential, potentialPill, stars, shirt, segmented, redraw, openSquadTab } from './squad.js';
import { tipFor } from './guide.js';
import { freeFace } from '../portrait.js';
import { assistantGate } from './tutor.js';
import { rumorsCard } from './press.js';
import { offersCard, traitInfo, traitPills } from './gestao.js';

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

/** Posição carente: menos opções prontas para jogar do que vagas na formação, mais uma de reserva. */
function shortOf(ctx, pos) {
  const need = pos === 'GK' ? 1 : ctx.sim.FORMATIONS[ctx.state.lineup.formation][pos];
  return ctx.state.squad.filter((p) => !p.temp && p.pos === pos && p.injuredWeeks <= 0).length <= need;
}

/** Previsão de encaixe: vaga no time, entrosamento e com quem ele já combina de jeito. */
function fitCard(ctx, p) {
  if (!p.traits && !has(ctx, 'chemistry')) return null;
  const up = upgrade(ctx, p), short = shortOf(ctx, p.pos), where = POS_NAME[p.pos].toLowerCase();
  const line = (ic, color, title, text) => h('div', null, h('span', { class: 'tile tile--sm', style: { '--tile': color } }, icon(ic, 16)), h('span', null, h('strong', null, title), text && ' ' + text));
  return h('div', { class: 'card stack' }, h('strong', null, 'Como ele encaixa'),
    h('div', { class: 'fitlist' },
      short ? line('puzzle', '#2a9d6e', 'Posição carente.', `Falta ${where} para rodar o time.`)
        : up > 0 ? line('trending-up', '#2a9d6e', 'Chega para jogar.', `É ${up} ${up === 1 ? 'ponto' : 'pontos'} mais forte que o seu titular mais fraco na posição.`)
          : line('armchair', '#66808f', 'Vem para compor.', `Você já tem ${where} do nível dele ou melhor.`),
      has(ctx, 'chemistry') && line('link', '#d98a1c', 'Entrosamento começa do zero.', 'Precisa jogar e treinar junto para render tudo.'),
      (p.traits || []).map((id) => { const t = traitInfo(ctx, id); return line(t.icon, t.color, t.name + '.', t.desc); })));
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
  const sheet = openSheet({
    title: nickOf(p),
    content: duo([
      h('div', { class: 'card card--tint pcard' }, freeFace(p, { size: 74, mood: 'neutral' }) || shirt({ primary: '#8b9aa5', secondary: '#dfe7ec' }, 74),
        h('div', { class: 'pcard__t' }, h('strong', null, p.name), h('span', { class: 'muted' }, `${POS_NAME[p.pos]}, ${years(p.age)}`)),
        h('div', { class: 'pcard__ovr' }, ovrBadge(p.ovr), h('span', null, 'força'))),
      h('div', { class: 'card pot' }, h('div', null, h('span', { class: 'stat__label' }, 'Teto'), stars(p.pot)), h('div', { class: 'pot__t' }, potentialPill(p), h('span', { class: 'muted' }, potential(p).text))),
      h('div', { class: 'card stack' },
        h('strong', null, 'Comparado ao seu elenco'),
        mine.length ? [
          cmp(mine.length > 1 ? 'Seu melhor na posição' : 'Seu único na posição', mine[0]),
          cmp('À venda', p, true),
          mine.length > 1 && cmp('Seu pior na posição', mine[mine.length - 1]),
        ] : h('span', { class: 'muted' }, 'Você não tem ninguém nesta posição.'))], [
      fitCard(ctx, p),
      h('div', { class: 'card grid-2' }, stat('banknote', 'Salário por semana', money(p.wage)), stat('tag', 'Valor de mercado', money(p.value))),
      why && h('p', { class: 'why' }, icon('triangle-alert', 17), why)]),
    actions: [{
      label: `Contratar por ${money(l.price)}`, kind: 'primary', icon: 'pen-line', disabled: !!why,
      onClick: () => {
        assistantGate(ctx, { kind: 'buy', listingId: id }).then((go) => {
          if (!go) return;
          const r = ctx.sim.buyPlayer(ctx.state, id);
          if (!r.ok) { toast(r.reason, 'warn'); return; }
          sheet.close();
          ctx.commit();
          try { signingScene(ctx, r); } catch (err) { console.error(err); toast(`${nickOf(p)} assinou com o clube`, 'good'); }
        });
        return false;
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
        tipFor(ctx, 'market'), offersCard(ctx), rumorsCard(ctx),
        h('div', { class: 'card card--tint grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('wallet', 14), 'Caixa'), h('strong', { class: ['stat__value', state.club.money < 0 && 'is-bad'] }, money(state.club.money))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('user-plus', 14), 'Vagas no elenco'), h('strong', { class: ['stat__value', !room && 'is-warn'] }, room || 'Cheio'))),
        segmented([['all', 'Todos'], ...sim.POSITIONS.map((p) => [p, POS_LABEL[p]])], filter, (id) => { filter = id; update(); }, 'Filtrar por posição'),
        list.length ? h('div', { class: 'card card--flush rows-2 rows-2--far' }, list.map((l) => {
          const p = l.player;
          const up = upgrade(ctx, p);
          return h('button', { type: 'button', class: 'row row--tap offer', dataset: { listing: l.id }, onClick: () => offerSheet(ctx, l.id) },
            h('span', { class: 'prow__a' }, posBadge(p.pos), freeFace(p, { size: 40, mood: 'neutral' })),      // posição em cima, rosto embaixo, como na lista do elenco
            h('span', { class: 'row__main' },
              h('span', { class: 'row__title' }, nickOf(p)),
              h('span', { class: 'row__sub' }, `${years(p.age)}, salário ${money(p.wage)}`),
              h('span', { class: 'cluster' }, up > 0 && h('span', { class: 'pill pill--good' }, `Titular +${up}`), p.traits && shortOf(ctx, p.pos) && h('span', { class: 'pill pill--info' }, icon('puzzle', 13), 'Posição carente'), potentialPill(p), traitPills(ctx, p))),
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
