import { shuffle } from './rng.js';
import { PLAYER_TEAM_ID } from './constants.js';

export const teamById = (state, id) => state.teams.find((t) => t.id === id) ?? null;
export const playerTeam = (state) => state.teams.find((t) => t.isPlayer);

// Turno e returno pelo método do círculo; seu time estreia em casa e alterna o mando.
export function makeFixtures(rng, ids) {
  const others = shuffle(rng, ids.filter((id) => id !== PLAYER_TEAM_ID));
  const rounds = [];
  for (let r = 0; r < 7; r++) {
    const row = [PLAYER_TEAM_ID, ...others.slice(r), ...others.slice(0, r)];
    const games = [];
    for (let i = 0; i < 4; i++) {
      const a = row[i];
      const b = row[7 - i];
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
