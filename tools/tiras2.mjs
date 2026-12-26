// Tiras do Repertório 2 (js/scene/moves-play2*.js: arbitragem, contato, reações curtas e locomoção), sem navegador.
// Reaproveita o método de tools/tiras.mjs (o Actors de verdade rodando no node, o mesmo rasterizador e as mesmas medidas), sem tocar nele nem na pasta dele:
// aqui as imagens saem em out/anim-jogo2/ e os temporários em /tmp/tiras2/. O que este tem a mais:
//   - registra PLAY2 e PLAY2_STANCES numa cópia em memória, do jeito que a linha que falta em moves-play.js vai fazer, e acusa nome repetido;
//   - cada gesto sai numa folha com três câmeras (três quartos pela frente, de frente e de costas, a 5 m, como a câmera dos lances decisivos);
//   - desenha os adereços (cartão, bandeira do assistente, placa, garrafa) e um segundo ator (`duo` na ficha: quem faz a falta e quem sofre);
//   - mede também braço atravessando o tronco e joelho ou cotovelo dobrando ao contrário;
//   - roda poses de locomoção em velocidade (andar, trote, pique, de costas, de lado) e mede o pé cravado.
// Uso:
//   node tools/tiras2.mjs [nomes...] [--fam=juiz|contato|reacao|locomocao] [--cams=lado,frente,costas] [--n=8] [--foot=-1] [--sem-img] [--tempos=a,b,c]
//   node tools/tiras2.mjs --pose=nome [--v=5] [--rumo=frente|costas|lado] [--ciclos=1]      pose-base andando (sem --pose: a locomoção pura do motor)
//   node tools/tiras2.mjs --registro                                                          só confere o registro e os nomes
//   node tools/tiras2.mjs --toque=inside nome                                                 onde a bola encosta na parte do corpo no instante do toque (para escrever `ball`)
//   node tools/tiras2.mjs --ficha                                                             imprime a tabela do Repertório 2 (para colar em docs/ANIMACOES.md)
import { register } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), three = pathToFileURL(path.join(ROOT, 'tools/node_modules/three/build/three.module.min.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s.includes('cdn.jsdelivr.net/npm/three@')) return {url:${JSON.stringify(three)},shortCircuit:true}; return n(s,c); } export async function load(u,c,n){ if(u.startsWith('file:')&&u.includes('/js/')&&u.endsWith('.js')) return n(u,{...c,format:'module'}); return n(u,c); }`), import.meta.url);
const G2 = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 100 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => G2 }) };
const args = process.argv.slice(2), flag = (k, d) => { const q = args.find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return q ? (q.includes('=') ? q.split('=')[1] : true) : d; }, names = args.filter((x) => !x.startsWith('--'));
const imp = (f) => import(pathToFileURL(path.join(ROOT, 'js/scene', f)).href);
const { Actors } = await imp('actors.js'), { Ball } = await imp('ball.js'), { BW, LW, SLOT } = await imp('actors-body.js'), M = await imp('moves-play.js'), K = await imp('moves-play-kit.js'), AM = await imp('actors-moves.js');
await imp('moves-show.js').catch(() => null); // o repertório da festa também registra nomes: entra só para acusar repetição
const P2 = await imp('moves-play2.js'), PLAY2 = P2.PLAY2 || {}, ST2 = P2.PLAY2_STANCES || {};

// ---------- Registro numa cópia em memória (o que a linha que falta em moves-play.js vai fazer) ----------
const clash = [];
for (const k in PLAY2) if (AM.ACTS[k] && AM.ACTS[k].spec !== PLAY2[k]) clash.push('gesto ' + k);
for (const k in ST2) if (AM.STANCES[k] && AM.STANCES[k] !== ST2[k]) clash.push('pose ' + k);
const ja = Object.keys(PLAY2).filter((k) => M.PLAY[k] === PLAY2[k]).length;
Object.assign(M.PLAY, PLAY2); Object.assign(M.PLAY_STANCES, ST2); M.registerPlay(AM.ACTS, AM.STANCES);
const PLAY = M.PLAY, falta = Object.keys(PLAY2).filter((k) => AM.ACTS[k]?.spec !== PLAY2[k]).concat(Object.keys(ST2).filter((k) => AM.STANCES[k] !== ST2[k]));
if (flag('registro') || clash.length) {
  console.log(`PLAY2: ${Object.keys(PLAY2).length} gestos, ${Object.keys(ST2).length} poses-base; ${ja ? `${ja} já vinham em PLAY (a linha de registro já existe)` : 'ainda fora de moves-play.js (registrados aqui, em memória)'}`);
  console.log(clash.length ? 'NOME REPETIDO (já existe no motor com outro dono): ' + clash.join(', ') : 'nenhum nome repetido com actors-moves, moves-play, moves-daily ou moves-show');
  if (falta.length) console.log('não registrou:', falta.join(', '));
  const bad = []; for (const [k, S] of Object.entries(PLAY2)) { if (!(S.c >= 0) || !(S.d > 0) || !S.pt || !S.fam) bad.push(k + ' (sem c, d, pt ou fam)'); if (S.next && !PLAY[S.next]) bad.push(k + ' encadeia ' + S.next + ', que não existe'); if (S.stance && !AM.STANCES[S.stance]) bad.push(k + ' pede a pose ' + S.stance + ', que não existe'); }
  console.log(bad.length ? 'fichas com problema: ' + bad.join('; ') : 'fichas completas (c, d, pt, fam, encadeamentos e poses existem)');
  if (flag('registro')) process.exit(clash.length || bad.length ? 1 : 0);
}

const OUT = path.join(ROOT, 'out/anim-jogo2'), TMP = '/tmp/tiras2'; fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
const HOME = { shirt: '#0b7a80', shorts: '#f4f4ef', socks: '#f2c14e', number: 10, skin: '#b97a50', hair: '#17110e', hairStyle: 'short', boots: '#e2572b' }, FOE = { shirt: '#b3262e', shorts: '#22282e', socks: '#f5f1e6', number: 5, skin: '#8d5836', hairStyle: 'buzz', hair: '#17110e' },
  GK = { outfit: 'keeper', shirt: '#f4d000', shorts: '#22282e', socks: '#22282e', number: 1, skin: '#d9a077', hair: '#17110e', hairStyle: 'short' }, REF = { referee: true, shirt: '#e9d21f', shorts: '#1b1f24', socks: '#1b1f24', trim: '#1b1f24', skin: '#d9a077', hair: '#17110e', hairStyle: 'short', boots: '#16191c' }, COACH = { outfit: 'staff', shirt: '#27313b', shorts: '#27313b', pants: true, skin: '#d9a077', hair: '#5b5347', cap: false };
const LOOKS = { juiz: REF, bandeira: REF, quarto: REF, goleiro: GK, treinador: COACH, rival: FOE };
const mk = (n = 2) => { const A = new Actors({ count: n, height: 1.9 }); A.a.forEach((a) => { a.kA = 1; a.kS = 1; a.kP = 0; a.nt = 99; }); return A; };
/** Veste o ator conforme a ficha: `who` ('juiz', 'bandeira', 'quarto', 'goleiro', 'treinador') ou a família. */
function dress(A, i, S, look) {
  const who = S?.who || (S?.fam === 'juiz' ? 'juiz' : null); A.setLook(i, look || LOOKS[who] || HOME); const a = A.a[i]; a.kA = a.kS = 1; a.kP = 0; A.setActive(i, true);
  if (who === 'bandeira') A.setProp(i, 'linesflag'); if (who === 'quarto') A.setProp(i, 'board', S.board || { out: 9, in: 18, led: 1 }); if (who === 'juiz') A.setProp(i, 'whistle');
}

// ---------- Superfícies de toque (as mesmas de tiras.mjs) ----------
const SURF = { inside: [16, [0.05, -0.045, 0.06], [1, 0, 0.12]], instep: [16, [0, -0.01, 0.13], [0, 0.45, 1]], outside: [16, [-0.045, -0.04, 0.1], [-0.75, 0.1, 0.8]], toe: [16, [0, -0.055, 0.19], [0, 0, 1]], heel: [16, [0, -0.03, -0.075], [0, 0, -1]], sole: [16, [0, -0.085, 0.08], [0, -1, 0]], shin: [15, [0, -0.2, 0.07], [0, 0, 1]], Linside: [13, [-0.05, -0.045, 0.06], [-1, 0, 0.12]], Loutside: [13, [0.045, -0.04, 0.1], [0.75, 0.1, 0.8]], Linstep: [13, [0, -0.01, 0.13], [0, 0.45, 1]], Lsole: [13, [0, -0.085, 0.08], [0, -1, 0]] };
function surface(a, name) {
  const air = name.endsWith('^'), r = K.BALL_R; name = name.replace('^', ''); const [b, p, n] = SURF[name], R = a.R[b], T = a.T[b], w = (v) => [0, 1, 2].map((k) => R[k * 3] * v[0] + R[k * 3 + 1] * v[1] + R[k * 3 + 2] * v[2]), q = w(p).map((v, k) => v + T[k]), N = w(n), l = Math.hypot(...N);
  if (air || name === 'sole' || name === 'Lsole') return q.map((v, k) => v + N[k] / l * r); const h = Math.hypot(N[0], N[2]) || 1, e = Math.sqrt(Math.max(0.01, r * r - (r - Math.max(0.03, Math.min(r, q[1]))) ** 2)); return [q[0] + N[0] / h * e, r, q[2] + N[2] / h * e];
}

/** Roda a ficha e chama fn(t, A, a, org) a cada quadro. `duo` na ficha põe um segundo ator fazendo outro gesto: ['nome', { x, z, f, at, foot, run, look, stance }] (posição em metros no referencial do primeiro; `at` atrasa). */
function play(name, o = {}, fn, dt = 1 / 60, pre = 0.6) {
  const S = PLAY[name], A = o.A || mk(S.duo ? 2 : 1), a = A.a[0]; dress(A, 0, S); A.place(0, 0, 0, 0); if (S.fam === 'goleiro') A.setStance(0, 'keeper'); if (S.stance) A.setStance(0, S.stance, S.stanceOpts); const v = o.speed ?? S.run ?? 0; if (v) A.place(0, 0, -v * pre, 0);
  if (v) { A.goTo(0, 0, 40, { speed: v }); a.vz = v; a.speed = v; }
  let duo = null; if (S.duo) { const [n2, q = {}] = S.duo, s = a.scale, b = A.a[1]; dress(A, 1, PLAY[n2] || {}, q.look ? LOOKS[q.look] || q.look : PLAY[n2]?.who ? null : FOE); const f = (q.f ?? 0) * Math.PI / 180, vv = q.run ?? PLAY[n2]?.run ?? 0, at = q.at ?? 0, lead = pre + at, bx = (q.x || 0) * s - Math.sin(f) * vv * lead, bz = (q.z || 0) * s - Math.cos(f) * vv * lead; A.place(1, bx, bz, f); if (q.stance) A.setStance(1, q.stance); if (vv) { A.goTo(1, bx + Math.sin(f) * 60, bz + Math.cos(f) * 60, { speed: vv }); b.vx = Math.sin(f) * vv; b.vz = Math.cos(f) * vv; b.speed = vv; } duo = { n2, q, at, done: false }; }
  for (let t = 0; t < pre - 1e-6; t += dt) A.update(dt);
  if (S.lead) for (const [n, q] of S.lead) { A.act(0, n, { plain: 1, foot: o.foot || 1, ...q }); while (a.act && a.act.name === n) A.update(dt); }
  const r = A.act(0, name, { plain: 1, foot: o.foot || 1, ...(S.opts || {}), ...(o.opts || {}) }); a.act.f0 = a.f; if (S.start) A.setStance(0, S.then || 'play'); /* quem levanta do chão: o diretor troca a pose-base na hora */ let t = 0; const org = { x: a.x, z: a.z, f: a.f }; if (v && S.halt) A.halt(0);
  if (S.exit !== undefined && !S.halt) { const sp = K.resolve(S, { ...(S.opts || {}), ...(o.opts || {}) }), th = (sp.turn ? sp.turn[sp.turn.length - 1][1] : 0) * (o.foot < 0 ? -1 : 1) * Math.PI / 180; A.goTo(0, a.x + Math.sin(a.f + th) * 60, a.z + Math.cos(a.f + th) * 60, { speed: S.exitSpeed || 6 }); } // quem sai correndo precisa de um destino
  const second = () => { if (duo && !duo.done && t >= duo.at - 1e-6) { duo.done = true; if (PLAY[duo.n2] || AM.ACTS[duo.n2]) { A.act(1, duo.n2, { plain: 1, foot: duo.q.foot || 1, ...(PLAY[duo.n2]?.opts || {}), ...(duo.q.opts || {}) }); if (PLAY[duo.n2]?.halt) A.halt(1); if (PLAY[duo.n2]?.start) A.setStance(1, PLAY[duo.n2].then || 'play'); } } };
  second(); fn(0, A, a, org); const end = o.end ?? r.duration; while (t < end - 1e-6) { A.update(dt); t += dt; second(); fn(t, A, a, org); } return { r, A };
}
/** Origem do referencial do caminho agora: posição do corpo menos o que o gesto andou. */
function frame(a, org) { const Q = a.act?.K; if (!Q) return { x: a.x, z: a.z, f: org.f }; const c = Math.cos(Q.f), n = Math.sin(Q.f); return { x: a.x - (c * Q.x + n * Q.z), z: a.z - (-n * Q.x + c * Q.z), f: Q.f }; }

// ---------- Rasterizador (o de tiras.mjs, mais os adereços) ----------
const lerp = (a, b, t) => a + (b - a) * t, gm = (x) => 255 * Math.pow(Math.min(1, Math.max(0, x)), 1 / 2.2), SUN = (() => { const v = [-68, 84, 74], l = Math.hypot(...v); return v.map((x) => x / l); })(), SH = [0.81, -0.88];
class Cam { constructor(p, t, fov, w, h) { const f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], l = Math.hypot(...f); this.p = p; this.f = f.map((v) => v / l); const r = [-this.f[2], 0, this.f[0]], q = Math.hypot(...r); this.r = r.map((v) => v / q); const [a, b, c] = this.r, [d, e, g] = this.f; this.u = [b * g - c * e, c * d - a * g, a * e - b * d]; this.k = h / 2 / Math.tan(fov * Math.PI / 360); this.w = w; this.h = h; } pr(x, y, z, o) { x -= this.p[0]; y -= this.p[1]; z -= this.p[2]; const d = x * this.f[0] + y * this.f[1] + z * this.f[2]; o[0] = this.w / 2 + (x * this.r[0] + y * this.r[1] + z * this.r[2]) / d * this.k; o[1] = this.h / 2 - (x * this.u[0] + y * this.u[1] + z * this.u[2]) / d * this.k; o[2] = d; return o; } }
const geoOf = (g) => { const p = g.attributes; return g._r || (g._r = { P: p.position.array, B: p.aBone.array, S: p.aSlot.array, C: p.aCol?.array, I: g.index.array, n: p.position.count, end: g.drawRange?.count < Infinity ? g.drawRange.count : g.index.count }); };
const bg = new Ball({ radius: 0.2 }).geo, BP = bg.attributes.position.array, BC = bg.attributes.color.array;
function shot(A, cam, ball, rot) {
  const W = cam.w, H = cam.h, img = new Float32Array(W * H * 3), Z = new Float32Array(W * H).fill(1e9), dir = [0, 0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5 - W / 2) / cam.k, y = -(j + 0.5 - H / 2) / cam.k; for (let k = 0; k < 3; k++) dir[k] = cam.f[k] + cam.r[k] * x + cam.u[k] * y; const q = (j * W + i) * 3; if (dir[1] > -0.004) { img[q] = 0.6; img[q + 1] = 0.73; img[q + 2] = 0.78; continue; } const t = -cam.p[1] / dir[1], X = cam.p[0] + dir[0] * t, Zz = cam.p[2] + dir[2] * t, s = ((Math.floor(Zz) & 1) ^ (Math.floor(X) & 1)) ? 1 : 0.9, l = Math.abs(X - Math.round(X)) < 0.012 || Math.abs(Zz - Math.round(Zz)) < 0.012 ? 0.82 : 1; img[q] = 0.135 * s * l; img[q + 1] = 0.36 * s * l; img[q + 2] = 0.09 * s * l; }
  const tri = (a, b, c, col, sh) => { const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]))), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-6 || a[2] < 0.1 || b[2] < 0.1 || c[2] < 0.1) return; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / D, v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, q = y * W + x; if (sh) { if (Z[q] > 0) { Z[q] = -1; img[q * 3] *= 0.62; img[q * 3 + 1] *= 0.62; img[q * 3 + 2] *= 0.66; } continue; } if (z < Z[q]) { Z[q] = z; img[q * 3] = col[0]; img[q * 3 + 1] = col[1]; img[q * 3 + 2] = col[2]; } } };
  // Malhas: o corpo de cada ator e, se houver, os adereços dele (mesma regra de visibilidade do shader).
  const list = [], skin = (a, g, on) => { const V = new Float32Array(g.n * 3), BD = A.boneData, base = a.i * BW * 4; for (let i = 0; i < g.n; i++) { if (!on(Math.round(g.B[i * 4 + 3]))) { V[i * 3 + 1] = NaN; continue; } const w = g.B[i * 4 + 2], x = g.P[i * 3], y = g.P[i * 3 + 1], z = g.P[i * 3 + 2]; for (let r = 0; r < 3; r++) { const e = (b) => { const p = base + b * 12 + r * 4; return BD[p] * x + BD[p + 1] * y + BD[p + 2] * z + BD[p + 3]; }; V[i * 3 + r] = lerp(e(g.B[i * 4]), w ? e(g.B[i * 4 + 1]) : 0, w); } } list.push([a, V, g]); };
  for (const a of A.a) { if (!a.active) continue; const L = A.lookData, lb = a.i * LW * 4, mask = L[lb + 3] | 0, pid = Math.round(L[lb + 7]), ex = L[lb + SLOT.x1 * 4 + 3] | 0; skin(a, geoOf(A.geos.body), (v) => !v || ((mask >> v) & 1)); for (const q of A.sets) if (q && (pid || ex)) skin(a, geoOf(q.g), (k) => (k >= 40 ? (ex >> (k - 40)) & 1 : k === pid)); }
  const p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0], Q = [p0, p1, p2]; for (const [, V, g] of list) for (let i = 0; i < g.end; i += 3) { let bad = false; for (let k = 0; k < 3; k++) { const v = g.I[i + k] * 3, h = V[v + 1]; if (h !== h) { bad = true; break; } cam.pr(V[v] + SH[0] * Math.max(0, h), 0.01, V[v + 2] + SH[1] * Math.max(0, h), Q[k]); } if (!bad) tri(p0, p1, p2, null, true); } if (ball) for (let i = 0; i < BP.length; i += 9) { for (let k = 0; k < 3; k++) cam.pr(ball[0] + BP[i + k * 3] + SH[0] * ball[1], 0.01, ball[2] + BP[i + k * 3 + 2] + SH[1] * ball[1], Q[k]); tri(p0, p1, p2, null, true); } for (let i = 0; i < Z.length; i++) if (Z[i] < 0) Z[i] = 1e9;
  const lit = (nx, ny, nz, c) => { const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const d = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * 0.86, a = 0.42 + 0.16 * ny; return [c[0] * (a + d), c[1] * (a + d * 0.95), c[2] * (a * 1.08 + d * 0.8)]; };
  for (const [a, V, g] of list) for (let i = 0; i < g.end; i += 3) { const q = [g.I[i], g.I[i + 1], g.I[i + 2]].map((k) => k * 3); if (V[q[0] + 1] !== V[q[0] + 1] || V[q[1] + 1] !== V[q[1] + 1] || V[q[2] + 1] !== V[q[2] + 1]) continue; for (let k = 0; k < 3; k++) cam.pr(V[q[k]], V[q[k] + 1], V[q[k] + 2], Q[k]); const e = [0, 1, 2].map((k) => V[q[1] + k] - V[q[0] + k]), f = [0, 1, 2].map((k) => V[q[2] + k] - V[q[0] + k]); let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; if (nx * (cam.p[0] - V[q[0]]) + ny * (cam.p[1] - V[q[0] + 1]) + nz * (cam.p[2] - V[q[0] + 2]) < 0) { nx = -nx; ny = -ny; nz = -nz; } const vi = g.I[i], s = g.S[vi * 2], k = g.S[vi * 2 + 1], L = (a.i * LW + (s | 0)) * 4, c = s < -0.5 && g.C ? [g.C[vi * 4] * k, g.C[vi * 4 + 1] * k, g.C[vi * 4 + 2] * k] : [A.lookData[L] * k, A.lookData[L + 1] * k, A.lookData[L + 2] * k]; tri(p0, p1, p2, lit(nx, ny, nz, c)); }
  if (ball) { const c = Math.cos(rot || 0), s = Math.sin(rot || 0); for (let i = 0; i < BP.length; i += 9) { const v = []; for (let k = 0; k < 3; k++) { const x = BP[i + k * 3], y = BP[i + k * 3 + 1], z = BP[i + k * 3 + 2]; v.push([x, y * c - z * s, y * s + z * c]); cam.pr(ball[0] + v[k][0], ball[1] + v[k][1], ball[2] + v[k][2], Q[k]); } const n = [0, 1, 2].map((k) => v[0][k] + v[1][k] + v[2][k]); tri(p0, p1, p2, lit(...n, [BC[i], BC[i + 1], BC[i + 2]])); } }
  return img;
}
/** Junta quadros (com dupla resolução) numa folha RGB. */
class Sheet { constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 3).fill(255); } put(img, W, H, x0, y0) { for (let j = 0; j < H / 2; j++) for (let i = 0; i < W / 2; i++) for (let k = 0; k < 3; k++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += img[((j * 2 + b) * W + i * 2 + a) * 3 + k]; this.d[((y0 + j) * this.w + x0 + i) * 3 + k] = gm(s / 4); } } bar(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) for (let k = 0; k < 3; k++) this.d[(j * this.w + i) * 3 + k] = c[k]; } save(f) { fs.writeFileSync(f, Buffer.concat([Buffer.from(`P6\n${this.w} ${this.h}\n255\n`), Buffer.from(this.d)])); } }

// Câmeras em metros a partir do ator (x < 0 é a direita dele, z > 0 a frente): três quartos pela frente, perfil, de costas em três quartos (a dos lances decisivos), de frente, baixa por trás.
const CAMS = { lado: [-4.3, 1.45, 3.3], esq: [4.3, 1.45, 3.3], perfil: [-5.4, 1.3, 0.3], costas: [-2.4, 1.7, -4.8], frente: [-0.8, 1.4, 5.4], baixa: [1.6, 0.8, -6.2], cima: [-0.6, 7.5, -3.2] };
const camList = (S) => String(flag('cams', S?.cams || 'lado,frente,costas')).split(',').filter((c) => CAMS[c]);
const W0 = +flag('w', 168), H0 = +flag('h', 204);
class V3 { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
function strip(name) {
  const S = PLAY[name], m = +flag('foot', 1), N = +flag('n', 8), cams = camList(S), sh = new Sheet(W0 * N, H0 * cams.length), c = S.c, tail = S.tail ?? 0, d = M.chain(name) > S.d && flag('cadeia') ? M.chain(name) : S.d + tail, T = flag('tempos') ? String(flag('tempos')).split(',').map(Number) : S.shots || (N === 8 ? [0.02, c * 0.4, c * 0.76, c, c + (d - c) * 0.14, c + (d - c) * 0.34, c + (d - c) * 0.62, d - 0.03] : Array.from({ length: N }, (_, i) => 0.02 + i * (d - 0.05) / (N - 1))); let k = 0; const cx = S.view?.[0] ?? 0, cy = S.view?.[1] ?? 0.92, fov = S.view?.[2] ?? 27;
  let last = null, spec = S; play(name, { foot: m, end: d }, (t, A, a, org) => { const fr = a.act?.name === name ? (last = frame(a, org)) : last || frame(a, org); while (k < T.length && t >= T[k] - 1e-4) { const SS = a.act?.spec && a.act.name === name ? (spec = a.act.spec) : spec, hb = a.act?.ballAt?.(a, new V3()), q = K.ballAt(name, SS, T[k], m), C0 = Math.cos(fr.f), S0 = Math.sin(fr.f), s = a.scale, b = S.noBall ? null : hb ? [hb.x, hb.y, hb.z] : q ? [fr.x + s * (C0 * q[0] + S0 * q[2]), q[1] * s, fr.z + s * (-S0 * q[0] + C0 * q[2])] : null, ox = a.x + (S.view?.[3] ?? 0), oz = a.z + (S.view?.[4] ?? 0) + cx;
    cams.forEach((cn, r) => { const cp = CAMS[cn], cam = new Cam([ox + cp[0], cp[1], oz + cp[2]], [ox, cy, oz], fov, W0 * 2, H0 * 2); sh.put(shot(A, cam, b, t * 6), W0 * 2, H0 * 2, k * W0, r * H0); }); if (Math.abs(T[k] - c) < 1e-6) sh.bar(k * W0, 0, W0, 4, [226, 60, 40]); if (k) sh.bar(k * W0, 0, 1, H0 * cams.length, [255, 255, 255]); k++; } }, 1 / 60, S.pre ?? 0.9);
  const f = name + (m < 0 ? '-esq' : ''); sh.save(path.join(TMP, f + '.ppm')); return [f, `${name}  ${S.pt || ''}  toque ${c.toFixed(2)} dur ${S.d.toFixed(2)}  [${T.map((t) => t.toFixed(2)).join(' ')}]`];
}

// ---------- Medidas ----------
const C = K.C, inTorso = (a, p) => { const R = a.R[2], T = a.T[2], d = [p[0] - T[0], p[1] - T[1], p[2] - T[2]], x = R[0] * d[0] + R[3] * d[1] + R[6] * d[2], y = R[1] * d[0] + R[4] * d[1] + R[7] * d[2], z = R[2] * d[0] + R[5] * d[1] + R[8] * d[2]; if (y > 0.2 || y < -0.36) return 2; return Math.hypot(x / 0.165, (z - 0.01) / 0.115); };
/** Pé cravado que anda (m/s), tranco de articulação, braço dentro do tronco (1 = na pele; abaixo de 0,7 atravessou), joelho e cotovelo ao contrário (graus). */
function probe() {
  const out = { slip: 0, slipAt: 0, jerk: 0, at: 0, bone: '', arm: 2, armAt: 0, armPart: '', knee: 0, elbow: 0, low: 0 }, prev = [null, null]; let B0 = null, B1 = null;
  return { out, step(t, a, dt = 1 / 60) {
    for (let i = 0; i < 2; i++) { const k = i ? C.ikR : C.ikL, q = a.foot[i]; if (a.P[k] > 0.98 && q.plant && q.y < 0.004 && a.jumpY < 0.01) { if (prev[i]) { const v = Math.hypot(q.x - prev[i][0], q.z - prev[i][1]) / dt; if (v > out.slip) { out.slip = v; out.slipAt = t; } } prev[i] = [q.x, q.z]; } else prev[i] = null; }
    const c = Math.cos(a.f), n = Math.sin(a.f), pt = [0, 2, 4, 7, 10, 13, 16].map((b) => { const q = a.T[b]; return [a.x + a.scale * (c * q[0] + n * q[2]), q[1] * a.scale, a.z + a.scale * (-n * q[0] + c * q[2])]; }); if (B0 && B1) pt.forEach((p, i) => { const j = Math.hypot(...p.map((v, k) => v - 2 * B1[i][k] + B0[i][k])) / dt / dt; if (j > out.jerk && t > 0.03) { out.jerk = j; out.at = t; out.bone = ['quadril', 'peito', 'cabeça', 'mãoE', 'mãoD', 'péE', 'péD'][i]; } }); B0 = B1; B1 = pt;
    for (const [b, nm, lim] of [[6, 'cotoveloE', 1], [9, 'cotoveloD', 1], [7, 'punhoE', 1], [10, 'punhoD', 1]]) { const v = inTorso(a, a.T[b]) / lim; if (v < out.arm) { out.arm = v; out.armAt = t; out.armPart = nm; } }
    for (const [k, ik] of [[C.Lk, C.ikL], [C.Rk, C.ikR]]) if (a.P[ik] < 0.5 && a.P[k] < out.knee) out.knee = a.P[k]; for (const k of [C.Le, C.Re]) if (a.P[k] < out.elbow) out.elbow = a.P[k];
    for (const b of [13, 16]) out.low = Math.min(out.low, a.T[b][1] - 0.085);
  } };
}
/** Deriva: canal que leva mais de `gap` s para ir de um valor a outro bem diferente (faltou uma chave de espera antes da mudança). */
function drift(name, gap = 0.85) {
  const S = K.resolve(PLAY[name], PLAY[name].opts || {}), L = typeof S.keys === 'function' ? S.keys({}, { scale: 1.055 }) : S.keys, tr = {}, out = [];
  for (const [t, k] of L) for (const c in k) (tr[c] || (tr[c] = [])).push([t, k[c]]);
  const at = (c, t) => { const q = tr[c]; if (!q) return 0; let v = 0; for (const [u, x] of q) if (u <= t + 1e-6) v = x; return v; };
  for (const c in tr) { if (/^(Lq|Rq|LP|RP)$/.test(c)) continue; const q = tr[c], hand = /^[LR][soew]$/.test(c) ? c[0] + 'I' : null, big = /^(LX|LY|LZ|RX|RY|RZ|px|py|pz|jy)$/.test(c) ? 0.12 : /^(LI|RI|ikL|ikR|gnd)$/.test(c) ? 9 : 28;
    for (let i = 1; i < q.length; i++) if (q[i][0] - q[i - 1][0] > gap && Math.abs(q[i][1] - q[i - 1][1]) > big) { if (hand && at(hand, (q[i - 1][0] + q[i][0]) / 2) > 0.5 && at(hand, q[i][0] - 0.3) > 0.5) continue; if (/^[LR][XYZ]$/.test(c) && at(c[0] + 'I', q[i][0] - 0.01) < 0.5 && at(c[0] + 'I', q[i - 1][0]) < 0.5) continue; out.push(`${c} ${q[i - 1][0].toFixed(2)}→${q[i][0].toFixed(2)}`); } }
  return out;
}
function measure(name) { const pr = probe(); play(name, { foot: +flag('foot', 1) }, (t, A, a) => pr.step(t, a), 1 / 60); return pr.out; }
const fmt = (e) => `pé ${e.slip.toFixed(2)} m/s${e.slip > 0.25 ? ' (' + e.slipAt.toFixed(2) + ')' : ''}  tranco ${e.jerk.toFixed(0)} (${e.bone} ${e.at.toFixed(2)})  braço ${e.arm.toFixed(2)}${e.arm < 0.8 ? ' (' + e.armPart + ' ' + e.armAt.toFixed(2) + ')' : ''}${e.knee < -2 ? '  JOELHO ' + e.knee.toFixed(0) : ''}${e.elbow < -2 ? '  COTOVELO ' + e.elbow.toFixed(0) : ''}`;

/** PPMs → JPEG com legenda, em out/anim-jogo2/. */
function finish(items) { if (!items.length) return; const py = `import sys\nfrom PIL import Image, ImageDraw, ImageFont\ntry:\n    f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 13)\nexcept OSError:\n    f = ImageFont.load_default(13)\na = sys.argv[1:]\nfor i in range(0, len(a) - 2, 2):\n    im = Image.open(a[0] + '/' + a[i + 2] + '.ppm').convert('RGB')\n    ImageDraw.Draw(im).text((6, 5), a[i + 3], font=f, fill=(255, 255, 255), stroke_width=2, stroke_fill=(20, 40, 30))\n    im.save(a[1] + '/' + a[i + 2] + '.jpg', quality=84)\n    print(a[1] + '/' + a[i + 2] + '.jpg', im.size)\n`; execFileSync('python3', ['-I', '-c', py, TMP, OUT, ...items.flat()], { stdio: 'inherit' }); for (const [f] of items) fs.rmSync(path.join(TMP, f + '.ppm'), { force: true }); }

// ---------- Locomoção: pose-base andando ----------
if (flag('pose') !== undefined || flag('andar')) {
  const pose = flag('pose') === true ? null : flag('pose', null), list = String(flag('v', '1.3,3,5.2,7.6')).split(',').map(Number), rumo = flag('rumo', 'frente'), N = +flag('n', 8), cams = camList(ST2[pose]), items = [], who = ST2[pose]?.who;
  for (const v of list) {
    const A = mk(1), a = A.a[0]; dress(A, 0, { who }); A.place(0, 0, 0, rumo === 'costas' ? Math.PI : rumo === 'lado' ? Math.PI / 2 : 0); if (pose) A.setStance(0, pose, ST2[pose]?.opts); const goal = () => A.goTo(0, 0, a.z + 60, { speed: v, face: rumo === 'costas' ? { x: 0, z: a.z - 30 } : rumo === 'lado' ? { x: 30, z: a.z + 0.001 } : null });
    const dt = 1 / 60, pr = probe(); let t = 0; goal(); for (; t < 2.2; t += dt) { goal(); A.update(dt); } // embala
    const p0 = a.phase; let cyc = 0, tc = 0, lp = p0; for (let i = 0; i < 400 && cyc < 1; i++) { goal(); A.update(dt); tc += dt; let d = a.phase - lp; if (d < -0.5) d += 1; cyc += d; lp = a.phase; } const per = tc * (+flag('ciclos', 1)); // duração de um ciclo
    const sh = new Sheet(W0 * N, H0 * cams.length); let k = 0; for (let u = 0; k < N; u += dt) { goal(); A.update(dt); pr.step(u, a, dt); if (u >= k * per / N - 1e-6) { const f = a.f; cams.forEach((cn, r) => { const cp = CAMS[cn], cf = Math.cos(f), sf = Math.sin(f), wx = cf * cp[0] + sf * cp[2], wz = -sf * cp[0] + cf * cp[2], cam = new Cam([a.x + wx, cp[1], a.z + wz], [a.x, 0.92, a.z], 27, W0 * 2, H0 * 2); sh.put(shot(A, cam, null, 0), W0 * 2, H0 * 2, k * W0, r * H0); }); if (k) sh.bar(k * W0, 0, 1, H0 * cams.length, [255, 255, 255]); k++; } }
    for (let u = 0; u < 1.5; u += dt) { goal(); A.update(dt); pr.step(u, a, dt); }
    const e = pr.out, f = `pose-${pose || 'motor'}-${rumo}-${String(v).replace('.', '_')}`; console.log(f.padEnd(34), `v ${a.speed.toFixed(2)}  ciclo ${per.toFixed(2)} s  passada ${(a.speed * per / 2 / a.scale).toFixed(2)} m`, fmt(e)); if (!flag('sem-img')) { sh.save(path.join(TMP, f + '.ppm')); items.push([f, `${pose || 'motor'}  ${rumo}  ${v} u/s  ciclo ${per.toFixed(2)} s`]); }
  }
  finish(items); process.exit(0);
}

if (flag('toque')) { const part = String(flag('toque')); for (const n of names) { const S = PLAY[n]; if (!S) continue; const want = flag('em') ? String(flag('em')).split(',').map(Number) : [S.c]; let k = 0; play(n, { speed: flag('parado') ? 0 : undefined }, (t, A, a, org) => { while (k < want.length && t >= want[k] - 1e-4) { const p = surface(a, part), Q = a.act?.K || { x: 0, z: 0, f: org.f }, d = a.f - Q.f, c = Math.cos(d), s = Math.sin(d); console.log(n, part, 't', want[k].toFixed(2), [c * p[0] + s * p[2] + Q.x / a.scale, p[1], -s * p[0] + c * p[2] + Q.z / a.scale].map((v) => +v.toFixed(3))); k++; } }, 1 / 240, 0.8); } process.exit(0); }

if (flag('ficha')) {
  const FAM = { juiz: 'Juiz, bandeiras e quarto árbitro', contato: 'Contato e queda', reacao: 'Reações curtas', locomocao: 'Locomoção (gestos)' }, N = (v) => v.toFixed(2).replace('.', ','), L = [];
  for (const f in FAM) { const G = Object.entries(PLAY2).filter(([, S]) => S.fam === f); if (!G.length) continue; L.push(`### ${FAM[f]} (${G.length})`, '', '| Gesto | O que é | Ápice ou toque | Duração | Entra | Depois |', '| --- | --- | --- | --- | --- | --- |'); for (const [n, S] of G) L.push(`| \`${n}\` | ${S.pt} | ${N(S.c)} s | ${N(M.chain(n))} s | ${S.run ? `correndo (${N(S.run)} u/s)` : S.stance ? `da pose \`${S.stance}\`` : 'parado'}${S.who ? `; ${S.who}` : ''} | ${S.next ? `encadeia \`${S.next}\`` : S.then ? `deixe a pose \`${S.then}\`` : S.exit !== undefined ? 'sai correndo' : 'volta à base'} |`); L.push(''); }
  L.push(`### Poses-base (${Object.keys(ST2).length})`, '', '| Pose | O que é | Velocidade (u/s) |', '| --- | --- | --- |', ...Object.entries(ST2).map(([n, S]) => `| \`${n}\` | ${S.pt || ''} | ${S.speed || ''} |`), ''); console.log(L.join('\n')); process.exit(0);
}

let L = names.length ? names : Object.keys(PLAY2); if (flag('fam')) L = L.filter((n) => PLAY[n]?.fam === flag('fam')); L = L.filter((n) => { if (!PLAY[n]) console.log('não existe:', n); return PLAY[n]; });
const items = []; for (const n of L) { const e = measure(n), S = PLAY[n]; const dv = drift(n); console.log(n.padEnd(20), `toque ${S.c.toFixed(2)} dur ${S.d.toFixed(2)}`, fmt(e), dv.length ? '\n    deriva lenta: ' + dv.join(', ') : ''); if (!flag('sem-img')) items.push(strip(n)); }
finish(items);
