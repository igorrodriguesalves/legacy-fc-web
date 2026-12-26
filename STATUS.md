# Legacy FC Web — status

Atualizado em 25/12/2026, 23h30. **Versão 2**: foto da pasta de trabalho tirada às 22h45 e validada numa pasta separada antes de ir ao ar.

## Onde jogar

- **Site**: https://legacyfc.rodriguesengsoftware.com (ramo `gh-pages`, GitHub Pages). Instalável no celular, abre sem internet, progresso no aparelho.
- **Artefato privado do Igor no Claude**: https://claude.ai/artifact/N1bEaaAEWZ9N8EUUk1Y2NJ (slug `aa250267-03a5-4954-a3ec-ca54d01979ef`). Progresso no aparelho e na nuvem. Republica-se o conteúdo de `dist/` no mesmo artefato.

Levar o progresso de um para o outro: Ajustes, Exportar e Importar progresso (`docs/HOSPEDAGEM.md`).

## O que a versão 2 tem

- **Escada**: Várzea (8 times), Estadual (10), Série D (12), Série C (14), Série B (16) e Série A (18), em turno e returno, com acesso e queda.
- **Simulação** (`js/sim/`): partida por lances com narração e arbitragem; escalação, tática, trocas e auxiliar que troca sozinho; contratos, humor, entrosamento, conversa com jogador e com o grupo, rodízio e comissão técnica; finanças com extrato semanal; 7 obras com níveis; mercado e propostas; patrocínios, sócios e negócios do clube; mundo vivo (dilemas, organizada, tribunal, rodada ao vivo); imprensa (veículos, coletiva, transmissão de TV).
- **Cena 3D** (`js/scene/`): maquete do clube e da cidade, estádios por nível e estilo, torcida, jogadores articulados, diretor de jogo com câmera de transmissão, lances decisivos vistos de dentro do campo e cenas de corte (entrada, gol, substituição, cartão, atendimento, intervalo, apito final, festa).
- **Interface** (`js/ui/`, `css/`): Liquid Glass; celular em pé, dobrável aberto e fechado, e computador com teclado e mouse; tutorial do auxiliar e manual; rostos dos jogadores.
- **Som** (`js/audio/`, `assets/audio/`): torcida gravada, bola, vinhetas e narração de rádio.
- **Save e site** (`js/save.js`, `js/pwa.js`, `sw.js`): cópias de segurança, exportar e importar, recuperação de save que não abre, aviso quando o aparelho não grava, aplicativo instalável com atualização avisada.

## Testado nesta versão

Na candidata congelada, em 25/12/2026 à noite (WebGL por software, Chrome sem janela):

- `node tools/check-imports.mjs`: 288 arquivos, 0 erro. `node --check` em todos os `.js`: 0 falha.
- `node --test tests/`: 181 de 181.
- `node tools/check-saves.mjs`: 36 de 36 saves das versões antigas abrem, jogam uma rodada e viram a temporada.
- `node tools/camera-check.mjs`: 5.618 conferências da câmera, nenhuma reprovada. `node tools/prova-jogo.mjs`: nenhum erro de desfecho.
- Jogo de verdade com a cena 3D em 416×537 (dobrável fechado): título, carta, fundar o clube, cinco abas, Ajustes, partida inteira (entrada, intervalo, apito final), fechar a rodada e relatório. Nenhum erro de console; placar do cartão final igual ao da simulação.
- Abertura até as cinco abas, com a cena, em 390×844 e 932×640: sem erro de console.
- Pacote (`node tools/pack.mjs`): `CNAME`, `versao.json` e lista de arquivos para uso sem internet conferidos; servido por `python3 -m http.server` na raiz e numa subpasta, abre em 416×537 sem erro.
- Ponta a ponta pela interface (`tools/e2e.py`, 416×537, sem WebGL): 17 cenários, entre eles jogo novo, partida, temporada inteira e save.

## Ainda não testado

- **Aparelho de verdade**: fluidez da cena, toques e arrastes, vinco do dobrável, Safari do iPhone, teclado do celular.
- **Save na nuvem** em uso real (só com `window.claude` simulado) e a narração pela voz do Claude.
- Som de verdade no alto-falante: o teste confere que toca, não se soa bem.

## Pendências conhecidas

- **Estádio de 100 mil (nível 6)**: regra e modelo 3D estão no código, mas a obra segue trancada (`BUILDINGS.stadium.open: 5` em `js/sim/buildings.js`) até a conferência do nível 6 terminar.
- **Memória do clube e caderno do pai**: a simulação já registra (`js/sim/history.js`) e o relatório da rodada avisa "Página nova no caderno do seu pai", mas a tela (`js/ui/screens/legacy.js`) ainda não está ligada ao Clube nesta versão.
- **Hora e clima do jogo**: `js/sim/weather.js` existe, sem ligação com a partida nesta versão.
- **Aviso "Não consegui salvar neste aparelho"**: com o armazenamento bloqueado e sem nuvem, a faixa cobre o alto do painel em 416×537 (alça e seções do Elenco) e não tem como recolher.

## Como rodar, testar e publicar

```bash
python3 -m http.server 8000          # jogar em http://localhost:8000

node tools/check-imports.mjs          # ligação entre módulos
tools/vez.sh node --test tests/       # regras (pela fila de trabalhos pesados)
node tools/check-saves.mjs            # saves antigos
cd tools && npm install && cd ..      # cópias locais das bibliotecas, uma vez
python3 tools/shot.py                 # print de celular e erros de console
python3 tools/e2e.py --size 416x537   # joga pela interface (docs/TESTES.md)

node tools/pack.mjs                   # monta e confere dist/
tools/publish-pages.sh --enviar       # publica dist/ no ramo gh-pages (o site muda em minutos)
```

Detalhes da hospedagem e de como voltar a uma versão anterior: `docs/HOSPEDAGEM.md`. Contrato entre simulação, cena e interface: `docs/CONTRATO.md`.
