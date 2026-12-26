// Briga em campo: números e frases (docs/CONTRATO.md, seção 24). Só dados; a regra está em fights.js.

// ---------- briga durante o jogo ----------
export const FIGHT = {
  base: 0.005,             // chance por fagulha de peso 1, com todo mundo calmo e jogo comum
  // Fagulha: o lance que acabou de acontecer. Peso por tipo de jogada; o que não está aqui não acende nada.
  spark: {
    foul: { late: 1, 'midfield-clash': 1, niggly: 0.9, 'shirt-pull': 0.7, tactical: 0.5 },
    yellow: { 'hard-foul': 2.2, slide: 2, dissent: 0.9, tactical: 0.8 },
    red: { 'studs-up': 2.6, dissent: 1, 'second-yellow': 1 },
    injury: { clash: 1.8, ankle: 1.2 },
    goal: 0.8, save: { 'placed-corner': 0.8 },
    judge: 1.2,            // erro do juiz que ficou de pé
  },
  derby: 2.4, decisive: 1.6, feud: 1.8,          // clássico, jogo que decide, conta aberta do outro turno
  referee: { rigoroso: 0.75, caseiro: 1, confuso: 1.15, 'deixa jogar': 1.35 },
  crowd: [0.75, 0.6],      // clima da arquibancada: base e peso da tensão
  clock: [0.45, 1.2],      // no minuto 1 e quanto sobe até o 90
  close: 1.15, rout: 1.1, wide: 0.85,            // placar apertado, goleada (cabeça quente de quem leva) e o resto
  heat: 0.06,              // cada falta ou cartão que já teve no jogo
  cap: 0.3,
  length: 0.75,            // temporada comprida não vira temporada de briga: (14 / rodadas) elevado a isto
  buddy: 0.45,             // chance de quem compra a briga ser um companheiro, e não quem sofreu a falta
  both: { rigoroso: 0.62, caseiro: 0.45, confuso: 0.5, 'deixa jogar': 0.34 },      // os dois expulsos
  joined: [0.5, 0.18],     // amarelo para um que chegou junto, e para mais um
  floor: 9,                // ninguém fica com menos do que isto em campo por briga
  games: 2,                // gancho automático de quem foi expulso brigando
};
// Quanto cada personalidade puxa briga. O adversário não tem ficha: o pavio dele sai da semente, igual a temporada inteira.
export const TEMPER = { hothead: 2.6, vain: 1.25, party: 1.1, joker: 1.1, ambitious: 1.1, leader: 0.9, loyal: 1, homebody: 0.8, quiet: 0.6, professional: 0.45 };
export const FOE_TEMPER = { hothead: 0.09, calm: 0.42 };     // fatia dos adversários com pavio curto e com sangue frio
export const CALM = { weeks: 10, factor: 0.5 };              // quem foi multado pensa duas vezes por este tempo

// Jogo com menos de sete em campo não continua: o juiz encerra e vale o placar daquele minuto.
export const FEWEST = 7;

// ---------- confusão no apito final ----------
export const STORM = {
  base: 0.115,
  // O que deixa o jogo entalado. Soma, eleva à força e multiplica pela base.
  weight: { derby: 1, decisive: 0.72, feud: 0.6, late: 0.7, judge: 0.55, fight: 0.6, talk: 0.25 },
  power: 1.7,
  common: 0.09,            // sem clássico nem decisão, só isto da chance
  margin: [1, 1, 0.6, 0.35],                     // por diferença de gols
  after: 0.35, dry: 1.5, dryAfter: 3,            // temporada seguinte a uma confusão; e depois de tantas temporadas sem nenhuma
  cap: 0.45,
  lateFrom: 85, judgeFrom: 70,
  // Quantos vermelhos: [peso, mínimo, máximo]. 'all' é a súmula inteira.
  sizes: { small: [0.54, 3, 4], mid: [0.32, 5, 7], big: [0.105, 8, 12], all: [0.035, 0, 0] },
  bench: 0.4,              // parte dos vermelhos da confusão média e grande que sai do banco
  games: { start: 2, join: 1 },                  // gancho automático
};

// ---------- ganchos sem deixar ninguém sem time ----------
export const BANS = {
  keep: 13,                // a confusão geral nunca deixa menos do que isto em condições de jogo; o resto cumpre depois
  keepFight: 11,           // a briga de dois, também não tira o décimo primeiro
  share: 0.6,              // nem menos do que esta fatia dos titulares de cada setor
  max: 3,                  // teto do gancho de uma vez
};
// Julgamento: chance de jogo a mais para quem começou e para quem entrou no bolo, e quantos do bolo podem pegar.
export const VERDICT = { start: [0.65, 1, 2], join: [0.2, 1, 1], joinMax: 2 };

// ---------- rivais entre si ----------
export const OTHERS = { perSeason: 1.5, derby: 2.2, storm: 0.1, form: 0.4 };      // brigas por temporada nos outros jogos; fase perdida por expulso

// ---------- frases ----------
/* {p} e {q}: os dois da briga ({p} chega duro, provoca ou reclama; {q} responde). {t} time de {p}, {o} time de {q}.
   Apelido sem artigo; clube sempre com "o". Uma frase da briga e uma do juiz entram no mesmo lance: juntas, até uns 170 caracteres. */
export const FIGHT_LINES = {
  'fight:foul': [
    '{p} chega duro, {q} levanta tirando satisfação, e o tempo fecha.',
    '{q} não gosta da entrada de {p}, vai para cima, e a chapa esquenta.',
    'Entrada feia de {p}. {q} devolve com um empurrão, e junta gente.',
    '{p} e {q} ficam peito com peito depois da dividida. Ninguém recua.',
    '{q} levanta com o dedo na cara de {p}, e começa o empurra-empurra.',
    '{p} chega atrasado, {q} puxa a camisa dele, e o futebol tira folga.',
    'A falta de {p} passaria batida. O empurrão de {q}, na sequência, não.',
    '{q} cobra a entrada de {p} no grito. {p} responde no peito.',
  ],
  'fight:buddy': [
    '{p} chega duro, e {q} compra a briga do companheiro. O tempo fechou.',
    'Nem deu para cobrar a falta: {q} atravessa o campo para tirar satisfação com {p}.',
    'Mexeu com um, mexeu com todos: {q} vai para cima de {p}, e a chapa esquenta.',
    '{p} exagera na dividida. {q}, que nem estava no lance, chega empurrando.',
    '{q} não gosta do que {p} fez com o companheiro e resolve explicar de perto.',
    '{p} pede desculpa pela entrada. {q}, padrinho da vítima, não aceita.',
  ],
  'fight:goal': [
    '{p} comemora na frente do banco do {o}, e {q} vai tirar satisfação. O tempo fechou.',
    '{p} põe a mão na orelha, {q} não acha graça, e começa o empurra-empurra.',
    '{q} corre para buscar a bola, {p} segura, e os dois se agarram pela camisa.',
    '{p} festeja além da conta, {q} pede respeito, e o respeito vem com empurrão.',
    '{p} manda {q} recomeçar o jogo. {q} recomeça pela briga.',
    'A festa do {t} ainda ia pela metade quando {q} foi trocar uma ideia com {p}, peito com peito.',
  ],
  'fight:corner': [
    'Antes do escanteio, {p} e {q} trocam puxão, empurrão e opinião.',
    '{p} e {q} se agarram na área à espera do escanteio, e o abraço não era de amigo.',
    'Escanteio para cobrar, e {q} marca {p} de um jeito que não cabe na regra. O tempo fecha.',
    'Empurra-empurra na área: {p} reclama do agarrão, {q} responde com o ombro.',
    'O escanteio nem saiu, e {p} e {q} já estão peito com peito.',
  ],
  'fight:talk': [
    '{p} reclama com o juiz, {q} se mete na conversa, e a conversa vira empurrão.',
    '{q} pede cartão para {p}. {p} pede distância, com as duas mãos.',
    'Dedo na cara de lá, dedo na cara de cá: {p} e {q} esquecem a bola.',
    '{p} fala, {q} responde, e o bate-boca vira empurra-empurra.',
    'Jogo parado, cabeça quente: {p} e {q} se estranham, e junta gente.',
    '{p} e {q} discutem de quem é a falta. A falta de paciência é dos dois.',
  ],
  // Os dois já tinham brigado no outro jogo da temporada.
  'fight:again': [
    '{p} e {q} já vinham com conta aberta do outro jogo. Bastou um olhar.',
    '{p} e {q} não esqueceram o primeiro encontro. O empurrão sai antes da bola.',
    'Capítulo dois: {p} e {q} se acham de novo, e o tempo fecha.',
  ],
  'card:both': [
    'O juiz não pensa duas vezes: vermelho para os dois.',
    'Vermelho para {p}, vermelho para {q}, e a conversa segue no túnel.',
    'A turma do deixa-disso chega tarde: {p} e {q} estão expulsos.',
    'O juiz espera a poeira baixar e mostra dois vermelhos.',
    'Banho mais cedo para {p} e {q}.',
    'Dois vermelhos de uma vez, e cada um sai jurando que foi o outro.',
  ],
  // {x} expulso, {y} o outro.
  'card:one': [
    'Sobrou vermelho para {x}. {y} escapou com amarelo.',
    'Vermelho para {x}, que perdeu a cabeça. Amarelo para {y}.',
    'O juiz viu tudo: {x} está expulso, e {y} fica com amarelo.',
    '{x} vai para o chuveiro, {y} ganha amarelo e um puxão de orelha.',
    'Vermelho para {x}, amarelo para {y}, bronca para o resto.',
  ],
  'card:free': [
    'Vermelho para {x}. {y} sai de fininho.',
    '{x} está expulso. {y} jura que não fez nada.',
    'Vermelho na hora para {x}, que sai resmungando.',
    'O juiz só viu {x}: vermelho.',
  ],
  // {j} e {k}: quem chegou junto e levou amarelo.
  'join:1': [
    '{j} foi separar, empurrou também e levou amarelo.', 'Amarelo para {j}, que foi ajudar e atrapalhou.',
    '{j} chegou junto e ganhou amarelo.', 'Sobrou amarelo até para {j}, da turma do deixa-disso.',
  ],
  'join:2': [
    'Amarelo também para {j} e {k}, que chegaram junto.', 'Sobrou para todo mundo: amarelo para {j} e {k}.',
    '{j} e {k} foram apartar e saíram com amarelo.',
  ],
};

/* Confusão geral. {h} mandante, {a} visitante; {x} time que saiu entalado, {y} o outro; {n} expulsos; {names} quem; {m} quantos do mandante, {k} do visitante. */
export const STORM_LINES = {
  any: [
    'Era para trocar camisa. Trocaram empurrão: os dois bancos invadem, e o tempo fecha.',
    'Um aperto de mão que não saiu, e o pau quebrou no centro do campo.',
    'Acabou o jogo, começou a confusão: tem banco inteiro no gramado.',
    'Ninguém vai para o vestiário: empurra-empurra geral, com reserva, roupeiro e gandula.',
    'O apito soou, e a chapa esquentou: peito com peito nos quatro lados do campo.',
  ],
  derby: [
    'Clássico não acaba no apito: os dois bancos invadem, e a chapa esquenta de vez.',
    'Clássico é clássico: apitou, e o empurra-empurra tomou conta do gramado.',
    'Faltava alguma coisa neste clássico. Não falta mais: o tempo fechou com todo mundo em campo.',
  ],
  late: [
    'O gol no fim ficou entalado no {x}. Um olhar torto, e o tempo fechou.',
    'O {y} festeja o gol do fim, o {x} não gosta, e os bancos se encontram no centro do campo.',
  ],
  judge: [
    'O {x} cerca o juiz para cobrar o lance polêmico, o {y} chega junto, e o pau quebra.',
    'O lance polêmico ainda estava na garganta do {x}. Apitou, e o tempo fechou.',
  ],
  fight: [
    'A briga do jogo ganhou prorrogação, agora com os dois bancos em campo.',
    'Quem brigou no jogo esperou na porta do túnel. O resto do elenco veio junto.',
  ],
  feud: [
    'A conta do primeiro jogo chegou com juros: {h} e {a} fecham o tempo depois do apito.',
    'Desde o outro turno essa conversa estava marcada. Os dois bancos compareceram.',
  ],
  small: [
    'Quando a turma do deixa-disso venceu, {n} já estavam expulsos: {names}.',
    'Sobrou vermelho para {names}.',
    'O juiz tira o cartão do bolso e não guarda mais: {names} expulsos.',
  ],
  mid: [
    'O juiz saiu distribuindo vermelho: {n} expulsos, {m} do {h} e {k} do {a}.',
    'Vermelho para cá, vermelho para lá: {n} expulsos, {m} do {h} e {k} do {a}.',
    'Nem a turma do deixa-disso escapou: {n} expulsos, {m} do {h} e {k} do {a}.',
  ],
  big: [
    'O juiz perdeu a conta e o fôlego: {n} expulsos, {m} do {h} e {k} do {a}.',
    'O cartão vermelho quase perdeu a cor: {n} expulsos, {m} do {h} e {k} do {a}.',
    'Sobrou para todo mundo: {n} expulsos, e o quarto árbitro pediu outra folha.',
  ],
  all: [
    'Súmula inteira: os {n} que estavam em campo foram expulsos. O juiz só poupou a bola.',
    'Não sobrou ninguém: vermelho para os {n}, um por um, como lista de chamada.',
    'O juiz expulsou todo mundo. Os {n}. O gandula apagou a luz.',
  ],
};

export const SHORT_LINES = [
  'O {t} ficou com menos de sete em campo, e assim não tem jogo. O juiz encerra: {h} {s0} x {s1} {a}.',
  'Faltou gente: com menos de sete do {t} em campo, o juiz apita o fim. {h} {s0} x {s1} {a}.',
];

// Outros jogos da rodada: {p} do {h}, {q} do {a}.
export const OTHER_LINES = {
  fight: [
    '{p} e {q} trocaram empurrões em {h} x {a} e foram expulsos. Os dois pegam gancho.',
    'O tempo fechou em {h} x {a}: vermelho para {p} e {q}.',
    'Empurra-empurra em {h} x {a} termina com {p} e {q} no chuveiro mais cedo.',
  ],
  storm: [
    'Confusão geral em {h} x {a} depois do apito: {n} expulsos, entre eles {p} e {q}.',
    'O pau quebrou no fim de {h} x {a}: o juiz expulsou {n}.',
  ],
};
