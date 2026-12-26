// O que o clube combina com a imprensa: transmissão, exclusiva, lei do silêncio e treino aberto.
import { BALANCE } from './constants.js';
import { chance, range, weighted } from './rng.js';
import { book, brl, clamp, fail, niceMoney, thousands } from './util.js';
import { nextFixture } from './league.js';
import { capacityOf, ticketDemand } from './economy.js';
import { effectLog, inWords, is, memoOf, mine, now, outletById, publish, say, weekStream } from './press-core.js';
import { clubFacts } from './press-facts.js';
import { outletDef, PRESS, SLOTS, TV_GATE, TV_ODDS } from './press-data.js';
import { PIECES } from './press-week-text.js';

const slotOf = (kickoff) => SLOTS.find((s) => s.when === kickoff) ?? SLOTS[0];
const piece = (state, rng, key, outlet, vars, story = {}) => publish(state, {
  outletId: outlet.id, kind: 'bastidor', title: say(state, rng, key, PIECES[key].titles, vars), text: say(state, rng, `${key}:texto`, PIECES[key].texts, vars), mood: 0, about: { topic: key }, ...story,
});

// ---------- transmissão ----------
export function maybeTv(state, rng) {
  const { press, season } = state;
  if (press.tv && press.tv.round < season.round) press.tv = null;
  const next = nextFixture(state);
  if (press.tv || press.silence > 0 || !next?.isHome || state.discipline?.closedDoors > 0) return;
  const airs = press.outlets.filter((o) => outletDef(o.id)?.airs?.includes(season.division));
  if (!airs.length) return;
  const f = clubFacts(state);
  const big = f.nextDerby || f.nextDecisive;
  if (!chance(rng, TV_ODDS[season.division] * (0.7 + press.hype / 130) * (big ? 1.5 : 1))) return;
  const outlet = weighted(rng, airs, (o) => o.reach);
  const slot = weighted(rng, SLOTS, (s) => s.weight);
  // Horário ruim paga mais. A conta usa a renda de um clube comum da divisão: clube de casa cheia e ingresso caro perde mais do que recebe.
  const own = Math.min(capacityOf(state.buildings.stadium.level), ticketDemand(state, next)) * state.club.ticketPrice;
  const fee = niceMoney(Math.min(own * 0.4, TV_GATE[season.division] * (0.03 + (1 - slot.gate) * 0.95 * slot.pay) * range(rng, 0.85, 1.25) * (0.88 + press.hype / 330) * (big ? 1.2 : 1)));
  press.tv = { round: next.round, outletId: outlet.id, fee, kickoff: slot.when, accepted: null };
}

// Quanto a mudança de horário tira do portão, com o estádio e o preço de hoje.
function gateLoss(state, slot) {
  const cap = capacityOf(state.buildings.stadium.level);
  const demand = ticketDemand(state, nextFixture(state));
  const people = Math.round(Math.min(cap, demand) * (1 - slot.gate));
  return { people, money: people * state.club.ticketPrice };
}

export function tvOffer(state) {
  const tv = state.press?.tv;
  const next = nextFixture(state);
  if (!tv || tv.accepted !== null || !next || next.round !== tv.round || state.match) return null;
  const slot = slotOf(tv.kickoff);
  const loss = gateLoss(state, slot);
  return {
    round: tv.round, opponent: next.opponent.name, outletName: outletById(state, tv.outletId)?.name ?? '', fee: tv.fee, kickoff: tv.kickoff,
    effects: [
      `Caixa +${brl(tv.fee)}`,
      `Público: cerca de ${thousands(loss.people)} a menos (${brl(loss.money)} de bilheteria)`,
      `Vitrine: badalação +${PRESS.tvHype} depois do jogo, o que valoriza as propostas de patrocínio`,
      ...(slot.mood ? [`Humor da torcida ${slot.mood}: horário ruim`] : []),
    ],
  };
}

export function respondTv(state, accept) {
  const offer = tvOffer(state);
  if (!offer) return fail('Não há proposta de transmissão na mesa.');
  const { tv } = state.press;
  const log = effectLog(state);
  const rng = weekStream(state, 'tv');
  const outlet = outletById(state, tv.outletId) ?? state.press.outlets[0];
  const vars = { ...clubFacts(state), veiculo: outlet.name, patrocinador: mine(state).sponsor?.name ?? '', cota: brl(tv.fee), horario: tv.kickoff };
  tv.accepted = !!accept;
  if (accept) {
    book(state, 'tv', tv.fee);
    log.note(`Caixa +${brl(tv.fee)}`);
    log.fans(slotOf(tv.kickoff).mood);
    log.stance(outlet, 4);
    piece(state, rng, 'tv', outlet, vars, { mood: 1 });
    return { ok: true, text: `Contrato assinado: ${outlet.name} transmite o jogo, ${tv.kickoff}.`, effects: log.list };
  }
  log.stance(outlet, -5);
  log.fans(1);
  piece(state, rng, 'tvNao', outlet, vars);
  return { ok: true, text: 'Proposta recusada. O jogo fica no horário da torcida.', effects: log.list };
}

export const tvLive = (state, round = state.match?.round ?? state.season.round) => {
  const tv = state.press?.tv;
  return tv && tv.accepted === true && tv.round === round ? tv : null;
};
/** Público do jogo transmitido em relação ao horário comum. Multiplica o público já limitado pela lotação. */
export const pressTvGate = (state, round) => { const tv = tvLive(state, round); return tv ? slotOf(tv.kickoff).gate : 1; };

// Depois do jogo transmitido: vitrine para o clube e para quem paga a camisa.
export function settleTv(state, round, log) {
  const live = tvLive(state, round);
  if (live) {
    log.hype(PRESS.tvHype);
    log.note('Transmissão ao vivo: a marca do clube apareceu para mais gente');
  }
  if (state.press.tv && state.press.tv.round <= round) state.press.tv = null;
}

// ---------- exclusiva ----------
const EXCLUSIVES = 2;     // por mês de 4 semanas
const busy = (state) => (state.match ? 'Agora é hora de jogo. Fale com a imprensa depois do apito final.' : '');

export function giveExclusive(state, outletId) {
  const { exclusive } = pressActions(state);
  if (!exclusive.ok) return fail(exclusive.reason);
  const outlet = outletById(state, outletId);
  if (!outlet) return fail('Esse veículo não cobre o clube.');
  const memo = memoOf(state);
  if (memo.lastExclusive === outlet.id && now(state) - (memo.weeks.exclusive ?? -99) < 4) return fail(`${outlet.name} já teve a sua exclusiva neste mês.`);
  const log = effectLog(state);
  const rng = weekStream(state, `exclusiva:${outlet.id}`);
  log.stance(outlet, state.press.exclusives ? 10 : 15);
  log.stances(-4, { except: outlet.id, text: 'Boa vontade dos outros veículos' });
  log.pressure(-1);
  log.hype(1);
  state.press.exclusives += 1;
  memo.lastExclusive = outlet.id;
  memo.weeks.exclusive = now(state);
  const vars = { ...clubFacts(state), veiculo: outlet.name };
  vars.frase = say(state, rng, 'exclusiva:frase', PIECES.exclusivaFrases, vars);
  piece(state, rng, 'exclusiva', outlet, vars, { kind: 'entrevista', mood: 1 });
  return { ok: true, text: `${outlet.persona.name} saiu com a entrevista e um sorriso. "${vars.frase}", você disse.`, quote: vars.frase, effects: log.list };
}

// ---------- lei do silêncio ----------
const SILENCE = { max: 3, rest: 5 };
export function setSilence(state, weeks) {
  const { press } = state;
  const memo = memoOf(state);
  if (busy(state)) return fail(busy(state));
  const n = Number.isInteger(weeks) ? clamp(weeks, 0, SILENCE.max) : -1;
  if (n < 0) return fail('Escolha de 1 a 3 semanas.');
  const log = effectLog(state);
  const rng = weekStream(state, 'silencio');
  const outlet = press.outlets.find((o) => o.kind !== 'canal') ?? press.outlets[0];
  const f = clubFacts(state);
  if (n === 0) {
    if (!press.silence) return fail('O clube não está em silêncio.');
    press.silence = 0;
    memo.weeks.silence = now(state);
    piece(state, rng, 'silencioFim', outlet, f);
    return { ok: true, text: 'A sala de entrevistas reabriu. Tem gente na fila.', effects: ['Lei do silêncio encerrada'] };
  }
  const { silence } = pressActions(state);
  if (!silence.ok) return fail(silence.reason);
  press.silence = n;
  press.conference = null;
  log.stances(-5);
  log.hype(-2);
  log.squad((p) => (is(p, 'vain') ? -3 : is(p, 'quiet', 'homebody') ? 3 : 1));
  log.note('Sem coletiva, boato pesa menos e a pressão não chega ao vestiário');
  piece(state, rng, 'silencio', outlet, { ...f, semanas: n === 1 ? 'uma semana' : `${inWords(n, true)} semanas` }, { hot: true, mood: -1 });
  return { ok: true, text: `Porta fechada por ${n === 1 ? 'uma semana' : `${inWords(n, true)} semanas`}. Lá dentro, trabalho; lá fora, especulação.`, effects: log.list };
}

// ---------- treino aberto ----------
const OPEN_REST = 5;
export function openTraining(state) {
  const { openTraining: can } = pressActions(state);
  if (!can.ok) return fail(can.reason);
  const memo = memoOf(state);
  const log = effectLog(state);
  const rng = weekStream(state, 'aberto');
  const f = clubFacts(state);
  book(state, 'losses', -can.cost);
  log.note(`Caixa -${brl(can.cost)}`);
  log.hype(4);
  log.fans(1);
  log.stances(3);
  log.squad((p) => (is(p, 'vain') ? 3 : is(p, 'quiet') ? -3 : 0));
  memo.scouted = { season: state.season.number, round: f.nextRound };
  memo.weeks.open = now(state);
  log.note(`O ${f.x} viu o treino: joga mais ligado na próxima rodada`);
  const outlet = state.press.outlets.find((o) => o.kind === 'canal') ?? state.press.outlets[0];
  piece(state, rng, 'aberto', outlet, f, { mood: 1 });
  return { ok: true, text: `Portão aberto, criança no alambrado e o olheiro do ${f.x} anotando tudo.`, effects: log.list };
}

export function pressActions(state) {
  const { press, season } = state;
  const memo = memoOf(state);
  const wait = (key, rest) => Math.max(0, rest - (now(state) - (memo.weeks[key] ?? -99)));
  const weeks = (n) => (n === 1 ? 'uma semana' : `${n} semanas`);
  const quiet = press.silence > 0 ? 'A lei do silêncio está em vigor.' : '';
  const next = nextFixture(state);
  const cost = niceMoney(BALANCE.eventMoney[season.division] * 0.3);
  const why = {
    exclusive: busy(state) || quiet || (press.exclusives >= EXCLUSIVES ? 'Você já deu duas exclusivas neste mês.' : ''),
    silence: busy(state) || (press.silence > 0 ? `Silêncio em vigor por mais ${weeks(press.silence)}.` : '') || (wait('silence', SILENCE.rest) ? `A imprensa ainda lembra do último silêncio. Espere ${weeks(wait('silence', SILENCE.rest))}.` : ''),
    openTraining: busy(state) || quiet || (!next ? 'Não há jogo marcado.' : '') || (wait('open', OPEN_REST) ? `O último treino aberto foi há pouco. Espere ${weeks(wait('open', OPEN_REST))}.` : '')
      || (state.club.money < cost ? `Falta caixa: ${brl(cost - state.club.money)}.` : ''),
  };
  return {
    exclusive: {
      ok: !why.exclusive, reason: why.exclusive, left: Math.max(0, EXCLUSIVES - press.exclusives),
      outlets: press.outlets.map((o) => {
        // Mesma trava de giveExclusive: o veículo que levou a exclusiva há menos de quatro semanas já aparece travado, com o motivo.
        const again = memo.lastExclusive === o.id && now(state) - (memo.weeks.exclusive ?? -99) < 4;
        return { id: o.id, name: o.name, kind: o.kind, stance: o.stance, ok: !again, reason: again ? `${o.name} já teve a sua exclusiva neste mês.` : '', hint: 'Ganha a boa vontade deste veículo; os outros reclamam' };
      }),
    },
    silence: { ok: !why.silence, reason: why.silence, weeks: SILENCE.max, active: press.silence, hint: 'Blinda o vestiário; a imprensa azeda e a badalação cai' },
    openTraining: { ok: !why.openTraining, reason: why.openTraining, cost, hint: 'Badalação e boa vontade sobem; o próximo adversário vê o treino' },
  };
}
