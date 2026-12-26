// Tribunal do Tapetão: processo, julgamento, recurso, acordo e cumprimento da pena.
import { chance, int, random } from './rng.js';
import { book, brl, clamp, fail, niceMoney } from './util.js';
import { COURT, COURT_ODDS, COURT_RULES, FINE, TRIAL_WEEKS } from './world-data.js';
import { VERDICT } from './fight-data.js';
import { findPlayer } from './lineup.js';
import { listText, suspend } from './bans.js';
import { ask, lastGate, memoOf, moveReputation, moveSupporters, pay, plural, stream, tell, worldRules } from './world-core.js';

export function initDiscipline(state) {
  const d = (state.discipline ??= {});
  for (const key of ['closedDoors', 'sectorBan', 'awayBan', 'touchlineBan']) d[key] ??= 0;
  d.pending ??= [];
}

const LIMIT = { closedDoors: 4, sectorBan: 5, awayBan: 5, touchlineBan: 4 };
const home = (n) => plural(n, 'jogo em casa', 'jogos em casa');
const PENALTY_TEXT = {
  closedDoors: (n) => `${plural(n, 'jogo', 'jogos')} de portões fechados`,
  sectorBan: (n) => `${home(n)} sem o setor da organizada`,
  awayBan: (n) => `${plural(n, 'jogo', 'jogos')} fora de casa sem a sua torcida`,
  touchlineBan: (n) => `${plural(n, 'jogo', 'jogos')} de gancho para o treinador`,
};
const SPORTING = Object.keys(PENALTY_TEXT);
const hasSporting = (s) => SPORTING.some((k) => s[k] > 0) || !!s.players?.length;

function describe(sentence) {
  const parts = SPORTING.filter((k) => sentence[k] > 0).map((k) => PENALTY_TEXT[k](sentence[k]));
  // Briga: jogos a mais para cada jogador (quem saiu do clube não entra na conta).
  for (const { games, nick } of sentence.players ?? []) parts.push(`${plural(games, 'jogo', 'jogos')} a mais para ${nick}`);
  if (sentence.fine > 0) parts.push(`multa de ${brl(sentence.fine)}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : parts[0] ?? 'nenhuma pena';
}

export const findCase = (state, id) => state.discipline.pending.find((c) => c.id === id) ?? null;

// ---------- processo ----------
// kind: chave de COURT_RULES. where: 'home' | 'away'. Devolve o processo, ou null quando o tribunal deixa passar.
// players: em briga de jogador, quem vai a julgamento: [{ id, role: 'start' | 'join' }].
export function openCase(state, kind, { where = 'home', derby = false, minute = 0, players = null, repeat = false } = {}) {
  const memo = memoOf(state);
  const rule = COURT_RULES[kind];
  const rng = stream(state, `processo:${memo.nextCase}`);
  const { flares } = worldRules(state);
  const odds = kind !== 'crowd:flares' ? rule.case : flares === 'allowed' ? 0 : flares === 'banned' ? 0.95 : rule.case;
  if (!chance(rng, odds)) return null;
  const c = {
    id: `caso${memo.nextCase}`,
    kind,
    text: `${rule.label}${derby ? ' no clássico' : ''}: o ${COURT} vai julgar o clube.`,
    round: state.season.round,
    season: state.season.number,
    stage: 'trial',                      // trial → sentence → cumprida
    week: state.sim.week + int(rng, ...TRIAL_WEEKS),
    where, derby, minute,
    named: false,                        // o clube entregou os responsáveis
    appealed: false,
    sentence: null,
    ...(repeat ? { repeat: true } : {}),
    ...(players ? { players: players.map((p) => ({ ...p })) } : {}),
  };
  memo.nextCase += 1;
  state.discipline.pending.push(c);
  return c;
}

const roll = (rng, [odds, min, max]) => (chance(rng, odds) ? int(rng, min, max) : 0);

// Cada passo do processo vira um fato: { caseId, kind, stage, text, sentence }. stage: 'acquitted' | 'sentenced' | 'enforced' | 'appeal'.
const fact = (c, stage, text) => ({ caseId: c.id, kind: c.kind, stage, text, sentence: c.sentence ? structuredClone(c.sentence) : null });

function judge(state, c, lines) {
  const base = COURT_RULES[c.kind];
  const rule = c.repeat && base.again ? { ...base, ...base.again } : base;
  const rng = stream(state, `sentenca:${c.id}`);
  const { record } = state.supporters;
  const { flares } = worldRules(state);
  if (chance(rng, COURT_ODDS.acquit + (c.named ? COURT_ODDS.named : 0))) {
    drop(state, c);
    const free = c.named ? `Absolvido: o ${COURT} levou em conta que o clube entregou os responsáveis.` : `Absolvido: o ${COURT} arquivou o caso (${rule.label.toLowerCase()}).`;
    tell(state, lines, 'club', free);
    return fact(c, 'acquitted', free);
  }
  // Reincidência pesa; colaborar alivia.
  const again = c.players ? 1 : 1 + 0.2 * clamp(record.incidents - 1, 0, 5);      // reincidência é da arquibancada; briga de jogador não herda
  const s = { fine: 0, closedDoors: 0, sectorBan: 0, awayBan: 0, touchlineBan: 0 };
  s.fine = niceMoney(FINE[state.season.division] * rule.fine * again * (0.75 + random(rng) * 0.6)
    * (c.kind === 'crowd:flares' && flares === 'banned' ? 2 : 1) * (c.derby ? 1.15 : 1) * (c.named ? 0.5 : 1));
  if (c.where === 'away' && rule.away) s.awayBan = roll(rng, rule.away);
  else {
    if (rule.closed) s.closedDoors = roll(rng, rule.closed);
    if (rule.sector && !s.closedDoors) s.sectorBan = roll(rng, rule.sector);
  }
  if (rule.touchline) s.touchlineBan = roll(rng, rule.touchline);
  if (c.kind === 'crowd:flares' && (record.flares ?? 0) >= COURT_ODDS.flaresRepeat && chance(rng, COURT_ODDS.flaresSector)) s.sectorBan = 1;
  if (c.named) {
    if (s.closedDoors) { s.closedDoors -= 1; if (!s.closedDoors) s.sectorBan = 1; } else if (s.sectorBan) s.sectorBan -= 1;
    s.awayBan = Math.max(0, s.awayBan - 1);
  }
  if (c.players) s.players = ruling(state, c, rng);
  c.sentence = s;
  c.stage = 'sentence';
  c.week = state.sim.week + 1;
  c.text = `${rule.label}: ${describe(s)}.`;
  const verdict = `O ${COURT} puniu o clube: ${describe(s)}. Motivo: ${rule.label.toLowerCase()}${c.derby ? ' no clássico' : ''}.`;
  tell(state, lines, 'club', verdict);
  if (hasSporting(s)) ask(state, 'torcida:julgamento', { caseId: c.id }, { weeks: 1, urgent: true });
  return fact(c, 'sentenced', verdict);
}

// Briga: quem começou pega mais, quem entrou no bolo quase sempre já cumpriu.
function ruling(state, c, rng) {
  let joined = 0;
  return c.players.flatMap(({ id, role }) => {
    const [odds, min, max] = VERDICT[role] ?? VERDICT.join;
    const games = roll(rng, [odds, min, max]);
    const p = findPlayer(state, id);
    if (!p || !games || (role !== 'start' && ++joined > VERDICT.joinMax)) return [];
    return [{ id, nick: p.nick, games }];
  });
}

const drop = (state, c) => { state.discipline.pending = state.discipline.pending.filter((x) => x !== c); };

function enforce(state, c, lines) {
  const { discipline } = state;
  const s = c.sentence;
  if (s.fine > 0) book(state, 'fines', -s.fine);
  state.supporters.record.fines += s.fine;
  for (const key of SPORTING) discipline[key] = Math.min(LIMIT[key], discipline[key] + s[key]);
  // O gancho a mais entra na fila de quem pode ficar fora sem desfalcar o time (bans.js).
  const waiting = [];
  for (const { id, games } of s.players ?? []) {
    const p = findPlayer(state, id);
    if (p && !suspend(state, p, games, `pena do tribunal por ${c.kind === 'fight:final' ? 'confusão' : 'briga'}`)) waiting.push(p.nick);
  }
  if (waiting.length) lines.push(`${listText(waiting)} ${waiting.length === 1 ? 'cumpre' : 'cumprem'} a pena quando o elenco tiver gente para repor.`);
  drop(state, c);
  const text = `Pena em vigor: ${describe(s)}.`;
  if (hasSporting(s) || s.fine) lines.push(text);
  return fact(c, 'enforced', text);
}

// Fechamento da semana, com a rodada já virada. Devolve os fatos do tribunal na semana.
export function courtWeek(state, lines) {
  const facts = [];
  for (const c of [...state.discipline.pending]) {
    if (state.sim.week < c.week) continue;
    facts.push(c.stage === 'trial' ? judge(state, c, lines) : enforce(state, c, lines));
  }
  return facts;
}

// Cumpre um jogo de cada pena que valia nesta partida.
export function serve(state, match) {
  const { discipline } = state;
  if (match.isHome) {
    if (discipline.closedDoors > 0) discipline.closedDoors -= 1;
    else if (discipline.sectorBan > 0) discipline.sectorBan -= 1;
  } else if (discipline.awayBan > 0) discipline.awayBan -= 1;
  if (discipline.touchlineBan > 0) discipline.touchlineBan -= 1;
}

// ---------- recurso e acordo ----------
export const appealCost = (state) => niceMoney(FINE[state.season.division] * 0.6);
const canAppeal = (c) => c.stage === 'sentence' && !c.appealed;

export function appealPunishment(state, id) {
  const c = findCase(state, String(id));
  if (!c) return fail('Este processo já saiu da pauta do tribunal.');
  if (state.match) return fail('O advogado só atende depois do apito final.');
  if (c.stage === 'trial') return fail('Ainda não houve julgamento. Recurso só depois da sentença.');
  if (c.appealed) return fail('O clube já recorreu neste caso. A decisão é final.');
  const cost = appealCost(state);
  if (cost > state.club.money) return fail(`Falta caixa: ${brl(cost - state.club.money)}.`);
  pay(state, cost);
  c.appealed = true;
  const rng = stream(state, `recurso:${c.id}`);
  const x = random(rng);
  const less = COURT_ODDS.appealLess + (c.named ? 0.12 : 0) + state.buildings.office.level * 0.03 - Math.min(0.15, 0.03 * state.supporters.record.incidents);
  const s = c.sentence;
  let text;
  if (x < less) {
    s.fine = s.fine ? niceMoney(s.fine * 0.55) : 0;
    if (s.closedDoors) { s.closedDoors -= 1; if (!s.closedDoors) s.sectorBan = Math.max(1, s.sectorBan); } else if (s.sectorBan) s.sectorBan -= 1;
    s.awayBan = Math.max(0, s.awayBan - 1);
    s.touchlineBan = Math.max(0, s.touchlineBan - 1);
    if (s.players) s.players = s.players.map((p) => ({ ...p, games: p.games - 1 })).filter((p) => p.games > 0);
    text = `O recurso colou. A pena caiu para ${describe(s)}.`;
  } else if (x < less + COURT_ODDS.appealSame) text = `Recurso negado: segue ${describe(s)}.`;
  else {
    s.fine = niceMoney(s.fine * 1.4);
    const key = SPORTING.find((k) => s[k] > 0);
    if (key && chance(rng, 0.4)) s[key] += 1;
    if (s.players?.length && chance(rng, 0.4)) s.players[0].games += 1;
    text = `O tribunal não gostou do recurso e aumentou a pena: ${describe(s)}.`;
  }
  c.text = `${COURT_RULES[c.kind].label}: ${describe(s)}. Recurso já julgado.`;
  const { queue } = memoOf(state);
  memoOf(state).queue = queue.filter((q) => q.data.caseId !== c.id || q.id !== 'torcida:julgamento');
  if (state.pendingEvent?.id === 'torcida:julgamento' && state.pendingEvent.data?.caseId === c.id) state.pendingEvent = null;
  tell(state, null, 'club', text);
  state.world.facts?.court.push(fact(c, 'appeal', text));
  return { ok: true, text };
}

// Acordo: o clube paga e o portão não fecha. Cerca de 60% da renda de cada jogo.
const settleCost = (state, c) => niceMoney(Math.max(FINE[state.season.division] * 4 * c.sentence.closedDoors, lastGate(state) * 0.6 * c.sentence.closedDoors));

// ---------- decisões ----------
export const COURT_DILEMMAS = {
  // Logo depois da confusão: entregar ou proteger.
  'torcida:responsaveis': {
    valid: (state, d) => findCase(state, d.caseId)?.stage === 'trial',
    build: (state, d) => {
      const c = findCase(state, d.caseId);
      if (!c || c.stage !== 'trial') return null;
      return {
        title: 'As imagens estão na sua mesa',
        body: `${COURT_RULES[c.kind].label}${c.derby ? ' no clássico' : ''}: a segurança identificou quem começou. O ${COURT} julga o clube nas próximas rodadas e quer saber de que lado você está.`,
        options: [
          ['Entregar os responsáveis', 'Pena menor e mais chance de absolvição; a organizada se sente traída'],
          ['Dizer que não deu para ver', 'Relação com a organizada sobe; o tribunal julga sem desconto'],
        ],
      };
    },
    apply: [
      (state, d) => {
        const c = findCase(state, d.caseId);
        if (c) c.named = true;
        moveSupporters(state, { relation: -12, heat: 7 });
        moveReputation(state, 1);
        return 'O clube entregou as imagens. O tribunal agradeceu, a organizada fechou a cara.';
      },
      (state) => {
        moveSupporters(state, { relation: 6, heat: -3 });
        return 'As câmeras "falharam" bem naquela hora. A organizada entendeu o recado e agradeceu.';
      },
    ],
  },
  'torcida:julgamento': {
    build: (state, d) => {
      const c = findCase(state, d.caseId);
      if (!c || !canAppeal(c)) return null;
      const cost = appealCost(state);
      // A segunda opção é sempre a que não custa nada (convenção dos dilemas).
      const options = [
        ['Recorrer', `Caixa -${brl(cost)}; a pena pode cair, ficar igual ou aumentar`],
        ['Cumprir a pena', `Fica como está: ${describe(c.sentence)}`],
      ];
      const data = { caseId: c.id, cost0: cost };
      if (c.sentence.closedDoors) {
        data.cost2 = settleCost(state, c);
        options.push(['Propor um acordo', `Caixa -${brl(data.cost2)}; o portão abre, só o setor da organizada fecha por um jogo`]);
      }
      return { title: 'Saiu a sentença', body: `${COURT_RULES[c.kind].label}. A pena: ${describe(c.sentence)}. Ela vale depois da próxima rodada.`, options, data };
    },
    selfPaid: true,                       // recurso e acordo já cobram
    valid: (state, d) => { const c = findCase(state, d.caseId); return !!c && canAppeal(c); },
    apply: [
      (state, d) => { const r = appealPunishment(state, d.caseId); return r.ok ? r.text : r.reason; },
      () => 'O clube aceitou a pena. Agora é cumprir e virar a página.',
      (state, d) => {
        const c = findCase(state, d.caseId);
        if (!c) return 'O caso já tinha saído da pauta.';
        pay(state, d.cost2);
        c.sentence.closedDoors = 0;
        c.sentence.sectorBan = Math.max(1, c.sentence.sectorBan);
        c.appealed = true;
        c.text = `${COURT_RULES[c.kind].label}: ${describe(c.sentence)}. Acordo fechado.`;
        return `Acordo no ${COURT}: ${brl(d.cost2)} e o portão continua aberto. O setor da organizada fica fechado por um jogo.`;
      },
    ],
  },
};

// ---------- consulta ----------
export function disciplineInfo(state) {
  const { closedDoors, sectorBan, awayBan, touchlineBan, pending } = state.discipline;
  const lines = [];
  if (closedDoors) lines.push(`Portões fechados: ${home(closedDoors)} sem público, sem renda e com menos vantagem de casa.`);
  if (sectorBan) lines.push(`Setor da organizada interditado: ${home(sectorBan)} sem bateria nem faixa.`);
  if (awayBan) lines.push(`Sua torcida não viaja: ${plural(awayBan, 'jogo', 'jogos')} fora de casa.`);
  if (touchlineBan) lines.push(`Treinador suspenso: ${plural(touchlineBan, 'jogo', 'jogos')} sem preleção e com 3 trocas no máximo.`);
  if (!lines.length) lines.push(pending.length ? 'Nenhuma pena em vigor. Tem processo na fila.' : 'Ficha limpa no tribunal.');
  const cost = appealCost(state);
  return {
    court: COURT, lines, closedDoors, sectorBan, awayBan, touchlineBan,
    pending: pending.map((c) => {
      const left = Math.max(1, c.week - state.sim.week);
      return {
        id: c.id,
        text: c.text,
        when: c.stage === 'trial' ? (left === 1 ? 'Julgamento depois da próxima rodada' : `Julgamento em ${left} rodadas`) : 'Pena começa depois da próxima rodada',
        canAppeal: canAppeal(c),
        appealCost: cost,
      };
    }),
  };
}
