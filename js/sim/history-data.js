// Memória do clube e história do pai: tabelas e textos (docs/LEGADO.md). Sem regra aqui: quem decide é js/sim/history.js.
// Texto segue docs/GLOSSARIO.md: você, clube sempre "o", sem travessão, aspas retas só para fala, exclamação rara.

export const LEGACY_VERSION = 1;

// Tamanho do save sob controle: o que passa do limite sai pelo critério de cada lista (history.js).
export const LIMITS = {
  seasons: 60,        // temporadas guardadas, uma linha cada
  hall: 16,           // jogadores que já saíram e seguem na conta de artilheiros e de jogos
  idols: 14,
  notes: 14,          // recados de quem conheceu o pai
  retired: 5,         // camisas aposentadas
  casts: 5,           // temporadas encerradas que guardam o álbum de figurinhas (quem entrou em campo); as mais antigas ficam só com a linha
  games: { title: 8, promotion: 6, relegation: 4, 'first-win': 1, opening: 6, brawl: 3, derby: 4, comeback: 4, rout: 3, heartbreak: 3 },
};

// Ídolo: pontos de casa. Nada disto mexe em força, moral ou dinheiro: é só o tamanho do nome na arquibancada.
export const IDOL = {
  season: 3,                                   // por temporada completa no clube
  apps: 1 / 6,                                 // por jogo
  goal: { GK: 2, DEF: 1.2, MID: 0.7, ATT: 0.5 },
  title: 8, promotion: 5, star: 5, scorer: 3,  // por taça, acesso, temporada como craque e como artilheiro do time
  decisive: 3, decisiveCap: 12,                // gol que decidiu jogo que ficou
  rating: 6, ratingFrom: 6, ratingGames: 10,   // por ponto de nota média acima de 6, com pelo menos 10 notas
  youth: 4,                                    // cria da base
  idol: 50, minSeasons: 3, minApps: 45,        // vira ídolo: três temporadas completas de casa, no mínimo
  legend: 100, legendSeasons: 5,               // vira lenda
};
export const SHIRT_MOOD = 3;                   // humor da torcida ao aposentar uma camisa
// Entregar a 10: quem recebe ganha ânimo por umas semanas, quem a perde sente. Os dois motivos aparecem na ficha do jogador
// e viram assunto de conversa (TOPICS em js/sim/voice.js: 'ten' e 'tenLost'). É o único ponto em que a memória toca em moral.
export const TEN_MEMO = { gain: 4, gainWeeks: 8, loss: -3, lossWeeks: 5 };
export const FATHER_SHIRT = 10;
export const DRY_RUN = 5;                      // jogos sem vencer que abrem a página da fase ruim
/** Marcas redondas de quem veste a camisa: a cada 100 jogos; aos 50 gols e a cada 100. Viram notícia e linha no relatório. */
export const MARKS = { apps: 100, goals: 50 };
export const BIG_STADIUM = 4;                  // nível do estádio que abre a página do estádio grande
export const TEMPLE = 6;                       // o de cem mil lugares

// Números por posição, na ordem de preferência; quem chega pega o primeiro livre. A 10 nunca sai daqui: só por entrega.
export const SHIRT_ORDER = {
  GK: [1, 12, 22, 23],
  DEF: [2, 3, 4, 6, 13, 14, 15, 16],
  MID: [8, 5, 7, 17, 18, 20],
  ATT: [9, 11, 19, 21],
};
export const SHIRT_SPARE = 24;                 // daqui para cima, o primeiro livre
export const SHIRT_TEMP = 50;                  // garoto da comunidade, por um jogo

// ---------- o pai ----------
// Apelido de camisa 10 de interior. Nenhum está em BR.nick nem no elenco inicial (tests/history.test.mjs confere),
// para o herdeiro nunca escalar um xará do pai.
export const FATHER_NICKS = ['Caneta', 'Gaveta', 'Régua', 'Compasso', 'Batuta', 'Pincel', 'Prumo', 'Nanquim', 'Bússola', 'Vitrola', 'Realejo', 'Tinteiro', 'Esquadro', 'Ponteiro'];
export const FATHER = {
  role: 'Meia',
  eras: ['no tempo do rádio de pilha e da chuteira preta', 'no tempo em que a súmula era escrita à mão', 'no tempo do campo de terra e do ônibus de linha'],
  // O lance pelo qual é lembrado. {a}: o clube em que começou e encerrou; {b}: o da Série C.
  plays: [
    'a falta que entrou aos 44 do 2º tempo e devolveu o {a} à divisão de cima',
    'o gol do meio da rua contra o {b}, numa tarde de chuva, que ninguém filmou e todo mundo jura que viu',
    'a caneta no zagueiro e o toque por cima do goleiro na decisão do estadual',
    'o pênalti que mandou voltar: o juiz marcou, e ele avisou que não tinha sido nada',
    'os dois gols no clássico, jogando com o tornozelo enfaixado',
    'o passe de calcanhar para o gol do título, de costas para a área e sem olhar',
  ],
  // Uma linha por passagem: {c} clube, {n} temporadas, {j} jogos, {g} gols.
  stints: [
    'Começou no {c}, ainda garoto: {n} temporadas, {j} jogos e {g} gols.',
    'Vendido ao {c}, jogou na Série C o melhor futebol da vida: {j} jogos e {g} gols.',
    'Chegou à Série B com o {c}. Foi o mais alto que subiu: {j} jogos e {g} gols.',
    'Voltou ao {c} para encerrar a carreira. Caiu com o clube e subiu na temporada seguinte.',
  ],
  land: 'Comprou o terreno atrás da linha do trem com o que guardou de cada contrato.',
};

// ---------- gente que conheceu o pai ----------
export const PEOPLE = {
  bar: {
    names: ['Tabelinha', 'Rebote', 'Banheira', 'Trivela', 'Bicanca', 'Chaleira', 'Sobra', 'Letra'],
    title: (n) => n, place: (n) => `Bar do ${n}`, role: 'Ex-parceiro de ataque do seu pai, hoje dono do bar da esquina do campo', icon: 'beer', color: '#d98a1c',
    plain: (n) => `O ${n}`, intro: (n) => `O ${n}, dono do bar da esquina e ex-parceiro de ataque do seu pai,`,
  },
  pensao: {
    names: ['Zuleide', 'Cleusa', 'Nair', 'Zenaide', 'Iraci', 'Lindalva', 'Marilda', 'Iolanda', 'Alzira', 'Carmelita', 'Laurinda', 'Ondina', 'Efigênia'],
    title: (n) => `Dona ${n}`, place: (n) => `Pensão da Dona ${n}`, role: 'Dona da pensão onde os jogadores moram desde o tempo do seu pai', icon: 'cooking-pot', color: '#d1487f',
    plain: (n) => `A dona ${n}`, intro: (n) => `A dona ${n}, da pensão dos jogadores,`,
  },
  roupeiro: {
    names: ['Naftalina', 'Goma', 'Botão', 'Colarinho', 'Sabão', 'Agulha', 'Bainha', 'Dedal', 'Anil'],
    title: (n) => `Seu ${n}`, place: () => 'Rouparia do clube', role: 'Roupeiro que lavou as camisas do seu pai e agora cuida das suas', icon: 'shirt', color: '#2f78dc',
    plain: (n) => `O seu ${n}`, intro: (n) => `O seu ${n}, roupeiro que lavou as camisas do seu pai,`,
  },
};

// Recados: um por rodada no máximo, cada um uma vez só por save. {Quem} abre a frase (com apresentação na primeira vez);
// {bar}, {pensao} e {roupeiro} são só o nome. {pai} é o apelido do pai; {x} um clube; {jogador} e {numero} vêm do fato.
export const NOTES = {
  'bar:estreia': { who: 'bar', text: '{Quem} mandou avisar: a primeira rodada é por conta da casa. "Filho do {pai} não paga no meu balcão. Filha também não."' },
  'bar:classico': { who: 'bar', text: '{Quem} fechou o bar mais tarde depois do clássico, e ninguém pagou a conta. "Festa assim, só quando o {pai} fazia dois no rival."' },
  'bar:pai-0': { who: 'bar', text: '{Quem} lembrou depois do jogo: foi no {x} que ele e o seu pai jogaram juntos. "Na sede deles ainda tem foto do {pai} com a taça."' },
  'bar:pai-1': { who: 'bar', text: '{Quem} contou depois do jogo: "Foi para o {x} que venderam o {pai}, e eu fiquei sem ninguém para me dar passe."' },
  'bar:pai-2': { who: 'bar', text: '{Quem} lembrou depois do jogo: foi com a camisa do {x} que o seu pai chegou à Série B. "Ele mandava cartão-postal do hotel."' },
  'bar:goleada': { who: 'bar', text: '{Quem} serviu mais uma e disse: "Goleada assim eu só via jogando ao lado do seu pai. E ele ainda reclamava que eu não passava a bola."' },
  'pensao:base': { who: 'pensao', text: '{Quem} mandou bolo para o vestiário: {jogador}, cria da base, estreou. "O {pai} também chegou aqui de mala de papelão."' },
  'pensao:queda': { who: 'pensao', text: '{Quem} deixou recado na portaria: "Caiu? Então hoje todo mundo janta aqui. De barriga vazia ninguém sobe de volta."' },
  'pensao:cinco': { who: 'pensao', text: '{Quem} fez as contas: {jogador} completou cinco temporadas no clube. Diz que ele ainda deve um mês de pensão e que não vai cobrar.' },
  'roupeiro:cem': { who: 'roupeiro', text: '{Quem} avisou: são cem jogos do {clube}. "Lavei todas as camisas. Nenhuma voltou tão suja quanto as do {pai}."' },
  'roupeiro:titulo': { who: 'roupeiro', text: '{Quem} pendurou a faixa de campeão no vestiário antes de todo mundo chegar. "A última que pendurei era do {pai}."' },
  'roupeiro:camisa': { who: 'roupeiro', text: '{Quem} guardou a {numero} de {jogador} no armário de cima, embrulhada em papel de seda. "Dali só sai para foto."' },
  'roupeiro:dez': { who: 'roupeiro', text: '{Quem} avisou: a 10 voltou para o cabide. Só sai de lá de novo com ordem sua.' },
  'roupeiro:adeus': { who: 'roupeiro', text: '{Quem} não quis lavar a última camisa de {jogador}. "Deixa com o cheiro do jogo. Um dia ele vem buscar."' },
};
// Quando dois recados caem na mesma rodada, sai o primeiro desta lista; o outro espera a próxima chance.
export const NOTE_ORDER = ['pensao:queda', 'roupeiro:titulo', 'bar:estreia', 'roupeiro:cem', 'roupeiro:adeus', 'roupeiro:dez', 'bar:pai-0', 'bar:pai-1', 'bar:pai-2', 'bar:classico', 'pensao:base', 'pensao:cinco', 'bar:goleada'];
export const NOTE_GAP = 2;                     // rodadas entre um recado e outro (queda, título e camisa não esperam)
export const NOTE_URGENT = ['pensao:queda', 'roupeiro:titulo', 'roupeiro:camisa', 'roupeiro:adeus', 'roupeiro:dez'];

// ---------- o caderno do pai ----------
// A carta da escritura é a mesma que o jogador lê ao fundar o clube (js/ui/onboarding.js, função letter):
// se uma mudar, a outra muda junto. O teste compara as duas.
export const LETTER = [
  'Se você está lendo isto, o terreno atrás da linha do trem agora é seu.',
  'Joguei em estádio cheio, levantei taça, e mesmo assim foi nesse chão de terra que eu mais gostei de bater bola. Guardei um dinheiro todo ano pensando nele. Não é muito, mas dá para começar.',
  'Faz um clube aí. Um de verdade, que o bairro chame de nosso.',
];
export const SIGN = 'Seu pai';

/* Cada página: id, título (só aparece depois de encontrada), selo ("abra quando", o que o jogador vê antes), ícone Lucide,
   a dica de jogo que ela carrega (tip, para a documentação e o teste) e dois ou três textos, um parágrafo por item.
   Marcadores: {clube}, {pai} (apelido do pai), {quedaClube} (o clube com que o pai caiu e voltou), {bar}, {pensao},
   {roupeiro}, e os do fato que abriu a página: {jogador}, {numero}. De 4 a 7 frases por texto (a carta tem a escritura e o P.S.). */
export const PAGES = [
  {
    id: 'carta', title: 'A carta da escritura', seal: 'Veio com a escritura do terreno', icon: 'mail-open', tip: 'caixa',
    texts: [
      [...LETTER, 'P.S.: junto vai o meu caderno. Tem uma página para cada dia que você vai viver aí, dos bons e dos outros. Não leia antes da hora: página lida fora do dia não ensina nada.'],
      [...LETTER, 'P.S.: o caderno de capa dura também é seu. Escrevi para os dias que eu não vou ver. Cada página abre no dia dela, e antes disso é só papel.'],
      [...LETTER, 'P.S.: deixei um caderno com a escritura. São recados para a primeira vitória, para o primeiro tombo e para umas coisas que eu nem sei se vão acontecer. Abra um de cada vez. E comece pelo campo, porque sem bilheteria clube nenhum para de pé.'],
    ],
  },
  {
    id: 'vitoria', title: 'A primeira vitória', seal: 'Abra no dia da primeira vitória', icon: 'flag', tip: 'rodízio',
    texts: [
      ['Ganhou a primeira. Guarde o placar, porque um dia vão perguntar e você vai querer responder sem pensar.',
        'A minha foi num domingo de barro, 1 x 0, gol de canela. Ninguém lembra do gol, e eu só lembro do abraço do roupeiro.',
        'Agora o aviso de quem já esteve aí: vitória cansa mais do que parece. Olhe a energia do time antes da próxima rodada e descanse quem correu por dois. Quem repete os onze por teimosia perde o jogo seguinte no 2º tempo.'],
      ['Primeira vitória ninguém escolhe, ela é que escolhe o dia. Pode ter sido feia, e a minha foi.',
        'Hoje o vestiário está leve, e é com ele leve que se conversa. Elogie quem jogou bem enquanto o elogio ainda vale alguma coisa.',
        'E não mude o time só para mostrar serviço. Quem joga junto vai se entendendo, e entrosamento não se compra no mercado.'],
      ['Então saiu a primeira. Eu queria ter visto da beira do campo, encostado no alambrado, sem dar palpite. Mentira, eu ia dar palpite.',
        'O palpite é este: festa hoje, treino amanhã. Time que ganha e relaxa devolve os três pontos na rodada seguinte, com juros.',
        'Confira quem saiu de campo no bagaço. Vitória também machuca, só que demora mais para doer.'],
    ],
  },
  {
    id: 'obra', title: 'A primeira obra', seal: 'Abra quando a primeira obra ficar pronta', icon: 'hammer', tip: 'caixa',
    texts: [
      ['Tijolo assentado. Agora o terreno deixou de ser lembrança minha e virou trabalho seu.',
        'Aprendi com um pedreiro que jogava de zagueiro: casa se faz do chão para cima e time, de trás para a frente. Ele errava muito passe, mas nisso tinha razão.',
        'Toda obra cobra manutenção por semana, mesmo quando a bola não entra. Antes de levantar a próxima parede, faça a conta do que ela tira do caixa.'],
      ['Ficou pronta. Passe a mão na parede, que eu não pude.',
        'Eu desenhava esse lugar em guardanapo de bar, e o garçom jogava fora. Você está desenhando com cimento.',
        'Um conselho de quem viu muito clube crescer torto: construa o que o time usa toda semana antes do que fica bonito na foto. Campo de treino faz jogador evoluir, e departamento médico devolve jogador mais cedo. Fachada não marca gol.'],
      ['Primeira obra de pé. O bairro vai passar na frente e fingir que não está olhando. Está.',
        'Obra é promessa cumprida, e torcida gosta mais de promessa cumprida do que de discurso.',
        'Só não comece outra com o caixa no osso. A manutenção chega toda semana e não espera você se ajeitar.'],
    ],
  },
  {
    id: 'classico', title: 'O primeiro clássico', seal: 'Abra depois do primeiro clássico', icon: 'swords', tip: 'vestiário',
    texts: [
      ['Clássico não tem favorito, tem vizinho. Você vai encontrar essa gente na padaria a semana inteira.',
        'Ganhei uns, perdi outros, e aprendi que o que dói não é o placar, é o silêncio na segunda-feira.',
        'Se ganhou, não provoque: provocação vira preleção do lado de lá. Se perdeu, não brigue com o vestiário em público. Converse lá dentro, um por um, e guarde a raiva para o returno.'],
      ['Hoje você conheceu o jogo que não cabe na tabela. São os mesmos três pontos, e ninguém acredita nisso.',
        'No meu primeiro clássico eu quis resolver sozinho e errei tudo. O capitão me puxou pelo braço e disse: "joga o seu, que o resto a gente segura".',
        'Dê a braçadeira a quem segura o grupo quando o estádio ferve. Líder em campo vale mais do que craque nervoso.'],
      ['Clássico é o jogo em que até o roupeiro fica nervoso. Quando o roupeiro fica nervoso, é sério.',
        'A cidade se divide por uma semana e depois volta a dividir a mesma calçada. É bonito, desde que ninguém confunda rival com inimigo.',
        'Antes do próximo, leia o relatório do olheiro. Rival conhece o seu time de cor, e tática repetida ele já estudou. Mude uma coisa só, mas mude.'],
    ],
  },
  {
    id: 'jejum', title: 'A fase ruim', seal: 'Abra quando a vitória demorar a vir', icon: 'cloud-rain', tip: 'vestiário',
    texts: [
      ['Cinco jogos sem ganhar e você já está procurando o culpado. Eu sei, porque eu procurava também, e geralmente era a pressa.',
        'Fase ruim é chuva em jogo fora: molha todo mundo e uma hora para.',
        'Enquanto não para, faça o simples. Veja quem está sem perna e troque. Veja quem está de cara fechada e converse. E dê uma semana de treino leve, antes que o corpo cobre o que a cabeça está devendo.'],
      ['A bola não está entrando. Acontece com todo mundo que entra em campo, e com quem não entra não acontece nada.',
        'Fiquei dez jogos sem marcar uma vez. O treinador não me tirou: só mudou quem jogava do meu lado, e a bola voltou a chegar.',
        'Antes de trocar meio time, troque uma peça e olhe o entrosamento. Às vezes o problema não é quem joga, é quem ainda não se conhece.'],
      ['Não ganhar cansa mais do que correr. O grupo sente, a arquibancada sente, e a imprensa adora.',
        'Nessas horas o treinador que grita perde o vestiário, e o que some perde o respeito. Fique no meio: cobre o que é de cobrar e proteja o resto em público.',
        'E veja como anda o ânimo de cada um. Jogador triste não erra por falta de bola, erra por falta de conversa.'],
    ],
  },
  {
    id: 'acesso', title: 'O primeiro acesso', seal: 'Abra no dia do primeiro acesso', icon: 'trending-up', tip: 'contratos',
    texts: [
      ['Subiu. Eu sabia que esse terreno ainda ia dar trabalho para a federação.',
        'Comemore direito, porque acesso é o título de quem não tem vitrine. No meu primeiro, voltei no ônibus tocando cavaquinho, mal, e ninguém reclamou.',
        'Agora escute: a divisão de cima paga melhor e bate mais forte. Os salários sobem, os rivais são maiores, e o time que subiu não se segura sozinho. Reforce a espinha, do goleiro ao centroavante, sem desmanchar o grupo que trouxe você até aqui.'],
      ['Acesso garantido. Hoje ninguém dorme no bairro, e amanhã ninguém trabalha direito. Está certo assim.',
        'Subir é como trocar de chuteira: a nova aperta no começo. Na primeira temporada lá em cima, ficar já é vitória, e a diretoria sabe disso.',
        'Então não gaste o que ainda não entrou. Renove com quem carregou o piano e traga dois ou três do tamanho da liga nova.'],
      ['Você subiu de divisão com um clube que há pouco era mato. Leia essa frase de novo, devagar.',
        'Eu subi três vezes na vida e nas três aprendi a mesma coisa: lá em cima ninguém espera você se acostumar.',
        'Confira os contratos antes da virada. Quem fica sem renovar vai embora de graça, e geralmente é quem você mais queria. Depois olhe o estádio, porque torcida nova não cabe em arquibancada velha.'],
    ],
  },
  {
    id: 'queda', title: 'O dia da queda', seal: 'Abra só no dia em que cair', icon: 'life-buoy', tip: 'elenco',
    texts: [
      ['Caiu. Eu também caí, com o {quedaClube}, num domingo em que nem o cachorro do roupeiro olhou para mim.',
        'Na semana seguinte o treino estava marcado para as oito, e eu fui, porque rebaixamento não desmarca treino.',
        'Voltamos na temporada seguinte. Quem cai chega lá embaixo com camisa de time grande: segure a espinha do elenco, corte o luxo e suba de novo.',
        'Não largue o clube agora. Foi para este dia que eu deixei o terreno com você.'],
      ['Se você abriu esta página, o pior já aconteceu. O resto é futebol.',
        'Eu caí uma vez e achei que tinha acabado. Clube não morre de rebaixamento, morre de abandono.',
        'A torcida encolhe e o dinheiro também, mas a folha fica mais leve e você chega lá embaixo como favorito. Monte um time para subir, não para se vingar.',
        'Eu voltei, e você volta.'],
      ['Hoje dói, e eu não vou dizer que não. Quem diz que queda ensina é porque nunca caiu numa quarta-feira à noite, fora de casa.',
        'Mas guarde isto: eu fui mais querido depois de cair e voltar do que antes de cair. Torcida perdoa a queda, só não perdoa ver o time desistir.',
        'Converse com o grupo antes que os boatos conversem por você. Fique com quem quer ficar e deixe ir quem só olha para a porta. Depois levante a cabeça e vá treinar.'],
    ],
  },
  {
    id: 'volta', title: 'A volta por cima', seal: 'Abra quando subir de novo depois de cair', icon: 'sunrise', tip: 'caixa',
    texts: [
      ['Eu disse que você voltava. Não foi palpite, foi conta de quem já passou por isso.',
        'Acesso de quem caiu vale por dois: um pelo que se ganha e outro pelo que se engole no caminho.',
        'Só não suba igual a quem caiu. Veja o que derrubou o time da outra vez, se foi folha pesada, elenco curto ou obra demais, e conserte antes da primeira rodada. Errar de novo no mesmo lugar não é azar.'],
      ['Voltou. O bar do {bar} deve estar insuportável hoje, e com razão.',
        'Quando eu subi de volta com o {quedaClube}, um torcedor me devolveu a camisa que tinha rasgado no dia da queda. Costurada.',
        'Guarde esse time na memória, mas não no contrato. Lá em cima o jogo é mais rápido, e quem trouxe o clube de volta merece respeito, não vaga cativa. Reforce onde doeu.'],
    ],
  },
  {
    id: 'titulo', title: 'A primeira taça', seal: 'Abra no dia do primeiro título', icon: 'trophy', tip: 'contratos',
    texts: [
      ['Taça no armário. Pode ser de lata, pode ser pequena: é a primeira, e ninguém tira.',
        'Levantei poucas na vida. A que mais pesou foi a menor, porque foi a única que a minha mãe viu.',
        'Deixe o grupo comemorar. Depois, com a cabeça fria, olhe os contratos. Campeão vira vitrine, e na semana seguinte o telefone toca atrás dos seus melhores.'],
      ['Campeão. Escreva a palavra num papel e cole na parede da sede, para os dias em que ela parecer mentira.',
        'Título não muda o tamanho do clube de um dia para o outro. Muda o jeito como os outros entram em campo contra você.',
        'Daqui para a frente todo adversário joga a vida, e tática repetida vira presente. Varie, rode o elenco e não deixe o sucesso escalar o time no seu lugar.'],
      ['A primeira taça não se guarda, se mostra. Leve para a praça e deixe a criançada pôr a mão.',
        'Eu dormi abraçado com a minha, e o roupeiro contou para todo mundo. Não me arrependo.',
        'Amanhã tem treino de novo, e é aí que mora o perigo. Time campeão acha que treino é para os outros. Cobre de quem relaxar e elogie quem continuar chegando cedo.'],
    ],
  },
  {
    id: 'serie-d', title: 'A Série D', seal: 'Abra quando chegar à Série D', icon: 'bus', tip: 'base',
    texts: [
      ['Série D. Agora a viagem é comprida, e a volta parece mais comprida ainda quando o placar não ajuda.',
        'Você saiu do estado e entrou no mapa. Vai jogar em lugar que eu só conheci pelo rádio.',
        'Viagem longa come perna. Tenha banco de verdade, porque com onze titulares e sete enfeites ninguém atravessa o país. E olhe a base: garoto que joga cedo cresce mais rápido do que reforço caro.'],
      ['O país é grande, e a Série D passa por ele inteiro. Leve agasalho, remédio para enjoo e humildade.',
        'Aqui todo clube é o orgulho de uma cidade. Ninguém entrega jogo em casa.',
        'Ponto fora vale ouro. Não tenha vergonha de fechar o time quando o campo é do outro, e solte em casa, com a torcida empurrando. Campeonato comprido se ganha somando, não desfilando.'],
    ],
  },
  {
    id: 'serie-c', title: 'A Série C', seal: 'Abra quando chegar à Série C', icon: 'tv', tip: 'imprensa',
    texts: [
      ['Série C. Foi aqui que eu joguei o meu melhor futebol, e foi aqui que conheci campo com grama dos dois lados.',
        'A partir de agora tem câmera, tem repórter e tem gente dando nota para o seu lateral. Não leia tudo.',
        'A imprensa mexe com o vestiário mais do que derrota. Blinde o grupo quando a pressão subir e pense antes de responder na coletiva. Frase torta de treinador vira manchete, e manchete entra no ônibus com o time.'],
      ['Chegou à Série C. Daqui para cima, o futebol deixa de ser passatempo.',
        'Vai aparecer empresário, vai aparecer patrocinador e vai aparecer amigo que você não sabia que tinha.',
        'Assine com calma. Contrato bom é o que você entende inteiro, com cláusula e tudo. E a sede não é luxo: clube arrumado recebe proposta melhor e atrai jogador melhor.'],
    ],
  },
  {
    id: 'serie-b', title: 'A Série B', seal: 'Abra quando chegar à Série B', icon: 'layers', tip: 'rodízio',
    texts: [
      ['Série B. Eu cheguei até aqui de chuteira. Você chegou de prancheta, que é mais difícil.',
        'É a divisão mais dura que existe: ou o clube acabou de cair e quer voltar, ou nunca subiu e não aguenta mais esperar.',
        'O elenco precisa de duas camadas, uma que joga e outra que entra sem derrubar o nível. Cuide de quem está no banco. Reserva esquecido vira problema no turno e desfalque no returno.'],
      ['Você está a um degrau do lugar que eu só vi da arquibancada.',
        'Na Série B o estádio pesa. Casa cheia empurra, casa vazia cobra, e a manutenção chega toda semana do mesmo jeito.',
        'Não aumente a arquibancada por vaidade, aumente quando a torcida não couber. E trate bem a organizada sem entregar a chave do clube. Festa ajuda a ganhar jogo, confusão tira mando de campo.'],
    ],
  },
  {
    id: 'serie-a', title: 'A Série A', seal: 'Abra quando chegar à Série A', icon: 'star', tip: 'caixa',
    texts: [
      ['Série A. Precisei sentar para escrever esta página, e olhe que eu nem acreditava que alguém fosse ler.',
        'Aquele chão de terra atrás da linha do trem vai receber os maiores clubes do país. Varra a calçada.',
        'Aqui ninguém sobe mais: ou fica, ou cai, ou ganha. Na primeira temporada, ficar é o título. Não troque o time inteiro por nome de vitrine, mantenha quem sabe o caminho e compre só o que falta.'],
      ['Chegou aonde eu nunca joguei. Tudo o que eu sei termina mais ou menos aqui, então o resto do caderno é palpite de torcedor.',
        'Na Série A o dinheiro é grande, e o buraco também. Folha salarial cresce sozinha se ninguém olhar.',
        'Faça a conta toda semana. Clube grande não quebra de uma vez, quebra de renovação em renovação. E não esqueça a base, porque é dali que sai quem joga por este lugar, e não só neste lugar.'],
    ],
  },
  {
    id: 'idolo', title: 'O primeiro ídolo', seal: 'Abra quando a torcida escolher um ídolo', icon: 'heart', tip: 'rodízio',
    texts: [
      ['A arquibancada escolheu {jogador}. Ídolo não se nomeia: a torcida decide, e ela não avisa antes.',
        'Eu fui ídolo de uma cidade pequena e sei como é: você tenta pagar o café e ninguém aceita o seu dinheiro. É bom, e é pesado.',
        'Cuide dele. A torcida escala ídolo cansado, mas quem escala é você. Dê descanso quando precisar e diga a verdade quando o tempo dele passar.'],
      ['Todo clube precisa de um nome que a criança escreva nas costas da camisa. O seu agora tem: {jogador}.',
        'No meu tempo era um centroavante que não sabia bater pênalti e batia assim mesmo. A torcida perdoava tudo.',
        'Ídolo segura vestiário, enche estádio e dá trabalho na hora de renovar. Combine com ele o papel certo, sem prometer o que o campo não vai entregar. Promessa quebrada com ídolo a cidade inteira fica sabendo.'],
    ],
  },
  {
    id: 'venda', title: 'A venda que dói', seal: 'Abra quando vender quem você não queria', icon: 'heart-crack', tip: 'mercado',
    texts: [
      ['Você vendeu {jogador}, e eu sei que não queria. Ninguém quer, e todo mundo vende.',
        'Fui vendido duas vezes e nas duas chorei no ônibus. Depois entendi que o dinheiro da minha venda pagou a folha de quem ficou.',
        'Venda bem feita é a que deixa o time de pé. Não gaste tudo num nome só: reponha a posição e guarde uma parte. E lembre que jogador novo chega sem entrosamento.'],
      ['Hoje saiu alguém que a torcida não queria ver sair. Vai ter faixa, vai ter corneta, e vai passar.',
        'Clube pequeno vive de revelar e vender. O que não pode é vender o jogador e ficar com o buraco.',
        'Olhe o vestiário nesta semana. Quem era amigo dele vai sentir, e amigo triste joga pior. Se a venda foi para pagar dívida, conserte a dívida, senão a próxima venda já tem data.'],
    ],
  },
  {
    id: 'camisa', title: 'A camisa na parede', seal: 'Abra quando aposentar uma camisa', icon: 'shirt', tip: 'ídolos',
    texts: [
      ['Então a {numero} de {jogador} foi para a parede. Camisa aposentada é o jeito que um clube tem de dizer obrigado sem gastar palavra.',
        'Só não faça isso toda temporada, senão daqui a pouco o time entra em campo de 47 a 58.',
        'A minha 10, não. A 10 eu pedi que ficasse em campo, suando nas costas de alguém. Quando aparecer quem mereça, entregue. Camisa parada junta traça, e traça não bate escanteio.'],
      ['Aposentaram a {numero}. O seu {roupeiro} deve ter dobrado a camisa com mais cuidado do que dobrava as minhas.',
        'Homenagem boa é a feita em vida, com o homenageado na arquibancada, sem saber onde pôr as mãos.',
        'Guarde as próximas para quem for lenda de verdade. E a minha 10 você não aposenta: ela é de quem estiver jogando. Escolha bem o dono, porque a torcida vai cobrar dele o que cobrava de mim.'],
    ],
  },
  {
    id: 'dez', title: 'A minha 10', seal: 'Abra quando entregar a minha 10 a alguém', icon: 'crown', tip: 'vestiário',
    texts: [
      ['Você deu a 10 para {jogador}. Boa escolha, ou pelo menos uma escolha corajosa.',
        'A 10 não é a camisa de quem corre mais, é a de quem faz os outros jogarem. Eu demorei dez anos para entender a diferença.',
        'Diga a ele que errar passe difícil pode. O que não pode é se esconder do jogo. E dê tempo, porque camisa pesada demora umas rodadas para assentar no corpo.'],
      ['A minha 10 voltou a ter dono. Avise {jogador} que ela encolhe na lavagem e cresce em dia de decisão.',
        'Quando me deram a primeira, o velho camisa 10 só me disse isto: "não é sua, é emprestada". Eu repasso o recado.',
        'Agora cobre e proteja na mesma medida. Quem veste a 10 ouve elogio demais quando ganha e vaia demais quando perde, e o seu trabalho é deixar as duas coisas do lado de fora do vestiário.'],
    ],
  },
  {
    id: 'estadio', title: 'O estádio grande', seal: 'Abra quando o estádio virar gigante', icon: 'stadium', tip: 'bilheteria',
    texts: [
      ['Concreto para todo lado. Eu passava nessa rua de bicicleta, e só tinha mato e um cavalo.',
        'Estádio grande é bonito cheio e triste vazio. Tamanho não enche arquibancada.',
        'Preço de ingresso é conversa com a torcida. Caro demais, o humor azeda e sobra cadeira; barato demais, a manutenção não fecha. Ache o meio e mexa nele sem medo quando a fase mudar.'],
      ['Você levantou um gigante no lugar onde eu aprendi a matar no peito. Se o cavalo do vizinho ainda fosse vivo, estava assustado.',
        'É muita cadeira para decepcionar de uma vez só.',
        'Em casa cheia o time corre mais, e isso é verdade de vestiário, não frase de locutor. Por isso cuide de quem enche a casa: sócio em dia, organizada por perto e ingresso que o bairro consiga pagar.'],
    ],
  },
  {
    id: 'cem-mil', title: 'O desenho do guardanapo', seal: 'Abra quando o estádio tiver cem mil lugares', icon: 'tent', tip: 'bilheteria',
    texts: [
      ['Cem mil lugares. Agora eu posso contar: era isso que eu desenhava no guardanapo do bar, e o {bar} ria de mim.',
        'Eu fazia a cobertura parecida com uma tenda, porque achava circo bonito quando era pequeno. Não sei como ficou, mas deve ter ficado melhor do que o desenho.',
        'Um estádio desse tamanho é a cidade inteira sentada no mesmo lugar. Não deixe virar museu: encha de jogo, de criança e de barulho, e mantenha um setor que o povo do bairro consiga pagar.'],
      ['Se esta página abriu, tem cem mil pessoas onde antes tinha uma trave de madeira e eu.',
        'Guardei o guardanapo no meio do caderno, dobrado em quatro. O desenho é ruim, e a ideia era boa.',
        'Você não me deve mais nada, se é que devia. Daqui para a frente o clube é maior do que a minha história e do que a sua. Cuide dele como quem cuida de coisa emprestada: use bastante e devolva melhor.'],
    ],
  },
  {
    id: 'campeao', title: 'A última página', seal: 'Abra quando for campeão da Série A', icon: 'award', tip: 'rodízio',
    texts: [
      ['Campeão do Brasil. Escrevi esta página sem acreditar muito, e escrevi assim mesmo, porque pai é isso.',
        'Você foi mais longe do que eu fui, e eu fui longe. O único aviso que sobra é o de sempre: na temporada que vem todos vêm atrás de você com o dobro de fome, então não repita o time por gratidão.',
        'Um pedido: volte ao terreno num dia sem jogo, sente na arquibancada vazia e escute a bola batendo na terra. Era eu, treinando falta.',
        'O caderno acaba aqui, e o clube, não.'],
      ['Esta é a última folha. Guardei para o dia em que o chão de terra virasse a casa do melhor time do país.',
        'Eu queria estar na arquibancada, de rádio no ouvido, reclamando do juiz com o placar a favor.',
        'Ser campeão é fácil de explicar e difícil de repetir, porque na temporada que vem todos vêm atrás de você com o dobro de fome. Rode o elenco, renove com quem importa e não acredite em manchete, nem nas boas.',
        'O resto do caderno está em branco. Escreva você.'],
    ],
  },
];
// Quando duas páginas abrem no mesmo dia, a de cima chega primeiro; a outra espera o próximo momento livre.
export const PAGE_RANK = ['queda', 'campeao', 'titulo', 'volta', 'acesso', 'serie-a', 'serie-b', 'serie-c', 'serie-d', 'venda', 'idolo', 'camisa', 'dez', 'cem-mil', 'estadio', 'vitoria', 'classico', 'obra', 'jejum', 'carta'];
export const ARRIVAL = { 2: 'serie-d', 3: 'serie-c', 4: 'serie-b', 5: 'serie-a' };      // divisão → página da chegada

// ---------- jogos que ficam ----------
// Uma frase por jogo, escolhida pela semente. by: com quem decidiu; no: sem nome. {t} seu clube, {o} adversário, {by} quem
// decidiu, {m} "aos 37 do 2º tempo", {s} placar, {x} o que o tipo pede (na virada, o placar de quando perdia, como se
// fala: "2 x 0"; {xm} é o mesmo placar com o seu time na frente: "0 x 2"; na casa nova, o nome do estádio).
export const GAME_KINDS = {
  title: { label: 'O jogo do título', icon: 'trophy', color: '#d79a1e' },
  promotion: { label: 'O jogo do acesso', icon: 'trending-up', color: '#23933f' },
  relegation: { label: 'O jogo da queda', icon: 'trending-down', color: '#c8372d' },
  'first-win': { label: 'A primeira vitória', icon: 'flag', color: '#12989a' },
  opening: { label: 'Casa nova', icon: 'stadium', color: '#2f78dc' },
  brawl: { label: 'O jogo da confusão', icon: 'octagon-alert', color: '#b5402f' },      // confusão geral no apito final; x: quantos vermelhos
  derby: { label: 'Clássico vencido', icon: 'swords', color: '#7a5bea' },
  comeback: { label: 'A virada', icon: 'rotate-ccw', color: '#e2562f' },
  rout: { label: 'A goleada', icon: 'flame', color: '#e08a12' },
  heartbreak: { label: 'A derrota doída', icon: 'heart-crack', color: '#8a5a6a' },
};
export const GAME_RANK = ['title', 'promotion', 'relegation', 'first-win', 'opening', 'brawl', 'derby', 'comeback', 'rout', 'heartbreak'];
export const GAME_LINES = {
  title: {
    by: ['Dia de taça: {by} marcou o gol do título.', '{by} decidiu, e o {t} deu a volta olímpica.', 'O gol que valeu a taça foi de {by}.'],
    no: ['Dia de taça: neste jogo o {t} confirmou o título.', 'O título foi confirmado nesta rodada.'],
  },
  promotion: {
    by: ['{by} fez o gol que carimbou a subida.', 'Subiu aqui: {by} decidiu, e a torcida não quis ir embora.', 'O acesso veio com gol de {by}.'],
    no: ['Neste dia o {t} garantiu o acesso.', 'O acesso foi confirmado nesta rodada.'],
  },
  relegation: {
    by: ['Aqui o {t} caiu. Ninguém quis sair do vestiário.', 'A queda foi confirmada nesta rodada. Dói até hoje.'],
    no: ['Aqui o {t} caiu. Ninguém quis sair do vestiário.', 'A queda foi confirmada nesta rodada. Dói até hoje.'],
  },
  'first-win': {
    by: ['A primeira vitória da história do {t}, com gol de {by}.', 'O dia em que o {t} aprendeu a ganhar. {by} decidiu.', 'Primeiros três pontos do {t}: {by} resolveu, e o bairro soltou foguete.'],
    no: ['A primeira vitória da história do {t}.'],
  },
  opening: {
    by: ['Casa nova: {x}. O gol que inaugurou a obra foi de {by}.', 'Portões abertos pela primeira vez: {x}. {by} decidiu.'],
    no: ['Casa nova: {x}, de portões abertos pela primeira vez.', 'O primeiro jogo depois da obra: {x}.'],
  },
  brawl: {
    by: ['Terminou {s}, gol de {by}, e ninguém lembra: depois do apito foram {x} expulsos.', '{by} decidiu, e o assunto foi a briga: {x} vermelhos depois do apito.'],
    no: ['O jogo acabou e a briga começou: {x} vermelhos depois do apito.', 'Até o gandula correu. Foram {x} expulsos com o jogo já encerrado.', 'Terminou {s}. A súmula, com {x} vermelhos, demorou mais que o segundo tempo.'],
  },
  derby: {
    by: ['{by} decidiu o clássico, e a cidade passou a semana de camisa.', 'Clássico com gol de {by}. O rival não quis dar entrevista.', 'O clássico foi do {t}, e {by} resolveu.'],
    no: ['O clássico foi do {t}, e a cidade passou a semana de camisa.'],
  },
  comeback: {
    by: ['Perdia por {x} e virou. {by} fez o gol da virada {m}.', 'De {xm} para {s}: {by} decidiu {m}.', 'O {o} saiu na frente e terminou de cabeça baixa. Virada com gol de {by}.'],
    no: ['Perdia por {x} e virou: {s}.'],
  },
  rout: {
    by: ['Sobrou gol, e {by} puxou a fila.', 'Goleada com {by} em tarde de artilheiro.', 'O placar ainda ficou barato. {by} comandou a festa.'],
    no: ['Sobrou gol: goleada para contar aos netos.'],
  },
  heartbreak: {
    by: ['{by}, do {o}, decidiu {m}. Doeu.', 'Jogo para esquecer, e ninguém esquece: gol de {by} {m}.', 'O {o} levou com gol de {by}. O estádio demorou a esvaziar.'],
    no: ['Derrota que doeu. O vestiário ficou em silêncio.'],
  },
};

// ---------- rótulos ----------
export const RECORDS = {
  win: { label: 'Maior goleada', icon: 'flame', color: '#e08a12' },
  loss: { label: 'Pior derrota', icon: 'cloud-rain', color: '#8a5a6a' },
  goals: { label: 'Jogo com mais gols', icon: 'goal', color: '#2c9f4b' },
  crowd: { label: 'Maior público', icon: 'users', color: '#12989a' },
  unbeaten: { label: 'Maior sequência invicta', icon: 'shield-check', color: '#2f78dc' },
  wins: { label: 'Mais vitórias seguidas', icon: 'zap', color: '#d79a1e' },
  scorer: { label: 'Mais gols numa temporada', icon: 'target', color: '#dc3f72' },
  attack: { label: 'Melhor ataque numa temporada', icon: 'swords', color: '#7a5bea' },
  sale: { label: 'Maior venda', icon: 'hand-coins', color: '#2a9d6e' },
  buy: { label: 'Maior compra', icon: 'handshake', color: '#3f7fc4' },
};
export const RECORD_ORDER = ['win', 'loss', 'goals', 'crowd', 'unbeaten', 'wins', 'scorer', 'attack', 'sale', 'buy'];
export const EXIT = {
  sold: 'vendido', board: 'vendido pela diretoria para pagar dívida', contract: 'saiu no fim do contrato', retired: 'pendurou as chuteiras', loan: 'voltou do empréstimo',
  left: 'deixou o clube',
};
export const POSITION_NAME = { GK: 'Goleiro', DEF: 'Defensor', MID: 'Meio-campista', ATT: 'Atacante' };
