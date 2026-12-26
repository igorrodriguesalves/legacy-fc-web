// O acabamento dos prédios vistos de perto: um material só para tudo (reboco, tijolo, telha, madeira, vidro, metal, impresso…), para o detalhe não custar chamada de desenho.
// Cada vértice diz de que é feito (KIND); o desenho da superfície é conta no shader, e some antes de ficar menor que um pixel: não cintila.
import * as THREE from './three.js';

/** De que é feita a superfície. As medidas do desenho (tijolo, telha, tábua) estão em unidades da cena: 1 ≈ 1 metro. */
export const KIND = {
  TINTA: 0, REBOCO: 1, TIJOLO: 2, TELHA: 3, ONDA: 4, TABUA: 5, RIPA: 6, AZULEJO: 7, CONCRETO: 8, BRITA: 9, BORRACHA: 10, PORCELANA: 11, BLOQUETE: 12, FOLHA: 13, PANO: 14, ACM: 15,
  VIDRO: 16, CORTINA: 17, PERSIANA: 18, ACESO: 19, LUZ: 20, IMPRESSO: 21, CROMO: 22, ESPELHO: 23, AGUA: 24, TACO: 25, BLOCO: 26, GRAMA: 27, SOLAR: 28, TERRA: 29, CARPETE: 30, LONA: 31,
};
/** Superfícies planas em que janela e porta abrem vão de verdade. */
export const WALLS = new Set([KIND.REBOCO, KIND.TIJOLO, KIND.BLOCO, KIND.AZULEJO, KIND.CONCRETO, KIND.ACM, KIND.TABUA, KIND.RIPA]);

const PARS = `
varying vec4 vC; varying vec2 vG; varying vec3 vWp; varying vec3 vWn;
uniform sampler2D uArt; uniform float uTime; uniform float uGlow;
float gh(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x*1.7); }
float gn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
float vis(float px, float s){ return 1.-smoothstep(s*.28, s*.75, px); }                         // 1 de perto; 0 quando o desenho de tamanho s já não cabe no pixel
float seam(float f, float s, float w, float px){ return 1.-smoothstep(w, w+max(px,.004), min(f,1.-f)*s); } // junta de largura w num módulo de tamanho s
`;
const BODY = `
float K = floor(vC.w*64.+.5), gloss = 0., raw = 0.; vec3 c = vC.rgb*2.; vec2 g = vG, bump = vec2(0.), du = dFdx(vC.rg)*2., dv = dFdy(vC.rg)*2.; float px = max(fwidth(g.x), fwidth(g.y)), up = abs(vWn.y);
if (K < .5) { c *= 1. + (gn(g*1.7)-.5)*.05 + (gn(g*31.)-.5)*.05*vis(px,.05); gloss = .10; }
else if (K < 1.5) {
  float v = vis(px,.05), h = gn(g*21.); bump = vec2(gn(g*21.+vec2(.7,0.))-h, gn(g*21.+vec2(0.,.7))-h)*.26*v;
  float k = 1. + (gn(g*.55)-.5)*.10 + (gn(g*3.1)-.5)*.07 + (h-.5)*.08*v; if (up < .6) k -= smoothstep(.60,.95,gn(vec2(g.x*4.6, g.y*.32+3.)))*.10; c *= k;
} else if (K < 2.5) {
  vec2 s = vec2(.36,.128), q = g/s; q.x += mod(floor(q.y),2.)*.5; vec2 id = floor(q), f = fract(q); float v = vis(px,.13), m = max(seam(f.x,s.x,.007,px), seam(f.y,s.y,.007,px));
  bump = vec2(smoothstep(.10,0.,f.x)-smoothstep(.90,1.,f.x), smoothstep(.22,0.,f.y)-smoothstep(.78,1.,f.y))*-.5*v; vec3 b = c*(.80+.40*gh(id))*(1.+(gn(g*24.)-.5)*.22*vis(px,.05)); c = mix(b, vec3(.52,.46,.39)*(.9+.2*gn(g*9.)), m*mix(.22,.92,v));
} else if (K < 3.5) {
  vec2 s = vec2(.31,.40), q = g/s; vec2 id = floor(q), f = fract(q); float a = f.x*2.-1., v = vis(px,.24), y = f.y;
  bump = vec2(-a*1.05, .25)*v; float k = (.80+.38*gh(id+.5))*(1.+(gn(g*11.)-.5)*.16); k *= mix(1., mix(.40,1.,smoothstep(1.,.70,abs(a))), v*.85); k *= mix(1., mix(1.,.46,smoothstep(.74,1.,y)), v); k *= 1.+.20*v*(1.-smoothstep(.02,.10,y));
  c *= mix(.93, k, .35+.65*v); c = mix(c, c*vec3(.72,.74,.66), smoothstep(.66,.92,gn(g*.8+7.))*.5);                         // limo nas telhas velhas
} else if (K < 4.5) {
  float w = .24, a = g.x/w*6.2832, v = vis(px,.16); bump = vec2(-cos(a)*.62*v, 0.); vec2 f = vec2(fract(g.x/1.1), fract(g.y/1.7)); float k = 1.+(gn(g*vec2(1.2,.5))-.5)*.16+(gn(g*13.)-.5)*.08; k *= 1.-.30*v*(1.-smoothstep(.0,.05,f.y)); k *= 1.+.10*v*sin(a);
  vec2 sc = vec2(fract(g.x/(w*2.))-.375, f.y*1.7-.12); float d = length(sc*vec2(w*2.,1.)); k *= 1.-.55*(1.-smoothstep(.02,.02+max(px,.006),d))*vis(px,.05); c *= k; c = mix(c, c*vec3(1.25,.86,.62), smoothstep(.62,.95,gn(vec2(g.x*2.3,g.y*.5+f.y)))*.35); gloss = .12;
} else if (K < 6.5) {
  vec2 q = K < 5.5 ? g : g.yx; float w = .17, i = floor(q.x/w), f = fract(q.x/w), l = q.y + gh(vec2(i,3.))*2.1, j = floor(l/2.3), e = fract(l/2.3), v = vis(px,.12); float r = gh(vec2(i,j));
  float gr = gn(vec2(q.x*46., l*2.6+r*40.)); c *= (.82+.32*r)*(1.+(gr-.5)*.34*vis(px,.04)+(gn(vec2(q.x*9.,l*.9+r*9.))-.5)*.18); c *= 1.-.62*max(seam(f,w,.006,px), seam(e,2.3,.004,px))*v; bump.x = (smoothstep(.1,0.,f)-smoothstep(.9,1.,f))*-.4*v; if (K > 5.5) bump = bump.yx; gloss = .08;
} else if (K < 7.5) {
  vec2 s = vec2(.20), f = fract(g/s), id = floor(g/s); float v = vis(px,.12), m = max(seam(f.x,s.x,.006,px), seam(f.y,s.y,.006,px)); c *= .95+.10*gh(id); bump = vec2(smoothstep(.12,0.,f.x)-smoothstep(.88,1.,f.x), smoothstep(.12,0.,f.y)-smoothstep(.88,1.,f.y))*-.35*v; c = mix(c, c*.66+.06, m*mix(.25,.85,v)); gloss = .55;
} else if (K < 8.5) {
  vec2 s = up < .6 ? vec2(1.6,.9) : vec2(1.8), f = fract(g/s), id = floor(g/s); float v = vis(px,.3), m = max(seam(f.x,s.x,.008,px), seam(f.y,s.y,.008,px)); c *= 1.+(gn(g*.9)-.5)*.16+(gn(g*5.)-.5)*.09+(gn(g*28.)-.5)*.10*vis(px,.05)+(gh(id)-.5)*.05; c *= 1.-.34*m*v;
  if (up < .6) { vec2 h = abs(f-.5)*s-s*.5+vec2(.25,.22); float d = length(h); c *= 1.-.45*(1.-smoothstep(.022,.022+max(px,.006),d))*vis(px,.06); }
} else if (K < 9.5) { float a = gn(g*13.), b = gn(g*37.+3.); float h = gh(floor(g*16.)); c *= 1.+(gn(g*.5)-.5)*.14+((a-.5)*.26+(b-.5)*.34+(h-.5)*.16)*vis(px,.09); bump = vec2(a-.5,b-.5)*.7*vis(px,.09); }
else if (K < 10.5) { vec2 q = g*17., i = floor(q); float h = gh(i), v = vis(px,.05), d = length(fract(q)-.5-(vec2(gh(i+7.),gh(i+9.))-.5)*.5); float s = step(.80,h)*(1.-smoothstep(.16,.16+px*17.,d))*v; c = mix(c*(1.+(gn(g*2.)-.5)*.10), h > .93 ? vec3(.30,.52,.60) : vec3(.42,.44,.46), s*.45); vec2 f = fract(g); c *= 1.-.45*max(seam(f.x,1.,.005,px),seam(f.y,1.,.005,px))*vis(px,.15); gloss = .10; }
else if (K < 11.5) { vec2 s = vec2(.62), f = fract(g/s), id = floor(g/s); float v = vis(px,.2), m = max(seam(f.x,s.x,.005,px),seam(f.y,s.y,.005,px)); c *= .965+.07*gh(id)+(gn(g*3.3+id*3.)-.5)*.05; c *= 1.-.26*m*mix(.4,1.,v); gloss = .40; }
else if (K < 12.5) { vec2 s = vec2(.44,.22), q = g/s; q.x += mod(floor(q.y),2.)*.5; vec2 id = floor(q), f = fract(q); float v = vis(px,.17), m = max(seam(f.x,s.x,.008,px),seam(f.y,s.y,.008,px)); bump = vec2(smoothstep(.09,0.,f.x)-smoothstep(.91,1.,f.x), smoothstep(.18,0.,f.y)-smoothstep(.82,1.,f.y))*-.5*v; c *= 1.+(gh(id)-.5)*.15*mix(.5,1.,v)+(gn(g*.6)-.5)*.12+(gn(g*26.)-.5)*.10*vis(px,.05); c = mix(c, c*vec3(.60,.60,.52), m*mix(.18,.75,v)); }
else if (K < 13.5) { float a = gn(g*8.), b = gn(g*19.+5.), v = vis(px,.12); c *= .92+(a-.5)*.45+(b-.5)*.55*v; bump = vec2(a-.5,b-.5)*1.5*v; c = mix(c, c*vec3(1.35,1.18,.7), smoothstep(.68,.95,b)*.5*v); }
else if (K < 14.5) { float v = vis(px,.02); c *= 1.+(gn(g*2.1)-.5)*.10+(sin(g.x*210.)*sin(g.y*210.))*.05*v; bump = vec2(gn(g*3.1)-.5, gn(g*2.3+4.)-.5)*.30; }
else if (K < 15.5) { c *= 1.+(gn(g*.7)-.5)*.05; vec2 f = vec2(fract(g.x/1.9),fract(g.y/1.25)); if (up < .6) c *= 1.-.42*max(seam(f.x,1.9,.006,px),0.)*vis(px,.2); gloss = .38; }
else if (K < 19.5) {
  if (K > 16.5 && K < 17.5) { float a = sin(g.x*34.+sin(g.x*9.)*1.6); c *= .86+.16*a*vis(px,.09); } else if (K > 17.5 && K < 18.5) { float f = fract(g.y/.085); c *= mix(.86, .62+.42*smoothstep(0.,.35,f)*(1.-smoothstep(.8,1.,f)), vis(px,.06)); }
  float s = g.x*.8+g.y*.62+dot(cameraPosition.xz,vec2(.035,-.02)), st = fract(s/3.7), k = smoothstep(.10,.14,st)*(1.-smoothstep(.27,.31,st))+.6*smoothstep(.36,.375,st)*(1.-smoothstep(.41,.425,st)); gloss = .9; raw = K > 18.5 ? .86 : 0.; c = mix(c, vec3(.78,.90,.94), k*(K > 18.5 ? .10 : .17)); c = mix(c, vec3(.62,.78,.82), (gn(g*.45+2.)-.4)*.22);
  if (uGlow > .003 && K < 18.5) { vec3 q = floor(vWp*vec3(.31,.4,.31)+.5); float h = fract(sin(dot(q, vec3(12.9898,78.233,37.719)))*43758.5453); if (h > .4) { raw = max(raw, uGlow*.9); c = mix(c, vec3(1.,.76,.4)*(.55+.5*fract(h*7.3)), uGlow); } }      // noite: janela acesa por cômodo (sky.js)
} else if (K < 20.5) raw = 1.;
else if (K < 21.5) { c = textureGrad(uArt, vC.rg*2., du, dv).rgb*vC.b*2.; c *= 1.+(gn(g*19.)-.5)*.04; gloss = .10; }
else if (K < 22.5) gloss = 1.;
else if (K < 23.5) { float s = fract((g.x*.8+g.y*.55)/2.3), k = smoothstep(.1,.16,s)*(1.-smoothstep(.3,.36,s))+.6*smoothstep(.44,.46,s)*(1.-smoothstep(.5,.52,s)); c = mix(c, vec3(.92,.97,1.), k*.34); gloss = .9; raw = .25; }
else if (K < 24.5) { vec2 q = g*1.6; float t = uTime*.55, a = gn(q*1.9+vec2(t,t*.6)), b = gn(q*2.3-vec2(t*.7,t)+5.); float k = 1.-abs(a-b)*2.; c *= .90+.16*a; c += vec3(.55,.75,.75)*pow(max(k,0.),9.)*.20*vis(px,.35); bump = vec2(a-.5,b-.5)*.35; gloss = 1.; }
else if (K < 25.5) { float w = .19, i = floor(g.y/w), f = fract(g.y/w), l = g.x+gh(vec2(i,5.))*1.7, j = floor(l/1.45), e = fract(l/1.45), r = gh(vec2(i,j)), v = vis(px,.11); c *= (.87+.24*r)*(1.+(gn(vec2(l*2.2+r*30.,g.y*52.))-.5)*.24*vis(px,.04)+(gn(vec2(l*.9,g.y*7.+r*9.))-.5)*.12); c *= 1.-.42*max(seam(f,w,.004,px),seam(e,1.45,.004,px))*v; gloss = .34; }
else if (K < 26.5) { vec2 s = vec2(.42,.21), q = g/s; q.x += mod(floor(q.y),2.)*.5; vec2 id = floor(q), f = fract(q); float v = vis(px,.16), m = max(seam(f.x,s.x,.007,px),seam(f.y,s.y,.007,px)); bump = vec2(smoothstep(.09,0.,f.x)-smoothstep(.91,1.,f.x), smoothstep(.16,0.,f.y)-smoothstep(.84,1.,f.y))*-.42*v; c *= 1.+(gh(id)-.5)*.07+(gn(g*.7)-.5)*.10+(gn(g*30.)-.5)*.11*vis(px,.05); c *= 1.-.26*m*v; if (up < .6) c *= 1.-smoothstep(.60,.95,gn(vec2(g.x*4.6, g.y*.32+3.)))*.10; }
else if (K < 27.5) { c *= 1.+(gn(g*.55)-.5)*.10+(gn(g*3.1)-.5)*.07*vis(px,.3)+(gn(vec2(g.x*7.+g.y*2.,g.y*22.))-.5)*.5*vis(px,.09)+(gn(g*.8+4.)-.5)*.14; }
else if (K < 28.5) { vec2 s = vec2(.235,.19), f = fract(g/s); float m = max(seam(f.x,s.x,.007,px),seam(f.y,s.y,.007,px)), v = vis(px,.12); c = mix(c*(.92+.16*gh(floor(g/s))), vec3(.62,.72,.80), m*mix(.18,.62,v)); gloss = 1.; }
else if (K < 29.5) { float a = gn(g*3.4), b = gn(g*15.); if (up > .9) { float m = gn(g*.42+11.)+(gn(g*2.7)-.5)*.35+(gn(g*11.)-.5)*.14; c *= 1.-.17*smoothstep(.46,.62,m); c = mix(c, vec3(.36,.37,.14), .34*smoothstep(.70,.86,gn(g*.36+31.)+(gn(g*3.3)-.5)*.3+(b-.5)*.18)); } c *= 1.+(gn(g*.6)-.5)*.20+(a-.5)*.14+(b-.5)*.26*vis(px,.09); bump = vec2(b-.5,a-.5)*.7*vis(px,.09); float h = gh(floor(g*6.)); c = mix(c, vec3(.62,.55,.45), step(.955,h)*(1.-smoothstep(.12,.2,length(fract(g*6.)-.5)))*vis(px,.05)*.8); }
else if (K < 30.5) { c *= 1.+(gn(g*2.)-.5)*.10+(gn(g*44.)-.5)*.30*vis(px,.035); }
else { float f = fract(g.x*4.), v = vis(px,.12); c *= 1.+(gn(g*1.3)-.5)*.14; c *= 1.-.10*v*(1.-smoothstep(0.,.12,f)); bump = vec2(gn(g*2.1)-.5, gn(g*1.7+4.)-.5)*.5; }
if (up < .6 && K < 15.5) c *= mix(.74, 1., smoothstep(-.05, .6, vWp.y + (gn(vec2(g.x*2.6,1.))-.5)*.22));   // respingo e umidade no pé da parede
diffuseColor.rgb *= c;`;
const BUMP = `
{ vec3 n = normalize(vWn), T = up > .98 ? vec3(1.,0.,0.) : normalize(vec3(n.z,0.,-n.x)), B = cross(n,T); normal = normalize(normal + mat3(viewMatrix)*(T*bump.x + B*bump.y)); }`;
const SHINE = `
vec3 Vn = normalize(vViewPosition); float fr = pow(1.-saturate(dot(normal,Vn)),3.);
#if NUM_DIR_LIGHTS > 0
{ vec3 Hn = normalize(directionalLights[0].direction+Vn); float s = saturate(dot(normal,Hn)); outgoingLight += vec3(1.,.93,.80)*(pow(s,46.)*gloss*.55+pow(s,9.)*gloss*.07)*step(.001,dot(normal,directionalLights[0].direction)); }
#endif
if (K > 21.5 && K < 22.5) { vec3 R = reflect(-normalize(cameraPosition-vWp), normalize(vWn)); float e = R.y*.5+.5; vec3 env = mix(vec3(.16,.17,.18), vec3(.96,.97,.95), smoothstep(.30,.62,e)); env = mix(env, vec3(.50,.68,.84), smoothstep(.72,1.,e)); outgoingLight = mix(outgoingLight, env*(diffuseColor.rgb*.75+.22), .62); }
else outgoingLight += vec3(.55,.66,.72)*fr*gloss*.35;
outgoingLight = mix(outgoingLight, diffuseColor.rgb, raw);`;
const facing = 'if (dot(transformedNormal, mvPosition.xyz) > 0.0) transformedNormal = -transformedNormal;\n#include <shadowmap_vertex>';   // como em geo.js: face vista por trás empurra a sombra para o lado certo

const made = new WeakMap(), blank = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
/** Materiais do detalhe para um conjunto de makeMaterials(): { near, room, soft, art }. Um só por cena, criado na primeira obra. `art`: uniforme com a folha de impressos (buildings-near-art.js). */
export function fineMats(mats) {
  let M = made.get(mats.time); if (M) return M; const art = { value: blank() };
  const make = (tone) => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.color.setScalar(tone); m.onBeforeCompile = (s) => {
      s.uniforms.uArt = art; s.uniforms.uTime = mats.time; s.uniforms.uGlow = mats.sky?.glow || { value: 0 };
      s.vertexShader = 'attribute vec4 aC; varying vec4 vC; varying vec2 vG; varying vec3 vWp; varying vec3 vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 n = normalize(normal), T = abs(n.y) > .98 ? vec3(1.,0.,0.) : normalize(vec3(n.z,0.,-n.x)); vC = aC; vG = vec2(dot(position,T), dot(position,cross(n,T))); vWn = n; vWp = (modelMatrix*vec4(position,1.)).xyz; }`).replace('#include <shadowmap_vertex>', facing);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <color_fragment>', BODY).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP).replace('#include <opaque_fragment>', SHINE + '\n#include <opaque_fragment>');
    }; m.customProgramCacheKey = () => 'predio-perto'; return m;
  };
  // Sombra de contato: malha à parte, só preto com transparência no vértice.
  const soft = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; void main(){ float a = abs(vA); a = a*a*(3.-2.*a); gl_FragColor = vA < 0. ? vec4(1.,.86,.58,a*.5) : vec4(.05,.08,.07,a*.62); }' });   // alfa negativo: clarão de lâmpada em vez de sombra
  M = { near: make(1), room: make(1.1), soft, art, blank: art.value }; made.set(mats.time, M);
  const old = mats.dispose; if (old) mats.dispose = () => { old(); M.near.dispose(); M.room.dispose(); soft.dispose(); M.blank.dispose(); M.sheet?.dispose(); made.delete(mats.time); }; return M;
}
