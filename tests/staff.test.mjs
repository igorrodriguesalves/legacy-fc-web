// Gente do clube (js/sim/staff.js): quem é quem, sempre igual para a mesma semente, sem tocar no sorteio nem nas contas do jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { initStaff, STAFF_VERSION } from '../js/sim/staff.js';
import { ROLES, WOMEN, MEN_YOUNG, NICKS, SKINS, HAIRS, GREY, WHITE, CUTS, ALERT_OWNERS } from '../js/sim/staff-data.js';
import { BR, COACH_FIRST, STARTING_SQUAD } from '../js/sim/names.js';
import { clone, start } from './helpers.mjs';

const STYLES = ['bald', 'buzz', 'short', 'quiff', 'afro', 'long', 'mohawk', 'bun', 'braids', 'dreads', 'curly', 'side', 'receding', 'cap'];   // os cortes do 3D
const seeds = Array.from({ length: 60 }, (_, i) => `gente-${i}`);

test('jogo novo nasce com os dez cargos, e o estado segue JSON puro', () => {
  const state = start('a');
  assert.equal(state.staff.v, STAFF_VERSION);
  assert.deepEqual(Object.keys(state.staff.people), sim.STAFF_ROLES);
  assert.deepEqual(clone(state.staff), state.staff);
  const { people, text } = sim.staffInfo(state);
  assert.equal(people.length, 10);
  assert.match(text, /^10 pessoas/);
  for (const p of people) {
    assert.ok(p.name.includes(' ') && p.nick && p.roleLabel && p.bio && p.way && p.by.startsWith(p.nick), p.role);
    assert.ok(Number.isInteger(p.age) && p.age >= 25 && p.age <= 80, `${p.role} com ${p.age} anos`);
    assert.ok(SKINS.includes(p.look.skin) && [...HAIRS, GREY, WHITE].includes(p.look.hair) && STYLES.includes(p.look.style), `${p.role}: aparência fora da paleta do 3D`);
    assert.ok(Number.isInteger(p.look.beard) && p.look.beard >= 0 && p.look.beard <= 4);
    assert.equal(p.look.key, `gente:${p.role}:${p.name}`);
    if (p.female) assert.equal(p.look.beard, 0);
  }
});

test('o auxiliar é o Seu Nivaldo do tutorial, em todo jogo', () => {
  for (const seed of seeds.slice(0, 8)) {
    const a = sim.staffFor(start(seed), 'advice');
    assert.equal(a.name, 'Nivaldo Bigode');
    assert.equal(a.nick, 'Seu Nivaldo');
    assert.equal(a.by, 'Seu Nivaldo, auxiliar técnico');
    assert.deepEqual([a.look.style, a.look.beard, a.look.cap, a.look.prop], ['cap', 4, true, 'whistle']);
  }
});

test('mesma semente, mesma gente; outra semente, outra gente', () => {
  const a = sim.staffInfo(start('x')).people, b = sim.staffInfo(start('x')).people, c = sim.staffInfo(start('y')).people;
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((p) => p.name), c.map((p) => p.name));
});

test('não consome o sorteio do jogo e não muda nada fora de state.staff', () => {
  const state = start('z'), before = clone(state);
  delete state.staff;
  initStaff(state);
  assert.deepEqual(state, before, 'refazer a gente do clube devolve o mesmo estado, com o mesmo rng');
  initStaff(state); initStaff(state);
  assert.deepEqual(state, before, 'chamar de novo não mexe em quem já existe');
});

test('save antigo ganha a gente pelo migrate; jogo novo passa pelo migrate sem mudar', () => {
  const fresh = start('m'), copy = clone(fresh);
  sim.migrate(copy);
  assert.deepEqual(copy, fresh);
  const old = clone(fresh); delete old.staff;
  assert.deepEqual(sim.staffInfo(old).people, []);
  assert.equal(sim.staffFor(old, 'injury'), null);
  sim.migrate(old);
  assert.deepEqual(old.staff, fresh.staff);
});

test('ninguém muda de nome quando a lista ganha um cargo: só entra quem falta', () => {
  const state = start('k'), names = clone(state.staff.people);
  delete state.staff.people.scout; delete state.staff.people.press;
  initStaff(state);
  for (const id of Object.keys(names)) if (id !== 'scout' && id !== 'press') assert.deepEqual(state.staff.people[id], names[id]);
  assert.ok(state.staff.people.scout && state.staff.people.press);
});

test('cada assunto tem dono; assunto desconhecido é do auxiliar', () => {
  const state = start('t'), who = (topic) => sim.staffFor(state, topic).role;
  assert.deepEqual(['injury', 'energy', 'opponent', 'market', 'locker', 'press', 'academy', 'board', 'father', 'recovery', 'lineup'].map(who),
    ['doctor', 'fitness', 'scout', 'scout', 'kitman', 'press', 'youth', 'chair', 'gate', 'masseur', 'assistant']);
  assert.equal(who('qualquer coisa'), 'assistant');
  assert.equal(who(undefined), 'assistant');
  for (const id of sim.STAFF_ROLES) { assert.equal(who(id), id); assert.equal(sim.staffMember(state, `gente:${id}`).role, id); }
  const topics = ROLES.flatMap((r) => r.topics);
  assert.equal(new Set(topics).size, topics.length, 'assunto com dois donos');
});

test('o recado do auxiliar vai para quem entende do assunto', () => {
  const state = start('r'), who = (text) => sim.staffForAlert(state, { text }).role;
  assert.equal(who('Rojão está lesionado e segue na escalação.'), 'doctor');
  assert.equal(who('Pantufa, Cadeado e Alfaiate no limite físico. Hora de rodar o elenco.'), 'fitness');
  assert.equal(who('Sargento está revoltado. Converse antes que contamine o grupo.'), 'kitman');
  assert.equal(who('Panelinha: Fuzuê, Pagode e Espoleta fecharam entre si, e Sargento está de cara fechada.'), 'kitman');
  assert.equal(who('Contrato no fim: Coruja. Sem renovar, sai de graça.'), 'chair');
  assert.equal(who('O time está sem capitão.'), 'assistant');
  assert.equal(who('Rojão está suspenso e segue na escalação.'), 'assistant');
  assert.equal(sim.staffForAlert(state, 'Você prometeu chance a Biscoito: 2 rodadas para cumprir.').role, 'assistant');
  for (const [, id] of ALERT_OWNERS) assert.ok(sim.STAFF_ROLES.includes(id));
  // os avisos de verdade de um jogo novo têm dono
  for (const alert of sim.squadReport(state)) assert.ok(sim.staffForAlert(state, alert).nick);
});

test('a idade anda com as temporadas, sem gancho na virada', () => {
  const state = start('i'), before = Object.fromEntries(sim.staffInfo(state).people.map((p) => [p.role, p.age]));
  state.season.number += 3;
  for (const p of sim.staffInfo(state).people) assert.equal(p.age, before[p.role] + 3);
});

test('o roupeiro é o das lembranças do pai', () => {
  const state = start('l'), told = state.legacy?.people?.roupeiro;
  if (told) assert.equal(sim.staffFor(state, 'locker').nick, `Seu ${told}`);
  state.legacy = { ...(state.legacy || {}), people: { ...(state.legacy?.people || {}), roupeiro: 'Dedal' } };
  assert.equal(sim.staffFor(state, 'locker').nick, 'Seu Dedal');
  assert.equal(sim.staffFor(state, 'locker').by, 'Seu Dedal, roupeiro');
});

test('há mulheres e homens, e a variedade aparece em poucas sementes', () => {
  const all = seeds.flatMap((s) => sim.staffInfo(start(s)).people), women = all.filter((p) => p.female);
  assert.ok(women.length > all.length * 0.15 && women.length < all.length * 0.5, `${women.length} mulheres em ${all.length}`);
  for (const role of ['fitness', 'doctor', 'youth', 'chair', 'press', 'scout', 'masseur']) { const L = all.filter((p) => p.role === role); assert.ok(L.some((p) => p.female) && L.some((p) => !p.female), role); }
  assert.ok(new Set(all.map((p) => p.look.skin)).size === SKINS.length);
  assert.ok(new Set(all.map((p) => p.look.style)).size >= 9);
  for (const p of women) assert.ok([...CUTS.woman.dark, ...CUTS.woman.light, ...CUTS.womanOld].includes(p.look.style), `${p.name}: ${p.look.style}`);
  for (const s of seeds) { const L = sim.staffInfo(start(s)).people, firsts = L.map((p) => p.name.split(' ')[0]); assert.equal(new Set(firsts).size, firsts.length, `prenome repetido em ${s}`); }
});

test('nomes no padrão do jogo: listas brasileiras, sem xará no elenco e sem formar gente conhecida', () => {
  const firsts = [...WOMEN.old, ...WOMEN.young];
  assert.equal(new Set(firsts).size, firsts.length);
  for (const n of MEN_YOUNG) assert.ok(BR.first.includes(n), `${n} fora de BR.first`);
  for (const n of COACH_FIRST) assert.ok(BR.first.includes(n));
  const nicks = Object.values(NICKS).flat(), taken = new Set([...BR.nick, ...STARTING_SQUAD.map((p) => p.nick)]);
  for (const n of nicks) assert.ok(!taken.has(n), `apelido ${n} também é de jogador`);
  // gente de verdade que prenome de mulher + sobrenome da lista não pode formar
  const blocked = new Set(['Simone Bittencourt', 'Solange Frazão', 'Marlene Dietrich', 'Rafaela Zanella']);
  for (const f of firsts) for (const l of BR.last) assert.ok(!blocked.has(`${f} ${l}`), `${f} ${l}`);
  for (const n of ['Simone', 'Solange', 'Marlene', 'Rafaela']) assert.ok(!firsts.includes(n), n);
});

test('textos da gente do clube: sem travessão, sem exclamação, sem palavra vetada e do tamanho de um cartão', () => {
  for (const r of ROLES) for (const t of [r.bio, ...r.ways, ...r.label]) {
    assert.ok(!/[—–!]/.test(t), t);
    assert.ok(!/\b(staff|equipe|plantel|manager|scout|feedback)\b/i.test(t), t);
    assert.ok(t.length <= 110, `${t.length} letras: ${t}`);
    assert.ok(!/\s{2,}|\s[,.;:]/.test(t), t);
  }
});

test('nenhuma conta do jogo lê a gente do clube: trocar todo mundo não muda uma temporada', () => {
  const play = (state) => { for (let i = 0; i < 6; i++) { while (state.pendingEvent) sim.resolveEvent(state, 1); sim.autoLineup(state); assert.equal(sim.quickSim(state).ok, true); } const { staff, ...rest } = state; return rest; };
  const a = start('conta'), b = start('conta');
  for (const p of Object.values(b.staff.people)) { p.name = 'Outra Pessoa'; p.female = !p.female; p.age0 += 9; }
  assert.deepEqual(play(a), play(b));
});
