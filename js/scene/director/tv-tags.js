// Câmera tática na proporção real: de cima, num campo de 105 m, o jogador tem uns 12 px e os times se confundem com a grama. Cada um ganha um
// disco no chão, na cor da camisa, com aro na segunda cor e contorno escuro, sempre do mesmo tamanho na tela; quem está com a bola fica maior.
// A bola já tem realce e anel (tv-ball.js). Só existe na tática: na câmera de TV, nas cenas e no replay o disco some. Um desenho só, sem sombra.
import * as THREE from '../three.js';
import { clamp } from './const.js';
import { ease } from './tv-frame.js';

const OZ = -3, OY = 0.1, N = 23, PX = 9.5;       // N: os 22 e o juiz; PX: raio do disco na tela, em px
const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Tags {
  constructor() { this.a = 0; this.mesh = null; this.kit = null; this.m = new THREE.Matrix4(); }
  make(host) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat = this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uA: { value: 0 } },
      vertexShader: 'attribute vec3 aFill; attribute vec3 aRim; varying vec2 vU; varying vec3 vF; varying vec3 vR; void main(){ vU = uv*2.-1.; vF = aFill; vR = aRim; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }',
      fragmentShader: 'uniform float uA; varying vec2 vU; varying vec3 vF; varying vec3 vR; void main(){ float r = length(vU), w = fwidth(r)*1.1, d = 1.-smoothstep(1.-w, 1., r); if (d < .01) discard; vec3 c = mix(vF, vR, smoothstep(.66-w, .66+w, r)); c = mix(c, vec3(.03,.05,.04), smoothstep(.86-w, .86+w, r)); gl_FragColor = vec4(c, d*uA);\n#include <colorspace_fragment>\n}' });
    this.fill = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.rim = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aFill', this.fill); g.setAttribute('aRim', this.rim);
    this.mesh = new THREE.InstancedMesh(g, mat, N); this.mesh.name = 'marcadores-da-tatica'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; host.add(this.mesh);
  }
  /** Cores dos dois times (kit de match.js: { h: [camisa, calção], a, g: [goleiros] }). */
  paint(kit) {
    this.kit = kit; const F = this.fill, R = this.rim, put = (i, c, r) => { const q = far(c, r) > 0.35 ? r : luma(c) > 0.4 ? [0.05, 0.07, 0.08] : [0.92, 0.94, 0.9]; F.setXYZ(i, ...c); R.setXYZ(i, ...q); };
    for (let i = 0; i < 22; i++) { const t = i < 11 ? 0 : 1, k = t ? kit.a : kit.h, gk = i % 11 === 0; put(i, gk ? new THREE.Color(kit.g[t]).toArray() : k[0], gk ? k[0] : k[1]); } put(22, [0.02, 0.02, 0.025], [0.9, 0.75, 0.1]); F.needsUpdate = R.needsUpdate = true;
  }
  update(dt, tv, on) {
    this.a += ((on ? 1 : 0) - this.a) * (dt > 0 ? ease(on ? 6 : 14, dt) : 1); const show = this.a > 0.02 && !!tv.kit; if (!show) { if (this.mesh) this.mesh.visible = false; return; }
    const host = tv.D.actors?.group?.parent; if (!host) return; if (!this.mesh) this.make(host); if (this.kit !== tv.kit) this.paint(tv.kit); this.mesh.visible = true; this.mat.uniforms.uA.value = this.a * 0.94;
    const r = tv.rig, D = r.des, cp = Math.cos(D.pitch), fx = -Math.sin(D.yaw) * cp, fy = -Math.sin(D.pitch), fz = -Math.cos(D.yaw) * cp, F = r.h / 2 / Math.tan(D.fov * Math.PI / 360), own = tv.D.ball.owner;
    for (let i = 0; i < N; i++) { const p = tv.D.P[i], hide = !p || (p.out && !p.leaving), w = hide ? 1 : (p.x - D.x) * fx + (OY - D.y) * fy + (p.z + OZ - D.z) * fz + D.d, s = hide ? 0 : clamp(PX * w / F, 0.6, 4) * (p === own ? 1.28 : i === 22 ? 0.72 : 1); this.m.makeScale(s, 1, s); this.m.setPosition(hide ? 0 : p.x, 0.07 + i * 0.0006, hide ? 0 : p.z); this.mesh.setMatrixAt(i, this.m); } this.mesh.instanceMatrix.needsUpdate = true;
  }
}
