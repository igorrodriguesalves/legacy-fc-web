// A massa da torcida: três InstancedMesh com o mesmo material (de longe, de perto e quem anda). O corpo de perto, com rosto e mãos, só existe enquanto
// a câmera está baixa e perto: watch() olha a lente do quadro anterior e passa para ele quem aparece grande na tela; na câmera de cima, ninguém.
// O corpo é articulado no shader, que lê os gestos de crowd-clips.js.
// Cada pessoa guarda o gesto atual, o anterior e a hora da troca (Layer.clip); quem decide é crowd-brain.js. O que vale para a arquibancada toda continua em uniforme:
// placas do mosaico (uMosaic), bandeirão por cima das cabeças (uCover), torcida de costas (uP.w) e o clarão da confusão (uHole).
import * as THREE from './three.js';
import { clipTexture, releaseClips, ID, CLIPS, NAMES, ROWS, FRAMES } from './crowd-clips.js';

const TAU = Math.PI * 2;
/** Partes: o que é cada vértice (aPart.x). */
const P = { shirt: 0, skin: 1, hair: 2, thigh: 3, shin: 4, shoe: 5, hat: 6, trim: 7, spin: 8, card: 9, eye: 10, mouth: 11, cape: 12, item: 13, scarf: 14, beard: 15, fore: 16, sleeve: 17, curtain: 18 };
/** Membros (aPart.y): ímpar = lado esquerdo (+x). */
const M = { body: 0, thighL: 1, shinL: 3, armL: 5, foreL: 7, foreR: 8, head: 9, free: 10, hip: 12 };
/** Bits de roupa somados ao modelo (aKind.y): bermuda, rosto pintado, camisa do clube com faixa. */
export const WEAR = { tee: 0, bare: 1, tank: 2, long: 3, rain: 4, hero: 5, shorts: 8, paint: 16, club: 32 };
export const HAT = { none: 0, cap: 1, straw: 2, bucket: 3, top: 4, hood: 5 }, CUT = { short: 0, bald: 1, long: 2, afro: 3, tail: 4, beard: 8 };

class Fig {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, part, limb, a = 0, b = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(part, limb, a, b); return this.p.length / 3 - 1; }
  /** Tubo por anéis [y, raio x, raio z?, membro?]. arc: só um arco; cap: fecha em cima; lift: ondula o anel. */
  tube(R, seg, part, limb, cx = 0, cz = 0, o = {}) {
    const rows = R.map(([y, rx, rz = rx, lb = limb], k) => {
      const a = R[Math.max(0, k - 1)], b = R[Math.min(R.length - 1, k + 1)], dy = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dy, dr) || 1, q = [];
      for (let i = 0; i < seg + (o.arc ? 1 : 0); i++) { const t = o.arc ? o.arc[0] + (o.arc[1] - o.arc[0]) * i / seg : (i + 0.5) / seg * TAU, s = Math.sin(t), c = Math.cos(t); q.push(this.v(cx + s * rx, y + (o.lift ? o.lift(k, c) : 0), cz + c * rz, s * Math.abs(dy) / l, -dr / l * Math.sign(dy || 1), c * Math.abs(dy) / l, part, lb)); } return q;
    });
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < seg; i++) { const j = o.arc ? i + 1 : (i + 1) % seg, a = rows[k], b = rows[k + 1]; this.i.push(a[i], a[j], b[i], a[j], b[j], b[i]); }
    if (o.cap) { const t = rows.at(-1), y = R.at(-1)[0] + o.cap, c = this.v(cx, y, cz, 0, 1, 0, part, R.at(-1)[3] ?? limb); for (let i = 0; i < seg; i++) this.i.push(t[i], t[(i + 1) % seg], c); }
    return this;
  }
  /** Quadrilátero com a frente voltada para a normal. uv: [a, b] de cada canto. */
  quad(q, n, part, limb, uv) {
    const e = [0, 1, 2].map((k) => q[1][k] - q[0][k]), f = [0, 1, 2].map((k) => q[2][k] - q[0][k]), d = n[0] * (e[1] * f[2] - e[2] * f[1]) + n[1] * (e[2] * f[0] - e[0] * f[2]) + n[2] * (e[0] * f[1] - e[1] * f[0]);
    const k = q.map((v, i) => this.v(...v, ...n, part, limb, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0)); if (d < 0) this.i.push(k[0], k[2], k[1], k[0], k[3], k[2]); else this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); return this;
  }
  box(x, y, z, w, h, d, part, limb, a = 0, b = 0) { const X = w / 2, Y = h / 2, Z = d / 2, uv = [[a, b], [a, b], [a, b], [a, b]], q = (A, n) => this.quad(A.map(([i, j, k]) => [x + i * X, y + j * Y, z + k * Z]), n, part, limb, uv); for (const s of [-1, 1]) { q([[-1, -1, s], [1, -1, s], [1, 1, s], [-1, 1, s]], [0, 0, s]); q([[s, -1, -1], [s, -1, 1], [s, 1, 1], [s, 1, -1]], [s, 0, 0]); q([[-1, s, -1], [1, s, -1], [1, s, 1], [-1, s, 1]], [0, s, 0]); } return this; }
  /** Chapéu: posição em (seno, 0, cosseno); medidas por modelo no shader. Anéis (aPart.z): 0 base, 1 topo, 2 ponta, 3 aba. */
  hat(seg) { const r = (id, k) => Array.from({ length: seg }, (_, i) => { const t = (i + 0.5) / seg * TAU, s = Math.sin(t), c = Math.cos(t); return this.v(s, 0, c, id === 3 || k ? 0 : s * 0.9, id === 3 || k ? 1 : id ? 0.7 : 0.2, id === 3 || k ? 0.1 : c * 0.9, P.hat, M.head, id, k); }), b = r(0, 0), t = r(1, 0), e = r(3, 1), b2 = r(0, 1), c = this.v(0, 0, 0, 0, 1, 0, P.hat, M.head, 2); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.i.push(b[i], b[j], t[i], b[j], t[j], t[i], t[i], t[j], c, b2[i], e[i], b2[j], b2[j], e[i], e[j]); } return this; }
  scarf(n) { for (let i = 0; i < n; i++) { const k = [[i / n, 1], [(i + 1) / n, 1], [(i + 1) / n, 0], [i / n, 0]].map(([a, b]) => this.v(i % 2, 0, 0, 0, 0.2, 1, P.scarf, M.free, a, b)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); } return this; }
  spin(n) { for (let k = 0; k < n; k++) { const q = [[k, 0.5 - k * 0.1], [k + 1, 0.4 - k * 0.1], [k + 1, -0.4 + k * 0.1], [k, -0.5 + k * 0.1]].map(([a, z]) => this.v(0, 0, z, 0, 1, 0, P.spin, M.free, a / n)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } return this; }
  card() { return this.quad([[-0.36, 0, 0.27], [0.36, 0, 0.27], [0.36, 0, -0.27], [-0.36, 0, -0.27]], [0, 1, 0], P.card, M.free); }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', this.p, 3], ['normal', this.n, 3], ['aPart', this.a, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(this.i); return g; }
}
/** De longe: mesma pose, poucas faces. */
function farGeo() {
  const f = new Fig(); for (const s of [1, -1]) { const o = s > 0 ? 0 : 1, x = s * 0.1; f.tube([[0.03, 0.062, 0.075, M.shinL + o], [0.44, 0.074, 0.074, M.thighL + o], [0.88, 0.112, 0.112, M.thighL + o]], 3, P.thigh, 0, x); f.tube([[0.76, 0.05], [1.13, 0.062]], 3, P.fore, M.foreL + o, s * 0.225); f.tube([[1.1, 0.07], [1.43, 0.084]], 3, P.sleeve, M.armL + o, s * 0.225); }
  f.tube([[0.8, 0.165, 0.13], [1.26, 0.205, 0.145], [1.43, 0.13, 0.1]], 5, P.shirt, M.body, 0, 0, { cap: 0.05 }); f.tube([[1.47, 0.07], [1.6, 0.158], [1.75, 0.152]], 5, P.skin, M.head); f.tube([[1.7, 0.168], [1.79, 0.146]], 5, P.hair, M.head, 0, -0.012, { cap: 0.06, lift: (k, c) => (k ? 0 : c * 0.07) }); return f.hat(5).scarf(3).spin(2).card().build();
}
/** Qualidade baixa: a mesma gente, com metade das faces. */
function liteGeo() {
  const f = new Fig(); for (const s of [1, -1]) { const o = s > 0 ? 0 : 1, a = s * 0.225, L = (p, l, y0, y1, w) => f.quad([[a - w, y0, 0], [a + w, y0, 0], [a + w, y1, 0], [a - w, y1, 0]], [0, 0, 1], p, l); f.tube([[0.03, 0.07, 0.08, M.shinL + o], [0.44, 0.08, 0.08, M.thighL + o], [0.88, 0.115, 0.115, M.thighL + o]], 3, P.thigh, 0, s * 0.1); L(P.fore, M.foreL + o, 0.75, 1.13, 0.06); L(P.sleeve, M.armL + o, 1.1, 1.42, 0.078); }
  f.tube([[0.8, 0.17, 0.13], [1.3, 0.21, 0.145]], 5, P.shirt, M.body, 0, 0, { cap: 0.16 }); f.tube([[1.47, 0.12], [1.72, 0.17]], 5, P.skin, M.head);
  const k = f.p.length / 3; f.tube([[1.69, 0.182], [1.8, 0.15]], 5, P.hair, M.head, 0, -0.01, { cap: 0.03, lift: (r, c) => (r ? 0 : c * 0.05) }); for (let i = k; i < f.p.length / 3; i++) f.a[i * 4 + 2] = 1; /* cabelo, boné ou careca: só muda a cor */ return f.card().build();
}
/** De perto: rosto, tênis, mãos, corte de cabelo, faixa da camisa e o que a pessoa segura. */
function nearGeo() {
  const f = new Fig(); for (const s of [1, -1]) {
    const o = s > 0 ? 0 : 1, x = s * 0.098, a = s * 0.225; f.tube([[0.45, 0.072], [0.66, 0.092], [0.9, 0.105]], 5, P.thigh, M.thighL + o, x); f.tube([[0.07, 0.046], [0.3, 0.069], [0.47, 0.067]], 5, P.shin, M.shinL + o, x); f.box(x, 0.045, 0.045, 0.105, 0.09, 0.25, P.shoe, M.shinL + o);
    f.tube([[1.1, 0.08], [1.37, 0.09]], 5, P.sleeve, M.armL + o, a, 0, { cap: 0.05 }); f.tube([[1.115, 0.084], [1.152, 0.086]], 5, P.trim, M.armL + o, a); f.tube([[0.86, 0.043], [1.14, 0.06]], 5, P.fore, M.foreL + o, a); f.tube([[0.755, 0.03], [0.81, 0.052], [0.87, 0.044]], 5, P.skin, M.foreL + o, a);
  }
  f.tube([[0.76, 0.11, 0.095], [0.93, 0.166, 0.128]], 7, P.thigh, M.hip); f.tube([[0.87, 0.163, 0.126], [1.06, 0.162, 0.122], [1.28, 0.197, 0.13], [1.385, 0.182, 0.112], [1.44, 0.1, 0.08]], 8, P.shirt, M.body, 0, 0, { cap: 0.02 }); f.tube([[1.16, 0.18, 0.132], [1.245, 0.196, 0.137]], 8, P.trim, M.body);
  f.tube([[1.41, 0.064], [1.53, 0.062]], 5, P.skin, M.body, 0, -0.005); f.tube([[1.5, 0.055], [1.54, 0.112, 0.115], [1.64, 0.15, 0.155], [1.755, 0.136, 0.14]], 8, P.skin, M.head, 0, 0, { cap: 0.06 });
  f.tube([[1.665, 0.158, 0.162], [1.765, 0.152, 0.155], [1.83, 0.09, 0.092]], 8, P.hair, M.head, 0, -0.008, { cap: 0.018, lift: (k, c) => (k ? 0 : c * 0.09) }); f.tube([[1.37, 0.15, 0.13], [1.55, 0.168, 0.165], [1.7, 0.16, 0.162]], 5, P.curtain, M.head, 0, -0.012, { arc: [Math.PI * 0.42, Math.PI * 1.58] }); f.tube([[1.5, 0.075, 0.09], [1.6, 0.145, 0.153]], 5, P.beard, M.head, 0, 0, { arc: [-1.35, 1.35] });
  const lid = [[0, 0], [0, 0], [0, 1], [0, 1]], F = [0, 0, 1]; for (const s of [-1, 1]) f.quad([[s * 0.055 - 0.018, 1.655, 0.15], [s * 0.055 + 0.018, 1.655, 0.15], [s * 0.055 + 0.018, 1.695, 0.15], [s * 0.055 - 0.018, 1.695, 0.15]], F, P.eye, M.head, lid); f.quad([[-0.034, 1.588, 0.15], [0.034, 1.588, 0.15], [0.034, 1.6, 0.15], [-0.034, 1.6, 0.15]], F, P.mouth, M.head, lid);
  { const a = f.v(-0.022, 1.622, 0.144, -0.6, 0, 0.8, P.skin, M.head), b = f.v(0.022, 1.622, 0.144, 0.6, 0, 0.8, P.skin, M.head), c = f.v(0, 1.668, 0.15, 0, 0.3, 1, P.skin, M.head), d = f.v(0, 1.625, 0.178, 0, 0, 1, P.skin, M.head); f.i.push(a, d, c, d, b, c, a, b, d); }
  f.tube([[0.6, 0.35, 0.29], [1.0, 0.29, 0.24], [1.34, 0.235, 0.17], [1.45, 0.09, 0.09]], 7, P.cape, M.body);
  // O que a mão direita segura, a partir da palma: [item, x, y, z, larg., alt., fundo, tom]. −y aponta para onde a mão aponta; +z é o lado de cima quando o antebraço está na horizontal.
  const x = -0.225, y = 0.79, q = (k, c, n, L) => f.quad(L.map(([i, j, l]) => [x + i, y + j, l]), n, P.item, M.foreR, L.map(() => [k, c])); for (const [k, X, Y, Z, w, h, d, c] of [[1, 0, -0.03, 0.05, 0.078, 0.012, 0.15, 0.1], [2, 0.01, -0.03, 0.03, 0.05, 0.13, 0.17, 0.3], [3, 0, 0, 0.09, 0.075, 0.075, 0.14, 0.75], [4, 0, 0, 0.09, 0.11, 0.09, 0.16, 0.45], [7, 0, -0.13, 0, 0.06, 0.13, 0.03, 0.5]]) f.box(x + X, y + Y, Z, w, h, d, P.item, M.foreR, k, c);
  q(1, 0.9, [0, 1, 0], [[-0.033, -0.022, -0.016], [0.033, -0.022, -0.016], [0.033, -0.022, 0.116], [-0.033, -0.022, 0.116]]); q(2, 0.6, [1, 0, 0], [[0.01, -0.06, -0.05], [0.01, -0.24, -0.05], [0.01, -0.24, -0.035], [0.01, -0.06, -0.035]]); for (const [k, h] of [[3, 0.162], [4, 0.175]]) q(k, 1, [0, 0, 1], [[-0.05, -0.045, h], [0.05, -0.045, h], [0.05, 0.045, h], [-0.05, 0.045, h]]);
  q(8, 0.65, F, [[-0.03, 0, 0.03], [0.03, 0, 0.03], [0.004, -0.13, 0.01], [-0.004, -0.13, 0.01]]); q(9, 0.6, F, [[-0.008, 0.02, 0], [0.008, 0.02, 0], [0.008, -0.42, 0], [-0.008, -0.42, 0]]); q(9, 0.2, [1, 0, 0], [[0, -0.4, 0], [0, -0.4, -0.3], [0, -0.2, -0.3], [0, -0.2, 0]]);
  return f.hat(7).scarf(7).spin(3).card().build();
}

const HEAD = `
attribute vec4 aPart; attribute vec4 aTint; attribute vec4 aAnim; attribute vec4 aKind; attribute vec4 aBody; attribute vec4 aNow; attribute vec4 aOld; attribute vec4 aGo;
uniform sampler2D uClips; uniform float uT; uniform float uBeat; uniform float uMosaic; uniform float uIn; uniform float uCalm; uniform vec4 uP[3]; uniform vec4 uHole; uniform vec4 uHoleU; uniform vec4 uHole2; uniform vec4 uCover; uniform vec4 uCover2; uniform vec3 uCard[3];
varying float vGlow; vec3 gP; float gK;
vec3 rx(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(q.x,q.y*c+q.z*s,q.z*c-q.y*s); }
vec3 ry(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s); }
vec3 rz(vec3 q,float a){ float c=cos(a), s=sin(a); return vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z); }
vec3 unp(float f){ vec3 c=vec3(floor(f/65536.),mod(floor(f/256.),256.),mod(f,256.))/255.; return c*c; }
float has(float r,float x){ return smoothstep(r-.05,r+.05,x*1.1-.05); }
// Um gesto: número (negativo = espelhado), fase e velocidade. Velocidade negativa toca uma vez; de 100 para cima, anda com a batida.
vec4 chan(vec3 q,float row){ float m=q.x<0.?-1.:1., id=abs(q.x)-1., v=q.z, u=v<0.?clamp(q.y-uT*v,0.,1.):v>=99.?fract(uBeat*(v-100.)+q.y):fract(uT*v+q.y); if(m<0.&&row<1.5) row=1.-row;
  vec4 c=textureLod(uClips,vec2((u*${FRAMES}.+.5)/${FRAMES + 1}.,(id*${ROWS}.+row+.5)/${(NAMES.length * ROWS).toFixed(1)}),0.); if(m<0.&&row>1.5){ if(row<2.5) c=c.zwxy; else if(row<4.5) c.yz=-c.yz; else c.xy=-c.xy; } return c; }
vec4 pose(float row){ vec4 a=chan(aNow.xyz,row); if(gK<1.) a=mix(chan(aOld.xyz,row),a,gK); return a; }
/** Braço: q a partir do ombro, x para fora; w = 0 gira só a direção. */
vec3 arm(vec3 q,vec4 A,float fore,float w){ if(fore>.5){ q.y+=.27*w; q=ry(rx(q,A.w),-A.z); q.y-=.27*w; } return rx(rz(q,A.y),A.x); }
vec3 trunk(vec3 q,vec4 T,float w){ q.y-=.88*w; q=rx(rz(ry(q,T.z),-T.y),-T.x); q.y+=.88*w; return q; }
`;
// Corpo inteiro num passo só, posição e normal juntas. aAnim = fase, grupo (0 mandante, 1 visitante, 2 organizada), calor do setor, sorteio.
// aKind = chapéu (HAT), roupa (WEAR), placa (0 nada, 1..3 cor), cabelo (CUT). aBody = largura, altura do quadril sentado, tipo (0 homem, 1 mulher, -1 criança), giro próprio.
// aGo = desvio ao longo do degrau: de, até, início, 1/duração (acima de 40 = fora do lugar).
const BODY = `
vec3 objectNormal=normal; gP=position; {
  int sd=int(aAnim.y+.5); float part=aPart.x, l=aPart.y, s=mod(l,2.)>.5?1.:-1., rn=aAnim.w, r2=fract(rn*7.31), r3=fract(rn*23.7), ph=aAnim.x; vec3 p=gP, n=objectNormal;
  float go=aGo.w>0.?mix(aGo.x,aGo.y,clamp((uT-aGo.z)*aGo.w,0.,1.)):aGo.y, dress=mod(aKind.y,8.), hs=mod(aKind.w,8.); bool gone=go>40.; gK=clamp((uT-aNow.w)*aOld.w,0.,1.); gK=gK*gK*(3.-2.*gK);
  // Partes que só alguns têm.
  if(part>17.5) gone=gone||hs<1.5||(hs>2.5&&hs<3.5); else if(part>14.5&&part<15.5) gone=gone||aKind.w<7.5; else if(part>11.5&&part<12.5) gone=gone||dress<3.5; else if(part>5.5&&part<6.5) gone=gone||aKind.x<.5; else if(part>6.5&&part<7.5) gone=gone||aKind.y<31.5; else if(part>1.5&&part<2.5&&aPart.z<.5) gone=gone||(hs>.5&&hs<1.5)||aKind.x>3.5;
  if((part>7.5&&part<8.5)||(part>12.5&&part<14.5)){ float it=chan(gK>.4?aNow.xyz:aOld.xyz,5.).w; gone=gone||abs(it-(part<8.5?6.:part>13.5?5.:aPart.z))>.5; }
  if(part>8.5&&part<9.5) gone=gone||uMosaic<.01||aKind.z<.5; if(aAnim.w>uIn) gone=true;
  if(gone) p=vec3(0.,-60.,0.); else {
    vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float sc=length(instanceMatrix[0].xyz);
    // Clarão da confusão: cada um escorrega de lado no próprio degrau, e quem ficou na borda empurra. uHole = x, z, meia-largura, quanto; uHoleU = eixo da fileira e normal; uHole2 = profundidade, briga, meio.
    vec2 hq=ip.xz-uHole.xy; float al=dot(hq,uHoleU.xy), dp=dot(hq,uHoleU.zw)-uHole2.z, sg=al<0.?-1.:1., R=uHole.z, F=max(.01,R*3.4), k=uHole.w<.001?0.:smoothstep(0.,1.,uHole.w*1.5-r2*.5)*(1.-smoothstep(uHole2.x,uHole2.x+.6,abs(dp))), mv=k*R*max(0.,1.-abs(al)/F)*sg, na=abs(al+mv), fight=k*uHole2.y*(1.-smoothstep(R+.7,R+2.4,na)), back=has(fract(rn*11.9),uP[sd].w)*step(r3,.62), spin=3.1416*back-sg*(1.35-.3*r2)*max(fight,k*.55*(1.-smoothstep(R+2.,R+4.5,na))*step(.3,r3));
    float cov=step(uCover.x,ip.x)*step(ip.x,uCover.y)*step(ip.z,uCover.z+.3)*step(uCover.w,ip.z)*step((uCover.z-ip.z)/max(.01,uCover.z-uCover.w),1.)*step(1.-uCover2.x,(uCover.z-ip.z)/max(.01,uCover.z-uCover.w)), mos=aKind.z>.5?clamp(uMosaic*1.7-fract(ip.x*.045+.5)*.7,0.,1.):0.;
    float busy=max(cov,mos), still=uP[sd].z, girl=max(0.,aBody.z), kid=max(0.,-aBody.z); vec4 B=pose(4.), T=(l>.5&&l<4.5)||l>11.5?vec4(0.):pose(3.); float air=max(0.,B.x)*uCalm*(1.-cov)*(1.-fight)+min(0.,B.x), sit=B.w*(1.-busy);
    T.xy+=vec2(.03*sin(uT*1.1+ph*2.),.025*sin(uT*.83+ph)+uP[sd].x*(.65+.5*r2)*(1.-busy))*(1.-still)+vec2(r2-.5,r3-.5)*.07; T.x+=fight*(.12+.2*max(0.,sin(uT*7.*uCalm+ph)))*uCalm;
    if(part>5.5&&part<6.5){ int h=int(aKind.x+.5); vec4 H=h==1?vec4(.115,.8,.29,.03):h==2?vec4(.13,.78,.335,.01):h==3?vec4(.1,.86,.235,.07):h==4?vec4(.33,1.04,.265,0.):vec4(.15,.86,.18,.3); float id=aPart.z, fr=smoothstep(.1,.75,p.z), rad=id<.5?.163:id<1.5?.163*H.y:id<2.5?0.:h==1?mix(.165,H.z,fr):H.z;
      float yy=1.712+(id>.5&&id<2.5?H.x+(id>1.5?.015:0.):0.); if(id>2.5) yy-=H.w*(h==1?fr:h==5?1.-smoothstep(-.1,.4,p.z):1.); p=vec3(p.x*rad*(h==1&&id>2.5?1.-.22*fr:1.),yy,p.z*rad-.004); }
    else if((part>1.5&&part<2.5)||part>17.5){ if(hs>2.5&&hs<3.5){ vec3 c=vec3(0.,1.7,-.02); p=c+(p-c)*vec3(1.42,p.y>1.7?1.5:1.08,1.42); } if(aKind.x>.5&&aPart.z<.5) p.y=min(p.y,1.745); if(part>17.5&&hs>3.5&&p.y<1.6){ p.x*=.32; p.z=p.z*.5-.13; } }
    else if(part>9.5&&part<10.5) p.y=mix(1.675,p.y,step(.05,fract(uT*.21+ph)));
    else if(part>10.5&&part<11.5){ float m=pose(5.).z; p.y=1.594+(aPart.w-.5)*(.012+.085*m)-.022*m; p.x*=1.-.12*m; }
    if(l>8.5&&l<9.5){ // cabeça
      vec4 E=pose(5.); float hp=T.w+.05*sin(uT*.9+ph*3.)*(1.-still), hy=E.x+.12*sin(uT*.61+ph)*(1.-still); vec3 q=(p-vec3(0.,1.48,0.))*(1.+.24*kid); p=trunk(ry(rz(rx(q,-hp),-E.y),hy)+vec3(0.,1.48,0.),T,1.); n=trunk(ry(rz(rx(n,-hp),-E.y),hy),T,0.);
    } else if(l>4.5&&l<10.5){ // braços e o que sai das mãos
      vec4 Al=vec4(0.), Ar=vec4(0.), Mo=vec4(3.02,.12,0.,.1), Co=vec4(2.75+.12*sin(uT*2.6+ip.x*1.3),.14,.1,.35), Fi=vec4(1.42+.3*sin(uT*8.*uCalm+ph),.1,.3,.35), jit=vec4(r2-.5,r3-.5,0.,rn-.5)*vec4(.16,.12,0.,.14); bool two=part>13.5&&part<14.5;
      if(s>0.||two) Al=mix(mix(mix(pose(0.)+jit,Co,cov),Mo,mos),Fi,fight); if(s<0.||two) Ar=mix(mix(mix(pose(1.)-jit*.8,Co,cov),Mo,mos),Fi,fight); vec4 A=s>0.?Al:Ar; vec3 sh=vec3(.225+(aBody.x-1.)*.17-.02*girl,1.39,0.);
      if(l<8.5){ float fo=step(6.5,l); vec3 q=vec3((p.x-s*.225)*s,p.y-1.39,p.z), m=vec3(n.x*s,n.yz); q.xz*=mix(1.,aBody.x,.6)*(1.-.14*girl); q=arm(q,A,fo,1.)+sh; m=arm(m,A,fo,0.); p=trunk(vec3(q.x*s,q.yz),T,1.); n=trunk(vec3(m.x*s,m.yz),T,0.); }
      else if(two){ vec3 a=arm(vec3(0.,-.6,0.),Ar,1.,1.)+sh, b=arm(vec3(0.,-.6,0.),Al,1.,1.)+sh; a.x=-a.x; float u=aPart.z*1.5-.25, c=clamp(u,0.,1.), o=u-c; p=mix(a,b,c); p.x+=sign(o)*.05; p.y-=abs(o)*1.15+aPart.w*.17+.06*sin(c*3.1416); p.z+=.03+.035*sin(aPart.z*11.-uT*7.+ph); p=trunk(p,T,1.); }
      else if(part>8.5){ p=mix(vec3(0.,1.2,0.),vec3(p.x*1.2,2.2-p.z*1.3+.035*sin(uT*2.+ip.x*.6),.12+p.z*.8),step(.01,mos)); n=vec3(0.,.35,1.); }
      else { vec3 h=arm(vec3(0.,-.62,0.),Ar,1.,1.)+sh; h.x=-h.x; float u=aPart.z, b=uT*12.*uCalm+ph-u*1.5; p=trunk(h,T,1.)+vec3(cos(b),.12+.14*sin(b*3.),sin(b))*u*.85+vec3(-sin(b)*.2,.46,cos(b)*.2)*position.z; }
    } else if(l>.5&&l<4.5){ // pernas
      vec4 G=pose(2.); G=mix(G,vec4(0.,.05,0.,.05),busy*B.w); float hi=s>0.?G.x:G.z, kn=s>0.?G.y:G.w; vec3 q=p-vec3(s*.1,.88,0.); q.xz*=mix(1.,aBody.x,.5); if(l>2.5){ q.y+=.44; q=rx(q,-kn); n=rx(n,-kn); q.y-=.44; } q.x+=s*-q.y*(.05+.03*r2+.1*sit); q=rx(q,hi); n=rx(n,hi); p=q+vec3(s*.1*(1.+.12*girl),.88,0.);
    } else { // tronco e quadril
      float chest=step(l,.5)*step(0.,n.z); if(l<.5&&part<11.) p.x*=1.-.13*girl*(1.-smoothstep(0.,.2,abs(p.y-1.06)))-.07*girl*smoothstep(1.2,1.4,p.y); if(l>11.5) p.x*=1.+.09*girl; if(part<11.) p.z+=chest*(.028*girl*(1.-smoothstep(0.,.09,abs(p.y-1.27)))+max(0.,aBody.x-1.05)*.22*(1.-smoothstep(0.,.22,abs(p.y-1.03)))); p.xz*=aBody.x;
      if(part>11.5&&part<12.5){ p.z=mix(p.z,min(p.z,-.03)*(1.15+.3*(1.34-p.y)),step(4.5,dress)); p.xz*=1.+.05*sin(p.y*9.+uT*4.+ph)*(1.-smoothstep(.6,1.3,p.y)); if(p.y<.9) p.y+=.14*sit; } if(l<11.5){ p=trunk(p,T,1.); n=trunk(n,T,0.); }
    }
    p.y+=air+sit*(aBody.y-.88); p.x+=B.y*uCalm*(1.-fight); float yaw=B.z*(1.-busy)*(1.-fight)+aBody.w*(1.-.7*mos)+spin; p=ry(p,yaw); n=ry(n,yaw);
    p.x+=go/sc; p.z+=.2*smoothstep(.05,.4,abs(go)); p+=(vec3(uHoleU.x*mv,0.,uHoleU.y*mv)*mat3(instanceMatrix))/(sc*sc);
  }
  gP=p; objectNormal=n;
}`;
const COLOR = `#include <color_vertex>
{ float p=aPart.x, y=position.y, dress=mod(aKind.y,8.), extra=floor(aKind.y/8.), shorts=mod(extra,2.), paint=mod(floor(extra/2.),2.); vec3 shirt=vColor.xyz, skin=unp(aTint.x), leg=unp(aTint.y), trim=unp(aTint.z), hair=unp(aTint.w); vGlow=0.; float ao=.74+.26*smoothstep(.1,1.25,y); bool bare=dress>.5&&dress<1.5;
  if(p<.5) vColor.xyz=(bare?skin:shirt)*ao; else if(p<1.5){ vColor.xyz=skin; if(paint>.5&&aPart.y>8.5) vColor.xyz=mix(skin,position.x>0.?shirt:trim,.86); } else if(p<2.5||p>17.5) vColor.xyz=p<2.5&&aPart.z>.5?(aKind.x>.5?trim:mod(aKind.w,8.)>.5&&mod(aKind.w,8.)<1.5?skin:hair):hair; else if(p<3.5) vColor.xyz=(shorts>.5&&y<.445?skin:leg)*ao; else if(p<4.5) vColor.xyz=(shorts>.5?skin:leg)*ao; else if(p<5.5) vColor.xyz=fract(aAnim.w*97.)>.72?trim*.9:vec3(.05,.05,.055);
  else if(p<6.5) vColor.xyz=trim*(aPart.w>.5?.88:1.); else if(p<7.5) vColor.xyz=trim*ao; else if(p<8.5){ vColor.xyz=shirt; vGlow=.3; } else if(p<9.5){ vColor.xyz=aKind.z<1.5?uCard[0]:aKind.z<2.5?uCard[1]:uCard[2]; vGlow=.32; } else if(p<10.5) vColor.xyz=vec3(.012,.01,.01); else if(p<11.5) vColor.xyz=vec3(.13,.018,.016); else if(p<12.5){ vColor.xyz=trim*ao; vGlow=dress<4.5?.2:0.; }
  else if(p<13.5){ float k=aPart.z, c=aPart.w, q=fract(aAnim.w*31.); vColor.xyz=k<1.5?(c>.5?vec3(.2,.42,.62):vec3(.02)):k<2.5?(c>.5?vec3(.6):vec3(.045,.04,.04)):k<3.5?(c>.9?vec3(.95,.93,.86):vec3(.86,.55,.1)):k<4.5?(c>.9?vec3(.95,.9,.68):vec3(.72,.07,.05)):k<7.5?(c>.7?vec3(.75,.55,.3):q<.33?vec3(.9,.2,.3):q<.66?vec3(.5,.2,.03):vec3(.35,.8,.3)):k<8.5?vec3(.85,.8,.66):(c<.5?mix(trim,shirt,step(.5,q)):vec3(.62,.42,.16)); vGlow=k<1.5&&c>.5?.9:.12; }
  else if(p<14.5){ vColor.xyz=position.x>.5?trim:bare?hair:shirt; vGlow=.14; } else if(p<15.5) vColor.xyz=hair*1.1; else if(p<16.5) vColor.xyz=dress>2.5&&dress<4.5?shirt*.95:skin; else vColor.xyz=(dress>.5&&dress<2.5?skin:shirt)*.97; }`;

const pk = (c) => { const q = (v) => Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, v)) * 255))); return q(c[0]) * 65536 + q(c[1]) * 256 + q(c[2]); };
/** Altura da pessoa, em fração da tela, a partir da qual ela ganha rosto; e a que faz perder. */
const BIG = 0.115, SMALL = 0.095, TOP = 9;   // acima de TOP é câmera de cima: ninguém tem corpo de perto
/** Teto da massa em triângulos: a de um clássico na arena. Estádio maior que isso (100 mil lugares) usa o corpo leve em quem está longe. */
const BUDGET = 310e3;
const ATTR = ['aTint', 'aAnim', 'aKind', 'aBody', 'aNow', 'aOld', 'aGo'], HIDE = 99;

/** Uma camada de gente: mesma pose e mesmo material, geometria própria. */
class Layer {
  constructor(geo, mat, max, name) {
    this.max = max; this.n = 0; this.A = {}; for (const k of ATTR) { const a = this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); if (k === 'aNow' || k === 'aOld' || k === 'aGo') a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, max); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.name = name; this.dirty = this.moved = false;
  }
  /** Em pé em (x, y, z), virado para ry, na escala s. */
  place(i, x, y, z, ry, s) { const a = this.mesh.instanceMatrix.array, k = i * 16, c = Math.cos(ry) * s, q = Math.sin(ry) * s; a[k] = c; a[k + 1] = 0; a[k + 2] = -q; a[k + 3] = 0; a[k + 4] = 0; a[k + 5] = s; a[k + 6] = 0; a[k + 7] = 0; a[k + 8] = q; a[k + 9] = 0; a[k + 10] = c; a[k + 11] = 0; a[k + 12] = x; a[k + 13] = y; a[k + 14] = z; a[k + 15] = 1; }
  /** q: { shirt, skin, leg, trim, hair (cores lineares), ph, side, heat, rn, hat, dress, card, cut, girth, hip, body, yaw }. */
  look(i, q) {
    const c = this.mesh.instanceColor.array, k = i * 3, j = i * 4, { aTint: T, aAnim: N, aKind: K, aBody: B } = this.A; const m = q.dim ?? 1; c[k] = q.shirt[0] * m; c[k + 1] = q.shirt[1] * m; c[k + 2] = q.shirt[2] * m; let a = T.array; a[j] = pk(q.skin); a[j + 1] = pk(q.leg); a[j + 2] = pk(q.trim); a[j + 3] = pk(q.hair); a = N.array; a[j] = q.ph; a[j + 1] = q.side; a[j + 2] = q.heat; a[j + 3] = q.rn;
    a = K.array; a[j] = q.hat || 0; a[j + 1] = q.dress || 0; a[j + 2] = q.card || 0; a[j + 3] = q.cut || 0; a = B.array; a[j] = q.girth || 1; a[j + 1] = q.hip || 0.3; a[j + 2] = q.body || 0; a[j + 3] = q.yaw || 0;
  }
  /** Começa um gesto. fade: segundos de passagem; sp: velocidade; ph: fase (nos que andam com a batida, adiantamento). */
  clip(i, id, mirror, t, fade, sp = 1, ph = 0) {
    const N = this.A.aNow.array, O = this.A.aOld.array, j = i * 4, q = CLIPS[id]; O[j] = N[j] || 1; O[j + 1] = N[j + 1]; O[j + 2] = N[j + 2]; O[j + 3] = 1 / Math.max(0.02, fade); N[j] = mirror ? -id - 1 : id + 1; N[j + 2] = q.beats ? q.k : q.k * sp; N[j + 1] = q.once ? t * q.k * sp : ph; N[j + 3] = t; this.dirty = true;
  }
  /** Desvio ao longo do degrau, em unidades de cena. */
  go(i, from, to, t, dur) { const a = this.A.aGo.array, j = i * 4; a[j] = from; a[j + 1] = to; a[j + 2] = t; a[j + 3] = dur > 0 ? 1 / dur : 0; this.moved = true; }
  hide(i) { this.go(i, HIDE, HIDE, 0, 0); }
  show(i) { this.go(i, 0, 0, 0, 0); }
  upload() { for (const k of ATTR) { this.A[k].clearUpdateRanges(); this.A[k].needsUpdate = true; } this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; this.dirty = this.moved = false; }
  /** Manda para a GPU só quem existe, não a reserva inteira. */
  _send(k) { const a = this.A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(this.n, this.mesh.count) * 4); a.needsUpdate = true; }
  flush() { if (this.dirty) { this._send('aNow'); this._send('aOld'); this.dirty = false; } if (this.moved) { this._send('aGo'); this.moved = false; } }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}

export class Mass {
  constructor(max, near = 360, walk = 72) {
    const v4 = () => new THREE.Vector4(0, 0, 0, 0); this.max = max; this.full = 0; this.density = 1;
    this.U = { uClips: { value: clipTexture() }, uT: { value: 0 }, uBeat: { value: 0 }, uMosaic: { value: 0 }, uIn: { value: 2 } /* na proporção real, quem já entrou na camada de perto (crowd-real.js) */, uCalm: { value: 1 }, uP: { value: [v4(), v4(), v4()] }, uHole: { value: v4() }, uHoleU: { value: new THREE.Vector4(1, 0, 0, 1) }, uHole2: { value: v4() }, uCover: { value: new THREE.Vector4(1, 0, 0, -1) }, uCover2: { value: new THREE.Vector4(-1, 0, 0, 0) }, uCard: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color('#f4f1e8')] } };
    this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = HEAD + s.vertexShader.replace('#include <color_vertex>', COLOR).replace('#include <beginnormal_vertex>', BODY).replace('#include <begin_vertex>', 'vec3 transformed=gP;'); s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow;'); }; this.mat.customProgramCacheKey = () => 'atm-mass';
    const g = nearGeo(), f = farGeo(); this.bodyLite = liteGeo(); this.bodyNear = g.clone(); this.bodyFar = f.clone(); this.far = new Layer(f, this.mat, max, 'torcida'); this.near = new Layer(g, this.mat, near, 'torcida-perto'); this.walk = new Layer(this.bodyFar, this.mat, walk, 'torcida-andando'); for (const k of ATTR) { this.bodyNear.setAttribute(k, this.walk.A[k]); this.bodyLite.setAttribute(k, this.far.A[k]); } this.bodyFull = f;
    this.cap = near; this.high = false; this.force = false; this.cam = { on: false, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, k: 1, cone: 0 }; this.was = { ...this.cam, x: 1e6 }; const see = (r, s, c) => { if (!c.isPerspectiveCamera) return; const q = this.cam, m = c.matrixWorld.elements, t = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1), a = Math.max(1, c.aspect || 1); q.on = true; q.x = m[12]; q.y = m[13]; q.z = m[14]; q.fx = -m[8]; q.fy = -m[9]; q.fz = -m[10]; q.k = 0.5 / t; q.cone = 1 / Math.sqrt(1 + (t * t) * (1 + a * a) * 1.2); }; this.far.mesh.onBeforeRender = this.near.mesh.onBeforeRender = see; this.walk.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Group(); this.mesh.name = 'massa'; this.mesh.count = 0; this.mesh.add(this.far.mesh, this.near.mesh, this.walk.mesh); this.lay = []; this.slot = new Uint16Array(max + near);
  }
  /** Reparte n pessoas entre perto e longe: rank(i) menor = mais perto da câmera; 1e9 = longe. Sem rank, todo mundo é de longe. */
  begin(n, rank) {
    n = this.full = Math.min(n, this.max); const cap = rank ? Math.min(n, this.near.max, this.cap) : 0, L = this.lay; L.length = n; let lim = -1; if (cap) { const D = this.D && this.D.length >= n ? this.D : (this.D = new Float32Array(this.max)); let k = 0; for (let i = 0; i < n; i++) if ((D[i] = rank(i)) < 1e8) k++; lim = k <= cap ? 1e8 : D.slice(0, n).sort()[cap - 1]; }
    this.near.n = this.far.n = 0; for (let i = 0; i < n; i++) { const q = L[i] = lim >= 0 && this.D[i] <= lim && this.near.n < cap ? this.near : this.far; this.slot[i] = q.n++; } return n;
  }
  /** Muda quem tem o corpo de perto sem trocar nada em ninguém: os dados de cada um passam de uma camada para a outra. */
  relod(rank) {
    const n = this.full; if (!n) return; const lay = this.lay.slice(), slot = this.slot.slice(0, n), copy = (L) => ({ c: L.mesh.instanceColor.array.slice(0, L.n * 3), m: L.mesh.instanceMatrix.array.slice(0, L.n * 16), A: ATTR.map((k) => L.A[k].array.slice(0, L.n * 4)) }), S = new Map([[this.near, copy(this.near)], [this.far, copy(this.far)]]); this.begin(n, rank);
    for (let i = 0; i < n; i++) { const q = S.get(lay[i]), a = slot[i], L = this.lay[i], b = this.slot[i]; L.mesh.instanceColor.array.set(q.c.subarray(a * 3, a * 3 + 3), b * 3); L.mesh.instanceMatrix.array.set(q.m.subarray(a * 16, a * 16 + 16), b * 16); ATTR.forEach((k, j) => L.A[k].array.set(q.A[j].subarray(a * 4, a * 4 + 4), b * 4)); } this.near.upload(); this.far.upload(); this.setDensity(this.density);
  }
  /** Um corpo de perto custa quatro de longe: só para quem aparece grande. P: posições; chamado a cada passo, só trabalha quando a câmera muda de lugar. */
  watch(P) {
    const c = this.cam, w = this.was; if (!c.on || !this.full) return; const dx = c.x - w.x, dy = c.y - w.y, dz = c.z - w.z; if (!this.force && dx * dx + dy * dy + dz * dz < 1.4 && c.fx * w.fx + c.fy * w.fy + c.fz * w.fz > 0.985 && Math.abs(c.k - w.k) < 0.06 * w.k) return; this.force = false; Object.assign(w, c);
    const lim = this.near.n || this.high ? SMALL : BIG, far = c.k * 1.9 / lim, cone = c.cone; let any = false; const rank = (i) => { const p = P[i], X = p.x - c.x, Y = p.y + 1 - c.y, Z = p.z - c.z, d = Math.sqrt(X * X + Y * Y + Z * Z); if (d > far) return 1e9; if ((X * c.fx + Y * c.fy + Z * c.fz) < cone * d && d > 2.5) return 1e9; any = true; return d; };
    if (this.cap > 0 && c.y < TOP) { let near = 1e9; for (let i = 0; i < this.full; i++) near = Math.min(near, rank(i)); any = near < 1e8; } if (any || this.near.n) this.relod(any ? rank : null); this._walkBody(any);
  }
  /** Quem anda troca de corpo junto com a massa. */
  _walkBody(high) { if (this.high === high) return; this.high = high; this.walk.mesh.geometry = high ? this.bodyNear : this.bodyFar; }
  /** near: quantas pessoas de perto no máximo (0 desliga); lite: corpo com metade das faces. A lotação é da simulação e não muda com a qualidade. */
  setQuality({ near = this.near.max, lite = false } = {}) { this.cap = Math.max(0, Math.min(this.near.max, Math.round(near))); this.lite = lite; this._farBody(); this.force = true; }
  _farBody() { const g = this.lite || this.full * this.bodyFull.index.count / 3 > BUDGET ? this.bodyLite : this.bodyFull; if (this.far.mesh.geometry !== g) this.far.mesh.geometry = g; }
  upload(home) { this._farBody(); this.near.upload(); this.far.upload(); this.U.uCard.value[0].setRGB(...home[0]); this.U.uCard.value[1].setRGB(...home[1]); this.setDensity(this.density); }
  setDensity(k) { this.density = k; for (const q of [this.far, this.near]) { q.mesh.count = Math.round(q.n * k); q.mesh.visible = q.mesh.count > 0; } this.mesh.count = this.far.mesh.count + this.near.mesh.count; }
  flush() { this.near.flush(); this.far.flush(); }
  dispose() { this.far.dispose(); this.near.dispose(); this.walk.dispose(); this.bodyNear.dispose(); this.bodyFar.dispose(); this.bodyLite.dispose(); this.bodyFull.dispose(); this.mat.dispose(); releaseClips(); this.mesh.removeFromParent(); }
}
export { ID, CLIPS };
// Para o retrato da torcida de longe (crowd-atlas.js): o mesmo corpo e as mesmas poses.
export { HEAD, BODY, Layer, nearGeo };
