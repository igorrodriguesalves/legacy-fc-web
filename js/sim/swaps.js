// Consultas da troca de jogadores: quem está em cada vaga, o efeito exato de uma troca e as sugestões do auxiliar.
// Tudo puro: a troca é feita pelo próprio comando numa cópia do que ele altera.
import { LIFE } from './constants.js';
import { AUTO, BANDS, ROTATE, SWAP, WHY } from './swap-data.js';
import { fail, round2 } from './util.js';
import { chemistryOf } from './bonds.js';
import { effective, findPlayer, isAvailable, lineupStrength, setStarter, slotPositions } from './lineup.js';
import { mySectors, substitute } from './match.js';
import { has } from './players.js';
import { matchRatings } from './press.js';
import { EXPECTED } from './social.js';
import { playerFitness } from './report.js';

// As onze vagas, na ordem da formação. id null = vaga aberta (expulsão, ou lesão sem troca).
function slotsOf(state) {
  const { match, lineup } = state;
  if (match) return match.sim.slots.map(({ pos, id }, slot) => ({ slot, pos, id: match.onPitch.includes(id) ? id : null }));
  return slotPositions(lineup.formation).map((pos, slot) => ({ slot, pos, id: findPlayer(state, lineup.starters[slot])?.id ?? null }));
}

// Faixas para a tela pintar e etiquetar, e a faixa de um valor (null fica sem faixa).
export const bands = () => structuredClone(BANDS);
const bandOf = (list, value) => (value === null || value === undefined ? null : list.find((b) => b.below === null || value < b.below).id);

// Cartão pela regra de suspensão real: booked = amarelo neste jogo; oneFromBan = pendurado, o próximo amarelo tira da rodada seguinte.
export function cardState(state, player) {
  const booked = !!state.match?.sim.yellows.includes(player.id);
  return { booked, oneFromBan: !booked && player.yellows === LIFE.yellowsToBan - 1 };
}
export const energyBand = (player) => bandOf(BANDS.energy, player.energy);

export function pitchSlots(state) {
  const grades = new Map(matchRatings(state).map((r) => [r.playerId, r.rating]));
  return slotsOf(state).map((s) => {
    const p = s.id && findPlayer(state, s.id);
    return {
      ...s,
      ...(p ? cardState(state, p) : { booked: false, oneFromBan: false }),
      energyBand: p ? energyBand(p) : null,
      ratingBand: p ? bandOf(BANDS.rating, grades.get(p.id)) : null,
    };
  });
}

// Cópia rasa: só o que substitute e setStarter escrevem. O resto do estado é compartilhado e ninguém toca.
function sketch(state, inId) {
  const { match: m } = state;
  return {
    ...state,
    squad: state.squad.map((p) => (p.id === inId ? { ...p } : p)),
    teams: state.teams.map((t) => (t.isPlayer ? { ...t } : t)),
    lineup: { ...state.lineup, starters: state.lineup.starters.slice() },
    match: m && {
      ...m,
      onPitch: m.onPitch.slice(),
      bench: m.bench.slice(),
      sim: { ...m.sim, slots: m.sim.slots.map((s) => ({ ...s })), enter: { ...m.sim.enter }, leave: { ...m.sim.leave }, place: { ...m.sim.place }, said: structuredClone(m.sim.said ?? {}) },
    },
  };
}

function strength(state) {
  const s = state.match ? mySectors(state) : lineupStrength(state);
  return { atk: s.atk, mid: s.mid, def: s.def, ovr: (s.atk + s.mid + s.def) / 3 };
}
const eachSector = (f) => Object.fromEntries(['atk', 'mid', 'def', 'ovr'].map((k) => [k, round2(f(k))]));

// O jogador na vaga em que está: tie = entrosamento médio com os vizinhos; cost = pontos perdidos fora da posição.
function inPlace(state, id) {
  const p = findPlayer(state, id);
  const slots = slotsOf(state);
  const at = slots.find((s) => s.id === id);
  const near = at ? chemistryOf(state, state.lineup.formation, slots.map((s) => s.id)).links.filter((l) => l.a === id || l.b === id) : [];
  return {
    id,
    slot: at?.slot ?? null,
    pos: at?.pos ?? null,
    ovr: p.ovr,
    energy: p.energy,
    sharpness: p.sharpness,
    tie: near.length ? round2(near.reduce((n, l) => n + l.value, 0) / near.length) : null,
    improvise: !!at && at.pos !== p.pos,
    cost: at ? round2(effective(p, p.pos) - effective(p, at.pos)) : 0,
  };
}

// Durante a partida testa a substituição; fora dela, a troca na escalação. null se a simulação recusaria.
export function subPreview(state, outId, inId) {
  if (outId === inId) return null;
  const slot = slotsOf(state).findIndex((s) => s.id && s.id === outId);
  if (slot < 0) return null;
  const copy = sketch(state, inId);
  const done = state.match ? substitute(copy, outId, inId) : setStarter(copy, slot, inId);
  if (!done.ok) return null;
  const [a, b] = [strength(state), strength(copy)];
  const delta = eachSector((k) => b[k] - a[k]);
  return {
    before: eachSector((k) => a[k]),
    after: eachSector((k) => b[k]),
    delta,
    verdict: delta.ovr >= SWAP.verdict ? 'melhora' : delta.ovr <= -SWAP.verdict ? 'piora' : 'igual',
    out: inPlace(state, outId),
    in: inPlace(copy, inId),
  };
}

function worry(state, p, pos) {
  const { match } = state;
  if (match.sim.injured.includes(p.id)) return ['injured', 'high'];
  // Goleiro só sai machucado; quem veio do banco fica.
  if (pos === 'GK' || match.sim.enter[p.id] > 0) return null;
  if (p.energy < SWAP.spent) return ['spent', match.minute >= SWAP.spentUrgentFrom ? 'high' : 'mid'];
  const { booked } = cardState(state, p);
  if (booked && has(p, 'hothead')) return ['hothead', 'high'];
  if (p.energy < SWAP.tired) return ['tired', 'mid'];
  if (p.energy < SWAP.heavy && match.minute >= SWAP.poorFrom) return ['heavy', 'mid'];
  if (booked && match.minute >= SWAP.bookedFrom) return ['booked', 'low'];
  return match.minute >= SWAP.poorFrom ? ['poor', 'low'] : null;
}

// O melhor do banco para a vaga. Improviso só para lesionado, ou no bagaço quando o time melhora mesmo assim.
function bestSwap(state, slot, why, used) {
  const bench = state.match.bench.filter((id) => !used.has(id)).map((id) => findPlayer(state, id)).filter(Boolean);
  const same = bench.filter((p) => p.pos === slot.pos);
  if (!same.length && why !== 'injured' && why !== 'spent') return null;
  const outfield = bench.filter((p) => p.pos !== 'GK');
  const pool = same.length ? same : slot.pos !== 'GK' && outfield.length ? outfield : bench;
  const [best] = pool.map((p) => ({ p, view: subPreview(state, slot.id, p.id) })).filter((x) => x.view)
    .sort((a, b) => b.view.delta.ovr - a.view.delta.ovr || b.p.energy - a.p.energy);
  if (!best || why === 'injured') return best ?? null;
  const least = why === 'poor' ? SWAP.poorGain : why === 'heavy' ? SWAP.heavyGain : same.length ? SWAP.accept : SWAP.verdict;
  return best.view.delta.ovr >= least ? best : null;
}

// Gol vazio, ou com um improvisado, e goleiro no banco: sai o jogador de linha que menos faz falta.
function keeperSwap(state) {
  const [goal, ...field] = slotsOf(state);
  if (findPlayer(state, goal.id)?.pos === 'GK') return null;
  const keepers = state.match.bench.filter((id) => findPlayer(state, id)?.pos === 'GK');
  const [best] = field.filter((s) => s.id && !(state.match.sim.enter[s.id] > 0)).flatMap((slot) => keepers.map((id) => ({ slot, p: findPlayer(state, id), view: subPreview(state, slot.id, id) })))
    .filter((x) => x.view).sort((a, b) => b.view.delta.ovr - a.view.delta.ovr);
  return best ?? null;
}

export function subAdvice(state) {
  const { match } = state;
  if (!match || match.finished || match.subsLeft < 1 || !match.bench.length) return [];
  const list = slotsOf(state).filter((s) => s.id).map((slot) => {
    const p = findPlayer(state, slot.id);
    const found = worry(state, p, slot.pos);
    return found && { slot, why: found[0], urgency: found[1], score: WHY[found[0]].score - p.energy / 10 };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  const used = new Set();
  const out = [];
  const add = (slot, best, why, urgency) => {
    used.add(best.p.id);
    const { reason, tag, text } = WHY[why];
    const { delta, verdict } = best.view;
    out.push({ outId: slot.id, inId: best.p.id, slot: slot.slot, reason, urgency, tag, text, improvise: best.view.in.improvise, cost: best.view.in.cost, delta, verdict });
  };
  const goalie = keeperSwap(state);
  if (goalie) add(goalie.slot, goalie, 'keeper', 'high');
  for (const { slot, why, urgency } of list) {
    if (out.length >= Math.min(SWAP.advices, match.subsLeft)) break;
    if (out[0]?.outId === slot.id) continue;
    const best = bestSwap(state, slot, why, used);
    if (best) add(slot, best, why, why === 'poor' && best.view.delta.ovr >= SWAP.poorClear ? 'mid' : urgency);
  }
  return out;
}

// ---------- rodízio antes do jogo ----------
/* Quem poupar e quem ganha chance no próximo jogo, na ordem de importância. Cada troca já conta com as anteriores:
   aplicar a lista inteira com setStarter(state, slot, playId) soma os deltas. [] durante a partida. */
export function rotationAdvice(state) {
  if (state.match) return [];
  const out = [];
  let plan = state;
  const settled = new Set();      // quem já entrou ou saiu nesta lista
  const risky = (p) => playerFitness(state, p.id).risk === 'alto';
  const take = (slot, pool, why) => {
    const [best] = pool.map((p) => ({ p, view: subPreview(plan, slot.id, p.id) })).filter((x) => x.view)
      .sort((a, b) => b.view.delta.ovr - a.view.delta.ovr || b.p.energy - a.p.energy);
    if (!best || best.view.delta.ovr < ROTATE.gives[why]) return;
    out.push({ restId: slot.id, playId: best.p.id, slot: slot.slot, why, delta: best.view.delta });
    settled.add(slot.id).add(best.p.id);
    plan = sketch(plan, best.p.id);
    setStarter(plan, slot.slot, best.p.id);
  };
  const line = () => slotsOf(plan).filter((s) => s.id && s.pos !== 'GK' && !settled.has(s.id)).map((s) => ({ ...s, p: findPlayer(state, s.id) }));
  const bench = (pos) => state.squad.filter((p) => p.pos === pos && !p.temp && isAvailable(p) && !risky(p) && !plan.lineup.starters.includes(p.id) && !settled.has(p.id));

  const worn = line().filter(({ p }) => isAvailable(p) && (p.energy < SWAP.tired || risky(p))).sort((a, b) => a.p.energy - b.p.energy);
  for (const s of worn) {
    if (out.length >= ROTATE.max) break;
    take(s, bench(s.pos).filter((q) => q.energy >= s.p.energy + ROTATE.fresher), s.p.energy < SWAP.spent ? 'spent' : 'tired');
  }
  const hunger = (p) => (p.promise ? 'promise' : p.share !== null && p.share < EXPECTED[p.role] - 0.12 ? 'minutes' : p.sharpness < ROTATE.rusty ? 'rusty' : null);
  const rank = ['promise', 'minutes', 'rusty'];
  const eager = ['DEF', 'MID', 'ATT'].flatMap((pos) => bench(pos)).map((p) => ({ p, why: hunger(p) })).filter((x) => x.why)
    .sort((a, b) => rank.indexOf(a.why) - rank.indexOf(b.why) || b.p.ovr - a.p.ovr);
  let chances = 0;
  for (const { p, why } of eager) {
    if (out.length >= ROTATE.max || chances >= ROTATE.chances) break;
    // A vaga em que ele menos custa, sem tirar quem também tem promessa.
    const [spot] = line().filter((s) => s.pos === p.pos && !s.p.promise).map((s) => ({ s, view: subPreview(plan, s.id, p.id) })).filter((x) => x.view)
      .sort((a, b) => b.view.delta.ovr - a.view.delta.ovr);
    const before = out.length;
    if (spot) take(spot.s, [p], why);
    chances += out.length - before;
  }
  return out;
}

// ---------- o auxiliar troca sozinho ----------
export const autoSubs = (state) => !!state.settings?.autoSubs;

export function setAutoSubs(state, on) {
  if (typeof on !== 'boolean') return fail('Escolha ligar ou desligar as trocas do auxiliar.');
  state.settings = { ...state.settings, autoSubs: on };
  return { ok: true, on };
}

const URGENT = ['injured', 'keeper'];

// A próxima troca que o auxiliar faria sozinho nesta parada, ou null. Sai sempre de subAdvice; used = trocas que já fez na parada.
export function autoSwap(state, used) {
  const { match } = state;
  const { sim } = match;
  if (match.finished || sim.added) return null;
  const crisis = sim.injured.some((id) => match.onPitch.includes(id)) || findPlayer(state, sim.slots[0].id)?.pos !== 'GK';
  if (!crisis && match.minute < AUTO.highFrom) return null;
  return subAdvice(state).find(({ reason, urgency }) => {
    if (URGENT.includes(reason)) return true;
    if (!AUTO.urgency.includes(urgency) || used >= AUTO.perStop) return false;
    if (match.minute < (urgency === 'high' ? AUTO.highFrom : AUTO.midFrom)) return false;
    return match.minute >= AUTO.keepUntil || match.subsLeft > AUTO.keep;
  }) ?? null;
}
