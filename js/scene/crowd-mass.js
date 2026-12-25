// Torcida em massa: uma InstancedMesh só. Toda a pose sai do shader, a partir do humor de cada lado (Mass.mood).
import * as THREE from './three.js';
import { C, mix, rng } from './geo.js';
import { solid } from './props.js';
import { SKINS } from './people.js';

// aPart.x = parte: 0 camisa, 1 pele, 2 cabelo/boné, 3 calça, 7 aba do boné, 8 camisa girando, 9 placa do mosaico.
// aPart.y = membro: 1/2 pernas, 3/4 braço, 5/6 antebraço (ímpar = esquerda).
function fanGeo() {
  const P = [], N = [], A = [], I = [];
  const lathe = (prof, seg, part, limb = 0, cx = 0, cz = 0, sz = 1) => {
    const base = P.length / 3;
    prof.forEach(([y, r], k) => {
      const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], dy = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dy, dr) || 1;
      for (let i = 0; i < seg; i++) { const t = (i + 0.5) / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(cx + c * r, y, cz + s * r * sz); N.push(c * Math.abs(dy) / l, -dr / l * Math.sign(dy || 1), s * Math.abs(dy) / l); A.push(part, limb); }
    });
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = base + k * seg + i, b = base + k * seg + j, c = a + seg, d = b + seg; I.push(a, c, b, b, c, d); }
  };
  const quad = (pts, part, n) => { const b = P.length / 3; pts.forEach((p) => { P.push(...p); N.push(...n); A.push(part, 0); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const q of [-1, 1]) lathe([[0, 0.09], [0.34, 0.1], [0.72, 0.13]], 4, 3, q < 0 ? 1 : 2, q * 0.12);
  lathe([[0.62, 0.2], [1.18, 0.29], [1.4, 0.21], [1.47, 0.06]], 6, 0, 0, 0, 0, 0.75);
  lathe([[1.42, 0.09], [1.6, 0.2], [1.76, 0.18]], 6, 1); lathe([[1.64, 0.215], [1.82, 0.19], [1.93, 0.001]], 6, 2, 0, 0, -0.03);
  for (const q of [-1, 1]) { const u = q < 0 ? 3 : 4; lathe([[1.06, 0.085], [1.39, 0.09]], 4, 0, u, q * 0.33); lathe([[0.72, 0.05], [0.8, 0.078], [1.1, 0.072]], 4, 1, u + 2, q * 0.33); }
  quad([[-0.11, 1.775, 0.42], [0.11, 1.775, 0.42], [0.17, 1.79, 0.12], [-0.17, 1.79, 0.12]], 7, [0, 1, 0.1]);
  for (const k of [0, 1, 2]) quad([[k / 3, 0, 0.5 - k * 0.1], [(k + 1) / 3, 0, 0.4 - k * 0.1], [(k + 1) / 3, 0, -0.4 + k * 0.1], [k / 3, 0, -0.5 + k * 0.1]], 8, [0, 1, 0]);
  quad([[-0.36, 0, 0.27], [0.36, 0, 0.27], [0.36, 0, -0.27], [-0.36, 0, -0.27]], 9, [0, 1, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g;
}

const HEAD = `
attribute vec2 aPart; attribute vec3 aSkin; attribute vec3 aLeg; attribute vec3 aTrim; attribute vec4 aAnim; attribute vec3 aKind;
uniform float uT; uniform float uBeat; uniform float uSit; uniform float uMosaic; uniform float uCalm; uniform vec4 uM[2]; uniform vec3 uN[2]; uniform vec2 uP[2]; uniform vec4 uCover; uniform vec4 uCover2; uniform vec3 uCard[3]; varying float vGlow;
vec2 rot2(vec2 q, float a){ float c=cos(a), s=sin(a); return vec2(c*q.x+s*q.y, -s*q.x+c*q.y); }
float has(float r, float x){ return smoothstep(r-.05, r+.05, x*1.1-.05); }
`;
const COLOR = `#include <color_vertex>
{ float p=aPart.x; vGlow=p>7.5?.32:0.; vec3 hair=mix(vec3(.018,.012,.01),vec3(.16,.07,.025),step(.75,fract(aAnim.w*57.3)));
  if(p>8.5) vColor.xyz=aKind.z<1.5?uCard[0]:aKind.z<2.5?uCard[1]:uCard[2]; else if(p>6.5) vColor.xyz=aTrim; else if(p>2.5) vColor.xyz=aLeg; else if(p>1.5) vColor.xyz=aKind.x>.5?aTrim:hair; else if(p>.5) vColor.xyz=aSkin; }`;
// aAnim = fase, lado (0 mandante, 1 visitante), calor do setor, sorteio. aKind = boné, sem camisa, placa (0 nada, 1..3 cor, -1 em pé no chão).
const POSE = `#include <begin_vertex>
{ int sd=aAnim.y<.5?0:1; vec4 m=uM[sd]; vec3 n=uN[sd]; float ph=aAnim.x, heat=aAnim.z, rn=aAnim.w, r2=fract(rn*7.31), r3=fract(rn*23.7);
  vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  // Onda da explosão: quem está longe do gol demora mais para acreditar.
  float g=smoothstep(0.,.4,n.z-distance(ip.xz,n.xy)/24.-r2*.18);
  float cov=step(uCover.x,ip.x)*step(ip.x,uCover.y)*step(ip.z,uCover.z+.3)*step(uCover.w,ip.z)*step((uCover.z-ip.z)/(uCover.z-uCover.w),1.)*step(1.-uCover2.x,(uCover.z-ip.z)/(uCover.z-uCover.w));
  float hot=.45+.75*heat;
  float jump=has(rn,m.y*hot)*g*(1.-cov), tense=max(has(r2,m.z),(1.-g)*step(.35,r2)), sad=has(r3,m.w), sing=has(r2,m.x*hot)*g*(1.-jump), clap=has(r3,uP[sd].x), boo=has(r2,uP[sd].y);
  float sit=uSit*step(rn,.86)*step(-.5,aKind.z)*(1.-jump);
  float chaos=clamp(m.y-1.,0.,1.), bt=uBeat*3.14159+ph*.06*(1.-chaos)+ph*chaos, up=abs(sin(bt)), pump=sin(bt*2.);
  float l=aPart.y, part=aPart.x, s=mod(l,2.)>.5?-1.:1.;
  if(l>2.5){
    float only=s>0.?1.:step(r3,.42), idle=.07*sin(uT*1.6+ph), sa=.08+idle, el=.22+step(.72,r3)*1.25, inw=step(.72,r3)*.3, fan=0.;
    sa=mix(sa,mix(.2,2.05+.5*pump*uCalm,only),sing); el=mix(el,mix(.3,.55,only),sing); inw*=1.-sing;
    float cl=sin(uT*13.*uCalm+ph); sa=mix(sa,1.45,clap); el=mix(el,.7,clap); inw=mix(inw,.55+.35*cl,clap);
    sa=mix(sa,s>0.?1.75+.45*sin(uT*9.*uCalm+ph):.9,boo); el=mix(el,s>0.?.25:1.3,boo);
    sa=mix(sa,2.9+.2*sin(bt*2.+s*.6),jump); el=mix(el,.12,jump); inw*=1.-jump; fan=jump;
    float tn=tense*(1.-jump)*(1.-clap); sa=mix(sa,2.3,tn); el=mix(el,1.75,tn); inw=mix(inw,.62,tn);
    float sd2=sad*step(.4,r2)*(1.-tn); sa=mix(sa,.05,sd2); el=mix(el,.1,sd2); inw*=1.-sd2;
    sa=mix(sa,.75,sit*(1.-clap)*(1.-boo)); el=mix(el,.7,sit*(1.-clap)*(1.-boo));
    if(aKind.y>.5&&s>0.){ sa=mix(sa,3.,max(sing,jump)); el=mix(el,.05,max(sing,jump)); }
    if(aKind.z>.5){ sa=mix(sa,2.75,uMosaic); el=mix(el,.1,uMosaic); inw*=1.-uMosaic; }
    if(l>4.5){ transformed.x-=s*inw*(1.08-transformed.y); transformed.yz=rot2(transformed.yz-vec2(1.08,0.),el)+vec2(1.08,0.); }
    transformed.yz=rot2(transformed.yz-vec2(1.36,0.),sa)+vec2(1.36,0.);
    transformed.x+=s*max(0.,transformed.y-1.36)*.55*fan;
  } else if(l>.5){ float t=(.72-transformed.y)/.72; vec3 q=transformed; q.y=.66-max(0.,t-.5)*.64; q.z+=min(t,.5)*1.1; transformed=mix(transformed,q,sit); }
  if(part>1.5&&part<2.5&&aKind.x<.5&&transformed.y<1.7) transformed.y-=.2*step(.8,fract(rn*13.1));
  if(part>6.5&&part<7.5) transformed=mix(vec3(0.,1.7,0.),transformed,step(.5,aKind.x));
  if(part>7.5&&part<8.5){ float a=uT*8.5*uCalm+ph, u=transformed.x, w=max(sing,jump)*step(.5,aKind.y), b=a-u*1.5; vec3 h=vec3(.4,2.02,.06); transformed=mix(vec3(0.,1.2,0.),h+vec3(cos(b),.14+.16*sin(b*3.),sin(b))*u*.8+vec3(-sin(b)*.2,.46,cos(b)*.2)*transformed.z,w); }
  if(part>8.5){ float w=uMosaic*step(.5,aKind.z); transformed=mix(vec3(0.,1.2,0.),vec3(transformed.x,2.12-transformed.z*.62+.05*sin(uT*2.+ip.x*.6),.12+transformed.z*.78),w); }
  if(transformed.y>1.44&&l<.5&&part<7.5){ transformed.z+=.09*sad; transformed.y-=.05*sad; }
  float sway=(.035+.075*sing)*uCalm; transformed.x+=transformed.y*sway*sin(uBeat*1.5708+ph*.1+ip.x*.05)*(1.-sit)+transformed.y*.015*sin(uT*1.3+ph);
  transformed.z+=transformed.y*.05*boo*sin(uT*5.+ph);
  transformed.y+=.07*sing*up*uCalm+jump*(.34+.3*r3)*up*uCalm+.012*sin(uT*2.1+ph*2.)-.34*sit;
}`;

/** Figura mais comum: 60% camisa do clube, 18% camisa reserva, resto camiseta comum; boné, e gente sem camisa girando a dela. */
export class Mass {
  constructor(max) {
    this.max = max; this.full = 0;
    const v4 = () => new THREE.Vector4();
    this.U = { uT: { value: 0 }, uBeat: { value: 0 }, uSit: { value: 0 }, uMosaic: { value: 0 }, uCalm: { value: 1 }, uM: { value: [v4(), v4()] }, uN: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uP: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uCover: { value: new THREE.Vector4(1, 0, 0, -1) }, uCover2: { value: v4() }, uCard: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color('#f4f1e8')] } };
    this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = HEAD + s.vertexShader.replace('#include <color_vertex>', COLOR).replace('#include <begin_vertex>', POSE); s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow;'); };
    this.mat.customProgramCacheKey = () => 'atm-mass';
    const g = this.geo = fanGeo(); this.A = {};
    for (const [k, n] of [['aSkin', 3], ['aLeg', 3], ['aTrim', 3], ['aAnim', 4], ['aKind', 3]]) { this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); g.setAttribute(k, this.A[k]); }
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.name = 'torcida';
  }
  /** list: [{ x, y, z, ry, away, stand, card }] em coordenadas de mundo; heat(p) → 0..1. */
  fill(list, home, away, heat, seed) {
    const r = rng(seed), d = new THREE.Object3D(), H = [solid(home.primary), solid(home.secondary)], V = [solid(away.primary), solid(away.secondary)], other = ['#f1ede4', '#3b4650', '#c7ccd0', '#a5563c', '#5f7f9c', '#d8b25a'], legs = ['#33445a', '#4a4640', '#7c7364', '#262b30', '#c9c0ad'];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } // ordem sorteada: cortar a lista rareia por igual
    const n = Math.min(list.length, this.max), { aSkin, aLeg, aTrim, aAnim, aKind } = this.A;
    for (let i = 0; i < n; i++) {
      const s = list[i], T = s.away ? V : H, c = r(), q = r(), w = r(), k = r(), h = heat(s), sk = C(SKINS[Math.floor(w * SKINS.length)]), bare = k < 0.05 + 0.05 * h;
      const shirt = c < 0.6 ? T[0] : c < 0.8 ? T[1] : C(other[Math.floor(q * other.length)]), trim = c < 0.6 ? T[1] : c < 0.8 ? T[0] : T[Math.floor(q * 2)];
      d.position.set(s.x + (q - 0.5) * 0.16, s.y, s.z); d.rotation.set(0, s.ry + (w - 0.5) * 0.5, 0); d.scale.setScalar(0.9 + q * 0.16); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
      this.mesh.instanceColor.setXYZ(i, ...(bare ? sk : mix(shirt, '#000000', q * 0.15))); aSkin.setXYZ(i, ...sk); aLeg.setXYZ(i, ...C(legs[Math.floor(k * 97) % legs.length])); aTrim.setXYZ(i, ...(bare ? T[0] : trim));
      aAnim.setXYZW(i, r() * 6.28, s.away ? 1 : 0, h, r()); aKind.setXYZ(i, r() < 0.27 ? 1 : 0, bare ? 1 : 0, s.stand ? -1 : s.card || 0);
    }
    for (const k in this.A) this.A[k].needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
    this.U.uCard.value[0].setRGB(...H[0]); this.U.uCard.value[1].setRGB(...H[1]); this.full = n; this.mesh.count = n;
  }
  setDensity(k) { this.mesh.count = Math.round(this.full * k); }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
