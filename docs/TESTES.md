# Testes de ponta a ponta

Dizem se o jogo está **jogável de verdade**: abrem o jogo no Chrome, jogam pela interface como uma pessoa e conferem, a cada passo, a tela, o console e o estado. As regras puras continuam em `node --test tests/`; aqui se testa o que acontece quando tudo está junto.

## Rodar

Nesta ordem, do mais rápido ao mais lento. Se um falhar, conserte antes de ir ao próximo:

```bash
node tools/check-imports.mjs                  # 1 s: import de arquivo ou nome que não existe (quebraria a página inteira)
node --test tests/                            # regras da simulação (tests/index.js carrega todas as suítes da pasta)
node tools/check-saves.mjs                    # 15 s: saves de todas as versões antigas, no Node
python3 tools/e2e.py --autoteste              # 1 min: o detector detecta? planta 11 defeitos e exige que todos sejam pegos
python3 tools/e2e.py                          # tudo, nos quatro tamanhos, sem WebGL
python3 tools/e2e.py partida save             # só estes cenários
python3 tools/e2e.py --size 416x537           # só um tamanho (pode repetir a opção)
python3 tools/e2e.py --gl --size 416x537      # com a cena 3D (WebGL por software: lento)
python3 tools/e2e.py clube financas partida --encadear   # na mesma página, um seguindo do outro
python3 tools/e2e.py --juntar liga            # soma ao relatório que já existe
python3 tools/e2e.py --lista                  # o que cada cenário faz
```

O `e2e.py` também roda o `check-imports` antes de tudo: com a ligação quebrada, nem abre a página e sai com 1.

Precisa do que `tools/shot.py` já usa: Python com Playwright e Pillow, o Chrome em `/usr/bin/google-chrome` e `cd tools && npm install`.

Código de saída: `0` tudo certo, `1` há falha confirmada, `2` o roteiro não rodou.

Opções úteis: `--calmo` (com "reduzir movimento" ligado no aparelho), `--devagar 2` (dobra os limites de tempo numa máquina cheia), `--sem-repetir` (sem segunda tentativa), `--saves todos` (o cenário `save` abre os 24 saves antigos em vez de 4), `--vivo` (serve a pasta do projeto direto), `--scale 2` (prints mais nítidos).

### `--fast` ou `--gl`

- **`--fast`** (padrão): o navegador diz que não tem WebGL e o jogo cai na reserva sem cena 3D. Testa regra, interface e save, depressa.
- **`--gl`**: com a cena. Testa também se ela desenha, se acompanha a janela ao dobrar e se as cenas de corte devolvem o controle. O WebGL é por software, a poucos quadros por segundo: **não serve para medir fluidez**, isso só o aparelho diz. O limite de 12 s que `js/main.js` dá para a cena carregar é esticado só na página de teste.

## O que cada cenário cobre

| Cenário | O que faz |
| --- | --- |
| `novo` | Título, carta do pai, erros do formulário (sem nome, cores iguais), fundação, chegada ao clube; desistir de outro novo jogo volta ao save; fundar e jogar com o armazenamento do navegador bloqueado e o nome no limite |
| `ajustes` | Som, volumes e as quatro divisões de tela (Automático, Celular, Dois painéis, Mesa) nas abas |
| `clube` | Folha de cada obra, Ver de perto e voltar, preço do ingresso, começar uma obra (o caixa cai exatamente o custo) |
| `financas` | Segmentos de Finanças; assinar patrocínio, contraproposta, mensalidade e campanha de sócios, negócios |
| `elenco` | Melhor time, trocar titular, cinco formações, tática, olheiro, capitão, treino, ficha, conversa, status, renovação, filtros; resolver um titular lesionado |
| `partida` | Preleção, jogo inteiro em 4×, pausa, troca, intervalo, fim, rodada fechada, relatório; e em 1× até o primeiro gol |
| `temporada` | Nove rodadas pela interface até virar a temporada; depois acesso, queda e título da divisão mais alta, cada um com a liga nova conferida. Só a segunda temporada depois do acesso é jogada pela simulação dentro da página (`sim.quickSim`) |
| `mercado` | Filtros, contratar, vender, recusar e aceitar proposta de outro clube, com o caixa conferido centavo a centavo |
| `liga` | Tabela na ordem da simulação, ficha de um rival e do clube, rodadas de ponta a ponta, olheiro e aplicar a sugestão |
| `save` | Recarregar na gestão, com a bola rolando, no intervalo e no apito final: o estado volta igual. Saves antigos abrem e jogam uma rodada |
| `nervoso` | Toque duplo em construir, contratar, simular, continuar e jogar: nada pode acontecer duas vezes; dilema cuja opção o caixa não paga |
| `dobra` | Vira entre 416×537, 932×640 e 640×880 em cada aba, com Finanças aberta, com a bola rolando, com a folha de troca, no intervalo e no relatório |
| `site` | O jogo servido por `python3 -m http.server`, na raiz e numa subpasta, sem `window.claude`: joga, salva, recarrega, todas as gravações do manifesto respondem 200, abre com o servidor desligado e joga com as gravações bloqueadas; exporta o progresso num aparelho e importa em outro (texto cortado é recusado) |
| `placar` | Placar só nos lances: entra no começo, no gol (com o autor) e no toque, sai sozinho; relatório em sequência; "Sempre visível" |
| `confusao` | Briga entre jogadores e confusão no apito final, forçadas na página pelas constantes de `js/sim/fight-data.js`: lances, tribunal, ganchos com motivo, onze para escalar e as rodadas seguintes até todos cumprirem |
| `vitrine` | Patrocínio: sem a cena, os cartões de sempre; com `--gl`, a câmera até a placa, comparar, negociar, assinar, recusar e fechar |
| `explorar` | Toca em tudo o que aparece nas abas e dentro das folhas, menos o que joga, vende ou apaga. Pega cartão novo que nenhum outro cenário conhece |

Cada cenário começa de um estado preparado na hora pela simulação atual (`tools/fixtures/preparar.mjs`) e não depende dos outros. Dilema que aparece no caminho é respondido, alternando as opções.

### O que se confere em todo passo

- **Console e página**: erro, exceção, arquivo que não carregou, pedido a endereço externo; e os erros que o jogo engole e só comenta (`Consulta … falhou`, `Tela … indisponível`).
- **Toque**: todo botão visível é trazido para a tela pelas rolagens que uma pessoa consegue usar, e precisa caber na janela e receber o toque no centro. Alvo que pega menos de 32 px vira aviso.
- **Rolagem de lado**: na página, no painel e nas folhas, com o elemento culpado.
- **Texto**: `undefined`, `NaN`, `null` ou `[object` na tela ou nos rótulos; texto que passa da janela ou não cabe no botão vira aviso.
- **Estado** (`tools/fixtures/varredura.mjs`): número não finito, `undefined`, item repetido em lista, titular fora do elenco, tabela inconsistente, placar diferente dos gols, semana que não fecha. O caixa do topo tem que bater com o estado, e o save do aparelho com a memória.
- **Tempo** do passo, em milissegundos.

## Ler o resultado

Tudo em `out/e2e/` (fora do git):

- `relatorio.json`: `resumo` no topo e uma entrada em `rodadas` por cenário, tamanho e modo. Em cada passo, `falhas` derrubam o teste e `avisos` não. `versao` é a impressão digital do código testado: compare antes de culpar alguém por algo já corrigido.
- `<cenario>-<tamanho>-<modo>.jpg`: folha de contato, um quadro por passo, vermelho onde falhou.
- `falhas/`: o print inteiro de cada passo que falhou.
- `DEFEITOS.md`: a lista escrita à mão, com passos para repetir, print e arquivo suspeito.

Quando algo falha, o cenário roda de novo do zero. O que se repete é **falha**. O que some na segunda vez vira aviso `instável`, a não ser que seja erro de console, de página, de estado ou texto quebrado: esses contam mesmo aparecendo uma vez só.

Antes de abrir um defeito, veja se não é edição pela metade (rode de novo dez minutos depois) nem o roteiro (o print mostra a tela certa, mas o seletor mudou).

## Saves antigos

`tools/fixtures/saves/` guarda saves feitos **pelo código de cada versão antiga**, extraído do histórico do git para uma pasta fora do projeto, no formato de `js/save.js`:

- versões: `v1.0` (1805d9f), `v1.1-lances` (8efb897, igual a 6f62e0f) e `v1.1-ligas` (9b5a70b, igual a 86aa207);
- situações: jogo novo, meio da temporada, depois de um acesso, com a bola rolando, no intervalo, temporada encerrada, dilema pendente e clube endividado.

`check-saves.mjs` carrega cada um pelo `js/save.js` real, passa por `sim.migrate`, faz as consultas das telas, joga uma rodada lance a lance, grava, relê e segue até a temporada seguinte. Cobre também `tests/saves/antigos.json`.

**Antes de publicar uma versão nova**, guarde um save dela para o futuro:

```bash
node tools/fixtures/gerar.mjs --atual v1.5
```

## O que este teste não vê

Fluidez, calor e bateria no aparelho; som que soa ruim; arrasto com o dedo (alça do painel e fechar a folha puxando); o vinco e a postura informados pelo Z Fold (o Chrome sem janela não simula); teclado do celular; Safari; save na nuvem. E se o jogo é bom.
