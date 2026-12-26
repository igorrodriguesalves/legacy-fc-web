# Comercial, fase B: guia de ligação

> **Feito em 25/12/2026.** O módulo está ligado; este roteiro fica como histórico, com os nomes de divisão antigos. O que saiu diferente dele:
> - Números finais: `SPONSOR_BASE = [1700, 5500, 24500, 78000, 218000, 430000]`, `memberRate = [0.08, 0.13, 0.17, 0.2, 0.22, 0.25]`, `WAGE_LEVEL = [1, 1.5, 2.5, 4.2, 6.2, 7.4]`. Tabelas em `COMERCIAL.md`, seção 5.
> - Brecha achada e fechada: baixar a mensalidade para encher a base e cobrar o máximo de uma vez (`memberSlack`).
> - Arquivos novos: `commercial-branding.js` (`assignSponsors`, `matchBranding`, `clubBranding`) e `commercial-world.js` (`commercialOnRules`, `commercialOnIncident`).
> - Contrato coberto por lei: `deal.covered`. A lei nova vale para todos os contratos do setor, não só o maior.
> - `commercialEvent` sorteia com 0,6. `lawEvent` passa na frente do sorteio.
> - Testes da ligação: `tests/ligacao.test.mjs`.

Escrito em 25/12/2026 por quem fez a fase A, para a frente COMERCIAL-B, que começa sem essa memória.

- **Regras:** `docs/CONTRATO.md`, seções 11 (comercial), 12 (marcas satíricas, Brasil 100%), 13 (marcas na cena) e 15 (donos).
- **Desenho e pesquisa:** `docs/COMERCIAL.md`.
- **Situação:** o módulo está pronto e nada em `js/sim/` o chama ainda. `initCommercial` só roda nos testes dele.
- **Ensaio:** liguei tudo numa cópia descartável, fora do projeto. Os trechos da seção 1 são os que rodaram lá. Com eles, a suíte teve 41 testes certos e 2 falhas: uma já existia antes da ligação (`cansaço: cai dentro da partida...`, da frente IA) e a outra é esperada (seção 4.1). Antes da ligação, falhava também `público em casa e estádio visitante crescem com a divisão`; confira se ainda falha. O fuzz com comandos comerciais passou.
- **Cuidado:** a frente IA continuou mexendo depois do ensaio (`constants.js`, `players.js`, `social.js`, `tactics.js`). Confira cada trecho no código atual e meça de novo.

## 1. Roteiro de ligação

Importe sempre de `./commercial.js`, que reexporta o que é público. O resto está em `commercial-data.js` (marcas e tabelas), `commercial-sponsors.js`, `commercial-members.js` e `commercial-events.js`.

### 1.1 O que o módulo exporta

| Função | Devolve | Muda o estado? |
| --- | --- | --- |
| `initCommercial(state)` | o próprio `state` | Sim: cria `sponsors`, `members`, `ventures` e `sim.commercial`. Repetir não muda nada. |
| `commercialWeek(state, { diff, isHome })` | `{ sponsors, members, ventures, upkeep, bonus, lines }` | Sim, menos o caixa. `sponsors` já inclui `bonus` (vitória). |
| `commercialSeason(state, { position, champion, promoted, relegated })` | `{ lines, bonus }` | Sim, e **já põe `bonus` no caixa** com `book(state, 'gains', …)`. |
| `commercialForecast(state)` | `{ sponsors, members, ventures, upkeep }` | Não. Não prevê bônus de vitória. |
| `caravanFans(state)` | número de torcedores a mais fora de casa | Não |
| `commercialEvent(state)` | dilema no formato de `pendingEvent`, ou `null` | Gasta sorteio e atualiza `sim.commercial`; não preenche `pendingEvent`. |
| `isCommercialEvent(id)` | booleano (id começa com `com:`) | Não |
| `resolveCommercialEvent(state, optionIndex)` | `{ ok, lines }` ou `{ ok: false, reason }` | Sim: aplica, zera `pendingEvent`, cria a notícia e lança custo ou ganho. |
| `sponsorSlots`, `sponsorOffers`, `commercialSummary`, `membersInfo`, `listVentures` `(state)` | ver contrato 11.2 | Não |
| `counterOptions(state, offerId)` | `[{ ask, label, hint, ok, reason }]`, vazio se a proposta não existe | Não |
| `acceptSponsor(state, offerId)` | `{ ok, deal, penalty, mood, text }` | Sim |
| `counterSponsor(state, offerId, ask)` | `{ ok, accepted, offer?, text }` | Sim |
| `dropSponsor(state, dealId)` | `{ ok, penalty, credit, text }` | Sim |
| `setMemberPrice(state, price)` | `{ ok, price, min, max }` | Sim |
| `runMemberCampaign(state)` | `{ ok, cost, joined }` | Sim |
| `buildVenture(state, id)` | `{ ok, cost, weeks }` | Sim |
| `sponsorsIncome`, `membersIncome`, `venturesIncome`, `venturesUpkeep` `(state)` | número por semana | Não |
| `SPONSOR_SLOTS`, `VENTURE_IDS`, `SECTORS`, `CLAUSES`, `TIERS` | constantes | |

`SECTORS` é um objeto: `{ [id]: { label, pay, fan } }`.

Os comandos usam o livro `sim.ledger`: multa e campanha em `losses`, obra em `construction`, ganho de dilema em `gains`. O fechamento da semana seguinte já recolhe isso.

### 1.2 `setup.js`

- `newGame`: `initCommercial(state)` como última linha antes do `return state`.
- `migrate`: `initCommercial(state)` no fim, depois de `migrateLife` (precisa de `state.board` e `state.sim`) e do bloco da partida. O `return` antecipado de save inválido fica como está.

### 1.3 `week.js`, em `finishMatch`

```js
// logo depois de gravar os placares da rodada e calcular diff, antes de montar income
const com = commercialWeek(state, { diff, isHome: match.isHome });
const income = {
  tickets: …, sponsor: com.sponsors, members: com.members, ventures: com.ventures,
  store: storeIncome(state), prize: 0, sales: 0,
};
const expense = { wages: …, upkeep: totalUpkeep(state) + com.upkeep, construction: 0, signings: 0 };
// …depois da notícia do jogo:
lines.push(...com.lines, ...advanceBuildings(state));
```

- O caixa muda na linha que já existe (`club.money += sum(income) - sum(expense)`). Não some nada à parte.
- Não chame `addNews` com `com.lines`: o módulo já cria as notícias que importam, com a rodada certa.
- `payPrize`, em `season.js`, mexe só em `income.prize`; não precisa mudar.

### 1.4 `economy.js`

- Apague `sponsorIncome` e o import de `boardFactor`.
- `weeklyForecast`: `const com = commercialForecast(state)`; `income` recebe `sponsor: com.sponsors, members: com.members, ventures: com.ventures`; `expense.upkeep` recebe `+ com.upkeep`.
- `awayDemand`: some `+ caravanFans(state)`.

### 1.5 `season.js`, em `startNextSeason`

```js
const { prize, promoted, relegated, position, champion } = season.summary;   // ler antes de zerar summary
// …depois de makeFixtures, totalRounds, autoLineup e setObjective:
const com = commercialSeason(state, { position, champion, promoted, relegated });
lines.push(...com.lines);
return { ok: true, lines, intake, sponsorBonus: com.bonus };
```

`sponsorBonus` é campo novo. Serve para teste e tela explicarem o caixa.

### 1.6 `events.js` e `dilemmas.js`

- `maybeEvent`, depois da linha de espera e sorteio que já existe:

```js
const deal = commercialEvent(state);
if (deal) { state.pendingEvent = deal; sim.lastEventWeek = sim.week; return; }
```

- `resolveEvent`, logo depois de testar se há `pending`: `if (isCommercialEvent(pending.id)) return resolveCommercialEvent(state, optionIndex);`
- `dilemmas.js`: nada a mudar.
- **Frequência:** o sorteio de `maybeEvent` (0,4) se multiplica pelo do módulo (0,3 e espera de 5 semanas). No ensaio deu de 0,5 a 1,1 dilema comercial por temporada, não os 1,5 a 3 que `COMERCIAL.md` mede no módulo isolado. Para chegar a 1 ou 2, suba o 0,3 de `commercialEvent` para perto de 0,6.

### 1.7 `constants.js`, `buildings.js`, `board.js`

- `constants.js`: apague `BALANCE.sponsor`. Os ajustes de número estão na seção 3.
- `buildings.js`: **mantenha** `BUILDINGS.office.sponsor`; o módulo usa. Troque o texto do efeito da sede para algo como "Propostas de patrocínio: +25%", porque contrato assinado não muda.
- `board.js`: `boardFactor` continua, usado em `objectives`. Os textos que prometem patrocínio maior ou menor na hora (`text2` e a notícia de confiança baixa) passam a falar de "propostas novas". `slotValue` repete essa fórmula; pode importar `boardFactor` no lugar da cópia, sem ciclo.

### 1.8 `index.js`

```js
export {
  SPONSOR_SLOTS, VENTURE_IDS, SECTORS, CLAUSES,
  sponsorSlots, sponsorOffers, counterOptions, commercialSummary, membersInfo, listVentures,
  acceptSponsor, declineSponsor, counterSponsor, dropSponsor, setMemberPrice, runMemberCampaign, buildVenture,
} from './commercial.js';
```

`declineSponsor` ainda não existe (seção 5). Sem ele, a importação inteira quebra: crie antes.

### 1.9 Itens do contrato v1.4 que não existem no módulo

- **Catálogo satírico (12.2):** troque só `name`, `short` e cores em `BRANDS`; **mantenha os `id`**. Eles nunca aparecem na tela, e há código e testes que os citam (seção 6). As faixas `global` e `nacional` hoje são nomes inventados sem paródia.
- **Dilemas que a sátira torna perigosos:** a seção 12.2 proíbe atribuir calote, crime ou defeito a empresa identificável. `betScandal` ("calote em apostador") e `cryptoCrash` ("para não dar calote", "perdeu quase tudo") quebram a regra se a marca virar paródia de uma real. Reescreva os textos (por exemplo, "a campanha pegou mal") ou deixe nesses setores só marcas sem alvo real.
- **`team.sponsor`:** sorteie com `hashString`, como `stadiumStyleFor`, e não com `state.rng`. Não use `pickBrand` para rivais: ele gasta `state.rng` e olha os contratos do seu clube.
- **`match.branding` e `clubBranding`:** leem `state.sponsors.slots`; `brandLite` é `brand` sem `id`, `sector` e `tier`. Permuta (`weekly: 0`) também aparece no muro.
- **Contrato suspenso:** `suspended > 0` tem dois sentidos. No `betLaw` a marca está coberta e não deveria aparecer; em `localCrisis` e `cryptoCrash` ela aparece sem pagar. Guarde um campo próprio (sugestão: `deal.covered = true` no `betLaw`, apagado quando `suspended` zera).
- **Escada nova de divisões:** o módulo usa índices e `DIVISIONS[i].name`, então funciona. As tabelas de `COMERCIAL.md` têm os nomes antigos.

## 2. O que sai do código antigo

| Sai | Onde | Por quê |
| --- | --- | --- |
| `sponsorIncome(state)` | `economy.js`, e o uso em `week.js` | Renda automática por divisão. Junto com os contratos, pagaria duas vezes. |
| `BALANCE.sponsor` | `constants.js` | Só alimentava essa fórmula. A base nova é `SPONSOR_BASE`, em `commercial-data.js`. |
| Dilema `sponsorLogo` (funerária na camisa por um mês) | `EVENTS`, em `events.js` | A funerária agora é marca do catálogo. O dilema pagaria por um espaço que pode já estar vendido. |
| Import de `boardFactor` | `economy.js` | Fica sem uso. |

- **Save com `sponsorLogo` pendente:** `resolveEvent` já trata id desconhecido ("O assunto se resolveu sozinho"). Não trava.
- **Fica como está:** `income.sponsor += ledger.gains`. Por isso vaquinha e festa no campo aparecem como patrocínio. É comportamento antigo; separar exige chave nova no relatório.

## 3. Balanceamento

### 3.1 O que medi

Ensaio com 24 campanhas de 10 temporadas por linha, gerentes assinando contratos (seção 4.2). Médias por semana, em R$. As divisões estão por índice. No topo a amostra é pequena (17 a 26 temporadas no índice 4), então trate como direção.

**Gerente dedicado, antes de ligar** (16 campanhas) **e depois, com os números atuais do módulo:**

| Divisão | Patrocínio antes | Patrocínio + sócios + negócios depois | Bilheteria depois | Salários depois |
| --- | --- | --- | --- | --- |
| 0 | 1.390 | 1.497 | 1.467 | 1.514 |
| 1 | 5.086 | 13.996 | 4.842 | 8.521 |
| 2 | 19.105 | 87.553 | 70.453 | 45.577 |
| 3 | 82.770 | 505.086 | 287.245 | 218.934 |
| 4 | 395.919 | 1.797.389 | 1.170.008 | 1.047.666 |

1. **Comercial grande demais nas divisões 1, 3 e 4.** Fica entre 54 e 59% da receita, sem contar prêmio e venda de jogador, acima do teto de metade. `commercial-batch.mjs` mostra 41 a 46% porque supõe estádio do tamanho certo; na campanha, o clube sobe com estádio pequeno e a bilheteria demora.
2. **Subida acelera:** divisão média ao fim de 10 temporadas passou de 3,3 para 4,25.
3. **No começo falta dinheiro para quem ignora a tela.** O clube novo recebia R$ 1.088 por semana sem fazer nada; agora recebe R$ 55 do Bar do Escanteio. O gerente parado termina no vermelho em 10 de 16 campanhas (antes, 0 de 16; com o reajuste abaixo, 13 de 24), quase sempre depois de subir para o índice 1.

### 3.2 Reajuste sugerido (testado no ensaio)

```js
// commercial-data.js
SPONSOR_BASE = [1700, 5600, 25000, 85000, 240000, 440000]      // hoje [1500, 8600, 30000, 125000, 365000, 640000]
RULES.memberRate = [0.08, 0.13, 0.17, 0.2, 0.22, 0.25]         // hoje [0.08, 0.14, 0.2, 0.25, 0.3, 0.34]
// constants.js
WAGE_LEVEL = [1, 1.5, 2.5, 4.2, 6.2, 7.4]                      // no ensaio era [1, 1.5, 2.3, 3.4, 4.6, 5.4]
```

Resultado, 24 campanhas do dedicado:

| Divisão | Comercial | Bilheteria | Salários | Comercial na receita | Sobe por temporada |
| --- | --- | --- | --- | --- | --- |
| 0 | 1.854 | 1.516 | 1.691 | 49% | 55% |
| 1 | 10.964 | 5.776 | 7.936 | 51% | 39% |
| 2 | 74.233 | 67.622 | 48.146 | 44% | 42% |
| 3 | 391.956 | 251.677 | 278.751 | 51% | 46% |
| 4 | 1.174.678 | 669.683 | 1.032.433 | 53% | 35% |

- Divisão média final 4,0: cerca de uma subida a cada 2,5 temporadas, dentro do alvo da seção 10.4. Ninguém terminou no vermelho. O caixa no fim de temporada no índice 4 caiu de R$ 11,2 mi para R$ 6,0 mi.
- Os 26 testes do módulo passam com esses números.
- **Ainda sem medida:** índice 5 com esse reajuste (nenhuma campanha chegou lá).

**Se ainda sobrar comercial nas divisões 1, 3 e 4** (não testado): baixe `SPONSOR_BASE` mais 5 a 10% nesses índices. **Se sobrar caixa no topo** (não testado): baixe `BALANCE.prize` nos índices 4 e 5 antes de mexer em ingresso. Bilheteria é o que o jogador mais controla.

**Começo do jogo** (não testado). Minha preferência é não dar renda automática e avisar: uma linha em `squadReport` ou no resumo quando o máster está vago e há proposta. Se o dono quiser rede de proteção, faça `initCommercial` já assinar o máster do Seu Tonho no jogo novo, cerca de R$ 420 por semana. O custo é perder a primeira escolha do jogador.

## 4. Testes e lotes

### 4.1 Testes que mudam

- `gestao.test.mjs`, "diretoria: meta coerente, cobrança no fim e efeito no patrocínio": falha, porque confiança não muda contrato assinado. Compare `slotValue(state, 'master', 'local')`, de `commercial-sponsors.js`, com confiança 100 e 0; a razão é 1,29.
- `sim.test.mjs`, na virada: `money === cash + summary.prize` passou no ensaio só porque o teste não assina contrato. Troque por `cash + summary.prize + r.sponsorBonus`.
- `sim.test.mjs`, "a previsão bate com o fechamento": vale enquanto só existe o contrato inicial. Com bônus de vitória, desconte o bônus.
- `helpers.mjs`, `checkState`: inclua as conferências da função `check` de `commercial.test.mjs`.
- `fuzz.test.mjs`: acrescente aceitar, recusar, contrapropor, rescindir, mudar mensalidade, campanha e negócio, com ids inválidos.
- Testes novos: previsão com sócios e negócios; caixa fechando em semana com multa e obra; dilema `com:` pelo `resolveEvent`; save antigo de `tests/saves/antigos.json`; `match.branding`.

### 4.2 Gerentes automáticos

Sem isto, o lote mede um clube sem patrocinador.

- **parado:** não faz nada, de propósito.
- **básico:** assina o que preenche vaga e constrói negócio que se paga em 60 semanas.
- **dedicado:** também recusa aposta, cripto e funerária, troca quando compensa a multa, contrapropõe com credibilidade de 60 ou mais, faz uma campanha por temporada.
- **apelão:** falta escrever. Deve assinar tudo o que paga mais (inclusive aposta), trocar sempre e variar a mensalidade toda semana. No ensaio ele ignorava o comercial, então **não há prova de que não exista brecha**.

Função que usei em `managers.mjs`, chamada antes das obras, com `reserve` de 2 semanas de salário:

```js
const worth = (o) => o.weekly + o.bonus.win * 0.45;
function trade(s, level, reserve) {              // 1 = básico, 2 = dedicado
  if (s.season.over || s.match) return;
  const list = sim.sponsorOffers(s)
    .filter((o) => level < 2 || !['apostas', 'cripto', 'funeraria'].includes(o.brand.sector)).sort(by(worth));
  for (const { id } of list) {
    let o = sim.sponsorOffers(s).find((x) => x.id === id);      // reler: cada assinatura muda replaces e blocked
    if (!o || o.blocked) continue;
    if (o.replaces) {
      if (level < 2 || o.barter) continue;
      const { round, totalRounds } = s.season;
      const rounds = totalRounds - round + (Math.min(o.seasonsLeft, o.replaces.seasonsLeft) - 1) * totalRounds;
      if ((worth(o) - worth(o.replaces)) * rounds < o.penalty * 1.5) continue;
    }
    if (level > 1 && !o.countered && !o.barter && s.sponsors.credit >= 60) {
      sim.counterSponsor(s, id, 'money');
      o = sim.sponsorOffers(s).find((x) => x.id === id);        // a marca pode ter ido embora
      if (!o) continue;
    }
    sim.acceptSponsor(s, id);
  }
  if (level > 1 && s.season.round === 2) sim.runMemberCampaign(s);
  for (const v of sim.listVentures(s)) {
    if (!v.canBuild.ok || s.club.money - v.next.cost < reserve) continue;
    const gain = v.next.weekly - v.weekly - (v.next.upkeep - v.upkeep);
    if (gain > 0 && v.next.cost / gain < (level > 1 ? 80 : 60)) sim.buildVenture(s, v.id);
  }
}
```

- `campaign.mjs`: some `members` e `ventures` ao lado de `sponsor`, na criação da linha, na soma e na média.
- `batch.mjs`: imprima os dois na linha por divisão.

### 4.3 Alvos

- Comercial entre 33 e 50% da receita semanal em cada divisão, no **lote geral**.
- Dedicado: uma divisão a cada 2 ou 3 temporadas, 50 a 60% de vitórias.
- Caixa sem explodir no topo; ninguém dedicado terminando no vermelho.
- Parado: estaciona. Decida com o orquestrador se pode quebrar.
- Preço da mensalidade e tipo de proposta sem opção dominante.

## 5. Pedidos da frente de telas

1. **`declineSponsor(state, offerId)`**: em `commercial-sponsors.js`, ao lado de `dropSponsor`; reexporte em `commercial.js` e `index.js`. Tira a proposta da mesa, sem sorteio e sem perda de credibilidade. A tela já usa o comando se ele existir.

```js
export function declineSponsor(state, offerId) {
  const offer = findOffer(state, offerId);
  if (!offer) return fail('Esta proposta não está mais na mesa.');
  dropOffer(state, offerId);
  return { ok: true, text: `Proposta recusada: ${offer.brand.name}.` };
}
```

2. **Multa na consulta.** Em `sponsorOffers` ela já existe: `penalty` é a multa para trocar o contrato atual. Falta em `sponsorSlots`: devolva `deals: deals.map((d) => ({ ...d, penalty: penaltyOf(state, d) }))`. Hoje a tela descobre o valor rescindindo numa cópia do estado (`penaltyOf`, em `js/ui/screens/commercial.js`); avise o dono da tela quando o campo existir. A mudança passa a devolver cópias, e o teste "semana: soma dos contratos..." altera `suspended` pelo retorno de `sponsorSlots`: ajuste-o para usar `state.sponsors.slots.master`.

3. **`members.history` com `{ round, count }`.**
   - Crie em `initCommercial`: `history: []` no objeto novo e `state.members.history ??= []` para save que já tenha `members`.
   - Grave no fim de `weekMembers` (`commercial-members.js`), depois de todas as mudanças da semana: `members.history.unshift({ round: state.season.round + 1, count: members.count })`.
   - Limite a 20. A ordem é **mais recente primeiro**, como a tela espera; ela desenha a partir de 2 pontos.
   - O teste de `initCommercial` compara `members` inteiro e precisa do campo.

4. **Exportar `counterOptions` e `SECTORS`** em `index.js` (seção 1.8). A tela já procura os dois.

5. **Fala da marca em discurso direto.** Em `counterSponsor`, os `text` estão em terceira pessoa ("Fulano subiu a proposta..."). Troque pela fala: "Fechado, mas não conta para ninguém. R$ 480 por semana."
   - Não comece com o nome da marca: a tela só mostra a assinatura quando o texto não começa com ele.
   - Na recusa em que a proposta fica, a tela procura a palavra "original" no texto; sem ela, acrescenta sozinha "A proposta original continua na mesa".
   - Escolha entre variações por `hashString(offer.id + ask)`, sem gastar `state.rng`.
   - `text` de `acceptSponsor` vira notícia: esse continua em terceira pessoa.

6. **Rótulos** `members` e `ventures`: `finance.js` já tem; `js/ui/screens/match.js` (constante `INCOME`) ainda não. É arquivo de tela: relate, não edite.

## 6. Armadilhas

**Ordem de chamadas**
- `commercialWeek` roda com o placar já gravado e **antes** de `season.round += 1`. Ele calcula a rodada seguinte sozinho para vencer propostas e datar notícias. Depois do incremento, as propostas vencem uma rodada antes.
- `commercialSeason` roda por último na virada. Usa divisão, torcida, meta, tabela nova e `teams.length`. Antes de `makeFixtures`, a fase viria da temporada velha; antes de `setObjective`, a meta das cláusulas também.
- `commercialSeason` já lança o bônus no caixa. Somar `bonus` de novo paga dobrado. Ele aparece como patrocínio no relatório da 1ª semana.
- `commercialWeek` faz o contrário: só informa valores. Quem esquece de somar perde a receita sem erro nenhum.
- A renda da semana usa os sócios e negócios **do começo** dela. Negócio inaugurado só rende na semana seguinte.

**Importações**
- `economy.js` importa o comercial, então o comercial não pode importar `economy.js`, `week.js` nem `season.js`. Por isso `formShare` e o cálculo de público existem duas vezes. Se mudar `ticketDemand`, confira `exposureParts`.

**Semente**
- Tudo sorteia em `state.rng`. Ligar o módulo muda o resultado de toda semente fixa; teste que depende de placar específico pode mudar sem haver erro.
- `initCommercial` no fim de `newGame` preserva elenco e mercado. Se for para o meio, tudo muda.
- Consulta não pode sortear: a tela chama a toda hora. Contraproposta e dilema sorteiam; preço e recusa, não.

**Save antigo**
- Sem `state.sponsors`, `initCommercial` separa jogo novo (temporada 1, rodada 0, nenhum jogo) de campanha em andamento. A segunda recebe contratos curtos em todas as vagas abertas menos o nome do estádio, 60% das placas, 60% dos sócios possíveis e propostas novas.
- Com `state.sponsors`, só completa campo que falta no topo. Campo novo dentro de contrato, proposta ou `members` exige `??=` próprio, fora do trecho que só roda na criação.
- Nos saves de Várzea que testei, a renda caiu de cerca de R$ 1.090 para R$ 460 a 710 por semana, mais 30 a 140 de sócios. É o esperado; o resto vem das propostas.

**Temporada**
- **Segunda metade** (`round > totalRounds / 2`): `signDeal` marca `late: true`. Na virada, esse contrato só perde a marca: não gasta temporada, não paga acesso nem título, não julga desempenho. Sem isso, dava para assinar com o acesso garantido e receber o bônus. O contrato fechado por dilema também passa por `signDeal`.
- Com `season.over`, aceitar e contrapropor são recusados pelo mesmo motivo. Rescindir continua permitido.
- As propostas são apagadas na virada e a mesa enche de novo. Não guarde id de proposta entre temporadas.
- Acesso sobe 50% o contrato em vigor, muito menos que o mercado novo. É de propósito: é o custo do contrato longo.

**Regras que parecem erro**
- Permuta tem `weekly: 0`, `barter` preenchido e multa zero. Divisões por `weekly` precisam tratar isso.
- `kit` só aceita o setor `material`, e `material` só entra em `kit`. Cada faixa usada numa divisão precisa de marca de material, senão a vaga fica sem proposta.
- `sponsorOffers` pode trazer proposta com `blocked` preenchido, por choque de setor. Não é defeito: o jogador pode rescindir a outra.
- `replaces` nas placas só existe com todas ocupadas, e é a que paga menos.
- `rivalBid` guarda a proposta inteira dentro de `pendingEvent.data.offer`. A opção 0 pode ser recusada por falta de caixa ou choque de setor; a 1 sempre funciona. Gerente automático deve tentar 1 se 0 falhar.
- Se a divisão cai, contrato em vaga que travou continua até vencer; só não renova.

**O que os testes assumem**
- Estes ids de marca existem: `barescanteio`, `boicontente` (permuta `churrasco`), `seutonho`, `parafusao`, `linhareta`, `espumaboa`, `pneucareca`, `carretacheia`, `garoa`, `canelafina`, `konigost`, `betzebra`, `moedaboa`. Os cinco primeiros também estão fixos em `initCommercial` (`linhareta` é o material esportivo).
- `garoa`, `canelafina` e `konigost` são do mesmo setor (cerveja). Um teste procura "Garoa" no texto de bloqueio: ao rebatizar a marca, atualize-o.
- `commercial.test.mjs` importa `typicalClub` de `commercial-batch.mjs`; mover ou apagar o lote quebra os testes.
- `typicalClub` e `start` apagam os campos comerciais e chamam `initCommercial` de novo. Continuam certos depois da ligação.
- Há contas exatas com os valores de `RULES` (multa 20%, reajuste 1,5, corte 0,45, meta perdida 0,75) e com a credibilidade inicial 50.
- A escada de valores precisa subir pelo menos 30% por divisão.

## 7. Ordem sugerida

1. Ligar (1.2 a 1.8), com `declineSponsor`, sem mudar números. Suíte verde.
2. Gerentes e colunas do lote. Medir.
3. Reajuste da seção 3.2, com novo lote; depois o apelão comercial.
4. Pedidos das telas (seção 5).
5. Marcas satíricas e textos dos dilemas; por fim `team.sponsor`, `match.branding` e `clubBranding`.
6. Atualizar `COMERCIAL.md` (números e nomes de divisão).
