// Entrada única da simulação (docs/CONTRATO.md, seções 3 e 4).
import { findPlayer, lineupStrength } from './lineup.js';
import { teamById } from './league.js';
import { mySectors } from './match.js';
import { teamNow } from './rivals.js';

export { DIVISIONS, FORMATIONS, MENTALITIES, TRAINING, BUILDING_IDS, POSITIONS, TACTICS, ROLES, TRAITS, INTENSITIES, COACH_PROFILES } from './constants.js';
export { newGame, migrate, setTrainingFocus, setTrainingIntensity } from './setup.js';
export { playerTeam, teamById, nextFixture, divisionInfo, leagueTable, recentForm } from './league.js';
export { listBuildings, buildingInfo, upgradeBuilding } from './buildings.js';
export { stadiumCapacity, weeklyForecast, setTicketPrice, priceLimits, refPrice } from './economy.js';
export { pitchSlots, subPreview, subAdvice, rotationAdvice, bands, autoSubs, setAutoSubs } from './swaps.js';
export { lineupIssues, lineupProblems, availablePlayers, squadLimits, setFormation, setStarter, autoLineup, setMentality, slotPositions } from './lineup.js';
export { buyPlayer, sellPlayer, sellPrice, signingSeasons } from './market.js';
export { resolveEvent } from './events.js';
export { startMatch, stepMatch, substitute } from './match.js';
export { finishMatch, quickSim } from './week.js';
export { startNextSeason } from './season.js';
export { chemistry, bond } from './bonds.js';
export { playerMood, playerSocial, setPlayerRole, setCaptain, talkOptions, talkToPlayer, teamTalkOptions, teamTalk } from './social.js';
export { tacticsInfo, setTactics } from './tactics.js';
export { scoutReport } from './rivals.js';
export { contractInfo, renewContract } from './contracts.js';      // respondOffer sai da memória do clube (history.js), que registra a venda e chama o de contracts.js
export { objectives, difficulty } from './board.js';
export { promotionBrief } from './brief.js';
export { debtInfo } from './debt.js';
export { playerFitness, squadReport } from './report.js';
export {
  SPONSOR_SLOTS, VENTURE_IDS, SECTORS, CLAUSES,
  sponsorSlots, sponsorOffers, counterOptions, commercialSummary, commercialAlerts, membersInfo, listVentures,
  acceptSponsor, declineSponsor, counterSponsor, dropSponsor, setMemberPrice, runMemberCampaign, buildVenture,
} from './commercial.js';
export { clubBranding } from './commercial-branding.js';

export const playerById = (state, id) => findPlayer(state, id);

export function teamStrength(state, teamId) {
  const team = teamById(state, teamId);
  if (!team) return null;
  // Com a bola rolando, vale quem está em campo.
  const s = !team.isPlayer ? teamNow(team) : state.match ? mySectors(state) : lineupStrength(state);
  const [atk, mid, def] = [s.atk, s.mid, s.def].map(Math.round);
  return { atk, mid, def, ovr: Math.round((s.atk + s.mid + s.def) / 3) };
}
export { worldInfo } from './world.js';
export { matchStakes } from './world-core.js';
export { supportersInfo, disciplineInfo, setSupport, setStandPolicy, talkToSupporters, appealPunishment } from './stands.js';
export { refereeInfo, refereeReport } from './referee.js';
// Briga em campo e confusão no apito final (docs/CONTRATO.md, seção 24).
export { fightRisk } from './fights.js';
export { matchCards, suspensionInfo, suspensions } from './bans.js';
export { liveRound, liveTable, matchFate } from './live.js';
export {
  pressInfo, pressFeed, matchPress, conferenceInfo, rumorMill, tvOffer, pressActions, pressCrew, pressForm, matchRatings,
  answerPress, skipConference, answerRumor, giveExclusive, setSilence, openTraining, respondTv,
} from './press.js';
// Memória do clube e caderno do pai (docs/LEGADO.md).
export {
  legacyInfo, fatherInfo, clubTimeline, trophyRoom, clubRecords, memorableGames, seasonAlbum, clubIdols, tenCandidates, shirtNumber, notebook, nextPage, legacyNotes,
  keepPage, retireShirt, giveTen, respondOffer,
} from './history.js';
// Gente do clube: quem é quem e quem assina cada recado (docs/ROSTOS.md). Só voz e presença.
export { STAFF_ROLES, staffInfo, staffMember, staffFor, staffForAlert } from './staff.js';
// Hora e tempo de cada jogo (docs/CLIMA.md). Só sabor: nenhum efeito em resultado, público ou dinheiro.
export { matchSky, clubSky, skyReport, sunTimes } from './weather.js';
export { mascotInfo, mascotOf } from './mascot.js';        // mascote do clube: identidade pura, derivada da semente e do clube (sem campo no save)
