// Rua do estádio em dia de jogo (docs/RUA.md): a chegada da torcida, o ônibus do time, a catraca e a saída. Quem pede cada plano são os roteiros de
// matchday-scenes.js, por matchday.js; aqui se monta o cenário (street-set.js), se põe a gente (street-folk.js) e o que anda (street-things.js), e se devolve a câmera.
// Enquanto a rua está no quadro, o estádio, o lote e a cidade não são desenhados: o plano custa menos que o jogo. Nada disto existe até a partida que vai usá-lo.
// Se qualquer coisa falhar, a rua se desliga sozinha e a partida começa como sempre.
import * as THREE from './three.js';
import { cityMaterial } from './city-mesh.js';
import { buildSet } from './street-set.js';
import { Mob, Cast, ROLE } from './street-folk.js';
import { Fleet, Glow, streetUniforms } from './street-things.js';
import { arrivalPlan, exitPlan } from './street-plan.js';
import { STADIUM } from './layout.js';
import { quality } from './quality.js';

const PI = Math.PI, H = PI / 2, FLOOR = 0.1, WHITE = '#efeadd', KEEP = new Set(['ceu', 'city-sky', 'chuva', 'pingos', 'respingo']), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const CROWD = [46, 96, 150], RICH = { alta: 1, media: 0.72, baixa: 0.4 };
const hex = (c) => (typeof c === 'string' ? c : `#${new THREE.Color(...c).getHexString()}`);

export class Street {
  /** m: a partida (Match). */
  constructor(m) { this.m = m; this.root = new THREE.Group(); this.root.name = 'rua-do-estadio'; this.root.position.set(STADIUM.x, FLOOR, STADIUM.z); this.root.visible = false; this.world = m.group.parent; this.world.add(this.root); this.set = null; this.key = ''; this.on = null; this.hid = []; this.stood = []; this.acts = []; this.t = 0; this.dead = false; this.gl = null; this.warm = 0; this.seen = null; }
  get time() { return this.m.actors.time; }
  /** Quem manda em casa: cores e nome do dono do estádio. Fora de casa a rua não aparece. */
  look() { const s = this.m.state, c = s.club; return { primary: hex(c.colors.primary), secondary: hex(c.colors.secondary) }; }
  brands() { const S = this.m.state?.sponsors?.slots, L = []; if (S && typeof S === 'object') for (const d of Object.values(S).flat()) { const b = d?.covered ? null : d?.brand, t = b && String(b.short || b.name || '').toUpperCase().slice(0, 14); if (t && !L.some((q) => q.short === t)) L.push({ short: t, c: b.colors?.primary }); } return L; }

  // ---------- montagem ----------
  /** Monta o que esta partida vai precisar, uma vez, e pede um quadro invisível para os shaders ficarem prontos antes do corte. */
  build() {
    const s = this.m.state, lv = clamp(Math.round(this.m.level || 0), 0, 6), fine = quality.near > 0, L = this.look(), key = [lv, L.primary, L.secondary, s.club.short, s.club.name, fine].join('|'); if (this.set && key === this.key) return true; this.drop(); const atmo = this.m.atmo, A = this.m.actors; if (!atmo?.mass?.U || !A?.U?.uSun) return false;
    const t0 = performance.now(), glow = atmo.sky?.glow || atmo.opts?.sky?.glow || { value: 0 }, U = this.U = streetUniforms(A.time, glow); this.glowK = glow; U.uNear.value = fine ? 1 : 0; if (!fine) U.uCells.value.fill(0); const S = this.set = buildSet(lv, L, { name: s.club.name, short: s.club.short, brands: this.brands(), fine, F: 0.75 }); this.key = key; this.lv = lv; this.tier = S.tier; U.uSigns.value = S.letters.tex;
    this.solid = cityMaterial(U, false, { close: true });
    const compile = this.solid.onBeforeCompile;
    this.solid.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('c = mix(c, k, a); }', 'c = mix(c, k, a); cityGlow += c * uGlow * vec3(.39, .34, .27); }');
    };
    this.solid.customProgramCacheKey = () => 'rua-letreiros';
    const g = this.mesh = new THREE.Mesh(S.geometry, this.solid); g.name = 'rua-cenario'; g.castShadow = g.receiveShadow = true; g.frustumCulled = false; g.onBeforeRender = (r) => { if (!this.gl) { this.gl = r; U.uMsaa.value = r.getContext()?.getContextAttributes?.()?.antialias === false ? 0 : 1; } }; this.root.add(g);
    const uv = (w, ar) => S.letters.uv(w, '', ar), sh = String(s.club.short || 'FC').toUpperCase(); this.max = Math.round(CROWD[S.tier] * (RICH[quality.level] ?? 0.7)); this.mob = new Mob(atmo, A, this.max + 26); this.mob.colors(s.club.colors, this.rival()); this.root.add(this.mob.group); this.fleet = new Fleet(this.root, U, A, { c1: L.primary, c2: L.secondary, route: uv(sh, 4.6), side: uv(String(s.club.name || sh).toUpperCase(), 8), plate: uv(sh, 4) }); this.lights = new Glow(this.root, A.time, glow); this.cast = new Cast(this.m);
    this.warm = 2; this.ms = Math.round(performance.now() - t0); return true;
  }
  rival() { const s = this.m.state, id = s.match?.isHome === false ? s.match.homeId : s.match?.awayId; return s.teams?.find((t) => t.id === id)?.colors || { primary: '#b3262e', secondary: '#f5f1e6' }; }
  drop() { this.hide(); this.mob?.dispose(); this.fleet?.dispose(); this.lights?.dispose(); this.mesh?.geometry.dispose(); this.mesh?.removeFromParent(); this.solid?.dispose(); this.set?.letters.tex.dispose(); this.U?.zero.dispose(); this.set = this.mob = this.fleet = this.lights = this.mesh = this.solid = this.cast = this.U = null; this.key = ''; }

  // ---------- planos ----------
  /** O que esta partida mostra antes de a bola rolar: { beats, T, big } ou null. */
  arrival(o = {}) { const p = arrivalPlan(this.m.state, o); if (!p || !this.build()) return null; return p; }
  leaving(o = {}) { const p = exitPlan(this.m.state, o); if (!p || !this.build()) return null; return p; }
  /** Entra num plano: 'street', 'bus', 'gates' ou 'leave'. Devolve a câmera ({ eye, see, fov, m, T, near, cue }) em coordenadas do gramado, ou null. */
  show(k, o = {}) {
    if (this.dead || !this.set) return null; const first = !this.on; if (first) this.clearStage(); this.on = k; this.t = 0; this.acts.length = 0; this.tick = null; this.root.visible = true; this.root.scale.setScalar(1); this.night = this.glowK.value > 0.35; this.wet = (this.m.actors.art?.wet || 0) > 0.12 || (this.U && this.rainy()); if (this.m.dog) this.m.dog.group.visible = false; this.cast.clear(); this.mob.begin(this.wet); this.fleet.begin(); this.lights.begin(); this.common();
    const q = this[k](o); this.cast.warm(0.45); this.mob.end(); this.fleet.end(); this.lights.end(); this.refresh(); return q;
  }
  rainy() { const r = this.world.children.find((c) => c.name === 'chuva'); return !!r?.visible; }
  /** Sai da rua: tudo o que estava no quadro volta exatamente como estava. */
  hide() {
    if (!this.on) return; this.on = null; this.tick = null; this.acts.length = 0; this.cast?.clear(); this.root.visible = false; for (const o of this.hid) o.visible = true; this.hid.length = 0; for (const i of this.stood) this.m.actors.setActive(i, true); this.stood.length = 0; if (this.sideline && this.m.side === this.sideline) this.sideline.on = true; this.sideline = null; if (this.sun) { this.sun.shadow.normalBias = this.bias; this.sun = null; } if (this.dogAt) { const d = this.m.dog; d.place(...this.dogAt.p); d.setPose(this.dogAt.pose); d.group.visible = this.dogAt.on; this.dogAt = null; } this.refresh();
  }
  refresh() { if (this.gl) this.gl.shadowMap.needsUpdate = true; }
  clearStage() {
    const m = this.m; for (const o of this.world.children) if (o !== m.group && o !== this.root && !o.isLight && o.visible && !KEEP.has(o.name) && (o.isMesh || o.isPoints || o.isGroup)) { o.visible = false; this.hid.push(o); } for (const o of m.group.children) if (o !== m.actors.group && o !== m.dog?.group && o.visible) { o.visible = false; this.hid.push(o); }
    // O corte da TV não pode recolocar o mascote e os gandulas no meio da pista.
    this.sideline = m.side?.on ? m.side : null; if (this.sideline) this.sideline.on = false;
    const A = m.actors; for (let i = 0; i < A.count; i++) if (A.get(i).active) { A.setActive(i, false); this.stood.push(i); } const d = m.dog; if (d) this.dogAt = { p: [d.x, d.z, d.f], pose: d.pose, on: d.group.visible }; const sun = this.world.children.find((o) => o.isDirectionalLight && o.castShadow); if (sun) { this.sun = sun; this.bias = sun.shadow.normalBias; sun.shadow.normalBias = 0.07; }
  }
  at(t, fn) { this.acts.push([t, fn]); }
  /** Uma vez por partida, cedo: monta a rua se este jogo vai mostrá-la. A saída, que depende do placar, se prepara no intervalo. */
  ahead() {
    const m = this.m, q = m.state?.match, k = q && m.active ? `${q.homeId}|${q.awayId}|${q.round}|${m.state.season?.number}` : ''; if (k !== this.seen) { this.seen = k; this.late = false; if (k && !(q.minute > 0) && m.pace === 1 && m.scenes && arrivalPlan(m.state, { calm: !!m.reduced })) this.build(); }
    if (k && !this.late && m.D.over === 'halftime' && m.pace === 1 && m.scenes) { this.late = true; if (exitPlan({ ...m.state, match: { ...q, score: [1, 0] } })) this.build(); }
  }
  update(dt) {
    if (this.dead) return; if (!this.on) this.ahead(); if (this.warm > 0 && this.set && !this.on) { this.warm--; this.root.visible = this.warm > 0; this.root.scale.setScalar(1e-4); } // um quadro minúsculo: os shaders compilam aqui, não no corte
    if (!this.on) return; this.t += dt; for (let i = this.acts.length - 1; i >= 0; i--) if (this.t >= this.acts[i][0]) { const [, fn] = this.acts[i]; this.acts.splice(i, 1); fn(); } this.tick?.(this.t, dt); this.mob.U.uBeat.value = this.mob.U.uT.value * 2.1; this.lights.night();
  }
  dispose() { if (this.dead) return; this.drop(); this.dead = true; this.root.removeFromParent(); }

  // ---------- o que existe em todo plano ----------
  R(a, b) { return a + this.mob.rnd() * (b - a); }
  common() {
    const S = this.set, L = this.lights, night = this.night; for (const [x, y, z, s, k] of S.lamps) { L.add(x, y, z, k ? s : s * 1.5, k === 1 ? '#dfe9ff' : '#ffcf8a', 0); if (!k) L.spot(x, z + 0.4, 5.2, '#ffb866', 0.5); } for (const [x, y, z, s] of S.fire) { L.add(x, y + 0.05, z, s * 0.55, '#ff7a2a', 1); L.spot(x, z + 0.6, 3.4, '#ff8a3a', 0.6); } if (this.tier) { const g = S.P.gate; for (let x = -g + 1; x <= g; x += 2.2) L.spot(x, S.P.front + 1.4, 3.4, '#ffd9a0', 0.27); } else if (night) for (const x of [-9, -2, 4, 10]) { L.add(x, 3.6, S.P.front + 0.2, 1.5, '#ffcf8a', 0); L.spot(x, S.P.front + 1.8, 4.8, '#ffb866', 0.5); }
    for (const [x, y, z] of S.smoke) this.fleet.smoke(x, y, z, night ? '#7f8290' : '#efeae0', { n: y > 3 ? 4 : 5, h: y > 3 ? 4 : 2.6, s: y > 3 ? 0.4 : 0.1 }); for (const p of S.seats) if (this.mob.left > 40 && p.sit) this.mob.put({ x: p.x, z: p.z, ry: p.f, y: 0, clip: ['sit-drink', 'sit-talk', 'sit-listen'][this.mob.n % 3], club: 0.7 });
    if (this.tier) { const every = [0, 2, 3][this.tier]; for (let i = 0; i < S.top.length; i += every) { const [x, y, z] = S.top[i]; if (x < -34 || this.mob.left < 60) continue; this.mob.put({ x: x + this.R(-0.3, 0.3), y, z, ry: this.R(-0.6, 0.6) + (i % 4 ? 0 : PI), clip: ['wave', 'lean', 'talk', 'applaud-up', 'idle'][i % 5] }); } }
  }
  /** Gente andando numa faixa: n pessoas entre x0 e x1, no rumo f (0 = para a câmera, π/2 = para +x), por `len` metros. */
  flow(n, x0, x1, z0, z1, f, o = {}) {
    const lanes = f === 0 || f === PI ? this.set.P.lanes : null;
    if (lanes) n = Math.min(n, lanes.length * Math.max(1, Math.ceil((z1 - z0) / 1.08)));
    for (let i = 0; i < n && this.mob.left > 0; i++) {
      const fast = o.party && i % 5 === 0, v = (fast && !lanes ? 2.4 : this.R(1.12, 1.33)) * (o.k || 1);
      const kid = this.R(0, 1) < (o.kids ?? 0.1), fraction = (i + this.R(0.28, 0.72)) / n;
      const x = lanes ? lanes[i % lanes.length] : x0 + (x1 - x0) * fraction;
      const z = lanes ? z0 + Math.floor(i / lanes.length) * 1.08 + this.R(0, 0.18) : z0 + (z1 - z0) * ((i * 0.618) % 1);
      const s = this.mob.put({ x, z, ry: f, v, len: o.len || 26, kid, clip: o.clip || (fast && !lanes ? 'run-arms' : 'walk'), plain: o.plain });
      if (s >= 0 && this.wet && i % 4 === 1 && !kid && !lanes) this.fleet.walk('umbrella', x, z, f, v, ['#2b3138', '#b5463a', '#3f6f9b', '#e0b04c'][(i >> 2) % 4]);
    }
  }
  /** Rodinha de conversa. */
  knot(x, z, n, o = {}) { const L = o.clips || ['talk', 'listen', 'drink', 'hips', 'eat', 'pockets']; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + x, r = 0.55 + n * 0.05; this.mob.put({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, ry: a + PI, clip: L[(i + Math.abs(x | 0)) % L.length], ...o.who }); } }
  /** Colada no meio-fio, de frente para a rua, em festa. */
  curb(n, x0, x1, z, f, clips, o = {}) { for (let i = 0; i < n && this.mob.left > 0; i++) this.mob.put({ x: x0 + (x1 - x0) * (i + 0.5) / n + this.R(-0.2, 0.2), z: z + (i % 2 ? 0.55 : 0) * (f ? 1 : -1) * -1 + this.R(-0.12, 0.12), ry: f + this.R(-0.3, 0.3), clip: clips[i % clips.length], sp: 1, kid: i % 9 === 4, ...o }); }
  /** Pai com a criança nos ombros, andando no rumo de (x1, z1). */
  father(x, z, x1, z1, v = 1.1) { const c1 = this.look().primary, c2 = this.look().secondary, f = Math.atan2(x1 - x, z1 - z), a = this.cast.add({ outfit: 'casual', shirt: c1, pants: true, shorts: '#33486a', build: 1.08, belly: 1.1, cap: c2, beard: true }, x, z, f), b = this.cast.add({ outfit: 'kid', shirt: c2, shorts: '#f4f4ef', socks: WHITE, scale: 0.6, cap: c1 }, x, z, f); if (a < 0 || b < 0) return; const A = this.m.actors; A.setStance(a, 'sh-carry', { mate: b, fade: 0.01 }); A.setStance(b, 'sh-ride', { on: a, fade: 0.01 }); for (const i of [a, b]) if (A.a?.[i]) A.a[i].sw = 1; A.goTo(a, x1, z1, { speed: v }); }
  /** Torcedor com a bandeira no ombro, andando. */
  flagman(x, z, x1, z1, v = 1.25, look = {}) { const c = this.look(); return this.cast.add({ outfit: 'casual', shirt: c.primary, pants: false, shorts: '#e9e4d8', ...look }, x, z, Math.atan2(x1 - x, z1 - z), { prop: 'flag', po: { color: c.primary, color2: c.secondary }, go: [x1, z1, v] }); }
  /** O caramelo de olho no espetinho. */
  dog(x, z, f) { const d = this.m.dog; if (!d) return; d.group.visible = true; d.place(x, z, f); d.setPose('sit'); d.sit = 1; d.lie = 0; d.update(0.01); }
  grillMan(x, z, f) { const i = this.cast.add({ outfit: 'casual', shirt: '#f4f1e8', pants: true, shorts: '#3b4046', cap: '#c8302a', belly: 1.35, build: 1.08 }, x, z, f, { st: 'serve' }); return i; }
  cam(eye, see, o = {}) { return { eye, see, fov: [14, 64], m: [0.03, 0.05], ...o }; }
  /** Olho que caminha de a para b durante T segundos. */
  glide(a, b, T) { const e = [0, 0, 0], calm = !!this.m.reduced; return (t) => { const u = calm ? 0.4 : ease(t / T * 0.92 + 0.04); for (let k = 0; k < 3; k++) e[k] = a[k] + (b[k] - a[k]) * u; return e; }; }

  // ---------- 1. a rua ----------
  street() {
    const { P } = this.set, T = this.tier, F = this.fleet, M = this.mob, c = this.look(), y = this.lv ? -0.12 : -0.05, lane = (P.r0 + P.r1) / 2;
    if (T === 0) {
      this.flow(Math.round(this.max * 0.3), -34, -3, -4.2, -2.35, H, { len: 22, kids: 0.2 }); this.flow(6, -30, 0, P.r1 + 0.4, P.r1 + 1.6, H, { len: 20 }); this.knot(-10.6, -5, 4); this.knot(6.2, -6.2, 3, { clips: ['eat', 'drink', 'talk'] }); this.knot(-1.4, P.front + 1.8, 3); M.put({ x: 3.1, z: P.front + 0.7, ry: 0, clip: 'sit', role: ROLE.vendor });
      F.go('sound', -11.5, 1.4, 1, 0, 2.6, '#d9b04a', y); F.go('bike', 1.6, 0.2, 1, 0, 2.9, c.primary, y); F.go('bike', -5.5, 3.0, 1, 0, 2.7, c.primary, y); F.go('bike', -30, 0.4, 1, 0, 3.0, c.primary, y); if (this.lv < 1) F.go('cart', -29, 3.6, 1, 0, 1.3, c.primary, y); else F.go('moto', -34, 3.4, 1, 0, 4.2, '#c8402f', y);
      this.father(2.6, -3.7, 9.6, -2.7, 1.05); this.flagman(-1.8, -2.7, 9, -1.7, 1.2); this.grillMan(8.35, -5.95, -0.42); this.dog(7.0, -4.3, 2.6); this.cast.add({ outfit: 'casual', shirt: c.secondary, cap: c.primary, belly: 1.3 }, 7.6, -4.0, 2.5, { st: 'queue-wait' });
      return this.cam(this.glide([15.2, 2.25, 3.5], [14.2, 2.95, 3.0], 2.3), [[-15, 0, 3.6], [-15, 4.2, -8], [3.5, 0.1, -9.5], [3.5, 3.4, -10], [8.4, 0.2, -5.2]], { cue: { what: 'street', near: 0.75 } });
    }
    const n = this.max - M.n; this.flow(Math.round(n * 0.44), -46, -4, -4.5, -2.35, H, { len: 30 }); this.flow(Math.round(n * 0.12), -44, 2, P.r1 + 0.5, P.r1 + 2.6, H, { len: 26 }); this.flow(Math.round(n * 0.07), -6, 6, -5.6, -3.4, PI, { len: 9 }); for (const [x, z, k] of [[-11.5, -6.6, 4], [-16.6, -7.4, 5], [5.6, -7.2, 4], [-22.5, -8, 4], [-28, -5.6, 5]]) this.knot(x, z, k); this.knot(7.2, -4.0, 3, { clips: ['eat', 'eat', 'drink'] });
    M.put({ x: -9.6, z: -5.5, ry: 0.3, clip: 'hail', role: ROLE.vendor }); M.put({ x: -14.8, z: -5.9, ry: 0.35, clip: 'sell', role: ROLE.cook });
    F.go('fan', 2, lane - 1.5, 1, 0, 2.2, T > 1 ? '#e8e5de' : '#b5463a', y); F.go('truck', -7, lane - 1.4, 1, 0, 2.2, c.primary, y); F.go('van', -14, lane - 1.5, 1, 0, 2.2, '#e8e5de', y); F.go('fan', -22, lane - 1.5, 1, 0, 2.2, '#3f6f9b', y); F.go('fan', 7, lane + 1.7, -1, 0, 3.4, '#c3c7c9', y); F.go('moto', -3.4, lane + 0.2, 1, 0, 4.4, '#c8402f', y); F.go('fan', -26, lane + 1.7, -1, 0, 3.4, '#5f7f5a', y);
    if (T > 1) for (const [x, z] of [[-3, -3.0], [-5.6, -2.6]]) F.go('horse', x - 4, z, 1, 0, 1.15, '#ffffff', 0.0);
    this.father(3.0, -3.9, 10.5, -3.0, 1.05); this.flagman(0.2, -5.2, 9, -4.0, 1.25); this.flagman(-3.6, -3.0, 7, -2.2, 1.3, { shirt: c.secondary }); this.grillMan(9.0 + (T > 1 ? 3.2 : 0), T > 1 ? -7.2 : -5.8, -0.5); this.dog(T > 1 ? 10.8 : 7.7, T > 1 ? -5.4 : -3.9, 2.4); const gx = T > 1 ? 11.6 : 8.2; this.cast.add({ outfit: 'casual', shirt: c.secondary, cap: c.primary, belly: 1.25 }, gx, -4.3, 2.7, { st: 'queue-wait' });
    // Cambista: boné baixo, jaqueta fechada no calor, "ingresso, ingresso" de lado.
    const k = this.cast.add({ outfit: 'casual', shirt: '#3b4046', pants: true, shorts: '#2b2f33', cap: '#1d2227', longSleeve: true }, 5.6, -5.4, -1.2, { st: 'talk' }); if (k >= 0) this.at(0.5, () => this.m.actors.act(k, 't-tell', {}));
    return T > 1 ? this.cam(this.glide([18.8, 2.5, 4.8], [17.8, 3.6, 4.3], 2.3), [[-22, 0, 5], [-20, 14.5, -11], [4, 0, -9.5], [4, 10, -11], [10, 0.4, -5.4]], { cue: { what: 'street', near: 1 } }) : this.cam(this.glide([16.2, 2.1, 4.1], [15.2, 3.0, 3.6], 2.3), [[-20, 0, 4.4], [-17, 8.6, -9.5], [2.6, 0, -9.6], [2.6, 7.4, -10.6], [8.6, 0.3, -5.2]], { cue: { what: 'street', near: 0.9 } });
  }

  // ---------- 2. o ônibus do time ----------
  bus() {
    const { P } = this.set, T = this.tier, F = this.fleet, M = this.mob, c = this.look(), y = this.lv ? -0.12 : -0.05, z = P.r0 + 1.55, stop = 1.5, from = T ? -15.5 : -12, party = ['jump', 'wave', 'jump-fist', 'applaud-up', 'roar', 'film-up', 'hail', 'jump', 'sky', 'spin-shirt'];
    // A escolta segue o mesmo traçado alguns metros à frente. A aproximação termina
    // paralela ao meio-fio, desacelerando até parar sem passar por cima das bicicletas.
    const convoy = [], add = (kind, dx, dz, color) => convoy.push({ kind, i: F.go(kind, from + dx, z + dz, 1, 0, 0, color, y), dx, dz });
    add(T ? 'bus' : 'truck', 0, 0, c.primary);
    if (T > 1) for (const dz of [-0.62, 1.05]) add('moto', 6.5, dz, '#e8e5de');
    if (!T) { add('bike', 4.1, -0.42, c.primary); add('bike', -4.2, 0.7, c.primary); }
    const D = stop - from, lateral = T ? 2.35 : 1.85, half = T ? 3.95 : 2.65;
    const see = [[0, 0, 0], [0, 3.8, 0], [0, 0, 0], [0, T ? 4.4 : 3.6, 0]];
    this.tick = (t) => {
      const u = clamp(t / 2.28, 0, 1), s = D * u * (2 - u);
      for (const car of convoy) {
        const p = clamp((s + car.dx) / D, 0, 1), x = from + s + car.dx, zz = z + lateral * (1 - ease(p)) + car.dz;
        F.drive(car.kind, car.i, s, x, zz, -6 * lateral * p * (1 - p) / D);
        if (car.dx) continue;
        see[0][0] = see[1][0] = x - half; see[0][2] = see[1][2] = zz + 1.8;
        see[2][0] = see[3][0] = x + half; see[2][2] = see[3][2] = zz - 2.8;
      }
    };
    this.tick(0);
    const n = this.max - M.n, near = P.r0 - 0.8; this.curb(Math.round(n * 0.36), -20, 5.5, near, 0, party); this.curb(Math.round(n * 0.18), -22, 3, near - 1.35, 0, party); this.curb(Math.round(n * 0.2), -24, 0, P.r1 + 1.25, PI, party); this.flow(Math.round(n * 0.12), -26, -8, P.front + 2, -5, H, { len: 14, party: true });
    // Sinalizador na mão de quem está no meio-fio: fumaça nas cores da casa.
    const k = T > 1 ? 8 : T ? 4 : 2; for (let q = 0; q < k; q++) { const side = q % 2, x = -15 + q * (T > 1 ? 2.6 : 4.6), zz = side ? P.r1 + 0.9 : near - 0.1, col = q % 4 < 2 ? c.primary : c.secondary; M.put({ x, z: zz, ry: side ? PI : 0, clip: 'sing-arm', mir: false }); F.smoke(x, 2.35, zz, col, { n: 8, h: 4.6, v: 0.34, s: 1.5 }); this.lights.add(x + 0.1, 2.25, zz, 1.5, '#ff6a4a', 1); this.lights.spot(x, zz, 4.5, '#ff5a3a', 0.8); }
    const a = this.flagman(3.4, near + 0.1, 3.5, near + 0.15, 0.01, { shirt: c.secondary }), b = this.flagman(-3.2, near + 0.05, -3.1, near + 0.1, 0.01), A = this.m.actors; for (const q of [a, b]) if (q >= 0) { A.halt(q); A.place(q, q === a ? 3.6 : -3.0, near - 0.1, 0.5); A.setStance(q, 'wave', { fade: 0.01 }); } const d = this.cast.add({ outfit: 'casual', shirt: c.primary, pants: true, shorts: '#33486a', belly: 1.3, hair: '#8b8580' }, 5.2, near - 0.1, -0.7, { st: 'party' }); void d; this.father(6.6, near - 0.6, 6.7, near - 0.55, 0.01);
    return this.cam(this.glide(T ? [8.3, 1.45, 4.4] : [6.8, 1.4, 4.7], T ? [9.45, 2.3, P.r1 - 0.12] : [6.9, 2, 5.15], 2.3), see, { m: [0.08, 0.08], cue: { what: 'horns', near: T ? 0.8 : 0.5 } });
  }

  // ---------- 3. a catraca ----------
  gates() {
    const { P } = this.set, T = this.tier, F = this.fleet, M = this.mob, c = this.look(), Z = P.front + (T > 1 ? 1.0 : 0.2), roll = [];
    if (T === 0) {
      this.queue(P.lanes[0] - 0.3, P.front + 0.6, 7, 0.95); this.flow(8, -14, -3, P.front + 1.6, -4, H, { len: 14, kids: 0.25 }); this.knot(-6.2, P.front + 2.2, 4); this.knot(7, P.front + 2.6, 3, { clips: ['eat', 'drink', 'talk'] }); M.put({ x: 2.95, z: P.front + 0.75, ry: 0, clip: 'sit', role: ROLE.vendor }); for (const x of [-12, -10.8, 6.6, 8]) M.put({ x, z: P.front + 0.55, ry: PI, clip: x % 2 ? 'lean' : 'cling' });
      const g = this.cast.add({ outfit: 'casual', shirt: '#f4f1e8', pants: true, shorts: '#5b5347', cap: c.primary, hair: '#8b8580', belly: 1.25 }, 1.55, P.front + 1.2, -1.3, { st: 'queue-wait' }); if (g >= 0) this.at(0.7, () => this.m.actors.act(g, 'wave-on', { toward: { x: -1, z: P.front } })); this.father(-3.4, -6.2, 0.1, P.front + 2.4, 1.0); this.flagman(-5.2, -5.0, -0.8, P.front + 2.6, 1.15); this.dog(3.9, P.front + 2.4, 0.6);
      return this.cam(this.glide([4.8, 1.7, -1.6], [4.1, 2.25, -2.3], 2.1), [[-3.9, 0, P.front + 2.6], [-3.9, 3.9, P.front], [3.7, 0, P.front + 2.8], [2.6, 3.8, P.front]], { cue: { what: 'gates', near: 0.7 } });
    }
    const last = P.lanes.at(-1), next = P.lanes.at(-2), pace = 0.74, gap = 0.92;
    for (const x of P.lanes) {
      const i = F.fix('rotor', x - 0.62, Z + 0.1, 0.4 + x, [1, 1, 1], 0), lead = this.R(0.72, 1.05);
      roll.push([i, 0.4 + x, (lead - 0.4) / pace, gap / pace]);
      this.queue(x, Z + lead, T > 1 ? 10 : 9, gap, x === last || x === next ? 5 : -1);
      M.put({ x, z: Z - 1, ry: PI, v: 0.9, len: 7 }); M.put({ x, z: Z - 3.4, ry: PI, v: 1.2, len: 6 });
    }
    this.tick = (t) => { for (const [i, a, t0, dt] of roll) { const n = Math.max(0, (t - t0) / dt), k = Math.floor(n), u = ease(clamp((n - k) * 1.7, 0, 1)); F.turn('rotor', i, a - (k + u) * PI * 2 / 3); } };
    const e = P.gate + 1.6; this.flow(Math.round((this.max - M.n) * 0.4), -24, -P.gate - 4.15, -4.25, -2.9, H, { len: 22 }); this.knot(e + 2.4, P.front + 3.4, 4); this.knot(-e - 3, P.front + 3.2, 5); this.knot(e + 5.4, P.front + 2.2, 3); for (const x of T > 1 ? [-9.65, 9.65] : [-4.22, 4.22]) M.put({ x, z: Z + 1.85, ry: 0, clip: 'cross', role: ROLE.steward }); for (let i = 0; i < 5; i++) M.put({ x: 10.4 + i * 0.85, z: P.front + 2.3 + (i % 2) * 0.15, ry: PI, clip: i % 2 ? 'peek' : 'pockets' });
    const s = this.cast.add({ outfit: 'staff', shirt: '#2b3138', shorts: '#23282e', pants: true, cap: '#1d2227', vest: '#f0801f', build: 1.1 }, P.lanes.at(-1) + 1.3, Z + 1.1, -0.7, { st: 'play' }); if (s >= 0) this.at(0.6, () => this.m.actors.act(s, 'wave-on', { toward: { x: 0, z: Z - 3 } })); this.father(last, Z + 5.8, last, Z + 2.2, pace); this.flagman(next, Z + 5.8, next, Z + 2.2, pace); const w = this.cast.add({ outfit: 'casual', shirt: c.secondary, shorts: '#33486a', pants: true, hairStyle: 'long' }, last + 0.85, Z + 4.2, PI + 0.5, { st: 'play' }); if (w >= 0) this.at(0.35, () => this.m.actors.act(w, 'ticket-up', {}));
    return T > 1 ? this.cam(this.glide([11.4, 2.65, 0.2], [10.3, 3.3, -0.6], 2.1), [[-6.4, 0, P.front + 1], [-6.4, 9.6, P.front + 2.4], [6.6, 0, P.front + 3], [6.6, 9.6, P.front + 2.4]], { cue: { what: 'gates', near: 1 } }) : this.cam(this.glide([5.4, 2.1, -1.3], [4.5, 2.8, -2.0], 2.1), [[-3.6, 0, P.front + 0.6], [-3.6, 5.9, P.front + 1], [2.6, 0, P.front + 2.6], [3.4, 5.9, P.front + 1]], { cue: { what: 'gates', near: 0.9 } });
  }
  /** Fila indiana em x, da catraca para trás, dando um passo de cada vez. */
  queue(x, z, n, gap, reserved = -1) {
    for (let i = 0; i < n && this.mob.left > 0; i++) {
      if (i === reserved) continue; // pai com a criança ou torcedor com a bandeira
      this.mob.put({ x: x + this.R(-0.06, 0.06), z: z + i * gap, ry: PI, kid: i % 8 === 5, v: 0.74, len: 3.2 });
    }
  }

  // ---------- 4. a saída ----------
  leave(o = {}) {
    const { P } = this.set, T = this.tier, F = this.fleet, M = this.mob, c = this.look(), y = this.lv ? -0.12 : -0.05, lane = (P.r0 + P.r1) / 2, mood = o.mood || 'plain', win = mood === 'win', sad = mood === 'sad', n = this.max - M.n, Z = P.front;
    const out = (k, a, b, x0, x1, f, q = {}) => this.flow(Math.round(n * k), x0, x1, a, b, f, { kids: 0.12, ...q }); if (win) { out(0.3, -4.8, -2.4, -14, 6, -H, { len: 18, party: true }); out(0.18, Z + 0.4, Z + 5.2, -P.gate, P.gate, 0, { len: 9, party: true }); this.curb(Math.round(n * 0.16), -16, 5, P.r0 - 0.7, 0, ['jump', 'wave', 'jump-fist', 'applaud-up', 'hug', 'roar']); this.knot(-7, -5.4, 5, { clips: ['hug', 'jump', 'roar-up'] }); this.knot(2.5, -5.8, 4, { clips: ['jump-turn', 'hug', 'applaud-up'] }); }
    else { const w = { clip: sad ? 'sad-walk' : 'walk', k: sad ? 0.74 : 0.95 }; out(sad ? 0.3 : 0.34, -4.4, -2.2, -16, 5, -H, { ...w, len: 16 }); out(0.16, Z + 0.4, Z + 5.2, -P.gate, P.gate, 0, { ...w, len: 8 }); out(0.12, -5.4, -4.7, 0, 10, H, { ...w, len: 14 }); this.knot(-9, -5.6, 3, { clips: sad ? ['shake-head', 'down', 'pockets'] : ['talk', 'listen', 'drink'] }); if (sad) this.knot(3.4, -6.6, 2, { clips: ['shoulder-pat', 'down'] }); }
    if (win) { F.go('fan', -4, lane - 1.5, 1, 0, 2.0, '#e8e5de', y); if (T) F.go('truck', -13.5, lane - 1.5, 1, 0, 2.0, c.primary, y); F.go('fan', 3, lane + 1.6, -1, 0, 2.2, '#b5463a', y); F.go('moto', -20, lane, 1, 0, 3.8, '#c8402f', y); if (!T) F.go('sound', -14, lane - 1.2, 1, 0, 1.8, '#d9b04a', y); for (let q = 0; q < (T > 1 ? 5 : T ? 3 : 1); q++) { const x = -12 + q * 4.4; F.smoke(x, 2.3, P.r0 - 0.9, q % 2 ? c.secondary : c.primary, { n: 7, h: 4.4, v: 0.32, s: 1.3 }); this.lights.add(x, 2.2, P.r0 - 0.9, 1.4, '#ff6a4a', 1); } this.flagman(4.8, -3.2, -2, -2.8, 1.5); this.flagman(1.4, -4.4, -6, -3.4, 1.6, { shirt: c.secondary }); this.father(6.4, -4.0, 0, -3.4, 1.15); }
    else { F.go('fan', -16, lane - 1.5, 1, 0, 2.4, '#8d9494', y); if (T) F.go('van', 6, lane + 1.6, -1, 0, 2.8, '#c3c7c9', y); const s = this.cast.add({ outfit: 'casual', shirt: c.primary, shorts: '#33486a', pants: true, cap: false }, 5.4, P.r0 + 0.12, 0.25, { st: sad ? 'sit-low' : 'play', so: sad ? { height: 0.3 } : {} }); void s; const a = this.cast.add({ outfit: 'casual', shirt: c.secondary, shorts: '#3b4046', pants: true }, 2.2, -4.2, -1.4, { go: [-4, -3.8, sad ? 0.8 : 1.2], st: sad ? 'sh-walk-sad' : 'play' }); void a; this.father(4.2, -5.4, -2, -4.6, 0.9); this.grillMan(T > 1 ? 12.2 : T ? 9.0 : 8.35, T > 1 ? -7.2 : -5.9, -0.5); }
    if (!win) this.dog(6.9, P.r0 - 0.9, 0.2);
    const eye = T > 1 ? [[15.2, 1.6, 5.2], [16.4, 3.6, 5.8]] : [[12.6, 1.45, 4.6], [13.6, 2.6, 5.2]], q = this.cam(this.glide(...eye, 2.4), T > 1 ? [[-12, 0, 2], [-10, 11, -11], [5.4, 0, -4], [6, 9, -11.5]] : [[-10, 0, 2], [-9, T ? 7.6 : 4, -10], [5.6, 0, -2], [5.4, T ? 6.6 : 3.8, -10.4]], { cue: win ? { what: 'horns', near: 0.9 } : { what: 'street', near: sad ? 0.3 : 0.55 } }); q.title = win ? 'Festa na rua' : sad ? (o.ugly ? 'Muita gente já foi' : 'Saída em silêncio') : 'Fim de tarde'; q.text = win ? 'A torcida desce cantando' : sad ? 'Cabeça baixa e camisa no ombro' : 'A torcida volta para casa'; if (this.night && !win && !sad) q.title = 'Fim de noite'; return q;
  }
}
export const createStreet = (m) => new Street(m);
