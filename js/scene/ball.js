// Bola clássica de gomos (12 pretos, 20 brancos), com giro pelo deslocamento e sombra no gramado.
import * as THREE from './three.js';
import { C } from './geo.js';
import { onQuality, quality } from './quality.js';

// No Ultra, cada fatia de um gomo tem a mesma malha triangular até a borda.
// As duas faces vizinhas repartem o lado em terços, sem frestas nem vértices soltos.
// O atributo guarda a posição ao longo da costura, a distância até ela e o tipo de couro.
function panel(L, c, dark, P, K, index) {
  const n = L.length, height = 0.5 / Math.tan(Math.PI / n), leather = !dark ? 0 : c.z > 0.6 && c.y > 0 ? 2 : 1;
  const q = new THREE.Vector3();
  for (let e = 0; e < n; e++) {
    const a = L[e], b = L[(e + 1) % n];
    for (let j = 0; j <= 3; j++) {
      const row = 4 - j, first = P.length / 3;
      for (let i = 0; i < row; i++) {
        q.copy(a).multiplyScalar(3 - j - i).addScaledVector(b, i).addScaledVector(c, j).normalize();
        P.push(q.x, q.y, q.z); K.push((i + j * 0.5) / 3 - 0.5, j * height / 3, leather);
        const v = first + i;
        if (i + 1 < row) index.push(v, v + 1, v + row);
        if (i + 2 < row) index.push(v + 1, v + 1 + row, v + row);
      }
    }
  }
}

function leatherMaterial() {
  const material = new THREE.MeshPhongMaterial({ shininess: 29, specular: 0x353e42 });
  material.userData.ground = { value: 1 };
  material.onBeforeCompile = (s) => {
    s.uniforms.uGround = material.userData.ground;
    const vars = 'varying vec3 vPanel, vHide; varying float vUp;\n';
    s.vertexShader = 'attribute vec3 panel;\n' + vars + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPanel = panel;
      vHide = normal;
      vUp = (mat3(modelMatrix) * normal).y / length(modelMatrix[1].xyz);
    `);
    s.fragmentShader = 'uniform float uGround;\n' + vars + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // A TV vê primeiro a esfera clara. O relevo e o pesponto entram só se houver pixels.
      float d = vPanel.y, u = vPanel.x, ink = step(.5, vPanel.z);
      float px = max(fwidth(d) * .45, .001), widthPx = max(length(dFdx(vHide)), length(dFdy(vHide)));
      float farView = smoothstep(.06, .225, widthPx);
      float closeView = 1. - smoothstep(.012, .063, px);
      float seam = smoothstep(.002 - px, .021 + px, d);
      float turn = (1. - smoothstep(.005, .06 + px, d)) * closeView;
      vec3 slope = dFdx(vViewPosition) * dFdx(d) + dFdy(vViewPosition) * dFdy(d);
      normal = normalize(normal + slope * inversesqrt(max(dot(slope,slope), 1.e-16)) * turn * .42);
      vec3 white = vec3(.965, .951, .899), navy = vec3(.015, .032, .051);
      vec3 leather = mix(white, navy, ink);
      if (closeView > .001) {
        // Pele granulada, filete de cobre nos pentágonos e uma única válvula.
        vec3 p = fract(floor(normalize(vHide) * 134.) * vec3(.1031,.11369,.13787));
        p += dot(p, p.yzx + 19.19);
        float tooth = fract((p.x + p.y) * p.z) - .5;
        float thread = abs(fract(u * 11.) - .5);
        float stitch = (1. - smoothstep(.003, .009 + px, abs(d - .037))) * smoothstep(.09, .27, thread);
        float trim = 1. - smoothstep(.003, .016 + px, abs(d - .095));
        leather = mix(leather, vec3(.73,.414,.12), ink * trim * closeView);
        leather *= 1. + closeView * (.13 * tooth - .5 * stitch);
        leather += vec3(.065,.074,.072) * (ink * stitch * closeView);
        float valve = length(vec2(u, d - .68819));
        if (vPanel.z > 1.5) {
          leather = mix(leather, vec3(.061,.069,.073), (1. - smoothstep(.045, .065 + px, valve)) * closeView);
          leather = mix(leather, vec3(.002), (1. - smoothstep(.022, .036 + px, valve)) * closeView);
        }
        normal = normalize(normal + vec3(tooth, -tooth, 0.) * (.05 * closeView));
      }
      float shade = mix(.27, 1., seam) * (1. - .21 * turn);
      // A parte baixa escurece junto à grama. No alto a luz volta por inteiro.
      shade *= 1. - .77 * uGround * smoothstep(.58, 1., -vUp);
      leather *= mix(shade, 1., farView);
      diffuseColor.rgb = mix(leather, vec3(1., .993, .924), farView * .75);
      specularStrength *= seam * (1. - farView);
      totalEmissiveRadiance += farView * vec3(.35, .34, .30);
    `);
  };
  return material;
}

function ballGeo(r, ultra) {
  const p = (1 + Math.sqrt(5)) / 2, I = []; for (const a of [-1, 1]) for (const b of [-p, p]) I.push([0, a, b], [a, b, 0], [b, 0, a]); const V = I.map((q) => new THREE.Vector3(...q).normalize()), near = (i) => V.map((q, j) => [q.distanceTo(V[i]), j]).filter(([d, j]) => j !== i && d < 1.1).map(([, j]) => j);
  const P = [], K = [], index = [], ink = C('#1d2227'), white = C('#fbfbf6'), seam = C('#8f979d'); const tri = (a, b, c, k) => { for (const q of [a, b, c]) { const n = q.clone().normalize(); P.push(n.x, n.y, n.z); K.push(...k); } };
  const cut = (i, j) => V[i].clone().lerp(V[j], 1 / 3), face = (L, col) => { const c = L.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(L.length), n = L.length; if (ultra) return panel(L, c, col === ink, P, K, index); for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], m = a.clone().add(b).multiplyScalar(0.5), k = 0.94, A = c.clone().lerp(a, k), B = c.clone().lerp(b, k), M = c.clone().lerp(m, k), h = (q) => c.clone().lerp(q, 0.5); tri(c, h(a), h(b), col); for (const [u, v] of [[a, m], [m, b]]) { const U = c.clone().lerp(u, k), W = c.clone().lerp(v, k); tri(h(u), U, W, col); tri(h(u), W, h(v), col); tri(U, u, v, col === ink ? ink : seam); tri(U, v, W, col === ink ? ink : seam); } } };
  const order = (L, ax) => { const u = new THREE.Vector3().subVectors(L[0], ax.clone().multiplyScalar(L[0].dot(ax))).normalize(), w = ax.clone().cross(u); return L.sort((a, b) => Math.atan2(a.dot(w), a.dot(u)) - Math.atan2(b.dot(w), b.dot(u))); };
  for (let i = 0; i < 12; i++) face(order(near(i).map((j) => cut(i, j)), V[i]), ink);
  for (let i = 0; i < 12; i++) for (const j of near(i)) for (const k of near(i)) if (i < j && j < k && near(j).includes(k)) { const L = [cut(i, j), cut(j, i), cut(j, k), cut(k, j), cut(k, i), cut(i, k)]; face(order(L, V[i].clone().add(V[j]).add(V[k]).normalize()), white); }
  const g = new THREE.BufferGeometry(); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.slice(), 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(P.map((q) => q * r), 3)); g.setAttribute(ultra ? 'panel' : 'color', new THREE.Float32BufferAttribute(K, 3)); if (ultra) g.setIndex(index); return g;
}
const soft = (hard) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 2, 32, 32, 31); k.addColorStop(0, 'rgba(8,20,16,1)'); k.addColorStop(hard, 'rgba(8,20,16,.8)'); k.addColorStop(1, 'rgba(8,20,16,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
const ax = new THREE.Vector3(), dq = new THREE.Quaternion();

export class Ball {
  constructor({ radius = 0.2 } = {}) {
    this.radius = radius; this.group = new THREE.Group(); this.group.name = 'bola'; this.surface(quality.ultra); this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
    this.tex = [soft(0.3), soft(0.7)]; this.plane = new THREE.PlaneGeometry(1, 1); this.plane.rotateX(-Math.PI / 2); const M = (map, opacity) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false }); this.mats = [M(this.tex[0], 0.6), M(this.tex[1], 0.3)]; [this.contact, this.sun] = this.mats.map((m) => { const q = new THREE.Mesh(this.plane, m); q.renderOrder = 1; q.frustumCulled = false; return q; });
    this.sunDir = [0.81, -0.88]; this.group.add(this.mesh, this.contact, this.sun); this.d = new THREE.Vector3(); this.spin = new THREE.Vector3(); this.first = true; this.held = false; this.dead = false; this.boost = 1; this.y = radius; this.set(0, radius, 0);
    this.off = onQuality((q) => { if (!this.dead && this.ultra !== q.ultra) this.surface(q.ultra); });
  }
  surface(ultra) {
    this.ultra = ultra;
    this.geo?.dispose(); this.mat?.dispose();
    this.geo = ballGeo(this.radius, ultra);
    this.mat = ultra ? leatherMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    if (this.mesh) {
      this.dx = this.dz = null; this.sun.rotation.y = 0;
      this.mesh.geometry = this.geo; this.mesh.material = this.mat;
      const p = this.mesh.position; this.set(p.x, this.y, p.z);
    }
  }
  /** y é a altura do centro da bola (em repouso: y = radius). */
  set(x, y, z) {
    if (this.dead || !isFinite(x + y + z)) return; const p = this.mesh.position; if (!this.first && Math.hypot(x - p.x, z - p.z) < 3) { this.d.x += x - p.x; this.d.z += z - p.z; } this.first = false; const b = this.boost; this.y = y; p.set(x, y + (b - 1) * this.radius, z);   // com realce a malha sobe o que cresceu: continua apoiada no chão, sem afundar
    const h = Math.max(0, y - this.radius), k = 1 / (1 + h * 0.55), s = this.radius * (2.9 * (0.35 + 0.65 * k)), q = this.radius * 2.15;
    this.contact.position.set(x, 0.045, z); this.contact.scale.set(s * b, 1, s * b);
    if (this.ultra) {
      // A sombra do sol parte do centro, a mancha de contato permanece embaixo.
      const reach = h + this.radius * b, [dx, dz] = this.sunDir;
      this.sun.position.set(x + dx * reach, 0.038, z + dz * reach);
      if (this.dx !== dx || this.dz !== dz) {
        this.dx = dx; this.dz = dz; this.sun.rotation.y = -Math.atan2(dz, dx);
      }
      this.sun.scale.set(q * 1.42 * b, 1, q * 1.08 * b);
      this.mats[1].opacity = 0.4 * k;
      this.mats[0].opacity = 0.84 * k * k;
      this.mat.userData.ground.value = this.radius / (this.radius + h * 4);
    } else {
      this.mats[0].opacity = 0.62 * k * k;
      this.sun.position.set(x + this.sunDir[0] * h, 0.04, z + this.sunDir[1] * h);
      this.sun.scale.set(q * 1.15 * b, 1, q * 1.15 * b);
      this.mats[1].opacity = 0.3 * cl(h * 3);
    }
  }
  /** held: a bola está na mão, no braço ou parada na marca (quem posiciona avisa). Aí ela não rola: nem gira nem herda o giro de antes. */
  update(dt) {
    if (this.dead || !(dt > 0)) return;
    const air = this.mesh.position.y - (this.boost - 1) * this.radius > this.radius * 1.6;
    // Quem põe a bola na marca pode ajustar o centro alguns centímetros ao soltar.
    // Esse último deslocamento da mão não é uma rolada no gramado.
    if (this.ultra && this.fromHand && !air) this.d.set(0, 0, 0);
    this.fromHand = this.held && air;
    if (this.held) { this.d.set(0, 0, 0); this.spin.set(0, 0, 0); return; }
    const l = this.d.length();
    if (l > 1e-5) {
      ax.set(this.d.z, 0, -this.d.x).multiplyScalar(1 / (this.radius * this.boost) / dt);
      if (air && this.side) { ax.multiplyScalar(0.45); ax.y = this.side; }
      // No chão o arco percorrido acompanha a distância rolada. No ar, o efeito
      // entra em segundos, sem depender da frequência de quadros ou da câmera lenta.
      if (this.ultra) this.spin.lerp(ax, air ? 1 - Math.exp(-dt * (this.side ? 20 : 5)) : 1);
      else this.spin.lerp(ax, air ? (this.side ? 0.3 : 0.08) : 0.75);
    } else if (this.ultra) this.spin.multiplyScalar(air ? Math.exp(-dt * 0.6) : 0);
    else this.spin.multiplyScalar(air ? 0.99 : Math.exp(-dt * 12));
    this.d.set(0, 0, 0);
    const w = Math.min(this.ultra ? 54 : 26, this.spin.length());
    if (w > 0.01) { dq.setFromAxisAngle(ax.copy(this.spin).normalize(), w * dt); this.mesh.quaternion.premultiply(dq).normalize(); }
  }
  /** Realce para a câmera (pedido da CÂMERA-TV: no celular em pé a bola da proporção real tem 3 pixels). k de 1 a 3: a malha e as duas sombras crescem k vezes,
   *  com a bola apoiada no mesmo chão. Só o desenho muda: `radius`, a física e o ponto em que o pé encontra a bola continuam os da régua. Quem pede renova
   *  quando quiser; volta a 1 quando a partida para (Match.stop) e quando a bola é escondida. */
  setBoost(k = 1) { k = Number.isFinite(k) ? Math.min(3, Math.max(1, k)) : 1; if (this.dead || k === this.boost) return k; this.boost = k; this.mesh.scale.setScalar(k); const p = this.mesh.position, f = this.first; this.first = true; this.set(p.x, this.y, p.z); this.first = f; return k; }
  setVisible(v) { this.group.visible = !!v; if (!v) this.setBoost(1); }
  dispose() { if (this.dead) return; this.dead = true; this.off(); this.geo.dispose(); this.mat.dispose(); this.plane.dispose(); this.tex.forEach((t) => t.dispose()); this.mats.forEach((m) => m.dispose()); this.group.removeFromParent(); }
}
const cl = (v) => Math.min(1, Math.max(0, v));
