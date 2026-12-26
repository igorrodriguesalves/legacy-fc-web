import test from 'node:test';
import assert from 'node:assert/strict';
import { setQuality, quality, onQuality, autoLevel, sharp } from '../js/scene/quality.js?seletor';

test('Ultra só por escolha explícita, com troca de materiais mesmo vindo da Alta', () => {
  const transitions = [], original = { ...sharp };
  const off = onQuality(q => transitions.push([q.level, q.ultra]));
  setQuality('alta');
  const { shadows, crowd } = quality;
  setQuality('ultra');
  autoLevel('baixa');
  assert.equal(quality.pref, 'ultra');
  assert.equal(quality.shadows, shadows);
  assert.equal(quality.crowd, crowd);
  setQuality('alta');
  setQuality('auto');
  autoLevel('ultra');
  assert.equal(quality.ultra, false);
  assert.deepEqual(transitions, [['alta', false], ['alta', true], ['alta', false], ['media', false]]);
  assert.deepEqual(sharp, original);
  off();
  autoLevel('baixa');
  assert.equal(transitions.length, 4);
});
