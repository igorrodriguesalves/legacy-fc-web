// Festa da arquibancada: o que voa. Chuva de papel picado que dura (a de fx.js é o punhado jogado da mão) e balões nas cores do clube.
// Reserva fixa em anel, trajetória no shader, uma chamada de desenho cada, e nenhuma enquanto não há nada no ar.
import * as THREE from './three.js';

const HEAD = `attribute vec4 aP; attribute vec4 aV; attribute vec4 aC; uniform float uT; uniform vec3 uWind; uniform float uLight; varying vec3 vC;
float hash(float n){ return fract(sin(n)*43758.5453); }
float lens(float z){ return z>-.05?0.:-z/max(projectionMatrix[0][0],projectionMatrix[1][1]); }\n`;
// Papel: aP = origem + nascimento; aV = velocidade + vida; aC = cor + tamanho. Sobe do punhado, perde o embalo e cai devagar, virando; no chão, fica.
const PAPER = [`${HEAD} void main(){ float t=uT-aP.w, L=aV.w; vC=vec3(0.); if(t<0.||t>L){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=hash(aP.w*5.3+aP.x*2.1+aV.z*3.7), k=1.6, e=(1.-exp(-k*t))/k, fall=.85+h*1.1; vec3 p=aP.xyz+aV.xyz*e+uWind*max(0.,t-e)+vec3(0.,-fall*max(0.,t-.35),0.); float w=min(1.,t*1.2);
  p.x+=sin(uT*2.1+h*40.)*.4*w; p.z+=cos(uT*1.7+h*60.)*.34*w; float gr=step(p.y,.1); p.y=max(p.y,.07+h*.04);
  float r1=uT*(3.5+h*6.)+h*20., r2=h*50.+uT*1.6*(h-.5); vec3 n=normalize(vec3(sin(r1)*cos(r2),cos(r1),sin(r1)*sin(r2))); n=mix(n,vec3(0.,1.,0.),gr);
  vec2 q=(uv-.5)*vec2(aC.w,aC.w*.62)*min(1.,(L-t)*2.)*smoothstep(.7,1.2,lens((viewMatrix*vec4(p,1.)).z)); vec3 e1=normalize(cross(n,vec3(.31,.2,.93))), e2=cross(n,e1);
  gl_Position=projectionMatrix*viewMatrix*vec4(p+e1*q.x+e2*q.y,1.); vC=aC.rgb*(.6+.5*abs(dot(n,normalize(vec3(-.5,.65,.55)))))*uLight; }`,
`varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);
  #include <colorspace_fragment>
  }`];
// Balão: aP = origem + nascimento; aV = deriva x, subida, deriva z, vida; aC = cor + raio. Subida menor que 0,25 é balão que a galera fica batendo: quica por cima das cabeças.
const BALL = [`${HEAD} varying vec3 vN; varying vec3 vV; void main(){ float t=uT-aP.w, L=aV.w; vC=vec3(0.); if(t<0.||t>L){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=hash(aP.w*3.1+aP.x*1.7+aP.z*2.3), up=aV.y; vec3 p=aP.xyz; float grow=min(1.,t*3.)*min(1.,(L-t)*4.);
  if(up<.25){ float b=t*(1.5+h)+h*6.; p.y+=.35+.75*abs(sin(b)); p.x+=aV.x*t+.5*sin(b*.5+h*9.); p.z+=aV.z*t+.4*cos(b*.43); }
  else { float e=t+.6*(exp(-t*1.4)-1.); p+=vec3(aV.x*t+uWind.x*t*t*.05,up*e,aV.z*t+uWind.z*t*t*.05); p.x+=.3*sin(t*1.3+h*20.); p.z+=.25*cos(t*1.1+h*30.); }
  vec3 q=position*aC.w*grow; q.y*=1.14; if(position.y<-.8) q.xz*=.35; vec4 mv=viewMatrix*vec4(p+q,1.); gl_Position=projectionMatrix*mv; vN=normalize(mat3(viewMatrix)*normal); vV=normalize(-mv.xyz); vC=aC.rgb*uLight; }`,
`varying vec3 vC; varying vec3 vN; varying vec3 vV; void main(){ vec3 n=normalize(vN); float d=.52+.48*max(0.,dot(n,normalize(vec3(-.35,.8,.45)))), s=pow(max(0.,dot(n,normalize(normalize(vec3(-.35,.8,.45))+vV))),24.); gl_FragColor=vec4(vC*d+vec3(s*.55),1.);
  #include <colorspace_fragment>
  }`];

class Ring {
  constructor(geo, max, shader, name) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); this.max = max; this.i = 0; this.lo = 1e9; this.hi = -1; this.end = -1;
    this.a = ['aP', 'aV', 'aC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = max;
    this.U = { uT: { value: 0 }, uWind: { value: new THREE.Vector3(0.3, 0, 0.14) }, uLight: { value: 1 } }; this.mat = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: shader[0], fragmentShader: shader[1], side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = name; this.clear();
  }
  add(x, y, z, t0, vx, vy, vz, life, r, g, b, s) { const i = this.i, k = i * 4, [P, V, C] = this.a; let q = P.array; q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = t0; q = V.array; q[k] = vx; q[k + 1] = vy; q[k + 2] = vz; q[k + 3] = life; q = C.array; q[k] = r; q[k + 1] = g; q[k + 2] = b; q[k + 3] = s; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.end = Math.max(this.end, t0 + life); this.i = (i + 1) % this.max; }
  /** Manda para a GPU só o trecho escrito desde o último desenho (pode haver vários passos por quadro). */
  flush(t) { this.U.uT.value = t; if (this.hi >= 0) { for (const a of this.a) { const q = a.updateRanges[0]; let s = this.lo * 4, e = (this.hi + 1) * 4; if (q) { s = Math.min(s, q.start); e = Math.max(e, q.start + q.count); a.clearUpdateRanges(); } a.addUpdateRange(s, e - s); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; } this.mesh.visible = t < this.end; }
  clear() { this.a[0].array.fill(-1e6); this.lo = 0; this.hi = this.max - 1; this.end = -1; this.i = 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}

export class Air {
  /** k: riqueza, 0 a 1 (quality.crowd). */
  constructor(rand, k = 1) {
    this.rand = rand; this.k = k; this.group = new THREE.Group(); this.group.name = 'festa-ar';
    this.paper = new Ring(new THREE.PlaneGeometry(1, 1), Math.round(1400 + 3000 * k), PAPER, 'festa-papel'); this.ball = new Ring(new THREE.IcosahedronGeometry(1, 1), Math.round(90 + 170 * k), BALL, 'festa-baloes'); this.group.add(this.paper.mesh, this.ball.mesh);
  }
  setLight(v) { this.paper.U.uLight.value = v; this.ball.U.uLight.value = v; }
  /** Chuva de papel sobre uma caixa de mundo: n papéis nascendo entre t0 e t0 + dur, de y0 a y1, com empurrão (px, pz) para o gramado. cols: lista de cores lineares. */
  rain(t0, dur, box, n, cols, push = [0, 0], up = 1.2) {
    const r = this.rand; n = Math.round(n * (0.45 + 0.55 * this.k)); for (let i = 0; i < n; i++) { const c = cols[i % cols.length]; this.paper.add(box.x0 + r() * (box.x1 - box.x0), box.y0 + r() * (box.y1 - box.y0), box.z0 + r() * (box.z1 - box.z0), t0 + r() * dur, push[0] * (0.4 + r()) + (r() - 0.5) * 2.6, up * (0.3 + r() * 1.5), push[1] * (0.4 + r()) + (r() - 0.5) * 2.6, 6 + r() * 4, c[0], c[1], c[2], 0.2 + r() * 0.1); }
  }
  /** Balões soltos de uma lista de gente (mundo). hover: fração que fica quicando por cima das cabeças. */
  balloons(t0, dur, L, n, cols, hover = 0.25) {
    const r = this.rand; if (!L.length) return; n = Math.min(this.ball.max, Math.round(n * (0.5 + 0.5 * this.k))); for (let i = 0; i < n; i++) { const p = L[Math.floor(r() * L.length)], c = cols[i % cols.length], h = r() < hover; this.ball.add(p.x + (r() - 0.5) * 0.5, p.y + 2.15, p.z + (r() - 0.5) * 0.5, t0 + r() * dur, (r() - 0.5) * (h ? 0.5 : 0.9) + (h ? 0 : 0.35), h ? 0.1 : 1.1 + r() * 0.9, (r() - 0.5) * (h ? 0.4 : 0.8) + (h ? 0 : 0.2), h ? 7 + r() * 6 : 11 + r() * 5, c[0], c[1], c[2], 0.3 + r() * 0.08); }
  }
  update(t) { this.paper.flush(t); this.ball.flush(t); }
  get busy() { return this.paper.mesh.visible || this.ball.mesh.visible; }
  clear() { this.paper.clear(); this.ball.clear(); this.paper.mesh.visible = this.ball.mesh.visible = false; }
  dispose() { this.paper.dispose(); this.ball.dispose(); this.group.removeFromParent(); }
}
