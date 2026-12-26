// Texto da semana: opinião, bastidor, boato e o que sai das suas decisões. Mesmas regras de escrita de press-text.js.
// Assunto = { id, when(f), mood, player?: campo com o id do jogador, titles, texts }. titles: any e o tom do veículo. O assunto só entra se o fato existe.

// ---------- opinião ----------
export const OPINIONS = [
  {
    id: 'pressao', when: (f) => f.pressure >= 52 && f.pressure < 70 && f.winless >= 2, mood: -1,
    titles: { any: ['A conta chegou para o treinador do {t}', 'O {t} precisa de resposta, e rápido', 'Paciência também é escalada'], serio: ['O que ainda sustenta o trabalho no {t}'], corneta: ['Até quando?', 'Eu avisei em voz alta, com microfone e tudo', 'O professor precisa de professor'], popular: ['Está balançando: o clima no {t}'], chapa: ['Trocar tudo agora seria pior'] },
    texts: ['São {jejum} jogos sem vencer. Nenhum trabalho sobrevive só de discurso, e o do {t} já gastou o dele.', 'Ninguém desaprende em um mês. Mas o {t} joga como quem esqueceu a lição de casa, e a tabela, com o {pos} lugar, não alivia.', 'O treinador do {t} ainda tem o grupo. A pergunta é se o grupo ainda tem futebol. São {jejum} jogos esperando a resposta.', 'A diretoria pediu para {meta}. Hoje o time é {pos}. Quem fez a conta já entendeu a cobrança.'],
  },
  {
    id: 'prestigiado', when: (f) => f.pressure >= 70, mood: -2,
    titles: { any: ['Treinador do {t} está prestigiado, e isso é má notícia', 'Prestigiado: a palavra que ninguém quer ouvir', 'O {t} jura que está tudo bem'], serio: ['O apoio público que soa como aviso no {t}'], corneta: ['Prestigiado! Já podem encomendar o bolo da despedida', 'Ele cai? Ele cai? O bolão está aberto'], popular: ['Cadeira quente no {t}: dá para fritar ovo'], chapa: ['Diretoria do {t} garante: o trabalho continua'] },
    texts: ['Quando a diretoria precisa dizer que confia, é porque alguém perguntou. No {t}, perguntaram muito nesta semana.', 'O treinador do {t} está prestigiado. No dicionário do futebol, é o que se diz de quem depende da próxima rodada.', 'Garantiram o treinador no cargo. Garantia, no futebol, vence no apito final do próximo jogo: o {t} {prox}.'],
  },
  {
    id: 'alta', when: (f) => f.wins >= 3 || (f.hype >= 62 && f.unbeaten >= 3), mood: 2,
    titles: { any: ['O {t} virou assunto, e com razão', 'Tem time bom no {t}', 'É cedo para sonhar? O {t} não acha'], serio: ['O que o {t} faz melhor que os outros'], corneta: ['Vou elogiar o {t}. Segura o microfone que ele pesa', 'Procurei defeito e achei pouco'], popular: ['Quem segura o {t}?', 'O {t} está que está'], chapa: ['O {t} joga o fino e merece aplauso'] },
    texts: ['São {invicto} jogos sem perder. Sorte ajuda uma vez; o resto é treino e escolha certa.', 'O {t} não encanta todo dia, mas vence quase todo dia. No fim do campeonato, ninguém pergunta se foi bonito.', 'Tem gente chamando de fase. Fase passa. O que o {t} mostra é um jeito de jogar, e isso fica.', 'O elogio é merecido, e o perigo é acreditar demais nele. O {t} {prox}, e o rival também lê jornal.'],
  },
  {
    id: 'meta', when: (f) => f.share >= 0.3 && f.below <= -2, mood: 1,
    titles: { any: ['O {t} entrega mais do que prometeu', 'Acima da meta, o {t} pode mirar mais alto'], serio: ['O planejamento do {t} está adiantado', 'O {t} chegou antes do prazo'], corneta: ['Pediram pouco e veio muito. Desconfio', 'O {t} passou da meta. Agora vão se acostumar mal'], popular: ['Quem diria, hein, {t}?', 'O {t} está pagando adiantado'], chapa: ['Diretoria e campo falam a mesma língua no {t}'] },
    texts: ['A diretoria pediu para {meta}. O time é {pos}. Alguém errou a conta, e foi para o lado bom.', 'A meta era {meta}. Com o {pos} lugar, já cabe outra conversa na sala da presidência.'],
  },
  {
    id: 'abaixo', when: (f) => f.share >= 0.3 && f.below >= 2, mood: -1,
    titles: { any: ['O {t} está longe do que combinou', 'A meta ficou para trás no {t}', 'O {t} corre atrás do próprio plano'], serio: ['Entre o plano e a tabela, o {t} perdeu o caminho', 'A meta do {t} pede outro ritmo'], corneta: ['A meta do {t} está em outra tabela', 'Prometeram o que não têm'], popular: ['Combinado não sai caro. O {t} está devendo', 'Cadê o combinado, {t}?'], chapa: ['Ainda dá tempo, e o {t} sabe disso'] },
    texts: ['O combinado era {meta}. O time aparece em {pos}, e o campeonato não vai esperar.', 'Meta não é enfeite de parede. O {t} é {pos} e tem {faltam} para explicar a diferença.', 'Faz tempo que o {t} joga olhando para a tabela com um olho só. Está em {pos}, e a meta era {meta}.'],
  },
  {
    id: 'lider', when: (f) => f.lead && f.share >= 0.2, mood: 1,
    titles: { any: ['Líder dorme pouco', 'O {t} no topo: e agora?', 'Todo mundo quer ganhar do {t}'], serio: ['A liderança do {t} é merecida'], corneta: ['Líder em rodada qualquer não ganha taça', 'Vertigem: o {t} nunca esteve tão alto e olha para baixo'], popular: ['Olha o {t} lá em cima!'], chapa: ['O {t} manda {na_liga}'] },
    texts: ['Com {pts}, o {t} é o time a ser batido. A partir de agora, todo adversário joga a final dele.', 'Chegar em primeiro é difícil. Ficar é outro esporte. O {t} {prox} e vai descobrir.', 'O {t} lidera com {pts}. A tabela é um retrato, e retrato bom também amarela.'],
  },
  {
    id: 'queda', when: (f) => f.down && f.share >= 0.3, mood: -2,
    titles: { any: ['O {t} e a palavra que ninguém quer dizer', 'Rebaixamento não avisa duas vezes', 'O relógio do {t} está correndo', 'O {t} olha para baixo e vê o chão perto'], serio: ['As contas do {t} para não cair', 'O que o {t} ainda pode salvar'], corneta: ['Cair é uma escolha, e o {t} está escolhendo', 'Já escolheram a cor do bote?', 'Avisem o {t} que o campeonato tem porta de saída'], popular: ['SOS {t}: tem que sair daí', 'Reage, {t}, que a coisa apertou', 'Socorro, {t}: a queda está perto'], chapa: ['A torcida pode salvar o {t}', 'O {t} não se entregou'] },
    texts: ['O {t} é {pos}. {Faltam}, e a matemática ainda é amiga. Por enquanto.', 'Quem está na zona da queda precisa de ponto, não de discurso. O {t} {prox}, e não há jogo pequeno para quem está embaixo.', 'Time grande cai, time pequeno cai. Só não cai quem ganha jogo. O {t} tem {pts}.'],
  },
  {
    id: 'defesaRuim', when: (f) => f.played >= 5 && f.gc / f.played >= 1.7, mood: -1,
    titles: { any: ['A defesa do {t} é uma porta de vaivém', 'O {t} leva gol demais'], serio: ['Os {gc} gols sofridos contam a história do {t}', 'Por que o {t} sofre tanto atrás'], corneta: ['A zaga do {t} aceita visita sem hora marcada', 'Goleiro do {t} merece adicional de risco'], popular: ['Fecha essa porta, {t}!', 'A zaga do {t} precisa de cadeado'], chapa: ['Ajuste na defesa é o próximo passo do {t}'] },
    texts: ['Foram {gc} gols sofridos em {played} jogos. Não há ataque que pague essa conta toda semana.', 'O {t} começa todo jogo perdendo de meio a zero. São {gc} gols levados até aqui, e o adversário já conhece o caminho.', 'Defesa se arruma com treino, conversa e, às vezes, com contratação. O {t}, com {gc} gols contra, precisa das três.'],
  },
  {
    id: 'defesaBoa', when: (f) => f.played >= 5 && f.gc / f.played <= 0.8, mood: 1,
    titles: { any: ['O segredo do {t} mora lá atrás', 'Quem passa pela defesa do {t}?'], serio: ['A solidez que sustenta o {t}'], corneta: ['A zaga do {t} é tão boa que dá sono'], popular: ['Aqui não passa: a muralha do {t}'], chapa: ['Defesa do {t} é exemplo {na_liga}'] },
    texts: ['Só {gc} gols sofridos em {played} jogos. Campeonato se ganha com gol, mas se sustenta com defesa assim.', 'Enquanto se fala do ataque dos outros, o {t} levou {gc} gols em {played} partidas. Isso é treino, não é acaso.'],
  },
  {
    id: 'ataqueRuim', when: (f) => f.played >= 5 && f.gp / f.played <= 0.85, mood: -1,
    titles: { any: ['O gol virou artigo de luxo no {t}', 'Falta quem empurre a bola no {t}'], serio: ['O {t} não cria, e a tabela mostra', 'O problema do {t} mora perto do gol dos outros'], corneta: ['O ataque do {t} está de greve e esqueceu de avisar', 'Aceita-se doação de atacante'], popular: ['Cadê o gol, {t}?', 'Chuta, {t}, que o gol não vem sozinho'], chapa: ['O gol vai sair, e o {t} trabalha para isso'] },
    texts: ['São {gp} gols em {played} jogos. Com essa média, um erro atrás já é derrota.', 'O {t} chega, arruma a bola e desiste. Foram {gp} gols em {played} rodadas. Atacante vive de repetição, e o time não repete.', 'O problema do {t} não é azar. Azar não dura {played} jogos.'],
  },
  {
    id: 'ataqueBom', when: (f) => f.played >= 5 && f.gp / f.played >= 2, mood: 1,
    titles: { any: ['O ataque do {t} não respeita ninguém', 'Ver o {t} jogar vale o ingresso'], serio: ['Por que o {t} faz tanto gol'], corneta: ['O ataque do {t} faz tanto gol que a defesa relaxa'], popular: ['Máquina de gols: o {t} já fez {gp}'], chapa: ['O futebol bonito mora no {t}'] },
    texts: ['Já são {gp} gols em {played} jogos. O {t} pode até sofrer, mas ninguém dorme.', 'Média de quem joga para a arquibancada: {gp} gols em {played} rodadas. Que não mude por medo.'],
  },
  {
    id: 'empates', when: (f) => f.played >= 6 && f.draws / f.played >= 0.42, mood: -1,
    titles: { any: ['O {t} se especializou em empatar', 'De ponto em ponto, o {t} fica no lugar'], serio: ['O custo dos {draws} empates do {t}'], corneta: ['O {t} tem alergia a vencedor', 'Empata até par ou ímpar'], popular: ['Desempata, {t}!'], chapa: ['O {t} é duro de bater'] },
    texts: ['São {draws} empates em {played} jogos. Não perder é virtude; não ganhar, com essa frequência, é problema.', 'Cada empate parece pouco dano. Somados, os {draws} do {t} explicam o {pos} lugar.'],
  },
  {
    id: 'artilheiro', when: (f) => f.golsArt >= 5 && f.golsArt / Math.max(1, f.gp) < 0.45, mood: 1, player: 'artilheiroId',
    titles: { any: ['{artilheiro}, o faro que o {t} achou', 'Bola em {artilheiro} é meio caminho'], serio: ['Os {golsArt} gols de {artilheiro} e o que há por trás deles', 'O que muda quando a bola chega a {artilheiro}'], corneta: ['{artilheiro} faz gol até quando eu não quero', 'Tentei criticar {artilheiro} e fiquei sem assunto'], popular: ['{artilheiro} está impossível', 'Bola na rede é com {artilheiro}'], chapa: ['{artilheiro} é a cara do {t}'] },
    texts: ['{artilheiro} já fez {golsArt} na temporada. Tem quem corra mais, tem quem drible mais. Ele escolheu fazer gol.', 'Centroavante, meia ou zagueiro, não importa: quem faz {golsArt} gols decide campeonato. {artilheiro} está decidindo o do {t}.'],
  },
  {
    id: 'dependencia', when: (f) => f.golsArt >= 5 && f.golsArt / Math.max(1, f.gp) >= 0.45, mood: -1, player: 'artilheiroId',
    titles: { any: ['E se {artilheiro} ficar de fora?', 'O {t} joga em volta de um homem só'], serio: ['A dependência que preocupa no {t}'], corneta: ['{artilheiro} e mais dez que assistem'], popular: ['Todo mundo na mão de {artilheiro}'], chapa: ['{artilheiro} resolve, e o grupo ajuda'] },
    texts: ['Dos {gp} gols do {t}, {golsArt} são de {artilheiro}. Bonito para ele, perigoso para o time.', 'Basta marcar {artilheiro} para parar o {t}? Com {golsArt} dos {gp} gols no pé dele, os rivais já pensaram nisso.'],
  },
  {
    id: 'base', when: (f) => !!f.promessa, mood: 1, player: 'promessaId',
    titles: { any: ['Paciência com {promessa}', '{promessa} e o futuro do {t}'], serio: ['{promessa} é o melhor investimento do {t}'], corneta: ['Não estraguem {promessa}, por favor'], popular: ['Fica de olho em {promessa}'], chapa: ['A base do {t} tem nome: {promessa}'] },
    texts: ['{promessa} tem {promessaIdade} anos e ainda vai errar muito. É assim que se faz jogador: deixando errar em campo.', 'A pergunta sobre {promessa} é sempre a mesma: quando vai jogar mais? A resposta costuma ser medo.', 'Vender {promessa} cedo paga uma conta. Segurar {promessa} paga várias. O {t} precisa escolher com calma.'],
  },
  {
    id: 'cansaco', when: (f) => f.energia < 74 && f.played >= 3, mood: -1,
    titles: { any: ['O {t} está com a língua de fora', 'Perna também se escala'], serio: ['O desgaste físico já aparece no {t}', 'A conta física do {t} chegou'], corneta: ['O {t} corre de lembrança', 'Tem jogador do {t} pedindo substituição no aquecimento'], popular: ['Haja fôlego: o {t} pede água', 'O {t} está pedindo cadeira'], chapa: ['Entrega total cobra seu preço no {t}'] },
    texts: ['O time titular do {t} chega à rodada longe dos cem por cento. Rodar o elenco não é luxo, é conta de padaria.', 'Os mesmos onze, toda semana, até a perna pedir demissão. O {t} {prox}, e banco existe para isso.'],
  },
  {
    id: 'veterano', when: (f) => f.idade >= 29 && f.played >= 3, mood: 0,
    titles: { any: ['Experiência ou idade? O dilema do {t}', 'O elenco do {t} já viu muita coisa'], corneta: ['O {t} joga de chuteira e chinelo'], serio: ['O {t} precisa pensar na próxima geração'], popular: ['Time de cascudo: o {t} aposta na rodagem'], chapa: ['A rodagem do {t} faz diferença'] },
    texts: ['A média de idade dos titulares passa dos {idadeN} anos. Ajuda na hora do aperto; atrapalha na hora da corrida.', 'Cabelo branco ganha jogo, mas não ganha tempo. O {t} tem um time para hoje e uma pergunta para amanhã.'],
  },
  {
    id: 'classico', when: (f) => f.nextDerby, mood: 0, hot: true,
    titles: { any: ['Semana de clássico não tem dia útil', '{t} e {x}: jogo que não cabe na tabela', 'Clássico se joga antes de começar'], serio: ['O que está em jogo entre {t} e {x}'], corneta: ['Se perder para o {x}, eu troco de número', 'Clássico: a única semana em que todo mundo entende de tática'], popular: ['É semana de clássico, minha gente'], chapa: ['O {t} chega forte para o clássico'] },
    texts: ['Esqueça o {pos} lugar e a campanha. O {t} {prox}, e clássico tem tabela própria.', 'Quem joga melhor nem sempre ganha clássico. Quem se assusta sempre perde. O {t} {prox}.', 'O técnico do {x} é {tecnico}, e ele também não dorme nesta semana.'],
  },
  {
    id: 'decisao', when: (f) => !!f.nextDecisive && !f.nextDerby, mood: 0, hot: true,
    titles: { any: ['O jogo do ano, até o próximo', 'Chegou a hora da verdade para o {t}'], serio: ['Uma partida que vale a temporada do {t}'], corneta: ['Agora quero ver'], popular: ['É decisão! O {t} joga tudo'], chapa: ['O {t} está pronto para decidir'] },
    texts: [[(f) => f.nextDecisive === 'promotion', 'Vale o acesso. O {t} {prox} com {faltam} pela frente, e cada bola pesa dobrado.'], [(f) => f.nextDecisive === 'title', 'Vale taça. O {t} {prox}, e quem tremer entrega.'], [(f) => f.nextDecisive === 'relegation', 'Vale ficar na divisão. O {t} {prox}, e não há amanhã para empurrar o problema.'], 'O {t} {prox}. São noventa minutos para confirmar ou desmentir a temporada inteira.'],
  },
  {
    id: 'ingressoCaro', when: (f) => f.precoRel >= 1.25, mood: -1,
    titles: { any: ['Futebol não é artigo de luxo', 'O preço do ingresso do {t} joga contra'], corneta: ['{ingresso} para ver isso?', 'Ingresso caro, futebol a combinar'], serio: ['O preço que afasta o torcedor do {t}'], popular: ['{ingresso}? O povo reclama do ingresso'], chapa: ['O torcedor entende o preço, mas pede atenção'] },
    texts: ['O {t} cobra {ingresso} no portão. Tem família que faz a conta e liga o rádio.', 'Encher estádio dá mais do que renda: dá medo no adversário. A {ingresso}, o {t} abre mão disso.'],
  },
  {
    id: 'ingressoBarato', when: (f) => f.precoRel <= 0.75, mood: 1,
    titles: { any: ['O {t} abriu o portão, e fez bem', 'Ingresso barato também é reforço'], corneta: ['Pelo preço, nem dá para reclamar. Mas eu tento'], serio: ['O acerto do {t} na bilheteria'], popular: ['Cabe no bolso: {ingresso} para ver o {t}'], chapa: ['{t} pensa no torcedor e cobra {ingresso}'] },
    texts: ['A {ingresso}, o pai leva o filho e o filho vira torcedor. O {t} planta para colher.', 'Tem clube que vende ingresso. O {t}, a {ingresso}, está comprando torcida.'],
  },
  {
    id: 'divida', when: (f) => f.money < 0, mood: -1,
    titles: { any: ['O {t} joga no vermelho', 'As contas do {t} não fecham'], serio: ['A dívida que ronda o {t}'], corneta: ['O cofre do {t} faz eco', 'O {t} deve, não nega'], popular: ['Caixa zerado: aperto no {t}'], chapa: ['{t} aperta o cinto e pede compreensão'] },
    texts: ['O caixa do {t} está negativo em {caixa}. Time se monta com dinheiro ou com ideia. Sem um dos dois, não se monta.', 'Dívida de {caixa} não entra em campo, mas tira gente de lá. O {t} vai ter que vender alguém.'],
  },
  {
    id: 'cofre', when: (f) => f.cofre && f.below >= 1 && f.share >= 0.2, mood: -1,
    titles: { any: ['O {t} tem dinheiro e não tem pressa', 'Dinheiro parado não faz gol', 'O {t} guarda dinheiro e fica longe da meta'], corneta: ['Vão emoldurar o extrato?', 'O melhor jogador do {t} é o saldo', 'O cofre do {t} está em grande fase'], serio: ['A cautela do {t} no mercado tem custo'], popular: ['Abre a carteira, {t}!', 'Dinheiro tem, {t}. Falta gastar'], chapa: ['{t} faz gestão responsável e guarda recursos'] },
    texts: ['São {caixa} no caixa e um time em {pos}. A torcida lê as duas coisas e faz a pergunta certa.', 'Guardar é virtude até virar mania. O {t} tem {caixa} e buracos no elenco.'],
  },
  {
    id: 'silencio', when: (f) => f.silence > 0, mood: -1,
    titles: { any: ['O silêncio do {t} fala alto', 'Ninguém fala no {t}'], serio: ['Lei do silêncio não ganha jogo'], corneta: ['O {t} fechou a boca. Falta fechar a defesa', 'Sem entrevista? Melhor: ninguém promete nada'], popular: ['Boca fechada: o {t} não dá um pio'], chapa: ['{t} se fecha para trabalhar em paz'] },
    texts: ['O {t} decidiu não falar. É um direito. O torcedor também tem o dele, que é o de imaginar o pior.', 'Quando o clube não explica, alguém explica por ele. E quase nunca com carinho.'],
  },
  {
    id: 'mundo', when: (f) => !!f.mundo, mood: 0,
    titles: { any: ['{mundo}: o que muda para o {t}', 'O {t} também sente a mudança'], corneta: ['{mundo}. E o {t} com isso?'], serio: ['{mundo} e os efeitos no clube'], popular: ['Mudou tudo? {mundo}'], chapa: ['{t} está preparado para a mudança'] },
    texts: ['{mundoTexto} No {t}, é hora de refazer as contas.', '{mundoTexto} Quem se adaptar primeiro leva vantagem, e o {t} não pode chegar atrasado.'],
  },
  {
    id: 'reta', when: (f) => !f.over && f.left <= 4 && f.left >= 1 && !f.nextDecisive, mood: 0,
    titles: { any: ['Reta final: o que resta ao {t}', 'O {t} já pensa no ano que vem?'], corneta: ['O {t} entrou de férias e esqueceu de avisar a tabela'], serio: ['O {t} e o fim de campeonato sem drama'], popular: ['Acabando! {Faltam}'], chapa: ['{t} quer fechar a temporada de cabeça erguida'] },
    texts: ['{Faltam}. Para o {t}, em {pos}, é hora de testar garoto, premiar quem correu e decidir quem fica.', 'Campeonato sem susto na reta final é privilégio. O {t} é {pos} e pode arriscar sem medo.'],
  },
  {
    id: 'comeco', when: (f) => f.round >= 1 && f.round <= 3 && !f.over, mood: 0,
    titles: { any: ['Primeiras impressões do {t}', 'Cedo para julgar, tarde para esconder'], corneta: ['Na {rodada} eu já tenho opinião definitiva'], serio: ['O que as primeiras rodadas dizem do {t}'], popular: ['Já deu para sentir o cheiro do {t}'], chapa: ['O {t} começa com o pé no chão'] },
    texts: ['Com {rodadasJogadas}, qualquer certeza é chute. Mas o {t} já mostrou de que lado prefere errar.', 'O campeonato mal começou, e o {t} é {pos}. Guarde este texto e me cobre no fim.'],
  },
  {
    id: 'azarao', when: (f) => f.next && f.nextGap <= -3.5 && !f.nextDerby, mood: 0,
    titles: { any: ['O {t} contra um gigante', 'Ninguém espera nada do {t}. Ótimo'], corneta: ['O {t} {prox}. Leva a calculadora'], serio: ['Como o {t} pode parar o {x}'], popular: ['Pedreira à vista: vem aí o {x}'], chapa: ['O {t} não teme o {x}'] },
    texts: ['O {x} é mais time. Está dito. Agora falta combinar com os onze do {t}.', 'Jogo assim se ganha com paciência e uma bola parada. Ou se perde cedo. O {t} {prox}.'],
  },
  {
    id: 'morno', when: (f) => f.share >= 0.35 && f.share <= 0.85 && !f.up && !f.down && !f.lead && Math.abs(f.below) <= 1 && f.posN > f.teams * 0.3 && f.posN < f.teams * 0.68, mood: 0,
    titles: { any: ['O {t} vive no meio do caminho', 'Nem susto, nem sonho no {t}'], corneta: ['O {t} é a segunda-feira {da_liga}', 'O {t} é tão regular que passa batido'], serio: ['O que falta ao {t} para dar o salto'], popular: ['E aí, {t}, vai ou fica?'], chapa: ['{t} faz campanha segura'] },
    texts: ['O {pos} lugar não preocupa e não empolga. O {t} cumpre o combinado e fica devendo o inesperado.', 'Tem time que cai, tem time que sobe e tem o {t}, em {pos}, olhando os dois lados da rua.'],
  },
];

// ---------- bastidor ----------
export const BACKSTAGE = [
  { id: 'triste', when: (f) => !!f.triste, mood: -1, player: 'tristeId', titles: ['{triste} anda insatisfeito no {t}', 'Cara fechada: {triste} não esconde o incômodo', 'O caso {triste}', '{triste} e o {t}: relação esfriou', 'O que incomoda {triste}', 'Braços cruzados: {triste} quer ser ouvido'], texts: ['Quem convive com o elenco conta que {triste} não está feliz. {tristeMotivo}.', '{triste} tem falado pouco e treinado de cara amarrada. {tristeMotivo}.', 'O nome de {triste} virou assunto de corredor. {tristeMotivo}.'] },
  { id: 'racha', when: (f) => !!f.rachaA, mood: -1, titles: ['{rachaA} e {rachaB} não se bicam', 'Clima azedo entre {rachaA} e {rachaB}', 'Bom dia, só o necessário: a relação de {rachaA} e {rachaB}', '{rachaA} de um lado, {rachaB} do outro', 'A distância entre {rachaA} e {rachaB} no {t}', '{rachaA} e {rachaB}: passe só quando precisa'], texts: ['A relação entre {rachaA} e {rachaB} esfriou de vez. Em campo, a bola entre os dois demora mais do que devia.', '{rachaA} e {rachaB} trocam passe por obrigação. A comissão técnica do {t} sabe e tenta apagar o incêndio.'] },
  { id: 'contrato', when: (f) => !!f.contrato && f.share >= 0.4, mood: -1, player: 'contratoId', titles: ['Contrato de {contrato} acaba no fim da temporada', '{contrato} e o {t}: renovação parada', 'O relógio de {contrato} está correndo'], texts: ['{contrato} pode sair de graça na virada. Até agora, o {t} não resolveu a renovação.', '{Faltam} para o fim do contrato de {contrato}. Empresário de jogador livre dorme com o telefone ligado.'] },
  { id: 'renovou', when: (f) => !!f.renovou, mood: 1, player: 'renovouId', titles: ['{renovou} fica: contrato renovado', '{renovou} assina e segue no {t}'], texts: ['{renovou} renovou com o {t}. Uma dor de cabeça a menos na sede.', 'Caneta, foto e aperto de mão: {renovou} acertou a permanência no {t}.'] },
  { id: 'chegada', when: (f) => !!f.chegou, mood: 1, player: 'chegouId', hot: true, titles: ['{chegou} é do {t}', '{t} anuncia {chegou}', 'Cara nova: {chegou} chega ao {t}'], texts: [[(f) => f.chegouPreco, '{chegou}, {chegouPos} de {chegouIdade} anos, custou {chegouPreco}. Agora é achar lugar no time.'], [(f) => f.chegouBom, '{chegou} chega para ser titular. Pelo menos é o que o {t} espera do novo {chegouPos}.'], [(f) => !f.chegouBom, '{chegou}, {chegouPos}, chega para compor o elenco do {t}. Vai ter que brigar por vaga.']] },
  { id: 'chegadas', when: (f) => f.chegaram >= 3, mood: 1, hot: true, titles: ['{t} vai às compras e traz {chegaramN} de uma vez', 'Caminhão de reforços no {t}'], texts: ['Chegaram {chegaramNomes}. Agora falta o mais difícil: fazer essa turma se conhecer.', 'O {t} trouxe {chegaramNomes}. Entrosamento não vem na mala.'] },
  { id: 'saida', when: (f) => !!f.saiu, mood: -1, titles: ['{saiu} deixa o {t}', 'Adeus a {saiu}', '{t} vende {saiu}'], texts: [[(f) => f.saiuPreco, '{saiu} foi embora por {saiuPreco}. O dinheiro entra no caixa; a vaga fica no vestiário.'], [(f) => f.saiuBom, 'A saída de {saiu} abre um buraco no time, e o torcedor já perguntou quem chega.'], [(f) => !f.saiuBom, '{saiu} já não tinha espaço. O {t} alivia a folha e segue a vida.']] },
  { id: 'mesa', when: (f) => !!f.mesa, mood: -1, player: 'mesaId', hot: true, titles: ['{mesaClube} faz proposta por {mesa}', '{mesa} na mira: há proposta na mesa do {t}'], texts: ['O {mesaClube} ofereceu {mesaPreco} por {mesa}. O {t} ainda não respondeu.', 'Tem papel assinado, valor e prazo: {mesaPreco} do {mesaClube} por {mesa}. A decisão é do {t}.'] },
  { id: 'lesao', when: (f) => !!f.lesao, mood: -1, player: 'lesaoId', titles: ['{lesao} segue fora no {t}', 'Sem prazo curto: {lesao} continua em tratamento'], texts: ['{lesao} ainda precisa de {lesaoTempo} para voltar. O {t} vai ter que se virar.', 'O departamento médico do {t} calcula mais {lesaoTempo} para {lesao}.'] },
  { id: 'volta', when: (f) => !!f.volta, mood: 1, player: 'voltaId', titles: ['{volta} está perto de voltar', 'Boa notícia no {t}: {volta} na fase final'], texts: ['{volta} fica fora só de mais uma rodada. Depois disso, o {t} ganha uma opção.', 'Falta uma rodada para o {t} ter {volta} de novo.'] },
  { id: 'suspenso', when: (f) => !!f.suspenso && f.next, mood: -1, player: 'suspensoId', titles: ['{suspenso} está fora do próximo jogo', '{t} perde {suspenso} por suspensão'], texts: ['Cartão tem conta, e ela chegou: {suspenso} não joga quando o {t} {proxInf}.', 'Sem {suspenso}, suspenso, o {t} precisa mexer no time que {prox}.'] },
  { id: 'pendurado', when: (f) => !!f.pendurado && f.next, mood: 0, player: 'penduradoId', titles: ['Pendurado: {pendurado} joga no fio', 'Um amarelo separa {pendurado} da arquibancada', '{pendurado} entra em campo com a conta no limite', 'Juízo, {pendurado}: falta um amarelo', '{pendurado} a um cartão da suspensão'], texts: ['{pendurado} tem dois amarelos. Mais um, e cumpre suspensão.', [(f) => f.nextDerby || f.nextDecisive, 'Com jogo grande pela frente, o {t} pede juízo a {pendurado}: falta um amarelo para a suspensão.'], 'Dividida, reclamação, cera: tudo que {pendurado} não pode fazer. São dois amarelos na conta.'] },
  { id: 'obra', when: (f) => !!f.obra, mood: 1, titles: ['{obra}: obra no {t} segue no prazo', 'Tem pedreiro no {t}: {obraMin} em obra'], texts: ['{FaltaObra} para o fim da obra: {obraMin}. O barulho incomoda, o resultado compensa.', 'O {t} cresce também fora de campo. A obra ({obraMin}) termina em {obraTempo}.'] },
  { id: 'obraPronta', when: (f) => !!f.pronta, mood: 1, hot: true, titles: ['{pronta}: {t} inaugura obra', 'Fita cortada no {t}: {prontaMin}'], texts: ['Obra entregue: {prontaMin}. Quem conheceu o terreno de antes custa a acreditar.', 'O {t} abriu as portas do que construiu: {prontaMin}. Tijolo não faz gol, mas ajuda.'] },
  { id: 'treinoForte', when: (f) => f.treino === 'hard', mood: 0, titles: ['Treino do {t} acaba com gente deitada no gramado', 'Preparação puxada no {t}'], texts: ['A ordem é intensidade. A comissão técnica aposta em fôlego; o departamento médico acompanha de perto.', 'O {t} treina forte nesta fase. Melhora a perna de quem aguenta e testa a de quem não aguenta.'] },
  { id: 'treinoLeve', when: (f) => f.treino === 'light' && f.energia < 88, mood: 0, titles: ['{t} tira o pé nos treinos', 'Descanso também é trabalho no {t}'], texts: ['Depois de tanto jogo, o {t} baixou a carga. A conta é simples: perna inteira na rodada.', 'Menos corrida, mais gelo. O {t} quer chegar inteiro: o time {prox}.'] },
  { id: 'masterVago', when: (f) => f.semMaster && f.share >= 0.15, mood: -1, titles: ['{t} joga com o peito da camisa vazio', 'Camisa do {t} segue sem patrocinador principal', 'Procura-se marca para a camisa do {t}', 'O {t} ainda não vendeu o peito da camisa', 'Camisa limpa até demais: o {t} sem patrocínio principal', 'Espaço nobre da camisa do {t} segue à venda', 'Patrocínio principal: a conta que falta no {t}', 'O peito da camisa do {t} espera um dono', 'Sem marca no peito, o {t} deixa dinheiro na mesa', '{t} segue sem acordo para a camisa'], texts: ['O espaço mais caro da camisa do {t} está em branco. Bonito na foto, ruim no caixa.', 'Enquanto o {t} procura marca para o peito da camisa, o dinheiro não entra.'] },
  { id: 'masterNovo', when: (f) => !!f.master, mood: 1, titles: ['{master} no peito da camisa do {t}', '{t} fecha com {master}'], texts: ['A nova camisa do {t} já tem dono no peito: {master}. A torcida vai julgar a estampa antes do valor.', 'Contrato assinado com {master}. É dinheiro toda semana no caixa do {t}.'] },
  { id: 'rival', when: (f) => f.next, mood: 0, titles: ['Do lado de lá: o {x} se prepara para o {t}', '{tecnico} monta o {x} para enfrentar o {t}', 'O que esperar do {x}', 'Raio X do {x}, próximo adversário do {t}', '{x} no caminho do {t}', 'Como chega o {x} para pegar o {t}'], texts: ['{rivalFase} O {t} {prox}.', '{tecnico}, técnico do {x}, tem fama de {perfil}. O {t} que se prepare.', '{rivalFase} Na tabela, é o {rivalPos}.'] },
  { id: 'organizadaMal', when: (f) => f.hasOrg && f.relacao < 38, mood: -1, titles: ['{organizada} e diretoria do {t} não se falam', 'Relação do {t} com a {organizada} azeda'], texts: ['A {organizada} reclama da diretoria e promete não ficar quieta. O {t} finge que não ouviu.', 'O diálogo entre o {t} e a {organizada} acabou. Sobrou recado em faixa.'] },
  { id: 'organizadaBem', when: (f) => f.hasOrg && f.relacao >= 74, mood: 1, titles: ['{organizada} e {t} falam a mesma língua', 'Arquibancada fechada com o {t}'], texts: ['A {organizada} e a diretoria do {t} vivem lua de mel, e o time joga com barulho a favor.', 'Quando arquibancada e clube se entendem, o adversário sente. É o caso do {t} com a {organizada}.'] },
  { id: 'sentenca', when: (f) => f.julgado === 'sentenced', mood: -1, hot: true, titles: ['Tribunal pune o {t}', '{t} leva pena no tribunal', 'Martelo batido contra o {t}'], texts: ['{tribunal} O clube ainda pode recorrer.', '{tribunal} A diretoria estuda o que fazer.'] },
  { id: 'absolvido', when: (f) => f.julgado === 'acquitted', mood: 1, titles: ['{t} é absolvido no tribunal', 'Tribunal alivia, e o {t} respira'], texts: ['O processo contra o {t} terminou sem pena. A próxima confusão talvez não tenha a mesma sorte.', 'Sem multa e sem portão fechado: o {t} saiu inteiro do julgamento.'] },
  { id: 'processo', when: (f) => f.processos > 0 && !f.julgado, mood: -1, titles: ['{t} espera julgamento', 'O tribunal ainda vai falar do {t}', 'Advogado do {t} tem trabalho pela frente', 'Caso do {t} segue na fila do tribunal', '{t} aguarda a vez no tribunal'], texts: ['O {t} tem caso na fila do tribunal. Até lá, a ordem é não dar motivo novo.', 'O advogado do {t} prepara a defesa. A decisão sai nas próximas rodadas.'] },
  { id: 'portao', when: (f) => f.fechado > 0 && f.next && f.nextHome, mood: -1, hot: true, titles: ['{t} vai jogar sem torcida', 'Portão trancado: {t} e {x} sem ninguém na arquibancada'], texts: ['O {t} {prox} de portões fechados. Quem quiser acompanhar, que ligue o rádio.', 'Pena é pena: contra o {x}, o {t} joga para cadeira vazia e sem renda.'] },
  { id: 'gancho', when: (f) => f.gancho > 0 && f.next, mood: -1, titles: ['Treinador do {t} está suspenso', 'Sem o treinador no banco, {t} {prox}', 'Auxiliar assume o banco do {t}'], texts: ['O treinador do {t} cumpre suspensão, e o auxiliar comanda o time na próxima rodada.', 'Do alto da arquibancada, o treinador do {t} só vai poder gritar. O auxiliar fica no banco.'] },
  { id: 'mundoFim', when: (f) => !!f.mundoFim, mood: 0, titles: ['Mudou de novo, e o {t} refaz as contas', 'O {t} se ajusta à novidade'], texts: ['{mundoFim} O {t} já recalcula o que ganha e o que perde.', '{mundoFim} Na sede do {t}, a planilha voltou para a mesa.'] },
  { id: 'apitoRuim', when: (f) => f.apitoErros > 0 && f.apitoN <= 5, mood: 0, titles: ['{apito} leva nota {apitoG} no jogo do {t}', 'Arbitragem reprovada no jogo do {t}'], texts: ['A atuação de {apito} valeu {apitoG}. Errar faz parte; errar em lance grande é o que fica.', 'Nota {apitoG} para {apito}. Os dois bancos vão guardar o nome.'] },
  { id: 'festa', when: (f) => f.festa, mood: 1, titles: ['A festa da torcida do {t} foi um jogo à parte', 'Arquibancada do {t} dá show'], texts: ['Papel, faixa e cor: a torcida do {t} fez a entrada do time valer o ingresso.', 'O futebol ainda nem tinha começado, e a torcida do {t} já tinha ganhado o dia.'] },
  { id: 'grupo', when: (f) => f.moral >= 72, mood: 1, titles: ['Vestiário do {t} vive em paz', 'Clima leve no {t}'], texts: ['O ambiente no {t} é bom, e {capitao}, com a braçadeira, ajuda a manter assim.', 'Vestiário feliz não ganha jogo sozinho, mas o do {t} atrapalha menos que os outros.'] },
  { id: 'baixoastral', when: (f) => f.moral < 46, mood: -1, titles: ['Ambiente pesado no {t}', 'O silêncio no vestiário do {t}', 'Pouca conversa e cabeça baixa no {t}', 'O vestiário do {t} perdeu o riso', 'Clima de segunda-feira no {t}', '{capitao} tenta levantar o grupo do {t}', 'No {t}, até o aquecimento anda calado', 'Falta ânimo no elenco do {t}'], texts: ['O elenco do {t} está para baixo. {capitao}, com a braçadeira, tem trabalho pela frente.', 'Falta conversa ou falta vitória? No {t}, faltam as duas, e o vestiário sente.'] },
];

// ---------- boato ----------
export const RUMORS = {
  out: {
    titles: { any: ['{b} pode deixar o {t}', '{alvo} de olho em {b}', 'Mercado: {b} desperta interesse do {alvo}'], serio: ['{alvo} sonda a situação de {b}'], popular: ['{b} fora do {t}? O {alvo} quer', 'Arruma a mala, {b}? {alvo} na área'], corneta: ['{b} vai embora e vão fingir surpresa', 'Já podem trocar o nome na camisa: {b} no {alvo}'], chapa: ['{b} é cobiçado, mas o {t} faz jogo duro'] },
    texts: ['O {alvo} acompanha {b} e pode fazer proposta. No {t}, ninguém confirma.', 'Gente ligada ao {alvo} pergunta quanto custa tirar {b} do {t}. Por enquanto, é conversa.', 'O nome de {b} apareceu na lista do {alvo}. Se vira papel assinado, só o tempo diz.'],
  },
  in: {
    titles: { any: ['{t} mira {b}', '{b} na pauta do {t}', 'Mercado: {t} avalia a contratação de {b}'], serio: ['{t} estuda investida por {b}'], popular: ['Vem aí? {t} quer {b}', '{b} no {t}: já pensou?'], corneta: ['O {t} quer {b}. Com que dinheiro?', '{b} no {t}: acredito quando vir de camisa'], chapa: ['{b} pode ser o grande reforço do {t}'] },
    texts: ['O {t} avalia {b}, {bPos} de {bIdade} anos. O preço pedido gira em torno de {bPreco}.', '{b}, {bPos}, agrada à comissão técnica do {t}. Falta combinar com o caixa: a pedida é de {bPreco}.', 'O empresário de {b} já espalhou que o {t} ligou. Pode ser verdade, pode ser leilão.'],
  },
  fritura: {
    titles: { any: ['{t} já tem lista de treinadores', 'Nos bastidores, o {t} procura outro técnico'], serio: ['Diretoria do {t} avalia mudança no comando'], popular: ['Balança, mas cai? O banco do {t} treme'], corneta: ['Se for trocar o técnico do {t}, eu aceito o cargo', 'O técnico do {t} caiu e só falta avisar'], chapa: ['{t} nega procurar treinador'] },
    texts: ['Um dirigente do {t} teria ligado para dois treinadores nesta semana. Ele nega. Os treinadores, não.', 'Já se fala em nomes para o banco do {t}. O treinador atual ainda dá o treino de amanhã.', 'A conversa corre solta: se o próximo resultado não vier, o {t} muda o comando.'],
  },
  convite: {
    titles: { any: ['Técnico do {t} entra na mira de clube maior', 'Trabalho no {t} chama a atenção do mercado'], serio: ['Campanha do {t} valoriza o treinador'], popular: ['Vão levar o professor do {t}?'], corneta: ['Querem o técnico do {t}. Aproveita e leva o lateral'], chapa: ['O trabalho no {t} é reconhecido lá fora'] },
    texts: ['Clube de divisão acima observa o treinador do {t}. O contrato existe, e a tentação também.', 'Quem ganha é lembrado. O treinador do {t} foi lembrado, e com salário maior.', 'A campanha do {t} rendeu telefonema de fora. A diretoria finge calma.'],
  },
};

// ---------- transmissão, temporada, atitude do clube ----------
export const PIECES = {
  tv: { titles: ['{veiculo} transmite {t} e {x}', 'Câmera ligada em {t} e {x}: {veiculo} mostra tudo', 'Vai passar: {t} e {x}, {horario}'], texts: ['O jogo entre {t} e {x} será {horario}, com transmissão ao vivo. A cota é de {cota}.', [(f) => f.patrocinador, 'Boa notícia também para {patrocinador}, que está no peito da camisa: o {t} vai aparecer ao vivo, {horario}.'], 'O {t} ganha vitrine e {cota}. O torcedor ganha sofá, e a arquibancada perde gente.'] },
  tvNao: { titles: ['{t} recusa a transmissão contra o {x}', 'Sem câmera: {t} prefere estádio cheio'], texts: ['O {t} abriu mão de {cota} e manteve o jogo contra o {x} no horário da torcida.', 'A proposta de {cota} não convenceu o {t}. Quem quiser ver, que vá ao estádio.'] },
  silencio: { titles: ['{t} decreta lei do silêncio', 'Ninguém fala: {t} fecha a porta para a imprensa', 'Microfone desligado no {t}'], texts: ['Por {semanas}, jogadores e comissão técnica do {t} não dão entrevista. A nota do clube tem duas linhas.', 'O {t} não fala por {semanas}. O assunto, porém, continua.'] },
  silencioFim: { titles: ['{t} volta a falar', 'Acabou o silêncio no {t}'], texts: ['O {t} reabriu a sala de entrevistas. Sobrou pergunta acumulada.', 'Depois da lei do silêncio, o {t} volta ao microfone. A imprensa não esqueceu.'] },
  aberto: { titles: ['{t} abre o treino e faz a festa da torcida', 'Portão aberto: dia de treino com plateia no {t}', 'Todo mundo viu o treino do {t}, até o {x}'], texts: ['Teve autógrafo, foto e bola parada ensaiada na frente de todo mundo. O {x} agradece o último item.', 'O treino aberto do {t} encheu a beira do campo. {capitao} foi o mais procurado.'] },
  exclusiva: { titles: ['Exclusivo: treinador do {t} abre o jogo', '{veiculo} ouve o treinador do {t} em conversa franca', '"{frase}"'], texts: ['Em entrevista exclusiva, o treinador do {t} disse: "{frase}". Os outros veículos ouviram pela metade.', '"{frase}", contou o treinador do {t} em conversa exclusiva.'] },
  exclusivaFrases: [
    [(f) => f.below <= 0, 'O grupo sabe onde pode chegar, e eu não vou ser o primeiro a duvidar'], [(f) => f.below > 0, 'A tabela não mente, mas também não conta tudo'], 'Aqui ninguém trabalha para capa, trabalha para ganhar',
    [(f) => f.pressure >= 55, 'Cobrança faz parte. O que não faz parte é desistir'], [(f) => f.wins >= 2, 'Elogio é bom, mas não entra em campo'], 'Meu primeiro contrato é com o torcedor, e ele não tem prazo', [(f) => f.nextDerby, 'Clássico se ganha na semana, e a nossa já começou'], [(f) => f.division === 0, 'Quem começa no terrão não estranha buraco'],
  ],
  frase: { titles: ['"{frase}": a frase que voltou', 'Lembra disto? "{frase}"', 'O treinador falou, o {r} respondeu'], texts: ['Antes do jogo, o treinador do {t} disse: "{frase}". O placar de {s} respondeu por escrito.', 'A frase "{frase}" foi parar no quadro do vestiário do {r}. Deu {s}.'] },
  fraseBoa: { titles: ['Falou e cumpriu: "{frase}"', '"{frase}". E não é que era verdade?'], texts: ['O treinador do {t} disse "{frase}" e entregou {s} no {r}.', 'Promessa feita, promessa paga: "{frase}", e o {t} venceu por {s}.'] },
  reforco: { titles: ['Cadê o reforço, {t}?', 'Promessa vencida: {t} não contratou ninguém'], texts: ['O treinador do {t} prometeu reforço, o prazo passou e a porta não abriu.', 'Anunciaram reforço no microfone e não na sede. A torcida do {t} marcou a data.'] },
  negou: { titles: ['{t} negou, e {b} foi embora', 'Lembra do "ele fica"? {b} saiu'], texts: ['O {t} garantiu que {b} não sairia. Saiu. A próxima garantia vai valer menos.', 'Primeiro o desmentido, depois a despedida: {b} deixou o {t}, e a imprensa guardou a gravação.'] },
  furo: { titles: ['Confirmado: {b} no {t}, como adiantamos', 'Era verdade: {b} fecha com o {t}'], texts: ['A notícia saiu aqui primeiro: {b} é do {t}.', 'O {t} confirmou o que já se sabia: {b} chegou.'] },
  recurso: { titles: ['Recurso do {t} é julgado', '{t} volta ao tribunal'], texts: ['{tribunal}', '{tribunal} Não cabe outro pedido.'] },
  selecao: { titles: ['{star} na seleção da rodada', 'Seleção da rodada tem {star}, do {t}', '{star} entre os melhores da rodada', 'O {t} emplaca {star} na seleção da rodada'], texts: ['Com nota {starG}, {star} entrou na seleção da rodada {da_liga}.', '{star} é o nome do {t} entre os onze melhores da rodada. A nota foi {starG}.'] },
  // ---------- temporada ----------
  nasce: { titles: ['Nasce um clube no terreno do craque', '{t} estreia na Várzea com história na bagagem'], texts: ['O terreno era de um craque que a cidade nunca esqueceu. Agora é a casa do {clube}, que estreia na Várzea com a herança, uma bola e muita coragem.'] },
  naMureta: { titles: ['FUNDARAM UM TIME NA MINHA RUA! (episódio 1)'], texts: ['Apoiei o celular no muro e comecei a gravar. Se o {t} for longe, eu conto que estava aqui desde o primeiro dia.'] },
  novaDivisao: { titles: ['Quem é o {t}, novidade {da_liga}', '{t} chega {a_ligaPrep} sem pedir licença'], texts: ['O {t} subiu e agora joga {na_liga}. A imprensa daqui já reservou lugar na beira do campo.', 'Tem cara nova {na_liga}: o {t}. Quem veio de baixo costuma morder.'] },
  caiu: { titles: ['{t} recomeça {na_liga}', 'De volta {a_ligaPrep}: o recomeço do {t}'], texts: ['Menos câmera, menos microfone e a mesma cobrança: o {t} disputa agora {a_liga}.', 'O {t} caiu e vai ter que subir pela mesma escada. A temporada começa {na_liga}.'] },
  ficou: { titles: ['Nova temporada, velha pergunta: até onde vai o {t}?', 'O {t} abre mais uma temporada {na_liga}'], texts: ['O {t} volta a campo com a missão de {meta}. O resto é bola rolando.', 'Tabela zerada, promessa renovada. A meta do {t} é {meta}.'] },
  campeao: { titles: ['É CAMPEÃO: {t} leva a taça {da_liga}', 'A taça é do {t}', '{t}, campeão {da_liga}'], texts: ['O {t} fechou a temporada em primeiro, com {pts}, e pôs a taça no armário.', 'Com {pts}, ninguém alcançou o {t}. A cidade não dorme tão cedo.'] },
  subiu: { titles: ['Subiu! {t} conquista o acesso', 'O {t} está de malas prontas: vai subir'], texts: ['Em {pos} lugar, com {pts}, o {t} garantiu o acesso. Quem duvidou pode entrar na fila do pedido de desculpa.', 'O acesso veio, com {pts}. Agora começa a parte difícil, e é a que todo mundo queria.'] },
  desceu: { titles: ['Caiu: {t} está rebaixado', 'O dia mais triste: {t} é rebaixado'], texts: ['O {t} terminou em {pos} e vai jogar uma divisão abaixo. Não faltou aviso, faltou ponto.', 'Com {pts}, o {t} não escapou. A reconstrução começa pela conversa que ninguém quis ter.'] },
  fim: { titles: ['Balanço: o {t} termina em {pos}', 'Fim de papo: a temporada do {t}'], texts: ['O {t} encerrou o campeonato em {pos}, com {pts}. A meta era {meta}.', 'Foram {pts} e o {pos} lugar. Dá para olhar de dois jeitos, e o torcedor vai olhar dos dois.'] },
  campeaoVideo: { titles: ['CAMPEÃO! NÃO VOU EDITAR NADA, FIQUEM COM O CHORO', 'A TAÇA! A TAÇA! A TAÇA!'], texts: ['Este canal começou com o celular apoiado num muro. Hoje o {t} é campeão. Desculpa, não consigo falar.'] },
  subiuVideo: { titles: ['SUBIMOS! ALUGUEI UM CAMINHÃO E NÃO SEI DIRIGIR', 'ACESSO! LIGUEI PARA TODO MUNDO QUE RIU'], texts: ['Quem estava aqui quando era só terra sabe o que isso vale. O {t} subiu.'] },
  desceuVideo: { titles: ['CAÍMOS. FICA QUEM É', 'O VÍDEO QUE EU NUNCA QUIS GRAVAR'], texts: ['Na próxima temporada eu gravo do mesmo muro, com a mesma camisa. O {t} caiu, eu não.'] },
};

// ---------- mesa-redonda e resenha de rádio ----------
// Três falas: quem puxa, o dono da opinião (o texto da matéria) e quem discorda. good e bad: o lado da opinião do meio.
export const TABLE_TALK = {
  open: ['Vamos ao assunto da rodada: o {t}.', 'Não dá para fugir do {t} hoje. Quem começa?', 'O telefone não para, e só perguntam do {t}.', 'Abro a roda com o {t}. Sem gritaria, por favor.', 'Chegou a hora do {t}. Respirem fundo.', [(f) => f.lead, 'Falemos do líder: o {t}.'], [(f) => f.down, 'O {t} é {pos}. Alguém quer defender?'], [(f) => f.nextDerby, 'Semana de clássico, e o {t} na pauta.'], [(f) => f.next, 'O {t} {prox}. O que esperar?']],
  good: ['Calma. Já vi muito elogio desses virar vaia em duas rodadas.', 'Concordo com metade, e ainda estou escolhendo qual.', 'Está bonito, mas eu quero ver quando apertar.', 'Vocês se animam fácil. Eu quero mais dez jogos.', [(f) => f.gc > f.gp, 'Bonito, mas o time levou mais gol do que fez.'], [(f) => f.next, 'Guarda o confete, que o {t} {prox}.']],
  bad: ['Também não é o fim do mundo. É só o começo da conversa.', 'Discordo. Falta tempo, e tempo ninguém dá.', 'Bater é fácil. Quero ver sugerir.', 'O elenco não é esse desastre todo.', [(f) => f.pressure >= 60, 'Trocar o comando resolve? Da última vez que perguntei, ninguém respondeu.'], [(f) => !f.down && f.played > 3, 'Gente, o time é {pos}. Tem campanha pior na tabela.'], [(f) => f.next, 'Espera o próximo jogo. O {t} {prox}, e a gente conversa.']],
  even: ['Pode ser. E pode ser o contrário, que eu também defendo.', 'Você falou, falou, e eu fiquei com a mesma dúvida.', 'Anotei tudo e discordo da vírgula.', 'Isso aí só a bola responde.', [(f) => f.next, 'Eu espero o apito: o {t} {prox}.']],
};
