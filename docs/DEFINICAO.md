# Definição da cena 3D

Dona: frente DEFINIÇÃO. Código: `js/scene/quality.js` (contas e ligação), encaixe em `js/scene/index.js`, escolha em Ajustes → Tela → Nitidez. Prova: `tests/definicao.test.mjs`. Bancada: `dev/nitidez.html`.

## Por que saía mole

O teto era fixo: 2 pixels de desenho por px de CSS. O Galaxy Z Fold8 tem 2,63, então a cena era desenhada com 58% dos pixels da tela e esticada 1,31 vez; a interface ia na densidade cheia. O print do dono confirma: a marca que a ampliação deixa na imagem corresponde a exatos 2,0. O ajuste automático não tinha descido.

## O que vale agora

| Nitidez | Lado da imagem | Pixels da tela | Muda sozinha |
| --- | --- | --- | --- |
| Automática (padrão) | do cheio para baixo | de 100% para baixo | sim |
| Máxima | cheio (tela de densidade 1 no computador: desenha em dobro e reduz) | 100% | não |
| Equilibrada | 76% | 58% (o que era antes no Fold8) | não |
| Econômica | 50% | 25% | não |

Nitidez é quantos pixels; **Qualidade gráfica** é detalhe (torcida, sombra, malha de perto). São independentes.

Para testar sem gravar a escolha: `?nitidez=max`, `?nitidez=equilibrada`, `?nitidez=economica`, `?nitidez=auto`.

## A regra do automático

Números em `TUNE` e `PIXELS`, em `quality.js`.

- **Começo**: densidade cheia, com teto de 5,5 milhões de pixels no toque e 9 milhões no computador. Pelo nome da placa de vídeo, aparelho médio começa em até 2,2 milhões (4,2 no computador) e fraco em até 1,1 (2,1). O nome só escolhe o começo: quem manda depois é a medida.
- **Medida**: janelas de 2 s, tempo médio sem os 10% piores quadros. Ignora 4 s ao abrir e ao trocar de cena, 1,2 s depois de cada mudança, e engasgo solto acima de 0,25 s.
- **Desce** com 2 janelas seguidas acima de 22 ms (menos de 45 quadros por segundo): um degrau; dois a partir de 30 ms; três a partir de 50 ms. Degraus: 100, 86, 74, 62, 50, 40 e 33% do lado; no celular, nunca menos de 1 pixel por px de CSS.
- **Sobe** um degrau com 3 janelas até 18,2 ms (55 ou mais). Se em até 1 min não se sustentar, volta, e a tentativa seguinte exige 12 e depois 48 janelas; após três falhas, não tenta mais naquela cena.
- **Gargalo que não é pixel**: se descer não render 10%, a nitidez volta. Só abaixo de 28 quadros por segundo sai detalhe (nível de qualidade).
- **Recomeça a conta** ao entrar e sair da partida, abrir, fechar ou girar o aparelho, e quando a área livre muda (painel recolhido, "ver só o jogo"). O automático guarda o degrau de nitidez depois de três janelas estáveis. Depois de subir, aguarda o período de recaída antes de gravar. A chave local `legacyfc.automatico.v1` separa clube e partida, tamanho, orientação, classe gráfica, densidade e preferência de qualidade. As últimas 12 combinações valem por sete dias. Uma escolha manual ou forçada pelo endereço tem prioridade. Sem acesso ao armazenamento o ajuste continua na sessão. O save do clube não muda.

Aparelho que recusa a suavização abre sem ela; anisotropia acima do que a placa aceita é reduzida pelo próprio Three.js.

## Custo

Milhões de pixels por quadro, com densidade 2,63 nos três primeiros:

| Tela (CSS) | Antes | Automática no começo | Máxima | Equilibrada | Econômica |
| --- | --- | --- | --- | --- | --- |
| 416 × 537 | 0,89 | 1,54 | 1,54 | 0,89 | 0,39 |
| 932 × 640 | 2,39 | 4,12 | 4,12 | 2,38 | 1,03 |
| Fold aberto, tela cheia (932 × 704) | 2,62 | 4,53 | 4,53 | 2,61 | 1,13 |
| 1920 × 1080, densidade 1 | 2,07 | 2,07 | 8,29 | 2,07 | 1,17 |

Memória de textura: não depende da tela.

| Textura | Antes | Depois |
| --- | --- | --- |
| Placas, LED e letreiros | 1024², 5,3 MB | 2048², 21,3 MB (aparelho fraco ou qualidade baixa: como antes) |
| Nomes das costas | 512 × 1024 em 4 canais, 2,7 MB | 1024 × 2048 em 1 canal, 2,7 MB |
| Placar do estádio | 256 × 96, 0,1 MB | 768 × 288, 1,1 MB |

Total contado na bancada (texturas enviadas à placa, partida, nível 4): 63,6 MB antes, 79,5 MB depois; na proporção real, 72,8 MB. As superfícies de desenho não entram nessa conta e crescem com os pixels.

## Como conferir no aparelho

1. Abra uma partida e espere uns 15 segundos.
2. Vá em Ajustes → Tela → Nitidez. A linha diz quantos pontos a cena desenha e a porcentagem da tela. No Fold8 a Automática deve dizer 100%.
3. Menos de 100%: o jogo mediu lentidão. Escolha Máxima e veja se fica fluido; se ficar, me diga, porque a regra foi rígida demais.
4. Jogue uma partida inteira e sinta a temperatura.

Se **esquentar**: Equilibrada (volta ao gasto de antes); se ainda esquentar, Econômica. Se **travar**: Econômica e, em Qualidade gráfica, Baixa.
Para mudar para todo mundo: `PIXELS.touch.forte` e `PIXELS.touch.auto` (teto e começo no celular) e `TUNE.slow` (quando descer).

## O que só o aparelho diz

Quadros por segundo, temperatura e bateria em densidade cheia. A máquina de desenvolvimento não tem placa de vídeo: a regra foi provada com tempos de quadro simulados, não medidos.
