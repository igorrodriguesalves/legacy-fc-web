// Finanças: caixa, previsão da semana, receita por fonte, histórico em linha e a última semana detalhada.
// Com a simulação comercial (contrato v1.3), a folha ganha os segmentos Patrocínios, Sócios e Negócios.
import { h, s, icon, money, moneyFull, signed, openSheet, emptyState, weekLines, ask } from '../kit.js';
import { tipFor } from './guide.js';
import { readySegments, segmentView, pendingOffers, creditCard } from './commercial.js';

const INCOME = {
  tickets: ['ticket', 'Bilheteria'], sponsor: ['handshake', 'Patrocínio'], members: ['id-card', 'Sócios'], ventures: ['store', 'Negócios'], store: ['shirt', 'Loja'],
  prize: ['award', 'Premiação'], tv: ['tv', 'Cota de TV'], sales: ['arrow-left-right', 'Venda de jogadores'], extras: ['sparkles', 'Receitas avulsas'],
};
const EXPENSE = {
  wages: ['users', 'Salários'], upkeep: ['wrench', 'Manutenção'], construction: ['hammer', 'Obras'], signings: ['user-plus', 'Contratações'], fines: ['gavel', 'Multas'], misc: ['receipt', 'Despesas avulsas'],
};

const signedFull = (n) => (n > 0 ? '+' : '') + moneyFull(n);

const numbers = (data) => Object.entries(data || {}).filter(([, v]) => Number.isFinite(v) && v);
/** Rótulo de cada chave; o que a interface ainda não conhece entra como "outras". */
const labelOf = (map, key, other) => map[key] || ['circle-dollar-sign', other];

function lines(week) {
  const all = weekLines(week, INCOME, EXPENSE), max = Math.max(1, ...all.map((l) => Math.abs(l.value)));
  return h('div', { class: 'money-lines' }, all.length ? all.map((l) => h('div', { class: ['money-line', l.value > 0 ? 'money-line--in' : 'money-line--out'] },
    icon(l.icon, 18), h('span', { class: 'money-line__label' }, l.label),
    h('strong', { class: 'num' }, signedFull(l.value)),
    h('i', { style: { width: Math.max(2, (Math.abs(l.value) / max) * 100) + '%' } }))) : h('p', { class: 'muted' }, 'Nenhum movimento.'));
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

// Cor fixa por fonte (paleta validada para fundo escuro); a ordem não muda quando uma fonte some.
const SOURCE = { tickets: '#338ced', sponsor: '#e76624', members: '#00a888', ventures: '#d28e05', store: '#e24d8b', prize: '#0aac23', sales: '#9887ef' };
const COMMERCIAL = ['sponsor', 'members', 'ventures', 'store'];

/** De onde vem o dinheiro: média das últimas semanas ou, sem histórico, a previsão. */
function mixCard(history, forecast) {
  const weeks = history.slice(0, 6);
  const total = {};
  for (const w of weeks.length ? weeks : [forecast]) for (const [k, v] of numbers(w.income)) if (v > 0) { const key = SOURCE[k] ? k : 'other'; total[key] = (total[key] || 0) + v; }
  const parts = [...Object.keys(SOURCE), 'other'].filter((k) => total[k]).map((k) => ({ k, v: total[k] / (weeks.length || 1), color: SOURCE[k] || '#8b9aa5', label: labelOf(INCOME, k, 'Outras receitas') }));
  const all = parts.reduce((n, p) => n + p.v, 0);
  if (!all) return null;
  const pct = (v) => Math.round((v / all) * 100);
  const com = pct(parts.filter((p) => COMMERCIAL.includes(p.k)).reduce((n, p) => n + p.v, 0));
  const box = h('div', { class: 'cm-mix' });
  const mark = (k) => { box.classList.toggle('has-on', !!k); for (const el of box.querySelectorAll('[data-src]')) el.classList.toggle('on', el.dataset.src === k); };
  let kept = null;
  const on = (k) => ({ onPointerenter: (e) => e.pointerType === 'mouse' && mark(k), onPointerleave: (e) => e.pointerType === 'mouse' && mark(kept), onClick: () => { kept = kept === k ? null : k; mark(kept); } });
  box.append(
    h('div', { class: 'cm-mix__bar', 'aria-hidden': 'true' }, parts.map((p) => h('i', { dataset: { src: p.k }, title: `${p.label[1]}: ${moneyFull(p.v)} (${pct(p.v)}%)`, style: { flexGrow: p.v / all, background: p.color }, ...on(p.k) }))),
    h('div', { class: 'cm-mix__list' }, parts.map((p) => h('button', { type: 'button', dataset: { src: p.k }, ...on(p.k) },
      h('i', { style: { background: p.color } }), icon(p.label[0], 16), h('span', null, p.label[1]), h('strong', { class: 'num' }, money(p.v)), h('span', { class: 'num cm-mix__pct' }, pct(p.v) + '%')))));
  return h('section', { class: 'card' },
    h('p', { class: 'chart__caption' }, h('strong', { class: 'num' }, moneyFull(all)), h('span', { class: 'muted' }, weeks.length > 1 ? `média de ${weeks.length} semanas` : weeks.length ? 'na última semana' : 'previsto para a semana')),
    box, com > 0 && h('p', { class: 'cm-mix__note row__sub' }, icon('handshake', 15), `${com}% vem do comercial: patrocínio, sócios, negócios e loja.`));
}

function summaryView(ctx) {
  const { club, finance } = ctx.state;
  const f = ctx.sim.weeklyForecast(ctx.state);
  const history = finance.history;
  const after = club.money + f.net;
  const debt = club.money < 0 ? ask(ctx, 'debtInfo') : null;
  const embargo = debt?.steps.find((step) => step.id === 'embargo' && step.reached);
  const title = (t) => h('h3', { class: 'section-title' }, t);
  const mix = readySegments(ctx).length > 1 && mixCard(history, f);   // sem a simulação comercial, a folha fica como era
  const cash = [
    h('section', { class: 'cash' },
      h('strong', { class: ['cash__value num', club.money < 0 && 'is-bad'] }, moneyFull(club.money)),
      h('p', { class: 'muted' }, club.money < 0 ? debt?.text || 'O clube está devendo.' : `Previsão para depois da próxima semana: ${moneyFull(after)}`)),
    embargo && h('p', { class: 'why' }, icon('triangle-alert', 17), h('span', null, h('strong', null, embargo.label + '. '), embargo.text)),
    h('div', { class: 'grid-2' },
      h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon('users', 15), 'Folha salarial'), h('strong', { class: 'stat__value' }, money(f.expense.wages)), h('span', { class: 'row__sub' }, 'por semana')),
      h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon(f.net < 0 ? 'trending-down' : 'trending-up', 15), 'Saldo previsto'), h('strong', { class: ['stat__value', f.net < 0 ? 'is-bad' : 'is-good'] }, signed(f.net)), h('span', { class: 'row__sub' }, 'na próxima semana'))),
  ];
  return h('div', { class: 'com-cols' },
    h('div', { class: 'stack' }, cash, creditCard(ctx), mix && [title('De onde vem o dinheiro'), mix]),
    h('div', { class: 'stack' },
      title('Próxima semana'),
      h('section', { class: 'card' }, lines(f), net('Saldo previsto', f.net)),
      title('Caixa nas últimas semanas'),
      history.length ? chart(history) : h('section', { class: 'card' }, emptyState('chart-line', 'O gráfico começa na primeira rodada', 'Jogue uma partida para fechar a semana e ver o caixa andar.')),
      history.length ? [title(`Última semana, rodada ${history[0].round}`),
        h('section', { class: 'card' }, lines(history[0]), net('Resultado', history[0].net))] : null));
}

/** Abre a folha. segment: 'resumo' | 'patrocinios' | 'socios' | 'negocios'; o que ainda não existe na simulação cai no resumo. */
export function openFinance(ctx, segment = 'resumo') {
  const segs = readySegments(ctx);
  const sheet = openSheet({ title: 'Finanças', content: null });
  let current = segs.some((g) => g.id === segment) ? segment : 'resumo';
  const scroll = {};
  const hub = { ctx, sheet, ui: {}, refresh };
  const bar = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Partes das finanças' });

  function drawBar() {
    const wait = pendingOffers(ctx);
    bar.replaceChildren(...segs.map((g) => h('button', { type: 'button', 'aria-pressed': String(g.id === current), dataset: { seg: g.id }, onClick: () => show(g.id) },
      icon(g.icon, 16), h('span', null, g.label), g.id === 'patrocinios' && wait > 0 && h('b', { class: 'cm-segdot', 'aria-label': `${wait} esperando resposta` }, wait))));
  }
  function drawBody() {
    try { sheet.setContent(tipFor(ctx, current), current === 'resumo' ? summaryView(ctx) : segmentView(current, hub)); } catch (err) {
      console.error(err);
      sheet.setContent(emptyState('triangle-alert', 'Esta parte não abriu', 'Tente de novo depois da próxima rodada.'));
    }
  }
  /** Redesenha no mesmo lugar: segmento, rolagem e foco ficam onde estavam. */
  function refresh() {
    const top = sheet.body.scrollTop;
    const key = document.activeElement && sheet.el.contains(document.activeElement) && document.activeElement.dataset.k;
    drawBar(); drawBody();
    sheet.body.scrollTop = top;
    const again = key && sheet.body.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (again && !again.disabled) again.focus({ preventScroll: true });
  }
  function show(id) {
    if (id === current) { sheet.body.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    scroll[current] = sheet.body.scrollTop;
    current = id;
    drawBar(); drawBody();
    sheet.body.scrollTop = scroll[id] || 0;
    bar.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }
  if (segs.length > 1) {
    sheet.el.classList.add('sheet--com');
    sheet.el.insertBefore(h('div', { class: 'com-seg' }, bar), sheet.body);
  }
  drawBar(); drawBody();
  return sheet;
}
