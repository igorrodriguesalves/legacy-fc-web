// Cidade de perto: decide, pela câmera, o que é desenhado em detalhe. De longe este arquivo não gasta nada além de uma conta por quadro.
//   - O anel em volta do clube é dividido em células (NEAR, em city-mesh.js). city-kit.js e city-plan.js deixam um recado por peça em cada célula.
//   - Tudo fica num grupo chamado 'perto', com os limiares do mundo inteiro (index.js): abre com a câmera abaixo de 126, fecha acima de 138; na partida, fechado.
//   - Aberto, as células à vista são montadas em fatias de 4 ms por quadro, da mais próxima à mais distante, e entram em pontilhado.
//   - Célula pronta esconde a versão simples das peças soltas (árvore, poste, varal), com a mesma máscara lida pelo shader: nunca aparecem as duas nem nenhuma.
//   - A sombra do sol no anel vem de um mapa próprio, desenhado só quando algo muda.
//   - Qualidade (quality.js): com near 0 nada disto é montado e a memória é solta; shadows dá o tamanho do mapa; a alta tem mais atores na rua.
import * as THREE from './three.js';
import { NEAR, cityMaterial, shadeCaster } from './city-mesh.js';
import { NearKit } from './city-near-kit.js';
import './city-near-street.js';
import { Folk } from './city-folk.js';
import { quality, onQuality } from './quality.js';

/** OPEN e SHUT: os mesmos de index.js. EASE: na saída, o detalhe se desfaz entre EASE e SHUT, antes de o grupo apagar. FINE: pixels por unidade para entrar a miudeza. KEEP: células guardadas. */
const OPEN = 126, SHUT = 138, EASE = 130, FINE = 11, KEEP = 14;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Near {
  constructor({ group, U, signs, time, renderer, reduced }) {
    this.group = new THREE.Group(); this.group.name = 'perto'; this.group.visible = false; group.add(this.group); this.U = U; this.gl = renderer; this.reduced = reduced; this.kit = new NearKit(signs); this.cells = new Map(); this.notes = new Map(); this.solid = cityMaterial(U, false, { close: true }); this.spare = []; this.k = 0; this.ms = 0;
    this.frustum = new THREE.Frustum(); this.mat = new THREE.Matrix4(); this.box = new THREE.Box3(); this.dirty = true; this.pending = [];
    U.uCells = { value: new Int32Array(2) }; U.uNear = { value: 0 }; U.uFocus = { value: new THREE.Vector3(0, 0, 0) }; const t = this.blank = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); t.needsUpdate = true; U.uSun = { value: t }; U.uMsaa = { value: renderer?.getContext?.()?.getContextAttributes?.()?.antialias === false ? 0 : 1 };
    this.unq = onQuality(() => { if (!(quality.near > 0)) this.clear(); if (this.rt && (this.rt.width !== side() || !(quality.near > 0))) { this.U.uSun.value = this.blank; this.rt.dispose(); this.rt = null; this.dirty = true; } }); this.folk = new Folk({ group: this.group, U, time, reduced, signs }); this.onBack = () => { this.dirty = true; }; renderer?.domElement?.addEventListener('webglcontextrestored', this.onBack);
  }
  /** Cidade nova: esquece as células. A malha geral entra inteira no mapa de sombra na próxima aproximação. */
  reset(kit, level, mesh) { this.clear(); this.notes = kit.notes; this.base = mesh; this.dirty = true; this.kit.begin({ F: kit.F, c1: kit.c1, c2: kit.c2, short: kit.short, L: level }); }
  clear() { this.job = null; for (const c of this.cells.values()) this.drop(c); this.cells.clear(); this.U.uCells.value.fill(0); this.pending = []; }
  drop(c) { c.mesh?.geometry.dispose(); c.mesh?.removeFromParent(); if (c.fade) { this.spare.push(c.fade); c.fade = null; } }

  /** cam: câmera; d: distância; (x, z): alvo; h: altura da tela em pixels de verdade; on: modo clube. Devolve true se algo ainda está entrando. */
  update(dt, cam, d, x, z, h, on) {
    on = on && quality.near > 0; const skin = on ? quality.near * clamp((150 - d) / 50, 0, 1) : 0; this.U.uNear.value = skin; if (skin > 0 && this.dirty) this.cast();   // grão e sombra das superfícies: a mesma rampa do lote (mats.near)
    const open = this.open = on && d < (this.open ? SHUT : OPEN), k = this.k = open ? clamp((SHUT - d) / (SHUT - EASE), 0, 1) : 0; this.group.visible = open; if (!open) { if (this.shown) { for (const c of this.cells.values()) c.born = 0; this.U.uCells.value.fill(0); this.shown = false; this.folk.update(dt, false); } return false; }
    this.shown = true; cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const want = []; let busy = false;
    for (const i of this.notes.keys()) { const cx = NEAR.x + (i % NEAR.nx + 0.5) * NEAR.s, cz = NEAR.z + ((i / NEAR.nx | 0) + 0.5) * NEAR.s, h = NEAR.s / 2 + 3; this.box.min.set(cx - h, -1, cz - h); this.box.max.set(cx + h, 9, cz + h); if (this.frustum.intersectsBox(this.box)) want.push([Math.hypot(cx - x, cz - z), i]); }
    want.sort((a, b) => a[0] - b[0]); const seen = this.seen = new Set(want.map((w) => w[1])); if (!this.job) for (const [, i] of want) if (!this.cells.has(i)) { this.start(i); break; } if (this.job) { this.work(dt >= 1 ? Infinity : 4); busy = true; }
    if (this.cells.size > KEEP) { let worst = null, wd = 0; for (const [i, c] of this.cells) if (!seen.has(i)) { const q = Math.hypot(c.x - x, c.z - z); if (q > wd) { wd = q; worst = i; } } if (worst !== null) { this.drop(this.cells.get(worst)); this.cells.delete(worst); } }
    const guests = this.guests || (this.guests = []); if (this.roll !== this.cells.size + seen.size * 100 || busy) { this.roll = this.cells.size + seen.size * 100; guests.length = 0; for (const c of this.cells.values()) if (c.people) guests.push(...c.people); } this.folk.update(dt, true, this.reach(cam), guests, this.frustum, d);
    const M = this.U.uCells.value; M.fill(0); const fine = h / (0.425 * d) > FINE; for (const [i, c] of this.cells) { if (!c.mesh) { continue; } c.born = Math.min(1, c.born + (this.reduced ? 1 : dt / 0.45)); const f = c.born * k; c.mesh.geometry.setDrawRange(0, fine ? Infinity : c.big); if (f >= 1) { if (c.fade) { this.spare.push(c.fade); c.fade = null; } c.mesh.material = this.solid; M[i < 21 ? 0 : 1] |= 1 << (i < 21 ? i : i - 21); } else { busy = true; if (!c.fade) c.fade = this.spare.pop() || this.ghost(); c.fade.userData.k.value = f; c.mesh.material = c.fade; } }
    if (this.dirty || this.pending.length) this.cast(); return busy;
  }
  /** Círculo do chão que a tela mostra. */
  reach(cam) { const v = this.v || (this.v = new THREE.Vector3()), P = []; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x, y, 0.5).unproject(cam).sub(cam.position); const t = cam.position.y / Math.max(0.05, -v.y); P.push([cam.position.x + v.x * t, cam.position.z + v.z * t]); } const x = P.reduce((a, p) => a + p[0], 0) / 4, z = P.reduce((a, p) => a + p[1], 0) / 4, V = this.view || (this.view = {}); V.x = x; V.z = z; V.r = Math.min(120, Math.max(...P.map((p) => Math.hypot(p[0] - x, p[1] - z))) + 5); return V; }
  ghost() { const k = { value: 0 }, m = cityMaterial(this.U, false, { close: true, fade: k }); m.userData.k = k; return m; }
  start(i) { const c = { mesh: null, big: 0, born: 0, fade: null, x: NEAR.x + (i % NEAR.nx + 0.5) * NEAR.s, z: NEAR.z + ((i / NEAR.nx | 0) + 0.5) * NEAR.s }; this.cells.set(i, c); this.job = { c, steps: this.kit.draw(this.notes.get(i)) }; }
  /** Avança a célula em obra por até `ms` milissegundos. */
  work(ms) {
    const t0 = performance.now(), { c, steps } = this.job; let q; try { do q = steps.next(); while (!q.done && performance.now() - t0 < ms); } catch (e) { console.error('Cidade de perto:', e); q = { done: true }; } if (q.done) { this.job = null; const g = q.value; if (g) { c.big = g.big; c.people = g.people; const m = c.mesh = new THREE.Mesh(g.geometry, this.solid); g.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, 14, c.z), 46); m.name = 'city-near'; m.receiveShadow = true; this.group.add(m); this.pending.push(m); } } this.ms = Math.max(this.ms, performance.now() - t0);
  }
  /** Mapa de sombra do anel: tudo de novo se a cidade mudou, ou só a célula que acabou de chegar. */
  cast() {
    const gl = this.gl; if (!gl) return; const all = this.dirty, L = all ? [this.base, ...[...this.cells.values()].map((c) => c.mesh)] : this.pending; if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(side(), side(), { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); this.caster ||= shadeCaster(this.U.uCast); this.stage ||= new THREE.Scene(); this.eye ||= new THREE.OrthographicCamera(); }
    for (const m of L) if (m) { const q = new THREE.Mesh(m.geometry, this.caster), r = m.geometry.drawRange; q.frustumCulled = false; r.start = 0; r.count = Infinity; this.stage.add(q); }
    const was = gl.getRenderTarget(), auto = gl.autoClear; gl.setRenderTarget(this.rt); gl.autoClear = false; if (all) { gl.getClearColor(TMP); const a = gl.getClearAlpha(); gl.setClearColor(0, 1); gl.clear(true, false, false); gl.setClearColor(TMP, a); } gl.render(this.stage, this.eye); gl.setRenderTarget(was); gl.autoClear = auto; this.stage.clear(); this.U.uSun.value = this.rt.texture; this.dirty = false; this.pending = [];
  }
  dispose() { this.unq(); this.folk.dispose(); this.clear(); this.gl?.domElement?.removeEventListener('webglcontextrestored', this.onBack); this.solid.dispose(); for (const m of this.spare) m.dispose(); this.rt?.dispose(); this.caster?.dispose(); this.blank.dispose(); }
}
const TMP = new THREE.Color(), side = () => (quality.shadows > 2048 ? 4096 : 2048);
