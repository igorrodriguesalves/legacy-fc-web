// Retrato da torcida para a camada de longe (crowd-far.js): os bonecos de perto (crowd-mass.js) são fotografados uma vez, em várias poses e ângulos, numa textura.
// Assim quem está longe tem o mesmo corpo de quem está perto e a passagem de uma camada para a outra não aparece.
// Cada texel guarda quanto ali é camisa (r), pele (g) e calça (b), já com a luz e a sombra do corpo, e a cobertura (a). A cor de cada pessoa entra só no shader da massa.
import * as THREE from './three.js';
import { HEAD, BODY, Layer, nearGeo, WEAR, HAT, CUT } from './crowd-mass.js';
import { clipTexture, releaseClips, ID } from './crowd-clips.js';

/** Quadro de cada retrato, em metros: largura, altura e quanto sobra abaixo do pé. */
export const CELL = { w: 1.35, h: 2.7, base: 0.36 };
/** Giros (de frente a de costas; o outro lado é espelho) e alturas de câmera, em graus. */
export const AZ = [0, 45, 90, 135, 180], EL = [6, 36], VIEWS = AZ.length * EL.length, COLS = 32, ROWS = 8;
/** Poses: [nome, gesto, instante, roupa]. A ordem é o número da pose no shader. */
const T = WEAR.tee, S = WEAR.shorts, W = { m: {}, cap: { hat: HAT.cap }, f: { body: 1, cut: CUT.long, girth: 0.95 }, tail: { body: 1, cut: CUT.tail, girth: 0.95 }, afro: { cut: CUT.afro }, bald: { cut: CUT.bald, girth: 1.16 }, beard: { cut: CUT.beard }, sh: { dress: T + S }, shf: { dress: T + S, body: 1, cut: CUT.long, girth: 0.95 }, bucket: { hat: HAT.bucket } };
const LIST = [
  ['sit', 'sit', 0.2, W.m], ['sit2', 'sit-lean', 0.4, W.f], ['sit3', 'sit-cross', 0.1, W.cap], ['sitA', 'sit-clap', 0, W.tail], ['sitB', 'sit-clap', 0.5, W.tail], ['sitSad', 'sit-hold', 0.3, W.bald],
  ['idle', 'idle', 0.15, W.beard], ['hips', 'hips', 0.6, W.f], ['cross', 'cross', 0.3, W.bald],
  ['clapA', 'clap', 0, W.sh], ['clapB', 'clap', 0.5, W.sh], ['upA', 'sing-both', 0, W.f], ['upB', 'hands-wave', 0.3, W.f], ['armA', 'sing-arm', 0, W.cap], ['armB', 'sing-arm', 0.5, W.cap],
  ['jump', 'jump', 0.5, W.shf], ['fist', 'jump-fist', 0.5, W.afro], ['roar', 'roar-up', 0.4, W.beard], ['hold', 'hold', 0.3, W.m], ['down', 'down', 0.3, W.cap],
  ['booA', 'boo', 0.2, W.beard], ['booB', 'open-arms', 0.5, W.bald], ['scarf', 'scarf', 0.3, W.tail], ['film', 'film-up', 0.3, W.bucket],
  // Últimos dez lugares livres do retrato. Os joelhos dobram e os braços descem antes da impulsão.
  ['load', 'jump', 0, W.shf],
];
export const POSE = Object.fromEntries(LIST.map((q, i) => [q[0], i])), POSES = LIST.length;

const VERT = `${HEAD}
varying vec3 vMask; varying float vSh;
void main(){ ${BODY}
  float p=aPart.x, y=position.y, dress=mod(aKind.y,8.), shorts=mod(floor(aKind.y/8.),2.); vec3 S=vec3(1.,0.,0.), K=vec3(0.,1.,0.), L=vec3(0.,0.,1.), H=vec3(0.,.1,.12), m;
  if(p<.5) m=S; else if(p<1.5) m=K; else if(p<2.5||p>17.5) m=H; else if(p<3.5) m=shorts>.5&&y<.445?K:L; else if(p<4.5) m=shorts>.5?K:L; else if(p<5.5) m=L*.3; else if(p<6.5) m=S*(aPart.w>.5?.8:.95); else if(p<7.5) m=S*.5+vec3(.12,.12,.1); else if(p<9.5) m=S; else if(p<11.5) m=vec3(0.); else if(p<12.5) m=S; else if(p<13.5) m=vec3(.04); else if(p<14.5) m=mod(position.x,2.)>.5?S*1.05:vec3(.3,.4,.3); else if(p<15.5) m=H; else if(p<16.5) m=K; else m=S*.97;
  vec3 n=normalize(objectNormal); float d=max(0.,dot(n,normalize(vec3(-.35,.8,.55)))); vSh=(.5+.3*n.y*.5+.52*d)*(.66+.34*smoothstep(.1,1.25,gP.y)); vMask=m; vGlow=0.;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(gP,1.); }`;
const FRAG = 'varying vec3 vMask; varying float vSh; void main(){ gl_FragColor=vec4(vMask*clamp(vSh,0.,1.),1.); }';

export class Atlas {
  /** px: largura da textura (2048 = 64 × 128 por retrato). */
  constructor(px = 2048) { this.px = px; this.rt = null; this.canvas = null; this.back = () => { this.done = false; }; this.done = false; }
  get texture() { return this.rt?.texture || null; }
  /** Texels por metro. */
  get density() { return this.px / COLS / CELL.w; }
  /** Fotografa tudo. Pode ser chamado no meio de um quadro (onBeforeRender): guarda e devolve o alvo do desenho. */
  bake(renderer) {
    if (this.done) return; const n = POSES * VIEWS, g = nearGeo(), v4 = () => new THREE.Vector4(0, 0, 0, 0), D = Math.PI / 180;
    const U = { uClips: { value: clipTexture() }, uT: { value: 100 }, uBeat: { value: 0 }, uMosaic: { value: 0 }, uIn: { value: 2 }, uCalm: { value: 0 }, uP: { value: [v4(), v4(), v4()] }, uHole: { value: v4() }, uHoleU: { value: new THREE.Vector4(1, 0, 0, 1) }, uHole2: { value: v4() }, uCover: { value: new THREE.Vector4(1, 0, 0, -1) }, uCover2: { value: new THREE.Vector4(-1, 0, 0, 0) }, uCard: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] } };
    for (const p of U.uP.value) p.z = 1; // parados: sem o balanço de cada um
    const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false }), L = new Layer(g, mat, n, 'retrato'), M = new THREE.Matrix4(), R = new THREE.Matrix4(), Y = new THREE.Matrix4();
    for (let p = 0; p < POSES; p++) for (let a = 0; a < AZ.length; a++) for (let e = 0; e < EL.length; e++) {
      const i = p * VIEWS + a * EL.length + e, [, clip, u, q] = LIST[p], j = i * 4, N = L.A.aNow.array, O = L.A.aOld.array; L.look(i, { shirt: [1, 1, 1], skin: [1, 1, 1], leg: [1, 1, 1], trim: [1, 1, 1], hair: [1, 1, 1], ph: p * 1.3, side: 0, heat: 0, rn: (p * 0.37 + 0.13) % 1, dress: T, hip: 0.42, girth: 1.04, ...q });
      N[j] = ID[clip] + 1; N[j + 1] = u; N[j + 2] = 0; N[j + 3] = 0; O[j] = N[j]; O[j + 3] = 1; L.go(i, 0, 0, 0, 0);
      M.makeTranslation(((i % COLS) + 0.5) * CELL.w, Math.floor(i / COLS) * CELL.h + CELL.base, 0).multiply(R.makeRotationX(EL[e] * D)).multiply(Y.makeRotationY(AZ[a] * D)); L.mesh.setMatrixAt(i, M);
    }
    L.mesh.count = L.n = n; L.upload(); const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, COLS * CELL.w, ROWS * CELL.h, 0, -10, 10); scene.add(L.mesh);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(this.px, this.px / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4, colorSpace: THREE.NoColorSpace });
    const was = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.autoClear = true; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(this.rt); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.setClearColor(col, al); renderer.autoClear = auto;
    L.dispose(); mat.dispose(); releaseClips(); this.done = true; if (!this.canvas) { this.canvas = renderer.domElement; this.canvas?.addEventListener?.('webglcontextrestored', this.back); }
  }
  dispose() { this.rt?.dispose(); this.rt = null; this.done = false; this.canvas?.removeEventListener?.('webglcontextrestored', this.back); this.canvas = null; }
}
