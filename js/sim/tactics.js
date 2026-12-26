// Tática com contrapartida. Tudo em pontos de setor (ataque, meio, defesa), multiplicados por LIFE.tactic
// e somados por cima da força.
import { DEFAULT_TACTICS, LIFE, TACTICS } from './constants.js';
import { clamp, fail, own } from './util.js';
import { findPlayer } from './lineup.js';

/*
 * 1) O que cada escolha faz sozinha: ganha de um lado, paga do outro.
 *
 *              ataque  meio  defesa  cansaço
 *  posse        -0.6   +1.9   -0.2    -1%
 *  contra-atq.  +0.1   -1.6   +1.0    +2%
 *  direto       +0.8   -1.5    0.0     0
 *  pressão baixa -0.3  -0.9   +0.9    -5%
 *  pressão alta +0.5   +1.2   -0.7   +10%
 *  linha recuada -0.9  -0.7   +1.3    -1%
 *  linha alta   +0.8   +0.9   -1.3    +2%
 *  cadenciado   -0.6   +0.6   +0.4    -3%
 *  acelerado    +1.0   -0.4   -0.6    +6%
 */
const SELF = {
  style: { possession: [-0.6, 1.9, -0.2, 0.99], balanced: [0, 0, 0, 1], counter: [0.1, -1.6, 1, 1.02], direct: [0.8, -1.5, 0, 1] },
  pressing: { low: [-0.3, -0.9, 0.9, 0.95], mid: [0, 0, 0, 1], high: [0.5, 1.2, -0.7, 1.1] },
  line: { deep: [-0.9, -0.7, 1.3, 0.99], normal: [0, 0, 0, 1], high: [0.8, 0.9, -1.3, 1.02] },
  tempo: { slow: [-0.6, 0.6, 0.4, 0.97], normal: [0, 0, 0, 1], fast: [1, -0.4, -0.6, 1.06] },
};

/*
 * 2) Casamento com o jeito do adversário: [minha escolha, escolha dele, ataque, meio, defesa, por quê].
 *    Vale para os dois lados: o adversário soma as mesmas linhas contra você.
 *
 *  contra-ataque  > linha alta (campo aberto)          < linha recuada (não há espaço)
 *  jogo direto    > pressão alta e linha alta          < linha recuada (zaga plantada)
 *  posse          > pressão baixa, linha recuada cansa < pressão alta de quem tem mais time
 *  pressão alta   > posse e ritmo cadenciado           < jogo direto
 *  linha alta     > posse e cadenciado (encurta)       < contra-ataque e direto
 *  linha recuada  > contra-ataque e direto             < posse (ele instala no seu campo)
 *  acelerado      > pressão alta                       < linha recuada
 */
const VERSUS = [
  ['style.counter', 'line.high', 2.4, 0, 0, 'contra-ataque nas costas da linha alta'],
  ['style.counter', 'line.deep', -1.6, 0, 0, 'contra-ataque sem espaço, com o adversário recuado'],
  ['style.counter', 'style.possession', 0.6, 0.4, 0, 'contra-ataque contra quem gosta da bola'],
  ['style.direct', 'line.high', 1.3, 0, 0, 'bola longa por cima da linha alta'],
  ['style.direct', 'pressing.high', 0.4, 1.7, 0, 'bola longa para pular a pressão alta'],
  ['style.direct', 'line.deep', -1.3, 0, 0, 'bola longa em cima de zaga plantada'],
  ['style.possession', 'pressing.low', 0.4, 1.3, 0, 'posse contra quem deixa jogar'],
  ['style.possession', 'line.deep', 0.9, 0.5, 0, 'posse para empurrar o adversário recuado'],
  ['style.possession', 'pressing.high', 0, -1.6, -0.6, 'saída de bola apertada pela pressão alta'],
  ['pressing.high', 'style.possession', 0.9, 0.7, 0, 'pressão alta em quem sai tocando'],
  ['pressing.high', 'tempo.slow', 0.5, 0.4, 0, 'pressão alta contra time lento'],
  ['pressing.high', 'style.direct', 0, -0.9, -0.5, 'pressão alta inútil contra bola longa'],
  ['pressing.low', 'style.counter', 0, 0.5, 0.8, 'um bloco paciente para segurar o contra-ataque'],
  ['line.high', 'style.possession', 0, 0.7, 1, 'linha alta para encurtar o campo de quem toca'],
  ['line.high', 'tempo.slow', 0, 0.3, 0.8, 'linha alta contra time lento'],
  ['line.high', 'style.counter', 0, 0, -0.7, 'linha alta exposta ao contra-ataque'],
  ['line.deep', 'style.direct', 0, 0, 0.6, 'zaga plantada contra bola longa'],
  ['line.deep', 'style.possession', 0, -0.8, 0, 'time recuado dá a bola para quem sabe usar'],
  ['tempo.fast', 'pressing.high', 0.8, 0.3, 0, 'ritmo rápido para escapar da pressão alta'],
  ['tempo.fast', 'line.deep', -0.9, 0, 0, 'pressa contra defesa fechada'],
  ['tempo.slow', 'pressing.high', 0, -1, -0.4, 'time lento sufocado pela pressão alta'],
  ['tempo.slow', 'line.deep', 0.7, 0.2, 0, 'paciência contra defesa fechada'],
].map(([mine, theirs, atk, mid, def, why]) => ({ mine: mine.split('.'), theirs: theirs.split('.'), atk, mid, def, why }));

export const TECH_PRESS = 0.12;   // pressão alta: por ponto de meio-campo a mais que o rival

// Quanto a tática `mine` soma aos meus setores contra `theirs`. gap = meu meio − meio dele.
export function tacticEdge(mine, theirs, gap = 0) {
  const out = { atk: 0, mid: 0, def: 0 };
  for (const key of Object.keys(SELF)) {
    const [atk, mid, def] = SELF[key][mine[key]] ?? [0, 0, 0];
    out.atk += atk;
    out.mid += mid;
    out.def += def;
  }
  for (const r of VERSUS) {
    if (mine[r.mine[0]] !== r.mine[1] || theirs[r.theirs[0]] !== r.theirs[1]) continue;
    out.atk += r.atk;
    out.mid += r.mid;
    out.def += r.def;
  }
  // Peso geral das duas tabelas: ajuste certo vale de 2 a 4 pontos, não o jogo.
  for (const k of ['atk', 'mid', 'def']) out[k] *= LIFE.tactic;
  // Pressionar rouba a bola de quem é pior tecnicamente; contra quem é melhor, corre atrás.
  if (mine.pressing === 'high') out.mid += clamp(gap * TECH_PRESS, -1.4, 1.4);
  return out;
}

export const edgeReasons = (mine, theirs) => VERSUS
  .filter((r) => mine[r.mine[0]] === r.mine[1] && theirs[r.theirs[0]] === r.theirs[1])
  .map((r) => ({ why: r.why, value: r.atk + r.mid + r.def }));

export const tacticLoad = (t) => Object.keys(SELF).reduce((x, key) => x * (SELF[key][t[key]]?.[3] ?? 1), 1);

let every = null;
export function allTactics() {
  if (every) return every;
  const out = [];
  for (const style of TACTICS.style) for (const pressing of TACTICS.pressing) for (const line of TACTICS.line) for (const tempo of TACTICS.tempo) out.push({ style, pressing, line, tempo });
  every = out;
  return out;
}

const mean = (list, of) => (list.length ? list.reduce((s, x) => s + of(x), 0) / list.length : 0);

// 0 a 100: quanto a tática pede o que o elenco tem.
export function tacticFit(state, tactics = state.lineup.tactics) {
  const eleven = state.lineup.starters.map((id) => findPlayer(state, id)).filter(Boolean);
  const field = eleven.filter((p) => p.pos !== 'GK');
  const line = (pos) => field.filter((p) => p.pos === pos);
  const all = mean(field, (p) => p.ovr);
  const lead = (pos) => (line(pos).length ? mean(line(pos), (p) => p.ovr) - all : -4);
  const age = mean(field, (p) => p.age);
  const legs = mean(field, (p) => p.energy) - 82;
  const by = {
    style: { possession: 50 + lead('MID') * 9, balanced: 52, counter: 48 + lead('DEF') * 4 + (28 - mean(line('ATT'), (p) => p.age)) * 4, direct: 50 + lead('ATT') * 9 },
    pressing: { low: 50 + (age - 26) * 4, mid: 52, high: 54 + (26 - age) * 5 + legs * 1.2 },
    line: { deep: 50 + (mean(line('DEF'), (p) => p.age) - 26) * 4, normal: 52, high: 52 + (26 - mean(line('DEF'), (p) => p.age)) * 5 },
    tempo: { slow: 50 + lead('MID') * 5 + (age - 26) * 2, normal: 52, fast: 52 + legs + (26 - age) * 4 },
  };
  const parts = Object.fromEntries(Object.keys(by).map((k) => [k, clamp(by[k][tactics[k]], 10, 95)]));
  return { score: Math.round(parts.style * 0.45 + parts.pressing * 0.25 + parts.line * 0.12 + parts.tempo * 0.18), parts };
}
export const fitBonus = (score) => clamp((score - 52) * 0.035, -1.2, 1.2);

// Tática repetida vira livro aberto: os rivais passam a esperar por ela.
// O básico (tudo no meio) quase não tem o que estudar; quanto mais escolhas fora do padrão, mais fácil de marcar.
const signature = (t) => Math.min(1, 0.2 + 0.4 * Object.keys(DEFAULT_TACTICS).filter((k) => t[k] !== DEFAULT_TACTICS[k]).length);
export const studied = (state) => signature(state.lineup.tactics) * clamp(((state.sim.tacticRun ?? 0) - 4) * 0.15, 0, 1.2);
export const tacticKey = (t) => [t.style, t.pressing, t.line, t.tempo].join('.');

const LABELS = {
  style: {
    possession: ['Posse de bola', 'Domina o meio e cria menos chance clara. Sofre com pressão alta.'],
    balanced: ['Equilibrado', 'Sem grande força e sem grande buraco.'],
    counter: ['Contra-ataque', 'Entrega a bola e mata nas costas de linha alta. Trava contra time recuado.'],
    direct: ['Jogo direto', 'Bola longa no atacante: pula a pressão, perde o meio.'],
  },
  pressing: {
    low: ['Baixa', 'Poupa perna e fecha a área, mas dá a bola ao adversário.'],
    mid: ['Média', 'Aperta no campo de defesa. Gasto normal.'],
    high: ['Alta', 'Rouba a bola de time fraco no passe. Cansa muito e abre espaço atrás.'],
  },
  line: {
    deep: ['Recuada', 'Protege contra velocidade e bola longa; o meio fica longe.'],
    normal: ['Normal', 'Defesa no lugar de sempre.'],
    high: ['Alta', 'Encurta o campo contra quem toca. Perigosa contra contra-ataque.'],
  },
  tempo: {
    slow: ['Cadenciado', 'Poupa energia e fura defesa fechada com paciência.'],
    normal: ['Normal', 'Sem forçar o ritmo.'],
    fast: ['Acelerado', 'Mais chance dos dois lados e mais cansaço.'],
  },
};
export const tacticLabel = (key, id) => LABELS[key][id][0];

export function styleText(t) {
  const extra = [
    t.pressing !== 'mid' && `pressão ${tacticLabel('pressing', t.pressing).toLowerCase()}`,
    t.line !== 'normal' && `linha ${tacticLabel('line', t.line).toLowerCase()}`,
    t.tempo !== 'normal' && `ritmo ${tacticLabel('tempo', t.tempo).toLowerCase()}`,
  ].filter(Boolean);
  return [tacticLabel('style', t.style), ...extra].join(', ');
}

const WEAK_FIT = {
  style: { possession: 'o meio-campo não tem bola para isso', counter: 'faltam pernas novas na frente', direct: 'o ataque não ganha as bolas longas', balanced: '' },
  pressing: { high: 'o time não tem fôlego para apertar lá em cima', low: 'o time é novo demais para ficar só esperando', mid: '' },
  line: { high: 'a zaga é pesada para jogar adiantada', deep: 'a zaga aguenta jogar mais à frente', normal: '' },
  tempo: { fast: 'as pernas não acompanham o ritmo', slow: 'o meio não segura a bola nesse passo', normal: '' },
};

export function tacticsInfo(state) {
  const { tactics } = state.lineup;
  const options = Object.fromEntries(Object.entries(TACTICS).map(([key, ids]) => [key, ids.map((id) => ({ id, label: LABELS[key][id][0], desc: LABELS[key][id][1] }))]));
  const { score, parts } = tacticFit(state);
  const [worst, value] = Object.entries(parts).sort((a, b) => a[1] - b[1])[0];
  const why = value < 42 ? WEAK_FIT[worst][tactics[worst]] : '';
  let text = score >= 62 ? 'Cai como uma luva neste elenco.' : score >= 47 ? 'O elenco dá conta desse jeito de jogar.' : 'Não é o jogo deste elenco.';
  if (why) text += ` Só que ${why}.`;
  if (studied(state) >= 0.4) text += ' Os rivais já conhecem essa tática de cor: vale mudar alguma coisa.';
  const load = Math.round(LIFE.drain * tacticLoad(tactics));
  const effort = tacticLoad(tactics);
  const pace = effort >= 1.05 ? 'Desgaste alto' : effort > 0.96 ? 'Desgaste normal' : 'Desgaste baixo';
  return { options, fit: { score, text }, load: { text: `${pace}: cada titular gasta perto de ${load} de energia por jogo.` } };
}

export function setTactics(state, change) {
  if (!change || typeof change !== 'object') return fail('Escolha pelo menos um ajuste de tática.');
  const keys = Object.keys(TACTICS).filter((k) => own(change, k) && change[k] !== undefined);
  if (!keys.length) return fail('Escolha pelo menos um ajuste de tática.');
  for (const k of keys) if (!TACTICS[k].includes(change[k])) return fail('Opção de tática desconhecida.');
  if (state.match?.finished) return fail('A partida já terminou.');
  for (const k of keys) state.lineup.tactics[k] = change[k];
  return { ok: true, tactics: { ...state.lineup.tactics } };
}

export const cleanTactics = (t) => Object.fromEntries(Object.keys(DEFAULT_TACTICS).map((k) => [k, TACTICS[k].includes(t?.[k]) ? t[k] : DEFAULT_TACTICS[k]]));
