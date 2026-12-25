# Legacy FC Web — status

Atualizado em 25/12/2026. Primeira versão jogável, de ponta a ponta.

## Onde jogar

Artefato privado do Igor no Claude: https://claude.ai/artifact/N1bEaaAEWZ9N8EUUk1Y2NJ (slug `aa250267-03a5-4954-a3ec-ca54d01979ef`). Declara `db`, `user` e `ui`. Para atualizar, republique `index.html`, `css/` e `js/` no mesmo artefato.

## O que existe

- **Simulação** (`js/sim/`): liga de 8 times em 14 rodadas, 6 divisões com acesso e queda, partida por lances com narração, substituições e mentalidade, finanças semanais, 7 obras com níveis, mercado, treino, lesões, base, dilemas e virada de temporada. 18 testes passando.
- **Cena 3D** (`js/scene/`): maquete low-poly do clube, estádio em 6 níveis, 6 prédios do CT em 4 níveis cada, canteiro de obra, torcida instanciada, 22 jogadores e animação dos lances.
- **Interface** (`js/ui/`, `css/`): Liquid Glass, criação do clube, abas Clube, Elenco, Jogo, Liga e Mercado, finanças, dilemas, desktop e celular deitado.
- **Save** (`js/save.js`): aparelho e nuvem por jogador.

## Balanceamento medido (300 campanhas de 12 temporadas, `node tests/batch.mjs`)

- 2,69 gols por jogo; times iguais dão 45% mandante, 26% empate, 29% visitante.
- Gerente automático sobe da Várzea em até 3 temporadas em 75% das campanhas; na temporada 10, 81% estão na Estadual ou acima.
- A herança de R$ 30 mil paga o estádio nível 1 e mais duas obras de nível 1.

## Testado

- Celular simulado (390×844, Chrome headless): fundar clube, obra, partida inteira ao vivo, fechar rodada, rodada seguinte. Sem erro de console.
- Desktop 1280×800 e celular deitado: partida ao vivo e retomada depois de recarregar.

## Ainda não testado

- **Aparelho de verdade**: fluidez da cena, toques e arrastes, Safari do iPhone. O teste roda WebGL por software.
- **Save na nuvem** em uso real (só com `window.claude` simulado).
- Rebaixamento, expulsão de jogador do clube e elenco cheio pela interface.
- Temporada inteira pela interface (pela simulação, sim).

## Limitações conhecidas

- A cena mostra sempre 4-4-2 contra 4-3-3 com 11 de cada lado; formação real, substituições e expulsões não aparecem no gramado.
- O placar pode andar um instante antes da animação do gol.
- Substituições não entram no feed de lances depois de recarregar.
- Sem suspensão por cartão, contratos com prazo ou propostas de outros clubes.
- Obras não andam entre uma temporada e outra.
- `migrate` ainda devolve o save como recebeu.

## Próximos passos sugeridos

1. Igor joga no celular e anota o que é divertido e o que cansa. Ajustar ritmo da partida e da economia a partir disso.
2. Medir desempenho no aparelho; se pesar, baixar o teto de torcida em `js/scene/people.js`.
3. Mostrar a formação e os jogadores reais no gramado.
4. Propostas por jogadores, contratos e suspensões.
5. Som: torcida, apito e gol.

## Como foi feito

Planejamento e integração por um orquestrador, com quatro subagentes em paralelo (simulação, cena, interface base e telas) programando contra `docs/CONTRATO.md`. As diferenças que cada frente registrou em relação ao contrato estão resumidas nas seções acima; o contrato segue sendo a referência, com estes acréscimos em uso: `sim.sellPrice`, `sim.priceLimits`, `sim.slotPositions`, `player.temp`, `ctx.refreshInsets()`, `emptyState` e `applyClubColors` no kit, e `scene.info()`/`scene.step()` só para teste.
