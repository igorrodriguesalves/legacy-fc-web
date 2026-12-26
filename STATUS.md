# Legacy FC Web — status

Atualizado em 26/12/2026. A versão instalada aparece em Ajustes, com a hora de Brasília. O arquivo [versao.json](https://legacyfc.rodriguesengsoftware.com/versao.json) identifica o pacote servido pelo domínio.

## Melhorias para o beta

- **Onda 9**. A maquete abre antes da transmissão. A câmera reaproveita o recorte da cidade e a nitidez automática pode recuperar o último ajuste estável. Consulte as [medições e limites](docs/DESEMPENHO.md).
- **Onda 10**. O gramado em Ultra distingue as faixas de corte, folhas e marcas de uso. À noite, as posições dos refletores orientam os reflexos na chuva. [Comparação](docs/evidencias/10-estadio.webp).
- **Onda 11**. Os closes em Ultra usam os traços do [retrato](docs/ROSTOS.md). Há ajustes de expressão, cabelo e uniforme, além da correção das orelhas e dos dedos em todos os níveis. [Rostos](docs/evidencias/11-rostos.webp) e [uniformes](docs/evidencias/11-uniformes.webp).

## Onde jogar

- **Site**: https://legacyfc.rodriguesengsoftware.com (ramo `gh-pages`, GitHub Pages). Instalável no celular, abre sem internet, progresso no aparelho.
- **Pacote sem domínio**. Use `node tools/pack.mjs --sem-dominio` para gerar o pacote.

Levar o progresso de um para o outro: Ajustes, Exportar e Importar progresso (`docs/HOSPEDAGEM.md`).

## O que a versão 2 tem

- **Escada**: Várzea (8 times), Estadual (10), Série D (12), Série C (14), Série B (16) e Série A (18), em turno e returno, com acesso e queda.
- **Simulação** (`js/sim/`): partida por lances com narração e arbitragem; escalação, tática, trocas e auxiliar que troca sozinho; contratos, humor, entrosamento, conversa com jogador e com o grupo, rodízio e comissão técnica; finanças com extrato semanal; 7 obras com níveis; mercado e propostas; patrocínios, sócios e negócios do clube; mundo vivo (dilemas, organizada, tribunal, rodada ao vivo); imprensa (veículos, coletiva, transmissão de TV).
- **Cena 3D** (`js/scene/`): maquete do clube e da cidade, estádios por nível e estilo, torcida, jogadores articulados, diretor de jogo com câmera de transmissão, lances decisivos vistos de dentro do campo e cenas de corte (entrada, gol, substituição, cartão, atendimento, intervalo, apito final, festa).
- **Interface** (`js/ui/`, `css/`): Liquid Glass; celular em pé, dobrável aberto e fechado, e computador com teclado e mouse; tutorial do auxiliar e manual; rostos dos jogadores. No ramo astra/computador a coluna fica estável nas cinco abas. Elenco e Mercado têm ficha lateral, e o placar reúne os mais cansados, a tabela ao vivo e os outros jogos da rodada.
- **Som** (`js/audio/`, `assets/audio/`): torcida gravada, bola, vinhetas e narração de rádio. A proposta de som das cenas novas liga os ritos, a rua, os anúncios, as assinaturas e a confusão em campo. A bancada tem 26 sequências de verificação. A escuta em aparelho físico continua pendente.
- **Save e site** (`js/save.js`, `js/pwa.js`, `sw.js`): cópias de segurança, exportar e importar, recuperação de save que não abre, aplicativo instalável com atualização avisada.

### Quarta volta

As verificações da quarta volta estão em [Revisão](docs/REVISAO.md) e [Estádio vivo](docs/ESTADIO-VIVO.md).

- **Rua em dia de jogo** (`js/scene/street*.js`): chegada da torcida, ônibus, catraca e saída; cena da queda. Ligada na partida. A maquete acompanha a semana do clube. O pós-jogo reserva tempo para a saída e respeita o movimento reduzido. Veja docs/RUA.md.
- **Mascote e beira do campo viva** (`js/scene/mascot*.js`, `js/scene/sideline*.js`): 14 atores na beira, treinadores que reagem ao placar, parada para hidratação. Ligados na partida. No CT, o mascote treina a dança e posa com a criançada. A ficha fica em Memória, na aba História. A TV reserva os lances decisivos e acompanha o tropeço. Consulte docs/BEIRA.md.
- **Medidor de desempenho** (`js/ui/medidor.js`): `?medidor=1` no endereço ou toque longo na engrenagem; `tools/medir.py` mede daqui.
- **Clima na proporção real, discos na câmera tática e replay de beira de campo** (`js/scene/sky*.js`, `director/tv*.js`): prontos.
- **Leitura do jogo** no relatório da rodada (`gameReading`), adversário machucado que sai de verdade, `matchFate` (o que a última rodada decidiu) e uma passada nos textos.

### Novo na terceira volta

- **Partida em proporção real** (`js/scene/scale.js`, `docs/ESCALA.md`): campo de 105 × 68 m, estádios dos sete portes em metros, torcida em massa. É o padrão. Em Ajustes → Tela → Proporção do campo dá para voltar à Clássica; a troca recarrega o jogo e não mexe no save. A maquete do clube continua a mesma.
- **Placar só nos lances** (`js/ui/screens/scorebug.js`): entra no começo, no gol, na expulsão, no intervalo e no fim, e some; um toque no campo chama. Ajustes → Tela tem "Sempre visível".
- **Intervalo e apito final** (`js/scene/matchday*.js`, `docs/DIA-DE-JOGO.md`): os times descem o túnel, o campo fica vazio com o painel aberto e eles voltam para o 2º tempo; cerimônia de título e de acesso.
- **Relatório da rodada em sequência**, **contratação como cena**, **letra do canto** (`roundup.js`, `signing.js`, `chant.js`) e rosto de quem fez o gol na lista de lances.
- **Vitrine de patrocínio** (`js/ui/screens/vitrine.js`, `js/scene/showcase.js`, `docs/VITRINE.md`): a câmera voa até a placa ou a camisa, com a marca aplicada. Sem a cena 3D, valem os cartões de sempre.
- **Briga entre jogadores e confusão no apito final** (`js/sim/fights.js`, `js/sim/bans.js`): expulsões, suspensão com motivo, decisão, tribunal e imprensa. Os ganchos da confusão não deixam o elenco com menos de 13 em condições de jogo (11 na briga de dois); o que passar disso cumpre depois. Briga de torcida em cerca de um clássico em cada cinco.
- **Nitidez** da cena (`js/scene/quality.js`, `docs/DEFINICAO.md`): usa a densidade cheia da tela e baixa sozinha se ficar lento.

### Novo na segunda volta

- **Hora e clima do jogo** (`js/sim/weather.js`, `js/scene/sky*.js`, `docs/CLIMA.md`): cada partida tem horário e tempo (sol, nublado, chuva fina, chuva forte, temporal, neblina, calorão); a cena acompanha com céu, refletores, chuva e torcida de capa; o pré-jogo, o placar e o relatório dizem a hora. É só sabor: não muda resultado, público nem dinheiro. A maquete do clube nasce de tarde; em Ajustes → Tela dá para pedir manhã, noite ou o relógio do aparelho.
- **Memória do clube** (`js/sim/history.js`, `js/ui/screens/legacy.js`, `docs/LEGADO.md`): linha do tempo, troféus, ídolos, recordes e o caderno do pai, com páginas que se abrem em dias marcantes (a primeira vitória, o primeiro clássico, a primeira obra…).
- **Estádio de 100 mil (nível 6, "Templo")** liberado: obra de R$ 180 milhões e 30 semanas, só na Série A e com o nível 5 pronto.
- **"Só o jogo"** na partida: recolhe o menu e deixa o campo na tela toda, com uma barra mínima (pausa, velocidade, Menu). Intervalo, apito final, folhas e sugestão do auxiliar trazem o menu de volta.
- **Quem chega sem clube** não tem valor de revenda na temporada em que chega: a ficha diz "Sem valor de revenda nesta temporada" e o botão vira "Dispensar".
- **Aviso de que o aparelho não está salvando** não tapa mais o painel: recolhe no X e vira um ponto vermelho na engrenagem.
- Rodada simulada mais rápida (o rufo inteiro ficou só para clássico e jogo que decide), bola parada na mão do árbitro, "Cota de TV" com nome próprio no extrato, proposta de patrocínio travada quando falta caixa para a multa.

## Histórico da candidata anterior à revisão

Na candidata congelada, na manhã de 26/12/2026 (WebGL por software, Chrome sem janela):

- `node --test tests/`: **331 de 331**. O "205 de 205" das duas primeiras voltas não era a bateria inteira: `tests/index.js` tinha uma lista à mão com 14 das 24 suítes. Agora ele carrega todas.
- `check-imports` e `check-syntax`: 326 arquivos, 0 erro.
- **Saves da versão que estava no ar** (`97a68c9`): 60 gerados com o código dela, em meio de temporada, 1º tempo, intervalo, 2º tempo e apito, da Várzea à Série D. Todos abrem, jogam a rodada e viram a temporada. Cinco ficaram em `tools/fixtures/saves/v2.0--*` e foram jogados até o fim da rodada pela interface. `check-saves` completo: 41 de 41.
- `camera-check`: proporção clássica, 5.660 conferências, 0 reprovada; real, 5.625, com 53 desvios conhecidos (ver Pendências).
- `prova-jogo` nas duas proporções, nenhum erro de desfecho; `prova-confusao` nas duas, 1.584 cenas cada, 0 erro; `prova-escala`, certo (medidos na pasta de trabalho, antes da foto).
- Com a cena 3D, partidas inteiras em 2×, com intervalo, volta e fechamento da rodada:
  - 416×537, chuva forte, "só o jogo", caderno do pai, Memória e Simular: 6 a 1;
  - 932×640 com briga e confusão de 9 expulsos forçadas: 3 a 1;
  - 416×537 à noite, no temporal, Série C, estádio nível 4: 5 a 0;
  - um save da versão no ar, aberto aos 69 minutos e jogado até fechar a rodada: 0 a 0.
  - Em todas, sem erro de console e com o placar do cartão final igual ao da simulação. Nas duas últimas, medida quadro a quadro, a bola segura não girou.
- Vitrine de patrocínio, contratação e troca de proporção (Real, Clássica e de volta, com o save intacto), com a cena em 416×537.
- Pela interface, sem a cena, em 416×537 (`tools/e2e.py`): save, briga e confusão (até 20 expulsos: onze para escalar na rodada seguinte e todos os ganchos cumpridos), placar nos lances, só o jogo e mercado.
- Pacote (`node tools/pack.mjs`): 374 arquivos, 8,2 MB; `CNAME`, `versao.json` e lista para uso sem internet conferidos.

## Ainda não testado

- **Aparelho de verdade**: fluidez da partida em proporção real e da nitidez cheia, calor, bateria, toques e arrastes, vinco do dobrável, Safari do iPhone.
- **Save na nuvem** em uso real e a narração pela voz do Claude.
- Som no alto-falante: o teste confere que toca, não se soa bem.
- Cerimônias de título e de acesso dentro de uma partida jogada no navegador com a cena.

## Beta de 26/12/2026

O [relatório visual](docs/ESTADIO-VIVO.md) traz a iluminação da transmissão, as 19 finalizações, as reações por setor, o teste de atualização sem rede e um roteiro para os quatro participantes do beta. A [auditoria da evolução](docs/EVOLUCAO.md) registra o bônus da academia, a reposição de vagas na virada e o aviso de prazo no Mercado. A mentoria segue o calendário de treino.

## Pendências conhecidas

A revisão de 26/12 está em [docs/REVISAO.md](docs/REVISAO.md), com as oito pendências, três temporadas, seis partidas completas, 32 cenários de interface e a conferência em 416 × 537, 932 × 640 e 1280 × 800. A qualidade Ultra é manual. Faltam a medição no celular físico e a audição no aparelho.

As que têm dono estão nos cartões de `docs/tarefas/`.

- **`camera-check` na proporção real acusa 52 desvios nesta revisão**, e os limites da prova ficaram como estavam: 42 de `1c` (boneco maior em tela estreita, então cabe menos campo) e 10 de `2f` (boneco a 0,88 a 0,90 do nível 1 com a bola na ponta de lá, para o gol caber no quadro). Número acima desses é regressão.
- No dobrável fechado, o cartão do pré-jogo mostra só o ícone e a hora do jogo; o tempo por extenso aparece nas telas mais altas e no placar do pontapé inicial.
- Arquivos no pacote sem uso no jogo: `crowd-show-night.js`, `crowd-show-seats.js`.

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
