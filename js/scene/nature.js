// Árvores, moitas e detalhes vegetais (instanciados).
import * as THREE from './three.js';
import { Builder, rng } from './geo.js';

const SPECIES = {
  oak(b) {
    b.limb([0, 0, 0], [0.12, 1.5, 0], 0.3, 0.2, '#7a5538', 6); b.limb([0.1, 1.4, 0], [0.9, 2.4, 0.2], 0.16, 0.1, '#7a5538', 5); b.limb([0.1, 1.4, 0], [-0.7, 2.5, -0.3], 0.16, 0.1, '#7a5538', 5);
    const lo = '#2f6b35', hi = '#8cc152';
    b.blob(-0.8, 2.9, -0.2, 1.25, lo, hi, { sy: 0.85 }); b.blob(0.95, 2.8, 0.3, 1.2, lo, hi, { sy: 0.85 }); b.blob(0.1, 3.8, 0, 1.35, '#3d7d3a', '#a5d163', { sy: 0.9 }); b.blob(0.1, 2.7, 0.95, 0.95, lo, hi);
  },
  cypress(b) {
    b.limb([0, 0, 0], [0, 0.8, 0], 0.18, 0.15, '#6d4b33', 5);
    const s = (y, r, h, c) => b.cyl(0, y, 0, r, 0.1, h, c, { seg: 7, ao: 0.4, cap: false });
    s(0.6, 0.95, 2, '#3c7a48'); s(1.7, 0.78, 1.9, '#4a8d50'); s(2.8, 0.58, 2, '#62a35a');
  },
  ipeY(b) { ipe(b, '#d98e04', '#ffe04a', '#f6c21c'); },
  ipeP(b) { ipe(b, '#b23a86', '#ffaed6', '#e879b4'); },
  bush(b) { b.blob(0, 0.4, 0, 0.75, '#2f6b35', '#86bd54', { sy: 0.8 }); b.blob(0.6, 0.3, 0.2, 0.5, '#2f6b35', '#7cb24c', { sy: 0.8 }); },
  tuft(b) { for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.15 + b.rand() * 0.2, h = 0.5 + b.rand() * 0.6; b.tri([Math.cos(a) * r - 0.08, 0, Math.sin(a) * r], [Math.cos(a) * r + 0.08, 0, Math.sin(a) * r], [Math.cos(a) * r * 2.6, h, Math.sin(a) * r * 2.6], '#6f8b3a', 'matte', '#6f8b3a', '#c3c765'); } },
};
function ipe(b, lo, hi, petal) {
  const k = '#5e4636';
  b.limb([0, 0, 0], [-0.1, 1.3, 0], 0.25, 0.17, k, 6);
  const tips = [[-1.3, 2.7, 0.2], [1.2, 2.8, -0.2], [0.1, 3.1, 1], [-0.1, 3, -1.1], [0, 3.6, 0]];
  tips.forEach((t, i) => { b.limb([-0.1, 1.2, 0], t, 0.13, 0.06, k, 5); b.blob(t[0], t[1] + 0.3, t[2], i === 4 ? 1.15 : 0.95, lo, hi, { sy: 0.72, jit: 0.2 }); });
  for (let i = 0; i < 12; i++) { const a = b.rand() * 6.3, r = 0.5 + b.rand() * 1.9; b.patch(Math.cos(a) * r, Math.sin(a) * r, 0.17, 0.04, petal, 1, 5); }
}

/** items: [ [especie, x, z, escala] ] → grupo de InstancedMesh, um por espécie. */
export function makeNature(items, mats, y = 0) {
  const group = new THREE.Group(), by = {}, r = rng(91);
  for (const it of items) (by[it[0]] ||= []).push(it);
  const d = new THREE.Object3D(), c = new THREE.Color();
  for (const [sp, list] of Object.entries(by)) {
    const b = new Builder(sp.length * 31 + 5); SPECIES[sp](b);
    for (const src of [...b.build(mats).children]) {
      const m = new THREE.InstancedMesh(src.geometry, src.material, list.length);
      m.castShadow = src.name === 'matte' && sp !== 'tuft'; m.receiveShadow = true;
      list.forEach(([, x, z, s], i) => {
        d.position.set(x, y, z); d.rotation.y = r() * 6.3; d.scale.set(s, s * (0.9 + r() * 0.25), s); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        const k = 0.9 + r() * 0.18; m.setColorAt(i, c.setRGB(k * (0.96 + r() * 0.08), k, k * 0.98));
      });
      m.frustumCulled = false; group.add(m); r();
    }
  }
  return group;
}
