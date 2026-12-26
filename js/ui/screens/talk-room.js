// Onde a conversa acontece: a sala do treinador (um jogador) e o vestiário (o grupo). Só cenário: escuro e quieto, para o texto mandar.
import { s } from '../kit.js';

let n = 0;
const box = (cls, w, hgt, ...kids) => s('svg', { class: 'tk-bg ' + cls, viewBox: `0 0 ${w} ${hgt}`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, ...kids);
const r = (x, y, w, hgt, fill, more) => s('rect', { x, y, width: w, height: hgt, fill, ...more });
const p = (d, fill, more) => s('path', { d, fill, ...more });
const line = (d, stroke, w = 1.5, more) => p(d, 'none', { stroke, 'stroke-width': w, 'stroke-linecap': 'round', ...more });

/** Sala do treinador: janela para o campo à noite, prancheta na parede, estante e mesa. */
export function office({ primary, secondary }) {
  const id = 'tkr' + ++n, blinds = Array.from({ length: 7 }, (_, i) => r(196, 23 + i * 8.6, 104, 2.4, '#0a151b', { opacity: 0.75 }));
  return box('tk-bg--office', 420, 190,
    s('defs', null, s('linearGradient', { id: id + 'w', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#1f3038' }), s('stop', { offset: 1, 'stop-color': '#0e1a20' })),
      s('linearGradient', { id: id + 'n', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#21445c' }), s('stop', { offset: 0.62, 'stop-color': '#4b7f86' }), s('stop', { offset: 0.63, 'stop-color': '#2f7d47' }), s('stop', { offset: 1, 'stop-color': '#1d5a33' })),
      s('radialGradient', { id: id + 'l', cx: 0.5, cy: 0, r: 0.9 }, s('stop', { offset: 0, 'stop-color': '#fff3cf', 'stop-opacity': 0.34 }), s('stop', { offset: 1, 'stop-color': '#fff3cf', 'stop-opacity': 0 }))),
    r(0, 0, 420, 190, `url(#${id}w)`), r(0, 112, 420, 5, primary, { opacity: 0.75 }), r(0, 117, 420, 2, secondary, { opacity: 0.55 }),
    r(191, 16, 114, 70, '#0a151b'), r(196, 20, 104, 62, `url(#${id}n)`), s('circle', { cx: 216, cy: 30, r: 3, fill: '#fff6d8' }), s('circle', { cx: 223, cy: 30, r: 3, fill: '#fff6d8' }), s('circle', { cx: 277, cy: 30, r: 3, fill: '#fff6d8' }), s('circle', { cx: 284, cy: 30, r: 3, fill: '#fff6d8' }), ...blinds,
    r(326, 20, 78, 54, '#e9eef0', { rx: 3, opacity: 0.2 }), line('M365 20v54M326 47h78', '#fff', 1, { opacity: 0.3 }), s('circle', { cx: 365, cy: 47, r: 9, fill: 'none', stroke: '#fff', opacity: 0.3 }),
    line('M339 34l6 6m0-6l-6 6M341 60l6 6m0-6l-6 6', '#ff8d80', 2, { opacity: 0.7 }), line('M350 40c10 4 16-6 28-2m-5-4 6 4-6 4', '#ffd86a', 1.8, { opacity: 0.7 }),
    r(12, 30, 26, 2.6, '#4a3626'), p('M19 30v-9q0-3 3-3h4q3 0 3 3v9Z', '#d9a63a', { opacity: 0.8 }), r(12, 60, 26, 2.6, '#4a3626'), r(15, 48, 4, 12, primary), r(20, 46, 4, 14, secondary, { opacity: 0.8 }), r(25, 49, 4, 11, '#6d8791'),
    r(0, 0, 420, 190, `url(#${id}l)`));
}
/** Vestiário: armários com a camisa do clube, banco e a luz do teto. */
export function dressing({ primary, secondary }) {
  const id = 'tkv' + ++n, W = 60;
  const locker = (i) => { const x = i * W; return [r(x + 2, 14, W - 4, 126, '#152830', { rx: 2 }), r(x + 2, 14, W - 4, 15, primary, { opacity: 0.75 }), r(x + 22, 20, 16, 3, secondary, { opacity: 0.8 }),
    p(`M${x + 24} 42 ${x + 15} 47l-4 12 7 3v32h24V62l7-3-4-12-9-5q-6 5-12 0Z`, primary, { opacity: 0.62 }), p(`M${x + 26.5} 45h7v49h-7z`, secondary, { opacity: 0.42 })]; };
  return box('tk-bg--dressing', 420, 170,
    s('defs', null, s('radialGradient', { id, cx: 0.5, cy: 0, r: 0.95 }, s('stop', { offset: 0, 'stop-color': '#fff6de', 'stop-opacity': 0.3 }), s('stop', { offset: 1, 'stop-color': '#fff6de', 'stop-opacity': 0 }))),
    r(0, 0, 420, 170, '#0c181e'), ...Array.from({ length: 7 }, (_, i) => locker(i)).flat(), r(0, 128, 420, 9, '#7a5534'), r(0, 137, 420, 5, '#4c331e'), r(0, 142, 420, 28, '#101d22'), r(0, 0, 420, 170, `url(#${id})`));
}
