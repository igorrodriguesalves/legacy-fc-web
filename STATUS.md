# Legacy FC Web — status

Atualizado em 26/12/2026, 02h. **Versão 2, segunda volta**: segunda foto da pasta de trabalho (00h30 de 26/12), validada numa pasta separada antes de ir ao ar. A primeira volta foi publicada às 23h35 de 25/12.

## Onde jogar

- **Site**: https://legacyfc.rodriguesengsoftware.com (ramo `gh-pages`, GitHub Pages). Instalável no celular, abre sem internet, progresso no aparelho.
- **Artefato privado do Igor no Claude**: https://claude.ai/artifact/N1bEaaAEWZ9N8EUUk1Y2NJ (slug `aa250267-03a5-4954-a3ec-ca54d01979ef`). Progresso no aparelho e na nuvem. Republica-se o pacote sem domínio (`node tools/pack.mjs --sem-dominio`) no mesmo artefato.

Levar o progresso de um para o outro: Ajustes, Exportar e Importar progresso (`docs/HOSPEDAGEM.md`).

## O que a versão 2 tem

- **Escada**: Várzea (8 times), Estadual (10), Série D (12), Série C (14), Série B (16) e Série A (18), em turno e returno, com acesso e queda.
- **Simulação** (`js/sim/`): partida por lances com narração e arbitragem; escalação, tática, trocas e auxiliar que troca sozinho; contratos, humor, entrosamento, conversa com jogador e com o grupo, rodízio e comissão técnica; finanças com extrato semanal; 7 obras com níveis; mercado e propostas; patrocínios, sócios e negócios do clube; mundo vivo (dilemas, organizada, tribunal, rodada ao vivo); imprensa (veículos, coletiva, transmissão de TV).
- **Cena 3D** (`js/scene/`): maquete do clube e da cidade, estádios por nível e estilo, torcida, jogadores articulados, diretor de jogo com câmera de transmissão, lances decisivos vistos de dentro do campo e cenas de corte (entrada, gol, substituição, cartão, atendimento, intervalo, apito final, festa).
- **Interface** (`js/ui/`, `css/`): Liquid Glass; celular em pé, dobrável aberto e fechado, e computador com teclado e mouse; tutorial do auxiliar e manual; rostos dos jogadores.
- **Som** (`js/audio/`, `assets/audio/`): torcida gravada, bola, vinhetas e narração de rádio.
- **Save e site** (`js/save.js`, `js/pwa.js`, `sw.js`): cópias de segurança, exportar e importar, recuperação de save que não abre, aplicativo instalável com atualização avisada.

### Novo na segunda volta

- **Hora e clima do jogo** (`js/sim/weather.js`, `js/scene/sky*.js`, `docs/CLIMA.md`): cada partida tem horário e tempo (sol, nublado, chuva fina, chuva forte, temporal, neblina, calorão); a cena acompanha com céu, refletores, chuva e torcida de capa; o pré-jogo, o placar e o relatório dizem a hora. É só sabor: não muda resultado, público nem dinheiro. A maquete do clube nasce de tarde; em Ajustes → Tela dá para pedir manhã, noite ou o relógio do aparelho.
- **Memória do clube** (`js/sim/history.js`, `js/ui/screens/legacy.js`, `docs/LEGADO.md`): linha do tempo, troféus, ídolos, recordes e o caderno do pai, com páginas que se abrem em dias marcantes (a primeira vitória, o primeiro clássico, a primeira obra…).
- **Estádio de 100 mil (nível 6, "Templo")** liberado: obra de R$ 180 milhões e 30 semanas, só na Série A e com o nível 5 pronto.
- **"Só o jogo"** na partida: recolhe o menu e deixa o campo na tela toda, com uma barra mínima (pausa, velocidade, Menu). Intervalo, apito final, folhas e sugestão do auxiliar trazem o menu de volta.
- **Quem chega sem clube** não tem valor de revenda na temporada em que chega: a ficha diz "Sem valor de revenda nesta temporada" e o botão vira "Dispensar".
- **Aviso de que o aparelho não está salvando** não tapa mais o painel: recolhe no X e vira um ponto vermelho na engrenagem.
- Rodada simulada mais rápida (o rufo inteiro ficou só para clássico e jogo que decide), bola parada na mão do árbitro, "Cota de TV" com nome próprio no extrato, proposta de patrocínio travada quando falta caixa para a multa.

## Testado nesta versão

Na candidata congelada, na madrugada de 26/12/2026 (WebGL por software, Chrome sem janela):

- `node tools/check-imports.mjs`: 309 arquivos, 0 erro. `tools/check-syntax.mjs` (lê como módulo, igual ao navegador): 309 arquivos, 0 erro.
- `node --test tests/`: 205 de 205.
- `node tools/check-saves.mjs`: 36 de 36 saves das versões antigas abrem, jogam uma rodada e viram a temporada.
- `node tools/camera-check.mjs`: 5.640 conferências da câmera, nenhuma reprovada, com o mesmo enquadramento da primeira volta. `node tools/prova-jogo.mjs`: nenhum erro de desfecho.
- Jogo de verdade com a cena 3D em 416×537 (dobrável fechado): título, carta, fundar o clube, cinco abas, Ajustes, partida inteira, fechar a rodada e relatório, sem erro de console e com o placar do cartão final igual ao da simulação; a página do caderno do pai abriu sozinha depois da primeira vitória; a folha Memória abre, troca as cinco abas e fecha.
- Abertura até as cinco abas, com a cena, em 390×844 e 932×640: sem erro de console.
- Partida em casa à noite, no temporal (Série C, estádio nível 4), com a cena: entrada, lances e sete gols até o intervalo, sem erro de console. O segundo tempo dessa partida não foi jogado.
- "Só o jogo" com a cena, numa partida inteira: recolhe o menu e a cena reenquadra no espaço que abriu; a barra pausa e solta o jogo; o intervalo e o apito final trazem o menu de volta, e o segundo tempo recolhe de novo sozinho; a sugestão do auxiliar também traz o menu.
- Estádio nível 6: a ficha da obra oferece o Templo com nome, descrição, custo e prazo, e debita certo; maquete e partida inteira em casa, à noite, no nível 6, com a cena e sem erro.
- "Dispensar" conferido em imagem na ficha e na pergunta do auxiliar; o jogador sai e o caixa não muda.
- Bola na mão: na bancada das cenas de corte, com a cena (entrada dos times, com o árbitro andando com a bola; cartão; apito final), a bola segura não girou em nenhum passo, e nas partidas jogadas toda leitura com a bola segura deu o mesmo giro. Antes do conserto ela girava em todos os quadros. Na cena do intervalo ninguém segura a bola.
- "Simular" medido dentro da página, do toque ao relatório: de 0,5 a 0,7 s sem a cena; com a cena por software, três quadros (1,3 s de dia, de 2 a 3 s de noite e no temporal, porque o quadro da noite custa o dobro nesta máquina).
- Pacote (`node tools/pack.mjs`): 357 arquivos, 7,9 MB; `CNAME`, `versao.json` e lista para uso sem internet conferidos; servido em `http://localhost` com o service worker ligado (348 arquivos guardados): fundar, simular duas rodadas e jogar uma partida inteira em 416×537, sem erro.
- Ponta a ponta pela interface (`tools/e2e.py`, 416×537, sem WebGL): 22 cenários; jogo novo, partida, temporada inteira, save, só o jogo, memória e aviso de save passam.

## Ainda não testado

- **Aparelho de verdade**: fluidez da cena (de noite e na chuva ela desenha mais), toques e arrastes, vinco do dobrável, Safari do iPhone, teclado do celular.
- **Save na nuvem** em uso real (só com `window.claude` simulado) e a narração pela voz do Claude.
- Som de verdade no alto-falante: o teste confere que toca, não se soa bem.
- Os lances decisivos e as vinte cenas de corte foram conferidos na bancada com o código da primeira volta (inclusive no nível 6); nesta volta só dentro das partidas jogadas.

## Pendências conhecidas

- Dois avisos ao mesmo tempo: o mais velho sobe para fora da tela e o "Desfazer" dele fica cortado (`css/glass.css`, `.toasts`).
- No dobrável fechado, o cartão do pré-jogo mostra só o ícone e a hora do jogo ("Em casa · 9h30"), em três linhas; o tempo por extenso aparece nas telas mais altas.
- Na Imprensa, em 416×537, a capa de jornal fica 4 px mais alta que a folha.
- Com a temporada encerrada, a proposta de patrocínio aparece com "Assinar" liberado e o comando recusa ("A temporada acabou").
- Vão no pacote, sem estarem ligados ao jogo: a proporção real do campo atrás de chave (`js/scene/scale.js`, `stadium-real-*`), o dia de jogo (`matchday-*`), a torcida de longe e os espetáculos (`crowd-far`, `crowd-show-*`), o mascote, a vitrine de patrocínio e o placar que aparece só nos gols. São da próxima volta.

## Como rodar, testar e publicar

```bash
python3 -m http.server 8000          # jogar em http://localhost:8000

node tools/check-imports.mjs          # ligação entre módulos
node --experimental-vm-modules --no-warnings tools/check-syntax.mjs js sw.js   # sintaxe, do jeito do navegador
tools/vez.sh node --test tests/       # regras (pela fila de trabalhos pesados)
node tools/check-saves.mjs            # saves antigos
cd tools && npm install && cd ..      # cópias locais das bibliotecas, uma vez
python3 tools/shot.py                 # print de celular e erros de console
python3 tools/e2e.py --size 416x537   # joga pela interface (docs/TESTES.md)
python3 tools/integ/fluxo.py          # o jogo de verdade com a cena, do título ao relatório

node tools/pack.mjs                   # monta e confere dist/
tools/publish-pages.sh --enviar       # publica dist/ no ramo gh-pages (o site muda em minutos)
```

Detalhes da hospedagem e de como voltar a uma versão anterior: `docs/HOSPEDAGEM.md`. Contrato entre simulação, cena e interface: `docs/CONTRATO.md`. Como se fecha uma candidata: `out/integracao/PASSAGEM.md` e `tools/integ/`.
