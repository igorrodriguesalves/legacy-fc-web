// Texto do jogo: manchete, linha fina, crônica, notas e vídeo. Cada bloco é uma situação; dentro dele, o tom do veículo.
//
// Marcadores: {t} seu clube e {r} o adversário, os dois sem a sigla e sempre com "o"; {TU} e {RU} em caixa-alta; {s} placar com o maior número
// na frente; {autor} quem fez o gol da vitória e {autorMin} quando; {autores} quem marcou por você; {star} e {flop} o melhor e o pior da nota;
// {pos} colocação; {pts} "12 pontos"; {na_liga} "na Série D"; {prox} "recebe o Fulano"; {publico}; {juiz}. A lista completa está em press-facts.js.
//
// Para escrever frase nova (tests/press-text.test.mjs confere):
// - se a frase só vale em um caso, ponha a condição na frente: [(f) => f.home, 'texto'];
// - o jogo não diz a hora, o tempo, a esquina do campo nem o que o jogador falou: não invente;
// - jogador e técnico podem ser qualquer pessoa: apelido sem artigo ("de {star}", nunca "do {star}");
// - manchete curta, de capa; sem ponto de exclamação repetido, sem emoji, sem palavrão e sem bordão de ninguém.

const scorer = (f) => !!f.starScored;

export const HEADS = {
  // ---------- vitória ----------
  W: {
    any: ['{t} vence o {r} por {s}', '{t} bate o {r}: {s}', [(f) => !f.home, 'Fora de casa, {t} vence o {r} por {s}'], [(f) => f.home && !f.closed, 'Em casa, {t} faz {s} no {r}']],
    serio: [
      [(f) => f.fav, '{t} confirma o favoritismo e vence o {r}'], [(f) => f.climbed, 'Vitória leva o {t} ao {pos} lugar'], [(f) => scorer(f), 'Com gol de {star}, {t} supera o {r}'],
      [(f) => f.shots <= f.shotsR && f.gf < 4, '{t} chuta menos, acerta mais e vence o {r}'], [(f) => f.shots > f.shotsR * 1.5, '{t} manda no jogo e vence por {s}'],
      [(f) => f.ga === 0, '{t} vence sem levar gol do {r}'], [(f) => f.diff === 1, '{t} faz o suficiente e bate o {r}'], [(f) => f.posseN < 45, 'Sem a bola, {t} acha o caminho e vence'],
    ],
    popular: [
      'Deu {t}! {s} no {r}', 'Três pontos no bolso: {s} no {r}', [(f) => scorer(f), '{star} resolve, e o {t} comemora'], 'Pode tocar o bumbo: deu {t}', [(f) => f.wins >= 2, 'Segura o {t}: mais uma vitória'],
      [(f) => f.home, 'Festa em casa: {s} no {r}'], [(f) => !f.home, 'Foi lá, ganhou e voltou: {t} {gf} a {ga}'], [(f) => f.brace, 'Dois de {brace}, e tchau, {r}'], [(f) => f.climbed, '{t} vence e sobe: agora é {pos}'],
    ],
    corneta: [
      'Ganhou, e a corneta tira folga até a próxima rodada', [(f) => !f.fav, '{t} vence o {r}. Quem diria?'], [(f) => f.pressure >= 45, 'Guarda a faixa de protesto: o {t} ganhou'],
      [(f) => f.diff === 1, 'Teve sofrimento, teve susto e teve três pontos'], 'Hoje não deu para reclamar, e olha que a gente tentou', [(f) => f.losses === 0 && f.pressure >= 40, 'O {t} lembrou como se ganha'],
      [(f) => f.flopGrade <= 4.5, 'Ganhou com dez: {flop} não apareceu'], [(f) => f.saves >= 4, '{goleiro} segura, o {t} vence e ninguém fala nele'],
    ],
    chapa: [
      'Orgulho da casa: {t} vence por {s}', 'Trabalho sério dá nisso: {s} no {r}', [(f) => f.wins >= 2, '{t} vence mais uma e mostra que o caminho é este'], 'Palmas para o elenco: {t} derrota o {r}',
      [(f) => scorer(f), '{star} brilha, e o {t} soma mais três'], 'Vitória com a cara do {t}', [(f) => f.pressure >= 45, '{t} responde em campo e vence o {r}'],
    ],
  },
  'W:big': {
    any: ['{t} goleia o {r}: {s}', 'Goleada: {t} faz {s} no {r}', '{s}: o {t} passeou diante do {r}'],
    serio: ['{t} atropela o {r} e vence por {s}', 'Atuação de gala termina em {s} para o {t}', [(f) => f.autoresN >= 3, 'Goleada do {t} tem gol para todo mundo'], [(f) => f.ga === 0, 'Soberano, {t} faz {s} sem dar chance ao {r}']],
    popular: ['Chocolate! {t} faz {s} no {r}', 'Virou treino: {s} no {r}', 'Tira o {t} de perto do {r}!', 'Sacola cheia: o {r} levou {gf}', 'Faltou dedo para contar: {t} {gf} a {ga}'],
    corneta: ['{s}! Agora vai ter gente achando que é timaço', 'Goleou, então na próxima não tem desculpa', 'Placar de videogame: {s}. O {r} veio?', 'Corneta engolida a seco: {s} no {r}'],
    chapa: ['Espetáculo: {t} faz {s} e encanta', 'Dia de aplaudir em pé: {t} {gf} a {ga}', 'Goleada para emoldurar: {s} no {r}'],
  },
  'W:late': {
    any: ['{autor} marca {autorMin} e dá a vitória ao {t}', 'No apagar das luzes, {t} vence o {r}', '{t} acha o gol no fim e vence por {s}'],
    serio: ['{t} insiste até o fim e vence com gol de {autor}', 'Gol tardio de {autor} decide para o {t}'],
    popular: ['Haja coração! {autor} decide no fim', 'Quem foi embora mais cedo perdeu: gol de {autor} {autorMin}', 'No sufoco também vale: {t} {gf} a {ga}'],
    corneta: ['Precisava esperar tanto? {t} vence no fim', 'Vitória com atestado do cardiologista', '{autor} salva a semana, o emprego e a corneta'],
    chapa: ['Raça até o último minuto: {t} vence com {autor}', 'Quem acredita sempre alcança: {t} vence no fim'],
  },
  'W:back': {
    any: ['De virada, {t} vence o {r} por {s}', '{t} sai atrás, vira e vence: {s}', 'Virada do {t}: {s} no {r}'],
    serio: ['{t} reage, vira o jogo e supera o {r}', 'Reação garante a vitória do {t}'],
    popular: ['De virada é mais gostoso: {t} {gf} a {ga}', 'Tomou susto, deu o troco: {t} vira no {r}', 'Levou, levantou e virou'],
    corneta: ['Precisou apanhar primeiro para acordar', 'Começou no pesadelo, acabou na resenha: {s} de virada'],
    chapa: ['Coração de campeão: {t} vira em cima do {r}', 'Garra e virada: {t} {gf} a {ga}'],
  },
  'W:derby': {
    any: ['O clássico é do {t}: {s} no {r}', '{t} vence o clássico contra o {r}', 'Clássico tem dono: {t} {gf} a {ga}'],
    serio: ['{t} é superior e vence o clássico por {s}', 'Clássico contra o {r} termina com vitória do {t}'],
    popular: ['Dia de ir trabalhar sorrindo: deu {t} no clássico', 'Pode zoar o vizinho: {t} {gf} a {ga}', 'Aluguel de graça na cabeça do {r}', 'Hoje o grupo da família é nosso: {s} no {r}'],
    corneta: ['Perder clássico não podia, e não perdeu', 'Ganhou o clássico e comprou um mês de sossego'],
    chapa: ['A cidade tem cor: {t} vence o clássico', 'Clássico para a história da casa: {s}'],
  },
  'W:dog': {
    any: ['{t} surpreende e derruba o {r}', 'Zebra tem nome: {t} vence o {r} por {s}', '{t} encara o favorito e vence'],
    serio: ['Bem armado, {t} anula o favorito {r}', '{t} contraria a lógica e supera o {r}'],
    popular: ['Pega a zebra! {t} apronta para cima do {r}', 'Quem tem medo do {r}? O {t} não', 'Davi, Golias e {s}'],
    corneta: ['Nem o torcedor acreditou: {t} bate o {r}', 'Contra grande joga. Contra pequeno, ninguém sabe'],
    chapa: ['Gigante é quem joga: {t} derruba o {r}', 'Lição de coragem: {t} vence o favorito'],
  },
  'W:flat': {
    any: ['{t} vence, mas não convence', '{t} ganha do {r} e fica devendo futebol', 'Vitória magra esconde atuação pobre do {t}'],
    serio: ['Resultado é melhor que o jogo: {t} bate o {r}', 'Vitória do {t} deixa mais dúvida que certeza', [(f) => f.shotsR > f.shots, '{t} é dominado, mas sai com os três pontos']],
    popular: ['Ganhou, mas foi feio de ver', 'Vale três pontos e um pedido de desculpa', 'O {r} deixou, e o {t} aceitou'],
    corneta: ['Ganhar assim cansa mais que perder', 'Três pontos e nenhum lance para mostrar à família', 'Se jogar isso contra time bom, apanha', 'Vitória com gosto de chuchu'],
    chapa: ['O importante são os três pontos'],
  },
  'W:run': {
    any: ['{t} chega à marca de {vitorias} vitórias seguidas', 'Já são {vitorias}: {t} não para de vencer', '{t} vence o {r} e emenda a {wins}ª seguida'],
    serio: ['Em alta, {t} soma {vitorias} vitórias em sequência', 'Regularidade do {t} já chama a atenção {na_liga}'],
    popular: ['Ninguém segura: {vitorias} seguidas do {t}', 'O {t} pegou gosto: mais uma, a {wins}ª', 'Embalou! {t} faz mais uma vítima'],
    corneta: ['{cVitorias} seguidas. A corneta está enferrujando', 'Procura-se defeito no {t}. Paga-se bem'],
    chapa: ['Máquina de vencer: {t} engata a {wins}ª', 'Fase iluminada: {vitorias} vitórias seguidas'],
  },
  'W:end': {
    any: ['Acabou o jejum: {t} volta a vencer', 'Depois de {jejumFim} jogos, {t} reencontra a vitória', '{t} bate o {r} e encerra a seca'],
    serio: ['{t} respira: vitória após {jejumFim} jogos sem ganhar', 'Triunfo sobre o {r} alivia a pressão no {t}'],
    popular: ['Ufa! {t} volta a vencer', 'Pode soltar o ar: ganhou', 'Água no deserto: o {t} ganhou'],
    corneta: ['Depois de {jejumFim} tentativas, acertou uma', 'Quebrou o jejum e já quer sobremesa', 'Relógio parado também acerta: {t} venceu'],
    chapa: ['Trabalho recompensado: {t} volta a sorrir', 'A tempestade passou: {t} vence o {r}'],
  },
  'W:lead': {
    any: ['{t} vence e assume a liderança', 'Olha quem está em primeiro: {t} {gf} a {ga}', '{t} bate o {r} e é o novo líder'],
    serio: ['Vitória põe o {t} na ponta da tabela', '{t} assume a liderança {da_liga}'],
    popular: ['De cima a vista é melhor: {t} é líder', 'Pode printar a tabela: {t} em primeiro'],
    corneta: ['Líder. Tira foto logo, vai que muda', 'O {t} é líder, e tem gente conferindo a tabela de cabeça para baixo'],
    chapa: ['Lugar de {t} é no topo', 'Líder com méritos: {t} {gf} a {ga}'],
  },
  'W:hat': {
    any: ['Dia de {hat}: {hatN} gols e vitória do {t}', '{hat} faz {hatN} e leva a bola do jogo para casa', '{hat} {hatN} x {ga} {r}'],
    popular: ['Leva a bola, {hat}! São {hatN} no {r}', 'Alguém marca {hat}? O {r} não marcou'],
    corneta: ['{hat} fez {hatN} e jogou por ele e pelos outros dez'],
    chapa: ['{hat} em estado de graça: {hatN} gols no {r}'],
  },
  'W:ten': {
    any: ['Com um a menos, {t} segura o {r} e vence', '{t} perde {expulso}, mas não perde o jogo'],
    popular: ['Dez contra onze, e deu {t}', 'Faltou {expulso}, sobrou raça'],
    corneta: ['Com dez o {t} venceu. Imagina com nove'],
    serio: ['Expulsão de {expulso} não impede vitória do {t}'],
  },
  // ---------- empate ----------
  D: {
    any: ['{t} e {r} empatam em {s}', 'Tudo igual: {t} {gf}, {r} {ga}', '{t} fica no {s} com o {r}'],
    serio: ['Empate em {s} reflete o equilíbrio entre {t} e {r}', '{t} e {r} dividem os pontos', [(f) => f.shots > f.shotsR * 1.4, '{t} cria mais, mas para no empate com o {r}'], [(f) => f.shotsR > f.shots * 1.4, '{t} resiste e arranca empate com o {r}']],
    popular: ['Ficou no quase: {s}', 'Um ponto, meio sorriso', 'Nem para lá, nem para cá: {s}'],
    corneta: ['Empate com sabor de remédio', 'Um ponto. Dá para comprar um pastel?', 'Noventa minutos para sair como entrou', 'Nem ganha nem perde: o {t} aluga cadeira no meio'],
    chapa: ['{t} pontua em jogo duro contra o {r}', 'Ponto valioso: {t} e {r} ficam em {s}', '{t} segue somando: {s} com o {r}'],
  },
  'D:nil': {
    any: ['{t} e {r} não saem do zero', 'Zero a zero entre {t} e {r}', 'Faltou gol: {t} e {r} ficam no zero'],
    serio: ['Defesas levam a melhor, e {t} e {r} não marcam', [(f) => f.saves >= 4, '{goleiro} garante o zero no placar do {t}']],
    popular: ['Quem trouxe travesseiro se deu bem: 0 a 0', 'A rede passou o jogo de folga', 'Gol? Só na propaganda'],
    corneta: ['0 a 0. O ingresso tem devolução?', 'O placar mostrou o que o jogo foi: nada', 'Atacante do {t} é procurado: visto pela última vez no vestiário'],
    chapa: ['Defesa sólida garante ponto ao {t}', '{t} não leva gol e soma mais um'],
  },
  'D:saved': {
    any: ['{t} busca o empate com o {r}: {s}', '{tieName} salva o {t} da derrota', '{t} sai atrás, reage e empata'],
    serio: ['Reação evita derrota do {t}: {s}', [(f) => f.late, 'Gol de {tieName} no fim dá um ponto ao {t}']],
    popular: ['Na marra! {t} arranca o empate', [(f) => f.late, 'No último suspiro: {tieName} empata']],
    corneta: ['Empate comemorado como título. É grave', '{tieName} evitou o velório'],
    chapa: ['Time que não desiste: {t} busca o {s}', 'Alma e coração: {t} empata com o {r}'],
  },
  'D:lost': {
    any: ['{t} deixa a vitória escapar: {s}', 'Na frente, {t} cede o empate ao {r}', [(f) => f.late, '{t} leva gol no fim e só empata']],
    serio: ['{t} recua, e o {r} chega ao empate', 'Vantagem perdida custa dois pontos ao {t}'],
    popular: ['Estava na mão e escorregou', [(f) => f.late, 'Balde de água fria no fim: {s}'], 'Dois pontos no ralo'],
    corneta: ['Ganhar para quê? {t} entrega o empate', 'O {t} segura vantagem como quem segura sabonete', [(f) => f.late, 'Faltavam minutos. Faltou time']],
    chapa: ['Detalhe tira a vitória do {t}', 'Faltou pouco: {t} fica no {s}'],
  },
  'D:good': {
    any: ['{t} segura o {r} e traz um ponto', 'Empate com o {r} tem gosto de vitória', '{t} arranca ponto importante do {r}'],
    serio: ['Organizado, {t} segura o favorito {r}'],
    popular: ['Ponto de ouro: {s} com o {r}', 'O {r} era favorito. O {t} não leu'],
    corneta: ['Empatou com o {r}, e a gente finge que não gostou'],
    chapa: ['{t} joga como grande e empata com o {r}'],
  },
  'D:bad': {
    any: ['{t} tropeça no {r}: {s}', 'Empate com o {r} frustra o {t}', '{t} joga dois pontos fora contra o {r}'],
    serio: ['Favorito, {t} esbarra no {r} e só empata', [(f) => f.home, 'Em casa, {t} não passa pelo {r}']],
    popular: ['Era para ganhar, né?', 'O {r} veio pelo empate e levou'],
    corneta: ['Empatar com o {r}. Repete para doer: com o {r}', 'Favorito no papel. O jogo foi na grama', 'O {r} agradece a gentileza'],
    chapa: ['{t} pressiona, mas o {r} se defende bem'],
  },
  'D:derby': {
    any: ['Clássico termina empatado: {s}', 'Clássico fica no {s}, e a discussão continua'],
    popular: ['Clássico empatado, zoeira adiada', 'Ninguém dorme feliz: {s} no clássico'],
    corneta: ['Clássico sem vencedor e com muito perdedor'],
    serio: ['Tenso e equilibrado, clássico fica no {s}'],
    chapa: ['{t} honra a camisa no clássico: {s}'],
  },
  // ---------- derrota ----------
  L: {
    any: ['{t} perde para o {r} por {s}', '{r} vence o {t}: {s}', [(f) => f.home, '{t} perde em casa para o {r}'], [(f) => !f.home, '{t} volta de mãos vazias da casa do {r}']],
    serio: [
      [(f) => f.shots > f.shotsR * 1.3, '{t} cria mais, mas cai diante do {r}'], [(f) => f.shotsR > f.shots * 1.4, 'Dominado, {t} perde para o {r}'], [(f) => f.fell, 'Derrota derruba o {t} para o {pos} lugar'],
      '{r} é mais eficiente e vence o {t}', [(f) => f.gf === 0, '{t} passa em branco e perde para o {r}'], [(f) => f.diff === -1, 'Em jogo decidido no detalhe, {t} perde por {s}'],
    ],
    popular: ['Não deu: {r} {ga} a {gf}', 'Dia ruim: {t} cai diante do {r}', [(f) => f.gf === 0, 'Nem um golzinho: {t} perde para o {r}'], 'Volta cabisbaixo: {t} perde por {s}', [(f) => f.posseN >= 55, 'Teve a bola, não teve o jogo']],
    corneta: [
      'Perdeu, e ainda bem que acabou', 'Tem que perguntar: treinaram o quê?', [(f) => f.flopGrade <= 4, '{flop} entrou em campo? Procura-se testemunha'], [(f) => f.shots <= 5, 'Foram {shots} chutes. O gandula chutou mais'],
      'Quem escalou isso aí?', 'O {r} nem suou a camisa', [(f) => f.pressure >= 50, 'O treinador vai falar em "evolução" de novo?'],
    ],
    chapa: ['{t} luta, mas o {r} leva a melhor', 'Tropeço não apaga o trabalho do {t}', 'Cabeça erguida: {t} cai por {s}', [(f) => f.errAgainst > 0, '{t} perde em jogo de arbitragem confusa']],
  },
  'L:big': {
    any: ['{t} é goleado pelo {r}: {s}', 'Goleada: {r} faz {s} no {t}', '{t} desaba diante do {r}'],
    serio: ['Dia para esquecer: {t} leva {s} do {r}', '{s} expõe os problemas do {t}', 'Atuação desastrosa termina em {s}', 'Sem reação, {t} é goleado pelo {r}'],
    popular: ['Vexame! {t} leva {ga} do {r}', 'Desliga a TV, esconde o rádio: {s}', 'Virou passeio, e o passeio era do {r}', 'Alguém anotou a placa? {s}'],
    corneta: ['{s}. O {r} parou porque ficou com pena', 'Levou {ga} e ainda agradeceu', 'Tem goleada que se explica. Esta se esconde', 'O ônibus do {t} pode ir direto para a oficina'],
    chapa: ['Derrota dura serve de lição ao {t}', '{t} vive dia infeliz contra o {r}'],
  },
  'L:late': {
    any: ['{t} leva gol no fim e perde para o {r}', 'No fim, a derrota: {s}', '{r} marca {autorMin} e bate o {t}'],
    serio: ['Desatenção no fim custa caro ao {t}', '{t} resiste até {winMinute} minutos e perde'],
    popular: ['Que crueldade: gol do {r} {autorMin}', 'O empate estava na mão. Estava'],
    corneta: ['Jogo tem noventa minutos. Avisem o {t}', 'Dormiu no ponto: gol {autorMin}'],
    chapa: ['Castigo no fim: {t} não merecia'],
  },
  'L:blown': {
    any: ['{t} sai na frente, leva a virada e perde', 'De virada, {r} vence o {t} por {s}', '{t} abre o placar e deixa o {r} virar'],
    serio: ['{t} cai de rendimento e sofre a virada', 'Vantagem evapora, e o {r} vira sobre o {t}'],
    popular: ['Tinha tudo na mão: {r} vira em cima do {t}', 'Festa durou pouco: {s} para o {r}'],
    corneta: ['Fez o mais difícil e entregou o resto', 'O {t} vencia. Aí lembrou quem é'],
    chapa: ['Virada injusta: {t} fez por merecer mais'],
  },
  'L:derby': {
    any: ['{t} perde o clássico para o {r}: {s}', 'O clássico é do {r}', '{r} leva a melhor no clássico'],
    serio: ['{r} vence o clássico e aumenta a cobrança no {t}', 'Derrota no clássico expõe o {t}'],
    popular: ['Amanhã ninguém trabalha de camisa do {t}', 'Desliga o celular: o {r} ganhou o clássico', 'Vai ter que aguentar o vizinho'],
    corneta: ['Clássico não se joga, se ganha. O {t} jogou, e mal', 'Perder faz parte. Perder para o {r}, não', 'O {r} manda no pedaço, e o {t} paga o aluguel'],
    chapa: ['Clássico escapa por detalhes'],
  },
  'L:shame': {
    any: ['Zebra: {t} perde para o {r}', '{t} cai diante de um rival inferior', 'Favorito, {t} dá vexame contra o {r}'],
    serio: ['{t} subestima o {r} e perde', 'Tropeço do favorito: {r} vence o {t} por {s}'],
    popular: ['Pega a zebra! O {r} derruba o {t}', 'O bolão foi para o espaço: {r} {ga} a {gf}'],
    corneta: ['Perdeu para o {r}. Pode ler de novo', 'O {r} ganhou, e nem o {r} acreditou', 'Salto alto quebra no primeiro buraco'],
    chapa: ['Futebol tem disso: {r} surpreende o {t}'],
  },
  'L:kind': {
    any: ['{t} cai de pé diante do {r}', '{t} vende caro a derrota para o {r}', '{t} dá trabalho ao favorito, mas perde'],
    serio: ['Apesar da derrota, {t} faz jogo digno contra o {r}'],
    popular: ['Perdeu, mas pode olhar no espelho'],
    corneta: ['Jogou bem e perdeu. Troféu de consolação não tem', 'Derrota honrosa: muito aplauso e zero ponto'],
    chapa: ['Orgulho na derrota: {t} encara o {r} de igual para igual'],
  },
  'L:run': {
    any: ['{t} perde a {losses}ª seguida', 'Crise: {t} chega a {derrotas} derrotas em sequência', 'Mais uma: {t} não sabe o que é pontuar há {derrotas} rodadas'],
    serio: ['Sequência de {derrotas} derrotas põe o {t} em xeque', '{t} afunda: {derrotas} rodadas, nenhum ponto'],
    popular: ['Alguém acende a luz: {derrotas} seguidas', 'Está feia a coisa: {t} perde outra'],
    corneta: ['{cDerrotas} derrotas seguidas. É recorde ou é método?', 'O {t} tem regularidade: perde toda rodada', 'Sugestão ao {t}: na próxima, não ir'],
    chapa: ['Momento difícil pede união no {t}', '{t} perde de novo, mas o grupo segue fechado'],
  },
  'L:down': {
    any: ['Derrota põe o {t} na zona de rebaixamento', '{t} perde e entra no grupo da queda', '{t} é {pos} e liga o alerta'],
    serio: ['Com {pts}, {t} abre a semana na zona da queda', 'Tabela aperta: {t} é o {pos} {na_liga}'],
    popular: ['Olha o buraco! {t} na zona', 'Vai precisar de escada: {t} é {pos}'],
    corneta: ['Zona de rebaixamento, fale com o {t}', 'O {t} achou um lugar na tabela, e é lá embaixo'],
    chapa: ['Hora de abraçar o time: {t} precisa reagir'],
  },
  'L:ten': {
    any: ['Com um a menos, {t} perde para o {r}', 'Expulsão de {expulso} complica, e o {t} perde'],
    corneta: ['{expulso} foi tomar banho mais cedo e levou o time junto'],
    popular: ['{expulso} expulso, {t} derrotado'],
    serio: ['Vermelho de {expulso} muda o jogo contra o {r}'],
  },
  // ---------- assuntos que roubam a capa ----------
  'ref:against': {
    any: ['Erro de arbitragem marca {t} e {r}', 'Lance polêmico: {lanceMin}', '{juiz} erra, e o {t} reclama com razão'],
    serio: ['Arbitragem interfere no resultado de {t} e {r}', 'Imagem mostra erro contra o {t}'],
    popular: ['Cadê os óculos do juiz? {t} sai prejudicado', 'Tungaram o {t}!'],
    corneta: ['O juiz errou, e desta vez não foi desculpa', 'Até o corneteiro viu: erraram contra o {t}'],
    chapa: ['{t} joga contra doze', 'Assim fica difícil: erro prejudica o {t}'],
  },
  'ref:for': {
    any: ['Erro de arbitragem ajuda o {t}', 'Lance polêmico favorece o {t}: {lanceForMin}', '{r} reclama de {juiz}, e tem motivo'],
    serio: ['Resultado do {t} tem erro de arbitragem no caminho'],
    popular: ['O juiz deu uma mãozinha', 'Sorte, bola e {juiz} ajudaram o {t}'],
    corneta: ['Com doze fica mais fácil', 'Manda uma cesta de café da manhã para {juiz}'],
    chapa: ['Lance discutido não tira o brilho do {t}'],
  },
  brawl: {
    any: ['Confusão na torcida para {t} e {r}', 'Futebol vira segundo plano: jogo do {t} é interrompido'],
    serio: ['Tumulto na arquibancada pode levar o {t} ao tribunal'],
    popular: ['Que papelão: confusão para o jogo do {t}'],
    corneta: ['Brigaram na arquibancada mais do que em campo'],
    chapa: ['Minoria mancha a festa do {t}'],
  },
  // Briga entre jogadores durante o jogo.
  fight: {
    any: ['Jogo de {t} e {r} tem futebol e empurra-empurra', 'O tempo fecha em {t} e {r}, e o juiz puxa o vermelho', [(f) => f.brigao, '{brigao} e {brigaoR} se estranham em {t} e {r}']],
    serio: ['Nervos à flor da pele marcam {t} e {r}', [(f) => f.brigao, 'Expulsão de {brigao} por briga preocupa o {t}']],
    popular: ['A chapa esquentou! Deu briga em {t} e {r}', [(f) => f.brigao, '{brigao} trocou a bola pelo empurrão']],
    corneta: ['Se marcassem o adversário como se empurram, seria outro time', [(f) => f.brigao, '{brigao} brigou por tudo, menos pela bola']],
    chapa: ['Raça de sobra: {t} não leva desaforo do {r}'],
  },
  // Confusão geral depois do apito.
  storm: {
    any: ['Jogo acaba, confusão começa: {stormN} expulsos em {t} e {r}', 'O pau quebra depois do apito de {t} e {r}, e sobra vermelho', [(f) => f.stormAll, 'Ninguém escapou: juiz expulsa todo mundo em {t} e {r}']],
    serio: ['Confusão geral em {t} e {r} vai parar no tribunal', '{stormN} expulsos depois do fim: {t} e {r} perdem a cabeça', [(f) => f.stormAll, 'Súmula de {t} e {r} tem todos os jogadores expulsos']],
    popular: ['Sobrou para todo mundo! {stormN} vermelhos em {t} e {r}', 'Banco, titular e roupeiro: todo mundo na confusão de {t} e {r}', [(f) => f.stormAll, 'Expulsou geral! Faltou vermelho em {t} e {r}']],
    corneta: ['Enfim o {t} mostrou vontade. Pena que o jogo já tinha acabado', '{juiz} gastou o cartão: {stormN} expulsos'],
    chapa: ['{t} se une até na hora errada', 'Clima quente no fim não apaga a entrega do {t}'],
  },
  closed: {
    any: ['Em estádio vazio, {t} faz {gf} a {ga} contra o {r}', 'Portões fechados, eco e {t} {gf} a {ga}'],
    popular: ['Dava para ouvir a chuteira: {t} joga sem torcida'],
    corneta: ['Sem ninguém para vaiar, sobrou para o quero-quero'],
    serio: ['Punido, {t} enfrenta o {r} sem torcida'],
  },
};

// Linha fina da manchete: dois recortes, sem repetir o título. Depois dela vem a tabela.
export const DECKS = {
  W: [
    [(f) => f.autores && f.gf <= 4, '{cGols}: {autores}.'], [(f) => f.shots > f.shotsR, 'Foram {shots} finalizações contra {shotsR} do adversário.'], [(f) => f.saves >= 3, '{goleiro} fez {savesW} defesas e segurou o resultado.'],
    [(f) => f.ga === 0, 'A defesa passou o jogo sem ser vazada.'], [(f) => f.home && f.attendance > 0, '{publico} pessoas viram de perto.'], [(f) => f.starGrade >= 7.5, '{star} levou a maior nota do jogo, {starG}.'], [(f) => f.unbeaten >= 4, 'Já são {invicto} jogos sem perder.'],
  ],
  D: [
    [(f) => f.gf > 0 && f.gf <= 4, '{cGols}: {autores}.'], 'Nos números, {shots} finalizações do {t}, {shotsR} do {r}.', [(f) => f.saves >= 3, '{goleiro} apareceu {savesW} vezes para evitar o pior.'],
    [(f) => f.home && f.attendance > 0, '{publico} pessoas foram ao estádio e saíram sem saber se aplaudiam.'], [(f) => f.unbeaten >= 4, 'A série sem derrota chega a {invicto} jogos.'], [(f) => f.winless >= 3, 'O time não vence há {jejum} jogos.'],
  ],
  L: [
    [(f) => f.gf > 0 && f.gf <= 4, '{autores} {marcou} para o {t}.'], [(f) => f.shotsR > f.shots, 'O {r} finalizou {shotsR} vezes; o {t}, {shots}.'], [(f) => f.shots >= f.shotsR && f.shots > 1, 'O time chutou {shots} vezes e saiu com pouco.'],
    [(f) => f.reds.length > 0, 'A expulsão de {expulso} pesou.'], [(f) => f.perdeu, '{perdeu} perdeu pênalti.'], [(f) => f.home && f.attendance > 0, '{publico} pessoas foram embora em silêncio.'], [(f) => f.losses >= 2, 'É a {losses}ª derrota seguida.'], [(f) => f.winless >= 4, 'O jejum de vitórias chega a {jejum} jogos.'],
  ],
};

export const TABLE = {
  up: ['O {t} sobe na tabela: {pos} lugar e {pts}.', 'Agora são {pts} e o {pos} lugar {na_liga}.', 'Com {pts}, o time passa para {pos}.', 'Com o resultado, o {t} sobe para o {pos} lugar, com {pts}.', 'O {t} ganha terreno e aparece em {pos}, com {pts}.', 'Na tabela, subida para {pos}: {pts}.'],
  down: ['Com {pts}, o time vê gente passar e fica em {pos}.', 'A rodada custou posição: {pos} lugar, {pts}.', 'O {t} agora é {pos} {na_liga}, com {pts}.', 'O {t} cai para o {pos} lugar, com {pts}.', 'Na tabela, o time escorrega para {pos}.', 'O {t} perde posição e fica em {pos}, com {pts}.'],
  same: ['São {pts} e o mesmo {pos} lugar de antes.', 'Nada muda na classificação: {pos}, com {pts}.', 'O {t} segue em {pos}, com {pts}.', 'A tabela não se mexe: {pos} lugar, {pts}.', 'O time continua em {pos} {na_liga}, com {pts}.'],
  lead: ['Primeiro lugar, {pts} e todo mundo atrás.', 'Com {pts}, o {t} segue na frente do pelotão.', 'O {t} é líder {da_liga}, com {pts}.', 'Lá em cima, o {t} olha todo mundo pelo retrovisor: {pts}.', [(f) => f.folga >= 3, 'A liderança tem folga de {folga} pontos.'], [(f) => f.folga === 0, 'O {t} é líder nos critérios de desempate, com {pts}.']],
  zone: ['O {t} é {pos} e está na zona de rebaixamento, com {pts}.', 'Hoje, o {t} cairia: {pos} lugar, {pts}.'],
};
export const NEXT = ['Depois disso, o {t} {prox}.', 'Fica a expectativa para a rodada seguinte, quando o {t} {prox}.', 'Não há muito tempo para pensar: o {t} {prox}.', 'Vem aí outra prova: o {t} {prox}.', 'Na próxima rodada, o {t} {prox}.', 'Agora o {t} {prox}.', 'O próximo compromisso já tem cara: o {t} {prox}.', [(f) => f.nextDerby, 'E vem clássico: o {t} {prox}.'], [(f) => f.left <= 3, 'Restando {faltam}, o {t} {prox}.']];

// ---------- crônica ----------
export const CHRON_TITLES = {
  storm: ['O apito final e os {stormN} expulsos', 'A bola parou, a confusão deixou {stormN} expulsos', 'Depois do apito, {stormN} cartões vermelhos'],
  W: ['O barulho bom da vitória', 'Quando o time e a torcida respiram juntos', 'Como o {t} resolveu o {r}', 'A vitória contada de trás para a frente', [(f) => f.ga === 0, 'O gol que ninguém levou também conta'], 'Um dia para guardar no bolso', [(f) => f.starGrade >= 7.5, 'O jogo que {star} contou do jeito dele'], 'Três pontos e uma história', 'O {t} achou o fio da meada', [(f) => f.diff === 1, 'Um gol de diferença e o mundo inteiro mais leve'], 'Vencer é um verbo curto', [(f) => f.home, 'A casa voltou a ter dono'], [(f) => !f.home, 'Viagem de volta com o rádio alto']],
  'W:big': ['O dia em que a rede não descansou', 'Quando tudo que se chuta entra', 'Goleada também se escreve com calma', 'O {r} pediu a conta cedo', 'Um placar para emoldurar', 'A bola achou o caminho e decorou'],
  'W:back': ['Primeiro o tombo, depois a escada', 'O jogo começou duas vezes', 'Como se levanta um time', 'A arte de não acreditar no placar', 'Do lado errado ao lado certo da conta'],
  'W:late': ['Quem espera o fim sabe por quê', 'O minuto que valeu a semana', 'A pressa do relógio e a calma de {autor}', 'Paciência também faz gol', 'O apito estava na boca, a bola estava na rede'],
  D: ['Meio copo', 'O jogo pediu um dono e não achou', 'Entre {t} e {r}, uma linha', 'Dividir a conta', [(f) => f.gf > 0, 'Gol para lá, gol para cá, e fim'], 'Um ponto e duas opiniões', 'O empate é uma conversa pela metade', 'Nem festa, nem velório', 'O jogo que ninguém levou', [(f) => f.ga === 0, 'O zero também tem os seus autores'], 'Um para cada lado da mesa', 'O dia em que a tabela quase não se mexeu', 'Empatar também cansa', 'A história que ficou sem último capítulo', 'Dois times e a mesma dúvida', 'Pontos repartidos, razão também', 'O que cabe em um ponto', 'Aperto de mão e cada um para o seu canto'],
  L: ['O que faltou ao {t}', 'Anotações de um dia torto', 'O {r} fez a pergunta, o {t} não soube responder', 'Um jogo para rever com a luz acesa', [(f) => !f.home, 'Longe de casa e longe do jogo'], 'A arte difícil de perder', 'O caminho de casa ficou mais longo', [(f) => f.diff === -1, 'Faltou um, sobrou pergunta'], 'O que o placar não esconde', 'Perder ensina, mas cobra caro a aula', [(f) => f.home, 'Silêncio na saída do estádio'], 'Tem dia em que a bola não conversa', 'A derrota chega antes do apito', 'O {r} levou os pontos, o {t} levou as perguntas', 'Páginas que o torcedor pula', 'O que se diz depois de perder', 'Um jogo de costas para o gol'],
  'L:big': ['Quando o jogo vira aula, e o aluno é você', 'Relato de um naufrágio', 'Nada deu certo, e isso também é notícia', 'O placar falou sozinho', 'O tamanho de uma queda', 'Depois do terceiro gol, só resta escrever', 'Um placar que não pede explicação, pede silêncio', 'Quando a rede cansa do lado errado', 'O {r} não teve pena, e nem precisava'],
  'L:late': ['Faltava tão pouco', 'O fim do jogo não perdoa distração', 'A última página estava em branco', 'Quase é a palavra mais cruel do futebol', 'O ponto que escapou na porta', 'O relógio torceu para o {r}'],
  'L:blown': ['A vantagem que não se guardou', 'Da festa ao silêncio em um jogo só', 'O primeiro capítulo prometia outro livro', 'Estar na frente não é chegar', 'O gol que envelheceu depressa', 'Quem abre a porta precisa saber fechar'],
};

export const OPENERS = {
  W: {
    any: ['O {t} venceu o {r} por {s} {onde} e fez o dever da rodada.', [(f) => f.home && f.attendance > 0, 'Diante de {publico} pessoas, o {t} bateu o {r} por {s}.'], [(f) => !f.home, 'Na casa do {r}, o {t} fez {s} e voltou com a bagagem cheia.'], [(f) => f.fav, 'Era favorito e jogou como favorito: {t} {gf} a {ga} no {r}.']],
    serio: ['Sem alarde, o {t} venceu o {r} por {s} e mostrou que entendeu o jogo antes do adversário.', [(f) => f.posseN >= 55, 'Com {posse} de posse de bola, o {t} ditou o ritmo e venceu o {r} por {s}.'], [(f) => f.posseN <= 45, 'O {t} deu a bola ao {r}, escolheu onde esperar e venceu por {s}.']],
    popular: ['Pode botar a mesa: o {t} ganhou do {r} por {s}.', 'O {t} chegou e resolveu: {s} no {r}, sem pedir licença.'],
    corneta: ['Vamos com calma, mas vamos: o {t} venceu o {r} por {s}.', 'O caderninho de reclamação ficou em branco por um dia: {s} no {r}.'],
    chapa: ['Foi bonito de ver: o {t} honrou a camisa e venceu o {r} por {s}.', 'Mais uma prova de que o trabalho é sério: {s} no {r}.'],
  },
  'W:big': {
    any: ['Não teve jogo, teve goleada: o {t} fez {s} no {r} {onde}.', 'O {t} abriu a torneira e não achou o registro: {s} no {r}.', 'Tudo que o {t} tentou deu certo na goleada por {s} sobre o {r}.'],
    corneta: ['Ninguém vai acreditar em mim, porque eu vivo reclamando, mas foi {s} no {r}, e foi pouco.'],
  },
  'W:back': { any: ['O {r} saiu na frente, e o {t} respondeu com juros: {s}, de virada.', 'Por um bom tempo o roteiro era de derrota. O {t} rasgou o papel e venceu o {r} por {s}.'] },
  'W:late': { any: ['O empate já estava assinado quando {autor} apareceu {autorMin} e deu a vitória ao {t}: {s}.', 'O {t} venceu o {r} por {s} com um gol que muita gente só ouviu do corredor de saída.'] },
  'W:derby': { any: ['Clássico não aceita desculpa, e o {t} não precisou de nenhuma: {s} no {r}.', 'O {t} venceu o {r} por {s}, e clássico vencido vale por conversa de semana inteira.'] },
  D: {
    any: ['{t} e {r} ficaram no {s} {onde}, e cada um foi embora com a sua versão.', 'O placar de {s} entre {t} e {r} contou a verdade: ninguém foi melhor por tempo bastante.', [(f) => f.ga === 0, 'Não teve gol entre {t} e {r}. Teve disputa, teve falta e teve muita bola devolvida.']],
    serio: [[(f) => f.shots > f.shotsR * 1.3, 'O {t} chutou mais, teve mais o jogo e mesmo assim não passou do {s} com o {r}.'], [(f) => f.shotsR > f.shots * 1.3, 'O {r} foi mais perigoso, e o {s} acabou de bom tamanho para o {t}.'], 'Equilíbrio é a palavra do {s} entre {t} e {r}.'],
    popular: ['Ficou no {s}, e o torcedor do {t} passou o jogo decidindo se roía a unha ou o ingresso.'],
    corneta: ['Fui ver futebol e trouxe um empate: {s} com o {r}.', 'O {t} empatou com o {r} em {s} e achou que estava bom. Não estava.'],
    chapa: ['Em jogo duro e bem disputado, o {t} somou um ponto contra o {r}: {s}.'],
  },
  'D:saved': { any: ['Quando a derrota já parecia certa, {tieName} deixou tudo igual, e o {t} saiu com um {s} do jogo contra o {r}.'] },
  'D:lost': { any: ['O {t} teve o jogo na mão, olhou para o relógio cedo demais e cedeu o {s} ao {r}.', 'Vencia o {t}. Empatou o {r}. Entre uma frase e outra, foram-se dois pontos: {s}.'] },
  L: {
    any: ['O {t} perdeu para o {r} por {s} {onde} e ficou devendo resposta.', [(f) => f.home && f.attendance > 0, 'Diante de {publico} pessoas, o {t} caiu por {s} para o {r}.'], [(f) => !f.home, 'Na casa do {r}, o {t} fez pouco e perdeu por {s}.']],
    serio: [[(f) => f.shots >= f.shotsR, 'O {t} não jogou menos que o {r}. Errou mais perto do gol, e isso custou um {s}.'], [(f) => f.shotsR > f.shots * 1.3, 'O {r} mandou no jogo do começo ao fim e venceu o {t} por {s}.'], [(f) => f.gf === 0, 'Faltou ao {t} a última bola. O {r} teve a dele e venceu por {s}.']],
    popular: ['Dia de voltar para casa em silêncio: {s} para o {r}.', 'Não era dia. O {r} fez {s}, e o {t} não achou resposta.'],
    corneta: ['O {t} perdeu por {s} para o {r}, e eu perdi a paciência antes do intervalo.', 'Escrevo sobre a derrota por {s} para o {r} porque sou pago para isso.'],
    chapa: ['Não faltou entrega ao {t} na derrota por {s} para o {r}.', 'O resultado não veio, mas o {t} lutou: {s} para o {r}.'],
  },
  'L:big': {
    any: ['Foi {s}, e o {t} saiu de campo sem achar por onde começou o estrago.', 'O {r} fez {s} no {t} com uma facilidade que assusta mais que o placar.'],
    serio: ['A goleada por {s} para o {r} não foi acidente: o {t} perdeu o meio, perdeu a calma e perdeu o jogo.'],
    corneta: ['{s}. Eu podia parar por aqui, mas o patrão pediu texto.'],
    chapa: ['Há dias em que nada funciona, e o {t} teve um deles contra o {r}: {s}.'],
  },
  'L:late': { any: ['O {t} segurou o {r} até onde deu. Deu até {winMinute} minutos: {s}.', 'Um ponto escapou do {t} {autorMin}, e o {r} venceu por {s}.'] },
  'L:blown': { any: ['O {t} saiu na frente, acreditou que bastava e levou a virada do {r}: {s}.'] },
  storm: { any: ['{t} e {r} jogaram bola até o apito. Depois dele, os dois bancos invadiram o campo, e {juiz} mostrou {stormN} vermelhos.', 'O placar já estava fechado quando o tempo fechou: {stormN} expulsos entre {t} e {r}, com a turma do deixa-disso no meio.'] },
  'L:derby': { any: ['Clássico perdido pesa em dobro, e o {t} vai carregar este {s} para o {r} por um bom tempo.'] },
};

// Se a abertura contou a confusão, complete com o resultado. Se contou o jogo, dê a notícia dos cartões.
export const STORM_DETAIL = {
  placar: ['O placar no apito final era {t} {gf} x {ga} {r}.', 'O placar ficou como estava. {t} {gf} x {ga} {r}.'],
  apito: ['Depois do apito teve outro jogo, de empurrão e dedo na cara, e {juiz} expulsou {stormN}.', 'A bola já tinha parado quando começou o empurra-empurra. Na súmula, {stormN} cartões vermelhos.'],
};

// Tempero: um fato lateral que caiba no jogo. No máximo um por crônica.
export const COLOR = [
  [(f) => f.swing < 0, 'O jogo teve um erro grave de {juiz}. {lance}: a imagem não deixa dúvida.'],
  [(f) => f.swing < 0, 'Impossível contar esta história sem o lance do apito: {lanceMin}.'],
  [(f) => f.swing > 0, 'Convém registrar: {lanceForMin}. O {r} tem do que reclamar.'],
  [(f) => f.swing === 0 && f.errAgainst > 0, '{juiz} deixou passar um erro no caminho: {lanceMin}.'],
  [(f) => f.perdeu, '{perdeu} teve um pênalti para mudar o jogo e não mudou.'],
  [(f) => f.expulso && f.diff > 0, 'E isso com um a menos: {expulso} levou o vermelho.'],
  [(f) => f.expulso && f.diff <= 0, 'O vermelho de {expulso} tirou do {t} o pouco de fôlego que havia.'],
  [(f) => f.redsR > 0 && f.diff <= 0, 'E o {r} terminou com um a menos, o que só piora a conta.'],
  [(f) => f.redsR > 0 && f.diff > 0, 'Ajudou o vermelho do lado de lá.'],
  [(f) => f.fight && f.brigao, '{brigao} e {brigaoR} se estranharam, o tempo fechou, e {juiz} levou a mão ao bolso.'],
  [(f) => f.fight && !f.brigao, 'Teve empurra-empurra no caminho, e o vermelho sobrou para o lado de lá.'],
  [(f) => f.brawl, 'A arquibancada estragou parte do espetáculo: houve confusão, e o jogo parou.'],
  [(f) => f.mosaic, 'A torcida fez a parte dela, com mosaico e papel picado na entrada do time.'],
  [(f) => f.protest, 'Antes da bola rolar, a torcida já tinha dado o recado com faixa e braço cruzado.'],
  [(f) => f.flares, 'Teve sinalizador, teve fumaça e teve jogo parado esperando o ar limpar.'],
  [(f) => f.closed, 'Sem torcida, deu para ouvir cada grito do banco.'],
  [(f) => f.full && f.attendance > 0, 'Não cabia mais ninguém no estádio.'],
  [(f) => f.empty, 'Sobrou cimento na arquibancada: {publico} pessoas.'],
  [(f) => f.saves >= 5, '{goleiro} trabalhou por dois: foram {savesW} defesas.'],
  [(f) => f.kid, 'Anote o nome de {kid}, cria da base, que estreou entre os adultos.'],
  [(f) => f.novo, '{novo} fez a primeira partida com a camisa do {t}.'],
  [(f) => f.machucado, 'A má notícia ficou no departamento médico: {machucado} saiu com lesão.'],
  [(f) => f.hat && f.result === 'W', '{hat} fez {hatN} e podia pedir a bola emprestada para sempre.'],
];
export const CLOSERS = {
  W: ['Vitória não resolve tudo, mas arruma a semana.', 'Fica a sensação de que dá para querer mais.', [(f) => f.below > 0, 'Ainda é pouco para a meta da diretoria, mas é por aí.'], [(f) => f.lead, 'Quem olha para baixo agora é o {t}.'], [(f) => f.wins >= 3, 'E já virou costume.']],
  D: ['Um ponto não muda a vida de ninguém. Vários, mudam.', 'O campeonato é longo, e a paciência nem tanto.', [(f) => f.winless >= 3, 'Faz {jejum} jogos que a vitória não aparece.'], [(f) => f.unbeaten >= 4, 'Perder, o {t} não perde: são {invicto} jogos.']],
  L: ['A próxima rodada não espera ninguém arrumar a casa.', 'Tem treino, tem conversa e tem cobrança pela frente.', [(f) => f.losses >= 3, '{cDerrotas} seguidas pedem mais que discurso.'], [(f) => f.down, 'E a tabela, hoje, é mais assustadora que o jogo.'], [(f) => f.lead, 'A liderança ainda está lá. A folga é que encolheu.']],
};

// ---------- notas ----------
export const GRADE_NOTES = {
  gk: {
    top: ['Fechou o gol e guardou a chave.', 'Pegou o que dava e o que não dava.', [(p) => p.saves >= 3, 'Foram {saves} defesas. Merece jantar por conta do ataque.'], 'Segurança do primeiro ao último chute.'],
    ok: ['Fez o que se pede de um goleiro.', 'Pouco exigido, não complicou.', 'Sem culpa no que aconteceu.', 'Seguro quando chamado.'],
    bad: ['Saiu mal do gol e saiu mal do jogo.', 'Deixou a zaga em pânico.', [(p) => p.ga >= 2, 'Buscou a bola na rede {ga} vezes.'], 'Dia de luva trocada.'],
  },
  scorer: {
    top: [[(p) => p.scored === 1, 'Fez o gol e ainda ajudou lá atrás.'], [(p) => p.scored >= 2, '{scored} gols e a chave da cidade.'], [(p) => p.scored >= 2, 'Dois toques na área, dois problemas para o rival.'], 'Apareceu quando o time precisava.', 'Decidiu. O resto é conversa.', [(p) => p.scored === 1, 'Uma chance, um gol, uma nota alta.']],
    ok: ['Fez o gol e sumiu no resto.', 'O gol salva a nota.', 'Marcou, mas participou pouco.'],
    bad: ['Fez gol e fez bobagem, nesta ordem.', 'Nem o gol disfarça a atuação.'],
  },
  DEF: {
    top: ['Limpou a área o jogo inteiro.', 'Tranquilo como quem passeia.', 'Ganhou todas no alto e no chão.', 'O atacante deles volta para casa sem nome.', 'Um muro com chuteira.', 'Antecipou, cortou e ainda saiu jogando.'],
    ok: ['Cumpriu a marcação sem inventar.', 'Correto na defesa, tímido no apoio.', 'Fez o simples, e o simples basta.', 'Alternou corte bom e chutão.'],
    bad: ['Sofreu do começo ao fim.', 'Deu espaço, e espaço vira gol.', 'Perdeu a corrida e o duelo.', 'Marcou de longe, e de longe não se marca.', 'Deixou uma avenida nas costas.', 'Chegou atrasado em quase tudo.'],
  },
  MID: {
    top: ['O time respirou pelos pés dele.', 'Achou espaço onde não tinha.', 'Correu por dois e pensou por três.', 'Dono do meio-campo.'],
    ok: ['Ajudou a marcar, criou pouco.', 'Tocou de lado e não comprometeu.', 'Alternou bons e maus momentos.', 'Discreto, mas presente.'],
    bad: ['Nem marcou, nem criou.', 'O jogo passou por cima dele.', 'Sumiu no meio do jogo.', 'Errou o passe fácil e tentou o difícil.', 'Assistiu ao jogo de um lugar privilegiado.', 'Lento para marcar, lento para sair.'],
  },
  ATT: {
    top: ['Deu trabalho o jogo inteiro, mesmo sem marcar.', 'Só faltou o gol.', 'Arrastou a zaga e abriu caminho.'],
    ok: ['Brigou muito, chutou pouco.', 'Lutou sozinho lá na frente.', 'Buscou o jogo, mas a bola não chegou.', [(p) => p.chances >= 2, 'Teve chance e faltou capricho.']],
    bad: ['Correu para onde a bola não foi.', 'Uma sombra na área.', 'A bola queimou no pé.', 'Isolado, e fez por onde.', [(p) => p.chances >= 2, 'Perdeu gol que não se perde.'], 'Passou o jogo de braço aberto, reclamando.', 'O zagueiro agradece a companhia.'],
  },
  red: ['Expulso. Deixou o time na mão.', 'Vermelho e chuveiro frio.', 'Perdeu a cabeça e o resto do jogo.'],
  storm: ['Jogou uma partida e brigou outra. A nota é da primeira.', 'Expulso depois do apito. O chuveiro ia ser o mesmo; o gancho, não.', 'Entrou na confusão do fim e sai da próxima rodada.'],
  penalty: ['Perdeu pênalti. A nota já diz o resto.', 'Bateu mal o pênalti, e o jogo mudou de cara.'],
  hurt: ['Saiu com lesão. Fica a torcida pela volta.', 'Deixou o campo com dores.'],
  kid: ['O garoto não sentiu o peso da camisa.', 'Cria da casa com atrevimento de gente grande.', 'Menino ainda, mas pediu a bola.', 'Joga como quem ainda está na rua de casa, e isso é elogio.', 'Idade de reserva, bola de titular.', 'Errou pouco e se escondeu menos ainda.'],
  sub: ['Entrou e deu fôlego novo.', 'Entrou com vontade.', 'Mexeu pouco no jogo.'],
};

export const NOTES_STORY = {
  titles: {
    W: ['Notas: {star} é o melhor na vitória do {t}', 'As notas do {t}: {star} leva {starG}', '{star} puxa a fila nas notas do {t}', 'Quem foi bem e quem ganhou no embalo', 'De {starG} a {flopG}: as notas da vitória sobre o {r}', 'Média {mean}: o boletim do {t} contra o {r}', '{starG} para {star}: veja as notas do {t}', 'Notas da vitória: {star} lá em cima', 'Boletim azul: as notas da vitória do {t}', 'Nota a nota, a vitória sobre o {r}', 'Até {flop} saiu sorrindo: as notas do {t}'],
    D: ['Notas: {star} salva a pele no {s}', 'As notas do {t} no empate com o {r}', '{star} se destaca, e o resto fica na média', 'Média {mean}: o {t} que empatou com o {r}', 'De {starG} a {flopG}: as notas do {s}', '{star} vai bem, {flop} vai mal: as notas do empate', 'Notas do empate: {starG} para {star}', 'Boletim dividido: as notas do {t} no {s}', '{flop} fica com {flopG} no empate do {t}', 'Nota a nota, o empate com o {r}', 'Quem valeu o ponto? As notas do {t}'],
    L: ['Notas: {flop} vai mal na derrota do {t}', 'As notas do {t}: pouca coisa se salva', 'Só {star} escapa nas notas do {t}', 'Boletim vermelho: as notas da derrota', 'Média {mean}: o retrato da derrota para o {r}', '{flopG} para {flop}: as notas do {t}', 'De {starG} a {flopG}: quem se salvou contra o {r}', 'Notas: {star} tenta, {flop} afunda', 'As notas da derrota: {star} foi o melhor do {t}', '{star} faz a parte dele, e o {t} perde mesmo assim', 'O {r} venceu: veja as notas do {t}', 'Nota a nota, a derrota do {t} para o {r}', 'Quem se salvou no {s}: as notas do {t}', '{starG} para {star}, {flopG} para {flop}: o boletim da derrota', 'Média {mean}: o {t} fica devendo', '{flop} leva {flopG} e fecha a lista do {t}', 'Do melhor ao pior: o {t} contra o {r}', 'Notas: {star} é o melhor em jogo ruim do {t}', 'Prova difícil: as notas do {t} contra o {r}', 'Boletim do {t}: {star} passa, {flop} fica em recuperação'],
  },
  text: ['Craque do jogo: {star}, nota {starG}. {starNote} Pior em campo: {flop}, nota {flopG}. {flopNote} Média do time: {mean}.', 'Melhor: {star} ({starG}). {starNote} Pior: {flop} ({flopG}). {flopNote} O time fechou com média {mean}.', 'No alto, {star}, com {starG}. {starNote} No fundo, {flop}, com {flopG}. {flopNote} Média geral: {mean}.'],
};

// ---------- vídeo do canal ----------
// Título de miniatura: exagero, caixa-alta e um ponto de exclamação no máximo.
export const VIDEOS = {
  W: ['GRITEI TANTO QUE O CARTEIRO GRITOU JUNTO', 'VÍDEO CURTO PORQUE TENHO QUE COMEMORAR', 'O {RU} PASSOU POR AQUI? PASSOU MAL', 'GANHAMOS! Mostrei a tabela para o meu gerente', [(f) => f.diff === 1, 'SOFRI COMO SE FOSSE FINAL, E ERA RODADA COMUM'], [(f) => !f.home, 'GANHAMOS NA CASA DELES E EU LIMPEI OS PÉS NA SAÍDA'], [(f) => f.ga === 0, 'NINGUÉM FAZ GOL NESSE TIME! (hoje)'], 'O {TU} GANHOU E EU NÃO SEI O QUE FAZER COM AS MÃOS', 'ASSISTI AO JOGO DE JOELHOS E VALEU A PENA', '{STAR} JOGA MUITO, E EU POSSO PROVAR', 'REAGINDO AO {RU} TENTANDO JOGAR BOLA', 'TRÊS PONTOS, UMA CAMISA RASGADA E ZERO VOZ', [(f) => f.pressure >= 45, 'RETIRO O QUE EU DISSE (só por hoje)'], [(f) => f.wins >= 2, 'JÁ PODE SONHAR? Fiz as contas e chorei'], [(f) => f.climbed, 'OLHA A TABELA! O {TU} É {posU}!']],
  'W:big': ['{gf} A {ga}: TIVE QUE PAUSAR PARA RESPIRAR', 'PERDI A CONTA DOS GOLS NO MEIO DO VÍDEO', 'O {RU} PEDIU CARONA PARA IR EMBORA', 'MELHOR TIME DO MUNDO? {gf} motivos para dizer que sim', '{gf} GOLS! O MEU GRITO ACABOU NO TERCEIRO', 'ALGUÉM CONTOU? EU SÓ PULEI', 'VÍDEO LONGO PORQUE TEVE MUITO GOL'],
  'W:late': ['{AUTOR} QUASE ME MATA DO CORAÇÃO!', 'GOL {autorMinU}: MEU VIZINHO CHAMOU O SÍNDICO', 'EU JÁ TINHA DESLIGADO. RELIGUEI E GRITEI', 'O CORAÇÃO PEDIU ACRÉSCIMO', 'ABRACEI O ENTREGADOR. ELE ENTENDEU', '{autorMinU}! QUEM SAIU ANTES PERDEU'],
  'W:back': ['DO CHORO AO GRITO: A VIRADA COMPLETA', 'EU XINGUEI NO PRIMEIRO GOL. PERDÃO, TIME', 'VIRAMOS! E eu gravei a minha cara nos dois momentos', 'PEÇO DESCULPAS PELO QUE FALEI NO COMEÇO', 'VIRADA! O SOFÁ VIROU JUNTO', 'GUARDA O LENÇO E PEGA A BANDEIRA'],
  'W:derby': ['LIGUEI PARA O MEU CUNHADO QUE TORCE PRO {RU}', 'CLÁSSICO É NOSSO! Aluguei um carro de som', 'FUI DE CAMISA ATÉ A PADARIA. DUAS VEZES', 'HOJE EU LIGO PARA TODOS OS PARENTES', 'O {RU} PODE FICAR COM A DESCULPA. O CLÁSSICO É NOSSO'],
  'W:flat': ['GANHOU, MAS EU DORMI NO SEGUNDO TEMPO', 'PRECISAMOS FALAR DESTA VITÓRIA (é sério)', 'TRÊS PONTOS E NENHUM FUTEBOL: MINHA ANÁLISE', 'VENCEMOS FEIO, E EU ACHEI LINDO POR UM MINUTO', 'GANHAR ASSIM CANSA MAIS DO QUE PERDER'],
  'W:dog': ['NINGUÉM ACREDITAVA. NEM EU. OLHA O QUE FIZERAM!', 'DERRUBAMOS O {RU} E EU TENHO TESTEMUNHAS', 'O FAVORITO ERA O {RU}. ERA', 'RASGUEI O MEU PALPITE E ESTOU FELIZ', 'ZEBRA? AQUI É CAVALO DE CORRIDA!'],
  D: ['UM PONTO! JÁ PODE DIVIDIR EM DUAS VEZES?', 'O JOGO ACABOU E EU ESTAVA ESPERANDO COMEÇAR', 'EMPATAMOS. VOU FAZER UM CHÁ', 'QUEM GANHOU? NINGUÉM. QUEM SOFREU? EU', 'EMPATE É O NOVO VENCER? (não é)', 'PASSEI NOVENTA MINUTOS PARA ISSO?', 'EXPLIQUEI O EMPATE PARA A MINHA AVÓ E ELA DESLIGOU', '{sU}: ANALISEI CADA LANCE. FORAM POUCOS', [(f) => f.fav, 'EMPATAR COM O {RU} DEVIA DAR MULTA'], [(f) => f.dog, 'UM PONTO CONTRA O {RU}! ASSINO EMBAIXO'], 'EMPATAMOS, E O MEU PALPITE TAMBÉM NÃO SERVIU', 'NÃO SEI SE RECLAMO OU SE AGRADEÇO', 'UM PONTO É POUCO, MAS É MEU', 'FIZ FESTA PELA METADE'],
  'D:nil': ['0 A 0: EDITEI OS MELHORES MOMENTOS EM 4 SEGUNDOS', 'O JOGO SEM GOL MAIS LONGO DA MINHA VIDA', 'LAVEI A LOUÇA NO INTERVALO E FOI A MELHOR PARTE', 'ZERO A ZERO E EU GRITEI GOL DE TÉDIO', 'PROCUREI O GOL ATÉ DEBAIXO DO SOFÁ', 'O PLACAR TIROU FOLGA E NÃO AVISOU', 'REAGINDO A UM JOGO QUE NÃO ACONTECEU', 'A REDE SAIU DE CAMPO SEM UMA RUGA', 'GRAVEI O GOL DO TREINO PARA TER O QUE MOSTRAR', 'DOIS TIMES, UMA BOLA E NENHUMA IDEIA'],
  'D:lost': ['NÃO SE ENTREGA JOGO ASSIM!', 'ESTAVA GANHO! ESTAVA! (vídeo sem corte, com choro)', 'A VITÓRIA ESTAVA NO BOLSO. O BOLSO ERA FURADO', 'QUEM EMPRESTOU O NOSSO GOL PARA O {RU}?', 'EU JÁ TINHA ESCOLHIDO A MÚSICA DA VITÓRIA', 'DEVOLVE OS MEUS DOIS PONTOS, {TU}', 'COMEMOREI CEDO. NUNCA MAIS', 'A VITÓRIA FOI COMPRAR PÃO E NÃO VOLTOU', 'DOIS PONTOS CAÍRAM DO CAMINHÃO'],
  'D:saved': ['{TIE} ME DEVOLVEU O FIM DE SEMANA', 'EMPATE NO GRITO! Perdi a voz e achei a fé', '{TIE}, PODE PASSAR AQUI EM CASA PARA O ALMOÇO', 'JÁ ESTAVA ESCREVENDO A CARTA DE DESPEDIDA', 'PERDIDO? QUEM FALOU EM PERDIDO?', 'BUSCAMOS! Um ponto com gosto de três', 'PAREI DE RECLAMAR NO MEIO DA FRASE'],
  L: ['O {RU} GANHOU E EU PERDI A FOME', 'ISTO NÃO É UMA ANÁLISE, É UM DESABAFO', 'ALGUÉM TEM O TELEFONE DO TREINADOR?', 'PERDEMOS. O CULPADO TEM NOME, CPF E CHUTEIRA', 'VOU ASSISTIR DE COSTAS NA PRÓXIMA', 'EU PAGUEI INTERNET PARA ISSO?', [(f) => f.diff === -1, 'POR UM GOL! UM! EU FAZIA ESSE GOL'], [(f) => !f.home, 'VIAJAR PARA PERDER? EU PERDIA EM CASA'], 'CHEGA! VOU TORCER PARA O CAMPEONATO DE BOCHA', 'QUEM ESCALOU ISSO? Vou mostrar no quadro', 'VI O JOGO DUAS VEZES PARA SOFRER MELHOR', '{FLOP}, A GENTE PRECISA CONVERSAR', 'TIREI A CAMISA, DOBREI E GUARDEI. ATÉ AMANHÃ', [(f) => f.gf === 0, 'NEM UM GOL! Fiz um no quintal para compensar'], [(f) => f.pressure >= 50, 'PROFESSOR, RESPONDE ESTE VÍDEO'], [(f) => f.shots <= 5, '{shots} CHUTES NO JOGO INTEIRO. EU CONTEI'], 'TINHA UM ROTEIRO PARA A VITÓRIA. FICA PARA A PRÓXIMA', 'O MEU MICROFONE PEDIU DEMISSÃO', 'COMO EXPLICAR ISSO EM CASA? NÃO EXPLIQUEI', 'HOJE O VÍDEO É CURTO E O SUSPIRO É LONGO', 'CONTEI ATÉ DEZ. DEPOIS ATÉ CEM', 'ESSA DERROTA VEIO COM NOTA FISCAL'],
  'L:big': ['{ga} A {gf}: NÃO TEM EDIÇÃO QUE SALVE', 'APAGUEI O VÍDEO TRÊS VEZES. ESTE É O QUARTO', 'MEU CACHORRO SAIU DA SALA NO TERCEIRO GOL', 'VEXAME! VEXAME! E MAIS UM POUCO DE VEXAME', 'GOLEADA CONTRA: ASSISTI ENTRE OS DEDOS', 'PEDI TEMPO, MAS EU ESTAVA NO SOFÁ', 'O PLACAR PRECISOU DE MAIS TINTA', '{ga} GOLS SOFRIDOS E UMA CADEIRA QUEBRADA', 'ISSO NÃO FOI JOGO, FOI MUDANÇA COM CAMINHÃO', 'ALGUÉM CONFERE SE A TRAVE FECHA?', 'QUEM INVENTOU O REPLAY NÃO PENSOU EM MIM', 'VOU CONTAR OS GOLS PARA DORMIR'],
  'L:late': ['GOL {autorMinU}! JOGUEI O CONTROLE NA PAREDE', 'FALTAVA NADA! NADA!', 'JÁ TINHA SALVADO O VÍDEO DO EMPATE. APAGUEI', '{autorMinU}: EU QUERIA PULAR ESSA PARTE', 'ACABA, JUIZ! ACABA! NÃO ACABOU', 'O EMPATE ESTAVA NA PORTA DE CASA'],
  'L:blown': ['A GENTE ESTAVA GANHANDO. EU TENHO PRINT', 'COMO SE ENTREGA UM JOGO EM CINCO PASSOS', 'ESTAVA NA FRENTE, FUI PEGAR ÁGUA, ESTAVA ATRÁS', 'O NOSSO GOL FICOU SOZINHO NA FESTA', 'ABRIR O PLACAR É FÁCIL. FECHAR NINGUÉM ENSINOU', 'VIRADA É BOA QUANDO É DO NOSSO LADO'],
  'L:derby': ['NÃO VOU NO CHURRASCO. O {RU} VAI ESTAR LÁ', 'PERDER CLÁSSICO TINHA QUE SER PROIBIDO', 'MEU CUNHADO MANDOU ÁUDIO. NÃO VOU OUVIR', 'HOJE EU NÃO ATENDO TELEFONE DE PARENTE', 'AMANHÃ EU ENTRO NO TRABALHO PELOS FUNDOS', 'CLÁSSICO PERDIDO NÃO TEM LEGENDA'],
  'L:shame': ['PERDEMOS PARA O {RU}! PARA O {RU}!', 'O {RU}, GENTE. O {RU}', 'O FAVORITO ERA A GENTE. ERA', 'EU APOSTEI UM ALMOÇO NESSE JOGO', 'ATÉ O {RU} FICOU SURPRESO'],
  'L:run': ['{DERROTAS} SEGUIDAS: FIZ UMA PLANILHA DA DOR', 'PARA TUDO E TROCA A BOLA, DEVE SER ELA', 'EU AVISEI NA PRIMEIRA. JÁ FORAM {DERROTAS}', '{DERROTAS} DERROTAS E EU AINDA LIGO A CÂMERA', 'JÁ TENHO CARTÃO FIDELIDADE DE DERROTA', 'TROQUEI DE CAMISA, DE SOFÁ E DE LADO. NÃO ADIANTOU', 'O FUNDO DO POÇO TEM SUBSOLO?', '{DERROTAS} JOGOS PERDIDOS. FALTA ALGUÉM ASSUMIR', 'QUERO UMA VITÓRIA DE PRESENTE. ACEITO USADA', 'REUNIÃO DE EMERGÊNCIA NO MEU QUARTO', 'MINHA VOZ DE GOL ENFERRUJOU'],
  'ref:against': ['PAREI A IMAGEM: OLHA ISSO, {JUIZ}!', 'DESENHEI O LANCE PARA O JUIZ ENTENDER', 'ROUBARAM MEU SONO COM ESSE APITO'],
  fight: ['PAREI O VÍDEO NO EMPURRÃO. OLHA A CARA DO JUIZ', 'TEVE BRIGA! E EU NARREI COMO SE FOSSE GOL', 'ALGUÉM DÁ UM CHÁ PARA ESSE TIME'],
  storm: ['CONTEI OS EXPULSOS DUAS VEZES: {stormN}!', 'O JOGO ACABOU E COMEÇOU O MELHOR (não façam isso)', 'ATÉ O ROUPEIRO ENTROU! Vídeo completo da confusão', 'QUEM JOGA NA PRÓXIMA? EU POSSO, TENHO CHUTEIRA'],
  'ref:for': ['O JUIZ ERROU A FAVOR E EU FINGI QUE NÃO VI', 'OBRIGADO, {JUIZ}! (com vergonha)'],
};
export const RANTS = {
  W: ['Abri o vídeo pronto para reclamar e fiquei sem assunto.', 'Hoje eu elogio. Aproveitem, que passa.', 'Minha mãe perguntou por que eu chorava. É que ganhamos, mãe.', 'Vi, revi e vou ver de novo antes de dormir.', [(f) => f.diff === 1, 'Um gol de vantagem e eu contando os segundos no fogão.'], [(f) => f.diff >= 2, 'Nem precisei roer unha. Estranhei.'], [(f) => !f.home, 'Ganhar fora é igual a comer de graça.'], 'Se jogar assim toda rodada, eu mudo o nome do canal.', '{star} jogou o que a gente pede desde sempre.', 'Curte, compartilha e abraça alguém: ganhamos.', [(f) => f.hype >= 60, 'Já tem gente que nunca veio ao campo dizendo que sempre foi {t}.'], [(f) => f.flopGrade <= 4.5, 'Só um recado para {flop}: não confunda a vitória do time com a sua.']],
  D: ['Empate é igual a café morno: dá para tomar, mas ninguém pede.', 'Fiquei noventa minutos esperando alguém decidir alguma coisa.', 'Um ponto é um ponto. Repeti isso no espelho até acreditar.', 'Não sei se comemoro ou se peço o dinheiro da pipoca.', [(f) => f.gf > 0, 'Fizemos o gol e esquecemos o resto do serviço.'], 'Faltou coragem na hora de matar o jogo.', 'O {r} saiu rindo, e quando o outro ri do empate, a gente devia chorar.', [(f) => f.saves >= 4, 'Agradece a {goleiro}, senão era pior.'], [(f) => f.dog, 'Contra o {r}, um ponto está de bom tamanho. Pronto, falei.']],
  L: ['Eu não quero explicação, eu quero vergonha na cara.', 'Gravei em pé porque sentado eu dormia de desgosto.', 'Quem quiser desistir, a fila é ali. Eu estou na frente dela.', 'Perder faz parte. Perder assim devia vir com aviso.', 'Hoje não tem vinheta, não tem abraço, não tem nada.', [(f) => f.diff === -1, 'Por um gol. Um. Dava para emprestar do vizinho.'], [(f) => f.home, 'Dentro de casa! Tirem o tapete da porta.'], 'Passei o jogo gritando com a tela, e a tela correu mais que o time.', '{flop} vai ouvir o nome dele neste canal até a próxima rodada.', 'Tem coisa que treino resolve. Tem coisa que é conversa olho no olho.', [(f) => f.pressure >= 55, 'O professor tem crédito? Teve. Conferi o saldo agora.'], [(f) => f.gf === 0, 'Atacante que não chuta é figurante com chuteira.'], [(f) => f.errAgainst > 0, 'O juiz errou, sim. Mas o {t} errou antes e errou mais.']],
};
export const RANT_FACTS = [
  [(f) => f.starGrade >= 7.5, 'Minha nota para {star} é {starG}, e eu sou pão-duro.'], [(f) => f.starGrade >= 7.5, '{star} leva {starG} e o meu último pão de queijo.'], [(f) => f.starGrade >= 7.5, 'Se tivesse mais dez iguais a {star}, eu nem fazia vídeo.'], [(f) => f.starGrade >= 7.5, 'Nota {starG} para {star}, e quem discordar comenta aí embaixo.'],
  [(f) => f.flopGrade <= 4.5, 'Para {flop}, {flopG}. E olha que hoje eu acordei bonzinho.'], [(f) => f.flopGrade <= 4.5, '{flop} tirou {flopG}. Na escola, era recuperação.'], [(f) => f.flopGrade <= 4.5, 'Procurei {flop} no replay e só achei a sombra: {flopG}.'], [(f) => f.flopGrade <= 4.5, '{flopG} para {flop}, com arredondamento para cima.'],
  [(f) => f.saves >= 4, '{goleiro} fez {savesW} defesas. Alguém devolve o fôlego dele.'], [(f) => f.shotsR >= f.shots * 2 && f.shotsR > 5, 'Eles chutaram {shotsR} vezes. A gente, {shots}. Isso é futebol ou tiro ao alvo?'], [(f) => f.hat, '{hat} fez {hatN}. Eu, se faço um no quintal, conto por dez anos.'],
  [(f) => f.posseN <= 42, 'Ficamos com {posse} da bola. Ela gostou mais do {r}.'], [(f) => f.unbeaten >= 5, 'São {invicto} jogos sem perder, e eu sem cortar o cabelo.'], [(f) => f.winless >= 4, 'São {jejum} jogos sem ganhar. Nem dieta minha dura tanto.'], [(f) => f.home && f.attendance > 500, 'Éramos {publico} no estádio, e cada um tinha uma escalação melhor.'],
  [(f) => f.shots > 0, 'Contei {shots} finalizações nossas e {shotsR} deles.'], [(f) => f.shots > f.shotsR + 3, 'Chutamos {shots} vezes contra {shotsR}. Volume tem, pontaria a gente conversa.'], [(f) => f.posseN >= 58, '{posse} de posse de bola. Posse não enche barriga.'], [(f) => f.home && f.full, 'Estádio cheio, garganta rouca.'],
  [(f) => f.below >= 2, 'A diretoria pediu para {meta}. Hoje somos {pos}.'], [(f) => f.lead, 'Somos líderes, e eu durmo com a tabela embaixo do travesseiro.'], [(f) => f.down, 'Se acabasse hoje, a gente caía. Dorme com essa.'],
  [(f) => f.nextDerby, 'E a próxima é contra o {x}. Clássico. Já estou sem unha.'], [(f) => f.nextDerby, 'Na próxima tem {x}. Não me liguem, estou concentrado.'], [(f) => f.next && !f.nextDerby, 'Agora o {t} {prox}, e eu estarei aqui, rouco.'], [(f) => f.next && !f.nextDerby, 'Próxima parada: o {t} {prox}. Tragam água.'], [(f) => f.next && !f.nextDerby, 'O {t} {prox} na próxima, e o meu palpite eu só dou depois do jogo.'],
];
