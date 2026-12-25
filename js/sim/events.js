// Dilemas: no máximo um a cada 3 semanas. O estado guarda só textos e dados; os efeitos ficam aqui.
import { BALANCE } from './constants.js';
import { chance, pick } from './rng.js';
import { addNews, book, brl, clamp, fail, niceMoney } from './util.js';
import { develop } from './players.js';
import { findPlayer, isAvailable, realSquad, syncTeam } from './lineup.js';
import { refPrice } from './economy.js';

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
      (state, d, p) => { p.wage += d.wage; playerStat(state, p.id, 'morale', 15); return `${p.nick} assinou o novo acordo e saiu sorrindo.`; },
      (state, d, p) => { playerStat(state, p.id, 'morale', -20); return `${p.nick} ouviu o não e fechou a cara.`; },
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
    when: (state) => youngsters(state).length > 0,
    build: (state) => {
      const kid = best(youngsters(state));
      return {
        title: 'O recado do capitão',
        body: `O capitão acha que ${kid.nick} anda brilhando demais e treinando de menos. Quer uma conversa dura.`,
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
  sponsorLogo: {
    build: (state) => {
      const money = niceMoney(unit(state) * 4);
      return {
        title: 'Patrocínio de gosto duvidoso',
        body: 'Uma funerária quer estampar a camisa por um mês. O dinheiro é bom; a piada, inevitável.',
        options: [
          ['Aceitar o patrocínio', `Caixa +${brl(money)}; humor da torcida -7`],
          ['Recusar', 'Humor da torcida +3'],
        ],
        data: { money },
      };
    },
    apply: [
      (state, d) => { gain(state, d.money); mood(state, -7); return `Entraram ${brl(d.money)}. A rival já fez a musiquinha.`; },
      (state) => { mood(state, 3); return 'A camisa segue limpa e a torcida aprovou.'; },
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

export function maybeEvent(state) {
  const { sim } = state;
  if (state.pendingEvent || state.season.over || sim.week - sim.lastEventWeek < 3 || !chance(state.rng, 0.4)) return;
  const options = Object.keys(EVENTS).filter((id) => {
    const e = EVENTS[id];
    return !sim.recentEvents.includes(id) && !(e.once && sim.doneEvents.includes(id)) && (!e.when || e.when(state));
  });
  if (!options.length) return;
  const id = pick(state.rng, options);
  const { title, body, options: choices, data } = EVENTS[id].build(state);
  state.pendingEvent = { id, title, body, options: choices.map(([label, effectText]) => ({ label, effectText })), data };
  sim.lastEventWeek = sim.week;
  sim.recentEvents = [id, ...sim.recentEvents].slice(0, 4);
}

export function resolveEvent(state, optionIndex) {
  const pending = state.pendingEvent;
  if (!pending) return fail('Não há nenhuma decisão esperando resposta.');
  if (state.match) return fail('Resolva isso depois do apito final.');
  if (optionIndex !== 0 && optionIndex !== 1) return fail('Escolha uma das duas opções.');
  const def = EVENTS[pending.id];
  const data = pending.data ?? {};
  const cost = data[`cost${optionIndex}`] ?? 0;
  if (cost > 0 && cost > state.club.money) return fail(`Falta caixa: ${brl(cost - state.club.money)}.`);
  let line = 'O assunto se resolveu sozinho.';
  const player = data.playerId ? findPlayer(state, data.playerId) : null;
  if (def && (!data.playerId || player)) {
    if (cost) pay(state, cost);
    line = def.apply[optionIndex](state, data, player);
    if (def.once) state.sim.doneEvents.push(pending.id);
  }
  state.pendingEvent = null;
  syncTeam(state);
  addNews(state, 'story', line);
  return { ok: true, lines: [line] };
}
