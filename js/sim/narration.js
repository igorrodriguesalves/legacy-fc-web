// Modelos de narração. {p} protagonista, {t} time dele, {o} adversário, {g} goleiro que defende.
export const LINES = {
  kickoff: [
    'Bola rolando! {h} e {a} começam a partida.',
    'Apita o árbitro: vai começar {h} contra {a}.',
    'Tudo pronto e a bola já corre: {h} x {a}.',
  ],
  goal: [
    'GOL! {p} recebe na área e bate no canto. É do {t}!',
    'GOL do {t}! {p} sobe mais que todo mundo e manda de cabeça.',
    'GOL! {p} arrisca de longe e acerta o ângulo.',
    'GOL do {t}! {p} aproveita o rebote e empurra para a rede.',
    'GOL! {p} dribla o goleiro e toca para o gol vazio.',
    'GOL do {t}! Contra-ataque rápido, {p} não perdoa.',
    'GOL! Cruzamento na medida e {p} completa de primeira.',
    'GOL do {t}! {p} bate falta por cima da barreira.',
  ],
  penaltyGoal: [
    'GOL de pênalti! {p} desloca o goleiro e marca para o {t}.',
    'GOL! {p} cobra o pênalti com força, no meio do gol.',
  ],
  penaltySave: [
    'Pênalti para o {t}, {p} bate e {g} defende!',
    '{g} voa no canto e pega o pênalti de {p}!',
  ],
  penaltyMiss: [
    'Pênalti para o {t}, mas {p} isola a cobrança.',
    '{p} cobra o pênalti na trave! O {o} respira.',
  ],
  save: [
    '{p} chuta forte e {g} espalma.',
    '{p} cabeceia no canto, {g} busca lá embaixo.',
    'Cara a cara com {p}, {g} fecha o ângulo e salva.',
    '{p} bate colocado e {g} manda para escanteio.',
    '{p} tenta de cobertura, {g} volta a tempo.',
    'Bomba de {p}! {g} defende em dois tempos.',
  ],
  miss: [
    '{p} pega mal na bola e manda para fora.',
    '{p} arrisca de longe, passa perto da trave.',
    'Na trave! {p} quase abre o sorriso da torcida do {t}.',
    '{p} sobe sozinho e cabeceia por cima.',
    '{p} demora para chutar e a zaga do {o} trava.',
    '{p} invade a área e finaliza na rede pelo lado de fora.',
    'O {t} troca passes, {p} finaliza e a bola sobe demais.',
  ],
  foul: [
    '{p} chega atrasado e faz a falta.',
    '{p} segura o adversário pela camisa. Falta.',
    'Falta de {p} para parar o contra-ataque.',
    '{p} divide forte no meio e o árbitro marca falta.',
    'Jogo truncado: {p} comete mais uma falta.',
  ],
  yellow: [
    'Cartão amarelo para {p}, que chegou de carrinho.',
    '{p} reclama demais e leva o amarelo.',
    'Amarelo para {p} por falta dura no meio-campo.',
    '{p} mata o contra-ataque e recebe o amarelo.',
  ],
  red: [
    'Cartão vermelho! {p} entra de sola e deixa o {t} com um a menos.',
    '{p} perde a cabeça e está expulso. O {t} fica com um a menos.',
  ],
  secondYellow: [
    'Segundo amarelo e vermelho para {p}! O {t} fica com um a menos.',
  ],
  injury: [
    '{p} sente a coxa e pede para sair.',
    '{p} torce o tornozelo e não consegue continuar.',
    '{p} leva a pior na dividida e está fora do jogo.',
  ],
  injurySub: ['Faça a substituição.', 'O {t} precisa mexer no time.'],
  injuryNoSub: ['Sem troca disponível, o {t} segue com um a menos.'],
  injuryOther: ['O {t} põe um reserva em campo.', 'Entra um reserva no {t}.'],
  halftime: [
    'Fim do primeiro tempo: {h} {s0} x {s1} {a}.',
    'Intervalo de jogo, {h} {s0} x {s1} {a}. Hora de ajustar o time.',
  ],
  fulltime: [
    'Fim de jogo! {h} {s0} x {s1} {a}.',
    'Apito final: {h} {s0} x {s1} {a}.',
  ],
};

/** Tipo de jogada de cada modelo acima, na mesma ordem. Vai em event.kind para a cena animar o lance que a narração descreve. */
export const KINDS = {
  goal: ['area-finish', 'header', 'long-shot', 'rebound', 'round-keeper', 'counter', 'cross-volley', 'free-kick'],
  penaltyGoal: ['penalty', 'penalty'],
  penaltySave: ['penalty', 'penalty'],
  penaltyMiss: ['penalty-over', 'penalty-post'],
  save: ['power-shot', 'header', 'one-on-one', 'placed-corner', 'lob', 'power-shot'],
  miss: ['mishit-wide', 'long-shot-wide', 'post', 'header-over', 'blocked', 'side-net', 'over'],
  foul: ['late', 'shirt-pull', 'tactical', 'midfield-clash', 'niggly'],
  yellow: ['slide', 'dissent', 'hard-foul', 'tactical'],
  red: ['studs-up', 'dissent'],
  secondYellow: ['second-yellow'],
  injury: ['muscle', 'ankle', 'clash'],
};
