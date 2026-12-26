# Mundo vivo: pesquisa, desenho e ligação

Eventos de mundo, arquibancada, tribunal, arbitragem e rodada ao vivo. Especificação: `docs/CONTRATO.md`, seção 16. Pesquisa feita em 25/12/2026. No jogo tudo é ficção: nenhum clube, torcida, pessoa, partido ou decisão real aparece.

## 1. O que a pesquisa mostrou e a regra que virou

### Justiça desportiva

| No futebol brasileiro | No jogo |
| --- | --- |
| Desordem, invasão e objeto no campo (art. 213): multa de R$ 100 a R$ 100 mil; caso grave tira de 1 a 10 mandos. [Jus][1] O visitante também responde pela torcida dele. [Itatiaia][2] | Multa em todo caso; portões fechados, setor ou viagem proibidos nos graves. As penas vão de 1 a 3 jogos, porque a temporada do jogo é curta. |
| Sinalizador custa pouco: o Vasco pagou R$ 3 mil em 2022, 14 dias depois do jogo. [NetVasco][3] | Sinalizador dá só multa leve, e nem sempre vira processo. No terceiro caso da temporada, o setor pode fechar. |
| Clube menor paga menos: Remo, R$ 2 mil por garrafa atirada (Série C). [DOL][4] América-PE, R$ 1 mil. [FPF-PE][5] A Desportiva-ES pegou R$ 7 mil e 3 jogos fechados por tentativa de invasão. [A Gazeta][6] | Multa leve por divisão: R$ 90, 700, 3.500, 12.000, 45.000 e 110.000, com peso por gravidade. |
| Caso grave: Atlético-MG, R$ 198 mil e 6 jogos fechados, os 3 últimos com mulheres, crianças e idosos. [Soccerway][7] | Briga é o caso mais pesado. |
| Recurso costuma aliviar: o Sport trocou 2 jogos fechados por restrição de setor e público, com a multa mantida. [Diário de Pernambuco][8] O Vitória se livrou dos portões fechados. [Correio][9] O CRB caiu de R$ 60 mil para R$ 30 mil. [TNH1][10] | Recurso: 50% reduz, 36% mantém, 14% piora. A sede do clube e a colaboração ajudam. |
| Identificar o culpado pesa: o Corinthians foi absolvido por objetos atirados porque apontou os responsáveis e registrou ocorrência. [Gazeta Esportiva][11] | Decisão "entregar os responsáveis": multa pela metade e mais chance de absolvição, com a organizada contrariada. |
| Acordo existe: o Corinthians trocou portões fechados por 30% da renda de um jogo e 15% de outro. [Jovem Pan][12] | Acordo: cerca de 60% de uma renda por jogo fechado. |

### Torcidas organizadas

| No futebol brasileiro | No jogo |
| --- | --- |
| Punição tira faixa, bandeira e bateria: a Bamor ficou 5 jogos em casa sem instrumentos. [A Tarde][13] No Ceará, quatro torcidas ficaram 5 jogos fora. [MPCE][14] | Setor interditado: sem bateria nem faixa. |
| Diretoria rompe e corta apoio: o Fortaleza suspendeu venda de ingresso na sede, licenciamento e ajuda logística. [Folha PE][15] Cota de ingresso vira briga política no Palmeiras. [Trivela][16] | Três apoios (ingresso, caravana, instrumento) e três regras de entrada (liberada, com limites, proibida). |
| Cobrança no CT com autorização do clube, depois de oito jogos sem vitória. [IstoÉ][17] | `torcida:cobranca`: receber comissão, fechar o portão ou descer e conversar. |
| Clássico paulista tem torcida única desde 2016. Um levantamento da associação das organizadas fala em incidente em 39,3% dos clássicos antes e 10,7% depois, sem contar o entorno. [Trivela][18] | Torcida única vale só no clássico e derruba a chance de briga em 70%. |

### Arbitragem

| No futebol brasileiro | No jogo |
| --- | --- |
| Série A de 2026, até 11/11: 128 intervenções do vídeo, 47 gols anulados, 27 pênaltis marcados, 12 cancelados, 32 cartões revistos. [Diário do Pará][19] | Com vídeo, revisão em perto de 1 jogo a cada 4. |
| No 1º turno de 2025 a confederação analisou 65 lances polêmicos e admitiu 12 erros. [Folha PE][20] | Com vídeo, o erro que muda o placar cai pela metade. |
| Mandante leva menos amarelo e ganha um pouco mais de pênalti (+0,053 por jogo). Sem torcida, a diferença de pênaltis some; com vídeo, a de amarelos encolhe. [USP][21] | O erro pende de leve para a casa, conforme o público; mais com árbitro caseiro. Sem público, não pende. |
| Sem público, o mandante venceu 42% dos jogos, contra 49% em dez anos. [Máquina do Esporte][22] | Portões fechados cortam a vantagem de casa pela metade (`CLOSED_EDGE`), porque a queda real é parcial. |
| Reclamar custa: 2 jogos ao atacante e 30 dias ao presidente do Vitória; o técnico foi absolvido. [Correio][23] Odair Hellmann pegou 4 jogos por ofensa. [Bem Paraná][24] | Coletiva: 55% de chance de processo; se condenado, multa e possível gancho de 1 ou 2 jogos. |
| Erro reconhecido tira o árbitro das escalas e manda para treinamento. [O Povo][25] | "Pedir os áudios": 40% a 55% de chance de reconhecimento; o árbitro fica 6 rodadas fora. |
| Em 2021 o vídeo chegou à Série B no returno e só às fases finais de C e D. [A Gazeta][26] | Vídeo nas duas divisões de cima. |

### Política e mercado

| No futebol brasileiro | No jogo |
| --- | --- |
| Medida provisória tirou as apostas de camisa, placa e estádio em cerca de dez dias. 14 dos 20 clubes da Série A tinham aposta no máster. [BNLData][27] Era 7,9% da receita da Série A em 2025. [Midiamax][28] | `betBan`: setor proibido e propostas até 16% menores. |
| O Congresso deixou o debate para 2027; sem votação até 4 de março, a medida perde efeito. [iGaming Business][29] | A proibição acaba em regulamentação (65%) ou caduca (35%). |
| Cerveja: a proibição paulista vem de 1996. O setor fala em até 30% a mais de faturamento, sem mostrar a conta. [InfoMoney][30] | Lei seca derruba bar e comida em 35%; a volta dá +25% por um tempo. |
| TV: parte dos clubes vendeu 10% da receita futura por 50 anos. [NetVasco][31] Na Série B, a cota projetada sobe até 54,8% em 2027. [Drible de Corpo][32] | Cota renovada: +15% no prêmio, com a opção de vender um pedaço à vista. |
| Incentivo ao esporte virou permanente no fim de 2025. [Senado][33] | Incentivo à base: garotos evoluem 12% a 25% mais. |
| Calendário novo promete até 15% menos jogos na Série A. [CBF][34] | Aqui o evento é o contrário: calendário espremido, recuperação 14% menor. |
| Receita recorrente da Série A caiu 9,1% em 2020. [Monitor Mercantil][35] | Crise: patrocínio −12%, ingresso −6%, e jogador mais barato. |

**O que não achei:** média oficial de pênaltis e expulsões por jogo; contagem de jogos com resultado alterado por erro; custo de bancar uma organizada; efeito medido da obra pública na bilheteria; o texto da regra que alivia o clube que identifica o infrator (só o caso do Corinthians). Clube-empresa ficou fora: muda imposto e dono, coisas que o jogo não modela. Os números desses pontos são do jogo.

[1]: https://jus.com.br/artigos/19544/justica-desportiva-invasao-de-campo-arremesso-de-objetos-desordem
[2]: https://www.itatiaia.com.br/esportes/futebol/futebol-nacional/stjd-define-artigo-de-denuncia-para-cruzeiro-e-coritiba-veja-possiveis-penas/
[3]: https://www.netvasco.com.br/n/300137/vasco-e-multado-em-r-3-mil-por-sinalizadores-usados-pela-torcida-no-jogo-contra-o-nautico
[4]: https://dol.com.br/esporte/esporte-para/863555/pela-3-vez-em-2024-clube-do-remo-e-multado-no-stjd
[5]: https://fpf-pe.com.br/assets/uploads/174051681353.pdf
[6]: https://www.agazeta.com.br/futebol-capixaba/desportiva-e-punida-no-tjd-e-tera-que-jogar-com-portoes-fechados-0226
[7]: https://br.soccerway.com/noticias/futebol-copa-betano-do-brasil-stjd-pune-atletico-mg-com-6-jogos-de-portoes-fechados-por-confusao-na-copa-do-brasil/rXFJTfk5
[8]: https://www.diariodepernambuco.com.br/esportes-dp/sport/2026/10/11726700-stjd-reduz-punicao-e-sport-nao-tera-portoes-fechados-na-reta-final-da-serie-b-entenda.html
[9]: https://www.correio24horas.com.br/esportes/stjd-reduz-punicao-do-vitoria-e-libera-torcida-no-barradao-apos-confusao-em-ba-vi-0326
[10]: https://www.tnh1.com.br/noticia/nid/neymar-seu-v-crb-consegue-reduzir-pena-por-canto-homofobico-na-copa-do-brasil/
[11]: https://www.gazetaesportiva.com/times/corinthians/corinthians-multado-stjd-classico-sao-paulo/
[12]: https://jovempan.com.br/?p=6777
[13]: https://atarde.com.br/esportes/bamor-recebe-punicao-e-nao-tera-bateria-por-cinco-jogos-em-casa-1347844
[14]: https://mpce.mp.br/apos-confrontos-mp-do-ceara-proibe-torcidas-organizadas-de-ingressarem-nos-estadios-por-cinco-jogos/
[15]: https://www.folhape.com.br/esportes/fortaleza-anuncia-rompimento-com-as-principais-torcidas-organizadas/294582/
[16]: https://trivela.com.br/america-do-sul/libertadores/palmeiras-ingressos-organizadas-semi-libertadores/
[17]: https://istoe.com.br/cobranca-gavioes-da-fiel-corinthians-ct-joaquim-grava
[18]: https://trivela.com.br/brasil/plano-fim-torcida-unica-organizadas-sao-paulo/
[19]: https://diariodopara.com.br/bola/veja-os-numeros-da-arbitragem-var-ja-anulou-47-gols-na-serie-a/
[20]: https://www.folhape.com.br/esportes/arbitragem-do-brasileirao-relatorio-cbf/440245/
[21]: https://teses.usp.br/teses/disponiveis/12/12138/tde-08082024-162223/publico/MarcusViniciusCaroneJovitaOriginal.pdf
[22]: https://maquinadoesporte.com.br/analise/quanto-vale-o-barulho-de-uma-arquibancada/
[23]: https://www.correio24horas.com.br/esportes/erick-e-fabio-mota-sao-suspensos-no-vitoria-por-criticas-a-arbitragem-0426
[24]: https://www.bemparana.com.br/esportes/atletico-paranaense/tecnico-do-athletico-e-punido-com-quatro-jogos-de-suspensao/
[25]: https://www.opovo.com.br/agencia/jogada10/2026/06/01/cbf-afasta-arbitro-e-equipe-do-var-apos-polemicas-em-palmeiras-x-chapecoense.html
[26]: https://www.agazeta.com.br/colunas/wallace-valente/cbf-age-e-enfim-amplia-a-ferramenta-do-var-em-todas-as-divisoes-do-brasil-0721
[27]: https://bnldata.com.br/mp-proibe-patrocinio-de-bets-no-futebol-e-gera-crise-de-r-1-bi/
[28]: https://midiamax.com.br/esportes/2026/patrocinios-bets-correspondem-79-receitas-clubes-serie-brasileirao/
[29]: https://igamingbusiness.com/br/apostas-esportivas/congresso-adia-debate-sobre-proibicao-das-bets-para-2027-e-amplia-risco-de-derrota-do-governo-lula/
[30]: https://www.infomoney.com.br/?p=3047049
[31]: https://www.netvasco.com.br/n/354781/disputa-entre-libra-e-lfu-termina-com-valores-proximos-veja-quanto-blocos-vao-faturar-com-tv
[32]: https://blogs.correiobraziliense.com.br/dribledecorpo/forte-uniao-projeta-salto-de-ate-548-na-receita-de-clubes-da-serie-b/
[33]: https://www12.senado.leg.br/noticias/materias/2025/11/27/lei-de-incentivo-ao-esporte-se-torna-politica-permanente
[34]: https://www.cbf.com.br/a-cbf/noticias/informes-cbf/a/cbf-anuncia-novo-calendario-do-futebol-profissional-masculino
[35]: https://monitormercantil.com.br/pandemia-atingiu-quase-10-da-receita-dos-clubes-da-serie-a/

## 2. Desenho

Todos os números estão em `js/sim/world-data.js`.

- **Sorteio próprio.** `stream(state, assunto)` deriva um gerador da semente, da temporada e da rodada. Nada gasta `state.rng`.
- **Eventos de mundo.** 22 eventos. A temporada nasce com 0 (5%), 1 (52%) ou 2 (43%) marcados; consequência (a cerveja volta, a obra fica pronta) ocupa a vaga do próximo. Depois de notícia ruim, a boa pesa mais.
- **Clássico.** `team.rivalId` é mútuo e dura enquanto os dois estiverem na divisão. Clássico: +14% de procura e mais risco.
- **Jogo decisivo.** Últimos 15% das rodadas (no mínimo 3), com acesso, título ou permanência em aberto por até 7 pontos.
- **Organizada.** Relação e tensão andam aos poucos para um alvo feito de apoio, regra da casa, humor, resultado e preço do ingresso. Desligar apoio custa mais relação do que ligar dá.
- **Tribunal.** Processo, julgamento 3 ou 4 rodadas depois, uma rodada para recorrer, pena.
- **Arbitragem.** O lance polêmico é sorteado no começo e entra na hora marcada. Gol anulado espera até 42 minutos por um gol de verdade daquele time e o tira do placar; se não sair, a jogada anulada aparece sozinha.

| Chance por jogo | Base | Muda com |
| --- | --- | --- |
| Lance polêmico | 33% | estilo do árbitro, clássico e decisão (+15% cada), vídeo |
| Mosaico em casa | 4,5% | relação, instrumentos, clássico |
| Sinalizador em casa | 7% | relação, regra do clube, lei |
| Briga em clássico ou jogo que decide (26/12, decisão do dono) | 20%, em casa ou fora | tensão e regra da casa; cai para um quinto se já houve uma na temporada e para a metade se houve na anterior |
| Objeto, canto, invasão, briga em jogo comum, em casa | 1,6%, 1,3%, 0,7%, 1,3% | tensão, clássico (×1,7), decisão (×1,35), divisão, público, regra da casa |

**Decisões** (`pendingEvent`): duas saídas, e três em `juiz:erro`, `torcida:cobranca` e na sentença com portões fechados. A segunda opção nunca cobra. Dividem o calendário `sim.lastEventWeek` com vestiário e comercial: o que pode esperar respeita as três semanas; assunto do jogo que acabou e sentença com prazo entram na hora e empurram os outros.

## 3. Medido

`node tests/world-batch.mjs 16 3`: 288 temporadas pelo jogo real, arquibancada neutra, respostas ao acaso.

| Meta (16.4) | Medido |
| --- | --- |
| Polêmica em 1 jogo a cada 3 | 1 a cada 2,7 |
| Erro que muda o placar, 1 a cada 8 a 10 | 1 a cada 8,8 (6,7 sem vídeo, perto de 15 com vídeo) |
| Arquibancada, 1 a cada 4 a 6 jogos em casa, a maioria festa | 1 a cada 4,5; festa, 1 a cada 6,1 |
| Briga rara | 1 a cada 56 jogos em casa (antes da mudança de 26/12; ver abaixo) |
| 1 ou 2 eventos de mundo por temporada | 1,47; nenhum em 4%, três em 6% |
| Saldo perto de zero | pontos por jogo 0,00; erros a favor 678, contra 678; caixa −0,6% da receita; humor +1,9 por temporada |

| Arquibancada | Vantagem de casa | Ocorrência em casa | Apoio, % da receita |
| --- | --- | --- | --- |
| Neutra | 1,02 | 1 a cada 4,5 | 0 |
| Bancar tudo | 1,27 | 1 a cada 3,0 (quase tudo festa) | 3,8% |
| Linha dura | 0,82 | 1 a cada 12,6 | 0 |

Campanhas de 9 temporadas, antes e depois da ligação:

| Perfil (campanhas) | Temporadas por acesso | Vitórias | Divisão final |
| --- | --- | --- | --- |
| Dedicado (50) | 2,2 → 2,3 | 47,3% → 47,9% | 3,50 → 3,56 |
| Básico (24) | 2,9 → 2,8 | 42,6% → 42,4% | 2,29 → 2,17 |
| Parado (24) | 9,8 → 7,2 | 30,4% → 32,8% | 0,21 → 0,50 |
| Apelão (24) | 5,5 → 4,2 | 33,0% → 35,4% | 0,63 → 1,04 |

Parado e apelão subiram um pouco. São poucos acessos por lote, então a amostra não separa efeito de acaso; vale repetir na calibragem final.

### Briga de torcida depois da mudança de 26/12

`node tests/confusao-batch.mjs 10 6 f`: 360 temporadas pelo jogo real (60 por divisão), arquibancada neutra, respostas ao acaso. Antes: mesmo lote, com a regra antiga.

| Divisão | Por temporada, antes | Por temporada, depois | Em clássico, depois (120 jogos) |
| --- | --- | --- | --- |
| Várzea | 0,20 | 0,57 | 15 |
| Estadual | 0,18 | 0,42 | 13 |
| Série D | 0,37 | 0,57 | 15 |
| Série C | 0,37 | 0,65 | 15 |
| Série B | 0,60 | 0,70 | 14 |
| Série A | 0,92 | 0,92 | 17 |
| Média | 0,44 | 0,64 | 12% dos clássicos |

- Os 20% valem quando não houve briga recente; com o respiro (`CROWD_ODDS.brawlRest`), a média por clássico fica em 12%. Sem o respiro, a Várzea dava 0,88 por temporada (só ela foi medida assim).
- Na Série A a maior parte vem do jogo comum: são 34 rodadas.
- **Consequência proporcional.** Humor da torcida -3, reputação -1, torcida -0,5% (antes, -5, -2 e -1%). Na primeira, multa certa se condenado, e 25% de chance de setor fechado (ou de uma viagem sem torcida). Portões fechados só para quem teve outra briga nesta temporada ou na anterior.
- O relatório da rodada ganhou a linha "Briga na arquibancada parou o jogo por N minutos".
- A cena `trouble` foi conferida no jogo de verdade, com simulação, tela e cena (`dev/confusao-tomadas.js`, tomada `briga-de-torcida`): aparece no lance, para o jogo e fica na lista. Em 4× ou com as cenas desligadas não há cena de corte.

## 4. Lances que a partida emite

`event.type`: `kickoff`, `goal`, `save`, `miss`, `foul`, `yellow`, `red`, `injury`, `halftime`, `fulltime` e o novo **`incident`** (arquibancada; não é jogada, `playerId` nulo).

| `incident.kind` | `event.type` | `event.kind` |
| --- | --- | --- |
| `crowd:mosaic`, `crowd:flares`, `crowd:protest`, `crowd:chant`, `crowd:objects`, `crowd:invasion`, `crowd:brawl` | `incident` | igual ao do incidente |
| `ref:penalty` | `goal`, `save` ou `miss` | `penalty`, `penalty-over`, `penalty-post` |
| `ref:no-penalty` | `miss` | `blocked` |
| `ref:goal-off` | `miss` | `goal-off:offside` |
| `ref:goal-on` | `goal` | `area-finish`, `header`, `rebound`, `cross-volley` |
| `ref:red` | `red` | `studs-up` |
| `ref:var` | qualquer um acima, ou `yellow` | os acima, `goal-off:var`, ou `hard-foul` (vermelho virou amarelo) |

Os `kind` de jogada comum seguem na seção 9.1 do contrato. Campos a mais no incidente de arbitragem: `call` (lance original), `error` (o erro ficou de pé), `scored` (mexeu no placar), `decision` (`goal-off`, `penalty`, `no-penalty`, `red`, `no-red`, `confirmed`), `undone` (tirou um gol já dado), `short` (frase curta do erro). No de arquibancada: `allowed` (sinalizador combinado, sem multa).

`event.incident` é o mesmo objeto de `match.incidents`; depois de salvar e carregar viram duas cópias iguais.

## 5. Ligação

`js/sim/world-hooks.js` é a porta de entrada.

| Arquivo | O que chama |
| --- | --- |
| `setup.js` | `initLivingWorld(state)` no fim de `newGame` e de `migrate` |
| `match.js` | `openMatch` no fim de `startMatch`; em cada posse, `worldStep(...) ?? afterStep(state, playPossession(state))`; `homeEdge` multiplica `MATCH.home`; `expel` saiu de `sendOff`; `unsaid` evita repetir frase no jogo |
| `engine.js` | `resolvePossession` recebe a vantagem de casa como 4º parâmetro |
| `week.js` | `otherScore` nos outros jogos, `supportTotal` na despesa, `closeWorldWeek`, ganchos do comercial, `recovery`, `youthGrowth`, `prizes` |
| `economy.js` | `gateFactor`, `gateClosed`, `caravanFactor`, `supportTotal` |
| `buildings.js`, `market.js`, `contracts.js` | `buildCost`, `marketPrices`, `wageDemand` |
| `season.js` | `seasonWorld(state, lines)` no fim de `startNextSeason` |
| `events.js` | `worldDilemma` antes dos outros dilemas; `resolveWorldEvent` para ids `mundo:`, `torcida:`, `juiz:` |
| `social.js` | sem preleção com o treinador suspenso |

`sponsorMarket`, `barIncome` e `bannedSectors` são lidos só pelo comercial. `live.js` repete a conta de `simulateScore` guardando o minuto; um teste compara os dois.

**Ordem em `finishMatch`:** placares da rodada → `commercialWeek` e caixa → `season.round` e `sim.week` andam → notícia do jogo → obras → `updateSquad` → `updateFans` → **`closeWorldWeek`** (arquibancada, árbitro, tribunal, organizada, eventos) → `commercialOnRules` e `commercialOnIncident` → rivais, diretoria, propostas → `state.match = null` → fim de temporada ou mercado → `maybeEvent` (mundo vivo, lei, comercial, vestiário).

**Ordem na virada:** divisão, elenco, times e tabela novos → meta → mercado → `commercialSeason` → patrocínio dos rivais → notícia de abertura → **`seasonWorld`**.

## 6. Para a imprensa

Encaixe depois dos ganchos do comercial e antes de `state.match = null`; na virada, depois de `seasonWorld`.

`state.world.facts` guarda a última rodada, e `finishMatch().report.world` traz uma cópia:

```js
{
  season, round,                 // round: índice da rodada jogada
  match: { homeId, awayId, isHome, score, attendance, stakes, closedDoors, incidents },
  referee: { name, style, var, grade, errors: [ { minute, text, favors } ], text, isHome },
  court: [ { caseId, kind, stage, text, sentence } ],     // 'acquitted' | 'sentenced' | 'enforced' | 'appeal'
  events: [ { id, kind, title, text, phase } ],           // 'start' | 'end'
  mood,                          // quanto o mundo mexeu no humor nesta rodada
}
```

- **Incidente da sua torcida:** `kind` começa com `crowd:` e `side` é o seu lado. `allowed` é festa combinada.
- **Erro que ficou de pé:** `error: true`; `favors` diz quem ganhou.
- **Penas em vigor e processos:** `state.discipline`, ou `disciplineInfo(state)`. Recurso feito no meio da semana entra em `facts.court` com `stage: 'appeal'`.
- **Histórico de eventos:** `state.world.log`, até 20, com `kind`.
- **Decisão da imprensa na mesma fila:** `ask(state, id, data, { weeks, urgent })`, de `world-core.js`. O prefixo novo precisa entrar em `isWorldEvent` e `dilemma`, em `world-hooks.js`.
- `juiz:erro` já é a coletiva sobre arbitragem. Se houver coletiva no mesmo jogo, não pergunte do juiz de novo.

## 7. Pendências

- Acréscimos e substituição comum não têm narração: faltam chaves em `narration.js`.
