// O gramado visto de dentro do campo: um plano só, na altura do pé, com corte, falhas, barro, poça e cal calculados no shader, e folhas de grama de verdade em volta da câmera.
// Nada de linha pairando acima da grama: a marcação é pintada na mesma superfície, com a borda sempre lisa. Nasce sob demanda (stadium-near.js) e só aparece de perto.
import { fieldShader } from './stadium-surface.js';
import { quality, onQuality } from './quality.js';
import * as THREE from './three.js';
import { C, rng, roundRect } from './geo.js';
import { MAQUETE } from './scale.js';
import { stripeCount } from './stadium-optics.js';

const F = (n) => { const s = String(+n.toFixed(4)); return s.includes('.') ? s : s + '.'; };
export const TURF_Y = 0.1;                         // a mesma altura em que os atores pisam (match.js)
const NP = 10, NQ = 2;                             // manchas de terra e poças que o shader aceita

// ---- Ruídos num só mapa de 256 px, feito uma vez: r folhas de grama, g tufos, b pedrisco, a manchas largas. Com mipmap, some sem cintilar.
let TX = null;
export function turfNoise() {
  if (TX) return TX; const N = 256, r = rng(77), D = new Uint8Array(N * N * 4), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true });
  const wrap = (x, y, m, fn) => { for (const i of [-N, 0, N]) for (const j of [-N, 0, N]) if (x + i > -m && x + i < N + m && y + j > -m && y + j < N + m) fn(x + i, y + j); };
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round'; for (let i = 0; i < 5600; i++) { const x = r() * N, y = r() * N, a = -Math.PI / 2 + (r() - 0.5) * 1.7, L = 4 + r() * 9, k = r() < 0.5 ? 30 + r() * 60 : 165 + r() * 80; g.strokeStyle = `rgba(${k},${k},${k},${0.35 + r() * 0.35})`; g.lineWidth = 0.8 + r() * 0.8; wrap(x, y, 14, (u, v) => { g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.cos(a) * L, v + Math.sin(a) * L); g.stroke(); }); }
  const blade = g.getImageData(0, 0, N, N).data; g.fillStyle = '#787878'; g.fillRect(0, 0, N, N); for (let i = 0; i < 2600; i++) { const x = r() * N, y = r() * N, q = 0.5 + r() * r() * 2.6, k = r() < 0.55 ? 50 + r() * 50 : 150 + r() * 95; g.fillStyle = `rgba(${k},${k},${k},.6)`; wrap(x, y, 4, (u, v) => { g.beginPath(); g.ellipse(u, v, q, q * 0.75, k, 0, 7); g.fill(); }); }
  const grit = g.getImageData(0, 0, N, N).data, grid = (n) => Array.from({ length: n * n }, () => r()), fbm = (n0) => { const L = [grid(n0), grid(n0 * 2), grid(n0 * 4)]; return (x, y) => { let s = 0, a = 0.54; for (let o = 0; o < 3; o++) { const n = n0 << o, G = L[o], u = x / N * n, v = y / N * n, i = u | 0, j = v | 0; let fx = u - i, fy = v - j; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const i1 = (i + 1) % n, j1 = (j + 1) % n, p = G[j * n + i], q = G[j * n + i1], t = G[j1 * n + i], w = G[j1 * n + i1]; s += a * (p + (q - p) * fx + (t + (w - t) * fx - p - (q - p) * fx) * fy); a *= 0.5; } return s / 0.945; }; };
  const clump = fbm(12), blot = fbm(5), to = (v) => Math.max(0, Math.min(255, Math.round(((v - 0.5) * 1.5 + 0.5) * 255))); for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k += 4) { D[k] = blade[k]; D[k + 1] = to(clump(x, y)); D[k + 2] = grit[k]; D[k + 3] = to(blot(x, y)); }
  TX = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); TX.wrapS = TX.wrapT = THREE.RepeatWrapping; TX.minFilter = THREE.LinearMipmapLinearFilter; TX.magFilter = THREE.LinearFilter; TX.generateMipmaps = true; TX.anisotropy = 8; TX.needsUpdate = true; return TX;
}

/** A cor do chão num ponto do campo. Serve ao plano (fragmento) e às folhas (vértice). aa: tamanho do pixel no chão, para a borda da cal.
 *  As medidas vêm da régua R (scale.js): o mesmo código desenha a miniatura da maquete e o campo de 105 × 68 da partida. */
const groundSrc = (R) => { const FA = R.a, FB = R.b, real = R.real, BX = F(R.box.x), BZ = F(R.box.z), SX = F(R.six.x), SZ = F(R.six.z), SPX = F(R.spot.x), wear = real ? { gx: 2.4, rx: 4.4, rz: 6.4, lx: 0.45, lz: '.5', lk: '.62', sk: '1.1', ck: '.55', tk: '.2' } : { gx: 0.75, rx: 1.75, rz: 2.75, lx: 0.2, lz: '.8', lk: '1.15', sk: '1.9', ck: '1.05', tk: '.45' }; return `
uniform sampler2D uTx; uniform float uWet,uDim; uniform vec3 uCa,uCb,uDry,uSoil,uCal,uOut; uniform vec4 uK,uW; uniform vec3 uE; uniform vec4 uP[${NP}],uQ[${NQ}];
float seg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,w=p-a; return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.)); }
float rct(vec2 p,vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float marks(vec2 p){
  vec2 q=abs(p); float w=uK.y, d=min(abs(rct(p,vec2(${F(FA)},${F(FB)}))),seg(q,vec2(0.),vec2(0.,${F(FB)})));
  d=min(d,abs(length(p)-${F(R.circle)})); d=min(d,min(seg(q,vec2(${BX},${BZ}),vec2(${F(FA)},${BZ})),seg(q,vec2(${BX},0.),vec2(${BX},${BZ})))); d=min(d,length(vec2(q.x-${SPX},q.y))-.11+w);
  if(uK.w>.5){ d=min(d,min(seg(q,vec2(${SX},${SZ}),vec2(${F(FA)},${SZ})),seg(q,vec2(${SX},0.),vec2(${SX},${SZ})))); d=min(d,length(p)-.13+w);
    if(q.x<${BX}) d=min(d,abs(length(q-vec2(${SPX},0.))-${F(R.arc.r)})); if(q.x<${F(FA)}&&q.y<${F(FB)}) d=min(d,abs(length(q-vec2(${F(FA)},${F(FB)}))-${real ? F(R.corner) : '.62'})); }
  return d;
}
/** c: cor; g: quanto é grama; w: x água, y barro. */
void ground(vec2 p,float aa,out vec3 c,out float g,out vec2 w){
  vec4 n=TEX(uTx,p*.66),m=TEX(uTx,mat2(.8,.6,-.6,.8)*p*.117+.37); vec2 q=abs(p); float bl=n.r-.5,cl=n.g-.5,big=m.a-.5,mid=m.g-.5;
  // Corte: faixas de fora a fora; na arena, o vaivém cruzado aparece de leve.
  float f=fract((p.x+${F(FA)})*uK.x/${F(FA * 4)}+.25), e=.012+aa*uK.x/${F(FA * 4)}, s=smoothstep(-e,e,abs(f-.5)-.25+cl*.012), z=fract(p.y/${F(FB / 2)}*.5+.25); vec3 t=mix(uCa*1.07,uCb*.87,s); t*=1.+uE.x*(smoothstep(-.02,.02,abs(z-.5)-.25)-.5);
  t*=1.+bl*.62+cl*.2+mid*.16; t=mix(t,t*uDry*1.22,clamp(big*2.4-.25+uE.y,0.,1.)*uE.z+max(0.,mid)*uE.z*.5);
  // Falhas: pequena área, marca do pênalti, saída de bola, manchas próprias do campo.
  float r=uW.x*(1.-length(vec2((q.x-${F(FA - wear.gx)})/${F(wear.rx)},p.y/${F(wear.rz)}))); r=max(r,uW.x*(1.1-length(vec2(q.x-${F(FA - wear.lx)},p.y*${wear.lz}))*${wear.lk})); r=max(r,uW.y*(1.-length(vec2(q.x-${SPX},p.y))*${wear.sk})); r=max(r,uW.y*(.8-length(p)*${wear.ck})); r=max(r,uW.y*.5*(1.-abs(q.y-${F(FB + 0.62)})*2.4)*step(p.x*p.y,0.));
  for(int i=0;i<${NP};i++){ vec4 k=uP[i]; if(k.z>0.) r=max(r,1.-length((p-k.xy)/k.zw)); }
  float soil=max(uW.z,smoothstep(.1,.46,r+cl*.5+mid*.35+bl*.34)*max(smoothstep(-.02,.12,r),min(1.,uK.z*2.))); soil*=1.-uE.x*2.;
  vec3 k=uSoil*(1.+(n.b-.5)*.5+mid*.3+big*.34+bl*.12);
  // Terrão: moitas de capim na beira e aqui e ali, no lugar da grama.
  float edge=rct(p,vec2(${F(FA + 0.4)},${F(FB + 0.3)})); if(uW.z>.5){ float v=smoothstep(.0,1.7,edge+mid*2.2+cl*1.1)+smoothstep(.27,.42,big+cl*.28-.5*exp(-length(vec2(q.x-${F(FA - 2.5)},p.y*.8))*${wear.tk})); soil=1.-clamp(v,0.,1.)*smoothstep(.2,.7,v*.75+bl*.8+.3); }
  c=mix(t,k,soil); g=1.-soil;
  // Fora do campo: capim, grama sintética ou piso de cimento com as juntas.
  float o=rct(p,vec2(${F(FA + R.apron.x)},${F(FB + R.apron.z)})), a2=max(aa,.02); if(uW.w<1.5){ float k2=smoothstep(-a2,a2,o+cl*.1+bl*.06); vec3 u=uOut*(1.+bl*(uW.w>.5?.34:.8)+cl*.24+mid*.2); if(uW.z<.5){ c=mix(c,u,k2*(1.-soil)); } }
  else { float k2=smoothstep(-a2*.6,a2*.6,o+(n.r-.62)*.13); vec2 j=abs(fract(p/1.6+.13)-.5)*1.6; float jt=smoothstep(.028+aa,.012,.8-max(j.x,j.y)); vec3 u=uOut*(1.+(n.b-.5)*.18+mid*.18+big*.2)*(1.-jt*.35); u=mix(u,uCb*.8,jt*smoothstep(.1,.4,mid+cl)*.7); c=mix(c,u,k2); g*=1.-k2; }
  // Cal: borda comida pela folha, falha de rolo e desgaste onde a grama já foi.
  float d=marks(p),h=uK.y*(1.+cl*.12), l=1.-smoothstep(-aa,aa,d-h+bl*.028*uE.y*4.+bl*.012); float gone=smoothstep(.62-uK.z*.6,.95-uK.z*.45,.5+m.g*.55-.28+cl*.5+n.b*.16)*uK.z+soil*(1.-uW.z)*.42; c=mix(c,uCal*(.9+bl*.26+cl*.1),l*clamp(1.-gone,0.,1.)*.96);
  // Poça: barro escuro em volta, espelho d'água no meio.
  w=vec2(0.); for(int i=0;i<${NQ};i++){ vec4 k3=uQ[i]; if(k3.z>0.){ float u=1.-length((p-k3.xy)/k3.zw)+cl*.16+mid*.24; w=max(w,vec2(smoothstep(.2,.26+aa*.3,u),smoothstep(-.32,.2,u))); } }${real ? ' w*=smoothstep(.2,.55,uWet);' : ''} c*=1.-.24*uWet; c=mix(c,uSoil*.42*(1.+cl*.4),w.y*.85); g*=1.-w.y;
}`; };

/** Aparência por nível. a, b: faixas; dry: tom do seco; soil: terra; cal; out: em volta; k: faixas, meia-espessura da linha, falha da cal, marcação completa; w: pequena área, marcas, terrão, piso de fora (0 capim, 1 sintético, 2 cimento); e: xadrez, seco, força do seco. */
const LOOK = [
  { a: '#8f9a4c', b: '#87934a', dry: '#ffffff', soil: '#c08a54', cal: '#efe3cc', out: '#9c9450', k: [8, 0.075, 0.85, 0], w: [0, 0, 1, 0], e: [0, 0.2, 0] },
  { a: '#8a9d45', b: '#7c9340', dry: '#dcc071', soil: '#b98d56', cal: '#f2f2e2', out: '#84923f', k: [8, 0.07, 0.5, 1], w: [1.15, 1, 0, 0], e: [0, 0.18, 0.75] },
  { a: '#74a844', b: '#659c3d', dry: '#d9c878', soil: '#a78b56', cal: '#fafcf3', out: '#739c47', k: [16, 0.07, 0.24, 1], w: [0.82, 0.8, 0, 0], e: [0, 0.05, 0.5] },
  { a: '#68ab43', b: '#569a39', dry: '#e2d587', soil: '#9c8a50', cal: '#fbfdf6', out: '#c3bba9', k: [16, 0.07, 0.12, 1], w: [0.55, 0.62, 0, 2], e: [0, -0.05, 0.35] },
  { a: '#5fae45', b: '#4b983a', dry: '#eadf95', soil: '#8f8748', cal: '#ffffff', out: '#b9b3a4', k: [16, 0.07, 0.05, 1], w: [0.4, 0.5, 0, 2], e: [0.03, -0.1, 0.25] },
  { a: '#5ab548', b: '#439b3c', dry: '#f2ecb0', soil: '#7f8a44', cal: '#ffffff', out: '#3f7f38', k: [16, 0.07, 0, 1], w: [0.24, 0.35, 0, 1], e: [0.075, -0.15, 0.15] },
  { a: '#57b64a', b: '#3e9a3d', dry: '#f2ecb0', soil: '#7f8a44', cal: '#ffffff', out: '#3f7f38', k: [16, 0.07, 0, 1], w: [0.24, 0.35, 0, 1], e: [0.075, -0.15, 0.15] },
];
const vec3 = (c) => new THREE.Vector3(...C(c)), LAWN = '#8fae58';

/** Uniformes do gramado: patches [[x, z, rx, rz]] são as manchas que pitchField() já desenha de cima. */
function uniforms(lv, around, patches, R) {
  const L = LOOK[lv], real = R.real, ks = real ? 1.9 : 1, K = real ? [stripeCount(lv, R), 0.06, L.k[2], L.k[3]] : L.k, Q = (lv === 0 ? [[6.5, -3.4, 2.9, 1.6], [-9, 5, 1.7, 1.05]] : lv === 1 ? [[14.4, -1.7, 0.95, 0.5]] : []).map(([x, z, rx, rz]) => (real ? [lv ? R.a - 1.6 * ks : x * R.kx, lv ? z * ks : z * R.kz, rx * ks, rz * ks] : [x, z, rx, rz])), pad = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] || [0, 0, 0, 0]))), soft = around === LAWN || (lv === 4 && around && around !== '#b9b3a4') ? 0 : L.w[3];
  return { uWet: { value: 0 }, uDim: { value: 1 }, uTx: { value: turfNoise() }, uCa: { value: vec3(L.a) }, uCb: { value: vec3(L.b) }, uDry: { value: vec3(L.dry) }, uSoil: { value: vec3(L.soil) }, uCal: { value: vec3(L.cal) }, uOut: { value: vec3(around && lv > 2 ? around : L.out) }, uK: { value: new THREE.Vector4(...K) }, uW: { value: new THREE.Vector4(L.w[0], L.w[1], L.w[2], soft) }, uE: { value: new THREE.Vector3(...L.e) }, uP: { value: pad(patches, NP) }, uQ: { value: pad(Q, NQ) } };
}
/** Sombra nítida da trave e do travessão, casada com a direção do sol: a do mapa geral sai borrada de perto. */
const postSrc = (R) => { const FA = R.a, GW = R.goal.a, GH = F(R.goal.h); return `float pole(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,w=p-a; float t=clamp(dot(w,e)/dot(e,e),0.,1.); return smoothstep(.055+t*.03,.09+t*.11,length(w-e*t)); }
float frameShade(vec2 p){ float s=p.x<0.?-1.:1.; vec2 k=uSun.xy; vec2 a=vec2(s*${F(FA)},-${F(GW)}),b=vec2(s*${F(FA)},${F(GW)}); if(p.y<-${F(GW + 4.5)}||p.y>${F(GW + 2)}||abs(p.x)<${F(FA - 5)}) return 1.; return min(min(pole(p,a,a+k*${GH}),pole(p,b,b+k*${GH})),min(1.,pole(p,a+k*${GH},b+k*${GH})+.12)); }`; };
const SRC = new Map(), srcOf = (R) => { if (!SRC.has(R)) SRC.set(R, { ground: groundSrc(R), post: postSrc(R), key: R.real ? '-real' : '' }); return SRC.get(R); };

/** Plano do gramado. around: [meia largura, meia profundidade, raio, cor] do piso em volta. R: a régua (scale.js); sem ela, a da maquete. */
export function makeTurf(mats, lv, { around = null, patches = [], R = MAQUETE } = {}) {
  const [aw, ad, ar] = around || (R.real ? (lv ? [R.a + 6.5, R.b + 5, 6] : [R.a + 8, R.b + 6.5, 8]) : lv ? [18.3, 12.9, 4] : [19.4, 13.6, 5]), U = uniforms(lv, around?.[3], patches, R), g = new THREE.Group(), S = srcOf(R), GROUND = S.ground, POST = S.post; g.name = 'gramado';
  const P = roundRect(0, 0, aw * 2, ad * 2, ar, 8), pos = [], tri = THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(...q)), []); for (const [i, j, k] of tri) for (const q of [P[i], P[k], P[j]]) pos.push(q[0], 0, q[1]);
  const geo = new THREE.BufferGeometry(), n = pos.length / 3; geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const sun = { value: new THREE.Vector2(68 / 84, -74 / 84) }, mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); let ultra = quality.ultra;
  const offFinish = onQuality(() => {
    if (ultra !== quality.ultra) {
      ultra = quality.ultra;
      mat.needsUpdate = blades.material.needsUpdate = true;
    }
  });
  mat.customProgramCacheKey = () => 'gramado-perto' + S.key + (ultra ? '-ultra' : ''); mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uSun: sun, uT: mats.time }); s.vertexShader = 'varying vec2 vP; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xz; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP; varying vec3 vW; uniform vec2 uSun; uniform float uT;\n#define TEX texture2D\n${GROUND}\n${POST}`)
      .replace('#include <color_fragment>', 'vec3 gC; float gG; vec2 gW; { vec2 fw=fwidth(vP); float dd=marks(vP), aa=clamp(fwidth(dd),.0015,fw.x+fw.y); ground(vP,aa*.75,gC,gG,gW); } diffuseColor.rgb=gC;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/\(\s*directLight\.visible && receiveShadow\s*\) \? getShadow\(\s*directionalShadowMap[^;]*: 1\.0;/, (m) => m.replace(/;$/, '') + '; directLight.color *= frameShade(vP);'))
      .replace('#include <opaque_fragment>', `if(uWet>.01){ vec3 v=normalize(cameraPosition-vW); outgoingLight+=uWet*pow(1.-clamp(v.y,0.,1.),4.)*vec3(.075,.09,.10)*uDim; } if(gW.x>.01){ vec3 v=normalize(cameraPosition-vW); vec2 r=vP*7.; float rip=sin(r.x+sin(r.y*1.3+uT*.9))*.012; float fr=pow(clamp(1.-v.y+rip,0.,1.),2.2); outgoingLight=mix(outgoingLight*.75,mix(vec3(.50,.68,.78),vec3(.07,.17,.24),clamp(v.y*1.35+rip*5.,0.,1.))*uDim,gW.x*(.34+.62*fr)); vec2 gl=fract(r*.9+uT*.03)-.5; outgoingLight+=gW.x*vec3(.9,.85,.7)*smoothstep(.09,.0,length(gl*vec2(1.,2.6))+rip*3.)*.5*fr; }\n#include <opaque_fragment>`);
    if (ultra) fieldShader(s, mats, lv, turfNoise, 0, R);
  };
  const m = new THREE.Mesh(geo, mat); m.position.y = TURF_Y; m.receiveShadow = true; m.name = 'gramado-perto'; g.add(m); const blades = makeBlades(mats, lv, U, [aw - 0.3, ad - 0.3], R); g.add(blades); g.userData.blades = blades; g.userData.sun = sun.value; /* direção da sombra da trave: sky.js acerta com a hora */ g.userData.wet = (k, night = 0) => { U.uWet.value = k; U.uDim.value = 1 - night * 0.8; }; g.userData.dispose = () => { offFinish(); mat.dispose(); blades.material.dispose(); }; return g;
}

/** Folhas de grama em volta da câmera: um tapete que se repete no mundo e segue a lente sem deslizar. Pegam a cor do chão, cal inclusive, e somem na beira do tapete. */
function makeBlades(mats, lv, U, [mw, md], R = MAQUETE) {
  const FA = R.a, FB = R.b, S = srcOf(R), GROUND = S.ground, SPAN = 10, N = lv === 0 ? 2600 : 5800, r = rng(31 + lv), geo = new THREE.InstancedBufferGeometry(), P = [], A = [];
  for (let k = 0; k < 4; k++) { const t = k * 2.4 + 0.4, w = 0.0065, x = Math.cos(t) * 0.034, z = Math.sin(t) * 0.034, a = t * 2.3, dx = Math.cos(a) * w, dz = Math.sin(a) * w, L = 0.75 + (k % 3) * 0.22, bx = Math.cos(t + 0.5) * 0.026, bz = Math.sin(t + 0.5) * 0.026; P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + bx, L, z + bz); A.push(0, 0, 1); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setAttribute('aTip', new THREE.Float32BufferAttribute(A, 1));
  const I = new Float32Array(N * 4); for (let i = 0; i < N; i++) { I[i * 4] = r() * SPAN; I[i * 4 + 1] = r() * SPAN; I[i * 4 + 2] = r(); I[i * 4 + 3] = r(); } geo.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); geo.instanceCount = N;
  const uC = { value: new THREE.Vector2() }, uH = { value: [0.075, 0.056, 0.044, 0.039, 0.035, 0.032, 0.03][lv] }, mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); mat.customProgramCacheKey = () => 'folhas-perto' + S.key + (quality.ultra ? '-ultra' : '');
  // Mesmos tufos. Em Ultra eles ocupam menos chão. A segunda camada na textura
  // do gramado assume a distância em que uma folha já é menor que o pixel.
  const width = () => quality.ultra ? 5.8 : SPAN;
  mat.onBeforeCompile = (s) => {
    const fine = quality.ultra;
    if (fine) s.uniforms.uWindDrift = mats.sky.drift;
    Object.assign(s.uniforms, U, { uC, uH, uT: mats.time }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aI; attribute float aTip; uniform vec2 uC; uniform float uH,uT; ${fine ? 'uniform float uWindDrift;' : ''} varying vec3 vC;\n#define TEX(a,b) textureLod(a,b,1.)\n${GROUND}`)
      .replace('#include <begin_vertex>', `const float S=${F(width())}; vec2 o=uC-.5*S+mod(aI.xy*${F(width()/SPAN)}-(uC-.5*S),S); vec3 gc; float gg; vec2 gw; ground(o,.02,gc,gg,gw);
        float far=length(o-uC)/(.5*S), keep=smoothstep(1.,.72,far)*smoothstep(.25,.6,gg)*step(abs(o.x),${F(mw)})*step(abs(o.y),${F(md)}); vec2 q=abs(o);
        float wild=smoothstep(.0,.9,rct(o,vec2(${F(FA + R.apron.x + 0.1)},${F(FB + R.apron.z + 0.1)})))*(uW.w<.5?1.4:0.)+(1.-smoothstep(.08,.2,length(vec2(q.x-${F(FA)},q.y-${F(R.goal.a)}))))*1.6+uW.z*.8; float cal=1.-smoothstep(uK.y,uK.y+.03,marks(o)), h=uH*(.55+.9*aI.z)*(1.+wild*aI.w)*keep*(1.-.45*cal), tw=aI.w*6.283; mat2 R=mat2(cos(tw),sin(tw),-sin(tw),cos(tw));
        vec3 transformed=vec3(position.x,position.y*h,position.z); transformed.xz=R*transformed.xz*(.75+keep*.5+wild*.4)*step(.001,keep); transformed.x+=aTip*h*(.25*sin(uT*${fine ? 'uWindDrift*260.' : '1.6'}+o.x*1.7+o.y)+.35*(aI.z-.5)); transformed.xz+=o; vC=gc*mix(mix(.66,1.3+.3*(aI.z-.5),aTip),mix(.93,1.03,aTip),cal);`);
    if (fine) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
      // Lâmina fina, penteada no sentido do rolo, com raiz escura e ponta clara.
      float nap = sign(sin((o.x+${F(FA)})*uK.x*1.570796/${F(FA)}));
      transformed.xz = o + (transformed.xz-o)*.52;
      transformed.z += aTip*h*.48*nap;
      vec3 leaf = gc * vec3(.86,.74,.99) + vec3(.06,0.,.02)*gc.g;
      leaf *= mix(.39,1.35+.6*aI.w,aTip);
      vC = mix(leaf, vC, cal);
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const m = new THREE.Mesh(geo, mat); m.name = 'folhas'; m.position.y = TURF_Y; m.frustumCulled = false; m.receiveShadow = true;
  /** Quantas folhas desenhar, de 0 a 1: o celular fica com menos. */
  m.userData.dense = (k) => { geo.instanceCount = Math.round(N * k); };
  /** Põe o tapete à frente da câmera; cam e dir em coordenadas do campo. */
  m.userData.follow = (x, z, dx, dz) => { const l = Math.hypot(dx, dz) || 1; uC.value.set(x + dx / l * width() * 0.4, z + dz / l * width() * 0.4); }; return m;
}

/** Bandeirinhas de escanteio: mastro com mola no construtor de detalhe; os panos saem numa malha só, que mexe com o vento das outras bandeiras. */
export function cornerFlags(b, lv, c1, c2, mats, R = MAQUETE) {
  const L = { p: [], n: [], c: [], d: [] };
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    const x = s * R.a, z = q * R.b, h = R.real ? R.flag.h : lv ? 1.18 : 1.05, bamboo = lv === 0; if (bamboo) { b.limb([x, 0.05, z], [x + s * 0.03, h, z], 0.022, 0.016, '#b08a55', 7); for (let i = 1; i < 4; i++) b.cyl(x + s * 0.008 * i, h * i * 0.24, z, 0.024, 0.024, 0.014, '#8a6a3f', { seg: 7 }); } else {
      b.cyl(x, 0.09, z, 0.05, 0.045, 0.05, lv > 3 ? '#2b3238' : '#d8d2c4', { seg: 12 }); b.cyl(x, 0.14, z, 0.03, 0.03, 0.07, '#30373c', { seg: 10 }); const n = lv > 2 ? 6 : 1; for (let i = 0; i < n; i++) b.limb([x, 0.2 + (h - 0.2) * i / n, z], [x, 0.2 + (h - 0.2) * (i + 1) / n, z], 0.02, 0.02, i % 2 ? c1 : '#ffffff', 8); b.blob(x, h + 0.01, z, 0.032, '#e8e6de', '#ffffff', { jit: 0, detail: 1 }); }
    pennant(L, x + 0.012, h - 0.335, z, 0.44, 0.3, bamboo ? ['#d8442f'] : lv > 3 ? [c1, c2] : [c2], q > 0 ? 0.42 : -0.5);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', L.p], ['normal', L.n], ['color', L.c], ['aDir', L.d]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mats.flag); m.name = 'bandeirinhas'; return m;
}
/** Pano com a dobra já no corte e normal suave: de perto, a bandeira comum parece papelão. */
function pennant(L, x, y, z, w, h, cols, ry) {
  const N = 14, M = 4, cs = Math.cos(ry), sn = Math.sin(ry), fold = (u, v) => Math.sin(u * 8.5 + v * 1.7) * 0.058 * Math.min(1, u * 1.5) + Math.sin(u * 17 + v + 1) * 0.011 * u, at = (u, v) => { const k = fold(u, v), X = u * w * (1 - 0.05 * u), Y = v * h * (1 - 0.08 * u) - u * u * 0.06; return [x + X * cs + k * sn, y + Y, z - X * sn + k * cs]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const c = C(cols[cols.length > 1 ? ((i < N / 2) === (j < M / 2) ? 0 : 1) : 0]); for (const [a, e] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { const u = a / N, v = e / M, dk = (fold(u + 0.01, v) - fold(u - 0.01, v)) / (0.02 * w), l = Math.hypot(1, dk); L.p.push(...at(u, v)); L.n.push((-dk * cs + sn) / l, 0, (dk * sn + cs) / l); L.c.push(...c); L.d.push(sn * u * 0.05, 0, cs * u * 0.05); } }
}
