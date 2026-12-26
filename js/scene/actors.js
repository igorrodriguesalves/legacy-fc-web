// Atores: gente de futebol articulada. Locomoção com pés plantados, gestos, poses-base e adereços (docs/CONTRATO.md 9.2 e 9.7).
//
// Coordenadas: x e z são locais de `actors.group`; para usar coordenadas do gramado, posicione o grupo (group.position = centro do campo, y = altura do piso).
// footPoint/headPoint/handPoint devolvem no mesmo referencial. facing: frente = (sin f, 0, cos f).
// `side` e `foot`: 1 = direita do ATOR, -1 = esquerda do ator. No `dive`, se vier `toward: { x, z }` sem `side`/`reach`, os dois saem do ponto (e o corpo não gira).
//
// ---- Cotidiano (treino, academia, fisioterapia, obra) ----
// setStance(i, nome, opts): opts = { speed, rate, height, variant, base, at, sack, speaking, knee }. A pose mostra sozinha o adereço dela se nenhum outro foi posto (setProp 'none' com { force: true } evita).
// MEDIDAS que os aparelhos devem ter, em unidades de cena, para height 1.9. Local do ator: +z é a frente, x > 0 a esquerda dele, origem no chão sob o quadril. `height` muda a altura.
//   sit      assento a 0,54 (ou `height`), de z -0,25 a +0,20            ice      assento a 0,48 (`height`), pé direito esticado até z 0,85
//   lie      topo da maca a 0,82 (`height`), 0,75 de largura, de z -1,00 (cabeça) a +0,95 (pés); variant 'belly' = de bruços; knee: joelho direito dobrado
//   massage  em pé: a maca fica ATRAVESSADA à frente, borda em z 0,27 e centro em z 0,62, topo a 0,82 (`height`). Quem trata olha para a perna do paciente.
//   bench    banco a 0,46 (`height`), 0,34 de largura, de z -1,05 (cabeça) a +0,10; barra sobe a 1,20 e desce a 0,83, em z -0,45; suportes em x ±0,52, z -0,62
//   bike     selim a 0,98 (`height`) em z -0,06; eixo do pedal em y 0,44, z 0,24, pedivela 0,175, pedais em x ±0,105; guidão em y 1,15, z 0,65, x ±0,20
//   treadmill  lona a 0,20 (`base`), livre de z -0,85 a +0,75; `speed` em unidades/s (padrão 3,2)
//   tub      fundo a 0,20 (`height`), borda a 0,62, água a 0,50; interno x ±0,39, z -0,39 a +0,77
//   balance  disco de 0,12 de altura (`base`), pé de apoio em x +0,10          examine  joelho do paciente a 0,58 (`height`), 0,50 à frente
//   hammer   ponto da batida em y 0,95 (`height`), z 0,50                      squat, press, curl, row: em pé, sem aparelho
//   mow, paint-line, carry, sweep, crutch, limp andam com goTo (0,7 a 1,4 unidades/s). O adereço de empurrar ocupa de z 0,40 a 1,45.
// Trajes: 'training', 'staff', 'medic', 'worker', 'kid' (scale 0,72). Extras que somam ao adereço da mão: 'vest' { color }, 'helmet' { color }, 'whistle', 'towel' { color }, 'ice-pack' { at: 'knee' | 'ankle' }; { on: false } tira um só, setProp 'none' tira todos.
// setLook aceita id (identificador estável do jogador: sorteia corte, barba, chuteira, altura), name (costas), captain (faixa) e as opções listadas em actors-look.js; setName(i, nome) troca só o nome; setWear(i, { sweat, dirt }) e setWet(0 a 1) mostram suor, grama e chuva.
// setLook aceita sponsor: { text, color, bg? } (peito), sponsorBack (barra sob o número), sponsorSleeve (mangas), sponsorShorts (calção) e kitBrand (fornecedor, no peito direito), todos { text, color }, em 'kit', 'keeper' e 'training':
// até 10 letras, 16 textos distintos por Actors. Com o colete (setProp 'vest'), a marca do peito sai por cima dele, em preto ou branco, e o resto da frente e das costas some.
// Bola da embaixadinha: footPoint(i) (ou ballPoint) devolve o CENTRO da bola na pose 'juggle'. act 'sit-down', 'stand-up' e 'lie-down' { height } já deixam a pose final ativa.
// act 'hug' e 'high-five' com { with: j } alinham os dois atores (até 3,5 unidades de distância) e o par entra junto. setBase(i, y) sobe o piso do ator.
//
// Extras além do contrato (opcionais): act(..., { contact: s }) estica ou encurta o gesto para o toque cair no tempo pedido; hold(i, bool) segura a bola no peito
// (ligado sozinho por `catch`, desligado por `punt`, `roll-out` e `throw-in`); capture()/playback(a, b, t) gravam e reexibem poses para o replay; setSun(dx, dz); bpm.
import * as THREE from './three.js';
import { C as rgb, rng } from './geo.js';
import { bankContact } from './stadium-banks.js';
import { BONES, BW, LW, BIND, SLOT, HAIRS, PROPS, EXTRAS, propSet, V_CAP, V_BEARD, V_CREST, bodyGeo, shadowGeo, decalGeo, propGeo, makeMats, shadowPlane, digitsTexture, SponsorAtlas } from './actors-body.js';
import { Look } from './actors-look.js';
import { appearanceOf } from './appearance.js';
import { C, NC, ACTS, STANCES, compile, sample } from './actors-moves.js';
import { juggleBall } from './actors-daily.js';
import { gestureDetail, openGloves } from './moves-play-detail.js';
import { startFor } from './moves-play.js'; // repertório da bola rolando: registra as ações na importação
import { installShow } from './moves-show.js'; // comemorações, broncas e rituais: registra gestos e poses na importação

const MARKS = [SLOT.spon, SLOT.sponBack, SLOT.sponArm, SLOT.sponLeg, SLOT.sponKit];
const D = Math.PI / 180, PI2 = Math.PI * 2, cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, wrap = (a) => a - PI2 * Math.round(a / PI2), frac = (v) => v - Math.floor(v);
const SKIN = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'];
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
const axisY = (m, x, y, z) => { const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let a = y, b = -x, c = 0; const k = Math.hypot(a, b) || 1; a /= k; b /= k; m[0] = a; m[3] = b; m[6] = c; m[1] = x; m[4] = y; m[7] = z; m[2] = b * z - c * y; m[5] = c * x - a * z; m[8] = a * y - b * x; return m; };
const ortho = (m) => { let x = m[0], y = m[3], z = m[6], l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l; let u = m[1], v = m[4], w = m[7]; const d = u * x + v * y + w * z; u -= d * x; v -= d * y; w -= d * z; l = 1 / (Math.hypot(u, v, w) || 1); u *= l; v *= l; w *= l; m[0] = x; m[3] = y; m[6] = z; m[1] = u; m[4] = v; m[7] = w; m[2] = y * w - z * v; m[5] = z * u - x * w; m[8] = x * v - y * u; return m; };
const T0 = m3(), T1 = m3(), T2 = m3(), V0 = [0, 0, 0], V1 = [0, 0, 0], V2 = [0, 0, 0];

export class Actors {
  constructor({ count = 26, height = 1.9, banks = null, time = { value: 0 }, reducedMotion = false } = {}) {
    this.count = count; this.scale = height / 1.8; this.time = time; this.soft = reducedMotion ? 0.4 : 1; this.bpm = 126; this.ballRadius = 0.2; this.clock = 0; this.dead = false;
    const g = this.group = new THREE.Group(), n = Math.max(1, count); g.name = 'atores';
    this.boneData = new Float32Array(n * BW * 4); this.lookData = new Float32Array(n * LW * 4); const tex = (d, w) => { const t = new THREE.DataTexture(d, w, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.tBone = tex(this.boneData, BW); this.tLook = tex(this.lookData, LW); this.tDigits = digitsTexture(); this.brands = new SponsorAtlas();
    this.banks = banks;
    this.U = { tBone: { value: this.tBone }, tLook: { value: this.tLook }, tDigits: { value: this.tDigits }, tSponsor: { value: this.brands.tex }, uTime: time, uSun: { value: new THREE.Vector2(0.81, -0.88) }, uAlpha: { value: 0.36 } };
    const M = this.mats = makeMats(this.U), G = this.geos = { decal: decalGeo(n) }; let old = null; Object.defineProperty(G, 'body', { enumerable: false, get: () => old || (old = bodyGeo(1)) }); // malha simples de conferência, montada só se tools/tiras.mjs pedir
    this.sets = [null, null, null, null]; const mesh = this.mesh = (geo, mat, order, name) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.name = name; g.add(m); return m; };
    this.art = new Look(this, mesh); this.decal = mesh(G.decal, M.decal, 3, 'numeros-da-placa'); // corpo, uniforme e sombra em três faixas de detalhe: actors-look.js
    // Sombra de contato, macia, sob cada um.
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), k = q.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(10,24,18,.62)'); k.addColorStop(0.5, 'rgba(10,24,18,.3)'); k.addColorStop(1, 'rgba(10,24,18,0)'); q.fillStyle = k; q.fillRect(0, 0, 64, 64);
    this.tBlob = new THREE.CanvasTexture(cv); this.mBlob = new THREE.MeshBasicMaterial({ map: this.tBlob, transparent: true, depthWrite: false, toneMapped: false }); const pg = this.gBlob = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.blob = new THREE.InstancedMesh(pg, this.mBlob, n); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.blob.count = 0; g.add(this.blob);
    if (banks) bankContact(this.mBlob, banks);
    this.a = Array.from({ length: count }, (_, i) => this.make(i)); this.a.forEach((a, i) => { this.setLook(i, {}); a.active = false; });
  }
  make(i) {
    const r = rng(i * 7919 + 13); for (let k = 0; k < 3; k++) r();
    return { i, x: 0, z: 0, vx: 0, vz: 0, f: 0, fv: 0, speed: 0, ax: 0, az: 0, goal: null, look: null, lx: 0, active: false, scale: this.scale, ph: r() * 6.28, kS: 0.94 + r() * 0.12, kA: 0.85 + r() * 0.3, kP: (r() - 0.5) * 6, kO: r() * 5, rnd: r(), hs: r(), build: 1, belly: 1,
      phase: r(), foot: [0, 1].map(() => ({ x: 0, z: 0, y: 0, yaw: 0, p: 0, plant: true, u: 1, x0: 0, z0: 0, w0: 0, p0: 0, s: 0, idle: false })), gait: false, run: 0, mv: 0, drop: 0, beat: 0, soft: this.soft, st: 'play', st0: 'play', sw: 1, act: null, old: null, holdW: 0, holding: false, lying: false, prop: 'none', popt: {}, tmpProp: null, ex: 0, exLook: 0, exo: null, pn: 'none', so: {}, so0: {}, swT: 0.32, belt: 0, gs: 0, base: 0, baseT: null, actW: 0, headK: 1, cr: [0, 1].map(() => ({ x: 0, z: 0, x0: 0, z0: 0, plant: true, y: 0 })), nud: [[0, 0], [0, 0]], nt: 3 + r() * 4, lag: null, sa: 0, sl: 0, va: 0, vl: 0,
      P0: new Float64Array(NC), S0: new Float64Array(NC), S1: new Float64Array(NC), M0: new Uint8Array(NC), M1: new Uint8Array(NC),
      P: new Float64Array(NC), R: Array.from({ length: BONES }, m3), T: Array.from({ length: BONES }, () => [0, 0, 0]), jy: 0 };
  }
  /** Malha de adereços criada só quando alguém usa: 0 partida e torcida, 1 treino e academia, 2 obra e zeladoria, 3 o que se veste (colete, capacete, jaleco, gelo...). */
  set(k) {
    if (this.sets[k]) return this.sets[k]; const G = this.geos, M = this.mats, n = Math.max(1, this.count), g = G['prop' + k] = propGeo(n, k), h = G['pshadow' + k] = shadowGeo(g), mesh = this.mesh(g, M.prop, 0, 'aderecos' + k), sh = this.mesh(h, M.pshadow, 2, 'sombra-aderecos' + k); mesh.receiveShadow = true; sh.onBeforeRender = (r, s, c) => shadowPlane(r, c, sh); mesh.visible = sh.visible = false; return (this.sets[k] = { g, h, mesh, sh, n: 0 });
  }
  ok(i) { return !this.dead && i >= 0 && i < this.count && !!this.a[i]; }

  // ---- Aparência ----
  setLook(i, o = {}) {
    if (!this.ok(i)) return; const a = this.a[i], L = this.lookData, base = i * LW * 4, set = (s, c, k = 1, al) => { const v = rgb(c), p = base + s * 4; L[p] = v[0] * k; L[p + 1] = v[1] * k; L[p + 2] = v[2] * k; if (al !== undefined) L[p + 3] = al; };
    const out = o.outfit || (o.keeper ? 'keeper' : o.referee ? 'referee' : 'kit'), cas = out === 'casual' || out === 'staff', work = out === 'worker', med = out === 'medic', kid = out === 'kid', pants = work || med || cas && (o.pants ?? (out === 'casual' && a.rnd > 0.55)), skin = o.skin || (o.id == null ? SKIN[Math.floor(a.rnd * 6)] : appearanceOf(o.id).skin), who = this.art.identify(i, { ...o, skin, hair: o.hair }, out).t, hair = o.hairStyle || out !== 'kit' ? o.hair || who.brow : who.hair;
    a.player = out === 'kit' || out === 'keeper'; a.keeper = out === 'keeper';
    const shirt = o.shirt || (out === 'referee' ? '#22272c' : work ? '#2f5d8c' : med ? '#f3f6f6' : '#0b7a80'), shorts = o.shorts || (out === 'referee' ? '#22272c' : work ? shirt : med ? '#3f7187' : out === 'staff' || out === 'training' ? '#27313b' : cas ? ['#3b4a5c', '#5b5347', '#2f3a44', '#7a6a4f'][Math.floor(a.hs * 4)] : '#f4f4ef'), socks = o.socks || shorts, trim = o.trim || (out === 'staff' ? '#f4f1e8' : work ? '#e9e2d0' : med ? '#4aa3b5' : cas ? shirt : out === 'referee' ? '#f2d13c' : o.socks || shorts), long = out === 'keeper' || med || o.longSleeve;
    set(SLOT.shirt, shirt); set(SLOT.trim, trim); set(SLOT.sleeve, out === 'bib' || work ? o.sleeve || (work ? '#e9e2d0' : '#e9e6dd') : shirt); set(SLOT.arm, long ? shirt : skin, long ? 0.94 : 1); set(SLOT.hand, out === 'keeper' ? o.gloves || '#f3f3ee' : skin); set(SLOT.shorts, shorts); set(SLOT.stripe, cas || work || med ? shorts : trim, cas ? 0.94 : 1);
    set(SLOT.thigh, cas || pants ? shorts : skin, cas && !pants ? 0.96 : 1); set(SLOT.shin, pants ? shorts : cas ? skin : socks); set(SLOT.cuff, pants ? shorts : cas ? skin : o.trim || (out === 'referee' ? '#f2d13c' : shirt)); set(SLOT.boot, o.boots || (['kit', 'keeper', 'training', 'bib', 'referee'].includes(out) ? (out === 'referee' ? '#16191c' : who.boots[0]) : work ? '#7a5230' : med ? '#f2f2ee' : cas ? ['#e8e4da', '#3a3f45', '#8a5a3a', '#c33c3c'][Math.floor(a.rnd * 97) % 4] : ['#16191c', '#16191c', '#f2f2ee', '#e2572b', '#1f1f22', '#f0d43a'][Math.floor(a.rnd * 53) % 6])); set(SLOT.sole, cas ? '#f0ede4' : '#d9dcd8');
    set(SLOT.skin, skin); set(SLOT.hair, hair); set(SLOT.dark, '#1a1512'); const cap = o.cap ?? (out === 'staff'); set(SLOT.cap, typeof cap === 'string' ? cap : trim);
    const hs = o.hairStyle ?? HAIRS[[2, 2, 3, 1, 4, 2, 6, 5, 1, 0, 3, 7, 4, 2][Math.floor(a.hs * 13.99)]], hi = Math.max(0, HAIRS.indexOf(hs)); a.hi = hi; let mask = cap || work ? (work ? 0 : 1 << V_CAP) | (hi === 5 ? 1 << 5 : 1 << 1) : hi ? 1 << hi : 0; if (o.beard ?? a.kS > 1.02) mask |= 1 << V_BEARD; if ((out !== 'casual' && out !== 'bib' && !work && !med)) mask |= 1 << V_CREST; L[base + 3] = mask;
    const v = rgb(shirt), dark = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11 > 0.32; set(SLOT.num, o.numberColor || (dark ? '#1b2228' : '#ffffff'), 1, o.number === undefined || o.number === null || cas || work || med || out === 'referee' ? -1 : cl(Math.round(+o.number) || 0, 0, 99));
    { // marcas na camisa
      const on = out === 'kit' || out === 'keeper' || out === 'training', row = (s) => { if (!on || !s?.text) return 0; const u = new Set(); for (let k = 0; k < this.count; k++) { if (k !== i) { const p = k * LW * 4; for (const s of MARKS) u.add(L[p + s * 4 + 3]); } } for (const s of MARKS) u.add(L[base + s * 4 + 3]); return this.brands.row(s.text, u); }, ink = dark ? '#1b2228' : '#ffffff', s = o.sponsor, b = o.sponsorBack;
      for (const k of MARKS) L[base + k * 4 + 3] = 0; const r = row(s); set(SLOT.spon, s?.color || ink, 1, r); set(SLOT.sponBg, s?.bg || ink, 1, s?.bg ? 1 : 0); set(SLOT.sponBack, b?.color || ink, 1, row(b)); for (const [k, m] of [[SLOT.sponArm, o.sponsorSleeve], [SLOT.sponLeg, o.sponsorShorts], [SLOT.sponKit, o.kitBrand]]) set(k, m?.color || ink, 1, row(m)); a.brand = MARKS.some((k) => L[base + k * 4 + 3] > 0);
    }
    a.exLook = work ? 1 << EXTRAS.helmet : med && o.coat !== false ? 1 << EXTRAS.coat : 0; if (work) set(SLOT.x1, o.helmet || '#f2b91d'); if (med) set(SLOT.x2, o.coat || '#fbfcfa'); if (o.vest) { a.exLook |= 1 << EXTRAS.vest; set(SLOT.x1, typeof o.vest === 'string' ? o.vest : '#ff7a1a'); } const sz = o.scale || (kid ? 0.72 : 0); a.headK = sz && sz < 0.92 ? 1 + (0.95 - sz) * 1.15 : 1;
    a.scale = this.scale * (sz || (['kit', 'keeper', 'bib', 'training'].includes(out) ? 0.998 + who.tall * 0.052 + (out === 'keeper' ? 0.028 : 0) : 0.965 + a.kS * 0.05 - 0.015 + (a.hs - 0.5) * 0.05)); a.glove = out === 'keeper' ? 1.28 : 1; a.build = o.build ?? (out === 'keeper' ? 1.05 : 1 + who.wide * 0.06); a.belly = o.belly ?? (cas ? 1 + a.hs * 0.42 : 1); this.art.dress(a, o, { out, skin, hair, shirt, trim, cap: !!cap, long, pants, work }); this.applyProp(a); this.tLook.needsUpdate = true;
  }
  /** Nome nas costas, sem mexer no resto do uniforme. */
  setName(i, name) { if (!this.ok(i)) return; this.art.name(i, name); this.tLook.needsUpdate = true; }
  /** Suor e sujeira de grama, 0 a 1. Sobem sozinhos com a corrida e com quem vai ao chão; aqui se acerta quem já entra no meio do jogo. */
  setWear(i, { sweat, dirt } = {}) { if (!this.ok(i)) return; const w = this.art.who[i]; if (!w) return; if (sweat !== undefined) w.sweat = cl(sweat); if (dirt !== undefined) w.dirt = cl(dirt); this.art.wear(i); this.tLook.needsUpdate = true; }
  /** Chuva: pano escuro e pele brilhando em todo mundo. */
  setWet(v = 0) { this.art.wet = cl(v); for (let i = 0; i < this.count; i++) this.art.wear(i); this.tLook.needsUpdate = true; }
  setProp(i, name, opts = {}) {
    if (!this.ok(i)) return; const a = this.a[i]; opts = opts || {}; if (Object.hasOwn(EXTRAS, name)) { const k = name === 'ice-pack' && opts.at === 'ankle' ? 'ice-ankle' : name, b = 1 << EXTRAS[k]; if (name === 'ice-pack') a.ex &= ~(4 | 8); a.ex = opts.on === false ? a.ex & ~b : a.ex | b; if (name === 'ice-pack') a.exo = opts; const s = name === 'vest' || name === 'helmet' ? SLOT.x1 : name === 'towel' ? SLOT.x2 : -1; if (s >= 0) { const v = rgb(opts.color || { vest: '#ff7a1a', helmet: '#f2b91d', towel: '#f7f6f1' }[name]), p = (i * LW + s) * 4; for (let k = 0; k < 3; k++) this.lookData[p + k] = v[k]; } if (name === 'helmet') { const p = i * LW * 4 + 3; this.lookData[p] = opts.on === false ? (this.lookData[p] & ~255) | (a.hi ? 1 << a.hi : 0) : (this.lookData[p] & ~(255 | 1 << V_CAP)) | 2; } this.applyProp(a); return; }
    if (name === 'none') { a.ex = 0; a.exo = null; } if (name === 'box' && opts.sack) name = 'sack'; a.bare = name === 'none' && !!opts.force; a.prop = PROPS[name] === undefined ? 'none' : name; a.popt = opts || {}; this.applyProp(a); }
  applyProp(a) {
    const sp = a.bare ? null : STANCES[a.st].prop, auto = sp && EXTRAS[sp] === undefined && a.prop === 'none'; const [name, o] = a.tmpProp || (auto ? [a.st === 'carry' && a.so.sack ? 'sack' : sp, a.so] : [a.prop, a.popt]), L = this.lookData, b = a.i * LW * 4; a.pn = name; let ex = a.ex | a.exLook; if (sp === 'ice-pack' && !(ex & 12)) ex |= a.so.at === 'ankle' ? 8 : 4; a.pex = ex; L[b + SLOT.x1 * 4 + 3] = ex; const id = PROPS[name] || 0; if (id) this.set(propSet(id)); if (ex & ~(1 << EXTRAS.vest)) this.set(3); // o colete é pintado no tronco
    a.pset = id ? propSet(id) : -1; L[b + 7] = PROPS[name] || 0; const set = (s, c) => { const v = rgb(c), p = b + s * 4; L[p] = v[0]; L[p + 1] = v[1]; L[p + 2] = v[2]; };
    if (name === 'board') { set(SLOT.p1, o.led ? '#23282d' : '#a8743f'); set(SLOT.p2, o.led ? '#0c0f11' : '#27382f'); const p = b + SLOT.board * 4; L[p] = cl(+o.out || 0, 0, 99); L[p + 1] = cl(+o.in || 0, 0, 99); L[p + 2] = o.led ? 1 : 0; }
    else if (name === 'card') { const c = o.color === 'red' ? '#e0201b' : o.color === 'yellow' || !o.color ? '#ffd21f' : o.color; set(SLOT.p1, c); set(SLOT.p2, c); }
    else { const d = { flag: ['#0b7a80', '#f2c14e'], linesflag: ['#ff5a1f', '#ffe23b'], surdo: ['#b3262e', '#ffffff'], tamborim: ['#c23a34', '#ffffff'], bucket: ['#2f6fb0', '#ffffff'], cooler: ['#d8402f', '#ffffff'], bottle: ['#5fb3e6', '#ffffff'], band: ['#e8505b', '#ffffff'], rope: ['#e2432e', '#ffffff'], mower: ['#d8402f', '#ffffff'], 'line-marker': ['#2f6fb0', '#ffffff'], box: ['#b98a58', '#ffffff'], sack: ['#e6dcc4', '#ffffff'], bag: ['#0b7a80', '#f2c14e'] }[name] || ['#ffffff', '#ffffff']; set(SLOT.p1, o.color || d[0]); set(SLOT.p2, o.color2 || d[1]); }
    this.art.extras(a); this.tLook.needsUpdate = true;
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
  /** opts: speed (esteira), rate (ritmo), height (altura do aparelho, em unidades de cena), variant, base (altura do piso), at, sack, speaking. */
  setStance(i, name, opts) { if (!this.ok(i)) return; const a = this.a[i]; if (!Object.hasOwn(STANCES, name)) return; if (a.st === name) { if (opts) { a.so = opts; if (STANCES[name].prop) this.applyProp(a); } return; } a.st0 = a.st; a.so0 = a.so; a.so = opts || {}; a.st = name; a.sw = 0; a.swT = opts?.fade || 0.36; if (a.pn !== 'none' || a.pex || STANCES[name].prop || STANCES[a.st0].prop) this.applyProp(a); if (name !== 'keeper' && name !== 'play') a.holding = false; }
  /** Altura do piso sob o ator (degrau, palanque, esteira), em unidades de cena; null volta ao padrão da pose. */
  setBase(i, y = null) { if (this.ok(i)) this.a[i].baseT = y; }
  /** Bola da embaixadinha (pose `juggle`) no instante atual, ou null. */
  ballPoint(i, out) { return this.ok(i) && (this.a[i].st === 'juggle' || this.a[i].act?.ballAt) ? this.footPoint(i, out) : null; }
  /** Onde pôr o ator para o gesto `name` tocar a bola exatamente em `ball`, olhando para `target`: { x, z, facing, toward }. Serve para as corridas de falta, pênalti e escanteio. */
  startFor(i, name, ball, target, o = {}) { return this.ok(i) ? startFor(name, ball, target, { scale: this.a[i].scale, ...o }) : null; }
  hold(i, on = true) { if (this.ok(i)) this.a[i].holding = !!on; }
  setSun(dx, dz, alpha) { this.U.uSun.value.set(dx, dz); if (alpha !== undefined) this.U.uAlpha.value = alpha; }

  act(i, name, o = {}) {
    if (!this.ok(i) || !Object.hasOwn(ACTS, name)) return { contact: 0, duration: 0 }; o = o || {}; const a = this.a[i]; let m = 1, opt = o;
    if (name === 'dive') { let { side, reach } = o; if (o.toward && (!side || reach === undefined)) { const dx = o.toward.x - a.x, dz = o.toward.z - a.z, r = -dx * Math.cos(a.f) + dz * Math.sin(a.f); side = side || (r >= 0 ? 1 : -1); reach = reach ?? Math.abs(r); } m = side < 0 ? -1 : 1; opt = { ...o, reach }; }
    else if (o.foot || o.side) m = (o.foot || o.side) < 0 ? -1 : 1; else if ((ACTS[name].auto || ['pass', 'shot', 'long-pass', 'chip', 'control', 'volley'].includes(name)) && a.gait) { const u = frac(a.phase + 0.5), l = frac(a.phase), du = tab(DU, a.speed / a.scale); m = (u > du ? u : u - 1) >= (l > du ? l : l - 1) ? 1 : -1; } // chuta com a perna que está livre
    if (name === 'get-up') m = a.lying ? a.side || 1 : m;
    const A = this.start(a, name, opt, m); let dur = A.dur, n = A.next; if (o.with !== undefined) this.pair(a, A, name, o); if (n && !(a.st === 'down' && name === 'fall')) dur += ACTS[n].dur ?? 1.05; else A.next = null;
    return { contact: A.contact / A.rate, duration: dur / A.rate };
  }
  start(a, name, o, m) {
    const d = ACTS[name](o, a), A = { ...d, name, o, m, t: 0, tr: compile(d.keys, m), rate: 1, f0: a.f, r0: [0, 0], rel: false }; if (o.contact > 0 && d.contact > 0) A.rate = cl(d.contact / o.contact, 0.35, 2.5);
    a.old = a.act && a.act.t < a.act.dur ? a.act : null; if (a.old) a.old.fade = 1; a.act = A; if (A.sup) { const s = m > 0 ? 0 : 1, q = a.foot[s]; A.s = s; A.sx = q.x; A.sz = q.z; A.sw = q.yaw; A.sp = q.p; A.sy = q.y; A.stp = (d.plant || !q.plant) ? 1 : 0; }
    a.lying = false; if (a.tmpProp) { a.tmpProp = null; this.applyProp(a); } return A;
  }
  get(i) { if (!this.ok(i)) return { x: 0, z: 0, vx: 0, vz: 0, facing: 0, speed: 0, busy: false, active: false }; const a = this.a[i]; return { x: a.x, z: a.z, vx: a.vx, vz: a.vz, facing: wrap(a.f), speed: a.speed, busy: !!a.act, active: a.active }; }

  // ---- Pontos ----
  point(a, b, x, y, z, out) { tf(V0, a.R[b], a.T[b], x, y, z); const s = a.scale, c = Math.cos(a.f), n = Math.sin(a.f); return (out || new THREE.Vector3()).set(a.x + s * (c * V0[0] + n * V0[2]), s * V0[1] + a.base, a.z + s * (-n * V0[0] + c * V0[2])); }
  footPoint(i, out = new THREE.Vector3()) {
    if (!this.ok(i)) return out.set(0, 0, 0); const a = this.a[i]; let d = 0.44, sd = -0.1, dx = Math.sin(a.f), dz = Math.cos(a.f);
    if (a.st === 'juggle' && !a.act) { const b = juggleBall(this.clock, a), s = a.scale; return out.set(a.x + s * (dz * b.x + dx * b.z), s * b.y + a.base, a.z + s * (-dx * b.x + dz * b.z)); }
    if (a.act?.ballAt && a.act.ballAt(a, out)) return out;
    if (a.st === 'dribble' && !a.act) { const k = a.mv, p = frac(a.phase * 2 + 0.12), r = cl(a.speed / 7); d = lerp(0.42, 0.5 + (0.1 + 0.42 * r) * 3.2 * p * (1 - p) * (1.35 - 0.7 * p), k); sd = lerp(-0.1, (frac(a.phase + 0.06) < 0.5 ? 1 : -1) * 0.05 * Math.sin(p * Math.PI), k); if (a.speed > 0.6) { const q = cl(a.speed / 2); dx = lerp(dx, a.vx / a.speed, q); dz = lerp(dz, a.vz / a.speed, q); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } }
    else if (a.act?.name === 'volley') { const m = a.act.m, v = a.scale; return out.set(a.x + (dx * 0.66 - dz * 0.86 * m) * v, 0.74 * v, a.z + (dz * 0.66 + dx * 0.86 * m) * v); } else if (a.act?.sup) { d = 0.47; sd = -0.17 * a.act.m; } d *= a.scale; sd *= a.scale; return out.set(a.x + dx * d + dz * sd, this.ballRadius, a.z + dz * d - dx * sd);
  }
  headPoint(i, out) { return this.ok(i) ? this.point(this.a[i], 4, 0, 0.185, 0.09, out) : (out || new THREE.Vector3()).set(0, 0, 0); }
  handPoint(i, out = new THREE.Vector3()) { if (!this.ok(i)) return out.set(0, 0, 0); const a = this.a[i]; if (a.act?.ballAt?.(a, out)) return out; this.point(a, 7, 0, -0.08, 0.03, out); const x = out.x, y = out.y, z = out.z; if (a.act?.name === 'roll-out' && a.act.t > 0.2) return this.point(a, a.act.m > 0 ? 10 : 7, 0, -0.1, 0.06, out); this.point(a, 10, 0, -0.08, 0.03, out); out.set((x + out.x) / 2, (y + out.y) / 2, (z + out.z) / 2); if (a.holding || a.act?.holdAt) { this.point(a, 2, 0, 0, 0, HOLD); const x = out.x - HOLD.x, y = out.y - HOLD.y, z = out.z - HOLD.z, l = Math.hypot(x, y, z) || 1, d = l / a.scale, k = lerp(0.31 - d, 0, sm((d - 0.47) / 0.13)) * a.scale / l; out.x += x * k; out.y = Math.max(this.ballRadius, out.y + y * k); out.z += z * k; } return out; }

  // ---- Laço ----
  update(dt) {
    if (this.dead) return; dt = cl(dt || 0, 0, 0.5); this.clock += dt; this.dtl = dt; const beat = this.clock * this.bpm / 60, B = this.boneData; let n = 0, nd = 0; for (const q of this.sets) if (q) q.n = 0; const ia = this.art.list, id = this.geos.decal.attributes.aActor, me = this.blob.instanceMatrix.array;
    for (const a of this.a) {
      if (!a.active) continue; a.beat = beat; const N = Math.max(1, Math.ceil(dt / 0.034)), h = dt / N; for (let k = 0; k < N; k++) this.step(a, h); this.pose(a); this.write(a, B); this.art.tick(a, dt);
      ia[n] = a.i; const lie = cl(Math.abs(a.R[2][1]) + Math.abs(a.R[2][7])), up = cl(1 - (a.T[0][1] - 0.95) * 1.1, 0.25), w = lerp(0.8, 1.7, lie * lie) * a.scale * (0.6 + 0.4 * up), c = Math.cos(a.f), s = Math.sin(a.f), bx = (a.T[0][0] + a.T[2][0]) / 2, bz = (a.T[0][2] + a.T[2][2]) / 2; me.set([w, 0, 0, 0, 0, 1, 0, 0, 0, 0, w, 0, a.x + a.scale * (c * bx + s * bz), 0.028 + a.base, a.z + a.scale * (c * bz - s * bx), 1], n * 16); n++;
      if (a.pset >= 0) { const q = this.sets[a.pset]; q.g.attributes.aActor.array[q.n++] = a.i; } if (a.pex & ~16) { const q = this.sets[3]; q.g.attributes.aActor.array[q.n++] = a.i; } if (a.pn === 'board') id.array[nd++] = a.i;
    }
    this.art.n = this.blob.count = n; for (const q of this.sets) if (q) { q.g.instanceCount = q.h.instanceCount = q.n; q.mesh.visible = q.sh.visible = q.n > 0; q.g.attributes.aActor.needsUpdate = true; } this.geos.decal.instanceCount = nd; this.blob.visible = n > 0; this.decal.visible = nd > 0;
    id.needsUpdate = this.blob.instanceMatrix.needsUpdate = this.tBone.needsUpdate = true;
  }
  /** Onde o pé descansa quando o ator está parado. */
  home(a, s) { const w = STANCES[a.st].width ?? 0.115, q = ((s ? -1 : 1) * w + a.nud[s][0]) * a.scale, z = ((s ? 0.02 : 0.09) + a.nud[s][1]) * a.scale, c = Math.cos(a.f), n = Math.sin(a.f); return [a.x + c * q + n * z, a.z - n * q + c * z]; }

  /** Física do deslocamento e colocação dos pés. */
  step(a, dt) {
    const s = a.scale, A = a.act, g = a.goal; let tx = 0, tz = 0, face = null, k = 1, cap = 1e9;
    if (a.sw < 1) a.sw = Math.min(1, a.sw + dt / a.swT); { const S = STANCES[a.st], b = a.baseT ?? a.so.base ?? S.base ?? 0; a.base += (b - a.base) * (Math.abs(b - a.base) < 0.002 ? 1 : Math.min(1, dt * 9)); a.belt = S.belt && a.speed < 0.2 ? (a.so.speed ?? S.belt) * sm(a.sw) : 0; } if (a.old) { a.old.t += dt * a.old.rate; a.old.fade -= dt / 0.14; if (a.old.fade <= 0) a.old = null; }
    if (A) { const e = sm(A.t / 0.2) * (1 - sm((A.t - A.dur + 0.3) / 0.3)); if (A.still || A.root) k = 1 - e; if (A.maxv !== undefined) cap = lerp(12, A.maxv, e); }
    if (STANCES[a.st].full) k = 0;
    if (g) {
      const dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz), r = Math.max(0, d - g.stop); if (r < 0.04 && a.speed < 0.35) { if (!g.face) a.goal = null; } else { let v = Math.min(g.speed, Math.sqrt(2 * 7 * r), r * 6); if (a.speed > 1.2 && d > 1e-3) { const c = (dx * a.vx + dz * a.vz) / (d * a.speed), sn = Math.sqrt(Math.max(0, 1 - c * c)); v = c > 0 ? Math.min(v, Math.max(1.6, Math.sqrt(13 * d / (2 * sn + 0.02)))) : Math.min(v, 1.6 + (1 + c) * 2.4); } if (d > 1e-3) { tx = dx / d * v; tz = dz / d * v; } }
      if (g.face) face = Math.atan2(g.face.x - a.x, g.face.z - a.z);
    }
    tx *= k; tz *= k; const tv = Math.hypot(tx, tz); if (tv > cap) { tx *= cap / tv; tz *= cap / tv; }
    // Aceleração limitada: arranca, freia e faz curva em ritmos diferentes.
    let ex = tx - a.vx, ez = tz - a.vz; const v0 = a.speed; let ux = Math.sin(a.f), uz = Math.cos(a.f); if (v0 > 0.4) { ux = a.vx / v0; uz = a.vz / v0; } else if (tv > 0.01) { ux = tx / tv; uz = tz / tv; }
    const al = ex * ux + ez * uz, la = -ex * uz + ez * ux, turn = tv > 0.3 && !face ? cl(0.4 + 0.6 * Math.cos(wrap(Math.atan2(tx, tz) - a.f)), 0.3) : 1, up = lerp(8, 3, cl(v0 / 8)) * turn, am = (al > 0 ? up : k < 1 || cap < 12 ? 13 : 10) * dt, lm = 13 * dt; const ac = cl(al, -am, am), lc = cl(la, -lm, lm); ex = ux * ac - uz * lc; ez = uz * ac + ux * lc;
    a.vx += ex; a.vz += ez; if (tv < 0.01 && Math.hypot(a.vx, a.vz) < 0.03) a.vx = a.vz = 0; a.x += a.vx * dt; a.z += a.vz * dt; const v = a.speed = Math.hypot(a.vx, a.vz), q = Math.min(1, dt * 9); if (dt > 0) { a.ax += (ex / dt - a.ax) * q; a.az += (ez / dt - a.az) * q; const cf = Math.cos(a.f), sf = Math.sin(a.f), fa = a.ax * sf + a.az * cf, fl = a.ax * cf - a.az * sf; a.va += ((fa - a.sa) * 130 - a.va * 12.5) * dt; a.sa += a.va * dt; a.vl += ((fl - a.sl) * 130 - a.vl * 13.5) * dt; a.sl += a.vl * dt; a.gs = a.belt > 0.05 ? a.belt : v; }
    // Rumo do corpo.
    let want = a.f; if (face !== null) want = face; else if (v > 0.5 || tv > 0.4) want = v > 1.2 ? Math.atan2(a.vx, a.vz) : Math.atan2(tx || a.vx, tz || a.vz); else if (a.look) { const w = Math.atan2(a.look.x - a.x, a.look.z - a.z), df = wrap(w - a.f); if (Math.abs(df) > 0.85 || a.lk) { want = w; a.lk = Math.abs(df) > 0.12; } }
    if (A) { if (A.name === 'dive') want = A.f0; else if (A.o.toward && A.t < A.contact) want = Math.atan2(A.o.toward.x - a.x, A.o.toward.z - a.z); else if (A.root || (A.sup && A.t < A.hold)) want = a.f; } else if (STANCES[a.st].full) want = a.f;
    const df = wrap(want - a.f), lim = A?.o.toward && A.t < A.contact ? 16 : v > 4 ? 7.5 : 9.5; a.fv += (cl(df * 11, -lim, lim) - a.fv) * Math.min(1, dt * 18); a.f += Math.abs(df) < Math.abs(a.fv * dt) ? df : a.fv * dt;
    // Tempo do gesto e deslocamento próprio (mergulho, carrinho).
    if (A) {
      A.t += dt * A.rate; if (A.morph) this.morph(a, A); if (A.meet) this.meet(a, A, dt); if (A.root) { let i = 0; const R = A.root; while (i < R.length - 2 && R[i + 1][0] < A.t) i++; const u = cl((A.t - R[i][0]) / (R[i + 1][0] - R[i][0])), rx = lerp(R[i][1], R[i + 1][1], u), rz = lerp(R[i][2], R[i + 1][2], u), dx = -(rx - A.r0[0]) * A.m, dz = rz - A.r0[1], c = Math.cos(A.f0), n = Math.sin(A.f0); A.r0[0] = rx; A.r0[1] = rz; a.x += c * dx + n * dz; a.z += -n * dx + c * dz; }
      if (A.holdAt && A.t >= A.holdAt) a.holding = true; if (A.release && A.t >= A.release) a.holding = false;
      if (A.prop && !(A.prop[0] === 'linesflag' && (a.prop === 'linesflag' || a.prop === 'flag'))) { const on = A.t >= A.prop[2] && A.t < Math.min(A.prop[3], A.dur - 0.05); if (on !== !!a.tmpProp) { a.tmpProp = on ? [A.prop[0], A.prop[1]] : null; this.applyProp(a); } }
      if (A.t >= A.dur) { a.act = null; a.old = null; if (a.tmpProp) { a.tmpProp = null; this.applyProp(a); } if (A.next) { a.lying = true; a.side = A.m; this.start(a, A.next, {}, A.m).rate = A.rate; a.act.keep = 1; } else if (A.name === 'fall') { a.lying = true; a.side = A.m; a.sw = 1; } }
    }
    a.holdW += ((a.holding ? 1 : 0) - a.holdW) * Math.min(1, dt * 10);
    this.feet(a, dt);
  }
  feet(a, dt) {
    const s = a.scale, A = a.act, S = STANCES[a.st], belt = a.gs !== a.speed ? a.gs : 0, v = a.gs, vm = v / s, F = a.foot, P = a.P, kick = A?.sup && A.t < A.hold; a.mv += (cl(vm / 0.7) - a.mv) * Math.min(1, dt * 10); a.run += (sm((vm - 1.7) / 1.5) - a.run) * Math.min(1, dt * 8);
    // Perna livre no gesto: o pé acompanha o corpo e replanta onde estiver.
    for (let i = 0; i < 2; i++) if (P[i ? C.ikR : C.ikL] < 0.04) { const q = F[i], b = i ? 16 : 13; tf(V0, a.R[b], a.T[b], 0, -0.085, 0.11); const c = Math.cos(a.f), n = Math.sin(a.f); q.x = a.x + s * (c * V0[0] + n * V0[2]); q.z = a.z + s * (-n * V0[0] + c * V0[2]); q.y = 0; q.p = 0; q.yaw = a.f; q.plant = true; q.free = true; q.idle = false; } else F[i].free = false;
    if (S.crutch || a.pn === 'crutches') this.tips(a, dt);
    if (kick) { // pé de apoio dá o passo até o lado da bola
      const q = F[A.s], T = A.contact * 0.72, u = cl(A.t / T); if (A.stp && u < 1) { const rest = Math.max(0, A.contact - A.t) / A.rate, sd = (A.s ? -1 : 1) * 0.145 * s, c = Math.cos(a.f), n = Math.sin(a.f), fw = (A.plantZ ?? 0.4) * s, X = a.x + a.vx * rest * 0.86 + c * sd + n * fw, Z = a.z + a.vz * rest * 0.86 - n * sd + c * fw, e = sm(u); q.x = lerp(A.sx, X, e); q.z = lerp(A.sz, Z, e); q.y = lerp(A.sy, 0, u) + Math.sin(u * Math.PI) * 0.09; q.p = lerp(A.sp, 0, u) + Math.sin(u * Math.PI) * 14 - 10 * sm((u - 0.6) / 0.3) * (1 - sm((u - 0.9) / 0.1)); q.yaw = A.sw + wrap(a.f - A.sw) * e; q.plant = false; } else { q.plant = true; q.y = 0; q.p = 0; }
      const du = tab(DU, vm); a.phase = frac(du * 0.85 - (A.s ? 0.5 : 0)); a.gait = v > 0.3; const o = F[1 - A.s]; if (!o.free) { o.plant = true; } return;
    }
    const moving = v > 0.28, off = S.limp || S.crutch ? 0.57 : 0.5; if (moving) {
      const cf = Math.cos(a.f), sf = Math.sin(a.f), mx = belt ? sf : a.vx / v, mz = belt ? cf : a.vz / v, c = mx * sf + mz * cf, dir = c >= 0 ? lerp(0.5, 1, c * c) : lerp(0.5, 0.72, c * c), stride = tab(ST, vm) * a.kS * dir * (S.stride || 1) * s, duty0 = Math.min(0.72, tab(DU, vm) + (1 - dir) * 0.12), lift = tab(LF, vm) * lerp(0.45, 1, dir), sideK = 1 - Math.abs(c);
      if (!a.gait) { a.gait = true; const back = (q) => (q.x - a.x) * mx + (q.z - a.z) * mz, l = back(F[0]) < back(F[1]) ? 0 : 1; a.phase = frac(duty0 - (l ? off : 0)); F.forEach((q, i) => { if (!q.plant) { q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.s = Math.max(duty0, frac(a.phase + (i ? off : 0))); } }); }
      const adv = v * dt / stride; a.phase = frac(a.phase + Math.min(0.3, adv)); const hw = lerp(lerp(0.1, 0.05, a.run), 0.17, sideK) * s;
      for (let i = 0; i < 2; i++) {
        const q = F[i], p = frac(a.phase + (i ? off : 0)), duty = S.limp ? duty0 * (i ? 0.8 : 1.12) : S.crutch && !i ? Math.min(0.8, duty0 * 1.1) : duty0; if (q.free) continue; q.idle = false; if (belt && q.plant) { q.x -= mx * v * dt; q.z -= mz * v * dt; }
        if (S.crutch && i) { const h = Math.cos(PI2 * (p - duty * 0.5)) , X = a.x - cf * 0.1 * s + sf * (0.02 - 0.16 * Math.sin(PI2 * (p - duty * 0.5))) * s, Z = a.z + sf * 0.1 * s + cf * (0.02 - 0.16 * Math.sin(PI2 * (p - duty * 0.5))) * s, k = Math.min(1, dt * 14); q.x += (X - q.x) * k + a.vx * dt * (1 - k); q.z += (Z - q.z) * k + a.vz * dt * (1 - k); q.y += (0.15 + 0.02 * h - q.y) * k; q.p += (24 - q.p) * k; q.yaw += wrap(a.f - q.yaw) * k; q.plant = false; continue; }
        if (p < duty) { if (!q.plant) { q.plant = true; q.y = 0; } q.s = p / duty; const e = cl((q.s - 0.5) / 0.5); q.p = q.s < 0.2 ? Math.min(0, q.p * 0.6) : e * e * lerp(34, 52, a.run) * Math.max(0.25, c) * (S.limp && i ? 0.35 : 1); }
        else {
          if (q.plant) { q.plant = false; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.s = p; } const u = cl((p - q.s) / (1 - q.s + 1e-4)), rest = (belt ? 0 : (1 - p) * stride) + duty * stride * lerp(0.46, 0.4, a.run) * (S.limp ? (i ? 0.75 : 1) : 1), sd = (i ? -1 : 1) * hw, X = a.x + mx * rest + cf * sd + sf * 0.05 * s, Z = a.z + mz * rest - sf * sd + cf * 0.05 * s, e = sm(u);
          q.x = lerp(q.x0, X, e); q.z = lerp(q.z0, Z, e); const b = Math.sin(Math.PI * Math.pow(u, 0.74)); q.y = lift * (0.45 * b * b + 0.55 * b) * (S.limp && i ? 0.6 : 1); const kickUp = Math.sin(Math.PI * Math.pow(u, 0.6)); q.p = c > 0 ? lerp(q.p0, -14 * (1 - a.run) - 2, sm(u * 1.15)) + kickUp * lerp(4, 46, a.run) * c : lerp(q.p0, 16, u); q.yaw = q.w0 + wrap(a.f - q.w0) * e;
        }
      }
    } else if (S.feet) { // a pose manda nos pés
      a.gait = false; const k = a.sw >= 1 ? 1 : Math.max(1 - Math.exp(-dt * 10), Math.pow(sm(a.sw), 3)), c = Math.cos(a.f), n = Math.sin(a.f); for (let i = 0; i < 2; i++) { const q = F[i]; if (q.free) continue; const h = S.feet(i, this.clock, a, a.so), X = a.x + s * (c * h[0] + n * h[2]), Z = a.z + s * (-n * h[0] + c * h[2]); q.x += (X - q.x) * k; q.z += (Z - q.z) * k; q.y += (h[1] - q.y) * k + (a.sw < 1 && k < 0.5 ? 0.12 * dt * (i ? 1 : 0.2) : 0); q.p += (h[3] - q.p) * k; q.yaw += wrap(a.f + h[4] - q.yaw) * k; q.plant = S.plant ?? h[1] < 0.004; q.idle = false; if (q.y < 0) q.y = 0; }
    } else if (S.crutch) { a.gait = false; const k = Math.min(1, dt * 8); for (let i = 0; i < 2; i++) { const q = F[i], h = this.home(a, i); q.x += (h[0] - q.x) * k * (i ? 1 : 0.6); q.z += (h[1] - q.z) * k * (i ? 1 : 0.6); q.y += ((i ? 0.13 : 0) - q.y) * k; q.p += ((i ? 20 : 0) - q.p) * k; q.yaw += wrap(a.f - q.yaw) * k; q.plant = !i; }
    } else {
      a.gait = false; a.nt -= dt; let nudge = -1; if (a.nt <= 0) { a.nt = 3.5 + 6 * Math.abs(Math.sin(this.clock * 3.7 + a.ph)); if (!A && a.sw >= 1 && a.soft === 1 && a.st !== 'lineup' && a.st !== 'wall') { nudge = Math.sin(this.clock * 9.1 + a.ph) > 0 ? 1 : 0; a.nud[nudge] = [0.035 * Math.sin(this.clock * 5.3 + a.i), 0.07 * Math.sin(this.clock * 7.9 + a.i * 2)]; } } // ajeita um pé de vez em quando
      for (let i = 0; i < 2; i++) { const q = F[i], o = F[1 - i]; if (q.free) continue; const h = this.home(a, i), yaw = a.f + (i ? -1 : 1) * 0.16; if (q.plant) { q.p += (0 - q.p) * Math.min(1, dt * 12); const d = Math.hypot(h[0] - q.x, h[1] - q.z); if (o.plant && !o.free && (d > 0.17 * s || Math.abs(wrap(yaw - q.yaw)) > 0.6 || (nudge === i && d > 0.03) || (d > 0.05 * s && S.width && a.sw < 1))) { q.plant = false; q.idle = true; q.u = 0; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.y0 = q.y; } }
        else { if (!q.idle) { q.idle = true; q.u = 0; q.x0 = q.x; q.z0 = q.z; q.w0 = q.yaw; q.p0 = q.p; q.y0 = q.y; } q.u = Math.min(1, q.u + dt / (Math.abs(a.fv) > 2 ? 0.17 : 0.28)); const e = sm(q.u); q.x = lerp(q.x0, h[0], e); q.z = lerp(q.z0, h[1], e); q.yaw = q.w0 + wrap(yaw - q.w0) * e; q.y = lerp(q.y0 || 0, 0, e) + Math.sin(q.u * Math.PI) * 0.055; q.p = lerp(q.p0, 0, e) + Math.sin(q.u * Math.PI) * 16; if (q.u >= 1) { q.plant = true; q.idle = false; q.y = 0; } } }
    }
  }
  /** Pontas das muletas: plantam e avançam junto com a perna machucada. */
  tips(a, dt) {
    const s = a.scale, c = Math.cos(a.f), n = Math.sin(a.f), v = a.speed; for (let j = 0; j < 2; j++) {
      const q = a.cr[j], sd = (j ? -1 : 1) * 0.34 * s, X0 = a.x + c * sd + n * 0.24 * s, Z0 = a.z - n * sd + c * 0.24 * s; if (Math.hypot(q.x - a.x, q.z - a.z) > 1.4 * s) { q.x = X0; q.z = Z0; q.y = 0; q.plant = true; }
      if (v > 0.28) { const stride = tab(ST, v / s) * a.kS * (STANCES[a.st].stride || 1) * s, p = frac(a.phase + 0.57), du = 0.6; if (p < du) { q.plant = true; q.y = 0; } else { if (q.plant) { q.plant = false; q.x0 = q.x; q.z0 = q.z; q.s = p; } const u = cl((p - q.s) / (1 - q.s + 1e-4)), e = sm(u), r = (1 - p) * stride + 0.3 * stride; q.x = lerp(q.x0, X0 + a.vx / v * r, e); q.z = lerp(q.z0, Z0 + a.vz / v * r, e); q.y = 0.07 * Math.sin(u * Math.PI); } }
      else { const k = Math.min(1, dt * 7); q.x += (X0 - q.x) * k; q.z += (Z0 - q.z) * k; q.y += (0 - q.y) * k; q.plant = true; }
    }
  }
  /** Sentar, levantar e deitar: a pose de destino vai chegando enquanto o gesto acontece. */
  morph(a, A) {
    const [t0, t1] = A.morph, o = A.o, go = (n, d) => { const w = { ...o, fade: d }; delete w.toward; this.setStance(a.i, n, w); }; if (A.mid && A.ph === undefined && A.t > 0.1) { A.ph = 1; go(A.mid, A.midAt - 0.1); } if (!A.mid || A.ph === 1) if (A.t >= t0 && A.ph !== 2) { A.ph = 2; go(A.then, t1 - t0); }
  }
  /** Gesto a dois (`with`): o par entra junto e os dois se acertam no espaço. */
  pair(a, A, name, o) {
    const j = o.with, b = this.a[j]; if (!this.ok(j) || b === a || !b.active || !['hug', 'high-five'].includes(name)) return; if (Math.hypot(b.x - a.x, b.z - a.z) > 3.5) return; const oo = { ...o, with: undefined, toward: undefined }; A.o = { ...o, toward: undefined }; const B = this.start(b, name, oo, 1); B.rate = A.rate; const f = Math.atan2(b.x - a.x, b.z - a.z); A.meet = { b, f }; B.meet = { b: a, f: f + Math.PI }; A.mate = b; B.mate = a; a.goal = b.goal = null;
  }
  meet(a, A, dt) {
    const m = A.meet, b = m.b; if (A.t > A.dur - 0.3 || !b.act || b.act.name !== A.name) return; const hug = A.name === 'hug', s = (a.scale + b.scale) / 2, d = (hug ? 0.35 : 0.8) * s, l = (hug ? 0.07 : 0.03) * s, sn = Math.sin(m.f), cs = Math.cos(m.f), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, X = cx - sn * d / 2 + cs * l, Z = cz - cs * d / 2 - sn * l, k = 1 - Math.exp(-dt * 9 * sm(A.t / 0.15)); a.x += (X - a.x) * k; a.z += (Z - a.z) * k; a.f += wrap(m.f - a.f) * Math.min(1, dt * 12);
  }

  /** Monta os canais (locomoção + olhar + pose-base + gesto) e resolve o esqueleto. */
  pose(a) {
    const P = a.P, t = this.clock, s = a.scale, r = a.run, mv = a.mv, vm = a.gs / s, rs = cl((vm - 2) / 6), c1 = Math.cos(PI2 * a.phase) * mv * (a.gait ? 1 : 0.5), cf = Math.cos(a.f), sf = Math.sin(a.f), af = a.sa, al = a.sl, idle = 1 - mv, back = a.speed > 0.5 ? cl(-(a.vx * sf + a.vz * cf) / a.speed) : 0; P.fill(0);
    const du = tab(DU, vm), bob = Math.cos(2 * PI2 * (a.phase - du / 2)), sw = lerp(20, 50, rs) * a.kA * (1 - 0.45 * back), lf = cl(af * 2.3, -15, 17), ll = cl(al * 2.3, -20, 20);
    const shift = cl(1.7 * Math.sin(t * 0.42 + a.ph) + 0.5 * Math.sin(t * 0.97 + a.i), -1, 1); P[C.ikL] = P[C.ikR] = 1; P[C.py] = -0.012 - idle * 0.006 * Math.abs(shift) - 0.035 * r + mv * bob * lerp(0.013, -0.034, r) - idle * 0.004; P[C.pz] = cl(af * 0.011, -0.09, 0.1); P[C.px] = al * 0.007 + idle * 0.04 * shift + mv * (1 - r) * 0.02 * Math.sin(PI2 * (a.phase + 0.08));
    // No pique, o braço contrário sobe antes de o pé pousar. O cotovelo dobra logo depois
    // do ombro e abre na volta. A cabeça compensa o giro, sem mexer no apoio do quadril.
    const drive = a.player ? rs * r * (1 - back) * a.soft : 0, swing = drive ? Math.cos(PI2 * a.phase + 0.65 * drive) * mv * (a.gait ? 1 : 0.5) : c1, pump = cl(sw * swing, -54, 54);
    P[C.rp] = rs * 6 + r * 2 + lf * 0.55 + back * 6; P[C.rr] = -ll * 0.75 - idle * 2.2 * shift; P[C.ry] = -(6 + 5 * r) * c1;
    P[C.sp] = 3 + a.kP * 0.5 + rs * 7 + r * 3 + lf * 0.5 + back * 8 + idle * 1.1 * Math.sin(t * 1.8 + a.ph) + (4 + 2 * bob) * drive;
    P[C.sr] = -ll * 0.2 + idle * 3.2 * shift - 4 * drive * swing; P[C.sy] = (13 + 12 * r) * c1;
    P[C.hp] = -(P[C.sp] + P[C.rp]) * (0.72 + 0.16 * drive) + 2; P[C.hy] = -(P[C.sy] + P[C.ry]); P[C.hr] = -(P[C.rr] + P[C.sr]) * 0.75;
    const e0 = lerp(14, lerp(68, 94, cl(rs * 2.2)), r), n1 = Math.sin(t * 1.9 + a.ph) * Math.sin(t * 0.7 + a.i), c2 = Math.cos(PI2 * a.phase - 0.5 + 0.74 * drive) * mv;
    const shoulder = -4 - 6 * r + drive * (14 + 8 * swing * swing), wrist = 12 * Math.sin(PI2 * a.phase - 0.9 + 0.65 * drive) * mv;
    P[C.Rs] = shoulder + pump; P[C.Ls] = shoulder - pump;
    P[C.Re] = e0 + lerp(12, 22, r) * c2 + 6 * mv + 5 * n1 * r; P[C.Le] = e0 - lerp(12, 22, r) * c2 + 6 * mv - 4 * n1 * r;
    P[C.Lo] = 8 + a.kO + 5 * r + back * 12 + 5 * r * swing + 2 * n1; P[C.Ro] = 7 + a.kO * 0.8 + 5 * r + back * 12 - 5 * r * swing - 2 * n1;
    P[C.Lw] = -(14 - 10 * swing) * r - 6; P[C.Rw] = -(14 + 10 * swing) * r - 6; P[C.Lq] = 10 + wrist; P[C.Rq] = 10 - wrist; P[C.LP] = P[C.RP] = 0.2;
    // Braço de fora equilibra a freada. O de dentro recolhe na troca de direção.
    if (a.player && !a.act && a.holdW < .01 && mv > .1) {
      const curve = ll * mv * a.soft, stop = Math.max(0, -lf) * mv * a.soft;
      P[C.Lo] += Math.max(0, -curve) * 1.4 + stop; P[C.Ro] += Math.max(0, curve) * 1.4 + stop;
      P[C.Le] += Math.max(0, curve) * .8; P[C.Re] += Math.max(0, -curve) * .8;
      P[C.Lq] += curve - stop; P[C.Rq] -= curve + stop;
    }
    // Olhar
    let lw = 0; if (a.look) { const d = wrap(Math.atan2(a.look.x - a.x, a.look.z - a.z) - a.f); lw = Math.abs(d) < 2.3 ? cl(d, -1.65, 1.65) / D : 0; } const kl = 1 - Math.exp(-(this.dtl || 0.02) * 9); a.lx += (lw - a.lx) * kl; P[C.sy] += a.lx * 0.26; P[C.hy] += a.lx * 0.66;
    if (idle > 0.05 && !a.look) { const q = t * 0.31 + a.ph * 3, i = Math.floor(q), h = (n) => { const v = Math.sin(n * 91.7 + a.i * 17.3) * 43758.5453; return v - Math.floor(v) - 0.5; }, u = sm((q - i) * 3.2); P[C.hy] += idle * 40 * lerp(h(i), h(i + 1), u); P[C.hp] += idle * 12 * lerp(h(i + 50), h(i + 51), u); } // olha em volta
    this.stances(a); if (a.holdW > 0.01) { const w = a.holdW, S = (k, v) => { P[C[k]] = lerp(P[C[k]], v, w); }; S('LX', 0.03); S('LY', -0.13); S('LZ', 0.41); S('LI', 1); S('LP', 0.3); S('RX', -0.06); S('RY', 0.16); S('RZ', 0.42); S('RI', 1); S('RP', 0.45); }
    a.jumpY = 0; a.bw = 0; a.actW = 0; if (a.old) this.layer(a, a.old, sm(a.old.fade)); if (a.act) this.layer(a, a.act, 1); this.follow(a);
    if (a.keeper && a.act) openGloves(a, a.act);
    this.solve(a);
  }
  /** Pose-base atual, em transição com a anterior: cada canal vai direto de uma à outra. */
  stances(a) {
    const P = a.P, S1 = STANCES[a.st], S0 = a.sw < 1 ? STANCES[a.st0] : null, w = sm(a.sw), t = this.clock; if (!S1.fn && !S0?.fn) return; const run = (S, V, M, o) => { M.fill(0); if (S?.fn) S.fn((k, v) => { const c = C[k]; V[c] = v; M[c] = 1; }, t, a, o); }; if (S0) run(S0, a.S0, a.M0, a.so0); else a.M0.fill(0); run(S1, a.S1, a.M1, a.so);
    for (let c = 0; c < NC; c++) { const p = a.M0[c], q = a.M1[c]; if (p && q) P[c] = lerp(a.S0[c], a.S1[c], w); else if (q) P[c] = lerp(P[c], a.S1[c], w); else if (p) P[c] = lerp(a.S0[c], P[c], w); }
  }
  layer(a, A, w) {
    const P = a.P, t = A.t, e = w * (A.keep ? 1 : sm(t / A.in)) * sm((A.dur - t) / A.out); if (e <= 0) return; const late = A.late || 0; for (const q of A.tr) P[q.c] += (sample(q, late && q.c >= C.Rs ? Math.max(0, t - late * A.m) : t) - P[q.c]) * e; if (A.add) for (const [c, v, t0, t1] of A.add) P[C[c]] += v * Math.pow(Math.sin(cl((t - t0) / (t1 - t0)) * Math.PI), 1.3) * w; if (A.arms ??= !!A.proc || A.tr.some((q) => q.c >= C.Ls)) a.actW = Math.max(a.actW, e); if (A.proc) A.proc((k, v) => { const c = C[k]; P[c] += (v - P[c]) * e; }, t, 1);
    if (a.player) gestureDetail(a, A, e);
    if (A.jump) { const [t0, t1, h] = A.jump, u = (t - t0) / (t1 - t0); if (u > 0 && u < 1) a.jumpY = Math.max(a.jumpY, 4 * h * u * (1 - u) * w); } if (A.board) a.bw = sm(t / 0.6) * sm((A.dur - t) / 0.5) * w;
  }

  /** Movimento secundário: antebraço, punho e cabeça chegam um tico depois do corpo. */
  follow(a) {
    const P = a.P, dt = this.dtl || 0.016, L = [C.Le, C.Re, C.Lq, C.Rq, C.hp, C.hr, C.Lo, C.Ro], R = [26, 26, 15, 15, 20, 14, 28, 28]; if (!a.lag || dt > 0.12) { a.lag = L.map((c) => P[c]); return; } for (let i = 0; i < L.length; i++) { const l = a.lag, k = 1 - Math.exp(-dt * R[i]); l[i] += (P[L[i]] - l[i]) * k; P[L[i]] = l[i]; }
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
      const g = P[C.gnd], up = a.up = g * -lo + (1 - g) * Math.max(0, -lo); for (let b = 0; b < 17; b++) T[b][1] += up; }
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
    const { P, R, T } = a, sg = i ? -1 : 1, b = i ? 8 : 5, h = i ? C.Rs : C.Ls, ov = a.hand && a.hand[i], wo = ov ? cl(ov.w) : 0, wc = cl(P[h + 8]), w = 1 - (1 - wo) * (1 - wc), hi = cl((Math.max(P[h], P[h + 1]) - 70) / 100), ky = P[h + 6];
    let up = hi * 0.055; if (w > 0) up = lerp(up, wo > wc ? cl((ov.y - T[2][1] - 0.2) / 0.4) * 0.05 : cl((ky - 0.2) / 0.4) * 0.05, w); tf(T[b], R[2], T[2], (0.195 - up * 0.35) * sg, 0.21 + up, -0.005);
    if (w < 0.999) { eulLimb(T0, -P[h] * D, sg * P[h + 1] * D, sg * P[h + 2] * D); mul(R[b], R[2], T0); tf(T[b + 1], R[b], T[b], 0, -A1, 0); eul(T0, 0, 0, -P[h + 3] * D); mul(R[b + 1], R[b], T0); tf(T[b + 2], R[b + 1], T[b + 1], 0, -A2, 0); }
    if (w > 0.001) {
      // Alvo final: mão livre, depois o alvo da pose, depois o do adereço ou aparelho.
      const o = T[b], m = R[2], r = R[b], q = T[b + 2]; let x = 0, y = 0, z = 0, X = 0, Y = 0, Z = 0, any = false; if (w < 0.999) { x = q[0]; y = q[1]; z = q[2]; X = r[0]; Y = r[3]; Z = r[6]; any = true; }
      const mixIn = (tx, ty, tz, lp, k) => { if (k <= 0) return; if (!any) k = 1; const dx = tx - o[0], dy = ty - o[1], dz = tz - o[2], fw = lp > 1, ex = (fw ? 0.75 : 0.62) * sg, ey = fw ? -0.45 : -0.75 + 1.3 * lp, ez = fw ? -0.42 + 1.1 * (lp - 1) : -0.42, qx = -(m[0] * ex + m[1] * ey + m[2] * ez), qy = -(m[3] * ex + m[4] * ey + m[5] * ez), qz = -(m[6] * ex + m[7] * ey + m[8] * ez); let U = qy * dz - qz * dy, V = qz * dx - qx * dz, W = qx * dy - qy * dx; const l = Math.hypot(U, V, W) || 1; U /= l; V /= l; W /= l; x = lerp(x, tx, k); y = lerp(y, ty, k); z = lerp(z, tz, k); X = lerp(X, U, k); Y = lerp(Y, V, k); Z = lerp(Z, W, k); any = true; }; // cotovelo aponta para fora e para baixo
      if (wc > 0 && wo < 0.999) { tf(V2, R[2], T[2], P[h + 5], ky, P[h + 7]); mixIn(V2[0], V2[1], V2[2], P[h + 9], wc); } if (wo > 0) mixIn(ov.x, ov.y, ov.z, ov.p, wo); this.ik(a, b, x, y, z, X, Y, Z, A1, A2, -1);
    }
    eul(T0, 0, 0, -(P[h + 4] + 8) * D); mul(R[b + 2], R[b + 1], T0);
  }
  /** Mãos que obedecem ao adereço (mastro, tambor, placa, isopor, balde). */
  aim(a) {
    const n = a.pn, T = a.T, st = STANCES[a.st]; a.hand = null; if (propSet(PROPS[n] || 0) || n === 'none' || n === 'card' || n === 'linesflag') { this.reach(a); return; } const busy = a.act && !a.act.board ? 0 : 1, t = this.clock, L = { x: 0, y: 0, z: 0, w: busy, p: 0.2 }, R = { x: 0, y: 0, z: 0, w: busy, p: 0.2 }, H = a.hand = [L, R], set = (h, x, y, z) => { h.x = x; h.y = y; h.z = z; }, c = [T[2][0], T[2][1], T[2][2]]; a.pd = a.pd || {};
    if (n === 'flag') { const k = st.wave ? a.sw : 0, w = t * 2.5 + a.ph, rl = k * 0.62 * Math.sin(w) + 0.03 * Math.sin(t), fw = lerp(0.12, 0.24 + 0.16 * Math.cos(w), k) , b = [0.05 + 0.1 * Math.sin(w) * k, c[1] - 0.3 + 0.05 * k, 0.27], y = 0.25 * Math.sin(w * 0.5) * k; eul(a.pd.r || (a.pd.r = m3()), y, -rl, fw); a.pd.t = tf([0, 0, 0], a.pd.r, b, 0, -0.35, 0); tf(V1, a.pd.r, b, 0, 0, 0); set(L, ...V1); tf(V1, a.pd.r, b, 0, 0.42, 0); set(R, ...V1); }
    else if (n === 'surdo') { const hit = st.drum ? a.sw : 0, b = a.beat, r = a.pd.r || (a.pd.r = m3()); eul(r, -0.1, 0.12, 0.5); const C0 = a.pd.t = [T[0][0] * 0.7 + 0.05, 0.93 + (T[2][1] - 1.2) * 0.8, 0.42]; const f = frac(b), k = Math.pow(Math.abs(Math.cos(Math.PI * f)), 3), up = hit * (1 - k); tf(V1, r, C0, -0.17, 0.33 + 0.36 * up, -0.17 - 0.06 * up); set(R, ...V1); R.p = 0.35 + 0.3 * up; const f2 = frac(b + 0.5), k2 = Math.pow(Math.abs(Math.cos(Math.PI * f2)), 3); tf(V1, r, C0, 0.15, 0.27 + 0.13 * hit * (1 - k2), -0.06); set(L, ...V1); L.p = 0.4; a.pd.hit = 1 - up; }
    else if (n === 'tamborim') { const f = frac(a.beat * 2), acc = [1, 0.6, 1, 0.75, 0.6, 1, 0.7, 0.9][Math.floor(a.beat * 2) % 8], k = st.drum ? a.sw * acc * (1 - Math.pow(Math.abs(Math.cos(Math.PI * f)), 2)) : 0; set(L, 0.1, c[1] + 0.2, 0.36); set(R, -0.12 - 0.06 * k, c[1] + 0.26 + 0.17 * k, 0.24 - 0.02 * k); a.pd.hit = 1 - k; }
    else if (n === 'board') { const k = a.bw || 0, y = lerp(0.86, c[1] + 0.68, k), z = lerp(0.3, 0.16, k); a.pd.c = [0, y, z]; const r = a.pd.r || (a.pd.r = m3()); eul(r, 0, 0, lerp(-0.25, 0.1, k)); tf(V1, r, a.pd.c, 0.38, -0.27, 0); set(L, ...V1); tf(V1, r, a.pd.c, -0.38, -0.27, 0); set(R, ...V1); }
    else if (n === 'bucket') { R.w = 0; L.w = busy * 0.85; set(L, 0.3, c[1] - 0.33, 0.04 + 0.05 * Math.sin(PI2 * a.phase) * a.mv); }
    else if (n === 'cooler') { a.pd.t = [T[0][0] * 0.8, T[0][1] + 0.02, 0.33]; set(L, 0.27, T[0][1] - 0.02, 0.36); set(R, -0.27, T[0][1] - 0.02, 0.36); }
    if (a.act?.name === 'wave-on' || a.act?.name === 'whistle') L.w = 1; if (!busy) a.hand = n === 'bucket' ? [L, { w: 0 }] : n === 'cooler' || n === 'surdo' ? null : null;
  }
  /** Alvos de mão da pose, do aparelho e do gesto a dois, em metros do corpo e no referencial do ator. */
  reach(a) {
    const n = a.pn, T = a.T, R = a.R, S = STANCES[a.st], t = this.clock, w = sm(a.sw), H = [null, null], free = 1 - a.actW, cy = T[2][1], pd = a.pd || (a.pd = {}), set = (i, x, y, z, p, k) => { const q = H[i]; if (!q) H[i] = { x, y, z, p, w: k }; else { const e = k >= 1 ? 1 : k / Math.max(k, q.w + k); q.x = lerp(q.x, x, e); q.y = lerp(q.y, y, e); q.z = lerp(q.z, z, e); q.p = lerp(q.p, p, e); q.w = Math.max(q.w, k); } }, list = (L, k) => { if (L) L.forEach((h, i) => h && set(i, h[0], h[1], h[2], h[3], k * (h[4] ?? 1))); };
    // Adereço primeiro (como se segura andando), pose por cima.
    if (n === 'clipboard') { const g = a.st === 'clipboard' ? a.wr || 0 : 0, y = cy - 0.02 + 0.05 * g, r = pd.r2 || (pd.r2 = m3()); eul(r, Math.PI - 0.16, 0.05, -0.95 + 0.12 * g); pd.c = [0.05, y, 0.34 - 0.02 * g]; set(0, 0.155, y - 0.06, 0.27, 0.2, 1); const j = t * 2.1 + a.ph, lx = 0.05 - 0.09 * frac(j), ly = 0.05 - 0.03 * (Math.floor(j) % 4); tf(V1, r, pd.c, lx, ly, 0.03); const up = 0.03 * (1 - g); set(1, V1[0] - 0.055 - 0.09 * (1 - g), V1[1] + 0.045 + up + 0.006 * Math.sin(t * 19) * g, V1[2] - 0.05, 0.25, 1); }
    else if (n === 'barbell') { if (!S.hands && !['squat', 'press'].includes(a.st)) { set(0, 0.27, T[0][1] - 0.14, 0.2, 0.2, 1); set(1, -0.27, T[0][1] - 0.14, 0.2, 0.2, 1); } }
    else if (n === 'bottle') { if (!S.hands) set(1, -0.25, cy - 0.2, 0.2 + 0.03 * Math.sin(PI2 * a.phase) * a.mv, 0.1, 0.9); }
    else if (n === 'phone') { if (!S.hands) set(1, -0.06, cy - 0.02, 0.29, 0.2, 1); }
    else if (n === 'crutches') { const c = Math.cos(a.f), s = Math.sin(a.f); pd.cr = pd.cr || [{ b: [0, 0, 0], r: m3() }, { b: [0, 0, 0], r: m3() }]; for (let j = 0; j < 2; j++) { const q = a.cr[j], e = pd.cr[j], dx = (q.x - a.x) / a.scale, dz = (q.z - a.z) / a.scale; e.b[0] = c * dx - s * dz; e.b[1] = q.y; e.b[2] = s * dx + c * dz; tf(V1, R[2], T[2], (j ? -1 : 1) * 0.225, 0.13, 0.0); axisY(e.r, V1[0] - e.b[0], V1[1] - e.b[1], V1[2] - e.b[2]); tf(V1, e.r, e.b, 0, 0.8, 0); set(j, V1[0], V1[1] + 0.05, V1[2] - 0.02, 0.45, 1); } }
    else if (n === 'mower' || n === 'line-marker') { const k = n === 'mower' ? 0.005 * Math.sin(t * 38) : 0; set(0, 0.17, 1.03 + k, 0.36, 0.3, 1); set(1, -0.17, 1.03 + k, 0.36, 0.3, 1); }
    else if (n === 'box') { const y = T[0][1] + 0.12; pd.t2 = [T[0][0] * 0.8, y, 0.37]; set(0, 0.225 + pd.t2[0], y - 0.08, 0.36, 0.25, 1); set(1, -0.225 + pd.t2[0], y - 0.08, 0.36, 0.25, 1); }
    else if (n === 'sack') { pd.t2 = tf([0, 0, 0], R[2], T[2], -0.225, 0.345, -0.03); set(1, pd.t2[0] - 0.13, pd.t2[1] + 0.02, pd.t2[2] + 0.19, 0.5, 1); }
    else if (n === 'broom') { const sw = a.st === 'sweep' ? w : 0, c = a.bw2 || 0, b = pd.b || (pd.b = [0, 0, 0]); b[0] = lerp(-0.33, 0.36 * c - 0.02, sw); b[1] = lerp(0.03 * a.mv, 0.1 * (a.bh || 0), sw); b[2] = lerp(0.16, 0.74 - 0.05 * c * c, sw); const tx = lerp(-0.3, 0.13 - 0.05 * c, sw), ty = lerp(1.42, 1.3, sw), tz = lerp(0.14, 0.17, sw); axisY(pd.r3 || (pd.r3 = m3()), tx - b[0], ty - b[1], tz - b[2]); tf(V1, pd.r3, b, 0, lerp(1.0, 0.86, sw), 0); set(1, V1[0], V1[1] + 0.02, V1[2] - 0.03, 0.2, 1); if (sw > 0) { tf(V1, pd.r3, b, 0, 1.24, 0); set(0, V1[0], V1[1] + 0.02, V1[2] - 0.03, 0.45, sw); } }
    if (a.sw < 1) { const S0 = STANCES[a.st0]; if (S0.hands) list(S0.hands(t, a, a.so0), 1 - w); } if (S.hands) list(S.hands(t, a, a.so), w); for (const q of H) if (q) q.w *= free;
    const A = a.act; if (A?.meet) { const k = sm(A.t / 0.35) * sm((A.dur - A.t) / 0.45); if (A.name === 'hug') { const p = 0.02 * Math.sin(A.t * 9) * sm((A.t - 0.5) / 0.2); H[0] = { x: 0.1, y: 1.4 + p * 2, z: 0.45, p: 0.75, w: k }; H[1] = { x: -0.13, y: 1.19 - p, z: 0.45, p: 0.35, w: k }; } else { const e = sm((A.t - 0.1) / 0.22) * (1 - sm((A.t - 0.38) / 0.22)); H[1] = { x: -0.03, y: 1.72, z: 0.4 - 0.03 * sm((A.t - 0.36) / 0.1), p: 0.5, w: e }; } }
    if (A?.grip) { const g = A.grip(A.t, a); if (g) list(g, 1); }
    a.hand = H[0] || H[1] ? H : null;
  }
  /** Posição dos adereços novos, depois dos braços. */
  gear(a, n, j) {
    const { R, T } = a, pd = a.pd || (a.pd = {}), put = (b, r, t) => { R[b].set(r); T[b][0] = t[0]; T[b][1] = t[1]; T[b][2] = t[2]; };
    if (n === 'barbell' || n === 'rope') { const l = tf(V1, R[7], T[7], 0, -0.075, 0.01), r = tf(V2, R[10], T[10], 0, -0.075, 0.01); let x = l[0] - r[0], y = l[1] - r[1], z = l[2] - r[2]; const d = Math.hypot(x, y, z) || 1; x /= d; y /= d; z /= d; let u = -x * y, v = 1 - y * y, w = -z * y; const e = Math.hypot(u, v, w) || 1; u /= e; v /= e; w /= e; T1[0] = x; T1[3] = y; T1[6] = z; T1[1] = u; T1[4] = v; T1[7] = w; T1[2] = y * w - z * v; T1[5] = z * u - x * w; T1[8] = x * v - y * u; if (n === 'rope') { const on = a.st === 'jump-rope'; eul(T0, 0, 0, on ? a.rope || 0 : 0.25); mul(T2, T1, T0); if (!on) for (let k = 0; k < 9; k++) T2[k] *= k % 3 === 0 ? d / 0.62 : 0.6; T1.set(T2); } put(17, T1, [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2]); }
    else if (n === 'clipboard') put(17, pd.r2, [pd.c[0], pd.c[1] + j, pd.c[2]]);
    else if (n === 'crutches') for (let k = 0; k < 2; k++) put(17 + k, pd.cr[k].r, pd.cr[k].b);
    else if (n === 'band') { for (let k = 0; k < 2; k++) put(17 + k, R[k ? 15 : 12], tf(V1, R[k ? 16 : 13], T[k ? 16 : 13], 0, 0.05, 0)); }
    else if (n === 'mower' || n === 'line-marker') { const k = n === 'mower' ? 0.004 * Math.sin(this.clock * 43) : 0; eul(T1, 0, k, 0); put(17, T1, [0, k > 0 ? k : 0, 0.98]); }
    else if (n === 'box') { eul(T1, 0, 0, -0.05); put(17, T1, [pd.t2[0], pd.t2[1] + j, pd.t2[2]]); } else if (n === 'sack') { eul(T0, 0.1, 0, 0); mul(T1, R[2], T0); put(17, T1, [pd.t2[0], pd.t2[1] + j, pd.t2[2]]); }
    else if (n === 'broom') put(17, pd.r3, pd.b); else if (n === 'bag') { const q = Math.sin(PI2 * a.phase - 0.6) * a.mv; eul(T1, 0, 0.05, 0.22 * q); put(17, T1, tf(V1, R[7], T[7], 0, -0.085, 0)); }
  }
  props(a) {
    const n = a.pn, { R, T } = a; if (n === 'none') return; const j = P_J(a); if (propSet(PROPS[n])) { this.gear(a, n, j); return; } const put = (b, r, t) => { R[b].set(r); T[b][0] = t[0]; T[b][1] = t[1]; T[b][2] = t[2]; };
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
    for (let b = 0; b < BONES; b++) { const m = a.R[b], t = a.T[b], d = BIND[b]; let kx = 1, ky = 1, kz = 1; if (b === 7 || b === 10) kx = ky = kz = a.glove; else if (b === 4) kx = ky = kz = a.headK; else if (b === 1) { kx = a.build * (1 + (a.belly - 1) * 0.5); kz = a.belly; } else if (b === 0) { kx = 1 + (a.belly - 1) * 0.35; kz = 1 + (a.belly - 1) * 0.5; } else if (b === 2 || (b > 4 && b < 17 && b !== 13 && b !== 16)) { kx = kz = a.build; if (b === 2) kz *= 1 + (a.belly - 1) * 0.45; }
      for (let r = 0; r < 3; r++) { const y = r === 1; const e = (k) => (y ? m[3 + k] : r === 0 ? c * m[k] + n * m[6 + k] : -n * m[k] + c * m[6 + k]) * s, x0 = e(0), x1 = e(1), x2 = e(2), w = y ? t[1] * s + a.base : r === 0 ? a.x + s * (c * t[0] + n * t[2]) : a.z + s * (-n * t[0] + c * t[2]); const lx = b > 4 && b < 17 ? 1 : 0; B[o] = x0 * kx; B[o + 1] = x1 * ky; B[o + 2] = x2 * kz; B[o + 3] = w - (x0 * kx * d[0] + x1 * ky * d[1] + x2 * kz * d[2]); o += 4; } }
  }

  // ---- Replay: grava e reexibe poses ----
  capture(out) { if (this.dead) return null; const n = this.boneData.length; out = out && out.bones?.length === n ? out : { bones: new Float32Array(n), blob: new Float32Array(this.count * 16), ids: null, n: 0 }; out.bones.set(this.boneData); out.blob.set(this.blob.instanceMatrix.array.subarray(0, out.blob.length)); (out.face || (out.face = new Float32Array(this.count * 4))).set(this.art.face.subarray(0, this.count * 4)); out.n = this.art.n; out.ids = Float32Array.from(this.art.list.subarray(0, out.n)); return out; }
  /** Mostra a pose entre duas gravações (não chame update no mesmo quadro). */
  playback(p, q = p, t = 0) { if (this.dead || !p) return; const B = this.boneData, x = p.bones, y = q.bones; if (t <= 0 || p === q) B.set(x); else for (let i = 0; i < B.length; i++) B[i] = x[i] + (y[i] - x[i]) * t; const M = this.blob.instanceMatrix.array; for (let i = 0; i < p.n * 16; i++) M[i] = p.blob[i] + ((p.n === q.n ? q.blob[i] : p.blob[i]) - p.blob[i]) * t; this.art.set(p.ids, p.n); this.art.show(p, q, t); this.blob.count = p.n; this.blob.instanceMatrix.needsUpdate = this.tBone.needsUpdate = true; }
  dispose() { if (this.dead) return; this.dead = true; this.art.dispose(); for (const g of Object.values(this.geos)) g.dispose(); for (const m of Object.values(this.mats)) m.dispose(); this.blob.dispose(); this.gBlob.dispose(); this.mBlob.dispose(); this.tBlob.dispose(); this.tBone.dispose(); this.tLook.dispose(); this.tDigits.dispose(); this.brands.tex.dispose(); this.group.removeFromParent(); this.group.clear(); }
}
const HOLD = new THREE.Vector3(); // peito, de onde se mede a bola abraçada
installShow(Actors); // pés guiados, mão presa no parceiro e montar no companheiro (moves-show-rig.js)
const P_J = (a) => a.P[C.jy] + a.jumpY;
