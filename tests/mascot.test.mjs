// Mascote do clube (js/sim/mascot.js): derivado da semente e do clube, sem campo no save e sem tocar no sorteio do jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { mascotOf, mascotInfo, mascotOfSpecies, MASCOT_SPECIES, MASCOT_IDS } from '../js/sim/mascot.js';
import { CLUBS, VARZEA_START } from '../js/sim/names.js';
import { clone, start } from './helpers.mjs';

const HEX = /^#[0-9a-f]{6}$/;
const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : x && typeof x === 'object' && x.name && x.colors ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(flat) : []);
const ALL = [...flat(VARZEA_START), ...flat(CLUBS)];
// Mascotes, apelidos e personagens de verdade (ou parecidos demais): nenhum nome do catálogo pode bater.
const BLOCK = /doido|canarinho|pistola|fuleco|zakumi|baleia|mosqueteiro|saci|urubu|porco|raposa|coelho|macaca|timbu|vov[ôo]|pap[ãa]o|drag[ãa]o|fura[çc][ãa]o|tubar[ãa]o|le[ãa]o|tigre|bugre|gaiato|cocoric|pintadinha|fil[óo]\b|capivaldo|z[ée] gotinha|louro|pica-pau|soneca|zangado|dunga|fa[íi]sca|mancha|pernalonga|patolino|garfield|mickey|pluto|scooby|snoopy|bandido/i;

test('o mascote é o mesmo para a mesma semente e o mesmo clube, e não deixa rastro no save', () => {
  const a = start('m1'), before = clone(a), m = mascotInfo(a), again = mascotInfo(start('m1'));
  assert.deepEqual(a, before, 'mascotInfo não pode escrever no estado');
  assert.deepEqual(m, again);
  assert.equal(Object.hasOwn(a, 'mascot'), false);
  assert.deepEqual(clone(m), m, 'a resposta é JSON puro');
  assert.ok(m.name && m.full.includes(m.name) && m.full.endsWith('do Teste FC'), m.full);
  assert.ok(MASCOT_IDS.includes(m.species));
  assert.equal(m.costume, `mascote-${m.species}`);
  assert.equal(m.icon, 'paw-print');
  assert.ok(m.text.startsWith(m.full) && m.text.includes(m.way));
  for (const k of ['fur', 'belly', 'detail', 'shirt', 'trim']) assert.match(m.colors[k], HEX, k);
});

test('consultar o mascote não gasta o sorteio do jogo: campanha igual com e sem a consulta', () => {
  const a = start('m2'), b = start('m2');
  for (let i = 0; i < 3; i++) {
    mascotInfo(a); for (const t of a.teams) mascotOf(t, a);
    for (const s of [a, b]) { if (s.pendingEvent) sim.resolveEvent(s, 1); sim.autoLineup(s); assert.equal(sim.quickSim(s).ok, true); }
  }
  assert.deepEqual(a.rng, b.rng);
  assert.deepEqual(a.teams.map((t) => t.points ?? 0), b.teams.map((t) => t.points ?? 0));
  assert.equal(a.club.money, b.club.money);
});

test('cada clube da liga tem mascote, e o do rival vem junto', () => {
  const s = start('m3'), info = mascotInfo(s), me = s.teams.find((t) => t.isPlayer), rv = s.teams.find((t) => t.id === me.rivalId);
  for (const t of s.teams) { const m = mascotOf(t, s); assert.ok(m && m.name && MASCOT_IDS.includes(m.species), t.name); assert.equal(m.colors.shirt, t.colors.primary.toLowerCase()); }
  assert.deepEqual(mascotOf(s.club, s), mascotOf(me, s), 'state.club e o time do jogador dão o mesmo mascote');
  assert.equal(info.rival?.club, rv.name);
  assert.equal(info.rival.name, mascotOf(rv, s).name);
});

test('o mascote acompanha o clube: muda com a semente, não muda com a divisão nem com o placar', () => {
  const t = { id: 't9', name: 'Vindima FC', colors: { primary: '#6a1b4d', secondary: '#f2e6c8' } };
  const a = mascotOf(t, { sim: { seed: 'x' } }), b = mascotOf({ ...t, id: 'outro', points: 30, stadiumLevel: 4 }, { sim: { seed: 'x' } });
  assert.deepEqual(a, b);
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => mascotOf({ name: 'Clube Sem Bicho', colors: t.colors }, { sim: { seed: `s${i}` } }).species));
  assert.ok(kinds.size >= 8, `40 sementes deram só ${kinds.size} espécies`);
  assert.equal(mascotOf({ name: '' }), null);
  assert.equal(mascotOf(null), null);
  assert.equal(mascotInfo({}), null);
});

test('clube com bicho no nome ganha o bicho do nome', () => {
  const of = (name) => mascotOf({ name, colors: { primary: '#225588', secondary: '#ffffff' } }, { sim: { seed: 'q' } }).species;
  assert.equal(of('Lagoa do Sapo EC'), 'sapo');
  assert.equal(of('Corujão da Madrugada'), 'coruja');
  assert.equal(of('Boi Voador FC'), 'boi');
  assert.equal(of('Galo da Serra'), 'galo');
  assert.equal(of('Onça Parda EC'), 'onca');
});

test('o catálogo inteiro tem mascote, todas as espécies aparecem e nenhum nome é de mascote ou personagem de verdade', () => {
  assert.ok(ALL.length > 100, `catálogo com ${ALL.length} clubes`);
  const seen = new Map();
  for (const seed of ['a', 'b', 'c']) for (const t of ALL) { const m = mascotOf(t, { sim: { seed } }); assert.ok(m, t.name); seen.set(m.species, (seen.get(m.species) || 0) + 1); }
  for (const id of MASCOT_IDS) assert.ok((seen.get(id) || 0) >= 3, `espécie ${id} quase não aparece (${seen.get(id) || 0})`);
  const max = Math.max(...seen.values()); assert.ok(max / (ALL.length * 3) < 0.25, `uma espécie só tem ${max} clubes`);
  for (const sp of MASCOT_SPECIES) {
    assert.ok(sp.names.length >= 5 && new Set(sp.names).size === sp.names.length, sp.id);
    assert.ok(sp.ways.length >= 2);
    for (const n of [...sp.names, sp.label]) assert.doesNotMatch(n, BLOCK, `${sp.id}: ${n}`);
    for (const w of sp.ways) { assert.ok(w.length <= 110 && /[.!]$/.test(w), w); assert.doesNotMatch(w, /[\u{1F300}-\u{1FAFF}]/u); }
  }
  const names = MASCOT_SPECIES.flatMap((s) => s.names); assert.equal(new Set(names).size, names.length, 'nome repetido entre espécies');
});

test('pelo, barriga e camisa não se confundem', () => {
  const luma = (c) => (parseInt(c.slice(1, 3), 16) * 0.299 + parseInt(c.slice(3, 5), 16) * 0.587 + parseInt(c.slice(5, 7), 16) * 0.114) / 255;
  for (const t of ALL) { const m = mascotOf(t, { sim: { seed: 'cor' } }), c = m.colors; assert.ok(Math.abs(luma(c.fur) - luma(c.belly)) >= 0.06, `${t.name}: ${m.species} ${c.fur} ${c.belly}`); }
  for (const id of MASCOT_IDS) { const m = mascotOfSpecies(id, { primary: '#b3262e', secondary: '#f5f1e6' }, 1); assert.equal(m.species, id); assert.match(m.colors.fur, HEX); }
  assert.equal(mascotOfSpecies('dragao'), null);
});

test('a consulta está na porta da simulação', () => {
  assert.equal(typeof sim.mascotInfo, 'function');
  assert.equal(typeof sim.mascotOf, 'function');
});
