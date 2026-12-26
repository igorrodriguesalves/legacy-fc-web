# Rostos e gente do clube

Criado em 25/12/2026 pela frente RETRATOS. Cada pessoa do jogo tem um rosto, e é **a mesma pessoa** na lista, na ficha, na conversa, na imprensa e no gramado. O clube tem dez funcionários com nome, apelido, idade, jeito e rosto. Tudo fictício; os traços são sorteados pelo identificador da pessoa.

## 1. Arquivos

| Arquivo | O que tem |
| --- | --- |
| `js/scene/appearance.js` (frente dos bonecos) | `appearanceOf(id, { skin, hair, role })`: pele, corte, cor, barba. A função pura `faceTraits(id)` também define olhos, nariz, boca, queixo e outros traços da mesma pessoa no retrato e em campo |
| `js/ui/face-look.js` | `lookFromId`, `lookOfPlayer`, `lookOfRival`, `lookOfPerson`: chama `appearanceOf` e repete o que a cena decide ao vestir (só a camisa de linha descolore; goleiro com boné; faixa em cinco cortes). Usa os mesmos traços de `faceTraits(id)` que os closes da partida em Ultra. A sequência de sorteios do retrato foi mantida |
| `js/ui/face-art.js` | `drawFace(look, opções)`: o SVG em texto. Sem DOM, sem id, sem gradiente. `MOODS`, `tileOf`, `keeperShirt`, `collarOf`. Pura |
| `js/ui/portrait.js` | As peças para as telas: `face`, `rivalFace`, `staffFace`, `freeFace`, `signedBy`, `badgeOf`, `moodName`, `bindFaces`. Cache. Ao carregar, apresenta-se a `face.js` por `usePortraits` |
| `js/ui/face.js` (frente dos menus) | `faceOf`, `headOf`, `bigHead`: o lugar do rosto que conversa, preleção, rodízio, troca, lista e ficha já chamam. Só ganhou `bare` (cabeça sem fundo) |
| `css/rostos.css` | Moldura de vidro, anel, selo, assinatura, fila de rostos, piscar e respirar |
| `js/sim/staff.js`, `js/sim/staff-data.js` | Gente do clube: `initStaff`, `staffInfo`, `staffMember`, `staffFor`, `staffForAlert` |
| `js/ui/screens/staff.js` | Cartão "Gente do clube" da aba Clube e a folha com cada pessoa |
| `dev/rostos.html` | Bancada: `?ver=folha`, `humores`, `elenco`, `gente`, `tamanhos`, `lista`, `cortes`, `rivais`, `tudo` |
| `tests/rostos.test.mjs`, `tests/staff.test.mjs` | Aparência igual à do 3D, desenho bem formado, gente do clube determinística e sem efeito em conta |

## 2. Como chamar

```js
import { face, rivalFace, staffFace, freeFace, signedBy } from '../portrait.js';

face(jogador, { size: 40 })                           // do seu clube; a expressão sai de lesão, cansaço e moral
face(jogador, { size: 62, mood: 'elated', ring: '#e0a21c' })   // craque do jogo
face(jogador, { size: 34, badge: 'auto' })            // selo de machucado ou suspenso no canto
rivalFace(time, { name, pos }, { size: 40 })          // adversário: cores dele e a cara que tem no campo
freeFace(jogador, { size: 74 })                       // sem clube (mercado): camisa neutra
staffFace(sim.staffFor(state, 'injury'), { size: 44 })   // funcionário
signedBy(sim.staffFor(state, 'opponent'), { prefix: 'Relatório de ' })   // rosto pequeno, nome e cargo, para o pé de um cartão
```

| Opção | Valores |
| --- | --- |
| `size` | 24 a 160 px (padrão 40). Até 44 sai só a cabeça (`close`); acima, o busto com a camisa |
| `mood` | `neutral`, `happy`, `elated`, `serious`, `upset`, `angry`, `sad`, `tired`, `pain`, `wary`; ou um número de moral; ou nome de ícone de `moodOf`. Sem nada: lesão dá `pain`, energia abaixo de 30 dá `tired`, o resto vem da moral |
| `kit` | nada (o clube do jogador), `{ primary, secondary }`, um time, ou `'free'` |
| `team` | time rival: cores dele e a chave `foeKey(idDoClube, nome)` |
| `ring` | `true` (cor do humor) ou uma cor |
| `badge` | `'auto'`, `injured`, `suspended`, `booked` (pendurado), `hot` (em alta), `captain`, `star`, `down`, `new`, `youth`, ou nada |
| `crop` | `bust`, `close`, `head` (sem fundo nem ombros, para pôr sobre outro corpo) |
| `live` | pisca e respira. Padrão: a partir de 72 px. Com "reduzir movimento" fica parado |
| `label` | texto para leitor de tela. Sem ele o retrato é enfeite (`aria-hidden`) |

- **`?rostos=0`** no endereço desliga os retratos: `face()` devolve `null` e as telas voltam à camisa e ao rosto de humor. Escreva sempre `face(p, …) || reserva` onde a tela já tinha algo no lugar. Serve para comparar antes e depois.
- As cores do clube e o capitão vêm do estado que o shell entrega (`bindFaces(() => ctx.state)`, uma linha em `shell.js`). Em bancada, sem isso, valem `--club` e `--club-2`.
- Custo: 0,4 ms por rosto na primeira vez (medido no Node, máquina cheia), 6 KB de SVG, nenhum id. O texto do desenho fica em cache por pessoa, humor, tamanho e camisa.
- Pessoa que não é jogador nem funcionário (dono do bar, repórter, treinador rival): `face({ id, look: { key: 'chave-estável', outfit: 'casual', skin?, hair?, style?, beard? }, age })`.

- **Um rosto nunca derruba a tela.** `face()` devolve `null` se algo falhar (a tela fica com a reserva); o desenho completa ou conserta qualquer campo da aparência (cor inválida, número ausente, corte ou barba que o 3D inventar depois) e nunca escreve `NaN` num atributo. `tests/rostos.test.mjs` cobre aparência vazia, campo quebrado, tamanho 0 e humor desconhecido.

### O que o retrato mostra

Pele, corte (os 18 do 3D), cor do cabelo, descolorido, barba (as 6 do 3D), faixa, brinco, formato do rosto e cor do olho vêm de `appearanceOf`. Só do retrato: olhos, sobrancelhas, nariz, boca, queixo, orelhas, pinta, dente separado. A idade aparece: têmporas grisalhas a partir dos 33, vincos a partir dos 31, olho maior e queixo mais curto até os 19. Goleiro veste a camisa de goleiro; o capitão leva a braçadeira no busto; gola redonda, em V ou polo pela mesma conta da cena.

## 3. Onde já entrou

| Tela | O quê |
| --- | --- |
| Elenco (lista, ficha), conversa, preleção, rodízio, troca | pelas peças de `face.js`, sem tocar nas telas |
| Elenco, folha da vaga e laços da ficha (`squad.js`) | `headOf(…) \|\| shirt(…)` em "Na vaga agora" e em amigos e atritos |
| Vestiário (`gestao.js`) | capitão com rosto; **cada recado com o rosto de quem fala** (`staffForAlert`) e a gravidade no canto |
| Olheiro (`gestao.js`) | craque do adversário com o rosto dele; assinatura do olheiro |
| Mercado (`market.js`) | rosto na lista e na folha do jogador |
| Imprensa e relatório do jogo (`press.js`) | craque sorrindo e pior em campo abatido, rosto nas notas, rosto nos boatos; na foto da matéria o traço é o da imprensa, com a pele, o cabelo e a barba do jogador |
| Clube (`club.js`) | cartão "Gente do clube" (`#open-staff`) e a folha com as dez pessoas; em "Hoje no clube", o rosto de quem cuida de cada lugar (médica, preparador, base) |

### O que falta encaixar (uma linha cada)

- **Auxiliar do tutorial** (`js/ui/screens/guide.js`, `coachFace`): hoje é um desenho próprio, parecido. Para ser o mesmo rosto: no começo de `coachFace`, `const eu = staffFace(ctx.sim.staffFor?.(ctx.state, 'advice'), { size, mood: { good: 'happy', warn: 'serious', bad: 'upset' }[kind] }); if (eu) return h('span', { class: 'gd-coach' }, eu);`.
- **Lances da partida** (`js/ui/screens/match.js`, linha do `ev__i`): em gol, vermelho e lesão do seu time, `face(sim.playerById(state, ev.playerId), { size: 24, mood: goal ? 'elated' : ev.type === 'red' ? 'upset' : 'pain' })` ao lado do ícone.

- **Coletiva e boatos** (`press.js`): `signedBy(sim.staffFor(state, 'press'), { prefix: 'Preparado por ' })` no pé do cartão da coletiva.
- **Meta da temporada** (`gestao.js`, `objectiveCard`): `signedBy(sim.staffFor(state, 'board'))`.
- **Memória do clube** (frente LEGADO): o roupeiro dela é o `staffFor(state, 'locker')` daqui (mesmo nome). Dono do bar e dona da pensão: `face({ id: 'legado:bar', look: { key: 'legado:bar:' + nome, outfit: 'casual' }, age: 66 })`.

## 4. Gente do clube (simulação)

Só voz e presença: nenhuma conta do jogo lê `state.staff` (há teste: trocar todo mundo não muda uma temporada).

```js
state.staff = { v: 1, people: { [cargo]: { name, nick, age0, since, female, way } } }

staffInfo(state) → { people: [ pessoa ], text }
staffMember(state, 'doctor' | 'gente:doctor') → pessoa | null
staffFor(state, assunto) → pessoa | null        // assunto desconhecido é do auxiliar; save sem a lista devolve null
staffForAlert(state, aviso | texto) → pessoa     // lê `kind` do aviso, ou as palavras do texto

pessoa = { id: 'gente:doctor', role, roleLabel, icon, color, name, nick, age, female, by: 'Dra. Zenilda, médica', bio, way, topics,
           look: { key, skin, hair, style, beard, old, female, cap, glasses, outfit, prop, tie } }
```

| Cargo (`role`) | Quem é | Assuntos que assina |
| --- | --- | --- |
| `assistant` | **Seu Nivaldo** (Nivaldo Bigode, 61), o do tutorial: boné do clube, bigode branco, apito | `squad`, `lineup`, `tactics`, `subs`, `advice`, `cards`, `promise`, `captain` |
| `fitness` | preparador ou preparadora física | `energy`, `fatigue`, `training`, `sharpness`, `rotation` |
| `doctor` | médico ou médica (jaleco, estetoscópio) | `injury`, `medical`, `return` |
| `masseur` | massagista, com apelido de ofício (Mão Santa, Arnica) | `recovery`, `cramp`, `rest` |
| `kitman` | roupeiro, o mesmo das lembranças do pai (`state.legacy.people.roupeiro`) | `locker`, `mood`, `morale`, `bonds`, `clique`, `rift`, `talk` |
| `scout` | olheiro ou olheira (Faro Fino, Olho Vivo) | `opponent`, `scout`, `market`, `signing`, `offer`, `rumor-in` |
| `youth` | treinador ou treinadora da base | `academy`, `youth`, `intake`, `prospect` |
| `chair` | presidente do conselho (paletó) | `board`, `objective`, `confidence`, `finance`, `debt`, `contract`, `sponsor` |
| `press` | assessor ou assessora de imprensa (crachá) | `press`, `conference`, `rumor`, `tv`, `media`, `exclusive` |
| `gate` | o porteiro velho que abriu o portão para o pai | `father`, `story`, `history`, `fans`, `stadium`, `gate` |

- Gerados na fundação por sorteio próprio (`semente:clube:gente:cargo`), sem tocar em `state.rng`. Save antigo ganha as mesmas pessoas pelo `migrate`; jogo novo passa pelo `migrate` sem mudar. Cargo novo entra sem trocar o nome de ninguém.
- A idade anda com `season.number`; não há gancho na virada.
- Nomes: `COACH_FIRST`, `BR.last` e listas próprias de prenomes de mulher e de apelidos de ofício, com lista de bloqueio no teste.

### Para a cena do cotidiano (`js/scene/life*.js`)

Cada funcionário tem a aparência **toda explícita** em `pessoa.look`, com a paleta e os cortes do 3D. Para o boneco ter a mesma cara do retrato:

```js
const m = sim.staffMember(state, 'doctor'), L = m.look, BEARD = [false, 'stubble', 'full', 'goatee', 'moustache'];
actors.setLook(i, { id: L.key, outfit: { staff: 'staff', medic: 'medic', suit: 'staff', social: 'casual', casual: 'casual' }[L.outfit],
  skin: L.skin, hair: L.hair, hairStyle: L.style === 'cap' ? 'short' : L.style, beard: BEARD[L.beard], cap: L.cap ? corDoClube : false });
```

Identificador de aparência de cada um: `gente:<cargo>:<nome>` (`look.key`), por exemplo `gente:assistant:Nivaldo Bigode`. Óculos, estetoscópio, crachá e toalha existem só no retrato.

Para o jogador ser o mesmo no CT, na partida e no retrato:

- Feito: `looks().player(q)` em `js/scene/life.js` passa `id: String(q.id)` ao `setLook` (a mesma chave de `who()` na partida). `node out/rostos/confere-3d.mjs` veste dois atores de verdade no Node, um como a partida e outro como o CT, e compara corte e barba com o retrato.
- Conferido em 25/12 com 208 jogadores de 8 jogos novos (28 goleiros, 8 descoloridos): pele, corte, barba e cor do cabelo iguais no retrato e na partida. A partida (`dress()` em `js/scene/match.js`) passa só o id, e `appearanceOf` decide o resto.
- Falta, na cena: o descolorido só aparece com a camisa de jogo (`out !== 'kit'` em `actors.js`, `x.out === 'kit'` em `actors-look.js`). No treino o mesmo jogador fica de cabelo natural; para bater com o retrato, aceitar `'training'` nas duas condições.

## 5. Prints (`out/rostos/`, fora do repositório)

`folha-60.png` (60 sorteados), `humores.png` (as dez expressões), `b-*.png` (a bancada no navegador: folha, humores, elenco, gente, tamanhos, cortes, lista, rivais), `antes-416x537-*.png` e `depois-<tamanho>-*.png` (cada tela do jogo em 416×537, 390×844, 932×640 e 1280×800), `antes-depois-416.png`. Refazer: `node out/rostos/folha.mjs folha saida.png`, `out/rostos/ver.sh 1180 b- folha:1650 …` e `python3 out/rostos/telas.py depois 416 537`.

## 6. Proposta: contratar e demitir (não implementado)

- Cada cargo ganha **nível** (1 a 5) e **salário**; o efeito de um funcionário bom nunca passa do que um nível de obra dá, e os números são da frente de balanço. Médico: volta de lesão; preparador: recuperação de energia; olheiro: relatório mais certeiro e mercado melhor; base: garotos com mais potencial; imprensa: pressão sobe mais devagar.
- **Mercado de comissão** a cada virada de temporada: três candidatos por cargo, com nome, rosto e jeito, liberados pelo nível da sede. `staffMarket(state)`, `hireStaff(state, candidatoId)`, `fireStaff(state, cargo)`.
- **Demitir custa**: multa do contrato e moral de quem era próximo (o roupeiro e o massagista têm laço com o grupo). O conselho não se contrata: muda por evento, com a confiança. O porteiro e o roupeiro são da história do pai: só saem por aposentadoria, em página do caderno.
- Na tela: a folha "Gente do clube" ganha o botão Trocar e a comparação de dois candidatos, como no mercado de jogadores.
