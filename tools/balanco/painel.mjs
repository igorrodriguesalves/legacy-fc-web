// Painel do balanço final: dificuldade e economia, por perfil e por divisão.
//   tools/vez.sh node tools/balanco/painel.mjs dir n temporadas perfis ['{…}'] [semente=b] [opções]
// dir: pasta com js/sim e tests (a raiz do projeto ou uma cópia congelada por tools/balanco/congela.sh).
// '{…}': troca números de constants.js sem editar arquivo, como em tools/calibra ({"BALANCE":{"rivalEdge":[…]}}).
// opções (separadas por vírgula):
//   transplante  a cada acesso do primeiro perfil, guarda o clube e joga a temporada seguinte com cada um dos outros
//                perfis (mesmo elenco, mesma liga): mede o bate-volta também nas divisões que o perfil quase não alcança
//   trilha       imprime a média temporada a temporada (campanha longa: caixa, folha, receita, elenco)
//   queda        teste da espiral: na 4ª e na 7ª temporada, numa cópia do clube, os rivais ganham 14 pontos por uma
//                temporada inteira (o time perde quase tudo e cai); depois a liga volta ao normal e o mesmo perfil joga
//                mais 3 temporadas. Mede se o clube se recupera: volta à divisão, caixa, moral e humor da torcida
//   templo       libera o estádio de 100 mil (BUILDINGS.stadium.open = 6) só neste lote, para medir quando ele sai
//   md           tabelas em Markdown (para out/balanco/*.md)
// Sempre imprime a duração da campanha: temporadas e rodadas até a Série A, até o primeiro título dela e até o Templo.
// Quem joga como: parado, básico e apelão fecham a rodada por quickSim (o auxiliar troca sozinho, regra AUTO);
// o dedicado e o gastador jogam lance a lance com a chave das trocas automáticas desligada e fazem as próprias trocas.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';

const avg = (l) => l.reduce((s, v) => s + v, 0) / (l.length || 1);
const sum = (l) => l.reduce((s, v) => s + v, 0);
const median = (l) => (l.length ? l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)] : 0);
const pct = (n, d, k = 0) => (d ? `${((100 * n) / d).toFixed(k)}%` : '-');
const money = (n) => { const a = Math.abs(n); const s = n < 0 ? '-' : ''; return a >= 1e6 ? `${s}${(a / 1e6).toFixed(1)} mi` : a >= 1e3 ? `${s}${Math.round(a / 1e3)} mil` : `${s}${Math.round(a)}`; };
const DIVS = ['Várzea', 'Estadual', 'Série D', 'Série C', 'Série B', 'Série A'];

if (isMainThread) {
  const [dir = '.', n = '8', seasons = '12', list = 'parado,básico,dedicado', set = '{}', tag = 'b', flags = ''] = process.argv.slice(2);
  const opt = Object.fromEntries(flags.split(',').filter(Boolean).map((f) => [f, true]));
  const profiles = list.split(',');
  const jobs = [];
  for (let i = 0; i < Number(n); i++) for (const profile of profiles) jobs.push({ profile, seed: `${tag}${i}`, seasons: Number(seasons), fall: !!opt.queda, transplant: opt.transplante && profile === profiles[0] ? profiles.slice(1) : [] });
  const out = Object.fromEntries(profiles.map((p) => [p, []]));
  const t0 = Date.now();
  await Promise.all([0, 1].map(() => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { dir: path.resolve(dir), set: JSON.parse(set), temple: !!opt.templo } });
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); resolve(); } };
    w.on('message', (m) => { if (m.profile) out[m.profile].push(m.c); next(); });
    w.on('error', reject);
  })));

  const line = (cells) => (opt.md ? `| ${cells.join(' | ')} |` : cells.join(' | '));
  const head = (cells) => { console.log(line(cells)); if (opt.md) console.log(line(cells.map(() => '---'))); };
  const wr = (rows) => pct(sum(rows.map((r) => r.w)), sum(rows.map((r) => r.w + r.d + r.l)), 1);
  console.log(`${opt.md ? '### ' : '# '}Painel ${dir}: ${n} campanhas x ${seasons} temporadas, set=${set}, semente ${tag} (${((Date.now() - t0) / 1000).toFixed(0)} s)\n`);

  // ---------- 1. por perfil ----------
  console.log(`${opt.md ? '**' : ''}Por perfil${opt.md ? '**' : ''} (bate-volta = rebaixado na 1ª temporada depois de um acesso; volta = temporadas até recuperar a divisão perdida)\n`);
  head(['perfil', 'divisão final', 'temp. por acesso', 'vitórias', 'bate-volta (n)', 'quedas', 'volta em até 2', 'volta em até 3', 'cai de novo antes de voltar', 'chega à Série A', 'no vermelho no fim', 'vaquinhas (maior)']);
  for (const p of profiles) {
    const camps = out[p];
    const rows = camps.flatMap((c) => c.rows);
    const fresh = rows.filter((r) => r.fresh);
    const ups = rows.filter((r) => r.up).length;
    const open = rows.filter((r) => r.div < 5).length;
    const falls = camps.flatMap((c) => c.rows.map((r, i) => {
      if (!r.down || i + 4 >= c.rows.length) return null;
      const back = c.rows.findIndex((x, j) => j > i && x.div >= r.div);
      const again = c.rows.findIndex((x, j) => j > i && x.down);
      return { back: back < 0 ? 99 : back - i - 1, again: again >= 0 && (back < 0 || again < back) };
    }).filter(Boolean));
    const arrived = camps.filter((c) => c.rows.some((r) => r.div === 5)).length;
    const bail = rows.filter((r) => r.bailout > 0);
    console.log(line([p, avg(camps.map((c) => c.final)).toFixed(2), ups ? (open / ups).toFixed(2) : '-', wr(rows),
      `${pct(fresh.filter((r) => r.down).length, fresh.length, 1)} (${fresh.length})`, rows.filter((r) => r.down).length,
      `${pct(falls.filter((f) => f.back <= 2).length, falls.length)} (${falls.length})`, pct(falls.filter((f) => f.back <= 3).length, falls.length),
      pct(falls.filter((f) => f.again).length, falls.length), `${arrived}/${camps.length}`, `${camps.filter((c) => c.rows.at(-1).money < 0).length}/${camps.length}`,
      `${bail.length} (${money(Math.max(0, ...bail.map((r) => r.bailout)))})`]));
  }

  // ---------- duração da campanha ----------
  console.log(`\n${opt.md ? '**' : ''}Duração da campanha${opt.md ? '**' : ''} (mediana entre as campanhas que chegaram lá; rodadas = jogos do seu time desde a fundação; ligas de 8, 10, 12, 14, 16 e 18 times: 14, 18, 22, 26, 30 e 34 rodadas por temporada)\n`);
  head(['perfil', 'chega à Série A', 'temporada', 'rodadas', '1º título da Série A', 'temporada', 'rodadas', opt.templo ? 'começa o Templo' : 'Templo (lote sem a chave)', 'temporada', 'rodadas']);
  for (const p of profiles) {
    const camps = out[p];
    const cell = (key) => { const l = camps.map((c) => c.marks[key]).filter(Boolean); return [`${l.length}/${camps.length}`, l.length ? median(l.map((m) => m.season)) : '-', l.length ? median(l.map((m) => m.rounds)) : '-']; };
    console.log(line([p, ...cell('top'), ...cell('title'), ...cell('temple')]));
  }

  // ---------- 2. por perfil e divisão ----------
  console.log(`\n${opt.md ? '**' : ''}Por perfil e divisão${opt.md ? '**' : ''} (1º ano = temporada seguinte a um acesso; posição relativa: 0 = 1º, 1 = último; folha/receita sem venda de jogador; "aperto" = menor humor da torcida, menor confiança e menor moral média na temporada)\n`);
  head(['perfil', 'divisão', 'temp.', 'vitórias', 'sobe', 'cai', '1º ano: n', '1º ano: vitórias', '1º ano: posição', '1º ano: posição rel.', 'bate-volta', '1º ano: força vs liga (chegada → média)', 'força vs liga', 'caixa mediano no fim', 'no vermelho', 'folha/receita', 'elenco', 'aperto (humor, conf., moral)']);
  for (const p of profiles) {
    const rows = out[p].flatMap((c) => c.rows);
    for (let d = 0; d < 6; d++) {
      const l = rows.filter((r) => r.div === d);
      if (!l.length) continue;
      const f = l.filter((r) => r.fresh);
      console.log(line([p, DIVS[d], l.length, wr(l), pct(l.filter((r) => r.up).length, l.length), pct(l.filter((r) => r.down).length, l.length),
        f.length, f.length ? wr(f) : '-', f.length ? `${avg(f.map((r) => r.pos)).toFixed(1)}/${l[0].teams}` : '-', f.length ? avg(f.map((r) => (r.pos - 1) / (r.teams - 1))).toFixed(2) : '-',
        f.length ? pct(f.filter((r) => r.down).length, f.length) : '-', f.length ? `${avg(f.map((r) => r.gap0)).toFixed(1)} → ${avg(f.map((r) => r.gap)).toFixed(1)}` : '-', avg(l.map((r) => r.gap)).toFixed(1), money(median(l.map((r) => r.money))),
        pct(l.filter((r) => r.money < 0).length, l.length), (sum(l.map((r) => r.wages)) / (sum(l.map((r) => r.revenue)) || 1)).toFixed(2), avg(l.map((r) => r.squad)).toFixed(1),
        `${avg(l.map((r) => r.moodMin)).toFixed(0)}, ${avg(l.map((r) => r.confMin)).toFixed(0)}, ${avg(l.map((r) => r.moraleMin)).toFixed(0)}`]));
    }
  }

  // ---------- 3. transplante ----------
  if (opt.transplante) {
    const first = profiles[0];
    const all = out[first].flatMap((c) => c.transplants);
    console.log(`\n${opt.md ? '**' : ''}Transplante${opt.md ? '**' : ''}: clube do ${first} no dia do acesso, 1ª temporada na divisão nova jogada por cada perfil (mesmo elenco, mesma liga)\n`);
    head(['divisão nova', 'perfil', 'n', 'bate-volta', 'posição', 'posição rel.', 'vitórias', 'sobe de novo', 'força vs liga (chegada → média)', 'semanas com contratação']);
    for (let d = 1; d < 6; d++) {
      for (const p of profiles) {
        const l = p === first ? out[first].flatMap((c) => c.rows).filter((r) => r.fresh && r.div === d) : all.filter((t) => t.div === d && t.profile === p);
        if (!l.length) continue;
        console.log(line([DIVS[d], p, l.length, pct(l.filter((r) => r.down).length, l.length), `${avg(l.map((r) => r.pos)).toFixed(1)}/${l[0].teams}`,
          avg(l.map((r) => (r.pos - 1) / (r.teams - 1))).toFixed(2), wr(l), pct(l.filter((r) => r.up).length, l.length),
          `${avg(l.map((r) => r.gap0)).toFixed(1)} → ${avg(l.map((r) => r.gap)).toFixed(1)}`, avg(l.map((r) => r.bought)).toFixed(1)]));
      }
    }
  }

  // ---------- espiral ----------
  if (opt.queda) {
    console.log(`\n${opt.md ? '**' : ''}Teste da espiral${opt.md ? '**' : ''}: uma temporada perdendo quase tudo (rivais com 14 pontos a mais), queda, e 3 temporadas para se recuperar\n`);
    head(['perfil', 'divisão perdida', 'quedas forçadas', 'vitórias no ano da queda', 'menor moral, humor e confiança no ano da queda', 'volta em 1', 'volta em até 2', 'volta em até 3', 'cai de novo', 'caixa mínimo depois (mediana)', 'termina no vermelho', 'vitórias no ano seguinte']);
    for (const p of profiles) {
      const all = out[p].flatMap((c) => c.falls);
      for (let d = 1; d < 6; d++) {
        const l = all.filter((f) => f.div === d);
        if (!l.length) continue;
        console.log(line([p, DIVS[d], l.length, pct(sum(l.map((f) => f.w)), sum(l.map((f) => f.games)), 0), `${avg(l.map((f) => f.moraleMin)).toFixed(0)}, ${avg(l.map((f) => f.moodMin)).toFixed(0)}, ${avg(l.map((f) => f.confMin)).toFixed(0)}`,
          pct(l.filter((f) => f.back === 1).length, l.length), pct(l.filter((f) => f.back <= 2).length, l.length), pct(l.filter((f) => f.back <= 3).length, l.length), pct(l.filter((f) => f.again).length, l.length),
          money(median(l.map((f) => f.cashMin))), pct(l.filter((f) => f.cashEnd < 0).length, l.length), pct(sum(l.map((f) => f.nextW)), sum(l.map((f) => f.nextGames)), 0)]));
      }
    }
  }

  // ---------- 4. trilha ----------
  if (opt.trilha) {
    for (const p of profiles) {
      console.log(`\n${opt.md ? '**' : ''}Trilha do ${p}${opt.md ? '**' : ''} (média das campanhas; dinheiro por temporada)\n`);
      head(['temp.', 'divisão', 'posição', 'campeão', 'força do time', 'folha', 'receita', 'folha/receita', 'caixa mediano', 'caixa mínimo', 'elenco', 'vaquinha']);
      for (let i = 0; i < Number(seasons); i++) {
        const l = out[p].map((c) => c.rows[i]);
        console.log(line([i + 1, avg(l.map((r) => r.div)).toFixed(1), avg(l.map((r) => r.pos)).toFixed(1), pct(l.filter((r) => r.champion).length, l.length), avg(l.map((r) => r.paper)).toFixed(0),
          money(avg(l.map((r) => r.wages))), money(avg(l.map((r) => r.revenue))), (sum(l.map((r) => r.wages)) / (sum(l.map((r) => r.revenue)) || 1)).toFixed(2),
          money(median(l.map((r) => r.money))), money(Math.min(...l.map((r) => r.money))), avg(l.map((r) => r.squad)).toFixed(1), money(Math.max(0, ...l.map((r) => r.bailout)))]));
      }
      const top = out[p].flatMap((c) => { let k = 0; return c.rows.filter((r) => r.div === 5).map((r) => ({ ...r, year: ++k })); });
      if (top.length) {
        console.log(`\nSérie A do ${p}, por tempo de casa:`);
        head(['anos na Série A', 'temp.', 'campeão', 'posição', 'cai', 'folha/receita', 'caixa mediano', 'no vermelho', 'elenco', 'força vs liga']);
        for (const [label, a, b] of [['1 a 3', 1, 3], ['4 a 9', 4, 9], ['10 ou mais', 10, 99]]) {
          const l = top.filter((r) => r.year >= a && r.year <= b);
          if (!l.length) continue;
          console.log(line([label, l.length, pct(l.filter((r) => r.champion).length, l.length), avg(l.map((r) => r.pos)).toFixed(1), pct(l.filter((r) => r.down).length, l.length),
            (sum(l.map((r) => r.wages)) / (sum(l.map((r) => r.revenue)) || 1)).toFixed(2), money(median(l.map((r) => r.money))), pct(l.filter((r) => r.money < 0).length, l.length),
            avg(l.map((r) => r.squad)).toFixed(1), avg(l.map((r) => r.gap)).toFixed(1)]));
        }
      }
    }
  }
} else {
  const { dir, set, temple } = workerData;
  const C = await import(`file://${dir}/js/sim/constants.js`);
  for (const [k, v] of Object.entries(set)) { if (typeof v === 'object' && C[k]) Object.assign(C[k], v); else C.LIFE[k] = v; }
  const sim = await import(`file://${dir}/js/sim/index.js`);
  if (temple) (await import(`file://${dir}/js/sim/buildings.js`)).BUILDINGS.stadium.open = 6;
  const { MANAGERS } = await import(`file://${dir}/tests/managers.mjs`);
  const paper = (s) => avg(sim.slotPositions(s.lineup.formation).map((_, i) => sim.playerById(s, s.lineup.starters[i])?.ovr ?? 0));
  const league = (s) => avg(s.teams.filter((t) => !t.isPlayer).map((t) => (t.atk + t.mid + t.def) / 3));
  const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

  // Joga a temporada em andamento até o fim e devolve a linha dela; não vira a temporada.
  function playSeason(s, boss, label) {
    const row = { div: s.season.division, teams: s.teams.length, w: 0, d: 0, l: 0, gap: 0, gap0: paper(s) - league(s), bought: 0, paper: 0, wages: 0, revenue: 0, cost: 0, invest: 0, bailout: 0, moodMin: 100, confMin: 100, moraleMin: 100, debtWeeks: 0, lossRun: 0 };
    let rounds = 0;
    let run = 0;
    while (!s.season.over) {
      const r = boss.week(s);
      if (!r.ok) throw new Error(`travou (${label}): ${r.reason}`);
      row['wdl'['WDL'.indexOf(r.report.result)]] += 1;
      run = r.report.result === 'L' ? run + 1 : 0;
      row.lossRun = Math.max(row.lossRun, run);
      row.gap += paper(s) - league(s);
      row.paper += paper(s);
      const { income, expense } = r.report.week;
      row.wages += expense.wages;
      row.revenue += total(income) - income.sales;
      row.cost += expense.wages + expense.upkeep + expense.fines + expense.misc;
      row.invest += expense.construction + expense.signings - income.sales;
      row.bought += r.report.week.expense.signings > 0 ? 1 : 0;      // semanas com contratação
      for (const text of r.report.lines) { const m = /^Vaquinha da torcida cobre R\$ ([\d.]+)/.exec(text); if (m) row.bailout += Number(m[1].replaceAll('.', '')); }
      row.moodMin = Math.min(row.moodMin, s.club.fansMood);
      row.confMin = Math.min(row.confMin, s.board.confidence);
      row.moraleMin = Math.min(row.moraleMin, avg(s.squad.map((p) => p.morale)));
      if (s.club.money < 0) row.debtWeeks += 1;
      rounds += 1;
    }
    row.gap /= rounds;
    row.paper /= rounds;
    const { summary } = s.season;
    row.revenue += summary.prize;
    Object.assign(row, { pos: summary.position, up: summary.promoted, down: summary.relegated, champion: summary.champion, money: s.club.money, squad: s.squad.filter((p) => !p.temp).length, rounds });
    return row;
  }

  // Espiral: cópia do clube, uma temporada com os rivais 14 pontos mais fortes (queda certa) e 3 temporadas de recuperação.
  function forcedFall(s0, boss, label) {
    const s = structuredClone(s0);
    const div = s.season.division;
    for (const t of s.teams) if (!t.isPlayer) for (const k of ['atk', 'mid', 'def']) t[k] = Math.min(97, t[k] + 14);
    const bad = playSeason(s, boss, `${label}, queda`);
    if (!bad.down) return null;
    const f = { div, w: bad.w, games: bad.rounds, moraleMin: bad.moraleMin, moodMin: bad.moodMin, confMin: bad.confMin, back: 99, again: false, cashMin: s.club.money, cashEnd: 0, nextW: 0, nextGames: 0 };
    for (let k = 1; k <= 3; k++) {
      boss.turn?.(s);
      sim.startNextSeason(s);
      if (s.season.division >= div) { f.back = k - 1; break; }
      const row = playSeason(s, boss, `${label}, volta ${k}`);
      if (k === 1) { f.nextW = row.w; f.nextGames = row.rounds; }
      f.cashMin = Math.min(f.cashMin, s.club.money);
      if (row.down) { f.again = true; break; }
      if (row.up) { f.back = k; break; }
    }
    f.cashEnd = s.club.money;
    return f;
  }

  function campaign({ profile, seed, seasons, transplant, fall }) {
    const boss = MANAGERS[profile];
    const s = sim.newGame({ clubName: 'Lote FC', seed });
    const c = { rows: [], transplants: [], marks: {}, falls: [] };
    let fresh = false;
    let fallen = false;
    let played = 0;
    for (let n = 0; n < seasons; n++) {
      if (s.season.division === 5) c.marks.top ??= { season: n + 1, rounds: played };
      if (fall && (n === 3 || n === 6) && s.season.division >= 1) { const f = forcedFall(s, boss, `${profile}, ${seed}`); if (f) c.falls.push(f); }
      if (fresh) for (const other of transplant) {
        const copy = structuredClone(s);
        const row = playSeason(copy, MANAGERS[other], `${other} no clube do ${profile}, ${seed}`);
        c.transplants.push({ profile: other, div: row.div, teams: row.teams, pos: row.pos, up: row.up, down: row.down, w: row.w, d: row.d, l: row.l, gap: row.gap, gap0: row.gap0, bought: row.bought });
      }
      const row = playSeason(s, boss, `${profile}, ${seed}`);
      Object.assign(row, { fresh, fallen });
      played += row.rounds;
      if (row.div === 5 && row.champion) c.marks.title ??= { season: n + 1, rounds: played };
      const st = s.buildings.stadium;
      if (st.level === 6 || (st.level === 5 && st.buildWeeksLeft > 0)) c.marks.temple ??= { season: n + 1, rounds: played };
      row.stadium = st.level;
      c.rows.push(row);
      boss.turn?.(s);
      sim.startNextSeason(s);
      fresh = row.up;
      fallen = row.down;
    }
    c.final = s.season.division;
    return c;
  }
  parentPort.on('message', (job) => parentPort.postMessage({ profile: job.profile, c: campaign(job) }));
  parentPort.postMessage({});
}
