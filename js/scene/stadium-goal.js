// As traves. De cima: tubo simples na malha do estádio. De perto: tubo redondo, joelho, ganchos e o suporte de trás.
// A rede que se vê de perto é de keyplays-fx.js (classe Net); a de longe é a malha 'net' dentro de cada grupo de stadium.nets. Medidas do vão e do fundo: as de GOAL, iguais nas duas redes e na física da bola.
import * as THREE from './three.js';
import { C, rng } from './geo.js';
import { MAQUETE } from './scale.js';
import { STEEL } from './props.js';
import { beam } from './stadium-kit.js';
import { onQuality, quality } from './quality.js';

const PI = Math.PI;
export const GOAL = MAQUETE.goal;                  // o gol da MAQUETE: meia-largura a, altura h, base y, fundo em cima t, fundo embaixo d, raio da trave r. O da partida é CAMPO.goal (scale.js)

// ---- Tubos lisos: normal suave, uma malha só para tudo que é cano, corda e mastro.
export class Tubes {
  constructor(seed = 3) { this.p = []; this.n = []; this.c = []; this.rand = rng(seed); }
  /** Tubo ao longo dos pontos. r: raio, ou função do comprimento; col: cor, ou função (comprimento, ângulo, i) → cor. */
  run(P, r, col, seg = 10, cap = true) {
    const V = P.map((q) => new THREE.Vector3(...q)), N = V.length, T = V.map((q, i) => V[Math.min(N - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize()), up = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = up.sub(T[0].clone().multiplyScalar(up.dot(T[0]))).normalize(), R = []; let L = 0; const w = new THREE.Vector3(), k = (l, a, i) => C(typeof col === 'function' ? col(l, a, i) : col);
    V.forEach((q, i) => { if (i) { L += q.distanceTo(V[i - 1]); u.sub(T[i].clone().multiplyScalar(u.dot(T[i]))).normalize(); } w.crossVectors(T[i], u); const rr = typeof r === 'function' ? r(L, i) : r, ring = []; for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, c = Math.cos(a), s = Math.sin(a), n = [u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s]; ring.push([[q.x + n[0] * rr, q.y + n[1] * rr, q.z + n[2] * rr], n, k(L, a, i)]); } R.push(ring); });
    const put = (v) => { this.p.push(...v[0]); this.n.push(...v[1]); this.c.push(...v[2]); }; for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const A = R[i][j], B = R[i][j + 1], D = R[i + 1][j + 1], E = R[i + 1][j]; put(A); put(B); put(D); put(A); put(D); put(E); }
    if (cap) for (const [i, s] of [[0, -1], [N - 1, 1]]) { const m = [T[i].x * s, T[i].y * s, T[i].z * s], o = [[V[i].x, V[i].y, V[i].z], m, R[i][0][2]]; for (let j = 0; j < seg; j++) { put(o); put([R[i][j + (s < 0 ? 1 : 0)][0], m, R[i][j][2]]); put([R[i][j + (s < 0 ? 0 : 1)][0], m, R[i][j][2]]); } } return this;
  }
  mesh(mat, cast = false) { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.name = 'tubos';
    if (this.posts) g.addEventListener('dispose', finishGoal([m], enamel));
    return m; }
}

// ---- De cima
/** Traves e suportes no construtor do estádio, no trecho que some de perto. s: +1 gol da direita. */
export function farFrame(b, s, R = MAQUETE) { const { a, h, y, t, d, r } = R.goal, col = '#ffffff', o = { seg: R.real ? 7 : 5, ao: 0, cap: false }, st = R.real ? 0.05 : 0.09; b.push(s * R.a, y, 0, s > 0 ? 0 : PI); for (const q of [-a, a]) { b.cyl(0, 0, q, r, r, h, col, o); beam(b, [0, h, q], [t, h, q], st, st, STEEL); beam(b, [t, h, q], [d, 0, q], st, st, STEEL); } b.push(0, h, -a - 0.1, 0, PI / 2); b.cyl(0, 0, 0, r, r, 2 * a + 0.2, col, o); b.pop(); b.pop(); }
export function farNet(gb, R = MAQUETE) { const { a, h, y, t, d } = R.goal, m = R.real ? 0.2 : 0.25; gb.push(0, y, 0); gb.net([0, h, -a], [0, h, a], [t, h, a], [t, h, -a], '#ffffff', m); gb.net([d, 0, -a], [d, 0, a], [t, h, a], [t, h, -a], '#ffffff', m); for (const q of [-a, a]) gb.net([0, 0, q], [d, 0, q], [t, h, q], [0, h, q], '#ffffff', m); gb.pop(); }

// ---- De perto
/** Suporte por nível: 'stay' é o ferro soldado de sempre; 'pole', estaca atrás com a corda esticada. */
const BACK = [null, 'stay', 'stay', 'pole', 'pole', 'pole', 'pole'];
const RUST = ['#7d4a2c', '#94592f', '#6a4431'];
/** Traves de perto, com pintura descascada na várzea. */
export function nearFrame(T, s, lv, c1, U = MAQUETE) {
  if (U.real) T.posts = true;
  const { a, h, y, t, d } = U.goal, back = BACK[lv], x0 = s * U.a, r = U.real ? U.goal.r : lv === 1 ? 0.072 : 0.078, top = y + h, W = (x, yy, z) => [x0 + s * x, yy, z], P = [], e = 0.055, step = lv === 1 ? 0.11 : 9, add = (A, B) => { const n = Math.max(1, Math.round(Math.hypot(A[1] - B[1], A[2] - B[2]) / step)); for (let i = 0; i < n; i++) P.push(A.map((v, k) => v + (B[k] - v) * i / n)); };
  add(W(0, 0.02, -a), W(0, top - e, -a)); add(W(0, top - e, -a), W(0, top - e * 0.3, -a + e * 0.3)); add(W(0, top - e * 0.3, -a + e * 0.3), W(0, top, -a + e)); add(W(0, top, -a + e), W(0, top, a - e)); add(W(0, top, a - e), W(0, top - e * 0.3, a - e * 0.3)); add(W(0, top - e * 0.3, a - e * 0.3), W(0, top - e, a)); add(W(0, top - e, a), W(0, 0.02, a)); P.push(W(0, 0.02, a));
  const R = T.rand, old = new Map(), white = [0.93, 0.93, 0.9], peel = (l, q, i) => { const j = Math.round(q / (PI * 2) * 14) % 14, k = `${i}|${j}`; if (!old.has(k)) { const near = P[i][1] < 0.45 ? 0.36 : 0.13, up = old.get(`${i - 1}|${j}`), side = old.get(`${i}|${(j + 13) % 14}`), stay = (up?.rust || side?.rust) ? 0.3 : 0; old.set(k, { rust: R() < near * 0.45 + stay, t: R() }); } const o = old.get(k); return o.rust ? RUST[Math.floor(o.t * 3)] : white.map((v) => v * (0.86 + o.t * 0.12)); };
  T.run(P, r, lv === 1 ? peel : '#ffffff', lv === 1 ? 14 : 20, false);
  for (const q of [-a, a]) { T.run([W(0, 0.05, q), W(0, 0.115, q)], r + 0.022, lv === 1 ? '#8d8674' : lv > 3 ? '#23292d' : '#b9bdb8', 16); if (lv === 1) for (const [yy, c] of [[1.32, '#2a2f33'], [0.62, '#c9402f']]) T.run([W(0, yy + (q > 0 ? 0.12 : 0), q), W(0, yy + 0.07 + (q > 0 ? 0.12 : 0), q)], r + 0.006, c, 14, false); }
  for (let i = 0; i <= 20; i++) T.run([W(0.06, top - 0.02, -a + 0.08 + i * (2 * a - 0.16) / 20), W(0.1, top - 0.035, -a + 0.08 + i * (2 * a - 0.16) / 20)], 0.011, '#e9ece9', 5, false); // ganchos da rede
  const iron = lv === 1 ? '#8a7a68' : lv < 4 ? '#e6e9e6' : '#dfe4e4';
  if (back === 'stay') for (const q of [-a, a]) { T.run([W(0, top, q), W(t - 0.06, top, q), W(t, top - 0.05, q), W(d, 0.06, q)], 0.027, lv === 1 ? (l) => (Math.sin(l * 9 + q) > 0.55 ? RUST[1] : '#c9c6bb') : iron, 10); T.run([W(0, 0.95, q), W(d - (d - t) * 0.95 / h, 0.98, q)], 0.018, iron, 7); } else for (const q of [-1, 1]) {
    const px = d + 0.22, pz = q * (a + 0.34), H = top + 0.3, pole = lv > 3 ? '#2b3238' : '#e6e9e6'; T.run([W(px, 0.03, pz), W(px, H, pz)], 0.034, pole, 12); T.run([W(px, 0.05, pz), W(px, 0.14, pz)], 0.06, '#3a4147', 12); T.run([W(px, H, pz), W(px, H + 0.05, pz)], 0.044, lv > 3 ? c1 : '#c9d1d6', 12); // estaca fora da rede, com a corda esticada
    T.run([W(px, H - 0.06, pz), W(t, top - 0.02, q * a)], 0.0085, '#f4f4ee', 5, false); T.run([W(px, 0.9, pz), W(d - 0.06, 0.55, q * a)], 0.0075, '#f4f4ee', 5, false); }
  T.run([W(d, 0.075, -a), W(d, 0.075, a)], lv > 3 ? 0.02 : 0.014, lv > 3 ? '#c9d1d6' : '#e8e6da', 8); for (const q of [-a, a]) T.run([W(0.04, 0.075, q), W(d, 0.075, q)], lv > 3 ? 0.02 : 0.012, lv > 3 ? '#c9d1d6' : '#e8e6da', 8, false);
}
/** Traves de pau do terreno herdado: tronco torto, casca, nó e amarração de corda. */
export function logFrame(T, s, U = MAQUETE) {
  const a = U.real ? U.goal.a - 0.05 : 2.4, h = U.real ? U.goal.h - 0.07 : 1.95, y = 0.05, wonky = s > 0 ? 1 : -0.7, R = T.rand, W = (x, yy, z) => [s * U.a + s * x, y + yy, s * z], bark = ['#8a6038', '#a3764a', '#7a5230', '#b08352', '#94693f'];
  const log = (A, B, r0, r1, bow) => { const n = 13, P = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, k = Math.sin(u * PI) * bow; return W(A[0] + (B[0] - A[0]) * u + k * 0.4, A[1] + (B[1] - A[1]) * u + (Math.abs(A[1] - B[1]) < 1 ? -k : 0), A[2] + (B[2] - A[2]) * u + (Math.abs(A[1] - B[1]) < 1 ? 0 : k)); }), knob = Array.from({ length: n + 1 }, () => R()); T.run(P, (l, i) => (r0 + (r1 - r0) * i / n) * (0.93 + knob[i] * 0.17), (l, q, i) => bark[(Math.round(q * 2.2) * 3 + (i >> 2) + Math.floor(knob[i] * 2)) % 5], 11); };
  const L = [wonky * 0.2, h, -a + wonky * 0.15], Q = [-wonky * 0.15, h - wonky * 0.12, a + wonky * 0.2]; log([0, -0.05, -a], [L[0], L[1] + 0.12, L[2]], 0.1, 0.08, 0.05); log([0, -0.05, a], [Q[0], Q[1] + 0.1, Q[2]], 0.095, 0.082, -0.06); log([L[0] - 0.12, L[1], L[2] - 0.28], [Q[0] - 0.12, Q[1], Q[2] + 0.3], 0.085, 0.07, 0.05);
  for (const E of [L, Q]) for (let i = 0; i < 5; i++) { const k = (i - 2) * 0.028, t = i % 2 ? 1 : -1; T.run([W(E[0] - 0.24, E[1] - 0.05 * t + k, E[2] - 0.09), W(E[0] - 0.02, E[1] + k, E[2] - 0.115), W(E[0] + 0.12, E[1] + 0.04 * t + k, E[2]), W(E[0] - 0.02, E[1] - k, E[2] + 0.115), W(E[0] - 0.24, E[1] + 0.05 * t + k, E[2] + 0.09)], 0.012, '#d9c9a0', 5, false); }
}

// Um material por par de traves. O detalhe só nasce no Ultra e sai junto com o gol.
function finishGoal(meshes, build) {
  const base = meshes[0].material;
  let mat;
  const reset = () => {
    if (!mat) return;
    for (const mesh of meshes) mesh.material = base;
    mat.map?.dispose(); mat.dispose(); mat = null;
  };
  const set = () => {
    if (!quality.ultra) { reset(); return; }
    if (mat) return;
    mat = build(base);
    for (const mesh of meshes) mesh.material = mat;
  };
  set(); const off = onQuality(set);
  return () => { off(); reset(); };
}

function enamel() {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 46, specular: 0x878c8e });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vColor.rgb *= mix(vec3(.52,.55,.45),vec3(1.),smoothstep(.05,.34,position.y));`);
  };
  return m;
}

/** Malha tramada. Oito pontas da repetição fecham nos mesmos nós. A rede da
 * transmissão usa uma célula por UV e a animada usa quatro. Mantemos as duas escalas. */
export function finishNet(meshes, fine = false) {
  if (!meshes.length) return () => {};
  return finishGoal(meshes, base => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    const point = (i, j) => [i * 128 + 4 * Math.sin(j * PI / 2), j * 128 + 5 * Math.sin(i * PI / 2)];
    g.lineCap = 'round';
    for (const [d, w, color] of [[2,15,'#899aa4'], [0,12,'#f2f5ec'], [-3,5,'#ffffff']]) {
      g.strokeStyle = color; g.lineWidth = w; g.beginPath();
      for (let i = 0; i <= 4; i++) for (let j = -1; j <= 4; j++) {
        const [x,y] = point(i,j), [xx,yy] = point(i,j+1);
        g.moveTo(x+d,y); g.quadraticCurveTo((x+xx)/2+d-2,(y+yy)/2,xx+d,yy);
        const [u,v] = point(j,i), [uu,vv] = point(j+1,i);
        g.moveTo(u,v+d); g.quadraticCurveTo((u+uu)/2,(v+vv)/2+d+5,uu,vv+d);
      }
      g.stroke();
    }
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const [x,y] = point(i,j);
      for (const [d, r, color] of [[1,14,'#93a5af'],[-2,12,'#fffef9']]) {
        g.fillStyle = color; g.beginPath(); g.ellipse(x+d,y+d,r,r*.81,(i+j)%2 ? .7 : -.7,0,2*PI); g.fill();
      }
    }
    const m = base.clone(), tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (!fine) tex.repeat.set(.25, .25);
    tex.anisotropy = 8; m.map = tex; m.opacity = fine ? .98 : .83;
    return m;
  });
}
