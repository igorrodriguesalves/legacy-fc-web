# Animações: ficha para o diretor

Duas partes: **bola rolando e lances decisivos** (`js/scene/moves-play*.js`, frente ANIM-JOGO) e **festa, árbitro, banco e beira do campo** (`js/scene/moves-show*.js`, frente ANIM-FESTA). As duas se registram sozinhas em `ACTS` e `STANCES`: todo nome desta ficha funciona em `actors.act(i, nome, opts)` e `actors.setStance(i, nome)`.

---

# Parte 1: jogo e lances decisivos

## Como tocar um gesto

```js
const r = actors.act(i, 'fk-over', { foot: 1, contact: 1.2, seed: 7 });   // → { contact, duration } em segundos
```

| Opção | O que faz |
| --- | --- |
| `foot` ou `side` | `1` direita do ATOR (padrão), `-1` esquerda. Espelha tudo: passos, giro, bola. No goleiro é o lado do voo. Sem `foot`, o chute de quem vem correndo usa a perna livre. |
| `contact` | Segundos até o toque. O gesto inteiro estica ou encurta para o toque cair na hora pedida (até 2,5× mais rápido, 2,8× mais lento). |
| `toward: { x, z }` | Vira o corpo para o alvo antes do toque; o deslocamento do gesto segue esse rumo. |
| `seed` | Fixa a variação de braços, tronco e ritmo (até 3,5%). Sem ela, cada repetição sai um pouco diferente. `plain: 1` desliga (replay e fotos). |
| `power` ou `height` | Só nos cabeceios com salto: altura do pulo. |
| `reach`, `height`, `hold` | Só nos voos do goleiro (abaixo). |

`duration` já soma o que o gesto encadeia (queda, rolamento, levantada). Com a pose-base `down`, quem cai fica no chão.

## Onde está a bola

- **No toque**: `contactSpot(nome, { foot, scale })` (de `moves-play.js`) dá o ponto medido de onde o ator começou o gesto. `x > 0` é a esquerda dele, `z > 0` é a frente. A tabela traz esses números para o pé direito, em unidades de cena.
- **Durante o gesto**: `actors.ballPoint(i, vetor)` devolve a posição da bola no mundo enquanto ela está com o corpo (pé, peito, mãos), já acompanhando dribles, matadas e defesas agarradas. Devolve `null` quando ela já saiu: daí em diante é a física. `footPoint` devolve o mesmo ponto.
- **Quem agarra** (`hold: 1`, `gk-catch-*`, `gk-scoop`, `gk-smother`) fica com a bola abraçada: depois do gesto use `actors.handPoint(i)`. `actors.hold(i, false)` solta.
- A velocidade de saída sugerida está em `PLAY[nome].go` (metros por segundo, no rumo do gesto) e a de chegada em `PLAY[nome].from`.

## Corrida e batida (falta, pênalti, escanteio, tiro de meta)

A corrida **faz parte** do gesto. O ator começa parado no ponto de saída; `startFor` diz qual é:

```js
const p = actors.startFor(i, 'fk-over', bola, alvo, { foot: 1 });   // { x, z, facing, toward }
actors.goTo(i, p.x, p.z, { speed: 1.3, face: alvo });               // anda até a marca (ou place(i, p.x, p.z, p.facing) num corte)
// quando chegar:
const r = actors.act(i, 'fk-over', { foot: 1, toward: p.toward });
// em r.contact segundos a bola sai da marca
```

`alvo` é para onde a bola parte (o ponto do gol, não o meio da barreira). O número no fim do nome é a quantidade de passos.

Sequência pronta de falta: `place-ball` → `measure-steps` → `deep-breath` → `fk-*` → reação. Pênalti: `place-ball` → `measure-steps` → `deep-breath` → `pen-*`. Escanteio: `place-ball` → `set-signal` → `corner-*`. `place-ball` começa com a bola nas mãos (`actors.hold(i, true)` antes) e termina com ela no chão, a 0,57 da frente do ator; `measure-steps` recua 2 unidades e vai 1 para o lado esquerdo (`foot: -1`: direito).

## Goleiro

```js
actors.setStance(g, 'gk-line');                                      // na linha, balançando
actors.act(g, 'gk-arms');  actors.act(g, 'gk-point', { side: 1 });   // guerra de nervos
actors.act(g, 'gk-split', { contact: 0.2 });                         // o passinho: pousa junto com a batida do cobrador
actors.act(g, 'gk-dive', { side: 1, reach: 2.2, height: 0.8, contact: 0.45 });
```

- `reach`: distância lateral da bola até o goleiro, em unidades de cena (0,4 a 2,9). `height`: 0 no chão, 1 no travessão. As mãos chegam exatamente nesse ponto no toque. `gk-dive` escolhe entre rasteiro, meia altura e ângulo; os três também têm nome próprio.
- `hold: 1` agarra e rola abraçado; sem `hold` espalma. No ângulo com alcance acima de 2, só a mão de cima chega (`tip: 0` força as duas).
- Para ser vencido: mande `reach` 0,4 menor que a bola, ou `contact` 0,1 s atrasado; ou use `gk-frozen` e `gk-frango`.
- Depois: `gk-shout`, `gk-celebrate` (defendeu); `gk-beaten`, `gk-rage`, `gk-fetch` (levou o gol; em `gk-fetch` ele começa a 1,7 da bola, de frente para ela).

## Barreira e área

- Barreira: `wall-form` (entra de lado, 0,72 para a direita dele) → pose `wall-hold` → `wall-jump` com `contact` igual ao instante em que a bola passa. Troque um ou dois homens por `wall-jump-turn` (vira de costas) ou `wall-flinch` (não sai do chão). A pose `wall-hold` já varia a proteção de ator para ator; `opts.variant` 0, 1 ou 2 fixa.
- Homem deitado: `act('wall-lie-down')` e, no instante `contact`, `setStance(i, 'wall-lie', { fade: 0.1 })`. Para levantar: `setStance(i, 'play')` e `act('up-side')`.
- Esperando o escanteio: poses `mark-box` (marcador) e `box-jostle` (os dois); `box-push` com `box-pushed`; `shirt-pull` com `shirt-pulled`; `hold-box`.
- Disputa no alto: o atacante faz `header-jump`, `header-run` ou `diving-header`; o zagueiro que perde faz `header-duel` com o mesmo `contact`. Se a defesa ganha, `def-header`.
- As distâncias de cada dupla estão na tabela Duplas.

## Jogo corrido

Quem escolhe os gestos da bola rolando é `js/scene/director/gestures.js` (criado pelo `Brain`): o diretor e as jogadas pedem `pass`, `long-pass`, `shot`, `header`, `tackle`, `dive`, `catch`, `lament`, `protest`, `fall`… e o pedido vira um gesto desta ficha conforme distância, ângulo do corpo, pé bom, pressão, corrida, altura da bola e cansaço, sem repetir o último da mesma família. Pedido com nome próprio (`shot-placed`, `gk-spread`…) passa direto. Dentro de uma cena de corte ele fica calado.

- `meet: { x, y, z }` em qualquer gesto com toque: o corpo corrige o caminho aos poucos para a parte certa encostar na bola naquele ponto (até 3,2 u/s; erro no toque abaixo de 0,06). Pode ser a própria bola (`meet: D.ball`).
- `reach` em `slide-clean`, `slide-block`, `slide-foul` e `shot-slide`: distância até a bola; o carrinho encurta.
- `G.finish(...)` escolhe a finalização de primeira antes do cruzamento e devolve altura da bola, ponto de saída e hora do salto; `G.dribble(...)` faz o drible e o bote no vazio; `G.open(de, para)` tira os corpos do corredor do chute (vale também dentro de cena); `G.ring(bola, batedor)` esvazia a bola parada.
- Arbitragem, locomoção e o contato e as reações que faltavam estão na seção "Repertório 2", no fim deste arquivo.
- Prova sem navegador: `node tools/prova-jogo.mjs --n=4` (pé, bola, atropelo, gesto cortado, repetição, desfecho) e `--tira=goal/header` (oito quadros da jogada).

## Câmera baixa

Os gestos foram olhados de perto a 1,4 de altura, em diagonal. Rendem melhor: cobrança a 45° pela frente, do lado do pé que bate; voo do goleiro de frente, câmera a 0,9 de altura; bicicleta e peixinho de perfil.

## Tabela

Gerada por `node tools/tiras.mjs --ficha` a partir das fichas (não edite à mão). Tempo em segundos no ritmo normal.

<!-- tabela-jogo:inicio -->

### Bola parada (26)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `fk-over` | Falta colocada por cima da barreira, 3 passos | 1,07 s | 2,02 s | chapa (parte de dentro do pé); x -1,16, altura 0,20, frente 2,64 | volta à base |
| `fk-over-2` | Falta colocada, 2 passos | 0,82 s | 1,77 s | chapa (parte de dentro do pé); x -0,65, altura 0,20, frente 1,86 | volta à base |
| `fk-over-5` | Falta colocada, 5 passos em curva | 1,60 s | 2,55 s | chapa (parte de dentro do pé); x -2,04, altura 0,20, frente 3,81 | volta à base |
| `fk-power` | Falta de peito de pé, forte, 5 passos | 1,60 s | 2,55 s | peito do pé; x -0,96, altura 0,20, frente 3,80 | volta à base |
| `fk-power-3` | Falta forte, 3 passos | 1,07 s | 2,02 s | peito do pé; x -0,72, altura 0,20, frente 2,63 | volta à base |
| `fk-dry` | Folha seca, 3 passos | 1,07 s | 2,02 s | peito do pé; x -0,57, altura 0,20, frente 2,51 | volta à base |
| `fk-dry-5` | Folha seca, 5 passos | 1,60 s | 2,55 s | peito do pé; x -0,83, altura 0,20, frente 3,69 | volta à base |
| `fk-outside` | Falta de três dedos, 3 passos | 1,07 s | 2,02 s | três dedos (parte de fora); x -0,62, altura 0,20, frente 2,62 | volta à base |
| `fk-outside-5` | Falta de três dedos, 5 passos | 1,60 s | 2,55 s | três dedos (parte de fora); x -1,00, altura 0,20, frente 3,79 | volta à base |
| `fk-low` | Falta rasteira por baixo da barreira, 3 passos | 1,07 s | 2,02 s | chapa (parte de dentro do pé); x -0,92, altura 0,20, frente 2,43 | volta à base |
| `pen-power` | Pênalti forte, 5 passos (meio ou ângulo) | 1,60 s | 2,55 s | peito do pé; x -1,08, altura 0,20, frente 3,80 | volta à base |
| `pen-power-3` | Pênalti forte, 3 passos | 1,07 s | 2,02 s | peito do pé; x -0,72, altura 0,20, frente 2,63 | volta à base |
| `pen-placed` | Pênalti colocado, 4 passos | 1,43 s | 2,38 s | chapa (parte de dentro do pé); x -1,33, altura 0,20, frente 3,22 | volta à base |
| `pen-placed-2` | Pênalti colocado, 2 passos | 0,82 s | 1,77 s | chapa (parte de dentro do pé); x -0,56, altura 0,20, frente 1,74 | volta à base |
| `pen-low` | Pênalti rasteiro no canto, 4 passos | 1,33 s | 2,28 s | chapa (parte de dentro do pé); x -1,19, altura 0,20, frente 3,13 | volta à base |
| `pen-chip` | Pênalti de cavadinha, 5 passos | 1,60 s | 2,55 s | bico; x -0,96, altura 0,20, frente 3,79 | volta à base |
| `corner-in` | Escanteio fechado, 3 passos | 1,07 s | 2,02 s | chapa (parte de dentro do pé); x -1,34, altura 0,20, frente 2,64 | volta à base |
| `corner-out` | Escanteio aberto, 4 passos | 1,33 s | 2,28 s | peito do pé; x -1,24, altura 0,20, frente 3,38 | volta à base |
| `corner-low` | Escanteio rasteiro no primeiro pau | 0,82 s | 1,77 s | chapa (parte de dentro do pé); x -0,45, altura 0,20, frente 1,65 | volta à base |
| `pen-stutter` | Pênalti com paradinha curta | 1,72 s | 2,60 s | chapa (parte de dentro do pé); x -0,39, altura 0,20, frente 2,60 | volta à base |
| `place-ball` | Ajeita a bola na marca | 0,95 s | 2,50 s | mãos; x 0,00, altura 0,20, frente 0,57 | volta à base |
| `measure-steps` | Recua contando os passos | 1,90 s | 3,30 s | ver ponto; x 0,00, altura 0,20, frente 0,57 | volta à base |
| `deep-breath` | Respira fundo e encara o gol | 0,80 s | 2,40 s | sem bola | volta à base |
| `set-signal` | Levanta o braço: jogada ensaiada | 0,45 s | 1,70 s | sem bola | volta à base |
| `throw-stand` | Arremesso lateral parado | 0,68 s | 1,35 s | mãos; x 0,00, altura 2,09, frente 0,21 | volta à base |
| `throw-long` | Lateral longo para a área | 1,22 s | 2,05 s | mãos; x 0,00, altura 2,07, frente 2,47 | volta à base |

### Goleiro (37)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `goal-kick` | Tiro de meta longo | 1,33 s | 2,28 s | peito do pé; x -1,46, altura 0,20, frente 3,38 | volta à base |
| `gk-dive-low` | Voo rasteiro | 0,42 s | 2,09 s | mãos; x -2,30, altura 0,24, frente 0,25 | encadeia `gk-roll` |
| `gk-dive-mid` | Voo à meia altura | 0,42 s | 2,30 s | mãos; x -2,30, altura 1,00, frente 0,25 | encadeia `gk-roll` |
| `gk-dive-high` | Voo no ângulo | 0,42 s | 2,36 s | mãos; x -2,40, altura 1,92, frente 0,25 | encadeia `gk-roll` |
| `gk-dive` | Voo (escolhe pela altura) | 0,42 s | 2,38 s | mãos; x -2,30, altura 1,36, frente 0,25 | encadeia `gk-roll` |
| `gk-roll` | Rola depois do voo | 0,30 s | 1,24 s | sem bola | encadeia `gk-up` |
| `gk-roll-hold` | Rola abraçado com a bola | 0,40 s | 2,11 s | sem bola | encadeia `gk-up-hold` |
| `gk-up` | Goleiro levanta rápido | 0,40 s | 0,78 s | sem bola | volta à base |
| `gk-up-hold` | Levanta com a bola | 0,60 s | 1,25 s | sem bola | volta à base |
| `gk-split` | Passinho antes da batida | 0,26 s | 0,62 s | sem bola | volta à base |
| `gk-arms` | Balança os braços na linha | 0,50 s | 2,40 s | sem bola | volta à base |
| `gk-point` | Aponta o canto para o batedor | 0,50 s | 2,30 s | sem bola | volta à base |
| `gk-touch-bar` | Pula e toca o travessão | 0,46 s | 1,20 s | sem bola | volta à base |
| `gk-ready` | Bate as luvas e abre os braços | 0,30 s | 1,70 s | sem bola | volta à base |
| `gk-catch-chest` | Encaixe no peito | 0,30 s | 1,00 s | mãos; x 0,00, altura 1,24, frente 0,42 | volta à base |
| `gk-catch-drop` | Encaixa no peito e cai em cima da bola | 0,32 s | 2,50 s | mãos; x 0,00, altura 0,76, frente 0,59 | encadeia `gk-up-hold-front` |
| `gk-up-hold-front` | Levanta de cima da bola | 0,60 s | 1,20 s | sem bola | volta à base |
| `gk-catch-high` | Segura no alto, joelho protegendo | 0,50 s | 1,35 s | mãos; x 0,00, altura 2,87, frente 1,08 | volta à base |
| `gk-scoop` | Encaixa a rasteira de joelho | 0,36 s | 1,25 s | mãos; x 0,00, altura 0,20, frente 0,44 | volta à base |
| `gk-tip-over` | Ponta dos dedos por cima do travessão | 0,46 s | 2,24 s | mãos; x -0,17, altura 3,00, frente -0,78 | encadeia `gk-back-up` |
| `gk-back-up` | Goleiro levanta de costas | 0,50 s | 1,00 s | sem bola | volta à base |
| `gk-punch` | Soco de duas mãos | 0,50 s | 1,35 s | mãos; x 0,00, altura 2,55, frente 1,60 | volta à base |
| `gk-punch-one` | Soco de uma mão | 0,46 s | 1,20 s | mãos; x -0,25, altura 2,64, frente 1,18 | volta à base |
| `gk-smother` | Saída nos pés do atacante | 0,62 s | 3,11 s | mãos; x -0,76, altura 0,20, frente 2,36 | encadeia `gk-roll-hold` |
| `gk-spread` | Cresce e fecha o ângulo | 0,34 s | 1,30 s | mãos; x 0,44, altura 0,65, frente 0,76 | volta à base |
| `gk-kick-save` | Defesa com o pé | 0,24 s | 1,10 s | mãos; x -0,97, altura 0,25, frente 0,25 | volta à base |
| `gk-throw` | Reposição com a mão por cima | 0,72 s | 1,45 s | mãos; x -0,25, altura 2,15, frente 1,14 | volta à base |
| `gk-roll-out` | Rola a bola com a mão | 0,62 s | 1,30 s | mãos; x -0,27, altura 0,20, frente 1,05 | volta à base |
| `gk-punt` | Reposição com o pé, bola da mão | 0,86 s | 1,70 s | peito do pé; x -0,12, altura 0,20, frente 1,98 | volta à base |
| `gk-frozen` | Parado vendo a bola entrar | 0,30 s | 2,10 s | sem bola | volta à base |
| `gk-frango` | Frango: passa por baixo | 0,40 s | 2,60 s | mãos; x 0,02, altura 0,20, frente 0,36 | volta à base |
| `gk-fetch` | Busca a bola no fundo da rede | 1,30 s | 3,00 s | mãos; x 0,00, altura 0,20, frente 1,71 | volta à base |
| `gk-shout` | Grita com a zaga | 0,40 s | 2,20 s | sem bola | volta à base |
| `gk-celebrate` | Comemora a defesa | 0,50 s | 2,30 s | sem bola | volta à base |
| `gk-beaten` | Vencido: mão no rosto | 0,70 s | 2,60 s | sem bola | volta à base |
| `gk-rage` | De joelhos, soca o gramado | 0,72 s | 2,70 s | sem bola | volta à base |
| `gk-organize` | Arruma a barreira | 0,50 s | 2,80 s | sem bola | volta à base |

### Barreira e marcação (26)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `wall-form` | Entra na barreira e se protege | 1,00 s | 1,90 s | sem bola | volta à base |
| `wall-jump` | Barreira pula | 0,42 s | 1,05 s | sem bola | volta à base |
| `wall-jump-turn` | Pula virando de costas | 0,42 s | 1,50 s | sem bola | volta à base |
| `wall-flinch` | Encolhe na barreira | 0,24 s | 0,95 s | sem bola | volta à base |
| `wall-lie-down` | Deita atrás da barreira | 0,95 s | 1,35 s | sem bola | volta à base |
| `def-header` | Zagueiro afasta de cabeça, braço abrindo espaço | 0,47 s | 1,30 s | testa; x 0,05, altura 2,13, frente 1,45 | volta à base |
| `header-duel` | Zagueiro sobe junto e perde no alto | 0,46 s | 1,60 s | sem bola | volta à base |
| `box-push` | Empurra o adversário na área | 0,42 s | 2,00 s | sem bola | volta à base |
| `box-pushed` | Leva o empurrão, segura e devolve | 0,42 s | 2,00 s | sem bola | volta à base |
| `tackle-stand` | Bote: desarme em pé | 0,26 s | 0,85 s | chapa (parte de dentro do pé); x 0,10, altura 0,20, frente 1,28 | volta à base |
| `tackle-poke` | Toca de bico, esticado | 0,28 s | 0,95 s | bico; x -0,07, altura 0,20, frente 1,44 | volta à base |
| `slide-clean` | Carrinho na bola (entra correndo) | 0,46 s | 2,15 s | bico; x 0,03, altura 0,20, frente 2,64 | encadeia `up-slide` |
| `slide-block` | Bloqueio de carrinho (entra correndo) | 0,42 s | 2,05 s | ver ponto; x -0,11, altura 0,36, frente 1,96 | encadeia `up-slide` |
| `slide-foul` | Carrinho por trás, faltoso (entra correndo) | 0,42 s | 2,20 s | sem bola | encadeia `up-slide` |
| `block-stand` | Bloqueia o chute em pé, mãos para trás | 0,32 s | 1,00 s | ver ponto; x -0,11, altura 0,65, frente 0,49 | volta à base |
| `intercept` | Antecipa e toma a frente (entra correndo) | 0,34 s | 0,85 s | chapa (parte de dentro do pé); x 0,07, altura 0,20, frente 0,79 | volta à base |
| `shirt-pull` | Puxa a camisa | 0,36 s | 1,25 s | sem bola | volta à base |
| `shirt-pulled` | É puxado pela camisa | 0,36 s | 1,20 s | sem bola | volta à base |
| `hold-box` | Agarra na área | 0,40 s | 1,70 s | sem bola | volta à base |
| `shoulder` | Ombro a ombro (entra correndo) | 0,26 s | 0,75 s | sem bola | volta à base |
| `clear-boot` | Bicão para a arquibancada | 0,36 s | 1,25 s | peito do pé; x -0,11, altura 0,20, frente 1,05 | volta à base |
| `clear-wild` | Rebate de qualquer jeito | 0,30 s | 1,15 s | peito do pé; x -0,36, altura 0,86, frente 1,01 | volta à base |
| `appeal` | Reclama com o juiz de braços abertos | 0,36 s | 2,00 s | sem bola | volta à base |
| `appeal-hand` | Pede mão: bate no braço | 0,40 s | 1,70 s | sem bola | volta à base |
| `appeal-offside` | Braço levantado pedindo impedimento | 0,30 s | 1,60 s | sem bola | volta à base |
| `innocent` | Mãos para o alto: não encostei | 0,30 s | 1,70 s | sem bola | volta à base |

### Finalização (27)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `shot-placed` | Finalização colocada | 0,36 s | 1,15 s | chapa (parte de dentro do pé); x -0,15, altura 0,20, frente 0,72 | volta à base |
| `shot-instep` | Bomba de peito de pé | 0,44 s | 1,35 s | peito do pé; x -0,12, altura 0,20, frente 0,83 | volta à base |
| `shot-long` | Pancada de longe | 0,50 s | 1,45 s | peito do pé; x -0,19, altura 0,20, frente 0,92 | volta à base |
| `shot-toe` | Chute de bico | 0,24 s | 0,82 s | bico; x -0,07, altura 0,20, frente 1,11 | volta à base |
| `shot-outside` | Chute de trivela | 0,40 s | 1,20 s | três dedos (parte de fora); x -0,21, altura 0,20, frente 0,79 | volta à base |
| `shot-volley` | Voleio | 0,44 s | 1,25 s | peito do pé; x -0,79, altura 1,07, frente 0,76 | volta à base |
| `shot-scissor` | Voleio no ar, corpo deitado | 0,52 s | 2,37 s | peito do pé; x -0,27, altura 1,40, frente 1,24 | encadeia `up-side-l` |
| `shot-half-volley` | Bate-pronto | 0,36 s | 1,12 s | peito do pé; x -0,10, altura 0,20, frente 0,70 | volta à base |
| `bicycle` | Bicicleta (começa de costas) | 0,62 s | 2,79 s | peito do pé; x -0,07, altura 1,80, frente -0,97 | encadeia `up-back` |
| `half-bicycle` | Meia-bicicleta (começa de costas) | 0,50 s | 2,65 s | peito do pé; x -0,06, altura 1,87, frente -0,41 | encadeia `up-back` |
| `diving-header` | Peixinho (entra correndo) | 0,46 s | 2,72 s | testa; x 0,00, altura 0,24, frente 2,32 | encadeia `up-prone` |
| `header-stand` | Cabeceio parado | 0,38 s | 1,05 s | testa; x 0,07, altura 1,53, frente 0,71 | volta à base |
| `header-jump` | Cabeceio com salto | 0,42 s | 1,15 s | testa; x 0,06, altura 2,19, frente 0,58 | volta à base |
| `header-run` | Cabeceio na corrida (entra correndo) | 0,46 s | 1,30 s | testa; x 0,03, altura 2,09, frente 2,03 | volta à base |
| `header-down` | Cabeceio para o chão | 0,44 s | 1,18 s | testa; x 0,08, altura 1,96, frente 0,72 | volta à base |
| `header-flick` | Casquinha | 0,38 s | 1,05 s | alto da cabeça; x 0,02, altura 2,36, frente -0,33 | volta à base |
| `shot-chip` | Cavadinha (entra correndo) | 0,34 s | 1,05 s | bico; x -0,17, altura 0,20, frente 0,82 | volta à base |
| `shot-turn` | Gira e bate (começa de costas) | 0,86 s | 1,65 s | chapa (parte de dentro do pé); x 0,44, altura 0,20, frente -0,71 | volta à base |
| `shot-slide` | Finaliza de carrinho (entra correndo) | 0,46 s | 2,35 s | bico; x 0,15, altura 0,88, frente 2,54 | encadeia `up-slide` |
| `shot-tap` | Empurra para o gol | 0,24 s | 0,80 s | chapa (parte de dentro do pé); x 0,03, altura 0,20, frente 0,74 | volta à base |
| `shot-rabona` | Finalização de letra | 0,38 s | 1,15 s | ver ponto; x 0,47, altura 0,20, frente 0,06 | volta à base |
| `shot-heel` | Finalização de calcanhar (começa de costas) | 0,32 s | 0,95 s | calcanhar; x -0,04, altura 0,20, frente -0,43 | volta à base |
| `chest-volley` | Mata no peito e bate | 0,98 s | 1,85 s | peito do pé; x -0,03, altura 0,35, frente 1,20 | volta à base |
| `shot-no-bounce` | Sem-pulo | 0,40 s | 1,25 s | peito do pé; x -0,07, altura 0,20, frente 1,10 | volta à base |
| `shot-whiff` | Furada | 0,44 s | 2,10 s | ver ponto; x -0,44, altura 0,20, frente 0,53 | volta à base |
| `header-glance` | Desvia de leve de cabeça | 0,39 s | 1,10 s | testa; x 0,18, altura 2,07, frente 0,49 | volta à base |
| `shot-reflex` | Bico no reflexo | 0,18 s | 0,82 s | bico; x -0,04, altura 0,75, frente 0,99 | volta à base |

### Passe e cruzamento (20)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `pass-inside` | Passe de chapa | 0,26 s | 0,78 s | chapa (parte de dentro do pé); x 0,01, altura 0,20, frente 0,61 | volta à base |
| `pass-firm` | Passe forte rasteiro | 0,32 s | 0,95 s | chapa (parte de dentro do pé); x 0,01, altura 0,20, frente 0,55 | volta à base |
| `pass-outside` | Passe de três dedos | 0,27 s | 0,82 s | três dedos (parte de fora); x -0,18, altura 0,20, frente 0,69 | volta à base |
| `pass-rabona` | Passe de letra | 0,36 s | 1,00 s | ver ponto; x 0,47, altura 0,20, frente 0,06 | volta à base |
| `pass-heel` | Passe de calcanhar | 0,34 s | 0,86 s | calcanhar; x -0,09, altura 0,20, frente -0,03 | volta à base |
| `pass-first` | Passe de primeira | 0,20 s | 0,62 s | chapa (parte de dentro do pé); x -0,10, altura 0,20, frente 0,70 | volta à base |
| `pass-no-look` | Passe olhando para o outro lado | 0,28 s | 0,90 s | chapa (parte de dentro do pé); x 0,09, altura 0,20, frente 0,62 | volta à base |
| `pass-head` | Passe de cabeça | 0,34 s | 0,95 s | testa; x 0,07, altura 1,69, frente 0,59 | volta à base |
| `pass-chest` | Passe de peito | 0,34 s | 1,00 s | peito; x 0,00, altura 1,45, frente 0,21 | volta à base |
| `pass-scoop` | Toque por cima | 0,30 s | 0,88 s | bico; x -0,16, altura 0,20, frente 0,75 | volta à base |
| `pass-long` | Lançamento longo | 0,42 s | 1,20 s | peito do pé; x -0,25, altura 0,20, frente 0,78 | volta à base |
| `pass-switch` | Inversão de jogo | 0,46 s | 1,25 s | chapa (parte de dentro do pé); x -0,18, altura 0,20, frente 0,52 | volta à base |
| `pass-through` | Enfiada entre os zagueiros | 0,28 s | 0,98 s | chapa (parte de dentro do pé); x 0,01, altura 0,20, frente 0,66 | volta à base |
| `pass-layoff` | Pivô ajeita de costas | 0,26 s | 0,84 s | chapa (parte de dentro do pé); x -0,08, altura 0,20, frente 0,74 | volta à base |
| `pass-stretch` | Passe esticando a perna | 0,30 s | 0,98 s | bico; x -0,06, altura 0,20, frente 1,41 | volta à base |
| `cross-run` | Cruzamento na corrida (entra correndo) | 0,42 s | 1,30 s | chapa (parte de dentro do pé); x -0,06, altura 0,20, frente 0,73 | volta à base |
| `cross-low` | Cruzamento rasteiro para trás (entra correndo) | 0,36 s | 1,15 s | chapa (parte de dentro do pé); x 0,06, altura 0,20, frente 0,73 | volta à base |
| `cross-outside` | Cruzamento de trivela (entra correndo) | 0,38 s | 1,15 s | três dedos (parte de fora); x -0,25, altura 0,20, frente 0,84 | volta à base |
| `cross-first` | Cruzamento de primeira na corrida (entra correndo) | 0,42 s | 1,30 s | chapa (parte de dentro do pé); x -0,06, altura 0,20, frente 0,73 | volta à base |
| `cross-far` | Cruzamento alto no segundo pau (entra correndo) | 0,42 s | 1,30 s | peito do pé; x -0,28, altura 0,20, frente 0,90 | volta à base |

### Reação colada no lance (11)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `watch-ball` | Torce com o corpo pela bola | 0,50 s | 1,40 s | sem bola | volta à base |
| `hands-head` | Mãos na cabeça | 0,36 s | 2,00 s | sem bola | volta à base |
| `knees-drop` | Cai de joelhos | 0,42 s | 2,60 s | sem bola | volta à base |
| `bow-ground` | Testa no gramado | 0,90 s | 3,00 s | sem bola | volta à base |
| `punch-grass` | Soca o gramado | 0,70 s | 2,40 s | sem bola | volta à base |
| `look-flag` | Olha para o bandeira | 0,40 s | 1,70 s | sem bola | volta à base |
| `disbelief` | Mãos na cintura, não acredita | 0,50 s | 2,20 s | sem bola | volta à base |
| `face-shirt` | Esconde o rosto na camisa | 0,50 s | 2,20 s | sem bola | volta à base |
| `kick-air` | Chuta o ar de raiva | 0,36 s | 1,40 s | sem bola | volta à base |
| `relief` | Alívio: solta o ar | 0,50 s | 1,80 s | sem bola | volta à base |
| `clench` | Punho cerrado | 0,34 s | 1,20 s | sem bola | volta à base |

### Domínio (11)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `trap-inside` | Domínio de chapa | 0,20 s | 0,62 s | chapa (parte de dentro do pé); x -0,06, altura 0,20, frente 0,68 | volta à base |
| `trap-sole` | Domínio de sola | 0,22 s | 0,72 s | sola; x -0,17, altura 0,21, frente 0,57 | volta à base |
| `trap-chest` | Matada no peito | 0,36 s | 1,12 s | peito; x 0,00, altura 1,41, frente 0,16 | volta à base |
| `trap-chest-jump` | Mata no peito saltando | 0,38 s | 1,15 s | peito; x 0,00, altura 1,90, frente 0,14 | volta à base |
| `trap-thigh` | Matada na coxa | 0,32 s | 1,00 s | coxa; x -0,11, altura 1,17, frente 0,31 | volta à base |
| `trap-instep` | Matada no peito do pé | 0,34 s | 1,00 s | peito do pé; x -0,12, altura 0,95, frente 0,88 | volta à base |
| `trap-head` | Amortece de cabeça | 0,32 s | 1,05 s | testa; x 0,00, altura 1,95, frente -0,09 | volta à base |
| `trap-outside` | Domínio de três dedos | 0,20 s | 0,68 s | três dedos (parte de fora); x -0,11, altura 0,20, frente 0,52 | volta à base |
| `trap-run` | Domínio orientado (entra correndo) | 0,20 s | 0,60 s | chapa (parte de dentro do pé); x -0,06, altura 0,20, frente 0,54 | volta à base |
| `trap-turn` | Domina girando (começa de costas) | 0,22 s | 1,00 s | chapa (parte de dentro do pé); x -0,21, altura 0,20, frente 0,37 | volta à base |
| `shield-hold` | Protege de costas para o marcador (começa de costas) | 0,40 s | 1,70 s | sola; x -0,07, altura 0,20, frente 0,44 | volta à base |

### Condução (4)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `touch-short` | Toque curto de condução (entra correndo) | 0,14 s | 0,36 s | três dedos (parte de fora); x -0,31, altura 0,20, frente 0,41 | volta à base |
| `touch-long` | Toque longo de condução (entra correndo) | 0,16 s | 0,42 s | peito do pé; x -0,14, altura 0,20, frente 0,65 | volta à base |
| `sole-roll` | Rola de sola para o lado | 0,20 s | 0,74 s | sola; x -0,28, altura 0,20, frente 0,52 | volta à base |
| `flick-up` | Levanta a bola com o pé | 0,42 s | 0,98 s | peito do pé; x -0,15, altura 0,29, frente 0,58 | volta à base |

### Drible (18)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `step-over` | Pedalada (entra correndo) | 0,32 s | 1,00 s | fora do outro pé; x 0,01, altura 0,20, frente 0,78 | volta à base |
| `step-over-double` | Pedalada dupla (entra correndo) | 0,30 s | 1,45 s | três dedos (parte de fora); x 0,00, altura 0,20, frente 0,65 | volta à base |
| `elastico` | Elástico (entra correndo) | 0,30 s | 0,98 s | chapa (parte de dentro do pé); x -0,93, altura 0,20, frente 0,60 | volta à base |
| `cut-inside` | Corte seco para dentro (entra correndo) | 0,30 s | 0,95 s | chapa (parte de dentro do pé); x 0,12, altura 0,20, frente 0,97 | volta à base |
| `cut-outside` | Corte para fora (entra correndo) | 0,28 s | 0,90 s | três dedos (parte de fora); x -0,49, altura 0,20, frente 0,79 | volta à base |
| `nutmeg` | Caneta (entra correndo) | 0,24 s | 1,05 s | chapa (parte de dentro do pé); x 0,07, altura 0,20, frente 0,98 | volta à base |
| `sombrero` | Chapéu (entra correndo) | 0,34 s | 1,50 s | bico; x -0,14, altura 0,20, frente 0,95 | volta à base |
| `vaca` | Drible da vaca (entra correndo) | 0,22 s | 1,20 s | peito do pé; x 0,08, altura 0,20, frente 1,22 | volta à base |
| `half-moon` | Meia-lua (entra correndo) | 0,24 s | 1,40 s | três dedos (parte de fora); x -0,36, altura 0,20, frente 1,01 | volta à base |
| `roulette` | Roleta (entra correndo) | 0,24 s | 1,30 s | sola; x 0,06, altura 0,20, frente 0,94 | volta à base |
| `body-feint` | Finta de corpo (entra correndo) | 0,26 s | 0,95 s | fora do outro pé; x 0,05, altura 0,20, frente 0,73 | volta à base |
| `fake-shot` | Finta de chute (entra correndo) | 0,56 s | 1,20 s | chapa (parte de dentro do pé); x 0,18, altura 0,20, frente 0,85 | volta à base |
| `croqueta` | Um pé para o outro (entra correndo) | 0,18 s | 0,82 s | chapa (parte de dentro do pé); x 0,11, altura 0,20, frente 0,76 | volta à base |
| `drag-back` | Puxa de sola e gira (começa de costas) (entra correndo) | 0,24 s | 1,20 s | sola; x -0,15, altura 0,22, frente 0,90 | volta à base |
| `cruyff` | Finge o cruzamento e corta por trás (entra correndo) | 0,46 s | 1,20 s | chapa (parte de dentro do pé); x 0,28, altura 0,20, frente 0,91 | volta à base |
| `stop-go` | Para e arranca (entra correndo) | 0,26 s | 1,20 s | sola; x -0,14, altura 0,23, frente 1,03 | volta à base |
| `lambreta` | Lambreta (entra correndo) | 0,44 s | 1,60 s | calcanhar; x 0,00, altura 1,13, frente 0,35 | volta à base |
| `heel-chop` | Corte de calcanhar (entra correndo) | 0,32 s | 1,00 s | ver ponto; x 0,00, altura 0,20, frente 0,65 | volta à base |

### Contato e queda (15)

| Gesto | O que é | Toque | Duração | Bola no toque: parte do corpo e ponto | Depois |
| --- | --- | --- | --- | --- | --- |
| `up-back` | Levanta de costas no chão | 0,70 s | 1,45 s | sem bola | volta à base |
| `up-side` | Levanta de lado | 0,60 s | 1,25 s | sem bola | volta à base |
| `up-prone` | Levanta de bruços | 0,62 s | 1,30 s | sem bola | volta à base |
| `up-slide` | Levanta do carrinho no embalo | 0,40 s | 0,85 s | sem bola | volta à base |
| `stumble` | Tropeça e se segura (entra correndo) | 0,20 s | 1,05 s | sem bola | volta à base |
| `collide` | Trombada: bate e recua | 0,16 s | 1,10 s | sem bola | volta à base |
| `fall-side` | Cai de lado e segura a canela (entra correndo) | 0,34 s | 2,60 s | sem bola | encadeia `up-side` |
| `fall-roll` | Voa na entrada e rola (entra correndo) | 0,36 s | 2,87 s | sem bola | encadeia `up-side` |
| `fall-forward` | Cai de bruços e escorrega (entra correndo) | 0,36 s | 2,60 s | sem bola | encadeia `up-prone` |
| `fall-back` | Cai de costas | 0,40 s | 2,75 s | sem bola | encadeia `up-back` |
| `fall-sit` | Fica sentado no drible | 0,42 s | 2,10 s | sem bola | volta à base |
| `plea-ground` | No chão, pede a falta | 0,45 s | 2,00 s | sem bola | volta à base |
| `hamstring` | Fisgada: põe a mão na coxa (entra correndo) | 0,30 s | 2,00 s | sem bola | volta à base |
| `shake-leg` | Testa a perna e volta | 0,40 s | 1,70 s | sem bola | volta à base |
| `up-side-l` | Levanta do lado esquerdo | 0,60 s | 1,25 s | sem bola | volta à base |

### Duplas (8)

Quem faz o primeiro gesto é a referência: o par fica no ponto (x à esquerda, z à frente, em unidades de cena), virado como ele (0) ou de frente para ele (180), e começa o gesto dele com o atraso indicado.

| Gesto | Par | x | z | Virado | Atraso |
| --- | --- | --- | --- | --- | --- |
| `def-header` | `header-duel` | 0,59 | 1,64 | 180° | 0,00 s |
| `header-duel` | `header-jump` | -0,11 | 0,65 | 0° | 0,04 s |
| `box-push` | `box-pushed` | 0,00 | 0,65 | 0° | 0,00 s |
| `slide-clean` | `stumble` | 0,26 | 2,64 | 180° | 0,30 s |
| `slide-foul` | `fall-roll` | 0,00 | 1,21 | 0° | 0,10 s |
| `shirt-pull` | `shirt-pulled` | -0,02 | 0,70 | 0° | 0,00 s |
| `hold-box` | `box-pushed` | 0,00 | 0,53 | 0° | 0,10 s |
| `shoulder` | `shoulder` (`foot: -1`) | -0,65 | 0,00 | 0° | 0,00 s |

### Poses-base (13)

| Pose | O que é |
| --- | --- |
| `gk-line` | Na linha esperando a cobrança: braços abertos, balança de um pé para o outro |
| `gk-far` | Bola longe: em pé, mãos na cintura ou soltas |
| `wall-cover` | Na barreira, mãos protegendo (muda de ator para ator) |
| `box-jostle` | Empurra-empurra esperando o escanteio |
| `wall-lie` | Deitado atrás da barreira |
| `mark-box` | Marca na área, mão no adversário |
| `jockey` | Cercando o atacante, baixo e aberto |
| `wall-hold` | O mesmo que wall-cover |
| `hurt-ankle` | Sentado, segura o tornozelo |
| `hurt-knee` | De costas, segura o joelho e rola |
| `hurt-head` | De lado, mão na cabeça |
| `cramp` | Cãibra: de costas, perna para o alto |
| `hurt-stand` | Em pé, poupa a perna, mão na coxa |

<!-- tabela-jogo:fim -->

---

# Parte 2: festa, árbitro, banco e beira do campo

Gestos de um, de dois e de turma: `js/scene/moves-show-*.js` (153 no catálogo). Coreografias: `js/scene/cutscenes-party.js` (53 comemorações) e `js/scene/cutscenes-party-rites.js` (14 rituais, banco, bronca e beira de campo). Bancada: `dev/anim-festa.html` (cada item em laço, de perto e de longe). Teste: `node --test tests/festa.test.mjs`.

## O que a cena `goal` espera receber

`D.cuts.run('goal', { h, t, ev, ... })`, ou `celebrate(D, h, e)` como já é hoje. A cena **começa onde o lance terminou**: não reposiciona o autor, a bola na rede nem o goleiro antes do primeiro corte para a festa.

| Campo | Obrigatório | Para quê |
|---|---|---|
| `h` | sim | quem marcou (item de `D.P`), na posição e na velocidade em que o lance o deixou |
| `t` | não | time de quem marcou (sai de `h.t`) |
| `ev` | sim | evento da partida: `minute`, `score` já com o gol, `kind`, `playerId`, `style` (força uma comemoração pelo nome) |
| `how` | não | `{ kind, golaco }` quando quem chama sabe mais que `ev.kind` (`'free-kick'`, `'penalty'`, `'header'`...) |
| `title` | não | gol do título ou do acesso: o banco invade (`title`). Sem isso, vale decisão (`match.stakes.decisive`) com um gol de frente depois dos 80 |
| `comeback` | não | gol da virada. Sem isso, um gol de frente depois de ter levado gol |
| `ex` | não | contra o ex-clube: comemoração contida (`respect`). Também lê `ev.exClub` e `player.formerTeamId` |

**Câmera na entrega.** Se `D.cam.kind === 'shot'` com `D.cam.shot`, esse plano continua por mais 0,4 s (1×), o tempo de a rede balançar; depois o goleador arranca e vem um corte só, para uma câmera baixa que o acompanha **da posição real dele**. Sem plano, vale a câmera de TV por 0,6 s. O goleiro e a bola ficam como o lance deixou até esse corte.

**Roteiro.** Estalo (o goleador corre, a turma atrás, caminho limpo de adversários) → festa no palco, com a torcida ao fundo → quem reagiu: arquibancada, banco ou treinador, goleiro vencido e zaga se cobrando → replay. Em gol que pesa (clássico, decisão, fim de jogo, virada) entram todos os planos de reação.

**Escolha** (`pickParty`): contexto primeiro (ex-clube, título, ainda atrás no placar: `hurry`, primeira do time: `sky`, a homenagem ao pai), depois sorteio com peso por personalidade (`traits`), placar, minuto e golaço. A última não repete; as oito últimas pesam menos.

**Pênalti perdido.** Quando um pênalti termina em `save` ou `miss`, `match.js` (`vignette`) chama `pen-miss` assim que o lance acaba, com `{ h, t, saved }`; o diretor não precisa pedir. A cena parte do batedor parado onde está; `saved: false` pula a festa do goleiro.

**Vinhetas da partida.** O mesmo `vignette(ev)` sorteia, depois de defesa, chute para fora, falta ou amarelo, no máximo três instantes de beira de campo por jogo, com nove minutos entre um e outro e sem repetir: `almost` (quase gol nosso depois dos 65, sem estar ganhando), `surround` (falta sofrida depois dos 25), `gandula` (mandante um ou dois gols à frente depois dos 78), `dog` (só nos dois primeiros estádios) e `touchline` (humor pelo placar). Nada disso toca a 4× nem com as cenas desligadas.

## Recursos a mais nos gestos

Ligados por `installShow(Actors)` (`moves-show-rig.js`), chamado no fim de `actors.js`:

- `feet(i, t)` no gesto: pé guiado no referencial do começo do gesto. O corpo anda, agacha e gira; o pé plantado não escorrega. `steps()` monta passos marcados.
- `turn`: giro do corpo inteiro. `hands(t, a, par)` no gesto e `grab` na pose: mão presa no corpo do parceiro (`{ mate: índice }`).
- `ride` na pose: montar num osso do companheiro (`{ on: índice }`): nos ombros, nas costas, no colo.
- `tool`: lugar do adereço da mão durante o gesto. `actors.settle(i)`: chega à altura da pose na hora, junto de um corte.
- Canal que uma chave não cita fica parado onde estava (`tidy`); não deriva o gesto inteiro.

## Marcação

`cutscenes-staging.js`: `clearPath(S, a, b, manter, largura, raio, todos)` tira do caminho quem não é da cena, `vacant()` acha lugar livre. Só no instante de um corte. Em cena, quem corre desvia dos outros; o desvio solta 0,2 s antes do abraço.

## Comemorações

| Nome (`ev.style`) | O que é | Quem costuma fazer |
|---|---|---|
| `sky` | Para o céu | quieto, fiel, profissional |
| `fence` | No alambrado, com a torcida | festeiro, esquentado, fiel |
| `pile` | Montinho | — |
| `airplane` | Esquadrilha | brincalhão, festeiro |
| `knees` | De joelhos no gramado | ambicioso, esquentado |
| `badge` | Beijo no escudo | fiel, líder |
| `dance` | Passo combinado | festeiro, brincalhão |
| `bench` | Abraço no treinador | fiel, caseiro |
| `samba` | Sambadinha na roda | brincalhão, festeiro |
| `passinho` | Passinho | festeiro, brincalhão |
| `frevo` | Frevo | festeiro, brincalhão |
| `pagode` | Pagodinho | brincalhão, festeiro |
| `forro` | Forró agarradinho | brincalhão |
| `capoeira` | Capoeira | festeiro, brincalhão |
| `waves` | Braços com a torcida | festeiro, líder |
| `baby` | Embala-neném | caseiro |
| `train` | Trenzinho | brincalhão, festeiro |
| `rowing` | Remada | brincalhão |
| `arch` | Túnel de festa junina | brincalhão, festeiro |
| `photo` | Foto da turma | vaidoso, brincalhão |
| `bowling` | Boliche humano | brincalhão |
| `worship` | Reverência ao craque | vaidoso |
| `huddle` | Roda pulando | líder, profissional |
| `shoulders` | Nos ombros da turma | líder |
| `dive` | Peixinho em fila | festeiro, brincalhão |
| `boots` | Engraxa a chuteira | brincalhão, líder |
| `fishing` | Pescaria | brincalhão |
| `bull` | Toureiro | brincalhão |
| `combo` | Cumprimento ensaiado | brincalhão, festeiro, profissional |
| `bump` | Peitada no ar | esquentado, ambicioso |
| `piggy` | Pula nas costas | festeiro, caseiro |
| `ballboy` | Abraço no gandula | caseiro, fiel, quieto |
| `roar` | Desabafo | esquentado, líder, ambicioso |
| `shirt` | Mostra a camisa | fiel, líder, esquentado |
| `heart` | Coração para a torcida | caseiro, fiel |
| `ear` | Mão na orelha | esquentado, vaidoso |
| `hush` | Pede silêncio | esquentado |
| `phone` | Telefonema | brincalhão |
| `bow` | Reverência | vaidoso, brincalhão |
| `maestro` | Rege a arquibancada | líder, festeiro |
| `name` | Mostra o nome | vaidoso, ambicioso |
| `flex` | Muque | vaidoso, ambicioso |
| `preen` | Ajeita o cabelo | vaidoso |
| `kiss` | Beijo na câmera | vaidoso, festeiro |
| `shrug` | Dá de ombros | quieto, vaidoso |
| `nap` | Soneca | brincalhão, caseiro |
| `scope` | Luneta | brincalhão |
| `watch` | Ainda dava tempo | ambicioso, esquentado |
| `tears` | Chora de alegria | caseiro, fiel, quieto |
| `flip` | Mortal | vaidoso, festeiro, ambicioso |
| `respect` | Sem festa: gol no ex-clube | — |
| `hurry` | Pega a bola e corre | — |
| `title` | Gol do título: o banco invade | — |

## Rituais, banco, bronca e beira de campo

Cenas completas: `scene.playCutscene(nome, dados)` ou `D.cuts.run(nome, dados)`. `t`: time em foco.

| Nome | O que é | Dados | Onde já entra |
|---|---|---|---|
| `huddle`, `coin`, `team-photo`, `blessing` | roda e grito, cara ou coroa, foto oficial, bênção no gramado | `t` | uma por jogo, na entrada |
| `touchline` | treinador na área técnica | `t`, `mood`: `calm`, `hot`, `mad` (chuta a garrafa), `joy`, `despair` | vinhetas da partida |
| `almost` | o banco levanta no quase gol e desaba | `t` | vinhetas da partida |
| `surround` | cercam o juiz; o capitão acalma | `t`, `x`, `z` | vinhetas da partida |
| `pen-miss` | pênalti perdido: desespero, festa do goleiro, consolo | `h`, `t`, `saved`, `gk` | sozinha, depois do pênalti |
| `gandula` | cera do gandula | `t`: quem espera a bola | vinhetas da partida |
| `dog` | o caramelo invade | — | vinhetas, só onde há cachorro |
| `bath`, `lap` | banho no treinador; taça e volta olímpica | `t` | fim de jogo com `party` |
| `farewell`, `defeat` | cumprimentos e aplauso; cabisbaixos | `t` | empate e derrota |

### Comemorações: um jogador (32)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `sky-kneel` | Ajoelha e aponta para o céu | gesto | 2,10 s | 4,70 s |
| `badge-thump` | Bate e beija o escudo | gesto | 1,75 s | 3,30 s |
| `heart-hands` | Coração com as mãos | gesto | 0,60 s | 3,70 s |
| `rock-baby` | Embala-neném | gesto | 0,50 s | 4,20 s |
| `cup-ear` | Mão na orelha | gesto | 0,45 s | 3,90 s |
| `hush` | Pede silêncio | gesto | 0,50 s | 3,40 s |
| `phone-call` | Telefonema | gesto | 0,50 s | 4,30 s |
| `bow` | Reverência | gesto | 0,85 s | 3,60 s |
| `raise-crowd` | Rege a arquibancada | gesto | 0,36 s | 3,00 s |
| `name-back` | Mostra o nome nas costas | gesto | 0,70 s | 3,60 s |
| `show-shirt` | Mostra a camisa | gesto | 0,40 s | 2,90 s |
| `roar` | Desabafo | gesto | 0,50 s | 2,70 s |
| `flex` | Muque | gesto | 1,25 s | 3,20 s |
| `run-arms` | Corre de braços abertos | gesto | 0,40 s | 2,80 s |
| `run-spin` | Corre girando o braço | gesto | 0,30 s | 2,60 s |
| `thank-assist` | Agradece o passe | gesto | 0,35 s | 2,40 s |
| `respect` | Sem festa: gol no ex-clube | gesto | 0,60 s | 3,80 s |
| `tears-joy` | Chora de alegria | gesto | 0,80 s | 5,00 s |
| `backflip` | Mortal para trás | gesto | 0,80 s | 2,50 s |
| `front-flip` | Mortal para a frente | gesto | 0,60 s | 2,20 s |
| `cartwheel` | Estrela | gesto | 0,62 s | 2,20 s |
| `roll` | Cambalhota | gesto | 0,55 s | 2,30 s |
| `belly-slide` | Peixinho no gramado | gesto | 0,46 s | 3,40 s |
| `knee-slide-fists` | Escorrega de joelhos | gesto | 0,42 s | 3,30 s |
| `binoculars` | Luneta | gesto | 0,50 s | 3,60 s |
| `preen` | Ajeita o cabelo e faz pose | gesto | 0,60 s | 4,00 s |
| `camera-kiss` | Beijo na câmera | gesto | 0,75 s | 3,20 s |
| `shrug` | Dá de ombros | gesto | 0,45 s | 2,60 s |
| `nap` | Tira uma soneca | gesto | 0,60 s | 3,20 s |
| `tap-watch` | Aponta o relógio | gesto | 0,50 s | 2,60 s |
| `sh-starfish` | Deitado olhando o céu | pose | — | laço |
| `sh-kneel` | De joelhos, braços abertos | pose | — | laço |

### Comemorações: dança (13)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `sh-samba` | Samba no pé | pose | — | laço |
| `sh-passinho` | Passinho | pose | — | laço |
| `sh-frevo` | Frevo | pose | — | laço |
| `sh-ginga` | Ginga | pose | — | laço |
| `meia-lua` | Meia-lua | gesto | 0,62 s | 1,50 s |
| `sh-clap` | Palma no tempo | pose | — | laço |
| `sh-wave-arms` | Braços no alto | pose | — | laço |
| `sh-cavaco` | Cavaquinho | pose | — | laço |
| `sh-pandeiro` | Pandeiro | pose | — | laço |
| `sh-surdo` | Surdo | pose | — | laço |
| `routine-side` | Passo combinado: lado a lado | gesto | 0,30 s | 4,16 s |
| `routine-spin` | Passo combinado: giro | gesto | 0,30 s | 4,16 s |
| `routine-slide` | Passo combinado: onda | gesto | 0,30 s | 4,16 s |

### Comemorações: dupla e turma (19)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `sh-forro` | Forró agarradinho | pose | — | laço |
| `boot-shine` | Engraxa a chuteira | gesto | 0,80 s | 4,60 s |
| `fish-cast` | Pescaria | gesto | 0,62 s | 5,00 s |
| `bowl` | Boliche humano | gesto | 1,12 s | 4,20 s |
| `photo-click` | Foto da turma | gesto | 1,90 s | 4,20 s |
| `matador` | Toureiro e touro | gesto | 1,15 s | 3,60 s |
| `chest-bump` | Peitada no ar | gesto | 0,52 s | 1,70 s |
| `handshake-combo` | Cumprimento ensaiado | gesto | 0,34 s | 3,10 s |
| `worship` | Reverência ao craque | gesto | 0,90 s | 4,60 s |
| `sh-train` | Trenzinho | pose | — | laço |
| `sh-row` | Remada | pose | — | laço |
| `sh-arch` | Túnel de festa junina | pose | — | laço |
| `sh-carry` | Artilheiro nos ombros | pose | — | laço |
| `sh-piggy` | Cavalinho nas costas | pose | — | laço |
| `sh-hold` | Pula no colo | pose | — | laço |
| `sh-heap` | Montinho | pose | — | laço |
| `sh-fence` | No alambrado | pose | — | laço |
| `sh-huddle-jump` | Roda pulando | pose | — | laço |
| `sh-laugh` | Rindo no chão | pose | — | laço |

### Lamento e bronca (28)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `grief-crouch` | Agacha com as mãos na cabeça | gesto | 0,45 s | 4,20 s |
| `air-kick` | Chuta o ar | gesto | 0,62 s | 2,50 s |
| `shirt-face` | Gola no rosto | gesto | 0,70 s | 3,80 s |
| `grass-punch` | Soca a grama | gesto | 1,20 s | 3,90 s |
| `why-me` | Pergunta ao céu | gesto | 0,60 s | 3,20 s |
| `turn-away` | Vira as costas | gesto | 0,55 s | 2,60 s |
| `pen-despair` | Pênalti perdido | gesto | 0,50 s | 6,00 s |
| `fist-palm` | Soco na própria mão | gesto | 0,36 s | 2,40 s |
| `drop-back` | Desaba no gramado | gesto | 1,25 s | 1,90 s |
| `gk-ground-punch` | Goleiro esmurra o chão | gesto | 0,40 s | 2,60 s |
| `sh-lie-grief` | Deitado, mãos no rosto | pose | — | laço |
| `sh-sit-grief` | Sentado, testa nos joelhos | pose | — | laço |
| `sh-hands-knees` | Mãos nos joelhos | pose | — | laço |
| `sh-post-lean` | Testa na trave | pose | — | laço |
| `sh-walk-sad` | Cabisbaixo | pose | — | laço |
| `gk-scold` | Goleiro cobra a zaga | gesto | 0,40 s | 4,60 s |
| `blame` | Cobra o companheiro | gesto | 0,35 s | 2,80 s |
| `my-bad` | Foi mal | gesto | 0,50 s | 2,60 s |
| `calm-down` | Pede calma | gesto | 0,45 s | 3,00 s |
| `rally` | Levanta o time | gesto | 0,30 s | 3,60 s |
| `plead` | Implora ao juiz | gesto | 0,35 s | 2,90 s |
| `ask-card` | Pede cartão | gesto | 0,35 s | 2,20 s |
| `claim-offside` | Pede impedimento | gesto | 0,30 s | 2,20 s |
| `dive-mime` | "Ele se jogou" | gesto | 0,70 s | 2,90 s |
| `ball-mime` | "Foi na bola" | gesto | 0,50 s | 2,80 s |
| `sh-argue` | Discute com o juiz | pose | — | laço |
| `sh-hold-back` | Segura o esquentado | pose | — | laço |
| `sh-console` | Consola o companheiro | pose | — | laço |

### Arbitragem (21)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `ref-foul` | Marca a falta | gesto | 0,24 s | 2,40 s |
| `ref-penalty` | Marca o pênalti | gesto | 0,24 s | 2,80 s |
| `ref-centre` | Aponta o centro | gesto | 0,24 s | 2,50 s |
| `ref-indirect` | Tiro indireto | gesto | 0,30 s | 3,00 s |
| `ref-nothing` | Manda seguir | gesto | 0,35 s | 2,00 s |
| `ref-get-up` | Manda levantar | gesto | 0,45 s | 2,00 s |
| `ref-yellow` | Cartão amarelo | gesto | 0,95 s | 2,90 s |
| `ref-red` | Cartão vermelho e a saída | gesto | 1,05 s | 4,20 s |
| `ref-note` | Anota | gesto | 0,60 s | 3,00 s |
| `ref-wall` | Afasta a barreira | gesto | 0,50 s | 2,80 s |
| `ref-time` | Acréscimos | gesto | 0,45 s | 2,60 s |
| `ref-end` | Apito final | gesto | 0,24 s | 4,20 s |
| `ref-warn` | Adverte o capitão | gesto | 0,40 s | 3,40 s |
| `ref-coin` | Cara ou coroa | gesto | 0,62 s | 3,80 s |
| `as-offside` | Bandeira: impedimento | gesto | 0,30 s | 3,60 s |
| `as-throw` | Bandeira: lateral | gesto | 0,32 s | 2,50 s |
| `as-corner` | Bandeira: escanteio | gesto | 0,32 s | 2,40 s |
| `as-goal-kick` | Bandeira: tiro de meta | gesto | 0,32 s | 2,40 s |
| `as-foul` | Bandeira: falta | gesto | 0,28 s | 2,40 s |
| `as-sub` | Bandeira: substituição | gesto | 0,45 s | 3,00 s |
| `board-turn` | Placa de substituição | gesto | 0,60 s | 4,40 s |

### Treinador e banco (16)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `sh-coach-pace` | Anda na área técnica | pose | — | laço |
| `sh-coach-cross` | Braços cruzados | pose | — | laço |
| `sh-coach-squat` | Agachado na linha | pose | — | laço |
| `coach-shout` | Grita com as mãos em concha | gesto | 0,45 s | 3,20 s |
| `coach-disbelief` | Não acredita | gesto | 0,40 s | 4,00 s |
| `coach-kick-bottle` | Chuta a garrafa | gesto | 0,56 s | 3,00 s |
| `coach-knees` | Cai de joelhos | gesto | 0,85 s | 4,40 s |
| `coach-push-up` | "Sobe!" | gesto | 0,40 s | 2,60 s |
| `coach-squeeze` | "Fecha!" | gesto | 0,45 s | 2,70 s |
| `coach-eyes` | "Olho nele!" | gesto | 0,40 s | 2,80 s |
| `coach-fist` | Comemora para dentro | gesto | 0,30 s | 3,00 s |
| `coach-leap` | Salta com o gol | gesto | 0,40 s | 2,20 s |
| `sh-bench` | No banco | pose | — | laço |
| `bench-rise` | Quase! O banco levanta | gesto | 0,42 s | 3,00 s |
| `sh-warm-arms` | Aquece: braços | pose | — | laço |
| `sh-warm-gate` | Aquece: quadril | pose | — | laço |

### Rituais (15)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `touch-grass` | Toca a grama e se benze | gesto | 0,60 s | 3,60 s |
| `pray-knee` | Oração de joelho | gesto | 0,80 s | 4,60 s |
| `sh-huddle` | Roda fechada | pose | — | laço |
| `sh-pray` | Mãos dadas | pose | — | laço |
| `hands-in` | Mãos no centro e grito | gesto | 2,10 s | 3,10 s |
| `handshake` | Aperto de mão | gesto | 0,45 s | 2,50 s |
| `sh-photo-stand` | Foto oficial | pose | — | laço |
| `sh-with-kid` | Entra com a criança | pose | — | laço |
| `applaud-high` | Aplaude a torcida | gesto | 0,35 s | 4,40 s |
| `wave-fans` | Acena | gesto | 0,40 s | 2,80 s |
| `wipe-tears` | Enxuga os olhos | gesto | 0,50 s | 3,20 s |
| `cup-lift` | Ergue a taça | gesto | 1,55 s | 5,40 s |
| `sh-cup-run` | Volta olímpica | pose | — | laço |
| `bucket-dump` | Banho no treinador | gesto | 1,00 s | 2,70 s |
| `sh-sit-grass` | Sentado na grama | pose | — | laço |

### Beira de campo (9)

| Nome | O que é | Tipo | Contato | Duração |
|---|---|---|---|---|
| `boy-throw` | Gandula devolve | gesto | 0,62 s | 1,50 s |
| `boy-stall` | Gandula faz cera | gesto | 4,35 s | 5,20 s |
| `sh-boy-sit` | Gandula sentado na bola | pose | — | laço |
| `medic-spray` | Massagista: spray | gesto | 0,80 s | 4,20 s |
| `medic-sub` | Massagista pede a troca | gesto | 0,40 s | 2,60 s |
| `kit-pick` | Roupeiro recolhe | gesto | 0,80 s | 2,80 s |
| `kit-toss` | Roupeiro joga a garrafa | gesto | 0,55 s | 1,50 s |
| `dog-lure` | Chama o cachorro | gesto | 0,70 s | 4,00 s |
| `dog-lunge` | Bote no caramelo | gesto | 0,44 s | 2,70 s |
