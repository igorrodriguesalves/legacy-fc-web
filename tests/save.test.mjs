// Progresso: js/save.js com armazenamento e nuvem de mentira. Cada "página" é uma cópia nova do módulo, como recarregar o jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';

const KEY = 'legacyfc.save.v1';
const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const club = (name, seed = name) => sim.newGame({ clubName: name, shortName: 'TST', colors: { primary: '#112233', secondary: '#ffffff' }, seed });
function later(state, rounds) {
  const s = clone(state);
  for (let i = 0; i < rounds; i++) { if (s.pendingEvent) sim.resolveEvent(s, 1); sim.autoLineup(s); assert.ok(sim.quickSim(s).ok); }
  return s;
}
const base = club('Progresso FC'), r1 = later(base, 1), r2 = later(r1, 1), r3 = later(r2, 1);

function disk({ room = Infinity, blocked = false } = {}) {
  const map = new Map();
  const stop = () => { if (d.blocked) throw new Error('SecurityError'); };
  const d = { map, room, blocked,
    get length() { stop(); return map.size; }, key: (i) => { stop(); return [...map.keys()][i] ?? null; },
    getItem: (k) => { stop(); return map.get(k) ?? null; }, removeItem: (k) => { stop(); map.delete(k); },
    setItem: (k, v) => { stop(); const used = [...map].reduce((n, [q, x]) => n + (q === k ? 0 : x.length), 0); if (used + String(v).length > d.room) throw new Error('QuotaExceededError'); map.set(k, String(v)); } };
  return d;
}
function sky(data = null) {
  const c = { data, reads: 0, writes: 0, fail: false, cached: false };
  c.claude = { use: async (n) => (n === 'user' ? { id: async () => 'u' } : { doc: () => ({
    get: async () => { c.reads++; const now = c.data && clone(c.data); return { exists: !!now, data: () => now, metadata: { fromCache: c.cached } }; },
    set: async (p) => { if (c.fail) throw new Error('fora do ar'); c.writes++; c.data = clone(p); } }) }) };
  return c;
}
let n = 0;
async function page(t, d, c) {
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: page.now = (page.now ?? 1766700000000) + 60000 });
  globalThis.window = c ? { claude: c.claude } : {};
  globalThis.localStorage = d;
  const { save } = await import(`../js/save.js?pagina=${++n}`);
  save.asked = 0; save.status = null;
  save.onConflict(() => save.asked++); save.onStatus((s) => { save.status = s; });
  save.wait = async (ms) => { for (let i = 0; i < ms; i += 500) { t.mock.timers.tick(500); page.now += 500; for (let k = 0; k < 15; k++) await new Promise((r) => setImmediate(r)); } };
  return save;
}
const cloudRound = (c) => JSON.parse(c.data.json).season.round;
const packed = (state, savedAt) => ({ v: 1, savedAt, json: JSON.stringify(state) });

test('nuvem: save velho do aparelho não apaga o mais novo, e o jogador escolhe', async (t) => {
  for (const keep of ['mine', 'cloud']) {
    const d = disk(), c = sky(packed(r3, 1766690000000));
    d.setItem(KEY, JSON.stringify(packed(base, 1766600000000)));
    const save = await page(t, d, c), entry = save.inspect(sim);
    assert.ok(save.write(entry.state, { opening: true }));
    await save.wait(60000);
    save.write(r1); await save.wait(60000);
    assert.equal(c.writes, 0); assert.equal(save.asked, 1); assert.equal(save.status, 'conflict');
    assert.equal(save.conflict.mine.state.season.round, 1); assert.equal(save.conflict.cloud.state.season.round, 3);
    const done = save.settle(keep); assert.ok(done.ok);
    if (keep === 'cloud') save.write(done.state, { opening: true });
    await save.wait(5000);
    assert.equal(save.status, 'cloud');
    assert.equal(cloudRound(c), keep === 'mine' ? 1 : 3); assert.equal(save.load().state.season.round, keep === 'mine' ? 1 : 3);
    const other = save.copies(sim).find((x) => x.state.season.round === (keep === 'mine' ? 3 : 1));
    assert.ok(other, 'o jogo não escolhido fica guardado');
    // recarregar não pergunta de novo
    const again = await page(t, d, c); again.write(again.inspect(sim).state, { opening: true }); await again.wait(5000);
    assert.equal(again.asked, 0); assert.equal(again.status, 'cloud');
  }
});

test('nuvem: sem leitura confirmada, nada sobe', async (t) => {
  const c = sky(packed(r3, 1)); c.cached = true;
  const save = await page(t, disk(), c);
  save.write(base, { opening: true }); await save.wait(70000);
  assert.equal(c.writes, 0); assert.equal(save.status, 'local');
});

test('nuvem: outro aparelho joga enquanto este fica aberto', async (t) => {
  const c = sky(), d = disk();
  const save = await page(t, d, c);
  save.write(clone(base), { opening: true }); await save.wait(5000);
  assert.equal(c.writes, 1);
  c.data = packed(r3, page.now); await save.wait(30000);
  save.write(r1); await save.wait(5000);
  assert.equal(cloudRound(c), 3); assert.equal(save.asked, 1);
});

test('nuvem: uso normal sobe sem perguntar, também para quem já jogava antes do registro', async (t) => {
  const old = packed(r1, 1766690000000), c = sky(old), d = disk();
  d.setItem(KEY, JSON.stringify(packed(r2, 1766690050000)));
  let save = await page(t, d, c);
  save.write(save.inspect(sim).state, { opening: true }); await save.wait(5000);
  assert.equal(save.asked, 0); assert.equal(cloudRound(c), 2);
  save.write(r3); await save.wait(5000); assert.equal(cloudRound(c), 3);
  // jogo novo no mesmo aparelho, com a nuvem em dia: sobe, e o clube antigo fica guardado
  save.write(club('Outro FC'), { opening: true }); await save.wait(5000);
  assert.equal(save.asked, 0); assert.equal(JSON.parse(c.data.json).club.name, 'Outro FC');
  assert.ok(save.copies(sim).some((x) => x.state?.club.name === 'Progresso FC' && x.state.season.round === 3));
});

test('nuvem: falha no envio não diz "na nuvem" e tenta de novo', async (t) => {
  const c = sky(), save = await page(t, disk(), c);
  c.fail = true; save.write(r1, { opening: true }); await save.wait(5000);
  assert.equal(save.status, 'local');
  c.fail = false; await save.wait(40000);
  assert.equal(save.status, 'cloud'); assert.equal(cloudRound(c), 1);
});

test('aparelho cheio e nuvem em dia: o save local atrasado não apaga a nuvem depois', async (t) => {
  const d = disk(), c = sky();
  let save = await page(t, d, c);
  save.write(clone(r1), { opening: true }); await save.wait(5000);
  d.room = 0; assert.equal(save.write(r3), false); await save.wait(5000);
  assert.equal(save.status, 'cloud'); assert.equal(cloudRound(c), 3);
  d.room = Infinity;
  save = await page(t, d, c);
  save.write(save.inspect(sim).state, { opening: true }); await save.wait(30000);
  assert.equal(cloudRound(c), 3); assert.equal(save.asked, 1);
});

test('armazenamento bloqueado ou cheio: o estado diz a verdade e volta ao normal', async (t) => {
  for (const bad of [{ blocked: true }, { room: 10 }]) {
    const d = disk(bad), save = await page(t, d);
    assert.equal(save.write(base, { opening: true }), false); assert.equal(save.status, 'memory');
    await save.wait(5000); assert.equal(save.status, 'memory');
    d.blocked = false; d.room = Infinity;
    assert.equal(save.write(r1), true); assert.equal(save.status, 'local');
  }
});

test('falta de espaço: as cópias de rodada cedem lugar ao save', async (t) => {
  const d = disk(), save = await page(t, d);
  save.write(clone(base), { opening: true }); save.write(r1); save.write(r2);
  assert.equal(save.copies(sim).length, 2);
  d.room = JSON.stringify(packed(r3, page.now)).length + 200;
  assert.equal(save.write(r3), true); same(save.load().state, r3);
});

test('cópias: giram por rodada, no máximo duas, e guardam o jogo trocado', async (t) => {
  const d = disk(), save = await page(t, d);
  save.write(clone(base), { opening: true });
  for (const s of [r1, r1, r2, r3]) { save.write(s); await save.wait(1000); }
  assert.deepEqual(save.copies(sim).map((x) => [x.why, x.state.season.round]), [['rodada', 2], ['rodada', 1]]);
  for (let i = 0; i < 5; i++) { save.write(club('Clube ' + i), { opening: true }); await save.wait(1000); }
  const aside = save.copies(sim).filter((x) => x.why === 'trocado');
  assert.equal(aside.length, 3); assert.equal(aside[0].state.club.name, 'Clube 3');
});

test('duas abas: a parada não some com o progresso da outra', async (t) => {
  const d = disk(), a = await page(t, d);
  a.write(clone(base), { opening: true });
  const b = await page(t, d);
  b.write(b.inspect(sim).state, { opening: true }); b.write(r3);
  a.write(clone(base));
  assert.ok(a.copies(sim).some((x) => x.state.season.round === 3));
});

test('save que não abre: fica guardado igual, e jogo novo não o apaga', async (t) => {
  const hollow = clone(r1); delete hollow.squad;
  for (const raw of ['{"v":1,"json":"{quebrado"', JSON.stringify(packed(hollow, 5))]) {
    const d = disk(); d.setItem(KEY, raw);
    const save = await page(t, d), found = save.inspect(sim);
    assert.equal(found.ok, false); assert.ok(found.reason.length > 10); assert.equal(found.raw, raw);
    save.write(clone(base), { opening: true });
    for (let i = 0; i < 6; i++) save.write(club('Novo ' + i), { opening: true });
    assert.ok(save.copies(sim).some((x) => x.why === 'ruim' && x.raw === raw && x.state === null));
    // sem lugar para guardar o que não abre, não grava por cima
    const tight = disk(); tight.setItem(KEY, raw); tight.room = raw.length + 5;
    const other = await page(t, tight); assert.equal(other.write(clone(base), { opening: true }), false);
    assert.equal(tight.getItem(KEY), raw); assert.equal(other.status, 'memory');
  }
});

test('importação recusa save oco e aceita o bruto que volta a abrir', async (t) => {
  const d = disk(), save = await page(t, d); save.write(clone(r1), { opening: true });
  const before = d.getItem(KEY);
  for (const spoil of [(s) => { s.teams = []; }, (s) => { delete s.teams; }, (s) => { s.season.fixtures = []; }, (s) => { delete s.buildings; }, (s) => { s.season.division = 9; }, (s) => { s.season.round = 99; }, (s) => { delete s.squad; }]) {
    const s = clone(r2); spoil(s);
    const got = await save.importText(await save.exportText(s));
    assert.equal(got.ok, false); assert.match(got.reason, /não dá para|não abre/); assert.equal(d.getItem(KEY), before);
  }
  const got = await save.importText(JSON.stringify(packed(r2, 9)));
  assert.ok(got.ok && got.kept); assert.equal(save.load().state.season.round, 2);
});

test('aviso de que não salva: só onde não encosta em nada, uma vez por abertura e por rodada', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/ui/screens/saves.js', import.meta.url), 'utf8');
  const cut = (from) => src.slice(src.indexOf(from)).split('\n}\n')[0] + '\n}';
  const { freeSlot, warningMoment } = await import('data:text/javascript,' + encodeURIComponent(cut('export function freeSlot') + '\n' + src.match(/export const warningMoment.*/)[0]));
  const bar = { left: 8, width: 400, height: 60, from: 66, to: 537 }, panel = (top) => ({ left: 8, right: 408, top, bottom: 529 });
  assert.equal(freeSlot({ ...bar, boxes: [panel(258)] }), 66);
  assert.equal(freeSlot({ ...bar, boxes: [panel(72)] }), null);
  const y = freeSlot({ ...bar, boxes: [panel(258), { left: 100, right: 180, top: 80, bottom: 110 }] });
  assert.ok(y >= 114 && y + 60 <= 254);
  assert.notEqual(warningMoment(base), warningMoment(r1)); assert.equal(warningMoment(r1), warningMoment(clone(r1)));
});
