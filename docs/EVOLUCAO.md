# Evolução do elenco e do clube

Revisão de 26/12/2026. Os ensaios usaram Node e sementes fixas. Os dois ajustes preservam os custos, as taxas de evolução, as chances de lesão e as regras de acesso.

## Duas correções verificadas

**Academia.** O cartão da obra anunciava +2, +4 e +6 de energia por semana. O cálculo em `week.js` dá +1, +2 e +3. O texto em `buildings.js` agora usa a mesma constante, `LIFE.gymRecovery`. Para conferir, fechei a mesma partida quatro vezes, variando apenas a academia. Com treino equilibrado, carga normal e calendário comum, um reserva com energia 50 terminou em 68 sem academia e em 69, 70 e 71 nos três níveis. A redução do cansaço em campo continua em 5% por nível.

**Elenco na virada.** Depois da última rodada, a escalação automática ainda pode chamar um garoto da comunidade. Ele ocupava uma vaga na hora de completar o elenco e saía em seguida. Agora a virada dispensa os temporários antes de contar o elenco. O auxiliar voltou a completar 17 jogadores permanentes na virada normal e 20 após o acesso. Antes chegavam 16 e 19 nos mesmos casos.

Para reproduzir com comandos do jogo, comece com a semente `evolucao-curto-0`, clube Bairro FC. Venda `p9`, use treino técnico forte e siga o perfil parado de `tests/managers.mjs` até o fim da temporada. Venda `p11`, `p12` e `p13`. Restam dez aptos. Peça a escalação automática e vire a temporada. Compare com a mesma partida salva antes de chamar o auxiliar. Os dois caminhos devem entregar 17 permanentes.

Os testes também cobrem a virada com acesso e a releitura de um save com um temporário.

```sh
node --test --test-name-pattern 'academia anuncia|garoto da comunidade não ocupa|mercado mostra o prazo' tests/sim.test.mjs tests/balanco.test.mjs
```

## O que as campanhas mostraram

Três sementes (`evolucao-0`, `evolucao-1` e `evolucao-2`), clube Bairro FC e 14 temporadas por gerente. A cada rodada, o ensaio chamou `week` do perfil em `tests/managers.mjs`. Na virada, chamou `turn` quando definido e depois `startNextSeason`.

| Perfil | Partidas | Acessos | Jovens promovidos | Reforços sem clube nas viradas |
| --- | ---: | ---: | ---: | ---: |
| Parado | 756 | 5 | 42 | 609 |
| Básico | 948 | 15 | 102 | 12 |
| Dedicado | 1.088 | 15 | 96 | 3 |

Os três perfis passaram por 126 viradas. Os resultados registrados nessas 2.792 rodadas foram idênticos antes e depois dos dois ajustes. O saldo fechou em todas. O prêmio entrou uma vez, a cota da divisão entrou no extrato devido e o clube abriu a temporada com onze escaláveis. O perfil parado deixa contratos vencerem com frequência. As três sementes servem para reproduzir os casos, sem estimar a dificuldade média do jogo.

As campanhas passaram pelas seis divisões e não tiveram queda. Em um ensaio separado, com rivais de força 99 no Estadual, o time terminou em décimo, caiu para a Várzea e jogou a rodada seguinte. Em outro, com dívida inicial de cem folhas semanais, a diretoria vendeu um jogador na primeira rodada. A perda de três pontos e o acordo vieram na segunda. Os oito extratos conferidos fecharam com o caixa.

## Idade, minutos e base

Na primeira rodada da semente `evolucao-controle`, um titular de 18 anos acumulou 0,252 ponto após jogar 90 minutos. O ensaio fixou força 35, teto 55, nenhum traço de personalidade, treino equilibrado, carga normal e campo de treino inicial. O reserva da mesma idade acumulou 0,171. Com os 90 minutos, o ganho foi de 0,198 aos 21 anos, 0,135 aos 24, 0,072 aos 27, 0,027 aos 30 e zero a partir dos 32. As frações ficam guardadas até completar um ponto. Um jogador no departamento médico pulou o treino inclusive na semana em que recebeu alta.

Com 18 anos e os mesmos 90 minutos, subir o campo de treino do nível zero ao três levou o ganho de 0,252 a 0,756. O teto de força foi respeitado. O declínio na virada começa aos 32 anos para jogadores de linha e aos 35 para goleiros. Os casos de aposentadoria e de reinício das estatísticas também foram verificados.

A geração de 400 meias por combinação de divisão e nível da base, com a semente `evolucao-base`, deu 9.600 jovens de 16 a 18 anos. Todos respeitaram o teto de 99. Na Série A, a média de potencial foi de 83,6 na peneira e 95,5 na academia de talentos. Com vagas suficientes, os quatro níveis trouxeram 1, 2, 3 e 3 jovens na virada.

## Treino, cansaço e lesões

Foram 16 sementes (`evolucao-carga-0` a `evolucao-carga-15`) em nove combinações, 2.016 partidas adicionais. Cada ensaio começou na Várzea com o perfil parado e R$ 1 milhão em caixa para isolar os efeitos do treino. Os prédios de nível alto foram liberados só para a comparação. Mudanças na carga também podem alterar os lances e as escalações seguintes.

| Foco e carga | Academia | Médico | Energia | Ganho de força | Lesões |
| --- | ---: | ---: | ---: | ---: | ---: |
| Equilibrado leve | 0 | 0 | 71,0 | 8,7 | 2,9 |
| Equilibrado normal | 0 | 0 | 67,1 | 16,6 | 3,7 |
| Equilibrado forte | 0 | 0 | 49,0 | 22,7 | 9,3 |
| Técnico forte | 0 | 0 | 38,6 | 29,8 | 11,3 |
| Físico normal | 0 | 0 | 74,7 | 12,9 | 2,7 |
| Regenerativo normal | 0 | 0 | 74,8 | 0,6 | 3,2 |
| Equilibrado normal | 3 | 0 | 76,1 | 16,1 | 3,1 |
| Equilibrado normal | 0 | 3 | 67,0 | 16,9 | 1,4 |
| Equilibrado forte | 0 | 3 | 48,9 | 23,3 | 4,2 |

Energia é a média após a recuperação semanal de quem entrou em campo. Ganho de força soma os pontos inteiros do elenco inicial por temporada. Lesões contam episódios em jogos e treinos por temporada. A carga forte acelerou a evolução e cobrou energia e disponibilidade. Isso é uma escolha de balanceamento.

## Compatibilidade, contrato e mentoria

Nos 41 saves antigos de `tools/fixtures/saves` e `tests/saves/antigos.json`, comparei seguir direto com serializar em JSON e reabrir por `playable` após cada etapa, até jogar a primeira rodada da temporada seguinte. Foram 441 partidas e 523 releituras sem divergência de estado ou resposta. O ensaio mede a simulação em memória. A gravação no aparelho e na nuvem fica fora desta prova.

Além das correções da academia e da virada, conferi a validade do contrato depois da última rodada.

- **Contratar com a temporada encerrada.** Na semente `evolucao-0`, com o perfil parado, o reforço `m114`, de 33 anos, custou R$ 930 após a última rodada e saiu na virada sem jogar. O contrato de um ano conta a temporada corrente. A ficha e o pedido de confirmação agora avisam se, sem renovação, ele sairá antes de estrear. Quando o auxiliar já pede confirmação, inclui o aviso na mesma pergunta. A duração vem de `signingSeasons`, que também determina o prazo na compra. Testei as idades de 30 a 33 anos, a ficha nas duas larguras de celular e os dois caminhos de confirmação no computador. Com caixa de R$ 950, o auxiliar explicou o risco e a contratação de R$ 930 deixou R$ 20. Nas três janelas, cancelar manteve caixa, elenco e ofertas. O prazo da transferência vale mesmo se o contrato provisório do jogador indicar outro valor.
![Prazo antes da compra no Mercado, com e sem a intervenção do auxiliar](evidencias/7-prazo.webp)

### Decisão em aberto

**Aula do veterano.** Em três registros semanais de dois jovens, o crédito de 0,5 da mentoria deixou um ponto completo aguardando o próximo treino. Com `evolucao-0` e o perfil dedicado, na temporada 13, o jovem `p2156` ficou lesionado, recebeu alta e passou de 87 para 88 na rodada 14. Falta decidir se a aula deve converter o ponto na hora ou seguir o calendário de treino.
