export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
// Duas casas, sem zero negativo (que não sobrevive ao JSON).
export const round2 = (v) => Math.round(v * 100) / 100 + 0;
export const fail = (reason) => ({ ok: false, reason });
export const own = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);

export const thousands = (n) => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const brl = (n) => `${n < 0 ? '-' : ''}R$ ${thousands(n)}`;

// Arredonda dinheiro para valores "de vitrine".
export function niceMoney(n) {
  const v = Math.max(0, n);
  const step = v < 1000 ? 10 : v < 10000 ? 100 : v < 100000 ? 500 : v < 1000000 ? 5000 : 50000;
  return Math.max(step, Math.round(v / step) * step);
}

export const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
export const nextId = (state, prefix) => `${prefix}${state.sim.nextId++}`;
export const totalWages = (state) => state.squad.reduce((s, p) => s + p.wage, 0);

export function addNews(state, kind, text) {
  state.news.unshift({ season: state.season.number, round: state.season.round, kind, text });
  if (state.news.length > 40) state.news.length = 40;
}

// Lança dinheiro fora do fechamento; o relatório da semana recolhe o acumulado.
export function book(state, key, amount) {
  state.sim.ledger[key] = (state.sim.ledger[key] ?? 0) + Math.abs(amount);      // save antigo pode não ter a chave
  state.club.money += amount;
}

export const emptyLedger = () => ({ sales: 0, signings: 0, construction: 0, gains: 0, losses: 0, fines: 0, tv: 0 });
