// A semana no portão do CT. Só o movimento e uma malha pequena mudam; a cidade continua montada.
import { Mesher, T, col } from './city-mesh.js';
import { weekKey } from './street-plan.js';

/** O jogo entrega o placar ainda na transmissão. Espere o primeiro quadro no clube para pegar a mixagem certa. */
export function cityHorns(emit) {
  let last, pending, seconds = 0;
  function stop() {
    pending = null;
    if (seconds > 0) emit?.({ type: 'day', what: 'horns', on: false });
    seconds = 0;
  }
  return {
    stop,
    get active() { return !!pending || seconds > 0; },
    sync(state, week) {
      const key = weekKey(state);
      if (!week.win && !week.parade) return stop();
      if (last !== key) pending = { key, big: week.win === 2, parade: week.parade };
    },
    update(dt) {
      if (pending) {
        const { key, big, parade } = pending;
        stop(); last = key; seconds = parade ? 8 : big ? 6 : 3;
        emit?.({ type: 'day', what: 'horns', on: true, near: parade ? 1 : big ? 0.8 : 0.45 });
      } else if (seconds > 0) { if (dt >= seconds) stop(); else seconds -= dt; }
    },
  };
}

function tent(m, kit, colors) {
  const cream = '#fff0cf', iron = '#48484c';
  m.place(1, 54.5, 0, -0.04);
  for (const x of [-1.5, 1.5]) for (const z of [-0.63, 0.63]) m.cyl(x, 0, z, 0.045, 0.045, 2.62, iron, 5);
  // Lona de duas águas com franja listrada, chapa, pasteizinhos e garrafas na bancada.
  for (let i = 0; i < 9; i++) {
    const a = -1.8 + i * 0.4, b = a + 0.4, c = i % 2 ? cream : '#da462e';
    for (const s of [-1, 1]) {
      const l = s < 0 ? b : a, r = s < 0 ? a : b;
      m.quad(l, 2.52, s, r, 2.52, s, r, 3.16, 0, l, 3.16, 0, col(c));
      m.box(a + 0.2, 2.32, s, 0.4, 0.21, 0.035, c);
    }
    m.box(a + 0.2, 2.22, 0.94, 0.08, 0.1, 0.08, cream, T.LAMP);
  }
  m.box(0, 0, 0.52, 3, 0.98, 0.6, colors[0]);
  m.panel(0, 2.44, 1.04, 2.9, 0.61, '#b43722', T.SIGN, ...kit.uv('PASTEL', 2.9, 0.61));
  m.box(0, 0.98, 0.52, 3.26, 0.08, 0.74, cream);
  m.box(-0.45, 1.06, 0.52, 1.7, 0.1, 0.57, iron);
  for (let i = 0; i < 5; i++) m.box(-1.07 + i * 0.31, 1.16, 0.54, 0.25, 0.09, 0.34, '#ffb644');
  for (let i = 0; i < 3; i++) {
    const x = 0.7 + i * 0.25;
    m.cyl(x, 1.06, 0.48, 0.09, 0.07, 0.29, ['#e84020', '#f9ba25', '#58823a'][i], 7);
    m.cyl(x, 1.35, 0.48, 0.05, 0.02, 0.1, cream, 6);
  }
}

export function dressWeek(week, kit, movers, how, colors, reduced, time) {
  const { eve, win, parade, gloom } = week;
  let index = gloom ? 0 : kit.still.length;
  function fan(x, z, f, c, pose) {
    movers.add('man', [x, z, Math.sin(f), Math.cos(f)], [1, 0, index * 0.31, 3], c, [0, -0.04, 0, 0]);
    how.set(index, { ...pose, shirt: c, gate: true }); index += 4;
  }
  if (gloom) {
    const curb = new Mesher(50);
    curb.box(3.55, -0.14, 57.27, 1.65, 0.35, 0.48, '#c3b9a9');
    fan(3.55, 57.32, 0.27, colors[0], { sit: 0.22 });
    return curb.geometry();
  }
  if (win || parade) {
    // Faixa da avenida reservada. Fase relativa à hora de chegada ao CT, com 6 m entre carros.
    const n = parade === 'title' ? 9 : parade ? 6 : win === 2 ? 3 : 1, speed = reduced ? 0 : 4.6;
    for (let i = 0; i < n; i++) movers.add('carreata', [46, 58.8, -1, 0], [96, speed, 40 + (n - 1) * 3 - i * 6 - time * speed, -1], colors[i % 2], [92, -0.07, 999, 0]);
  }
  if (!eve && !parade) return null;
  const m = new Mesher(2400);
  if (eve) {
    tent(m, kit, colors);
    fan(1, 54.34, 0.1, '#f4e7ca', { pose: 'talk' });
    fan(1.3, 55.94, Math.PI, colors[0], { pose: 'shop' });
    fan(0.44, 55.91, 2.63, colors[1], { pose: 'queue' });
  }
  if (parade) {
    for (let i = 0; i < 14; i++) {
      const x = i < 7 ? -3.8 + 1.03 * i : 14.5 + 1.1 * (i - 7);
      fan(x, 55.5 + Math.sin(i * 7) * 0.34, x < 5 ? 0.24 : -0.42, colors[i % 2], { pose: reduced || i === 2 || i === 6 ? 'talk' : i % 3 ? 'sh-clap' : 'sh-wave-arms' });
    }
  }
  // Cordão em catenária na entrada. As bandeiras acompanham o vento no próprio shader.
  m.place(8, 54.3);
  for (const s of [-1, 1]) {
    m.cyl(5 * s, -0.05, 0, 0.065, 0.05, 5.9, '#5b5347', 6);
    m.panel(5 * s + 1.1, 4.5, 0, 2.2, 1.3, colors[s > 0 ? 0 : 1], reduced ? 0 : T.FLAG);
  }
  if (parade) {
    const text = parade === 'title' ? 'É CAMPEÃO!' : 'SUBIMOS!';
    m.box(-7.55, 0.75, 1.9, 4, 0.93, 0.045, colors[1]);
    m.panel(-7.55, 0.83, 1.94, 3.94, 0.77, colors[0], T.SIGN, ...kit.uv(text, 3.94, 0.77));
  }
  const y = x => 3.32 + 0.042 * x * x;
  for (let i = 0; i < 16; i++) {
    const a = -5 + i * 0.625, b = a + 0.625;
    m.quad(a, y(a), 0, b, y(b), 0, b, y(b) + 0.03, 0, a, y(a) + 0.03, 0, col('#5b5347'));
    m.tri(a, y(a), 0, a + 0.3, y(a + 0.3) - 0.62, 0, b - 0.05, y(b - 0.05), 0, col(colors[i % 2]));
  }
  return m.geometry();
}
