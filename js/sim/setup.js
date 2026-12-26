import { BALANCE, BUILDING_IDS, DEFAULT_TACTICS, DIVISIONS, INTENSITIES, LIFE, PLAYER_TEAM_ID, TRAINING } from './constants.js';
import { STARTING_SQUAD, VARZEA_START } from './names.js';
import { createRng } from './rng.js';
import { addNews, emptyLedger, fail, nextId } from './util.js';
import { makeFixtures, stadiumLevelFor, stadiumStyleFor, teamById } from './league.js';
import { createPlayer, giveLife } from './players.js';
import { autoLineup, syncTeam } from './lineup.js';
import { changeBond } from './bonds.js';
import { ensureCaptain, naturalRole } from './social.js';
import { cleanTactics } from './tactics.js';
import { ensureRival } from './rivals.js';
import { setObjective } from './board.js';
import { liveFields, refreshTeamwork } from './match.js';
import { capacityOf } from './economy.js';
import { refreshMarket } from './market.js';
import { uniqueShort } from './season.js';
import { initCommercial } from './commercial.js';
import { initLivingWorld } from './world-hooks.js';
import { initPress } from './press-hooks.js';
import { assignSponsors, matchBranding } from './commercial-branding.js';
import { initHistory } from './history.js';
import { initStaff } from './staff.js';

const color =(value, fallback) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
const letters = (text) => text.normalize('NFD').replace(/[^a-z]/gi, '').toUpperCase();

export function newGame({ clubName, shortName, colors, seed } = {}) {
  const name = String(clubName ?? '').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Legacy FC';
  const short = (letters(String(shortName ?? '')) || letters(name)).slice(0, 3).padEnd(3, 'F');
  const palette = { primary: color(colors?.primary, '#0b7a80'), secondary: color(colors?.secondary, '#f2c14e') };
  const usedSeed = seed ?? Date.now();
  const state = {
    version: 1,
    rng: createRng(usedSeed),
    club: { name, short, colors: palette, money: 30000, fans: 120, fansMood: 60, reputation: 5, ticketPrice: 10 },
    season: { number: 1, division: 0, round: 0, totalRounds: 0, over: false, fixtures: [], summary: null },
    teams: [],
    squad: [],
    lineup: { formation: '4-4-2', starters: [], mentality: 'balanced', tactics: { ...DEFAULT_TACTICS }, captainId: null },
    training: { focus: 'balanced', intensity: 'normal' },
    bonds: {},
    offers: [],
    talks: { used: 0, max: LIFE.talksPerWeek },
    settings: { autoSubs: false },
    lastWeek: null,          // { season, round, recovered, hurt } da última rodada fechada
    board: { objective: { target: 4, text: 'Terminar entre os 4 primeiros' }, confidence: 60 },
    buildings: Object.fromEntries(BUILDING_IDS.map((id) => [id, { level: 0, buildWeeksLeft: 0 }])),
    market: { listings: [] },
    finance: { history: [] },
    news: [],
    match: null,
    pendingEvent: null,
    stats: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0, bestDivision: 0 },
    // Interno da SIM: contadores e lançamentos ainda não fechados.
    sim: {
      seed: String(usedSeed),
      nextId: 1,
      week: 0,
      lastEventWeek: 0,
      recentEvents: [],
      doneEvents: [],
      ledger: emptyLedger(),
      bailoutSeason: 0,
      worldTitles: 0,
      titleHeat: 0,          // perseguição dos rivais na Série A (BALANCE.titleChase)
      promotedSeason: 0,     // temporada em que chegou por acesso, e por queda
      relegatedSeason: 0,
      debt: { warned: 0, sale: -99, points: 0 },   // degraus da dívida já cobrados (DEBT): temporada do aviso, semana da última venda, temporada da perda de pontos
      redWeeks: 0,           // semanas seguidas no vermelho
      localSeason: 0,        // temporada da última faixa de ocasião (NETS.localWeeks)
      loanWeek: -99,         // semana da última oferta de empréstimo de emergência
    },
  };
  const shorts = new Set([short]);
  state.teams = [
    { id: PLAYER_TEAM_ID, name, short, colors: { ...palette }, atk: 1, mid: 1, def: 1, fans: 120, isPlayer: true },
    ...VARZEA_START.slice(0, DIVISIONS[0].teams - 1).map((t) => ({
      id: nextId(state, 't'),
      name: t.name,
      short: uniqueShort(t.short, shorts),
      colors: { ...t.colors },
      atk: t.atk + BALANCE.firstSeason,
      mid: t.mid + BALANCE.firstSeason,
      def: t.def + BALANCE.firstSeason,
      fans: t.fans,
      stadiumLevel: stadiumLevelFor(t, 0),
      isPlayer: false,
    })),
  ];
  for (const team of state.teams) {
    team.stadiumStyle = stadiumStyleFor(state, team);
    ensureRival(state, team);
  }
  state.squad = STARTING_SQUAD.map((p) => createPlayer(state, p));
  for (const p of state.squad) p.role = naturalRole(state, p);
  ensureCaptain(state);
  state.season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  state.season.totalRounds = state.season.fixtures.length;
  autoLineup(state);
  setObjective(state);
  refreshMarket(state, false);
  addNews(state, 'club', `Nasce o ${name}. A estreia na Várzea é em casa, no terreno herdado.`);
  addNews(state, 'story', 'Seu pai foi um craque que a cidade nunca esqueceu. Ele deixou um terreno, R$ 30.000 e um bilhete: "O campo é seu. Faça dele um clube."');
  initCommercial(state);
  assignSponsors(state);
  initLivingWorld(state);
  initPress(state);
  initHistory(state);      // memória do clube e caderno do pai (docs/LEGADO.md)
  initStaff(state);        // gente do clube: nome, jeito e rosto, sem efeito em conta (docs/ROSTOS.md)
  return state;
}

// Completa o que falta em saves de versões anteriores, sem mexer na temporada em andamento.
// A liga antiga (8 times em qualquer divisão) só ganha o tamanho novo na virada seguinte.
export function migrate(state) {
  if (!state || typeof state !== 'object') return state;
  state.version ??= 1;
  if (!state.season || !Array.isArray(state.teams)) return state;
  state.season.totalRounds ??= state.season.fixtures.length;
  for (const team of state.teams) {
    team.stadiumLevel ??= team.isPlayer ? state.buildings.stadium.level : stadiumLevelFor(team, state.season.division);
    team.stadiumStyle ??= stadiumStyleFor(state, team);
  }
  migrateBooks(state);
  migrateLife(state);
  migrateBalance(state);
  (state.settings ??= {}).autoSubs ??= false;
  state.lastWeek ??= null;
  const { match } = state;
  if (match) {
    const home = teamById(state, match.homeId);
    if (match.venueLevel === undefined) {
      match.venueLevel = home.stadiumLevel;
      match.capacity = capacityOf(match.venueLevel);
      match.attendance = Math.min(match.attendance, match.capacity);
    }
    match.venueStyle ??= home.stadiumStyle;
    migrateMatch(state);
  }
  // v1.3 e v1.4: contratos, sócios, negócios e a marca de cada clube. Precisa de tudo que vem antes.
  initCommercial(state);
  assignSponsors(state);
  if (match) match.branding ??= matchBranding(state);
  initLivingWorld(state);
  initPress(state);
  initHistory(state);      // save de antes da memória: começa do que o estado ainda sabe
  initStaff(state);        // save de antes da gente do clube: as mesmas pessoas que um jogo novo teria
  return state;
}

// Balanço final: perseguição na Série A, marcas de acesso e queda e degraus da dívida. O save antigo recebe a liga nova
// (pelotão, clubes em crise, cota de TV) só na virada seguinte; a temporada em andamento fica como estava.
function migrateBalance(state) {
  const { sim } = state;
  sim.titleHeat ??= Math.min(BALANCE.titleChase.cap, (sim.worldTitles ?? 0) * BALANCE.titleChase.step);
  sim.promotedSeason ??= 0;
  sim.relegatedSeason ??= 0;
  sim.debt ??= { warned: 0, sale: -99, points: 0 };
  sim.redWeeks ??= 0;
  sim.localSeason ??= 0;
  sim.loanWeek ??= -99;
}

// Linhas novas do extrato: multas, receitas avulsas e outras despesas. Semana antiga fica com zero nelas; o que já estava somado não se separa.
function migrateBooks(state) {
  for (const { income, expense } of state.finance?.history ?? []) {
    income.extras ??= 0;
    income.tv ??= 0;
    expense.fines ??= 0;
    expense.misc ??= 0;
  }
  if (state.sim?.ledger) { state.sim.ledger.fines ??= 0; state.sim.ledger.tv ??= 0; }
}

// v1.2: personalidade, contrato, entrosamento, tática, diretoria e treinadores em save antigo.
function migrateLife(state) {
  const known = new Map(STARTING_SQUAD.map((p) => [p.name, p]));
  state.sim ??= {};
  state.sim.seed ??= 'antigo';
  state.lineup.tactics = cleanTactics(state.lineup.tactics);
  if (!INTENSITIES.includes(state.training.intensity)) state.training.intensity = 'normal';
  state.bonds ??= {};
  state.offers ??= [];
  state.talks ??= { used: 0, max: LIFE.talksPerWeek };
  const fresh = state.squad.filter((p) => !p.role);
  for (const p of [...state.squad, ...state.market.listings.map((l) => l.player)]) {
    const origin = known.get(p.name);
    if (!p.traits && origin && origin.nick === p.nick) p.traits = origin.traits.slice();
    const old = !p.contract;
    giveLife(state, p);
    // Ninguém perde meio time de surpresa logo depois de atualizar.
    if (old && p.contract.seasons === 1 && p.age < 33) p.contract.seasons = 2;
  }
  if (fresh.length) {
    for (const p of fresh) p.role = naturalRole(state, p);
    // Quem já vinha jogando junto não começa como estranho.
    const eleven = state.lineup.starters.filter((id) => fresh.some((p) => p.id === id && p.apps >= 3));
    for (let i = 0; i < eleven.length; i++) for (let j = i + 1; j < eleven.length; j++) changeBond(state, eleven[i], eleven[j], 12);
  }
  if (state.lineup.captainId === undefined) state.lineup.captainId = null;
  ensureCaptain(state);
  for (const team of state.teams) ensureRival(state, team);
  if (!state.board) {
    state.board = { objective: null, confidence: 60 };
    if (!state.match) syncTeam(state);
    setObjective(state);
  }
}

function migrateMatch(state) {
  const { match } = state;
  match.teamTalk ??= { pre: true, half: false };
  match.opp ??= { mentality: teamById(state, match.isHome ? match.awayId : match.homeId).style.mentality, changes: 0 };
  if (match.sim.enter) return;
  const { sim } = match;
  Object.assign(sim, liveFields(sim.slots.map((s) => s.id)));
  // A versão antiga não guardava quando cada um entrou: vale o jogo inteiro para quem está em campo.
  delete sim.enter.null;
  delete sim.place.null;
  for (const id of sim.injured) if (sim.enter[id] !== undefined) sim.leave[id] = sim.possession;
  refreshTeamwork(state);
}

export function setTrainingIntensity(state, intensity) {
  if (!INTENSITIES.includes(intensity)) return fail('Intensidade de treino desconhecida.');
  state.training.intensity = intensity;
  return { ok: true };
}

export function setTrainingFocus(state, focus) {
  if (!TRAINING.includes(focus)) return fail('Foco de treino desconhecido.');
  state.training.focus = focus;
  return { ok: true };
}
