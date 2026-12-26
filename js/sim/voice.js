// A voz do jogador: o que ele diz ao entrar na sala e o que responde à sua conversa. Só texto: nenhuma regra mora aqui.
// A escolha sai da semente, da temporada, da semana e do jogador, sem gastar o gerador da partida.
import { hashString } from './rng.js';
import { SWAP } from './swap-data.js';
import { has } from './players.js';

const choose = (state, p, key, list) => list[hashString(`${state.sim.seed}:voz:${state.season.number}:${state.sim.week}:${p.id}:${key}`) % list.length];

// Motivo de moral → assunto. Com dois assuntos, o primeiro vale quando o motivo anima e o segundo quando pesa. O que vier entre parênteses é {x}.
const TOPICS = [
  [/prometeu chance e não deu/, 'broken'],
  [/promessa a (.+) ser quebrada/, 'brokenFriend'],
  [/cumpriu a promessa/, 'kept'],
  [/prometeu (?:uma chance|que ele volta)/, 'promised'],
  [/menos do que o combinado/, 'minutes'],
  [/papel maior/, 'role'],
  [/Perdeu espaço/, 'demoted'],
  [/Ganhou espaço/, 'promoted'],
  [/jogado bastante/, 'playing'],
  [/vaga está aberta/, 'opening'],
  [/Ciúme do salário de (.+)|Quer ganhar como (.+)/, 'envy'],
  [/menos do que vale|negou o aumento/, 'wage'],
  [/bem pago|Ganhou aumento|Ganhou reajuste/, 'paid'],
  [/Contrato acabando/, 'contract'],
  [/Renovou o contrato/, 'renewed'],
  [/proposta d[oa] (.+)/, 'offer'],
  [/segurado ele/, 'held'],
  [/amigo (.+) (?:foi vendido|saiu)/, 'friendGone'],
  [/^(.+) não está mais aqui/, 'foeGone'],
  [/capitão foi embora/, 'captainGone'],
  [/Perdeu a braçadeira|Capitão barrado/, 'armbandLost'],
  [/Virou capitão/, 'armband'],
  [/escolha do capitão/, 'captainWhy'],
  [/Não se bica com (.+)/, 'rift'],
  [/Fez as pazes com (.+)/, 'peace'],
  [/Comprou a briga de (.+)|injusto com (.+)/, 'sided'],
  [/deu razão a (.+)/, 'overruled'],
  [/lado dele na briga|ouviu a reclamação/, 'heard'],
  [/^Aprovou/, 'order'],
  [/aliviou a noitada/, 'lenient'],
  [/Gostou de ver (.+) ouvido/, 'friendHeard'],
  [/multa pela briga|Multado|Separado dos amigos/, 'punished'],
  [/privilégio para (.+)|moleza com (.+)/, 'favor'],
  [/engoliu a sua cobrança|tanta cobrança|precisa treinar mais/, 'pushed'],
  [/Topou a sua cobrança/, 'answered'],
  [/Cansou de esperar/, 'waiting'],
  [/pedido de paciência|esperar treinando/, 'patient'],
  [/Recebeu elogio/, 'praised'],
  [/elogiou na coletiva|craque do jogo/, 'press', 'spotlight'],
  [/criticou em público/, 'exposed'],
  [/defendeu na coletiva/, 'defended'],
  [/Não foi citado/, 'ignored'],
  [/pior em campo/, 'flop'],
  [/garantiu que ele fica/, 'stay', 'stuck'],
  [/admitiu que ele pode sair/, 'mayLeave', 'unwanted'],
  [/^Boato de saída/, 'rumorUp', 'rumor'],
  [/bicho pela reta final/, 'bonus'],
  [/sem o bicho/, 'noBonus'],
  [/Aprende com (.+)/, 'pupil'],
  [/professor de (.+)/, 'mentor'],
  [/Recebeu a 10 que foi do seu pai/, 'ten'],      // a 10 do pai (giveTen, js/sim/history.js)
  [/Perdeu a 10 para (.+)/, 'tenLost'],
  [/vem ganhando/, 'winning'],
  [/vem perdendo/, 'losing'],
  [/amigo no grupo: (.+)/, 'friends'],
];

const SAYS = {
  broken: ['Professor, você me prometeu jogo. Continuo esperando.', 'Promessa é promessa, professor. A minha ficou no papel.', 'Eu acreditei na sua palavra e vi tudo do banco.'],
  brokenFriend: ['O que você prometeu a {x} não saiu. A gente repara.', 'Prometeu a {x} e não cumpriu. Fico pensando se comigo é igual.'],
  kept: ['Você prometeu e cumpriu. Isso eu não esqueço.', 'Palavra dada, palavra cumprida. Conte comigo.'],
  promised: ['Estou treinando forte, esperando aquela chance que você prometeu.', 'Já até engraxei a chuteira, professor. É só chamar.', 'Lembra do que a gente combinou? Estou pronto.'],
  minutes: ['A gente combinou uma coisa, professor, e eu estou vendo o jogo do banco.', 'Banco não era o combinado. Quero jogar mais.', 'Treino a semana inteira e, na hora do jogo, fico sentado.'],
  role: ['Acho que já mostrei que posso ser mais importante neste time.', 'Eu rendo mais do que o papel que você me deu.', 'Quando é que eu viro um dos seus homens de confiança?'],
  demoted: ['Da última conversa eu saí menor do que entrei.', 'Perdi espaço e ainda estou tentando entender por quê.'],
  promoted: ['Obrigado pela confiança, professor. Vou honrar esse espaço.', 'Agora tenho mais responsabilidade. Era o que eu queria.'],
  playing: ['Estou jogando e estou feliz. Pode contar comigo.', 'Com sequência fica fácil, professor.', 'Jogar toda semana era tudo o que eu pedia.'],
  opening: ['Senti que a vaga está em disputa. Vou para cima.', 'Agora todo mundo tem chance. Eu quero a minha.'],
  envy: ['Fiquei sabendo quanto {x} ganha. Pegou mal, viu?', 'Eu corro igual a {x} e recebo menos. Explica para mim.'],
  wage: ['Meu salário ficou para trás, professor. Todo mundo sabe.', 'Futebol eu entrego. O que me pagam não acompanha.', 'Preciso falar de dinheiro. O que eu ganho está abaixo do que eu jogo.'],
  paid: ['Do dinheiro eu não reclamo. Quero é retribuir em campo.', 'O clube me valorizou. Agora é comigo.'],
  contract: ['Meu contrato está no fim e ninguém me chamou para conversar.', 'O contrato acaba logo, professor. Fico ou não fico?'],
  renewed: ['Assinei e estou tranquilo. Minha cabeça está aqui.', 'Contrato novo, vontade nova.'],
  offer: ['Chegou proposta do {x} e você disse não. Eu queria ter ido.', 'O {x} me queria, professor. Trem assim não passa todo dia.'],
  held: ['Gostei de você ter me segurado. Meu lugar é aqui.', 'Você recusou a proposta por mim. Isso conta.'],
  friendGone: ['Sem {x} por aqui, o vestiário ficou mais quieto.', 'Ainda olho para o armário de {x}. Faz falta.', '{x} era meu parceiro, professor. Senti a saída.'],
  foeGone: ['Sem {x}, respiro melhor. Desculpe a sinceridade.', 'Eu e {x} não dava certo. Agora o ambiente melhorou.'],
  captainGone: ['Ficamos sem o nosso capitão. O grupo sentiu.', 'Era ele quem puxava a fila. Quem puxa agora?'],
  armbandLost: ['Mexer com a braçadeira foi duro. Ainda estou digerindo.', 'Capitão não se trata assim, professor.'],
  armband: ['Usar a braçadeira é um orgulho. Deixa comigo.', 'Agora eu falo pelo grupo. E o grupo está com você.'],
  captainWhy: ['Não entendi a escolha do capitão. O grupo esperava outro nome.', 'Respeito a braçadeira, mas eu teria escolhido diferente.'],
  rift: ['Com {x} não dá. A gente nem se olha no treino.', 'Eu e {x} não nos bicamos, professor. Melhor você saber.', 'Se depender de mim, {x} fica do outro lado do campo.'],
  peace: ['Eu e {x} conversamos. Bola para a frente.', 'Está resolvido com {x}. Amigo não é, mas a bola eu passo.'],
  sided: ['O que fizeram com {x} não foi certo. Mexeu com um, mexeu comigo.', 'Estou com {x} nessa história, professor.'],
  overruled: ['Você ficou do lado de {x} sem me ouvir direito.', 'Na briga com {x}, só um lado teve voz.'],
  heard: ['Você me ouviu quando precisei. Valeu, professor.', 'Fico mais leve sabendo que você escuta.'],
  order: ['Você pôs ordem no grupo. Fez bem, professor.', 'Regra igual para todos. Assim eu gosto.'],
  lenient: ['Obrigado por ter aliviado daquela vez. Não se repete.', 'Você podia ter me punido e não puniu. Fico devendo uma.'],
  friendHeard: ['Você ouviu {x}. O grupo repara nessas coisas.', 'Bom ver que você deu atenção a {x}.'],
  punished: ['Levei o castigo calado, mas não gostei.', 'Errar, todo mundo erra. O castigo foi pesado.'],
  favor: ['Para {x} a regra é outra, é isso?', 'O que vale para mim tem de valer para {x}.'],
  pushed: ['Se é para levar bronca de novo, pode falar logo.', 'Aquela cobrança ainda está atravessada na garganta.'],
  answered: ['Você me cobrou e estava certo. Estou correndo atrás.', 'Pode cobrar, professor. Eu respondo em campo.'],
  waiting: ['Paciência eu já tive. Agora eu quero jogo.', 'Já ouvi "espera" demais, professor.'],
  patient: ['Estou esperando a minha vez, como você pediu.', 'Sem pressa, professor. Quando chamar, eu vou.'],
  praised: ['Aquele elogio me fez bem. Quero mais dias assim.', 'Você reconheceu o meu trabalho. Isso move a gente.'],
  press: ['Viu o que falaram de mim, professor? Que semana!', 'Meu telefone não para. Falaram bem de mim.'],
  spotlight: ['Falaram demais de mim. Eu prefiro ficar na minha.', 'Esse holofote todo não é para mim, professor.'],
  exposed: ['Você me criticou na frente de todo mundo. Podia ter falado comigo.', 'Roupa suja se lava aqui dentro, professor, e não na coletiva.'],
  defended: ['Você me defendeu na coletiva. Eu vi, e agradeço.', 'Quando bateram em mim, você ficou do meu lado.'],
  ignored: ['Falou de todo mundo na coletiva. De mim, nada.', 'Meu nome não apareceu na coletiva. Só estou comentando.'],
  flop: ['Eu li o que escreveram de mim. Doeu.', 'Sei que joguei mal. Não precisavam escrever daquele jeito.'],
  stay: ['Você garantiu que eu fico. Durmo tranquilo.', 'Bom ouvir que eu faço parte dos planos.'],
  stuck: ['Você disse que eu não saio. Ninguém me perguntou.', 'Eu tenho planos maiores, professor, e a porta fechou.'],
  mayLeave: ['Gostei de você não fechar a porta. Quero chegar longe.', 'Se vier coisa boa, a gente conversa. Obrigado pela franqueza.'],
  unwanted: ['Você disse que eu posso sair. Já não sou útil?', 'Li que a porta está aberta para mim. Fiquei sem chão.'],
  rumor: ['Estão dizendo que eu vou sair. É verdade, professor?', 'Esse boato na imprensa mexeu comigo e com a minha família.'],
  rumorUp: ['Viu o boato? Tem gente de olho em mim.', 'Saiu na imprensa que me querem. Não vou mentir: gostei.'],
  bonus: ['Com bicho na reta final, o grupo está voando.', 'O bicho animou todo mundo, professor. Eu também.'],
  noBonus: ['Reta final sem bicho? O grupo esperava outra coisa.', 'Pelo clube eu corro. Mas um bicho não faria mal.'],
  pupil: ['Estou aprendendo muito com {x}.', '{x} me ensina um atalho por dia.'],
  mentor: ['{x} tem futuro. Estou passando o que sei.', 'Virei professor de {x}. Quem diria.'],
  ten: ['A 10 do seu pai pesa, professor. Mas eu gosto do peso.', 'Durmo com a 10 dobrada do lado. Não vou envergonhar o número.', 'Vestir a 10 do seu pai é o maior elogio que eu já recebi.'],
  tenLost: ['A 10 foi para {x}. Vou fingir que não doeu.', 'Tirar a 10 de mim foi escolha sua. Em campo eu respondo.'],
  winning: ['Time ganhando, vestiário leve. Está bom de jogar aqui.', 'Quando a gente ganha, até o café fica melhor.', 'O grupo está confiante, professor. Dá para sentir.'],
  losing: ['Está difícil dormir com essa sequência. A gente precisa reagir.', 'Perder assim machuca. Quero sair dessa logo.', 'O vestiário está pesado, professor. Falta uma vitória.'],
  friends: ['O grupo é bom. Aqui eu me sinto em casa.', 'Com {x} por perto, o treino passa voando.'],
  hurt: ['Quero voltar logo, professor. Ver de fora é o pior lugar.', 'O departamento médico já sabe até o meu café. Quero campo.'],
  tired: ['As pernas estão pesadas, professor. Um descanso cairia bem.', 'Estou no limite. Jogo se você mandar, mas estou no limite.', 'Não sou de reclamar, mas o corpo está pedindo folga.'],
  furious: ['Fala logo, professor. Hoje eu não estou para conversa.', 'Do jeito que está, não dá para continuar.'],
  low: ['Não ando satisfeito, e você deve ter notado.', 'Já tive dias melhores aqui, professor.'],
  calm: ['Tudo certo, professor. Mandou me chamar?', 'Sem novidade, professor. Treino e casa.'],
  happy: ['Estou bem, professor. Pode falar.', 'Aqui está tudo em ordem. O que você manda?'],
  thrilled: ['Nunca estive tão bem aqui, professor!', 'Pode me chamar todo dia. Estou voando!'],
};

function topicOf(reason) {
  for (const [re, up, down] of TOPICS) {
    const m = re.exec(reason.text);
    if (m) return { key: reason.delta < 0 && down ? down : up, x: m.slice(1).find(Boolean) ?? '' };
  }
  return null;
}

// O que mais pesa agora. Moral baixa fala do que incomoda; moral boa, do que mais conta. Cansaço e lesão aparecem quando nada pesa mais.
export function sayOf(state, player, reasons) {
  const known = reasons.map((r) => ({ r, topic: topicOf(r) })).filter((x) => x.topic);
  const bad = known.find((x) => x.r.delta < 0);
  const heavy = bad && (player.morale < 58 || bad.r.delta <= -6);
  let topic;
  if (player.promise && !(heavy && bad.r.delta <= -8)) topic = { key: 'promised', x: '' };
  else if (heavy) topic = bad.topic;
  else if (player.injuredWeeks > 0) topic = { key: 'hurt', x: '' };
  else if (player.energy < SWAP.tired) topic = { key: 'tired', x: '' };
  else if (player.morale < 42) topic = { key: player.morale < 25 ? 'furious' : 'low', x: '' };
  else topic = known.find((x) => x.r.delta > 0)?.topic ?? { key: player.morale < 58 ? 'calm' : player.morale < 76 ? 'happy' : 'thrilled', x: '' };
  return { topic: topic.key, says: choose(state, player, topic.key, SAYS[topic.key]).replaceAll('{x}', topic.x) };
}

// ---------- resposta à conversa ----------
const REPLY = {
  praise: ['Valeu, professor. Vou devolver isso em campo.', 'Bom ouvir isso. Sigo trabalhando.'],
  praiseVain: ['Eu sei, professor. Mas é bom ouvir de você!', 'Fala isso de novo, que o pessoal lá fora não escutou.'],
  praiseQuiet: ['Obrigado. Não sou de falar, mas isso ajuda.', 'Não esperava. Obrigado, professor.'],
  praiseLow: ['Eu precisava ouvir isso. Obrigado, professor.', 'Achei que ninguém tinha notado. Obrigado.'],
  praiseAgain: ['Obrigado, professor. Você já disse isso outro dia.', 'Valeu. Mas elogio repetido eu já decorei.'],
  demandGood: ['Você tem razão. Amanhã eu chego mais cedo.', 'Pode cobrar. Eu também espero mais de mim.', 'Recado recebido. Vai ver a diferença no treino.'],
  demandOk: ['Entendi, professor. Vou trabalhar.', 'Certo. Vou ver o que dá para melhorar.'],
  demandParty: ['Está bem, professor. Esta semana eu durmo cedo.', 'Pegou, professor. Hoje não tem pagode.'],
  demandWeary: ['De novo isso, professor? Eu já escutei.', 'Toda semana a mesma cobrança. Cansa.'],
  demandHothead: ['Vai cobrar outro! Eu dou o sangue aqui.', 'Se está ruim, põe outro no meu lugar!'],
  demandQuiet: ['Está bem.', 'Se você acha isso, tudo bem.'],
  demandVain: ['Eu? Olha o resto do time antes de falar de mim.', 'Justo eu, professor? Tem gente jogando bem menos.'],
  demandLow: ['Já estou mal, e você ainda me cobra?', 'Era só o que me faltava hoje.'],
  promise: ['Vou cobrar, hein? Obrigado, professor.', 'É só isso que eu peço: uma chance.', 'Fechado. Quando chamar, estou pronto.'],
  promiseAmbitious: ['Agora sim! Você não vai se arrepender.', 'Era o que eu queria ouvir. Vou agarrar essa vaga.'],
  patienceGood: ['Pode deixar. Eu espero e sigo treinando.', 'Confio em você, professor. A minha hora chega.'],
  patiencePlain: ['Tudo bem, eu espero. Só não esquece de mim.', 'Certo. Vou esperar mais um pouco.'],
  patienceBad: ['Paciência não ganha jogo, professor.', 'Esperar mais? Minha carreira não espera.'],
  peaceDone: ['Por mim, está resolvido com {x}. Vamos jogar bola.', 'Apertei a mão de {x}. O resto o tempo ajeita.'],
  peaceFail: ['Com {x} eu tento outro dia. Hoje não deu.', 'Conversar, conversamos. Mudar, não mudou nada.'],
};

/* A resposta segue o que de fato aconteceu: landed (1 acertou a tecla, -1 errou), diff (moral antes e depois) e closer (as pazes saíram). */
export function replyOf(state, player, optionId, { again, before, landed, diff, closer, other }) {
  let key;
  if (optionId === 'praise') {
    key = has(player, 'vain') ? 'praiseVain' : again ? 'praiseAgain' : has(player, 'quiet') ? 'praiseQuiet' : before < 45 ? 'praiseLow' : 'praise';
  } else if (optionId === 'demand') {
    if (landed < 0) key = has(player, 'hothead') ? 'demandHothead' : has(player, 'vain') ? 'demandVain' : has(player, 'quiet') ? 'demandQuiet' : 'demandLow';
    else if (landed > 0 || diff > 0) key = 'demandGood';
    else key = diff < 0 ? 'demandWeary' : has(player, 'party') ? 'demandParty' : 'demandOk';
  } else if (optionId === 'promise') key = has(player, 'ambitious') ? 'promiseAmbitious' : 'promise';
  else if (optionId === 'patience') key = landed > 0 ? 'patienceGood' : landed < 0 || diff < 0 ? 'patienceBad' : 'patiencePlain';
  else key = closer ? 'peaceDone' : 'peaceFail';
  return choose(state, player, `resposta:${key}`, REPLY[key]).replaceAll('{x}', other?.nick ?? 'ele');
}

export const toneOf = (n) => (n > 0 ? 'good' : n < 0 ? 'bad' : 'neutral');
export const VOICE = { SAYS, REPLY };     // para o teste de texto
