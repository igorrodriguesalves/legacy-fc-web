// Nível 6, o estádio de 100 mil (docs/CONTRATO.md, seção 22): tigela com um paredão de lance único atrás de cada gol, três anéis nas laterais, pele de vidro furta-cor
// e um manto em tenda com picos por cima de tudo, apoiado em colunas inclinadas. Desenho próprio: das referências vieram só os traços.
// Manto, pele, fita de LED e anéis de luz são uma malha só (Shell), com um material que sabe acender por dentro (uNight) e gritar gol.
import * as THREE from './three.js';
import { C, shade, mix, rectPoly, textBits } from './geo.js';
import { STEEL, WHITE, INK, inkOn, planter } from './props.js';
import { P, SEAT, boxRing, oval, only, isNear, along, stand, seatWord, loft, beam, grad, boards, dugouts, tunnelExit, flagOn } from './stadium-kit.js';
import { gondola, entrance, ringHints } from './stadium-big.js';

const TENT = 0, SKIN = 1, RIBBON = 2, LIGHT = 3, PALE = '#eef1f2';
export class Shell {
  constructor() { this.a = { position: [], normal: [], color: [], uv: [], aK: [] }; }
  /** Quadrilátero a,b (base) c,d (topo). uv: [u0, v0, u1, v1]; N: normais por canto, se a superfície for lisa. */
  quad(q, kind, col, uv = [0, 0, 1, 1], N = null) {
    const c = C(col), A = this.a, e = (i, j) => [q[j][0] - q[i][0], q[j][1] - q[i][1], q[j][2] - q[i][2]], u = e(0, 1), v = e(0, 3), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    for (const i of [0, 1, 2, 0, 2, 3]) { A.position.push(...q[i]); A.normal.push(...(N ? N[i] : n.map((x) => x / l))); A.color.push(...c); A.uv.push(...U[i]); A.aK.push(kind); }
  }
  /** Faixa ao longo das seções, pelo perfil [[afastamento, altura], ...]. kind(k): material de cada trecho. */
  wrap(secs, prof, kind, col) { let u = 0; for (const s of secs) for (let j = 0; j < s.pts.length - 1; j++) { const p = s.pts[j], q = s.pts[j + 1], o9 = prof[prof.length >> 1][0], L = Math.hypot(q.x + q.nx * o9 - p.x - p.nx * o9, q.z + q.nz * o9 - p.z - p.nz * o9); for (let k = 0; k < prof.length - 1; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1]; this.quad([P(p, o0, y0), P(q, o0, y0), P(q, o1, y1), P(p, o1, y1)], kind(k), col(k), [u, y0, u + L, y1]); } u += L; } }
  mesh(mat) { const g = new THREE.BufferGeometry(), n = { uv: 2, aK: 1 }; for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], n[k] || 3)); const m = new THREE.Mesh(g, mat); m.name = 'manto'; return m; }
}
/** O material do manto e da pele. Sem textura: trama, vidro, janelas acesas e letreiro corrido saem da conta. */
function shellMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'manto'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = 'attribute float aK; varying float vK; varying vec2 vU; varying vec3 vW,vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK; vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vK; varying vec2 vU; varying vec3 vW,vN; uniform float uT,uNight,uG0,uGD,uMove,uTall; uniform vec3 uC1,uC2,uGA,uGB;
      float th1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float ln(float x,float w){ float d=abs(fract(x)-.5), f=fwidth(x); return (1.-smoothstep(w,w+f,.5-d))*smoothstep(.55,.2,f); }`)
      .replace('#include <emissivemap_fragment>', `vec3 V=normalize(cameraPosition-vW), nn=normalize(vN); bool under=dot(nn,V)<0.; if(nn.y<0.) under=!under;
      if(vK<.5){ float r=max(ln(vU.x+vU.y*.5,.018),ln(vU.x-vU.y*.5,.018)), rib=ln(vU.x*.5+.5,.022); vec3 c=diffuseColor.rgb;
        if(under){ diffuseColor.rgb=c*.35; totalEmissiveRadiance+=c*mix(vec3(.62,.66,.70),vec3(1.0,.80,.52)*.95,uNight)*(1.-.42*r-.3*rib)*(.80+.20*vU.y*.14); }
        else { diffuseColor.rgb=c*(1.-.13*r-.12*rib)*(1.-.7*uNight); float h=.5+.5*sin(vU.x*.6-uT*.25*uMove); totalEmissiveRadiance+=uNight*mix(vec3(1.0,.60,.24),mix(uC1,vec3(1.),.2),.22*h)*(1.-.45*r)*mix(.95,.34,smoothstep(14.*uTall,21.*uTall,vW.y)); } }
      else if(vK<1.5){ vec2 g=vec2(vU.x/2.1+vU.y/7.,vU.x/2.1-vU.y/7.); vec2 id=floor(g); float fr=pow(1.-abs(dot(nn,V)),1.5), n=th1(id), seam=max(ln(g.x,.022),ln(g.y,.022)), tri=step(fract(g.x)+fract(g.y),1.);
        vec3 hue=.5+.5*cos(6.283*(fr*1.1+vW.y*.045+vU.x*.006+n*.05+tri*.04+vec3(.02,.36,.62))); hue=mix(vec3(dot(hue,vec3(.33))),hue,.62); vec3 c=mix(uC1*.30+vec3(.10,.19,.25),hue,.20+.45*fr)*(.86+.2*tri+.1*n); diffuseColor.rgb=mix(c,vec3(.86,.90,.92),seam*.85); float sky=pow(max(0.,dot(reflect(-V,nn),normalize(vec3(-.55,.62,.55)))),14.); totalEmissiveRadiance+=vec3(1.,.86,.62)*sky*.7*(1.-uNight)*(1.-seam)+hue*.05*(1.-uNight);
        float on=step(.42,th1(id+7.)); totalEmissiveRadiance+=uNight*(1.-seam)*(on*mix(vec3(1.,.70,.34),hue,.35)*(.35+.45*n)+uC1*.12); }
      else if(vK<2.5){ float x=vU.x*.32-uT*.55*uMove, y=fract(vU.y); bool gol=uT>=uG0&&uT<uG0+uGD; float a=abs(fract(x)-.5)*2., ch=step(.5,fract(x+abs(y-.5)*.55)); vec3 A=gol?uGA:uC1,B=gol?uGB:uC2, c=mix(A,B,gol?step(.5,fract((uT-uG0)*2.5+floor(x*2.)*.5)):ch*smoothstep(.1,.5,a)); diffuseColor.rgb=vec3(.02); totalEmissiveRadiance+=c*mix(1.0,1.35,uNight); }
      else { diffuseColor.rgb=vec3(.7); totalEmissiveRadiance+=mix(vec3(.55,.53,.46),vec3(1.5,1.30,.95),uNight); }`);
  }; return m;
}

/** Sigla gigante no paredão: letras de duas cadeiras por ponto, na metade de cima; embaixo, faixas largas. */
function wallWord(short, c1, c2) { const bits = textBits(short), W = bits[0].length, ink = Math.abs(C(c1)[1] - C(c2)[1]) < 0.05 ? C(inkOn(c1)) : c2; return (s, i, q, n) => { const k = 2, px = Math.floor((q - n / 2 + W * k / 2) / k), r = Math.floor((13 - i) / k); if (s.length === 1 && r >= 0 && r < 5 && px >= 0 && px < W) return bits[r][px] ? ink : shade(c1, 0.95 + (q % 2) * 0.05); return i === 14 || i < 2 ? c2 : shade(c1, 0.92 + (q % 2) * 0.07 + i * 0.006); }; }

/** Escudo em volume no plano z = 0, com a sigla. */
export function crest(b, short, x, y, s, c1, c2) { const R = [[-1, 1.15], [0, 1.32], [1, 1.15], [1, 0.1], [0.72, -0.62], [0, -1.15], [-0.72, -0.62], [-1, 0.1]], put = (k, z, d, c) => { b.push(x, y, z, 0, Math.PI / 2, 0, s); b.prism(R.map(([a, q]) => [a * k, -q * k]), 0, d, c, { ao: 0 }); b.pop(); }; put(1.14, 0, 0.22, '#f3efe2'); put(1, 0.02, 0.3, c1); b.box(x, y - 0.62 * s, 0.31 * s + 0.02, 0.92 * s, 0.24 * s, 0.05, c2, { r: 0, ao: 0 }); b.text(short, x, y - 0.14 * s, 0.15 * s, inkOn(c1), 0.31 * s + 0.08); }

export function colossus(K) {
  K.arena = true; const { b, nb, nat, spots, c1, c2, short, ads, hint } = K, A = 19.8, D = 13.3, L = boxRing(A, D, 0.5, 1), F = boxRing(A, D, 0.5, 9), away = (s, f) => s === 'NE' || (s === 'E' && f < 0.27), floor = '#cfd0cc', far = L.filter((s) => !isNear(s)), sh = { b: new Shell(), nb: new Shell() };
  const seatN = seatWord(short, c1, c2, 0, (s, i, q) => (Math.floor(q / 9) % 4 === 3 ? c2 : shade(c1, 0.96 + (q % 2) * 0.06))), seatHi = seatWord(short, c1, c2, null, (s, i, q) => (i === 4 ? c2 : shade(c1, 0.94 + (q % 2) * 0.07))), seatW = wallWord(short, c1, c2);
  // Paredões: lance único do gramado ao teto, dobrando nas quinas.
  const W0 = { rd: 0.5, rh: 0.56, y0: 0.95, front: c1, floor, seat: seatW, away, mouths: { E: [0.2, 0.8], W: [0.2, 0.8] }, cap: shade(c1, 0.8) }, wall = stand(b, only(L, 'E', 'W', 'NE', 'NW'), { ...W0, rows: 15 }, spots), foot = stand(b, only(L, 'SE', 'SW'), { ...W0, rows: 6 }, spots);
  stand(nb, only(L, 'SE', 'SW'), { ...W0, rows: 9, off0: foot.off, y0: foot.y, yb: foot.y, noSpots: true }, spots);
  // Laterais em três anéis, com camarotes acesos e fita de LED entre eles.
  const N = only(L, 'N'), S = only(L, 'S'), t = stand(b, [...N, ...S], { rows: 5, rd: 0.6, rh: 0.42, y0: 0.95, front: c1, floor, seat: seatN, away, mouths: { N: [0.18, 0.82] } }, spots), tier = (q, s, T, rows, rd, rh) => { const y1 = T.y + 1.35, o1 = T.off - 0.35, Sh = q === b ? sh.b : sh.nb; loft(q, s, [[T.off + 0.3, T.y + 0.05], [T.off + 0.3, y1]], (k, g) => (g % 3 === 1 ? grad('#d9953f', '#ffe3a6', 'glow') : grad('#1f3947', '#8cc4d6', 'glass'))); loft(q, s, [[T.off + 0.4, y1], [o1 - 0.2, y1], [o1 - 0.2, y1 + 0.7], [o1, y1 + 0.7]], () => WHITE); Sh.wrap(s, [[o1 - 0.23, y1 + 0.12], [o1 - 0.23, y1 + 0.58]], () => RIBBON, () => WHITE); return stand(q, s, { rows, rd, rh, off0: o1, y0: y1 + 0.66, yb: y1, seat: seatHi, front: WHITE, floor, noSpots: q === nb, away }, spots); };
  const h2 = tier(b, N, t, 5, 0.56, 0.54), h3 = tier(b, N, h2, 5, 0.54, 0.6), g2 = tier(nb, S, t, 5, 0.56, 0.54); tier(nb, S, g2, 5, 0.54, 0.6);

  // Pele de vidro, saguão aceso, marquise e a fita contínua nas cores do clube.
  const E = Math.max(wall.off, h3.off) + 0.3, top = h3.y + 1; for (const [q, Q, s] of [[b, sh.b, F.filter((x) => !isNear(x))], [nb, sh.nb, F.filter(isNear)]]) {
    loft(q, s, [[E + 0.1, 0], [E + 0.1, 2.2], [E + 0.8, 2.45], [E + 0.8, 2.75]], (k, g) => (k ? WHITE : g % 4 === 1 ? grad('#d98f3c', '#ffe3a6', 'glow') : grad('#26414f', '#8fc3d2', 'glass'))); Q.wrap(s, [[E + 0.72, 2.75], [E + 0.78, 3.75], [E + 1.0, 4.0], [E + 1.12, 7.2], [E + 0.8, 10.2], [E + 0.25, top]], (k) => (k ? SKIN : RIBBON), () => WHITE); Q.wrap(s, [[E + 0.25, top], [E + 0.05, top + 0.12]], () => LIGHT, () => WHITE);
  }
  // Manto: grade entre a boca oval e a borda de fora, com um pico no meio de cada vão.
  const SUB = 6, seg = [4 * SUB, 3 * SUB, 2 * SUB], I = oval(20.9, 14.4, 5, 14, 8, seg), O = oval(30.6, 24.2, 4.4, 17, 11, seg), VS = [0, 0.13, 0.28, 0.44, 0.6, 0.78, 1], yI = top + 2.5, yO = top + 0.35, peaks = [], rows = [];
  for (let i = 0; i < I.length; i++) for (let j = 0; j < I[i].pts.length; j++) { if (j % SUB === SUB / 2) { const p = I[i].pts[j], q = O[i].pts[j]; peaks.push({ x: p.x + (q.x - p.x) * 0.44, z: p.z + (q.z - p.z) * 0.44, s: I[i], a: I[i].name.length > 1 ? 5.4 : 7 }); } }
  const H = (x, z, v, f) => { let y = yI + (yO - yI) * v - 0.3 * Math.sin(v * Math.PI); y += Math.sin(f * Math.PI) * 1.15 * (Math.abs(v - 0.5) * 2) ** 2; let k = 0; for (const m of peaks) { const d = 1 - Math.hypot(x - m.x, z - m.z) / 5.4; if (d > 0) k = Math.max(k, m.a * d ** 2.1); } return y + k; };
  for (let i = 0; i < I.length; i++) for (let j = 0; j < I[i].pts.length; j++) { if (i && !j) continue; const p = I[i].pts[j], q = O[i].pts[j], f = (j % SUB) / SUB; rows.push({ sec: I[i], j, bay: f === 0, P: VS.map((v) => { const x = p.x + (q.x - p.x) * v, z = p.z + (q.z - p.z) * v; return [x, H(x, z, v, f), z]; }) }); }
  const n = rows.length - 1, at = (i) => rows[((i % n) + n) % n].P, norm = (i, k) => { const G = at(i), a = at(i - 1)[k], c = at(i + 1)[k], d = G[Math.max(0, k - 1)], e = G[Math.min(VS.length - 1, k + 1)], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [e[0] - d[0], e[1] - d[1], e[2] - d[2]], m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = (Math.hypot(...m) || 1) * (m[1] < 0 ? -1 : 1); return m.map((q) => q / l); };
  for (let i = 0; i < n; i++) { const s = (rows[i + 1].j ? rows[i + 1] : rows[i]).sec, Q = isNear(s) ? sh.nb : sh.b, G = at(i), M = at(i + 1); for (let k = 0; k < VS.length - 1; k++) Q.quad([G[k], M[k], M[k + 1], G[k + 1]], TENT, k === 3 || k === 2 ? '#fffaf0' : PALE, [i / 3, VS[k] * 7, (i + 1) / 3, VS[k + 1] * 7], [norm(i, k), norm(i + 1, k), norm(i + 1, k + 1), norm(i, k + 1)]); for (const [k, d] of [[0, -0.42], [VS.length - 1, -0.5]]) Q.quad([[G[k][0], G[k][1] + d, G[k][2]], [M[k][0], M[k][1] + d, M[k][2]], M[k], G[k]], LIGHT, WHITE); }
  // Colunas inclinadas em V, da praça até a borda, e o mastro de cada pico.
  for (let i = 0; i < n; i += SUB) { const s = rows[i + 1].sec, q = isNear(s) ? nb : b, c = at(i + SUB / 2).at(-1), foot2 = [c[0] * 0.972, 0.05, c[2] * 0.972]; for (const e of [i, i + SUB]) { const r = at(e).at(-1); beam(q, foot2, [r[0], r[1] - 0.4, r[2]], 0.34, 0.42, WHITE); } q.box(foot2[0], 0, foot2[2], 1.1, 0.28, 1.1, '#c9c2b4', { r: 0 }); }
  peaks.forEach((m, i) => { const q = isNear(m.s) ? nb : b, y = H(m.x, m.z, 0.44, 0.5); q.limb([m.x, y - 0.5, m.z], [m.x, y + 1.7, m.z], 0.13, 0.05, STEEL, 5); q.blob(m.x, y + 1.75, m.z, 0.17, '#fff3c8', '#fff8e0', { detail: 0, jit: 0, mat: 'glow' }); if (i % 2 === 0) q.flag(m.x, y + 0.75, m.z, 1.3, 0.8, i % 4 ? [c2, c1] : [c1, c2], 0.35); });

  // Telões: um deitado em cima de cada paredão e o placar na boca do manto. Refletores na borda de dentro.
  for (const s of [-1, 1]) K.newScreen(b, s * (A + wall.off + 0.1), wall.y + 0.7, 0, -s * Math.PI / 2, 10.4, 3, 0.1); K.newScreen(b, 0, yI + 0.4, -14.1, 0, 7.4, 2.7, 0.16);
  for (const s of I.filter((x) => !isNear(x) && x.name.length === 1)) for (const u of [0.125, 0.375, 0.625, 0.875]) { const q = along(s, u, 0.5); K.lampRow(b, q.x, yI - 0.55, q.z, q.ry, 5); }
  boards(b, ads, ['N', 'S', 'E', 'W'], { x: 18, ends: [3.2, 8.8], half: 15 }); dugouts(b, c1); tunnelExit(K, -17.7, -12.35, 0.75, 1.25); gondola(b, ads, -D - 5.9, yI - 2.5, 9.6, yI - 0.7);
  entrance(K, D + E + 1.15, 3.1, 8.4, 'ENTRADA NOBRE'); nb.at(-4.3, 9.3, D + E + 1.15, 0, () => crest(nb, short, 0, 0, 2, c1, c2)); b.at(0, yI + 4.3, -14.3, 0, () => crest(b, short, 0, 0, 0.85, c1, c2));
  // Jardim sob a borda: canteiros, espelho d'água e palmeiras nas quatro quinas.
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.flat(rectPoly(x * 27.6, z * 21.8, 5.6, 4, 1.4), 0.07, '#6f9c45'); b.ring(rectPoly(x * 27.6, z * 21.8, 5.9, 4.3, 1.5), rectPoly(x * 27.6, z * 21.8, 5.6, 4, 1.4), 0.09, '#e9e2d2'); b.flat(rectPoly(x * 27.9, z * 21.9, 2.6, 1.6, 0.5), 0.085, '#7fc3d6'); nat.push(['palm', x * 30.2, z * 22.9, 1.0], ['palm', x * 28.4, z * 24.4, 0.85], ['bush', x * 26, z * 22.6, 0.7], ['bush', x * 29.4, z * 20.9, 0.7]); } for (const x of [-3.4, 17.4]) planter(b, x, 24.35, 3.2, 0.7);
  ringHints(K, L, t, flagOn(t, D, -14.2, -4.4, 5), 0.92); K.glowing = sh; void INK; void SEAT; void mix; return yI + 5;
}
/** Uniformes e malhas do manto; `light(k)` acende por dentro, `flash()` grita gol na fita. */
export function raiseTent(K, group, near, { time, reduced, tall = 1 }) { // tall: quantas vezes mais alto que o da maquete (a partida em metros)
  const U = { uTall: { value: tall }, uT: time, uMove: { value: reduced ? 0 : 1 }, uNight: { value: 0 }, uG0: { value: -1e4 }, uGD: { value: 0 }, uC1: { value: new THREE.Color(...C(K.c1)) }, uC2: { value: new THREE.Color(...C(K.c2)) }, uGA: { value: new THREE.Color() }, uGB: { value: new THREE.Color() } }, mat = shellMaterial(U); group.add(K.glowing.b.mesh(mat)); near.add(K.glowing.nb.mesh(mat));
  return { light(k) { U.uNight.value = k; }, flash(kind, c, s) { if (kind !== 'goal') { U.uGD.value = 0; return; } U.uGA.value.set(c?.primary || '#ffffff'); U.uGB.value.set(c?.secondary || '#ffffff'); U.uG0.value = time.value; U.uGD.value = reduced ? 0 : s; }, dispose() { mat.dispose(); } };
}
