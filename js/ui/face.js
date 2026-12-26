// Rosto de jogador e funcionário: um lugar só para toda a interface. Enquanto não há retrato, aparece a camisa ou o rosto de humor.
// Quem desenha os retratos se apresenta uma vez, na partida do programa:
//     import { usePortraits } from './face.js';
//     usePortraits((person, { size, mood, colors, bare }) => elemento quadrado de `size` px, ou null para ficar com a reserva);
// mood: 'angry' | 'frown' | 'meh' | 'smile' | 'laugh', o mesmo nome de ícone de moodOf(). bare: só a cabeça, sem fundo (cena de conversa).
// Quem desenha hoje é js/ui/portrait.js (docs/ROSTOS.md), que também tem as peças de adversário, funcionário, expressão e selo de estado.
import { h, icon, moodOf, moodFace } from './kit.js';

let draw = null;
export const usePortraits = (fn) => { draw = typeof fn === 'function' ? fn : null; };

function portrait(p, size, mood, colors, bare = false) {
  if (!draw) return null;
  try { return draw(p, { size, mood, colors, bare }) || null; } catch (err) { console.error(err); return null; }
}
/** Rosto com o humor no canto. Sem retrato, o próprio rosto de humor, um pouco menor. */
export function faceOf(p, { size = 36, morale = p.morale, colors, plain = 28 } = {}) {
  const m = moodOf(morale), art = portrait(p, size, m.icon, colors);
  if (!art) return moodFace(morale, plain);
  return h('span', { class: 'pf', role: 'img', 'aria-label': 'Humor: ' + m.label, dataset: { face: p.id, mood: m.icon }, style: { '--c': m.color, width: size + 'px', height: size + 'px' } }, art, h('i', { class: 'pf__m' }, icon(m.icon, Math.max(11, Math.round(size * 0.34)))));
}
/** Só o retrato, sem humor, para listas que não falam de moral. null enquanto não houver: a linha fica como era. */
export function headOf(p, { size = 36, colors } = {}) {
  const art = portrait(p, size, moodOf(p.morale).icon, colors);
  return art && h('span', { class: 'pf', 'aria-hidden': 'true', dataset: { face: p.id }, style: { width: size + 'px', height: size + 'px' } }, art);
}
/** Cabeça grande da cena de conversa: retrato, ou o rosto de humor. */
export function bigHead(p, { size, morale, colors }) {
  const m = moodOf(morale), art = portrait(p, size, m.icon, colors, true);
  return art ? h('span', { class: 'pf pf--big', role: 'img', 'aria-label': 'Humor: ' + m.label, dataset: { face: p.id, mood: m.icon }, style: { width: size + 'px', height: size + 'px' } }, art) : moodFace(morale, size);
}
