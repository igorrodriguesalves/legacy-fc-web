import { BUILDING_IDS, PLAYER_TEAM_ID, TRAINING } from './constants.js';
import { STARTING_SQUAD, VARZEA_START } from './names.js';
import { createRng } from './rng.js';
import { addNews, emptyLedger, fail, nextId } from './util.js';
import { makeFixtures } from './league.js';
import { createPlayer } from './players.js';
import { autoLineup } from './lineup.js';
import { refreshMarket } from './market.js';
import { uniqueShort } from './season.js';

const color = (value, fallback) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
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
    season: { number: 1, division: 0, round: 0, totalRounds: 14, over: false, fixtures: [], summary: null },
    teams: [],
    squad: [],
    lineup: { formation: '4-4-2', starters: [], mentality: 'balanced' },
    training: { focus: 'balanced' },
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
    },
  };
  const shorts = new Set([short]);
  state.teams = [
    { id: PLAYER_TEAM_ID, name, short, colors: { ...palette }, atk: 1, mid: 1, def: 1, fans: 120, isPlayer: true },
    ...VARZEA_START.map((t) => ({
      id: nextId(state, 't'),
      name: t.name,
      short: uniqueShort(t.short, shorts),
      colors: { ...t.colors },
      atk: t.atk,
      mid: t.mid,
      def: t.def,
      fans: t.fans,
      isPlayer: false,
    })),
  ];
  state.squad = STARTING_SQUAD.map((p) => createPlayer(state, p));
  state.season.fixtures = makeFixtures(state.rng, state.teams.map((t) => t.id));
  autoLineup(state);
  refreshMarket(state, false);
  addNews(state, 'club', `Nasce o ${name}. A estreia na Várzea é em casa, no terreno herdado.`);
  addNews(state, 'story', 'Seu pai foi um craque que a cidade nunca esqueceu. Ele deixou um terreno, R$ 30.000 e um bilhete: "O campo é seu. Faça dele um clube."');
  return state;
}

// Versão 1 é a única: devolve o mesmo objeto.
export function migrate(state) {
  if (!state || typeof state !== 'object') return state;
  state.version ??= 1;
  return state;
}

export function setTrainingFocus(state, focus) {
  if (!TRAINING.includes(focus)) return fail('Foco de treino desconhecido.');
  state.training.focus = focus;
  return { ok: true };
}
