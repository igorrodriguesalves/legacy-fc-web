// Medidas e ritmos da partida, em unidades de cena (metros) e segundos. Módulo puro: sem Three.js e sem DOM.
// Tudo sai da régua (js/scene/scale.js, docs/ESCALA.md) e acompanha a chave da proporção: sem ela, os números são os de sempre.
import { scale, CAMPO, fx, fz, fzg, fy, fl, fxi, fzi } from '../scale.js';

export const REAL = scale.real;                  // a partida desta sessão está na proporção real
export const GX = CAMPO.a, BZ = CAMPO.b;         // meia-medida do gramado
export const GW = CAMPO.goal.a, GH = CAMPO.goal.h; // meia-largura e altura do gol
export const BOX_X = CAMPO.box.x, BOX_Z = CAMPO.box.z, SPOT = CAMPO.spot.x; // área e marca do pênalti
export const SIX_X = CAMPO.six.x, SIX_Z = CAMPO.six.z, CIRCLE = CAMPO.circle; // pequena área e raio do círculo central
export const OUT_X = CAMPO.out.x, OUT_Z = CAMPO.out.z; // onde a bola para fora do campo (placa, alambrado)
export const EDGE_X = CAMPO.edge.x, EDGE_Z = CAMPO.edge.z; // até onde gente do jogo pisa fora das linhas
export const NET_T = CAMPO.goal.t, NET_D = CAMPO.goal.d; // fundo da rede em cima e embaixo
export const R = CAMPO.ball;                     // raio da bola
export const G = CAMPO.g, ROLL = CAMPO.roll;     // gravidade e atrito da grama
export const V = CAMPO.v;                        // { limp, walk, jog, run, fast, sprint }
export const VMAX = CAMPO.vmax;                  // teto absoluto, usado nos testes
// Pontes da grade antiga (32 × 21): sem a chave devolvem o próprio número. X, Z: posição de campo; ZG: z na boca do gol e dentro da área;
// Y: altura de bola em relação ao travessão; FL: comprimento tático (passe, apoio, arrancada). Distância de corpo NÃO passa por elas.
export const X = fx, Z = fz, ZG = fzg, Y = fy, FL = fl, XI = fxi, ZI = fzi;   // XI, ZI: do campo para a grade antiga
/** z de um ponto de ataque (u, v) da grade antiga: proporcional à largura no meio do campo e, da intermediária para dentro, alinhado à boca do gol. */
export const ZA = REAL ? (u, v) => { const w = Math.min(1, Math.max(0, (Math.abs(u) - 8) / 3.1)), a = fz(v); return a + (fzg(v) - a) * w; } : (u, v) => v;
// Limiares de velocidade que escolhem gesto e passada (gestures.js) NÃO mudam com a proporção: o corpo é o mesmo, e 5,7 m/s é pique nas duas.
const KT = REAL ? CAMPO.kx / (CAMPO.v.sprint / 6.3) : 1, KA = REAL ? 2 : 1, KS = REAL ? 1.4 : 1, KR = REAL ? 0.041 : 0.068;
/** Tempo de percurso escrito para a grade antiga: o campo é 3,28 vezes maior e a gente só 1,35 vez mais rápida. */
export const TM = (s) => s * KT;
/** Velocidade de chegada de um passe rasteiro (a antiga era 6; a real fica em 12, o que dá de 13 a 19 m/s na saída do pé). */
export const VA = (v) => v * KA;
/** Velocidade de chute (a antiga ia de 12 a 21; a real, de 17 a 30 m/s). */
export const VS = (v) => v * KS;
/** Tempo de voo de um passe pelo alto de comprimento l. */
/** Marcação colada na borda (cena no canto, na área, junto da lateral): a mesma distância, em metros de corpo, até a linha de fundo (EX) ou até a lateral (EZ)
 *  que o número tinha na grade antiga; o sinal é mantido. Sem a chave devolvem o número de sempre. */
export const EX = (u) => (REAL ? Math.sign(u) * (GX - 16 + Math.abs(u)) : u), EZ = (v) => (REAL ? Math.sign(v) * (BZ - 10.5 + Math.abs(v)) : v);
export const airT = (l) => 0.5 + l * KR;
export const REF = 22, AS1 = 23, AS2 = 24, SPARE = 25;
export const EXTRA = 28, COACH = 28, COACH2 = 29, DOC = 30, AUX = 31, AUX2 = 32, FAN = 33, COUNT = 36; // gente de apoio: treinadores, massagista, quarto árbitro/maqueiros e três torcedores

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);

export function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
