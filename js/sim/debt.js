// Dívida com consequência gradual (docs/CONTRATO.md 10.4). A régua é uma só: semanas de folha salarial em dívida.
// Degraus em DEBT (constants.js): aviso, vaquinha, embargo, venda forçada e, no extremo, perda de pontos com acordo.
import { BALANCE, DEBT } from './constants.js';
import { brl, niceMoney, totalWages } from './util.js';

const STEPS = ['warn', 'bailout', 'embargo', 'sale', 'points'];
const round1 = (v) => Math.round(v * 10) / 10;

// Quantas semanas de folha o clube deve. 0 com o caixa em dia.
export function debtWeeks(state) {
  if (state.club.money >= 0) return 0;
  const wages = totalWages(state);
  return wages > 0 ? round1(-state.club.money / wages) : DEBT.points;
}

// 'ok', 'red' (no vermelho, ainda sem degrau) ou o degrau mais alto alcançado.
export const debtLevel = (state) => STEPS.filter((id) => debtWeeks(state) >= DEBT[id]).pop() ?? (state.club.money < 0 ? 'red' : 'ok');

// Teto da vaquinha: a torcida dá o que pode, e isso depende de quantos são.
export const bailoutCap = (state) => niceMoney(state.club.fans * DEBT.bailoutPerFan * BALANCE.storePrice[state.season.division]);

const STEP_TEXT = {
  warn: () => 'A diretoria avisa e a confiança dela cai.',
  bailout: (state) => `A torcida faz vaquinha, uma vez por temporada: cobre metade da dívida, até ${brl(bailoutCap(state))}.`,
  embargo: () => 'A federação só registra renovação de contrato sem aumento.',
  sale: () => `A diretoria vende o jogador mais valioso para pagar as contas, e repete a cada ${DEBT.saleEvery} semanas.`,
  points: () => `O clube perde ${DEBT.pointsLost} pontos e fecha acordo com os credores. É o caso extremo.`,
};
const STEP_LABEL = { warn: 'Aviso da diretoria', bailout: 'Vaquinha da torcida', embargo: 'Embargo de renovações', sale: 'Venda forçada', points: 'Perda de pontos' };

// Para a tela de Finanças: onde a dívida está e o que acontece em cada degrau. Consulta pura.
export function debtInfo(state) {
  const weeks = debtWeeks(state);
  const level = debtLevel(state);
  const debt = Math.max(0, -state.club.money);
  const steps = STEPS.map((id) => ({ id, weeks: DEBT[id], label: STEP_LABEL[id], text: STEP_TEXT[id](state), reached: weeks >= DEBT[id] }));
  const ahead = steps.find((s) => !s.reached);
  const text = level === 'ok' ? 'Contas em dia.'
    : `Dívida de ${brl(debt)}: ${String(weeks).replace('.', ',')} ${weeks === 1 ? 'semana' : 'semanas'} de folha. No vermelho, o clube não contrata nem começa obra.`;
  const next = level === 'ok' || !ahead ? '' : `Se a dívida chegar a ${ahead.weeks} semanas de folha: ${ahead.text.charAt(0).toLowerCase()}${ahead.text.slice(1)}`;
  return { level, debt, weeks, wages: totalWages(state), steps, text, next };
}
