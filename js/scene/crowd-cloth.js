// Panos da arquibancada: bandeiras em mastro de bambu, o bandeirão que desenrola sobre o setor e as faixas penduradas.
import * as THREE from './three.js';
import { CHORUS } from './crowd-chorus.js';
import { lum } from './geo.js';
import { solid } from './props.js';

const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
export const inkFor = (a, b) => (Math.abs(lum(solid(a)) - lum(solid(b))) > 0.12 ? hex(b) : lum(solid(a)) > 0.3 ? '#1c242b' : '#f7f3e8');
const FONT = '"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif';

/** Bandeiras: uma InstancedMesh. O mastro gira na base e o pano corre atrás, virando de lado a cada volta. */
export class Flags {
  constructor(max) {
    const P = [], N = [], A = [], I = [], W = 10, H = 4, tube = (r) => { for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const t = i / 4 * 6.283; P.push(Math.cos(t) * r, k, Math.sin(t) * r); N.push(Math.cos(t), 0, Math.sin(t)); A.push(0, 0, 0); } for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(i, i + 4, j, j, i + 4, j + 4); } };
    tube(0.045); const b = P.length / 3; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { P.push(0, 0, 0); N.push(0, 0, 1); A.push(1, i / W, j / H); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = b + j * (W + 1) + i, c = a + W + 1; I.push(a, a + 1, c + 1, a, c + 1, c); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCloth', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
    this.A = {}; for (const [k, n] of [['aC1', 3], ['aC2', 3], ['aF', 4]]) { this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); g.setAttribute(k, this.A[k]); }
    this.U = { uChorus: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uT: { value: 0 }, uBeat: { value: 0 }, uWave: { value: new THREE.Vector3(0.3, 0.3, 0.3) }, uUp: { value: new THREE.Vector3(1, 1, 1) }, uFurl: { value: 0 }, uHole: { value: new THREE.Vector4() } }; this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = CHORUS + `attribute vec3 aCloth; attribute vec3 aC1; attribute vec3 aC2; attribute vec4 aF; uniform float uT; uniform float uBeat; uniform vec3 uWave; uniform vec3 uUp; uniform float uFurl; uniform vec4 uHole; varying vec3 vF; varying vec3 vC1; varying vec3 vC2; varying float vPat; vec3 fPos;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        vec3 objectNormal=normal; { float side=aF.y, w=side<.5?uWave.x:side<1.5?uWave.y:uWave.z, up=side<.5?uUp.x:side<1.5?uUp.y:uUp.z, ph=aF.x, sp=1.5, a=side>1.5?uBeat*.7854*(1.+step(.5,fract(ph)))+ph*.12:uT*sp*aF.w+ph, len=aF.z*1.55, fw=aF.z, fh=aF.z*.68, u=aCloth.y, v=aCloth.z;
          // O mastro acompanha o setor com um pequeno atraso e o pano vem por último.
          vec3 site=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
          float call=terrace(int(side+.5),site,uT-.085,uBeat-.17);
          float raise=max(call,0.);
          up=clamp(up+min(0.,call)*(.2+.12*aF.w),0.,1.);
          a+=call*.34*aF.w;
          float sw=sin(a), cw=cos(a), dir=cw/sqrt(cw*cw+.09); vec3 q=position;
          if(aCloth.x<.5) q.y*=len; else {
            // A ponta atrasa na troca de direção do mastro. A dobra percorre o pano até alcançar a bainha.
            float lag=cos(a-u*(.33+.27*w)), pull=lag/sqrt(lag*lag+.12), edge=u*u;
            float kk=8.5*u-uT*(4.+aF.w)+ph+v*1.3, fold=kk*.47+v*3., gain=sqrt(u)*(.55+.4*w);
            float r=(sin(kk)*.16+sin(fold)*.1)*gain, dr=(cos(kk)*1.36+cos(fold)*.4)*gain;
            q=vec3(-mix(dir,pull,u)*u*fw*(.93-.06*w),len-.06-(1.-v)*fh+edge*fh*(.085*sin(kk)-.29+.19*w),fw*(r+(1.-abs(pull))*u*.72));
            objectNormal=normalize(vec3(dr*pull,.12+.28*cos(fold),1.));
          }
          float az=sw*(.16+.62*w)*(1.-.42*raise), ax=(1.-up)*1.35+.12*sin(a*2.); float c=cos(az), s=sin(az); q.xy=vec2(c*q.x+s*q.y,-s*q.x+c*q.y); objectNormal.xy=vec2(c*objectNormal.x+s*objectNormal.y,-s*objectNormal.x+c*objectNormal.y); c=cos(ax); s=sin(ax); q.yz=vec2(c*q.y-s*q.z,s*q.y+c*q.z); vec2 hd=site.xz-uHole.xy; q.y+=(1.15+.24*raise)*up-(len+1.2)*max(side<.5?uFurl:0.,uHole.w*(1.-smoothstep(uHole.z+1.2,uHole.z+2.6,length(hd)))); fPos=q; // desce no mosaico e em volta do clarão
 vF=aCloth; vC1=aC1; vC2=aC2; vPat=float(gl_InstanceID%12); }`).replace('#include <begin_vertex>', 'vec3 transformed=fPos;');
      s.fragmentShader = `varying vec3 vF; varying vec3 vC1; varying vec3 vC2; varying float vPat;\n` + s.fragmentShader.replace('#include <color_fragment>', `
        { float u=vF.y, v=vF.z, k; if(vF.x<.5) diffuseColor.rgb=vec3(.62,.42,.16); else {
          vec2 p=abs(vF.yz-.5); float hem=max(p.x,p.y), edge=clamp(fwidth(u)+fwidth(v),.002,.1);
          if(vPat<.5) k=step(.5,fract(v*2.5));
          else if(vPat<1.5) k=step(abs(u-v),.17);
          else if(vPat<2.5) k=step(.5,abs(step(.5,u)-step(.5,v)));
          else if(vPat<3.5) k=step(abs(v-.5)*1.15,.52-u*.95);
          else if(vPat<4.5) k=step(.5,fract(u*2.5));
          else if(vPat<5.5) k=mod(floor(u*6.)+floor(v*4.),2.);
          else if(vPat<6.5) k=step(.35,p.y)+step(abs(p.x+.64*p.y-.22),.085);
          else if(vPat<7.5) k=step(abs(u-.95*p.y-.36),.115);
          else if(vPat<8.5) k=step(abs(p.x+1.4*p.y-.33),.095);
          else if(vPat<9.5) k=step(p.y,.21)*step(.13,p.y)+step(p.x,.145)*step(p.y,.13);
          else if(vPat<10.5) k=step(abs(p.y-.36*p.x-.12),.085);
          else k=step(.07,abs(length(vec2(p.x,p.y*.68))-.2))*step(p.x,.38);
          vec3 ink=mix(vC1,vC2,min(1.,k));
          float stitch=(1.-smoothstep(.006,.006+edge,abs(hem-.458)))*(1.-smoothstep(.015,.06,edge));
          diffuseColor.rgb=mix(ink,vec3(.93,.88,.74),.58*stitch)*mix(1.,.69,step(.475,hem));
        } }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.16;');
    }; this.mat.customProgramCacheKey = () => 'atm-flag';
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.name = 'bandeiras'; this.full = 0; this.max = max;
  }
  /** list: [{ x, y, z, ry, away, size, org }] */
  fill(list, home, away, r) {
    const d = new THREE.Object3D(), n = this.full = Math.min(this.max, list.length); const H = [solid(home.primary), solid(home.secondary)], V = [solid(away.primary), solid(away.secondary)];
    for (let i = 0; i < n; i++) { const s = list[i], T = s.away ? V : H, f = r() < 0.5; d.position.set(s.x, s.y, s.z); d.rotation.set(0, s.ry + (r() - 0.5) * 0.5, 0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); this.A.aC1.setXYZ(i, ...T[f ? 0 : 1]); this.A.aC2.setXYZ(i, ...T[f ? 1 : 0]); this.A.aF.setXYZW(i, r() * 6.28, s.org ? 2 : s.away ? 1 : 0, s.size, 0.8 + r() * 0.45); }
    for (const k in this.A) this.A[k].needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = n;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

/** Bandeirão: desenrola do alto do setor para baixo, por cima das cabeças, e ondula de verdade. */
export class BigFlag {
  constructor() {
    const g = this.geo = new THREE.PlaneGeometry(1, 1, 30, 20); this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.U = { uT: { value: 0 }, uRoll: { value: 0 }, uTop: { value: new THREE.Vector3() }, uSlope: { value: new THREE.Vector3(0, -1, 1) }, uW: { value: 8 } }; this.mat = new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = `uniform float uT; uniform float uRoll; uniform vec3 uTop; uniform vec3 uSlope; uniform float uW; varying float vFold; vec3 bPos;
        float wav(vec2 p){ return sin(p.x*1.15+uT*2.1+sin(p.y*.9-uT*1.3)*.9)*.2+sin(p.y*1.7-uT*2.9+p.x*.45)*.15+sin(p.x*2.6-uT*3.7+p.y*1.1)*.06; }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        vec3 objectNormal; { float L=length(uSlope); vec3 S=uSlope/L, X=vec3(1.,0.,0.), Nn=normalize(cross(S,X)); float v=1.-uv.y, vv=min(v,uRoll), ex=(v-vv)*L; vec2 p=vec2(uv.x*uW,vv*L); float e=.08, edge=.55+.45*smoothstep(0.,.12,min(uv.x,1.-uv.x)); float w=wav(p)*edge, wx=(wav(p+vec2(e,0.))*edge-w)/e, wy=(wav(p+vec2(0.,e))*edge-w)/e;
          float drop=.16*sin(uv.x*3.1416); bPos=uTop+X*(uv.x-.5)*uW+S*(p.y+min(ex,.3)*.6)+Nn*(w-drop+.3*sin(min(ex,1.)*3.1416)); objectNormal=normalize(Nn-X*wx-S*wy); vFold=w; }`).replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
      s.fragmentShader = 'varying float vFold;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.rgb*=.86+vFold*.75; totalEmissiveRadiance+=diffuseColor.rgb*.22;');
    }; this.mat.customProgramCacheKey = () => 'atm-big'; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'bandeirao';
  }
  /** Pintura à mão: listras ou faixa diagonal, um escudo com a sigla e um dizer. */
  paint(c, word, sub, aspect, style) {
    const g = this.cv.getContext('2d'), W = 1024, H = 512, a = hex(c.primary), b = hex(c.secondary), ink = inkFor(c.primary, c.secondary), k = W / H / aspect; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    if (style % 2) { for (let i = 0; i < 7; i += 2) g.fillRect(i * W / 7, 0, W / 7, H); } else { g.fillRect(0, 0, W, 54); g.fillRect(0, H - 54, W, 54); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.62); g.lineTo(W, 0); g.lineTo(W, H * 0.38); g.fill(); }
    g.save(); g.translate(W / 2, H / 2); g.scale(k, 1); g.beginPath(); g.moveTo(-170, -190); g.lineTo(170, -190); g.lineTo(170, 40); g.quadraticCurveTo(150, 165, 0, 222); g.quadraticCurveTo(-150, 165, -170, 40); g.closePath(); g.fillStyle = a; g.fill(); g.lineWidth = 20; g.strokeStyle = '#f7f3e8'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#1c242b'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = lum(solid(c.primary)) > 0.35 ? '#1c242b' : '#f7f3e8'; if (word) { let s = 150; g.font = `900 ${s}px ${FONT}`; while (g.measureText(word).width > 285 && s > 40) { s -= 8; g.font = `900 ${s}px ${FONT}`; } g.fillText(word, 0, -30); } else star(g, 0, -20, 120);
    g.fillStyle = b; star(g, 0, 118, 40); g.restore();
    if (sub) { g.save(); g.scale(k, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 64px ${FONT}`; const x = W / k; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = ink === '#f7f3e8' ? '#1c242b' : hex(c.primary); g.fillStyle = '#f7f3e8'; const [l, r] = sub; for (const [t, p] of [[l, 0.17], [r, 0.83]]) { let s = 74; g.font = `900 ${s}px ${FONT}`; while (g.measureText(t).width > x * 0.27 && s > 26) { s -= 4; g.font = `900 ${s}px ${FONT}`; } g.strokeText(t, x * p, H / 2); g.fillText(t, x * p, H / 2); } g.restore(); }
    this.tex.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); this.mesh.removeFromParent(); }
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }

/** Faixas de arquibancada: uma malha só, com um atlas pintado na hora. */
export class Banners {
  constructor() {
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 1024; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.U = { uT: { value: 0 } };
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide }); this.mat.onBeforeCompile = (s) => { s.uniforms.uT = this.U.uT; s.vertexShader = 'attribute vec4 aSway; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=aSway.xyz*(.05+.07*sin(uT*2.3+aSway.w))*(1.+sin(aSway.w*3.));'); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.18;'); }; this.mat.customProgramCacheKey = () => 'atm-banner';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.name = 'faixas';
  }
  /** list: [{ x, y, z, ry, w, h, text, away, dark, inv, poles }]; y é o topo. dark: pano preto de protesto; inv: de cabeça para baixo; poles: esticada entre duas varas de bambu. */
  fill(list, home, away) {
    const g = this.cv.getContext('2d'), rows = 10, R = 1024 / rows, seen = new Map(), P = [], N = [], T = [], S = [], I = []; g.fillStyle = '#9e6b29'; g.fillRect(0, 0, 1024, 1024);
    for (const q of list) {
      const key = q.text + (q.away ? 1 : 0) + (q.dark ? 'p' : ''); let row = seen.get(key);
      if (row === undefined) {
        if (seen.size >= rows - 1) continue; /* a última linha é a cor do bambu */ row = seen.size; seen.set(key, row); const c = q.away ? away : home, m = q.main ? 1 : row % 3, bg = q.dark ? '#15181b' : m === 0 ? '#f4efe2' : hex(m === 1 ? c.primary : c.secondary), fg = q.dark ? '#f4efe2' : m === 0 ? (lum(solid(c.primary)) > 0.55 ? '#1c242b' : hex(c.primary)) : m === 1 ? inkFor(c.primary, c.secondary) : inkFor(c.secondary, c.primary), y = row * R;
        g.fillStyle = bg; g.fillRect(0, y, 1024, R); g.fillStyle = fg; g.fillRect(0, y + 5, 1024, 6); g.fillRect(0, y + R - 11, 1024, 6); g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(512, y + R / 2 + 4); const kx = 1024 / R / (q.w / q.h); g.scale(kx, 1); let s = 96; g.font = `900 ${s}px ${FONT}`; while (g.measureText(q.text).width > 940 / kx && s > 24) { s -= 4; g.font = `900 ${s}px ${FONT}`; } g.fillText(q.text, 0, 0); g.restore();
      }
      const n = 8, c = Math.cos(q.ry), s = Math.sin(q.ry), b = P.length / 3; for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const u = i / n, o = (u - 0.5) * q.w, sag = Math.sin(u * Math.PI) * 0.07; P.push(q.x + c * o, q.y - sag - j * q.h, q.z - s * o); N.push(s, 0.25, c); const v = q.inv ? 1 - j : j; T.push(q.inv ? 1 - u : u, 1 - (row + v) / rows + (v ? 0.002 : -0.002)); S.push(s * j, 0, c * j, u * 5 + q.x); }
      for (let i = 0; i < n; i++) I.push(b + i, b + n + 1 + i, b + n + 2 + i, b + i, b + n + 2 + i, b + i + 1);
      if (q.poles) for (const e of [-1, 1]) for (const [ax, az] of [[c, -s], [s, c]]) { const k = P.length / 3, X = q.x + c * e * q.w / 2, Z = q.z - s * e * q.w / 2; for (const [o, y] of [[-0.045, 0], [0.045, 0], [0.045, q.y + 0.22], [-0.045, q.y + 0.22]]) { P.push(X + ax * o, y, Z + az * o); N.push(s, 0.25, c); T.push(0.5, 0.02); S.push(0, 0, 0, 0); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    }
    this.mesh.geometry.dispose(); const G = this.mesh.geometry = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['aSway', S, 4]]) G.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); G.setIndex(I); this.mesh.visible = P.length > 0; this.tex.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.tex.dispose(); this.mesh.removeFromParent(); }
}
