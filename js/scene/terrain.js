// O lote flutuante: base com espessura, gramado, rua, calçadas, portão, árvores e o monumento ao pai.
import * as THREE from './three.js';
import { Builder, shade, roundRect, circlePoly, rng } from './geo.js';
import { LOT, GATE, PLAZA, PLOTS, IDS, halfWidthAt } from './layout.js';
import { makeNature } from './nature.js';
import { lamp, bench, car, figure, ball, planter, fence, solid, INK, CREAM, line } from './props.js';

const PATH = '#dccba8', EDGE = '#efe4cc';

function slab(b) {
  const { hw, hd, r } = LOT, O = roundRect(0, 0, hw * 2, hd * 2, r, 12), n = O.length;
  const off = (d, j) => O.map(([x, z]) => { const k = 1 - d / 50 + (b.rand() - 0.5) * j; return [x * k, z * k]; });
  const R = [[O, -0.0], [off(-0.5, 0), -0.5], [off(-0.2, 0), -1.5], [off(0.3, 0.006), -1.7], [off(0.5, 0.008), -4.8], [off(0.9, 0.014), -7.6], [off(3.6, 0.03), -10.2], [off(11, 0.05), -12.4]];
  const col = ['#8fbe52', '#5f8f3c', '#4f7a35', '#a06c45', '#c08a5a', '#a87650', '#7d583f'];
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [A, ya] = R[k], [B, yb] = R[k + 1], c = shade(col[k], 0.93 + b.rand() * 0.14);
    b.quad([B[i][0], yb, B[i][1]], [B[j][0], yb, B[j][1]], [A[j][0], ya, A[j][1]], [A[i][0], ya, A[i][1]], c);
  }
  b.flat(R.at(-1)[0], -12.4, '#5a3e2d', 'matte');
  // Pedras incrustadas na terra.
  for (let i = 0; i < 34; i++) { const p = O[(i * 7 + 3) % n], y = -2.6 - b.rand() * 4, k = 0.99; b.blob(p[0] * k, y, p[1] * k, 0.6 + b.rand() * 0.7, '#8b8378', '#c4b9a6', { detail: 0, sy: 0.7 }); }
}

function grassTexture() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 960; const g = c.getContext('2d'), r = rng(4);
  g.fillStyle = '#84ad52'; g.fillRect(0, 0, 768, 960);
  // Faixas largas de corte, em diagonal suave.
  g.save(); g.translate(384, 480); for (let i = -20; i < 20; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,200,.07)' : 'rgba(10,60,30,.075)'; g.fillRect(-900, i * 40, 1800, 40); } g.restore();
  for (let i = 0; i < 260; i++) { const x = r() * 768, y = r() * 960, q = 20 + r() * 70, k = g.createRadialGradient(x, y, 0, x, y, q), t = r(); const a = t < 0.5 ? '40,95,40' : '215,205,95'; k.addColorStop(0, `rgba(${a},.13)`); k.addColorStop(1, `rgba(${a},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,90,35,.25)' : 'rgba(225,235,140,.25)'; g.fillRect(r() * 768, r() * 960, 1.6, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeTerrain(mats) {
  const group = new THREE.Group(), b = new Builder(11);
  slab(b);
  // Tampo de grama com textura própria.
  const O = roundRect(0, 0, LOT.hw * 2, LOT.hd * 2, LOT.r, 12), shp = new THREE.Shape(O.map(([x, z]) => new THREE.Vector2(x, -z)));
  const gg = new THREE.ShapeGeometry(shp); gg.rotateX(-Math.PI / 2);
  const uv = gg.attributes.uv, ps = gg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / (LOT.hw * 2) + 0.5, 0.5 - ps.getZ(i) / (LOT.hd * 2));
  const tex = grassTexture(), gm = new THREE.MeshLambertMaterial({ map: tex }), top = new THREE.Mesh(gg, gm); top.receiveShadow = true; group.add(top);

  // Rua da frente, cortada na borda da maquete.
  const strip = (z0, z1, y, col, ins = 0) => { const L = [], Rr = [], N = 8; for (let i = 0; i <= N; i++) { const z = z0 + (z1 - z0) * i / N, w = halfWidthAt(z, ins); Rr.push([w, z]); L.unshift([-w, z]); } b.flat([...Rr, ...L], y, col); };
  strip(47.4, 48.6, 0.05, '#d9d2c4'); strip(48.6, 54, 0.03, '#59626b'); strip(54, 55, 0.05, '#d9d2c4');
  for (let x = -29; x < 30; x += 3.4) line(b, x, 51.3, x + 1.7, 51.3, 0.2, 0.05, '#f6e9b8');
  for (let i = 0; i < 6; i++) line(b, GATE.x - 2.4 + i * 0.96, 49, GATE.x - 2.4 + i * 0.96, 53.6, 0.5, 0.055, '#f3f1ea');
  for (const z of [48.6, 54]) { const w = halfWidthAt(z, 0.2); b.box(0, 0, z, w * 2, 0.16, 0.22, '#eee8da', { r: 0 }); }

  // Praça do monumento e caminho de entrada.
  const path = (x0, z0, x1, z1, w) => { line(b, x0, z0, x1, z1, w + 0.5, 0.035, EDGE); line(b, x0, z0, x1, z1, w, 0.05, PATH); };
  path(GATE.x, 47.6, GATE.x, 39, 4.2); path(PLAZA.x, 32, PLAZA.x, 22.6, 4.2);
  b.flat(circlePoly(PLAZA.x, PLAZA.z, PLAZA.r + 0.3, 28), 0.055, EDGE); b.flat(circlePoly(PLAZA.x, PLAZA.z, PLAZA.r, 28), 0.075, PATH);
  for (let i = 0; i < 28; i += 2) { const p = circlePoly(PLAZA.x, PLAZA.z, PLAZA.r - 0.25, 28), q = circlePoly(PLAZA.x, PLAZA.z, 3.1, 28); b.quad([p[i][0], 0.09, p[i][1]], [p[i + 1][0], 0.09, p[i + 1][1]], [q[i + 1][0], 0.09, q[i + 1][1]], [q[i][0], 0.09, q[i][1]], '#d0bb92', 'flat'); }
  // Encontro com o anel do estádio, que tem cantos arredondados.
  const ringZ = (x) => 12.4 + Math.sqrt(Math.max(0, 169 - Math.max(0, Math.abs(x) - 18) ** 2));
  // Caminhos até os lotes do fundo e da frente.
  for (const id of ['gym', 'office', 'academy']) path(PLOTS[id].x, PLOTS[id].z + 6, PLOTS[id].x, -3 - ringZ(PLOTS[id].x), 2.6);
  for (const id of ['pitch', 'medical', 'store']) path(PLOTS[id].x + (id === 'pitch' ? 2 : 0), PLOTS[id].z - 6, PLOTS[id].x + (id === 'pitch' ? 2 : 0), -3 + ringZ(PLOTS[id].x + (id === 'pitch' ? 2 : 0)), 2.6);

  // Monumento: craque em bronze sobre pedestal, com canteiro de flores.
  b.push(PLAZA.x, 0.05, PLAZA.z, 0.45);
  b.prism(circlePoly(0, 0, 2.7, 8, Math.PI / 8), 0, 0.35, '#e6dcc8', { bevel: 0.08 }); b.ring(circlePoly(0, 0, 2.45, 8, Math.PI / 8), circlePoly(0, 0, 1.55, 8, Math.PI / 8), 0.37, '#4d7a35', 'matte');
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 1.75 + (i % 2) * 0.35; b.blob(Math.cos(a) * r, 0.5, Math.sin(a) * r, 0.19, '#4d7a35', ['#f7c948', '#e86aa6', '#fff4d8'][i % 3], { detail: 0 }); }
  b.prism(circlePoly(0, 0, 1.4, 8, Math.PI / 8), 0.3, 0.8, '#d8cdb8', { bevel: 0.08 }); b.prism(circlePoly(0, 0, 1.0, 8, Math.PI / 8), 0.8, 2.3, '#efe6d4', { bevel: 0.1, taper: 0.14 });
  b.box(0, 1.2, 0.93, 0.9, 0.55, 0.12, '#c9963a', { r: 0 });
  b.push(0, 2.3, 0, 0, 0, 0, 1.45); figure(b, '#b9803a', 'kick'); ball(b, 0.34, 0.62, 1.4, 0.2, '#e0b05a'); b.pop(); b.pop();
  for (const a of [0.5, 2.64, 3.7, 5.7]) bench(b, PLAZA.x + Math.cos(a) * 4.3, PLAZA.z + Math.sin(a) * 4.3, Math.PI / 2 - a + Math.PI);

  // Cerca viva e muro baixo com o portão.
  const wx = halfWidthAt(GATE.z, 2.2);
  for (const [x0, x1] of [[-wx, GATE.x - 3.2], [GATE.x + 3.2, wx]]) {
    const w = x1 - x0; b.box((x0 + x1) / 2, 0, GATE.z, w, 0.7, 0.5, '#e8dcc6'); b.box((x0 + x1) / 2, 0.7, GATE.z, w, 0.14, 0.7, CREAM, { r: 0 });
    const n = Math.round(w / 3.2); for (let i = 0; i <= n; i++) b.box(x0 + w * i / n, 0, GATE.z, 0.62, 1.35, 0.62, '#efe5d2', { r: 0.08 });
    for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.42) b.box(x, 0.84, GATE.z, 0.07, 0.55, 0.07, INK, { r: 0 }); b.box((x0 + x1) / 2, 1.26, GATE.z, w, 0.07, 0.09, INK, { r: 0 });
  }
  // Postes de luz.
  for (const [x, z, r] of [[-20, 47.9, -1.57], [-3, 47.9, -1.57], [19, 47.9, -1.57], [32, 47.9, -1.57], [4.9, 28.5, 0], [11.1, 28.5, 3.14], [-14.8, -30, 0], [10.5, -30, 0], [-41.5, 6, 0], [41.5, 6, 3.14], [-41.5, -14, 0], [41.5, -14, 3.14]]) lamp(b, x, z, 3.8, r);
  car(b, -14, 52.7, 0, '#d9483b'); car(b, 21, 49.9, Math.PI, '#3f7fb5'); car(b, 27.5, 52.7, 0.02, '#f1ede2');
  planter(b, 2.6, 45, 3, 1); planter(b, 13.4, 45, 3, 1);
  group.add(b.build(mats));

  // Árvores: bosque na borda, clareira no resto.
  const T = [], r = rng(27), put = (s, x, z, k) => T.push([s, x, z, k]);
  const { hw, hd } = LOT, E = roundRect(0, 0, (hw - 3) * 2, (hd - 3) * 2, LOT.r - 3, 9);
  let acc = 0, prev = E[E.length - 1];
  E.forEach((p) => {
    const L = Math.hypot(p[0] - prev[0], p[1] - prev[1]), n = Math.max(1, Math.round(L / 4.3));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = prev[0] + (p[0] - prev[0]) * t + (r() - 0.5) * 1.2, z = prev[1] + (p[1] - prev[1]) * t + (r() - 0.5) * 1.2; acc++;
      if (z > 43) continue;
      const s = acc % 6 === 1 ? 'ipeY' : acc % 6 === 4 ? 'ipeP' : r() < 0.42 ? 'cypress' : 'oak';
      put(s, x, z, (s === 'cypress' ? 1 : 0.95) + r() * 0.25);
    }
    prev = p;
  });
  [['ipeY', 2.2, 29.6, 1.05], ['ipeP', 14.6, 29.6, 1.05], ['ipeY', 14.6, 41.6, 1.1], ['ipeP', 1.6, 41.8, 1], ['oak', -14.2, -45, 1.1], ['ipeP', 10.2, -46, 1.1], ['ipeY', -14.6, -36.5, 0.95], ['oak', 10.6, -36, 0.9], ['ipeY', -38.4, 25.3, 1.2], ['ipeP', 38.2, 25, 1.2], ['oak', -40.5, -22, 1], ['ipeY', 40.4, -23, 1.2], ['ipeP', -40, 13, 1.1], ['oak', 40, 14, 1.1], ['ipeY', 39.6, -3, 1], ['oak', -39.6, -4, 1.05]].forEach((q) => T.push(q));
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, x = Math.cos(a) * (hw - 5 - r() * 2), z = Math.sin(a) * (hd - 6 - r() * 2); const inPlot = IDS.some((id) => Math.abs(x - PLOTS[id].x) < PLOTS[id].w / 2 + 1 && Math.abs(z - PLOTS[id].z) < PLOTS[id].d / 2 + 1); if (!inPlot && z < 42 && Math.abs(x) < halfWidthAt(z, 2)) put('bush', x, z, 0.7 + r() * 0.5); }
  for (let x = -26; x < 30; x += 2.1) if (Math.abs(x - GATE.x) > 5) put('bush', x, 45.4, 0.75);
  group.add(makeNature(T, mats));
  group.userData.dispose = () => { tex.dispose(); gm.dispose(); };
  return group;
}

/** Portão nas cores do clube, com o nome curto em relevo. */
export function makeGate(mats, club) {
  const b = new Builder(3), c1 = solid(club.colors.primary), c2 = solid(club.colors.secondary);
  b.push(GATE.x, 0, GATE.z);
  for (const s of [-2.9, 2.9]) { b.box(s, 0, 0, 1.1, 4.2, 1.1, '#efe5d2'); b.box(s, 0, 0, 1.3, 0.6, 1.3, '#d8cbb3'); b.box(s, 4.2, 0, 1.4, 0.3, 1.4, c1); b.cyl(s, 4.5, 0, 0.3, 0.02, 0.6, c2, { seg: 6 }); }
  b.box(0, 3.3, 0, 5, 1.45, 0.5, c1); b.box(0, 3.2, 0, 5.1, 0.16, 0.62, c2, { r: 0 });
  b.push(0, 0, 0.25); b.text(club.short || 'FC', 0, 3.62, 0.19, solid('#ffffff'), 0.12); b.pop();
  b.push(0, 0, -0.25, Math.PI); b.text(club.short || 'FC', 0, 3.62, 0.19, solid('#ffffff'), 0.12); b.pop();
  b.pole(-4.4, 0, 0.1, 6.6, 1.9, 1.2, [c1, c2]); b.pole(4.4, 0, 0.1, 6.6, 1.9, 1.2, [c2, c1]);
  b.pop(); return b.build(mats);
}
