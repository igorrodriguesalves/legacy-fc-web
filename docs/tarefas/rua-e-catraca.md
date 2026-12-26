# Tarefa: rua, catraca e cidade em dia de jogo

Antes da bola rolar, a TV mostra a rua: torcida chegando, ônibus do time, catraca. Depois do apito, a saída, em festa ou de cabeça baixa. E a queda de divisão ganhou cena própria. O código foi escrito numa tacada só e já roda na partida, mas **ninguém olhou o resultado com calma**.

## Leia antes
`docs/DIA-DE-JOGO.md`, `docs/CONTRATO.md`, `docs/REFERENCIAS-ESTADIOS.md`, `docs/CLIMA.md` seção 5.

## O que já existe
| Arquivo | O que faz | Situação |
| --- | --- | --- |
| `js/scene/street-plan.js` | quando cada cena aparece. Conta pura, sem sorteio: três planos em jogo grande e a cada quatro jogos em casa; um plano só no meio do caminho | pronto; falta teste próprio |
| `js/scene/street.js`, `street-set.js`, `street-folk.js`, `street-things.js` | cenário, gente, ônibus e carros | ligado por `js/scene/matchday.js`; falta conferir |
| Saída do estádio e **cena da queda** | em `js/scene/matchday-scenes.js` (`outdoors`, `relegation`) | escrito; falta conferir |
| `matchFate` em `js/sim/live.js` | diz se a última rodada deu título, acesso ou queda | pronto, com teste em `tests/rua.test.mjs` |
| `townMood` em `street-plan.js` | como a cidade está nesta semana (véspera de jogo, vitória, carreata, queda) | pronto e **ainda não usado** |

Enquanto a rua está no quadro, o estádio não é desenhado. Se algo falhar, ela se desliga e a partida começa como sempre. Mantenha assim.

## O que falta
1. **Olhar e consertar**, da várzea (rua de terra, isopor, carro de som) ao estádio de nível 6 (praça, catraca eletrônica): gente atravessando parede ou grade, flutuando ou andando de costas, ônibus sem curva, placa ilegível.
2. **A tela só espera 20 segundos** depois do apito. A saída só entra se couber.
3. **Cidade na semana:** ligar `townMood` à maquete do clube (`js/scene/city*.js`): barraca e bandeira na véspera, buzinaço na vitória, carreata no título, rua vazia na queda.
4. **Pular:** um toque em qualquer cena da rua leva direto ao jogo, e "reduzir movimento" mostra no máximo um plano.
5. Escreva `docs/RUA.md`: os planos, quando aparecem e como desligar. O código já aponta para esse arquivo.

## Arquivos liberados
`js/scene/street*.js`, `js/scene/city*.js`, `js/scene/matchday.js`, `js/scene/matchday-scenes.js`, `tests/rua.test.mjs`, `dev/dia-de-jogo.html`, `dev/dia-de-jogo.mjs`, `dev/cidade.html`, `docs/RUA.md`, `docs/DIA-DE-JOGO.md`.

## Não pode
- Marca, ônibus, estádio ou bandeira de torcida que lembre os reais.
- Violência na chegada ou na saída: briga de torcida já tem regra e cena próprias.
- Empurrar o começo do jogo: a chegada inteira dura menos de 7 segundos.

## Pronto quando
- Uma partida em casa e uma fora, nos três tamanhos de tela, rodam sem erro no console e sem o aviso "Dia de jogo sem a rua".
- Há imagem no Pull Request de cada plano nos estádios de nível 0, 3 e 6, de dia e à noite, e da cena da queda.
- `street-plan.js` tem teste: quem joga fora não vê a rua, e o mesmo jogo dá sempre o mesmo plano.
