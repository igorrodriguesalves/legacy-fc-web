// Enquadramento da câmera de transmissão: nível 1 (jogo corrido), nível 2 (lance importante com a bola rolando) e a regra que escolhe entre eles.
// Módulo puro: sem Three.js e sem DOM. Coordenadas do gramado (x ao longo do campo, z na direção da câmera), ângulos em radianos.
// A vista é uma órbita em volta de um alvo no chão, como a do rig: { x, y, z, yaw, pitch, d, s }. Rumo 0 olha da lateral para o fundo;
// rumo negativo vira para o gol de x positivo. `s` é a escala no alvo, em px por unidade de campo: o foco da lente é s * d.
import { GX, BZ, GW, GH, BOX_X, BOX_Z, clamp, lerp } from './const.js';

export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = (rate, dt) => 1 - Math.exp(-dt * rate);

/** Mola criticamente amortecida, passo exato (estável com qualquer dt). o: { x, v }; g: destino; w: rigidez em rad/s. */
export function spring(o, g, w, dt) { const e = o.x - g, k = o.v + w * e, q = Math.exp(-w * dt); o.x = g + (e + k * dt) * q; o.v = (o.v - k * w * dt) * q; return o.x; }

// ---- O que muda com a proporção da área livre -------------------------------------------------------------------------------------------
/** a = largura / altura da área livre. Em pé (a < 0,85) a tela é estreita: menos campo, câmera mais alta e diagonal mais forte no nível 2.
 *  Deitado (a > 1,6): mais campo, câmera de lado. No meio (celular com o painel a meia altura, computador com painel ao lado) mistura os dois. */
export function layout(a, o = {}) {
  const wide = smooth(0.85, 1.6, a), tall = 1 - smooth(0.62, 1.25, a);
  o.a = a; o.wide = wide; o.tall = tall;
  o.W1 = clamp(15.2 * a, 14.5, 22.5);              // nível 1: quanto do comprimento do campo cabe na largura (de 32). O gramado enche a altura
  o.pitch1 = lerp(0.66, 0.8, tall);              // 38° deitado, 46° em pé: em pé sobra altura, a câmera sobe para o gramado ocupar a tela
  o.d1 = 46;                                     // longe e de lente fechada: pouca perspectiva, o desenho dos times fica legível
  o.pan1 = lerp(0.15, 0.09, wide);               // giro leve conforme a bola vai para as pontas (posição, nunca posse: não balança)
  o.yaw2 = lerp(0.25, 0.44, smooth(0.65, 1.25, a)); // nível 2: gira 14° em pé e 25° deitado. A grande área é funda e estreita: em pé, girar mais
                                                 // só a espalharia na largura que falta; a diagonal vem da perspectiva, como na referência
  o.pitch2 = lerp(0.6, 0.54, wide);              // 34° em pé, 31° deitado
  o.d2 = 25;                                     // perto e de lente aberta: a grande área ganha perspectiva
  o.zoom0 = 1.18; o.zoom1 = lerp(1.75, 1.55, wide); // nível 2 fecha de 1,18× a 1,75× sobre o nível 1
  o.top2 = lerp(0.14, 0.11, wide);               // respiro em cima (placas e arquibancada), em fração da altura livre
  o.near2 = lerp(BOX_Z, 3.6, smooth(1.35, 1.75, a)); // bem deitado, o canto de cá da grande área junto à linha de fundo sai do quadro e o gol encosta na borda
  o.past = lerp(1.6, 2.6, wide);                 // nível 1 nas pontas: quanto o quadro passa da linha de fundo (rede, placas e um pouco da torcida)
  return o;
}

// ---- Projeção (a mesma conta do rig) ----------------------------------------------------------------------------------------------------
const R = [1, 0, 0], U = [0, 1, 0], F = [0, 0, -1];
function basis(yaw, pitch) { const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch); R[0] = c; R[2] = -s; U[0] = -s * sp; U[1] = cp; U[2] = -c * sp; F[0] = -s * cp; F[1] = -sp; F[2] = -c * cp; }
/** Onde um ponto cai na tela: px a partir do centro da área livre, y para cima; o.w é a distância ao longo do eixo da câmera. */
export function project(V, x, y, z, o = {}) { basis(V.yaw, V.pitch); const qx = x - V.x, qy = y - V.y, qz = z - V.z, w = V.d + qx * F[0] + qy * F[1] + qz * F[2], k = V.s * V.d / Math.max(0.5, w); o.x = (qx * R[0] + qz * R[2]) * k; o.y = (qx * U[0] + qy * U[1] + qz * U[2]) * k; o.w = w; return o; }
/** Até onde o chão aparece a partir do alvo, embaixo (near) e em cima (far) de uma área livre de altura h, em unidades de campo. */
export function reach(V, h, o = {}) { const f = V.s * V.d, sp = Math.sin(V.pitch), cp = Math.cos(V.pitch), hy = h / 2, q = f * sp - hy * cp; o.near = hy * V.d / (f * sp + hy * cp); o.far = q > 1e-3 ? Math.min(99, hy * V.d / q) : 99; return o; }

/** Põe os n pontos de P (x, y, z em sequência) dentro da área livre, mexendo só no alvo e na escala de V; rumo, inclinação e distância ficam.
 *  o: { w, h } da área livre; mx, mt, mb: margens em px; ax, ay: para onde vai a sobra (-1 esquerda ou embaixo, 1 direita ou em cima: os pontos
 *  encostam nesse lado); smin, smax: limites da escala. Parte do V recebido, então de um quadro para o outro converge e não treme.
 *  Devolve a folga: 1 ou mais, coube; menos de 1, quanto faltou (a escala bateu no mínimo). */
export function fit(V, P, n, o) {
  basis(V.yaw, V.pitch); const sp = Math.sin(V.pitch), W = o.w - 2 * o.mx, H = o.h - o.mt - o.mb, cy = (o.mb - o.mt) / 2, sy0 = Math.sin(V.yaw), cy0 = Math.cos(V.yaw); let need = 1;
  for (let k = 0; k < 8; k++) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const qx = P[i * 3] - V.x, qy = P[i * 3 + 1] - V.y, qz = P[i * 3 + 2] - V.z, q = V.s * V.d / Math.max(0.5, V.d + qx * F[0] + qy * F[1] + qz * F[2]), sx = (qx * R[0] + qz * R[2]) * q, sy = (qx * U[0] + qy * U[1] + qz * U[2]) * q; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy; }
    const s = clamp(V.s * Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)), o.smin, o.smax), q = s / V.s; x0 *= q; x1 *= q; y0 *= q; y1 *= q;
    const mx = (x0 + x1) / 2 - o.ax * (W - (x1 - x0)) / 2, my = (y0 + y1) / 2 - cy - o.ay * (H - (y1 - y0)) / 2, dx = mx / s, dg = my / (s * sp);
    V.x += R[0] * dx - sy0 * dg; V.z += R[2] * dx - cy0 * dg; V.s = s; need = Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0));
  }
  return need;
}
/** Garante um ponto dentro da área livre, com margens em px (mx dos lados, mt em cima, mb embaixo). Só o alvo anda: de lado para acertar a
 *  largura, para frente ou para trás para acertar a altura. A conta é exata, perspectiva incluída. Devolve quanto andou. */
export function keepIn(V, x, y, z, o) {
  basis(V.yaw, V.pitch); const f = V.s * V.d, sp = Math.sin(V.pitch), cp = Math.cos(V.pitch), hx = o.w / 2 - o.mx; let moved = 0;
  let qx = x - V.x, qy = y - V.y, qz = z - V.z, w = Math.max(0.5, V.d + qx * F[0] + qy * F[1] + qz * F[2]), a = qx * R[0] + qz * R[2];
  const lim = hx * w / f; if (Math.abs(a) > lim) { const d = a - Math.sign(a) * lim; V.x += R[0] * d; V.z += R[2] * d; moved += Math.abs(d); qx = x - V.x; qz = z - V.z; }
  w = Math.max(0.5, V.d + qx * F[0] + qy * F[1] + qz * F[2]); const b = qx * U[0] + qy * U[1] + qz * U[2], sy = b * f / w, top = o.h / 2 - o.mt, bot = -(o.h / 2 - o.mb), e = sy > top ? top : sy < bot ? bot : null;
  if (e !== null) { const q = f * sp - e * cp; if (q > 1e-3) { const d = (f * b - e * w) / q; V.x -= Math.sin(V.yaw) * d; V.z -= Math.cos(V.yaw) * d; moved += Math.abs(d); } }
  return moved;
}

// ---- Nível 2: o que tem que caber ---------------------------------------------------------------------------------------------------------
/** Escreve em P os pontos que o nível 2 mostra: o gol (traves, travessão e fundo da rede), a grande área, a meia-lua, a bola com folga em
 *  volta, a cabeça de quem a leva e um respiro para trás, de onde vem a jogada. g: lado do gol (±1); near: até onde vai o canto de cá da
 *  área na linha de fundo; all = false deixa só o essencial (gol e bola), para quando o resto não cabe. Devolve quantos pontos. */
export function boxPoints(P, g, bx, bz, pad = 1.6, back = 3, near = BOX_Z, all = true) {
  let n = 0; const add = (x, y, z) => { P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; n++; };
  for (const z of [-GW, GW]) { add(g * GX, 0, z); add(g * GX, GH + 0.25, z); add(g * (GX + 1.2), 0.9, z); }
  if (all) { add(g * BOX_X, 0, -BOX_Z); add(g * GX, 0, -BOX_Z); add(g * BOX_X, 0, BOX_Z); add(g * GX, 0, near); add(g * 9.9, 0, 0); }
  const x = clamp(bx, -GX - 0.5, GX + 0.5), z = clamp(bz, -BZ - 0.4, BZ + 0.4); add(x, 2.1, z); if (all) add(x - g * back, 0, z); add(x + g * pad * 0.6, 0, z); add(x, 0, z - pad); add(x, 0, z + pad);
  return n;
}

// ---- Regra do nível 2 ---------------------------------------------------------------------------------------------------------------------
const ATTACK = { goal: 1, save: 1, miss: 1 };
export const newRule = () => ({ on: false, g: 1, want: 0, w: 0, why: '', hot: 0, cold: 0, age: 0, fast: 0 });
/**
 * O ataque virou lance importante? Lê só o estado do diretor e devolve o quanto fechar (0 a 1) em st.want, e o gol em st.g.
 *
 * Entra (depois de 0,3 s valendo, para não disparar com um chutão):
 *   - a jogada pediu (`cam.kind` 'box' ou 'set'): chance na área, finalização a caminho, falta e pênalti vistos de cima;
 *   - finalização no ar (`D.shot`);
 *   - bola no terço final com a posse de quem ataca: passou de 8,2 (a área começa em 11,1); em lance narrado de ataque, de 5.
 *     Passe em viagem conta pelo destino: o último passe para a área já fecha a câmera;
 *   - contra-ataque: quem leva a bola corre para o gol a mais de 4,3 u/s por 0,45 s, já no campo de ataque;
 *   - escanteio.
 * Fica até a jogada morrer: a bola recua para antes de 6,4 (3,5 no lance narrado), a posse troca ou a bola para; a condição tem que faltar
 * por 0,7 s (0,15 s em tiro de meta, lateral e saída de bola, e quando a defesa retoma a bola e sai correndo: é o contra-ataque nascendo),
 * e nunca fica menos de 1,5 s: a câmera não ameaça fechar e desiste.
 * Quanto fechar acompanha a profundidade (de 6,4 a 10,4), então recuar a bola abre a câmera aos poucos em vez de sair de uma vez.
 * `m` é o quanto a câmera já está fechada: o gol do lance só troca de lado com ela aberta.
 */
export function importance(D, kind, st, dt, m = 0) {
  const B = D.ball, C = D.cam, t = D.poss, K = D.restart; let hot = false, g = st.g, w = 0, why = '', quick = false, sure = false;
  const shot = D.shot && D.t >= D.shot.t && D.t - D.shot.t < D.shot.T + 0.7 && D.play;
  if (kind === 'box' || kind === 'set') { hot = sure = true; g = Math.sign(C.x) || st.g; w = 1; why = kind; }
  else if (kind === 'play' && D.scene === 'play' && !D.over) {
    if (K) { quick = true; if (K.type === 'corner') { hot = true; quick = false; g = Math.sign(K.x) || 1; w = 0.85; why = 'corner'; } }
    else if (shot) { hot = sure = true; g = D.dir(D.play.t); w = 1; why = 'shot'; }
    else if (t === 0 || t === 1) {
      const dir = D.dir(t), at = B.x * dir, o = B.owner, run = o && o.t === t ? o.vx * dir : 0, same = st.on && st.g === dir, play = D.play && D.play.t === t && ATTACK[D.play.ev?.type], out = play ? 3.5 : 6.4;
      const u = B.fl && !B.fl.back ? Math.max(at, Math.min(B.fl.x * dir, 13)) : at;   // o último passe já conta pelo destino: a câmera fecha enquanto a bola viaja
      st.fast = run > 4.3 && at > 1.5 ? st.fast + dt : Math.max(0, st.fast - dt * 1.5); const counter = st.fast > 0.45 || (same && st.why === 'counter' && st.fast > 0 && at > 1.5);
      if (u > (same ? out : play ? 5 : 8.2)) { hot = true; g = dir; w = Math.max(smooth(out, out + 4, u), play ? smooth(3.5, 8, u) : 0); why = play ? 'play' : 'third'; }
      if (counter) { hot = true; g = dir; if (w < 0.55) { w = 0.55; why = 'counter'; } }
      if (st.on && dir !== st.g && run > 4) quick = true;   // a defesa retomou a bola e já saiu correndo: a câmera larga o gol logo, para abrir
    }
  } else quick = true;
  if (hot) { st.hot += dt; st.cold = 0; } else { st.cold += dt; st.hot = 0; if (kind !== 'play') st.fast = 0; }
  if (st.on) { st.age += dt; if (hot && g !== st.g) st.on = false; else if (!hot && st.age > 1.5 && st.cold > (quick ? 0.15 : 0.7)) st.on = false; else if (hot) { st.w = w; st.why = why; } }
  if (!st.on && hot && (sure || st.hot > 0.3) && (g === st.g || m < 0.025)) { st.on = true; st.g = g; st.age = 0; st.w = w; st.why = why; }
  st.want = st.on ? st.w : 0; return st.want;
}
