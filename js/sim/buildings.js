import { BALANCE, BUILDING_IDS, LIFE, NETS } from './constants.js';
import { divisionText } from './league.js';
import { worldRules } from './world-core.js';
import { addNews, book, brl, fail, niceMoney, own, thousands } from './util.js';

// Listas por nível (índice = nível).
export const BUILDINGS = {
  stadium: {
    name: 'Estádio',
    desc: 'Define quantos torcedores cabem e quanto entra de bilheteria.',
    levels: ['Terreno herdado', 'Campo de várzea', 'Estádio municipal', 'Estádio do interior', 'Gigante de concreto', 'Arena', 'Templo'],
    about: [
      'Terra batida, trave de madeira e a torcida em pé na beira do campo.',
      'Alambrado colado no campo, um lance de arquibancada e o bar do lado.',
      'Arquibancada coberta de cimento, cabine de rádio e bilheteria no portão.',
      'Quatro setores de arquibancada, torres de refletor e placar eletrônico.',
      'Dois anéis de concreto, marquise e rampas para receber a multidão.',
      'Torcida perto do gramado, cobertura em todo o anel, telão e camarotes.',
      'Cobertura em tenda que acende à noite, dois paredões de lance único atrás dos gols e cem mil vozes lá dentro.',
    ],
    // O nível 6 é a obra dos sonhos de quem já está no topo (docs/CONTRATO.md 22): meta de várias temporadas, só para o seu clube.
    cost: [0, 10000, 110000, 600000, 5500000, 22000000, 180000000],
    weeks: [0, 2, 4, 6, 9, 12, 30],
    upkeep: [0, 60, 600, 6000, 40000, 120000, 260000],
    division: [0, 0, 1, 2, 3, 4, 5],
    capacity: [80, 500, 5000, 12000, 40000, 70000, 100000],
    draw: [1, 1, 1, 1, 1, 1, 1.3],      // procura por ingresso: o Templo vira passeio, e gente de fora quer conhecer
    open: 6,                            // maior nível oferecido ao jogador. O 6 (100 mil) foi liberado em 26/12/2026, com o modelo 3D conferido; 5 tranca de novo
    effect: (level) => `Capacidade: ${thousands(BUILDINGS.stadium.capacity[level])}`,
  },
  pitch: {
    name: 'Campo de treino',
    desc: 'Faz os jogadores evoluírem mais rápido no treino.',
    levels: ['Chão batido', 'Gramado simples', 'Gramado drenado', 'Centro de treinamento'],
    cost: [0, 9000, 75000, 1200000],
    weeks: [0, 2, 3, 5],
    upkeep: [0, 50, 450, 5000],
    division: [0, 0, 1, 3],
    growth: [0.6, 0.95, 1.35, 1.8],
    effect: (level) => (level ? `Evolução no treino: +${Math.round((BUILDINGS.pitch.growth[level] / BUILDINGS.pitch.growth[0] - 1) * 100)}%` : 'Evolução no treino: básica'),
  },
  gym: {
    name: 'Academia',
    desc: 'Recupera a energia entre os jogos e segura a queda física dos veteranos.',
    levels: ['Sem academia', 'Sala de pesos', 'Academia equipada', 'Centro de preparação física'],
    cost: [0, 8000, 65000, 900000],
    weeks: [0, 1, 3, 4],
    upkeep: [0, 40, 400, 4000],
    division: [0, 0, 1, 2],
    effect: (level) => (level ? `Energia por semana: +${level * LIFE.gymRecovery}; cansaço no jogo: -${level * 5}%` : 'Recuperação de energia: básica'),
  },
  medical: {
    name: 'Departamento médico',
    desc: 'Diminui as lesões e encurta o tempo parado.',
    levels: ['Caixa de primeiros socorros', 'Sala de massagem', 'Clínica do clube', 'Centro médico'],
    cost: [0, 7000, 60000, 850000],
    weeks: [0, 1, 3, 4],
    upkeep: [0, 40, 400, 4000],
    division: [0, 0, 1, 2],
    effect: (level) => (level ? `Risco de lesão: -${level * 18}%; tempo parado: -${level * 15}%` : 'Risco de lesão: normal'),
  },
  academy: {
    name: 'Categorias de base',
    desc: 'Revela garotos com mais potencial no fim de cada temporada.',
    levels: ['Peneira na rua', 'Escolinha', 'Base estruturada', 'Academia de talentos'],
    cost: [0, 10000, 90000, 1500000],
    weeks: [0, 2, 4, 6],
    upkeep: [0, 60, 600, 6000],
    division: [0, 0, 1, 3],
    intake: [1, 2, 3, 3],
    effect: (level) => {
      const n = BUILDINGS.academy.intake[level];
      return `${n} ${n === 1 ? 'garoto' : 'garotos'} por temporada${level ? `; potencial: +${level * 4}` : ''}`;
    },
  },
  store: {
    name: 'Loja do clube',
    desc: 'Vende camisa e lembrança; rende mais com a torcida grande.',
    levels: ['Sem loja', 'Barraca de camisas', 'Loja no estádio', 'Megaloja'],
    cost: [0, 7000, 60000, 900000],
    weeks: [0, 1, 3, 4],
    upkeep: [0, 30, 350, 4000],
    division: [0, 0, 1, 2],
    perFan: [0, 0.8, 1.1, 1.4],
    effect: (level, state) => (level ? `Renda por semana: cerca de ${brl(niceMoney(storeIncomeAt(state, level)))}` : 'Sem renda de loja'),
  },
  office: {
    name: 'Sede',
    desc: 'Traz propostas de patrocínio melhores e atrai jogadores mais fortes ao mercado.',
    levels: ['Mesa no boteco', 'Salinha alugada', 'Sede própria', 'Centro administrativo'],
    cost: [0, 9000, 80000, 1300000],
    weeks: [0, 1, 3, 5],
    upkeep: [0, 50, 450, 5000],
    division: [0, 0, 1, 3],
    sponsor: [1, 1.25, 1.5, 1.8],
    market: [0, 1, 2, 3],
    effect: (level) => (level ? `Propostas de patrocínio: +${Math.round((BUILDINGS.office.sponsor[level] - 1) * 100)}%; mercado: +${level} de força` : 'Propostas de patrocínio: valor básico'),
  },
};

export function storeIncomeAt(state, level) {
  const { fans, fansMood } = state.club;
  const price = BALANCE.storePrice[state.season.division];
  return Math.round(fans * BUILDINGS.store.perFan[level] * price * (0.6 + fansMood / 150));
}

// Custo da obra hoje: crédito barato ou cimento caro mudam o orçamento.
const costOf = (state, id, level) => { const k = worldRules(state).buildCost; const raw = BUILDINGS[id].cost[level]; return k === 1 ? raw : niceMoney(raw * k); };

// Maior nível que a obra pode alcançar hoje.
export const topLevel = (id) => BUILDINGS[id].open ?? BUILDINGS[id].levels.length - 1;

// Manutenção de hoje. Obra maior do que a divisão pede fica com setores fechados e custa menos (NETS.idleUpkeep):
// quem cai não carrega a conta de um estádio de Série A com renda de várzea.
export function upkeepOf(state, id) {
  const def = BUILDINGS[id];
  const { level } = state.buildings[id];
  const idle = Math.max(0, def.division[level] - state.season.division);
  return idle ? Math.round((def.upkeep[level] * NETS.idleUpkeep ** idle) / 10) * 10 : def.upkeep[level];
}

export const totalUpkeep = (state) => BUILDING_IDS.reduce((s, id) => s + upkeepOf(state, id), 0);

function upgradeCheck(state, id) {
  const def = BUILDINGS[id];
  const { level, buildWeeksLeft } = state.buildings[id];
  const no = (reason) => ({ ok: false, reason });
  if (buildWeeksLeft > 0) return no(`Obra em andamento: ${buildWeeksLeft === 1 ? 'falta 1 semana' : `faltam ${buildWeeksLeft} semanas`}.`);
  if (level >= topLevel(id)) return no('Já está no nível máximo.');
  if (state.season.division < def.division[level + 1]) return no(`Só a partir ${divisionText(def.division[level + 1], 'de')}.`);
  if (state.club.money < 0) return no('O clube está no vermelho. Quite a dívida antes de construir.');
  const missing = costOf(state, id, level + 1) - state.club.money;
  if (missing > 0) return no(`Falta caixa: ${brl(missing)}.`);
  return { ok: true, reason: '' };
}

export function buildingInfo(state, id) {
  if (!own(BUILDINGS, id)) return null;
  const def = BUILDINGS[id];
  const { level, buildWeeksLeft } = state.buildings[id];
  const n = level + 1;
  return {
    id,
    name: def.name,
    desc: def.about?.[level] ?? def.desc,
    level,
    maxLevel: topLevel(id),
    levelName: def.levels[level],
    effectText: def.effect(level, state),
    buildWeeksLeft,
    next: n <= topLevel(id)
      ? { level: n, levelName: def.levels[n], desc: def.about?.[n] ?? def.desc, cost: costOf(state, id, n), weeks: def.weeks[n], effectText: def.effect(n, state), upkeep: def.upkeep[n] }
      : null,
    upkeep: upkeepOf(state, id),
    // Texto pronto quando a manutenção está reduzida; vazio quando é a cheia.
    upkeepText: upkeepOf(state, id) < def.upkeep[level] ? `Setores fechados enquanto o clube joga ${divisionText(state.season.division, 'em')}: manutenção reduzida.` : '',
    canUpgrade: upgradeCheck(state, id),
  };
}

export const listBuildings = (state) => BUILDING_IDS.map((id) => buildingInfo(state, id));

export function upgradeBuilding(state, id) {
  if (!own(BUILDINGS, id)) return fail('Obra desconhecida.');
  if (state.match) return fail('Espere o apito final para começar uma obra.');
  const check = upgradeCheck(state, id);
  if (!check.ok) return fail(check.reason);
  const def = BUILDINGS[id];
  const building = state.buildings[id];
  const cost = costOf(state, id, building.level + 1);
  const weeks = def.weeks[building.level + 1];
  book(state, 'construction', -cost);
  building.buildWeeksLeft = weeks;
  addNews(state, 'club', `Obra iniciada: ${def.levels[building.level + 1]}. Prazo de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}.`);
  return { ok: true, cost, weeks };
}

// Uma semana de obra; devolve as linhas das que ficaram prontas.
export function advanceBuildings(state) {
  const lines = [];
  for (const id of BUILDING_IDS) {
    const building = state.buildings[id];
    if (building.buildWeeksLeft <= 0) continue;
    building.buildWeeksLeft -= 1;
    if (building.buildWeeksLeft > 0) continue;
    building.level += 1;
    const line = `Obra concluída: ${BUILDINGS[id].levels[building.level]}. ${BUILDINGS[id].effect(building.level, state)}.`;
    lines.push(line);
    addNews(state, 'club', line);
  }
  return lines;
}
