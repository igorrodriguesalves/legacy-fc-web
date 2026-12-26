// Resolve uma posse por vez, só com números. Serve ao jogo narrado e aos outros da rodada (ADR-0003).
import { MATCH } from './constants.js';
import { random, chance } from './rng.js';
import { clamp } from './util.js';

const MENTALITY = {
  defensive: { atk: -5, def: 5 },
  balanced: { atk: 0, def: 0 },
  attacking: { atk: 5, def: -5 },
};

export function applyMentality(sector, mentality) {
  const m = MENTALITY[mentality];
  return { atk: sector.atk + m.atk, mid: sector.mid, def: sector.def + m.def };
}

export function applyRedCards(sector, reds) {
  return { atk: sector.atk - 4 * reds, mid: sector.mid - 5 * reds, def: sector.def - 5 * reds };
}

// sides: [mandante, visitante] com { atk, mid, def }.
// Devolve { type, side } com type: none | miss | save | goal | foul | yellow | red | injury | penalty*
export function resolvePossession(rng, sides, injuryFactor = [1, 1], homeEdge = MATCH.home) {
  const [home, away] = sides;
  const pHome = clamp(0.5 + homeEdge * 0.3 + (home.mid - away.mid) * MATCH.midfieldSlope, 0.22, 0.78);
  const side = random(rng) < pHome ? 0 : 1;
  const other = 1 - side;

  // Lesão: um dos dois times, conforme o risco de cada um.
  const hurt = random(rng) < 0.5 ? 0 : 1;
  if (chance(rng, MATCH.injury * injuryFactor[hurt])) return { type: 'injury', side: hurt, attack: side };

  if (chance(rng, MATCH.foul)) {
    const r = random(rng);
    if (r < MATCH.red) return { type: 'red', side: other, attack: side };
    if (r < MATCH.red + MATCH.yellow) return { type: 'yellow', side: other, attack: side };
    if (r < MATCH.red + MATCH.yellow + MATCH.penalty) {
      const k = random(rng);
      const type = k < MATCH.penaltyGoal ? 'penaltyGoal' : k < 0.92 ? 'penaltySave' : 'penaltyMiss';
      return { type, side, attack: side };
    }
    return { type: 'foul', side: other, attack: side };
  }

  const diff = sides[side].atk - sides[other].def;
  const homeFactor = side === 0 ? 1 + homeEdge : 1 - homeEdge;
  const pChance = clamp(MATCH.chance * Math.exp(MATCH.chanceSlope * diff) * homeFactor, 0.06, 0.7);
  if (!chance(rng, pChance)) return { type: 'none', side, attack: side };
  if (!chance(rng, MATCH.onTarget)) return { type: 'miss', side, attack: side };
  const pGoal = clamp(MATCH.conversion * Math.exp(MATCH.goalSlope * diff), 0.08, 0.65);
  return { type: chance(rng, pGoal) ? 'goal' : 'save', side, attack: side };
}

export function simulateScore(rng, homeTeam, awayTeam) {
  const score = [0, 0];
  const reds = [0, 0];
  const yellows = [0, 0];
  for (let i = 0; i < MATCH.possessions; i++) {
    const sides = [applyRedCards(homeTeam, reds[0]), applyRedCards(awayTeam, reds[1])];
    const { type, side } = resolvePossession(rng, sides);
    if (type === 'goal' || type === 'penaltyGoal') score[side] += 1;
    else if (type === 'red') reds[side] += 1;
    else if (type === 'yellow') {
      // Segundo amarelo do mesmo jogador é raro, mas acontece.
      if (chance(rng, yellows[side] / 11)) reds[side] += 1;
      else yellows[side] += 1;
    }
  }
  return score;
}
