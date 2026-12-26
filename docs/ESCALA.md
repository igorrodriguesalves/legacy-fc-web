# Escala da partida: a régua

Fonte única: **`js/scene/scale.js`** (módulo puro, sem Three.js e sem DOM; roda no navegador e no node). Dona: frente ESCALA.

## Estado (atualizado pela ESCALA; leia isto primeiro)

Última atualização: 26/12, 02h10.

| Peça | Situação |
| --- | --- |
| `js/scene/scale.js` (a régua, a chave, as pontes `fx fz fzg fy fl fxi fzi`) | **entregue**, vale nas duas proporções |
| `director/const.js` lendo a régua (`GX, BZ, GW, GH, BOX_X, BOX_Z, SPOT, R, G, ROLL, V, VMAX` + `REAL, SIX_X, SIX_Z, CIRCLE, OUT_X, OUT_Z, EDGE_X, EDGE_Z, NET_T, NET_D, X, Z, ZG, Y, ZA, FL, XI, ZI, EX, EZ, TM, VA, VS, airT`) | **entregue** |
| Física da bola (`ballsim.js`), diretor, cérebro tático, gestos (`gestures.js`) e jogadas (`plays.js`) | **entregue, rodando nas duas proporções**. Real: 0 erro de desfecho, ninguém acima de 8,9 m/s, passe rasteiro de 12 a 18,4, chute típico de 24 (máx 30), 16 passes por minuto no jogo corrido. Antiga: saída idêntica, byte a byte, à da árvore de antes da mudança |
| Ritmo dos lances narrados na real (01h50) | **igual ou mais rápido que o de hoje**: lance de ataque com bola rolando 8,2 s → 7,6 s (mediana até o gol); falta de 12,6 → 12,1; pênalti de 12,3 → 11,9; cartão de 4,6 a 9,6 → 5,1 a 8,4. Tabela completa em `node tools/prova-escala.mjs` |
| Corte para o lance (`D.cutMark()`, `D.cam.cut`, `D.onCut`, `D.closeUp()`) | **entregue**; a `Match` já faz a câmera saltar; a TV pode assumir (ver abaixo) |
| `pitchField`, `farFrame`, `farNet`, `nearFrame`, `logFrame`, `makeTurf`, `cornerFlags` aceitando a régua | **entregue**: sem a régua desenham a miniatura, igual a antes (o shader do gramado de perto sai com o mesmo texto) |
| Cena (`index.js`): `makeStadium(..., { real })` na partida, entorno ampliado (`ENTORNO`), sol e sombra na mesma proporção, bola pela régua | **entregue** (00h43) |
| `match.js`: cachorro, quarto árbitro, setor da festa e salto de câmera no corte pela régua | **entregue** |
| Cenas de corte (`cutscenes*.js`) e planos (`shots.js`): bordas de campo, túnel, banco, saída de quem é expulso ou atendido pela régua | **entregue no que é borda e lugar fixo**, mais (01h50) a marca do pênalti e os reinícios da revisão do vídeo, o canto da chuva de objetos, a invasão e o gol anulado (`cutscenes-events.js`), o limite da corrida de comemoração (`cutscenes-goal.js`) e a reserva da entrevista (`cutscenes-press.js`). A marcação fina de cada rito de festa ainda é a antiga (funciona, mas não foi olhada cena a cena na real) |
| Bola: raio 0,14 (a real tem 0,11), sombra e pé na bola (`actors.ballRadius`, `moves-play-kit.js`) | **entregue**; tamanho final ainda a decidir olhando no enquadramento novo da TV |
| `tools/prova-escala.mjs`, `dev/escala.html` | **entregues** |
| Partida inteira pela interface com `?escala=real` | a fazer (depende de estádio, torcida e câmera das outras frentes) |

Com a chave **desligada** nada mudou em relação à versão no ar (conferido: autoteste do diretor, das cenas de corte e dos lances decisivos com saída idêntica à da candidata 2). Com a chave **ligada** a partida já abre no navegador (`dev/escala.html?escala=real&nivel=2`): gramado de 105 × 68 com as marcações oficiais, gol de 7,32 × 2,44, estádio em metros da ESTÁDIO-ESCALA, lances inteiros sem erro de console.

### Como provar (nas duas proporções)

```bash
node tools/prova-escala.mjs --base=<cópia da árvore de antes>   # régua, limites de gente e bola, desfecho de todos os lances, ritmo antes e depois, e antiga idêntica
ESCALA=real node tools/prova-jogo.mjs --n=2 --solto=60           # pé e testa na bola, pé que não patina, gesto cortado (sem ESCALA: a antiga)
ESCALA=real python3 tools/filmar.py lance --lance '{"type":"goal","kind":"counter","side":"home"}' --nivel 2 --previa 8 --sem-interface
python3 tools/shot.py --path 'dev/escala.html?escala=real&nivel=2&limpo' --w 416 --h 537 --scale 1 --actions '[{"save":["out/escala/x.jpg","E.tira({tipo:\"goal\",lance:\"counter\",n:8,dt:1.5})"]}]'
python3 tools/e2e.py partida --size 416x537 --gl --consulta '?escala=real'
```

`dev/escala.html` é a bancada: abre a cena de verdade em modo partida na proporção do endereço (`?escala=real|antiga&nivel=0..6&cam=tv|tatica&limpo`), com `E.tira(o)`, `E.corrido(o)` e `E.medidas()`.

### Para quem escreve jogada, cena ou câmera em cima do diretor

- Em `director/const.js`: `X(v)`, `Z(v)`, `ZG(v)`, `Y(v)`, `FL(v)` são as pontes da régua (posição x, posição z, z na boca do gol, altura de bola, comprimento tático); `XI`, `ZI` as inversas; `ZA(u, v)` o z de um ponto de ataque; `TM(s)` um tempo de percurso (cresce 2,43 vezes na real: campo 3,28 vezes maior, gente 1,35 vez mais rápida); `VA(v)` a velocidade de chegada de um passe rasteiro; `VS(v)` a de um chute; `airT(l)` o tempo de voo de um passe pelo alto. Sem a chave, todas devolvem o número de sempre.
- **Cena colada na borda** (canto, área, lateral): `EX(u)` e `EZ(v)` guardam, em metros de corpo, a distância até a linha de fundo e até a lateral que o número tinha na grade antiga (`EX(14.9)` é 1,1 m antes da linha de fundo nas duas proporções). Use `X`/`Z` para um ponto do campo (a marca, a entrada da área) e `EX`/`EZ` para gente arrumada perto de uma borda: uma cena de corpo ampliada 3,28 vezes vira corrida de 20 m.
- **Não use `X`, `Z`, `Y` como nome de variável** num arquivo que importa as pontes (aconteceu: `const X = this.tactics[...]` escondeu a ponte). Nos arquivos do diretor elas entram como `FX`, `FZ`, `FG`, `FY`.
- Limiar de velocidade que escolhe gesto ou passada (`sp > 5.7` é pique) **não muda** com a proporção: o corpo é o mesmo.
- Comentário `//` no meio de uma linha comprida apaga o resto da linha e a sintaxe continua válida: use `/* */`.

### Corte para o lance (proporção real)

Num campo de 105 m, levar a bola do meio até a área em velocidade humana dobra a duração de um lance narrado. Para o ritmo ficar igual ao de hoje (gol em 7 a 9 s), o lance narrado **começa perto**: se a bola está a mais de 24 m do ponto de armação, ou com o adversário, o diretor corta (`closeIn` em `plays.js`): os dois times aparecem armados em volta de quem leva a bola, a uns 10 m do ponto, o juiz onde o cérebro o poria para aquela bola (`brain.refSpot`), e o jogo segue dali. Na falta e no cartão, quem vai fazer a falta aparece 7 m à frente de quem leva a bola e fica no lugar até o juiz chegar. Bola parada também começa armada (`D.closeUp`): barreira, área do pênalti, escanteio, volta para o meio-campo depois do gol. Com a bola já por perto não há corte.

O diretor avisa assim, e cada frente faz a sua parte:

- `D.cam.cut`: contador; **muda no instante do corte**. A câmera de TV (CÂMERA-TV) deve tratar a mudança como corte seco: saltar para o novo enquadramento sem perseguir a bola e esquecer a memória de posições do replay. Enquanto a TV não fizer isso, a `Match` faz por ela (`tv.kind = ''` e `rig.snap()` no quadro do corte); quando a TV assumir, basta declarar `tv.cuts = true` e a `Match` deixa de mexer.
- `D.closeUp(m, lista)`: para bola parada escrita em cima do diretor (barreira, área, escanteio): quem tem destino e está a mais de 1,5 × m dele aparece a m, e o corte é marcado. Só age na proporção real.
- No corte todos os atores são adiantados uns décimos de segundo (`D.warm`), para a cena já começar em movimento: quem mede velocidade ou pé no chão quadro a quadro tem de zerar a medida quando `D.cam.cut` muda (`selftest.js` e `tools/prova-jogo.mjs` já fazem).
- `D.onCut(n)`: chamado no mesmo instante (a `Match` usa para o que não é da câmera).
- A gravação do replay (`D.replay`) recomeça no corte.
- Quem confere "ninguém salta fora de um corte" (autotestes) trata `D.cam.cut` como corte.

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

Ganchos para a câmera (02h10):

- `ball.setBoost(k)` (`js/scene/ball.js`; na partida, `match.ballMesh.setBoost(k)`): realce só visual, k de 1 a 3. A malha e as duas sombras crescem k vezes com a bola apoiada no mesmo chão; `ball.radius`, a física e o ponto de contato com o pé não mudam. Volta a 1 em `Match.stop()` e quando a bola é escondida. Quem decide o k é a CÂMERA-TV, pelo tamanho da bola na tela.
- `match.tv.venue = { level, cam: { x, y, z } }`: gravado em `Match.start()` a partir de `stadium.spots.tv` (a plataforma de transmissão do estádio em metros). No estádio antigo, que não tem `spots.tv`, fica `null`.
- `brain.refSpot(dg)`: onde o juiz fica no jogo corrido para a bola de agora (`dg`: rumo do ataque). O corte para o lance põe o juiz ali.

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

## O estádio da partida (ESTÁDIO-ESCALA)

`makeStadium(mats, lv, look, { style, sponsors, press, reduced, real: true })` devolve o estádio em metros, com `real: true` e o contrato de sempre (`group, near, spots, nets, height, lens, setScreen, setSponsors, setPress, setLight, flash, setFar, setNear, warm, dispose`). Se a montagem falhar, avisa no console e devolve o da maquete, sem `real`.

| Arquivo | O que tem |
| --- | --- |
| `stadium-real.js` | montagem, lugares da imprensa e os pontos (`spots`) |
| `stadium-real-mat.js` | arquibancada numa malha só: dois triângulos por bloco; degrau, cadeira e escada saem da conta no shader |
| `stadium-real-kit.js` | traçados, `terrace()` (lance com setores, corredores e bocas de acesso), cobertura, placas, torres, bancos, túnel, casas |
| `stadium-real-low.js`, `-high.js`, `-tent.js` | os desenhos: portes 0 a 2, 3 a 5 e 6 |
| `stadium-real-near.js` | o que só existe com a câmera dentro do campo |

Pontos em `stadium.spots` (locais do estádio, em metros):

- `sectors`: no formato acordado acima, mais `side` ('N', 'NE', 'E'...), `tier` (0 é o anel de baixo) e `front` (começa na primeira fileira do lance).
- `sectorsLow`: anéis de cima do lado S, que só aparecem com a câmera dentro do campo (mesmo formato, `low: true`). Quem os desenhar põe `spots.lowTaken = true` antes de a lente montar; senão o estádio põe um povo de reserva.
- `spots` (a lista): amostra de até 1.600 vagas das três primeiras fileiras. `capacity`: soma dos setores visíveis; não é a lotação do jogo.
- `tv` `{ side, x, y, z, ry }`: plataforma da transmissão no lado S. `stands.{N, S, E, W}`: `front`, `y0`, `back`, `top`, `seen` (só o que fica visível na partida) e `tiers[]` (com `hidden`). Distâncias a partir do centro do gramado; `null` onde não há lance (N e S sempre existem).
- `tunnel` (no meio da lateral N nos portes grandes; na ferradura e na pista, perto da quina; portão nos pequenos), `guards`, `ballboys`, `hint`, `ceremony`, `press`, `booth`.

A lente (`stadium-near.js`) considera a câmera dentro do campo abaixo de 17 m de altura e até 21 m além da linha de fundo e 10,5 m além da lateral. Fora disso, o lado S de cima, a cobertura e a fachada dele ficam escondidos.

Desvio da régua: os desenhos ovais (4.0, 4.2 e 5.1) têm a primeira fileira a 10,5 m da lateral e 12,5 m do fundo, mais que `RECUO`, para a curva não invadir `CAMPO.out` nas quinas; o 3.2 tem pista em volta (13,5 m).

Bancada: `dev/estadio-escala.html?lv=5&st=0&v=tv` (outras vistas: `cima`, `gol`, `campo`, `escanteio`, `aereo`).

## Provas

`node tools/prova-escala.mjs` (etapa 3) confere a régua e os limites de velocidade nas duas proporções. As provas que já existiam (`tools/prova-jogo.mjs`, `tools/camera-check.mjs`, autotestes do diretor, `dev/lances.html`) rodam nas duas: `ESCALA=real` na frente do comando, `?escala=real` no endereço. Bancada: `dev/escala.html`.

## Torcida (TORCIDA-ESCALA)

Com a chave ligada, `index.js` carrega `js/scene/crowd-real.js` no lugar de `crowd.js`; sem ela, nada muda. A API é a mesma. Detalhes em `docs/FESTA.md`.

- Lê `stadium.spots.sectors` (e a marca `front`, quando existe, para saber quais blocos encostam no gramado), `spots.hint.spot` e a régua (`CAMPO`, `RECUO`, `BEIRA`). Sem `sectors`, usa o desenho antigo.
- `spots.lowFar(setores, origem)` é posto pela torcida e usado por `stadium-real-near.js` no lado S.
- `crowd.fill` recebe `sky: mats.sky`, para a noite acender os celulares.
- Conferência sem navegador: `node out/festa/t-real.mjs real` (rascunho local, fora do repositório).

## Acertos da câmera e do campo (26/12, frente ACERTOS)

- **Área livre estreita** (`slim` em `tv-frame.js`: cheio até 490 px de largura, nenhum a partir de 590): o boneco tem 34 px na altura da bola (`bodyPx`; 27 no celular em pé sem painel, menos numa faixa muito baixa), a câmera fica mais perto e `liftToStand` sobe o olhar até o alto do quadro mostrar a torcida. Área larga não muda.
- **Nível 2 na área estreita**: com a bola na área, a câmera corre ao longo da arquibancada (`tv.sl`) e a lente abre até 13% para o gol caber. Ver o gol vale mais que o tamanho do boneco.
- **Desvios conhecidos em `tools/camera-check.mjs`** (critérios não alterados, por decisão da coordenação): 1c, que espera o campo visível para um boneco de 26 px, e 2f com a bola na ponta de lá.
- **Abertura**: `Director.curtain()` mostra o estádio do alto com o gramado vazio até a primeira cena; `veil(false)` devolve os jogadores.
- **Câmera tática**: discos na cor da camisa (`director/tv-tags.js`), de tamanho fixo na tela.
- **Terrão (porte 0)**: `dirtPitch` e `chalk` em `stadium-field.js`, uma malha com cor por ponto. **Porte 1**: falhas esfareladas (`scuff`).
