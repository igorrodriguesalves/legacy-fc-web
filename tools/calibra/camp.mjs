// node camp.mjs dir n temporadas perfis '{…}' [semente]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';
const avg = (l) => l.reduce((s, v) => s + v, 0) / (l.length || 1);
if (isMainThread) {
  const [dir, n, seasons, list, set = '{}', tag = 'b'] = process.argv.slice(2);
  const profiles = list.split(',');
  const jobs = [];
  for (let i = 0; i < Number(n); i++) for (const profile of profiles) jobs.push({ profile, seed: `${tag}${i}`, seasons: Number(seasons) });
  const out = Object.fromEntries(profiles.map((p) => [p, []]));
  const t0 = Date.now();
  await Promise.all([0, 1].map(() => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { dir: path.resolve(dir), set: JSON.parse(set) } });
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); resolve(); } };
    w.on('message', (m) => { if (m.profile) out[m.profile].push(m.c); next(); });
    w.on('error', reject);
  })));
  console.log(`# campanha ${dir} n=${n}x${seasons} set=${set} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  console.log('perfil | divisão final | temporadas por acesso | vitórias | vit. liga do seu tamanho (n) | gols/jogo | por divisão: temp., vit%, sobe%, cai%, força, entros., moral, energia');
  for (const p of profiles) {
    const rows = out[p].flatMap((c) => c.seasons);
    const own = rows.filter((r) => Math.abs(r.gap) <= 2.5);
    const wr = (l) => (100 * l.reduce((n, r) => n + r.w, 0) / (l.reduce((n, r) => n + r.w + r.d + r.l, 0) || 1)).toFixed(1);
    const open = rows.filter((r) => r.div < 5).length;
    const ups = rows.filter((r) => r.up).length;
    const divs = [0, 1, 2, 3, 4, 5].map((d) => rows.filter((r) => r.div === d)).map((l, d) => (l.length ? `D${d}[${l.length}t ${wr(l)}% ↑${(100 * l.filter((r) => r.up).length / l.length).toFixed(0)} ↓${(100 * l.filter((r) => r.down).length / l.length).toFixed(0)} f${avg(l.map((r) => r.gap)).toFixed(1)} e${avg(l.map((r) => r.chem)).toFixed(0)} m${avg(l.map((r) => r.morale)).toFixed(0)} en${avg(l.map((r) => r.energy)).toFixed(0)}]` : '')).filter(Boolean).join(' ');
    console.log([p.padEnd(18), avg(out[p].map((c) => c.final)).toFixed(2), ups ? (open / ups).toFixed(2) : '-', wr(rows), `${wr(own)} (${own.length})`, (out[p].reduce((n, c) => n + c.goals, 0) / out[p].reduce((n, c) => n + c.games, 0)).toFixed(2), divs].join(' | '));
  }
} else {
  const { dir, set } = workerData;
  const C = await import(`file://${dir}/js/sim/constants.js`);
  delete set.lab;
  for (const [k, v] of Object.entries(set)) { if (typeof v === 'object' && C[k]) Object.assign(C[k], v); else C.LIFE[k] = v; }
  const { campaign } = await import(`file://${dir}/tests/campaign.mjs`);
  parentPort.on('message', ({ profile, seed, seasons }) => parentPort.postMessage({ profile, c: campaign(profile, seed, seasons) }));
  parentPort.postMessage({});
}
