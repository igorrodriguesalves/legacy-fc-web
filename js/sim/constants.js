// Cada divisão tem a própria liga: times (sempre par), rodadas de turno e returno, acesso e queda.
const division = (id, name, teams, promote, relegate) => ({ id, name, teams, rounds: (teams - 1) * 2, promote, relegate });
export const DIVISIONS = [
  division('varzea', 'Várzea', 8, 2, 0),
  division('estadual', 'Estadual', 10, 2, 2),
  division('serie-d', 'Série D', 12, 2, 2),
  division('serie-c', 'Série C', 14, 2, 3),
  division('serie-b', 'Série B', 16, 2, 3),
  division('serie-a', 'Série A', 18, 0, 3),
];
export const FORMATIONS = {
  '4-4-2': { DEF: 4, MID: 4, ATT: 2 },
  '4-3-3': { DEF: 4, MID: 3, ATT: 3 },
  '3-5-2': { DEF: 3, MID: 5, ATT: 2 },
  '5-3-2': { DEF: 5, MID: 3, ATT: 2 },
  '4-5-1': { DEF: 4, MID: 5, ATT: 1 },
};
export const MENTALITIES = ['defensive', 'balanced', 'attacking'];
export const TRAINING = ['balanced', 'physical', 'technical', 'rest'];
export const BUILDING_IDS = ['stadium', 'pitch', 'gym', 'medical', 'academy', 'store', 'office'];
export const POSITIONS = ['GK', 'DEF', 'MID', 'ATT'];

export const PLAYER_TEAM_ID = 'club';
export const SQUAD_MIN = 14;
export const SQUAD_MAX = 25;

// Números de balanceamento por divisão (índice = divisão).
export const BALANCE = {
  strength: [35, 44, 53, 62, 72, 82],            // força de mercado da divisão: jogador à venda, sem clube e garoto da base
  // Forma da liga (balanço final, docs/CONTRATO.md 10.4). O pelotão vai do favorito ao último; onde há queda, alguns
  // clubes chegam em crise, abaixo do pelotão. Quem sobe encontra rivais do seu tamanho no fundo e o acesso longe, no topo.
  rivalEdge: [-1.5, 0, 0, 0.5, 1.5, 2.5],        // centro do pelotão acima da força de mercado: a Várzea acolhe, o aperto cresce aos poucos
  firstSeason: -2,                               // os sete rivais da estreia (lista fixa de names.js) jogam isto abaixo do que está lá. O seu time começa em 31: com -2 a média deles fica em 32,8 e o básico vence 42% na 1ª temporada (com -1 vencia 37%, menos que nas seguintes)
  rankTop: [4, 6, 7.5, 8.5, 8, 8],               // favorito: pontos acima do centro. É a distância até o topo que segura o ritmo de subida
  rankLow: [4, 5, 3.5, 3.5, 3.5, 3.5],           // último do pelotão: pontos abaixo do centro. No Estadual o fundo é fundo: time de cidade pequena
  crisisClubs: [0, 3, 3, 4, 4, 4],               // clubes em crise por temporada: um a mais do que os que caem
  favorites: [0, 2, 2, 3, 3, 6],                 // favoritos por temporada: os rivais mais fortes nunca ficam abaixo do topo do pelotão
  favoriteStep: [0, 1.2, 1.2, 1.2, 1.2, 0.6],    // do primeiro favorito para o segundo, e assim por diante. Na Série A os seis ficam colados: o título tem vários candidatos
  crisisDrop: [0, 3, 2.5, 2.5, 2, 2],            // o primeiro deles fica isto abaixo do último do pelotão; os seguintes, 1 ponto a menos cada
  comeUp: 1,                                     // quem sobe junto com você chega isto abaixo do último do pelotão
  comeDown: 0.9,                                 // quem cai junto chega a esta fração do favorito: vira candidato ao acesso
  titleChase: { step: 2, cool: 1, cap: 6.5 },    // Série A: cada título seu faz os favoritos investirem; temporada sem título esfria. A conta se equilibra perto de um título em três; no teto, o primeiro favorito chega a 99
  marketFame: { slope: 0.35, low: -1, high: 1 }, // quanto a reputação do clube mexe na força de quem aparece no mercado
  squadFill: [17, 20],                           // elenco que o auxiliar completa com jogadores sem clube: na virada comum e depois de um acesso
  freeAgent: -0.7,                               // força de quem está sem clube, em relação à de mercado: um degrau abaixo de quem se compra. Dá ao clube parado um time do tamanho do fundo do pelotão, não do meio da tabela
  quota: [0, 60000, 250000, 1500000, 15000000, 70000000],   // cota de TV da divisão, paga na abertura da temporada: banca uns quatro reforços do nível da liga
  refPrice: [10, 16, 26, 45, 75, 100],           // ingresso de referência
  casual: [90, 400, 1400, 4000, 7000, 9000],     // público que não é torcedor fiel
  fansTarget: [415, 4000, 14000, 44000, 86000, 105000],   // tamanho natural da torcida
  teamFans: [150, 2000, 8000, 25000, 55000, 90000],      // torcida média dos adversários
  awayCrowd: [200, 2300, 8500, 28000, 50000, 65000],     // procura média nos jogos fora
  awayLevels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 5]],   // estádio do time menor e do maior
  bigClub: [1, 1, 0.95, 0.95, 1.05, 0.85],               // porte a partir do qual vale o estádio maior
  storePrice: [1, 1.2, 1.5, 2, 2.7, 3.5],        // gasto por torcedor na loja
  reputation: [5, 16, 32, 52, 72, 90],
  prize: [1, 5, 22, 90, 380, 1300],              // multiplica prizeByPosition
  prizeByPosition: [8000, 5500, 3500, 2500, 2000, 1500, 1000, 800],   // do 1º ao último; ligas maiores interpolam
  eventMoney: [300, 1500, 7000, 30000, 130000, 500000],
};

// O treino foi calibrado para 14 rodadas; temporada longa não pode render o dobro de evolução.
export const TRAINING_ROUNDS = 14;

export const MATCH = {
  possessions: 70,
  chance: 0.312,
  onTarget: 0.38,
  conversion: 0.315,
  chanceSlope: 0.022,      // efeito exponencial de ataque − defesa na criação
  goalSlope: 0.016,        // e na conclusão
  midfieldSlope: 0.006,    // posse por ponto de meio-campo
  home: 0.085,
  foul: 0.10,
  yellow: 0.16,            // dado falta
  red: 0.012,              // dado falta
  penalty: 0.05,           // dado falta
  penaltyGoal: 0.76,
  injury: 0.0032,          // por posse, somando os dois times
  minEvents: 14,
  maxEvents: 26,
};

// ---------- Contrato v1.2: gestão profunda ----------
export const TACTICS = {
  style: ['possession', 'balanced', 'counter', 'direct'],
  pressing: ['low', 'mid', 'high'],
  line: ['deep', 'normal', 'high'],
  tempo: ['slow', 'normal', 'fast'],
};
export const DEFAULT_TACTICS = { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' };
export const INTENSITIES = ['light', 'normal', 'hard'];   // Leve, Normal, Forte

export const ROLES = [
  { id: 'key', name: 'Peça-chave', desc: 'O time gira em volta dele. Espera jogar quase sempre.' },
  { id: 'starter', name: 'Titular', desc: 'Espera começar a maioria dos jogos.' },
  { id: 'rotation', name: 'Rodízio', desc: 'Divide a vaga e aceita sentar no banco.' },
  { id: 'backup', name: 'Reserva', desc: 'Entra quando precisam dele.' },
  { id: 'prospect', name: 'Promessa', desc: 'Garoto em formação: quer minutos aos poucos.' },
];

export const TRAITS = [
  { id: 'leader', name: 'Líder', desc: 'Segura o vestiário nos dias ruins e puxa o time em campo.' },
  { id: 'professional', name: 'Profissional', desc: 'Treina certo, aceita cobrança e quase não dá problema.' },
  { id: 'ambitious', name: 'Ambicioso', desc: 'Quer jogar, ganhar e subir. Banco e recusa de proposta pesam mais.' },
  { id: 'loyal', name: 'Fiel ao clube', desc: 'Prefere ficar, pede menos para renovar e tem paciência.' },
  { id: 'joker', name: 'Brincalhão', desc: 'Alegra o grupo e faz amigos fácil; irrita os mais sérios.' },
  { id: 'quiet', name: 'Calado', desc: 'Na dele. Bronca em público o derruba, conversa calma funciona.' },
  { id: 'vain', name: 'Vaidoso', desc: 'Vive de elogio, repara no salário dos outros e odeia banco.' },
  { id: 'party', name: 'Da noitada', desc: 'Anima o grupo, mas recupera menos energia entre os jogos.' },
  { id: 'hothead', name: 'Pavio curto', desc: 'Leva mais cartão e briga fácil. Cobrança dura costuma dar errado.' },
  { id: 'homebody', name: 'Caseiro', desc: 'Gosta de rotina e de casa. Estável, sem grandes exigências.' },
];

export const COACH_PROFILES = [
  { id: 'cautious', name: 'Cauteloso', desc: 'Segura o resultado cedo e só se abre quando precisa muito.' },
  { id: 'bold', name: 'Ousado', desc: 'Vai para cima quando está perdendo e demora a se fechar.' },
  { id: 'pragmatic', name: 'Pragmático', desc: 'Joga conforme o placar, sem inventar.' },
  { id: 'strategist', name: 'Estrategista', desc: 'Lê o seu jeito de jogar e mexe na tática no intervalo.' },
  { id: 'motivator', name: 'Motivador', desc: 'O time dele cresce no 2º tempo e vive de fase.' },
];

// Pesos do elenco na força (pontos de setor). Cada fonte vale pouco sozinha; somadas, decidem.
// Medido em tests/batch.mjs (modo fontes): tática, conversa, rodízio e entrosamento dividem a vantagem de quem cuida do time.
export const LIFE = {
  bondNeutral: 40,
  bondNew: 30,          // contratação: ainda não conhece ninguém. Era 20: reforço no meio da temporada custava mais do que rendia
  bondPreseason: 44,    // reforço contratado antes da estreia faz a pré-temporada com o grupo
  bondNear: 6,          // ganho por jogo lado a lado, entre vizinhos na formação
  bondFar: 0.5,         // e longe um do outro
  bondPace: 0.2,        // aproxima mais rápido por ponto de afinidade (-3 a 3)
  bondTop: 76,          // até onde vai a dupla comum
  bondLike: 16,         // teto a mais (ou a menos) por ponto de afinidade: amigo chega a 100, quem não se bica empaca
  bondCool: 0.05,       // o que a dupla esfria por jogo separada, por ponto acima de 40
  bondDrill: 1.5,       // treinar junto apresenta o grupo, até 50
  chemPivot: 56,        // entrosamento que não soma nem tira
  chem: 0.2,            // pontos de setor por ponto de entrosamento
  morale: 0.05,         // por ponto acima ou abaixo de 60
  speech: 0.5,          // preleção: pontos de força por ponto de acerto da fala
  tactic: 0.85,         // peso das tabelas de tática (js/sim/tactics.js) em pontos de setor
  sharp: 0.05,          // por ponto acima ou abaixo de 70
  tired: 0.01,          // por ponto de energia perdido
  worn: 0.18,           // a mais, por ponto abaixo de 70
  exhausted: 20,        // energia abaixo disso: exausto
  drain: 30,            // energia gasta em 90 minutos por jogador de linha
  recovery: 5,          // energia por semana, mais recoveryShare do que falta
  recoveryShare: 0.26,
  gymRecovery: 1,
  yellowsToBan: 3,
  talksPerWeek: 3,
  // Conversa individual que acerta a tecla do jogador (elogio para o vaidoso, cobrança para o profissional, paciência
  // para o fiel…) rende em campo; a que erra, tira. Vale pouco por jogador: três conversas certas por semana pesam, uma só não decide.
  talkLift: 1,          // pontos de força a mais
  talkSlip: 0.7,        // pontos a menos
  talkGames: 2,         // por quantos jogos
};

// Valor de mercado: dobra a cada 3,5 pontos de força até o joelho; daí para cima cresce mais devagar, como o salário.
// Sem isso, um craque de 95 valia mais do que a receita de um ano de Série A e a venda de um reserva pagava a folha inteira.
export const VALUE_CURVE = { base: 1150, slope: 0.2, knee: 76, top: 0.12 };

// Salário de mercado por divisão: quem sobe paga mais pela mesma força.
export const WAGE_LEVEL = [1, 1.5, 2.5, 4.2, 6.2, 7.4];

// Redes de proteção do balanço final (docs/CONTRATO.md 10.4): tudo regra visível, em dose pequena. Nenhuma mexe na sorte.
export const NETS = {
  embrace: 0.4,           // jogo contra a queda, em casa, na reta final: a torcida abraça o time e o mando pesa isto a mais
  loanBelow: 15,          // menos gente apta do que isto, ou setor sem gente para a formação: um clube de cima oferece empréstimo de emergência
  loanSeasonRounds: 3,    // só enquanto faltarem mais rodadas do que isto
  loanEvery: 4,           // semanas entre uma oferta de empréstimo e a seguinte
  loanWageShare: 0.5,     // fatia do salário do emprestado que fica com você
  localWeeks: 3,          // semanas seguidas no vermelho para o comércio da cidade bancar uma faixa de ocasião, uma vez por temporada
  localGift: 3,           // quanto ela paga, em vezes o dinheiro de um dilema da divisão (BALANCE.eventMoney)
  idleUpkeep: 0.35,       // obra maior que a divisão pede: setores fechados, manutenção vezes isto por divisão de distância
};

// Dívida com consequência gradual, medida em semanas de folha salarial. Cada degrau vale uma vez por temporada, menos a venda.
export const DEBT = {
  warn: 4,                // aviso da diretoria
  bailout: 6,             // vaquinha da torcida: cobre metade da dívida, até bailoutPerFan por torcedor
  bailoutPerFan: 8,       // em reais, vezes o nível de preços da divisão (BALANCE.storePrice)
  embargo: 8,             // a federação só registra renovação sem aumento
  sale: 10,               // a diretoria vende o jogador mais valioso para pagar as contas
  saleEvery: 4,           // semanas entre uma venda forçada e a seguinte
  points: 26,             // caso extremo: perde pontos e fecha acordo com os credores
  pointsLost: 3,
  settle: 8,              // o acordo deixa a dívida neste tamanho
};
