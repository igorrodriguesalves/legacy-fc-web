# CLAUDE.md — Legacy FC Web

Jogo de gerenciamento de futebol no navegador (Three.js + JavaScript puro). Sucessor web do protótipo Unity `legacy-fc`.

## Em toda sessão
1. Leia `STATUS.md` (onde o projeto está e o que vem depois).
2. Leia `docs/CONTRATO.md` antes de mexer em qualquer coisa: ele define o estado do jogo e as APIs entre simulação, cena 3D e interface.
3. Diagnóstico e plano curto antes de alterar arquivos.

## Decisões de produto (só mudam com aprovação do Igor)
- Gerenciamento na linha de Motorsport Manager e Football Manager. Não é cozy, não tem personagem andando.
- História: o pai foi um craque, deixou um terreno e um dinheiro; o jogador constrói o clube e o CT em volta do estádio e sobe da Várzea à Série A (Várzea, Estadual, Série D, Série C, Série B e Série A).
- Por enquanto o objetivo é jogar e ver se é bom. Nada de monetização, loja ou multiplayer.
- Visual Liquid Glass (Apple) sobre a maquete 3D. Ícones Lucide, sem emoji. Texto em português do Brasil.
- Celular em pé primeiro; desktop também funciona.
- Tudo fictício: nenhum clube, jogador, campeonato ou marca real.

## Arquitetura
- ES modules puros. **Sem bundler, sem build, sem TypeScript, sem framework.** `index.html` abre direto.
- `js/sim/` é regra de jogo pura: sem DOM, sem Three.js, estado em JSON puro, aleatoriedade por semente guardada no estado.
- `js/scene/` só lê o estado e desenha. Three.js entra apenas por `js/scene/three.js` (versão fixa da CDN).
- `js/ui/` não duplica regra: todo cálculo vem de `js/sim/index.js`.
- `js/save.js` grava no aparelho e, publicado como artefato do Claude, na nuvem por jogador.
- Dependências externas: Three.js 0.170.0 e Lucide 0.460.0 pela CDN jsdelivr. Não adicione outras sem autorização.

## Qualidade
- `node --test tests/` precisa passar depois de qualquer mudança em `js/sim/`.
- `node tools/check-imports.mjs` confere a ligação entre os módulos; rode antes de abrir o navegador. Trabalho pesado em node vai pela fila (`tools/vez.sh <comando>`) e navegador só pela fila (`tools/shot.py` e `tools/e2e.py` usam `tools/fila.py`).
- Mudou balanceamento? Rode `node tests/batch.mjs` e confira as médias.
- Mudou interface ou cena? Rode `python3 tools/shot.py` (tela de celular, lista erros de console) e olhe os prints em `out/`. Antes, `cd tools && npm install` para ter as cópias locais das libs.
- Alterações pequenas e reversíveis. Atualize `STATUS.md` ao terminar. Regra nova na simulação vem com teste.
- Nunca apague ou reescreva partes grandes sem explicar e ter autorização.
