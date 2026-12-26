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
  reading: string | null,              // por que o jogo terminou assim, na voz do auxiliar (gameReading, js/sim/report.js)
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
scene.setProbe(probe | null)      // medidor de desempenho (js/ui/medidor.js): { frame(draw, dt, renderer), shadow() }. null desliga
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

- **Entrosamento**: cresce entre quem joga junto e treina junto, mais rápido entre vizinhos de posição e entre amigos; cai com rodízio demais e com briga. Pesa na força dos setores. Contratação nova chega sem entrosamento. Reforço contratado antes da 1ª rodada da temporada faz a pré-temporada com o grupo e já chega apresentado (`LIFE.bondPreseason`, 44, contra 30 de quem chega no meio do ano).
- **Relacionamento**: personalidades combinam ou se estranham; líder segura o vestiário; panelinha se forma; vender o amigo de alguém, barrar o capitão ou quebrar promessa tem custo. Dilemas (`pendingEvent`) nascem disso.
- **Moral com motivo**: tempo de jogo contra o status combinado, resultado, conversa com o treinador, salário e contrato, amigos no time. `playerMood` explica.
- **Cansaço de verdade**: energia cai com minutos, pressão alta, ritmo rápido e treino forte; cansado rende menos, sobretudo no 2º tempo, e se machuca mais. Quem não joga perde ritmo de jogo. Rodar o elenco é necessário, e o banco importa.
- **Cartões e suspensão**, contratos que vencem, propostas de outros clubes, meta da diretoria com consequência (confiança, patrocínio, torcida).
- **Tática com contrapartida**: cada estilo, pressão, linha e ritmo tem vantagem e custo, e casa melhor ou pior com o elenco e com o jeito do adversário (ex.: linha alta sofre com contra-ataque; pressão alta rouba a bola e cansa). O relatório do olheiro dá a pista; quem lê e ajusta leva vantagem real.
- **Adversário que pensa**: cada treinador tem perfil, muda de postura conforme placar e tempo, mexe no time no 2º tempo, sente cansaço e fase ao longo da temporada. Os rivais se reforçam; quem sobe encontra liga mais forte.
- **Dificuldade calibrada por lote**, com quatro perfis de gerente automático: parado (só escala), básico (melhor time, obras, compras), dedicado (roda elenco, conversa, lê o olheiro, cuida de contrato e da folha) e apelão (procura exploit). As metas e os números em vigor são os do balanço final, logo abaixo.

### Balanço final (v1.9, 25/12): metas

Direção do dono: "mais brando: quando distribuirmos, os jogadores não podem desistir", sem perder "que o jogador trabalhe a equipe".

1. **Depois de subir, quem reforça não cai.** Bate-volta (rebaixado na 1ª temporada depois de um acesso): básico até 10%, dedicado até 3%, parado até 30 a 35%, em toda divisão.
2. **Começo acolhedor.** Básico com mais de 45% de vitórias na Várzea e do meio da tabela para cima no 1º ano de Estadual. O aperto cresce aos poucos: D e C médias, B e A desafiadoras e justas.
3. **Ritmo de subida** (temporadas por acesso): dedicado de 1,8 a 2,3; básico de 2,5 a 3,2; parado de 6 a 9; pelo menos meia temporada entre dedicado e básico; nenhuma alavanca (tática, conversa, rodízio, entrosamento) domina sozinha.
4. **Sem espiral da morte.** Rebaixado, o clube volta: caixa e moral não entram em queda sem saída.
5. **Rede de proteção dentro da história**: regra visível, dose pequena, nenhuma mexe na sorte.
6. **Economia de 30 temporadas**: folha e receita na mesma ordem de grandeza em toda divisão; bem administrado fecha no azul; mal administrado se endivida e sofre consequência gradual; vaquinha pequena; título da Série A disputado depois de dez temporadas.
7. **Público nunca passa da capacidade**, com o corte no fim da conta.

### Balanço final: regras (todas em dados de `js/sim/constants.js`, com teste em `tests/balanco.test.mjs`)

- **Forma da liga** (`BALANCE.rivalEdge`, `rankTop`, `rankLow`): cada divisão tem um pelotão, do favorito ao último, em volta da força de mercado. A distância até o topo segura o ritmo de subida; o fundo é do tamanho de quem acabou de subir. `firstSeason` deixa os sete rivais da estreia dois pontos abaixo da lista de `names.js`: a média deles fica em 32,8 contra 31 do seu time no primeiro dia, e o básico vence 42% na 1ª temporada (com um ponto vencia 37%, menos do que nas temporadas seguintes).
- **Favoritos** (`favorites`, `favoriteStep`): em toda temporada os 2 a 6 rivais mais fortes ficam, no mínimo, no topo do pelotão (`team.favorite`). A liga não amolece com o tempo. Na Série A são seis, colados uns nos outros: o título tem vários candidatos.
- **Clubes em crise** (`crisisClubs`, `crisisDrop`): em toda temporada com queda, um clube a mais do que os que caem chega em crise, abaixo do pelotão (`team.crisis`). A virada anuncia quem são ("Em crise no Estadual: …") e o olheiro avisa. Só cai quem ficar atrás deles. Quem sobe junto com você chega no fundo (`comeUp`); quem cai junto vira favorito (`comeDown`).
- **Perseguição na Série A** (`titleChase`, `state.sim.titleHeat`): cada título seu soma 2 pontos aos favoritos; temporada sem título tira 1; teto de 6,5 (o primeiro favorito chega a 99). O centro e o fundo da tabela não mudam. A virada avisa ("O título mexeu com a Série A: …").
- **Mercado de quem sobe** (`marketFame`): o desconto de reputação do recém-promovido não passa de 1 ponto de força. Um em cada três reforços vem de um rival da liga (`player.formerTeamId`, sem gastar sorteio).
- **Cota de TV** (`BALANCE.quota`): paga na abertura de cada temporada a partir do Estadual (R$ 60 mil, 250 mil, 1,5 mi, 15 mi, 70 mi), do tamanho de uns quatro reforços do nível da liga. No extrato sai em `income.tv`, junto com a cota de cada transmissão aceita.
- **Sem clube** (`freeAgent`, `squadFill`): quem o auxiliar traz para completar o elenco vem 0,7 ponto abaixo da força de mercado e sem pré-temporada; depois de um acesso ele completa 20 no elenco. Na temporada em que chega não tem valor de revenda (`player.freeAgent`): vender é dispensar, por R$ 0, mesmo depois de renovar; não recebe proposta de outro clube nem entra na venda forçada. Ficou para a temporada seguinte, é jogador do clube como outro qualquer. Fecha a brecha de deixar o elenco furar e vender, todo ano, quem chega de graça.
- **Valor de mercado** (`VALUE_CURVE`): dobra a cada 3,5 pontos de força até 76 e cresce mais devagar daí para cima. Um craque de 95 vale R$ 55 mi, não R$ 229 mi.
- **Conversa individual** (`LIFE.talkLift`, `talkSlip`, `talkGames`): acertar a tecla do jogador (cobrança para profissional, ambicioso e líder; paciência para fiel, profissional, caseiro e garoto; elogio para vaidoso, calado e para quem está por baixo) rende 1 ponto de força por 2 jogos; errar tira 0,7. A mesma tecla repetida em menos de 5 semanas não pega.
- **Redes de proteção** (`NETS`): torcida abraça o time em casa no jogo contra a queda da reta final (mando +40%); diretoria só pede a permanência no 1º ano depois de um acesso e cobra pela metade se a meta falhar; empréstimo de emergência com elenco curto (dilema `emergencyLoan`: um clube da divisão de cima cede um reserva até a virada e paga metade do salário; não se vende nem renova); faixa de ocasião de uma marca da praça com 3 semanas seguidas no vermelho, uma vez por temporada; manutenção reduzida para obra maior do que a divisão pede (`idleUpkeep`).
- **Dívida em degraus** (`DEBT`), medida em semanas de folha: no vermelho não contrata nem constrói; com 4, aviso da diretoria; com 6, vaquinha da torcida (metade da dívida, até R$ 8 por torcedor vezes o nível de preços da divisão: na Série A não passa de uns R$ 4 mi); com 8, a federação só registra renovação sem aumento; com 10, a diretoria vende o jogador mais valioso, e repete a cada 4 semanas; com 26, perde 3 pontos e fecha acordo com os credores (a dívida cai para 8 semanas). Tudo uma vez por temporada, menos a venda.
- **Estádio de 100 mil** (seção 22): nível 6 em `BUILDINGS.stadium` (R$ 180 mi, 30 semanas, manutenção de R$ 260 mil, procura por ingresso +30%); `open` diz o maior nível oferecido ao jogador.

### Balanço final: consultas e campos novos

```js
promotionBrief(state) → {                    // pura; para o aviso do acesso e a tela do mercado
  division, divisionName, firstYear, preseason,          // firstYear: temporada seguinte a um acesso; preseason: janela de abertura (rodada 0)
  league: { level, top, bottom, favorites: [ { teamId, name, level } ], crisis: [ … ], yourSize },   // level = média dos rivais; yourSize = rivais no seu nível ou abaixo
  squad: { level, sectors: [ { pos, label, level, gap, starters } ] },                              // titulares, no papel, por setor
  gap, weakest: [ setor ], needed,                         // needed = reforços do nível da liga que fecham a diferença
  market: { better, affordable, level, price },            // nomes da lista que melhoram o time, quantos o caixa paga, força e preço típicos
  text,                                                    // duas ou três frases prontas
}
debtInfo(state) → { level: 'ok' | 'red' | 'warn' | 'bailout' | 'embargo' | 'sale' | 'points', debt, weeks, wages, steps: [ { id, weeks, label, text, reached } ], text, next }
```

- `weekReport.income.tv` e `weeklyForecast().income.tv` (rótulo "Cota de TV"). `startNextSeason` devolve `tvQuota`; `buyPlayer` devolve `preseason`.
- `team.favorite` e `team.crisis` nos rivais; `leagueTable()` traz `penalty` na linha do seu clube quando há pontos tirados (`state.season.penalty`).
- `contractInfo()` traz `embargo` e, para emprestado, `loan: true`; `player.loan = { from }`. Para quem chegou sem clube nesta temporada traz `freeAgent: true` e a frase "Chegou sem clube: se sair nesta temporada, o clube não recebe nada." no fim de `text`; `sellPrice()` devolve 0 e `sellPlayer()` devolve `price: 0`, com a notícia "X foi dispensado.".
- `playerMood()` traz `talkEffect` (frase pronta ou `null`); o resultado de `talkToPlayer` lista o efeito em `effects` ("Força +1 nos próximos 2 jogos"); `player.lift` e `player.liftGames` são internos.
- `buildingInfo()` traz `upkeepText` (manutenção reduzida) e `maxLevel` segue `BUILDINGS[id].open`.
- Internos em `state.sim`: `titleHeat`, `promotedSeason`, `relegatedSeason`, `debt`, `redWeeks`, `localSeason`, `loanWeek`. `migrate` completa todos sem mudar jogo novo; save antigo recebe a liga nova na virada seguinte.

### Balanço final: resultados

Medição: `tools/balanco/painel.mjs` (uso em `tools/balanco/LEIA.md`); retratos em `out/balanco/antes.md` e `out/balanco/depois.md`. Coluna "Depois": lote principal (40 campanhas de 12 temporadas), Estadual (96 de 5), alavancas e redes medidos em 25/12 entre 23:43 e 00:22, com a regra do sem clube e `firstSeason: -1`; lote de 30 temporadas refeito em 26/12 às 00:50 com o estado final (`firstSeason: -2`, o mesmo da candidata 2).

| Medida | Antes (25/12, 20:35) | Depois | Meta |
| --- | --- | --- | --- |
| Bate-volta do básico | 48,8% (Estadual 51%) | 2,4% (7 em 288); Estadual 4,4% (6 em 135); Série C 1 em 40; D, B e A 0% | até 10% |
| Bate-volta do dedicado | 22,7% (Estadual 36%) | 0,3% (1 em 384) | até 3% |
| Bate-volta do parado | 75% | 6,4% (7 em 109); com o clube do dedicado, de 0% a 23% | até 30 a 35% |
| Temporadas por acesso: dedicado, básico, parado, apelão | 2,19; 3,24; 12,5; 5,9 | 1,93; 2,64; 8,7; 4,8. No lote de 30 temporadas, estado final: 1,83 e 2,60 | 1,8 a 2,3; 2,5 a 3,2; 6 a 9; apelão atrás do básico |
| Vitórias do básico na Várzea | 49,6% | de 44% a 47% conforme o lote (45% no conjunto); 1ª temporada 42% no estado final (37% antes do último ajuste) | acima de 45%: na linha, sem folga |
| Posição do básico no 1º ano: Estadual, D, C, B, A | 7,9 de 10; 8,9 de 12; sem dados acima | 5,2 de 10; 4,6 de 12; 5,0 de 14; 6,4 de 16; 7,6 de 18 | meio da tabela ou acima |
| Reforçar no 1º ano de Estadual (mesmo clube, mesma liga): vitórias do básico e do parado | 24,6% e 24,0% | 38,3% e 30,1%; bate-volta 0% e 15% | diferença nítida |
| Depois de uma queda forçada, volta em até 2 temporadas (básico e dedicado) | sem medida | 95% a 100%; ninguém termina no vermelho | sem espiral |
| Série A depois de 10 temporadas, bem administrado (dedicado): campeão; folha sobre receita; caixa mediano; elenco | 69%; 1,64; -R$ 413 mi; 15 | 49%; 1,09; +R$ 46 mi; 18,7 | disputado e no azul |
| Série A depois de 10 temporadas, mal administrado (gastador) e básico: campeão; temporadas no vermelho | sem medida | 42% e 14%; 46% e 52%, com dívida que não passa de umas 12 semanas de folha | consequência gradual |
| Maior vaquinha | R$ 329,6 mi | R$ 4,1 mi | pequena |
| Alavancas do dedicado (parte do ganho sobre o básico): tática, conversa, rodízio, entrosamento | 36%, 20%, 37%, 30% | 38%, 37%, 25%, 25%; acertar a tecla da conversa vale de 10% a 14% | nenhuma domina |
| Duração, dedicado: chega à Série A; 1º título; começa o Templo | sem medida | temporada 10 (206 rodadas); 12 (292); 16 (416) | bem mais longa que a primeira versão |
| Duração, básico: chega à Série A; 1º título; Templo | sem medida | temporada 14 (294 rodadas); 18 (464); não começa em 30 temporadas | |

Na linha ou fora da meta: vitórias do básico na Várzea (44% a 47%); ritmo do dedicado no lote de 30 temporadas (1,83, perto do piso de 1,8); o dedicado ainda vence 49% dos títulos da Série A depois de dez temporadas (os favoritos já batem no teto de força 99); o gastador vence 42% mesmo endividado em 46% das temporadas; só quem cuida da folha junta os R$ 180 mi do estádio de 100 mil.

## 10.5 Troca e escalação (adendo): consultas puras, sem conta na tela

```js
pitchSlots(state) → [ { slot, pos, id, booked, oneFromBan, energyBand, ratingBand } ]   // as 11 vagas, na ordem da formação; na partida, quem está em campo. id null = vaga aberta
subPreview(state, outId, inId) → null | {              // na partida testa a substituição; fora dela, a troca na escalação. null = a simulação recusaria
  before, after, delta,                                // cada um { atk, mid, def, ovr }, com 2 casas; ovr = total, igual a teamStrength
  verdict: 'melhora' | 'igual' | 'piora',
  out, in,                                             // { id, slot, pos (da vaga), ovr, energy, sharpness, tie, improvise, cost }
}                                                      // tie = entrosamento médio com os vizinhos (ou null); cost = pontos de força perdidos fora da posição
subAdvice(state) → [ {                                 // até 3, a mais importante primeiro; [] fora da partida ou sem troca possível
  outId, inId, slot, reason: 'keeper' | 'injured' | 'tired' | 'booked' | 'poor', urgency: 'high' | 'mid' | 'low',
  tag, text,                                           // 'no bagaço' e a frase curta, prontos
  improvise, cost, delta, verdict,                     // improvise: não há reserva da posição
} ]
lineupProblems(state) → [ { kind, playerId, slot, text, blocking } ]   // playerId e slot podem ser null
rotationAdvice(state) → [ { restId, playId, slot, why: 'spent' | 'tired' | 'promise' | 'minutes' | 'rusty', delta } ]   // até 5; [] durante a partida
```

- **Rodízio**: `spent` e `tired` poupam `restId`; `promise`, `minutes` e `rusty` (sem ritmo) dão jogo a `playId`. Cada `delta` já conta com as trocas anteriores: aplicar a lista na ordem, com `setStarter(state, slot, playId)`, soma os deltas. Limiares em `ROTATE` (`swap-data.js`).
- **Última rodada fechada**: `state.lastWeek = { season, round, recovered: [ids], hurt: [ids] }`, quem voltou de lesão e quem se machucou (no jogo ou no treino). `round` = `season.round` depois do fechamento. `null` em jogo novo e em save antigo, até fechar uma rodada; pode citar quem já saiu do clube.
- **Voz do jogador** (`js/sim/voice.js`): `playerMood` traz `says` (a fala, em primeira pessoa) e `topic` (o assunto, em chave: `minutes`, `wage`, `friendGone`, `tired`, `winning`…). A fala não muda dentro da mesma semana se o motivo for o mesmo.
- **Conversa**: `talkToPlayer` → `{ ok, text, effects, tone: 'good' | 'neutral' | 'bad', reply, morale, bond }`. `reply` é a resposta dele; `text` continua sendo a cena contada. `morale` é quanto a moral andou. `bond` só existe em "Fazer as pazes": `{ playerId, delta, value }`; nas outras é `null`.
- **Preleção**: `teamTalk` → `{ ok, text, effects, tone, reactions: [ { playerId, tone } ] }`, uma reação por titular (ou por quem está em campo, no intervalo).
- **Recados**: cada item de `squadReport` traz `kind` e `playerIds` (lista, vazia quando não é de ninguém); `playerId` continua. Tipos: `injured`, `suspended`, `spent`, `tired`, `rusty`, `oneFromBan`, `banned`, `noKeeper`, `angry`, `unhappy`, `minutes`, `promise`, `clique`, `rift`, `apart` (amigos longe um do outro), `noCaptain`, `captainOut`, `contract`, `contractBench`, `offer`, `chemistry`, `training`, `tactics`, `sponsor`.

- `kind` que trava (`blocking: true`): `injured`, `suspended`, `exhausted`, `keeper` (jogador de linha no gol), `missing` (vaga vazia; `slot` é a primeira). Só avisa: `position` (fora de posição), `noKeeper` (nenhum goleiro apto), `short` (menos de onze aptos).
- `lineupIssues(state)` continua devolvendo só as frases, agora tiradas dos itens que travam, na mesma ordem.
- Limiares e textos das sugestões: `js/sim/swap-data.js`.
- `booked` = amarelo neste jogo; `oneFromBan` = pendurado, pela regra real de suspensão. `energyBand` e `ratingBand` são ids de `bands()` → `{ energy, rating }`, listas de `{ id, below, tone: 'bad' | 'warn' | 'good', label }` da pior para a melhor (`below: null` na última). `ratingBand` é `null` enquanto não há nota. `playerFitness` também traz `booked`, `oneFromBan` e `energyBand`, para banco e elenco.
- `reason: 'keeper'`: gol vazio ou com improvisado e goleiro no banco; `outId` é o jogador de linha que dá a vaga.
- **Auxiliar troca sozinho**: `setAutoSubs(state, on)` → `{ ok, on }`, a qualquer hora; `autoSubs(state)` → boolean. Guardado em `state.settings.autoSubs`, desligado por padrão. Ligado, `stepMatch` devolve cada troca como lance: `{ type: 'sub', auto: true, playerId (= inId), playerName, outId, inId, reason, tag, text, side, minute, score, kind: null }`, logo depois do lance que parou o jogo. Esses eventos não contam no teto de 26. Toda troca sai de `subAdvice`, com urgência alta ou média; regras em `AUTO` (`swap-data.js`). A simulação rápida usa a mesma regra, com a chave ligada ou não.
- Sem onze aptos ou sem goleiro, garotos da comunidade completam o time por um jogo, no `startMatch` ou no `autoLineup`. Goleiro fora no meio do jogo sem outro no banco: alguém da linha vai para o gol, pela troca ou, sem troca, na conta da defesa.

## 9.13 Cidade em volta do clube — `js/scene/city.js`

O lote do clube deixa de flutuar no vazio: em volta dele existe uma cidade que cresce junto com o estádio. `js/scene/index.js` já carrega o módulo se existir:

```js
export function createCity({ world, mats, rig, reduced, renderer, getState, getMode, getVenueLevel, wake }) → {
  sync(state, mode)     // depois de todo commit; só reconstrói quando o porte muda
  setMode(mode)         // 'club' | 'match' (na partida, o porte segue o estádio do jogo: getVenueLevel())
  update(dt)            // carros, gente, luzes; barato
  dispose()
}
```

Porte da cidade = nível do estádio (0 a 5), com crescimento contínuo dentro do nível conforme `club.fans`: 0 zona rural, 1 vila, 2 bairro, 3 cidade do interior, 4 cidade grande, 5 metrópole. A cidade veste as cores do clube conforme a torcida cresce (bandeiras nas janelas, muros pintados). Dono: frente CIDADE (`js/scene/city*.js`, `dev/cidade.html`).

---

# Contrato v1.3 — comercial: patrocínios, sócio-torcedor e negócios do clube

Pedido do dono: os patrocinadores fazem parte da economia do clube e aparecem nos LEDs do estádio e na camisa; o shopping pode ser receita do clube; fã-clube da torcida. Frentes: **COMERCIAL-SIM** (`js/sim/commercial*.js`, `tests/commercial*.mjs`, e depois as ligações no resto de `js/sim/`), **UI-COMERCIAL** (`js/ui/screens/finance.js`, `js/ui/screens/commercial.js` novo, `css/comercial.css` novo). A parte 3D (placas, LED, camisa, fachada, negócios na cidade) vem numa etapa seguinte e só lê o estado. Tudo fictício: nenhuma marca real.

## 11.1 Estado

```js
state.sponsors = {
  slots: {                 // propriedades vendidas; null = vaga
    master: deal | null,   // peito da camisa (máster)
    back: deal | null,     // costas e barra traseira
    sleeve: deal | null,   // mangas e ombros
    shorts: deal | null,   // calção
    kit: deal | null,      // fornecedor de material esportivo
    screen: deal | null,   // placar e telão
    naming: deal | null,   // nome do estádio
    training: deal | null, // centro de treinamento e uniforme de treino
    boards: [ deal ],      // placas de beira de campo e muro: quantas couberem no estádio atual (muro pintado na várzea, placa estática, LED nos grandes)
  },
  offers: [ offer ],       // propostas na mesa
  credit: 50,              // credibilidade comercial do clube, 0–100
}
deal = {
  id, slot,
  brand: { id, name, short, sector, tier, colors: { primary, secondary } },   // short: até 10 letras, para camisa e placa; tier: 'local' | 'regional' | 'nacional' | 'global'
  weekly,                  // R$ por semana
  bonus: { win, promotion, title },
  seasonsLeft,             // temporadas restantes
  clauses: [ 'performance' | 'relegation' | 'exclusive' | 'image' ],
  target: number | null,   // colocação exigida pela cláusula de desempenho
  fanEffect,               // quanto a torcida gosta (+) ou torce o nariz (−) para a marca
}
offer = deal + { expiresRound, countered: false }
state.members = { price: 20, count: 0, clubs: 0, campaigns: 0 }   // sócio-torcedor: mensalidade (R$/mês), sócios, fã-clubes espalhados pela cidade, campanhas feitas na temporada
state.ventures = { [ventureId]: { level: 0, buildWeeksLeft: 0 } }  // negócios do clube fora do lote
```

`VENTURE_IDS = ['bar', 'downtown', 'museum', 'mall', 'hotel']`: sede social com bar; loja no centro; museu e tour do estádio; shopping do clube; hotel. `SPONSOR_SLOTS` lista as propriedades na ordem acima. `weekReport.income` ganha `members` e `ventures`; `sponsor` passa a ser a soma dos contratos (mais bônus da rodada).

## 11.2 Consultas

```js
sponsorSlots(state) → [ { slot, label, where, unlocked, lockText, capacity, deals: [ deal ], weekly } ]   // where: onde a marca aparece, em uma frase
sponsorOffers(state) → [ offer + { slotLabel, fitText, risks: [string], replaces: deal | null, penalty } ]   // penalty: multa para trocar o contrato atual
commercialSummary(state) → { weekly: { sponsors, members, ventures, store }, total, credit, lines: [string] }
membersInfo(state) → { count, clubs, price, min, max, weekly, potential, text, canCampaign: { ok, reason }, campaignCost }
listVentures(state) → [ { id, name, desc, level, maxLevel, unlocked, lockText, buildWeeksLeft, weekly, upkeep, next: { cost, weeks, weekly, text } | null, canBuild: { ok, reason } } ]
```

## 11.3 Comandos

```js
acceptSponsor(state, offerId)             // fecha; se a vaga está ocupada, rescinde o atual pagando a multa
counterSponsor(state, offerId, ask)       // ask: 'money' | 'shorter' | 'bonus' | 'no-clause'; uma contraproposta por oferta → { ok, accepted, offer?, text }
dropSponsor(state, dealId)                // rescinde, com multa e perda de credibilidade
setMemberPrice(state, price)
runMemberCampaign(state)                  // gasta dinheiro, traz sócios; limite por temporada
buildVenture(state, id)
```

## 11.4 Regras

- O valor de cada propriedade vem da **exposição**: divisão, torcida, público médio, fase, reputação e credibilidade. A sede (`office`) melhora a negociação e traz mais propostas.
- Escada de marcas com cara de Brasil: comércio do bairro pintado no muro da várzea (padaria, açougue, autopeças), marcas regionais (supermercado, café, cerâmica), nacionais (banco digital, telefonia, cervejaria, montadora) e globais. Um setor por vez nas propriedades de uniforme (duas cervejarias não convivem); marca concorrente pode exigir exclusividade.
- Contrato com prazo, bônus e cláusulas: meta de colocação (não bateu, paga menos ou sai), corte em rebaixamento, exclusividade, imagem (crise do clube derruba). Casa de apostas paga mais, parte da torcida não gosta e pode dar crise. Vender o nome do estádio rende muito e mexe com a torcida.
- Negociação com risco: pedir mais pode render ou fazer a marca desistir; a chance depende da credibilidade.
- **Sócio-torcedor**: receita recorrente que cresce com torcida, humor, resultados e estádio, e cai com mensalidade alta demais. Fã-clubes se espalham pela cidade conforme a torcida cresce e trazem sócios e torcida visitante.
- **Negócios**: cada um destrava com o porte do clube e da cidade (nível do estádio), custa, leva semanas e rende por semana conforme a torcida. O shopping é o maior de todos.
- Dilemas comerciais entram em `pendingEvent` (marca polêmica, patrocinador ameaça sair, concorrente oferece o dobro).
- Calibragem: patrocínio, sócios e negócios juntos ficam entre um terço e metade da receita de um clube bem gerido em cada divisão; nenhuma das três fontes sozinha resolve o caixa.

---

# Contrato v1.4 — fechamento: Brasil 100%, marcas satíricas, patrocínio em cena, dobrável e revisão de texto

Pedidos do dono (25/12): "use nomes e marcas artificiais, pode fazer sátira com analogia às marcas reais"; "os nomes e os comentários devem ser 100% brasileiros; revisão dos textos e da ortografia, com vocabulário de futebol entre o formal e o informal"; "responsividade em celular dobrável, vou jogar num Galaxy Z Fold8"; "patrocinadores nos LEDs do estádio e na camisa"; "esforço maior dos agentes". Tudo das versões anteriores continua valendo.

## 12.1 Tudo brasileiro

- **Escada de divisões** (índices 0 a 5; tamanhos, acessos e quedas não mudam): `varzea` Várzea, `estadual` Estadual, `serie-d` Série D, `serie-c` Série C, `serie-b` Série B, `serie-a` Série A. O jogo vai "da várzea à Série A". Saves guardam o índice, não o nome.
- Nenhum clube, jogador, técnico ou cidade estrangeiro. Saem as listas `ES` e `WORLD` de `names.js`; todas as divisões sorteiam nomes brasileiros, com variedade regional (Nordeste, Norte, Sul, Sudeste, Centro-Oeste) e apelidos de boleiro.
- Clubes inventados com cara de Brasil: Estadual com clubes de cidades do interior; Séries D a A com clubes do país inteiro. Cidades e bairros inventados ou genéricos. Pode haver piscadela por analogia (mascote, cores, jeito), nunca o nome, o escudo ou o apelido oficial de um clube real.
- Continua valendo: nenhum nome que forme o de jogador, técnico ou dirigente conhecido.

## 12.2 Marcas e nomes: artificiais, com sátira

- Toda marca (patrocinador, loja, outdoor, emissora, jornal, fornecedora, banco, casa de apostas, federação, troféu) é inventada. A graça vem **do ramo e do futebol**, não das letras do nome real: lido sozinho, ninguém acha que é a marca verdadeira nem uma imitação (o dono pensa em vender o jogo). Exemplos do tom: banco "Banco Gaveta Funda", entregas "Chegou Quente", atacado "Fardo Cheio", varejo "Lojas Sofá de Canto", aérea "Voo Rasante Linhas Aéreas", material esportivo "Meião Esportes" e "Canela de Ferro", refrigerante "Soluço", streaming "Vira-Noite Filmes".
- Limites: nunca o nome real nem logotipo, tipografia ou mascote real; a piada é com o nome, sem atribuir crime, calote ou defeito a empresa identificável; nada de sátira com religião, política partidária, etnia, gênero ou tragédia; sem palavrão.
- Comércio de bairro continua existindo e não precisa parodiar ninguém (padaria, açougue, autopeças, depósito de material de construção).
- `brand.short` segue com até 10 letras maiúsculas e legível de longe.

## 12.3 Guia de texto (vale para tudo que o jogador lê ou ouve)

- **Português do Brasil**, ortografia vigente, acentuação e crase conferidas. Nunca termo de Portugal: equipa, golo, guarda-redes, relvado, balneário, adeptos, camisola, bancada, época, jornada, canto, fora de jogo, grande penalidade, ecrã, desporto.
- **Dois registros.** Gestão (finanças, contratos, obras, ajustes, tutoriais): claro e direto, quase formal, com o termo certo do futebol (folha salarial, bilheteria, luvas, multa rescisória, janela, acesso, rebaixamento, entrosamento, departamento médico). Bola rolando (narração, notícias, vestiário, torcida, dilemas, legendas das cenas): língua de arquibancada e de rádio, viva e curta, sem palavrão.
- **Vocabulário**: goleiro, zagueiro, lateral, volante, meia, ponta, atacante, centroavante; técnico, treinador ou "professor" na boca do jogador; escanteio, impedimento, pênalti, falta, tiro de meta, lateral, acréscimos, prorrogação; rodada, temporada, tabela, artilheiro, pendurado, suspenso; gíria com medida: na gaveta, tirou tinta da trave, frango, caneta, chapéu, lençol, carrinho, retranca, ferrolho, sufoco, pintura, golaço, matou no peito, bola na rede, é campeão.
- Bordões de narrador são **inventados**: nada de copiar frase que seja marca registrada de narrador, comentarista, programa ou música de torcida real.
- Números no padrão brasileiro (R$ 1.250, 1,5, 45'), frases curtas, sem ponto de exclamação em série, sem emoji. Rótulo de botão cabe no celular (até uns 18 caracteres).
- A revisão mexe só em texto visível e falado: nunca em chave, id, nome de variável, interpolação (`${…}`) ou número de regra. Teste que confere texto é atualizado junto.

## 13. Patrocínio na cena

```js
brandLite = { name, short, colors: { primary, secondary } }
team += { sponsor: brandLite | null }      // máster de cada clube da liga (decorativo, estável na temporada)
match += { branding: {
  venueName,                               // "Arena <marca>" se o nome foi vendido; senão o nome do estádio do mandante
  boards: [ brandLite ],                   // placas do estádio do jogo, na ordem: em casa as do clube; fora, as do mandante (sorteio com semente)
  screen: brandLite | null, naming: brandLite | null,
  shirts: { home: { master, back, sleeve, shorts, kit }, away: { master, back, sleeve, shorts, kit } },   // cada um brandLite | null; home/away = mandante/visitante da partida
} }
```

- A simulação preenche `team.sponsor` (liga nova, virada de temporada, `migrate`) e `match.branding` ao criar a partida. Consulta `clubBranding(state)` devolve o mesmo formato para o modo clube (estádio do jogador, uniforme de treino em `training`).
- A cena lê e desenha: muro pintado à mão (estádios 0 e 1), placas fixas (2 e 3), LED com rodízio e mensagem de gol (4 e 5); moldura do placar e do telão; nome na fachada; máster no peito e marca nas costas dos dois times; colete e portão do CT com a marca de treino; outdoors e negócios do clube na cidade. Sem contrato, a vaga aparece vazia ("ANUNCIE AQUI" no muro, placa em branco), nunca uma marca inventada na hora.
- Custo: no máximo 3 chamadas de desenho a mais e um atlas de textura de até 1024 px; movimento do LED no shader; com `reduced`, LED parado.
- `match.branding` ausente (save antigo no meio de um jogo): a cena cai em `clubBranding` ou em vagas vazias, sem erro.

## 14. Dobrável: Galaxy Z Fold8

O aparelho do dono tem formato passaporte: tela externa de 5,5" em 10:16 (1248 × 1972) e interna de 7,6" em 4:3 (2448 × 1848), deitada por natureza. O jogo roda dentro do app do Claude, que tira altura. Faixas de área útil em px de CSS a cobrir (a densidade muda com o zoom de tela do aparelho):

| Postura | Largura × altura |
| --- | --- |
| Fechado, em pé | 384 a 480 × 520 a 760 (baixo e largo: a altura é o aperto) |
| Aberto, deitado | 800 a 1000 × 540 a 720 (vinco vertical no meio) |
| Aberto, em pé | 600 a 720 × 760 a 940 |
| Mesa (meio dobrado, vinco horizontal) | 600 a 720 × 760 a 940, com a metade de cima e a de baixo separadas |

- Leiaute fluido por **largura e altura da janela**, sem lista de aparelhos: `compacto` (largura < 600), `duplo` (largura ≥ 600: cena de um lado, painel do outro; em pé e alto, cena em cima e painel embaixo), `largo` (≥ 1000). Altura < 620 pede folhas mais baixas, barra e HUD enxutos.
- No `duplo` deitado, a divisão cai no vinco (metade e metade) quando a janela ocupa a tela inteira; nada importante em cima do vinco. Usar `env(viewport-segment-*)` e `device-posture` quando existirem, com reserva por proporção da janela.
- **Modo mesa**: partida e maquete na metade de cima, controles na de baixo. Entra sozinho quando o aparelho informa a postura e também por escolha em Ajustes → Tela: Automático, Celular, Dois painéis, Mesa.
- Abrir, fechar e girar no meio do jogo (até no meio da partida ou de uma cena de corte) não perde estado, não recarrega e não corta a cena: o canvas e as folhas se ajustam em até 300 ms.
- Toque: alvos de 44 px, nada colado na borda arredondada, áreas seguras respeitadas. Resolução da cena limitada para manter a fluidez na tela interna (teto de `devicePixelRatio` e ajuste automático se o quadro cair).
- Conferir em 384×520, 416×600, 440×660, 480×760, 616×800, 704×900, 816×560, 880×600, 932×640, 1000×720 e nos tamanhos de antes (390×844 e 1280×800).

## 15. Donos desta etapa (todos com esforço extra-alto)

| Frente | Arquivos |
| --- | --- |
| COMERCIAL-B | `js/sim/**`, `tests/**`, `docs/COMERCIAL.md`: liga o comercial na economia, marcas satíricas, `team.sponsor`, `match.branding`, `clubBranding`, escada nova e nomes brasileiros |
| PLACAS-3D | `js/scene/stadium*.js`, `js/scene/brands.js` (novo), `js/scene/director/squad.js`, pontos de ligação em `js/scene/match.js`, `index.js`, `life*.js`, `city*.js`, `dev/placas.html` |
| RESPONSIVO | `css/**`, `index.html`, `js/ui/shell.js`, `js/ui/kit.js`, `js/main.js`, ajustes de leiaute nas telas, `js/scene/camera.js` e redimensionamento em `js/scene/index.js`, `dev/dobravel.html` |
| REVISÃO (por último) | texto visível e falado em `js/sim/**`, `js/ui/**`, `js/scene/**`, `js/audio/**`, `index.html` |

---

# Contrato v1.5 — mundo vivo (eventos, arquibancada, arbitragem, rodada ao vivo) e engenharia de áudio

Pedidos do dono (25/12): "eventos: briga de torcidas, sinalizadores, as organizadas com os instrumentos; eventos políticos, como a proibição das bets, que afetou muito os times"; "sem mata-mata, os eventos acontecem ao acaso; uma decisão do juiz contra ou a favor; pesquise para não tomar decisão errada"; "um agente especializado em engenharia de áudio, no jogo e nos menus, para deixar o jogador viciado, como no Brasfoot". Tudo das versões anteriores continua valendo. Acréscimos pequenos às seções antigas: o cotidiano emite `{ type: 'life', id, sound: 'place', near, open, site }` ao abrir e fechar uma obra (9.11); o cue `cutscene` da substituição leva `side` (9.12); cues `wipe` e `clap` existem (9.5).

## 16.1 Estado

```js
state.world = {
  active: [ worldEvent ],        // eventos em vigor (lei, economia, futebol, cidade), cada um com prazo
  rules: {                       // efeito somado do que está em vigor; o resto da simulação só lê daqui
    bannedSectors: [],           // setores proibidos de patrocinar (ex.: 'bet')
    sponsorMarket: 1,            // multiplica o valor de propostas novas de patrocínio
    ticketDemand: 1,             // multiplica a procura por ingresso
    barIncome: 1,                // bar e comida no estádio e nos negócios do clube
    wageDemand: 1, marketPrices: 1, prizes: 1, buildCost: 1, youthGrowth: 1,
    awayFans: true,              // false = torcida única
    flares: 'tolerated',         // 'allowed' | 'tolerated' | 'banned': o rigor do tribunal com sinalizador
    var: false,                  // há árbitro de vídeo na divisão atual
  },
  log: [ { season, round, id, title } ],   // histórico recente
}
worldEvent = { id, kind: 'law' | 'economy' | 'football' | 'city', title, text, started: { season, round }, weeksLeft: number | null, effects: { …parte de rules } }

state.supporters = {             // a torcida organizada do clube (nome inventado)
  name, size,
  relation: 60,                  // relação com a diretoria, 0–100
  heat: 20,                      // tensão, 0–100
  band: 1,                       // bateria: 0 sem instrumentos … 3 bateria completa
  support: { tickets: false, travel: false, instruments: false },   // o que o clube banca
  policy: { flares: 'tolerate', organized: 'welcome' },             // flares: 'tolerate' | 'ban'; organized: 'welcome' | 'restrict' | 'ban'
  record: { incidents: 0, fines: 0 },                               // na temporada
}
state.discipline = {             // tribunal
  closedDoors: 0,                // jogos em casa com portões fechados a cumprir
  sectorBan: 0,                  // jogos com o setor da organizada interditado
  awayBan: 0,                    // jogos fora sem a sua torcida
  touchlineBan: 0,               // jogos com o treinador suspenso (sem preleção e com substituições limitadas)
  pending: [ { id, kind, text, round } ],   // processos esperando julgamento
}
match += {
  stakes: { derby: boolean, decisive: 'title' | 'promotion' | 'relegation' | null, label },
  atmosphere: { organized: 0..1, band: 0..3, flares: boolean, mosaic: boolean, protest: boolean, tension: 0..1, closedDoors: boolean, awayFans: boolean },
  referee: { name, style: 'caseiro' | 'rigoroso' | 'deixa jogar' | 'confuso', var: boolean },
  incidents: [ incident ],       // o que já aconteceu nesta partida, na ordem
  others: [ { homeId, awayId, goals: [ { minute, side } ] } ],   // os outros jogos da rodada, sorteados no começo da partida; o fim da rodada usa estes placares
}
team += { rivalId }              // o rival de cada clube (clássico); o do jogador vale para match.stakes.derby
incident = { minute, kind, side, favors: 'home' | 'away' | null, stops: segundos de jogo parado, text }
```

`incident.kind`: arbitragem `ref:penalty` (pênalti duvidoso marcado), `ref:no-penalty`, `ref:goal-off` (gol anulado), `ref:goal-on` (gol irregular validado), `ref:red` (expulsão rigorosa), `ref:var` (revisão que confirma ou muda); arquibancada `crowd:flares`, `crowd:mosaic`, `crowd:protest`, `crowd:brawl`, `crowd:objects`, `crowd:invasion`, `crowd:chant` (canto que rende punição). O evento de partida que nasce de um incidente leva `event.incident` (o próprio objeto); gol anulado é `event.kind` novo `goal-off:offside` ou `goal-off:var`; os demais reaproveitam os tipos de jogada existentes.

## 16.2 Consultas

```js
worldInfo(state) → { headline, active: [ { id, kind, title, text, left, effects: [string] } ], rules }
supportersInfo(state) → { name, size, relation, relationLabel, heat, heatLabel, band, bandLabel, support, policy, text, risks: [string], asks: [ { id, label, hint, cost } ], costs: { tickets, travel, instruments } }
disciplineInfo(state) → { lines: [string], closedDoors, sectorBan, awayBan, touchlineBan, pending: [ { id, text, when, canAppeal, appealCost } ] }
matchStakes(state) → { derby, decisive, label, text } | null          // do próximo jogo (ou do jogo em andamento)
refereeReport(state) → { name, style, grade, errors: [ { minute, text, favors } ], text } | null   // depois do jogo
liveRound(state) → [ { homeId, awayId, home, away, homeShort, awayShort, score: [h, a], lastGoal: { minute, side } | null } ]   // os outros jogos no minuto atual
liveTable(state) → mesma forma de leagueTable, com os placares do minuto atual
matchFate(state) → 'title' | 'promotion' | 'relegation' | null      // no apito final da última rodada, antes de finishMatch: o que o campo decidiu para o seu clube. Só leitura
```

## 16.3 Comandos (padrão `{ ok, … }` / `{ ok: false, reason }`)

```js
setSupport(state, key, on)            // 'tickets' | 'travel' | 'instruments': custa por semana; melhora relação, festa e caravana
setStandPolicy(state, key, value)     // flares: 'tolerate' | 'ban'; organized: 'welcome' | 'restrict' | 'ban'
talkToSupporters(state, askId)        // reunião com a organizada (opções de supportersInfo().asks) → { ok, text, effects: [string] }
appealPunishment(state, id)           // recorrer: custa, pode reduzir, manter ou piorar → { ok, text }
```

Decisões pedidas ao jogador entram em `pendingEvent` como hoje, com ids `mundo:*`, `torcida:*` e `juiz:*` (ex.: reclamar da arbitragem na coletiva, pedir os áudios à federação ou engolir).

## 16.4 Regras

- **Acaso com causa.** Nada é garantido; a chance sobe com clássico, jogo decisivo, tensão da organizada, público, divisão e política da casa. Erros de arbitragem caem para os dois lados; árbitro `caseiro` puxa de leve para o mandante. Frequência memorável sem cansar: polêmica de arbitragem em cerca de 1 jogo a cada 3, erro que muda o placar em 1 a cada 8 a 10; incidente de arquibancada em 1 a cada 4 a 6 jogos em casa (a maioria é festa: sinalizador, mosaico); briga é rara; 1 ou 2 eventos de mundo por temporada.
- **Tribunal** (nome inventado): multa, perda de mando com portões fechados, setor interditado, torcida única; julgamento algumas rodadas depois, com recurso. Portões fechados: renda zero, sem vantagem de casa, estádio vazio e mudo. Patrocinador com cláusula de imagem reage.
- **Organizada**: festa (bateria, faixa, mosaico, sinalizador) aumenta a vantagem de casa, o público e o espetáculo; tensão alta vira protesto, cobrança no CT e confusão. Bancar ingresso, caravana e instrumento compra paz e barulho e custa dinheiro; reprimir derruba a festa e a relação, e reduz multa.
- **Eventos de mundo**, com instituições inventadas e sem pessoa, partido ou governo real: proibição do patrocínio de apostas (e possível regulamentação temporadas depois), crise que encolhe patrocínio e bilheteria, lei seca no estádio e sua liberação, torcida única em clássico, nova cota de TV, incentivo à base, calendário apertado, obra pública que valoriza a região. Cada um muda `rules` por um prazo e aparece nas notícias com causa e efeito claros.
- **Arbitragem**: todo jogo tem árbitro com estilo; `var` vale nas duas divisões de cima; com vídeo, menos erro fica de pé e o jogo para mais. Depois do jogo, `refereeReport` mostra a nota e os erros. Reclamar em público agrada a torcida e arrisca multa e suspensão do treinador.
- **Rodada ao vivo**: `others` é sorteado no começo da partida com o minuto de cada gol; `liveRound` e `liveTable` mostram o minuto atual; `finishMatch` fecha a rodada com esses mesmos placares.
- **Calibragem**: o saldo médio dos eventos sobre caixa, humor e pontos fica perto de zero; os alvos de dificuldade da seção 10.4 continuam valendo. Nenhum evento tira o controle do jogador sem aviso e sem escolha.
- **Tom**: confusão de arquibancada aparece sem sangue nem ferido em cena; texto de notícia, não de crônica policial. Nada de etnia, religião, orientação ou política partidária.

## 16.5 Cena e som

- A atmosfera lê `match.atmosphere`: setor da organizada com faixa e bateria visível conforme `band`, sinalizador e fumaça conforme `flares`, mosaico, protesto (faixas e torcida de costas), arquibancada vazia com `closedDoors`, sem visitante com `awayFans: false`.
- O diretor encena `event.incident` sozinho, como faz com o gol: cenas de corte novas `var` (`{ decision: 'goal-off' | 'penalty' | 'red' | 'confirmed', side }`: gesto da tela, juiz no monitor, estádio em suspense, decisão) e `trouble` (`{ kind: 'brawl' | 'objects' | 'invasion' | 'flares', side }`: jogo parado, cordão de policiais, fumaça, jogadores pedindo calma). Jogada nova para `goal-off:*` (festa interrompida pela bandeira ou pelo vídeo).
- Cues novos: `{ type: 'incident', kind, side, phase: 'start' | 'end' }`, `{ type: 'var', phase: 'check' | 'decision', decision }`, `{ type: 'atmosphere', band, organized, closedDoors, awayFans, tension }` no começo da partida e quando mudar, `{ type: 'other-goal', important: boolean }` (gol em outro jogo; quem emite é a interface).

## 17. Engenharia de áudio — `js/audio/**`

- **Som de interface com assinatura**: cada gesto responde (toque, aba, abrir e fechar folha, alternar, deslizar, confirmar, negar), sem cansar: variações, volume baixo, nada estridente.
- **Recompensa e expectativa**: caixa registradora na renda, contagem subindo no fechamento da rodada, assinatura de contrato, obra pronta, jogador que evoluiu, subida e descida na tabela, vinhetas originais de gol, vitória, derrota, acesso, título e queda; rufar antes de revelar resultado; "plim" de gol em outro jogo, com versão especial quando o gol mexe com a sua posição.
- **Partida**: organizada com bateria no nível de `band`, estádio vazio e com eco em portões fechados, suspense do vídeo, tumulto, cantos mais fortes em clássico e decisão.
- **Mixagem e masterização**: grupos (interface, clube, torcida, bateria, efeitos, voz, música), volumes separados em Ajustes (Geral, Torcida, Efeitos, Interface, Música), prioridade e abaixamento automático, limitador no fim, equalização para alto-falante de celular e para fone, alvo de volume por cena, nada estoura e nada some.
- **Música**: cama rítmica opcional nos menus (percussão brasileira gerada por síntese), com volume próprio e desligável; só fica ligada por padrão se ficar boa.
- API: `audio.ui(name)` com a lista completa de nomes; `audio.commit(prev, next)` (a interface chama depois de cada comando; o áudio compara os estados e toca a recompensa certa); `audio.setMix({ … })`; ligação por delegação de eventos em `js/audio/ui.js`, sem espalhar chamadas pelas telas; atributo `data-sound` para casos especiais. Vibração curta do aparelho nos momentos fortes quando houver suporte, desligável.
- Tudo sintetizado ou das gravações que já estão em `assets/audio/`; nenhum arquivo novo baixado, nenhuma melodia, vinheta ou bordão existente copiado.

## 18. Donos (esforço extra-alto)

| Frente | Arquivos |
| --- | --- |
| EVENTOS-SIM | novos `js/sim/world*.js`, `js/sim/stands.js`, `js/sim/referee.js`, `js/sim/live.js`, `tests/world*.mjs`, `docs/EVENTOS.md`; depois a ligação no resto de `js/sim/` |
| EVENTOS-CENA | `js/scene/crowd*.js`, `fx.js`, `cutscenes-events.js` (novo), ligação em `cutscenes.js`, `match.js`, `director/**`, `dev/eventos.html` |
| EVENTOS-UI | `js/ui/screens/world.js` (novo), `css/mundo.css` (novo), ligação em `club.js`, `match.js`, `league.js`, `shell.js`, `dev/mundo.html` |
| ÁUDIO | `js/audio/**`, `dev/som.html`, linhas de ligação em `js/ui/shell.js` |

---

# Contrato v1.6 — imprensa

Pedido do dono (25/12): "a imprensa: jornais, rádio, TV e até canais no YouTube (com outro nome); a imprensa influencia muito o futebol". Tudo das versões anteriores continua valendo.

## 19.1 Estado

```js
state.press = {
  outlets: [ outlet ],       // veículos que cobrem o clube nesta divisão (mudam ao subir ou cair)
  pressure: 30,              // pressão sobre o treinador, 0–100
  hype: 40,                  // badalação do clube, 0–100
  feed: [ story ],           // matérias recentes, a mais nova primeiro (até 40)
  ratings: { [playerId]: grade },    // nota da imprensa no último jogo, 0 a 10
  conference: null | { moment: 'pre' | 'post', questions: [ question ], answered: [ id ] },
  rumors: [ { id, kind: 'in' | 'out' | 'coach', playerId?, outletId, text, expiresRound } ],
  tv: null | { round, outletId, fee, kickoff },   // jogo escolhido para a transmissão
  silence: 0,                // semanas de lei do silêncio em vigor
  exclusives: 0,             // exclusivas dadas no mês
}
outlet = { id, name, kind: 'jornal' | 'radio' | 'tv' | 'portal' | 'canal', tone: 'serio' | 'popular' | 'corneta' | 'chapa-branca', reach: 0..1, stance: -100..100, persona: { name, role } }
story = { id, round, outletId, kind: 'manchete' | 'cronica' | 'notas' | 'opiniao' | 'boato' | 'bastidor' | 'entrevista' | 'video', title, text, mood: -2..2, about: { playerId?, teamId?, topic? }, hot: boolean }
question = { id, outletId, text, answers: [ { id, label, tone, hint } ] }
```

## 19.2 Consultas

```js
pressInfo(state) → { pressure, pressureLabel, hype, hypeLabel, text, outlets: [ outlet + { kindLabel, toneLabel, stanceLabel, reachLabel } ] }
pressFeed(state, { limit?, kind?, outletId? }) → [ story + { outletName, outletKind, when } ]
matchPress(state) → { headline, stories: [ story ], ratings: [ { playerId, name, grade, note } ], star, flop } | null   // repercussão do último jogo
conferenceInfo(state) → { moment, questions: [ question + { outletName, persona } ], remaining } | null
rumorMill(state) → [ { id, text, outletName, about, options: [ { id, label, hint } ] } ]
tvOffer(state) → { round, opponent, outletName, fee, kickoff, effects: [string] } | null
pressActions(state) → { exclusive: { ok, reason, outlets: [ … ] }, silence: { ok, reason, weeks }, openTraining: { ok, reason, cost } }
```

## 19.3 Comandos (padrão `{ ok, … }` / `{ ok: false, reason }`)

```js
answerPress(state, questionId, answerId) → { ok, text, effects: [string] }   // coletiva
skipConference(state) → { ok, text, effects }                                // sair sem falar também é escolha
answerRumor(state, rumorId, optionId)       // 'deny' | 'confirm' | 'silence'
giveExclusive(state, outletId)              // melhora a boa vontade daquele veículo; os outros reclamam
setSilence(state, weeks)                    // lei do silêncio: blinda o elenco, azeda a imprensa
openTraining(state)                         // treino aberto para a imprensa e os canais: badalação sobe, o adversário vê
respondTv(state, accept)                    // aceitar a transmissão: cota e exposição, horário pior e menos público
```

## 19.4 Regras

- **A cobertura cresce com a divisão**: na Várzea, rádio comunitária, jornal do bairro e o canal de vídeo de um torcedor; no Estadual, jornal da cidade, rádio AM e portal; nas Séries D e C, TV regional e portais; nas Séries B e A, TV aberta, canal esportivo, mesa-redonda e grandes canais de vídeo. Cada veículo tem tom (sério, popular, corneteiro, chapa-branca), alcance e boa vontade com o clube.
- **Depois de cada jogo**: manchete, crônica, notas dos jogadores, o craque e o pior em campo. **Durante a semana**: opinião, bastidor, boato de mercado (verdadeiro ou não), vídeo do canal de torcedor. Texto por modelos com variação, sempre coerente com o que aconteceu (placar, quem jogou, arbitragem, arquibancada, mercado, dinheiro).
- **Efeito real e moderado**: a pressão sobe com resultado abaixo da meta e com crise, e desce com vitória; pressão alta acelera a queda de confiança da diretoria e do humor da torcida e agita o vestiário (o vaidoso cresce com elogio e sente a crítica; o quieto detesta holofote; o líder segura). A badalação puxa público, valor de patrocínio e pedida salarial. Boato de saída mexe com o jogador até ser respondido. Transmissão paga cota e dá exposição ao patrocinador, com horário pior e menos gente no estádio.
- **Coletiva** antes e depois de jogo importante (não em todo jogo): 2 ou 3 perguntas, cada resposta com contrapartida clara (blindar o elenco, cobrar em público, humildade, confiança, provocar o rival, reclamar do juiz). Provocação vira motivação do adversário; reclamação pode ir ao tribunal.
- **Trato com a imprensa**: exclusiva, resposta atravessada, lei do silêncio e treino aberto mudam a boa vontade de cada veículo; veículo de mal com o clube cobre pior a mesma notícia.
- **Tudo inventado**: nomes de veículos por paródia de nome (12.2); a plataforma de vídeo tem nome próprio inventado; personagens fictícios (o corneteiro, a repórter de campo, o ex-jogador comentarista, o dono do canal). Nenhum jornalista, emissora, programa, canal ou bordão real, nem imitação reconhecível de pessoa real.
- Saldo médio dos efeitos perto de zero; alvos da 10.4 preservados; decisões pedidas ao jogador respeitam a fila de dilemas.

## 19.5 Cena, som e interface

- **Cena**: cabine de rádio (na várzea, mesa com guarda-sol e microfone), tribuna de imprensa, câmeras e caminhão de transmissão quando há TV, repórter de campo; sala de coletiva na sede com painel de patrocinadores ao fundo; cenas de corte `interview` (zona mista com o craque do jogo) e `conference`.
- **Som**: vinhetas originais de rádio e de TV, burburinho e flashes da coletiva (cue `{ type: 'press', kind }`).
- **Interface**: banca com capas de jornal, rádio, mesa-redonda e canal de vídeo com miniaturas exageradas; notas dos jogadores; termômetro de pressão e de badalação; coletiva; boatos no Mercado.

Donos: IMPRENSA-SIM (`js/sim/press*.js`, `tests/press*.mjs`, `docs/IMPRENSA.md`), IMPRENSA-UI (`js/ui/screens/press.js`, `css/imprensa.css`, `dev/imprensa.html`), IMPRENSA-CENA (`js/scene/press*.js`, `cutscenes-press.js`, acréscimos em `stadium*.js` e `life*.js`).

## 19.6 Esclarecimentos da imprensa (v1.7)

- **Humor para a cena**: a cena lê só números. `story.mood` vai de −2 a 2 (19.2); a pressão vem de `pressInfo(state).pressure` (0 a 100). Não existe humor em palavra nem em V/E/D.
- **Rodadas**: `press.tv.round`, `story.round` e `press.ratedRound` usam a mesma base de `match.round` (a rodada da temporada, **começando em 0**, como a simulação grava; as telas mostram `round + 1`).
- **Notas no apito final**: ao encerrar a partida, a simulação grava no mesmo passo as notas (`press.ratings`), `press.ratedRound = match.round` e, se houver, a coletiva `post`. A cena só usa as notas quando `press.ratedRound === match.round`.
- **Nomes**: nenhuma tela e nenhuma cena escreve nome de veículo ou de plataforma à mão; o nome vem de `pressInfo(state)` (`outlets[].name`, `platform`).
- **Consultas e campos fechados na fase B**: `matchRatings(state)` → `[{ playerId, rating, trend }]` (`rating: null` antes dos 15 minutos; no apito, igual à nota gravada). Extrato da semana: `income.extras` (receitas avulsas), `expense.fines` (tribunal e rescisão) e `expense.misc` (campanha, recurso, dilema pago); o extrato fecha depois do tribunal, do comercial e da imprensa, e o caixa do relatório é sempre `state.club.money`.

# 20. Lances decisivos de dentro do campo (v1.7)

Decisão do Igor em 25/12/2026: *"temos a visão top down, essa não tem como deixar igual ao jogo real, porém em uma falta decisiva (no caso se for gol) mostra uma visão de dentro do campo, isso para pênaltis, cruzamentos, defesas de goleiro decisivas"*.

## 20.1 Regra

- **Bola rolando**: visão de cima (a câmera de `director/tv.js`), limpa e legível. Não tenta imitar transmissão.
- **Lance decisivo**: a câmera desce para o gramado e o lance acontece ali, ao vivo, com planos baixos e perto (atrás do batedor, atrás do gol, linha de fundo, lateral rasteira). Depois volta para a visão de cima ou entrega para a cena `goal`.
- **O que é decisivo**: falta direta que vira gol; todo pênalti (gol, defesa, fora, trave); cruzamento ou escanteio que termina em gol de cabeça ou de voleio; defesa do goleiro que pesa (placar apertado, fim de jogo, clássico ou decisão por `match.stakes`, ou pênalti). O resto do jogo continua de cima.
- **Dose**: limite por partida e intervalo mínimo entre sequências, para não virar desfile de cortes. Em 2× as sequências encurtam; em 4× só o gol, bem curto. `reduced` tira câmera lenta e balanço. Com as cenas desligadas nos Ajustes, nada disso roda.
- **A cena nunca decide resultado**: o desfecho é o do evento da simulação. Se a sequência falhar, o lance cai no roteiro de cima que já existe.

## 20.2 Quem faz o quê

| Frente | Arquivos | Papel |
| --- | --- | --- |
| LANCE-DECISIVO | `js/scene/director/**`, `js/scene/keyplays*.js`, `dev/lances.html` | regra do que é decisivo, roteiros, planos de câmera, bola, rede, transições |
| ANIM-JOGO | `js/scene/moves-play*.js`, registro em `actors-moves.js`/`actors.js`, `dev/anim-jogo.html` | gestos de bola parada, goleiro, barreira, cruzamento, finalização e reação curta |
| ANIM-FESTA | `js/scene/moves-show*.js`, `cutscenes-goal.js`, `cutscenes-game.js`, `cutscenes-party.js` | comemoração e reação longa, coladas no fim do lance |
| ANIM-TORCIDA | `js/scene/crowd*.js`, `js/scene/fx.js` | arquibancada viva atrás do lance |
| ZOOM-ATORES | `js/scene/actors-body.js`, material e uniforme em `actors.js` | boneco que aguenta close, nos mesmos 17 ossos |

A ficha dos gestos (nomes, duração, instante do contato, de onde a bola sai) fica em `docs/ANIMACOES.md`.

## 20.3 Cues

As sequências reutilizam `whistle`, `near`, `save`, `post`, `goal` e `cutscene`. Cue novo só com registro aqui: `{ type: 'keyplay', kind: 'free-kick' | 'penalty' | 'cross' | 'save', phase: 'setup' | 'run' | 'strike' | 'result', side, x, outcome }` (`x`: lado do campo do gol do lance; `outcome` só em `result`: `'goal' | 'save' | 'miss' | 'post'`). A tensão antes da batida e o estouro depois são do áudio; a torcida responde por fase. A rede animada é da LANCE-DECISIVO; traves e ferragens, da ZOOM-ESTÁDIO. `js/scene/director/tv.js` (níveis 1 e 2 e replay) é da frente CÂMERA-TV, sem mudar a API usada pelas cenas (`shot`, `aim`, `look`, `cut`).

## 20.4 Três níveis de câmera (v1.7, referências do Igor)

1. **Jogo corrido**: transmissão alta, da lateral, aberta; jogadores pequenos; lê-se o desenho do time. É a visão de cima de hoje.
2. **Lance importante com a bola rolando** (chegada à área, drible, último passe, finalização em jogada, contra-ataque): a câmera de transmissão **fecha e gira para o gol, sem corte**; a grande área em perspectiva, o gol na borda do quadro, jogadores num tamanho em que se vê o drible e a batida. Em tela em pé, diagonal. Frequente e barato.
3. **Bola parada decisiva e defesa decisiva**: **corte para dentro do campo**. Pênalti: câmera alta atrás do batedor, gol no alto com o goleiro na linha, a meia-lua embaixo com os jogadores esperando, placas e torcida atrás do gol. Escanteio e cruzamento: câmera baixa atrás de quem bate, bandeirinha e bola no primeiro plano, a área e o gol no plano médio. Falta: câmera baixa atrás do batedor, barreira pulando, goleiro armado, **rastro leve mostrando a curva da bola**.

Cada plano é composto para três formatos a partir da área livre da interface (`rig.free()`): em pé (416×537, 390×844), dobrável aberto (932×640) e tela larga 16:9 (1280×720, 1920×1080). As referências servem só para posição de câmera: nada do visual, da interface ou das marcas de jogo comercial entra no nosso.

## 20.5 Computador

Decisão do Igor em 25/12/2026: *"Considere que há a versão de desktop, pense nesses detalhes também."* O computador é alvo de primeira classe (não uma tela de celular esticada): leiaute largo, mouse, teclado e qualidade gráfica mais alta. Dona: frente DESKTOP (`js/ui/layout.js`, `js/ui/keys.js`, `css/desktop.css`, controles em `js/scene/camera.js`, qualidade em `js/scene/index.js`); os detalhes ficam na seção 21, escrita por ela. Toda frente de tela e de cena testa também em 1280×800 e 1920×1080.

# Adendo v1.7 à seção 16 (mundo vivo), a partir do relato da EVENTOS-SIM

- **Dilemas com três saídas**: `juiz:erro`, `torcida:cobranca` e a sentença com portões fechados têm três opções; a segunda nunca cobra dinheiro. As demais continuam com duas. A interface mostra bem duas ou três e desabilita, com o motivo, a opção que o caixa não paga.
- **Fila de dilemas**: assunto do jogo recém-acabado e sentença com prazo furam o intervalo de três semanas e adiam os outros dilemas.
- **Campos e valores novos**: evento de partida `type: 'incident'`; `world.rules.recovery`; `world.facts`; `report.world`; decisões de vídeo `no-penalty` e `no-red`. A lista completa de `type` e `kind` fica em `docs/EVENTOS.md`.
- **Torcida única** vale só no clássico; o setor proibido de patrocínio se chama `apostas`.
- **Portões fechados**: a vantagem de casa cai pela metade (multiplicador 0,5 em dados), não a zero: a pesquisa da frente mostrou queda parcial em jogos sem público.
- **Nomes**: a federação é a "Federação Geral da Bola"; menção a banco fica sem nome ou lê o catálogo.

---

# 21. Computador

O computador é alvo de primeira classe (pedido do dono, 25/12). Navegação lateral à esquerda, cena no meio, coluna de trabalho à direita, folhas em janela.

## 21.1 Leiaute

- `js/ui/layout.js` grava `data-desk` em `<html>` quando a janela passa de 1100 px sem vinco nem tablet deitado, e `data-screen` com a tela aberta. Janela menor cai em dois painéis (600 a 1100) ou no leiaute de celular (menos de 600).
- Largura da coluna (`deskColumn`): de leitura em Clube e Jogo (35% até 1500 px; depois 38%, no máximo 800); de trabalho em Elenco, Liga e Mercado (55%, no máximo 1020). A partir de 640 px de conteúdo, `duo()` e `.rows-2` abrem em duas colunas.
- Regras só de computador ficam em `css/desktop.css`, sob `[data-desk]`; as de mouse, sob `@media (hover: hover) and (pointer: fine)`. As telas usam `@container painel` e `@container folha`, nunca largura de janela.
- Variáveis: `--rail` (navegação lateral), `--read` (largura máxima de texto), `--sheet-w` (janela), além das da seção 14.
- Folha comum encosta à direita, em cima da coluna. Ajustes, atalhos e dilemas abrem no meio.
- Tamanhos de teste: 1280×800, 1440×900, 1920×1080, 2560×1080; 1110×640, 1000×720 e 560×800 (janela pequena); 2400×1350 e 1280×720 (zoom de 80% e 150%). Bancada: `dev/desktop.html`.

## 21.2 Teclado — `js/ui/keys.js`

| Tecla | Faz |
| --- | --- |
| Espaço, Enter | Continuar ou jogar; na partida, pausar |
| `1` a `5` | Clube, Elenco, Jogo, Liga, Mercado |
| `1` `2` `4` | Velocidade, durante a partida |
| `P` `S` `V` `R` | Pausa, substituição, câmera, replays |
| `M` `F` `?` `F10` | Som, tela cheia, ajuda, Ajustes |
| `Esc` | Fecha a folha, pula a cena, sai de "ver de perto" |
| Setas, `Tab` | Andam por abas e listas; sem nada em foco, rolam |

```js
const off = registerKeys([{ key: 'n', label: 'Próximo jogador', group: 'Elenco', run: () => …, when: () => true, sheet: false }]);   // off() no unmount
```

- Botão com `data-act` `pause`, `sub`, `camera`, `replays`, `sound`, `play`, `second`, `resume`, `close`, `continue` ou `next` já tem atalho. `data-key="next"` marca o botão que Espaço aciona, inclusive dentro de folha; nunca em botão que gasta dinheiro.
- Espaço e Enter andam uma tela por toque: tecla presa não repete, há 450 ms entre dois avanços, o botão precisa estar na tela há esse mesmo tempo e nada avança com dilema na fila (`holdNext`, ligado pelo shell).
- Nada funciona dentro de campo de texto nem com Ctrl, Alt ou Cmd. Os atalhos se desligam em Ajustes → Tela.
- `data-tip="texto"` põe dica ao passar o mouse; botão só com ícone usa o próprio `aria-label`.

## 21.3 Mouse na cena — `js/scene/camera.js`

Clique abre a obra; duplo clique voa até ela (no chão, volta à vista geral); arrastar move; botão direito ou Alt e arrastar gira; roda aproxima no ponto do cursor. No touchpad, dois dedos movem e a pinça aproxima. Na partida a roda aproxima a vista de cima (duplo clique desfaz) e não mexe em planos de corte nem replay. Toque continua como na seção 14.

## 21.4 Qualidade gráfica — `js/scene/quality.js`

```js
import { quality, onQuality } from './quality.js';
quality.level      // 'alta' | 'media' | 'baixa'
quality.near       // 1 | 1 | 0      detalhe de perto
quality.crowd      // 1 | 0.8 | 0.5  riqueza da torcida (gestos, bandeiras, malha), nunca a lotação
quality.shadows    // 4096 | 2048 | 1024
quality.ratio      // teto de resolução; quality.msaa: suavização, só ao abrir o jogo
const off = onQuality((q) => …);     // o nível pode mudar com o jogo aberto
```

- Escolha em Ajustes → Tela: Automática, Alta, Média, Baixa; guardada em `legacyfc.grafico.v1`, fora do save. A cena já aplica resolução, sombra e `near`; `crowd.fill` recebe `detail: quality.crowd` e cabe à torcida usar.
- Automática começa na média. Computador com folga por uns 8 segundos sobe para a alta, uma vez só; quadro lento baixa a resolução em degraus e, no piso, o nível.

# 22. O estádio de 100 mil (nível 6 do estádio, v1.8)

Decisão do Igor em 25/12/2026: ele viu um rival com "150 mil" na primeira versão (era conta errada) e pediu o estádio grande para o próprio clube: *"Pode criar! Capricha no design! Usa aqueles estádios árabes futuristas da copa de 2030 como referência."*

## 22.1 Regra de jogo

- **Sétimo degrau do estádio (nível 6): 100.000 lugares.** É a obra dos sonhos do fim de jogo: só o clube do jogador pode ter; os rivais continuam indo até o nível 5 (70 mil).
- **Exige** estar na Série A e ter o nível 5 pronto; custo, prazo e manutenção altos, definidos pela frente de balanço para serem uma meta de várias temporadas (e uma válvula para a economia do fim de jogo: mais bilheteria e mais patrocínio com a casa cheia).
- Tudo que hoje é tabela por nível de estádio (0 a 5) passa a aceitar 6: dados com sétima posição, ou `Math.min(nivel, 5)` onde o comportamento do 5 serve. `migrate` não muda jogo novo; save antigo continua abrindo.

## 22.2 Desenho

Fictício, **sem copiar estádio de verdade**; as referências dão só os traços:
- **Cobertura em tenda**: um manto claro e translúcido, com picos, apoiado em colunas inclinadas, com trama de treliça; à noite acende por dentro como uma lanterna.
- **Dois paredões de lance único atrás dos gols** (o fundo das câmeras de pênalti e falta, seção 20.4) e arquibancadas laterais em mais de um lance.
- **Pele de vidro furta-cor e metal** com faixa contínua de LED nas cores do clube e o escudo no topo; anel de luz no beiral.
- Jardim e praça sob a borda da tenda; alma brasileira por dentro (charanga, faixas, o setor da organizada).
- Cabe no mesmo lote do estádio (`PLOTS.stadium`, 57 × 46) e respeita as medidas do gol e do gramado.
- Mesmas portas de saída dos outros níveis (`makeStadium`, `spots`, `nets`, frentes de setor da torcida, placas, lente de perto, `setSponsors`, `flash`, `setPress`), para torcida, imprensa, câmeras e lances funcionarem sem código novo.

## 22.3 Quem faz

Simulação e economia: BALANÇO-FINAL. Modelo 3D e encaixe: ZOOM-ESTÁDIO (`js/scene/stadium*.js`). Cartão da obra no Clube e textos: frentes de telas e de textos. Som de casa com 100 mil: ÁUDIO.

---

# 23. Escala da partida: proporção real (v2.1)

Pedido do Igor (25/12, 23h47): o campo estava pequeno para os bonecos. A partida passa a ter proporção de futebol de verdade. Detalhe e tabela completa em `docs/ESCALA.md`; dona: frente ESCALA.

## 23.1 A régua — `js/scene/scale.js`

Módulo puro (sem Three.js, sem DOM), fonte única de medidas da partida.

- **A chave** `scale.real`: desligada por padrão (proporção antiga, a que está no ar). Liga por `?escala=real`, pela preferência de Ajustes → Tela (`setEscala(bool)`, `escalaPref()`; vale na carga seguinte), por `ESCALA=real` no node ou por `globalThis.__ESCALA`. É lida uma vez, na carga; não muda no meio da sessão. O padrão é a constante `PADRAO` no alto do arquivo.
- **O mundo da partida é em metros e o corpo do ator não muda** (1,85 de altura média): `M = 1`, `m(x)`. Com a chave, o gramado tem 105 × 68, o gol 7,32 × 2,44, e a bola 0,14 de raio.
- `CAMPO` é o campo da partida nesta sessão (`REAL` ou `ANTIGA`); `MAQUETE` é sempre `ANTIGA`: **a visão do clube continua a miniatura**. Campos: `a`, `b`, `box`, `six`, `spot`, `circle`, `arc`, `corner`, `line`, `apron`, `goal`, `ball`, `flag`, `out`, `edge`, `v`, `vmax`, `g`, `roll`, `kick`, `kx`, `kz`.
- Pontes da grade antiga (32 × 21) para o campo da partida, identidade sem a chave: `fx(v)` (x, preserva círculo, áreas, marca e linha de fundo), `fz(v)` (z, proporcional), `fzg(v)` (z na boca do gol e na área: preserva trave e áreas), `fy(y)` (altura de bola em relação ao travessão), `fl(v)` (comprimento tático). `sel(naReal, naAntiga)`. `PITCH`: os números soltos (`gx, bz, spot, boxX, boxZ, circle, gw, gh`).
- `GENTE` (degrau, assento, guarda-corpo, alambrado, placa de 1 m, banco de reservas, túnel, refletor), `RECUO[porte]` (do campo à torcida), `BEIRA` (treinador, banco, quarto árbitro, troca, aquecimento, fotógrafo, gandula), `LIMITES` (velocidades humanas e da bola).
- `ENTORNO` (3,281 com a chave): na partida, lote, prédios do clube e cidade são ampliados por este fator em volta do centro do estádio.

## 23.2 Regra (vale para toda frente que põe algo no campo ou em volta dele)

1. **Posição de campo sai das constantes da régua, nunca de número fixo.** `CAMPO.*`, ou `GX, BZ, GW, GH, BOX_X, BOX_Z, SPOT, R` de `director/const.js` (mesmos nomes de sempre; passam a acompanhar a chave). Ponto genérico herdado: `fx()`, `fz()`.
2. **Distância de corpo é separada da de campo**: entre dois bonecos, do pé à bola, altura e recuo de câmera atrás do batedor, degrau, placa. É em metros (`m()`) e não cresce com o campo.
3. **Tempo vem de velocidade humana**: gente até `CAMPO.vmax` (arranque de 8,5 m/s), bola dentro de `CAMPO.kick`, gravidade `CAMPO.g`. Ritmo se acerta encurtando o caminho, não acelerando o boneco.
4. **Estádio da partida e estádio da maquete** são desenhos diferentes com a chave ligada: construtor recebe a régua por parâmetro (`regua(true | false)`).
5. **Sem a chave, tudo dá exatamente o número de hoje.** Toda prova roda nas duas proporções.

## 23.3 Donos

ESCALA: `scale.js`, `layout.js`, `stadium-turf.js`, `stadium-field.js`, `stadium-goal.js`, `ball.js`, `director/{ballsim,director,plays,brain,const,squad,shots}.js`, `docs/ESCALA.md`, `dev/escala.html`, `tools/prova-escala.mjs`. Estádios: ESTÁDIO-ESCALA. Torcida: FESTA. Câmera: CÂMERA-TV. Lances decisivos: LANCE-DECISIVO. Céu e luz: CLIMA. Beira do campo: DIA DE JOGO e MASCOTE-BEIRA. Ajuste na tela: POLIMENTO-UI.

## 23.4 Corte para o lance, cenário da partida e provas

- **Corte para o lance** (só na proporção real): para um lance narrado durar o mesmo que hoje num campo de 105 m, ele começa perto. Se a bola está a mais de 24 m do ponto de armação, ou com o adversário, o diretor corta: os dois times aparecem armados em volta de quem leva a bola (`closeIn`, em `director/plays.js`). Bola parada também começa armada (`D.closeUp`). O aviso é `D.cam.cut` (um contador que muda no instante do corte) e `D.onCut(n)`; a gravação do replay recomeça ali. A câmera de TV trata como corte seco (`tv.cuts = true` quando ela mesma cuidar; enquanto não, a `Match` faz o salto). Quem mede velocidade ou pé no chão quadro a quadro zera a medida no corte.
- **Estádio da partida**: `makeStadium(mats, lv, look, { ..., real })` com `real = scale.real && modo === 'match'`; o que volta traz `real: true`. A maquete do clube continua sendo o estádio miniatura. Durante a partida, lote, prédios do clube, cidade e postes do lote são ampliados `ENTORNO` vezes em volta do centro do estádio e descem meio metro (`proportion()` em `js/scene/index.js`); o sol e o quadro da sombra acompanham.
- **Lugares da torcida** (acordo ESTÁDIO-ESCALA × TORCIDA-ESCALA): `stadium.spots.sectors = [{ id, x, y, z, ry, w, rows, step, rise, seat, away, org, roof, stand }]`, descrito em `docs/ESCALA.md`.
- **Ganchos para a câmera**: `ball.setBoost(k)` (realce só visual da bola, k de 1 a 3; física e contato com o pé não mudam; volta a 1 em `Match.stop()`); `match.tv.venue = { level, cam: { x, y, z } }`, gravado em `Match.start()` a partir de `stadium.spots.tv` (`null` no estádio antigo); pontes de borda `EX(u)` e `EZ(v)` em `director/const.js` para cena colada no canto, na área ou na lateral.
- **Provas**: `node tools/prova-escala.mjs [--base=<árvore de antes>]` (régua, limites de gente e de bola, desfecho de todos os lances, ritmo antes e depois, antiga idêntica); `ESCALA=real` na frente de `tools/prova-jogo.mjs`, `tools/camera-check.mjs` e `tools/filmar.py`; `?escala=real` em `dev/escala.html`, `dev/lances.html` e no jogo; `python3 tools/e2e.py ... --consulta '?escala=real'`.

---

# 24. Briga em campo e confusão no apito final (v2.1)

Pedido do Igor (26/12): "alguns eventos de briga entre jogadores, vai dar expulsão, mas adicione uma no final da partida que pode sair todo mundo expulso". Dona: frente CONFUSÃO. Regra em `js/sim/fights.js`, números e frases em `js/sim/fight-data.js`, ganchos em `js/sim/bans.js`, teste em `tests/confusao.test.mjs`, lote em `tests/confusao-batch.mjs`.

## 24.1 Regra

- **Sorteio próprio** (`stream` da semente, temporada e rodada): nada gasta `state.rng`. A conta é a mesma para os dois lados.
- **Briga no jogo.** Depois de cada lance, `fightStep` olha a fagulha (falta dura, cartão, choque, gol, escanteio, erro do juiz que ficou de pé) e multiplica pelo pavio dos dois, clássico, decisão, reencontro de quem já brigou na temporada, clima da torcida, minuto, placar, faltas do jogo e estilo do árbitro. Um ou dois vermelhos e até dois amarelos. No máximo uma por jogo; ninguém fica com menos de 9 em campo por causa dela.
- **Pavio.** No elenco, vem da personalidade (pavio curto ×2,6; profissional ×0,45), de moral baixa e de multa recente (metade por 10 rodadas). O adversário tem pavio fixo por temporada, tirado da semente.
- **Confusão no apito final.** `stormAtWhistle` pendura a confusão no lance `fulltime`, que continua sendo o último. Pesa clássico, decisão, gol decisivo no fim, erro do juiz, briga no jogo e provocação. O placar não muda. No máximo uma por temporada; a seguinte fica mais rara. Tamanhos: `small` (3 ou 4 expulsos), `mid` (5 a 7), `big` (8 a 12) e `all` (todos os que estavam em campo).
- **Menos de 7 em condições de jogo** (vermelho ou lesão): o juiz encerra a partida naquele minuto, e vale o placar que estava (`event.short`: lado que ficou sem gente).
- **Ganchos.** Quem briga no jogo ou começa a confusão pega 2 rodadas; quem entrou no bolo, 1. O tribunal pode somar 1 ou 2 depois. Quando faltaria gente (menos de 13 aptos na confusão, 11 na briga, setor desfalcado ou goleiro único), o gancho espera na fila e é cumprido quando os outros voltam. Na virada da temporada, o que faltava da confusão é perdoado; o processo no tribunal continua.
- **Consequência.** Multa ao clube, moral e laços (comprar a briga do companheiro aproxima), confiança da diretoria (nunca empurra abaixo de 25), torcida, imprensa e dilema `briga:punir` ou `briga:geral`: multar, bancar ou recorrer. O adversário que perde jogador perde fase.
- **Os outros jogos da rodada** também têm briga, com a conta resumida; sai em notícia e avisa quando é o seu próximo adversário.

## 24.2 Formato

```js
event = { type: 'red', kind: 'fight:foul' | 'fight:goal' | 'fight:corner' | 'fight:talk', side, playerId, playerName, incident }   // o vermelho principal
event = { type: 'fulltime', kind: null, incident }                                                                                  // confusão no apito
incident = { minute, kind, side, favors: null, stops, text,
  duo: [ { side, playerId, playerName }, … ],                                   // os dois do começo, um de cada time
  cards: [ { side, playerId, playerName, color: 'red' | 'yellow', role: 'start' | 'answer' | 'join', bench? } ],
  buddy, again, saved?,                                                         // comprou a briga de um companheiro; reencontro; quem foi defendido
  size, why, count }                                                            // só em 'fight:final'
```

**Quem conta cartão lê `matchCards(state)`**, e não o tipo do lance: uma briga dá mais de um cartão no mesmo evento.

## 24.3 Consultas (puras)

```js
matchCards(state)          → [ { minute, side, playerId, name, color, second, fight, final } ]
suspensionInfo(state, id)  → { games, why, waiting, text } | null        // waiting: rodadas que ele ainda cumpre quando chegar a vez
suspensions(state)         → [ { playerId, nick, games, why, waiting, text } ]
fightRisk(state)           → { level: 'frio' | 'morno' | 'quente' | 'fervendo', text, reasons, hotheads } | null
```

`player.suspendedFor` guarda o motivo do gancho; `world.facts.fights` traz as brigas dos outros jogos; `squadReport` ganhou o recado `hot`. Internos: `state.sim.fights` e `match.sim.fight`.

## 24.4 Cena e som

Cenas de corte `clash` (briga no jogo) e `melee` (confusão, antes de os times descerem; os expulsos entram no túnel primeiro), em `js/scene/cutscenes-fight.js`, com gestos de `moves-fight.js`. É maquete: empurrão, peito com peito, agarrão de camisa, turma do deixa-disso; ninguém acerta soco, cai ou se machuca. Sem o módulo, a expulsão sai como cartão comum e o apito segue direto. Cues: `incident` com `kind: 'fight:*'`, `card`, `whistle`. Prova sem navegador: `node tools/prova-confusao.mjs` (e com `ESCALA=real`).

Memória do clube: a confusão no apito guarda o jogo em `state.legacy.games` com `k: 'brawl'` e `x` igual ao número de vermelhos (até três; título, acesso, queda, primeira vitória e casa nova têm preferência).

## 24.5 Briga de torcida

Decisão de 26/12: 20% por clássico e por jogo que decide (`CROWD_ODDS.brawlBig`), menos quando já houve uma na temporada ou na anterior (`brawlRest`). Portões fechados só para o reincidente (`COURT_RULES['crowd:brawl'].again`). Números medidos em `docs/EVENTOS.md`, seção 3.
