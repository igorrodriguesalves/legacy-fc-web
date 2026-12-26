// Detalhes reservados aos dois níveis de perto, em Ultra. Os pontos se deslocam antes da pose.
// Nenhum osso, tempo de gesto ou referência de contato muda.
import { faceTraits } from './appearance.js';

// Três frações em um float exato (24 bits). Só usamos o quarto canal das cores pele, cabelo,
// escuro e boné (SLOT 10 a 13). Ao contrário dos canais de adereço e número, eles ficavam livres.
const pack = (a, b, c) => Math.round(a * 255) * 65536 + Math.round(b * 255) * 256 + Math.round(c * 255);
export function writeTraits(data, base, id) {
  const f = faceTraits(id);
  data[base + 3] = pack(f.jaw, f.chin, f.jawLen);
  data[base + 7] = pack(f.nose, f.noseLen, f.ear);
  data[base + 11] = pack(f.eyeSize, f.eyeGap, f.eyeTilt);
  data[base + 15] = pack(f.mouth, f.lip, f.browArch);
}

const traits = `
#ifdef RETRATO
vec3 tracos(float v){
  int b=int(v);
  return vec3(b>>16,(b>>8)&255,b&255)/255.-.5;
}
bool atleta(vec4 roupa){ return roupa.a < 1.5 || roupa.a == 3. || roupa.a == 9.; }
float volume(float x, float raio){ float t=clamp(1.-x*x/(raio*raio),0.,1.); return t*t; }
#endif
`;

export const sculpt = traits + `
#ifdef RETRATO
// A malha e a pintura partilham o mesmo referencial. Pálpebras, lábios e barba
// acompanham a expressão, inclusive quando a pose vem da gravação do replay.
void modela(int pt, vec4 st, vec4 we){
  if(!atleta(we)) return;
  float x=abs(gP.x), y=gP.y, z=gP.z, lado=sign(gP.x);
  if(pt==9){
    vec3 maxilar=tracos(look(10).a), nariz=tracos(look(11).a), olho=tracos(look(12).a);
    vec4 ex=look(33);
    float frente=smoothstep(.01,.065,z);
    float queixo=1.-smoothstep(1.535,1.59,y);
    float base=1.-smoothstep(1.56,1.63,y);
    gP.x*=1.+.25*maxilar.x*base+.19*maxilar.y*queixo;
    gP.y-=base*(.013*maxilar.z+.012*ex.x);
    if(frente>0.){
      float ponta=volume(y-1.62,.029)*volume(x,.035)*frente;
      gP.x+=lado*.007*nariz.x*ponta;
      gP.z+=.010*nariz.x*ponta+.004*frente*queixo;
      gP.y-=.010*nariz.y*ponta;
      float malar=volume(y-1.632,.035)*volume(x-.049,.03)*frente;
      gP.z+=.003*malar*(1.+max(0.,ex.y));
      gP.y+=.003*malar*ex.y;
      float palpebra=volume(y-1.66,.027)*volume(x-.034,.036)*frente;
      gP.x+=lado*.0045*olho.y*palpebra;
      gP.z+=.0035*palpebra;
      gP.y-=.003*ex.z*volume(y-1.685,.013)*frente;
      gP.z-=.006*ex.x*volume(y-1.584,.013)*volume(x,.03);
    }
  } else if(pt==13){
    float orelha=tracos(look(11).a).z;
    gP.y+=(y-1.646)*.22*orelha;
    gP.x-=lado*(.005-.003*orelha);
    gP.z+=.007;
  } else if(pt==11){
    int corte=int(st.x+.5);
    // As entradas e a coroa são uma pintura rente à pele. Evita cortar o crânio com a borda da malha.
    if(corte==12) gOn=false;
    if(corte==3 || corte==15){
      // O topete cai para um lado. A franja acompanha a testa.
      float mecha=smoothstep(1.738,1.823,y)*smoothstep(-.052,.075,z);
      gP.x+=.013*mecha;
      gP.y-=.39*max(0.,y-1.821)+.009*mecha*smoothstep(-.075,.05,gP.x);
      gP.z+=.007*mecha;
    } else if(corte==4 || corte==10){
      // A borda dos cachos quebra a silhueta sem fios soltos nem outra malha.
      float cacho=sin(gP.x*238.+z*134.)*sin(y*196.+z*117.);
      gP+=gN*(.0045*cacho*smoothstep(.03,.35,aX.w));
    }
  } else if(pt==10){
    gP.x*=1.+.09*volume(y-1.53,.062);
    gP.z+=.005*volume(y-1.51,.026)*volume(x,.024)*step(.0,z);
  } else if(pt==1){
    // Peitoral sob o pano, trapézio até a gola, cintura e costas.
    float peito=volume(y-1.325,.125), ombro=volume(y-1.405,.086)*smoothstep(.09,.15,x);
    gP.x*=1.+.046*peito+.077*ombro-.021*volume(y-1.11,.095);
    gP.y+=.015*ombro;
    gP.z+=sign(z)*peito*volume(x-.076,.09)*(z>0.?.011:.006);
  } else if(pt==2){
    float deltoide=volume(y-1.355,.107);
    gP.x+=lado*(x-.195)*(.11*deltoide-.055*(1.-smoothstep(1.22,1.29,y)));
    gP.y+=.011*deltoide;
    gP.z*=1.+.115*deltoide;
  } else if(pt==3){
    // O bíceps ganha volume quando o antebraço dobra. Sem alterar o cotovelo nem a mão.
    float a=volume(y-1.219,.079), b=volume(y-1.052,.102);
    float flexao=0.;
    if(a>0.){
      int u=lado>0.?5:8;
      flexao=1.-clamp(dot(normalize(boneM(u)[1].xyz),normalize(boneM(u+1)[1].xyz)),0.,1.);
    }
    float forca=1.-.6*we.x;
    gP.x+=lado*(x-.195)*forca*(.19*a+.105*b);
    gP.z+=z*forca*(a*(.11+step(0.,z)*(.08+.16*flexao))+.105*b);
  } else if(pt==6 && we.y<.5){
    float coxa=volume(y-.601,.128), gemeos=volume(y-.335,.13);
    float perna=x-.10;
    gP.x+=lado*perna*(.177*coxa+.135*gemeos);
    gP.z+=z*(.14*coxa+.105*gemeos*(1.-step(0.,z)));
    gP.z+=.004*volume(y-.54,.051)*volume(perna+.027,.037)*step(0.,z);
  } else if(pt==5 && we.y<.5){
    // Barra mais esportiva e folga para mostrar a coxa na arrancada.
    float bainha=1.-smoothstep(.63,.83,y);
    gP.y+=.048*bainha;
    gP.z*=1.-.065*bainha;
    gP.x-=lado*(x-.106)*.08*bainha;
  }
}
#endif
`;

export const portrait = traits + `
#ifdef RETRATO
// O sinal de foco ou de esforço vem da pose, sem outro relógio para a expressão.
void olhar(vec3 p, vec3 peleBase, vec3 pelo, vec4 ex, float seed){
  vec3 olho=tracos(L4(12).a);
  float lado=sign(p.x), x=abs(p.x);
  float t=(x-.0345)/(.0158+.004*olho.x);
  float fase=fract(uTime*.27+hs(vec3(seed*97.,3.,8.)));
  float pisca=max(ex.a,1.-smoothstep(.003,.022,abs(fase-.022)));
  float y=p.y-1.6615-t*.002*olho.z;
  float aberto=1.-pisca, altura=(.0077+.002*olho.x)*aberto*(1.-.28*max(0.,ex.z));
  float arco=max(0.,1.-t*t), sup=altura*arco*(1.+.15*t), inf=-.61*altura*arco;
  float canto=dn((abs(t)-1.)*.016), linha=ln(y-sup,.0012)*canto;
  float dentro=dn(max(y-sup,inf-y))*canto*smoothstep(0.,.002,altura);
  float orbita=volume(x-.032,.032)*volume(y-.005,.022);
  K*=1.-.24*orbita-.18*ln(y-sup-.004*aberto,.0008)*canto;
  vec2 alvo=vec2((hs(vec3(floor(uTime*.6+seed*9.),seed,1.))-.5)*.004*lado,.001);
  vec2 d=vec2(x-.0345,y)-alvo;
  float r=length(d);
  vec3 iris=seed>.9&&lum(peleBase)>.19 ? vec3(.13,.20,.12) : vec3(.115,.048,.016)*(1.+seed);
  iris*=1.-.6*smoothstep(.004,.0069,r);
  iris=mix(iris,vec3(.004,.002,.002),dn(r-.0035));
  vec3 globo=mix(vec3(.63,.61,.56),iris,dn(r-.0069))*(1.-.43*smoothstep(-.002,.005,y)-.12*t*t);
  globo=mix(globo,vec3(1.),dn(length(d-vec2(.0023*lado,.0018))-.0015));
  K=mix(K,globo,dentro);
  K=mix(K,pelo*.4,linha*.91);
  K*=1.-.27*ln(y-inf,.0008)*canto;
  Rg=mix(Rg,.41,dentro);
  Hb+=.0011*orbita*arco;
  // A sobrancelha engrossa no início e some aos poucos na têmpora.
  float u=clamp((x-.012)/.05,0.,1.);
  float arqueada=.005+.004*tracos(L4(13).a).z;
  float eixo=1.682+arqueada*sin(u*3.14)-.007*ex.z*(1.-u)-.005*u*u;
  float fios=vn(vec3((x+p.y*(u-.45))*510.,p.y*150.,seed*20.));
  float raio=(.0041+.0018*fract(seed*3.7))*(1.-u*u);
  float sobrancelha=smoothstep(.011,.018,x)*dn(abs(p.y-eixo)-raio*(.68+.66*fios))*(1.-smoothstep(.055,.065,x));
  K=mix(K,pelo*(.5+fios),sobrancelha*(.74+.24*fios));
  K*=1.-.10*max(0.,ex.z)*ln(x-.007,.0014)*volume(p.y-1.685,.014);
}
void expressao(vec3 p, vec3 base, vec3 pelo, vec4 ex, float seed, int barba){
  float x=abs(p.x);
  if(p.z>.03 && p.y>1.63 && p.y<1.71) olhar(p,base,pelo,ex,seed);
  if(p.y>1.655 || p.z<-.02) return;
  vec3 tr=tracos(L4(13).a);
  float sorriso=ex.y, abre=clamp(ex.x,0.,1.);
  float largura=.0245+.006*tr.x+.005*sorriso-.001*abre;
  float t=x/largura, curva=max(0.,1.-t*t);
  float meio=1.5875+.006*sorriso*min(1.,t*t)+.002*abre;
  float sup=meio+(.001+.003*abre)*curva, inf=meio-(.0009+.018*abre)*curva;
  float lip=.006+.003*tr.y, alto=sup+lip*curva*(.77+.28*volume(x-.007,.007)), baixo=inf-lip*curva;
  float lab=dn(max(max(baixo-p.y,p.y-alto),x-largura));
  if(p.z>.03){
    float nariz=volume(p.y-1.614,.008)*volume(x,.021);
    float ponte=volume(x,.010)*volume(p.y-1.64,.016);
    float asa=volume(x-.014,.009)*volume(p.y-1.622,.012);
    K*=1.+.16*ponte-.12*asa;
    Hb+=.0019*asa+.0014*ponte;
    K*=1.-.27*nariz-.46*dn(length(vec2(x-.008,(p.y-1.613)*1.55))-.0035);
    float sulco=x-.0165-(1.619-p.y)*.51;
    K*=1.-(.085+.14*max(0.,sorriso))*volume(sulco,.006)*volume(p.y-1.601,.023);
    K*=1.-.11*volume(p.y-baixo+.004,.006)*curva;
    vec3 labios=base*mix(vec3(.69,.39,.37),vec3(1.02,.68,.63),1.-smoothstep(inf-.002,sup+.002,p.y));
    K=mix(K,labios,lab*.79);
    float boca=dn(max(max(inf-p.y,p.y-sup),x-largura));
    float dentes=smoothstep(.24,.50,abre)*dn(sup-.0055*curva-p.y);
    vec3 cor=mix(vec3(.054,.007,.007),vec3(.32,.066,.065),abre*volume(p.y-inf,.007)*curva);
    float divisao=ln(mod(p.x+.004,.008)-.004,.0005);
    cor=mix(cor,vec3(.81,.79,.71)*(.95-.26*t*t-.23*divisao),dentes);
    K=mix(K,cor,boca);
    Rg=mix(Rg,.49,lab);
  }
  if(barba==0) return;
  float th=atan(x,p.z), grao=vn(p*vec3(470.,190.,370.));
  float topo=1.591+.063*smoothstep(.52,1.38,th);
  float corpo=(1.-smoothstep(topo-.007,topo+.005,p.y+(grao-.5)*.009))*(1.-smoothstep(1.44,1.76,th));
  float bigode=volume(x,.035)*volume(p.y-1.603+x*x*7.,.009);
  bigode=smoothstep(.06,.39,bigode)*(.68+.32*smoothstep(0.,.005,x));
  float cav=volume(x,.047)*volume(p.y-1.567,.037);
  float faixa=1.-smoothstep(1.541,1.552,p.y-.10*smoothstep(.49,1.35,th));
  float m=barba==1?.42*max(corpo,bigode):barba==2?max(corpo,bigode):barba==3?max(bigode,smoothstep(.08,.3,cav)):
          barba==4?bigode:barba==5?corpo*faixa:corpo*smoothstep(.96,1.19,th)*smoothstep(1.582,1.601,p.y);
  float livre=smoothstep(.0002,.006,max(max(p.y-alto,baixo-p.y),x-largura));
  m*=livre*smoothstep(-.018,.007,p.z);
  K=mix(K,pelo*(.6+.8*grao),m*(.67+.32*grao));
  Rg=mix(Rg,.81,m);
  Hb+=.00045*m*grao*(1.-smoothstep(.001,.004,px));
}
void acabamento(int pt){
  vec3 p=vB; vec4 roupa=L4(29);
  if(!atleta(roupa)) return;
  float x=abs(p.x), y=p.y, z=p.z;
  float detalhe=1.-smoothstep(.002,.009,px);
  if(pt==11 && Fio>.5){
    int corte=int(L4(28).x+.5);
    float forma=(corte==4 || corte==10 || corte==14) ? 1. : 0.;
    float ondas=sin(p.y*196.+p.z*54.+p.x*27.);
    float u=(p.x+.34*z)*(corte==11 ? 1.6 : 1.)+.003*ondas;
    float fio=sin(u*1230.+.68*ondas)*sin(u*370.+z*81.);
    float cacho=sin(p.x*264.+ondas)*sin(y*288.+z*263.);
    float f=mix(fio,cacho,forma)*(1.-smoothstep(.001,.0035,px));
    K=K*(1.+.20*f)+vec3(.008,.007,.006)*(1.+f);
    Hb=Hb*.35+.00034*f;
    return;
  }
  if(pt==9 || pt==10 || pt==13){
    // Suor na testa, têmporas e bochechas. Não molha a parte branca dos olhos.
    float suor=max(L4(32).x*.77,L4(32).z);
    float area=smoothstep(1.686,1.711,y)+volume(y-1.633,.021)*smoothstep(.025,.05,x);
    Rg=mix(Rg,.34,Pele*area*suor);
    K*=1.-.15*volume(y-1.728,.047)*step(0.,z)*Pele;
    if(pt==13) K*=1.-.31*volume(y-1.648,.022)*volume(z,.016);
    return;
  }
  if(pt==1 || pt==2 || pt==5){
    // Malha de jogo. Vincos mais leves no peito e caimento nas costelas.
    vec3 borda=L3(1);
    float trama=sin((x+z)*610.)*sin(y*720.)*(1.-smoothstep(.0009,.0036,px));
    Hb*=pt==1 ? .46 : .65;
    K*=1.+.065*trama;
    if(pt==1 && ((int(L4(20).a+.5)>>4)&1)==0){
      float cava=x-.075-.75*(1.47-y);
      float ombro=smoothstep(1.25,1.29,y);
      float vivo=ln(cava,.0032)*ombro;
      // O nome, até de quem usa o sobrenome composto, fica acima das costuras.
      if(z<0.) vivo*=smoothstep(.117,.141,x);
      K*=1.-.16*ombro*smoothstep(.002,.019,cava);
      K=mix(K,borda,vivo*.83);
      K*=1.-.23*ln(cava+.006,.0011)*ombro;
      float v=mod(y+.52*x,.051);
      float faixa=ln(v-.023,.005)*(1.-smoothstep(1.28,1.33,y));
      K*=1.+.083*faixa;
      float dobra=y-1.227-.5*x;
      Hb+=.0018*volume(dobra,.021)*smoothstep(.057,.14,x)*detalhe;
      K*=1.-.13*volume(y-1.244,.026)*volume(x-.078,.096)*step(0.,z);
      K*=1.-.17*volume(y-1.445,.027)*volume(x,.12);
    } else if(pt==2 && roupa.x<.5){
      K=mix(K,borda,ln(y-1.250,.0032)*step(vX.w,.5)*.88);
      K*=1.-.22*ln(y-1.222,.0012);
    } else if(pt==5 && roupa.y<.5){
      K=mix(K,borda,ln(y-.616,.0045)*step(vX.w,.5)*.78);
      K*=1.-.2*ln(y-.626,.0015);
    }
    return;
  }
  if(pt==3 && roupa.x<.5 && !tem(8)){
    float tendao=volume(x-.208-.24*(y-1.),.023)*volume(y-1.03,.112);
    Hb+=.0035*tendao*detalhe;
    K*=1.-.19*volume(y-1.199,.031);
  }
  if(pt==6 && roupa.y<.5){
    float local=x-.1;
    K*=1.-.24*volume(y-.626,.046);
    Hb+=.0034*volume(y-.534,.061)*volume(local+.031,.025)*step(0.,z)*detalhe;
    if(Pele<.5){
      float nervura=sin(atan(local,z)*38.)*(1.-smoothstep(.002,.0055,px));
      K*=1.+.12*nervura;
      K*=1.-.19*ln(y-.401,.002);
    }
  }
}
#endif
`;
