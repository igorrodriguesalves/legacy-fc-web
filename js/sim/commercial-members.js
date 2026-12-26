// Sócio-torcedor, fã-clubes e negócios do clube fora do lote.
import { BALANCE } from './constants.js';
import { BUILDINGS } from './buildings.js';
import { recentForm } from './league.js';
import { chance, pick } from './rng.js';
import { addNews, book, brl, clamp, fail, niceMoney, own, thousands } from './util.js';
import { NEIGHBORHOODS, RULES, VENTURES, VENTURE_IDS } from './commercial-data.js';

const stadium = (state) => state.buildings.stadium.level;
const moodFactor = (state) => 0.6 + state.club.fansMood / 150;

// 0 a 1; sem jogo na temporada, meio-termo.
export function formShare(state) {
  const form = recentForm(state, state.teams.find((t) => t.isPlayer).id);
  if (!form.length) return 0.5;
  return form.reduce((s, r) => s + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0) / (form.length * 3);
}

// ---------- Sócio-torcedor ----------
export const memberRefPrice = (state) => RULES.memberPrice[state.season.division];
export const memberLimits = (state) => ({ min: 5, max: memberRefPrice(state) * 3 });
const weeklyOf = (count, price) => Math.round((count * price) / RULES.memberWeeks);
// Quem não aceita o preço de hoje para de pagar antes de devolver a carteirinha: encher a base barato e cobrar caro de uma vez não rende.
const payers = (state) => Math.min(state.members.count, Math.ceil(memberPotential(state) * RULES.memberSlack));
export const membersIncome = (state) => weeklyOf(payers(state), state.members.price);

// Quantos sócios o clube sustenta hoje. O preço que mais rende fica um pouco abaixo da referência.
export function memberPotential(state, price = state.members.price) {
  const { fans } = state.club;
  const { clubs, campaigns } = state.members;
  const results = 0.85 + 0.3 * formShare(state);
  const reach = 1 + Math.min(0.35, clubs * 0.01) + campaigns * 0.06;
  const cost = Math.min(1.7, Math.exp(-1.15 * (price / memberRefPrice(state) - 1)));
  return Math.round(Math.min(fans * 0.7, fans * RULES.memberRate[stadium(state)] * moodFactor(state) * results * reach * cost));
}

export const clubsTarget = (state) => Math.floor((state.club.fans / 150) ** 0.55);
// Gente a mais nos jogos fora: a caravana dos fã-clubes.
export const caravanFans = (state) => Math.round(state.members.clubs * 4 + state.members.count * 0.02);

// Proporcional à base, para não virar pechincha em clube grande nem impossível no pequeno.
const campaignCost = (state) => niceMoney(Math.max(200, 1.6 * weeklyOf(memberPotential(state, memberRefPrice(state)), memberRefPrice(state))));

function campaignCheck(state) {
  const no = (reason) => ({ ok: false, reason });
  if (state.season.over) return no('A temporada acabou. A campanha fica para a próxima.');
  if (state.members.campaigns >= RULES.campaignsPerSeason) return no(`Limite de ${RULES.campaignsPerSeason} campanhas por temporada.`);
  const missing = campaignCost(state) - state.club.money;
  if (missing > 0) return no(`Falta caixa: ${brl(missing)}.`);
  return { ok: true, reason: '' };
}

export function membersInfo(state) {
  const { count, clubs, price } = state.members;
  const potential = memberPotential(state);
  const ratio = price / memberRefPrice(state);
  const text = ratio > 1.35 ? 'A mensalidade está salgada: tem sócio rasgando a carteirinha.'
    : count < potential * 0.7 ? 'Tem torcedor querendo se associar. A base cresce a cada semana.'
      : count > potential * 1.1 ? 'A empolgação passou e parte dos sócios deixa de pagar.'
        : ratio < 0.6 ? 'Mensalidade de amigo: muita carteirinha, pouco dinheiro.'
          : 'A base está firme. Torcida maior, vitórias e estádio melhor trazem mais sócios.';
  return { count, clubs, price, ...memberLimits(state), weekly: membersIncome(state), potential, text, canCampaign: campaignCheck(state), campaignCost: campaignCost(state) };
}

export function setMemberPrice(state, price) {
  const { min, max } = memberLimits(state);
  if (typeof price !== 'number' || !Number.isFinite(price)) return fail('Informe um valor válido para a mensalidade.');
  state.members.price = clamp(Math.round(price), min, max);
  return { ok: true, price: state.members.price, min, max };
}

export function runMemberCampaign(state) {
  if (state.match) return fail('Espere o apito final para lançar a campanha.');
  const check = campaignCheck(state);
  if (!check.ok) return fail(check.reason);
  const cost = campaignCost(state);
  const { members } = state;
  book(state, 'losses', -cost);
  members.campaigns += 1;
  const potential = memberPotential(state);
  const joined = Math.max(1, Math.round(Math.min(potential * 0.3, Math.max(0, potential * 1.1 - members.count))));
  members.count += joined;
  addNews(state, 'club', `Campanha de sócios na rua: ${thousands(joined)} ${joined === 1 ? 'carteirinha nova' : 'carteirinhas novas'}.`);
  return { ok: true, cost, joined };
}

export function weekMembers(state, lines, news) {
  const { members, club, rng } = state;
  const gap = memberPotential(state) - members.count;
  // Sai mais rápido do que entra: subir e baixar o preço toda semana não compensa.
  const move = gap * (gap > 0 ? 0.1 : 0.25);
  members.count = Math.max(0, members.count + (move > 0 ? Math.ceil(move) : Math.floor(move)));
  const target = clubsTarget(state);
  if (members.clubs < target && chance(rng, 0.45)) {
    members.clubs += 1;
    const joined = Math.max(1, Math.round(club.fans * 0.004));
    members.count += joined;
    const line = `Novo fã-clube: ${pick(rng, NEIGHBORHOODS)}. ${members.clubs === 1 ? 'É o primeiro do clube.' : `Já são ${members.clubs}.`}`;
    lines.push(line);
    news('club', line);
  } else if (members.clubs > target + 1 && chance(rng, 0.2)) members.clubs -= 1;
  // Mensalidade abusiva azeda a arquibancada.
  if (members.count > 0 && members.price > memberRefPrice(state) * 1.6 && chance(rng, 0.5)) club.fansMood = clamp(club.fansMood - 1, 0, 100);
  members.history.unshift({ round: state.season.round + 1, count: members.count });   // mais recente primeiro
  if (members.history.length > RULES.memberHistory) members.history.length = RULES.memberHistory;
}

// ---------- Negócios ----------
export function ventureIncomeAt(state, id, level) {
  const def = VENTURES[id];
  const food = 1 + (def.food ?? 0) * ((state.world?.rules?.barIncome ?? 1) - 1);
  const titles = id === 'museum' ? 1 + Math.min(0.4, state.stats.titles * 0.05) : 1;
  return Math.round(Math.min(state.club.fans, def.reach[level]) * def.perFan[level] * BALANCE.storePrice[state.season.division] * moodFactor(state) * titles * food);
}
export const venturesIncome = (state) => VENTURE_IDS.reduce((s, id) => s + ventureIncomeAt(state, id, state.ventures[id].level), 0);
export const venturesUpkeep = (state) => VENTURE_IDS.reduce((s, id) => s + VENTURES[id].upkeep[state.ventures[id].level], 0);

const lockText = (state, id, level) => {
  const need = VENTURES[id].stadium[level];
  return stadium(state) >= need ? '' : `Exige o estádio no nível ${need}: ${BUILDINGS.stadium.levels[need]}.`;
};

function ventureCheck(state, id) {
  const no = (reason) => ({ ok: false, reason });
  const def = VENTURES[id];
  const { level, buildWeeksLeft } = state.ventures[id];
  if (buildWeeksLeft > 0) return no(`Obra em andamento: ${buildWeeksLeft === 1 ? 'falta 1 semana' : `faltam ${buildWeeksLeft} semanas`}.`);
  if (level >= def.levels.length - 1) return no('Já está no tamanho máximo.');
  const lock = lockText(state, id, level + 1);
  if (lock) return no(lock);
  if (state.club.money < 0) return no('O clube está no vermelho. Quite a dívida antes de investir.');
  const missing = def.cost[level + 1] - state.club.money;
  if (missing > 0) return no(`Falta caixa: ${brl(missing)}.`);
  return { ok: true, reason: '' };
}

export const listVentures = (state) => VENTURE_IDS.map((id) => {
  const def = VENTURES[id];
  const { level, buildWeeksLeft } = state.ventures[id];
  const n = level + 1;
  const lock = level ? '' : lockText(state, id, 1);
  return {
    id,
    name: def.name,
    desc: def.desc,
    level,
    maxLevel: def.levels.length - 1,
    levelName: def.levels[level],
    unlocked: !lock,
    lockText: lock,
    buildWeeksLeft,
    weekly: ventureIncomeAt(state, id, level),
    upkeep: def.upkeep[level],
    next: n < def.levels.length ? {
      cost: def.cost[n],
      weeks: def.weeks[n],
      weekly: ventureIncomeAt(state, id, n),
      upkeep: def.upkeep[n],
      text: `${def.levels[n]}: atende até ${thousands(def.reach[n])} torcedores, com manutenção de ${brl(def.upkeep[n])} por semana.`,
    } : null,
    canBuild: ventureCheck(state, id),
  };
});

export function buildVenture(state, id) {
  if (!own(VENTURES, id)) return fail('Negócio desconhecido.');
  if (state.match) return fail('Espere o apito final para começar uma obra.');
  const check = ventureCheck(state, id);
  if (!check.ok) return fail(check.reason);
  const def = VENTURES[id];
  const venture = state.ventures[id];
  const cost = def.cost[venture.level + 1];
  const weeks = def.weeks[venture.level + 1];
  book(state, 'construction', -cost);
  venture.buildWeeksLeft = weeks;
  addNews(state, 'club', `Obra iniciada: ${def.levels[venture.level + 1]}. Prazo de ${weeks} semanas.`);
  return { ok: true, cost, weeks };
}

export function weekVentures(state, lines, news) {
  for (const id of VENTURE_IDS) {
    const venture = state.ventures[id];
    if (venture.buildWeeksLeft <= 0) continue;
    venture.buildWeeksLeft -= 1;
    if (venture.buildWeeksLeft > 0) continue;
    venture.level += 1;
    const line = `Inaugurado: ${VENTURES[id].levels[venture.level]}. Renda por semana: cerca de ${brl(niceMoney(ventureIncomeAt(state, id, venture.level)))}.`;
    lines.push(line);
    news('club', line);
  }
}
