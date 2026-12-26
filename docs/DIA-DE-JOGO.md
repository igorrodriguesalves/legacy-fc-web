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

## Título, acesso e queda

Só quando a tela passa `party: true` em `playCutscene('fulltime')`. Na Série A é título; nas outras, acesso. A cerimônia toma o lugar da cena da casa, porque a tela espera no máximo 20 s. A queda consulta `matchFate` na última rodada ou recebe o resultado explícito na bancada. O silêncio e o consolo tomam o lugar da comemoração. A saída pela rua depende do tempo restante e do mando de campo.

A chegada, a catraca, as saídas e a cidade na semana estão em [A rua do estádio](RUA.md).

## Avisos: `{ type: 'day', what, ... }`

A rua envia `street`, `horns`, `gates` e o aviso da saída. O aquecimento envia `before`, o intervalo envia `break` e a volta olímpica envia `lap`. Ao pular, o mesmo aviso do plano recebe `on: false`. A cidade também usa `horns` na semana de vitória. Consulte [Áudio](AUDIO.md) para a paisagem sonora.
