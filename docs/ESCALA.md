# Escala da partida: a régua

Fonte única: **`js/scene/scale.js`** (módulo puro, sem Three.js e sem DOM; roda no navegador e no node). Dona: frente ESCALA.

## Estado (atualizado pela ESCALA; leia isto primeiro)

Última atualização: 26/12, 00h20.

| Peça | Situação |
| --- | --- |
| `js/scene/scale.js` (a régua, a chave, as pontes `fx fz fzg fy fl`) | **entregue**, vale nas duas proporções |
| `director/const.js` lendo a régua (`GX, BZ, GW, GH, BOX_X, BOX_Z, SPOT, R, G, ROLL, V, VMAX` + `SIX_X, SIX_Z, CIRCLE, OUT_X, OUT_Z, EDGE_X, EDGE_Z, X, Z, ZG, Y, FL, TM, VA, VS, airT`) | em obra; entra depois de 00h35 |
| Física da bola, diretor, cérebro tático, jogadas | em obra |
| Gramado, marcações, traves, rede, bandeirinhas, bola na proporção real | a fazer (assinaturas abaixo já são as definitivas) |
| Cena (`index.js`): estádio da partida em metros, entorno ampliado, sombra | a fazer |
| Cenas de corte (`cutscenes*.js`) com posição de campo pela régua | a fazer |
| Provas nas duas proporções, `tools/prova-escala.mjs`, `dev/escala.html` | a fazer |

Com a chave **desligada** nada mudou em relação à versão no ar. Com a chave **ligada**, hoje só a régua responde; a partida ainda não deve ser aberta com `?escala=real`.

### Assinaturas que a ESCALA entrega às outras frentes (definitivas)

A régua entra sempre como **último parâmetro, com padrão `MAQUETE`**: quem não passar nada continua desenhando a miniatura.

```js
pitchField(b, lv, { ...o, R })              // stadium-field.js: gramado e marcações de cima
makeTurf(mats, lv, { around, patches, R })   // stadium-turf.js: gramado de perto
cornerFlags(b, lv, c1, c2, mats, R)          // stadium-turf.js: bandeirinhas de perto
farFrame(b, s, R)   farNet(gb, R)            // stadium-goal.js: traves e rede de cima
nearFrame(T, s, lv, c1, R)   logFrame(T, s, R) // stadium-goal.js: traves de perto
```

`makeStadium(mats, lv, look, { ..., real })`: com `real: true` o estádio é o da partida em metros e o objeto devolvido traz `real: true`. A cena manda `real = scale.real && modo === 'match'`.

### Lugares da torcida (acordo entre ESTÁDIO-ESCALA e TORCIDA-ESCALA, registrado aqui)

```js
stadium.spots.sectors = [{ id, x, y, z, ry, w, rows, step, rise, seat, away, org, roof, stand }]
```

Cada setor é um paralelogramo plano entre dois corredores, em coordenadas locais do estádio (origem no centro do gramado, metros): `x, y, z` é o meio da **primeira** fileira no piso dela, `ry` o rumo para onde a torcida olha, `w` a largura ao longo da fileira, `rows` o número de fileiras, `step` o piso de cada fileira (padrão `GENTE.degrau.d`, 0,8), `rise` o espelho (padrão `GENTE.degrau.h`, 0,42), `seat` a largura por pessoa (padrão `GENTE.assento.w`, 0,5). Capacidade do setor: `rows × floor(w / seat)`. `away`: setor visitante; `org`: setor da organizada; `roof`: coberto; `stand`: de pé (sem cadeira). De 100 a 400 setores no estádio de 100 mil. Continuam valendo `spots.tunnel` e `spots.hint.spot`. A primeira fileira respeita `RECUO[porte]`.

## Por que existe

Na versão 2 o gramado tem 32 × 21 unidades e o gol 5 × 2,05, para um boneco de 1,85 de altura (medido: de 1,77 a 1,92 conforme o `scale` do visual). São uns 17 corpos de comprimento de campo; no futebol de verdade são 57. O pedido do Igor (25/12, 23h47) é proporção de verdade: campo de 105 × 68 m, gol de 7,32 × 2,44, e tempo e velocidade dos lances coerentes com isso.

## A escolha (em cinco linhas)

1. **O mundo da partida passa a ser em metros e o corpo do ator não muda.** O ator já mede 1,85 unidade: a unidade já é o metro (`M = 1`). O que cresce é o campo em volta dele (3,28 vezes), não o boneco que encolhe.
2. É o caminho de menor risco porque tudo que é do tamanho de gente (esqueleto, gestos, passada, pé na bola, altura de câmera atrás do batedor, degrau, placa) continua valendo sem conta nenhuma; só muda o que é **posição de campo** e **tempo de percurso**.
3. Encolher o corpo daria a mesma imagem, mas obrigaria a converter toda distância de corpo do diretor, das cenas e da câmera, e a pôr escala em grupo de cena (sombra, lente, LOD e som passam a mentir).
4. As duas proporções convivem por uma chave lida na carga (`scale.real`): desligada, todo número é o de hoje, bit a bit (`fx(v) = v × 1`).
5. A maquete do clube fica como está. Só na partida o estádio é desenhado em metros; o lote e a cidade em volta são afastados e ampliados pelo mesmo fator (`ENTORNO`), para o lote continuar abraçando o estádio.

## A chave

`scale.real` (booleano, congelado). Lida uma vez, na carga do módulo, nesta ordem:

| Onde | Como |
| --- | --- |
| teste que injeta | `globalThis.__ESCALA = 'real'` (ou `'antiga'`) antes de importar |
| endereço | `?escala=real` (ou `?escala=antiga`) |
| preferência (Ajustes → Tela) | `setEscala(true \| false \| null)` grava; `escalaPref()` lê (`'real'`, `'antiga'` ou `null`). Vale na carga seguinte: `setEscala` devolve `true` quando é preciso recarregar |
| node | `ESCALA=real node tools/prova-jogo.mjs` |
| nada disso | `PADRAO` no alto de `scale.js` (hoje `false`). **Virar a chave do jogo publicado é trocar essa constante** |

`scale.origem` diz de onde veio a decisão. A chave não muda no meio da sessão: constantes de módulo podem ser calculadas a partir dela.

## O que a régua exporta

```js
import { scale, M, m, CAMPO, MAQUETE, REAL, ANTIGA, regua, fx, fz, fzg, fy, fl, sel, PITCH, ENTORNO, GENTE, RECUO, BEIRA, LIMITES, escalaPref, setEscala } from './scale.js';
```

- `M = 1`, `m(x)`: metros → unidades. Marca no código "isto é medida de gente, em metros": `m(0.42)` de degrau, `m(1)` de placa.
- `CAMPO`: o campo **da partida** nesta sessão (`REAL` com a chave, `ANTIGA` sem). `MAQUETE`: o da visão do clube, sempre `ANTIGA`. `regua(partida)` devolve um ou outro. Os dois têm a mesma forma:

| Campo | Significado | Antiga | Real |
| --- | --- | --- | --- |
| `a`, `b` | **meia**-medida do gramado (x de gol a gol, z de lateral a lateral) | 16 · 10,5 | 52,5 · 34 |
| `box.x`, `box.z`, `box.d` | grande área: x da linha da frente, meia-largura, fundo | 11,1 · 6 · 4,9 | 36 · 20,16 · 16,5 |
| `six.x`, `six.z`, `six.d` | pequena área | 14,2 · 3,3 · 1,8 | 47 · 9,16 · 5,5 |
| `spot.x`, `spot.d`, `spot.r` | marca do pênalti: x, distância do fundo, raio da pinta | 12,6 · 3,4 · 0,2 | 41,5 · 11 · 0,11 |
| `circle` | raio do círculo central | 2,9 | 9,15 |
| `arc.r`, `arc.a` | meia-lua: raio (centro na marca) e meio-ângulo fora da área | 2,7 · 0,98 | 9,15 · 0,926 |
| `corner` | quarto de círculo | 0,62 | 1 |
| `line` | largura da cal | 0,2 | 0,12 |
| `apron.x`, `apron.z` | grama além das linhas (fundo, lado) | 0,8 · 0,7 | 4 · 3 |
| `goal.a`, `.h`, `.y`, `.t`, `.d`, `.r` | gol: meia-largura, altura, base, fundo em cima, fundo embaixo, raio da trave | 2,5 · 2,05 · 0,05 · 0,675 · 1,5 · 0,1 | 3,66 · 2,44 · 0 · 0,9 · 2 · 0,06 |
| `ball` | raio da bola | 0,2 | 0,14 (a real tem 0,11) |
| `flag.h` | mastro da bandeirinha | 1,5 | 1,5 |
| `out.x`, `out.z` | onde a bola para fora do campo. **Nada sólido mais perto que isto** | 18,4 · 12,1 | 58 · 38 |
| `edge.x`, `edge.z` | até onde gente do jogo pisa fora das linhas: chão livre | 18,2 · 12,1 | 56 · 37 |
| `v`, `vmax` | passo do corpo, unidades/s (`limp, walk, jog, run, fast, sprint`) e teto | sprint 6,3 · 6,9 | sprint 8,5 · 8,9 |
| `g`, `roll` | gravidade e atrito da bola na grama | 11 · 2,4 | 9,8 · 2,6 |
| `kick` | velocidade da bola ao sair do pé: `pass`, `long`, `shot` ([mín, máx]) e `max` | (referência) | 12–20 · 16–26 · 20–30 · 32 |
| `kx`, `kz` | quanto este campo é maior que a grade antiga | 1 · 1 | 3,281 · 3,238 |

- **Pontes da grade antiga** (número escrito para o gramado de 32 × 21 → medida equivalente no campo da partida; sem a chave devolvem o próprio número):
  - `fx(v)`: x de campo. **Preserva os marcos**: `fx(2.9)` é o círculo, `fx(11.1)` a linha da grande área, `fx(12.6)` a marca do pênalti, `fx(14.2)` a pequena área, `fx(16)` a linha de fundo, `fx(18.4)` a placa.
  - `fz(v)`: z de campo fora da boca do gol, proporcional à largura (`fz(10.5)` é a lateral).
  - `fzg(v)`: z **na boca do gol e dentro da área** (alvo de chute, goleiro, gente na pequena área): preserva trave (2,5 → 3,66), pequena área (3,3 → 9,16) e grande área (6 → 20,16). O gol antigo era proporcionalmente bem mais largo: `fz(1.7)` cairia fora da trave, `fzg(1.7)` cai dentro.
  - `fy(y)`: altura de bola em relação ao travessão (`fy(2.05)` = 2,44; acima dele, a mesma folga em metros). Altura de corpo não passa por aqui.
  - `fl(v)`: comprimento tático (distância entre companheiros, tamanho de passe ou de arrancada), × 3,281. Distância de corpo não passa por aqui.
- `sel(naReal, naAntiga)`: para o que não tem conta que sirva às duas.
- `ENTORNO`: 3,281 com a chave, 1 sem. Fator pelo qual lote, prédios e cidade são ampliados em volta do centro do estádio durante a partida.
- `GENTE` (metros, vale nas duas): `corpo` 1,85, `olho` 1,7, `raio` 0,45, `degrau { h: 0.42, d: 0.8 }`, `assento { w: 0.5, h: 0.45, d: 0.45, costas: 0.4 }`, `guarda` 1,1, `alambrado { h: 2.2, malha, poste: 2.5 }`, `placa { h: 1, w: 6, t: 0.12 }`, `banco { w: 9, d: 1.7, h: 2.2, lugares: 12 }`, `tunel { w: 4.5, h: 2.6 }`, `mastro` 6, `refletor[porte]` (altura da torre).
- `RECUO[porte]` (0 a 6, proporção real): `side` e `end` (da linha ao pé da primeira fileira ou ao alambrado), `placa: [lado, fundo]` (da linha à face das placas; `null` onde não há), `alto` (altura do piso da primeira fileira).
- `BEIRA` (proporção da sessão): `bandeira`, `tecnico { x, z }`, `banco { x, z }`, `quarto`, `troca`, `aquece`, `foto`, `gandula`. z é distância do centro; o lado dos bancos é o de **z negativo**.
- `LIMITES` (real, m/s): `trote [3, 5]`, `corrida [5, 7.5]`, `arranque 8.5`, `teto 8.9`, `passe`, `lancamento`, `chute`, `bola`, `gravidade`.

`js/scene/director/const.js` continua exportando `GX, BZ, GW, GH, BOX_X, BOX_Z, SPOT, R, G, ROLL, V, VMAX` com os mesmos nomes; a partir da etapa 2 da ESCALA eles saem de `CAMPO` e acompanham a chave. `FIELD` (`layout.js`) e `GOAL` (`stadium-goal.js`) continuam sendo os da **maquete**.

## A regra para todas as frentes

1. **Posição de campo sai da régua, nunca de número fixo.** Linha, área, marca, gol: `CAMPO.*` (ou `GX`, `BZ`, `GW`... de `const.js`). Ponto genérico herdado da grade antiga: `fx()`, `fz()`.
2. **Distância de corpo é separada da de campo.** Espaço entre dois bonecos, pé até a bola, altura e recuo da câmera atrás do batedor, largura de um degrau: metros, com `m()`, e não crescem com o campo. `GX - 1.4` está certo (campo + corpo); `14.6` está errado.
3. **Tempo é distância dividida por velocidade humana.** Ninguém passa de `CAMPO.vmax`; bola dentro de `CAMPO.kick`. Não se conserta ritmo acelerando gente: encurta-se o caminho (a jogada começa mais perto do lance).
4. **O estádio da partida e o da maquete são desenhos diferentes** quando a chave está ligada: quem constrói recebe a régua (`regua(true)` ou `regua(false)`) por parâmetro e não lê constante de módulo.
5. **Sem a chave, nada muda.** Toda alteração tem de dar exatamente o número de hoje com `scale.real === false`.

## O que cada frente faz

- **ESTÁDIO-ESCALA**: `makeStadium(mats, lv, look, o)` passa a aceitar `o.real` (a cena vai mandar `scale.real && modo === 'match'`). Com ele, o estádio é desenhado em metros em volta de `REAL`: degraus e assentos de `GENTE`, primeira fileira em `RECUO[lv]`, placas em `RECUO[lv].placa`, bancos em `BEIRA.banco`, nada sólido dentro de `CAMPO.out` e chão livre até `CAMPO.edge`. `stadium.spots`, `stadium.nets`, `stadium.height` e o resto do contrato de sempre, nas mesmas coordenadas locais (origem no centro do gramado). Pegada de referência: a da miniatura × `ENTORNO` (o lote do estádio vira 187 × 151 m). Gramado, marcações, traves, rede e bandeirinhas são da ESCALA: chame `pitchField`, `farFrame`, `farNet`, `nearFrame` e o gramado de perto como hoje, repassando a régua (assinaturas na etapa 2).
- **FESTA**: gente do mesmo tamanho em arquibancada dez vezes maior em área. Os setores vêm de `stadium.spots` como hoje; espaçamento de `GENTE.degrau` e `GENTE.assento`. `focus()` continua devolvendo coordenadas de mundo.
- **CÂMERA-TV**: a câmera vive no mesmo espaço (metros; o centro do gramado continua em `STADIUM`). Alturas, distâncias e aberturas dos níveis 1 e 2 são refeitas para um campo de 105 m (referências do Igor: no jogo corrido cabem uns 45 a 55 m de campo na largura da tela); posição de campo sai de `GX`, `BZ`, `CAMPO`; proteção de lente e câmera atrás do batedor são distância de corpo e ficam. Plano distante: `far` tem de cobrir `d + 260 × ENTORNO`.
- **LANCE-DECISIVO**: marca, área, barreira (a `CAMPO.circle` da bola) e gol saem da régua; velocidade do chute dentro de `CAMPO.kick.shot`, gravidade `CAMPO.g`. A rede de perto (`keyplays-fx.js`) lê o gol de `CAMPO.goal`.
- **CLIMA**: neblina, domo e chuva acompanham `ENTORNO` no modo partida; torres de refletor com `GENTE.refletor[porte]`.
- **DIA DE JOGO, MASCOTE-BEIRA**: tudo que fica na beira sai de `BEIRA` e `CAMPO.edge`; nada de `-11.6`.
- **POLIMENTO-UI**: em Ajustes → Tela, "Proporção do campo" (Real / Clássica) com `escalaPref()` e `setEscala()`; se `setEscala` devolver `true`, recarregar a página.
- **INTEGRAÇÃO, E2E-2**: toda prova roda duas vezes: sem nada e com `?escala=real` (navegador) ou `ESCALA=real` (node).

## Provas

`node tools/prova-escala.mjs` (etapa 3) confere a régua e os limites de velocidade nas duas proporções. As provas que já existiam (`tools/prova-jogo.mjs`, `tools/camera-check.mjs`, autotestes do diretor, `dev/lances.html`) rodam nas duas: `ESCALA=real` na frente do comando, `?escala=real` no endereço. Bancada: `dev/escala.html`.
