// Ângulos do replay do gol: atrás do gol, beira do campo e rasteira perto da linha de fundo. Módulo puro: sem Three.js e sem DOM.
// Para cada ângulo há alguns pontos de câmera; escolhe-se aquele em que nada fica colado na lente nem na frente da bola durante o trecho
// inteiro que vai ser reexibido: trave, travessão, rede, placa (a câmera baixa não sai do gramado) e gente.
import { GX, BZ, GW, GH, clamp, hyp } from './const.js';

export const ANGLES = ['atrás do gol', 'beira do campo', 'rasteira'];
const LX = GX + 1.1, LZ = BZ + 1;                // a câmera baixa não sai daqui: além disso há placas, alambrado e gente (os limites de shots.js)
const NET = 1.5;                                 // fundo da rede atrás da linha
const NEAR = 3.4;                                // trave ou gente mais perto que isso, dentro do quadro, está colada na lente

/** Pontos de câmera de cada ângulo. d: lado do gol (±1); s: lado em z de onde saiu o chute (±1).
 *  y: altura; w: meia-largura visível no alvo, que cresce com a distância (far); clip: fração da distância que a lente ignora;
 *  high: câmera alta, livre dos limites do gramado; stop: até onde o olhar acompanha a bola para o lado do gol. */
export function candidates(d, s) {
  const back = (x, y, z) => ({ n: 0, x: d * (GX + x), y, z, w: 4.3, far: 0.3, clip: 0.5, high: true, stop: GX - 0.9 });
  const side = (x, y = 1.15) => ({ n: 1, x: d * x, y, z: BZ + 0.9, w: 3.6, far: 0.24, clip: 0.34, stop: GX });
  const low = (x, z, y = 0.85) => ({ n: 2, x: d * x, y, z, w: 3.5, far: 0.24, clip: 0.34, stop: GX });
  return [
    // atrás do gol: alta e recuada, por cima das placas e da rede; do lado oposto ao do chute primeiro, para a bola vir de frente
    back(6.2, 6.4, -s * 2.6), back(6.2, 6.4, s * 2.6), back(7.2, 7.6, -s * 0.9), back(5.4, 5.6, -s * 4.4),
    // beira do campo, na altura do joelho, lente fechada (cinejornal); se há gente na frente, um pouco mais alta
    side(9.2), side(11.4), side(7), side(13.4), side(5), side(15), side(9.2, 1.8), side(11.4, 1.8), side(13.4, 1.8), side(7, 1.8),
    // rasteira perto da linha de fundo, pela frente do gol: a bola na rede aparece pela boca do gol, não por trás da trave
    low(13.3, -s * 8.6), low(13.3, s * 8.6), low(12.2, -s * 9.7), low(12.2, s * 9.7), low(14.5, -s * 9.9), low(14.5, s * 9.9), low(10.8, -s * 9.4), low(10.8, s * 9.4),
  ];
}

/** Menor distância entre o segmento a→b (linha de visada) e o segmento p→q (um ferro do gol). Devolve [distância, fração ao longo de a→b]. */
function gap(ax, ay, az, bx, by, bz, px, py, pz, qx, qy, qz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = qx - px, vy = qy - py, vz = qz - pz, wx = ax - px, wy = ay - py, wz = az - pz;
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? clamp((B * s + E) / C, 0, 1) : 0; s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0;
  return [Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t), s];
}
/** Onde a visada a→b entra no volume da rede do gol do lado d: fração ao longo dela, -1 se não entra, 0 se a câmera está dentro; face 'front' se entra pela boca do gol. */
function net(d, ax, ay, az, bx, by, bz) {
  const x0 = d > 0 ? GX + 0.03 : -GX - NET, x1 = d > 0 ? GX + NET : -GX - 0.03, L = [[ax, bx - ax, x0, x1], [ay, by - ay, -1, GH], [az, bz - az, -GW, GW]]; let t0 = 0, t1 = 1, face = -1;
  for (let i = 0; i < 3; i++) { const [o, v, lo, hi] = L[i]; if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) return { t: -1 }; continue; } let a = (lo - o) / v, b = (hi - o) / v; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; face = i; } if (b < t1) t1 = b; if (t0 > t1) return { t: -1 }; }
  return { t: t0, front: face === 0 && Math.abs(ax) < GX };
}

/**
 * Quanto um ponto de câmera atrapalha no trecho. S: amostras [{ x, y, z (bola), after (depois do chute), P: [x0, z0, x1, z1, ...] (gente) }].
 * Devolve { cost, bar, net, people, why }: tudo zero é quadro limpo.
 */
export function cost(c, d, S) {
  const o = { cost: 0, bar: 0, net: 0, people: 0, glued: 0 }; if (!c.high && (Math.abs(c.x) > LX + 1e-6 || Math.abs(c.z) > LZ + 1e-6)) { o.cost = 1e3; return o; }
  const gx = d * GX, bars = [[gx, 0, -GW, gx, GH, -GW], [gx, 0, GW, gx, GH, GW], [gx, GH, -GW, gx, GH, GW]];
  for (const q of S) {
    const k = q.after ? 1.6 : 1, bx = clamp(q.x, -c.stop, c.stop), l = Math.hypot(bx - c.x, q.y - c.y, q.z - c.z) || 1, cone = Math.atan(Math.max(c.w * 0.78, l * c.far) * 1.25 / l) + 0.06;
    for (const b of bars) {
      const [g, f] = gap(c.x, c.y, c.z, q.x, q.y, q.z, ...b); if (g < 0.34 && f < 0.97) o.bar += k * clamp((4.5 / Math.max(0.6, f * l)) ** 2, 0.12, 6);   // ferro na frente da bola: de longe é um risco fino; de perto tapa o lance
      // ferro perto da lente e dentro do quadro: cinco pontos ao longo dele
      for (let i = 0; i <= 4; i++) { const u = i / 4, px = b[0] + (b[3] - b[0]) * u - c.x, py = b[1] + (b[4] - b[1]) * u - c.y, pz = b[2] + (b[5] - b[2]) * u - c.z, L = Math.hypot(px, py, pz); if (L >= NEAR) continue; const cs = (px * (bx - c.x) + py * (q.y - c.y) + pz * (q.z - c.z)) / (L * l); if (Math.acos(clamp(cs, -1, 1)) < cone) { o.glued += k * (NEAR - L) * 0.8; break; } }
    }
    const N = net(d, c.x, c.y, c.z, q.x, q.y, q.z); if (N.t === 0) o.net += 40; else if (N.t > 0 && !N.front) o.net += k * (N.t * l < NEAR ? 5 : 0.12); // pela boca do gol é de graça; de longe, através da malha, quase; rede perto da lente, não
    const P = q.P; if (P) for (let i = 0; i < P.length; i += 2) {
      const px = P[i] - c.x, pz = P[i + 1] - c.z; if (px > 500) continue; const lx = q.x - c.x, lz = q.z - c.z, l2 = lx * lx + lz * lz || 1, f = (px * lx + pz * lz) / l2; if (f < 0.02 || f > 0.88) continue;
      const off = hyp(px - lx * f, pz - lz * f), hy = c.y + (q.y - c.y) * f, dist = f * Math.sqrt(l2); if (hy > 2.1) continue;      // a visada passa por cima da cabeça
      if (off < 0.55) o.people += k * (1.2 - off) * (1 + 3 / Math.max(0.6, dist));
      else if (dist < NEAR && off < c.w * dist / l) o.glued += k * (NEAR - dist) * 0.5;             // não tapa a bola, mas enche o quadro
    }
  }
  const n = S.length || 1; o.bar /= n; o.net /= n; o.people /= n; o.glued /= n; o.cost = o.bar * 3 + o.glued * 3 + o.net + o.people; return o;
}

/** Escolhe o ponto de câmera do replay. `want`: ângulo sorteado (0, 1 ou 2). Fica nele, no ponto mais limpo, a não ser que todos os pontos
 *  dele tenham defeito de lente (ferro ou rede na frente, gente colada) ou gente tapando a bola quase o tempo todo; aí vai o mais limpo de todos. */
export function pick(d, s, S, want = 0) {
  const L = candidates(d, s); let best = null, any = null;
  for (let i = 0; i < L.length; i++) { const c = L[i], q = c.q = cost(c, d, S); c.score = q.cost + i * 0.012; c.ok = q.bar * 3 + q.glued * 3 + q.net < 0.6 && q.people < 1.6; if (c.n === want && c.ok && (!best || c.score < best.score)) best = c; if (!any || c.score < any.score) any = c; }
  return best || any;
}
