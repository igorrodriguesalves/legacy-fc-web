# LEGADO: a memória do clube e o caderno do pai

O jogo guarda a história que o jogador escreve (temporadas, recordes, jogos que ficam, ídolos, camisas) e solta, aos poucos, a história do pai: um caderno de capa dura com 20 páginas, cada uma lacrada até o dia dela.

Arquivos desta frente:

| Arquivo | O que tem |
|---|---|
| `js/sim/history.js` | Toda a regra: ganchos, consultas e comandos. Estado em `state.legacy`. |
| `js/sim/history-data.js` | Tabelas e textos: páginas, recados, apelidos, limites, pesos do ídolo, numeração. Sem regra. |
| `tests/history.test.mjs` | 22 testes da simulação (`node --test tests/history.test.mjs`). |
| `tests/history-ui.test.mjs` | 9 testes da tela sem navegador, numa página de mentira: abas em qualquer save, leitura, o momento da página, a 10, a camisa aposentada, a linha do tempo comprida e o álbum de figurinhas. |
| `js/ui/screens/legacy.js` | Folha "Memória", cartão do Clube, o momento da página nova. |
| `css/legado.css` | Estilo (classes `lg-`). A tela pendura a folha sozinha se o `index.html` não tiver o link. |
| `dev/legado.html` | Bancada com a simulação de verdade. |

## 1. Princípios

- **A memória não muda o jogo.** Os ganchos só escrevem em `state.legacy`, em `state.news` (uma notícia por recado ou marco) e nas linhas do relatório da rodada. Um teste joga a mesma campanha com e sem `state.legacy` e compara o estado inteiro. As duas exceções são comandos do jogador, com efeito pequeno e dito na resposta: `retireShirt` (humor da torcida +3) e `giveTen` (moral de quem recebe e de quem perde a 10).
- **Nada gasta o sorteio da simulação.** Escolhas da memória (variante da página, apelido do pai, nomes) saem de fluxos próprios: `createRng(seed:clube:legado:assunto)` e `hashString`. `state.rng` fica intocado, e as consultas não alteram nada.
- **JSON puro, sem `null`.** Campo que não existe não é gravado.
- **Tamanho sob controle.** 2,8 KB no jogo novo; 15 a 18 KB depois de 6 a 12 temporadas (cerca de 15% do save), dos quais 4 a 5 KB são os álbuns de figurinhas. Tetos em `LIMITS`: 60 temporadas detalhadas (as mais antigas viram resumo em `before`), 5 álbuns de temporada, 14 ídolos, 5 camisas aposentadas, 14 recados, jogos por tipo (8 de título, 6 de acesso, 4 de queda, 6 de casa nova, 4 clássicos, 4 viradas, 3 goleadas, 3 derrotas doídas, 1 primeira vitória).
- **Save antigo.** `migrate` chama `initHistory`, que é idempotente. Sem `state.legacy`, a memória é reconstruída do que o estado ainda sabe: o passado vira `before` (temporadas, jogos, vitórias, títulos, melhor campanha), as páginas dos dias já vividos entram lidas com a marca "Já estava no caderno quando você o abriu", e a carta chega como página nova. Jogo novo não muda com `migrate`.

## 2. Estado: `state.legacy`

```
v           versão do formato (LEGACY_VERSION)
father      { first, last, nick, stints: [[clube, divisão, temporadas, jogos, gols] ×4], play, era }
people      { bar, pensao, roupeiro }            nomes dos três conhecidos do pai
since       [temporada, rodada] em que a memória começou
before      só em save antigo ou memória longa: { seasons, played, wins, draws, losses, titles, best, ups }
seasons     uma linha por temporada encerrada: { n, d, pos, of, pts, w, e, l, gf, ga, up, down, champ, met,
            top: [apelido, gols], star: [apelido, nota×10], crowd: [público, rodada, adversário],
            work: [prédio, nível], buy: [apelido, preço], sale: [apelido, preço],
            cast: [[id, apelido, posição, número, jogos, gols, idade, brilho]] }   (só o que houve; cast só nas 5 últimas)
cur         a temporada em curso: { n, lv, out, crowd, work, buy, sale, ok, idol, cast: { [id]: [número, idade] } }
run         sequências: { unbeaten, wins, dry, told }
records     { win, loss, goals, crowd, unbeaten, wins, scorer, attack, sale, buy }
games       jogos que ficam: { k, s, r, d, h, o, gf, ga, by, m, x, big, up }
players     ficha de quem já vestiu a camisa: { n, p, y, j, a, g, q, m, c, w: [títulos, acessos, craque,
            artilheiro, gols decisivos], s: [jogos, gols, soma das notas×10, notas] da temporada, h, l }
idols       { id, n, f, lv (1 ídolo, 2 lenda), at: [s, r], no, out: { s, r, how, v, to }, ret }
shirts      { [playerId]: número }               a verdade do número da camisa (cena e interface leem daqui)
retired     camisas aposentadas: { no, id, n, s }
notebook    páginas encontradas: { id, v (variante), s, r, read, q, o, a (nomes citados) }
notes       recados: { k, s, r, a, i }
done        marcos que só acontecem uma vez
plaza       { flowers, banner }                  o que a praça do monumento mostra (seção 8)
venue       nível do estádio na última rodada;  noteWeek, tenWeek: travas de uma vez por semana
```

## 3. O pai

Gerado na fundação, a partir da semente (e em `migrate`, igual para o mesmo save): nome e sobrenome das listas de `names.js`, apelido de boleiro (`FATHER_NICKS`: Caneta, Gaveta, Régua, Compasso, Batuta, Pincel, Prumo, Nanquim, Bússola, Vitrola, Realejo, Tinteiro, Esquadro, Ponteiro), meia, **camisa 10** (a da estátua), uma de três épocas, uma de seis jogadas pelas quais é lembrado e quatro passagens por clubes fictícios da liga (começo no Estadual, auge na Série C, teto na Série B, volta para encerrar no primeiro clube, com queda e acesso). Tudo inventado e coerente com os clubes que existem no save: quando o jogador enfrenta um clube onde o pai jogou, o dono do bar comenta.

### Gente que conheceu o pai

| Quem | Papel | Aparece quando |
|---|---|---|
| O dono do bar (apelido de área: Tabelinha, Rebote, Banheira...) | ex-parceiro de ataque, hoje dono do bar da esquina do campo | estreia, clássico vencido, goleada, jogo contra um ex-clube do pai |
| A dona da pensão (Zuleide, Cleusa, Laurinda...) | cuida de onde os jogadores moram desde o tempo do pai | estreia de cria da base, queda, quinta temporada |
| O roupeiro (seu Naftalina, seu Goma...) | lavou as camisas do pai e cuida das de hoje | jogo 100, título, camisa aposentada, entrega da 10, despedida de ídolo |

Dose pequena: 14 recados no total, cada um uma vez por save, no máximo um por rodada e com duas rodadas de intervalo (os urgentes, como a queda e o título, furam a fila). Cada recado vira notícia (`kind: 'story'`) e fica na aba Caderno. Na primeira vez, o personagem se apresenta.

Os três têm rosto (docs/ROSTOS.md): o roupeiro é o mesmo da "Gente do clube" (`staffFor(state, 'locker')`, que já usa `state.legacy.people.roupeiro` como nome); o dono do bar e a dona da pensão têm retrato próprio, estável pelo nome (`personFace` em `js/ui/screens/legacy.js`). Com `?rostos=0`, fica o ícone. Na aba Caderno, a lista "Gente que conheceu o seu pai" traz os três e mais o porteiro da Gente do clube (`staffFor(state, 'father')`), que abriu o portão para o pai no primeiro treino.

## 4. O caderno: 20 páginas, 48 textos

Cada página tem 2 ou 3 variantes (a semente escolhe), 4 a 7 frases na voz do pai e um conselho de futebol que é dica de jogo de verdade. Enquanto não abre, a página aparece fechada, só com o selo.

| Página | Selo (o que se lê na página fechada) | Abre quando |
|---|---|---|
| `carta` A carta da escritura | Veio com a escritura do terreno | fundação (a mesma carta da abertura, com um P.S.) |
| `vitoria` A primeira vitória | Abra no dia da primeira vitória | primeira vitória |
| `obra` A primeira obra | Abra quando a primeira obra ficar pronta | primeira obra concluída |
| `classico` O primeiro clássico | Abra depois do primeiro clássico | primeiro clássico jogado |
| `jejum` A fase ruim | Abra quando a vitória demorar a vir | 5 jogos sem vencer |
| `acesso` O primeiro acesso | Abra no dia do primeiro acesso | primeiro acesso |
| `queda` **O dia da queda** | Abra só no dia em que cair | primeiro rebaixamento. É a página mais importante e passa na frente de todas |
| `volta` A volta por cima | Abra quando subir de novo depois de cair | acesso depois de uma queda |
| `titulo` A primeira taça | Abra no dia do primeiro título | primeiro título |
| `serie-d`, `serie-c`, `serie-b`, `serie-a` | Abra quando chegar à Série D (C, B, A) | abertura da temporada na série |
| `idolo` O primeiro ídolo | Abra quando a torcida escolher um ídolo | primeiro ídolo |
| `venda` A venda que dói | Abra quando vender quem você não queria | venda de ídolo, venda forçada por dívida ou de quem tinha 30 jogos ou 12 gols |
| `camisa` A camisa na parede | Abra quando aposentar uma camisa | `retireShirt` |
| `dez` A minha 10 | Abra quando entregar a minha 10 a alguém | `giveTen` |
| `estadio` O estádio grande | Abra quando o estádio virar gigante | estádio no nível 4 |
| `cem-mil` O desenho do guardanapo | Abra quando o estádio tiver cem mil lugares | estádio no nível 6 |
| `campeao` A última página | Abra quando for campeão da Série A | título da Série A |

Regras: cada página abre uma vez; quando várias chegam juntas, `PAGE_RANK` decide a ordem de leitura (queda, última página, primeira taça, volta, acesso, séries, venda, ídolo, camisa, 10, estádios, vitória, clássico, obra, fase ruim, carta). O relatório da rodada ganha a linha "Página nova no caderno do seu pai: ...". A carta espelha `letter()` de `js/ui/onboarding.js`: um teste compara os dois textos; quem mudar um, muda o outro.

## 5. Memória do clube

- **Temporada**: divisão, posição, pontos, V-E-D, gols, artilheiro, craque (nota da imprensa), maior público, acesso, queda, título e, da temporada, a maior obra, o maior reforço e a maior venda.
- **Recordes** (10): maior goleada, pior derrota, jogo com mais gols, maior público, maior sequência invicta, mais vitórias seguidas, mais gols numa temporada, melhor ataque, maior venda (com o comprador) e maior compra. Mais as listas de artilheiros e de quem mais vestiu a camisa.
- **Jogos que ficam**, do mais forte para o mais comum: jogo do título, do acesso e da queda (a conta de pontos da rodada decide qual foi), primeira vitória, casa nova (primeiro jogo depois de uma ampliação do estádio), o jogo da confusão (briga geral no apito final; `x` guarda quantos vermelhos), clássico vencido, virada, goleada (4 ou mais de diferença) e derrota doída. Cada um guarda temporada, rodada, placar, quem decidiu, o minuto e uma frase. Em divisão com uma vaga só, taça e acesso saem na mesma tarde: é um jogo só, "O jogo do título e do acesso".
- **Álbum de figurinhas da temporada** (`seasonAlbum`): uma figurinha para cada jogador que entrou em campo, com número, posição, jogos e gols; a brilhante é a do craque e a do artilheiro; na temporada em curso, quem ainda não estreou é uma vaga. A linha da temporada guarda o elenco (`cast`) nas 5 últimas; o rosto é o mesmo do jogo (`face()` pelo id do jogador).
- **Lembrança da rodada** (`legacyInfo(state).today`): se o clube guardou um jogo de outra temporada na rodada que vem agora, a frase volta ("Há 2 temporadas, nesta rodada: a virada, 3 x 2 fora, contra o Montanhês FC."). Aparece no cartão do Clube e no alto da aba História. Só consulta.
- **Marcas redondas**: 100, 200, 300 jogos e 50, 100, 200 gols pelo clube (`MARKS`) viram notícia e linha no relatório da rodada ("Coruja completa 100 jogos pelo Legacy FC.").
- **Ídolos**: pontos por tempo de casa, jogos, gols (pesados pela posição), títulos, acessos, craque e artilheiro da temporada, gols decisivos, nota média e ser cria da base (`IDOL`). Vira ídolo com 3 temporadas completas, 45 jogos e 50 pontos; lenda com 5 temporadas e 100 pontos; no máximo um ídolo novo por temporada (em 12 temporadas de teste saem de 3 a 7). A despedida fica registrada: vendido (com valor e destino), vendido pela diretoria, fim de contrato, aposentadoria, fim de empréstimo.
- **Camisas**: `state.legacy.shirts` dá a cada jogador um número estável por posição (`SHIRT_ORDER`). A 10 nasce guardada: só entra em campo por `giveTen`. Número aposentado nunca mais é usado. `js/scene/director/squad.js` (`numberOf`) e `js/ui/screens/swap.js` leem daqui e caem na regra antiga se o campo faltar.

## 6. API (`js/sim/index.js`)

Consultas (puras):

| Função | Devolve |
|---|---|
| `legacyInfo(state)` | `{ father: { name, nick }, seasons, titles, promotions, idols, pages: { found, total, unread }, page: { id, title } ou null, tenFree, game, today, note, text }` |
| `fatherInfo(state)` | `{ name, nick, role, shirt, seasons, games, goals, era, text, play, playText, land, clubs: [{ name, division, divisionName, seasons, games, goals, text }], people: [{ id, name, place, role, icon, color }] }` |
| `clubTimeline(state)` | `{ seasons: [...], before }`, a mais nova primeiro e a em curso com `live: true`. Cada uma: `number, division, divisionName, position, teams, points, wins, draws, losses, goalsFor, goalsAgainst, promoted, relegated, champion, met, text, scorer, star, crowd, work, signing, sale, games` |
| `trophyRoom(state)` | `{ titles, promotions, pieces: [{ kind: 'title' ou 'promotion' ou 'old', season, division, divisionName, label, when, text }] }` |
| `clubRecords(state)` | `{ records: [{ id, label, icon, color, value, detail, when, amount }], scorers, caps }` (`amount` só nos recordes em dinheiro) |
| `seasonAlbum(state, number)` | álbum de figurinhas da temporada (sem `number`, a em curso): `{ season, division, divisionName, live, total, filled, missing, stickers: [{ id, nick, pos, posName, number, apps, goals, age, star, scorer, shiny, empty, here }] }`, ou `null` se o álbum não está guardado |
| `memorableGames(state, { season })` | `[{ kind, label, icon, color, season, round, division, when, home, opponent, goalsFor, goalsAgainst, score, result, by, minute, text }]` |
| `clubIdols(state)` | `{ idols: [{ id, nick, name, pos, posName, shirt, level, levelName, here, retired, wearsTen, apps, goals, seasons, titles, promotions, rating, youth, made, farewell, canRetire: { ok, reason } }], rising: [{ ..., progress }], ten, retired }` |
| `tenCandidates(state)` | jogadores de linha que podem receber a 10 |
| `shirtNumber(state, playerId)` | número da camisa |
| `notebook(state)` | `{ total, found, unread, pages: [{ id, found, read, title, seal, icon, when, paragraphs, sign }] }`; página fechada só tem `id`, `found: false` e `seal` |
| `nextPage(state, skip)` | a página que pede leitura agora, ou `null`. `skip`: ids que a tela já ofereceu e o jogador deixou para depois |
| `legacyNotes(state)` | recados, do mais novo para o mais antigo |

Comandos (devolvem `{ ok }` ou `{ ok: false, reason }`):

- `keepPage(state, pageId)`: "Guardar no caderno".
- `retireShirt(state, idolId)`: só de ídolo que já se despediu; a 10 nunca; até 5 camisas. Humor da torcida +3, notícia, recado do roupeiro e a página `camisa`.
- `giveTen(state, playerId)`: uma vez por semana, fora de partida. Quem recebe ganha moral (+4 por 8 semanas), quem perde sente (−3 por 5 semanas); os dois viram assunto de conversa (`TOPICS` em `js/sim/voice.js`). Abre a página `dez`.
- `respondOffer`: o mesmo comando dos contratos, embrulhado para registrar a venda com valor e comprador.

Ganchos nos arquivos compartilhados (uma linha cada): `initHistory` em `newGame` e `migrate` (`setup.js`); `openHistory` em `startMatch` (`match.js`); `closeHistory` no fim de `finishMatch` e `noteSale` na venda forçada (`week.js`); `noteRetire` e `seasonHistory` (`season.js`); `noteBuy` e `noteSale` (`market.js`).

## 7. Interface

`js/ui/screens/legacy.js` exporta:

- `openLegacy(ctx, aba)`: folha "Memória" com cinco abas: `tempo` (História), `trofeus`, `idolos`, `recordes`, `caderno`. Sem `aba`, abre no Caderno quando há página por ler.
- `legacyCard(ctx)`: cartão para a aba Clube (`#open-legacy`). Com página nova, vira o aviso dourado e abre direto o momento.
- `legacyDoor(ctx)`: os mesmos dados no formato da fileira de portas do Clube: `{ id, icon, color, label, text, count, open }`.
- `newPageMoment(ctx, { now })`: o momento da página nova. Pode ser chamada a cada commit: se não há página, ou se a desta rodada já saiu, não faz nada. Espera a tela ficar livre e continuar livre por meio segundo (sem partida, dilema, folha aberta, relatório em tela cheia, cena de corte, abertura nem tutorial em curso) e mostra o envelope lacrado, a leitura em papel pautado e o botão "Guardar no caderno". Uma página por rodada; cada página é oferecida uma vez por sessão: depois de um "Depois", ela fica no cartão do Clube (dourado, com o envelope) e volta a pedir a vez quando o jogo é aberto de novo. `now: true` é o toque do jogador: abre na hora a mais importante das que estão por ler. `page: 'dez'` (ou `'camisa'`) abre só a página do gesto que o jogador acabou de fazer.
- `openAlbum(ctx, number)`: folha "Álbum de figurinhas", uma página por temporada, com as setas para folhear. Abre pelo botão do cartão da temporada, na aba História; o botão fica desligado (`ALBUM_DOOR`) até a conferência visual nos três tamanhos.
- `jersey(colors, number, { size, name, bronze, framed })`: a camisa em SVG.
- `default`: a Memória como tela inteira (contrato, seção 6.3), se um dia virar aba.

Ganchos nas telas dos outros (feitos em 25/12, três linhas):

1. `js/ui/screens/club.js`: `import { legacyCard } from './legacy.js';` e `part(legacyCard)` logo depois de `part(staffCard)` (devolve `null` em save sem memória).
2. `js/ui/shell.js`: `import { newPageMoment } from './screens/legacy.js';` e `safe(() => newPageMoment(ctx))` no fim de cada commit e, em `start`, depois do `autoTutor`.
3. `index.html`: `<link rel="stylesheet" href="css/legado.css">` antes de `css/desktop.css`. Sem o link, a tela pendura a folha ao ser importada, na mesma posição.

Teste de ponta a ponta: a página abre sozinha, então `frente()` de `tools/e2e.py` abre e guarda a página que aparecer no caminho (`pagina()`), e o cenário `memoria` joga a estreia, espera o envelope, adia, reabre pelo cartão, guarda e passeia pelas abas.

Seletores estáveis (o cenário `memoria` de `tools/e2e.py` usa vários): `#open-legacy`, `button[data-aba]`, `[data-memoria]` (a aba aberta, na folha), `[data-page]`, `[data-sealed]`, `[data-idol]`, `[data-record]`, `[data-ten]`, `[data-act="page-open|page-later|page-keep|page-prev|page-next|page-close|retire|give-ten|father|more-seasons|album|album-prev|album-next"]`, `[data-fig]` (cada figurinha), `.sheet-layer--legado` com `.sheet[data-state="sealed|open"]` e `.lg-paper`.

Bancada: `dev/legado.html?ver=clube|folha|pagina|momento|tela&quadro=novo|meio|rico|queda|antigo` (mais `&aba=`, `&pagina=`, `&aposenta=1`, `&dez=1`, `&lidas=1`, `&ocupado=1`, `&css=0`).

## 8. Cena e som

**Som.** A tela chama `audio.cue({ type: 'legacy', what })` com `page` (página chegando, virar de folha, trocar de aba), `letter` (guardar no caderno), `memory` (camisa aposentada, entrega da 10) e `trophy` (aba e peça da estante). `js/audio/index.js` já tem a tabela `LEGACY`. Sugestão para quem cuida do som: um timbre próprio para `idol` (torcida cantando o nome) quando sair a linha "agora é ídolo do clube".

**Cena.** A cena só lê o estado. O que a memória oferece:

- `state.legacy.shirts[playerId]`: número nas costas (já ligado em `js/scene/director/squad.js`).
- `state.legacy.plaza.flowers` (> 0 nas seis rodadas depois de um título) e `state.legacy.plaza.banner` (texto como `3 TEMPORADAS DE LEG`, nas duas primeiras rodadas de cada temporada). Já ligado: `agenda(state).tribute` em `js/scene/moves-daily-week.js` devolve `'title'`, `'birthday'` ou `null`, e `street()` em `js/scene/life-outside.js` deixa as flores do pai à vista a semana inteira e traz a visita mais vezes. Falta desenhar a faixa com o texto de `banner` na praça (`makeNear` em `js/scene/terrain-near.js`).
- `fatherInfo(state)`: nome e apelido para a placa do monumento (`monument()` em `js/scene/terrain.js`), hoje sem texto.
- `state.legacy.retired`: números aposentados, para uma faixa na arquibancada ou no vestiário (`js/scene/life-rooms.js`).
- `clubIdols(state).ten`: quem veste a 10, para o destaque na entrada em campo.

## 9. Testes

`node --test tests/history.test.mjs` (22 testes): fundação e `migrate`; o pai; textos contra o glossário e a carta igual à da abertura; consultas puras e comandos que recusam; a memória não muda o jogo; temporadas e recordes contra o que aconteceu em campo; caderno; queda e volta; séries, título e última página; ídolos, camisas e a 10; mercado; recados; jogos que ficam; 12 saves antigos; memória longa; lembrança da rodada; marcas redondas; praça do monumento na agenda da cena; página adiada; sala de troféus e recordes nos casos de borda; álbum de figurinhas. `node --test tests/history-ui.test.mjs` cobre a tela. Depois de mexer: `node tools/check-saves.mjs --rodada` e `node tools/check-imports.mjs`.

## 10. O que foi conferido e o que falta (26/12, 00:25)

Conferido no jogo de verdade, com a Memória ligada (`python3 tools/e2e.py memoria`, sem a cena): 416×537, 390×844 e 932×640. A página chega lacrada depois da primeira vitória, com a tela livre; "Depois" não insiste e deixa a página no cartão do Clube; abrir, guardar, as cinco abas e o jogo seguindo. Nenhum aviso de tela nas vistorias. `python3 tools/e2e.py save` em 416×537, também com a Memória ligada: recarregar na gestão, no meio do jogo, no intervalo e no apito final, e quatro saves antigos abrindo e jogando uma rodada (num deles a carta chegou como página nova e foi guardada). Na bancada (`dev/legado.html`), as abas, a leitura, o momento, os rostos e o álbum em 416×537; a leitura também em 390×844 e 932×640.

Falta:

- **Álbum de figurinhas na tela.** A simulação guarda e a folha `openAlbum` está pronta e conferida em 416×537 (print em `out/legado/e416-album*.png`). A porta no cartão da temporada segue desligada (`ALBUM_DOOR` em `js/ui/screens/legacy.js`) até o álbum e a própria porta serem vistos em 390×844 e 932×640: `python3 tools/shot.py --path 'dev/legado.html?ver=folha&aba=tempo&quadro=meio&cena=0'` com a constante ligada, e `?ver=album`. Ligar é trocar `false` por `true`; o teste `tests/history-ui.test.mjs` cobre os dois estados.
- **Com a cena 3D.** Nenhuma passada com WebGL foi feita por esta frente (`python3 tools/e2e.py memoria --gl --size 416x537`). As duas edições na cena (`agenda().tribute` e as flores em `street()`) foram conferidas só no Node.
- **Computador (1280×800).** A leitura vira janela no meio (`[data-desk] .sheet-layer.sheet-layer--legado`), mas não há print.
- **Cena, propostas:** placa com o apelido do pai no monumento (`monument()` em `js/scene/terrain.js`, com `fatherInfo(state).nick`); faixa de aniversário na praça com `state.legacy.plaza.banner` (`makeNear` em `js/scene/terrain-near.js`); números aposentados no vestiário (`state.legacy.retired`).
- **Som, proposta:** timbre próprio quando sai a linha "agora é ídolo do clube" (`{ type: 'legacy', what: 'idol' }`); hoje a tela usa `page`, `letter`, `memory` e `trophy`.
- **Tutorial, proposta:** uma trilha curta "O caderno do seu pai" (`js/ui/screens/tutor-trails.js`), oferecida na primeira página nova.
- **Limites conhecidos:** no álbum, dois jogadores podem aparecer com o mesmo número na mesma temporada (um saiu e o número foi reaproveitado); temporadas encerradas antes de 26/12 não têm álbum; a carta do caderno precisa continuar igual à de `js/ui/onboarding.js` (há teste).
