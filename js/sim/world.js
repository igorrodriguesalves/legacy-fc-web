// Eventos de mundo: lei, economia, futebol e cidade. Cada um muda state.world.rules por um prazo.
import { chance, int, range, weighted } from './rng.js';
import { brl, clamp, niceMoney } from './util.js';
import { BET_SECTOR, FACTORS, FACTOR_LABEL, WORLD_EVENTS, WORLD_PLAN } from './world-data.js';
import { ask, gain, lastGate, memoOf, moveMood, refreshRules, stream, tell, unit, weekStream, worldRules } from './world-core.js';

// ---------- calendário dos eventos ----------
// Um ou dois por temporada, longe um do outro. Na primeira, só depois de quatro rodadas.
export function planSeason(state) {
  const { number, totalRounds } = state.season;
  const rng = stream(state, `plano:${number}`);
  const x = chance(rng, WORLD_PLAN.none) ? 0 : chance(rng, WORLD_PLAN.two) ? 2 : 1;
  const at = (a, b) => Math.max(number === 1 ? 4 : 1, Math.round(range(rng, a, b) * totalRounds));
  const rounds = x === 2 ? [at(0.08, 0.38), at(0.52, 0.8)] : x === 1 ? [at(0.08, 0.75)] : [];
  memoOf(state).plan = { season: number, rounds };
}

// Fato da semana, para notícia e imprensa: { id, kind, title, text, phase: 'start' | 'end' }.
const fact = (id, def, phase) => ({ id, kind: def.kind, title: def.title, text: phase === 'start' ? def.text : def.end, phase });

function startEvent(state, id, lines, facts) {
  const def = WORLD_EVENTS[id];
  const { season, world } = state;
  const memo = memoOf(state);
  const rng = weekStream(state, `inicio:${id}`);
  const weeks = def.weeks ? int(rng, ...def.weeks) : Math.round(range(rng, ...def.seasons) * season.totalRounds);
  const event = {
    id, kind: def.kind, title: def.title, text: def.text,
    started: { season: season.number, round: season.round },
    weeksLeft: Math.max(2, weeks),
    effects: def.effects(season.division),
  };
  world.active.push(event);
  world.log.unshift({ season: season.number, round: season.round, id, kind: def.kind, title: def.title });
  if (world.log.length > 20) world.log.length = 20;
  memo.last[id] = season.number;
  memo.luck = clamp(memo.luck + def.tone, -2, 2);
  refreshRules(state);
  tell(state, lines, 'club', `${def.title}. ${def.text}`);
  facts.push(fact(id, def, 'start'));
  if (def.dilemma && MUNDO_DILEMMAS[`mundo:${def.dilemma}`].when?.(state) !== false) ask(state, `mundo:${def.dilemma}`, {}, { weeks: 3 });
}

function endEvent(state, event, lines, facts) {
  const def = WORLD_EVENTS[event.id];
  state.world.active = state.world.active.filter((e) => e !== event);
  refreshRules(state);
  if (!def) return;
  const next = def.next ? weighted(weekStream(state, `depois:${event.id}`), def.next, (n) => n[1])[0] : null;
  tell(state, lines, 'club', def.end);
  facts.push(fact(event.id, def, 'end'));
  if (!next) return;
  startEvent(state, next, lines, facts);
  // A consequência ocupa a vaga do próximo evento sorteado.
  const { plan } = memoOf(state);
  plan.rounds = plan.rounds.filter((r) => r <= state.season.round).concat(plan.rounds.filter((r) => r > state.season.round).slice(1));
}

function draw(state) {
  const { season, world } = state;
  const memo = memoOf(state);
  const groups = new Set(world.active.map((e) => WORLD_EVENTS[e.id]?.group));
  const lastOf = (group) => Math.max(-99, ...Object.entries(memo.last).filter(([id]) => WORLD_EVENTS[id]?.group === group).map(([, n]) => n));
  const ids = Object.keys(WORLD_EVENTS).filter((id) => {
    const e = WORLD_EVENTS[id];
    return e.only !== 'next' && !groups.has(e.group) && season.number - lastOf(e.group) >= e.rest;
  });
  if (!ids.length) return null;
  // Depois de notícia ruim, a próxima tende a ser boa, e vice-versa.
  return weighted(weekStream(state, 'evento'), ids, (id) => {
    const { weight, tone } = WORLD_EVENTS[id];
    return weight[season.division] * (tone * memo.luck > 0 ? 0.45 : tone * memo.luck < 0 ? 1.7 : 1);
  });
}

// Fechamento da semana, com a rodada já virada. Devolve os fatos: o que começou e o que acabou.
export function eventsWeek(state, lines) {
  const facts = [];
  const { season, world } = state;
  const memo = memoOf(state);
  if (memo.plan?.season !== season.number) planSeason(state);
  for (const e of [...world.active]) {
    if (e.weeksLeft === null) continue;
    e.weeksLeft -= 1;
    if (e.weeksLeft <= 0) endEvent(state, e, lines, facts);
  }
  if (season.over || !memo.plan.rounds.includes(season.round)) return facts;
  memo.plan.rounds = memo.plan.rounds.filter((r) => r !== season.round);
  const id = draw(state);
  if (id) startEvent(state, id, lines, facts);
  return facts;
}

// ---------- decisões ----------
const eventOf = (state, id) => state.world.active.find((e) => e.id === id) ?? null;
function change(state, id, effects) {
  const e = eventOf(state, id);
  if (!e) return;
  Object.assign(e.effects, effects);
  refreshRules(state);
}
const money = (state, share) => niceMoney(unit(state) * share);

export const MUNDO_DILEMMAS = {
  'mundo:cota-tv': {
    valid: (state) => !!eventOf(state, 'tvDeal'),
    build: (state) => {
      const cash = money(state, 4);
      return {
        title: 'Dinheiro agora ou depois',
        body: 'Um fundo quer comprar um pedaço da sua cota de TV: paga à vista e fica com parte do prêmio enquanto o contrato durar.',
        options: [
          ['Vender um pedaço', `Caixa +${brl(cash)} agora; prêmio de fim de temporada cai 8% em vez de subir 15%`],
          ['Ficar com a cota cheia', 'Prêmio de fim de temporada +15% enquanto durar o contrato'],
        ],
        data: { cash },
      };
    },
    apply: [
      (state, d) => { gain(state, d.cash); change(state, 'tvDeal', { prizes: 0.92 }); return `Entraram ${brl(d.cash)} no caixa. O fundo já pediu a senha da transmissão.`; },
      () => 'A cota ficou inteira com o clube. O fundo foi bater na porta do vizinho.',
    ],
  },
  'mundo:canteiro': {
    valid: (state) => !!eventOf(state, 'roadWorks'),
    build: (state) => {
      const cash = money(state, 1.6);
      return {
        title: 'Trator no estacionamento',
        body: 'A prefeitura quer alugar o estacionamento do estádio para guardar máquina enquanto durar a obra da avenida.',
        options: [
          ['Alugar o terreno', `Caixa +${brl(cash)}; procura por ingresso cai mais 3% até o fim da obra`],
          ['Guardar para o torcedor', 'Humor da torcida +2'],
        ],
        data: { cash },
      };
    },
    apply: [
      (state, d) => { gain(state, d.cash); change(state, 'roadWorks', { ticketDemand: 0.91 }); return `Aluguel de ${brl(d.cash)} na conta e retroescavadeira na vaga do torcedor.`; },
      (state) => { moveMood(state, 2); return 'O estacionamento ficou para a torcida. A prefeitura achou outro terreno.'; },
    ],
  },
  'mundo:lei-seca': {
    valid: (state) => !!eventOf(state, 'dryLaw'),
    build: (state) => {
      const price = money(state, 0.8);
      return {
        title: 'Sem cerveja, com fome',
        body: 'O gerente do bar propõe trocar o cardápio enquanto a lei seca durar: tropeiro, pastel e refrigerante gelado.',
        options: [
          ['Investir na cozinha', `Caixa -${brl(price)}; bar e comida caem 15% em vez de 35%`],
          ['Esperar a lei cair', 'Bar e comida seguem 35% abaixo'],
        ],
        data: { cost0: price },
      };
    },
    apply: [
      (state) => { change(state, 'dryLaw', { barIncome: 0.85, ticketDemand: 0.98 }); return 'O tropeiro virou atração. Tem gente que chega cedo só para comer.'; },
      () => 'O bar baixou a porta pela metade e ligou a televisão.',
    ],
  },
  'mundo:calendario': {
    valid: (state) => !!eventOf(state, 'tightCalendar'),
    build: (state) => {
      const price = money(state, 1.2);
      return {
        title: 'Perna pesada',
        body: 'Com jogo em cima de jogo, o preparador pede hotel, gelo e viagem no dia anterior até a tabela aliviar.',
        options: [
          ['Bancar a recuperação', `Caixa -${brl(price)}; o elenco recupera quase o normal`],
          ['Seguir como está', 'Recuperação de energia 14% menor; rodar o elenco vira obrigação'],
        ],
        data: { cost0: price },
      };
    },
    apply: [
      (state) => { change(state, 'tightCalendar', { recovery: 0.96 }); return 'Banheira de gelo, colchão bom e ônibus leito. O elenco agradeceu de joelhos.'; },
      () => 'Sem luxo: quem cansar dá lugar a quem está inteiro.',
    ],
  },
  'mundo:base': {
    valid: (state) => !!eventOf(state, 'youthLaw'),
    build: (state) => {
      const price = money(state, 1);
      return {
        title: 'Papelada da base',
        body: 'Para usar o incentivo inteiro, o clube precisa de contador, projeto e alojamento em ordem. O prazo é curto.',
        options: [
          ['Montar o projeto', `Caixa -${brl(price)}; evolução dos garotos +25% enquanto durar`],
          ['Usar só o básico', 'Evolução dos garotos +12% enquanto durar'],
        ],
        data: { cost0: price },
      };
    },
    apply: [
      (state) => { change(state, 'youthLaw', { youthGrowth: 1.25 }); return 'Projeto aprovado. Chegou bola nova, colchão novo e cozinheira para a base.'; },
      () => 'O clube entrou com o básico. A garotada ganhou uniforme e lanche.',
    ],
  },
  'mundo:crise': {
    valid: (state) => !!eventOf(state, 'recession'),
    when: (state) => lastGate(state) > 0,
    build: (state) => {
      const price = niceMoney(lastGate(state) * 0.25);
      return {
        title: 'Ingresso que cabe no bolso',
        body: 'Com o dinheiro curto, os torcedores pedem um lote popular nos próximos jogos.',
        options: [
          ['Abrir o lote popular', `Caixa -${brl(price)}; humor da torcida +5; a procura por ingresso cai menos`],
          ['Manter o preço', 'Humor da torcida -2'],
        ],
        data: { cost0: price },
      };
    },
    apply: [
      (state) => { moveMood(state, 5); change(state, 'recession', { ticketDemand: 0.98 }); return 'Fila no portão popular e criança no colo. A torcida não esquece quem segurou a barra.'; },
      (state) => { moveMood(state, -2); return 'O preço ficou, e a arquibancada abriu uns clarões.'; },
    ],
  },
};

// ---------- consulta ----------
const pct = (v) => { const n = Math.round((v - 1) * 100); return `${n > 0 ? '+' : ''}${n}%`; };
export function effectLines(effects) {
  const out = [];
  if (effects.bannedSectors?.includes(BET_SECTOR)) out.push('Casa de apostas proibida em camisa, placa e estádio');
  for (const key of FACTORS) if (effects[key] !== undefined && Math.round((effects[key] - 1) * 100)) out.push(`${FACTOR_LABEL[key]}: ${pct(effects[key])}`);
  if (effects.awayFans === false) out.push('Clássico sem torcida visitante');
  if (effects.flares === 'banned') out.push('Sinalizador proibido: multa em dobro');
  if (effects.flares === 'allowed') out.push('Sinalizador liberado na entrada dos times');
  return out;
}

// Manchete de quando nada acontece: roda com a semana, para não ser sempre a mesma.
const CALM = [
  'Semana calma: nada de novo fora das quatro linhas',
  'Semana sem novidade nos bastidores do futebol',
  'Nada de novo na lei, na economia nem na cidade',
  'Semana tranquila: o assunto é só a bola',
];

export function worldInfo(state) {
  const active = state.world.active.map((e) => ({ id: e.id, kind: e.kind, title: e.title, text: e.text, left: e.weeksLeft, effects: effectLines(e.effects) }));
  const newest = active.at(-1);
  const headline = newest ? newest.title : CALM[(state.sim.week ?? 0) % CALM.length];
  return { headline, active, rules: structuredClone(worldRules(state)) };
}


