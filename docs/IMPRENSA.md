# Imprensa: pesquisa, desenho e ligação

Especificação: `docs/CONTRATO.md`, seção 19. Código: `js/sim/press*.js`. Pesquisa feita em 25/12/2026. **Módulo ligado na simulação em 25/12/2026 (seção 7).**

Tudo que aparece no jogo é inventado. Clubes, pessoas e veículos reais desta página são só fonte de pesquisa.

## 1. O que a pesquisa mostrou e a regra que virou

| No futebol brasileiro | No jogo |
| --- | --- |
| Rádio pequena cobre o que a grande ignora: uma rádio web de Cachoeira (BA) transmite o intermunicipal, e a audiência depende de como vai o time local. [Intercom 2018][1] Um canal de vídeo de várzea passou a ter jogos na TV aberta em 2025. [TVT][2] | Na Várzea: rádio de poste, jornal do bairro e um torcedor com o celular no muro, que já pode transmitir jogo. |
| No interior, o rádio AM vive do clube da cidade: o Noroeste ocupou cerca de 52% de um programa diário de Bauru, com a opinião à frente da notícia (semana de 2011). [Unisagrado][3] | No Estadual: rádio AM, jornal da cidade e portal. Opinião tem peso próprio no feed. |
| Em 2026, a Série C teve TV aberta com foco regional e canais de vídeo; a D, quase tudo em vídeo gratuito. [Máquina do Esporte][4] A Série A se divide entre TV aberta, fechada, streaming e vídeo. [Lance][5] | TV regional nas Séries D e C; TV aberta, canal esportivo, mesa-redonda e canais grandes nas B e A. Cada divisão tem quem compre transmissão. |
| Cota: de R$ 500 mil (1ª fase da Série D, 2026) a R$ 14,9 mi líquidos por clube na B. [Band][6] [Band][7] | A cota do jogo é por partida e medida na bilheteria de um clube comum da divisão. É conta do jogo, não valor real. |
| Nos jogos em TV aberta do Brasileiro de 2013 a 2015, fim de semana teve mais gente no estádio e menos audiência. [Barajas e outros, 2019][8] Na 3ª divisão alemã, transmitir ao vivo tirou público, corrigido o viés de escolha dos jogos. [Wallrafen e outros, 2020][9] | Cinco horários: os de meio de semana e segunda tiram mais público (até 17%) e pagam mais. |
| Entrevistas com 59 profissionais do futebol brasileiro apontam pressão excessiva da mídia como um dos cinco temas por trás da troca de técnicos. [Galdino e outros, 2025][10] Em 2016-2021, rebaixados trocaram em média 3,32 vezes por ano; o G-6, 1,80. [RBF][11] | Pressão nasce de resultado abaixo do esperado e da meta. Acima de 60 corrói a confiança da diretoria; acima de 78, também o humor da torcida. |
| "Prestigiado" costuma anteceder a demissão. [Trivela][12] | Vira coluna quando a pressão passa de 70. |
| A nota de um prêmio nacional junta jornalistas, de 0 a 10 (60%), e estatística (40%). [Lance][13] | Nota de 0 a 10 em meios pontos, por gol, função, saldo, cartão e pênalti; nota 8,5 ou mais pode dar seleção da rodada. |
| Em quatro veículos europeus, a janela de 2020 teve mais especulação que negócio fechado, sobretudo nos times grandes. [Rojas-Torrijos e outros, 2021][14] | Metade dos boatos é falsa, e eles crescem com a divisão e a badalação. |
| Jogador ligado a três clubes foi à coletiva dizer que ficava. [Gazeta Esportiva][15] | Boato mexe com ele, conforme a personalidade, até você responder. |
| Um técnico disse que venceria o Inter; a fala foi usada na preleção do rival, que ganhou por 1 a 0. [Itatiaia][16] | Provocar dá 0,8 ponto de força ao adversário no próximo encontro. |
| O artigo 258 do CBJD prevê gancho por desrespeito à arbitragem: um presidente pegou 15 dias por entrevista. [Gazeta Esportiva][17] | Reclamar do juiz tem 45% de chance de abrir processo (`openCase(state, 'coach')`). |
| Um clube decretou silêncio para blindar o elenco no meio de uma sequência de uma vitória em seis jogos. [Flashscore][18] | Blinda o vestiário, azeda os veículos e não dá força em campo. |
| Treino aberto levou cerca de 30 mil pessoas ao Morumbi na véspera de uma semifinal, em 2019. [Tribuna PR][19] Outro técnico fez o contrário e fechou treinos para definir o time de um clássico. [Lance][20] | Treino aberto rende badalação, e o próximo adversário vê o time. |
| 56% dos fãs brasileiros ouvidos preferem comentário on-line à TV tradicional. O dado é da própria plataforma. [YouTube][21] | O Canal da Mureta acompanha o clube do terrão à Série A, com alcance crescente. |

**Não achei:** quanto um boato muda o preço de um jogador, o efeito medido da crítica no rendimento de atletas brasileiros, a queda de público por horário no Brasil em porcentagem e o valor de uma transmissão de várzea. Esses números são do jogo. Duas páginas com médias de público por dia não abriram. Das obras acadêmicas 8, 9, 10 e 14 li só o resumo.

[1]: https://portalintercom.org.br/anais/nordeste2018/resumos/R62-0191-1.pdf
[2]: https://tvtnews.com.br/tvt-estreia-transmissoes-da-varzea-paulista/
[3]: https://repositorio.unisagrado.edu.br/bitstream/handle/1779/1/Jornalismo%20esportivo%20no%20radio%20de%20bauru%20estudo%20de%20caso.pdf
[4]: https://maquinadoesporte.com.br/midia/cbf-define-plataformas-de-transmissao-das-series-c-e-d-do-brasileirao-para-2026/
[5]: https://www.lance.com.br/lance-negocios/onde-assistir-ao-brasileirao-2026-entenda-divisao-dos-direitos-de-transmissao.html
[6]: https://www.band.com.br/esportes/cbf-divulga-cotas-financeiras-da-serie-d-de-2026-veja-valores-202603052047
[7]: https://www.band.com.br/esportes/serie-b-2026-veja-quanto-cada-clube-vai-receber-de-cota-de-tv-202603201612
[8]: https://consensus.app/papers/details/w:0f4e8244-1dd8-447b-8815-de8020951c58/?utm_source=claude_desktop
[9]: https://consensus.app/papers/details/w:c7610275-8686-4233-88f7-457231fe32a0/?utm_source=claude_desktop
[10]: https://consensus.app/papers/details/w:94aecc86-fad4-4e3b-968b-6d43b5e8d6cb/?utm_source=claude_desktop
[11]: https://periodicos.ufv.br/rbf/article/download/19002/9724/84686
[12]: https://trivela.com.br/brasil/entidades-misticas-do-futebol-brasileiro-o-tecnico-bombeiro/
[13]: https://www.lance.com.br/onde-assistir/todas-as-selecoes-da-bola-de-prata-do-brasileirao.html
[14]: https://consensus.app/papers/details/w:cd3723dd-4086-452d-8030-e4100940c923/?utm_source=claude_desktop
[15]: https://www.gazetaesportiva.com/?p=3817411
[16]: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/futebol-do-sul/internacional/declaracao-polemica-de-pedro-caixinha-motivou-vestiario-do-inter-entenda/
[17]: https://www.gazetaesportiva.com/?p=3876510
[18]: https://www.flashscore.com.br/noticias/futebol-serie-a-sob-lei-do-silencio-palmeiras-vive-pior-sequencia-em-quase-dois-anos/bVaqpoWH/
[19]: https://www.tribunapr.com.br/esportes/treino-aberto-do-sao-paulo-leva-cerca-de-30-mil-torcedores-ao-morumbi/amp/
[20]: https://www.lance.com.br/sao-paulo/dorival-decide-fechar-treinos-para-definir-time-classico.html
[21]: https://blog.youtube/intl/pt-br/culture-and-trends/a-revolucao-do-futebol-relatorio/

## 2. Quem cobre o clube

A plataforma de vídeo se chama **Vidraça**. O tom define a voz e a boa vontade de partida: chapa-branca +32, popular +10, sério 0, corneteiro −22.

| Divisão | Veículos |
| --- | --- |
| Várzea | Rádio Poste FM (popular), Gazeta da Esquina (chapa-branca), Canal da Mureta (corneteiro) |
| Estadual | Tribuna Lateral (jornal sério), Rádio Chuveirinho AM (chapa-branca), Portal do Rachão (popular), Canal da Mureta |
| Série D | TV Zona do Agrião (popular), Rádio Carrinho por Trás (corneteira), Portal do Rachão, Canal da Mureta |
| Série C | os da Série D e O Quarto Zagueiro (jornal sério) |
| Série B | TV Tobogã (chapa-branca), Canal Prorrogação (sério), Mesa Bamba (mesa-redonda corneteira), O Quarto Zagueiro, Rádio Carrinho por Trás, Portal Meia-Lua (popular), Canal da Mureta |
| Série A | Rede Travessão (chapa-branca), Canal Prorrogação, Mesa Bamba, O Quarto Zagueiro, Diário do Escanteio (popular), Rádio Carrinho por Trás, Portal Meia-Lua, Canal Sem Goleiro (popular), Canal da Mureta |

A Rádio Poste FM também é marca do comercial: com contrato fechado, pega mais leve.

**Troca de nomes (25/12/2026).** O dono pretende vender o jogo, e nome que só altera a grafia de uma marca saiu. Regra: o nome é outra palavra, a graça vem do futebol, e ninguém lê e pensa no veículo verdadeiro.

| Antes | Agora |
| --- | --- |
| Rádio Jovem Pão AM | Rádio Chuveirinho AM |
| Rádio Apitaia | Rádio Carrinho por Trás |
| Portal UAU Esporte | Portal Meia-Lua |
| TV Recorte | TV Tobogã |
| ESPênalti | Canal Prorrogação |
| Rede Glóbulo | Rede Travessão |
| TuTuba (plataforma) | Vidraça |
| Portal Terrão | Portal do Rachão |
| TV Bandeirinha | TV Zona do Agrião |
| Folha Seca | O Quarto Zagueiro |
| Diário Relance | Diário do Escanteio |

Busca na web em 25/12/2026: nenhum resultado apontou veículo com os nomes novos. É conferência rápida, não pesquisa de marca registrada; antes de vender, vale consultar o INPI.

## 3. Módulos

| Arquivo | O que tem |
| --- | --- |
| `press-hooks.js` | porta de entrada da ligação: é só daqui que o resto da simulação importa |
| `press.js` | entrada: criação, jogo, semana, virada, consultas e o que o resto da simulação lê |
| `press-data.js` | veículos, rótulos e todos os números |
| `press-core.js` | sorteio próprio, frase sem repetir (até 30 lembradas por bloco), publicação e `effectLog` (toda mudança passa por ele e se explica) |
| `press-facts.js` | fatos do jogo e da tabela, notas. Se não está aqui, a imprensa não sabe |
| `press-match.js` | matérias do jogo, por ângulo e tom |
| `press-week.js` | o que mudou no clube na semana, opinião e bastidor |
| `press-room.js`, `press-talk.js` | coletiva: regra e perguntas |
| `press-rumors.js`, `press-deals.js` | boatos; TV, exclusiva, silêncio e treino aberto |
| `press-text.js`, `press-week-text.js` | textos |

O banco tem cerca de 1.900 frases. A semana da imprensa **compara o elenco, a camisa e as obras com o retrato da semana anterior**: compra, venda, renovação, patrocínio e obra viram notícia sem que esses módulos avisem nada. A memória interna fica em `state.sim.press`, com contador próprio de ids.

## 4. Regras

- **Pressão** (parte de 30): sobe quando o resultado fica abaixo do esperado pela força e pelo mando, com peso da divisão (0,65 a 1,22), clássico ×1,35 e decisão ×1,25; soma derrotas seguidas e distância da meta. Volta 8% por semana.
- **Badalação** (parte de 40): sobe com resultado acima do esperado, sequência e goleada. Volta 8% por semana.
- **Humor da torcida**: a imprensa soma de −2 a +2 por semana, pelo tom das matérias contra o tom de costume. Quem sempre ganha deixa de ser novidade, e o efeito volta a zero.
- **Vestiário**: craque (7,5 ou mais) e pior em campo (4,5 ou menos) viram lembrança de moral. O vaidoso ganha 6 ou perde 7; o calado não gosta nem do elogio; o profissional quase não liga; liderança amortece.
- **Boa vontade**: muda a leitura do mesmo resultado. Vitória magra vira "vence, mas não convence" no veículo de mal com o clube.

**Coletiva.** Clássico, decisão, estreia, crise, goleada sofrida, erro de arbitragem, confusão, título, acesso e queda. Duas ou três perguntas, três respostas cada:

| Tom | Ganho | Preço |
| --- | --- | --- |
| blindar | moral do elenco | pressão +3 |
| cobrar | torcida e diretoria +1 | calado, vaidoso e pavio curto −4 |
| humilde | pressão −4; rival relaxa | badalação −3; ambicioso −3 |
| confiante | badalação +3, moral +1 | sem vitória na próxima, a frase volta |
| provocar | torcida +2, badalação +3 | rival +0,8; derrota custa torcida −4 e pressão +4 |
| juiz | torcida +2, pressão −2 | 45% de processo; sérios −3 |
| seco | encerra o assunto | veículo −8, os outros −1 |
| franco | pressão −3, veículo +4 | diretoria −2 |
| piada | badalação +2 | em fase ruim, torcida −2 e pressão +2 |
| elogiar, bancar, expor | moral do jogador, ou torcida +2 | ciúme do vaidoso, pressão +2, ou moral dele |
| reforço | torcida +2, pressão −2 | 3 semanas para contratar, ou torcida −3 |

O mesmo tom repetido nas seis últimas respostas rende metade e depois nada; o preço continua inteiro. Faltar custa boa vontade e pressão +1.

**Boato.** Saída, reforço, fritura e convite. Garantir que o jogador fica e vendê-lo em 5 semanas custa torcida −2 e boa vontade −5. Confirmar interesse encarece o reforço 7%.

**Limites.** Exclusiva: 2 por mês. Silêncio: até 3 semanas, com 5 de descanso. Treino aberto: a cada 5 semanas.

## 5. Medido

`node tests/press-batch.mjs 8 1`, com tudo ligado: 8 clubes por divisão, uma temporada, sem responder nada.

| Divisão | Matérias por semana | Coletivas por jogo | Boatos por jogo | TV por jogo | Pressão média | Semanas a partir de 60 | Humor por semana | Confiança por semana |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Várzea | 4,9 | 0,32 | 0,04 | 0,04 | 26 | 0% | +0,08 | +0,02 |
| Estadual | 5,3 | 0,26 | 0,05 | 0,09 | 24 | 0% | +0,10 | +0,17 |
| Série D | 5,6 | 0,26 | 0,08 | 0,11 | 26 | 5% | +0,06 | +0,01 |
| Série C | 6,0 | 0,22 | 0,13 | 0,19 | 23 | 0% | +0,16 | +0,13 |
| Série B | 6,2 | 0,23 | 0,15 | 0,18 | 26 | 3% | +0,13 | +0,08 |
| Série A | 7,4 | 0,26 | 0,14 | 0,25 | 39 | 18% | −0,17 | −0,17 |

Os clubes do lote da Série A foram fracos (1,06 ponto por jogo), daí a pressão maior.

Jeitos de tratar a imprensa, Série C, 16 clubes cada:

| Jeito | Humor por semana | Moral por semana | Caixa sobre a bilheteria | Badalação | Pontos por jogo |
| --- | --- | --- | --- | --- | --- |
| ausente | +0,06 | −0,01 | 0% | 40 | 1,60 |
| ao acaso | +0,19 | +0,05 | +0,3% | 43 | 1,57 |
| sempre manso | +0,09 | +0,03 | 0% | 34 | 1,63 |
| sempre para a torcida | +0,30 | −0,22 | 0% | 39 | 1,63 |
| sempre para o elenco | +0,14 | +0,19 | 0% | 41 | 1,61 |
| aceita tudo | +0,18 | +0,01 | +0,5% | 56 | 1,58 |
| sempre em silêncio | −0,05 | +0,14 | 0% | 38 | 1,65 |

Nenhum jeito se destaca em pontos. A amostra é pequena.

Dificuldade, 24 campanhas de 9 temporadas por perfil (`node tests/batch.mjs 24 9`), antes e depois da ligação:

| Perfil | Temporadas por acesso | Vitórias | Divisão final |
| --- | --- | --- | --- |
| Dedicado | 2,2 → 2,2 | 47,4% → 47,6% | 3,58 → 3,50 |
| Básico | 2,8 → 2,6 | 42,4% → 43,0% | 2,17 → 2,46 |
| Parado | 7,2 → 8,3 | 32,8% → 32,5% | 0,50 → 0,13 |
| Apelão | 4,2 → 4,8 | 35,4% → 34,3% | 1,04 → 0,67 |

Medido numa cópia que só tinha as mudanças da imprensa. As diferenças cabem no acaso de um lote deste tamanho.

## 6. O que muda ou completa a seção 19 do contrato

- `tv` ganha `accepted: null | true | false`. Sem isso não dá para separar oferta de jogo já vendido. `tvOffer` só devolve a oferta em aberto.
- `story` ganha `season`; `question` ganha `topic` e `playerId`; `conference` ganha `said`; `rumor` ganha `theme`, `teamId` e `reply`.
- `pressInfo` ganha `effects` (o que pressão e badalação fazem hoje), `pressureTrend`, `hypeTrend` e `silence`. `matchPress` ganha `effects`; `star` e `flop` são `{ playerId, name, grade, note }`.
- Pedidos da frente de telas, já no módulo:
  - no estado e nas consultas: `story.deck` (linha fina; só nas manchetes de jogo, e `text` não a repete), `story.views` (só vídeo), `story.lines` (`[{ name, role, text }]`, três falas: quem puxa, quem assina e quem discorda; em opinião de rádio e TV e em crônica de rádio), `outlet.program` (`''` quando não há) e `outlet.motto`;
  - só nas consultas: `story.by` (`{ name, role }`) e `story.program`, em `pressFeed` e `matchPress`; `outlet.subs` e `outlet.subsLabel` ("inscritos", "ouvintes"), em `pressInfo`.
- `answerPress` e `giveExclusive` devolvem `quote`, a frase dita.
- `setSilence(state, 0)` encerra o silêncio antes da hora.
- Consultas novas: `pressCrew(state)` para a cena (`{ live, radio, tv, video, crew }`) e `pressForm(state, playerId)`, média das notas.
- A exposição da TV entra só pela badalação (+5), porque `commercial-sponsors.js` já lê `state.press.hype`. **Não há multiplicador de patrocínio aqui, de propósito.**

## 7. Ligação

`js/sim/press-hooks.js` é a porta de entrada.

| Arquivo | O que chama |
| --- | --- |
| `setup.js` | `initPress(state)` no fim de `newGame` e de `migrate`, depois do mundo vivo |
| `match.js` | `openPress` depois de `openMatch`; `rivalPlus` soma nos três setores do adversário; `pressWhistle` no mesmo passo do `fulltime` |
| `week.js` | `closePressMatch` depois dos ganchos do comercial, com `state.match` de pé; `closePressWeek` depois de `maybeEvent` |
| `season.js` | `seasonPress` depois de `seasonWorld` |
| `economy.js` | `pressGate` na procura; `pressTvGate` no público, depois do limite do estádio |
| `events.js` | `pressBusy`: com coletiva aberta, dilema que pode esperar não aparece |
| `contracts.js` | `pressWage` na pedida; `pressOfferChance`, `pressTarget` e `pressOfferPrice` nas propostas |
| `rivals.js` | `rivalReasons`: o olheiro avisa que o rival foi provocado |

**Por que dois pontos em `finishMatch`.** A semana da imprensa precisa saber como a temporada fechou e qual dilema já está na mesa. Por isso `closePressWeek` vem depois de `maybeEvent`, e não junto com as matérias do jogo.

**Apito final.** `pressWhistle` roda em `stepMatch`, ainda com `state.match`: grava `press.ratings`, `press.ratedRound` e, se houver, a coletiva `post`. Ele olha a tabela já com os outros placares da rodada, que existem desde o começo do jogo. Na última rodada a coletiva só abre quando a temporada fecha. Coletiva `pre` sem resposta expira aqui, e não no começo, porque a cena a mostra na entrada em campo.

**Rodadas.** `story.round`, `press.tv.round` e `press.ratedRound` usam o valor de `match.round`. **Esse valor começa em 0**, embora a seção 19.6 do contrato diga 1; segui o código, que é o que a cena compara. `story.round` é a rodada do último jogo.

**Fila de perguntas.**

- Dilema `juiz:*` na mesa ou na fila tira da coletiva a pergunta sobre arbitragem.
- Com decisão pendente, a coletiva tem no máximo duas perguntas, e a de antes do jogo só abre em clássico, decisão ou estreia.
- Boato novo não nasce na semana em que há decisão pendente ou coletiva aberta.
- Dilema urgente e lei nova passam na frente da coletiva.

**Mundo vivo como pauta.** De `state.world.facts`: sentença, absolvição, recurso, fim de evento, nota ruim do árbitro e festa da arquibancada. De `state.world.active`: evento novo. De `state.discipline`: processo à espera, portão fechado e treinador suspenso. Erro de arbitragem, confusão e jogo sem torcida entram nas matérias da partida.

**Notas durante o jogo.** `matchRatings(state)` devolve `[{ playerId, rating, trend }]` para quem entrou em campo. `rating` é `null` com menos de 15 minutos. O que só se prova no fim entra aos poucos, e no apito a nota é a mesma de `press.ratings`. `trend` (−1, 0, 1) resume os últimos 15 minutos. Não guarda nada e não gasta `state.rng`. Fora de partida, devolve lista vazia.

**Caixa.** `finishMatch` monta o extrato depois de `closePressMatch`: o saldo do relatório é o caixa do clube. Cota de TV entra em `income.extras`; treino aberto, em `expense.misc`.

**Público.** O canal do torcedor tem 45% da torcida do clube, ajustado pela badalação: centenas na Várzea, dezenas de milhares na Série A. Os outros veículos seguem o porte da divisão. `pressInfo().platform` traz o nome da plataforma de vídeo.

## 8. Para as outras frentes

- **Interface**: `story.hot` pede destaque; `kind: 'video'` já vem em caixa-alta e serve de miniatura; mostre `hint` antes da resposta e `effects` depois; `pressActions().*.reason` explica botão desligado. Rótulo de resposta tem até 30 caracteres, acima dos 18 de um botão comum: use linha inteira.
- **Cena**: `pressCrew` diz quem trabalha no jogo e se há transmissão ao vivo.
- **Som**: gatilhos por comparação de estado: `press.conference` que aparece, `press.tv.accepted` que vira `true`, matéria nova com `hot`.
