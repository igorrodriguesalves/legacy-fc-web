// A arquibancada da partida em metros, numa malha só: cada bloco de fileiras é UM quadrilátero inclinado, e o degrau, a cadeira e a escada saem da conta no shader.
// O raio de cada pixel desce do plano da ponta dos encostos até bater em cadeira, piso ou espelho: vale de cima e da beira do campo, sem uma malha por fileira.
// O plano passa pelo pé dos espelhos, sempre abaixo do degrau de verdade: quem desenha gente nos setores (crowd-far.js) nunca fica atrás dele.
import * as THREE from './three.js';
import { C } from './geo.js';

export const SEATS = 0, STAIR = 1, BARE = 2, WORD = 3;   // cadeiras; escada do corredor; cimento liso ou tábua (geral em pé); cadeiras com a sigla do clube

const PARS_V = 'attribute vec2 aL; attribute vec4 aD; attribute vec4 aK; attribute vec3 aC;\nvarying vec2 vL; varying vec4 vD; varying vec4 vK; varying vec3 vC2; varying vec3 vWs;\n';
const PARS_F = `varying vec2 vL; varying vec4 vD; varying vec4 vK; varying vec3 vC2; varying vec3 vWs; uniform sampler2D uWord; uniform vec4 uWordR; uniform vec3 uFloor;
vec3 lanN; float lh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;
// vL: x em metros ao longo da fileira (0 no meio do bloco), y em fileiras a partir da frente. vD: fundo do piso, altura do espelho, largura da cadeira, tipo. vK: rumo (seno e cosseno de ry), fileira e coluna de partida (cor).
const MAIN = `
{
  float st=vD.x, rise=vD.y, seat=vD.z; int kind=int(vD.w+.5); vec3 D=normalize(vWs-cameraPosition); float s=vK.x, c=vK.y;
  float du=D.x*c-D.z*s, dv=-(D.x*s+D.z*c)/st, dy=D.y; bool chair=kind==0||kind==3; float H=chair?.55:0., half2=kind==1?.5:1.; if(kind==1){ st*=.5; rise*=.5; dv*=2.; }
  float v0=kind==1?vL.y*2.:vL.y, q=dy-dv*rise, fw=max(fwidth(v0),1e-5), fu=fwidth(vL.x)/seat, lod=smoothstep(.3,.85,fw); if(q>-1e-4) q=-1e-4; if(abs(dv)<1e-4) dv=1e-4;
  float l0=max((H+rise+(kind==1?rise:0.))/q,-9.); vec3 P=vec3(vL.x+l0*du,v0+l0*dv,(v0-(kind==1?2.:1.))*rise+l0*dy); vec3 base=diffuseColor.rgb, hit=uFloor; float ao=1., done=0.; vec2 id=vec2(0.); lanN=vec3(0.,1.,0.); vec3 F=vec3(s,0.,c);
  for(int k=0;k<4;k++){
    float i=floor(P.y+(dv>0.?1e-4:-1e-4)), yi=P.z-i*rise, vb=i+.8, best=1e9; int what=0; float lm;
    if(dy<-1e-4){ lm=-yi/dy; float vf=P.y+lm*dv; if(vf>=i&&vf<=i+1.){ best=lm; what=1; } }
    if(dv>0.){ lm=(i+1.-P.y)/dv; float yr=yi+lm*dy; if(yr<rise&&lm<best){ best=lm; what=2; } }
    if(chair){
      if(dy<-1e-4){ lm=(.45-yi)/dy; float vp=P.y+lm*dv; if(lm>=0.&&vp>i+.24&&vp<vb&&lm<best){ float x=fract((P.x+lm*du)/seat); if(abs(x-.5)<.46||fu>.35){ best=lm; what=3; } } }
      lm=(vb-P.y)/dv; if(lm>=0.&&lm<best){ float y=yi+lm*dy, x=abs(fract((P.x+lm*du)/seat)-.5); if(y>.3&&y<.86-.05*smoothstep(.3,.46,x)&&(x<.46||fu>.35)){ best=lm; what=4; } }
    }
    if(what>0){ vec3 h=P+vec3(du,dv,dy)*best; float y=h.z-i*rise, f=h.y-i; id=vec2(floor(h.x/seat),i); done=1.;
      if(what==1){ ao=mix(1.,chair?.42:.72,smoothstep(.1,1.,f)); if(kind==1){ float e=1.-smoothstep(.1,.16+fw,f); hit=mix(base,vC2,e*.85); } else if(kind==2) hit=mix(base,vC2,1.-smoothstep(.05,.09+fw,f)); else hit=uFloor; }
      else if(what==2){ lanN=F; ao=mix(chair?.4:.62,.92,clamp(y/rise,0.,1.)); hit=kind==1?base*.86:kind==2?base*.82:uFloor*.86; }
      else { hit=base; if(what==4){ lanN=normalize(F+vec3(0.,.25,0.)); ao=mix(.62,1.04,clamp((y-.3)/.5,0.,1.)); } else ao=.86; if(dv<0.&&what==4){ lanN=-F; ao*=.8; } }
      break; }
    float step2=dv>0.?(i+1.-P.y)/dv:(i-P.y)/dv; P+=vec3(du,dv,dy)*(step2+1e-4);
  }
  // Cor da cadeira: a do bloco, com um pingo de desbotado; as letras da sigla vêm do mapa de bits.
  vec3 paint=base; float row=vK.z+(done>.5?id.y:floor(v0));
  if(kind==3){ vec2 g=vec2((vWs.x-uWordR.x)/uWordR.y,(uWordR.z-row-.5)/uWordR.w); if(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.&&texture2D(uWord,vec2(g.x,1.-g.y)).r>.5) paint=vC2; }
  if(chair&&(length(hit-base)<1e-4)) hit=paint*(.9+.2*lh(id+vK.zw)); if(kind==2) hit*=.94+.1*lh(floor(vec2(vWs.x*.4+vWs.z*.7,v0)));
  if(done<.5){ hit=chair?paint:base; ao=.7; }
  // De longe a fileira é menor que um pixel: vira a média.
  vec3 far=kind==1?mix(base,vC2,.2)*.86:chair?mix(paint,uFloor,.2)*.78:base*.86; diffuseColor.rgb=mix(hit*ao,far,lod); lanN=normalize(mix(lanN,vec3(0.,.86,0.)+F*.5,lod));
}`;

/** Material dos lances. word: mapa de bits da sigla (THREE.DataTexture) ou null; floor: cor do cimento. */
function slabMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'lances';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = PARS_V + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=aL; vD=aD; vK=aK; vC2=aC; vWs=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = PARS_F + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${MAIN}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mat3(viewMatrix)*lanN);');
  }; return m;
}

/** Junta os blocos. Cada bloco: quatro cantos no chão do estádio e as coordenadas deles na fileira. */
export class Slabs {
  constructor() { this.a = { position: [], normal: [], color: [], aL: [], aD: [], aK: [], aC: [] }; this.n = 0; }
  /** Q: quatro [x, y, z] (frente esquerda, frente direita, fundo direita, fundo esquerda de quem olha do campo); L: os mesmos em [metros, fileiras]. o: { step, rise, seat, kind, ry, row, col, c1, c2 }. */
  add(Q, L, o) {
    const A = this.a, c1 = C(o.c1), c2 = C(o.c2 || o.c1), s = Math.sin(o.ry), c = Math.cos(o.ry), l = Math.hypot(o.step, o.rise), n = [s * o.rise / l, o.step / l, c * o.rise / l];
    for (const i of [0, 1, 2, 0, 2, 3]) { A.position.push(...Q[i]); A.normal.push(...n); A.color.push(...c1); A.aC.push(...c2); A.aL.push(...L[i]); A.aD.push(o.step, o.rise, o.seat || 0.5, o.kind || 0); A.aK.push(s, c, o.row || 0, o.col || 0); } this.n += 2;
  }
  mesh(mat) { if (!this.n) return null; const g = new THREE.BufferGeometry(), k = { aL: 2, aD: 4, aK: 4 }; for (const q in this.a) g.setAttribute(q, new THREE.Float32BufferAttribute(this.a[q], k[q] || 3)); this.a = null; const m = new THREE.Mesh(g, mat); m.name = 'lances'; m.castShadow = true; m.receiveShadow = true; return m; }
}
/** Material com a sigla: bits é a matriz de textBits(); x0 e x1, de onde a onde ela vai no lado N (em x do mundo); row0 e rows, a fileira de baixo e a altura em fileiras. */
export function slabs(floor, word = null) {
  let tex = null; const U = { uFloor: { value: new THREE.Vector3(...C(floor)) }, uWord: { value: null }, uWordR: { value: new THREE.Vector4(0, 1, -99, 1) } };
  if (word) { const { bits, x0, x1, row0, rows } = word, H = bits.length, W = bits[0].length, D = new Uint8Array(W * H * 4); bits.forEach((r, j) => r.forEach((v, i) => { const k = ((H - 1 - j) * W + i) * 4; D[k] = D[k + 1] = D[k + 2] = v ? 255 : 0; D[k + 3] = 255; })); tex = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true; U.uWord.value = tex; U.uWordR.value.set(x0, x1 - x0, row0 + rows, rows); }
  else { tex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); tex.needsUpdate = true; U.uWord.value = tex; }
  const mat = slabMaterial(U); return { mat, U, dispose() { mat.dispose(); tex.dispose(); } };
}
