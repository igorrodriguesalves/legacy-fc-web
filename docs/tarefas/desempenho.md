# Tarefa: desempenho no celular

É o maior risco do jogo hoje: nada foi medido num aparelho de verdade. Aqui só houve Chrome sem placa de vídeo. A partida passou para a proporção real (campo de 105 × 68 m, estádio de até 100 mil lugares) e a cena passou a usar a densidade cheia da tela, então o Fold aberto desenha 4,53 milhões de pontos por quadro.

**Meta:** partida lisa no Galaxy Z Fold8 (60 quadros por segundo, nunca abaixo de 45 por muito tempo) e trocas de aba que respondem na hora, sem o aparelho esquentar à toa.

## Leia antes
`docs/DEFINICAO.md` (nitidez e a regra do automático), `docs/ESCALA.md` (seções do estádio e da torcida), `docs/CLIMA.md` seção 6 (custo).

## O que já existe
- **Medidor** (`js/ui/medidor.js`): abre com `?medidor=1` no endereço ou com um toque longo na engrenagem. Mostra quadros por segundo, tempo da placa, nitidez, chamadas, triângulos, toques e travas, e o botão "Copiar números" junta tudo por lugar (aba, partida no estádio tal, ritmo). Fora disso não custa nada: só é baixado quando pedido.
- **`tools/medir.py`**: mede tempo de processador por troca de aba, por quadro da partida, na abertura e a cada partida seguida (vazamento). `python3 tools/medir.py --help`. Quadros por segundo sem placa de vídeo não valem; tempo de processador vale.
- Nitidez e qualidade automáticas em `js/scene/quality.js`.

## O que falta
1. **Medir antes de mexer.** Rode `medir.py menus`, `partida`, `abertura` e `vazamento` e guarde a tabela no Pull Request. Se o dono mandar os números do Fold, eles mandam mais que os seus.
2. **Aba Clube:** na última medida, com a cena por software, levou 883 ms (mediana) para trocar e 2,8 s na primeira abertura. Alvo: metade.
3. **Custo por quadro da partida:** torcida, sombra, estádio níveis 5 e 6, noite e chuva. Corte o que não aparece no enquadramento.
4. **Automático:** hoje só reage a quadro lento. Confira que ele não fica subindo e descendo, e que o resultado fica guardado para a próxima vez.
5. **Abertura:** o que pode ser baixado depois da primeira tela (cenas de corte, vitrine, rua).
6. **Vazamento:** dez partidas seguidas sem crescer geometria, textura nem memória.
7. Escreva `docs/DESEMPENHO.md`: como medir, a tabela de antes e depois, e o que ficou caro de propósito.

## Arquivos liberados
`js/ui/medidor.js`, `tools/medir.py`, `js/scene/quality.js`, `js/scene/index.js`, `js/scene/crowd*.js`, `js/scene/stadium*.js`, `js/scene/sky*.js`, `js/scene/city*.js`, `js/main.js`, `sw.js`, `docs/DESEMPENHO.md`, `docs/DEFINICAO.md`.

## Não pode
- Baixar a qualidade para todo mundo a fim de salvar o aparelho fraco: quem decide é o automático.
- Encolher o estádio, tirar torcida ou voltar à proporção antiga como solução.
- Mexer nos limites de `tools/camera-check.mjs`.

## Pronto quando
- A tabela de antes e depois mostra ganho, e nenhuma medida piorou.
- `node tools/camera-check.mjs` dá o mesmo resultado de antes (0 reprovada na clássica e as 52 conhecidas na real).
- Uma partida inteira nos três tamanhos de tela roda sem erro no console, e a imagem é a mesma a olho nu.
