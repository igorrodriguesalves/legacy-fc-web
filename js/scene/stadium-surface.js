// Acabamento do campo em Ultra. Os dois enquadramentos usam coordenadas em metros,
// a mesma textura com mipmaps e a mesma direção de corte. Não há malha adicional.
import { REAL } from './scale.js';
import { lampUniform, stripeCount } from './stadium-optics.js';
import { quality, onQuality } from './quality.js';

const GRAIN = `
uniform sampler2D uFieldGrain;
uniform float uFieldLevel, uFieldWet, uFieldNight, uBanks;
uniform float uCloudCover, uDrift, uClock, uPass;
uniform vec3 uLamp;
vec3 finishField(vec3 c, vec2 p, out float sheen) {
  vec2 a = abs(p);
  vec4 grain = texture2D(uFieldGrain, mat2(.72,.48,-.48,.72)*p*.12);
  vec4 zone = texture2D(uFieldGrain, mat2(.94,-.34,.34,.94)*p*.018+.5);
  vec4 tips = texture2D(uFieldGrain, vec2(.17,.47)*p);
  float club = smoothstep(1.,5.,uFieldLevel);
  float green = smoothstep(.012,.072,c.g-c.r);
  float lime = smoothstep(.43,.74,min(c.r,c.b));
  // Sobreposição das rodas do rolo, suavizada pelo tamanho do pixel no chão.
  float pass = (p.x+${REAL.a})*uPass;
  float aa = max(.002,fwidth(pass));
  float side = abs(fract(pass)-.5);
  float wheel = (1.-smoothstep(.009,.025+aa,abs(side-.425)))*(.024/(.024+aa));
  float cut = smoothstep(.03,.94,fract(pass));
  float fiber = (grain.g-.5)*.19 + (zone.g-.5)*.16 + (tips.b-.5)*.38 + (grain.r-.5)*.76;
  float fleck = tips.r-.5;
  #ifdef FIELD_NEAR
    // Segunda camada de lâminas na direção do corte. Uma frequência diferente
    // da primeira quebra a repetição e o mipmap dissolve o detalhe à distância.
    vec2 root = mat2(.85,.22,-.22,.85)*p*1.34;
    vec4 fine = texture2D(uFieldGrain, root);
    fleck += (fine.r-.5)*1.2;
    fiber += (fine.g-.5)*.26;
  #endif
  float dry = smoothstep(.51,.88,zone.a*.6 + grain.a*.4);
  float abrasion = (.19+.16*(1.-club))*dry;
  // Poeira de tijolo e cascalho no terrão. O miolo e as bocas de gol são mais batidos.
  vec2 goal = (a-vec2(50.,0.))*vec2(.225,.139);
  float foot = max(1.-smoothstep(.22,1.,dot(goal,goal)),1.-smoothstep(0.,7.,length(p)));
  float dirt = (tips.b-.5)*.42 + (zone.a-.5)*.38 + (grain.a-.5)*.24;
  vec3 clay = c * vec3(.81,.69,.64) * (1.+dirt+.1*foot);
  clay = mix(clay, clay*vec3(.64,.59,.49), smoothstep(.63,.88,grain.g)*.38);
  // A inclinação das folhas muda entre passadas do cortador. Os rolos de retorno
  // atravessam o gramado e deixam uma faixa mais leve perto da bandeirinha.
  float edge = smoothstep(26.,34.,a.y);
  float crossCut = smoothstep(-.04,.04,abs(fract((p.y+34.)/11.33333)-.5)-.25);
  vec3 leaf = c * mix(vec3(.85,.89,.94),vec3(.83,.73,.98),club);
  leaf += vec3(.065,.0,.023) * club*c.g;
  leaf *= max(.34,1. + fiber + .50*fleck + (cut-.5)*.043);
  leaf *= 1. + club*((crossCut-.5)*.16-.17*wheel);
  // As chuteiras abrem falhas pequenas no corredor do goleiro e na saída.
  float scuff = foot*smoothstep(.63,.92,tips.g*.57+grain.g*.43);
  leaf = mix(leaf,vec3(.29,.22,.087),scuff*(.72-.34*club));
  leaf = mix(leaf, leaf*vec3(1.65,1.06,.75), abrasion + foot*(.36-.29*club));
  leaf *= 1.-edge*club*.065;
  // Menos luz nos limites do campo junto às paredes. Os refletores dão luz cruzada.
  float rim = smoothstep(.76,1.05,max(a.x/52.5,a.y/34.));
  float pool = 1.-smoothstep(.16,1.,length((a-vec2(26.,17.))*vec2(.033,.048)));
  vec3 soil = mix(clay,leaf,green)*(1.-.13*club*rim+.105*club*uFieldNight*pool);
  soil *= 1.-uFieldWet*vec3(.20,.145,.10);
  // Água acumulada entre as folhas: brilho interrompido pelas pontas e pela terra.
  float beads = smoothstep(.12,.43,fleck+.35*(grain.r-.5));
  sheen = (1.-lime)*uFieldWet*mix(.32,1.,smoothstep(.32,.95,zone.g+grain.g*.3))*(.82+1.25*beads);
  // Sol entre nuvens. A sombra ocupa vários metros de cada vez, corre na
  // direção do vento e alcança a cal e o gramado no mesmo instante.
  vec3 color = mix(soil,c*(1.+.17*(tips.r-.5)),lime);
  if (uFieldNight < .99 && uCloudCover < .96) {
    vec2 wind = vec2(1., .45) * (uClock * uDrift);
    float billow = texture2D(uFieldGrain,p*vec2(.006,.007)+wind+.35).g;
    float over = smoothstep(.44,.65,billow*.88 + zone.g*.12);
    float shade = (1.-uFieldNight)*(1.-smoothstep(.48,.96,uCloudCover));
    color *= 1.+(vec3(.082,.069,.044)-vec3(.285,.228,.132)*over)*shade;
  }
  // As quatro zonas de luz se encontram no corredor central. A grama
  // recém-cortada devolve mais luz na direção do rolo.
  float stripe = sin(pass*3.141593);
  float nap = stripe * inversesqrt(.067 + stripe*stripe);
  color *= 1. + green*club*(1.-lime)*.023*nap;
  color *= 1. + uBanks*(.16+.09*pool-.11*rim);
  return color;
}
`;

// O plano de perto já calcula poças, cal, falhas e a sombra dos postes.
// O de longe compartilha o material com o piso fora do gramado. Só o trecho
// inicial de vértices, reservado ao campo por pitchField, recebe acabamento.
export function fieldShader(s, mats, level, texture, count = 0, R = REAL) {
  Object.assign(s.uniforms, {
    uFieldLevel: { value: level }, uFieldGrain: { value: texture() },
    uFieldNight: mats.sky.night, uFieldWet: mats.sky.wet,
    uPass: { value: stripeCount(level, R) / (2 * REAL.a) }, uLamp: lampUniform(mats.sky),
    uBanks: mats.sky.banks, uCloudCover: mats.sky.cloud, uDrift: mats.sky.drift, uClock: mats.time,
  });
  if (count) {
    s.uniforms.uFieldCount = { value: count };
    s.vertexShader = 'uniform int uFieldCount; varying vec3 vField;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvField = vec3(position.xz, gl_VertexID < uFieldCount ? 1. : 0.);');
  }
  const pos = count ? 'vField.xy' : 'vP';
  const coord = R.real ? pos : `${pos} * vec2(${REAL.a/R.a}, ${REAL.b/R.b})`;
  const where = count ? 'vField.z > .5' : 'abs(fieldPos.x)<53.6 && abs(fieldPos.y)<35.';
  s.fragmentShader = (count ? 'varying vec3 vField;\n' : '#define FIELD_NEAR\n') + GRAIN + s.fragmentShader
    .replace('#include <alphatest_fragment>', `float grassLight = 0.;
      vec2 fieldPos = ${coord};
      if (${where}) diffuseColor.rgb = finishField(diffuseColor.rgb, fieldPos, grassLight);
      #include <alphatest_fragment>`)
    .replace('#include <opaque_fragment>', `if (grassLight > .001) {
      vec3 eye = normalize(vViewPosition);
      float skim = 1. - min(1.,abs(dot(normal,eye)));
      outgoingLight += vec3(.042,.061,.082)*grassLight*skim*skim*(1.-.55*uFieldNight);
      if (uBanks > .001 && uLamp.y > 0.) {
        // Reflexos partidos nas folhas úmidas. A direção muda junto com a câmera.
        vec3 viewDir = inverseTransformDirection(eye,viewMatrix);
        // Encontro da direção refletida com a altura da cobertura. O brilho
        // se alonga na grama baixa e úmida, sem divisão no horizonte.
        float elevation = abs(viewDir.y);
        vec2 bounce = abs(fieldPos*elevation - uLamp.y*viewDir.xz);
        vec2 d = (bounce-uLamp.xz*elevation)/(vec2(7.,11.)+elevation*vec2(15.,22.));
        float glint = 1./(1.+dot(d,d));
        outgoingLight += vec3(.126,.148,.185)*grassLight*uBanks*glint*glint*(.37+.64*skim);
      }
    }
    #include <opaque_fragment>`);
}

export function finishPitch(mesh, mats, level, count, texture, R = REAL) {
  if (!mesh || !count) return () => {};
  const ordinary = mesh.material;
  let custom;
  function select() {
    if (quality.ultra && !custom) {
      custom = ordinary.clone();
      custom.customProgramCacheKey = () => R.real ? 'campo-tv-ultra' : 'campo-clube-ultra';
      custom.onBeforeCompile = (s, renderer) => {
        ordinary.onBeforeCompile(s, renderer);
        fieldShader(s, mats, level, texture, count, R);
      };
    }
    mesh.material = quality.ultra ? custom : ordinary;
  }
  select();
  const off = onQuality(select);
  return () => { off(); mesh.material = ordinary; custom?.dispose(); };
}
