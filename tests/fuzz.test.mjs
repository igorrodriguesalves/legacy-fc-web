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
    const anyOffer = () => pick(rng, [...s.sponsors.offers.map((o) => o.id), 'x']);
    const actions = [
      () => sim.upgradeBuilding(s, pick(rng, [...sim.BUILDING_IDS, 'x'])),
      () => sim.buyPlayer(s, (s.market.listings.length ? pick(rng, s.market.listings) : {}).id),
      () => sim.sellPlayer(s, anyId()),
      () => sim.setStarter(s, int(rng, -1, 11), anyId()),
      () => sim.setFormation(s, pick(rng, Object.keys(sim.FORMATIONS))),
      () => sim.setMentality(s, pick(rng, sim.MENTALITIES)),
      () => sim.setTrainingFocus(s, pick(rng, sim.TRAINING)),
      () => sim.setTicketPrice(s, int(rng, -5, 600)),
      () => sim.resolveEvent(s, int(rng, 0, 3)),
      () => sim.substitute(s, anyId(), anyId()),
      () => sim.startNextSeason(s),
      () => sim.finishMatch(s),
      () => sim.autoLineup(s),
      () => sim.setTactics(s, { [pick(rng, ['style', 'pressing', 'line', 'tempo', 'x'])]: pick(rng, ['high', 'low', 'direct', 'fast', 'deep', 'counter', 'normal']) }),
      () => sim.setCaptain(s, anyId()),
      () => sim.setTrainingIntensity(s, pick(rng, [...sim.INTENSITIES, 'x'])),
      () => sim.setPlayerRole(s, anyId(), pick(rng, sim.ROLES).id),
      () => sim.talkToPlayer(s, anyId(), pick(rng, ['praise', 'demand', 'promise', 'patience', 'peace', 'x'])),
      () => sim.teamTalk(s, pick(rng, ['fire', 'calm', 'believe', 'respect', 'scold', 'x'])),
      () => sim.renewContract(s, anyId()),
      () => sim.respondOffer(s, s.offers[0]?.id ?? 'x', random(rng) < 0.5),
      () => sim.acceptSponsor(s, anyOffer()),
      () => sim.acceptSponsor(s, anyOffer()),
      () => sim.declineSponsor(s, anyOffer()),
      () => sim.counterSponsor(s, anyOffer(), pick(rng, ['money', 'shorter', 'bonus', 'no-clause', 'x'])),
      () => sim.dropSponsor(s, pick(rng, [...Object.values(s.sponsors.slots).flat().filter(Boolean).map((d) => d.id), 'x'])),
      () => sim.setMemberPrice(s, pick(rng, [int(rng, -5, 300), NaN, '20'])),
      () => sim.runMemberCampaign(s),
      () => sim.setSupport(s, pick(rng, ['tickets', 'travel', 'instruments', 'x']), random(rng) < 0.6),
      () => sim.setStandPolicy(s, pick(rng, ['flares', 'organized', 'x']), pick(rng, ['tolerate', 'ban', 'welcome', 'restrict'])),
      () => sim.talkToSupporters(s, pick(rng, ['listen', 'peace', 'party', 'drums', 'smoke', 'x'])),
      () => sim.appealPunishment(s, s.discipline.pending[0]?.id ?? 'x'),
      () => sim.buildVenture(s, pick(rng, [...sim.VENTURE_IDS, 'x'])),
    ];
    const look = () => {
      sim.worldInfo(s); sim.supportersInfo(s); sim.disciplineInfo(s); sim.matchStakes(s); sim.refereeInfo(s); sim.refereeReport(s); sim.liveRound(s, 40); sim.liveTable(s);
      sim.squadReport(s); sim.scoutReport(s); sim.chemistry(s); sim.tacticsInfo(s); sim.objectives(s);
      const id = anyId();
      sim.playerMood(s, id); sim.playerFitness(s, id); sim.playerSocial(s, id); sim.contractInfo(s, id); sim.talkOptions(s, id);
      sim.teamTalkOptions(s, 'pre'); sim.teamTalkOptions(s, 'half');
      sim.sponsorSlots(s); sim.sponsorOffers(s).forEach((o) => sim.counterOptions(s, o.id)); sim.commercialSummary(s); sim.commercialAlerts(s); sim.membersInfo(s); sim.listVentures(s); sim.clubBranding(s);
    };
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
          if (random(rng) < 0.2) look();
          if (random(rng) < 0.2) sim.setTactics(s, { pressing: pick(rng, sim.TACTICS.pressing) });
          if (random(rng) < 0.5) sim.teamTalk(s, pick(rng, ['focus', 'scold', 'praise', 'encourage']));
        }
        assert.ok(s.match.events.length <= 26 && s.match.events.length >= 14);
        assert.equal(sim.finishMatch(s).ok, true);
      }
      games += 1;
      stuck = s.season.round === round ? stuck + 1 : 0;
      assert.equal(stuck, 0);
      checkState(s);
      look();
    }
  }
});
