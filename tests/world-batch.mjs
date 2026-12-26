// Lote do mundo vivo: node tests/world-batch.mjs [clubes por divisão=20] [temporadas=3]
// Mede as frequências e os saldos da seção 16.4 do contrato, num clube do tamanho natural de cada divisão.
import * as sim from '../js/sim/index.js';
import { createRng, int } from '../js/sim/rng.js';
import { isWorldEvent } from '../js/sim/world-hooks.js';
import { homeEdge, setStandPolicy, setSupport, SUPPORT_KEYS, supportTotal } from '../js/sim/stands.js';
import { worldRules } from '../js/sim/world-core.js';
import { FACTORS } from '../js/sim/world-data.js';
import { clubIn, decide, kickOff, nextSeason, step, whistle } from './world-harness.mjs';

const runs = Number(process.argv[2] ?? 20);
const seasons = Number(process.argv[3] ?? 3);

// Jeitos de tratar a arquibancada: nada, bancar tudo, linha dura.
export const STYLES = {
  neutro: () => {},
  banca: (s) => { for (const k of SUPPORT_KEYS) setSupport(s, k, true); },
  'linha dura': (s) => { setStandPolicy(s, 'flares', 'ban'); setStandPolicy(s, 'organized', 'restrict'); },
};

const empty = () => ({
  games: 0, home: 0, seasons: 0, polemic: 0, error: 0, scored: 0, forMe: 0, against: 0, points: 0, truth: 0, goals: 0, refGoals: 0, annulled: 0,
  crowd: 0, party: 0, brawl: 0, kinds: {}, favHome: 0, favAll: 0, homeyHome: 0, homeyAll: 0, stops: 0,
  events: [], ids: {}, asks: {}, closed: 0, sector: 0, awayBan: 0, bench: 0, cases: 0,
  fines: 0, apoio: 0, choices: 0, gate: 0, gateRules: 0, lostGate: 0, rules: {}, mood: 0, moodAsk: 0, edge: 0, edgeN: 0, relation: 0, heat: 0, revenue: 0,
});
const bump = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };
const pts = (d) => (d > 0 ? 3 : d === 0 ? 1 : 0);

export function campaign(division, seed, count, style = 'neutro') {
  const s = clubIn(division, seed);
  const luck = createRng(`escolha${seed}`);
  const t = empty();
  STYLES[style](s);
  for (let n = 0; n < count; n++) {
    let started = 0;
    while (!s.season.over) {
      // Caixa e força ficam no natural: aqui só o mundo está em teste.
      s.club.money = Math.max(s.club.money, 1e6 * (division + 1));
      if (s.pendingEvent) {
        const { id, options } = s.pendingEvent;
        const [cash, mood] = [s.club.money, s.club.fansMood];
        const mine = isWorldEvent(id);
        decide(s, int(luck, 0, options.length - 1));
        if (mine) { bump(t.asks, id.split(':')[0]); bump(t.asks, id); t.choices += s.club.money - cash; t.moodAsk += s.club.fansMood - mood; }
      }
      for (const o of s.offers.slice()) sim.respondOffer(s, o.id, false);
      const closed = s.discipline.closedDoors > 0;
      sim.autoLineup(s);
      const m = kickOff(s);
      const e = homeEdge(s);
      if (m.isHome && !closed) { t.edge += e; t.edgeN += 1; }
      while (step(s));
      const seen = s.world.log[0];
      t.apoio += supportTotal(s);
      const { report } = whistle(s);
      t.mood += s.world.facts.mood;
      t.fines += report.week.expense.fines;
      if (s.world.log[0] !== seen) for (const x of s.world.log) { if (x === seen) break; started += 1; bump(t.ids, x.id); }
      const me = m.isHome ? 0 : 1;
      const side = m.isHome ? 'home' : 'away';
      t.games += 1;
      const inc = m.incidents;
      const ref = inc.filter((i) => i.kind.startsWith('ref:'));
      const crowd = inc.filter((i) => i.kind.startsWith('crowd:'));
      if (ref.length) t.polemic += 1;
      const errors = ref.filter((i) => i.error);
      if (errors.length) t.error += 1;
      if (errors.some((i) => i.scored)) t.scored += 1;
      for (const i of errors) {
        if (i.favors === side) t.forMe += 1; else t.against += 1;
        t.favAll += 1;
        if (i.favors === 'home') t.favHome += 1;
        if (m.referee.style === 'caseiro') { t.homeyAll += 1; if (i.favors === 'home') t.homeyHome += 1; }
      }
      // Placar sem os erros: devolve gol legal anulado e tira gol que não devia valer.
      const fair = m.score.slice();
      for (const i of errors.filter((x) => x.scored)) fair[i.side === 'home' ? 0 : 1] += i.call === 'goal-off' ? 1 : -1;
      t.points += pts(m.score[me] - m.score[1 - me]);
      t.truth += pts(fair[me] - fair[1 - me]);
      t.goals += m.score[0] + m.score[1];
      t.refGoals += m.events.filter((x) => x.type === 'goal' && x.incident).length - inc.filter((i) => i.undone).length;
      for (const k of FACTORS) bump(t.rules, k, worldRules(s)[k]);
      t.stops += inc.reduce((n2, i) => n2 + i.stops, 0);
      if (m.isHome) {
        t.home += 1;
        if (crowd.length) t.crowd += 1;
        if (crowd.some((i) => ['crowd:mosaic', 'crowd:flares'].includes(i.kind))) t.party += 1;
        if (crowd.some((i) => i.kind === 'crowd:brawl')) t.brawl += 1;
        const gate = m.attendance * s.club.ticketPrice;
        t.gate += gate;
        t.gateRules += gate * (1 - 1 / worldRules(s).ticketDemand);
        if (closed) { t.closed += 1; t.lostGate += t.gate / Math.max(1, t.home - t.closed); }
      }
      for (const i of inc) bump(t.kinds, (i.kind.startsWith('ref') || i.side === side ? '' : 'rival ') + i.kind);
      t.revenue += Object.values(report.week.income).reduce((a, b) => a + b, 0);
      t.relation += s.supporters.relation;
      t.heat += s.supporters.heat;
      if (s.discipline.sectorBan) t.sector += 1;
      if (s.discipline.awayBan) t.awayBan += 1;
      if (s.discipline.touchlineBan) t.bench += 1;
    }
    t.seasons += 1;
    t.events.push(started);
    // Fica na mesma divisão, para medir sempre o mesmo tamanho de clube.
    Object.assign(s.season.summary, { promoted: false, relegated: false });
    nextSeason(s);
  }
  return t;
}

export function add(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (Array.isArray(v)) a[k].push(...v);
    else if (typeof v === 'object') for (const [x, y] of Object.entries(v)) bump(a[k], x, y);
    else a[k] += v;
  }
  return a;
}
export function measure(division, n, count, style) {
  const t = empty();
  for (let i = 0; i < n; i++) add(t, campaign(division, `m${division}-${i}`, count, style));
  return t;
}

const f1 = (v) => v.toFixed(1).replace('.', ',');
const f2 = (v) => v.toFixed(2).replace('.', ',');
const one = (n, d) => (n ? `1 em ${f1(d / n)}` : 'nunca');
const pct = (n, d) => `${f1((100 * n) / (d || 1))}%`;

if (process.argv[1]?.endsWith('world-batch.mjs')) {
  const all = empty();
  console.log(`${runs} clubes por divisão, ${seasons} temporadas, arquibancada neutra, respostas ao acaso.\n`);
  console.log('divisão | polêmica | erro | erro no placar | pontos por jogo com erros − sem erros | a favor/contra | gols | arquibancada em casa | festa | briga | eventos por temp. | decisões por temp. (mundo/torcida/juiz) | multas e tribunal, % da receita | humor por temp. | portões fechados por temp.');
  sim.DIVISIONS.forEach((d, i) => {
    const t = measure(i, runs, seasons);
    add(all, t);
    row(d.name, t);
  });
  row('TODAS', all);
  console.log('\nLances e ocorrências:', Object.entries(all.kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${one(v, k.startsWith('ref') ? all.games : k.startsWith('rival') ? all.games - all.home : all.home)}`).join('; '));
  console.log('Eventos por temporada:', [0, 1, 2, 3, 4].map((n) => `${n}: ${pct(all.events.filter((x) => x === n).length, all.events.length)}`).join(', '));
  console.log('Eventos:', Object.entries(all.ids).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f2(v / all.seasons)}`).join(', '));
  console.log('Decisões por temporada:', Object.entries(all.asks).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f2(v / all.seasons)}`).join(', '));
  console.log(`Erros a favor do mandante: ${pct(all.favHome, all.favAll)}; com árbitro caseiro: ${pct(all.homeyHome, all.homeyAll)}. Relação média ${f1(all.relation / all.games)}, tensão ${f1(all.heat / all.games)}.`);
  console.log(`Gols que o apito somou por jogo (dados menos anulados): ${f2(all.refGoals / all.games)}. Jogo parado: ${Math.round(all.stops / all.games)} s por partida.`);
  console.log('Média das regras:', FACTORS.map((k) => `${k} ${(all.rules[k] / all.games).toFixed(3)}`).join(', '), `| efeito na bilheteria ${pct(all.gateRules, all.gate)}, perdido com portão fechado ${pct(all.lostGate, all.gate)}`);
  console.log(`Rodadas com pena ativa por temporada: setor ${f2(all.sector / all.seasons)}, torcida fora ${f2(all.awayBan / all.seasons)}, treinador ${f2(all.bench / all.seasons)}`);

  console.log('\nJeito de tratar a arquibancada (todas as divisões): vantagem de casa | ocorrências em casa | festa | tribunal, % da receita | apoio, % da receita | portões fechados por temp. | relação | tensão');
  for (const style of Object.keys(STYLES)) {
    const t = empty();
    for (let i = 0; i < 6; i++) add(t, measure(i, Math.ceil(runs / 2), seasons, style));
    console.log(`${style}: ${f2(t.edge / t.edgeN)} | ${one(t.crowd, t.home)} | ${one(t.party, t.home)} | ${pct(t.fines, t.revenue)} | ${pct(t.apoio, t.revenue)} | ${f2(t.closed / t.seasons)} | ${f1(t.relation / t.games)} | ${f1(t.heat / t.games)}`);
  }
}

function row(name, t) {
  console.log([name, one(t.polemic, t.games), one(t.error, t.games), one(t.scored, t.games), f2((t.points - t.truth) / t.games), `${t.forMe}/${t.against}`, f2(t.goals / t.games),
    one(t.crowd, t.home), one(t.party, t.home), one(t.brawl, t.home), f2(t.events.reduce((a, b) => a + b, 0) / t.seasons),
    ['mundo', 'torcida', 'juiz'].map((k) => f1((t.asks[k] ?? 0) / t.seasons)).join('/'), pct(-(t.fines) + t.choices, t.revenue), f1((t.mood + t.moodAsk) / t.seasons), f2(t.closed / t.seasons)].join(' | '));
}
