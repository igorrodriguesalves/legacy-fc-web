// Enquadramento da câmera de transmissão: nível 1 (jogo corrido), nível 2 (lance importante com a bola rolando) e a regra que escolhe entre eles.
// Módulo puro: sem Three.js e sem DOM. Coordenadas do gramado (x ao longo do campo, z na direção da câmera), ângulos em radianos.
// A vista é uma órbita em volta de um alvo no chão, como a do rig: { x, y, z, yaw, pitch, d, s }. Rumo 0 olha da lateral para o fundo;
// rumo negativo vira para o gol de x positivo. `s` é a escala no alvo, em px por unidade de campo: o foco da lente é s * d.
// Duas proporções (js/scene/scale.js, docs/ESCALA.md): na antiga (gramado de 32 × 21) a câmera é uma órbita que desliza com a bola; na real
// (105 × 68 m) é uma câmera de verdade, parada no alto da arquibancada principal, que gira, inclina e fecha a lente (`pose`). Posição de
// campo sai da régua (`CAMPO`); o que é do tamanho de gente é igual nas duas.
import { clamp, lerp } from './const.js';
import { scale, CAMPO, RECUO } from '../scale.js';

export const REAL = scale.real, GX = CAMPO.a, BZ = CAMPO.b, GW = CAMPO.goal.a, GH = CAMPO.goal.h, BOX_X = CAMPO.box.x, BOX_Z = CAMPO.box.z, NET = CAMPO.goal.d, KX = CAMPO.kx, KZ = CAMPO.kz, RUN = CAMPO.v.run;
/** O que não sai de conta, em cada proporção. spot, arc: marca do pênalti e ponta da meia-lua; third, play, out, outPlay, dest, half, deep,
 *  playDeep: os limites da regra do nível 2 ao longo do campo; quick: corrida de quem retomou a bola; corner: o escanteio só fecha a câmera com a
 *  bola já perto da bandeirinha (no campo real ela pode estar a 60 m quando o juiz aponta); pad, back, behind, outX, outZ: folgas
 *  em volta da bola e do gol no nível 2. */
export const Z = REAL
  ? { spot: CAMPO.spot.x, arc: null /* a meia-lua real tem 9 m de raio: não precisa caber */, third: 27, play: 16, out: 21, outPlay: 11.5, dest: 43, half: 5, deep: 13, playDeep: [11.5, 26], quick: 5.2, corner: 16, pad: 3.6, back: 8, behind: 1.6, outX: 2, outZ: 1.5 }
  : { spot: 12.6, arc: 9.9, third: 8.2, play: 5, out: 6.4, outPlay: 3.5, dest: 13, half: 1.5, deep: 4, playDeep: [3.5, 8], quick: 4, corner: 1e9, pad: 1.6, back: 3, behind: 1.2, outX: 0.5, outZ: 0.4 };

export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = (rate, dt) => 1 - Math.exp(-dt * rate);

/** Mola criticamente amortecida, passo exato (estável com qualquer dt). o: { x, v }; g: destino; w: rigidez em rad/s. */
export function spring(o, g, w, dt) { const e = o.x - g, k = o.v + w * e, q = Math.exp(-w * dt); o.x = g + (e + k * dt) * q; o.v = (o.v - k * w * dt) * q; return o.x; }

// ---- O que muda com a proporção da área livre -------------------------------------------------------------------------------------------
/** a = largura / altura da área livre. Em pé (a < 0,85) a tela é estreita: menos campo, câmera mais alta e diagonal mais forte no nível 2.
 *  Deitado (a > 1,6): mais campo, câmera de lado. No meio (celular com o painel a meia altura, computador com painel ao lado) mistura os dois. */
/** Altura mínima do boneco na câmera de transmissão, em px, para uma área livre de w × h (proporção real): 34 no celular e no dobrável com o
 *  painel aberto, para o time ser lido sem sobrar gramado; numa faixa muito baixa cede, senão a altura não mostra nem os companheiros. */
export const bodyPx = (w, h) => (REAL ? clamp(0.16 * h, 27, w / h < 0.66 ? 27 : 34) : 0);
export function layout(a, o = {}, w = 1e4) {
  const wide = smooth(0.85, 1.6, a), tall = 1 - smooth(0.62, 1.25, a);
  o.a = a; o.w = w; o.wide = wide; o.tall = tall; o.slim = REAL ? smooth(590, 490, w) : 0;   // slim: área livre estreita em px (celular em pé, dobrável com painel)
  if (REAL) return real(a, o);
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

/** Proporção real, em metros. Deitado, como a transmissão: cabem uns 48 m de campo na largura, câmera a 20° de elevação, 30 m atrás da
 *  lateral (mais 2 m por porte de estádio), que acompanha a bola pela metade do caminho e gira o resto: nas pontas o campo aparece em
 *  diagonal, com o gol na borda. Em pé a tela é estreita: 24 m de campo no máximo, para o boneco não virar formiga (26 px ou mais); a câmera sobe a 34°
 *  para o gramado ocupar a altura e corre quase junto com a bola (gira pouco), senão a grande área, de 40 m, não caberia na largura. */
function real(a, o) {
  const wide = o.wide, tall = o.tall;
  o.W1 = lerp(24, 48, smooth(0.85, 1.7, a));     // nível 1: metros de campo na largura da área livre (tv.js ainda garante o tamanho mínimo do boneco)
  o.elev = lerp(0.349, 0.593, tall);             // elevação da câmera vista do meio do campo: 20° deitado, 34° em pé
  o.back0 = lerp(30, 22, tall); o.backLv = lerp(2, 1, tall); // recuo atrás da lateral de cá, e quanto cresce por porte de estádio
  o.slide = lerp(0.5, 0.9, tall);                // quanto a câmera corre ao longo da arquibancada atrás da bola (0 = parada no meio; 1 = sempre de frente)
  o.zoom0 = lerp(1.1, 1, tall); o.zoom1 = lerp(1.6, 1.4, wide);   // nível 2: deitado fecha de 1,1× a 1,6×; em pé não fecha (a grande área já ocupa a largura): vira e encosta o gol na borda
  // área livre estreita: a câmera chega mais perto e desce uns graus, para o alto do quadro alcançar a arquibancada do fundo sem perder a jogada
  o.elev = lerp(o.elev, lerp(0.356, 0.47, tall), o.slim); o.back0 = lerp(o.back0, lerp(20, 21, tall), o.slim); o.backLv = lerp(o.backLv, 0.8, o.slim); o.k2 = lerp(1, lerp(1, 1.035, tall), o.slim); o.slide = lerp(o.slide, lerp(0.7, 0.9, tall), o.slim);   // k2: piso da lente no nível 2, um fio acima do nível 1 (a câmera nunca abre quando o ataque chega)
  o.mx2 = lerp(lerp(0.045, 0.03, tall), 0.03, o.slim);               // margem dos lados no nível 2, em fração da largura livre
  o.top2 = lerp(0.12, 0.1, wide);
  o.near2 = GW + 3;                              // o canto de cá da grande área junto à linha de fundo (20 m para cá do gol) fica fora, como na referência: é o gol que encosta na borda
  o.past = lerp(4, 7, wide);                     // nas pontas, o quadro passa da linha de fundo: rede, placas e torcida
  o.pitch1 = o.elev; o.pitch2 = o.elev; o.pan1 = 0; o.yaw2 = 0; o.d1 = Math.hypot(BZ + o.back0, Math.tan(o.elev) * (BZ + o.back0)); o.d2 = o.d1; // (só o movimento reduzido usa: câmera que desliza, sem giro)
  return o;
}
/** Área livre estreita (proporção real): até onde o olhar tem de subir para o alto do quadro mostrar uma faixa de torcida do lado de lá.
 *  P: ponto da câmera; f: foco da lente em px; h: altura livre; z: profundidade que o nível 1 escolheu; bz: a da bola; lv: porte do estádio.
 *  A bola não desce além de 23% da altura livre, e com ela do lado de cá o quadro fica como estava. Devolve a profundidade do alvo. */
export function liftToStand(P, f, h, z, bz, lv, k, dx = 0) {
  // nunca mais raso que 15°: abaixo disso o gramado vira uma fita e a jogada não se lê (dx: quanto o alvo está para o lado da câmera)
  const flat = (P.y - 0.3) / Math.tan(0.258), lim = P.z - Math.sqrt(Math.max(1, flat * flat - dx * dx)); z = lerp(z, Math.max(z, lim), k);
  const g = k * smooth(15, 3, bz); if (g <= 0) return z; const r = RECUO[clamp(Math.round(lv), 0, 6)], half = Math.atan(h / 2 / f), sy = r.alto + 2.7, sz = -(BZ + r.side + 4.5);
  const now = Math.atan2(P.y - 0.3, P.z - z), stand = Math.atan2(P.y - sy, P.z - sz) + half, ball = Math.atan2(P.y, P.z - bz) - half * 0.54, to = Math.min(now, Math.max(stand, ball)), a = lerp(now, to, g); return Math.max(lim, P.z - (P.y - 0.3) / Math.tan(Math.max(0.12, a)));
}
/** Câmera de verdade (proporção real): rumo, inclinação e distância de quem olha do ponto P para o alvo de V. */
export function pose(V, P) { const dx = P.x - V.x, dy = P.y - V.y, dz = P.z - V.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; V.d = d; V.yaw = Math.atan2(dx, dz); V.pitch = Math.asin(clamp(dy / d, -1, 1)); return V; }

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
/** O mesmo que `fit` para a câmera de verdade (proporção real), que não anda com o alvo: a cada passo o rumo, a inclinação e a distância saem
 *  do ponto dela (`cam(x)` devolve onde ela fica para o alvo em x), então a conta fecha com o que a lente vê e o resultado não depende de
 *  onde partiu (não alterna de um quadro para o outro). O limite é o do foco da lente, em px (o.fmin, o.fmax), que não muda quando o alvo
 *  anda; V.s sai dele (foco / distância). Devolve a folga, como `fit`. */
export function fitCam(V, P, n, o, cam) {
  const W = o.w - 2 * o.mx, H = o.h - o.mt - o.mb, cy = (o.mb - o.mt) / 2; let need = 1, f = clamp(V.s * V.d, o.fmin, o.fmax);
  for (let k = 0; k < 10; k++) {
    pose(V, cam(V.x)); basis(V.yaw, V.pitch); const sp = Math.sin(V.pitch), sy0 = Math.sin(V.yaw), cy0 = Math.cos(V.yaw); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) { const qx = P[i * 3] - V.x, qy = P[i * 3 + 1] - V.y, qz = P[i * 3 + 2] - V.z, q = f / Math.max(0.5, V.d + qx * F[0] + qy * F[1] + qz * F[2]), sx = (qx * R[0] + qz * R[2]) * q, sy = (qx * U[0] + qy * U[1] + qz * U[2]) * q; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy; }
    const f2 = clamp(f * Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)), o.fmin, o.fmax), q = f2 / f, s = f2 / V.d; x0 *= q; x1 *= q; y0 *= q; y1 *= q; f = f2;
    // cada passo anda no máximo 60% de um quadro, e o alvo não sai dos arredores do gramado: com a bola do outro lado do campo o conjunto não
    // cabe de jeito nenhum, e a conta tem de parar num enquadramento são (o gol na borda), não fugir
    const mx = (x0 + x1) / 2 - o.ax * (W - (x1 - x0)) / 2, my = (y0 + y1) / 2 - cy - o.ay * (H - (y1 - y0)) / 2, lim = 0.6 * W / s, dx = clamp(mx / s, -lim, lim), dg = clamp(my / (s * Math.max(0.15, sp)), -lim, lim);
    V.x = clamp(V.x + R[0] * dx - sy0 * dg, -GX - 12, GX + 12); V.z = clamp(V.z + R[2] * dx - cy0 * dg, -BZ - 8, BZ + 8); need = Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0));
  }
  pose(V, cam(V.x)); V.s = f / V.d; return need;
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
 *  área na linha de fundo; all = false deixa só o essencial (gol e bola; na real, da rede só o primeiro terço: o gol encosta na borda),
 *  para quando o resto não cabe. Devolve quantos pontos. */
export function boxPoints(P, g, bx, bz, pad = Z.pad, back = Z.back, near = BOX_Z, all = true) {
  let n = 0; const add = (x, y, z) => { P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; n++; };
  for (const z of [-GW, GW]) { add(g * GX, 0, z); add(g * GX, GH + 0.25, z); add(g * (GX + (all || !REAL ? Z.behind : NET * 0.3)), 0.9, z); }
  if (all) { add(g * BOX_X, 0, -BOX_Z); add(g * GX, 0, -BOX_Z); add(g * BOX_X, 0, BOX_Z); add(g * GX, 0, near); if (Z.arc !== null) add(g * Z.arc, 0, 0); }
  const x = clamp(bx, -GX - Z.outX, GX + Z.outX), z = clamp(bz, -BZ - Z.outZ, BZ + Z.outZ); add(x, 2.1, z); if (all) add(x - g * back, 0, z); add(x + g * pad * 0.6, 0, z); add(x, 0, z - pad); add(x, 0, z + pad);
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
 *     (Os números desta descrição são os da proporção antiga; na real valem os equivalentes de `Z`: 27 m, 16 m, 21 m...)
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
    if (K) { quick = true; if (K.type === 'corner' && GX - Math.abs(B.x) < Z.corner) { hot = true; quick = false; g = Math.sign(K.x) || 1; w = 0.85; why = 'corner'; } }
    else if (shot) { hot = sure = true; g = D.dir(D.play.t); w = 1; why = 'shot'; }
    else if (t === 0 || t === 1) {
      const dir = D.dir(t), at = B.x * dir, o = B.owner, run = o && o.t === t ? o.vx * dir : 0, same = st.on && st.g === dir, play = D.play && D.play.t === t && ATTACK[D.play.ev?.type], out = play ? Z.outPlay : Z.out;
      const u = B.fl && !B.fl.back ? Math.max(at, Math.min(B.fl.x * dir, Z.dest)) : at;   // o último passe já conta pelo destino: a câmera fecha enquanto a bola viaja
      st.fast = run > RUN && at > Z.half ? st.fast + dt : Math.max(0, st.fast - dt * 1.5); const counter = st.fast > 0.45 || (same && st.why === 'counter' && st.fast > 0 && at > Z.half);
      if (u > (same ? out : play ? Z.play : Z.third)) { hot = true; g = dir; w = Math.max(smooth(out, out + Z.deep, u), play ? smooth(Z.playDeep[0], Z.playDeep[1], u) : 0); why = play ? 'play' : 'third'; }
      if (counter) { hot = true; g = dir; if (w < 0.55) { w = 0.55; why = 'counter'; } }
      if (st.on && dir !== st.g && run > Z.quick) quick = true;   // a defesa retomou a bola e já saiu correndo: a câmera larga o gol logo, para abrir
    }
  } else quick = true;
  if (hot) { st.hot += dt; st.cold = 0; } else { st.cold += dt; st.hot = 0; if (kind !== 'play') st.fast = 0; }
  if (st.on) { st.age += dt; if (hot && g !== st.g) st.on = false; else if (!hot && st.age > 1.5 && st.cold > (quick ? 0.15 : 0.7)) st.on = false; else if (hot) { st.w = w; st.why = why; } }
  if (!st.on && hot && (sure || st.hot > 0.3) && (g === st.g || m < 0.025)) { st.on = true; st.g = g; st.age = 0; st.w = w; st.why = why; }
  st.want = st.on ? st.w : 0; return st.want;
}
