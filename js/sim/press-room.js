// Coletiva: quando há uma, o que perguntam, o que cada resposta faz e a cobrança do que foi dito.
import { chance, pick, weighted } from './rng.js';
import { fail } from './util.js';
import { findPlayer, realSquad } from './lineup.js';
import { openCase } from './world-court.js';
import { effectLog, freshId, is, memoOf, now, outletById, pickOutlet, publish, render, say, stream, studio, weekStream } from './press-core.js';
import { clubFacts } from './press-facts.js';
import { PRESS } from './press-data.js';
import { REACTIONS, SKIPPED, TONES, TOPICS, WORN } from './press-talk.js';
import { PIECES } from './press-week-text.js';

const shrink = (state) => PRESS.shrink[state.season.division];

// ---------- fatos da sala ----------
// Depois do jogo, a imprensa lembra a partida; antes, olha para a próxima. A tabela é sempre a de agora.
export function roomFacts(state) {
  const last = memoOf(state).last;
  const club = clubFacts(state);
  const fresh = last && last.season === state.season.number && last.round === state.season.round;
  const { summary } = state.season;
  const juizNaFila = !!(state.pendingEvent?.id?.startsWith('juiz:') || state.sim.world?.queue?.some((q) => q.id.startsWith('juiz:')));
  return {
    ...(fresh ? last : {}), ...club, hasMatch: !!fresh, climbed: fresh ? last.climbed : false, juizNaFila,
    fresh: state.season.number === 1 && state.season.round === 0,
    ended_: state.season.over && summary ? (summary.champion ? 'title' : summary.promoted ? 'up' : summary.relegated ? 'down' : null) : null,
  };
}

// ---------- abrir ----------
/* No fim da semana: decide se há coletiva. Só quando importa; assunto grande fura o intervalo entre uma e outra. */
export function openConference(state, { only = null } = {}) {
  const { press } = state;
  const memo = memoOf(state);
  if (press.conference || press.silence > 0) return null;
  const f = roomFacts(state);
  const rng = weekStream(state, `coletiva:${only}`);
  // Temporada encerrada: só se fala do que ela foi.
  const busy = !!state.pendingEvent;      // já há uma decisão na mesa: só assunto grande chama coletiva junto
  const able = (t) => (!only || t.moment === only) && (!f.over || ['campeao', 'acesso', 'rebaixado', 'craque', 'vilao'].includes(t.id)) && (t.moment === 'post' ? f.hasMatch : f.next) && t.when(f);
  const lead = TOPICS.filter((t) => t.score > 0 && able(t)).sort((a, b) => b.score - a.score)[0];
  if (!lead || (busy && lead.score < 3)) return null;
  const rest = now(state) - (memo.weeks.room ?? -9);
  if (lead.score < 3 && rest < 3) return null;
  if (lead.score < 4 && rest < 2) return null;
  if (!chance(rng, Math.min(1, lead.score / 3.1))) return null;
  // Puxa o assunto principal e completa com o que mais couber no mesmo momento.
  const asked = memo.asked;
  const others = TOPICS.filter((t) => t !== lead && t.moment === lead.moment && able(t));
  const total = Math.min(1 + others.length, !busy && chance(rng, 0.45) ? 3 : 2);
  const topics = [lead];
  while (topics.length < total) {
    const left = others.filter((t) => !topics.includes(t));
    topics.push(weighted(rng, left, (t) => (1 + t.score) * (/^comum/.test(t.id) ? 0.25 : 1) * (asked.includes(t.id) ? 0.3 : 1)));
  }
  memo.asked = [...topics.map((t) => t.id), ...asked].slice(0, 7);
  const used = [];
  const questions = topics.map((t) => {
    const outlet = pickOutlet(state, rng, 'opiniao', { avoid: used }) ?? press.outlets[0];
    used.push(outlet.id);
    const q = { id: freshId(state, 'q'), outletId: outlet.id, topic: t.id, text: say(state, rng, `pergunta:${t.id}`, t.asks, f), answers: [] };
    q.answers = t.answers.map(([tone, label, , who]) => {
      const player = findPlayer(state, f[who ?? t.player]);
      const vars = { ...f, p: player?.nick ?? 'o jogador' };
      if (player) q.playerId = player.id;
      return { id: tone, label: render(label, vars), tone, hint: render(TONES[tone].hint, vars) };
    });
    return q;
  });
  memo.weeks.room = now(state);
  press.conference = { moment: lead.moment, questions, answered: [] };
  return press.conference;
}

/* Depois dos dilemas da semana: a decisão juiz:* já é a coletiva sobre o apito, e duas filas de pergunta cansam. */
export function trimConference(state) {
  const room = state.press.conference;
  if (!room || room.answered.length) return;
  const judge = roomFacts(state).juizNaFila;
  // Multar ou bancar o brigão já está na sua mesa (briga:punir): a sala não repete a pergunta.
  const bout = state.pendingEvent?.id === 'briga:punir' || !!state.sim.world?.queue?.some((q) => q.id === 'briga:punir');
  room.questions = room.questions.filter((q) => (!judge || !/^juiz/.test(q.topic)) && (!bout || q.topic !== 'brigaCampo')).slice(0, state.pendingEvent ? 2 : 3);
  if (!room.questions.length) state.press.conference = null;
}
// A coletiva aberta segura os dilemas que podem esperar (events.js).
export const pressBusy = (state) => !!state.press?.conference;

// ---------- efeito de cada resposta ----------
// k: 1 na primeira vez, metade na segunda, nada depois. Só o ganho encolhe; o preço continua inteiro.
function applyTone(state, tone, log, { k, player, outlet, f, moment, quote }) {
  const memo = memoOf(state);
  const up = (n) => Math.round(n * k);
  const bad = f.winless >= 3;
  const vow = (type, extra) => {
    memo.vows = memo.vows.filter((v) => v.type !== type);
    memo.vows.push({ type, quote, season: state.season.number, week: now(state), ...extra });
  };
  switch (tone) {
    case 'blindar':
      log.squad((p) => up(is(p, 'loyal', 'quiet') ? 3 : 2));
      log.pressure(3);
      break;
    case 'cobrar':
      log.fans(up(1));
      log.board(up(1));
      log.squad((p) => (is(p, 'hothead', 'quiet', 'vain') ? -4 : is(p, 'professional', 'ambitious', 'leader') ? up(2) : -1), { calm: true });
      break;
    case 'humilde':
      log.pressure(-up(4));
      log.hype(-3);
      log.squad((p) => (is(p, 'ambitious') ? -3 : 0));
      if (moment === 'pre' && k === 1 && f.nextId) { grudge(state, f.nextId, -0.3); log.note('O adversário entra um pouco mais relaxado'); }
      break;
    case 'confiante':
      log.hype(up(3));
      log.squad(() => up(1));
      if (f.next) { vow('win', { round: f.nextRound }); log.note('Precisa vencer a próxima'); }
      break;
    case 'provocar': {
      const target = moment === 'post' && f.rivalId ? f.rivalId : f.nextId;
      log.fans(up(2));
      log.hype(up(3));
      if (target) {
        grudge(state, target, 0.8);
        vow('taunt', { teamId: target });
        log.note('Adversário mais forte no próximo confronto');
      }
      break;
    }
    case 'juiz': {
      log.fans(up(2));
      log.pressure(-up(2));
      for (const o of state.press.outlets) if (o.tone === 'serio') log.stance(o, -3);
      if (state.discipline && state.supporters && chance(weekStream(state, 'tribunal'), 0.45) && openCase(state, 'coach')) log.note('O tribunal abriu processo pela declaração');
      else log.note('Sem processo no tribunal, desta vez');
      break;
    }
    case 'seco':
      log.stance(outlet, -8);
      log.stances(-1, { except: outlet?.id });
      log.squad((p) => (is(p, 'quiet') ? up(2) : 0));
      break;
    case 'franco':
      log.pressure(-up(3));
      log.stance(outlet, up(4));
      log.board(-2);
      break;
    case 'piada':
      log.hype(up(2));
      log.stance(outlet, up(outlet?.tone === 'serio' ? 1 : 4));
      if (bad) { log.fans(-2); log.pressure(2); }
      break;
    case 'elogiar':
      log.memo(player, 'Você o elogiou na coletiva', is(player, 'quiet') ? -2 : up(is(player, 'vain') ? 8 : 5), 3);
      for (const p of realSquad(state)) if (p !== player && is(p, 'vain')) log.memo(p, 'Não foi citado na coletiva', -4, 3);
      break;
    case 'expor':
      log.fans(up(2));
      log.memo(player, 'Você o criticou em público', is(player, 'professional') ? -3 : is(player, 'vain', 'hothead', 'quiet') ? -10 : -6, 5);
      break;
    case 'bancar':
      log.memo(player, 'Você o defendeu na coletiva', up(7), 4);
      log.pressure(2);
      break;
    case 'reforco':
      log.fans(up(2));
      log.pressure(-up(2));
      vow('sign', { until: now(state) + 3 });
      log.note('Precisa contratar em 3 semanas');
      break;
    default:
  }
}

// Rixa: pontos de força que o adversário ganha (ou perde) no próximo jogo contra você. Fica guardada até ele acontecer.
export function grudge(state, teamId, points) {
  const { grudges } = memoOf(state);
  grudges[teamId] = Math.round(Math.max(-0.3, Math.min(1.2, (grudges[teamId] ?? 0) + points)) * 10) / 10 + 0;
}

const persona = (outlet) => outlet?.persona?.name ?? 'O repórter';

export function answerPress(state, questionId, answerId) {
  const room = state.press.conference;
  if (!room) return fail('Não há coletiva marcada.');
  if (state.match) return fail('A bola está rolando. Coletiva só depois do apito final.');
  const q = room.questions.find((x) => x.id === questionId);
  if (!q) return fail('Essa pergunta não está na pauta.');
  if (room.answered.includes(q.id)) return fail('Você já respondeu a essa pergunta.');
  const answer = q.answers.find((a) => a.id === answerId);
  if (!answer) return fail('Essa resposta não cabe na pergunta.');
  const memo = memoOf(state);
  const topic = TOPICS.find((t) => t.id === q.topic);
  const f = roomFacts(state);
  const player = findPlayer(state, q.playerId);
  const outlet = outletById(state, q.outletId);
  const rng = stream(state, `resposta:${q.id}`);
  const quotes = topic?.answers.find(([tone]) => tone === answer.tone)?.[2] ?? [answer.label];
  const vars = { ...f, p: player?.nick ?? 'o jogador', persona: persona(outlet) };
  const quote = render(pick(rng, quotes), vars);
  const times = memo.tones.filter((t) => t === answer.tone).length;
  const k = [1, 0.5][times] ?? 0;
  const log = effectLog(state);
  // Assunto é um jogador que já saiu do clube: a resposta vale, o efeito nele não.
  if (['elogiar', 'expor', 'bancar'].includes(answer.tone) && !player) log.note('O jogador já não está no clube');
  else applyTone(state, answer.tone, log, { k, player, outlet, f, moment: room.moment, quote });
  if (k === 0) log.stance(outlet, -2);
  memo.tones = [answer.tone, ...memo.tones].slice(0, 6);
  room.answered.push(q.id);
  room.said = [...(room.said ?? []), { quote, outletId: q.outletId, tone: answer.tone, topic: q.topic, ...(player ? { playerId: player.id } : {}) }];
  const text = say(state, rng, k === 0 ? 'gasta' : `reacao:${answer.tone}`, k === 0 ? WORN : REACTIONS[answer.tone], vars);
  if (room.answered.length >= room.questions.length) closeRoom(state);
  if (!log.list.length) log.note('Nada mudou');
  return { ok: true, text, quote, effects: log.list };
}

const SPICE = { provocar: 6, juiz: 6, expor: 5, reforco: 4, franco: 4, confiante: 3, cobrar: 3, piada: 2, bancar: 2, elogiar: 2, blindar: 1.5, humilde: 1, seco: 1 };
const MOOD = { provocar: 1, confiante: 1, reforco: 1, elogiar: 1, piada: 0, seco: -1, expor: -1, franco: 0 };
// Fim da coletiva: a frase mais quente vira matéria.
function closeRoom(state) {
  const { said = [], moment } = state.press.conference;
  state.press.conference = null;
  if (!said.length) return;
  const top = said.reduce((a, b) => (SPICE[b.tone] > SPICE[a.tone] ? b : a));
  const outlet = outletById(state, top.outletId) ?? state.press.outlets[0];
  const others = said.filter((s) => s !== top).map((s) => `"${s.quote}"`);
  const t = clubFacts(state).t;
  publish(state, {
    outletId: outlet.id, kind: 'entrevista', title: `"${top.quote}"`, mood: MOOD[top.tone] ?? 0, hot: SPICE[top.tone] >= 5,
    text: `${moment === 'pre' ? 'Antes do jogo' : 'Na coletiva'}, o treinador do ${t} respondeu a ${persona(outlet)} e deu o tom da semana.${others.length ? ` Também disse: ${others.join(' e ')}.` : ''}`,
    about: { playerId: top.playerId, topic: top.topic },
  });
}

/* Sair sem falar: antes da primeira resposta é falta; no meio, a imprensa aceita melhor. */
export function skipConference(state) {
  const room = state.press.conference;
  if (!room) return fail('Não há coletiva marcada.');
  if (state.match) return fail('A bola está rolando. Resolva isso depois do apito final.');
  const log = effectLog(state);
  const rng = weekStream(state, 'saida');
  const partial = room.answered.length > 0;
  if (partial) log.stances(-1);
  else {
    log.stances(-Math.round(4 * shrink(state)));
    log.pressure(1);
    log.squad((p) => (is(p, 'quiet', 'homebody') ? 3 : 0));
    absence(state, rng);
  }
  if (partial) closeRoom(state); else state.press.conference = null;
  if (!log.list.length) log.note('Nada mudou');
  return { ok: true, text: say(state, rng, 'saiu', SKIPPED.leave, {}), effects: log.list };
}

function absence(state, rng) {
  const outlet = pickOutlet(state, rng, 'opiniao');
  const f = clubFacts(state);
  if (outlet && state.season.division > 0) publish(state, { outletId: outlet.id, kind: 'bastidor', title: say(state, rng, 'cadeira', SKIPPED.title, f), text: say(state, rng, 'cadeira:texto', SKIPPED.text, f), mood: -1, about: { topic: 'coletiva' } });
}

// Coletiva que ficou para trás quando o jogo seguinte acabou: a cadeira vazia custa um pouco mais que avisar que não vai.
export function expireConference(state, log, rng) {
  const room = state.press.conference;
  if (!room) return;
  if (room.answered.length) { closeRoom(state); return; }
  state.press.conference = null;
  if (state.season.number === 1 && state.season.division === 0 && room.questions[0].topic === 'primeira') return;   // no primeiro dia ninguém repara
  log.stances(-Math.round(5 * shrink(state)));
  log.pressure(1);
  absence(state, rng);
}

// ---------- o que foi dito volta ----------
export function settleVows(state, f, log, rng) {
  const memo = memoOf(state);
  const keep = [];
  const story = (key, vow, mood) => {
    const outlet = pickOutlet(state, rng, 'opiniao');
    const vars = { ...f, frase: vow.quote };
    if (!outlet) return;
    const title = say(state, rng, key, PIECES[key].titles, vars);
    const text = say(state, rng, `${key}:texto`, PIECES[key].texts, vars);
    publish(state, { outletId: outlet.id, kind: 'opiniao', title, text, lines: studio(state, rng, outlet, text, mood, f), mood, hot: true, about: { teamId: f.rivalId, topic: 'frase' } });
  };
  // Duas frases derrubadas pelo mesmo jogo não dobram a conta: volta só a mais pesada.
  const due = memo.vows.filter((v) => v.type === 'win' || (v.type === 'taunt' && v.teamId === f.rivalId));
  const top = due.find((v) => v.type === 'taunt') ?? due[0];
  for (const vow of memo.vows) {
    if (due.includes(vow) && vow !== top) continue;
    if (vow.type === 'win') {
      if (f.result === 'W') { log.fans(2); log.pressure(-3); if (chance(rng, 0.6)) story('fraseBoa', vow, 1); }
      else if (f.result === 'D') log.pressure(3);
      else { log.fans(-2); log.pressure(5); story('frase', vow, -1); }
    } else if (vow.type === 'taunt') {
      if (vow.teamId !== f.rivalId) { keep.push(vow); continue; }
      if (f.result === 'W') { log.fans(2); if (chance(rng, 0.5)) story('fraseBoa', vow, 1); }
      else if (f.result === 'D') log.fans(-1);
      else { log.fans(-4); log.pressure(4); story('frase', vow, -2); }
    } else keep.push(vow);
  }
  memo.vows = keep;
  delete memo.grudges[f.rivalId];
}

// Promessa de reforço: conferida toda semana. signed: chegou alguém.
export function settlePromise(state, signed, log, rng, f) {
  const memo = memoOf(state);
  const vow = memo.vows.find((v) => v.type === 'sign');
  if (!vow || (!signed && now(state) < vow.until)) return;
  memo.vows = memo.vows.filter((v) => v !== vow);
  if (signed) { log.fans(1); return; }
  log.fans(-3);
  log.stances(-2);
  const outlet = pickOutlet(state, rng, 'opiniao');
  if (outlet) publish(state, { outletId: outlet.id, kind: 'opiniao', title: say(state, rng, 'reforco', PIECES.reforco.titles, f), text: say(state, rng, 'reforco:texto', PIECES.reforco.texts, f), mood: -1, about: { topic: 'reforco' } });
}

export function conferenceInfo(state) {
  const room = state.press?.conference;
  if (!room) return null;
  return {
    moment: room.moment, remaining: room.questions.length - room.answered.length,
    questions: room.questions.map((q) => {
      const outlet = outletById(state, q.outletId);
      return { ...structuredClone(q), answered: room.answered.includes(q.id), outletName: outlet?.name ?? '', persona: outlet ? { ...outlet.persona } : { name: '', role: '' } };
    }),
  };
}
