// Gera saves antigos de verdade: extrai js/sim/ de um commit para uma pasta temporária FORA do projeto,
// joga com aquele código e grava o resultado no formato que js/save.js guarda no aparelho.
//
//   node tools/fixtures/gerar.mjs                       # as versões do histórico (VERSIONS)
//   node tools/fixtures/gerar.mjs 86aa207 v1.1-ligas    # um commit só, com o apelido que vai no nome do arquivo
//   node tools/fixtures/gerar.mjs --atual v1.5          # a versão que está na pasta agora (para guardar antes de publicar)
//
// Só precisa rodar de novo quando uma versão nova for publicada. Mesma semente, mesmo save.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'saves');

/** Commits em que js/sim/ mudou. 6f62e0f repete 8efb897; 86aa207 repete 9b5a70b. */
const VERSIONS = [
  ['1805d9f', 'v1.0'],          // primeira versão jogável
  ['8efb897', 'v1.1-lances'],   // tipo de jogada nos eventos
  ['9b5a70b', 'v1.1-ligas'],    // ligas e público por divisão, estádio dos adversários
];

const clubs = { clubName: 'União da Serra', shortName: 'UNS', colors: { primary: '#c62832', secondary: '#ffffff' } };
const clone = (x) => JSON.parse(JSON.stringify(x));

function extract(commit) {
  const dir = mkdtempSync(join(tmpdir(), 'legacyfc-antigo-'));
  if (commit === '--atual') cpSync(join(ROOT, 'js/sim'), join(dir, 'js/sim'), { recursive: true });
  else {
    const tar = execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', commit, 'js/sim'], { maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  }
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  return dir;
}

/** Um gerente comum: responde o dilema, escala, constrói quando dá e compra quem melhora o time. */
function manage(sim, s, { spend = true, answer = true } = {}) {
  if (answer && s.pendingEvent) sim.resolveEvent(s, 0);
  if (spend) {
    for (const b of sim.listBuildings(s)) if (b.canUpgrade.ok && s.club.money > b.next.cost * 1.5) { sim.upgradeBuilding(s, b.id); break; }
    const best = s.market.listings.slice().sort((a, b) => b.player.ovr - a.player.ovr)[0];
    const low = s.squad.slice().sort((a, b) => a.ovr - b.ovr)[0];
    if (best && best.price < s.club.money * 0.6 && best.player.ovr > low.ovr + 4 && s.squad.length < sim.squadLimits(s).max) sim.buyPlayer(s, best.id);
  }
  sim.autoLineup(s);
}
function week(sim, s, opts) {
  manage(sim, s, opts);
  const r = sim.quickSim(s);
  if (!r.ok) throw new Error('quickSim: ' + r.reason);
}
const toEnd = (sim, s) => { while (!s.season.over) week(sim, s); };

/** Joga com sementes seguidas até achar um estado com a condição pedida. */
function hunt(kind, make) {
  for (let seed = 1; seed <= 400; seed++) { const s = make(`antigo-${kind}-${seed}`); if (s) return s; }
  throw new Error(`nenhuma semente chegou em "${kind}"`);
}

const KINDS = {
  novo: (sim) => sim.newGame({ ...clubs, seed: 'antigo-novo' }),
  // obra em andamento, reforço contratado, treino e tática fora do padrão, metade do turno
  meio: (sim) => {
    const s = sim.newGame({ ...clubs, seed: 'antigo-meio' });
    sim.setFormation(s, '4-3-3'); sim.setMentality(s, 'attacking'); sim.setTrainingFocus(s, 'technical'); sim.setTicketPrice(s, 13);
    for (let i = 0; i < 7; i++) week(sim, s);
    s.pendingEvent && sim.resolveEvent(s, 0);
    return s;
  },
  // acabou de subir de divisão e já jogou três rodadas na liga nova
  acesso: (sim) => hunt('acesso', (seed) => {
    const s = sim.newGame({ ...clubs, seed });
    for (let y = 0; y < 3; y++) {
      toEnd(sim, s);
      const up = s.season.summary.promoted;
      if (s.pendingEvent) sim.resolveEvent(s, 0);
      sim.startNextSeason(s);
      if (up) { for (let i = 0; i < 3; i++) week(sim, s); if (s.pendingEvent) sim.resolveEvent(s, 0); return s; }
    }
    return null;
  }),
  // fechou o app no meio do jogo: bola rolando no 2º tempo, com uma troca feita e gol no placar
  partida: (sim) => hunt('partida', (seed) => {
    const s = sim.newGame({ ...clubs, seed });
    for (let i = 0; i < 3; i++) week(sim, s);
    manage(sim, s);
    sim.startMatch(s);
    let ev = true;
    while (ev && !(s.match.half === 2 && s.match.minute >= 55)) {
      ev = sim.stepMatch(s);
      if (ev && ev.type === 'halftime' && s.match.bench.length) sim.substitute(s, s.match.onPitch[9], s.match.bench[s.match.bench.length - 1]);
    }
    return ev && s.match.score[0] + s.match.score[1] > 0 && s.match.subsLeft < 5 ? s : null;
  }),
  intervalo: (sim) => {
    const s = sim.newGame({ ...clubs, seed: 'antigo-intervalo' });
    manage(sim, s);
    sim.startMatch(s);
    for (let ev = true; ev; ) { ev = sim.stepMatch(s); if (ev && ev.type === 'halftime') return s; }
    throw new Error('sem intervalo');
  },
  // temporada encerrada, antes de virar
  fim: (sim) => hunt('fim', (seed) => {
    const s = sim.newGame({ ...clubs, seed });
    toEnd(sim, s);
    if (s.pendingEvent) sim.resolveEvent(s, 0);
    return s.season.summary.promoted ? s : null;
  }),
  // dilema esperando resposta
  dilema: (sim) => hunt('dilema', (seed) => {
    const s = sim.newGame({ ...clubs, seed });
    for (let i = 0; i < 10; i++) { week(sim, s); if (s.pendingEvent) return s; }
    return null;
  }),
  // clube no vermelho, com lesionado no elenco
  divida: (sim) => hunt('divida', (seed) => {
    const s = sim.newGame({ ...clubs, seed });
    sim.setTicketPrice(s, 9999);   // a simulação limita ao teto; caro demais, o público some
    for (let i = 0; i < 30 && !(s.club.money < 0 && s.squad.some((p) => p.injuredWeeks > 0)); i++) {
      if (s.season.over) { if (s.pendingEvent) sim.resolveEvent(s, 0); sim.startNextSeason(s); }
      for (const b of sim.listBuildings(s)) if (b.canUpgrade.ok) sim.upgradeBuilding(s, b.id);
      for (const l of s.market.listings.slice().sort((x, y) => y.price - x.price)) if (l.price <= s.club.money) sim.buyPlayer(s, l.id);
      week(sim, s, { spend: false });
    }
    if (s.pendingEvent) sim.resolveEvent(s, 0);
    return s.club.money < 0 && s.squad.some((p) => p.injuredWeeks > 0) ? s : null;
  }),
};

async function run(commit, label) {
  const dir = extract(commit);
  try {
    const sim = await import(pathToFileURL(join(dir, 'js/sim/index.js')).href);
    for (const [kind, make] of Object.entries(KINDS)) {
      let s;
      try { s = make(sim); } catch (err) { console.log(`  ${label} ${kind}: não deu (${err.message})`); continue; }
      const state = clone(s);
      // mesmo pacote de js/save.js: { v, savedAt, json }
      const pack = { v: 1, savedAt: Date.UTC(2026, 11, 25, 12), json: JSON.stringify(state) };
      const file = join(OUT, `${label}--${kind}.json`);
      writeFileSync(file, JSON.stringify(pack) + '\n');
      const m = state.match ? `, jogo aos ${state.match.minute}' (${state.match.score.join(' a ')})` : '';
      console.log(`  ${label}--${kind}.json  T${state.season.number} div ${state.season.division} rodada ${state.season.round}/${state.season.totalRounds}, caixa ${state.club.money}${m}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

mkdirSync(OUT, { recursive: true });
const [commit, label] = process.argv.slice(2);
if (commit && !label) { console.error('Uso: node tools/fixtures/gerar.mjs [<commit>|--atual <apelido>]'); process.exit(2); }
if (!existsSync(join(ROOT, '.git')) && commit !== '--atual') { console.error('Sem histórico do git nesta pasta.'); process.exit(2); }
for (const [c, l] of commit ? [[commit, label]] : VERSIONS) { console.log(`${c} (${l})`); await run(c, l); }
