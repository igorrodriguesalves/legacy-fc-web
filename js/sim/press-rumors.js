// Boatos: nascem do mercado e do momento do clube, mexem com quem é citado e esperam (ou não) a sua resposta.
import { BALANCE } from './constants.js';
import { chance, pick, weighted } from './rng.js';
import { brl, fail, niceMoney } from './util.js';
import { teamById } from './league.js';
import { findPlayer, realSquad } from './lineup.js';
import { teamNow } from './rivals.js';
import { effectLog, force, freshId, is, memoOf, now, outletById, pickOutlet, plain, publish, say, stream } from './press-core.js';
import { clubFacts } from './press-facts.js';
import { FLOW, PRESS } from './press-data.js';
import { RUMORS } from './press-week-text.js';
import { voice } from './press-match.js';

const POS = { GK: 'goleiro', DEF: 'defensor', MID: 'meia', ATT: 'atacante' };
export const posName = (pos) => POS[pos] ?? 'jogador';
const listingOf = (state, playerId) => state.market.listings.find((l) => l.player.id === playerId) ?? null;
const HEARD = 'Boato de saída na imprensa';

function writeStory(state, rng, rumor, theme, vars) {
  const block = RUMORS[theme];
  const outlet = outletById(state, rumor.outletId);
  const tone = voice(outlet.tone);
  const own = block.titles[tone] && chance(rng, 0.6);
  const title = say(state, rng, `boato:${theme}:${own ? tone : 'any'}`, own ? block.titles[tone] : block.titles.any, vars);
  const text = say(state, rng, `boato:${theme}:texto`, block.texts, vars);
  rumor.text = title;
  publish(state, { outletId: outlet.id, kind: 'boato', title, text, mood: theme === 'in' || theme === 'convite' ? 1 : -1, hot: theme === 'fritura', about: { playerId: rumor.playerId, teamId: rumor.teamId, topic: theme } });
}

// Quem é citado sente conforme a cabeça que tem.
function touch(state, rumor, log, scale = 1) {
  const p = findPlayer(state, rumor.playerId);
  if (!p) return;
  const n = is(p, 'vain') ? 3 : is(p, 'professional') ? -1 : is(p, 'ambitious') ? -5 : is(p, 'loyal', 'quiet') ? -4 : -3;
  log.memo(p, HEARD, n * scale, 2);
}

function maybeRumor(state, rng, log) {
  const { press, season } = state;
  const memo = memoOf(state);
  if (press.rumors.length >= 2 || season.over) return;
  const f = clubFacts(state);
  const outlet = () => pickOutlet(state, rng, 'boato') ?? press.outlets[0];
  const create = (kind, theme, extra, vars, truth) => {
    const rumor = { id: freshId(state, 'b'), kind, theme, outletId: outlet().id, text: '', expiresRound: season.round + 3, reply: null, ...extra };
    writeStory(state, rng, rumor, theme, { ...f, ...vars });
    press.rumors.push(rumor);
    memo.truth[rumor.id] = truth;
    memo.weeks.rumor = now(state);
    if (kind === 'out') touch(state, rumor, log);
  };
  // O cargo do treinador é assunto quando a pressão ou a fase pedem.
  const about = press.pressure >= 60 ? 'fritura' : press.hype >= 64 && press.pressure < 36 && f.unbeaten >= 3 ? 'convite' : null;
  if (about && now(state) - (memo.weeks.coach ?? -9) >= 8 && chance(rng, 0.3)) {
    memo.weeks.coach = now(state);
    create('coach', about, {}, {}, chance(rng, 0.5));
    return;
  }
  if (season.round < 2 || season.round > season.totalRounds - 2 || now(state) - (memo.weeks.rumor ?? -9) < 3) return;
  if (!chance(rng, FLOW.rumor[season.division] * (0.7 + press.hype / 130))) return;
  if (chance(rng, 0.6)) {
    // Saída: quem joga bem e se destaca no elenco. Quem já tem proposta na mesa não é boato, é notícia.
    const level = BALANCE.strength[season.division];
    const list = realSquad(state).filter((p) => p.ovr >= level - 4 && !state.offers.some((o) => o.playerId === p.id) && !memo.words.some((w) => w.playerId === p.id));
    const clubs = state.teams.filter((t) => !t.isPlayer).sort((a, b) => force(teamNow(b)) - force(teamNow(a))).slice(0, Math.ceil(state.teams.length / 2));
    if (!list.length || !clubs.length) return;
    const p = weighted(rng, list, (x) => Math.exp((x.ovr - level) / 5) * (is(x, 'ambitious') ? 1.6 : 1) * (0.5 + (memo.form[x.id]?.avg ?? 6) / 6));
    const club = pick(rng, clubs);
    create('out', 'out', { playerId: p.id, teamId: club.id }, { b: p.nick, alvo: plain(club.name) }, chance(rng, 0.5));
  } else {
    const list = state.market.listings.filter((l) => l.player.ovr >= BALANCE.strength[season.division] - 2);
    if (!list.length) return;
    const l = weighted(rng, list, (x) => Math.exp(x.player.ovr / 6));
    create('in', 'in', { playerId: l.player.id }, { b: l.player.nick, bPos: posName(l.player.pos), bIdade: l.player.age, bPreco: brl(l.price) }, chance(rng, 0.5));
  }
}

// Semana do boato: some quando vence, quando o assunto se resolve ou quando o jogador sai do alcance.
export function rumorsWeek(state, rng, log, fresh = true) {
  const { press, season } = state;
  const memo = memoOf(state);
  press.rumors = press.rumors.filter((r) => {
    const alive = r.expiresRound > season.round && !season.over
      && (r.kind === 'coach' || (r.kind === 'out' ? !!findPlayer(state, r.playerId) : !!listingOf(state, r.playerId)));
    if (!alive) return false;
    if (r.kind === 'out') touch(state, r, log, r.reply === 'silence' ? 0.35 : 0.6);
    if (r.theme === 'fritura') log.pressure(r.reply === 'silence' ? 1 : 2);
    return true;
  });
  const here = new Set(press.rumors.map((r) => r.id));
  for (const id of Object.keys(memo.truth)) if (!here.has(id)) delete memo.truth[id];
  for (const id of Object.keys(memo.showcase)) if (memo.showcase[id] <= now(state) || !findPlayer(state, id)) delete memo.showcase[id];
  memo.words = memo.words.filter((w) => w.until > now(state));
  if (memo.want && memo.want.until <= now(state)) {
    if (memo.want.said === 'confirm') { log.fans(-2); log.note(`A torcida esperava ${memo.want.nick}, e ninguém chegou`); }
    memo.want = null;
  }
  if (fresh) maybeRumor(state, rng, log);
}

const OPTIONS = {
  out: [
    ['deny', 'Garantir que ele fica', 'Acalma quem é fiel; se vender depois, a sua palavra perde valor'],
    ['confirm', 'Admitir que pode sair', 'Atrai proposta e melhora o preço; o jogador e a torcida sentem'],
    ['silence', 'Não comentar', 'O boato segue até esfriar, com menos força'],
  ],
  in: [
    ['deny', 'Negar o interesse', 'O preço pedido cai um pouco; a badalação esfria'],
    ['confirm', 'Confirmar o interesse', 'A torcida se anima; o preço sobe, e ela cobra se ele não vier'],
    ['silence', 'Não comentar', 'O empresário pode usar o silêncio para subir o preço'],
  ],
  fritura: [
    ['deny', 'Dizer que fica', 'Alivia a pressão agora; sem vitória na próxima, ela volta maior'],
    ['confirm', 'Mandar perguntar à diretoria', 'A torcida toma o seu lado; a diretoria não gosta'],
    ['silence', 'Não comentar', 'A pressão sobe um pouco a cada semana até o assunto morrer'],
  ],
  convite: [
    ['deny', 'Dizer que não sai', 'Torcida e elenco gostam; a diretoria relaxa com você'],
    ['confirm', 'Admitir a sondagem', 'A diretoria valoriza; a torcida desconfia'],
    ['silence', 'Não comentar', 'Badalação sobe; a torcida fica com a pulga atrás da orelha'],
  ],
};

export const rumorMill = (state) => (state.press?.rumors ?? []).map((r) => {
  const p = r.kind === 'out' ? findPlayer(state, r.playerId) : r.kind === 'in' ? listingOf(state, r.playerId)?.player : null;
  return {
    id: r.id, kind: r.kind, text: r.text, outletName: outletById(state, r.outletId)?.name ?? '', reply: r.reply, left: Math.max(0, r.expiresRound - state.season.round),
    about: { playerId: r.playerId ?? null, playerName: p?.nick ?? null, teamId: r.teamId ?? null, teamName: r.teamId ? teamById(state, r.teamId)?.name ?? null : null },
    options: r.reply ? [] : OPTIONS[r.theme].map(([id, label, hint]) => ({ id, label, hint })),
  };
});

export function answerRumor(state, rumorId, optionId) {
  const { press } = state;
  const memo = memoOf(state);
  const r = press.rumors.find((x) => x.id === rumorId);
  if (!r) return fail('Esse boato já esfriou.');
  if (state.match) return fail('Agora é hora de jogo. Fale com a imprensa depois do apito final.');
  if (press.silence > 0) return fail('A lei do silêncio vale para você também.');
  if (r.reply) return fail('Você já respondeu a esse boato.');
  if (!OPTIONS[r.theme].some(([id]) => id === optionId)) return fail('Essa resposta não cabe nesse boato.');
  const log = effectLog(state);
  const rng = stream(state, `resposta:${r.id}`);
  const out = (text) => {
    if (optionId === 'silence') r.reply = 'silence'; else press.rumors = press.rumors.filter((x) => x !== r);
    if (!log.list.length) log.note('Nada mudou por enquanto');
    return { ok: true, text, effects: log.list };
  };

  if (r.kind === 'out') {
    const p = findPlayer(state, r.playerId);
    if (!p) { press.rumors = press.rumors.filter((x) => x !== r); return fail('O jogador já não está no clube.'); }
    if (optionId === 'deny') {
      p.memos = p.memos.filter((m) => m.text !== HEARD);
      log.memo(p, 'Você garantiu que ele fica', is(p, 'loyal', 'homebody') ? 5 : is(p, 'ambitious') ? -5 : 3, 4);
      memo.words.push({ playerId: p.id, nick: p.nick, until: now(state) + 5 });
      log.note('Se ele sair nas próximas 5 semanas, a imprensa cobra');
      return out(`"${p.nick} fica", você disse, com todas as letras e o gravador ligado.`);
    }
    if (optionId === 'confirm') {
      p.memos = p.memos.filter((m) => m.text !== HEARD);
      log.memo(p, 'Você admitiu que ele pode sair', is(p, 'ambitious') ? 3 : is(p, 'loyal') ? -9 : -5, 5);
      const better = realSquad(state).filter((q) => q.ovr > p.ovr).length;
      log.fans(better < 3 ? -2 : -1);
      memo.showcase[p.id] = now(state) + 5;
      log.note('Mais chance de proposta, com preço 8% maior, por 5 semanas');
      return out(`Você não fechou a porta. O telefone do empresário de ${p.nick} não parou mais.`);
    }
    return out('Você mudou de assunto. O assunto não mudou de dono.');
  }

  if (r.kind === 'in') {
    const l = listingOf(state, r.playerId);
    if (!l) { press.rumors = press.rumors.filter((x) => x !== r); return fail('Esse jogador já saiu do mercado.'); }
    const price = (factor) => {
      const before = l.price;
      l.price = niceMoney(Math.max(l.player.value, l.price * factor));      // nunca abaixo do valor: comprar e revender não dá lucro
      if (l.price !== before) log.note(`Preço de ${l.player.nick}: ${brl(before)} para ${brl(l.price)}`);
    };
    if (optionId === 'deny') {
      price(0.96);
      log.hype(-2);
      memo.want = { playerId: l.player.id, nick: l.player.nick, until: now(state) + 3, said: 'deny' };
      return out(`"Não procuramos ${l.player.nick}." O empresário ouviu e baixou o tom.`);
    }
    if (optionId === 'confirm') {
      price(1.07);
      log.hype(3);
      log.fans(1);
      memo.want = { playerId: l.player.id, nick: l.player.nick, until: now(state) + 3, said: 'confirm' };
      log.note('A torcida espera a contratação em 3 semanas');
      return out(`Você confirmou o interesse em ${l.player.nick}. A torcida já imagina a camisa.`);
    }
    if (chance(rng, 0.5)) price(1.03);
    return out('Sem resposta, cada um entendeu como quis. O empresário também.');
  }

  if (r.theme === 'fritura') {
    if (optionId === 'deny') {
      log.pressure(-4);
      memo.vows = memo.vows.filter((v) => v.type !== 'win');
      memo.vows.push({ type: 'win', quote: 'Daqui eu só saio com o trabalho feito', season: state.season.number, week: now(state), round: state.season.round });
      log.note('Precisa vencer a próxima');
      return out('"Daqui eu só saio com o trabalho feito." A frase abriu todos os jornais.');
    }
    if (optionId === 'confirm') { log.fans(3); log.board(-3); return out('Você mandou perguntar à diretoria. A diretoria não gostou de ser perguntada.'); }
    return out('Você deu o treino como se nada fosse. A especulação continua.');
  }
  if (optionId === 'deny') { log.fans(2); log.squad(() => 1); log.board(-2); return out('"Meu lugar é aqui." A torcida aplaudiu, e a diretoria guardou o aumento na gaveta.'); }
  if (optionId === 'confirm') { log.board(3); log.hype(2); log.fans(-3); return out('Você disse que ouviu a sondagem. Na sede, serviram café fresco.'); }
  log.hype(2);
  log.fans(-1);
  return out('Você sorriu e não respondeu. Cada um leu o sorriso de um jeito.');
}

// ---------- para o mercado (fase B) ----------
// Quem a imprensa pôs na vitrine: boato verdadeiro em aberto ou saída admitida por você. Devolve { playerId, teamId } ou null.
export function pressTarget(state) {
  if (!state.press) return null;
  const memo = memoOf(state);
  const real = state.press.rumors.find((r) => r.kind === 'out' && memo.truth[r.id] && findPlayer(state, r.playerId));
  if (real) return { playerId: real.playerId, teamId: real.teamId };
  const shown = Object.keys(memo.showcase).find((id) => findPlayer(state, id));
  return shown ? { playerId: shown, teamId: null } : null;
}
export const pressOfferPrice = (state, playerId) => (state.press && memoOf(state).showcase[playerId] > now(state) ? 1.08 : 1);
export const pressOfferChance = (state) => (state.press ? Math.max(0.8, Math.min(1.35, 1 + (state.press.hype - 40) * PRESS.offers)) : 1);
