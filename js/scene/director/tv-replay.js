// Ângulos do replay do gol: atrás do gol, beira do campo e rasteira perto da linha de fundo. Módulo puro: sem Three.js e sem DOM.
// Para cada ângulo há alguns pontos de câmera; escolhe-se aquele em que nada fica colado na lente nem na frente da bola durante o trecho
// inteiro que vai ser reexibido: trave, travessão, rede, placa (a câmera baixa não sai do gramado), gente e bandeira de torcida.
import { clamp, hyp } from './const.js';
import { REAL, GX, BZ, GW, GH, NET as FUNDO } from './tv-frame.js';

export const ANGLES = ['atrás do gol', 'beira do campo', 'rasteira'];
const LX = GX + (REAL ? 3 : 1.1), LZ = BZ + (REAL ? 2.5 : 1);                // a câmera baixa não sai daqui: além disso há placas, alambrado e gente (os limites de shots.js)
const NET = FUNDO, SLOPE = REAL ? 0.53 : 0.7, ENDZ = REAL ? 14 : 8;   // fundo da rede; inclinação da arquibancada (degrau de 0,42 por 0,8 na real); meia-largura da torcida de trás do gol
//                                 // fundo da rede atrás da linha
const NEAR = 3.4;                                // trave ou gente mais perto que isso, dentro do quadro, está colada na lente

/** Pontos de câmera de cada ângulo. d: lado do gol (±1); s: lado em z de onde saiu o chute (±1).
 *  y: altura; w: meia-largura visível no alvo, que cresce com a distância (far); clip: fração da distância que a lente ignora (quem está
 *  nesse trecho some inteiro: é a proteção de primeiro plano; a câmera baixa ignora menos, para não comer o gramado da borda de baixo);
 *  high: câmera alta, livre dos limites do gramado; stop: até onde o olhar acompanha a bola para o lado do gol.
 *  st: a arquibancada de trás desse gol, se quem monta a partida souber: { x: distância da primeira fila ao centro, top: altura da última,
 *  secs: [[z0, z1], ...] faixas em z com bandeira e bateria (setor da organizada, canto visitante) }. A câmera de trás do gol fica no meio
 *  da arquibancada; dentro de uma dessas faixas (com 2,5 de folga) teria bandeira na frente da lente (`flag`), e aí vale a do poste (`pole`):
 *  à frente da primeira fila, mais perto e mais de cima, com a torcida inteira atrás dela. */
export function candidates(d, s, st = null) {
  if (REAL) return reais(d, s, st);
  const hot = (z) => !!st && st.secs.some(([a, b]) => z > a - 2.5 && z < b + 2.5), ex = st ? clamp(st.x - 1, GX + 1.9, GX + 3.4) - GX : 0, ey = 5.4 - (ex - 2.2) * 0.55;
  const back = (x, y, z) => ({ n: 0, x: d * (GX + x), y, z, w: 4.3, far: 0.3, clip: 0.5, high: true, stop: GX - 0.9, flag: hot(z) });
  const side = (x, y = 1.15, k = 1) => ({ n: 1, x: d * x, y, z: k * (BZ + 0.9), w: 3.6, far: 0.24, clip: 0.5, stop: GX });
  const low = (x, z, y = 0.85) => ({ n: 2, x: d * x, y, z, w: 3.5, far: 0.24, clip: 0.46, stop: GX });
  return [
    // atrás do gol: alta e recuada, por cima das placas e da rede; do lado oposto ao do chute primeiro, para a bola vir de frente
    back(6.2, 6.4, -s * 2.6), back(6.2, 6.4, s * 2.6), back(7.2, 7.6, -s * 0.9), back(5.4, 5.6, -s * 4.4), back(7.2, 7.6, s * 0.9), back(5.4, 5.6, s * 4.4),
    ...(st ? [[ey, -s * 1.3], [ey, s * 1.3], [ey + 0.4, -s * 0.4], [ey - 0.2, -s * 2.8], [ey - 0.2, s * 2.8]].map(([y, z]) => ({ ...back(ex, y, z), flag: false, pole: true, stop: GX + 0.2, clip: 0.22 })) : []),
    // beira do campo, na altura do joelho, lente fechada (cinejornal); se há gente na frente ou grande no primeiro plano, mais alta
    side(9.2), side(11.4), side(7), side(13.4), side(5), side(15), side(9.2, 1.8), side(11.4, 1.8), side(13.4, 1.8), side(7, 1.8), side(9.2, 2.6), side(11.4, 2.6), side(13.4, 2.6),
    // a mesma beira, do outro lado do campo (ângulo invertido): quando o lance nasce colado na lateral de cá, quem cruza fica na frente da lente
    side(9.2, 1.15, -1), side(11.4, 1.15, -1), side(13.4, 1.15, -1), side(7, 1.15, -1), side(9.2, 1.8, -1), side(11.4, 1.8, -1), side(13.4, 1.8, -1),
    // rasteira perto da linha de fundo, pela frente do gol: a bola na rede aparece pela boca do gol, não por trás da trave
    low(13.3, -s * 8.6), low(13.3, s * 8.6), low(12.2, -s * 9.7), low(12.2, s * 9.7), low(14.5, -s * 9.9), low(14.5, s * 9.9), low(10.8, -s * 9.4), low(10.8, s * 9.4), low(13.3, -s * 8.6, 1.5), low(13.3, s * 8.6, 1.5), low(12.2, -s * 9.7, 1.5), low(12.2, s * 9.7, 1.5),
  ];
}

/** Os mesmos três ângulos na proporção real, em metros: o gol tem 7,32 m, a área 16,5 m de fundo e a primeira fila fica de 6 a 13 m da linha. */
function reais(d, s, st) {
  const hot = (z) => !!st && st.secs.some(([a, b]) => z > a - 3 && z < b + 3), ex = st ? clamp(st.x - 1.5, GX + 3.5, GX + 9) - GX : 0, ey = 7.8 - (ex - 3.5) * 0.3;
  const back = (x, y, z) => ({ n: 0, x: d * (GX + x), y, z, w: 6.4, far: 0.3, clip: 0.5, high: true, stop: GX - 2, flag: hot(z) });
  const side = (x, y = 1.3, k = 1) => ({ n: 1, x: d * (GX - x), y, z: k * (BZ + 2.2), w: 4, far: 0.155, clip: 0.5, stop: GX });
  const low = (x, z, y = 0.9) => ({ n: 2, x: d * (GX - x), y, z, w: 5, far: 0.26, clip: 0.46, stop: GX });
  return [
    back(13, 9.5, -s * 3.8), back(13, 9.5, s * 3.8), back(15.5, 11, -s * 1.3), back(11.5, 8.5, -s * 6.5), back(15.5, 11, s * 1.3), back(11.5, 8.5, s * 6.5),
    ...(st ? [[ey, -s * 2], [ey, s * 2], [ey + 0.5, -s * 0.6], [ey - 0.3, -s * 4.2], [ey - 0.3, s * 4.2]].map(([y, z]) => ({ ...back(ex, y, z), flag: false, pole: true, stop: GX + 0.5, clip: 0.22 })) : []),
    side(20), side(13), side(27), side(7), side(34), side(2.5), side(20, 2.2), side(13, 2.2), side(7, 2.2), side(27, 2.2), side(20, 3.4), side(13, 3.4), side(7, 3.4),
    side(20, 1.3, -1), side(13, 1.3, -1), side(7, 1.3, -1), side(27, 1.3, -1), side(20, 2.2, -1), side(13, 2.2, -1), side(7, 2.2, -1),
    low(6, -s * 14), low(6, s * 14), low(9, -s * 16), low(9, s * 16), low(3.5, -s * 17), low(3.5, s * 17), low(12, -s * 15), low(12, s * 15), low(6, -s * 14, 1.6), low(6, s * 14, 1.6), low(9, -s * 16, 1.6), low(9, s * 16, 1.6),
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
 * Devolve { cost, bar, net, people, glued, flag, big }: tudo zero é quadro limpo. `st`: a arquibancada de trás do gol (ver `candidates`).
 * `a`: proporção da área livre: deitada, o quadro pega mais dos lados; em pé, mais de cima e de baixo (a torcida da frente da câmera).
 * `below`: quanto a tela desce abaixo do centro da área livre, em meias-alturas dela (1 = sem painel embaixo): o plano de corte não pode
 * comer o gramado até lá, e é isso que limita o primeiro plano que a câmera baixa consegue ignorar.
 * flag: bandeira ou cabeça de torcedor entre a lente e o lance; big: jogador grande no primeiro plano (mais de 8% da área livre).
 */
export function cost(c, d, S, st = null, a = 1, below = 1) {
  const o = { cost: 0, bar: 0, net: 0, people: 0, glued: 0, flag: 0, big: 0 }; if (!c.high && (Math.abs(c.x) > LX + 1e-6 || Math.abs(c.z) > LZ + 1e-6)) { o.cost = 1e3; return o; }
  const gx = d * GX, bars = [[gx, 0, -GW, gx, GH, -GW], [gx, 0, GW, gx, GH, GW], [gx, GH, -GW, gx, GH, GW]], u = clamp((0.9 - a) / 0.28, 0, 1), tl = u * u * (3 - 2 * u);
  for (const q of S) {
    const k = q.after ? 1.6 : 1, bx = clamp(q.x, -c.stop, c.stop), l = Math.hypot(bx - c.x, q.y - c.y, q.z - c.z) || 1;
    // o quadro no alvo (meia-largura e meia-altura que a área livre mostra) e a base da câmera: f para o alvo, r para a direita, u para cima
    // (com a área livre bem em pé, `aim` fecha a largura até 26% e olha um pouco mais para baixo: aqui vale a mesma conta)
    const q0 = Math.max(c.w * 0.78, l * c.far), qw = q0 * (1 - 0.26 * tl), hw = Math.max(qw, q0 * 0.75 * a), hh = Math.max(q0 * 0.75, qw / a), vs = a < 1 ? (0.1 - 0.24 * tl) * (hh - hw) : 0, fx = (bx - c.x) / l, fy = (q.y - c.y) / l, fz = (q.z - c.z) / l, rl = Math.hypot(fx, fz) || 1, rx = -fz / rl, rz = fx / rl;
    const seen = (x, y, z, far, pad) => { const L = Math.hypot(x, y, z), dp = x * fx + y * fy + z * fz; return L <= far && L <= 0.8 * l && dp > 0.3 && Math.abs(x * rx + z * rz) <= dp * hw / l * pad && Math.abs(-x * rz * fy + y * rl + z * rx * fy - vs * dp / l) <= dp * hh / l * pad; };
    for (const b of bars) {
      const [g, f] = gap(c.x, c.y, c.z, q.x, q.y, q.z, ...b); if (g < 0.34 && f < 0.97) o.bar += k * clamp((4.5 / Math.max(0.6, f * l)) ** 2, 0.12, 6);   // ferro na frente da bola: de longe é um risco fino; de perto tapa o lance
      // ferro perto da lente e dentro do quadro: cinco pontos ao longo dele
      for (let i = 0; i <= 4; i++) { const w = i / 4, px = b[0] + (b[3] - b[0]) * w - c.x, py = b[1] + (b[4] - b[1]) * w - c.y, pz = b[2] + (b[5] - b[2]) * w - c.z, L = Math.hypot(px, py, pz); if (L < NEAR && seen(px, py, pz, NEAR, 1.12)) { o.glued += k * (NEAR - L) * 0.8; break; } }
    }
    const pd = Math.asin(clamp(-fy, -1, 1)), dn = pd + Math.atan(below * hh / l), near = clamp(Math.min(c.clip * l, dn > 0.02 ? c.y / Math.sin(dn) * Math.cos(dn - pd) * 0.92 : 1e3), 0.3, 60);   // o plano de corte que `aim` vai usar
    // torcida entre a lente e o lance: a arquibancada é uma cunha da primeira fila para trás. Bandeira (até uns 4 acima do degrau) nas faixas
    // dos setores animados; cabeça e braço de quem está nas filas da frente da câmera, que o quadro em pé pega na borda de baixo
    if (st && c.high) seek: {
      const surf = (x) => Math.min(st.top, (x - st.x) * SLOPE);
      for (const [z0, z1] of st.secs) for (let x = st.x; x < st.x + 7.6; x += 1.5) for (let z = z0; z < z1 + 0.76; z += 1.5) for (const h of [1.2, 3.6]) if (seen(d * x - c.x, surf(x) + h - c.y, Math.min(z, z1) - c.z, 9, 1.05)) { o.flag += k; break seek; }
      for (let x = st.x; x < st.x + 6.1; x += 1.5) for (let z = Math.max(-ENDZ, c.z - 4.5); z <= Math.min(ENDZ, c.z + 4.5); z += 1.5) if (seen(d * x - c.x, surf(x) + 2 - c.y, z - c.z, 7, 1)) { o.flag += k; break seek; }
    }
    const N = net(d, c.x, c.y, c.z, q.x, q.y, q.z); if (N.t === 0) o.net += 40; else if (N.t > 0 && !N.front) o.net += k * (N.t * l < NEAR ? 5 : 0.12); // pela boca do gol é de graça; de longe, através da malha, quase; rede perto da lente, não
    const P = q.P; if (P) for (let i = 0; i < P.length; i += 2) {
      const px = P[i] - c.x, pz = P[i + 1] - c.z; if (px > 500) continue; const lx = q.x - c.x, lz = q.z - c.z, l2 = lx * lx + lz * lz || 1, f = (px * lx + pz * lz) / l2; if (f < 0.02 || f > 0.88) continue;
      const off = hyp(px - lx * f, pz - lz * f), hy = c.y + (q.y - c.y) * f, dist = f * Math.sqrt(l2); if (hy > 2.1) continue;      // a visada passa por cima da cabeça
      if (off < 0.55) o.people += k * (1.2 - off) * (1 + 3 / Math.max(0.6, dist));
      else if (dist < NEAR && off < c.w * dist / l) o.glued += k * (NEAR - dist) * 0.5;             // não tapa a bola, mas enche o quadro
      // grande no primeiro plano: além do trecho que a lente ignora e bem antes da bola, tomando mais de 8% da área livre
      const dp = px * fx + (1 - c.y) * fy + pz * fz; if (dp > near && dp < 0.62 * l && Math.abs(px * rx + pz * rz) < dp * hw / l + 0.3) { const cover = Math.min(1, 0.95 * l / (hh * dp)) * 0.3 * l / (hw * dp); if (cover > 0.08) o.big += k * Math.min(2, (cover - 0.08) * 10); }
    }
  }
  const n = S.length || 1; o.bar /= n; o.net /= n; o.people /= n; o.glued /= n; o.flag /= n; o.big /= n; o.cost = o.bar * 3 + o.glued * 3 + o.net + o.people + o.flag * 4 + o.big * 2.5; return o;
}

/** Escolhe o ponto de câmera do replay. `want`: ângulo sorteado (0, 1 ou 2). Fica nele, no ponto mais limpo, a não ser que todos os pontos
 *  dele tenham defeito de lente (ferro, rede ou bandeira na frente, gente colada) ou gente tapando a bola quase o tempo todo; aí vai o mais
 *  limpo de todos. A câmera do poste só entra quando a da arquibancada não serve. */
export function pick(d, s, S, want = 0, st = null, a = 1, below = 1) {
  const L = candidates(d, s, st); let best = null, any = null;
  for (let i = 0; i < L.length; i++) { const c = L[i], q = c.q = cost(c, d, S, st, a, below); c.score = q.cost + i * 0.012 + (c.flag ? 3 : 0) + (c.pole ? 0.3 : 0); c.ok = !c.flag && q.flag < 0.05 && q.big < 0.2 && q.bar * 3 + q.glued * 3 + q.net < 0.6 && q.people < 1.6; if (c.n === want && c.ok && (!best || c.score < best.score)) best = c; if (!any || c.score < any.score) any = c; }
  return best || any;
}
