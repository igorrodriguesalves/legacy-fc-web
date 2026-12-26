// Memória do clube e caderno do pai (docs/LEGADO.md): js/sim/history.js e os ganchos em setup, match, week, season e market.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sim from '../js/sim/index.js';
import { closeHistory, gameStory, goalsOf, idolPoints, initHistory } from '../js/sim/history.js';
import {
  EXIT, FATHER, FATHER_NICKS, FATHER_SHIRT, GAME_KINDS, GAME_LINES, GAME_RANK, IDOL, LETTER, LIMITS, NOTE_ORDER, NOTES, PAGE_RANK, PAGES, PEOPLE, RECORDS, SHIRT_MOOD,
} from '../js/sim/history-data.js';
import { BR, CLUBS, COACH_FIRST, STARTING_SQUAD } from '../js/sim/names.js';
import { clone, start, checkState } from './helpers.mjs';
import { MANAGERS } from './managers.mjs';

const QUERIES = ['legacyInfo', 'fatherInfo', 'clubTimeline', 'trophyRoom', 'clubRecords', 'memorableGames', 'seasonAlbum', 'clubIdols', 'tenCandidates', 'notebook', 'nextPage', 'legacyNotes'];
const BROKEN = /undefined|NaN|Infinity|\[object|[{}]|\bnull\b|\s{2}|\s[,.;:]/;
const DASH = /[\u2012-\u2015]/;      // travessão e meia-risca não entram em texto do jogo

/** Todo texto que as consultas devolvem. */
function texts(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) texts(v, out);
  return out;
}

/** O que precisa ser verdade na memória em qualquer momento do jogo. */
function sound(s) {
  const L = s.legacy;
  assert.deepEqual(clone(L), L, 'state.legacy precisa ser JSON puro');
  (function walk(v, path) {
    assert.notEqual(v, null, `null em legacy${path}`);
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `legacy${path} = ${v}`);
    else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  })(L, '');
  // camisas: todo mundo do elenco tem a sua, ninguém repete, aposentada não volta
  const numbers = s.squad.map((p) => L.shirts[p.id]);
  assert.ok(numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 99), `camisa sem número: ${numbers}`);
  assert.equal(new Set(numbers).size, numbers.length, `número repetido: ${numbers}`);
  assert.deepEqual(Object.keys(L.shirts).sort(), s.squad.map((p) => p.id).sort(), 'camisa de quem já saiu');
  for (const x of L.retired) assert.ok(!numbers.includes(x.no), `a ${x.no} está aposentada e alguém veste`);
  for (const p of s.squad) assert.equal(sim.shirtNumber(s, p.id), L.shirts[p.id]);
  // fichas: quem está no elenco está na memória como presente, e só eles
  const real = s.squad.filter((p) => !p.temp).map((p) => p.id).sort();
  assert.deepEqual(Object.keys(L.players).filter((id) => L.players[id].h).sort(), real);
  for (const e of Object.values(L.players)) assert.ok(e.a >= e.s[0] && e.g >= e.s[1] && e.a >= 0 && e.c >= 0 && e.w.length === 5 && e.s.length === 4);
  assert.ok(Object.values(L.players).filter((e) => !e.h).length <= LIMITS.hall + LIMITS.idols);
  // listas com teto
  assert.ok(L.seasons.length <= LIMITS.seasons && L.idols.length <= LIMITS.idols && L.notes.length <= LIMITS.notes && L.retired.length <= LIMITS.retired);
  for (const kind of GAME_RANK) assert.ok(L.games.filter((g) => g.k === kind).length <= LIMITS.games[kind], `jogos demais do tipo ${kind}`);
  for (const g of L.games) assert.ok(GAME_KINDS[g.k] && g.o && g.gf >= 0 && g.ga >= 0 && g.r >= 1 && g.s >= 1);
  assert.deepEqual(L.seasons.map((r) => r.n), [...L.seasons.map((r) => r.n)].sort((a, b) => a - b), 'temporadas fora de ordem');
  assert.equal(new Set(L.seasons.map((r) => r.n)).size, L.seasons.length, 'temporada repetida');
  assert.equal(new Set(L.notebook.map((p) => p.id)).size, L.notebook.length, 'página repetida');
  for (const p of L.notebook) assert.ok(PAGES.some((d) => d.id === p.id) && p.v >= 0);
  assert.equal(new Set(L.idols.map((x) => x.id)).size, L.idols.length);
  for (const x of L.idols) assert.ok(L.players[x.id], 'ídolo sem ficha');
  // consultas: não mexem em nada e não devolvem texto quebrado
  const before = JSON.stringify(s);
  for (const name of QUERIES) for (const t of texts(sim[name](s))) { assert.doesNotMatch(t, BROKEN, `${name}: ${t}`); assert.doesNotMatch(t, DASH, t); }
  assert.equal(JSON.stringify(s), before, 'uma consulta alterou o estado');
}

/** Joga com um gerente do lote. each(s, report) depois de cada rodada; turn(s, lines) depois de cada virada. */
function play(s, profile, seasons, { each, turn } = {}) {
  const boss = MANAGERS[profile];
  for (let n = 0; n < seasons; n++) {
    while (!s.season.over) { const r = boss.week(s); assert.equal(r.ok, true, r.reason); each?.(s, r.report); }
    boss.turn?.(s);
    const r = sim.startNextSeason(s);
    assert.equal(r.ok, true, r.reason);
    turn?.(s, r.lines);
  }
  return s;
}
const round = (s) => { if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0); sim.autoLineup(s); const r = sim.quickSim(s); assert.equal(r.ok, true, r.reason); return r.report; };
/** Sobe o clube de divisão sem jogar a temporada (como tests/campaign.mjs faz no laboratório). */
function jump(s, summary) { if (!s.finance.history.length) round(s); s.season.over = true; s.season.round = s.season.totalRounds; s.season.summary = { position: 1, champion: false, promoted: false, relegated: false, prize: 1, lines: [], ...summary }; assert.equal(sim.startNextSeason(s).ok, true); }
const found = (s, id) => s.legacy.notebook.some((p) => p.id === id);

test('fundação: o jogo nasce com a memória vazia, o pai e o caderno, e migrate não mexe em nada', () => {
  const s = start('fundacao');
  const L = s.legacy;
  assert.ok(L && L.v === 1);
  sound(s);
  checkState(s);
  assert.deepEqual([L.seasons, L.games, L.idols, L.retired, L.notes, L.records], [[], [], [], [], [], {}]);
  assert.equal(L.before, undefined, 'jogo novo não tem "antes do caderno"');
  // A carta já está no caderno, sem pedir momento; as outras páginas estão fechadas e mostram só o selo.
  const book = sim.notebook(s);
  assert.deepEqual([book.total, book.found, book.unread], [PAGES.length, 1, 1]);
  assert.equal(sim.nextPage(s), null);
  assert.ok(book.pages[0].found && book.pages[0].paragraphs.slice(0, 3).join('|') === LETTER.join('|'));
  for (const p of book.pages.slice(1)) assert.ok(!p.found && p.seal && p.title === '' && p.paragraphs === undefined);
  // A 10 do pai fica guardada até alguém merecer.
  assert.ok(!Object.values(L.shirts).includes(FATHER_SHIRT));
  assert.equal(sim.clubIdols(s).ten, null);
  assert.equal(sim.legacyInfo(s).tenFree, true);
  // O 1 é do goleiro titular e o 9 do melhor atacante.
  const best = (pos) => s.squad.filter((p) => p.pos === pos).sort((a, b) => b.ovr - a.ovr)[0];
  assert.equal(L.shirts[best('GK').id], 1);
  assert.equal(L.shirts[best('ATT').id], 9);
  const fresh = JSON.stringify(s);
  assert.equal(JSON.stringify(sim.migrate(s)), fresh, 'migrate não pode mudar jogo novo');
  assert.equal(JSON.stringify(initHistory(clone(s))), fresh, 'initHistory é idempotente');
  assert.equal(JSON.stringify(start('fundacao')), fresh, 'mesma semente, mesmo pai e mesmo caderno');
  assert.equal(sim.legacyInfo(s).text, 'A primeira página dessa história é sua');
});

test('o pai: nome de boleiro, tudo inventado, coerente com names.js e diferente a cada save', () => {
  const seen = { nick: new Set(), name: new Set(), bar: new Set(), play: new Set() };
  const squadNicks = new Set([...BR.nick, ...STARTING_SQUAD.map((p) => p.nick)]);
  const clean = /^[A-ZÁÉÍÓÚÂÊÔÃÕÀÇ][a-záéíóúâêôãõàç]+(?:[ -][A-ZÁÉÍÓÚÂÊÔÃÕÀÇa-záéíóúâêôãõàç]+)*$/;
  for (const list of [FATHER_NICKS, ...Object.values(PEOPLE).map((p) => p.names)]) {
    assert.equal(new Set(list).size, list.length);
    for (const n of list) { assert.match(n, clean, n); assert.ok(n.length <= 12 && !squadNicks.has(n), `${n} já é apelido de jogador`); }
  }
  for (let i = 0; i < 60; i++) {
    const s = start(`pai${i}`), f = sim.fatherInfo(s), raw = s.legacy.father;
    // Prenome e sobrenome saem das listas de names.js, que o teste de nomes já confere contra gente de verdade.
    assert.ok(COACH_FIRST.includes(raw.first) && BR.last.includes(raw.last) && FATHER_NICKS.includes(raw.nick));
    assert.ok(!STARTING_SQUAD.some((p) => p.name === f.name || p.name.endsWith(` ${raw.last}`)), `${f.name}: xará ou parente do elenco`);
    assert.equal(f.shirt, 10);
    assert.equal(f.role, FATHER.role);
    // Começa e encerra no mesmo clube do Estadual, passa pela Série C e chega à Série B: é o que as páginas contam.
    assert.deepEqual(f.clubs.map((c) => c.division), [1, 3, 4, 1]);
    assert.equal(f.clubs[0].name, f.clubs[3].name);
    f.clubs.forEach((c, k) => assert.ok(CLUBS[c.division].some((x) => x.name === c.name) && c.seasons >= 2 && c.games >= c.seasons * 20 && c.goals > 0 && c.goals < c.games, `${k}`));
    assert.ok(f.seasons >= 13 && f.seasons <= 18 && f.games === f.clubs.reduce((n, c) => n + c.games, 0));
    assert.equal(f.people.length, 3);
    for (const p of f.people) assert.ok(p.name && p.role && p.place);
    for (const t of texts(f)) assert.doesNotMatch(t, BROKEN, t);
    seen.nick.add(f.nick); seen.name.add(f.name); seen.bar.add(f.people[0].name); seen.play.add(raw.play);
  }
  assert.ok(seen.nick.size >= 10 && seen.name.size >= 55 && seen.bar.size >= 6 && seen.play.size === FATHER.plays.length, JSON.stringify([seen.nick.size, seen.name.size, seen.bar.size]));
});

test('textos do caderno: voz do glossário, de 4 a 7 frases, marcadores resolvidos e a carta igual à da fundação', () => {
  assert.ok(PAGES.length >= 14 && PAGES.length <= 20);
  assert.deepEqual([...PAGE_RANK].sort(), PAGES.map((p) => p.id).sort());
  const s = start('texto');
  const all = { clube: 'x', pai: 'x', quedaClube: 'x', bar: 'x', pensao: 'x', roupeiro: 'x', jogador: 'x', numero: '9' };
  const sentences = (t) => t.replace(/P\.S\./g, 'PS').replace(/"[^"]*"/g, (q) => q.replace(/[.!?]/g, '')).split(/[.!?]+(?:\s|$)/).filter((x) => x.trim()).length;
  // \b do JavaScript não conhece letra acentuada ("tática" tem "tá" dentro): a palavra inteira se confere com vizinhança de letras.
  const word = (list) => new RegExp(`(?<![A-Za-zÀ-ÿ])(${list})(?![A-Za-zÀ-ÿ])`, 'i');
  const lusitano = word('equipa|golo|guarda-redes|relvado|balneário|adeptos|camisola|bancada|jornada|ecrã|desporto|plantel|tu|vós');
  const slang = word('pra|pro|tá|né|tô|cê');
  for (const page of PAGES) {
    assert.ok(page.title && page.seal && page.icon && page.tip, page.id);
    assert.ok(page.texts.length >= 2 && page.texts.length <= 3, `${page.id}: dois ou três textos por marco`);
    for (const text of page.texts) {
      const whole = text.join(' ');
      const n = sentences(whole);
      assert.ok(page.id === 'carta' ? n >= 8 && n <= 11 : n >= 4 && n <= 7, `${page.id}: ${n} frases`);
      assert.doesNotMatch(whole, DASH, page.id);
      assert.doesNotMatch(whole, lusitano, page.id);
      assert.doesNotMatch(whole, /[“”‘’]|\.\.\./, `${page.id}: aspas retas e sem reticências`);
      assert.doesNotMatch(whole.replace(/"[^"]*"/g, ''), slang, `${page.id}: gíria só dentro de fala`);
      assert.ok((whole.match(/!/g) ?? []).length === 0, `${page.id}: página não grita`);
      for (const m of whole.match(/\{(\w+)\}/g) ?? []) assert.ok(m.slice(1, -1) in all, `${page.id}: marcador ${m} sem valor`);
      assert.ok(whole.length <= 760, `${page.id}: ${whole.length} caracteres`);
    }
  }
  // A carta da escritura é a mesma que o jogador lê ao fundar o clube.
  const onboarding = readFileSync(new URL('../js/ui/onboarding.js', import.meta.url), 'utf8');
  for (const paragraph of LETTER) assert.ok(onboarding.includes(`'${paragraph}'`), `js/ui/onboarding.js mudou a carta: atualize LETTER em js/sim/history-data.js\n${paragraph}`);
  // Recados e frases de jogo: todo marcador tem valor.
  assert.deepEqual([...NOTE_ORDER].sort(), Object.keys(NOTES).filter((k) => k !== 'roupeiro:camisa').sort());
  for (const [key, note] of Object.entries(NOTES)) {
    assert.ok(PEOPLE[note.who] && note.text.startsWith('{Quem}'), key);
    assert.doesNotMatch(note.text, DASH);
    for (const m of note.text.match(/\{(\w+)\}/g) ?? []) assert.ok(['Quem', 'x', ...Object.keys(all)].includes(m.slice(1, -1)), `${key}: ${m}`);
    assert.ok(note.text.length <= 190, `${key}: ${note.text.length} caracteres`);
  }
  for (const [kind, set] of Object.entries(GAME_LINES)) {
    assert.ok(GAME_KINDS[kind] && set.by.length && set.no.length);
    for (const line of [...set.by, ...set.no]) { assert.doesNotMatch(line, DASH); assert.ok(line.length <= 110 && (line.match(/!/g) ?? []).length === 0, line); }
    for (const line of set.no) assert.doesNotMatch(line, /\{by\}|\{m\}/, `${kind}: frase sem nome não cita quem decidiu`);
  }
  // Glossário, seções 3 e 11: termos que o jogo não usa. Vale para tudo o que a memória escreve, não só para as páginas.
  const avoid = word('equipe|esquadra|agremiação|suplente|aquisição|oponente|promoção|despromoção|descenso|dérbi|mata-mata|ranking|staff|feedback|performance|performar|efetuar|otimizar|alavancar|impactar|engajamento|sponsor|payroll|manager|mister|cartolas|época|fã|fãs|prestígio|hype|oferta|bilhete|anuidade|verba|cofres|scout|referee');
  // "Ano" não é unidade do jogo (é temporada). A carta repete a da fundação; tempo de vida do pai ("dez anos") pode.
  const year = /(?<![A-Za-zÀ-ÿ])(no|do|primeiro|todo|cada|por) ano(?![A-Za-zÀ-ÿ])|(?<![A-Za-zÀ-ÿ])ano (seguinte|que vem|passado)/i;
  const everything = [
    ...PAGES.flatMap((p) => [p.title, p.seal, ...p.texts.flat()]), ...Object.values(NOTES).map((n) => n.text), ...Object.values(GAME_LINES).flatMap((x) => [...x.by, ...x.no]),
    ...Object.values(GAME_KINDS).map((k) => k.label), ...Object.values(RECORDS).map((r) => r.label), ...Object.values(EXIT), ...FATHER.eras, ...FATHER.plays, ...FATHER.stints, FATHER.land, FATHER.role,
    ...Object.values(PEOPLE).flatMap((p) => [p.role, p.intro('Fulano'), p.plain('Fulano'), p.title('Fulano'), p.place('Fulano')]),
  ];
  assert.ok(everything.length > 150 && everything.every((t) => typeof t === 'string' && t.length > 1));
  for (const t of everything) {
    assert.doesNotMatch(t, avoid, t);
    assert.doesNotMatch(t, lusitano, t);
    assert.doesNotMatch(t, DASH, t);
    assert.doesNotMatch(t, /[“”‘’]|\s{2}|\s[,.;:!?]/, t);
    assert.doesNotMatch(t.replace(/"[^"]*"/g, ''), slang, t);
    if (!LETTER.includes(t)) assert.doesNotMatch(t, year, t);
  }
  sound(s);
});

test('consultas não alteram o estado nem gastam o sorteio da simulação; os comandos recusam o que não pode', () => {
  const s = play(start('consulta'), 'básico', 1);
  for (let i = 0; i < 3; i++) round(s);
  const before = JSON.stringify(s);
  for (let k = 0; k < 3; k++) for (const name of QUERIES) sim[name](s);
  sim.memorableGames(s, { season: 1 });
  sim.shirtNumber(s, s.squad[0].id);
  assert.equal(JSON.stringify(s), before);
  // Sem memória (estado montado à mão, save que ainda não migrou), nada quebra.
  const bare = clone(s);
  delete bare.legacy;
  for (const name of QUERIES) assert.doesNotThrow(() => sim[name](bare), name);
  assert.equal(sim.legacyInfo(bare), null);
  assert.equal(sim.shirtNumber(bare, bare.squad[3].id), 4, 'sem memória vale a ordem do elenco');
  for (const r of [sim.keepPage(bare, 'carta'), sim.retireShirt(bare, 'p1'), sim.giveTen(bare, 'p1'), sim.keepPage(s, 'queda'), sim.keepPage(s, 'nada'), sim.retireShirt(s, s.squad[0].id), sim.giveTen(s, 'zzz')]) {
    assert.equal(r.ok, false);
    assert.ok(r.reason.length > 10 && !BROKEN.test(r.reason), r.reason);
  }
  sound(s);
});

test('a memória não muda o jogo: a mesma campanha, com e sem state.legacy, chega ao mesmo estado', () => {
  const run = (keep) => {
    const s = start('gemeos');
    if (!keep) delete s.legacy;
    play(s, 'dedicado', 1);
    for (let i = 0; i < 4; i++) assert.equal(MANAGERS.dedicado.week(s).ok, true);
    return s;
  };
  const [a, b] = [run(true), run(false)];
  assert.ok(a.legacy.seasons.length === 1 && b.legacy === undefined);
  // Só mudam a própria memória e as notícias que ela escreve.
  const strip = (s) => { const c = clone(s); delete c.legacy; delete c.news; return c; };
  assert.deepEqual(strip(a), strip(b));
  assert.deepEqual(a.rng, b.rng);
});

test('temporadas, recordes e listas de todos os tempos batem com o que aconteceu em campo', () => {
  for (const [profile, seed, seasons] of [['dedicado', 'memoria', 3], ['básico', 'memoria2', 4]]) {
    const s = start(seed);
    const truth = { win: 0, loss: 0, goals: 0, crowd: 0, unbeaten: 0, wins: 0, run: [0, 0], titles: 0, ups: 0, games: 0, rows: [] };
    play(s, profile, seasons, {
      each(st, rep) {
        const me = rep.homeId === 'club' ? 0 : 1, gf = rep.score[me], ga = rep.score[1 - me];
        truth.games += 1;
        truth.win = Math.max(truth.win, gf - ga); truth.loss = Math.max(truth.loss, ga - gf); truth.goals = Math.max(truth.goals, gf + ga);
        if (me === 0) truth.crowd = Math.max(truth.crowd, rep.attendance);
        truth.run = [gf >= ga ? truth.run[0] + 1 : 0, gf > ga ? truth.run[1] + 1 : 0];
        truth.unbeaten = Math.max(truth.unbeaten, truth.run[0]); truth.wins = Math.max(truth.wins, truth.run[1]);
        // A temporada em andamento aparece na linha do tempo com os números da tabela.
        const table = sim.leagueTable(st).find((x) => x.teamId === 'club');
        const live = sim.clubTimeline(st).seasons[0];
        assert.deepEqual([live.number, live.points, live.wins, live.draws, live.losses, live.goalsFor, live.goalsAgainst], [st.season.number, table.pts, table.w, table.d, table.l, table.gf, table.ga]);
        assert.equal(live.live, !st.season.over);
        // Jogos e gols de cada um na temporada são os que a simulação conta no jogador.
        for (const p of st.squad) assert.deepEqual(st.legacy.players[p.id].s.slice(0, 2), [p.apps, p.goals], p.nick);
        if (st.season.over) {
          const sum = st.season.summary, row = st.legacy.seasons.at(-1);
          assert.deepEqual([row.n, row.d, row.pos, row.of, row.pts, row.w, row.e, row.l, row.gf, row.ga], [st.season.number, st.season.division, sum.position, st.teams.length, table.pts, table.w, table.d, table.l, table.gf, table.ga]);
          assert.deepEqual([!!row.up, !!row.down, !!row.champ], [sum.promoted, sum.relegated, sum.champion]);
          const scorer = st.squad.reduce((x, y) => (y.goals > x.goals ? y : x));
          assert.ok(row.top && row.top[1] >= scorer.goals, 'artilheiro da temporada');
          assert.ok(row.star && row.star[1] >= 50 && row.star[1] <= 100, 'craque pela nota da imprensa');
          assert.ok(row.crowd && row.crowd[0] > 0 && row.crowd[1] >= 1 && row.crowd[2]);
          truth.titles += sum.champion ? 1 : 0; truth.ups += sum.promoted ? 1 : 0;
          truth.rows.push(row.n);
        }
        if (rep.seasonOver || st.season.round % 5 === 0) sound(st);
      },
      turn(st) { sound(st); checkState(st); },
    });
    const L = s.legacy, R = L.records;
    assert.deepEqual(L.seasons.map((r) => r.n), truth.rows);
    assert.equal(L.seasons.length, seasons);
    assert.deepEqual([R.win.gf - R.win.ga, R.goals.gf + R.goals.ga, R.crowd.n, R.unbeaten.n, R.wins.n], [truth.win, truth.goals, truth.crowd, truth.unbeaten, truth.wins]);
    if (truth.loss) assert.equal(R.loss.ga - R.loss.gf, truth.loss);
    assert.equal(R.scorer.n, Math.max(...L.seasons.map((r) => r.top[1])));
    assert.equal(R.attack.n, Math.max(...L.seasons.map((r) => r.gf)));
    const room = sim.trophyRoom(s);
    assert.deepEqual([room.titles, room.promotions], [truth.titles, truth.ups]);
    assert.equal(room.titles, s.stats.titles);
    assert.equal(room.pieces.length, truth.titles + truth.ups);
    for (const piece of room.pieces) assert.ok(['title', 'promotion'].includes(piece.kind) && piece.season >= 1 && piece.label && piece.when);
    // Todos os tempos: ordem certa e soma igual à dos jogos.
    const { scorers, caps, records } = sim.clubRecords(s);
    assert.ok(scorers.length === 5 && caps.length === 5 && records.length >= 8);
    assert.deepEqual(scorers.map((x) => x.goals), [...scorers.map((x) => x.goals)].sort((a, b) => b - a));
    assert.deepEqual(caps.map((x) => x.apps), [...caps.map((x) => x.apps)].sort((a, b) => b - a));
    assert.ok(caps[0].apps <= truth.games);
    // Jogos que ficam: poucos, com placar e data, e os da temporada aparecem no cartão dela.
    const games = sim.memorableGames(s);
    assert.ok(games.length >= 3 && games.length <= 30, `${games.length} jogos`);
    assert.equal(games.filter((g) => g.kind === 'first-win').length, 1);
    // Cada título tem o jogo dele; cada acesso também, e quando os dois saem na mesma tarde o jogo é o do título.
    assert.equal(games.filter((g) => g.kind === 'title').length, truth.titles, 'um jogo do título por título');
    for (const row of L.seasons.filter((x) => x.up)) assert.equal(games.filter((g) => g.season === row.n && (g.kind === 'promotion' || g.kind === 'title')).length >= 1, true, `temporada ${row.n} sem o jogo do acesso`);
    assert.ok(games.filter((g) => g.kind === 'promotion').length <= truth.ups);
    for (const g of games) { assert.ok(g.text && g.when && g.score && g.label); if (['first-win', 'derby', 'comeback', 'rout'].includes(g.kind)) assert.equal(g.result, 'W'); if (g.kind === 'heartbreak') assert.equal(g.result, 'L'); }
    const timeline = sim.clubTimeline(s).seasons;
    assert.equal(timeline.length, seasons + 1);
    assert.equal(timeline.slice(1).reduce((n, t) => n + t.games.length, 0), games.length);
    assert.ok(timeline.slice(1).every((t) => !t.live && t.text && t.scorer && t.star));
    // Tamanho sob controle. Em 14 sementes do dedicado com 3 temporadas: média de 11,6 KB e máximo de 12,5 KB (sem as brigas, 11,5 e 12,2).
    const size = JSON.stringify(L).length;
    assert.ok(size < 10000 + seasons * 900, `${profile}: memória com ${size} bytes em ${seasons} temporadas`);
  }
});

test('caderno: cada página abre no dia dela, uma de cada vez, e fica guardada', () => {
  const s = start('caderno');
  const seenWin = () => s.stats.wins > 0;
  let derby = false, built = false;
  const order = [];
  for (let n = 0; n < 14; n++) {
    const next = sim.nextFixture(s);
    const isDerby = next.opponent.id === sim.playerTeam(s).rivalId;
    if (n === 0) assert.equal(sim.upgradeBuilding(s, 'office').ok, true);
    const had = s.legacy.notebook.length;
    const rep = round(s);
    // O relatório da rodada avisa da página que abriu nela.
    assert.equal(rep.lines.some((l) => l.startsWith('Página nova no caderno do seu pai: ')), s.legacy.notebook.length > had, rep.lines.join(' | '));
    derby ||= isDerby;
    built ||= sim.listBuildings(s).some((b) => b.level > 0);
    assert.equal(found(s, 'vitoria'), seenWin(), `rodada ${n + 1}: primeira vitória`);
    assert.equal(found(s, 'classico'), derby, `rodada ${n + 1}: primeiro clássico`);
    assert.equal(found(s, 'obra'), built, `rodada ${n + 1}: primeira obra`);
    const page = sim.nextPage(s);
    if (page && !order.includes(page.id)) {
      order.push(page.id);
      // A página chega com data, texto e assinatura; uma por momento.
      assert.deepEqual([page.found, page.read, page.sign], [true, false, 'Seu pai']);
      assert.ok(page.paragraphs.length >= 2 && page.when.startsWith('Temporada 1, rodada '));
      assert.equal(sim.legacyInfo(s).page.id, page.id);
      const kept = sim.keepPage(s, page.id);
      assert.equal(kept.ok, true);
      assert.notEqual(sim.nextPage(s)?.id, page.id, 'página guardada não pede leitura de novo');
    }
  }
  assert.ok(order.includes('obra') && found(s, 'obra') && derby, 'a temporada tem obra e clássico');
  assert.equal(found(s, 'acesso'), !!s.season.summary.promoted);
  assert.equal(found(s, 'titulo'), !!s.season.summary.champion);
  assert.ok(!found(s, 'queda') && !found(s, 'serie-d') && !found(s, 'campeao'));
  // A carta nunca vira momento em jogo novo, mas conta como página por ler até ser aberta.
  assert.ok(!order.includes('carta'));
  assert.equal(sim.keepPage(s, 'carta').ok, true);
  assert.equal(sim.notebook(s).pages[0].read, true);
  sound(s);
  // Duas páginas no mesmo dia: a mais importante chega primeiro e a outra espera.
  const t = start('duas');
  t.legacy.notebook.push({ id: 'obra', v: 0, s: 1, r: 2, read: 0 }, { id: 'queda', v: 1, s: 1, r: 2, read: 0 }, { id: 'vitoria', v: 0, s: 1, r: 1, read: 0 });
  assert.deepEqual(['queda', 'vitoria', 'obra'].map((id) => { const p = sim.nextPage(t); assert.equal(p.id, id); sim.keepPage(t, id); return p.id; }), ['queda', 'vitoria', 'obra']);
  assert.equal(sim.nextPage(t), null);
});

test('a queda e a volta: a página mais importante chega no dia do rebaixamento, com o pai contando a dele', () => {
  const s = start('queda');
  jump(s, { position: 2, promoted: true });
  assert.equal(s.season.division, 1);
  for (const p of s.squad) { p.ovr = 4; p.pot = 4; p.contract.seasons = 3; }
  let lines = [];
  while (!s.season.over) { for (const p of s.squad) { p.ovr = Math.min(p.ovr, 4); p.injuredWeeks = 0; } s.club.money = Math.max(s.club.money, 50000); lines = round(s).lines; }
  assert.equal(s.season.summary.relegated, true, 'time de força 4 no Estadual cai');
  assert.ok(lines.includes('Página nova no caderno do seu pai: O dia da queda.'), lines.join(' | '));
  const page = sim.nextPage(s);
  assert.equal(page.id, 'queda', 'a página da queda passa na frente das outras');
  const club = sim.fatherInfo(s).clubs[0].name;
  assert.ok(page.paragraphs.join(' ').length > 300);
  assert.ok(PAGES.find((p) => p.id === 'queda').texts.some((t) => t.join(' ').includes('{quedaClube}')) && (!page.paragraphs.join(' ').includes('caí, com o') || page.paragraphs.join(' ').includes(club)));
  const fall = sim.memorableGames(s).filter((g) => g.kind === 'relegation');
  assert.equal(fall.length, 1, 'o jogo da queda fica na memória');
  assert.ok(s.legacy.notes.some((n) => n.k === 'pensao:queda'), 'a dona da pensão manda recado');
  assert.ok(s.news.some((n) => n.kind === 'story' && /Caiu\? Então hoje todo mundo janta aqui/.test(n.text)));
  assert.equal(sim.clubTimeline(s).seasons[0].relegated, true);
  sim.keepPage(s, 'queda');
  sound(s);
  // Volta por cima: sobe de novo e a página da volta abre.
  assert.equal(sim.startNextSeason(s).ok, true);
  assert.equal(s.season.division, 0);
  for (const p of s.squad) { p.ovr = 70; p.pot = 70; p.contract.seasons = 3; }
  while (!s.season.over) { for (const p of s.squad) { p.ovr = Math.max(p.ovr, 70); p.pot = Math.max(p.pot, p.ovr); p.injuredWeeks = 0; } round(s); }
  assert.equal(s.season.summary.promoted, true, 'time de força 70 sobe da Várzea');
  assert.ok(found(s, 'volta'));
  // O jogo do acesso fica guardado. Em divisão com uma vaga só, taça e acesso saem na mesma tarde: é um jogo com os dois nomes.
  const up = sim.memorableGames(s).filter((g) => g.season === s.season.number && (g.kind === 'promotion' || (g.kind === 'title' && g.label === 'O jogo do título e do acesso')));
  assert.equal(up.length, 1, sim.memorableGames(s).filter((g) => g.season === s.season.number).map((g) => g.label).join(', '));
  sound(s);
  checkState(s);
});

test('chegada a cada série, título e a última página', () => {
  const s = start('series');
  const want = { 2: 'serie-d', 3: 'serie-c', 4: 'serie-b', 5: 'serie-a' };
  for (let d = 1; d <= 5; d++) {
    jump(s, { position: 2, promoted: true });
    assert.equal(s.season.division, d);
    for (const [division, id] of Object.entries(want)) assert.equal(found(s, id), Number(division) <= d, `divisão ${d}: ${id}`);
    if (want[d]) { const p = sim.nextPage(s); assert.equal(p.id, want[d]); assert.equal(p.when, `Abertura da temporada ${s.season.number}`); sim.keepPage(s, p.id); }
    // A faixa do aniversário do clube fica na praça nas duas primeiras rodadas.
    assert.equal(s.legacy.plaza.banner, `${s.season.number - 1} ${s.season.number === 2 ? 'TEMPORADA' : 'TEMPORADAS'} DE TST`);
  }
  // Campeão da Série A: a primeira taça e a última página, uma de cada vez; flores na praça.
  for (const p of s.squad) { p.ovr = 99; p.pot = 99; p.contract.seasons = 3; }
  while (!s.season.over) { for (const p of s.squad) { p.ovr = 99; p.injuredWeeks = 0; p.energy = 100; } round(s); if (s.season.round === 3) assert.equal(s.legacy.plaza.banner, ''); }
  assert.equal(s.season.summary.champion, true, 'time de força 99 ganha a Série A');
  assert.ok(found(s, 'titulo') && found(s, 'campeao'));
  assert.equal(sim.nextPage(s).id, 'campeao');
  assert.ok(s.legacy.plaza.flowers > 0);
  assert.ok(s.legacy.notes.some((n) => n.k === 'roupeiro:titulo'));
  const room = sim.trophyRoom(s);
  assert.deepEqual([room.titles, room.pieces.at(-1).kind, room.pieces.at(-1).label], [1, 'title', 'Campeão da Série A']);
  assert.equal(sim.memorableGames(s).filter((g) => g.kind === 'title').length, 1);
  sound(s);
});

test('ídolos: tempo de casa, gols, títulos e nota; despedida registrada; camisa aposentada; a 10 do pai', () => {
  const s = start('idolo');
  for (let i = 0; i < 6; i++) round(s);
  const L = s.legacy;
  assert.deepEqual(sim.clubIdols(s).idols, []);
  // Pontos: cada parte pesa o que a tabela diz.
  const base = { n: 'x', p: 'ATT', y: 0, j: 1, a: 0, g: 0, q: 0, m: 0, c: 0, w: [0, 0, 0, 0, 0], s: [0, 0, 0, 0], h: 1 };
  assert.equal(idolPoints(base), 0);
  assert.equal(idolPoints({ ...base, c: 4, a: 60, g: 20 }), 4 * IDOL.season + 60 * IDOL.apps + 20 * IDOL.goal.ATT);
  assert.equal(idolPoints({ ...base, p: 'DEF', g: 5, w: [1, 2, 1, 1, 9] }), 5 * IDOL.goal.DEF + IDOL.title + 2 * IDOL.promotion + IDOL.star + IDOL.scorer + IDOL.decisiveCap);
  assert.equal(idolPoints({ ...base, q: 70 * 20, m: 20, y: 1 }), IDOL.rating * 1 + IDOL.youth, 'nota média 7 vale um ponto de nota acima de 6');
  assert.equal(idolPoints({ ...base, q: 900, m: 9 }), 0, 'com poucas notas a média ainda não conta');
  // Dois candidatos prontos na mesma temporada: a arquibancada escolhe um, o de mais história.
  const [star, second, keeper] = [s.squad.find((p) => p.pos === 'ATT'), s.squad.find((p) => p.pos === 'MID'), s.squad.find((p) => p.pos === 'GK')];
  Object.assign(L.players[star.id], { c: 4, a: 120, g: 60, w: [1, 1, 1, 1, 2] });
  Object.assign(L.players[second.id], { c: 3, a: 90, g: 25, w: [1, 1, 0, 0, 0] });
  const rep = round(s);
  assert.ok(rep.lines.includes(`${star.nick} agora é ídolo do ${s.club.name}.`), rep.lines.join(' | '));
  assert.deepEqual(L.idols.map((x) => x.id), [star.id], 'um ídolo novo por temporada');
  assert.ok(s.news.some((n) => n.text === `A torcida elegeu ${star.nick} ídolo do ${s.club.name}.`));
  assert.equal(sim.nextPage(s).id, 'idolo');
  assert.ok(sim.nextPage(s).paragraphs.join(' ').includes(star.nick), 'a página cita o ídolo pelo apelido');
  let view = sim.clubIdols(s).idols[0];
  assert.deepEqual([view.id, view.nick, view.name, view.level, view.here, view.farewell, view.retired], [star.id, star.nick, star.name, 'idol', true, null, false]);
  assert.equal(view.shirt, L.shirts[star.id]);
  assert.deepEqual([view.canRetire.ok, view.apps >= 120, view.goals >= 60, view.seasons], [false, true, true, 4]);
  assert.match(view.canRetire.reason, /ainda veste a camisa/);
  assert.equal(sim.retireShirt(s, star.id).ok, false);
  assert.ok(sim.clubIdols(s).rising.length > 0 && sim.clubIdols(s).rising.every((x) => x.progress > 0 && x.progress < 1 && x.id !== star.id));
  // A 10: guardada no começo; entrega a jogador de linha; quem a vestia fica com o número de quem recebe.
  assert.equal(sim.giveTen(s, keeper.id).ok, false);
  const calm = second.morale;
  let r = sim.giveTen(s, second.id);
  assert.deepEqual([r.ok, r.number, L.shirts[second.id]], [true, 10, 10]);
  // Efeito às claras: quem recebe a 10 se anima, e o motivo aparece na ficha dele.
  assert.deepEqual(r.effects, [`Moral de ${second.nick} sobe`]);
  assert.ok(second.morale > calm && second.morale <= calm + 3);
  assert.ok(sim.playerMood(s, second.id).reasons.some((x) => x.text === 'Recebeu a 10 que foi do seu pai' && x.delta > 0));
  assert.equal(sim.clubIdols(s).ten.playerId, second.id);
  assert.equal(sim.giveTen(s, second.id).ok, false, 'já veste a 10');
  assert.match(sim.giveTen(s, star.id).reason, /nesta semana/);
  assert.ok(found(s, 'dez') && s.legacy.notebook.find((p) => p.id === 'dez').a.jogador === second.nick);
  round(s);
  r = sim.giveTen(s, star.id);
  assert.deepEqual([r.ok, r.swapped, L.shirts[star.id], L.shirts[second.id]], [true, second.nick, 10, view.shirt]);
  // Quem perde a 10 sente, e os dois assuntos entram na conversa com o jogador (js/sim/voice.js).
  assert.deepEqual(r.effects, [`Moral de ${star.nick} sobe`, `Moral de ${second.nick} cai`]);
  assert.ok(second.memos.some((m) => m.text === `Perdeu a 10 para ${star.nick}` && m.delta < 0));
  const talk = (memo, morale) => { const t = clone(s); const q = sim.playerById(t, second.id); Object.assign(q, { morale, energy: 100, injuredWeeks: 0, traits: [], memos: [memo] }); delete q.promise; return sim.playerMood(t, second.id); };
  assert.equal(talk({ text: 'Recebeu a 10 que foi do seu pai', delta: 20, weeks: 4 }, 70).topic, 'ten');
  const sad = talk({ text: `Perdeu a 10 para ${star.nick}`, delta: -20, weeks: 4 }, 50);
  assert.equal(sad.topic, 'tenLost');
  assert.ok(sad.says.length > 10 && !/[{}]/.test(sad.says));
  sound(s);
  // Despedida: a venda entra com preço, a página da venda abre, o roupeiro manda recado e a 10 volta para o cabide.
  const price = sim.sellPrice(s, star.id);
  assert.equal(sim.sellPlayer(s, star.id).ok, true);
  view = sim.clubIdols(s).idols[0];
  assert.deepEqual([view.here, view.farewell.how, view.farewell.price, view.shirt, view.wearsTen], [false, 'sold', price, 10, true]);
  assert.match(view.farewell.text, /^Vendido, por R\$ /);
  assert.ok(found(s, 'venda') && L.notes.some((n) => n.k === 'roupeiro:adeus'));
  assert.equal(sim.clubIdols(s).ten, null);
  assert.deepEqual([L.records.sale.who, L.records.sale.n], [star.nick, price]);
  assert.equal(sim.clubRecords(s).records.find((x) => x.id === 'sale').value, `R$ ${price.toLocaleString('pt-BR')}`);
  // A 10 não se aposenta: pedido do pai.
  r = sim.retireShirt(s, star.id);
  assert.equal(r.ok, false);
  assert.match(r.reason, /A 10 não se aposenta/);
  // Segundo ídolo, na temporada seguinte: sai no fim do contrato, e a camisa dele vai para a parede.
  while (!s.season.over) round(s);
  assert.equal(L.idols.length, 1, 'na mesma temporada não entra outro ídolo');
  second.contract.seasons = 1; second.age = 24;
  assert.equal(sim.startNextSeason(s).ok, true);
  assert.equal(sim.playerById(s, second.id), null);
  assert.equal(L.idols.length, 1, 'quem saiu não vira ídolo depois');
  // Volta a ser candidato quem está no clube: monta outro e deixa virar ídolo com a bola rolando.
  const third = s.squad.find((p) => p.pos === 'DEF' && L.players[p.id].c >= 1);
  Object.assign(L.players[third.id], { c: 5, a: 150, g: 12, w: [2, 2, 1, 0, 1] });
  round(s);
  assert.deepEqual(L.idols.map((x) => x.id), [star.id, third.id]);
  const shirt = L.shirts[third.id];
  assert.equal(sim.retireShirt(s, third.id).ok, false, 'ainda veste a camisa');
  third.contract.seasons = 1; third.age = 25;
  while (!s.season.over) round(s);
  assert.equal(sim.startNextSeason(s).ok, true);
  view = sim.clubIdols(s).idols.find((x) => x.id === third.id);
  assert.deepEqual([view.here, view.farewell.how, view.shirt, view.canRetire.ok], [false, 'contract', shirt, true]);
  assert.match(view.farewell.text, /^Saiu no fim do contrato$/);
  const taken = Object.keys(L.shirts).find((id) => L.shirts[id] === shirt);      // alguém pode ter herdado o número na virada
  const before = s.club.fansMood;
  r = sim.retireShirt(s, third.id);
  assert.deepEqual([r.ok, r.number, r.effects], [true, shirt, [`Humor da torcida +${SHIRT_MOOD}`]]);
  assert.equal(s.club.fansMood, Math.min(100, before + SHIRT_MOOD), 'efeito pequeno e claro, uma vez');
  if (taken) assert.ok(L.shirts[taken] !== shirt && r.text.includes('passa a vestir'));
  assert.deepEqual(sim.clubIdols(s).retired, [{ number: shirt, nick: third.nick, season: s.season.number }]);
  assert.equal(sim.retireShirt(s, third.id).ok, false, 'uma vez só');
  assert.ok(found(s, 'camisa') && L.notes.some((n) => n.k === 'roupeiro:camisa'));
  assert.ok(sim.nextPage(s));
  sound(s);
  checkState(s);
  // Número aposentado nunca mais sai da rouparia, nem para reforço nem para garoto da base.
  s.club.money = 5e7;
  let bought = 0;
  for (const l of s.market.listings.slice(0, 5)) if (s.squad.length < 25 && sim.buyPlayer(s, l.id).ok) bought += 1;
  assert.ok(bought >= 2, 'o mercado tem reforço para comprar');
  for (let i = 0; i < 3; i++) round(s);
  assert.ok(!Object.values(L.shirts).includes(shirt));
  sound(s);
});

test('mercado na memória: maior compra e maior venda da temporada, recordes, proposta aceita com o nome do comprador', () => {
  const s = start('mercado');
  for (let i = 0; i < 3; i++) round(s);
  s.club.money = 200000;
  const listing = [...s.market.listings].sort((a, b) => b.price - a.price)[0];
  const cheap = [...s.market.listings].sort((a, b) => a.price - b.price)[0];
  assert.equal(sim.buyPlayer(s, cheap.id).ok, true);
  assert.equal(sim.buyPlayer(s, listing.id).ok, true);
  const L = s.legacy;
  assert.deepEqual(L.records.buy, { who: listing.player.nick, n: listing.price, s: 1 });
  assert.deepEqual(L.cur.buy, [listing.player.nick, listing.price]);
  assert.ok(L.players[listing.player.id].h && L.shirts[listing.player.id], 'reforço ganha ficha e número na hora');
  sound(s);
  // Proposta de outro clube, aceita: a memória guarda o preço e o comprador.
  const target = s.squad.find((p) => p.pos === 'MID');
  const buyer = s.teams.find((t) => !t.isPlayer);
  s.offers.push({ id: 'o-teste', playerId: target.id, fromTeamId: buyer.id, fromName: buyer.name, price: 54321, expiresRound: s.season.round + 2 });
  const r = sim.respondOffer(s, 'o-teste', true);
  assert.deepEqual([r.ok, r.price], [true, 54321]);
  assert.deepEqual(L.records.sale, { who: target.nick, n: 54321, s: 1, to: buyer.name });
  assert.equal(L.players[target.id].h, 0);
  assert.equal(sim.clubRecords(s).records.find((x) => x.id === 'sale').detail, `${target.nick}, para o ${buyer.name}`);
  // Recusar não registra nada.
  const other = s.squad.find((p) => p.pos === 'DEF');
  s.offers.push({ id: 'o-nao', playerId: other.id, fromTeamId: buyer.id, fromName: buyer.name, price: 999999, expiresRound: s.season.round + 2 });
  assert.equal(sim.respondOffer(s, 'o-nao', false).ok, true);
  assert.equal(L.records.sale.n, 54321);
  assert.equal(sim.respondOffer(s, 'nada', true).ok, false);
  while (!s.season.over) round(s);
  const row = sim.clubTimeline(s).seasons[0];
  assert.deepEqual([row.signing, row.sale], [{ nick: listing.player.nick, price: listing.price }, { nick: target.nick, price: 54321 }]);
  sound(s);
});

test('gente que conheceu o pai: poucos recados, um por rodada, cada um uma vez, e viram notícia', () => {
  const s = start('gente');
  round(s);
  const people = sim.fatherInfo(s).people;
  let notes = sim.legacyNotes(s);
  assert.equal(notes.length, 1, 'depois da estreia, o dono do bar aparece');
  assert.deepEqual([notes[0].id, notes[0].who, notes[0].name], ['bar:estreia', 'bar', people[0].name]);
  assert.match(notes[0].text, /dono do bar da esquina e ex-parceiro de ataque do seu pai/, 'a primeira vez apresenta quem é');
  assert.equal(s.news.filter((n) => n.kind === 'story' && n.text === notes[0].text).length, 1);
  const seen = new Map();
  play(s, 'básico', 3, { each(st) { const now = st.legacy.notes.length ? st.legacy.notes[0] : null; if (now) seen.set(now.k, (seen.get(now.k) ?? new Set()).add(`${now.s}:${now.r}`)); } });
  notes = sim.legacyNotes(s);
  assert.ok(notes.length >= 2 && notes.length <= 9, `${notes.length} recados em quatro temporadas: a dose é pequena`);
  assert.equal(new Set(notes.map((n) => n.id)).size, notes.length, 'cada recado sai uma vez só');
  assert.equal(new Set(notes.map((n) => `${n.season}:${n.round}`)).size, notes.length, 'no máximo um por rodada');
  for (const n of notes) { assert.ok(n.text.length <= 240 && !BROKEN.test(n.text) && n.when && n.icon, n.text); assert.ok(people.some((p) => p.name === n.name)); }
  // Só a primeira fala de cada um traz a apresentação.
  for (const who of ['bar', 'pensao', 'roupeiro']) assert.ok(s.legacy.notes.filter((n) => NOTES[n.k].who === who && n.i).length <= 1);
  // O clube do pai como adversário: o dono do bar lembra.
  const t = start('pai-rival');
  jump(t, { position: 2, promoted: true });
  const club = sim.fatherInfo(t).clubs[0].name;
  round(t);      // o recado da estreia acabou de sair: o próximo espera duas rodadas
  const foe = t.teams.find((x) => !x.isPlayer && x.id === sim.nextFixture(t).opponent.id);
  foe.name = club;
  round(t);
  assert.ok(t.legacy.notes.some((n) => n.k === 'bar:pai-0' && n.a.x === club), 'primeiro jogo contra o clube em que o pai começou');
  assert.ok(t.news.some((n) => n.text.includes(`foi no ${club} que ele e o seu pai jogaram juntos`)));
  sound(t);
});

test('jogos que ficam: quem decidiu, a virada e os tipos saem do que o placar contou', () => {
  const g = (minute, mine, name) => ({ minute, mine, name, id: mine ? 'p1' : '' });
  // Vitória simples: decide quem fez o gol que passou o placar final do adversário.
  let story = gameStory([g(10, true, 'A'), g(30, false, 'X'), g(70, true, 'B'), g(88, true, 'C')], 3, 1);
  assert.deepEqual([story.winner.name, story.winner.minute, story.worst, story.lead], ['B', 70, 0, 2]);
  // Virada: perdia por dois, ganhou.
  story = gameStory([g(5, false, 'X'), g(20, false, 'Y'), g(50, true, 'A'), g(60, true, 'A'), g(89, true, 'B')], 3, 2);
  assert.deepEqual([story.winner.name, story.worst, story.behind, story.hat], ['B', 2, [0, 2], 'A']);
  // Derrota: decide o jogador deles; vantagem de dois perdida.
  story = gameStory([g(5, true, 'A'), g(20, true, 'A'), g(50, false, 'X'), g(60, false, 'Y'), g(89, false, 'Z')], 2, 3);
  assert.deepEqual([story.winner.name, story.winner.mine, story.lead], ['Z', false, 2]);
  // Empate não tem quem decidiu; lista de lances que não bate com o placar não inventa herói.
  assert.equal(gameStory([g(5, true, 'A'), g(50, false, 'X')], 1, 1).winner, null);
  assert.equal(gameStory([g(5, true, 'A')], 2, 0).winner, null);
  // Os gols lidos da partida de verdade batem com o placar, em casa e fora.
  const s = start('lances');
  let games = 0;
  for (let i = 0; i < 14 && !s.season.over; i++) {
    sim.autoLineup(s);
    if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0);
    assert.equal(sim.startMatch(s).ok, true);
    const match = s.match;
    while (sim.stepMatch(s, true));
    const goals = goalsOf(match), me = match.isHome ? 0 : 1;
    assert.deepEqual([goals.filter((x) => x.mine).length, goals.filter((x) => !x.mine).length], [match.score[me], match.score[1 - me]], 'gols dos lances e placar');
    for (const x of goals.filter((y) => y.mine)) assert.ok(sim.playerById(s, x.id) || s.squad.every((p) => p.id !== x.id));
    assert.equal(sim.finishMatch(s).ok, true);
    games += 1;
  }
  assert.ok(games >= 10);
  for (const game of sim.memorableGames(s)) {
    if (game.kind === 'comeback') assert.match(game.text, /virou|Virada|para \d x \d/);
    if (game.by) assert.ok(game.text.includes(game.by), game.text);
  }
});

test('save antigo: ganha a memória a partir do que o estado ainda sabe, e segue jogando', () => {
  const saves = JSON.parse(readFileSync(new URL('./saves/antigos.json', import.meta.url), 'utf8'));
  assert.ok(saves.length >= 8);
  for (const [i, entry] of saves.entries()) {
    const old = clone(entry.state);
    assert.equal(old.legacy, undefined);
    const s = sim.migrate(old);
    const L = s.legacy;
    assert.ok(L, `save ${i}`);
    assert.deepEqual(sim.migrate(clone(s)), s, 'migrar duas vezes não muda nada');
    sound(s);
    const blank = s.stats.played === 0 && s.season.number === 1;
    if (blank) {
      // Save de clube recém-fundado é jogo novo: a carta espera sem alarde.
      assert.equal(L.before, undefined);
      assert.equal(sim.nextPage(s), null);
    } else {
      // O que já foi vivido fica resumido; a carta chega como página nova, e as páginas dos dias passados já estão lidas.
      assert.deepEqual([L.before.seasons, L.before.played, L.before.wins, L.before.titles], [s.season.number - 1, s.stats.played, s.stats.wins, s.stats.titles]);
      assert.equal(sim.nextPage(s).id, 'carta');
      assert.equal(found(s, 'vitoria'), s.stats.wins > 0);
      assert.ok(L.notebook.filter((p) => p.id !== 'carta').every((p) => p.read === 1 && p.o === 1));
      assert.equal(sim.clubTimeline(s).before === null, s.season.number === 1);
      assert.ok(L.done['bar:estreia'], 'recado de estreia não chega atrasado');
    }
    // Quem está no elenco entra na conta com o que jogou na temporada em curso.
    for (const p of s.squad.filter((x) => !x.temp)) assert.deepEqual([L.players[p.id].a, L.players[p.id].g], [p.apps, p.goals]);
    // Segue jogando: termina a partida salva, joga mais duas rodadas e fecha a temporada.
    if (s.match) { while (sim.stepMatch(s, true)); assert.equal(sim.finishMatch(s).ok, true); }
    for (let k = 0; k < 2 && !s.season.over; k++) round(s);
    sound(s);
    if (i % 4 === 2) {
      while (!s.season.over) round(s);
      assert.equal(L.seasons.at(-1).n, s.season.number);
      assert.equal(sim.startNextSeason(s).ok, true);
      round(s);
      sound(s);
      assert.equal(sim.clubTimeline(s).before.seasons, entry.state.season.number - 1);
    }
  }
  // Save antigo com a temporada já encerrada: a linha dela entra na memória na hora de migrar.
  const s = start('encerrada');
  while (!s.season.over) round(s);
  const table = sim.leagueTable(s).find((x) => x.teamId === 'club');
  delete s.legacy;
  sim.migrate(s);
  assert.deepEqual([s.legacy.seasons.length, s.legacy.seasons[0].pts, s.legacy.seasons[0].pos], [1, table.pts, s.season.summary.position]);
  assert.equal(s.legacy.before.seasons, 0);
  assert.equal(sim.startNextSeason(s).ok, true);
  assert.equal(sim.clubTimeline(s).seasons.length, 2);
  sound(s);
});

test('memória longa: doze temporadas cabem no save e as listas respeitam o teto', () => {
  const s = play(start('longa'), 'básico', 12, { turn: (st) => { if (st.season.number % 4 === 0) sound(st); } });
  const L = s.legacy;
  sound(s);
  checkState(s);
  const size = JSON.stringify(L).length, whole = JSON.stringify(s).length;
  assert.ok(size < 22000, `memória com ${size} bytes`);      // com os cinco álbuns de figurinhas guardados (cerca de 1 KB cada)
  assert.ok(size < whole * 0.2, `memória é ${Math.round((size / whole) * 100)}% do save`);
  assert.equal(L.seasons.length, 12);
  assert.ok(L.notebook.length >= 5, 'doze temporadas abrem várias páginas');
  assert.ok(L.idols.length >= 1 && L.idols.length <= 9, `${L.idols.length} ídolos em doze temporadas`);
  assert.ok(sim.clubRecords(s).records.length === 10 || !L.records.sale || !L.records.buy);
  // Passou do teto de temporadas: as mais antigas viram resumo e nada some da sala de troféus.
  const before = sim.trophyRoom(s);
  const keep = LIMITS.seasons;
  try {
    LIMITS.seasons = 8;
    play(s, 'básico', 1);
  } finally { LIMITS.seasons = keep; }
  assert.deepEqual([L.seasons.length, L.seasons[0].n, L.before.seasons], [8, 6, 5]);
  const last = L.seasons.at(-1), room = sim.trophyRoom(s);
  assert.deepEqual([room.titles, room.promotions], [before.titles + (last.champ ? 1 : 0), before.promotions + (last.up ? 1 : 0)]);
  assert.equal(room.titles, s.stats.titles);
  assert.match(sim.clubTimeline(s).before.text, /^5 temporadas de antes do caderno: /);
  sound(s);
});

test('lembrança da rodada: um jogo guardado de outra temporada volta na mesma rodada, sem mexer no estado', () => {
  const s = start('lembranca');
  round(s);
  assert.equal(sim.legacyInfo(s).today, null, 'na primeira temporada não há o que lembrar');
  // Antes da primeira temporada fechar, o cartão do Clube fala do último jogo que ficou (quando há um e nenhuma página espera).
  { const t = start('cartao'); for (let i = 0; i < 6 && !t.legacy.games.length; i++) round(t); for (let p; (p = sim.nextPage(t));) sim.keepPage(t, p.id);
    const g = sim.memorableGames(t)[0];
    assert.equal(sim.legacyInfo(t).text, `${g.label}: ${g.score}, contra o ${g.opponent}`); }
  play(s, 'dedicado', 1);
  assert.equal(s.season.number, 2);
  let seen = 0;
  for (let i = 0; i < 14 && !s.season.over; i++) {
    const want = s.legacy.games.filter((g) => g.s < s.season.number && g.r === s.season.round + 1);
    const before = JSON.stringify(s), today = sim.legacyInfo(s).today;
    assert.equal(JSON.stringify(s), before, 'a lembrança é só consulta');
    if (!want.length) assert.equal(today, null, `rodada ${s.season.round + 1}`);
    else {
      seen += 1;
      assert.equal(today.ago, 1);
      assert.ok(want.some((g) => g.o === today.opponent && g.k === today.kind));
      assert.match(today.text, /^Há 1 temporada, nesta rodada: [a-zá-ú]/);
      assert.ok(today.text.includes(`${today.score} ${today.home ? 'em casa' : 'fora'}, contra o ${today.opponent}.`), today.text);
      assert.doesNotMatch(today.text, BROKEN);
    }
    round(s);
  }
  assert.ok(seen > 0, 'a primeira temporada deixou jogo guardado nas primeiras rodadas');
  // Com mais de um jogo na mesma rodada, vale o mais forte; com a temporada encerrada, nada.
  const r = s.season.round + 1;
  s.legacy.games.push({ k: 'rout', s: 1, r, d: 0, h: 1, o: 'Goleado FC', gf: 5, ga: 0 }, { k: 'title', s: 1, r, d: 0, h: 0, o: 'Vice FC', gf: 1, ga: 0 });
  assert.equal(sim.legacyInfo(s).today.kind, 'title');
  assert.equal(sim.legacyInfo(s).today.text, 'Há 1 temporada, nesta rodada: o jogo do título, 1 x 0 fora, contra o Vice FC.');
  s.season.over = true;
  assert.equal(sim.legacyInfo(s).today, null);
});

test('marcas redondas: 100 jogos e 50 gols pelo clube viram notícia e linha no relatório', () => {
  const s = start('marcas');
  round(s);
  for (const e of Object.values(s.legacy.players)) { e.a = 99; e.g = 49; }
  let lines = [], goals = 0;
  for (let i = 0; i < 8 && !goals; i++) {
    const before = s.stats.played;
    lines = round(s).lines;
    assert.equal(s.stats.played, before + 1);
    goals = s.news.filter((n) => / chega a 50 gols pelo Teste FC\.$/.test(n.text)).length;
    if (i === 0) {
      const caps = s.news.filter((n) => / completa 100 jogos pelo Teste FC\.$/.test(n.text));
      assert.ok(caps.length >= 11, `${caps.length} notícias de 100 jogos`);
      assert.ok(caps.every((n) => n.kind === 'squad'));
      assert.ok(lines.some((t) => / completa 100 jogos pelo Teste FC\.$/.test(t)), lines.join(' | '));
      assert.ok(lines.filter((t) => / completa 100 jogos /.test(t)).length <= 3, 'no máximo três linhas da memória no relatório');
    }
  }
  assert.ok(goals >= 1, 'em oito rodadas alguém faz o gol 50');
  assert.equal(new Set(s.news.map((n) => `${n.season}|${n.round}|${n.text}`)).size, s.news.length, 'notícia repetida');
  sound(s);
});

test('praça do monumento: semana de taça e de aniversário do clube chegam à agenda da cena', async () => {
  // A cena importa o Three.js pela CDN; agenda() é pura, então basta o arquivo sem os imports (como em tests/voz.test.mjs).
  const code = readFileSync(new URL('../js/scene/moves-daily-week.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '');
  const { agenda } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const s = start('praca');
  assert.equal(agenda(s).tribute, null, 'clube recém-fundado não tem o que comemorar');
  jump(s, { position: 2, promoted: true });
  assert.equal(s.legacy.plaza.banner, '1 TEMPORADA DE TST');
  assert.equal(agenda(s).tribute, 'birthday', 'abertura da temporada: aniversário do clube');
  round(s);
  assert.equal(agenda(s).tribute, 'birthday');
  round(s);
  assert.equal(agenda(s).tribute, null, 'a faixa sai na segunda rodada');
  s.legacy.plaza.flowers = 6;
  assert.equal(agenda(s).tribute, 'title', 'flores depois da taça');
  const old = clone(s);
  delete old.legacy;
  assert.equal(agenda(old).tribute, null, 'save sem memória não quebra a agenda');
});

test('página adiada: a tela pede a próxima sem repetir a que o jogador deixou para depois', () => {
  const s = start('adiada');
  for (let i = 0; i < 40 && s.legacy.notebook.filter((p) => !p.read && !p.q).length < 2 && !s.season.over; i++) MANAGERS.dedicado.week(s);
  const waiting = s.legacy.notebook.filter((p) => !p.read && !p.q).map((p) => p.id).sort((a, b) => PAGE_RANK.indexOf(a) - PAGE_RANK.indexOf(b));
  assert.ok(waiting.length >= 2, `páginas por ler: ${waiting.join(', ')}`);
  const before = JSON.stringify(s);
  assert.equal(sim.nextPage(s).id, waiting[0], 'a mais importante primeiro');
  assert.equal(sim.nextPage(s, [waiting[0]]).id, waiting[1], 'adiada a primeira, vem a seguinte');
  assert.equal(sim.nextPage(s, waiting), null, 'todas adiadas: nada a oferecer');
  assert.equal(sim.nextPage(s, 'queda').id, waiting[0], 'lista inválida não muda a resposta');
  assert.equal(sim.legacyInfo(s).page.id, waiting[0], 'o cartão do Clube continua mostrando a mais importante');
  assert.equal(JSON.stringify(s), before);
});

test('sala de troféus nos casos de borda: taça e acesso na mesma temporada, queda sem peça, taças de antes do caderno', () => {
  const s = start('estante');
  const L = s.legacy, row = (n, d, pos, extra = {}) => ({ n, d, pos, of: 10, pts: 40 - pos, w: 12, e: 4, l: 2, gf: 30, ga: 12, ...extra });
  assert.deepEqual(sim.trophyRoom(s), { titles: 0, promotions: 0, pieces: [] });
  L.seasons.push(row(1, 0, 1, { champ: 1, up: 1 }), row(2, 1, 6), row(3, 1, 2, { up: 1 }), row(4, 2, 9, { down: 1 }), row(5, 1, 1, { champ: 1, up: 1 }), row(6, 2, 3), row(7, 5, 1, { champ: 1 }));
  const room = sim.trophyRoom(s);
  assert.deepEqual([room.titles, room.promotions], [3, 3]);
  assert.deepEqual(room.pieces.map((p) => `${p.kind}:${p.season}:${p.label}`), [
    'title:1:Campeão da Várzea', 'promotion:1:Acesso ao Estadual', 'promotion:3:Acesso à Série D', 'title:5:Campeão do Estadual', 'promotion:5:Acesso à Série D', 'title:7:Campeão da Série A']);
  assert.ok(room.pieces.every((p) => p.when === `Temporada ${p.season}` && /pontos/.test(p.text) && p.divisionName));
  // Linha estranha (acesso na divisão mais alta): a flâmula nunca aponta para além da Série A.
  L.seasons.push(row(8, 5, 2, { up: 1 }));
  assert.equal(sim.trophyRoom(s).pieces.at(-1).label, 'Acesso à Série A');
  L.seasons.pop();
  // Taças de antes do caderno: contam todas, e a estante mostra até seis, sem data.
  L.before = { seasons: 12, played: 300, wins: 140, draws: 70, losses: 90, titles: 8, best: 3, ups: 4 };
  const old = sim.trophyRoom(s);
  assert.deepEqual([old.titles, old.promotions, old.pieces.length, old.pieces.filter((p) => p.kind === 'old').length], [11, 7, 12, 6]);
  assert.ok(old.pieces.slice(0, 6).every((p) => p.kind === 'old' && p.when === 'Antes do caderno' && p.season === 0));
  for (const t of texts(old)) { assert.doesNotMatch(t, BROKEN, t); assert.doesNotMatch(t, DASH, t); }
  const info = sim.legacyInfo(s);
  assert.deepEqual([info.seasons, info.titles, info.promotions], [19, 11, 7]);
  assert.equal(info.text, '19 temporadas, 11 títulos, 7 acessos');
  // Uma taça só de antes do caderno, um título só, um acesso só: o texto concorda no singular.
  L.before = { seasons: 1, played: 18, wins: 10, draws: 4, losses: 4, titles: 1, best: 0, ups: 0 };
  L.seasons.length = 0;
  assert.equal(sim.legacyInfo(s).text, '1 temporada, 1 título');
  assert.equal(sim.trophyRoom(s).pieces.length, 1);
});

test('recordes nos casos de borda: desempate, público só em casa, linha no relatório e sequência em aberto', () => {
  const s = start('bordas');
  round(s);
  const L = s.legacy, rival = s.teams.find((t) => !t.isPlayer);
  for (const key of Object.keys(L.records)) delete L.records[key];
  L.run = { unbeaten: 0, wins: 0, dry: 0 };
  s.stats.played = 20;                       // clube com rodagem: recorde batido vira linha no relatório
  /** Um jogo inventado na rodada seguinte: só o placar, o mando e o público. */
  const game = (gf, ga, home = true, crowd = 0) => {
    s.season.round += 1;
    const lines = [];
    closeHistory(s, { score: home ? [gf, ga] : [ga, gf], isHome: home, homeId: home ? 'club' : rival.id, awayId: home ? rival.id : 'club', onPitch: [], attendance: crowd, round: s.season.round - 1 }, {}, lines);
    return lines;
  };
  const rec = () => Object.fromEntries(sim.clubRecords(s).records.map((r) => [r.id, r]));
  const base = s.season.round;
  // 3 x 1 em casa: primeiro recorde de tudo, sem alarde (não havia recorde para bater).
  assert.ok(!game(3, 1, true, 400).some((t) => t.startsWith('Recorde')));
  assert.deepEqual([rec().win.value, rec().goals.value, rec().crowd.value, rec().unbeaten, rec().wins], ['3 x 1', '4 gols', '400', undefined, undefined]);
  // 2 x 0 fora: mesma diferença com menos gols não derruba; público de jogo fora não conta; duas vitórias já são sequência, e em aberto.
  game(2, 0, false, 9999);
  assert.deepEqual([rec().win.value, rec().crowd.value, rec().unbeaten.value, rec().unbeaten.detail, rec().wins.value, rec().wins.detail], ['3 x 1', '400', '2 jogos', 'Em aberto', '2 vitórias', 'Em aberto']);
  // 5 x 2 em casa: diferença maior, vira linha; 410 pagantes é recorde sem linha (menos de 15% a mais).
  const big = game(5, 2, true, 410);
  assert.ok(big.includes('Recorde do clube: maior goleada, 5 x 2.'), big.join(' | '));
  assert.ok(!big.some((t) => /maior público/.test(t)));
  assert.deepEqual([rec().win.value, rec().win.detail, rec().goals.value, rec().crowd.value, rec().crowd.when], ['5 x 2', `Em casa, contra o ${rival.name}`, '7 gols', '410', `Temporada 1, rodada ${base + 3}`]);
  // 4 x 1 em casa: mesma diferença do recorde e menos gols, fica o 5 x 2. Casa cheia de verdade vira linha.
  const full = game(4, 1, true, 500);
  assert.equal(rec().win.value, '5 x 2');
  assert.ok(full.includes('Recorde do clube: maior público, 500 pagantes.'), full.join(' | '));
  // 0 x 0: a invencibilidade segue (5, em aberto) e a série de vitórias para em 4.
  game(0, 0, true, 500);
  assert.deepEqual([rec().unbeaten.value, rec().unbeaten.detail, rec().wins.value, rec().wins.detail, rec().wins.when], ['5 jogos', 'Em aberto', '4 vitórias', 'Em sequência', `Temporada 1, rodada ${base + 4}`]);
  assert.equal(rec().crowd.when, `Temporada 1, rodada ${base + 4}`, 'público igual ao recorde não troca a data');
  // 1 x 4 fora: primeira derrota guardada e fim da invencibilidade.
  game(1, 4, false);
  assert.deepEqual([rec().loss.value, rec().loss.detail, rec().unbeaten.value, rec().unbeaten.detail], ['1 x 4', `Fora, contra o ${rival.name}`, '5 jogos', 'Sem perder']);
  // 0 x 3 (mesma diferença, menos gols sofridos) não troca; 2 x 5 troca e é o jogo com mais gols... empatado em 7: fica o primeiro.
  game(0, 3, false);
  assert.equal(rec().loss.value, '1 x 4');
  game(2, 5, true, 100);
  assert.deepEqual([rec().loss.value, rec().goals.value, rec().goals.when], ['2 x 5', '7 gols', `Temporada 1, rodada ${base + 3}`]);
  // Nova série invicta de cinco jogos: empata o recorde antigo, que continua com a data dele e não está "em aberto".
  for (const [gf, ga] of [[1, 0], [1, 1], [2, 0], [0, 0], [1, 0]]) game(gf, ga, true, 100);
  assert.equal(L.run.unbeaten, 5);
  assert.deepEqual([rec().unbeaten.value, rec().unbeaten.detail, rec().unbeaten.when], ['5 jogos', 'Sem perder', `Temporada 1, rodada ${base + 5}`]);
  // Um jogo a mais sem perder: agora o recorde é desta série.
  game(3, 3, true, 100);
  assert.deepEqual([rec().unbeaten.value, rec().unbeaten.detail, rec().goals.value], ['6 jogos', 'Em aberto', '7 gols']);
  for (const t of texts(sim.clubRecords(s))) { assert.doesNotMatch(t, BROKEN, t); assert.doesNotMatch(t, DASH, t); }
});

test('álbum de figurinhas: quem entrou em campo na temporada, a brilhante do craque e a do artilheiro, e as vagas de quem não estreou', () => {
  const s = start('album');
  // Em curso, antes da estreia: o elenco inteiro é vaga.
  let album = sim.seasonAlbum(s);
  assert.deepEqual([album.season, album.live, album.filled, album.total], [1, true, 0, s.squad.filter((p) => !p.temp).length]);
  assert.ok(album.stickers.every((x) => x.empty && !x.shiny && x.here && x.number > 0 && x.posName));
  // Joga a temporada anotando, por fora, quem entrou em campo (inclusive quem saiu antes do fim).
  const seen = new Map();
  play(s, 'dedicado', 1, { each(st) {
    for (const p of st.squad) if (p.apps > 0) seen.set(p.id, [p.nick, p.pos, p.apps, p.goals]);
    if (st.season.round === 3) {
      const live = sim.seasonAlbum(st), played = live.stickers.filter((x) => !x.empty);
      assert.equal(live.filled, played.length);
      assert.deepEqual(played.map((x) => x.id).sort(), st.squad.filter((p) => p.apps > 0).map((p) => p.id).sort(), 'coladas: quem já jogou');
      assert.ok(live.stickers.filter((x) => x.empty).every((x) => x.apps === 0 && st.squad.some((p) => p.id === x.id)), 'vagas: quem está no elenco e não estreou');
      assert.equal(live.total, live.filled + live.missing);
      assert.ok(live.stickers.filter((x) => x.star).length <= 1 && live.stickers.filter((x) => x.scorer).length <= 1);
      assert.deepEqual(sim.clubTimeline(st).seasons[0].album, { filled: live.filled, total: live.total });
    }
  } });
  const row = s.legacy.seasons[0];
  album = sim.seasonAlbum(s, 1);
  assert.deepEqual([album.season, album.live, album.division, album.missing], [1, false, 0, 0]);
  assert.deepEqual(album.stickers.map((x) => x.id).sort(), [...seen.keys()].sort(), 'o álbum fechado tem todos os que jogaram, e só eles');
  for (const x of album.stickers) { const [nick, pos, apps, goals] = seen.get(x.id); assert.deepEqual([x.nick, x.pos, x.apps, x.goals], [nick, pos, apps, goals], nick); assert.ok(!x.empty && x.age >= 15 && x.age <= 45, `${nick}: idade ${x.age}`); }
  // Ordem de álbum: goleiros, defesa, meio e ataque; dentro do setor, pelo número.
  const order = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
  assert.deepEqual(album.stickers.map((x) => order[x.pos]), album.stickers.map((x) => order[x.pos]).sort((a, b) => a - b));
  const numbers = album.stickers.map((x) => x.number).filter(Boolean);
  assert.ok(numbers.length >= album.total - 2, 'quase todos com número');
  // Brilhantes: o craque e o artilheiro da linha da temporada.
  assert.deepEqual(album.stickers.filter((x) => x.star).map((x) => x.nick), [row.star[0]]);
  assert.deepEqual(album.stickers.filter((x) => x.scorer).map((x) => x.nick), [row.top[0]]);
  assert.ok(album.stickers.filter((x) => x.shiny).length >= 1 && album.stickers.filter((x) => x.shiny).length <= 2);
  assert.deepEqual(sim.clubTimeline(s).seasons.find((t) => t.number === 1).album, { filled: album.total, total: album.total });
  // Temporada que não existe e save sem memória: nada, sem erro.
  assert.equal(sim.seasonAlbum(s, 99), null);
  assert.equal(sim.seasonAlbum({ ...s, legacy: undefined }), null);
  const before = JSON.stringify(s);
  sim.seasonAlbum(s); sim.seasonAlbum(s, 1);
  assert.equal(JSON.stringify(s), before, 'o álbum é só consulta');
  sound(s);
  // Só as últimas temporadas guardam o álbum: as mais antigas ficam com a linha, e a memória não cresce sem parar.
  play(s, 'básico', LIMITS.casts + 1);
  const L = s.legacy;
  assert.equal(L.seasons.length, LIMITS.casts + 2);
  assert.deepEqual(L.seasons.map((r) => (r.cast ? 1 : 0)), [0, 0, ...Array(LIMITS.casts).fill(1)]);
  assert.equal(sim.seasonAlbum(s, 1), null);
  assert.equal(sim.clubTimeline(s).seasons.find((t) => t.number === 1).album, null);
  assert.ok(sim.seasonAlbum(s, L.seasons.at(-1).n).total >= 11);
  const bytes = JSON.stringify(L.seasons.map((r) => r.cast ?? [])).length;
  assert.ok(bytes < LIMITS.casts * 1400, `álbuns guardados: ${bytes} bytes`);
  sound(s);
});
