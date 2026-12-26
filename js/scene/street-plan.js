// Rua do estádio: quando cada coisa acontece (docs/RUA.md). Conta pura, lida só do estado: sem Three.js, sem DOM, sem sorteio. O mesmo jogo dá sempre o mesmo plano.
const KEYS = ['street', 'bus', 'gates'], TIME = { street: 2.3, bus: 2.3, gates: 2.1, leave: 2.4 };
const mine = (state) => state?.teams?.find((t) => t.isPlayer)?.id ?? null;
const inHouse = (state) => {
  const m = state?.match;
  if (!m || m.atmosphere?.closedDoors) return false;
  return m.isHome ?? (m.homeId != null && m.homeId === mine(state));
};
/** Quantos jogos em casa vieram antes deste na temporada. */
function homeCount(state) { const S = state?.season, me = mine(state); let n = 0; for (let r = 0; r < (S?.round | 0); r++) if (S.fixtures?.[r]?.some?.((g) => g.homeId === me)) n++; return S?.fixtures?.length ? n : (S?.round | 0) >> 1; }
/** Jogo grande: clássico, decisão, estreia da temporada em casa ou última rodada. */
export function bigGame(state) { const m = state?.match, S = state?.season; return !!(m?.stakes?.derby || m?.stakes?.decisive || (S && (homeCount(state) === 0 || (S.round | 0) >= (S.totalRounds || 1e9) - 1))); }

/**
 * Chegada, antes do jogo em casa: { beats: [plano], T: [segundos], big } ou null. Inteira (três planos, 6,7 s) em jogo grande e a cada quatro jogos em casa; no meio do caminho,
 * um plano só, que se reveza; nos outros jogos, nada. o: { full: ritmo 1×, calm: reduzir movimento }.
 */
export function arrivalPlan(state, o = {}) {
  if (o.full === false || !inHouse(state)) return null;
  const n = homeCount(state), big = bigGame(state), all = big || n % 4 === 3;
  if (!all && n % 2 === 0) return null;
  const turn = ((state.season?.number | 0) + (n >> 1)) % 3;
  const beats = o.calm ? [turn === 1 ? 'street' : KEYS[turn]] : all ? KEYS.slice() : [KEYS[turn]];
  return { beats, T: beats.map((k) => TIME[k]), big };
}
/** Segundos já gastos desde o apito, inclusive entrevistas e câmera lenta. Reserva um quadro lento e a volta ao painel. */
export const exitFits = (spent) => spent + TIME.leave + 0.6 <= 20;
/** Saída, depois do apito final em casa: { mood: 'win' | 'sad' | 'plain', T } ou null. Sempre em jogo grande, goleada e derrota feia; nos outros, a cada três. Título e acesso têm cerimônia própria. */
export function exitPlan(state, o = {}) {
  const m = state?.match;
  if (o.full === false || o.party || !inHouse(state) || !exitFits(o.spent ?? 0) || m.events?.at(-1)?.incident?.kind === 'fight:final') return null;
  if (o.calm && arrivalPlan(state, o)) return null;
  const s = m.score || [0, 0], d = s[0] - s[1]; if (!(bigGame(state) || Math.abs(d) >= 3 || o.fate === 'relegation' || homeCount(state) % 3 === 1)) return null;
  return { mood: o.fate === 'relegation' || d < 0 ? 'sad' : d > 0 ? 'win' : 'plain', ugly: d <= -3 || o.fate === 'relegation', T: TIME.leave };
}

/**
 * A cidade em volta do clube nesta semana: { eve, win, parade, gloom, key }.
 *   eve     o próximo jogo é em casa: barraca, bandeira, trânsito          win     a última partida foi vitória: buzinaço (2 em goleada ou clássico)
 *   parade  'title' ou 'promotion', com a temporada encerrada: carreata    gloom   queda: rua vazia e um torcedor no meio-fio
 */
export function townMood(state) {
  const S = state?.season, me = mine(state), off = { eve: false, win: 0, parade: null, gloom: false, key: '' }; if (!S || !me) return off; const q = S.over ? S.summary || {} : null, game = (r) => S.fixtures?.[r]?.find?.((g) => g.homeId === me || g.awayId === me) || null;
  const next = S.over ? null : game(S.round | 0), last = game((S.round | 0) - 1), sc = Array.isArray(last?.score) ? last.score : null, d = sc ? (last.homeId === me ? sc[0] - sc[1] : sc[1] - sc[0]) : 0, foe = last && (last.homeId === me ? last.awayId : last.homeId), rival = state.teams.find((t) => t.isPlayer)?.rivalId;
  const out = { eve: next?.homeId === me, win: q?.relegated ? 0 : d > 0 ? (d >= 3 || (rival && foe === rival) ? 2 : 1) : 0, parade: q?.champion ? 'title' : q?.promoted ? 'promotion' : null, gloom: !!q?.relegated }; out.key = [+out.eve, out.win, out.parade || '', +out.gloom].join('|'); return out;
}
/** A semana da última vitória, para a buzina tocar uma vez por rodada. */
export const weekKey = (state) => `${state?.season?.number | 0}.${state?.season?.round | 0}${state?.season?.over ? 'f' : ''}`;
