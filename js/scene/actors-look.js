// Aparência dos atores: quem é cada um (corte, barba, chuteira, altura) e qual malha ele usa em cada quadro.
//
// TRÊS FAIXAS DE DETALHE, escolhidas a cada desenho pelo tamanho do ator no quadro (altura dele ÷ altura da tela), não pela distância: teleobjetiva também conta.
//   herói   acima de 42%, no máximo 2    close, batedor de costas (3 na qualidade alta)
//   médio   acima de 17%, no máximo 14   barreira, área, goleiro na linha
//   longe   o resto                      câmera de cima e plano da grande área: mesmo custo da malha antiga, com a mesma pintura
// Na qualidade baixa (quality.near = 0, quality.js) todo mundo usa a malha de longe.
// Quem está fora do quadro não é desenhado (só a sombra, se ela ainda puder aparecer). A troca acontece em `split`, chamado pelo próprio Three.js antes de projetar a cena.
//
// setLook aceita, além do que já aceitava: id (identificador estável do jogador: sorteia os traços), name (costas), captain (faixa), tuck (camisa para dentro), collar ('round' | 'v' | 'polo' | 'jacket' | 'social'),
// boots2 (detalhe da chuteira), beard: true | false | um de BEARDS, hairStyle: um de STYLES (appearance.js), headband, lowSocks, warmGloves, coat: false (atendimento sem jaleco), costume (fantasia, ver registerCostume).
// Quem é cada um sai de appearanceOf(id), em appearance.js. Sem id, a semente sai de número, pele e cabelo.
import * as THREE from './three.js';
import { C as rgb } from './geo.js';
import { appearanceOf, hash, BEARDS } from './appearance.js';
import { BW, LW, SLOT, EXTRAS, shadowPlane } from './actors-body.js';
import { quality } from './quality.js';
import { writeTraits } from './actors-look-close.js';
import { nearGeo, nearModel, Mold, PART, OPT, STYLES } from './actors-look-mesh.js';
import { LK, WEAR, MARK, lookMat, castMat, contactGeo, contactMat, numbersTexture, NameAtlas, pivots } from './actors-look-mat.js';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const COLLAR = { round: 0, v: 1, polo: 2, jacket: 3, social: 4 };
/** Contraste entre duas cores (1 a 21, conta da WCAG). */
const ratio = (a, b) => { const l = (h) => { const v = rgb(h); return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722; }, x = l(a), y = l(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Cor do número e do contorno que leem em cima de qualquer camisa. Miolo: a cor pedida, se der leitura; senão branco ou preto. Contorno: a segunda cor do time, se aparecer; com miolo fraco, o oposto dele. */
export function numberInk(shirt, want, trim) {
  const W = '#ffffff', K = '#12181d', ink = [want, W, K].find((c) => c && ratio(c, shirt) >= 4.5) || (ratio(W, shirt) >= ratio(K, shirt) ? W : K), firm = ratio(ink, shirt) >= 4.5;
  return { ink, edge: firm && trim && ratio(trim, shirt) >= 1.6 && ratio(trim, ink) >= 1.35 ? trim : ink === K ? W : K };
}
/** Rosto do momento: [boca aberta, sorriso, sobrancelha, olho fechado]. */
const SHOCK = [0.88, -0.62, -1, 0.04], REGRET = [0.16, -1, -0.88, 0.66], FOCUS = [0.2, -0.45, 0.9, 0.12], EFFORT = [0.66, -0.62, 1, 0.28];
const MOOD = [
  [/^(hands-head|disbelief|knees-drop|face-shirt|bow-ground)/, SHOCK],
  [/^(kick-air|punch-grass|clench|appeal)/, [0.78, -0.7, 1, 0.15]],
  [/^(watch-ball|look-flag)/, [0.52, -0.15, 0.58, 0]],
  [/^relief/, [0.5, 0.4, -0.4, 0.45]],
  [/^(celebrate|gk-celebrate|routine|arms|point-sky|kiss-badge|airplane|dance|hug|high-five|raise-crowd|run-arms|run-spin|sky-kneel|rock-baby|heart-hands|cup-lift|bucket|backflip|front-flip|cartwheel|belly-slide|chest-bump|pile-dive|name-back|show-shirt|thank-assist|spin-round|bow|matador|coach-leap|coach-fist|bench-rise|knee-slide)/, [0.75, 1, 0.1, 0.1]],
  [/^(roar|fist|gk-shout|gk-organize|coach-shout|rally|flex|badge-thump|protest|ask-card|claim|gk-scold|blame|dissent|gk-rage|call-over)/, [0.95, -0.3, 1, 0]], [/^(lament|despair|why-me|pen-despair|gk-beaten|gk-frango|gk-frozen|turn-away|my-bad|coach-disbelief|coach-knees|grief|shirt-face|kneel|wipe-tears|tears|drop-back)/, [0.25, -1, -1, 0.35]],
  [/^(wipe-sweat|drink|calm-down|gk-ready|preen)/, [0.18, 0.25, -0.35, 0.45]], [/^(fall|get-up|gk-ground-punch|grass-punch|medic-spray)/, [0.55, -0.8, 0.7, 0.8]], [/^(shot|long-pass|volley|bicycle|half-bicycle|diving-header|header|fk-|pen-|corner|goal-kick|slide|tackle|dive|gk-dive|gk-up|gk-punch|gk-split|gk-tip|jump|punt|gk-throw|gk-punt|throw)/, FOCUS], [/^(whistle|ref-)/, [0.12, -0.2, 0.5, 0]], [/^(respect|deep-breath|pray|bow)/, [0, 0, -0.2, 1]],
];
const TIRED = [0.34, -0.25, -0.35, 0.18];
const POSE = { down: [0.4, -0.9, 0.6, 0.85], party: [0.8, 1, 0.1, 0], ready: [0.05, -0.1, 0.45, 0], keeper: [0.05, -0.15, 0.6, 0], 'gk-line': [0.05, -0.15, 0.6, 0], 'gk-far': [0, 0, 0.3, 0], wall: [0.05, -0.4, 0.3, 0.3], 'sh-laugh': [0.9, 1, 0, 0.5], 'sh-lie-grief': [0.3, -1, -1, 0.8], 'sh-sit-grief': [0.1, -1, -1, 0.5], 'sh-walk-sad': [0.1, -0.9, -0.9, 0.3], 'sh-argue': [0.9, -0.4, 1, 0] }, CALM = [0, 0.05, 0, 0], RUN = [0.32, -0.1, 0.3, 0];
const GROUND = /^(slide|fall|dive|gk-|tackle|diving-header|knee-slide|belly-slide|shot-slide|up-|pile-dive|roll)/;

// ---- Fantasias (mascote) ----
const COSTUMES = {};
/**
 * Figurino que troca o corpo inteiro, nos mesmos 17 ossos. Registre uma vez e use com setLook(i, { costume: nome, ... }).
 * build(t, m): t.tube(tabela, lados, osso, cor, { cx, cz, pelo, tampa }) faz um tubo, tabela de [y, largura, frente, costas] de baixo para cima;
 * t.ball([x, y, z], [rx, ry, rz], osso, cor, { pelo, lados, voltas }) faz uma bola; m é o molde, para peça livre.
 * osso: número (ver BIND em actors-body.js) ou (ponto) => [pai, filho, peso do filho]. cor: um SLOT (shirt, trim, hair, skin, dark, cap...), que setLook pinta em cada ator.
 */
export function registerCostume(name, build) {
  let geo = null; COSTUMES[name] = () => { if (geo) return geo; const m = new Mold(), B = (b, P) => (typeof b === 'function' ? b(P) : [b]), t = {
    tube(T, C, bone, slot, { cx = 0, cz = 0, pelo = 1, tampa = true } = {}) { m.grid(T.length - 1, C, (r, c) => { const [y, x, f, b = f] = T[r], a = (c + 0.5) / C * Math.PI * 2, P = [cx + Math.sin(a) * x, y, cz + Math.cos(a) * (Math.cos(a) > 0 ? f : b)]; return m.v(P, B(bone, P), PART.costume, { u: slot, w: pelo }); }, { capA: tampa, capB: tampa }); },
    ball([x, y, z], [rx, ry, rz], bone, slot, { pelo = 1, lados = 14, voltas = 9 } = {}) { m.grid(voltas, lados, (r, c) => { const v = Math.PI * (0.98 * r / voltas + 0.01 - 0.5), a = c / lados * Math.PI * 2, P = [x + Math.cos(v) * Math.sin(a) * rx, y + Math.sin(v) * ry, z + Math.cos(v) * Math.cos(a) * rz]; return m.v(P, B(bone, P), PART.costume, { u: slot, w: pelo }); }, { capA: true, capB: true }); },
  }; build(t, m); return (geo = { m, n: m.normals() }); };
}
function costumeGeo(name, max) {
  const { m, n } = COSTUMES[name](), g = new THREE.InstancedBufferGeometry(); for (const [k, a, s] of [['position', m.p, 3], ['normal', n, 3], ['aAlt', m.a, 3], ['aBone', m.b, 4], ['aX', m.x, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(m.i);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aActor', a); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}

export class Look {
  constructor(rig, mesh) {
    this.rig = rig; const n = Math.max(1, rig.count), M = nearModel(), T = this.tHair = new THREE.DataTexture(M.hair, M.width, M.rows, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true; this.tNum = numbersTexture(); this.names = new NameAtlas(); this.sun = new THREE.Vector3();
    const U = this.U = { tBone: rig.U.tBone, tLook: rig.U.tLook, tSponsor: rig.U.tSponsor, uTime: rig.U.uTime, uSun: rig.U.uSun, uAlpha: rig.U.uAlpha, tHair: { value: T }, tNum: { value: this.tNum }, tName: { value: this.names.tex }, uPiv: { value: pivots() }, uSunL: { value: this.sun } };
    if (rig.banks) U.uBanks = rig.banks;
    this.mNear = lookMat(U, true); this.mFar = lookMat(U, false); this.geo = [0, 1, 2].map((k) => nearGeo(k, n)); this.cast = [nearGeo(3, n), nearGeo(2, n)]; this.mCast = this.cast.map(() => castMat(U)); this.mCon = contactMat(U); this.gCon = contactGeo(n);
    this.mesh = this.geo.map((g, k) => { const m = mesh(g, k < 2 ? this.mNear : this.mFar, 0, ['corpo-heroi', 'corpo-medio', 'corpo'][k]); m.receiveShadow = true; return m; });
    this.shade = this.cast.map((g, k) => { const m = mesh(g, this.mCast[k], 2, k ? 'sombra-perto' : 'sombra'); m.onBeforeRender = (r, s, c) => shadowPlane(r, c, m); return m; }); this.con = mesh(this.gCon, this.mCon, 1, 'contato');
    this.cos = {}; this.add = mesh; this.list = new Float32Array(n); this.n = 0; this.lv = new Int8Array(n).fill(2); this.near = 0; this.warm = 3; this.size = new Float32Array(n); this.ord = []; this.face = new Float32Array(n * 4); this.who = Array(n).fill(null); this.wet = 0;
    // Gancho de câmera: o Three.js chama update(camera) dos objetos LOD antes de separar o que vai desenhar. Este não tem malha: só reparte os atores.
    const h = this.hook = new THREE.Object3D(); h.isLOD = true; h.autoUpdate = true; h.update = (c) => this.split(c); h.name = 'detalhe'; rig.group.add(h); h.parent.children.unshift(h.parent.children.pop());
  }
  /** Malha e sombra de uma fantasia, criadas na primeira vez que alguém veste. */
  costume(name) { const q = this.cos[name]; if (q) return q; const g = costumeGeo(name, Math.max(1, this.rig.count)), body = this.add(g, this.mNear, 0, `fantasia-${name}`), mat = castMat(this.U), cast = this.add(g, mat, 2, `sombra-${name}`); body.receiveShadow = true; cast.onBeforeRender = (r, s, c) => shadowPlane(r, c, cast); return (this.cos[name] = { g, body, cast, mat, n: 0 }); }
  /** Quem está em cena neste quadro. */
  set(ids, n) { this.list.set(ids.subarray(0, n)); this.n = n; }

  // ---- Quem é ----
  /** Sorteia (uma vez por pessoa) os traços do ator i. */
  identify(i, o, out) {
    const athlete = ['kit', 'keeper', 'training', 'bib'].includes(out), key = o.id !== undefined && o.id !== null ? `id:${o.id}` : o.number !== undefined && o.number !== null && athlete ? `n:${o.number}|${o.skin}|${o.hair}|${out === 'keeper'}` : `a:${i}|${o.skin}|${o.hair}|${out}`; const w = this.who[i];
    const now = typeof performance === 'undefined' ? 0 : performance.now(); if (w?.key === key) { if (now - w.seen > 20000) w.sweat = w.dirt = 0; w.seen = now; return w; } return (this.who[i] = { key, t: appearanceOf(o.id ?? key, { skin: o.skin, hair: o.hair, role: out === 'keeper' ? 'keeper' : athlete ? 'player' : 'staff' }), sweat: 0, dirt: 0, seen: now }); // quem volta depois de um tempo fora de cena volta de uniforme limpo
  }
  /** Escreve as colunas da pintura. x: { out, skin, hair, shirt, trim, cap, long, pants } já resolvidos por setLook. */
  dress(a, o, x) {
    const L = this.rig.lookData, b = a.i * LW * 4, put = (c, ...v) => { for (let k = 0; k < v.length; k++) L[b + c * 4 + k] = v[k]; }, w = this.who[a.i], t = w.t, kit = WEAR[x.out] ?? 0, team = hash(x.shirt + x.trim), club = kit < 2 || x.out === 'training', plays = kit < 4 || x.out === 'kid' || x.out === 'bib';
    let style = STYLES.indexOf(o.hairStyle ?? t.style); if (style < 0) style = 2; w.style = x.cap || (x.out === 'keeper' && o.cap === undefined && !o.hairStyle && t.cap) ? 13 : style; w.hat = x.work; w.cap = w.style; if (x.work) w.style = 1; const beard = o.beard === true ? Math.max(2, BEARDS.indexOf(t.beard)) : o.beard === false || x.out === 'kid' ? 0 : Math.max(0, BEARDS.indexOf(typeof o.beard === 'string' ? o.beard : t.beard));
    const collar = COLLAR[o.collar] ?? (x.out === 'staff' ? 3 : x.out === 'casual' ? (x.pants ? (t.polo ? 2 : 4) : t.polo ? 2 : 0) : x.out === 'referee' ? 2 : x.out === 'worker' ? 4 : club ? [0, 1, 0, 2, 1][team % 5] : 0);
    const I = numberInk(x.shirt, o.numberColor, x.trim); put(SLOT.num, ...rgb(I.ink)); const field = kit === 0, under = field && t.under && !o.longSleeve; put(LK.edge, ...rgb(I.edge), (field && (o.lowSocks ?? t.lowSocks) ? MARK.lowSocks : 0) | (kit < 2 && !o.boots && t.oddBoots ? MARK.oddBoots : 0) | (field && (o.warmGloves ?? t.warmGloves) ? MARK.warmGloves : 0) | (under ? MARK.under : 0) | (x.out === 'medic' ? MARK.cross : 0) | (kit < 2 && t.tape ? MARK.tape : 0));
    let bits = 0; const on = (k) => { bits |= 1 << OPT[k]; }; if (o.captain) on('captain'); if (x.out === 'keeper') on('gloves'); w.costume = COSTUMES[o.costume] ? o.costume : null; if (w.costume) this.costume(w.costume); if (x.out === 'referee') { on('ref'); on('wristL'); } if (collar === 2 || collar === 4) on('polo'); if (plays && x.out !== 'kid' || x.out === 'referee') on('studs'); if (kit === 0) { if (t.wrist & 1) on('wristL'); if (t.wrist & 2) on('wristR'); }
    w.bits = bits; const long = x.long || (x.out === 'kit' && o.longSleeve !== false && t.long) || x.out === 'staff' || collar === 4 && t.seed > 0.4; if (long && !x.long) put(SLOT.arm, ...rgb(x.shirt).map((v) => v * 0.97)); else if (!x.long) put(SLOT.arm, ...rgb(under ? (ratio(x.shirt, '#f2f2ee') < 2.2 ? '#1b2126' : '#f2f2ee') : x.skin));
    put(LK.style, w.style, bits, t.seed, beard); put(LK.wear, long ? 1 : 0, x.pants ? 1 : 0, (o.tuck ?? (x.out === 'referee' || collar === 4 || (club && t.tuck))) ? 1 : 0, kit);
    const boots = o.boots ? [o.boots, o.boots2 || '#f2f2ee'] : t.boots; w.boots = boots; put(LK.boot, ...rgb(x.out === 'keeper' ? o.gloves2 || t.gloves : boots[1]), t.bootModel); put(LK.neck, ...rgb(collar === 3 || kit === 5 || kit === 6 ? x.shirt : x.trim).map((v) => v * (collar === 3 ? 0.9 : kit === 5 && collar ? 0.74 : 1)), collar);
    const used = new Set(); for (let k = 0; k < this.rig.count; k++) if (k !== a.i) used.add(L[k * LW * 4 + LK.text * 4]); const nm = o.name && x.out !== 'training' ? this.names.put(o.name, used) : { row: 0, width: 0 }; put(LK.text, nm.row, nm.width, (team >> 4) % 4, club ? (team >> 7) % 5 : 0);
    put(LK.hair, o.fade ?? (o.hairStyle ? 0.4 : t.fade), (o.headband ?? (plays && t.headband)) ? 1 : 0, club ? (team >> 11) % 4 : 0, (t.earring ? 1 : 0) | (t.tattoo && plays ? 2 : 0) | (t.bleach && !o.hairStyle && x.out === 'kit' ? 4 : 0)); this.wear(a.i);
  }
  /** Nome das costas sem trocar o resto. */
  name(i, text) { const L = this.rig.lookData, p = (i * LW + LK.text) * 4, u = new Set(); for (let k = 0; k < this.rig.count; k++) if (k !== i) u.add(L[(k * LW + LK.text) * 4]); const q = this.names.put(text, u); L[p] = q.row; L[p + 1] = q.width; }
  /** Capacete e outros extras que tiram o cabelo da frente. */
  extras(a) { const w = this.who[a.i]; if (!w) return; const hat = (a.pex >> EXTRAS.helmet) & 1; this.rig.lookData[(a.i * LW + LK.style) * 4] = hat ? 1 : w.style; }
  wear(i) { const w = this.who[i], p = (i * LW + LK.state) * 4, L = this.rig.lookData; if (!w) return; L[p] = w.sweat; L[p + 1] = w.dirt; L[p + 2] = this.wet; }

  /** Rosto, suor e sujeira: só para quem está perto, a cada quadro. */
  tick(a, dt) {
    const w = this.who[a.i]; if (!w) return; if (this.lap !== this.rig.clock) { this.lap = this.rig.clock; this.now = typeof performance === 'undefined' ? 0 : performance.now(); } w.seen = this.now; const A = a.act; if (a.speed > 1.5) w.sweat = Math.min(1, w.sweat + a.speed * dt / 620); if (A && a.T[0][1] < 0.55 && GROUND.test(A.name) || a.st === 'down') w.dirt = Math.min(0.85, w.dirt + dt * 0.16);
    if (this.lv[a.i] > 1 && !this.warm) return; let m = POSE[a.st] || (w.sweat > 0.65 && a.speed < 2.5 ? TIRED : a.speed > 4 ? RUN : CALM); if (A) {
      // Uma busca por gesto. O rosto muda no esforço e, depois do susto, desaba com os ombros.
      if (A.mood === undefined) A.mood = MOOD.find(([re]) => re.test(A.name))?.[1] || null;
      m = A.mood || m;
      if (m === FOCUS && A.t >= A.contact - 0.08 && A.t <= A.contact + 0.16) m = EFFORT;
      if (m === SHOCK && A.t > A.contact + 0.22) m = REGRET;
    }
    const F = this.face, p = a.i * 4, k = 1 - Math.exp(-dt * 9), L = this.rig.lookData, q = (a.i * LW + LK.face) * 4; for (let j = 0; j < 4; j++) { F[p + j] += (m[j] - F[p + j]) * k; L[q + j] = F[p + j]; }
    L[(a.i * LW + LK.state) * 4 + 3] = cl(a.speed / 6.5) + (a.jumpY > 0.1 ? 0.4 : 0); this.wear(a.i); this.rig.tLook.needsUpdate = true;
  }

  /** Replay: o rosto gravado junto com a pose. */
  show(p, q, t) { if (!p.face) return; const L = this.rig.lookData; for (let i = 0; i < this.rig.count; i++) for (let j = 0; j < 4; j++) L[(i * LW + LK.face) * 4 + j] = p.face[i * 4 + j] + ((q.face || p.face)[i * 4 + j] - p.face[i * 4 + j]) * t; this.rig.tLook.needsUpdate = true; }

  // ---- Detalhe por tamanho no quadro ----
  split(cam) {
    const R = this.rig, B = R.boneData, n = this.n, L = this.list, S = this.size, P = cam.projectionMatrix.elements, V = cam.matrixWorldInverse.elements, G = R.group.matrixWorld.elements, ord = this.ord; ord.length = 0; this.sun.set(-R.U.uSun.value.x, 1, -R.U.uSun.value.y).normalize();
    for (let k = 0; k < n; k++) {
      const i = L[k] | 0, o = i * BW * 4, s = Math.hypot(B[o + 1], B[o + 5], B[o + 9]) * 1.8, x = B[o + 1] * 0.95 + B[o + 3], y = B[o + 5] * 0.95 + B[o + 7], z = B[o + 9] * 0.95 + B[o + 11], X = G[0] * x + G[4] * y + G[8] * z + G[12], Y = G[1] * x + G[5] * y + G[9] * z + G[13], Z = G[2] * x + G[6] * y + G[10] * z + G[14];
      const vx = V[0] * X + V[4] * Y + V[8] * Z + V[12], vy = V[1] * X + V[5] * Y + V[9] * Z + V[13], vz = V[2] * X + V[6] * Y + V[10] * Z + V[14], w = P[11] ? -vz : 1, d = Math.max(0.2, w), sx = Math.abs((P[0] * vx + P[8] * vz + P[12]) / d), sy = Math.abs((P[5] * vy + P[9] * vz + P[13]) / d), m = 1.15 * s / 1.8; S[i] = 0; if (w < -m) { S[i] = -2; continue; }
      if (sx > 1 + m * P[0] / d || sy > 1 + m * P[5] / d) { S[i] = sx > 1 + 3.6 * P[0] / d || sy > 1 + 3.6 * P[5] / d ? -2 : -1; continue; } S[i] = s * P[5] / d / 2; ord.push(i);
    }
    ord.sort((a, b) => S[b] - S[a]); const top = quality.near > 0 ? (quality.level === 'alta' ? 3 : 2) : 0, room = quality.near > 0 ? 14 : 0; let h = 0, md = 0; for (const i of ord) { const q = S[i], was = this.lv[i], lv = h < top && q > (was === 0 ? 0.38 : 0.42) ? 0 : h + md < room && q > (was < 2 ? 0.155 : 0.17) ? 1 : 2; if (lv === 0) h++; else if (lv === 1) md++; this.lv[i] = lv; } this.near = h + md;
    // Reserva o sorteio do retrato ao primeiro close em Ultra. A próxima substituição troca w.
    if (quality.ultra && this.near) for (const i of ord) {
      const w = this.who[i];
      if (this.lv[i] === 2 || !w || w.portrait || w.costume) continue;
      writeTraits(R.lookData, (i * LW + SLOT.skin) * 4, w.t.id);
      R.tLook.needsUpdate = true;
      w.portrait = true;
    }
    const N = [0, 0, 0], D = [0, 0], g = this.geo, A = g.map((q) => q.attributes.aActor), K = this.cast.map((q) => q.attributes.aActor), Q = this.gCon.attributes.aActor; let c = 0; for (const q of Object.values(this.cos)) q.n = 0;
    for (let k = 0; k < n; k++) { const i = L[k] | 0; if (S[i] < -1.5) continue; const fan = this.cos[this.who[i]?.costume]; if (fan) { fan.g.attributes.aActor.array[fan.n++] = i; continue; } if (S[i] < 0) { K[0].array[D[0]++] = i; continue; } const lv = this.lv[i], e = lv < 2 ? 1 : 0; A[lv].array[N[lv]++] = i; K[e].array[D[e]++] = i; if (e) Q.array[c++] = i; }
    for (const q of Object.values(this.cos)) { q.g.instanceCount = q.n; q.g.attributes.aActor.needsUpdate = true; q.body.visible = q.cast.visible = q.n > 0; }
    // Nos primeiros desenhos tudo fica visível, mesmo vazio, para o sombreador ser compilado na carga e não no primeiro lance.
    const warm = this.warm > 0; if (warm) this.warm--; for (let k = 0; k < 3; k++) { g[k].instanceCount = N[k]; A[k].needsUpdate = N[k] > 0; this.mesh[k].visible = warm || N[k] > 0; } for (let k = 0; k < 2; k++) { this.cast[k].instanceCount = D[k]; K[k].needsUpdate = D[k] > 0; this.shade[k].visible = warm || D[k] > 0; } this.gCon.instanceCount = c; Q.needsUpdate = c > 0; this.con.visible = warm || c > 0;
  }
  dispose() { for (const g of [...this.geo, ...this.cast]) { for (const k of ['position', 'normal', 'aAlt', 'aBone', 'aX']) g.deleteAttribute(k); g.index = null; } // a malha é de todos os elencos: só os índices de instância são deste
    for (const q of [...this.geo, ...this.cast, this.gCon, this.mNear, this.mFar, ...this.mCast, this.mCon, this.tHair, this.tNum, this.names.tex, ...Object.values(this.cos).flatMap((q) => [q.g, q.mat])]) q.dispose(); }
}
