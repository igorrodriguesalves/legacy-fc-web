# Tarefa: som das cenas novas

A terceira leva da versão 2 trouxe cenas que estão mudas ou usam som emprestado. Falta dar som próprio a elas e conferir, **de ouvido**, o que já existe: até aqui o som foi feito só por medida (volume, espectro), sem ninguém escutar.

## Leia antes
`docs/AUDIO.md` inteiro (mapa dos arquivos, mixagem, cues, como medir), `docs/DIA-DE-JOGO.md` (rituais e avisos), `docs/CONTRATO.md` nas seções de cues.

A cena avisa o som por **cues** (`{ type, ... }`). Cue desconhecido é ignorado, então dá para acrescentar sem quebrar nada.

## O que falta

| Momento | Aviso que a cena já manda | Hoje | O que se espera |
| --- | --- | --- | --- |
| Descida pelo túnel | `day` · `tunnel` | mudo | passos de chuteira, conversa abafada, a torcida ficando longe |
| Cerimônia de título ou acesso | `day` · `ceremony` (`kind`, `step`) | mudo | expectativa, nome no alto-falante sem palavra, taça erguida, explosão |
| Fim de jogo | `day` · `verdict` | mudo | a reação do estádio ao resultado |
| Vaia de derrota feia | `day` · `boo` | mudo | vaia e assobio em ondas, sem virar ruído branco |
| Agradecimento, troca de camisa, cumprimento | `day` · `thanks`, `shirts`, `handshake` | mudo | palmas esparsas, vozes de perto |
| Roda, cara ou coroa, foto, bênção, banho | `day` · `huddle`, `coin`, `photo`, `blessing`, `bath` | mudo | um som curto para cada |
| Queda | `day` · `defeat` | mudo | silêncio pesado, choro ao longe |
| Rua em dia de jogo: chegada, catraca, buzina | `day` · `street`, `gates`, `horns` | tem som (`PLACES`, em `world.js`), feito antes de a imagem existir | conferir com a cena nova: ambulante, freio do ônibus, catraca girando, a multidão indo embora |
| Briga entre jogadores e confusão no apito | `incident` com `kind: 'fight:*'` | usa o tumulto da arquibancada (`drama.js`) | empurra-empurra de perto, bancos invadindo, apito que não para, e a graça da confusão geral |
| Assinatura de patrocínio | `press` · `flash` (em `vitrine.js`) | só os flashes | carimbo ou caneta e a placa acendendo |
| Contratação | `audio.ui('confirm')` (em `signing.js`) | toque comum | aperto de mão, flashes, um motivo curto de chegada |

Depois, ouça as dez cenas da seção 9 de `docs/AUDIO.md` em `dev/som.html` e responda à seção 10 (o que só o ouvido decide): coro com cara de órgão, voz de desenho animado, canto que cansa, volume errado. Ajuste o que incomodar e diga no Pull Request o que mudou e por quê.

## Arquivos liberados
- `js/audio/**`, `assets/audio/**`, `js/ui/screens/sound.js`, `dev/som.html`, `docs/AUDIO.md`.
- Uma linha de cue, se faltar, em `js/ui/screens/vitrine.js` e `js/ui/screens/signing.js`.
- O resto do jogo não é desta tarefa.

## Regras do som
- Nada copiado de vídeo, e nenhum canto, grito ou hino de torcida real. Só som gerado por código ou gravação **CC0 ou CC-BY**, com autor, endereço e licença registrados em `docs/AUDIO.md` (seção 7) e em `assets/audio/manifesto.json`.
- Gravação nova: MP3 curto, no padrão das que existem (nenhuma passa de 280 KB).
- O jogo nunca pode deixar de abrir porque um som falhou ou o navegador bloqueou o áudio.
- Respeite as chaves de Ajustes → Som, "reduzir movimento" e o aparelho fraco (seção 4.3). Nada de som novo por quadro.
- O gol no estádio cheio continua sendo o momento mais alto do jogo.

## Pronto quando
- Cada linha da tabela tem som próprio, conferido em `dev/som.html`.
- Uma partida inteira com o som ligado roda sem erro no console.
- `docs/AUDIO.md` está atualizado, e os três comandos do `AGENTS.md` passam.
