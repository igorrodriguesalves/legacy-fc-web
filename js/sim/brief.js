// Retrato do clube diante da liga (docs/CONTRATO.md 10.4): o aviso do acesso e a tela do mercado leem daqui.
// Consulta pura: não mexe no estado nem gasta sorteio.
import { DIVISIONS } from './constants.js';
import { divisionText } from './league.js';
import { findPlayer, slotPositions } from './lineup.js';

const avg = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0);
const round1 = (v) => Math.round(v * 10) / 10 + 0;
const force = (t) => (t.atk + t.mid + t.def) / 3;
const SECTOR = { GK: ['gol', 'pelo gol'], DEF: ['defesa', 'pela defesa'], MID: ['meio-campo', 'pelo meio-campo'], ATT: ['ataque', 'pelo ataque'] };
const BETTER = 2;      // pontos de força que um nome do mercado precisa ter a mais que o titular mais fraco da posição
const CLOSE = 0.5;     // diferença para a média da liga que já conta como "do tamanho dela"

export function promotionBrief(state) {
  const { division, number } = state.season;
  const rivals = state.teams.filter((t) => !t.isPlayer);
  const levels = rivals.map(force);
  const league = round1(avg(levels));
  const starters = slotPositions(state.lineup.formation).map((pos, i) => ({ pos, player: findPlayer(state, state.lineup.starters[i]) })).filter((s) => s.player);
  const squad = round1(avg(starters.map((s) => s.player.ovr)));
  const sectors = Object.keys(SECTOR).map((pos) => {
    const list = starters.filter((s) => s.pos === pos).map((s) => s.player.ovr);
    const level = round1(avg(list));
    return { pos, label: SECTOR[pos][0], level, gap: round1(level - league), starters: list.length };
  }).filter((s) => s.starters);
  const weakest = sectors.filter((s) => s.gap < -CLOSE).sort((a, b) => a.gap - b.gap);

  // Quantos reforços do nível da liga fecham a diferença: troca o titular mais fraco por um nome um ponto acima da média.
  const reinforcement = Math.round(league) + 1;
  const eleven = starters.map((s) => s.player.ovr).sort((a, b) => a - b);
  let needed = 0;
  while (needed < eleven.length && avg(eleven) < league - CLOSE && eleven[needed] < reinforcement) eleven[needed++] = reinforcement;

  // Mercado de hoje: quem melhora o time titular e quantos o caixa paga, do mais barato para o mais caro.
  const floor = (pos) => Math.min(...starters.filter((s) => s.pos === pos).map((s) => s.player.ovr), 99);
  const better = state.market.listings.filter((l) => l.player.ovr >= floor(l.player.pos) + BETTER).sort((a, b) => a.price - b.price);
  let cash = Math.max(0, state.club.money);
  let affordable = 0;
  for (const l of better) { if (l.price > cash) break; cash -= l.price; affordable += 1; }

  const mine = force(state.teams.find((t) => t.isPlayer));
  const pick = (flag) => rivals.filter((t) => t[flag]).map((t) => ({ teamId: t.id, name: t.name, level: Math.round(force(t)) })).sort((a, b) => b.level - a.level);
  const crisis = pick('crisis');
  const favorites = pick('favorite');
  const yourSize = rivals.filter((t) => force(t) <= mine + 1).length;
  const firstYear = state.sim.promotedSeason === number;
  const de = divisionText(division, 'de');
  const size = yourSize === 1 ? ' Um rival está no seu nível ou abaixo.' : yourSize > 1 ? ` ${yourSize} rivais estão no seu nível ou abaixo.` : '';
  const names = better.length === 1 ? 'um nome que melhora' : `${better.length} nomes que melhoram`;
  const pays = affordable === 0 ? `, mas o caixa ainda não paga ${better.length === 1 ? 'por ele' : 'nenhum'}`
    : affordable === better.length ? `, e o caixa paga ${affordable === 1 ? 'por ele' : 'todos'}` : `, e o caixa paga ${affordable}`;
  const shop = !better.length ? 'Hoje o mercado não tem nome que melhore o time: a lista muda a cada duas rodadas.' : `No mercado há ${names} o time${pays}.`;
  // Janela de abertura: quem chega antes da primeira rodada faz a pré-temporada com o grupo (LIFE.bondPreseason).
  const preseason = state.season.round === 0 && !state.season.over;
  const window = preseason && better.length ? ' Quem chega antes da estreia faz a pré-temporada com o grupo e começa mais entrosado.' : '';
  const text = needed === 0
    ? `Seu time é do tamanho ${de}: titulares com força ${Math.round(squad)}, média da liga ${Math.round(league)}.${size}`
    : `A média ${de} é ${Math.round(league)}; seus titulares têm ${Math.round(squad)}. ${needed === 1 ? 'Um reforço' : needed === 2 ? 'Dois reforços' : `Uns ${needed} reforços`} do nível da liga ${needed === 1 ? 'fecha' : 'fecham'} a diferença${weakest.length ? `, a começar ${SECTOR[weakest[0].pos][1]}` : ''}.${size} ${shop}${window}`;

  return {
    division,
    divisionName: DIVISIONS[division].name,
    firstYear,
    preseason,
    league: { level: league, top: round1(Math.max(...levels)), bottom: round1(Math.min(...levels)), favorites, crisis, yourSize },
    squad: { level: squad, sectors },
    gap: round1(squad - league),
    weakest,
    needed,
    market: {
      better: better.length,
      affordable,
      level: better.length ? Math.round(avg(better.map((l) => l.player.ovr))) : null,
      price: better.length ? better[Math.floor(better.length / 2)].price : null,
    },
    text,
  };
}
