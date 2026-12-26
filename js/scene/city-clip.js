// Recorte conservador da cidade no estádio. O índice só muda quando a câmera
// sai da margem da seleção anterior. Na maquete, o mapa de sombra usa tudo.
import * as THREE from './three.js';

const EXTRA = 5, WIND = 2, STEP = 96 * 3;

export function cityClip(mesh) {
  const g = mesh.geometry, index = g.index, source = index.array.slice();
  const view = new THREE.Frustum(), prev = new THREE.Frustum(), matrix = new THREE.Matrix4();
  const box = new THREE.Box3(), point = new THREE.Vector3(), blocks = [];
  for (let i = 0; i < source.length; i += STEP) {
    const ids = source.subarray(i, i + STEP), bounds = new THREE.Box3();
    for (let j = 0; j < ids.length; j++) bounds.expandByPoint(point.fromBufferAttribute(g.attributes.position, ids[j]));
    box.union(bounds);
    blocks.push({ ids, bounds: bounds.expandByScalar(WIND + EXTRA), shown: true });
  }
  const radius = box.expandByScalar(WIND).getBoundingSphere(new THREE.Sphere()).radius;
  const center = box.getCenter(new THREE.Vector3());
  let active = false;
  function withinMargin() {
    // A variação da distância de qualquer ponto ao plano é limitada pela
    // variação no centro mais o raio vezes a diferença entre as normais.
    for (let i = 0; i < 6; i++) {
      const p = prev.planes[i], q = view.planes[i];
      if (Math.abs(p.distanceToPoint(center) - q.distanceToPoint(center)) +
          radius * p.normal.distanceTo(q.normal) >= EXTRA) return false;
    }
    return true;
  }
  return (camera) => {
    if (camera) {
      mesh.updateWorldMatrix(true, false);
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      view.setFromProjectionMatrix(matrix);
      if (active && withinMargin()) return;
      prev.copy(view);
    } else if (!active) return;
    active = !!camera;
    let dirty = false;
    for (const b of blocks) {
      const shown = !active || view.intersectsBox(b.bounds);
      if (shown !== b.shown) { dirty = true; b.shown = shown; }
    }
    if (!dirty) return;
    let n = 0;
    for (const b of blocks) if (b.shown) {
      index.array.set(b.ids, n);
      n += b.ids.length;
    }
    g.setDrawRange(0, n);
    index.clearUpdateRanges();
    if (n) { index.addUpdateRange(0, n); index.needsUpdate = true; }
  };
}
