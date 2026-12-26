// Briga em campo e confusão no apito final (docs/CONTRATO.md, seção 24). Números e frases em fight-data.js; ganchos em bans.js.
// O sorteio é próprio (semente, temporada e rodada): nada aqui gasta state.rng. A conta é a mesma para os dois lados.
import { MATCH } from './constants.js';
import { chance, createRng, int, pick, random, range, weighted } from './rng.js';
import { addNews, brl, clamp, niceMoney, round2 } from './util.js';
import { divisionInfo, nextFixture, teamById } from './league.js';
import { findPlayer, realSquad } from './lineup.js';
import { changeBond, FRIEND, relation } from './bonds.js';
import { has } from './players.js';
import { addMemo } from './social.js';
import { opponentPlayers } from './match.js';
import { rivalPlus } from './press-hooks.js';
import { ask, freshLine, gain, moveMood, moveReputation, moveSupporters, stakesOf, stream, tell } from './world-core.js';
import { appealCost, openCase } from './world-court.js';
import { fightsOf, forgiveBans, initFights, listText, rounds, serveQueue, suspend } from './bans.js';
import { BANS, CALM, FEWEST, FIGHT, FIGHT_LINES, FOE_TEMPER, OTHER_LINES, OTHERS, SHORT_LINES, STORM, STORM_LINES, TEMPER } from './fight-data.js';

const other = (side) => (side === 'home' ? 'away' : 'home');
const sideIndex = (side) => (side === 'home' ? 0 : 1);
const mySide = (match) => (match.isHome ? 'home' : 'away');
const teamOf = (state, side) => teamById(state, side === 'home' ? state.match.homeId : state.match.awayId);
const rivalOf = (state) => teamOf(state, other(mySide(state.match)));
const fillIn = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const say = (state, rng, book, key, vars) => fillIn(book[key][freshLine(state, rng, `briga:${key}`, book[key].length)], vars);

// ---------- quem é quem ----------
// O pavio do adversário é dele: o mesmo jogador, o mesmo pavio, a temporada inteira.
export function foeTemper(state, team, name) {
  const r = random(createRng(`${state.sim.seed}:pavio:${state.season.number}:${team.id}:${name}`));
  return r < FOE_TEMPER.hothead ? TEMPER.hothead : r < FOE_TEMPER.hothead + FOE_TEMPER.calm ? 0.65 : 1;
}
export function temperOf(state, p) {
  let t = 1;
  for (const id of p.traits ?? []) t *= TEMPER[id] ?? 1;
  if (p.morale < 35) t *= 1.25;
  if (fightsOf(state).calm[p.id] > state.sim.week) t *= CALM.factor;
  return clamp(t, 0.3, 3);
}

// Quem está em campo de um lado. ref: o objeto da simulação (jogador seu ou nome do adversário).
function onField(state, side) {
  const { match } = state;
  const { sim } = match;
  if (side !== mySide(match)) {
    const team = rivalOf(state);
    return sim.oppPlayers.filter((p) => !p.off).map((p) => ({ side, id: null, name: p.name, pos: p.pos, booked: p.yellow, temper: foeTemper(state, team, p.name), ref: p }));
  }
  return sim.slots.filter((s) => s.id && !sim.injured.includes(s.id)).map((s) => {
    const p = findPlayer(state, s.id);
    return { side, id: p.id, name: p.nick || p.name, pos: s.pos, booked: sim.yellows.includes(p.id), temper: temperOf(state, p), ref: p };
  });
}
export function headcount(state) {
  const { match } = state;
  const { sim } = match;
  const mine = sim.slots.filter((s) => s.id && !sim.injured.includes(s.id)).length;
  const theirs = sim.oppPlayers.filter((p) => !p.off).length;
  return match.isHome ? [mine, theirs] : [theirs, mine];
}

// Jogo com time de menos: o lado que não pode continuar, ou null.
export function tooFew(state) {
  const [home, away] = headcount(state);
  return home < FEWEST ? 'home' : away < FEWEST ? 'away' : null;
}
export function shortText(state, side) {
  const { match } = state;
  const [h, a] = [teamById(state, match.homeId).name, teamById(state, match.awayId).name];
  const rng = stream(state, `falta-gente:${state.season.number}:${match.round}`);
  return fillIn(pick(rng, SHORT_LINES), { t: side === 'home' ? h : a, h, a, s0: match.score[0], s1: match.score[1] });
}

// ---------- o clima do jogo ----------
// Os dois times já brigaram nesta temporada?
const openBill = (state, teamId) => fightsOf(state).meets.filter((m) => m.season === state.season.number && m.teamId === teamId);

export function heatOf(state) {
  const { match } = state;
  const { stakes, atmosphere, referee, score } = match;
  const diff = Math.abs(score[0] - score[1]);
  const hard = match.events.filter((e) => e.type === 'foul' || e.type === 'yellow' || e.type === 'red').length;
  const F = FIGHT;
  return (stakes?.derby ? F.derby : 1) * (stakes?.decisive ? F.decisive : 1)
    * (openBill(state, rivalOf(state).id).length ? F.feud : 1)
    * (F.referee[referee?.style] ?? 1)
    * (F.crowd[0] + F.crowd[1] * (atmosphere?.tension ?? 0.4))
    * (F.clock[0] + (F.clock[1] * match.minute) / 90)
    * (diff <= 1 ? F.close : diff >= 3 ? F.rout : F.wide)
    * (1 + F.heat * hard)
    * (14 / state.season.totalRounds) ** F.length;
}

// ---------- a fagulha ----------
// { kind, w, a, buddy }: a = lado de quem chega duro, provoca ou reclama.
function sparkOf(last) {
  const S = FIGHT.spark;
  const { incident, type, kind, side } = last;
  if (incident) {
    if (!incident.error || !incident.favors) return null;
    return { kind: 'fight:talk', w: S.judge, a: other(incident.favors) };
  }
  if (!side) return null;
  const w = type === 'goal' ? S.goal : S[type]?.[kind];
  if (!w) return null;
  if (type === 'goal') return { kind: 'fight:goal', w, a: side, who: true };
  if (type === 'save') return { kind: 'fight:corner', w, a: side };
  if (type === 'injury') return { kind: 'fight:foul', w, a: other(side), buddy: true };
  if (type === 'red') return { kind: 'fight:talk', w, a: side };           // quem fez a falta já saiu: a conversa é dos outros
  return { kind: kind === 'dissent' ? 'fight:talk' : 'fight:foul', w, a: side, who: true, buddy: kind !== 'dissent' };
}

const LINE = { GK: 0, DEF: 1.2, MID: 1.1, ATT: 1 };
const drawOne = (rng, list, extra = () => 1) => {
  const able = list.filter((x) => LINE[x.pos] > 0);
  return able.length ? weighted(rng, able, (x) => LINE[x.pos] * x.temper * extra(x)) : null;
};

/* Chamar antes de cada passo da partida: olha o último lance e, se ele acendeu alguma coisa, devolve a briga já em match.events; senão null.
   expel(sideIndex, player): expulsão de match.js. */
export function fightStep(state, expel) {
  const { match } = state;
  if (!match.referee || match.finished || match.sim.stage !== 'play') return null;
  const n = match.events.length;
  const memo = (match.sim.fight ??= { rng: stream(state, `briga:${state.season.number}:${match.round}`), seen: n, done: 0 });
  if (memo.seen >= n) return null;
  memo.seen = n;
  if (memo.done) return null;                          // uma briga por jogo já dá assunto
  const last = match.events[n - 1];
  const spark = sparkOf(last);
  if (!spark || match.events.filter((e) => e.type !== 'sub').length >= MATCH.maxEvents - (match.half === 1 ? 5 : 3)) return null;

  const { rng } = memo;
  const sides = { home: onField(state, 'home'), away: onField(state, 'away') };
  const b = other(spark.a);
  const feud = openBill(state, rivalOf(state).id).find((m) => sides[mySide(match)].some((x) => x.id === m.who) && sides[other(mySide(match))].some((x) => x.name === m.foe));
  let key = spark.kind;
  let p = (spark.who && sides[spark.a].find((x) => (last.playerId ? x.id === last.playerId : x.name === last.playerName) && x.pos !== 'GK')) || drawOne(rng, sides[spark.a]);
  let q = null;
  if (feud && chance(rng, 0.5)) {
    key = 'fight:again';
    const pair = [sides[mySide(match)].find((x) => x.id === feud.who), sides[other(mySide(match))].find((x) => x.name === feud.foe)];
    [p, q] = pair[0].side === spark.a ? pair : pair.reverse();
  } else {
    // Quem responde: o próprio que sofreu a falta ou um companheiro que compra a briga (amigo compra mais).
    const buddy = spark.buddy && chance(rng, FIGHT.buddy);
    const hurt = buddy && b === mySide(match) ? (last.type === 'injury' ? { id: last.playerId } : drawOne(rng, sides[b])) : null;
    const near = hurt?.id ? findPlayer(state, hurt.id) : null;
    q = drawOne(rng, near ? sides[b].filter((x) => x.id !== near.id) : sides[b], near ? (x) => (relation(state, near, x.ref) >= FRIEND ? 2 : 1) : undefined);
    if (buddy) key = 'fight:buddy';
    if (near && q) q = { ...q, saved: near.id };
  }
  if (!p || !q) return null;
  const odds = Math.min(FIGHT.cap, FIGHT.base * spark.w * heatOf(state) * ((p.temper + q.temper) / 2));
  if (!chance(rng, odds)) return null;

  // O que o juiz faz. Ninguém fica com time de pelada.
  const spare = (x) => sides[x.side].length > FIGHT.floor;
  if (!spare(p) && !spare(q)) return null;
  const answers = key === 'fight:foul' || key === 'fight:buddy' || key === 'fight:goal' ? 1.5 : 1;      // quem vai tirar satisfação costuma pagar mais
  let [x, y] = chance(rng, (q.temper * answers) / (q.temper * answers + p.temper)) ? [q, p] : [p, q];
  if (!spare(x)) [x, y] = [y, x];
  const both = spare(y) && chance(rng, FIGHT.both[match.referee.style] ?? 0.45);
  const cards = [card(x, 'red', 'start')];
  if (both) cards.push(card(y, 'red', 'answer'));
  else if (!y.booked) cards.push(card(y, 'yellow', 'answer'));
  const extra = [];
  for (const share of FIGHT.joined) {
    if (!chance(rng, share)) break;
    const side = extra.length ? other(extra[0].side) : chance(rng, 0.5) ? 'home' : 'away';
    const j = drawOne(rng, sides[side].filter((z) => !z.booked && z.name !== p.name && z.name !== q.name));
    if (j) extra.push(j);
  }
  cards.push(...extra.map((j) => card(j, 'yellow', 'join')));

  const vars = { p: p.name, q: q.name, t: teamOf(state, p.side).name, o: teamOf(state, q.side).name, x: x.name, y: y.name, j: extra[0]?.name, k: extra[1]?.name };
  const parts = [say(state, rng, FIGHT_LINES, key, vars), say(state, rng, FIGHT_LINES, both ? 'card:both' : y.booked ? 'card:free' : 'card:one', vars)];
  // Quem levou amarelo por chegar junto só entra na frase quando cabe; na lista de cartões está sempre.
  if (extra.length) parts.push(say(state, rng, FIGHT_LINES, `join:${extra.length}`, vars));
  const text = (parts.join(' ').length <= 175 ? parts : parts.slice(0, 2)).join(' ');
  const kind = key === 'fight:buddy' || key === 'fight:again' ? spark.kind : key;
  const incident = {
    minute: match.minute, kind, side: x.side, favors: null, stops: Math.round(range(rng, 90, 260) / 10) * 10, text,
    buddy: key === 'fight:buddy', again: key === 'fight:again', duo: [who(p), who(q)], cards, ...(q.saved ? { saved: q.saved } : {}),
  };
  memo.done += 1;
  for (const c of cards) apply(state, c, expel);
  const event = { minute: match.minute, type: 'red', side: x.side, playerId: x.id, playerName: x.name, text, score: match.score.slice(), kind, incident };
  match.incidents.push(structuredClone(incident));      // cópia inteira: no save, cada objeto mora num lugar só
  match.events.push(event);
  return event;
}

const who = (x) => ({ side: x.side, playerId: x.id, playerName: x.name });
const card = (x, color, role) => ({ ...who(x), color, role });

function apply(state, c, expel) {
  const { match } = state;
  const { sim } = match;
  const mine = c.side === mySide(match);
  const p = mine ? findPlayer(state, c.playerId) : sim.oppPlayers.find((o) => o.name === c.playerName);
  if (c.color === 'yellow') {
    if (!mine) p.yellow = true;
    else if (!sim.yellows.includes(p.id)) sim.yellows.push(p.id);
    return;
  }
  expel(sideIndex(c.side), p);
  if (mine) Object.assign(sim.reds.at(-1), { fight: true, games: FIGHT.games });
}

// ---------- confusão no apito final ----------
// O que deixou o jogo entalado: { motivo: peso } e quem saiu mais contrariado com cada um.
function grievances(state) {
  const { match } = state;
  const W = STORM.weight;
  const out = {};
  const { score, stakes } = match;
  const diff = Math.abs(score[0] - score[1]);
  if (stakes?.derby) out.derby = { w: W.derby };
  if (stakes?.decisive) out.decisive = { w: W.decisive };
  if (openBill(state, rivalOf(state).id).length) out.feud = { w: W.feud };
  const goal = match.events.findLast((e) => e.type === 'goal');
  if (goal && goal.minute >= STORM.lateFrom && diff <= 1 && (diff === 0 || score[sideIndex(goal.side)] > score[sideIndex(other(goal.side))])) out.late = { w: W.late, sore: other(goal.side) };
  const wrong = match.incidents.findLast((i) => i.error && i.favors && (i.minute >= STORM.judgeFrom || i.scored));
  if (wrong) out.judge = { w: W.judge, sore: other(wrong.favors) };
  if (match.incidents.some((i) => i.kind.startsWith('fight:'))) out.fight = { w: W.fight };
  if (rivalPlus(match) > 0) out.talk = { w: W.talk };
  return out;
}

export function stormOdds(state) {
  const { match } = state;
  const why = grievances(state);
  const sum = Object.values(why).reduce((n, x) => n + x.w, 0);
  if (!sum) return 0;
  const { last } = fightsOf(state);
  const gap = last ? state.season.number - last.season : state.season.number - 1;
  if (last && gap === 0) return 0;                     // uma por temporada já fica na história
  const rest = last && gap === 1 ? STORM.after : gap >= STORM.dryAfter ? STORM.dry : 1;
  const diff = Math.min(3, Math.abs(match.score[0] - match.score[1]));
  return Math.min(STORM.cap, STORM.base * sum ** STORM.power * STORM.margin[diff] * (0.75 + 0.5 * (match.atmosphere?.tension ?? 0.4))
    * (why.derby || why.decisive ? 1 : STORM.common) * rest);
}

const COUNTS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const inWords = (n) => COUNTS[n] ?? String(n);

/* No apito final, com match.finished já ligado e o lance `end` pronto: se o tempo fechar, pendura a confusão nele. O placar não muda.
   Ninguém sai do campo na simulação (o jogo acabou): os vermelhos entram em sim.reds com final: true. force: { size } só para teste e galeria. */
export function stormAtWhistle(state, end, force = null) {
  const { match } = state;
  if (!match.referee || !match.incidents) return null;
  const rng = stream(state, `confusao:${state.season.number}:${match.round}`);
  const odds = stormOdds(state);
  if (!chance(rng, odds) && !force) return null;
  const why = grievances(state);
  const hot = why.derby && why.decisive;
  const size = force?.size ?? weighted(rng, Object.keys(STORM.sizes), (k) => STORM.sizes[k][0] * (hot && (k === 'big' || k === 'all') ? 2 : 1));
  const field = { home: onField(state, 'home'), away: onField(state, 'away') };
  const bench = { home: [], away: [] };
  bench[mySide(match)] = match.bench.map((id) => findPlayer(state, id)).filter((p) => p && !p.temp && !(p.injuredWeeks > 0))
    .map((p) => ({ side: mySide(match), id: p.id, name: p.nick || p.name, pos: p.pos, temper: temperOf(state, p), ref: p, bench: true }));

  const out = { home: field.home.slice(), away: field.away.slice() };
  if (size !== 'all') {
    const [, min, max] = STORM.sizes[size];
    const total = int(rng, min, max);
    const home = clamp(Math.round(total * range(rng, 0.36, 0.64)), 1, total - 1);
    for (const [side, n] of [['home', home], ['away', total - home]]) {
      const extra = size === 'small' ? 0 : Math.min(bench[side].length, Math.round(n * STORM.bench));
      out[side] = [...some(rng, field[side], n - extra), ...some(rng, bench[side], extra)];
    }
  }
  const cards = [];
  for (const side of ['home', 'away']) {
    out[side].sort((a, b) => b.temper - a.temper);
    out[side].forEach((x, i) => cards.push({ ...card(x, 'red', i === 0 ? 'start' : 'join'), ...(x.bench ? { bench: true } : {}) }));
  }
  const mine = cards.filter((c) => c.side === mySide(match));
  for (const c of mine) if (!match.sim.reds.some((r) => r.id === c.playerId)) match.sim.reds.push({ id: c.playerId, second: false, fight: true, final: true, games: STORM.games[c.role] });

  // A frase: por que começou e quanto sobrou.
  const keys = Object.keys(why).filter((k) => STORM_LINES[k]);
  const key = keys.length && chance(rng, 0.75) ? weighted(rng, keys, (k) => why[k].w * (why[k].sore ? 1.6 : 1)) : 'any';
  const lost = match.score[0] === match.score[1] ? (chance(rng, 0.5) ? 'home' : 'away') : match.score[0] < match.score[1] ? 'home' : 'away';
  const sore = why[key]?.sore ?? lost;
  const [h, a] = [teamById(state, match.homeId).name, teamById(state, match.awayId).name];
  const n = cards.length;
  const vars = {
    h, a, x: teamOf(state, sore).name, y: teamOf(state, other(sore)).name, n: inWords(n), names: listText(cards.map((c) => c.playerName)),
    m: inWords(out.home.length), k: inWords(out.away.length),
  };
  const text = `${say(state, rng, STORM_LINES, key, vars)} ${say(state, rng, STORM_LINES, size, vars)}`;
  const start = (side) => who(out[side][0]);
  const incident = { minute: match.minute, kind: 'fight:final', side: sore, favors: null, stops: 0, text, size, why: key, count: n, duo: [start(sore), start(other(sore))], cards };
  end.incident = incident;
  end.text += ` ${text}`;
  match.incidents.push(structuredClone(incident));
  return incident;
}

function some(rng, list, n) {
  const left = list.slice();
  const out = [];
  while (out.length < n && left.length) {
    const x = weighted(rng, left, (p) => p.temper * (p.pos === 'GK' ? 0.5 : 1));
    left.splice(left.indexOf(x), 1);
    out.push(x);
  }
  return out;
}

// ---------- fechamento da rodada ----------
const badForm = (team, reds) => { if (reds) team.form = round2(clamp((team.form ?? 0) - OTHERS.form * reds, -3, 3)); };
// Briga custa confiança, mas sozinha não derruba ninguém: com a diretoria já no limite, ela não empurra mais.
const board = (state, n) => {
  if (!state.board) return;
  const now = state.board.confidence;
  state.board.confidence = clamp(Math.round(n < 0 ? Math.max(Math.min(now, 25), now + n) : now + n), 0, 100);
};
const pressure = (state, n) => { if (state.press) state.press.pressure = clamp(Math.round(state.press.pressure + n), 0, 100); };

/* Em closeWorldWeek, com a rodada já virada, os cartões da rodada já descontados e state.match ainda de pé, antes do tribunal da semana.
   Devolve o que houve nos outros jogos, para os fatos da rodada. */
export function closeFights(state, { diff }, lines) {
  const { match } = state;
  const f = initFights(state);
  serveQueue(state, lines);
  const mine = mySide(match);
  const rival = rivalOf(state);
  for (const inc of match.incidents.filter((i) => i.kind.startsWith('fight:'))) {
    const reds = inc.cards.filter((c) => c.color === 'red');
    const ours = reds.filter((c) => c.side === mine).map((c) => ({ ...c, p: findPlayer(state, c.playerId) })).filter((c) => c.p && !c.p.temp);
    const theirs = reds.filter((c) => c.side !== mine);
    badForm(rival, theirs.length);
    const [a, b] = inc.duo;
    const [me, foe] = a.side === mine ? [a, b] : [b, a];
    f.meets.unshift({ season: state.season.number, round: match.round, teamId: rival.id, who: me.playerId, foe: foe.playerName });
    f.meets.length = Math.min(f.meets.length, 12);
    f.log.unshift({ season: state.season.number, round: match.round, teamId: rival.id, kind: inc.kind, mine: ours.length, theirs: theirs.length });
    f.log.length = Math.min(f.log.length, 20);
    if (inc.kind === 'fight:final') afterStorm(state, inc, ours, theirs, rival, lines);
    else afterFight(state, inc, ours, foe, rival, diff, lines);
  }
  for (const [id, week] of Object.entries(f.calm)) if (week <= state.sim.week) delete f.calm[id];
  return othersFight(state, lines);
}

const outText = (n) => (n === 1 ? 'da próxima rodada' : `das próximas ${n} rodadas`);

function afterFight(state, inc, ours, foe, rival, diff, lines) {
  const { match } = state;
  if (match.stakes.derby) moveMood(state, 1);
  if (!ours.length) return;
  const mates = match.onPitch.map((id) => findPlayer(state, id)).filter((p) => p && !p.temp);
  for (const { p } of ours) {
    const games = suspend(state, p, FIGHT.games, `briga no jogo com o ${rival.name}`, BANS.keepFight);
    tell(state, lines, 'squad', games
      ? `${p.nick} foi expulso na briga com ${foe.playerName} e está fora ${outText(games)}.`
      : `${p.nick} foi expulso na briga. Falta gente no elenco, e a federação deixou o gancho para depois.`);
    if (inc.buddy && inc.duo[1].playerId === p.id) {
      // Comprou a briga do companheiro: o grupo gosta, e quem foi defendido não esquece.
      for (const q of mates) if (q !== p) { changeBond(state, p.id, q.id, q.id === inc.saved ? 8 : 2); addMemo(q, `Viu ${p.nick} comprar a briga do grupo`, 3, 3); }
      const saved = findPlayer(state, inc.saved);
      if (saved && !mates.includes(saved)) changeBond(state, p.id, saved.id, 8);
    } else if (diff <= 0) for (const q of mates) if (q !== p && (has(q, 'professional') || has(q, 'leader'))) addMemo(q, `Achou bobagem a expulsão de ${p.nick}`, -3, 3);
  }
  board(state, -1);
  const c = openCase(state, 'fight:players', { where: mySide(match), derby: match.stakes.derby, minute: inc.minute, players: ours.map((x) => ({ id: x.p.id, role: x.role === 'start' ? 'start' : 'join' })) });
  if (c) lines.push(c.text);
  const lead = ours[0].p;
  // Nem toda expulsão vira reunião: às vezes só a imprensa pergunta.
  if (chance(stream(state, `mesa-briga:${state.season.number}:${match.round}`), 0.65)) ask(state, 'briga:punir', { playerId: lead.id, foe: foe.playerName, rival: rival.name, buddy: inc.buddy && inc.duo[1].playerId === lead.id }, { weeks: 1, urgent: true });
}

function afterStorm(state, inc, ours, theirs, rival, lines) {
  const { match } = state;
  const f = initFights(state);
  f.last = { season: state.season.number, round: match.round, teamId: rival.id, count: inc.count, size: inc.size };
  const names = ours.map((x) => x.p.nick);
  const head = names.length
    ? `Confusão depois do apito contra o ${rival.name}: ${inc.count} expulsos, ${names.length} do seu time (${listText(names, 5)}). O resultado do jogo não muda.`
    : `Confusão depois do apito contra o ${rival.name}: ${inc.count} expulsos, nenhum seu.`;
  tell(state, lines, 'club', head);
  // Quem começou cumpre primeiro; o bolo entra enquanto houver gente para escalar.
  const later = [];
  const now = [];
  for (const { p, role } of ours.slice().sort((a, b) => (a.role === 'start' ? 0 : 1) - (b.role === 'start' ? 0 : 1))) {
    const games = suspend(state, p, STORM.games[role], `confusão no fim do jogo com o ${rival.name}`);
    if (games) now.push(`${p.nick} (${rounds(games)})`); else later.push(p.nick);
  }
  if (now.length) tell(state, lines, 'squad', `Fora por gancho: ${listText(now)}.`);
  if (later.length) tell(state, lines, 'squad', `Para não faltar time, ${listText(later, 5)} ${later.length === 1 ? 'cumpre' : 'cumprem'} o gancho depois, conforme os outros voltarem.`);
  // Apanharam juntos: o grupo se fecha. O profissional torce o nariz; a diretoria torce o nariz e a boca.
  for (let i = 0; i < Math.min(8, ours.length); i++) for (let j = i + 1; j < Math.min(8, ours.length); j++) changeBond(state, ours[i].p.id, ours[j].p.id, 3);
  for (const p of realSquad(state)) {
    if (has(p, 'professional')) addMemo(p, 'Sentiu vergonha da confusão', -4, 4);
    else if (ours.some((x) => x.p === p)) addMemo(p, 'Fechou com o grupo na confusão', 4, 4);
  }
  board(state, inc.size === 'small' ? -2 : -4);
  pressure(state, 4);
  moveReputation(state, -1);
  moveSupporters(state, { heat: 5, relation: 2 });
  if (match.stakes.derby) moveMood(state, 2);
  if (!ours.length) return;
  const c = openCase(state, 'fight:final', { where: mySide(match), derby: match.stakes.derby, minute: 90, players: ours.map((x) => ({ id: x.p.id, role: x.role })) });
  if (c) lines.push(c.text);
  ask(state, 'briga:geral', { ids: ours.map((x) => x.p.id), rival: rival.name, count: inc.count }, { weeks: 1, urgent: true });
}

// ---------- os outros jogos da rodada ----------
// A mesma conta, sem lance a lance: clássico e placar apertado esquentam. Quem perde jogador para o gancho perde fase.
function othersFight(state, lines) {
  const { match, season } = state;
  const { teams, rounds: total = season.totalRounds } = divisionInfo(state);
  const base = OTHERS.perSeason / Math.max(1, (teams / 2 - 1) * total);
  const next = nextFixture(state)?.opponent?.id;
  const out = [];
  for (const g of season.fixtures[match.round]) {
    if (g.homeId === match.homeId || !g.score) continue;
    const [home, away] = [teamById(state, g.homeId), teamById(state, g.awayId)];
    const rng = stream(state, `briga-fora:${season.number}:${match.round}:${g.homeId}`);
    const derby = home.rivalId === away.id;
    const close = Math.abs(g.score[0] - g.score[1]) <= 1;
    if (!chance(rng, base * (derby ? OTHERS.derby : 0.9) * (close ? FIGHT.close : FIGHT.wide))) continue;
    const pickOf = (team) => weighted(rng, opponentPlayers(state, team).filter((p) => p.pos !== 'GK'), (p) => foeTemper(state, team, p.name)).name;
    const [p, q] = [pickOf(home), pickOf(away)];
    const storm = (derby || close) && chance(rng, OTHERS.storm * (derby ? 2 : 1));
    const n = storm ? int(rng, 3, 7) : 2;
    badForm(home, Math.ceil(n / 2));
    badForm(away, Math.floor(n / 2));
    const text = fillIn(pick(rng, OTHER_LINES[storm ? 'storm' : 'fight']), { p, q, h: home.name, a: away.name, n: inWords(n) });
    addNews(state, 'club', text);
    const hit = [home, away].find((t) => t.id === next);
    if (hit) lines.push(`O ${hit.name}, seu próximo adversário, joga sem ${hit === home ? p : q}, que pegou gancho por briga.`);
    out.push({ homeId: g.homeId, awayId: g.awayId, storm, count: n, names: [p, q], text });
  }
  return out;
}

// Fim de startNextSeason.
export function fightsSeason(state, lines) {
  forgiveBans(state, lines);
  const f = initFights(state);
  f.meets = f.meets.filter((m) => m.season >= state.season.number);
}

// ---------- decisões ----------
const calmDown = (state, ids) => { const f = initFights(state); for (const id of ids) f.calm[id] = state.sim.week + CALM.weeks; };
const present = (state, d) => (d.ids ?? []).map((id) => findPlayer(state, id)).filter((p) => p && !p.temp);
const fineOf = (players) => niceMoney(players.reduce((n, p) => n + p.wage, 0));

export const FIGHT_DILEMMAS = {
  'briga:punir': {
    valid: (state, d) => !!findPlayer(state, d.playerId),
    build: (state, d) => {
      const p = findPlayer(state, d.playerId);
      if (!p) return null;
      const cash = fineOf([p]);
      const options = [
        ['Multar o jogador', `Caixa +${brl(cash)}; confiança da diretoria +3; moral de ${p.nick} cai; por ${CALM.weeks} rodadas ele pensa duas vezes antes de brigar`],
        ['Bancar em público', `Moral de ${p.nick} e dos amigos dele sobe; confiança da diretoria -3; pressão da imprensa +3`],
      ];
      const data = { ...d, cash };
      if (p.suspended > 0) {
        data.cost2 = appealCost(state);
        options.push(['Recorrer do gancho', `Caixa -${brl(data.cost2)}; metade de chance de o gancho de ${p.nick} cair um jogo, com risco pequeno de subir`]);
      }
      return {
        title: 'Cabeça quente tem preço',
        body: d.buddy ? `${p.nick} comprou a briga de um companheiro contra ${d.foe}, do ${d.rival}, e saiu expulso. O grupo quer saber de que lado você está.`
          : `${p.nick} trocou empurrões com ${d.foe}, do ${d.rival}, e deixou o time com um a menos. O grupo espera a sua reação.`,
        options, data,
      };
    },
    apply: [
      (state, d) => {
        const p = findPlayer(state, d.playerId);
        gain(state, d.cash);
        board(state, 3);
        calmDown(state, [p.id]);
        addMemo(p, 'Levou multa pela expulsão', has(p, 'hothead') || d.buddy ? -9 : -6, 5);
        if (d.buddy) for (const q of realSquad(state)) if (q !== p && relation(state, p, q) >= FRIEND) addMemo(q, `Achou injusta a multa de ${p.nick}`, -3, 4);
        return `${p.nick} pagou a multa e prometeu contar até dez. O grupo entendeu que a regra vale para todo mundo.`;
      },
      (state, d) => {
        const p = findPlayer(state, d.playerId);
        board(state, -3);
        pressure(state, 3);
        addMemo(p, 'Você bancou ele na briga', 8, 5);
        for (const q of realSquad(state)) if (q !== p && relation(state, p, q) >= FRIEND) addMemo(q, `Gostou de ver você bancar ${p.nick}`, 4, 4);
        return `"Prefiro segurar um bravo", você disse. ${p.nick} ouviu e correu mais no treino. A diretoria ouviu e não disse nada.`;
      },
      (state, d) => {
        const p = findPlayer(state, d.playerId);
        const x = random(stream(state, `recurso-briga:${state.sim.week}:${p.id}`));
        if (x < 0.5) {
          p.suspended -= 1;
          if (p.suspended <= 0) { p.suspended = 0; delete p.suspendedFor; }
          return p.suspended ? `O recurso colou: ${p.nick} perde ${rounds(p.suspended)}.` : `O recurso colou: ${p.nick} está livre para a próxima rodada.`;
        }
        if (x > 0.88) { p.suspended = Math.min(BANS.max, p.suspended + 1); return `O tribunal viu as imagens de novo e não gostou: ${p.nick} fica fora por ${rounds(p.suspended)}.`; }
        return `Recurso negado: ${p.nick} cumpre o gancho inteiro.`;
      },
    ],
  },
  'briga:geral': {
    valid: (state, d) => present(state, d).length > 0,
    build: (state, d) => {
      const list = present(state, d);
      if (!list.length) return null;
      const cash = fineOf(list);
      const cost2 = niceMoney(appealCost(state) * 1.5);
      return {
        title: 'A súmula chegou, e é comprida',
        body: `${inWords(d.count).replace(/^./, (c) => c.toUpperCase())} expulsos no jogo com o ${d.rival}, ${list.length === 1 ? 'um seu' : `${inWords(list.length)} seus`}: ${listText(list.map((p) => p.nick), 3)}. Diretoria, vestiário e imprensa querem ouvir você.`,
        options: [
          ['Multar todos os expulsos', `Caixa +${brl(cash)}; confiança da diretoria +4; moral dos expulsos cai; por ${CALM.weeks} rodadas eles pensam duas vezes antes de brigar`],
          ['Fechar com o grupo', 'Moral dos expulsos sobe; humor da torcida +2; confiança da diretoria -4; pressão da imprensa +5'],
          ['Recorrer em bloco', `Caixa -${brl(cost2)}; metade de chance, para cada expulso, de o gancho cair um jogo`],
        ],
        data: { ...d, cash, cost2 },
      };
    },
    apply: [
      (state, d) => {
        const list = present(state, d);
        gain(state, d.cash);
        board(state, 4);
        calmDown(state, list.map((p) => p.id));
        for (const p of list) addMemo(p, 'Levou multa pela confusão', has(p, 'hothead') ? -8 : -5, 5);
        return `${list.length === 1 ? 'Multa aplicada' : `${list.length} multas`} e uma reunião de vinte minutos. O dinheiro foi para o caixa; o silêncio, para o ônibus.`;
      },
      (state, d) => {
        board(state, -4);
        pressure(state, 5);
        moveMood(state, 2);
        for (const p of present(state, d)) addMemo(p, 'Você fechou com o grupo', 6, 5);
        return '"Aqui ninguém anda sozinho", você disse. O vestiário aplaudiu, a arquibancada também, e a diretoria pediu um café bem forte.';
      },
      (state, d) => {
        const rng = stream(state, `recurso-geral:${state.sim.week}`);
        const f = initFights(state);
        const free = [];
        for (const p of present(state, d)) {
          const wait = f.queue.find((q) => q.id === p.id);
          if (!(p.suspended > 0) && !wait) continue;
          if (!chance(rng, 0.5)) continue;
          if (p.suspended > 0) { p.suspended -= 1; if (!p.suspended) delete p.suspendedFor; } else { wait.games -= 1; f.queue = f.queue.filter((q) => q.games > 0); }
          free.push(p.nick);
        }
        return free.length ? `O tribunal ouviu a defesa: um jogo a menos para ${listText(free, 5)}.` : 'O tribunal leu a súmula inteira, em voz alta, e manteve tudo como estava.';
      },
    ],
  },
};

// ---------- consultas ----------
const LEVELS = [[1.9, 'morno'], [3.6, 'quente'], [Infinity, 'fervendo']];
/* Quanto o próximo jogo cheira a briga: { level: 'frio' | 'morno' | 'quente' | 'fervendo', text, reasons, hotheads: [{ playerId, nick }] }, ou null sem jogo marcado. */
export function fightRisk(state) {
  const game = state.match ?? nextFixture(state);
  if (!game) return null;
  const stakes = state.match?.stakes ?? stakesOf(state, game.homeId, game.awayId, game.round);
  const rival = teamById(state, game.homeId === state.teams.find((t) => t.isPlayer).id ? game.awayId : game.homeId);
  const bill = openBill(state, rival.id);
  const hot = state.lineup.starters.map((id) => findPlayer(state, id)).filter((p) => p && temperOf(state, p) >= 1.8);
  const reasons = [];
  if (stakes.derby) reasons.push('é clássico');
  if (stakes.decisive) reasons.push('vale a temporada');
  if (bill.length) reasons.push(`teve briga no outro jogo com o ${rival.name}`);
  if (hot.length) reasons.push(`${listText(hot.map((p) => p.nick), 2)} ${hot.length === 1 ? 'tem' : 'têm'} pavio curto`);
  const score = (stakes.derby ? FIGHT.derby : 1) * (stakes.decisive ? FIGHT.decisive : 1) * (bill.length ? FIGHT.feud : 1) * (1 + 0.18 * hot.length);
  const level = score <= 1.2 ? 'frio' : LEVELS.find(([max]) => score < max)[1];
  const text = !reasons.length ? 'Nada no ar além de futebol.' : `${{ frio: 'Clima normal', morno: 'Clima de atenção', quente: 'A chapa pode esquentar', fervendo: 'Jogo com cheiro de confusão' }[level]}: ${listText(reasons)}.`;
  return { level, text, reasons, hotheads: hot.map((p) => ({ playerId: p.id, nick: p.nick })) };
}
