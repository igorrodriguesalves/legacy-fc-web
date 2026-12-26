// O estádio de perto. A lente decide, a cada quadro e antes de desenhar, qual das duas versões aparece: a de longe (a malha de sempre) ou a de perto,
// com gramado de stadium-turf.js, traves de stadium-goal.js e as peças de stadium-near-kit.js. Nada de perto existe até alguém precisar: é montado aos poucos, no tempo livre, ou na hora do primeiro plano baixo.
// Na qualidade baixa (quality.near === 0) não é montado nem mostrado: fica a versão de longe.
//
// Quem liga: 1) stadium.setNear(true | false) manda; com null (padrão), 2) na partida, a altura da câmera: abaixo de LOW ela está dentro do campo;
// 3) na maquete do clube, a convenção do grupo 'perto' (js/scene/index.js mostra e esconde pela distância).
import * as THREE from './three.js';
import { Builder } from './geo.js';
import { STADIUM } from './layout.js';
import { quality } from './quality.js';
import { makeTurf } from './stadium-turf.js';
import { Tubes, nearFrame, logFrame } from './stadium-goal.js';

const LOW = 12.5, REACH = 46;                      // altura da câmera e distância ao centro do campo que contam como "dentro do estádio"
const LOW_R = 17, DEEP_R = 21, SIDE_R = 10.5;       // na partida em metros (o.R): altura da câmera, e até onde além das linhas de fundo e lateral ela ainda está dentro da bacia
const later = (fn) => (globalThis.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60)), never = (id) => (globalThis.cancelIdleCallback ? cancelIdleCallback(id) : clearTimeout(id));

/** Construtor que anota o que desenhou, para a versão de perto refazer com capricho, e guarda para o fim (`late`) o que ela substitui. */
export class NoteBuilder extends Builder {
  constructor(seed) { super(seed); this.log = { nets: [], stands: [], boards: [], dug: [], roofs: [], walls: [], benches: [], tunnels: [], signs: [], moats: [], lamps: [] }; this.late = []; this.head = 0; this.tail = null; }
  /** Nota em coordenadas do estádio: guarda a matriz do momento. */
  note(kind, o) { this.log[kind].push({ ...o, m: this.m.clone() }); }
  net(a, b, c, d, col, cell) { const T = (p) => new THREE.Vector3(...p).applyMatrix4(this.m).toArray(); this.log.nets.push([T(a), T(b), T(c), T(d), col]); super.net(a, b, c, d, col, cell); }
  /** Desenha o que ficou para o fim: de perto, a malha para antes desse trecho. */
  finish() { this.tail = {}; for (const [k, q] of Object.entries(this.buckets)) this.tail[k] = q.p.length / 3; const L = this.late.splice(0); for (const [fn, m] of L) { const old = this.m; this.m = m; fn(); this.m = old; } for (const k in this.buckets) this.tail[k] ??= 0; return this; }
  defer(fn) { this.late.push([fn, this.m.clone()]); }
}

export class Lens extends THREE.Object3D {
  /** o: { mats, lv, style, b (NoteBuilder), group (malha do estádio), near (o lado da câmera), nets, ads, ... } */
  constructor(o) {
    super(); Object.assign(this, { o, isLOD: true, autoUpdate: true, forced: null, state: 'far', built: false, idle: 0, gl: null, lit: false }); this.name = 'lente'; // o Three.js chama update(camera) de quem tem isLOD antes de escolher o que desenhar: a troca vale no mesmo quadro, sem gancho em ninguém
    this.fine = new THREE.Group(); this.fine.name = 'de-perto'; this.fine.visible = false; this.add(this.fine); this.mark = new THREE.Object3D(); this.mark.name = 'perto'; this.mark.visible = false; this.add(this.mark);
    const base = o.group.children.filter((m) => m.isMesh), by = Object.fromEntries(base.map((m) => [m.name, m])), b = o.b; this.base = by; this.cuts = []; for (const [k, m] of Object.entries(by)) { if (k === 'net') continue; const n = m.geometry.attributes.position.count, from = k === 'flat' ? b.head : 0, to = b.tail?.[k] ?? n; if (from || to < n) this.cuts.push([m, from, to - from]); }
    const eye = by.flat || by.matte; if (eye) eye.onBeforeRender = (renderer, scene, camera) => { this.gl = { renderer, scene, camera }; };
    this.steps = this.plan(); this.at = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }
  /** Etapas de montagem, da mais cara para a mais barata de adiar. Cada uma põe suas peças em this.fine. */
  plan() {
    const { mats, lv, b, c1, around } = this.o, F = this.fine; return [
      () => { if (this.o.own === false) return; const t = this.turf = makeTurf(mats, lv, { around, patches: b.bald, R: this.o.R }); F.add(t); t.userData.wet(this.rain || 0, this.night); },
      () => { if (this.o.own === false) return; const T = new Tubes(7), { R } = this.o; for (const s of [-1, 1]) lv ? nearFrame(T, s, lv, c1, R) : logFrame(T, s, R); const m = T.mesh(mats.matte, true); m.name = 'traves'; F.add(m); },
      ...(this.o.steps?.(this.o, this) || []),
    ];
  }
  /** Só geometria e materiais: pode rodar dentro do render (é o que acontece se a câmera descer antes do aquecimento). Nada aqui toca no renderer. */
  build(all = true) { while (this.steps.length) { const fn = this.steps.shift(); try { fn(); } catch (e) { console.warn('Estádio de perto:', e?.message || e); } if (!all) break; } if (!this.steps.length) this.built = true; }
  /** Adianta a montagem e, por fim, a compilação dos shaders nas folgas, enquanto a câmera ainda está em cima. Roda sempre fora do render. */
  warm() { if (this.built || this.idle || this.dead || !(quality.near > 0)) return; const go = () => { this.idle = 0; if (this.dead || this.built || !(quality.near > 0)) return; this.build(false); this.idle = later(this.built ? () => { this.idle = 0; this.compile(); } : go); }; this.idle = later(go); }
  compile() { if (this.dead) return; const g = this.gl; if (!g || this.state !== 'far') return; const R = g.renderer; try { if (R.extensions.has('KHR_parallel_shader_compile')) R.compileAsync(this.fine, g.camera, g.scene).catch(() => {}); else R.compile(this.fine, g.camera, g.scene); } catch { /* compila no primeiro quadro */ } }
  want(camera) {
    if (!(quality.near > 0)) return 'far'; if (this.forced !== null) return this.forced ? 'low' : 'far'; const e = camera.matrixWorld.elements, x = e[12] - STADIUM.x, y = e[13], z = e[14] - STADIUM.z; if (this.mark.visible) return 'club'; const { R } = this.o; if (R) return !this.o.near.visible && y < LOW_R && Math.abs(x) < R.a + DEEP_R && Math.abs(z) < R.b + SIDE_R ? 'low' : 'far'; return !this.o.near.visible && y < LOW && Math.hypot(x, z) < REACH ? 'low' : 'far';
  }
  update(camera) {
    if (!camera?.isPerspectiveCamera) return; const w = this.want(camera), { o } = this; if (w === 'far' && !this.built && !o.near.visible) this.warm(); if (w !== 'far' && !this.built) { never(this.idle); this.idle = 0; this.build(); this.updateMatrixWorld(true); /* ESCALA: o que nasce aqui, já dentro do render, perdeu a atualização de matrizes do quadro; sem isto o gramado de perto saía um quadro na origem, embaixo do piso (chão bege) */ } if (w !== this.state) this.turn(w);
    if (w === 'low') { const e = camera.matrixWorld.elements; o.mats.near.value = quality.near; this.lit = true; this.turf?.userData.blades?.userData.follow(e[12] - STADIUM.x, e[14] - STADIUM.z, -e[8], -e[10]); } else if (this.lit) { this.lit = false; if (w === 'far') o.mats.near.value = 0; } this.tick?.(camera, w);
  }
  /** Troca as versões. As malhas de longe só encolhem o trecho desenhado: nenhuma chamada a mais em cima. */
  turn(w) {
    this.state = w; const on = w !== 'far'; this.fine.visible = on; for (const [m, a, n] of this.cuts) m.geometry.setDrawRange(on ? a : 0, on ? n : Infinity); if (this.base.net && this.fence) this.base.net.visible = !on; if (this.turf) { const f = this.turf.userData.blades; f.visible = w === 'low'; f.userData.dense(quality.level === 'alta' ? 1 : 0.65); } if (this.side) this.side.visible = w === 'low' && !this.o.near.visible; this.o.ads?.near?.(on); this.waterOn(); this.onTurn?.(w);
  }
  /** Lotação (0 a 1) e cores do anel de cima do lado S, que só existe na câmera baixa. */
  fill(f, colors) { this.o.far = f; this.far?.set(f, colors); }
  /** Campo molhado, de 0 a 1. */
  wet(k, night = 0) { this.rain = k; this.night = night; this.waterOn(); this.turf?.userData.wet(k, night); }
  waterOn() { if (this.water) this.water.visible = this.state === 'club' && !(this.rain > .025); }
  set(v) { this.forced = v === true || v === false ? v : null; if (this.forced && !this.built) this.warm(); }
  dispose() { this.dead = true; never(this.idle); this.turf?.userData.dispose(); this.onDispose?.(); }
}
