// Só na partida. Prédios e ruas vêm em uma única malha. Cada trecho consecutivo mantém
// a ordem original (inclusive desenhos sobrepostos) e só sai se até a caixa dele ficar fora.
import * as THREE from './three.js';

export function cityClip(mesh) {
  const g = mesh.geometry, index = g.index, source = index.array.slice(), pos = g.attributes.position;
  const view = new THREE.Frustum(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  const blocks = [], stride = 96 * 3;
  for (let start = 0; start < source.length; start += stride) {
    const box = new THREE.Box3(), end = Math.min(source.length, start + stride);
    for (let i = start; i < end; i++) box.expandByPoint(point.fromBufferAttribute(pos, source[i]));
    blocks.push({ box: box.expandByScalar(2), ids: source.subarray(start, end), visible: true }); // folga para o vento
  }
  let whole = true;
  return (camera) => {
    if (!camera) {
      if (!whole) {
        index.array.set(source); index.clearUpdateRanges(); index.needsUpdate = true; g.setDrawRange(0, source.length);
        for (const b of blocks) b.visible = true;
        whole = true;
      }
      return;
    }
    mesh.updateWorldMatrix(true, false);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    view.setFromProjectionMatrix(matrix);
    let dirty = false;
    for (const b of blocks) {
      const visible = view.intersectsBox(b.box);
      if (visible !== b.visible) { dirty = true; b.visible = visible; }
    }
    if (!dirty) return;
    let n = 0;
    for (const b of blocks) if (b.visible) { index.array.set(b.ids, n); n += b.ids.length; }
    g.setDrawRange(0, n); whole = n === source.length;
    index.clearUpdateRanges();
    if (n) { index.addUpdateRange(0, n); index.needsUpdate = true; }
  };
}
