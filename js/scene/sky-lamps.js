// Luzes da noite que não são luz de verdade (nenhuma lâmpada a mais no shader de ninguém): halo e poça de luz dos postes do lote e dos refletores do CT,
// janela acesa nos prédios e, nos campos sem refletor (portes 0 e 1), a gambiarra da várzea: varal de lâmpadas em mastro de bambu e farol de carro.
// Nada disto existe até a primeira noite. As luzes vêm anotadas por props.js (lamp, flood) em userData.lights de cada malha montada.
import * as THREE from './three.js';
import { Builder } from './geo.js';
import { STADIUM, FIELD } from './layout.js';
import { car } from './props.js';
import { CAMPO } from './scale.js';

const HALO_V = 'attribute vec2 aS; varying float vW; void main(){ vW = aS.y; vec4 p = modelViewMatrix*vec4(position,1.); p.xyz *= .985; gl_Position = projectionMatrix*p; gl_PointSize = clamp(aS.x*projectionMatrix[1][1]*420./-p.z, 2., 200.); }';
const HALO_F = 'uniform float uK; varying float vW; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q), a = exp(-r*r*5.)*.5+exp(-r*r*42.)*.95; gl_FragColor = vec4(mix(vec3(1.,.86,.58), vec3(.96,.98,1.), vW)*a*uK*smoothstep(1.,.7,r), 1.); }';
const POOL_V = 'attribute vec3 aQ; varying vec3 vQ; void main(){ vQ = aQ; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const POOL_F = 'uniform float uK; varying vec3 vQ; void main(){ float r = dot(vQ.xy, vQ.xy), a = (exp(-r*2.6)+.5*exp(-r*14.))*smoothstep(1.,.5,r); gl_FragColor = vec4(mix(vec3(.66,.47,.2), vec3(.22,.28,.18), vQ.z)*a*uK, 1.); }';
const glowMat = (U, v, f) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: v, fragmentShader: f, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** Janela acesa: o vidro dos prédios (mats.glass) ganha luz própria por cômodo, conforme a noite (mats.sky.glow). Uma recompilação só, na chegada. */
function lightGlass(mats) {
  const m = mats.glass; if (!m || m.userData.sky || !mats.sky) return; m.userData.sky = true; const old = m.onBeforeCompile, glow = mats.sky.glow;
  m.onBeforeCompile = (s, r) => {
    old?.(s, r); s.uniforms.uGlow = glow;
    s.vertexShader = 'varying vec3 vSkyP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkyP = (modelMatrix*vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vSkyP; uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uGlow > .003) { vec3 q = floor(vSkyP*vec3(.31,.4,.31)+.5); float h = fract(sin(dot(q, vec3(12.9898,78.233,37.719)))*43758.5453); totalEmissiveRadiance += (h > .4 ? vec3(1.,.74,.36)*(.5+.5*fract(h*7.3)) : vec3(.10,.13,.2))*uGlow; }');
  };
  m.customProgramCacheKey = () => 'vidro-noite'; m.needsUpdate = true;
}

export class Lamps {
  constructor({ world, mats }) { this.world = world; this.mats = mats; this.U = { uK: { value: 0 } }; this.key = ''; this.k = 0; this.group = new THREE.Group(); this.group.name = 'luzes-da-noite'; this.group.visible = false; world.add(this.group); this.dirty = true; this.raiz = null; this.raizKey = ''; try { lightGlass(mats); } catch (e) { console.warn('Céu: janelas sem luz.', e?.message || e); } }
  /** Algo foi reconstruído (obra, estádio, lote): as luzes são recolhidas de novo na próxima noite. */
  touch() { this.dirty = true; }
  /** Luzes anotadas no lote, nos prédios e no estádio (deste, só os postes: os refletores são dele). → [[x, y, z, tipo, cx, cz]] */
  collect(stadium) {
    const L = [], v = new THREE.Vector3(), c = new THREE.Vector3(), sg = stadium?.group || null; this.world.updateMatrixWorld();
    this.world.traverse((o) => { const list = o.userData?.lights; if (!list) return; let p = o, inStadium = false; for (; p; p = p.parent) { if (p.name === 'perto' || p.name === 'de-perto' || p === this.group) return; if (p === sg) inStadium = true; }
      c.setFromMatrixPosition(o.matrixWorld); for (const [x, y, z, kind] of list) { if (inStadium && kind) continue; v.set(x, y, z).applyMatrix4(o.matrixWorld); L.push([v.x, v.y, v.z, kind, c.x, c.z]); } });
    return L;
  }
  /** Monta halos e poças. raiz: nível do estádio sem refletor (0 ou 1) que pede a gambiarra, ou -1. */
  build(stadium, raiz) {
    // o grupo das luzes cresce junto com o lote na partida em metros (index.js): os pontos são guardados na medida dele, para não crescerem duas vezes
    this.group.updateWorldMatrix(true, false); const inv = this.group.matrixWorld.clone().invert(), w3 = new THREE.Vector3(), real = raiz >= 0 && !!stadium?.real;
    const L = this.collect(stadium).map(([x, y, z, k, cx, cz]) => { w3.set(cx, 0, cz).applyMatrix4(inv); const a = w3.x, c = w3.z; w3.set(x, y, z).applyMatrix4(inv); return [w3.x, w3.y, w3.z, k, a, c]; }), key = JSON.stringify(L.map((q) => q.map((n) => Math.round(n * 10)))) + raiz + (real ? 'r' : ''); this.dirty = false; if (key === this.key) return; this.key = key;
    for (const k of ['halo', 'pool']) if (this[k]) { this[k].geometry.dispose(); this[k].removeFromParent(); this[k] = null; }
    const hp = [], hs = [], pp = [], pq = [], quad = (x, z, rx, rz, y, tone) => { for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pp.push(x + u * rx, y, z + w * rz); pq.push(u, w, tone); } };
    for (const [x, y, z, kind, cx, cz] of L) { hp.push(x, y, z); hs.push(kind ? 2.1 : 1.25, kind ? 1 : 0); if (kind) { const dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz) || 1, r = Math.min(9.5, l * 0.82); quad(x + dx / l * r * 0.72, z + dz / l * r * 0.72, r, r, 0.3, 1); } else quad(x, z, 6.4, 6.4, 0.18, 0); }
    if (real) this.wiresReal(raiz); else if (raiz >= 0) this.wires(raiz, hp, hs, quad); else this.unwire();
    if (!hp.length) return;
    const F = (a, n) => new THREE.Float32BufferAttribute(a, n), H = new THREE.BufferGeometry(); H.setAttribute('position', F(hp, 3)); H.setAttribute('aS', F(hs, 2)); this.halo = new THREE.Points(H, this.hm ||= glowMat(this.U, HALO_V, HALO_F)); this.halo.name = 'halos-do-lote'; this.halo.frustumCulled = false; this.halo.renderOrder = 5;
    const P = new THREE.BufferGeometry(); P.setAttribute('position', F(pp, 3)); P.setAttribute('aQ', F(pq, 3)); this.pool = new THREE.Mesh(P, this.pm ||= glowMat(this.U, POOL_V, POOL_F)); this.pool.name = 'pocas-de-luz-do-lote'; this.pool.frustumCulled = false; this.pool.renderOrder = 1; this.group.add(this.pool, this.halo);
  }
  /** Gambiarra da várzea: varal de lâmpadas em volta do campo, em mastro de bambu, e dois carros de farol aceso atrás do gol. */
  wires(lv, hp, hs, quad) {
    const key = `${lv}`; if (this.raizKey !== key) { this.unwire(); this.raizKey = key; const b = new Builder(19), X = FIELD.a + 1.1, Z = FIELD.b + (lv ? 1.5 : 1.9), H = 4.5, P = [], bulbs = this.bulbs = [];
      const pole = (x, z, lean) => { b.limb([x, 0, z], [x + lean[0], H, z + lean[1]], 0.07, 0.045, '#b08a55', 6); for (let i = 1; i < 5; i++) b.cyl(x + lean[0] * i / 5, H * i / 5, z + lean[1] * i / 5, 0.075, 0.07, 0.03, '#8a6a3f', { seg: 6 }); return [x + lean[0], H - 0.1, z + lean[1]]; };
      for (const sz of [-1, 1]) for (const x of [-X, -X / 3, X / 3, X]) P.push(pole(x, sz * Z, [Math.sign(x) * 0.14 * (Math.abs(x) > X - 1 ? 1 : 0.3), sz * 0.12]));
      const span = (a, c, n, sag) => { let q = a; for (let i = 1; i <= n * 2; i++) { const t = i / (n * 2), p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 4 * t * (1 - t) * sag, a[2] + (c[2] - a[2]) * t]; b.limb(q, p, 0.012, 0.012, '#2b2f33', 3); if (i % 2) { b.limb(p, [p[0], p[1] - 0.16, p[2]], 0.01, 0.01, '#2b2f33', 3); b.blob(p[0], p[1] - 0.24, p[2], 0.085, '#ffd98a', '#fff3c4', { detail: 0, jit: 0, mat: 'glow' }); bulbs.push([p[0], p[1] - 0.24, p[2]]); } q = p; } };
      for (const s of [0, 4]) for (let i = 0; i < 3; i++) span(P[s + i], P[s + i + 1], 4, 0.55); for (const i of [0, 3]) span(P[i], P[i + 4], 7, 0.8);
      const cars = this.cars = lv ? [[X + 5.2, -4.6, Math.PI - 0.25, '#b9482e'], [X + 5.6, 4.2, Math.PI + 0.3, '#d8d2c4']] : [[X + 4.6, -5.2, Math.PI - 0.3, '#8fb0bb'], [X + 5.2, 4.8, Math.PI + 0.35, '#c9a13a']]; for (const [x, z, ry, col] of cars) car(b, x, z, ry, col, 'matte');
      this.raiz = b.build(this.mats, { merge: true }); this.raiz.name = 'gambiarra'; this.raiz.position.set(STADIUM.x, 0, STADIUM.z); this.world.add(this.raiz); this.raiz.visible = this.k > 0.02;
    }
    const ox = STADIUM.x, oz = STADIUM.z; for (const [x, y, z] of this.bulbs) { hp.push(ox + x, y, oz + z); hs.push(0.42, 0); } for (let i = 0; i < this.bulbs.length; i += 2) { const [x, , z] = this.bulbs[i]; quad(ox + x * 0.9, oz + z * 0.86, 6.2, 5.6, 0.36, 0.12); }      // acima do terrão, que tem relevo
    for (const [x, z, ry] of this.cars) { const c = Math.cos(ry), s = -Math.sin(ry); for (const w of [-0.5, 0.5]) { hp.push(ox + x + c * 1.6 - s * w, 0.62, oz + z + s * 1.6 + c * w); hs.push(0.8, 0.7); } quad(ox + x + c * 8.5, oz + z + s * 8.5, 8, 5.2, 0.36, 0.5); }
  }
  /** A gambiarra na partida em metros: varal de lâmpadas na linha da corda (ou do alambrado), do lado de lá e atrás dos gols, e dois carros de farol
   *  aceso. O lado da câmera fica sem varal, para não riscar o quadro; a luz dele cai no campo do mesmo jeito. Traz os próprios halos e poças. */
  wiresReal(lv) {
    const key = `${lv}r`; if (this.raizKey === key) return; this.unwire(); this.raizKey = key; const b = new Builder(19), X = CAMPO.a + 5.7, Z = CAMPO.b + 4.4, H = 6.4, hp = [], hs = [], pp = [], pq = [], r = b.rand.bind(b);
    const quad = (x, z, rx, rz, tone) => { for (const [u, w] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { pp.push(x + u * rx, 0.34, z + w * rz); pq.push(u, w, tone); } };
    const pole = (x, z) => { const dx = Math.sign(x) * 0.12 + (r() - 0.5) * 0.3, dz = Math.sign(z) * 0.12 + (r() - 0.5) * 0.3; b.limb([x, 0, z], [x + dx, H, z + dz], 0.09, 0.05, '#b08a55', 6); for (let i = 1; i < 6; i++) b.cyl(x + dx * i / 6, H * i / 6, z + dz * i / 6, 0.095, 0.09, 0.035, '#8a6a3f', { seg: 6 }); return [x + dx, H - 0.1, z + dz]; };
    const run = (P, q) => { for (let i = 0; i < P.length; i++) { const a = P[i], c = P[i + 1]; if (!c) break; const n = 5, sag = 0.75 + r() * 0.3; let s = a; for (let k = 1; k <= n * 2; k++) { const t = k / (n * 2), p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - 4 * t * (1 - t) * sag, a[2] + (c[2] - a[2]) * t]; b.limb(s, p, 0.014, 0.014, '#2b2f33', 3); s = p; if (k % 2) { b.limb(p, [p[0], p[1] - 0.16, p[2]], 0.012, 0.012, '#2b2f33', 3); b.blob(p[0], p[1] - 0.26, p[2], 0.11, '#ffd98a', '#fff3c4', { detail: 0, jit: 0, mat: 'glow' }); hp.push(p[0], p[1] - 0.26, p[2]); hs.push(0.95, 0); } } quad((a[0] + c[0]) / 2 * q[0], (a[2] + c[2]) / 2 * q[1], q[2], q[3], 0.1); } };
    const row = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), N = row(9, (t) => pole(-X + 2 * X * t, -Z)); run(N, [1, 0.8, 16, 19]); for (const s of [-1, 1]) run([N[s < 0 ? 0 : 9], ...row(4, (t) => pole(s * X, -Z + 13 + (2 * Z - 13) * t))], [0.86, 1, 17, 15]); for (let i = 0; i < 9; i++) quad(-X + (i + 0.5) * 2 * X / 9, Z * 0.78, 16, 19, 0.1);
    for (const [x, z, ry, col] of lv ? [[X + 5.5, -3, Math.PI - 0.12, '#b9482e'], [X + 5.9, 1.6, Math.PI + 0.16, '#d8d2c4']] : [[X + 5, 0, Math.PI - 0.14, '#8fb0bb'], [X + 5.4, 5.6, Math.PI + 0.18, '#c9a13a']]) { b.push(x, 0, z, 0, 0, 0, 1.28); car(b, 0, 0, ry, col, 'matte'); b.pop(); const c = Math.cos(ry), s = -Math.sin(ry); for (const w of [-0.64, 0.64]) { hp.push(x + c * 2.05 - s * w, 0.8, z + s * 2.05 + c * w); hs.push(1.5, 0.7); } quad(x + c * 14, z + s * 14, 13, 7, 0.5); }
    const F = (a, n) => new THREE.Float32BufferAttribute(a, n), g = this.raiz = b.build(this.mats, { merge: true }), HG = new THREE.BufferGeometry(), PG = new THREE.BufferGeometry(); g.name = 'gambiarra-real'; g.position.set(STADIUM.x, 0, STADIUM.z);
    HG.setAttribute('position', F(hp, 3)); HG.setAttribute('aS', F(hs, 2)); PG.setAttribute('position', F(pp, 3)); PG.setAttribute('aQ', F(pq, 3)); const halo = new THREE.Points(HG, this.hm ||= glowMat(this.U, HALO_V, HALO_F)), pool = new THREE.Mesh(PG, this.pr ||= glowMat(this.U, POOL_V, POOL_F.replace('*a*uK', '*a*uK*mix(.28,.75,step(.3,vQ.z))'))); /* a poça do varal é mansa: são muitas, umas por cima das outras */ halo.frustumCulled = pool.frustumCulled = false; halo.renderOrder = 5; pool.renderOrder = 1; pool.material.side = THREE.DoubleSide; g.add(pool, halo); this.world.add(g); g.visible = this.k > 0.02;
  }
  unwire() { if (this.raiz) { this.raiz.traverse((o) => o.geometry?.dispose()); this.raiz.removeFromParent(); this.raiz = null; } this.raizKey = ''; this.bulbs = []; this.cars = []; }
  /** k: quanto as luzes estão acesas (0 a 1). raiz: porte do campo sem refletor em cena, ou -1. Devolve true quando montou algo novo (a sombra precisa refazer). */
  set(k, stadium, raiz = -1) {
    this.k = k; const on = k > 0.02; let made = false; if (on && (this.dirty || raiz !== this.want)) { const had = this.raiz; this.want = raiz; this.build(stadium, raiz); made = had !== this.raiz; }
    this.U.uK.value = k; this.group.visible = on && !!this.halo; if (this.raiz) { const v = on && this.want >= 0; if (this.raiz.visible !== v) { this.raiz.visible = v; made = true; } } return made;
  }
  dispose() { this.unwire(); for (const k of ['halo', 'pool']) this[k]?.geometry.dispose(); this.hm?.dispose(); this.pm?.dispose(); this.pr?.dispose(); this.group.removeFromParent(); }
}
