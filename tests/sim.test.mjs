import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { ticketDemand } from '../js/sim/economy.js';
import { BALANCE } from '../js/sim/constants.js';
import { makeFixtures } from '../js/sim/league.js';
import { CLUBS } from '../js/sim/names.js';
import { createRng } from '../js/sim/rng.js';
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

test('tabela para ligas de 8 a 18 times', () => {
  for (const n of [8, 10, 12, 14, 16, 18]) {
    const ids = ['club', ...Array.from({ length: n - 1 }, (_, i) => `t${i}`)];
    const rounds = makeFixtures(createRng(`liga${n}`), ids);
    assert.equal(rounds.length, 2 * (n - 1));
    const pairs = new Set();
    const venues = Object.fromEntries(ids.map((id) => [id, '']));
    for (const games of rounds) {
      assert.equal(games.length, n / 2);
      assert.equal(new Set(games.flatMap((g) => [g.homeId, g.awayId])).size, n, 'uma partida por rodada');
      for (const g of games) {
        pairs.add(`${g.homeId}>${g.awayId}`);
        venues[g.homeId] += 'H';
        venues[g.awayId] += 'A';
      }
    }
    assert.equal(pairs.size, n * (n - 1), 'todos contra todos, em casa e fora');
    for (const v of Object.values(venues)) {
      assert.equal(v.split('H').length - 1, n - 1, 'metade dos jogos em casa');
      assert.ok(!/HHHH|AAAA/.test(v), v);
    }
    assert.match(venues.club, /^(HA)+$/);
  }
});

test('divisões: tamanho da liga, acesso e queda', () => {
  assert.deepEqual(sim.DIVISIONS.map((d) => [d.teams, d.rounds, d.promote, d.relegate]),
    [[8, 14, 2, 0], [10, 18, 2, 2], [12, 22, 2, 2], [14, 26, 2, 3], [16, 30, 2, 3], [18, 34, 0, 3]]);
  assert.deepEqual(sim.divisionInfo(start()), { id: 'varzea', name: 'Várzea', teams: 8, rounds: 14, promote: 2, relegate: 0 });
  // Clubes suficientes para trocar quem sobe e quem cai sem repetir nome.
  CLUBS.forEach((list, i) => assert.ok(list.length >= sim.DIVISIONS[i].teams - 1 + sim.DIVISIONS[i].relegate, `${i}: ${list.length}`));
});

// Força o resultado das temporadas para passear pelas divisões.
function finishAs(s, power) {
  while (!s.season.over) {
    for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = power;
    answer(s);
    sim.autoLineup(s);
    assert.equal(sim.quickSim(s).ok, true);
  }
  return s.season.summary;
}

test('campanha da Várzea à Série A e de volta, com a liga mudando de tamanho', () => {
  const s = start('escada');
  for (let d = 0; d < 5; d++) {
    assert.equal(finishAs(s, 1).promoted, true);
    const friend = sim.leagueTable(s).find((r) => r.pos <= 2 && r.teamId !== 'club').teamId;
    const fans = s.club.fans;
    sim.startNextSeason(s);
    const info = sim.divisionInfo(s);
    const { id, name, teams, rounds, promote, relegate } = sim.DIVISIONS[d + 1];
    assert.deepEqual(info, { id, name, teams, rounds, promote, relegate });
    assert.equal(s.teams.length, teams);
    assert.equal(sim.leagueTable(s).length, teams);
    assert.ok(sim.teamById(s, friend), 'quem subiu junto acompanha');
    assert.ok(s.club.fans >= Math.floor(fans * 1.3), 'salto de torcida');
    checkState(s);
  }
  assert.equal(finishAs(s, 1).champion, true);
  sim.startNextSeason(s);
  assert.equal(s.teams.length, 18);
  for (let d = 5; d > 0; d--) {
    const summary = finishAs(s, 97);
    assert.equal(summary.relegated, true);
    assert.ok(summary.position > sim.DIVISIONS[d].teams - sim.DIVISIONS[d].relegate);
    const fans = s.club.fans;
    const alongside = sim.leagueTable(s).filter((r) => r.pos > sim.DIVISIONS[d].teams - sim.DIVISIONS[d].relegate && r.teamId !== 'club').map((r) => r.teamId);
    sim.startNextSeason(s);
    assert.ok(alongside.length && alongside.every((id) => sim.teamById(s, id)), 'quem caiu junto acompanha, da Série A para baixo');
    assert.ok(s.club.fans < fans);
    assert.equal(s.teams.length, sim.DIVISIONS[d - 1].teams);
    checkState(s);
  }
});

test('público nunca passa da capacidade nem fica negativo, com tudo no máximo e de portões fechados', () => {
  const s = start('lotado');
  for (let d = 0; d <= 5; d++) {
    if (d) { finishAs(s, 1); sim.startNextSeason(s); }
    for (const level of [1, 5]) {
      const full = clone(s);
      Object.assign(full.club, { fans: BALANCE.fansTarget[5] * 5, fansMood: 100, ticketPrice: 1 });
      full.buildings.stadium.level = level;
      if (full.press) full.press.hype = 100;
      if (full.supporters) Object.assign(full.supporters, { relation: 100, band: 3 });
      const shut = clone(full);
      const cap = sim.stadiumCapacity(full);
      assert.ok(sim.weeklyForecast(full).income.tickets <= cap);
      sim.autoLineup(full);
      sim.startMatch(full);
      assert.ok(full.match.isHome);
      assert.equal(full.match.capacity, cap);
      assert.ok(full.match.attendance > cap * 0.8 && full.match.attendance <= cap, `${d}: ${full.match.attendance} de ${cap}`);
      if (!shut.discipline) continue;
      shut.discipline.closedDoors = 1;
      sim.autoLineup(shut);
      sim.startMatch(shut);
      assert.equal(shut.match.attendance, 0);
    }
  }
});

test('público em casa e estádio visitante crescem com a divisão', () => {
  // Série B: média de 53 mil; rival de torcida grande e o sorteio de 7% passam dos 60.
  // Série A: procura natural perto de 59 mil (92,4 mil torcedores x 0,55 + 9 mil avulsos, humor 58). O piso é 52 mil porque
  // a liga tem clubes em crise, de torcida pequena: contra eles o fator do rival cai a 0,97 e o sorteio de 7% leva a 53 mil.
  const targets = [[80, 500], [1000, 4000], [5000, 12000], [20000, 40000], [40000, 64000], [52000, 70000]];
  const s = start('publico');
  for (let d = 0; d <= 5; d++) {
    if (d) {
      finishAs(s, 1);
      sim.startNextSeason(s);
    }
    const levels = sim.DIVISIONS[d].id === 'varzea' ? [0, 1] : [[1, 2], [2, 3], [3, 4], [4, 5], [4, 5]][d - 1];
    for (const t of s.teams) if (!t.isPlayer) assert.ok(levels.includes(t.stadiumLevel));
    // Fase normal: torcida natural da divisão, humor médio, ingresso de referência, arena vazia para sobrar lugar.
    const normal = clone(s);
    Object.assign(normal.club, { fans: Math.round(BALANCE.fansTarget[d] * 0.88), fansMood: 58, ticketPrice: sim.refPrice(s) });
    normal.buildings.stadium.level = 5;
    sim.autoLineup(normal);
    sim.startMatch(normal);
    assert.ok(normal.match.attendance >= targets[d][0] && normal.match.attendance <= targets[d][1], `${d}: ${normal.match.attendance}`);
    assert.deepEqual([normal.match.venueLevel, normal.match.venueStyle, normal.match.capacity], [5, 0, 70000]);
    while (sim.stepMatch(normal));
    sim.finishMatch(normal);
    sim.autoLineup(normal);
    const { opponent } = sim.nextFixture(normal);
    sim.startMatch(normal);
    const { match } = normal;
    assert.equal(match.isHome, false);
    assert.deepEqual([match.venueLevel, match.venueStyle], [opponent.stadiumLevel, opponent.stadiumStyle]);
    assert.equal(match.capacity, [80, 500, 5000, 12000, 40000, 70000][match.venueLevel]);
    assert.ok(match.attendance > 0 && match.attendance <= match.capacity);
  }
  // Os três estilos aparecem e não mudam durante a temporada.
  const looks = (x) => x.teams.map((t) => [t.id, t.isPlayer ? 0 : t.stadiumLevel, t.stadiumStyle]);
  assert.equal(new Set(s.teams.map((t) => t.stadiumStyle)).size, 3);
  const before = looks(s);
  finishAs(s, 1);
  assert.deepEqual(looks(s), before);
});

// Save da primeira versão: 8 times em qualquer divisão e nada de estádio visitante.
function oldSave(division, seed) {
  const s = start(seed);
  s.season.division = division;
  for (const t of s.teams) { delete t.stadiumLevel; delete t.stadiumStyle; }
  return s;
}

test('migrate aceita save antigo no meio da temporada e da partida', () => {
  for (const [division, power] of [[0, 1], [2, 1], [2, 30], [3, 97], [5, 97]]) {
    let s = oldSave(division, `velho${division}${power}`);
    s.club.money = 1e6;
    sim.migrate(s);
    sim.autoLineup(s);
    sim.quickSim(s);          // o próximo jogo é fora
    sim.autoLineup(s);
    sim.startMatch(s);
    for (let i = 0; i < 5; i++) sim.stepMatch(s);
    for (const t of s.teams) { delete t.stadiumLevel; delete t.stadiumStyle; }
    delete s.match.venueLevel;
    delete s.match.venueStyle;
    s = sim.migrate(clone(s));
    const again = clone(s);
    assert.deepEqual(sim.migrate(again), s, 'migrar duas vezes não muda nada');
    const host = sim.teamById(s, s.match.homeId);
    assert.deepEqual([s.match.venueLevel, s.match.venueStyle], [host.stadiumLevel, host.stadiumStyle]);
    assert.ok(s.match.attendance <= s.match.capacity);
    assert.equal(sim.divisionInfo(s).teams, 8);
    assert.equal(sim.divisionInfo(s).rounds, 14);
    assert.equal(sim.divisionInfo(s).relegate, division ? 1 : 0);
    while (sim.stepMatch(s));
    assert.equal(sim.finishMatch(s).ok, true);
    checkState(s);
    const summary = finishAs(s, power);
    assert.equal(summary.relegated, division > 0 && summary.position === 8);
    sim.startNextSeason(s);
    assert.equal(s.teams.length, sim.DIVISIONS[s.season.division].teams);
    checkState(s);
  }
  for (const odd of [null, undefined, {}]) sim.migrate(odd);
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
      assert.equal(e.kind === null, ['kickoff', 'halftime', 'fulltime'].includes(e.type), `kind de ${e.type}`);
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
  assert.equal(types.size, 12, [...types].join());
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
      assert.equal(s.club.money, cash + summary.prize + r.sponsorBonus + r.tvQuota);      // a cota de TV entra na abertura da temporada
      assert.equal(s.season.division, division + (summary.promoted ? 1 : summary.relegated ? -1 : 0));
      assert.equal(s.season.number, n + 1);
      assert.ok(s.squad.every((p) => p.goals === 0 && p.apps === 0));
      assert.equal(s.season.fixtures.flat().every((g) => g.score === null), true);
      assert.deepEqual(sim.lineupIssues(s), []);
      checkState(s);
    }
  }
});

test('acesso, queda e título da Série A', () => {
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
  assert.match(world.season.summary.lines[0], /Campeão da Série A/);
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
  assert.equal(sim.stadiumCapacity(s), 500);
  assert.equal(s.finance.history.at(-1).expense.construction, info.next.cost + 7000);
  assert.ok(sim.weeklyForecast(s).income.store > 0);
  s.club.money = 1e9;
  assert.match(sim.buildingInfo(s, 'stadium').canUpgrade.reason, /Só a partir do Estadual/);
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

test('academia anuncia o mesmo bônus de energia que o reserva recupera na semana', () => {
  const jogo = start('evolucao-controle');
  assert.equal(sim.startMatch(jogo).ok, true);
  while (!jogo.match.finished) sim.stepMatch(jogo);
  const reserva = sim.playerById(jogo, jogo.match.bench[0]);
  assert.ok(reserva);
  reserva.energy = 50;   // longe do teto e sem gasto de energia em campo
  reserva.traits = [];
  let basica;
  const max = sim.buildingInfo(jogo, 'gym').maxLevel;
  for (let nivel = 0; nivel <= max; nivel++) {
    const s = clone(jogo);
    s.buildings.gym.level = nivel;
    assert.equal(sim.finishMatch(s).ok, true);
    const energia = sim.playerById(s, reserva.id).energy;
    if (nivel === 0) basica = energia;
    else {
      const efeito = sim.buildingInfo(s, 'gym').effectText;
      assert.equal(Number(efeito.match(/\+(\d+)/)?.[1]), energia - basica, efeito);
    }
  }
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

test('mercado mostra o prazo que o reforço assina, mesmo na temporada encerrada', () => {
  const fim = start('prazo-do-reforco');
  playSeason(fim);
  for (const [age, seasons] of [[30, 3], [31, 2], [32, 2], [33, 1]]) {
    const s = clone(fim);
    const [oferta] = s.market.listings;
    oferta.player.age = age;
    oferta.player.contract.seasons = 4 - seasons;
    s.club.money = oferta.price;
    const antes = clone(s);
    assert.equal(sim.signingSeasons(oferta.player), seasons);
    assert.deepEqual(s, antes);
    const compra = sim.buyPlayer(s, oferta.id);
    assert.equal(compra.ok, true);
    assert.equal(compra.player.contract.seasons, seasons);
    assert.equal(s.club.money, 0);
  }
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
        // Assunto do jogo que acabou ou do tribunal tem prazo e entra na hora; o resto espera três semanas. Só o mundo vivo tem terceira saída.
        const world = /^(torcida|juiz|briga):/.test(e.id);
        if (!world) assert.ok(week - last >= 3, `${e.id} depois de ${week - last}`);
        last = week;
        assert.ok(e.options.length === 2 || (world && e.options.length === 3));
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
