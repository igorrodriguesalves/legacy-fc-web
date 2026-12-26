# Vitrine dos patrocínios

Pedido do Igor em 26/12/2026: "crie uma jogada de câmeras onde ela vai abrir a visão do estádio e destacar a placa de publicidade que está sendo vendida". Antes, a proposta era um cartão de texto na folha de Finanças, ao lado de um desenho plano da camisa e do estádio.

## A jogada

1. Patrocínios mostra uma linha por proposta. O toque na linha (ou num espaço do desenho e das listas) encolhe a folha para um cartão.
2. A câmera abre o estádio inteiro (0,8 s), respira (0,2 s) e mergulha até o espaço (1,2 s), com a marca já aplicada. Toque na cena, Espaço ou Enter pula.
3. O espaço ganha moldura que pulsa devagar e o resto escurece um pouco. "Como está / Como fica" (tecla C) troca a marca no lugar.
4. Recusar, Contraproposta e Assinar são os mesmos botões de antes e funcionam durante o voo. Assinou: a peça acende, um clarão curto, som do contrato e das câmeras.
5. Fechar (X, Esc ou arrastar o cartão para baixo) devolve a câmera para onde estava e a folha de Finanças reaparece no mesmo ponto.

Com "reduzir movimento" tudo é corte seco, sem clarão nem balanço.

## Onde cada espaço aparece

| Espaço | Lugar na cena |
| --- | --- |
| Placas | O trecho exato da vaga: muro pintado (estádio 0 e 1), placa fixa (2 e 3), LED (4 a 6), com o rodízio parado na marca |
| Placar | Testeira da moldura do placar (estádio 3 em diante) |
| Nome do estádio | Letreiro da fachada (estádio 2 em diante; a venda abre no 3) |
| Centro de treinamento | Letreiro do portão do CT (campo de treino 2 em diante) |
| Máster, costas, mangas, calção, material | O capitão de pé no gramado, com a camisa de jogo; a câmera fecha na parte do corpo |
| O que não existir em 3D | A câmera fica no plano geral e o cartão avisa que o espaço não aparece na maquete |

## Peças

- `js/scene/showcase.js`: câmera, moldura e troca de marca. Entra por `scene.showcase()` em `js/scene/index.js`, que resolve no palco ou em `null`.
  `prepare(slot)`, `show({ slot, index, now, next, side, won })`, `look('now' | 'next')`, `setArea({ top, right, bottom, left })`, `skip()`, `sign(estado)`, `close({ instant })`.
- `js/ui/screens/vitrine.js` e `css/vitrine.css`: cartão, setas entre propostas, atalhos. Não calcula valor, multa nem trava: o cartão é montado com as partes de `offerCard`.
- `js/ui/screens/commercial.js`: `showPlace()` decide entre a vitrine e a folha antiga (`slotSheet`).
- Bancada: `dev/vitrine.html` (tira de quadros e jogo de verdade).

## Quando vale o formato antigo

Sem cena 3D, durante o tutorial (ele aponta para os cartões da lista), com partida em andamento, se o módulo não carregar ou se a cena falhar no meio.

## Cuidados

- `showcase.js` lê `lens.o.ads` do estádio (`cells`, `q`, `l`, `U`, `tex`). Quem mudar `stadium-ads.js` precisa manter esses nomes.
- A conta da célula do LED (`ledCell`) espelha a ordem de `Ads.playlist`: mudou lá, muda aqui.
