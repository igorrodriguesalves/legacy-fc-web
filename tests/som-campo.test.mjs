// Sequências do diretor com e sem a fase da câmera. Mesa de prova sem navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchSound } from '../js/audio/match.js';
import { Field } from '../js/audio/field.js';
import { KeyPlay } from '../js/audio/keyplay.js';

function studio() {
  const events = [], timers = {}, m = Object.create(MatchSound.prototype);
  const e = {
    now: 6, bus: { field: { gain: { setTargetAtTime() {} } } },
    play(name, o) { events.push({ name, ...o }); return true; },
    after(dt, fn, name) { timers[name] = fn; }, cancel(name) { delete timers[name]; },
    free() {}, hold() {},
  };
  Object.assign(m, { e, people: 0, echo: .04, wall: .75, r: () => .5, last: {} });
  m.key = new KeyPlay(m);
  m.field = new Field(m);
  return { m, events, timers };
}

test('Um contato, um som na defesa, no poste e no chute em close', () => {
  for (const [type, sound] of [['save','luva'], ['post','trave-perto'], ['kick','batida-perto']]) {
    for (const order of [[0,1],[1,0],[1]]) {
      const { m, events } = studio();
      m.key.on = { kind: 'penalty' };
      m.key.closeUntil = 25;
      const cues = [{ type, x: .9, power: .9 }, { type: 'keyplay', kind: 'penalty', phase: type === 'kick' ? 'strike' : 'result', outcome: type, x: .9 }];
      for (const i of order) { m.cue(cues[i]); m.e.now += .02; }
      assert.deepEqual(events.map(({ name, bus }) => [name, bus]), [[sound, 'close']]);
      m.e.now += .6;
      m.cue(cues[0]);
      assert.equal(events.length, 2);
    }
  }
});

test('A câmera de replay mantém a perspectiva e volta à geral mesmo sem bateria', () => {
  const { m, timers } = studio();
  m.field.set(3);
  m.key.on = {};
  m.field.follow(2);
  assert.equal(m.field.level, 3);
  m.key.result('penalty','home','save');
  m.field.follow(3);
  timers.view();
  assert.equal(m.field.level, 3);
  m.field.follow(1);
  assert.equal(m.field.level, 1);
});

test('A bola se destaca de perto. Piso molhado amortece o quique. Modo leve dispensa o filtro.', () => {
  const { m, events } = studio();
  function bounce() { m.e.now += .12; m.cue({ type: 'bounce', x: -.95, power: .74 }); return events.at(-1); }
  const far = bounce();
  m.field.follow(3);
  const near = bounce();
  m.field.weather({ place: 'match', wet: 1 });
  const wet = bounce();
  assert.ok(near.pan < 0 && near.pan > far.pan && near.gain > far.gain);
  assert.ok(near.send < far.send && near.gain > wet.gain && near.rate > wet.rate);
  assert.ok(wet.lp > 0 && near.lp === 0);
  m.e.light = true;
  assert.equal(bounce().lp, 0);
});

test('Confusão usa palma na camisa e passo de recuo. Só há risada com público e gandula em cena.', () => {
  const { m, events } = studio();
  m.e.taped = name => name === 'risada';
  m.crowd = (name, opts) => events.push({ name, ...opts });
  m.cue({ type: 'tackle', kind: 'shove' });
  m.cue({ type: 'tackle', kind: 'shove' });
  assert.deepEqual(events.map(x => x.name), ['toca-aqui', 'trava-2']);
  assert.equal(events[1].t, m.e.now + .13);
  m.cue({ type: 'escape' });
  assert.equal(events.length, 2);
  m.people = 3000;
  m.cue({ type: 'escape' });
  m.cue({ type: 'escape' });
  assert.equal(events.length, 3);
  assert.equal(events[2].name, 'risada');
});
