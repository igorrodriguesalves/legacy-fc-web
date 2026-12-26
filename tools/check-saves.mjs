// Saves antigos na versão atual: carrega cada um pelo js/save.js de verdade, passa por sim.migrate, consulta tudo o que
// as telas consultam, joga uma rodada inteira lance a lance, grava, relê e segue até virar a temporada.
//
//   node tools/check-saves.mjs                  # todos de tools/fixtures/saves/ e tests/saves/antigos.json
//   node tools/check-saves.mjs v1.0--partida    # só os que têm esse trecho no nome
//   node tools/check-saves.mjs --rodada         # para depois de uma rodada (mais rápido)
//   node tools/check-saves.mjs --raiz /caminho  # testa outra cópia do projeto
//   node tools/check-saves.mjs --json           # resultado em JSON na saída padrão
// Termina com código 1 se algum save falhar.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { varrer } from './fixtures/varredura.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const root = resolve(option('--raiz') || join(HERE, '..'));
const oneRound = flag('--rodada'), asJson = flag('--json');

// js/save.js espera um navegador: basta um localStorage de mentira
let disk = null;
globalThis.window = {};
globalThis.localStorage = { getItem: () => disk, setItem: (_, v) => { disk = String(v); }, removeItem: () => { disk = null; } };
const load = (path) => import(pathToFileURL(join(root, path)).href);
const [sim, { save }] = await Promise.all([load('js/sim/index.js'), load('js/save.js')]);

const clone = (x) => JSON.parse(JSON.stringify(x));
const BROKEN = /\b(undefined|NaN|Infinity)\b|\[object |\$\{/;

/** Consultas que as telas fazem, com os argumentos de cada uma. As que ainda não existem são puladas. */
function consult(s) {
  const mine = sim.playerTeam(s).id, foe = s.teams.find((t) => !t.isPlayer).id, players = s.squad.map((p) => p.id);
  const plain = ['playerTeam', 'nextFixture', 'leagueTable', 'listBuildings', 'stadiumCapacity', 'weeklyForecast', 'lineupIssues', 'availablePlayers',
    'squadLimits', 'chemistry', 'squadReport', 'scoutReport', 'tacticsInfo', 'objectives', 'difficulty', 'sponsorSlots', 'sponsorOffers', 'commercialSummary',
    'membersInfo', 'listVentures', 'clubBranding', 'worldInfo', 'supportersInfo', 'disciplineInfo', 'matchStakes', 'refereeReport', 'liveRound', 'liveTable'];
  const calls = plain.map((n) => [n, []]);
  for (const id of [mine, foe]) calls.push(['teamStrength', [id]], ['recentForm', [id]]);
  for (const id of players) for (const n of ['playerMood', 'playerFitness', 'playerSocial', 'contractInfo', 'talkOptions', 'sellPrice']) calls.push([n, [id]]);
  calls.push(['teamTalkOptions', ['pre']], ['teamTalkOptions', ['half']]);
  const out = [], before = clone(s);
  let missing = 0;
  for (const [name, params] of calls) {
    if (typeof sim[name] !== 'function') { missing++; continue; }
    try {
      const r = sim[name](s, ...params);
      (function walk(v, path) {
        if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${path} = ${v}`);
        else if (typeof v === 'string' && BROKEN.test(v)) out.push(`${path}: "${v.slice(0, 80)}"`);
        else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`);
      })(r, `${name}(${params.join()})`);
    } catch (err) { out.push(`${name}(${params.join()}) lançou ${err.message}`); }
  }
  if (!isDeepStrictEqual(before, clone(s))) out.push('uma consulta alterou o estado');
  return { out: [...new Set(out)].slice(0, 12), missing };
}

function check(name, raw) {
  const bad = [], warn = new Set(), log = [];
  const at = (when) => { const r = varrer(state); r.bad.forEach((t) => bad.push(`${when}: ${t}`)); r.warn.forEach((t) => warn.add(t)); };
  const must = (r, what) => { if (!r || r.ok !== true) throw new Error(`${what}: ${(r && r.reason) || 'sem resposta'}`); return r; };
  /** Responde o dilema com a primeira opção que a simulação aceitar; sem caixa ela pode recusar uma, nunca todas. */
  const answer = () => {
    for (let guard = 0; guard < 6 && state.pendingEvent; guard++) {
      const ev = state.pendingEvent, tries = ev.options.map((_, i) => i);
      const reasons = [];
      if (!tries.some((i) => { const r = sim.resolveEvent(state, i); if (!r.ok) reasons.push(r.reason); return r.ok; })) throw new Error(`dilema "${ev.title}" sem saída: ${reasons.join(' / ')}`);
    }
  };
  let state;
  try {
    disk = raw;
    const entry = save.load();
    if (!entry) throw new Error('js/save.js não reconheceu o arquivo');
    state = sim.migrate(entry.state);
    at('depois de migrar');
    if (!isDeepStrictEqual(clone(sim.migrate(clone(state))), clone(state))) warn.add('migrar duas vezes muda o save');
    const q = consult(state);
    q.out.forEach((t) => bad.push('consulta: ' + t));

    const round = state.season.round, number = state.season.number;
    const mid = !!state.match;
    // ---------- uma rodada inteira, lance a lance ----------
    answer();
    if (state.season.over) { must(sim.startNextSeason(state), 'startNextSeason'); log.push(`virou para a temporada ${state.season.number}`); at('depois de virar a temporada'); answer(); }
    if (!state.match) {
      if (sim.lineupIssues(state).length) must(sim.autoLineup(state), 'autoLineup');
      must(sim.startMatch(state), 'startMatch');
    }
    let events = 0;
    while (sim.stepMatch(state)) { if (++events > 60) throw new Error('a partida não termina'); if (events === 6) at('no meio da partida'); }
    at('no apito final');
    const { report } = must(sim.finishMatch(state), 'finishMatch');
    at('depois da rodada');
    log.push(`${mid ? 'terminou o jogo salvo' : 'jogou a rodada'}: ${report.score.join(' a ')}, ${report.position}º`);
    if (state.season.number === number && state.season.round !== round + 1 && round < state.season.totalRounds) bad.push(`a rodada foi de ${round} para ${state.season.round}`);
    consult(state).out.forEach((t) => bad.push('consulta depois da rodada: ' + t));

    // ---------- gravar e reler ----------
    const kept = clone(state);
    save.write(state);
    const again = save.load();
    if (!again || !isDeepStrictEqual(again.state, kept)) bad.push('gravar e reler não devolve o mesmo estado');

    // ---------- até a virada seguinte ----------
    if (!oneRound) {
      let guard = 0;
      while (!state.season.over && guard++ < 60) { answer(); if (sim.lineupIssues(state).length) must(sim.autoLineup(state), 'autoLineup'); must(sim.quickSim(state), 'quickSim'); }
      at('no fim da temporada');
      answer();
      const sum = state.season.summary, from = state.season.division;
      must(sim.startNextSeason(state), 'startNextSeason');
      at('na temporada seguinte');
      const to = state.season.division, want = from + (sum.promoted ? 1 : sum.relegated ? -1 : 0);
      if (to !== want) bad.push(`terminou ${sum.position}º (subiu: ${sum.promoted}, caiu: ${sum.relegated}) e foi da divisão ${from} para a ${to}`);
      answer();
      if (sim.lineupIssues(state).length) must(sim.autoLineup(state), 'autoLineup');
      must(sim.quickSim(state), 'quickSim na temporada nova');
      at('na primeira rodada da temporada nova');
      log.push(`fechou a temporada em ${sum.position}º, divisão ${from} para ${to}, liga com ${state.teams.length} times`);
    }
  } catch (err) {
    bad.push(`${err.message}${err.stack ? '  @ ' + (err.stack.split('\n').find((l) => l.includes('/js/')) || '').trim().replace(/^at /, '').replace(pathToFileURL(root).href, '') : ''}`);
  }
  save.reset();   // cancela o envio agendado para a nuvem, que não existe aqui
  return { name, ok: !bad.length, bad: [...new Set(bad)], warn: [...warn], log };
}

const files = [];
const dir = join(HERE, 'fixtures/saves');
if (existsSync(dir)) for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) files.push([f.replace('.json', ''), readFileSync(join(dir, f), 'utf8')]);
const tests = join(root, 'tests/saves/antigos.json');
if (existsSync(tests)) JSON.parse(readFileSync(tests, 'utf8')).forEach((x, i) => {
  const s = x.state || x;   // tests/saves guarda { from, seasons, rounds, live, state }
  files.push([`tests/antigos#${i} (${x.from || '?'}, T${s.season?.number} div ${s.season?.division} rodada ${s.season?.round}${s.match ? ', em jogo' : ''})`, JSON.stringify({ v: 1, savedAt: 1, json: JSON.stringify(s) })]);
});
const wanted = files.filter(([n]) => !args.length || args.some((a) => n.includes(a)));
if (!wanted.length) { console.error('Nenhum save encontrado. Gere com: node tools/fixtures/gerar.mjs'); process.exit(2); }

const t0 = performance.now();
const results = wanted.map(([n, raw]) => check(n, raw));
const failed = results.filter((r) => !r.ok);
if (asJson) console.log(JSON.stringify({ ok: !failed.length, results }));
else {
  for (const r of results) {
    console.log(`${r.ok ? 'ok   ' : 'FALHA'} ${r.name}: ${r.log.join('; ') || 'não chegou a jogar'}`);
    r.bad.slice(0, 8).forEach((t) => console.log('        x ' + t));
    r.warn.slice(0, 4).forEach((t) => console.log('        ! ' + t));
  }
  console.log(`\n${results.length - failed.length} de ${results.length} saves passaram em ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
process.exit(failed.length ? 1 : 0);
