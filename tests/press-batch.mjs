// Lote da imprensa: node tests/press-batch.mjs [clubes por divisão=8] [temporadas=2]
// Mede frequências e saldos num clube do tamanho natural de cada divisão, com oito jeitos de tratar a imprensa.
import * as sim from '../js/sim/index.js';
import * as press from '../js/sim/press.js';
import { createRng, int } from '../js/sim/rng.js';
import { clubAt, nextSeason, playRound } from './press-harness.mjs';

const runs = Number(process.argv[2] ?? 8);
const seasons = Number(process.argv[3] ?? 2);
const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const has = (q, tone) => q.answers.find((a) => a.tone === tone);
const room = (s, choose) => { for (const q of press.conferenceInfo(s)?.questions ?? []) if (!q.answered) press.answerPress(s, q.id, choose(q).id); };

// Quem responde sempre igual usa o tom preferido quando ele existe.
const always = (...tones) => (s) => room(s, (q) => tones.map((t) => has(q, t)).find(Boolean) ?? q.answers[0]);
export const STYLES = {
  ausente: () => {},
  sorteio: (s, luck) => {
    room(s, (q) => q.answers[int(luck, 0, 2)]);
    for (const r of press.rumorMill(s)) if (r.options.length) press.answerRumor(s, r.id, r.options[int(luck, 0, 2)].id);
    if (press.tvOffer(s)) press.respondTv(s, int(luck, 0, 1) === 1);
  },
  manso: always('humilde', 'franco', 'blindar'),
  'torcida+': always('provocar', 'juiz', 'cobrar', 'reforco', 'expor'),
  'elenco+': always('blindar', 'elogiar', 'bancar', 'confiante'),
  'tudo aceito': (s) => { if (press.tvOffer(s)) press.respondTv(s, true); if (press.pressActions(s).openTraining.ok) press.openTraining(s); for (const o of s.press.outlets) press.giveExclusive(s, o.id); },
  silêncio: (s) => { if (press.pressActions(s).silence.ok) press.setSilence(s, 3); },
};

export function campaign(division, seed, style) {
  const s = clubAt(division, seed);
  const luck = createRng(`imprensa${seed}`);
  const t = { games: 0, stories: 0, rooms: 0, rumors: 0, tv: 0, pressure: [], hype: [], mood: [], board: [], morale: [], stance: [], cash: 0, gate: 0, edge: [], touch: [], pts: 0, wear: [] };
  const ids = new Set(s.press.feed.map((x) => x.id));
  for (let n = 0; n < seasons; n++) {
    while (!s.season.over) {
      s.club.money = Math.max(s.club.money, 1e6 * (division + 1));
      for (const o of s.offers.slice()) sim.respondOffer(s, o.id, false);
      const look = () => ({ mood: s.club.fansMood, board: s.board.confidence, morale: avg(s.squad.map((p) => p.morale)), cash: s.club.money });
      const sum = { mood: 0, board: 0, morale: 0, cash: 0 };
      const since = (a) => { const b = look(); for (const k of Object.keys(sum)) sum[k] += b[k] - a[k]; };
      if (s.pendingEvent) for (const o of [1, 0]) if (sim.resolveEvent(s, o).ok) break;
      if (press.conferenceInfo(s)) t.rooms += 1;
      if (press.tvOffer(s)) t.tv += 1;
      const seen = new Set(s.press.rumors.map((r) => r.id));
      const a = look();
      STYLES[style](s, luck);
      since(a);
      const { opponent } = sim.nextFixture(s);
      t.edge.push(press.pressEdge(s, opponent.id).points);
      const live = press.pressTvGate(s, s.season.round);
      const { report } = playRound(s);
      for (const line of s.sim.press.week.effects) {
        const m = /^(Humor da torcida|Confiança da diretoria|Moral do elenco) ([+-])(\d+(?:,\d+)?)/.exec(line);
        if (m) sum[{ H: 'mood', C: 'board', M: 'morale' }[m[1][0]]] += Number(m[2] + m[3].replace(',', '.'));
      }
      if (live < 1) sum.cash -= report.week.income.tickets * (1 / live - 1);
      t.gate += report.week.income.tickets;
      t.mood.push(sum.mood); t.board.push(sum.board); t.morale.push(sum.morale); t.cash += sum.cash;
      t.touch.push(Math.abs(sum.mood));
      t.games += 1;
      t.pts += { W: 3, D: 1, L: 0 }[report.result];
      for (const x of s.press.feed) if (!ids.has(x.id)) { ids.add(x.id); t.stories += 1; }
      t.rumors += s.press.rumors.filter((r) => !seen.has(r.id)).length;
      t.pressure.push(s.press.pressure); t.hype.push(s.press.hype); t.stance.push(avg(s.press.outlets.map((o) => o.stance)));
      t.wear.push(s.club.fansMood);
    }
    // Fica na divisão: aqui só a imprensa está em teste.
    Object.assign(s.season.summary, { promoted: false, relegated: false });
    nextSeason(s);
  }
  return t;
}

const f1 = (v, n = 1) => v.toFixed(n).replace('.', ',').replace(/^-(0,0+)$/, '$1');
const head = ['', 'matérias', 'coletiva', 'boato', 'TV', 'pressão', '>=60', 'badal.', 'humor/sem', '|humor|', 'conf./sem', 'moral/sem', 'caixa %', 'simpatia', 'rival+', 'humor méd', 'pontos'];
function row(name, list) {
  const all = (k) => list.flatMap((t) => t[k]);
  const sum = (k) => list.reduce((n, t) => n + t[k], 0);
  const g = sum('games');
  return [name, f1(sum('stories') / g), f1(sum('rooms') / g, 2), f1(sum('rumors') / g, 2), f1(sum('tv') / g, 2), f1(avg(all('pressure'))), `${Math.round(100 * avg(all('pressure').map((p) => (p >= 60 ? 1 : 0))))}%`, f1(avg(all('hype'))),
    f1(avg(all('mood')), 2), f1(avg(all('touch')), 2), f1(avg(all('board')), 2), f1(avg(all('morale')), 2), f1((100 * sum('cash')) / Math.max(1, sum('gate')), 1), f1(avg(all('stance'))), f1(avg(all('edge')), 2), f1(avg(all('wear'))), f1(sum('pts') / g, 2)];
}
if (process.argv[1]?.endsWith('press-batch.mjs') && !process.env.NODE_TEST_CONTEXT) {      // node --test tests/press*.mjs não roda o lote
  const print = (r) => console.log(r.map((c, i) => String(c).padStart(i ? 9 : 0).padEnd(i ? 9 : 13)).join(' '));
  print(head);
  for (let d = 0; d < 6; d++) print(row(sim.DIVISIONS[d].name, Array.from({ length: runs }, (_, i) => campaign(d, `lote${d}:${i}`, 'ausente'))));
  console.log('\nJeitos de tratar a imprensa (Série C)');
  for (const style of Object.keys(STYLES)) print(row(style, Array.from({ length: runs * 2 }, (_, i) => campaign(3, `jeito:${i}`, style))));
}
