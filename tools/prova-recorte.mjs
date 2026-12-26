// node tools/prova-recorte.mjs (Node 22.15+ e a cópia do Three.js em tools/node_modules)
// Exercita o recorte usado no estádio sem exigir uma GPU ou alterar a câmera do jogo.
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import * as T from 'three';

registerHooks({
  resolve(s, ctx, next) {
    if (s.startsWith('https://cdn.jsdelivr.net/npm/three@0.170.0/')) return { url: import.meta.resolve('three'), shortCircuit: true };
    return next(s, ctx);
  },
});
const { cityClip } = await import('../js/scene/city-clip.js');

const points = [], ids = [], boxes = [];
for (let z = -10; z <= 10; z++) for (let x = -10; x <= 10; x++) {
  const i = points.length / 3, a = x * 16, b = z * 16;
  points.push(a, 0, b, a + 8, 0, b, a, 8, b + 9);
  for (let j = 0; j < 96; j++) ids.push(i, i + 1, i + 2);
  boxes.push(new T.Box3(new T.Vector3(a, 0, b), new T.Vector3(a + 8, 8, b + 9)).expandByScalar(2));
}
const g = new T.BufferGeometry();
g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
g.setIndex(ids);
const mesh = new T.Mesh(g), world = new T.Group();
world.add(mesh);
const clip = cityClip(mesh), cam = new T.PerspectiveCamera(43, .78, .1, 250);
const view = new T.Frustum(), mat = new T.Matrix4();
let tests = 0, kept = 0, stable = 0, dropped = 0;
for (let k = 0; k < 500; k++) {
  // Quatro ajustes pequenos depois de cada corte, com troca de proporção e de escala.
  const t = Math.floor(k / 5) * .3 + .00002 * (k % 5);
  if (k % 50 === 0) {
    cam.aspect = cam.aspect === .78 ? 1.5 : .78;
    cam.updateProjectionMatrix();
    world.rotation.y = t * .05;
    world.scale.setScalar(k % 100 ? 3 : 1);
  }
  cam.position.set(63 * Math.sin(t), 12 + 10 * Math.cos(t * .2), 72 * Math.cos(t));
  cam.lookAt(.01, 2, -2);
  cam.updateMatrixWorld();
  const before = g.index.version;
  clip(cam);
  if (k % 5 && before === g.index.version) stable++;
  view.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(mesh.matrixWorld));
  const shown = new Set();
  for (let j = 0; j < Math.min(g.drawRange.count, ids.length); j += 288) shown.add(g.index.array[j] / 3);
  dropped += boxes.length - shown.size;
  boxes.forEach((box, id) => {
    tests++;
    if (view.intersectsBox(box)) {
      kept++;
      assert(shown.has(id), 'Trecho visível perdido no quadro ' + k);
    }
  });
}
clip(null);
assert.deepEqual(Array.from(g.index.array), ids);
assert.equal(g.drawRange.count, ids.length);
assert.equal(stable, 400);
assert(dropped > 0 && kept > 0);
console.log(tests, 'verificações,', kept, 'trechos visíveis mantidos,', stable, 'ajustes sem reenvio, maquete restaurada.');
