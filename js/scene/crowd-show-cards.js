// Festa da arquibancada: o mosaico. Cada torcedor da maquete vale por dezenas, então cada um levanta um quadro de cartões (sub × sub) que encosta no do vizinho
// e fecha um desenho pela arquibancada inteira. Os cartões sobem em onda, viram para mostrar o desenho seguinte e descem. Uma chamada de desenho, só enquanto dura.
// Os desenhos são grades de quatro cores (principal, segunda, branco e tinta), feitas por conta, sem imagem nem fonte: saem iguais em qualquer aparelho.
import * as THREE from './three.js';
import { textBits, lum } from './geo.js';
import { solid } from './props.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Contorno do escudo, em unidades de meia largura (o mesmo traço do escudo no topo do estádio grande). */
const SHIELD = [[-1, 1.15], [0, 1.32], [1, 1.15], [1, 0.1], [0.72, -0.62], [0, -1.15], [-0.72, -0.62], [-1, 0.1]];
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** Folha de desenho: w × h cartões, linha 0 embaixo. Cores: 0 principal, 1 segunda, 2 branco, 3 tinta. `ax`: largura de um cartão sobre a altura (para o desenho não achatar). */
export class Sheet {
  constructor(w, h, ax = 1) { this.w = Math.max(1, w | 0); this.h = Math.max(1, h | 0); this.ax = ax; this.d = new Uint8Array(this.w * this.h); }
  fill(c) { this.d.fill(c); return this; }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  rect(x0, y0, x1, y1, c) { for (let y = Math.max(0, Math.round(y0)); y < Math.min(this.h, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(this.w, Math.round(x1)); x++) this.d[y * this.w + x] = c; return this; }
  /** Listras na diagonal, com `per` cartões de período e um fio branco na emenda quando cabe. */
  stripes(per, a = 0, b = 1, line = 2) { const p = Math.max(4, per); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const k = ((x * this.ax + y) % p + p) % p; this.d[y * this.w + x] = line >= 0 && p >= 10 && (k < 1 || Math.abs(k - p / 2) < 0.5) ? line : k < p / 2 ? a : b; } return this; }
  /** Faixas em pé, de `n` em `n`. */
  bars(n, a = 0, b = 1) { const w = this.w / n; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.d[y * this.w + x] = Math.floor(x / w) % 2 ? b : a; return this; }
  /** Texto em letra de cartão (3 × 5), centrado em (cx, cy), com `sy` cartões por ponto de altura; `out`: cor do contorno ou -1. Devolve a largura que ocupou. */
  text(str, cx, cy, sy, col, out = -1) {
    const bits = textBits(String(str)), bw = bits[0].length, sx = Math.max(1, Math.round(sy / this.ax)), s = Math.max(1, Math.round(sy)), W = bw * sx, Hh = 5 * s, x0 = Math.round(cx - W / 2), y0 = Math.round(cy - Hh / 2), on = (x, y) => { const bx = Math.floor((x - x0) / sx), by = 4 - Math.floor((y - y0) / s); return bx >= 0 && bx < bw && by >= 0 && by < 5 && bits[by][bx]; };
    if (out >= 0) for (let y = y0 - 1; y <= y0 + Hh; y++) for (let x = x0 - 1; x <= x0 + W; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y + 1) || on(x - 1, y + 1) || on(x + 1, y - 1))) this.set(x, y, out);
    for (let y = y0; y < y0 + Hh; y++) for (let x = x0; x < x0 + W; x++) if (on(x, y)) this.set(x, y, col); return W;
  }
  /** Maior letra que cabe em `w` × `h` cartões. */
  fit(str, w, h) { const bw = textBits(String(str))[0].length; let s = Math.floor(h / 5); while (s > 1 && bw * Math.max(1, Math.round(s / this.ax)) > w) s--; return Math.max(1, s); }
  /** Escudo com faixa diagonal: `r` é a meia largura em cartões de altura. */
  shield(cx, cy, r, body = 0, edge = 2, sash = 1) {
    const rx = r / this.ax, b = Math.max(1.5, r * 0.13); for (let y = Math.floor(cy - r * 1.5); y <= cy + r * 1.5; y++) for (let x = Math.floor(cx - rx * 1.3); x <= cx + rx * 1.3; x++) {
      const px = (x + 0.5 - cx) / rx, py = (y + 0.5 - cy) / r; if (!inside(SHIELD, px / (1 + b / r), py / (1 + b / r))) continue; if (!inside(SHIELD, px, py)) { this.set(x, y, edge); continue; } const k = py - px * 0.9; this.set(x, y, sash >= 0 && k > -0.2 && k < 0.42 ? sash : body);
    } return this;
  }
  /** Estrela de cinco pontas. */
  star(cx, cy, r, c) { const P = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; P.push([Math.cos(a) * q / this.ax, Math.sin(a) * q]); } for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r / this.ax); x <= cx + r / this.ax; x++) if (inside(P, x + 0.5 - cx, y + 0.5 - cy)) this.set(x, y, c); return this; }
  /** Raios saindo de um ponto (sol de bandeira). */
  rays(cx, cy, n, a = 0, b = 1) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const t = Math.atan2(y + 0.5 - cy, (x + 0.5 - cx) * this.ax) / (Math.PI * 2) * n; this.d[y * this.w + x] = ((Math.floor(t) % 2) + 2) % 2 ? b : a; } return this; }
  /** Para conferir sem navegador. */
  ascii() { const ch = '.#o@'; let s = ''; for (let y = this.h - 1; y >= 0; y--) { for (let x = 0; x < this.w; x++) s += ch[this.d[y * this.w + x]]; s += '\n'; } return s; }
}

/** Desenhos prontos. o: { short, ink (0 a 3: cor da letra sobre a principal), word }. */
export const DESIGNS = {
  /** As cores, em listras na diagonal. */
  cores(S) { return S.stripes(Math.max(8, Math.round(S.h * 0.9))); },
  /** Faixas em pé, para o lado que só acompanha. */
  barras(S) { return S.bars(Math.max(4, Math.round(S.w * S.ax / Math.max(6, S.h * 0.8)))); },
  /** A sigla, grande, entre duas faixas. */
  sigla(S, o) { const e = Math.max(1, Math.round(S.h / 7)); S.fill(0).rect(0, 0, S.w, e, 1).rect(0, S.h - e, S.w, S.h, 1); const s = S.fit(o.short, S.w * 0.86, S.h - e * 2 - 2); if (s * 5 < 5) return S.stripes(Math.max(8, S.h)); S.text(o.short, S.w / 2, S.h / 2, s, o.ink, s > 2 ? (o.ink === 3 ? 2 : 3) : -1); return S; },
  /** O escudo no meio, sobre raios nas cores, com a sigla dentro quando cabe. */
  escudo(S, o) {
    const r = Math.min(S.h * 0.36, S.w * S.ax * 0.3); S.rays(S.w / 2, S.h * 0.46, 18, 0, 1); S.shield(S.w / 2, S.h * 0.5, r, 0, 2, 1); const s = S.fit(o.short, r * 1.5 / S.ax, r * 0.62); if (s >= 1 && r > 7) S.text(o.short, S.w / 2, S.h * 0.5 + r * 0.42, s, o.ink, o.ink === 3 ? 2 : 3); else S.star(S.w / 2, S.h * 0.5 + r * 0.3, r * 0.3, 2);
    return S;
  },
  /** Uma frase curta em toda a largura. */
  frase(S, o) { const e = Math.max(1, Math.round(S.h / 8)); S.fill(1).rect(0, 0, S.w, e, 0).rect(0, S.h - e, S.w, S.h, 0); const s = S.fit(o.word, S.w * 0.92, S.h - e * 2 - 2), dark = o.ink2; S.text(o.word, S.w / 2, S.h / 2, s, dark, s > 2 ? (dark === 3 ? 2 : 3) : -1); return S; },
  /** Estrela e listras: quando não cabe letra nenhuma. */
  estrela(S) { S.stripes(Math.max(8, S.h)); S.star(S.w / 2, S.h / 2, S.h * 0.42, 2); return S; },
};

const VERT = `
attribute vec4 aAt; attribute vec4 aDir; attribute vec3 aA; attribute vec3 aB; attribute vec2 aUV;
uniform float uUp; uniform float uFlip; uniform float uT; uniform float uCalm; uniform vec2 uMode; uniform float uBeat; uniform float uBounce;
varying vec3 vCard; vec3 cPos;
float wv(float m){ return m<.5?aUV.x:m<1.5?aUV.y:m<2.5?clamp(length((aUV-.5)*vec2(2.,1.2))/1.17,0.,1.):m<3.5?1.-aUV.x:aAt.w; }
`;
const BODY = `
vec3 objectNormal; {
  float r=aAt.w, c=cos(aDir.x), s=sin(aDir.x), ca=cos(aDir.y), sa=sin(aDir.y); vec3 U=vec3(c,0.,-s), S=vec3(-s*ca,sa,-c*ca), N=vec3(s*sa,ca,c*sa);
  float k=clamp(uUp*1.7-wv(uMode.x)*.6-r*.1,0.,1.); k=k*k*(3.-2.*k);
  float f=clamp(uFlip*1.7-wv(uMode.y)*.6-fract(r*7.3)*.1,0.,1.); f=f*f*(3.-2.*f);
  float an=3.14159*f+((fract(r*13.7)-.5)*.3+.06*sin(uT*2.1+r*40.)*uCalm)*k;
  vec3 q=U*position.x*aDir.z+(S*cos(an)+N*sin(an))*position.y*aDir.w;
  cPos=aAt.xyz+vec3(0.,-(1.-k)*1.05+uBounce*.07*abs(sin(uBeat*3.14159)),0.)+q*smoothstep(0.,.3,k);
  objectNormal=normalize(N*cos(an)-S*sin(an)); vCard=(f<.5?aA:aB)*(.9+.2*fract(r*31.3));
}`;

export class Cards {
  constructor(max = 14000) {
    const q = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.setAttribute('uv', q.attributes.uv); this.max = max; this.n = 0;
    this.A = {}; for (const [k, z] of [['aAt', 4], ['aDir', 4], ['aA', 3], ['aB', 3], ['aUV', 2]]) { const a = this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * z), z); if (k === 'aA' || k === 'aB') a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
    this.U = { uUp: { value: 0 }, uFlip: { value: 0 }, uT: { value: 0 }, uCalm: { value: 1 }, uMode: { value: new THREE.Vector2(0, 2) }, uBeat: { value: 0 }, uBounce: { value: 0 } };
    this.mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = VERT + s.vertexShader.replace('#include <beginnormal_vertex>', BODY).replace('#include <begin_vertex>', 'vec3 transformed=cPos;'); s.fragmentShader = 'varying vec3 vCard;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vCard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.3;'); };
    this.mat.customProgramCacheKey = () => 'festa-cartoes'; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'festa-mosaico'; this.parts = []; this.pal = [[0, 0, 0], [1, 1, 1], [0.9, 0.88, 0.8], [0.01, 0.015, 0.02]];
  }
  /** Cores do clube: principal, segunda, branco de papel e tinta. Devolve a cor de letra que aparece sobre cada uma. */
  colors(c) { const a = solid(c.primary), b = solid(c.secondary); this.pal = [a, b, [0.9, 0.88, 0.8], [0.012, 0.018, 0.024]]; return { ink: lum(a) > 0.34 ? 3 : 2, ink2: lum(b) > 0.34 ? 3 : 2 }; }
  /**
   * Monta os cartões. faces: de standFaces(); P: gente (mundo); sub: cartões por pessoa em cada direção; lift: altura do quadro sobre o degrau.
   * Guarda, por face, a folha (colunas × linhas) e onde cada cartão cai nela. Devolve quantos cartões.
   */
  build(faces, P, sub = 3, lift = 2.08) {
    const { aAt, aDir, aUV } = this.A; let n = 0; this.parts = [];
    for (const f of faces) {
      const s = typeof sub === 'function' ? sub(f) : sub, du = f.sp / s, dv = f.pitch / s, cols = Math.max(1, Math.round((f.u1 - f.u0 + f.sp) / du)), rows = f.rows.length * s, part = { face: f, start: n, sub: s, cols, rows, ax: du / dv, cell: null }, cell = [];
      const ca = Math.cos(f.ang), sa = Math.sin(f.ang), Sx = -f.n[0] * ca, Sz = -f.n[1] * ca;
      for (let j = 0; j < f.L.length && n + s * s <= this.max; j++) {
        const p = P[f.L[j]], r = (Math.sin(p.x * 12.9898 + p.z * 78.233 + p.y * 37.7) * 43758.5453) % 1, rr = r - Math.floor(r);
        for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) {
          const ou = (a - (s - 1) / 2) * du, ov = (b - (s - 1) / 2) * dv, col = clamp(Math.floor((f.sp / 2 + f.U[j] - f.u0 + ou) / du), 0, cols - 1), row = f.R[j] * s + b, k = (rr * 7.13 + a * 0.37 + b * 0.61) % 1;
          aAt.setXYZW(n, p.x + f.u[0] * ou + Sx * ov, p.y + lift + sa * ov, p.z + f.u[1] * ou + Sz * ov, k); aDir.setXYZW(n, f.ry, f.ang, du * 0.93, dv * 0.93); aUV.setXY(n, (col + 0.5) / cols, (row + 0.5) / rows); cell.push(row * cols + col); n++;
        }
      }
      part.cell = Uint32Array.from(cell); part.n = n - part.start; this.parts.push(part);
    }
    this.n = n; this.geo.instanceCount = n; for (const k of ['aAt', 'aDir', 'aUV']) this.A[k].needsUpdate = true; return n;
  }
  /** Pinta o desenho `sheet` (Sheet do tamanho da face) no lado 'A' (o que está à mostra) ou 'B' (o verso). */
  paint(side, i, sheet) { const p = this.parts[i], a = this.A[side === 'B' ? 'aB' : 'aA']; if (!p) return; for (let k = 0; k < p.n; k++) { const c = this.pal[sheet.d[p.cell[k]] || 0]; a.setXYZ(p.start + k, c[0], c[1], c[2]); } a.needsUpdate = true; }
  sheet(i) { const p = this.parts[i]; return new Sheet(p.cols, p.rows, p.ax); }
  /** O verso vira a frente: depois de uma virada completa, para poder virar de novo. */
  settle() { this.A.aA.array.set(this.A.aB.array.subarray(0, this.n * 3)); this.A.aA.needsUpdate = true; this.U.uFlip.value = 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}
