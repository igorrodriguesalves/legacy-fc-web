// Gente estilizada: jogadores com pernas e braços articulados no shader, e a torcida instanciada.
import * as THREE from './three.js';
import { C, mix, rng } from './geo.js';
import { solid } from './props.js';

// Partes: 0 camisa, 1 pele, 2 cabelo, 3 calção/calça, 4 meia, 5 chuteira, 6 detalhe. Membros: 1/2 pernas, 3/4 braços.
function figureGeo(high) {
  const P = [], N = [], A = [], I = [];
  const lathe = (prof, seg, part, limb, cx = 0, cz = 0, sz = 1) => {
    const base = P.length / 3;
    prof.forEach(([y, r], k) => {
      const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], dy = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dy, dr) || 1;
      for (let i = 0; i < seg; i++) { const t = (i + 0.5) / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(cx + c * r, y, cz + s * r * sz); N.push(c * Math.abs(dy) / l, -dr / l * Math.sign(dy || 1), s * Math.abs(dy) / l); A.push(part, limb); }
    });
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = base + k * seg + i, b = base + k * seg + j, c = a + seg, d = b + seg; I.push(a, c, b, b, c, d); }
  };
  const s = high ? 9 : 5;
  if (high) {
    lathe([[0.68, 0.17], [0.8, 0.21], [1.15, 0.28], [1.33, 0.3], [1.42, 0.22], [1.47, 0.08]], s, 0, 0, 0, 0, 0.72);
    lathe([[0.93, 0.247], [1.05, 0.268]], s, 6, 0, 0, 0, 0.74);
    lathe([[0.5, 0.01], [0.52, 0.2], [0.72, 0.225], [0.84, 0.215]], s, 3, 0, 0, 0, 0.8);
    for (const q of [-1, 1]) {
      const l = q < 0 ? 1 : 2, x = q * 0.12;
      lathe([[0.42, 0.13], [0.7, 0.13]], 7, 3, l, x); lathe([[0.3, 0.075], [0.45, 0.1]], 6, 1, l, x); lathe([[0.06, 0.065], [0.31, 0.085]], 6, 4, l, x); lathe([[0, 0.085], [0.07, 0.09], [0.11, 0.04]], 6, 5, l, x, 0.05, 1.7);
      const m = q < 0 ? 3 : 4, ax = q * 0.34; lathe([[1.06, 0.095], [1.32, 0.1], [1.4, 0.04]], 6, 6, m, ax); lathe([[0.74, 0.05], [0.8, 0.065], [1.1, 0.07]], 6, 1, m, ax);
    }
    lathe([[1.43, 0.08], [1.52, 0.09], [1.56, 0.16], [1.66, 0.2], [1.78, 0.18], [1.86, 0.08]], s, 1, 0); lathe([[1.66, 0.19], [1.7, 0.215], [1.82, 0.19], [1.9, 0.1], [1.92, 0.001]], s, 2, 0, 0, -0.035);
  } else {
    lathe([[0, 0.17], [0.66, 0.2]], 5, 3, 0, 0, 0, 0.8); lathe([[0.6, 0.2], [1.2, 0.29], [1.4, 0.2], [1.46, 0.06]], 6, 0, 0, 0, 0, 0.75);
    lathe([[1.42, 0.09], [1.6, 0.2], [1.76, 0.18]], 6, 1, 0); lathe([[1.66, 0.215], [1.82, 0.18], [1.92, 0.001]], 6, 2, 0, 0, -0.03);
    for (const q of [-1, 1]) { const m = q < 0 ? 3 : 4; lathe([[0.76, 0.06], [1.1, 0.08]], 4, 1, m, q * 0.33); lathe([[1.08, 0.09], [1.38, 0.09]], 4, 0, m, q * 0.33); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g;
}
const ROT = 'mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}\n';
function peopleMaterial(crowd, U) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec2 aPart; attribute vec3 aSkin; attribute vec3 aShort; attribute vec3 aTrim; attribute vec4 aAnim; uniform float uTime; uniform vec2 uCheer;\n${ROT}` + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        { float p=aPart.x; vec3 hair=mix(vec3(.018,.012,.01),vec3(.16,.07,.025),step(.72,fract(aSkin.g*57.3)));
        if(p>5.5)vColor.xyz=aTrim; else if(p>4.5)vColor.xyz=vec3(.04,.045,.05); else if(p>3.5)vColor.xyz=aTrim*.9; else if(p>2.5)vColor.xyz=aShort; else if(p>1.5)vColor.xyz=hair; else if(p>.5)vColor.xyz=aSkin; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float l=aPart.y; ${crowd ? `
          float ch=aAnim.y<.5?uCheer.x:uCheer.y; float ph=aAnim.x; float arms=ch*(.8+.2*sin(uTime*9.+ph)); 
          if(l>2.5){ transformed.yz=rot((arms*2.9+.12*sin(uTime*1.7+ph)))*(transformed.yz-vec2(1.34,0.))+vec2(1.34,0.); }
          transformed.x+=transformed.y*.045*sin(uTime*1.5+ph); transformed.y+=.03*sin(uTime*2.3+ph*2.)+ch*.85*abs(sin(uTime*7.+ph));` : `
          float sw=sin(aAnim.x)*aAnim.y;
          if(l>2.5){ float a=(l<3.5?-sw:sw)*.9+aAnim.z*2.8; transformed.yz=rot(a)*(transformed.yz-vec2(1.34,0.))+vec2(1.34,0.); transformed.x*=1.+aAnim.z*.35; }
          else if(l>.5){ float a=(l<1.5?sw:-sw)+(l>1.5?aAnim.w:0.); vec2 q=transformed.yz-vec2(.68,0.); q=rot(a)*q; transformed.yz=q+vec2(.68,0.); }`} }`);
  };
  m.customProgramCacheKey = () => (crowd ? 'crowd' : 'player');
  return m;
}
export const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'];

export class People {
  constructor(max, crowd, time) {
    this.U = { uTime: time, uCheer: { value: new THREE.Vector2() } };
    const g = figureGeo(!crowd); this.mat = peopleMaterial(crowd, this.U);
    for (const [k, n] of [['aSkin', 3], ['aShort', 3], ['aTrim', 3], ['aAnim', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); if (k === 'aAnim') a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this[k] = a; }
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.d = new THREE.Object3D(); this.d.rotation.order = 'YXZ'; this.max = max;
  }
  look(i, shirt, short, trim, skin) { this.mesh.instanceColor.setXYZ(i, ...C(shirt)); this.aShort.setXYZ(i, ...C(short)); this.aTrim.setXYZ(i, ...C(trim)); this.aSkin.setXYZ(i, ...C(skin)); }
  place(i, x, y, z, ry, s = 1, rx = 0, rz = 0) { const d = this.d; d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.setScalar(s); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); }
  flush(all) { this.mesh.instanceMatrix.needsUpdate = true; this.aAnim.needsUpdate = true; if (all) { this.mesh.instanceColor.needsUpdate = this.aShort.needsUpdate = this.aTrim.needsUpdate = this.aSkin.needsUpdate = true; } }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

export class Crowd {
  constructor(time) { this.p = new People(5000, true, time); this.mesh = this.p.mesh; this.mesh.visible = false; this.cheer = [0, 0]; this.p.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage); }
  fill(spots, origin, home, away, frac) {
    const r = rng(1234), f = Math.max(0.05, Math.min(1, frac)), H = [solid(home.primary), solid(home.secondary)], A = [solid(away.primary), solid(away.secondary)], other = ['#f1ede4', '#3b4650', '#c7ccd0', '#8a5a44'];
    let n = 0;
    // Setores mais centrais enchem primeiro, mas sempre com buracos espalhados.
    for (const s of spots) {
      const k = r(), c = r(), q = r(), w = r(); if (k > f || n >= this.p.max) continue;
      const T = s.away ? A : H, shirt = c < 0.66 ? T[0] : c < 0.86 ? T[1] : other[Math.floor(q * 4)], sk = SKINS[Math.floor(w * SKINS.length)];
      this.p.place(n, origin.x + s.x + (q - 0.5) * 0.14, s.y, origin.z + s.z, s.ry + (w - 0.5) * 0.5, 0.92 + q * 0.14); this.p.look(n, mix(shirt, '#000000', q * 0.14), q < 0.5 ? '#33445a' : '#4a4640', T[1], sk); this.p.aAnim.setXYZW(n, w * 6.28 + s.x * 0.25, s.away ? 1 : 0, 0, 0); n++;
    }
    this.mesh.count = n; this.p.flush(true); return n;
  }
  celebrate(team, dur) { this.cheer[team] = Math.max(this.cheer[team], dur); }
  update(dt) { const u = this.p.U.uCheer.value; [0, 1].forEach((i) => { this.cheer[i] = Math.max(0, this.cheer[i] - dt); const t = this.cheer[i] > 0.4 ? 1 : this.cheer[i] / 0.4, k = i ? 'y' : 'x'; u[k] += (t - u[k]) * Math.min(1, dt * 8); }); }
}

/** Sombras de contato, para tudo que se mexe (o mapa de sombras fica estático). */
export class Blobs {
  constructor(max) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 4, 32, 32, 32); k.addColorStop(0, 'rgba(12,28,22,.62)'); k.addColorStop(0.55, 'rgba(12,28,22,.36)'); k.addColorStop(1, 'rgba(12,28,22,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
    this.tex = new THREE.CanvasTexture(c); this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }); const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(q, this.mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1; this.d = new THREE.Object3D();
  }
  place(i, x, y, z, sx, sz = sx) { this.d.position.set(x, y, z); this.d.scale.set(sx, 1, sz); this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix); }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
