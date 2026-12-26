// Ligação do mundo vivo com o resto da simulação: é só daqui que setup, match, week, season e events importam (docs/EVENTOS.md, roteiro da fase B).
import { MATCH, PLAYER_TEAM_ID } from './constants.js';
import { int } from './rng.js';
import { addNews, brl, fail } from './util.js';
import { teamById } from './league.js';
import { findPlayer, syncTeam } from './lineup.js';
import { ensureRivals, initWorld, memoOf, pay, refreshRules, stakesOf, stream } from './world-core.js';
import { eventsWeek, MUNDO_DILEMMAS, planSeason } from './world.js';
import { closeStands, courtWeek, crowdIncident, crowdScript, initStands, moodOfMatch, STAND_DILEMMAS, standsSeason, standsWeek } from './stands.js';
import { closeReferee, pickReferee, REF_DILEMMAS, refereeCall, refereeReport, refereeScript } from './referee.js';
import { drawOthers } from './live.js';
import { closeFights, FIGHT_DILEMMAS, fightsSeason } from './fights.js';
import { initFights } from './bans.js';

const sideIndex = (side) => (side === 'home' ? 0 : 1);

// ---------- criação e save antigo ----------
// Idempotente: completa o que falta e não mexe no que existe. Precisa de teams, season, club, buildings e sim.
export function initLivingWorld(state) {
  initWorld(state);
  initFights(state);
  initStands(state);
  ensureRivals(state);
  if (memoOf(state).plan?.season !== state.season.number) planSeason(state);
  if (state.match && !state.match.others) openMatch(state);
  return state;
}

// ---------- partida ----------
// Fim de startMatch (ou de migrate, com partida salva por versão antiga): importância, clima, árbitro, roteiro e os outros jogos.
export function openMatch(state) {
  const { match } = state;
  match.stakes = stakesOf(state, match.homeId, match.awayId, match.round);
  match.atmosphere = moodOfMatch(state, match, match.stakes);
  match.referee = pickReferee(state, match.round);
  match.incidents = [];
  if (match.atmosphere.closedDoors) match.attendance = 0;
  const key = `${state.season.number}:${match.round}`;
  const rng = stream(state, `partida:${key}`);
  const later = (x) => x.minute > match.minute;      // partida retomada: o que já passou, passou
  match.sim.world = {
    rng,
    crowd: crowdScript(state, stream(state, `arquibancada:${key}`)).filter(later),
    calls: refereeScript(state, stream(state, `apito:${key}`)).filter(later),
    armed: null,                                      // gol a anular: { item, until }
    noTalk: false,
  };
  // Treinador suspenso: o auxiliar comanda, sem preleção e com menos trocas.
  if (state.discipline.touchlineBan > 0) {
    match.teamTalk = { pre: true, half: true };
    match.subsLeft = Math.min(match.subsLeft, 3);
    match.sim.world.noTalk = true;
  }
  match.others = drawOthers(state);
  return match;
}

// Espaço para o intervalo, o apito final e um lance da jogada em andamento (teto de MATCH.maxEvents).
const room = (match) => match.events.filter((e) => e.type !== 'sub').length < MATCH.maxEvents - (match.half === 1 ? 5 : 3);

function push(state, event) {
  const { match } = state;
  const out = { minute: match.minute, type: 'miss', side: null, playerId: null, playerName: '', text: '', kind: null, ...event, score: match.score.slice() };
  match.incidents.push({ ...out.incident });         // cópia: no save, cada objeto mora num lugar só (o lance guarda o dele)
  match.events.push(out);
  return out;
}

const names = (state) => ({ home: teamById(state, state.match.homeId).name, away: teamById(state, state.match.awayId).name });

/* Chamar antes de cada posse. Devolve um lance pronto, já em match.events, ou null.
   expel(sideIndex, player, second): expulsão de match.js. */
export function worldStep(state, expel) {
  const { match } = state;
  const w = match?.sim.world;
  if (!w || match.finished || match.sim.stage !== 'play' || !match.events.length || !room(match)) return null;
  const due = (list) => list[0] && list[0].minute <= match.minute;
  if (due(w.crowd)) {
    const incident = crowdIncident(state, w.rng, w.crowd.shift(), match.minute, names(state));
    return push(state, { type: 'incident', side: incident.side, kind: incident.kind, text: incident.text, incident });
  }
  if (w.armed && match.minute >= w.armed.until) {
    // Ninguém marcou nesse meio-tempo: a jogada anulada acontece agora.
    const { item } = w.armed;
    w.armed = null;
    return play(state, item, expel);
  }
  if (!due(w.calls)) return null;
  const item = w.calls.shift();
  // Gol que será anulado: espera um gol de verdade por alguns minutos, para o lance tirar mesmo um gol do placar.
  if (item.call === 'goal-off' && item.video !== 'fixed' && !w.armed) {
    w.armed = { item, until: Math.min(89, match.minute + int(w.rng, 20, 42)) };
    return null;
  }
  return play(state, item, expel);
}

function play(state, item, expel) {
  const { match } = state;
  const w = match.sim.world;
  const side = sideIndex(item.side);
  const mine = side === (match.isHome ? 0 : 1);
  // Ninguém fica com time de pelada: sem terceira expulsão.
  if (item.call === 'red' && item.video !== 'fixed' && (mine ? match.onPitch.length : 11 - match.sim.oppReds) <= 9) return null;
  const c = refereeCall(state, item, w.rng);
  if (c.shot !== null) {
    match.stats.shots[side] += 1;
    if (c.shot) match.stats.onTarget[side] += 1;
  }
  if (c.goal) {
    match.score[side] += 1;
    if (mine) c.player.goals += 1;
  }
  if (c.red) expel(side, c.player);
  if (c.yellow) {
    if (!mine) c.player.yellow = true;
    else if (!match.sim.yellows.includes(c.player.id)) match.sim.yellows.push(c.player.id);
  }
  stir(state, c.incident);
  return push(state, { type: c.type, side: c.side, playerId: c.player.id ?? null, playerName: c.player.nick || c.player.name, text: c.text, kind: c.kind, incident: c.incident });
}

// Erro contra o time da casa esquenta a arquibancada: pode voar copo.
function stir(state, incident) {
  const { match } = state;
  const w = match.sim.world;
  if (!incident.error || incident.favors !== 'away' || match.atmosphere.closedDoors) return;
  if (w.crowd.length || match.incidents.some((i) => i.kind.startsWith('crowd:') && i.stops)) return;
  if (int(w.rng, 1, 100) <= 6 + match.atmosphere.tension * 14) w.crowd.push({ kind: 'crowd:objects', side: 'home', minute: match.minute + 1 });
}

// Chamar com o lance que a partida acabou de devolver: se havia um gol a anular, ele deixa de valer aqui.
export function afterStep(state, event) {
  const { match } = state;
  const w = match?.sim.world;
  if (!event || event.type !== 'goal' || event.incident || !w?.armed || event.side !== w.armed.item.side || event.kind === 'penalty' || event.kind === 'free-kick') return event;
  const side = sideIndex(event.side);
  const mine = side === (match.isHome ? 0 : 1);
  const scorer = mine ? findPlayer(state, event.playerId) : match.sim.oppPlayers.find((p) => p.name === event.playerName);
  if (!scorer) return event;
  const { item } = w.armed;
  w.armed = null;
  const c = refereeCall(state, item, w.rng, scorer);
  match.score[side] -= 1;
  match.stats.onTarget[side] = Math.max(0, match.stats.onTarget[side] - 1);
  if (mine) scorer.goals = Math.max(0, scorer.goals - 1);
  c.incident.undone = true;                          // tirou do placar um gol que a partida já tinha dado
  Object.assign(event, { type: 'miss', kind: c.kind, text: c.text, score: match.score.slice(), incident: c.incident });
  match.incidents.push({ ...c.incident });
  stir(state, c.incident);
  return event;
}

// ---------- fechamento ----------
// Peso de cada ocorrência da sua torcida para o patrocinador com cláusula de imagem: 1 leve, 2 séria, 3 grave.
const SEVERITY = { 'crowd:flares': 1, 'crowd:chant': 1, 'crowd:objects': 2, 'crowd:invasion': 2, 'crowd:brawl': 3 };

/* Em finishMatch, com a rodada já virada e state.match ainda de pé: depois de updateSquad (o gancho do expulso já existe) e de updateFans.
   ctx = { diff }. Mexe em humor, energia e moral; multa e recurso entram por sim.ledger.losses, como todo gasto fora do fechamento.
   Guarda os fatos da rodada em state.world.facts (a imprensa lê dali) e devolve
   { cost, rules: { before, after } | null, incidents: [{ kind, severity }], facts }: o que o comercial e o relatório precisam saber da semana. */
export function closeWorldWeek(state, { diff }, lines) {
  const { match } = state;
  const before = structuredClone(state.world.rules);
  const closed = state.discipline.closedDoors;
  const mood = state.club.fansMood;
  closeStands(state, lines);
  closeReferee(state, lines);
  const fights = closeFights(state, { diff }, lines);      // antes do tribunal: a briga de hoje abre processo hoje
  const court = courtWeek(state, lines);
  const { cost } = standsWeek(state, { diff, derby: match.stakes.derby }, lines);
  const events = eventsWeek(state, lines);
  const mine = match.isHome ? 'home' : 'away';
  const incidents = match.incidents.filter((i) => SEVERITY[i.kind] && i.side === mine && !i.allowed).map((i) => ({ kind: i.kind, severity: i.kind === 'crowd:brawl' && (memoOf(state).brawls ?? []).length < 2 ? 2 : SEVERITY[i.kind] }));      // a primeira briga arranha a imagem; a segunda pesa
  if (match.incidents.some((i) => i.kind === 'fight:final' && i.cards.some((c) => c.side === mine))) incidents.push({ kind: 'fight:final', severity: 2 });
  if (state.discipline.closedDoors > closed) incidents.push({ kind: 'closed-doors', severity: 3 });
  const after = state.world.rules;
  const changed = JSON.stringify(before) !== JSON.stringify(after);
  const { round, homeId, awayId, isHome, score, attendance, stakes, atmosphere } = match;
  state.world.facts = structuredClone({
    season: state.season.number, round,
    match: { homeId, awayId, isHome, score, attendance, stakes, closedDoors: atmosphere.closedDoors, incidents: match.incidents },
    referee: refereeReport(state), court, events, fights, mood: state.club.fansMood - mood,
  });
  return { cost, rules: changed ? { before, after } : null, incidents, facts: state.world.facts };
}

// Fim de startNextSeason, com times, tabela e divisão novos.
export function seasonWorld(state, lines) {
  refreshRules(state);
  standsSeason(state);
  const before = state.teams.find((t) => t.isPlayer).rivalId;
  ensureRivals(state);
  planSeason(state);
  memoOf(state).queue = [];
  fightsSeason(state, lines);
  const { rivalId } = state.teams.find((t) => t.isPlayer);
  const pair = [rivalId, PLAYER_TEAM_ID];
  const round = state.season.fixtures.findIndex((games) => games.some((g) => pair.includes(g.homeId) && pair.includes(g.awayId)));
  const rival = teamById(state, rivalId);
  const line = `${before === rivalId ? 'O clássico da temporada continua o mesmo' : 'O clássico da temporada tem adversário novo'}: ${rival.name}, na rodada ${round + 1}.`;
  lines?.push(line);
  addNews(state, 'club', line);
}

// ---------- decisões ----------
// Procura na hora, e não na carga do módulo: a importação em círculo com match.js ainda pode estar pela metade.
const dilemma = (id) => MUNDO_DILEMMAS[id] ?? STAND_DILEMMAS[id] ?? REF_DILEMMAS[id] ?? FIGHT_DILEMMAS[id];
export const isWorldEvent = (id) => typeof id === 'string' && /^(mundo|torcida|juiz|briga):/.test(id);
const GAP = 3;      // semanas entre um dilema e outro, a mesma regra de maybeEvent

/* A próxima decisão da fila, no formato de pendingEvent, ou null. Divide o calendário (sim.lastEventWeek) com os dilemas do vestiário e do comercial:
   a que pode esperar respeita as três semanas; a urgente (o jogo que acabou, a sentença com prazo) entra na hora e empurra as outras. */
export function worldDilemma(state) {
  const memo = memoOf(state);
  const { sim } = state;
  if (state.pendingEvent || state.match || state.season.over) return null;
  memo.queue = memo.queue.filter((q) => q.until >= sim.week);
  const list = [...memo.queue].sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  for (const q of list) {
    if (!q.urgent && sim.week - (sim.lastEventWeek ?? 0) < GAP) continue;
    memo.queue = memo.queue.filter((x) => x !== q);
    const def = dilemma(q.id);
    if (!def || (def.valid && !def.valid(state, q.data))) continue;
    const built = def.build(state, q.data);
    if (!built) continue;
    memo.asked[q.id] = sim.week;
    sim.lastEventWeek = sim.week;
    const { title, body, options, data = q.data } = built;
    return { id: q.id, title, body, options: options.map(([label, effectText]) => ({ label, effectText })), data: { ...data } };
  }
  return null;
}

export function resolveWorldEvent(state, optionIndex) {
  const pending = state.pendingEvent;
  if (!pending || !isWorldEvent(pending.id)) return fail('Não há nenhuma decisão esperando resposta.');
  if (state.match) return fail('Resolva isso depois do apito final.');
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= pending.options.length) return fail('Escolha uma das opções.');
  const def = dilemma(pending.id);
  const data = pending.data ?? {};
  let line = 'O assunto se resolveu sozinho.';
  if (def?.apply[optionIndex] && (!def.valid || def.valid(state, data))) {
    const cost = data[`cost${optionIndex}`] ?? 0;
    if (cost > 0 && cost > state.club.money) return fail(`Falta caixa: ${brl(cost - state.club.money)}.`);
    if (cost && !def.selfPaid) pay(state, cost);
    line = def.apply[optionIndex](state, data);
  }
  state.pendingEvent = null;
  syncTeam(state);
  // O recurso no tribunal já dá a própria notícia, venha da tela ou desta decisão.
  if (state.news[0]?.text !== line) addNews(state, 'story', line);
  return { ok: true, lines: [line] };
}
