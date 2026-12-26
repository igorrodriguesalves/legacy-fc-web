// Dilemas que nascem do vestiário, com nomes reais do elenco. Mesmo formato dos de events.js.
import { BALANCE } from './constants.js';
import { brl, clamp, niceMoney } from './util.js';
import { changeBond, relation, socialOf } from './bonds.js';
import { has, marketWage, roundWage } from './players.js';
import { addMemo, captaincy, clique, EXPECTED, worstRift } from './social.js';
import { findPlayer, isAvailable, realSquad } from './lineup.js';

const captain = (state) => findPlayer(state, state.lineup.captainId);
const starts = (state, p) => state.lineup.starters.includes(p.id);
const rest = (state, ...out) => realSquad(state).filter((p) => !out.includes(p));
const lowest = (list) => list.reduce((a, b) => (b.morale < a.morale ? b : a));
const wageJealous = (state) => {
  const squad = realSquad(state);
  for (const p of squad) {
    if (!has(p, 'vain') && !has(p, 'ambitious')) continue;
    const rich = squad.find((q) => q !== p && q.ovr <= p.ovr && q.wage > p.wage * 1.35);
    if (rich) return [p, rich];
  }
  return null;
};
const benched = (state) => realSquad(state).filter((p) => isAvailable(p) && !p.promise && p.share !== null && p.share < EXPECTED[p.role] - 0.2 && p.morale < 55);
const mentorPair = (state) => {
  const old = realSquad(state).filter((p) => p.age >= 30 && (has(p, 'leader') || has(p, 'professional'))).sort((a, b) => captaincy(b) - captaincy(a))[0];
  const kid = old && realSquad(state).filter((p) => p.age <= 21 && p.pot > p.ovr + 3).sort((a, b) => b.pot - a.pot)[0];
  return kid ? [old, kid] : null;
};
const partier = (state) => realSquad(state).filter((p) => has(p, 'party') && isAvailable(p)).sort((a, b) => b.ovr - a.ovr)[0];

export const DILEMMAS = {
  feud: {
    when: (state) => !!worstRift(state),
    build: (state) => {
      const { a, b } = worstRift(state);
      const [older, younger] = a.age >= b.age ? [a, b] : [b, a];
      return {
        title: 'Empurra-empurra no treino',
        body: `${older.nick} e ${younger.nick} se estranharam no coletivo e precisaram ser separados. O grupo espera a sua reação.`,
        options: [
          [`Dar razão a ${older.nick}`, `Moral de ${older.nick} sobe; ${younger.nick} e os amigos dele ficam contrariados`],
          ['Multar os dois e encerrar o assunto', 'Os dois perdem moral; a briga esfria'],
        ],
        data: { playerId: older.id, otherId: younger.id },
      };
    },
    apply: [
      (state, d, p, q) => {
        addMemo(p, 'Você ficou do lado dele na briga', 7, 5);
        addMemo(q, `Você deu razão a ${p.nick}`, -10, 7);
        for (const f of socialOf(state, q).friends) addMemo(findPlayer(state, f.id), `Achou injusto com ${q.nick}`, -3, 4);
        changeBond(state, p.id, q.id, -8);
        return `${p.nick} saiu de peito estufado. ${q.nick} não falou com ninguém no vestiário.`;
      },
      (state, d, p, q) => {
        for (const x of [p, q]) addMemo(x, 'Levou multa pela briga', has(x, 'hothead') ? -7 : -5, 4);
        changeBond(state, p.id, q.id, 16);
        return `Multa para os dois. ${p.nick} e ${q.nick} se cumprimentaram de má vontade, mas se cumprimentaram.`;
      },
    ],
  },
  captainBench: {
    when: (state) => { const c = captain(state); return !!c && isAvailable(c) && c.share !== null && (!starts(state, c) || c.share < 0.45); },
    build: (state) => {
      const c = captain(state);
      return {
        title: 'O capitão no banco',
        body: `${c.nick} usa a braçadeira, mas não tem jogado. Ele pede para saber onde pisa.`,
        options: [
          ['Garantir que ele volta logo', `Moral de ${c.nick} sobe; ele cobra minutos nas próximas 4 rodadas`],
          ['Dizer que joga quem está melhor', `Moral de ${c.nick} cai; o resto do elenco gosta da franqueza`],
        ],
        data: { playerId: c.id },
      };
    },
    apply: [
      (state, d, p) => { addMemo(p, 'Você prometeu que ele volta', 9, 4); p.promise = { week: state.sim.week + 4, from: p.minutes }; return `${p.nick} agradeceu e avisou ao grupo que volta. Agora é com você.`; },
      (state, d, p) => {
        addMemo(p, 'Capitão barrado', has(p, 'professional') ? -8 : -14, 7);
        for (const x of rest(state, p)) if (!starts(state, x)) addMemo(x, 'Sente que a vaga está aberta', 4, 4);
        return `${p.nick} engoliu seco. Os reservas treinaram como nunca.`;
      },
    ],
  },
  cliqueTalk: {
    when: (state) => !!clique(state),
    build: (state) => {
      const { head, members } = clique(state);
      const other = members.find((m) => m !== head);
      return {
        title: 'Panelinha no fundo do ônibus',
        body: `${head.nick} anda reclamando, e ${members.filter((m) => m !== head).map((m) => m.nick).join(' e ')} compraram a briga. O clima começa a rachar.`,
        options: [
          [`Chamar ${head.nick} para resolver`, `Moral de ${head.nick} e dos amigos sobe; parte do elenco acha privilégio`],
          ['Separar o grupo nos treinos', 'Os amigos se afastam um pouco; o resto do elenco apoia'],
        ],
        data: { playerId: head.id, otherId: other.id },
      };
    },
    apply: [
      (state, d, p, q) => {
        addMemo(p, 'Você ouviu a reclamação dele', 12, 6);
        addMemo(q, `Gostou de ver ${p.nick} ouvido`, 5, 4);
        for (const x of rest(state, p, q)) if (has(x, 'professional') || has(x, 'leader')) addMemo(x, `Achou privilégio para ${p.nick}`, -4, 4);
        return `${p.nick} desabafou e saiu mais leve. Teve veterano torcendo o nariz.`;
      },
      (state, d, p, q) => {
        for (const x of rest(state, p)) if (relation(state, p, x) >= 64) changeBond(state, p.id, x.id, -10);
        for (const x of [p, q]) addMemo(x, 'Separado dos amigos no treino', -6, 5);
        for (const x of rest(state, p, q)) addMemo(x, 'Aprovou o fim da panelinha', 3, 4);
        return `Times misturados no treino. ${p.nick} resmungou, o resto do grupo agradeceu.`;
      },
    ],
  },
  wageEnvy: {
    when: (state) => !!wageJealous(state),
    build: (state) => {
      const [p, rich] = wageJealous(state);
      const wage = Math.max(p.wage + 5, roundWage(Math.min(rich.wage, marketWage(state, p) * 1.2)));
      return {
        title: 'O salário vazou',
        body: `${p.nick} descobriu que ${rich.nick} ganha ${brl(rich.wage)} por semana e quer saber por que ganha menos.`,
        options: [
          ['Dar o reajuste', `Salário de ${p.nick} vai a ${brl(wage)} por semana; moral dele sobe`],
          ['Cada um com o seu contrato', `Moral de ${p.nick} cai; a relação com ${rich.nick} azeda`],
        ],
        data: { playerId: p.id, otherId: rich.id, wage },
      };
    },
    apply: [
      (state, d, p) => { p.wage = Math.max(p.wage, d.wage); addMemo(p, 'Ganhou reajuste', 10, 6); return `${p.nick} assinou o reajuste e prometeu gol. Ou desarme, conforme o dia.`; },
      (state, d, p, q) => { addMemo(p, `Quer ganhar como ${q.nick}`, -10, 7); changeBond(state, p.id, q.id, -10); return `${p.nick} saiu dizendo que ${q.nick} vai ter que correr por dois.`; },
    ],
  },
  wantsMinutes: {
    when: (state) => benched(state).length > 0,
    build: (state) => {
      const p = lowest(benched(state));
      return {
        title: `${p.nick} bate na sua porta`,
        body: `${p.nick} diz que não veio aqui para ver jogo do banco e pergunta quando vai ser a vez dele.`,
        options: [
          ['Prometer uma chance', `Moral de ${p.nick} sobe; ele precisa jogar nas próximas 4 rodadas`],
          ['Dizer que ele precisa treinar mais', has(p, 'professional') || has(p, 'loyal') ? `${p.nick} deve aceitar e melhorar o ritmo` : `Moral de ${p.nick} cai; ele treina com raiva`],
        ],
        data: { playerId: p.id },
      };
    },
    apply: [
      (state, d, p) => { addMemo(p, 'Você prometeu uma chance', 10, 4); p.promise = { week: state.sim.week + 4, from: p.minutes }; return `${p.nick} saiu contando os dias.`; },
      (state, d, p) => {
        const ok = has(p, 'professional') || has(p, 'loyal');
        addMemo(p, ok ? 'Aceitou esperar treinando' : 'Ouviu que precisa treinar mais', ok ? 3 : -8, 5);
        p.sharpness = clamp(p.sharpness + 10, 0, 100);
        return ok ? `${p.nick} foi o último a sair do treino.` : `${p.nick} treinou de cara fechada, mas treinou forte.`;
      },
    ],
  },
  partyNight: {
    when: (state) => !!partier(state),
    build: (state) => {
      const p = partier(state);
      return {
        title: 'Foto no pagode',
        body: `${p.nick} apareceu num pagode às três da manhã, e a foto rodou o bairro inteiro.`,
        options: [
          ['Multar e afastar do treino', `Moral de ${p.nick} cai; os profissionais do grupo aprovam`],
          ['Deixar passar', `Energia de ${p.nick} -15; os mais sérios do grupo reclamam`],
        ],
        data: { playerId: p.id },
      };
    },
    apply: [
      (state, d, p) => {
        addMemo(p, 'Multado por causa da noitada', -9, 5);
        for (const x of rest(state, p)) if (has(x, 'professional') || has(x, 'leader')) addMemo(x, 'Aprovou a multa pela noitada', 5, 5);
        return `${p.nick} pagou a multa e jurou que foi só o aniversário de um primo.`;
      },
      (state, d, p) => {
        p.energy = clamp(p.energy - 15, 0, 100);
        addMemo(p, 'Você aliviou a noitada', 5, 4);
        for (const x of rest(state, p)) if (has(x, 'professional') || has(x, 'leader')) addMemo(x, `Achou moleza com ${p.nick}`, -5, 5);
        return `${p.nick} chegou de óculos escuros. Os mais velhos não acharam graça.`;
      },
    ],
  },
  mentor: {
    when: (state) => !!mentorPair(state),
    build: (state) => {
      const [old, kid] = mentorPair(state);
      return {
        title: 'O velho e o garoto',
        body: `${old.nick} se ofereceu para ficar depois do treino ensinando ${kid.nick}. Vai custar um pouco das pernas dele.`,
        options: [
          ['Aceitar a ajuda', `${kid.nick} evolui e se aproxima de ${old.nick}; energia de ${old.nick} -12`],
          ['Poupar o veterano', `Energia de ${old.nick} +8; ${kid.nick} fica sem a aula`],
        ],
        data: { playerId: old.id, otherId: kid.id },
      };
    },
    apply: [
      (state, d, p, q) => {
        p.energy = clamp(p.energy - 12, 0, 100);
        q.dev += 0.5;
        changeBond(state, p.id, q.id, 18);
        addMemo(q, `Aprende com ${p.nick}`, 6, 6);
        addMemo(p, `Virou professor de ${q.nick}`, 4, 6);
        return `${p.nick} e ${q.nick} ficaram até apagarem a luz do campo.`;
      },
      (state, d, p) => { p.energy = clamp(p.energy + 8, 0, 100); return `${p.nick} foi para casa mais cedo, com gelo no joelho.`; },
    ],
  },
  bonusRace: {
    when: (state) => state.season.round >= state.season.totalRounds * 0.55 && state.club.money > BALANCE.eventMoney[state.season.division] * 6,
    build: (state) => {
      const money = niceMoney(BALANCE.eventMoney[state.season.division] * 4);
      const c = captain(state);
      return {
        title: 'O bicho da reta final',
        body: `${c ? `O capitão ${c.nick}` : 'O grupo'} pergunta se vai ter premiação pela reta final do campeonato.`,
        options: [
          ['Bancar a premiação', `Caixa -${brl(money)}; moral do elenco sobe`],
          ['Pedir empenho pelo clube', 'Moral de ambiciosos e vaidosos cai'],
        ],
        data: { cost0: money },
      };
    },
    apply: [
      (state) => { for (const x of realSquad(state)) addMemo(x, 'Tem bicho pela reta final', 5, 5); return 'O vestiário comemorou como se fosse gol.'; },
      (state) => { for (const x of realSquad(state)) if (has(x, 'ambitious') || has(x, 'vain')) addMemo(x, 'Ficou sem o bicho', -6, 5); return 'Uns entenderam, outros fizeram conta em voz alta.'; },
    ],
  },
};
