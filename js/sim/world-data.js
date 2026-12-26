// Mundo vivo: instituições inventadas, tabelas de chance e textos. Pesquisa e desenho em docs/EVENTOS.md.
export const FEDERATION = 'Federação Geral da Bola';
export const FED_SHORT = 'FGB';
export const COURT = 'Tribunal do Tapetão';
export const BET_SECTOR = 'apostas';   // id do setor em commercial-data.js

// ---------- eventos de mundo ----------
export const BASE_RULES = {
  bannedSectors: [],
  sponsorMarket: 1,
  ticketDemand: 1,
  barIncome: 1,
  wageDemand: 1,
  marketPrices: 1,
  prizes: 1,
  buildCost: 1,
  youthGrowth: 1,
  recovery: 1,             // energia recuperada na semana (calendário apertado)
  awayFans: true,          // false = clássico com torcida única
  flares: 'tolerated',
  var: false,
};
export const FACTORS = ['sponsorMarket', 'ticketDemand', 'barIncome', 'wageDemand', 'marketPrices', 'prizes', 'buildCost', 'youthGrowth', 'recovery'];
export const VAR_FROM = 4;               // árbitro de vídeo nas duas divisões de cima
export const FACTOR_LABEL = {
  sponsorMarket: 'Propostas de patrocínio',
  ticketDemand: 'Procura por ingresso',
  barIncome: 'Bar e comida',
  wageDemand: 'Pedida salarial',
  marketPrices: 'Preço de jogador',
  prizes: 'Prêmio de fim de temporada',
  buildCost: 'Custo de obra',
  youthGrowth: 'Evolução dos garotos',
  recovery: 'Recuperação de energia',
};

// Eventos por temporada: nenhum, um ou dois. Consequência de outro evento ocupa a vaga do próximo.
export const WORLD_PLAN = { none: 0.05, two: 0.45 };

/* Cada evento: kind, tone (-1 ruim, 0 neutro, 1 bom para o caixa), group (não convivem dois do mesmo grupo), rest (temporadas até
   poder voltar), weight por divisão, seasons (duração em temporadas) ou weeks (em rodadas), effects(divisão), next: [[id | null, chance]],
   dilemma: decisão que ele traz ao jogador. only: 'next' = só nasce de outro evento. */
const all = (v) => [v, v, v, v, v, v];
export const WORLD_EVENTS = {
  betBan: {
    kind: 'law', tone: -1, group: 'bets', rest: 6, weight: [0.8, 2.2, 2.6, 2.6, 2.6, 2.6], seasons: [1, 1.9],
    title: 'Aposta fora do futebol',
    text: 'Uma lei nova proibiu casa de apostas em camisa, placa e nome de estádio. Muito clube ficou sem máster da noite para o dia, e as outras marcas pagam menos porque sobra espaço.',
    effects: (div) => ({ bannedSectors: [BET_SECTOR], sponsorMarket: [0.97, 0.93, 0.89, 0.86, 0.84, 0.84][div] }),
    end: 'Acabou a proibição das casas de apostas no futebol.',
    next: [['betRules', 0.65], ['betLapse', 0.35]],
  },
  betRules: {
    only: 'next', kind: 'law', tone: 1, group: 'bets', rest: 6, seasons: [0.6, 1],
    title: 'Aposta volta com regra',
    text: 'A casa de apostas pode patrocinar de novo, com cadastro, aviso na placa e nada na camisa dos garotos. O dinheiro voltou, e a disputa por espaço puxa todo mundo para cima.',
    effects: (div) => ({ sponsorMarket: [1.02, 1.06, 1.1, 1.12, 1.12, 1.12][div] }),
    end: 'O mercado de patrocínio se acomodou depois da volta das apostas.',
  },
  betLapse: {
    only: 'next', kind: 'law', tone: 1, group: 'bets', rest: 6, seasons: [0.4, 0.7],
    title: 'A proibição caducou',
    text: 'Ninguém votou a lei no prazo, e a proibição das apostas perdeu a validade. As marcas voltam a conversar, ainda com um pé atrás.',
    effects: (div) => ({ sponsorMarket: [1.01, 1.04, 1.06, 1.08, 1.08, 1.08][div] }),
    end: 'O mercado de patrocínio voltou ao normal.',
  },
  recession: {
    kind: 'economy', tone: -1, group: 'economia', rest: 3, weight: all(1.5), seasons: [0.6, 1.1],
    title: 'Dinheiro curto',
    text: 'A crise apertou o bolso: o torcedor escolhe jogo, o patrocinador corta verba. Em compensação, jogador e empresário baixaram a pedida.',
    effects: () => ({ sponsorMarket: 0.88, ticketDemand: 0.94, barIncome: 0.9, wageDemand: 0.94, marketPrices: 0.88 }),
    end: 'A economia respirou, e o torcedor voltou a gastar.',
    dilemma: 'crise',
  },
  boom: {
    kind: 'economy', tone: 1, group: 'economia', rest: 3, weight: all(1.4), seasons: [0.6, 1.1],
    title: 'Dinheiro girando',
    text: 'Emprego em alta e carteira cheia: estádio, bar e patrocínio sentem primeiro. Salário e preço de jogador sobem junto.',
    effects: () => ({ sponsorMarket: 1.13, ticketDemand: 1.05, barIncome: 1.1, wageDemand: 1.05, marketPrices: 1.1 }),
    end: 'A fase de dinheiro fácil passou.',
  },
  dryLaw: {
    kind: 'law', tone: -1, group: 'cerveja', rest: 4, weight: [0.6, 1, 1.2, 1.2, 1.2, 1.2], seasons: [0.7, 1.3],
    title: 'Lei seca no estádio',
    text: 'Cerveja proibida em dia de jogo, do portão para dentro. O bar sente no caixa; a polícia promete arquibancada mais calma.',
    effects: () => ({ barIncome: 0.65, ticketDemand: 0.97 }),
    calm: 0.8,                           // confusão de arquibancada
    end: 'Caiu a lei seca no estádio.',
    next: [['beerBack', 1]],
    dilemma: 'lei-seca',
  },
  beerBack: {
    only: 'next', kind: 'law', tone: 1, group: 'cerveja', rest: 4, seasons: [0.4, 0.8],
    title: 'A cerveja voltou',
    text: 'Liberada a venda de cerveja no estádio, em copo de plástico e até o intervalo. A fila do bar já dobra a esquina.',
    effects: () => ({ barIncome: 1.25, ticketDemand: 1.03 }),
    end: 'A novidade da cerveja passou, e o bar voltou ao movimento normal.',
  },
  singleCrowd: {
    kind: 'law', tone: 0, group: 'torcida', rest: 4, weight: [0.3, 0.8, 1.1, 1.1, 1.1, 1.1], seasons: [0.8, 1.6],
    title: 'Clássico de torcida única',
    text: 'Depois de confusão em outros estádios, a Promotoria mandou: em clássico, só entra a torcida da casa. Menos festa, menos encrenca.',
    effects: () => ({ awayFans: false }),
    end: 'As duas torcidas voltam a dividir o clássico.',
  },
  tvDeal: {
    kind: 'football', tone: 1, group: 'tv', rest: 4, weight: [0.2, 0.8, 1.2, 1.4, 1.4, 1.4], seasons: [1, 2],
    title: 'Cota de TV renovada',
    text: 'As emissoras brigaram pelo campeonato e o contrato novo veio mais gordo. O dinheiro entra no prêmio de fim de temporada.',
    effects: () => ({ prizes: 1.15 }),
    end: 'Venceu o contrato de TV que engordava o prêmio.',
    dilemma: 'cota-tv',
  },
  tvCut: {
    kind: 'football', tone: -1, group: 'tv', rest: 4, weight: [0.1, 0.5, 0.8, 0.9, 0.9, 0.9], seasons: [0.8, 1.2],
    title: 'Emissora pediu desconto',
    text: 'A audiência caiu, a emissora renegociou, e o bolo do campeonato encolheu. O corte aparece no prêmio de fim de temporada.',
    effects: () => ({ prizes: 0.87 }),
    end: 'O contrato de TV voltou ao valor cheio.',
  },
  youthLaw: {
    kind: 'law', tone: 1, group: 'base', rest: 4, weight: all(1.1), seasons: [1, 1.8],
    title: 'Incentivo para a base',
    text: 'Empresa que investe em esporte de formação paga menos imposto. Clube com garoto no elenco já faz fila para se inscrever.',
    effects: () => ({ youthGrowth: 1.12 }),
    end: 'Acabou o prazo do incentivo para a base.',
    dilemma: 'base',
  },
  tightCalendar: {
    kind: 'football', tone: -1, group: 'calendario', rest: 3, weight: [0.3, 0.8, 1.1, 1.3, 1.4, 1.4], weeks: [8, 12],
    title: 'Calendário espremido',
    text: `A ${FEDERATION} encaixou jogo no meio da semana e cortou folga. Quem não rodar o elenco vai chegar de língua de fora.`,
    effects: () => ({ recovery: 0.86 }),
    end: 'O calendário voltou ao normal, e o elenco voltou a ter folga.',
    dilemma: 'calendario',
  },
  roadWorks: {
    kind: 'city', tone: -1, group: 'obra', rest: 6, weight: [0.8, 1.1, 1.1, 1, 0.9, 0.8], weeks: [6, 9],
    title: 'Rua do estádio em obra',
    text: 'A prefeitura abriu a avenida para fazer um corredor de ônibus até o estádio. Por enquanto é poeira, desvio e gente chegando no segundo tempo.',
    effects: () => ({ ticketDemand: 0.94 }),
    end: 'Ficou pronta a obra na rua do estádio.',
    next: [['busLane', 1]],
    dilemma: 'canteiro',
  },
  busLane: {
    only: 'next', kind: 'city', tone: 1, group: 'obra', rest: 6, seasons: [0.9, 1.4],
    title: 'Ônibus na porta do estádio',
    text: 'O corredor ficou pronto e deixa o torcedor a duas quadras do portão. O bairro valorizou e o domingo de jogo encheu.',
    effects: () => ({ ticketDemand: 1.05, barIncome: 1.08 }),
    end: 'O corredor de ônibus virou rotina no bairro.',
  },
  stadiumCredit: {
    kind: 'economy', tone: 1, group: 'cimento', rest: 3, weight: all(1), seasons: [0.6, 1],
    title: 'Crédito para obra',
    text: 'Um banco abriu linha para reforma de estádio e centro de treinamento. Quem tem projeto na gaveta constrói mais barato.',
    effects: () => ({ buildCost: 0.88 }),
    end: 'Fechou a linha de crédito para obra.',
  },
  cementUp: {
    kind: 'economy', tone: -1, group: 'cimento', rest: 3, weight: all(0.9), seasons: [0.5, 0.9],
    title: 'Cimento nas alturas',
    text: 'Cimento e ferro dispararam, e todo orçamento de obra veio refeito para cima.',
    effects: () => ({ buildCost: 1.12 }),
    end: 'O preço do material de construção baixou.',
  },
  flaresBan: {
    kind: 'law', tone: -1, group: 'sinalizador', rest: 4, weight: [0.3, 0.7, 0.9, 1, 1, 1], seasons: [0.8, 1.4],
    title: 'Sinalizador na mira',
    text: `O ${COURT} avisou: fumaça na arquibancada agora é multa certa, e em dobro. Reincidente perde o setor.`,
    effects: () => ({ flares: 'banned' }),
    end: 'O tribunal afrouxou a regra do sinalizador.',
  },
  flaresZone: {
    kind: 'law', tone: 1, group: 'sinalizador', rest: 4, weight: [0.5, 0.8, 0.8, 0.8, 0.8, 0.8], seasons: [0.8, 1.4],
    title: 'Setor de festa liberado',
    text: 'Fumaça e sinalizador liberados na entrada dos times, com bombeiro ao lado e setor marcado. A festa ficou mais bonita e parou de dar multa.',
    effects: () => ({ flares: 'allowed', ticketDemand: 1.02 }),
    end: 'Acabou a autorização do setor de festa.',
  },
  busStrike: {
    kind: 'city', tone: -1, group: 'cidade', rest: 2, weight: all(0.9), weeks: [2, 3],
    title: 'Greve de ônibus',
    text: 'Os ônibus pararam na garagem. Quem mora longe vai ouvir o jogo no rádio.',
    effects: () => ({ ticketDemand: 0.86 }),
    end: 'Os ônibus voltaram a rodar.',
  },
  cityParty: {
    kind: 'city', tone: 1, group: 'cidade', rest: 2, weight: all(1), weeks: [3, 5],
    title: 'Mês de festa na cidade',
    text: 'Aniversário da cidade, feriado esticado e parente de visita: todo mundo quer programa, e o jogo virou um deles.',
    effects: () => ({ ticketDemand: 1.08, barIncome: 1.12 }),
    end: 'Acabou o mês de festa na cidade.',
  },
  salaryCap: {
    kind: 'football', tone: 0, group: 'gasto', rest: 4, weight: [0.1, 0.6, 1, 1.1, 1.1, 1.1], seasons: [1, 1.6],
    title: 'Teto de gasto',
    text: `A ${FEDERATION} limitou a folha salarial à receita de cada clube. Empresário reclama, tesoureiro sorri.`,
    effects: () => ({ wageDemand: 0.93, marketPrices: 0.93 }),
    end: 'Caiu o teto de gasto dos clubes.',
  },
  hotMarket: {
    kind: 'economy', tone: 0, group: 'gasto', rest: 3, weight: all(0.9), seasons: [0.4, 0.7],
    title: 'Mercado inflacionado',
    text: 'Duas vendas milionárias encheram o mercado de dinheiro. Agora todo lateral vale o dobro na conversa do empresário.',
    effects: () => ({ marketPrices: 1.14, wageDemand: 1.03 }),
    end: 'O preço dos jogadores voltou para a terra.',
  },
};

// ---------- tribunal ----------
// Multa leve por divisão, em R$. A Série A real paga de R$ 3 mil a R$ 200 mil; a escala acompanha a economia do jogo.
export const FINE = [90, 700, 3500, 12000, 45000, 110000];
export const TRIAL_WEEKS = [3, 4];       // rodadas entre o fato e o julgamento
export const COURT_RULES = {
  // case: chance de virar processo; fine: peso da multa; closed, sector, away: [chance, mínimo, máximo] de jogos
  'crowd:flares': { case: 0.45, fine: 1, label: 'Sinalizador na arquibancada' },
  'crowd:chant': { case: 0.7, fine: 1.2, label: 'Canto ofensivo contra a arbitragem' },
  'crowd:objects': { case: 0.9, fine: 1.8, sector: [0.35, 1, 1], closed: [0.18, 1, 1], label: 'Objetos atirados no gramado' },
  'crowd:invasion': { case: 1, fine: 2.4, sector: [0.4, 1, 2], closed: [0.5, 1, 1], label: 'Invasão de campo' },
  // Primeira briga: quase sempre só multa. Reincidente (outra nesta temporada ou na anterior) pega a pena pesada, em `again`.
  'crowd:brawl': { case: 1, fine: 3.2, sector: [0.25, 1, 1], away: [0.25, 1, 1], again: { sector: [0.6, 1, 2], closed: [0.6, 1, 2], away: [0.7, 1, 3] }, label: 'Briga na arquibancada' },
  coach: { case: 1, fine: 1.3, touchline: [0.65, 1, 2], label: 'Declaração contra a arbitragem' },
  // Briga em campo (fights.js): multa ao clube e, no julgamento, jogo a mais para quem brigou (VERDICT, em fight-data.js).
  'fight:players': { case: 0.7, fine: 0.7, label: 'Briga entre jogadores' },
  'fight:final': { case: 1, fine: 2.2, label: 'Confusão geral depois do apito' },
};
export const COURT_ODDS = {
  acquit: 0.12, named: 0.28,             // absolvição; entregar os responsáveis soma
  appealLess: 0.5, appealSame: 0.36,     // o resto piora
  flaresRepeat: 3, flaresSector: 0.4,    // a partir do 3º caso de sinalizador na temporada
};

// ---------- arquibancada ----------
export const SUPPORTER_NAMES = [
  'Garganta de Ferro', 'Turma do Barranco', 'Povo do Cimento', 'Trovão do Alambrado', 'Batucada do Portão Três', 'Pulmão da Vila',
  'Voz do Barro', 'Surdo de Terceira', 'Barulho Bom', 'Domingo Inteiro', 'Turma da Laje', 'Rouquidão',
];
// Portões fechados: fatia da vantagem de casa que sobra (viagem, campo conhecido). Pesquisa em docs/EVENTOS.md.
export const CLOSED_EDGE = 0.5;
// Chance por jogo em casa, com organizada comum, sem clássico nem decisão.
export const CROWD_ODDS = {
  mosaic: 0.045, flares: 0.07, objects: 0.016, chant: 0.013, invasion: 0.007, brawl: 0.013,
  brawlRest: [0.2, 0.5],                  // policiamento dobrado: o que sobra da chance se já teve briga nesta temporada, e na anterior
  brawlBig: 0.2,                          // briga em clássico ou jogo que decide: um a cada cinco, com a organizada comum (o dono quer ver isso de vez em quando)
  derby: 1.7, decisive: 1.35, division: [0.8, 0.9, 1, 1.05, 1.1, 1.15],
  away: 0.4,                              // festa e confusão da torcida do rival, na casa dele
};
export const CROWD_STOPS = { 'crowd:mosaic': [0, 0], 'crowd:protest': [0, 0], 'crowd:flares': [60, 210], 'crowd:chant': [60, 120], 'crowd:objects': [90, 270], 'crowd:invasion': [180, 420], 'crowd:brawl': [300, 720] };

// {t}: time da torcida. Cada bloco tem variação suficiente para não repetir de um jogo para o outro.
export const CROWD_LINES = {
  'crowd:mosaic': [
    'A arquibancada inteira levanta os papéis: mosaico nas cores do {t}.',
    'Bandeirão descendo, papel picado voando: a torcida do {t} caprichou na recepção.',
    'Que festa! O mosaico do {t} cobre a arquibancada de ponta a ponta.',
    'A bateria puxa, os papéis sobem, e a casa do {t} vira um quadro.',
    'O time entra debaixo de papel picado, com mosaico pronto na torcida do {t}.',
  ],
  'crowd:flares': [
    'Sinalizador aceso atrás do gol. O juiz espera a fumaça baixar.',
    'A fumaça da torcida do {t} toma conta da área, e o jogo para um pouco.',
    'Ninguém enxerga o goleiro: tem sinalizador aceso na torcida do {t}.',
    'Acenderam sinalizador na torcida do {t}. O juiz cruza os braços e espera.',
    'A arquibancada do {t} some na fumaça, e o bandeirinha pede para parar.',
    'Fumaça na beira do campo. O capitão do {t} pede para apagarem o sinalizador.',
  ],
  'crowd:flares:allowed': [
    'Fumaça nas cores do {t} na entrada do time, no setor combinado. Bonito de ver.',
    'Setor de festa aceso: a fumaça sobe nas cores do {t}, com o bombeiro do lado.',
    'O {t} entra no meio da fumaça colorida, tudo combinado com a segurança.',
    'Sinalizador só na entrada, como combinado: a casa do {t} fica colorida, e o jogo começa na hora.',
  ],
  'crowd:protest': [
    'Faixa de cabeça para baixo, e a organizada do {t} de costas para o campo. É protesto.',
    'Silêncio no setor da organizada: a torcida do {t} protesta de braço cruzado.',
    'A bateria do {t} não toca. A torcida estendeu uma faixa só: "Queremos raça".',
    'A organizada do {t} deixou o setor vazio na entrada do time. O recado chegou ao gramado.',
  ],
  'crowd:chant': [
    'O canto ofensivo contra o juiz corre a arquibancada. Ele para o jogo e anota na súmula.',
    'O alto-falante pede o fim das ofensas ao juiz. A torcida do {t} canta mais alto.',
    'O juiz ouve o próprio nome no canto da torcida do {t}, e não era elogio. Jogo parado.',
    'Coro contra o juiz na torcida do {t}. Ele chama o delegado do jogo e aponta para a arquibancada.',
  ],
  'crowd:objects': [
    'Voa copo no gramado. O juiz para o jogo e chama o capitão do {t}.',
    'Chinelo, copo e rádio de pilha: a beira do campo virou feira. Jogo parado.',
    'Uma chuva de copos perto do bandeirinha. O juiz avisa: mais um, e ele encerra.',
    'O gandula recolhe três copos e um guarda-chuva. A torcida do {t} exagerou.',
    'Jogaram um copo cheio no escanteio, e o juiz manda parar até limparem.',
  ],
  'crowd:invasion': [
    'Torcedor no gramado! A segurança corre atrás, e o jogo para.',
    'Um grupo de torcedores do {t} pulou a grade e entrou em campo. Jogo parado.',
    'Tem gente a mais no gramado: três torcedores do {t} driblam a segurança inteira.',
    'Invasão de campo. Os jogadores se juntam no meio e esperam o gramado esvaziar.',
  ],
  'crowd:brawl': [
    'Correria na arquibancada, e o juiz para o jogo. Os jogadores pedem calma à torcida.',
    'Empurra-empurra no setor da torcida do {t}. A polícia faz um cordão, e o jogo espera.',
    'Confusão na divisa das torcidas. O juiz tira os times da beira do campo e aguarda.',
    'Abre um clarão na arquibancada do {t}: é briga. O jogo só volta quando a polícia der sinal.',
  ],
};

// ---------- arbitragem ----------
export const REF_STYLES = [
  { id: 'caseiro', weight: 3 }, { id: 'rigoroso', weight: 3 }, { id: 'deixa jogar', weight: 3 }, { id: 'confuso', weight: 2 },
];
export const REF_ODDS = {
  any: 0.33, second: 0.1,                 // chance de polêmica no jogo e de uma segunda
  derby: 1.15, decisive: 1.15, video: 1.08,
  style: { caseiro: 1, rigoroso: 1.05, 'deixa jogar': 0.95, confuso: 1.3 },
  // Peso de cada lance e chance de o juiz ter errado na decisão de campo.
  kinds: {
    penalty: { weight: 0.24, wrong: 0.65 },
    'no-penalty': { weight: 0.22, wrong: 0.6 },
    'goal-off': { weight: 0.3, wrong: 0.55 },
    'goal-on': { weight: 0.1, wrong: 1 },
    red: { weight: 0.14, wrong: 0.55 },
  },
  lean: {                                 // cada estilo puxa mais para um tipo de lance
    caseiro: {}, rigoroso: { penalty: 1.4, red: 1.7, 'no-penalty': 0.6 }, 'deixa jogar': { 'no-penalty': 1.8, penalty: 0.6, red: 0.4 }, confuso: { 'goal-on': 1.4 },
  },
  homeTilt: { caseiro: 0.1, other: 0.02 },   // quanto o erro pende para o mandante com o estádio cheio
  review: 0.75, fix: 0.75,                // vídeo: chance de chamar o lance e de consertar o erro
  penalty: [0.76, 0.92],                  // gol, defesa, fora
};

// {p} jogador, {t} time dele, {o} adversário, {g} goleiro que defende. A cena encena o que a frase conta:
// gol anulado sem vídeo é sempre bandeira levantada; nos blocos de gol, REF_KINDS dá a jogada de cada frase.
export const REF_LINES = {
  'penalty:wrong': [
    '{p} cai na área, e o juiz vai direto à marca da cal. Na imagem, ninguém encostou.',
    'Bola no peito do zagueiro, e o juiz dá pênalti para o {t}. O {o} não acredita.',
    '{p} tropeça na própria perna, e o juiz marca pênalti. O {o} cerca o homem do apito.',
    'Falta fora da área, e o juiz corre para a marca da cal: pênalti para o {t}. Errou por um passo.',
    'Dividida limpa do zagueiro do {o}, e o juiz vê pênalti em {p}. Só ele viu.',
  ],
  'penalty:right': [
    'Pênalti para o {t}! O {o} cerca o juiz, mas o empurrão foi claro.',
    'O juiz demora, olha para o bandeira e marca: pênalti para o {t}. O {o} reclama.',
    'Puxão de camisa dentro da área, e o juiz não perdoa: pênalti para o {t}.',
    '{p} chega antes na bola e leva o tranco: pênalti para o {t}.',
  ],
  // Desfecho do pênalti: entra depois da frase da marcação, no mesmo lance. A cena lê pistas no texto inteiro (clues, em js/scene/director/keyrule.js):
  // "meio", "canto", "espera", "força", "enche", "rasteiro", "espalma", "por cima" e "trave" só aparecem onde a batida é essa mesma.
  'penalty:goal': ['{p} bate no canto: GOL do {t}!', '{p} cobra com força: GOL do {t}!', '{p} espera {g} cair e rola para o outro lado: GOL!', '{p} vai de bico, no meio: GOL do {t}!', '{p} bate rasteiro, no cantinho: GOL do {t}!', '{p} enche o pé, e a bola estufa a rede: GOL!'],
  'penalty:save': ['{p} bate, e {g} defende!', '{p} cobra, e {g} pega no canto.', 'Voa {g} no canto e espalma a cobrança de {p}.', '{p} escolhe o canto, e {g} também: defesa.'],
  'penalty:miss': ['{p} manda por cima.', '{p} acerta a trave, e a zaga afasta.'],
  'no-penalty:wrong': [
    '{p} é derrubado na área, e o juiz manda seguir. Era pênalti para o {t}.',
    'A bola bate no braço do zagueiro do {o}, o {t} inteiro pede pênalti, e o juiz faz que não viu.',
    'Agarram {p} pela camisa na pequena área. O juiz estava de frente e não marcou.',
    '{p} passa pelo marcador e é calçado. O juiz abre os braços, segue o jogo, e o {t} não acredita.',
    'Carrinho por trás em {p}, dentro da área, e nada de apito. O banco do {t} invade a beira do campo.',
  ],
  'no-penalty:right': [
    '{p} cai na área e pede pênalti. O juiz manda levantar, e a torcida do {t} chia.',
    'Dividida forte na área do {o}. O {t} pede pênalti, o juiz diz que foi na bola.',
    'A bola bate no braço colado ao corpo. O {t} reclama, o juiz explica e segue.',
    '{p} se atira na área, e o juiz não cai na conversa. O {t} esperneia.',
  ],
  'goal-off:wrong': [
    '{p} balança a rede, mas a bandeira sobe. Na imagem, ele estava na mesma linha: o {t} foi prejudicado.',
    'Rede balançando, e o bandeirinha levanta o braço. {p} tinha dois zagueiros dando condição.',
    'Gol legal do {t}, e o bandeira inventou impedimento de {p}. O banco inteiro foi reclamar.',
    '{p} sai de trás da zaga, faz e comemora. A bandeira sobe, e só ela viu impedimento.',
  ],
  'goal-off:right': [
    'Rede balançando, festa do {t}... e a bandeira levantada. {p} estava impedido.',
    '{p} marca e sai comemorando sozinho: impedimento, não valeu.',
    '{p} faz, a torcida do {t} grita, e o bandeirinha acaba com a festa. Impedido por um palmo.',
    'Não valeu! {p} se adiantou um passo antes do lançamento, e a bandeira subiu.',
  ],
  'goal-on:wrong': [
    'GOL do {t}! {p} estava impedido, a bandeira não subiu, e o juiz confirmou. O {o} cerca o bandeirinha.',
    'GOL do {t}! {p} empurra o zagueiro, sobe sozinho e cabeceia. O juiz dá o gol assim mesmo.',
    'GOL do {t}! {p} pega o rebote em posição de impedimento, e o bandeira dormiu no ponto.',
    'GOL do {t}! {p} completa o cruzamento um metro à frente de todo mundo, e ninguém levanta a bandeira.',
  ],
  'red:wrong': [
    '{p} divide na bola e leva o vermelho direto. Exagero do juiz, e o {t} fica com um a menos.',
    'Falta comum no meio-campo, e o juiz expulsa {p}. Ninguém entendeu, nem o {o}.',
    'O juiz puxa o vermelho para {p} num lance de amarelo. O {t} segue com um a menos.',
    '{p} escorrega, acerta o adversário sem querer e é expulso. O {t} paga caro.',
  ],
  'red:right': [
    'O juiz pensa, pensa e tira o vermelho: {p} está fora, e o {t} reclama muito.',
    'Vermelho para {p}. Lance duro, decisão dura, e o {t} com um a menos.',
    '{p} deixa a sola na dividida. O {t} pede amarelo, o juiz mostra o vermelho.',
    'Expulso! {p} era o último homem e chegou de sola. O {t} fica com um a menos.',
  ],
  'var:penalty-off': [
    'O juiz dá pênalti para o {t}, o vídeo chama, e ele volta atrás. Nada de pênalti.',
    'Pênalti marcado em {p}... e desmarcado. No monitor, o juiz viu que não houve toque.',
    '{p} já estava com a bola na marca quando o juiz foi ao vídeo e cancelou o pênalti.',
    'O vídeo salva o {o}: a falta em {p} foi fora da área, e o pênalti cai.',
  ],
  'var:penalty': [
    'O juiz manda seguir, mas o vídeo chama: pênalti para o {t}.',
    'O jogo já ia longe quando a cabine chamou. O juiz vê a imagem e marca: pênalti para o {t}.',
    'Ninguém tinha visto o puxão em {p}. O vídeo viu: pênalti para o {t}.',
    'O juiz desenha a telinha no ar, vai ao monitor e volta com a mão na marca da cal: pênalti para o {t}.',
  ],
  'var:goal': [
    'A bandeira anula o gol, o vídeo traça a linha e devolve: GOL do {t}! {p} estava em posição legal.',
    'Primeiro o silêncio, depois o vídeo, agora a festa: GOL do {t}! {p} tinha condição no rebote.',
    'GOL do {t}, com atraso! O vídeo derruba a bandeira, e a cabeçada de {p} vale.',
    'A bandeira subiu, o vídeo mandou descer, e agora vale: GOL do {t}! {p} completou o cruzamento em posição legal.',
  ],
  'var:goal-off': [
    '{p} faz, a torcida grita, e o vídeo chama. Linha traçada: impedido. O gol do {t} não valeu.',
    'O {t} comemora, o vídeo confere, e o estádio prende a respiração. Impedimento de {p}: gol anulado.',
    'A cabine achou o ombro de {p} na frente da linha. O gol do {t} foi embora.',
    'Festa cancelada: o vídeo viu {p} impedido, e o placar volta atrás.',
  ],
  'var:no-red': [
    'Vermelho para {p}, e o vídeo chama o juiz ao monitor. Ele revê e troca por amarelo.',
    '{p} já saía de cabeça baixa quando o vídeo chamou. Era amarelo, e ele volta.',
    'O juiz vê o lance de novo, guarda o vermelho e mostra o amarelo para {p}. O {t} respira.',
    'O vídeo mostra que a entrada de {p} foi mais atrasada que maldosa. O vermelho vira amarelo, e ele continua em campo.',
  ],
  'var:goal-off:right': [
    '{p} marca, a bandeira sobe, o vídeo confere e confirma: impedimento, gol do {t} anulado.',
    'O {t} pede o vídeo, e o vídeo dá razão ao bandeira: {p} estava impedido.',
    'Dois minutos de linha para lá e para cá, e nada muda: gol do {t} anulado, {p} impedido.',
  ],
  'var:penalty:right': [
    'Pênalti para o {t}. O {o} reclama, o vídeo confere, e a marcação fica.',
    'O juiz marca, a cabine olha por três câmeras e confirma: pênalti para o {t}.',
    'O {o} exige o vídeo e se arrepende: toque claro em {p}, pênalti para o {t}.',
  ],
  'var:red:right': [
    'Vermelho para {p}. O juiz vai ao monitor e mantém: o {t} fica com um a menos.',
    'O vídeo mostra a sola de {p} por todas as câmeras. Vermelho confirmado, e o {t} com um a menos.',
    'O juiz revê o lance, balança a cabeça e confirma: {p} está expulso.',
  ],
  'var:no-penalty:right': [
    'O {t} pede pênalti em {p}. O vídeo confere em silêncio, e o jogo segue.',
    'O juiz põe a mão no ouvido, ouve a cabine e manda seguir: não houve nada em {p}.',
    'Todo mundo pede a telinha. A cabine olha, olha, e não acha pênalti para o {t}.',
  ],
};
export const REF_KINDS = {
  'goal-on:wrong': ['area-finish', 'header', 'rebound', 'cross-volley'],
  'var:goal': ['area-finish', 'rebound', 'header', 'cross-volley'],
};

// Como o erro aparece no relatório depois do jogo.
export const ERROR_TEXT = {
  penalty: 'Pênalti inexistente para o {t}', 'no-penalty': 'Pênalti claro não marcado para o {t}', 'goal-off': 'Gol legal do {t} anulado',
  'goal-on': 'Gol irregular do {t} validado', red: 'Expulsão exagerada de {p}, do {t}',
};
