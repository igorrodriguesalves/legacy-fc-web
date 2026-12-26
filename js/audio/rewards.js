// Recompensas: compara o clube antes e depois de cada comando e toca o que aconteceu (contrato 17).
// Regra da casa: som de ganho só para ganho de verdade. Semana no vermelho fecha a gaveta, não toca o sino.
import { clamp } from './dsp.js';

const list = (x) => (Array.isArray(x) ? x : []);
const works = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, b]) => [k, [b.level || 0, b.buildWeeksLeft || 0]]));

/** Retrato do que importa para o som. O estado muda no lugar, então guardar a referência não serve. */
export function digest(state, sim) {
  if (!state || !state.club || !state.season) return null;
  const { club, season, stats = {}, world, sponsors, match } = state;
  let pos = null;
  try { const id = sim && sim.playerTeam(state).id, row = sim && sim.leagueTable(state).find((r) => r.teamId === id); pos = row ? row.pos : null; } catch { /* sem tabela: sem placa */ }
  const deals = sponsors ? Object.values(sponsors.slots || {}).flat().filter(Boolean).map((d) => d.id) : [];
  return {
    club: club.name, season: season.number, round: season.round, over: !!season.over, end: season.summary || null, pos,
    money: club.money, wins: stats.wins || 0, draws: stats.draws || 0, losses: stats.losses || 0,
    match: !!match, net: list(state.finance && state.finance.history)[0]?.net ?? 0,
    players: Object.fromEntries(list(state.squad).filter((p) => !p.temp).map((p) => [p.id, [p.ovr, (p.contract && p.contract.seasons) || 0]])),
    works: { ...works(state.buildings), ...works(state.ventures) }, deals,
    calls: [...list(state.offers), ...list(sponsors && sponsors.offers)].map((o) => o.id),
    world: list(world && world.active).map((w) => w.id), campaigns: (state.members && state.members.campaigns) || 0,
  };
}
const fresh = (a, b) => b.some((x) => !a.includes(x));

export class Rewards {
  constructor(front, buzz) { this.front = front; this.buzz = buzz; this.seen = null; this.heard = null; this.finale = null; }

  /** O apito final já tocou a vinheta deste jogo: o fechamento da rodada não repete. */
  told(result) { this.heard = result; }

  /** Devolve true se tocou alguma coisa. prev ausente: usa o último retrato. prev igual a next: só tira o retrato. */
  commit(prev, next, sim) {
    const a = prev && prev !== next ? (prev.works ? prev : digest(prev, sim)) : this.seen, b = digest(next, sim);
    this.seen = b;
    if (!a || !b || prev === next || a.club !== b.club) { this.heard = null; return false; }
    if (b.season !== a.season) { this.finale = null; return !!this.front.play('up'); }
    if (b.round > a.round) return this.round(a, b);
    if (b.over && a.over && this.finale !== b.season) return this.end(b);
    return this.move(a, b);
  }

  /** Fechamento da rodada: resultado, contagem da renda, tabela e as notícias da semana. */
  round(a, b) {
    const f = this.front, result = b.wins > a.wins ? 'win' : b.losses > a.losses ? 'loss' : 'draw';
    let t = 0.3;
    if (this.heard !== result) {                                  // rodada simulada: rufo curto e o resultado
      t = Math.max(0.1, f.play('roll-short') * 0.72);
      const d = f.play(result, { dt: t });
      this.buzz(result);
      t += d ? d * (result === 'win' ? 0.68 : 0.62) : 0.2;
    }
    this.heard = null;
    const gain = b.net >= 0, n = clamp(Math.round(5 + 2 * Math.log10(Math.abs(b.net) + 10)), 7, 16);
    t += f.count(t, gain ? n : Math.round(n * 0.6), gain) + 0.02;
    t += f.play(!gain ? 'spend' : b.net > 0.15 * (Math.abs(a.money) + 1) ? 'cash-big' : 'cash', { dt: t }) * 0.62 + 0.08;
    const news = [];
    if (b.works.stadium && a.works.stadium && b.works.stadium[0] > a.works.stadium[0]) news.push(() => f.play('home-up', { dt: t }) * 0.8);
    else if (Object.entries(b.works).some(([k, [lv]]) => a.works[k] && lv > a.works[k][0])) news.push(() => f.play('built', { dt: t }) * 0.72);
    if (a.pos && b.pos && a.pos !== b.pos && b.round > 1) news.push(() => f.climb(t, a.pos - b.pos) * 0.85);
    if (Object.entries(b.players).some(([id, [ovr]]) => a.players[id] && ovr > a.players[id][0])) news.push(() => f.play('levelup', { dt: t }) * 0.8);
    if (fresh(a.world, b.world)) news.push(() => f.play('news', { dt: t }) * 0.9);
    if (fresh(a.calls, b.calls)) news.push(() => f.play('phone', { dt: t }) * 0.8);
    for (const go of news.slice(0, 3)) t += go() + 0.06;          // três novidades bastam: mais que isso vira fila
    return true;
  }
  end(b) {
    this.finale = b.season;
    const s = b.end || {}, name = s.champion ? 'title' : s.promoted ? 'promoted' : s.relegated ? 'relegated' : 'season';
    this.front.skip();
    this.buzz(name);
    return !!this.front.play(name, { dt: 0.12 });
  }
  /** Um comando no meio da semana. A primeira regra que servir toca; o resto é consequência dela. */
  move(a, b) {
    const f = this.front, gone = Object.keys(a.players).some((id) => !b.players[id]), came = Object.keys(b.players).some((id) => !a.players[id]);
    if (b.match && !a.match) return !!f.play('kickoff');
    if (Object.entries(b.works).some(([k, [, w]]) => w > 0 && !(a.works[k] && a.works[k][1] > 0))) return !!f.play('build');
    if (fresh(a.deals, b.deals)) { const d = f.play('sign'); if (b.money > a.money) f.play('coin', { dt: d * 0.8 }); return d > 0; }
    if (came) return !!f.play('sign');
    if (gone && b.money > a.money) return !!f.play('cash-big');
    if (Object.entries(b.players).some(([id, [, s]]) => a.players[id] && s > a.players[id][1])) return !!f.play('sign');
    if (b.campaigns > a.campaigns) return !!f.play('good');
    if (fresh(a.world, b.world)) return !!f.play('news');
    if (b.money > a.money) return !!f.play(b.money - a.money > 0.2 * (Math.abs(a.money) + 1) ? 'cash-big' : 'cash');
    if (b.money < a.money && !b.match) return !!f.play('spend');
    return false;
  }
}
