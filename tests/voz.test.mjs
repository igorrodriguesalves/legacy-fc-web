import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as sim from '../js/sim/index.js';
import { VOICE } from '../js/sim/voice.js';
import { checkState, clone, start } from './helpers.mjs';

const at = (s, id) => sim.playerById(s, id);
const pure = (s, f) => { const before = clone(s); const r = f(); assert.deepEqual(s, before, 'a consulta alterou o estado'); return r; };
const round = (s) => { if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0); sim.autoLineup(s); assert.equal(sim.quickSim(s).ok, true); };
const TONES = ['good', 'neutral', 'bad'];

test('falas seguem o glossário', () => {
  const lines = Object.values(VOICE).flatMap((group) => Object.values(group)).flat();
  assert.equal(new Set(lines).size, lines.length, 'fala repetida');
  for (const [group, table] of Object.entries(VOICE)) for (const [key, list] of Object.entries(table)) {
    assert.ok(list.length >= 2 && new Set(list).size === list.length, `${group}.${key}`);
    for (const t of list) {
      assert.ok(t.length <= 90, t);
      assert.match(t, /[.!?]$/);
      assert.doesNotMatch(t, /senhor|[–—]|\.\.|!!|^(Me|Te|Se me)\b/, t);
      assert.ok((t.match(/!/g) ?? []).length <= 1, t);
    }
  }
});

test('playerMood.says: assunto certo, em primeira pessoa, estável na semana', () => {
  const s = start('fala');
  const p = s.squad.find((x) => x.pos === 'MID');
  const about = (memos, rest = {}) => {
    const t = clone(s);
    Object.assign(at(t, p.id), { morale: 50, energy: 90, traits: [], memos }, rest);
    return pure(t, () => sim.playerMood(t, p.id));
  };
  const memo = (text, delta) => [{ text, delta, weeks: 4 }];
  for (const [memos, rest, topic] of [
    [memo('Você prometeu chance e não deu', -20), {}, 'broken'],
    [memo('O amigo Tatu foi vendido', -20), {}, 'friendGone'],
    [memo('Perdeu a braçadeira', -20), {}, 'armbandLost'],
    [memo('Queria aceitar a proposta do Vindima', -20), {}, 'offer'],
    [memo('Fez as pazes com Tatu', 20), { morale: 70 }, 'peace'],
    [memo('Você o elogiou na coletiva', -20), {}, 'spotlight'],
    [[], { energy: 30, morale: 62 }, 'tired'],
    [[], { injuredWeeks: 3, morale: 62 }, 'hurt'],
    [[], { morale: 62, promise: { week: 9, from: 0 } }, 'promised'],
  ]) {
    const mood = about(memos, rest);
    assert.equal(mood.topic, topic);
    assert.ok(VOICE.SAYS[topic].some((x) => new RegExp(`^${x.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replaceAll('{x}', '.+')}$`).test(mood.says)), mood.says);
    assert.deepEqual(about(memos, rest), mood);
  }
  assert.match(about(memo('Você deu razão a Tatu', -20)).says, /Tatu/);
  // Toda lembrança que o jogo cria acha um assunto, e nenhum marcador vaza.
  const topics = new Set();
  const said = new Set();
  for (let i = 0; i < 6; i++) {
    const g = start(`boca${i}`);
    for (let k = 0; k < 14 && !g.season.over; k++) {
      round(g);
      for (const q of g.squad) {
        const m = sim.playerMood(g, q.id);
        assert.ok(m.says && !/[{}]|undefined|null/.test(m.says), m.says);
        topics.add(m.topic);
        said.add(m.says);
      }
    }
  }
  assert.ok(topics.size >= 12 && said.size >= 25, `${topics.size} assuntos, ${said.size} falas`);
});

test('talkToPlayer: tom, resposta e deltas contam o que aconteceu', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const base = start(`papo${i}`);
    for (let k = 0; k < i % 4; k++) round(base);
    for (const q of base.squad) for (const o of sim.talkOptions(base, q.id)) {
      const s = clone(base);
      const p = at(s, q.id);
      const was = p.morale;
      const rng = clone(s.rng);
      const r = sim.talkToPlayer(s, p.id, o.id);
      assert.equal(r.ok, true);
      if (o.id !== 'peace') assert.deepEqual(s.rng, rng, 'a fala não gasta o gerador');
      assert.ok(TONES.includes(r.tone) && r.reply && !/[{}]|undefined/.test(r.reply), r.reply);
      assert.equal(r.morale, p.morale - was);
      const lift = r.effects.find((x) => /^Força/.test(x));
      if (lift) assert.equal(r.tone, lift.includes('+') ? 'good' : 'bad');
      else if (r.morale) assert.equal(r.tone, r.morale > 0 ? 'good' : 'bad');
      if (o.id === 'peace') {
        const { playerId, delta, value } = r.bond;
        assert.ok(Math.abs(sim.bond(s, p.id, playerId) - value) <= 0.5 && delta > 0);
        assert.equal(delta > 10, r.tone === 'good');
      } else assert.equal(r.bond, null);
      const group = Object.entries(VOICE.REPLY).find(([key, list]) => key.startsWith(o.id) && list.some((x) => x.split('{x}').every((part) => r.reply.includes(part))))?.[0];
      assert.ok(group, r.reply);
      if (/Bad|Hothead|Low$|Weary/.test(group) && o.id !== 'praise') assert.equal(r.tone, 'bad', group);
      if (r.tone === 'bad') assert.match(group, /Bad|Hothead|Quiet|Vain|Low|Weary/);
      seen.add(`${o.id}:${r.tone}`);
      if (i < 3) checkState(s);
    }
  }
  for (const x of ['praise:good', 'demand:good', 'demand:bad', 'demand:neutral', 'promise:good', 'patience:good', 'patience:bad']) assert.ok(seen.has(x), x);
});

test('teamTalk: tom geral e a reação de cada um', () => {
  const s = start('prelecao');
  const [a, b] = [s.lineup.starters[3], s.lineup.starters[6]].map((id) => at(s, id));
  a.traits = ['leader', 'professional'];
  b.traits = ['quiet'];
  sim.startMatch(s);
  while (sim.stepMatch(s).type !== 'halftime');
  s.match.score = s.match.isHome ? [0, 1] : [1, 0];
  const r = sim.teamTalk(s, 'scold');
  assert.equal(r.ok, true);
  assert.deepEqual(r.reactions.map((x) => x.playerId), s.match.onPitch);
  assert.ok(TONES.includes(r.tone) && r.reactions.every((x) => TONES.includes(x.tone)));
  const tone = (p) => TONES.indexOf(r.reactions.find((x) => x.playerId === p.id).tone);
  if (s.match.onPitch.includes(a.id) && s.match.onPitch.includes(b.id)) assert.ok(tone(a) < tone(b), 'a mesma bronca levanta um e derruba o outro');
  for (const x of r.reactions) assert.equal(x.tone === 'good', s.match.sim.boost[x.playerId] >= 0.35);
});

test('squadReport: todo recado tem tipo e donos', () => {
  const kinds = new Set();
  for (let i = 0; i < 5; i++) {
    const s = start(`recado${i}`);
    while (!s.season.over) {
      round(s);
      for (const x of pure(s, () => sim.squadReport(s))) {
        assert.match(x.kind, /^[a-zA-Z]+$/);
        assert.ok(Array.isArray(x.playerIds) && x.playerIds.every((id) => at(s, id)), x.kind);
        if (x.playerId) assert.ok(x.playerIds.includes(x.playerId), x.kind);
        if (x.playerIds.length === 1) assert.equal(x.playerId, x.playerIds[0]);
        kinds.add(x.kind);
      }
    }
  }
  assert.ok(kinds.size >= 9, [...kinds].join());
});

test('rotationAdvice: poupa, dá chance, e aplicar a lista dá a conta prometida', () => {
  let rests = 0;
  let plays = 0;
  for (let i = 0; i < 12; i++) {
    const s = start(`rodar${i}`);
    for (let k = 0; k < 2 + (i % 6); k++) round(s);
    sim.autoLineup(s);
    for (const id of s.lineup.starters.slice(1, 4)) at(s, id).energy = 28;
    const kid = s.squad.find((p) => !s.lineup.starters.includes(p.id) && p.pos === 'ATT' && sim.availablePlayers(s).includes(p));
    if (kid) { kid.promise = { week: s.sim.week + 3, from: kid.minutes }; kid.energy = 95; }
    const list = pure(s, () => sim.rotationAdvice(s));
    assert.ok(list.length <= 5);
    const ids = list.flatMap((x) => [x.restId, x.playId]);
    assert.equal(new Set(ids).size, ids.length, 'ninguém entra e sai duas vezes');
    const t = clone(s);
    const [first, last] = [sim.subPreview(t, t.lineup.starters[5], t.squad.find((p) => !t.lineup.starters.includes(p.id) && !p.injuredWeeks && !p.suspended).id).before, () => sim.subPreview(t, t.lineup.starters[5], t.squad.find((p) => !t.lineup.starters.includes(p.id) && !p.injuredWeeks && !p.suspended).id).before];
    for (const x of list) {
      assert.ok(['spent', 'tired', 'promise', 'minutes', 'rusty'].includes(x.why));
      assert.equal(s.lineup.starters[x.slot], x.restId);
      assert.equal(at(s, x.playId).pos, sim.slotPositions(s.lineup.formation)[x.slot]);
      if (x.why === 'spent' || x.why === 'tired') { rests += 1; assert.ok(at(s, x.playId).energy >= at(s, x.restId).energy + 10); } else plays += 1;
      assert.equal(sim.setStarter(t, x.slot, x.playId).ok, true);
    }
    const sum = list.reduce((n, x) => n + x.delta.ovr, 0);
    assert.ok(Math.abs(last().ovr - first.ovr - sum) < 0.05, 'os deltas somam');
    if (kid && list.length < 5 && !list.some((x) => x.playId === kid.id)) assert.ok(kid.ovr < 40);
  }
  assert.ok(rests >= 12 && plays >= 3, `${rests} poupados, ${plays} chances`);
  const live = start('rodar');
  sim.startMatch(live);
  assert.deepEqual(sim.rotationAdvice(live), []);
});

test('lastWeek: quem voltou e quem se machucou na rodada, também depois de recarregar', async () => {
  // A cena importa o Three.js pela CDN; agenda() é pura, então basta o arquivo sem os imports.
  const code = fs.readFileSync(new URL('../js/scene/moves-daily-week.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '');
  const { agenda } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const s = start('volta');
  assert.equal(s.lastWeek, null);
  let recovered = 0;
  let hurt = 0;
  for (let i = 0; i < 6; i++) {
    while (!s.season.over) {
      if (s.squad.every((p) => !p.injuredWeeks)) s.squad[5].injuredWeeks = 1;
      const out = new Set(s.squad.filter((p) => p.injuredWeeks > 0).map((p) => p.id));
      round(s);
      const { season, round: at2, ...lists } = s.lastWeek;
      assert.deepEqual([season, at2], [s.season.number, s.season.round]);
      for (const id of lists.recovered) assert.ok(out.has(id) && !at(s, id)?.injuredWeeks);
      for (const id of lists.hurt) assert.ok(!out.has(id));
      for (const p of s.squad) if (out.has(p.id) && !p.injuredWeeks) assert.ok(lists.recovered.includes(p.id));
      recovered += lists.recovered.length;
      hurt += lists.hurt.length;
      const { back } = agenda(clone(s));
      assert.equal(back !== null, lists.recovered.some((id) => at(s, id)), 'a cena acha quem voltou sem comparar estados');
      if (back) assert.ok(lists.recovered.includes(back));
    }
    sim.startNextSeason(s);
    assert.equal(agenda(s).back, null, 'temporada nova não repete a cena');
  }
  assert.ok(recovered >= 5 && hurt >= 5, `${recovered} ${hurt}`);
  const old = clone(s);
  delete old.lastWeek;
  assert.equal(sim.migrate(old).lastWeek, null);
  const week = old.season.number * 100 + old.season.round;
  assert.equal(agenda(old, { week, id: old.squad.find((p) => !p.injuredWeeks).id }).back, old.squad.find((p) => !p.injuredWeeks).id, 'sem o campo, vale a reserva');
});
