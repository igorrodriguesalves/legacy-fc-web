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
