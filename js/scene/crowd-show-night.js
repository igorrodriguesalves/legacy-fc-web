// Festa da arquibancada: o que acende e o que abre. Mar de luzes de celular (à noite, antes do pênalti ou num canto lento), guarda-chuvas que abrem
// quando a chuva começa e os lenços brancos de quem perdeu a paciência. Três malhas instanciadas pequenas, cada uma só existe na tela enquanto é usada.
import * as THREE from './three.js';

const HEAD = `attribute vec4 aP; attribute vec4 aK; uniform float uT; uniform float uOn; uniform float uOff; uniform float uCalm; uniform float uBeat; uniform float uSway; uniform float uLight; varying vec4 vC; varying vec2 vU;
float hash(float n){ return fract(sin(n)*43758.5453); }\n`, OUT = 'gl_Position=vec4(2.,2.,2.,1.);';
// Luz de celular. aP = mão no alto + fase; aK = atraso para acender, direção da fileira, tamanho, tom. uOn/uOff: hora em que o mar acende e apaga.
const LIGHT = [`${HEAD} void main(){ float a=smoothstep(aK.x,aK.x+.7,uT-uOn)*(1.-smoothstep(aK.x*.5,aK.x*.5+.6,uT-uOff)); vU=uv; vC=vec4(0.); if(a<.004){ ${OUT} return; }
  float ph=aP.w, sw=sin(uBeat*.7854+ph*.25)*uSway; vec3 p=aP.xyz+vec3(cos(aK.y),0.,-sin(aK.y))*sw*.26+vec3(0.,.05*abs(sw)+.03*sin(uT*1.3+ph)*uCalm,0.);
  float tw=1.-uCalm*.3*(.5+.5*sin(uT*(2.+3.*hash(ph))+ph*7.)); vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=(uv-.5)*aK.z*(.85+.3*a); mv.z+=.3; gl_Position=projectionMatrix*mv; vC=vec4(mix(vec3(.82,.9,1.),vec3(1.,.93,.8),aK.w),a*tw); }`,
`varying vec4 vC; varying vec2 vU; void main(){ float d=length(vU*2.-1.), core=smoothstep(.36,.06,d), halo=pow(max(0.,1.-d),2.4); float al=clamp(core+halo*.55,0.,1.)*vC.a; if(al<.004) discard; gl_FragColor=vec4((vec3(1.)*core+vC.rgb*halo*.8)*vC.a,al);
  #include <colorspace_fragment>
  }`];
// Lenço branco: um pano pequeno preso à mão que abana. aP = mão + fase; aK = atraso, direção, tamanho, velocidade.
const HANKY = [`${HEAD} void main(){ float a=smoothstep(aK.x,aK.x+.5,uT-uOn)*(1.-smoothstep(aK.x*.4,aK.x*.4+.5,uT-uOff)); vU=uv; vC=vec4(0.); if(a<.01){ ${OUT} return; }
  float ph=aP.w, w=sin(uT*aK.w*6.2832*mix(.45,1.,uCalm)+ph), c=cos(aK.y), s=sin(aK.y); vec3 U=vec3(c,0.,-s); vec2 q=(uv-vec2(.5,1.))*aK.z*a; float fl=sin(uT*9.*uCalm+ph+uv.y*3.)*.05*(1.-uv.y);
  vec3 p=aP.xyz+U*(w*.22+q.x*cos(w*.5)+fl)+vec3(0.,q.y+.07*abs(w),0.)+vec3(s,0.,c)*(q.x*sin(w*.5)*.6+.05); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vC=vec4(vec3(.96,.95,.9)*(.82+.18*uv.y)*uLight,1.); }`,
`varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb,1.);
  #include <colorspace_fragment>
  }`];
// Guarda-chuva. aP = mão + fase; aK = atraso para abrir, cor (três tons empacotados em aC). Abre com um estalo e balança; fecha quando a chuva passa.
const BROLLY = [`attribute vec4 aP; attribute vec4 aK; attribute vec3 aC; uniform float uT; uniform float uOn; uniform float uOff; uniform float uCalm; uniform float uLight; varying vec3 vC;
  void main(){ float t=uT-uOn-aK.x, o=clamp(t/.45,0.,1.), back=1.+.22*sin(o*3.1416)*step(o,.999), k=o*o*(3.-2.*o)*back*(1.-smoothstep(aK.x*.6,aK.x*.6+.5,uT-uOff)); if(k<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 q=position; float cap=step(.5,uv.x); q.xz*=mix(1.,mix(.16,1.,k),cap); q.y=mix(q.y,mix(q.y-.25*(1.-k)*step(.3,length(position.xz)),q.y,k),cap); float a=aP.w, tx=.1+.05*sin(uT*1.1+a)*uCalm, tz=.06*sin(uT*.8+a*1.7)*uCalm; q.xy=vec2(q.x*cos(tz)-q.y*sin(tz),q.x*sin(tz)+q.y*cos(tz)); q.yz=vec2(q.y*cos(tx)-q.z*sin(tx),q.y*sin(tx)+q.z*cos(tx));
  float c=cos(aK.y), s=sin(aK.y); q.xz=vec2(q.x*c+q.z*s,-q.x*s+q.z*c); vec3 n=normalize(normal*vec3(1.,1.4,1.)); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+q*aK.z,1.);
  vC=mix(vec3(.05,.055,.06),mix(aC,vec3(.06,.07,.08),step(.5,uv.y)),cap)*(.5+.5*max(0.,dot(n,normalize(vec3(-.4,.75,.5)))))*uLight; }`,
`varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.);
  #include <colorspace_fragment>
  }`];

/** Guarda-chuva: cabo e copa de oito gomos, um sim, um não na cor. uv.x diz se é copa; uv.y, se o gomo é o escuro. */
function brollyGeo() {
  const P = [], N = [], T = [], R = 0.66, at = (i, r, y) => { const a = i / 8 * 6.2832; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, tri = (a, b, c, n, u, v) => { for (const p of [a, b, c]) { P.push(...p); N.push(...n); T.push(u, v); } };
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.2832; tri(at(i, R, 0.62), at(i + 1, R, 0.62), [0, 0.88, 0], [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5], 1, i % 2); }
  for (const [dx, dz] of [[0.016, 0], [0, 0.016]]) { tri([-dx, -0.1, -dz], [dx, -0.1, dz], [dx, 0.86, dz], [dz, 0.2, dx], 0, 0); tri([-dx, -0.1, -dz], [dx, 0.86, dz], [-dx, 0.86, -dz], [dz, 0.2, dx], 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); return g;
}

class Marks {
  constructor(geo, max, shader, name, opts = {}, color = false) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); this.max = max; this.n = 0;
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aK = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aP', this.aP); g.setAttribute('aK', this.aK); if (color) { this.aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aC', this.aC); } g.instanceCount = 0;
    this.U = { uT: { value: 0 }, uOn: { value: 1e9 }, uOff: { value: 1e9 }, uCalm: { value: 1 }, uBeat: { value: 0 }, uSway: { value: 0 }, uLight: { value: 1 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: shader[0], fragmentShader: shader[1], side: THREE.DoubleSide, toneMapped: false, ...opts }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = name; this.tail = 3;
  }
  begin() { this.n = 0; }
  put(x, y, z, ph, a, b, c, d, col) { const i = this.n; if (i >= this.max) return; this.aP.setXYZW(i, x, y, z, ph); this.aK.setXYZW(i, a, b, c, d); if (col && this.aC) this.aC.setXYZ(i, col[0], col[1], col[2]); this.n++; }
  end() { this.geo.instanceCount = this.n; this.aP.needsUpdate = this.aK.needsUpdate = true; if (this.aC) this.aC.needsUpdate = true; }
  on(t) { this.U.uOn.value = t; this.U.uOff.value = 1e9; }
  off(t) { if (this.U.uOff.value > t) this.U.uOff.value = t; }
  get lit() { return this.U.uOn.value < 1e8 && this.U.uOff.value > 1e8; }
  /** Só é desenhada entre acender e alguns segundos depois de apagar. */
  update(t, beat) { const U = this.U; U.uT.value = t; U.uBeat.value = beat; this.mesh.visible = this.n > 0 && t >= U.uOn.value && t < U.uOff.value + this.tail; if (!this.mesh.visible && t >= U.uOff.value + this.tail) U.uOn.value = U.uOff.value = 1e9; }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}

export class Night {
  constructor(k = 1) {
    this.group = new THREE.Group(); this.group.name = 'festa-noite'; const q = new THREE.PlaneGeometry(1, 1);
    this.lights = new Marks(q, Math.round(500 + 900 * k), LIGHT, 'festa-celulares', { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.lights.mesh.renderOrder = 8; this.lights.tail = 4;
    this.hankies = new Marks(new THREE.PlaneGeometry(1, 1, 1, 3), Math.round(200 + 400 * k), HANKY, 'festa-lencos'); this.brollies = new Marks(brollyGeo(), Math.round(160 + 360 * k), BROLLY, 'festa-guarda-chuvas', {}, true); this.brollies.tail = 2;
    this.group.add(this.lights.mesh, this.hankies.mesh, this.brollies.mesh);
  }
  setLight(v) { this.hankies.U.uLight.value = v; this.brollies.U.uLight.value = v; }
  setCalm(v) { for (const m of [this.lights, this.hankies, this.brollies]) m.U.uCalm.value = v; }
  update(t, beat) { this.lights.update(t, beat); this.hankies.update(t, beat); this.brollies.update(t, beat); }
  dispose() { this.lights.dispose(); this.hankies.dispose(); this.brollies.dispose(); this.group.removeFromParent(); }
}
