# Legacy FC Web — contrato técnico (v1)

Fonte única de verdade entre as quatro frentes: **simulação**, **cena 3D**, **interface base** e **telas de jogo**. Se algo aqui não servir, adapte o SEU lado e registre a diferença no relatório final; não edite arquivos de outra frente.

## 1. O jogo

Indie de gerenciamento de futebol, na linha de Motorsport Manager e Football Manager, para jogar no navegador (celular em pé primeiro, desktop também). Não é cozy, não tem personagem andando.

Fantasia: seu pai foi um craque. Ele deixou um terreno e um dinheiro. Você funda o clube, joga a várzea, constrói o centro de treinamento em volta do estádio e sobe de divisão até o Mundial.

Ciclo de uma semana (= uma rodada):
1. Gestão livre: obras, escalação, tática, treino, mercado, preço do ingresso.
2. Jogo da rodada: partida ao vivo por lances, com ajuste no intervalo, ou simulação rápida.
3. Fechamento: bilheteria, salários, manutenção, treino, obras andam, lesões, notícias. Próxima semana.

Temporada: 8 times, turno e returno, 14 rodadas. Os 2 primeiros sobem. Divisões: Várzea, Municipal, Estadual, Nacional, Continental, Mundial. Ganhar o Mundial fecha a campanha (dá para continuar jogando).

Tudo fictício: nenhum clube, jogador, campeonato ou marca real.

## 2. Stack e regras gerais

- JavaScript puro em ES modules, **sem bundler, sem build, sem TypeScript**. O `index.html` abre direto.
- Three.js 0.170.0 só por `js/scene/three.js` (reexporta a CDN). **Não use `three/addons`** nem import map: escreva os controles de câmera à mão.
- Ícones: Lucide 0.460.0 em UMD (`<script src="https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js">`, global `lucide`), sempre via `icon()` do kit.
- Nenhuma outra dependência, nenhuma fonte externa, nenhuma imagem externa. Sem `fetch` para fora, sem `alert/confirm/prompt`.
- Identificadores em inglês; todo texto visível em **português do Brasil**; comentários curtos em português.
- A simulação não toca em DOM nem em Three.js. A interface não duplica regra de jogo. A cena só lê o estado.
- O estado é **JSON puro** (sem classes, Map, Set, Date, BigInt, funções, `undefined` significativo). Ele vai para `localStorage` e para a nuvem como está.
- Dinheiro é inteiro em reais. Força de jogador e de setor vai de 1 a 99.
- Não faça `git commit`, não instale nada, não apague arquivo de outra frente.

### Arquivos e donos

| Caminho | Dono |
| --- | --- |
| `docs/CONTRATO.md`, `tools/`, `js/save.js`, `js/scene/three.js`, `README.md`, `CLAUDE.md`, `STATUS.md` | orquestrador |
| `js/sim/**`, `tests/**` | SIM |
| `js/scene/**` (menos `three.js`), `dev/scene.html` | CENA |
| `index.html`, `css/**`, `js/main.js`, `js/ui/kit.js`, `js/ui/shell.js`, `js/ui/onboarding.js`, `js/ui/dialogs.js`, `js/ui/screens/club.js`, `js/ui/screens/finance.js`, `dev/kit.html` | UI-BASE |
| `js/ui/screens/squad.js`, `js/ui/screens/match.js`, `js/ui/screens/league.js`, `js/ui/screens/market.js`, `css/screens.css` (estilos só dessas telas; o `index.html` já inclui), `dev/telas.html` | UI-TELAS |

### Teste em tela de celular

`python3 tools/shot.py --help` explica. Ele abre a página num Chrome headless de 390×844, serve as libs da CDN de `tools/node_modules`, executa cliques e `eval`, tira prints em `out/` e lista erros de console. Use o Read nos PNG para olhar o resultado. Testes da simulação: `node --test tests/`.

## 3. Estado do jogo

```js
state = {
  version: 1,
  rng: { /* interno da SIM, JSON */ },
  club: {
    name: 'Legacy FC', short: 'LEG',              // short: 3 letras maiúsculas
    colors: { primary: '#0b7a80', secondary: '#f2c14e' },
    money: 30000,          // caixa em R$, pode ficar negativo (dívida)
    fans: 120,             // torcedores fiéis
    fansMood: 60,          // 0–100
    reputation: 5,         // 0–100
    ticketPrice: 10,       // R$
  },
  season: {
    number: 1,             // 1, 2, 3…
    division: 0,           // índice em DIVISIONS
    round: 0,              // rodadas já jogadas (0–14)
    totalRounds: 14,
    over: false,           // true depois da última rodada, até startNextSeason
    fixtures: [ [ { homeId, awayId, score: null | [h, a] } ] ],   // [rodada][jogo]
    summary: null,         // ver finishMatch
  },
  teams: [ { id, name, short, colors: { primary, secondary }, atk, mid, def, fans, isPlayer } ],  // 8, inclui o seu
  squad: [ player ],
  lineup: {
    formation: '4-4-2',
    starters: [ playerId ],          // 11 ids, na ordem GK, DEF…, MID…, ATT… da formação
    mentality: 'balanced',
  },
  training: { focus: 'balanced' },
  buildings: { [buildingId]: { level: 0, buildWeeksLeft: 0 } },  // buildWeeksLeft > 0 = obra do próximo nível em andamento
  market: { listings: [ { id, player, price } ] },
  finance: { history: [ weekReport ] },   // mais recente primeiro, no máximo 40
  news: [ { season, round, kind, text } ],                 // mais recente primeiro, no máximo 40; kind: 'match'|'club'|'squad'|'finance'|'story'
  match: null,             // partida em andamento (ver seção 4.3)
  pendingEvent: null,      // { id, title, body, options: [ { label, effectText } ] } quando há um dilema esperando resposta
  stats: { played: 0, wins: 0, draws: 0, losses: 0, titles: 0, bestDivision: 0 },
}

player = {
  id: 'p12', name: 'Rogério Alves', nick: 'Maestro', age: 30,
  pos: 'GK' | 'DEF' | 'MID' | 'ATT',
  ovr: 34,               // força atual, 1–99
  pot: 48,               // teto
  energy: 100,           // 0–100, cai com jogo, sobe com descanso
  morale: 60,            // 0–100
  wage: 120,             // R$ por semana
  value: 3500,           // R$ de mercado
  injuredWeeks: 0,       // > 0 = fora
  goals: 0, apps: 0,     // na temporada
  youth: false,          // veio da base
}

weekReport = {
  season, round,
  income:  { tickets, sponsor, store, prize, sales },
  expense: { wages, upkeep, construction, signings },
  net, balance,          // balance = caixa depois da semana
}
```

Constantes exportadas pela SIM:

```js
DIVISIONS    = [ { id: 'varzea', name: 'Várzea' }, … 'municipal', 'estadual', 'nacional', 'continental', 'mundial' ]
FORMATIONS   = { '4-4-2': { DEF: 4, MID: 4, ATT: 2 }, '4-3-3': …, '3-5-2': …, '5-3-2': …, '4-5-1': … }
MENTALITIES  = [ 'defensive', 'balanced', 'attacking' ]       // rótulos na UI: Retranca, Equilibrado, Pra cima
TRAINING     = [ 'balanced', 'physical', 'technical', 'rest' ] // Equilibrado, Físico, Técnico, Descanso
BUILDING_IDS = [ 'stadium', 'pitch', 'gym', 'medical', 'academy', 'store', 'office' ]
POSITIONS    = [ 'GK', 'DEF', 'MID', 'ATT' ]                  // rótulos: GOL, DEF, MEI, ATA
```

Obras (níveis, nomes e efeitos são da SIM; os ids são fixos):

| id | Nome | Níveis | Para que serve |
| --- | --- | --- | --- |
| `stadium` | Estádio | 0–5 | Capacidade e bilheteria. 0 é o terreno herdado, 5 é arena |
| `pitch` | Campo de treino | 0–3 | Evolução dos jogadores no treino |
| `gym` | Academia | 0–3 | Recuperação de energia, menos queda física |
| `medical` | Departamento médico | 0–3 | Menos lesões e volta mais rápida |
| `academy` | Categorias de base | 0–3 | Garotos novos a cada temporada, com mais potencial |
| `store` | Loja do clube | 0–3 | Renda semanal ligada ao tamanho da torcida |
| `office` | Sede | 0–3 | Patrocínio melhor e mercado com jogadores melhores |

## 4. API da simulação — `js/sim/index.js`

Importada como `import * as sim from './sim/index.js'`. Comandos **alteram o `state` recebido** e devolvem `{ ok: true, … }` ou `{ ok: false, reason }`, com `reason` em português, pronto para mostrar. Consultas não alteram nada. Nenhuma função lança erro em uso normal.

### 4.1 Criação

```js
newGame({ clubName, shortName, colors: { primary, secondary }, seed? }) → state
migrate(state) → state     // recebe um save antigo e devolve um válido para esta versão (hoje, devolve o mesmo)
```

### 4.2 Consultas

```js
playerTeam(state) → team
teamById(state, id) → team
playerById(state, id) → player | null
teamStrength(state, teamId) → { atk, mid, def, ovr }   // do seu time: calculada da escalação, com energia e moral
nextFixture(state) → { round, homeId, awayId, isHome, opponent: team } | null   // null se a temporada acabou
leagueTable(state) → [ { pos, teamId, p, w, d, l, gf, ga, gd, pts } ]           // já ordenada
recentForm(state, teamId, n = 5) → [ 'W' | 'D' | 'L' ]                          // mais recente por último
listBuildings(state) → [ buildingInfo ]                 // na ordem de BUILDING_IDS
buildingInfo(state, id) → {
  id, name, desc,                    // desc: uma frase
  level, maxLevel, levelName,        // levelName: nome do nível atual, ex. 'Campo de várzea'
  effectText,                        // efeito atual em uma linha, ex. 'Capacidade: 300'
  buildWeeksLeft,                    // > 0 se em obra
  next: null | { level, levelName, cost, weeks, effectText, upkeep },
  upkeep,                            // manutenção semanal atual
  canUpgrade: { ok, reason },        // reason quando ok = false (sem caixa, em obra, nível máximo, exige divisão X)
}
stadiumCapacity(state) → number
weeklyForecast(state) → { income: {…}, expense: {…}, net }   // estimativa da próxima semana, mesmas chaves do weekReport
lineupIssues(state) → [ string ]     // vazio = pode jogar. Ex.: 'Titular lesionado: Maestro'
availablePlayers(state) → [ player ] // sem lesão
squadLimits(state) → { min, max }    // tamanho permitido do elenco
```

### 4.3 Comandos

```js
upgradeBuilding(state, id)
setFormation(state, formation)        // reencaixa os titulares; preenche vagas com os melhores disponíveis
setStarter(state, slotIndex, playerId)   // põe o jogador na vaga; se ele já é titular em outra vaga, troca os dois
autoLineup(state)                     // melhor time possível para a formação atual
setMentality(state, mentality)        // vale também durante a partida
setTrainingFocus(state, focus)
setTicketPrice(state, price)          // inteiro; a SIM limita a faixa e devolve { ok, price, min, max }
buyPlayer(state, listingId)
sellPlayer(state, playerId)           // devolve { ok, price }
resolveEvent(state, optionIndex)      // responde state.pendingEvent; devolve { ok, lines: [string] }
startNextSeason(state)                // só quando season.over; devolve { ok, lines: [string], intake: [player] }
```

Partida:

```js
startMatch(state) → { ok, match }     // falha se lineupIssues não está vazio; cria state.match
stepMatch(state) → event | null       // avança até o próximo lance e o devolve; null depois do apito final
substitute(state, outId, inId) → { ok, reason? }   // durante a partida; gasta match.subsLeft
finishMatch(state) → { ok, report }   // só com match.finished; simula os outros jogos, fecha a semana, zera state.match
quickSim(state) → { ok, report }      // startMatch + todos os lances + finishMatch de uma vez

match = {
  round, homeId, awayId, isHome,      // isHome: seu time é o mandante
  minute: 0, half: 1,                 // half: 1 ou 2
  score: [0, 0],                      // [mandante, visitante]
  attendance, capacity,               // público e lotação do jogo
  onPitch: [ playerId ],              // seus jogadores em campo
  bench: [ playerId ],                // seus reservas disponíveis
  subsLeft: 5,
  events: [ event ],                  // em ordem
  stats: { shots: [0, 0], onTarget: [0, 0], possession: [50, 50] },
  finished: false,
}

event = {
  minute,
  type: 'kickoff' | 'goal' | 'save' | 'miss' | 'foul' | 'yellow' | 'red' | 'injury' | 'halftime' | 'fulltime',
  side: 'home' | 'away' | null,       // time que atacou ou sofreu o evento
  playerId: string | null,            // só quando é jogador seu
  playerName: string,                 // nome ou apelido de quem protagonizou ('' se não se aplica)
  text,                               // narração curta em português
  score: [h, a],                      // placar depois do evento
}
```

Depois de um evento `halftime`, a interface pausa para o jogador ajustar. Uma partida gera de 14 a 26 eventos.

```js
report = {
  homeId, awayId, score: [h, a], result: 'W' | 'D' | 'L',
  attendance,
  week: weekReport,                    // a semana que acabou de fechar
  otherResults: [ { homeId, awayId, score } ],
  positionBefore, position,            // sua colocação antes e depois
  lines: [ string ],                   // destaques: obra concluída, lesão, evolução, garoto que estreou
  seasonOver: boolean,
}
// Quando seasonOver: state.season.over = true e
state.season.summary = { position, champion, promoted, relegated, prize, divisionName, nextDivisionName, lines: [ string ] }
```

`startNextSeason` paga o prêmio, sobe ou desce de divisão, cria os adversários novos, envelhece e aposenta jogadores, traz os garotos da base e monta a tabela nova.

## 5. API da cena — `js/scene/index.js`

```js
import { createScene } from './scene/index.js';
const scene = await createScene(canvas, { reducedMotion: false });   // lança erro se não houver WebGL

scene.sync(state)                 // idempotente e barato; chamada depois de todo commit. Lê só o estado
scene.setMode('club')             // visão do clube (padrão)
scene.setMode('match')            // voa até o gramado; lê state.match e state.teams do último sync; enche a arquibancada
scene.playHighlight(event) → Promise<void>   // anima o lance (2 a 3 s) e resolve; em 'goal' a torcida vibra. Eventos sem animação resolvem na hora
scene.focus(buildingId | null)    // voa até a obra; null reenquadra o clube
scene.onPick = (buildingId) => {} // toque ou clique numa obra, no modo clube
scene.setInsets({ top, right, bottom, left })   // px cobertos pela interface; a cena centraliza na área livre
scene.setPaused(bool)             // para o loop de render (aba em segundo plano, telas cheias)
scene.anchors() → [ { id, x, y, visible } ]   // posição de cada obra na tela, em px CSS do canvas, no quadro atual; para etiquetas de vidro sobre a cena
scene.dispose()
```

A cena lê: `club.colors`, `buildings[id].level` e `.buildWeeksLeft`, `teams`, `match` (`homeId`, `awayId`, `isHome`, `attendance`, `capacity`, `half`). A cena cuida do próprio `resize` (ResizeObserver no canvas) e limita o pixel ratio a 2.

## 6. Interface

### 6.1 Direção: Liquid Glass

A cena 3D ocupa a tela inteira e é o conteúdo. A interface flutua por cima em camadas de vidro, como no Liquid Glass da Apple (iOS 26):

- Vidro translúcido que deixa a cena aparecer: `backdrop-filter: blur() saturate()`, tinta escura neutra, **borda especular** (luz fina em cima e à esquerda, sombra suave embaixo) e brilho interno discreto. Sempre com fallback legível sem `backdrop-filter`.
- Formas concêntricas e arredondadas: cápsulas para barra de abas, botões e chips; painéis com raio grande; o raio de dentro acompanha o de fora.
- Controles flutuam, com margem da borda da tela; nada de barra colada de ponta a ponta.
- Tipografia do sistema (`-apple-system, 'SF Pro Text', system-ui, Roboto, sans-serif`), números em `ui-rounded` quando houver, tabular.
- Cor: vidro neutro + **cor do clube** como tinta de destaque (`--club`, `--club-2`, definidas a partir de `state.club.colors`). Semânticas no padrão Apple: bom `#30d158`, atenção `#ff9f0a`, ruim `#ff453a`, informação `#0a84ff`.
- Ícones Lucide em todo lugar onde ajudam a ler (abas, obras, indicadores, status). Nada de emoji.
- Movimento com mola curta ao abrir painel e trocar de aba; respeite `prefers-reduced-motion`.
- Tema único, escuro translúcido sobre a cena (decisão de projeto). Alvos de toque de 44 px no mínimo.

### 6.2 Estrutura da tela

- `#scene`: canvas fixo, tela inteira.
- HUD no topo: cápsula de vidro com escudo e sigla do clube, caixa (toque abre Finanças), divisão e rodada.
- Painel: folha de vidro inferior com o conteúdo da aba, rolável, em três alturas: `peek` (só o cabeçalho, para ver a cena), `half` e `full`. Alça para arrastar ou tocar.
- Barra de abas: cápsula flutuante embaixo. Abas, nesta ordem: **Clube** (`club`), **Elenco** (`squad`), **Jogo** (`match`, em destaque), **Liga** (`league`), **Mercado** (`market`).
- Desktop (≥ 900 px): painel vira coluna de vidro à direita, com 420 px; a cena ocupa o resto.

### 6.3 Contrato de tela

```js
// js/ui/screens/<id>.js
export default {
  id: 'squad', label: 'Elenco', icon: 'users', panel: 'full',   // panel: altura inicial
  mount(root, ctx) {            // root: elemento vazio dentro do painel
    …
    return { update() { … }, unmount() { … } };   // update: chamada depois de todo ctx.commit(); unmount opcional
  },
};
```

```js
ctx = {
  state,              // estado atual (leia sempre ctx.state, o objeto pode ser trocado ao carregar um save)
  sim,                // namespace de js/sim/index.js
  scene,              // cena; sem WebGL é um substituto com os mesmos métodos, que não faz nada
  commit(),           // depois de qualquer comando: salva, atualiza HUD e cena, chama update() da tela atual
  go(screenId),       // troca de aba
  setPanel('peek' | 'half' | 'full'),
  setImmersive(bool), // true: esconde HUD e barra de abas (partida ao vivo)
  topSlot,            // elemento vazio no topo, para a tela pôr um cabeçalho próprio no modo imersivo; a base limpa ao sair
}
```

A base importa cada tela com `import()` dinâmico e mostra um aviso se o arquivo ainda não existir.

### 6.4 Kit — `js/ui/kit.js`

```js
h(tag, attrs, ...children) → Element    // attrs: class, dataset, style (objeto), on<Event>, aria-*, demais atributos; filhos: string, Node, array, null
icon(name, size = 20) → SVGElement      // nome Lucide em kebab-case: 'users', 'trophy', 'hammer'
money(n) → 'R$ 12,5 mil'                // compacto, pt-BR: R$ 850, R$ 12,5 mil, R$ 3,2 mi
moneyFull(n) → 'R$ 12.500'
signed(n) → '+R$ 1,2 mil' / '−R$ 300'
openSheet({ title, content, actions? }) → { close() }   // folha modal de vidro; actions: [ { label, kind: 'primary' | 'ghost' | 'danger', onClick, disabled? } ]
confirmDialog({ title, text, confirmLabel, danger? }) → Promise<boolean>
toast(text, kind?)                      // kind: 'good' | 'warn' | 'bad' | undefined
ovrBadge(ovr) → Element                 // número da força com cor por faixa
posBadge(pos) → Element                 // GOL, DEF, MEI, ATA
meter(value, max = 100, kind?) → Element   // barrinha (energia, moral)
formDots(form) → Element                // sequência de V, E, D
clubBadge(team, size = 28) → Element    // escudo desenhado com as cores do time e a sigla
```

Classes de `css/glass.css` (use estas, não crie estilos soltos para o que já existe):

| Classe | Uso |
| --- | --- |
| `.glass`, `.glass--strong`, `.glass--tint` | Superfície de vidro; forte = mais opaca; tint = com a cor do clube |
| `.card` | Bloco de conteúdo dentro do painel (vidro mais claro, raio 20) |
| `.row` | Linha de lista: ícone ou avatar, texto, valor à direita; `.row--tap` quando é tocável |
| `.btn`, `.btn--primary`, `.btn--ghost`, `.btn--danger`, `.btn--block`, `.btn--sm` | Botões em cápsula |
| `.pill`, `.pill--good`, `.pill--warn`, `.pill--bad`, `.pill--info` | Chip de status |
| `.segmented` | Controle segmentado: `div.segmented > button[aria-pressed]` |
| `.stat` | Indicador: `div.stat > span.stat__label + strong.stat__value` |
| `.grid-2`, `.grid-3` | Grades com gap |
| `.section-title` | Título de seção dentro do painel |
| `.muted`, `.num`, `.stack`, `.cluster` | Texto secundário; números tabulares; coluna com gap; linha com gap e quebra |

Variáveis: `--club`, `--club-2`, `--good`, `--warn`, `--bad`, `--info`, `--text`, `--text-2`, `--radius-s/m/l`, `--gap`.

## 7. Save — `js/save.js` (pronto)

```js
import { save } from './save.js';
save.load() → { state, savedAt } | null          // do aparelho
save.write(state)                                // grava no aparelho na hora e na nuvem com atraso
save.reset()
save.cloudLatest() → Promise<{ state, savedAt } | null>   // save da nuvem, null se não houver ou não der
save.onStatus(cb)                                // cb('local' | 'syncing' | 'cloud')
save.boot(start)                                 // chama start({ state? }): usa o estado em memória de antes de uma republicação, se houver
save.registerHot(() => ctx.state)
```

---

# Contrato v1.1 — partida ao vivo com movimento realista, torcida, fogos e som

Acréscimos à v1. O que não é citado aqui continua valendo. Quatro frentes: **ATORES**, **DIRETOR**, **ATMOSFERA**, **SOM**.

| Caminho | Dono |
| --- | --- |
| `js/scene/actors.js`, `js/scene/ball.js`, `dev/atores.html` | ATORES |
| `js/scene/match.js`, `js/scene/director/**`, `js/scene/index.js`, `js/scene/camera.js`, `dev/scene.html`, `dev/diretor.html` | DIRETOR |
| `js/scene/crowd.js`, `js/scene/fx.js`, `dev/torcida.html` | ATMOSFERA |
| `js/audio/**`, `assets/audio/**`, `dev/som.html`, e as mudanças de interface desta rodada em `js/ui/screens/match.js`, `js/ui/shell.js`, `css/screens.css`, `css/shell.css` | SOM |
| `js/scene/people.js` (antigo: fica só para o pessoal que circula no clube), `js/sim/**`, `docs/**` | orquestrador (não editar) |

Unidades da cena: o gramado tem meia-medida `FIELD = { a: 16, b: 10.5 }` em volta de `STADIUM = { x: 0, z: -3 }` (`js/scene/layout.js`). Tudo abaixo é em unidades de cena e segundos. Direção (`facing`) em radianos, com frente = `(sin f, 0, cos f)`.

## 9.1 Evento com tipo de jogada (já pronto na simulação)

Todo `event` agora traz `kind: string | null`, o tipo de jogada que a narração descreve:

- `goal`: `area-finish`, `header`, `long-shot`, `rebound`, `round-keeper`, `counter`, `cross-volley`, `free-kick`, `penalty`
- `save`: `power-shot`, `header`, `one-on-one`, `placed-corner` (vira escanteio), `lob`, `penalty`
- `miss`: `mishit-wide`, `long-shot-wide`, `post`, `header-over`, `blocked`, `side-net`, `over`, `penalty-over`, `penalty-post`
- `foul`: `late`, `shirt-pull`, `tactical`, `midfield-clash`, `niggly`
- `yellow`: `slide`, `dissent`, `hard-foul`, `tactical`; `red`: `studs-up`, `dissent`, `second-yellow`; `injury`: `muscle`, `ankle`, `clash`

A cena anima o lance que a narração conta (gol de cabeça é de cabeça). `kind` desconhecido ou `null` cai num lance genérico do `type`.

## 9.2 Atores — `js/scene/actors.js` e `js/scene/ball.js`

Gente de futebol articulada (cabeça, cabelo, tronco, quadril, braços e pernas em dois segmentos, chuteiras), no estilo low-poly da maquete, desenhada com poucas chamadas (uma `InstancedMesh` por parte do corpo, ou equivalente). O ator cuida da própria locomoção e das animações; quem manda para onde ir é o DIRETOR.

```js
import { Actors } from './actors.js';
const actors = new Actors({ count: 26, height: 1.9, time, reducedMotion });   // height: altura de um adulto em unidades de cena
world.add(actors.group);

actors.setLook(i, { shirt, shorts, socks, skin, hair, keeper?, referee?, number? })   // cores '#rrggbb'
actors.setActive(i, bool)                       // aparece ou some (expulso, substituto fora)
actors.place(i, x, z, facing)                   // teleporta e zera a velocidade
actors.goTo(i, x, z, { speed, face?, stopAt? }) // vai até o ponto. speed em unidades/s (limite); face: { x, z } para olhar enquanto anda (corre de lado ou de costas); stopAt: distância de chegada
actors.halt(i)                                  // freia e fica na base
actors.lookAt(i, x, z)                          // vira cabeça e tronco para o ponto, sem andar
actors.setStance(i, name)                       // pose-base em laço: 'play' (padrão), 'ready' (joelhos flexionados, marcando), 'keeper', 'dribble' (bola no pé), 'lineup' (perfilado), 'down' (caído), 'wall' (barreira)
actors.act(i, name, opts) → { contact, duration }   // ação pontual; contact = segundos até o toque na bola (ou o ápice do gesto); depois volta à base
actors.get(i) → { x, z, vx, vz, facing, speed, busy, active }   // leitura; busy: no meio de uma ação
actors.footPoint(i, out?) → Vector3             // onde a bola fica dominada no pé (acompanha a passada no 'dribble')
actors.headPoint(i, out?) → Vector3             // altura da testa
actors.handPoint(i, out?) → Vector3             // mãos (goleiro, lateral)
actors.update(dt)
actors.dispose()
```

Ações (`act`): `pass`, `long-pass`, `shot`, `chip`, `volley`, `header`, `control`, `tackle`, `slide`, `jump`, `throw-in`, `fall` (sofreu falta), `get-up`, `celebrate` (variação em `opts.style`: `arms`, `knees`, `fist`, `point`), `lament`, `protest`, `clap`; goleiro: `dive` (`opts: { side: -1 | 1, height: 0..1, reach }`), `catch`, `parry`, `punt`, `roll-out`; arbitragem: `whistle`, `card` (`opts.color`: `yellow` | `red`), `advantage`, `flag`. `opts` comuns: `toward: { x, z }` (vira o corpo para o alvo antes do gesto), `power: 0..1`, `foot: -1 | 1`.

Locomoção realista: acelera e freia com inércia, inclina o corpo em curva e arrancada, escolhe o passo pela velocidade (andar, trote, corrida, pique), corre de lado e de costas quando `face` difere do rumo, e os pés não patinam (cadência ligada à velocidade real). Braços acompanham. Sombra de contato sob cada ator.

```js
import { Ball } from './ball.js';
const ball = new Ball({ radius });          // bola com gomos visíveis, giro conforme a velocidade, sombra de contato que encolhe com a altura
world.add(ball.group);
ball.set(x, y, z);                           // o DIRETOR calcula a física e posiciona; a bola gira sozinha pelo deslocamento
ball.update(dt); ball.setVisible(bool); ball.dispose();
```

## 9.3 Diretor — `js/scene/match.js` (+ `js/scene/director/`)

O cérebro da transmissão. Usa `Actors`, `Ball` e `Atmosphere`, e é chamado pela API pública da cena.

- **Jogo corrido**: no modo partida a bola não para entre os lances narrados. Os dois times trocam passes, pressionam, recompõem e disputam no meio, com a posse dividida parecida com `match.stats.possession`.
- **Lance narrado** (`playHighlight(event)`): a jogada em curso evolui para o lance, sem teleporte: o time de `event.side` recupera ou mantém a bola, constrói e chega ao desfecho de `event.type` + `event.kind`. Dura de 4 a 9 s no ritmo 1×. A Promise resolve quando o lance (e a comemoração e o replay, se houver) termina.
- **Tática de verdade**: formação do seu time vem de `state.lineup.formation`; a do adversário é escolhida de forma estável pelo `id`. Linhas compactas que sobem e descem com a bola, linha de impedimento, pressão do mais próximo, cobertura, amplitude com a posse, apoio em triângulo, infiltração, laterais que passam, goleiro no arco entre bola e gol.
- **Quem é quem**: os atores do seu time correspondem a `state.match.onPitch` (posição de cada um em `state.squad`). Se `event.playerId` é seu, o protagonista do lance é aquele jogador. Expulsão (`red`) tira um ator de campo; `onPitch` menor que 11 também.
- **Bola com física**: passe rasteiro com atrito, bola alta com gravidade e quique, domínio, condução colada no pé, chute com curva, desvio, trave, rede balançando (as redes vêm de `stadium.nets`).
- **Arbitragem**: um árbitro que acompanha o jogo e apita; dois assistentes na lateral.
- **Entrada em campo**: o `kickoff` do minuto 0 mostra os times entrando ou perfilados, a festa da torcida (`atmosphere.cue('entrance')`) e a saída de bola. O `kickoff` do 2º tempo e os de depois de gol são curtos.
- **Câmera de TV**: alta, junto à lateral, acompanha bola e recebedores, mantém o sentido do ataque, abre em bola parada, fecha na área. No gol: comemoração, plano aberto da torcida com os fogos e, no ritmo 1× com replays ligados, um replay curto em câmera lenta de outro ângulo.

API pública da cena, acréscimos (o resto da seção 5 não muda):

```js
scene.setMatchPace(n)            // 1 | 2 | 4: velocidade do jogo corrido e dos lances
scene.setReplays(bool)           // padrão true; replays só acontecem no ritmo 1×
scene.setMatchCamera(mode)       // 'tv' (padrão) | 'tatica' (alta, campo inteiro)
scene.onCue = (cue) => {}        // som e interface ouvem o que acontece na imagem, no instante exato
```

## 9.4 Atmosfera — `js/scene/crowd.js` (+ `js/scene/fx.js`)

Torcida viva, bandeiras, sinalizadores, fumaça, papel picado e fogos.

```js
import { Atmosphere } from './crowd.js';
const atmosphere = new Atmosphere({ time, emit, reducedMotion });   // emit(cue): mesma função que alimenta scene.onCue
world.add(atmosphere.group);

atmosphere.fill(spots, STADIUM, homeColors, awayColors, fraction, { level, playerIsHome })   // monta a torcida nas vagas do estádio (stadium.spots), como hoje, mais bandeiras e pontos de fogos
atmosphere.setVisible(bool)
atmosphere.cue(type, data)       // ver tabela
atmosphere.setIntensity(0..1)    // calor do jogo: mais gente pulando e cantando
atmosphere.update(dt)
atmosphere.dispose()
```

| `cue` recebido do DIRETOR | O que a torcida faz |
| --- | --- |
| `entrance` | Festa de entrada: fogos em sequência, fumaça nas cores, papel picado, bandeirão |
| `kickoff` | Volta ao canto normal |
| `attack` `{ side, danger: 0..1 }` | Levanta, braços para o alto, tensão |
| `goal` `{ side }` | Explode: a torcida do time pula, bandeiras, fogos, sinalizadores; a outra murcha |
| `miss` / `save` `{ side }` | Mãos na cabeça de um lado, alívio do outro |
| `foul` `{ side }` / `card` `{ side, color }` | Reclamação e vaia de quem sofreu |
| `halftime` | Senta, movimento calmo |
| `fulltime` `{ winner: 'home' \| 'away' \| null }` | Festa de quem ganhou (fogos de novo), aplauso no empate |

Os fogos precisam aparecer no quadro da câmera de TV: saem de trás das arquibancadas e estouram baixo, por cima da torcida.

## 9.5 Cues — `scene.onCue(cue)`

`cue = { type, side?, x?, power?, ... }`. `side`: `'home'` ou `'away'`. `x`: posição no gramado de −1 (esquerda da tela) a 1, para o som abrir em estéreo.

| type | Quando | Quem emite |
| --- | --- | --- |
| `kick` `{ power, x }` | Todo toque na bola com o pé (passe, chute, tiro de meta) | DIRETOR |
| `header`, `tackle`, `bounce` `{ x }` | Cabeçada, dividida, quique forte | DIRETOR |
| `save` `{ x }`, `post` `{ x }`, `net` `{ x }` | Mão do goleiro na bola, trave, bola na rede | DIRETOR |
| `whistle` `{ kind: 'start' \| 'foul' \| 'half' \| 'end' }` | Apito | DIRETOR |
| `goal` `{ side }` | Instante em que a bola cruza a linha | DIRETOR |
| `near` `{ side, kind: 'miss' \| 'save' \| 'post' }` | Quase gol | DIRETOR |
| `attack` `{ side, danger }` | Jogada chegando ao ataque (no máximo 1 por segundo) | DIRETOR |
| `foul` `{ side }`, `card` `{ side, color }` | Falta marcada; cartão levantado | DIRETOR |
| `entrance`, `halftime`, `fulltime` `{ winner }` | Momentos do jogo | DIRETOR |
| `replay` `{ on: boolean }` | Começo e fim do replay | DIRETOR |
| `firework-launch` `{ x }`, `firework-burst` `{ x, size }` | Subida e estouro de cada rojão | ATMOSFERA |
| `flare` `{ x }`, `confetti` | Sinalizador aceso; chuva de papel | ATMOSFERA |

## 9.6 Som — `js/audio/index.js`

Web Audio. O estádio usa a gravação real de torcida em `assets/audio/mineirao-comemoracao.mp3` (12 s de comemoração no Mineirão, de Félix Blume, que o protótipo Unity registra como CC0) mais síntese: batucada, apito, rojões, bola, reações.

```js
import { audio } from './audio/index.js';
audio.unlock()                    // chamar dentro de um clique; cria ou retoma o AudioContext. Antes disso, tudo é ignorado sem erro
audio.volume, audio.muted         // leitura
audio.setVolume(0..1); audio.setMuted(bool)     // guardados no aparelho
audio.enterMatch({ isHome, attendance, capacity, stadiumLevel })   // liga a cama de torcida e a batucada, do tamanho do público
audio.cue(cue)                    // recebe os cues da cena
audio.setPace(n)                  // 1 | 2 | 4
audio.leaveMatch()                // desliga com fade
audio.enterClub(); audio.leaveClub()   // ambiente leve do clube (passarinho, vento, treino ao longe)
audio.ui(name)                    // 'tap' | 'confirm' | 'cash' | 'build' | 'error': toques curtos de interface
```

## 9.7 Futebol raiz (direção de arte e de som desta rodada)

O jogo tem que ter cara, som e cheiro de futebol brasileiro de raiz, mais forte quanto menor o estádio:

- **Várzea (estádio 0 e 1)**: campo de terra, torcida em pé colada no alambrado ou na beira do campo, barraca de tropeiro ou churrasquinho com fumaça, isopor e guarda-sol, placar manual de madeira com as placas dos números trocadas à mão, juiz e bandeirinhas de bermuda, gandula menino que só devolve a bola, cachorro caramelo dando as caras.
- **Sempre**: bateria na arquibancada (surdo, caixa, repique, tamborim) com os ritmistas visíveis, foguetório na entrada dos times e nos gols (rojão de vara, 12 por 1), bandeirão, faixas com a sigla do clube (nada de nome de torcida real), bandeiras em mastro de bambu, papel picado, rolo de papel, sinalizador e fumaça nas cores.
- **Comemoração raiz**: correr para o alambrado e abraçar a torcida, montinho, aviãozinho, deslizar de joelhos, beijar o escudo, apontar para o céu (o pai). Sem tirar a camisa.
- **Imagem**: referência do Canal 100 nas cenas: câmera baixa na beira do gramado, teleobjetiva, câmera lenta, close na torcida.

Para servir a isso, o `Actors` também veste e anima quem não é jogador:

```js
actors.setLook(i, { outfit: 'kit' | 'keeper' | 'referee' | 'casual' | 'bib', shirt, shorts, socks, skin, hair, number?, cap? })
actors.setProp(i, name, opts)    // 'none' | 'flag' { color, color2 } | 'surdo' | 'tamborim' | 'board' { out, in, led } (placa de substituição: de madeira e giz, ou de LED) | 'card' { color } | 'bucket' (massagista: balde e esponja) | 'cooler' (vendedor com isopor)
```

Poses-base extras (`setStance`): `party` (pulando e cantando), `tense` (mãos na cabeça), `sit`, `drum` (tocando o instrumento que segura), `wave` (agitando a bandeira), `lean` (apoiado no alambrado). Ações extras (`act`): `hug`, `high-five`, `point-sky`, `kiss-badge`, `airplane`, `knee-slide`, `dance`, `kneel` (massagista atende), `raise-board`, `wave-on` (manda entrar).

Número da camisa: do seu time, a posição do jogador em `state.squad` + 1; do adversário, 1 a 11 pela vaga.

A `Atmosphere` usa alguns `Actors` de primeiro plano (ritmistas, porta-bandeiras, torcedores da primeira fila) e informa onde está a festa, para a câmera enquadrar:

```js
atmosphere.focus(side) → { center: Vector3, facing, width, height }   // setor mais animado da torcida de 'home' ou 'away'
atmosphere.setScore(home, away)                                         // placar manual, quando o estádio tem
```

## 9.8 Cenas de corte (segunda etapa, depois que 9.2 a 9.6 estiverem integrados)

```js
scene.playCutscene(name, data) → Promise<void>   // 'entrance' | 'goal' | 'substitution' { out: { id, name, number }, in: {…} } | 'crowd' | 'card' | 'injury' | 'halftime' | 'fulltime' { result }
scene.skipCutscene()
// cue: { type: 'cutscene', name, on: boolean, caption? }  → a interface mostra as tarjas de cinema e a legenda, e some com o resto
```

## 9.9 Narração de rádio (opcional)

`audio.narrate(text)`: quando o jogador liga "Narração de rádio" nos ajustes e a página tem o recurso `tts` (`await claude.use('tts')`, `speak(text, { language: 'pt-BR' })`), os lances principais são falados. O texto continua na tela. Sem o recurso, a opção não aparece.

## 9.10 Estádios (ver `docs/REFERENCIAS-ESTADIOS.md`)

- Lotação por nível do estádio do clube: 80, 500, 5.000, 12.000, 40.000, 70.000. Nomes dos níveis: Terreno herdado, Campo de várzea, Estádio municipal, Estádio do interior, Gigante de concreto, Arena.
- `team.stadiumLevel` (0 a 5) e `team.stadiumStyle` (0, 1 ou 2), estáveis por temporada. `match.venueLevel` e `match.venueStyle`: o estádio onde a partida acontece (em casa: nível do clube e estilo 0).
- `makeStadium(mats, level, look, { style })` em `js/scene/stadium.js`: mesma forma de retorno de hoje (`group`, `spots`, `nets`, `near`, `height`, `setScreen`, `dispose`); `style` muda o desenho dentro do nível.
- Dono de `js/scene/stadium.js` e `dev/estadios.html` nesta rodada: frente ESTÁDIOS.

## 9.11 Cotidiano do clube — `js/scene/life.js`

O clube vive entre os jogos: treino, academia, fisioterapia, base, loja, obra. `js/scene/index.js` já carrega o módulo se ele existir e chama cada método (não é preciso mexer no laço principal):

```js
export function createLife({ world, mats, rig, emit, reduced, renderer, getState, getMode, getHeight, getBuilding, getStadium, wake }) → {
  sync(state, mode)             // depois de todo commit; barato e idempotente
  setMode(mode)                 // 'club' | 'match': na partida tudo some
  update(dt)                    // só no modo clube
  focus(id | null) → boolean    // a interface abriu (ou fechou, com null) uma obra: mostra a cena de perto, com o corte do prédio e gente detalhada, e enquadra a câmera; devolve true se cuidou do enquadramento
  info(id) → { title, lines: [string] } | null   // o que está acontecendo ali agora, em português, para a interface (scene.lifeInfo(id))
  dispose()
}
```

A cena reflete o estado de verdade: quem treina são os jogadores disponíveis de `state.squad`, com o número da camisa (posição no elenco + 1); o tipo de treino segue `state.training.focus`; quem tem `injuredWeeks > 0` está no departamento médico (ou no banco com gelo, se o clube ainda não tem um); o nível de cada obra muda os aparelhos e o tamanho da cena; obra em andamento tem operário trabalhando.

Sons do cotidiano saem como cue: `{ type: 'life', id, sound, near }`, com `sound` em `kick`, `whistle`, `coach`, `weights`, `treadmill`, `water`, `kids`, `till`, `mower`, `hammer`, `bark`, e `near` de 0 (visão geral) a 1 (obra em foco). O `shell` deixa um ouvinte padrão em `scene.onCue` que repassa tudo a `audio.cue`; a tela da partida, ao sair, devolve `scene.onCue` ao valor anterior.

## 9.12 Cenas de corte — detalhe da 9.8

Vivem em `js/scene/cutscenes.js`, chamadas por `Match`: `match.playCutscene(name, data) → Promise` e `match.skipCutscene()` (a API pública `scene.playCutscene` e `scene.skipCutscene` já delega para elas). Durante a cena, o jogo corrido fica suspenso e a cena controla atores, bola, torcida e câmera; ao terminar, o diretor retoma do jeito certo (bola ao centro depois de gol, jogo segue depois de substituição). Emite `{ type: 'cutscene', name, on: true, caption: { title, text } }` no início e `{ type: 'cutscene', name, on: false }` no fim; a interface mostra as tarjas de cinema e a legenda, e um toque pula. No ritmo 2× as cenas encurtam; no 4×, só a de gol, bem curta.

---

# Contrato v1.2 — gestão profunda e IA

Pedido do dono: "trabalhe muito na IA do jogo, nem muito fácil nem muito difícil, mas que o jogador trabalhe a equipe, relacionamento e conexões, cansaço, tudo que hoje o jogo precisa". Frentes: **IA** (`js/sim/**`, `tests/**`) e **UI-GESTÃO** (`js/ui/screens/squad.js`, `market.js`, `league.js`, `js/ui/screens/gestao.js` novo, `css/gestao.css` novo, acréscimos em `js/ui/kit.js`). Tudo da v1 e da v1.1 continua valendo; a API antiga não muda de nome nem de formato, só ganha campos.

## 10.1 Estado (acréscimos)

```js
player += {
  sharpness: 70,          // ritmo de jogo, 0–100: sobe jogando, cai parado
  traits: ['leader'],     // personalidade, 0 a 2 de: leader, professional, ambitious, loyal, joker, quiet, vain, party, hothead, homebody
  role: 'rotation',       // status combinado com o jogador: 'key' | 'starter' | 'rotation' | 'backup' | 'prospect'
  contract: { seasons: 2 },   // temporadas restantes (o salário segue em player.wage)
  yellows: 0, suspended: 0,   // cartões acumulados e rodadas de suspensão
  minutes: 0,             // minutos na temporada
}
state.bonds = { 'p3|p7': 62 }          // entrosamento entre dois jogadores, 0–100 (chave com os ids em ordem); par ausente = neutro (40)
state.lineup += {
  tactics: { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' },
  captainId: 'p1',
}
state.training += { intensity: 'normal' }      // 'light' | 'normal' | 'hard'
state.board = { objective: { target: 4, text: 'Terminar entre os 4 primeiros' }, confidence: 60 }   // meta da temporada e confiança da diretoria e da torcida, 0–100
state.offers = [ { id, playerId, fromTeamId, fromName, price, expiresRound } ]   // propostas de outros clubes por jogadores seus
state.talks = { used: 0, max: 3 }              // conversas individuais por semana
team += { style: { style, pressing, line, tempo, mentality }, coach: { name, profile }, form: 0 }   // cada adversário tem treinador e jeito de jogar
match += { teamTalk: { pre: false, half: false }, opp: { mentality, changes: 0 } }                  // preleções usadas; como o adversário está jogando agora
```

Constantes novas: `TACTICS = { style: ['possession', 'balanced', 'counter', 'direct'], pressing: ['low', 'mid', 'high'], line: ['deep', 'normal', 'high'], tempo: ['slow', 'normal', 'fast'] }`, `ROLES`, `TRAITS` (cada um com `{ id, name, desc }` em português), `INTENSITIES`.

## 10.2 Consultas

```js
chemistry(state) → { overall, lines: { def, mid, att }, links: [ { a, b, value } ], text }   // entrosamento dos 11 titulares; links = pares vizinhos na formação
bond(state, aId, bId) → number
playerMood(state, id) → { morale, label, reasons: [ { text, delta } ], wants: string | null }  // por que ele está assim, em frases curtas
playerFitness(state, id) → { energy, sharpness, risk: 'baixo' | 'médio' | 'alto', text }
playerSocial(state, id) → { friends: [ { id, value } ], rifts: [ { id, value } ] }             // até 3 de cada
contractInfo(state, id) → { seasons, wage, demand: { wage, seasons }, willing: boolean, text }
squadReport(state) → [ { severity: 'info' | 'warn' | 'bad', text, playerId? } ]                // o auxiliar avisa: cansados, insatisfeitos, pendurados, contrato vencendo, panelinha, capitão ausente
scoutReport(state) → { opponent, coach, style, strengths: [string], weaknesses: [string], keyPlayer: { name, pos, text }, form: ['W','D','L'], suggestion: { tactics, mentality, text } } | null
tacticsInfo(state) → { options: { style: [ { id, label, desc } ], pressing: […], line: […], tempo: […] }, fit: { score: 0–100, text }, load: { text } }   // quanto a tática casa com o elenco e quanto cansa
objectives(state) → { text, target, position, status: 'acima' | 'na meta' | 'abaixo', confidence, text2 }
talkOptions(state, id) → [ { id, label, hint } ]            // conversas possíveis agora com esse jogador (vazio se acabaram as da semana)
teamTalkOptions(state, moment) → [ { id, label, hint } ]    // moment: 'pre' | 'half'; vazio se já usada
difficulty(state) → { level: 'normal', text }               // reservado
```

## 10.3 Comandos (mesmo padrão `{ ok, … }` / `{ ok: false, reason }`)

```js
setTactics(state, { style?, pressing?, line?, tempo? })     // vale durante a partida também
setCaptain(state, playerId)
setTrainingIntensity(state, intensity)
setPlayerRole(state, playerId, role)                        // promessa: ele passa a esperar esse tempo de jogo
talkToPlayer(state, playerId, optionId) → { ok, text, effects: [string] }   // elogiar, cobrar, prometer chance, pedir paciência, acalmar briga…
teamTalk(state, optionId) → { ok, text, effects: [string] }                 // preleção antes do jogo ou no intervalo
renewContract(state, playerId) → { ok, wage, seasons }      // aceita a pedida de contractInfo
respondOffer(state, offerId, accept) → { ok, price? }
```

## 10.4 O que tem que acontecer no jogo

- **Entrosamento**: cresce entre quem joga junto e treina junto, mais rápido entre vizinhos de posição e entre amigos; cai com rodízio demais e com briga. Pesa na força dos setores. Contratação nova chega sem entrosamento.
- **Relacionamento**: personalidades combinam ou se estranham; líder segura o vestiário; panelinha se forma; vender o amigo de alguém, barrar o capitão ou quebrar promessa tem custo. Dilemas (`pendingEvent`) nascem disso.
- **Moral com motivo**: tempo de jogo contra o status combinado, resultado, conversa com o treinador, salário e contrato, amigos no time. `playerMood` explica.
- **Cansaço de verdade**: energia cai com minutos, pressão alta, ritmo rápido e treino forte; cansado rende menos, sobretudo no 2º tempo, e se machuca mais. Quem não joga perde ritmo de jogo. Rodar o elenco é necessário, e o banco importa.
- **Cartões e suspensão**, contratos que vencem, propostas de outros clubes, meta da diretoria com consequência (confiança, patrocínio, torcida).
- **Tática com contrapartida**: cada estilo, pressão, linha e ritmo tem vantagem e custo, e casa melhor ou pior com o elenco e com o jeito do adversário (ex.: linha alta sofre com contra-ataque; pressão alta rouba a bola e cansa). O relatório do olheiro dá a pista; quem lê e ajusta leva vantagem real.
- **Adversário que pensa**: cada treinador tem perfil, muda de postura conforme placar e tempo, mexe no time no 2º tempo, sente cansaço e fase ao longo da temporada. Os rivais se reforçam; quem sobe encontra liga mais forte.
- **Dificuldade calibrada por lote**, com quatro perfis de gerente automático: parado (só escala), básico (melhor time, obras, compras), dedicado (roda elenco, conversa, lê o olheiro, cuida de contrato) e apelão (procura exploit). Alvos: o parado estaciona e chega a cair nas divisões de cima; o básico sobe devagar; o dedicado sobe uma divisão a cada 2 ou 3 temporadas e ganha perto de 50 a 60% dos jogos numa liga do seu tamanho; nenhuma escolha isolada (uma tática, um tipo de treino, comprar e vender) domina; o caixa não explode no fim.
