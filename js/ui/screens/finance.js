// Finanças: caixa, previsão da semana, histórico em linha e a última semana detalhada.
import { h, s, icon, money, moneyFull, signed, openSheet, emptyState } from '../kit.js';

const INCOME = {
  tickets: ['ticket', 'Bilheteria'], sponsor: ['handshake', 'Patrocínio'], store: ['shirt', 'Loja'],
  prize: ['award', 'Premiação'], sales: ['arrow-left-right', 'Venda de jogadores'],
};
const EXPENSE = {
  wages: ['users', 'Salários'], upkeep: ['wrench', 'Manutenção'], construction: ['hammer', 'Obras'], signings: ['user-plus', 'Contratações'],
};

const signedFull = (n) => (n > 0 ? '+' : '') + moneyFull(n);

function lines(week) {
  const max = Math.max(1, ...Object.values(week.income), ...Object.values(week.expense));
  const block = (map, data, sign) => Object.entries(map).filter(([k]) => data[k]).map(([k, [ic, label]]) =>
    h('div', { class: ['money-line', sign > 0 ? 'money-line--in' : 'money-line--out'] },
      icon(ic, 18), h('span', { class: 'money-line__label' }, label),
      h('strong', { class: 'num' }, signedFull(sign * data[k])),
      h('i', { style: { width: Math.max(2, (data[k] / max) * 100) + '%' } })));
  const all = [...block(INCOME, week.income, 1), ...block(EXPENSE, week.expense, -1)];
  return h('div', { class: 'money-lines' }, all.length ? all : h('p', { class: 'muted' }, 'Nenhum movimento.'));
}
function net(label, n) {
  return h('div', { class: 'money-net' }, h('span', null, label), h('strong', { class: ['num', n < 0 ? 'is-bad' : 'is-good'] }, signedFull(n)));
}

/** Marcas "redondas" que cobrem o intervalo. */
function ticks(min, max) {
  const raw = (max - min) / 3 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw);
  const out = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.999; v += step) out.push(Math.round(v));
  return out;
}

function chart(history) {
  const data = history.slice(0, 20).reverse();
  const W = 326, H = 168, L = 58, R = 12, T = 14, B = 24;
  const vals = data.map((d) => d.balance);
  const tk = ticks(Math.min(...vals), Math.max(...vals, Math.min(...vals) + 1));
  const lo = tk[0], hi = tk[tk.length - 1];
  const x = (i) => (data.length === 1 ? (L + W - R) / 2 : L + (i / (data.length - 1)) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const pts = data.map((d, i) => [x(i), y(d.balance)]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const base = y(Math.max(lo, Math.min(hi, 0)));
  const last = data.length - 1;
  const caption = h('p', { class: 'chart__caption', 'aria-live': 'polite' });
  const cursor = s('path', { class: 'chart__cursor' });
  const dot = s('circle', { r: 5.5, class: 'chart__dot' });
  const name = (d) => `Temporada ${d.season}, rodada ${d.round}`;
  const pick = (i) => {
    const d = data[i];
    dot.setAttribute('cx', pts[i][0]); dot.setAttribute('cy', pts[i][1]);
    cursor.setAttribute('d', i === last ? '' : `M${pts[i][0]} ${T}V${H - B}`);
    caption.replaceChildren(h('strong', { class: 'num' }, moneyFull(d.balance)), h('span', { class: 'muted' }, name(d)));
  };
  const xl = data.length > 2 ? [0, Math.floor(last / 2), last] : data.map((_, i) => i);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Caixa de ${moneyFull(vals[0])} a ${moneyFull(vals[last])} em ${data.length} semanas` },
    s('defs', null, s('linearGradient', { id: 'cash-fill', x1: 0, y1: 0, x2: 0, y2: 1 },
      s('stop', { offset: 0, 'stop-color': 'var(--club-ink)', 'stop-opacity': 0.42 }), s('stop', { offset: 1, 'stop-color': 'var(--club-ink)', 'stop-opacity': 0.03 }))),
    tk.map((v) => [s('path', { d: `M${L} ${y(v).toFixed(1)}H${W - R}`, class: v === 0 ? 'chart__zero' : 'chart__grid' }), s('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, money(v).replace('R$\u00a0', ''))]),
    xl.map((i) => s('text', { x: x(i), y: H - 5, 'text-anchor': data.length === 1 ? 'middle' : i === 0 ? 'start' : i === last ? 'end' : 'middle' }, 'Rod. ' + data[i].round)),
    data.length > 1 && s('path', { d: `${path}L${pts[last][0]} ${base}L${pts[0][0]} ${base}Z`, fill: 'url(#cash-fill)' }),
    data.length > 1 && s('path', { d: path, class: 'chart__line' }), cursor, dot);
  const seek = (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(pts[best][0] - px)) best = i; });
    pick(best);
  };
  svg.addEventListener('pointerdown', seek);
  svg.addEventListener('pointermove', seek);
  svg.addEventListener('pointerleave', () => pick(last));
  pick(last);
  return h('div', { class: 'card' }, caption, svg);
}

export function openFinance(ctx) {
  const { club, finance } = ctx.state;
  const f = ctx.sim.weeklyForecast(ctx.state);
  const history = finance.history;
  const after = club.money + f.net;
  return openSheet({
    title: 'Finanças',
    content: h('div', { class: 'stack' },
      h('section', { class: 'cash' },
        h('strong', { class: ['cash__value num', club.money < 0 && 'is-bad'] }, moneyFull(club.money)),
        h('p', { class: 'muted' }, club.money < 0 ? 'O clube está devendo.' : `Previsão para depois da próxima semana: ${moneyFull(after)}`)),
      h('div', { class: 'grid-2' },
        h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon('users', 15), 'Folha salarial'), h('strong', { class: 'stat__value' }, money(f.expense.wages)), h('span', { class: 'row__sub' }, 'por semana')),
        h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon(f.net < 0 ? 'trending-down' : 'trending-up', 15), 'Saldo previsto'), h('strong', { class: ['stat__value', f.net < 0 ? 'is-bad' : 'is-good'] }, signed(f.net)), h('span', { class: 'row__sub' }, 'na próxima semana'))),
      h('h3', { class: 'section-title' }, 'Próxima semana'),
      h('section', { class: 'card' }, lines(f), net('Saldo previsto', f.net)),
      h('h3', { class: 'section-title' }, 'Caixa nas últimas semanas'),
      history.length ? chart(history) : h('section', { class: 'card' }, emptyState('chart-line', 'O gráfico começa na primeira rodada', 'Jogue uma partida para fechar a semana e ver o caixa andar.')),
      history.length ? [h('h3', { class: 'section-title' }, `Última semana, rodada ${history[0].round}`),
        h('section', { class: 'card' }, lines(history[0]), net('Resultado', history[0].net))] : null),
  });
}
