// Entrosamento entre pares e desenho de vizinhos na formação.
import { FORMATIONS, LIFE } from './constants.js';
import { hashString } from './rng.js';
import { clamp, round2 } from './util.js';

const num = (id) => Number(String(id).slice(1)) || 0;
// Chave com os ids em ordem numérica: 'p3|p12'.
export const bondKey = (a, b) => (num(a) <= num(b) ? `${a}|${b}` : `${b}|${a}`);
export const bondOf = (state, a, b) => state.bonds?.[bondKey(a, b)] ?? LIFE.bondNeutral;

export function changeBond(state, a, b, delta) {
  if (a === b) return;
  state.bonds[bondKey(a, b)] = round2(clamp(bondOf(state, a, b) + delta, 0, 100));
}

// Quem chega começa quase do zero com todo mundo. preseason: reforço contratado antes da estreia da temporada faz a
// pré-temporada com o grupo e já chega apresentado (LIFE.bondPreseason). Vale para quem você contrata, não para
// quem o auxiliar traz na última hora para completar o elenco.
export function meetSquad(state, id, preseason = false) {
  const start = preseason ? LIFE.bondPreseason : LIFE.bondNew;
  for (const p of state.squad) if (p.id !== id && !p.temp) state.bonds[bondKey(p.id, id)] = start;
}

// Tira os pares de quem saiu do clube.
export function pruneBonds(state) {
  const here = new Set(state.squad.map((p) => p.id));
  for (const key of Object.keys(state.bonds)) if (!key.split('|').every((id) => here.has(id))) delete state.bonds[key];
}

// ---------- afinidade: vem da personalidade, não muda ----------
const MATCHES = {
  'leader|professional': 1, 'leader|loyal': 1, 'leader|hothead': -1, 'leader|vain': -1,
  'professional|professional': 1, 'professional|quiet': 1, 'professional|party': -1.5, 'joker|professional': -0.5,
  'ambitious|professional': 0.5, 'ambitious|ambitious': -1, 'ambitious|loyal': -0.5,
  'homebody|loyal': 1, 'loyal|loyal': 1, 'joker|party': 1.5, 'joker|joker': 1, 'joker|quiet': -0.5, 'homebody|joker': 0.5,
  'vain|vain': -2, 'quiet|vain': -0.5, 'party|party': 1.5, 'homebody|party': -1, 'party|quiet': -0.5,
  'hothead|hothead': -2, 'hothead|vain': -1.5, 'hothead|joker': -1, 'homebody|quiet': 1, 'homebody|homebody': 1,
};

// Memória de cálculo (não é estado): o mesmo par da mesma semente dá sempre o mesmo número.
let luckSeed = null;
let luckCache = {};
function luckOf(seed, a, b) {
  if (seed !== luckSeed) { luckSeed = seed; luckCache = {}; }
  const key = bondKey(a, b);
  return luckCache[key] ??= (hashString(`${seed}:santo:${key}`) % 1000) / 500 - 1;
}

export function affinity(state, p, q) {
  let sum = 0;
  for (const a of p.traits ?? []) for (const b of q.traits ?? []) sum += MATCHES[a < b ? `${a}|${b}` : `${b}|${a}`] ?? 0;
  // O santo que bate ou não bate, fixo por par.
  const luck = luckOf(state.sim.seed, p.id, q.id);
  const age = Math.abs(p.age - q.age) <= 3 ? 0.3 : 0;
  return clamp(sum + luck * 1.4 + age + (p.youth && q.youth ? 0.5 : 0), -3, 3);
}

// Até onde o par chega jogando junto: amigo vai ao máximo, quem não se bica empaca no caminho.
export const bondCeiling = (like) => clamp(LIFE.bondTop + like * LIFE.bondLike, 45, 100);

// Relação pessoal, 0 a 100: afinidade e convivência. De 70 para cima é amizade; até 25, atrito.
export const FRIEND = 70;
export const RIFT = 25;
export const relation = (state, p, q) => clamp(Math.round(50 + affinity(state, p, q) * 11 + (bondOf(state, p.id, q.id) - 40) * 0.5), 0, 100);

export function socialOf(state, player) {
  const friends = [];
  const rifts = [];
  for (const q of state.squad) {
    if (q === player || q.temp) continue;
    const value = relation(state, player, q);
    if (value >= FRIEND) friends.push({ id: q.id, value });
    else if (value <= RIFT) rifts.push({ id: q.id, value });
  }
  friends.sort((a, b) => b.value - a.value);
  rifts.sort((a, b) => a.value - b.value);
  return { friends: friends.slice(0, 3), rifts: rifts.slice(0, 3) };
}

// ---------- vizinhos na formação ----------
const cache = {};
export function slotLinks(formation) {
  if (cache[formation]) return cache[formation];
  const f = FORMATIONS[formation];
  const lines = [[0]];
  let i = 1;
  for (const pos of ['DEF', 'MID', 'ATT']) lines.push(Array.from({ length: f[pos] }, () => i++));
  const x = {};
  for (const line of lines) line.forEach((slot, k) => { x[slot] = (k + 0.5) / line.length; });
  const links = new Set();
  const add = (a, b) => links.add(a < b ? `${a},${b}` : `${b},${a}`);
  lines.forEach((line, n) => {
    for (let k = 1; k < line.length; k++) add(line[k - 1], line[k]);
    const next = lines[n + 1];
    if (!next) return;
    if (n === 0) return void next.filter((s) => Math.abs(x[s] - 0.5) < 0.21).forEach((s) => add(0, s));
    const near = (from, list) => list.reduce((a, b) => (Math.abs(x[b] - x[from]) < Math.abs(x[a] - x[from]) ? b : a));
    for (const s of line) add(s, near(s, next));
    for (const s of next) add(s, near(s, line));
  });
  const lineOf = (s) => (s <= f.DEF ? 'def' : s <= f.DEF + f.MID ? 'mid' : 'att');
  cache[formation] = [...links].map((k) => {
    const [a, b] = k.split(',').map(Number);
    return { a, b, lines: [...new Set([lineOf(a), lineOf(b)])] };
  });
  return cache[formation];
}

// ids: um por vaga, null onde não há ninguém.
export function chemistryOf(state, formation, ids) {
  const sums = { def: [0, 0], mid: [0, 0], att: [0, 0] };
  const links = [];
  let total = 0;
  for (const { a, b, lines } of slotLinks(formation)) {
    if (!ids[a] || !ids[b]) continue;
    const value = bondOf(state, ids[a], ids[b]);
    links.push({ a: ids[a], b: ids[b], value });
    total += value;
    for (const l of lines) { sums[l][0] += value; sums[l][1] += 1; }
  }
  const overall = links.length ? total / links.length : 0;
  const line = (l) => (sums[l][1] ? sums[l][0] / sums[l][1] : overall);
  return { overall, lines: { def: line('def'), mid: line('mid'), att: line('att') }, links };
}

// Pontos que o entrosamento soma em cada setor.
export function chemistryBonus({ overall, lines }) {
  const points = (l) => (lines[l] * 0.6 + overall * 0.4 - LIFE.chemPivot) * LIFE.chem;
  return { atk: points('att'), mid: points('mid'), def: points('def') };
}

const TIERS = [
  [35, 'Onze estranhos: cada um joga o seu jogo.'],
  [48, 'O time ainda está se conhecendo.'],
  [60, 'Já dá para ver um time em campo.'],
  [75, 'O grupo se acha de olhos fechados em boa parte do campo.'],
  [101, 'O time joga por música.'],
];

export function chemistry(state) {
  const c = chemistryOf(state, state.lineup.formation, state.lineup.starters);
  const overall = Math.round(c.overall);
  const lines = { def: Math.round(c.lines.def), mid: Math.round(c.lines.mid), att: Math.round(c.lines.att) };
  const [low] = Object.entries(lines).sort((a, b) => a[1] - b[1]);
  const where = { def: 'A defesa', mid: 'O meio', att: 'O ataque' }[low[0]];
  const tail = overall - low[1] >= 6 ? ` ${where} é o setor menos entrosado.` : '';
  const bonus = chemistryBonus(c);
  const worth = Math.round((bonus.atk + bonus.mid + bonus.def) / 3);
  const force = worth ? ` Hoje isso ${worth > 0 ? 'soma' : 'tira'} ${Math.abs(worth)} ${Math.abs(worth) === 1 ? 'ponto' : 'pontos'} ${worth > 0 ? 'à' : 'da'} força do time.` : '';
  return { overall, lines, links: c.links.map((l) => ({ ...l, value: Math.round(l.value) })), text: TIERS.find(([max]) => overall < max)[1] + tail + force };
}
export const bond = (state, aId, bId) => Math.round(bondOf(state, aId, bId));
