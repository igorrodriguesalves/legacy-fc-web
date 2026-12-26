// Gente do clube: cargos, jeitos e nomes (docs/ROSTOS.md). Sem regra aqui: quem monta as pessoas é js/sim/staff.js.
// Só voz e presença: nada deste arquivo entra em conta de jogo.

/** Paleta de pele e de cabelo dos bonecos (a mesma de js/scene/match.js e life.js), para o retrato e a cena lerem a mesma pessoa. */
export const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'];
export const HAIRS = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];
export const GREY = '#8b8580';      // grisalho, a partir dos 48
export const WHITE = '#cfd3d6';     // cabeça branca, a partir dos 58
/** Peles em que o 3D sorteia black, tranças e dreads (as duas mais escuras da paleta). */
export const DARK_SKINS = ['#8d5836', '#5f3a25'];

// Cortes por perfil, todos da lista que o 3D sabe desenhar (STYLES de js/scene/actors-look-mesh.js).
export const CUTS = {
  man: { dark: ['short', 'buzz', 'afro', 'curly', 'bald', 'braids'], light: ['short', 'quiff', 'side', 'buzz', 'curly', 'bald'] },
  manOld: ['side', 'receding', 'short', 'bald', 'receding', 'short'],
  woman: { dark: ['afro', 'braids', 'bun', 'curly', 'dreads'], light: ['long', 'bun', 'long', 'curly', 'bun'] },
  womanOld: ['bun', 'long', 'curly', 'bun'],
};
/** Barba de quem não joga: mais cara lisa e bigode do que no elenco. Índices de BEARDS do retrato (0 lisa, 1 por fazer, 2 cheia, 3 cavanhaque, 4 bigode). */
export const BEARD_ODDS = [[0, 34], [1, 16], [2, 20], [3, 10], [4, 20]];

// Prenomes de mulher. Mesma regra de js/sim/names.js: qualquer par com BR.last pode sair, então nenhum deles forma,
// com sobrenome da lista, o nome de alguém conhecido (tests/staff.test.mjs tem a lista de bloqueio).
export const WOMEN = {
  old: ['Aparecida', 'Cleonice', 'Dalva', 'Edileusa', 'Eunice', 'Iracema', 'Ivone', 'Jandira', 'Jussara', 'Lucimar', 'Marinalva', 'Neusa', 'Odete', 'Rosângela', 'Terezinha', 'Valdirene', 'Zenilda'],
  young: ['Jaqueline', 'Kátia', 'Luciana', 'Michele', 'Priscila', 'Jéssica', 'Tatiane', 'Vanessa', 'Viviane', 'Daiane', 'Graziele', 'Suelen'],
};
/** Prenomes de homem moço para cargo de escritório e de campo (todos já estão em BR.first). */
export const MEN_YOUNG = ['Anderson', 'Breno', 'Cléber', 'Cristiano', 'Emerson', 'Ezequiel', 'Fabiano', 'Jeferson', 'Jonas', 'Juliano', 'Leandro', 'Natanael', 'Renan', 'Robson', 'Sandro', 'Saulo', 'Silas', 'Wander'];

// Apelidos de ofício. Nenhum está em BR.nick nem no elenco inicial, para ninguém do grupo ganhar um xará na comissão.
export const NICKS = {
  masseur: ['Mão Santa', 'Arnica', 'Cânfora', 'Dedo de Ouro', 'Compressa', 'Bálsamo'],
  scout: ['Faro Fino', 'Olho Vivo', 'Binóculo', 'Lupa', 'Luneta', 'Caderneta'],
  // O roupeiro é o mesmo das lembranças do pai (js/sim/history-data.js): se a memória do clube já sorteou o dela, vale o dela.
  kitman: ['Naftalina', 'Goma', 'Botão', 'Colarinho', 'Sabão', 'Agulha', 'Bainha', 'Dedal', 'Anil'],
};

/**
 * Os dez cargos, na ordem em que aparecem na tela.
 *   label: [homem, mulher]   women: chance de ser mulher   age: [mínima, máxima] na fundação
 *   call: como o clube chama a pessoa: 'seu' (Seu Fulano, Dona Fulana), 'dr', 'first' (só o prenome), 'nick' (apelido de ofício)
 *   topics: assuntos que ela assina (staffFor)   outfit, prop, cap, glasses, tie: o que veste no retrato e na cena
 *   bio: o que faz no clube   ways: o jeito dela, um por pessoa
 */
export const ROLES = [
  {
    id: 'assistant', label: ['Auxiliar técnico', 'Auxiliar técnica'], icon: 'clipboard-list', color: '#d9652b', topics: ['squad', 'lineup', 'tactics', 'subs', 'advice', 'tutorial', 'cards', 'promise', 'captain'],
    // É o Seu Nivaldo do tutorial (COACH em js/ui/screens/guide.js): mesmo nome, mesmo bigode, mesmo boné.
    fixed: { name: 'Nivaldo Bigode', nick: 'Seu Nivaldo', age: 61, female: false, look: { skin: '#b97a50', hair: WHITE, style: 'cap', beard: 4 } },
    outfit: 'staff', prop: 'whistle', cap: 1,
    bio: 'Resume o elenco, aponta o que pede atenção e assume o banco quando você cumpre suspensão.',
    ways: ['Fala pouco, anota tudo no caderno e não deixa passar um pendurado.'],
  },
  {
    id: 'fitness', label: ['Preparador físico', 'Preparadora física'], icon: 'activity', color: '#30b0c7', topics: ['energy', 'fatigue', 'training', 'sharpness', 'rotation', 'fitness'],
    women: 0.45, age: [29, 47], call: 'first', outfit: 'staff', cap: 0.3,
    bio: 'Cuida da energia e do ritmo de jogo do elenco e avisa quem está no limite.',
    ways: ['Chega antes de todo mundo e mede até o tempo do café.', 'Acredita em descanso tanto quanto em tiro de cem metros.', 'Corre junto com o grupo e ainda chega na frente.', 'Tem planilha para tudo, até para a soneca depois do almoço.'],
  },
  {
    id: 'doctor', label: ['Médico', 'Médica'], icon: 'stethoscope', color: '#ff5a4f', topics: ['injury', 'medical', 'return'],
    women: 0.5, age: [33, 58], call: 'dr', outfit: 'medic', prop: 'steth', glasses: 0.55,
    bio: 'Responde pelo departamento médico: diz quem se machucou, por quanto tempo e quando volta.',
    ways: ['Não libera ninguém no grito.', 'Explica a lesão com desenho no quadro, e o jogador sai entendendo.', 'Guarda o prontuário de cada um como segredo de família.', 'Prefere perder um titular por uma rodada a perdê-lo por um mês.'],
  },
  {
    id: 'masseur', label: ['Massagista', 'Massagista'], icon: 'hand', color: '#bf8cff', topics: ['recovery', 'cramp', 'rest'],
    women: 0.3, age: [38, 62], call: 'nick', outfit: 'casual', prop: 'towel',
    bio: 'Solta a musculatura de quem jogou e entra em campo com o balde e a esponja.',
    ways: ['Sabe da vida de todo mundo: na maca, o grupo conta tudo.', 'Tem um bálsamo de receita própria que ninguém pode cheirar duas vezes.', 'Cura câimbra com a mão e mau humor com conversa.'],
  },
  {
    id: 'kitman', label: ['Roupeiro', 'Roupeira'], icon: 'shirt', color: '#2f78dc', topics: ['locker', 'mood', 'morale', 'bonds', 'clique', 'rift', 'talk'],
    women: 0, age: [62, 70], call: 'nick-seu', outfit: 'casual',
    bio: 'Lavou as camisas do seu pai e agora cuida das suas. Ninguém conhece o clima do vestiário como ele.',
    ways: ['Sabe quem chegou calado e quem saiu batendo a porta.', 'Dobra a camisa 10 por último, com mais cuidado que as outras.', 'Ouve tudo passando o ferro e só conta o que precisa.'],
  },
  {
    id: 'scout', label: ['Olheiro', 'Olheira'], icon: 'binoculars', color: '#64a33a', topics: ['opponent', 'scout', 'market', 'signing', 'offer', 'rumor-in'],
    women: 0.25, age: [40, 63], call: 'nick', outfit: 'casual', cap: 0.45, glasses: 0.3, shades: true,
    bio: 'Faz o relatório do adversário e indica reforço que cabe no caixa.',
    ways: ['Vê três jogos por fim de semana e almoça na arquibancada.', 'Conhece campo de terra que nem o mapa conhece.', 'Anota em caderneta de bolso e não mostra para ninguém.', 'Diz que craque se conhece pelo jeito de amarrar a chuteira.'],
  },
  {
    id: 'youth', label: ['Treinador da base', 'Treinadora da base'], icon: 'graduation-cap', color: '#30d158', topics: ['academy', 'youth', 'intake', 'prospect'],
    women: 0.35, age: [33, 55], call: 'first', outfit: 'staff', prop: 'whistle', cap: 0.35,
    bio: 'Comanda as categorias de base e apresenta os garotos que sobem a cada temporada.',
    ways: ['Cobra o boletim da escola antes de escalar.', 'Ensina a bater na bola com os dois pés e a dar bom-dia.', 'Lembra o nome de cada garoto que já passou pelo campo.', 'Garante que o próximo camisa 10 ainda está de chinelo no terrão.'],
  },
  {
    id: 'chair', label: ['Presidente do conselho', 'Presidente do conselho'], icon: 'landmark', color: '#c9a227', topics: ['board', 'objective', 'confidence', 'finance', 'debt', 'contract', 'sponsor'],
    women: 0.4, age: [55, 72], call: 'seu', outfit: 'suit', tie: true, glasses: 0.5,
    bio: 'Fala pela diretoria: combina a meta da temporada e mede a confiança no seu trabalho.',
    ways: ['Cobra a meta olhando por cima dos óculos.', 'Torce de paletó e sofre sem fazer barulho.', 'Assina devagar e pergunta duas vezes para que serve.', 'Sabe de cor o caixa do clube e o placar de todo jogo desde a fundação.'],
  },
  {
    id: 'press', label: ['Assessor de imprensa', 'Assessora de imprensa'], icon: 'mic', color: '#ff9f0a', topics: ['press', 'conference', 'rumor', 'tv', 'media', 'exclusive'],
    women: 0.55, age: [25, 40], call: 'first', outfit: 'social', prop: 'badge', glasses: 0.25,
    bio: 'Cuida da relação com a imprensa: prepara a coletiva, responde a boato e combina a exclusiva.',
    ways: ['Atende três telefones e ainda corrige a vírgula da nota oficial.', 'Sabe o apelido de cada repórter e o humor de cada um.', 'Chega à coletiva antes do microfone.', 'Transforma bate-boca em nota de três linhas.'],
  },
  {
    id: 'gate', label: ['Porteiro', 'Porteira'], icon: 'key-round', color: '#8f867c', topics: ['father', 'story', 'history', 'fans', 'stadium', 'gate'],
    women: 0, age: [68, 76], call: 'seu', outfit: 'social', cap: 1,
    bio: 'Abriu o portão para o seu pai no primeiro treino dele e nunca mais largou a chave.',
    ways: ['Conta a mesma história todo dia, e todo dia ela melhora.', 'Conhece cada torcedor pelo nome e cada cachorro da rua pelo apelido.', 'Jura que viu o seu pai fazer um gol do meio da rua.'],
  },
];

/** Tipo do aviso (campo `kind` de squadReport, quando houver) → cargo. */
export const KIND_OWNERS = {
  injured: 'doctor', medical: 'doctor', spent: 'fitness', tired: 'fitness', training: 'fitness', rusty: 'fitness', angry: 'kitman', unhappy: 'kitman', clique: 'kitman', rift: 'kitman',
  contract: 'chair', contractBench: 'chair', sponsor: 'chair', offer: 'chair', debt: 'chair', youth: 'youth', press: 'press',
};
/** Palavras do recado do auxiliar (squadReport) que dizem de quem é o assunto. A primeira que casar vale. */
export const ALERT_OWNERS = [
  [/lesionad|departamento médico/i, 'doctor'],
  [/limite físico|rodar o elenco|cansad|exaust|ritmo de jogo/i, 'fitness'],
  [/revoltado|panelinha|não se bicam|cara fechada|contamine o grupo/i, 'kitman'],
  [/contrato|patrocin|máster|dívida|caixa/i, 'chair'],
  [/garoto|base\b/i, 'youth'],
  [/imprensa|coletiva|boato/i, 'press'],
];
