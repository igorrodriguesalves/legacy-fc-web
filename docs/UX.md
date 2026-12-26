# UX dos menus — o que adotamos e por quê

Atualizado em 25/12/2026. Vale para toda tela nova: se um menu precisa de explicação, ele ainda não está pronto.

## O que vimos em outros jogos

| Referência | O que faz | O que levamos |
| --- | --- | --- |
| [Football Manager 2024 Mobile](https://www.footballmanager.com/features/football-manager-2024-mobile-new-features-revealed) | A troca de jogador abre com os melhores nomes e três medidas à vista. Lesão em campo já oferece o substituto | Reservas da posição em ordem, com força, energia, ritmo e entrosamento; lesão abre o fluxo no passo 2 |
| [Fantasy da Premier League](https://www.fantasyfootballhub.co.uk/articles/how-to-make-substitutions-in-fpl) | Escolhe-se um jogador, os possíveis parceiros de troca ganham destaque, e um botão final confirma | Tocar primeiro, filtrar depois, confirmar em um lugar só |
| [Pedido de jogadores no fórum da EA](https://forums.ea.com/discussions/fc-27-feedback-en/make-quick-subs-actually-quick-and-smarter/13691368) | Reclamam de sugestão única, sem motivo e sem alternativa | A sugestão diz por quê e abre a lista inteira com um toque |
| [Guia do FM 2016](https://www.gamepressure.com/footballmanager2016/substitutions/zf82ad) | Lista os motivos clássicos: lesão, cansaço, amarelo, atuação ruim | O auxiliar usa os três que a simulação informa. Nota por atuação ainda não existe |

## Regras gerais

- **Uma ação principal por tela**, com a frase inteira no botão ("Sai Coruja, entra Rojão"). Quem lê só o botão sabe o que vai acontecer.
- **Reconhecer em vez de lembrar** ([NN/g](https://www.nngroup.com/articles/ten-usability-heuristics/)): quem sai fica no alto, com os números dele, enquanto se compara quem entra.
- **O melhor já vem marcado.** Na partida, tocar em quem sai seleciona o melhor reserva da posição: três toques do jogo à troca, um pela sugestão.
- **O raro fica recolhido.** Improvisar é uma linha só, com o custo em palavras. Sem reserva da posição, abre sozinho e avisa.
- **Reversível é na hora, com Desfazer. Sem volta é com confirmação** ([NN/g, jogos](https://www.nngroup.com/articles/usability-heuristics-applied-video-games/)). A escalação muda no toque; a substituição, que gasta uma troca, passa pelo botão.
- **Aviso leva à correção.** Toda pendência é uma linha tocável que abre a vaga certa. "Resolver" troca só quem não pode jogar e respeita o resto do time.
- **Opção travada aparece travada, com o motivo** ("Falta caixa: R$ 900."). Nunca aceitar o toque para depois recusar.
- **Alvo de 44 × 44 px** ([WCAG 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)). O que é menor que isso não é botão.
- **Número sempre com sentido**: seta, cor e palavra ("Melhora o time", "Quase igual", "Perde força"). A cor nunca vai sozinha.
- **A conta é da simulação.** Vaga, efeito, veredito, sugestão e pendência vêm de `pitchSlots`, `subPreview`, `subAdvice` e `lineupProblems` (contrato, 10.5). Nenhum limiar mora na tela.
- **A ordem é a da pressa**: jogar, o que espera resposta, o que se escolhe; leitura e histórico vêm depois. No intervalo, trocas e conversa antes dos números.
- **Exceção explicada parece regra, não erro.** Garoto da comunidade tem cartão próprio (quem é, por que entrou, que é só por um jogo) e etiqueta verde no campinho.

## Peças prontas

| Peça | Onde | Para quê |
| --- | --- | --- |
| `versus()` | `kit.js` | Número comparado, com seta e barra |
| `toast(texto, tipo, { label, onClick })` | `kit.js` | Aviso com Desfazer |
| `rank()`, `effectText()` | `swap.js` | Ordenar candidatos pelo `subPreview` e dizer o efeito em uma linha |
| `candidate()`, `improvise()`, `benchChip()` | `swap.js` | Cartão de candidato, grupo recolhido, ficha do banco |
| `advice()`, `adviceCard()` | `swap.js` | Sugestão do auxiliar com "Trocar agora" |
| `dragOn()` | `swap.js` | Arrastar com o mouse; no toque, o dedo segue rolando a tela |
| `choiceRows()`, `optionLocks()` | `world.js` | Respostas de dilema, com o que o caixa não paga já travado |

## Auditoria: dez tarefas em 416 × 537

Toques e rolagens a partir da aba Clube, medidos em 25/12/2026 por `out/ux/ver.py` (ação `task`), na mesma situação de jogo. "Antes" é a versão das 17h55.

| Tarefa | Antes | Agora |
| --- | --- | --- |
| Escalar um reserva | 3 toques | 3 toques |
| Mudar a tática | 3 toques, 1 rolagem | 3 toques, 1 rolagem |
| Mudar o treino | 3 toques, 1 rolagem | 3 toques |
| Começar uma obra | 2 toques, 7 rolagens | 3 toques pelo atalho |
| Fechar um patrocínio | 4 toques, 3 rolagens | 3 toques, 1 rolagem |
| Contratar | 3 toques | 3 toques |
| Conversar com um jogador | 4 toques | 4 toques, 1 rolagem |
| Chegar ao botão Jogar | 1 toque | 1 toque |
| Simular e fechar a rodada | não medido | 3 toques |
| Ver a tabela | 1 toque | 1 toque |

## Seletores para teste e tutorial

Estáveis: mude o visual à vontade, não estes nomes. Prefira o seletor ao texto do botão.

| Tela | Elemento | Seletor |
| --- | --- | --- |
| Clube | Preparar ou voltar à partida | `#go-match` |
| Clube | Atalhos | `#open-works`, `#open-sponsors`, `#open-press`, `#open-supporters`, `#open-world` |
| Clube | Meta da temporada; obra; tribunal | `#open-goal`; `#work-<id>`; `#open-court` |
| Clube | Hoje no clube; mais notícias | `[id^="today-"]`; `#more-news` |
| Escalação | Vaga no campinho | `.pitch [data-slot="0…10"]` |
| Escalação | Reserva no banco | `[data-bench="<id>"]` |
| Escalação | Automática; resolver tudo; linha da pendência | `[data-act="auto"]`; `[data-act="fix"]`; `[data-fix="<vaga>"]` |
| Escalação | Cancelar o posicionamento | `[data-act="move-cancel"]` |
| Folha da vaga | Candidato; mudar de lugar; ficha; capitão | `.sheet .cand[data-player]`; `[data-act="slot-move"]`; `[data-act="slot-player"]`; `[data-act="slot-captain"]` |
| Aviso | Desfazer | `.toast__act` |
| Partida | Trocar; pausar; todos os lances | `[data-act="sub"]`; `[data-act="pause"]`; `[data-act="all-events"]` |
| Partida | Só o jogo: recolher o menu; trazer de volta | `[data-act="solo"]` (no painel, ao lado de Trocar); `[data-act="solo-off"]` (na barra mínima) |
| Partida | Barra mínima do só o jogo: a barra; minuto (mostra o placar); pausa; velocidade | `.solobar`; `[data-act="solo-score"]`; `[data-act="solo-pause"]`; `[data-act="solo-speed"]` (cada toque: 1×, 2×, 4×) |
| Partida | Placar sobre o campo; quem marcou; faixa da rodada | `.board__main`; `.bug__tag`; `.mw-strip` (estados na seção "Placar nos lances") |
| Partida | Linha do placar no painel: a linha; minuto; posição (abre a rodada) | `.livehead`; `.livehead__c strong`; `.livehead [data-act="round"]` |
| Ajustes | Placar na partida | `#score-lances`; `#score-sempre` (`aria-pressed` diz a escolha) |
| Partida e intervalo | Sugestão: trocar, abrir, dispensar | `[data-act="advice-swap"]`; `[data-act="advice-open"]`; `[data-act="advice-hush"]` |
| Intervalo | Mais cansado; ver o time todo | `[data-tired="<id>"]`; `[data-act="halfsub"]` |
| Troca | Folha | `.sheet-layer--swap .sheet` |
| Troca | Quem sai; o escolhido | `.ftok[data-out]`; `.ftok[aria-pressed="true"]` (no celular fica oculto no passo 2) |
| Troca | Quem entra; o escolhido | `.sheet .cand[data-player]`; `.sheet .cand[aria-pressed="true"]` |
| Troca | Improvisar; voltar; confirmar | `[data-act="improvise"]`; `[data-act="swap-prev"]` ou `[data-act="swap-back"]`; `[data-act="swap-ok"]` |
| Partida | Auxiliar troca sozinho (`aria-checked` diz o estado) | `[data-act="auto-subs"]` |
| Conversa | Chamar pela ficha; recado do auxiliar | `[data-act="talk"]`; `[data-alert]` (é botão quando tem `.alert__go`) |
| Conversa | Cena; tons; a lista de tons | `.sheet-layer--talk`; `.sheet [data-talk="<tom>"]`; `[data-tutor="conversa"]` |
| Preleção e intervalo | Abrir a cena; tom; fechar o resultado | `[data-act="team-talk"]`; `.sheet [data-talk="<tom>"]`; `[data-act="talk-ok"]` |
| Rodízio | Rodar o time; abrir a folha; aceitar tudo | `[data-act="rotate"]` ou `[data-tutor="rodizio"]`; `[data-act="rotation"]`; `[data-act="rotate-all"]` |
| Rodízio | Linha; poupar; dar chance | `[data-rot="<id>"]`; `[data-act="spare"]`; `[data-act="chance"]` |
| Dilema | Opção; saída quando nada vale agora | `#event-option-<n>`; `[data-act="event-later"]` |
| Patrocínios | Linha da proposta, que abre a vitrine (com cena 3D; sem ela ou no tutorial, segue o cartão `.cm-offer[data-offer]` com os botões) | `.vt-row[data-offer="<id>"]` ou `[data-k="see-<id>"]` |
| Vitrine | Camada; cartão da proposta; fechar | `.sheet-layer--vitrine`; `.sheet[data-offer="<id>"]`; `.sheet-layer--vitrine [aria-label="Fechar"]` |
| Vitrine | Câmera em voo ou parada; pular | `.vt-stage[data-state="fly"]` ou `"still"`; `[data-act="vt-skip"]` |
| Vitrine | Como está; como fica; detalhes | `[data-side="now"]`; `[data-side="next"]`; `[data-act="vt-more"]` |
| Vitrine | Recusar; contraproposta; assinar (os mesmos da lista) | `[data-k="no-<id>"]`; `[data-k="counter-<id>"]`; `[data-k="ok-<id>"]` |
| Vitrine | Anterior e próxima; depois de assinar; continuar | `[data-act="vt-prev"]`, `[data-act="vt-next"]`; `[data-act="vt-after"]`; `[data-act="vt-close"]` |
| Vitrine | Contrato em vigor; próximo espaço | `[data-act="vt-deal"]`; `[data-act="vt-other"]` |

O título da folha de troca é "Quem sai?" ou "Quem entra?" na estreita e "Substituição" na larga.

## Só o jogo (painel recolhido na partida)

Pedido do dono em 25/12/2026: "ver somente o jogo e ocultar o menu". Código em `js/ui/screens/solo.js`, estilo em `css/polimento.css`.

- **Estado**: `.shell[data-solo="on"]` com o painel recolhido e `data-solo="off"` com ele à vista (o atributo só existe durante a partida ao vivo); a classe `.is-solo` acompanha. A escolha é do aparelho, fora do save: `localStorage["legacyfc.sojogo.v1"]` vale `"1"` ou `"0"` e é lembrada de uma partida para a outra.
- **O que fica na tela**: a legenda dos lances e das cenas de corte, e a barra mínima (`.solobar`): minuto, pausa, velocidade e "Menu". O placar entra só nos lances (seção seguinte). No celular em pé ela fica embaixo, no meio; na tela larga (dobrável aberto, computador), no canto de baixo à direita, de onde o menu volta e longe do vinco. No dobrável o placar não muda de lugar; no computador ele vai para o meio da janela.
- **Volta**: toque em "Menu" (`[data-act="solo-off"]`) ou Esc no computador (com cena de corte ou folha aberta, o Esc é delas primeiro).
- **Ninguém fica preso**: o painel volta sozinho, sem mudar a escolha, no intervalo, no apito final, quando o auxiliar tem sugestão urgente e enquanto o tutorial está na tela; passado o motivo, recolhe de novo. Folhas (troca forçada por lesão, aviso do auxiliar, rodada ao vivo) abrem por cima de tudo, com ou sem painel.
- **A cena reenquadra**: a casca passa para `scene.setInsets` a tela toda menos a barra e, com "Sempre visível", o placar (`freeArea` em `js/ui/shell.js`).
- **Uma regra só**: pausa e velocidade da barra apertam os botões de verdade do painel recolhido (`[data-act="pause"]`, `[data-speed]`). O painel fica transparente, sem toque e `inert`, mas no lugar: os atalhos do teclado (P, 1, 2, 4, S, V, R) seguem valendo. Em teste, com `data-solo="on"`, toque nos seletores da barra, não nos do painel.
- **Mesa** (dobrável meio aberto): fora por enquanto; o botão não aparece e a escolha é ignorada.

## Placar nos lances

Pedido do dono em 26/12/2026: "mostrar somente o placar durante os gols, e não deixar algo fixo". Código em `js/ui/screens/scorebug.js`, estilo em `css/polimento.css`.

- **Escolha**: Ajustes → Tela → "Placar na partida": "Só nos lances" (padrão) ou "Sempre visível" (o cartão fixo de antes). Fica no aparelho: `localStorage["legacyfc.placar.v1"]` = `"lances"` ou `"sempre"`. Vale na hora, até no meio do jogo.
- **Estado no `.board`**: `data-score` = `lances` ou `sempre`; `data-bug` = `off`, `on`, `out` (saindo, 0,3 s) ou `hint` (dica "Toque no campo"); `data-why` = `start`, `goal`, `half`, `end` ou `peek`; `data-side` = quem fez o último gol; `data-round` = `off`, `on` ou `out` para a faixa da rodada.
- **Quando entra** (em 1×; em 2× e 4× fica menos): começo de cada tempo 4,6 s; gol 6,2 s; intervalo 5,2 s; apito final 6,4 s; toque no campo ou no minuto da barra 4,2 s, junto com a faixa. Outro toque, ou tocar no placar, dispensa.
- **Expulsão**: `data-why="red"`, 5,2 s, com o nome (ou "3 jogadores" na confusão geral).
- **Faixa da rodada**: vem sozinha só quando um gol em outro jogo muda a sua posição (4,6 s). Os outros placares mudam calados. A folha da rodada abre pela posição na linha do painel ou pela faixa.
- **Com o painel aberto**: placar, minuto e posição ficam na `.livehead`, presa no alto do painel.
- **Para teste**: os nós de sempre seguem no DOM e certos com o placar escondido (`.board__clock strong`, `.board .score b`, `.board__cap`): leia o texto, não a visibilidade. O `.board` tem 1 px de altura, então a câmera não pula quando o placar entra. O toque no campo só conta em `#scene`, `.backdrop` ou no fundo da página, parado (até 10 px e 450 ms).

## Fechamento da rodada, contratação e canto

- **Relatório em sequência** (`roundup.js`): placar, tabela andando, renda, recado do auxiliar, em 2,6 s. O relatório nasce inteiro e o Continuar vale desde o começo; um toque em qualquer lugar mostra tudo. Seletores: `[data-rnd="table"]`, `[data-rnd="income"]`, `[data-rnd="note"]`; quem já entrou tem `.is-in`. A linha do seu time é `.rnd-row--me`.
- **Contratar abre a cena** (`signing.js`): folha "Contrato assinado", `.sg-stage`; fecha em "Bem-vindo ao clube" (`.sheet__actions .btn--primary`) ou no X. A compra já valeu antes dela.
- **Letra do canto** (`chant.js`): `.chant`, embaixo do placar, com o verso de `audio.onChant`, uma metade de cada vez (o texto vem como "verso / resposta"). Some enquanto houver placar, gaveta, dica, faixa da rodada ou legenda do lance na tela. Liga e desliga em `#set-lyrics` (Ajustes → Som).
- **Clube**: na primeira abertura, "Gente do clube", "Memória" e "Notícias" entram logo depois da tela (o lugar deles é `.later`). Espere o seletor em vez de ler na hora.
- **Troca de aba**: `.panel__root[data-dir]` = `1`, `-1` ou `0`, o lado de onde a tela entra.

## Movimento e rosto

- `js/ui/motion.js`: `flip` (a lista desliza para o lugar novo), `leave` (quem sai, sai), `fly` (o tom escolhido vira a sua fala), `count` (número que conta). A decisão já valeu antes da animação; com "reduzir movimento" a tela fica pronta na hora.
- `js/ui/face.js`: lugar único do rosto. Quem desenha chama `usePortraits((pessoa, { size, mood, colors }) => elemento | null)` uma vez. Lista 40 px, ficha 74, conversa 58 (sem fundo, sobre a camisa), preleção 40, troca e rodízio 34. Sem retrato, valem a camisa e o rosto de humor.
- Conversa: o palco (`.tk-stage`) leva `data-state`: `idle`, `think`, `glad`, `hurt`, `same`. O vestiário (`.tk-room`): `idle`, `hear`, `done`.
- Placa de substituição na partida: `.subboard` (vermelho sai, verde entra), com "Auxiliar" quando foi ele.

## Tamanhos

A folha da troca mostra um passo por vez abaixo de 640 px de largura e os dois lado a lado acima disso, com a divisão no vinco. Quem decide é o CSS (`@container swap`), então abrir ou fechar o aparelho no meio da escolha não perde nada.

## Vitrine dos patrocínios

Detalhe em `docs/VITRINE.md`. Enquanto ela está aberta, `<html>` tem a classe `has-vitrine` (a casca fica transparente e sem toque) e a folha de Finanças fica com `.is-under`, escondida e no mesmo ponto da rolagem. O voo dura uns 2,2 s e nunca segura os botões do cartão.
