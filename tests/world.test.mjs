// Mundo vivo (contrato, seção 16): eventos, arquibancada, tribunal, arbitragem e rodada ao vivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { createRng } from '../js/sim/rng.js';
import { simulateScore } from '../js/sim/engine.js';
import { BASE_RULES, CLOSED_EDGE, COURT_RULES, CROWD_LINES, REF_KINDS, REF_LINES, WORLD_EVENTS } from '../js/sim/world-data.js';
import { ask, ensureRivals, matchStakes, memoOf, refreshRules } from '../js/sim/world-core.js';
import { effectLines, MUNDO_DILEMMAS, planSeason, worldInfo } from '../js/sim/world.js';
import {
  appealPunishment, caravanFactor, courtWeek, disciplineInfo, gateClosed, gateFactor, homeEdge, organizedLevel, setStandPolicy, setSupport, STAND_DILEMMAS, supportCosts,
  supportersInfo, supportTotal, talkToSupporters,
} from '../js/sim/stands.js';
import { openCase, serve } from '../js/sim/world-court.js';
import { pickReferee, REF_DILEMMAS, refereeInfo, refereePool, refereeReport } from '../js/sim/referee.js';
import { liveRound, liveTable, otherScore, simulateGoals } from '../js/sim/live.js';
import { closeWorldWeek, initLivingWorld, isWorldEvent, openMatch, resolveWorldEvent, worldDilemma } from '../js/sim/world-hooks.js';
import { isDeepStrictEqual } from 'node:util';
import { clone } from './helpers.mjs';
import { clubIn, decide, fresh, kickOff, nextSeason, playRound, step, whistle } from './world-harness.mjs';
import { measure } from './world-batch.mjs';

const refused = (r) => { assert.equal(r.ok, false); assert.ok(typeof r.reason === 'string' && r.reason.length > 5, r.reason); };
const EUROPE = /\b(equipa|golos?|relvado|balneário|adeptos?|camisola|bancada|jornada|ecrã|desporto|penálti)\b/i;
const text = (t) => {
  assert.ok(typeof t === 'string' && t.length > 2 && !/undefined|NaN|null|\[object|[{}]/.test(t), t);
  assert.ok(!EUROPE.test(t) && !/!.*!.*!/.test(t) && !/ {2}/.test(t), t);
};
const REF = ['ref:penalty', 'ref:no-penalty', 'ref:goal-off', 'ref:goal-on', 'ref:red', 'ref:var'];
const CROWD = ['crowd:flares', 'crowd:mosaic', 'crowd:protest', 'crowd:brawl', 'crowd:objects', 'crowd:invasion', 'crowd:chant'];

function checkWorld(s) {
  assert.deepEqual(clone(s), s, 'o estado precisa ser JSON puro');
  const int = (v, min, max, label) => assert.ok(Number.isInteger(v) && v >= min && v <= max, `${label} = ${v}`);
  for (const k of ['relation', 'heat']) int(s.supporters[k], 0, 100, k);
  int(s.supporters.band, 0, 3, 'band');
  int(s.supporters.size, 10, 1e6, 'size');
  for (const k of ['closedDoors', 'sectorBan', 'awayBan', 'touchlineBan']) int(s.discipline[k], 0, 5, k);
  int(s.club.fansMood, 0, 100, 'fansMood');
  int(s.club.reputation, 0, 100, 'reputation');
  int(s.club.money, -1e12, 1e12, 'money');
  assert.ok(s.world.log.length <= 20 && s.world.active.length <= 8);
  for (const e of s.world.active) { assert.ok(e.weeksLeft === null || e.weeksLeft > 0, e.id); text(e.text); }
  for (const t of s.teams) assert.equal(s.teams.find((x) => x.id === t.rivalId).rivalId, t.id, 'rixa é dos dois');
  for (const n of s.news) text(n.text);
}

test('criação: campos do contrato, idempotente e sem gastar o sorteio do jogo', () => {
  const s = sim.newGame({ clubName: 'Teste FC', seed: 'novo' });
  const rng = clone(s.rng);
  initLivingWorld(s);
  assert.deepEqual(s.rng, rng, 'state.rng intacto');
  assert.deepEqual(s.world.rules, BASE_RULES);
  assert.deepEqual([s.world.active, s.world.log, s.world.facts], [[], [], null]);
  const { name, size, ...rest } = s.supporters;
  text(name);
  assert.ok(size >= 10);
  assert.deepEqual(rest, {
    relation: 60, heat: 20, band: 1, support: { tickets: false, travel: false, instruments: false },
    policy: { flares: 'tolerate', organized: 'welcome' }, record: { incidents: 0, fines: 0, flares: 0 },
  });
  assert.deepEqual(s.discipline, { closedDoors: 0, sectorBan: 0, awayBan: 0, touchlineBan: 0, pending: [] });
  checkWorld(s);
  const before = clone(s);
  initLivingWorld(s);
  initLivingWorld(s);
  assert.deepEqual(s, before, 'rodar de novo não muda nada');
});

test('save antigo: completa o que falta, com partida em andamento, e segue até o fim', () => {
  const s = clubIn(3, 'antigo');
  for (let i = 0; i < 3; i++) playRound(s);
  decide(s);
  sim.autoLineup(s);
  sim.startMatch(s);
  for (let i = 0; i < 6; i++) sim.stepMatch(s);
  // Como sairia de uma versão sem mundo vivo.
  delete s.world; delete s.supporters; delete s.discipline; delete s.sim.world;
  for (const t of s.teams) delete t.rivalId;
  for (const k of ['stakes', 'atmosphere', 'referee', 'incidents', 'others']) delete s.match[k];
  delete s.match.sim.world;
  const old = clone(s);
  const { minute } = s.match;
  initLivingWorld(s);
  for (const k of ['club', 'squad', 'season', 'rng', 'finance', 'buildings']) assert.deepEqual(s[k], old[k], k);
  assert.ok([...s.match.sim.world.crowd, ...s.match.sim.world.calls].every((x) => x.minute > minute), 'o que passou, passou');
  assert.equal(s.match.others.length, s.teams.length / 2 - 1);
  while (step(s));
  whistle(s);
  checkWorld(s);
});

test('mesma semente, mesma história; salvar e carregar no meio não muda nada', () => {
  const run = (reload) => {
    let s = clubIn(4, 'igual');
    for (let i = 0; i < 12; i++) {
      decide(s);
      sim.autoLineup(s);
      kickOff(s);
      while (step(s)) if (reload) s = clone(s);
      whistle(s);
      if (reload) s = clone(s);
    }
    return s;
  };
  assert.deepEqual(run(true), run(false));
});

test('os sorteios do mundo não gastam state.rng', () => {
  const s = clubIn(4, 'isolado');
  sim.autoLineup(s);
  sim.startMatch(s);
  let rng = clone(s.rng);
  openMatch(s);
  assert.deepEqual(s.rng, rng);
  while (sim.stepMatch(s));
  rng = clone(s.rng);
  closeWorldWeek(s, { diff: 1 }, []);
  assert.deepEqual(s.rng, rng);
  worldDilemma({ ...s, match: null });
  assert.deepEqual(s.rng, rng);
});

test('consultas: formato do contrato, texto limpo e nada muda no estado', () => {
  const s = clubIn(4, 'consulta');
  for (let i = 0; i < 6; i++) playRound(s);
  decide(s);
  s.world.active.push({ id: 'dryLaw', kind: 'law', title: WORLD_EVENTS.dryLaw.title, text: WORLD_EVENTS.dryLaw.text, started: { season: 2, round: 5 }, weeksLeft: 9, effects: WORLD_EVENTS.dryLaw.effects(4) });
  refreshRules(s);
  openCase(s, 'crowd:brawl', { derby: true });
  sim.autoLineup(s);
  for (const live of [false, true]) {
    if (live) { kickOff(s); for (let i = 0; i < 8; i++) step(s); }
    const frozen = clone(s);
    const w = worldInfo(s);
    text(w.headline);
    const law = w.active.find((e) => e.id === 'dryLaw');
    assert.deepEqual(Object.keys(law), ['id', 'kind', 'title', 'text', 'left', 'effects']);
    assert.deepEqual([law.left, law.effects], [9, ['Procura por ingresso: -3%', 'Bar e comida: -35%']]);
    assert.equal(w.rules.barIncome, 0.65);
    const i = supportersInfo(s);
    for (const t of [i.name, i.relationLabel, i.heatLabel, i.bandLabel, i.text, ...i.risks, ...i.asks.flatMap((a) => [a.label, a.hint])]) text(t);
    for (const k of ['tickets', 'travel', 'instruments']) assert.ok(Number.isInteger(i.costs[k]) && i.costs[k] > 0 && typeof i.support[k] === 'boolean');
    assert.equal(i.asks.length > 0, !live, 'reunião só fora do jogo');
    const d = disciplineInfo(s);
    d.lines.forEach(text);
    text(d.court);
    assert.deepEqual(liveRound(s, 0).map((g) => g.score), liveRound(s).map(() => [0, 0]));
    const ref = refereeInfo(s);
    text(ref.name); text(ref.text);
    assert.equal(ref.var, true);
    const c = d.pending.at(-1);
    text(c.text); text(c.when);
    assert.equal(c.canAppeal, false);
    assert.ok(c.appealCost > 0);
    const m = matchStakes(s);
    text(m.label); text(m.text);
    assert.ok([null, 'title', 'promotion', 'relegation'].includes(m.decisive) && typeof m.derby === 'boolean');
    assert.equal(liveRound(s).length, live ? s.teams.length / 2 - 1 : 0);
    assert.equal(liveTable(s).length, s.teams.length);
    if (live) assert.equal(refereeReport(s), null, 'nota só depois do jogo');
    assert.deepEqual(s, frozen, 'consulta não altera o estado');
  }
});

test('rival: a rixa é dos dois e atravessa a temporada enquanto os dois estiverem na divisão', () => {
  for (let i = 0; i < 6; i++) {
    const s = clubIn(2, `rival${i}`);
    const old = Object.fromEntries(s.teams.map((t) => [t.id, t.rivalId]));
    while (!s.season.over) playRound(s);
    s.season.summary.promoted = s.season.summary.relegated = false;
    nextSeason(s);
    checkWorld(s);
    const here = new Set(s.teams.map((t) => t.id));
    for (const t of s.teams) if (old[t.id] && here.has(old[t.id])) assert.equal(t.rivalId, old[t.id]);
    const again = clone(s.teams);
    ensureRivals(s);
    assert.deepEqual(s.teams, again);
    assert.match(s.news.find((n) => /clássico da temporada/i.test(n.text)).text, /na rodada \d+/);
  }
});

test('importância do jogo: clássico pelo rival, decisão só no fim e só com algo em jogo', () => {
  const s = clubIn(2, 'decisao');
  const total = s.season.totalRounds;
  const me = s.teams.find((t) => t.isPlayer);
  const rivalRound = s.season.fixtures.findIndex((r) => r.some((g) => [g.homeId, g.awayId].sort().join() === ['club', me.rivalId].sort().join()));
  s.season.round = rivalRound;
  assert.equal(matchStakes(s).derby, true);
  assert.match(matchStakes(s).label, /Clássico/);
  s.season.round = 2;
  assert.equal(matchStakes(s).decisive, null, 'começo de campeonato não decide nada');
  // Tabela montada: todo mundo empata, menos quem a gente escolhe.
  const table = (wins, losses) => {
    for (const [r, games] of s.season.fixtures.entries()) for (const g of games) {
      g.score = r >= total - 2 ? null : [1, 1];
      if (g.score && [g.homeId, g.awayId].includes('club')) {
        const mine = g.homeId === 'club' ? 0 : 1;
        if (r < wins) g.score[mine] = 2;
        else if (r < wins + losses) g.score[1 - mine] = 2;
      }
    }
    s.season.round = total - 2;
    return matchStakes(s).decisive;
  };
  assert.equal(table(0, 0), 'promotion', 'todos empatados: a vaga está aberta');
  assert.equal(table(total, 0), null, 'campeão com folga já não decide nada');
  assert.equal(table(0, total), null, 'rebaixado sem chance também não');
  s.season.over = true;
  assert.equal(matchStakes(s), null);
});

// O save é JSON: um objeto guardado em dois lugares vira dois ao reabrir. Nada no estado pode depender disso.
function shared(root) {
  const seen = new Map(), out = [];
  (function walk(v, path) {
    if (!v || typeof v !== 'object') return;
    if (seen.has(v)) { out.push(`${seen.get(v)} e ${path}`); return; }
    seen.set(v, path);
    for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  })(root, 'state');
  return out;
}

test('save: nenhum objeto mora em dois lugares do estado, e reabrir no meio da partida não muda o que vem depois', () => {
  let incidents = 0;
  for (let i = 0; i < 20; i++) {
    const s = clubIn(i % 2 ? 5 : 2, `arvore${i % 5}`);
    for (let n = 0; n < i % 3; n++) playRound(s);
    decide(s);
    sim.autoLineup(s);
    const m = kickOff(s);
    const wrong = i % 4 < 2;
    m.sim.world.calls = [{ call: ['penalty', 'no-penalty', 'goal-off', 'goal-on', 'red'][i % 5], side: i % 3 ? 'home' : 'away', minute: 20, wrong, video: m.referee.var ? (wrong ? 'fixed' : 'confirmed') : null }];
    m.sim.world.crowd = [{ kind: CROWD[i % 7], side: 'home', minute: 8 }];
    assert.deepEqual(shared(s), [], 'no apito inicial');
    let twin = null;
    let e;
    for (let n = 0; (e = step(s)); n++) {
      assert.deepEqual(shared(s), [], `depois do lance ${n} (${e.type}${e.incident ? ', ' + e.incident.kind : ''})`);
      if (twin) assert.deepEqual(step(twin), e, 'o jogo reaberto dá o mesmo lance');
      else if (s.match.incidents.length || n === 3) twin = clone(s);      // "salvou e reabriu" logo depois do primeiro incidente
    }
    incidents += s.match.incidents.length;
    assert.deepEqual(clone(twin), clone(s), 'e termina no mesmo estado');
    whistle(s);
    whistle(twin);
    assert.deepEqual(shared(s), [], 'depois de fechar a rodada');
    assert.deepEqual(clone(twin), clone(s), 'a rodada fechada também é a mesma');
  }
  assert.ok(incidents >= 20, `poucos incidentes para valer a prova: ${incidents}`);
});

test('partida: lances coerentes com o placar, no limite de eventos, e incidentes no formato', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const s = clubIn(i % 2 ? 5 : 2, `lance${i % 6}`);
    for (let n = 0; n < i % 5; n++) playRound(s);
    // Mais assunto por jogo do que o normal, para cobrir tudo.
    decide(s);
    sim.autoLineup(s);
    const m = kickOff(s);
    const others = { call: ['penalty', 'no-penalty', 'goal-off', 'goal-on', 'red'][i % 5], side: i % 3 ? 'home' : 'away', minute: 20, wrong: i % 4 < 2 };
    m.sim.world.calls = [{ ...others, video: m.referee.var ? (others.wrong ? 'fixed' : 'confirmed') : null }];
    m.sim.world.crowd = [{ kind: CROWD[i % 7], side: 'home', minute: 8 }];
    let e;
    let last = [0, 0];
    let minute = 0;
    while ((e = step(s))) {
      assert.ok(e.minute >= minute && e.minute <= 90);
      minute = e.minute;
      assert.deepEqual(e.score, m.score);
      assert.equal(e.score[0] + e.score[1] - last[0] - last[1], e.type === 'goal' ? 1 : 0, e.text);
      last = e.score.slice();
      text(e.text);
      const inc = e.incident;
      if (!inc) continue;
      seen.add(inc.kind);
      if (/^goal-off/.test(e.kind)) seen.add(e.kind);
      assert.ok(m.incidents.some((x) => isDeepStrictEqual(x, inc)), 'o incidente do lance está na lista da partida');
      assert.ok(!m.incidents.includes(inc), 'cópia: o save não guarda o mesmo objeto em dois lugares');
      if (inc.kind.startsWith('fight:')) continue;      // briga em campo: tests/confusao.test.mjs
      assert.ok([...REF, ...CROWD].includes(inc.kind));
      assert.ok(['home', 'away'].includes(inc.side) && [null, 'home', 'away'].includes(inc.favors) && Number.isInteger(inc.stops) && inc.stops >= 0);
      text(inc.text);
      if (inc.kind.startsWith('crowd:')) { assert.equal(e.type, 'incident'); assert.equal(e.kind, inc.kind); assert.equal(inc.favors, null); } else {
        assert.ok(['goal', 'save', 'miss', 'red', 'yellow'].includes(e.type));
        assert.equal(inc.favors === null, !inc.error, 'só erro que ficou de pé favorece alguém');
        assert.ok(['goal-off', 'penalty', 'no-penalty', 'red', 'no-red', 'confirmed'].includes(inc.decision), inc.decision);
        assert.equal(inc.kind === 'ref:var', m.referee.var);
        if (e.playerId) assert.equal(e.side === 'home', m.isHome);
      }
    }
    assert.ok(m.events.length >= 14 && m.events.length <= 26, `${m.events.length} eventos`);
    assert.ok(m.stats.onTarget[0] >= m.score[0] && m.stats.onTarget[1] >= m.score[1] && m.stats.shots[0] >= m.stats.onTarget[0]);
    whistle(s);
    checkWorld(s);
  }
  for (const k of [...REF, ...CROWD, 'goal-off:offside', 'goal-off:var']) assert.ok(seen.has(k), `faltou ${k}`);
});

test('gol anulado tira o gol do placar e da conta do artilheiro', () => {
  let done = 0;
  for (let i = 0; i < 40 && done < 4; i++) {
    const s = fresh(`anula${i}`);
    sim.autoLineup(s);
    const m = kickOff(s);
    m.sim.world.crowd = [];
    m.sim.world.calls = [{ call: 'goal-off', side: 'home', minute: 1, wrong: true, video: null }];
    let e;
    while ((e = step(s))) {
      if (!e.incident?.undone) continue;
      done += 1;
      assert.deepEqual([e.type, e.kind, e.incident.favors, e.incident.scored], ['miss', 'goal-off:offside', 'away', true]);
    }
    const mine = m.events.filter((x) => x.type === 'goal' && x.playerId).length;
    assert.equal(s.squad.reduce((n, p) => n + p.goals, 0), mine);
    assert.equal(m.score[0], m.events.filter((x) => x.type === 'goal' && x.side === 'home').length);
  }
  assert.ok(done >= 4);
});

test('arbitragem: quadro estável, vídeo só em cima, nota e erros no relatório', () => {
  for (const [division, video] of [[0, false], [3, false], [4, true], [5, true]]) {
    const s = clubIn(division, `apito${division}`);
    const pool = refereePool(s);
    assert.deepEqual(refereePool(s), pool);
    assert.equal(new Set(pool.map((r) => r.name)).size, pool.length);
    const r = playRound(s);
    assert.equal(r.match.referee.var, video);
    assert.ok(pool.some((x) => x.name === r.match.referee.name));
    const report = refereeReport(s);
    assert.equal(report.name, r.match.referee.name);
    assert.ok(report.grade >= 1.5 && report.grade <= 9.5 && Number.isInteger(report.grade * 2));
    text(report.text);
    assert.equal(report.errors.length, r.match.incidents.filter((i) => i.error).length);
    for (const e of report.errors) { text(e.text); assert.ok(['home', 'away'].includes(e.favors)); }
    // Na geladeira, não apita.
    for (const x of pool.slice(1)) memoOf(s).benched[x.name] = s.sim.week + 5;
    memoOf(s).report = null;
    assert.equal(pickReferee(s, s.season.round).name, pool[0].name);
  }
});

test('portões fechados: sem público, sem renda, com metade da vantagem de casa, e a pena se cumpre', () => {
  const s = clubIn(3, 'fechado');
  assert.equal(gateClosed(s), false);
  s.discipline.closedDoors = 1;
  s.discipline.sectorBan = 1;
  assert.equal(gateClosed(s), true);
  while (!sim.nextFixture(s).isHome) playRound(s);
  decide(s);
  sim.autoLineup(s);
  const m = kickOff(s);
  assert.deepEqual([m.attendance, homeEdge(s)], [0, CLOSED_EDGE]);
  assert.deepEqual([m.atmosphere.closedDoors, m.atmosphere.organized, m.atmosphere.band, m.atmosphere.awayFans], [true, 0, 0, false]);
  assert.deepEqual(m.sim.world.crowd, []);
  while (step(s));
  assert.ok(m.incidents.every((i) => i.kind.startsWith('ref:')));
  serve(s, m);
  assert.deepEqual([s.discipline.closedDoors, s.discipline.sectorBan], [0, 1], 'uma pena por vez');
  serve(s, { isHome: false });
  assert.equal(s.discipline.sectorBan, 1, 'jogo fora não cumpre pena de casa');
  serve(s, m);
  assert.equal(s.discipline.sectorBan, 0);
});

test('treinador suspenso: sem preleção e com três trocas', () => {
  const s = clubIn(2, 'gancho');
  s.discipline.touchlineBan = 1;
  sim.autoLineup(s);
  const m = kickOff(s);
  assert.deepEqual([m.subsLeft, m.teamTalk], [3, { pre: true, half: true }]);
  while (step(s));
  whistle(s);
  assert.equal(s.discipline.touchlineBan, 0);
});

// Leva um processo até a sentença, com o resultado que o teste quer.
function sentenced(seed, sentence, division = 3) {
  const s = clubIn(division, seed);
  s.club.money = 5e6;
  const c = openCase(s, 'crowd:brawl', { derby: true });
  Object.assign(c, { stage: 'sentence', week: s.sim.week + 1, sentence: { fine: 40000, closedDoors: 0, sectorBan: 0, awayBan: 0, touchlineBan: 0, ...sentence } });
  return { s, c };
}

test('tribunal: processo, julgamento, prazo para recurso e pena', () => {
  let punished = 0;
  let free = 0;
  for (let i = 0; i < 30; i++) {
    const s = clubIn(3, `tribunal${i % 3}`);
    memoOf(s).nextCase = i + 1;
    const c = openCase(s, 'crowd:brawl');
    assert.equal(c.stage, 'trial');
    refused(appealPunishment(s, c.id));
    const lines = [];
    while (s.discipline.pending.length && c.stage === 'trial') { s.sim.week += 1; courtWeek(s, lines); }
    assert.ok(s.sim.week - c.week <= 0 || c.stage === 'sentence' || !s.discipline.pending.length);
    lines.forEach(text);
    if (!s.discipline.pending.length) { free += 1; continue; }
    punished += 1;
    const money = s.club.money;
    assert.equal(s.discipline.closedDoors + s.discipline.sectorBan, 0, 'a sentença ainda não vale');
    assert.equal(disciplineInfo(s).pending[0].canAppeal, true);
    s.sim.week += 1;
    courtWeek(s, lines);
    assert.equal(s.club.money, money - c.sentence.fine);
    assert.equal(s.sim.ledger.fines >= c.sentence.fine, true);
    assert.deepEqual([s.discipline.closedDoors, s.discipline.sectorBan], [c.sentence.closedDoors, c.sentence.sectorBan]);
    assert.equal(s.supporters.record.fines, c.sentence.fine);
    assert.equal(s.discipline.pending.length, 0);
    checkWorld(s);
  }
  assert.ok(punished > 15 && free >= 1, `${punished} punidos, ${free} absolvidos`);
});

test('recurso: cobra, vale uma vez, reduz mais do que piora', () => {
  const end = { less: 0, same: 0, more: 0 };
  for (let i = 0; i < 90; i++) {
    const { s, c } = sentenced('recurso', { closedDoors: 1 });
    memoOf(s).nextCase += i;
    c.id = `caso${900 + i}`;
    const before = clone(c.sentence);
    const money = s.club.money;
    const r = appealPunishment(s, c.id);
    assert.equal(r.ok, true, r.reason);
    text(r.text);
    assert.ok(s.club.money < money);
    end[c.sentence.fine < before.fine ? 'less' : c.sentence.fine > before.fine ? 'more' : 'same'] += 1;
    refused(appealPunishment(s, c.id));
    assert.equal(disciplineInfo(s).pending[0].canAppeal, false);
  }
  assert.ok(end.less > end.same && end.same > end.more && end.more > 0, JSON.stringify(end));
  const { s, c } = sentenced('liso', { closedDoors: 1 });
  s.club.money = 3;
  refused(appealPunishment(s, c.id));
  refused(appealPunishment(s, 'nada'));
});

test('acordo abre o portão, e entregar os responsáveis alivia', () => {
  const { s, c } = sentenced('acordo', { closedDoors: 2 });
  ask(s, 'torcida:julgamento', { caseId: c.id }, { urgent: true });
  s.pendingEvent = worldDilemma(s);
  assert.equal(s.pendingEvent.options.length, 3);
  const money = s.club.money;
  assert.equal(resolveWorldEvent(s, 2).ok, true);
  assert.ok(s.club.money < money);
  assert.deepEqual([c.sentence.closedDoors, c.sentence.sectorBan, s.pendingEvent], [0, 1, null]);
  // Mesmo processo, julgado com e sem colaboração.
  let named = 0;
  let quiet = 0;
  let pairs = 0;
  let quietFine = 0;
  for (let i = 0; i < 60; i++) for (const help of [false, true]) {
    const x = clubIn(3, 'colabora');
    memoOf(x).nextCase = 100 + i;
    const k = openCase(x, 'crowd:brawl');
    k.named = help;
    while (x.discipline.pending.includes(k)) { x.sim.week += 1; courtWeek(x, []); }
    const pain = x.supporters.record.fines / 40000 + x.discipline.closedDoors * 3 + x.discipline.sectorBan;
    if (help) named += pain; else quiet += pain;
    // Mesmo sorteio: quando os dois são punidos, a multa de quem colaborou é a metade.
    const { fines } = x.supporters.record;
    if (!help) quietFine = fines;
    else if (fines && quietFine) { pairs += 1; assert.ok(Math.abs(fines / quietFine - 0.5) < 0.02, `${fines} e ${quietFine}`); }
  }
  assert.ok(pairs > 20 && named < quiet * 0.6, `${named} contra ${quiet}`);
});

test('notícia não se repete na mesma semana, nem com recurso pela decisão', () => {
  const once = (s) => {
    const seen = s.news.map((n) => `${n.season}:${n.round}:${n.text}`);
    assert.equal(new Set(seen).size, seen.length, seen.find((x, i) => seen.indexOf(x) !== i));
  };
  for (const option of [0, 1, 2]) {
    const { s, c } = sentenced('noticia', { closedDoors: 1 });
    ask(s, 'torcida:julgamento', { caseId: c.id }, { urgent: true });
    s.pendingEvent = worldDilemma(s);
    const before = s.news.length;
    const { lines } = resolveWorldEvent(s, option);
    assert.equal(s.news.length, before + 1);
    assert.equal(s.news[0].text, lines[0]);
    once(s);
  }
  for (let k = 0; k < 4; k++) {
    const s = clubIn(k + 1, `repete${k}`);
    for (let i = 0; i < 16; i++) { if (i % 5 === 0) openCase(s, 'crowd:brawl'); playRound(s, { option: i % 2 }); once(s); }
  }
});

test('sinalizador: liberado não vira processo, proibido vira quase sempre', () => {
  const cases = (flares) => {
    const s = clubIn(2, 'fumaca');
    s.world.active = flares ? [{ id: flares, effects: WORLD_EVENTS[flares].effects(2) }] : [];
    refreshRules(s);
    for (let i = 0; i < 60; i++) { memoOf(s).nextCase = i + 1; openCase(s, 'crowd:flares'); }
    return s.discipline.pending.length;
  };
  const [free, normal, banned] = [cases('flaresZone'), cases(null), cases('flaresBan')];
  assert.equal(free, 0);
  assert.ok(normal > 15 && normal < 40 && banned > 50, `${normal}, ${banned}`);
});

test('organizada: apoio custa e rende, corte dói, e ligar e desligar não compensa', () => {
  const s = clubIn(2, 'apoio');
  assert.equal(supportTotal(s), 0);
  const plain = organizedLevel(s);
  for (const k of ['tickets', 'travel', 'instruments']) assert.equal(setSupport(s, k, true).ok, true);
  const costs = supportCosts(s);
  assert.equal(supportTotal(s), costs.tickets + costs.travel + costs.instruments);
  for (let i = 0; i < 12; i++) playRound(s, { option: 1 });
  assert.ok(s.supporters.band >= 2 && s.supporters.relation > 65 && organizedLevel(s) > plain + 0.1);
  const { relation } = s.supporters;
  for (let i = 0; i < 4; i++) { setSupport(s, 'travel', false); setSupport(s, 'travel', true); }
  assert.ok(s.supporters.relation < relation - 10);
  refused(setSupport(s, 'nada', true));
  refused(setStandPolicy(s, 'flares', 'restrict'));
  refused(setStandPolicy(s, 'toString', 'ban'));
  setStandPolicy(s, 'organized', 'ban');
  assert.equal(supportTotal(s), 0);
  refused(setSupport(s, 'tickets', true));
  assert.ok(organizedLevel(s) < 0.1);
  assert.equal(setStandPolicy(s, 'organized', 'welcome').ok, true);
  sim.autoLineup(s);
  decide(s);
  kickOff(s);
  refused(setSupport(s, 'tickets', true));
  refused(setStandPolicy(s, 'organized', 'ban'));
  refused(talkToSupporters(s, 'listen'));
});

test('festa empurra: a vantagem de casa sobe com a organizada e cai com protesto', () => {
  const s = clubIn(4, 'empurra');
  while (!sim.nextFixture(s).isHome) playRound(s);
  decide(s);
  sim.autoLineup(s);
  const m = kickOff(s);
  const edge = (x) => { Object.assign(m.atmosphere, { mosaic: false, protest: false, awayFans: true, ...x }); return homeEdge(s); };
  assert.ok(Math.abs(edge({ organized: 0.53 }) - 1) < 0.03, 'dia comum fica perto de 1');
  assert.ok(edge({ organized: 0.9 }) > 1.2 && edge({ organized: 0.25 }) < 0.85);
  assert.ok(edge({ organized: 0.6, protest: true }) < edge({ organized: 0.6 }) - 0.2);
  // Caravana sua tira pressão da casa do outro; torcida proibida não viaja.
  const away = clubIn(4, 'viagem');
  while (sim.nextFixture(away).isHome) playRound(away);
  decide(away);
  const next = sim.nextFixture(away);
  assert.equal(caravanFactor(away, next), 1);
  setSupport(away, 'travel', true);
  assert.ok(caravanFactor(away, next) > 1);
  sim.autoLineup(away);
  kickOff(away);
  assert.ok(homeEdge(away) < 1);
  away.match = null;
  away.discipline.awayBan = 1;
  assert.equal(caravanFactor(away, next), 0);
});

test('reunião: uma a cada três rodadas, com custo e efeito anunciados', () => {
  for (const id of ['listen', 'peace', 'party', 'drums', 'smoke']) {
    const s = clubIn(2, 'reuniao');
    s.supporters.heat = 50;
    const option = supportersInfo(s).asks.find((a) => a.id === id);
    const money = s.club.money;
    const r = talkToSupporters(s, id);
    assert.equal(r.ok, true, r.reason);
    text(r.text);
    r.effects.forEach(text);
    assert.equal(s.club.money, money - option.cost);
    assert.deepEqual(supportersInfo(s).asks, []);
    refused(talkToSupporters(s, 'listen'));
    if (id === 'party') {
      while (!sim.nextFixture(s).isHome) playRound(s);
      decide(s);
      s.supporters.heat = 0;
      sim.autoLineup(s);
      assert.equal(kickOff(s).atmosphere.mosaic, true, 'a festa combinada acontece');
    }
    checkWorld(s);
  }
  const s = clubIn(2, 'reuniao');
  s.club.money = 0;
  refused(talkToSupporters(s, 'party'));
  refused(talkToSupporters(s, 'xis'));
});

test('eventos de mundo: cada um muda as regras, vence no prazo e volta ao normal', () => {
  for (const [id, def] of Object.entries(WORLD_EVENTS)) for (const division of [0, 2, 5]) {
    const effects = def.effects(division);
    for (const t of [def.title, def.text, def.end, ...effectLines(effects)]) text(t);
    assert.ok(effectLines(effects).length > 0, id);
    assert.ok(['law', 'economy', 'football', 'city'].includes(def.kind));
    assert.ok(def.only === 'next' || def.weight.length === 6);
    for (const [next] of def.next ?? []) assert.equal(WORLD_EVENTS[next].only, 'next');
    if (def.dilemma) assert.ok(MUNDO_DILEMMAS[`mundo:${def.dilemma}`]);
  }
  const s = clubIn(4, 'proibicao');
  const start = (id) => { s.world.active.push({ id, kind: 'law', title: id, text: 'texto', started: { season: 2, round: 1 }, weeksLeft: 2, effects: WORLD_EVENTS[id].effects(4) }); refreshRules(s); };
  start('betBan');
  start('dryLaw');
  assert.deepEqual(s.world.rules.bannedSectors, ['apostas']);
  assert.deepEqual([s.world.rules.sponsorMarket, s.world.rules.barIncome, s.world.rules.ticketDemand], [0.84, 0.65, 0.97]);
  assert.equal(s.world.rules.var, true);
  memoOf(s).plan = { season: s.season.number, rounds: [] };
  playRound(s);
  playRound(s);
  assert.deepEqual(s.world.rules.bannedSectors, [], 'a proibição acabou');
  const ids = s.world.active.map((e) => e.id);
  assert.ok(ids.includes('beerBack') && (ids.includes('betRules') || ids.includes('betLapse')), ids.join());
  assert.ok(s.world.rules.sponsorMarket > 1 && s.world.rules.barIncome > 1);
});

test('torcida única: só no clássico', () => {
  const s = clubIn(3, 'unica');
  s.world.active.push({ id: 'singleCrowd', effects: WORLD_EVENTS.singleCrowd.effects(3), title: 'x', text: 'texto', kind: 'law', weeksLeft: 99, started: {} });
  refreshRules(s);
  let derby = 0;
  for (let i = 0; i < 20; i++) {
    const { match } = playRound(s);
    assert.equal(match.atmosphere.awayFans, !match.stakes.derby);
    derby += match.stakes.derby ? 1 : 0;
  }
  assert.ok(derby >= 1);
});

test('decisões: duas ou três saídas, a segunda sempre de graça, e todas funcionam', () => {
  const setups = {
    'torcida:responsaveis': (s) => ({ caseId: openCase(s, 'crowd:brawl').id }),
    'torcida:julgamento': (s) => {
      const c = openCase(s, 'crowd:brawl');
      Object.assign(c, { stage: 'sentence', week: s.sim.week + 1, sentence: { fine: 3000, closedDoors: 1, sectorBan: 0, awayBan: 0, touchlineBan: 0 } });
      return { caseId: c.id };
    },
    'torcida:mosaico': (s) => ({ round: s.season.round, derby: true }),
    'torcida:caravana': (s) => ({ round: s.season.round, derby: true }),
    'juiz:erro': () => ({ ref: 'Fulano Quirino', rival: 'Real Ladeira', what: 'Gol legal do Teste FC anulado', video: true }),
    'juiz:favor': () => ({ ref: 'Fulano Quirino', rival: 'Real Ladeira', what: 'Pênalti inexistente para o Teste FC', video: false }),
    'juiz:expulsao': (s) => { s.squad[4].suspended = 2; return { ref: 'Fulano Quirino', rival: 'Real Ladeira', playerId: s.squad[4].id, what: 'Expulsão' }; },
  };
  const all = { ...MUNDO_DILEMMAS, ...STAND_DILEMMAS, ...REF_DILEMMAS };
  assert.ok(Object.keys(all).length >= 15);
  const base = clubIn(3, 'decide');
  playRound(base);
  playRound(base);
  base.pendingEvent = null;
  for (const id of Object.keys(all)) for (let option = 0; option < 3; option++) {
    const s = clone(base);
    s.club.money = 9e6;
    for (const e of Object.keys(WORLD_EVENTS)) if (`mundo:${WORLD_EVENTS[e].dilemma}` === id) s.world.active.push({ id: e, kind: 'law', title: 'x', text: 'texto', started: {}, weeksLeft: 9, effects: WORLD_EVENTS[e].effects(3) });
    memoOf(s).queue = [];
    ask(s, id, setups[id]?.(s) ?? {}, { urgent: true });
    s.pendingEvent = worldDilemma(s);
    const p = s.pendingEvent;
    assert.equal(p?.id, id);
    assert.ok(isWorldEvent(id) && p.options.length >= 2 && p.options.length <= 3);
    for (const t of [p.title, p.body, ...p.options.flatMap((o) => [o.label, o.effectText])]) text(t);
    assert.ok(p.options.every((o) => o.label.length <= 27), 'rótulo cabe no celular');
    assert.equal(p.data.cost1, undefined, `${id}: a segunda opção não cobra`);
    refused(resolveWorldEvent(s, 7));
    if (option >= p.options.length) continue;
    // Sem dinheiro, a paga recusa e a decisão continua na mesa.
    if (p.data[`cost${option}`]) {
      const poor = clone(s);
      poor.club.money = 0;
      refused(resolveWorldEvent(poor, option));
      assert.equal(poor.pendingEvent.id, id);
      assert.equal(resolveWorldEvent(poor, 1).ok, true);
    }
    const money = s.club.money;
    const r = resolveWorldEvent(s, option);
    assert.equal(r.ok, true, r.reason);
    text(r.lines[0]);
    assert.equal(s.pendingEvent, null);
    if (p.data[`cost${option}`]) assert.ok(s.club.money <= money - p.data[`cost${option}`], 'cobrou o que anunciou');
    checkWorld(s);
  }
});

test('fila de decisões: respeita as três semanas, a urgente passa na frente, assunto velho some', () => {
  const s = clubIn(2, 'fila');
  s.sim.week = 20;
  s.sim.lastEventWeek = 19;
  ask(s, 'torcida:surdo');
  assert.equal(worldDilemma(s), null, 'a que pode esperar, espera');
  assert.equal(memoOf(s).queue.length, 1);
  ask(s, 'juiz:favor', { ref: 'A', rival: 'B', what: 'Pênalti' }, { urgent: true });
  assert.equal(worldDilemma(s).id, 'juiz:favor');
  assert.equal(s.sim.lastEventWeek, 20, 'e empurra o resto do calendário');
  s.sim.week = 22;
  assert.equal(worldDilemma(s), null);
  s.sim.week = 30;
  assert.equal(worldDilemma(s), null, 'o surdo ficou velho');
  assert.equal(memoOf(s).queue.length, 0);
  ask(s, 'torcida:mosaico', { round: s.season.round - 1 }, { urgent: true });
  assert.equal(worldDilemma(s), null, 'jogo que já passou não vira pergunta');
});

test('rodada ao vivo: mesma conta dos outros jogos, minuto a minuto, e a tabela fecha igual', () => {
  // Mesmo gerador, mesmo resultado de simulateScore: a força dos resultados não muda.
  for (let i = 0; i < 300; i++) {
    const t = (x) => ({ atk: x, mid: x, def: x });
    const goals = simulateGoals(createRng(`g${i}`), t(50 + (i % 20)), t(50));
    const score = simulateScore(createRng(`g${i}`), t(50 + (i % 20)), t(50));
    assert.deepEqual([goals.filter((g) => g.side === 'home').length, goals.filter((g) => g.side === 'away').length], score);
    assert.ok(goals.every((g, k) => g.minute >= 1 && g.minute <= 90 && (!k || g.minute >= goals[k - 1].minute)));
  }
  const s = clubIn(3, 'rodada');
  for (let i = 0; i < 4; i++) playRound(s);
  decide(s);
  sim.autoLineup(s);
  const m = kickOff(s);
  assert.deepEqual(liveTable(s).reduce((n, r) => n + r.p, 0), s.teams.length * 5, 'a rodada em andamento conta');
  let last = 0;
  while (step(s)) {
    const now = liveRound(s);
    const goals = now.reduce((n, g) => n + g.score[0] + g.score[1], 0);
    assert.ok(goals >= last);
    last = goals;
    for (const [i, g] of now.entries()) {
      assert.deepEqual(g.score.reduce((a, b) => a + b), m.others[i].goals.filter((x) => x.minute <= m.minute).length);
      assert.equal(g.lastGoal === null, g.score[0] + g.score[1] === 0);
      text(g.home); text(g.awayShort);
    }
  }
  assert.equal(last, m.others.reduce((n, o) => n + o.goals.length, 0));
  // Com o minuto pedido, valem os placares daquele minuto, sem mexer em nada.
  const frozen = clone(s);
  for (const minute of [0, 30, 45, 71, 90]) {
    const table = liveTable(s, minute);
    const mine = m.events.filter((e) => e.minute <= minute).at(-1)?.score ?? [0, 0];
    const goals = liveRound(s, minute).reduce((n, g) => n + g.score[0] + g.score[1], 0);
    const base = sim.leagueTable({ ...s, season: { ...s.season, fixtures: s.season.fixtures.map((r, i) => (i === m.round ? [] : r)) } });
    assert.equal(table.reduce((n, r) => n + r.gf, 0) - base.reduce((n, r) => n + r.gf, 0), goals + mine[0] + mine[1], `minuto ${minute}`);
  }
  assert.deepEqual(liveTable(s, 90), liveTable(s));
  assert.deepEqual(s, frozen);
  const live = liveTable(s);
  for (const g of s.season.fixtures[m.round]) g.score = otherScore(s, g) ?? m.score.slice();
  s.match = null;
  assert.deepEqual(sim.leagueTable(s), live);
  assert.deepEqual(liveTable(s), live);
});

test('frases: variação em cada bloco e tipo de jogada alinhado', () => {
  for (const [key, list] of Object.entries({ ...CROWD_LINES, ...REF_LINES })) {
    assert.ok(list.length >= (key === 'penalty:miss' ? 2 : 3), key);
    assert.equal(new Set(list).size, list.length);
    for (const t of list) assert.ok(!EUROPE.test(t) && !/!.*!.*!/.test(t), t);
  }
  for (const [key, kinds] of Object.entries(REF_KINDS)) assert.equal(kinds.length, REF_LINES[key].length, key);
  for (const k of Object.keys(COURT_RULES)) text(COURT_RULES[k].label);
});

test('plano da temporada: um ou dois eventos na maioria das vezes, sempre dentro do calendário', () => {
  const s = clubIn(2, 'plano');
  const count = [0, 0, 0];
  for (let n = 1; n <= 400; n++) {
    s.season.number = n;
    planSeason(s);
    const { rounds } = memoOf(s).plan;
    count[rounds.length] += 1;
    assert.ok(rounds.every((r) => r >= 1 && r < s.season.totalRounds) && new Set(rounds).size === rounds.length);
  }
  assert.ok(count[0] < 45 && count[1] > 160 && count[2] > 130, count.join());
});

test('frequências e saldos perto das metas do contrato (16.4)', () => {
  const t = measure(2, 7, 3);
  for (const [k, v] of Object.entries(measure(4, 5, 2))) if (typeof v === 'number') t[k] += v; else if (Array.isArray(v)) t[k].push(...v);
  const every = (n, d) => d / Math.max(1, n);
  const within = (v, a, b, label) => assert.ok(v >= a && v <= b, `${label}: ${v.toFixed(2)}`);
  within(every(t.polemic, t.games), 2.2, 3.8, 'polêmica: 1 a cada ~3');
  within(every(t.scored, t.games), 6.5, 14, 'erro no placar: 1 a cada 8 a 10');
  within(every(t.crowd, t.home), 3.4, 7, 'arquibancada em casa: 1 a cada 4 a 6');
  assert.ok(t.party > t.crowd * 0.55, 'a maioria é festa');
  assert.ok(t.brawl < t.home / 14, 'briga é rara: fica para clássico e jogo que decide');
  within(t.events.reduce((a, b) => a + b, 0) / t.seasons, 0.9, 2.1, 'eventos por temporada');
  within((t.points - t.truth) / t.games, -0.06, 0.06, 'pontos por jogo');
  within(t.forMe / (t.forMe + t.against), 0.38, 0.62, 'erros a favor');
  within((t.choices - t.fines) / t.revenue, -0.02, 0.02, 'caixa sobre a receita');
  within((t.mood + t.moodAsk) / t.seasons, -10, 10, 'humor por temporada');
});

test('fatos da rodada: jogo, árbitro, tribunal e mundo num lugar só, para a imprensa', () => {
  const s = clubIn(2, 'fatos');
  const phases = new Set();
  const stages = new Set();
  const info = refereeInfo(s);
  let first = true;
  for (let i = 0; i < 40; i++) {
    if (s.season.over) { Object.assign(s.season.summary, { promoted: false, relegated: false }); nextSeason(s); }
    if (i % 6 === 0) openCase(s, 'crowd:brawl', { derby: false });
    const log = s.world.log.length;
    const { match } = playRound(s);
    if (first) assert.deepEqual([match.referee.name, match.referee.style], [info.name, info.style], 'quem a consulta anuncia é quem apita');
    first = false;
    const f = s.world.facts;
    assert.deepEqual([f.round, f.match.score, f.match.incidents, f.match.stakes], [match.round, match.score, match.incidents, match.stakes]);
    assert.deepEqual(f.referee, refereeReport(s));
    for (const e of f.events) { phases.add(e.phase); text(e.title); text(e.text); assert.ok(['law', 'economy', 'football', 'city'].includes(e.kind)); }
    for (const c of f.court) { stages.add(c.stage); text(c.text); assert.ok(COURT_RULES[c.kind]); }
    if (s.world.log.length > log) assert.ok(f.events.some((e) => e.phase === 'start' && e.id === s.world.log[0].id && s.world.log[0].kind === e.kind));
  }
  assert.deepEqual([...phases].sort(), ['end', 'start']);
  assert.ok(stages.has('sentenced') && stages.has('enforced'), [...stages].join());
});

test('expulsão do roteiro tira o jogador do campo e dá gancho', () => {
  const s = fresh('vermelho');
  sim.autoLineup(s);
  const m = kickOff(s);
  m.sim.world.crowd = [];
  m.sim.world.calls = [{ call: 'red', side: m.isHome ? 'home' : 'away', minute: 5, wrong: true, video: null }];
  let red = null;
  let e;
  while ((e = step(s))) if (e.incident?.kind === 'ref:red') red = e;
  assert.ok(red.playerId && !m.onPitch.includes(red.playerId));
  assert.equal(red.incident.favors, m.isHome ? 'away' : 'home');
  whistle(s);
  assert.ok(sim.playerById(s, red.playerId).suspended > 0);
});
