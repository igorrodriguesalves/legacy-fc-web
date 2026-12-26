import test from 'node:test';
import assert from 'node:assert/strict';
import { MAQUETE, REAL } from '../js/scene/scale.js';
import { lampProfile, lampUniform, beamLayout, stripeCount } from '../js/scene/stadium-optics.js';
import { fieldShader, finishPitch } from '../js/scene/stadium-surface.js';
import { setQuality, quality } from '../js/scene/quality.js';

test('Torres de luz usam o tamanho dos refletores e a régua do estádio', () => {
  assert.equal(lampProfile([], REAL), null);
  const lamps = [[-12, 9, 11, 3], [8, 13, -7, 1]];
  assert.deepEqual(lampProfile(lamps, REAL), [11, 10, 10]);
  const [x, y, z] = lampProfile(lamps);
  assert.equal(x, 11 * REAL.a / MAQUETE.a);
  assert.equal(z, 10 * REAL.b / MAQUETE.b);
  assert.ok(y > 30 && y < 35);
});

test('Feixes nascem onde estão os refletores, sem o lado removido da transmissão', () => {
  const { origin, corners, index } = beamLayout([[-20, 30, -50, 7], [10, 25, 48, 6], [42, 22, 0, 4]]);
  assert.equal(index.length, 2 * 2 * 3);
  assert.equal(origin.length, 2 * 4 * 3);
  assert.equal(corners.length, origin.length);
  for (let i = 0; i < 8; i++) {
    assert.deepEqual(origin.slice(i*3, i*3+3), i < 4 ? [-20, 30, -50] : [42, 22, 0]);
    assert.equal(corners[i*3+2], i < 4 ? 7 : 4);
  }
  assert.ok(index.every(i => i >= 0 && i < 8));
  assert.deepEqual(beamLayout([]).index, []);
});

test('Câmeras alta e de campo usam a mesma passada e recebem a troca de iluminação', () => {
  const mats = { sky: {} };
  for (const R of [MAQUETE, REAL]) for (const level of [1, 2, 5, 6]) {
    const near = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    const far = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    fieldShader(near, mats, level, () => null, 0, R);
    fieldShader(far, mats, level, () => null, 1200, R);
    const cuts = level === 1 ? (R.real ? 10 : 8) : (R.real ? 18 : 16);
    assert.equal(stripeCount(level, R), cuts);
    assert.equal(near.uniforms.uPass.value, cuts / (2 * REAL.a));
    assert.equal(far.uniforms.uPass.value, near.uniforms.uPass.value);
    const lamp = [21, 17, 37];
    lampUniform(mats.sky).value = lamp;
    assert.equal(near.uniforms.uLamp.value, lamp);
    assert.equal(far.uniforms.uLamp.value, lamp);
  }
});

test('Trocar a qualidade sem sair do jogo libera o acabamento e preserva o material de fábrica', () => {
  const saved = quality.pref;
  let clones = 0, disposed = 0;
  const ordinary = { clone() { clones++; return { dispose: () => disposed++ }; } };
  const mesh = { material: ordinary };
  try {
    setQuality('auto');
    const release = finishPitch(mesh, {}, 5, 10, () => null);
    setQuality('alta');
    assert.equal(clones, 0);
    setQuality('ultra');
    const custom = mesh.material;
    assert.notEqual(custom, ordinary);
    setQuality('media');
    assert.equal(mesh.material, ordinary);
    setQuality('ultra');
    assert.equal(mesh.material, custom);
    assert.equal(clones, 1);
    release();
    assert.equal(disposed, 1);
    assert.equal(mesh.material, ordinary);
    setQuality('alta');
    setQuality('ultra');
    assert.equal(mesh.material, ordinary);
  } finally { setQuality(saved); }
});
