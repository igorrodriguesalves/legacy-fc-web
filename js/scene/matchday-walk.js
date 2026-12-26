// Dia de jogo, a saída e a volta (docs/DIA-DE-JOGO.md): no intervalo e no apito final os times descem pelo túnel, em grupos, com o trio de arbitragem
// por último, e o gramado fica vazio; na volta, saem do túnel trotando. São pedaços de cena, usados pelas cenas da casa (cutscenes-game.js) e pela
// cena 'return', que este módulo oferece. O que acontece enquanto o painel está aberto (irrigador, reservas, gandula) é de matchday-break.js.
// Toda posição sai da boca do túnel (stadium.spots.tunnel) e da régua: distância até a boca é medida de corpo, em metros, e vale nas duas proporções;
// a caminhada comprida (o campo inteiro) não é mostrada: há sempre um corte para perto da boca. Módulo puro: sem Three.js e sem DOM.
import { REF, AS1, AS2, SPARE, COACH, COACH2 } from './director/const.js';
import { shot } from './director/shots.js';
import { rule } from './matchday-rule.js';

const PI = Math.PI, TRIO = [REF, AS1, AS2];
/** Gente do jogo que desce para o vestiário: os 22, o trio e os dois treinadores. */
export const CAST = [...Array(SPARE).keys(), COACH, COACH2];

/**
 * A boca por onde os times somem: túnel sanfonado, portão do alambrado ou canto do terreno. `at(k, lat)` é o ponto a k metros da boca, para dentro do
 * campo (k negativo: já lá dentro), com desvio lateral; `along(p)` é o inverso; `deep`, até onde se vê quem entra; `cam`, o lado (1 ou -1) em que a
 * câmera cabe melhor no campo, com desempate para o lado da câmera de TV.
 */
export function mouth(t, U = rule()) {
  const q = t || { x: -U.gx - 1.4, z: -U.bz - 1.2, ry: 0.95, kind: 'corner', w: 2 }, s = Math.sin(q.ry), c = Math.cos(q.ry);
  const at = (k, lat = 0) => ({ x: q.x + s * k + c * lat, z: q.z + c * k - s * lat });
  const room = (e) => { const p = at(8), a = q.ry + e * 1.15, x = p.x + Math.sin(a) * 9, z = p.z + Math.cos(a) * 9; return Math.min(2, U.gx - Math.abs(x), U.bz - Math.abs(z)) + (Math.cos(a) > 0 ? 0.5 : 0); };
  return { x: q.x, z: q.z, ry: q.ry, kind: q.kind || 'corner', half: Math.max(0.35, (q.w || 1.8) / 2 - 0.4), deep: q.kind === 'tunnel' ? (q.len || 3) * 0.7 : q.kind === 'gate' ? 3.6 : 2.2, cam: room(1) > room(-1) ? 1 : -1, at, along: (p) => (p.x - q.x) * s + (p.z - q.z) * c };
}

const show = (D, p, on) => D.actors.setActive(p.i, !!on && !p.out);
/** Some do gramado (já desceu). Continua no jogo: `out` não muda, e D.begin() ou wake() o trazem de volta. */
export function hide(D, p) { show(D, p, false); p.leaving = false; p.task = { x: p.x, z: p.z, speed: 0, stop: 9 }; p.ts = 0; }
/** Guarda onde cada um estava, uma vez só, para quem precisar deles depois (entrevista, coletiva). */
export function remember(D) { if (!D.dayAt) { D.dayAt = new Map(); for (const i of CAST) { const p = D.P[i]; if (!p.out) D.dayAt.set(i, [p.x, p.z, p.facing]); } } }
/** Bola morta e sem dono: com dono, o cérebro do time ainda arma dividida no meio da caminhada. */
function rest(D) { const B = D.ball; if (B.owner) { D.actors.hold?.(B.owner.i, false); B.owner = null; } B.fl = null; B.dead = true; D.noChase = true; D.poss = -1; }
/** Todo mundo no vestiário: gramado vazio. */
export function clear(D) { remember(D); rest(D); for (const i of CAST) if (!D.P[i].out) hide(D, D.P[i]); }
/** Traz de volta quem tinha descido, no lugar de onde saiu. Quem vai recomeçar o jogo (D.begin) reposiciona por conta própria. */
export function wake(D, place = true) {
  const W = D.dayAt; D.dayAt = null; for (const i of CAST) { const p = D.P[i]; if (p.out) continue; if (!p.exit) p.leaving = false; p.task = null; p.ts = 0; const a = W?.get(i); if (place && a) { D.place(p, a[0], a[1], a[2]); p.tx = a[0]; p.tz = a[1]; } show(D, p, true); }
}
/** Manda p do lugar onde está para dentro da boca e some com ele lá no fundo. `far`: primeiro contorna até a frente da boca. */
export function enter(D, p, K, v, lat = 0, far = false) {
  const inn = K.at(-K.deep - 0.4, lat), out = K.at(4.5, lat * 2.2); let on = !far; p.leaving = true; p.lock = 0;
  D.task(p, on ? inn.x : out.x, on ? inn.z : out.z, v, { stop: 0.05, free: on, fn(a, t) { if (!on && Math.hypot(a.x - out.x, a.z - out.z) < 1.1) { on = true; t.x = inn.x; t.z = inn.z; t.free = true; } if (on && K.along(a) < 0.1 - K.deep) hide(D, a); } });
}

// ---------- Saída ----------
/** Quem desce com quem: pares da mesma camisa, rivais trocando ideia, um sozinho. Devolve células de um a três atores. */
function groups(S) {
  const my = S.M.my, A = S.team(my, true), B = S.team(1 - my, true), G = []; const take = (L) => L.shift();
  for (let k = 0; A.length || B.length; k++) { const c = k % 4 === 0 ? [take(A), take(B)] : k % 4 === 1 ? [take(B), take(B)] : k % 4 === 2 ? [take(A), take(A), take(A)] : [take(B)]; const g = c.filter(Boolean); if (g.length) G.push(g); else { const r = take(A) || take(B); if (r) G.push([r]); } } return G;
}
/** Cabeça baixa para quem está perdendo; os outros andam soltos ou com a mão na cintura. */
const gait = (S, p, k) => { const sc = S.M.state?.match?.score || [0, 0], low = p.t < 2 && sc[p.t] < sc[1 - p.t]; const st = low ? 'sh-walk-sad' : k % 5 === 3 ? 'cs-hips' : 'play'; if (p.gk && st === 'play') S.D.stance(p, 'play'); S.D.stance(p, st, { fade: 0.01 }); p.low = st !== 'play'; };
/**
 * Os times saem do gramado. X: { brief: só a boca do túnel }. Dois planos: os grupos cruzando o gramado e, com corte, os últimos entrando no túnel com o
 * trio de arbitragem fechando a fila. Quem chama termina com clear() (intervalo) ou after() (fim de jogo).
 */
export function* leave(S, X = {}) {
  const { D, M } = S, U = rule(), K = mouth(M.tunnel, U), v = U.V.walk * 1.12, G = groups(S), all = [...G.flat(), ...TRIO.map((i) => D.P[i]).filter((p) => !p.out)]; remember(D); rest(D); S.benches();
  for (const i of [COACH, COACH2]) if (!D.P[i].out) hide(D, D.P[i]);      // os treinadores já desceram na frente
  const put = (p, k, lat, i, sp = v) => { const q = K.at(k, lat), e = K.at(k - 30, lat); S.put(p, q.x, q.z, K.ry + PI, 'play'); show(D, p, true); gait(S, p, i); p.leaving = true; S.go(p, e.x, e.z, sp, { free: true }); };
  if (S.full && !X.brief) {
    // 1. De lado, na altura do peito: três raias de grupos a caminho da boca.
    G.forEach((g, c) => { const lane = [0, -1, 1][c % 3] * 2.15, row = 6 + Math.floor(c / 3) * 2.5 + (c % 3) * 0.75; g.forEach((p, j) => put(p, row + (j === 2 ? 0.95 : j * 0.12), lane + (g.length < 2 ? 0 : j === 2 ? 0.1 : (j ? 0.44 : -0.44)), c * 2 + j, v * (0.96 + (c % 3) * 0.05))); });
    TRIO.forEach((i, j) => put(D.P[i], 6 + Math.ceil(G.length / 3) * 2.5 + 1.2 + (j ? 0.5 : 0), [0, 0.8, -0.8][j], 0)); D.warm(0.4);
    const talk = G[0], solo = G.find((g) => g.length === 3); D.at(0.25, () => { if (talk[1]) S.act(talk[0], 'clap', {}, 0); if (solo) S.act(solo[1], 'pat-back', { mate: solo[0].i }, 0); });
    const a = K.at(7.2); S.cut(shot('saida', { at: a, from: { az: K.ry + K.cam * 1.15, d: 9.5, h: 1.25 }, w: 2.9, t: 1.75, y: 1.15, clip: 0.22, skip: D.P, move: { az: -K.cam * 0.035 } })); yield S.T(1.7, 1.2);
  }
  // 2. A boca do túnel: os últimos entram e o trio fecha a fila. Os outros já desceram.
  const last = G.slice(-3).flat().slice(-5), row = [[0.5, -0.42], [0.62, 0.42], [1.75, 0.38], [1.9, -0.4], [2.95, 0]]; for (const p of all) if (!last.includes(p) && p.t < 2) hide(D, p);
  const quick = U.V.walk * 1.25, lat = (q) => Math.max(-K.half, Math.min(K.half, q)); last.forEach((p, i) => { put(p, row[i][0], lat(row[i][1]), i * 2 + 1, quick); enter(D, p, K, quick, lat(row[i][1])); });
  TRIO.forEach((i, j) => { const p = D.P[i]; if (p.out) return; put(p, [4.0, 4.9, 5.0][j], lat([0, -0.42, 0.42][j]), 0, quick); enter(D, p, K, quick, lat([0, -0.42, 0.42][j])); }); D.warm(0.25);
  const m = K.at(1.7); S.cut(shot('tunel', { at: m, from: { az: K.ry + K.cam * 0.62, d: 8.6, h: 1.35 }, w: 2.5, t: 1.7, y: 1.15, clip: 0.22, skip: D.P, move: { d: -0.18 } })); yield S.T(2.5, 1.7);
}
/** Depois da cena de fim de jogo, no mesmo corte que a fecha: o rival e a arbitragem já desceram; os últimos do seu time caminham para a boca. Em festa de título ou acesso (X.party) ninguém desce. */
export function after(S, X = {}) {
  const { D, M } = S; if (X.party) { D.dayParty = true; return; } D.dayLeft = true; const U = rule(), K = mouth(M.tunnel, U), L = S.team(M.my, true).concat(D.P.filter((p) => p.i < 22 && p.t === M.my && p.leaving && !p.exit)); clear(D);
  L.slice(0, 6).forEach((p, i) => { const q = K.at(6.5 + i * 2.1, [-0.5, 0.45, -0.9, 0.7, 0, 0.6][i]); p.leaving = false; D.place(p, q.x, q.z, K.ry + PI); D.stance(p, X.result === 'L' ? 'sh-walk-sad' : 'play', {}); p.low = false; show(D, p, true); enter(D, p, K, U.V.walk * (1.05 + (i % 2) * 0.05), i % 2 ? K.half * 0.8 : -K.half * 0.8, true); if (X.result === 'W' && i % 2) D.act(p, 'applaud-high', {}); });
}
/** Sem cena (cenas desligadas, 4×): todos caminham de onde estão até a boca, enquanto o painel do fim já está aberto. */
export function drift(D, tunnel, my = 0, won = false) {
  const U = rule(), K = mouth(tunnel, U); remember(D); rest(D); for (const i of CAST) { const p = D.P[i]; if (p.out || p.exit) continue; const wait = p.t === my && won ? 1.5 + (i % 6) * 0.5 : (i % 5) * 0.35, go = () => { if (D.over) enter(D, p, K, U.V.walk * (1.25 + (i % 4) * 0.08), (i % 2 ? 0.8 : -0.8) * K.half, true); }; if (wait) D.at(wait, go); else go(); }
}

// ---------- Volta ----------
/** Os times voltam para o segundo tempo: o trio na frente com a bola, as duas filas trotando para fora do túnel. O arrumar em campo fica com o diretor. */
export function* back(S) {
  const { D, M } = S, U = rule(), K = mouth(M.tunnel, U), v = U.V.jog * 0.82, lat = Math.min(0.45, K.half), F = [S.team(M.my, true), S.team(1 - M.my, true)], ref = D.P[REF]; D.scene = 'lineup'; D.noChase = true; S.benches();
  for (const p of F.flat()) show(D, p, false); const put = (p, k, l) => { const q = K.at(k, l), e = K.at(26, l * 3.4); S.put(p, q.x, q.z, K.ry, 'play'); show(D, p, k > -K.deep); S.go(p, e.x, e.z, v, { free: true }); };
  const seen = []; F.forEach((L, t) => L.forEach((p, i) => { const k = 1.7 - i * 1.15; if (k > -K.deep) { put(p, k, t ? lat : -lat); seen.push(p); } else hide(D, p); })); TRIO.forEach((i, j) => { if (!D.P[i].out) put(D.P[i], [3.7, 3.1, 3.1][j], [0, -0.75, 0.75][j]); });
  if (!ref.out) { D.give(ref, 'hand'); const h = D.actors.handPoint(ref.i, D.v); D.ball.x = h.x; D.ball.y = h.y; D.ball.z = h.z; } D.poss = 0; D.warm(0.25); D.at(0.35, () => { if (seen[0]) S.act(seen[0], 'clap', {}, 0); });
  // Quem ainda está lá dentro só aparece quando chega à boca.
  F.forEach((L, t) => L.forEach((p, i) => { if (seen.includes(p)) return; const k = 1.7 - i * 1.15; D.at((-K.deep - k) / v, () => { const q = K.at(-K.deep, t ? lat : -lat), e = K.at(26, (t ? lat : -lat) * 3.4); D.place(p, q.x, q.z, K.ry); D.stance(p, 'play'); show(D, p, true); S.go(p, e.x, e.z, v, { free: true }); }); }));
  const a = K.at(2.6); S.cut(shot('volta-do-tunel', { at: a, from: { az: K.ry + K.cam * 0.42, d: 9.6, h: 1.2 }, w: 2.7, t: 1.75, y: 1.15, clip: 0.2, skip: D.P, move: { d: -0.25 } })); yield S.T(2.1, 1.35);
}
back.end = (S) => { const { D } = S, B = D.ball; if (B.owner) { D.actors.hold?.(B.owner.i, false); B.owner = null; } D.dayAt = null; for (const i of CAST) { const p = D.P[i]; if (p.out) continue; p.leaving = false; p.task = null; show(D, p, true); } D.scene = 'play'; D.noChase = false; D.kickPositions(S.full ? 2.4 : 1.2); };
