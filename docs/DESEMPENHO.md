# Desempenho da maquete e da transmissão

## Medir no aparelho

Abra o jogo com `?medidor=1` ou segure a engrenagem. Na mesma partida, experimente o painel aberto e “Só o jogo” e anote o ritmo. Use “Copiar números” depois de alguns minutos em cada postura. Ao comparar versões, use o mesmo save exportado, brilho, modo de energia e nível gráfico. Repita com o aparelho já quente. O alvo é 60 quadros por segundo, sem períodos prolongados abaixo de 45. Só o aparelho confirma fluidez, temperatura e consumo.

## Reproduzir em Chromium

Na raiz do projeto, com as duas bibliotecas locais de `tools/` e Playwright instalados, aponte `CHROME` para o navegador se ele não estiver no caminho padrão. Use a mesma máquina e o mesmo navegador nas duas árvores. Passe `--raiz CAMINHO` para medir a versão anterior com o mesmo medidor. O diretório indicado também precisa de `tools/node_modules`.

```bash
mkdir -p out
node tools/fixtures/preparar.mjs inicio > out/inicio.json
node tools/integ/estado-ceu.mjs . 4 > out/chuva.json
python3 tools/medir.py abertura --estado out/inicio.json
python3 tools/medir.py menus --estado out/inicio.json --cena --voltas 3
python3 tools/medir.py partida --estado out/chuva.json --nivel 5 --quadros 36 --passos 2 --ritmos 1
python3 tools/medir.py partida --estado out/chuva.json --nivel 6 --quadros 36 --passos 2 --ritmos 1
python3 tools/medir.py vazamento --estado out/inicio.json --partidas 10
```

Use `--json out/medida.json` para guardar cada execução. Em partida, `--perfil` acrescenta duas passagens caras, uma para funções e outra para alocações. As outras medidas continuam disponíveis sem esses perfis.

## Como interpretar

- Abertura conta CPU acumulada da linha principal, bytes e requisições concluídas ao aparecer o botão inicial e depois de carregar a maquete. A rede local pode terminar outros pedidos enquanto isso. A contagem na primeira tela varia com a ordem das respostas.
- Menus percorre Elenco, Jogo, Liga, Mercado e Clube. O total inclui o fundo animado e o trabalho da interface na janela de medição. A coluna “até 1º” mede CPU até a primeira pintura confirmada. Não equivale ao tempo de relógio entre o toque e a resposta.
- Partida usa passos de 1/60 s em um alvo de 64 × 82. Isso ajuda a separar custo de processador e quantidade de geometria. Não representa os pixels do Fold, o consumo da GPU nem a taxa de quadros nele. Compare planos de câmera semelhantes e repita amostras curtas antes de tirar conclusões sobre CPU.
- Vazamento simula a mesma rodada dez vezes no mesmo renderizador. A cena desenha entrada, intervalo, fim e volta ao clube. Os dados usam coleta forçada de lixo. Uma contagem constante de recursos WebGL não descarta retenção de objetos em JavaScript.

## Onda 9

A referência é a `main` em `d7b651f`, com Chromium 143 e SwiftShader. Os tempos variam com a compilação, a coleta e a carga desta máquina. Na primeira tentativa, o PR #1 reorganizava os atributos de várias camadas de torcida a cada mudança de enquadramento. Isso reduzia triângulos, mas o custo de CPU havia aumentado. Esta versão preserva a ordem e os dados de toda a torcida.

Antes de desenhar, a cena transforma os planos da câmera para o espaço da cidade. Cada grupo de 96 triângulos consecutivos tem uma caixa com folga para vento e movimento. Enquanto a variação máxima de distância aos seis planos couber nessa folga, continua valendo o mesmo recorte. Ao sair dessa margem, a câmera testa as caixas de novo e só reenvia o índice se o conjunto de blocos mudar. Ao voltar ao clube, restaura o índice completo para a maquete e o mapa de sombra.

Em `node tools/prova-recorte.mjs` (Node 22.15 ou mais recente), 500 posições de câmera sobre uma grade de 441 grupos deram 220.500 conferências. Os 40.230 casos visíveis foram mantidos e os 400 movimentos pequenos dispensaram o reenvio do índice. O retorno à maquete restaurou todos os índices na ordem inicial.

### Abertura e menus

| Medida | Antes | Onda 9 |
| --- | ---: | ---: |
| CPU acumulada no título | 534,3 ms | 430,3 ms |
| CPU acumulada na maquete | 2.020,9 ms | 859,4 ms |
| Arquivos até a maquete | 333 | 272 |
| Bytes até a maquete | 7.160.838 | 5.992.967 |
| CPU em Elenco | 85 ms | 56 ms |
| CPU em Jogo | 63 ms | 62 ms |
| CPU em Liga | 33 ms | 54 ms |
| CPU em Mercado | 40 ms | 68 ms |
| CPU em Clube | 106 ms | 103 ms |
| CPU da primeira abertura de Clube | 106 ms | 165 ms |

O título monta primeiro a maquete e inicia a transmissão após duas pinturas. Um toque imediato em Continuar aproveita o mesmo carregamento. O pacote offline mantém os arquivos da transmissão. A economia de CPU até a maquete foi de 57,5%. O trabalho restante continua necessário ao entrar no clube.

A tabela de menus usa a mediana de três voltas depois da primeira. O custo inclui os desenhos 3D que couberam na janela de cada troca. O navegador por software não confirmou a primeira pintura de todas as abas. A coluna de tempo até essa pintura, quando ausente, não representa latência zero. O alvo de reduzir pela metade o custo de Clube segue aberto. Houve aumento em Liga, Mercado e na primeira entrada em Clube nesta amostra.

### Enquadramento e partidas

Na escala clássica passaram as 5.660 verificações de câmera. Na real, 52 de 5.625 continuaram fora da faixa, como na base (42 de 1c e 10 de 2f). Os limites não mudaram. As partidas completas em 4× foram acompanhadas em passos fixos no navegador, com coleta de imagens no clube, no primeiro e segundo tempos e no apito final. O placar visual coincidiu com a simulação.

- [416 × 537, Várzea, 0 a 2](evidencias/9-416.webp)
- [932 × 640, chuva à noite, 6 a 0](evidencias/9-932.webp)
- [1280 × 800, chuva à noite, 6 a 0](evidencias/9-1280.webp)

### Comparação com o mesmo plano

O teste em `tools/medir-plano.py` usa a escala real, câmera de TV, estádio cheio e a semente fixa de `dev/escala.html`. O alvo de 104 × 134 isola parte do custo da CPU. A medição usa o relógio de CPU da linha principal do navegador via CDP e a mediana dos lotes de 12 quadros. Cada quadro avança 1/30 de segundo da cena. Inverta a ordem das pastas na repetição para distribuir o efeito de aquecimento.

```bash
python3 tools/medir-plano.py ../base .
SUSTENTADO=1 python3 tools/medir-plano.py . ../base
```

A primeira sondagem teve 43 a 44 chamadas na base e 50 a 52 na candidata. No nível 5 houve 8,00 e 6,51 ms de CPU por quadro, respectivamente. No nível 6 houve 7,56 e 7,18 ms. Como o céu e a cidade ainda podiam estar carregando, essa comparação inicial é inconclusiva. A ferramenta passou a aguardar esses módulos e a confirmar a chuva antes de medir. A rodada curta aquece por 24 quadros e mede 96. A sustentada aquece por 96 e mede 192.

### Memória após a coleta

| Recurso da 1ª à 10ª partida | Antes | Onda 9 |
| --- | ---: | ---: |
| Geometrias | 82 → 82 | 85 → 85 |
| Texturas | 41 → 41 | 42 → 42 |
| Programas WebGL | 48 → 48 | 50 → 50 |
| Memória JavaScript em MB | 27,62 → 31,21 | 28,53 → 32,11 |
| Buffers em MB | 82,17 → 81,50 | 86,72 → 86,12 |
| Nós da página | 957 → 957 | 1.930 → 1.930 |
| Ouvintes | 146 → 144 | 176 → 176 |

As contagens iniciais foram maiores na candidata e ficaram estáveis ao repetir a mesma rodada. O aumento de memória JavaScript foi semelhante nas duas versões. Para distinguir caches de retenção é preciso examinar os objetos que ficaram alcançáveis. A medição não prova ausência de vazamento.

### Ensaio curto após a carga do cenário

| Estádio | CPU antes | CPU agora | Triângulos antes | Triângulos agora |
| --- | ---: | ---: | ---: | ---: |
| 5 | 6,50 ms | 9,35 ms | 225.596 | 149.407 |
| 6 | 7,05 ms | 6,25 ms | 245.365 | 160.434 |

O ensaio curto com chuva confirmada reduziu a geometria nos dois estádios, mas registrou mais CPU no nível 5. No nível 5, os lotes da candidata variaram de 6,58 a 23,89 ms. O tempo de CPU ainda precisa de comparação sustentada. O PR #1 segue separado. Não há confirmação de 60 FPS no aparelho.
