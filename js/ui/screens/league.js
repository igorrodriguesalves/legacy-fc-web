// Liga: classificação e rodadas.
import { h, icon, clubBadge, emptyState } from '../kit.js';
import { segmented, redraw, clubName } from './squad.js';

let seg = 'table';
let round = null;   // null = acompanha a rodada atual

function tableView(ctx) {
  const { sim, state } = ctx;
  const rows = sim.leagueTable(state);
  // Zonas vêm da simulação: o tamanho da liga e as vagas mudam a cada divisão.
  const info = sim.divisionInfo ? sim.divisionInfo(state) : { teams: rows.length, promote: 2, relegate: state.season.division > 0 ? 1 : 0 };
  const top = state.season.division === sim.DIVISIONS.length - 1;   // no Mundial o 1º é campeão do mundo
  const upTo = top ? 1 : info.promote;
  const downFrom = rows.length - info.relegate;                     // cai quem está abaixo desta posição
  const cell = (v, cls) => h('span', { class: ['num', cls], role: 'cell' }, v);
  const head = (short, full) => h('span', { role: 'columnheader', 'aria-label': full }, short);
  return [
    h('div', { class: 'card card--flush table', role: 'table', 'aria-label': 'Classificação' },
      h('div', { class: 'trow trow--head', role: 'row' }, head('', 'Posição'), head('', 'Escudo'), head('Time', 'Time'), head('J', 'Jogos'), head('V', 'Vitórias'), head('E', 'Empates'), head('D', 'Derrotas'), head('SG', 'Saldo de gols'), head('Pts', 'Pontos')),
      rows.map((r) => {
        const t = sim.teamById(state, r.teamId);
        const zone = r.pos <= upTo ? 'up' : info.relegate > 0 && r.pos > downFrom ? 'down' : '';
        return h('div', { class: ['trow', t.isPlayer && 'trow--me', zone && 'trow--' + zone], role: 'row', dataset: { pos: r.pos } },
          h('span', { class: 'trow__pos num', role: 'cell' }, r.pos),
          h('span', { role: 'cell' }, clubBadge(t, 24)),
          h('span', { class: 'trow__name', role: 'cell' }, clubName(t)),
          cell(r.p), cell(r.w), cell(r.d), cell(r.l), cell(r.gd > 0 ? '+' + r.gd : r.gd < 0 ? '−' + -r.gd : '0'), cell(r.pts, 'trow__pts'));
      })),
    h('div', { class: 'cluster legend' },
      h('span', null, h('i', { class: 'up' }), top ? 'Título mundial' : 'Sobem de divisão'),
      info.relegate > 0 && h('span', null, h('i', { class: 'down' }), 'Cai de divisão')),
  ];
}

function roundsView(ctx, refresh) {
  const { sim, state } = ctx;
  const { fixtures, totalRounds } = state.season;
  if (!fixtures.length) return [emptyState('calendar-x', 'Tabela ainda não saiu', 'Os jogos aparecem quando a temporada começar.')];
  const now = Math.min(state.season.round, totalRounds - 1);
  const cur = round == null ? now : Math.max(0, Math.min(totalRounds - 1, round));
  const go = (n) => { round = n === now ? null : n; refresh(); };
  const nav = (dir, ic, label) => h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': label, disabled: cur + dir < 0 || cur + dir >= totalRounds, dataset: { nav: dir }, onClick: () => go(cur + dir) }, icon(ic, 21));
  const status = cur < state.season.round ? ['Encerrada', ''] : cur === state.season.round ? ['Rodada atual', 'pill--info'] : ['A jogar', ''];
  const meId = sim.playerTeam(state).id;
  return [
    h('div', { class: 'roundnav' }, nav(-1, 'chevron-left', 'Rodada anterior'),
      h('div', null, h('strong', null, `Rodada ${cur + 1}`), h('span', { class: ['pill', status[1]] }, status[0])),
      nav(1, 'chevron-right', 'Próxima rodada')),
    h('div', { class: 'card card--flush' }, fixtures[cur].map((f) => {
      const a = sim.teamById(state, f.homeId), b = sim.teamById(state, f.awayId);
      const mine = f.homeId === meId || f.awayId === meId;
      return h('div', { class: ['game', mine && 'game--me'] },
        h('span', { class: ['game__t', f.score && f.score[0] < f.score[1] && 'is-lost'] }, clubName(a)), clubBadge(a, 28),
        f.score ? h('strong', { class: 'game__s num', 'aria-label': `${f.score[0]} a ${f.score[1]}` }, h('b', null, f.score[0]), h('i', null, '×'), h('b', null, f.score[1])) : h('span', { class: 'game__s game__s--open' }, 'a jogar'),
        clubBadge(b, 28), h('span', { class: ['game__t', f.score && f.score[1] < f.score[0] && 'is-lost'] }, clubName(b)));
    })),
    cur !== now && h('button', { type: 'button', class: 'btn btn--block', onClick: () => go(now) }, icon('calendar-check', 19), 'Ir para a rodada atual'),
  ];
}

export default {
  id: 'league', label: 'Liga', icon: 'trophy', panel: 'full',
  mount(root, ctx) {
    round = null;
    const top = h('div', { class: 'stack' });
    const body = h('div', { class: 'stack' });
    root.append(h('div', { class: 'scr stack' }, top, body));
    const update = () => {
      const { season } = ctx.state;
      top.replaceChildren(
        h('div', { class: 'card card--tint lhead' },
          h('span', { class: 'tile tile--lg', style: { '--tile': '#d79a1e' } }, icon('trophy', 26)),
          h('div', null, h('strong', null, ctx.sim.DIVISIONS[season.division].name), h('span', { class: 'muted' }, `Temporada ${season.number}`)),
          h('div', { class: 'lhead__r' }, h('strong', { class: 'num' }, `${season.round} de ${season.totalRounds}`), h('span', { class: 'muted' }, 'rodadas jogadas'))),
        segmented([['table', 'Tabela', 'list-ordered'], ['rounds', 'Rodadas', 'calendar-days']], seg, (id) => { seg = id; update(); }, 'Seção da liga'));
      redraw(body, seg === 'rounds' ? roundsView(ctx, update) : tableView(ctx));
    };
    update();
    return { update };
  },
};
