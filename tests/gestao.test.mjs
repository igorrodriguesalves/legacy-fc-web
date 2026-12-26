import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as sim from '../js/sim/index.js';
import { tacticEdge, tacticLoad, allTactics } from '../js/sim/tactics.js';
import { bondCeiling, bondKey, relation } from '../js/sim/bonds.js';
import { growBonds } from '../js/sim/social.js';
import { LIFE } from '../js/sim/constants.js';
import { slotValue } from '../js/sim/commercial-sponsors.js';
import { checkState, clone, playSeason, start } from './helpers.mjs';

const refused = (r) => { assert.equal(r.ok, false); assert.ok(typeof r.reason === 'string' && r.reason.length > 5); };
const ids = (list) => list.map((x) => x.id);
const week = (s) => { if (s.pendingEvent) sim.resolveEvent(s, 1); if (sim.lineupIssues(s).length) sim.autoLineup(s); const r = sim.quickSim(s); assert.equal(r.ok, true, r.reason); return r.report; };
const avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const text = (t) => assert.ok(typeof t === 'string' && t.length > 3 && !/undefined|NaN|\[object|null/.test(t), t);

test('v1.2: campos novos e consultas no formato do contrato', () => {
  const s = start('formato');
  assert.deepEqual(sim.TACTICS, { style: ['possession', 'balanced', 'counter', 'direct'], pressing: ['low', 'mid', 'high'], line: ['deep', 'normal', 'high'], tempo: ['slow', 'normal', 'fast'] });
  assert.deepEqual(ids(sim.ROLES), ['key', 'starter', 'rotation', 'backup', 'prospect']);
  assert.equal(sim.TRAITS.length, 10);
  for (const x of [...sim.ROLES, ...sim.TRAITS]) { text(x.name); text(x.desc); }
  assert.deepEqual(sim.INTENSITIES, ['light', 'normal', 'hard']);
  assert.deepEqual(sim.playerById(s, s.squad[0].id).traits, ['leader'], 'Paredão é líder');
  assert.deepEqual(s.lineup.tactics, { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' });
  assert.ok(sim.playerById(s, s.lineup.captainId).traits.includes('leader'));
  assert.equal(s.training.intensity, 'normal');
  assert.deepEqual(s.talks, { used: 0, max: 3 });
  assert.deepEqual(s.offers, []);
  for (let i = 0; i < 5; i++) week(s);
  const frozen = clone(s);
  const c = sim.chemistry(s);
  assert.deepEqual(Object.keys(c.lines), ['def', 'mid', 'att']);
  assert.ok(c.links.length >= 14 && c.links.every((l) => s.lineup.starters.includes(l.a) && sim.bond(s, l.a, l.b) === l.value));
  text(c.text);
  for (const p of s.squad) {
    const m = sim.playerMood(s, p.id);
    assert.equal(m.morale, p.morale);
    text(m.label);
    for (const r of m.reasons) { text(r.text); assert.ok(Number.isInteger(r.delta) && r.delta); }
    assert.ok(m.wants === null || m.wants.length > 5);
    const f = sim.playerFitness(s, p.id);
    assert.ok(['baixo', 'médio', 'alto'].includes(f.risk));
    text(f.text);
    const so = sim.playerSocial(s, p.id);
    assert.ok(so.friends.length <= 3 && so.rifts.length <= 3);
    const k = sim.contractInfo(s, p.id);
    assert.ok(k.demand.wage >= 20 && k.demand.seasons >= 1 && typeof k.willing === 'boolean');
    text(k.text);
    for (const o of sim.talkOptions(s, p.id)) { text(o.label); text(o.hint); }
  }
  for (const r of sim.squadReport(s)) { assert.ok(['info', 'warn', 'bad'].includes(r.severity)); text(r.text); }
  const scout = sim.scoutReport(s);
  assert.equal(scout.opponent.id, sim.nextFixture(s).opponent.id);
  assert.ok(sim.COACH_PROFILES.some((x) => x.id === scout.coach.profile));
  [...scout.strengths, ...scout.weaknesses, scout.keyPlayer.name, scout.keyPlayer.text, scout.suggestion.text].forEach(text);
  assert.ok(scout.strengths.length && scout.weaknesses.length && sim.MENTALITIES.includes(scout.suggestion.mentality));
  assert.deepEqual(sim.scoutReport(s), scout, 'o relatório não muda ao reabrir');
  const t = sim.tacticsInfo(s);
  for (const k of Object.keys(sim.TACTICS)) { assert.deepEqual(ids(t.options[k]), sim.TACTICS[k]); t.options[k].forEach((o) => { text(o.label); text(o.desc); }); }
  assert.ok(t.fit.score >= 0 && t.fit.score <= 100);
  text(t.load.text);
  const o = sim.objectives(s);
  assert.ok(['acima', 'na meta', 'abaixo'].includes(o.status) && o.target === s.board.objective.target);
  text(o.text2);
  assert.equal(sim.difficulty(s).level, 'normal');
  assert.equal(sim.teamTalkOptions(s, 'pre').length, 4);
  assert.deepEqual(sim.teamTalkOptions(s, 'half'), []);
  assert.deepEqual(s, frozen, 'consulta não altera o estado');
  for (const f of ['playerMood', 'playerFitness', 'playerSocial', 'contractInfo']) assert.equal(sim[f](s, 'zzz'), null);
  assert.deepEqual(sim.talkOptions(s, 'zzz'), []);
});

test('v1.2: comandos recusam entrada errada', () => {
  const s = start('recusa');
  const p = s.squad[3].id;
  for (const bad of [null, {}, { style: 'x' }, { pressing: 5 }]) refused(sim.setTactics(s, bad));
  refused(sim.setCaptain(s, 'zzz'));
  refused(sim.setTrainingIntensity(s, 'insano'));
  refused(sim.setPlayerRole(s, p, 'rei'));
  refused(sim.setPlayerRole(s, 'zzz', 'key'));
  refused(sim.talkToPlayer(s, p, 'x'));
  refused(sim.talkToPlayer(s, 'zzz', 'praise'));
  refused(sim.teamTalk(s, 'x'));
  refused(sim.teamTalk(s, 'scold'));
  refused(sim.renewContract(s, 'zzz'));
  refused(sim.respondOffer(s, 'zzz', true));
  sim.playerById(s, p).contract.seasons = 3;
  refused(sim.renewContract(s, p));
  assert.equal(sim.setTactics(s, { pressing: 'high' }).ok, true);
  assert.deepEqual(s.lineup.tactics, { style: 'balanced', pressing: 'high', line: 'normal', tempo: 'normal' });
  checkState(s);
});

test('entrosamento sobe com repetição, cai com rodízio e contratação chega sem ele', () => {
  const s = start('laco');
  const before = sim.chemistry(s).overall;
  const eleven = s.lineup.starters.slice();
  for (let i = 0; i < 10; i++) {
    for (const p of s.squad) Object.assign(p, { energy: 100, injuredWeeks: 0, suspended: 0 });
    s.lineup.starters = eleven.slice();
    week(s);
  }
  s.lineup.starters = eleven.slice();
  const grown = sim.chemistry(s).overall;
  assert.ok(grown > before + 12, `${before} → ${grown}`);
  assert.ok(grown > avg(s.squad.filter((p) => !eleven.includes(p.id)).map((p) => sim.bond(s, p.id, eleven[5]))) + 8);
  // Sem jogar juntos, a dupla esfria.
  const [a, b] = [eleven[5], eleven[6]];
  s.bonds[Object.keys(s.bonds).find((k) => k.includes(`${a}|`) && k.endsWith(`|${b}`)) ?? `${b}|${a}`] = 80;
  const top = sim.bond(s, a, b);
  sim.playerById(s, a).injuredWeeks = 6;
  for (let i = 0; i < 3; i++) week(s);
  assert.ok(sim.bond(s, a, b) < top);
  s.club.money = 1e7;
  const { player } = sim.buyPlayer(s, s.market.listings[0].id);
  assert.ok(s.squad.every((p) => p === player || sim.bond(s, p.id, player.id) <= LIFE.bondNew));      // abaixo do neutro (40): chega sem entrosamento
  // Entrosamento vale força.
  const strong = clone(s);
  for (const k of Object.keys(strong.bonds)) strong.bonds[k] = 95;
  for (const k of Object.keys(s.bonds)) s.bonds[k] = 10;
  assert.ok(sim.teamStrength(strong, 'club').ovr === undefined || lineup(strong) >= lineup(s) + 3);
});
const lineup = (s) => { sim.startMatch(s); return sim.teamStrength(s, 'club').ovr; };

test('cansaço: cai dentro da partida, pesa no fim, e a troca devolve fôlego', () => {
  const spent = (tactics) => {
    const s = start('folego');
    sim.setTactics(s, tactics);
    sim.startMatch(s);
    const out = s.match.onPitch[8];
    while (sim.stepMatch(s)?.type !== 'halftime');
    const half = sim.playerById(s, out).energy;
    while (sim.stepMatch(s));
    return { first: 100 - half, second: half - sim.playerById(s, out).energy, s };
  };
  const calm = spent({ pressing: 'low', tempo: 'slow' });
  const wild = spent({ pressing: 'high', tempo: 'fast' });
  assert.ok(wild.first + wild.second > calm.first + calm.second + 6);
  assert.ok(calm.second > calm.first, 'os últimos 30 minutos cansam mais');
  const s = start('troca');
  for (const p of s.squad) p.energy = 100;
  for (const id of s.lineup.starters) sim.playerById(s, id).energy = 62;
  sim.startMatch(s);
  const kick = sim.teamStrength(s, 'club');
  let e;
  do e = sim.stepMatch(s); while (e.minute < 65);
  const late = sim.teamStrength(s, 'club');
  assert.ok(late.ovr < kick.ovr, `${kick.ovr} → ${late.ovr}`);
  const mids = s.match.onPitch.filter((id) => sim.playerById(s, id).pos === 'MID');
  const bench = s.match.bench.filter((id) => sim.playerById(s, id).pos === 'MID');
  const swaps = Math.min(2, mids.length, bench.length);
  assert.ok(swaps > 0);
  for (let i = 0; i < swaps; i++) sim.playerById(s, bench[i]).ovr = sim.playerById(s, mids[i]).ovr;
  for (let i = 0; i < swaps; i++) assert.equal(sim.substitute(s, mids[i], bench[i]).ok, true);
  assert.ok(sim.teamStrength(s, 'club').mid > late.mid, 'gente descansada levanta o setor');
  // Fora da semana: quem não joga perde ritmo, quem joga ganha minutos.
  while (sim.stepMatch(s));
  sim.finishMatch(s);
  assert.ok(s.squad.some((p) => p.minutes === 90) && s.squad.some((p) => p.minutes === 0 && p.sharpness < 70));
  assert.equal(s.squad.reduce((n, p) => n + p.minutes, 0) > 11 * 80, true);
});

test('amigo vai mais longe que desafeto, e a dupla separada esfria mais quanto mais alto estava', () => {
  assert.equal(bondCeiling(3), 100);
  assert.ok(bondCeiling(0) < 100 && bondCeiling(-3) < bondCeiling(0) - 20);
  const s = start('teto');
  for (const [i, p] of s.squad.entries()) for (const q of s.squad.slice(i + 1)) s.bonds[bondKey(p.id, q.id)] = i % 2 ? 90 : 60;
  const before = clone(s.bonds);
  growBonds(s, () => 0, () => false);
  const lost = (from) => avg(Object.keys(before).filter((k) => before[k] === from).map((k) => from - s.bonds[k]));
  assert.ok(lost(90) > lost(60) + 1 && lost(60) > 0.5);
  assert.match(sim.chemistry(s).text, /(soma|tira) \d+ pontos? (à|da) força do time/);
});

test('semana de descanso devolve energia e tira ritmo de jogo', () => {
  const run = (focus) => { const s = start('folga'); sim.setTrainingFocus(s, focus); for (let i = 0; i < 6; i++) week(s); return { e: avg(s.squad.map((p) => p.energy)), r: avg(s.squad.map((p) => p.sharpness)) }; };
  const [rest, normal] = [run('rest'), run('balanced')];
  assert.ok(rest.e > normal.e + 3 && rest.r < normal.r - 10, JSON.stringify([rest, normal]));
});

test('treino: forte evolui e cansa, leve poupa', () => {
  const run = (intensity) => {
    let [ovr, energy, hurt] = [0, 0, 0];
    for (let i = 0; i < 10; i++) {
      const s = start(`treino${i}`);
      sim.setTrainingIntensity(s, intensity);
      for (let k = 0; k < 12; k++) { sim.autoLineup(s); week(s); hurt += s.squad.filter((p) => p.injuredWeeks > 0).length; }
      ovr += avg(s.squad.map((p) => p.ovr + p.dev)); energy += avg(s.squad.map((p) => p.energy));
    }
    return { ovr, energy, hurt };
  };
  const [light, hard] = [run('light'), run('hard')];
  assert.ok(hard.ovr > light.ovr && hard.energy < light.energy && hard.hurt > light.hurt, JSON.stringify([light, hard]));
});

test('suspensão por três amarelos e por vermelho', () => {
  let third = 0;
  let red = 0;
  for (let i = 0; i < 200 && (third < 3 || red < 2); i++) {
    const s = start(`cartao${i}`);
    for (const p of s.squad) p.yellows = 2;
    sim.startMatch(s);
    while (sim.stepMatch(s));
    const cards = sim.matchCards(s);      // a briga dá mais de um cartão no mesmo lance
    sim.finishMatch(s);
    for (const p of s.squad) {
      const mine = cards.filter((x) => x.playerId === p.id).map((x) => x.color);
      if (mine.includes('red')) { red += 1; assert.ok(p.suspended >= 1 || sim.suspensionInfo(s, p.id).waiting > 0); } else if (mine.includes('yellow')) { third += 1; assert.equal(p.suspended, 1); assert.equal(p.yellows, 0); } else assert.equal(p.suspended, 0);
      if (!p.suspended) continue;
      assert.ok(!sim.availablePlayers(s).includes(p));
      refused(sim.setStarter(s, 0, p.id));
      if (s.lineup.starters.includes(p.id)) assert.ok(sim.lineupIssues(s).some((x) => x === `Titular suspenso: ${p.nick}`));
    }
    const out = s.squad.filter((p) => p.suspended === 1);
    sim.autoLineup(s);
    assert.deepEqual(sim.lineupIssues(s), []);
    assert.ok(out.every((p) => !s.lineup.starters.includes(p.id)));
    if (out.length) { week(s); assert.ok(out.every((p) => p.suspended === 0), 'cumpriu'); }
    checkState(s);
  }
  assert.ok(third >= 3 && red >= 2);
});

test('exausto vira aviso só quando há reserva, e o auxiliar resolve', () => {
  const s = start('exausto');
  const p = sim.playerById(s, s.lineup.starters[2]);
  p.energy = 5;
  assert.ok(sim.lineupIssues(s).some((x) => /exausto/.test(x)));
  sim.autoLineup(s);
  assert.ok(!s.lineup.starters.includes(p.id));
  for (const q of s.squad) q.energy = 3;
  sim.autoLineup(s);
  assert.deepEqual(sim.lineupIssues(s), [], 'com todos mortos, joga assim mesmo');
  assert.equal(sim.quickSim(s).ok, true);
});

test('contrato: renova, e sem renovar sai de graça', () => {
  const s = start('contrato');
  const [stay, go] = [s.squad[2], s.squad[4]];
  for (const p of s.squad) p.contract.seasons = 2;
  stay.contract.seasons = go.contract.seasons = 1;
  stay.morale = 70;
  const { demand, willing } = sim.contractInfo(s, stay.id);
  assert.equal(willing, true);
  const r = sim.renewContract(s, stay.id);
  assert.deepEqual(r, { ok: true, wage: demand.wage, seasons: demand.seasons });
  assert.equal(stay.wage, demand.wage);
  assert.ok(sim.squadReport(s).some((x) => /Contrato no fim|contrato no fim/.test(x.text)));
  playSeason(s);
  const { lines } = sim.startNextSeason(s);
  assert.equal(sim.playerById(s, go.id), null);
  assert.ok(lines.some((l) => l.includes(go.nick) && /graça/.test(l)));
  assert.equal(stay.contract.seasons, demand.seasons - 1);
  checkState(s);
  // Todo mundo indo embora de uma vez não trava o jogo.
  for (const p of s.squad) p.contract.seasons = 1;
  playSeason(s);
  sim.startNextSeason(s);
  assert.ok(s.squad.length >= 16);
  assert.deepEqual(sim.lineupIssues(s), []);
  checkState(s);
});

test('contrato: moral, personalidade e divisão mexem na pedida', () => {
  const s = start('pedida');
  const p = s.squad[2];
  p.contract.seasons = 2;
  p.traits = [];
  p.wage = 20;
  const ask = (morale, traits, division = 0) => { Object.assign(p, { morale, traits }); s.season.division = division; const { demand } = sim.contractInfo(s, p.id); s.season.division = 0; return demand.wage; };
  assert.ok(ask(35, []) > ask(80, []));
  assert.ok(ask(60, ['ambitious']) > ask(60, []) && ask(60, []) > ask(60, ['loyal']));
  assert.ok(ask(60, [], 3) > 2 * ask(60, [], 0));
  p.morale = 10;
  assert.equal(sim.contractInfo(s, p.id).willing, false);
  refused(sim.renewContract(s, p.id));
});

test('propostas: aparecem, aceitar vende, recusar chateia o ambicioso, prazo vence', () => {
  let seen = 0;
  for (let i = 0; i < 60 && seen < 8; i++) {
    const s = start(`oferta${i}`);
    while (!s.season.over && !s.offers.length) week(s);
    if (!s.offers.length) continue;
    seen += 1;
    const o = s.offers[0];
    const p = sim.playerById(s, o.playerId);
    assert.ok(sim.teamById(s, o.fromTeamId).name === o.fromName && o.price > 0 && o.expiresRound >= s.season.round);
    checkState(s);
    const yes = clone(s);
    const cash = yes.club.money;
    assert.deepEqual({ ...sim.respondOffer(yes, o.id, true), text: 0 }, { ok: true, price: o.price, text: 0 });
    assert.equal(yes.club.money, cash + o.price);
    assert.equal(sim.playerById(yes, p.id), null);
    assert.ok(!yes.lineup.starters.includes(p.id) && yes.lineup.starters.length === 11);
    refused(sim.respondOffer(yes, o.id, true));
    week(yes);
    checkState(yes);
    const no = clone(s);
    const q = sim.playerById(no, p.id);
    q.traits = ['ambitious'];
    const { morale } = q;
    assert.equal(sim.respondOffer(no, o.id, false).ok, true);
    assert.ok(q.morale < morale && no.offers.length === 0);
    assert.ok(sim.playerMood(no, q.id).reasons.some((r) => /proposta/.test(r.text)));
    for (let k = 0; k < 4 && !s.season.over; k++) week(s);
    assert.ok(!s.offers.some((x) => x.id === o.id), 'venceu');
  }
  assert.ok(seen >= 8);
});

test('conversa: três por semana, uma por jogador, efeito conforme a personalidade', () => {
  const s = start('papo');
  const [a, b, c, d] = s.squad;
  a.traits = ['professional'];
  b.traits = ['hothead'];
  const [ma, mb] = [a.morale, b.morale];
  assert.equal(sim.talkToPlayer(s, a.id, 'demand').ok, true);
  assert.equal(sim.talkToPlayer(s, b.id, 'demand').ok, true);
  assert.ok(a.morale >= ma && b.morale < mb, 'a mesma cobrança levanta um e derruba o outro');
  refused(sim.talkToPlayer(s, a.id, 'praise'));
  const r = sim.talkToPlayer(s, c.id, 'praise');
  text(r.text);
  assert.ok(r.effects.length);
  refused(sim.talkToPlayer(s, d.id, 'praise'));
  assert.deepEqual(sim.talkOptions(s, d.id), []);
  week(s);
  assert.equal(s.talks.used, 0);
  assert.ok(sim.talkOptions(s, d.id).length);
});

test('promessa quebrada e promessa cumprida', () => {
  const s = start('promessa');
  const p = s.squad.find((x) => !s.lineup.starters.includes(x.id) && x.pos !== 'GK');
  p.share = 0;
  assert.equal(sim.talkToPlayer(s, p.id, 'promise').ok, true);
  const keep = clone(s);
  const lineup = s.lineup.starters.slice();
  for (let i = 0; i < 5; i++) {
    p.injuredWeeks = 0; p.energy = 1;         // nunca entra
    for (const id of lineup) Object.assign(sim.playerById(s, id), { energy: 100, injuredWeeks: 0, suspended: 0 });
    s.lineup.starters = lineup.slice();
    week(s);
  }
  assert.equal(p.promise, undefined);
  assert.ok(sim.playerMood(s, p.id).reasons.some((r) => /prometeu/.test(r.text) && r.delta < 0));
  const q = sim.playerById(keep, p.id);
  for (let i = 0; i < 3; i++) {
    q.energy = 100; q.injuredWeeks = 0; q.suspended = 0;
    sim.autoLineup(keep);
    const slot = sim.slotPositions(keep.lineup.formation).indexOf(q.pos);
    if (!keep.lineup.starters.includes(q.id)) sim.setStarter(keep, slot, q.id);
    week(keep);
  }
  assert.equal(q.promise, undefined);
  assert.ok(q.memos.some((m) => /cumpriu/.test(m.text)));
});

test('vestiário: capitão, papel, amigo vendido e motivos', () => {
  const s = start('vestiario');
  const cap = sim.playerById(s, s.lineup.captainId);
  const kid = s.squad.find((p) => p.age < 20 && p.pos !== 'GK');
  const m = cap.morale;
  const r = sim.setCaptain(s, kid.id);
  assert.equal(r.ok, true);
  assert.ok(cap.morale < m && sim.playerMood(s, cap.id).reasons.some((x) => /braçadeira/.test(x.text)));
  const star = s.squad.find((p) => p.role === 'key');
  const before = star.morale;
  sim.setPlayerRole(s, star.id, 'backup');
  assert.ok(star.morale < before);
  assert.ok(sim.playerMood(s, star.id).reasons.some((x) => /papel maior/.test(x.text)));
  // Vender o amigo dói.
  const [p, q] = [s.squad[2], s.squad[6]];
  for (const x of s.squad) if (x !== p) s.bonds[Object.keys(s.bonds)[0] ?? 'p0|p0'] ??= 40;
  p.traits = q.traits = ['professional'];
  const key = [p.id, q.id].sort((x, y) => x.slice(1) - y.slice(1)).join('|');
  s.bonds[key] = 100;
  assert.ok(relation(s, p, q) >= 70);
  assert.ok(sim.playerSocial(s, p.id).friends.some((f) => f.id === q.id));
  const was = p.morale;
  sim.sellPlayer(s, q.id);
  assert.ok(p.morale < was && sim.playerMood(s, p.id).reasons.some((x) => x.text.includes(q.nick)));
  sim.sellPlayer(s, kid.id);
  assert.ok(sim.playerById(s, s.lineup.captainId), 'sempre há capitão');
  checkState({ ...s, bonds: Object.fromEntries(Object.entries(s.bonds).filter(([k]) => k !== 'p0|p0')) });
});

test('preleção: uma por momento, antes ou depois de abrir a partida', () => {
  const s = start('fala');
  assert.equal(sim.teamTalk(s, 'fire').ok, true);
  refused(sim.teamTalk(s, 'calm'));
  assert.deepEqual(sim.teamTalkOptions(s, 'pre'), []);
  sim.startMatch(s);
  assert.deepEqual(s.match.teamTalk, { pre: true, half: false });
  refused(sim.teamTalk(s, 'calm'));
  refused(sim.teamTalk(s, 'scold'));
  while (sim.stepMatch(s).type !== 'halftime');
  assert.equal(sim.teamTalkOptions(s, 'half').length, 4);
  const saved = clone(s);
  const r = sim.teamTalk(s, 'focus');
  assert.equal(r.ok, true);
  text(r.text);
  refused(sim.teamTalk(s, 'praise'));
  assert.equal(s.match.teamTalk.half, true);
  assert.notDeepEqual(saved.match.sim.boost, s.match.sim.boost);
  sim.stepMatch(s);
  assert.deepEqual(sim.teamTalkOptions(s, 'half'), []);
  while (sim.stepMatch(s));
  sim.finishMatch(s);
  assert.equal(sim.teamTalkOptions(s, 'pre').length, 4);
  const late = start('fala2');
  sim.startMatch(late);
  assert.equal(sim.teamTalkOptions(late, 'pre').length, 4);
  assert.equal(sim.teamTalk(late, 'respect').ok, true);
  // Fala errada tem custo: elogiar quem está perdendo.
  const bad = start('fala3');
  sim.startMatch(bad);
  while (sim.stepMatch(bad).type !== 'halftime');
  bad.match.score = bad.match.isHome ? [0, 3] : [3, 0];
  const strong = clone(bad);
  sim.teamTalk(bad, 'praise');
  sim.teamTalk(strong, 'encourage');
  const sum = (x) => Object.values(x.match.sim.boost).reduce((a, b) => a + b, 0);
  assert.ok(sum(bad) < 0 && sum(strong) > 0);
});

test('tática: casamento, contrapartida e nenhuma escolha dominante', () => {
  const t = (style, pressing = 'mid', line = 'normal', tempo = 'normal') => ({ style, pressing, line, tempo });
  assert.ok(tacticEdge(t('counter'), t('balanced', 'mid', 'high')).atk > tacticEdge(t('counter'), t('balanced', 'mid', 'deep')).atk + 1);
  assert.ok(tacticEdge(t('direct'), t('balanced', 'high')).mid > tacticEdge(t('possession'), t('balanced', 'high')).mid - 1);
  const press = t('balanced', 'high');
  assert.ok(tacticEdge(press, t('balanced'), 8).mid > tacticEdge(press, t('balanced'), -8).mid + 1);
  // Faixa estreita de propósito: com 0,82, "pressão baixa e cadenciado" sempre valia tanto quanto ler o olheiro.
  assert.ok(tacticLoad(press) > 1.08 && tacticLoad(t('balanced', 'low', 'normal', 'slow')) < 0.95);
  const V = (e) => (e.atk + e.def + 0.63 * e.mid) / 2.63;
  const all = allTactics();
  const pay = (a, b) => V(tacticEdge(a, b)) - V(tacticEdge(b, a));
  for (const a of all) {
    const list = all.map((b) => pay(a, b));
    assert.ok(Math.abs(avg(list)) < 1, 'na média, ninguém domina');
    if (a.style !== 'balanced') assert.ok(Math.min(...list) < -0.05, 'toda escolha tem quem a puna');
  }
});

test('adversário muda de postura e a narração conta', () => {
  const seen = new Set();
  let told = 0;
  for (let i = 0; i < 80; i++) {
    const s = start(`banco${i}`);
    for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = i % 2 ? 55 : 18;
    sim.startMatch(s);
    const opp = sim.nextFixture(s).opponent;
    let e;
    while ((e = sim.stepMatch(s))) {
      seen.add(s.match.opp.mentality);
      if (e.opp) { told += 1; assert.ok(e.text.includes(opp.name) || /técnico|banco/i.test(e.text)); }
    }
    assert.ok(s.match.opp.changes >= 0 && s.match.events.length <= 26);
  }
  assert.equal(seen.size, 3);
  assert.ok(told > 40, `${told}`);
});

test('diretoria: meta coerente, cobrança no fim e efeito no patrocínio', () => {
  const s = start('meta');
  const low = clone(s);
  low.board.confidence = 0;
  s.board.confidence = 100;
  // Contrato assinado não muda; o que sente a confiança é o valor das propostas novas.
  assert.ok(slotValue(s, 'master', 'local') > slotValue(low, 'master', 'local') * 1.25);
  assert.equal(sim.weeklyForecast(s).income.sponsor, sim.weeklyForecast(low).income.sponsor);
  const run = (power) => {
    const x = start('meta2');
    while (!x.season.over) { for (const t of x.teams) if (!t.isPlayer) t.atk = t.mid = t.def = power; week(x); }
    return x;
  };
  const [good, bad] = [run(1), run(97)];
  assert.ok(good.board.confidence > bad.board.confidence + 30);
  assert.ok(good.season.summary.lines.some((l) => /Meta cumprida/.test(l)) && bad.season.summary.lines.some((l) => /Meta perdida/.test(l)));
  sim.startNextSeason(good);
  assert.match(good.board.objective.text, /rebaixamento|entre os/);
});

test('rivais reagem quando você dispara', () => {
  const s = start('ponta');
  while (s.season.round < 9) { for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = 5; week(s); }
  assert.ok(s.news.some((n) => /rivais reagiram/.test(n.text)));
});

test('determinismo com todos os comandos novos', () => {
  const run = () => {
    const s = start('igual');
    for (let i = 0; i < 20; i++) {
      if (s.season.over) sim.startNextSeason(s);
      sim.autoLineup(s);
      const scout = sim.scoutReport(s);
      sim.setTactics(s, scout.suggestion.tactics);
      sim.teamTalk(s, ['fire', 'calm', 'respect', 'believe'][i % 4]);
      for (const p of s.squad.slice(0, 5)) { const o = sim.talkOptions(s, p.id); if (o.length) sim.talkToPlayer(s, p.id, o[i % o.length].id); }
      week(s);
    }
    return s;
  };
  assert.deepEqual(run(), run());
});

test('migrate: saves reais das versões anteriores carregam e seguem', () => {
  const saves = JSON.parse(fs.readFileSync(new URL('./saves/antigos.json', import.meta.url)));
  assert.ok(saves.length >= 12 && saves.some((x) => x.live));
  for (const { from, live, state } of saves) {
    let s = sim.migrate(clone(state));
    assert.deepEqual(sim.migrate(clone(s)), s, 'migrar de novo não muda nada');
    assert.equal(s.club.money, state.club.money);
    assert.deepEqual(s.squad.map((p) => [p.id, p.ovr, p.wage]), state.squad.map((p) => [p.id, p.ovr, p.wage]));
    assert.ok(s.squad.every((p) => p.traits && p.role && p.contract.seasons >= 1), from);
    const known = s.squad.find((p) => p.nick === 'Sargento');
    if (known) assert.deepEqual(known.traits, ['leader', 'professional']);
    for (const t of s.teams) assert.ok(t.isPlayer || (t.coach.name && t.style.style));
    checkState(s);
    sim.squadReport(s); sim.scoutReport(s); sim.chemistry(s); sim.objectives(s);
    if (live) {
      assert.ok(s.match && s.match.opp && s.match.teamTalk);
      while (sim.stepMatch(s));
      assert.equal(sim.finishMatch(s).ok, true);
      checkState(s);
    }
    playSeason(s);
    sim.startNextSeason(s);
    checkState(s);
    s = clone(s);
    week(s);
    checkState(s);
  }
  const fresh = start('novo');
  assert.deepEqual(sim.migrate(clone(fresh)), fresh, 'jogo novo já nasce completo');
});
