// Chuva e chão molhado: riscos de chuva instanciados num volume que segue a câmera (teto fixo de gotas), pingos estourando no chão,
// respingo no quique da bola e no carrinho, e uma película sobre o gramado do estádio (molhado, poças em campo ruim e o ar tremendo do calorão).
// Cada conjunto é uma chamada de desenho e só existe depois da primeira chuva. Na qualidade baixa não há gota: fica só a cor do céu e o campo escuro.
import * as THREE from './three.js';
import { STADIUM } from './layout.js';

const NOISE = 'float h21(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }';
const STREAK_V = `attribute vec4 aI; uniform vec3 uC, uS; uniform vec2 uWind, uV; uniform float uT, uFall, uLen; varying vec2 vU; varying float vA;
void main(){ vec3 o = aI.xyz*uS; float sp = uFall*(.78+.44*aI.w); o.y = mod(o.y-uT*sp, uS.y); o.xz += uWind*(uS.y-o.y); vec2 b = uC.xz-.5*uS.xz; vec3 p = vec3(b.x+mod(o.x-b.x, uS.x), uC.y+o.y, b.y+mod(o.z-b.y, uS.z));
  vec3 dir = normalize(vec3(uWind.x, -1., uWind.y)); mat4 M = projectionMatrix*viewMatrix; vec4 A = M*vec4(p, 1.), B = M*vec4(p-dir*uLen*(.7+.6*aI.w), 1.); vU = vec2(position.x*2., position.y); vA = 0.;
  if (A.w < .2 || B.w < .2) { gl_Position = vec4(2.,2.,2.,1.); return; }      // a risca é esticada na tela, entre as duas pontas já projetadas: fica fina e reta em qualquer câmera
  vec2 d = (B.xy/B.w-A.xy/A.w)*uV; float l = length(d); d = l > 1e-4 ? d/l : vec2(0.,1.); vec4 q = mix(A, B, position.y); float wpx = uLen*.011*projectionMatrix[1][1]*uV.y*.5/q.w, w = max(1.05, wpx); q.xy += vec2(-d.y, d.x)*position.x*w/uV*2.*q.w; gl_Position = q;
  vec2 e = abs((p.xz-uC.xz)/(.5*uS.xz)); vA = smoothstep(1.,.8,max(e.x,e.y))*smoothstep(0.,.08,o.y/uS.y)*min(1., wpx/1.05+.28)*(.5+.5*aI.w)*smoothstep(3.,9.,l); }`;
const STREAK_F = 'uniform vec3 uCol; uniform float uA; varying vec2 vU; varying float vA; void main(){ float a = (1.-abs(vU.x))*smoothstep(0.,.25,vU.y)*smoothstep(1.,.6,vU.y)*vA*uA; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }';
const DROP_V = `attribute vec4 aI; uniform vec3 uC, uS; uniform float uT, uH; varying float vK; ${NOISE}
void main(){ float c = uT*(1.6+aI.w)+aI.z*9., k = fract(c), n = floor(c); vec2 r = vec2(h21(aI.xy*91.+n), h21(aI.yx*57.+n*1.7)); vec3 p = vec3(uC.x+(r.x-.5)*uS.x*.86, .2, uC.z+(r.y-.5)*uS.z*.86); vec4 q = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*q; vK = k;
  gl_PointSize = clamp((.16+.5*k)*uS.x*.012*projectionMatrix[1][1]*uH*.5/max(.1,-q.z), 2., 26.); }`;
const DROP_F = 'uniform vec3 uCol; uniform float uA; varying float vK; void main(){ vec2 q = gl_PointCoord*2.-1.; q.y *= 1.9; float r = length(q), a = smoothstep(.22,.0,abs(r-.62-.2*vK))*(1.-vK)*uA; if (a < .004) discard; gl_FragColor = vec4(uCol, a*.55); }';
const BURST_V = 'attribute vec4 aP; attribute vec4 aV; uniform float uT, uH; varying float vA; void main(){ float t = uT-aP.w; vA = 0.; if (t < 0. || t > aV.w) { gl_Position = vec4(2.,2.,2.,1.); return; } vec3 p = aP.xyz+aV.xyz*t; p.y = max(.12, p.y-4.9*t*t); vec4 q = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*q; gl_PointSize = clamp(.11*projectionMatrix[1][1]*uH*.5/max(.1,-q.z), 1.5, 14.); vA = 1.-t/aV.w; }';
const BURST_F = 'uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(uCol, smoothstep(.5,.15,r)*vA*.85); }';
const FILM_F = `varying vec2 vP; varying vec3 vW; uniform float uWet, uFar, uHeat, uT, uRain, uPud, uLit; uniform vec3 uSky; uniform vec4 uQ[4]; ${NOISE}
void main(){ vec3 V = normalize(cameraPosition-vW); float g = pow(1.-clamp(V.y,0.,1.), 4.), inF = smoothstep(19.2,17.6,abs(vP.x))*smoothstep(13.6,12.,abs(vP.y)); vec3 add = uSky*g*uWet*.42*inF*uFar; float a = .2*uWet*uFar*inF;
  if (uLit > .01) { vec2 s = sign(vP), q1 = (vP-vec2(s.x*9.,s.y*4.6))/vec2(7.6,5.3), q2 = vP/vec2(8.5,6.2), q3 = (vP-vec2(s.x*15.,0.))/vec2(4.2,5.2); float pl = exp(-dot(q1,q1)*1.5)+.75*exp(-dot(q2,q2)*1.5)+.4*exp(-dot(q3,q3)*1.5); float e = smoothstep(18.4,15.6,abs(vP.x))*smoothstep(12.8,10.6,abs(vP.y)); add += vec3(.085,.13,.06)*pl*uLit*e; a = max(a, .15*uLit*inF*(1.-clamp(pl*e, 0., 1.))); }      // poças de luz dos refletores
  if (uRain > .01) add += uSky*smoothstep(.86,.98,vn(vP*13.+uT*vec2(1.1,-.7)))*uRain*.07*inF;
  if (uPud > .01) { float p = 0.; for (int i = 0; i < 4; i++) { vec4 k = uQ[i]; if (k.z > 0.) p = max(p, smoothstep(0.,.16,1.-length((vP-k.xy)/k.zw)+(vn(vP*1.9+3.)-.5)*.34)); } p *= uPud; if (p > .01) { float rip = .5+.5*sin(length(fract(vP*.7+uT*.11)-.5)*38.-uT*7.); vec3 w = mix(uSky*.46, uSky*.98, g)+uSky*rip*uRain*.07; add = mix(add, w, p*.86); a = max(a, p*.86); } }
  if (uHeat > .01) add += vec3(1.,.97,.88)*uHeat*g*(.5+.5*sin(vP.y*4.6+uT*2.6+sin(vP.x*.6+uT*.8)*2.2))*.1*inF;
  if (a < .003 && dot(add, vec3(1.)) < .004) discard; gl_FragColor = vec4(add, a); }`;
/** Poças a mais quando chove em campo ruim: [x, z, raio x, raio z], em coordenadas do estádio. */
const PUDDLES = [[[-3, -6.5, 2.4, 1.2], [11, 6.2, 1.8, 1], [-12.5, -1.5, 1.5, 0.9], [3.5, 3, 1.3, 0.7]], [[-10, 5.5, 1.7, 0.9], [8, -6, 1.5, 0.8], [-2.5, 1.2, 1.1, 0.6]], [[-13.5, 2, 1.1, 0.6], [12, -5, 0.9, 0.5]]];

export class Rain {
  /** max: teto de gotas reservado; quantas caem de fato sai de set() (o.cap, de 0 a 1, conforme a qualidade). */
  constructor({ world, time, reduced = false, max = 3600 }) { this.world = world; this.time = time; this.reduced = reduced; this.max = max; this.U = { uT: time, uC: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3(40, 20, 40) }, uWind: { value: new THREE.Vector2() }, uFall: { value: 20 }, uLen: { value: 1.4 }, uH: { value: 600 }, uV: { value: new THREE.Vector2(400, 600) }, uCol: { value: new THREE.Vector3(0.86, 0.9, 0.95) }, uA: { value: 0 } }; this.FU = { uT: time, uWet: { value: 0 }, uFar: { value: 1 }, uHeat: { value: 0 }, uRain: { value: 0 }, uPud: { value: 0 }, uLit: { value: 0 }, uSky: { value: new THREE.Vector3(0.7, 0.75, 0.8) }, uQ: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } }; this.rate = 0; this.level = -1; this.head = 0; }
  make() {
    const N = this.max, r = (() => { let s = 77; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(), mat = (v, f, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.U, vertexShader: v, fragmentShader: f, ...o });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); const I = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) I[i] = r(); g.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); g.instanceCount = 0;
    this.streaks = new THREE.Mesh(g, mat(STREAK_V, STREAK_F, { side: THREE.DoubleSide })); this.streaks.name = 'chuva'; this.streaks.frustumCulled = false; this.streaks.renderOrder = 6;
    const M = Math.min(260, Math.round(N * 0.18)), d = new THREE.BufferGeometry(), D = new Float32Array(M * 4); for (let i = 0; i < M * 4; i++) D[i] = r(); d.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(M * 3), 3)); d.setAttribute('aI', new THREE.Float32BufferAttribute(D, 4)); this.drops = new THREE.Points(d, mat(DROP_V, DROP_F)); this.drops.name = 'pingos'; this.drops.frustumCulled = false; this.drops.renderOrder = 4;
    const B = 96, bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(B * 3), 3)); this.aP = new THREE.Float32BufferAttribute(new Float32Array(B * 4).fill(-99), 4); this.aV = new THREE.Float32BufferAttribute(new Float32Array(B * 4), 4); this.aP.setUsage(THREE.DynamicDrawUsage); this.aV.setUsage(THREE.DynamicDrawUsage); bg.setAttribute('aP', this.aP); bg.setAttribute('aV', this.aV);
    this.burst = new THREE.Points(bg, mat(BURST_V, BURST_F)); this.burst.name = 'respingo'; this.burst.frustumCulled = false; this.burst.renderOrder = 5; this.burst.visible = false; this.until = -1; this.world.add(this.streaks, this.drops, this.burst);
  }
  makeFilm() {
    const g = new THREE.PlaneGeometry(40, 28).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.FU, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xz; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: FILM_F });
    this.film = new THREE.Mesh(g, m); this.film.name = 'campo-molhado'; this.film.position.set(STADIUM.x, 0.172, STADIUM.z); this.film.renderOrder = 2; this.film.visible = false; this.world.add(this.film);
  }
  /** r: receita do céu já misturada (rain, wet, heat, night, lamps, storm, sky). o: { wind, lit, inside, level (porte do estádio em cena), low (câmera dentro do campo), cap (fração do teto de gotas: 0 na qualidade baixa) }. */
  set(r, o = {}) {
    const cap = Math.max(0, Math.min(1, o.cap ?? 1)), rain = cap > 0 && this.max ? r.rain : 0, F = this.FU, pools = o.lit ? r.lamps * (o.inside ? 1 : 0.55) : 0, need = r.wet > 0.02 || r.heat > 0.03 || r.rain > 0.02 || pools > 0.02; this.rate = rain;
    if (rain > 0.01 && !this.streaks) this.make(); if (need && !this.film) this.makeFilm();
    if (this.streaks) { const on = rain > 0.01; this.streaks.visible = on; this.drops.visible = on && rain > 0.2; this.streaks.geometry.instanceCount = on ? Math.round(this.max * cap * (0.3 + 0.7 * rain) * (this.reduced ? 0.5 : 1)) : 0; const U = this.U, w = (o.wind ?? 0.3) * (0.25 + 0.5 * r.storm); U.uWind.value.set(0.28 * w + 0.05, -0.16 * w); const lit = (o.lit ? 1 : 0.35) * r.night; U.uCol.value.set(0.82 + 0.18 * lit, 0.87 + 0.13 * lit, 0.94 + 0.06 * lit).multiplyScalar(1 - 0.45 * r.night * (1 - (o.lit ? 1 : 0.3))); U.uA.value = (0.1 + 0.12 * rain) * (1 + 0.4 * lit); }
    if (this.film) {
      this.film.visible = need; F.uLit.value = pools; F.uWet.value = r.wet; F.uHeat.value = r.heat; F.uRain.value = rain; F.uFar.value = o.low ? 0 : 1; const lv = o.level ?? 3, P = PUDDLES[lv] || []; F.uPud.value = P.length ? Math.max(0, Math.min(1, (r.wet - 0.3) / 0.35)) : 0;
      const pk = `${lv}${o.real ? 'r' : ''}`, pr = o.real ? 0.46 : 1; if (pk !== this.level) { this.level = pk; F.uQ.value.forEach((q, i) => { const p = P[i] || [0, 0, 0, 0]; q.set(p[0], p[1], p[2] * pr, p[3] * pr); }); }   /* na partida em metros a película é ampliada com o campo (index.js): a poça continua do tamanho de poça */ const s = r.sky[1], k = (o.lit ? 0.6 : 0.2) * r.night; F.uSky.value.set(s[0] + (0.78 - s[0]) * k, s[1] + (0.83 - s[1]) * k, s[2] + (0.92 - s[2]) * k);
    }
  }
  /** O volume da chuva acompanha o ponto para onde a câmera olha e cresce com a distância: a densidade na tela é a mesma em qualquer zoom. */
  update(camera, K, w, h) {
    if (!this.streaks || !(this.rate > 0.01)) { if (this.burst && this.burst.visible && this.time.value > this.until) this.burst.visible = false; return; } const U = this.U, d = Math.max(8, K.d), s = Math.max(24, Math.min(200, d * 1.1)), sy = Math.max(13, Math.min(84, d * 0.5));
    U.uS.value.set(s, sy, s); U.uC.value.set(K.x, Math.max(0, (K.y || 0) - sy * 0.3), K.z); U.uFall.value = sy * (this.reduced ? 0.55 : 1.15); U.uLen.value = sy * 0.085 * (0.8 + 0.5 * this.rate); U.uH.value = h; U.uV.value.set(w, h); if (this.burst.visible && this.time.value > this.until) this.burst.visible = false;
  }
  /** Respingo num ponto do mundo (quique da bola, carrinho). power de 0 a 1. */
  splash(x, y, z, power = 0.5) {
    if (!this.burst || this.reduced) return; const n = 5 + Math.round(power * 9), t = this.time.value, P = this.aP, V = this.aV, B = P.count;
    for (let i = 0; i < n; i++) { const j = this.head = (this.head + 1) % B, a = Math.random() * 6.283, v = 0.7 + Math.random() * (1.2 + 1.6 * power); P.setXYZW(j, x, Math.max(0.14, y), z, t); V.setXYZW(j, Math.cos(a) * v, 1.6 + Math.random() * (1.5 + 2 * power), Math.sin(a) * v, 0.45 + Math.random() * 0.35); }
    P.needsUpdate = V.needsUpdate = true; this.burst.visible = true; this.until = t + 0.9;
  }
  dispose() { for (const k of ['streaks', 'drops', 'burst', 'film']) if (this[k]) { this[k].geometry.dispose(); this[k].material.dispose(); this[k].removeFromParent(); } }
}
