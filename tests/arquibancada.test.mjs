import test from 'node:test';
import assert from 'node:assert/strict';
import { response, scarfTiming } from '../js/scene/crowd-chorus.js';

const full = { band: 2, guestBand: 1, awayFans: true };
const moods = ['base', 'sing', 'sway', 'attack', 'support', 'entrance', 'goal', 'party', 'lost', 'hands', 'win', 'gutted'];

test('arquibancada respeita torcida ausente e movimento reduzido', () => {
  for (const m of moods) {
    for (const group of [0, 1, 2]) {
      assert.equal(response(m, group, full, 1, true), 0);
      assert.equal(response(m, group, { ...full, closedDoors: true }, 1), 0);
    }
    assert.equal(response(m, 1, { ...full, awayFans: false }, 1), 0);
    assert.equal(response(m, 2, { ...full, ban: true }, 1), 0);
  }
});

test('o coro distingue o lado do campo e cede o lugar ao lance', () => {
  const noBand = { ...full, band: 0 };
  assert.equal(response('base', 0, noBand, 1), 0);
  assert.ok(response('base', 1, noBand, 1) > 0);
  assert.equal(response('sing', 2, { ...full, protest: true }, 1), 0);
  assert.ok(response('base', 0, full, 1) > response('base', 0, full, .1));
  assert.ok(response('goal', 0, noBand, 0) > response('sing', 2, full, 1));
  for (const mood of ['rest', 'hush', 'strike', 'hope', 'riot', 'desconhecido']) assert.equal(response(mood, 2, full, 1), 0);
  for (const mood of ['hands', 'lost', 'gutted']) assert.ok(response(mood, 0, full, .5) < 0);
});

test('o setor seguinte responde dois tempos depois e o terceiro acompanha o primeiro', () => {
  const signal = { y: -60, z: -3, w: response('sing', 2, full, 1) };
  const phase = (d) => scarfTiming({ x: -60 + d, y: 0, z: -3 }, signal, 0).ph;
  assert.equal(phase(0) - phase(23), .5);
  assert.equal(phase(46), phase(0));
});

test('a segunda levantada do cachecol alcança a fileira depois da notícia do gol, dos dois lados', () => {
  for (const end of [-52, 52]) {
    const signal = { y: end, z: -3, w: response('goal', 0, full, .8) };
    for (const d of [8, 32, 75, 128, 158]) {
      const seat = { x: end - Math.sign(end) * d, y: 0, z: -3 };
      for (const dt of [.03, .2, .42]) {
        const age = d/130 + dt;
        const { sp } = scarfTiming(seat, signal, age);
        assert.ok(sp > .5 && sp < 1.5);
        assert.ok(Math.abs(age + 1.53/sp - (1.55 + d/73)) < 1e-6);
      }
      assert.equal(scarfTiming(seat, signal, d/130 + .65), null);
    }
  }
});
