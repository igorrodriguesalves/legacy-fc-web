// Dilemas: no máximo um a cada 3 semanas. O estado guarda só textos e dados; os efeitos ficam aqui.
import { BALANCE, DIVISIONS, FORMATIONS, NETS, POSITIONS, SQUAD_MAX } from './constants.js';
import { chance, pick } from './rng.js';
import { addNews, book, brl, clamp, fail, niceMoney } from './util.js';
import { develop, freeAgent, roundWage } from './players.js';
import { findPlayer, isAvailable, realSquad, syncTeam } from './lineup.js';
import { CLUBS } from './names.js';
import { meetSquad } from './bonds.js';
import { refPrice } from './economy.js';
import { DILEMMAS } from './dilemmas.js';
import { addMemo, naturalRole } from './social.js';
import { isWorldEvent, resolveWorldEvent, worldDilemma } from './world-hooks.js';
import { pressBusy } from './press-hooks.js';
import { commercialEvent, isCommercialEvent, lawEvent, resolveCommercialEvent } from './commercial.js';

const unit = (state) => BALANCE.eventMoney[state.season.division];
const mood = (state, n) => { state.club.fansMood = clamp(state.club.fansMood + n, 0, 100); };
const reputation = (state, n) => { state.club.reputation = clamp(state.club.reputation + n, 0, 100); };
const squadStat = (state, key, n) => { for (const p of state.squad) p[key] = clamp(p[key] + n, 0, 100); };
const playerStat = (state, id, key, n) => {
  const p = findPlayer(state, id);
  if (p) p[key] = clamp(p[key] + n, 0, 100);
};
const gain = (state, amount) => book(state, 'gains', amount);
const pay = (state, amount) => book(state, 'losses', -amount);
const captain = (state) => findPlayer(state, state.lineup.captainId);
const best = (list) => list.reduce((a, b) => (b.ovr > a.ovr ? b : a));
const youngsters = (state) => realSquad(state).filter((p) => p.age <= 21 && p.pot > p.ovr);

const EVENTS = {
  party: {
    build: (state) => {
      const money = niceMoney(unit(state) * 2);
      return {
        title: 'Festa no gramado',
        body: 'A associação do bairro quer alugar o campo para uma festa no fim de semana.',
        options: [
          ['Alugar o campo', `Caixa +${brl(money)}; energia do elenco -6`],
          ['Preservar o gramado', 'Humor da torcida -3'],
        ],
        data: { money },
      };
    },
    apply: [
      (state, d) => { gain(state, d.money); squadStat(state, 'energy', -6); return `A festa rendeu ${brl(d.money)}, mas atrapalhou os treinos.`; },
      (state) => { mood(state, -3); return 'O gramado ficou inteiro. O bairro reclamou um pouco.'; },
    ],
  },
  neighbors: {
    build: (state) => {
      const money = niceMoney(unit(state));
      return {
        title: 'Barulho até tarde',
        body: 'Os vizinhos reclamam do barulho nos dias de jogo e pedem uma solução.',
        options: [
          ['Bancar um muro acústico', `Caixa -${brl(money)}; reputação +2`],
          ['Deixar como está', 'Reputação -1; humor da torcida +2'],
        ],
        data: { cost0: money },
      };
    },
    apply: [
      (state) => { reputation(state, 2); return 'Muro pronto. O clube ganhou respeito na vizinhança.'; },
      (state) => { reputation(state, -1); mood(state, 2); return 'A torcida segue cantando até tarde. Os vizinhos, nem tanto.'; },
    ],
  },
  raise: {
    build: (state) => {
      const star = best(realSquad(state));
      const wage = Math.max(5, Math.round((star.wage * 0.2) / 5) * 5);
      return {
        title: `${star.nick} quer aumento`,
        body: `O empresário de ${star.nick} diz que o melhor jogador do elenco merece ganhar mais.`,
        options: [
          ['Dar o aumento', `Salário +${brl(wage)} por semana; moral dele +15`],
          ['Negar', 'Moral dele -20'],
        ],
        data: { playerId: star.id, wage },
      };
    },
    apply: [
      (state, d, p) => { p.wage += d.wage; addMemo(p, 'Ganhou aumento', 10, 6); playerStat(state, p.id, 'morale', 9); return `${p.nick} assinou o novo acordo e saiu sorrindo.`; },
      (state, d, p) => { addMemo(p, 'Você negou o aumento', -10, 7); playerStat(state, p.id, 'morale', -14); return `${p.nick} ouviu o não e fechou a cara.`; },
    ],
  },
  ticketProtest: {
    when: (state) => state.club.ticketPrice > refPrice(state) * 1.15,
    build: (state) => {
      const price = refPrice(state);
      return {
        title: 'Protesto no portão',
        body: 'Uma faixa apareceu na entrada: "Ingresso caro, arquibancada vazia".',
        options: [
          ['Baixar o preço', `Ingresso passa a ${brl(price)}; humor da torcida +10`],
          ['Manter o preço', 'Humor da torcida -8'],
        ],
        data: { price },
      };
    },
    apply: [
      (state, d) => { state.club.ticketPrice = d.price; mood(state, 10); return `Ingresso a ${brl(d.price)}. A faixa virou festa.`; },
      (state) => { mood(state, -8); return 'O preço ficou. A faixa também.'; },
    ],
  },
  captain: {
    when: (state) => youngsters(state).some((p) => p !== captain(state)),
    build: (state) => {
      const kid = best(youngsters(state).filter((p) => p !== captain(state)));
      return {
        title: 'O recado do capitão',
        body: `${captain(state)?.nick ?? 'O capitão'} acha que ${kid.nick} anda brilhando demais e treinando de menos. Quer uma conversa dura.`,
        options: [
          ['Apoiar o capitão', `Moral do elenco +4; moral de ${kid.nick} -12`],
          ['Defender o garoto', `Moral de ${kid.nick} +15; moral do elenco -3`],
        ],
        data: { playerId: kid.id },
      };
    },
    apply: [
      (state, d, p) => { squadStat(state, 'morale', 4); playerStat(state, p.id, 'morale', -16); return `O grupo fechou com o capitão. ${p.nick} sentiu.`; },
      (state, d, p) => { squadStat(state, 'morale', -3); playerStat(state, p.id, 'morale', 18); return `${p.nick} ganhou confiança. O capitão engoliu seco.`; },
    ],
  },
  baby: {
    build: (state) => {
      const p = pick(state.rng, realSquad(state).filter((x) => isAvailable(x) && x.age >= 22));
      return {
        title: 'Vai nascer!',
        body: `O filho de ${p.nick} está para nascer e o jogador pede para passar a semana com a família.`,
        options: [
          ['Liberar na hora', `Moral de ${p.nick} +20; energia dele -25`],
          ['Pedir que fique', `Moral de ${p.nick} -18`],
        ],
        data: { playerId: p.id },
      };
    },
    when: (state) => realSquad(state).some((x) => isAvailable(x) && x.age >= 22),
    apply: [
      (state, d, p) => { playerStat(state, p.id, 'morale', 20); playerStat(state, p.id, 'energy', -25); return `${p.nick} voltou sem dormir e com o maior sorriso do elenco.`; },
      (state, d, p) => { playerStat(state, p.id, 'morale', -18); return `${p.nick} ficou, mas a cabeça estava longe.`; },
    ],
  },
  fatherBoots: {
    build: (state) => {
      const money = niceMoney(unit(state) * 6);
      return {
        title: 'A chuteira do seu pai',
        body: 'Um colecionador oferece um bom dinheiro pela chuteira que seu pai usou na final mais famosa dele.',
        options: [
          ['Vender a chuteira', `Caixa +${brl(money)}; humor da torcida -8`],
          ['Guardar no vestiário', 'Moral do elenco +6'],
        ],
        data: { money },
      };
    },
    once: true,
    apply: [
      (state, d) => { gain(state, d.money); mood(state, -8); return `A chuteira foi embora por ${brl(d.money)}. Teve torcedor chorando.`; },
      (state) => { squadStat(state, 'morale', 6); return 'A chuteira ganhou lugar de honra no vestiário.'; },
    ],
  },
  school: {
    when: (state) => youngsters(state).length > 0,
    build: (state) => {
      const kid = best(youngsters(state));
      return {
        title: 'Visita à escola',
        body: 'A escola do bairro convidou o time para uma tarde com os alunos, bem no dia do treino.',
        options: [
          ['Levar o elenco', 'Torcida +4%; energia do elenco -5'],
          ['Ficar treinando', `${kid.nick} evolui mais nesta semana`],
        ],
        data: { playerId: kid.id },
      };
    },
    apply: [
      (state) => { state.club.fans = Math.round(state.club.fans * 1.04) + 1; squadStat(state, 'energy', -5); return 'A criançada saiu de camisa nova e o clube ganhou torcedores.'; },
      (state, d, p) => {
        const up = develop(p, 0.6);
        return up ? `${p.nick} aproveitou o treino extra e evoluiu: força ${p.ovr}.` : `${p.nick} aproveitou o treino extra.`;
      },
    ],
  },
  suspicious: {
    when: (state) => state.club.money < unit(state) * 8,
    build: (state) => {
      const money = niceMoney(unit(state) * 7);
      return {
        title: 'Dinheiro fácil demais',
        body: 'Um empresário sem cartão de visita oferece ajuda ao caixa. Ele não explica de onde vem o dinheiro.',
        options: [
          ['Aceitar a ajuda', `Caixa +${brl(money)}; reputação -5; humor da torcida -10`],
          ['Mandar embora', 'Reputação +2'],
        ],
        data: { money },
      };
    },
    apply: [
      (state, d) => { gain(state, d.money); reputation(state, -5); mood(state, -10); return `O caixa recebeu ${brl(d.money)}. A história vazou no mesmo dia.`; },
      (state) => { reputation(state, 2); return 'Você recusou, e a cidade ficou sabendo.'; },
    ],
  },
};

Object.assign(EVENTS, DILEMMAS);

// ---------- rede de proteção: empréstimo de emergência ----------
const POSITION_NAME = { GK: 'goleiro', DEF: 'zagueiro', MID: 'meia', ATT: 'atacante' };
// Posição em que o elenco está curto hoje: setor sem gente apta para a formação ou, com pouca gente no total, o mais desfalcado.
function shortAt(state) {
  const need = { GK: 1, ...FORMATIONS[state.lineup.formation] };
  const fit = realSquad(state).filter(isAvailable);
  const count = (pos) => fit.filter((p) => p.pos === pos).length;
  const [pos, missing] = POSITIONS.map((x) => [x, need[x] - count(x)]).sort((a, b) => b[1] - a[1])[0];
  if (missing > 0) return pos;
  return fit.length < NETS.loanBelow ? POSITIONS.reduce((a, b) => (count(b) / need[b] < count(a) / need[a] ? b : a)) : null;
}

// Um clube da divisão de cima cede um reserva até o fim da temporada e ainda paga parte do salário.
function loanOffer(state) {
  const { sim, season } = state;
  if (season.totalRounds - season.round <= NETS.loanSeasonRounds || realSquad(state).length >= SQUAD_MAX) return null;
  if (sim.week - (sim.loanWeek ?? -99) < NETS.loanEvery) return null;
  const pos = shortAt(state);
  if (!pos) return null;
  const lenders = CLUBS[Math.min(DIVISIONS.length - 1, season.division + 1)].filter((c) => !state.teams.some((t) => t.name === c.name));
  if (!lenders.length) return null;
  const lender = pick(state.rng, lenders).name;
  const player = freeAgent(state, pos);
  player.wage = roundWage(player.wage * NETS.loanWageShare);
  player.loan = { from: lender };
  sim.loanWeek = sim.week;
  return {
    id: 'emergencyLoan',
    title: 'Empréstimo de emergência',
    body: `O elenco está curto, e o ${lender} oferece ${player.nick}, ${POSITION_NAME[pos]} de força ${player.ovr}, emprestado até o fim da temporada. O clube dele paga metade do salário.`,
    options: [
      { label: 'Aceitar o empréstimo', effectText: `Salário +${brl(player.wage)} por semana; ${player.nick} chega sem entrosamento` },
      { label: 'Recusar', effectText: 'O elenco segue como está' },
    ],
    data: { player },
  };
}

EVENTS.emergencyLoan = {
  when: () => false,      // nunca entra no sorteio comum: só loanOffer monta este dilema
  apply: [
    (state, d) => {
      const p = d.player;
      // Entre a oferta e a resposta o elenco pode ter enchido: aí não há vaga para registrar o emprestado.
      if (realSquad(state).length >= SQUAD_MAX) return `Elenco cheio: sem vaga para registrar ${p.nick}, o empréstimo não saiu.`;
      state.squad.push(p);
      meetSquad(state, p.id);
      p.role = naturalRole(state, p);
      return `${p.nick} chega emprestado pelo ${p.loan.from} e fica até o fim da temporada.`;
    },
    () => 'Você agradeceu e dispensou. O elenco segue como está.',
  ],
};

export function maybeEvent(state) {
  const { sim } = state;
  // O jogo que acabou, a arquibancada e o tribunal falam primeiro; worldDilemma já marca o calendário.
  state.pendingEvent ??= worldDilemma(state);
  if (state.pendingEvent || state.season.over || sim.week - sim.lastEventWeek < 3) return;
  // Elenco curto passa na frente dos outros assuntos (sem depender de sorteio), mas respeita o intervalo de três semanas entre dilemas.
  const loan = loanOffer(state);
  if (loan) {
    state.pendingEvent = loan;
    sim.lastEventWeek = sim.week;
    return;
  }
  // Contrato em setor que acabou de ser proibido não espera a sorte; o resto do comercial disputa a vez com os outros assuntos.
  const law = lawEvent(state);
  if (!law && (!chance(state.rng, 0.4) || pressBusy(state))) return;      // com a sala de imprensa cheia, o que pode esperar espera
  const deal = law ?? commercialEvent(state);
  if (deal) {
    state.pendingEvent = deal;
    sim.lastEventWeek = sim.week;
    return;
  }
  const options = Object.keys(EVENTS).filter((id) => {
    const e = EVENTS[id];
    return !sim.recentEvents.includes(id) && !(e.once && sim.doneEvents.includes(id)) && (!e.when || e.when(state));
  });
  if (!options.length) return;
  // O que está acontecendo no vestiário fala mais alto que o acaso.
  const social = options.filter((x) => Object.hasOwn(DILEMMAS, x));
  const id = pick(state.rng, social.length && chance(state.rng, 0.6) ? social : options);
  const { title, body, options: choices, data } = EVENTS[id].build(state);
  state.pendingEvent = { id, title, body, options: choices.map(([label, effectText]) => ({ label, effectText })), data };
  sim.lastEventWeek = sim.week;
  sim.recentEvents = [id, ...sim.recentEvents].slice(0, 6);
}

export function resolveEvent(state, optionIndex) {
  const pending = state.pendingEvent;
  if (!pending) return fail('Não há nenhuma decisão esperando resposta.');
  if (isWorldEvent(pending.id)) return resolveWorldEvent(state, optionIndex);
  if (isCommercialEvent(pending.id)) return resolveCommercialEvent(state, optionIndex);
  if (state.match) return fail('Resolva isso depois do apito final.');
  if (optionIndex !== 0 && optionIndex !== 1) return fail('Escolha uma das duas opções.');
  const def = EVENTS[pending.id];
  const data = pending.data ?? {};
  const cost = data[`cost${optionIndex}`] ?? 0;
  if (cost > 0 && cost > state.club.money) return fail(`Falta caixa: ${brl(cost - state.club.money)}.`);
  let line = 'O assunto se resolveu sozinho.';
  const player = data.playerId ? findPlayer(state, data.playerId) : null;
  const other = data.otherId ? findPlayer(state, data.otherId) : null;
  if (def && (!data.playerId || player) && (!data.otherId || other)) {
    if (cost) pay(state, cost);
    line = def.apply[optionIndex](state, data, player, other);
    if (def.once) state.sim.doneEvents.push(pending.id);
  }
  state.pendingEvent = null;
  syncTeam(state);
  addNews(state, 'story', line);
  return { ok: true, lines: [line] };
}
