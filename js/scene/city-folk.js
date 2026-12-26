// Cidade de perto: quem se mexe. Em volta do que a câmera vê, o pedestre simples dá lugar a um ator articulado (js/scene/actors.js) no mesmo ponto
// do mesmo caminho, e o carro simples, a um modelo com roda girando, vidro, farol e sombra. Fora dali e na visão geral, nada disto existe.
import * as THREE from './three.js';
import { Mesher, T, col, tone, warp, cityMaterial, cityShadow } from './city-mesh.js';
import { CARS, FLEET, bus, moto, bike, cart } from './city-near-cars.js';
import { quality } from './quality.js';

const SKIN = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c', '#a5693f', '#74462c'], HAIR = ['#1b1512', '#2b1d14', '#15110f', '#4a2f1d', '#8f867c', '#1b1512'], WEAR = ['#d9d3c6', '#b5584a', '#4a7096', '#d5a848', '#6d8a5c', '#8a5f86', '#e9e2d2', '#3f5560', '#d98fa8', '#2f6f6b'];
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }, mod = (a, b) => ((a % b) + b) % b, MAX = 34, MOST = 48;
/** Modelos de perto, um por espécie. */
const DRAW = { ...Object.fromEntries(['hatch', 'sedan', 'pickup', 'van', 'taxi'].map((k) => [k, (m) => CARS[k](m, [1, 1, 1], T.PAINT, true)])), bus: (m, S) => bus(m, [1, 1, 1], T.PAINT, true, S), moto: (m) => moto(m, [1, 1, 1], T.PAINT, true, true), bike: (m) => bike(m, [1, 1, 1], T.PAINT, true, true), cart: (m) => cart(m, [1, 1, 1], T.PAINT, true, true), man: walker };
/** Pedestre de meia distância, para quem não ganhou ator: braço e perna balançam no shader. */
function walker(m) {
  const limb = (type, side, y, fn) => { const n = m.n; fn(); for (let i = n; i < m.n; i++) { m.C[i * 4 + 3] = type; m.U[i * 2] = side; m.U[i * 2 + 1] = y; } }, W = [1, 1, 1], as = (type, fn) => { const n = m.n; fn(); for (let i = n; i < m.n; i++) m.C[i * 4 + 3] = type; };
  for (const s of [-1, 1]) { limb(41, s, 0.92, () => { m.box(0, 0.08, s * 0.1, 0.17, 0.86, 0.16, W, 0, W, 9, 9, 0.01); m.box(0.05, 0, s * 0.1, 0.27, 0.1, 0.13, tone(W, 0.35)); }); limb(42, s, 1.42, () => m.box(0, 1.14, s * 0.27, 0.13, 0.3, 0.12, W)); limb(43, s, 1.42, () => m.box(0.02, 0.8, s * 0.28, 0.09, 0.36, 0.09, W)); }
  as(33, () => m.box(0, 0.84, 0, 0.22, 0.16, 0.34, W)); as(T.PAINT, () => { m.box(0, 0.94, 0, 0.22, 0.4, 0.36, W, 0, W, 9, 9, -0.02); m.box(0, 1.34, 0, 0.26, 0.14, 0.42, W, 0, W, 9, 9, 0.06); }); as(T.SKIN, () => { m.box(0, 1.46, 0, 0.11, 0.1, 0.11, W); m.blob(0.01, 1.68, 0, 0.125, 0.16, 0.12, W, W); }); m.blob(-0.02, 1.76, 0, 0.145, 0.11, 0.14, '#1b1512', '#33261e');
}

export class Folk {
  constructor({ group, U, time, reduced, signs }) {
    this.group = group; this.U = U; this.time = time; this.reduced = reduced; this.signs = signs; this.mat = cityMaterial(U, true, { close: true }); this.dark = cityShadow(U); this.soft = cityMaterial(U, true, { close: true, soft: true }); this.kinds = {}; this.people = []; this.slots = []; this.games = []; this.wait = 0; this.ready = false; this.dead = false;
  }
  /** Gente detalhada só é carregada na primeira aproximação; se o módulo falhar, a cidade continua com o pessoal simples. */
  async load() {
    if (this.asked) return; this.asked = true; try { const [{ Actors }, { Ball }] = await Promise.all([import('./actors.js'), import('./ball.js')]); if (this.dead) return; this.actors = new Actors({ count: MAX, height: 1.9, time: this.time, reducedMotion: this.reduced }); this.actors.group.name = 'city-gente'; this.group.add(this.actors.group); this.slots = Array.from({ length: MAX }, () => null); this.Ball = Ball; this.ready = true; } catch (e) { console.warn('Cidade: gente de perto não carregou.', e?.message || e); }
  }
  /** Cidade nova. movers: listas do trânsito; look: cores do clube; how: jeito de cada pessoa parada. */
  reset(movers, look, F, L, how, eve, gloom) {
    this.free(); this.q = movers.q; this.far = movers.list.find((m) => m.name === 'city-man') || null; this.look = look; this.F = F; this.L = L; this.eve = eve; this.gloom = gloom; const man = this.q?.man || [], n0 = Math.max(0, man.findIndex((q) => q[1][3] === 3)); this.people = man.map(([a, b, c, e], i) => ({ id: i, a, b, e, c, walk: b[3] === 1, how: b[3] === 3 ? how?.get((i - n0) * 4) : null }));
    // Uma carroça e uns ciclistas a mais nas beiras, só de perto.
    this.extra = !gloom && L < 2 ? [[[-56.6, -56, 0, 1], [112, 1.15, 30, 1], '#d9d3c6', [0, L ? -0.04 : -0.24, 0, 0]], [[-44, 65.6, 1, 0], [88, 1.0, 120, 1], '#b5584a', [0, -0.24, 0, 0]]].slice(0, L ? 1 : 2) : []; this.wait = 0;
  }
  free() { if (this.far) { this.far.geometry.attributes.iE.array.forEach((_, i, a) => { if (i % 4 === 0) a[i] = 0; }); this.far.geometry.attributes.iE.needsUpdate = true; } for (let i = 0; i < this.slots.length; i++) this.release(i); for (const g of this.games) g.ball?.dispose(); this.games = []; this.guests = []; }
  release(i) { const p = this.slots[i]; if (!p) return; this.slots[i] = null; p.slot = -1; this.actors.setProp(i, 'none'); this.actors.setBase(i, null); this.actors.setActive(i, false); this.hide(p, 0); }
  /** O pedestre simples some (1) ou volta (0): um número no atributo dele. */
  hide(p, v) { if (p.id === undefined || !this.far) return; const A = this.far.geometry.attributes.iE; A.array[p.id * 4] = v; A.needsUpdate = true; }
  /** Onde a pessoa está agora: a mesma conta do shader (MOVE, em city-mesh.js). */
  spot(p, t, out) {
    if (p.guest) { out.x = p.x; out.z = p.z; out.f = p.f; out.v = 0; return out; } const { a, b } = p; if (!p.walk) { out.x = a[0]; out.z = a[1]; out.f = Math.atan2(a[2], a[3]); out.v = 0; return out; }
    const m = mod(b[2] + t * b[1], 2 * b[0]), q = b[0] - Math.abs(m - b[0]), s = m > b[0] ? -1 : 1, x = a[0] + a[2] * q, z = a[1] + a[3] * q, W = warp(x, z), V = warp(x + a[2] * s, z + a[3] * s); out.x = W[0]; out.z = W[1]; out.f = Math.atan2(V[0] - W[0], V[1] - W[1]); out.v = b[1]; return out;
  }
  /** view: { x, z, r } círculo do chão à vista. guests: gente que só existe de perto (city-near-kit.js). */
  update(dt, open, view, guests, frustum, d) {
    const F = this.U.uFocus.value; if (!open) { if (this.on) { this.on = false; F.set(0, 0, 0); this.free(); for (const k in this.kinds) for (const m of this.kinds[k].list) m.visible = false; this.wait = 0; } return; } this.on = true; F.set(view.x, view.z, view.r); this.load(); const t = this.time.value;
    this.wait -= dt; if (this.wait <= 0) { this.wait = 0.35; this.traffic(t, view); this.cast(t, view, guests, frustum, d); } if (this.ready) this.act(dt, t);
  }

  // ---------- veículos ----------
  model(k) {
    let M = this.kinds[k]; if (M) return M; const m = new Mesher(6000); if (k === 'puff') { for (const [x, y, z, s] of [[0, 0, 0, 0.7], [0.3, 0.26, 0.1, 0.46], [-0.24, 0.3, -0.12, 0.42]]) { const n = m.n; m.blob(x, y, z, s, s * 0.86, s, '#e9e4da', '#fbf9f3', 0); for (let i = n; i < m.n; i++) { const X = m.P[i * 3] - x, Y = m.P[i * 3 + 1] - y, Z = m.P[i * 3 + 2] - z, l = Math.hypot(X, Y, Z) || 1; m.N[i * 4] = X / l * 127; m.N[i * 4 + 1] = Y / l * 127; m.N[i * 4 + 2] = Z / l * 127; m.C[i * 4 + 3] = T.PUFF; } } } else DRAW[k](m, k === 'bus' ? this.signs.uv(['VILA', 'CENTRO', 'CENTRO', 'CENTRO', 'CIRCULAR', 'CIRCULAR'][this.L], 'longe') : null);
    const src = m.geometry(), g = new THREE.InstancedBufferGeometry(), n = k === 'puff' || k === 'man' ? 160 : MOST; for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); g.setIndex(src.index); for (const [a, s] of [['iA', 4], ['iB', 4], ['iC', 3], ['iE', 4]]) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; const mesh = (mat, name) => { const q = new THREE.Mesh(g, mat); q.frustumCulled = false; q.name = name; this.group.add(q); return q; };
    const list = [mesh(k === 'puff' ? this.soft : this.mat, 'city-perto-' + k)]; if (k !== 'puff') { const s = mesh(this.dark, 'city-sombra-' + k); s.renderOrder = 2; s.onBeforeRender = (r, _s, c) => this.dark.userData.plane(r, c); list.push(s); } else list[0].renderOrder = 4; return (this.kinds[k] = { g, list, max: n, n: 0 });
  }
  fill(k, L) { const M = this.model(k), g = M.g, { iA, iB, iC, iE } = g.attributes, n = Math.min(M.max, L.length); for (let i = 0; i < n; i++) { const [a, b, c, e] = L[i], q = col(c); iA.array.set(a, i * 4); iB.array.set(b, i * 4); iC.array.set([q[0] * q[0], q[1] * q[1], q[2] * q[2]], i * 3); iE.array.set(e, i * 4); } g.instanceCount = n; iA.needsUpdate = iB.needsUpdate = iC.needsUpdate = iE.needsUpdate = true; for (const m of M.list) m.visible = n > 0; }
  /** Escolhe os veículos que estão (ou logo estarão) no círculo à vista. */
  traffic(t, view) {
    const by = {}; for (const k of ['car', 'bus', 'moto']) (this.q?.[k] || []).forEach((v, i) => { const [a, b, , e] = v, q = mod(b[2] + t * b[1], b[0]); if (q > e[0] + 2 && q < b[0] - 5) return; const x = q < e[2] ? a[0] + a[2] * q : a[0] + a[2] * e[2] - a[3] * e[3] * (q - e[2]), z = q < e[2] ? a[1] + a[3] * q : a[1] + a[3] * e[2] + a[2] * e[3] * (q - e[2]), W = warp(x, z); if (Math.hypot(W[0] - view.x, W[1] - view.z) > view.r + 9) return; const n = k === 'car' ? FLEET[i % (this.L < 2 ? 7 : 10)] : k === 'moto' && (i % 3 === 0 || this.L < 1) ? 'bike' : k; (by[n] ||= []).push(v); });
    if (this.extra.length) by.cart = this.extra; if (this.q?.puff.length) by.puff = this.q.puff.filter(([a]) => Math.hypot(a[0] - view.x, a[1] - view.z) < view.r + 8); for (const k of new Set([...Object.keys(by), ...Object.keys(this.kinds)])) if (k !== 'man') this.fill(k, by[k] || []);
  }

  // ---------- gente ----------
  /** Distribui os atores entre quem está mais perto do centro da vista. */
  cast(t, view, guests, frustum, near) {
    const G = this.guests = this.gloom ? [] : guests; for (const g of G) g.guest = true; const L = [], o = {}; for (const p of this.people.length || G.length ? [...this.people, ...G] : []) { this.spot(p, t, o); const d = Math.hypot(o.x - view.x, o.z - view.z); if (d > view.r + 2 && !p.how?.gate) continue; this.probe.center.set(o.x, 1 + (p.y || 0), o.z); if (frustum && !frustum.intersectsSphere(this.probe)) continue; L.push([d - (p.how?.gate ? view.r : 0) - (p.slot >= 0 ? 6 : 0) - (p.sit || p.how?.sit || p.how?.ball ? 14 : 0), p]); }
    L.sort((a, b) => a[0] - b[0]); const crowd = !this.ready ? 0 : quality.level === 'alta' ? (near < 70 ? MAX : near < 100 ? 26 : 18) : near < 70 ? 26 : near < 100 ? 18 : 12, keep = new Set(L.slice(0, crowd).map((q) => q[1])); this.half = new Set(L.slice(crowd).map((q) => q[1]).filter((p) => !p.guest)); this.slots.forEach((p, i) => { if (p && !keep.has(p)) this.release(i); }); let k = 0; for (const p of keep) { if (p.slot >= 0) continue; while (k < MAX && this.slots[k]) k++; if (k >= MAX) break; this.dress(k, p, t); }
    // Os demais à vista viram o pedestre de meia distância; o simples só volta fora daqui.
    const A = this.far?.geometry.attributes.iE; if (A) { for (const p of this.people) A.array[p.id * 4] = p.slot >= 0 || this.half.has(p) ? 1 : 0; A.needsUpdate = true; } this.fill('man', [...this.half].map((p) => [p.a, p.b, p.c, [0, p.e[1], 0, 0]]));
  }
  dress(i, p, t) {
    const A = this.actors, o = this.spot(p, t, {}), n = p.id ?? ((o.x * 31.7 + o.z * 17.3) | 0) + 900, h = (k) => hash(n * 1.37 + k * 9.1), H = p.guest ? p : p.how || {}, kid = H.kid || (!H.sit && !H.pose && !H.ball && h(1) < 0.13), fanP = p.c && this.look.includes(p.c), shirt = H.shirt || (p.c && p.c !== '#ffffff' ? p.c : h(9) < 0.1 + this.F * 0.5 ? this.look[h(3) * 2 | 0] : WEAR[h(4) * WEAR.length | 0]);
    this.slots[i] = p; p.slot = i; A.setLook(i, { outfit: H.outfit || (kid ? 'kid' : 'casual'), shirt, shorts: fanP && h(5) < 0.3 ? this.look[1] : undefined, socks: kid ? '#e9e4d8' : undefined, skin: SKIN[h(6) * SKIN.length | 0], hair: HAIR[h(7) * HAIR.length | 0], cap: H.cap ?? (h(8) < 0.2 ? (fanP ? this.look[1] : WEAR[h(2) * 10 | 0]) : false), pants: h(10) < 0.62, vest: H.vest, scale: kid ? 0.66 + h(11) * 0.14 : undefined });
    A.setActive(i, true); A.setProp(i, 'none'); A.setBase(i, null); A.place(i, o.x, o.z, o.f); if (p.y > 0.05) { A.setBase(i, p.y); A.a[i].base = p.y; } const u = h(12), st = (s, q) => { A.setStance(i, s, q); A.a[i].sw = 1; A.a[i].st0 = s; };
    if (p.walk) { st('play'); p.bias = 0; if (this.eve && fanP && u < 0.3) A.setProp(i, 'flag', { color: this.look[0], color2: this.look[1] }); else if (u < 0.05 && this.L) A.setProp(i, 'cooler', { color: '#e8432f' }); else if (u < 0.3 && !kid) A.setProp(i, 'bag', { color: WEAR[h(13) * 10 | 0], color2: '#efeadd' }); else if (u < 0.4 && !kid && this.L > 1) A.setProp(i, 'phone'); }
    else if (H.sit) st('sit', { height: H.sit }); else if (H.pose) st(H.pose, H.opts); else if (H.ball) st('play'); else st(kid ? 'kid-play' : u < 0.55 ? 'talk' : u < 0.75 && this.L > 1 ? 'queue' : u < 0.86 ? 'shop' : 'play'); if (H.prop) A.setProp(i, H.prop, H.popt); this.hide(p, 1);
  }
  act(dt, t) {
    const A = this.actors, o = {}, q = {}, G = new Map(); for (let i = 0; i < MAX; i++) { const p = this.slots[i]; if (!p) continue; if (p.walk) { const lead = 0.9; this.spot(p, t, o); this.spot(p, t + lead, q); const g = A.a[i], e = Math.hypot(o.x - g.x, o.z - g.z); if (e > 4) A.place(i, o.x, o.z, o.f); A.goTo(i, q.x, q.z, { speed: Math.min(2.6, o.v * 1.05 + e * 0.8 * ((o.x - g.x) * Math.sin(o.f) + (o.z - g.z) * Math.cos(o.f) > 0 ? 1 : -0.6)) }); } else if (p.how?.ball) { const k = p.how.ball.join(); (G.get(k) || G.set(k, []).get(k)).push(i); } }
    for (const [k, L] of G) this.play(k, L, dt); for (const g of this.games) if (g.ball) g.ball.group.visible = G.has(g.k); A.update(dt);
  }
  /** Pelada: um conduz, passa ou chuta; os outros se aproximam da bola sem largar o próprio canto. */
  play(k, L, dt) {
    let g = this.games.find((q) => q.k === k); const A = this.actors; if (!g) { const [x, z, w = 10, h = 11] = k.split(',').map(Number); g = { k, x, z, w, h, bx: x, bz: z, by: 0.17, on: 0, t: 0, n: 1, fly: null, ball: new this.Ball({ radius: 0.17 }) }; this.group.add(g.ball.group); this.games.push(g); } g.t -= dt; if (!L.includes(g.on)) g.on = L[0];
    const P = A.a[g.on]; if (g.fly) { const f = g.fly; f.t += dt; const u = Math.min(1, f.t / f.T); g.bx = f.x0 + (f.x1 - f.x0) * u; g.bz = f.z0 + (f.z1 - f.z0) * u; g.by = 0.17 + 4 * u * (1 - u) * f.h; if (u >= 1) { g.fly = null; if (f.to >= 0) { g.on = f.to; g.t = 0.8 + hash(g.n++) * 1.6; } else { g.on = L[hash(g.n++) * L.length | 0]; g.t = 1.4; } } }
    else { const d = Math.hypot(P.x - g.bx, P.z - g.bz); if (d < 0.75) { const v = A.footPoint(g.on, g.v ||= new THREE.Vector3()); g.bx += (v.x - g.bx) * Math.min(1, dt * 12); g.bz += (v.z - g.bz) * Math.min(1, dt * 12); if (g.t <= 0) { const r = hash(g.n++), side = g.on % 2 ? 1 : -1, shot = Math.abs(g.bz - (g.z + side * g.h * 1.18)) < g.h * 0.9 && r < 0.4, to = L[(L.indexOf(g.on) + 1 + (r * (L.length - 1) | 0)) % L.length], X = shot ? g.x + (r - 0.2) * 5 : A.a[to].x, Z = shot ? g.z + side * g.h * 1.2 : A.a[to].z, D = Math.hypot(X - g.bx, Z - g.bz); A.act(g.on, shot ? 'shot' : 'pass', { toward: { x: X, z: Z }, contact: 0.12 }); g.fly = { x0: g.bx, z0: g.bz, x1: X, z1: Z, t: -0.12, T: Math.max(0.25, D / (shot ? 14 : 9)), h: shot ? 0.8 : 0.1, to: shot ? -1 : to }; } } }
    for (const i of L) { const p = this.slots[i], hx = p.a[0], hz = p.a[1], own = i === g.on && !g.fly, get = g.fly?.to === i; let x, z, s; if (own) { const side = i % 2 ? 1 : -1, near = Math.hypot(A.a[i].x - g.bx, A.a[i].z - g.bz) < 0.8; x = near ? g.bx * 0.7 + g.x * 0.3 : g.bx; z = near ? g.bz + side * 3 : g.bz; s = near ? 2.6 : 4; } else if (get) { x = g.fly.x1; z = g.fly.z1; s = 2; } else { x = hx + (g.bx - hx) * 0.32; z = hz + (g.bz - hz) * 0.32; s = 2.4; } x = Math.min(g.x + g.w, Math.max(g.x - g.w, x)); z = Math.min(g.z + g.h, Math.max(g.z - g.h, z)); const d = Math.hypot(x - A.a[i].x, z - A.a[i].z); if (d > 0.7) A.goTo(i, x, z, { speed: s, face: own ? null : { x: g.bx, z: g.bz }, stopAt: own ? 0 : 0.3 }); else A.lookAt(i, g.bx, g.bz); }
    g.ball.set(g.bx, Math.max(0.17, g.by), g.bz); g.ball.update(dt);
  }
  dispose() { this.free(); this.dead = true; this.actors?.dispose(); for (const k in this.kinds) { this.kinds[k].g.dispose(); for (const m of this.kinds[k].list) m.removeFromParent(); } this.mat.dispose(); this.soft.dispose(); this.dark.dispose(); }
}
Folk.prototype.probe = new THREE.Sphere(new THREE.Vector3(), 1.6);
