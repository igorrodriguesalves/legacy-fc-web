# Hora e tempo (frente CLIMA)

O jogo deixou de acontecer sempre ao meio-dia de um dia de sol. Cada partida tem **horário** e **tempo**, a maquete do clube nasce **de tarde** e pode seguir o **relógio de quem joga** (Ajustes → Tela), e a cena inteira (sol, céu, refletores, janelas, postes, chuva) acompanha. É só sabor: nada aqui muda resultado, público ou dinheiro.

## 1. Simulação: `js/sim/weather.js`

Módulo puro, com gerador próprio (`createRng('<semente>:clima:<assunto>:<temporada>:<rodada>')`): **não consome `state.rng`**.

```js
match.kickoff = { day: 'quarta', hour: 21.75, label: 'quarta, 21h45', tv: true }
match.weather = { kind, wet, wind, shift? }     // kind: 'clear' | 'cloudy' | 'drizzle' | 'rain' | 'storm' | 'fog' | 'heat'
                                                // wet: gramado molhado, 0 a 1; wind: 0 a 1
                                                // shift: { minute, kind, wet, wind }, quando o tempo vira com a bola rolando
```

- **Gancho**: uma linha em `startMatch` (`js/sim/match.js`): `openSky(state)`, que só escreve esses dois campos. `migrate` não muda nada: save antigo no meio de uma partida, sem os campos, tem o mesmo céu recalculado a cada consulta (a conta é determinística).
- **Horário**: o da transmissão, quando há contrato aceito para a rodada (`press.tv.kickoff`: "sábado, 18h30", "quarta, 21h45"…). Senão, um horário de tabela por divisão (`TABLE`): Várzea de dia (domingo, 9h30, 10h, 15h30, 16h; sábado, 15h), Estadual à tarde com algum jogo à noite, e daí para cima a noite ganha espaço (Série A: quarta, 21h30; sábado, 21h; domingo, 18h30…). **Campo sem refletor** (estádio nos níveis 0 e 1) só recebe jogo de tabela que acaba, no máximo, no lusco-fusco; à noite, só por força da TV.
- **Calendário**: a temporada vai de fevereiro a dezembro (`monthOf`); o sol nasce e se põe conforme o mês (`sunTimes`: pôr do sol perto de 17h25 em junho e de 18h35 em dezembro).
- **Tempo** (`YEAR`, por mês): verão com chuva e pancada à tarde e à noite, inverno seco com **neblina de manhã**, calorão com sol alto, primavera com a chuva voltando. Viradas: a pancada de verão que chega no meio do jogo, a chuva que dá trégua, a garoa que engrossa no segundo tempo, a neblina que levanta.
- **Consultas** (exportadas em `js/sim/index.js`):

```js
matchSky(state) → { live, round, isHome, venueLevel, lit, month, sun: { rise, set }, kickoff, hour, night, endsDark,
                    weather: { kind, wet, wind }, forecast, raining, rainExpected, when, sky, label, icon, hint } | null
                  // com a partida aberta, o céu do minuto atual (hour anda com o jogo; o intervalo conta); fora dela, o do próximo jogo
clubSky(state)  → { round, month, sun, weather, kickoff }      // o tempo do próximo jogo em casa, para a maquete
skyReport(state, match) → { label, icon, note } | null         // gravado em report.sky por finishMatch; note só quando o clima marcou o jogo
```

`label` segue o padrão "Quarta, 21h45 · chuva forte"; os nomes do tempo são: céu limpo, nublado, chuva fina, chuva forte, temporal, neblina, calorão. `icon` é o nome do ícone Lucide (de noite, a lua).

Testes: `tests/weather.test.mjs` (o gancho não gasta `state.rng` nem toca em outro campo; duas campanhas iguais com céus diferentes dão o mesmo placar, público, caixa e extrato; campo sem refletor não joga à noite; verão chove mais que inverno; save antigo; a receita de luz da cena).

## 2. Cena

| Arquivo | Papel |
| --- | --- |
| `js/scene/sky.js` | Dono do sol, da luz ambiente, do céu e da névoa. Lê a hora e o tempo, mistura a receita com transição suave, acende o estádio (`stadium.setLight`), avisa o som. |
| `js/scene/sky-recipe.js` | Conta pura (sem Three.js): hora e tempo → cores e forças das três luzes, céu, névoa, estrelas, quanto as lâmpadas estão acesas. **A tarde de céu limpo (15h) devolve exatamente a luz que o jogo sempre teve.** |
| `js/scene/sky-dome.js` | Cúpula do céu: degradê, sol e lua discretos, estrelas, nuvens, clarão distante do temporal. Toma o lugar do céu da cidade. |
| `js/scene/sky-lamps.js` | Luz sem lâmpada: halo e poça de luz dos postes do lote e dos refletores do CT, janela acesa, e a **gambiarra da várzea** (varal de lâmpadas em mastro de bambu e dois carros de farol aceso) nos campos sem refletor. |
| `js/scene/sky-rain.js` | Riscos de chuva instanciados (teto de 2.600 gotas na qualidade média, 3.600 na alta), pingos no chão, respingo no quique da bola e no carrinho, e a película do gramado: molhado, poças em campo ruim (níveis 0 a 2), poças de luz dos refletores e o ar tremendo do calorão. |
| `js/scene/sky-pref.js` | Escolha da hora da maquete (Ajustes → Tela), guardada no aparelho em `legacyfc.ceu.v1`. |

- **De onde vem**: na partida, `matchSky(state)`; na maquete, o relógio do aparelho (ou a hora fixa escolhida) mais `clubSky(state)`. Neblina só aparece na maquete de manhã cedo ou tarde da noite, e calorão só com sol alto (`kindAt`).
- **Transição**: a receita em vigor persegue a receita-alvo (meia vida de pouco mais de um segundo no dia a dia; rápida na troca de modo). O sol anda em degraus de uns 2 graus, porque cada passo refaz o mapa de sombra, e não anda com uma obra em foco (a sombra ali é ajustada por `life.js`).
- **Noite**: azulada e clara, nunca um breu (o teste garante um piso de luz ambiente em qualquer hora e tempo). Na partida com refletor, a luz direta faz o papel dos refletores, mais a prumo e branca, com o gramado em poças de luz e a arquibancada mais escura. Nos níveis 0 e 1 não há refletor: a luz é quente e baixa, da gambiarra.
- **Nenhuma luz de verdade a mais**: continuam as três de `index.js`. Tudo que acende é material emissivo, halo ou mancha aditiva.
- **Qualidade**: na baixa não há gota de chuva, estrela nem nuvem; ficam a cor do céu, a luz e o campo escuro. Com movimento reduzido a chuva cai mais devagar e pela metade, não há respingo e o clarão do temporal não aparece (o trovão continua).
- **Segurança**: `index.js` carrega `sky.js` por import dinâmico e chama tudo por `skyDo`, que em qualquer erro desmonta o módulo e devolve a cena ao dia de sol (`sunny()`).

API em `js/scene/index.js`, para a bancada: `scene.setSky({ hour, kind, wet, wind } | null, snap)` e `scene.skyInfo()`.

## 3. Cue para o som

Um aviso só, pela saída única de cues da cena (`scene.onCue`): no começo da partida, na volta ao clube e sempre que mudar a hora (a cada meia hora de relógio), a noite, o tempo ou a luz.

```js
{ type: 'sky', hour, weather, wet, night, rain, wind, roof, lights, place }
// hour: 0 a 24 · weather: o kind · wet: gramado, 0 a 1 · night: boolean · rain: chuva caindo, 0 a 1 · wind: 0 a 1
// roof: 'zinco' (níveis 0 a 2) | 'lona' (nível 6) | null · lights: refletor aceso · place: 'club' | 'match'
```

`js/audio/world.js` (`heaven`) já ouve `sky` e usa `hour` e `weather`: chuva pela força, trovão ao longe só em `storm`, grilos e zumbido de refletor à noite. Os campos a mais (`night`, `rain`, `wind`, `roof`, `lights`, `place`) vão no mesmo aviso para quando o áudio quiser a cobertura de zinco ou a noite exata do mês. O clarão do temporal (hoje desligado, seção 8) é só imagem: o trovão é sorteado pelo áudio, então os dois não caem juntos. A constante `BRIDGE` em `sky.js` (desligada) repete o aviso no formato antigo `{ type: 'weather', rain, night, roof, thunder }`, com o trovão de 1 a 3 segundos depois de cada clarão.

## 4. Telas

- Pré-jogo e relatório: uma linha com ícone, "Quarta, 21h45 · chuva forte" (`skyLine` em `js/ui/screens/match.js`). Em tela baixa (o celular fechado, 416×537) a linha some e o horário vai no meio do confronto, junto de "Em casa": "Em casa · 16h" com o ícone do tempo. No relatório, a frase do clima entra nos Destaques.
- Placar: ícone do tempo e a hora do jogo; o texto inteiro fica na dica e no leitor de tela, e muda se o tempo virar.
- Ajustes → Tela → "Hora do dia no clube": Automática (relógio do aparelho), Manhã, Tarde, Noite. O padrão é **Tarde** (decisão de 26/12/2026: de madrugada a maquete ficava escura demais para ser o que todo mundo vê); na partida vale sempre o horário do jogo.

## 5. Encaixes em arquivos de outras frentes

Todos pequenos, 52 ao todo. `out/clima/gancho.py status` lista cada um (o script também liga e desliga todos, para uma publicação que precise sair sem o clima).

- `js/sim/match.js` (gancho), `js/sim/week.js` (`report.sky`), `js/sim/index.js` (exportações).
- `js/scene/index.js`: luz ambiente com nome, carga de `sky.js`, `skyDo` em `sync`, `setMode`, `draw`, `emit` e `dispose`, `onCue` como propriedade que entrega o cue de agora a quem começa a ouvir, o tempo na chave e nas opções de `crowd.fill` (torcida de capa), sombra do sol fechada no gramado com a câmera baixa (`closeUp`), `setSky` e `skyInfo`.
- `js/scene/geo.js`: `mats.sky` (uniformes `night`, `glow`, `wet`) e `userData.lights` nas malhas montadas. `js/scene/props.js`: `lamp` e `flood` anotam onde fica a luz.
- `js/scene/stadium-light.js`: na partida, os halos do lado da câmera somem com a arquibancada de perto. `js/scene/stadium-turf.js`: `userData.sun`, a direção da sombra da trave.
- `js/scene/city.js` e `city-mesh.js`: janela, vitrine, farol e lanterna acesos de noite. `js/scene/buildings-near-mat.js`: janela acesa de perto, no mesmo cômodo que de longe.
- `js/scene/life.js`: `setWet` e `setSun`, para quem treina ficar molhado na chuva e ter a sombra da hora.
- `js/ui/screens/match.js`, `js/ui/screens/display.js`, `css/screens.css`: o que a seção 4 descreve.

## 6. Custo

Medido no navegador de teste (416×537, qualidade média) e conferido em node por `node dev/clima-conta.mjs`, que monta a cena de `sky.js` de verdade e conta o que entra em cada situação.

| Partida vista de cima | Antes (sempre dia) | Dia | Noite | Noite com chuva forte |
| --- | --- | --- | --- | --- |
| Nível 0 | 46 chamadas, 253.571 triângulos | 45, 254.551 | 49, 259.183 | 52, 264.781 |
| Nível 3 | 47, 446.953 | 46, 442.539 | 51, 444.873 | 53, 456.830 |
| Nível 5 | 47, 592.167 | 46, 594.647 | 51, 592.385 | 53, 605.770 |
| Nível 6 | 48, 489.904 | 47, 485.490 | 52, 490.122 | 54, 499.186 |

Maquete do clube no nível 5: 87 chamadas antes; depois, 84 de dia, 89 à noite e 91 à noite com chuva (os triângulos ficam em 350 mil, com a variação normal do cotidiano).

De dia a cena tem uma chamada a menos do que tinha: o céu novo troca de lugar com o da cidade e o fundo pintado sai. À noite entram 5 chamadas (3 de `sky*.js`: halos e poças do lote e a película do gramado; 2 do estádio: halos e poças de `stadium-light.js`) e menos de 100 triângulos. A chuva soma 2 chamadas (riscos e pingos) e uns 4.500 triângulos de risco na qualidade média (6.200 na alta, zero na baixa). Na várzea à noite a gambiarra custa 1 chamada e 3.100 triângulos.

De dia e com céu limpo a cena não ganha nada: nenhuma malha de chuva, lâmpada ou gambiarra existe até a primeira noite ou a primeira chuva. O mapa de sombra é refeito só quando o sol anda um degrau (uns 2 graus), o que numa partida inteira ao anoitecer dá algumas dezenas de vezes.

## 7. Efeito no jogo: hoje nenhum, proposta para depois

Hoje o clima não entra em conta nenhuma. Para uma versão futura, com a frente de balanço, a proposta é de efeito leve e simétrico (vale para os dois times, saldo médio perto de zero):

- **Chuva forte e temporal**: passe curto e drible um pouco menos precisos (2% a 4% a menos de posse convertida em chance), bola longa e chute de fora valendo um pouco mais; goleiro com 3% a mais de rebote; lesão muscular um pouco mais provável. Quem joga em "bola longa" sente menos.
- **Calorão**: energia caindo 8% a 10% mais rápido no segundo tempo, o que valoriza banco e substituição; parada para água como evento de narração.
- **Neblina**: só narração e imagem.
- **Público**: chuva tira de 5% a 12% do público em estádio sem cobertura (níveis 0 a 2) e nada nos cobertos; jogo à noite no meio da semana já é tratado pela TV.
- **Gramado ruim e chuva** (níveis 0 e 1): mais bola dividida e menos gol de troca de passes.

## 8. Chaves

`SKY_KEYS` em `js/scene/sky.js` liga e desliga cada efeito sozinho, sem tirar o resto: `fog` (neblina), `heat` (calorão), `rain` (gotas), `raiz` (gambiarra da várzea), `flash` (clarão do temporal), `splash` (respingo da bola), `clouds` (nuvens desenhadas no céu) e `moon` (lua).

**Desligadas na publicação de 26/12, por não terem sido conferidas em imagem**: `flash`, `splash`, `clouds` e `moon`. O código está pronto e roda em node sem erro; para ligar, confira antes na bancada: `ceu({ hour: 16, kind: 'storm', flash: true })` com a câmera olhando para o céu (`vista('baixo', { x: 0, y: 60, z: 0, d: 150, pitch: -0.3, yaw: -0.4 })` no porte 0), `ceu({ hour: 13, kind: 'cloudy' })`, `ceu({ hour: 21 })` para a lua, e um quique de bola com `ceu({ kind: 'rain' })` na partida. O clarão foi feito manso (sobe em 0,14 s, some em pouco mais de 1 s, só no céu, no máximo um a cada 11 s; com movimento reduzido não aparece), mas ninguém o viu ainda.

A neblina cobre um terço do caminho até o ponto que a câmera olha (conferida na partida; na maquete, não). O ar tremendo do calorão ficou tão discreto que na prática só se vê o horizonte esbranquiçado.

Conferência de sintaxe: `node --check` não lê estes arquivos como módulo. Use `node --experimental-vm-modules --no-warnings tools/check-syntax.mjs js` e `node dev/clima-conta.mjs` depois de cada edição em `sky*.js`.

## 9. Para a proporção real (`scale.real`, `docs/ESCALA.md`)

**Feito em 26/12** (frente ACERTOS): película e poças de luz acompanham o campo (a poça d'água fica do tamanho de poça), gambiarra da várzea em metros (`wiresReal`, em `sky-lamps.js`, malha `gambiarra-real`), névoa com o plano distante × `ENTORNO`, postes do lote recolhidos já na escala certa e a caixa de sombra da câmera baixa (esta, da ESCALA). Não mudou: limites do volume da chuva. O texto abaixo é o levantamento de antes.

A adaptação fica para uma frente nova. A maquete do clube continua na proporção antiga, então **só o modo partida muda**. O que hoje tem número fixo de campo, arquivo por arquivo:

- **`js/scene/sky-rain.js`, película do gramado** (`makeFilm`, `FILM_F`, `PUDDLES`): plano de 40 × 28 em `STADIUM`; a máscara do campo (`inF`: 19,2 a 17,6 em x e 13,6 a 12 em z), as poças de luz (elipses em ±9, ±4,6 e ±15, 0, com raios de 4 a 8,5) e as poças d'água por nível (`PUDDLES`) estão em unidades do campo antigo. Trocar por coordenadas normalizadas: passar `CAMPO.a` e `CAMPO.b` num uniforme, dimensionar o plano por `CAMPO.edge` e posicionar as poças de luz pelos refletores de verdade (a lista `lamps` de `StadiumLight`), não por elipses fixas.
- **`js/scene/sky-rain.js`, chuva**: o volume já acompanha o ponto que a câmera olha e cresce com a distância (`update`: lado de 1,1 × d, altura de 0,5 × d), com teto fixo de gotas: não pesa mais num campo três vezes maior. Rever só os limites do volume (24 a 200 de lado, 13 a 84 de altura), que foram pensados para a câmera antiga: multiplicar por `ENTORNO` na partida.
- **`js/scene/sky.js`**: a névoa usa `far - 260` para achar a distância do foco (`onBeforeRender` da cúpula); na proporção real o plano distante é `d + 260 × ENTORNO`. O respingo (`hear`) e a regra de refletor por porte não mudam.
- **`js/scene/sky-recipe.js`**: `DIST = 131` é a distância do sol ao centro da cena e casa com a caixa da sombra de `index.js` (±72 por ±62, de 20 a 240). Com o estádio em metros, sol e caixa crescem juntos (`× ENTORNO` na partida), ou a sombra passa a seguir a câmera.
- **`js/scene/index.js`, `closeUp`**: a caixa de sombra da câmera baixa que eu pus (centro em `STADIUM.x + limite(K.x, ±12) × 0,55`, meia largura de 26) é do campo antigo: usar `CAMPO.a` e `CAMPO.b`.
- **`js/scene/sky-lamps.js`, gambiarra** (`wires`): mastros em `FIELD.a + 1,1` e `FIELD.b + 1,5`, quatro por lado, 4,5 de altura, vãos de 4 e 7 lâmpadas, carros a 5 unidades atrás do gol, poças de 6 por 5,6. Passar para `CAMPO.out` e `BEIRA`, com um mastro a cada 12 m e uma lâmpada a cada 2,5 m, e teto no número de lâmpadas (cada uma é um ponto de halo). Postes do lote e refletores do CT são da maquete e não mudam.
- **`js/scene/stadium-light.js`**: plano das poças de luz de 36 × 25 com as mesmas elipses fixas; refletores sintéticos do nível 5 em x de ±4 e ±12, z de ±14,6 e x de ±20,6; e o meu corte dos halos do lado da câmera (`position.z > 5`). Passar para a régua (`GENTE.refletor[porte]` dá a altura das torres) e, no corte, usar o grupo `near` em vez de um z fixo.
- **Torcida de capa e roupa molhada** passam pela frente FESTA: hoje é `weather: 'rain'` nas opções de `crowd.fill` (em `fillCrowd`, `index.js`) e `actors.setWet`.

Os encaixes em arquivos de outras frentes são 52, todos listados por `python3 out/clima/gancho.py status` (o script está em `out/`, fora do repositório: se a pasta for limpa, a seção 5 deste documento é a lista). `off` tira todos e guarda o teste; `on` devolve.

## 10. Bancada

`dev/clima.html?lv=0..6&o=0..3&jogo&hora=21&tempo=rain&limpo&q=baixa`: a cena de verdade com estado de mentira. No console: `setup`, `jogo`, `ceu({ hour, kind, wet })`, `vista`, `lance`, `folha`, `lanceFolha`, `ajustes`, `snap`, `info`.

`node dev/clima-conta.mjs`: a mesma cena de `sky.js` em node (Three.js de `tools/node_modules`), com a contagem por situação. Serve de teste de fumaça: falha se alguma conta quebrar, se faltar o cue ou se sobrar malha depois de desmontar.
