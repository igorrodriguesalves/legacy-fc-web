// Curva de resposta da liga: chance de subir e de cair conforme a diferença de força para a média da liga.
// Liga abstrata (só placares, sem elenco): serve para escolher a forma da liga antes de gastar um lote de campanhas.
//   tools/vez.sh node tools/balanco/curva.mjs [ligas=300] ['topo,fundo[,crise,queda];…'] [divisões=1,2,3,4,5]
// topo e fundo: do favorito ao último do pelotão; crise: quantos clubes em crise; queda: quanto o primeiro deles fica abaixo
// do fundo do pelotão (os seguintes, 1 ponto a menos cada). A diferença é medida contra o centro do pelotão.
import { simulateScore } from '../../js/sim/engine.js';
import { DIVISIONS } from '../../js/sim/constants.js';
import { createRng, gauss } from '../../js/sim/rng.js';

const runs = Number(process.argv[2] ?? 300);
const shapes = (process.argv[3] ?? '4,-4').split(';').map((s) => s.split(',').map(Number));
const divs = (process.argv[4] ?? '1,2,3,4,5').split(',').map(Number);
const gaps = [-10, -8, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const rng = createRng('curva');
const t = (x) => ({ atk: x, mid: x, def: x });

function league(n, [top, bottom, crisis = 0, drop = 0], gap) {
  // n-1 adversários do favorito ao lanterna, com o mesmo ruído do jogo; o clube do jogador fica no centro do pelotão + gap.
  const body = n - 1 - crisis;
  const force = Array.from({ length: n - 1 }, (_, i) => 50 + (i < body ? top + ((bottom - top) * i) / (body - 1) : bottom - drop - (i - body)) + gauss(rng, 0, 0.8));
  force.push(50 + (top + bottom) / 2 + gap);
  const pts = new Array(n).fill(0);
  const wins = [0, 0];
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    if (a === b) continue;
    const [h, v] = simulateScore(rng, t(force[a]), t(force[b]));
    pts[a] += h > v ? 3 : h === v ? 1 : 0;
    pts[b] += v > h ? 3 : h === v ? 1 : 0;
    if (a === n - 1 || b === n - 1) { wins[1] += 1; if ((a === n - 1) === (h > v) && h !== v) wins[0] += 1; }
  }
  const mine = pts[n - 1];
  const pos = 1 + pts.slice(0, n - 1).filter((p) => p > mine || (p === mine && gauss(rng, 0, 1) > 0)).length;
  return { pos, win: wins[0] / wins[1] };
}

for (const d of divs) {
  const { name, teams, promote, relegate } = DIVISIONS[d];
  for (const shape of shapes) {
    const [top, bottom, crisis = 0, drop = 0] = shape;
    console.log(`\n${name} (${teams} times, sobem ${promote}, caem ${relegate}), pelotão de ${top >= 0 ? '+' : ''}${top} a ${bottom}${crisis ? `, ${crisis} em crise a partir de ${bottom - drop}` : ''}`);
    console.log('dif. | sobe | cai | posição | vitórias');
    for (const gap of gaps) {
      let up = 0; let down = 0; let pos = 0; let win = 0;
      for (let i = 0; i < runs; i++) {
        const r = league(teams, shape, gap);
        up += r.pos <= promote; down += r.pos > teams - relegate; pos += r.pos; win += r.win;
      }
      console.log(`${String(gap).padStart(4)} | ${(100 * up / runs).toFixed(0).padStart(3)}% | ${(100 * down / runs).toFixed(0).padStart(3)}% | ${(pos / runs).toFixed(1).padStart(4)} | ${(100 * win / runs).toFixed(0)}%`);
    }
  }
}
