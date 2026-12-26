// A imprensa no estádio (docs/CONTRATO.md 19.5): mesa do locutor na várzea, cabine e tribuna, câmeras, repórteres, fotógrafos e o caminhão de transmissão.
//
// StadiumPress nasce com o estádio (stadium.js) e fica no grupo dele. O que aparece vem de set(pressOf(state, modo)); a gente vem de enter(actors, base),
// que ocupa CREW atores de um elenco já existente, então ninguém custa chamada de desenho a mais. Sem enter(), ficam só os móveis e o equipamento.
import * as THREE from './three.js';
import { C, shade } from './geo.js';
import './press-poses.js';
import { PressMesh, mic, shoulderCam, tvHead, tripod, photoCam, star, headphones, chestTag, phoneRig, radinho, tagCell, textCell, onAir, clothCell, INK, STEEL } from './press-mesh.js';

export { pressOf } from './press.js';
export const CREW = 12;                            // atores que a imprensa ocupa em dia cheio
const PI = Math.PI, H = PI / 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2));
const SKINS = ['#f1c7a3', '#b97a50', '#d9a077', '#8d5836', '#e6b48c', '#5f3a25'], HAIRS = ['#17110e', '#3a2416', '#0f0c0b', '#5b3a1e', '#231812', '#1b1512'];

/**
 * Lugar de cada um, por nível e desenho, em coordenadas do estádio. Nada fica na frente do campo, do banco ou das placas:
 * câmeras e fotógrafos atrás das placas de fundo, repórteres atrás das placas, ao lado dos bancos, mesa da várzea no vão ao lado do banco.
 * desk, fan: { x, z, ry }; reporters, photos: [x, z]; cams: [tipo, x, z] ('plat' sobre praticável, 'tri' no chão, 'sho' no ombro).
 */
export function pressSpots(lv, style) {
  const gx = [17.3, 18, 18.2, [17.2, 18.2, 18.1][style] ?? 17.2, 17.86, 17.86][lv], low = lv < 2, moat = lv === 3 && style === 0, oval = (lv === 4 && style !== 1) || (lv === 5 && style === 1);
  const desk = lv === 0 ? { x: -15, z: -12, ry: 0.28 } : lv === 1 ? [{ x: -17.5, z: -11.5, ry: 0.5 }, { x: 13.45, z: -11.85, ry: -0.12 }, { x: 14.3, z: -11.85, ry: -0.16 }][style] || null : null;
  const corner = oval ? ['tri', 18.05, -5.9] : lv === 3 && style === 1 ? ['tri', -16.95, -11.35] : ['plat', lv === 3 ? 17.5 : lv === 4 ? 17.9 : 17.3, lv === 4 ? -12.5 : -12.05];
  return {
    desk, fan: low ? { x: lv ? -17.9 : -17.7, z: -6.1, ry: H } : { x: -18.55, z: -6.4, ry: H }, reporters: low ? [[-4.05, -11.7], [4.05, -11.7]] : [[-7.5, -12.2], [7.5, -12.2], [8.5, -12.2]],
    cams: low ? [['tri', gx, -6.6], ['tri', gx, 6.4]] : lv === 2 ? [corner, ['sho', 8.9, -12.2], ['tri', gx, 6.2]] : moat ? [corner, ['sho', 8.9, -12.2], ['plat', -17.4, 12]] : [corner, ['tri', -gx - 0.15, -5.2], ['sho', 9.1, -12.2], ['tri', gx + 0.15, 6.8]],
    photos: moat ? [[17.0, -9.75], [-17.0, -9.75], [17.0, 9.7], [-17.0, 9.7], [17.9, -9.9]] : low ? [[gx, -4.4], [-gx, 4.4]] : [[gx, -4.3], [-gx, 4.4], [gx, 4.5], [-gx, -4.0], [gx, 5.6]],
    truck: { x: -17.2, z: 26.4 },
  };
}

// ---- Móveis
/** A mesa do locutor da várzea: mesa de boteco, guarda-sol, corneta de som, radinho com palha de aço na antena, bateria de carro e o aviso de papelão. */
function announcerDesk(k, o, c1, c2, live) {
  const Y = 0.76, W = 1.5; for (const x of [-0.68, 0.68]) for (const z of [-0.24, 0.24]) k.limb([x, 0, z], [x * 0.92, Y, z * 0.92], 0.026, 0.026, '#d9dde0', 5); k.box(0, Y - 0.04, 0, W, 0.05, 0.64, '#f0bd1f', { r: 0 }); k.box(0, Y + 0.01, 0, W - 0.12, 0.006, 0.52, '#d9a516', { r: 0 });
  // Pano pintado à mão preso na frente, com as pontas amarradas.
  const cloth = clothCell(k, o.tag === 'RÁDIO' ? ['AQUI TEM', 'RÁDIO'] : ['RÁDIO', o.tag], o.color, o.ink); k.label(cloth, 0, 0.1, 0.35, 0, W + 0.06, 0.64, { rx: -0.05 }); k.quad([-W / 2 - 0.03, 0.1, 0.34], [W / 2 + 0.03, 0.1, 0.34], [W / 2 + 0.03, 0.74, 0.3], [-W / 2 - 0.03, 0.74, 0.3], '#d8ceb4');
  // Guarda-sol de oito gomos, meio torto, com a franja.
  k.push(-1.0, 0, -0.42, 0, 0.05, -0.07); k.cyl(0, 0, 0, 0.3, 0.26, 0.16, '#bdb7a8', { seg: 8 }); k.limb([0, 0, 0], [0, 2.62, 0], 0.035, 0.03, '#e9e6de', 5); const R = 1.42, y0 = 2.24, y1 = 2.72; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = (i + 1) / 8 * PI * 2, c = i % 2 ? '#fbf6e6' : o.color, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; k.tri(p(a, R, y0), p(b, R, y0), [0, y1, 0], shade(c, 0.86), 'matte', shade(c, 0.86), c); k.quad(p(a, R, y0 - 0.15), p(b, R, y0 - 0.15), p(b, R, y0), p(a, R, y0), shade(c, 0.78)); } k.blob(0, y1 + 0.03, 0, 0.06, '#c9d1d6', '#ffffff', { detail: 0, jit: 0 }); k.pop();
  // Em cima da mesa: radinho, garrafa de café, copo, escalação presa com uma pedra.
  radinho(k, 0.5, Y + 0.02, -0.02, 0.25, 1.15); k.cyl(-0.58, Y + 0.02, -0.1, 0.06, 0.055, 0.26, '#2f6fb0', { seg: 8 }); k.cyl(-0.58, Y + 0.28, -0.1, 0.05, 0.045, 0.07, '#e9e6de', { seg: 8 }); k.cyl(-0.42, Y + 0.02, 0.06, 0.03, 0.038, 0.09, '#cfe6ee', { seg: 7, top: '#4a2a16' }); k.push(-0.08, Y + 0.022, 0.02, 0.2); k.box(0, 0, 0, 0.3, 0.008, 0.22, '#fdfcf5', { r: 0 }); for (let i = 0; i < 4; i++) k.box(-0.02, 0.008, -0.07 + i * 0.045, 0.22 - (i % 2) * 0.05, 0.002, 0.012, '#5a6a78', { r: 0 }); k.pop(); k.blob(0.06, Y + 0.06, 0.09, 0.05, '#7d776c', '#b5ad9e', { detail: 0 });
  // Corneta de som no pau de sebo, com o fio até a bateria de carro.
  k.limb([1.12, 0, -0.5], [1.15, 2.95, -0.5], 0.055, 0.045, '#8a6440', 5); for (const [ry, y] of [[0.35, 2.55], [-2.2, 2.75]]) { k.push(1.15, y, -0.5, ry, H - 0.12); k.cyl(0, 0.05, 0, 0.06, 0.09, 0.16, '#6d767b', { seg: 8 }); k.cyl(0, 0.21, 0, 0.09, 0.34, 0.4, '#c3cbcf', { seg: 10, cap: false }); k.cyl(0, 0.6, 0, 0.35, 0.36, 0.03, '#e3e8ea', { seg: 10, cap: false }); k.cyl(0, 0.22, 0, 0.05, 0.07, 0.2, '#3b434a', { seg: 6 }); k.pop(); }
  k.push(0.86, 0, -0.22, 0.3); k.box(0, 0, 0, 0.34, 0.24, 0.2, '#23282c', { r: 0, top: '#3b434a' }); k.box(-0.1, 0.24, 0, 0.05, 0.05, 0.05, '#d8332a', { r: 0 }); k.box(0.1, 0.24, 0, 0.05, 0.05, 0.05, '#4d565d', { r: 0 }); k.pop(); const wire = (P, c) => { for (let i = 1; i < P.length; i++) k.limb(P[i - 1], P[i], 0.012, 0.012, c, 3); }; wire([[0.78, 0.28, -0.2], [0.7, 0.45, -0.3], [0.62, Y, -0.24]], '#d8332a'); wire([[0.94, 0.28, -0.26], [1.12, 0.6, -0.44], [1.1, 1.6, -0.52], [1.15, 2.5, -0.48]], '#15191c'); wire([[0.9, 0.02, -0.34], [0.7, 0.02, -0.9], [0.1, 0.02, -1.25], [-0.9, 0.02, -1.15], [-1.7, 0.02, -1.4]], '#f07a1a');
  // Aviso de papelão pendurado no guarda-sol: ninguém obedece.
  const warn = k.cell('aviso', 160, 72, (g, w, h) => { g.fillStyle = '#c99a5c'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(90,60,25,.25)'; for (let i = 0; i < 9; i++) g.fillRect(i * 19, 0, 3, h); g.fillStyle = '#2b2119'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 34px "Arial Black",Arial,sans-serif'; g.fillText('SILÊNCIO', w / 2, h * 0.33, w * 0.92); g.font = '900 26px "Arial Black",Arial,sans-serif'; g.fillText('NO AR', w / 2, h * 0.74, w * 0.7); });
  k.push(-0.5, 1.72, 0.78, 0.08, 0, 0.09); k.box(0, 0, -0.012, 0.66, 0.31, 0.014, '#b98a4c', { r: 0, ao: 0 }); k.label(warn, 0, 0.005, 0, 0, 0.65, 0.3); for (const s of [-0.26, 0.26]) k.limb([s, 0.31, 0], [s * 0.8, 0.46, -0.1], 0.006, 0.006, '#efe6d0', 3); k.pop();
  if (live) { k.push(1.15, 1.78, -0.43, 0.1); k.box(0, 0, -0.04, 0.66, 0.23, 0.05, INK, { r: 0 }); k.label(onAir(k), 0, 0.015, 0, 0, 0.62, 0.2, { lit: 0.8 }); k.pop(); }
  chair(k, 0, -0.66, 0, '#f3f1ea'); k.push(-1.12, 0, -1.02, 0.15); k.box(0, 0, 0, 0.62, 0.4, 0.42, '#f6f6f2', { r: 0 }); k.box(0, 0.4, 0, 0.68, 0.07, 0.48, '#2f7fb5', { r: 0 }); k.pop();
}
/** Cadeira de plástico de bar. Assento a 0,44. */
export function chair(k, x, z, ry, col) { k.push(x, 0, z, ry); for (const i of [-1, 1]) for (const j of [-1, 1]) k.limb([i * 0.21, 0, j * 0.2], [i * 0.18, 0.42, j * 0.17], 0.02, 0.022, col, 4); k.box(0, 0.4, 0, 0.44, 0.04, 0.42, col, { r: 0 }); for (const i of [-0.16, 0, 0.16]) k.box(i, 0.46, -0.2, 0.1, 0.42, 0.03, col, { r: 0 }); k.box(0, 0.84, -0.205, 0.46, 0.07, 0.035, shade(col, 0.95), { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.215, 0.6, -0.04, 0.04, 0.035, 0.34, col, { r: 0 }); k.pop(); }
/** Praticável de andaime com saia na cor da emissora. Piso a 0,8. */
function platform(k, o, x, z, ry) { k.push(x, 0, z, ry); k.box(0, 0.72, 0, 1.5, 0.08, 1.4, '#a9713f', { r: 0 }); for (const i of [-0.7, 0.7]) for (const j of [-0.64, 0.64]) k.limb([i, 0, j], [i, j < 0 ? 1.7 : 0.72, j], 0.035, 0.035, STEEL, 5); for (const i of [-0.7, 0.7]) { k.limb([i, 1.62, -0.64], [i, 0.76, 0.64], 0.025, 0.025, STEEL, 4); k.box(i * 1.05, 0.06, 0, 0.02, 0.64, 1.28, shade(o.color, 0.85), { r: 0 }); } k.limb([-0.7, 1.66, -0.64], [0.7, 1.66, -0.64], 0.03, 0.03, STEEL, 5); k.limb([-0.7, 1.24, -0.64], [0.7, 1.24, -0.64], 0.025, 0.025, STEEL, 5); k.box(0, 0.06, 0.66, 1.4, 0.64, 0.02, o.color, { r: 0, ao: 0.1 }); k.label(tagCell(k, o), 0, 0.16, 0.675, 0, 1.2, 0.42); k.pop(); }
/** Caminhão de transmissão: baú com a marca, parabólica, gerador, cone e os cabos entrando no estádio. Na várzea vem uma perua com a antena amarrada no teto. */
function truck(k, o, lv, x, z) {
  const van = lv < 2, L = van ? 3.5 : 5.4, W = 2, top = van ? 1.95 : 2.95, y0 = 0.42, wheel = (i, j) => { k.push(i, 0.4, j, 0, H); k.cyl(0, -0.12, 0, 0.4, 0.4, 0.24, '#1c2024', { seg: 10 }); k.cyl(0, j > 0 ? 0.12 : -0.14, 0, 0.2, 0.2, 0.02, STEEL, { seg: 7 }); k.pop(); }, body = '#f3f2ec'; k.push(x, 0, z, 0);
  if (van) { k.box(0, y0, 0, L, 0.62, 1.7, o.color, { r: 0.12 }); k.box(0.12, y0 + 0.6, 0, L - 0.3, 0.86, 1.62, body, { r: 0.14 }); for (const s of [0, PI]) k.at(0.1, 0, 0, s, () => { for (let i = 0; i < 3; i++) k.quad([-1.35 + i * 0.95, 1.12, 0.83], [-0.55 + i * 0.95, 1.12, 0.83], [-0.55 + i * 0.95, 1.66, 0.83], [-1.35 + i * 0.95, 1.66, 0.83], '#23475a', 'matte', '#9fd0e0'); k.label(tagCell(k, o, 256, 64), 0, y0 + 0.12, 0.862, 0, 1.36, 0.42); }); k.quad([-1.69, 1.1, -0.7], [-1.69, 1.1, 0.7], [-1.66, 1.7, 0.62], [-1.66, 1.7, -0.62], '#23475a', 'matte', '#9fd0e0'); for (const i of [-1.1, 1.1]) for (const j of [-0.8, 0.8]) wheel(i, j); }
  else {
    k.box(0.5, y0 + 0.18, 0, L, top - y0 - 0.18, W, body, { r: 0 }); k.box(0.5, y0 + 0.18, 0, L + 0.03, 0.34, W + 0.03, o.color, { r: 0, ao: 0 }); k.box(0.5, top, 0, L, 0.08, W, '#dfe3e4', { r: 0 }); k.box(-3.0, y0, 0, 1.5, 1.75, 1.9, o.color, { r: 0.16 }); k.quad([-3.765, 1.2, -0.8], [-3.765, 1.2, 0.8], [-3.765, 1.95, 0.74], [-3.765, 1.95, -0.74], '#23475a', 'matte', '#9fd0e0'); k.box(0.2, 0.32, 0, 7.4, 0.16, 1.3, INK, { r: 0 }); for (const i of [-2.95, 1.4, 2.4]) for (const j of [-0.9, 0.9]) wheel(i, j);
    const name = k.cell('bau', 384, 128, (g, w, h) => { g.fillStyle = o.color; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * (0.55 + i * 0.14), 0); g.lineTo(w * (0.61 + i * 0.14), 0); g.lineTo(w * (0.47 + i * 0.14), h); g.lineTo(w * (0.41 + i * 0.14), h); g.fill(); } g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 78px "Arial Black",Arial,sans-serif'; g.fillText(o.tag, w / 2, h * 0.42, w * 0.86); g.font = '900 25px "Arial Black",Arial,sans-serif'; g.fillText('UNIDADE MÓVEL', w / 2, h * 0.83, w * 0.8); });
    for (const s of [1, -1]) k.label(name, 0.5 - s * 0.55, 1.1, s * (W / 2 + 0.012), s > 0 ? 0 : PI, 3.9, 1.4); k.push(2.55, 0, W / 2 + 0.02); k.box(0, 0.62, 0, 0.8, 1.75, 0.05, '#2a3036', { r: 0 }); k.quad([-0.33, 1.1, 0.03], [0.33, 1.1, 0.03], [0.33, 2.2, 0.03], [-0.33, 2.2, 0.03], '#2d6d88', 'glow', '#9fdcf0'); for (let i = 0; i < 3; i++) k.box(0, i * 0.2, 0.62 - i * 0.2, 0.8, 0.2, 0.22, '#8d989e', { r: 0 }); k.pop();
  }
  // Parabólica e mastro.
  k.push(van ? 0.5 : 2.2, top, 0, -0.5); k.limb([0, 0, 0], [0, 0.55, 0], 0.06, 0.06, STEEL, 5); k.push(0, 0.62, 0, 0, 0.75); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, b = (i + 1) / 12 * PI * 2, R = van ? 0.72 : 0.98, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; k.quad(p(a, R, 0.3), p(b, R, 0.3), p(b, R * 0.5, 0.07), p(a, R * 0.5, 0.07), i % 2 ? '#f6f6f2' : '#e6e9e9'); k.tri(p(a, R * 0.5, 0.07), p(b, R * 0.5, 0.07), [0, 0, 0], '#eceeee'); if (i % 4 === 0) k.limb(p(a, R * 0.92, 0.28), [0, 0.72, 0], 0.014, 0.014, STEEL, 3); } k.cyl(0, 0.66, 0, 0.07, 0.05, 0.14, o.color, { seg: 7 }); k.pop(); k.pop();
  if (!van) { k.limb([-0.9, top, -0.5], [-0.9, top + 2.3, -0.5], 0.05, 0.03, STEEL, 5); k.light('blink', () => k.blob(-0.9, top + 2.36, -0.5, 0.09, '#ff2a1f', '#ff5a4a', { detail: 0, jit: 0 })); } k.push(van ? -0.6 : -1.1, top + 0.06, 0.5); k.box(0, 0, 0, 1.5, 0.48, 0.12, INK, { r: 0 }); k.label(onAir(k), 0, 0.03, 0.065, 0, 1.42, 0.42, { lit: 0.85 }); k.label(onAir(k), 0, 0.03, -0.065, PI, 1.42, 0.42, { lit: 0.85 }); k.pop();
  // Gerador, cones e os cabos coloridos correndo para o portão.
  if (!van) { k.box(4.3, 0.1, 0.1, 1.1, 0.8, 0.8, '#f0bd1f', { r: 0 }); for (let i = 0; i < 4; i++) k.box(4.05 + i * 0.17, 0.35, 0.51, 0.08, 0.3, 0.02, INK, { r: 0 }); } for (const [i, j] of van ? [[2.3, 0.9], [-2.3, 0.9]] : [[5.3, 0.9], [-4.3, 1.1], [3.4, 1.7]]) { k.cyl(i, 0.06, j, 0.17, 0.04, 0.46, '#f0681c', { seg: 7 }); k.cyl(i, 0.24, j, 0.115, 0.085, 0.1, '#fbf6e6', { seg: 7, cap: false }); }
  const run = (P, c, w) => { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w; k.quad([a[0] - nx, 0.1, a[1] - nz], [b[0] - nx, 0.1, b[1] - nz], [b[0] + nx, 0.1, b[1] + nz], [a[0] + nx, 0.1, a[1] + nz], c); } }; const s = van ? 1.6 : 3, in0 = lv < 2 ? -8.4 : -4.4; for (const [i, c] of [[0, '#1c2226'], [0.2, '#f07a1a'], [0.4, '#2f7fb5']]) run([[s, -0.8 - i], [s + 1, -1.5 - i * 0.8], [s + 2.2, -1.9 - i], [s + 3.4 + i, -2.7], [s + 3.9 + i, in0]], c, 0.055);
  k.pop();
}
/** Gente à janela da cabine (parada, vista de longe), a placa de "AO VIVO" e as marcas de quem está transmitindo. */
function booth(k, B, press) {
  k.push(B.x, B.y, B.z, B.ry); const n = Math.max(1, Math.round(B.w / 1.9)), L = press.outlets.filter((o) => o.kind === 'radio' || o.kind === 'tv'), who = Math.min(n, 1 + L.length); for (let i = 0; i < who; i++) { const o = L[i % Math.max(1, L.length)] || press.outlets[0], x = -B.w / 2 + B.w * ((i * 2 + (n > 3 ? 1 : 0)) % n + 0.5) / n; bust(k, x - 0.28, 0.5, 0.06, i, o); if (n < 6) bust(k, x + 0.28, 0.5, 0.05, i + 3, null); k.push(x - 0.28, 0.46, 0.1); k.label(tagCell(k, o), 0.28, 0.0, 0.05, 0, 0.95, 0.24); k.box(0.28, -0.01, 0.0, 1.0, 0.26, 0.09, '#f4f2ea', { r: 0 }); k.pop(); }
  if (press.live) { const low = B.h < 1.7; k.push(0, B.h + (low ? 0.06 : 0.3), low ? 0.12 : -0.2, 0, 0, 0, low ? 0.72 : 1); k.box(0, 0, -0.07, 2.3, 0.7, 0.14, INK, { r: 0 }); k.label(onAir(k), 0, 0.05, 0.01, 0, 2.18, 0.6, { lit: 0.9 }); for (const s of [-1, 1]) k.light('blink', () => k.blob(s * 1.32, 0.35, 0, 0.12, '#ff2a1f', '#ff6a55', { detail: 0, jit: 0 })); k.pop(); } k.pop();
}
function bust(k, x, y, z, i, o) { const sk = SKINS[(i * 5 + 1) % 6]; k.push(x, y, z); k.box(0, 0, 0, 0.36, 0.3, 0.16, o ? o.color : ['#f3f4f2', '#3b4a5c', '#8a9aa3'][i % 3], { r: 0 }); k.blob(0, 0.42, 0.02, 0.115, shade(sk, 0.85), sk, { jit: 0, detail: 1, sy: 1.15 }); k.blob(0, 0.47, -0.01, 0.122, HAIRS[i % 6], HAIRS[i % 6], { jit: 0, detail: 1, sy: 0.95 }); if (o) { k.box(0, 0.52, 0, 0.27, 0.03, 0.04, '#23282c', { r: 0 }); for (const s of [-1, 1]) k.box(s * 0.13, 0.36, 0.01, 0.035, 0.1, 0.08, '#23282c', { r: 0 }); k.blob(0.05, 0.33, 0.17, 0.045, '#23282c', '#4d565d', { jit: 0, detail: 0 }); } k.pop(); }

/** Beira do campo dos níveis 0 a 2 que não têm desenho próprio: a mesma conta de crowd.js, com o banco de tábua e o portão já descontados. */
const EDGE = [
  (u, k, v) => { if (u < 0.56) { const x = -17 + k * 34, z = -12.25 - v * v * 2.5; return z < -13 && (Math.abs(x + 6) < 2.5 || Math.abs(x - 5) < 2.1) ? [x, -12.6, 0] : [x, z, 0]; } if (u < 0.86) { const s = u < 0.71 ? -1 : 1; return [s * (18.2 + v * v * 2.2), -10 + k * 21, -s * H]; } return [-12 + k * 29, 12.6 + v * 1.2, PI]; },
  (u, k, v) => { if (u < 0.6) { const s = u < 0.3 ? -1 : 1; return [s * (19.4 + v * v * 1.6), -10.5 + k * 23, -s * H]; } if (u < 0.78) { let x = -18 + k * 35; if (x > 2 && x < 6) x = 1.8 - (x - 2); return [x, 14.3 + v * v * 1.2, PI]; } return [(k < 0.5 ? -1 : 1) * (4.8 + k * 7.5), -12.1 - v * 0.4, 0]; },
  (u, k, v) => { if (u < 0.7) { const s = u < 0.35 ? -1 : 1; return [s * (19.85 + v * v * 1.5), -11.5 + k * 24.5, -s * H]; } return [-14 + k * 28, -12.5 - v * 0.35, 0]; },
];

// ---- O conjunto
export class StadiumPress {
  /** spots: vagas do estádio (recebe `spots.press`); hint: dicas da torcida (ganha os vazios de cada posto). */
  constructor({ level, style = 0, spots, hint, time, c1, c2, reduced = false }) {
    this.level = level; this.S = spots.press = pressSpots(level, style); this.booth = spots.booth || null; this.time = time; this.c1 = c1; this.c2 = c2; this.reduced = reduced; this.group = new THREE.Group(); this.group.name = 'imprensa'; this.k = null; this.key = ''; this.press = null; this.crew = []; this.A = null; this.base = 0; this.t = 0; this.zones = []; this.loud = 0; this.heat = 0.3; this.out = null; this.lent = null;
    if (!hint.edge && EDGE[level]) hint.edge = EDGE[level]; // a torcida só respeita os vazios quando a beira do campo vem do estádio
    const old = hint.edgeGap; hint.edgeGap = (x, z) => this.zones.some((q) => (x - q[0]) ** 2 + (z - q[1]) ** 2 < q[2] * q[2]) || !!old?.(x, z);
    // Quem já tinha vaga no lugar da mesa dá um passo para o lado: nenhuma vaga some.
    const d = this.S.desk; if (d) for (const s of spots) if (s.y < 0.2) { const dx = s.x - d.x, dz = s.z - d.z + 0.5; if (Math.abs(dx) < 2.1 && Math.abs(dz) < 1.6) { s.x = d.x + (dx < 0 && d.x > -14 ? -1 : 1) * (2.45 + Math.abs(dx) * 0.3); s.z = Math.min(s.z, -12.7); } }
  }
  /** O que mostrar agora: resultado de pressOf(). Barato quando nada mudou. */
  set(press) {
    if (!press || press.key === this.key) return false; if (this.lent) { this.later = press; return false; } const A = this.A, base = this.base; this.leave(); this.k?.dispose(); this.key = press.key; this.press = press; const S = this.S, k = this.k = new PressMesh({ time: this.time, size: 512, seed: 9 + this.level }); this.plan = []; this.zones = []; const P = this.plan, zone = (x, z, r) => this.zones.push([x, z, r]);
    if (press.desk && S.desk) { const d = S.desk; k.at(d.x, 0, d.z, d.ry, () => announcerDesk(k, press.desk, this.c1, this.c2, press.live)); const w = (x, z) => [d.x + x * Math.cos(d.ry) + z * Math.sin(d.ry), d.z - x * Math.sin(d.ry) + z * Math.cos(d.ry)]; zone(d.x, d.z - 0.3, 2.15); const [ax, az] = w(0, -0.66), [bx, bz] = w(-1.12, -1.02); P.push({ role: 'desk', x: ax, z: az, f: d.ry, o: press.desk, parts: [[k.part(() => mic(k, press.desk, { size: 1.2, foam: '#f07a1a' })), 10], [k.part(() => headphones(k)), 4]] }); P.push({ role: 'pal', x: bx, z: bz, f: d.ry + 0.25, o: press.desk, parts: [[k.part(() => { k.push(0.01, -0.1, 0.03, H, 0, 0.1); radinho(k, 0, -0.1, 0, 0, 0.62); k.pop(); }), 10]] }); }
    if (press.fan) { const q = S.fan, s = Math.sin(q.ry), c = Math.cos(q.ry); phoneRig(k, press.fan, q.x, q.z, q.ry); zone(q.x, q.z, 1.1); P.push({ role: 'fan', x: q.x - s * 0.62, z: q.z - c * 0.62, f: q.ry, o: press.fan, spot: q, parts: [] }); }
    const radio = press.by.radio, tv = press.by.tv, any = press.outlets, repO = [press.live ? press.liveBy : tv || radio || any[0], radio || any[0], press.by.portal || any.at(-1)]; if (this.level < 2) repO[0] = radio || any[0];
    for (let i = 0; i < Math.min(press.reporters, S.reporters.length); i++) { const [x, z] = S.reporters[i], o = repO[i]; zone(x, z, 0.7); P.push({ role: 'reporter', x, z, f: 0, o, parts: [[k.part(() => mic(k, o, { size: 1.25 })), 10], [k.part(() => chestTag(k, o)), 2]] }); }
    for (let i = 0; i < Math.min(press.cams, S.cams.length); i++) {
      const [type, x, z] = S.cams[i], o = press.live ? press.liveBy : tv || any[0], f = Math.atan2(-x, -z * 0.7), y = type === 'plat' ? 0.8 : 0; zone(x, z, type === 'plat' ? 1.35 : 0.95); if (type === 'sho') { P.push({ role: 'shoulder', x, z, f: Math.atan2(-x * 0.5, 9), o, parts: [[k.part(() => shoulderCam(k, o, press.live)), 'gear'], [k.part(() => chestTag(k, o)), 2]] }); continue; }
      if (type === 'plat') platform(k, o, x, z, f); const hh = 1.16; tripod(k, x, z, hh, y, f); const head = k.part(() => tvHead(k, o, press.live)); P.push({ role: 'cam', x, z, f, o, y, head, hy: y + hh, yaw: f, parts: [[k.part(() => chestTag(k, o)), 2]] });
    }
    for (let i = 0; i < Math.min(press.photos, S.photos.length); i++) { const [x, z] = S.photos[i], o = [press.by.jornal, press.by.portal, press.by.jornal, tv, press.by.portal][i] || any[i % any.length], f = Math.atan2(-x * 0.55, -z), cool = i % 3 === 2; zone(x, z, 0.75); k.push(x, 0, z, f); if (cool) k.box(0, 0, -0.02, 0.44, 0.42, 0.34, '#3b434a', { r: 0 }); else { for (const q of [-1, 1]) for (const j of [-1, 1]) k.limb([q * 0.17, 0, j * 0.14], [-q * 0.15, 0.4, j * 0.14], 0.016, 0.016, STEEL, 4); k.box(0, 0.39, 0, 0.36, 0.03, 0.32, INK, { r: 0 }); } k.pop(); const cam = k.part(() => photoCam(k)), fl = k.part(() => star(k)); P.push({ role: 'photo', x, z, f, o, flash: fl, parts: [[cam, 'gear'], [k.part(() => chestTag(k, o)), 2]] }); }
    if (press.truck) truck(k, press.liveBy, this.level, S.truck.x, S.truck.z); if (this.booth && press.mode === 'match') booth(k, this.booth, press);
    if (k.B.p.length) this.group.add(k.finish()); else { k.B = null; this.k = null; } if (A) this.enter(A, base); return true;
  }

  // ---- Gente
  /** Ocupa os atores base..base + CREW - 1. O grupo dos atores fica em (0, 0,1, 0) do estádio, como na partida. */
  enter(actors, base = 0) {
    if (!actors || !this.k || !this.plan) { this.A = actors || null; this.base = base; return; } this.A = actors; this.base = base; this.crew = this.plan.slice(0, CREW).map((p, i) => ({ ...p, i: base + i, n: i, t0: i * 1.7, next: 2 + i * 0.9, st: '' })); const k = this.k; for (const q of this.crew) { for (const [part, b] of q.parts) k.hold(part, actors, q.i, b); this.dress(q); this.seat(q); } this.update(0.001, null);
  }
  dress(q) {
    const A = this.A, i = q.n, o = q.o, sk = { skin: SKINS[(i * 5 + this.level) % 6], hair: HAIRS[(i * 3 + this.level) % 6] }, crew = { outfit: 'casual', pants: true, vest: o.color, ...sk }, hex = (c) => `#${new THREE.Color(...C(c)).getHexString()}`;
    A.setProp(q.i, 'none'); A.setLook(q.i, q.role === 'desk' ? { outfit: 'casual', shirt: '#f4efe2', shorts: '#4d4438', pants: true, cap: false, hair: '#8b8580', hairStyle: 'bald', beard: true, belly: 1.55, build: 1.08, skin: SKINS[2] } : q.role === 'pal' ? { outfit: 'casual', shirt: '#7fa3b8', shorts: '#5b5347', pants: true, cap: '#e8dcc0', hair: '#c9c5bd', beard: false, belly: 1.3, skin: SKINS[3] } : q.role === 'fan' ? { outfit: 'casual', shirt: hex(this.c1), shorts: '#2f3a44', pants: false, cap: hex(this.c2), beard: true, ...sk } : q.role === 'reporter' ? { ...crew, shirt: i % 2 ? '#dfe8ee' : '#f4f1e8', shorts: '#2b333b', cap: false, hairStyle: i % 2 ? 'bun' : 'short', beard: false } : { ...crew, shirt: '#3b434a', shorts: '#2b333b', cap: i % 2 ? '#2b333b' : false });
  }
  seat(q) { const A = this.A; A.setActive(q.i, true); A.setBase?.(q.i, q.role === 'cam' ? q.y : null); if (q.role === 'cam') A.a[q.i].base = q.y; A.setStance(q.i, { desk: 'pr-desk', pal: 'pr-radio', fan: 'pr-film', reporter: 'pr-mic', cam: 'pr-tripod', shoulder: 'pr-cam', photo: 'pr-photo' }[q.role], q.role === 'reporter' ? { idle: 1 } : q.role === 'desk' ? { height: 0.45, heat: 0.3 } : q.role === 'pal' ? { height: 0.47 } : q.role === 'photo' ? { height: 0.42, up: 0 } : {}); q.st = 'base'; A.place(q.i, q.role === 'cam' ? q.x - Math.sin(q.f) * 0.72 : q.x, q.role === 'cam' ? q.z - Math.cos(q.f) * 0.72 : q.z, q.f); }
  leave() { if (this.A) for (const q of this.crew) { this.A.setProp(q.i, 'none'); this.A.setBase?.(q.i, null); this.A.setActive(q.i, false); } this.crew = []; if (this.k) { this.k.held.length = 0; this.k.M?.forEach((m, i) => i && m.makeScale(0, 0, 0)); } }
  /** Cede os atores para uma cena de corte (press-set.js) e os recebe de volta. */
  lend(on) { if (!this.A || !!this.lent === !!on) return on ? { actors: this.A, base: this.base, count: CREW } : null; this.lent = !!on; if (on) { this.leaveQuiet(); return { actors: this.A, base: this.base, count: CREW }; } for (let i = 0; i < CREW; i++) { this.A.setActive(this.base + i, false); this.A.setBase?.(this.base + i, null); this.A.setProp(this.base + i, 'none'); } for (const q of this.crew) { this.dress(q); this.seat(q); } this.update(0.001, null); if (this.later) { const p = this.later; this.later = null; this.set(p); } return null; }
  leaveQuiet() { for (const q of this.crew) this.A.setActive(q.i, false); this.k?.follow(0, 0.1, 0); if (this.k?.M) for (const q of this.crew) if (q.flash) this.k.hide(q.flash); }
  /** Reage ao que acontece em campo, com os mesmos cues que alimentam o som (9.5). */
  cue(c) {
    if (!c || !this.crew.length || this.lent) return; const T = this.t; if (c.type === 'goal') { this.loud = T + 5.2; this.heat = 1; for (const q of this.crew) if (q.role === 'photo') q.next = Math.min(q.next, T + 0.15 + q.n * 0.31); } else if (c.type === 'attack') this.heat = Math.max(this.heat, 0.35 + 0.65 * (c.danger || 0)); else if (c.type === 'near' || c.type === 'save') { this.heat = 0.95; for (const q of this.crew) if (q.role === 'photo') q.next = Math.min(q.next, T + 0.1 + q.n * 0.33); } else if (c.type === 'entrance' || c.type === 'fulltime') for (const q of this.crew) if (q.role === 'photo') q.next = Math.min(q.next, T + 0.3 + q.n * 0.37);
  }
  /** dt em segundos; ball: { x, z } em coordenadas do campo. Chame depois de actors.update(). */
  update(dt, ball) {
    const k = this.k, A = this.A; this.t += dt; if (!k?.M || !A || this.lent) return; const T = this.t, B = ball || this.last || { x: 0, z: 0 }; if (ball) this.last = { x: ball.x, z: ball.z }; this.heat += (0.3 - this.heat) * (1 - Math.exp(-dt * 0.45)); const gol = T < this.loud;
    for (const q of this.crew) {
      const a = A.a[q.i];
      if (q.role === 'desk') { if (gol !== (q.st === 'gol')) { q.st = gol ? 'gol' : 'base'; A.setStance(q.i, gol ? 'pr-gol' : 'pr-desk', { height: 0.45, heat: this.heat, fade: 0.3 }); } else if (!gol) a.so.heat = this.heat; A.lookAt(q.i, B.x, B.z); }
      else if (q.role === 'pal') A.lookAt(q.i, B.x, B.z);
      else if (q.role === 'fan') { const v = gol || (T + q.t0) % 23 > 17; if (v !== (q.st === 'vlog')) { q.st = v ? 'vlog' : 'base'; const s = Math.sin(q.f), c = Math.cos(q.f), d = v ? -0.95 : 0.62; A.setStance(q.i, v ? 'pr-vlog' : 'pr-film'); A.place(q.i, q.spot.x - s * d, q.spot.z - c * d, v ? q.f + PI : q.f); } if (!v) A.lookAt(q.i, B.x, B.z); else A.lookAt(q.i, null); } // no gol, corre para a frente do celular e grava a própria reação
      else if (q.role === 'reporter') { const v = !gol && this.heat < 0.5 && (T + q.t0 * 3) % 19 > 13; if (v !== (q.st === 'live')) { q.st = v ? 'live' : 'base'; A.setStance(q.i, 'pr-mic', v ? { ask: 1, ear: q.n % 2 } : { idle: 1 }); } if (v) A.lookAt(q.i, q.x + 1.5, q.z + 9); else A.lookAt(q.i, B.x, B.z); }
      else if (q.role === 'cam') { const want = clamp(wrap(Math.atan2(B.x - q.x, B.z - q.z) - q.f), -0.85, 0.85); q.pan = (q.pan || 0) + (want - (q.pan || 0)) * (1 - Math.exp(-dt * 3.2)); const y = q.f + q.pan, s = Math.sin(y), c = Math.cos(y), m = k.M[q.head]; a.x = q.x - s * 0.72; a.z = q.z - c * 0.72; a.f = y; m.makeRotationY(y); m.setPosition(q.x, q.hy, q.z); m.multiply(TILT); }
      else if (q.role === 'shoulder') { const w = Math.atan2(B.x - q.x, B.z - q.z); a.f += wrap(w - a.f) * (1 - Math.exp(-dt * 3)); }
      else if (q.role === 'photo') { const d = Math.hypot(B.x - q.x, B.z - q.z), up = d < 12 || gol; a.so.up = up ? 1 : 0; a.so.aim = wrap(Math.atan2(B.x - q.x, B.z - q.z) - q.f); if (T > q.next) { q.next = T + (up ? 1.4 + ((q.n * 7 + T * 3) % 1.7) : 6 + ((q.n * 5) % 5)); if (up && a.gup > 0.6) q.fl = T; } }
    }
    k.follow(0, 0.1, 0); for (const q of this.crew) if (q.flash) { const on = !this.reduced && T - (q.fl ?? -9) < 0.075, m = k.M[q.flash], g = k.M[q.parts[0][0]]; if (on) m.copy(g).multiply(AHEAD); else m.makeScale(0, 0, 0); }
  }
  dispose() { this.leave(); this.k?.dispose(); this.k = null; this.group.removeFromParent(); }
}
const TILT = new THREE.Matrix4().makeRotationX(0.07), AHEAD = new THREE.Matrix4().makeTranslation(-0.02, 0.1, 0.12);
