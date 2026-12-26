import { LIFE, MATCH } from './constants.js';
import { BR } from './names.js';
import { COUNT, LINES, KINDS, STANCE } from './narration.js';
import { chance, createRng, int, pick, range, weighted } from './rng.js';
import { clamp, fail, fill } from './util.js';
import { nextFixture, teamById } from './league.js';
import { addTeamwork, findPlayer, isAvailable, lineupIssues, rescueLineup, sectorStrength, slotPositions } from './lineup.js';
import { applyMentality, applyRedCards, resolvePossession } from './engine.js';
import { chemistryBonus, chemistryOf } from './bonds.js';
import { captainBoost } from './social.js';
import { counterPlan, teamNow, wantedMentality } from './rivals.js';
import { fitBonus, studied, tacticEdge, tacticFit, tacticKey, tacticLoad } from './tactics.js';
import { has } from './players.js';
import { awayDemand, capacityOf, expectedAttendance } from './economy.js';
import { afterStep, openMatch, worldStep } from './world-hooks.js';
import { openPress, pressWhistle, rivalPlus } from './press-hooks.js';
import { homeEdge } from './stands.js';
import { matchBranding } from './commercial-branding.js';
import { autoSubs, autoSwap } from './swaps.js';
import { openHistory } from './history.js';
import { openSky } from './weather.js';
import { fightStep, shortText, stormAtWhistle, tooFew } from './fights.js';

let lastKind = null; // tipo de jogada do último modelo de narração sorteado; emit() consome

const POSITION_WEIGHTS = {
  shot: { GK: 0, DEF: 0.7, MID: 2.2, ATT: 5 },
  foul: { GK: 0.1, DEF: 2.4, MID: 2, ATT: 0.8 },
  injury: { GK: 0.4, DEF: 1, MID: 1, ATT: 1 },
};

function foeName(rng, used) {
  let name = '';
  for (let i = 0; i < 30 && (!name || used.has(name)); i++) {
    name = chance(rng, 0.6) ? pick(rng, BR.nick) : `${pick(rng, BR.first)} ${pick(rng, BR.last)}`;
  }
  used.add(name);
  return name;
}

// Os nomes do adversário saem de uma semente própria: o mesmo clube tem sempre o mesmo time na temporada.
export function opponentPlayers(state, team) {
  const rng = createRng(`${state.sim.seed}:${state.season.number}:${team.id}`);
  const used = new Set(state.squad.map((p) => p.nick));
  return slotPositions('4-4-2').map((pos) => ({ name: foeName(rng, used), pos, yellow: false, off: false }));
}

// O machucado do adversário não volta: a vaga passa a um reserva, com outro nome e sem cartão. Semente à parte, para não gastar state.rng.
function relieveFoe(state, player) {
  const { match } = state;
  const { sim } = match;
  sim.oppHurt = [...(sim.oppHurt ?? []), player.name];
  const used = new Set([...state.squad.map((p) => p.nick), ...sim.oppPlayers.map((p) => p.name), ...sim.oppHurt]);
  const rng = createRng(`${state.sim.seed}:${state.season.number}:${rival(state).id}:${match.round}:reserva:${sim.oppHurt.length}`);
  Object.assign(player, { name: foeName(rng, used), yellow: false });
}

export function startMatch(state) {
  if (state.match) return fail('Já existe uma partida em andamento.');
  const fixture = nextFixture(state);
  if (!fixture) return fail('A temporada acabou. Comece a próxima para voltar a jogar.');
  rescueLineup(state);
  const issues = lineupIssues(state);
  if (issues.length) return fail(issues[0]);

  const { rng } = state;
  const pre = state.sim.preTalk?.week === state.sim.week ? state.sim.preTalk : null;
  const positions = slotPositions(state.lineup.formation);
  const onPitch = state.lineup.starters.slice();
  for (const id of onPitch) findPlayer(state, id).apps += 1;

  const venueLevel = fixture.isHome ? state.buildings.stadium.level : fixture.opponent.stadiumLevel;
  const capacity = capacityOf(venueLevel);
  const demand = fixture.isHome ? expectedAttendance(state, fixture) : awayDemand(state, fixture.opponent);
  const attendance = clamp(Math.round(demand * range(rng, 0.93, 1.07)), 0, capacity);

  state.match = {
    round: fixture.round,
    homeId: fixture.homeId,
    awayId: fixture.awayId,
    isHome: fixture.isHome,
    minute: 0,
    half: 1,
    score: [0, 0],
    attendance,
    capacity,
    venueLevel,
    venueStyle: fixture.isHome ? 0 : fixture.opponent.stadiumStyle,
    onPitch,
    bench: state.squad.filter((p) => isAvailable(p) && !onPitch.includes(p.id)).map((p) => p.id),
    subsLeft: 5,
    events: [],
    stats: { shots: [0, 0], onTarget: [0, 0], possession: [50, 50] },
    finished: false,
    teamTalk: { pre: !!pre, half: false },
    opp: { mentality: fixture.opponent.style.mentality, changes: 0 },
    // Interno da SIM
    sim: {
      possession: 0,
      stage: 'kickoff',          // kickoff → play → halftime → play → fulltime → done
      slots: positions.map((pos, i) => ({ pos, id: onPitch[i] })),
      balls: [0, 0],
      yellows: [],
      injured: [],               // saíram lesionados; quem ainda não foi trocado segue em onPitch sem render
      oppPlayers: opponentPlayers(state, fixture.opponent),
      oppReds: 0,
      drain: Object.fromEntries(state.squad.map((p) => [p.id, energyDrain(state, p)])),
      ...liveFields(onPitch),
      boost: pre?.boost ?? {},
    },
  };
  state.match.branding = matchBranding(state);
  openSky(state);          // horário e tempo do jogo (docs/CLIMA.md): só sabor, gerador próprio
  delete state.sim.preTalk;
  openMatch(state);
  openPress(state);
  openHistory(state);      // número de camisa para quem entra em campo (docs/LEGADO.md)
  refreshTeamwork(state);
  // Tática repetida: os rivais vão pegando o jeito.
  const key = tacticKey(state.lineup.tactics);
  state.sim.tacticRun = state.sim.lastTactic === key ? (state.sim.tacticRun ?? 0) + 1 : Math.max(0, Math.floor((state.sim.tacticRun ?? 0) / 3));
  state.sim.lastTactic = key;
  return { ok: true, match: state.match };
}

// Campos da versão 1.2 na partida. Também completa uma partida salva por versão antiga.
export function liveFields(onPitch, possession = 0) {
  return {
    boost: {},                                                       // preleção: pontos por jogador
    enter: Object.fromEntries(onPitch.map((id) => [id, possession])),   // posse em que entrou
    leave: {},                                                       // e em que saiu
    place: Object.fromEntries(onPitch.map((id, i) => [id, i])),      // vaga que ocupou
    burn: {},                                                        // fração de energia ainda não descontada
    reds: [],
    team: null,                                                      // entrosamento e braçadeira de quem está em campo
    oppStyle: null,                                                  // ajuste tático do rival no intervalo
    oppFresh: 0,                                                     // fôlego que as trocas dele devolveram
    note: null,                                                      // mudança de postura à espera de narração
  };
}

// Só muda quando muda quem está em campo.
export function refreshTeamwork(state) {
  const { sim } = state.match;
  const ids = sim.slots.map((s) => (s.id && !sim.injured.includes(s.id) ? s.id : null));
  sim.team = { chem: chemistryBonus(chemistryOf(state, state.lineup.formation, ids)), captain: captainBoost(state, ids) };
}

function energyDrain(state, player) {
  const age = player.age >= 32 ? 4 : player.age >= 29 ? 2 : 0;
  const base = player.pos === 'GK' ? 8 : LIFE.drain + age;
  const physical = state.training.focus === 'physical' ? 0.85 : 1;
  return Math.round(base * physical * (1 - 0.05 * state.buildings.gym.level) * range(state.rng, 0.9, 1.1));
}

const mySide = (match) => (match.isHome ? 0 : 1);

export function mySectors(state) {
  const { sim, half, teamTalk } = state.match;
  // A preleção do vestiário perde força depois do intervalo; a do intervalo vale até o fim.
  const echo = half === 2 && !teamTalk.half ? 0.4 : 1;
  const base = sectorStrength(sim.slots.map(({ pos, id }) => ({
    pos,
    player: id && !sim.injured.includes(id) ? findPlayer(state, id) : null,
    plus: (sim.boost[id] ?? 0) * echo,
  })));
  return addTeamwork(base, sim.team.chem, sim.team.captain);
}

const rival = (state) => teamById(state, state.match.isHome ? state.match.awayId : state.match.homeId);
const oppTactics = (state) => state.match.sim.oppStyle ?? rival(state).style;

// O que o casamento de táticas e o elenco somam ao meu lado.
function myTactics(state, gap) {
  const { tactics } = state.lineup;
  const { sim } = state.match;
  // O encaixe com o elenco é o do começo do jogo; muda só quando a tática muda.
  const key = tacticKey(tactics);
  if (sim.fit?.key !== key) sim.fit = { key, score: tacticFit(state).score };
  const edge = tacticEdge(tactics, oppTactics(state), gap);
  const plus = fitBonus(sim.fit.score) - studied(state);
  return { atk: edge.atk + plus, mid: edge.mid + plus, def: edge.def + plus };
}
const plus = (s, e) => ({ atk: s.atk + e.atk, mid: s.mid + e.mid, def: s.def + e.def });

// Banco adversário: muda a postura conforme placar e relógio, troca os cansados e, se for estrategista, mexe na tática.
function opponentThinks(state) {
  const { match, rng } = state;
  const { sim, opp } = match;
  const team = rival(state);
  const me = mySide(match);
  const lead = match.score[1 - me] - match.score[me];
  const wanted = wantedMentality(team, match.minute, lead, sim.oppReds);
  if (wanted !== opp.mentality && match.minute - (sim.oppMoved ?? -20) >= 8) {
    opp.mentality = wanted;
    opp.changes += 1;
    sim.oppMoved = match.minute;
    sim.note = wanted;
  }
  const subs = { cautious: 70, bold: 58, pragmatic: 66, strategist: 62, motivator: 60 }[team.coach.profile] ?? 66;
  if (sim.oppFresh === 0 && match.minute >= subs) sim.oppFresh = 0.9;
  if (match.half === 2 && !sim.oppRead) {
    sim.oppRead = true;
    const smart = team.coach.profile === 'strategist' ? 0.85 : lead < 0 ? 0.3 : 0;
    if (smart && chance(rng, smart)) {
      const now = oppTactics(state);
      const next = counterPlan(rng, now, state.lineup.tactics, team.mid - mySectors(state).mid);
      const same = ['style', 'pressing', 'line', 'tempo'].every((k) => next[k] === now[k]);
      if (!same) {
        sim.oppStyle = { ...next, mentality: team.style.mentality };
        opp.changes += 1;
        sim.note ??= 'tactic';
      }
    }
  }
}

function opponentSectors(state) {
  const { match } = state;
  const { sim } = match;
  const team = rival(state);
  // Cansa como você: mais no fim, mais com pressão e correria, menos depois das trocas.
  const t = sim.possession / MATCH.possessions;
  const tired = (0.9 + 4.8 * t * t) * tacticLoad(oppTactics(state)) * (1 + (team.wear ?? 0) * 0.15) - (t > 0.5 ? sim.oppFresh : 0)
    - (team.coach.profile === 'motivator' && match.half === 2 ? 0.8 : 0);
  const now = teamNow(team);
  const plus = rivalPlus(match) - tired;      // frase colada no vestiário deles, treino que eles viram
  return { atk: now.atk + plus, mid: now.mid + plus, def: now.def + plus };
}

function emit(state, type, sideIndex, player, text, extra = {}) {
  const { match } = state;
  const event = {
    minute: match.minute,
    type,
    side: sideIndex === null ? null : sideIndex === 0 ? 'home' : 'away',
    playerId: player?.id ?? null,
    playerName: player ? player.nick || player.name : '',
    text,
    score: match.score.slice(),
    kind: lastKind,
    ...extra,
  };
  lastKind = null;
  // A mudança de postura do adversário entra na narração do lance seguinte.
  const { note } = match.sim;
  if (note && type !== 'halftime' && type !== 'fulltime' && type !== 'goal' && type !== 'added' && type !== 'sub') {
    event.text += ` ${fill(pick(state.rng, STANCE[note]), { t: rival(state).name })}`;
    event.opp = note;
    match.sim.note = null;
  }
  match.events.push(event);
  return event;
}

// Frase já dita neste jogo: troca por outra da mesma jogada, sem novo sorteio.
function unsaid(match, key, line) {
  const list = LINES[key];
  const said = ((match.sim.said ??= {})[key] ??= []);
  let i = list.indexOf(line);
  if (said.includes(i)) {
    const free = list.findIndex((_, k) => !said.includes(k) && (!KINDS[key] || KINDS[key][k] === KINDS[key][i]));
    if (free >= 0) i = free;
  }
  if (!said.includes(i)) said.push(i);
  return list[i];
}

function narrate(state, key, sideIndex, player, tail) {
  const { match, rng } = state;
  const home = teamById(state, match.homeId).name;
  const away = teamById(state, match.awayId).name;
  const defends = sideIndex === null ? null : 1 - sideIndex;
  const vars = {
    p: player ? player.nick || player.name : '',
    t: sideIndex === 1 ? away : home,
    o: sideIndex === 1 ? home : away,
    g: defends === null ? '' : keeperName(state, defends),
    h: home,
    a: away,
    s0: match.score[0],
    s1: match.score[1],
  };
  const line = unsaid(match, key, pick(rng, LINES[key]));
  lastKind = KINDS[key]?.[LINES[key].indexOf(line)] ?? null;
  const text = fill(line, vars);
  return tail ? `${text} ${fill(pick(rng, LINES[tail]), vars)}` : text;
}

// Frase fora dos lances (acréscimos e trocas): semente própria, para não gastar state.rng nem mexer no resultado.
function aside(state, key, vars) {
  const { match } = state;
  const rng = createRng(`${state.sim.seed}:${state.season.number}:${match.round}:${key}:${match.subsLeft}`);
  return fill(unsaid(match, key, pick(rng, LINES[key])), vars);
}

// Acréscimos do segundo tempo, de 2 a 8 minutos, pelo que parou o jogo.
function addedMinutes(match) {
  const late = match.events.slice(match.events.findIndex((e) => e.type === 'halftime') + 1);
  const cost = { goal: 0.5, injury: 1, red: 1, yellow: 0.25 };
  return clamp(Math.round(late.reduce((n, e) => n + (cost[e.type] ?? 0) + (e.incident?.stops ?? 0) / 60, 1.5)), 2, 8);
}

function keeperName(state, sideIndex) {
  const { match } = state;
  if (sideIndex !== mySide(match)) return match.sim.oppPlayers.find((p) => p.pos === 'GK' && !p.off)?.name ?? 'o goleiro';
  const slot = match.sim.slots.find((s) => s.pos === 'GK');
  if (match.sim.injured.includes(slot.id)) return 'o goleiro improvisado';
  return findPlayer(state, slot.id)?.nick ?? 'o goleiro improvisado';
}

function protagonist(state, sideIndex, role) {
  const { match, rng } = state;
  const weights = POSITION_WEIGHTS[role];
  if (sideIndex !== mySide(match)) {
    return weighted(rng, match.sim.oppPlayers.filter((p) => !p.off), (p) => weights[p.pos]);
  }
  const list = match.sim.slots
    .filter((s) => s.id && !match.sim.injured.includes(s.id))
    .map((s) => ({ pos: s.pos, player: findPlayer(state, s.id) }));
  const strength = role === 'shot' ? (p) => 0.4 + p.ovr / 100 : role === 'injury' ? (p) => 2.4 - 2 * (p.energy / 100) : (p) => (has(p, 'hothead') ? 2 : has(p, 'professional') ? 0.8 : 1);
  return weighted(rng, list, (x) => weights[x.pos] * strength(x.player)).player;
}

function leavePitch(match, id) {
  match.onPitch = match.onPitch.filter((x) => x !== id);
  const slot = match.sim.slots.find((s) => s.id === id);
  if (slot) slot.id = null;
  match.sim.leave[id] ??= match.sim.possession;
}

const canReplace = (match) => match.subsLeft > 0 && match.bench.length > 0;

export function expel(state, sideIndex, player, second = false) {
  const { match } = state;
  if (sideIndex === mySide(match)) {
    leavePitch(match, player.id);
    match.sim.reds.push({ id: player.id, second });
    refreshTeamwork(state);
  } else {
    player.off = true;
    match.sim.oppReds += 1;
  }
}

function sendOff(state, sideIndex, player, second) {
  expel(state, sideIndex, player, second);
  return emit(state, 'red', sideIndex, player, narrate(state, second ? 'secondYellow' : 'red', sideIndex, player));
}

function showYellow(state, sideIndex, player) {
  const { match } = state;
  const mine = sideIndex === mySide(match);
  const already = mine ? match.sim.yellows.includes(player.id) : player.yellow;
  if (already) return sendOff(state, sideIndex, player, true);
  if (mine) match.sim.yellows.push(player.id);
  else player.yellow = true;
  return emit(state, 'yellow', sideIndex, player, narrate(state, 'yellow', sideIndex, player));
}

function injure(state, sideIndex) {
  const { match, rng } = state;
  const player = protagonist(state, sideIndex, 'injury');
  if (sideIndex !== mySide(match)) {
    const out = emit(state, 'injury', sideIndex, player, narrate(state, 'injury', sideIndex, player, 'injuryOther'));
    relieveFoe(state, player);
    return out;
  }
  const severity = chance(rng, 0.12) ? int(rng, 5, 8) : chance(rng, 0.45) ? int(rng, 2, 4) : 1;
  player.injuredWeeks = Math.max(1, Math.round(severity * (1 - 0.15 * state.buildings.medical.level)));
  match.sim.injured.push(player.id);
  match.sim.leave[player.id] ??= match.sim.possession;
  refreshTeamwork(state);
  const replaceable = canReplace(match);
  const event = emit(state, 'injury', sideIndex, player, narrate(state, 'injury', sideIndex, player, replaceable ? 'injurySub' : 'injuryNoSub'));
  if (!replaceable) leavePitch(match, player.id);
  return event;
}

// Lances contados no ritmo e no teto: troca do auxiliar não é lance.
export const plays = (match) => match.events.reduce((n, e) => n + (e.type !== 'sub'), 0);

// Quantos lances já deveriam ter aparecido: mantém a partida entre 14 e 26 eventos.
function pacing(match) {
  const t = match.sim.possession / MATCH.possessions;
  const shown = plays(match) - (match.half === 2 ? 1 : 0);
  return { behind: shown < 1 + 12.5 * t, ahead: shown > 1 + 18 * t };
}

function drainEnergy(state) {
  const { match } = state;
  const { sim } = match;
  // Gasto por posse: tática, postura e relógio (os últimos 30 minutos pesam mais).
  const late = match.minute > 60 ? 1.25 : 0.875;
  const push = state.lineup.mentality === 'attacking' ? 1.05 : state.lineup.mentality === 'defensive' ? 0.97 : 1;
  const load = (tacticLoad(state.lineup.tactics) * push * late) / MATCH.possessions;
  for (const id of match.onPitch) {
    if (sim.injured.includes(id)) continue;
    const player = findPlayer(state, id);
    const burn = (sim.burn[id] ?? 0) + (sim.drain[id] ?? LIFE.drain) * (player.pos === 'GK' ? late / MATCH.possessions : load);
    const spent = Math.floor(burn);
    sim.burn[id] = Math.round((burn - spent) * 1e6) / 1e6;
    if (spent) player.energy = clamp(player.energy - spent, 0, 100);
  }
}

function playPossession(state) {
  const { match, rng } = state;
  const { sim, stats } = match;
  const me = mySide(match);
  sim.possession += 1;
  match.minute = Math.ceil((sim.possession * 90) / MATCH.possessions);
  drainEnergy(state);
  opponentThinks(state);

  const myBase = mySectors(state);
  const oppBase = opponentSectors(state);
  const gap = myBase.mid - oppBase.mid;
  const mine = applyMentality(plus(myBase, myTactics(state, gap)), state.lineup.mentality);
  const theirs = applyMentality(applyRedCards(plus(oppBase, tacticEdge(oppTactics(state), state.lineup.tactics, -gap)), sim.oppReds), match.opp.mentality);
  const sides = me === 0 ? [mine, theirs] : [theirs, mine];
  const energies = match.onPitch.map((id) => findPlayer(state, id).energy);
  const tired = 0.75 + energies.reduce((s, e) => s + ((100 - e) / 50) ** 2, 0) / energies.length;
  const risk = [1, 1];
  risk[me] = tired * (1 - 0.18 * state.buildings.medical.level);

  const { type, side, attack } = resolvePossession(rng, sides, risk, MATCH.home * homeEdge(state));
  sim.balls[attack] += 1;
  const homeShare = clamp(Math.round((100 * (sim.balls[0] + 5)) / (sim.balls[0] + sim.balls[1] + 10)), 1, 99);
  stats.possession = [homeShare, 100 - homeShare];

  // Teto de eventos: reserva espaço para o intervalo e o apito final.
  if (plays(match) >= MATCH.maxEvents - (match.half === 1 ? 2 : 1)) return null;
  const { behind, ahead } = pacing(match);
  const flavour = () => emitFoul(state, 1 - attack);

  switch (type) {
    case 'goal':
    case 'penaltyGoal': {
      const player = protagonist(state, side, 'shot');
      stats.shots[side] += 1;
      stats.onTarget[side] += 1;
      match.score[side] += 1;
      if (side === me) player.goals += 1;
      return emit(state, 'goal', side, player, narrate(state, type, side, player));
    }
    case 'save':
    case 'penaltySave':
    case 'miss':
    case 'penaltyMiss': {
      const saved = type.toLowerCase().endsWith('save');
      stats.shots[side] += 1;
      if (saved) stats.onTarget[side] += 1;
      const penalty = type.startsWith('penalty');
      if (!penalty && (ahead || (!behind && !chance(rng, saved ? 0.6 : 0.35)))) return null;
      const player = protagonist(state, side, 'shot');
      return emit(state, saved ? 'save' : 'miss', side, player, narrate(state, type, side, player));
    }
    case 'foul':
      return behind || (!ahead && chance(rng, 0.2)) ? emitFoul(state, side) : null;
    case 'yellow':
      return showYellow(state, side, protagonist(state, side, 'foul'));
    case 'red':
      return sendOff(state, side, protagonist(state, side, 'foul'), false);
    case 'injury':
      return injure(state, side);
    default:
      return behind && chance(rng, 0.35) ? flavour() : null;
  }
}

function emitFoul(state, sideIndex) {
  const player = protagonist(state, sideIndex, 'foul');
  return emit(state, 'foul', sideIndex, player, narrate(state, 'foul', sideIndex, player));
}

// Uma troca do auxiliar na parada em curso (depois de um lance, antes de a bola voltar). Cada parada abre uma janela só.
function autoSub(state) {
  const { match } = state;
  const { sim } = match;
  if (!match.events.length) return null;
  const at = plays(match);
  if (sim.stop?.at !== at) sim.stop = { at, used: 0 };
  const tip = autoSwap(state, sim.stop.used);
  if (!tip) return null;
  const done = substitute(state, tip.outId, tip.inId);
  if (!done.ok) return null;
  sim.stop.used += 1;
  const { outId, inId, reason, tag } = tip;
  return emit(state, 'sub', mySide(match), findPlayer(state, inId), done.text, { outId, inId, reason, tag, auto: true });
}

// auto: o auxiliar troca sozinho. Vale a chave do jogador; a simulação rápida liga sempre.
export function stepMatch(state, auto = autoSubs(state)) {
  const { match } = state;
  if (!match || match.finished) return null;
  const { sim } = match;
  // O lance que acabou de sair pode acender uma briga (fights.js): ela vem antes da troca do auxiliar.
  const spat = fightStep(state, (side, player) => expel(state, side, player));
  if (spat) return spat;
  const swap = auto === true && autoSub(state);
  if (swap) return swap;
  if (sim.stage === 'kickoff') {
    sim.stage = 'play';
    return emit(state, 'kickoff', null, null, narrate(state, 'kickoff', null, null));
  }
  // Menos de sete em condições de jogo de um lado: o juiz encerra, e vale o placar daquele minuto.
  const short = tooFew(state);
  if (short) {
    sim.stage = 'done';
    match.finished = true;
    const end = emit(state, 'fulltime', null, null, shortText(state, short), { short });
    pressWhistle(state);
    return end;
  }
  for (;;) {
    if (match.half === 1 && sim.possession >= MATCH.possessions / 2) {
      if (sim.stage === 'play') {
        sim.stage = 'halftime';
        match.minute = 45;
        return emit(state, 'halftime', null, null, narrate(state, 'halftime', null, null));
      }
      sim.stage = 'play';
      match.half = 2;
    }
    if (sim.possession >= MATCH.possessions) {
      // A placa só sobe se sobrar espaço para o apito final no teto de eventos.
      if (!sim.added && plays(match) < MATCH.maxEvents - 1) {
        sim.added = addedMinutes(match);
        lastKind = 'added';
        return emit(state, 'added', null, null, aside(state, 'added', { n: COUNT[sim.added] }), { added: sim.added });
      }
      sim.stage = 'done';
      match.minute = 90;
      match.finished = true;
      const end = emit(state, 'fulltime', null, null, narrate(state, 'fulltime', null, null));
      stormAtWhistle(state, end);      // rara: o tempo fecha depois do apito, e o placar não muda
      pressWhistle(state);
      return end;
    }
    const event = worldStep(state, (side, player) => expel(state, side, player)) ?? afterStep(state, playPossession(state));
    if (event) return event;
  }
}

export function substitute(state, outId, inId) {
  const { match } = state;
  if (!match) return fail('Não há partida em andamento.');
  if (match.finished) return fail('A partida já terminou.');
  if (match.subsLeft <= 0) return fail('Você já fez todas as substituições.');
  if (!match.onPitch.includes(outId)) return fail('Quem sai precisa estar em campo.');
  if (!match.bench.includes(inId)) return fail('Quem entra precisa estar no banco e ainda não ter jogado.');
  const { slots } = match.sim;
  const incoming = findPlayer(state, inId);
  const slot = slots.find((s) => s.id === outId);
  const goal = slots.find((s) => s.pos === 'GK');
  slot.id = inId;
  // Goleiro expulso ou improvisado: o goleiro que entra assume o gol.
  if (incoming.pos === 'GK' && slot !== goal && findPlayer(state, goal.id)?.pos !== 'GK') {
    slot.id = goal.id;
    goal.id = inId;
  }
  match.onPitch[match.onPitch.indexOf(outId)] = inId;
  match.bench = match.bench.filter((id) => id !== inId);
  match.subsLeft -= 1;
  match.sim.leave[outId] ??= match.sim.possession;
  match.sim.enter[inId] = match.sim.possession;
  for (const [i, s] of slots.entries()) if (s.id === inId || s.id === goal.id) match.sim.place[s.id] = i;
  incoming.apps += 1;
  refreshTeamwork(state);
  const outgoing = findPlayer(state, outId);
  const text = aside(state, match.sim.injured.includes(outId) ? 'subHurt' : 'sub', { p: incoming.nick || incoming.name, q: outgoing.nick || outgoing.name });
  return { ok: true, text };
}
