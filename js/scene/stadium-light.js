// Luz do estádio numa função só: hora do dia e chuva. Mexe no que é do estádio (halos dos refletores, poças de luz no gramado, manto do nível 6, brilho das placas, campo molhado)
// e devolve a receita do sol e do céu para quem é dono deles (index.js). Nada disso existe até a primeira noite.
import * as THREE from './three.js';
import { quality, onQuality } from './quality.js';
import { beamLayout, lampProfile } from './stadium-optics.js';

const cl = (v) => Math.max(0, Math.min(1, v)), sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
/** 0 de dia, 1 de noite fechada. */
export const nightOf = (hour) => 1 - sm(5.4, 7, hour) * (1 - sm(17.4, 19, hour));
/** Receita da cena: cores e forças prontas para sol, contraluz, céu e fundo. inside: a câmera está no jogo, e a luz do campo volta do gramado no rosto de quem joga e na arquibancada. À noite o "sol" faz o papel dos refletores: branco, alto e mais a prumo. */
export function rigOf(hour, rain, lit = true, inside = false) {
  const k = nightOf(hour), dusk = cl(1 - Math.abs(k - 0.45) * 2.4) * (1 - rain), dim = 1 - rain * 0.45;
  return { night: k, sun: { color: blend(blend('#ffdcae', '#ff9a5c', dusk), '#e4efff', k), intensity: mix(3.1 * dim, !lit ? 0.7 : inside ? 2.5 : 0.9, k), position: [mix(-68, -34, k), mix(84, 112, k), mix(74, 40, k)] }, hemi: { sky: blend(blend('#dcebff', '#b9c6d2', rain), inside && lit ? '#a9bbe0' : '#3c5282', k), ground: blend('#a58a5e', inside && lit ? '#5d7a5c' : '#20242c', k), intensity: mix(1.85 * (1 - rain * 0.12), inside && lit ? 1.75 : 1.05, k) }, rim: { color: blend('#dcd0e6', '#7f9be0', k), intensity: mix(0.8, inside && lit ? 1.3 : 0.55, k) }, sky: [blend(blend('#6fa9d2', '#8b98a3', rain), '#060b1c', k), blend(blend('#d3dfdc', '#aab4b8', rain), '#111b38', k), blend(blend('#efb48f', '#b9bdbb', rain), '#2a2f4e', k)] };
}
export class StadiumLight {
  /** o: { group, lamps: [[x, y, z, tamanho]], lens, tent, ads, time, lv, R (a régua; sem ela, a da maquete) } */
  constructor(o) { this.o = o; this.k = 0; this.rain = 0; this.made = null; }
  set({ hour = 15, rain = 0, mist = rain, inside = !this.o.near.visible } = {}) {
    const lit = this.o.lamps.length > 0, r = rigOf(hour, cl(rain), lit, inside);
    this.k = r.night;
    this.rain = cl(rain);
    if (this.k > 0.02 && lit && !this.made) this.make();
    if (this.made) {
      const { U, halo, pool } = this.made;
      U.uK.value = this.k;
      U.uIn.value = inside ? 1 : 0;
      U.uMist.value = cl(mist);
      halo.visible = pool.visible = this.k > 0.02;
      this.beams();
    }
    this.o.tent?.light(this.k);
    this.o.ads?.dusk?.(this.k);
    this.o.lens.wet(this.rain, this.k);
    return { ...r, lit, profile: this.profile };
  }
  beams() {
    const { U, halo } = this.made;
    const enabled = quality.ultra && halo.visible && U.uIn.value > 0;
    if (enabled && !this.shafts) {
      this.profile = lampProfile(this.o.lamps, this.o.R);
      this.shafts = makeBeams(this.o.lamps, U);
      this.o.group.add(this.shafts);
    }
    if (this.shafts) this.shafts.visible = enabled;
  }
  make() {
    const { group, lamps, time } = this.o, U = { uK: { value: 0 }, uT: time, uIn: { value: 0 } }, G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((q) => q.slice(0, 3)), 3)); G.setAttribute('aS', new THREE.Float32BufferAttribute(lamps.map((q) => q[3]), 1));
    const halo = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'attribute float aS; uniform float uIn; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); p.xyz*=.985; gl_Position=projectionMatrix*p; gl_PointSize=min(256.,aS*projectionMatrix[1][1]*420./-p.z); if(uIn>.5&&position.z>5.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'uniform float uK; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q), a=exp(-r*r*5.)*.55+exp(-r*r*40.)*.9+max(0.,1.-abs(q.y)*26.)*max(0.,1.-abs(q.x))*.35; gl_FragColor=vec4(vec3(1.,.95,.82)*a*uK*smoothstep(1.,.7,r),1.);\n#include <colorspace_fragment>\n}' })); halo.name = 'halos'; halo.renderOrder = 5;
    // Poças de luz: um plano só, somando claridade onde os feixes se cruzam.
    const pg = new THREE.PlaneGeometry(36, 25).rotateX(-Math.PI / 2), pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vP; uniform float uK; float el(vec2 c,vec2 r){ vec2 q=(vP-c)/r; return exp(-dot(q,q)*1.6); } void main(){ vec2 q=abs(vP); float a=el(vec2(sign(vP.x)*9.,sign(vP.y)*4.6),vec2(7.5,5.2))+.7*el(vec2(0.),vec2(8.,6.))+.35*el(vec2(sign(vP.x)*15.,0.),vec2(4.,5.)); a*=smoothstep(18.,15.5,q.x)*smoothstep(12.5,10.5,q.y); gl_FragColor=vec4(vec3(.010,.017,.008)*a*uK,1.);\n#include <colorspace_fragment>\n}' })); pool.position.y = 0.165; if (this.o.R?.real) pool.scale.set(this.o.R.kx, 1, this.o.R.kz); /* partida em metros: a conta é feita na grade antiga e o plano cobre o campo de 105 × 68 */ pool.name = 'pocas-de-luz'; pool.renderOrder = 1; group.add(pool, halo); U.uMist = { value: 0 };
    this.made = { U, halo, pool };
    this.off = onQuality(() => this.beams());
  }
  dispose() {
    this.off?.();
    this.made?.halo.material.dispose();
    this.made?.pool.material.dispose();
    this.shafts?.material.dispose(); // a geometria sai com o grupo, como a dos halos
  }
}

// Véu de gotículas na frente da arquibancada. O eixo vai de cada refletor
// para o campo. A largura é perpendicular ao eixo e à vista. Não há outra luz,
// mapa de sombras ou passe de pós-processamento.
function makeBeams(lamps, uniforms) {
  const { origin, corners, index } = beamLayout(lamps);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(origin, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(corners, 3));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
    depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aEdge;
      varying vec2 vQ;
      varying float vGain;
      void main() {
        vec3 lamp = (modelViewMatrix*vec4(position,1.)).xyz;
        vec3 aim = (modelViewMatrix*vec4(position*vec3(.48,.08,.33),1.)).xyz;
        vec3 axis = aim-lamp, side = cross(axis,lamp);
        side *= inversesqrt(max(.001,dot(side,side)));
        float t = aEdge.y;
        float spread = mix(.4*aEdge.z,.22*length(axis),t);
        vec3 at = lamp+t*axis+side*(aEdge.x*spread);
        gl_Position = projectionMatrix*vec4(at,1.);
        // Quanto mais alta a câmera, menos névoa entre a lente e a luz.
        vGain = .65+.35*max(0.,dot(normalize(axis),-normalize(lamp)));
        vQ = aEdge.xy;
      }`,
    fragmentShader: `uniform float uK,uMist;
      varying vec2 vQ;
      varying float vGain;
      void main() {
        float x = abs(vQ.x), t = vQ.y;
        float penumbra = 1.-smoothstep(.02,1.,x);
        float haze = (1.-t)*(1.-t)*smoothstep(0.,.035,t);
        float shaft = .72*penumbra+.28*(1.-smoothstep(.0,.33,x));
        gl_FragColor = vec4(.77,.88,1.,uK*vGain*shaft*haze*(.09+.26*uMist));
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'feixes';
  mesh.frustumCulled = false; // a geometria contém as fontes, o extremo oposto só existe no shader
  mesh.renderOrder = 4;
  return mesh;
}

/** Irrigadores do dia sem jogo: quatro bicos girando, gotas em arco. Só na maquete do clube, de perto. */
export function sprinklers(time) {
  const N = 260, S = [[-10, -5.4], [10, -5.4], [-10, 5.4], [10, 5.4]], p = [], a = []; S.forEach(([x, z], j) => { for (let i = 0; i < N; i++) { p.push(x, 0.22, z); a.push(i / N, ((i * 73) % 97) / 97, j); } }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('aR', new THREE.Float32BufferAttribute(a, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: time, uFine: { value: quality.ultra } },
    vertexShader: `attribute vec3 aR; uniform float uT; uniform bool uFine; varying float vA;
    void main() {
      float l=fract(aR.x*7.+uT*.75+aR.y*.13), born=uT-l*1.1;
      float an=born*1.1*(mod(aR.z,2.)<.5?1.:-1.)+aR.z*1.6+step(.5,aR.x)*3.1416+(aR.y-.5)*.16;
      float d=l*(3.2+aR.y*1.6), h=l*(1.-l)*(5.2+aR.y), size=42.*(.6+l);
      if (uFine) {
        // O bico continua girando enquanto a gota viaja na direção em que saiu.
        float r = fract(aR.x*109.+aR.z*.371);
        float flight = .90+.26*r;
        l = fract(aR.x*41.+uT/flight);
        float age = l*flight;
        an = (uT-age)*(.76+.06*aR.z)*(mod(aR.z,2.)<.5?1.:-1.)+aR.z*1.6
           +step(.5,aR.x)*3.1416+(aR.y-.5)*(.045+.16*r);
        d = age*(3.52+.80*aR.y);
        h = 4.905*age*(flight-age);
        size = (13.+17.*aR.y)*(.75+.45*l);
      }
      vec4 v=modelViewMatrix*vec4(position+vec3(cos(an)*d,h,sin(an)*d),1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(projectionMatrix[1][1]*size/max(.1,-v.z),1.35,14.);
      vA=smoothstep(0.,.08,l)*(1.-smoothstep(.70,1.,l));
    }`,
    fragmentShader: 'varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(.89,.97,1.,vA*(1.-smoothstep(.12,.5,r))*.62); }',
  });
  const m = new THREE.Points(G, material);
  m.onBeforeRender = () => { material.uniforms.uFine.value = quality.ultra; };
  m.name = 'irrigacao'; m.frustumCulled = false; m.renderOrder = 3; return m;
}
/** Onde a festa de título acontece, em coordenadas do estádio: palco no círculo central virado para a tribuna (lado N), fila de medalhas, foto e o caminho desde o túnel. */
export function ceremony(lv, tunnel) { const t = tunnel || { x: -17.4, z: -11.7, ry: 0.95 }, big = lv > 2; return { stage: { x: 0, z: -1.6, ry: 0, w: big ? 8 : 5, d: big ? 3.2 : 2.2, h: big ? 0.6 : 0.3 }, trophy: { x: 0, z: -0.4, ry: 0 }, medals: Array.from({ length: 7 }, (_, i) => ({ x: -6.6 + i * 1.1 - 2, z: 1.2 + i * 0.12, ry: Math.PI / 2 })), photo: { x: 0, z: 3.6, ry: 0 }, tunnel: t, walk: [{ x: t.x, z: t.z }, { x: t.x + Math.sin(t.ry) * 3, z: t.z + Math.cos(t.ry) * 3 }, { x: Math.sign(t.x) * 6, z: -3 }, { x: Math.sign(t.x) * 4.6, z: -1.6 }], confetti: [{ x: -5.5, z: -2.6 }, { x: 5.5, z: -2.6 }] }; }
