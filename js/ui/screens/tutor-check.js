// O auxiliar que evita prejuízo: lê a decisão antes de ela valer e aponta o risco com o número real.
// Só consultas da simulação, sem DOM. Quem decide é sempre o jogador.
import * as realSim from '../../sim/index.js';

const brl = (n) => `${n < 0 ? '−' : ''}R$\u00a0${Math.abs(Math.round(n)).toLocaleString('pt-BR')}`;
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const nick = (p) => p.nick || p.name;
const both = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);
/** Até três nomes; o resto vira número. */
const some = (l, f) => (l.length > 3 ? `${l.slice(0, 2).map(f).join(', ')} e mais ${l.length - 2}` : both(l.map(f)));
const POS = { GK: ['goleiro', 'goleiros'], DEF: ['defensor', 'defensores'], MID: ['meio-campista', 'meio-campistas'], ATT: ['atacante', 'atacantes'] };
const fit = (p) => !(p.injuredWeeks > 0) && !(p.suspended > 0);
const RANK = { perigo: 2, atencao: 1, dica: 0 };
const copy = (state) => JSON.parse(JSON.stringify({ ...state, news: [], finance: { history: [] } }));

function kit(state, sim) {
  const ask = (name, ...a) => { try { return typeof sim[name] === 'function' ? sim[name](state, ...a) ?? null : null; } catch { return null; } };
  const byId = (id) => sim.playerById(state, id), squad = state.squad.filter((p) => !p.temp), starters = state.lineup.starters;
  const need = (pos) => (pos === 'GK' ? 1 : sim.FORMATIONS[state.lineup.formation][pos]);
  /** Despesa fixa da semana e quanto dela é coberto sem bilheteria. */
  const f = ask('weeklyForecast'), fixed = f ? f.expense.wages + f.expense.upkeep : 0, steady = f ? Object.entries(f.income).reduce((n, [k, v]) => n + (['tickets', 'prize', 'sales'].includes(k) ? 0 : v || 0), 0) : 0;
  return { state, sim, ask, byId, squad, starters, need, fixed, steady, money: state.club.money };
}
const warn = (nivel, titulo, porque, sugestao, seguirMesmoAssim, atalho = null) => ({ nivel, titulo, porque, sugestao, seguirMesmoAssim, atalho });

/** Quanto sobra depois de gastar, contra a despesa fixa de cada semana. */
function purse(c, cost, extra, act) {
  const left = c.money - cost, weekly = c.fixed + extra, hole = Math.max(0, weekly - c.steady);
  if (cost <= 0 || left < 0 || !weekly) return null;      // sem caixa a própria simulação barra
  if (left >= hole * 3 && left >= weekly) return null;
  const weeks = hole ? Math.floor(left / hole) : 9;
  return warn(left < weekly ? 'perigo' : 'atencao', 'O caixa fica no osso', `Sobram ${brl(left)}, e a despesa fixa ${extra > 0 ? 'passa a ser' : 'é'} de ${brl(weekly)} por semana.${hole && weeks < 3 ? ` Sem jogo em casa, isso ${weeks < 1 ? 'não cobre nem uma semana' : `dura ${count(weeks, 'semana', 'semanas')}`}.` : ''}`,
    'Espere a próxima renda de casa ou feche um patrocínio antes.', act, { label: 'Ver finanças', go: 'finance:resumo' });
}

function selling(c, p, act) {
  if (!p) return [];
  const out = [], ready = c.squad.filter((x) => x !== p && x.pos === p.pos && fit(x)).length, need = c.need(p.pos), plays = c.starters.includes(p.id), [one, many] = POS[p.pos];
  const free = /^Dispensar/.test(act), sell = free ? 'dispensar' : 'vender';      // quem chegou sem clube sai por zero: o conselho fala em dispensa, não em venda
  if (ready < need) out.push(warn('perigo', `Falta ${one} sem ele`, `Sem ${nick(p)}, ${ready ? `sobra${ready > 1 ? 'm' : ''} ${count(ready, one, many)}` : `não sobra nenhum ${one}`} para ${count(need, 'vaga', 'vagas')} no time.`, `Contrate alguém da posição antes de ${sell}.`, act, { label: 'Ver o mercado', go: 'market' }));
  else if (plays && ready === need) out.push(warn('atencao', 'Ele é titular e não tem reserva', `Sem ${nick(p)}, ${ready > 1 ? 'ficam' : 'fica'} ${count(ready, one, many)} para ${count(need, 'vaga', 'vagas')}: uma lesão e alguém joga improvisado.`, `Traga um reserva primeiro. ${free ? 'Dispense' : 'Venda'} depois.`, act, { label: 'Ver o mercado', go: 'market' }));
  else if (p.pos === 'GK' && ready === need) out.push(warn('atencao', 'Fica sem goleiro reserva', `Sem ${nick(p)}, sobra um goleiro só. Se ele se machucar ou for suspenso, alguém da linha vai para o gol.`, `Contrate outro goleiro antes de ${sell} este.`, act, { label: 'Ver mercado', go: 'market' }));
  const pals = (c.ask('playerSocial', p.id)?.friends || []).map((x) => c.byId(x.id)).filter((x) => x && c.starters.includes(x.id));
  if (pals.length) out.push(warn('atencao', 'Mexe com o vestiário', `${both(pals.map(nick))} ${pals.length > 1 ? 'são amigos' : 'é amigo'} dele e ${pals.length > 1 ? 'vão' : 'vai'} sentir a saída por semanas.`, `Se ${sell}, use uma conversa da semana com quem fica.`, act));
  if (c.state.lineup.captainId === p.id) out.push(warn('atencao', 'É o seu capitão', `${nick(p)} usa a braçadeira. O elenco inteiro perde moral quando o capitão sai.`, 'Passe a braçadeira antes, com o time ganhando.', act, { label: 'Ver o vestiário', go: 'squad:locker' }));
  return out;
}

const RULES = {
  sell: (c, d) => selling(c, c.byId(d.playerId), c.ask('sellPrice', d.playerId) === 0 ? 'Dispensar mesmo assim' : 'Vender mesmo assim'),      // quem chegou sem clube sai por zero: é dispensa
  'accept-bid': (c, d) => { const o = (c.state.offers || []).find((x) => x.id === d.offerId); return selling(c, o && c.byId(o.playerId), 'Aceitar mesmo assim'); },
  'refuse-bid': (c, d) => {
    const o = (c.state.offers || []).find((x) => x.id === d.offerId), p = o && c.byId(o.playerId);
    if (!p) return [];
    const spare = c.squad.filter((x) => x !== p && x.pos === p.pos && fit(x)).length >= c.need(p.pos) + (c.starters.includes(p.id) ? 1 : 0), direct = c.ask('sellPrice', p.id) || 0;
    if (o.price >= p.value * 1.05 && (spare || c.money < 0)) return [warn('atencao', 'A proposta é boa', `Pagam ${brl(o.price)} por ${nick(p)}, que vale ${brl(p.value)}. Vendendo por conta própria, o clube recebe ${brl(direct)}.`, `Há reserva na posição: dá para vender sem abrir buraco.`, 'Recusar mesmo assim')];
    return (p.traits || []).includes('ambitious') ? [warn('atencao', 'Ele quer ir', `${nick(p)} é ambicioso e não vai gostar de ficar. Moral dele hoje: ${Math.round(p.morale)} de 100.`, 'Se recusar, converse com ele ainda nesta semana.', 'Recusar mesmo assim')] : [];
  },
  buy: (c, d) => {
    const l = c.state.market.listings.find((x) => x.id === d.listingId);
    if (!l) return [];
    const out = [purse(c, l.price, l.player.wage, 'Contratar mesmo assim')], p = l.player, mine = c.squad.filter((x) => x.pos === p.pos), better = mine.filter((x) => x.ovr >= p.ovr).length;
    if (better >= c.need(p.pos) + (p.pos === 'GK' ? 1 : 2) && p.pot < p.ovr + 6) out.push(warn('atencao', 'Já tem gente melhor', `${count(better, 'jogador', 'jogadores')} da posição ${better === 1 ? 'tem' : 'têm'} força igual ou maior que ${p.ovr}. Ele custa ${brl(l.price)} e ${brl(p.wage)} por semana para ficar no banco.`, 'Guarde o dinheiro para uma posição carente.', 'Contratar mesmo assim'));
    return out;
  },
  build: (c, d) => { const b = c.sim.buildingInfo(c.state, d.id), n = b?.next; if (!n || !b.canUpgrade.ok) return []; return [purse(c, n.cost, n.upkeep - b.upkeep, 'Construir mesmo assim'),
    d.id === 'stadium' && emptyHouse(c, b, n)]; },
  venture: (c, d) => { const v = (c.ask('listVentures') || []).find((x) => x.id === d.id), n = v?.next; if (!n || !v.canBuild.ok) return []; const gain = n.weekly - v.weekly - ((n.upkeep || 0) - (v.upkeep || 0)), out = [purse(c, n.cost, (n.upkeep || 0) - (v.upkeep || 0), 'Construir mesmo assim')];
    if (gain <= 0) out.push(warn('perigo', 'Hoje não se paga', `A renda prevista não cobre a manutenção: ${brl(gain)} por semana.`, 'Espere a torcida crescer.', 'Construir mesmo assim')); else if (n.cost / gain > 90) out.push(warn('atencao', 'Demora a se pagar', `Custa ${brl(n.cost)} e deixa ${brl(gain)} por semana: são ${Math.round(n.cost / gain)} semanas para voltar o dinheiro.`, 'Ampliar o estádio ou crescer a torcida costuma vir antes.', 'Construir mesmo assim')); return out; },
  sponsor: (c, d) => {
    const o = (c.ask('sponsorOffers') || []).find((x) => x.id === d.offerId);
    if (!o || o.blocked) return [];
    const out = [], goal = c.ask('objectives'), act = 'Assinar mesmo assim';
    if (o.penalty > 0) { const gain = o.weekly - (o.replaces?.weekly || 0), weeks = gain > 0 ? Math.ceil(o.penalty / gain) : Infinity;
      if (weeks > 6) out.push(warn(gain <= 0 || o.penalty > c.money * 0.3 ? 'perigo' : 'atencao', 'A multa pesa', `Trocar agora custa ${brl(o.penalty)} de multa. ${gain > 0 ? `O ganho é de ${brl(gain)} por semana: leva ${weeks} semanas para compensar.` : 'E a marca nova nem paga mais.'}`, 'Deixe o contrato atual vencer.', act)); }
    if (o.target && goal && (o.target < goal.target || (c.state.season.round >= 4 && goal.position > o.target + 1))) out.push(warn('atencao', 'A meta é dura', `O contrato exige ${o.target}º lugar ou melhor. Hoje o time está em ${goal.position}º, e a diretoria pediu ${goal.target}º. Sem bater, a marca paga menos ou sai.`, 'Peça para tirar a cláusula na contraproposta.', act));
    if (o.fanEffect <= -3) out.push(warn('atencao', 'A torcida não gosta', `A marca é malvista na arquibancada, e o humor da torcida está em ${Math.round(c.state.club.fansMood)} de 100.`, 'Veja se outra proposta da mesa paga perto disso.', act));
    if (o.seasonsLeft >= 3) out.push(warn('atencao', 'Contrato longo prende', `São ${o.seasonsLeft} temporadas a ${brl(o.weekly)} por semana. Se o clube subir, o valor fica para trás e sair custa multa.`, 'Tente encurtar o prazo na contraproposta.', act));
    return out;
  },
  'decline-sponsor': (c, d) => {
    const o = (c.ask('sponsorOffers') || []).find((x) => x.id === d.offerId), rest = (c.ask('sponsorOffers') || []).filter((x) => x.id !== d.offerId && x.slot === o?.slot);
    return o && !o.blocked && !o.replaces && o.weekly > 0 && !rest.length && o.weekly >= c.steady * 0.15 ? [warn('atencao', 'O espaço fica vazio', `São ${brl(o.weekly)} por semana, e não há outra proposta para esse espaço.`, 'Tente a contraproposta antes de recusar.', 'Recusar mesmo assim')] : [];
  },
  'drop-sponsor': (c, d) => { const x = (c.ask('sponsorSlots') || []).flatMap((s) => s.deals).find((y) => y.id === d.dealId); return x && x.weekly > 0 ? [warn(x.penalty > c.money * 0.3 ? 'perigo' : 'atencao', 'Rescindir sai caro', `${x.penalty ? `A multa é de ${brl(x.penalty)}, e o` : 'O'} clube deixa de receber ${brl(x.weekly)} por semana. A credibilidade também cai.`, 'Procure uma proposta melhor antes de romper.', 'Rescindir mesmo assim')] : []; },
  starter: (c, d) => {
    const p = c.byId(d.playerId), pos = c.sim.slotPositions?.(c.state.lineup.formation)[d.slot];
    if (!p) return [];
    const out = [], act = 'Escalar mesmo assim', f = c.ask('playerFitness', p.id);
    if (p.injuredWeeks > 0) out.push(warn('perigo', 'Ele está machucado', `${nick(p)} volta em ${count(p.injuredWeeks, 'rodada', 'rodadas')}.`, 'Escolha outro da posição.', act));
    if (p.suspended > 0) out.push(warn('perigo', 'Ele está suspenso', `${nick(p)} cumpre mais ${count(p.suspended, 'rodada', 'rodadas')} de suspensão.`, 'Escolha outro da posição.', act));
    if (pos === 'GK' && p.pos !== 'GK') out.push(warn('perigo', 'Ele não é goleiro', `${nick(p)} é ${POS[p.pos][0]}. No gol, rende menos da metade.`, 'Escale um goleiro.', act));
    else if (pos && p.pos !== pos) out.push(warn('atencao', 'Fora de posição', `${nick(p)} é ${POS[p.pos][0]} e vai jogar de ${POS[pos][0]}. ${dent(c, d)}`, 'Só improvise se não houver ninguém inteiro da posição.', act));
    if (fit(p) && f?.risk === 'alto') out.push(warn('atencao', 'Ele está no limite', `${nick(p)} tem ${Math.round(f.energy)} de energia, com risco alto de lesão.`, 'Poupe uma rodada: a energia volta.', act));
    return out;
  },
  substitute: (c, d) => {
    if (d.auto) return [];      // troca automática: o próprio auxiliar já escolheu
    const p = c.byId(d.inId), o = c.byId(d.outId);
    if (!p || !o) return [];
    const slot = c.state.match?.sim?.slots?.find((s) => s.id === d.outId)?.pos || o.pos, out = [], act = 'Trocar mesmo assim';
    if (slot === 'GK' && p.pos !== 'GK') out.push(warn('perigo', 'Vai ficar sem goleiro', `${nick(p)} é ${POS[p.pos][0]} e entraria no gol.`, 'Escolha um goleiro do banco.', act));
    else if (p.pos !== slot) out.push(warn('atencao', 'Fora de posição', `${nick(p)} é ${POS[p.pos][0]} e entra na vaga de ${POS[slot][0]}.`, 'Veja se há alguém da posição no banco.', act));
    if (c.state.match?.subsLeft === 1 && c.state.match.minute < 70) out.push(warn('atencao', 'É a última troca', `Ainda faltam ${90 - c.state.match.minute} minutos. Se alguém se machucar, o time termina com dez.`, 'Guarde para o fim, se der.', act));
    return out;
  },
  play: (c) => {
    const act = 'Jogar mesmo assim', issue = (c.ask('lineupIssues') || [])[0], out = [], xi = c.starters.map(c.byId), pos = c.sim.slotPositions?.(c.state.lineup.formation) || [];
    if (issue) out.push(warn('perigo', 'O time tem pendência', `${issue}.`, 'Toque em Resolver ou troque você mesmo.', act, { label: 'Ver escalação', go: 'squad:lineup' }));
    if (xi[0] && xi[0].pos !== 'GK') out.push(warn('perigo', 'Time sem goleiro', `${nick(xi[0])} está no gol e é ${POS[xi[0].pos][0]}.`, 'Escale um goleiro.', act, { label: 'Ver escalação', go: 'squad:lineup' }));
    const spent = xi.filter((p) => p && fit(p) && c.ask('playerFitness', p.id)?.risk === 'alto'), odd = xi.filter((p, i) => i && p && pos[i] && p.pos !== pos[i]);
    if (spent.length) out.push(warn(spent.length > 2 ? 'perigo' : 'atencao', 'Tem gente no bagaço', `${some(spent, (p) => `${nick(p)} (energia ${Math.round(p.energy)})`)} ${spent.length > 1 ? 'entram' : 'entra'} com risco alto de lesão.`, 'Rode o time nesta rodada.', act, { label: 'Ver escalação', go: 'squad:lineup' }));
    if (odd.length) out.push(warn('atencao', 'Jogador fora de posição', `${both(odd.slice(0, 3).map(nick))} ${odd.length > 1 ? 'jogam improvisados' : 'joga improvisado'} hoje.`, 'Mude a formação ou escale alguém da posição.', act, { label: 'Ver escalação', go: 'squad:lineup' }));
    return out;
  },
  ticket: (c, d) => {
    const now = c.state.club.ticketPrice, ref = c.ask('refPrice'), mood = Math.round(c.state.club.fansMood);
    if (!(d.price > now) || !ref) return [];
    const gate = (price) => { try { return c.sim.weeklyForecast({ ...c.state, club: { ...c.state.club, ticketPrice: price } }).income.tickets; } catch { return 0; } }, a = gate(now), b = gate(d.price), out = [];
    if (mood < 45) out.push(warn('perigo', 'A torcida já está irritada', `O humor está em ${mood} de 100. Subir de ${brl(now)} para ${brl(d.price)} agora piora o clima.`, 'Espere uma vitória para mexer no preço.', 'Subir mesmo assim'));
    if (a > 0 && b < a) out.push(warn('atencao', 'Vai render menos', `Com o ingresso a ${brl(d.price)}, a bilheteria prevista cai de ${brl(a)} para ${brl(b)}.`, `Fique perto de ${brl(ref)}, a referência da divisão.`, 'Subir mesmo assim'));
    else if (d.price > ref * 1.3) out.push(warn('atencao', 'Preço salgado', `A referência da divisão é ${brl(ref)}. Acima de ${brl(ref * 1.3)}, a torcida perde humor a cada rodada.`, 'Suba aos poucos.', 'Subir mesmo assim'));
    return out;
  },
  supporters: (c) => {
    const i = c.ask('supportersInfo'), go = { label: 'Falar com eles', go: 'supporters' };
    if (!i || !(i.asks || []).length) return [];
    if (i.heat >= 62) return [warn('perigo', 'A organizada está por um fio', `A tensão está em ${Math.round(i.heat)} de 100. ${i.risks?.[0] || 'Pode ter protesto e confusão.'}`, 'Faça uma reunião antes do próximo jogo.', 'Deixar para depois', go)];
    return i.relation < 32 ? [warn('atencao', 'A organizada desconfia de você', `A relação está em ${Math.round(i.relation)} de 100: menos festa e menos pressão a favor em casa.`, 'Reunião ou apoio com ingresso e caravana ajuda.', 'Deixar para depois', go)] : [];
  },
  press: (c, d) => {
    const q = (c.ask('conferenceInfo')?.questions || []).find((x) => x.id === d.questionId), a = q?.answers.find((x) => x.id === d.answerId);
    if (!a) return [];
    const p = Math.round(c.ask('pressInfo')?.pressure || 0), out = { provocar: ['perigo', 'Isso acende o adversário'], juiz: ['perigo', 'Pode parar no tribunal'], confiante: ['atencao', 'A frase volta se não ganhar'], seco: ['atencao', 'O repórter não esquece'], expor: ['atencao', 'Expõe o jogador'], reforco: ['atencao', 'É promessa com prazo'] }[a.tone];
    const calm = q.answers.find((x) => ['humilde', 'blindar', 'elogiar', 'bancar', 'franco'].includes(x.tone));
    return out ? [warn(out[0], out[1], `${a.hint}. A pressão hoje é ${p} de 100.`, calm ? `Caminho mais seguro: "${calm.label}"` : 'Responda sem citar ninguém.', 'Falar mesmo assim')] : [];
  },
  /** Saída de um dilema: só fala quando o custo aperta o caixa ou o efeito piora o que já está ruim. */
  event: (c, d) => {
    const ev = c.state.pendingEvent, o = ev?.options[d.option], text = o?.effectText || '', act = 'Escolher mesmo assim';
    if (!o) return [];
    const cost = ev.data?.[`cost${d.option}`] || Number((text.match(/Caixa\s*[-−]\s*R\$\s*([\d.]+)/i) || [])[1]?.replace(/\./g, '') || 0), out = [];
    const tight = purse(c, cost, 0, act);
    if (tight) out.push({ ...tight, atalho: null, sugestao: 'Se der, escolha uma saída sem custo.' });
    const heat = c.state.supporters?.heat, up = Number((text.match(/tensão\s*\+(\d+)/i) || [])[1] || 0);
    if (up && heat >= 60) out.push(warn('atencao', 'A arquibancada já está quente', `A tensão está em ${Math.round(heat)} de 100 e sobe mais ${up}. Confusão pode virar processo.`, 'Veja se outra saída acalma a organizada.', act));
    return out;
  },
  training: (c) => {
    const t = c.state.training, avg = Math.round(c.squad.reduce((n, p) => n + p.energy, 0) / (c.squad.length || 1)), tired = c.squad.filter((p) => p.energy < 65).length, go = { label: 'Ver o treino', go: 'squad:training' };
    if (t.intensity === 'hard' && tired >= 5) return [warn('atencao', 'Treino forte com elenco cansado', `${tired} jogadores estão abaixo de 65 de energia, e a média é ${avg}. O risco de lesão no treino sobe.`, 'Alivie a carga por uma semana.', 'Manter o treino', go)];
    if (t.focus === 'rest' && avg >= 88) return [warn('atencao', 'Semana parada', `O elenco já está com ${avg} de energia. Descanso seguido tira ritmo de jogo, e quase ninguém evolui.`, 'Volte para o equilibrado ou o técnico.', 'Manter o descanso', go)];
    return t.focus === 'balanced' && t.intensity === 'normal' && avg >= 85 ? [warn('dica', 'O treino está no padrão', `O elenco tem ${avg} de energia: dá para treinar com objetivo nesta semana.`, 'Técnico evolui mais; físico cansa menos no jogo.', 'Deixar assim', go)] : [];
  },
  contracts: (c) => {
    const { round, totalRounds, over } = c.state.season, end = c.squad.filter((p) => p.contract?.seasons <= 1 && (['key', 'starter'].includes(p.role) || c.starters.includes(p.id)));
    if (!end.length || (!over && round < totalRounds * 0.6)) return [];
    const total = end.reduce((n, p) => n + p.value, 0);
    return [warn(over ? 'perigo' : 'atencao', 'Contrato acabando', `${some(end, nick)} ${end.length > 1 ? 'saem' : 'sai'} de graça na virada. ${end.length > 1 ? 'Juntos, valem' : 'Vale'} ${brl(total)}.`, 'Renove antes de virar a temporada.', over ? 'Virar mesmo assim' : 'Deixar para depois', { label: 'Ver contratos', go: 'squad:list' })];
  },
};
/** Obra no estádio com a casa vazia. */
function emptyHouse(c, b, n) {
  const fx = c.sim.nextFixture(c.state), f = fx?.isHome && c.ask('weeklyForecast'), cap = c.sim.stadiumCapacity(c.state), crowd = f && c.state.club.ticketPrice ? Math.round(f.income.tickets / c.state.club.ticketPrice) : null;
  return crowd !== null && crowd < cap * 0.7 ? warn('atencao', 'A casa ainda não enche', `O próximo jogo deve ter ${crowd.toLocaleString('pt-BR')} pessoas em ${cap.toLocaleString('pt-BR')} lugares. A manutenção sobe para ${brl(n.upkeep)} por semana.`, 'Baixe o ingresso ou cresça a torcida antes de ampliar.', 'Construir mesmo assim') : null;
}
/** Quanto a improvisação tira do time: a troca é feita numa cópia. */
function dent(c, d) {
  try {
    const st = copy(c.state), me = c.sim.playerTeam(st).id, a = c.sim.teamStrength(st, me).ovr;
    if (!c.sim.setStarter(st, d.slot, d.playerId).ok) return '';
    const b = c.sim.teamStrength(st, me).ovr;
    return b < a ? `A força do time cai de ${a} para ${b}.` : 'Ele rende menos ali do que na posição dele.';
  } catch { return ''; }
}

export const CHECK_KINDS = Object.keys(RULES);
/**
 * Chame antes de confirmar uma decisão. null = nada a dizer.
 * → { nivel: 'perigo' | 'atencao' | 'dica', titulo, porque, sugestao, seguirMesmoAssim, atalho: { label, go } | null, outros: [aviso] }
 */
export function assistantCheck(state, decision, sim = realSim) {
  const rule = RULES[decision?.kind];
  if (!rule || !state?.club) return null;
  try {
    const list = [].concat(rule(kit(state, sim), decision)).filter(Boolean).sort((a, b) => RANK[b.nivel] - RANK[a.nivel]);
    return list.length ? { ...list[0], outros: list.slice(1) } : null;
  } catch (err) { console.info('Auxiliar:', err && err.message); return null; }
}
