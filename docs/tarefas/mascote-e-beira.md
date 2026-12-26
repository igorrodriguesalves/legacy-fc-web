# Tarefa: mascote no jogo e beira do campo viva

O clube tem um mascote só dele (14 espécies, nome e mania próprios) e a beira do campo ganhou gente: treinadores que reagem ao placar, auxiliares, reservas aquecendo, gandulas, quarto árbitro. O código foi escrito numa tacada só e já roda na partida, mas **ninguém olhou o resultado com calma**.

## Leia antes
`docs/CONTRATO.md`, `docs/ESCALA.md` (as medidas da beira, `BEIRA`), `docs/ANIMACOES.md` (o inventário de gestos), `docs/DIA-DE-JOGO.md`.

## O que já existe
| Arquivo | O que faz | Situação |
| --- | --- | --- |
| `js/sim/mascot.js` | quem é o mascote: espécie, nome, mania. Derivado da semente, não ocupa o save | pronto, com teste |
| `js/scene/mascot-costumes.js` | as 14 fantasias, na cor do clube | pronto; folha em `dev/beira.html` |
| `js/scene/mascot-moves.js`, `mascot.js` | gestos de pelúcia e comportamento (dança, tropeça, anima a torcida, faz a mania) | escrito; falta conferir |
| `js/scene/sideline.js`, `sideline-coach.js` | os 14 atores da beira e os treinadores | ligado em `js/scene/match.js` (`sideDo`); falta conferir |
| `js/scene/sideline-scenes.js` | cenas de corte do mascote (gol da casa, gol sofrido, tropeção) e a parada para hidratação no calorão | escrito; falta conferir |

Um erro na beira desliga só ela e a partida segue. Mantenha assim.

## O que falta
1. **Olhar e consertar**, nas duas proporções (`?escala=antiga`), nos estádios de nível 0, 3 e 6, de dia, à noite e na chuva: gente dentro do campo ou da placa, pés afundando, mascote na frente da lente, gandula parado, treinador falando com ninguém. Já visto: na cena do tropeção, em 416 × 537, o mascote aparece cortado na borda direita do quadro.
2. As cenas do mascote são tempero: no máximo uma ou duas por jogo, nunca em cima de um lance decisivo, e somem no "só o jogo" quando o ritmo está em 4×.
3. **Mascote no clube** em dia sem jogo: passeia pelo CT, treina a dança, tira foto com criança. O código já previa `js/scene/mascot-club.js`, que não existe.
4. **Ficha do mascote** na interface (nome, espécie, mania), com `mascotInfo` de `js/sim/index.js`. Um lugar natural é a tela Memória (`js/ui/screens/legacy.js`).
5. Escreva `docs/BEIRA.md`: quem é quem, o que cada um faz e quando, e as chaves de desligar. O código já aponta para esse arquivo.

## Arquivos liberados
`js/scene/mascot*.js`, `js/scene/sideline*.js`, `js/sim/mascot.js`, `tests/mascot.test.mjs`, `dev/beira.html`, `dev/beira-tiras.mjs`, `docs/BEIRA.md`; um encaixe pequeno em `js/scene/match.js`, `js/scene/index.js` e `js/ui/screens/legacy.js`.

## Não pode
- Mascote parecido com o de clube, time, marca ou desenho que exista. Os nomes são inventados.
- Beira do campo com regra de jogo: ela só lê a partida.

## Pronto quando
- Uma partida inteira em 416 × 537, 932 × 640 e 1280 × 800 roda sem erro no console e sem o aviso "Partida sem a beira do campo".
- Há imagem no Pull Request de cada comportamento: mascote no gol, no gol sofrido, tropeçando, treinador nos cinco humores, aquecimento e hidratação.
- O custo por quadro com e sem a beira está no texto do Pull Request (`tools/medir.py partida`).
