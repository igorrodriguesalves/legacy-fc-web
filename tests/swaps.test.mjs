import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { checkState, clone, start } from './helpers.mjs';

const at = (s, id) => sim.playerById(s, id);
const live = (seed, minute = 0) => { const s = start(seed); sim.startMatch(s); while (s.match.minute < minute && sim.stepMatch(s)); return s; };
// Consulta não altera nada, nem o gerador, e devolve JSON puro.
const pure = (s, f) => { const before = clone(s); const r = f(); assert.deepEqual(s, before); assert.deepEqual(clone(r), r); return r; };

test('pitchSlots: escalação, partida, troca e expulsão', () => {
  const s = start('vagas');
  assert.deepEqual(pure(s, () => sim.pitchSlots(s)).map((x) => x.id), s.lineup.starters);
  assert.deepEqual(sim.pitchSlots(s).map((x) => x.pos), sim.slotPositions(s.lineup.formation));
  sim.startMatch(s);
  const [out, inn] = [s.match.onPitch[6], s.match.bench.find((id) => at(s, id).pos === 'MID')];
  sim.substitute(s, out, inn);
  assert.equal(sim.pitchSlots(s)[6].id, inn);
  s.match.onPitch = s.match.onPitch.filter((id) => id !== inn);
  s.match.sim.slots[6].id = null;
  assert.deepEqual(sim.pitchSlots(s)[6], { slot: 6, pos: 'MID', id: null, booked: false, oneFromBan: false, energyBand: null, ratingBand: null });
});

test('subPreview: bate com a troca de verdade, com decimais, na partida e fora', () => {
  for (const s of [live('previa', 50), start('previa2')]) {
    const slots = sim.pitchSlots(s);
    const pool = s.match ? s.match.bench : s.squad.filter((p) => !s.lineup.starters.includes(p.id)).map((p) => p.id);
    let fine = 0;
    for (const { id, slot } of slots) for (const inId of pool) {
      const v = pure(s, () => sim.subPreview(s, id, inId));
      const real = clone(s);
      assert.equal((s.match ? sim.substitute(real, id, inId) : sim.setStarter(real, slot, inId)).ok, true);
      const now = sim.teamStrength(real, 'club');
      for (const k of ['atk', 'mid', 'def', 'ovr']) {
        assert.ok(Math.abs(v.after[k] - now[k]) <= 0.51, k);
        assert.ok(Math.abs(v.after[k] - v.before[k] - v.delta[k]) < 0.021);
        if (v.delta[k] % 1) fine += 1;
      }
      assert.equal(v.verdict, v.delta.ovr >= 0.15 ? 'melhora' : v.delta.ovr <= -0.15 ? 'piora' : 'igual');
      assert.equal(v.in.energy, at(s, inId).energy);
      assert.equal(v.out.sharpness, at(s, id).sharpness);
      assert.equal(v.in.improvise, v.in.pos !== at(s, inId).pos);
      assert.ok(v.in.improvise ? v.in.cost > 0 : v.in.cost === 0);
      assert.ok(v.in.tie >= 0 && v.out.tie <= 100);
    }
    assert.ok(fine > 50, 'as casas decimais desempatam');
    assert.equal(sim.subPreview(s, 'zzz', pool[0]), null);
    assert.equal(sim.subPreview(s, slots[1].id, 'zzz'), null);
    assert.equal(sim.subPreview(s, slots[1].id, slots[1].id), null);
  }
  const s = live('previa3', 20);
  s.match.subsLeft = 0;
  assert.equal(sim.subPreview(s, s.match.onPitch[3], s.match.bench[0]), null, 'sem trocas');
});

test('subAdvice: lesão, bagaço, amarelo e improviso', () => {
  assert.deepEqual(sim.subAdvice(start('dica')), []);
  const s = live('dica', 1);
  for (const p of s.squad) Object.assign(p, { energy: 90, ovr: 35 });
  s.match.sim.yellows = [];
  assert.deepEqual(pure(s, () => sim.subAdvice(s)), [], 'no começo, todos bem');
  s.match.minute = 65;
  const [def, mid, att] = [2, 6, 9].map((i) => at(s, sim.pitchSlots(s)[i].id));
  mid.energy = 20;
  att.energy = 45;
  def.traits = ['hothead'];
  s.match.sim.yellows = [def.id];
  let list = pure(s, () => sim.subAdvice(s));
  assert.deepEqual(list.map((x) => [x.outId, x.reason, x.urgency, x.tag]), [
    [mid.id, 'tired', 'high', 'no bagaço'], [def.id, 'booked', 'high', 'nervoso'], [att.id, 'tired', 'mid', 'sem pernas']]);
  assert.equal(new Set(list.map((x) => x.inId)).size, 3);
  for (const x of list) { assert.equal(at(s, x.inId).pos, at(s, x.outId).pos); assert.equal(x.improvise, false); }
  assert.equal(list[0].verdict, 'melhora');
  // Machucado vem primeiro; sem reserva da posição, improvisa e diz quanto custa.
  mid.injuredWeeks = 2;
  s.match.sim.injured = [mid.id];
  s.match.bench = s.match.bench.filter((id) => at(s, id).pos !== 'MID');
  [list] = [sim.subAdvice(s)];
  assert.deepEqual([list[0].outId, list[0].reason, list[0].improvise], [mid.id, 'injured', true]);
  assert.ok(list[0].cost > 0 && list[0].delta.ovr > 0 && at(s, list[0].inId).pos !== 'GK');
  for (const x of list) assert.equal(sim.substitute(clone(s), x.outId, x.inId).ok, true);
  s.match.subsLeft = 1;
  assert.equal(sim.subAdvice(s).length, 1);
  s.match.bench = [];
  assert.deepEqual(sim.subAdvice(s), []);
});

test('subAdvice: reserva melhor só depois dos 55 minutos', () => {
  const s = live('fraco', 1);
  for (const p of s.squad) Object.assign(p, { energy: 90, ovr: 35 });
  s.match.sim.yellows = [];
  const weak = at(s, sim.pitchSlots(s)[10].id);
  weak.ovr = 15;
  assert.deepEqual(sim.subAdvice(s), []);
  s.match.minute = 70;
  assert.deepEqual(sim.subAdvice(s).map((x) => [x.outId, x.reason, x.urgency]), [[weak.id, 'poor', 'mid']], 'diferença gritante');
  weak.ovr = 30;
  assert.deepEqual(sim.subAdvice(s).map((x) => [x.outId, x.reason, x.urgency]), [[weak.id, 'poor', 'low']]);
});

test('lineupProblems: tipo, vaga e texto; lineupIssues segue só com as frases que travam', () => {
  const s = start('pendencia');
  assert.deepEqual(sim.lineupProblems(s), []);
  const ids = s.lineup.starters;
  at(s, ids[2]).injuredWeeks = 2;
  at(s, ids[3]).suspended = 1;
  at(s, ids[6]).energy = 5;
  let list = pure(s, () => sim.lineupProblems(s));
  assert.deepEqual(list.map((x) => [x.kind, x.playerId, x.slot, x.blocking]), [['injured', ids[2], 2, true], ['suspended', ids[3], 3, true], ['exhausted', ids[6], 6, true]]);
  assert.deepEqual(sim.lineupIssues(s), list.map((x) => x.text));
  const t = start('pendencia2');
  const x = t.lineup.starters;
  sim.setStarter(t, 0, x[4]);          // zagueiro no gol, goleiro na linha
  assert.deepEqual(sim.lineupProblems(t).map((p) => [p.kind, p.slot, p.blocking]), [['keeper', 0, true], ['position', 4, false]]);
  assert.equal(sim.lineupIssues(t).length, 1);
  x[7] = null;
  assert.deepEqual(sim.lineupProblems(t).filter((p) => p.kind === 'missing').map((p) => [p.slot, p.playerId]), [[7, null]]);
  for (const p of t.squad.slice(0, 10)) p.injuredWeeks = 3;
  const kinds = sim.lineupProblems(t).map((p) => p.kind);
  assert.ok(kinds.includes('noKeeper') && kinds.includes('short'));
});

test('sem onze aptos ou sem goleiro, a rodada sempre sai', () => {
  for (const how of ['injuredWeeks', 'suspended']) for (let fit = 0; fit <= 14; fit++) for (const keepers of [false, true]) {
    const s = start(`surto${how}${fit}${keepers}`);
    const field = s.squad.filter((p) => p.pos !== 'GK');
    for (const p of s.squad) p[how] = 2;
    if (keepers) s.squad.find((p) => p.pos === 'GK')[how] = 0;
    for (const p of field.slice(0, Math.max(0, fit - keepers))) p[how] = 0;
    // Direto no apito, sem passar pela escalação: se falta gente, a rede de segurança completa.
    const direct = clone(s);
    const r = sim.startMatch(direct);
    if (fit < 11 || !keepers) assert.equal(r.ok, true, `${how} ${fit} ${keepers}: ${r.reason}`);
    sim.autoLineup(s);
    assert.deepEqual(sim.lineupIssues(s), []);
    assert.equal(at(s, s.lineup.starters[0]).pos, 'GK');
    assert.equal(sim.quickSim(s).ok, true);
    assert.equal(s.squad.some((p) => p.temp), false, 'o garoto vai embora');
    checkState(s);
  }
});

test('goleiro fora no meio do jogo, sem outro no banco: a partida termina', () => {
  for (const kind of ['injury', 'red']) for (const subs of [5, 0]) {
    const s = live(`luva${kind}${subs}`, 30);
    const m = s.match;
    const gk = sim.pitchSlots(s)[0].id;
    m.bench = m.bench.filter((id) => at(s, id).pos !== 'GK');
    m.subsLeft = subs;
    if (kind === 'injury' && subs) {
      at(s, gk).injuredWeeks = 3;
      m.sim.injured.push(gk);
      const [tip] = sim.subAdvice(s);
      assert.deepEqual([tip.outId, tip.reason, tip.improvise, tip.slot], [gk, 'injured', true, 0]);
      assert.equal(sim.substitute(s, tip.outId, tip.inId).ok, true);
      assert.equal(sim.pitchSlots(s)[0].id, tip.inId);
    } else {
      m.onPitch = m.onPitch.filter((id) => id !== gk);
      m.sim.slots[0].id = null;
    }
    const def = sim.teamStrength(s, 'club').def;
    assert.ok(def > 0);
    while (sim.stepMatch(s)) sim.subAdvice(s);
    assert.equal(sim.finishMatch(s).ok, true);
    checkState(s);
  }
});

test('cartão, energia e nota já vêm classificados', () => {
  const s = live('faixas', 1);
  const [a, b, c] = [1, 2, 3].map((i) => at(s, sim.pitchSlots(s)[i].id));
  Object.assign(a, { yellows: 2, energy: 34 });
  Object.assign(b, { yellows: 2, energy: 49 });
  Object.assign(c, { yellows: 1, energy: 60 });
  s.match.sim.yellows = [b.id];
  const rows = pure(s, () => sim.pitchSlots(s));
  assert.deepEqual([1, 2, 3].map((i) => [rows[i].booked, rows[i].oneFromBan, rows[i].energyBand]), [[false, true, 'spent'], [true, false, 'tired'], [false, false, 'fresh']]);
  assert.equal(rows[1].ratingBand, null, 'cedo para nota');
  const fit = sim.playerFitness(s, a.id);
  assert.deepEqual([fit.oneFromBan, fit.booked, fit.energyBand], [true, false, 'spent']);
  const { energy, rating } = sim.bands();
  for (const list of [energy, rating]) for (const x of list) assert.ok(x.id && x.label && ['bad', 'warn', 'good'].includes(x.tone));
  while (s.match.minute < 80) sim.stepMatch(s);
  const grades = new Map(sim.matchRatings(s).map((r) => [r.playerId, r.rating]));
  for (const x of sim.pitchSlots(s)) if (x.id && grades.get(x.id) != null) {
    const g = grades.get(x.id);
    assert.equal(x.ratingBand, g < 5.5 ? 'bad' : g < 7 ? 'fair' : 'good');
  }
});

// Partida ao vivo inteira com a chave ligada: devolve os lances e confere cada troca na hora.
function autoMatch(seed, prepare = () => {}) {
  const s = start(seed);
  assert.equal(sim.setAutoSubs(s, true).ok, true);
  sim.startMatch(s);
  prepare(s);
  const events = [];
  const entered = new Set();
  let inStop = 0;
  for (;;) {
    const before = clone(s);
    const e = sim.stepMatch(s);
    if (!e) break;
    events.push(e);
    if (e.type !== 'sub') { inStop = 0; continue; }
    const tip = sim.subAdvice(before).find((x) => x.outId === e.outId && x.inId === e.inId);
    assert.ok(tip, 'toda troca automática estava entre as sugestões');
    assert.deepEqual([e.auto, e.reason, e.tag, e.playerId, e.kind], [true, tip.reason, tip.tag, e.inId, null]);
    assert.ok(e.text.includes(at(s, e.inId).nick) && e.side === (s.match.isHome ? 'home' : 'away'));
    assert.notEqual(tip.urgency, 'low');
    const crisis = ['injured', 'keeper'].includes(e.reason);
    if (!crisis) {
      inStop += 1;
      assert.ok(inStop <= 2 && e.minute >= 45 && !before.match.sim.added);
      assert.ok(!entered.has(e.outId), 'não tira quem acabou de entrar');
      assert.ok(e.minute >= 75 || s.match.subsLeft >= 1, 'guarda uma para emergência');
      assert.notEqual(before.match.sim.slots[0].id, e.outId, 'goleiro fica');
    }
    entered.add(e.inId);
    const keepers = [...s.match.bench, ...s.match.onPitch].filter((id) => at(s, id).pos === 'GK' && !s.match.sim.injured.includes(id));
    if (e.reason === 'keeper' || keepers.some((id) => s.match.onPitch.includes(id))) assert.equal(at(s, s.match.sim.slots[0].id).pos, 'GK');
  }
  return { s, events };
}

test('auxiliar troca sozinho: partidas válidas, mesmas trocas com a mesma semente, e desligado não mexe', () => {
  let subs = 0;
  const reasons = new Set();
  for (let i = 0; i < 40; i++) {
    const tired = (s) => { for (const id of s.match.onPitch.slice(1)) at(s, id).energy -= i % 3 ? 22 : 0; };
    const { s, events } = autoMatch(`auto${i}`, tired);
    const swaps = events.filter((e) => e.type === 'sub');
    subs += swaps.length;
    swaps.forEach((e) => reasons.add(e.reason));
    assert.deepEqual(s.match.events, events);
    const plays = events.length - swaps.length;
    assert.ok(plays >= 14 && plays <= 26, `${plays}`);
    assert.equal(s.match.subsLeft, 5 - swaps.length);
    if (i < 5) assert.deepEqual(autoMatch(`auto${i}`, tired).events, events);
    sim.finishMatch(s);
    assert.equal(sim.autoSubs(s), true, 'a chave fica ligada');
    checkState(s);
    const off = live(`auto${i}`, 91);
    while (sim.stepMatch(off));
    assert.equal(off.match.subsLeft, 5);
    assert.ok(off.match.events.every((e) => e.type !== 'sub'));
  }
  assert.ok(subs > 60 && reasons.has('tired'), `${subs} trocas: ${[...reasons]}`);
});

test('auxiliar sozinho: goleiro expulso com reserva no banco, e machucado na hora', () => {
  const red = autoMatch('expulso', (s) => {
    while (s.match.minute < 10) sim.stepMatch(s);
    const gk = s.match.sim.slots[0].id;
    s.match.onPitch = s.match.onPitch.filter((id) => id !== gk);
    s.match.sim.slots[0].id = null;
  });
  const swap = red.events.find((e) => e.type === 'sub');
  assert.equal(swap.reason, 'keeper');
  assert.ok(swap.minute < 45);
  let hurt = 0;
  for (let i = 0; i < 120 && hurt < 3; i++) {
    const { s, events } = autoMatch(`queda${i}`);
    events.forEach((e, k) => {
      if (e.type !== 'injury' || !s.match.sim.injured.includes(e.playerId) || !events[k + 1]) return;
      if (events.some((x) => x.type === 'added' && events.indexOf(x) < k)) return;
      const next = events.slice(k + 1).find((x) => x.type !== 'sub' || x.outId === e.playerId);
      if (next?.type === 'sub') { hurt += 1; assert.equal(next.reason, 'injured'); assert.equal(next.minute, e.minute); }
    });
  }
  assert.ok(hurt >= 3, `${hurt}`);
});

test('setAutoSubs: padrão desligado, recusa e save antigo', () => {
  const s = start('chave');
  assert.equal(sim.autoSubs(s), false);
  assert.equal(sim.setAutoSubs(s, 'sim').ok, false);
  sim.setAutoSubs(s, true);
  assert.equal(sim.autoSubs(sim.migrate(clone(s))), true);
  const old = clone(s);
  delete old.settings;
  assert.equal(sim.autoSubs(sim.migrate(old)), false);
  assert.deepEqual(sim.migrate(clone(start('novo'))), start('novo'));
});
