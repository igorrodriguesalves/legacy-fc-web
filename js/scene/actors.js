// Atores: gente de futebol articulada. Locomoção com pés plantados, gestos, poses-base e adereços (docs/CONTRATO.md 9.2 e 9.7).
//
// Coordenadas: x e z são locais de `actors.group`; para usar coordenadas do gramado, posicione o grupo (group.position = centro do campo, y = altura do piso).
// footPoint/headPoint/handPoint devolvem no mesmo referencial. facing: frente = (sin f, 0, cos f).
// `side` e `foot`: 1 = direita do ATOR, -1 = esquerda do ator. No `dive`, se vier `toward: { x, z }` sem `side`/`reach`, os dois saem do ponto (e o corpo não gira).
// Extras além do contrato (opcionais): act(..., { contact: s }) estica ou encurta o gesto para o toque cair no tempo pedido; hold(i, bool) segura a bola no peito
// (ligado sozinho por `catch`, desligado por `punt`, `roll-out` e `throw-in`); capture()/playback(a, b, t) gravam e reexibem poses para o replay; setSun(dx, dz); bpm.
import * as THREE from './three.js';
import { C as rgb, rng } from './geo.js';
import { BONES, BW, LW, BIND, SLOT, HAIRS, PROPS, V_CAP, V_BEARD, V_CREST, bodyGeo, shadowGeo, decalGeo, propGeo, makeMats, shadowPlane, digitsTexture } from './actors-body.js';
import { C, NC, ACTS, STANCES, compile, sample } from './actors-moves.js';

const D = Math.PI / 180, PI2 = Math.PI * 2, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, wrap = (a) => a - PI2 * Math.round(a / PI2), frac = (v) => v - Math.floor(v);
const SKIN = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'], INKHAIR = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];
// Passo por velocidade (m/s): comprimento do ciclo, fração no chão, altura do pé.
const VT = [0, 0.8, 1.5, 2.3, 3.5, 5, 7, 9], ST = [0.55, 1.0, 1.4, 1.85, 2.5, 3.3, 4.1, 4.6], DU = [0.72, 0.65, 0.61, 0.47, 0.37, 0.31, 0.26, 0.23], LF = [0.03, 0.045, 0.06, 0.12, 0.22, 0.33, 0.43, 0.48];
const tab = (T, v) => { let i = 0; while (i < VT.length - 2 && VT[i + 1] < v) i++; return lerp(T[i], T[i + 1], cl((v - VT[i]) / (VT[i + 1] - VT[i]))); };
const L1 = 0.43, L2 = 0.385, A1 = 0.275, A2 = 0.25, LEG = L1 + L2;

// ---- Matrizes 3x3 por linhas ----
const m3 = () => new Float64Array(9);
const eul = (o, y, z, x) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(z), d = Math.sin(z), e = Math.cos(x), f = Math.sin(x); o[3] = d; o[4] = c * e; o[5] = -c * f; const r1 = -d * e, r2 = d * f; o[0] = a * c; o[1] = a * r1 + b * f; o[2] = a * r2 + b * e; o[6] = -b * c; o[7] = -b * r1 + a * f; o[8] = -b * r2 + a * e; return o; };
const eulLimb = (o, x, z, y) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(z), d = Math.sin(z), e = Math.cos(y), f = Math.sin(y); /* Rx*Rz*Ry */ o[0] = c * e; o[1] = -d; o[2] = c * f; o[3] = a * d * e + b * f; o[4] = a * c; o[5] = a * d * f - b * e; o[6] = b * d * e - a * f; o[7] = b * c; o[8] = b * d * f + a * e; return o; };
const mul = (o, a, b) => { const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3], b4 = b[4], b5 = b[5], b6 = b[6], b7 = b[7], b8 = b[8]; o[0] = a0 * b0 + a1 * b3 + a2 * b6; o[1] = a0 * b1 + a1 * b4 + a2 * b7; o[2] = a0 * b2 + a1 * b5 + a2 * b8; o[3] = a3 * b0 + a4 * b3 + a5 * b6; o[4] = a3 * b1 + a4 * b4 + a5 * b7; o[5] = a3 * b2 + a4 * b5 + a5 * b8; o[6] = a6 * b0 + a7 * b3 + a8 * b6; o[7] = a6 * b1 + a7 * b4 + a8 * b7; o[8] = a6 * b2 + a7 * b5 + a8 * b8; return o; };
const tf = (o, m, t, x, y, z) => { o[0] = t[0] + m[0] * x + m[1] * y + m[2] * z; o[1] = t[1] + m[3] * x + m[4] * y + m[5] * z; o[2] = t[2] + m[6] * x + m[7] * y + m[8] * z; return o; };
const ortho = (m) => { let x = m[0], y = m[3], z = m[6], l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; let u = m[1], v = m[4], w = m[7]; const d = u * x + v * y + w * z; u -= d * x; v -= d * y; w -= d * z; l = 1 / (Math.hypot(u, v, w) || 1); u *= l; v *= l; w *= l; m[0] = x; m[3] = y; m[6] = z; m[1] = u; m[4] = v; m[7] = w; m[2] = y * w - z * v; m[5] = z * u - x * w; m[8] = x * v - y * u; return m; };
const T0 = m3(), T1 = m3(), T2 = m3(), V0 = [0, 0, 0], V1 = [0, 0, 0], V2 = [0, 0, 0];

export class Actors {
  constructor({ count = 26, height = 1.9, time = { value: 0 }, reducedMotion = false } = {}) {
    this.count = count; this.scale = height / 1.8; this.time = time; this.soft = reducedMotion ? 0.4 : 1; this.bpm = 126; this.ballRadius = 0.2; this.clock = 0; this.dead = false;
    const g = this.group = new THREE.Group(), n = Math.max(1, count); g.name = 'atores';
    this.boneData = new Float32Array(n * BW * 4); this.lookData = new Float32Array(n * LW * 4); const tex = (d, w) => { const t = new THREE.DataTexture(d, w, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.tBone = tex(this.boneData, BW); this.tLook = tex(this.lookData, LW); this.tDigits = digitsTexture();
    this.U = { tBone: { value: this.tBone }, tLook: { value: this.tLook }, tDigits: { value: this.tDigits }, uTime: time, uSun: { value: new THREE.Vector2(0.81, -0.88) }, uAlpha: { value: 0.36 } };
    const M = this.mats = makeMats(this.U), G = this.geos = { body: bodyGeo(n), decal: decalGeo(n), prop: propGeo(n) }; G.shadow = shadowGeo(G.body); G.pshadow = shadowGeo(G.prop);
    const mesh = (geo, mat, order, name) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.name = name; g.add(m); return m; };
    this.body = mesh(G.body, M.body, 0, 'corpo'); this.body.receiveShadow = true; this.prop = mesh(G.prop, M.prop, 0, 'aderecos'); this.prop.receiveShadow = true; this.decal = mesh(G.decal, M.decal, 3, 'numeros');
    this.shadow = mesh(G.shadow, M.shadow, 2, 'sombra'); this.pshadow = mesh(G.pshadow, M.pshadow, 2, 'sombra-aderecos'); for (const m of [this.shadow, this.pshadow]) m.onBeforeRender = (r, s, c) => shadowPlane(r, c, m);
    // Sombra de contato, macia, sob cada um.
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), k = q.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(10,24,18,.62)'); k.addColorStop(0.5, 'rgba(10,24,18,.3)'); k.addColorStop(1, 'rgba(10,24,18,0)'); q.fillStyle = k; q.fillRect(0, 0, 64, 64);
    this.tBlob = new THREE.CanvasTexture(cv); this.mBlob = new THREE.MeshBasicMaterial({ map: this.tBlob, transparent: true, depthWrite: false, toneMapped: false }); const pg = this.gBlob = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.blob = new THREE.InstancedMesh(pg, this.mBlob, n); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.blob.count = 0; g.add(this.blob);
    this.a = Array.from({ length: count }, (_, i) => this.make(i)); this.a.forEach((a, i) => { this.setLook(i, {}); a.active = false; });
  }
  make(i) {
    const r = rng(i * 7919 + 13); for (let k = 0; k < 3; k++) r();
    return { i, x: 0, z: 0, vx: 0, vz: 0, f: 0, fv: 0, speed: 0, ax: 0, az: 0, goal: null, look: null, lx: 0, active: false, scale: this.scale, ph: r() * 6.28, kS: 0.94 + r() * 0.12, kA: 0.85 + r() * 0.3, kP: (r() - 0.5) * 6, kO: r() * 5, rnd: r(), hs: r(), build: 1, belly: 1,
      phase: r(), foot: [0, 1].map(() => ({ x: 0, z: 0, y: 0, yaw: 0, p: 0, plant: true, u: 1, x0: 0, z0: 0, w0: 0, p0: 0, s: 0, idle: false })), gait: false, run: 0, mv: 0, drop: 0, beat: 0, soft: this.soft, st: 'play', st0: 'play', sw: 1, act: null, old: null, holdW: 0, holding: false, lying: false, prop: 'none', popt: {}, tmpProp: null, drumW: 0,
      P: new Float64Array(NC), R: Array.from({ length: BONES }, m3), T: Array.from({ length: BONES }, () => [0, 0, 0]), jy: 0 };
  }
  ok(i) { return !this.dead && i >= 0 && i < this.count && !!this.a[i]; }

  // ---- Aparência ----
  setLook(i, o = {}) {
    if (!this.ok(i)) return; const a = this.a[i], L = this.lookData, base = i * LW * 4, set = (s, c, k = 1, al) => { const v = rgb(c), p = base + s * 4; L[p] = v[0] * k; L[p + 1] = v[1] * k; L[p + 2] = v[2] * k; if (al !== undefined) L[p + 3] = al; };
    const out = o.outfit || (o.keeper ? 'keeper' : o.referee ? 'referee' : 'kit'), cas = out === 'casual', pants = cas && (o.pants ?? a.rnd > 0.55), skin = o.skin || SKIN[Math.floor(a.rnd * 6)], hair = o.hair || INKHAIR[Math.floor(a.hs * 6)];
    const shirt = o.shirt || (out === 'referee' ? '#22272c' : '#0b7a80'), shorts = o.shorts || (out === 'referee' ? '#22272c' : cas ? ['#3b4a5c', '#5b5347', '#2f3a44', '#7a6a4f'][Math.floor(a.hs * 4)] : '#f4f4ef'), socks = o.socks || shorts, trim = o.trim || (cas ? shirt : out === 'referee' ? '#f2d13c' : o.socks || shorts), long = out === 'keeper' || o.longSleeve;
    set(SLOT.shirt, shirt); set(SLOT.trim, trim); set(SLOT.sleeve, out === 'bib' ? o.sleeve || '#e9e6dd' : shirt); set(SLOT.arm, long ? shirt : skin, long ? 0.94 : 1); set(SLOT.hand, out === 'keeper' ? o.gloves || '#f3f3ee' : skin); set(SLOT.shorts, shorts); set(SLOT.stripe, cas ? shorts : trim, cas ? 0.94 : 1);
    set(SLOT.thigh, cas ? shorts : skin, cas && !pants ? 0.96 : 1); set(SLOT.shin, pants ? shorts : cas ? skin : socks); set(SLOT.cuff, pants ? shorts : cas ? skin : o.trim || (out === 'referee' ? '#f2d13c' : shirt)); set(SLOT.boot, o.boots || (cas ? ['#e8e4da', '#3a3f45', '#8a5a3a', '#c33c3c'][Math.floor(a.rnd * 97) % 4] : ['#16191c', '#16191c', '#f2f2ee', '#e2572b', '#1f1f22', '#f0d43a'][Math.floor(a.rnd * 53) % 6])); set(SLOT.sole, cas ? '#f0ede4' : '#d9dcd8');
    set(SLOT.skin, skin); set(SLOT.hair, hair); set(SLOT.dark, '#1a1512'); const cap = o.cap; set(SLOT.cap, typeof cap === 'string' ? cap : trim);
    const hs = o.hairStyle ?? HAIRS[[2, 2, 3, 1, 4, 2, 6, 5, 1, 0, 3, 7, 4, 2][Math.floor(a.hs * 13.99)]], hi = Math.max(0, HAIRS.indexOf(hs)); let mask = cap ? (1 << V_CAP) | (hi === 5 ? 1 << 5 : 1 << 1) : hi ? 1 << hi : 0; if (o.beard ?? a.kS > 1.02) mask |= 1 << V_BEARD; if (out !== 'casual' && out !== 'bib') mask |= 1 << V_CREST; L[base + 3] = mask;
    const v = rgb(shirt), dark = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11 > 0.32; set(SLOT.num, o.numberColor || (dark ? '#1b2228' : '#ffffff'), 1, o.number === undefined || o.number === null || cas || out === 'referee' ? -1 : cl(Math.round(+o.number) || 0, 0, 99));
    a.scale = this.scale * (o.scale || 0.965 + a.kS * 0.05 - 0.015 + (a.hs - 0.5) * 0.05); a.glove = out === 'keeper' ? 1.28 : 1; a.build = o.build ?? (out === 'keeper' ? 1.05 : 0.97 + a.rnd * 0.08); a.belly = o.belly ?? (cas ? 1 + a.hs * 0.42 : 1); this.applyProp(a); this.tLook.needsUpdate = true;
  }
  setProp(i, name, opts = {}) { if (!this.ok(i)) return; const a = this.a[i]; a.prop = PROPS[name] === undefined ? 'none' : name; a.popt = opts || {}; this.applyProp(a); }
  applyProp(a) {
    const [name, o] = a.tmpProp || [a.prop, a.popt], L = this.lookData, b = a.i * LW * 4; a.pn = name; L[b + 7] = PROPS[name] || 0; const set = (s, c) => { const v = rgb(c), p = b + s * 4; L[p] = v[0]; L[p + 1] = v[1]; L[p + 2] = v[2]; };
    if (name === 'board') { set(SLOT.p1, o.led ? '#23282d' : '#a8743f'); set(SLOT.p2, o.led ? '#0c0f11' : '#27382f'); const p = b + SLOT.board * 4; L[p] = cl(+o.out || 0, 0, 99); L[p + 1] = cl(+o.in || 0, 0, 99); L[p + 2] = o.led ? 1 : 0; }
    else if (name === 'card') { const c = o.color === 'red' ? '#e0201b' : o.color === 'yellow' || !o.color ? '#ffd21f' : o.color; set(SLOT.p1, c); set(SLOT.p2, c); }
    else { const d = { flag: ['#0b7a80', '#f2c14e'], linesflag: ['#ff5a1f', '#ffe23b'], surdo: ['#b3262e', '#ffffff'], tamborim: ['#c23a34', '#ffffff'], bucket: ['#2f6fb0', '#ffffff'], cooler: ['#d8402f', '#ffffff'] }[name] || ['#ffffff', '#ffffff']; set(SLOT.p1, o.color || d[0]); set(SLOT.p2, o.color2 || d[1]); }
    this.tLook.needsUpdate = true;
  }

  // ---- Comando ----
  setActive(i, on) { if (this.ok(i)) this.a[i].active = !!on; }
  place(i, x, z, f) {
    if (!this.ok(i)) return; const a = this.a[i]; a.x = x; a.z = z; if (f !== undefined) a.f = f; a.vx = a.vz = a.speed = a.fv = a.ax = a.az = 0; a.goal = null; a.look = null; a.lx = 0; a.act = a.old = null; a.holding = false; a.holdW = 0; a.P[C.ikL] = a.P[C.ikR] = 1; a.gait = false; a.drop = 0; a.lying = false; a.sw = 1; a.st0 = a.st; if (a.tmpProp) { a.tmpProp = null; this.applyProp(a); }
    a.foot.forEach((q, s) => { const h = this.home(a, s); Object.assign(q, { x: h[0], z: h[1], y: 0, p: 0, yaw: a.f + (s ? -1 : 1) * 0.14, plant: true, u: 1, idle: false }); });
  }
  goTo(i, x, z, o = {}) { if (!this.ok(i) || !isFinite(x) || !isFinite(z)) return; const a = this.a[i], g = a.goal || (a.goal = {}); g.x = x; g.z = z; g.speed = Math.max(0, o.speed ?? 5); g.face = o.face || null; g.stop = o.stopAt || 0; }
  halt(i) { if (this.ok(i)) this.a[i].goal = null; }
  lookAt(i, x, z) { if (!this.ok(i)) return; if (x === undefined || x === null) { this.a[i].look = null; return; } const a = this.a[i]; if (!a.look) a.look = { x, z }; else { a.look.x = x; a.look.z = z; } }
  setStance(i, name) { if (!this.ok(i)) return; const a = this.a[i]; if (!STANCES[name] || a.st === name) return; a.st0 = a.st; a.st = name; a.sw = 0; if (name !== 'keeper' && name !== 'play') a.holding = false; }
  hold(i, on = true) { if (this.ok(i)) this.a[i].holding = !!on; }
  setSun(dx, dz, alpha) { this.U.uSun.value.set(dx, dz); if (alpha !== undefined) this.U.uAlpha.value = alpha; }

  act(i, name, o = {}) {
    if (!this.ok(i) || !Object.hasOwn(ACTS, name)) return { contact: 0, duration: 0 }; o = o || {}; const a = this.a[i]; let m = 1, opt = o;
    if (name === 'dive') { let { side, reach } = o; if (o.toward && (!side || reach === undefined)) { const dx = o.toward.x - a.x, dz = o.toward.z - a.z, r = -dx * Math.cos(a.f) + dz * Math.sin(a.f); side = side || (r >= 0 ? 1 : -1); reach = reach ?? Math.abs(r); } m = side < 0 ? -1 : 1; opt = { ...o, reach }; }
    else if (o.foot) m = o.foot < 0 ? -1 : 1; else if (['pass', 'shot', 'long-pass', 'chip', 'control', 'volley'].includes(name) && a.gait) { const u = frac(a.phase + 0.5), l = frac(a.phase), du = tab(DU, a.speed / a.scale); m = (u > du ? u : u - 1) >= (l > du ? l : l - 1) ? 1 : -1; } // chuta com a perna que está livre
    if (name === 'get-up') m = a.lying ? a.side || 1 : m;
    const A = this.start(a, name, opt, m); let dur = A.dur, n = A.next; if (n && !(a.st === 'down' && name === 'fall')) dur += 1.05; else A.next = null;
    return { contact: A.contact / A.rate, duration: dur / A.rate };
  }
  start(a, name, o, m) {
    const d = ACTS[name](o, a), A = { ...d, name, o, m, t: 0, tr: compile(d.keys, m), rate: 1, f0: a.f, r0: [0, 0], rel: false }; if (o.contact > 0 && d.contact > 0) A.rate = cl(d.contact / o.contact, 0.35, 2.5);
    a.old = a.act && a.act.t < a.act.dur ? a.act : null; if (a.old) a.old.fade = 1; a.act = A; if (A.sup) { const s = m > 0 ? 0 : 1, q = a.foot[s]; A.s = s; A.sx = q.x; A.sz = q.z; A.sw = q.yaw; A.sp = q.p; A.sy = q.y; A.stp = (d.plant || !q.plant) ? 1 : 0; }
    a.lying = false; if (a.tmpProp) { a.tmpProp = null; this.applyProp(a); } return A;
  }
  get(i) { if (!this.ok(i)) return { x: 0, z: 0, vx: 0, vz: 0, facing: 0, speed: 0, busy: false, active: false }; const a = this.a[i]; return { x: a.x, z: a.z, vx: a.vx, vz: a.vz, facing: wrap(a.f), speed: a.speed, busy: !!a.act, active: a.active }; }

  // ---- Pontos ----
  point(a, b, x, y, z, out) { tf(V0, a.R[b], a.T[b], x, y, z); const s = a.scale, c = Math.cos(a.f), n = Math.sin(a.f); return (out || new THREE.Vector3()).set(a.x + s * (c * V0[0] + n * V0[2]), s * V0[1], a.z + s * (-n * V0[0] + c * V0[2])); }
  footPoint(i, out = new THREE.Vector3()) {
    if (!this.ok(i)) return out.set(0, 0, 0); const a = this.a[i]; let d = 0.44, sd = -0.1, dx = Math.sin(a.f), dz = Math.cos(a.f);
    if (a.st === 'dribble' && !a.act) { const k = a.mv, p = frac(a.phase * 2 + 0.12), r = cl(a.speed / 7); d = lerp(0.42, 0.5 + (0.1 + 0.42 * r) * 3.2 * p * (1 - p) * (1.35 - 0.7 * p), k); sd = lerp(-0.1, (frac(a.phase + 0.06) < 0.5 ? 1 : -1) * 0.05 * Math.sin(p * Math.PI), k); if (a.speed > 0.6) { const q = cl(a.speed / 2); dx = lerp(dx, a.vx / a.speed, q); dz = lerp(dz, a.vz / a.speed, q); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } }
    else if (a.act?.name === 'volley') { const m = a.act.m, v = a.scale; return out.set(a.x + (dx * 0.66 - dz * 0.86 * m) * v, 0.74 * v, a.z + (dz * 0.66 + dx * 0.86 * m) * v); } else if (a.act?.sup) { d = 0.47; sd = -0.17 * a.act.m; } d *= a.scale; sd *= a.scale; return out.set(a.x + dx * d + dz * sd, this.ballRadius, a.z + dz * d - dx * sd);
  }
  headPoint(i, out) { return this.ok(i) ? this.point(this.a[i], 4, 0, 0.185, 0.09, out) : (out || new THREE.Vector3()).set(0, 0, 0); }
  handPoint(i, out = new THREE.Vector3()) { if (!this.ok(i)) return out.set(0, 0, 0); const a = this.a[i]; this.point(a, 7, 0, -0.08, 0.03, out); const x = out.x, y = out.y, z = out.z; if (a.act?.name === 'roll-out' && a.act.t > 0.2) return this.point(a, a.act.m > 0 ? 10 : 7, 0, -0.1, 0.06, out); this.point(a, 10, 0, -0.08, 0.03, out); out.set((x + out.x) / 2, (y + out.y) / 2, (z + out.z) / 2); if (a.holding || a.act?.holdAt) { const k = 0.1 * a.scale; out.x += Math.sin(a.f) * k; out.z += Math.cos(a.f) * k; } return out; }

  // ---- Laço ----
  update(dt) {
    if (this.dead) return; dt = cl(dt || 0, 0, 0.5); this.clock += dt; this.dtl = dt; const beat = this.clock * this.bpm / 60, B = this.boneData; let n = 0, np = 0, nd = 0; const ia = this.geos.body.attributes.aActor, ip = this.geos.prop.attributes.aActor, id = this.geos.decal.attributes.aActor, me = this.blob.instanceMatrix.array;
    for (const a of this.a) {
      if (!a.active) continue; a.beat = beat; const N = Math.max(1, Math.ceil(dt / 0.034)), h = dt / N; for (let k = 0; k < N; k++) this.step(a, h); this.pose(a); this.write(a, B);
      ia.array[n] = a.i; const lie = cl(Math.abs(a.R[2][1]) + Math.abs(a.R[2][7])), up = cl(1 - (a.T[0][1] - 0.95) * 1.1, 0.25), w = lerp(0.8, 1.7, lie * lie) * a.scale * (0.6 + 0.4 * up), c = Math.cos(a.f), s = Math.sin(a.f), bx = (a.T[0][0] + a.T[2][0]) / 2, bz = (a.T[0][2] + a.T[2][2]) / 2; me.set([w, 0, 0, 0, 0, 1, 0, 0, 0, 0, w, 0, a.x + a.scale * (c * bx + s * bz), 0.028, a.z + a.scale * (c * bz - s * bx), 1], n * 16); n++;
      if (a.pn !== 'none') ip.array[np++] = a.i; if (this.lookData[(a.i * LW + SLOT.num) * 4 + 3] >= 0 || a.pn === 'board') id.array[nd++] = a.i;
    }
    this.geos.body.instanceCount = this.geos.shadow.instanceCount = this.blob.count = n; this.geos.prop.instanceCount = this.geos.pshadow.instanceCount = np; this.geos.decal.instanceCount = nd; this.body.visible = this.shadow.visible = this.blob.visible = n > 0; this.prop.visible = this.pshadow.visible = np > 0; this.decal.visible = nd > 0;
    ia.needsUpdate = ip.needsUpdate = id.needsUpdate = this.blob.instanceMatrix.needsUpdate = this.tBone.needsUpdate = true;
  }
  /** Onde o pé descansa quando o ator está parado. */
  home(a, s) { const w = STANCES[a.st].width ?? 0.115, q = (s ? -1 : 1) * w * a.scale, z = (s ? 0.02 : 0.09) * a.scale, c = Math.cos(a.f), n = Math.sin(a.f); return [a.x + c * q + n * z, a.z - n * q + c * z]; }

  /** Física do deslocamento e colocação dos pés. */
  step(a, dt) {
    const s = a.scale, A = a.act, g = a.goal; let tx = 0, tz = 0, face = null, k = 1, cap = 1e9;
    if (a.sw < 1) a.sw = Math.min(1, a.sw + dt / 0.32); if (a.old) { a.old.t += dt * a.old.rate; a.old.fade -= dt / 0.14; if (a.old.fade <= 0) a.old = null; }
    if (A) { const e = sm(A.t / 0.2) * (1 - sm((A.t - A.dur + 0.3) / 0.3)); if (A.still || A.root) k = 1 - e; if (A.maxv !== undefined) cap = lerp(12, A.maxv, e); }
    else if (STANCES[a.st].full) k = 0;
    if (g) {
      const dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz), r = Math.max(0, d - g.stop); if (r < 0.04 && a.speed < 0.35) { if (!g.face) a.goal = null; } else { let v = Math.min(g.speed, Math.sqrt(2 * 7 * r), r * 6); if (a.speed > 1.2 && d > 1e-3) { const c = (dx * a.vx + dz * a.vz) / (d * a.speed), sn = Math.sqrt(Math.max(0, 1 - c * c)); v = c > 0 ? Math.min(v, Math.max(1.6, Math.sqrt(13 * d / (2 * sn + 0.02)))) : Math.min(v, 1.6 + (1 + c) * 2.4); } if (d > 1e-3) { tx = dx / d * v; tz = dz / d * v; } }
      if (g.face) face = Math.atan2(g.face.x - a.x, g.face.z - a.z);
    }
    tx *= k; tz *= k; const tv = Math.hypot(tx, tz); if (tv > cap) { tx *= cap / tv; tz *= cap / tv; }
    // Aceleração limitada: arranca, freia e faz curva em ritmos diferentes.
    let ex = tx - a.vx, ez = tz - a.vz; const v0 = a.speed; let ux = Math.sin(a.f), uz = Math.cos(a.f); if (v0 > 0.4) { ux = a.vx / v0; uz = a.vz / v0; } else if (tv > 0.01) { ux = tx / tv; uz = tz / tv; }
    const al = ex * ux + ez * uz, la = -ex * uz + ez * ux, turn = tv > 0.3 && !face ? cl(0.4 + 0.6 * Math.cos(wrap(Math.atan2(tx, tz) - a.f)), 0.3) : 1, up = lerp(8, 3, cl(v0 / 8)) * turn, am = (al > 0 ? up : k < 1 || cap < 12 ? 13 : 10) * dt, lm = 13 * dt; const ac = cl(al, -am, am), lc = cl(la, -lm, lm); ex = ux * ac - uz * lc; ez = uz * ac + ux * lc;
    a.vx += ex; a.vz += ez; if (tv < 0.01 && Math.hypot(a.vx, a.vz) < 0.03) a.vx = a.vz = 0; a.x += a.vx * dt; a.z += a.vz * dt; const v = a.speed = Math.hypot(a.vx, a.vz), q = Math.min(1, dt * 9); if (dt > 0) { a.ax += (ex / dt - a.ax) * q; a.az += (ez / dt - a.az) * q; }
    // Rumo do corpo.
    let want = a.f; if (face !== null) want = face; else if (v > 0.5 || tv > 0.4) want = v > 1.2 ? Math.atan2(a.vx, a.vz) : Math.atan2(tx || a.vx, tz || a.vz); else if (a.look) { const w = Math.atan2(a.look.x - a.x, a.look.z - a.z), df = wrap(w - a.f); if (Math.abs(df) > 0.85 || a.lk) { want = w; a.lk = Math.abs(df) > 0.12; } }
    if (A) { if (A.name === 'dive') want = A.f0; else if (A.o.toward && A.t < A.contact) want = Math.atan2(A.o.toward.x - a.x, A.o.toward.z - a.z); else if (A.root || (A.sup && A.t < A.hold)) want = a.f; } else if (STANCES[a.st].full) want = a.f;
    const df = wrap(want - a.f), lim = A?.o.toward && A.t < A.contact ? 16 : v > 4 ? 7.5 : 9.5; a.fv += (cl(df * 11, -lim, lim) - a.fv) * Math.min(1, dt * 18); a.f += Math.abs(df) < Math.abs(a.fv * dt) ? df : a.fv * dt;
    // Tempo do gesto e deslocamento próprio (mergulho, carrinho).
    if (A) {
      A.t += dt * A.rate; if (A.root) { let i = 0; const R = A.root; while (i < R.length - 2 && R[i + 1][0] < A.t) i++; const u = cl((A.t - R[i][0]) / (R[i + 1][0] - R[i][0])), rx = lerp(R[i][1], R[i + 1][1], u), rz = lerp(R[i][2], R[i + 1][2], u), dx = -(rx - A.r0[0]) * A.m, dz = rz - A.r0[1], c = Math.cos(A.f0), n = Math.sin(A.f0); A.r0[0] = rx; A.r0[1] = rz; a.x += c * dx + n * dz; a.z += -n * dx + c * dz; }
      if (A.holdAt && A.t >= A.holdAt) a.holding = true; if (A.release && A.t >= A.release) a.holding = false;
      if (A.prop && !(A.prop[0] === 'linesflag' && (a.prop === 'linesflag' || a.prop === 'flag'))) { const on = A.t >= A.prop[2] && A.t < Math.min(A.prop[3], A.dur - 0.05); if (on !== !!a.tmpProp) { a.tmpProp = on ? [A.prop[0], A.prop[1]] : null; this.applyProp(a); } }
      if (A.t >= A.dur) { a.act = null; a.old = null; if (a.tmpProp) { a.tmpProp = null; this.applyProp(a); } if (A.next) { a.lying = true; a.side = A.m; this.start(a, A.next, {}, A.m).rate = A.rate; a.act.keep = 1; } else if (A.name === 'fall') { a.lying = true; a.side = A.m; a.sw = 1; } }
    }
    a.holdW += ((a.holding ? 1 : 0) - a.holdW) * Math.min(1, dt * 10);
    this.feet(a, dt);
  }
  feet(a, dt) {
    const s = a.scale, A = a.act, v = a.speed, vm = v / s, F = a.foot, P = a.P, kick = A?.sup && A.t < A.hold; a.mv += (cl(vm / 0.7) - a.mv) * Math.min(1, dt * 10); a.run += (sm((vm - 1.7) / 1.5) - a.run) * Math.min(1, dt * 8);
    // Perna livre no gesto: o pé acompanha o corpo e replanta onde estiver.
    for (let i = 0; i < 2; i++) if (P[i ? C.ikR : C.ikL] < 0.5) { const q = F[i], b = i ? 16 : 13; tf(V0, a.R[b], a.T[b], 0, -0.085, 0.11); const c = Math.cos(a.f), n = Math.sin(a.f); q.x = a.x + s * (c * V0[0] + n * V0[2]); q.z = a.z + s * (-n * V0[0] + c * V0[2]); q.y = 0; q.p = 0; q.yaw = a.f; q.plant = true; q.free = true; q.idle = false; } else F[i].free = false;
    if (kick) { // pé de apoio dá o passo até o lado da bola
      const q = F[A.s], T = A.contact * 0.72, u = cl(A.t / T); if (A.stp && u < 1) { const rest = Math.max(0, A.contact - A.t) / A.rate, sd = (A.s ? -1 : 1) * 0.12 * s, c = Math.cos(a.f), n = Math.sin(a.f), fw = 0.2 * s, X = a.x + a.vx * rest * 0.75 + c * sd + n * fw, Z = a.z + a.vz * rest * 0.75 - n * sd + c * fw, e = sm(u); q.x = lerp(A.sx, X, e); q.z = lerp(A.sz, Z, e); q.y = lerp(A.sy, 0, u) + Math.sin(u * Math.PI) * 0.09; q.p = lerp(A.sp, 0, u) + Math.sin(u * Math.PI) * 14; q.yaw = A.sw + wrap(a.f - A.sw) * e; q.plant = false; } else { q.plant = true; q.y = 0; q.p = 0; }
      const du = tab(DU, vm); a.phase = frac(du * 0.85 - (A.s ? 0.5 : 0)); a.gait = v > 0.3; const o = F[1 - A.s]; if (!o.free) { o.plant = true; } return;
    }
    const moving = v > 0.28; if (moving) {
      const mx = a.vx / v, mz = a.vz / v, c = mx * Math.sin(a.f) + mz * Math.cos(a.f), dir = c >= 0 ? lerp(0.5, 1, c * c) : lerp(0.5, 0.72, c * c), stride = tab(ST, vm) * a.kS * dir * (STANCES[a.st].stride || 1) * s, duty = Math.min(0.72, tab(DU, vm) + (1 - dir) * 0.12), lift = tab(LF, vm) * lerp(0.45, 1, dir), sideK = 1 - Math.abs(c);
      if (!a.gait) { a.gait = true; const back = (q) => (q.x - a.x) * mx + (q.z - a.z) * mz, l = back(F[0]) < back(F[1]) ? 0 : 1; a.phase = frac(duty - (l ? 0.5 : 0)); }
      const adv = v * dt / stride; a.phase = frac(a.phase + Math.min(0.3, adv)); const cf = Math.cos(a.f), sf = Math.sin(a.f), hw = lerp(lerp(0.1, 0.05, a.run), 0.17, sideK) * s;
      for (let i = 0; i < 2; i++) {
        const q = F[i], p = frac(a.phase + (i ? 0.5 : 0)); if (q.free) continue; q.idle = false;
        if (p < duty) { if (!q.plant) { q.plant = true; q.y = 0; } q.s = p / duty; const e = cl((q.s - 0.5) / 0.5); q.p = q.s < 0.2 ? Math.min(0, q.p * 0.6) : e * e * lerp(34, 52, a.run) * Math.max(0.25, c); }
        else {
          if (q.plant) { q.plant = false; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.s = p; } const u = cl((p - q.s) / (1 - q.s + 1e-4)), rest = (1 - p) * stride + duty * stride * lerp(0.46, 0.4, a.run), sd = (i ? -1 : 1) * hw, X = a.x + mx * rest + cf * sd + sf * 0.05 * s, Z = a.z + mz * rest - sf * sd + cf * 0.05 * s, e = sm(u);
          q.x = lerp(q.x0, X, e); q.z = lerp(q.z0, Z, e); const b = Math.sin(Math.PI * Math.pow(u, 0.74)); q.y = lift * (0.45 * b * b + 0.55 * b); const kickUp = Math.sin(Math.PI * Math.pow(u, 0.6)); q.p = c > 0 ? lerp(q.p0, -14 * (1 - a.run) - 2, sm(u * 1.15)) + kickUp * lerp(4, 46, a.run) * c : lerp(q.p0, 16, u); q.yaw = q.w0 + wrap(a.f - q.w0) * e;
        }
      }
    } else {
      a.gait = false; for (let i = 0; i < 2; i++) { const q = F[i], o = F[1 - i]; if (q.free) continue; const h = this.home(a, i), yaw = a.f + (i ? -1 : 1) * 0.16; if (q.plant) { q.p += (0 - q.p) * Math.min(1, dt * 12); const d = Math.hypot(h[0] - q.x, h[1] - q.z); if (o.plant && !o.free && (d > 0.17 * s || Math.abs(wrap(yaw - q.yaw)) > 0.6 || (d > 0.05 * s && STANCES[a.st].width && a.sw < 1))) { q.plant = false; q.idle = true; q.u = 0; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.y0 = q.y; } }
        else { if (!q.idle) { q.idle = true; q.u = 0; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.y0 = q.y; } q.u = Math.min(1, q.u + dt / (Math.abs(a.fv) > 2 ? 0.17 : 0.26)); const e = sm(q.u); q.x = lerp(q.x0, h[0], e); q.z = lerp(q.z0, h[1], e); q.yaw = q.w0 + wrap(yaw - q.w0) * e; q.y = lerp(q.y0 || 0, 0, e) + Math.sin(q.u * Math.PI) * 0.055; q.p = lerp(q.p0, 0, e) + Math.sin(q.u * Math.PI) * 16; if (q.u >= 1) { q.plant = true; q.idle = false; q.y = 0; } } }
    }
  }

  /** Monta os canais (locomoção + olhar + pose-base + gesto) e resolve o esqueleto. */
  pose(a) {
    const P = a.P, t = this.clock, s = a.scale, r = a.run, mv = a.mv, vm = a.speed / s, rs = cl((vm - 2) / 6), c1 = Math.cos(PI2 * a.phase) * mv * (a.gait ? 1 : 0.5), cf = Math.cos(a.f), sf = Math.sin(a.f), af = a.ax * sf + a.az * cf, al = a.ax * cf - a.az * sf, idle = 1 - mv, back = a.speed > 0.5 ? cl(-(a.vx * sf + a.vz * cf) / a.speed) : 0; P.fill(0);
    const du = tab(DU, vm), bob = Math.cos(2 * PI2 * (a.phase - du / 2)), sw = lerp(20, 50, rs) * a.kA * (1 - 0.45 * back), lf = cl(af * 2.3, -15, 17), ll = cl(al * 2.3, -20, 20);
    P[C.ikL] = P[C.ikR] = 1; P[C.py] = -0.012 - 0.035 * r + mv * bob * lerp(0.013, -0.034, r) - idle * 0.004; P[C.pz] = cl(af * 0.011, -0.09, 0.1); P[C.px] = al * 0.007 + idle * 0.022 * Math.sin(t * 0.55 + a.ph) + mv * (1 - r) * 0.02 * Math.sin(PI2 * (a.phase + 0.08));
    P[C.rp] = rs * 6 + r * 2 + lf * 0.55 + back * 6; P[C.rr] = -ll * 0.75 + idle * 1.6 * Math.sin(t * 0.55 + a.ph); P[C.ry] = -(6 + 5 * r) * c1; P[C.sp] = 3 + a.kP * 0.5 + rs * 7 + r * 3 + lf * 0.5 + back * 8 + idle * 1.1 * Math.sin(t * 1.8 + a.ph); P[C.sr] = -ll * 0.2 - idle * 1.6 * Math.sin(t * 0.55 + a.ph); P[C.sy] = (13 + 12 * r) * c1; P[C.hp] = -(P[C.sp] + P[C.rp]) * 0.72 + 2; P[C.hy] = -(P[C.sy] + P[C.ry]); P[C.hr] = -(P[C.rr] + P[C.sr]) * 0.75;
    P[C.Rs] = -4 - 6 * r + sw * c1; P[C.Ls] = -4 - 6 * r - sw * c1; const e0 = lerp(13, 88, r); P[C.Re] = e0 + 16 * mv * c1 + 6 * mv; P[C.Le] = e0 - 16 * mv * c1 + 6 * mv; P[C.Lo] = P[C.Ro] = 8 + a.kO + 5 * r + back * 12; P[C.Lw] = P[C.Rw] = -16 * r - 6; P[C.LP] = P[C.RP] = 0.2;
    // Olhar
    let lw = 0; if (a.look) { const d = wrap(Math.atan2(a.look.x - a.x, a.look.z - a.z) - a.f); lw = Math.abs(d) < 2.3 ? cl(d, -1.65, 1.65) / D : 0; } const kl = 1 - Math.exp(-(this.dtl || 0.02) * 9); a.lx += (lw - a.lx) * kl; P[C.sy] += a.lx * 0.26; P[C.hy] += a.lx * 0.66;
    if (a.sw < 1) this.stance(a, a.st0, 1); this.stance(a, a.st, sm(a.sw)); if (a.holdW > 0.01) { const w = a.holdW, S = (k, v) => { P[C[k]] = lerp(P[C[k]], v, w); }; S('LX', 0.1); S('LY', 0.02); S('LZ', 0.21); S('LI', 1); S('LP', 0.25); S('RX', -0.1); S('RY', 0.02); S('RZ', 0.21); S('RI', 1); S('RP', 0.25); }
    a.jumpY = 0; a.bw = 0; if (a.old) this.layer(a, a.old, sm(a.old.fade)); if (a.act) this.layer(a, a.act, 1); this.solve(a);
  }
  stance(a, name, w) { const S = STANCES[name]; if (!S.fn || w <= 0) return; const P = a.P; S.fn((k, v) => { const c = C[k]; P[c] += (v - P[c]) * w; }, this.clock, a); }
  layer(a, A, w) {
    const P = a.P, t = A.t, e = w * (A.keep ? 1 : sm(t / A.in)) * sm((A.dur - t) / A.out); if (e <= 0) return; for (const q of A.tr) P[q.c] += (sample(q, t) - P[q.c]) * e; if (A.proc) A.proc((k, v) => { const c = C[k]; P[c] += (v - P[c]) * e; }, t, 1);
    if (A.jump) { const [t0, t1, h] = A.jump, u = (t - t0) / (t1 - t0); if (u > 0 && u < 1) a.jumpY = Math.max(a.jumpY, 4 * h * u * (1 - u) * w); } if (A.board) a.bw = sm(t / 0.6) * sm((A.dur - t) / 0.5) * w;
  }

  /** Cinemática: tronco, cabeça, braços e pernas (direta ou por alvo), sem furar o chão. */
  solve(a) {
    const { P, R, T } = a, s = a.scale, cf = Math.cos(a.f), sf = Math.sin(a.f); T[0][0] = P[C.px]; T[0][1] = 0.95 + P[C.py]; T[0][2] = P[C.pz]; eul(R[0], P[C.ry] * D, P[C.rr] * D, P[C.rp] * D);
    const kL = P[C.ikL], kR = P[C.ikR], free = kL < 0.999 || kR < 0.999, jy = P[C.jy] + a.jumpY; let F = a.foot;
    // Pés no referencial do corpo; o calcanhar sobe sozinho quando a perna não alcança.
    for (let i = 0; i < 2; i++) {
      const q = F[i], dx = (q.x - a.x) / s, dz = (q.z - a.z) / s, o = q.o || (q.o = { r: m3(), a: [0, 0, 0], y: 0 }), yaw = wrap(q.yaw - a.f); o.yaw = yaw; let p = q.p; const k = i ? kR : kL; o.bx = cf * dx - sf * dz; o.bz = sf * dx + cf * dz; if (jy > 0) p = Math.max(p, cl(jy * 260, 0, 38));
      if (k > 0.5) { tf(V1, R[0], T[0], i ? -0.1 : 0.1, -0.05, 0); for (let n = 0; n < 7; n++) { this.ankle(o, yaw, p, q.y); if (!q.plant || Math.hypot(o.a[0] - V1[0], o.a[1] - V1[1], o.a[2] - V1[2]) < LEG * 0.988 || p > 62) break; p += 9; } } else this.ankle(o, yaw, p, q.y);
    }
    if (kL > 0.5 || kR > 0.5) { let drop = 0; for (let i = 0; i < 2; i++) if (F[i].plant && (i ? kR : kL) > 0.5) { const o = F[i].o; tf(V1, R[0], T[0], i ? -0.1 : 0.1, -0.05, 0); const h2 = (o.a[0] - V1[0]) ** 2 + (o.a[2] - V1[2]) ** 2, y = o.a[1] + Math.sqrt(Math.max(0.04, (LEG * 0.99) ** 2 - h2)); drop = Math.max(drop, V1[1] - y); } drop = Math.min(drop, 0.3) * Math.min(kL, kR); a.drop += (drop - a.drop) * 0.6; T[0][1] -= a.drop; }
    const E = (o, p, y, r, x) => { eul(T0, y * D, r * D, x * D); mul(o, p, T0); };
    tf(T[1], R[0], T[0], 0, 0.09, 0); E(R[1], R[0], P[C.sy] * 0.4, P[C.sr] * 0.45, P[C.sp] * 0.45); tf(T[2], R[1], T[1], 0, 0.16, 0); E(R[2], R[1], P[C.sy] * 0.6, P[C.sr] * 0.55, P[C.sp] * 0.55); tf(T[3], R[2], T[2], 0, 0.26, -0.01); E(R[3], R[2], P[C.hy] * 0.35, P[C.hr] * 0.4, P[C.hp] * 0.4); tf(T[4], R[3], T[3], 0, 0.07, 0.015); E(R[4], R[3], P[C.hy] * 0.65, P[C.hr] * 0.6, P[C.hp] * 0.6);
    for (let i = 0; i < 2; i++) this.leg(a, i, i ? kR : kL);
    this.aim(a); for (let i = 0; i < 2; i++) this.arm(a, i);
    // Chão
    if (free) { let lo = 9; const p = (b, x, y, z, r) => { const h = T[b][1] + R[b][3] * x + R[b][4] * y + R[b][5] * z - r; if (h < lo) lo = h; }; p(0, 0.08, -0.05, -0.03, 0.09); p(0, -0.08, -0.05, -0.03, 0.09); p(2, 0.15, 0.17, 0, 0.09); p(2, -0.15, 0.17, 0, 0.09); p(2, 0, 0.05, 0, 0.11); p(4, 0, 0.13, 0, 0.1); for (const b of [6, 9]) p(b, 0, 0, 0, 0.046); for (const b of [7, 10]) p(b, 0, -0.09, 0, 0.03); for (const b of [12, 15]) p(b, 0, 0, 0.01, 0.058); for (const b of [13, 16]) { p(b, 0, -0.085, 0.182, 0); p(b, 0, -0.085, -0.07, 0); }
      const g = P[C.gnd], up = g * -lo + (1 - g) * Math.max(0, -lo); for (let b = 0; b < 17; b++) T[b][1] += up; }
    if (jy) for (let b = 0; b < 17; b++) T[b][1] += jy; this.props(a);
  }
  ankle(o, yaw, p, y) { eul(o.r, yaw, 0, p * D); const c = Math.cos(yaw), n = Math.sin(yaw); if (p >= 0) { const e = 0.075 * Math.min(1, p / 22); /* rola até a ponta */ tf(o.a, o.r, [o.bx + n * e, y, o.bz + c * e], 0, 0.085, -0.11 - e); } else tf(o.a, o.r, [o.bx - n * 0.16, y, o.bz - c * 0.16], 0, 0.085, 0.05); }
  leg(a, i, k) {
    const { P, R, T } = a, sg = i ? -1 : 1, b = i ? 14 : 11, o = a.foot[i].o, h = i ? C.Rh : C.Lh; tf(T[b], R[0], T[0], 0.1 * sg, -0.05, 0);
    if (k < 0.999) { eulLimb(T0, -P[h] * D, sg * P[h + 1] * D, sg * P[h + 2] * D); mul(R[b], R[0], T0); tf(T[b + 1], R[b], T[b], 0, -L1, 0); eul(T0, 0, 0, P[h + 3] * D); mul(R[b + 1], R[b], T0); tf(T[b + 2], R[b + 1], T[b + 1], 0, -L2, 0); eul(T0, 0, 0, P[h + 4] * D); mul(R[b + 2], R[b + 1], T0); }
    if (k > 0.001) { let tx = o.a[0], ty = o.a[1], tz = o.a[2], y = o.yaw * 0.6, X = Math.cos(y), Y = 0, Z = -Math.sin(y); if (k < 0.999) { const q = T[b + 2], m = R[b]; tx = lerp(q[0], tx, k); ty = lerp(q[1], ty, k); tz = lerp(q[2], tz, k); X = lerp(m[0], X, k); Y = lerp(m[3], Y, k); Z = lerp(m[6], Z, k); for (let j = 0; j < 9; j++) T2[j] = lerp(R[b + 2][j], o.r[j], k); ortho(T2); } this.ik(a, b, tx, ty, tz, X, Y, Z, L1, L2, 1); R[b + 2].set(k < 0.999 ? T2 : o.r); }
  }
  /** Dois ossos até o alvo; X é o eixo da dobradiça. bend 1: joelho para a frente; -1: cotovelo para trás. */
  ik(a, b, tx, ty, tz, X, Y, Z, l1, l2, bend) {
    const { R, T } = a, o = T[b]; let dx = tx - o[0], dy = ty - o[1], dz = tz - o[2], d = Math.hypot(dx, dy, dz) || 1e-4; dx /= d; dy /= d; dz /= d; d = cl(d, Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.9985); let q = X * dx + Y * dy + Z * dz; X -= q * dx; Y -= q * dy; Z -= q * dz; let l = Math.hypot(X, Y, Z); if (l < 1e-3) { X = 1; Y = 0; Z = 0; q = dx; X -= q * dx; Y -= q * dy; Z -= q * dz; l = Math.hypot(X, Y, Z) || 1; } X /= l; Y /= l; Z /= l;
    const px = dy * Z - dz * Y, py = dz * X - dx * Z, pz = dx * Y - dy * X, ca = cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca) * bend; const ux = dx * ca + px * sa, uy = dy * ca + py * sa, uz = dz * ca + pz * sa, k = T[b + 1]; k[0] = o[0] + ux * l1; k[1] = o[1] + uy * l1; k[2] = o[2] + uz * l1; let vx = o[0] + dx * d - k[0], vy = o[1] + dy * d - k[1], vz = o[2] + dz * d - k[2]; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
    const set = (m, x, y, z) => { m[0] = X; m[3] = Y; m[6] = Z; m[1] = -x; m[4] = -y; m[7] = -z; m[2] = Y * -z + Z * y; m[5] = Z * -x + X * z; m[8] = X * -y + Y * x; }; set(R[b], ux, uy, uz); set(R[b + 1], vx, vy, vz); const e = T[b + 2]; e[0] = k[0] + vx * l2; e[1] = k[1] + vy * l2; e[2] = k[2] + vz * l2;
  }
  arm(a, i) {
    const { P, R, T } = a, sg = i ? -1 : 1, b = i ? 8 : 5, h = i ? C.Rs : C.Ls, ov = a.hand && a.hand[i], hi = cl((Math.max(P[h], P[h + 1]) - 70) / 100), w = ov ? ov.w : cl(P[h + 8]); let kx = P[h + 5], ky = P[h + 6], kz = P[h + 7];
    let up = hi * 0.055; if (w > 0 && !ov) up = lerp(up, cl((ky - 0.2) / 0.4) * 0.05, w); tf(T[b], R[2], T[2], (0.195 - up * 0.35) * sg, 0.21 + up, -0.005);
    if (w < 0.999) { eulLimb(T0, -P[h] * D, sg * P[h + 1] * D, sg * P[h + 2] * D); mul(R[b], R[2], T0); tf(T[b + 1], R[b], T[b], 0, -A1, 0); eul(T0, 0, 0, -P[h + 3] * D); mul(R[b + 1], R[b], T0); tf(T[b + 2], R[b + 1], T[b + 1], 0, -A2, 0); }
    if (w > 0.001) {
      const lp = ov ? ov.p : P[h + 9]; if (ov) { V2[0] = ov.x; V2[1] = ov.y; V2[2] = ov.z; } else tf(V2, R[2], T[2], kx, ky, kz); const o = T[b]; let dx = V2[0] - o[0], dy = V2[1] - o[1], dz = V2[2] - o[2]; const ex = 0.62 * sg, ey = -0.75 + 1.3 * lp, ez = -0.42, m = R[2]; // cotovelo aponta para fora e para baixo
      const qx = -(m[0] * ex + m[1] * ey + m[2] * ez), qy = -(m[3] * ex + m[4] * ey + m[5] * ez), qz = -(m[6] * ex + m[7] * ey + m[8] * ez); let X = qy * dz - qz * dy, Y = qz * dx - qx * dz, Z = qx * dy - qy * dx, l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
      if (w < 0.999) { const q = T[b + 2], r = R[b]; V2[0] = lerp(q[0], V2[0], w); V2[1] = lerp(q[1], V2[1], w); V2[2] = lerp(q[2], V2[2], w); X = lerp(r[0], X, w); Y = lerp(r[3], Y, w); Z = lerp(r[6], Z, w); } this.ik(a, b, V2[0], V2[1], V2[2], X, Y, Z, A1, A2, -1);
    }
    eul(T0, 0, 0, -(P[h + 4] + 8) * D); mul(R[b + 2], R[b + 1], T0);
  }
  /** Mãos que obedecem ao adereço (mastro, tambor, placa, isopor, balde). */
  aim(a) {
    const n = a.pn, T = a.T, st = STANCES[a.st]; a.hand = null; if (n === 'none' || n === 'card' || n === 'linesflag') return; const busy = a.act && !a.act.board ? 0 : 1, t = this.clock, L = { x: 0, y: 0, z: 0, w: busy, p: 0.2 }, R = { x: 0, y: 0, z: 0, w: busy, p: 0.2 }, H = a.hand = [L, R], set = (h, x, y, z) => { h.x = x; h.y = y; h.z = z; }, c = [T[2][0], T[2][1], T[2][2]]; a.pd = a.pd || {};
    if (n === 'flag') { const k = st.wave ? a.sw : 0, w = t * 2.5 + a.ph, rl = k * 0.62 * Math.sin(w) + 0.03 * Math.sin(t), fw = lerp(0.12, 0.24 + 0.16 * Math.cos(w), k) , b = [0.05 + 0.1 * Math.sin(w) * k, c[1] - 0.3 + 0.05 * k, 0.27], y = 0.25 * Math.sin(w * 0.5) * k; eul(a.pd.r || (a.pd.r = m3()), y, -rl, fw); a.pd.t = tf([0, 0, 0], a.pd.r, b, 0, -0.35, 0); tf(V1, a.pd.r, b, 0, 0, 0); set(L, ...V1); tf(V1, a.pd.r, b, 0, 0.42, 0); set(R, ...V1); }
    else if (n === 'surdo') { const hit = st.drum ? a.sw : 0, b = a.beat, r = a.pd.r || (a.pd.r = m3()); eul(r, -0.1, 0.12, 0.5); const C0 = a.pd.t = [T[0][0] * 0.7 + 0.05, 0.93 + (T[2][1] - 1.2) * 0.8, 0.42]; const f = frac(b), k = Math.pow(Math.abs(Math.cos(Math.PI * f)), 3), up = hit * (1 - k); tf(V1, r, C0, -0.17, 0.33 + 0.36 * up, -0.17 - 0.06 * up); set(R, ...V1); R.p = 0.35 + 0.3 * up; const f2 = frac(b + 0.5), k2 = Math.pow(Math.abs(Math.cos(Math.PI * f2)), 3); tf(V1, r, C0, 0.15, 0.27 + 0.13 * hit * (1 - k2), -0.06); set(L, ...V1); L.p = 0.4; a.pd.hit = 1 - up; }
    else if (n === 'tamborim') { const f = frac(a.beat * 2), acc = [1, 0.6, 1, 0.75, 0.6, 1, 0.7, 0.9][Math.floor(a.beat * 2) % 8], k = st.drum ? a.sw * acc * (1 - Math.pow(Math.abs(Math.cos(Math.PI * f)), 2)) : 0; set(L, 0.1, c[1] + 0.2, 0.36); set(R, -0.12 - 0.06 * k, c[1] + 0.26 + 0.17 * k, 0.24 - 0.02 * k); a.pd.hit = 1 - k; }
    else if (n === 'board') { const k = a.bw || 0, y = lerp(0.86, c[1] + 0.68, k), z = lerp(0.3, 0.16, k); a.pd.c = [0, y, z]; const r = a.pd.r || (a.pd.r = m3()); eul(r, 0, 0, lerp(-0.25, 0.1, k)); tf(V1, r, a.pd.c, 0.38, -0.27, 0); set(L, ...V1); tf(V1, r, a.pd.c, -0.38, -0.27, 0); set(R, ...V1); }
    else if (n === 'bucket') { R.w = 0; L.w = busy * 0.85; set(L, 0.3, c[1] - 0.33, 0.04 + 0.05 * Math.sin(PI2 * a.phase) * a.mv); }
    else if (n === 'cooler') { a.pd.t = [T[0][0] * 0.8, T[0][1] + 0.02, 0.33]; set(L, 0.27, T[0][1] - 0.02, 0.36); set(R, -0.27, T[0][1] - 0.02, 0.36); }
    if (a.act?.name === 'wave-on' || a.act?.name === 'whistle') L.w = 1; if (!busy) a.hand = n === 'bucket' ? [L, { w: 0 }] : n === 'cooler' || n === 'surdo' ? null : null;
  }
  props(a) {
    const n = a.pn, { R, T } = a; if (n === 'none') return; const j = P_J(a), put = (b, r, t) => { R[b].set(r); T[b][0] = t[0]; T[b][1] = t[1]; T[b][2] = t[2]; };
    if (n === 'card' || n === 'linesflag') { const b = a.act && a.act.m < 0 ? 7 : 10; if (n === 'card') { eul(T0, 0, 0, Math.PI); mul(T1, R[b], T0); } else { eul(T0, 0, 0, Math.PI - 0.15); mul(T1, R[b], T0); } put(17, T1, tf(V1, R[b], T[b], 0, n === 'card' ? -0.07 : -0.07, 0.02)); }
    else if (n === 'flag') { if (a.hand) put(17, a.pd.r, [a.pd.t[0], a.pd.t[1] + j, a.pd.t[2]]); else { eul(T0, 0, 0, Math.PI - 1.2); mul(T1, R[7], T0); eul(T1, 0, -0.12, 0.1); put(17, T1, tf(V1, T1, T[7], 0, -0.7, 0)); } }
    else if (n === 'surdo') { put(17, a.pd.r || (a.pd.r = eul(m3(), -0.1, 0.12, 0.5)), [(a.pd.t || [0.05])[0], (a.pd.t?.[1] || 0.93) + j, 0.42]); this.stick(a, 0.35 + 0.9 * (1 - (a.pd.hit ?? 1))); }
    else if (n === 'tamborim') { eul(T1, -0.35, -0.35, 0.75); put(17, T1, tf(V1, T1, T[7], -0.09, 0.06, 0.06)); this.stick(a, 0.15 + 0.6 * (1 - (a.pd.hit ?? 1)), 1); }
    else if (n === 'board') { if (a.hand) put(17, a.pd.r, [a.pd.c[0], a.pd.c[1] + j, a.pd.c[2]]); else { eul(T1, Math.PI / 2, 0, 0); put(17, T1, [T[7][0] + 0.03, T[7][1] - 0.14, T[7][2]]); } }
    else if (n === 'bucket') { eul(T1, 0, 0.05 * Math.sin(PI2 * a.phase) * a.mv, 0.1 * Math.sin(PI2 * a.phase) * a.mv); put(17, T1, tf(V1, R[7], T[7], 0, -0.09, 0)); }
    else if (n === 'cooler') { eul(T1, 0, 0, 0.04); put(17, T1, [(a.pd.t || [0])[0], (a.pd.t?.[1] || 0.95) + j, 0.33]); }
  }
  /** Baqueta na mão direita, apontando para a pele do instrumento. */
  stick(a, lift, small) { const { R, T } = a, h = tf(V1, R[10], T[10], 0, -0.07, 0.02), c = small ? T[17] : tf(V2, R[17], T[17], 0.0, 0.24, 0); let x = c[0] - h[0], y = c[1] - h[1] + lift * 0.3, z = c[2] - h[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const m = R[18]; m[1] = x; m[4] = y; m[7] = z; const q = Math.hypot(z, x) || 1; m[0] = z / q; m[3] = 0; m[6] = -x / q; m[2] = m[3] * m[7] - m[6] * m[4]; m[5] = m[6] * m[1] - m[0] * m[7]; m[8] = m[0] * m[4] - m[3] * m[1]; T[18][0] = h[0]; T[18][1] = h[1]; T[18][2] = h[2]; }
  write(a, B) {
    const s = a.scale, c = Math.cos(a.f), n = Math.sin(a.f); let o = a.i * BW * 4;
    for (let b = 0; b < BONES; b++) { const m = a.R[b], t = a.T[b], d = BIND[b]; let kx = 1, ky = 1, kz = 1; if (b === 7 || b === 10) kx = ky = kz = a.glove; else if (b === 1) { kx = a.build * (1 + (a.belly - 1) * 0.5); kz = a.belly; } else if (b === 0) { kx = 1 + (a.belly - 1) * 0.35; kz = 1 + (a.belly - 1) * 0.5; } else if (b === 2 || (b > 4 && b < 17 && b !== 13 && b !== 16)) { kx = kz = a.build; if (b === 2) kz *= 1 + (a.belly - 1) * 0.45; }
      for (let r = 0; r < 3; r++) { const y = r === 1; const e = (k) => (y ? m[3 + k] : r === 0 ? c * m[k] + n * m[6 + k] : -n * m[k] + c * m[6 + k]) * s, x0 = e(0), x1 = e(1), x2 = e(2), w = y ? t[1] * s : r === 0 ? a.x + s * (c * t[0] + n * t[2]) : a.z + s * (-n * t[0] + c * t[2]); const lx = b > 4 && b < 17 ? 1 : 0; B[o] = x0 * kx; B[o + 1] = x1 * ky; B[o + 2] = x2 * kz; B[o + 3] = w - (x0 * kx * d[0] + x1 * ky * d[1] + x2 * kz * d[2]); o += 4; } }
  }

  // ---- Replay: grava e reexibe poses ----
  capture(out) { if (this.dead) return null; const n = this.boneData.length; out = out && out.bones?.length === n ? out : { bones: new Float32Array(n), blob: new Float32Array(this.count * 16), ids: null, n: 0 }; out.bones.set(this.boneData); out.blob.set(this.blob.instanceMatrix.array.subarray(0, out.blob.length)); const G = this.geos; out.n = G.body.instanceCount; out.np = G.prop.instanceCount; out.nd = G.decal.instanceCount; out.ids = Float32Array.from(G.body.attributes.aActor.array.subarray(0, out.n)); return out; }
  /** Mostra a pose entre duas gravações (não chame update no mesmo quadro). */
  playback(p, q = p, t = 0) { if (this.dead || !p) return; const B = this.boneData, x = p.bones, y = q.bones; if (t <= 0 || p === q) B.set(x); else for (let i = 0; i < B.length; i++) B[i] = x[i] + (y[i] - x[i]) * t; const M = this.blob.instanceMatrix.array; for (let i = 0; i < p.n * 16; i++) M[i] = p.blob[i] + ((p.n === q.n ? q.blob[i] : p.blob[i]) - p.blob[i]) * t; const G = this.geos; G.body.attributes.aActor.array.set(p.ids); G.body.instanceCount = G.shadow.instanceCount = this.blob.count = p.n; G.body.attributes.aActor.needsUpdate = this.blob.instanceMatrix.needsUpdate = this.tBone.needsUpdate = true; }
  dispose() { if (this.dead) return; this.dead = true; for (const g of Object.values(this.geos)) g.dispose(); for (const m of Object.values(this.mats)) m.dispose(); this.blob.dispose(); this.gBlob.dispose(); this.mBlob.dispose(); this.tBlob.dispose(); this.tBone.dispose(); this.tLook.dispose(); this.tDigits.dispose(); this.group.removeFromParent(); this.group.clear(); }
}
const P_J = (a) => a.P[C.jy] + a.jumpY;
