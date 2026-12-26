// Base do mundo vivo: sorteio próprio, regras em vigor, fila de decisões e a importância de cada jogo.
import { BALANCE, PLAYER_TEAM_ID } from './constants.js';
import { createRng, hashString, random } from './rng.js';
import { addNews, book, clamp } from './util.js';
import { divisionInfo, divisionText, leagueTable, nextFixture, teamById } from './league.js';
import { BASE_RULES, FACTORS, VAR_FROM, WORLD_EVENTS } from './world-data.js';

// ---------- sorteio ----------
// Cada assunto tem o próprio gerador, derivado da semente do save, da temporada e da rodada: nada aqui gasta state.rng.
export const stream = (state, topic) => createRng(`${state.sim?.seed ?? 'antigo'}:mundo:${topic}`);
export const weekStream = (state, topic) => stream(state, `${topic}:${state.season.number}:${state.season.round}`);

// ---------- estado ----------
export function initWorld(state) {
  state.sim ??= {};
  state.world ??= {};
  const { world } = state;
  world.active ??= [];
  world.log ??= [];
  for (const e of world.log) e.kind ??= WORLD_EVENTS[e.id]?.kind ?? 'football';
  world.facts ??= null;          // o que aconteceu na última rodada (ver closeWorldWeek)
  const memo = (state.sim.world ??= {});
  memo.plan ??= null;            // { season, rounds }: rodadas em que o mundo se mexe nesta temporada
  memo.last ??= {};              // última temporada de cada evento
  memo.luck ??= 0;               // saldo de sorte: puxa o próximo sorteio para o outro lado
  memo.queue ??= [];             // decisões esperando a vez
  memo.asked ??= {};             // semana em que cada decisão apareceu
  memo.nextCase ??= 1;
  memo.report ??= null;          // arbitragem do último jogo
  memo.said ??= {};              // última frase usada de cada bloco
  memo.benched ??= {};           // árbitros na geladeira: { nome: semana em que voltam }
  refreshRules(state);
  return state;
}
export const memoOf = (state) => state.sim.world;
export const worldRules = (state) => state.world?.rules ?? BASE_RULES;

export function refreshRules(state) {
  const rules = { ...BASE_RULES, bannedSectors: [] };
  for (const { effects } of state.world.active) {
    for (const key of FACTORS) if (effects[key] !== undefined) rules[key] *= effects[key];
    for (const s of effects.bannedSectors ?? []) if (!rules.bannedSectors.includes(s)) rules.bannedSectors.push(s);
    if (effects.awayFans === false) rules.awayFans = false;
    if (effects.flares) rules.flares = effects.flares;
  }
  for (const key of FACTORS) rules[key] = Math.round(clamp(rules[key], 0.5, 1.6) * 1000) / 1000;
  rules.var = state.season.division >= VAR_FROM;
  state.world.rules = rules;
  return rules;
}

// ---------- efeitos comuns ----------
export const moveMood = (state, n) => { state.club.fansMood = clamp(Math.round(state.club.fansMood + n), 0, 100); };
export const moveReputation = (state, n) => { state.club.reputation = clamp(Math.round(state.club.reputation + n), 0, 100); };
export const moveSquad = (state, key, n) => { for (const p of state.squad) p[key] = clamp(Math.round(p[key] + n), 0, 100); };
export const moveSupporters = (state, { relation = 0, heat = 0 }) => {
  const s = state.supporters;
  if (!s) return;
  s.relation = clamp(Math.round(s.relation + relation), 0, 100);
  s.heat = clamp(Math.round(s.heat + heat), 0, 100);
};
export const pay = (state, amount) => { if (amount > 0) book(state, 'losses', -amount); };
export const gain = (state, amount) => { if (amount > 0) book(state, 'gains', amount); };
export const unit = (state) => BALANCE.eventMoney[state.season.division];
export const refTicket = (state) => BALANCE.refPrice[state.season.division];
export const lastGate = (state) => state.finance.history.find((w) => w.income.tickets > 0)?.income.tickets ?? 0;

// Escolhe uma frase sem repetir a última do mesmo bloco, com um sorteio só. Devolve o índice.
export function freshLine(state, rng, key, size) {
  const said = (memoOf(state).said ??= {});
  let i = Math.floor(random(rng) * size);
  if (size > 1 && i === said[key]) i = (i + 1) % size;
  said[key] = i;
  return i;
}

export const signed = (n) => `${n > 0 ? '+' : '-'}${Math.abs(n)}`;
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function tell(state, lines, kind, text) {
  lines?.push(text);
  addNews(state, kind, text);
}

// ---------- fila de decisões ----------
// urgent: é do jogo que acabou ou tem prazo; passa na frente e não espera o intervalo de três semanas (ver worldDilemma).
export function ask(state, id, data = {}, { weeks = 2, urgent = false } = {}) {
  const { queue } = memoOf(state);
  if (queue.some((q) => q.id === id)) return false;
  queue.push({ id, data, until: state.sim.week + weeks, urgent });
  return true;
}
export const askedRecently = (state, id, weeks) => {
  const memo = memoOf(state);
  return memo.queue.some((q) => q.id === id) || state.sim.week - (memo.asked[id] ?? -99) < weeks;
};

// ---------- rival ----------
// Todo clube tem o seu, e a rixa é dos dois. Fica de uma temporada para a outra enquanto os dois estiverem na mesma divisão.
export function ensureRivals(state) {
  const ids = new Set(state.teams.map((t) => t.id));
  for (const t of state.teams) {
    if (!t.rivalId || !ids.has(t.rivalId) || t.rivalId === t.id || teamById(state, t.rivalId).rivalId !== t.id) t.rivalId = null;
  }
  const seed = state.sim?.seed ?? 'antigo';
  const taste = (a, b) => (hashString(`${seed}:rival:${[a.id, b.id].sort().join('|')}`) % 1000) / 1000;
  const size = (t) => Math.log(Math.max(50, t.fans));
  const list = [...state.teams].sort((a, b) => (b.isPlayer ? 1 : 0) - (a.isPlayer ? 1 : 0));
  for (const team of list) {
    if (team.rivalId) continue;
    let best = null;
    for (const other of state.teams) {
      if (other === team || other.rivalId) continue;
      // Rixa nasce entre vizinhos de tamanho, com um empurrão do acaso.
      const score = taste(team, other) - (team.isPlayer ? 0 : Math.abs(size(team) - size(other)) * 0.5);
      if (!best || score > best.score) best = { other, score };
    }
    if (!best) continue;
    team.rivalId = best.other.id;
    best.other.rivalId = team.id;
  }
}

// ---------- jogo decisivo ----------
// O que ainda está aberto para um time nas rodadas finais.
function fightOf(state, table, teamId, left) {
  const { promote, relegate, teams } = divisionInfo(state);
  const row = table.find((r) => r.teamId === teamId);
  const reach = 3 * left;
  const near = Math.min(reach, 7);
  const pts = (pos) => table[pos - 1]?.pts ?? 0;
  // Uma vaga até a posição `line`: aberta se quem está dentro pode cair e quem está fora pode chegar.
  const open = (line) => (row.pos <= line ? row.pts - pts(line + 1) <= near : pts(line) - row.pts <= near);
  if (promote && open(promote)) return 'promotion';
  if (open(1)) return 'title';
  if (relegate && open(teams - relegate)) return 'relegation';
  return null;
}

const finalStretch = (total) => Math.max(3, Math.round(total * 0.15));

// Estado sem a rodada em andamento: a decisão é medida com a tabela de antes do jogo.
export function stakesOf(state, homeId, awayId, round) {
  const mine = homeId === PLAYER_TEAM_ID ? awayId : homeId;
  const me = teamById(state, PLAYER_TEAM_ID);
  const derby = me.rivalId === mine;
  const left = state.season.totalRounds - round;
  let decisive = null;
  if (left <= finalStretch(state.season.totalRounds) && round > 0) decisive = fightOf(state, leagueTable(state), PLAYER_TEAM_ID, left);
  const what = { title: 'Jogo do título', promotion: 'Jogo do acesso', relegation: 'Jogo contra a queda' }[decisive];
  const label = derby ? { title: 'Clássico do título', promotion: 'Clássico do acesso', relegation: 'Clássico contra a queda' }[decisive] ?? 'Clássico' : what ?? 'Jogo de campeonato';
  return { derby, decisive, label };
}

const STAKES_TEXT = {
  title: 'A taça está em jogo nestas rodadas.',
  promotion: 'O acesso está em jogo nestas rodadas.',
  relegation: 'A permanência na divisão está em jogo nestas rodadas.',
};

export function matchStakes(state) {
  const game = state.match ?? nextFixture(state);
  if (!game) return null;
  const s = state.match?.stakes ?? stakesOf(state, game.homeId, game.awayId, game.round);
  const rival = teamById(state, game.homeId === PLAYER_TEAM_ID ? game.awayId : game.homeId);
  const parts = [];
  if (s.derby) parts.push(`É o clássico contra o ${rival.name}: casa mais cheia, arquibancada mais quente.`);
  if (s.decisive) parts.push(STAKES_TEXT[s.decisive]);
  if (s.decisive === 'relegation' && game.homeId === PLAYER_TEAM_ID) parts.push('Em casa, a torcida abraça o time: o mando de campo pesa mais.');
  if (!parts.length) {
    const league = divisionText(state.season.division, 'de');
    parts.push([`Rodada comum ${league}: valem os três pontos.`, `Jogo de tabela ${league}: três pontos em disputa.`, `Mais uma rodada ${league}: quem vence soma três e segue a vida.`][(game.round ?? 0) % 3]);
  }
  return { derby: s.derby, decisive: s.decisive, label: s.label, text: parts.join(' ') };
}

