// Calibragem do comercial: node tests/commercial-batch.mjs [clubes=60] [temporadas=5]
// Põe um clube bem gerido, no tamanho natural de cada divisão, e mede a receita semanal por fonte.
import { newGame } from '../js/sim/setup.js';
import { BALANCE, DIVISIONS } from '../js/sim/constants.js';
import { ticketDemand, stadiumCapacity } from '../js/sim/economy.js';
import { makeFixtures, nextFixture } from '../js/sim/league.js';
import { storeIncomeAt } from '../js/sim/buildings.js';
import { seasonPrize } from '../js/sim/week.js';
import { createRng, random } from '../js/sim/rng.js';
import * as com from '../js/sim/commercial.js';

const runs = Number(process.argv[2] ?? 60);
const seasons = Number(process.argv[3] ?? 5);
// Estádio, sede, loja e campo de treino de um clube bem gerido em cada divisão.
const TYPICAL = [
  { stadium: 1, office: 1, store: 1, pitch: 1 },
  { stadium: 2, office: 2, store: 2, pitch: 2 },
  { stadium: 3, office: 2, store: 3, pitch: 2 },
  { stadium: 4, office: 3, store: 3, pitch: 3 },
  { stadium: 5, office: 3, store: 3, pitch: 3 },
  { stadium: 5, office: 3, store: 3, pitch: 3 },
];

export function typicalClub(division, seed) {
  const state = newGame({ clubName: 'Lote FC', seed });
  Object.assign(state.season, { division, number: 2 });
  for (const [id, level] of Object.entries(TYPICAL[division])) state.buildings[id].level = level;
  const club = state.teams.find((t) => t.isPlayer);
  state.teams = [club, ...Array.from({ length: DIVISIONS[division].teams - 1 }, (_, i) => ({
    id: `x${i}`, name: `Rival ${i}`, short: 'RIV', atk: 50, mid: 50, def: 50, fans: BALANCE.teamFans[division], isPlayer: false,
  }))];
  Object.assign(state.club, { fans: BALANCE.fansTarget[division], reputation: BALANCE.reputation[division], ticketPrice: BALANCE.refPrice[division], money: BALANCE.prize[division] * 40000 });
  newCalendar(state);
  delete state.sponsors;
  delete state.members;
  delete state.ventures;
  delete state.sim.commercial;
  return com.initCommercial(state);
}

function newCalendar(state) {
  state.season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  state.season.round = 0;
  state.season.totalRounds = state.season.fixtures.length;
}

const worth = (o) => o.weekly + o.bonus.win * 0.5;
// Gerente competente: assina o que preenche vaga, troca quando compensa a multa, faz campanha e investe.
function manage(state) {
  for (const { id } of com.sponsorOffers(state)) {
    const o = com.sponsorOffers(state).find((x) => x.id === id);
    if (!o || o.blocked) continue;
    const old = o.replaces;
    const better = old && (worth(o) - worth(old)) * 20 > o.penalty * 1.5 && worth(o) > worth(old) * 1.15;
    if (!old || better) com.acceptSponsor(state, id);
  }
  if (state.season.round === 2) com.runMemberCampaign(state);
  for (const v of com.listVentures(state)) {
    if (v.canBuild.ok && v.next.cost / Math.max(1, v.next.weekly - v.weekly - (v.next.upkeep - v.upkeep)) < 110) com.buildVenture(state, v.id);
  }
  if (state.pendingEvent) com.resolveCommercialEvent(state, 1);
}

export function runDivision(division, seed) {
  const state = typicalClub(division, `${seed}-${division}`);
  const luck = createRng(`sorte-${seed}-${division}`);
  const sum = { tickets: 0, store: 0, prize: 0, sponsors: 0, members: 0, ventures: 0, upkeep: 0, weeks: 0, credit: 0, count: 0, clubs: 0, filled: 0 };
  for (let s = 0; s < seasons; s++) {
    while (state.season.round < state.season.totalRounds) {
      manage(state);
      const fixture = nextFixture(state);
      const x = random(luck);
      const diff = x < 0.45 ? 1 : x < 0.72 ? 0 : -1;
      const game = state.season.fixtures[state.season.round].find((g) => g.homeId === fixture.homeId);
      const tickets = fixture.isHome ? Math.min(stadiumCapacity(state), ticketDemand(state, fixture)) * state.club.ticketPrice : 0;
      game.score = fixture.isHome ? [1 + diff, 1] : [1, 1 + diff];
      const week = com.commercialWeek(state, { diff, isHome: fixture.isHome });
      state.season.round += 1;
      state.sim.week += 1;
      state.pendingEvent = com.commercialEvent(state);
      // Torcida e humor ficam perto do natural: aqui só o comercial está em teste.
      state.club.fansMood = Math.round(state.club.fansMood + (60 - state.club.fansMood) * 0.1);
      state.club.fans = BALANCE.fansTarget[division];
      if (s === 0) continue;   // primeira temporada: casa sendo arrumada
      sum.tickets += tickets;
      sum.store += storeIncomeAt(state, state.buildings.store.level);
      sum.prize += seasonPrize(division, 3, state.teams.length) / state.season.totalRounds;
      for (const key of ['sponsors', 'members', 'ventures', 'upkeep']) sum[key] += week[key];
      sum.weeks += 1;
      sum.credit += state.sponsors.credit;
      sum.count += state.members.count;
      sum.clubs += state.members.clubs;
      const slots = com.sponsorSlots(state).filter((v) => v.unlocked);
      sum.filled += slots.reduce((n, v) => n + v.deals.length, 0) / slots.reduce((n, v) => n + v.capacity, 0);
    }
    state.season.number += 1;
    newCalendar(state);
    com.commercialSeason(state, { position: 3 });
  }
  return sum;
}

if (process.argv[1]?.endsWith('commercial-batch.mjs')) {
  const n = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.').padStart(10);
  console.log(`${runs} clubes por divisão, ${seasons - 1} temporadas medidas. Receita média por semana em R$.\n`);
  console.log('divisão      bilheteria       loja     prêmio  patrocín.     sócios   negócios | comercial  pat/sóc/neg   cred  sócios  fã-cl  vagas cheias  manut. negócios');
  DIVISIONS.forEach((d, division) => {
    const t = {};
    for (let i = 0; i < runs; i++) for (const [k, v] of Object.entries(runDivision(division, i))) t[k] = (t[k] ?? 0) + v;
    const a = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / t.weeks]));
    const com3 = a.sponsors + a.members + a.ventures;
    const all = com3 + a.tickets + a.store + a.prize;
    const p = (v) => `${Math.round((100 * v) / all)}%`;
    console.log(`${d.name.padEnd(11)}${n(a.tickets)} ${n(a.store)} ${n(a.prize)} ${n(a.sponsors)} ${n(a.members)} ${n(a.ventures)} | ${p(com3).padStart(6)}   ${p(a.sponsors)}/${p(a.members)}/${p(a.ventures)}`.padEnd(98)
      + `${Math.round(a.credit)}  ${n(a.count)}  ${a.clubs.toFixed(0)}   ${Math.round(a.filled * 100)}%  ${n(a.upkeep)}`);
  });
}
