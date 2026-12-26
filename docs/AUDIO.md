# Engenharia de áudio

Como o som do jogo é feito, mixado e medido. Especificação: contrato, seções 9.4 a 9.7, 16.5, 17 e 19.5. **Ninguém ouviu nada disto durante o desenvolvimento**: todo número aqui é medida de bancada, e a última seção lista o que só um ouvido humano decide.

## 1. Pesquisa e o que ela mudou

**Brasfoot.** A edição de 2003 [não tinha som](https://vicio-foot.blogspot.com/2016/04/ValeAPenaVerDeNovo-BF2003.html); as seguintes ganharam sons, a ponto de um guia de erros sugerir [desligá-los ou apagar a pasta "sons"](https://vicio-foot.blogspot.com/2017/12/lista-de-erros-e-solucoes.html) quando o relógio travava. Não achei fonte que descreva quais eram. Quem sente saudade fala de [gestão simples, pouco tempo por partida e histórias próprias](https://leonsanguine.substack.com/p/o-brasfoot-precisa-voltar). O vício, portanto, vinha do ritmo: o som tem de apressar e marcar esse ritmo, nunca atrasar. A tensão da [rodada simultânea, com o rádio no ouvido](https://jovempan.com.br/esportes/gol-no-fim-radio-no-ouvido-as-rodadas-que-pararam-o-brasil/), virou o "plim" de gol em outro jogo.

**Interface e recompensa.** Toques de [100 a 300 ms, mais baixos que o jogo, com variação dentro de uma família](https://sfxengine.com/blog/best-practices-for-game-ui-sounds) (dica de fabricante, não estudo). Som exagerado e redundante [aumentou a sensação de presença](https://research.tue.nl/en/publications/that-sounds-juicy-exploring-juicy-audio-effects-in-video-games/) num experimento; realçar o que importa [deixa claro o peso de cada evento](https://arxiv.org/abs/2011.09201).

**O limite que adotamos.** Em caça-níqueis, [som de vitória em cima de perda faz a pessoa superestimar quanto ganhou](https://www.greo.ca/Modules/EvidenceCentre/files/Collins%20et%20al(2013)The_impact_of_sound_on_psychophysical_response.pdf). Aqui, **som de ganho só toca para ganho de verdade**: semana no vermelho fecha a gaveta (`spend`), não toca o sino.

**Celular.** Referência de [−16 LUFS para portáteis, tratada como teto, e pico até −1 dBTP](https://vndev.wiki/Guide:Balancing_a_Game's_Loudness); [Sony sugere −18 e o Google −16](https://gamedev.dou.ua/blogs/mobile-audio-challenges-and-their-solutions/?hl=en). Alto-falante pequeno [não toca a fundamental do grave; quem a sugere são os harmônicos](https://dev.to/mfromawe/why-your-808-sub-bass-disappears-on-phone-speakers-exact-hz-harmonic-guide-2l6k).

**Web Audio.** O contexto [só liga dentro de um gesto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices); [convolução é cara](https://blog.mi.hdm-stuttgart.de/index.php/2021/02/24/web-audio-api-tips-for-performance/), por isso há uma só reverberação; vibração [exige gesto e não existe em todo navegador](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate).

Não consegui abrir três páginas do GitHub sobre clones do Brasfoot nem dois blogs; nada aqui depende delas.

## 1.1 Referências do som de arquibancada

Fontes lidas, não ouvidas: daqui não dá para escutar vídeo nem áudio. Nenhum canto, melodia ou grito real foi usado; as fontes ensinaram a forma.

| Fonte | O que ensinou | O que virou no jogo |
| --- | --- | --- |
| [Monografia de Luiza Rangel, UNIRIO](https://www.unirio.br/cla/ivl/cursos/luizarangel.pdf) | Quase todas as melodias em modo maior, por graus vizinhos ou arpejo, entre uma quinta e uma oitava; uma nota por sílaba, muito "ô"; duas partes contrastantes. A bateria avisa o canto e às vezes cala; o andamento sobe com o jogo; existe canto só para gol sofrido | As regras de `songbook.js`; a virada de aviso, a paradinha e o andamento elástico em `drums.js`; o canto `levanta` |
| [Monografia de Luiz Guimarães, UNIRIO](https://www.unirio.br/cla/ivl/cursos/luizguimaraes.pdf) | Cada surdo tem função: um marca, outro responde, o terceiro recorta | Papéis dos surdos nas levadas |
| [FuLiA/UFMG, v. 8, n. 1](https://periodicos.ufmg.br/index.php/fulia/article/download/40788/37781) | Batucada de várzea é pequena, com paradinhas de memória | Várzea com bumbo e apito; a bateria cresce com o público |
| [Artigo da ANPPOM, 2025](https://anppom.org.br/anais/anaiscongresso_anppom_2025/papers/460.pdf) | Charanga: sopros, marchinha, desafinação que diverte e irrita o goleiro | Sopros desafinados no estádio médio |
| [Estudo sobre emoção de torcida, PMC13169181](https://pmc.ncbi.nlm.nih.gov/articles/PMC13169181/) | O canto nasce num setor e se espalha; gol é caos e só depois uníssono; na derrota, mais lento e unido | O contágio em `chorus.js`; o canto de gol só 6,5 s depois da explosão; levada `lento` |
| [Marra, Redalyc](https://www.redalyc.org/pdf/822/82242883013.pdf) | Setores soam juntos ou viram massa indistinta | Setores com atraso e filtro próprios |
| [Ponto Urbe/USP](https://revistas.usp.br/pontourbe/pt_BR/article/download/232570/216111/777030) | O grito coletivo mora entre 600 e 900 Hz | Reforço dessa faixa nas vozes |
| [IBPSA, 2009](https://publications.ibpsa.org/proceedings/bs/2009/papers/bs2009_2154_2161.pdf) | Estádio grande reverbera por 5 a 7 s | Eco cresce com o estádio, mas bem mais curto que o real, para a letra não virar lama no celular |
| [Microfone que segue a bola, DFL](https://www.dfl.de/en/innovation/ball-level-acoustics-close-ball-audio-mixing/) e [som da Euro 2020](https://www.svgeurope.org/blog/headlines/behind-the-scenes-sound-how-uefa-has-gone-large-with-audio-for-euro-2020/) | A transmissão chega perto da bola e separa os lados da arquibancada | Mixagem por câmera (3.1); setores espalhados no estéreo |
| [Plan8, Copa 2026](https://plan8.co/journal/sound-of-fifa-world-cup-2026/) | O chute nítido é o foco | Batida no canal `close`, fora do compressor |
| [Football Manager 27](https://www.footballmanager.com/fm27/features/fm27-elevated-match-day-atmosphere) | O clima acompanha o jogo | A escolha do canto lê placar, minuto e perigo |
| [Crônica do Correio Braziliense](https://blogs.correiobraziliense.com.br/paulopestana/a-bola-achatada/) | O radinho no ouvido faz parte do estádio | Cue `radio` |

Não abriram ou não deram texto útil: um estudo de microtempo do samba (phaidra) e uma reportagem do Yahoo.

## 2. Mapa dos arquivos (`js/audio/`)

| Arquivo | Papel |
| --- | --- |
| `index.js` | API pública (`audio`) |
| `engine.js` | Mesa: canais, abaixamento, reverberação, equalização, limitador |
| `bank.js`, `worker.js`, `recipes.js` | Geração dos sons fora da linha principal, por prioridade |
| `tapes.js` + `assets/audio/manifesto.json` | Gravações, por vaga, com a síntese de reserva |
| `palette.js`, `front.js` | Tabela de interface, recompensa e vinheta (volume em LUFS) e quem a toca |
| `ui.js` | Liga gestos, folhas e avisos ao som; `data-sound="nome"` ou `"none"` num elemento muda o padrão |
| `rewards.js` | `audio.commit`: compara o clube antes e depois |
| `match.js`, `drums.js`, `cuts.js`, `drama.js`, `keyplay.js` | Estádio, bateria, cenas de corte, eventos, lance decisivo |
| `bridge.js` | Ritmo e qualidade entre som e cena |
| `songbook.js`, `chorus.js` | Cancioneiro (letra, melodia, levada) e o maestro que escolhe, espalha e interrompe os cantos |
| `field.js` | Vozes e corpo a corpo no gramado; volume por nível de câmera |
| `world.js` | Dia de jogo, chuva, noite, radinho, sala do treinador e vestiário |
| `talkroom.js` | Observa a folha de conversa e avisa o som; a tela não precisa chamar nada |
| `club.js`, `life.js`, `press.js`, `music.js` | Clube, cotidiano, imprensa, roda de samba |
| `radio.js`, `haptics.js`, `prefs.js` | Narração, vibração, preferências |
| `touch.js`, `prizes.js`, `stings.js`, `effects.js`, `voices.js` | Receitas de síntese |

API que as telas usam: `audio.ui(nome)`, `audio.commit(null, state, sim)`, `audio.cue(cue)`, `await audio.roll(inteiro)` (rufo antes de revelar um resultado: segura até 0,3 s; com `true`, 1 s ou mais, só em clássico, título, acesso ou queda), `audio.narrate(texto, { force })`, `audio.hush()` (cala a fala e esvazia a fila), `audio.setMix({ … })`, `audio.beat()` (`{ bpm, phase, next }`).

## 3. Mixagem

```
torcida, bateria, bola, voz, clube ─► canal ─► compressor da cena ─┐
rojões, vinheta, música ───────────► canal ────────────────────────┼─► EQ da saída ─► limitador ─► curva ─► volume
interface, recompensa ─────────────► canal ─► sobe com o barulho ──┘
```

Cada canal tem volume da cena, abaixamento e volume do grupo de Ajustes (Torcida, Bateria, Campo, Interface, Música). Em 80% o grupo toca como foi mixado. A vinheta de gol abaixa torcida e bateria em 7,5 dB; o locutor, idem; na arena, um toque de interface abre uma fresta de 0,1 s.

- **Alto-falante** (padrão no celular): corte abaixo de 105 Hz, +2 dB em 2,4 kHz e harmônicos do surdo. **Fone**: grave de volta, agudo 1,5 dB mais macio e 3 a 4 LU mais baixo. A página não consegue descobrir se há fone; por isso é uma escolha em Ajustes.
- **Limitador** em −5 dB, 20:1, e curva com teto. Pior pico medido: −3,6 dBTP.

| Cena (alto-falante) | Alvo | Medido (LUFS integrado) | Maior trecho de 3 s |
| --- | --- | --- | --- |
| Clube | −30 a −26 | −28,3 | −26,2 |
| Jogo na várzea | −26 a −22 | −25,8 | −23,0 |
| Jogo na arena | −22 a −19 | −21,9 | −19,9 |
| Clássico na arena | −20 a −17 | −19,2 | −16,8 |
| Portões fechados | −30 a −26 | −28,7 | −26,7 |
| Gol da casa (arena) | −15 a −13 | −14,4 | −13,7 |
| Gol sofrido (arena) | −24 a −20 | −23,0 | −20,7 |
| Revisão de vídeo | −20 a −16 | −16,7 a −18,1 | −14,3 |
| Coletiva | −28 a −24 | −26,5 | −24,5 |
| Fechamento da rodada | −25 a −21 | −23,1 | −20,1 |
| Sessão condensada (78 s) | −18 a −16 | **−15,9** | −13,0 |

A sessão condensada junta entrada, gol e festa em pouco mais de um minuto; uma sessão real tem bem mais clube e fica abaixo disso.

Na arena cheia, os sete toques medidos ficam de 5 a 17 dB acima da torcida na sua melhor faixa.

As linhas de várzea e arena acima são de antes dos cantos. Medidas desta etapa (alto-falante, LUFS integrado / maior trecho de 3 s / pico em dBTP):

| Cena | Medido |
| --- | --- |
| `jogo-varzea` | −23,2 / −20,1 / −8,8 |
| `jogo-arena` | −20,5 / −19,1 / −8,1 |
| `canto-arena` | −16,5 / −14,5 / −4,8 |
| `canto-100mil` | −15,8 / −14,1 / −4,9 |
| `canto-terra` (várzea) | −22,3 / −20,7 / −7,4 |
| `gol-casa` | −14,3 / −13,5 / −3,5 |
| `gol-100mil` | −13,8 / −12,5 / −3,5 |
| `temporal` | −19,8 / −17,7 / −7,4 |
| `sala-gostou`, `prelecao-pegou` | −34,1 / −31,4 / −20,0 e −31,3 / −28,4 / −13,2 |
| `quase-gol` | −17,4 / −16,0 / −5,4 |
| `fim-vitoria` | −14,5 / −13,1 / −4,1 |
| `chuva-varzea`, `chuva-tenda` | −21,7 / −20,6 e −19,8 / −18,9 |
| `noite-varzea` | −23,1 / −20,6 / −7,9 |
| `dia-*` (oito lugares) | integrado de −30,6 a −27,6 |

`jogo-arena` e `jogo-varzea` ficam perto do teto do alvo antigo, por causa do canto.

## 3.1 Mixagem por câmera

Muda o ponto de escuta, não o volume geral. `bridge.js` lê o nível direto da câmera de transmissão. Ajuste em `SPOT`, no `field.js`.

| Nível | Campo | Torcida | Bateria | O que se ouve |
| --- | --- | --- | --- | --- |
| 1, campo todo | 0,32 | 1 | 1 | Arquibancada; do gramado, só o apito e a bola |
| 2, lance importante | 0,70 | 0,82 | 0,70 | Zaga gritando, alguém pedindo a bola |
| 3, dentro do lance | 1 | 0,66 | 0,50 | Trava na grama, fôlego, goleiro, o "ai" da dividida |

## 3.2 Cantos

Quinze cantos originais. `{N}` é o clube, `{R}` o rival.

| Canto | Momento | Levada | Começa assim |
| --- | --- | --- | --- |
| `chegou` | abertura | samba | A gente chegou, chegou, pra cantar com o {N} |
| `naopara` | incentivo | samba | Não para, {N}, não para, que eu canto até o fim |
| `grito` | incentivo, abertura | palma | {N}! {N}! |
| `terra` | incentivo, abertura | bumbo | Poeira subiu, {N}, o campinho é nosso chão |
| `ataque` | ataque, incentivo | corrida | Vai, {N}, vai! |
| `maisum` | gol | samba | Faz mais um, faz mais um, que a festa não tem hora |
| `pula` | gol, ganhando | samba | Quem tá feliz vai pular, que o {N} marcou |
| `falabaixo` | provoca, ganhando | marcha | Fala baixo, {R}, visita pede licença |
| `corre` | cobra | marcha | Quero ver correr, quero ver suar |
| `chuva` | perdendo, incentivo, derrota no apito final | lento | Mesmo na chuva, {N}, eu não largo a tua mão |
| `levanta` | sofreu, perdendo | lento | Levanta, levanta, {N}, o jogo é longo |
| `aindada` | reta | corrida | Ainda dá, ainda dá, só apita depois do gol |
| `taca` | titulo | samba | Pinta a cidade, {N}, que a taça dorme em casa |
| `subiu` | acesso | samba | Subiu, subiu, abre a porteira pro {N} |
| `estrada` | visita | palma | A estrada é longa, {N}, mas o grito não cansou |

- **Contágio**: começa na organizada; se o ânimo ajuda, pega o setor vizinho e depois o estádio. Canto que não pega morre sozinho.
- **Variedade**: sorteia entre os que estão há mais tempo sem ser cantados. Um lance interrompe, e o mesmo canto volta uma vez, de onde parou.
- **Visitante**: acima de 400 pessoas, pode responder com `estrada`.
- **Letra na tela**: `audio.chant()` devolve `{ title, text, who, level, seconds }` ou `null`; `audio.onChant(fn)` avisa a cada verso e devolve quem cancela. Nenhuma tela usa ainda.
- `taca` e `subiu` só tocam com o cue da volta olímpica: vencer jogo decisivo não garante título.

## 3.3 O estádio que respira

| Momento | O que deve soar |
| --- | --- |
| Posse longe do gol | Murmúrio baixo, conversa, o canto por cima |
| Ataque chegando | O murmúrio sobe junto com o perigo |
| Quase gol | O "uuuh" tem o tamanho do perigo; o canto para e volta depois. Na trave, um suspiro 1,7 s mais tarde |
| Gol da casa | Explosão desorganizada, depois um canto só |
| Gol da casa com mais de 62 mil pessoas | O maior rugido do jogo: três ondas depois da explosão, o anel de cima chegando atrasado |
| Gol sofrido | Vazio de cerca de 5 s; alguém puxa `levanta`, baixo |
| Dos 86 minutos em diante | Ganhando, assobios pedindo o fim; perdendo, a vaia desce |
| Apito final | Vitória ou derrota puxa um canto só, e o estádio esvazia |
| Portões fechados | Só gramado e eco |

## 4. Sons de interface, recompensa e vinheta

Tudo afinado em Ré. "No celular" é a diferença de volume num modelo de alto-falante pequeno; perto de zero ou acima é bom.

**Gestos e chegadas** (volume na janela de 0,1 s)

| Nome | Duração (s) | Volume (LUFS) | Pico (dBTP) | No celular (dB) |
| --- | --- | --- | --- | --- |
| `tap` | 0,06 | −33,6 | −19,8 | 2,4 |
| `tab` | 0,15 | −30,0 | −18,6 | 1,9 |
| `open` | 0,19 | −32,3 | −24,4 | 0,9 |
| `close` | 0,14 | −33,5 | −23,8 | 0,9 |
| `on` | 0,17 | −30,8 | −21,2 | 1,2 |
| `off` | 0,17 | −32,0 | −22,4 | 1,5 |
| `select` | 0,05 | −33,6 | −20,4 | 1,9 |
| `slide` | 0,03 | −38,6 | −23,7 | 1,7 |
| `confirm` | 0,42 | −28,4 | −22,2 | 1,2 |
| `deny` | 0,24 | −27,3 | −16,6 | 1,0 |
| `error` | 0,29 | −27,1 | −17,3 | −0,4 |
| `good` | 0,38 | −30,1 | −26,1 | 1,1 |
| `kickoff` | 0,95 | −22,3 | −14,3 | −1,2 |
| `dilemma` | 0,61 | −24,2 | −12,7 | 0,4 |
| `news` | 1,16 | −25,7 | −22,1 | 2,4 |
| `phone` | 0,76 | −28,3 | −23,0 | 0,8 |
| `paper` | 0,68 | −25,5 | −15,1 | 0,9 |
| `radio` | 1,85 | −23,4 | −18,1 | 1,2 |
| `live` | 0,80 | −24,6 | −18,1 | 1,6 |
| `video` | 0,79 | −25,4 | −20,5 | 1,4 |

**Recompensas** (0,1 s)

| Nome | Duração (s) | Volume (LUFS) | Pico (dBTP) | No celular (dB) |
| --- | --- | --- | --- | --- |
| `coin` | 0,25 | −28,8 | −22,4 | 0,4 |
| `cash` | 0,77 | −23,7 | −19,6 | 0,2 |
| `cash-big` | 1,02 | −21,2 | −15,6 | 0,2 |
| `spend` | 0,29 | −25,9 | −16,7 | −1,3 |
| `count` | 0,06 | −32,4 | −17,8 | 2,6 |
| `sign` | 0,94 | −22,2 | −12,6 | −2,0 |
| `build` | 0,77 | −21,9 | −9,9 | 0,8 |
| `built` | 1,47 | −23,0 | −17,3 | 2,0 |
| `levelup` | 0,61 | −23,6 | −16,1 | 1,8 |
| `plate` | 0,12 | −28,9 | −16,9 | 2,4 |
| `up` | 0,68 | −24,6 | −18,8 | 1,8 |
| `down` | 0,33 | −27,3 | −18,3 | 0,6 |
| `plim` | 0,50 | −29,3 | −24,9 | 1,7 |
| `plim-up` | 1,04 | −22,8 | −17,2 | 1,1 |
| `plim-down` | 0,97 | −24,8 | −20,0 | 2,4 |

**Vinhetas** (0,4 s)

| Nome | Duração (s) | Volume (LUFS) | Pico (dBTP) | No celular (dB) |
| --- | --- | --- | --- | --- |
| `goal` | 2,39 | −14,9 | −6,0 | 0,5 |
| `goal-against` | 1,37 | −19,6 | −9,5 | −0,7 |
| `win` | 2,90 | −17,1 | −8,3 | 0,3 |
| `loss` | 2,51 | −20,0 | −8,2 | −2,1 |
| `draw` | 1,85 | −19,2 | −9,4 | 0,1 |
| `promoted` | 4,77 | −15,9 | −5,7 | 0,4 |
| `title` | 7,20 | −15,4 | −6,5 | 0,7 |
| `relegated` | 4,27 | −18,6 | −10,4 | −0,4 |
| `season` | 2,68 | −21,4 | −11,1 | 2,0 |
| `roll` | 1,27 | −23,2 | −13,3 | −0,4 |
| `roll-short` | 0,62 | −24,1 | −11,8 | −0,5 |
| `hit` | 0,95 | −22,2 | −8,4 | −1,2 |
| `tv` | 1,83 | −20,7 | −10,9 | 0,6 |

Vitória tem três versões e derrota, duas. Derrota e empate terminam sem resolver a harmonia, de propósito: pedem a próxima rodada.

## 4.1 Lance decisivo, de dentro do campo

`keyplay.js`. A câmera lenta é só da imagem: o som corre em tempo real, com o ambiente preso, e nada desafina.

| Fase | O que se ouve |
| --- | --- |
| `setup` | Pênalti e falta: a bateria vira só o surdo. Batedor da casa, silêncio; visitante, vaia e assobio até a corrida. Cruzamento e defesa: a torcida só abaixa |
| `run` | Rufo curto e um "ôôô" crescendo |
| `strike` | Estalo de couro no canal `close`, fora do compressor; a torcida abre 0,2 s e fica presa até a bola chegar |
| `result` | Explosão do `goal`, "uuuh" do `near`, trave ou luva de perto. Sem `near` em 0,45 s, a reação sai daqui |

Maior volume de cada fase, em LUFS (janela de 0,4 s; batida, 0,1 s):

| Cena | Antes | Tensão | Corrida | Batida | Bola no ar | Desfecho |
| --- | --- | --- | --- | --- | --- | --- |
| Falta, gol da casa, arena | −20,8 | −24,5 | −21,1 | −14,9 | −27,0 | −13,2 |
| Pênalti defendido, arena | −20,7 | −24,5 | −21,0 | −14,8 | −27,0 | −14,8 |
| Pênalti do visitante, arena | −20,7 | −19,5 | −19,8 | −14,8 | −25,6 | −19,0 |
| Defesa decisiva, arena | −20,7 | −19,1 | −18,6 | −14,4 | −24,0 | −14,1 |
| Falta, gol da casa, várzea | −30,0 | −23,6 | −23,7 | −15,1 | −35,1 | −16,1 |

Pior pico: −3,9 dBTP. Na várzea a medida "antes" pega o começo do jogo, sem bateria.

## 4.2 Outros cues

| Cue | Som |
| --- | --- |
| `added` | Placa de madeira e dois toques de agogô (−22,6 LUFS); a arquibancada murmura |
| `incident` com `kind: 'fight:*'` (briga em campo e confusão no apito) | O mesmo tumulto da briga de arquibancada: bateria calada, gritaria, vaia em ondas e apito curto repetido, até o `phase: 'end'` |
| `sub` com `auto: true` | Prancheta e caneta (`assist`, −29,2) |
| `other-goal` com `good` | `plim-up` se ajuda, `plim-down` se atrapalha; sem importância, `plim` |
| `net` | Uma vez por lance; perto da câmera, no canal `close` |
| `stand` com `what: 'ola'`, `'vendor'`, `'exit'` | "Ôôô" dando a volta no estéreo; pregão do ambulante (no máximo a cada 22 s, nunca na bola parada); a torcida baixa aos poucos conforme `k` |
| `view` com `level` 1 a 3 | Troca a mixagem por câmera à mão; a ponte já faz isso sozinha |
| `sky` com `hour`, `weather` (`clear`, `cloudy`, `drizzle`, `rain`, `storm`, `fog`, `heat`), `wet` | O caminho normal do clima: chuva pela força, trovão ao longe só em `storm`, grilos e refletor das 18h24 às 5h36. Pode chegar antes do primeiro toque |
| `sub` | Placa do quarto árbitro (`plate`); com `auto`, a prancheta |
| `weather` com `rain` 0 a 1, `night`, `roof: 'zinco'`, `'lona'` ou `null`, `thunder` | Chuva no gramado e na cobertura, trovão, grilos, refletores. Vale até mudar |
| `day` com `what`: `street`, `gates`, `before`, `break`, `lap`, `horns`, `lockers`, `canteen`; `on`, `near` 0 a 1 | Rua, catraca, aquecimento, intervalo com locutor, volta olímpica, buzinas, vestiário, refeitório. Some em 60 s se não for repetido |
| `day` com `win: 'title'` ou `'promotion'` | Além do lugar, puxa `taca` ou `subiu`. Só com a partida ainda aberta |
| `radio` com `on`, `near` | Radinho AM: textura de voz, sem palavra |
| `legacy` com `what`: `page`, `letter`, `photo`, `memory`, `stadium`, `trophy` | Caderno do pai |
| `huddle`, `splash`, `camera` | Grito de roda, balde d'água, foto |
| `life`: `laugh`, `huddle`, `music`, `groan`, `flash`, `bus` | Só com a câmera perto; a caixinha de som toca no máximo a cada 14 s |
| `press` com `near: 0` | Nada: a coletiva está longe |

Até agora ninguém emite `day`, `radio` e `legacy`: só soam na bancada. `weather` é o controle manual do clima, para teste e para o tipo de cobertura. Cue desconhecido é ignorado.

**Conversa e preleção.** A sala do treinador tem só grilos ao longe; o vestiário, um murmúrio. Quando a frase escolhida voa para a tela, ouve-se uma fala baixa sem palavra; depois, a resposta do atleta, o grito de roda (preleção que pegou) ou um gemido (que gelou). Nada disso soa como palavra: o texto manda. O aviso do auxiliar antes de decisão arriscada toca `care`; abrir o auxiliar ou andar no tutorial toca `assist`. Uma folha pode escolher o som de chegada com `data-open-sound="nome"`.

## 4.3 Ponte com a cena e aparelho fraco

`audio.linkScene(scene)` (`bridge.js`) manda `audio.beat()` para `scene.setBeat` a cada 0,2 s durante a partida e avisa a mesa da qualidade gráfica. Em `baixa`, o máximo cai de 44 para 24 vozes e o eco encurta; interface, vinheta e batida nunca são cortadas. Na abertura só são gerados os sons do dedo; o resto espera 5 s, para não disputar com a cena 3D.

## 5. Música

Roda de samba só com percussão, a 96 bpm, com naipes que entram e saem. Fica **desligada por padrão**: loop de menu que ninguém ouviu é risco alto de cansar, e o clube já tem ambiente próprio. Não há melodia pelo mesmo motivo. Para ligar por padrão, mude `music` em `prefs.js`.

## 6. Tempo de geração

| | Antes | Agora |
| --- | --- | --- |
| Síntese do catálogo antigo (Node, máquina carregada) | 11,0 s | 5,0 s |
| Coro "uuh" (CPU) | 560 ms | 80 a 140 ms |
| Primeiros 43 sons de interface no Chrome | depois do 1º toque | 2,8 s depois de abrir, sem esperar toque |

O timbre dos coros não mudou (correlação 1,000 com os de antes). O catálogo cresceu para cerca de 200 sons; o que não está pronto é pulado sem erro. Se o navegador bloquear o worker, a geração anda aos poucos na página: funciona, mas leva mais de um minuto na máquina de teste.

## 7. Gravações que melhoram o jogo

`assets/audio/manifesto.json` liga cada vaga a zero ou mais arquivos. Vaga vazia, arquivo que falta ou que não abre: toca a síntese. As da partida só baixam quando o jogador toca na aba Jogo; as do clube, 4 s depois de entrar nele.

**Encaixar um arquivo novo**
1. Abra `dev/som.html`, seção "Vagas de gravação", e escolha o arquivo do computador na linha da vaga: ele toca no lugar da síntese, sem alterar nada no projeto. A tabela mostra volume, pico e perda no celular dos dois.
2. Corte e converta para MP3 (o iPhone mais antigo não abre OGG, formato do pacote do Kenney): `ffmpeg -ss INICIO -t DURACAO -i entrada.wav -af "highpass=f=90,afade=t=out:st=FIM:d=0.5" -ac 1 -b:a 64k assets/audio/nome.mp3`
3. Acrescente no manifesto: `"vaia": [{ "arquivo": "vaia.mp3", "origem": "freesound-cc0" }]`. Campos opcionais: `inicio` e `fim` (s), `ganho` (dB), `emenda` (s de costura do laço), `peso` (sai mais no sorteio).
4. Registre em `docs/CREDITOS.md`. Só licença que permita uso comercial (CC0, ou CC-BY com crédito).

O volume é igualado ao da síntese sozinho; use `ganho` só para ajuste fino. Em toda vaga de torcida, recuse gravação com música de alto-falante, hino, canto de clube real ou voz de narrador.

**O que entrou (18 arquivos, 1,3 MB a mais)**

| Vaga | Gravação | Tratamento |
| --- | --- | --- |
| `bateria`, `bateria-cheia` | Batucada, a partir de 41,0 s e de 152,9 s | De ~164 para 140 bpm (metade em rotação, metade em tempo), 32 tempos exatos |
| `gol` | Mineirão (peso 3), `gol-festa`, `gol-multidao` | Mineirão segue o principal |
| `estadio-cama` | Laço do Mineirão (peso 2), `estadio-fundo` | Laço |
| `gol-pequeno` | `gol-turma`, `gol-turma-2` | |
| `aplauso`, `aplauso-pequeno` | `aplauso`, `aplauso-2`, `aplauso-poucos` | |
| `bafo` | grito de estádio | Toca **por baixo** do "uuh" sintetizado no quase gol |
| `chute`, `passe` | três chutes | Menos 140 Hz, mais 500 Hz e 1,9 kHz |
| `sala`, `conversa` | coletiva com flashes; multidão conversando | Laço |
| `risada`, `bola-murcha` | invasão de campo; derrota por três ou mais | |

O laço do Mineirão foi conferido por correlação: são três passagens da gravação original (direta; canais trocados a 0,948×; e a 1,048×).

**Ficaram de fora**: `crowd-chanting-438`, `stadium-chaotic-363` e `stadium-joy-3022` (têm canto, e sem ouvir não dá para garantir que não é de clube real); `whistle-610`, `crowd-at-the-stadium-2111`, `conference-476`, `restaurant-444`, `shopping-377`, `city-361`, `fair-368` (repetem o papel de outra); `marching-461` (95% abaixo de 200 Hz, some no celular); `ball-bouncing-2077` (ressoa como metal); `inflating-2107`, risadas 423, 424 e 429, `birthday-531`, `baby-2109` (sem lugar no tom do jogo).

**O que ainda procuro**

| Vaga | O que serve |
| --- | --- |
| `vaia`, `vaia-pequena` | 3 a 5 s, multidão / meia dúzia |
| `quase-gol`, `quase-gol-pequeno` | O "uuuh" que sobe e cai, 2 a 3 s |
| `rojao`, `bomba` | Um estouro por arquivo, ao ar livre |
| `apito`, `apito-longo` | 0,3 s e 1,2 s, sem torcida atrás |
| `trave`, `rede`, `defesa` | Um golpe, seco |
| `estadio-cama-pequeno` | 15 a 30 s de beira de campo de várzea |
| `caixa` | Caixa registradora antiga, até 1 s |
| Interface (`toque`, `aba`, `abrir`, `fechar`, `ligar`, `desligar`, `escolher`, `deslizar`, `confirmar`, `negar`, `erro`, `aviso`) | Até 0,3 s, madeira ou percussão; duas a quatro variações |

**Sugestão para baixar**: ["crowd booing", de HowardV](https://freesound.org/s/264378/), 21 s, Creative Commons 0, para `vaia-pequena`. Confira a licença na página e ouça inteira antes de usar. Não use o som 189821 ("Goal!", de blaukreuz): é CC0, mas tem música comercial no alto-falante do estádio.

## 8. Como medir

`dev/som.html` renderiza qualquer cena fora do tempo real, com o motor do jogo: botões na página, `?medir=^i-` na URL, ou `await measure('gol-casa', undefined, { output: 'phones', files: false })` no console (`files: false` força a síntese).

## 9. O que ouvir primeiro

Em `dev/som.html`, nesta ordem.

| # | Cena | O que deve soar | Onde ajustar |
| --- | --- | --- | --- |
| 1 | `canto-arena` | Um setor puxa, o estádio pega, a visitante responde | `verse()` em `chorus.js` |
| 2 | `canto-terra` | Umas dezenas de pessoas, bumbo e apito | textura `P` em `chorus.js`; `DUO` em `drums.js` |
| 3 | `gol-casa` | Caos, vinheta, depois um canto só | `goal` em `match.js` |
| 4 | `quase-gol` | "Uuuh" que sobe e desaba | `near()` em `match.js` |
| 5 | `campo-3` | Trava, fôlego e grito curto, sem virar desenho animado | `FIELD_RECIPES` e `SPOT` em `field.js` |
| 6 | `canto-100mil` | Massa larga, letra ainda inteligível | ganhos em `verse()`; `setRoom` em `match.js` |
| 7 | `chuva-tenda` | Chuva batendo na lona por cima da torcida | `paint()` em `world.js` |
| 8 | `radinho` | Voz de AM ao longe, sem palavra | `radinho` em `world.js` |
| 9 | `dia-street` | Conversa, passos, ambulante, buzina | `PLACES` em `world.js` |
| 10 | `i-home-up` | O estádio que sobe de nível: orgulho, não caça-níquel | `vinheta-casa` em `stings.js` |

## 10. O que só o ouvido decide

- Se o coro sintetizado parece gente ou órgão, e se a letra se entende sem ler.
- Se as vozes do campo passam por gente ou soam como desenho animado.
- Se quinze cantos bastam para uma temporada.

- Se o silêncio antes da batida dá tensão ou parece defeito, e se o estalo da bola convence de perto.
- Se as vinhetas de charanga soam como charanga ou como teclado.
- Se a batucada desacelerada continua natural e se a emenda passa despercebida (a semelhança rítmica no corte é 0,79, não 1).
- Se há palavra, música ou locutor nas gravações usadas: olhei o espectrograma, que não garante isso.
- Se os toques cansam depois de uma hora, e se a roda de samba merece vir ligada.
- O equilíbrio no alto-falante do Z Fold8 de verdade; o modelo usado aqui é genérico.
- A voz do aparelho na narração e a vibração.

## 11. Sons de dia de jogo e assinaturas

Na bancada, o grupo **Dia de jogo e assinaturas** toca 26 sequências. Para repetir as medidas use `await measureAll(/^novo-/)`. Para simular qualidade baixa sem gravações, use `await measureAll(/^novo-/, { light: true, files: false })`. A bancada encaminha os mesmos avisos do jogo. O botão inclui a caneta da assinatura que na partida vem de `rewards.js`.

| Aviso | Ação |
| --- | --- |
| `day` com `tunnel` | Dois pares de chuteiras com reflexões curtas, vozes abafadas e arquibancada distante. A cena existente emite o aviso na entrada. |
| `ceremony` | Na conquista há chamada, medalhas, coração, festa e fotos. No acesso há alambrado e travessão. Na queda ficam respiração, lamento e consolo. Cada etapa acompanha o aviso do diretor. |
| `verdict`, `boo`, `defeat` | Festa, palmas ou vaia conforme o resultado. Assobios em ondas na derrota pesada. Respiro e silêncio na despedida. |
| `huddle`, `coin`, `photo`, `blessing`, `bath`, `thanks`, `shirts`, `handshake` | Gestos com voz próxima, contato, tecido ou metal. A água, o grito de roda e o disparo da foto ainda acompanham os contatos da animação. |
| `street`, `horns`, `gates` | A bateria recua atrás da parede na rua. A chegada tem pregão, freio de ônibus e duas voltas da catraca. A saída tem passos distantes ou buzinaço. O aviso de ônibus inclui o mando, o de festa não. |
| `incident` com `fight:*` | Gritos de perto, travas dos dois lados, banco e apitos. O juiz chega depois na confusão final. O som de arquibancada continua reservado a incidentes na arquibancada. |
| `press` com `sponsor` e `signing` | Relé e placa acesa no patrocínio. Aperto de mão, flashes e uma frase de cavaquinho com tamborim na chegada do reforço. |

As vozes e o som da rua seguem os canais de campo e torcida. Os anúncios de contratação e patrocínio seguem a interface. Qualidade baixa ou movimento reduzido cortam detalhes secundários. O fim da cena solta o abaixamento e interrompe sons agendados do ritual. O trabalho novo acontece nos avisos e na fila de áudio já existente. Todas as receitas novas são síntese local. Nenhuma gravação foi adicionada.

### Retorno de escuta da seção 9

Ouvi trechos das dez cenas renderizadas em Web Audio, com redução para mono para a escuta. A arena tem resposta de vários setores. Na terra o pulso fica mais exposto. As vogais longas dos 100 mil ainda soam sintetizadas, sobretudo em uníssono. A letra não se entende inteira sem a legenda. O quase gol sobe e cede às palmas. O chute e a arrancada se destacam entre os chamados curtos do campo. A chuva na cobertura continua audível sem apagar a torcida. A vinheta da casa tem ataque de teclado no final. Mantive a melodia e a dinâmica desses trechos.

O radinho tinha sílabas rápidas com a mesma cadência. Baixei a voz de repouso, variei o acento e alonguei as pausas. O timbre continua estilizado e a fala não forma palavras. A bateria mascarava a diferença entre a rua cheia e a dispersão. Depois do ajuste, o pregão e a catraca aparecem no primeiro plano.

Na amostra de referência, o gol atingiu −12,4 LUFS no bloco de 400 ms mais forte e −4,0 dBTP. Entre os 26 trechos novos, a confusão final teve o bloco mais forte, −15,7 LUFS e pico de −6,9 dBTP. Com síntese e qualidade baixa houve no máximo 24 vozes. Valores variam com os lances de fundo e as amostras sorteadas.

Ainda faltam sessões de uma hora, uma temporada para avaliar repetição, a emenda da bateria em várias velocidades, narração e vibração do aparelho e o equilíbrio estéreo no Fold. A escuta parcial não permite garantir a ausência de falas incidentais em todas as gravações antigas.
