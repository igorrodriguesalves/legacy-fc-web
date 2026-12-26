// Publicidade do estádio: muro pintado (0 e 1), placa fixa (2 e 3), painel de LED (4 e 5), letreiros, moldura do placar e nome na fachada.
// Tudo numa malha só, com um atlas de 1024 px desenhado em canvas. Cada vaga tem uma célula fixa: trocar de patrocinador só repinta o atlas.
import * as THREE from './three.js';
import { C } from './geo.js';
import { BOARD_CAP, plate, blankPlate, sign, dark, wall, put, inkOver, inkFor, tint, contrast } from './brands.js';
import { fineArt } from './quality.js';

const S = 1024, GOAL = 13, LEDS = 14, ROW = 64;    // células de LED: 0 a 12 no rodízio, 13 é a mensagem de gol
const HOLD = 4.2, SLIDE = 0.8;                     // segundos parado e deslizando, por marca
const GRITO = ['RESPEITE O TERRÃO', 'DIVIDIDA É NOSSA', 'RAÇA E CORAÇÃO', 'AQUI SE JOGA BOLA', 'RAÇA E CORAÇÃO', 'RAÇA E CORAÇÃO', 'CABE O BRASIL TODO'];   // pintura do clube no muro, por nível
const css = (c) => `#${new THREE.Color(...C(c)).getHexString()}`;

/** O painel: rodízio por célula, pontos de LED de perto, e o "GOL" nas cores de quem marcou. c.x em células, c.y de 0 a 1. */
const LED_GLSL = `
uniform float uT, uN, uMove, uG0, uGD; uniform vec3 uGA, uGB;
vec3 ledAt(sampler2D m, vec2 c, float soft){
  float t=uT*uMove/${(HOLD + SLIDE).toFixed(1)}, k=floor(t), e=smoothstep(0.,1.,clamp((fract(t)*${(HOLD + SLIDE).toFixed(1)}-${HOLD.toFixed(1)})/${SLIDE.toFixed(1)},0.,1.));
  bool goal=uT>=uG0&&uT<uG0+uGD; vec2 dx=dFdx(c), dy=dFdy(c); float p=c.x+(goal?(uT-uG0)*.9*uMove:mod(k,uN)+e), i=goal?${GOAL}.:floor(mod(floor(p)+.5,uN)), f=fract(p);
  vec2 s=vec2(.5,${(ROW / S).toFixed(4)}), o=vec2(mod(i,2.)*.5,1.-(floor(i*.5)+1.)*s.y), uv=o+vec2(clamp(f,.004,.996),clamp(c.y,.04,.96))*s;
  vec3 q=soft>0.?textureGrad(m,uv,vec2(soft,0.),vec2(0.,soft)).rgb:textureGrad(m,uv,dx*s,dy*s).rgb;
  if(goal){ float b=step(.5,fract((uT-uG0)*2.))*uMove; q=mix(mix(uGA,uGB,b),mix(uGB,uGA,b),q.r); }
  return q;
}`;

export class Ads {
  /** br: marcas de brandingOf(); time: relógio da cena. */
  constructor(level, short, c1, c2, { time = { value: 0 }, reduced = false } = {}) {
    this.level = level; this.cap = BOARD_CAP[level] ?? BOARD_CAP.at(-1); this.led = level >= 4; this.short = short; this.c = [css(c1), css(c2)]; this.ink = [inkFor(this.c[0], this.c[1]), inkOver(this.c[1])]; this.time = time;
    this.cells = new Map(); this.p = []; this.n = []; this.q = []; this.l = []; this.g = []; this.gc = []; this.s = 0; this.key = null; this.br = null;
    this.U = { uT: time, uN: { value: 1 }, uMove: { value: reduced ? 0 : 1 }, uG0: { value: -1e4 }, uGD: { value: 0 }, uGA: { value: new THREE.Color() }, uGB: { value: new THREE.Color() } };
  }
  /** Célula do atlas; `ar` é a proporção da peça de verdade, para a letra não esticar. */
  cell(key, w, h, ar) { let c = this.cells.get(key); if (!c) this.cells.set(key, c = { key, w, h, ar: ar || w / h }); return c; }
  /** Retângulo com base em (x, y, z), virado para ry. Com `m`, em coordenadas locais dessa matriz. */
  face(c, x, y, z, ry, w, h, m = null, sub = null) {
    const cs = Math.cos(ry), sn = Math.sin(ry), v = new THREE.Vector3(), n = new THREE.Vector3(sn, 0, cs); if (m) n.transformDirection(m); const [u0, v0, u1, v1] = sub || [0, 0, 1, 1];
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set(x + cs * (i - 0.5) * w, y + j * h, z - sn * (i - 0.5) * w); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.q.push([c, i ? u1 : u0, j ? v0 : v1]); this.l.push(0, 0, 0); }
  }
  /** Muro pintado, na ordem das vagas; i < 0 é a pintura do clube. `low`: mureta comprida. */
  wall(i, x, y, z, ry, w, h, low = false) {
    const n = Math.min(this.cap, this.level < 2 ? 3 : 4), k = i < 0 ? n + ((-i - 1) % 2) : i % (n + 2), id = k < n ? `w${k}` : k === n ? 'wc' : 'wd'; this.face(this.cell(low ? `l${id}` : id, 512, low ? 96 : 160, w / h), x, y, z, ry, w, h);
  }
  /** Placa fixa: uma por vaga e, a cada volta, a do clube. */
  board(i, x, y, z, ry, w, h) { const k = i % (this.cap + 1); this.face(this.cell(k < this.cap ? `b${k}` : 'bc', 512, 72, w / h), x, y, z, ry, w, h); }
  /** Trecho de LED de (x0, z0) a (x1, z1), da esquerda para a direita de quem olha do campo, com n marcas ao mesmo tempo. glow: clarão no chão na frente (só para as placas da beira do gramado). */
  strip(x0, z0, x1, z1, y, h, n = 1, glow = true) {
    const L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, a = this.s; this.s += n;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { this.p.push(x0 + (x1 - x0) * i, y + j * h, z0 + (z1 - z0) * i); this.n.push(nx, 0, nz); this.q.push(null); this.l.push(1, a + i * n, j); }
    if (glow) for (const [i, j] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) { this.g.push(x0 + (x1 - x0) * i + nx * (0.05 + j * 1.25), 0.14, z0 + (z1 - z0) * i + nz * (0.05 + j * 1.25)); this.gc.push(a + i * n, j); } // clarão no gramado
  }
  /** Letreiro fixo nas cores do clube. */
  sign(text, x, y, z, ry, w, h) { this.face(this.cell(`s:${text}`, 512, 64, w / h), x, y, z, ry, w, h); }
  /** Nome do estádio na fachada: o vendido, o do mandante ou o de sempre. */
  venue(plain, x, y, z, ry, w, h) { this.plain = plain; this.face(this.cell('venue', S, 112, w / h), x, y, z, ry, w, h); }
  /** Moldura do placar com a marca: testeira com o nome, laterais e base na cor. `b` já está na matriz do painel. */
  frame(b, w, h) {
    const H = Math.min(0.95, Math.max(0.6, h * 0.27)), c = this.cell('screen', 512, 64, (w + 0.4) / H), dot = [0.02, 0.3, 0.021, 0.31]; b.box(0, h + 0.38, -0.2, w + 0.5, H + 0.12, 0.36, '#20272c', { r: 0 });
    this.face(c, 0, h + 0.44, 0.0, 0, w + 0.4, H, b.m); for (const q of [-1, 1]) this.face(c, q * (w / 2 + 0.11), -0.13, -0.03, 0, 0.18, h + 0.26, b.m, dot); this.face(c, 0, -0.14, -0.03, 0, w + 0.4, 0.13, b.m, dot); return h + 0.5 + H;
  }

  // ---- Atlas
  place() {
    let y = this.led ? LEDS / 2 * ROW : 0, x = 0, row = 0; for (const c of [...this.cells.values()].sort((a, b) => b.h - a.h || b.w - a.w)) { if (x + c.w > S) { x = 0; y += row; row = 0; } if (!row) row = c.h; c.x = x; c.y = y; x += c.w; } this.used = y + row; if (this.used > S) console.warn(`Estádio ${this.level}: atlas de placas passou de ${S} px (${this.used})`);
  }
  build() {
    if (!this.p.length) return null; this.place(); const e = 3, uv = this.q.flatMap((t) => (t ? [(t[0].x + e + t[1] * (t[0].w - 2 * e)) / S, 1 - (t[0].y + e + t[2] * (t[0].h - 2 * e)) / S] : [0, 0]));
    const cv = this.cv = document.createElement('canvas'); cv.width = cv.height = S * (this.fine = fineArt()); this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 16;
    const F = (a, n) => new THREE.Float32BufferAttribute(a, n), G = new THREE.BufferGeometry(); G.setAttribute('position', F(this.p, 3)); G.setAttribute('normal', F(this.n, 3)); G.setAttribute('uv', F(uv, 2)); G.setAttribute('aL', F(this.l, 3));
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex }); this.mat.customProgramCacheKey = () => 'stadium-ads'; this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U); s.vertexShader = 'attribute vec3 aL; varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=aL;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;' + LED_GLSL).replace('#include <map_fragment>', 'vec4 paint=texture2D(map,vMapUv); vec3 led=ledAt(map,vL.yz,0.); diffuseColor.rgb*=vL.x>.5?vec3(.02):paint.rgb;')
        .replace('#include <emissivemap_fragment>', `if(vL.x>.5){ vec2 d=vec2(vL.y*224.,vL.z*28.), w=fwidth(d); float a=smoothstep(.36,.14,max(w.x,w.y)), pt=smoothstep(.56,.2,length(fract(d)-.5)); led*=mix(1.,.3+1.55*pt,a*.85); float j=abs(fract(vL.y*8.+.5)-.5); led*=1.-.4*smoothstep(.012,.004,j)*smoothstep(.02,.004,fwidth(vL.y*8.)); totalEmissiveRadiance+=led*1.16; }`);
    };
    const g = new THREE.Group(), m = new THREE.Mesh(G, this.mat); m.receiveShadow = true; m.name = 'pinturas'; g.add(m); g.name = 'publicidade';
    if (this.g.length) {
      const H = new THREE.BufferGeometry(); H.setAttribute('position', F(this.g, 3)); H.setAttribute('aL', F(this.gc, 2));
      this.glow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.U, map: { value: this.tex }, uSoft: { value: 1 } }, vertexShader: 'attribute vec2 aL; varying vec2 vL; void main(){ vL=aL; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D map; uniform float uSoft; varying vec2 vL;${LED_GLSL} void main(){ float a=1.-vL.y; gl_FragColor=vec4(ledAt(map,vec2(vL.x,.5),.055)*a*a*.34*uSoft,1.); #include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') }); const q = new THREE.Mesh(H, this.glow); q.name = 'clarao'; q.renderOrder = 1; g.add(q);
    }
    this.set(this.br); return g;
  }
  /** Repinta o atlas com as marcas de brandingOf(). Só trabalha se algo mudou. */
  set(br) {
    this.br = br || null; if (!this.cv) return false; const b = this.br || {}, L = (b.boards || []).slice(0, this.cap), key = JSON.stringify([L, b.screen, b.naming, b.venueName]); if (key === this.key) return false; this.key = key; const g = this.cv.getContext('2d'); g.setTransform(this.fine, 0, 0, this.fine, 0, 0); // as contas seguem em 1024
    const at = (x, y, w, h, ar, fn) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / (h * ar), 1); g.globalAlpha = 1; fn(h * ar, h); g.restore(); };
    for (const c of this.cells.values()) at(c.x, c.y, c.w, c.h, c.ar, (w, h) => this.paint(g, c.key, w, h, L, b)); if (this.led) this.playlist(g, at, L); this.tex.needsUpdate = true; return true;
  }
  paint(g, key, w, h, L, b) {
    const [c1, c2] = this.c, [i1] = this.ink; if (key.startsWith('s:')) return sign(g, w, h, key.slice(2), c1, i1);
    if (key === 'venue') { const N = b.naming, t = (b.venueName || (N ? `Arena ${N.name}` : this.plain)).toUpperCase(), bg = N ? N.colors.primary : c1, ink = N ? inkFor(bg, N.colors.secondary) : i1; sign(g, w, h, t, bg, ink); g.fillStyle = N ? ink : c2; g.fillRect(0, h * 0.93, w, h * 0.07); g.fillRect(0, 0, w, h * 0.04); return; }
    if (key === 'screen') return b.screen ? plate(g, w, h, b.screen, { pad: 1.2 }) : dark(g, w, h);
    if (key[0] === 'b') { const i = +key.slice(1); if (key === 'bc') return sign(g, w, h, `AQUI É ${this.short}`, c1, i1); return L[i] ? plate(g, w, h, L[i]) : blankPlate(g, w, h, i); }
    const id = key.replace(/^l/, ''), i = +id.slice(1); if (id === 'wc' || id === 'wd') return wall(g, w, h, id === 'wc' ? { lines: [this.short, 'NOSSA CASA'].reverse(), bg: c1, ink: i1 } : { lines: [GRITO[this.level]], ink: c1 === '#ffffff' || inkOver(c1) !== '#ffffff' ? '#7a4a2b' : c1 }, key + this.short);
    if (L[i]) return wall(g, w, h, { brand: L[i] }, key + L[i].name); return wall(g, w, h, i === L.length ? { offer: 0 } : i % 2 === 0 ? { offer: 1 + (this.level + (i >> 1)) % 3 } : { bare: true }, key);
  }
  /** Células do LED: as marcas, com o painel do clube entrando de tempos em tempos (ou sozinho, se não há contrato). */
  playlist(g, at, L) {
    const [c1, c2] = this.c, [i1, i2] = this.ink, me = this.short, club = [(w, h) => { sign(g, w, h, me, c1, i1); g.fillStyle = c2; for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const x = s ? w - h * (0.5 + i * 0.62) : h * (0.5 + i * 0.62), d = s ? -1 : 1; g.beginPath(); g.moveTo(x - d * h * 0.2, h * 0.12); g.lineTo(x + d * h * 0.18, h * 0.5); g.lineTo(x - d * h * 0.2, h * 0.88); g.lineTo(x, h * 0.88); g.lineTo(x + d * h * 0.38, h * 0.5); g.lineTo(x, h * 0.12); g.fill(); } }, (w, h) => sign(g, w, h, `VAMOS, ${me}!`, c2, i2), (w, h) => sign(g, w, h, 'NOSSA CASA', tint(c1, -0.35), inkFor(tint(c1, -0.35), c2)), (w, h) => sign(g, w, h, 'CANTA, TORCIDA!', c1, i1)];
    const P = []; let k = 0; L.forEach((b, i) => { P.push((w, h) => plate(g, w, h, b)); if (L.length < 4 || i % 4 === 3) P.push(club[k++ % club.length]); }); if (!L.length) P.push(...club); const n = this.U.uN.value = Math.min(GOAL, P.length), cell = (i, fn) => at((i % 2) * 512, Math.floor(i / 2) * ROW, 512, ROW, 7.6, fn);
    for (let i = 0; i < n; i++) cell(i, P[i]); cell(GOAL, (w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const x of [0.25, 0.75]) put(g, 'GOL!', w * x, h / 2, w * 0.36, h * 0.86, { wide: 1.35 }); });
  }
  /** Mensagem no LED. 'goal': pisca GOL nas cores { primary, secondary } de quem marcou por `s` segundos e volta sozinho ao rodízio. 'off': volta já (começo de outro lance). */
  flash(kind, colors, s = 6) {
    if (kind === 'off') { this.U.uGD.value = 0; return true; } if (!this.led || kind !== 'goal') return false; const a = css(colors?.primary || this.c[0]); let b = css(colors?.secondary || '#ffffff'); if (contrast(a, b) < 2.2) b = inkOver(a); this.U.uGA.value.set(a); this.U.uGB.value.set(b); this.U.uG0.value = this.time.value; this.U.uGD.value = s * (this.U.uMove.value ? 1 : 0.5); return true;
  }
  /** De perto o clarão no chão amansa: de dia, no cimento, ele estourava. */
  near(on) { this.close = on; if (this.glow) this.glow.uniforms.uSoft.value = (on ? 0.38 : 1) * (1 + (this.night || 0) * 1.1); }
  /** Noite: o clarão das placas no gramado ganha força. */
  dusk(k) { this.night = k; if (this.glow) this.glow.uniforms.uSoft.value = (this.close ? 0.38 : 1) * (1 + k * 1.1); }
  dispose() { this.tex?.dispose(); this.mat?.dispose(); this.glow?.dispose(); }
}
