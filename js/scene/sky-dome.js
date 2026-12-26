// Céu de verdade em volta da maquete: degradê por hora, sol e lua discretos, estrelas, nuvens e o clarão distante do temporal.
// Toma o lugar do céu da cidade (city-mesh.js, makeDome): o horizonte tem a cor da névoa, então o chão some nele sem emenda.
import * as THREE from './three.js';

const FRAG = `
varying vec3 vD; uniform vec3 uZen, uMid, uHor, uSunDir, uSunCol, uMoonDir; uniform float uDisc, uMoon, uStars, uCloud, uNight, uT, uFlash; uniform vec2 uFlashAt, uWind;
float h21(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
void main(){
  vec3 d = normalize(vD); float y = d.y; vec3 c = mix(uHor, uMid, smoothstep(.02,.26,y)); c = mix(c, uZen, smoothstep(.22,.8,y));
  float up = smoothstep(-.02,.1,y);
  #ifdef FULL
  if (uStars > .01 && y > .02) { vec2 q = d.xz/(y+.4)*46., i = floor(q), f = fract(q)-.5; float h = h21(i), r = length(f-(vec2(h21(i+7.3),h21(i+3.1))-.5)*.7); c += vec3(.86,.92,1.)*step(.9,h)*smoothstep(.09+.07*fract(h*17.),.0,r)*(.65+.35*sin(uT*1.7+h*60.))*uStars*smoothstep(.02,.3,y); }
  #endif
  float sd = max(dot(d, uSunDir), 0.); c += uSunCol*(pow(sd,420.)*1.2+pow(sd,26.)*.3+pow(sd,5.)*.10)*uDisc*up;
  float md = dot(d, uMoonDir); if (uMoon > .01 && md > .9) { float disc = smoothstep(.99980,.99989,md), bite = smoothstep(.99982,.99992,dot(d, normalize(uMoonDir+vec3(.007,.005,0.)))); c += (vec3(.93,.95,1.)*disc*(1.-.82*bite)*.95+vec3(.55,.66,1.)*(pow(md,900.)*.22+pow(md,90.)*.07))*uMoon; }
  #ifdef FULL
  if (uCloud > .01 && y > -.02) {
    // Uma camada baixa com bordas iluminadas e véus mais altos que cruzam o sol.
    vec2 q = d.xz/(abs(y)+.16)+uWind*uT;
    vec2 shift = uSunDir.xz*.115;
    float foot = vn(q*1.15), tuft = vn(q*2.7+7.);
    float n = foot*.51 + tuft*.28 + vn(q*6.1+tuft)*.14 + vn(q*14.8+foot)*.07;
    float e = .80-.62*uCloud, cov = smoothstep(e-.05,e+.16,n)*up*(.68+.27*uCloud);
    float edge = smoothstep(.015,.19,foot-vn((q+shift)*1.15));
    vec3 lit = mix(mix(vec3(.97,.96,.94), uHor*1.06+.03, .45), uHor*.82, uNight*.75+.2*uCloud), sh = mix(uMid*.72, uZen*.9+.02, .4);
    float billow = vn(q*9.7+3.7*n)*.22 + vn(q*23.3+tuft)*.11;
    vec3 cloud = mix(sh,lit,smoothstep(.12,1.,tuft*.58 + (1.-uCloud)*.28 + .19*edge + billow));
    cloud = mix(cloud,uMid,.18*uCloud);
    cloud += uSunCol * (.32*edge+.13*(1.-cov)) * uDisc * (.25+.75*sd);
    cloud = mix(cloud, uMid*.76+uHor*.17, .86*uNight);
    float veil = smoothstep(.49,.84,vn(q*vec2(1.1,4.)+uT*uWind*.32+2.));
    c = mix(c, lit, veil*.19*up*(1.-uNight));
    c = mix(c, cloud, cov);
    if (uFlash > .003) { float a = atan(d.z, d.x)-uFlashAt.x; a = abs(atan(sin(a), cos(a))); c += vec3(.62,.70,1.)*uFlash*exp(-a*a*5.)*exp(-pow((y-uFlashAt.y)*4.2,2.))*(.35+.65*n)*up; }
  }
  #endif
  gl_FragColor = vec4(c, 1.);
}`;

/** Cúpula do céu. full: com estrelas, nuvens e clarão (na qualidade baixa fica só o degradê, o sol e a lua). */
export function makeSkyDome(time, full = true) {
  const v = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), U = { uZen: v(0.44, 0.66, 0.82), uMid: v(0.64, 0.8, 0.88), uHor: v(0.85, 0.87, 0.84), uSunDir: v(-0.52, 0.64, 0.56), uSunCol: v(1, 0.86, 0.68), uMoonDir: { value: new THREE.Vector3(0.36, 0.4, -0.84).normalize() }, uDisc: { value: 1 }, uMoon: { value: 0 }, uStars: { value: 0 }, uCloud: { value: 0 }, uNight: { value: 0 }, uT: time, uFlash: { value: 0 }, uFlashAt: { value: new THREE.Vector2(-1.6, 0.16) }, uWind: { value: new THREE.Vector2(0.006, 0.003) } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: U, defines: full ? { FULL: 1 } : {}, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position*50., 1.); gl_Position = p.xyww; }', fragmentShader: FRAG });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), mat); mesh.frustumCulled = false; mesh.renderOrder = -99; mesh.name = 'ceu';
  return { mesh, U, dispose() { mesh.geometry.dispose(); mat.dispose(); mesh.removeFromParent(); } };
}
