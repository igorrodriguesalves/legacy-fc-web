// Uma direção de reflexo por quadrante. A bancada ou a fileira na cobertura
// entra com o tamanho anotado na montagem do estádio, nas duas escalas.
import { REAL, MAQUETE } from './scale.js';

export function lampProfile(lamps, R = MAQUETE) {
  if (!lamps.length) return null;
  let sx = 0, sy = 0, sz = 0, total = 0;
  for (const [x, y, z, size] of lamps) {
    const weight = size || 1;
    sx += Math.abs(x) * weight;
    sy += y * weight;
    sz += Math.abs(z) * weight;
    total += weight;
  }
  // O shader do campo mede x e z na régua real, mesmo na Clássica.
  const kx = REAL.a / R.a, kz = REAL.b / R.b;
  return [sx * kx / total, sy * Math.sqrt(kx * kz) / total, sz * kz / total];
}

// O céu registra o estádio atual e os dois materiais do campo compartilham a direção.
export function lampUniform(sky) {
  return sky.fieldLamp ??= { value: [0, 0, 0] };
}

// Um quadrilátero por banco. A borda próxima oculta na transmissão não projeta
// feixes soltos sobre a bola. A câmera dá a largura final no vértice.
export function beamLayout(lamps) {
  const origin = [], corners = [], index = [];
  for (const [x, y, z, size] of lamps) {
    if (z > 5 || !(y > 0)) continue; // mesmo corte dos halos de StadiumLight
    const start = origin.length / 3;
    for (const t of [0, 1]) for (const side of [-1, 1]) {
      origin.push(x, y, z);
      corners.push(side, t, size || 1);
    }
    index.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  }
  return { origin, corners, index };
}

// Mesmo número de passadas na malha de longe, no tapete de perto e no acabamento.
export function stripeCount(level, R) {
  if (level < 2) return R.real ? 10 : 8;
  return R.real ? 18 : 16;
}
