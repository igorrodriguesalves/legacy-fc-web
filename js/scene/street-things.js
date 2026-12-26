// Rua do estádio: o que anda e o que brilha (docs/RUA.md). Carro com bandeira, ônibus do time, carro de som, bicicleta, cavalo da polícia, rotor da catraca,
// guarda-chuva, fumaça e luz. Um modelo por espécie, instanciado, com o movimento feito no shader da cidade (city-mesh.js); nada é criado por quadro.
import * as THREE from './three.js';
import { Mesher, T, col, tone, cityMaterial, cityShadow } from './city-mesh.js';
import { CARS, bus, bike, moto, cart } from './city-near-cars.js';

const PI = Math.PI, ONE = [1, 1, 1], WHITE = '#efeadd', STEEL = '#aeb5b8', DARK = '#23282c', FLUT = 44, ARM = 45, STEP = 46;
/** Uniformes da rua: relógio e brilho da noite vêm da cena; sombra falsa e recorte por célula, que são da cidade, ficam neutros. */
export function streetUniforms(time, glow) {
  const zero = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); zero.needsUpdate = true; const all = (1 << 21) - 1;
  return { uTime: time, uGlow: glow, uShade: { value: zero }, uSun: { value: zero }, uSigns: { value: zero }, uSpan: { value: 460 }, uNear: { value: 1 }, uCells: { value: new Int32Array([all, all]) }, uFocus: { value: new THREE.Vector3(0, 0, 900) }, uMsaa: { value: 1 }, zero };
}
/** Material do que anda: o da cidade, com pano que tremula (44), braço que acena da janela (45), passo que não troca de cor (46) e fumaça tingida e com tamanho (iE.z). */
export function movingMaterial(U, soft) {
  const m = cityMaterial(U, true, { close: true, soft }), f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    f(s, r); s.vertexShader = s.vertexShader.replace('if (mTy == 40.)', `if (mTy == ${FLUT}.) { float a = aUv.x; mR.z += sin(uTime*8.5 - a*4.5 + iB.z*3. + mR.y*1.5)*.17*a; mR.y -= .10*a*a + .05*a*sin(uTime*5.+a*3.); mTy = 0.; } else if (mTy == ${ARM}.) { float a = .5*sin(uTime*6.5 + aUv.x*9.+iB.z), y = mR.y-aUv.y; mR.x += y*sin(a); mR.y = aUv.y+y*cos(a); mTy = 0.; } else if (mTy == ${STEP}.) { float a = .4*sin(uTime*4.2+iB.z)*aUv.x, y = mR.y-aUv.y; mR.x += y*sin(-a); mR.y = aUv.y+y*cos(a); mTy = 0.; }\n if (mTy == 40.)`).replace('vec3 mP = mR*mS;', 'if (iB.w > 1.5 && iB.w < 2.5) mS *= 1.+iE.z; vec3 mP = mR*mS;');
    // Os vidros da frota refletem o céu. Janelas de prédio acesas à noite virariam faróis no para-brisa.
    s.fragmentShader = s.fragmentShader.replace('t == 32.) {', 't == 32.) { c *= vTint;')
      .replace(/t == 18\.\) \{[^}]*\}/, `t == 18.) {
        float faixa = smoothstep(.55,.59,p.y-.32*p.x)*(1.-smoothstep(.61,.67,p.y-.32*p.x));
        c = mix(vec3(.015,.035,.05), vec3(.09,.18,.22), p.y);
        cityGlow += citySky(.38 + .32*p.y) * (.28 + .18*faixa) + vec3(.07,.09,.12)*uGlow*(.2+.6*p.y);
      }`);
  }; m.customProgramCacheKey = () => (soft ? 'rua-fumaca' : 'rua-anda'); return m;
}
/** Sombra do que anda, no rumo do sol de agora. Se o texto do shader da cidade mudar, fica sem sombra em vez de quebrar. */
function movingShadow(U, sun, alpha) {
  const m = cityShadow(U), v = m.vertexShader, f = m.fragmentShader, a = v.replace(/vec2\([-\d.]+,[-\d.]+\)\*max\(0\., q\.y\)/, 'uDir*max(0., q.y)').replace(/viewMatrix\*vec4\(p\.x, [-\d.]+, p\.y, 1\.\)/, 'viewMatrix*modelMatrix*vec4(p.x, uY, p.y, 1.)'), b = f.replace('.44*', 'uAl*1.2*'); if (a === v || b === f || !a.includes('uDir*') || !a.includes('uY,')) { m.dispose(); return null; }
  m.vertexShader = `uniform vec2 uDir; uniform float uY;\n${a}`; m.fragmentShader = `uniform float uAl;\n${b}`; Object.assign(m.uniforms, { uDir: sun, uAl: alpha, uY: { value: -0.1 } }); return m;
}

// ---------- modelos (frente em +x) ----------
/** Bandeira na haste, saindo da janela: a, b são as cores. */
function flag(m, x, y, z, h, w, a, b, lean = 0) { m.quad(x - 0.018, y, z, x + 0.018, y, z, x + 0.018 - lean, y + h, z, x - 0.018 - lean, y + h, z, col('#c9a36a')); const n = 5, F = w * 0.62; for (let i = 0; i < n; i++) for (const [k, c] of [[0, a], [1, b], [2, a]]) { const u = i / n, v = (i + 1) / n, s = m.n, X = x - lean, y0 = y + h - F + (2 - k) * F / 3; m.quad(X - u * w, y0, z, X - v * w, y0, z, X - v * w, y0 + F / 3 + 0.004, z, X - u * w, y0 + F / 3 + 0.004, z, col(c), 1, 1.02, 0); for (let q = s; q < m.n; q++) { m.C[q * 4 + 3] = FLUT; m.U[q * 2] = (m.n - q === 4 || m.n - q === 1) ? u : v; m.U[q * 2 + 1] = 0; } } }
/** Braço para fora da janela, acenando. */
function arm(m, x, y, z, s, sk, shirt) { const n = m.n; m.box(x, y, z, 0.1, 0.34, 0.1, shirt); m.box(x, y + 0.34, z, 0.08, 0.32, 0.08, sk); m.blob(x, y + 0.7, z, 0.06, 0.07, 0.05, sk, sk); for (let i = n; i < m.n; i++) { m.C[i * 4 + 3] = ARM; m.U[i * 2] = s; m.U[i * 2 + 1] = y; } }
/** Meio corpo em cima da carroceria. */
function bust(m, x, y, z, shirt, sk) { m.box(x, y, z, 0.24, 0.52, 0.4, shirt, 0, shirt, 9, 9, 0.03); m.box(x, y + 0.5, z, 0.1, 0.1, 0.1, sk); m.blob(x + 0.01, y + 0.72, z, 0.12, 0.15, 0.12, sk, sk); m.blob(x - 0.02, y + 0.8, z, 0.135, 0.1, 0.135, '#17110d', '#2b1a10'); }
const SK = ['#f1c7a3', '#b97a50', '#8d5836', '#d9a077'];
const MODEL = {
  fan(m, k) { CARS.hatch(m, ONE, T.PAINT, true); flag(m, 0.2, 1.05, 0.74, 1.15, 1.15, k.c1, k.c2, 0.25); flag(m, -0.7, 1.05, -0.74, 1.2, 1.2, k.c2, k.c1, 0.3); arm(m, 0.42, 1.0, 0.74, 1, SK[1], k.c1); arm(m, -0.5, 1.0, 0.72, 2, SK[2], k.c2); },
  van(m, k) { CARS.van(m, ONE, T.PAINT, true); m.box(0.1, 1.78, 0, 2.0, 0.12, 0.9, '#6d7478'); m.box(-0.3, 1.88, 0.1, 1.1, 0.3, 0.6, '#3b5a86'); m.box(0.6, 1.88, -0.1, 0.6, 0.24, 0.5, '#b5463a'); flag(m, 0.9, 1.3, 0.72, 1.4, 1.3, k.c1, k.c2, 0.3); arm(m, 0.3, 1.2, 0.74, 3, SK[0], k.c1); arm(m, -0.5, 1.2, 0.74, 4, SK[2], k.c1); },
  sound(m, k) { CARS.pickup(m, ONE, T.PAINT, true); for (const s of [-1, 1]) { m.box(-1.1, 0.9, s * 0.36, 1.0, 0.95, 0.6, DARK); for (const y of [1.12, 1.56]) for (const q of [-1.38, -0.86]) { m.box(q, y - 0.02, s * 0.67, 0.36, 0.36, 0.02, '#59626a'); m.box(q, y + 0.06, s * 0.69, 0.2, 0.2, 0.02, '#111517'); } } for (const x of [0.1, 0.5]) { m.box(x, 1.48, 0, 0.12, 0.2, 0.12, STEEL); m.box(x + 0.16, 1.56, 0, 0.3, 0.34, 0.5, '#d9dcd8', 0, WHITE, 9, 9, 0.08); } flag(m, -1.75, 1.0, 0.7, 1.7, 1.5, k.c1, k.c2, 0.2); flag(m, -1.75, 1.0, -0.7, 1.7, 1.5, k.c2, k.c1, 0.2); },
  truck(m, k) { CARS.pickup(m, ONE, T.PAINT, true); for (let i = 0; i < 5; i++) { const x = -1.7 + (i % 3) * 0.5, z = i < 3 ? 0.36 : -0.36; bust(m, x, 1.0, z, i % 2 ? k.c2 : k.c1, SK[i % 4]); arm(m, x, 1.42, z + (z > 0 ? 0.24 : -0.24), i, SK[i % 4], i % 2 ? k.c2 : k.c1); } flag(m, -0.4, 1.4, 0.3, 1.9, 1.7, k.c1, k.c2, 0.2); flag(m, -1.75, 1.0, -0.6, 2.1, 1.8, k.c2, k.c1, 0.25); },
  bus(m, k) {
    bus(m, ONE, T.PAINT, true, k.route); const u = k.side, z = 1.09; if (u) for (const s of [-1, 1]) { m.quad(s * -3.68, 0.5, s * z, s * -0.96, 0.5, s * z, s * -0.96, 1.06, s * z, s * -3.68, 1.06, s * z, col(k.c1), 1, 1, T.SIGN, ...u); } m.box(0, 1.18, 0, 7.76, 0.12, 2.2, k.c2); m.box(0, 0.38, 0, 7.76, 0.1, 2.2, k.c2);
    // Moldura central e dois limpadores sobre o vidro inclinado.
    m.box(3.835, 1.32, 0, 0.07, 1.0, 0.04, DARK);
    for (const z of [-0.48, 0.48]) m.quad(3.88, 1.38, z + 0.32, 3.87, 1.51, z - 0.32, 3.87, 1.55, z - 0.32, 3.88, 1.42, z + 0.32, col(DARK));
    for (const [x, s] of [[2.2, 1], [0.7, 1], [-1.4, 1], [-2.6, 1], [1.6, -1], [-0.8, -1]]) arm(m, x, 1.66, s * 1.06, x, SK[(x + 9 | 0) % 4], x > 0 ? k.c1 : k.c2); flag(m, 1.5, 1.7, 1.08, 1.5, 1.7, k.c1, k.c2, 0.35); flag(m, -2.0, 1.7, 1.08, 1.6, 1.8, k.c2, k.c1, 0.4); flag(m, 0.2, 1.7, -1.08, 1.6, 1.8, k.c1, k.c2, 0.4); m.box(3.86, 0.78, 0, 0.03, 0.3, 1.1, WHITE); if (k.plate) m.quad(3.885, 0.8, 0.5, 3.885, 0.8, -0.5, 3.885, 1.06, -0.5, 3.885, 1.06, 0.5, col(WHITE), 1, 1, T.SIGN, ...k.plate);
  },
  bike(m, k) { bike(m, k.c1, 0, true, true); flag(m, -0.62, 0.7, 0, 1.6, 1.1, k.c1, k.c2, 0.1); }, moto(m) { moto(m, ONE, T.PAINT, true, true); }, cart(m, k) { cart(m, k.c1, 0, true, true); flag(m, -1.8, 0.9, 0.5, 1.7, 1.3, k.c1, k.c2, 0.1); },
  /** Cavalaria: cavalo a passo e o policial. */
  horse(m) {
    const B = '#5a3a24', D = tone(B, 0.6), limb = (x, z, s) => { const n = m.n; m.box(x, 0.06, z, 0.13, 0.92, 0.13, B, 0, B, 9, 9, -0.025); m.box(x + 0.02, 0, z, 0.18, 0.1, 0.15, DARK); for (let i = n; i < m.n; i++) { m.C[i * 4 + 3] = STEP; m.U[i * 2] = s; m.U[i * 2 + 1] = 0.98; } }; limb(0.62, 0.16, 1); limb(0.62, -0.16, -1); limb(-0.66, 0.16, -1); limb(-0.66, -0.16, 1);
    m.blob(-0.02, 1.24, 0, 0.98, 0.42, 0.36, D, B); m.blob(-0.62, 1.3, 0, 0.44, 0.44, 0.38, D, B); m.blob(0.62, 1.26, 0, 0.42, 0.46, 0.34, D, B); m.cull = false; for (const s of [1, -1]) m.quad(0.62, 1.2, s * 0.16, 0.98, 1.28, s * 0.14, 1.34, 2.02, s * 0.09, 1.02, 2.08, s * 0.1, col(B), 0.85, 1.05); m.quad(1.02, 2.08, 0.1, 0.62, 1.55, 0.16, 0.62, 1.55, -0.16, 1.02, 2.08, -0.1, col('#1f1611')); m.quad(0.98, 1.28, 0.14, 0.98, 1.28, -0.14, 1.34, 2.02, -0.09, 1.34, 2.02, 0.09, col(B)); m.blob(1.42, 1.94, 0, 0.36, 0.15, 0.13, B, tone(B, 1.2)); m.blob(1.68, 1.86, 0, 0.12, 0.11, 0.1, '#2b1c13', '#3a271b'); for (const s of [-1, 1]) m.box(1.14, 2.06, s * 0.07, 0.06, 0.17, 0.05, B); m.box(1.5, 1.78, 0, 0.05, 0.32, 0.3, '#1c1f21');
    m.quad(-1.02, 1.44, 0.05, -1.02, 1.44, -0.05, -1.24, 0.66, -0.07, -1.24, 0.66, 0.07, col('#1f1611')); m.box(-0.06, 1.6, 0, 0.62, 0.1, 0.56, '#2d3641'); const F = '#39465a', x = -0.06; for (const s of [-1, 1]) { m.box(x + 0.1, 1.08, s * 0.4, 0.2, 0.62, 0.16, '#262d36'); m.box(x + 0.16, 0.86, s * 0.42, 0.32, 0.3, 0.14, '#15191d'); m.box(x + 0.16, 1.98, s * 0.28, 0.34, 0.1, 0.1, F); } m.box(x, 1.66, 0, 0.26, 0.6, 0.42, F, 0, F, 9, 9, -0.02); m.box(x, 1.9, 0, 0.28, 0.12, 0.46, '#d9e04a'); m.blob(x + 0.02, 2.42, 0, 0.125, 0.15, 0.12, SK[1], SK[1]); m.blob(x, 2.52, 0, 0.17, 0.13, 0.17, WHITE, '#ffffff');
  },
  /** Borboleta da catraca: três braços num eixo. */
  rotor(m) { m.cyl(0, 0, 0, 0.05, 0.05, 1.12, '#8d9698', 8, STEEL); m.cyl(0, 0.84, 0, 0.09, 0.09, 0.16, '#59626a', 8, STEEL); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3, c = Math.cos(a), s = Math.sin(a), R = 0.74, w = 0.028; for (const [y0, y1] of [[0.9, 0.955]]) { m.quad(-s * w, y0, c * w, c * R - s * w, y0, s * R + c * w, c * R - s * w, y1, s * R + c * w, -s * w, y1, c * w, col('#eef1f2'), 0.9, 1.1); m.quad(c * R + s * w, y0, s * R - c * w, s * w, y0, -c * w, s * w, y1, -c * w, c * R + s * w, y1, s * R - c * w, col('#eef1f2'), 0.7, 0.9); m.quad(-s * w, y1, c * w, c * R - s * w, y1, s * R + c * w, c * R + s * w, y1, s * R - c * w, s * w, y1, -c * w, col('#ffffff')); } m.blob(c * R, 0.93, s * R, 0.045, 0.045, 0.045, '#e2572b', '#ff7a3a'); } },
  umbrella(m) { m.box(0.2, 1.0, 0.18, 0.025, 1.12, 0.025, DARK); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = (i + 1) / 8 * PI * 2, R = 0.62; m.tri(0.2 + Math.cos(b) * R, 1.96, 0.18 + Math.sin(b) * R, 0.2 + Math.cos(a) * R, 1.96, 0.18 + Math.sin(a) * R, 0.2, 2.2, 0.18, ONE, i % 2 ? 1 : 0.72, 1, T.PAINT); } },
  puff(m) { for (const [x, y, z, s] of [[0, 0, 0, 0.44], [0.2, 0.17, 0.06, 0.3], [-0.16, 0.2, -0.08, 0.27]]) { const n = m.n; m.blob(x, y, z, s, s * 0.86, s, '#ffffff', '#ffffff', 0); for (let i = n; i < m.n; i++) { const X = m.P[i * 3] - x, Y = m.P[i * 3 + 1] - y, Z = m.P[i * 3 + 2] - z, l = Math.hypot(X, Y, Z) || 1; m.N[i * 4] = X / l * 127; m.N[i * 4 + 1] = Y / l * 127; m.N[i * 4 + 2] = Z / l * 127; m.C[i * 4 + 3] = T.PUFF; } } },
};
const MAX = { fan: 7, van: 2, sound: 1, truck: 2, bus: 1, bike: 6, moto: 4, cart: 1, horse: 4, rotor: 8, umbrella: 40, puff: 96 };

export class Fleet {
  constructor(group, U, actors, kit) { this.group = group; this.kit = kit; this.kinds = {}; this.solid = movingMaterial(U, false); this.soft = movingMaterial(U, true); this.shade = movingShadow(U, actors.U.uSun, actors.U.uAlpha); this.pl = new THREE.Vector4(); this.pm = new THREE.Matrix4(); this.time = U.uTime; }
  model(k) {
    const old = this.kinds[k]; if (old) return old; const m = new Mesher(k === 'bus' ? 12000 : 7000); MODEL[k](m, this.kit); const src = m.geometry(), g = new THREE.InstancedBufferGeometry(), n = MAX[k], A = {}; for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index); for (const [a, s] of [['iA', 4], ['iB', 4], ['iC', 3], ['iE', 4]]) g.setAttribute(a, A[a] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const add = (mat, order) => { const q = new THREE.Mesh(g, mat); q.frustumCulled = false; q.name = `rua-${k}`; q.renderOrder = order; this.group.add(q); return q; }, list = [add(k === 'puff' ? this.soft : this.solid, k === 'puff' ? 4 : 0)]; if (k !== 'puff' && k !== 'umbrella' && this.shade) { const s = add(this.shade, 1); s.onBeforeRender = (r, _s, c) => this.plane(r, c, s); list.push(s); } return (this.kinds[k] = { g, A, list, n: 0, max: n });
  }
  plane(r, cam, mesh) { const u = this.shade.uniforms; this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert().transpose(); u.uPlane.value.copy(this.pl.set(0, 1, 0, -(mesh.matrixWorld.elements[13] + u.uY.value)).applyMatrix4(this.pm)); const t = r.getRenderTarget(); if (t) u.uView.value.copy(t.viewport); else r.getCurrentViewport(u.uView.value); this.shade.uniformsNeedUpdate = true; }
  begin() { for (const k in this.kinds) this.kinds[k].n = 0; }
  raw(k, a, b, c, e) { const M = this.model(k); if (M.n >= M.max) return -1; const i = M.n++, q = Array.isArray(c) ? c : col(c); M.A.iA.array.set(a, i * 4); M.A.iB.array.set(b, i * 4); M.A.iC.array[i * 3] = q[0] * q[0]; M.A.iC.array[i * 3 + 1] = q[1] * q[1]; M.A.iC.array[i * 3 + 2] = q[2] * q[2]; M.A.iE.array.set(e, i * 4); return i; }
  /** Veículo em (x, z), no rumo (dx, dz), a `v` metros por segundo (0: parado, e drive() o leva). y: altura da pista. */
  go(k, x, z, dx, dz, v, c, y = -0.12) { return this.raw(k, [x - dx * 40, z - dz * 40, dx, dz], [2000, v, ((40 - this.time.value * v) % 2000 + 2000) % 2000, 0], c, [1950, y, 9999, 0]); }
  /** Rodas seguem a distância percorrida e a carroceria acompanha a tangente da curva. */
  drive(k, i, s, x, z, slope) {
    const M = this.kinds[k]; if (!M || i < 0) return;
    const { iA, iB } = M.A, d = 40 + s, dx = 1 / Math.hypot(1, slope), dz = dx * slope;
    iA.setXYZW(i, x - d * dx, z - d * dz, dx, dz); iB.setZ(i, d);
    iA.needsUpdate = iB.needsUpdate = true;
  }
  /** Peça parada, virada para o ângulo a. */
  fix(k, x, z, a, c = ONE, y = 0) { return this.raw(k, [x, z, Math.cos(a), Math.sin(a)], [1, 0, 0, 3], c, [0, y, 0, 0]); }
  turn(k, i, a) { const M = this.kinds[k]; if (!M || i < 0) return; const A = M.A.iA; A.array[i * 4 + 2] = Math.cos(a); A.array[i * 4 + 3] = Math.sin(a); A.needsUpdate = true; }
  /** Coisa que acompanha quem anda (guarda-chuva): mesmo ponto, rumo e passo. */
  walk(k, x, z, f, v, c) { return this.raw(k, [x, z, Math.sin(f), Math.cos(f)], [900, v, ((-this.time.value * v) % 1800 + 1800) % 1800, 1], c, [0, 0, 0, 0]); }
  /** Coluna de fumaça: n rolos subindo `h` metros. */
  smoke(x, y, z, c, { n = 5, h = 3, v = 0.24, s = 0 } = {}) { for (let i = 0; i < n; i++) this.raw('puff', [x + Math.sin(i * 2.4) * 0.1 * (1 + s), z + Math.cos(i * 2.4) * 0.1 * (1 + s), Math.cos(i * 1.7), Math.sin(i * 1.7)], [h, v, i / n + x * 0.13, 2], c, [0, y, s, 0]); }
  end() { for (const k in this.kinds) { const M = this.kinds[k]; M.g.instanceCount = M.n; for (const a in M.A) M.A[a].needsUpdate = true; for (const q of M.list) q.visible = M.n > 0; } }
  dispose() { for (const k in this.kinds) { this.kinds[k].g.dispose(); for (const q of this.kinds[k].list) q.removeFromParent(); } this.kinds = {}; this.solid.dispose(); this.soft.dispose(); this.shade?.dispose(); }
}

/** Luzes que não iluminam: halo de poste, refletor, sinalizador e brasa, e a poça de luz no chão. Dois desenhos, só quando há o que mostrar. */
export class Glow {
  constructor(group, time, glow) {
    this.U = { uK: glow, uT: time }; const M = (v, f) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: this.U, vertexShader: v, fragmentShader: f }), N = this.max = 40, F = (n) => new THREE.BufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage); this.n = 0; this.p = 0; this.glow = glow;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', F(3)); g.setAttribute('aC', F(3)); g.setAttribute('aS', F(2)); this.halo = new THREE.Points(g, M('attribute vec3 aC; attribute vec2 aS; uniform float uK; uniform float uT; varying vec3 vC; void main(){ float live = aS.y > .5 ? .72+.28*sin(uT*23.+position.x*7.)*sin(uT*17.+position.z*5.) : uK; vC = aC*live; vec4 p = modelViewMatrix*vec4(position, 1.); p.xyz *= .985; gl_Position = projectionMatrix*p; gl_PointSize = live < .01 ? 0. : clamp(aS.x*projectionMatrix[1][1]*420./-p.z, 2., 260.); }', 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q); gl_FragColor = vec4(vC*(exp(-r*r*5.)*.5+exp(-r*r*42.)*.95)*smoothstep(1., .7, r), 1.); }')); this.halo.frustumCulled = false; this.halo.renderOrder = 6; this.halo.name = 'rua-luzes';
    const q = this.q = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2); this.pool = new THREE.InstancedMesh(q, M('varying vec2 vQ; varying vec3 vC; void main(){ vQ = position.xz; vC = instanceColor; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }', 'varying vec2 vQ; varying vec3 vC; uniform float uK; void main(){ float r = dot(vQ, vQ); gl_FragColor = vec4(vC*(exp(-r*2.6)+.4*exp(-r*12.))*smoothstep(1., .5, r)*uK, 1.); }'), N); this.pool.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.pool.frustumCulled = false; this.pool.renderOrder = 2; this.pool.name = 'rua-pocas'; group.add(this.halo, this.pool); this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  begin() { this.n = this.p = 0; }
  /** kind 1: chama viva, brilha de dia também. */
  add(x, y, z, size, c, kind = 0) { if (this.n >= this.max) return; const i = this.n++, A = this.g.attributes; this.c.set(c); A.position.setXYZ(i, x, y, z); A.aC.setXYZ(i, this.c.r, this.c.g, this.c.b); A.aS.setXY(i, size, kind); }
  spot(x, z, r, c, k = 0.7) { if (this.p >= this.max) return; const i = this.p++, o = this.o; o.position.set(x, 0.03, z); o.scale.set(r, 1, r); o.updateMatrix(); this.pool.setMatrixAt(i, o.matrix); this.c.set(c).multiplyScalar(k); this.pool.setColorAt(i, this.c); }
  end() { this.g.setDrawRange(0, this.n); for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true; this.pool.count = this.p; this.pool.instanceMatrix.needsUpdate = this.pool.instanceColor.needsUpdate = true; this.night(); }
  /** De dia, as poças não são desenhadas. */
  night() { this.pool.visible = this.p > 0 && this.glow.value > 0.02; this.halo.visible = this.n > 0; }
  dispose() { this.g.dispose(); this.halo.material.dispose(); this.halo.removeFromParent(); this.q.dispose(); this.pool.material.dispose(); this.pool.dispose(); this.pool.removeFromParent(); }
}
