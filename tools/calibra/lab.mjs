// Medidor: node lab.mjs dir n perfis '{"LIFE":…}' [semente]  → pontos reais, pontos esperados e componentes
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';
const avg = (l) => l.reduce((s, v) => s + v, 0) / (l.length || 1);
const sd = (l) => { const m = avg(l); return Math.sqrt(avg(l.map((x) => (x - m) ** 2)) * l.length / Math.max(1, l.length - 1)); };
const se = (l) => sd(l) / Math.sqrt(l.length);

if (isMainThread) {
  const [dir, n, list, set = '{}', tag = 'b', cores = '2'] = process.argv.slice(2);
  const profiles = list.split(',');
  const seeds = Array.from({ length: Number(n) }, (_, i) => `${tag}${i}`);
  const jobs = [];
  const chunk = 8;
  for (let i = 0; i < seeds.length; i += chunk) for (const p of profiles) jobs.push({ profile: p, seeds: seeds.slice(i, i + chunk) });
  const out = Object.fromEntries(profiles.map((p) => [p, {}]));
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Number(cores) }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { dir: path.resolve(dir), set: JSON.parse(set) } });
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); resolve(); } };
    w.on('message', (m) => { if (m.profile) for (const [seed, r] of m.rows) out[m.profile][seed] = r; next(); });
    w.on('error', reject);
  })));
  const ref = out[profiles[0]];
  const base = out['básico'];
  const cols = Object.keys(ref[seeds[0]]).filter((k) => !['pts', 'x', 'w'].includes(k));
  console.log(`# ${dir} n=${n} set=${set} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  console.log(['perfil', 'pts', 'xPts', 'vit%', `perda xPts vs ${profiles[0]}`, 'perda pts', base ? '% do ganho (x|real)' : '', ...cols].join(' | '));
  const get = (p, k) => seeds.map((s) => out[p][s][k]);
  const gainX = base ? avg(get(profiles[0], 'x')) - avg(get('básico', 'x')) : 0;
  const gainP = base ? avg(get(profiles[0], 'pts')) - avg(get('básico', 'pts')) : 0;
  for (const p of profiles) {
    const dx = seeds.map((s) => ref[s].x - out[p][s].x);
    const dp = seeds.map((s) => ref[s].pts - out[p][s].pts);
    console.log([p.padEnd(20), avg(get(p, 'pts')).toFixed(3), avg(get(p, 'x')).toFixed(3), (100 * avg(get(p, 'w'))).toFixed(1),
      `${avg(dx).toFixed(3)}±${se(dx).toFixed(3)}`, `${avg(dp).toFixed(3)}±${se(dp).toFixed(3)}`, base ? `${(100 * avg(dx) / gainX).toFixed(0)}% | ${(100 * avg(dp) / gainP).toFixed(0)}%` : '',
      ...cols.map((k) => avg(get(p, k)).toFixed(k === 'chem' || k === 'mor' || k === 'e0' || k === 'e1' || k === 'sh' ? 1 : 2))].join(' | '));
  }
} else {
  const { dir, set } = workerData;
  const C = await import(`file://${dir}/js/sim/constants.js`);
  const LAB = { n: 22, gym: 1, ...(set.lab ?? {}) };
  delete set.lab;
  for (const [k, v] of Object.entries(set)) { if (typeof v === 'object' && C[k]) Object.assign(C[k], v); else C.LIFE[k] = v; }
  const sim = await import(`file://${dir}/js/sim/index.js`);
  const { MANAGERS } = await import(`file://${dir}/tests/managers.mjs`);
  const { makeDedicated } = await import(`file://${dir}/tests/managers.mjs`);
  // Perfis montados na hora: t:estilo.pressão.linha.ritmo | papo:opção | fala:pre.half | care:n
  const boss = (name) => {
    if (MANAGERS[name]) return MANAGERS[name];
    const [kind, arg] = name.split(':');
    const [a, b, c, d] = arg.split('.');
    return MANAGERS[name] = kind === 't' ? makeDedicated({ tactics: true }, { tactic: { style: a, pressing: b, line: c, tempo: d } })
      : kind === 'papo' ? makeDedicated({}, { talk: arg }) : kind === 'fala' ? makeDedicated({}, { speech: { pre: a, half: b } })
        : kind === 'care' ? makeDedicated({}, { care: Number(arg) }) : kind === 'form' ? makeDedicated({}, { formation: arg }) : null;
  };
  const { paper } = await import(`file://${dir}/tests/campaign.mjs`);
  const { createPlayer } = await import(`file://${dir}/js/sim/players.js`);
  const { MATCH } = C;
  // Banco de campanha: elenco de 22, reservas 3 a 5 pontos abaixo dos titulares da posição.
  function bench(s) {
    const need = { GK: 1, ...sim.FORMATIONS[s.lineup.formation] };
    for (const [pos, extra] of [['GK', 1], ['DEF', 3], ['MID', 3], ['ATT', 3]]) {
      const list = () => s.squad.filter((p) => p.pos === pos).sort((a, b) => b.ovr - a.ovr);
      const top = Math.round(avg(list().slice(0, need[pos]).map((p) => p.ovr)));
      for (let k = 0; k < extra; k++) {
        const p = list()[need[pos] + k];
        const ovr = top - 3 - k;
        if (p) { if (p.ovr < ovr) { p.ovr = ovr; p.pot = Math.max(p.pot, ovr); } } else createAdd(s, pos, ovr, k);
      }
    }
  }
  function createAdd(s, pos, ovr, k) {
    const p = createPlayer(s, { name: `Reserva ${pos} ${k}`, nick: `Reserva ${pos}${k}`, age: 24 + k, pos, ovr, pot: ovr + 2 });
    s.squad.push(p);
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let xg = [0, 0];
  let diff = [0, 0, 0, 0];
  globalThis.__xg = (sides) => {
    const [h, a] = sides;
    const pH = clamp(0.5 + MATCH.home * 0.3 + (h.mid - a.mid) * MATCH.midfieldSlope, 0.22, 0.78);
    for (const s of [0, 1]) {
      const d = sides[s].atk - sides[1 - s].def;
      const ch = clamp(MATCH.chance * Math.exp(MATCH.chanceSlope * d) * (s ? 1 - MATCH.home : 1 + MATCH.home), 0.06, 0.7);
      const g = clamp(MATCH.conversion * Math.exp(MATCH.goalSlope * d), 0.08, 0.65);
      xg[s] += (s ? 1 - pH : pH) * ((1 - MATCH.foul) * ch * MATCH.onTarget * g + MATCH.foul * MATCH.penalty * MATCH.penaltyGoal);
    }
  };
  const pois = (l) => { const o = [Math.exp(-l)]; for (let k = 1; k < 12; k++) o.push(o[k - 1] * l / k); return o; };
  const expect = (mine, theirs) => { const [p, q] = [pois(mine), pois(theirs)]; let r = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) r += p[i] * q[j] * (i > j ? 3 : i === j ? 1 : 0); return r; };
  const league = (s) => avg(s.teams.filter((t) => !t.isPlayer).map((t) => (t.atk + t.mid + t.def) / 3));
  function season(profile, seed) {
    const s = sim.newGame({ clubName: 'Lab FC', seed });
    MANAGERS.parado.week(s);
    s.season.division = 2;
    s.season.over = true;
    s.season.summary = { position: 2, promoted: true, relegated: false, prize: 1 };
    sim.startNextSeason(s);
    const shift = Math.round(league(s) - paper(s));
    for (const p of s.squad) { p.ovr = Math.min(95, p.ovr + shift); p.pot = Math.max(p.pot, p.ovr); }
    if (LAB.n > 17) {
      bench(s);
      const need = { GK: 1, ...sim.FORMATIONS[s.lineup.formation] };
      const tops = Object.entries(need).flatMap(([pos, n]) => s.squad.filter((p) => p.pos === pos).sort((a, b) => b.ovr - a.ovr).slice(0, n).map((p) => p.ovr));
      const again = Math.round(league(s) - avg(tops));
      for (const p of s.squad) { p.ovr = Math.min(95, p.ovr + again); p.pot = Math.max(p.pot, p.ovr); }
    }
    for (const p of s.squad) p.contract.seasons = 3;
    s.buildings.gym.level = LAB.gym;
    s.market.listings = [];
    const r = { pts: 0, x: 0, w: 0, chem: 0, mor: 0, e0: 0, e1: 0, sh: 0, paper: 0, hurt: 0, subs: 0, swaps: 0, n: s.squad.length };
    let last = null;
    while (!s.season.over) {
      s.market.listings = [];
      s.club.money = 1;
      s.offers = [];
      xg = [0, 0];
      const fx = sim.nextFixture(s);
      const { energy } = { energy: Object.fromEntries(s.squad.map((p) => [p.id, p.energy])) };
      const apps = Object.fromEntries(s.squad.map((p) => [p.id, p.apps]));
      const hurtBefore = s.squad.filter((p) => p.injuredWeeks > 0 || p.suspended > 0).length;
      const mins = Object.fromEntries(s.squad.map((p) => [p.id, p.minutes]));
      const o = boss(profile).week(s);
      if (!o.ok) throw new Error(`travou (${profile}, ${seed}): ${o.reason}`);
      const eleven = s.lineup.starters.map((id) => sim.playerById(s, id)).filter(Boolean);
      const field = eleven.filter((p) => p.pos !== 'GK');
      r.pts += { W: 3, D: 1, L: 0 }[o.report.result];
      r.w += o.report.result === 'W';
      r.x += fx.isHome ? expect(xg[0], xg[1]) : expect(xg[1], xg[0]);
      r.chem += sim.chemistry(s).overall;
      r.mor += avg(eleven.map((p) => p.morale));
      r.e0 += avg(field.map((p) => energy[p.id] ?? 100));
      r.e1 += avg(field.map((p) => p.energy));
      r.sh += avg(eleven.map((p) => p.sharpness));
      r.paper += avg(eleven.map((p) => p.ovr)) - league(s);
      r.hurt += hurtBefore;
      r.subs += s.squad.filter((p) => p.apps > (apps[p.id] ?? 0)).length - 11;
      if (last) r.swaps += s.lineup.starters.filter((id) => !last.includes(id)).length;
      last = s.lineup.starters.slice();
    }
    for (const k of Object.keys(r)) if (k !== 'n') r[k] /= s.season.totalRounds;
    return r;
  }
  parentPort.on('message', ({ profile, seeds }) => parentPort.postMessage({ profile, rows: seeds.map((x) => [x, season(profile, x)]) }));
  parentPort.postMessage({});
}
