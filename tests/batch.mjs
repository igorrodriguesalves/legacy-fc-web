// Lote de balanceamento: node tests/batch.mjs [campanhas=200] [temporadas=12]
import * as sim from '../js/sim/index.js';
import { simulateScore } from '../js/sim/engine.js';
import { ticketDemand } from '../js/sim/economy.js';
import { BUILDINGS } from '../js/sim/buildings.js';
import { BALANCE } from '../js/sim/constants.js';
import { createRng } from '../js/sim/rng.js';

const runs = Number(process.argv[2] ?? 200);
const seasons = Number(process.argv[3] ?? 12);
const pct = (n, d) => `${((100 * n) / d).toFixed(1)}%`;
const avg = (list) => list.reduce((s, v) => s + v, 0) / (list.length || 1);
const median = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];

function equalTeams(diff) {
  const rng = createRng(`eq${diff}`);
  const n = 20000;
  const r = { h: 0, d: 0, a: 0, goals: 0 };
  for (let i = 0; i < n; i++) {
    const t = (x) => ({ atk: x, mid: x, def: x });
    const [h, a] = simulateScore(rng, t(50 + diff), t(50));
    r.goals += h + a;
    r[h > a ? 'h' : h < a ? 'a' : 'd'] += 1;
  }
  return `mandante ${diff >= 0 ? '+' : ''}${diff}: ${pct(r.h, n)} / ${pct(r.d, n)} / ${pct(r.a, n)}, ${(r.goals / n).toFixed(2)} gols`;
}

function manage(state, active) {
  if (state.pendingEvent) sim.resolveEvent(state, state.club.money < 0 ? 0 : 1);
  if (!active) return void sim.autoLineup(state);
  // No vermelho, vende o reserva mais caro.
  if (state.club.money < 0) {
    const bench = state.squad.filter((p) => !state.lineup.starters.includes(p.id)).sort((x, y) => y.wage - x.wage);
    for (const p of bench) if (state.club.money < 0) sim.sellPlayer(state, p.id);
  }
  const wages = state.squad.reduce((s, p) => s + p.wage, 0);
  const reserve = wages * 2;
  // Obras que dão renda, depois reforços, depois o resto.
  const build = (ids) => {
    for (const id of ids) {
      const info = sim.buildingInfo(state, id);
      if (info.canUpgrade.ok && state.club.money - info.next.cost >= reserve) sim.upgradeBuilding(state, id);
    }
  };
  build(['stadium', 'office', 'store']);
  const f = sim.FORMATIONS[state.lineup.formation];
  const need = { GK: 1, ...f };
  const candidates = state.market.listings
    .map((l) => {
      const same = state.squad.filter((p) => p.pos === l.player.pos).sort((a, b) => b.ovr - a.ovr);
      return { l, gain: l.player.ovr - (same[need[l.player.pos] - 1]?.ovr ?? 0), worst: same.at(-1), count: same.length };
    })
    .filter((c) => c.gain >= 2)
    .sort((a, b) => b.gain - a.gain);
  for (const { l, worst } of candidates) {
    if (state.club.money - l.price < reserve) continue;
    if (state.squad.length >= 22 && worst) sim.sellPlayer(state, worst.id);
    sim.buyPlayer(state, l.id);
  }
  build(['pitch', 'academy', 'gym', 'medical']);
  const price = sim.refPrice(state);
  sim.setTicketPrice(state, price);
  sim.autoLineup(state);
}

function campaign(seed, active) {
  const state = sim.newGame({ clubName: 'Lote FC', seed });
  const c = { positions: [], divisions: [], goals: [], events: [], nets: [], minMoney: 0, debtWeeks: 0, longestDebt: 0, firstUp: null, money: [], wdl: [0, 0, 0], levels: null, gap: [], injuries: 0, first: {}, demand: [], ovr: [], wageShare: [] };
  let debt = 0;
  for (let s = 0; s < seasons; s++) {
    const div = state.season.division;
    c.divisions.push(div);
    c.first[div] ??= s + 1;
    c.ovr.push([div, state.squad.reduce((n, p) => n + p.ovr, 0) / state.squad.length]);
    while (!state.season.over) {
      manage(state, active);
      const before = state.season.fixtures[state.season.round];
      const next = sim.nextFixture(state);
      if (next.isHome) c.demand.push([div, ticketDemand(state, next)]);
      const r = sim.quickSim(state);
      if (!r.ok) throw new Error(`travou: ${r.reason}`);
      for (const g of before) c.goals.push(g.score[0] + g.score[1]);
      const { income, expense } = r.report.week;
      c.wageShare.push([div, expense.wages, income.tickets, income.sponsor, income.store, expense.upkeep]);
      if (s === 0) c.nets.push(r.report.week.net + r.report.week.expense.construction + r.report.week.expense.signings - r.report.week.income.sales);
      debt = state.club.money < 0 ? debt + 1 : 0;
      c.longestDebt = Math.max(c.longestDebt, debt);
      c.minMoney = Math.min(c.minMoney, state.club.money);
      c.wdl['WDL'.indexOf(r.report.result)] += 1;
    }
    if (s === 0) c.levels = Object.values(state.buildings).map((b) => b.level).join('');
    const { summary } = state.season;
    c.positions.push(summary.position);
    c.money.push(state.club.money);
    if (summary.promoted && c.firstUp === null) c.firstUp = s + 1;
    sim.startNextSeason(state);
  }
  c.final = state.season.division;
  c.worldTitles = state.sim.worldTitles;
  c.buildings = Object.values(state.buildings).map((b) => b.level).join('');
  c.debtEnd = debt;
  return c;
}

console.log('Times iguais e força:');
for (const d of [0, 5, 10, 20, -10]) console.log('  ' + equalTeams(d));

for (const [label, active] of [['Gerente automático', true], ['Gerente passivo (só escala)', false]]) {
  const t0 = performance.now();
  const list = Array.from({ length: runs }, (_, i) => campaign(`b${i}`, active));
  console.log(`\n${label}: ${runs} campanhas x ${seasons} temporadas (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  console.log(`  gols por jogo: ${avg(list.map((c) => avg(c.goals))).toFixed(2)}`);
  console.log(`  posição média na 1ª temporada: ${avg(list.map((c) => c.positions[0])).toFixed(2)}`);
  const ups = [1, 2, 3].map((n) => pct(list.filter((c) => c.firstUp && c.firstUp <= n).length, runs));
  console.log(`  subiu da Várzea até a temporada 1/2/3: ${ups.join(' / ')}`);
  console.log(`  saldo semanal na 1ª temporada (sem obras e contratações): ${avg(list.flatMap((c) => c.nets)).toFixed(0)}`);
  for (let s = 0; s < seasons; s++) {
    const count = sim.DIVISIONS.map((_, d) => list.filter((c) => c.divisions[s] === d).length);
    console.log(`  T${String(s + 1).padStart(2)} divisão média ${avg(list.map((c) => c.divisions[s])).toFixed(2)} [${count.join(' ')}] posição ${avg(list.map((c) => c.positions[s])).toFixed(1)} caixa mediano ${median(list.map((c) => c.money[s]))}`);
  }
  const quantile = (l, q) => l.length ? l.slice().sort((a, b) => a - b)[Math.floor((l.length - 1) * q)] : 0;
  sim.DIVISIONS.forEach((d, i) => {
    const of = (key) => list.flatMap((c) => c[key].filter((x) => x[0] === i));
    const crowd = of('demand').map((x) => x[1]);
    if (!crowd.length) return;
    const w = of('wageShare');
    const first = list.map((c) => c.first[i]).filter(Boolean);
    const col = (k) => Math.round(avg(w.map((x) => x[k])));
    console.log(`  ${d.name}: chega em ${pct(first.length, runs)} (mediana T${median(first)}); procura p10/p50/p90 ${[0.1, 0.5, 0.9].map((q) => Math.round(quantile(crowd, q))).join('/')}; força do elenco ${avg(of('ovr').map((x) => x[1])).toFixed(0)}; por semana: bilheteria ${col(2)}, patrocínio ${col(3)}, loja ${col(4)}, salários -${col(1)}, manutenção -${col(5)}`);
  });
  console.log(`  campanhas com dívida: ${list.filter((c) => c.minMoney < 0).length}; maior sequência no vermelho: ${Math.max(...list.map((c) => c.longestDebt))} semanas; terminaram endividadas: ${list.filter((c) => c.debtEnd > 0).length}`);
  console.log(`  títulos mundiais: ${list.reduce((s, c) => s + c.worldTitles, 0)}; obras no fim da T1: ${list.slice(0, 6).map((c) => c.levels).join(' ')}; no fim: ${list.slice(0, 6).map((c) => c.buildings).join(' ')}`);
}

console.log('\nEstádio: rodadas para o nível se pagar na divisão em que é liberado e na seguinte (torcida natural, ingresso de referência)');
for (let level = 1; level <= 5; level++) {
  const { cost, capacity, upkeep, division } = BUILDINGS.stadium;
  const pay = [division[level], Math.min(5, division[level] + 1)].map((d) => {
    const demand = (BALANCE.fansTarget[d] * 0.88 * 0.55 + BALANCE.casual[d]) * 1.1;
    const week = (l) => (Math.min(capacity[l], demand) * BALANCE.refPrice[d]) / 2 - upkeep[l];
    return `${sim.DIVISIONS[d].name} ${Math.round(cost[level] / (week(level) - week(level - 1)))}`;
  });
  console.log(`  nível ${level}: ${pay.join(', ')}`);
}

console.log('\nIngresso (estádio nível 2 na Várzea, 1ª rodada): preço → público, renda');
for (const price of [2, 5, 8, 10, 12, 15, 20, 30, 40]) {
  const state = sim.newGame({ seed: 'preco' });
  state.buildings.stadium.level = 2;
  sim.setTicketPrice(state, price);
  const { income } = sim.weeklyForecast(state);
  console.log(`  R$ ${price}: ${Math.round(income.tickets / price)} pessoas, R$ ${income.tickets}`);
}
