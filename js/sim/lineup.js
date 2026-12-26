import { FORMATIONS, LIFE, MENTALITIES, SQUAD_MIN, SQUAD_MAX } from './constants.js';
import { clamp, fail, own, addNews } from './util.js';
import { communityKid } from './players.js';
import { chemistryBonus, chemistryOf } from './bonds.js';
import { captainBoost } from './social.js';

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

// O cansaço pesa pouco no começo e muito abaixo de 70.
export const fatigue = (energy) => (100 - energy) * LIFE.tired + Math.max(0, 70 - energy) * LIFE.worn;

// Força efetiva numa vaga: posição, energia, moral, ritmo de jogo e o efeito da última conversa com você.
export function effective(player, slotPos) {
  return player.ovr * FIT[slotPos][player.pos] - fatigue(player.energy)
    + (player.morale - 60) * LIFE.morale + (player.sharpness - 70) * LIFE.sharp + (player.lift ?? 0);
}

const average = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 5);

// slots: [{ pos, player | null, plus? }]; plus = pontos a mais só deste jogador. Vaga vazia pesa no setor e um pouco nos outros.
export function sectorStrength(slots) {
  const by = { GK: [], DEF: [], MID: [], ATT: [] };
  const missing = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  const count = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const { pos, player, plus = 0 } of slots) {
    count[pos] += 1;
    if (player) by[pos].push(effective(player, pos) + plus);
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
export const isAvailable = (p) => p.injuredWeeks <= 0 && !(p.suspended > 0);
export const availablePlayers = (state) => state.squad.filter(isAvailable);
export const squadLimits = () => ({ min: SQUAD_MIN, max: SQUAD_MAX });
export const realSquad = (state) => state.squad.filter((p) => !p.temp);

export function lineupStrength(state) {
  const positions = slotPositions(state.lineup.formation);
  const { starters, formation } = state.lineup;
  const base = sectorStrength(positions.map((pos, i) => ({ pos, player: findPlayer(state, starters[i]) })));
  return addTeamwork(base, chemistryBonus(chemistryOf(state, formation, starters)), captainBoost(state, starters));
}

// Soma entrosamento e braçadeira aos três setores.
export function addTeamwork(sector, chem, captain) {
  return {
    atk: clamp(sector.atk + chem.atk + captain, 1, 99),
    mid: clamp(sector.mid + chem.mid + captain, 1, 99),
    def: clamp(sector.def + chem.def + captain, 1, 99),
  };
}

const isWorn = (p) => p.energy < LIFE.exhausted;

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

// O auxiliar poupa só quem já está no osso; rodar o elenco com antecedência é trabalho do treinador.
const tomorrow = (p) => Math.max(0, 55 - p.energy) * 0.1;

function bestFor(pool, pos) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of pool) {
    const score = effective(p, pos) - tomorrow(p);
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
    (p, pos) => isAvailable(p) && p.pos === pos && !isWorn(p),
    (p, pos) => isAvailable(p) && p.pos === pos,
    (p, pos) => isAvailable(p) && !isWorn(p) && (p.pos !== 'GK' || pos === 'GK'),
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

// Troca quem rende menos no conjunto: um reserva entrosado pode valer mais que um estranho melhor.
function polish(state) {
  const { starters } = state.lineup;
  const total = () => {
    const s = lineupStrength(state);
    return s.atk + s.mid + s.def - starters.reduce((n, id) => n + tomorrow(findPlayer(state, id)), 0) * 0.27;
  };
  const positions = slotPositions(state.lineup.formation);
  let now = total();
  positions.forEach((pos, i) => {
    if (pos === 'GK') return;
    for (const p of state.squad) {
      if (p.pos !== pos || !isAvailable(p) || isWorn(p) || starters.includes(p.id)) continue;
      const old = starters[i];
      starters[i] = p.id;
      const next = total();
      if (next > now + 0.05) now = next;
      else starters[i] = old;
    }
  });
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
  polish(state);
  syncTeam(state);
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

// Pendências da escalação, com a vaga onde se resolvem. blocking: impede o time de entrar em campo; o resto é aviso.
// kind: injured | suspended | exhausted | keeper (jogador de linha no gol) | missing (vaga vazia) | position | noKeeper | short.
export function lineupProblems(state) {
  const out = [];
  const { starters, formation } = state.lineup;
  const positions = slotPositions(formation);
  const seen = new Map();
  const empty = [];
  const add = (kind, player, slot, text, blocking = true) => out.push({ kind, playerId: player?.id ?? null, slot, text, blocking });
  positions.forEach((pos, i) => {
    const player = findPlayer(state, starters[i]);
    if (!player || seen.has(player.id)) {
      empty.push(i);
      return;
    }
    seen.set(player.id, i);
    if (player.injuredWeeks > 0) add('injured', player, i, `Titular lesionado: ${player.nick}`);
    else if (player.suspended > 0) add('suspended', player, i, `Titular suspenso: ${player.nick}`);
    else if (pos === 'GK' && player.pos !== 'GK') add('keeper', player, i, `${player.nick} não é goleiro: escale um goleiro no gol`);
  });
  // Exausto só trava a escalação quando há alguém descansado da posição para entrar.
  for (const [id, i] of seen) {
    const p = findPlayer(state, id);
    if (isAvailable(p) && isWorn(p) && state.squad.some((q) => q.pos === p.pos && isAvailable(q) && !isWorn(q) && !seen.has(q.id))) {
      add('exhausted', p, i, `Titular exausto: ${p.nick} precisa descansar`);
    }
  }
  if (empty.length) add('missing', null, empty[0], empty.length === 1 ? 'Falta 1 titular na escalação' : `Faltam ${empty.length} titulares na escalação`);
  // Avisos: não seguram o jogo.
  for (const [id, i] of seen) {
    const p = findPlayer(state, id);
    if (i > 0 && isAvailable(p) && p.pos !== positions[i]) add('position', p, i, `${p.nick} joga fora de posição`, false);
  }
  const ready = availablePlayers(state);
  if (!ready.some((p) => p.pos === 'GK')) add('noKeeper', null, 0, 'Nenhum goleiro em condições: um garoto da comunidade vai para o gol', false);
  if (ready.length < 11) add('short', null, null, `Só ${ready.length} em condições de jogo: garotos da comunidade completam o time`, false);
  return out;
}

export const lineupIssues = (state) => lineupProblems(state).filter((x) => x.blocking).map((x) => x.text);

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
  if (player.injuredWeeks > 0) return fail(`${player.nick} está lesionado.`);
  if (player.suspended > 0) return fail(`${player.nick} está suspenso${player.suspendedFor ? `: ${player.suspendedFor}` : ''}.`);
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
