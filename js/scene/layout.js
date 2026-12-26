// Planta do lote: medidas compartilhadas por terreno, prédios e câmera. +z é a frente (rua), +x é a direita.
export const LOT = { hw: 45, hd: 56, r: 22 };
export const STADIUM = { x: 0, z: -3 };
export const FIELD = { a: 16, b: 10.5 };           // meia-medida do gramado
export const GATE = { x: 8, z: 46.5 };
export const PLAZA = { x: 8, z: 35.5, r: 5.2 };
/** Lotes das obras: centro, medida e inclinação leve do prédio. */
export const PLOTS = {
  stadium: { x: STADIUM.x, z: STADIUM.z, w: 57, d: 46 },
  gym: { x: -27, z: -39, w: 20, d: 15 },
  office: { x: -2, z: -42.5, w: 18, d: 14 },
  academy: { x: 24.5, z: -38.5, w: 23, d: 17 },
  pitch: { x: -28, z: 35.5, w: 23, d: 15 },
  medical: { x: -6.6, z: 36, w: 15, d: 14 },
  store: { x: 25, z: 35.5, w: 19, d: 14 },
};
/** Contorno do lote com recuo d: fundo arredondado, frente reta até z = front. Da frente direita, pelo fundo, à frente esquerda. */
export function outline(d = 0, front = LOT.hd, seg = 10) {
  const x = LOT.hw - d, c = LOT.hd - LOT.r, r = LOT.r - d, P = [[x, front]];
  for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI / 2; P.push([x - r + Math.cos(t) * r, -c - Math.sin(t) * r]); }
  return [...P, ...P.map(([a, z]) => [-a, z]).reverse()];
}
export const IDS = ['stadium', 'pitch', 'gym', 'medical', 'academy', 'store', 'office'];
/** Meia-largura do lote em um dado z. */
export function halfWidthAt(z, inset = 0) {
  const { hw, hd, r } = LOT, c = hd - r, q = Math.abs(z) - c;
  if (q <= 0) return hw - inset;
  return hw - r + Math.sqrt(Math.max(0, r * r - q * q)) - inset;
}
