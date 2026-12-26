# A torcida e a festa na proporção real

Dona: frente TORCIDA-ESCALA. Vale só na partida e com `scale.real` ligada (`docs/ESCALA.md`). Sem a chave, a torcida é a de `js/scene/crowd.js`, a mesma de antes.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `crowd-real.js` | `Atmosphere` da proporção real. Herda de `crowd.js` o juízo (humor, cues, batida, clima, pedidos das cenas) e troca onde as coisas ficam e quem desenha. Sem `stadium.spots.sectors`, volta sozinha ao desenho antigo |
| `crowd-far.js` | A massa: uma malha, 10 triângulos por setor, a gente desenhada no shader |
| `crowd-atlas.js` | Retrato dos bonecos de perto (24 poses × 5 giros × 2 alturas de câmera), feito uma vez, no primeiro quadro |
| `crowd-show.js` | O espetáculo: mosaico, bandeirão, papel, balões, celulares, chuva, dizeres das faixas |
| `crowd-show-cards.js`, `crowd-show-cloth.js`, `crowd-show-air.js` | Desenhos do mosaico, pano do bandeirão, o que voa |
| `crowd-show-night.js`, `crowd-show-seats.js` | **Sem uso**: feitos para a proporção antiga; celular, guarda-chuva e leitura dos lugares hoje são da massa |
| `dev/festa.html` | Bancada (parâmetros no alto do arquivo) |

## As camadas

1. **Massa**: todas as fileiras. É a única que a câmera de TV vê. O raio de cada pixel sobe as fileiras do setor e, em cada uma, olha até três lugares; quem está ali sai do retrato, com cor, altura, pose e tempo próprios. Bem de longe, vira a cor média.
2. **Bonecos articulados** (`crowd-mass.js`, `crowd-brain.js`): até três primeiras fileiras dos setores de baixo, até 1.700 pessoas. Só com a câmera abaixo de 11 m (sai acima de 14) e a menos de 62 m da torcida.
3. **Atores**: bateria e porta-bandeiras da organizada, nas mesmas condições.

Ao descer a câmera, as fileiras da frente passam da camada 1 para a 2 pessoa por pessoa, em 0,8 s; num corte seco, na hora.

## Como reage

- Humores são os de `crowd.js`; a tabela `MOODS` de `crowd-far.js` diz o que a massa faz em cada um. No gol, a notícia corre a arquibancada a 130 m/s a partir do gol.
- Lotação: `attendance / capacity`. O vazio aparece em manchas. Um tanto chega atrasado, parte desce no intervalo, e quem perde feio vê o estádio esvaziar.
- A organizada nunca senta, puxa o canto e contagia os vizinhos.
- Chuva (`weather: 'rain'`): guarda-chuva e capa só nos setores sem cobertura. Noite (`sky.night`): luzes de celular na entrada, na espera do pênalti e na vitória encaminhada.

## A festa por porte

| Porte | O que há |
| --- | --- |
| 0 | meia dúzia de bandeiras, poucos rojões |
| 1 | mais bandeiras, faixas, primeiro bandeirão se houver fileiras, um pouco de papel |
| 2 e 3 | bandeirão, chuva de papel, mosaico no setor da organizada se `atmosphere.mosaic` |
| 4 | mosaico também no lado do fundo; em clássico ou decisão, mesmo sem `atmosphere.mosaic` |
| 5 e 6 | o mosaico toma todos os anéis atrás do gol |

Sinalizador depende de `atmosphere.flares`; protesto cancela a festa da casa.

## Para as outras frentes

- `spots.lowFar(setores, origem)` → `{ mesh, set, dispose }`: malha extra com a mesma torcida, para setores que o estádio liga e desliga.
- Setor escondido na câmera de TV não deve entrar em `spots.sectors`.
- A massa não escreve profundidade: objeto sólido **dentro** do volume da torcida (até 2,55 m acima do degrau) fica atrás das pessoas.
