# Dia de jogo

O ritual em volta da partida. Nenhuma regra de jogo mora aqui: a cena só lê o estado.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `js/scene/matchday-walk.js` | Saída pelo túnel (`leave`), últimos a descer (`after`, `drift`), gramado vazio (`clear`, `wake`), volta (`back`). Puro |
| `js/scene/matchday-break.js` | `Recess`: o gramado sem jogo. Liga sozinho com `D.over` e sem cena em curso; vale com a folha aberta. Registra a cena `return` e carrega `matchday.js` |
| `js/scene/matchday-scenes.js` | Roteiros: aquecimento, volta olímpica, título, acesso, queda, vaia, abraço entre rivais. Puro |
| `js/scene/matchday.js` | Parte desenhada (palco, papel picado, bola de treino) e instalação dos roteiros. Opcional |
| `js/scene/matchday-rule.js` | Régua: posições saem de `scale.js` e de `stadium.spots.tunnel` |
| `dev/dia-de-jogo.html`, `dev/dia-de-jogo.mjs` | Bancada e prova sem navegador (`ESCALA=real` para a proporção real) |

## Intervalo e apito final

- A folha "Intervalo" congela a partida (`setPaused(true)`): o recesso é o único que anda com ela congelada. Era por isso que os times ficavam parados em campo.
- Intervalo: apito, grupos a caminho, os últimos e o trio na boca do túnel; depois gramado vazio, reservas aquecendo, gandula sentado na bola, irrigadores (portes 2 a 6, sem chuva) e dois planos que se alternam. 5 a 7 s em 1×, 2,4 s em 2×; em 4× ou sem cenas, só o corte.
- Volta: a simulação não emite saída de bola no 2º tempo. Quem pede é a tela, em `secondHalf()`: `scene.playHighlight({ type: 'kickoff', minute: 45 })`.
- Fim: a cena da casa, o que houver de extra e a descida pelo túnel. Se o apito trouxer confusão, ela acontece antes, dentro do lance. Com menos de 5 em campo, vai direto para o túnel.
- A caminhada comprida nunca é mostrada: há sempre um corte para perto da boca.

## Título e acesso

Só quando a tela passa `party: true` em `playCutscene('fulltime')`. Na Série A é título; nas outras, acesso. A cerimônia toma o lugar da cena da casa, porque a tela espera no máximo 20 s. A cena de queda existe, mas só roda se alguém passar `fate: 'relegation'`: a cena não tem certeza da tabela.

## Avisos: `{ type: 'day', what, ... }`

Com som em `docs/AUDIO.md`: `before` (aquecimento), `break` (intervalo, repetido a cada 40 s), `lap` (`win: 'title' | 'promotion'`), `horns` (vitória em casa). Sem som próprio, para quem quiser ouvir: `tunnel`, `ceremony` (`kind`, `step`), `verdict`, `thanks`, `boo`, `shirts`, `huddle`, `coin`, `photo`, `blessing`, `handshake`, `bath`, `defeat`. Ninguém emite ainda: `street`, `gates`, `lockers`, `canteen` (os planos da rua não foram desenhados).
