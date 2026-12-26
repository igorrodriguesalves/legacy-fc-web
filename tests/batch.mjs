// Lote de balanceamento: node tests/batch.mjs [campanhas=40] [temporadas=15] [perfis=todos] [laboratório=0]
// Perfis em tests/managers.mjs; os "ded. sem …" medem quanto cada fonte vale. Com perfis=fontes, roda só esses.
// Laboratório: temporadas avulsas numa liga do tamanho do elenco, sem mercado (isola gestão de dinheiro).
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import * as sim from '../js/sim/index.js';
import { simulateScore } from '../js/sim/engine.js';
import { ticketDemand } from '../js/sim/economy.js';
import { BUILDINGS } from '../js/sim/buildings.js';
import { BALANCE } from '../js/sim/constants.js';
import { createRng } from '../js/sim/rng.js';
import { MANAGERS } from './managers.mjs';

const runs = Number(process.argv[2] ?? 40);
const seasons = Number(process.argv[3] ?? 15);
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

const MAIN = ['parado', 'básico', 'dedicado', 'apelão'];
const SOURCES = Object.keys(MANAGERS).filter((k) => k.startsWith('ded.'));
const EXTREMES = Object.keys(MANAGERS).filter((k) => !MAIN.includes(k) && !SOURCES.includes(k));   // onze fixos, rodízio total, manias
const asked = process.argv[4] ?? 'principais';
const profiles = asked === 'principais' ? MAIN : asked === 'fontes' ? ['básico', 'dedicado', ...SOURCES] : asked === 'extremos' ? ['dedicado', ...EXTREMES] : asked === 'todos' ? [...MAIN, ...SOURCES] : asked.split(',');
const labRuns = Number(process.argv[5] ?? 0);

// Divide as sementes entre os núcleos.
async function spread(profile, count, lab) {
  const cores = Math.max(1, Math.min(8, os.cpus().length));
  const parts = await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((resolve, reject) => {
    const seeds = Array.from({ length: count }, (_, i) => `b${i}`).filter((_, i) => i % cores === k);
    const w = new Worker(new URL('./campaign.mjs', import.meta.url), { workerData: { profile, seeds, seasons, lab } });
    w.on('message', resolve);
    w.on('error', reject);
  })));
  return parts.flat();
}

const winRate = (rows) => pct(rows.reduce((n, r) => n + r.w, 0), rows.reduce((n, r) => n + r.w + r.d + r.l, 0) || 1);
const table = [];

function describe(profile, list) {
  const rows = list.flatMap((c) => c.seasons);
  const fresh = rows.filter((r) => r.fresh);
  const own = rows.filter((r) => Math.abs(r.gap) <= 2.5);
  const climbed = list.map((c) => c.seasons.findIndex((r) => r.div === 5)).filter((n) => n >= 0);
  const ups = rows.filter((r) => r.up).length;
  const open = rows.filter((r) => r.div < 5).length;
  table.push([profile, avg(list.map((c) => c.final)).toFixed(2), ups ? (open / ups).toFixed(1) : '-', winRate(rows), winRate(own),
    fresh.length ? avg(fresh.map((r) => (r.pos - 1) / (r.teams - 1))).toFixed(2) : '-', pct(fresh.filter((r) => r.down).length, fresh.length || 1),
    pct(rows.filter((r) => r.met).length, rows.length), climbed.length ? `${climbed.length}/${list.length} (T${median(climbed) + 1})` : `0/${list.length}`]);
  console.log(`\n${profile}: ${list.length} campanhas x ${seasons} temporadas; ${(list.reduce((n, c) => n + c.goals, 0) / list.reduce((n, c) => n + c.games, 0)).toFixed(2)} gols por jogo`);
  console.log(`  divisão média por temporada: ${Array.from({ length: seasons }, (_, i) => avg(list.map((c) => c.seasons[i].div)).toFixed(1)).join(' ')}`);
  console.log(`  maior sequência no vermelho: ${Math.max(...list.map((c) => c.longestDebt))} semanas; terminaram endividadas: ${list.filter((c) => c.debtEnd > 0).length}`);
  sim.DIVISIONS.forEach((d, i) => {
    const l = rows.filter((r) => r.div === i);
    if (!l.length) return;
    const m = (k) => avg(l.map((r) => r[k]));
    const n = (k) => Math.round(m(k));
    console.log(`  ${d.name} (${l.length} temp.): vitórias ${winRate(l)}, posição ${m('pos').toFixed(1)}/${n('teams')}, sobe ${pct(l.filter((r) => r.up).length, l.length)}, cai ${pct(l.filter((r) => r.down).length, l.length)}, força vs liga ${m('gap').toFixed(1)}, entrosamento ${n('chem')}, moral ${n('morale')}, energia ${n('energy')}`);
    const com = m('sponsor') + m('members') + m('ventures');
    const all = com + m('tickets') + m('store') + m('prize');
    console.log(`     comercial ${pct(com, all)} da receita (patrocínio ${pct(m('sponsor'), all)}, sócios ${pct(m('members'), all)}, negócios ${pct(m('ventures'), all)}); bilheteria ${pct(m('tickets'), all)}; contratos ${m('deals').toFixed(1)}, credibilidade ${n('credit')}, dilemas comerciais por temporada ${m('dilemmas').toFixed(1)}`);
    console.log(`     por semana: bilheteria ${n('tickets')}, patrocínio ${n('sponsor')}, sócios ${n('members')}, negócios ${n('ventures')}, loja ${n('store')}, prêmio ${n('prize')}, salários -${n('wages')}, manutenção -${n('upkeep')}, obras e reforços -${n('spend')}; caixa mediano no fim ${median(l.map((r) => r.money))}; público em casa ${n('attend')}`);
  });
}

console.log('Times iguais e força:');
for (const d of [0, 5, 10, 20, -10]) console.log('  ' + equalTeams(d));

for (const profile of profiles) if (seasons) describe(profile, await spread(profile, runs, false));
if (table.length) {
  console.log('\nPerfil | divisão final (0 a 5) | temporadas por acesso | vitórias | vitórias em liga do seu tamanho | posição no 1º ano após subir (0 = 1º, 1 = último) | cai no 1º ano | cumpre a meta | chega à Série A');
  for (const row of table) console.log(row.join(' | '));
}
if (labRuns) {
  console.log(`\nLaboratório (${labRuns} temporadas na Série D, elenco do tamanho da liga, sem mercado): pontos por jogo`);
  for (const profile of profiles) {
    const l = await spread(profile, labRuns, true);
    console.log(`  ${profile}: ${avg(l.map((x) => x.points)).toFixed(3)} (vitórias ${(100 * avg(l.map((x) => x.wins))).toFixed(1)}%)`);
  }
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
