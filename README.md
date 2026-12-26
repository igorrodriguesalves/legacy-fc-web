# Legacy FC Web

Jogo indie de gerenciamento de futebol brasileiro, no navegador. Seu pai foi um craque e deixou um terreno e um dinheiro. Você funda o clube, joga a várzea, constrói o centro de treinamento em volta do estádio e sobe a escada inteira:

**Várzea → Estadual → Série D → Série C → Série B → Série A**

Feito com Three.js e JavaScript puro, sem etapa de build. Tudo no jogo é fictício: clubes, jogadores, campeonatos e marcas.

## Onde jogar

- **Site**: https://legacyfc.rodriguesengsoftware.com. Dá para instalar no celular e abrir sem internet. O progresso fica no aparelho.
- **Artefato do Claude**: o mesmo jogo, com o progresso também na nuvem.

Instalar, levar o progresso de um lugar para o outro e publicar uma versão nova: `docs/HOSPEDAGEM.md`.

## Jogar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Precisa de internet na primeira carga, porque o Three.js e os ícones vêm da CDN.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `js/sim/` | Regras: ligas, partida por lances, finanças, obras, mercado, gestão do elenco, brigas e suspensões, comercial, mundo vivo, imprensa, hora e clima do jogo, memória do clube |
| `js/scene/` | Maquete 3D: clube, cidade, estádios, torcida, jogadores, lances e cenas de corte |
| `js/ui/` | Interface Liquid Glass: abas, telas, folhas, tutorial e componentes |
| `js/audio/` | Som: torcida, bola, vinhetas e narração de rádio |
| `js/save.js` | Save no aparelho e na nuvem, cópias de segurança, exportar e importar |
| `js/pwa.js`, `sw.js` | Jogo instalável e sem internet (só no site) |
| `css/` | Sistema visual |
| `assets/audio/` | Gravações usadas pelo som (créditos em `docs/CREDITOS.md`) |
| `dev/` | Bancadas de teste da cena, do som e das telas. Não vão ao ar |
| `tests/` | Testes da simulação e simulações em lote para balanceamento |
| `tools/` | Empacotador, publicação, conferências e testes no Chrome sem janela |
| `docs/` | `CONTRATO.md` (estado do jogo e APIs entre as partes), `HOSPEDAGEM.md`, `TESTES.md`, `UX.md` e os guias de cada área |

## Testes

Do mais rápido ao mais lento:

```bash
node tools/check-imports.mjs    # ligação entre os módulos: arquivo ou nome importado que não existe
node --experimental-vm-modules --no-warnings tools/check-syntax.mjs js sw.js   # sintaxe, lida como o navegador lê
node --test tests/              # regras da simulação (tests/index.js carrega todas as suítes da pasta)
node tools/check-saves.mjs      # saves das versões antigas abrem e jogam na versão atual
node tests/batch.mjs            # balanceamento em lote
cd tools && npm install && cd ..
python3 tools/shot.py           # print em tela de celular e erros de console (pede Python com Playwright e o Chrome)
python3 tools/e2e.py            # joga pela interface, do título à virada de temporada (docs/TESTES.md)
python3 tools/integ/fluxo.py    # o jogo de verdade com a cena 3D, do título ao relatório da rodada, com prints
```

Em máquina dividida com outros trabalhos, rode o que é pesado pela fila: `tools/vez.sh node --test tests/`. Os testes com navegador já esperam a vez sozinhos (`tools/fila.py`: no máximo três navegadores abertos, por ordem de chegada; quem está fechando uma publicação roda com `FILA_PRIO=publicar`). Os roteiros de quem fecha uma versão ficam em `tools/integ/`.

## Publicar

```bash
node tools/pack.mjs               # monta e confere dist/, só o que vai ao ar
tools/publish-pages.sh            # prepara o ramo gh-pages, sem enviar
tools/publish-pages.sh --enviar   # prepara e envia: o site muda em alguns minutos
```

Nunca publique copiando arquivos à mão: sem o empacotador, quem instalou o jogo não recebe a versão nova.

## Origem

Sucessor web do protótipo em Unity `legacy-fc`. Daquele projeto vieram os jogadores iniciais, os times da várzea, os níveis do estádio e as probabilidades do motor de partida.
