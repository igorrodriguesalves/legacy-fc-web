import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { ticketDemand } from '../js/sim/economy.js';
import { answer, checkState, clone, playSeason, start } from './helpers.mjs';

const refused = (r) => {
  assert.equal(r.ok, false);
  assert.ok(typeof r.reason === 'string' && r.reason.length > 5);
};

test('newGame segue o contrato', () => {
  const s = start();
  checkState(s);
  assert.deepEqual(s.club, { name: 'Teste FC', short: 'TST', colors: { primary: '#112233', secondary: '#ffffff' }, money: 30000, fans: 120, fansMood: 60, reputation: 5, ticketPrice: 10 });
  assert.equal(s.squad.length, 18);
  assert.equal(s.market.listings.length, 8);
  assert.deepEqual(sim.lineupIssues(s), []);
  assert.deepEqual(Object.keys(s.buildings), sim.BUILDING_IDS);
  assert.equal(sim.playerTeam(s).isPlayer, true);
  assert.equal(sim.nextFixture(s).isHome, true);
  assert.equal(sim.migrate(s), s);
  for (const key of ['version', 'rng', 'season', 'training', 'finance', 'news', 'match', 'pendingEvent', 'stats']) assert.ok(key in s, key);
  checkState(sim.newGame());
  assert.match(sim.newGame({ clubName: '  ', shortName: '1' }).club.short, /^[A-Z]{3}$/);
});

test('tabela: todos contra todos, em casa e fora, com mando alternado', () => {
  const s = start();
  assert.equal(s.season.fixtures.length, 14);
  const pairs = new Set();
  s.season.fixtures.forEach((games, r) => {
    assert.equal(new Set(games.flatMap((g) => [g.homeId, g.awayId])).size, 8);
    for (const g of games) pairs.add(`${g.homeId}>${g.awayId}`);
    assert.equal(games.some((g) => g.homeId === sim.playerTeam(s).id), r % 2 === 0);
  });
  assert.equal(pairs.size, 56);
});

test('mesma semente e mesmos comandos dão o mesmo resultado', () => {
  const run = (seed) => {
    const s = start(seed);
    sim.upgradeBuilding(s, 'stadium');
    playSeason(s);
    sim.startNextSeason(s);
    return s;
  };
  assert.deepEqual(run('a'), run('a'));
  assert.notDeepEqual(run('a'), run('b'));
});

test('partida ao vivo, com save no meio, troca e mentalidade', () => {
  let s = start('vivo');
  assert.equal(sim.startMatch(s).ok, true);
  refused(sim.startMatch(s));
  refused(sim.finishMatch(s));
  refused(sim.autoLineup(s));
  refused(sim.sellPlayer(s, s.squad[0].id));
  assert.equal(sim.stepMatch(s).type, 'kickoff');
  let e;
  do { e = sim.stepMatch(s); } while (e.type !== 'halftime');
  assert.equal(s.match.minute, 45);

  // Continua igual depois de salvar e carregar.
  const saved = clone(s);
  while (sim.stepMatch(saved));
  const twin = clone(s);
  while (sim.stepMatch(twin));
  assert.deepEqual(twin, saved);

  const [out, benched] = [s.match.onPitch[10], s.match.bench[0]];
  assert.equal(sim.substitute(s, out, benched).ok, true);
  assert.equal(s.match.subsLeft, 4);
  assert.ok(s.match.onPitch.includes(benched) && !s.match.onPitch.includes(out));
  refused(sim.substitute(s, benched, out));
  refused(sim.substitute(s, 'x', 'y'));
  assert.equal(sim.setMentality(s, 'attacking').ok, true);
  while ((e = sim.stepMatch(s))) assert.ok(e.minute > 45);
  assert.equal(s.match.finished, true);
  assert.equal(sim.stepMatch(s), null);
  assert.equal(s.match.events.at(-1).type, 'fulltime');

  const { score } = s.match;
  const { ok, report } = sim.finishMatch(s);
  assert.equal(ok, true);
  assert.deepEqual(report.score, score);
  assert.equal(report.otherResults.length, 3);
  assert.equal(report.week.balance, s.club.money);
  assert.equal(s.match, null);
  assert.equal(s.season.round, 1);
  assert.ok(s.season.fixtures[0].every((g) => g.score));
  assert.equal(sim.leagueTable(s).reduce((n, r) => n + r.p, 0), 8);
  assert.equal(sim.recentForm(s, 'club').length, 1);
  checkState(s);
});

test('todo jogo tem de 14 a 26 eventos coerentes com placar e escalação', () => {
  const types = new Set();
  for (let i = 0; i < 400; i++) {
    const s = start(`ev${i}`);
    sim.setMentality(s, i % 2 ? 'attacking' : 'defensive');
    if (i % 4 === 1) for (const t of s.teams) if (!t.isPlayer) t.atk = t.def = 90;   // goleadas
    if (i % 4 === 3) for (const t of s.teams) if (!t.isPlayer) t.atk = t.def = 5;
    sim.startMatch(s);
    const M = s.match;
    let e;
    let last = [0, 0];
    let minute = 0;
    while ((e = sim.stepMatch(s))) {
      types.add(e.type);
      assert.ok(e.text && !/[{}]|undefined|null/.test(e.text), e.text);
      assert.ok(e.minute >= minute && e.minute <= 90);
      minute = e.minute;
      const goals = e.score[0] + e.score[1] - last[0] - last[1];
      assert.equal(goals, e.type === 'goal' ? 1 : 0);
      if (e.playerId) {
        assert.equal(e.side === 'home', M.isHome);
        assert.equal(e.playerName, sim.playerById(s, e.playerId).nick);
        if (e.type === 'red') assert.ok(!M.onPitch.includes(e.playerId));
      }
      last = e.score;
    }
    assert.deepEqual(last, M.score);
    assert.ok(M.events.length >= 14 && M.events.length <= 26, `${M.events.length} eventos`);
    assert.equal(M.stats.possession[0] + M.stats.possession[1], 100);
    assert.ok(M.stats.shots[0] >= M.stats.onTarget[0] && M.stats.onTarget[0] >= M.score[0]);
    assert.ok(M.attendance <= M.capacity);
  }
  assert.equal(types.size, 10, [...types].join());
});

test('vermelho e lesão enfraquecem o time; a troca do lesionado recupera', () => {
  let reds = 0;
  let injuries = 0;
  for (let i = 0; i < 600 && (reds < 3 || injuries < 3); i++) {
    const s = start(`dano${i}`);
    sim.startMatch(s);
    let before = sim.teamStrength(s, 'club');
    let e;
    while ((e = sim.stepMatch(s))) {
      const now = sim.teamStrength(s, 'club');
      if (e.playerId && e.type === 'red') {
        reds += 1;
        assert.ok(now.ovr < before.ovr);
        assert.equal(s.match.onPitch.length < 11, true);
        refused(sim.substitute(s, e.playerId, s.match.bench[0]));
      }
      if (e.playerId && e.type === 'injury') {
        injuries += 1;
        const { pos } = sim.playerById(s, e.playerId);
        assert.ok(sim.playerById(s, e.playerId).injuredWeeks > 0);
        assert.ok(now.ovr < before.ovr);
        const sub = s.match.bench.find((id) => sim.playerById(s, id).pos === pos);
        assert.equal(sim.substitute(s, e.playerId, sub).ok, true);
        assert.ok(sim.teamStrength(s, 'club').ovr > now.ovr);
      }
      before = sim.teamStrength(s, 'club');
    }
    sim.finishMatch(s);
    checkState(s);
  }
  assert.ok(reds >= 3 && injuries >= 3);
});

test('temporada inteira e virada', () => {
  for (const seed of ['t1', 't2', 't3', 't4', 't5']) {
    const s = start(seed);
    for (let n = 1; n <= 6; n++) {
      refused(sim.startNextSeason(s));
      playSeason(s);
      checkState(s);
      const { summary, division } = s.season;
      assert.equal(summary.position, sim.leagueTable(s).find((r) => r.teamId === 'club').pos);
      assert.equal(sim.nextFixture(s), null);
      refused(sim.startMatch(s));
      refused(sim.quickSim(s));
      sim.weeklyForecast(s);
      const cash = s.club.money;
      const r = sim.startNextSeason(s);
      assert.equal(r.ok, true);
      assert.ok(r.lines.length && r.intake.every((p) => p.youth && sim.playerById(s, p.id)));
      assert.equal(s.club.money, cash + summary.prize);
      assert.equal(s.season.division, division + (summary.promoted ? 1 : summary.relegated ? -1 : 0));
      assert.equal(s.season.number, n + 1);
      assert.ok(s.squad.every((p) => p.goals === 0 && p.apps === 0));
      assert.equal(s.season.fixtures.flat().every((g) => g.score === null), true);
      assert.deepEqual(sim.lineupIssues(s), []);
      checkState(s);
    }
  }
});

test('acesso, queda e título mundial', () => {
  const rig = (division, power) => {
    const s = start(`rig${division}${power}`);
    s.season.division = division;
    while (!s.season.over) {
      for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = power;
      answer(s);
      sim.autoLineup(s);
      sim.quickSim(s);
    }
    return s;
  };
  const up = rig(0, 1);
  assert.equal(up.season.summary.champion, true);
  assert.equal(up.stats.titles, 1);
  sim.startNextSeason(up);
  assert.equal(up.season.division, 1);
  assert.equal(up.stats.bestDivision, 1);

  const down = rig(2, 95);
  assert.equal(down.season.summary.relegated, true);
  sim.startNextSeason(down);
  assert.equal(down.season.division, 1);

  assert.equal(rig(0, 95).season.summary.relegated, false);

  const world = rig(5, 1);
  assert.equal(world.season.summary.champion, true);
  assert.equal(world.season.summary.promoted, false);
  assert.match(world.season.summary.lines[0], /Campeão do Mundial/);
  assert.equal(sim.startNextSeason(world).ok, true);
  assert.equal(world.season.division, 5);
  assert.equal(sim.quickSim(world).ok, true);
});

test('obras: custo, prazo, efeito e recusas', () => {
  const s = start('obra');
  const info = sim.buildingInfo(s, 'stadium');
  assert.equal(info.canUpgrade.ok, true);
  assert.equal(sim.stadiumCapacity(s), 80);
  assert.equal(sim.upgradeBuilding(s, 'stadium').ok, true);
  assert.equal(s.club.money, 30000 - info.next.cost);
  refused(sim.upgradeBuilding(s, 'stadium'));
  assert.equal(sim.upgradeBuilding(s, 'store').ok, true);   // outro prédio pode
  for (let i = 0; i < info.next.weeks; i++) sim.quickSim(s);
  assert.equal(s.buildings.stadium.level, 1);
  assert.equal(sim.stadiumCapacity(s), 300);
  assert.equal(s.finance.history.at(-1).expense.construction, info.next.cost + 7000);
  assert.ok(sim.weeklyForecast(s).income.store > 0);
  s.club.money = 1e9;
  assert.match(sim.buildingInfo(s, 'stadium').canUpgrade.reason, /Municipal/);
  refused(sim.upgradeBuilding(s, 'stadium'));
  refused(sim.upgradeBuilding(s, 'castelo'));
  refused(sim.upgradeBuilding(s, 'toString'));
  s.buildings.gym.level = 3;
  assert.equal(sim.buildingInfo(s, 'gym').next, null);
  refused(sim.upgradeBuilding(s, 'gym'));
  s.club.money = -10;
  assert.match(sim.upgradeBuilding(s, 'pitch').reason, /vermelho/);
  assert.deepEqual(sim.listBuildings(s).map((b) => b.id), sim.BUILDING_IDS);
});

test('campo de treino, academia e médico mudam a simulação', () => {
  const run = (id, level, measure) => {
    let total = 0;
    for (let i = 0; i < 12; i++) {
      const s = start(`efeito${i}`);
      s.buildings[id].level = level;
      total += measure(s);
    }
    return total;
  };
  const force = (s) => { playSeason(s); return s.squad.reduce((n, p) => n + p.ovr, 0); };
  const energy = (s) => { playSeason(s); return s.squad.reduce((n, p) => n + p.energy, 0); };
  const weeksOut = (s) => { let n = 0; while (!s.season.over) { sim.autoLineup(s); sim.quickSim(s); n += s.squad.filter((p) => p.injuredWeeks > 0).length; } return n; };
  assert.ok(run('pitch', 3, force) > run('pitch', 0, force));
  assert.ok(run('gym', 3, energy) > run('gym', 0, energy));
  assert.ok(run('medical', 3, weeksOut) < run('medical', 0, weeksOut));
});

test('mercado: compra, venda e limites', () => {
  const s = start('mercado');
  const [listing] = s.market.listings;
  s.club.money = listing.price - 1;
  refused(sim.buyPlayer(s, listing.id));
  s.club.money = 1e8;
  assert.equal(sim.buyPlayer(s, listing.id).ok, true);
  refused(sim.buyPlayer(s, listing.id));
  refused(sim.buyPlayer(s, 'nada'));
  assert.ok(sim.playerById(s, listing.player.id));
  const star = sim.playerById(s, s.lineup.starters[5]);
  const cash = s.club.money;
  const sale = sim.sellPlayer(s, star.id);
  assert.equal(sale.price, Math.round(star.value * 0.8));
  assert.equal(s.club.money, cash + sale.price);
  assert.deepEqual(sim.lineupIssues(s), []);
  refused(sim.sellPlayer(s, star.id));
  while (s.squad.length < 25) {
    if (!s.market.listings.length) { sim.quickSim(s); sim.quickSim(s); s.club.money = 1e8; }
    sim.buyPlayer(s, s.market.listings[0].id);
  }
  while (!s.market.listings.length) sim.quickSim(s);
  assert.match(sim.buyPlayer(s, s.market.listings[0].id).reason, /Elenco cheio/);
  const keepers = s.squad.filter((p) => p.pos === 'GK');
  for (const g of keepers.slice(1)) sim.sellPlayer(s, g.id);
  assert.match(sim.sellPlayer(s, keepers[0].id).reason, /goleiro/);
  for (const p of s.squad.filter((x) => x.pos !== 'GK')) if (s.squad.length > 14) sim.sellPlayer(s, p.id);
  assert.match(sim.sellPlayer(s, s.squad.find((x) => x.pos !== 'GK').id).reason, /mínimo/);
  checkState(s);
});

test('comprar e revender nunca dá lucro', () => {
  for (let i = 0; i < 60; i++) for (const l of start(`rev${i}`).market.listings) assert.ok(l.price > l.player.value * 0.8);
});

test('escalação, formação e entradas inválidas', () => {
  const s = start('time');
  for (const f of Object.keys(sim.FORMATIONS)) {
    assert.equal(sim.setFormation(s, f).ok, true);
    assert.deepEqual(sim.lineupIssues(s), [], f);
    const pos = s.lineup.starters.map((id) => sim.playerById(s, id).pos);
    const { DEF, MID, ATT } = sim.FORMATIONS[f];
    assert.deepEqual(pos, ['GK', ...Array(DEF).fill('DEF'), ...Array(MID).fill('MID'), ...Array(ATT).fill('ATT')]);
  }
  const [a, b] = [s.lineup.starters[1], s.lineup.starters[2]];
  assert.equal(sim.setStarter(s, 1, b).ok, true);
  assert.deepEqual(s.lineup.starters.slice(1, 3), [b, a]);
  const reserve = s.squad.find((p) => !s.lineup.starters.includes(p.id) && p.pos !== 'GK');
  sim.setStarter(s, 1, reserve.id);
  assert.equal(s.lineup.starters[1], reserve.id);
  reserve.injuredWeeks = 2;
  assert.match(sim.lineupIssues(s)[0], new RegExp(`Titular lesionado: ${reserve.nick}`));
  refused(sim.startMatch(s));
  refused(sim.setStarter(s, 2, reserve.id));
  assert.equal(sim.autoLineup(s).ok, true);
  assert.deepEqual(sim.lineupIssues(s), []);
  for (const bad of [-1, 11, 1.5, '1', null]) refused(sim.setStarter(s, bad, a));
  refused(sim.setStarter(s, 1, 'zzz'));
  for (const bad of ['9-0-1', undefined, 'constructor']) refused(sim.setFormation(s, bad));
  refused(sim.setMentality(s, 'x'));
  refused(sim.setTrainingFocus(s, 'x'));
  assert.equal(sim.setTrainingFocus(s, 'rest').ok, true);
  refused(sim.setTicketPrice(s, NaN));
  refused(sim.setTicketPrice(s, 'abc'));
  assert.deepEqual(sim.setTicketPrice(s, 9999), { ok: true, price: 40, min: 1, max: 40 });
  assert.equal(sim.setTicketPrice(s, -5).price, 1);
  refused(sim.resolveEvent(s, 0));
  refused(sim.substitute(s, a, b));
  assert.equal(sim.stepMatch(s), null);
  assert.equal(sim.playerById(s, 'zzz'), null);
});

test('time desfalcado recebe garotos da comunidade e o jogo segue', () => {
  const s = start('surto');
  for (const p of s.squad.slice(0, 12)) p.injuredWeeks = 3;   // inclui os dois goleiros
  assert.ok(sim.lineupIssues(s).length);
  assert.equal(sim.startMatch(s).ok, true);
  assert.equal(s.match.onPitch.length, 11);
  assert.match(s.news[0].text, /garotos da comunidade/);
  while (sim.stepMatch(s));
  assert.equal(sim.finishMatch(s).ok, true);
  assert.equal(s.squad.some((p) => p.temp), false);
  checkState(s);
  for (let i = 0; i < 3; i++) { sim.autoLineup(s); assert.equal(sim.quickSim(s).ok, true); checkState(s); }
});

test('dívida bloqueia gastos, mas a temporada continua', () => {
  const s = start('divida');
  s.club.money = -50000;
  refused(sim.upgradeBuilding(s, 'gym'));
  refused(sim.buyPlayer(s, s.market.listings[0].id));
  playSeason(s);
  assert.ok(s.club.money > -30000);
  assert.equal(sim.startNextSeason(s).ok, true);
  checkState(s);
});

test('ingresso tem ponto ótimo e a previsão bate com o fechamento', () => {
  const s = start('preco');
  s.buildings.stadium.level = 3;
  const revenue = (price) => { sim.setTicketPrice(s, price); return sim.weeklyForecast(s).income.tickets; };
  const all = Array.from({ length: 40 }, (_, i) => revenue(i + 1));
  const best = all.indexOf(Math.max(...all)) + 1;
  assert.ok(best > 4 && best < 16, `ótimo em ${best}`);
  assert.ok(revenue(40) < all[best - 1] * 0.2);
  sim.setTicketPrice(s, 10);
  assert.ok(ticketDemand(s, sim.nextFixture(s)) > 80);
  const f = sim.weeklyForecast(s);
  const { week } = sim.quickSim(s).report;
  assert.equal(week.expense.wages, f.expense.wages);
  assert.equal(week.income.sponsor, f.income.sponsor);
  assert.ok(Math.abs(week.income.tickets - f.income.tickets) <= f.income.tickets * 0.1);
});

test('dilemas: no máximo um a cada 3 semanas, com as duas respostas funcionando', () => {
  const seen = new Map();
  for (let i = 0; i < 60; i++) {
    const s = start(`dilema${i}`);
    let last = -3;
    let week = 0;
    for (let n = 0; n < 2; n++) {
      while (!s.season.over) {
        sim.autoLineup(s);
        sim.quickSim(s);
        week += 1;
        const e = s.pendingEvent;
        if (!e) continue;
        assert.ok(week - last >= 3);
        last = week;
        assert.equal(e.options.length, 2);
        assert.ok(e.title && e.body && e.options.every((o) => o.label && o.effectText));
        refused(sim.resolveEvent(s, 7));
        const option = i % 2;
        const r = sim.resolveEvent(s, option);
        assert.equal(r.ok, true, r.reason);
        assert.ok(r.lines[0] && !/undefined|NaN/.test(r.lines[0]));
        assert.equal(s.pendingEvent, null);
        seen.set(`${e.id}${option}`, true);
        if (i % 3 === 0) sim.setTicketPrice(s, 15);
        checkState(s);
      }
      sim.startNextSeason(s);
    }
  }
  assert.ok(seen.size >= 18, `só ${seen.size} respostas testadas`);
});
