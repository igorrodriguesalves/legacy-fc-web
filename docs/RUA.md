# A rua do estádio

O porte acompanha o estádio. Do lado de fora da várzea, a câmera encontra a rua de terra, a venda de espetinho, o carro de som e a entrada simples do campo. Quando o estádio cresce, surgem a avenida, as filas separadas, a praça e as catracas eletrônicas. De noite, as lâmpadas e os faróis acompanham a hora do jogo.

## Quando entra na transmissão

| Plano | Duração a 1× | O que aparece |
| --- | ---: | --- |
| Rua | 2,3 s | A torcida a caminho do portão, entre vendedores e gente do bairro |
| Chegada do time | 2,3 s | O veículo do clube no meio da festa |
| Entrada | 2,1 s | A fila anda até o portão ou a catraca |
| Saída | 2,4 s | Com o resultado definido, gente festejando, voltando para casa ou de cabeça baixa |

A chegada completa soma 6,7 segundos. Ela aparece na estreia em casa, no clássico, na decisão, na última rodada em casa se coincidir com a última do campeonato e a cada quarto mando. Entre essas datas, o segundo mando de cada grupo de quatro recebe um plano. Pelo número da temporada e pelos mandos anteriores, a mesma partida sempre recebe o mesmo programa.

Só há rua em casa, com público, cenas ligadas e ritmo 1×. Com movimento reduzido, a câmera externa fica parada e a transmissão reserva no máximo um plano de rua, dando preferência à chegada. Um toque em Pular encerra a sequência inteira, interrompe o som desse plano e devolve a cena ao jogo. A decisão vem de `street-plan.js`. A cidade da semana não interfere na simulação.

## Depois do apito

A saída pode entrar em jogos grandes, goleadas, quedas ou no segundo mando de cada grupo de três. O relógio precisa deixar 2,4 segundos para a rua e uma margem de 0,6 segundo dentro da janela de 20 segundos. Uma troca de camisas ou uma volta olímpica pode gastar esse tempo. Confusão no apito final, cerimônia de título e festa de acesso dispensam a saída.

A queda depende de `matchFate`, com o resultado da rodada. A cena começa em silêncio, passa pela torcida saindo e mostra um companheiro consolando o outro. A queda em campo independe da rua. O visitante pode ver a reação do time sem ver o bairro do adversário.

## A semana no CT

A leitura de `townMood` usa o próximo mando, o placar anterior e o resumo da temporada. Na véspera em casa há pastel, gente no balcão e bandeiras nas cores do time. A vitória traz buzinas ao voltar ao clube. O som dura mais em clássico ou goleada e só começa uma vez por rodada na sessão. No acesso a carreata tem seis carros, no título nove. No rebaixamento, a avenida esvazia e sobra um torcedor no meio-fio.

## Como conferir e desligar

- Abra `dev/dia-de-jogo.html?level=0&classico&hour=14&kind=clear`. Repita com níveis 3 e 6 e hora 20. Use os botões de entrada, fim e queda. Sem avanço automático, chame `fire('entrance')` e depois `step(1.2)`. A função `cost().day` mostra qual plano está em cena. Use `?auto&classico` para deixar o relógio andar.
- Para retirar só os planos externos da partida, acrescente `?rua=0` ao endereço ou `&rua=0` se já houver parâmetros. Recarregue sem a chave para restaurar os planos. A opção Cenas e o ritmo rápido também dispensam a rua. A maquete do CT continua funcionando.
- Em `dev/cidade.html`, alterne véspera, vitória, clássico, título, acesso e queda. Verifique a avenida nos dois sentidos e mude a hora para conferir as luminárias.
- Rode `node --test tests/rua.test.mjs` para conferir os planos e `node dev/dia-de-jogo.mjs` para exercitar o diretor, inclusive os pulos. O cenário externo esconde o estádio enquanto está no quadro. Se o módulo falhar, a partida segue sem ele.
