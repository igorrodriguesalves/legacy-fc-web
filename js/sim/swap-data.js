// Limiares da troca de jogadores e do olho do auxiliar. A tela não repete nenhum destes números.
export const SWAP = {
  verdict: 0.15,          // pontos na força total (média dos setores) a partir dos quais a troca muda o time
  advices: 3,             // sugestões por vez
  accept: -0.35,          // cansado ou amarelado: até quanto de força o auxiliar aceita perder agora para poupar
  spent: 35,              // energia abaixo disto: no bagaço
  tired: 50,              // abaixo disto: sem pernas
  heavy: 60,              // abaixo disto: cansado; vale trocar no 2º tempo se o time melhora
  heavyGain: 0.1,         // força total que a perna nova precisa acrescentar
  spentUrgentFrom: 45,    // minuto em que o bagaço vira urgência
  bookedFrom: 60,         // amarelado comum só preocupa daqui em diante; pavio curto, sempre
  poorFrom: 55,           // minuto em que vale comparar titular e reserva
  poorGain: 0.35,         // força total que o reserva precisa acrescentar
  poorClear: 0.8,         // ganho a partir do qual a diferença é gritante e a urgência sobe
};

// Auxiliar trocando sozinho: a chave da partida ao vivo e a simulação rápida seguem isto, sempre a partir das sugestões.
export const AUTO = {
  urgency: ['high', 'mid'],   // urgências que ele atende
  highFrom: 45,               // minuto em que começa a mexer por urgência alta; lesão e falta de goleiro, na hora
  midFrom: 66,                // e por urgência média
  keepUntil: 75,              // até este minuto guarda trocas para emergência
  keep: 1,                    // quantas guarda
  perStop: 2,                 // trocas por parada, fora as de emergência
};

// Faixas de energia e de nota, da pior para a melhor: vale a primeira com valor < below. tone é a cor; label, a etiqueta.
export const BANDS = {
  energy: [
    { id: 'spent', below: SWAP.spent, tone: 'bad', label: 'no bagaço' },
    { id: 'tired', below: SWAP.tired, tone: 'warn', label: 'sem pernas' },
    { id: 'heavy', below: SWAP.heavy, tone: 'warn', label: 'cansado' },
    { id: 'fresh', below: null, tone: 'good', label: 'inteiro' },
  ],
  rating: [
    { id: 'bad', below: 5.5, tone: 'bad', label: 'mal no jogo' },
    { id: 'fair', below: 7, tone: 'warn', label: 'na média' },
    { id: 'good', below: null, tone: 'good', label: 'bem no jogo' },
  ],
};

// Rodízio antes do jogo: quem poupar e quem ganha chance. gives: força total que o auxiliar aceita ceder por isso.
export const ROTATE = {
  max: 5,                 // trocas por sugestão, para não desmanchar o entrosamento
  chances: 2,             // dessas, quantas só para dar jogo a alguém
  fresher: 10,            // energia a mais que o reserva precisa ter para poupar um cansado
  rusty: 42,              // ritmo de jogo abaixo disto: precisa de minutos
  gives: { spent: -0.8, tired: -0.5, promise: -0.8, minutes: -0.35, rusty: -0.2 },
};

/* why: quadro que o auxiliar reconhece. reason é a chave do contrato; tag cabe no campinho; score ordena as sugestões. */
export const WHY = {
  keeper: { reason: 'keeper', tag: 'dá a vaga', text: 'Falta goleiro: sai um da linha para o reserva entrar.', score: 300 },
  injured: { reason: 'injured', tag: 'machucado', text: 'Machucado: jogamos com um a menos.', score: 200 },
  spent: { reason: 'tired', tag: 'no bagaço', text: 'No bagaço, não corre mais.', score: 140 },
  hothead: { reason: 'booked', tag: 'nervoso', text: 'Amarelado e pavio curto.', score: 100 },
  tired: { reason: 'tired', tag: 'sem pernas', text: 'Sem pernas para o fim do jogo.', score: 60 },
  heavy: { reason: 'tired', tag: 'cansado', text: 'Cansado, e tem perna nova no banco.', score: 50 },
  booked: { reason: 'booked', tag: 'amarelado', text: 'Tem amarelo: mais um e está fora.', score: 40 },
  poor: { reason: 'poor', tag: 'rende pouco', text: 'Tem reserva rendendo mais no banco.', score: 20 },
};
