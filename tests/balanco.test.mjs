// Balanço final (docs/CONTRATO.md 10.4): forma da liga, mercado e cota de quem sobe, redes de proteção, dívida e o estádio de 100 mil.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { BALANCE, DEBT, DIVISIONS, LIFE, NETS, SQUAD_MIN } from '../js/sim/constants.js';
import { BUILDINGS, totalUpkeep, upkeepOf } from '../js/sim/buildings.js';
import { playerValue } from '../js/sim/players.js';
import { crisisLevel, favoriteLevel, leagueStrength, titleChase } from '../js/sim/season.js';
import { bailoutCap, debtLevel, debtWeeks } from '../js/sim/debt.js';
import { homeEdge } from '../js/sim/stands.js';
import { BOARDS, RULES } from '../js/sim/commercial-data.js';
import { VARZEA_START } from '../js/sim/names.js';
import { answer, checkState, clone, start } from './helpers.mjs';
import { clubIn as rawClub, kickOff } from './world-harness.mjs';

// Clube pronto na divisão, com o extrato zerado (o apoio mexe no caixa depois da primeira semana).
const clubIn = (division, seed) => { const s = rawClub(division, seed); s.finance.history = []; return s; };

const force = (t) => (t.atk + t.mid + t.def) / 3;
const avg = (l) => l.reduce((s, v) => s + v, 0) / l.length;
const wages = (s) => s.squad.reduce((n, p) => n + p.wage, 0);
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const rivals = (s) => s.teams.filter((t) => !t.isPlayer);

// Força o resultado da temporada: 1 = campeão, 97 = lanterna.
function finishAs(s, power) {
  while (!s.season.over) {
    for (const t of s.teams) if (!t.isPlayer) t.atk = t.mid = t.def = power;
    answer(s);
    sim.autoLineup(s);
    assert.equal(sim.quickSim(s).ok, true);
  }
  return s.season.summary;
}
const week = (s) => { answer(s); sim.autoLineup(s); const r = sim.quickSim(s); assert.ok(r.ok, r.reason); return r.report; };

test('liga nova: pelotão do favorito ao último e clubes em crise do tamanho de quem sobe', () => {
  for (const seed of ['forma1', 'forma2', 'forma3']) {
    const s = start(seed);
    for (let d = 1; d <= 5; d++) {
      finishAs(s, 1);
      const { lines } = sim.startNextSeason(s);
      const list = rivals(s);
      const crisis = list.filter((t) => t.crisis);
      const body = list.filter((t) => !t.crisis);
      const center = leagueStrength(s, d);
      assert.equal(crisis.length, BALANCE.crisisClubs[d], `divisão ${d}`);
      assert.equal(BALANCE.crisisClubs[d], DIVISIONS[d].relegate + 1, 'um clube em crise a mais do que os que caem');
      // Em crise: os mais fracos da liga, todos abaixo do último do pelotão.
      for (const t of crisis) {
        assert.ok(force(t) <= crisisLevel(s, d) + 1, `${t.name}: ${force(t)} acima de ${crisisLevel(s, d)}`);
        assert.ok(body.every((b) => force(b) >= force(t) - 0.5), 'clube em crise mais forte que alguém do pelotão');
      }
      // O favorito fica longe do meio: é a distância até o topo que segura o ritmo de subida.
      const top = Math.max(...body.map(force));
      assert.ok(top >= center + BALANCE.rankTop[d] - 1.5 && top <= center + BALANCE.rankTop[d] + 3.5, `favorito ${top} com centro ${center}`);
      assert.ok(Math.abs(avg(body.map(force)) - (center + (BALANCE.rankTop[d] - BALANCE.rankLow[d]) / 2)) < 2.5, 'centro do pelotão fora do lugar');
      assert.ok(lines.some((l) => l.startsWith('Em crise ') && crisis.every((t) => l.includes(t.name))), 'a virada avisa quem está em crise');
      assert.ok(s.news.some((n) => n.text.startsWith('Em crise ')));
      checkState(s);
    }
  }
});

test('estreia acolhedora: os sete rivais da primeira temporada jogam abaixo da lista e ficam perto do seu time', () => {
  const s = start('estreia');
  const list = rivals(s);
  assert.equal(list.length, DIVISIONS[0].teams - 1);
  assert.ok(Number.isInteger(BALANCE.firstSeason) && BALANCE.firstSeason < 0, 'força de time é número inteiro');
  for (const t of list) {
    const base = VARZEA_START.find((x) => x.name === t.name);
    assert.ok(base, t.name);
    assert.deepEqual([t.atk, t.mid, t.def], [base.atk + BALANCE.firstSeason, base.mid + BALANCE.firstSeason, base.def + BALANCE.firstSeason]);
  }
  // No dia da estreia a média deles não passa de 2 pontos acima do seu time, e há rival mais fraco do que você.
  sim.autoLineup(s);
  const mine = sim.teamStrength(s, 'club').ovr;
  assert.ok(avg(list.map(force)) - mine <= 2, `rivais ${avg(list.map(force)).toFixed(1)} contra ${mine.toFixed(1)}`);
  assert.ok(list.some((t) => force(t) < mine));
  // Só a lista da estreia leva o desconto: clube que entra na Várzea depois vem do pelotão, em volta da força de mercado.
  finishAs(s, 97);
  sim.startNextSeason(s);
  assert.equal(s.season.division, 0);
  const fresh = rivals(s).filter((t) => !VARZEA_START.some((x) => x.name === t.name));
  assert.equal(fresh.length, DIVISIONS[0].promote, 'entra um clube novo para cada um que subiu');
  for (const t of fresh) assert.ok(force(t) >= leagueStrength(s, 0) - BALANCE.rankLow[0] - 2.5 && force(t) <= leagueStrength(s, 0) + BALANCE.rankTop[0] + 2.5, `${t.name}: ${force(t)}`);
  checkState(s);
});

test('clubes em crise: toda temporada tem, e a Várzea não tem', () => {
  const s = start('crise');
  assert.equal(rivals(s).filter((t) => t.crisis).length, 0);
  finishAs(s, 1);
  sim.startNextSeason(s);
  for (let n = 0; n < 4; n++) {
    assert.equal(rivals(s).filter((t) => t.crisis).length, BALANCE.crisisClubs[1]);
    assert.ok(rivals(s).filter((t) => t.crisis).every((t) => force(t) <= crisisLevel(s, 1) + 1));
    // Fica no meio da tabela: mesma divisão no ano seguinte.
    while (!s.season.over) week(s);
    if (s.season.summary.promoted || s.season.summary.relegated) break;
    sim.startNextSeason(s);
    assert.equal(s.season.division, 1);
  }
  // O olheiro conta que o adversário está em crise.
  const t = clubIn(2, 'crise-olheiro');
  const next = sim.nextFixture(t).opponent;
  next.crisis = true;
  assert.ok(sim.scoutReport(t).weaknesses.some((w) => /crise/.test(w)));
});

test('cota de TV: paga na abertura da temporada, com linha própria no extrato', () => {
  const s = start('cota');
  assert.equal(BALANCE.quota[0], 0);
  finishAs(s, 1);
  const before = s.club.money;
  const prize = s.season.summary.prize;
  const { lines, sponsorBonus, tvQuota } = sim.startNextSeason(s);
  const quota = BALANCE.quota[1];
  assert.ok(lines.includes(`Cota de TV do Estadual: R$ ${String(quota).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}, paga na abertura da temporada.`), lines.join(' | '));
  assert.equal(tvQuota, quota);
  assert.equal(s.club.money, before + prize + quota + (sponsorBonus ?? 0));
  // Banca uns quatro reforços do nível da liga em cada divisão.
  for (let d = 1; d <= 5; d++) {
    const level = Math.round(BALANCE.strength[d] + BALANCE.rivalEdge[d]);
    const price = playerValue({ ovr: level, pot: level, age: 26 }) * 1.12;      // preço médio de lista de um jogador do nível do pelotão
    assert.ok(BALANCE.quota[d] >= price * 3 && BALANCE.quota[d] <= price * 6, `divisão ${d}: cota ${BALANCE.quota[d]}, reforço ${Math.round(price)}`);
  }
  const report = week(s);
  assert.equal(report.week.income.tv, quota);
  assert.equal(report.week.net, total(report.week.income) - total(report.week.expense));
  assert.equal(report.week.balance, s.club.money);
  assert.equal(sim.weeklyForecast(s).income.tv, 0);
  checkState(s);
  // Semana comum: linha zerada, sempre presente.
  assert.equal(week(s).week.income.tv, 0);
});

test('cota de TV de uma transmissão entra na linha de TV, e não em receitas avulsas', () => {
  for (let k = 0; k < 40; k++) {
    const s = clubIn(4, `tv${k}`);
    for (let r = 0; r < 12 && !sim.tvOffer(s); r++) week(s);
    const offer = sim.tvOffer(s);
    if (!offer) continue;
    const money = s.club.money;
    assert.equal(sim.respondTv(s, true).ok, true);
    assert.equal(s.club.money, money + offer.fee);
    const report = week(s);
    assert.ok(report.week.income.tv >= offer.fee);
    assert.equal(report.week.balance, s.club.money);
    return;
  }
  assert.fail('nenhuma proposta de transmissão em 40 clubes');
});

test('save antigo ganha a linha de TV e as marcas do balanço sem mudar jogo novo', () => {
  const s = start('migra');
  const fresh = JSON.stringify(s);
  sim.migrate(s);
  assert.equal(JSON.stringify(s), fresh, 'migrate não pode mudar jogo novo');
  week(s);
  const old = clone(s);
  delete old.finance.history[0].income.tv;
  delete old.sim.ledger.tv;
  for (const k of ['titleHeat', 'promotedSeason', 'relegatedSeason', 'debt']) delete old.sim[k];
  old.sim.worldTitles = 2;
  sim.migrate(old);
  assert.equal(old.finance.history[0].income.tv, 0);
  assert.equal(old.sim.ledger.tv, 0);
  assert.equal(old.sim.titleHeat, Math.min(BALANCE.titleChase.cap, 2 * BALANCE.titleChase.step));
  assert.deepEqual(old.sim.debt, { warned: 0, sale: -99, points: 0 });
  const once = JSON.stringify(old);
  sim.migrate(old);
  assert.equal(JSON.stringify(old), once, 'migrate tem de ser idempotente');
  checkState(old);
  week(old);
  checkState(old);
});

test('garoto da comunidade não ocupa a vaga de um reforço na virada', () => {
  for (const sobe of [false, true]) {
    const s = start('virada-comunidade');
    finishAs(s, sobe ? 1 : 97);
    assert.equal(s.season.summary.promoted, sobe);
    for (const p of s.squad) {
      p.contract.seasons = 1;   // elenco curto na virada
      if (p.pos === 'GK') p.injuredWeeks = 1;
    }
    assert.ok(sim.autoLineup(s).called > 0);
    assert.ok(s.squad.some((p) => p.temp));
    const salvo = sim.migrate(clone(s));
    assert.equal(sim.startNextSeason(salvo).ok, true);
    assert.equal(salvo.squad.filter((p) => !p.temp).length, BALANCE.squadFill[sobe ? 1 : 0]);
    assert.deepEqual(sim.lineupIssues(salvo), []);
    checkState(salvo);
  }
});

test('quem sobe acha reforço do nível da divisão nova e o auxiliar completa o elenco', () => {
  const levels = [];
  for (let k = 0; k < 12; k++) {
    const s = start(`mercado${k}`);
    // Elenco curto, como o de quem não renovou ninguém.
    s.squad = s.squad.slice(0, 15);
    sim.autoLineup(s);
    finishAs(s, 1);
    sim.startNextSeason(s);
    assert.ok(s.squad.length >= BALANCE.squadFill[1], `elenco com ${s.squad.length}`);
    levels.push(...s.market.listings.map((l) => l.player.ovr));
    checkState(s);
  }
  // O desconto de recém-promovido não passa de marketFame.low: a lista fica perto da força de mercado do Estadual.
  assert.ok(avg(levels) >= BALANCE.strength[1] - 1.5, `mercado de quem subiu: ${avg(levels).toFixed(1)}`);
  assert.equal(BALANCE.marketFame.low, -1);
});

test('promotionBrief: retrato do clube diante da liga, sem mexer no estado', () => {
  const s = start('retrato');
  finishAs(s, 1);
  sim.startNextSeason(s);
  const frozen = JSON.stringify(s);
  const b = sim.promotionBrief(s);
  assert.equal(JSON.stringify(s), frozen, 'consulta pura');
  assert.deepEqual(sim.promotionBrief(s), b);
  assert.equal(b.firstYear, true);
  assert.deepEqual([b.division, b.divisionName], [1, 'Estadual']);
  assert.equal(b.league.crisis.length, BALANCE.crisisClubs[1]);
  assert.ok(b.league.top > b.league.level && b.league.level > b.league.bottom);
  assert.deepEqual(b.squad.sectors.map((x) => x.pos), ['GK', 'DEF', 'MID', 'ATT']);
  assert.equal(b.gap, Math.round((b.squad.level - b.league.level) * 10) / 10);
  assert.ok(b.gap < 0, 'quem sobe chega abaixo da média da liga');
  assert.ok(b.needed >= 1 && b.needed <= 11);
  assert.ok(b.weakest.length >= 1 && b.weakest.every((w) => w.gap < 0));
  assert.ok(b.market.better >= 3, 'o mercado de quem sobe tem nome que melhora o time');
  assert.ok(b.market.affordable >= 3, `a cota paga ${b.market.affordable} reforços`);
  assert.match(b.text, /^A média do Estadual é \d+; seus titulares têm \d+\./);
  assert.ok(!/undefined|NaN|null/.test(b.text));
  // Reforçar aparece no retrato: cada compra diminui o que falta.
  const before = b.needed;
  for (const l of s.market.listings.slice().sort((x, y) => y.player.ovr - x.player.ovr).slice(0, 4)) sim.buyPlayer(s, l.id);
  sim.autoLineup(s);
  const after = sim.promotionBrief(s);
  assert.ok(after.needed < before && after.gap > b.gap, `${before} → ${after.needed}`);
  // Time do tamanho da liga: nada a fechar.
  const strong = clubIn(3, 'retrato-forte');
  for (const p of strong.squad) p.ovr += 3;
  const ok = sim.promotionBrief(strong);
  assert.equal(ok.needed, 0);
  assert.match(ok.text, /^Seu time é do tamanho da Série C/);
  assert.equal(sim.promotionBrief(start('retrato-novo')).firstYear, false);
});

test('diretoria com paciência no primeiro ano depois de um acesso', () => {
  const s = start('paciencia');
  finishAs(s, 1);
  sim.startNextSeason(s);
  const { objective } = s.board;
  assert.deepEqual(objective, { target: DIVISIONS[1].teams - DIVISIONS[1].relegate, text: 'Escapar do rebaixamento', firstYear: true });
  assert.match(sim.objectives(s).text2, /Primeiro ano na divisão: a diretoria só pede a permanência\./);
  // Caiu no primeiro ano: a conta vem pela metade.
  const confidence = () => { const x = clone(s); x.board.confidence = 60; finishAs(x, 97); return x.board.confidence; };
  const patient = confidence();
  delete s.board.objective.firstYear;
  const harsh = confidence();
  assert.ok(patient > harsh, `${patient} x ${harsh}`);
  // No segundo ano a meta volta a ser a do tamanho do elenco.
  const t = start('paciencia2');
  finishAs(t, 1);
  sim.startNextSeason(t);
  while (!t.season.over) week(t);
  if (!t.season.summary.promoted) { sim.startNextSeason(t); assert.equal(t.board.objective.firstYear, undefined); }
});

test('torcida abraça o time em casa no jogo contra a queda', () => {
  const s = clubIn(2, 'abraco');
  const m = kickOff(s);
  assert.equal(m.isHome, true);
  Object.assign(m.atmosphere, { mosaic: false, protest: false, awayFans: true, closedDoors: false });
  m.stakes = { derby: false, decisive: null, label: 'Jogo de campeonato' };
  const common = homeEdge(s);
  m.stakes = { derby: false, decisive: 'relegation', label: 'Jogo contra a queda' };
  assert.equal(Math.round((homeEdge(s) - common) * 100), Math.round(NETS.embrace * 100));
  // Com protesto no portão não tem abraço; brigando por título ou acesso, também não.
  m.atmosphere.protest = true;
  const angry = homeEdge(s);
  m.stakes.decisive = null;
  assert.equal(homeEdge(s), angry);
  m.atmosphere.protest = false;
  for (const decisive of ['title', 'promotion']) { m.stakes.decisive = decisive; assert.equal(homeEdge(s), common); }
  // O texto do jogo conta a regra.
  m.stakes.decisive = 'relegation';
  assert.match(sim.matchStakes(s).text, /a torcida abraça o time/);
});

// Folha muito maior que a receita: a semana não paga a dívida sozinha, e cada rodada afunda o caixa em perto de uma semana de folha.
const brokeClub = (division, seed) => {
  const s = clubIn(division, seed);
  for (const p of s.squad) p.wage = 1000000;
  s.sim.ledger.tv = 0;          // a cota de TV que o apoio dos testes deixou por lançar
  return s;
};
const oweWeeks = (s, weeks) => { s.club.money = -Math.round(wages(s) * weeks); s.finance.history = []; };

test('vaquinha da torcida: uma vez por temporada e do tamanho da torcida', () => {
  for (const d of [0, 2, 5]) {
    const s = brokeClub(d, `vaquinha${d}`);
    oweWeeks(s, 9);
    const cap = bailoutCap(s);
    assert.ok(Math.abs(cap - s.club.fans * DEBT.bailoutPerFan * BALANCE.storePrice[d]) <= cap * 0.1, 'teto: reais por torcedor, no nível de preços da divisão');
    let report = week(s);
    let line = report.lines.find((l) => l.startsWith('Vaquinha da torcida cobre'));
    assert.ok(line, 'sem vaquinha');
    const amount = Number(/R\$ ([\d.]+)/.exec(line)[1].replaceAll('.', ''));
    assert.equal(amount, cap, 'rombo grande: a torcida dá o teto, e o teto depende de quantos são');
    // Rombo de centenas de milhões não some: na Série A a vaquinha fica abaixo de R$ 3,5 mi.
    if (d === 5) assert.ok(amount < 3500000, `vaquinha de ${amount}`);
    assert.equal(report.week.income.extras >= amount, true);
    assert.equal(report.week.balance, s.club.money);
    oweWeeks(s, 9);
    assert.ok(!week(s).lines.some((l) => l.startsWith('Vaquinha')), 'duas vaquinhas na mesma temporada');
    checkState(s);
  }
  // Rombo pequeno diante do que a torcida pode dar: cobre metade.
  const perFan = DEBT.bailoutPerFan;
  try {
    DEBT.bailoutPerFan = 1e9;
    const t = brokeClub(2, 'vaquinha-meia');
    oweWeeks(t, 7);
    const report = week(t);
    const line = report.lines.find((l) => l.startsWith('Vaquinha da torcida cobre'));
    const half = Number(/R\$ ([\d.]+)/.exec(line)[1].replaceAll('.', ''));
    assert.ok(half >= wages(t) * 3.3 && half <= wages(t) * 4.2, `metade de umas 8 semanas de folha: ${half / wages(t)}`);
  } finally { DEBT.bailoutPerFan = perFan; }
});

test('dívida: aviso, embargo, venda forçada e, no extremo, perda de pontos com acordo', () => {
  const s = brokeClub(3, 'divida');
  s.finance.history = [];
  assert.deepEqual([debtLevel(s), sim.debtInfo(s).level, sim.debtInfo(s).text], ['ok', 'ok', 'Contas em dia.']);
  const frozen = JSON.stringify(s);
  sim.debtInfo(s);
  assert.equal(JSON.stringify(s), frozen, 'consulta pura');
  const owe = (weeks) => oweWeeks(s, weeks);

  // 1. No vermelho: não contrata. Com 4 semanas de folha, a diretoria avisa uma vez por temporada.
  owe(1);
  assert.equal(debtLevel(s), 'red');
  assert.equal(sim.buyPlayer(s, s.market.listings[0].id).ok, false);
  owe(3.5);
  let report = week(s);
  assert.ok(report.lines.some((l) => l.startsWith('A diretoria avisa: a dívida passou de 4 semanas de folha')), report.lines.join(' | '));
  assert.ok(!report.lines.some((l) => l.startsWith('Vaquinha')));
  owe(3.5);
  assert.ok(!week(s).lines.some((l) => l.startsWith('A diretoria avisa')));

  // 2. Com 8 semanas: renovação só sem aumento.
  owe(8.5);
  assert.equal(debtLevel(s), 'embargo');
  const p = s.squad.find((x) => x.morale >= 40);
  p.contract.seasons = 1;
  p.wage = 20;
  assert.equal(sim.contractInfo(s, p.id).willing, true);
  assert.equal(sim.contractInfo(s, p.id).embargo, true);
  const no = sim.renewContract(s, p.id);
  assert.equal(no.ok, false);
  assert.match(no.reason, /a federação só registra renovação sem aumento/);
  s.club.money = 1000;
  s.finance.history = [];
  assert.equal(sim.contractInfo(s, p.id).embargo, false);

  // 3. Com 10 semanas: a diretoria vende o mais valioso, e só de 4 em 4 semanas.
  s.sim.bailoutSeason = s.season.number;      // a vaquinha desta temporada já saiu
  owe(12);
  // Quem chegou sem clube e ainda não renovou não tem valor de revenda: a diretoria não vende.
  const star = s.squad.filter((x) => !x.freeAgent).sort((a, b) => b.value - a.value)[0];
  const size = s.squad.length;
  report = week(s);
  const sale = report.lines.find((l) => /a diretoria vendeu/.test(l));
  assert.ok(sale && sale.includes(star.nick), report.lines.join(' | '));
  assert.equal(s.squad.length, size - 1);
  assert.ok(!sim.playerById(s, star.id));
  assert.ok(report.week.income.sales > 0);
  assert.equal(report.week.balance, s.club.money, 'a venda entra no extrato da semana');
  assert.equal(total(s.sim.ledger), 0);
  owe(12);
  assert.ok(!week(s).lines.some((l) => /a diretoria vendeu/.test(l)), 'duas vendas em menos de 4 semanas');
  checkState(s);

  // 4. Elenco no mínimo: vende do mesmo jeito e chega alguém sem clube para a vaga.
  while (s.squad.filter((x) => !x.temp).length > SQUAD_MIN) s.squad.pop();
  sim.autoLineup(s);
  s.sim.debt.sale = -99;
  owe(12);
  report = week(s);
  assert.ok(report.lines.some((l) => /a diretoria vendeu .* chega para a vaga\./.test(l)), report.lines.join(' | '));
  assert.equal(s.squad.filter((x) => !x.temp).length, SQUAD_MIN);
  assert.equal(s.squad.at(-1).freeAgent, true, 'quem chega para a vaga também não tem valor de revenda');
  assert.equal(sim.sellPrice(s, s.squad.at(-1).id), 0);
  checkState(s);

  // 5. Caso extremo: perde pontos uma vez por temporada e a dívida cai para o tamanho do acordo.
  s.sim.debt.sale = s.sim.week;       // a venda desta janela já aconteceu
  const pts = () => sim.leagueTable(s).find((r) => r.teamId === 'club');
  owe(40);
  report = week(s);
  assert.ok(report.lines.some((l) => l.startsWith('Dívida fora de controle: a federação tira 3 pontos')), report.lines.join(' | '));
  assert.equal(s.season.penalty, DEBT.pointsLost);
  assert.equal(pts().penalty, DEBT.pointsLost);
  assert.equal(pts().pts, pts().w * 3 + pts().d - DEBT.pointsLost);
  assert.ok(debtWeeks(s) <= DEBT.settle + 0.2, `dívida depois do acordo: ${debtWeeks(s)} semanas`);
  assert.equal(report.week.balance, s.club.money);
  owe(40);
  s.sim.debt.sale = s.sim.week;
  assert.ok(!week(s).lines.some((l) => l.startsWith('Dívida fora de controle')), 'perde pontos duas vezes na temporada');
  assert.equal(s.season.penalty, DEBT.pointsLost);
  const info = sim.debtInfo(s);
  assert.equal(info.steps.length, 5);
  assert.ok(info.steps.every((x) => x.label && x.text && !/undefined|NaN/.test(x.text)));
  assert.match(info.text, /^Dívida de R\$ [\d.]+: [\d,]+ semanas de folha\./);
  // Na virada a punição não acompanha o clube.
  s.club.money = 1000;
  s.finance.history = [];
  finishAs(s, 97);
  sim.startNextSeason(s);
  assert.equal(s.season.penalty, undefined);
  assert.equal(sim.leagueTable(s).find((r) => r.teamId === 'club').pts, 0);
  checkState(s);
});

test('manutenção: obra maior do que a divisão pede fica com setores fechados', () => {
  const s = clubIn(5, 'manutencao');
  assert.equal(upkeepOf(s, 'stadium'), BUILDINGS.stadium.upkeep[5]);
  assert.equal(sim.buildingInfo(s, 'stadium').upkeepText, '');
  s.season.division = 4;      // o nível 5 é da Série B
  assert.equal(upkeepOf(s, 'stadium'), BUILDINGS.stadium.upkeep[5]);
  const full = totalUpkeep(s);
  s.season.division = 0;
  const idle = upkeepOf(s, 'stadium');
  assert.equal(idle, Math.round((BUILDINGS.stadium.upkeep[5] * NETS.idleUpkeep ** 4) / 10) * 10);
  assert.ok(idle < BUILDINGS.stadium.upkeep[5] * 0.05 && totalUpkeep(s) < full * 0.2, 'quem cai não carrega a conta de um estádio de Série A');
  const info = sim.buildingInfo(s, 'stadium');
  assert.equal(info.upkeep, idle);
  assert.match(info.upkeepText, /^Setores fechados enquanto o clube joga na Várzea/);
  assert.equal(sim.weeklyForecast(s).expense.upkeep >= totalUpkeep(s), true);
});

test('favoritos: os rivais mais fortes de cada liga nunca ficam abaixo do topo do pelotão', () => {
  const s = start('favoritos');
  assert.equal(rivals(s).filter((t) => t.favorite).length, 0, 'a Várzea não tem favorito marcado');
  for (let d = 1; d <= 5; d++) {
    finishAs(s, 1);
    sim.startNextSeason(s);
    const best = rivals(s).slice().sort((a, b) => force(b) - force(a));
    const marked = rivals(s).filter((t) => t.favorite);
    assert.equal(marked.length, BALANCE.favorites[d]);
    assert.deepEqual(marked.map((t) => t.id).sort(), best.slice(0, BALANCE.favorites[d]).map((t) => t.id).sort(), 'favorito é quem é mais forte');
    best.slice(0, BALANCE.favorites[d]).forEach((t, i) => assert.ok(force(t) >= favoriteLevel(s, d, i) - 1.2, `divisão ${d}, favorito ${i}: ${force(t)} abaixo de ${favoriteLevel(s, d, i)}`));
    assert.ok(!marked.some((t) => t.crisis));
  }
  // Ficando na mesma divisão, o topo não amolece com o tempo.
  const t = start('favoritos-tempo');
  finishAs(t, 1);
  sim.startNextSeason(t);
  for (let n = 0; n < 5; n++) {
    for (const p of t.squad) p.ovr = Math.min(p.ovr, 40);        // meio de tabela: nem sobe, nem cai
    while (!t.season.over) week(t);
    if (t.season.summary.promoted || t.season.summary.relegated) break;
    sim.startNextSeason(t);
    const top = Math.max(...rivals(t).map(force));
    assert.ok(top >= favoriteLevel(t, 1, 0) - 1.2, `temporada ${n + 2} no Estadual: favorito com ${top}`);
    assert.ok(sim.promotionBrief(t).league.favorites.length === BALANCE.favorites[1]);
  }
  // O olheiro avisa quando o adversário é favorito.
  const u = clubIn(2, 'favorito-olheiro');
  sim.nextFixture(u).opponent.favorite = true;
  assert.ok(sim.scoutReport(u).strengths.includes('Um dos favoritos ao acesso'));
});

test('perseguição na Série A: título faz os favoritos investirem, temporada sem título esfria, e o fundo da tabela não muda', () => {
  const { step, cool, cap } = BALANCE.titleChase;
  const s = start('perseguicao');
  for (let d = 0; d < 5; d++) { finishAs(s, 1); sim.startNextSeason(s); }
  assert.equal(titleChase(s), 0);
  const center = leagueStrength(s, 5);
  assert.equal(center, BALANCE.strength[5] + BALANCE.rivalEdge[5]);
  const calm = favoriteLevel(s, 5, 0);
  const floor = crisisLevel(s, 5);
  for (let n = 1; n <= 6; n++) {
    assert.equal(finishAs(s, 1).champion, true);
    const { lines } = sim.startNextSeason(s);
    const heat = Math.min(cap, n * step);
    assert.equal(titleChase(s), heat);
    assert.equal(favoriteLevel(s, 5, 0), calm + heat, 'o primeiro favorito sobe o tamanho da perseguição');
    assert.equal(favoriteLevel(s, 5, 4), calm - 4 * BALANCE.favoriteStep[5] + heat, 'e os outros favoritos investem junto');
    assert.equal(rivals(s).filter((t) => t.favorite).length, BALANCE.favorites[5]);
    assert.equal(leagueStrength(s, 5), center, 'o centro do pelotão não sobe');
    assert.equal(crisisLevel(s, 5), floor, 'quem briga para não cair segue do mesmo tamanho');
    const top = Math.max(...rivals(s).map(force));
    assert.ok(top >= Math.min(98, calm + heat) - 1.2 && top <= 99, `favorito com ${top} e perseguição ${heat}`);
    assert.ok(lines.some((l) => l.startsWith('O título mexeu com a Série A: ')), lines.join(' | '));
    checkState(s);
  }
  assert.ok(calm + cap <= 99, 'com a perseguição no teto o favorito ainda cabe na escala');
  // Sem título, a perseguição esfria um ponto por temporada e nunca fica abaixo de zero.
  for (let n = 1; n <= 10; n++) {
    for (const p of s.squad) p.ovr = Math.min(p.ovr, 84);      // time de meio de tabela: nem título, nem queda
    while (!s.season.over) week(s);
    if (s.season.summary.champion || s.season.summary.relegated) return;
    const before = titleChase(s);
    const { lines } = sim.startNextSeason(s);
    assert.equal(titleChase(s), Math.max(0, Math.round((before - cool) * 100) / 100));
    assert.ok(!lines.some((l) => l.startsWith('O título mexeu')));
  }
  assert.equal(titleChase(s), 0);
});

test('estádio de 100 mil: dados do nível 6, chave em dados e uma temporada inteira nele', () => {
  const st = BUILDINGS.stadium;
  for (const key of ['levels', 'about', 'cost', 'weeks', 'upkeep', 'division', 'capacity', 'draw']) assert.equal(st[key].length, 7, key);
  assert.deepEqual([st.levels[6], st.capacity[6], st.division[6]], ['Templo', 100000, 5]);
  assert.ok(st.cost[6] >= st.cost[5] * 5 && st.weeks[6] > st.weeks[5] && st.upkeep[6] > st.upkeep[5], 'obra dos sonhos, não compra de rotina');
  assert.ok(!/[—–]/.test(st.about[6]) && st.about[6].length < 160);
  for (const table of [BOARDS.capacity, BOARDS.value, BOARDS.kind, RULES.memberRate]) assert.equal(table.length, 7);

  const s = clubIn(5, 'templo');
  s.club.money = st.cost[6] * 2;
  s.finance.history = [];
  const open = st.open;
  try {
    // Chave desligada (o modelo 3D ainda não existe): a obra não é oferecida.
    st.open = 5;
    let info = sim.buildingInfo(s, 'stadium');
    assert.deepEqual([info.level, info.maxLevel, info.next], [5, 5, null]);
    assert.equal(sim.upgradeBuilding(s, 'stadium').ok, false);
    assert.equal(sim.listBuildings(s).find((b) => b.id === 'stadium').canUpgrade.reason, 'Já está no nível máximo.');

    // Chave ligada: só na Série A, com o nível 5 pronto.
    st.open = 6;
    info = sim.buildingInfo(s, 'stadium');
    assert.deepEqual([info.maxLevel, info.next.level, info.next.levelName, info.next.cost, info.next.weeks, info.next.effectText], [6, 6, 'Templo', st.cost[6], st.weeks[6], 'Capacidade: 100.000']);
    s.season.division = 4;
    assert.equal(sim.buildingInfo(s, 'stadium').canUpgrade.reason, 'Só a partir da Série A.');
    s.season.division = 5;
    const low = clone(s);
    low.buildings.stadium.level = 4;
    assert.equal(sim.buildingInfo(low, 'stadium').next.level, 5, 'do nível 4 só se vai ao 5');
    const money = s.club.money;
    const built = sim.upgradeBuilding(s, 'stadium');
    assert.deepEqual([built.ok, built.cost, built.weeks], [true, st.cost[6], st.weeks[6]]);
    assert.equal(s.club.money, money - st.cost[6]);
    assert.equal(sim.stadiumCapacity(s), 70000, 'durante a obra vale o estádio antigo');

    // Pronto: 100 mil lugares, só no seu clube, e a temporada inteira roda nele.
    s.buildings.stadium.buildWeeksLeft = 1;
    week(s);
    assert.equal(s.buildings.stadium.level, 6);
    assert.equal(sim.stadiumCapacity(s), 100000);
    assert.equal(sim.buildingInfo(s, 'stadium').next, null);
    assert.equal(sim.upgradeBuilding(s, 'stadium').ok, false);
    Object.assign(s.club, { fans: BALANCE.fansTarget[5] * 3, fansMood: 100, ticketPrice: 1 });
    let biggest = 0;
    while (!s.season.over) {
      answer(s);
      sim.autoLineup(s);
      assert.equal(sim.startMatch(s).ok, true);
      const { match } = s;
      assert.ok(match.attendance <= match.capacity, `${match.attendance} de ${match.capacity}`);
      if (match.isHome) { assert.deepEqual([match.venueLevel, match.capacity], [6, 100000]); biggest = Math.max(biggest, match.attendance); } else assert.ok(match.venueLevel <= 5 && match.capacity <= 70000);
      assert.ok(sim.clubBranding(s).venueName);
      assert.ok(sim.quickSim(s).ok);
      checkState(s);
    }
    assert.ok(biggest > 70000, `casa cheia no Templo: ${biggest}`);
    assert.ok(rivals(s).every((t) => t.stadiumLevel <= 5), 'só o jogador tem o nível 6');
    assert.equal(sim.playerTeam(s).stadiumLevel, 6);
    assert.equal(sim.sponsorSlots(s).find((x) => x.slot === 'boards').capacity, BOARDS.capacity[6]);
    assert.ok(sim.membersInfo(s).potential > 0);
    sim.startNextSeason(s);
    assert.ok(rivals(s).every((t) => t.stadiumLevel <= 5));
    checkState(s);
    // Save com o nível 6 abre igual com a chave desligada: o que foi construído fica.
    st.open = 5;
    const saved = sim.migrate(clone(s));
    assert.equal(sim.stadiumCapacity(saved), 100000);
    assert.equal(sim.buildingInfo(saved, 'stadium').next, null);
    week(saved);
    checkState(saved);
  } finally { st.open = open; }
});

test('público nunca passa da capacidade nas seis divisões, com o Templo e tudo no máximo', () => {
  for (let d = 0; d <= 5; d++) {
    for (const level of [1, 5, 6]) {
      const s = clubIn(d, `lotacao${d}`);
      s.buildings.stadium.level = level;
      Object.assign(s.club, { fans: BALANCE.fansTarget[5] * 6, fansMood: 100, ticketPrice: 1 });
      if (s.press) s.press.hype = 100;
      Object.assign(s.supporters, { relation: 100, band: 3 });
      const cap = sim.stadiumCapacity(s);
      assert.ok(sim.weeklyForecast(s).income.tickets <= cap);
      const m = kickOff(s);
      assert.ok(m.isHome && m.capacity === cap && m.attendance <= cap && m.attendance > cap * 0.8, `${d}/${level}: ${m.attendance} de ${cap}`);
    }
  }
});

// Joga semanas até a oferta de empréstimo chegar à mesa; assunto da arquibancada ou do tribunal que entrar antes é respondido.
function untilLoan(s) {
  for (let i = 0; i < 10 && s.pendingEvent?.id !== 'emergencyLoan'; i++) {
    if (s.pendingEvent) for (const o of [1, 0]) if (sim.resolveEvent(s, o).ok) break;
    for (const p of s.squad.filter((x) => x.pos === 'DEF').slice(0, -2)) p.injuredWeeks = 8;
    s.sim.lastEventWeek = s.sim.week - 3;
    sim.autoLineup(s);
    assert.ok(sim.quickSim(s).ok);
  }
  return s.pendingEvent;
}

test('empréstimo de emergência: elenco curto recebe oferta, o emprestado não se vende nem renova e volta na virada', () => {
  const s = clubIn(2, 'emprestimo');
  // Meio elenco no departamento médico: faltam zagueiros para a formação.
  const backs = s.squad.filter((p) => p.pos === 'DEF');
  for (const p of backs.slice(0, backs.length - 2)) p.injuredWeeks = 8;
  s.pendingEvent = null;
  // Acabou de sair um dilema: o empréstimo respeita o intervalo de três semanas, como os outros assuntos.
  s.sim.lastEventWeek = s.sim.week;
  const early = clone(s);
  week(early);
  assert.notEqual(early.pendingEvent?.id, 'emergencyLoan');
  // Passado o intervalo, ele é o primeiro da fila, sem depender de sorteio.
  const offer = untilLoan(s);
  assert.equal(offer?.id, 'emergencyLoan', JSON.stringify(offer)?.slice(0, 200));
  assert.equal(offer.title, 'Empréstimo de emergência');
  assert.match(offer.body, /^O elenco está curto, e o .+ oferece .+, zagueiro de força \d+, emprestado até o fim da temporada\./);
  assert.deepEqual(offer.options.map((o) => o.label), ['Aceitar o empréstimo', 'Recusar']);
  assert.ok(!/Caixa -/.test(offer.options[1].effectText), 'a segunda opção nunca cobra dinheiro');
  assert.ok(!s.teams.some((t) => t.name === offer.data.player.loan.from), 'quem empresta não é rival da liga');
  // Recusar: nada muda, e a oferta não volta na semana seguinte.
  const refuse = clone(s);
  const size = refuse.squad.length;
  assert.equal(sim.resolveEvent(refuse, 1).ok, true);
  assert.equal(refuse.squad.length, size);
  week(refuse);
  assert.notEqual(refuse.pendingEvent?.id, 'emergencyLoan');
  // Aceitar: chega com metade do salário por conta do clube dele, sem entrosamento.
  const money = s.club.money;
  const r = sim.resolveEvent(s, 0);
  assert.equal(r.ok, true);
  assert.match(r.lines[0], /chega emprestado pelo .+ e fica até o fim da temporada\./);
  const p = s.squad.at(-1);
  assert.equal(s.squad.length, size + 1);
  assert.deepEqual([p.pos, p.loan.from, p.contract.seasons], ['DEF', offer.data.player.loan.from, 1]);
  assert.equal(s.club.money, money, 'empréstimo não custa nada na hora');
  assert.ok(p.wage > 0 && p.wage <= Math.ceil((205 * 2.5 * 3) / 5) * 5, `salário ${p.wage}`);
  assert.equal(sim.bond(s, p.id, s.squad[0].id), LIFE.bondNew);
  checkState(s);
  // Não se vende, não renova, não recebe proposta.
  assert.match(sim.sellPlayer(s, p.id).reason, /está emprestado pelo .+ e não pode ser vendido\./);
  assert.match(sim.renewContract(s, p.id).reason, /está emprestado: no fim da temporada volta para o/);
  const info = sim.contractInfo(s, p.id);
  assert.deepEqual([info.loan, info.willing], [true, false]);
  assert.match(info.text, /^Emprestado pelo .+ até o fim da temporada\.$/);
  while (!s.season.over) { week(s); assert.ok(!s.offers.some((o) => o.playerId === p.id)); }
  assert.ok(!s.season.summary.lines.some((l) => l.startsWith('Contrato no fim') && l.includes(p.nick)));
  const { lines } = sim.startNextSeason(s);
  assert.ok(lines.includes(`Fim do empréstimo: ${p.nick} voltou para o ${p.loan.from}.`), lines.join(' | '));
  assert.equal(sim.playerById(s, p.id), null);
  checkState(s);
  // Elenco inteiro e completo: nenhuma oferta.
  const full = clubIn(2, 'emprestimo-cheio');
  for (let i = 0; i < 6; i++) { week(full); assert.notEqual(full.pendingEvent?.id, 'emergencyLoan'); }
});

test('faixa de ocasião: três semanas no vermelho, uma marca da praça ajuda, uma vez por temporada', () => {
  const s = brokeClub(1, 'faixa');
  oweWeeks(s, 1);
  const helped = [];
  for (let i = 0; i < 6; i++) helped.push(week(s).lines.find((l) => / por uma faixa de ocasião no alambrado\./.test(l)));
  assert.deepEqual(helped.map(Boolean), [false, false, true, false, false, false], 'na terceira semana seguida no vermelho, e só uma vez');
  const amount = Number(/paga R\$ ([\d.]+)/.exec(helped[2])[1].replaceAll('.', ''));
  assert.equal(amount, BALANCE.eventMoney[1] * NETS.localGift);
  assert.ok(s.finance.history.some((w) => w.income.extras >= amount));
  assert.equal(s.finance.history[0].balance, s.club.money);
  checkState(s);
  // Caixa em dia zera a contagem.
  const t = brokeClub(1, 'faixa2');
  oweWeeks(t, 1);
  week(t); week(t);
  t.club.money = 1e9;
  t.finance.history = [];
  week(t);
  assert.equal(t.sim.redWeeks, 0);
});

test('pré-temporada: reforço contratado antes da estreia chega apresentado; no meio da temporada, não', () => {
  const s = start('pretemporada');
  s.club.money = 1e7;
  s.finance.history = [];
  // Janela de abertura (rodada 0): entrosamento neutro com o grupo.
  const first = sim.buyPlayer(s, s.market.listings[0].id);
  assert.deepEqual([first.ok, first.preseason], [true, true]);
  assert.ok(s.squad.every((p) => p === first.player || sim.bond(s, p.id, first.player.id) === LIFE.bondPreseason));
  assert.ok(LIFE.bondPreseason > LIFE.bondNeutral && LIFE.bondNew < LIFE.bondNeutral, 'a pré-temporada apresenta o reforço; no meio do ano ele chega estranho');
  assert.equal(sim.promotionBrief(s).preseason, true);
  week(s);
  // Depois da estreia: chega sem entrosamento, como sempre.
  const late = sim.buyPlayer(s, s.market.listings[0].id);
  assert.deepEqual([late.ok, late.preseason], [true, false]);
  assert.ok(s.squad.every((p) => p === late.player || sim.bond(s, p.id, late.player.id) === LIFE.bondNew));
  assert.equal(sim.promotionBrief(s).preseason, false);
  // Quem o auxiliar traz na virada para completar o elenco não fez pré-temporada.
  const t = start('pretemporada2');
  t.squad = t.squad.slice(0, 15);
  sim.autoLineup(t);
  finishAs(t, 1);
  const before = new Set(t.squad.map((p) => p.id));
  sim.startNextSeason(t);
  const fresh = t.squad.filter((p) => !before.has(p.id) && !p.youth);
  assert.ok(fresh.length >= 3);
  const old = t.squad.find((p) => before.has(p.id));
  for (const p of fresh) assert.ok(sim.bond(t, p.id, old.id) <= LIFE.bondNew + 2, `${p.nick}: ${sim.bond(t, p.id, old.id)}`);
  // Sem clube é um degrau abaixo do mercado: completar o elenco de graça não monta time de meio de tabela.
  assert.ok(avg(fresh.map((p) => p.ovr)) <= BALANCE.strength[1] + BALANCE.freeAgent + 2, `sem clube com força ${avg(fresh.map((p) => p.ovr)).toFixed(1)}`);
  // O aviso do acesso conta a regra enquanto a janela está aberta.
  const brief = sim.promotionBrief(t);
  assert.ok(brief.needed >= 1 && brief.market.better >= 1, JSON.stringify(brief.market));
  assert.match(brief.text, /Quem chega antes da estreia faz a pré-temporada com o grupo/);
});

test('conversa individual: acertar a tecla do jogador rende em campo por dois jogos; errar, tira', async () => {
  const s = start('tecla');
  const find = (trait) => s.squad.find((p) => p.traits.includes(trait) && sim.talkOptions(s, p.id).length);
  // Cobrança é a tecla do profissional; com o pavio curto, dá errado.
  const pro = s.squad.find((p) => p.traits.includes('professional') && !['hothead', 'quiet', 'vain'].some((t) => p.traits.includes(t)));
  const hot = find('hothead');
  const vain = find('vain');
  assert.ok(pro && hot && vain);
  let r = sim.talkToPlayer(s, pro.id, 'demand');
  assert.equal(r.ok, true);
  assert.deepEqual([pro.lift, pro.liftGames], [LIFE.talkLift, LIFE.talkGames]);
  const dose = (v) => String(v).replace('.', ',');
  assert.ok(r.effects.includes(`Força +${dose(LIFE.talkLift)} nos próximos 2 jogos`), r.effects.join(' | '));
  assert.equal(sim.playerMood(s, pro.id).talkEffect, `A conversa com você pegou: força +${dose(LIFE.talkLift)} nos próximos 2 jogos.`);
  r = sim.talkToPlayer(s, hot.id, 'demand');
  assert.deepEqual([hot.lift, hot.liftGames], [-LIFE.talkSlip, LIFE.talkGames]);
  assert.ok(r.effects.includes(`Força -${dose(LIFE.talkSlip)} nos próximos 2 jogos`));
  assert.ok(sim.playerMood(s, hot.id).talkEffect.startsWith(`A conversa com você caiu mal: força -${dose(LIFE.talkSlip)}`));
  // Elogio é a tecla do vaidoso; para quem não é vaidoso nem calado e está bem, é só um agrado.
  r = sim.talkToPlayer(s, vain.id, 'praise');
  assert.equal(vain.lift, LIFE.talkLift);
  const plain = start('tecla').squad.find((p) => !p.traits.includes('vain') && !p.traits.includes('quiet') && p.morale >= 45);
  const t = start('tecla');
  sim.talkToPlayer(t, plain.id, 'praise');
  assert.equal(sim.playerById(t, plain.id).lift, undefined);
  assert.equal(sim.playerMood(t, plain.id).talkEffect, null);
  // Vale força de verdade na vaga dele, pouco no time: uma conversa só não decide jogo.
  const clean = start('tecla');
  const starter = clean.squad.find((p) => clean.lineup.starters.includes(p.id) && p.pos === 'MID');
  starter.lift = LIFE.talkLift;
  const { syncTeam } = await import('../js/sim/lineup.js');
  syncTeam(clean);
  const lifted = clone(clean);
  delete starter.lift;
  syncTeam(clean);
  const mid = (x) => x.teams.find((team) => team.isPlayer).mid;
  assert.ok(LIFE.talkLift <= 1.5 && LIFE.talkSlip <= LIFE.talkLift, 'dose pequena');
  assert.ok(mid(lifted) >= mid(clean) && mid(lifted) - mid(clean) <= 1, `${mid(clean)} → ${mid(lifted)}`);
  // Dura dois jogos e some; a mesma tecla, repetida em menos de 5 semanas, não pega de novo.
  week(s);
  assert.equal(pro.liftGames, 1);
  assert.match(sim.playerMood(s, pro.id).talkEffect, /no próximo jogo\.$/);
  week(s);
  assert.deepEqual([pro.lift, pro.liftGames], [undefined, undefined]);
  assert.equal(sim.playerMood(s, pro.id).talkEffect, null);
  if (sim.talkOptions(s, pro.id).some((o) => o.id === 'demand')) {
    sim.talkToPlayer(s, pro.id, 'demand');
    assert.equal(pro.lift, undefined, 'repetiu a cobrança cedo demais');
  }
  checkState(s);
  // Na virada da temporada ninguém carrega o efeito.
  finishAs(s, 30);
  for (const p of s.squad) { p.lift = LIFE.talkLift; p.liftGames = 2; }
  sim.startNextSeason(s);
  assert.ok(s.squad.every((p) => p.lift === undefined && p.liftGames === undefined));
});

test('empréstimo de emergência: com o elenco cheio na hora da resposta, não registra ninguém', () => {
  const s = clubIn(2, 'emprestimo-lotado');
  const backs = s.squad.filter((p) => p.pos === 'DEF');
  for (const p of backs.slice(0, backs.length - 2)) p.injuredWeeks = 8;
  s.pendingEvent = null;
  assert.equal(untilLoan(s)?.id, 'emergencyLoan');
  // O jogador contratou até encher o elenco antes de responder.
  s.club.money = 1e9;
  s.finance.history = [];
  for (let guard = 0; s.squad.length < 25 && guard < 60; guard++) {
    for (const l of s.market.listings.slice()) if (s.squad.length < 25) sim.buyPlayer(s, l.id);
    if (s.squad.length < 25) { s.squad.push({ ...clone(s.squad[0]), id: `extra${guard}`, name: `Extra ${guard}`, nick: `Extra${guard}` }); }
  }
  assert.equal(s.squad.length, 25);
  const r = sim.resolveEvent(s, 0);
  assert.equal(r.ok, true);
  assert.match(r.lines[0], /^Elenco cheio: sem vaga para registrar .+, o empréstimo não saiu\.$/);
  assert.equal(s.squad.length, 25);
  assert.equal(s.pendingEvent, null);
});

test('sem clube não é dinheiro fácil: quem o auxiliar traz de graça não tem valor de revenda na temporada em que chega', () => {
  const s = start('revenda');
  s.squad = s.squad.slice(0, 15);
  sim.autoLineup(s);
  finishAs(s, 1);
  const before = new Set(s.squad.map((p) => p.id));
  sim.startNextSeason(s);
  assert.ok(s.squad.filter((p) => before.has(p.id)).every((p) => p.freeAgent === undefined), 'quem já era do clube não ganha a marca');
  const fresh = s.squad.filter((p) => p.freeAgent);
  assert.ok(fresh.length >= 3 && fresh.every((p) => !before.has(p.id) && p.contract.seasons === 1), `${fresh.length} sem clube`);
  const [a, b, c] = fresh;
  // Dispensar não rende nada, e a consulta do contrato avisa antes.
  assert.equal(sim.sellPrice(s, a.id), 0);
  assert.equal(sim.contractInfo(s, a.id).freeAgent, true);
  assert.match(sim.contractInfo(s, a.id).text, / Chegou sem clube: se sair nesta temporada, o clube não recebe nada\.$/);
  const money = s.club.money;
  const sold = sim.sellPlayer(s, a.id);
  assert.deepEqual([sold.ok, sold.price], [true, 0]);
  assert.equal(s.club.money, money);
  assert.equal(s.news[0].text, `${a.nick} foi dispensado.`);
  // Renovar e vender em seguida também não rende: a marca vale a temporada inteira.
  b.morale = 70;
  assert.equal(sim.renewContract(s, b.id).ok, true);
  assert.ok(b.contract.seasons >= 2);
  assert.equal(b.freeAgent, true);
  assert.equal(sim.sellPrice(s, b.id), 0);
  // Proposta de outro clube não vem por quem está de passagem, e a diretoria endividada não vende quem não vale nada.
  while (!s.season.over) { week(s); assert.ok(!s.offers.some((o) => sim.playerById(s, o.playerId)?.freeAgent)); }
  // Na virada, quem renovou e ficou é jogador do clube como outro qualquer; quem não renovou foi embora.
  sim.startNextSeason(s);
  assert.ok(!sim.playerById(s, c.id), 'sem renovar, sai no fim do contrato');
  const stayed = sim.playerById(s, b.id);
  assert.ok(stayed && stayed.freeAgent === undefined);
  assert.ok(sim.sellPrice(s, b.id) > 0);
  assert.equal(sim.contractInfo(s, b.id).freeAgent, undefined);
  assert.ok(!/Chegou sem clube/.test(sim.contractInfo(s, b.id).text));
  checkState(s);
});
