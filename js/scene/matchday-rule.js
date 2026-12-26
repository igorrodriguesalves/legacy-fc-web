// Régua do dia de jogo (docs/DIA-DE-JOGO.md): toda posição dos rituais sai daqui e dos pontos do estádio (stadium.spots), nunca de número solto.
// A fonte é js/scene/scale.js (docs/ESCALA.md): CAMPO para o que é do campo, BEIRA para quem fica na beira, ENTORNO para o que é desenhado fora do
// estádio. Duas medidas não se misturam: a do CAMPO (cresce 3,28 vezes na proporção real) e a do CORPO (em metros, igual nas duas: fila, roda, aperto
// de mão, recuo de câmera num close). Se a régua não carregar, vale director/const.js, lido na hora do uso. Módulo puro: sem Three.js e sem DOM.
import * as K from './director/const.js';

/** A régua da partida. Nunca derruba o dia de jogo. */
const SC = await import('./scale.js').catch(() => null);

/**
 * A régua de agora, com nomes curtos:
 *   gx, bz        meia-medida do gramado (comprimento e largura)        f       quanto o campo é maior que a grade antiga de 32 × 21
 *   spot, boxX, boxZ, circle, gw, gh   marca do pênalti (x), grande área, raio do círculo central, meio gol e altura do travessão
 *   side, back    folga de chão livre além da linha lateral e da linha de fundo, onde gente do jogo pode pisar
 *   warm          onde os reservas aquecem: { x, z } (z é distância do centro; o lado dos bancos é o de z negativo)
 *   b             medida de corpo: 1 (o boneco não muda de tamanho); fica no código para marcar "isto é de gente, não de campo"
 *   V             passo do corpo, em unidades por segundo            out     fator do que fica fora do estádio (lote, rua, cidade) na partida
 *   real          a proporção real está ligada
 */
export function rule() {
  const C = SC?.CAMPO || null, real = !!C?.real, gx = C?.a ?? K.GX, bz = C?.b ?? K.BZ, Be = SC?.BEIRA || null;
  return {
    gx, bz, f: C?.kx ?? gx / 16, b: 1, real, spot: C?.spot?.x ?? K.SPOT, boxX: C?.box?.x ?? K.BOX_X, boxZ: C?.box?.z ?? K.BOX_Z, circle: C?.circle ?? 2.9, gw: C?.goal?.a ?? K.GW, gh: C?.goal?.h ?? K.GH,
    side: real ? C.edge.z - bz - 0.5 : 0.9, back: real ? C.edge.x - gx - 0.5 : 0.9, warm: real && Be?.aquece ? Be.aquece : null, V: C?.v ?? K.V, out: SC?.ENTORNO ?? 1,
  };
}
/** Ponto dentro do gramado, com folga de corpo `m`. */
export const inside = (U, x, z, m = 0.6) => ({ x: K.clamp(x, -U.gx + m, U.gx - m), z: K.clamp(z, -U.bz + m, U.bz - m) });
/** Ponto até a beira da placa ou do alambrado (fora das linhas, dentro do chão livre). */
export const around = (U, x, z) => ({ x: K.clamp(x, -U.gx - U.back, U.gx + U.back), z: K.clamp(z, -U.bz - U.side, U.bz + U.side) });
/**
 * Onde a festa de título acontece quando o estádio não diz (stadium.spots.ceremony): palco no círculo central virado para a tribuna, fila das
 * medalhas, foto e canhões de papel. Mesma forma de stadium-light.js; tudo em medida de corpo, em volta do centro do gramado.
 */
export function ceremonySpots(U, level = 2, tunnel = null) {
  const big = level > 2, t = tunnel || { x: -U.gx - 1.4, z: -U.bz - 1.2, ry: 0.95 }, sx = Math.sign(t.x) || -1;
  return { stage: { x: 0, z: -1.6, ry: 0, w: big ? 8 : 5, d: big ? 3.2 : 2.2, h: big ? 0.6 : 0.3 }, trophy: { x: 0, z: -0.4, ry: 0 }, medals: Array.from({ length: 7 }, (_, i) => ({ x: -8.6 + i * 1.1, z: 1.2 + i * 0.12, ry: Math.PI / 2 })), photo: { x: 0, z: 3.6, ry: 0 }, tunnel: t, walk: [{ x: t.x, z: t.z }, { x: sx * 6, z: -3 }, { x: sx * 4.6, z: -1.6 }], confetti: [{ x: -5.5, z: -2.6 }, { x: 5.5, z: -2.6 }] };
}
