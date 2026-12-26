// Gancho por briga: quem cumpre agora, quem espera a vez e o que a tela mostra (docs/CONTRATO.md, seção 24).
// A confusão geral pode expulsar o time inteiro; ninguém fica sem onze para escalar por causa dela: o que passar do limite cumpre em jogos seguintes.
import { FORMATIONS } from './constants.js';
import { addNews } from './util.js';
import { findPlayer, isAvailable, realSquad } from './lineup.js';
import { BANS } from './fight-data.js';

const EMPTY = Object.freeze({ queue: [], calm: {}, meets: [], log: [], last: null });

// Memória das brigas (interna). queue: ganchos à espera; calm: { jogador: semana até quando pensa duas vezes }; meets: quem brigou com quem na temporada.
export function initFights(state) {
  const f = (state.sim.fights ??= {});
  f.queue ??= [];
  f.calm ??= {};
  f.meets ??= [];
  f.log ??= [];          // { season, round, teamId, kind, mine, theirs }: vermelhos de cada lado
  f.last ??= null;       // última confusão geral
  return f;
}
export const fightsOf = (state) => state.sim?.fights ?? EMPTY;

export const rounds = (n) => `${n} ${n === 1 ? 'rodada' : 'rodadas'}`;

// Dá para ficar sem ele? Sobra gente, goleiro e a maior parte de cada setor.
function canSpare(state, p, keep) {
  if (!isAvailable(p)) return true;                  // já não ia jogar: o gancho corre junto
  const ready = realSquad(state).filter((q) => q !== p && isAvailable(q));
  if (ready.length < keep) return false;
  if (p.pos === 'GK') return ready.some((q) => q.pos === 'GK');
  return ready.filter((q) => q.pos === p.pos).length >= Math.ceil(FORMATIONS[state.lineup.formation][p.pos] * BANS.share);
}

/* Suspende agora, se dá; senão põe na fila. Devolve quantas rodadas começam já (0 = na fila). why: o motivo que a escalação mostra. */
export function suspend(state, p, games, why, keep = BANS.keep) {
  if (!canSpare(state, p, keep)) {
    initFights(state).queue.push({ id: p.id, games, why });
    return 0;
  }
  p.suspended = Math.min(BANS.max, Math.max(0, p.suspended ?? 0) + games);
  p.suspendedFor = why;
  return p.suspended;
}

// Fechamento da semana, com os ganchos da rodada já descontados: entra quem esperava a vez.
export function serveQueue(state, lines) {
  const f = initFights(state);
  const names = [];
  f.queue = f.queue.filter((q) => {
    const p = findPlayer(state, q.id);
    if (!p) return false;
    if (p.suspended > 0 || !canSpare(state, p, BANS.keep)) return true;
    p.suspended = Math.min(BANS.max, q.games);
    p.suspendedFor = q.why;
    names.push(`${p.nick} (${rounds(p.suspended)})`);
    return false;
  });
  if (!names.length) return;
  const line = `Agora é a vez de cumprir gancho da confusão: ${listText(names)}.`;
  lines?.push(line);
  addNews(state, 'squad', line);
}

export const listText = (names, max = 99) => {
  const shown = names.slice(0, max);
  const more = names.length - shown.length;
  if (more > 0) return `${shown.join(', ')} e mais ${more}`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} e ${shown.at(-1)}` : shown[0] ?? '';
};

/* Virada de temporada: o que faltava cumprir da briga vira cesta básica. Confusão na última rodada não estraga a temporada seguinte;
   o processo no tribunal, se houver, continua. */
export function forgiveBans(state, lines) {
  const f = initFights(state);
  const owed = new Set(f.queue.map((q) => q.id));
  for (const p of state.squad) if (p.suspended > 0 && p.suspendedFor?.startsWith('confusão')) { p.suspended = 0; delete p.suspendedFor; owed.add(p.id); }
  f.queue = [];
  const names = [...owed].map((id) => findPlayer(state, id)?.nick).filter(Boolean);
  if (!names.length) return;
  const line = `Virada de temporada: o gancho que faltava da confusão virou cesta básica. ${listText(names, 4)} ${names.length === 1 ? 'está livre' : 'estão livres'}.`;
  lines?.push(line);
  addNews(state, 'squad', line);
}

// ---------- consultas ----------
/* Suspensão de um jogador para a tela: { games, why, waiting, text } ou null. waiting: rodadas que ele ainda vai cumprir quando chegar a vez. */
export function suspensionInfo(state, id) {
  const p = findPlayer(state, id);
  if (!p) return null;
  const games = Math.max(0, p.suspended ?? 0);
  const next = fightsOf(state).queue.find((q) => q.id === id);
  if (!games && !next) return null;
  const why = games ? p.suspendedFor ?? 'cartões' : next.why;
  const text = games ? `Fora por ${rounds(games)}: ${why}.` : `Liberado por enquanto. Ainda cumpre ${rounds(next.games)}: ${why}.`;
  return { games, why, waiting: next?.games ?? 0, text };
}
export const suspensions = (state) => realSquad(state).map((p) => ({ playerId: p.id, nick: p.nick, ...suspensionInfo(state, p.id) })).filter((x) => x.text);

/* Todos os cartões da partida em andamento, na ordem: { minute, side, playerId, name, color, second, fight, final }.
   A briga dá mais de um cartão no mesmo lance: quem conta expulsos conta daqui, e não do tipo do lance. */
export function matchCards(state) {
  const out = [];
  for (const e of state.match?.events ?? []) {
    if (e.incident?.cards) for (const c of e.incident.cards) out.push({ minute: e.minute, side: c.side, playerId: c.playerId, name: c.playerName, color: c.color, second: false, fight: true, final: e.incident.kind === 'fight:final' });
    else if (e.type === 'red' || e.type === 'yellow') out.push({ minute: e.minute, side: e.side, playerId: e.playerId, name: e.playerName, color: e.type, second: e.kind === 'second-yellow', fight: false, final: false });
  }
  return out;
}
