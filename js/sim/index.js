// Entrada única da simulação (docs/CONTRATO.md, seções 3 e 4).
import { findPlayer, lineupStrength } from './lineup.js';
import { teamById } from './league.js';
import { mySectors } from './match.js';

export { DIVISIONS, FORMATIONS, MENTALITIES, TRAINING, BUILDING_IDS, POSITIONS } from './constants.js';
export { newGame, migrate, setTrainingFocus } from './setup.js';
export { playerTeam, teamById, nextFixture, divisionInfo, leagueTable, recentForm } from './league.js';
export { listBuildings, buildingInfo, upgradeBuilding } from './buildings.js';
export { stadiumCapacity, weeklyForecast, setTicketPrice, priceLimits, refPrice } from './economy.js';
export { lineupIssues, availablePlayers, squadLimits, setFormation, setStarter, autoLineup, setMentality, slotPositions } from './lineup.js';
export { buyPlayer, sellPlayer, sellPrice } from './market.js';
export { resolveEvent } from './events.js';
export { startMatch, stepMatch, substitute } from './match.js';
export { finishMatch, quickSim } from './week.js';
export { startNextSeason } from './season.js';

export const playerById = (state, id) => findPlayer(state, id);

export function teamStrength(state, teamId) {
  const team = teamById(state, teamId);
  if (!team) return null;
  // Com a bola rolando, vale quem está em campo.
  const s = !team.isPlayer ? team : state.match ? mySectors(state) : lineupStrength(state);
  const [atk, mid, def] = [s.atk, s.mid, s.def].map(Math.round);
  return { atk, mid, def, ovr: Math.round((s.atk + s.mid + s.def) / 3) };
}
