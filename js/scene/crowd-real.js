// A torcida na proporção real (docs/ESCALA.md): estádio em metros, milhares de lugares. Mesma API de crowd.js, de quem herda o juízo (humor, cues, batida, clima da
// arquibancada, pedidos das cenas de corte); muda quem desenha e onde. São três camadas:
//   longe    todas as fileiras, numa malha só (crowd-far.js): é o que se vê da câmera de TV;
//   perto    as primeiras fileiras de cada setor de baixo, com os bonecos e gestos de sempre (crowd-mass.js, crowd-brain.js), só enquanto a câmera está baixa;
//   gente    bateria, porta-bandeiras (actors.js), vendedores e pessoal de serviço, perto da câmera.
// Ao descer a câmera, as fileiras da frente passam de uma camada para a outra pessoa por pessoa; em corte seco, na hora.
// Sem stadium.spots.sectors (estádio antigo), tudo volta a ser crowd.js. O espetáculo (mosaico, bandeirão, papel, luzes) está em crowd-show.js.
import * as THREE from './three.js';
import { rng } from './geo.js';
import { solid } from './props.js';
import { CAMPO, RECUO, BEIRA } from './scale.js';
import { Atmosphere as Base } from './crowd.js';
import { Far } from './crowd-far.js';
import { Flags } from './crowd-cloth.js';
import { aisles } from './crowd-brain.js';
import { Life } from './crowd-life.js';
import { staffLook } from './crowd-walk.js';
import { LINEUP } from './crowd-org.js';
import { Show } from './crowd-show.js';

const PI = Math.PI, H = PI / 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (a, b) => Math.abs(wrap(a - b)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const FRONT = 3, PEOPLE = 1700, HIP = 0.44;           // fileiras da massa articulada, teto de gente nela, altura do assento sobre o degrau
const LOW = 11, LOW_OUT = 14, REACH = 62;             // câmera abaixo de LOW e a menos de REACH da torcida: bonecos de perto; acima de LOW_OUT, só a massa
/** Por porte (0 a 6): bandeiras na mão do povo, seguranças na beira, camisas do clube na arquibancada. */
const FLAGS = [5, 12, 20, 32, 48, 66, 90], STAFF = [0, 2, 6, 10, 16, 22, 28], CLUB = [0.4, 0.48, 0.55, 0.6, 0.64, 0.68, 0.72];
const SOUND = 130;                                    // m/s: a que velocidade a notícia do gol corre a arquibancada (a olho, não a do som)

// A animação usa índices fixos. Só durante o desenho a GPU recebe uma lista compacta,
// na ordem original (inclusive na passagem transparente para a primeira fileira).
class InFrame {
  constructor(layer, radius) {
    this.mesh = layer.mesh;
    this.radius = radius;
    this.go = layer.A.aGo;
    this.flag = layer.A.aF;
    this.ids = new Uint16Array(this.mesh.instanceMatrix.count);
    this.attrs = [this.mesh.instanceMatrix, this.mesh.instanceColor, ...Object.values(layer.A)]
      .filter(Boolean).map((attr) => ({ attr, src: attr.array, dst: null, version: -1 }));
    this.count = 0;
    this.last = -1;
    this.bounds = new THREE.Sphere();
  }
  select(view, gap) {
    const m = this.mesh;
    if (!m.visible || !m.count) return;
    if (!m.boundingSphere) m.computeBoundingSphere(); // a ordenação do Three considera o lote inteiro
    const pos = m.instanceMatrix.array, go = this.go?.array, flag = this.flag?.array, sphere = this.bounds;
    let n = 0, changed = false;
    for (let i = 0; i < m.count; i++) {
      const j = i * 4;
      sphere.center.fromArray(pos, i * 16 + 12);
      // Folga para o gesto inteiro, o caminho no degrau e a abertura do cordão.
      // No pano, giro do mastro mais o quanto desce quando o bandeirão abre.
      sphere.radius = flag ? 3.7 * flag[j + 2] + 1.3 : this.radius;
      if (go) {
        if (go[j] > 40 && go[j + 1] > 40) continue;
        sphere.radius += gap + Math.max(Math.abs(go[j]), Math.abs(go[j + 1]));
      }
      if (!view.intersectsSphere(sphere)) continue;
      if (this.ids[n] !== i) changed = true;
      this.ids[n++] = i;
    }
    this.count = m.count;
    m.count = n;
    const compact = n > 0 && n < this.count;
    changed ||= this.last !== n || compact !== this.compact;
    this.compact = compact;
    this.last = n;
    for (const buf of this.attrs) {
      const { attr, src } = buf, w = attr.itemSize;
      if (compact) {
        const dst = buf.dst ||= new Float32Array(src.length);
        if (changed || buf.version !== attr.version) {
          for (let i = 0; i < n; i++) {
            const from = this.ids[i] * w;
            for (let k = 0; k < w; k++) dst[i * w + k] = src[from + k];
          }
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, n * w);
          attr.needsUpdate = true;
        }
        attr.array = dst;
      } else if (n && changed) {
        attr.clearUpdateRanges();
        attr.needsUpdate = true;
      }
      buf.version = attr.version;
    }
  }
  restore() {
    if (!this.count) return;
    for (const buf of this.attrs) buf.attr.array = buf.src;
    this.mesh.count = this.count;
    this.count = 0;
  }
}

/** O pessoal que anda e trabalha, com as posições tiradas dos setores e da régua. */
class RealLife extends Life {
  taken() { return false; }
  stage() { this.w.clear(); this.later.length = 0; this.shade.length = 0; this.vend.length = 0; this.pet = null; this.crew = []; this.key = -1; return []; }
  reserve() { this.busy = []; }
  fill(spots, lv, f, rows) { this.rows = rows; this.lv = this.A.porte; this.shade.length = 0; if (this.A.A?.closedDoors) return; const r = rng(900 + lv); this._line(r); this._sellers(r, f); }
  /** Seguranças de frente para a torcida, entre as placas e a primeira fileira, e gandulas nos cantos. */
  _line(r) {
    const A = this.A, S = A.A, hot = S && (S.hype > 0.5 || S.tension > 0.6), L = A.low, n = Math.min(STAFF[A.porte], L.length * 2); for (let k = 0; k < n; k++) { const q = L[Math.floor((k + 0.5) / n * L.length)], a = (k % 2 ? 0.28 : -0.24) * q.w, d = q.step * 0.5 + 0.95, c = Math.cos(q.ry), s = Math.sin(q.ry); this.staff(hot && k % 3 === 1 ? 'police' : 'steward', q.x + c * a + s * d, 0.02, q.z - s * a + c * d, q.ry + PI + (r() - 0.5) * 0.7); }
    if (A.porte) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.staff('ballboy', x * BEIRA.gandula.x, 0.02, z * BEIRA.gandula.z * 0.62, Math.atan2(-x, -z * 0.4), { ball: x === z });
  }
  /** Vendedor na frente da arquibancada, indo e voltando. */
  _sellers(r, f) {
    const A = this.A, { x: ox, z: oz } = A.o, W = this.w, B = A.brain, L = A.low.filter((q) => !q.away && !q.org && q.z < CAMPO.b), n = Math.min(L.length, [1, 1, 2, 3, 4, 5, 6][A.porte]); const sell = (w) => { const i = B.near(w.x, w.z, 2.2); if (i >= 0) { B.gesture(i, 'hail', 2.2); this.toss(w, i); } };
    for (let k = 0; k < n; k++) { const q = L[Math.floor((k + 0.5) / n * L.length)], c = Math.cos(q.ry), s = Math.sin(q.ry), d = q.step * 0.5 + 0.7, at = (a) => ({ x: ox + q.x + c * a + s * d, y: 0.02, z: oz + q.z - s * a + c * d }), e = q.w * 0.42, kind = ['icebox', 'tray', 'icebox', 'candy'][k % 4], up = q.ry + PI; W.add({ look: staffLook('vendor', this.n++), ...at(-e), ry: up, tag: 'vendor', gear: { kind, col: kind === 'icebox' ? [[0.03, 0.22, 0.42], [0.55, 0.04, 0.03]][k % 4 ? 1 : 0] : null }, loop: true, steps: [{ ...at(-e * 0.3), clip: 'tray' }, { wait: 3 + 2 * r(), clip: 'sell', ry: up }, { do: sell }, { wait: 2, clip: 'tray-idle', ry: up }, { ...at(e), clip: 'tray' }, { wait: 3 + 2 * r(), clip: 'sell', ry: up }, { do: sell }, { wait: 2, clip: 'tray-idle', ry: up }, { ...at(-e), clip: 'tray' }, { wait: 4, clip: 'tray-idle', ry: up }] }); } void f;
  }
  rush() { /* a descida da torcida no gol é da massa: quem está na frente já está na mureta */ }
  queue() { /* o intervalo esvazia a massa (veja _flow em crowd-real.js) */ }
  aisle(i, how) { return how === 'out'; }
  behind(g) { return this.A._behindGoal(g); }
  slide() {}
}

export class Atmosphere extends Base {
  constructor(o = {}) {
    super(o); this.real = false; this.porte = 0; this.sectors = []; this.low = []; this.far = new Far(); this.far.mesh.visible = false; this.group.add(this.far.mesh); this.flags.dispose(); this.flags = new Flags(170); this.flags.U.uHole = this.mass.U.uHole; this.group.add(this.flags.mesh);
    // A massa articulada é desenhada depois da de longe: quem está nela está sempre na frente.
    { const M = this.mass, W = this.walkMat = M.mat.clone(); W.onBeforeCompile = (s) => { M.mat.onBeforeCompile(s); s.uniforms.uIn = { value: 2 }; }; W.customProgramCacheKey = M.mat.customProgramCacheKey; M.walk.mesh.material = W; }
    this.mass.mat.transparent = true; for (const q of [this.mass.far, this.mass.near]) q.mesh.renderOrder = 2; this.show = new Show(this); this.group.add(this.show.group);
    this.view = { low: false, k: 0, x: 0, y: 1e3, z: 0, has: false }; this.fk = ['', '', '']; this.out = [0, 0, 0]; this.outTo = [0, 0, 0]; this.sky = null; this.cam = new THREE.Vector3(); const see = this.far.mesh.onBeforeRender; this.far.mesh.onBeforeRender = (r, s, c) => { see(r, s, c); if (c.isPerspectiveCamera) { this.cam.setFromMatrixPosition(c.matrixWorld); this.view.has = true; } };
    const B = this.brain, ola = B.startOla.bind(B); B.startOla = (d) => { ola(d); if (!this.real) return; const p = B.olaPlan; this.far.U.uOla.value.set(p.a0, p.dir, p.t0 + 0.4, PI * 2 / p.w); this.far.U.uOla2.value.set(p.laps, this.o.x, this.o.z, 1); };
  }
  /** Troca o pessoal de serviço conforme o estádio (com ou sem setores). */
  _life(real) { const want = real ? RealLife : Life; if (this.life.constructor !== want) { this.life.dispose(); this.life = new want(this); } }

  /** As instâncias já estão em coordenadas de mundo. Usa a lente deste quadro, inclusive no corte seco. */
  cull(camera) {
    if (!this.real || !this.ready || !this.group.visible) return;
    if (!this.batches) {
      this.frustum = new THREE.Frustum();
      this.projection = new THREE.Matrix4();
      const M = this.mass;
      this.batches = [new InFrame(M.far, 4), new InFrame(M.near, 4), new InFrame(M.walk, 4),
        new InFrame(this.gear, 4), new InFrame(this.guards, 3), new InFrame(this.flags, 0)];
    }
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const hole = this.mass.U.uHole.value;
    this.mass.walk.flush(); // life.update pode trocar um gesto depois de walkers.update
    for (const b of this.batches) b.select(this.frustum, hole.w > 0 ? hole.z : 0);
  }
  restore() { if (this.batches) for (const b of this.batches) b.restore(); }

  fill(spots, origin, home, away, fraction = 0.5, opts = {}) {
    const S = spots?.sectors; if (!Array.isArray(S) || !S.length) { this.real = false; this.far.mesh.visible = false; this.show.off(); this._life(false); for (const q of [this.mass.far, this.mass.near]) q.mesh.visible = true; return Array.isArray(spots) ? super.fill(spots, origin, home, away, fraction, opts) : 0; }
    if (this.dead || !home || !away) return 0; this.real = true; this._life(true); this.args = [spots, origin, home, away, fraction, opts]; if ('atmosphere' in opts) this.setAtmosphere(opts.atmosphere, opts, true); this.sky = opts.sky || this.sky;
    const A = this.A, empty = !!A?.closedDoors, lone = empty || (!!A && !A.awayFans), hype = A?.hype || 0, hint = this.hint = spots.hint || {}, lv = this.porte = clamp(Math.round(opts.level ?? 3), 0, 6), { x: ox = 0, z: oz = 0, y: oy = 0 } = origin || {}, f = clamp(+fraction || 0, 0.03, 1), r = rng(1234 + lv * 17); this.level = Math.min(5, lv); this.f = f;
    this.o.x = ox; this.o.z = oz; this.home = home; this.away = away; this.opts = opts; this.rand = this.fx.rand = rng(4321 + lv); this.spots = spots; const hs = this.hs = opts.homeShort || home.short || '', as = opts.awayShort || away.short || ''; this.cols = [home, away].map((c) => [solid(c.primary), solid(c.secondary)]); this.names = [hs, as];
    // Setores: quem é quem. A organizada fica no setor marcado; sem marca, atrás do gol da esquerda, embaixo.
    const want = A ? !empty && !A.ban && A.organized > 0.08 : lv > 0, L = this.sectors = S.filter((q) => q.rows > 0 && q.w > 0).map((q, i) => ({ ...q, i, step: q.step || 0.8, rise: q.rise ?? 0.42, seat: q.seat || 0.5, org: !!q.org && !q.away && want, y: q.y + (oy || 0) }));
    if (want && !L.some((q) => q.org)) { const E = L.filter((q) => !q.away && q.y < 5), c = (q) => (near(q.ry, H) < 0.4 ? 0 : near(q.ry, 0) < 0.4 ? 60 : 200) + Math.hypot(q.x + CAMPO.a, q.z * 1.4) * 0.5 + q.y * 4; E.sort((a, b) => c(a) - c(b)); if (E[0]) E[0].org = true; }
    const org = L.filter((q) => q.org), foe = L.filter((q) => q.away), oc = this._mid(org), fc = this._mid(foe), top = this.topY = Math.max(...L.map((q) => q.y + q.rows * q.rise));
    const heat = (q) => { if (q.org) return 1; if (q.away) return 0.75; const a = oc ? 0.85 * Math.exp(-((q.x - oc.x) ** 2 + (q.z - oc.z) ** 2) / 900) : 0, b = 0.62 * Math.exp(-(q.x ** 2) / 1800) * (near(q.ry, 0) < 0.6 ? 1 : 0.7); return clamp(Math.max(a, b, 0.16) - q.y * 0.008, 0.08, 1); }; for (const q of L) q.heat = heat(q);
    // Quem entrega as fileiras da frente à massa articulada: os setores de baixo.
    const base = Math.min(...L.map((q) => q.y)); this.low = L.filter((q) => q.y < base + 2.4 && (q.front ?? true)).sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z)); const lows = new Set(this.low), rich = this.rich?.crowd ?? 1, seats = this.low.reduce((s, q) => s + Math.floor(q.w / q.seat), 0) * f, R = clamp(Math.floor(PEOPLE * (rich < 0.65 ? 0.4 : 1) / Math.max(1, seats)), 1, FRONT); this.front = (q) => (q.org ? Math.min(q.rows, FRONT) : lows.has(q) ? Math.min(q.rows, R) : 0);
    spots.lowFar = (Q, at) => (this.dead ? null : this.far.twin(Q, at)); this.far.build(L, { x: ox, z: oz }, { heat: (q) => q.heat, front: this.front }); this.far.colors(home, away); this.far.fill(0, empty ? 0 : f, CLUB[lv] + 0.1 * hype); this.far.fill(1, lone ? 0 : clamp(f + 0.12), 0.84); this.far.fill(2, empty ? 0 : clamp(0.55 + f), 0.95); this.lots = [empty ? 0 : f, lone ? 0 : clamp(f + 0.12), empty ? 0 : clamp(0.55 + f)];
    // Onde ferve: mandante no meio do lado do fundo, visitante no canto dele, organizada no setor dela.
    const N = this.low.filter((q) => !q.away && !q.org && near(q.ry, 0) < 0.5), spot = (q) => (q ? { x: q.x, y: q.y, z: q.z, ry: q.ry, w: q.w } : null), mid = N.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] || this.low.find((q) => !q.away) || L[0], E = [...foe].sort((a, b) => a.y - b.y || a.z - b.z)[0]; const Z = this.spot; Z[0] = spot(mid); Z[1] = spot(E) || { ...spot(mid), x: mid.x + 20 }; [0, 1].forEach((i) => { if (hint.spot?.[i] && Number.isFinite(hint.spot[i].x)) Z[i] = { y: 0, w: 14, ...hint.spot[i] }; });
    const sec = this.sec = want && org.length ? this._sector(org, A?.organized ?? 0.6) : null; this.band = []; if (sec) { for (const [a, row, inst] of LINEUP[A ? A.band : 2]) this.band.push({ inst, ...sec.place(a, row) }); const e = 3.7; for (const a of [-e, e]) this.band.push({ inst: 'flag', ...sec.place(a, 0) }); }
    this.show.plan({ lv, L, org, foe, oc, fc, f, empty, lone, hype, hs }); this._people(f, r, empty, lone, sec); const P = this.P;
    this.life.reserve(); this.life.stage(); this.steps = []; this.steps0 = []; this.rows = aisles(this.seatList);
    this.brain.A = A; this.brain.fill(P, { home: this.cols[0], away: this.cols[1], level: this.level, heat: (p) => p.heat, seed: 99 + lv, rows: this.rows, hype, rain: opts.weather === 'rain', center: this.o });
    // Listas de onde saem sinalizador, papel e bandeira: um ponto por pessoa sorteada, em qualquer fileira.
    const pickAt = (Q, n) => { const out = [], T = Q.reduce((s, q) => s + q.rows * q.w, 0); if (T) for (let i = 0; i < n; i++) { let k = r() * T, q = Q[0]; for (const c of Q) { k -= c.rows * c.w; if (k <= 0) { q = c; break; } } out.push(this._at(q, (r() - 0.5) * (q.w - 1), Math.floor(r() * q.rows))); } return out; }; this.pickAt = pickAt;
    const back = L.filter((q) => !q.away && !q.org && near(q.ry, 0) < 0.8), nh = L.filter((q) => !q.away && !q.org); this.N = empty ? [] : pickAt(back.length ? back : nh, 220); this.V = lone ? [] : pickAt(foe, 90); this.O = sec ? pickAt(org, 160) : []; this.zone = null; this._banner(L, org, foe, lone);
    // Bandeiras: a do povo é de mão; as da organizada, grandes, em mastro de bambu, juntas atrás da bateria.
    const F = [], nf = empty ? 0 : Math.round(FLAGS[lv] * (0.4 + 0.6 * f) * (1 + 0.35 * hype) * (A?.protest ? 0.4 : 1)), hot = nh.filter((q) => q.heat > 0.3 && q.z < CAMPO.b + 3); for (const p of pickAt(hot.length ? hot : nh, nf)) F.push({ ...p, away: false, size: lv < 2 ? 1.3 + r() * 0.5 : 1.3 + r() * r() * 1.5 }); if (!lone) for (const p of pickAt(foe, Math.round(3 + nf * 0.16))) F.push({ ...p, away: true, size: 1.4 + r() * 1 });
    if (sec) { const n = Math.round((lv < 2 ? 3 : 6 + lv * 1.6) * (0.5 + (A?.organized ?? 0.6)) * (A?.protest ? 0.5 : 1)); for (const p of pickAt(org, n)) if (Math.hypot(p.x - ox - sec.cx, p.z - oz - sec.cz) > 4.6) F.push({ ...p, org: true, away: false, size: 2.2 + r() * (0.8 + lv * 0.22) }); }
    for (let i = F.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = F[i]; F[i] = F[j]; F[j] = t; } this.flags.fill(F, home, away, r);
    this.raiz.fill(lv, home, away, [hs, as], 300 + lv, this._yard(lv), []); this.raiz.group.position.set(ox, 0, oz); this.launch = lv < 2; this.zBack = Math.min(-CAMPO.b - 10, ...L.map((q) => q.z - q.rows * q.step)) - 4; this.top = Math.max(6, top + 2); this.life.big = null;
    [0, 1].forEach((i) => { const s = Z[i], q = this.foc[i], b = 1.2; q.center.set(ox + s.x - Math.sin(s.ry) * b, (s.y || 0) + 2, oz + s.z - Math.cos(s.ry) * b); q.facing = s.ry; q.width = Math.min(18, s.w || 14); q.height = 6; q.empty = i ? lone : empty; q.y = s.y || 0; });
    { const q = this.foc[2], s = sec || Z[0]; q.center.set(ox + (s.cx ?? s.x) - Math.sin(s.ry) * 0.8, (s.y || 0) + 1.6, oz + (s.cz ?? s.z) - Math.cos(s.ry) * 0.8); q.facing = s.ry; q.width = Math.min(20, s.w || 14); q.height = 6; q.empty = empty; q.y = s.y || 0; }
    this._crew(); this.life.fill(this.seatList, lv, f, this.rows); this._reset(); this.out = [0, 0, 0]; this.outTo = [0, 0, 0]; this.fk = ['', '', '']; this.ready = true; this.life.open(); this.late = A?.closedDoors ? 0 : clamp(0.2 - 0.14 * hype, 0.04, 0.2); this.setQuality(this.rich); this._cast(); this._moods(true); this._layers(9, true); return this.far.seats;
  }
  _mid(L) { if (!L.length) return null; let x = 0, z = 0, w = 0; for (const q of L) { const k = q.rows * q.w; x += q.x * k; z += q.z * k; w += k; } return { x: x / w, z: z / w }; }
  /** Ponto do setor em coordenadas de mundo: `a` metros ao longo da fileira, fileira k. */
  _at(q, a, k) { const c = Math.cos(q.ry), s = Math.sin(q.ry), d = k * q.step; return { x: this.o.x + q.x + c * a - s * d, y: q.y + k * q.rise, z: this.o.z + q.z - s * a - c * d, ry: q.ry }; }
  /** Setor da organizada: centro na frente, onde a bateria toca. Mesma forma do sector() de crowd-org.js. */
  _sector(org, k) {
    const o = [...org].sort((a, b) => a.y - b.y || Math.abs(a.z) - Math.abs(b.z)), q = o[0], c = Math.cos(q.ry), s = Math.sin(q.ry), off = [], y = (r) => q.y + r * q.rise; void k; return {
      kind: 'stand', ry: q.ry, w: Math.min(q.w, 24), u: [c, -s], n: [s, c], rows: Math.min(8, q.rows), y: q.y, top: y(q.rows - 1), cx: q.x, cz: q.z, people: [], has: () => false, hit: null, id: q.i, off: (x, z) => off.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.66),
      place: (a, row) => { const r = clamp(row + 1, 0, Math.min(FRONT, q.rows) - 1), x = q.x + c * a - s * r * q.step, z = q.z - s * a - c * r * q.step; off.push([x, z]); return { x, y: y(r), z, ry: row < 0 ? q.ry + PI : q.ry }; },
      name: { x: q.x + s * (q.step * 0.5 + 0.26), y: q.y + 0.8, z: q.z + c * (q.step * 0.5 + 0.26), ry: q.ry, w: Math.min(q.w * 0.9, 13), h: 1.15 },
    };
  }
  /** Gente articulada das fileiras da frente. */
  _people(f, r, empty, lone, sec) {
    const { x: ox, z: oz } = this.o, V = this.seatList = [], P = this.P = [], lot = this.lots; for (const q of this.low.concat(this.sectors.filter((s) => s.org && !this.low.includes(s)))) {
      const R = this.front(q), n = Math.floor(q.w / q.seat), c = Math.cos(q.ry), s = Math.sin(q.ry), g = q.away ? 1 : q.org ? 2 : 0, fill = lot[g]; for (let k = 0; k < R; k++) { let clump = 0; for (let i = 0; i < n; i++) {
        const a = (i + 0.5) * q.seat - n * q.seat / 2, x = q.x + c * a - s * k * q.step, z = q.z - s * a - c * k * q.step, y = q.y + k * q.rise, spot = { x, y, z, ry: q.ry, away: !!q.away }; V.push(spot); if (i % 3 === k % 3) clump = r(); if ((lone && q.away) || empty || !fill) continue; const p = g === 2 ? 0.95 : clamp(fill * (0.84 + 0.42 * q.heat) + Math.max(0, fill - 0.86) * 2, 0, 1); if (clump > p ** 0.55 || r() > p ** 0.45 || (sec && q.org && sec.off(x, z))) continue;
        const bk = q.stand || q.org || k ? 0 : 0.14; /* o pé de quem senta na primeira não fura a mureta */ P.push({ x: ox + x - s * bk, y, z: oz + z - c * bk, ry: q.ry, away: !!q.away, org: !!q.org, stand: !!q.stand || !!q.org, hip: q.stand ? 0 : HIP, card: this.show.cardAt(q, i, k), k: V.length - 1, heat: q.heat });
      } }
    }
  }
  /** O quintal da várzea (barraca, churrasqueira, placar), levado para fora da linha do campo de verdade. */
  _yard(lv) {
    if (lv > 2) return null; const e = RECUO[lv], X = (x) => (Math.abs(x) > 16 ? Math.sign(x) * (CAMPO.a + e.end + 2.4 + (Math.abs(x) - 18) * 1.3) : x * 2.6), Z = (z) => (Math.abs(z) > 10.5 ? Math.sign(z) * (CAMPO.b + e.side + 3.4 + (Math.abs(z) - 12) * 1.3) : z * 2.6), deep = Math.max(0, ...this.sectors.filter((q) => near(q.ry, 0) < 0.6).map((q) => q.rows * q.step)), z = (v) => Z(v) - (v < -10.5 ? deep : 0), side = (sg) => Math.max(0, ...this.sectors.filter((q) => near(q.ry, -sg * H) < 0.6).map((q) => q.rows * q.step)), x = (v) => X(v) + (Math.abs(v) > 16 ? Math.sign(v) * side(Math.sign(v)) : 0), at = ([a, b, ...q]) => [x(a), z(b), ...q];
    const Y = [{ board: [-9.2, -15.6, 0.06], stall: [7.2, -16.6, -0.05, 'TROPEIRO'], grill: [11, -16, -0.1], um: [[2.4, -15.6], [14.3, -15.4], [-16.5, -14.9], [-20.6, 3.5], [21.2, 5]], cool: [[3.6, -15.1, 0.2], [-15.2, -14.6, -0.3], [20.6, 3.4, 1.4]], tab: [[-3.4, -16.4]] }, { board: [15.3, -14.3, -0.25], stall: [-21.6, 5.4, 1.45, 'TROPEIRO'], grill: [-21.4, 1.6, 1.5], um: [[-21.6, -0.6], [21.4, -4.2], [21.6, 6.5], [-14.4, -14.4]], cool: [[21, -2.9, 1.3], [-20.8, 0.2, 1.4]], tab: [[21.6, 9]] }, { board: [-17.7, -14.6, 0.3], stall: [21.7, -8, -1.5, 'TROPEIRO'], grill: [21.6, -4.4, -1.5], um: [[21.8, 2.6], [-21.6, -4.5], [-21.7, 5]], cool: [[21, 1.3, 1.3], [-21, -3.2, 1.4]], tab: [[-22, 1.4]] }][lv];
    return Object.fromEntries(Object.entries(Y).map(([k, v]) => [k, Array.isArray(v[0]) ? v.map(at) : at(v)]));
  }

  // ---- Faixas: na mureta da primeira fileira, com o que a fase pede.
  _banner(L, org, foe, lone) {
    const out = [], T = this.show.words(), M = this.low.filter((q) => !q.away && !q.org && q.w > 5 && !(near(q.ry, 0) < 0.05 && Math.abs(q.x) < 8) /* o túnel tapa */ && (near(q.ry, 0) < 0.05 || near(q.ry, H) < 0.05 || near(q.ry, -H) < 0.05)).sort((a, b) => a.z - b.z), n = Math.min(M.length, [1, 2, 4, 6, 7, 8, 8][this.porte]); const hang = (q, text, away, w) => { const s = Math.sin(q.ry), c = Math.cos(q.ry), d = q.step * 0.5 + 0.24; out.push({ x: this.o.x + q.x + s * d, y: q.y + 0.78, z: this.o.z + q.z + c * d, ry: q.ry, w: Math.min(q.w * 0.72, w), h: 1.05, text, away }); };
    for (let k = 0; k < n; k++) hang(M[Math.floor((k + 0.5) / n * M.length)], T[k % T.length], false, 9.5); if (!lone) { const F = foe.filter((q) => this.low.includes(q)), name = this.A?.guest ? this.A.guest.toUpperCase() : this.names[1] ? `${this.names[1]} PRESENTE` : 'VIEMOS DE LONGE'; if (F[0]) hang(F[0], name, true, 9); if (F[1]) hang(F[1], 'LONGE DE CASA, PERTO DO TIME', true, 9); } void L; void org; this.bn = out; this._hang();
  }
  /** Polícia na divisa e nos cantos quentes. O resto do pessoal de colete é de RealLife. */
  _crew() {
    const G = this.guards, A = this.A, { x: ox, z: oz } = this.o; G.clear(); this.rails.length = 0; if (!A || A.closedDoors) return; const hot = A.hype > 0.5 || A.tension > 0.6, S = this.sec, put = (x, y, z, ry) => G.add({ kind: 'police', x: ox + x, y, z: oz + z, ry }); if (S && hot) for (const a of [-7, -4.6, 4.6, 7]) put(S.cx + S.n[0] * 1.6 + S.u[0] * a, 0.02, S.cz + S.n[1] * 1.6 + S.u[1] * a, S.ry + PI);
    const F = this.low.filter((q) => q.away); if (F.length && (hot || !A.awayFans)) { const q = F[0], c = Math.cos(q.ry), s = Math.sin(q.ry); for (const a of [-3, 0, 3]) put(q.x + c * a + s * 1.4, 0.02, q.z - s * a + c * 1.4, q.ry + PI); }
  }
  _offGoal(x, z) { const s = Math.sign(x) || 1, a = Math.abs(x), e = CAMPO.a + CAMPO.goal.d + 0.3; if (a < CAMPO.a - 1.4 || a > e || Math.abs(z) > CAMPO.goal.a + 0.8) return [x, z]; return a > CAMPO.a + 0.9 ? [s * e, z] : [x, (Math.sign(z) || 1) * (CAMPO.goal.a + 1.1)]; }
  _cueX(x) { return this.real ? clamp(x / CAMPO.a, -1, 1) : super._cueX(x); }
  _behindGoal(g) { const L = this.low.filter((q) => near(q.ry, -g * H) < 0.5 && Math.abs(q.z) < 14); if (!L.length) return null; const y = L.map((q) => q.y); return { x: g * Math.min(...L.map((q) => Math.abs(q.x))), y: Math.min(...y), top: Math.max(...L.map((q) => q.y + q.rows * q.rise)), rows: Math.max(...L.map((q) => q.rows)), facing: -g * H, away: L.filter((q) => q.away).length / L.length, people: Math.round(L.reduce((s, q) => s + q.rows * q.w / q.seat, 0) * this.f) }; }

  // ---- Festa: as mesmas de crowd.js, com alturas e distâncias de estádio de verdade.
  /** De onde sai e onde estoura um rojão: atrás da arquibancada do fundo, por cima dela. */
  _site(x, k = 0) { const r = this.rand, { x: ox, z: oz } = this.o, up = this.porte < 2 ? 9 : 7 + k * 5; return [[ox + x * 1.03 + (r() - 0.5) * 5, 0.6 + (this.launch ? 0 : this.top * 0.5), oz + this.zBack], [ox + x, this.top + up + r() * 6, oz + this.zBack + 7 + r() * 8]]; }
  _volley(i, t0, n, gx) {
    if (!this.real) return super._volley(i, t0, n, gx); if (this._mute(i)) return; const r = this.rand, fx = this.fx, T = fx.t + t0, low = this.quality === 'low', S = this.spot[i], a = CAMPO.a * 0.9, bright = (c) => c.map((v) => Math.min(1, v * 1.25 + 0.04)), cols = [bright(this._smokeCol(i)), bright(this.cols[i][1])]; n = Math.max(3, Math.round(n * [0.4, 0.55, 0.7, 0.85, 1, 1.1, 1.2][this.porte])); const pull = gx === null ? (i ? S.x : 0) : gx;
    for (let k = 0; k < n; k++) { const w = k % 3 === 2 ? 0.75 : 0.15, b = ((k * 5) % 12 / 11 * 2 - 1) * a, x = b + (pull - b) * w + (r() - 0.5) * 6, [f, t] = this._site(x, r()); fx.rocket(T + k * 0.27 + r() * 0.06, f, t, { size: 0.7 + r() * 0.5, cueX: this._cueX(x) }); } const [f, t] = this._site(pull * 0.7, 1); fx.rocket(T + n * 0.27 + 0.45, f, t, { size: 1.4, cueX: this._cueX(pull * 0.7) });
    const m = this.porte < 2 ? 1 : low ? 2 : 4 + (this.porte > 4 ? 2 : 0); for (let k = 0; k < m; k++) { const x = ((k * 3.7) % 7 / 3.5 - 1) * a * 0.8, [f2, t2] = this._site(x, 0.6); fx.rocket(T + 1.1 + k * 0.85, f2, t2, { size: 1.5, col: k % 2 ? [cols[1], cols[0]] : [cols[0], cols[0], [1, 1, 1]], cueX: this._cueX(x) }); }
  }
  _salute() { if (!this.real) return super._salute(); if (this._mute(0)) return; this.fx.clear(); this.saluteAt = this.t; const r = this.rand, n = this.quality === 'low' ? 5 : 6 + this.porte; for (let k = 0; k < n; k++) { const x = ((k * 5) % 12 / 11 * 2 - 1) * CAMPO.a * 0.85, [f, t] = this._site(x, r()); this.fx.rocket(this.fx.t + 0.15 + k * 0.6 + r() * 0.2, f, t, { size: 0.8 + r() * 0.5, cueX: this._cueX(x) }); } this._flares(0, 1.2, 8); this._flares(1, 2.4, 6); this._mood(0, 'entrance'); this._mood(1, 'entrance'); this.show.salute(); }
  _flares(i, t0, dur, n = 0, L = null, force = false) {
    if (!this.real) return super._flares(i, t0, dur, n, L, force); if (this.A && !force && (!this.A.flares || this._mute(i))) return; const r = this.rand; L = L && L.length ? L : i ? this.V : this.O.length ? this.O : this.N; n = Math.min(L.length, n || (this.quality === 'low' ? 2 : 3 + Math.round((this.A?.organized ?? 0.5) * 3)) + (this.porte > 3 && !i ? 3 : 0)); const c = this._smokeCol(i); for (let k = 0; k < n; k++) { const p = L[Math.floor(r() * L.length)]; this.fx.flare(this.fx.t + t0 + k * 0.35, p.x + 0.3, p.y + 2.25, p.z + 0.1, k % 3 === 2 ? this.cols[i][1].map((v) => Math.min(1, v * 0.9 + 0.1)) : c, dur - k * 0.3, this._cueX(p.x - this.o.x)); }
  }
  _paper(i, t0, k) { super._paper(i, t0, k); if (this.real && !this._mute(i)) this.show.paper(i, t0, k); }
  _unroll(t0, dur) { if (!this.real) return super._unroll(t0, dur); if (!this._mute(0)) this.show.cloth(t0, dur); }
  _showMosaic(dur) { if (!this.real) return super._showMosaic(dur); this.show.mosaic(dur); }
  _entrance() { if (!this.real) return super._entrance(); if (this.t - this.saluteAt > 14) this.fx.clear(); this.show.entrance(); }
  _goal(i, d) {
    if (!this.real) return super._goal(i, d); const S = this.spot[i], gx = Number.isFinite(d.x) ? Math.sign(d.x) * CAMPO.a : null; for (const s of i || !this.sec ? [this.side[i]] : [this.side[0], this.side[2]]) { s.wave = 0; s.ox = this.o.x + (gx ?? S.x); s.oz = this.o.z + (gx === null ? S.z : 0); } const o = this.side[1 - i]; o.ox = this.o.x + (gx ?? S.x); o.oz = this.o.z; if (!i || !this.sec) { /* a organizada comemora com a casa */ } else { this.side[2].ox = o.ox; this.side[2].oz = o.oz; }
    this.fx.clear(); this._volley(i, 0.45, i ? 7 : 12, gx); this._flares(i, 0.5, 8.5); this._paper(i, 0.25, i ? 0.7 : 1); this.show.goal(i, gx);
  }
  _reset() { super._reset(); if (!this.real) return; this.show?.reset(); if (this.far) { this.far.U.uOla2.value.w = 0; this.far.U.uHole.value.w = 0; } }
  setQuality(q) { super.setQuality(q); if (!this.far) return; const lo = this.quality === 'low'; this.far.detail(lo ? 6 : 8, lo ? 2 : 3); this.show?.setQuality(this.rich.crowd); this.flags.mesh.count = Math.round(this.flags.full * (lo ? 0.55 : 1)); }
  /** Hora e tempo de cada quadro: { night, wet } como uniformes ({ value }), de mats.sky. */
  setSky(s) { this.sky = s; }

  /** Humor da massa de longe, só quando muda. */
  _moods(snap = false) {
    const A = this.A, I = A ? clamp(this.intensity + 0.16 * A.hype + 0.1 * A.tension) : this.intensity, B = this.brain, far = this.far; for (let g = 0; g < 3; g++) {
      const s = this.side[g]; let n = s.name; if (g === 2 && (n === 'base' || n === 'support' || n === 'attack' || n === 'party')) n = Math.floor(this.beat / 64) % 3 === 2 && n !== 'party' ? 'sway' : 'sing'; else if (g === 0 && A?.protest && (n === 'base' || n === 'attack')) n = 'boo'; if (this.sitTo > 0.5) n = 'rest'; const lvl = `${Math.round(I * 5)}|${s.name === 'goal' ? Math.floor(s.wave < 0.3 ? this.t * 2 : -1) : ''}`, key = `${n}|${lvl}`; if (key === this.fk[g]) continue;
      const same = this.fk[g].split('|')[0] === n && n !== 'goal', run = n === 'goal' || n === 'lost' || n === 'saved' || n === 'strike'; this.fk[g] = key; far.mood(g, n, { I, same, snap, x: s.ox || this.o.x, z: s.oz || this.o.z, speed: run && (s.ox || s.oz) ? SOUND : 0 });
      far.turned(g, (s.prot || 0) * 0.55);
    } void B;
  }
  /** Lotação ao vivo: quem chega atrasado, quem desce no intervalo, quem vai embora cedo. */
  _flow(dt) {
    const W = this.brain.want || [0, 0, 0], rest = this.sitTo > 0.5; if (this.late > 0) this.late = Math.max(0, this.late - dt * (this.life.min > 0 || this.t > 24 ? 0.03 : 0.004)); for (let g = 0; g < 3; g++) { const to = Math.max(rest ? [0.34, 0.28, 0.22][g] : 0, this.life.rest && !rest ? 0 : W[g] || 0); const d = to - this.out[g], v = dt * (rest ? 0.045 : d < 0 ? 0.06 : 0.03); this.out[g] += clamp(d, -v, v); this.far.U.uLay.value[g].x = this.lots[g] * (1 - this.out[g]) * (1 - (g < 2 ? this.late : 0)); }
  }
  /** Quem desenha as fileiras da frente. */
  _layers(dt, snap = false) {
    const v = this.view, c = this.cam, F = this.far.U.uFront.value, M = this.mass; if (v.has || snap) { const jump = Math.hypot(c.x - v.x, c.y - v.y, c.z - v.z) > 14; v.x = c.x; v.y = c.y; v.z = c.z; let d = 1e9; for (const q of this.low) d = Math.min(d, Math.hypot(q.x + this.o.x - c.x, q.z + this.o.z - c.z) - q.w * 0.4); const low = v.has && c.y < (v.low ? LOW_OUT : LOW) && d < REACH * (v.low ? 1.15 : 1); if (low !== v.low && jump) v.k = low ? 1 : 0; v.low = low; }
    v.k = clamp(v.k + (v.low ? dt : -dt) / 0.8); if (snap) v.k = v.low ? 1 : 0; F.x = v.k; F.y = v.k >= 1 ? 1 : 0; const on = v.k > 0; M.U.uIn.value = v.k >= 1 ? 2 : v.k; for (const q of [M.far, M.near]) q.mesh.visible = on && q.mesh.count > 0; const full = v.k >= 1; if (this.actors?.group) this.actors.group.visible = full; this.gear.mesh.visible = on; this.guards.mesh.visible = this.guards.L.length > 0;
  }

  update(dt) {
    if (!this.real) return super.update(dt); if (!this.ready || !this.group.visible || !(dt > 0)) return; dt = Math.min(dt, 0.5); const calm = this.reduced ? 0.6 : 1; this.t += dt; this.time.value = this.t; { const k = dt * this.bps * (this.reduced ? 0.5 : 1), j = clamp(this.drift, -k * 0.3, k * 0.3); this.beat += k + j; this.drift -= j; }
    const U = this.mass.U, F = this.flags.U, e = 1 - Math.exp(-dt * 5), t = this.t, far = this.far; U.uT.value = t; U.uBeat.value = this.beat; let change = false; if (this.A) this._live(dt);
    for (let i = 0; i < 3; i++) {
      const s = this.side[i], was = s.wave; if (s.wave < 90) s.wave += dt; if (was < 0.35 && s.wave >= 0.35) change = true; if (s.left > 0) { s.left -= dt; if (s.left <= 0) { const n = NEXT[s.name]; s.name = n || 'base'; s.left = n ? HOLD[n] : 0; change = true; } } this._target(s);
      const c = s.cur, to = s.to, snap = s.wave < 0.1 ? 1 : e; for (let k = 0; k < 7; k++) c[k] += (to[k] - c[k]) * snap; s.sNow = (s.sNow || 0) + ((s.still || 0) - (s.sNow || 0)) * e; s.pNow = (s.pNow || 0) + ((s.prot || 0) - (s.pNow || 0)) * e * 0.6; U.uP.value[i].set(0, 0, s.sNow, s.pNow); const w = c[6] * calm * (1 - 0.8 * s.pNow), up = clamp(0.25 + c[6] * 3) * (1 - 0.75 * s.pNow) * (i === 2 ? 1 - 0.95 * this.show.cards : 1); F.uWave.value.setComponent(i, w); F.uUp.value.setComponent(i, up);
    }
    F.uT.value = t * calm; F.uBeat.value = this.beat; const I = this.brain.I = this.A ? clamp(this.intensity + 0.16 * this.A.hype + 0.1 * this.A.tension) : this.intensity; this.brain.bps = this.bps; this.brain.update(dt, t, this.beat); this.walkers.update(dt, t); this.life.update(dt); this.banners.U.uT.value = t * calm; F.uFurl.value = this.show.furl; U.uMosaic.value = this.show.cards < 0.01 ? 0 : this.show.cards;
    this._moods(); this._flow(dt); this._layers(dt); far.update(t, this.beat); far.U.uSky.value.x = this.reduced ? 0.45 : 1; far.U.uHole.value.copy(U.uHole.value); { const s = this.sec, O = far.U.uOrg.value; if (s) O.set(this.o.x + s.cx - s.n[0] * 6, this.o.z + s.cz - s.n[1] * 6, this.side[0].name === 'base' || this.side[0].name === 'attack' || this.side[0].name === 'support' ? (10 + 34 * I) * (0.5 + (this.A?.organized ?? 0.5)) : 0, 0); else O.z = 0; }
    { const q = far.U.uOla2.value, p = far.U.uOla.value; if (q.w > 0.5 && t > p.z + q.x * p.w + 3) q.w = 0; } this.show.update(dt, t, this.beat); this.flags.mesh.visible = this.show.cards < 0.96;
    const G = this.raiz.smokeAt; if (G.length && !this.A?.closedDoors) { this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.32; for (const q of G) this.fx.puff(this.o.x + q[0], q[1], this.o.z + q[2]); } } this.raiz.update(dt);
    if (change) this._stances(); if (this.actors && this.view.k > 0) { try { this.actors.bpm = this.bps * 60; if (!this.reduced) this.actors.clock = this.beat / this.bps - dt; this.actors.update(dt); } catch (err) { console.warn('Torcida: atores desligados,', err?.message || err); this._dropActors(); } }
    this._gear(); this.guards.update(dt, t); this.fx.update(dt); if (this.gear.mesh) this.gear.mesh.visible = this.view.k > 0 || this.items.length > 0 || !!this.shown.monitor || !!this.shown.screen;
  }
  stage(cmd, d = {}) { if (this.real && cmd === 'mosaic') { if (this.ready) this.show.mosaic(d?.dur || 6); return null; } if (this.real && cmd === 'front' && this.ready) { const i = d?.side === 'away' || d?.side === 1 ? 1 : 0, org = !i && this.sec && !d?.main, q = this.foc[org ? 2 : i], b = org ? 0.8 : 1.2; return { x: q.center.x - this.o.x + Math.sin(q.facing) * b, y: q.y || 0, z: q.center.z - this.o.z + Math.cos(q.facing) * b, facing: q.facing, width: q.width, empty: !!q.empty, org: !!org }; } return super.stage(cmd, d); }
  dispose() { if (this.dead) return; super.dispose(); this.far.dispose(); this.show.dispose(); this.walkMat.dispose(); }
}
// O que vem depois de cada humor e quanto dura (a mesma tabela de crowd.js, só o que a passagem precisa).
const NEXT = { goal: 'party', win: 'party', hands: 'support', gutted: 'lost', hope: 'base', jeer: 'base', strike: 'support', saved: 'support', riot: 'boo' }, HOLD = { party: 4.6, support: 2, lost: 9, base: 0, boo: 2.6 };
