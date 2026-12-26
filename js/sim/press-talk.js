// A sala de coletiva: perguntas que nascem do jogo e da tabela, e respostas com preço. Mesmas regras de escrita de press-text.js.

/* Jeitos de responder. hint é o que o jogador lê antes de escolher: o ganho e o custo. O efeito de cada um fica em press-room.js. */
export const TONES = {
  blindar: { hint: 'Moral do elenco sobe; a pressão fica toda em você' },
  cobrar: { hint: 'Torcida e diretoria gostam; calado, vaidoso e pavio curto se fecham' },
  humilde: { hint: 'Baixa a pressão e a badalação; ambicioso não gosta' },
  confiante: { hint: 'Anima o grupo e dá manchete; sem vitória na próxima, a frase volta contra você' },
  provocar: { hint: 'A torcida adora; o adversário entra mais ligado e, se você perder, dói em dobro' },
  juiz: { hint: 'A torcida compra a briga; pode render processo no tribunal' },
  seco: { hint: 'Encerra o assunto; quem perguntou não esquece' },
  franco: { hint: 'Desarma a imprensa e alivia a pressão; a diretoria não gosta de ouvir' },
  piada: { hint: 'Badalação sobe e a sala ri; em fase ruim, a torcida não acha graça' },
  elogiar: { hint: '{p} cresce; vaidoso que não foi citado repara' },
  expor: { hint: 'A torcida aprova; {p} vai ler no jornal' },
  bancar: { hint: '{p} agradece; a cobrança passa para você' },
  reforco: { hint: 'A torcida se anima; sem contratação em 3 semanas, ela cobra' },
};

/* moment: 'pre' | 'post'. score: 0 = só completa a coletiva; acima disso, pode abrir uma. player: campo com o id de quem é o assunto.
   answers: [tom, rótulo curto, frases ditas]. A frase dita pode virar título. */
export const TOPICS = [
  // ---------- antes do jogo ----------
  {
    id: 'estreia', moment: 'pre', score: 3, when: (f) => f.round === 0 && f.division > 0,
    asks: ['Primeira rodada. O que o torcedor do {t} pode esperar da temporada?', 'Estreia contra o {x}. O time está pronto ou ainda está se montando?', 'A diretoria fala em {meta}. É isso mesmo ou dá para mais?'],
    answers: [
      ['humilde', 'Pé no chão', ['Vamos rodada a rodada, sem prometer o que não treinei', 'Quem fala muito na estreia se explica no fim', 'Meu time promete correr. O resto, a tabela conta']],
      ['confiante', 'Vamos brigar em cima', ['Não montei elenco para passear', 'Quem quiser a taça vai ter que passar por aqui', 'Podem anotar: esse time vai dar trabalho']],
      ['reforco', 'Ainda vem reforço', ['O grupo é bom, mas vai chegar gente', 'O telefone está ligado, e tem nome na lista', 'O elenco não está fechado, podem esperar novidade']],
    ],
  },
  {
    id: 'primeira', moment: 'pre', score: 9, when: (f) => f.round === 0 && f.division === 0 && f.fresh,
    asks: ['Todo mundo aqui lembra do seu pai com a bola no pé. Pesa abrir um clube no terreno dele?', 'Primeiro jogo do {t}. A pergunta do bairro é uma só: isso vai para a frente?'],
    answers: [
      ['humilde', 'É cedo para falar', ['Meu pai jogava. Eu só abri o portão', 'Primeiro a gente tira o mato, depois fala em taça']],
      ['confiante', 'Vai longe', ['Esse terreno ainda vai receber time grande', 'Ele deixou o campo. A história, a gente escreve']],
      ['piada', 'Levar na brincadeira', ['Pesa menos que o rolo de cortar grama', 'Se eu herdasse o chute dele, estava em campo']],
    ],
  },
  {
    id: 'classico', moment: 'pre', score: 3, when: (f) => f.nextDerby,
    asks: ['Vem aí o {x}. Clássico é um jogo como os outros?', 'O torcedor só fala do {x}. E o vestiário?', 'Do outro lado está o {x} de {tecnico}. O que o {t} tem a dizer?'],
    answers: [
      ['humilde', 'Respeito ao rival', ['Clássico não tem favorito, tem quem erra menos', 'O {x} merece respeito, e vai ter', 'Ninguém ganha clássico na entrevista']],
      ['confiante', 'Vamos ganhar', ['A gente se preparou para vencer, e vai vencer', 'O torcedor pode ir de camisa, porque vai voltar de camisa', 'Clássico foi feito para ganhar']],
      ['provocar', 'Cutucar o {x}', ['O {x} tem história. O {t} tem time', 'Espero que o {x} venha. Camisa sozinha não joga', 'Se eu fosse o {x}, pedia para adiar']],
    ],
  },
  {
    id: 'decisao', moment: 'pre', score: 3, when: (f) => !!f.nextDecisive,
    asks: [[(f) => f.nextDecisive === 'promotion', 'O acesso passa pelo {x}. Dá para dormir?'], [(f) => f.nextDecisive === 'title', 'É jogo de taça contra o {x}. Como segura a ansiedade?'], [(f) => f.nextDecisive === 'relegation', 'O {t} joga a permanência contra o {x}. O grupo aguenta?'], 'Este é o jogo mais importante da temporada?'],
    answers: [
      ['blindar', 'Peso é todo meu', ['O jogador tem que se preocupar com a bola. O resto é comigo', 'Se der errado, a culpa é de quem escalou, e fui eu', 'Peso de decisão quem carrega sou eu']],
      ['confiante', 'Estamos prontos', ['Esse grupo nasceu para jogo assim', 'Quem chegou até aqui não treme agora', 'Decisão se joga com fome, e fome não falta']],
      ['cobrar', 'Agora é com eles', ['Chegou a hora de cada um mostrar por que está aqui', 'Quem quiser se esconder, que peça para não jogar', 'Conversa acabou. Quero ver perna e coragem']],
    ],
  },
  {
    id: 'crisePre', moment: 'pre', score: 2.2, when: (f) => f.pressure >= 62 && f.winless >= 3,
    asks: ['São {jejum} jogos sem vencer. O cargo está em risco?', 'Já se fala em troca no comando. Isso acalma ou assusta?', 'O que muda contra o {x} depois de {jejum} jogos sem ganhar?'],
    answers: [
      ['franco', 'O trabalho está devendo', ['Está abaixo, e quem comanda sou eu', 'Não vou inventar desculpa: a gente deve futebol', 'O torcedor tem razão de reclamar']],
      ['blindar', 'A culpa é minha', ['Bate em mim. Os meninos, deixa que eu cuido', 'O elenco corre. Quem precisa acertar sou eu']],
      ['seco', 'Próxima pergunta', ['Essa eu já respondi com trabalho', 'Meu cargo não é assunto de coletiva', 'Próxima']],
    ],
  },
  {
    id: 'azarao', moment: 'pre', score: 0, when: (f) => f.nextGap <= -3,
    asks: ['O {x} é favorito. Empate já é bom negócio?', 'No papel, o {x} é bem mais forte. E no campo?'],
    answers: [
      ['humilde', 'Eles são favoritos', ['O favorito é o {x}, e isso não é ofensa', 'Vamos correr mais, porque jogar mais é difícil']],
      ['confiante', 'Jogamos para vencer', ['Papel não entra em campo', 'Vamos para ganhar, não para tirar foto com eles']],
      ['piada', 'Rir da pergunta', ['Se eles são tão bons, que joguem com dez', 'Vou pedir três pontos emprestados e devolver nunca']],
    ],
  },
  {
    id: 'favorito', moment: 'pre', score: 0, when: (f) => f.nextGap >= 3,
    asks: ['O {t} é favorito contra o {x}. Tropeço seria vexame?', 'Contra o {x}, o torcedor já conta os três pontos. E o treinador?'],
    answers: [
      ['humilde', 'Não tem jogo fácil', ['Quem menospreza o {x} volta para casa a pé', 'Jogo fácil é o que já acabou']],
      ['cobrar', 'Tem que ganhar', ['Favorito tem obrigação, e eu cobro a obrigação', 'Se não ganhar, vou querer saber de cada um']],
      ['provocar', 'São três pontos certos', ['Com todo respeito, o {x} vai correr atrás da bola', 'Se jogar o normal, sobra']],
    ],
  },
  {
    id: 'meta', moment: 'pre', score: 0, when: (f) => f.below >= 1 && f.share >= 0.15,
    asks: ['A meta é {meta}, e o time é {pos}. O que falta?', 'Falta jogador ou falta ajuste para sair do {pos} lugar?'],
    answers: [
      ['franco', 'Falta ajuste meu', ['Falta acerto, e acerto é comigo', 'A tabela está certa. A gente é que está errado']],
      ['reforco', 'Falta contratar', ['O elenco é curto, e a diretoria sabe', 'Já pedi reforço, e vem']],
      ['cobrar', 'Falta entrega', ['Tem jogador devendo, e ele sabe quem é', 'Quem quer {meta} precisa treinar como quem quer']],
    ],
  },
  {
    id: 'embalado', moment: 'pre', score: 0, when: (f) => f.wins >= 3,
    asks: ['São {vitorias} vitórias seguidas. Já dá para falar em sonho grande?', 'O time embalou. O risco agora é o salto alto?'],
    answers: [
      ['humilde', 'Nada foi ganho', ['Fase boa acaba no dia em que a gente acredita nela', 'Três pontos de cada vez, como sempre']],
      ['confiante', 'Pode sonhar', ['Sonhar é de graça, e a gente está pagando em campo', 'Esse time ainda não mostrou tudo']],
      ['piada', 'Não mexe em nada', ['Estou com a mesma camisa há {vitorias} jogos, imagina o cheiro', 'Nem o cadarço eu troco']],
    ],
  },
  // ---------- depois do jogo ----------
  {
    id: 'campeao', moment: 'post', score: 4, when: (f) => f.ended_ === 'title',
    asks: ['Campeão {da_liga}. O que passa pela cabeça agora?', 'A taça é do {t}. Para quem vai?'],
    answers: [
      ['blindar', 'É do elenco', ['Eles ganharam. Eu só distribuí o colete', 'Taça tem nome de jogador, não de treinador']],
      ['confiante', 'Quero mais', ['Hoje a gente comemora, amanhã a gente quer outra', 'Isso aqui é só o começo da prateleira']],
      ['piada', 'Pedir folga', ['Vou dormir três dias e acordar treinador ainda', 'Só não me peçam para dançar']],
    ],
  },
  {
    id: 'acesso', moment: 'post', score: 4, when: (f) => f.ended_ === 'up',
    asks: ['O {t} subiu. Está pronto para a divisão de cima?', 'Acesso garantido. O que muda a partir de agora?'],
    answers: [
      ['humilde', 'Vai ser duro', ['Subir foi difícil. Ficar vai ser mais', 'Lá em cima a gente entra de aluno']],
      ['confiante', 'Vamos brigar lá também', ['Não subi para passear', 'Quem chega com fome incomoda']],
      ['reforco', 'Vem reforço', ['Divisão nova pede elenco novo, e vai ter', 'Já tem lista em cima da mesa']],
    ],
  },
  {
    id: 'rebaixado', moment: 'post', score: 4, when: (f) => f.ended_ === 'down',
    asks: ['O {t} caiu. De quem é a culpa?', 'Rebaixado. O trabalho continua?'],
    answers: [
      ['franco', 'A culpa é minha', ['Quem comanda responde, e eu respondo', 'Errei mais do que acertei, e a tabela mostrou']],
      ['blindar', 'Proteger o grupo', ['Ninguém caiu sozinho, e ninguém vai ser apontado aqui', 'Eles vão andar de cabeça erguida']],
      ['cobrar', 'Faltou entrega', ['Teve gente que caiu bem antes do time', 'Quem não sentiu isso não serve para voltar']],
    ],
  },
  {
    id: 'juizContra', moment: 'post', score: 2.6, when: (f) => f.errAgainst > 0 && f.diff <= 0 && !f.juizNaFila,
    asks: ['{lance}: a arbitragem decidiu o jogo?', 'O lance é claro na imagem: {lanceMin}. O que o clube vai fazer?', '{juiz} errou contra o {t}. O resultado seria outro?'],
    answers: [
      ['juiz', 'Reclamar com força', ['Todo mundo viu, menos quem estava com o apito', 'Trabalho a semana inteira para isso acontecer em um segundo', 'Cansa ser prejudicado e ainda pedir desculpa']],
      ['franco', 'Erramos também', ['O juiz errou, e a gente errou mais', 'Se eu falar só do juiz, escondo o meu trabalho']],
      ['seco', 'Não comento arbitragem', ['De juiz eu não falo', 'Está na imagem. Não preciso narrar']],
    ],
  },
  {
    id: 'juizFavor', moment: 'post', score: 2, when: (f) => f.swing > 0 && f.diff >= 0 && !f.juizNaFila,
    asks: ['O {r} reclama do lance: {lanceForMin}. O {t} foi ajudado?', 'O erro de {juiz} ajudou o {t}. Incomoda?'],
    answers: [
      ['franco', 'Foi erro, sim', ['Foi erro. Se fosse contra, eu estava gritando', 'Não vou brigar com a imagem']],
      ['piada', 'Eu estava de costas', ['Na hora eu estava amarrando o sapato', 'Pergunta para o meu auxiliar, que também não viu']],
      ['provocar', 'O {r} que chore', ['Quando é a favor deles, ninguém convoca coletiva', 'O {r} reclama porque não sabe fazer outra coisa']],
    ],
  },
  {
    id: 'classicoGanho', moment: 'post', score: 3, when: (f) => f.derby && f.diff > 0,
    asks: ['Clássico vencido por {s}. Tem recado para o {r}?', 'O torcedor está em festa. O que esse clássico vale?'],
    answers: [
      ['humilde', 'São três pontos', ['Vale três, igual aos outros. Mas dorme melhor', 'O {r} foi digno. Hoje deu a gente']],
      ['provocar', 'Mandar o recado', ['O {r} pode voltar quando quiser. A gente repete', 'Avisa ao {r} que o placar foi educado']],
      ['blindar', 'Mérito do elenco', ['Quem ganha clássico é jogador, e os meus foram enormes', 'Eu gritei. Eles jogaram']],
    ],
  },
  {
    id: 'classicoPerdido', moment: 'post', score: 3, when: (f) => f.derby && f.diff < 0,
    asks: ['Perder para o {r} tem explicação?', 'O que dizer ao torcedor que vai cruzar com o vizinho amanhã?'],
    answers: [
      ['franco', 'Pedir desculpa', ['Ao torcedor, eu peço desculpa. Clássico não se perde assim', 'Eles foram melhores, e isso dói mais que o placar']],
      ['cobrar', 'Faltou raça', ['Clássico se joga com o coração, e faltou coração', 'Tem camisa que pesa. Hoje pesou para alguns']],
      ['seco', 'Sem comentários', ['Hoje não', 'O placar já falou']],
    ],
  },
  {
    id: 'goleado', moment: 'post', score: 2.4, when: (f) => f.diff <= -3,
    asks: ['{s}. O que aconteceu com o {t}?', 'Uma goleada dessas se explica com tática ou com vergonha?', 'O time desistiu do jogo contra o {r}?'],
    answers: [
      ['blindar', 'Assumir sozinho', ['A escalação foi minha, a goleada também', 'Podem escrever o meu nome na manchete']],
      ['cobrar', 'Cobrar o elenco', ['Isso não foi derrota, foi falta de respeito com a camisa', 'Vai ter conversa, e não vai ser baixa']],
      ['franco', 'Foi um desastre', ['Não teve nada de bom, e eu não vou fingir', 'Foi o nosso pior jogo. Que tenha sido o último assim']],
    ],
  },
  {
    id: 'goleou', moment: 'post', score: 1.5, when: (f) => f.diff >= 3,
    asks: ['{s} no {r}. É esse o verdadeiro {t}?', 'Depois de uma goleada dessas, como segura o oba-oba?'],
    answers: [
      ['humilde', 'Foi só um jogo', ['Goleada vale os mesmos três pontos', 'Na próxima rodada ninguém lembra, e está certo']],
      ['confiante', 'É daí para mais', ['Quem gostou de hoje vai gostar mais da próxima', 'Esse é o padrão que eu cobro no treino']],
      ['elogiar', 'Destacar {p}', ['{p} jogou um absurdo, e fez o time jogar', 'Se for para falar de um, eu falo de {p}'], 'starId'],
    ],
  },
  {
    id: 'crise', moment: 'post', score: 2.5, when: (f) => f.losses >= 3 || (f.winless >= 5 && f.diff < 0),
    asks: ['São {jejum} jogos sem vencer. Ainda há o que fazer?', 'O vestiário ainda ouve o treinador?', 'A torcida pede mudança. Ela tem razão?'],
    answers: [
      ['blindar', 'O grupo está comigo', ['O vestiário está fechado. Podem bater em mim', 'Ninguém aqui jogou a toalha']],
      ['franco', 'A torcida tem razão', ['Eu, na arquibancada, também vaiava', 'Tem razão, e a resposta é ganhar']],
      ['confiante', 'Vamos sair dessa já', ['Na próxima a gente ganha. Pode gravar', 'Essa fase acaba na próxima rodada']],
    ],
  },
  {
    id: 'entregou', moment: 'post', score: 1.4, when: (f) => f.blown || (f.lost && f.late),
    asks: ['O time tinha a vantagem e deixou escapar. Cansaço ou medo?', 'Por que o {t} parou de jogar depois do gol?'],
    answers: [
      ['franco', 'Mexi mal', ['Eu demorei a mexer. Essa é minha', 'Faltou eu fechar a porta na hora certa']],
      ['cobrar', 'Faltou concentração', ['Jogo só acaba no apito, e tem gente que não aprendeu', 'Não se administra jogo dormindo']],
      ['blindar', 'O futebol é assim', ['Eles deram tudo. O futebol às vezes cobra juros', 'Não vou apontar o dedo para quem correu até o fim']],
    ],
  },
  {
    id: 'confusao', moment: 'post', score: 2.6, when: (f) => f.brawl,
    asks: ['O jogo parou por confusão na torcida do {t}. O que dizer a eles?', 'O clube pode ser punido pela confusão. A torcida passou do ponto?'],
    answers: [
      ['cobrar', 'Condenar a confusão', ['Quem vem para brigar não é torcedor', 'A gente trabalha a semana inteira para meia dúzia estragar']],
      ['humilde', 'Pedir calma', ['Peço calma. O time precisa deles cantando', 'Emoção faz parte. Confusão, não']],
      ['seco', 'Isso é com a polícia', ['Meu assunto é futebol', 'Pergunte a quem cuida disso']],
    ],
  },
  {
    id: 'pancadaria', moment: 'post', score: 4.2, when: (f) => f.storm,
    asks: ['Foram {stormN} expulsos depois do apito. O que aconteceu com {t} e {r}?', 'O jogo tinha acabado, e os bancos invadiram o campo. Faltou comando?', [(f) => f.stormMine > 0, 'O {t} vai ter desfalque por causa da confusão. Valeu a pena?']],
    answers: [
      ['blindar', 'Assumir a bronca', ['Quem responde por eles sou eu. A bronca é minha', 'Meus jogadores erraram juntos, e eu respondo por todos']],
      ['franco', 'Pedir desculpa', ['Foi feio, e criança estava vendo. Peço desculpa', 'Futebol se ganha na bola. Hoje a gente esqueceu']],
      ['provocar', 'O {r} começou', ['O {r} não sabe perder nem ganhar', 'Quem procura, acha. O {r} procurou']],
    ],
  },
  {
    id: 'brigaCampo', moment: 'post', score: 2.6, player: 'brigaoId', when: (f) => f.fight && !f.storm && !!f.brigaoId,
    asks: ['{brigao} e {brigaoR} se estranharam, e o {t} ficou com um a menos. Tem perdão?', 'A expulsão de {brigao} foi raça ou falta de juízo?'],
    answers: [
      ['bancar', 'Defender {p}', ['{p} não leva desaforo para casa, e eu gosto disso', 'Ele defendeu a camisa. Do jeito errado, mas defendeu']],
      ['expor', 'Puxar a orelha de {p}', ['Quem quer brigar que lute. Aqui se joga bola', '{p} sabe o que fez, e vai ouvir de mim']],
      ['piada', 'Levar no bom humor', ['Vou contratar um porteiro para o meio-campo', 'Pedi mais pegada no treino, e ele entendeu errado']],
    ],
  },
  {
    id: 'lider', moment: 'post', score: 1.2, when: (f) => f.lead && f.climbed && f.share >= 0.15,
    asks: ['O {t} é líder. Vira o time a ser batido?', 'Primeiro lugar. Assusta olhar para baixo?'],
    answers: [
      ['humilde', 'Liderança passa', ['Líder é quem termina em primeiro', 'Tabela eu olho na última rodada']],
      ['confiante', 'É o nosso lugar', ['Lutamos para chegar e não vamos sair', 'Podem vir buscar']],
      ['blindar', 'Mérito do grupo', ['Isso é suor de quem treina calado', 'O elenco fez por merecer']],
    ],
  },
  {
    id: 'vilao', moment: 'post', score: 0, player: 'flopId', when: (f) => f.flopGrade <= 4.5 && f.diff <= 0,
    asks: ['{flop} levou nota {flopG} e foi o pior em campo. Continua no time?', 'O torcedor pegou no pé de {flop}. Com razão?'],
    answers: [
      ['bancar', 'Bancar {p}', ['{p} joga a próxima, se depender de mim', 'Quem nunca teve um dia ruim que atire a primeira chuteira']],
      ['expor', 'Concordar com a nota', ['Foi mal, e ele sabe', 'Nota se responde em campo. {p} está devendo']],
      ['seco', 'Não falo de um só', ['Não analiso jogador em coletiva', 'Isso eu falo com ele, não com você']],
    ],
  },
  {
    id: 'craque', moment: 'post', score: 0, player: 'starId', when: (f) => f.starGrade >= 7.5,
    asks: ['{star} foi o melhor em campo. É o craque do time?', 'Nota {starG} para {star}. Até onde vai esse jogador?'],
    answers: [
      ['elogiar', 'Rasgar elogio', ['{p} faz diferença, e não é de hoje', 'Com {p} em campo, eu durmo melhor']],
      ['blindar', 'Dividir o mérito', ['Craque é o conjunto', 'Um brilhou porque dez correram por ele']],
      ['piada', 'Segurar o preço', ['Não elogia muito que o empresário escuta', 'Fala baixo, que o contrato tem ouvido']],
    ],
  },
  {
    id: 'expulsao', moment: 'post', score: 0, player: 'expulsoId', when: (f) => !!f.expulsoId && !f.fight,
    asks: ['A expulsão de {expulso} mudou o jogo. Vai ter punição interna?', '{expulso} deixou o time com um a menos. Faltou cabeça?'],
    answers: [
      ['bancar', 'Defender {p}', ['{p} errou por querer demais', 'Prefiro segurar um bravo a empurrar um desligado']],
      ['expor', 'Cobrar {p}', ['Deixou os companheiros na mão, e vai ouvir', 'Cabeça quente eu esfrio no banco']],
      ['seco', 'Assunto interno', ['Resolve-se lá dentro', 'Vocês não vão saber por mim']],
    ],
  },
  {
    id: 'garoto', moment: 'post', score: 0, player: 'kidId', when: (f) => !!f.kidId,
    asks: ['{kid} estreou entre os profissionais. Está pronto?', 'A base mandou {kid}. Vem mais gente?'],
    answers: [
      ['elogiar', 'Encher a bola de {p}', ['{p} vai longe, e eu falo pouco disso', 'Menino que não treme é raro']],
      ['humilde', 'Pedir calma', ['Deixem o garoto errar em paz', 'Uma partida não faz carreira']],
      ['cobrar', 'Tem que ralar', ['Estreia não é diploma', 'Agora começa a parte difícil']],
    ],
  },
  {
    id: 'comum', moment: 'post', score: 0, when: () => true,
    asks: [[(f) => f.diff > 0, 'O que mais agradou na vitória sobre o {r}?'], [(f) => f.diff === 0, 'O empate com o {r} foi justo?'], [(f) => f.diff < 0, 'O que o {r} teve que o {t} não teve?'], [(f) => f.next, 'Agora o {t} {prox}. O que muda?']],
    answers: [
      ['blindar', 'Valorizar o grupo', ['O grupo trabalhou para isso, e eu assino embaixo', 'Meu elenco não se entrega, e isso ninguém tira']],
      ['cobrar', 'Dá para render mais', ['Pode mais, e eu vou cobrar mais', 'Não estou satisfeito, e eles sabem']],
      ['piada', 'Quebrar o gelo', ['Vou ver o jogo de novo para saber', 'Se eu contar, o próximo adversário anota']],
    ],
  },
  {
    id: 'comumPre', moment: 'pre', score: 0, when: (f) => f.next,
    asks: ['Como o {t} chega para enfrentar o {x}?', 'O time que {prox} já está definido?', 'O que mais preocupa no {x}?'],
    answers: [
      ['humilde', 'Elogiar o {x}', ['O {x} é bem treinado, e isso basta para eu perder o sono', 'Se a gente relaxar, eles passam por cima']],
      ['confiante', 'Falar do {t}', ['Preocupado tem que estar quem vai jogar com a gente', 'Chegamos bem, e vamos ganhar']],
      ['seco', 'Esconder o jogo', ['O time eu digo na hora do jogo', 'Isso eu conto depois do apito']],
    ],
  },
];

// O que se ouve na sala depois da resposta. O efeito vem em effects; aqui é só o clima.
export const REACTIONS = {
  blindar: ['Você puxou a cobrança para o seu lado. No vestiário, a frase caiu bem.', 'O elenco soube e gostou de ter quem apanhe por ele.'],
  cobrar: ['A sala parou de digitar e olhou para você. O recado vai chegar ao vestiário antes do ônibus.', 'O torcedor aplaudiu. No vestiário, teve gente que não.'],
  humilde: ['A resposta não dá manchete, e era essa a ideia.', 'Os repórteres fecharam o caderno. A temperatura baixou.'],
  confiante: ['Todo mundo anotou. Agora é cumprir.', 'A frase saiu da sala antes de você.'],
  provocar: ['Alguém no fundo assobiou. Do lado de lá, já recortaram a frase.', 'O torcedor vibrou, e o adversário imprimiu.'],
  juiz: ['Você falou o que a arquibancada queria ouvir. A federação também ouviu.', 'Choveu microfone. O tribunal costuma assistir a essas coisas.'],
  seco: ['Silêncio na sala. {persona} riscou alguma coisa no bloco.', 'Resposta curta, cara fechada. {persona} não gostou.'],
  franco: ['Ninguém esperava sinceridade, e a próxima pergunta veio mais mansa.', 'A sala respeitou. Na diretoria, alguém tossiu.'],
  piada: ['A sala riu. Até {persona} riu.', 'A piada já virou corte de vídeo.'],
  elogiar: ['{p} vai receber esse recorte umas vinte vezes no telefone.', 'O elogio foi para {p}, e o vestiário inteiro ouviu.'],
  expor: ['O nome de {p} foi parar no título. Vai ler.', 'A torcida concordou com você. {p}, nem tanto.'],
  bancar: ['Você pôs a mão no fogo por {p}.', '{p} ganhou um voto de confiança em público, e você, uma cobrança a mais.'],
  reforco: ['Prometido em público, e com gravação.', 'A torcida já faz lista de nomes. O prazo começou.'],
};
export const WORN = ['A sala já conhece essa resposta. Pouca gente anotou.', 'Você repetiu o discurso, e a imprensa percebeu.', 'Mesma frase, mesmo tom: desta vez não colou.'];
export const SKIPPED = {
  leave: ['Você saiu pela porta dos fundos. O elenco entendeu; a imprensa ficou falando sozinha.', 'Cadeira vazia, garrafinha fechada. Quem ganha a vida perguntando não esquece.'],
  title: ['Treinador do {t} não aparece na coletiva', 'Cadeira vazia: {t} deixa a imprensa esperando', '{t} foge das perguntas', 'Perguntas sem dono: ninguém fala pelo {t}', 'Microfone aberto, cadeira vazia no {t}', 'Coletiva do {t} tem pergunta e não tem resposta', '{t} deixa os repórteres falando sozinhos', 'Sala cheia, cadeira vazia no {t}', 'Quem explica o {t}? Hoje, ninguém', 'Entrevista cancelada: {t} prefere o silêncio', 'Treinador do {t} sai sem falar', 'O {t} não quis conversa', 'Coletiva sem treinador: {t} não se explica', 'Imprensa espera, {t} não vem', 'Garrafinha fechada, microfone mudo: a coletiva do {t}'],
  text: ['A sala estava cheia, e a cadeira do treinador, vazia. O {t} não explicou a ausência.', 'Havia o que perguntar ao {t}. Faltou quem respondesse.'],
};
