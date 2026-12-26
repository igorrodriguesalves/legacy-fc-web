// Retratos (js/ui/face-look.js e js/ui/face-art.js): a mesma pessoa do boneco 3D, desenho bem formado e sempre igual para a mesma pessoa.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { appearanceOf, playerKey, foeKey } from '../js/scene/appearance.js';
import { SKINS, HAIRS, STYLES, BEARDS, lookFromId, lookOfPlayer, lookOfRival, lookOfPerson, hash } from '../js/ui/face-look.js';
import { drawFace, MOODS, MOOD_OF_ICON, tileOf, keeperShirt, collarOf } from '../js/ui/face-art.js';
import { start } from './helpers.mjs';

/** XML de verdade: toda marca fecha, nenhum atributo repetido, nenhum número quebrado e nenhum id (o mesmo desenho aparece muitas vezes na página). */
function wellFormed(svg, label) {
  assert.ok(!/NaN|undefined|Infinity|null/.test(svg), `${label}: número ou cor quebrada`);
  assert.ok(!/\sid="|url\(#/.test(svg), `${label}: desenho com id`);
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+="[^"<>]*")*)\s*(\/?)>/g)) {
    const [, close, name, attrs, self] = m;
    if (close) { assert.equal(stack.pop(), name, `${label}: </${name}> fora de lugar`); continue; }
    const names = [...attrs.matchAll(/\s([\w:-]+)=/g)].map((a) => a[1]);
    assert.equal(new Set(names).size, names.length, `${label}: atributo repetido em <${name}${attrs.slice(0, 80)}>`);
    if (!self) stack.push(name);
  }
  assert.deepEqual(stack, [], `${label}: marca sem fechar`);
  assert.equal(svg.replace(/<[^<>]*>/g, '').replace(/[^<>]/g, ''), '', `${label}: sinal de menor ou maior solto`);
}

test('a aparência é a do boneco 3D: appearanceOf (js/scene/appearance.js) com o que a cena decide ao vestir', () => {
  const state = start('3d');
  for (const p of [...state.squad, ...state.market.listings.map((l) => l.player)]) {
    const gk = p.pos === 'GK', A = appearanceOf(playerKey(p), { role: gk ? 'keeper' : 'player' }), L = lookOfPlayer(p), h = hash(p.id);
    assert.equal(L.id, String(p.id));
    assert.equal(L.skin, SKINS[h % 6]);
    assert.deepEqual([L.seed, L.fade, L.earring, L.beard], [A.seed, A.fade, A.earring, BEARDS.indexOf(A.beard)]);
    assert.equal(L.style, gk && A.cap ? 'cap' : A.style);
    if (gk) { assert.equal(L.bleach, false); assert.equal(L.hair, A.brow, 'goleiro não descolore: fica com a cor da sobrancelha, como no campo'); } else { assert.equal(L.hair, A.hair); assert.equal(L.brow, A.brow); assert.equal(L.bleach, A.bleach); }
    assert.equal(L.headband, A.headband && ['afro', 'long', 'dreads', 'side', 'fringe'].includes(L.style));
  }
  const A = appearanceOf(foeKey('t3', 'Edmar Tenório')), L = lookOfRival({ id: 't3' }, { name: 'Edmar Tenório', pos: 'ATT' });
  assert.deepEqual([L.id, L.skin, L.hair, L.style], [A.id, A.skin, A.hair, A.style]);
  // os dois módulos falam dos mesmos cortes e barbas: corte novo no 3D precisa de desenho no retrato
  for (const style of STYLES) for (const beard of BEARDS) { const svg = drawFace(lookFromId('x', { style, beard }), {}), plain = drawFace(lookFromId('x', { style: 'bald', beard: 'none' }), {}); if (style !== 'bald' || beard !== 'none') assert.notEqual(svg, plain, `${style} / ${beard} sem desenho`); }
  for (const beard of BEARDS.slice(1)) assert.notEqual(drawFace(lookFromId('y', { style: 'short', beard }), {}), drawFace(lookFromId('y', { style: 'short', beard: 'none' }), {}), `barba ${beard} sem desenho`);
  for (const style of STYLES.slice(1)) assert.notEqual(drawFace(lookFromId('y', { style, beard: 'none' }), {}), drawFace(lookFromId('y', { style: 'bald', beard: 'none' }), {}), `corte ${style} sem desenho`);
});

test('aparência: estável, dentro da paleta e sem campo vazio', () => {
  for (let i = 0; i < 500; i++) {
    const id = `p${i}`, a = lookFromId(id, { age: 20 + (i % 18) }), b = lookFromId(id, { age: 20 + (i % 18) });
    assert.deepEqual(a, b);
    assert.ok(SKINS.includes(a.skin) && (HAIRS.includes(a.hair) || a.bleach) && HAIRS.includes(a.brow) === !a.bleach && STYLES.includes(a.style), `${id}: ${a.skin} ${a.hair} ${a.style}`);
    assert.ok(a.beard >= 0 && a.beard < BEARDS.length && a.seed >= 0 && a.seed < 1);
    for (const k of ['eyeSize', 'eyeGap', 'nose', 'mouth', 'jaw', 'chin', 'ear']) assert.ok(a[k] >= 0 && a[k] < 1, `${id}.${k}`);
  }
  const looks = Array.from({ length: 400 }, (_, i) => lookFromId(`v${i}`));
  assert.equal(new Set(looks.map((l) => l.skin)).size, 6);
  assert.ok(new Set(looks.map((l) => l.style)).size >= 14, 'quase todos os cortes do 3D aparecem');
  assert.ok(looks.some((l) => l.bleach) && looks.some((l) => l.headband) && looks.some((l) => l.earring));
  // goleiro e funcionário não descolorem (no campo, só a camisa de linha); mulher não tem barba; o que vem fixo vale mais que o sorteio
  for (let i = 0; i < 300; i++) { assert.equal(lookFromId(`g${i}`, { keeper: true }).bleach, false); assert.equal(lookOfPerson(`f${i}`).bleach, false); assert.equal(lookOfPerson(`m${i}`, { female: true }).beard, 0); }
  assert.deepEqual((({ skin, hair, style, beard }) => [skin, hair, style, beard])(lookOfPerson('x', { skin: '#5f3a25', hair: '#cfd3d6', style: 'cap', beard: 4 })), ['#5f3a25', '#cfd3d6', 'cap', 4]);
  assert.equal(lookOfRival({ id: 't3' }, { name: 'Edmar Tenório', pos: 'ATT' }).id, 't3:Edmar Tenório', 'a chave do rival é a do campo');
});

test('o desenho é XML bem formado em todos os cortes, barbas, expressões, quadros e roupas', () => {
  const kits = [{ outfit: 'kit', shirt: '#0b7a80', trim: '#f2c14e', collar: 'round', captain: true }, { outfit: 'kit', shirt: '#111111', trim: '#ffffff', collar: 'v' }, { outfit: 'keeper', shirt: '#f4d000', trim: '#22282e', collar: 'polo' },
    { outfit: 'staff', shirt: '#0b7a80', trim: '#f2c14e', prop: 'whistle' }, { outfit: 'medic', shirt: '#f4f6f5', trim: '#4aa3b5', prop: 'steth' }, { outfit: 'suit', shirt: '#27313d', trim: '#f2c14e', tie: '#0b7a80' },
    { outfit: 'social', shirt: '#dfe6ea', trim: '#f2c14e', prop: 'badge' }, { outfit: 'casual', shirt: '#c9b79a', trim: '#f2c14e', prop: 'towel' }, { outfit: 'training', shirt: '#0b7a80', trim: '#f2c14e' }];
  let n = 0;
  STYLES.forEach((style, i) => { for (let beard = 0; beard < BEARDS.length; beard++) for (const [j, mood] of Object.keys(MOODS).entries()) {
    const L = lookFromId(`w${i}-${beard}-${j}`, { style, beard, age: 17 + ((i * 5 + j * 3) % 50), headband: true, female: (i + j) % 7 === 0, glasses: [null, 'round', 'square', 'dark'][(i + j) % 4], cap: j % 5 === 0 ? '#0b7a80' : null });
    const crop = ['bust', 'close', 'head'][(i + beard + j) % 3], detail = (i + j) % 3, kit = kits[(i + beard + j) % kits.length];
    wellFormed(drawFace(L, { mood, crop, detail, kit, live: j % 2 === 0, bg: tileOf({ primary: kit.shirt, secondary: kit.trim }) }), `${style} barba ${beard} ${mood} ${crop} d${detail} ${kit.outfit}`); n++;
  } });
  assert.equal(n, STYLES.length * BEARDS.length * Object.keys(MOODS).length);
});

test('mesma pessoa, mesmo desenho; pessoas diferentes, desenhos diferentes', () => {
  const draw = (id) => drawFace(lookFromId(id, { age: 25 }), { mood: 'neutral' });
  assert.equal(draw('p7'), draw('p7'));
  assert.ok(new Set(Array.from({ length: 300 }, (_, i) => draw(`p${i}`))).size >= 298, 'rostos repetidos entre 300 pessoas');
  const L = lookFromId('p7', { age: 25 }), moods = Object.keys(MOODS).map((mood) => drawFace(L, { mood }));
  assert.equal(new Set(moods).size, moods.length, 'cada expressão muda o desenho');
  assert.notEqual(drawFace(lookFromId('p7', { age: 18 }), {}), drawFace(lookFromId('p7', { age: 36 }), {}), 'a idade aparece');
  assert.ok(drawFace(L, { live: true }).includes('rf-blink') && !drawFace(L, {}).includes('rf-blink'));
  assert.ok(!drawFace(L, { crop: 'head', bg: '#123456' }).includes('#123456'), 'a cabeça da conversa não tem fundo');
});

test('o humor do kit tem expressão; cores do clube viram camisa, gola e fundo', () => {
  for (const icon of ['angry', 'frown', 'meh', 'smile', 'laugh']) assert.ok(MOODS[MOOD_OF_ICON[icon]], icon);
  for (const m of Object.values(MOODS)) assert.ok(m.label && !/[!—–]/.test(m.label));
  const c = { primary: '#0b7a80', secondary: '#f2c14e' };
  assert.ok(['round', 'v', 'polo'].includes(collarOf(c)));
  assert.match(keeperShirt(c), /^#[0-9a-f]{6}$/);
  for (const colors of [c, { primary: '#ffffff', secondary: '#111111' }, { primary: '#111111', secondary: '#16305c' }, { primary: '#f6f3ea', secondary: '#f2f0fa' }]) for (const kind of ['club', 'staff']) {
    const t = tileOf(colors, kind); assert.match(t.bg, /^#[0-9a-f]{6}$/); assert.match(t.halo, /^#[0-9a-f]{6}$/); assert.notEqual(t.bg, t.halo);
  }
  assert.deepEqual(tileOf(null, 'free'), tileOf(c, 'free'));
});

test('elenco, mercado e gente do clube de um jogo novo: todo mundo tem rosto, e ninguém do elenco tem a cara de outro', () => {
  const state = start('rostos'), people = sim.staffInfo(state).people;
  const squad = state.squad.map((p) => drawFace(lookOfPlayer(p), { mood: 'happy' }));
  squad.forEach((svg, i) => wellFormed(svg, state.squad[i].nick));
  assert.equal(new Set(squad).size, squad.length);
  for (const l of state.market.listings) wellFormed(drawFace(lookOfPlayer(l.player), { bg: tileOf(null, 'free') }), l.player.nick);
  for (const m of people) { const L = lookOfPerson(m.look.key, { ...m.look, age: m.age, cap: m.look.cap ? '#0b7a80' : null }); assert.equal(L.style, m.look.style); assert.equal(L.skin, m.look.skin); wellFormed(drawFace(L, { kit: { outfit: m.look.outfit, shirt: '#0b7a80', trim: '#f2c14e', prop: m.look.prop }, mood: 'neutral', live: true }), m.nick); }
});

test('nenhuma entrada estranha escreve NaN no desenho: aparência vazia, campo quebrado, corte e humor desconhecidos', () => {
  const odd = [undefined, null, {}, { skin: 'azul', hair: 7, beard: 'x', style: 42, age: 'velho' }, { ...lookFromId('p1'), browUp: NaN, eyeSize: undefined, jaw: Infinity, seed: 'a', fade: null, side: 0, eye: -3 },
    { ...lookFromId('p2'), style: 'corte-que-o-3d-inventou-depois', beard: 99, cap: 'boné' }, { ...lookFromId('p3'), brow: 0.4 }, lookFromId('', {}), lookFromId(undefined, { age: NaN, skin: null })];
  for (const [i, look] of odd.entries()) for (const mood of ['neutral', 'humor-que-não-existe', undefined, 'pain']) for (const crop of ['bust', 'close', 'head', 'outro']) for (const detail of [0, 1, 2, undefined])
    wellFormed(drawFace(look, { mood, crop, detail, size: i % 2 ? 0 : undefined, live: true, kit: i % 3 ? { outfit: 'coisa', shirt: null } : undefined, bg: i % 2 ? '#123456' : { bg: null, halo: undefined } }), `entrada ${i} ${mood} ${crop} ${detail}`);
});
