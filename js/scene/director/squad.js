// Quem é quem em campo: formação, função de cada vaga e ligação com o elenco do jogador.
import { hash } from './const.js';

const FORM = { '4-4-2': [4, 4, 2], '4-3-3': [4, 3, 3], '3-5-2': [3, 5, 2], '5-3-2': [5, 3, 2], '4-5-1': [4, 5, 1] };
const LINE = { 1: [0], 2: [-0.26, 0.26], 3: [-0.48, 0, 0.48], 4: [-0.84, -0.28, 0.28, 0.84], 5: [-0.92, -0.46, 0, 0.46, 0.92] };
const WIDE3 = [-0.76, 0, 0.76];

/** Vagas de uma formação: { pos, line, v, u, role }. u é o ajuste para a frente dentro da linha; v é a largura (-1 a 1). */
export function slotsFor(name) {
  const f = FORM[name] || FORM['4-4-2'], S = [{ pos: 'GK', line: 'gk', v: 0, u: 0, role: 'gk' }];
  f.forEach((n, k) => {
    const v = k === 2 && n === 3 ? WIDE3 : LINE[n];
    for (let i = 0; i < n; i++) {
      const edge = n > 3 && (i === 0 || i === n - 1), mid = Math.abs(v[i]) < 0.1;
      if (k === 0) S.push({ pos: 'DEF', line: 'def', v: v[i], u: edge ? 0.7 : mid ? -0.5 : 0, role: edge ? 'fb' : 'cb' });
      else if (k === 1) S.push({ pos: 'MID', line: 'mid', v: v[i], u: edge ? 0.9 : n === 4 ? (i === 1 ? -1.3 : 0.5) : mid ? (n === 3 ? -1.5 : -1.7) : 0.6, role: edge ? 'wm' : (n === 4 && i === 1) || mid ? 'dm' : 'cm' });
      else S.push({ pos: 'ATT', line: 'att', v: v[i], u: n === 2 ? (i ? 0.6 : -0.9) : mid ? 0.6 : -0.6, role: n === 3 && !mid ? 'wg' : 'st' });
    }
  });
  return S;
}
export const opponentFormation = (id) => ['4-3-3', '4-4-2', '3-5-2', '4-5-1', '5-3-2', '4-4-2', '4-3-3'][hash(id) % 7];

/** Vagas do seu time a partir do estado: usa as vagas da simulação quando existem, senão onPitch na ordem da escalação. */
export function mySlots(state) {
  const m = state.match, S = slotsFor(state.lineup?.formation), sim = m?.sim?.slots;
  if (sim?.length === 11) { const n = { DEF: 0, MID: 0, ATT: 0 }; sim.forEach((s) => { if (n[s.pos] !== undefined) n[s.pos]++; }); const key = `${n.DEF}-${n.MID}-${n.ATT}`, T = FORM[key] ? slotsFor(key) : S; return sim.map((s, i) => ({ slot: T[i], pid: s.id && m.onPitch.includes(s.id) ? s.id : null })); }
  const ids = m?.onPitch; return S.map((slot, i) => ({ slot, pid: ids ? ids[i] ?? null : `#${i}` }));
}
/** Número da camisa: o da memória do clube (state.legacy.shirts, fixo enquanto o jogador está no elenco); em save sem ela, a ordem do elenco. */
export const numberOf = (state, pid) => { const n = state.legacy?.shirts?.[pid]; if (n > 0) return n; const i = state.squad?.findIndex((p) => p.id === pid) ?? -1; return i >= 0 ? i + 1 : 0; };
