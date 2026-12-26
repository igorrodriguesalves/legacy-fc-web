// Rua do estádio: a gente (docs/RUA.md). Duas camadas, sem elenco novo:
//   Mob   a multidão: o corpo, o material e os gestos da arquibancada (crowd-mass.js) numa malha instanciada própria. Quem anda desliza no shader (aGo), sem conta por quadro.
//   Cast  oito pessoas articuladas de primeiro plano: os lugares de apoio do elenco da partida (reservas, massagista, torcedores), que nessa hora estão livres.
import * as THREE from './three.js';
import { C } from './geo.js';
import { solid } from './props.js';
import { SKINS } from './people.js';
import { HEAD, BODY, Layer, nearGeo, WEAR, HAT, CUT } from './crowd-mass.js';
import { ID, CLIPS } from './crowd-clips.js';
import { shadowPlane, LIFT } from './actors-body.js';
import { SPARE, DOC, AUX, AUX2, FAN } from './director/const.js';

const PI = Math.PI, H = PI / 2, HAIR = ['#17110d', '#2b1a10', '#0f0d0c', '#4a2c16', '#8b8580'].map(C), SKIN = SKINS.map(C), JEANS = ['#33486a', '#2b3138', '#5b5347', '#7a6a4f', '#3b4a5c', '#d9d3c6'].map(C), PLAIN = ['#e8e2d6', '#c25b4a', '#3f6f9b', '#e0b04c', '#6d8f5a', '#8a5f86', '#d98fa8'].map(C), INK = C('#23282e'), PAPER = C('#f4f1e8');

/** Sombra de sol da multidão: a mesma pessoa achatada no chão, sem escurecer duas vezes (a técnica de actors-body.js). */
function flatShadow(U, sun, alpha) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthFunc: THREE.LessDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { ...U, uSun: sun, uAlpha: alpha, uPlane: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector4() } },
    vertexShader: `${HEAD} uniform vec2 uSun; void main(){ ${BODY} vec4 w = modelMatrix*instanceMatrix*vec4(gP, 1.); float g = modelMatrix[3][1], base = (modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).y-g; vec2 q = w.xz+uSun*max(0., w.y-g); gl_Position = projectionMatrix*viewMatrix*vec4(q.x, g+${LIFT}, q.y, 1.); if (base > .5 || w.y < -9.) gl_Position = vec4(3., 3., 3., 1.); }`,
    fragmentShader: 'uniform vec4 uPlane, uView; uniform float uAlpha; void main(){ vec2 n = (gl_FragCoord.xy-uView.xy)/uView.zw*2.-1.; gl_FragDepth = clamp(-(uPlane.x*n.x+uPlane.y*n.y+uPlane.w)/uPlane.z*.5+.5, 0., 1.); gl_FragColor = vec4(.03, .05, .07, uAlpha*1.15); }',
  });
}

export class Mob {
  /** atmo: a torcida da partida (material, relógio e gestos); actors: de quem vêm o rumo e a força da sombra. */
  constructor(atmo, actors, max) {
    // A arquibancada oculta pausa seu relógio. A rua continua andando no mesmo
    // tempo da frota, sem alterar a batida ou a lotação da torcida do estádio.
    const M = atmo.mass, mat = M.mat.clone(), zero = () => new THREE.Vector4(0, 0, 0, 0);
    this.U = { ...M.U, uT: actors.time, uBeat: { value: 0 }, uIn: { value: 2 }, uP: { value: [zero(), zero(), zero()] }, uHole: { value: zero() }, uCover: { value: zero() } };
    mat.onBeforeCompile = (shader) => { M.mat.onBeforeCompile(shader); Object.assign(shader.uniforms, this.U); };
    mat.customProgramCacheKey = M.mat.customProgramCacheKey;
    this.max = max; this.L = new Layer(nearGeo(), mat, max, 'rua-gente'); this.group = new THREE.Group(); this.group.name = 'rua-multidao'; this.group.add(this.L.mesh); this.L.mesh.renderOrder = 0;
    const s = this.sh = new THREE.InstancedMesh(this.L.mesh.geometry, flatShadow(this.U, actors.U.uSun, actors.U.uAlpha), max); s.instanceMatrix = this.L.mesh.instanceMatrix; s.frustumCulled = false; s.renderOrder = 1; s.name = 'rua-gente-sombra'; s.onBeforeRender = (r, _s, c) => shadowPlane(r, c, s); this.group.add(s); this.n = 0; this.k = 0;
  }
  colors(home, away) { this.H = [solid(home.primary), solid(home.secondary)]; this.V = [solid(away.primary), solid(away.secondary)]; }
  begin(wet) { this.n = 0; this.k = 0; this.wet = wet; this.t = this.U.uT.value; }
  get left() { return this.max - this.n; }
  rnd() { const v = Math.sin(++this.k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  /** Uma pessoa. o: { x, z, y, ry, clip, sp, mir, v e len (anda `len` no rumo ry), kid, away, plain, role, s, s0 (já andou) }. */
  put(o) {
    if (this.n >= this.max) return -1; const i = this.n++, L = this.L, r = () => this.rnd(), [a, b] = o.away ? this.V : this.H, fan = !o.plain && r() < (o.club ?? 0.84), u = r(), girl = !o.kid && r() < 0.36, shirt = fan ? (u < 0.72 ? a : u < 0.9 ? b : PAPER) : PLAIN[r() * PLAIN.length | 0], rain = this.wet && r() < 0.62;
    const kid = o.kid ? 1 : 0, s = (o.s || 0.95 + r() * 0.09) * (kid ? 0.66 + r() * 0.1 : girl ? 0.95 : 1), q = { shirt, trim: fan ? (shirt === b ? a : b) : PAPER, leg: JEANS[r() * JEANS.length | 0], skin: SKIN[r() * SKIN.length | 0], hair: HAIR[r() * HAIR.length | 0], ph: r() * 6.28, side: 0, heat: 0.6, rn: r(), girth: 0.95 + r() * (girl ? 0.12 : 0.26), hip: 0.3, body: kid ? -1 : girl ? 1 : 0, yaw: 0, card: 0 };
    q.dress = (rain ? WEAR.rain : r() < 0.12 && !girl && !kid ? WEAR.tank : r() < 0.1 ? WEAR.long : WEAR.tee) + (r() < 0.42 || kid ? WEAR.shorts : 0) + (fan && r() < 0.6 ? WEAR.club : 0); if (rain) q.trim = [C('#f2d13c'), PAPER, C('#8fc3e0'), q.trim][r() * 4 | 0]; q.cut = girl ? (r() < 0.6 ? CUT.long : CUT.tail) : r() < 0.14 ? CUT.bald : r() < 0.12 ? CUT.afro : 0; if (!girl && !kid && r() < 0.3) q.cut += CUT.beard; q.hat = rain ? HAT.hood : r() < 0.26 ? HAT.cap : r() < 0.06 ? HAT.bucket : 0;
    if (o.role) Object.assign(q, o.role); const walk = o.v > 0, f = o.ry || 0; q.yaw = walk ? H : 0; L.look(i, q); if (walk) {
      // O passo da arquibancada começa com um desvio de 20 cm para sair do banco.
      // Na calçada já se anda em linha reta, junto do guarda-chuva e sem cruzar a grade.
      const lead = 0.5, a = f - H, len = o.len || 24;
      L.place(i, o.x - lead * Math.cos(a) - 0.2 * s * Math.sin(a), o.y || 0, o.z + lead * Math.sin(a) - 0.2 * s * Math.cos(a), a, s);
      L.go(i, lead - (o.s0 || 0), lead + len - (o.s0 || 0), this.t, len / o.v);
    } else { L.place(i, o.x, o.y || 0, o.z, f, s); L.show(i); }
    L.A.aNow.array[i * 4] = 0;
    const id = ID[o.clip || (walk ? 'walk' : 'idle')] ?? ID.idle; L.clip(i, id, o.mir ?? r() < 0.5, this.t, 0.02, (o.sp || 1) * (walk ? o.v / (o.clip === 'run' || o.clip === 'run-arms' ? 3.4 : o.clip === 'sad-walk' ? 0.95 : 1.3) / s : 0.9 + r() * 0.2), r()); return i;
  }
  end() { const { L } = this; L.n = L.mesh.count = this.sh.count = this.n; L.mesh.visible = this.sh.visible = this.n > 0; L.upload(); }
  dispose() { this.L.mesh.material.dispose(); this.L.dispose(); this.sh.material.dispose(); this.sh.removeFromParent(); this.group.removeFromParent(); }
}
/** Roupa de quem trabalha na rua, para a multidão. */
export const ROLE = {
  steward: { shirt: C('#f0781c'), trim: PAPER, leg: INK, dress: WEAR.tee + WEAR.club, hat: 0 }, police: { shirt: C('#39465a'), trim: C('#1d242c'), leg: C('#2a323c'), dress: WEAR.long, hat: HAT.cap, girth: 1.1, body: 0 },
  vendor: { shirt: PAPER, leg: C('#4a4640'), dress: WEAR.tee, hat: HAT.straw }, cook: { shirt: PAPER, trim: C('#c8302a'), leg: INK, dress: WEAR.tee + WEAR.club, hat: HAT.cap },
};
void CLIPS;

/** Lugares de apoio do elenco, na ordem de uso. */
const SEATS = [FAN, FAN + 1, FAN + 2, AUX, AUX2, DOC, SPARE, SPARE + 1, SPARE + 2];
export class Cast {
  constructor(m) { this.m = m; this.used = []; this.o = {}; }
  /** Próximo lugar livre, vestido e posto em (x, z). look: opções de setLook; o: { st, so, prop, po, go: [x, z, v], act, y }. */
  add(look, x, z, f = 0, o = {}) {
    const A = this.m.actors, i = SEATS.find((k) => !this.used.includes(k) && this.m.D.P[k]?.out !== false); if (i === undefined || !A.setStance) return -1; this.used.push(i); A.setProp?.(i, 'none'); A.setLook(i, { hair: '#1b1512', skin: SKINS[(i * 5 + this.used.length) % 6], ...look }); A.setBase?.(i, o.y ?? null); A.setActive(i, true); A.setStance(i, 'play', {}); A.place(i, x, z, f); if (o.st) { A.setStance(i, o.st, { fade: 0.01, ...(o.so || {}) }); if (A.a?.[i]) { A.a[i].sw = 1; A.a[i].st0 = o.st; } } if (o.prop) A.setProp?.(i, o.prop, o.po || {}); if (o.go) A.goTo(i, o.go[0], o.go[1], { speed: o.go[2] || 1.25 }); if (o.act) A.act(i, o.act, o.ao || {}); return i;
  }
  get A() { return this.m.actors; }
  /** Meio segundo de passos antes do corte: ninguém começa a andar parado. */
  warm(t = 0.5) { for (let k = Math.round(t * 30); k-- > 0;) this.m.actors.update(1 / 30); }
  clear() { const A = this.m.actors; for (const i of this.used) { A.halt?.(i); A.lookAt?.(i, null); A.setStance?.(i, 'play', {}); A.setProp?.(i, 'none'); A.setBase?.(i, null); A.setActive(i, false); } this.used.length = 0; }
}
