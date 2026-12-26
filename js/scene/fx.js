// Partículas da partida: fumaça, faíscas, papel picado e rolos de papel. Cada partícula é escrita uma vez, no
// nascimento, e a trajetória sai do shader. Reserva fixa em anel: nada é criado nem destruído por partícula.
import * as THREE from './three.js';

/** Quatro bolotas de fumaça com volume pintado: luz quente em cima à esquerda, sombra fria embaixo. */
function puffTexture(rand) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * S, oy = (k >> 1) * S, B = []; for (let i = 0; i < 15; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * 27; B.push([64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.9, 13 + rand() * 13]); }
    B.sort((p, q) => q[1] - p[1]); g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
    for (const [x, y, r] of B) { const q = g.createRadialGradient(ox + x - r * 0.35, oy + y - r * 0.45, r * 0.1, ox + x, oy + y, r); const v = Math.round(232 - y * 0.42); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.5, `rgba(${v + 18},${v + 16},${v + 14},.85)`); q.addColorStop(0.82, `rgba(${v - 14},${v - 10},${v},.5)`); q.addColorStop(1, `rgba(${v - 20},${v - 14},${v},0)`); g.fillStyle = q; g.fillRect(ox + x - r, oy + y - r, r * 2, r * 2); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// aP = origem + nascimento; aV = velocidade + vida; aS = tamanho inicial, final, arrasto, gravidade; aC = cor + tipo.
const COMMON = `
attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec4 aC; uniform float uT; uniform vec3 uWind; varying vec4 vC; varying vec2 vU; varying float vK;
vec3 path(float t){ float k=max(aS.z,.001), e=(1.-exp(-k*t))/k; return aP.xyz+aV.xyz*e+uWind*max(0.,t-e)+vec3(0.,-.5*aS.w*t*t/(1.+k*t*.4),0.); }
float hash(float n){ return fract(sin(n)*43758.5453); }
// Meia abertura do quadro na distância do ponto, em unidades de cena: pequena quer dizer colado na lente, de perto ou por teleobjetiva.
float lens(float z){ return z>-.05?0.:-z/max(projectionMatrix[0][0],projectionMatrix[1][1]); }
`;
const OUT = `gl_Position=vec4(2.,2.,2.,1.);`;
const SHADERS = {
  smoke: [`${COMMON} void main(){ float t=uT-aP.w, L=aV.w; vU=uv; vC=vec4(0.); vK=0.; if(t<0.||t>L){ ${OUT} return; }
    float a=t/L, h=hash(aP.w*7.1+aP.x*3.3+aV.x), sz=mix(aS.x,aS.y,1.-pow(1.-a,2.6)), an=h*6.28+t*(h-.5)*.7; vec4 mv=viewMatrix*vec4(path(t),1.); vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*(uv-.5)*.55+(uv-.5)*.45; mv.xy+=q*sz; mv.z+=sz*.2;
    gl_Position=projectionMatrix*mv; vec2 cell=vec2(step(.5,fract(h*3.7)),step(.5,fract(h*9.1))); vU=(uv+cell)*.5; float dens=fract(aC.w)*smoothstep(.35,1.1,lens(mv.z)); vC=vec4(aC.rgb,dens*smoothstep(0.,.05,a)*pow(1.-a,1.05)); vK=a; }`,
  `uniform sampler2D uMap; varying vec4 vC; varying vec2 vU; varying float vK; void main(){ vec4 k=texture2D(uMap,vU); float al=smoothstep(vK*.35,.75+vK*.25,k.a)*vC.a; if(al<.004) discard; gl_FragColor=vec4(vC.rgb*mix(k.rgb,vec3(1.),.12)*1.08,al); 
  #include <colorspace_fragment>
  }`],
  // Tipos: 0 clarão, 1 faísca/risco (fita entre dois instantes da trajetória), 2 chama. Saída pré-multiplicada: soma luz, mas também cobre, para ler contra fundo claro.
  spark: [`${COMMON} void main(){ float t=uT-aP.w, L=aV.w; vU=uv; vC=vec4(0.); vK=aC.w; if(t<0.||t>L){ ${OUT} return; } float a=t/L;
    if(aC.w>.5&&aC.w<1.5){ float lag=min(t,.045+.05*a); vec4 A=viewMatrix*vec4(path(t),1.), B=viewMatrix*vec4(path(t-lag),1.); vec2 d=A.xy-B.xy; float ln=length(d); d=ln>1e-4?d/ln:vec2(0.,1.); float w=mix(aS.x,aS.y,a); vec4 q=mix(B,A,uv.y); q.xy+=vec2(-d.y,d.x)*(uv.x-.5)*w+d*(uv.y-.5)*w; gl_Position=projectionMatrix*q; vC=vec4(aC.rgb,1.-a*a); }
    else { vec4 mv=viewMatrix*vec4(path(t),1.); float fl=aC.w>1.5?.75+.35*sin(uT*37.+aP.x*9.):1.; mv.xy+=(uv-.5)*mix(aS.x,aS.y,sqrt(a))*fl; mv.z+=.6; gl_Position=projectionMatrix*mv; vC=vec4(aC.rgb,aC.w>1.5?min(1.,min(t*5.,(L-t)*3.)):pow(1.-a,1.5)); } }`,
  `varying vec4 vC; varying vec2 vU; varying float vK; void main(){ vec2 q=vU*2.-1.; vec3 c; float al; if(vK>.5&&vK<1.5){ float e=1.-abs(q.x); float k=smoothstep(0.,.5,e)*smoothstep(0.,.6,vU.y)*smoothstep(1.,.88,vU.y)*vC.a; float hot=smoothstep(.55,1.,e)*vU.y; c=mix(vC.rgb,vec3(1.,.96,.85),hot*.55)*k*1.25; al=k*.92; }
    else { float d=length(q), an=atan(q.y,q.x), ray=.72+.28*cos(an*6.+vC.r*9.)*cos(an*4.); float core=smoothstep(.34,.05,d), halo=pow(max(0.,1.-d/ray),2.2); c=(vec3(1.,.98,.9)*core*1.2+vC.rgb*halo*.95)*vC.a; al=clamp(core+halo*.75,0.,1.)*vC.a; } if(al<.004) discard; gl_FragColor=vec4(c,al);
  #include <colorspace_fragment>
  }`],
  // aC.w: 0 papel picado, >0 rolo de papel, com o comprimento da fita em segundos de trajetória.
  // Nas cenas de corte a lente chega perto: a fita, que tem uns 3 de comprido, some quando sozinha atravessaria o quadro; o picado, quando viraria um cartaz.
  paper: [`${COMMON} void main(){ float t=uT-aP.w, L=aV.w; vU=uv; vK=0.; vC=vec4(0.); if(t<0.||t>L){ ${OUT} return; } float h=hash(aP.w*5.3+aP.z*2.1+aV.z), a=t/L; vec4 mv; float sh=1.;
    if(aC.w>0.){ float s=uv.y*aC.w; float tt=max(0.,t-s); vec3 p=path(tt); p.x+=sin(uv.y*14.+uT*6.+h*6.)*.26*sqrt(uv.y); p.z+=cos(uv.y*14.+uT*6.)*.2*uv.y; mv=viewMatrix*vec4(p,1.); float nr=smoothstep(1.9,2.7,lens((viewMatrix*vec4(path(max(0.,t-aC.w*.4)),1.)).z)); if(nr<.02){ gl_Position=vec4(2.,2.,2.,1.); return; } mv.xy+=nr*vec2(.8,.35)*(uv.x-.5)*aS.x*(uv.y<.12?2.2:1.); sh=.86+.14*sin(uv.y*22.+uT*7.); }
    else { vec3 p=path(t); float w=min(1.,t*1.5); p.x+=sin(uT*2.3+h*40.)*.35*w; p.z+=cos(uT*1.9+h*60.)*.3*w; float gr=step(p.y,.12); p.y=max(p.y,.1+h*.03); float r1=uT*(4.+h*6.)+h*20., r2=h*50.+uT*2.*(h-.5); vec2 q=(uv-.5)*vec2(aS.x,aS.x*.62)*min(1.,(1.-a)*8.); vec3 n=normalize(vec3(sin(r1)*cos(r2),cos(r1),sin(r1)*sin(r2))); n=mix(n,vec3(0.,1.,0.),gr); q*=smoothstep(.75,1.25,lens((viewMatrix*vec4(p,1.)).z)); vec3 e1=normalize(cross(n,vec3(.31,.2,.93))), e2=cross(n,e1); mv=viewMatrix*vec4(p+e1*q.x+e2*q.y,1.); sh=.62+.5*abs(dot(n,normalize(vec3(-.5,.65,.55)))); }
    gl_Position=projectionMatrix*mv; vC=vec4(aC.rgb*sh,1.); }`,
  `varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb,1.);
  #include <colorspace_fragment>
  }`],
};
class Pool {
  constructor(kind, max, seg, U, opts) {
    this.max = max; this.i = 0; this.lo = 1e9; this.hi = -1; this.wrap = false; const q = new THREE.PlaneGeometry(1, 1, 1, seg), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = ['aP', 'aV', 'aS', 'aC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = max;
    this.mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SHADERS[kind][0], fragmentShader: SHADERS[kind][1], side: THREE.DoubleSide, toneMapped: false, ...opts }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.name = 'fx-' + kind; this.clear();
  }
  add(x, y, z, t0, vx, vy, vz, life, s0, s1, drag, grav, r, g, b, w) {
    const i = this.i, k = i * 4, [P, V, S, K] = this.a; let q = P.array; q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = t0; q = V.array; q[k] = vx; q[k + 1] = vy; q[k + 2] = vz; q[k + 3] = life; q = S.array; q[k] = s0; q[k + 1] = s1; q[k + 2] = drag; q[k + 3] = grav; q = K.array; q[k] = r; q[k + 1] = g; q[k + 2] = b; q[k + 3] = w;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.end = Math.max(this.end, t0 + life); this.i = (i + 1) % this.max;
  }
  /** Marca para a GPU só o trecho escrito desde o último desenho (pode haver vários passos por quadro); sem partícula viva, nem é desenhado. */
  flush(t) { if (this.hi >= 0) { for (let j = 0; j < 4; j++) { const a = this.a[j], q = a.updateRanges[0]; let s = this.lo * 4, e = (this.hi + 1) * 4; if (q) { s = Math.min(s, q.start); e = Math.max(e, q.start + q.count); a.clearUpdateRanges(); } a.addUpdateRange(s, e - s); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; } this.mesh.visible = t < this.end; }
  clear() { this.a[0].array.fill(-1e6); this.a[1].array.fill(0); this.lo = 0; this.hi = this.max - 1; this.end = -1; this.i = 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}

const EV = 160;
export class Fx {
  constructor({ emit, rand, reducedMotion = false }) {
    this.emit = emit; this.rand = rand; this.reduced = reducedMotion; this.t = 0; this.k = 1; this.group = new THREE.Group(); this.tex = puffTexture(rand);
    const U = { uT: this.uT = { value: 0 }, uWind: { value: new THREE.Vector3(0.55, 0.32, -0.28) } };
    this.smoke = new Pool('smoke', 1000, 1, { ...U, uMap: { value: this.tex } }, { transparent: true, depthWrite: false });
    this.spark = new Pool('spark', 1500, 1, U, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.paper = new Pool('paper', 1300, 9, { uT: this.uT, uWind: { value: new THREE.Vector3(0.25, 0, 0.1) } }, {});
    this.smoke.mesh.renderOrder = 6; this.spark.mesh.renderOrder = 7; this.group.add(this.smoke.mesh, this.spark.mesh, this.paper.mesh);
    this.ev = Array.from({ length: EV }, () => ({ t: -1, type: '', x: 0, size: 0 }));
  }
  setQuality(q) { this.k = q === 'low' ? 0.45 : 1; }
  /** Fila de cues: sai no quadro em que o relógio alcança a hora. */
  at(t, type, x, size = 0) { for (const e of this.ev) if (e.t < 0) { e.t = t; e.type = type; e.x = x; e.size = size; return; } }
  /** Rojão de vara: sobe riscando e soltando fumaça, estoura com clarão, faíscas e bolota branca. `col`: fogo colorido nas cores. */
  rocket(t0, from, to, { size = 0.5, col = null, cueX = 0 } = {}) {
    const r = this.rand, k = this.k, S = this.smoke, F = this.spark, T = 0.62 + r() * 0.14, tb = t0 + T, G = 5, dx = to[0] - from[0], dz = to[2] - from[2], vy = (to[1] - from[1] + 0.5 * G * T * T) / T, vx = dx / T, vz = dz / T;
    this.at(t0, 'firework-launch', cueX); this.at(tb, 'firework-burst', cueX, size);
    F.add(from[0], from[1], from[2], t0, vx, vy, vz, T, 0.3, 0.24, 0, G, 1, 0.72, 0.3, 1);
    const n = Math.round(13 * k); for (let i = 0; i < n; i++) { const u = (i + r() * 0.6) / n, s = u * T; S.add(from[0] + vx * s, from[1] + vy * s - 0.5 * G * s * s, from[2] + vz * s, t0 + s, (r() - 0.5) * 0.3, 0.15, 0, 0.9 + r() * 0.5, 0.24, 0.85, 1, 0, 0.96, 0.95, 0.93, 0.8); if (i % 2) F.add(from[0] + vx * s, from[1] + vy * s - 0.5 * G * s * s, from[2] + vz * s, t0 + s, (r() - 0.5) * 1.2, -1.5, (r() - 0.5) * 1.2, 0.4, 0.09, 0.03, 1, 6, 1, 0.62, 0.2, 1); }
    // Reduzido: sem clarão piscando, só a fumaça e as faíscas.
    if (!this.reduced) { F.add(to[0], to[1], to[2], tb, 0, 0, 0, 0.17 + size * 0.1, 3.4 + size * 5, 2.2 + size * 3.6, 0, 0, 1, 0.78, 0.4, 0); }
    const m = Math.round((7 + size * 9) * (0.4 + 0.6 * k)), sp = 1.8 + size * 2.6; for (let i = 0; i < m; i++) { const a = r() * 6.283, c = r() * 2 - 1, s = Math.sqrt(1 - c * c), v = sp * (0.35 + r() * 0.65); S.add(to[0], to[1], to[2], tb + r() * 0.03, Math.cos(a) * s * v, c * v, Math.sin(a) * s * v, 3 + r() * 1.8 + size, 0.8 + size * 0.7, 2 + size * 2.1, 3.6, 0, 0.98, 0.97, 0.95, 0.98); }
    const f = Math.round((col ? 46 : 12 + size * 16) * k), fv = col ? 8.5 : 5 + size * 5; for (let i = 0; i < f; i++) { const a = r() * 6.283, c = r() * 2 - 1, s = Math.sqrt(1 - c * c), v = fv * (col ? 0.82 + r() * 0.25 : 0.4 + r() * 0.6), q = col ? col[i % col.length] : null; F.add(to[0], to[1], to[2], tb, Math.cos(a) * s * v, c * v + 0.8, Math.sin(a) * s * v, (col ? 1.15 : 0.6) + r() * 0.5, col ? 0.22 : 0.14, 0.05, col ? 2.6 : 2.2, col ? 3.2 : 7, q ? q[0] : 1, q ? q[1] : 0.7, q ? q[2] : 0.28, 1); }
    return tb;
  }
  /** Sinalizador: chama acesa na mão e fumaça da cor subindo por `dur` segundos. */
  flare(t0, x, y, z, col, dur, cueX) {
    const r = this.rand; this.at(t0, 'flare', cueX); this.spark.add(x, y, z, t0, 0, 0, 0, dur, 1.5, 1.5, 0, 0, Math.min(1, col[0] * 0.6 + 0.4), Math.min(1, col[1] * 0.6 + 0.12), Math.min(1, col[2] * 0.6 + 0.08), 2);
    const n = Math.round(dur * 9 * this.k); for (let i = 0; i < n; i++) { const j = 0.88 + r() * 0.24; this.smoke.add(x, y + 0.15, z, t0 + i / n * dur + r() * 0.08, (r() - 0.5) * 1.1, 1.9 + r() * 1.1, (r() - 0.5) * 0.9, 2.3 + r() * 1.3, 0.45, 2.5 + r() * 1.1, 0.9, -0.1, col[0] * j, col[1] * j, col[2] * j, 0.8); }
    for (let i = 0, m = Math.round(dur * 7 * this.k); i < m; i++) this.spark.add(x, y, z, t0 + r() * dur, (r() - 0.5) * 2, 1.5 + r() * 2, (r() - 0.5) * 2, 0.5, 0.09, 0.03, 1, 8, 1, 0.75, 0.4, 1);
  }
  /** Papel picado lançado de um ponto da arquibancada. */
  burstPaper(t0, x, y, z, n, cols, dirx, dirz) { const r = this.rand; n = Math.round(n * this.k); for (let i = 0; i < n; i++) { const c = cols[i % cols.length], v = 2.5 + r() * 4; this.paper.add(x + (r() - 0.5) * 2.4, y + r() * 0.6, z + (r() - 0.5) * 1.2, t0 + r() * 0.5, dirx * v + (r() - 0.5) * 4, 5 + r() * 5.5, dirz * v + (r() - 0.5) * 4, 5 + r() * 3.5, 0.2 + r() * 0.09, 0, 1.5, 1.7, c[0], c[1], c[2], 0); } }
  roll(t0, x, y, z, vx, vy, vz) { this.paper.add(x, y, z, t0, vx, vy, vz, 2.6 + this.rand() * 0.5, 0.13, 0, 0.35, 7.5, 0.95, 0.94, 0.9, 0.42 + this.rand() * 0.2); }
  /** Coluna de fumaça solta, sem chama: foguete de fumaça largado no degrau. */
  plume(t0, x, y, z, col, dur, n = 40, s = 1) { const r = this.rand; n = Math.round(n * (0.4 + 0.6 * this.k)); for (let i = 0; i < n; i++) { const j = 0.88 + r() * 0.24; this.smoke.add(x + (r() - 0.5) * 0.8 * s, y, z + (r() - 0.5) * 0.5, t0 + i / n * dur, (r() - 0.5) * 0.9, 1 + r() * 0.9, (r() - 0.5) * 0.7, 2.6 + r() * 1.4, 0.6 * s, (2.4 + r()) * s, 0.7, -0.05, col[0] * j, col[1] * j, col[2] * j, 0.72); } }
  /** Banco de fumaça baixo que escorre pelo gramado: nasce ao longo de (x, z) com largura w e anda na direção (dx, dz) por uns `reach` metros. */
  bank(t0, x, z, dx, dz, w, reach, col, dur = 6, n = 90) {
    const r = this.rand; n = Math.round(n * (0.4 + 0.6 * this.k)); for (let i = 0; i < n; i++) { const a = (r() - 0.5) * w, u = i / n, v = reach * (0.35 + r() * 0.75), j = 0.9 + r() * 0.2, L = dur * (0.65 + r() * 0.5); this.smoke.add(x - dz * a, 0.5 + r() * 0.9, z + dx * a, t0 + u * dur * 0.55, dx * v * 0.42 + (r() - 0.5) * 0.7, 0.14 + r() * 0.28, dz * v * 0.42 + (r() - 0.5) * 0.7, L, 1.4, 4.6 + r() * 2.6, 0.34, -0.015, col[0] * j, col[1] * j, col[2] * j, 0.42 + r() * 0.12); }
  }
  puff(x, y, z, s = 1) { const r = this.rand; this.smoke.add(x, y, z, this.t, (r() - 0.5) * 0.25, 0.85 + r() * 0.3, (r() - 0.5) * 0.2, 2.6 + r(), 0.3 * s, 1.35 * s, 0.4, 0, 0.88, 0.87, 0.86, 0.5); }
  update(dt) {
    this.t += dt; this.uT.value = this.t;
    for (let i = 0; i < EV; i++) { const e = this.ev[i]; if (e.t >= 0 && e.t <= this.t) { e.t = -1; if (this.emit) { if (e.type === 'confetti') this.emit({ type: e.type }); else if (e.size) this.emit({ type: e.type, x: e.x, size: e.size }); else this.emit({ type: e.type, x: e.x }); } } }
    this.smoke.flush(this.t); this.spark.flush(this.t); this.paper.flush(this.t);
  }
  clear() { for (const e of this.ev) e.t = -1; this.smoke.clear(); this.spark.clear(); this.paper.clear(); }
  dispose() { this.smoke.dispose(); this.spark.dispose(); this.paper.dispose(); this.tex.dispose(); }
}
