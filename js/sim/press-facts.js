// O que aconteceu, em números e em texto: a única fonte das matérias. Se não está aqui, a imprensa não sabe.
import { BALANCE, DIVISIONS, MATCH, PLAYER_TEAM_ID } from './constants.js';
import { gauss, pick } from './rng.js';
import { brl, clamp, thousands } from './util.js';
import { divisionInfo, divisionText, leagueTable, nextFixture, recentForm, teamById } from './league.js';
import { findPlayer, realSquad } from './lineup.js';
import { teamNow } from './rivals.js';
import { stakesOf } from './world-core.js';
import { matchCards } from './bans.js';
import { cap, captainOf, force, grade, inWords, listText, low, memoOf, mine, plain, stream } from './press-core.js';

// Sequência atual: quantos jogos seguidos cumprem a condição, do último para trás.
const run = (form, test) => { let n = 0; while (n < form.length && test(form[form.length - 1 - n])) n += 1; return n; };

// ---------- tabela, sequência e o próximo jogo: vale a qualquer hora ----------
export function clubFacts(state) {
  const { season, club, board } = state;
  const table = leagueTable(state);
  const row = table.find((r) => r.teamId === PLAYER_TEAM_ID);
  const { teams, promote, relegate } = divisionInfo(state);
  const form = recentForm(state, PLAYER_TEAM_ID, 99);
  const next = nextFixture(state);
  const top = teamById(state, table[0].teamId);
  const share = season.round / Math.max(1, season.totalRounds);
  const left = season.totalRounds - season.round;
  const winless = run(form, (r) => r !== 'W');
  const losses = run(form, (r) => r === 'L');
  const wins = run(form, (r) => r === 'W');
  const unbeaten = run(form, (r) => r !== 'L');
  const ended = wins === 1 ? run(form.slice(0, -1), (r) => r !== 'W') : 0;        // jejum que acabou agora
  const snapped = losses === 1 ? run(form.slice(0, -1), (r) => r !== 'L') : 0;    // invencibilidade que caiu agora
  const second = table[1];
  const cut = promote ? table[promote - 1] : null;
  const f = {
    division: season.division, round: season.round, left, share, over: season.over,
    t: plain(club.name), TU: plain(club.name).toUpperCase(), clube: club.name, clubId: PLAYER_TEAM_ID,
    liga: DIVISIONS[season.division].name, na_liga: divisionText(season.division, 'em'), da_liga: divisionText(season.division, 'de'), a_liga: divisionText(season.division, 'o'),
    posN: row.pos, pos: `${row.pos}º`, ptsN: row.pts, pts: row.pts === 1 ? '1 ponto' : `${row.pts} pontos`, gp: row.gf, gc: row.ga, teams,
    lider: plain(top.name), lead: row.pos === 1,
    folga: row.pos === 1 && second ? row.pts - second.pts : 0,
    up: promote > 0 && row.pos <= promote, down: relegate > 0 && row.pos > teams - relegate,
    toUp: cut && row.pos > promote ? cut.pts - row.pts : 0,
    target: board?.objective?.target ?? 0, meta: (board?.objective?.text ?? '').toLowerCase(),
    below: board ? row.pos - board.objective.target : 0, confidence: board?.confidence ?? 60,
    wins, losses, winless, unbeaten, played: form.length,
    ended, snapped, jejumFim: inWords(ended), serieFim: inWords(snapped),
    vitorias: inWords(wins, true), derrotas: inWords(losses, true), jejum: inWords(winless), invicto: inWords(unbeaten),
    mood: club.fansMood, money: club.money, caixa: brl(Math.abs(club.money)), torcida: thousands(club.fans), ingresso: brl(club.ticketPrice),
    capitao: captainOf(state)?.nick ?? 'O capitão', organizada: state.supporters?.name ?? 'organizada', hasOrg: !!state.supporters?.name,
    pressure: state.press?.pressure ?? 30, hype: state.press?.hype ?? 40, silence: state.press?.silence ?? 0,
    faltam: left === 1 ? 'uma rodada' : `${inWords(left, true)} rodadas`, rodada: `${season.round}ª rodada`,
    Faltam: left === 1 ? 'Falta uma rodada' : `Faltam ${inWords(left, true)} rodadas`, draws: form.filter((r) => r === 'D').length,
    a_ligaPrep: divisionText(season.division, 'a'), rodadasJogadas: form.length === 1 ? 'uma rodada jogada' : `${inWords(form.length, true)} rodadas jogadas`,
    next: !!next, squad: realSquad(state).length,
  };
  if (next) {
    const rival = next.opponent;
    const stakes = stakesOf(state, next.homeId, next.awayId, next.round);
    Object.assign(f, {
      nextId: rival.id, x: plain(rival.name), nextHome: next.isHome, nextRound: next.round,
      proxInf: next.isHome ? `receber o ${plain(rival.name)}` : `visitar o ${plain(rival.name)}`,
      prox: next.isHome ? `recebe o ${plain(rival.name)}` : `visita o ${plain(rival.name)}`,
      nextDerby: stakes.derby, nextDecisive: stakes.decisive, tecnico: rival.coach?.name ?? 'O técnico adversário',
      nextGap: force(mine(state)) - force(teamNow(rival)) + (next.isHome ? 1.2 : -1.2),
    });
  }
  return f;
}

// ---------- gols ----------
const HOW = {
  header: ['de cabeça', 'com uma testada', 'pelo alto'], 'long-shot': ['de fora da área', 'com um chute de longe', 'de longe'], 'free-kick': ['de falta', 'em cobrança de falta'],
  penalty: ['de pênalti', 'na cobrança de pênalti'], rebound: ['no rebote', 'aproveitando a sobra'], counter: ['no contra-ataque', 'em contragolpe'],
  'cross-volley': ['de primeira', 'completando cruzamento'], 'round-keeper': ['depois de driblar o goleiro', 'com o gol vazio'],
};

function readGoals(state) {
  const { match } = state;
  const side = match.isHome ? 'home' : 'away';
  const goals = [];
  let [us, them] = [0, 0];
  for (const e of match.events) {
    if (e.type !== 'goal') continue;
    const ours = e.side === side;
    const before = us - them;
    if (ours) us += 1; else them += 1;
    goals.push({ minute: e.minute, ours, name: e.playerName || (ours ? 'O atacante' : 'O adversário'), playerId: ours ? e.playerId : null, kind: e.kind ?? null, before, after: us - them });
  }
  return goals;
}

// Autores de um lado, na ordem do primeiro gol: "Pagode (2) e Coruja".
function authors(goals) {
  const count = new Map();
  for (const g of goals) count.set(g.name, (count.get(g.name) ?? 0) + 1);
  return [...count].map(([name, n]) => ({ name, n }));
}
const authorText = (list) => listText(list.map(({ name, n }) => (n > 1 ? `${name} (${n})` : name)));

const VERB = {
  only: ['fez o único gol do jogo', 'marcou o gol da partida', 'fez o gol que valeu o jogo'],
  open: ['abriu o placar', 'fez o primeiro', 'inaugurou o placar'], tie: ['empatou', 'deixou tudo igual', 'buscou o empate'], turn: ['virou o jogo', 'decretou a virada', 'virou'],
  untie: ['desempatou', 'pôs o time na frente de novo'], more: ['ampliou', 'aumentou a conta', 'fez mais um'], less: ['descontou', 'diminuiu'], close: ['fechou a conta', 'deu números finais ao jogo', 'fechou o placar'],
};

/* O filme do jogo em uma a três frases, na ordem em que os gols saíram. Placar largo vira resumo. */
export function goalsText(f, rng) {
  const { goals } = f;
  if (!goals.length) return '';
  const min = (g) => (g.minute >= 90 ? 'no último minuto' : g.minute === 1 ? 'no primeiro minuto' : `aos ${g.minute} minutos`);
  const used = new Set();
  const tell = (g, i, list) => {
    const [b, a] = g.ours ? [g.before, g.after] : [-g.before, -g.after];      // vantagem do time que marcou, antes e depois
    const hadLead = goals.slice(0, i).some((x) => (g.ours ? x.after > 0 : x.after < 0));
    const wasBehind = goals.slice(0, i).some((x) => (g.ours ? x.after < 0 : x.after > 0));
    const last = i === goals.length - 1;
    const key = goals.length === 1 ? 'only' : i === 0 ? 'open' : a === 0 ? 'tie' : a < 0 ? 'less' : a === 1 ? (hadLead || !wasBehind ? 'untie' : 'turn') : last ? 'close' : 'more';
    const options = VERB[key].filter((v) => !used.has(v));
    const verb = pick(rng, options.length ? options : VERB[key]);
    used.add(verb);
    const changed = i === 0 || list[i - 1].ours !== g.ours;
    const team = changed ? ` para o ${g.ours ? f.t : f.r}` : '';
    const again = i > 0 && list[i - 1].name === g.name && list[i - 1].ours === g.ours;
    const how = HOW[g.kind] ? `, ${pick(rng, HOW[g.kind])}` : '';
    // "pôs o time na frente" já diz de que time se fala.
    const own = /o time/.test(verb);
    return `${again ? 'O mesmo ' : ''}${g.name} ${own ? verb.replace('o time', `o ${g.ours ? f.t : f.r}`) : verb + team} ${min(g)}${how}`;
  };
  if (goals.length <= 4) {
    const parts = goals.map(tell);
    if (parts.length <= 2) return `${parts.join('. ')}.`;
    return parts.length === 3 ? `${parts[0]}. ${parts[1]}. ${parts[2]}.` : `${parts[0]}. ${parts[1]}, e ${parts[2]}. ${parts[3]}.`;
  }
  const first = tell(goals[0], 0, goals);
  const ours = f.gf ? `${f.gf > 1 ? 'Os gols' : 'O gol'} do ${f.t}: ${f.autores}.` : '';
  const theirs = f.ga ? `${ours ? `Pelo ${f.r}` : `${f.ga > 1 ? 'Os gols' : 'O gol'} do ${f.r}`}: ${f.autoresR}.` : '';
  return [`${first}, ${pick(rng, ['e dali em diante não faltou bola na rede', 'e foi só o começo', 'e a porteira abriu', 'e o placar não parou mais'])}.`, ours, theirs].filter(Boolean).join(' ');
}

// ---------- a partida que acabou ----------
/* Precisa de state.match ainda de pé e do placar já gravado na tabela. before: colocação antes do jogo. */
export function matchFacts(state, { positionBefore = null } = {}) {
  const { match } = state;
  const f = clubFacts(state);
  const me = match.isHome ? 0 : 1;
  const rival = teamById(state, match.isHome ? match.awayId : match.homeId);
  const [gf, ga] = [match.score[me], match.score[1 - me]];
  const goals = readGoals(state);
  const stats = match.stats;
  const side = match.isHome ? 'home' : 'away';
  // Vermelho da confusão depois do apito não mudou o jogo: conta à parte.
  const reds = matchCards(state).filter((c) => c.color === 'red' && !c.final);
  const stakes = match.stakes ?? { derby: mine(state).rivalId === rival.id, decisive: null };
  const incidents = match.incidents ?? [];
  const errors = incidents.filter((i) => i.error);
  const crowd = incidents.filter((i) => i.kind.startsWith('crowd:') && i.side === side && !i.allowed).map((i) => i.kind.slice(6));
  const clash = incidents.find((i) => i.kind.startsWith('fight:') && i.kind !== 'fight:final');
  const storm = incidents.find((i) => i.kind === 'fight:final');
  const bully = clash?.cards.find((c) => c.color === 'red' && c.side === side);
  const ours = goals.filter((g) => g.ours);
  const theirs = goals.filter((g) => !g.ours);
  const diff = gf - ga;
  // O gol que decidiu: o que pôs o vencedor na frente pela última vez.
  let winner = null;
  goals.forEach((g) => { const lead = diff > 0 ? g.after : -g.after; const was = diff > 0 ? g.before : -g.before; if (diff && lead === 1 && was === 0) winner = g; });
  const lastTie = diff === 0 && goals.length ? goals.at(-1) : null;
  const trailed = Math.max(0, ...goals.map((g) => -g.after));
  const ledBy = Math.max(0, ...goals.map((g) => g.after));
  const gap = force(mine(state)) - force(teamNow(rival)) + (match.isHome ? 1.2 : -1.2);
  const xp = clamp(1.5 + gap * 0.1, 0.45, 2.5);
  const pts = diff > 0 ? 3 : diff === 0 ? 1 : 0;
  const scorers = authors(ours);
  const many = scorers.reduce((a, b) => (b.n > a.n ? b : a), { name: '', n: 0 });
  const missed = match.events.find((e) => e.side === side && e.type !== 'goal' && String(e.kind).startsWith('penalty') && e.playerId);
  const against = errors.filter((e) => e.favors && e.favors !== side);
  const inFavor = errors.filter((e) => e.favors === side);
  const fill = match.capacity ? match.attendance / match.capacity : 0;
  const slot = (id) => match.sim.place?.[id];
  const keeper = match.sim.slots.find((s) => s.pos === 'GK');
  const goalkeeper = keeper?.id ? findPlayer(state, keeper.id) : null;
  Object.assign(f, {
    season: state.season.number, matchRound: match.round, home: match.isHome, rivalId: rival.id, r: plain(rival.name), RU: plain(rival.name).toUpperCase(),
    gf, ga, diff, result: diff > 0 ? 'W' : diff < 0 ? 'L' : 'D', s: `${Math.max(gf, ga)} a ${Math.min(gf, ga)}`,
    goals, autores: authorText(scorers), autoresR: authorText(authors(theirs)),
    g1: goals[0]?.name ?? '', autor: winner?.name ?? '', autorMin: winner ? (winner.minute >= 90 ? 'no último minuto' : `aos ${winner.minute}`) : '', winMinute: winner?.minute ?? 0, winOurs: winner?.ours ?? false,
    tieMinute: lastTie?.minute ?? 0, tieOurs: lastTie?.ours ?? false, tieName: lastTie?.name ?? '',
    trailed, ledBy, back: diff > 0 && trailed > 0, blown: diff < 0 && ledBy > 0, saved: diff === 0 && lastTie?.ours === true, lost: diff === 0 && lastTie?.ours === false,
    late: (diff !== 0 && winner?.minute >= 83) || (diff === 0 && lastTie?.minute >= 83),
    hat: many.n >= 3 ? many.name : '', brace: many.n === 2 ? many.name : '', hatN: many.n,
    shots: stats.shots[me], shotsR: stats.shots[1 - me], onTarget: stats.onTarget[me], onTargetR: stats.onTarget[1 - me], posse: `${stats.possession[me]}%`, posseN: stats.possession[me],
    saves: Math.max(0, stats.onTarget[1 - me] - ga), goleiro: goalkeeper?.nick ?? 'o goleiro',
    reds: reds.filter((e) => e.side === side).map((e) => e.name), redsR: reds.filter((e) => e.side !== side).length,
    fight: !!clash, brigao: bully?.playerName ?? '', brigaoId: bully?.playerId ?? null, brigaoR: clash?.duo.find((d) => d.side !== side)?.playerName ?? '',
    storm: !!storm, stormBig: !!storm && storm.count >= 8, stormAll: storm?.size === 'all', stormN: storm ? inWords(storm.count) : '', stormMine: storm ? storm.cards.filter((c) => c.side === side).length : 0,
    expulso: reds.find((e) => e.side === side)?.name ?? '', perdeu: missed?.playerName ?? '', perdeuId: missed?.playerId ?? null,
    machucado: match.sim.injured.map((id) => findPlayer(state, id)?.nick).filter(Boolean)[0] ?? '',
    publico: thousands(match.attendance), attendance: match.attendance, fill, full: match.isHome && fill >= 0.96, empty: match.isHome && fill < 0.35 && !match.atmosphere?.closedDoors,
    closed: match.isHome && !!match.atmosphere?.closedDoors, derby: !!stakes.derby, decisive: stakes.decisive ?? null,
    juiz: match.referee?.name ?? 'o árbitro', hasRef: !!match.referee, errAgainst: against.length, errFor: inFavor.length,
    swing: errors.filter((e) => e.scored).reduce((n, e) => n + (e.favors === side ? 1 : -1), 0),
    lance: (against.find((e) => e.scored) ?? against[0])?.short ?? '', lanceFavor: (inFavor.find((e) => e.scored) ?? inFavor[0])?.short ?? '',
    crowd, mosaic: crowd.includes('mosaic'), brawl: crowd.includes('brawl') || crowd.includes('invasion'), flares: crowd.includes('flares'), protest: crowd.includes('protest'), objects: crowd.includes('objects'),
    gap, fav: gap > 2.2, dog: gap < -2.2, surprise: Math.round((pts - xp) * 100) / 100 + 0,
    before: positionBefore ?? memoOf(state).lastPos ?? f.posN, climbed: false, fell: false,
    subs: 5 - match.subsLeft, kid: '', novo: '',
  });
  f.climbed = f.posN < f.before;
  f.fell = f.posN > f.before;
  // Garoto da base e reforço que jogaram pela primeira vez.
  const onField = Object.keys(match.sim.enter ?? {}).map((id) => findPlayer(state, id)).filter((p) => p && !p.temp);
  f.kid = onField.find((p) => p.youth && p.apps === 1 && p.age <= 20)?.nick ?? '';
  const known = memoOf(state).seen?.ids ?? {};
  f.novo = onField.find((p) => p.apps === 1 && !p.youth && !known[p.id] && slot(p.id) !== undefined)?.nick ?? '';
  return f;
}

// ---------- notas ----------
// O que a nota precisa saber do jogo, no minuto em que ele está.
export function scoreFacts(state) {
  const { match } = state;
  const me = match.isHome ? 0 : 1;
  const [gf, ga] = [match.score[me], match.score[1 - me]];
  return { gf, ga, diff: gf - ga, goals: readGoals(state), saves: Math.max(0, match.stats.onTarget[1 - me] - ga), rivalId: match.isHome ? match.awayId : match.homeId };
}

/* Nota de 0 a 10, em meios pontos, para quem jogou pelo menos 15 minutos. slant: boa vontade de quem assina, em décimos.
   Com a bola rolando é parcial: o que só se prova no fim (jogo sem levar gol, olho de quem avalia) entra aos poucos e chega inteiro no apito. */
export function gradePlayers(state, f, slant = 0) {
  const { match } = state;
  const side = match.isHome ? 'home' : 'away';
  const { enter, leave, reds, yellows, injured } = match.sim;
  const now = match.sim.possession;
  const played = Math.min(1, now / MATCH.possessions);
  const eye = (id) => gauss(stream(state, `nota:${state.season.number}:${match.round}:${id}`), 0, 0.55);      // um sorteio por jogador: a nota não pula a cada consulta
  const them = force(teamNow(teamById(state, f.rivalId)));
  const rows = [];
  for (const id of Object.keys(enter ?? {})) {
    const p = findPlayer(state, id);
    if (!p || p.temp) continue;
    const minutes = Math.round((Math.max(0, (leave[id] ?? now) - enter[id]) / MATCH.possessions) * 90);
    if (minutes < 15) continue;
    const scored = f.goals.filter((g) => g.playerId === id).length;
    const chances = match.events.filter((e) => e.playerId === id && e.side === side && (e.type === 'miss' || e.type === 'save') && !e.incident).length;
    const penalty = match.events.some((e) => e.playerId === id && e.side === side && e.type !== 'goal' && String(e.kind).startsWith('penalty'));
    const out = reds.find((r) => r.id === id);
    const red = !!out && !out.final;
    const storm = !!out?.final;      // expulso depois do apito: não deixou o time na mão, mas a nota sente
    const share = minutes / 90;
    let g = 6 + clamp(f.diff, -3, 3) * 0.24 * share + clamp((p.ovr - them) * 0.05, -0.6, 0.6) + eye(id) * played;
    g += scored ? 1.25 + 0.75 * (scored - 1) : 0;
    if (p.pos === 'GK') g += f.saves * 0.24 - Math.max(0, f.ga - 1) * 0.45 + (f.ga === 0 ? 0.7 * played : 0);
    else if (p.pos === 'DEF') g += (f.ga === 0 ? 0.55 * played : -0.3 * (f.ga - 1)) * share;
    else if (p.pos === 'ATT' && !scored) g -= (0.25 + (f.gf === 0 ? 0.35 : 0)) * played;
    if (!scored) g -= Math.min(0.5, chances * 0.15);
    if (penalty) g -= 1.4;
    if (storm) g -= 0.8;
    if (red) g -= 2.3; else if (yellows.includes(id)) g -= 0.3;
    if (p.energy < 35) g -= 0.3;
    if (minutes < 40 && !scored && !red) g = 6 + (g - 6) * 0.6;
    const value = clamp(Math.round((g + slant) * 2) / 2, 2, 10);
    rows.push({ playerId: id, name: p.nick, pos: p.pos, grade: value, raw: g, minutes, scored, chances, penalty, red, storm, yellow: yellows.includes(id), hurt: injured.includes(id), kid: p.youth && p.age <= 20, sub: enter[id] > 0, end: leave[id] === undefined });
  }
  return rows.sort((a, b) => b.grade - a.grade || b.raw - a.raw);
}

/* Junta o jogo e as notas e escreve as formas que os textos usam: caixa-alta, por extenso, singular e plural. */
export function dressFacts(f, rows) {
  const star = rows[0] ?? null;
  const flop = rows.length > 1 ? rows.at(-1) : null;
  const upper = (text) => String(text ?? '').toUpperCase();
  const mean = rows.length ? Math.round((rows.reduce((n, r) => n + r.grade, 0) / rows.length) * 10) / 10 : 6;
  return Object.assign(f, {
    star: star?.name ?? 'o time', starId: star?.playerId ?? null, starGrade: star?.grade ?? 0, starG: grade(star?.grade ?? 0), starScored: !!star?.scored, STAR: upper(star?.name),
    flop: flop?.name ?? 'o time', flopId: flop?.playerId ?? null, flopGrade: flop?.grade ?? 10, flopG: grade(flop?.grade ?? 0), FLOP: upper(flop?.name), mean: grade(mean),
    expulsoId: rows.find((r) => r.red)?.playerId ?? null, kidId: rows.find((r) => r.name === f.kid && f.kid)?.playerId ?? null,
    AUTOR: upper(f.autor), TIE: upper(f.tieName), JUIZ: upper(f.juiz), autorMinU: upper(f.autorMin), posU: f.pos, sU: upper(f.s), DERROTAS: upper(f.derrotas),
    cVitorias: cap(f.vitorias), cDerrotas: cap(f.derrotas), savesW: inWords(f.saves, true), cGols: f.gf > 1 ? 'Gols' : 'Gol', marcou: f.autores.includes(' e ') ? 'marcaram' : 'marcou',
    autoresN: new Set(f.goals.filter((g) => g.ours).map((g) => g.name)).size, lanceMin: low(f.lance), lanceForMin: low(f.lanceFavor),
    onde: f.closed ? 'de portões fechados' : f.home ? 'em casa' : 'fora de casa',
  });
}
