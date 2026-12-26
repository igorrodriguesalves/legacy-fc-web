// Lote da briga em campo: node tests/confusao-batch.mjs [clubes por divisão=10] [temporadas=6] [semente=c]
// Mede, no jogo real, quantas brigas e confusões saem por temporada, quem paga, o tamanho e o que acontece com o time depois.
import * as sim from '../js/sim/index.js';
import { createRng, int } from '../js/sim/rng.js';
import { clubIn, decide, kickOff, nextSeason, step, whistle } from './world-harness.mjs';

const runs = Number(process.argv[2] ?? 10);
const seasons = Number(process.argv[3] ?? 6);
const seed = process.argv[4] ?? 'c';
const pts = (d) => (d > 0 ? 3 : d === 0 ? 1 : 0);
const empty = () => ({ games: 0, seasons: 0, fights: 0, both: 0, mine: 0, theirs: 0, storms: 0, big: 0, all: 0, hot: 0, late: 0, others: 0, otherStorms: 0, brawl: 0, brawlDerby: 0, derbies: 0, short: 0,
  sizes: {}, kinds: {}, points: 0, after: 0, afterGames: 0, mineOut: 0, maxOut: 0, kids: 0, redNormal: 0, seasonsWith: 0, reds: 0 });

export function campaign(division, id, count, t = empty()) {
  const s = clubIn(division, id);
  const luck = createRng(`escolha${id}`);
  for (let n = 0; n < count; n++) {
    let tail = 0;
    let any = false;
    while (!s.season.over) {
      s.club.money = Math.max(s.club.money, 1e6 * (division + 1));
      if (s.pendingEvent) decide(s, int(luck, 0, s.pendingEvent.options.length - 1));
      for (const o of s.offers.slice()) sim.respondOffer(s, o.id, false);
      const out = s.squad.filter((p) => p.suspended > 0 && /confus/.test(p.suspendedFor ?? '')).length;
      t.maxOut = Math.max(t.maxOut, out);
      sim.autoLineup(s);
      if (s.squad.some((p) => p.temp)) { t.kids += 1; if (out) t.short += 1; }
      const m = kickOff(s);
      while (step(s));
      const me = m.isHome ? 0 : 1;
      const got = pts(m.score[me] - m.score[1 - me]);
      t.games += 1;
      t.points += got;
      if (tail > 0) { t.after += got; t.afterGames += 1; tail -= 1; }
      if (m.stakes.derby) t.derbies += 1;
      t.reds += m.events.filter((e) => e.type === 'red' && !/^fight/.test(e.kind)).length;
      for (const i of m.incidents) {
        if (i.kind === 'crowd:brawl') { t.brawl += 1; if (m.stakes.derby) t.brawlDerby += 1; any = true; }
        if (!i.kind.startsWith('fight:')) continue;
        any = true;
        const reds = i.cards.filter((c) => c.color === 'red');
        const mine = reds.filter((c) => (c.side === 'home') === m.isHome).length;
        if (i.kind === 'fight:final') {
          t.storms += 1; t.sizes[i.size] = (t.sizes[i.size] ?? 0) + 1; t.mineOut += mine; tail = 3;
          if (m.stakes.derby || m.stakes.decisive) t.hot += 1;
        } else {
          t.fights += 1; t.kinds[i.kind] = (t.kinds[i.kind] ?? 0) + 1; t.mine += mine; t.theirs += reds.length - mine;
          if (reds.length > 1) t.both += 1;
          if (i.minute >= 60) t.late += 1;
        }
      }
      whistle(s);
      for (const x of s.world.facts.fights) { t.others += 1; if (x.storm) t.otherStorms += 1; }
    }
    t.seasons += 1;
    if (any) t.seasonsWith += 1;
    Object.assign(s.season.summary, { promoted: false, relegated: false });
    nextSeason(s);
  }
  return t;
}

if (process.argv[1]?.endsWith('confusao-batch.mjs')) {
  const f = (v) => String(Math.round(v * 100) / 100).replace('.', ',').padStart(6);
  const all = empty();
  for (let d = 0; d < 6; d++) {
    const t = empty();
    for (let i = 0; i < runs; i++) campaign(d, `${seed}${d}-${i}`, seasons, t);
    const S = t.seasons;
    console.log(`divisão ${d}: brigas/temp ${f(t.fights / S)} (nos outros jogos ${f(t.others / S)}), confusões/temp ${f(t.storms / S)}, vermelhos comuns/temp ${f(t.reds / S)}, seus ${t.mine} x ${t.theirs} deles, os dois ${f(t.both / t.fights)}, depois dos 60 ${f(t.late / t.fights)}`);
    console.log(`           confusão em clássico ou decisão ${t.hot}/${t.storms}, tamanhos ${JSON.stringify(t.sizes)}, seus por confusão ${f(t.mineOut / t.storms)}, fora de uma vez ${t.maxOut}; pontos/jogo ${f(t.points / t.games)}, nos 3 seguintes ${f(t.after / t.afterGames)} (${t.afterGames}); garotos completando ${t.kids}, com gancho ${t.short}; briga de torcida/temp ${f(t.brawl / S)} (em clássico ${t.brawlDerby} de ${t.derbies}); temporada com alguma briga ${f(t.seasonsWith / S)}`);
    for (const k of Object.keys(all)) if (typeof all[k] === 'number') all[k] = k === 'maxOut' ? Math.max(all[k], t[k]) : all[k] + t[k];
    for (const o of ['sizes', 'kinds']) for (const [k, n] of Object.entries(t[o])) all[o][k] = (all[o][k] ?? 0) + n;
  }
  const S = all.seasons;
  console.log(`TOTAL ${S} temporadas, ${all.games} jogos: brigas ${f(all.fights / S)}/temp, outros jogos ${f(all.others / S)}, confusões ${f(all.storms / S)}/temp (1 a cada ${f(S / all.storms)}), clássico ou decisão ${f(all.hot / all.storms)}, tamanhos ${JSON.stringify(all.sizes)}, tipos ${JSON.stringify(all.kinds)}`);
  console.log(`      seus ${all.mine}, deles ${all.theirs}; pontos/jogo ${f(all.points / all.games)}, nos 3 jogos depois da confusão ${f(all.after / all.afterGames)}; briga de torcida ${f(all.brawl / S)}/temp`);
}
