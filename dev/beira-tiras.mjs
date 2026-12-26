// Tiras do mascote e da beira do campo SEM NAVEGADOR: roda o Actors de verdade no node e pinta com um rasterizador simples (o método de tools/tiras.mjs),
// agora com a malha das fantasias (registerCostume). Serve para olhar fantasia e comportamento sem entrar na fila de navegadores da máquina.
//   node dev/beira-tiras.mjs --folha[=14] [--semente=beira] [--az=0.4]      folha com um mascote por clube do catálogo (espécies diferentes)
//   node dev/beira-tiras.mjs --especies [--costas] [--lado]                 todas as espécies lado a lado, nas cores da casa
//   node dev/beira-tiras.mjs --tira=danca,desaba [--id=galo] [--n=8]        tiras dos comportamentos de js/scene/mascot.js
//   node dev/beira-tiras.mjs --gesto=sh-samba [--id=bode]                   um gesto ou pose solta com a fantasia
// As imagens saem em out/beira/ (JPEG, com legenda). A conta de triângulos de cada fantasia sai no terminal.
import { register } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), three = pathToFileURL(path.join(ROOT, 'tools/node_modules/three/build/three.module.min.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s.includes('cdn.jsdelivr.net/npm/three@')) return {url:${JSON.stringify(three)},shortCircuit:true}; return n(s,c); } export async function load(u,c,n){ if(u.startsWith('file:')&&u.includes('/js/')&&u.endsWith('.js')) return n(u,{...c,format:'module'}); return n(u,c); }`), import.meta.url);
const G2 = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 100 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => G2 }) };
const args = process.argv.slice(2), flag = (k, d) => { const q = args.find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return q ? (q.includes('=') ? q.slice(q.indexOf('=') + 1) : true) : d; };
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { Actors } = await imp('js/scene/actors.js'), { BW, LW } = await imp('js/scene/actors-body.js'), { mascotLook, COSTUMES } = await imp('js/scene/mascot-costumes.js'), { mascotOf, mascotOfSpecies } = await imp('js/sim/mascot.js'), { CLUBS } = await imp('js/sim/names.js');
await imp('js/scene/moves-show.js').catch(() => null); await imp('js/scene/mascot-moves.js').then((m) => m.installPlush(Actors)).catch((e) => console.warn('sem gestos do mascote:', e.message));
const { Cam, Sheet } = await imp('tools/pintor.mjs');
const OUT = path.join(ROOT, 'out/beira'), TMP = '/tmp/beira-tiras'; fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
const SUN = (() => { const v = [-68, 84, 74], l = Math.hypot(...v); return v.map((x) => x / l); })(), SH = [0.81, -0.88], lerp = (a, b, t) => a + (b - a) * t;

// ---------- Rasterizador: corpo simples dos atores comuns, malha da fantasia para quem veste uma ----------
/** Vértices no mundo de uma malha presa aos ossos do ator a. */
function skin(A, a, P, B, n, keep) {
  const V = new Float32Array(n * 3), BD = A.boneData, base = a.i * BW * 4;
  for (let i = 0; i < n; i++) { if (keep && !keep(i)) { V[i * 3 + 1] = NaN; continue; } const w = B[i * 4 + 2], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; for (let r = 0; r < 3; r++) { const e = (b) => { const p = base + b * 12 + r * 4; return BD[p] * x + BD[p + 1] * y + BD[p + 2] * z + BD[p + 3]; }; V[i * 3 + r] = w ? lerp(e(B[i * 4]), e(B[i * 4 + 1]), w) : e(B[i * 4]); } }
  return V;
}
export function paint(A, cam, o = {}) {
  const W = cam.w, H = cam.h, img = new Float32Array(W * H * 3), Z = new Float32Array(W * H).fill(1e9), dir = [0, 0, 0], sky = o.sky || [0.6, 0.73, 0.78];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5 - W / 2) / cam.k, y = -(j + 0.5 - H / 2) / cam.k; for (let k = 0; k < 3; k++) dir[k] = cam.f[k] + cam.r[k] * x + cam.u[k] * y; const q = (j * W + i) * 3; if (dir[1] > -0.004) { img[q] = sky[0]; img[q + 1] = sky[1]; img[q + 2] = sky[2]; continue; } const t = -cam.p[1] / dir[1], X = cam.p[0] + dir[0] * t, Zz = cam.p[2] + dir[2] * t, c = o.ground ? o.ground(X, Zz) : null, s = Math.floor(X / 2 + 100) & 1 ? 1 : 0.9; img[q] = c ? c[0] : 0.135 * s; img[q + 1] = c ? c[1] : 0.36 * s; img[q + 2] = c ? c[2] : 0.09 * s; }
  const tri = (a, b, c, ca, cb, cc, sh) => { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]))), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6 || a[2] < 0.1 || b[2] < 0.1 || c[2] < 0.1) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / D, v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, q = y * W + x; if (sh) { if (Z[q] > 0) { Z[q] = -1; img[q * 3] *= 0.62; img[q * 3 + 1] *= 0.62; img[q * 3 + 2] *= 0.66; } continue; } if (z < Z[q]) { Z[q] = z; const w = 1 - u - v; for (let k = 0; k < 3; k++) img[q * 3 + k] = ca[k] * w + cb[k] * u + cc[k] * v; } } };
  const L = []; for (const a of A.a) { if (!a.active) continue; const cos = A.art?.who?.[a.i]?.costume, g = cos ? A.art.cos[cos]?.g : null;
    if (g) { const p = g.attributes, n = p.position.count; L.push({ a, V: skin(A, a, p.position.array, p.aBone.array, n), I: g.index.array, slot: (i) => p.aX.array[i * 4 + 2] | 0, k: (i) => p.aX.array[i * 4] }); }
    else { const b = A.geos.body, p = b.attributes, B = p.aBone.array, S = p.aSlot.array, mask = A.lookData[a.i * LW * 4 + 3] | 0; L.push({ a, V: skin(A, a, p.position.array, B, p.position.count, (i) => { const vr = Math.round(B[i * 4 + 3]); return !vr || ((mask >> vr) & 1); }), I: b.index.array, slot: (i) => S[i * 2] | 0, k: (i) => S[i * 2 + 1], flat: true }); } }
  const Q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const { V, I } of L) for (let i = 0; i < I.length; i += 3) { let bad = false; for (let k = 0; k < 3; k++) { const v = I[i + k] * 3, h = V[v + 1]; if (h !== h) { bad = true; break; } cam.pr(V[v] + SH[0] * Math.max(0, h), 0.01, V[v + 2] + SH[1] * Math.max(0, h), Q[k]); } if (!bad) tri(Q[0], Q[1], Q[2], null, null, null, true); }
  for (let i = 0; i < Z.length; i++) if (Z[i] < 0) Z[i] = 1e9;
  const lit = (nx, ny, nz, c) => { const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const d = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * 0.86, a = 0.42 + 0.16 * ny; return [c[0] * (a + d), c[1] * (a + d * 0.95), c[2] * (a * 1.08 + d * 0.8)]; };
  for (const { a, V, I, slot, k, flat } of L) {
    const n = V.length / 3, N = new Float32Array(n * 3); // normais por vértice, somadas das faces (as peças são fechadas e viradas para fora)
    for (let i = 0; i < I.length; i += 3) { const q = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; if (V[q[0] + 1] !== V[q[0] + 1] || V[q[1] + 1] !== V[q[1] + 1] || V[q[2] + 1] !== V[q[2] + 1]) continue; const e = [0, 1, 2].map((j) => V[q[1] + j] - V[q[0] + j]), f = [0, 1, 2].map((j) => V[q[2] + j] - V[q[0] + j]), nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; for (const v of q) { N[v] += nx; N[v + 1] += ny; N[v + 2] += nz; } }
    for (let i = 0; i < I.length; i += 3) { const q = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; if (V[q[0] + 1] !== V[q[0] + 1] || V[q[1] + 1] !== V[q[1] + 1] || V[q[2] + 1] !== V[q[2] + 1]) continue; for (let j = 0; j < 3; j++) cam.pr(V[q[j]], V[q[j] + 1], V[q[j] + 2], Q[j]);
      const s = slot(I[i]), kk = k(I[i]) || 1, p = (a.i * LW + s) * 4, c = [A.lookData[p] * kk, A.lookData[p + 1] * kk, A.lookData[p + 2] * kk]; let C;
      if (flat) { const e = [0, 1, 2].map((j) => V[q[1] + j] - V[q[0] + j]), f = [0, 1, 2].map((j) => V[q[2] + j] - V[q[0] + j]); let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; if (nx * (cam.p[0] - V[q[0]]) + ny * (cam.p[1] - V[q[0] + 1]) + nz * (cam.p[2] - V[q[0] + 2]) < 0) { nx = -nx; ny = -ny; nz = -nz; } const x = lit(nx, ny, nz, c); C = [x, x, x]; }
      else C = q.map((v) => lit(N[v], N[v + 1], N[v + 2], c));
      tri(Q[0], Q[1], Q[2], C[0], C[1], C[2]); }
  }
  return img;
}
/** Grava a folha em JPEG com as legendas [texto, x, y]. */
function save(sheet, name, tags = []) {
  const ppm = path.join(TMP, name + '.ppm'), jpg = path.join(OUT, name + '.jpg'); sheet.save(ppm);
  const py = 'import sys, json\nfrom PIL import Image, ImageDraw, ImageFont\nim = Image.open(sys.argv[1]).convert("RGB")\nd = ImageDraw.Draw(im)\ntry:\n    f = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-SemiBold.otf", 15)\nexcept OSError:\n    f = ImageFont.load_default(15)\nfor t, x, y in json.loads(sys.argv[3]):\n    d.text((x, y), t, font=f, fill=(255, 255, 255), stroke_width=2, stroke_fill=(20, 40, 30))\nim.save(sys.argv[2], quality=90)\n';
  execFileSync('python3', ['-I', '-c', py, ppm, jpg, JSON.stringify(tags)], { stdio: 'inherit' }); console.log(path.relative(ROOT, jpg), `${sheet.w}×${sheet.h}`); return jpg;
}

// ---------- Elenco ----------
const SK = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'], HR = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'], CASA = { primary: '#0b7a80', secondary: '#f2c14e' }, FORA = { primary: '#b3262e', secondary: '#f5f1e6' };
export const jog = (k = 0, c = CASA) => ({ outfit: 'kit', shirt: c.primary, shorts: '#f4f4ef', socks: c.primary, trim: c.secondary, number: 7 + k, id: `j${k}`, skin: SK[(k * 5 + 2) % 6], hair: HR[k % 6], hairStyle: 'short' });
export const crianca = (k = 0, c = CASA) => ({ outfit: 'kid', shirt: c.primary, shorts: '#f4f4ef', socks: c.primary, trim: c.secondary, skin: SK[(k * 3 + 1) % 6], hair: HR[(k + 2) % 6], id: `k${k}`, hairStyle: 'short' });
const mk = (n) => { const A = new Actors({ count: n, height: 1.9 }); return A; };
const poe = (A, i, look, x = 0, z = 0, f = 0, st = 'play') => { A.setLook(i, look); A.setActive(i, true); A.place(i, x, z, f); A.setStance(i, st); };
const run = (A, s, hook) => { const n = Math.max(1, Math.round(s * 60)); for (let i = 0; i < n; i++) { hook?.(s / n); A.update(s / n); } };
const TODOS = CLUBS.flat(3).filter((t) => t && t.name && t.colors), semente = { sim: { seed: String(flag('semente', 'beira')) } };
const elenco = (n) => { const L = [], seen = new Set(); for (const t of TODOS) { const m = mascotOf(t, semente); if (seen.has(m.species)) continue; seen.add(m.species); L.push({ club: t, m }); if (L.length >= n) break; } return L; };
/** Câmera em volta de um ponto: azimute, distância, altura, alvo. */
const orbit = (x, z, az, d, h, y, fov, w, hh) => new Cam([x + Math.sin(az) * d, h, z + Math.cos(az) * d], [x, y, z], fov, w, hh);

if (flag('folha')) {
  const n = flag('folha') === true ? 12 : +flag('folha'), L = elenco(n), cols = +flag('cols', n > 12 ? 5 : 4), w = 300, h = 380, sh = new Sheet(w * cols, h * Math.ceil(L.length / cols)), tags = [], az = +flag('az', 0.0);
  L.forEach(({ club, m }, i) => { const A = mk(1); poe(A, 0, mascotLook(m), 0, 0, 0.4); run(A, 0.5); if (i % 3 === 1) { A.act(0, 'wave-fans'); run(A, 0.9); } else if (i % 3 === 2) { A.act(0, 'celebrate', { style: 'arms' }); run(A, 0.5); }
    const x = (i % cols) * w, y = Math.floor(i / cols) * h; sh.put(paint(A, orbit(0, 0, az, 7.2, 1.35, 1.2, 25, w * 2, h * 2)), w * 2, h * 2, x, y); tags.push([`${m.name}, ${m.article} ${m.label}`, x + 8, y + 8], [club.name, x + 8, y + h - 26]); A.dispose?.(); });
  save(sh, String(flag('nome', 'mascotes')), tags); for (const { m } of L) console.log(' ', m.full);
}
if (flag('especies')) {
  const az = flag('costas') ? Math.PI - 0.45 : flag('lado') ? Math.PI / 2 : 0.35, cols = 7, w = 230, h = 330, sh = new Sheet(w * cols, h * Math.ceil(COSTUMES.length / cols)), tags = [];
  COSTUMES.forEach((id, i) => { const A = mk(1), m = mascotOfSpecies(id, i % 2 ? FORA : CASA, i); poe(A, 0, mascotLook(m), 0, 0, 0); run(A, 0.5); const x = (i % cols) * w, y = Math.floor(i / cols) * h; sh.put(paint(A, orbit(0, 0, az, 7.2, 1.35, 1.2, 25, w * 2, h * 2)), w * 2, h * 2, x, y); tags.push([`${id} · ${A.art.cos[`mascote-${id}`].g.index.count / 3} tri`, x + 6, y + 6]); });
  save(sh, `especies${flag('costas') ? '-costas' : flag('lado') ? '-lado' : ''}`, tags);
}
if (flag('gesto')) {
  const id = String(flag('id', 'galo')), names = String(flag('gesto')).split(','), N = +flag('n', 8), w = 220, h = 290, sh = new Sheet(w * N, h * names.length), tags = [], { STANCES } = await imp('js/scene/actors-moves.js');
  names.forEach((name, r) => { const A = mk(1); poe(A, 0, mascotLook(mascotOfSpecies(id, CASA)), 0, 0, 0); run(A, 0.4); let d = 3; if (STANCES[name]) A.setStance(0, name); else d = A.act(0, name, {})?.duration || 2; let t = 0; for (let k = 0; k < N; k++) { const s = 0.05 + k * (d - 0.1) / (N - 1); run(A, s - t); t = s; const a = A.get(0); sh.put(paint(A, orbit(a.x, a.z, +flag('az', 0.6), 8.5, 1.5, 1.05, 25, w * 2, h * 2)), w * 2, h * 2, k * w, r * h); } tags.push([`${name} (${id})`, 6, r * h + 6]); });
  save(sh, `gesto-${names[0]}`, tags);
}
if (flag('tira')) {
  const { Mascot, MASCOT_ACTS } = await imp('js/scene/mascot.js'), names = flag('tira') === true ? Object.keys(MASCOT_ACTS) : String(flag('tira')).split(','), N = +flag('n', 8), w = +flag('w', 240), h = +flag('h', 250), tags = [], sh = new Sheet(w * N, h * names.length), id0 = String(flag('id', ''));
  names.forEach((name, r) => {
    const A = mk(8), id = id0 || COSTUMES[(r * 5 + 3) % COSTUMES.length], c = r % 2 ? FORA : CASA, m = mascotOfSpecies(id, c, r); for (let k = 0; k < 4; k++) { poe(A, 1 + k, crianca(k, c), 6 + k, 6, 0); A.setActive(1 + k, false); } for (let k = 0; k < 3; k++) { poe(A, 5 + k, jog(k, c), 8 + k, 6, 0); A.setActive(5 + k, false); }
    const mk2 = new Mascot({ actors: A, i: 0, kids: [1, 2, 3, 4], mates: [5, 6, 7], seed: 7 + r }); mk2.dress(m); mk2.setPlace({ home: { x: 0, z: 0, f: 0 }, crowd: { x: 0, z: -5, f: 0 }, tunnel: { x: -7, z: 0 }, centre: { x: 6, z: 2 } }); run(A, 0.3, (dt) => mk2.update(dt)); const d = mk2.play(name) || 4; let t = 0;
    for (let k = 0; k < N; k++) { const s = 0.1 + k * (d - 0.2) / (N - 1); run(A, s - t, (dt) => mk2.update(dt)); t = s; const a = A.get(0), wide = MASCOT_ACTS[name].wide; sh.put(paint(A, wide ? orbit(a.x + (wide.x || 0), a.z + (wide.z || 0), +flag('az', 0.5), wide.d || 15, 3.2, 0.9, 21, w * 2, h * 2) : orbit(a.x, a.z, +flag('az', 0.6), 9, 1.6, 1.05, 25, w * 2, h * 2)), w * 2, h * 2, k * w, r * h); }
    tags.push([`${name}: ${MASCOT_ACTS[name].pt || ''} (${m.name}, ${m.label}) ${d.toFixed(1)} s`, 6, r * h + 6]);
  });
  save(sh, String(flag('nome', `mascote-${names.length > 3 ? 'comportamentos' : names.join('-')}`)), tags);
}
