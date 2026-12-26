// Uma campanha do lote, também usada como worker: recebe { profile, seeds, seasons, lab } e devolve os números.
import { parentPort, workerData } from 'node:worker_threads';
import * as sim from '../js/sim/index.js';
import { createPlayer } from '../js/sim/players.js';
import { MANAGERS } from './managers.mjs';

const avg = (l) => l.reduce((s, v) => s + v, 0) / (l.length || 1);
export function paper(s) {
  return avg(sim.slotPositions(s.lineup.formation).map((_, i) => sim.playerById(s, s.lineup.starters[i])?.ovr ?? 0));
}

const league = (s) => avg(s.teams.filter((t) => !t.isPlayer).map((t) => (t.atk + t.mid + t.def) / 3));

export function campaign(profile, seed, seasons) {
  const boss = MANAGERS[profile];
  const s = sim.newGame({ clubName: 'Lote FC', seed });
  const c = { seasons: [], goals: 0, games: 0, longestDebt: 0, injuries: 0 };
  let debt = 0;
  let fresh = false;
  for (let n = 0; n < seasons; n++) {
    const row = { div: s.season.division, fresh, w: 0, d: 0, l: 0, gap: 0, chem: 0, morale: 0, energy: 0, dilemmas: 0, wages: 0, tickets: 0, sponsor: 0, members: 0, ventures: 0, store: 0, upkeep: 0, attend: 0, home: 0, spend: 0 };
    let rounds = 0;
    while (!s.season.over) {
      const round = s.season.fixtures[s.season.round];
      row.energy += avg(s.lineup.starters.map((id) => sim.playerById(s, id)?.energy ?? 0));
      const r = boss.week(s);
      if (!r.ok) throw new Error(`travou (${profile}, ${seed}): ${r.reason}`);
      for (const g of round) { c.goals += g.score[0] + g.score[1]; c.games += 1; }
      row['wdl'['WDL'.indexOf(r.report.result)]] += 1;
      row.gap += paper(s) - league(s);
      row.chem += sim.chemistry(s).overall;
      row.morale += avg(s.squad.map((p) => p.morale));
      const { income, expense } = r.report.week;
      row.wages += expense.wages; row.tickets += income.tickets; row.sponsor += income.sponsor; row.members += income.members; row.ventures += income.ventures; row.store += income.store; row.upkeep += expense.upkeep;
      row.spend += expense.signings + expense.construction - income.sales;
      if (income.tickets) { row.attend += r.report.attendance; row.home += 1; }
      rounds += 1;
      if (s.pendingEvent?.id.startsWith('com:')) row.dilemmas += 1;
      debt = s.club.money < 0 ? debt + 1 : 0;
      c.longestDebt = Math.max(c.longestDebt, debt);
    }
    for (const k of ['gap', 'chem', 'morale', 'energy', 'wages', 'tickets', 'sponsor', 'members', 'ventures', 'store', 'upkeep', 'spend']) row[k] /= rounds;
    row.attend /= row.home || 1;
    const { summary } = s.season;
    row.prize = summary.prize / rounds;
    row.credit = s.sponsors.credit;
    row.deals = Object.values(s.sponsors.slots).flat().filter(Boolean).length;
    Object.assign(row, { pos: summary.position, teams: s.teams.length, up: summary.promoted, down: summary.relegated, champion: summary.champion, met: summary.position <= s.board.objective.target, money: s.club.money });
    boss.turn?.(s);
    sim.startNextSeason(s);
    fresh = summary.promoted;
    row.squad = s.squad.length;
    c.seasons.push(row);
  }
  c.debtEnd = debt;
  c.final = s.season.division;
  return c;
}

// Banco como o das campanhas: 21 no elenco e reserva de 3 a 5 pontos abaixo do titular. O elenco inicial (17, com
// reserva até 10 pontos pior) não deixa rodar nem escolher parceiro, e escondia essas duas fontes.
function fillBench(s) {
  const need = { GK: 1, ...sim.FORMATIONS[s.lineup.formation] };
  const line = (pos) => s.squad.filter((p) => p.pos === pos).sort((a, b) => b.ovr - a.ovr);
  for (const [pos, extra] of [['GK', 1], ['DEF', 3], ['MID', 3], ['ATT', 3]]) {
    const top = Math.round(avg(line(pos).slice(0, need[pos]).map((p) => p.ovr)));
    for (let k = 0; k < extra; k++) {
      const p = line(pos)[need[pos] + k];
      const ovr = top - 3 - k;
      if (!p) s.squad.push(createPlayer(s, { name: `Reserva ${pos} ${k}`, nick: `Reserva ${pos}${k}`, age: 24 + k, pos, ovr, pot: ovr + 2 }));
      else if (p.ovr < ovr) p.ovr = ovr;
    }
  }
  return avg(Object.entries(need).flatMap(([pos, n]) => line(pos).slice(0, n).map((p) => p.ovr)));
}

// Laboratório: uma temporada na Série D com elenco da força da liga, sem dinheiro para comprar.
export function labSeason(profile, seed) {
  const s = sim.newGame({ clubName: 'Lab FC', seed });
  MANAGERS.parado.week(s);
  s.season.division = 2;
  s.season.over = true;
  s.season.summary = { position: 2, promoted: true, relegated: false, prize: 1 };
  sim.startNextSeason(s);
  const shift = Math.round(league(s) - paper(s));
  for (const p of s.squad) p.ovr += shift;
  const again = Math.round(league(s) - fillBench(s));
  for (const p of s.squad) { p.ovr = Math.min(95, p.ovr + again); p.pot = Math.max(p.pot, p.ovr); p.contract.seasons = 3; }
  s.buildings.gym.level = 1;
  s.market.listings = [];
  let points = 0;
  let wins = 0;
  while (!s.season.over) {
    s.market.listings = [];
    s.club.money = 1;
    s.offers = [];
    const r = MANAGERS[profile].week(s);
    if (!r.ok) throw new Error(`travou (${profile}, ${seed}): ${r.reason}`);
    points += { W: 3, D: 1, L: 0 }[r.report.result];
    wins += r.report.result === 'W';
  }
  return { points: points / s.season.totalRounds, wins: wins / s.season.totalRounds };
}

if (parentPort && workerData?.profile) {
  const { profile, seeds, seasons, lab } = workerData;
  parentPort.postMessage(seeds.map((x) => (lab ? labSeason(profile, x) : campaign(profile, x, seasons))));
}
