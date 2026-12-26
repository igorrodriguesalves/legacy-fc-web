// Imprensa (docs/CONTRATO.md, seção 19): entrada do módulo. Criação, partida, semana, virada, consultas e o que o resto da simulação lê daqui.
import { chance, random } from './rng.js';
import { clamp } from './util.js';
import { PLAYER_TEAM_ID } from './constants.js';
import { positionOf } from './league.js';
import { otherScore } from './live.js';
import { findPlayer } from './lineup.js';
import { leadership } from './social.js';
import { audienceOf, effectLog, homeStance, is, memoOf, now, outletById, pickOutlet, publish, say, weekStream } from './press-core.js';
import { clubFacts, dressFacts, gradePlayers, matchFacts, scoreFacts } from './press-facts.js';
import { matchStories, noteFor } from './press-match.js';
import { expireConference, openConference, trimConference, settlePromise, settleVows } from './press-room.js';
import { rumorsWeek } from './press-rumors.js';
import { maybeTv, settleTv, tvLive } from './press-deals.js';
import { backstage, checkWords, opinion, pieceBy, readChanges, snapshot, weekFacts } from './press-week.js';
import { RULES } from './commercial-data.js';
import { CROWD_NAME, FACE, HYPE, KIND_LABEL, labelOf, OUTLETS, outletDef, PLATFORM, PRESS, PRESSURE, REACH, STANCE, TONE_LABEL } from './press-data.js';
import { PIECES } from './press-week-text.js';

export { PLATFORM } from './press-data.js';
export { answerPress, conferenceInfo, pressBusy, skipConference } from './press-room.js';
export { answerRumor, pressOfferChance, pressOfferPrice, pressTarget, rumorMill } from './press-rumors.js';
export { giveExclusive, openTraining, pressActions, pressTvGate, respondTv, setSilence, tvLive, tvOffer } from './press-deals.js';

// ---------- criação e save antigo ----------
const face = (id) => ({ program: FACE[id]?.program ?? '', motto: FACE[id]?.motto ?? '' });
const makeOutlet = (def, division, stance = homeStance(def.tone)) => ({
  id: def.id, name: def.name, kind: def.kind, tone: def.tone, reach: def.reach[division - def.from], stance, persona: { ...def.persona }, ...face(def.id),
});
const outletsFor = (division, old = []) => OUTLETS.filter((o) => division >= o.from && division <= o.to)
  .map((def) => makeOutlet(def, division, old.find((o) => o.id === def.id)?.stance));

// Idempotente: completa o que falta e não mexe no que existe. Precisa de teams, season, squad, board, buildings e sim.
export function initPress(state) {
  state.sim ??= {};
  const memo = (state.sim.press ??= {});
  memo.nextId ??= 1;           // contador próprio de matérias, perguntas e boatos
  memo.said ??= {};            // frases usadas há pouco, por bloco
  memo.last ??= null;          // fatos do último jogo
  memo.report ??= null;        // repercussão do último jogo, para matchPress
  memo.lastPos ??= null;
  memo.form ??= {};            // média recente das notas: { [playerId]: { avg, n } }
  memo.vows ??= [];            // o que você disse e ainda vai ser cobrado
  memo.tones ??= [];           // últimos jeitos de responder
  memo.asked ??= [];           // últimos assuntos da coletiva
  memo.topics ??= [];          // últimos assuntos da semana
  memo.words ??= [];           // jogadores que você garantiu que ficam
  memo.want ??= null;          // reforço que você confirmou ou negou
  memo.showcase ??= {};        // jogadores que você pôs na vitrine: { [playerId]: semana em que acaba }
  memo.truth ??= {};           // boato verdadeiro ou não; não aparece em consulta
  memo.grudges ??= {};         // pontos de força do adversário no próximo encontro: { [teamId]: pontos }
  memo.scouted ??= null;       // rodada em que o adversário viu o seu treino
  memo.weeks ??= {};           // semana da última vez de cada ação
  memo.base ??= 0;             // o tom a que o público já se acostumou
  memo.lastExclusive ??= null;
  memo.week ??= { effects: [], pressure: 0, hype: 0 };    // o que a imprensa mexeu no último fechamento
  const fresh = !state.press;
  const press = (state.press ??= {});
  press.outlets ??= outletsFor(state.season.division);
  press.pressure ??= PRESS.pressure.base;
  press.hype ??= PRESS.hype.base;
  press.feed ??= [];
  press.ratings ??= {};
  press.ratedRound ??= null;   // rodada (base de match.round) a que as notas pertencem
  press.conference ??= null;
  press.rumors ??= [];
  press.tv ??= null;
  press.silence ??= 0;
  press.exclusives ??= 0;
  memo.seen ??= snapshot(state);
  // O cadastro pode mudar de nome entre versões: o save acompanha.
  for (const o of press.outlets) {
    const def = outletDef(o.id);
    if (def) Object.assign(o, { name: def.name, persona: { ...def.persona }, ...face(o.id) });
  }
  if (fresh) welcome(state, state.season.number === 1 && state.season.round === 0 && !state.match ? 'nasce' : 'ficou');
  return state;
}

function welcome(state, key) {
  const rng = weekStream(state, `chegada:${key}`);
  const f = clubFacts(state);
  if (key === 'nasce') {
    publish(state, { outletId: 'mureta', kind: 'video', title: say(state, rng, 'mureta', PIECES.naMureta.titles, f), text: say(state, rng, 'mureta:texto', PIECES.naMureta.texts, f), mood: 1, about: { topic: 'nasce' } });
    publish(state, { outletId: 'esquina', kind: 'manchete', title: say(state, rng, key, PIECES[key].titles, f), text: say(state, rng, `${key}:texto`, PIECES[key].texts, f), mood: 1, about: { topic: 'nasce' }, hot: true });
  } else pieceBy(state, rng, key, 'manchete', f, { mood: key === 'novaDivisao' ? 1 : 0 });
  openConference(state, { only: 'pre' });
}

// ---------- apito final ----------
// A tabela como fica quando a rodada fechar: os outros jogos já têm placar desde o começo (live.js), então dá para olhar adiante sem mexer em nada.
function roundDone(state) {
  const { season, match } = state;
  const fixtures = season.fixtures.slice();
  fixtures[match.round] = fixtures[match.round].map((g) => ({ ...g, score: g.homeId === match.homeId ? match.score : otherScore(state, g) }));
  return { ...state, season: { ...season, round: season.round + 1, fixtures } };
}
// Quem fecha o boletim: a simpatia dele pesa um tiquinho na nota.
const slantOf = (state) => clamp((state.press.outlets.find((o) => outletDef(o.id)?.does.includes('notas'))?.stance ?? 0) / 250, -0.3, 0.3);

/* Notas da partida em andamento, só leitura: [{ playerId, rating, trend }], uma por jogador seu que entrou em campo.
   rating: null com menos de 15 minutos. No apito final é a mesma nota gravada em press.ratings. trend: -1, 0 ou 1, pelo que houve nos últimos 15 minutos. */
export function matchRatings(state) {
  const { match } = state;
  if (!match?.sim.enter || !state.press) return [];
  const rows = match.sim.press?.rows ?? gradePlayers(state, scoreFacts(state), slantOf(state));
  const grades = new Map(rows.map((r) => [r.playerId, r]));
  const side = match.isHome ? 'home' : 'away';
  const recent = match.events.filter((e) => e.minute > match.minute - 15);
  return Object.keys(match.sim.enter).filter((id) => findPlayer(state, id)).map((id) => {
    const p = findPlayer(state, id);
    let n = p.energy < 35 && match.onPitch.includes(id) ? -1 : 0;
    for (const e of recent) {
      if (e.playerId === id) n += e.type === 'goal' ? 3 : e.type === 'yellow' || e.type === 'red' || String(e.kind).startsWith('penalty') ? -2 : 0;
      else if (e.type === 'goal' && e.side !== side && (p.pos === 'GK' || p.pos === 'DEF')) n -= 1;
    }
    return { playerId: id, rating: grades.get(id)?.grade ?? null, trend: Math.sign(n) + 0 };
  });
}

const sheet = (state, view, positionBefore) => {
  const f = matchFacts(view, { positionBefore });
  return { f, slant: slantOf(state) };
};

/* No mesmo passo em que a partida termina (stepMatch), ainda com state.match: notas, ratedRound e, se houver, a coletiva 'post'. A cena lê daqui.
   closed: a rodada já fechou (save de versão antiga, com a partida terminada sem este passo). */
export function pressWhistle(state, { closed = false } = {}) {
  const { press, match } = state;
  if (!press || !match?.finished || match.sim.press) return;
  const memo = memoOf(state);
  const before = positionOf(state, PLAYER_TEAM_ID);
  const view = closed ? state : roundDone(state);
  const rng = weekStream(view, 'apito');
  const { f, slant } = sheet(state, view, closed ? null : before);
  const rows = gradePlayers(state, f, slant);
  dressFacts(f, rows);
  press.ratings = Object.fromEntries(rows.map((r) => [r.playerId, r.grade]));
  press.ratedRound = match.round;
  memo.last = JSON.parse(JSON.stringify({ ...f, goals: [] }));
  // A coletiva que ficou para trás dá lugar à de agora.
  const log = effectLog(state);
  expireConference(state, log, rng);
  match.sim.press = { rows, effects: log.list };
  if (view.season.round < view.season.totalRounds) openConference(view, { only: 'post' });      // na última rodada, a coletiva espera a temporada fechar
}

// ---------- depois do jogo ----------
/* Em finishMatch, com a rodada já virada, os placares na tabela e state.match ainda de pé; depois do mundo vivo e dos ganchos do comercial.
   ctx = { positionBefore }. Mexe em humor, moral, pressão, badalação e boa vontade. Devolve { lines, effects }: lines para o relatório. */
export function pressAfterMatch(state, { positionBefore = null } = {}) {
  const { press, season, match } = state;
  const memo = memoOf(state);
  pressWhistle(state, { closed: true });
  const rng = weekStream(state, 'jogo');
  const log = effectLog(state);
  const { rows, effects: earlier } = match.sim.press;
  const { f } = sheet(state, state, positionBefore);
  memo.week = { effects: earlier.slice(), pressure: press.pressure, hype: press.hype };
  dressFacts(f, rows);
  const notes = rows.map((r) => ({ playerId: r.playerId, name: r.name, grade: r.grade, note: noteFor(state, rng, r, f) }));
  f.starNote = notes[0]?.note ?? '';
  f.flopNote = notes.length > 1 ? notes.at(-1).note : '';
  for (const r of rows) {
    const old = memo.form[r.playerId];
    memo.form[r.playerId] = { avg: Math.round((old ? old.avg * 0.75 + r.grade * 0.25 : r.grade) * 100) / 100, n: Math.min(99, (old?.n ?? 0) + 1) };
  }

  settleVows(state, f, log, rng);
  const { headline, ids, moods } = matchStories(state, f, rng);

  // Pressão e badalação: o resultado contra o que se esperava, e não o placar sozinho.
  const P = PRESS.pressure;
  const amp = P.amp[season.division] * (f.derby ? P.derby : 1) * (f.decisive ? P.decisive : 1);
  const table = clamp(f.below, -1.5, 5) * P.table * (0.3 + f.share);
  log.pressure(-f.surprise * P.surprise * amp + (f.diff <= -3 ? P.big : f.diff >= 3 ? -P.big : 0) + (f.losses >= 3 ? P.run : 0) + table + (P.base - press.pressure) * P.back
    - Math.max(0, press.pressure - P.tired) * P.rest);      // crise longa cansa até a imprensa: sem isso, a pressão grudava no teto
  const H = PRESS.hype;
  log.hype(f.surprise * H.surprise * (f.derby ? 1.3 : 1) + (f.wins >= 3 ? H.run : f.losses >= 3 ? -H.run : 0) + (f.gf >= 4 ? H.goals : f.diff <= -3 ? -H.goals : 0) + (H.base - press.hype) * H.back);
  if (f.result !== 'D') for (const o of press.outlets) o.stance = clamp(o.stance + (f.result === 'W' ? 1 : -1), -100, 100) + 0;

  // Leitura das matérias contra o tom de costume: quem vence sempre deixa de ser novidade, e o efeito volta a zero.
  let [sum, weight] = [0, 0];
  for (const m of moods) { const w = 0.2 + (outletById(state, m.outletId)?.reach ?? 0.3); sum += m.mood * w; weight += w; }
  const tone = weight ? sum / weight : 0;
  const push = clamp((tone - memo.base) * PRESS.reading, -2.4, 2.4);
  memo.base = Math.round((memo.base * 0.88 + tone * 0.12) * 1000) / 1000 + 0;
  log.fans(Math.sign(push) * Math.floor(Math.abs(push) + random(rng)));

  // O nome no jornal: craque e pior em campo.
  const star = findPlayer(state, rows[0]?.playerId);
  const flop = rows.length > 1 ? findPlayer(state, rows.at(-1).playerId) : null;
  if (star && rows[0].grade >= 7.5) {
    log.memo(star, 'Foi o craque do jogo na imprensa', is(star, 'vain') ? 6 : is(star, 'quiet') ? -2 : star.age <= 21 ? 4 : is(star, 'professional') ? 1 : 3, 3);
    if (rows[0].grade >= 8.5 && chance(rng, 0.5)) pieceBy(state, rng, 'selecao', 'bastidor', f, { mood: 1, about: { playerId: star.id, topic: 'selecao' } });
  }
  if (flop && rows.at(-1).grade <= 4.5 && !press.silence) {
    const n = is(flop, 'vain') ? -7 : is(flop, 'hothead') ? -5 : is(flop, 'quiet') ? -5 : is(flop, 'professional', 'leader') ? -1 : -3;
    log.memo(flop, 'Foi o pior em campo na imprensa', n * (1 - 0.35 * leadership(state)), 3);
  }
  settleTv(state, match.round, log);

  memo.lastPos = f.posN;
  memo.last = JSON.parse(JSON.stringify({ ...f, goals: [] }));
  memo.report = { season: season.number, round: season.round, headline, stories: ids, rows: notes, effects: [...earlier, ...log.list] };
  memo.week.effects.push(...log.list);
  return { lines: headline ? [`Na imprensa: ${headline}.`.replace(/([.!?])\.$/, '$1')] : [], effects: log.list };
}

// ---------- semana ----------
/* No fim de finishMatch, com state.match já vazio, temporada fechada se for o caso, mercado e propostas da semana prontos. Devolve { lines, effects }. */
export function pressWeek(state) {
  const { press, season } = state;
  const memo = memoOf(state);
  const rng = weekStream(state, 'semana');
  const log = effectLog(state);
  const changes = readChanges(state);
  const f = weekFacts(state, changes);

  // Boa vontade volta aos poucos ao jeito de cada um. Quem também é patrocinador pega mais leve.
  const paid = new Set(state.sponsors ? Object.values(state.sponsors.slots).flat().filter(Boolean).map((d) => d.brand.id) : []);
  for (const o of press.outlets) {
    const home = homeStance(o.tone) + (paid.has(outletDef(o.id)?.brand) ? 15 : 0);
    const step = (home - o.stance) * PRESS.stance.back;
    o.stance = clamp(Math.round(o.stance + (Math.abs(step) < 0.5 ? 0 : step)) - (press.silence > 0 ? 3 : 0), -100, 100) + 0;
  }

  // Pressão alta chega à diretoria, à torcida e, sem alguém que segure, ao vestiário.
  if (press.pressure >= PRESS.boiling) { log.board(-2); log.fans(-1); } else if (press.pressure >= PRESS.high) log.board(-1);
  else if (press.pressure <= PRESS.low) log.board(1);
  if (press.pressure >= PRESS.high && !press.silence) log.squad((p) => (is(p, 'quiet', 'homebody') ? -2 : is(p, 'leader', 'professional') ? 0 : -1), { calm: true });

  checkWords(state, changes, log, rng, f);
  settlePromise(state, changes.in.length > 0, log, rng, f);
  trimConference(state);
  rumorsWeek(state, rng, log, !state.pendingEvent && !press.conference);      // uma pergunta nova de cada vez
  if (season.over) closing(state, rng, f);
  else {
    // Bastidor antes, opinião por cima: a coluna abre a semana no feed.
    backstage(state, rng, f, changes);
    opinion(state, rng, f);
    if (!state.pendingEvent || !press.conference) maybeTv(state, rng);
  }
  if (press.silence > 0) {
    press.silence -= 1;
    if (!press.silence) {
      memo.weeks.silence = now(state);
      pieceBy(state, rng, 'silencioFim', 'bastidor', f);
      log.note('A lei do silêncio acabou');
    }
  }
  openConference(state, { only: season.over ? 'post' : 'pre' });
  if (now(state) % 4 === 0) press.exclusives = 0;
  memo.seen = snapshot(state);
  for (const id of Object.keys(memo.form)) if (!findPlayer(state, id)) delete memo.form[id];
  for (const id of Object.keys(press.ratings)) if (!findPlayer(state, id)) delete press.ratings[id];
  memo.week.effects.push(...log.list);
  if (memo.report?.round === season.round) memo.report.effects = memo.week.effects.slice();
  const lines = [];
  if (press.conference) lines.push(press.conference.moment === 'pre' ? 'Coletiva marcada antes do próximo jogo.' : 'A imprensa espera você na sala de coletiva.');
  return { lines, effects: log.list };
}

// Última rodada: a temporada inteira cabe numa capa.
function closing(state, rng, f) {
  const s = state.season.summary;
  const key = s?.champion ? 'campeao' : s?.promoted ? 'subiu' : s?.relegated ? 'desceu' : 'fim';
  const big = key !== 'fim';
  const mood = { campeao: 2, subiu: 2, desceu: -2, fim: f.below <= 0 ? 1 : -1 }[key];
  if (big) {
    const video = PIECES[`${key}Video`];
    publish(state, { outletId: 'mureta', kind: 'video', title: say(state, rng, `${key}Video`, video.titles, f), text: say(state, rng, `${key}Video:texto`, video.texts, f), mood, hot: true, about: { topic: key } });
  }
  const avoid = [];
  for (let i = 0; i < (big ? 2 : 1); i++) {
    const outlet = pickOutlet(state, rng, 'manchete', { avoid });
    if (!outlet || avoid.includes(outlet.id)) break;
    avoid.push(outlet.id);
    publish(state, { outletId: outlet.id, kind: 'manchete', title: say(state, rng, key, PIECES[key].titles, f), text: say(state, rng, `${key}:texto`, PIECES[key].texts, f), mood, hot: big, about: { topic: key } });
  }
}

// ---------- virada ----------
// No fim de startNextSeason, com divisão, times, meta e tabela novos. Devolve { lines }.
export function pressSeason(state, { promoted = false, relegated = false } = {}) {
  const { press, season } = state;
  const memo = memoOf(state);
  const names = new Set(press.outlets.map((o) => o.id));
  press.outlets = outletsFor(season.division, press.outlets);
  press.hype = clamp(Math.round((press.hype + PRESS.hype.base) / 2 + (promoted ? 10 : relegated ? -10 : 0)), 0, 100);
  press.pressure = clamp(Math.round(press.pressure * 0.3 + PRESS.pressure.base * 0.7 + (relegated ? 8 : 0)), 0, 100);
  Object.assign(press, { ratings: {}, ratedRound: null, conference: null, rumors: [], tv: null, silence: 0, exclusives: 0 });
  Object.assign(memo, { last: null, lastPos: null, vows: [], words: [], want: null, showcase: {}, truth: {}, grudges: {}, scouted: null, asked: [], topics: [], report: null, week: { effects: [], pressure: press.pressure, hype: press.hype }, seen: snapshot(state) });
  welcome(state, promoted ? 'novaDivisao' : relegated ? 'caiu' : 'ficou');
  const fresh = press.outlets.filter((o) => !names.has(o.id)).map((o) => o.name);
  return { lines: fresh.length ? [`${fresh.length === 1 ? 'Passa' : 'Passam'} a cobrir o clube: ${fresh.join(', ')}.`] : [] };
}

// ---------- o que o resto da simulação lê (fase B) ----------
const hyped = (state, per) => 1 + ((state.press?.hype ?? PRESS.hype.base) - PRESS.hype.base) * per;
const three = (v) => Math.round(v * 1000) / 1000;
/** Procura por ingresso, antes do limite do estádio. O horário da TV é pressTvGate, depois do limite. */
export const pressGate = (state) => three(clamp(hyped(state, PRESS.gate), 0.92, 1.1));
/** Pedida salarial: badalação do clube e média das notas do jogador. */
export function pressWage(state, player) {
  if (!state.press) return 1;
  const form = memoOf(state).form[player.id];
  return three(clamp(hyped(state, PRESS.wage) + (form?.n >= 4 ? (form.avg - 6.2) * 0.03 : 0), 0.94, 1.1));
}
/** Pontos de setor que o adversário ganha no jogo contra teamId: provocação, treino que ele viu, vontade de derrubar o time da moda. */
export function pressEdge(state, teamId, round = state.match?.round ?? state.season.round) {
  if (!state.press) return { points: 0, reasons: [] };
  const memo = memoOf(state);
  const reasons = [];
  let points = memo.grudges[teamId] ?? 0;
  if (points > 0) reasons.push('A sua frase está colada no vestiário deles');
  if (points < 0) reasons.push('O seu discurso manso deixou o adversário relaxado');
  if (memo.scouted?.season === state.season.number && memo.scouted.round === round) { points += 0.4; reasons.push('O adversário viu o seu treino aberto'); }
  if (state.press.hype >= 72) { points += 0.3; reasons.push('Todo mundo quer derrubar o time da moda'); }
  return { points: Math.round(clamp(points, -0.3, 1.3) * 10) / 10 + 0, reasons };
}

// ---------- consultas ----------
const pct = (v) => { const n = Math.round((v - 1) * 100); return `${n > 0 ? '+' : ''}${n}%`; };
const MOODS = [
  [(p, h) => p >= 70, 'A imprensa já escolheu o culpado, e tem a sua foto na capa.'], [(p, h) => p >= 54 && h >= 60, 'Muito holofote e muita cobrança: aqui ninguém passa despercebido.'], [(p) => p >= 54, 'A cobrança cresceu. A próxima rodada pesa mais que as outras.'],
  [(p, h) => h >= 72, 'O clube virou moda. Todo mundo quer uma palavra sua.'], [(p, h) => h >= 54, 'O clube rende assunto, e quase sempre bom.'], [(p, h) => h < 25, 'Pouca gente fala do clube. Vantagem: ninguém incomoda.'], [(p) => p < 20, 'Tempo bom na imprensa. Aproveite, que passa.'], [() => true, 'Cobertura de rotina: elogio quando ganha, pergunta quando perde.'],
];

export function pressInfo(state) {
  const { pressure, hype, outlets, silence } = state.press;
  const memo = memoOf(state);
  const effects = [];
  if (pressure >= PRESS.boiling) effects.push('Pressão: confiança da diretoria -2 e humor da torcida -1 por semana');
  else if (pressure >= PRESS.high) effects.push('Pressão: confiança da diretoria -1 por semana');
  else if (pressure <= PRESS.low) effects.push('Pressão baixa: confiança da diretoria +1 por semana');
  if (pressure >= PRESS.high) effects.push(silence ? 'Lei do silêncio: a pressão não chega ao vestiário' : 'Vestiário: calados e caseiros perdem moral toda semana');
  const add = (label, v) => { if (Math.round((v - 1) * 100)) effects.push(`${label}: ${pct(v)}`); };
  add('Procura por ingresso', pressGate(state));
  add('Propostas de patrocínio', hyped(state, RULES.hypeSlope));      // quem aplica é o comercial; aqui só se explica
  add('Pedida salarial', clamp(hyped(state, PRESS.wage), 0.94, 1.1));
  if (hype >= 72) effects.push('Time da moda: adversários entram mais ligados');
  return {
    platform: PLATFORM, pressure, pressureLabel: labelOf(PRESSURE, pressure), pressureTrend: Math.sign(pressure - memo.week.pressure) + 0,
    hype, hypeLabel: labelOf(HYPE, hype), hypeTrend: Math.sign(hype - memo.week.hype) + 0,
    text: MOODS.find(([test]) => test(pressure, hype))[1], silence, effects,
    outlets: outlets.map((o) => ({ ...structuredClone(o), kindLabel: KIND_LABEL[o.kind], toneLabel: TONE_LABEL[o.tone], stanceLabel: labelOf(STANCE, o.stance), reachLabel: labelOf(REACH, o.reach), subs: audienceOf(state, o), subsLabel: CROWD_NAME[o.kind] })),
  };
}

const whenOf = (state, s) => {
  if (s.season !== state.season.number) return 'Temporada passada';
  const ago = state.season.round - 1 - s.round;
  return ago <= 0 ? 'Nesta semana' : ago === 1 ? 'Semana passada' : `Há ${ago} semanas`;
};
const present = (state, s) => {
  const def = outletDef(s.outletId);
  return { ...structuredClone(s), outletName: def?.name ?? '', outletKind: def?.kind ?? 'jornal', by: def ? { ...def.persona } : { name: '', role: '' }, program: FACE[s.outletId]?.program ?? '', when: whenOf(state, s) };
};

export function pressFeed(state, { limit = 40, kind = null, outletId = null } = {}) {
  return (state.press?.feed ?? []).filter((s) => (!kind || s.kind === kind) && (!outletId || s.outletId === outletId)).slice(0, Math.max(0, limit)).map((s) => present(state, s));
}

export function matchPress(state) {
  const report = state.press && memoOf(state).report;
  if (!report) return null;
  const rows = structuredClone(report.rows);
  return {
    headline: report.headline, stories: report.stories.map((id) => state.press.feed.find((s) => s.id === id)).filter(Boolean).map((s) => present(state, s)),
    ratings: rows, star: rows[0] ? { ...rows[0] } : null, flop: rows.length > 1 ? { ...rows.at(-1) } : null, effects: report.effects.slice(),
  };
}

/** Quem está trabalhando no jogo, para a cena: { live: nome da emissora ou null, radio, tv, video, crew: 0 a 1 }. */
export function pressCrew(state) {
  const { outlets } = state.press;
  const live = tvLive(state);
  const has = (kind) => outlets.some((o) => o.kind === kind);
  return { live: live ? outletById(state, live.outletId)?.name ?? null : null, radio: has('radio'), tv: has('tv'), video: has('canal'), crew: Math.round(Math.min(1, outlets.length / 9 + (live ? 0.2 : 0)) * 100) / 100 };
}

/** Média recente das notas do jogador, ou null com menos de três jogos. */
export const pressForm = (state, playerId) => { const f = state.press && memoOf(state).form[playerId]; return f?.n >= 3 ? f.avg : null; };
