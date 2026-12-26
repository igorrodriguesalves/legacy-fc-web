// Quais manchetes voltam numa temporada (mesma conta de tests/press-text.test.mjs:82)
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { pressFeed } = await import(pathToFileURL(root + '/js/sim/press.js').href);
const { clubAt, playRound } = await import(pathToFileURL(root + '/tests/press-harness.mjs').href);
for (const [d, seed] of [[0, 'l1'], [2, 'l2'], [3, 'x3'], [4, 'x4'], [5, 'l3'], [5, 'l4'], [5, 'l5']]) {
  const s = clubAt(d, seed), seen = new Map(), ids = new Set(), rep = {}; let total = 0, again = 0;
  while (!s.season.over) { playRound(s); for (const x of pressFeed(s).filter((y) => !ids.has(y.id))) { ids.add(x.id); total++; if (seen.has(x.title)) { again++; const k = `${x.kind || x.type || '?'} | ${x.title}`; rep[k] = (rep[k] || 0) + 1; } seen.set(x.title, s.season.round); } }
  console.log(`divisão ${d} (${seed}): ${s.season.totalRounds} rodadas, ${again} de ${total} = ${(100 * again / total).toFixed(1)}%`);
  if (d === 5 && seed === 'l3') { const kinds = {}; for (const [k, n] of Object.entries(rep)) { const kind = k.split(' | ')[0]; kinds[kind] = (kinds[kind] || 0) + n; } console.log('  por tipo:', JSON.stringify(kinds)); for (const [k, n] of Object.entries(rep).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`   ${n + 1}× ${k}`); }
}
