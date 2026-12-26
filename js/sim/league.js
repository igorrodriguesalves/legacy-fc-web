import { hashString, shuffle } from './rng.js';
import { BALANCE, DIVISIONS, PLAYER_TEAM_ID } from './constants.js';

export const teamById = (state, id) => state.teams.find((t) => t.id === id) ?? null;
export const playerTeam = (state) => state.teams.find((t) => t.isPlayer);

// Regras da liga em andamento. Save antigo pode ter 8 times em qualquer divisão, com só o último caindo.
export function divisionInfo(state) {
  const { id, name, teams, promote, relegate } = DIVISIONS[state.season.division];
  const size = state.teams.length;
  return { id, name, teams: size, rounds: state.season.totalRounds, promote, relegate: size === teams ? relegate : Math.min(relegate, 1) };
}

// "do Estadual", "da Série D": o nome da divisão com a preposição e o artigo certos.
const ARTICLES = { o: ['a', 'o'], de: ['da', 'do'], em: ['na', 'no'], a: ['à', 'ao'], para: ['para a', 'para o'] };
export const divisionText = (index, prep = 'o') => `${ARTICLES[prep][DIVISIONS[index].id === 'estadual' ? 1 : 0]} ${DIVISIONS[index].name}`;

// Estádio do adversário: cada divisão tem dois níveis possíveis; torcida e força decidem.
export function stadiumLevelFor(team, division) {
  const [small, big] = BALANCE.awayLevels[division];
  const force = (team.atk + team.mid + team.def) / 3 - BALANCE.strength[division];
  return team.fans / BALANCE.teamFans[division] + force / 25 >= BALANCE.bigClub[division] ? big : small;
}

// Estilo do estádio (0 a 2): sorteio próprio do clube, sem gastar o gerador da partida. Seu estádio é sempre 0.
export const stadiumStyleFor = (state, team) => (team.isPlayer ? 0 : hashString(`${state.sim.seed}:estadio:${team.id}:${team.name}`) % 3);

// Turno e returno pelo método do círculo, para qualquer número par de times.
// Seu time estreia em casa e alterna o mando; os outros alternam, com raras sequências.
export function makeFixtures(rng, ids) {
  const others = shuffle(rng, ids.filter((id) => id !== PLAYER_TEAM_ID));
  const rounds = [];
  const n = ids.length;
  for (let r = 0; r < n - 1; r++) {
    const row = [PLAYER_TEAM_ID, ...others.slice(r), ...others.slice(0, r)];
    const games = [];
    for (let i = 0; i < n / 2; i++) {
      const a = row[i];
      const b = row[n - 1 - i];
      const aHome = i === 0 ? r % 2 === 0 : i % 2 === 1;
      games.push({ homeId: aHome ? a : b, awayId: aHome ? b : a, score: null });
    }
    rounds.push(games);
  }
  const second = rounds.map((games) => games.map((g) => ({ homeId: g.awayId, awayId: g.homeId, score: null })));
  return [...rounds, ...second];
}

export function nextFixture(state) {
  const { season } = state;
  if (season.over || season.round >= season.totalRounds) return null;
  const game = season.fixtures[season.round].find((g) => g.homeId === PLAYER_TEAM_ID || g.awayId === PLAYER_TEAM_ID);
  const isHome = game.homeId === PLAYER_TEAM_ID;
  return {
    round: season.round,
    homeId: game.homeId,
    awayId: game.awayId,
    isHome,
    opponent: teamById(state, isHome ? game.awayId : game.homeId),
  };
}

export function leagueTable(state) {
  const rows = new Map(state.teams.map((t) => [t.id, { pos: 0, teamId: t.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }]));
  const add = (row, gf, ga) => {
    row.p += 1;
    row.gf += gf;
    row.ga += ga;
    row.gd = row.gf - row.ga;
    if (gf > ga) row.w += 1;
    else if (gf === ga) row.d += 1;
    else row.l += 1;
    row.pts = row.w * 3 + row.d;
  };
  for (const games of state.season.fixtures) {
    for (const { homeId, awayId, score } of games) {
      if (!score) continue;
      add(rows.get(homeId), score[0], score[1]);
      add(rows.get(awayId), score[1], score[0]);
    }
  }
  // Pontos tirados pela federação por dívida fora de controle (DEBT.points): só do seu clube.
  const penalty = state.season.penalty ?? 0;
  if (penalty) {
    const mine = rows.get(PLAYER_TEAM_ID);
    mine.pts -= penalty;
    mine.penalty = penalty;
  }
  const table = [...rows.values()].sort((a, b) => b.pts - a.pts || b.w - a.w || b.gd - a.gd || b.gf - a.gf);
  table.forEach((row, i) => { row.pos = i + 1; });
  return table;
}

export const positionOf = (state, teamId) => leagueTable(state).find((r) => r.teamId === teamId).pos;

export function recentForm(state, teamId, n = 5) {
  const form = [];
  for (const games of state.season.fixtures) {
    const g = games.find((x) => x.homeId === teamId || x.awayId === teamId);
    if (!g?.score) continue;
    const diff = (g.score[0] - g.score[1]) * (g.homeId === teamId ? 1 : -1);
    form.push(diff > 0 ? 'W' : diff < 0 ? 'L' : 'D');
  }
  return n > 0 ? form.slice(-n) : [];
}
