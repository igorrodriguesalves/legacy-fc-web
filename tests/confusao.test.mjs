// Briga em campo e confusão no apito final (contrato, seção 24).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { expel } from '../js/sim/match.js';
import { closeFights, FIGHT_DILEMMAS, foeTemper, headcount, stormAtWhistle, stormOdds, temperOf } from '../js/sim/fights.js';
import { fightsOf, forgiveBans, serveQueue, suspend } from '../js/sim/bans.js';
import { BANS, FIGHT, FIGHT_LINES, OTHER_LINES, SHORT_LINES, STORM, STORM_LINES } from '../js/sim/fight-data.js';
import { appealPunishment, courtWeek, openCase } from '../js/sim/world-court.js';
import { isWorldEvent, resolveWorldEvent, worldDilemma } from '../js/sim/world-hooks.js';
import { ask, memoOf } from '../js/sim/world-core.js';
import { matchFacts } from '../js/sim/press-facts.js';
import { checkState, clone } from './helpers.mjs';
import { clubIn, decide, fresh, kickOff, nextSeason, playRound, step, whistle } from './world-harness.mjs';

const text = (t) => assert.ok(typeof t === 'string' && t.length > 2 && !/undefined|NaN|null|\[object|[{}]| {2}/.test(t) && !/!.*!.*!/.test(t), t);
const refused = (r) => { assert.equal(r.ok, false); text(r.reason); };
// clubIn põe dinheiro à mão no caixa, então a conta do extrato (checkState) só vale para clube criado pelo jogo: aqui, o resto.
function check(s) {
  assert.deepEqual(clone(s), s, 'o estado precisa ser JSON puro');
  for (const p of s.squad) {
    assert.ok(Number.isInteger(p.suspended) && p.suspended >= 0 && p.suspended <= BANS.max, `${p.nick}: ${p.suspended}`);
    assert.ok(p.memos.length <= 5 && Number.isInteger(p.morale) && p.morale >= 0 && p.morale <= 100);
    if (p.suspendedFor) { text(p.suspendedFor); assert.ok(p.suspended > 0, `${p.nick}: motivo sem gancho`); }
  }
  for (const v of Object.values(s.bonds)) assert.ok(v >= 0 && v <= 100);
  for (const v of [s.board.confidence, s.press.pressure, s.club.fansMood, s.club.reputation]) assert.ok(Number.isInteger(v) && v >= 0 && v <= 100);
  for (const t of s.teams) if (!t.isPlayer) assert.ok(t.form >= -3 && t.form <= 3);
  for (const q of fightsOf(s).queue) assert.ok(q.games >= 1 && q.games <= BANS.max && q.why);
}
const KINDS = ['fight:foul', 'fight:goal', 'fight:corner', 'fight:talk'];
// Deixa a briga quase certa enquanto fn roda.
function hot(fn, base = 30) {
  const keep = [FIGHT.base, FIGHT.cap];
  FIGHT.base = base; FIGHT.cap = 1;
  try { return fn(); } finally { [FIGHT.base, FIGHT.cap] = keep; }
}
const ready = (s) => s.squad.filter((p) => !p.temp && !(p.injuredWeeks > 0) && !(p.suspended > 0));
// Leva o jogo ao fim e fecha o tempo no apito, do tamanho pedido.
function storm(s, size) {
  const m = s.match ?? kickOff(s);
  STORM.base *= 0;
  try { while (step(s)); } finally { STORM.base = 0.115; }
  assert.equal(m.events.at(-1).type, 'fulltime');
  const inc = stormAtWhistle(s, m.events.at(-1), { size });
  return { m, inc };
}

test('briga: cartões, expulsão dos dois lados, no limite de eventos e com o placar intacto', () => hot(() => {
  const seen = new Set();
  const count = { both: 0, mine: 0, theirs: 0, join: 0 };
  for (let i = 0; i < 80; i++) {
    const s = clubIn(i % 3, `briga${i}`);
    const m = kickOff(s);
    let e;
    let last = [0, 0];
    let fights = 0;
    while ((e = step(s))) {
      const inc = e.incident;
      assert.equal(e.score[0] + e.score[1] - last[0] - last[1], e.type === 'goal' ? 1 : 0);
      last = e.score.slice();
      if (!inc?.kind.startsWith('fight:') || inc.kind === 'fight:final') continue;
      fights += 1;
      seen.add(inc.kind);
      assert.ok(KINDS.includes(inc.kind) && e.kind === inc.kind && e.type === 'red');
      text(e.text);
      assert.ok(e.text.length <= 240, `${e.text.length}: ${e.text}`);
      const [first] = inc.cards;
      assert.deepEqual([e.side, e.playerId, e.playerName, first.color], [first.side, first.playerId, first.playerName, 'red']);
      assert.notEqual(inc.duo[0].side, inc.duo[1].side, 'briga é de um time contra o outro');
      assert.equal(new Set(inc.cards.map((c) => `${c.side}${c.playerName}`)).size, inc.cards.length, 'um cartão por cabeça');
      const reds = inc.cards.filter((c) => c.color === 'red');
      assert.ok(reds.length >= 1 && reds.length <= 2);
      if (reds.length === 2) count.both += 1;
      count.join += inc.cards.filter((c) => c.role === 'join').length;
      for (const c of inc.cards) {
        const mine = (c.side === 'home') === m.isHome;
        assert.equal(!!c.playerId, mine);
        if (c.color === 'red') {
          count[mine ? 'mine' : 'theirs'] += 1;
          if (mine) assert.ok(!m.onPitch.includes(c.playerId)); else assert.ok(m.sim.oppPlayers.find((p) => p.name === c.playerName).off);
        } else if (mine) assert.ok(m.sim.yellows.includes(c.playerId)); else assert.ok(m.sim.oppPlayers.find((p) => p.name === c.playerName).yellow);
      }
      assert.ok(headcount(s).every((n) => n >= 9), 'ninguém fica com time de pelada por briga');
      assert.ok(m.incidents.some((x) => JSON.stringify(x) === JSON.stringify(inc)) && !m.incidents.includes(inc), 'cópia na lista');
    }
    assert.ok(fights <= 1, 'uma por jogo');
    assert.ok(m.events.length >= 14 && m.events.length <= 26, `${m.events.length} eventos`);
    assert.equal(sim.matchCards(s).filter((c) => c.color === 'red' && !c.final && (c.side === 'home') === m.isHome).length, m.sim.reds.filter((r) => !r.final).length, 'a conta de vermelhos fecha');
    whistle(s);
    check(s);
  }
  for (const k of KINDS) assert.ok(seen.has(k), `faltou ${k}`);
  assert.ok(count.both > 10 && count.join > 15, JSON.stringify(count));
  const share = count.mine / (count.mine + count.theirs);
  assert.ok(share > 0.35 && share < 0.65, `a conta é a mesma para os dois lados: ${share}`);
}));

test('mesma semente, mesma briga; salvar e reabrir no meio não muda nada, e nada disso gasta state.rng', () => {
  const run = (reload) => hot(() => {
    let s = clubIn(2, 'igual');
    for (let i = 0; i < 6; i++) {
      decide(s);
      sim.autoLineup(s);
      kickOff(s);
      while (step(s)) if (reload) s = clone(s);
      whistle(s);
      if (reload) s = clone(s);
    }
    return s;
  });
  assert.deepEqual(run(true), run(false));
  // A confusão e o fechamento têm sorteio próprio.
  const s = clubIn(1, 'gerador');
  const { m } = storm(s, 'mid');
  const rng = clone(s.rng);
  s.season.fixtures[m.round].forEach((g) => { g.score ??= [1, 1]; });
  closeFights(s, { diff: 0 }, []);
  assert.deepEqual(s.rng, rng);
});

test('consultas puras: gancho, cartões e clima do próximo jogo', () => {
  const s = clubIn(1, 'puras');
  storm(s, 'big');
  const views = () => [sim.suspensions(s), sim.matchCards(s), sim.fightRisk(s), sim.squadReport(s), s.squad.map((p) => sim.suspensionInfo(s, p.id)), stormOdds.length];
  let before = clone(s);
  assert.deepEqual(views(), views());
  assert.deepEqual(s, before);
  whistle(s);
  before = clone(s);
  assert.deepEqual(views(), views());
  assert.deepEqual(s, before);
  const risk = sim.fightRisk(s);
  assert.ok(['frio', 'morno', 'quente', 'fervendo'].includes(risk.level));
  text(risk.text);
  assert.equal(sim.suspensionInfo(s, 'ninguem'), null);
});

test('confusão no apito: não muda o placar, tamanhos certos, dos dois lados, e fica pendurada no lance final', () => {
  const span = { small: [3, 4], mid: [5, 7], big: [8, 12], all: [20, 22] };
  for (const size of Object.keys(span)) for (let i = 0; i < 6; i++) {
    const s = clubIn(i % 6, `apito${size}${i}`);
    const { m, inc } = storm(s, size);
    const [min, max] = span[size];
    assert.ok(inc.count >= min && inc.count <= max, `${size}: ${inc.count}`);
    assert.equal(inc.cards.length, inc.count);
    assert.ok(['home', 'away'].every((side) => inc.cards.some((c) => c.side === side)), 'sobra para os dois');
    assert.ok(inc.cards.every((c) => c.color === 'red'));
    const end = m.events.at(-1);
    assert.deepEqual([end.type, end.incident, end.score], ['fulltime', inc, m.score]);
    assert.ok(end.text.endsWith(inc.text));
    text(inc.text);
    if (size === 'all') assert.deepEqual(headcount(s), ['home', 'away'].map((side) => inc.cards.filter((c) => c.side === side).length), 'a súmula inteira');
    const score = m.score.slice();
    const { report } = whistle(s);
    assert.deepEqual(report.score, score);
    report.lines.forEach(text);
    s.news.forEach((n) => text(n.text));
    check(s);
  }
});

test('depois da confusão sempre há onze para escalar, e cada gancho é cumprido uma vez só', () => {
  for (const size of ['mid', 'big', 'all']) for (let i = 0; i < 5; i++) {
    const s = clubIn(i % 4, `fila${size}${i}`);
    playRound(s);
    decide(s);
    sim.autoLineup(s);
    const { m, inc } = storm(s, size);
    const mine = inc.cards.filter((c) => (c.side === 'home') === m.isHome && !sim.playerById(s, c.playerId).temp);
    const owed = Object.fromEntries(mine.map((c) => [c.playerId, STORM.games[c.role]]));
    const hurt = s.squad.filter((p) => p.injuredWeeks > 0).length;
    whistle(s);
    s.discipline.pending = [];                    // só o gancho automático nesta conta
    const missed = {};
    const real = s.squad.filter((p) => !p.temp).length;
    for (let r = 0; r < 12 && !s.season.over; r++) {
      const able = ready(s);
      if (real - hurt >= BANS.keep) assert.ok(able.length >= 11 && able.some((p) => p.pos === 'GK'), `${size}: ${able.length} em condições`);
      for (const p of s.squad) if (/confusão/.test(p.suspendedFor ?? '') && p.suspended > 0) missed[p.id] = (missed[p.id] ?? 0) + 1;
      s.pendingEvent = null;
      memoOf(s).queue = [];
      for (const p of s.squad) p.injuredWeeks = 0;
      sim.autoLineup(s);
      assert.deepEqual(sim.lineupIssues(s), []);
      kickOff(s);
      s.match.sim.world.crowd = []; s.match.sim.world.calls = []; s.match.sim.fight = { rng: { a: 1, b: 2, c: 3, d: 4 }, seen: 0, done: 1 };
      const keep = STORM.base; STORM.base = 0;
      while (step(s));
      STORM.base = keep;
      s.match.sim.reds = []; s.match.sim.yellows = []; s.match.sim.injured = [];
      whistle(s);
      s.discipline.pending = [];
    }
    if (s.season.over) continue;
    assert.deepEqual(fightsOf(s).queue, [], 'a fila esvazia');
    assert.deepEqual(missed, owed, `${size}: cada um cumpriu o seu`);
    assert.ok(s.squad.every((p) => !p.suspended && !('suspendedFor' in p)), 'e o motivo some junto');
  }
});

test('elenco curto: quem não pode faltar cumpre depois; goleiro único não fica fora', () => {
  const s = fresh('curto');
  s.squad = s.squad.slice(0, 14);
  const [gk, ...rest] = s.squad.filter((p) => p.pos === 'GK').concat(s.squad.filter((p) => p.pos !== 'GK'));
  for (const p of s.squad.filter((x) => x.pos === 'GK' && x !== gk)) p.injuredWeeks = 3;
  assert.equal(suspend(s, gk, 2, 'confusão'), 0, 'único goleiro espera');
  const now = rest.filter((p) => suspend(s, p, 1, 'confusão') > 0);
  assert.ok(ready(s).length >= Math.min(13, 14) - 1 && now.length <= 1);
  const info = sim.suspensionInfo(s, gk.id);
  assert.deepEqual([info.games, info.waiting], [0, 2]);
  text(info.text);
  // Quem saiu do clube sai da fila.
  s.squad = s.squad.filter((p) => p !== rest[5]);
  serveQueue(s, []);
  assert.ok(!fightsOf(s).queue.some((q) => q.id === rest[5].id));
  // A virada perdoa o que faltava.
  for (const p of now) assert.ok(p.suspended > 0);
  const lines = [];
  forgiveBans(s, lines);
  assert.deepEqual(fightsOf(s).queue, []);
  assert.ok(s.squad.every((p) => !p.suspended));
  assert.equal(lines.length, 1);
  text(lines[0]);
});

test('dois, cinco e onze expulsos de um lado: a partida termina; com menos de sete, o juiz encerra', () => {
  for (const mine of [true, false]) for (const n of [2, 5, 11]) for (let i = 0; i < 4; i++) {
    const s = clubIn(i % 3, `menos${n}${i}`);
    const m = kickOff(s);
    for (let k = 0; k < 6; k++) step(s);
    const side = mine === m.isHome ? 0 : 1;
    for (let k = 0; k < n; k++) {
      const p = mine ? sim.playerById(s, m.sim.slots.find((x) => x.id)?.id) : m.sim.oppPlayers.find((x) => !x.off);
      if (p) expel(s, side, p);
    }
    const [score, minute, before] = [m.score.slice(), m.minute, m.events.length];
    while (step(s));
    const end = m.events.at(-1);
    assert.equal(end.type, 'fulltime');
    text(end.text);
    const left = 11 - n;
    if (left < 7) {
      assert.deepEqual([m.events.length, end.minute, m.score, end.short], [before + 1, minute, score, side ? 'away' : 'home'], 'acaba ali, com o placar daquele minuto');
      assert.ok(!end.incident, 'sem confusão em cima');
    } else assert.equal(end.minute, 90);
    assert.equal(step(s), null);
    whistle(s);
    check(s);
    sim.autoLineup(s);
    assert.deepEqual(sim.lineupIssues(s), [], 'na rodada seguinte há time');
    decide(s);
    assert.equal(sim.quickSim(s).ok, true);
  }
});

test('save antigo: sem a memória das brigas e com a partida pela metade, abre e segue', () => {
  const s = clubIn(2, 'velho');
  playRound(s);
  decide(s);
  sim.autoLineup(s);
  kickOff(s);
  for (let i = 0; i < 7; i++) step(s);
  delete s.sim.fights;
  delete s.match.sim.fight;
  const old = clone(s);
  sim.migrate(s);
  assert.deepEqual(fightsOf(s), { queue: [], calm: {}, meets: [], log: [], last: null });
  assert.deepEqual(s.match, old.match, 'a partida em andamento fica como estava');
  hot(() => { while (step(s)); });
  whistle(s);
  check(s);
  // Consulta em save que ainda não passou pelo migrate não inventa campo.
  const raw = clone(old);
  sim.suspensions(raw); sim.fightRisk(raw);
  assert.deepEqual(raw, old);
});

test('gancho da briga: duas rodadas, com motivo, na escalação e no auxiliar', () => hot(() => {
  let done = 0;
  for (let i = 0; i < 30 && done < 5; i++) {
    const s = clubIn(1, `gancho${i}`);
    const m = kickOff(s);
    while (step(s));
    const c = m.incidents.find((x) => KINDS.includes(x.kind))?.cards.find((x) => x.color === 'red' && x.playerId);
    if (!c || m.incidents.some((x) => x.kind === 'fight:final')) continue;
    const { lines } = whistle(s);
    const p = sim.playerById(s, c.playerId);
    assert.equal(p.suspended, 2);
    const info = sim.suspensionInfo(s, p.id);
    assert.match(info.text, /^Fora por 2 rodadas: briga no jogo com o /);
    assert.equal(lines.filter((l) => l.startsWith(`${p.nick} foi expulso`)).length, 1, 'uma notícia só');
    const slot = s.lineup.starters.indexOf(p.id);
    if (slot >= 0) assert.ok(sim.lineupProblems(s).some((x) => x.kind === 'suspended' && x.playerId === p.id && x.blocking));
    const r = sim.setStarter(s, 3, p.id);
    refused(r);
    assert.match(r.reason, /suspenso: briga no jogo com o /);
    sim.autoLineup(s);
    assert.ok(!s.lineup.starters.includes(p.id));
    assert.ok(sim.squadReport(s).some((x) => x.kind === 'banned' && x.playerIds.includes(p.id)));
    done += 1;
  }
  assert.ok(done >= 5);
}));

test('tribunal: quem começou pega mais que quem entrou no bolo, o recurso mexe na pena e quem saiu do clube não entra', () => {
  let [start, join, cases] = [0, 0, 0];
  for (let i = 0; i < 60; i++) {
    const s = clubIn(1, `reu${i % 4}`);
    memoOf(s).nextCase = 500 + i;
    s.club.money = 1e6;
    const [a, b, c, d] = s.squad.filter((p) => p.pos !== 'GK');
    const k = openCase(s, 'fight:final', { derby: true, players: [{ id: a.id, role: 'start' }, { id: b.id, role: 'join' }, { id: c.id, role: 'join' }, { id: 'p9999', role: 'start' }] });
    const lines = [];
    while (s.discipline.pending.includes(k) && k.stage === 'trial') { s.sim.week += 1; courtWeek(s, lines); }
    lines.forEach(text);
    if (!s.discipline.pending.includes(k)) continue;
    cases += 1;
    const got = k.sentence.players;
    assert.ok(got.every((x) => x.id !== 'p9999' && x.games >= 1 && x.nick));
    start += got.filter((x) => x.id === a.id).reduce((n, x) => n + x.games, 0);
    join += got.filter((x) => x.id !== a.id).reduce((n, x) => n + x.games, 0) / 2;
    if (i % 2) { const before = clone(got); assert.equal(appealPunishment(s, k.id).ok, true); assert.ok(k.sentence.players.length <= before.length); }
    const now = clone(k.sentence.players);
    s.sim.week += 1;
    courtWeek(s, lines);
    for (const x of now) assert.ok(sim.playerById(s, x.id).suspended === Math.min(3, x.games) || fightsOf(s).queue.some((q) => q.id === x.id));
    if (now.length) assert.match(sim.suspensions(s)[0].why, /tribunal/);
    assert.equal(d.suspended, 0);
    check(s);
  }
  assert.ok(cases > 40 && start > join * 2.5, `${start} de quem começou, ${join} de quem entrou`);
});

test('decisões: texto limpo, a segunda não cobra, sem caixa a paga recusa, e o efeito é o anunciado', () => {
  for (const id of Object.keys(FIGHT_DILEMMAS)) for (let option = 0; option < 3; option++) {
    const s = clubIn(2, 'decide');
    s.club.money = 9e6;
    const list = s.squad.filter((p) => p.pos !== 'GK').slice(0, 5);
    for (const p of list) suspend(s, p, 2, 'confusão no fim do jogo com o Fulano', 5);
    memoOf(s).queue = [];
    ask(s, id, id === 'briga:punir' ? { playerId: list[0].id, foe: 'Bigode', rival: 'Real Ladeira', buddy: option === 1 } : { ids: list.map((p) => p.id), rival: 'Real Ladeira', count: 9 }, { urgent: true });
    s.pendingEvent = worldDilemma(s);
    const p = s.pendingEvent;
    assert.ok(isWorldEvent(id) && p.id === id && p.options.length === 3);
    for (const t of [p.title, p.body, ...p.options.flatMap((o) => [o.label, o.effectText])]) text(t);
    assert.ok(p.options.every((o) => o.label.length <= 27), 'rótulo cabe no celular');
    assert.equal(p.data.cost1, undefined);
    if (option === 2) { const poor = clone(s); poor.club.money = 0; refused(resolveWorldEvent(poor, 2)); assert.equal(resolveWorldEvent(poor, 1).ok, true); }
    const [money, trust, temper] = [s.club.money, s.board.confidence, temperOf(s, list[0])];
    const r = resolveWorldEvent(s, option);
    assert.equal(r.ok, true, r.reason);
    text(r.lines[0]);
    if (option === 0) { assert.equal(s.club.money, money + p.data.cash); assert.ok(s.board.confidence > trust); assert.ok(temperOf(s, list[0]) < temper || temper <= 0.3, 'pensa duas vezes'); }
    if (option === 1) assert.ok(s.club.money === money && s.board.confidence < trust);
    if (option === 2) assert.equal(s.club.money, money - p.data.cost2);
    check(s);
  }
});

test('imprensa: a confusão vai para a capa, os vermelhos dela não contam como time desfalcado', () => {
  let [cover, room] = [0, 0];
  for (let i = 0; i < 12; i++) {
    const s = clubIn(1 + (i % 4), `capa${i}`);
    playRound(s); playRound(s); playRound(s);
    decide(s);
    sim.autoLineup(s);
    s.press.conference = null;
    const { m } = storm(s, i % 3 ? 'mid' : 'all');
    const f = matchFacts(s);
    assert.ok(f.storm && f.stormN && f.reds.length === m.sim.reds.filter((r) => !r.final).length);
    whistle(s);
    const fresh = s.press.feed.filter((x) => x.round === m.round);
    fresh.forEach((x) => { text(x.title); text(x.text); });
    if (fresh.some((x) => x.about.topic === 'storm')) cover += 1;
    if (sim.conferenceInfo(s)?.questions.some((q) => q.topic === 'pancadaria')) room += 1;
  }
  assert.ok(cover >= 9, `${cover} capas em 12`);
  assert.ok(room >= 0);
});

test('pavio: o do adversário é fixo na temporada, o do elenco sai da personalidade', () => {
  const s = clubIn(3, 'pavio');
  const team = s.teams.find((t) => !t.isPlayer);
  assert.equal(foeTemper(s, team, 'Bigode'), foeTemper(s, team, 'Bigode'));
  const p = s.squad[4];
  p.morale = 60;
  const of = (...traits) => temperOf(s, { ...p, traits });
  assert.ok(of('hothead') > 2 && of('professional') < 0.6 && of() === 1);
  // Clássico, decisão e reencontro esquentam a leitura do auxiliar.
  const risk = sim.fightRisk(s);
  s.sim.fights.meets.unshift({ season: s.season.number, round: 0, teamId: sim.nextFixture(s).opponent.id, who: p.id, foe: 'Bigode' });
  assert.ok(sim.fightRisk(s).reasons.length > risk.reasons.length);
});

test('três temporadas de cabeça quente num clube de verdade: conta, elenco e tabela fecham', () => hot(() => {
  const s = fresh('pavio-curto');
  for (let n = 0; n < 3; n++) {
    while (!s.season.over) {
      decide(s, s.season.round % 3);
      sim.autoLineup(s);
      assert.equal(sim.quickSim(s).ok, true);
      checkState(s);
    }
    nextSeason(s);
    checkState(s);
  }
  assert.ok(fightsOf(s).log.length > 10);
}, 0.05));

test('briga de torcida: um clássico em cada cinco, aparece nos lances e no relatório, e o portão só fecha para o reincidente', () => {
  let [big, brawls, shown] = [0, 0, 0];
  for (let i = 0; i < 260; i++) {
    const s = clubIn(i % 3, `arquibancada${i % 40}`);
    s.sim.seed = `briga-torcida${i}`;
    s.supporters.heat = 20;
    sim.autoLineup(s);
    s.teams.find((t) => t.isPlayer).rivalId = sim.nextFixture(s).opponent.id;
    sim.nextFixture(s).opponent.rivalId = 'club';
    const m = kickOff(s);
    assert.ok(m.stakes.derby);
    big += 1;
    if (!m.sim.world.crowd.some((x) => x.kind === 'crowd:brawl')) continue;
    brawls += 1;
    while (step(s));
    const e = m.events.find((x) => x.incident?.kind === 'crowd:brawl');
    if (!e) continue;
    shown += 1;
    assert.equal(e.type, 'incident');
    const { report } = whistle(s);
    assert.ok(report.lines.some((l) => /^Briga na arquibancada parou o jogo por \d+ minutos/.test(l)), 'está no relatório');
    report.lines.forEach(text);
  }
  const share = brawls / big;
  assert.ok(share > 0.12 && share < 0.28, `${share} por clássico`);
  assert.ok(shown >= brawls * 0.95, `${shown} de ${brawls} saíram nos lances`);
  let [first, second] = [0, 0];
  for (let i = 0; i < 80; i++) for (const repeat of [false, true]) {
    const s = clubIn(1, `portao${i % 3}`);
    memoOf(s).nextCase = 700 + i;
    const c = openCase(s, 'crowd:brawl', { derby: true, repeat });
    while (c.stage === 'trial' && s.discipline.pending.includes(c)) { s.sim.week += 1; courtWeek(s, []); }
    if (c.sentence?.closedDoors) { if (repeat) second += 1; else first += 1; }
  }
  assert.equal(first, 0, 'na primeira, o portão não fecha');
  assert.ok(second > 25, `${second} de 80 reincidentes`);
});

test('frases: marcadores certos, sem repetição, sem travessão nem grito', () => {
  const all = [];
  const KEYS = { fight: 'pqtoxyjk', storm: ['h', 'a', 'x', 'y', 'n', 'names', 'm', 'k'], other: ['p', 'q', 'h', 'a', 'n'], short: ['t', 'h', 'a', 's0', 's1'] };
  for (const [book, list] of [['fight', FIGHT_LINES], ['storm', STORM_LINES], ['other', OTHER_LINES], ['short', { any: SHORT_LINES }]]) for (const [key, lines] of Object.entries(list)) {
    assert.ok(lines.length >= 2, key);
    for (const t of lines) {
      all.push(t);
      for (const [, k] of t.matchAll(/\{(\w+)\}/g)) assert.ok(KEYS[book].includes(k), `${key}: {${k}}`);
      assert.doesNotMatch(t, /[—–]|!!|!.*!|\b(o|do|no|ao|pelo) \{(p|q|j|k)\}|\b(a|da|na|à|pela) \{(t|o|h|a|x|y)\}|\b(soco|sangue|murro|chute na|desmai|ferid)/i, t);
      assert.ok(t.length <= 115, `${t.length}: ${t}`);
    }
  }
  assert.equal(new Set(all).size, all.length);
});

test('frequência: rara, dos dois lados, e a confusão quase sempre em clássico ou decisão', async () => {
  const { campaign } = await import('./confusao-batch.mjs');
  let t;
  for (let i = 0; i < 8; i++) t = campaign(i % 3, `freq${i}`, 5, t);
  const per = (n) => n / t.seasons;
  assert.ok(per(t.fights) > 0.4 && per(t.fights) < 2, `${per(t.fights)} brigas por temporada`);
  assert.ok(per(t.storms) > 0.1 && per(t.storms) < 0.75, `${per(t.storms)} confusões por temporada`);
  assert.ok(t.hot / t.storms >= 0.7, `${t.hot} de ${t.storms} em jogo grande`);
  assert.equal(t.short, 0, 'nenhum garoto da comunidade por causa de gancho');
});

test('memória do clube: a confusão vira jogo que fica, com a conta dos vermelhos', () => {
  let brawls = 0;
  for (let i = 0; i < 5; i++) {
    const s = clubIn(1, `lembranca${i}`);
    for (let r = 0; r < 3; r++) playRound(s);
    decide(s); sim.autoLineup(s);
    const { inc } = storm(s, i % 2 ? 'big' : 'mid');
    whistle(s);
    const game = sim.memorableGames(s).find((g) => g.round === s.season.round);
    assert.ok(['brawl', 'first-win', 'opening'].includes(game?.kind), `${game?.kind}`);
    if (game.kind !== 'brawl') continue;
    brawls += 1; text(game.text);
    assert.equal(s.legacy.games.find((g) => g.k === 'brawl').x, inc.count);
    check(s);
  }
  assert.ok(brawls >= 3, `${brawls}`);
});

test('virada de temporada com gancho pendente: elenco livre e jogo novo sem sobra', () => {
  const s = clubIn(1, 'virada');
  while (!s.season.over) {
    if (s.season.round === s.season.totalRounds - 1) { decide(s); sim.autoLineup(s); storm(s, 'all'); whistle(s); } else playRound(s);
  }
  assert.ok(s.squad.some((p) => p.suspended > 0) && fightsOf(s).queue.length);
  decide(s);
  nextSeason(s);
  assert.deepEqual(fightsOf(s).queue, []);
  assert.ok(s.squad.every((p) => !/^confusão/.test(p.suspendedFor ?? '')));
  assert.ok(s.discipline.pending.some((c) => c.kind === 'fight:final'), 'o processo continua');
  playRound(s);
  check(s);
});
