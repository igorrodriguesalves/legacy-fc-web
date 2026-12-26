# Tarefa: versão de computador

O jogo nasceu para celular em pé e funciona no computador, mas a tela grande sobra. A meta é aproveitar o espaço sem criar outro jogo: mesma interface, mais coisa à vista.

## Leia antes
`docs/UX.md` (regras, peças prontas, tamanhos), `docs/CONTRATO.md` seção 21, `css/desktop.css`, `js/ui/layout.js` e `js/ui/keys.js`. Bancada: `dev/desktop.html`.

## Como está hoje
`[data-desk]` no `<html>` liga o modo computador: navegação na lateral esquerda, cena no meio, coluna de trabalho à direita, folhas em janela, atalhos de teclado.

Visto e medido em 1280 × 800 e 1920 × 1080:
- **Partida:** com 1920 de largura, a metade esquerda da coluna acaba nas três estatísticas e fica vazia até embaixo, enquanto os lances enchem a outra metade.
- **A coluna muda de largura de uma aba para outra** (cerca de 730 px no Clube e no pré-jogo, 1.020 px na Escalação, na Tática e no Elenco, em 1920). A tela pula a cada troca.
- **Sobra altura** na Tática, na ficha do jogador, nas Finanças e no pré-jogo.
- **Letra miúda:** muito texto entre 11,5 e 13,7 px, inclusive em 1920 (hora do próximo jogo, rodada, posição, apoio das linhas), e 7 a 8 px nas siglas dos escudos do pré-jogo, da Liga e da lista de rodadas.
- Escalação com o banco ao lado, Elenco em duas colunas e Liga com tabela e rodada juntas **já funcionam**: não refaça.

## O que falta
1. **Partida:** ocupar o vazio com a energia do time (quem está cansado, em ordem) e a tabela ao vivo da rodada. O dado já existe: `liveTable` e `liveRound`, em `js/sim/index.js`.
2. **Largura estável** da coluna entre as abas.
3. **Elenco:** a ficha do jogador aberta ao lado da lista, sem cobrir. Trocar titular arrastando ou com dois cliques.
4. **Mercado:** lista e proposta lado a lado.
5. **Tamanho de texto** que acompanha a tela: nada abaixo de 13 px em 1280 e de 14 px em 1920.
6. **Mouse e teclado:** passar o mouse mostra o que o toque longo mostra no celular; todos os atalhos aparecem na folha de atalhos; dá para jogar uma rodada inteira sem tocar no mouse.
7. **Janela estreita ou baixa** (1024 × 640, metade da tela): nada cortado.

## Arquivos liberados
`css/desktop.css`, `js/ui/layout.js`, `js/ui/keys.js`, `dev/desktop.html`, e encaixes pequenos em `js/ui/screens/match.js`, `squad.js`, `league.js`, `market.js` e nas folhas de estilo deles. Tudo o que for novo mora sob `[data-desk]`.

## Não pode
- Mudar a tela do celular ou do dobrável. Compare as imagens de 416 × 537 e 932 × 640 antes e depois: têm que ser iguais.
- Regra de jogo na interface: todo cálculo vem de `js/sim/index.js`.

## Pronto quando
- Imagens de antes e depois das cinco abas e da partida, em 1280 × 800 e 1920 × 1080, estão no Pull Request.
- `python3 tools/e2e.py --size 1280x800 --fast novo partida elenco mercado` passa.
