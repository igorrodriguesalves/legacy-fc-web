import { MATCH } from './constants.js';
import { BR, ES, WORLD } from './names.js';
import { LINES, KINDS } from './narration.js';
import { chance, createRng, int, pick, range, weighted } from './rng.js';
import { clamp, fail, fill } from './util.js';
import { nextFixture, teamById } from './league.js';
import { effective, findPlayer, isAvailable, lineupIssues, rescueLineup, sectorStrength, slotPositions } from './lineup.js';
import { applyMentality, applyRedCards, resolvePossession } from './engine.js';
import { awayDemand, capacityOf, expectedAttendance } from './economy.js';

let lastKind = null; // tipo de jogada do último modelo de narração sorteado; emit() consome

const POSITION_WEIGHTS = {
  shot: { GK: 0, DEF: 0.7, MID: 2.2, ATT: 5 },
  foul: { GK: 0.1, DEF: 2.4, MID: 2, ATT: 0.8 },
  injury: { GK: 0.4, DEF: 1, MID: 1, ATT: 1 },
};

// Os nomes do adversário saem de uma semente própria: o mesmo clube tem sempre o mesmo time na temporada.
function opponentPlayers(state, team) {
  const rng = createRng(`${state.sim.seed}:${state.season.number}:${team.id}`);
  const source = state.season.division <= 3 ? BR : state.season.division === 4 ? ES : WORLD;
  const used = new Set(state.squad.map((p) => p.nick));
  return slotPositions('4-4-2').map((pos) => {
    let name = '';
    for (let i = 0; i < 30 && (!name || used.has(name)); i++) {
      const nickname = source.nick && chance(rng, 0.6);
      name = nickname ? pick(rng, source.nick) : `${pick(rng, source.first)} ${pick(rng, source.last)}`;
    }
    used.add(name);
    return { name, pos, yellow: false, off: false };
  });
}

export function startMatch(state) {
  if (state.match) return fail('Já existe uma partida em andamento.');
  const fixture = nextFixture(state);
  if (!fixture) return fail('A temporada acabou. Comece a próxima para voltar a jogar.');
  rescueLineup(state);
  const issues = lineupIssues(state);
  if (issues.length) return fail(issues[0]);

  const { rng } = state;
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
    },
  };
  return { ok: true, match: state.match };
}

function energyDrain(state, player) {
  const age = player.age >= 32 ? 4 : player.age >= 29 ? 2 : 0;
  const base = player.pos === 'GK' ? 9 : 22 + age;
  const physical = state.training.focus === 'physical' ? 0.85 : 1;
  return Math.round(base * physical * (1 - 0.05 * state.buildings.gym.level) * range(state.rng, 0.9, 1.1));
}

const mySide = (match) => (match.isHome ? 0 : 1);

export function mySectors(state) {
  const { sim } = state.match;
  return sectorStrength(sim.slots.map(({ pos, id }) => ({
    pos,
    player: id && !sim.injured.includes(id) ? findPlayer(state, id) : null,
  })));
}

function opponentSectors(state) {
  const { match } = state;
  const team = teamById(state, match.isHome ? match.awayId : match.homeId);
  const me = mySide(match);
  const lead = match.score[1 - me] - match.score[me];
  // O adversário também cansa, e muda a postura no fim do jogo.
  const tired = 0.9 * (match.sim.possession / MATCH.possessions);
  let mentality = 'balanced';
  if (match.minute >= 70 && lead < 0) mentality = 'attacking';
  else if (match.minute >= 78 && lead === 1) mentality = 'defensive';
  const base = { atk: team.atk - tired, mid: team.mid - tired, def: team.def - tired };
  return applyMentality(applyRedCards(base, match.sim.oppReds), mentality);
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
  match.events.push(event);
  return event;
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
  const line = pick(rng, LINES[key]);
  lastKind = KINDS[key]?.[LINES[key].indexOf(line)] ?? null;
  const text = fill(line, vars);
  return tail ? `${text} ${fill(pick(rng, LINES[tail]), vars)}` : text;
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
  const strength = role === 'shot' ? (p) => 0.4 + p.ovr / 100 : role === 'injury' ? (p) => 2 - p.energy / 100 : () => 1;
  return weighted(rng, list, (x) => weights[x.pos] * strength(x.player)).player;
}

function leavePitch(match, id) {
  match.onPitch = match.onPitch.filter((x) => x !== id);
  const slot = match.sim.slots.find((s) => s.id === id);
  if (slot) slot.id = null;
}

const canReplace = (match) => match.subsLeft > 0 && match.bench.length > 0;

function sendOff(state, sideIndex, player, second) {
  const { match } = state;
  if (sideIndex === mySide(match)) leavePitch(match, player.id);
  else {
    player.off = true;
    match.sim.oppReds += 1;
  }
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
    return emit(state, 'injury', sideIndex, player, narrate(state, 'injury', sideIndex, player, 'injuryOther'));
  }
  const severity = chance(rng, 0.12) ? int(rng, 5, 8) : chance(rng, 0.45) ? int(rng, 2, 4) : 1;
  player.injuredWeeks = Math.max(1, Math.round(severity * (1 - 0.15 * state.buildings.medical.level)));
  match.sim.injured.push(player.id);
  const replaceable = canReplace(match);
  const event = emit(state, 'injury', sideIndex, player, narrate(state, 'injury', sideIndex, player, replaceable ? 'injurySub' : 'injuryNoSub'));
  if (!replaceable) leavePitch(match, player.id);
  return event;
}

// Quantos lances já deveriam ter aparecido: mantém a partida entre 14 e 26 eventos.
function pacing(match) {
  const t = match.sim.possession / MATCH.possessions;
  const shown = match.events.length - (match.half === 2 ? 1 : 0);
  return { behind: shown < 1 + 12.5 * t, ahead: shown > 1 + 18 * t };
}

function drainEnergy(state) {
  const { match } = state;
  const i = match.sim.possession;
  const share = (n, total) => Math.floor((n * total) / MATCH.possessions);
  for (const id of match.onPitch) {
    const player = findPlayer(state, id);
    const total = match.sim.drain[id] ?? 22;
    player.energy = clamp(player.energy - (share(i, total) - share(i - 1, total)), 0, 100);
  }
}

function playPossession(state) {
  const { match, rng } = state;
  const { sim, stats } = match;
  const me = mySide(match);
  sim.possession += 1;
  match.minute = Math.ceil((sim.possession * 90) / MATCH.possessions);
  drainEnergy(state);

  const mine = applyMentality(mySectors(state), state.lineup.mentality);
  const theirs = opponentSectors(state);
  const sides = me === 0 ? [mine, theirs] : [theirs, mine];
  const energies = match.onPitch.map((id) => findPlayer(state, id).energy);
  const tired = 1 + (100 - energies.reduce((s, e) => s + e, 0) / energies.length) / 100;
  const risk = [1, 1];
  risk[me] = tired * (1 - 0.18 * state.buildings.medical.level);

  const { type, side, attack } = resolvePossession(rng, sides, risk);
  sim.balls[attack] += 1;
  const homeShare = clamp(Math.round((100 * (sim.balls[0] + 5)) / (sim.balls[0] + sim.balls[1] + 10)), 1, 99);
  stats.possession = [homeShare, 100 - homeShare];

  // Teto de eventos: reserva espaço para o intervalo e o apito final.
  if (match.events.length >= MATCH.maxEvents - (match.half === 1 ? 2 : 1)) return null;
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

export function stepMatch(state) {
  const { match } = state;
  if (!match || match.finished) return null;
  const { sim } = match;
  if (sim.stage === 'kickoff') {
    sim.stage = 'play';
    return emit(state, 'kickoff', null, null, narrate(state, 'kickoff', null, null));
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
      sim.stage = 'done';
      match.minute = 90;
      match.finished = true;
      return emit(state, 'fulltime', null, null, narrate(state, 'fulltime', null, null));
    }
    const event = playPossession(state);
    if (event) return event;
  }
}

export function substitute(state, outId, inId) {
  const { match } = state;
  if (!match) return fail('Não há partida em andamento.');
  if (match.finished) return fail('A partida já terminou.');
  if (match.subsLeft <= 0) return fail('Você já fez as 5 substituições.');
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
  incoming.apps += 1;
  return { ok: true };
}

// Auxiliar técnico da simulação rápida: troca lesionado e descansa os mais cansados.
export function assistantSubs(state) {
  const { match } = state;
  if (!match || match.finished) return;
  for (const id of match.sim.injured.filter((x) => match.onPitch.includes(x))) {
    const { pos } = match.sim.slots.find((s) => s.id === id);
    const best = bestBench(state, pos);
    if (best) substitute(state, id, best.id);
  }
  if (match.minute < 60) return;
  const tired = match.sim.slots
    .filter((s) => s.id && s.pos !== 'GK')
    .map((s) => ({ pos: s.pos, player: findPlayer(state, s.id) }))
    .sort((a, b) => a.player.energy - b.player.energy);
  for (const { pos, player } of tired) {
    if (match.subsLeft <= 2) break;
    const best = bestBench(state, pos);
    if (best && effective(best, pos) > effective(player, pos)) substitute(state, player.id, best.id);
  }
}

function bestBench(state, pos) {
  let best = null;
  for (const id of state.match.bench) {
    const p = findPlayer(state, id);
    if (!best || effective(p, pos) > effective(best, pos)) best = p;
  }
  return best;
}
