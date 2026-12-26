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
python3 tools/medir.py partida --estado out/chuva.json --nivel 5 --quadros 24 --passos 2 --ritmos 1
python3 tools/medir.py partida --estado out/chuva.json --nivel 6 --quadros 24 --passos 2 --ritmos 1
python3 tools/medir.py vazamento --estado out/inicio.json --partidas 10
```

Use `--json out/medida.json` para guardar cada execução. Em partida, `--perfil` acrescenta duas passagens caras, uma para funções e outra para alocações. As outras medidas continuam disponíveis sem esses perfis.

## Como interpretar

- Abertura conta CPU acumulada da linha principal, bytes e requisições concluídas ao aparecer o botão inicial e depois de carregar a maquete. A rede local pode terminar outros pedidos enquanto isso. A contagem na primeira tela varia com a ordem das respostas.
- Menus percorre Elenco, Jogo, Liga, Mercado e Clube. O total inclui o fundo animado e o trabalho da interface na janela de medição. A coluna “até 1º” mede CPU até a primeira pintura confirmada. Não equivale ao tempo de relógio entre o toque e a resposta.
- Partida usa passos de 1/60 s em um alvo de 64 × 82. Isso ajuda a separar custo de processador e quantidade de geometria. Não representa os pixels do Fold, o consumo da GPU nem a taxa de quadros nele. Compare planos de câmera semelhantes e repita amostras curtas antes de tirar conclusões sobre CPU.
- Vazamento repete a mesma rodada no mesmo renderizador. A simulação percorre todos os eventos e a cena desenha entrada, intervalo, fim e volta ao clube. Cada linha mostra a memória após coleta de lixo. A primeira partida aquece o motor. Contagens constantes de recursos não excluem retenção na memória JavaScript.

## O que fica em cena

O título prepara primeiro a maquete. Depois de dois quadros começa o carregamento da transmissão. Tocar em Continuar durante o carregamento aproveita a mesma solicitação. A vitrine já era carregada sob demanda. O pacote para uso sem internet continua incluindo tudo.

Na partida, trechos da cidade e grupos da torcida inteiramente fora da câmera deixam de entrar no desenho. Os limites têm folga para bandeiras, gestos e vento. Os torcedores mantêm seus índices originais para a animação. Ao voltar ao clube a cidade recupera a malha inteira, inclusive para projetar a sombra de perto. A cidade precisa manter os índices originais em memória para isso.

A lotação continua vindo da simulação. A chuva, os refletores, os letreiros e o mapa de sombras mantêm o detalhe escolhido. O círculo de interesse da câmera baixa preserva as sombras dos elementos próximos. O critério de nitidez está em [DEFINICAO.md](DEFINICAO.md).

## Comparação no navegador

Chromium 149, SwiftShader, Linux, tela de 416 × 537 e densidade 1. Estádios com chuva à noite e ritmo 1×. Os menus e a partida usaram composição por software nas duas árvores. Os resultados incluem variação da carga de outros processos.

| Medida | main d709a8c | Proposta |
| --- | ---: | ---: |
| Título, CPU em ms | 436,2 | 275,0 |
| Título, pedidos completos | 160 | 198 |
| Título, bytes recebidos | 3.005.039 | 4.384.388 |
| Maquete, CPU em ms | 1.521,6 | 813,2 |
| Maquete, pedidos completos | 338 | 280 |
| Maquete, bytes recebidos | 7.215.851 | 6.157.785 |
| Estádio 5, ms de CPU por quadro | 6,46 | 8,16 |
| Estádio 5, ms de CPU no percentil 95 | 6,77 | 9,42 |
| Estádio 5, triângulos | 291.176 | 211.005 |
| Estádio 5, chamadas | 52 | 52 |
| Estádio 5, sombras refeitas | 0 | 0 |
| Estádio 6, ms de CPU por quadro | 8,73 | 10,83 |
| Estádio 6, ms de CPU no percentil 95 | 11,43 | 13,69 |
| Estádio 6, triângulos | 294.055 | 210.534 |
| Estádio 6, chamadas | 54 | 54 |
| Estádio 6, sombras refeitas | 0 | 0 |
| Clube, primeira volta, CPU até pintar em ms | 11,30 | 16,57 |
| Clube, primeira volta, CPU total em ms | 13,95 | 31,06 |
| Clube, mediana, CPU até pintar em ms | 17,46 | 12,99 |
| Clube, mediana, CPU total em ms | 27,77 | 28,98 |
| Elenco, CPU até pintar em ms | 19,08 | 10,52 |
| Elenco, CPU total em ms | 19,99 | 21,02 |
| Jogo, CPU até pintar em ms | 17,40 | 12,58 |
| Jogo, CPU total em ms | 21,06 | 26,49 |
| Liga, CPU até pintar em ms | 13,47 | 16,12 |
| Liga, CPU total em ms | 24,49 | 30,84 |
| Mercado, CPU até pintar em ms | 15,53 | 11,29 |
| Mercado, CPU total em ms | 22,80 | 22,01 |
| Geometrias, 1ª → 10ª | 82 → 82 | 84 → 84 |
| Texturas, 1ª → 10ª | 42 → 42 | 42 → 42 |
| Programas, 1ª → 10ª | 44 → 44 | 48 → 48 |
| Memória JS em MB, 1ª → 10ª | 27,85 → 31,01 | 28,26 → 31,62 |
| Buffers em MB, 1ª → 10ª | 79,81 → 78,76 | 84,21 → 83,91 |
| Nós do documento, 1ª → 10ª | 957 → 957 | 957 → 957 |
| Ouvintes, 1ª → 10ª | 138 → 137 | 137 → 137 |

### Leitura dos resultados

A maquete consumiu 46,6% menos CPU na abertura. Até esse ponto chegaram 58 requisições a menos e aproximadamente 1,06 MB a menos. A fotografia anterior, no instante em que o título aparece, registrou mais bytes na proposta. O carregamento da transmissão foi adiado e continua necessário durante a sessão.

No estádio 5 a mediana de triângulos caiu 27,5%. No 6 caiu 28,4%. O custo médio de CPU subiu nos dois. O recorte verifica caixas e esferas, reordena atributos e pode enviar novos índices à placa a cada mudança de plano. São 24 quadros por cenário, insuficientes para separar esse custo da compilação e da coleta de lixo. Nenhuma das amostras refez o mapa de sombras. Ainda é preciso medir o passo de um plano alto para um baixo, além do tempo de GPU e da temperatura no Fold.

Da primeira à décima partida as contagens de geometria e textura ficaram estáveis. A memória JavaScript cresceu nas duas versões. A coleta forçada sozinha não distingue caches aquecidos de objetos retidos. Para concluir a investigação, compare os objetos ainda alcançáveis logo após o relatório e após várias voltas ao clube.

As duas escalas tiveram o mesmo resultado da base na verificação de câmera. Na clássica foram 5.660 verificações sem falha. Na real, 52 falhas em 5.625 verificações (42 em 1c e 10 em 2f). Os limites permaneceram iguais. Nas imagens de nível 6, as posições dos atletas variam entre execuções. Confira a arquibancada, as faixas, o gramado e os limites da câmera.
