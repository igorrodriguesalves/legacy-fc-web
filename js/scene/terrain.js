// O lote do clube, assentado na cidade: gramado, rua, calçadas, cerca, portão, árvores e o monumento ao pai.
// O chão acompanha o nível do estádio, como a cidade em volta (city-plan.js): 0 sítio e estrada de terra, 1 vila e paralelepípedo, 2 em diante asfalto.
import * as THREE from './three.js';
import { Builder, shade, rectPoly, roundRect, circlePoly, rng } from './geo.js';
import { LOT, GATE, PLAZA, PLOTS, IDS, halfWidthAt, outline } from './layout.js';
import { makeNature } from './nature.js';
import { makeNear } from './terrain-near.js';
import { lamp, bench, car, figure, ball, planter, solid, INK, CREAM, line } from './props.js';

const PATH = '#dccba8', EDGE = '#efe4cc';

/** Medidas da frente: calçada, rua, canteiro, avenida da cidade (z = 60). `end` é onde a rua encontra as avenidas laterais (x = ±50). */
const ROAD = { walk: 47.4, a: 48.6, b: 54 }, FRONT = (lv) => (lv ? 57.55 : 58), END = (lv) => (lv ? 46.75 : 47.4);
/** Chão do lote: fundo arredondado, frente reta que vai até as três avenidas. */
const ground = (lv) => { if (!lv) return [[END(0), FRONT(0)], [END(0), 40], ...outline(-1.7).slice(1, -1), [-END(0), 40], [-END(0), FRONT(0)]]; const O = outline(0, FRONT(lv)), e = END(lv), z = FRONT(lv), k = ROAD.walk; return [[e, z], [e, k], [LOT.hw, k], ...O.slice(1, -1), [-LOT.hw, k], [-e, k], [-e, z]]; };

const TW = 96, TD = 118, TZ = 1;   // área coberta pela textura do gramado
/** Textura do chão: pasto (0), campo roçado (1) ou gramado cortado em faixas (2 em diante). */
function grassTexture(lv) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 944; const g = c.getContext('2d'), r = rng(4), W = 768, H = 944;
  g.fillStyle = [PASTURE, '#87a952', '#84ad52'][Math.min(2, lv)]; g.fillRect(0, 0, W, H);
  if (lv) { g.save(); g.translate(W / 2, H / 2); const k = lv > 1 ? 1 : 0.4; for (let i = -20; i < 20; i++) { g.fillStyle = i % 2 ? `rgba(255,255,200,${0.07 * k})` : `rgba(10,60,30,${0.075 * k})`; g.fillRect(-900, i * 40, 1800, 40); } g.restore(); }
  const blot = (n, q0, q1, cols, a) => { for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, q = q0 + r() * q1, k = g.createRadialGradient(x, y, 0, x, y, q), t = cols[(r() * cols.length) | 0]; k.addColorStop(0, `rgba(${t},${a})`); k.addColorStop(1, `rgba(${t},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } };
  if (lv) blot(260, 20, 70, ['40,95,40', '215,205,95'], 0.13); else { blot(150, 30, 90, ['88,132,58', '186,176,100', '120,150,78'], 0.2); blot(70, 8, 26, ['176,140,92', '184,170,104'], 0.34); }
  const n = lv ? 2600 : 5200; for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,90,35,.25)' : lv ? 'rgba(225,235,140,.25)' : 'rgba(222,206,120,.3)'; g.fillRect(r() * W, r() * H, 1.6, lv ? 3 : 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Paralelepípedo, no mesmo tamanho de pedra das ruas da vila (city-mesh.js). */
function cobbleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(9), n = 6, w = 256 / n; g.fillStyle = '#7f786d'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { const k = 146 + r() * 26, q = (k0) => Math.round(k * k0); if (i === n - 1 && j % 2) continue; g.fillStyle = `rgb(${q(1.03)},${q(0.98)},${q(0.9)})`; for (const o of i < 0 ? (j % 2 ? [0, 256] : []) : [0]) g.fillRect((i + (j % 2) / 2) * w + 3 + o, j * w + 3, w - 6, w - 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.3 / n, 1.7 / n); t.anisotropy = 8; return t;
}

const DIRT = '#b8926a', TRAIL = '#c3a077', PASTURE = '#8eac65';   // os mesmos tons do chão da cidade, já com a correção do material dela
/** Trilha de terra de beira incerta, entre dois pontos. */
function trail(b, x0, z0, x1, z1, w, y, col, wob = 0.35) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(2, Math.round(L / 2.6)), nx = -dz / L, nz = dx / L, A = [], B = [];
  for (let i = 0; i <= n; i++) { const t = i / n, m = Math.sin(t * 5 + x0) * wob * (i && i < n ? 1 : 0), p = (k) => [x0 + dx * t + nx * (m + k), z0 + dz * t + nz * (m + k)]; A.push(p(w / 2 + (b.rand() - 0.5) * wob)); B.unshift(p(-w / 2 - (b.rand() - 0.5) * wob)); }
  b.flat([...A, ...B], y, col);
}
/** Rampa curta do nível da rua do lote ao da avenida da cidade. ax: 'x' (pontas) ou 'z' (saída da frente). */
function ramp(b, ax, s, p, q0, q1, y0, y1, col) { const k = p + s * 1.35; if (ax === 'x') b.flat(rectPoly(p, (q0 + q1) / 2, 0.02, q1 - q0), y0, col); const P = ax === 'x' ? [[p, y0, q0], [p, y0, q1], [k, y1, q1], [k, y1, q0]] : [[q1, y0, p], [q0, y0, p], [q0, y1, k], [q1, y1, k]]; b.quad(...(s > 0 ? P : P.reverse()), col, 'flat'); }

/** Rua da frente, de avenida a avenida, com a saída em frente ao portão. Devolve o piso de pedra, quando é de paralelepípedo. */
function street(b, lv, H) {
  const { walk, a, b: z1 } = ROAD, e = END(lv), F = FRONT(lv), gx = GATE.x, half = 4.2, stone = lv === 1, road = '#5e656b', mid = (a + z1) / 2, box = (x0, x1, z, h, w, c, o) => b.box((x0 + x1) / 2, 0, z, x1 - x0, h, w, c, { r: 0, ...o });
  if (!lv) { // estradinha de sítio: dois trilhos de roda, capim no meio, e a boca para a estrada
    trail(b, -e, mid, e, mid, 4.6, 0.012, DIRT, 0.5); for (const s of [-1, 1]) { trail(b, -e, mid + s * 1.15, e, mid + s * 1.15, 1, 0.032, '#ab8258', 0.22); ramp(b, 'x', s, s * e, mid - 2.2, mid + 2.2, 0.012, -0.1, DIRT); }
    for (let x = -44; x < 45; x += 2.3) if (Math.abs(x - gx) > 4 && (x < -9 || x > 3) && b.rand() < 0.8) b.patch(x, mid + (b.rand() - 0.5) * 0.3, 0.42, 0.04, b.rand() < 0.5 ? '#8fa155' : '#9c9f58', 2.2, 7);
    b.flat([[gx - 2.4, 52.6], [gx + 2.4, 52.6], [gx + 3.4, 55.4], [gx + 5.4, F], [gx - 5.4, F], [gx - 3.4, 55.4]], 0.018, DIRT); ramp(b, 'z', 1, F, gx - 5.4, gx + 5.4, 0.018, -0.1, DIRT); trail(b, gx, 53, gx, 40, 3.4, 0.025, DIRT, 0.4);
    b.patch(-3.4, mid, 2.7, 0.037, '#c79a68', 1.9, 11); b.patch(24, 52.1, 0.62, 0.045, '#86a3a0', 2, 9); b.patch(-27.5, 50.3, 0.5, 0.045, '#86a3a0', 1.8, 9);
    // Capim que avança sobre a trilha em volta do campo, para ela não parecer calçada.
    const R = roundRect(0, -3, 62, 50.8, 13, 9); for (let i = 0; i < R.length; i++) { const [px, pz] = R[i], [qx, qz] = R[(i + 1) % R.length], L = Math.hypot(qx - px, qz - pz), n = Math.max(1, Math.round(L / 2.4)); for (let k = 0; k < n; k++) { if (b.rand() < 0.3) continue; const t = (k + b.rand()) / n, s = b.rand() < 0.5 ? -1 : 1, o = s * (0.75 + b.rand() * 0.35); b.patch(px + (qx - px) * t + (qz - pz) / L * o, pz + (qz - pz) * t - (qx - px) / L * o, 0.36 + b.rand() * 0.3, 0.07, b.rand() < 0.5 ? '#8ba65c' : '#93a75a', 1.3, 6); } } return null;
  }
  const side = lv < 2 ? '#cbb68c' : '#cfc7b7', walkC = lv < 2 ? '#cfbb93' : '#d9d2c4', curb = lv < 2 ? '#f1ede2' : '#eee8da', paint = '#f3f1ea';
  b.flat(rectPoly(0, (walk + a) / 2, e * 2, a - walk), 0.05, walkC); b.flat(rectPoly(0, 54.6, e * 2, 1.2), 0.05, walkC); for (const s of [-1, 1]) b.flat(rectPoly(s * 45.75, 40.2, 1.5, 14.4), -0.04, side);
  if (!stone) { b.flat(rectPoly(0, mid, e * 2, z1 - a), 0.03, road); b.flat(rectPoly(gx, (z1 + F) / 2, half * 2, F - z1), 0.055, road); }
  for (const s of [-1, 1]) if (!stone) ramp(b, 'x', s, s * e, a, z1, 0.03, -0.036, road); if (!stone) ramp(b, 'z', 1, F, gx - half, gx + half, 0.055, -0.07, road);
  // Meio-fio (na vila, caiado) e o canteiro entre a rua e a avenida, aberto em frente ao portão.
  box(-e, e, a, 0.16, 0.22, curb); for (const [p, q] of [[-e, gx - half], [gx + half, e]]) {
    box(p, q, z1, 0.16, 0.22, curb); box(p, q, F - 0.11, 0.16, 0.22, curb); if (lv < 2) continue;
    box(p + 0.5, q - 0.5, 55.35, 0.2, 0.16, '#d8d0c0'); b.flat(rectPoly((p + q) / 2, 56.4, q - p - 1, 1.95), 0.1, '#7fa850'); for (let x = p + 2.4; x < q - 1.6; x += 5.2) H.push([x, 56.4, 3.2, 0, 0.62, 0.85]) && b.prism(rectPoly(x, 56.4, 3.2, 0.85, 0.2), 0.08, 0.62, '#4f8a3c', { bevel: 0.12, top: '#79ad4d', ao: 0.35 });
  }
  if (!stone) { for (let x = -44.6; x < 44; x += 3.4) if (Math.abs(x + 0.85 - gx) > 4.4) line(b, x, mid, x + 1.7, mid, 0.2, 0.05, '#f6e9b8'); for (let i = 0; i < 6; i++) line(b, gx - 2.3, a + 0.52 + i * 0.87, gx + 2.3, a + 0.52 + i * 0.87, 0.46, 0.06, paint); line(b, gx - half + 0.3, F - 0.75, gx - 0.3, F - 0.75, 0.32, 0.07, paint); return null; }
  // Paralelepípedo: pista, saída e as rampas até as avenidas, numa malha só.
  const K = 1.35, S = [rectPoly(0, mid, e * 2, z1 - a), rectPoly(gx, (z1 + F) / 2, half * 2, F - z1), rectPoly(gx, F + K / 2, half * 2, K), ...[-1, 1].map((q) => rectPoly(q * (e + K / 2), mid, K, z1 - a))].map((q) => new THREE.Shape(q.map(([x, z]) => new THREE.Vector2(x, -z)))), g = new THREE.ShapeGeometry(S), P = g.attributes.position;
  g.rotateX(-Math.PI / 2); for (let i = 0; i < P.count; i++) P.setY(i, Math.abs(P.getX(i)) > e + 0.5 ? -0.036 : P.getZ(i) > F + 0.5 ? -0.09 : 0.03); return g;
}

/** Pontos igualmente espaçados ao longo de uma linha quebrada. */
const spaced = (pts, gap) => { const Q = []; for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / gap)); for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) Q.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); } return Q; };
/** Cerca de arame farpado em mourão: a divisa do sítio (madeira) e os fundos na vila (concreto). */
function wireFence(b, pts, wood = '#8a6440') {
  let p = null; for (const [x, z] of spaced(pts, 4.4)) { const h = 1.25 + b.rand() * 0.25, q = [x + (b.rand() - 0.5) * 0.22, h, z + (b.rand() - 0.5) * 0.22]; b.limb([x, 0, z], q, 0.12, 0.1, shade(wood, 0.8 + b.rand() * 0.35), 4); if (p) for (const k of [0.36, 0.64, 0.92]) b.limb([p[0], p[1] * k, p[2]], [q[0], q[1] * k, q[2]], 0.022, 0.022, '#8d8f8c', 3); p = q; }
}

/** Monumento: craque em bronze. No sítio, sobre pedra bruta e terra batida; depois, pedestal, canteiro de flores e praça. */
function monument(b, lv) {
  const { x, z, r } = PLAZA, seats = [0.5, 2.64, 3.7, 5.7];
  if (!lv) {
    b.patch(x, z, r * 1.02, 0.036, TRAIL, 1, 15); b.patch(x, z, r * 0.55, 0.042, '#b98d5d', 1, 11); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; if (Math.abs(a - Math.PI / 2) > 0.34) b.blob(x + Math.cos(a) * 2.75, 0.1, z + Math.sin(a) * 2.75, 0.27, '#cfc8b8', '#fbf8ef', { detail: 0, sy: 0.8 }); }
    b.push(x, 0.03, z, 0.45); b.prism(circlePoly(0, 0, 1.5, 7, 0.3), 0, 0.42, '#a39a8a', { bevel: 0.12, taper: 0.1, top: '#b8af9d' }); b.prism(circlePoly(0.05, 0, 1.0, 6, 0.1), 0.4, 1.25, '#958c7d', { bevel: 0.12, taper: 0.12, top: '#b1a896' }); b.box(0, 0.62, 0.86, 0.74, 0.42, 0.1, '#b98a3a', { r: 0 });
    b.push(0, 1.24, 0, 0, 0, 0, 1.3); figure(b, '#946736', 'kick'); ball(b, 0.34, 0.62, 1.4, 0.2, '#b98a48'); b.pop(); b.pop();
    for (const a of seats) b.at(x + Math.cos(a) * 4.3, 0, z + Math.sin(a) * 4.3, Math.PI / 2 - a + Math.PI, () => { b.box(0, 0.4, 0, 1.9, 0.12, 0.46, '#a8794a', { r: 0 }); for (const s of [-0.66, 0.66]) b.cyl(s, 0, 0, 0.21, 0.19, 0.4, '#7c5533', { seg: 6 }); });
    for (let i = 0; i < 22; i++) { const a = b.rand() * 6.28, q = 1.75 + b.rand() * 0.7; b.blob(x + Math.cos(a) * q, 0.16, z + Math.sin(a) * q, 0.14, '#5d8a3f', ['#f7c948', '#e86aa6', '#fff4d8'][i % 3], { detail: 0 }); } return;
  }
  b.flat(circlePoly(PLAZA.x, PLAZA.z, PLAZA.r + 0.3, 28), 0.055, EDGE); b.flat(circlePoly(PLAZA.x, PLAZA.z, PLAZA.r, 28), 0.075, PATH);
  for (let i = 0; i < 28; i += 2) { const p = circlePoly(PLAZA.x, PLAZA.z, PLAZA.r - 0.25, 28), q = circlePoly(PLAZA.x, PLAZA.z, 3.1, 28); b.quad([p[i][0], 0.09, p[i][1]], [p[i + 1][0], 0.09, p[i + 1][1]], [q[i + 1][0], 0.09, q[i + 1][1]], [q[i][0], 0.09, q[i][1]], '#d0bb92', 'flat'); }
  b.push(PLAZA.x, 0.05, PLAZA.z, 0.45);
  b.prism(circlePoly(0, 0, 2.7, 8, Math.PI / 8), 0, 0.35, '#e6dcc8', { bevel: 0.08 }); b.ring(circlePoly(0, 0, 2.45, 8, Math.PI / 8), circlePoly(0, 0, 1.55, 8, Math.PI / 8), 0.37, '#4d7a35', 'matte');
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 1.75 + (i % 2) * 0.35; b.blob(Math.cos(a) * r, 0.5, Math.sin(a) * r, 0.19, '#4d7a35', ['#f7c948', '#e86aa6', '#fff4d8'][i % 3], { detail: 0 }); }
  b.prism(circlePoly(0, 0, 1.4, 8, Math.PI / 8), 0.3, 0.8, '#d8cdb8', { bevel: 0.08 }); b.prism(circlePoly(0, 0, 1.0, 8, Math.PI / 8), 0.8, 2.3, '#efe6d4', { bevel: 0.1, taper: 0.14 });
  b.box(0, 1.2, 0.93, 0.9, 0.55, 0.12, '#c9963a', { r: 0 });
  b.push(0, 2.3, 0, 0, 0, 0, 1.45); figure(b, '#a06f38', 'kick'); ball(b, 0.34, 0.62, 1.4, 0.2, '#cf9f52'); b.pop(); b.pop();
  for (const a of seats) bench(b, PLAZA.x + Math.cos(a) * 4.3, PLAZA.z + Math.sin(a) * 4.3, Math.PI / 2 - a + Math.PI);
}

/** Divisa da frente: cerca de arame no sítio, muro caiado na vila, muro com grade e cerca viva na cidade. */
function frontWall(b, lv, { hedges: H, walls: W }) {
  const X = 43.6, gap = 3.2;
  if (!lv) { const P = outline(1.3, GATE.z).slice(1, -1); wireFence(b, [[GATE.x + gap, GATE.z], [LOT.hw - 1.3, GATE.z], ...P, [-LOT.hw + 1.3, GATE.z], [GATE.x - gap, GATE.z]]); return; }
  // Laterais e fundo: arame em mourão de concreto na vila, cerca viva aparada na cidade.
  const back = outline(1.4, GATE.z); if (lv < 2) wireFence(b, back, '#cfc8ba'); else { const Q = spaced(back, 4.1); for (let i = 1; i < Q.length; i++) { const [px, pz] = Q[i - 1], [qx, qz] = Q[i], L = Math.hypot(qx - px, qz - pz); H.push([(px + qx) / 2, (pz + qz) / 2, L - 0.35, Math.atan2(-(qz - pz), qx - px), 1.02, 0.85]); b.at((px + qx) / 2, 0, (pz + qz) / 2, Math.atan2(-(qz - pz), qx - px), () => b.prism(rectPoly(0, 0, L - 0.35, 0.85), 0, 1.02, '#4a8439', { bevel: 0.16, top: '#7cb24c', ao: 0.35 })); } }
  for (const [x0, x1] of [[-X, GATE.x - gap], [GATE.x + gap, X]]) {
    const w = x1 - x0, cx = (x0 + x1) / 2; W.push([x0, x1]);
    if (lv < 2) { const n = Math.round(w / 6.2); b.box(cx, 0, GATE.z, w, 1.05, 0.34, '#efe9da', { r: 0, ao: 0.28 }); b.box(cx, 1.05, GATE.z, w, 0.13, 0.52, '#c8694a', { r: 0 }); for (let i = 0; i <= n; i++) b.box(x0 + w * i / n, 0, GATE.z, 0.5, 1.4, 0.5, '#e6decb', { r: 0 }); continue; }
    b.box(cx, 0, GATE.z, w, 0.7, 0.5, '#e8dcc6'); b.box(cx, 0.7, GATE.z, w, 0.14, 0.7, CREAM, { r: 0 });
    const n = Math.round(w / 3.2), s = w / n; for (let i = 0; i <= n; i++) b.box(x0 + s * i, 0, GATE.z, 0.62, 1.35, 0.62, '#efe5d2', { r: 0.08 });
    for (let i = 0; i < n; i++) { for (let q = 1; q < 6; q++) b.box(x0 + s * (i + q / 6), 0.84, GATE.z, 0.07, 0.55, 0.07, INK, { r: 0 }); if (Math.abs(x0 + s * (i + 0.5) - GATE.x) > 9 && H.push([x0 + s * (i + 0.5), GATE.z - 1.05, s - 0.5, 0, 1.02, 0.8])) b.prism(rectPoly(x0 + s * (i + 0.5), GATE.z - 1.05, s - 0.5, 0.8, 0.16), 0, 1.02, '#4a8439', { bevel: 0.16, top: '#7cb24c', ao: 0.35 }); } b.box(cx, 1.26, GATE.z, w, 0.07, 0.09, INK, { r: 0 });
  }
}

/** Árvores fora do caminho da câmera, que olha da frente e um pouco da direita: nada alto logo à frente de uma obra. */
const hides = (x, z, h) => IDS.some((id) => { const p = PLOTS[id], k = h * 0.95; return id !== 'stadium' && z > p.z - p.d / 2 && z < p.z + p.d / 2 + k && x > p.x - p.w / 2 - 1 && x < p.x + p.w / 2 + 1 + k * 0.33; });
function greenery(lv) {
  const T = [], r = rng(27), put = (s, x, z, k) => T.push([s, x, z, k]), share = [0.4, 0.72, 0.9][Math.min(2, lv)], E = outline(3, 43, 9); let acc = 0;
  for (let j = 1; j < E.length; j++) {
    const p = E[j - 1], q = E[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 4.4));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, wild = lv ? 1.2 : 3, x = p[0] + (q[0] - p[0]) * t + (r() - 0.5) * wild, z = p[1] + (q[1] - p[1]) * t + (r() - 0.5) * wild, u = r(), v = r(), k = r(); acc++;
      if (Math.sin(acc * 0.9) * 0.28 + v > share + (lv ? 0.2 : 0.06)) continue;   // falhas em moita, não uma fila de parque
      if (!lv) put(u < 0.78 ? 'oak' : u < 0.92 ? 'ipeY' : 'ipeP', Math.max(-42.6, Math.min(42.6, x)), z, 0.8 + k * 0.62); else { const s = acc % 6 === 1 ? 'ipeY' : acc % 6 === 4 ? 'ipeP' : u < (lv > 1 ? 0.42 : 0.2) ? 'cypress' : 'oak'; put(s, x, z, (s === 'cypress' ? 1 : 0.95) + k * 0.25); }
    }
  }
  const I = [['ipeY', 2.2, 29.6, 1.05], ['ipeP', 14.6, 29.6, 1.05], ['oak', -14.2, -45, 1.1], ['ipeP', 10.2, -46, 1.1], ['ipeY', -14.6, -36.5, 0.95], ['oak', 10.6, -36, 0.9], ['ipeY', -38.4, 25.3, 1.2], ['ipeP', 38.2, 25, 1.2], ['oak', -40.5, -22, 1], ['ipeY', 40.4, -23, 1.2], ['ipeP', -40, 13, 1.1], ['oak', 40, 14, 1.1], ['ipeY', 39.6, -3, 1], ['oak', -39.6, -4, 1.05]];
  for (const q of lv ? I : [['ipeY', 1.4, 29.4, 1.35], ['oak', 38.4, 14, 1.3], ['oak', -14.6, -45, 1.2]]) if (!hides(q[1], q[2], 4.3 * q[3])) T.push(q);
  for (let i = 0; i < (lv ? 26 : 16); i++) { const a = r() * 6.28, x = Math.cos(a) * (LOT.hw - 5 - r() * 2), z = Math.sin(a) * (LOT.hd - 6 - r() * 2); const inPlot = IDS.some((id) => Math.abs(x - PLOTS[id].x) < PLOTS[id].w / 2 + 1 && Math.abs(z - PLOTS[id].z) < PLOTS[id].d / 2 + 1); if (!inPlot && z < 42 && Math.abs(x) < halfWidthAt(z, 2)) put('bush', x, z, 0.7 + r() * 0.5); }
  const wild = [70, 26][lv] || 0; for (let i = 0; i < wild; i++) { const x = (r() - 0.5) * 84, z = -50 + r() * 107; if (Math.hypot(x / 34, (z + 3) / 28) > 1.02 && !(Math.abs(z - 51) < 3) && Math.abs(x - GATE.x) > 5 && Math.abs(x) < halfWidthAt(Math.min(z, 34), 2) && !IDS.some((id) => Math.abs(x - PLOTS[id].x) < PLOTS[id].w / 2 && Math.abs(z - PLOTS[id].z) < PLOTS[id].d / 2)) put('tuft', x, z, 0.7 + r() * 0.7); }
  if (lv > 1) for (let x = -41; x < 44; x += 10.4) if (x < -9 || x > 17) put(lv > 3 ? 'palm' : x < 0 ? 'ipeY' : 'ipeP', x, 56.4, lv > 3 ? 0.8 : 0.62);
  return T;
}

export function makeTerrain(mats, level = 2) {
  const lv = Math.max(0, Math.min(5, level | 0)), group = new THREE.Group(), b = new Builder(11), junk = [], near = { hedges: [], walls: [], lamps: [], trees: null }; group.name = 'lote';
  // Tampo com textura própria e a saia que fecha a diferença de altura até o chão da cidade.
  const O = ground(lv), gg = new THREE.ShapeGeometry(new THREE.Shape(O.map(([x, z]) => new THREE.Vector2(x, -z)))); gg.rotateX(-Math.PI / 2);
  const uv = gg.attributes.uv, ps = gg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / TW + 0.5, 0.5 - (ps.getZ(i) - TZ) / TD);
  const top = (geo, map) => { const m = geo === gg ? mats.lawn(map) : new THREE.MeshLambertMaterial({ map }), q = new THREE.Mesh(geo, m); q.receiveShadow = true; group.add(q); junk.push(map, m); }; top(gg, grassTexture(lv)); b.prism(O, -0.32, 0, lv ? '#8a8d62' : PASTURE, { cap: false, ao: 0 });
  const stone = street(b, lv, near.hedges); if (stone) top(stone, cobbleTexture());

  // Caminhos: do portão à praça, da praça ao estádio e do anel do estádio (cantos arredondados) até cada obra.
  const ringZ = (x) => 12.4 + Math.sqrt(Math.max(0, 169 - Math.max(0, Math.abs(x) - 18) ** 2)), edge = lv > 1 ? EDGE : '#c9b183', fill = lv > 1 ? PATH : '#d3bd92';
  const path = (x0, z0, x1, z1, w) => { if (!lv) { trail(b, x0, z0, x1, z1, w * 0.62, 0.046, '#cfb083'); return; } line(b, x0, z0, x1, z1, w + 0.5, 0.035, edge); line(b, x0, z0, x1, z1, w, 0.05, fill); };
  if (lv) path(GATE.x, 47.4, GATE.x, 39, 4.2); path(PLAZA.x, 32, PLAZA.x, 22.6, 4.2);
  for (const id of ['gym', 'office', 'academy']) path(PLOTS[id].x, PLOTS[id].z + 6, PLOTS[id].x, -3 - ringZ(PLOTS[id].x), 2.6);
  for (const id of ['pitch', 'medical', 'store']) { const x = PLOTS[id].x + (id === 'pitch' ? 2 : 0); path(x, PLOTS[id].z - (id === 'pitch' ? 6.95 : 6), x, -3 + ringZ(x), 2.6); }
  monument(b, lv); frontWall(b, lv, near);

  if (lv) {
    const L = [[-20, 47.9, -1.57], [-3, 47.9, -1.57], [19, 47.9, -1.57], [34, 47.9, -1.57], [4.9, 28.5, 0], [11.1, 28.5, 3.14]]; if (lv > 1) L.push([-36, 47.9, -1.57], [-14.8, -30, 0], [10.5, -30, 0], [-41.5, 6, 0], [41.5, 6, 3.14], [-41.5, -14, 0], [41.5, -14, 3.14]); for (const [x, z, r] of L) { lamp(b, x, z, 3.8, r); near.lamps.push([x, z]); }
    car(b, -14, 53.05, 0, '#d9483b', 'matte'); car(b, 21, 49.55, Math.PI, '#3f7fb5', 'matte'); if (lv > 1) car(b, 27.5, 53.05, 0.02, '#f1ede2', 'matte'); planter(b, 2.6, 45, 3, 1); planter(b, 13.4, 45, 3, 1);
  } else {
    car(b, 17.4, 49.2, 0.12, '#8fb0bb', 'matte');   // o carro velho do pai, encostado na cerca
    for (const [x, z, h] of [[-36, 22, 1.1], [-39.5, 7, 0.8], [36.5, -8, 1.2], [38.5, 3, 0.7], [-35, -24, 0.9], [34.5, 21, 0.8], [-13, 44.4, 0.7], [14, -48, 1], [-37.6, 20.4, 0.6]]) { b.cyl(x, 0, z, 0.62 * h, 0.4 * h, 0.62 * h, '#a9683f', { seg: 7, ao: 0.3, cap: false }); b.cyl(x + 0.04, 0.6 * h, z, 0.4 * h, 0.08, 0.62 * h, '#b9774a', { seg: 7, ao: 0 }); }   // cupinzeiros
    b.limb([35.2, 0.3, 27.6], [38.6, 0.34, 26.2], 0.32, 0.26, '#8a6a4c', 7); b.cyl(-38.6, 0, 33.4, 0.5, 0.4, 0.5, '#8a6a4c', { seg: 8, top: '#d2ab78' });
  }
  near.trees = greenery(lv); const close = makeNear(mats, lv, near); junk.push({ dispose: close.userData.dispose });
  group.add(b.build(mats, { merge: true }), makeNature(near.trees, mats), close); group.userData.dispose = () => junk.forEach((q) => q.dispose()); return group;
}

/** Portão nas cores do clube, com o nome curto em relevo. No terreno herdado, porteira de madeira com a placa pintada à mão. */
export function makeGate(mats, club, level = 2) {
  const b = new Builder(3), c1 = solid(club.colors.primary), c2 = solid(club.colors.secondary), short = club.short || 'FC';
  b.push(GATE.x, 0, GATE.z);
  if (level < 1) {
    const W = '#8a6440'; for (const s of [-2.9, 2.9]) { b.cyl(s, 0, 0, 0.3, 0.24, 4.1, shade(W, 0.95), { seg: 7 }); b.limb([s * 1.02, 3.1, 0], [s * 0.7, 3.95, 0], 0.09, 0.09, W, 5); } b.limb([-3.7, 4, 0], [3.7, 4.08, 0], 0.2, 0.18, W, 7);
    b.push(0, 2.62, 0, 0, 0, 0.025); for (const s of [-1.35, 1.35]) b.limb([s, 1, 0], [s, 1.4, 0], 0.03, 0.03, '#5d5148', 4); b.box(0, 0, 0, 3.5, 1.1, 0.14, '#e9dcbc', { r: 0 }); b.box(0, -0.02, 0, 3.6, 0.14, 0.2, c1, { r: 0 }); for (const q of [0, Math.PI]) b.at(0, 0, 0, q, () => b.at(0, 0, 0.07, 0, () => b.text(short, 0, 0.26, 0.13, c1, 0.04))); b.pop();
    b.push(-2.65, 0, -0.1, 1.95); for (let i = 0; i < 4; i++) b.box(1.9, 0.28 + i * 0.32, 0, 3.7, 0.14, 0.08, shade('#a3764a', 0.88 + b.rand() * 0.25), { r: 0 }); for (const x of [0.15, 1.9, 3.65]) b.box(x, 0.2, 0.06, 0.14, 1.25, 0.08, '#80592f', { r: 0 }); b.limb([0.2, 0.3, 0.1], [3.6, 1.35, 0.1], 0.05, 0.05, '#80592f', 4); b.pop();
    b.pole(-4.4, 0, 0.1, 5.4, 1.7, 1.05, [c1, c2]); b.pop(); return b.build(mats, { merge: true });
  }
  for (const s of [-2.9, 2.9]) { b.box(s, 0, 0, 1.1, 4.2, 1.1, '#efe5d2'); b.box(s, 0, 0, 1.3, 0.6, 1.3, '#d8cbb3'); b.box(s, 4.2, 0, 1.4, 0.3, 1.4, c1); b.cyl(s, 4.5, 0, 0.3, 0.02, 0.6, c2, { seg: 6 }); }
  b.box(0, 3.3, 0, 5, 1.45, 0.5, c1); b.box(0, 3.2, 0, 5.1, 0.16, 0.62, c2, { r: 0 });
  b.push(0, 0, 0.25); b.text(short, 0, 3.62, 0.19, solid('#ffffff'), 0.12); b.pop();
  b.push(0, 0, -0.25, Math.PI); b.text(short, 0, 3.62, 0.19, solid('#ffffff'), 0.12); b.pop();
  // Escudo no alto do pórtico, do lado da rua.
  const E = [[-0.62, 1.3], [0.62, 1.3], [0.62, 0.55], [0.42, 0.2], [0, -0.08], [-0.42, 0.2], [-0.62, 0.55]], in2 = E.map(([x, y]) => [x * 0.84, 0.6 + (y - 0.6) * 0.84]); b.at(0, 4.72, 0, 0, () => { b.push(0, 0, 0, 0, Math.PI / 2); b.prism(E.map(([x, y]) => [x, -y]), 0, 0.16, c2, { ao: 0 }); b.prism(in2.map(([x, y]) => [x, -y]), 0.1, 0.2, c1, { ao: 0 }); b.pop(); b.push(0, 0, 0.2); b.text(short.slice(0, 1), 0, 0.33, 0.125, solid('#ffffff'), 0.04); b.pop(); });
  b.pole(-4.4, 0, 0.1, 6.6, 1.9, 1.2, [c1, c2]); b.pole(6.6, 0, 0.1, 6.6, 1.9, 1.2, [c2, c1]);   // o da direita, mais longe, para não tapar a bilheteria
  b.pop(); return b.build(mats, { merge: true });
}
