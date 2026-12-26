// Varredura do estado do jogo: procura o que nunca pode acontecer, sem repetir regra de balanceamento.
// Roda igual na página (tools/e2e.py importa por URL) e no Node (tools/check-saves.mjs). Não importa nada do jogo.
//   varrer(state) → { bad: [texto], warn: [texto] }     bad = defeito; warn = vale olhar

/** Chaves que podem ser null segundo docs/CONTRATO.md. Null em outra chave vira aviso, porque o contrato cresce. */
const NULLABLE = new Set([
  'summary', 'match', 'pendingEvent', 'score', 'captainId', 'side', 'playerId', 'kind', 'target', 'lastGoal', 'objective',
  'master', 'back', 'sleeve', 'shorts', 'kit', 'screen', 'naming', 'training', 'sponsor', 'barter', 'replaces', 'blocked',
  'share', 'weeksLeft', 'favors', 'decisive', 'rivalId', 'incident', 'stakes', 'referee', 'branding', 'wants', 'nick', 'last', 'winner',
]);
/** Trechos internos da simulação (state.sim, match.sim, rng): só valem NaN, Infinity e undefined, null é escolha dela. */
const INTERNAL = /^(sim|rng|match\.sim)\b/;
const BROKEN_TEXT = /\b(undefined|NaN|Infinity)\b|\[object |\$\{|(^|[\s(])null([\s,.)]|$)/;

export function varrer(state) {
  const bad = new Set(), warn = new Set();
  const no = (cond, text) => { if (cond) bad.add(text); };
  const hm = (cond, text) => { if (cond) warn.add(text); };
  if (!state || typeof state !== 'object') return { bad: ['estado ausente'], warn: [] };

  // ---------- valores impossíveis em qualquer lugar ----------
  const generic = (path) => path.replace(/\[\d+\]/g, '[]').replace(/\bp\d+\|p\d+/g, 'par');
  const seen = new Set();
  (function walk(v, path, key) {
    if (v === undefined) { bad.add(`undefined em ${path}`); return; }
    if (typeof v === 'number') { no(!Number.isFinite(v), `${v} em ${path}`); return; }
    if (typeof v === 'string') { no(BROKEN_TEXT.test(v), `texto quebrado em ${path}: "${v.slice(0, 90)}"`); return; }
    if (typeof v === 'function' || typeof v === 'bigint' || typeof v === 'symbol') { bad.add(`${typeof v} em ${path}: o estado precisa ser JSON puro`); return; }
    if (v === null) { hm(!NULLABLE.has(key) && !INTERNAL.test(path), `null em ${generic(path)}`); return; }
    if (typeof v !== 'object') return;
    if (seen.has(v)) { warn.add(`o mesmo objeto aparece em dois lugares (${generic(path)}): depois de recarregar viram dois`); return; }
    seen.add(v);
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, key)); return; }
    const proto = Object.getPrototypeOf(v);
    no(proto !== Object.prototype && proto !== null, `objeto com classe em ${path}`);
    for (const k of Object.keys(v)) walk(v[k], path ? `${path}.${k}` : k, k);
  })(state, '', '');

  const { club = {}, season = {}, teams = [], squad = [], lineup = {}, market = {}, finance = {}, news = [], match, stats = {}, buildings = {} } = state;
  const range = (v, min, max, label) => no(typeof v !== 'number' || !(v >= min && v <= max), `${label} fora da faixa ${min} a ${max}: ${v}`);
  const repeated = (list) => { const s = new Set(), r = new Set(); for (const x of list) { if (s.has(x)) r.add(x); s.add(x); } return [...r]; };
  const unique = (list, label) => { const r = repeated(list); no(r.length, `${label} com item repetido: ${r.slice(0, 4).join(', ')}`); };

  // ---------- clube e dinheiro ----------
  no(!Number.isInteger(club.money), `caixa não é inteiro: ${club.money}`);
  no(Math.abs(club.money) > 1e12, `caixa absurdo: ${club.money}`);
  range(club.fansMood, 0, 100, 'humor da torcida'); range(club.reputation, 0, 100, 'reputação');
  no(!(club.fans >= 0), `torcida inválida: ${club.fans}`);
  no(!(club.ticketPrice > 0), `ingresso inválido: ${club.ticketPrice}`);
  for (const w of finance.history || []) {
    const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), at = `T${w.season} R${w.round}`;
    no(Math.abs(sum(w.income) - sum(w.expense) - w.net) > 1, `semana ${at}: receitas − despesas (${sum(w.income) - sum(w.expense)}) ≠ resultado (${w.net})`);
    no(!Number.isInteger(w.balance), `semana ${at}: caixa ${w.balance}`);
    for (const [k, v] of [...Object.entries(w.income || {}), ...Object.entries(w.expense || {})]) no(v < 0, `semana ${at}: ${k} negativo (${v})`);
  }
  unique((finance.history || []).map((w) => `T${w.season} R${w.round}`), 'histórico financeiro');

  // ---------- temporada ----------
  range(season.division, 0, 5, 'divisão');
  range(season.round, 0, season.totalRounds, 'rodada');
  const fixtures = season.fixtures || [], ids = teams.map((t) => t.id);
  no(fixtures.length !== season.totalRounds, `tabela com ${fixtures.length} rodadas e totalRounds ${season.totalRounds}`);
  no(season.over !== (season.round >= season.totalRounds), `temporada encerrada = ${season.over} na rodada ${season.round} de ${season.totalRounds}`);
  no(season.over && !season.summary, 'temporada encerrada sem resumo');
  fixtures.forEach((games, r) => {
    const list = games.flatMap((g) => [g.homeId, g.awayId]);
    unique(list, `rodada ${r + 1}`);
    no(list.some((id) => !ids.includes(id)), `rodada ${r + 1} com time que não está na liga`);
    no(list.length !== ids.length, `rodada ${r + 1} com ${list.length} times numa liga de ${ids.length}`);
    for (const g of games) no(r < season.round ? !g.score : !!g.score, `rodada ${r + 1}: placar ${r < season.round ? 'faltando' : 'antes da hora'}`);
  });
  for (const k of ['id', 'name', 'short']) unique(teams.map((t) => t[k]), `times (${k})`);
  no(teams.filter((t) => t.isPlayer).length !== 1, 'a liga precisa ter exatamente um time do jogador');
  for (const t of teams) for (const k of ['atk', 'mid', 'def']) range(t[k], 1, 99, `${t.name}.${k}`);

  // ---------- elenco ----------
  const byId = new Map(squad.map((p) => [p.id, p]));
  unique(squad.map((p) => p.id), 'elenco');
  hm(repeated(squad.map((p) => p.name)).length, `dois jogadores com o mesmo nome no elenco: ${repeated(squad.map((p) => p.name)).join(', ')}`);
  hm(repeated(squad.map((p) => p.nick).filter(Boolean)).length, `dois jogadores com o mesmo apelido no elenco: ${repeated(squad.map((p) => p.nick).filter(Boolean)).join(', ')}`);
  for (const p of [...squad, ...(market.listings || []).map((l) => l.player)]) {
    const n = p.nick || p.name;
    range(p.ovr, 1, 99, `força de ${n}`); range(p.pot, 1, 99, `teto de ${n}`);
    range(p.energy, 0, 100, `energia de ${n}`); range(p.morale, 0, 100, `moral de ${n}`);
    range(p.age, 14, 50, `idade de ${n}`); range(p.injuredWeeks, 0, 40, `lesão de ${n}`);
    no(!(p.wage >= 0) || !(p.value >= 0), `salário ou valor inválido de ${n}: ${p.wage}, ${p.value}`);
    no(!['GK', 'DEF', 'MID', 'ATT'].includes(p.pos), `posição de ${n}: ${p.pos}`);
    if (p.sharpness !== undefined) range(p.sharpness, 0, 100, `ritmo de ${n}`);
    if (p.contract !== undefined) range(p.contract?.seasons, 0, 6, `contrato de ${n}`);
  }
  const starters = lineup.starters || [];
  no(starters.length !== 11, `escalação com ${starters.length} vagas`);
  unique(starters.filter(Boolean), 'titulares');
  no(starters.some((id) => id && !byId.has(id)), 'titular que não está no elenco');
  no(lineup.captainId && !byId.has(lineup.captainId), 'capitão que não está no elenco');
  no(!squad.some((p) => p.pos === 'GK'), 'elenco sem goleiro');
  for (const [k, v] of Object.entries(state.bonds || {})) no(!(v >= 0 && v <= 100), `entrosamento ${k} = ${v}`);
  hm(Object.keys(state.bonds || {}).some((k) => k.split('|').some((id) => !byId.has(id))), 'entrosamento com quem já saiu do elenco');

  // ---------- listas com id ----------
  unique((market.listings || []).map((l) => l.id), 'mercado');
  unique((market.listings || []).map((l) => l.player.id), 'jogadores à venda');
  no((market.listings || []).some((l) => byId.has(l.player.id)), 'jogador à venda que já é do clube');
  no((market.listings || []).some((l) => !(l.price > 0)), 'jogador à venda sem preço');
  unique((state.offers || []).map((o) => o.id), 'propostas por jogadores');
  no((state.offers || []).some((o) => !byId.has(o.playerId)), 'proposta por jogador que já saiu');
  unique(news.map((n) => `T${n.season} R${n.round} ${n.text}`), 'notícias');
  hm(news.length > 40, `${news.length} notícias guardadas (o combinado é 40)`);
  for (const [id, b] of Object.entries(buildings)) { range(b.level, 0, 5, `obra ${id}`); range(b.buildWeeksLeft, 0, 60, `prazo da obra ${id}`); }

  // ---------- comercial, torcida e mundo (quando existirem) ----------
  if (state.sponsors) {
    const deals = Object.values(state.sponsors.slots || {}).flat().filter(Boolean), offers = state.sponsors.offers || [];
    unique([...deals, ...offers].map((d) => d.id), 'contratos e propostas de patrocínio');
    unique(deals.map((d) => d.brand && d.brand.id), 'marcas no clube');
    for (const d of [...deals, ...offers]) {
      no(!Number.isInteger(d.weekly) || d.weekly < 0, `patrocínio ${d.brand && d.brand.name}: R$ ${d.weekly}`);
      no(!(d.seasonsLeft >= 1), `patrocínio ${d.brand && d.brand.name}: ${d.seasonsLeft} temporadas restantes`);
      no(!d.brand || !d.brand.name || !d.brand.short, 'patrocínio sem marca');
    }
    range(state.sponsors.credit, 0, 100, 'credibilidade comercial');
  }
  if (state.members) { no(!Number.isInteger(state.members.count) || state.members.count < 0, `sócios: ${state.members.count}`); no(!(state.members.price > 0), `mensalidade: ${state.members.price}`); }
  if (state.supporters) { range(state.supporters.relation, 0, 100, 'relação com a organizada'); range(state.supporters.heat, 0, 100, 'tensão da organizada'); }
  if (state.world) unique((state.world.active || []).map((e) => e.id), 'eventos em vigor');
  if (state.pendingEvent) no(!(state.pendingEvent.options || []).length || !state.pendingEvent.title || !state.pendingEvent.body, `dilema sem opção, título ou texto: ${state.pendingEvent.id}`);

  // ---------- campanha ----------
  no(stats.played !== stats.wins + stats.draws + stats.losses, `${stats.played} jogos para ${stats.wins} V, ${stats.draws} E, ${stats.losses} D`);

  // ---------- partida ----------
  if (match) {
    unique(match.onPitch || [], 'jogadores em campo'); unique(match.bench || [], 'banco');
    no((match.onPitch || []).some((id) => (match.bench || []).includes(id)), 'jogador em campo e no banco ao mesmo tempo');
    no((match.onPitch || []).some((id) => !byId.has(id)), 'em campo quem não é do elenco');
    no((match.onPitch || []).length > 11, `${(match.onPitch || []).length} jogadores em campo`);
    no(match.attendance > match.capacity, `público ${match.attendance} acima da lotação ${match.capacity}`);
    no(match.attendance < 0, `público ${match.attendance}`);
    const goals = [0, 0];
    let minute = 0;
    for (const e of match.events || []) {
      if (e.type === 'goal') goals[e.side === 'home' ? 0 : 1]++;
      no(e.minute < minute && e.type !== 'kickoff', `lance fora de ordem: ${e.minute}' depois de ${minute}'`);
      if (e.type !== 'kickoff') minute = e.minute;
      no(!e.text && e.type !== 'sub', `lance sem narração aos ${e.minute}' (${e.type})`);
    }
    no(goals[0] !== match.score[0] || goals[1] !== match.score[1], `placar ${match.score.join(' a ')} com ${goals.join(' e ')} gols narrados`);
    range(match.subsLeft, 0, 5, 'trocas restantes');
  }
  return { bad: [...bad], warn: [...warn] };
}
