// Liga: classificação e rodadas.
import { h, icon, clubBadge, emptyState, openSheet, formDots, meter, ask } from '../kit.js';
import { segmented, redraw, clubName, SECTORS } from './squad.js';
import { tipFor } from './guide.js';
import { coachText, stylePills } from './gestao.js';
import { derbyMark } from './world.js';

let seg = 'table';
let round = null;   // null = acompanha a rodada atual
const penaltyText = (team, n) => `${clubName(team)} perdeu ${n} ${n === 1 ? 'ponto' : 'pontos'} por dívida.`;

/** Ficha do time: colocação, fase, força por setor e, se a simulação já tem, treinador e jeito de jogar. */
function teamSheet(ctx, id) {
  const { sim, state } = ctx;
  const t = sim.teamById(state, id);
  const r = sim.leagueTable(state).find((x) => x.teamId === id);
  const st = sim.teamStrength(state, id), mine = sim.teamStrength(state, sim.playerTeam(state).id);
  const form = sim.recentForm(state, id);
  const coach = coachText(ctx, t.coach);
  const nf = sim.nextFixture(state);
  const next = nf && nf.opponent.id === id;
  // do próximo adversário vale o que o olheiro viu, que pode ter erro
  const seen = (next && (ask(ctx, 'scoutReport') || {}).style) || t.style;
  openSheet({
    title: clubName(t),
    content: h('div', { class: 'stack' },
      h('div', { class: 'card card--tint thead' }, clubBadge(t, 58),
        h('div', null, h('strong', null, `${r.pos}º lugar, ${r.pts} ${r.pts === 1 ? 'ponto' : 'pontos'}`), h('span', { class: 'muted small' }, `${r.w} V, ${r.d} E, ${r.l} D. ${r.gf} gols feitos, ${r.ga} sofridos`),
          h('div', { class: 'cluster' }, form.length > 0 && formDots(form),
            t.favorite && h('span', { class: 'pill pill--warn' }, icon('flame', 13), 'Favorito'),
            t.crisis && h('span', { class: 'pill pill--bad' }, icon('triangle-alert', 13), 'Em crise'),
            next && h('span', { class: 'pill pill--info' }, icon('calendar-check', 13), 'Próximo adversário')))),
      r.penalty > 0 && h('p', { class: 'why' }, icon('triangle-alert', 17), penaltyText(t, r.penalty)),
      !t.isPlayer && (coach || seen) && h('div', { class: 'card stack' },
        coach && coach.name && h('div', { class: 'traitrow' }, h('span', { class: 'tile', style: { '--tile': '#7b5cd6' } }, icon('user-round', 19)),
          h('div', null, h('strong', null, `${coach.name}${coach.profile ? ', ' + String(coach.profile).toLowerCase() : ''}`), h('span', { class: 'muted small' }, coach.desc || 'Treinador'))),
        seen && h('div', { class: 'cluster' }, stylePills(ctx, seen))),
      h('div', { class: 'card stack' }, h('strong', null, t.isPlayer ? 'Força do time' : 'Força contra a sua'),
        h('div', { class: 'sectors' }, SECTORS.map(([k, label, ic]) => {
          const d = st[k] - mine[k];
          return h('div', { class: 'sector sector--vs' }, h('span', { class: 'sector__l' }, icon(ic, 15), label), meter(st[k], 99, 'club'), h('strong', { class: 'num' }, st[k]),
            !t.isPlayer && h('span', { class: ['num small', d > 0 ? 'is-bad' : d < 0 ? 'is-good' : 'muted'] }, d > 0 ? '+' + d : d < 0 ? '−' + -d : '='));
        })))),
  });
}

function tableView(ctx) {
  const { sim, state } = ctx;
  const rows = sim.leagueTable(state);
  // Zonas vêm da simulação: o tamanho da liga e as vagas mudam a cada divisão.
  const info = sim.divisionInfo ? sim.divisionInfo(state) : { teams: rows.length, promote: 2, relegate: state.season.division > 0 ? 1 : 0 };
  const top = state.season.division === sim.DIVISIONS.length - 1;   // na divisão de cima não há acesso: o 1º é campeão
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
          h('span', { class: 'trow__name', role: 'cell' }, h('button', { type: 'button', dataset: { team: t.id }, onClick: () => teamSheet(ctx, t.id) }, clubName(t), t.favorite ? h('i', { class: 'trow__k trow__k--fav', title: 'Favorito' }, icon('flame', 13), h('span', { class: 'sr' }, ', favorito')) : t.crisis && h('i', { class: 'trow__k trow__k--cri', title: 'Clube em crise' }, icon('triangle-alert', 13), h('span', { class: 'sr' }, ', em crise')))),
          cell(r.p), cell(r.w), cell(r.d), cell(r.l), cell(r.gd > 0 ? '+' + r.gd : r.gd < 0 ? '−' + -r.gd : '0'), cell(r.pts, 'trow__pts'));
      })),
    h('div', { class: 'cluster legend' },
      h('span', null, h('i', { class: 'up' }), top ? `Campeão da ${sim.DIVISIONS[state.season.division].name}` : 'Sobem de divisão'),
      info.relegate > 0 && h('span', null, h('i', { class: 'down' }), info.relegate > 1 ? 'Caem de divisão' : 'Cai de divisão'),
      state.teams.some((t) => t.favorite) && h('span', { class: 'trow__k--fav' }, icon('flame', 13), 'Favorito'),
      state.teams.some((t) => t.crisis) && h('span', { class: 'trow__k--cri' }, icon('triangle-alert', 13), 'Em crise')),
    rows.some((r) => r.penalty > 0) && h('p', { class: 'why' }, icon('triangle-alert', 17), rows.filter((r) => r.penalty > 0).map((r) => penaltyText(sim.teamById(state, r.teamId), r.penalty)).join(' ')),
    state.season.fixtures.length > 0 && h('div', { class: 'stack roomy' }, h('h3', { class: 'section-title' }, `Rodada ${Math.min(state.season.round, state.season.totalRounds - 1) + 1}`), gamesCard(ctx, Math.min(state.season.round, state.season.totalRounds - 1))),
  ];
}

/** Os jogos de uma rodada, com o seu em destaque. */
function gamesCard(ctx, n) {
  const { sim, state } = ctx, meId = sim.playerTeam(state).id;
  return h('div', { class: 'card card--flush' }, state.season.fixtures[n].map((f) => {
      const a = sim.teamById(state, f.homeId), b = sim.teamById(state, f.awayId);
      const mine = f.homeId === meId || f.awayId === meId;
      return h('div', { class: ['game', mine && 'game--me'] },
        h('span', { class: ['game__t', f.score && f.score[0] < f.score[1] && 'is-lost'] }, clubName(a)), clubBadge(a, 28),
        f.score ? h('strong', { class: 'game__s num', 'aria-label': `${f.score[0]} a ${f.score[1]}` }, h('b', null, f.score[0]), h('i', null, '×'), h('b', null, f.score[1])) : h('span', { class: 'game__s game__s--open' }, 'a jogar'),
        clubBadge(b, 28), h('span', { class: ['game__t', f.score && f.score[1] < f.score[0] && 'is-lost'] }, clubName(b)), derbyMark(ctx, f.homeId, f.awayId));
    }));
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
  return [
    h('div', { class: 'roundnav' }, nav(-1, 'chevron-left', 'Rodada anterior'),
      h('div', null, h('strong', null, `Rodada ${cur + 1}`), h('span', { class: ['pill', status[1]] }, status[0])),
      nav(1, 'chevron-right', 'Próxima rodada')),
    gamesCard(ctx, cur),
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
      redraw(body, tipFor(ctx, 'league'), seg === 'rounds' ? roundsView(ctx, update) : tableView(ctx));
    };
    update();
    return { update };
  },
};
