# Estádio vivo e preparação do beta

A base deste ensaio é a [revisão dos seis estádios](REVISAO.md). A [auditoria de evolução](EVOLUCAO.md) cobre carreira, elenco, treino, contratos e compatibilidade dos saves. Todos os clubes e personagens do jogo são fictícios.

## Iluminação da transmissão

Ajustes → Qualidade gráfica → Ultra habilita a iluminação extra. Com sol, a sombra de nuvens passa sobre o corte do gramado e as linhas de cal. A direção acompanha o vento. Com movimento reduzido, a sombra fica parada. À noite, a luz de quatro grupos de refletores chega aos dois lados da camisa e desenha penumbras em torno dos pés. Na chuva, os reflexos dependem da altura e da direção da câmera, com interrupções nas folhas da grama.

Usei o plano de contato já existente nos jogadores. As penumbras secundárias aproximam a direção das torres. A silhueta principal continua sendo a do jogador articulado. Comparei Alta e Ultra na mesma transmissão em 932 × 640, às 14h, 16h, 18h e 21h, com céu limpo e chuva em horários diferentes. Reduzi o brilho do reflexo em câmera baixa para evitar que as folhas parecessem cinza. As posições dos jogadores podem variar entre capturas da transmissão.

![Campo de dia e à noite, antes à esquerda e depois à direita](evidencias/7-transmissao.webp)

Na comparação controlada do campo com quatro jogadores, a versão anterior e a nova tiveram oito texturas e as mesmas contagens abaixo. O trabalho extra por pixel em Ultra ainda requer medição na GPU de um aparelho físico.

| Cena | Chamadas de desenho | Triângulos |
| --- | ---: | ---: |
| Meio-campo visto de cima | 5 | 35.052 |
| Perto dos atletas, seco ou molhado | 7 | 73.108 |
| Campo aberto com chuva | 4 | 12.660 |

![Mesma câmera e posição no campo de prova. Original à esquerda e novo acabamento à direita](evidencias/7-iluminacao.webp)

## Peso do chute e recuperação do jogador

A falta forte mostrava a mão do lado do apoio voltando para a frente na hora em que a perna já tinha cruzado o corpo. O rosto também acompanhava a rotação do quadril e acabava virado para longe da linha do chute.

Agora o jogador arma o ombro no último passo, puxa o braço de apoio para trás e deixa a outra mão completar o arco um pouco depois. O queixo sobe antes de o tronco se endireitar. Na pancada, os braços se abrem de novo para amortecer o pouso. A chapa conserva mais abertura lateral e a folha seca interrompe o movimento mais cedo. Na paradinha há uma espiada no goleiro antes da batida.

O trabalho é em 19 animações existentes, com 5 finalizações de bola rolando, 8 cobranças de falta e 6 de pênalti. Os movimentos usam o tempo da própria animação e acompanham a escolha do pé. A mudança se limita a ombros, braços, punhos, tronco e cabeça em `js/scene/moves-play-detail.js`. O modo de movimento reduzido conserva a pose anterior.

Na falta forte com pé direito, 250 ms após o toque, o desvio horizontal do rosto em relação à linha de chute passou de 33,3° a 2,1°. No eixo local do quadril, o punho do lado de apoio passou de 28 cm à frente a 24 cm atrás, enquanto o outro foi de 4 cm atrás a 46 cm à frente. São medidas da pose de referência a 60 Hz, com a variação individual desativada.

### Verificações

- O ensaio em Node comparou 304 chutes nas 19 fichas, nos dois pés, com quatro variações de execução e com as duas opções de movimento. Nos 43.044 quadros coincidiram posição, orientação, fase da passada, quadril, pernas, tornozelos, referência do pé e as 41.292 referências disponíveis da bola. Todos os tempos de toque e duração foram iguais. Nos 21.522 quadros em modo calmo coincidiram também os demais canais da pose.
- `ESCALA=real node tools/prova-jogo.mjs --n=1 --solto=30` produziu relatório idêntico nas duas versões. Foram 427 gestos e 59 batidas, sem erro de desfecho nem pé deslizando. Permaneceram os avisos anteriores de abertura das pernas, um passe por fora distante, dois gestos interrompidos, uma sobreposição no carrinho e repetições.
- Em Node, a mediana do custo adicional isolado por chamada a `gestureDetail` durante um chute foi de 0,43 µs de CPU. Foram 11 rodadas alternadas de 103.270 chamadas por versão com 4.490 poses de referência. É uma medida local do cálculo da pose. O desempenho em um Galaxy físico continua sem medição.

- Em mais oito lances do diretor com os dois mandos, incluindo gols, defesas, falta e pênaltis, comparei 6.207 quadros a 60 Hz. Coincidiram o relógio, a trajetória da bola, as posições, a direção, a passada, o quadril e os tornozelos dos 22 atletas e os 72 sinais emitidos.
- Na bancada WebGL `dev/anim-jogo.html?manual&escala=real`, foram 77 pares de imagens no Chromium com SwiftShader. Fiz 42 pares em 416 × 537 com pé direito, 21 em 932 × 640 com pé esquerdo e 14 em 1280 × 800 com pé direito. Os tempos, posições de campo, tornozelos, referência do pé e da bola coincidiram em todos os pares. As chamadas WebGL ficaram em 8 por quadro nas duas versões. O teste usa um jogador e uma bola na bancada.


![Falta, sem-pulo e pênalti forte. Em cada par, o original está acima e a versão nova abaixo](evidencias/7-chutes.webp)

## Torcida por setores

O grito que o jogo já dava na hora do gol continua. Agora há uma segunda resposta visível. Começa atrás da baliza e percorre as curvas do estádio em uma velocidade menor que a do primeiro grito. Os torcedores da frente com cachecol dão um pulo, amortecem a queda e levantam o tecido na hora em que a resposta chega à fileira. No quase gol, o princípio de comemoração vira mãos na cabeça ou corpo curvado. Como a direção envia o mesmo aviso de erro para a bola na trave e outros quase gols, a reação vale para os dois.

A organizada e os setores vizinhos alternam o coro a cada dois tempos da bateria. Fazem três chamadas e uma pausa. Os mastros acompanham o movimento com atraso de 85 ms. Quatro desenhos novos se somam aos oito originais, sempre nas cores dos clubes fictícios. A torcida da casa pode seguir cantando depois de levar um gol, conforme a regra já existente da organizada forte.

A resposta usa os mesmos avisos, origens do gol e relógios da torcida. A geometria de cada setor e suas bandeiras compartilham três vetores. No andar superior a distância é calculada no vértice. Nas primeiras fileiras a fase é escolhida quando o torcedor troca de gesto. Não há cronômetro ou chamada de desenho individual. O efeito respeita a ocupação e dá prioridade à ola e ao mosaico. Movimento reduzido desativa as novas respostas.

Na bancada `dev/festa.html` em 932 × 640, nível 5, 16 pares de imagens nos mesmos instantes preservaram os 34.316 lugares, 1.534 torcedores articulados e 91 bandeiras. O quadro do coro atrás do pênalti manteve 42 chamadas e 604.646 triângulos. No gol com papel picado foram 46 chamadas e 640.646 triângulos em ambas as versões. Na tela fechada com chuva, qualidade baixa e movimento reduzido, os três setores ficaram sem a animação extra.

O cálculo isolado de gestos em Node com 1.602 torcedores passou de 0,0116 para 0,0128 ms por quadro na mediana. A textura de gestos cresceu 3.936 bytes. O chute na trave recebe o mesmo sinal de um quase gol. A organizada pode seguir cantando mesmo depois de sofrer gol.

![Canto e resposta, quase gol e lamento, gol e segunda reação](evidencias/7-arquibancada.webp)

## O que aconteceu jogando

No encerramento da revisão anterior, em 416 × 537 a 1×, usei um save de clássico no terrão com a semente `imp6-7`. A simulação deu empate em 1 × 1, com invasão do cachorro, pênalti defendido e nove expulsos depois do apito. O roteiro passou pelos 19 lances, zona mista, coletiva e relatório sem erro. A prova usa o relógio do jogo com amostras da renderização em WebGL por software.

![Seis momentos do clássico decidido no terrão](evidencias/7-apito.webp)

### Repetição na nova versão

Usei novamente os saves de quatro dos seis estádios da [bateria anterior](REVISAO.md), com relógio acelerado a 4× no Chromium. Joguei da tela do clube ao relatório, passando pelo intervalo. Comparei a lista de eventos de cada jogo com a da execução anterior. Os 75 lances saíram na mesma ordem e os quatro placares coincidiram. Houve áudio em todas as partidas, sem erro de navegador nem perda de contexto de desenho. O navegador registrou avisos do renderizador por software.

| Janela | Estádio | Condição | Qualidade | Placar | Lances |
| --- | ---: | --- | --- | --- | ---: |
| 416 × 537 | 4 | Noite limpa | Ultra | 6 × 0 | 20 |
| 932 × 640 | 5 | Chuva forte à noite | Ultra | 2 × 2 | 20 |
| 1280 × 800 | 6 | Entardecer | Ultra | 4 × 0 | 16 |
| 416 × 537 | 2 | Tarde nublada | Automática | 5 × 0 | 19 |

Os três primeiros jogos usaram a nova cena. O último rodou diretamente do pacote de distribuição, sem parâmetro de qualidade, depois da revisão do aviso de contrato no Mercado. Os tempos de parede dessas provas não representam os quadros por segundo em um aparelho.

![Jogo em tela fechada](evidencias/7-fechado.webp)

![Jogo em tela aberta](evidencias/7-aberto.webp)

![Jogo no computador](evidencias/7-pc.webp)

![Jogo no pacote de distribuição](evidencias/7-automatico.webp)

## Atualização sem perder o clube

No Chromium de teste, carreguei o pacote `5daf5ac679` e mantive a aba aberta enquanto o servidor local passou a servir o pacote novo. Toquei em Atualizar quando apareceu o aviso. O cache antigo deu lugar ao novo, com 381 arquivos do jogo, um índice e as duas bibliotecas externas servidas de cópias locais no ensaio. O save permaneceu idêntico nos 33.595 bytes. Desliguei a rede do navegador, recarreguei o jogo, toquei em Continuar e confirmei o clube e a versão em Ajustes.

![Aviso e versão nova após atualizar sem perder o clube](evidencias/7-atualizar.webp)

![Hora do pacote nas três telas](evidencias/7-pacote.webp)

## Limites

O Chromium com SwiftShader permite reproduzir lances e inspecionar as imagens. O FPS, a troca de tela ao abrir o dobrável, a temperatura, a memória, a duração da bateria e a saída de áudio precisam de conferência em aparelhos reais. A câmera e os limites do verificador ficaram intactos. O recorte de geometria do PR 1 continua fora da versão.

Repeti `node tools/camera-check.mjs` nas duas escalas. Na clássica, 5.660 conferências sem falha. Na real, o verificador retornou código 1 pelos mesmos 52 casos em 5.625 conferências, com 42 em 1c e 10 em 2f.

## Roteiro curto para os quatro testes em aparelho

1. **Celular fechado.** Comece com a qualidade Automática. Entre em um jogo, dê uma instrução no intervalo e volte ao clube. Confira o placar e se algum comando ficou coberto.
2. **Tela aberta.** Abra o aparelho durante uma partida e dobre novamente após um gol. Veja se a câmera preserva a bola, se o placar continua correto e se o áudio permanece sincronizado.
3. **Computador.** Escolha Ultra, assista a uma partida à noite e observe refletores, campo, bandeiras e reações após o gol. Compare uma cobrança e um replay. No Mercado, confira a proposta antes de confirmar a compra.
4. **Continuidade.** Depois de o jogo indicar que está disponível sem conexão, saia e volte sem rede. Confira se o clube, a rodada e o caixa continuam iguais. Ao voltar à rede, use Atualizar se aparecer um aviso.

Para relatar um problema, anote a versão e a hora em Ajustes, aparelho, navegador, qualidade, minuto da partida ou tela, ação e resultado. Uma captura sem dados pessoais ajuda a reproduzir.
