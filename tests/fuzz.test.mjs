import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { createRng, int, pick, random } from '../js/sim/rng.js';
import { checkState, clone, start } from './helpers.mjs';

// Gestor caótico: comandos aleatórios, certos e errados. Nada pode lançar erro, corromper ou travar.
test('comandos aleatórios por várias temporadas', () => {
  for (let run = 0; run < 25; run++) {
    const rng = createRng(`fuzz${run}`);
    let s = start(`fuzz${run}`);
    const anyId = () => pick(rng, s.squad).id;
    const actions = [
      () => sim.upgradeBuilding(s, pick(rng, [...sim.BUILDING_IDS, 'x'])),
      () => sim.buyPlayer(s, (s.market.listings.length ? pick(rng, s.market.listings) : {}).id),
      () => sim.sellPlayer(s, anyId()),
      () => sim.setStarter(s, int(rng, -1, 11), anyId()),
      () => sim.setFormation(s, pick(rng, Object.keys(sim.FORMATIONS))),
      () => sim.setMentality(s, pick(rng, sim.MENTALITIES)),
      () => sim.setTrainingFocus(s, pick(rng, sim.TRAINING)),
      () => sim.setTicketPrice(s, int(rng, -5, 600)),
      () => sim.resolveEvent(s, int(rng, 0, 2)),
      () => sim.substitute(s, anyId(), anyId()),
      () => sim.startNextSeason(s),
      () => sim.finishMatch(s),
      () => sim.autoLineup(s),
    ];
    let games = 0;
    let stuck = 0;
    while (games < 120) {
      for (let i = int(rng, 0, 6); i > 0; i--) {
        const r = pick(rng, actions)();
        assert.ok(r.ok === true || (r.ok === false && r.reason), 'resposta fora do padrão');
      }
      if (random(rng) < 0.3) s = clone(s);
      if (s.season.over) assert.equal(sim.startNextSeason(s).ok, true);
      if (sim.lineupIssues(s).length) sim.autoLineup(s);
      assert.deepEqual(sim.lineupIssues(s), []);
      const round = s.season.round;
      if (random(rng) < 0.5) assert.equal(sim.quickSim(s).ok, true);
      else {
        sim.startMatch(s);
        while (sim.stepMatch(s)) {
          if (random(rng) < 0.3) sim.substitute(s, pick(rng, s.match.onPitch), s.match.bench.length ? pick(rng, s.match.bench) : 'x');
          if (random(rng) < 0.05) s = clone(s);
          sim.teamStrength(s, 'club');
          sim.weeklyForecast(s);
        }
        assert.ok(s.match.events.length <= 26 && s.match.events.length >= 14);
        assert.equal(sim.finishMatch(s).ok, true);
      }
      games += 1;
      stuck = s.season.round === round ? stuck + 1 : 0;
      assert.equal(stuck, 0);
      checkState(s);
    }
  }
});
