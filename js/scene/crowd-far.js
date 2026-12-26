// A arquibancada na proporção real: dezenas de milhares de torcedores numa malha só. Cada setor do estádio (bloco plano de fileiras) vira um casco de 10 triângulos,
// e a gente dele é desenhada por conta no shader: o raio de cada pixel sobe as fileiras e, em cada uma, vê os dois ou três lugares por onde passa. Quem está sentado
// ali sai do retrato dos bonecos de perto (crowd-atlas.js), com cor, altura, pose e hora de se mexer próprias. De longe o retrato some na redução da textura e vira a
// cor média da torcida: não há troca de camada, então nada pipoca. Lugar sem público fica transparente e mostra a cadeira do estádio.
//
// Reage como a massa articulada (crowd-mass.js): humor por grupo, com a notícia correndo a arquibancada a partir de um ponto, pulo e palma na batida, ola, costas
// viradas, gente sentada, clarão da confusão, o canto da organizada que contagia os vizinhos. Por cima vêm os cartões do mosaico, guarda-chuvas e luzes de celular.
//
// Setor (coordenadas locais do estádio, como stadium.spots.sectors): { x, y, z (meio da primeira fileira, no piso), ry, w, rows, step, rise, seat, away, org, roof, stand }.
import * as THREE from './three.js';
import { CHORUS } from './crowd-chorus.js';
import { solid } from './props.js';
import { Atlas, CELL, POSE, VIEWS, COLS, ROWS, EL } from './crowd-atlas.js';

const TOP = 2.55, SLOTS = 32, HALF = SLOTS / 2;     // TOP: altura do casco sobre o piso de cada fileira (cabe o pulo, o braço e o cartão)
const f1 = (v) => { const s = String(+(+v).toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };

// ---- O que cada humor faz. "pose[/pose] peso[ movimento[ força]]". Movimentos: 0 parado, 1 pulo na batida, 2 pulo no tempo de cada um, 3 troca de pose na batida,
// 4 troca rápida no tempo de cada um, 5 balança de lado com o canto, 6 troca devagar, 7 reação única, 8 pergunta e resposta entre blocos.
const parse = (s) => s.split(',').map((q) => { const [p, w = 1, m = 0, a = 1] = q.trim().split(/\s+/), [x, y = x] = p.split('/'); if (POSE[x] === undefined || POSE[y] === undefined) throw new Error('Pose desconhecida: ' + p); return { a: POSE[x], b: POSE[y], w: +w, m: +m, k: +a }; });
const SIT = { calm: parse('sit 3,sit2 2.6,sit3 2,sitA/sitB .7 3'), clap: parse('sitA/sitB 4 3,sit 1,sit2 1'), tense: parse('sit2 3,sitSad 1,sit 1.4,sit3 1'), sad: parse('sitSad 4,sit3 1.4,sit 1') };
const UP = {
  base: parse('idle 3,hips 2.2,cross 2,clapA/clapB 1.5 3,armA/armB .9 3,upA/upB .5 3,booB .3 6,film .3'),
  sing: parse('jump/load 3 1 .8,upA/clapB 3.4 8,armA/armB 3 3,clapA/clapB 1.6 3,scarf 2.4 5,roar 1 1 .6'), sway: parse('scarf 3 5,armA/armB 2 5,upA 2 5,jump/load 1 1 .5,clapA/clapB 1 3'),
  attack: parse('roar 1.6,idle 1,hold .8,armA/armB 1.6 4,clapA/clapB 1.4 3,booB .6 6,hips .7,film .4'), worry: parse('hold 2.2,cross 2,idle 1.4,booB 1 6,hips 1.2,down .5'),
  goal: parse('jump/load 5 2,fist 3.4 2,roar 2 2 .7,upA/upB 2 4,scarf 1.8 2 .7'), party: parse('jump/load 4 1,upA/upB 3 3,armA/armB 2 3,scarf 2.6 5,fist 1 1 .8,film .7,clapA/clapB 1 3'),
  lost: parse('hold/down 3 7 .4,hold 2.2,cross 1.8,idle 1.2,hips 1,booB .7 6'), hands: parse('roar/hold 4 7,hold/down 2.5 7 .45,booB 1.2,down 1,roar .5'), support: parse('clapA/clapB 4 3,upA/clapB 2.4 8,armA/armB 1.4 3,idle 1,hips .5'),
  relief: parse('clapA/clapB 4 4,upA/upB 1 4,fist .6,idle 1'), hush: parse('hold 2.6,cross 1.4,idle 1.4,down .6,film .4'), hope: parse('hold 2.2,film 1.8,roar .8,idle 1,cross .5,upA .5'),
  jeer: parse('booA/booB 3 6,armA/armB 2 4,upA/upB 2 4,jump 1.2 2 .6,scarf .8 2 .4'), strike: parse('roar 4,hold 2.4,film 1'), saved: parse('fist 3 2,jump 3 2,roar 1.4 2 .6,clapA/clapB 1.6 4'),
  boo: parse('booA/booB 4 6,armA/armB 2 4,cross 1.2,hips .6'), riot: parse('booA/booB 2 6,film 1.6,hold 1.2,idle 1,armA/armB 1 4'), applause: parse('clapA/clapB 5 4,upA/upB 1.6 4,film .3,idle .3'),
  entrance: parse('clapA/clapB 1.6 3,upA/clapB 2.6 8,scarf 1.4 5,film 1.5,jump 1.8 1,roar 1'), rest: parse('idle 3,hips 2,cross 1.4,down .5'),
};
/** Humor → [sentado, em pé, fração sentada, quanto o jogo quente levanta, troca de pose a cada x s, atraso máximo para perceber, s]. Nomes de crowd.js. */
const MOODS = {
  base: ['calm', 'base', 0.66, 0.42, 5.5, 3], attack: ['tense', 'attack', 0.3, 0.2, 2.4, 1.3], worry: ['tense', 'worry', 0.42, 0.2, 2.8, 1.4], goal: ['clap', 'goal', 0, 0, 1.7, 0.3], party: ['clap', 'party', 0.04, 0, 3.4, 1.2],
  lost: ['sad', 'lost', 0.55, 0, 5, 1.1], gutted: ['sad', 'lost', 0.35, 0, 4, 0.9], hands: ['tense', 'hands', 0.1, 0, 9, 0.3], support: ['clap', 'support', 0.45, 0.2, 3.2, 1.1], relief: ['clap', 'relief', 0.5, 0, 3, 0.7],
  hush: ['tense', 'hush', 0.12, 0, 3.6, 1.1], hope: ['tense', 'hope', 0.06, 0, 3.6, 1.4], jeer: ['tense', 'jeer', 0.04, 0, 2.6, 1], strike: ['tense', 'strike', 0, 0, 9, 0.15], saved: ['clap', 'saved', 0, 0, 1.8, 0.35],
  boo: ['tense', 'boo', 0.22, 0, 2.4, 0.8], riot: ['tense', 'riot', 0.05, 0, 2.6, 0.8], applause: ['clap', 'applause', 0.1, 0, 5, 1.2], win: ['clap', 'goal', 0, 0, 2.2, 0.8], entrance: ['clap', 'entrance', 0, 0, 3.2, 1.5], rest: ['calm', 'rest', 0.8, 0, 7, 5],
  sing: ['clap', 'sing', 0, 0, 4.2, 0.9], sway: ['clap', 'sway', 0, 0, 5, 1.2], // organizada: puxada pela bateria
};
const spread = (L, out, at) => { const s = L.reduce((a, q) => a + q.w, 0); let acc = 0, i = 0; for (const q of L) { acc += q.w; const e = Math.round(acc / s * HALF); for (; i < e; i++) { const k = (at + i) * 4; out[k] = q.a; out[k + 1] = q.b; out[k + 2] = q.m; out[k + 3] = Math.round(q.k * 255); } } };

const PARS_V = `
${CHORUS}
uniform float uT; uniform float uBeat; flat varying float vChorus;
attribute vec4 aSec; attribute vec4 aDim; attribute vec4 aFrm; attribute vec4 aMet; attribute vec4 aMos; attribute vec4 aCut; uniform vec2 uFront;
varying vec3 vL; flat varying vec3 vCam; flat varying vec4 vSec; flat varying vec4 vDim; flat varying vec4 vFrm; flat varying vec4 vMet; flat varying vec4 vMos;
`;
// Casco em coordenadas de mundo: a malha não tem transformação. Espaço do setor: x ao longo da fileira (para a direita de quem olha do campo), y para cima, z para trás; metros.
const MAIN_V = `
vec3 objectNormal; {
  vChorus=terrace(int(aSec.x+.5),aFrm.xyz,uT,uBeat);
  float c=cos(aFrm.w), s=sin(aFrm.w); vec3 pos=position+aCut.xyz*uFront.y, a=pos-aFrm.xyz, b=cameraPosition-aFrm.xyz, o=vec3(aDim.x*aMet.x*.5,0.,aMet.y*.5);
  vL=vec3(a.x*c-a.z*s,a.y,-a.x*s-a.z*c)+o; vCam=vec3(b.x*c-b.z*s,b.y,-b.x*s-b.z*c)+o; vSec=aSec; vDim=aDim; vFrm=aFrm; vMet=aMet; vMos=aMos; objectNormal=normalize(vec3(s*.55,.8,c*.55));
}`;
const PARS_F = `
flat varying float vChorus;
uniform sampler2D uAt; uniform sampler2D uPal; uniform sampler2D uMos; uniform float uT; uniform float uBeat; uniform float uPix; uniform vec3 uTex;
uniform vec4 uNow[3]; uniform vec4 uOld[3]; uniform vec4 uSw[3]; uniform vec4 uLay[3]; uniform vec3 uCA[3]; uniform vec3 uCB[3]; uniform vec4 uOla; uniform vec4 uOla2; uniform vec4 uHole; uniform vec4 uOrg; uniform vec4 uMosK; uniform vec4 uOpt; uniform vec4 uSky; uniform vec2 uFront; uniform vec4 uCovA; uniform vec4 uCovB;
varying vec3 vL; flat varying vec3 vCam; flat varying vec4 vSec; flat varying vec4 vDim; flat varying vec4 vFrm; flat varying vec4 vMet; flat varying vec4 vMos;
vec4 fh(vec2 p){ vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec3 fplain(float k){ return k<.2?vec3(.78,.75,.68):k<.36?vec3(.035,.05,.07):k<.5?vec3(.46,.52,.56):k<.62?vec3(.33,.08,.04):k<.75?vec3(.08,.17,.3):k<.87?vec3(.6,.38,.08):vec3(.12,.24,.09); }
vec3 fskin(float k){ return k<.32?vec3(.6,.36,.23):k<.56?vec3(.38,.2,.11):k<.8?vec3(.17,.085,.05):vec3(.72,.47,.34); }
vec3 fleg(float k){ return k<.35?vec3(.045,.07,.13):k<.6?vec3(.03,.035,.045):k<.78?vec3(.2,.18,.14):k<.9?vec3(.5,.46,.38):vec3(.09,.06,.04); }
float ffill(vec2 w,float f,float heat,float org){ float a=f*(.84+.42*heat)*(1.+.75*(1.-f)*sin(w.x*.17+w.y*.21)*sin(w.x*.07-w.y*.19+1.3)); return org>.5?mix(clamp(a,0.,1.),1.,.9):clamp(a+max(0.,f-.86)*2.,0.,1.); }
`;
const MAIN_F = `
{
  float seat=vMet.x, stp=vMet.y, rise=vDim.z, rows=vDim.y, seats=vDim.x, rb=vSec.w, r0=uFront.y>.5?rb:0., wide=seats*seat; int g=int(vSec.x+.5); vec3 rd=vL-vCam; float t0=length(rd); rd/=max(t0,1e-4);
  float hh=max(.05,sqrt(max(0.,1.-rd.y*rd.y))); vec2 dh=rd.xz/hh; float sg=rd.z<0.?-1.:1., px=t0*uPix/max(.2,uOpt.w), el=asin(clamp(-rd.y,-1.,1.))*57.29578, ob=abs(dh.y), an0=atan(dh.x,dh.y)*57.29578;
  float rz=abs(rd.z)<1e-3?1e-3*sg:rd.z, k=clamp(floor(vL.z/stp+sg*1e-3),r0,rows-1.), cs=cos(vFrm.w), sn=sin(vFrm.w), fill=uLay[g].x, heat=vSec.y, club=uLay[g].y; bool mos=uMosK.w>.5&&vMos.z>0.;
  if(fill<=0.) discard;
  float lod=log2(max(1.,uTex.x*px*.73)), thin=smoothstep(.24,.6,px), soft=max(1.,1./(uTex.x*px)), pitch=(rise*hh+stp*max(0.,-rd.y)); vec3 C=vec3(0.), E=vec3(0.); float A=0., dark=0.;
  if(thin<.99) for(int i=0;i<NROW;i++){
    if(k<r0||k>=rows) break; float zc=(k+.5)*stp, fy=k*rise, tf=((k+(sg>0.?0.:1.))*stp-vCam.z)/rz, tc=(zc-vCam.z)/rz;
    if(sg>0.&&tf>t0+.01&&vCam.y+rd.y*tf<fy-.03){ float x=vCam.x+rd.x*tf; dark=step(0.,x)*step(x,wide); break; }                          // bateu no espelho do degrau
    float u=(vCam.x+rd.x*tc)/seat, c0=floor(u), side=fract(u)>.5?1.:-1.;
    for(int j=0;j<NCAN;j++){
      float cx=c0+(j==0?0.:j==1?side:j==2?-side:2.*side); if(cx<0.||cx>=seats) continue; vec4 h=fh(vec2(cx,k)+vSec.z); vec2 loc=vec2((cx+.5-seats*.5)*seat,k*stp), wp=vFrm.xz+vec2(loc.x*cs-loc.y*sn,-loc.x*sn-loc.y*cs);
      // Tem gente? Metade do sorteio é do grupo de três lugares: vazio aparece em mancha, não salpicado.
      float want=ffill(wp,fill,heat,vSec.x>1.5?1.:0.), gq=fh(vec2(floor((cx+floor(fh(vec2(k,vSec.z)).x*3.))/3.),k)+vSec.z+17.3).y; if(gq>pow(want,.55)||h.x>pow(want,.45)) continue;
      if(k<rb&&h.w<uFront.x) continue;                                              // este já é boneco de verdade
      if(uCovB.w>.5){ vec2 cv=wp-uCovA.xy; float al=abs(dot(cv,uCovA.zw)), dn=dot(cv,vec2(uCovA.w,-uCovA.z)); if(al<uCovB.x&&dn>uCovB.y&&dn<uCovB.z){ k=-9.; break; } }   // debaixo do bandeirão
      if(uHole.w>0.&&distance(wp,uHole.xy)<uHole.z*uHole.w*(.8+.4*h.y)) continue;
      // Humor desta pessoa: o de antes até a notícia chegar nela. Perto da organizada, vale o humor dela.
      int m=g; if(g==0&&uOrg.z>0.&&distance(wp,uOrg.xy)<uOrg.z*(.45+1.1*h.w)) m=2; vec4 Q=uSw[m]; float age=uT-Q.x-uNow[m].w*h.w*h.w-distance(wp,Q.yz)*Q.w; vec4 N=age>=0.?uNow[m]:uOld[m]; int row=m*2+(age>=0.?0:1);
      float ola=0.; if(uOla2.w>.5){ float an=atan(wp.x-uOla2.y,wp.y-uOla2.z), ph=fract((an-uOla.x)*uOla.y/6.2832), v=(uT-uOla.z-ph*uOla.w-.2*h.w)/1.4; for(float q=0.;q<uOla2.x;q+=1.){ float z=v-q*uOla.w/1.4; ola=max(ola,smoothstep(0.,.3,z)*(1.-smoothstep(.55,.95,z))); } }
      float r=fract(h.y*7.13+floor(uT/N.y+h.z)*.618), kid=step(.955,h.z), stand=max(step(N.x,h.y),max(vMet.w,step(.35,ola))); vec4 S=texelFetch(uPal,ivec2(int(r*15.99)+(stand>.5?16:0),row),0)*255.; int mv=int(S.z+.5); float amp=S.w/255., pose=S.x, dy=0., dx=0.;
      // No gol, o primeiro impulso sai junto com o grito de cada fileira. Os próximos se desencontram.
      // No canto, um compasso de quatro batidas atravessa a organizada, com pequeno atraso até o alto do setor.
      float beat=uBeat-.016*k+.11*(h.w-.5), calm=uSky.x;
      if(calm<.6&&(mv==1||mv==2||mv==8)) mv=0;
      if(mv==1||mv==2){
        float f=fract(mv==1?beat:(age>=0.?age:uT)*(1.52+.53*h.z)*calm), b=(f-.5)*2.78;
        dy=amp*(mv==1?.27:.36)*max(0.,1.-b*b);
        if(abs(b)>1.&&calm>.8) pose=S.y;
      } else if(mv==3){
        float f=fract(beat); pose=f<.26||f>.76?S.x:S.y;
        dy=stand*.055*(1.-abs(2.*f-1.));
      } else if(mv==4) pose=fract(uT*calm*(2.1+.9*h.w)+h.z)<.5?S.x:S.y;
      else if(mv==6) pose=fract(uT*calm*(.7+.5*h.w)+h.z)<.6?S.x:S.y;
      else if(mv==7) pose=age>=0.&&age<.28/max(.1,amp)?S.x:S.y;
      else if(mv==8){
        float f=fract(.25*beat-.5*(floor(wp.x/12.)+floor(wp.y/12.)));
        pose=f>.14&&f<.8?S.x:S.y; dy=stand*.052*abs(sin(6.2832*beat));
      }
      if(mv==5||m==2&&N.z>.5) dx=(mv==5?.16:.075)*sin(beat*1.5708+.04*cx);
      // Só quem já recebeu a notícia e está em pé responde. A ola e os cartões continuam na frente.
      if(vChorus!=0.&&age>=0.&&stand>.5&&ola<.04&&!mos&&h.z<.78*abs(vChorus)){
        if(vChorus>0.){
          pose=h.w<.4?${f1(POSE.scarf)}:h.y>.53?${f1(POSE.upA)}:${f1(POSE.roar)};
          dx+=.09*vChorus*(h.y-.5);
        } else {
          pose=h.z<.43?${f1(POSE.down)}:${f1(POSE.hold)};
          dy=0.; dx=0.;
        }
      }
      dy*=calm; if(ola>.35){ pose=${f1(POSE.upA)}; dy=.12*ola*calm; } if(uOpt.z>0.&&h.w<uOpt.z*.9&&pose<${f1(POSE.idle)}) pose=${f1(POSE.film)};
      float card=0.; vec2 cu=vec2(0.); if(mos){ cu=vMos.xy+vec2((cx+.5)/seats,(k+.5)/rows)*vMos.zw; float w0=uMosK.z<.5?cu.x:1.-cu.x; card=clamp(uMosK.x*1.8-w0*.7-h.w*.1,0.,1.); if(card>.4) { pose=${f1(POSE.upA)}; dy=0.; } }
      float size=mix(.93+.13*h.w,.64,kid); vec3 P=vec3((cx+.5)*seat+(h.z-.5)*.1,fy+dy,zc), q=vCam-P; float X=-(q.x*dh.y-q.z*dh.x), s=(q.y-rd.y*dot(q,rd))/hh, tn=-dot(q.xz,dh)/hh;
      X-=dx*dh.y*calm*smoothstep(.15,1.85,s)*(1.-card); // solta os ombros sem arrastar os pés
      // Retrato: giro e altura de câmera mais perto do ângulo de verdade; cada um muda no seu ponto, então a troca não aparece.
      float a=an0+(h.w-.5)*34.+(h.y<uLay[m].z?180.:0.); a-=360.*floor((a+180.)/360.); float fl=a<0.?-1.:1.; if(abs(a)<20.||abs(a)>160.) fl=h.z<.5?-1.:1.; float ai=min(4.,floor(abs(a)/45.+.5)), ei=el>${f1((EL[0] + EL[1]) / 2)}+(h.w-.5)*14.?1.:0., ce=ei>.5?${f1(Math.cos(EL[1] * Math.PI / 180))}:${f1(Math.cos(EL[0] * Math.PI / 180))};
      vec2 uv=vec2(X*fl/(size*${f1(CELL.w)})+.5,(s/hh*ce/size+${f1(CELL.base)})/${f1(CELL.h)}); vec4 tx=vec4(0.); float id=pose*${f1(VIEWS)}+ai*${f1(EL.length)}+ei;
      if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.&&tn>0.){ float mg=.5*exp2(min(lod,3.))/uTex.y; uv.x=clamp(uv.x,mg,1.-mg); uv.y=clamp(uv.y,mg*.5,1.-mg*.5); tx=textureLod(uAt,(vec2(mod(id,${f1(COLS)}),floor(id/${f1(COLS)}))+uv)/vec2(${f1(COLS)},${f1(ROWS)}),min(lod,3.6)); }
      float al=tx.a; if(al>.003){ float sharp=clamp((al-.5)*soft*1.6+.5,0.,1.); sharp=mix(sharp,al,smoothstep(.3,3.,lod)); tx.rgb*=sharp/al; al=sharp; }
      else if(card<=.02&&uOpt.x<=.01&&uOpt.z<=0.) continue;
      float mine=step(h.w,club), k2=fract(h.z*13.7), k3=fract(h.y*31.7+h.w*3.); vec3 shirt=mix(fplain(k3),k2<.8?uCA[g]:uCB[g],mine); if(uOpt.x>.01&&vMet.z<.5&&k3<uOpt.x*.42) shirt=k2<.35?vec3(.75,.55,.05):k2<.7?vec3(.7,.76,.8):vec3(.08,.28,.5);
      // Faixa de peito, barra no cachecol e a sombra de quem ocupa o degrau da frente.
      if(mine>.5&&tx.r>.02&&uOpt.x<=.01){
        float local=uv.y*${f1(CELL.h)}-${f1(CELL.base)}, chest=stand>.5?1.2:.74;
        float mark=pose==${f1(POSE.scarf)}&&local>1.56?step(.5,fract(uv.x*7.)):step(k3,.48)*step(abs(local-chest),.07);
        shirt=mix(shirt,k2<.8?uCB[g]:uCA[g],mark*.85*(1.-smoothstep(.065,.155,px)));
      }
      float sh=(.52+.69*smoothstep(.18,1.42,s))*(.83+.32*h.y); vec3 col=(tx.r*shirt+tx.g*fskin(fract(h.z*5.3))+tx.b*fleg(fract(h.w*9.1)))*sh;
      if(card>.02){ float top=1.05+.95*card, w=seat*.5*max(.35,ob)+.02, hi=max(pitch*1.04,.35)*card, ed=max(px,.012), ca=smoothstep(-ed,ed,w-abs(X))*smoothstep(-ed,ed,hi*.5-abs(s-top*hh+hi*.35)); float vf=clamp(uMosK.y*1.7-cu.y*.6-h.w*.1,0.,1.), ac=abs(cos(vf*3.14159)); ca*=step(.02,ca); vec3 cc=textureLod(uMos,vec2(cu.x,cu.y*.5+(vf<.5?0.:.5)),0.).rgb*(.86+.16*h.y)*mix(.6,1.,ac); col=mix(col,cc,ca); al=max(al,ca); }
      else if(uOpt.x>.01&&vMet.z<.5&&h.y<uOpt.x*.36){ vec2 b=vec2(X,(s-2.02*hh)*mix(2.1,1.15,clamp(el/50.,0.,1.))); float d=length(b), ed=max(px,.015), ca=smoothstep(.56+ed,.56-ed,d)*step(-.12-.4*clamp(el/50.,0.,1.),b.y); vec3 cc=(k2<.4?vec3(.03,.035,.045):k2<.6?uCA[g]:k2<.75?vec3(.5,.04,.03):k2<.88?vec3(.03,.12,.32):vec3(.62,.44,.06))*(.72+.5*smoothstep(-.4,.5,b.y)); col=mix(col,cc,ca); al=max(al,ca); }
      if(uOpt.z>0.&&fract(h.w*7.7+h.y)<uOpt.z*(.4+.6*heat)){ vec2 b=vec2(X-.16*fl,s-1.86*size*hh+.03*sin(uBeat*1.57+h.w*2.)); float rr=max(.05,px*.62), d=length(b)/rr, gl=exp(-d*d*1.2)*(.75+.25*sin(uT*(2.+3.*h.y)+h.z*40.)), ga=min(1.,rr/max(px*.9,1e-4)); E+=(1.-A)*vec3(.82,.91,1.)*gl*1.5*ga; al=max(al,gl*.9); }
      C+=(1.-A)*col; A+=(1.-A)*al; if(A>.96) break;
    }
    if(A>.96||k<-1.) break; float te=((k+(sg>0.?1.:0.))*stp-vCam.z)/rz; if(vCam.y+rd.y*te<fy-.02){ float x=vCam.x+rd.x*(fy-vCam.y)/min(rd.y,-1e-3); dark=step(0.,x)*step(x,wide); break; } k+=sg;   // bateu no piso
  }
  // Sombra que a gente faz no degrau, e, bem de longe, a cor média com a lotação como cobertura.
  vec2 lc=vec2(vL.x-seats*seat*.5,vL.z), wq=vFrm.xz+vec2(lc.x*cs-lc.y*sn,-lc.x*sn-lc.y*cs); float want=ffill(wq,fill,heat,vSec.x>1.5?1.:0.); A=max(A,0.); { float d=dark*.55*want*want*(1.-A); A+=d; }
  if(thin>.01){ vec4 h=fh(floor(vL.xz/vec2(seat,stp))+vSec.z); float gm=smoothstep(.5,1.4,px); vec3 me=mix(vec3(.27,.24,.22),uCA[g]*.8+uCB[g]*.2,club), one=mix(fplain(h.z),h.y<.8?uCA[g]:uCB[g],step(h.w,club)); vec3 fc=mix(one,me,gm)*(.62+.035*vChorus);
    // Só cabe a cor média no último anel. A cor de fora do cachecol sobe com o setor.
    if(vChorus>0.&&club>0.) fc=mix(fc,uCB[g]*.65,.13*club*vChorus);
    float fa=want*.94; if(mos){ vec2 cu=vMos.xy+vec2(vL.x/seat/seats,vL.z/stp/rows)*vMos.zw; float w0=uMosK.z<.5?cu.x:1.-cu.x, ca=clamp(uMosK.x*1.8-w0*.7-.05,0.,1.); fc=mix(fc,texture2D(uMos,vec2(cu.x,cu.y*.5+(clamp(uMosK.y*1.7-cu.y*.6,0.,1.)<.5?0.:.5))).rgb*.95,step(.5,ca)); } C=mix(C,fc*fa,thin); A=mix(A,fa,thin); if(uOpt.z>0.&&h.w<uOpt.z*.4) E+=thin*vec3(.82,.91,1.)*.8; }
  if(A<.004) discard; float lit=vMet.z>.5?uSky.y:1.; diffuseColor=vec4(C/A*lit,A); totE=E+C/A*uSky.z*lit;
}`;

/** Cor linear de 0 a 1 em byte sRGB (para a textura do mosaico). */
const b8 = (v) => Math.max(0, Math.min(255, Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255)));

export class Far {
  /** o: { atlas: largura do retrato em px, rows: fileiras por raio, seats: lugares vistos em cada fileira }. */
  constructor(o = {}) {
    const v4 = (a = 0, b = 0, c = 0, d = 0) => new THREE.Vector4(a, b, c, d), c3 = () => new THREE.Color(); this.atlas = new Atlas(o.atlas || 2048); this.pal = new THREE.DataTexture(new Uint8Array(SLOTS * 6 * 4), SLOTS, 6, THREE.RGBAFormat); this.pal.magFilter = this.pal.minFilter = THREE.NearestFilter; this.pal.needsUpdate = true;
    const blank = this.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); blank.needsUpdate = true;
    this.U = {
      uChorus: { value: [v4(), v4(), v4()] },
      uAt: { value: null }, uPal: { value: this.pal }, uMos: { value: blank }, uT: { value: 0 }, uBeat: { value: 0 }, uPix: { value: 0.001 }, uTex: { value: new THREE.Vector3(47, 64, 0) },
      uNow: { value: [v4(0.5, 5, 0, 0), v4(0.5, 5, 0, 0), v4(0, 5, 0, 0)] },   // fração sentada, troca de pose (s), animação (0 a 1), atraso para perceber (s)
      uOld: { value: [v4(0.5, 5, 0, 0), v4(0.5, 5, 0, 0), v4(0, 5, 0, 0)] }, uSw: { value: [v4(-99, 0, 0, 0), v4(-99, 0, 0, 0), v4(-99, 0, 0, 0)] },   // hora da mudança, de onde a notícia parte (x, z), segundos por metro
      uLay: { value: [v4(0.8, 0.66, 0, 0), v4(0.8, 0.8, 0, 0), v4(1, 0.95, 0, 0)] },   // lotação, quantos vestem a camisa, quantos de costas
      uCA: { value: [c3(), c3(), c3()] }, uCB: { value: [c3(), c3(), c3()] }, uOla: { value: v4() }, uOla2: { value: v4() }, uHole: { value: v4() }, uOrg: { value: v4() }, uMosK: { value: v4(0, 0, 0, 0) },
      uFront: { value: new THREE.Vector2(0, 0) },   // fileiras da frente entregues à massa articulada: quanto (0 a 1, um a um) e se o casco já recuou
      uCovA: { value: v4(0, 0, 1, 0) }, uCovB: { value: v4() },   // bandeirão: centro (x, z) e rumo da fileira (x, z); meia largura, de onde até onde (para o fundo), ligado
      uOpt: { value: v4(0, 0, 0, 1) },   // chuva (guarda-chuva e capa), livre, luzes de celular, nitidez
      uSky: { value: v4(1, 0.8, 0.1, 0) },   // quanto se pula, luz embaixo da cobertura, brilho próprio
    };
    this.mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }); this.lim = [o.rows || 8, o.seats || 3];
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U); s.vertexShader = PARS_V + s.vertexShader.replace('#include <beginnormal_vertex>', MAIN_V).replace('#include <begin_vertex>', 'vec3 transformed=position+aCut.xyz*uFront.y;');
      s.fragmentShader = `#define NROW ${this.lim[0]}\n#define NCAN ${this.lim[1]}\n` + PARS_F + s.fragmentShader.replace('#include <color_fragment>', 'vec3 totE=vec3(0.);\n' + MAIN_F).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=totE;');
    }; this.mat.customProgramCacheKey = () => 'festa-longe-' + this.lim.join('x');
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'torcida-longe'; this.mesh.renderOrder = 1; this.s2 = new THREE.Vector2();
    this.mesh.onBeforeRender = (r, sc, cam) => {
      if (!this.atlas.done) try { this.atlas.bake(r); this.U.uAt.value = this.atlas.texture; } catch (e) { console.warn('Torcida: retrato não saiu,', e?.message || e); this.atlas.done = true; }
      const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(this.s2).y; this.U.uPix.value = 2 * Math.tan((cam.fov || 30) * Math.PI / 360) / (cam.zoom || 1) / Math.max(1, h); this.U.uTex.value.set(this.atlas.density, this.atlas.px / COLS, 0);
    };
    this.S = []; this.seats = 0; this.tex = null; this.name = ['', '', '']; this.t = 0; for (let g = 0; g < 3; g++) this.mood(g, g === 2 ? 'sing' : 'base', { snap: true });
  }
  /** Fileiras e lugares vistos por raio: menos é mais leve (qualidade baixa: 6 e 2). */
  detail(rows, seats) { if (this.lim[0] === rows && this.lim[1] === seats) return; this.lim = [rows, seats]; this.mat.needsUpdate = true; }
  /**
   * Monta os cascos. S: setores; o: centro do estádio no mundo { x, z }; heat(setor): quanto ferve (0 a 1); front(setor): quantas fileiras da frente são da massa articulada.
   * Devolve { sectors, seats, tris }.
   */
  build(S, o, { heat = () => 0.4, front = () => 0 } = {}) {
    const P = [], A = { aSec: [], aDim: [], aFrm: [], aMet: [], aMos: [], aCut: [] }, I = []; let n = 0, seats = 0; this.S = []; const G4 = 0.22; // sobra dos lados: ombro e braço de quem senta na ponta
    S.forEach((q, k) => {
      const rows = Math.max(1, Math.round(q.rows)), ns = Math.max(1, Math.floor(q.w / q.seat + 1e-6)), w = ns * q.seat, c = Math.cos(q.ry), s = Math.sin(q.ry), X = o.x + q.x, Z = o.z + q.z, Y = (o.y || 0) + q.y, g = q.away ? 1 : q.org ? 2 : 0, ht = heat(q, k), rb = Math.min(rows - 1, front(q, k)), seed = (k * 7.13 + 1.7) % 61; this.S.push({ q, k, g, ns, rows, base: n, X, Y, Z, w, rb }); seats += ns * rows;
      const at = (a, b, y) => { const lx = a, lz = b * q.step - q.step / 2 + (b ? 0 : 0.16); return [X + c * lx - s * lz, Y + y, Z - s * lx - c * lz]; }, l = w / 2 + G4, y0 = 0, y1 = (rows - 1) * q.rise, base = n;
      // 0-3 frente (baixo e cima), 4-5 alto da última fileira na frente dela, 6-9 fundo.
      const cut = [-s * rb * q.step, rb * q.rise, -c * rb * q.step]; [at(-l, 0, y0 - 0.05), at(l, 0, y0 - 0.05), at(l, 0, y0 + TOP), at(-l, 0, y0 + TOP), at(-l, rows, y1 + TOP + q.rise), at(l, rows, y1 + TOP + q.rise), at(-l, rows, y1 - 0.05), at(l, rows, y1 - 0.05)].forEach((v, j) => { P.push(...v); A.aCut.push(...(j < 4 ? cut : [0, 0, 0]), 0); A.aSec.push(g, ht, seed, rb); A.aDim.push(ns, rows, q.rise, q.rise / q.step); A.aFrm.push(X, Y, Z, q.ry); A.aMet.push(q.seat, q.step, q.roof ? 1 : 0, q.stand ? 1 : 0); A.aMos.push(0, 0, 0, 0); n++; });
      for (const f of [[0, 1, 2, 3], [3, 2, 5, 4], [0, 3, 4, 6], [1, 7, 5, 2], [7, 6, 4, 5]]) I.push(base + f[0], base + f[1], base + f[2], base + f[0], base + f[2], base + f[3]);
    });
    this.mesh.geometry.dispose(); const N = this.mesh.geometry = new THREE.BufferGeometry(); N.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); for (const k in A) N.setAttribute(k, new THREE.Float32BufferAttribute(A[k], 4)); N.setIndex(I);
    this.seats = seats; this.mesh.visible = I.length > 0; return { sectors: S.length, seats, tris: I.length / 3 };
  }
  /** Outra malha com o mesmo material, retrato, cores e humor: para os setores que o estádio liga e desliga sozinho (anéis do lado da câmera). Devolve { mesh, set, dispose }. */
  twin(S, o) { const own = this.mesh, L = this.S, n = this.seats, m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); m.frustumCulled = false; m.renderOrder = 1; m.name = 'torcida-longe-s'; m.onBeforeRender = own.onBeforeRender; this.mesh = m; try { this.build(S, o); } finally { this.mesh = own; this.S = L; this.seats = n; } return { mesh: m, set() {}, dispose() { m.geometry.dispose(); m.removeFromParent(); } }; }
  /** Cores: home e away são { primary, secondary }. A organizada veste a casa. */
  colors(home, away) { const U = this.U, h = [solid(home.primary), solid(home.secondary)], a = [solid(away.primary), solid(away.secondary)]; [h, a, h].forEach((c, i) => { U.uCA.value[i].setRGB(...c[0]); U.uCB.value[i].setRGB(...c[1]); }); }
  /** Lotação de cada grupo (0 a 1) e quantos vestem a camisa. */
  fill(g, f, club) { const v = this.U.uLay.value[g]; v.x = f; if (club !== undefined) v.y = club; }
  turned(g, k) { this.U.uLay.value[g].z = k; }
  /** Humor do grupo g (0 mandante, 1 visitante, 2 organizada), pelos nomes de crowd.js. o: { I: calor do jogo 0 a 1, x, z: de onde a notícia parte, speed: m/s, snap: já }. */
  mood(g, name, o = {}) {
    if (o.fill !== undefined) this.fill(g, o.fill);
    const q = MOODS[name] || MOODS.base, U = this.U, I = o.I ?? 0.4, sit = g === 2 && !o.snap && name !== 'rest' && name !== 'lost' ? 0 : Math.max(0, q[2] - q[3] * Math.max(0, I - 0.2)), d = this.pal.image.data, W = SLOTS * 4, a = g * 2 * W, b = a + W;
    if (!o.same) { d.copyWithin(b, a, a + W); U.uOld.value[g].copy(U.uNow.value[g]); U.uSw.value[g].set(o.snap ? -99 : this.t, o.x || 0, o.z || 0, o.speed ? 1 / o.speed : 0); }
    spread(SIT[q[0]], d, g * 2 * SLOTS); spread(UP[q[1]], d, g * 2 * SLOTS + HALF); U.uNow.value[g].set(sit, q[4], /goal|party|sing|win|entrance/.test(name) ? 1 : 0, o.snap ? 0 : q[5]); this.pal.needsUpdate = true; this.name[g] = name;
  }
  /** Mosaico: liga cada setor a um retângulo do desenho. rect(s) devolve [u0, v0, du, dv] ou null. */
  mapMosaic(rect) { const a = this.mesh.geometry.getAttribute('aMos'); if (!a) return; for (const s of this.S) { const r = rect(s) || [0, 0, 0, 0]; for (let k = 0; k < 8; k++) a.setXYZW(s.base + k, r[0], r[1], r[2], r[3]); } a.needsUpdate = true; }
  /** Folha do mosaico: w × h cartões, duas camadas (a de cima é a frente, a de baixo o verso). */
  sheet(w, h) { if (this.tex && this.tex.image.width === w && this.tex.image.height === h * 2) return this.tex; this.tex?.dispose(); const t = this.tex = new THREE.DataTexture(new Uint8Array(w * h * 2 * 4).fill(255), w, h * 2, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; this.U.uMos.value = t; return t; }
  /** Pinta a camada 0 (frente) ou 1 (verso) com get(i, j) → cor linear [r, g, b]; j = 0 é a fileira de baixo. */
  paint(layer, get) { const t = this.tex; if (!t) return; const W = t.image.width, H = t.image.height / 2, d = t.image.data; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = get(i, j), k = (((layer ? H : 0) + j) * W + i) * 4; d[k] = b8(c[0]); d[k + 1] = b8(c[1]); d[k + 2] = b8(c[2]); d[k + 3] = 255; } t.needsUpdate = true; }
  /** O verso vira a frente (depois de uma virada completa). */
  settle() { const t = this.tex; if (!t) return; const d = t.image.data, n = d.length / 2; d.copyWithin(0, n); t.needsUpdate = true; this.U.uMosK.value.y = 0; }
  update(t, beat) { this.t = this.U.uT.value = t; this.U.uBeat.value = beat; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.pal.dispose(); this.blank.dispose(); this.tex?.dispose(); this.atlas.dispose(); this.mesh.removeFromParent(); }
}

/**
 * Arquibancada de mentira no formato dos setores, para a bancada e os testes: anel retangular de lances em volta de um campo de meia medida (a, b), com recuo
 * `side` (laterais) e `end` (fundos) até a primeira fileira. tiers: [[fileiras, subida, vão de altura antes do lance]]. Cada lado é cortado em blocos de `block`
 * de largura, com corredor entre eles. sides: quais lados existem ('N' fundo, 'S' lado da câmera, 'W' gol da esquerda, 'E' gol da direita).
 */
export function bowl({ a = 52.5, b = 34, side = 6, end = 8, tiers = [[16, 0.42]], block = 14, aisle = 1.2, seat = 0.5, step = 0.8, away = 3, sides = 'NSWE', y0 = 1 } = {}) {
  const S = [], H = Math.PI / 2; let d = 0, y = y0;
  tiers.forEach(([rows, rise, lift = 0], ti) => {
    y += lift;
    for (const [sd, ry, len, off] of [['N', 0, 2 * (a + end * 0.4 + d * 0.5), b + side + d], ['S', Math.PI, 2 * (a + end * 0.4 + d * 0.5), b + side + d], ['W', H, 2 * (b + side * 0.4 + d * 0.5), a + end + d], ['E', -H, 2 * (b + side * 0.4 + d * 0.5), a + end + d]]) {
      if (!sides.includes(sd)) continue; const n = Math.max(1, Math.round(len / block)), w = len / n - aisle, c = Math.cos(ry), s = Math.sin(ry);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * len - len / 2, x = c * u - s * (off + step / 2), z = -s * u - c * (off + step / 2); S.push({ id: `${sd}${ti}-${i}`, x, y, z, ry, w, rows, step, rise, seat, away: sd === 'E' && ti === 0 && i < away, org: sd === 'W' && ti === 0 && Math.abs(i - (n - 1) / 2) < 1.1, roof: ti > 0, stand: false }); }
    }
    d += rows * step + 1.6; y += rows * rise + 1.2;
  });
  return S;
}
