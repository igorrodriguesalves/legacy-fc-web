// Memória do clube e história do pai (docs/LEGADO.md): temporadas, recordes, jogos que ficam, ídolos, camisas e o caderno.
// Tudo mora em state.legacy, em JSON puro. Os ganchos (init, open, close, season, note*) só escrevem ali, nas notícias e,
// ao aposentar uma camisa, no humor da torcida. Nenhum deles gasta state.rng: sorteio daqui sai da semente do save.
// A exceção é a entrega da 10 (giveTen), que anima quem recebe e pesa em quem perde, às claras. As consultas não alteram nada.
import { BUILDING_IDS, DIVISIONS, PLAYER_TEAM_ID } from './constants.js';
import { BR, CLUBS, COACH_FIRST, STARTING_SQUAD } from './names.js';
import { createRng, hashString, int, pick } from './rng.js';
import { addNews, brl, clamp, fail, fill, thousands } from './util.js';
import { divisionInfo, divisionText, leagueTable, recentForm, teamById } from './league.js';
import { findPlayer, realSquad, syncTeam } from './lineup.js';
import { addMemo } from './social.js';
import { BUILDINGS } from './buildings.js';
import { respondOffer as answerOffer } from './contracts.js';
import {
  ARRIVAL, BIG_STADIUM, DRY_RUN, EXIT, FATHER, FATHER_NICKS, FATHER_SHIRT, GAME_KINDS, GAME_LINES, GAME_RANK, IDOL, LEGACY_VERSION, LIMITS,
  MARKS, NOTE_GAP, NOTE_ORDER, NOTE_URGENT, NOTES, PAGE_RANK, PAGES, PEOPLE, POSITION_NAME, RECORD_ORDER, RECORDS, SHIRT_MOOD, SHIRT_ORDER,
  SHIRT_SPARE, SHIRT_TEMP, SIGN, TEMPLE, TEN_MEMO,
} from './history-data.js';

// ---------- miudezas ----------
const seedOf = (state) => `${state.sim?.seed ?? 'antigo'}:${state.club?.name ?? ''}:legado`;
// Sorteio próprio de cada assunto: mesma semente e mesmo assunto dão sempre o mesmo resultado, sem tocar em state.rng.
const stream = (state, topic) => createRng(`${seedOf(state)}:${topic}`);
const roll = (state, topic, size) => hashString(`${seedOf(state)}:${topic}`) % size;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const scoreText = (a, b) => `${a} x ${b}`;
const minuteText = (m) => (m > 45 ? `aos ${Math.min(m, 90) - 45} do 2º tempo` : `aos ${Math.max(1, m)} do 1º tempo`);
const whenText = (s, r) => (r > 0 ? `Temporada ${s}, rodada ${r}` : `Abertura da temporada ${s}`);
const levels = (state) => Object.fromEntries(BUILDING_IDS.map((id) => [id, state.buildings?.[id]?.level ?? 0]));
const pageDef = (id) => PAGES.find((p) => p.id === id);
const tidy = (text) => text.replace(/\s{2,}/g, ' ').replace(/\s+([,.:;])/g, '$1').trim();

/** O que os textos podem citar: clube, pai e a gente que conheceu o pai. */
function vars(state) {
  const { father, people } = state.legacy;
  return { clube: state.club.name, pai: father.nick, quedaClube: father.stints[0][0], bar: people.bar, pensao: people.pensao, roupeiro: people.roupeiro };
}

// ---------- criação ----------
function makeFather(state) {
  const rng = stream(state, 'pai');
  const taken = new Set([...STARTING_SQUAD, ...(state.squad ?? [])].map((p) => p.name));
  const family = new Set([...STARTING_SQUAD, ...(state.squad ?? [])].map((p) => p.name.split(' ').at(-1)));
  let first = '', last = '';
  // Nem xará nem parente de quem veste a camisa do clube.
  for (let i = 0; i < 40 && (!first || taken.has(`${first} ${last}`) || family.has(last)); i++) { first = pick(rng, COACH_FIRST); last = pick(rng, BR.last); }
  const clubs = [1, 3, 4].map((d) => pick(rng, CLUBS[d]).name);
  // Passagem: [clube, divisão, temporadas, jogos, gols]. Começa e termina no mesmo clube.
  const stint = (club, division, seasons, rate) => { const games = seasons * int(rng, 21, 27); return [club, division, seasons, games, Math.round(games * rate)]; };
  return {
    first, last, nick: pick(rng, FATHER_NICKS),
    stints: [stint(clubs[0], 1, int(rng, 5, 7), 0.34), stint(clubs[1], 3, int(rng, 3, 4), 0.3), stint(clubs[2], 4, 2, 0.2), stint(clubs[0], 1, int(rng, 3, 5), 0.24)],
    play: int(rng, 0, FATHER.plays.length - 1), era: int(rng, 0, FATHER.eras.length - 1),
  };
}

function makePeople(state) {
  const rng = stream(state, 'gente');
  return Object.fromEntries(Object.keys(PEOPLE).map((id) => [id, pick(rng, PEOPLE[id].names)]));
}

const newCur = (state) => ({ n: state.season.number, lv: levels(state), out: {} });

/** Jogo novo e save antigo. Idempotente: completa o que falta e não toca no que já existe. */
export function initHistory(state) {
  if (!state || typeof state !== 'object' || !state.season || !state.club || !Array.isArray(state.squad)) return state;
  if (state.legacy?.v >= LEGACY_VERSION) return state;
  const born = !state.legacy;
  const fresh = born && !state.stats?.played && state.season.number === 1 && state.season.round === 0 && !state.match;
  const L = (state.legacy ??= {});
  L.v = LEGACY_VERSION;
  L.father ??= makeFather(state);
  L.people ??= makePeople(state);
  L.since ??= [state.season.number, state.season.round];
  L.seasons ??= [];
  L.cur ??= newCur(state);
  L.run ??= { unbeaten: 0, wins: 0, dry: 0 };
  L.records ??= {};
  L.games ??= [];
  L.players ??= {};
  L.idols ??= [];
  L.shirts ??= {};
  L.retired ??= [];
  L.notebook ??= [];
  L.notes ??= [];
  L.done ??= {};
  L.plaza ??= { flowers: 0, banner: '' };
  L.venue ??= state.buildings?.stadium?.level ?? 0;      // maior estádio em que o clube já recebeu um jogo
  for (const p of realSquad(state)) L.players[p.id] ??= entryOf(state, p, !fresh);
  // A carta foi lida na fundação; no caderno ela espera sem alarde, com o P.S. que apresenta as páginas.
  if (fresh) L.notebook.push({ id: 'carta', v: roll(state, 'pagina:carta', pageDef('carta').texts.length), s: 1, r: 0, read: 0, q: 1 });
  else if (born) rebuild(state);
  assignShirts(state);
  return state;
}

/* Save de antes da memória: o que o estado ainda sabe vira ponto de partida. As temporadas passadas ficam resumidas em
   `before`; as páginas dos dias que já foram vividos entram no caderno como lidas, e a carta chega como página nova. */
function rebuild(state) {
  const L = state.legacy;
  const { stats = {}, season, sim = {}, buildings = {} } = state;
  const past = season.number - 1;
  if (past > 0 || stats.played > 0) {
    L.before ??= { seasons: past, played: stats.played ?? 0, wins: stats.wins ?? 0, draws: stats.draws ?? 0, losses: stats.losses ?? 0, titles: stats.titles ?? 0, best: stats.bestDivision ?? season.division };
  }
  const lived = (id, yes) => { if (yes && !L.notebook.some((p) => p.id === id)) { L.notebook.push({ id, v: roll(state, `pagina:${id}`, pageDef(id).texts.length), s: season.number, r: season.round, read: 1, o: 1 }); } };
  if (!L.notebook.some((p) => p.id === 'carta')) L.notebook.push({ id: 'carta', v: roll(state, 'pagina:carta', pageDef('carta').texts.length), s: season.number, r: season.round, read: 0 });
  const best = Math.max(stats.bestDivision ?? 0, season.division);
  lived('vitoria', stats.wins > 0);
  lived('obra', BUILDING_IDS.some((id) => buildings[id]?.level > 0));
  lived('classico', past > 0 || season.round >= season.totalRounds / 2);
  lived('acesso', best > 0);
  lived('queda', sim.relegatedSeason > 0);
  lived('volta', sim.relegatedSeason > 0 && sim.promotedSeason > sim.relegatedSeason);
  lived('titulo', stats.titles > 0);
  for (const [division, id] of Object.entries(ARRIVAL)) lived(id, best >= Number(division));
  lived('estadio', buildings.stadium?.level >= BIG_STADIUM);
  lived('cem-mil', buildings.stadium?.level >= TEMPLE);
  lived('campeao', sim.worldTitles > 0);
  // Recados de estreia e de marcos que já ficaram para trás não chegam atrasados.
  if (stats.wins > 0) L.done.win = 1;
  if (sim.relegatedSeason > 0) L.done.fell = 1;
  if (stats.played > 0) L.done['bar:estreia'] = 1;
  if (stats.played >= 100) L.done['roupeiro:cem'] = 1;
  if (stats.titles > 0) L.done['roupeiro:titulo'] = 1;
  if (sim.relegatedSeason > 0) L.done['pensao:queda'] = 1;
  // A sequência em aberto sai dos jogos desta temporada.
  const form = recentForm(state, PLAYER_TEAM_ID, 99);
  const run = (test) => { let n = 0; while (n < form.length && test(form[form.length - 1 - n])) n += 1; return n; };
  L.run = { unbeaten: run((x) => x !== 'L'), wins: run((x) => x === 'W'), dry: run((x) => x !== 'W') };
  // Temporada encerrada esperando a virada: a linha dela já entra na memória.
  if (season.over && season.summary && !L.seasons.some((row) => row.n === season.number)) closeSeasonRow(state, []);
}

// ---------- camisas ----------
/** O primeiro número livre para a posição. A 10 só sai por entrega; número aposentado não volta. */
function freeNumber(player, used, retired) {
  const free = (n) => n !== FATHER_SHIRT && !used.has(n) && !retired.has(n);
  if (player.temp) { let n = SHIRT_TEMP; while (!free(n)) n += 1; return n; }
  const wanted = (SHIRT_ORDER[player.pos] ?? []).find(free);
  if (wanted) return wanted;
  let n = SHIRT_SPARE;
  while (!free(n)) n += 1;
  return n;
}

/** Dá número a quem chegou e recolhe o de quem saiu. Quem já tem número não troca. */
function assignShirts(state) {
  const L = state.legacy;
  const here = new Set(state.squad.map((p) => p.id));
  for (const id of Object.keys(L.shirts)) if (!here.has(id)) delete L.shirts[id];
  const used = new Set(Object.values(L.shirts));
  const retired = new Set(L.retired.map((x) => x.no));
  // Na mesma leva, o mais forte da posição escolhe primeiro: o 9 fica com o melhor atacante.
  const waiting = state.squad.filter((p) => !L.shirts[p.id]).sort((a, b) => (a.temp ? 1 : 0) - (b.temp ? 1 : 0) || b.ovr - a.ovr || state.squad.indexOf(a) - state.squad.indexOf(b));
  for (const p of waiting) { L.shirts[p.id] = freeNumber(p, used, retired); used.add(L.shirts[p.id]); }
}

// ---------- elenco na memória ----------
/* Ficha de cada um no clube: n apelido, p posição, y cria da base, j temporada em que chegou (0 = antes da memória),
   a jogos, g gols, q soma das notas ×10, m notas, c temporadas completas, w [títulos, acessos, craque, artilheiro, gols
   decisivos], s a temporada em curso [jogos, gols, soma das notas ×10, notas], h está no clube, l veio emprestado. */
function entryOf(state, p, old = false) {
  const e = { n: p.nick || p.name, p: p.pos, y: p.youth ? 1 : 0, j: old ? 0 : state.season.number, a: 0, g: 0, q: 0, m: 0, c: 0, w: [0, 0, 0, 0, 0], s: [0, 0, 0, 0], h: 1 };
  if (old) { e.a = p.apps ?? 0; e.g = p.goals ?? 0; e.s = [e.a, e.g, 0, 0]; }
  if (p.loan) e.l = 1;
  return e;
}

/** Compara a memória com o elenco: quem chegou ganha ficha e número; quem saiu ganha a despedida. turn: virada de temporada. */
function syncRoster(state, turn = false) {
  const L = state.legacy;
  const squad = new Map(realSquad(state).map((p) => [p.id, p]));
  for (const p of squad.values()) L.players[p.id] ??= entryOf(state, p);
  const notes = L.cur.out ?? {};
  for (const [id, e] of Object.entries(L.players)) {
    if (!e.h || squad.has(id)) continue;
    e.h = 0;
    farewell(state, id, e, notes[id] ?? { how: e.l ? 'loan' : turn ? 'contract' : 'left' });
  }
  L.cur.out = {};
  assignShirts(state);
}

function farewell(state, id, e, { how, v = 0, to = '' }) {
  const L = state.legacy;
  const { number: s, round: r } = state.season;
  const no = L.shirts[id] ?? 0;
  const idol = L.idols.find((x) => x.id === id);
  if (idol) {
    idol.no = no || idol.no || 0;
    idol.out = { s, r, how, ...(v ? { v } : {}), ...(to ? { to } : {}) };
    addNews(state, 'squad', `Despedida de ídolo: ${e.n} deixa o ${state.club.name} depois de ${plural(e.a, 'jogo', 'jogos')} e ${plural(e.g, 'gol', 'gols')}.`);
    postNote(state, 'roupeiro:adeus', { jogador: e.n });
  }
  if (no === FATHER_SHIRT) postNote(state, 'roupeiro:dez');
  // A venda que dói: ídolo, peça de muitos jogos ou quem a diretoria vendeu para pagar a conta.
  const sold = how === 'sold' || how === 'board';
  if (sold && (idol || how === 'board' || e.a >= 30 || e.g >= 12)) findPage(state, 'venda', { jogador: e.n });
}

// ---------- ganchos de mercado ----------
export function noteBuy(state, player, price) {
  const L = state?.legacy;
  if (!L || !player) return;
  const nick = player.nick || player.name;
  if (!(L.records.buy?.n >= price)) L.records.buy = { who: nick, n: price, s: state.season.number };
  if (!(L.cur.buy?.[1] >= price)) L.cur.buy = [nick, price];
  syncRoster(state);
}

/** Chamar com o jogador já fora do elenco. how: 'sold' (por você) ou 'board' (pela diretoria, por dívida). */
export function noteSale(state, player, price, how = 'sold', to = '') {
  const L = state?.legacy;
  if (!L || !player) return;
  const nick = player.nick || player.name;
  if (!(L.records.sale?.n >= price)) L.records.sale = { who: nick, n: price, s: state.season.number, ...(to ? { to } : {}) };
  if (!(L.cur.sale?.[1] >= price)) L.cur.sale = [nick, price];
  (L.cur.out ??= {})[player.id] = { how, v: price, ...(to ? { to } : {}) };
  syncRoster(state);
}

/** Na virada, antes de o jogador sair da lista: pendurou as chuteiras. */
export function noteRetire(state, player) {
  const L = state?.legacy;
  if (L && player) (L.cur.out ??= {})[player.id] = { how: 'retired' };
}

/** Mesma assinatura de contracts.js: a venda por proposta entra na memória com o preço e o comprador. */
export function respondOffer(state, offerId, accept) {
  const offer = state?.offers?.find((o) => o.id === offerId);
  const player = offer ? findPlayer(state, offer.playerId) : null;
  const done = answerOffer(state, offerId, accept);
  if (done.ok && accept && offer && player) noteSale(state, player, done.price ?? offer.price, 'sold', offer.fromName);
  return done;
}

// ---------- partida ----------
/** Fim de startMatch: todo mundo em campo com número, inclusive o garoto da comunidade. */
export function openHistory(state) {
  if (!state?.legacy) return;
  syncRoster(state);
}

/** Gols válidos do jogo, na ordem: { minute, mine, name, id }. */
export function goalsOf(match) {
  return (match.events ?? []).filter((e) => e.type === 'goal' && e.side).map((e) => ({ minute: e.minute, mine: (e.side === 'home') === !!match.isHome, name: e.playerName || '', id: e.playerId ?? '' }));
}

/** O que o placar contou: quem decidiu, o pior momento e a maior vantagem. gf e ga são os do placar oficial. */
export function gameStory(goals, gf, ga) {
  let my = 0, their = 0, worst = 0, behind = [0, 0], lead = 0;
  const mine = goals.filter((g) => g.mine), theirs = goals.filter((g) => !g.mine);
  for (const g of goals) {
    if (g.mine) my += 1; else their += 1;
    if (their - my > worst) { worst = their - my; behind = [my, their]; }
    lead = Math.max(lead, my - their);
  }
  const whole = mine.length === gf && theirs.length === ga;      // a lista de lances bate com o placar
  const winner = !whole ? null : gf > ga ? mine[ga] : gf < ga ? theirs[gf] : null;
  const tally = {};
  for (const g of mine) tally[g.name] = (tally[g.name] ?? 0) + 1;
  const best = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  return { winner: winner ?? null, worst: whole ? worst : 0, behind, lead: whole ? lead : 0, hat: best && best[1] >= 2 ? best[0] : '', mine };
}

/* O que ainda pode acontecer na tabela depois desta rodada: título, acesso e queda garantidos pela conta dos pontos.
   Empate em pontos não garante nada: o desempate ainda pode virar. */
function clinched(state) {
  const { season } = state;
  if (season.over && season.summary) return { title: !!season.summary.champion, up: !!season.summary.promoted, down: !!season.summary.relegated };
  const table = leagueTable(state);
  const { promote, relegate, teams } = divisionInfo(state);
  const left = season.totalRounds - season.round;
  const me = table.find((x) => x.teamId === PLAYER_TEAM_ID);
  const others = table.filter((x) => x !== me);
  const reach = others.filter((x) => x.pts + 3 * left >= me.pts).length;       // ainda me alcançam
  const gone = others.filter((x) => x.pts > me.pts + 3 * left).length;         // já não alcanço
  return { title: reach === 0, up: promote > 0 && reach < promote, down: relegate > 0 && gone >= teams - relegate };
}

/** Fim de finishMatch, com a rodada virada, a temporada fechada se for o caso e a partida ainda na mão de quem chama. */
export function closeHistory(state, match, _ctx = {}, lines = []) {
  const L = state?.legacy;
  if (!L || !match || !Array.isArray(match.score)) return;
  const { season, club } = state;
  const s = season.number, r = season.round;
  syncRoster(state);
  if (L.cur.n !== s) L.cur = newCur(state);              // save antigo que virou a temporada sem passar por aqui
  const side = match.isHome ? 0 : 1;
  const gf = match.score[side], ga = match.score[1 - side], diff = gf - ga;
  const opponent = teamById(state, match.isHome ? match.awayId : match.homeId);
  const rival = opponent?.name ?? 'adversário';
  const story = gameStory(goalsOf(match), gf, ga);
  const extra = [];          // linhas para o relatório da rodada
  const wants = [];          // recados candidatos
  const marks = [];          // marcas redondas de quem jogou: viram notícia

  // ---- quem jogou ----
  const grades = state.press?.ratedRound === match.round ? state.press.ratings ?? {} : {};
  const played = Object.keys(match.sim?.enter ?? {});
  for (const id of played.length ? played : match.onPitch ?? []) {
    const e = L.players[id];
    if (!e) continue;
    e.a += 1; e.s[0] += 1;
    if (e.a % MARKS.apps === 0) marks.push(`${e.n} completa ${e.a} jogos pelo ${club.name}.`);
    if (Number.isFinite(grades[id])) { const q = Math.round(grades[id] * 10); e.q += q; e.m += 1; e.s[2] += q; e.s[3] += 1; }
    const p = findPlayer(state, id);
    (L.cur.cast ??= {})[id] = [L.shirts[id] ?? 0, p?.age ?? 0];      // número e idade para o álbum da temporada, mesmo que ele saia antes do fim
    if (p?.youth && e.a === 1 && p.age <= 21) wants.push(['pensao:base', { jogador: e.n }]);
  }
  for (const g of story.mine) {
    const e = L.players[g.id];
    if (!e) continue;
    e.g += 1; e.s[1] += 1;
    if (e.g === MARKS.goals || e.g % (MARKS.goals * 2) === 0) marks.push(`${e.n} chega a ${e.g} gols pelo ${club.name}.`);
  }
  for (const text of marks) { addNews(state, 'squad', text); extra.push(text); }

  // ---- sequências ----
  L.run.unbeaten = diff < 0 ? 0 : L.run.unbeaten + 1;
  L.run.wins = diff > 0 ? L.run.wins + 1 : 0;
  L.run.dry = diff > 0 ? 0 : L.run.dry + 1;
  if (L.run.told) for (const key of ['unbeaten', 'wins']) if (!L.run[key]) delete L.run.told[key];      // sequência quebrada: a próxima pode virar notícia

  // ---- recordes ----
  const seasoned = (state.stats?.played ?? 0) >= 8;      // antes disso todo jogo é recorde
  const game = { gf, ga, o: rival, s, r, h: match.isHome ? 1 : 0 };
  // Placar que passa o recorde toma o lugar dele; devolve true quando havia um recorde para bater.
  const beats = (key, better) => { const old = L.records[key]; if (old && !better(old)) return false; L.records[key] = { ...game }; return !!old; };
  if (diff > 0 && beats('win', (o) => diff > o.gf - o.ga || (diff === o.gf - o.ga && gf > o.gf)) && seasoned && diff >= 3) extra.push(`Recorde do clube: maior goleada, ${scoreText(gf, ga)}.`);
  if (diff < 0) beats('loss', (o) => -diff > o.ga - o.gf || (-diff === o.ga - o.gf && ga > o.ga));
  if (gf + ga > 0) beats('goals', (o) => gf + ga > o.gf + o.ga);
  const crowd = match.isHome ? match.attendance ?? 0 : 0;
  if (crowd > 0) {
    if (!(L.cur.crowd?.[0] >= crowd)) L.cur.crowd = [crowd, r, rival];
    const old = L.records.crowd;
    // Casa cheia depois de obra ou de boa fase vira linha no relatório; um punhado de gente a mais, não.
    if (!(old?.n >= crowd)) { L.records.crowd = { n: crowd, o: rival, s, r }; if (old && seasoned && crowd >= old.n * 1.15) extra.push(`Recorde do clube: maior público, ${thousands(crowd)} pagantes.`); }
  }
  for (const [key, min, text] of [['unbeaten', 6, 'jogos sem perder'], ['wins', 4, 'vitórias seguidas']]) {
    const n = L.run[key], old = L.records[key];
    if (!(n > 0) || old?.n >= n) continue;
    L.records[key] = { n, s, r };
    // Uma linha por sequência: quando ela passa o recorde antigo, e não a cada jogo que soma.
    if (old && n >= min && !L.run.told?.[key]) { (L.run.told ??= {})[key] = 1; extra.push(`Recorde do clube: ${n} ${text}.`); }
  }

  // ---- obras ----
  let built = false;
  for (const id of BUILDING_IDS) {
    const level = state.buildings[id]?.level ?? 0;
    if (level > (L.cur.lv[id] ?? 0)) {
      built = true;
      const cost = (x) => BUILDINGS[x[0]]?.cost?.[x[1]] ?? 0;
      if (!L.cur.work || cost([id, level]) > cost(L.cur.work)) L.cur.work = [id, level];
    }
    L.cur.lv[id] = level;
  }
  const stadium = state.buildings.stadium?.level ?? 0;

  // ---- o jogo que fica ----
  const now = clinched(state);
  const flags = (L.cur.ok ??= {});
  const first = { title: now.title && !flags.title, up: now.up && !flags.up, down: now.down && !flags.down };
  for (const key of ['title', 'up', 'down']) if (now[key]) flags[key] = 1;
  const opening = match.isHome && (match.venueLevel ?? 0) > L.venue;
  if (opening) L.venue = match.venueLevel;
  const derby = !!match.stakes?.derby;
  const storm = match.incidents?.find((i) => i.kind === 'fight:final');      // confusão geral no apito (fights.js)
  const kinds = {
    title: first.title, promotion: first.up, relegation: first.down,
    'first-win': diff > 0 && !L.done.win,
    opening: opening && L.venue > 0,
    brawl: !!storm,
    derby: derby && diff > 0,
    comeback: diff > 0 && story.worst > 0,
    rout: diff >= 4,
    heartbreak: diff < 0 && (!!match.stakes?.decisive || (derby && diff <= -2) || story.lead >= 2 || diff <= -5),
  };
  if (diff > 0) L.done.win = 1;
  const kind = GAME_RANK.find((k) => kinds[k]);
  if (kind) {
    // Quem decidiu: na vitória, o dono do gol que valeu; na goleada, quem fez mais; na casa nova, o primeiro gol do clube;
    // na derrota doída, o jogador deles. O jogo da queda não tem herói.
    const who = kind === 'heartbreak' ? (diff < 0 ? story.winner : null) : kind === 'relegation' ? null : kind === 'opening' ? story.mine[0] ?? null
      : kind === 'rout' && story.hat ? { name: story.hat } : diff > 0 ? story.winner : null;
    const by = who?.name ?? '';
    const g = { k: kind, s, r, d: season.division, h: match.isHome ? 1 : 0, o: rival, gf, ga, ...(by ? { by } : {}), ...(by && who.minute ? { m: who.minute } : {}) };
    if (kind === 'comeback') g.x = story.behind;
    if (kind === 'opening') g.x = L.venue;
    if (kind === 'brawl') g.x = storm.count;
    if (kind === 'title' && first.up) g.up = 1;          // taça e acesso na mesma tarde (divisão com uma vaga só): um jogo, os dois nomes
    if (kind === 'heartbreak' && match.stakes?.decisive) g.big = 1;
    keepGame(L, g);
    // Gol que decide jogo grande pesa na conta do ídolo.
    const hero = diff > 0 && story.winner?.mine ? L.players[story.winner.id] : null;
    if (hero && (['title', 'promotion', 'derby', 'comeback'].includes(kind) || (kind === 'brawl' && (kinds.derby || kinds.comeback)))) hero.w[4] += 1;
    if (kind !== 'first-win' && kind !== 'title' && kind !== 'promotion' && kind !== 'relegation') extra.push(`Jogo para a memória do clube: ${GAME_KINDS[kind].label.toLowerCase()}, ${scoreText(gf, ga)}.`);
  }

  // ---- caderno ----
  const pages = [];
  const page = (id, yes, args) => { if (yes && findPage(state, id, args)) pages.push(id); };
  page('vitoria', diff > 0);
  page('classico', derby);
  page('jejum', L.run.dry >= DRY_RUN);
  page('obra', built);
  page('estadio', stadium >= BIG_STADIUM);
  page('cem-mil', stadium >= TEMPLE);

  // ---- temporada encerrada ----
  if (season.over && season.summary && !L.seasons.some((row) => row.n === s)) {
    const sum = season.summary;
    // Conta de pontos que a tabela final desmentiu (perda de pontos por dívida, por exemplo): o jogo sai da memória.
    const fake = { title: !sum.champion, promotion: !sum.promoted, relegation: !sum.relegated };
    L.games = L.games.filter((g) => !(g.s === s && fake[g.k]));
    closeSeasonRow(state, wants);
    page('queda', !!sum.relegated);
    page('titulo', !!sum.champion);
    page('campeao', !!sum.champion && season.division === DIVISIONS.length - 1);
    page('volta', !!sum.promoted && !!L.done.fell);
    page('acesso', !!sum.promoted);
    if (sum.relegated) { L.done.fell = 1; wants.push(['pensao:queda']); }
    if (sum.champion) { L.plaza.flowers = 6; wants.push(['roupeiro:titulo']); }
  }

  // ---- ídolos ----
  for (const idol of checkIdols(state)) {
    extra.unshift(`${idol.n} agora é ${idol.lv > 1 ? 'lenda' : 'ídolo'} do ${club.name}.`);
    if (idol.lv === 1) page('idolo', true, { jogador: idol.n });
  }

  // ---- recados ----
  if (state.stats?.played === 1) wants.push(['bar:estreia']);
  if (state.stats?.played === 100) wants.push(['roupeiro:cem']);
  const stop = L.father.stints.slice(0, 3).findIndex((x) => x[0] === rival);
  if (stop >= 0) wants.push([`bar:pai-${stop}`, { x: rival }]);
  if (derby && diff > 0) wants.push(['bar:classico']);
  if (diff >= 4) wants.push(['bar:goleada']);
  flushNotes(state, wants);

  // ---- praça ----
  if (!(season.over && season.summary?.champion)) L.plaza.flowers = Math.max(0, L.plaza.flowers - 1);
  if (r >= 2) L.plaza.banner = '';

  // ---- relatório da rodada: no máximo três linhas daqui, a página primeiro ----
  if (pages.length) extra.unshift(`Página nova no caderno do seu pai: ${pageDef(pages.sort((a, b) => PAGE_RANK.indexOf(a) - PAGE_RANK.indexOf(b))[0]).title}.`);
  lines.push(...extra.slice(0, 3));
}

/** Guarda o jogo e, se o tipo passou do limite, tira o mais fraco: o de menor diferença ou, nos de data, o mais antigo. */
function keepGame(L, g) {
  L.games.push(g);
  const same = L.games.filter((x) => x.k === g.k);
  if (same.length <= LIMITS.games[g.k]) return;
  const age = (x) => x.s * 100 + x.r;
  const margin = (x) => Math.abs(x.gf - x.ga) * 1e6 + x.gf * 1e4;
  const weight = (x) => (g.k === 'brawl' ? x.x * 1e6 : g.k === 'comeback' ? (x.x[1] - x.x[0]) * 1e6 : g.k === 'derby' || g.k === 'rout' ? margin(x) : g.k === 'heartbreak' ? (x.big ? 1e8 : 0) + margin(x) : 0) + age(x);
  const weakest = same.reduce((a, b) => (weight(b) < weight(a) ? b : a));
  L.games.splice(L.games.indexOf(weakest), 1);
}

// ---------- temporada ----------
/* A linha da temporada que acabou: n número, d divisão, pos, of times, pts, w, e, l, gf, ga, e só quando houver:
   up, down, champ, met (meta da diretoria cumprida), top [artilheiro, gols], star [craque, nota ×10],
   crowd [público, rodada, adversário], work [obra, nível], buy [reforço, preço], sale [vendido, preço]. */
function closeSeasonRow(state, wants) {
  const L = state.legacy;
  const { season } = state;
  const sum = season.summary;
  const me = leagueTable(state).find((x) => x.teamId === PLAYER_TEAM_ID);
  const row = { n: season.number, d: season.division, pos: sum.position ?? me.pos, of: state.teams.length, pts: me.pts, w: me.w, e: me.d, l: me.l, gf: me.gf, ga: me.ga };
  if (sum.promoted) row.up = 1;
  if (sum.relegated) row.down = 1;
  if (sum.champion) row.champ = 1;
  const target = state.board?.objective?.target;
  if (Number.isFinite(target) && row.pos <= target) row.met = 1;
  const all = Object.values(L.players);
  // Artilheiro e craque: valem os que jogaram a temporada, mesmo quem saiu antes do fim.
  const top = all.filter((e) => e.s[1] > 0).sort((a, b) => b.s[1] - a.s[1] || a.s[0] - b.s[0])[0];
  if (top) { row.top = [top.n, top.s[1]]; if (top.s[1] >= 5) top.w[3] += 1; }
  const enough = Math.max(5, Math.round(season.totalRounds / 3));
  const star = all.filter((e) => e.s[3] >= enough).sort((a, b) => b.s[2] / b.s[3] - a.s[2] / a.s[3])[0];
  if (star) { row.star = [star.n, Math.round(star.s[2] / star.s[3])]; star.w[2] += 1; }
  const part = Math.max(3, Math.round(season.totalRounds / 4));
  for (const e of all) {
    if (!e.h) continue;
    e.c += 1;
    if (e.s[0] >= part) { if (sum.champion) e.w[0] += 1; if (sum.promoted) e.w[1] += 1; }
  }
  const five = all.filter((e) => e.h && e.c === 5).sort((a, b) => b.a - a.a)[0];
  if (five && wants) wants.push(['pensao:cinco', { jogador: five.n }]);
  for (const key of ['crowd', 'work', 'buy', 'sale']) if (L.cur[key]) row[key] = L.cur[key].slice();
  // Álbum de figurinhas: [id, apelido, posição, número, jogos, gols, idade, brilho]. Brilho: 1 craque, 2 artilheiro, 3 os dois.
  const cast = Object.entries(L.players).filter(([, e]) => e.s[0] > 0).map(([id, e]) => {
    const [no, age] = L.cur.cast?.[id] ?? [L.shirts[id] ?? 0, findPlayer(state, id)?.age ?? 0];
    const shine = (e === star ? 1 : 0) + (e === top ? 2 : 0);
    return [id, e.n, e.p, no, e.s[0], e.s[1], age, ...(shine ? [shine] : [])];
  });
  if (cast.length) row.cast = cast;
  L.seasons.push(row);
  const faded = L.seasons[L.seasons.length - 1 - LIMITS.casts];
  if (faded) delete faded.cast;
  while (L.seasons.length > LIMITS.seasons) fold(L);
  if (top && !(L.records.scorer?.n >= top.s[1])) L.records.scorer = { who: top.n, n: top.s[1], s: season.number };
  if (!(L.records.attack?.n >= me.gf)) L.records.attack = { n: me.gf, s: season.number };
}

/** Memória muito longa: a temporada mais antiga vira parte do resumo de antes. */
function fold(L) {
  const row = L.seasons.shift();
  const b = (L.before ??= { seasons: 0, played: 0, wins: 0, draws: 0, losses: 0, titles: 0, best: 0 });
  b.seasons += 1; b.played += row.w + row.e + row.l; b.wins += row.w; b.draws += row.e; b.losses += row.l;
  b.titles += row.champ ? 1 : 0; b.best = Math.max(b.best, row.d);
  b.ups = (b.ups ?? 0) + (row.up ? 1 : 0);
}

/** Fim de startNextSeason: quem saiu na virada, quem chegou, a chegada à divisão nova e a temporada que começa. */
export function seasonHistory(state, _ctx = {}, lines = []) {
  const L = state?.legacy;
  if (!L) return;
  const { season } = state;
  syncRoster(state, true);
  for (const e of Object.values(L.players)) e.s = [0, 0, 0, 0];
  prune(L);
  L.cur = newCur(state);
  const arrival = ARRIVAL[season.division];
  if (arrival && findPage(state, arrival)) lines.push(`Página nova no caderno do seu pai: ${pageDef(arrival).title}.`);
  // Aniversário do clube: a torcida estende a faixa na praça nas duas primeiras rodadas.
  const age = season.number - 1;
  L.plaza.banner = age > 0 ? `${age} ${age === 1 ? 'TEMPORADA' : 'TEMPORADAS'} DE ${String(state.club.short ?? '').toUpperCase()}` : '';
}

/** Dos que já saíram, ficam os ídolos e os que mais jogaram e marcaram. */
function prune(L) {
  const idols = new Set(L.idols.map((x) => x.id));
  const gone = Object.entries(L.players).filter(([id, e]) => !e.h && !idols.has(id)).sort((a, b) => b[1].a + b[1].g * 3 - a[1].a - a[1].g * 3);
  for (const [id] of gone.slice(LIMITS.hall)) delete L.players[id];
}

// ---------- ídolos ----------
export function idolPoints(e) {
  const average = e.m >= IDOL.ratingGames ? e.q / e.m / 10 : IDOL.ratingFrom;
  return e.c * IDOL.season + e.a * IDOL.apps + e.g * (IDOL.goal[e.p] ?? 1) + e.w[0] * IDOL.title + e.w[1] * IDOL.promotion + e.w[2] * IDOL.star + e.w[3] * IDOL.scorer
    + Math.min(IDOL.decisiveCap, e.w[4] * IDOL.decisive) + Math.max(0, average - IDOL.ratingFrom) * IDOL.rating + (e.y ? IDOL.youth : 0);
}
const idolLevel = (e) => {
  const points = idolPoints(e);
  if (points >= IDOL.legend && e.c >= IDOL.legendSeasons) return 2;
  return points >= IDOL.idol && e.c >= IDOL.minSeasons && e.a >= IDOL.minApps ? 1 : 0;
};

/** Quem a torcida elegeu nesta rodada. Devolve os ídolos novos e os que viraram lenda. Um ídolo novo por temporada, no máximo. */
function checkIdols(state) {
  const L = state.legacy;
  const { number: s, round: r } = state.season;
  const out = [];
  const here = Object.entries(L.players).filter(([, e]) => e.h).sort((a, b) => idolPoints(b[1]) - idolPoints(a[1]));
  for (const [id, e] of here) {
    const level = idolLevel(e);
    if (!level) continue;
    let idol = L.idols.find((x) => x.id === id);
    if (idol && idol.lv >= level) continue;
    if (!idol) {
      if (L.cur.idol) continue;          // a arquibancada já escolheu o nome desta temporada
      L.cur.idol = 1;
      idol = { id, n: e.n, f: findPlayer(state, id)?.name ?? e.n, lv: 1, at: [s, r] };
      L.idols.push(idol);
      addNews(state, 'squad', `A torcida elegeu ${e.n} ídolo do ${state.club.name}.`);
      out.push(idol);
    }
    if (level > idol.lv) { idol.lv = level; if (!out.includes(idol)) { addNews(state, 'squad', `${e.n} entra para a história: é lenda do ${state.club.name}.`); out.push(idol); } }
  }
  // Sala cheia: sai o ídolo mais antigo que já foi embora e não teve a camisa aposentada.
  while (L.idols.length > LIMITS.idols) {
    const i = L.idols.findIndex((x) => x.out && !x.ret);
    if (i < 0) break;
    L.idols.splice(i, 1);
  }
  return out;
}

// ---------- caderno e recados ----------
function findPage(state, id, args) {
  const L = state.legacy;
  const def = pageDef(id);
  if (!def || L.notebook.some((p) => p.id === id)) return false;
  L.notebook.push({ id, v: roll(state, `pagina:${id}`, def.texts.length), s: state.season.number, r: state.season.round, read: 0, ...(args ? { a: args } : {}) });
  return true;
}

/** A página que pede leitura agora: a mais importante das que chegaram e ainda não foram guardadas. */
const nextOf = (L, skip = []) => L.notebook.filter((p) => !p.read && !p.q && !skip.includes(p.id)).sort((a, b) => PAGE_RANK.indexOf(a.id) - PAGE_RANK.indexOf(b.id))[0] ?? null;

function noteText(state, note) {
  const def = NOTES[note.k];
  if (!def) return '';
  const who = PEOPLE[def.who], name = state.legacy.people[def.who];
  return tidy(fill(def.text, { ...vars(state), ...(note.a ?? {}), Quem: note.i ? who.intro(name) : who.plain(name) }));
}

/** Recado que não espera: sai na hora, uma vez só por save. */
function postNote(state, key, args) {
  const L = state.legacy;
  const def = NOTES[key];
  if (!def || L.done[key]) return false;
  L.done[key] = 1;
  const note = { k: key, s: state.season.number, r: state.season.round, ...(args ? { a: args } : {}) };
  if (!L.done[`quem:${def.who}`]) { L.done[`quem:${def.who}`] = 1; note.i = 1; }
  L.notes.unshift(note);
  if (L.notes.length > LIMITS.notes) L.notes.length = LIMITS.notes;
  L.noteWeek = state.sim?.week ?? 0;
  addNews(state, 'story', noteText(state, note));
  return true;
}

/** Dos recados que a rodada pediu, sai um: o mais importante. Os outros esperam a próxima vez em que o motivo aparecer. */
function flushNotes(state, wants) {
  const L = state.legacy;
  const open = wants.filter(([key]) => NOTES[key] && !L.done[key]).sort((a, b) => NOTE_ORDER.indexOf(a[0]) - NOTE_ORDER.indexOf(b[0]));
  if (!open.length) return;
  const week = state.sim?.week ?? 0;
  const rested = week - (L.noteWeek ?? -99) >= NOTE_GAP;
  const pickOne = open.find(([key]) => rested || NOTE_URGENT.includes(key));
  if (pickOne) postNote(state, pickOne[0], pickOne[1]);
}

// ---------- consultas ----------
const gameLine = (state, g) => {
  const set = GAME_LINES[g.k] ?? GAME_LINES.derby;
  const list = g.by ? set.by : set.no;
  const x = g.k === 'comeback' && Array.isArray(g.x) ? scoreText(g.x[1], g.x[0]) : g.k === 'opening' ? BUILDINGS.stadium.levels[g.x] ?? 'estádio novo' : g.k === 'brawl' ? String(g.x) : '';
  return tidy(fill(list[roll(state, `jogo:${g.s}:${g.r}`, list.length)], {
    t: state.club.name, o: g.o, by: g.by ?? '', m: g.m ? minuteText(g.m) : '', s: scoreText(g.gf, g.ga), x, xm: Array.isArray(g.x) ? scoreText(g.x[0], g.x[1]) : '',
  }));
};
const gameView = (state, g) => ({
  kind: g.k, label: g.k === 'title' && g.up ? 'O jogo do título e do acesso' : GAME_KINDS[g.k]?.label ?? 'Jogo', icon: GAME_KINDS[g.k]?.icon ?? 'star', color: GAME_KINDS[g.k]?.color ?? '#5d7482',
  season: g.s, round: g.r, division: g.d, divisionName: DIVISIONS[g.d]?.name ?? '', when: whenText(g.s, g.r), home: !!g.h, opponent: g.o,
  goalsFor: g.gf, goalsAgainst: g.ga, score: scoreText(g.gf, g.ga), result: g.gf > g.ga ? 'W' : g.gf < g.ga ? 'L' : 'D',
  by: g.by ?? '', minute: g.m ?? 0, text: gameLine(state, g),
});

/** Lembrança da rodada que vem: um jogo guardado de outra temporada, na mesma rodada. Só consulta. */
function roundMemory(state) {
  const { season } = state, r = season.round + 1;
  if (season.over) return null;
  const hit = state.legacy.games.filter((g) => g.r === r && g.s < season.number).sort((a, b) => GAME_RANK.indexOf(a.k) - GAME_RANK.indexOf(b.k) || b.s - a.s)[0];
  if (!hit) return null;
  const view = gameView(state, hit), ago = season.number - hit.s, label = view.label.charAt(0).toLowerCase() + view.label.slice(1);
  return { ...view, ago, line: view.text, text: `Há ${plural(ago, 'temporada', 'temporadas')}, nesta rodada: ${label}, ${view.score} ${hit.h ? 'em casa' : 'fora'}, contra o ${hit.o}.` };
}

/** Jogos que ficam, do mais novo para o mais antigo. season: só os daquela temporada. */
export function memorableGames(state, { season } = {}) {
  const L = state?.legacy;
  if (!L) return [];
  return L.games.filter((g) => season === undefined || g.s === season).sort((a, b) => b.s - a.s || b.r - a.r).map((g) => gameView(state, g));
}

const seasonText = (row) => (row.champ ? `Campeão ${divisionText(row.d, 'de')}${row.up && row.d < DIVISIONS.length - 1 ? `, com acesso ${divisionText(row.d + 1, 'a')}` : ''}`
  : row.up ? `${row.pos}º lugar e acesso ${divisionText(Math.min(row.d + 1, DIVISIONS.length - 1), 'a')}`
    : row.down ? `${row.pos}º lugar e queda ${divisionText(Math.max(row.d - 1, 0), 'para')}`
      : `${row.pos}º lugar ${divisionText(row.d, 'em')}`);

function seasonView(state, row, live = false) {
  return {
    number: row.n, division: row.d, divisionName: DIVISIONS[row.d]?.name ?? '', position: row.pos, teams: row.of, points: row.pts,
    wins: row.w, draws: row.e, losses: row.l, goalsFor: row.gf, goalsAgainst: row.ga,
    promoted: !!row.up, relegated: !!row.down, champion: !!row.champ, met: !!row.met, live,
    text: !live ? seasonText(row) : row.w + row.e + row.l ? `${row.pos}º lugar ${divisionText(row.d, 'em')}, com a bola rolando` : `A temporada vai começar ${divisionText(row.d, 'em')}`,
    scorer: row.top ? { nick: row.top[0], goals: row.top[1] } : null,
    star: row.star ? { nick: row.star[0], rating: row.star[1] / 10 } : null,
    crowd: row.crowd ? { attendance: row.crowd[0], round: row.crowd[1], opponent: row.crowd[2] } : null,
    work: row.work ? { id: row.work[0], level: row.work[1], name: BUILDINGS[row.work[0]]?.levels?.[row.work[1]] ?? '' } : null,
    signing: row.buy ? { nick: row.buy[0], price: row.buy[1] } : null,
    sale: row.sale ? { nick: row.sale[0], price: row.sale[1] } : null,
    games: memorableGames(state, { season: row.n }),
    album: live ? albumCount(seasonAlbum(state, row.n)) : row.cast ? { filled: row.cast.length, total: row.cast.length } : null,
  };
}
const albumCount = (album) => (album && album.total > 0 ? { filled: album.filled, total: album.total } : null);

/** A temporada em andamento, com o que a tabela e a memória já têm. */
function liveRow(state) {
  const L = state.legacy;
  const { season } = state;
  const me = leagueTable(state).find((x) => x.teamId === PLAYER_TEAM_ID);
  const row = { n: season.number, d: season.division, pos: me.pos, of: state.teams.length, pts: me.pts, w: me.w, e: me.d, l: me.l, gf: me.gf, ga: me.ga };
  const all = Object.values(L.players);
  const top = all.filter((e) => e.s[1] > 0).sort((a, b) => b.s[1] - a.s[1] || a.s[0] - b.s[0])[0];
  if (top) row.top = [top.n, top.s[1]];
  const star = all.filter((e) => e.s[3] >= 3).sort((a, b) => b.s[2] / b.s[3] - a.s[2] / a.s[3])[0];
  if (star) row.star = [star.n, Math.round(star.s[2] / star.s[3])];
  if (L.cur.n === season.number) for (const key of ['crowd', 'work', 'buy', 'sale']) if (L.cur[key]) row[key] = L.cur[key];
  return row;
}

/** Linha do tempo: uma entrada por temporada, a mais nova primeiro; a que está em andamento vem com live: true. */
export function clubTimeline(state) {
  const L = state?.legacy;
  if (!L) return { seasons: [], before: null };
  const done = L.seasons.map((row) => seasonView(state, row)).reverse();
  const running = !L.seasons.some((row) => row.n === state.season.number);
  const b = L.before;
  return {
    seasons: running ? [seasonView(state, liveRow(state), true), ...done] : done,
    before: b && b.seasons > 0 ? {
      seasons: b.seasons, played: b.played, wins: b.wins, draws: b.draws, losses: b.losses, titles: b.titles, bestDivision: b.best, bestName: DIVISIONS[b.best]?.name ?? '',
      text: `${plural(b.seasons, 'temporada', 'temporadas')} de antes do caderno: ${plural(b.played, 'jogo', 'jogos')}, ${plural(b.wins, 'vitória', 'vitórias')}${b.titles ? ` e ${plural(b.titles, 'título', 'títulos')}` : ''}.`,
    } : null,
  };
}

const SECTOR = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
/**
 * Álbum de figurinhas de uma temporada: uma figurinha para cada jogador que entrou em campo, com a brilhante do craque e a do
 * artilheiro. Na temporada em curso, quem ainda não estreou aparece como vaga (empty). Sem number, vale a temporada em curso.
 * Temporada antiga demais (o álbum dela já não está guardado) ou de antes do caderno devolve null. Só consulta.
 */
export function seasonAlbum(state, number = state?.season?.number) {
  const L = state?.legacy;
  if (!L) return null;
  const sticker = (id, nick, pos, no, apps, goals, age, shine = 0) => ({
    id, nick, pos, posName: POSITION_NAME[pos] ?? '', number: no, apps, goals, age, star: (shine & 1) > 0, scorer: (shine & 2) > 0, shiny: shine > 0, empty: apps === 0, here: !!L.players[id]?.h,
  });
  const pack = (season, division, live, list) => {
    const stickers = list.sort((a, b) => (SECTOR[a.pos] ?? 9) - (SECTOR[b.pos] ?? 9) || (a.number || 999) - (b.number || 999) || (a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0));
    const filled = stickers.filter((x) => !x.empty).length;
    return { season, division, divisionName: DIVISIONS[division]?.name ?? '', live, total: stickers.length, filled, missing: stickers.length - filled, stickers };
  };
  const row = L.seasons.find((r) => r.n === number);
  if (row) return row.cast ? pack(row.n, row.d, false, row.cast.map((c) => sticker(...c))) : null;
  if (number !== state.season.number) return null;
  // Em curso: quem já jogou (mesmo quem saiu) e, do elenco de hoje, quem ainda não estreou.
  const all = Object.entries(L.players);
  const top = all.filter(([, e]) => e.s[1] > 0).sort((a, b) => b[1].s[1] - a[1].s[1] || a[1].s[0] - b[1].s[0])[0]?.[0];
  const star = all.filter(([, e]) => e.s[3] >= 3).sort((a, b) => b[1].s[2] / b[1].s[3] - a[1].s[2] / a[1].s[3])[0]?.[0];
  const squad = new Map(realSquad(state).map((p) => [p.id, p]));
  const list = all.filter(([id, e]) => e.s[0] > 0 || squad.has(id)).map(([id, e]) => {
    const [no, age] = e.s[0] > 0 && L.cur.cast?.[id] ? L.cur.cast[id] : [L.shirts[id] ?? 0, squad.get(id)?.age ?? 0];
    return sticker(id, e.n, e.p, squad.has(id) ? L.shirts[id] ?? no : no, e.s[0], e.s[1], squad.get(id)?.age ?? age, e.s[0] > 0 ? (id === star ? 1 : 0) + (id === top ? 2 : 0) : 0);
  });
  return pack(state.season.number, state.season.division, true, list);
}

/** Sala de troféus: taças e acessos como peças, na ordem em que chegaram. */
export function trophyRoom(state) {
  const L = state?.legacy;
  if (!L) return { titles: 0, promotions: 0, pieces: [] };
  const pieces = [];
  const old = L.before?.titles ?? 0;
  for (let i = 0; i < Math.min(old, 6); i++) pieces.push({ kind: 'old', season: 0, division: L.before.best, divisionName: '', label: 'Taça de antes do caderno', when: 'Antes do caderno', text: 'O troféu está na estante, mas ninguém anotou a temporada.' });
  for (const row of L.seasons) {
    const name = DIVISIONS[row.d]?.name ?? '';
    if (row.champ) pieces.push({ kind: 'title', season: row.n, division: row.d, divisionName: name, label: `Campeão ${divisionText(row.d, 'de')}`, when: `Temporada ${row.n}`, text: `${row.pts} pontos, ${plural(row.w, 'vitória', 'vitórias')} e ${plural(row.gf, 'gol', 'gols')}.` });
    if (row.up) pieces.push({ kind: 'promotion', season: row.n, division: row.d, divisionName: name, label: `Acesso ${divisionText(Math.min(row.d + 1, DIVISIONS.length - 1), 'a')}`, when: `Temporada ${row.n}`, text: `${row.pos}º lugar ${divisionText(row.d, 'em')}, com ${row.pts} pontos.` });
  }
  return { titles: old + L.seasons.filter((r) => r.champ).length, promotions: (L.before?.ups ?? 0) + L.seasons.filter((r) => r.up).length, pieces };
}

/** Recordes do clube e as duas listas de todos os tempos. Só entra o que já aconteceu. */
export function clubRecords(state) {
  const L = state?.legacy;
  if (!L) return { records: [], scorers: [], caps: [] };
  const R = L.records;
  const place = (x) => `${x.h ? 'Em casa' : 'Fora'}, contra o ${x.o}`;
  // Sequência "em aberto" é a que ainda está viva: o recorde foi batido no último jogo do clube. Empatar um recorde antigo não conta.
  const lastRow = L.seasons.at(-1);
  const lastGame = state.season.round > 0 ? [state.season.number, state.season.round] : lastRow ? [lastRow.n, lastRow.w + lastRow.e + lastRow.l] : [0, 0];
  const open = (x, key) => x.n === L.run[key] && x.s === lastGame[0] && x.r === lastGame[1];
  const text = {
    win: (x) => [scoreText(x.gf, x.ga), place(x), whenText(x.s, x.r)],
    loss: (x) => [scoreText(x.gf, x.ga), place(x), whenText(x.s, x.r)],
    goals: (x) => [plural(x.gf + x.ga, 'gol', 'gols'), `${scoreText(x.gf, x.ga)} ${x.h ? 'em casa' : 'fora'}, contra o ${x.o}`, whenText(x.s, x.r)],
    crowd: (x) => [thousands(x.n), `Contra o ${x.o}`, whenText(x.s, x.r)],
    unbeaten: (x) => [plural(x.n, 'jogo', 'jogos'), open(x, 'unbeaten') ? 'Em aberto' : 'Sem perder', whenText(x.s, x.r)],
    wins: (x) => [plural(x.n, 'vitória', 'vitórias'), open(x, 'wins') ? 'Em aberto' : 'Em sequência', whenText(x.s, x.r)],
    scorer: (x) => [plural(x.n, 'gol', 'gols'), x.who, `Temporada ${x.s}`],
    attack: (x) => [plural(x.n, 'gol', 'gols'), 'Do time inteiro', `Temporada ${x.s}`],
    sale: (x) => [brl(x.n), x.to ? `${x.who}, para o ${x.to}` : x.who, `Temporada ${x.s}`, x.n],
    buy: (x) => [brl(x.n), x.who, `Temporada ${x.s}`, x.n],
  };
  const records = RECORD_ORDER.filter((id) => R[id] && (id === 'unbeaten' || id === 'wins' ? R[id].n >= 2 : true)).map((id) => {
    const [value, detail, when, amount] = text[id](R[id]);
    // amount: só nos recordes em dinheiro, para a tela escrever o valor redondo (R$ 1,5 mi) no lugar do exato.
    return { id, label: RECORDS[id].label, icon: RECORDS[id].icon, color: RECORDS[id].color, value, detail, when, ...(amount === undefined ? {} : { amount }) };
  });
  const row = (id, e) => ({ id, nick: e.n, pos: e.p, apps: e.a, goals: e.g, here: !!e.h, idol: L.idols.some((x) => x.id === id) });
  const all = Object.entries(L.players);
  return {
    records,
    scorers: all.filter(([, e]) => e.g > 0).sort((a, b) => b[1].g - a[1].g || a[1].a - b[1].a).slice(0, 5).map(([id, e]) => row(id, e)),
    caps: all.filter(([, e]) => e.a > 0).sort((a, b) => b[1].a - a[1].a || b[1].g - a[1].g).slice(0, 5).map(([id, e]) => row(id, e)),
  };
}

const retireCheck = (L, idol) => {
  if (!idol.out) return `${idol.n} ainda veste a camisa. A homenagem fica para a despedida.`;
  if (idol.ret) return `A ${idol.no} de ${idol.n} já está aposentada.`;
  if (idol.no === FATHER_SHIRT) return 'A 10 não se aposenta: seu pai pediu que ela sempre tivesse dono.';
  if (!idol.no) return `Ninguém anotou o número que ${idol.n} vestia.`;
  if (L.retired.some((x) => x.no === idol.no)) return `A ${idol.no} já está aposentada.`;
  if (L.retired.length >= LIMITS.retired) return `O clube já aposentou ${LIMITS.retired} camisas. É o limite.`;
  return '';
};

/** Ídolos (os que estão no clube primeiro), quem está a caminho e a situação das camisas. */
export function clubIdols(state) {
  const L = state?.legacy;
  if (!L) return { idols: [], rising: [], ten: null, retired: [] };
  const stats = (e) => ({ apps: e.a, goals: e.g, seasons: e.c, titles: e.w[0], promotions: e.w[1], rating: e.m >= 3 ? Math.round(e.q / e.m) / 10 : null, youth: !!e.y, since: e.j });
  const idols = L.idols.map((x) => {
    const e = L.players[x.id];
    if (!e) return null;
    const why = retireCheck(L, x);
    const no = x.out ? x.no ?? 0 : L.shirts[x.id] ?? 0;
    const deeds = [`${plural(e.a, 'jogo', 'jogos')} e ${plural(e.g, 'gol', 'gols')}`, e.c > 0 && `${plural(e.c, 'temporada', 'temporadas')} de casa`, e.w[0] > 0 && plural(e.w[0], 'título', 'títulos'), e.w[1] > 0 && plural(e.w[1], 'acesso', 'acessos')].filter(Boolean);
    const o = x.out;
    return {
      id: x.id, nick: x.n, name: x.f, pos: e.p, posName: POSITION_NAME[e.p] ?? '', shirt: no, level: x.lv > 1 ? 'legend' : 'idol', levelName: x.lv > 1 ? 'Lenda' : 'Ídolo',
      here: !!e.h, made: { season: x.at[0], round: x.at[1], when: whenText(x.at[0], x.at[1]) }, ...stats(e), wearsTen: no === FATHER_SHIRT,
      farewell: o ? { season: o.s, round: o.r, how: o.how, price: o.v ?? 0, to: o.to ?? '', when: whenText(o.s, o.r), text: `${EXIT[o.how] ?? EXIT.left}${o.to ? ` ao ${o.to}` : ''}${o.v ? `, por ${brl(o.v)}` : ''}`.replace(/^./, (c) => c.toUpperCase()) } : null,
      retired: !!x.ret, canRetire: { ok: !why, reason: why }, text: `${deeds.join(', ')}.`,
    };
  }).filter(Boolean).sort((a, b) => (b.here ? 1 : 0) - (a.here ? 1 : 0) || (b.level === 'legend' ? 1 : 0) - (a.level === 'legend' ? 1 : 0) || b.apps - a.apps);
  const known = new Set(L.idols.map((x) => x.id));
  const rising = Object.entries(L.players).filter(([id, e]) => e.h && !known.has(id) && e.a >= 5)
    .map(([id, e]) => ({ id, nick: e.n, pos: e.p, shirt: L.shirts[id] ?? 0, ...stats(e), progress: clamp(Math.round(Math.min(idolPoints(e) / IDOL.idol, e.c >= IDOL.minSeasons ? 1 : 0.9, e.a >= IDOL.minApps ? 1 : 0.9) * 100) / 100, 0, 0.99) }))
    .sort((a, b) => b.progress - a.progress).slice(0, 3);
  const holder = Object.keys(L.shirts).find((id) => L.shirts[id] === FATHER_SHIRT);
  const owner = holder ? findPlayer(state, holder) : null;
  return {
    idols, rising,
    ten: owner ? { playerId: owner.id, nick: owner.nick || owner.name, pos: owner.pos } : null,
    retired: L.retired.map((x) => ({ number: x.no, nick: x.n, season: x.s })),
  };
}

/** Quem pode receber a 10 agora, do mais forte para o menos. */
export function tenCandidates(state) {
  const L = state?.legacy;
  if (!L) return [];
  return realSquad(state).filter((p) => p.pos !== 'GK' && L.shirts[p.id] !== FATHER_SHIRT).sort((a, b) => b.ovr - a.ovr)
    .map((p) => ({ id: p.id, nick: p.nick || p.name, pos: p.pos, ovr: p.ovr, age: p.age, shirt: L.shirts[p.id] ?? 0, apps: L.players[p.id]?.a ?? 0, goals: L.players[p.id]?.g ?? 0 }));
}

/** Número da camisa de um jogador do elenco. Antes da memória (save sem state.legacy), vale a ordem do elenco. */
export function shirtNumber(state, playerId) {
  const n = state?.legacy?.shirts?.[playerId];
  if (n) return n;
  const i = state?.squad?.findIndex((p) => p.id === playerId) ?? -1;
  return i >= 0 ? i + 1 : 0;
}

function pageView(state, def, rec) {
  if (!rec) return { id: def.id, found: false, read: false, title: '', seal: def.seal, icon: 'lock' };
  const text = def.texts[rec.v % def.texts.length];
  const all = { ...vars(state), ...(rec.a ?? {}) };
  return {
    id: def.id, found: true, read: !!rec.read, title: def.title, seal: def.seal, icon: def.icon, season: rec.s, round: rec.r,
    when: rec.o ? 'Já estava no caderno quando você o abriu' : rec.id === 'carta' ? 'Veio com a escritura do terreno' : whenText(rec.s, rec.r),
    paragraphs: text.map((p) => tidy(fill(p, all))), sign: SIGN,
  };
}

/** O caderno inteiro, na ordem das páginas. As que ainda não abriram mostram só o selo. */
export function notebook(state) {
  const L = state?.legacy;
  if (!L) return { total: PAGES.length, found: 0, unread: 0, pages: [] };
  const pages = PAGES.map((def) => pageView(state, def, L.notebook.find((p) => p.id === def.id)));
  return { total: PAGES.length, found: pages.filter((p) => p.found).length, unread: pages.filter((p) => p.found && !p.read).length, pages };
}

/** A página que chegou e espera o momento dela, ou null. skip: ids que a tela já ofereceu e o jogador deixou para depois. */
export function nextPage(state, skip = []) {
  const L = state?.legacy;
  const rec = L ? nextOf(L, Array.isArray(skip) ? skip : []) : null;
  return rec ? pageView(state, pageDef(rec.id), rec) : null;
}

/** Recados de quem conheceu o pai, o mais novo primeiro. */
export function legacyNotes(state) {
  const L = state?.legacy;
  if (!L) return [];
  return L.notes.map((note) => {
    const def = NOTES[note.k], who = PEOPLE[def?.who];
    if (!who) return null;
    const name = L.people[def.who];
    return { id: note.k, who: def.who, name: who.title(name), place: who.place(name), icon: who.icon, color: who.color, season: note.s, round: note.r, when: whenText(note.s, note.r), text: noteText(state, note) };
  }).filter(Boolean);
}

/** O pai: nome, apelido, camisa, carreira e o lance pelo qual é lembrado. Mais a gente que o conheceu. */
export function fatherInfo(state) {
  const L = state?.legacy;
  if (!L) return null;
  const f = L.father;
  const [a, b] = [f.stints[0][0], f.stints[1][0]];
  const seasons = f.stints.reduce((n, x) => n + x[2], 0), games = f.stints.reduce((n, x) => n + x[3], 0), goals = f.stints.reduce((n, x) => n + x[4], 0);
  const play = fill(FATHER.plays[f.play % FATHER.plays.length], { a, b });
  return {
    name: `${f.first} ${f.last}`, nick: f.nick, role: FATHER.role, shirt: FATHER_SHIRT, seasons, games, goals,
    era: FATHER.eras[f.era % FATHER.eras.length],
    text: `${FATHER.role}, camisa ${FATHER_SHIRT}. Jogou ${seasons} temporadas ${FATHER.eras[f.era % FATHER.eras.length]}: ${thousands(games)} jogos e ${goals} gols.`,
    play, playText: `Lembrado ${play.replace(/^(os|as|o|a) /, (_, x) => ({ o: 'pelo ', a: 'pela ', os: 'pelos ', as: 'pelas ' })[x])}.`, land: FATHER.land,
    clubs: f.stints.map(([club, division, n, j, g], i) => ({ name: club, division, divisionName: DIVISIONS[division]?.name ?? '', seasons: n, games: j, goals: g, text: fill(FATHER.stints[i] ?? FATHER.stints[0], { c: club, n, j, g }) })),
    people: Object.keys(PEOPLE).map((id) => ({ id, name: PEOPLE[id].title(L.people[id]), place: PEOPLE[id].place(L.people[id]), role: PEOPLE[id].role, icon: PEOPLE[id].icon, color: PEOPLE[id].color })),
  };
}

/** Resumo para o cartão do Clube: o que a memória tem e o que pede atenção. */
export function legacyInfo(state) {
  const L = state?.legacy;
  if (!L) return null;
  const book = L.notebook, next = nextOf(L);
  const unread = book.filter((p) => !p.read).length;
  const room = trophyRoom(state);
  const done = L.seasons.length + (L.before?.seasons ?? 0);
  const last = L.games.at(-1);
  const holder = Object.keys(L.shirts).find((id) => L.shirts[id] === FATHER_SHIRT);
  const parts = [done > 0 && plural(done, 'temporada', 'temporadas'), room.titles > 0 && plural(room.titles, 'título', 'títulos'), room.promotions > 0 && plural(room.promotions, 'acesso', 'acessos'), L.idols.length > 0 && plural(L.idols.length, 'ídolo', 'ídolos')].filter(Boolean);
  return {
    father: { name: `${L.father.first} ${L.father.last}`, nick: L.father.nick },
    seasons: done, titles: room.titles, promotions: room.promotions, idols: L.idols.length,
    pages: { found: book.length, total: PAGES.length, unread },
    page: next ? { id: next.id, title: pageDef(next.id).title } : null,
    tenFree: !holder,
    game: last ? gameView(state, last) : null,
    today: roundMemory(state),
    note: legacyNotes(state)[0] ?? null,
    // Sem temporada fechada ainda, o cartão fala do último jogo que ficou; sem jogo nenhum, o convite.
    text: next ? `Página nova: ${pageDef(next.id).title}` : parts.length ? parts.join(', ') : last ? `${gameView(state, last).label}: ${scoreText(last.gf, last.ga)}, contra o ${last.o}` : 'A primeira página dessa história é sua',
  };
}

// ---------- comandos ----------
/** Guardar no caderno: a página deixa de pedir leitura. */
export function keepPage(state, pageId) {
  const L = state?.legacy;
  const rec = L?.notebook.find((p) => p.id === pageId);
  if (!rec) return fail('Essa página ainda não abriu.');
  rec.read = 1;
  delete rec.q;
  return { ok: true, left: L.notebook.filter((p) => !p.read).length };
}

/** Aposenta a camisa de um ídolo que já se despediu. Efeito: humor da torcida +3, uma vez por camisa. */
export function retireShirt(state, idolId) {
  const L = state?.legacy;
  if (!L) return fail('A memória do clube ainda não começou.');
  if (state.match) return fail('Espere o apito final para a homenagem.');
  const idol = L.idols.find((x) => x.id === idolId);
  if (!idol) return fail('Só ídolo do clube tem a camisa aposentada.');
  const why = retireCheck(L, idol);
  if (why) return fail(why);
  const holder = Object.keys(L.shirts).find((id) => L.shirts[id] === idol.no);
  L.retired.push({ no: idol.no, id: idol.id, n: idol.n, s: state.season.number });
  idol.ret = 1;
  let moved = '';
  if (holder) {
    delete L.shirts[holder];
    assignShirts(state);
    const p = findPlayer(state, holder);
    moved = ` ${p?.nick || p?.name || 'Quem vestia o número'} passa a vestir a ${L.shirts[holder]}.`;
  }
  state.club.fansMood = clamp(Math.round(state.club.fansMood + SHIRT_MOOD), 0, 100);
  addNews(state, 'club', `O ${state.club.name} aposenta a camisa ${idol.no} em homenagem a ${idol.n}.${moved}`);
  postNote(state, 'roupeiro:camisa', { jogador: idol.n, numero: idol.no });
  findPage(state, 'camisa', { jogador: idol.n, numero: idol.no });
  return { ok: true, number: idol.no, text: `A ${idol.no} de ${idol.n} não entra mais em campo.${moved}`, effects: [`Humor da torcida +${SHIRT_MOOD}`] };
}

/** Entrega a 10 do pai a um jogador de linha. Quem a vestia fica com o número de quem recebe. Efeito: moral de quem recebe sobe, de quem perde cai (TEN_MEMO). */
export function giveTen(state, playerId) {
  const L = state?.legacy;
  if (!L) return fail('A memória do clube ainda não começou.');
  if (state.match) return fail('Espere o apito final para trocar a camisa.');
  const p = findPlayer(state, playerId);
  if (!p || p.temp) return fail('Esse jogador não está no seu elenco.');
  if (p.pos === 'GK') return fail('A 10 é de jogador de linha.');
  if (L.shirts[p.id] === FATHER_SHIRT) return fail(`${p.nick || p.name} já veste a 10.`);
  const week = state.sim?.week ?? 0;
  if (L.tenWeek === week && L.done.ten) return fail('A 10 já mudou de dono nesta semana. Deixe a camisa assentar.');
  const holder = Object.keys(L.shirts).find((id) => L.shirts[id] === FATHER_SHIRT);
  const old = L.shirts[p.id];
  L.shirts[p.id] = FATHER_SHIRT;
  if (holder) { if (old) L.shirts[holder] = old; else { delete L.shirts[holder]; assignShirts(state); } }
  L.tenWeek = week;
  L.done.ten = 1;
  const nick = p.nick || p.name;
  const before = holder ? findPlayer(state, holder) : null;
  const effects = [`Moral de ${nick} sobe`];
  addMemo(p, 'Recebeu a 10 que foi do seu pai', TEN_MEMO.gain, TEN_MEMO.gainWeeks);
  if (before) { addMemo(before, `Perdeu a 10 para ${nick}`, TEN_MEMO.loss, TEN_MEMO.lossWeeks); effects.push(`Moral de ${before.nick || before.name} cai`); }
  syncTeam(state);
  addNews(state, 'squad', `${nick} recebe a 10 que foi do seu pai.${before ? ` ${before.nick || before.name} fica com a ${L.shirts[holder]}.` : ''}`);
  findPage(state, 'dez', { jogador: nick });
  return { ok: true, number: FATHER_SHIRT, text: `${nick} veste a 10 que foi do seu pai.`, effects, ...(before ? { swapped: before.nick || before.name } : {}) };
}
