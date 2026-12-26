# LEGADO: a memória do clube e o caderno do pai

O jogo guarda a história que o jogador escreve (temporadas, recordes, jogos que ficam, ídolos, camisas) e solta, aos poucos, a história do pai: um caderno de capa dura com 20 páginas, cada uma lacrada até o dia dela.

Arquivos desta frente:

| Arquivo | O que tem |
|---|---|
| `js/sim/history.js` | Toda a regra: ganchos, consultas e comandos. Estado em `state.legacy`. |
| `js/sim/history-data.js` | Tabelas e textos: páginas, recados, apelidos, limites, pesos do ídolo, numeração. Sem regra. |
| `tests/history.test.mjs` | 15 testes dirigidos (`node --test tests/history.test.mjs`). |
| `js/ui/screens/legacy.js` | Folha "Memória", cartão do Clube, o momento da página nova. |
| `css/legado.css` | Estilo (classes `lg-`). A tela pendura a folha sozinha se o `index.html` não tiver o link. |
| `dev/legado.html` | Bancada com a simulação de verdade. |

## 1. Princípios

- **A memória não muda o jogo.** Os ganchos só escrevem em `state.legacy`, em `state.news` (uma notícia por recado ou marco) e nas linhas do relatório da rodada. Um teste joga a mesma campanha com e sem `state.legacy` e compara o estado inteiro. As duas exceções são comandos do jogador, com efeito pequeno e dito na resposta: `retireShirt` (humor da torcida +3) e `giveTen` (moral de quem recebe e de quem perde a 10).
- **Nada gasta o sorteio da simulação.** Escolhas da memória (variante da página, apelido do pai, nomes) saem de fluxos próprios: `createRng(seed:clube:legado:assunto)` e `hashString`. `state.rng` fica intocado, e as consultas não alteram nada.
- **JSON puro, sem `null`.** Campo que não existe não é gravado.
- **Tamanho sob controle.** 2,8 KB no jogo novo; 12 a 14 KB depois de 10 a 12 temporadas (cerca de 12% do save). Tetos em `LIMITS`: 60 temporadas detalhadas (as mais antigas viram resumo em `before`), 14 ídolos, 5 camisas aposentadas, 14 recados, jogos por tipo (8 de título, 6 de acesso, 4 de queda, 6 de casa nova, 4 clássicos, 4 viradas, 3 goleadas, 3 derrotas doídas, 1 primeira vitória).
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
            work: [prédio, nível], buy: [apelido, preço], sale: [apelido, preço] }   (só o que houve)
cur         a temporada em curso: { n, lv, out, crowd, work, buy, sale, ok, idol }
run         sequências: { unbeaten, wins, dry, told }
records     { win, loss, goals, crowd, unbeaten, wins, scorer, attack, sale, buy }
games       jogos que ficam: { k, s, r, d, h, o, gf, ga, by, m, x, big }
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

- **Temporada**: divisão, posição, pontos, V-E-D, gols, artilheiro, craque (nota da imprensa), maior público, acesso, queda, título, obra do ano, reforço do ano e venda do ano.
- **Recordes** (10): maior goleada, pior derrota, jogo com mais gols, maior público, maior sequência invicta, mais vitórias seguidas, mais gols numa temporada, melhor ataque, maior venda (com o comprador) e maior compra. Mais as listas de artilheiros e de quem mais vestiu a camisa.
- **Jogos que ficam**, do mais forte para o mais comum: jogo do título, do acesso e da queda (a conta de pontos da rodada decide qual foi), primeira vitória, casa nova (primeiro jogo depois de uma ampliação do estádio), clássico vencido, virada, goleada (4 ou mais de diferença) e derrota doída. Cada um guarda temporada, rodada, placar, quem decidiu, o minuto e uma frase.
- **Ídolos**: pontos por tempo de casa, jogos, gols (pesados pela posição), títulos, acessos, craque e artilheiro da temporada, gols decisivos, nota média e ser cria da base (`IDOL`). Vira ídolo com 3 temporadas completas, 45 jogos e 50 pontos; lenda com 5 temporadas e 100 pontos; no máximo um ídolo novo por temporada (em 12 temporadas de teste saem de 3 a 7). A despedida fica registrada: vendido (com valor e destino), vendido pela diretoria, fim de contrato, aposentadoria, fim de empréstimo.
- **Camisas**: `state.legacy.shirts` dá a cada jogador um número estável por posição (`SHIRT_ORDER`). A 10 nasce guardada: só entra em campo por `giveTen`. Número aposentado nunca mais é usado. `js/scene/director/squad.js` (`numberOf`) e `js/ui/screens/swap.js` leem daqui e caem na regra antiga se o campo faltar.

## 6. API (`js/sim/index.js`)

Consultas (puras):

| Função | Devolve |
|---|---|
| `legacyInfo(state)` | `{ father: { name, nick }, seasons, titles, promotions, idols, pages: { found, total, unread }, page: { id, title } ou null, tenFree, game, note, text }` |
| `fatherInfo(state)` | `{ name, nick, role, shirt, seasons, games, goals, era, text, play, playText, land, clubs: [{ name, division, divisionName, seasons, games, goals, text }], people: [{ id, name, place, role, icon, color }] }` |
| `clubTimeline(state)` | `{ seasons: [...], before }`, a mais nova primeiro e a em curso com `live: true`. Cada uma: `number, division, divisionName, position, teams, points, wins, draws, losses, goalsFor, goalsAgainst, promoted, relegated, champion, met, text, scorer, star, crowd, work, signing, sale, games` |
| `trophyRoom(state)` | `{ titles, promotions, pieces: [{ kind: 'title' ou 'promotion' ou 'old', season, division, divisionName, label, when, text }] }` |
| `clubRecords(state)` | `{ records: [{ id, label, icon, color, value, detail, when }], scorers, caps }` |
| `memorableGames(state, { season })` | `[{ kind, label, icon, color, season, round, division, when, home, opponent, goalsFor, goalsAgainst, score, result, by, minute, text }]` |
| `clubIdols(state)` | `{ idols: [{ id, nick, name, pos, posName, shirt, level, levelName, here, retired, wearsTen, apps, goals, seasons, titles, promotions, rating, youth, made, farewell, canRetire: { ok, reason } }], rising: [{ ..., progress }], ten, retired }` |
| `tenCandidates(state)` | jogadores de linha que podem receber a 10 |
| `shirtNumber(state, playerId)` | número da camisa |
| `notebook(state)` | `{ total, found, unread, pages: [{ id, found, read, title, seal, icon, when, paragraphs, sign }] }`; página fechada só tem `id`, `found: false` e `seal` |
| `nextPage(state)` | a página que pede leitura agora, ou `null` |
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
- `newPageMoment(ctx, { now })`: o momento da página nova. Pode ser chamada a cada commit: se não há página, ou se a desta rodada já saiu, não faz nada. Espera a tela ficar livre (sem partida, dilema, folha aberta, relatório em tela cheia ou tutorial) e mostra o envelope lacrado, a leitura em papel pautado e o botão "Guardar no caderno". Uma página por rodada; as outras ficam no cartão.
- `jersey(colors, number, { size, name, bronze, framed })`: a camisa em SVG.
- `default`: a Memória como tela inteira (contrato, seção 6.3), se um dia virar aba.

Ganchos nas telas dos outros (três linhas):

1. `js/ui/screens/club.js`: `import { legacyCard } from './legacy.js';` e `legacyCard(ctx)` entre os cartões (devolve `null` em save sem memória).
2. `js/ui/shell.js`: `import { newPageMoment } from './screens/legacy.js';` e `newPageMoment(ctx)` no fim de cada commit e uma vez ao abrir o save.
3. `index.html` (opcional): `<link rel="stylesheet" href="css/legado.css">`. Sem o link, a tela pendura a folha ao ser importada.

Seletores estáveis: `#open-legacy`, `[data-aba]`, `[data-page]`, `[data-sealed]`, `[data-idol]`, `[data-record]`, `[data-ten]`, `[data-act="page-open|page-later|page-keep|page-prev|page-next|page-close|retire|give-ten|father"]`.

Bancada: `dev/legado.html?ver=clube|folha|pagina|momento|tela&quadro=novo|meio|rico|queda|antigo` (mais `&aba=`, `&pagina=`, `&aposenta=1`, `&dez=1`, `&lidas=1`, `&ocupado=1`, `&css=0`).

## 8. Cena e som

**Som.** A tela chama `audio.cue({ type: 'legacy', what })` com `page` (página chegando, virar de folha, trocar de aba), `letter` (guardar no caderno), `memory` (camisa aposentada, entrega da 10) e `trophy` (aba e peça da estante). `js/audio/index.js` já tem a tabela `LEGACY`. Sugestão para quem cuida do som: um timbre próprio para `idol` (torcida cantando o nome) quando sair a linha "agora é ídolo do clube".

**Cena.** A cena só lê o estado. O que a memória oferece:

- `state.legacy.shirts[playerId]`: número nas costas (já ligado em `js/scene/director/squad.js`).
- `state.legacy.plaza.flowers` (> 0 nas seis rodadas depois de um título): flores no pé da estátua. `state.legacy.plaza.banner` (texto como `3 TEMPORADAS DE LEG`, nas duas primeiras rodadas de cada temporada): faixa de aniversário do clube na praça.
- `fatherInfo(state)`: nome e apelido para a placa do monumento (`monument()` em `js/scene/terrain.js`), hoje sem texto.
- `state.legacy.retired`: números aposentados, para uma faixa na arquibancada ou no vestiário (`js/scene/life-rooms.js`).
- `clubIdols(state).ten`: quem veste a 10, para o destaque na entrada em campo.

## 9. Testes

`node --test tests/history.test.mjs` (15 testes): fundação e `migrate`; o pai; textos contra o glossário e a carta igual à da abertura; consultas puras e comandos que recusam; a memória não muda o jogo; temporadas e recordes contra o que aconteceu em campo; caderno; queda e volta; séries, título e última página; ídolos, camisas e a 10; mercado; recados; jogos que ficam; 12 saves antigos; memória longa. Depois de mexer: `node tools/check-saves.mjs --rodada` e `node tools/check-imports.mjs`.
