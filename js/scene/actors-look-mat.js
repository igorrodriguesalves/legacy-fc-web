// Pintura dos atores: o uniforme, a pele, o rosto, o cabelo e a chuteira saem de contas no sombreador, em metros do corpo parado, e por isso ficam nítidos em qualquer distância.
// Texturas: ossos e aparência (uma linha por ator), cortes de cabelo, números (atlas próprio), nomes das costas e o atlas de marcas de actors-body.js.
import * as THREE from './three.js';
import { BIND, LIFT } from './actors-body.js';
import { quality } from './quality.js';
import { portrait, sculpt } from './actors-look-close.js';

/** Colunas da textura de aparência que são só da pintura (as de 0 a 27 são de SLOT, em actors-body.js). */
export const LK = {
  style: 28,   // corte de cabelo, peças ligadas (bits de OPT), semente 0 a 1, barba (índice em BEARDS, appearance.js)
  wear: 29,    // manga comprida, calça, camisa para dentro, traje (WEAR)
  boot: 30,    // cor de detalhe da chuteira, modelo
  neck: 31,    // cor da gola, tipo (0 redonda, 1 V, 2 polo, 3 agasalho, 4 social)
  state: 32,   // suor, sujeira de grama, molhado, vento no pano
  face: 33,    // boca aberta, sorriso, sobrancelha (-1 triste, 1 brava), olho fechado
  text: 34,    // linha do nome, largura do nome, escudo, tom sobre tom da camisa
  hair: 35,    // degradê, faixa na cabeça, meião, brinco e tatuagem (bits)
  edge: 36,    // contorno do número: contraste garantido com o miolo e com a camisa; no quarto valor, detalhes (bits de MARK)
};
/** Detalhes: meião abaixado, um pé de cada cor, luva de frio, segunda pele, cruz do atendimento, esparadrapo. */
export const MARK = { lowSocks: 1, oddBoots: 2, warmGloves: 4, under: 8, cross: 16, tape: 32 };
export const WEAR = { kit: 0, keeper: 1, referee: 2, training: 3, staff: 4, casual: 5, medic: 6, worker: 7, kid: 8, bib: 9 };

// ---- Números e nomes ----
const DIG = (() => { const L = 0.13, R = 0.47, T = 0.1, B = 0.9, c = 0.1, M = 0.49; const o = [[L + c, T], [R - c, T], [R, T + c], [R, B - c], [R - c, B], [L + c, B], [L, B - c], [L, T + c], [L + c, T], [R - c, T]], six = [[R, 0.29], [R, T + c], [R - c, T], [L + c, T], [L, T + c], [L, B - c], [L + c, B], [R - c, B], [R, B - c], [R, M + 0.07], [R - c * 0.9, M - 0.02], [L, M - 0.02]];
  return [[o], [[[0.12, 0.25], [0.3, T + 0.015], [0.3, 1]]], [[[L, 0.31], [L, T + c], [L + c, T], [R - c, T], [R, T + c], [R, 0.41], [L, 0.76], [L, B], [R + 0.1, B]]], [[[L, 0.29], [L, T + c], [L + c, T], [R - c, T], [R, T + c], [R, M - 0.08], [R - 0.08, M], [R, M + 0.08], [R, B - c], [R - c, B], [L + c, B], [L, B - c], [L, 0.71]], [[0.24, M], [R - 0.06, M]]], [[[0.42, 1], [0.42, 0.03]], [[0.4, 0.05], [L - 0.02, 0.67], [0.6, 0.67]]], [[[R + 0.08, T], [L, T], [L, 0.44], [R - c, 0.44], [R, 0.44 + c], [R, B - c], [R - c, B], [L + c, B], [L, B - c], [L, 0.72]]], [six], [[[L - 0.1, T], [R + 0.03, T], [R + 0.03, 0.2], [0.24, 1]]], [o, [[L, M], [R, M]]], [six.map(([x, y]) => [0.6 - x, 1 - y])]]; })();
const DW = 106, DH = 160;
/** Atlas de algarismos em bloco: vermelho = miolo, verde = miolo com contorno. */
export function numbersTexture() {
  const c = document.createElement('canvas'); c.width = DW * 10; c.height = DH; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'butt';
  DIG.forEach((L, d) => { const s = DH * 0.86, x0 = d * DW + (DW - 0.6 * s) / 2, y0 = DH * 0.07; for (const [w, col] of [[0.262, '#0f0'], [0.176, '#f00']]) { const q = document.createElement('canvas'); q.width = DW; q.height = DH; const k = q.getContext('2d'); k.strokeStyle = col; k.lineJoin = 'miter'; k.miterLimit = 3; k.lineWidth = w * s; k.lineCap = 'butt'; for (const P of L) { const loop = P === DIG[0][0]; k.beginPath(); (loop ? P.slice(0, 8) : P).forEach(([x, y], i) => { let a = x, b = y; if (w > 0.25 && (i === 0 || i === P.length - 1) && !loop) { const o = P[i ? i - 1 : 1], l = Math.hypot(x - o[0], y - o[1]); a = x + (x - o[0]) / l * 0.043; b = y + (y - o[1]) / l * 0.043; } k.lineTo(x0 - d * DW + a * s, y0 + b * s); }); if (loop) k.closePath(); k.stroke(); } g.drawImage(q, d * DW, 0); } });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
/** Nomes das costas: 64 vagas de 256 × 32. A vaga de quem saiu volta para a fila quando falta lugar. */
export class NameAtlas {
  constructor() { const c = this.c = document.createElement('canvas'); c.width = 1024; c.height = 2048; this.g = c.getContext('2d'); this.g.scale(2, 2); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 512, 1024); this.tex = new THREE.CanvasTexture(c); this.tex.format = THREE.RedFormat; this.tex.anisotropy = 4; this.k = Array(64).fill(null); this.w = Array(64).fill(0); }
  /** → { row: 1 a 64 (0 sem nome), width: fração da vaga }. used: vagas de outros atores. */
  put(text, used) {
    const t = shirtName(text); if (!t) return { row: 0, width: 0 }; let i = this.k.indexOf(t); if (i < 0) { i = this.k.indexOf(null); if (i < 0) i = this.k.findIndex((_, k) => !used.has(k + 1)); if (i < 0) return { row: 0, width: 0 };
      const g = this.g, x = (i & 1) * 256, y = (i >> 1) * 32; g.save(); g.beginPath(); g.rect(x, y, 256, 32); g.clip(); g.fillStyle = '#000'; g.fillRect(x, y, 256, 32); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '900 29px "Arial Black", "Roboto Condensed", Roboto, Arial, sans-serif'; const L = [...t], W = L.map((c) => g.measureText(c).width), gap = 2.5, tot = W.reduce((a, b) => a + b, 0) + gap * (L.length - 1), k = Math.min(0.9, 246 / tot); g.translate(x + 128 - tot * k / 2, y + 17); g.scale(k, 0.98); let p = 0; L.forEach((c, j) => { g.fillText(c, p, 0); p += W[j] + gap; }); g.restore(); this.k[i] = t; this.w[i] = tot * k / 256; this.tex.needsUpdate = true; }
    return { row: i + 1, width: this.w[i] };
  }
}
/** O que cabe em cima do número: apelido inteiro até 12 letras; senão, a última palavra que caiba. */
export function shirtName(v) { const t = String(v ?? '').trim().toUpperCase().replace(/\s+/g, ' '); if (!t || /^#/.test(t)) return ''; if (t.length <= 12) return t; const P = t.split(' '), last = P.at(-1); if (/^(JR|JÚNIOR|JUNIOR|NETO|FILHO|SOBRINHO)\.?$/.test(last) && P.length > 2) { const q = `${P.at(-2)} ${last}`; if (q.length <= 14) return q; } return last.slice(0, 13); }

// ---- Sombreador ----
const FORMA = `
uniform highp sampler2D tBone; uniform highp sampler2D tLook; uniform highp sampler2D tHair; uniform vec3 uPiv[17]; uniform float uTime;
attribute float aActor; attribute vec4 aBone; attribute vec4 aX; attribute vec3 aAlt;
vec4 look(int c){ return texelFetch(tLook,ivec2(c,int(aActor+.5)),0); }
mat4 boneM(int b){ int r=int(aActor+.5), c=b*3; return transpose(mat4(texelFetch(tBone,ivec2(c,r),0),texelFetch(tBone,ivec2(c+1,r),0),texelFetch(tBone,ivec2(c+2,r),0),vec4(0.,0.,0.,1.))); }
vec3 gP, gN; float gK; bool gOn;
${sculpt}
void forma(){
  vec4 st=look(28), we=look(29); int pt=int(aBone.w+.5), bits=int(st.y+.5), o=int(aX.y+.5); gOn = o==0 || ((bits>>o)&1)==1; gP=position; gN=normal; gK=aX.x;
  if(pt==11){ int c=int(position.x+.5), r=int(st.x+.5)*2; vec4 h=texelFetch(tHair,ivec2(c,r),0); gP=h.xyz; gK=h.w; gN=texelFetch(tHair,ivec2(c,r+1),0).xyz; }
  else { float m = pt==1 ? we.z : pt==2||pt==3 ? we.x : pt==4 ? float((bits>>2)&1) : pt==5||pt==6 ? we.y : pt==12 ? step(2.5,look(31).a)*step(look(31).a,3.5) : 0.; gP=mix(gP,aAlt,m); if(pt==3||pt==6&&position.y>.45) gK=mix(gK,1.,m);
    if(pt==1&&((int(look(20).a+.5)>>4)&1)==1) gP+=gN*.007*smoothstep(.86,.9,position.y)*smoothstep(1.452,1.44,position.y);
    if(pt==6&&(int(look(36).a+.5)&1)==1&&position.y<.4237) gP-=gN*(position.y>.27?.0058:-.0022)*(1.-we.y); // meião abaixado: a canela aparece e o pano junta embaixo
    if(pt==1||pt==2||pt==5){ float f=look(32).a*aX.z; gP+=gN*(sin(uTime*13.+position.y*46.+position.x*31.+aActor*2.)*.6+sin(uTime*21.-position.z*40.+aActor)*.4)*.009*f; } }
#ifdef RETRATO
  modela(pt,st,we);
#endif
  if(pt==9||pt==11||pt==13){ gP.y=1.8-(1.8-gP.y)*(.968-.03*fract(st.z*3.1)); gP.x*=1.02+.075*fract(st.z*5.7); } // cada um com o seu formato de cabeça
  int a=int(aBone.x+.5); mat4 A=boneM(a);
  if(aBone.z>.001){ // a junta gira em volta do pivô do filho e mantém o raio: joelho e cotovelo não murcham
    int b=int(aBone.y+.5); mat4 B=boneM(b); vec3 p=uPiv[b]; float w=aBone.z; vec3 J=mix((A*vec4(p,1.)).xyz,(B*vec4(p,1.)).xyz,w); mat3 M=mat3(A)*(1.-w)+mat3(B)*w;
    vec3 X=normalize(M[0]), Y=normalize(M[1]-X*dot(X,M[1])), Z=cross(X,Y); vec3 l=vec3(mix(length(A[0].xyz),length(B[0].xyz),w),mix(length(A[1].xyz),length(B[1].xyz),w),mix(length(A[2].xyz),length(B[2].xyz),w));
    vec3 v=(gP-p)*l; gP=J+X*v.x+Y*v.y+Z*v.z; gN=normalize(X*gN.x+Y*gN.y+Z*gN.z);
  } else { gP=(A*vec4(gP,1.)).xyz; gN=normalize(mat3(A)*gN); }
}
`;
const VERT = `${FORMA}
uniform vec3 uSunL; varying vec3 vB; varying vec4 vX; varying float vSun; flat varying float vAct; flat varying float vPart;
float bola(int b, vec3 c, float r, vec3 p, float s){ mat4 M=boneM(b); vec3 o=(M*vec4(c,1.)).xyz-p; float t=dot(o,uSunL); if(t<=0.) return 1.; r*=s; float d=sqrt(max(0.,dot(o,o)-t*t)); return 1.-smoothstep(r*1.3,r*.55,d)*smoothstep(r*.15,r*1.1,t); }
`;
const VBEGIN = `vec3 transformed=gP; vAct=aActor; vPart=aBone.w; vX=vec4(gK,aX.y,aX.z,aX.w); vB=int(aBone.w+.5)==11?texelFetch(tHair,ivec2(int(position.x+.5),int(look(28).x+.5)*2),0).xyz:position; if(!gOn) transformed=vec3(0.,-50.,0.);
#ifdef PERTO
{ float s=length(boneM(2)[1].xyz); int pt=int(aBone.w+.5); vSun=1.; if(pt!=9&&pt!=11&&pt!=13) vSun*=bola(4,vec3(0.,1.665,0.),.105,transformed,s); // tronco e calção não fazem sombra em si mesmos: a bola do quadril vira mancha no pano claro
  if(pt==3||pt==4||pt==6||pt==7) vSun*=bola(2,vec3(0.,1.31,0.),.15,transformed,s)*bola(0,vec3(0.,1.0,0.),.14,transformed,s);
  if(pt!=2&&pt!=3&&pt!=4) for(int i=0;i<2;i++){ float q=i==0?.195:-.195; vSun*=bola(5+i*3,vec3(q,1.27,0.),.062,transformed,s)*bola(6+i*3,vec3(q,1.05,0.),.05,transformed,s)*bola(6+i*3,vec3(q,.94,0.),.045,transformed,s); }
  if(pt==5) vSun=mix(1.,vSun,.4); // no pano claro a sombra da mão vira borrão: só um sopro
  if(pt==6||pt==7) for(int i=0;i<2;i++) vSun*=bola(11+i*3,vec3(i==0?.1:-.1,.7,0.),.085,transformed,s); }
#else
vSun=1.;
#endif`;

const PINTA = `
uniform highp sampler2D tLook; uniform sampler2D tNum; uniform sampler2D tName; uniform sampler2D tSponsor; uniform float uTime;
varying vec3 vB; varying vec4 vX; varying float vSun; flat varying float vAct; flat varying float vPart;
vec3 K; float Rg, Hb, Pele, Fio, px;
vec4 L4(int c){ return texelFetch(tLook,ivec2(c,int(vAct+.5)),0); }
vec3 L3(int c){ return L4(c).rgb; }
bool tem(int b){ return (int(L4(36).a+.5)&b)!=0; }
float hs(vec3 p){ p=fract(p*vec3(.1031,.1130,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dn(float d){ return clamp(.5-d/px,0.,1.); }                                   // d < 0 dentro
float ln(float d,float w){ return clamp((w-abs(d))/px+.5,0.,1.)*min(1.,2.*w/px); }  // risco de meia-largura w
float cx(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec2 alg(int d,vec2 u,float m){ if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec2(0.); return textureLod(tNum,vec2((float(d)+clamp(u.x,.02,.98))/10.,u.y),log2(max(1.,px/m))).rg; }
/** Número de altura h centrado em q (metros). x: miolo, y: contorno. */
vec2 numero(vec2 q,int n,float h){ float w=h*.6625; int a=n/10,b=n-a*10; float m=h/160.,y=q.y/h+.5; if(n<10) return alg(b,vec2(q.x/w+.5,y),m); float wa=w*(a==1?.74:.94),wb=w*(b==1?.74:.94),x=q.x+(wa+wb)*.5; vec2 A=alg(a,vec2((x-wa*.5)/w+.5,y),m),B=alg(b,vec2((x-wa-wb*.5)/w+.5,y),m); return max(A,B); }
float longe(){ return smoothstep(.007,.014,px); } // 0 de perto, 1 no plano aberto
float firme(float a,float m){ float k=clamp(m/max(px,1e-5),0.,1.); return mix(smoothstep(.27,.66,a),smoothstep(.5-.32*max(.25,1.-k),.5+.32*max(.25,1.-k),a),step(px,m*1.6)); }
/** Marca do atlas: u, v de 0 a 1, larg em metros. */
float marca(int c,vec2 u,float larg){ vec4 s=L4(c); if(s.a<.5||u.x<0.||u.x>1.||u.y<0.||u.y>1.) return 0.; return smoothstep(.22,.7,textureLod(tSponsor,vec2(u.x,1.-(s.a-u.y)/16.),clamp(log2(max(1.,px/(larg/512.))),0.,4.5)).r); }
void pele(vec3 s){ K=s*(.94+.12*vn(vB*38.)); Rg=.56; Pele=1.; }
void numCor(vec2 t,vec3 cor,vec3 fio,float m){ float f=firme(t.x,m), o=mix(firme(t.y,m),f,longe()); K=mix(K,fio,o); K=mix(K,cor,f); }

void camisa(int kit,float pat,vec3 trim,bool manga){
  vec3 p=vB; float ax=abs(p.x), escuro=lum(K)<.06?1.:0.; Rg=.86; float gola=L4(31).a;
  if(kit<4||kit==8){ float g=pat<.5?.5:pat<1.5?dn(abs(fract(p.x*17.+.25)-.5)/17.-.0147):pat<2.5?dn(abs(fract((p.y+ax*.8)*15.)-.5)/15.-.0167):pat<3.5?dn(abs(fract((p.y-p.x)*20.)-.5)/20.-.0125):smoothstep(1.32,.95,p.y); K=K*(1.+(g-.5)*.17)+(g-.5)*.006*escuro; } // tecido em dois tons, um desenho por clube
}
void pano(float forca,float pe){ // dobras e trama; pe: 0 dobra deitada (camisa), 1 dobra em pé (calção, calça)
  vec3 p=vB; float lx=sqrt(p.x*p.x+.0022); vec3 u=mix(vec3(p.x*11.+p.y*7.,p.y*20.-lx*13.-p.x*3.,p.z*9.),vec3(p.x*24.+p.y*4.,p.y*6.5,p.z*24.),pe); float a=vn(u), b=vn(u*2.1+7.); Hb+=forca*(smoothstep(.15,.85,a)*.0095+(b-.5)*.0026)*smoothstep(.02,.006,px); K*=.94+.12*a; float t=smoothstep(.0011,.0004,px); if(t>0.) K*=1.-.07*t*step(.5,fract(p.y*620.))*step(.5,fract((p.x+p.z)*620.));
}
void colete(){ vec3 p=vB, c=L3(20); float ax=abs(p.x), s=.162*atan(p.x,p.z+.047); K=mix(c,c*.62,ln(p.y-.9,.006)+ln(ax-.157+.05*smoothstep(1.3,1.2,p.y)*0.,.0035)*dn(1.26-p.y)); K*=1.-.1*step(.5,fract(p.y*150.))*step(.5,fract((p.x+p.z)*150.))*smoothstep(.003,.0012,px); if(p.z>0.){ vec3 t=lum(c)>.3?vec3(.012,.016,.02):vec3(1.); K=mix(K,t,marca(22,vec2(s/.312+.5,(p.y-1.193)/.078),.312)); } if(int(L4(29).a+.5)==4){ K=mix(K,vec3(.82,.85,.82),ln(p.y-1.12,.011)+ln(p.y-1.4,.007)); vec4 tx=L4(34); if(p.z<0.&&tx.x>.5){ float r=tx.x-1., sb=.162*atan(p.x,-p.z+.047); vec2 u=vec2(-sb/.32+.5,(p.y-1.28)/.06+.5); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec2 q=vec2((mod(r,2.)+u.x)*.5,1.-(floor(r*.5)+1.-u.y)/32.); K=mix(K,lum(c)>.3?vec3(.012,.016,.02):vec3(1.),smoothstep(.25,.72,textureLod(tName,q,clamp(log2(max(1.,px/(.32/512.))),0.,4.5)).r)); } } } Rg=.8; pano(1.,0.); }
void tronco(){
  if(((int(L4(20).a+.5)>>4)&1)==1&&vB.y>.885&&vB.y<1.452){ colete(); return; }
  vec3 p=vB; vec4 we=L4(29), nk=L4(31), tx=L4(34); int kit=int(we.a+.5); vec3 base=L3(0), trim=L3(1); float ax=abs(p.x), tipo=nk.a; K=base; camisa(kit,tx.a,trim,false); bool front=p.z>0.;
  if(kit<4||kit==8){ float cava=dn(.004-(ax-(.148+.012*sin(p.y*9.)))-0.)*dn(p.y-1.29)*dn(.9-p.y); if(tx.a>1.5&&tx.a<3.5||kit==1) K=mix(K,trim,cava*.92); K=mix(K,trim,ln(p.z+.012,.0075)*dn(1.40-p.y)*step(.5,mod(tx.a,2.))); } // recorte lateral e vivo no ombro
  vec4 nb=L4(18); int n=int(nb.a+.5); vec3 fio=L3(36);
  if(!front){
    float s=.162*atan(p.x,-p.z+.047); if(nb.a>-.5){ float lg=longe(), hn=mix(.228,n<10?.33:.28,lg); numCor(numero(vec2(-s,p.y-mix(1.243,1.232,lg)),n,hn),nb.rgb,fio,hn/160.); }
    if(tx.x>.5){ bool eq=kit>3; float r=tx.x-1., g=eq?1.18:1., cy=p.y-(eq?1.335:1.384)+s*s*(eq?0.:.55); vec2 u=vec2(-s/(.27*g)+.5,cy/(.0338*g*(eq?1.5:1.))+.5); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec2 q=vec2((mod(r,2.)+u.x)*.5,1.-(floor(r*.5)+1.-u.y)/32.); K=mix(K,nb.rgb,(kit<4?1.-longe():1.)*smoothstep(.25,.72,textureLod(tName,q,clamp(log2(max(1.,px/(.27/512.))),0.,4.5)).r)); } }
    K=mix(K,L3(24),marca(24,vec2(-s/.244+.5,(p.y-1.052)/.061),.244)); K*=1.-.16*ln(p.x,.0016)*step(3.5,float(kit))*step(float(kit),5.5); if(tem(16)){ vec2 c=abs(vec2(s,p.y-1.225)); K=mix(K,vec3(.72,.015,.02),dn(min(max(c.x-.062,c.y-.021),max(c.x-.021,c.y-.062)))); }
  } else {
    float s=.162*atan(p.x,p.z+.047);
    if(tipo>.5&&tipo<1.5){ float d=(ax-(p.y-1.418)*.62)*.85; K=mix(K,trim,dn(d-.0085)*step(1.40,p.y)); if(dn(d)>.5&&p.y>1.41){ pele(L3(10)); K*=.86; } }
    if(tem(16)){ vec2 c=abs(vec2(s-.08,p.y-1.335)); K=mix(K,vec3(.72,.015,.02),dn(min(max(c.x-.022,c.y-.0075),max(c.x-.0075,c.y-.022)))); }
    vec4 sg=L4(23); vec2 su=vec2(s/.312+.5,(p.y-1.193)/.078); if(sg.a>.5&&L4(22).a>.5) K=mix(K,sg.rgb,dn(cx(vec2(s,p.y-1.232),vec2(.15,.036),.008))); K=mix(K,L3(22),marca(22,su,.312));
    if(nb.a>-.5&&kit<4) numCor(numero(vec2(s,p.y-1.142),n,.074),nb.rgb,fio,.074/160.);
    if(kit<4||kit==4||kit==8){ K=mix(K,L3(27),marca(27,vec2((s+.079)/.066+.5,(p.y-1.334)/.0165+.0),.066));
      if(kit!=2){ vec2 q=vec2(s-.079,p.y-1.338); float e=q.y<0.?-q.y*q.y*16.:0., d=max(abs(q.x)-(.0205+e),abs(q.y+.002)-.0265); d=max(d,(abs(q.x)*.8-q.y)*.78-.0235); vec3 c2=abs(lum(trim)-lum(base))<.03?vec3(.9):trim; K=mix(K,lum(base)>.3?vec3(.03,.04,.05):vec3(.93,.93,.9),dn(d-.003)); vec3 in1=c2, in2=base*.8; float t=tx.z<.5?step(0.,q.x):tx.z<1.5?step(.5,fract(q.x*73.)):tx.z<2.5?step(0.,q.y-q.x*.6):step(0.,q.y-.004); K=mix(K,mix(in1,in2,t),dn(d)); K=mix(K,vec3(.96),dn(length(q-vec2(0.,.001))-.0072)); K=mix(K,vec3(.05),dn(length(q-vec2(0.,.001))-.0026)); } } // escudo inventado: metades, listras, faixa ou chefe, com a bola no meio
    if(kit==2){ vec2 q=vec2(s-.08,p.y-1.327); K=mix(K,trim,ln(cx(q,vec2(.027,.032),.004),.0012)*.75); K=mix(K,trim*.9,ln(q.y-.022,.0012)*dn(abs(q.x)-.026)*.8); K=mix(K,vec3(.94,.94,.9),ln(ax-mix(.052,.003,smoothstep(1.46,1.21,p.y)),.0019)*dn(1.21-p.y)); vec2 b=vec2(s+.08,p.y-1.335); K=mix(K,trim,ln(length(b)-.017,.0016)); K=mix(K,trim,dn(length(b)-.0075)); }
    if(tipo>2.5&&tipo<3.5){ K*=1.-.35*ln(p.x,.007); K=mix(K,vec3(.75,.77,.78),ln(p.x,.0022)); K*=1.-.4*ln(abs(ax-.115)+.35*abs(p.y-1.02)-.0,.0022)*dn(abs(p.y-1.02)-.05); }
    if(tipo>1.5&&tipo<2.5){ K*=1.-.4*ln(ax-.0155,.002)*dn(1.33-p.y); K=mix(K,trim,dn(length(vec2(p.x,mod(p.y-1.345,.036)-.018))-.0042)*dn(1.345-p.y)*dn(p.y-1.44)); }
    if(tipo>3.5){ K*=1.-.34*ln(ax-.016,.0019); K=mix(K,K*.35+.4,dn(length(vec2(p.x,mod(p.y-.93,.078)-.039))-.0043)); K*=1.-.35*ln(cx(vec2(s-.082,p.y-1.315),vec2(.029,.034),.004),.0018); }
  }
  K*=1.-.2*smoothstep(1.425,1.455,p.y); K*=1.-.2*ln(p.z+.004,.0013)*dn(p.y-1.27)-.16*ln(p.y-.882,.0012)-.14*ln(p.y-.877,.0008); pano(.8+.8*smoothstep(1.2,1.0,p.y)*step(we.z,.5)+.5*smoothstep(.12,.16,ax)*smoothstep(1.15,1.3,p.y),0.);
}
void mangas(){
  vec3 p=vB; float q=sign(p.x), x=q*p.x-.195; vec4 we=L4(29), tx=L4(34); int kit=int(we.a+.5); vec3 trim=L3(1); K=L3(2); camisa(kit,tx.a,trim,true); bool longa=we.x>.5;
  if(!longa) K=mix(K,trim,dn(p.y-1.2365)*step(vX.w,.5)); K*=1.-.2*ln(p.y-1.242,.001); if(kit<4||kit==8) K=mix(K,trim,ln(p.z+.012,.0075)*dn(1.375-p.y)*step(.5,mod(tx.a,2.))); if(kit==4) K=mix(K,trim,(ln(p.z+.018,.006)+ln(p.z-.012,.006))*step(0.,x));
  float a=.074*atan(-q*p.z,x); K=mix(K,L3(25),marca(25,vec2(a/.128+.5,(p.y-1.283)/.034),.128)); K*=1.-.24*smoothstep(-.02,-.055,x)*smoothstep(1.33,1.43,p.y); pano(1.,0.);
}
void braco(){
  vec3 p=vB; float q=sign(p.x), x=q*p.x-.195; vec4 we=L4(29); int kit=int(we.a+.5);
  if(we.x>.5){ K=L3(3); vec3 trim=L3(1); camisa(kit,0.,trim,true); if(kit==1){ K=mix(K,trim,dn(cx(vec2(.045*atan(x,-p.z),p.y-1.137),vec2(.026,.05),.02))*.85); K=mix(K,trim,dn(p.y-.918)); } if(kit==4) K=mix(K,trim,(ln(p.z+.018,.006)+ln(p.z-.012,.006))*step(0.,x)); K*=1.-.2*ln(p.y-.92,.0012); pano(1.3,0.); return; }
  if(tem(8)){ K=L3(3); Rg=.7; K*=1.-.2*ln(p.y-.905,.0012); K*=1.-.16*ln(x,.0011)*step(0.,p.z); pano(.45,0.); return; }
  pele(L3(3)); K*=1.-.13*smoothstep(.05,.0,length(p-vec3(q*.195,1.137,-.046))*1.2); Hb+=.0016*smoothstep(.3,.7,vn(vec3(p.x*30.,p.y*13.,p.z*30.)))*smoothstep(1.06,.98,p.y); Hb+=.002*sin(x*95.+p.y*20.)*smoothstep(1.1,1.0,p.y)*smoothstep(.9,.96,p.y)*smoothstep(.012,-.02,p.z);
  int b=int(L4(35).a+.5); if((b&2)==2&&q<0.){ float t=smoothstep(.47,.53,vn(vec3(p.x*70.,p.y*42.,p.z*70.)))*smoothstep(.92,.96,p.y)*smoothstep(1.2,1.12,p.y); K=mix(K,vec3(.035,.05,.06),t*.62*step(.09,lum(L3(10)))); } // tatuagem
}
void mao(){
  vec3 p=vB; float q=sign(p.x), x=q*p.x-.191; bool luva=((int(L4(28).y+.5)>>2)&1)==1; float palma=smoothstep(.002,-.006,x);
  if(luva){ vec3 a=L3(30), b=L3(4); K=mix(b,a,(1.-palma)*max(dn(abs(p.y-.845)-.013),dn(abs(fract((p.z+.004)*48.)-.5)/48.-.0042)*dn(p.y-.8))); K=mix(K,vec3(.8,.82,.84)*lum(b)*1.05+.02,palma*.8); K*=1.-.3*palma*(ln(p.y-.803,.0016)+ln(p.y-.774,.0014)); Rg=.8; Hb+=.0012*vn(p*260.)*smoothstep(.003,.001,px); return; }
  if(tem(4)){ K=lum(L3(0))<.05?vec3(.75):vec3(.03,.034,.04); Rg=.93; K=mix(K,L3(1),ln(p.y-.872,.004)); float g=sin(p.y*900.)*sin(p.z*900.); K*=1.+.12*g*smoothstep(.0016,.0007,px); return; }
  pele(L3(10)); K=mix(K,K*1.25+vec3(.05,.025,.02),palma*.55); K*=1.-.14*(1.-palma)*smoothstep(.45,.6,vn(p*70.)); if(p.y<.802) K*=1.-.16*ln(mod(p.z+.0206,.0207)-.0103,.0012);
}
void calcao(){
  vec3 p=vB; float q=sign(p.x), x=q*p.x; vec4 we=L4(29); int kit=int(we.a+.5); bool calca=we.y>.5; K=L3(5); vec3 li=L3(15); Rg=.85;
  float lado=ln(p.z+.004+(p.y-.6)*.03,calca?.007:.0155)*step(.12,x)*dn(p.y-.985); K=mix(K,li,lado); if(!calca) K=mix(K,li,ln(p.y-.612,.006)*step(vX.w,.5)*step(kit==0?.5:9.,mod(L4(34).a,2.)));
  if(L4(18).a>-.5&&kit<4){ int n=int(L4(18).a+.5); vec3 c=lum(K)>.3?vec3(.012,.018,.022):vec3(.93); bool f=p.z>0.; vec2 u=vec2(f?p.x+.113:-(p.x-.113),p.y-.69); if(abs(u.x)<.06) K=mix(K,c,firme(numero(u,n,.082).x,.082/160.)); }
  { bool f=p.z>0.; vec2 u=vec2((f?p.x-.112:-p.x-.112)/.112+.5,(p.y-.622)/.028); if(kit<4) K=mix(K,L3(26),marca(26,u,.112)); }
  K*=1.-.22*ln(p.y-.984,.0018)-.12*ln(p.y-.602,.001); if(p.y>.984) K*=.9+.2*step(.5,fract(atan(p.x,p.z)*22.))*smoothstep(.006,.002,px); if(we.z>.5&&p.z>0.) K=mix(K,vec3(.93),dn(cx(vec2(x-.009-(.99-p.y)*.12,p.y-.965),vec2(.0022,.028),.002)));
  if(calca&&kit==5) K*=1.-.2*ln(abs(p.x)-.004,.002)*step(0.,p.z)*step(.86,p.y); pano(1.+.7*smoothstep(.75,.62,p.y),1.);
}
void perna(){
  vec3 p=vB; float q=sign(p.x), x=q*p.x-.1; vec4 we=L4(29), hr=L4(35); int kit=int(we.a+.5);
  if(we.y>.5){ K=L3(6); Rg=.86; vec3 li=L3(15); K=mix(K,li,ln(p.z+.004,.006)*step(0.,x)); if(kit==5) K*=1.-.12*ln(x,.0016)*step(0.,p.z); K*=1.-.2*ln(p.y-.07,.0016); pano(1.4,.6); return; }
  bool baixo=tem(1)&&kit!=5&&kit!=4; float topo=baixo?.262+.012*sin(atan(x,p.z)*2.+q):.4235;
  if(p.y>topo){ K=p.y>.4235?L3(6):L3(10); if(kit==5||kit==4){ Rg=.86; pano(1.,1.); return; } pele(K); float j=length(vec3(x,p.y-.474,p.z-.07)*vec3(1.,.8,1.)); K*=1.-.15*smoothstep(.045,.0,j); K*=1.+.05*smoothstep(.02,.0,abs(p.y-.56))*step(0.,p.z); Hb+=.002*sin(x*70.+1.)*smoothstep(.5,.6,p.y); return; }
  K=L3(7); if(kit==5||kit==4){ pele(K); return; } vec3 pu=L3(14); float b=hr.b; if(baixo){ float d=topo-p.y; Rg=.9; K=mix(K,pu,dn(d-.026)); K*=1.-.3*smoothstep(.006,.0,d); float g=sin(d*260.+x*30.)*smoothstep(.09,.01,d)*smoothstep(.006,.002,px); Hb+=.0022*g; K*=1.+.1*g; return; } Rg=.9; K=mix(K,pu,dn(.392-p.y)); if(b>.5&&b<1.5) K=mix(K,pu,ln(p.y-.374,.0048)+ln(p.y-.357,.0048)); else if(b>1.5&&b<2.5) K=mix(K,pu,dn(p.y-.118)); else if(b>2.5) K=mix(K,pu,ln(p.y-.27,.02)*.96);
  float fita=tem(32)?1.:0.; K=mix(K,vec3(.9,.91,.9),fita*dn(abs(p.y-.137)-.011)); // esparadrapo segurando a caneleira
  float ca=cx(vec2(x,p.y-.25),vec2(.031,.092),.02); K*=1.-.13*ln(ca,.0035)*step(0.,p.z); float r=sin(atan(x,p.z)*58.); K*=1.+.045*r*smoothstep(.0016,.0007,px); Hb+=.0004*r*smoothstep(.0016,.0007,px)+.0026*(vn(vec3(x*20.,p.y*62.,p.z*20.))-.5)*(.4+smoothstep(.2,.1,p.y)); K*=.94+.12*vn(p*30.);
}
void chuteira(){
  vec3 p=vB; float x=sign(p.x)*p.x-.1, z=p.z; vec4 bt=L4(30); vec3 a=bt.rgb; float m=bt.a; bool bola=((int(L4(28).y+.5)>>7)&1)==1; K=L3(8); if(tem(2)&&p.x<0.){ vec3 t=K; K=a; a=t; } Rg=bola?.32:.6;
  if(!bola){ K=mix(K,vec3(.9),dn(p.y-.03)); K=mix(K,vec3(.88),(1.-step(.5,abs(fract(z*70.)-.5)*3.))*dn(abs(x)-.014)*dn(.02-z)*dn(z-.09)*.9); return; }
  float lat=abs(vX.w-.5)*2.; // 0 em cima, 1 na lateral
  if(m<.5){ float d=abs(fract((z*.9+p.y*.75)*26.)-.5)/26.-.0085; K=mix(K,a,dn(d)*step(.3,lat)*dn(abs(z-.022)-.034)); } else if(m<1.5){ float d=abs(p.y-.036-.45*pow(max(0.,.1-z),1.35)-.02*sin(z*30.))-.0062; K=mix(K,a,dn(d)*step(.2,lat)*dn(z-.12)); } else if(m<2.5) K=mix(K,a,smoothstep(.03,.13,z)); else K=mix(K,a,dn(abs(fract((z-p.y)*17.)-.5)/17.-.013)*step(.06,z));
  K=mix(K,a,dn(z+.071)); K=mix(K,a*.8,dn(.1015-p.y)); K=mix(K,K*.62,ln(abs(x)-.0165+.04*max(0.,z-.05),.0014)*dn(.012-z)*dn(z-.105)); vec3 cad=lum(K)>.45?vec3(.05):vec3(.95); K=mix(K,cad,dn(abs(fract(z*78.)-.5)/78.-.0036)*dn(abs(x)-.0135)*dn(.022-z)*dn(z-.098)); K*=1.-.3*ln(p.y-.0235,.0016); Hb+=.0004*sin(z*900.)*sin(x*900.)*smoothstep(.0018,.0008,px)*step(.09,z);
}
void sola(){ vec3 p=vB; float x=sign(p.x)*p.x-.1; vec3 a=L3(30); bool bola=((int(L4(28).y+.5)>>7)&1)==1; K=L3(9); Rg=.45; if(!bola){ K*=.96-.2*step(.5,fract(p.z*60.))*step(p.y,.012); return; } K=mix(K,a,dn(abs(p.z-.0)-.03)*.9); K=mix(K,a,ln(abs(x)-.012-.1*max(0.,p.z-.04),.003)*step(.03,p.z)); if(vX.w>.5) K=mix(vec3(.86,.87,.88),a,step(-.003,p.y));
#ifndef PERTO
  { float d=1.; for(int i=0;i<5;i++){ vec2 c=i==0?vec2(.029,.045):i==1?vec2(.034,.09):i==2?vec2(.03,.136):i==3?vec2(.022,-.058):vec2(.026,-.022); d=min(d,length(vec2(abs(x),p.z)-c)-.0085); } K=mix(K,vec3(.9),dn(d)*step(p.y,.012)); }
#endif
}
/** Altura da linha do cabelo no ângulo do ponto (a mesma conta de actors-look-mesh.js). */
float linha(vec3 p,vec3 l){ float c=p.z/max(1e-4,length(p.xz)); return c>0.?l.y+(l.x-l.y)*pow(c,.62):l.y+(l.z-l.y)*pow(-c,.8); }
${portrait}
void rosto(int pt){
  vec3 p=vB; vec4 st=L4(28), ex=L4(33), hr=L4(35); vec3 s=L3(10), ca=(int(hr.a+.5)&4)==4?vec3(.028,.017,.011):L3(11); float ax=abs(p.x), sd=st.b; int estilo=int(st.x+.5), barba=int(st.a+.5); pele(s); float cl=lum(s); vec3 rubor=mix(vec3(1.05,.9,.87),vec3(1.02,.96,.94),smoothstep(.35,.08,cl)); bool frente=p.z>.03;
  if(pt==13){ K*=rubor*.98; float d=length(vec2(vX.z*1.05-.08,vX.w)); K*=1.-.34*smoothstep(.62,.2,d)*step(.0915,ax); if((int(hr.a+.5)&1)==1&&p.x>0.) K=mix(K,vec3(.95,.93,.8),dn(length(p.yz-vec2(1.6205,-.002))-.0042)); return; }
  if(pt==10){ K*=1.-.06*smoothstep(1.5,1.54,p.y); Hb+=.0022*smoothstep(.02,.0,abs(ax-.028+(p.y-1.44)*.14))*step(0.,p.z); }
  else {
    K=mix(K,K*rubor,smoothstep(.034,.0,length(vec2(ax-.052,(p.y-1.628)*1.1)))*step(.02,p.z)*.9+smoothstep(.02,.0,length(p.xy-vec2(0.,1.622)))*.5*smoothstep(.09,.105,p.z)); K*=1.-.07*smoothstep(1.56,1.52,p.y);
#ifdef RETRATO
    if(atleta(L4(29))) expressao(p,s,ca,ex,sd,barba);
    else
#endif
    {
    if(frente){
      // Boca
      float sm=ex.y, ab=clamp(ex.x,0.,1.), my=1.5875+sm*ax*ax*11.+.004*ab-.0035*max(0.,-ex.z)*ax/.024*1.; float lw=.0245+.005*sm-.002*ab, e=1.-smoothstep(lw*.55,lw,ax), sup=my+(.0066+.0012*sin(ax*260.))*e+ab*.004*e, inf=my-(.0078)*e-ab*.026*e; float lab=dn(max(max(p.y-sup,inf-p.y),ax-lw)); vec3 cl2=mix(s*vec3(.8,.58,.56),s*vec3(.86,.68,.67),smoothstep(.3,.06,cl)); K=mix(K,cl2,lab*.72); if(lab>.3) Rg=.42;
      float bs=my+.0008*e+ab*.0035*e, bi=my-.0009*e-ab*.0225*e; float boca=dn(max(max(p.y-bs,bi-p.y),ax-lw*.93)); vec3 dentro=mix(vec3(.12,.018,.018),vec3(.88,.86,.8),smoothstep(.12,.3,ab)*dn(bs-.0052*smoothstep(.1,.6,ab)-p.y)*dn(ax-lw*.7)); K=mix(K,ab>.06?dentro:s*vec3(.2,.1,.09),boca*(ab>.06?1.:.85));
      K*=1.-.4*dn(length(vec2(ax-.0068,(p.y-1.6135)*1.5))-.0032); K*=1.-.1*ln(ax-.029-(1.62-p.y)*.35,.0022)*dn(abs(p.y-1.605)-.018)*(1.+2.*sm);
      // Olhos
      float pisca=step(fract(uTime*.27+hs(vec3(sd*97.,3.,8.))),.03), fe=max(ex.a,pisca); vec2 o=vec2(ax-.0345,p.y-1.6615); float ab2=.0084*(1.-fe)*(1.-.22*max(0.,ex.z))+.0004, t=o.x/.0158, al=1.-t*t, su=ab2*max(0.,al)*(1.+.25*t), ba=-ab2*.72*max(0.,al); float olho=dn(max(o.y-su,ba-o.y))*step(abs(t),1.); K*=1.-.17*smoothstep(.021,.006,length(vec2(o.x,(o.y-.004)*1.4))); vec2 g=vec2((hs(vec3(floor(uTime*.6+sd*9.),sd,1.))-.5)*.004*sign(p.x),0.); float ri=length(o-g*step(.2,sd)); vec3 iris=sd>.9&&cl>.35?vec3(.14,.2,.13):vec3(.085,.035,.016)*(1.+sd); vec3 ol=mix(vec3(.8,.79,.76)*(1.-.35*smoothstep(-.002,.007,o.y)),mix(iris,vec3(.006),dn(ri-.0034)),dn(ri-.0073)); ol=mix(ol,vec3(1.),dn(length(o-g-vec2(.0022*sign(p.x),.0028))-.0016)*.95); K=mix(K,ol,olho); if(olho>.5) Rg=.18;
      K=mix(K,vec3(.012,.008,.007),ln(o.y-su-.0006,.0013)*step(abs(t),1.06)*.95); K=mix(K,s*.45,ln(o.y-ba,.0007)*step(abs(t),.95)*.6); K*=1.-.2*ln(o.y-su-.0052*(1.-fe),.0009)*step(abs(t),1.);
      // Sobrancelha
      float u=clamp((ax-.0135)/.044,0.,1.), sy=1.6835+.0065*sin(u*2.5)-.0045*max(0.,ex.z)*(1.-u)*1.6+.005*max(0.,-ex.z)*(1.-u)*1.5-.0035*u*u, gr=mix(.0046,.0018,u*u)*(.85+.5*fract(sd*3.7)); float sob=dn(max(abs(p.y-sy)-gr,max(.0125-ax,ax-.0585))); K=mix(K,ca*.75,sob*(.78+.22*vn(vec3(p.x*520.,p.y*160.,1.)))); K*=1.-.12*max(0.,ex.z)*ln(ax-.006,.0012)*dn(abs(p.y-1.684)-.007);
    }
    // Barba: por fazer, cheia, cavanhaque ou bigode, com a borda falhada
    if(barba>0){ float f=vn(p*vec3(230.,120.,230.)), th=atan(ax,p.z), linhaB=mix(1.601,1.65,smoothstep(.75,1.35,th)); float corpo=smoothstep(.006,-.003,p.y-linhaB+(f-.5)*.006)*smoothstep(1.72,1.55,th), boca=length(vec2(ax/.031,(p.y-1.586)/.0165)), bigode=dn(max(abs(p.y-1.6025+ax*ax*4.)-.0052,ax-.031)), cav=max(bigode,smoothstep(1.02,.92,length(vec2(ax/.034,(p.y-1.578)/.034)))*step(1.03,boca)); float mk=barba==1?corpo*.42*step(.9,boca)+bigode*.25:barba==2?max(corpo*step(1.,boca),bigode):barba==3?cav:barba==4?bigode:barba==5?corpo*smoothstep(.005,-.004,p.y-mix(1.541,1.665,smoothstep(.45,1.3,th))):corpo*smoothstep(1.02,1.14,th)*smoothstep(1.585,1.595,p.y); mk=clamp(mk,0.,1.)*step(-.02,p.z); vec3 bc=mix(ca*.9,s*.32,barba==1?.6:.0); K=mix(K,bc,mk*(barba==1?1.:.8+.2*f)); Hb+=(barba==1?.0:.0022)*mk*f; Rg=mix(Rg,.85,mk); }
  }
  }
#ifdef RETRATO
  if(estilo==12 && pt==9 && atleta(L4(29))){
    float c=p.z/max(.0001,length(p.xz)), fio=vn(p*vec3(330.,280.,320.));
    float base=linha(p,vec3(1.751,1.671,1.583));
    float topo=1.769-.051*smoothstep(-.41,.54,c);
    float f=smoothstep(base-.005,base+.012,p.y+.008*(fio-.5))*
            (1.-smoothstep(topo-.018,topo+.004,p.y+.009*(fio-.5)))*
            (1.-smoothstep(.34,.68,c));
    K=mix(K,L3(11)*(.77+.63*fio),f*(.82+.18*fio));
    Pele*=1.-f; Rg=mix(Rg,.78,f); return;
  }
#endif
  // Couro cabeludo: a linha do corte e o degradê da máquina
  if(estilo>0&&pt!=13){ vec3 l=estilo==13?vec3(1.73,1.675,1.59):vec3(1.7495,1.692,estilo==5?1.5:1.585); float y=p.y-linha(p,l), c=p.z/max(1e-4,length(p.xz)), gr=vn(p*vec3(300.,300.,300.)); float a=smoothstep(-.0022,.0022,y+(gr-.5)*.0025); if(c>0.&&c<.45) a=max(a,dn(max(abs(p.z-.0+(p.y-1.66)*.05)-.0125,1.632-p.y))*step(.07,ax)*step(estilo==5?9.:0.,1.)); float dg=hr.r; a*=mix(1.,pow(smoothstep(l.z-.005,1.678,p.y),.85),dg*smoothstep(.8,.4,c)); if(estilo==12) a*=1.-smoothstep(1.735,1.75,p.y); float raiz=estilo==1?.86:.95; if(estilo==8){ float an=atan(p.x,p.y-1.655), k=abs(fract(an*4.4)-.5); raiz=mix(.35,.97,smoothstep(.05,.16,k)); } K=mix(K,mix(L3(11),s*.35,.12),a*raiz); Rg=mix(Rg,.75,a); Pele*=1.-a; }
  else if(estilo==0) { K=mix(K,s*.62,.22*smoothstep(-.002,.02,p.y-linha(p,vec3(1.75,1.69,1.585)))*vn(p*260.)); Rg=.4; }
}
void cabelo(){
  vec3 p=vB; vec4 st=L4(28), hr=L4(35); int e=int(st.x+.5); vec3 c=L3(11); float an=atan(p.x,p.z), extra=step(1.5,vX.w); Rg=.62; Fio=1.;
  if(e==13){ K=L3(13); Rg=.85; vec3 t=L3(1); if(extra>.5){ K=t; K*=1.-.15*step(.5,fract(length(p.xz)*70.))*smoothstep(.004,.0015,px); } else { K*=1.-.2*ln(abs(fract(an*.955)-.5)*.1-.0,.0009); K=mix(K,t,dn(length(p-vec3(0.,1.813,-.006))-.009)); if(p.z>.03){ float d=length(vec2(p.x,p.y-1.763))-.017; K=mix(K,t,dn(d)); K=mix(K,L3(13)*.7,dn(d+.008)); } } Fio=0.; pano(.4,0.); return; }
  float f=0.; if(e==4||e==10||e==14){ float a=vn(p*(e==4?95.:70.)), b=vn(p*190.); f=a*.65+b*.35; Hb+=(e==4?.0065:.0085)*a*smoothstep(.012,.004,px)+.003*b*smoothstep(.006,.002,px); Rg=.92; }
  else if(e==8){ float k=abs(fract(atan(p.x,p.y-1.655)*4.4)-.5)*2.; float t=extra>.5?.5+.5*sin(p.y*330.+p.x*90.):.5+.5*sin(p.z*250.+floor(atan(p.x,p.y-1.655)*4.4)*2.); if(extra<.5){ K=mix(L3(10)*.62,c,smoothstep(.12,.42,k)); Hb+=.0075*smoothstep(.0,.8,k)*(.75+.25*t)*smoothstep(.01,.003,px); K*=.72+.45*t*smoothstep(.2,.6,k); return; } f=t; Hb+=.003*t; }
  else if(e==9||e==16){ float t=vn(vec3(an*40.,p.y*60.,p.z*30.)); f=t; Hb+=.005*t*smoothstep(.01,.003,px); if(extra<.5) Hb+=.006*abs(sin(an*16.))*smoothstep(.012,.004,px); Rg=.9; }
  else { float w=e==5||e==7||e==11?an*70.+p.y*18.:an*46.+p.z*60.; float a=vn(vec3(w,p.y*26.,p.z*18.)), b=vn(vec3(w*2.7,p.y*30.,3.)); f=a*.6+b*.4; Hb+=.0042*a*smoothstep(.01,.003,px)+.0018*b*smoothstep(.004,.0015,px); }
  K=c*(.72+.62*f)+.012*f; if(extra<.5&&hr.r>.3) K=mix(mix(c,L3(10)*.35,.12),K,smoothstep(.0,.22,vX.w)); // o pé do cabelo casa com o degradê pintado
  if(hr.g>.5&&extra<.5&&(e==4||e==5||e==9||e==11||e==15)){ float d=abs(p.y-1.742-.012*sin(an+1.57))-.0085; K=mix(K,L3(1),dn(d)); if(d<0.){ Hb=0.; Rg=.9; Fio=0.; } } // faixinha
}
void pinta(){
  px=clamp(max(max(fwidth(vB.x),fwidth(vB.y)),fwidth(vB.z)),1e-4,.05); int pt=int(vPart+.5); K=vec3(1.,0.,1.); Rg=.9; Hb=0.; Pele=0.; Fio=0.;
  if(pt==1) tronco(); else if(pt==2) mangas(); else if(pt==3) braco(); else if(pt==4) mao(); else if(pt==5) calcao(); else if(pt==6) perna(); else if(pt==7) chuteira(); else if(pt==8) sola(); else if(pt==9||pt==10||pt==13) rosto(pt); else if(pt==11) cabelo();
  else if(pt==12||pt==19){ K=L3(31); Rg=.88; float r=sin(atan(vB.x,vB.z)*70.); if(L4(31).a<1.5) K*=1.+.08*r*smoothstep(.004,.0015,px); if(L4(31).a>2.5&&L4(31).a<3.5&&vB.z>0.){ K*=1.-.4*ln(vB.x,.006); K=mix(K,vec3(.75,.77,.78),ln(vB.x,.002)); } }
  else if(pt==14){ float q=vX.z, a=.08*atan(-q*vB.z,q*vB.x-.195), y=vB.y-1.276; K=vec3(.95,.74,.03); K=mix(K,vec3(.03),dn(.0205-abs(y))); float d=abs(length(vec2(a,y))-.0095)-.0028; if(a>.003&&abs(y)<.0062) d=1.; K=mix(K,vec3(.03),dn(d)); }
  else if(pt==15){ K=vec3(.5,.52,.54); Rg=.25; } else if(pt==16){ bool j=int(L4(29).a+.5)==2; K=j?vec3(.02):L3(1); if(j){ float d=length(vec2(vB.z,vB.y-.914))-.0125; K=mix(K,vec3(.6,.75,.7),dn(d)); Rg=.3; } }
  else if(pt==17){ K=L3(30); K=mix(K,vec3(.95),ln(vB.y-.891,.005)); } else if(pt==18){ K=vX.z<.5?vec3(1.,.66,.02):vec3(.72,.012,.012); Rg=.5; }
  if(pt==20){ K=L3(int(vX.z+.5)); Rg=.95; float f=vn(vB*150.); K*=.84+.3*f; Hb+=.0022*f*smoothstep(.008,.002,px)*vX.w; }
#ifdef RETRATO
  acabamento(pt);
#endif
  // Suor, chuva e sujeira do jogo
  vec4 e=L4(32); vec3 p=vB; bool roupa=pt==1||pt==2||pt==5||pt==3&&L4(29).x>.5||pt==6;
  if(e.x>.01||e.z>.01){ float n=vn(p*vec3(16.,9.,16.)); if(roupa&&Pele<.5){ float onde=pt==1?max(max(smoothstep(.1,.02,abs(p.x)*.8+max(0.,1.3-p.y)*.32),smoothstep(.08,.0,length(vec2(abs(p.x)-.165,(p.y-1.31)*.7)))),smoothstep(1.34,1.45,p.y)):pt==2?smoothstep(1.3,1.42,p.y)*.7:.0; float m=clamp(max(smoothstep(.35,.75,onde*.75+n*.5)*e.x,e.z*(.75+.25*n)),0.,1.); K*=1.-.34*m; Rg=mix(Rg,.62,m); } else if(Pele>.5) Rg=mix(Rg,.3,max(e.x*.75,e.z)*smoothstep(.25,.7,n)); if(Fio>.5) Rg=mix(Rg,.36,max(e.x*.6,e.z)); }
  if(e.y>.01&&pt!=11&&pt!=9){ float n=vn(p*13.+vAct*3.)*.65+vn(p*41.+vAct)*.35, alvo=pt==5?.62+.25*step(p.z,0.):pt==6?.5+.5*smoothstep(.09,.0,length(vec2(p.y-.474,p.z-.06))):pt==7||pt==8?.8:pt==1?.3+.25*smoothstep(1.1,.9,p.y):pt==3||pt==4?.4+.4*smoothstep(.05,.0,abs(p.y-1.137)):.15; float m=smoothstep(.0,.16,n-(1.-e.y*alvo*.86)); vec3 lama=mix(vec3(.12,.17,.035),vec3(.17,.105,.05),smoothstep(.4,.7,vn(p*22.))); K=mix(K,lama*(.7+.6*n),m*.85); Rg=mix(Rg,.95,m); }
  K*=vX.x; if(!gl_FrontFacing) K*=.42;
}
`;
const BUMP = `
#ifdef PERTO
{ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(Hb),dFdy(Hb))*1.5; vec3 r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1)*faceDirection; vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2); normal=normalize(abs(dt)*normal-gr); }
#endif
`;
export const pivots = () => BIND.slice(0, 17).map((b) => new THREE.Vector3(...b));
/** Material do corpo. perto: sombra do próprio corpo, relevo do pano e travas; sem ele, a versão de longe. */
export function lookMat(U, perto) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0, roughness: 0.9 }); if (perto) m.defines = { ...m.defines, PERTO: '' };
  // O Three consulta as definições antes de escolher o programa. Só a troca manual para
  // Ultra (ou de volta) pede um novo programa. A malha de longe nunca usa os detalhes.
  if (perto) m.onBeforeRender = () => {
    if (!!m.defines.RETRATO === quality.ultra) return;
    if (quality.ultra) m.defines.RETRATO = 1;
    else delete m.defines.RETRATO;
    m.needsUpdate = true;
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = VERT + s.vertexShader.replace('#include <beginnormal_vertex>', 'forma(); vec3 objectNormal=gN;').replace('#include <begin_vertex>', VBEGIN);
    s.fragmentShader = PINTA + s.fragmentShader.replace('#include <color_fragment>', 'pinta(); diffuseColor.rgb=K;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=Rg;').replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(1.,vSun,.8); reflectedLight.directSpecular*=vSun; { float ao=clamp(vX.x,.2,1.)*mix(1.,.55+.45*vSun,.55); reflectedLight.indirectDiffuse*=ao; }')
      .replace('#include <opaque_fragment>', '{ float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.5); outgoingLight+=(K*.55+.03)*vec3(.62,.74,.86)*f*.75; outgoingLight+=Pele*K*vec3(.045,.014,.007); }\n#include <opaque_fragment>');
    // A segunda fileira de refletores recorta o ombro e ilumina o lado
    // que fica de costas para a luz principal nas tomadas de transmissão.
    if (U.uBanks) s.fragmentShader = 'uniform float uBanks;\n' + s.fragmentShader.replace(
      '#include <opaque_fragment>', `if (uBanks > .001) {
        vec3 n = inverseTransformDirection(normal,viewMatrix);
        float side = abs(n.z)*.60+abs(n.x)*.38+max(0.,n.y)*.48;
        float rim = 1.-saturate(dot(normal,normalize(vViewPosition)));
        outgoingLight += uBanks*(K*.23+.009)*vec3(.84,.94,1.)*side*(.87+1.5*rim*rim);
      }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'ator-pintado-' + (perto ? 1 : 0) + (U.uBanks ? '-campo' : ''); return m;
}
/** Sombra do sol no gramado (mesmo truque de actors-body.js: achata a malha e escreve a profundidade do plano). */
export function castMat(U) {
  return new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthFunc: THREE.LessDepth, uniforms: { ...U, uPlane: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector4() } },
    vertexShader: `${FORMA} uniform vec2 uSun; void main(){ forma(); vec3 t=gP; float h=max(0.,t.y); vec4 w=modelMatrix*vec4(t.x+uSun.x*h,${LIFT},t.z+uSun.y*h,1.); if(!gOn) w.y=-50.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: 'uniform vec4 uPlane, uView; uniform float uAlpha; void main(){ vec2 n=(gl_FragCoord.xy-uView.xy)/uView.zw*2.-1.; gl_FragDepth=clamp(-(uPlane.x*n.x+uPlane.y*n.y+uPlane.w)/uPlane.z*.5+.5,0.,1.); gl_FragColor=vec4(.03,.075,.06,uAlpha); }' });
}

// ---- Contato com o chão ----
// Manchas macias sob cada parte do corpo que chega perto da grama: pés em pé, quadril, mãos e joelhos no carrinho e na queda. osso, centro, meia-largura e meio-comprimento
const SPOTS = [[13, 0.1, 0.02, 0.05, 0.068, 0.155], [16, -0.1, 0.02, 0.05, 0.068, 0.155], [0, 0, 0.95, -0.02, 0.2, 0.17], [2, 0, 1.28, -0.02, 0.2, 0.19], [4, 0, 1.66, 0, 0.115, 0.12], [12, 0.1, 0.44, 0.02, 0.075, 0.09], [15, -0.1, 0.44, 0.02, 0.075, 0.09], [7, 0.195, 0.82, 0.01, 0.055, 0.08], [10, -0.195, 0.82, 0.01, 0.055, 0.08]];
export function contactGeo(max) {
  const p = [], b = [], c = [], i = []; SPOTS.forEach(([bone, x, y, z, w, l], k) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(u, 0, v); b.push(bone, w, l); c.push(x, y, z); } const o = k * 4; i.push(o, o + 2, o + 1, o, o + 3, o + 2); });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aSpot', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aActor', a); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
}
export function contactMat(U) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U },
    vertexShader: `uniform highp sampler2D tBone; attribute float aActor; attribute vec3 aSpot; attribute vec3 aAt; varying vec2 vU; varying float vA;
mat4 boneM(int b){ int r=int(aActor+.5), c=b*3; return transpose(mat4(texelFetch(tBone,ivec2(c,r),0),texelFetch(tBone,ivec2(c+1,r),0),texelFetch(tBone,ivec2(c+2,r),0),vec4(0.,0.,0.,1.))); }
void main(){ mat4 M=boneM(int(aSpot.x+.5)); vec3 c=(M*vec4(aAt,1.)).xyz; vec3 f=mat3(M)*vec3(0.,0.,1.), u=mat3(M)*vec3(0.,1.,0.); float s=length(f); vec2 d=abs(f.y)>abs(u.y)?u.xz:f.xz; float dl=length(d); d=dl>.001?d/dl:vec2(0.,1.); bool pe=aSpot.x>12.5&&aSpot.x<13.5||aSpot.x>15.5; float r=pe?.02*s:min(aSpot.y,aSpot.z)*s*.8; float h=max(0.,c.y-r); vA=.62*exp(-h*(pe?17.:11.)); vU=position.xz; vec2 q=vec2(d.y,-d.x)*position.x*aSpot.y*s*(1.35+h*2.)+d*position.z*aSpot.z*s*(1.25+h*2.); vec4 w=modelMatrix*vec4(c.x+q.x,.0335,c.z+q.y,1.); if(vA<.02) w.y=-50.; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: 'varying vec2 vU; varying float vA; void main(){ float d=1.-dot(vU,vU); if(d<=0.) discard; gl_FragColor=vec4(.02,.05,.03,vA*d*d*(1.6-.6*d)); }' });
}
