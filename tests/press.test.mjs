import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import * as press from '../js/sim/press.js';
import { grudge } from '../js/sim/press-room.js';
import { angles } from '../js/sim/press-match.js';
import { OUTLETS, SLOTS } from '../js/sim/press-data.js';
import { clone, clubAt, fresh, nextSeason, playRound } from './press-harness.mjs';

const KINDS = ['manchete', 'cronica', 'notas', 'opiniao', 'boato', 'bastidor', 'entrevista', 'video'];
const int = (v, min, max, label) => assert.ok(Number.isInteger(v) && v >= min && v <= max, `${label} = ${v}`);
const outlet = (s) => s.press.outlets[0];

// Tudo que precisa ser verdade em qualquer momento.
export function checkPress(s) {
  assert.deepEqual(clone(s), s, 'o estado precisa ser JSON puro');
  const { press: p } = s;
  for (const key of ['pressure', 'hype']) int(p[key], 0, 100, key);
  int(s.club.fansMood, 0, 100, 'fansMood');
  int(s.board.confidence, 0, 100, 'confidence');
  int(p.silence, 0, 3, 'silence');
  assert.ok(p.feed.length <= 40);
  assert.equal(new Set(p.feed.map((x) => x.id)).size, p.feed.length, 'matéria repetida');
  assert.ok(p.outlets.length >= 3);
  for (const o of p.outlets) { int(o.stance, -100, 100, 'stance'); assert.ok(o.reach > 0 && o.reach <= 1 && o.name && o.persona.name); }
  for (const x of p.feed) {
    assert.ok(KINDS.includes(x.kind), x.kind);
    int(x.mood, -2, 2, 'mood');
    assert.equal(typeof x.hot, 'boolean');
    if (x.kind === 'video') int(x.views, 1, 5e7, 'views');
    if (x.lines) { assert.equal(x.lines.length, 3); for (const l of x.lines) assert.ok(l.name && l.role && l.text && !/[{}]|undefined/.test(l.text), l.text); }
    if (x.deck) assert.ok(!/[{}]|undefined/.test(x.deck), x.deck);
    for (const text of [x.title, x.text]) assert.ok(text && !/[{}]|undefined|NaN|null|\s{2}/.test(text), text);
  }
  for (const [id, g] of Object.entries(p.ratings)) assert.ok(g >= 0 && g <= 10 && g * 2 === Math.round(g * 2) && sim.playerById(s, id), `${id}: ${g}`);
  for (const q of p.conference?.questions ?? []) {
    assert.ok(!/[{}]/.test(q.text + q.answers.map((a) => a.label + a.hint).join('')), q.text);
    assert.ok(q.answers.length === 3 && new Set(q.answers.map((a) => a.id)).size === 3);
  }
  for (const m of s.squad) assert.ok(m.memos.length <= 5);
}

function until(s, test, max = 40) {
  for (let i = 0; i < max; i++) {
    if (test(s)) return true;
    if (s.season.over) nextSeason(s); else playRound(s);
  }
  return false;
}
const withRoom = (seed, div = 4) => { const s = clubAt(div, seed); assert.ok(until(s, (x) => x.press.conference), 'nenhuma coletiva'); return s; };

test('criação: idempotente, com os veículos da divisão e sem gastar o sorteio do jogo', () => {
  const s = fresh('cria');
  const rng = clone(s.rng);
  const before = clone(s);
  press.initPress(s);
  assert.deepEqual(s, before);
  assert.deepEqual(s.rng, rng);
  assert.equal(s.press.hype, 40);
  assert.deepEqual(s.press.outlets.map((o) => o.id), ['poste', 'esquina', 'mureta']);
  for (let d = 0; d < 6; d++) assert.ok(OUTLETS.filter((o) => d >= o.from && d <= o.to).length >= 3 + (d > 0), `divisão ${d}`);
  for (const o of OUTLETS) assert.equal(o.reach.length, o.to - o.from + 1, o.id);
});

test('save antigo: entra no meio da temporada, com a bola rolando, e segue', () => {
  const s = sim.newGame({ clubName: 'Velho FC', seed: 'velho' });
  for (let i = 0; i < 4; i++) { if (s.pendingEvent) sim.resolveEvent(s, 1); sim.quickSim(s); }
  for (const p of [s, s.sim]) delete p.press;
  press.initPress(s);
  const once = clone(s);
  press.initPress(s);
  assert.deepEqual(s, once);
  for (let i = 0; i < 4; i++) { playRound(s); checkPress(s); }
  // Partida em andamento, sem nada do que o mundo vivo e a imprensa guardam nela.
  const old = sim.newGame({ clubName: 'Meio FC', seed: 'meio' });
  sim.startMatch(old);
  for (let i = 0; i < 8; i++) sim.stepMatch(old);
  for (const p of [old, old.sim]) delete p.press;
  for (const key of ['stakes', 'atmosphere', 'referee', 'incidents', 'others']) delete old.match[key];
  press.initPress(sim.migrate(old));
  while (sim.stepMatch(old));
  assert.equal(old.press.ratedRound, old.match.round);
  // E uma que terminou antes de existir nota no apito final.
  delete old.match.sim.press;
  assert.ok(sim.finishMatch(old).ok);
  checkPress(old);
});

test('duas temporadas na Várzea, na Série D e na Série A: estado são e texto limpo', () => {
  for (const d of [0, 2, 5]) {
    const s = d ? clubAt(d, `longa${d}`) : fresh('longa0');
    for (let n = 0; n < 2; n++) {
      while (!s.season.over) { playRound(s); checkPress(s); }
      nextSeason(s);
      checkPress(s);
    }
  }
});

test('mesma semente, mesma imprensa; consulta não muda nada', () => {
  const run = () => { const s = clubAt(3, 'igual'); for (let i = 0; i < 6; i++) playRound(s); return s; };
  const s = run();
  assert.deepEqual(run(), s);
  const before = clone(s);
  for (const q of ['pressInfo', 'pressFeed', 'matchPress', 'conferenceInfo', 'rumorMill', 'tvOffer', 'pressActions', 'pressCrew', 'pressGate', 'pressTarget']) press[q](s);
  assert.deepEqual(s, before);
});

test('matérias coerentes: ângulo segue o placar, notas seguem os gols, matchPress mostra tudo', () => {
  const s = clubAt(3, 'fatos');
  while (!s.season.over) {
    const { match } = playRound(s);
    const r = press.matchPress(s);
    const me = match.isHome ? 0 : 1;
    const diff = match.score[me] - match.score[1 - me];
    assert.ok(r.headline && r.stories.length >= 2);
    assert.equal(r.stories[0].title, r.headline, 'a capa abre a repercussão');
    for (const x of r.stories) {
      if (/^[WDL]/.test(x.about.topic ?? '')) assert.equal(x.about.topic[0], diff > 0 ? 'W' : diff < 0 ? 'L' : 'D', x.title);
      if (diff > 0) assert.ok(x.mood >= 0, x.title);
      if (diff < 0) assert.ok(x.mood <= 0, x.title);
      const score = x.text.match(/\b(\d+) a (\d+)\b/);
      if (score) assert.deepEqual([+score[1], +score[2]].sort(), match.score.slice().sort(), x.text);
    }
    assert.ok(r.ratings.length >= 8 && r.star.grade >= r.flop.grade);
    for (const e of match.events.filter((x) => x.type === 'red' && x.playerId)) {
      const row = r.ratings.find((x) => x.playerId === e.playerId);
      if (row && !match.events.some((x) => x.type === 'goal' && x.playerId === e.playerId)) assert.ok(row.grade <= 5.5, `${row.name}: ${row.grade}`);
    }
  }
});

test('cara do veículo: programa, lema, plateia que cresce com a divisão e a badalação, quem assina', () => {
  const [low, high] = [clubAt(1, 'cara'), clubAt(5, 'cara')];
  const mureta = (s) => press.pressInfo(s).outlets.find((o) => o.id === 'mureta');
  assert.ok(mureta(high).subs > mureta(low).subs * 5);
  for (const x of [low, high]) assert.ok(mureta(x).subs < x.club.fans, 'canal de torcedor não passa da torcida');
  assert.equal(press.pressInfo(high).platform, press.PLATFORM);
  const before = mureta(high).subs;
  high.press.hype = 90;
  assert.ok(mureta(high).subs > before);
  for (const o of press.pressInfo(high).outlets) { assert.ok(o.motto && o.subsLabel, o.name); if (o.kind === 'radio' || o.id === 'mesabamba') assert.ok(o.program, o.name); }
  for (let i = 0; i < 12; i++) playRound(high);
  const feed = press.pressFeed(high);
  assert.ok(feed.every((x) => x.by.name && x.by.role));
  assert.ok(feed.some((x) => x.lines) && feed.some((x) => x.deck) && feed.some((x) => x.views));
  for (const x of feed.filter((y) => y.lines)) assert.ok(x.lines.some((l) => l.name === x.by.name), 'quem assina também fala');
});

test('ângulo: goleada, virada e clássico aparecem; veículo de mal vê a vitória magra', () => {
  const f = { result: 'W', diff: 1, shots: 4, shotsR: 9, reds: [], wins: 1, ended: 0, played: 5 };
  assert.ok(angles(f, -60)['W:flat'] > angles(f, 40)['W:flat']);
  assert.ok(angles({ ...f, diff: 4 })['W:big'] > angles({ ...f, diff: 4 }).W);
  assert.equal(angles(f)['L:big'], undefined);
});

test('apito final: notas, rodada e coletiva saem no mesmo passo, e a rodada fecha com elas', () => {
  const s = clubAt(4, 'apito');
  let posts = 0;
  while (!s.season.over) {
    if (s.pendingEvent) for (const o of [1, 0]) if (sim.resolveEvent(s, o).ok) break;
    sim.autoLineup(s);
    sim.startMatch(s);
    const { match } = s;
    while (!match.finished) { assert.notEqual(s.press.ratedRound, match.round); sim.stepMatch(s); }
    assert.equal(s.press.ratedRound, match.round);
    assert.ok(Object.keys(s.press.ratings).length >= 8);
    assert.notEqual(s.press.conference?.moment, 'pre', 'a coletiva de antes já passou');
    if (s.press.conference) posts += 1;
    checkPress(s);
    const ratings = clone(s.press.ratings);
    const last = clone(s.sim.press.last);
    sim.finishMatch(s);
    for (const [id, g] of Object.entries(s.press.ratings)) assert.equal(g, ratings[id]);
    for (const key of ['posN', 'result', 'losses', 'wins', 'starId']) assert.equal(s.sim.press.last[key], last[key], key);
    assert.ok(s.press.feed.filter((x) => x.kind === 'manchete').some((x) => x.round === match.round));
  }
  assert.ok(posts >= 1, `${posts} coletivas depois do jogo`);
});

test('matchRatings: parcial com a bola rolando, igual à gravada no apito, sem mexer em nada', () => {
  const s = clubAt(3, 'parcial');
  assert.deepEqual(sim.matchRatings(s), []);
  for (let n = 0; n < 12; n++) {
    if (s.pendingEvent) for (const o of [1, 0]) if (sim.resolveEvent(s, o).ok) break;
    sim.autoLineup(s);
    sim.startMatch(s);
    const { match } = s;
    assert.ok(sim.matchRatings(s).every((r) => r.rating === null));
    let e;
    while ((e = sim.stepMatch(s))) {
      if (e.type === 'halftime') sim.substitute(s, match.onPitch[10], match.bench[0]);
      const before = clone(s);
      const list = sim.matchRatings(s);
      assert.deepEqual(s, before);
      assert.deepEqual(sim.matchRatings(s), list);
      if (match.minute >= 20) for (const id of match.sim.slots.map((x) => x.id).filter((x) => match.sim.enter[x] === 0)) assert.ok(list.find((r) => r.playerId === id).rating >= 2);
      // Quem acabou de marcar não aparece mal.
      if (e.type === 'goal' && e.playerId) { const r = list.find((x) => x.playerId === e.playerId); assert.equal(r.trend, 1); if (r.rating !== null) assert.ok(r.rating >= 5); }
    }
    const end = Object.fromEntries(sim.matchRatings(s).filter((r) => r.rating !== null).map((r) => [r.playerId, r.rating]));
    assert.deepEqual(end, s.press.ratings);
    sim.finishMatch(s);
  }
});

test('uma pergunta de cada vez: dilema de juiz tira o apito da coletiva; decisão na mesa encurta a sala', () => {
  let rooms = 0;
  for (const seed of ['fila1', 'fila2', 'fila3']) {
    const s = clubAt(3, seed);
    while (!s.season.over) {
      playRound(s);
      const room = s.press.conference;
      if (!room || !s.pendingEvent) continue;
      rooms += 1;
      assert.ok(room.questions.length <= 2);
      if (s.pendingEvent.id.startsWith('juiz:')) assert.ok(room.questions.every((q) => !/^juiz/.test(q.topic)));
      assert.ok(s.press.rumors.every((r) => r.expiresRound !== s.season.round + 3), 'boato novo por cima de decisão');
    }
  }
  assert.ok(rooms > 0);
});

test('provocação e treino aberto chegam ao campo, ao olheiro e somem', () => {
  const s = clubAt(3, 'campo');
  s.press.hype = 40;
  const { opponent } = sim.nextFixture(s);
  grudge(s, opponent.id, 0.8);
  assert.match(sim.scoutReport(s).strengths[0], /vestiário/);
  sim.autoLineup(s);
  sim.startMatch(s);
  assert.equal(s.match.sim.pressEdge, 0.8);
});

test('coletiva: responder tem efeito explicado, não se responde duas vezes, vira matéria', () => {
  const s = withRoom('sala');
  const info = press.conferenceInfo(s);
  assert.equal(info.remaining, info.questions.length);
  assert.ok(info.questions.length >= 2 && info.questions.length <= 3);
  const [q] = info.questions;
  assert.equal(press.answerPress(s, q.id, 'nada').ok, false);
  const r = press.answerPress(s, q.id, q.answers[0].id);
  assert.ok(r.ok && r.text && r.quote && r.effects.length);
  assert.equal(press.answerPress(s, q.id, q.answers[0].id).ok, false);
  for (const x of info.questions.slice(1)) assert.ok(press.answerPress(s, x.id, x.answers[1].id).ok);
  assert.equal(s.press.conference, null);
  assert.equal(s.press.feed[0].kind, 'entrevista');
  checkPress(s);
});

test('coletiva: sair e faltar custam boa vontade; repetir a resposta perde o efeito', () => {
  const s = withRoom('foge');
  const mean = (x) => x.press.outlets.reduce((n, o) => n + o.stance, 0) / x.press.outlets.length;
  const gone = clone(s);
  assert.ok(press.skipConference(gone).ok);
  assert.ok(mean(gone) < mean(s));
  assert.equal(press.skipConference(gone).ok, false);

  const answerAs = (tones) => {
    const x = clone(s);
    x.sim.press.tones = tones;
    x.press.pressure = 50;
    const q = x.press.conference.questions[0];
    q.topic = 'classico';
    q.answers = [{ id: 'humilde', tone: 'humilde', label: '', hint: '' }];
    press.answerPress(x, q.id, 'humilde');
    return x.press.pressure;
  };
  assert.equal(answerAs([]), 46);
  assert.equal(answerAs(['humilde']), 48);
  assert.equal(answerAs(['humilde', 'humilde']), 50);
});

test('provocação liga o rival até o próximo jogo contra ele', () => {
  const s = clubAt(4, 'rixa');
  const { opponent } = sim.nextFixture(s);
  assert.equal(press.pressEdge(s, opponent.id).points, 0);
  grudge(s, opponent.id, 0.8);
  assert.equal(press.pressEdge(s, opponent.id).points, 0.8);
  assert.ok(press.pressEdge(s, opponent.id).reasons.length);
  playRound(s);
  assert.equal(s.sim.press.grudges[opponent.id], undefined);
});

test('boato: três respostas, cada uma com o seu preço', () => {
  const s = clubAt(5, 'boato');
  assert.ok(until(s, (x) => press.rumorMill(x).some((r) => r.kind === 'out'), 60));
  const r = press.rumorMill(s).find((x) => x.kind === 'out');
  assert.equal(r.options.length, 3);
  for (const id of ['deny', 'confirm', 'silence']) {
    const x = clone(s);
    const a = press.answerRumor(x, r.id, id);
    assert.ok(a.ok && a.text && a.effects.length);
    assert.equal(press.answerRumor(x, r.id, id).ok, false);
    if (id === 'confirm') { assert.equal(press.pressTarget(x).playerId, r.about.playerId); assert.equal(press.pressOfferPrice(x, r.about.playerId), 1.08); }
    checkPress(x);
  }
  // Negou e vendeu: a palavra volta.
  const x = clone(s);
  press.answerRumor(x, r.id, 'deny');
  for (const p of x.squad) if (p.id !== r.about.playerId) p.contract.seasons = 3;
  if (sim.sellPlayer(x, r.about.playerId).ok) {
    playRound(x);
    assert.ok(x.press.feed.some((f) => f.about.topic === 'negou'));
  }
});

test('transmissão: paga a cota na hora, tira público e some depois do jogo', () => {
  const s = clubAt(5, 'tv');
  assert.ok(until(s, (x) => press.tvOffer(x), 60));
  const o = press.tvOffer(s);
  assert.ok(o.fee > 0 && o.effects.length >= 3 && SLOTS.some((x) => x.when === o.kickoff));
  const no = clone(s);
  assert.ok(press.respondTv(no, false).ok);
  assert.equal(press.pressTvGate(no, o.round), 1);
  const money = s.club.money;
  assert.ok(press.respondTv(s, true).ok);
  assert.equal(s.club.money, money + o.fee);
  assert.equal(press.respondTv(s, true).ok, false);
  assert.ok(press.pressTvGate(s, o.round) < 1);
  assert.equal(press.pressCrew(s).live, o.outletName);
  playRound(s);
  assert.equal(press.tvLive(s, o.round), null);
});

test('exclusiva, silêncio e treino aberto: efeito, limite e motivo da recusa', () => {
  const s = clubAt(3, 'trato');
  s.press.conference = null;
  const [a, b, c] = s.press.outlets;
  const [sa, sb] = [a.stance, b.stance];
  assert.ok(press.giveExclusive(s, a.id).ok);
  assert.ok(a.stance > sa && b.stance < sb);
  assert.equal(press.giveExclusive(s, a.id).ok, false);
  assert.ok(press.giveExclusive(s, b.id).ok);
  assert.match(press.giveExclusive(s, c.id).reason, /duas exclusivas/);

  const cash = s.club.money;
  const { cost } = press.pressActions(s).openTraining;
  assert.ok(press.openTraining(s).ok);
  assert.equal(s.club.money, cash - cost);
  assert.equal(press.openTraining(s).ok, false);
  assert.ok(press.pressEdge(s, 'x').points > 0);

  assert.equal(press.setSilence(s, 'muito').ok, false);
  assert.ok(press.setSilence(s, 2).ok);
  assert.equal(press.setSilence(s, 1).ok, false);
  assert.equal(press.pressActions(s).exclusive.ok, false);
  playRound(s);
  assert.equal(s.press.silence, 1);
  assert.equal(s.press.conference, null);
  playRound(s);
  assert.equal(s.press.silence, 0);
  assert.equal(press.setSilence(s, 1).ok, false, 'descanso entre um silêncio e outro');
  checkPress(s);
});

test('comando estranho nunca lança erro nem estraga o estado', () => {
  const s = clubAt(4, 'fuzz');
  const junk = [undefined, null, '', 'x', -1, 1.5, {}, []];
  for (let i = 0; i < 3; i++) {
    for (const x of junk) for (const c of ['answerPress', 'answerRumor', 'giveExclusive']) assert.equal(press[c](s, x, x).ok, false, c);
    playRound(s);
    checkPress(s);
  }
});

test('subir muda os veículos, e o canal do torcedor vai junto com a mesma cara', () => {
  const s = clubAt(1, 'sobe');
  while (!s.season.over) playRound(s);
  s.season.summary = { ...s.season.summary, position: 1, promoted: true, relegated: false };
  s.press.outlets.find((o) => o.id === 'mureta').stance = 33;
  nextSeason(s);
  assert.equal(s.season.division, 2);
  assert.ok(s.press.outlets.some((o) => o.kind === 'tv'));
  assert.equal(s.press.outlets.find((o) => o.id === 'mureta').stance, 33);
  assert.ok(outlet(s));
  checkPress(s);
});
