// Festa da arquibancada: o bandeirão de jogo grande. Um pano só, do tamanho de um lance inteiro: nasce enrolado no alto, desce de mão em mão por cima das cabeças,
// ondula (e pulsa na batida do canto) e é recolhido de cima para baixo, até sumir na mureta. O bandeirão de todo jogo continua sendo o de crowd-cloth.js.
import * as THREE from './three.js';
import { lum } from './geo.js';
import { solid } from './props.js';
import { inkFor } from './crowd-cloth.js';

const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`, FONT = '"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif';
/** Escudo clássico da interface (js/ui/kit.js), em caixa de 64 × 72. */
const SHIELD = 'M32 2 C40 7 50 8 59 7 V34 C59 52 46 63 32 70 C18 63 5 52 5 34 V7 C14 8 24 7 32 2Z', SASH = 'M-6 50 L50 -6 H78 L-6 78Z';

export class Cloth {
  constructor() {
    this.geo = new THREE.PlaneGeometry(1, 1, 56, 18); this.cv = document.createElement('canvas'); this.cv.width = 2048; this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.U = { uT: { value: 0 }, uBeat: { value: 0 }, uPulse: { value: 0 }, uRoll: { value: 0 }, uGather: { value: 0 }, uTop: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3(1, 0, 0) }, uS: { value: new THREE.Vector3(0, -0.6, 0.8) }, uSize: { value: new THREE.Vector2(20, 5) } };
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = `uniform float uT; uniform float uBeat; uniform float uPulse; uniform float uRoll; uniform float uGather; uniform vec3 uTop; uniform vec3 uU; uniform vec3 uS; uniform vec2 uSize; varying float vFold; vec3 bPos;
        float wav(vec2 p){ return sin(p.x*.62+uT*1.7+sin(p.y*.8-uT*1.1)*.9)*.2+sin(p.y*1.5-uT*2.6+p.x*.33)*.14+sin(p.x*1.9-uT*3.1+p.y*1.1)*.05+uPulse*.16*abs(sin(uBeat*3.14159))*(.55+.45*sin(p.x*.9+p.y*1.7)); }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `
        vec3 objectNormal; { vec3 Nn=normalize(cross(uS,uU)); float v=1.-uv.y, vv=clamp(v,uGather,max(uGather,uRoll)), ex=abs(v-vv)*uSize.y; vec2 p=vec2(uv.x*uSize.x,vv*uSize.y); float e=.1, edge=(.5+.5*smoothstep(0.,.06,min(uv.x,1.-uv.x)))*(1.-.75*smoothstep(0.,.5,ex));
          float w=wav(p)*edge, wx=(wav(p+vec2(e,0.))*edge-w)/e, wy=(wav(p+vec2(0.,e))*edge-w)/e, sag=.12*sin(uv.x*3.1416);
          bPos=uTop+uU*(uv.x-.5)*uSize.x+uS*(p.y+(v<vv?-1.:1.)*min(ex,.3)*.5)+Nn*(w-sag+.28*sin(min(ex,1.)*3.1416)); objectNormal=normalize(Nn-uU*wx-uS*wy); vFold=w; }`).replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
      s.fragmentShader = 'varying float vFold;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.rgb*=.88+vFold*.7; totalEmissiveRadiance+=diffuseColor.rgb*.24;');
    }; this.mat.customProgramCacheKey = () => 'festa-pano'; this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'festa-bandeirao'; this.w = 20; this.l = 5;
  }
  /** Onde o pano fica: `top` (meio da borda de cima, mundo), `u` (ao longo da fileira), `down` (rampa abaixo, unitário), largura e comprimento. */
  place(top, u, down, w, l) { this.U.uTop.value.set(...top); this.U.uU.value.set(u[0], 0, u[1]); this.U.uS.value.set(...down); this.U.uSize.value.set(w, l); this.w = w; this.l = l; }
  /**
   * Pintura à mão. c: { primary, secondary }; short: sigla; words: [esquerda, direita] ou null; style: 0 listras, 1 raios, 2 metades.
   * O pano é largo e baixo (um lance inteiro): escudo no meio, dizeres dos lados, barras nas pontas.
   */
  paint(c, short, words, style = 0) {
    const g = this.cv.getContext('2d'), W = 2048, H = 512, a = hex(c.primary), b = hex(c.secondary), paper = '#f7f3e8', dark = '#1c242b', k = (W / H) / (this.w / this.l), M = W / 2;   // k: quanto o desenho achata na largura
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b;
    if (style === 1) { g.save(); g.translate(M, H * 0.52); for (let i = 0; i < 28; i += 2) { g.beginPath(); g.moveTo(0, 0); const t0 = i / 28 * Math.PI * 2, t1 = (i + 1) / 28 * Math.PI * 2; g.lineTo(Math.cos(t0) * 3000, Math.sin(t0) * 3000 / k); g.lineTo(Math.cos(t1) * 3000, Math.sin(t1) * 3000 / k); g.fill(); } g.restore(); }
    else if (style === 2) { g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.42, H); g.lineTo(W * 0.58, 0); g.lineTo(W, 0); g.lineTo(W, H); g.fill(); }
    else { const n = Math.max(7, Math.round(13 / k) | 1), w = W / n; for (let i = 1; i < n; i += 2) g.fillRect(i * w, 0, w, H); }
    g.fillStyle = b; g.fillRect(0, 0, W, 30); g.fillRect(0, H - 30, W, 30); g.fillStyle = paper; g.fillRect(0, 30, W, 9); g.fillRect(0, H - 39, W, 9);
    // Tarja no meio para o escudo e os dizeres lerem em qualquer fundo.
    const bw = Math.min(W * 0.86, 1700 * k + 420); g.fillStyle = a; g.fillRect(M - bw / 2, 72, bw, H - 144); g.strokeStyle = paper; g.lineWidth = 10; g.strokeRect(M - bw / 2, 72, bw, H - 144);
    g.save(); g.translate(M, H / 2); g.scale(k * 5.6, 5.6); g.translate(-32, -36); const P = new Path2D(SHIELD); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = dark; g.stroke(P); g.lineWidth = 4.4; g.strokeStyle = paper; g.stroke(P); g.fillStyle = a; g.fill(P); g.save(); g.clip(P); g.fillStyle = b; g.fill(new Path2D(SASH)); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 26; g.font = `900 ${s}px ${FONT}`; while (g.measureText(short || '').width > 46 && s > 8) { s -= 1; g.font = `900 ${s}px ${FONT}`; } g.lineWidth = 3.2; g.strokeStyle = lum(solid(c.primary)) > 0.35 ? paper : dark; g.fillStyle = lum(solid(c.primary)) > 0.35 ? dark : paper; if (short) { g.strokeText(short, 32, 31); g.fillText(short, 32, 31); } g.restore();
    if (words) { g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const room = (bw / 2 - 230 * k) / k * 0.9; [[words[0], -1], [words[1], 1]].forEach(([t, e]) => { if (!t) return; g.save(); g.translate(M + e * (bw / 4 + 100 * k), H / 2 + 4); g.scale(k, 1); let z = 190; g.font = `900 ${z}px ${FONT}`; while (g.measureText(t).width > room && z > 40) { z -= 6; g.font = `900 ${z}px ${FONT}`; } g.lineWidth = Math.max(8, z * 0.12); g.strokeStyle = inkFor(c.primary, c.secondary) === paper ? dark : inkFor(c.primary, c.secondary); g.fillStyle = paper; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); }); g.restore(); }
    this.tex.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); this.mesh.removeFromParent(); }
}
