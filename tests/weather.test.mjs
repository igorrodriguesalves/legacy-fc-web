// Hora e tempo de cada jogo (js/sim/weather.js): determinístico, puro e sem efeito no jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { kickoffFor, weatherFor, weatherAt, hourAt, monthOf, sunTimes, openSky, matchSky, clubSky, skyReport, kickoffLabel, SKY_KINDS } from '../js/sim/weather.js';
import { SLOTS } from '../js/sim/press-data.js';
import { clone, start, answer } from './helpers.mjs';

const RAINY = ['drizzle', 'rain', 'storm'];
const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
/** Estado mínimo que o módulo lê: semente, temporada, divisão e porte do estádio. */
const fake = (seed, division, level, rounds = 22) => ({ sim: { seed }, season: { number: 1, round: 0, division, totalRounds: rounds, fixtures: Array.from({ length: rounds }, (_, r) => [{ homeId: r % 2 ? 'x' : 'me', awayId: r % 2 ? 'me' : 'x' }]) }, teams: [{ id: 'me', isPlayer: true }, { id: 'x', stadiumLevel: level }], buildings: { stadium: { level } }, match: null });
const checkSky = (k, w) => {
  assert.ok(DAYS.includes(k.day), k.day); assert.ok(k.hour >= 8 && k.hour < 23, `hora ${k.hour}`); assert.equal(k.label, kickoffLabel(k.day, k.hour)); assert.equal(typeof k.tv, 'boolean');
  for (const q of [w, w.shift].filter(Boolean)) { assert.ok(SKY_KINDS.includes(q.kind), q.kind); assert.ok(q.wet >= 0 && q.wet <= 1 && q.wind >= 0 && q.wind <= 1); }
  if (w.shift) assert.ok(Number.isInteger(w.shift.minute) && w.shift.minute >= 20 && w.shift.minute < 90);
};

test('o gancho grava horário e tempo sem gastar o gerador da partida e sem tocar em mais nada', () => {
  const s = start('clima-1'); sim.autoLineup(s); answer(s);
  assert.equal(sim.startMatch(s).ok, true);
  const m = s.match; checkSky(m.kickoff, m.weather); assert.deepEqual(clone(s), s, 'estado em JSON puro');
  const before = clone(s); delete s.match.kickoff; delete s.match.weather; const bare = clone(s);
  openSky(s);
  assert.deepEqual(s.match.kickoff, before.match.kickoff); assert.deepEqual(s.match.weather, before.match.weather);      // o mesmo jogo, o mesmo céu
  const after = clone(s); delete after.match.kickoff; delete after.match.weather;
  assert.deepEqual(after, bare, 'openSky só escreve match.kickoff e match.weather');
  assert.deepEqual(s.rng, before.rng);
});

test('as consultas são puras e o resultado do jogo não depende do clima', () => {
  const a = start('clima-2'), b = start('clima-2');
  for (let i = 0; i < 5; i++) {
    for (const s of [a, b]) { answer(s); sim.autoLineup(s); }
    const snap = clone(a); matchSky(a); clubSky(a); skyReport(a, a.match); assert.deepEqual(a, snap, 'consulta não muda o estado');
    assert.equal(sim.startMatch(a).ok, true); assert.equal(sim.startMatch(b).ok, true);
    // No segundo save, o céu é outro: troca o tempo gravado e segue o jogo.
    b.match.weather = { kind: 'storm', wet: 1, wind: 0.9 }; b.match.kickoff = { day: 'quarta', hour: 21.75, label: 'quarta, 21h45', tv: false };
    const live = matchSky(a); assert.equal(live.live, true); assert.equal(live.kickoff.label, a.match.kickoff.label);
    const ra = sim.quickSim(a), rb = sim.quickSim(b); assert.equal(ra.ok, true); assert.equal(rb.ok, true);
    assert.deepEqual(ra.report.score, rb.report.score); assert.equal(ra.report.attendance, rb.report.attendance); assert.deepEqual(ra.report.week, rb.report.week);
    assert.ok(ra.report.sky?.label.includes('·')); assert.equal(rb.report.sky.label, 'Quarta, 21h45 · temporal'); assert.ok(rb.report.sky.note.length > 20 && rb.report.sky.note.length < 150);
    assert.deepEqual(a.rng, b.rng); assert.equal(a.club.money, b.club.money); assert.equal(a.club.fans, b.club.fans);
  }
});

test('é determinístico pela semente, pela temporada e pela rodada, e varia ao longo do ano', () => {
  const s = fake('sem-1', 5, 5, 34), t = fake('sem-1', 5, 5, 34), other = fake('sem-2', 5, 5, 34), seen = new Set(), hours = new Set(); let diff = 0;
  for (let r = 0; r < 34; r++) {
    const k = kickoffFor(s, { round: r, venueLevel: 5 }), w = weatherFor(s, r, k); checkSky(k, w);
    assert.deepEqual(kickoffFor(t, { round: r, venueLevel: 5 }), k); assert.deepEqual(weatherFor(t, r, k), w);
    if (JSON.stringify([kickoffFor(other, { round: r, venueLevel: 5 }), weatherFor(other, r, k)]) !== JSON.stringify([k, w])) diff++;
    seen.add(w.kind); hours.add(k.label);
  }
  assert.ok(diff > 20, 'outra semente, outro ano'); assert.ok(seen.size >= 3, [...seen].join()); assert.ok(hours.size >= 5, [...hours].join());
  s.season.number = 2; let moved = 0; for (let r = 0; r < 34; r++) if (kickoffFor(s, { round: r, venueLevel: 5 }).label !== kickoffFor(t, { round: r, venueLevel: 5 }).label) moved++;
  assert.ok(moved > 10, 'outra temporada, outra tabela');
});

test('campo sem refletor não recebe jogo de noite; a várzea joga de dia; em cima tem jogo à noite', () => {
  let night = 0, n = 0, dusk = 0;
  for (let seed = 0; seed < 40; seed++) for (const [div, lv] of [[0, 0], [0, 1], [1, 1], [0, 3]]) {
    const s = fake('r' + seed, div, lv, 14);
    for (let r = 0; r < 14; r++) { const k = kickoffFor(s, { round: r, venueLevel: lv }), sun = sunTimes(monthOf(s, r)); assert.ok(k.hour + 1.9 <= sun.set + 0.76, `${k.label} no porte ${lv}, mês ${monthOf(s, r)}`); if (div === 0) assert.ok(k.hour <= 16); if (k.hour + 1.9 > sun.set + 0.3) dusk++; }
  }
  for (let seed = 0; seed < 30; seed++) { const s = fake('a' + seed, 5, 5, 34); for (let r = 0; r < 34; r++) { n++; if (kickoffFor(s, { round: r, venueLevel: 5 }).hour >= 18.5) night++; } }
  assert.ok(night / n > 0.4 && night / n < 0.8, `Série A à noite: ${(night / n).toFixed(2)}`); assert.ok(dusk > 0, 'algum jogo de várzea acaba no lusco-fusco');
});

test('o horário da transmissão vale, mesmo em campo sem refletor', () => {
  for (const slot of SLOTS) {
    const s = fake('tv', 1, 1); s.press = { tv: { round: 4, outletId: 'x', fee: 100, kickoff: slot.when, accepted: true } };
    const k = kickoffFor(s, { round: 4, venueLevel: 1 }); assert.equal(k.label, slot.when); assert.equal(k.tv, true); assert.ok(k.hour >= 11 && k.hour < 22);
    assert.equal(kickoffFor(s, { round: 5, venueLevel: 1 }).tv, false); s.press.tv.accepted = null; assert.equal(kickoffFor(s, { round: 4, venueLevel: 1 }).tv, false);
  }
});

test('verão chove mais que inverno; neblina é de manhã; calorão é de dia', () => {
  const count = { summer: 0, winter: 0, fogAm: 0, fogPm: 0, heatNight: 0, n: 0 };
  for (let seed = 0; seed < 300; seed++) {
    const s = fake('y' + seed, 3, 4, 22);
    for (let r = 0; r < 22; r++) {
      const m = monthOf(s, r); assert.ok(m >= 1 && m <= 11);
      for (const hour of [9.5, 16, 21.5]) {
        const w = weatherFor(s, r, { hour }), a = weatherAt(w, 0), b = weatherAt(w, 999), rain = RAINY.includes(a.kind) || RAINY.includes(b.kind);
        if (hour === 16) { if (m <= 2 || m === 11) { count.summer += rain; count.n++; } if (m >= 5 && m <= 7) count.winter += rain; }
        if (a.kind === 'fog') { if (hour < 10.6) count.fogAm++; else if (hour < 20) count.fogPm++; }
        if ((a.kind === 'heat' || b.kind === 'heat') && hour > 17) count.heatNight++;
        if (RAINY.includes(a.kind)) assert.ok(a.wet >= 0.3); if (a.kind === 'clear' || a.kind === 'heat') assert.equal(a.wet, 0);
      }
    }
  }
  assert.ok(count.summer > count.winter * 3, JSON.stringify(count)); assert.ok(count.fogAm > 50); assert.equal(count.fogPm, 0); assert.equal(count.heatNight, 0);
  assert.ok(count.summer / count.n > 0.25 && count.summer / count.n < 0.55, 'chuva de verão: ' + (count.summer / count.n).toFixed(2));
});

test('a hora anda com o jogo, o tempo vira no minuto marcado e o selo sai no padrão', () => {
  const k = { day: 'sábado', hour: 18.5, label: 'sábado, 18h30', tv: true };
  assert.equal(hourAt(k, 0, 1), 18.5); assert.equal(hourAt(k, 45, 1), 19.25); assert.equal(hourAt(k, 46, 2), 19.52); assert.equal(hourAt(k, 90, 2), 20.25); assert.equal(hourAt({ hour: 23.5 }, 90, 2), 1.25);
  const w = { kind: 'heat', wet: 0, wind: 0.2, shift: { minute: 55, kind: 'storm', wet: 1, wind: 0.8 } };
  assert.equal(weatherAt(w, 54).kind, 'heat'); assert.deepEqual(weatherAt(w, 55), { kind: 'storm', wet: 1, wind: 0.8 }); assert.deepEqual(weatherAt(null, 3), { kind: 'clear', wet: 0, wind: 0 }); assert.equal(weatherAt({ kind: 'granizo' }).kind, 'clear');
  const s = start('clima-3'); sim.autoLineup(s); answer(s);
  const pre = matchSky(s); assert.equal(pre.live, false); assert.match(pre.label, /^(Domingo|Sábado), \d{1,2}h(\d\d)? · /); assert.ok(pre.icon); assert.equal(pre.round, s.season.round);
  assert.equal(sim.startMatch(s).ok, true); Object.assign(s.match, { kickoff: k, weather: w, minute: 30, half: 1 });
  let live = matchSky(s); assert.equal(live.label, 'Sábado, 18h30 · calorão'); assert.equal(live.hour, 19); assert.equal(live.rainExpected, true); assert.equal(live.raining, false);
  Object.assign(s.match, { minute: 70, half: 2 }); live = matchSky(s); assert.equal(live.label, 'Sábado, 18h30 · temporal'); assert.equal(live.icon, 'cloud-lightning'); assert.equal(live.raining, true); assert.equal(live.night, true); assert.equal(live.hour, 19.92);
  const rep = skyReport(s, s.match); assert.equal(rep.label, 'Sábado, 18h30 · temporal'); assert.match(rep.note, /55 minutos|fechou|virou/);
  assert.equal(kickoffLabel('domingo', 9.5), 'domingo, 9h30'); assert.equal(kickoffLabel('quarta', 21.75), 'quarta, 21h45'); assert.equal(kickoffLabel('domingo', 16), 'domingo, 16h');
});

test('save antigo no meio de uma partida continua abrindo, com o mesmo céu toda vez', () => {
  const s = start('clima-4'); sim.autoLineup(s); answer(s); assert.equal(sim.startMatch(s).ok, true);
  for (let i = 0; i < 12; i++) sim.stepMatch(s, true);
  const stored = matchSky(s); delete s.match.kickoff; delete s.match.weather;
  const old = sim.migrate(clone(s)); assert.equal(old.match.kickoff, undefined, 'migrate não inventa campo');
  const a = matchSky(old), b = matchSky(old); assert.deepEqual(a, b); assert.equal(a.kickoff.label, stored.kickoff.label); assert.equal(a.weather.kind, stored.weather.kind);
  while (sim.stepMatch(old, true)); const r = sim.finishMatch(old); assert.equal(r.ok, true); assert.equal(r.report.sky.label.split(' · ')[0], stored.when);
  assert.equal(matchSky({}), null); assert.equal(matchSky(null), null); assert.equal(clubSky(null), null); assert.equal(skyReport({}, null), null);
});

test('a maquete do clube segue o tempo do próximo jogo em casa', () => {
  const s = start('clima-5'), c = clubSky(s); assert.ok(SKY_KINDS.includes(c.weather.kind)); assert.ok(c.sun.set > 17 && c.sun.set < 19 && c.sun.rise > 5 && c.sun.rise < 7);
  const me = s.teams.find((t) => t.isPlayer).id, home = s.season.fixtures.findIndex((F, r) => r >= s.season.round && F.some((g) => g.homeId === me)); assert.equal(c.round, home);
  const k = kickoffFor(s, { round: home, venueLevel: s.buildings.stadium.level }); assert.deepEqual(c.weather, weatherAt(weatherFor(s, home, k), 0));
  for (const m of [0, 3, 6, 9, 11]) { const t = sunTimes(m); assert.ok(t.set - t.rise > 10.5 && t.set - t.rise < 13.6); } assert.ok(sunTimes(11).set > sunTimes(5).set + 1);
});

// ---- A receita de luz da cena (js/scene/sky-recipe.js): conta pura, testada aqui sem navegador.
const { recipeOf, lampHour, kindAt, WEATHER, luma, mixRecipe, nightAt } = await import('../js/scene/sky-recipe.js');
const hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const flat = (r) => JSON.stringify(r, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? 'RUIM' : v));

test('a tarde de céu limpo é a luz de sempre; qualquer hora e tempo dá conta finita e noite legível', () => {
  const r = recipeOf({ hour: 15, ...WEATHER.clear });
  assert.equal(hex(r.sun.color), '#ffdcae'); assert.ok(Math.abs(r.sun.intensity - 3.1) < 1e-9); [-68, 84, 74].forEach((v, i) => assert.ok(Math.abs(r.sun.position[i] - v) < 0.15, `sol ${r.sun.position}`));
  assert.equal(hex(r.hemi.sky), '#dcebff'); assert.equal(hex(r.hemi.ground), '#a58a5e'); assert.equal(r.hemi.intensity, 1.85); assert.equal(hex(r.rim.color), '#dcd0e6'); assert.equal(r.rim.intensity, 0.8);
  assert.ok(Math.abs(r.sun.k[0] - 0.81) < 0.005 && Math.abs(r.sun.k[1] + 0.88) < 0.005); assert.equal(r.sun.alpha, 0.36); for (const k of ['night', 'lamps', 'glow', 'stars', 'moon', 'rain', 'wet']) assert.equal(r[k], 0, k);
  assert.deepEqual(r.sky.map(hex), ['#6fa9d2', '#a3cbe0', '#d9dfd6']);
  for (const kind of Object.keys(WEATHER)) for (const inside of [false, true]) for (const lit of [true, false]) {
    let before = null;
    for (let h = 0; h < 24; h += 0.25) {
      const q = recipeOf({ hour: h, rise: 5.6, set: 18.3, ...WEATHER[kind], wet: 0.5, lit, inside }), tag = `${kind} ${h}h dentro=${inside} refletor=${lit}`;
      assert.ok(!flat(q).includes('RUIM') && !flat(q).includes('null'), tag); assert.ok(q.night >= 0 && q.night <= 1 && q.lamps >= 0 && q.lamps <= 1);
      assert.ok(q.hemi.intensity * luma(q.hemi.sky) > 0.62, `${tag}: luz ambiente ${(q.hemi.intensity * luma(q.hemi.sky)).toFixed(2)}`);      // nunca um breu
      assert.ok(q.sun.intensity > 0.4 && q.sun.position[1] > 36, `${tag}: sol ${q.sun.intensity.toFixed(2)} a ${q.sun.position[1].toFixed(0)}`);
      for (const c of [q.sun.color, q.hemi.sky, q.hemi.ground, q.rim.color, ...q.sky, q.fog.color]) for (const v of c) assert.ok(v >= 0 && v <= 1, tag);
      if (before) assert.ok(Math.abs(q.night - before.night) < 0.36 && Math.abs(q.sun.intensity - before.sun.intensity) < 1.3, `${tag}: salto de luz`); before = q;
    }
  }
  assert.ok(recipeOf({ hour: 21 }).stars > 0.9 && recipeOf({ hour: 21, ...WEATHER.rain }).stars === 0); assert.ok(Math.hypot(...recipeOf({ hour: 17.6 }).sun.k) > 2 && Math.hypot(...recipeOf({ hour: 12 }).sun.k) < 1.1, 'sombra comprida no fim da tarde, curta ao meio-dia');
  assert.equal(recipeOf({ hour: 21 }).glow, 1); assert.ok(recipeOf({ hour: 14, ...WEATHER.storm }).lamps > 0.4, 'refletor aceso em tarde de temporal'); assert.ok(recipeOf({ hour: 13, ...WEATHER.heat }).heat > 0.8 && recipeOf({ hour: 21, ...WEATHER.heat }).heat === 0);
});

test('a hora do refletor do estádio, a neblina da maquete e a mistura de receitas', () => {
  const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, nightOf = (hour) => 1 - sm(5.4, 7, hour) * (1 - sm(17.4, 19, hour));      // a mesma conta de stadium-light.js
  for (let k = 0; k <= 1.0001; k += 0.05) assert.ok(Math.abs(nightOf(lampHour(k)) - Math.min(1, k)) < 0.01, `k ${k}`);
  assert.equal(kindAt('fog', 15), 'clear'); assert.equal(kindAt('fog', 7), 'fog'); assert.equal(kindAt('fog', 22), 'fog'); assert.equal(kindAt('heat', 21), 'clear'); assert.equal(kindAt('heat', 13), 'heat'); assert.equal(kindAt('rain', 3), 'rain'); assert.equal(kindAt('granizo', 3), 'clear');
  assert.ok(nightAt(12) === 0 && nightAt(0) === 1 && nightAt(18) > 0 && nightAt(18) < 0.5);
  const a = recipeOf({ hour: 15 }), b = recipeOf({ hour: 21, ...WEATHER.storm, wet: 1 }), m = mixRecipe(a, b, 0.5);
  assert.deepEqual(mixRecipe(a, b, 0), a); assert.deepEqual(mixRecipe(a, b, 1), b); assert.deepEqual(mixRecipe(null, b, 0.3), b); assert.ok(m.night === 0.5 && m.sun.intensity > Math.min(a.sun.intensity, b.sun.intensity) && m.sky.length === 3);
});
