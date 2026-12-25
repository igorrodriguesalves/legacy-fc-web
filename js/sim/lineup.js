import { FORMATIONS, MENTALITIES, SQUAD_MIN, SQUAD_MAX } from './constants.js';
import { clamp, fail, own, addNews } from './util.js';
import { communityKid } from './players.js';

const FIT = {
  GK: { GK: 1, DEF: 0.4, MID: 0.35, ATT: 0.35 },
  DEF: { DEF: 1, MID: 0.88, ATT: 0.76, GK: 0.4 },
  MID: { MID: 1, DEF: 0.88, ATT: 0.88, GK: 0.35 },
  ATT: { ATT: 1, MID: 0.88, DEF: 0.76, GK: 0.35 },
};

export function slotPositions(formation) {
  const f = FORMATIONS[formation];
  return ['GK', ...Array(f.DEF).fill('DEF'), ...Array(f.MID).fill('MID'), ...Array(f.ATT).fill('ATT')];
}

// Força efetiva numa vaga: posição, energia e moral.
export function effective(player, slotPos) {
  return player.ovr * FIT[slotPos][player.pos] - (100 - player.energy) * 0.07 + (player.morale - 60) * 0.04;
}

const average = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 5);

// slots: [{ pos, player | null }]. Vaga vazia pesa no setor e um pouco nos outros.
export function sectorStrength(slots) {
  const by = { GK: [], DEF: [], MID: [], ATT: [] };
  const missing = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  const count = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const { pos, player } of slots) {
    count[pos] += 1;
    if (player) by[pos].push(effective(player, pos));
    else missing[pos] += 1;
  }
  const holes = missing.DEF + missing.MID + missing.ATT;
  const keeper = by.GK.length ? by.GK[0] : average(by.DEF) * 0.4;
  const mid = average(by.MID);
  const penalty = (pos) => missing[pos] * 5 + (holes - missing[pos]) * 1.5;
  return {
    atk: clamp(average(by.ATT) * 0.7 + mid * 0.3 + (count.ATT - 2) * 1.5 - penalty('ATT'), 1, 99),
    mid: clamp(mid + (count.MID - 4) * 1.5 - penalty('MID'), 1, 99),
    def: clamp(keeper * 0.3 + average(by.DEF) * 0.7 + (count.DEF - 4) * 1.5 - penalty('DEF'), 1, 99),
  };
}

export const findPlayer = (state, id) => state.squad.find((p) => p.id === id) ?? null;
export const isAvailable = (p) => p.injuredWeeks <= 0;
export const availablePlayers = (state) => state.squad.filter(isAvailable);
export const squadLimits = () => ({ min: SQUAD_MIN, max: SQUAD_MAX });
export const realSquad = (state) => state.squad.filter((p) => !p.temp);

export function lineupStrength(state) {
  const positions = slotPositions(state.lineup.formation);
  return sectorStrength(positions.map((pos, i) => ({ pos, player: findPlayer(state, state.lineup.starters[i]) })));
}

// Mantém a linha do seu clube em state.teams igual à escalação.
export function syncTeam(state) {
  const team = state.teams.find((t) => t.isPlayer);
  const s = lineupStrength(state);
  team.atk = Math.round(s.atk);
  team.mid = Math.round(s.mid);
  team.def = Math.round(s.def);
  team.fans = state.club.fans;
  team.stadiumLevel = state.buildings.stadium.level;
}

function bestFor(pool, pos) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of pool) {
    const score = effective(p, pos);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}

// Completa as vagas vazias: da posição, depois improvisado, por último lesionado (que gera aviso).
export function fillStarters(state, starters) {
  const positions = slotPositions(state.lineup.formation);
  const out = positions.map((_, i) => (findPlayer(state, starters[i]) ? starters[i] : null));
  const passes = [
    (p, pos) => isAvailable(p) && p.pos === pos,
    (p, pos) => isAvailable(p) && (p.pos !== 'GK' || pos === 'GK'),
    (p) => isAvailable(p),
    (p, pos) => p.pos === pos,
    () => true,
  ];
  for (const accepts of passes) {
    positions.forEach((pos, i) => {
      if (out[i]) return;
      const best = bestFor(state.squad.filter((p) => !out.includes(p.id) && accepts(p, pos)), pos);
      if (best) out[i] = best.id;
    });
  }
  state.lineup.starters = out;
  syncTeam(state);
}

export function removeTemps(state) {
  if (!state.squad.some((p) => p.temp)) return;
  state.squad = realSquad(state);
  fillStarters(state, state.lineup.starters);
}

function shortage(state) {
  const ready = availablePlayers(state);
  return ready.length < 11 || !ready.some((p) => p.pos === 'GK');
}

export function autoLineup(state) {
  if (state.match) return fail('Espere o apito final para mexer na escalação.');
  state.squad = realSquad(state);
  let called = 0;
  if (!availablePlayers(state).some((p) => p.pos === 'GK')) {
    state.squad.push(communityKid(state, 'GK'));
    called += 1;
  }
  while (availablePlayers(state).length < 11) {
    const need = slotPositions(state.lineup.formation);
    for (const p of availablePlayers(state)) {
      const i = need.indexOf(p.pos);
      if (i >= 0) need.splice(i, 1);
    }
    state.squad.push(communityKid(state, need[0] ?? 'MID'));
    called += 1;
  }
  fillStarters(state, []);
  if (called) {
    addNews(state, 'squad', called === 1
      ? 'Sem gente suficiente, um garoto da comunidade completa o time no próximo jogo.'
      : `Sem gente suficiente, ${called} garotos da comunidade completam o time no próximo jogo.`);
  }
  return { ok: true, called };
}

// Rede de segurança do startMatch: só age quando não há 11 disponíveis ou falta goleiro.
export function rescueLineup(state) {
  if (shortage(state)) autoLineup(state);
}

export function lineupIssues(state) {
  const issues = [];
  const { starters, formation } = state.lineup;
  const seen = new Set();
  let empty = 0;
  slotPositions(formation).forEach((pos, i) => {
    const player = findPlayer(state, starters[i]);
    if (!player || seen.has(player.id)) {
      empty += 1;
      return;
    }
    seen.add(player.id);
    if (!isAvailable(player)) issues.push(`Titular lesionado: ${player.nick}`);
    else if (pos === 'GK' && player.pos !== 'GK') issues.push(`${player.nick} não é goleiro: escale um goleiro no gol`);
  });
  if (empty) issues.push(empty === 1 ? 'Falta 1 titular na escalação' : `Faltam ${empty} titulares na escalação`);
  return issues;
}

export function setFormation(state, formation) {
  if (state.match) return fail('A formação só muda fora da partida.');
  if (!own(FORMATIONS, formation)) return fail('Formação desconhecida.');
  const current = state.lineup.starters.map((id) => findPlayer(state, id)).filter((p) => p && isAvailable(p));
  state.lineup.formation = formation;
  const kept = slotPositions(formation).map((pos) => {
    const best = bestFor(current.filter((p) => p.pos === pos), pos);
    if (!best) return null;
    current.splice(current.indexOf(best), 1);
    return best.id;
  });
  fillStarters(state, kept);
  return { ok: true };
}

export function setStarter(state, slotIndex, playerId) {
  if (state.match) return fail('Durante a partida, use as substituições.');
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 10) return fail('Vaga inválida na escalação.');
  const player = findPlayer(state, playerId);
  if (!player) return fail('Esse jogador não está no seu elenco.');
  if (!isAvailable(player)) return fail(`${player.nick} está lesionado.`);
  const { starters } = state.lineup;
  const from = starters.indexOf(playerId);
  if (from >= 0) starters[from] = starters[slotIndex];
  starters[slotIndex] = playerId;
  syncTeam(state);
  return { ok: true };
}

export function setMentality(state, mentality) {
  if (!MENTALITIES.includes(mentality)) return fail('Mentalidade desconhecida.');
  state.lineup.mentality = mentality;
  return { ok: true };
}
