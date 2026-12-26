// Árvores, moitas e detalhes vegetais (instanciados).
import * as THREE from './three.js';
import { Builder, C, mix, rng } from './geo.js';
import { leafGeo } from './terrain-near.js';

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
  bush(b) { b.blob(0, 0.4, 0, 0.75, '#2f6b35', '#86bd54', { sy: 0.8 }); b.blob(0.6, 0.3, 0.2, 0.5, '#2f6b35', '#7cb24c', { sy: 0.8, detail: 0 }); },
  palm(b) { b.limb([0, 0, 0], [0.1, 2.6, 0], 0.24, 0.17, '#b3a58c', 6); b.limb([0.1, 2.6, 0], [0.05, 5, 0], 0.17, 0.12, '#c4b79d', 6); b.limb([0.05, 4.9, 0], [0.05, 5.7, 0], 0.15, 0.1, '#6f9a4a', 6); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = Math.cos(a), s = Math.sin(a), k = i % 2 ? 1 : 0.86, p = (r, y, w) => [0.05 + c * r * k - s * w, y, s * r * k + c * w]; b.tri(p(0.05, 5.7, 0), p(1.05, 6.15, -0.3), p(1.05, 6.15, 0.3), '#3f7d3c', 'matte', '#7db255', '#5f9a48'); b.tri(p(1.05, 6.15, -0.3), p(2.05, 5.2, 0), p(1.05, 6.15, 0.3), '#7db255', 'matte', '#4d8a40', '#5f9a48'); } },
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
  const group = new THREE.Group(), close = new THREE.Group(), by = {}, r = rng(91); close.name = 'perto'; close.visible = false; let leaves = null;
  for (const it of items) (by[it[0]] ||= []).push(it);
  const d = new THREE.Object3D(), c = new THREE.Color();
  for (const [sp, list] of Object.entries(by)) {
    const b = new Builder(sp.length * 31 + 5), balls = []; if (sp !== 'tuft' && sp !== 'palm') { const f = b.blob, k = b.cyl; b.blob = function (x, y, z, q, lo, hi, o = {}) { balls.push([x, y, z, q, lo, hi, o.sy ?? 1]); return f.call(this, x, y, z, q, lo, hi, o); }; if (sp === 'cypress') b.cyl = function (x, y, z, r0, r1, h, c, o) { if (o.seg === 7) balls.push([x, y, z, r0, c, c, -h]); return k.call(this, x, y, z, r0, r1, h, c, o); }; } SPECIES[sp](b);
    for (const src of [...b.build(mats, { merge: true }).children]) {
      const m = new THREE.InstancedMesh(src.geometry, src.material, list.length);
      m.castShadow = src.name === 'matte' && sp !== 'tuft'; m.receiveShadow = true;
      list.forEach(([, x, z, s], i) => {
        d.position.set(x, y, z); d.rotation.y = r() * 6.3; d.scale.set(s, s * (0.9 + r() * 0.25), s); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        const k = 0.9 + r() * 0.18; m.setColorAt(i, c.setRGB(k * (0.96 + r() * 0.08), k, k * 0.98));
      });
      m.frustumCulled = false; group.add(m); r();
    }
    if (balls.length) { const q = foliage(balls, leaves ||= leafGeo()), L = new THREE.InstancedMesh(q, mats.leaf, list.length), src = group.children.at(-1); src.instanceMatrix && L.instanceMatrix.copy(src.instanceMatrix); L.instanceColor = src.instanceColor.clone(); L.receiveShadow = true; L.frustumCulled = false; close.add(L); }
  }
  leaves?.dispose(); if (close.children.length) group.add(close); return group;
}
/** Folhagem por cima das copas facetadas: folhas soltas na superfície, claras no alto e escuras embaixo. Só aparece de perto. */
function foliage(balls, one) {
  const P = [], N = [], K = [], r = rng(7), d = new THREE.Object3D(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), src = one.attributes.position;
  for (const [x, y, z, R, lo, hi, sy] of balls) for (let i = 0, n = Math.round((sy < 0 ? R * 95 : R * R * 95)); i < n; i++) {
    const a = r() * 6.283, t = r(); let py, c; if (sy < 0) { const q = R + (0.1 - R) * t; v.set(Math.cos(a), 0.5, Math.sin(a)).normalize(); d.position.set(x + v.x * q * 1.12, y - sy * t, z + v.z * q * 1.12); c = mix(lo, '#a8cf7a', t * 0.35 * r()); } else { py = 1 - t * 1.65; const q = Math.sqrt(Math.max(0, 1 - py * py)); v.set(Math.cos(a) * q, py, Math.sin(a) * q); const k = 0.97 + r() * 0.15; d.position.set(x + v.x * R * k, y + v.y * R * sy * k, z + v.z * R * k); c = mix(lo, hi, Math.min(1, Math.max(0, py * 0.5 + 0.45 + (r() - 0.5) * 0.8))); }
    d.quaternion.setFromUnitVectors(up, v); d.rotateY(r() * 6.3); d.rotateX((r() - 0.5) * 0.9); d.scale.setScalar((sy < 0 ? 0.28 : 0.31) + r() * 0.2); d.updateMatrix(); const e = 0.82 + r() * 0.36, w = v.clone();
    c = C(c); for (let j = 0; j < 6; j++) { v.fromBufferAttribute(src, j).applyMatrix4(d.matrix); P.push(v.x, v.y, v.z); N.push(w.x, w.y, w.z); K.push(c[0] * e, c[1] * e, c[2] * e); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
