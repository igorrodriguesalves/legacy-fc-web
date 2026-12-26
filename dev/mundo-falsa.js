// Simulação de mentira do mundo vivo (contrato v1.5, seção 16): os formatos são os do contrato, os números e os textos são inventados.
// Só é usada por dev/mundo.html. `quadro` escolhe a situação: calmo | bets | crise | festa | guerra | classico | degola | comum.
const no = (reason) => ({ ok: false, reason });
const clamp = (n) => Math.max(0, Math.min(100, n));

const EVENTS = {
  bets: { id: 'bets', kind: 'law', title: 'Lei tira as casas de aposta da camisa', text: 'Uma lei nova proibiu propaganda de aposta em clube de futebol. Quem tinha contrato assinado perde o dinheiro no fim do mês, e a fila por patrocínio de verdade dobrou de tamanho.', weeksLeft: 14, effects: ['Casa de apostas proibida em camisa, placa e estádio', 'Propostas de patrocínio: -15%'] },
  crise: { id: 'crise', kind: 'economy', title: 'Mês apertado no comércio', text: 'Com o dinheiro curto, a família escolhe entre o ingresso e a feira. O bar do estádio sente junto.', weeksLeft: 5, effects: ['Procura por ingresso: -10%', 'Bar e comida: -20%', 'Pedida salarial: -6%'] },
  cota: { id: 'cota', kind: 'football', title: 'Nova cota de TV para a divisão', text: 'A emissora renovou com a liga e os prêmios subiram. Todo mundo recebe, quem fica em cima recebe mais.', weeksLeft: null, effects: ['Prêmio de fim de temporada: +25%'] },
  obra: { id: 'obra', kind: 'city', title: 'Avenida nova na porta do estádio', text: 'A prefeitura abriu a pista e o ponto de ônibus agora fica em frente ao portão 3.', weeksLeft: 1, effects: ['Ingresso vende 8% mais', 'Custo de obra: +6%'] },
};
const RULES = { bannedSectors: [], sponsorMarket: 1, ticketDemand: 1, barIncome: 1, wageDemand: 1, marketPrices: 1, prizes: 1, buildCost: 1, youthGrowth: 1, awayFans: true, flares: 'tolerated', var: false };

/** Situações: mundo, organizada, tribunal, o que vale o jogo e o árbitro. */
const FRAMES = {
  comum: { headline: 'Chuva fina e campo pesado na rodada', on: [], rules: {}, sup: { relation: 62, heat: 18, band: 1 } },
  calmo: { headline: 'Semana calma: a bola é que manda', on: [], rules: {}, log: [], sup: { relation: 55, heat: 30, band: 0, size: 38 } },
  bets: { headline: 'Aposta sai da camisa e clubes correm atrás de patrocínio', on: ['bets'], rules: { bannedSectors: ['apostas'], sponsorMarket: 0.85 }, sup: { relation: 62, heat: 28, band: 1, on: { tickets: true } } },
  crise: { headline: 'Aperto no bolso esvazia arquibancada pelo país', on: ['bets', 'crise', 'cota', 'obra'], rules: { bannedSectors: ['apostas', 'cervejaria'], sponsorMarket: 0.85, ticketDemand: 0.98, barIncome: 0.8, prizes: 1.25, buildCost: 1.06, var: true, flares: 'banned' }, sup: { relation: 40, heat: 55, band: 2 } },
  festa: { headline: 'Bateria nova da Fúria vira assunto na cidade', on: ['cota'], rules: { prizes: 1.25, var: true, flares: 'allowed' }, sup: { relation: 91, heat: 9, band: 3, size: 2140, on: { tickets: true, travel: true, instruments: true } }, stakes: { derby: true, decisive: 'title', text: 'Clássico na última rodada. Quem vencer levanta a taça.' }, ref: { name: 'Osvaldo Trindade', style: 'deixa jogar', var: true } },
  classico: { headline: 'Cidade dividida: é semana de clássico', on: [], rules: { awayFans: false }, sup: { relation: 70, heat: 48, band: 2, size: 460 }, stakes: { derby: true, decisive: null, text: 'O bairro não fala de outra coisa. Derrota aqui pesa a semana inteira.' }, ref: { name: 'Juvenal Pitombo', style: 'caseiro', var: false } },
  degola: { headline: 'Conta da degola: três clubes, uma vaga', on: ['crise'], rules: { ticketDemand: 0.9, barIncome: 0.8 }, sup: { relation: 33, heat: 66, band: 1 }, stakes: { derby: false, decisive: 'relegation', text: 'Ponto hoje vale por dois. Quem perder dorme na zona.' }, ref: { name: 'Clodoaldo Meirelles', style: 'confuso', var: false } },
  guerra: { headline: 'Briga na arquibancada vai parar no tribunal', on: ['bets', 'crise'], rules: { bannedSectors: ['apostas'], sponsorMarket: 0.85, ticketDemand: 0.9, barIncome: 0.8, flares: 'banned' }, sup: { relation: 14, heat: 88, band: 2, size: 510, policy: { flares: 'ban', organized: 'restrict' } }, punish: { closedDoors: 2, sectorBan: 1, touchlineBan: 1 },
    stakes: { derby: false, decisive: 'promotion', text: 'Três pontos hoje e a vaga fica na mão.' }, ref: { name: 'Hermínio Falcão', style: 'rigoroso', var: false },
    pending: [{ id: 'p1', text: 'Sinalizador aceso no segundo tempo contra o rival. O árbitro relatou na súmula.', when: 'Pena começa depois da próxima rodada', canAppeal: true, appealCost: 1800 }, { id: 'p2', text: 'Copo arremessado no bandeirinha.', when: 'Julgamento em 3 rodadas', canAppeal: { ok: false, reason: 'O prazo de recurso abre depois do julgamento.' }, appealCost: 0 }] },
};
const BAND = ['Sem instrumentos', 'Surdo e caixa', 'Bateria montada', 'Bateria completa'];
const relationLabel = (v) => (v < 25 ? 'Rompida' : v < 42 ? 'Azeda' : v < 58 ? 'Morna' : v < 76 ? 'Boa' : 'Fechada com o clube');
const heatLabel = (v) => (v < 25 ? 'Tranquila' : v < 50 ? 'Inquieta' : v < 70 ? 'Fervendo' : 'No limite');

/** Lances de incidente, um de cada tipo, para a lista e os avisos. side/favors do ponto de vista do mandante. */
export const INCIDENTS = [
  ['ref:penalty', 'save', 'home', 'home', 90, 'Trombada na área e o juiz aponta a marca. O banco deles não acredita.'],
  ['ref:no-penalty', 'foul', 'home', 'away', 0, 'Puxão de camisa na cara do juiz. Ele manda seguir.'],
  ['ref:goal-off', 'miss', 'home', 'away', 40, 'Bola na rede, bandeira no alto. No replay, a linha era a mesma.', 'goal-off:offside'],
  ['ref:goal-on', 'goal', 'away', 'away', 30, 'Dominou no braço e guardou. O juiz validou.'],
  ['ref:red', 'red', 'home', 'away', 60, 'Chegou atrasado e viu vermelho direto. Era para amarelo.'],
  ['ref:var', 'miss', 'away', null, 180, 'Chamado na cabine: toque de mão antes do gol.', 'goal-off:var'],
  ['crowd:flares', 'foul', 'home', null, 70, 'A organizada acende o setor e a fumaça toma o gramado.'],
  ['crowd:mosaic', 'kickoff', 'home', null, 0, 'Mosaico de ponta a ponta na entrada do time.'],
  ['crowd:protest', 'foul', 'home', null, 0, 'Faixa de cabeça para baixo e torcida de costas.'],
  ['crowd:brawl', 'foul', 'away', null, 240, 'Empurra-empurra na divisa das torcidas. A polícia faz o cordão.'],
  ['crowd:objects', 'foul', 'home', null, 90, 'Voa copo no gramado e o bandeirinha chama o juiz.'],
  ['crowd:invasion', 'foul', 'home', null, 120, 'Torcedor pula o alambrado para abraçar o camisa 10.'],
  ['crowd:chant', 'foul', 'home', null, 60, 'Canto fora da linha. O sistema de som pede respeito.'],
].map(([kind, type, side, favors, stops, text, evKind], i) => ({ minute: 6 + i * 6, type, side, playerId: null, playerName: '', text, score: kind === 'ref:goal-on' ? [0, 1] : [0, 0], ...(evKind ? { kind: evKind } : {}), incident: { minute: 6 + i * 6, kind, side, favors, stops, text, ...(kind === 'ref:var' ? { decision: 'goal-off' } : {}) } }));

export const EVENTS_ASK = {
  juiz: { id: 'juiz:coletiva', title: 'O microfone está ligado', body: 'A imprensa quer saber do gol anulado. A torcida também.', options: [{ label: 'Reclamar na coletiva', effectText: 'Humor da torcida +4; relação com a organizada +2; risco de multa e gancho no tribunal' }, { label: 'Pedir os áudios à federação', effectText: 'Demora, mas pressiona o próximo árbitro' }, { label: 'Engolir e seguir', effectText: 'Moral do elenco +2; humor da torcida -2' }] },
  torcida: { id: 'torcida:cobranca', title: 'Visita no portão do CT', body: 'Vinte integrantes da organizada esperam na porta do treino. Querem falar com o treinador antes do próximo jogo.', options: [{ label: 'Receber três deles', effectText: 'Tensão -16; relação +6; moral do elenco -3' }, { label: 'Chamar a segurança', effectText: 'Moral do elenco +2; relação -9; tensão +5' }] },
  mundo: { id: 'mundo:bets', title: 'Última semana da aposta na camisa', body: 'A lei passa a valer no domingo. A marca oferece um bônus para ficar até o último dia.', options: [{ label: 'Aceitar o bônus', effectText: '+R$ 4 mil agora. Parte da torcida torce o nariz' }, { label: 'Recusar e tirar já', effectText: 'Patrocinador novo vê com bons olhos' }] },
};

export function fakeWorld(base, state, quadro = 'comum') {
  const F = FRAMES[quadro] || FRAMES.comum, list = F.on.map((id) => EVENTS[id]), rules = { ...RULES, ...F.rules }, sup = F.sup;
  const me = base.playerTeam(state);
  state.world = { active: list.map(({ ...e }) => ({ ...e, started: { season: state.season.number, round: Math.max(0, state.season.round - 1) } })), rules, log: F.log || [{ season: 2, round: 3, id: 'lei-seca', title: 'Cerveja liberada no estádio' }, { season: 1, round: 9, id: 'unica', title: 'Clássicos com torcida única' }, { season: 1, round: 2, id: 'base', title: 'Dinheiro público para a base' }] };
  state.supporters = { name: quadro === 'crise' ? 'Movimento Raça e Tradição' : 'Fúria da Vila', size: sup.size || 184, relation: sup.relation, heat: sup.heat, band: sup.band, support: { tickets: false, travel: false, instruments: false, ...sup.on }, policy: { flares: 'tolerate', organized: 'welcome', ...sup.policy }, record: sup.heat > 60 ? { incidents: 3, fines: 4200 } : { incidents: 0, fines: 0 } };
  state.discipline = { closedDoors: 0, sectorBan: 0, awayBan: 0, touchlineBan: 0, ...F.punish, pending: (F.pending || []).map((p) => ({ id: p.id, kind: 'flares', text: p.text, round: p.when })) };
  const costs = { tickets: 180, travel: 320, instruments: 90 }, S = state.supporters, D = state.discipline;
  let asks = [{ id: 'listen', label: 'Ouvir as queixas', hint: 'De graça. Baixa um pouco a tensão', cost: 0 }, { id: 'drums', label: 'Dar um bumbo novo', hint: 'A bateria cresce e a relação também', cost: 900 }, { id: 'truce', label: 'Propor trégua até o fim do turno', hint: 'Só funciona se confiarem em você', cost: 0 }, { id: 'warn', label: 'Cobrar limite', hint: 'Mostra firmeza. Podem levar a mal', cost: 0 }];
  const rival = state.teams.find((t) => !t.isPlayer && t !== base.nextFixture(state)?.opponent) || state.teams[1];
  me.rivalId = F.stakes?.derby ? base.nextFixture(state)?.opponent.id : rival.id;
  const others = () => state.match?.others || [];
  const until = (st) => (st.match ? others().map((g) => { const goals = g.goals.filter((x) => x.minute <= st.match.minute), n = (s) => goals.filter((x) => x.side === s).length; return { g, goals, score: [n('home'), n('away')] }; }) : []);
  const f = {
    worldInfo: () => ({ headline: F.headline, active: list.map((e) => ({ id: e.id, kind: e.kind, title: e.title, text: e.text, left: e.weeksLeft, effects: e.effects })), rules }),
    supportersInfo: () => ({ name: S.name, size: S.size, relation: S.relation, relationLabel: relationLabel(S.relation), heat: S.heat, heatLabel: heatLabel(S.heat), band: S.band, bandLabel: BAND[S.band], support: S.support, policy: S.policy,
      text: S.heat > 70 ? 'A paciência acabou. A faixa já está de cabeça para baixo.' : S.relation > 80 ? 'Cantam os noventa minutos, chova ou faça sol.' : 'O pessoal comparece, mas quer ver raça.', risks: S.heat > 70 ? ['Mais uma derrota em casa e a confusão é quase certa.'] : S.policy.flares === 'tolerate' && S.band > 1 ? ['Sinalizador no próximo jogo pode render multa.'] : [], asks, costs }),
    setSupport(st, k, on) { if (on && state.club.money < costs[k]) return no('O caixa não cobre esse apoio.'); S.support[k] = on; S.relation = clamp(S.relation + (on ? 6 : -8)); if (k === 'instruments') S.band = Math.max(0, Math.min(3, S.band + (on ? 1 : -1))); return { ok: true }; },
    setStandPolicy(st, k, v) { S.policy[k] = v; if (v === 'ban') { S.relation = clamp(S.relation - 14); S.heat = clamp(S.heat + 10); } return { ok: true }; },
    talkToSupporters(st, id) { const a = asks.find((x) => x.id === id); if (!a) return no('Essa conversa já passou.'); if (a.cost > state.club.money) return no('Falta caixa para isso.'); state.club.money -= a.cost; asks = []; S.relation = clamp(S.relation + 8); S.heat = clamp(S.heat - 12); if (id === 'drums') S.band = Math.min(3, S.band + 1); return { ok: true, text: 'Palavra dada é palavra cumprida, presidente. Domingo a gente canta.', effects: ['Relação +8', 'Tensão −12'] }; },
    disciplineInfo: () => ({ lines: D.closedDoors ? ['O próximo jogo em casa é sem torcida: bilheteria zero.', 'O patrocinador máster pediu explicação.'] : [], closedDoors: D.closedDoors, sectorBan: D.sectorBan, awayBan: D.awayBan, touchlineBan: D.touchlineBan, pending: (F.pending || []).filter((p) => D.pending.some((x) => x.id === p.id)) }),
    appealPunishment(st, id) { state.club.money -= 1800; D.pending = D.pending.filter((p) => p.id !== id); return { ok: true, text: 'O tribunal trocou o jogo de portões fechados por multa. Dá para respirar.' }; },
    matchStakes: () => (F.stakes ? { ...F.stakes, label: { title: 'Vale o título', promotion: 'Vale o acesso', relegation: 'Vale a permanência' }[F.stakes.decisive] || 'Clássico', referee: F.ref } : { derby: false, decisive: null, label: 'Jogo de campeonato', text: 'Rodada comum da Várzea: valem os três pontos.' }),
    refereeInfo: () => F.ref || { name: 'Nivaldo Serrote', style: 'confuso', var: rules.var },
    refereeReport: () => ({ name: F.ref?.name || 'Nivaldo Serrote', style: F.ref?.style || 'confuso', grade: { festa: 8, classico: 6.5 }[quadro] ?? 3.5, text: { festa: 'Deixou a bola rolar e passou despercebido. Elogio maior não há.' }[quadro] || 'Perdeu o jogo de vista depois do gol anulado.',
      errors: quadro === 'festa' ? [] : [{ minute: 18, text: 'Gol legal anulado por impedimento.', favors: 'away' }, { minute: 52, text: 'Pênalti não marcado em cima do centroavante.', favors: 'away' }, { minute: 77, text: 'Falta invertida que quase deu gol.', favors: 'home' }] }),
    liveRound: (st) => until(st).map(({ g, goals, score }) => { const a = base.teamById(st, g.homeId), b = base.teamById(st, g.awayId), last = goals[goals.length - 1]; return { homeId: a.id, awayId: b.id, home: a.name, away: b.name, homeShort: a.short, awayShort: b.short, score, lastGoal: last ? { minute: last.minute, side: last.side } : null }; }),
    liveTable(st) {
      const r = st.season.round, now = until(st), row = st.season.fixtures[r].map((g) => { const o = now.find((x) => x.g.homeId === g.homeId); return { ...g, score: o ? o.score : st.match && g.homeId === st.match.homeId ? st.match.score : null }; });
      return base.leagueTable({ ...st, season: { ...st.season, fixtures: st.season.fixtures.map((x, i) => (i === r ? row : x)) } });
    },
    resolveEvent(st, i) { const ev = state.pendingEvent; if (!ev || !ev.options[i]) return no('Essa decisão já foi tomada.'); state.pendingEvent = null; return { ok: true, lines: [['A coletiva rendeu manchete e a arquibancada aplaudiu.', 'A federação abriu processo.'], ['O pedido foi protocolado. Resposta em duas rodadas.'], ['Vida que segue. O vestiário agradeceu o silêncio.']][i] || ['Feito.'] }; },
  };
  return { ...base, ...f };
}

/** Partida pela metade, com os outros jogos sorteados. muitos = rodada cheia de gols. */
export function fakeMatch(base, state, sim, { muitos = false, minute = 0 } = {}) {
  const fx = base.nextFixture(state), games = state.season.fixtures[fx.round].filter((g) => g.homeId !== fx.homeId);
  let x = 99; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const others = games.map((g, i) => ({ homeId: g.homeId, awayId: g.awayId, goals: Array.from({ length: muitos ? 5 : 1 + (i % 3) }, () => ({ minute: 3 + Math.floor(rnd() * 86), side: rnd() < 0.55 ? 'home' : 'away' })).sort((a, b) => a.minute - b.minute) }));
  if (muitos && others[1]) others[1].goals[0].minute = others[0].goals[0].minute;      // dois gols no mesmo minuto
  const st = sim.matchStakes(state), d = state.discipline;
  state.match = { round: fx.round, homeId: fx.homeId, awayId: fx.awayId, isHome: fx.isHome, minute, half: minute > 45 ? 2 : 1, score: [0, 0], attendance: 60, capacity: 80, onPitch: [], bench: [], subsLeft: 5, events: [], stats: { shots: [4, 3], onTarget: [2, 1], possession: [54, 46] }, finished: false,
    stakes: { derby: !!st?.derby, decisive: st?.decisive || null, label: st?.label || '' }, atmosphere: { organized: 0.7, band: state.supporters.band, flares: false, mosaic: false, protest: false, tension: 0.4, closedDoors: fx.isHome && d.closedDoors > 0, awayFans: state.world.rules.awayFans }, referee: sim.refereeInfo(state), incidents: [], others };
  return state.match;
}
