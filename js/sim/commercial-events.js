// Dilemas comerciais: mesmo formato de pendingEvent do events.js, com ids começando em "com:".
import { BALANCE } from './constants.js';
import { chance, pick } from './rng.js';
import { addNews, book, brl, clamp, fail, niceMoney } from './util.js';
import { RULES, SECTORS, SLOTS, theBrand, TheBrand } from './commercial-data.js';
import { addOffer, allDeals, dropOffer, findDeal, joinText, moveCredit, moveMood, penaltyOf, pickBrand, sectorClash, removeDeal, roundPay, signDeal, syncOwnSponsor } from './commercial-sponsors.js';
import { lawWeeks } from './commercial-world.js';

const PREFIX = 'com:';
const unit = (state) => BALANCE.eventMoney[state.season.division];
const gain = (state, amount) => book(state, 'gains', amount);
const byFilter = (state, fn) => allDeals(state).filter((d) => !d.suspended && fn(d));
const paid = (d) => d.weekly > 0 && d.slot !== 'boards';
const bets = (state) => byFilter(state, (d) => d.brand.sector === 'apostas');
const proud = (state) => byFilter(state, (d) => paid(d) && d.slot !== 'kit');
const inSector = (state, sector) => allDeals(state).filter((d) => d.brand.sector === sector);
const GONE = 'O contrato já tinha acabado, e o assunto morreu ali.';
const locals = (state) => byFilter(state, (d) => d.brand.tier === 'local' && d.weekly > 0);

const EVENTS = {
  // Só entra marca inventada sem nenhuma parecida de verdade (ver o catálogo em commercial-data.js).
  betScandal: {
    when: (state) => bets(state).length > 0,
    build: (state) => {
      const deal = pick(state.rng, bets(state));
      return {
        title: 'Apostador na porta do clube',
        body: `Um grupo de clientes diz que ${theBrand(deal.brand)} não pagou o prêmio e veio cobrar aqui, com faixa e tudo. A imprensa pergunta se a marca continua no clube.`,
        options: [
          ['Manter o contrato', `Segue o pagamento de ${brl(deal.weekly)} por semana; humor da torcida -8; credibilidade -4`],
          ['Romper sem multa', 'O contrato acaba agora; humor da torcida +5; credibilidade +3'],
        ],
        data: { dealId: deal.id },
      };
    },
    apply: [
      (state, d, deal) => { moveMood(state, -8); moveCredit(state, -4); return `O clube segurou o contrato com ${theBrand(deal.brand)}. Teve vaia no aquecimento.`; },
      (state, d, deal) => { removeDeal(state, deal.id); moveMood(state, 5); moveCredit(state, 3); return `${TheBrand(deal.brand)} está fora do clube. A torcida aplaudiu; o tesoureiro, nem tanto.`; },
    ],
  },
  // Lei que proíbe o setor. Com o mundo vivo ligado, não nasce do acaso: vem de commercialOnRules, por lawEvent.
  betLaw: {
    once: true,
    when: (state) => !state.world && state.season.division >= 2 && bets(state).length > 0,
    build: (state, sector = 'apostas') => {
      const deals = inSector(state, sector);
      if (!deals.length) return null;
      const names = joinText(deals.map((d) => theBrand(d.brand)));
      const [one, label] = [deals.length === 1, SECTORS[sector].label.toLowerCase()];
      return {
        title: 'Lei nova na praça',
        body: state.world
          ? `A lei proibiu patrocínio de ${label} em clube de futebol. O contrato com ${names} segue assinado, mas a marca foi coberta e o pagamento parou.`
          : `Um decreto proibiu patrocínio de ${label} em clube de futebol. O contrato é com ${names}, que ${one ? 'jura' : 'juram'} que a lei cai em poucas semanas.`,
        options: [
          ['Cobrir a marca e esperar', state.world ? 'Sem pagamento enquanto a lei valer; depois o contrato volta ao normal' : `Sem pagamento por ${RULES.lawWeeks} semanas; depois o contrato volta ao normal`],
          ['Encerrar e buscar outra', 'O contrato acaba sem multa; pode chegar proposta nova; credibilidade +3'],
        ],
        data: { sector },
      };
    },
    apply: [
      (state, d) => {
        const deals = inSector(state, d.sector);
        if (!deals.length) return GONE;
        for (const deal of deals) {
          deal.covered = true;
          deal.suspended = lawWeeks(state, d.sector);
        }
        syncOwnSponsor(state);
        return `Fita preta em cima da marca: ${joinText(deals.map((x) => x.brand.name))}. O clube espera a lei cair.`;
      },
      (state, d) => {
        const deals = inSector(state, d.sector);
        if (!deals.length) return GONE;
        const main = deals.reduce((a, b) => (b.weekly > a.weekly ? b : a));
        for (const deal of deals) removeDeal(state, deal.id);
        moveCredit(state, 3);
        const offer = addOffer(state, main.slot, { filter: (b) => b.sector !== d.sector });
        return offer ? `Espaço livre, e já tem interessado: ${theBrand(offer.brand)} pôs proposta na mesa.` : 'Espaço livre. Agora é achar outra marca.';
      },
    ],
  },
  rivalBid: {
    when: (state) => proud(state).some((d) => penaltyOf(state, d) <= state.club.money),
    build: (state) => {
      const deal = pick(state.rng, proud(state).filter((d) => penaltyOf(state, d) <= state.club.money));
      // A proposta nasce pelo caminho normal e fica guardada no dilema, fora da mesa.
      const brand = pickBrand(state, deal.slot);
      if (!brand) return null;
      const offer = addOffer(state, deal.slot, { brand, shape: 'long', floor: deal.weekly * 1.7 });
      dropOffer(state, offer.id);
      if (sectorClash(state, offer, deal)) return null;
      const penalty = penaltyOf(state, deal);
      // O mesmo cálculo de apply: a torcida reage à marca nova, e o texto avisa.
      const mood = Math.round(offer.fanEffect * SLOTS[offer.slot].mood);
      const crowd = mood ? `; humor da torcida ${mood > 0 ? '+' : '-'}${Math.abs(mood)}` : '';
      return {
        title: 'Proposta no meio do contrato',
        body: `${TheBrand(offer.brand)} quer o espaço que hoje é ${theBrand(deal.brand, 'de')} e oferece ${brl(offer.weekly)} por semana. O contrato atual paga ${brl(deal.weekly)}.`,
        options: [
          ['Trocar de marca', `Multa de ${brl(penalty)}; ${offer.seasonsLeft} temporadas com a nova marca; credibilidade -8${crowd}`],
          ['Honrar o contrato', 'Credibilidade +6; o contrato atual passa a pagar 8% a mais'],
        ],
        data: { dealId: deal.id, cost0: penalty, offer },
      };
    },
    // O clube pode ter assinado outra coisa enquanto pensava.
    valid: (state, d, deal, option) => option === 1 || !sectorClash(state, d.offer, deal),
    apply: [
      (state, d, deal) => {
        removeDeal(state, deal.id);
        signDeal(state, d.offer);
        moveCredit(state, -8);
        moveMood(state, Math.round(d.offer.fanEffect * SLOTS[d.offer.slot].mood));
        return `Sai ${theBrand(deal.brand)}, entra ${theBrand(d.offer.brand)}. O mercado viu e anotou.`;
      },
      (state, d, deal) => { deal.weekly = roundPay(deal.weekly * 1.08); moveCredit(state, 6); return `Palavra é palavra. ${TheBrand(deal.brand)} soube e agradeceu com aumento.`; },
    ],
  },
  threat: {
    when: (state) => proud(state).length > 0 && (state.club.fansMood < 45 || (state.board?.confidence ?? 60) < 40),
    build: (state) => {
      const deal = pick(state.rng, proud(state));
      const cost = roundPay(deal.weekly * 2);
      return {
        title: 'Patrocinador na porta',
        body: `A fase ruim incomoda ${theBrand(deal.brand)}. A diretora de marketing pede um agrado, ou a marca vai embora.`,
        options: [
          ['Fazer uma ação com a torcida', `Caixa -${brl(cost)}; o contrato fica; humor da torcida +3`],
          ['Pagar para ver', 'Metade de chance de perder o contrato; se ficar, credibilidade +4'],
        ],
        data: { dealId: deal.id, cost0: cost },
      };
    },
    apply: [
      (state, d, deal) => { moveMood(state, 3); return `Tarde de autógrafos com ${theBrand(deal.brand)}. O contrato segue de pé.`; },
      (state, d, deal) => {
        if (chance(state.rng, 0.5)) { removeDeal(state, deal.id); return `${TheBrand(deal.brand)} foi embora sem olhar para trás.`; }
        moveCredit(state, 4);
        return `Era blefe: ${theBrand(deal.brand)} ficou.`;
      },
    ],
  },
  localCrisis: {
    when: (state) => locals(state).length > 0,
    build: (state) => {
      const deal = pick(state.rng, locals(state));
      return {
        title: 'O comércio apertou',
        body: `O dono ${theBrand(deal.brand, 'de')} veio de boné na mão: o movimento caiu, e ele não consegue pagar o patrocínio este mês.`,
        options: [
          ['Dar um mês de fôlego', 'Sem pagamento por 4 semanas; humor da torcida +6; credibilidade +2'],
          ['Cobrar o combinado', `Caixa +${brl(deal.weekly * 2)}; o contrato acaba; humor da torcida -5`],
        ],
        data: { dealId: deal.id },
      };
    },
    apply: [
      (state, d, deal) => { deal.suspended = 4; moveMood(state, 6); moveCredit(state, 2); return `O bairro não esquece: ${theBrand(deal.brand)} segue no clube.`; },
      (state, d, deal) => { gain(state, deal.weekly * 2); removeDeal(state, deal.id); moveMood(state, -5); return `${TheBrand(deal.brand)} pagou o que devia e saiu. O bairro comentou.`; },
    ],
  },
  rivalColor: {
    when: (state) => byFilter(state, (d) => paid(d) && ['master', 'back', 'sleeve'].includes(d.slot)).length > 0,
    build: (state) => {
      const deal = pick(state.rng, byFilter(state, (d) => paid(d) && ['master', 'back', 'sleeve'].includes(d.slot)));
      const extra = roundPay(deal.weekly * 0.12);
      return {
        title: 'A cor do rival',
        body: `${TheBrand(deal.brand)} quer a marca na cor original. É a cor do maior rival da cidade.`,
        options: [
          ['Aceitar a cor deles', `Mais ${brl(extra)} por semana; humor da torcida -7`],
          ['Exigir as cores do clube', 'Humor da torcida +4; credibilidade -2'],
        ],
        data: { dealId: deal.id, extra },
      };
    },
    apply: [
      (state, d, deal) => { deal.weekly += d.extra; moveMood(state, -7); return 'A camisa nova saiu. Teve torcedor cobrindo a marca com esparadrapo.'; },
      (state) => { moveMood(state, 4); moveCredit(state, -2); return 'Marca nas cores do clube ou nada. A torcida adorou.'; },
    ],
  },
  cryptoCrash: {
    when: (state) => byFilter(state, (d) => d.brand.sector === 'cripto').length > 0,
    build: (state) => {
      const deal = byFilter(state, (d) => d.brand.sector === 'cripto')[0];
      const cash = roundPay(deal.weekly * 4);
      return {
        title: 'A moeda derreteu',
        body: `A moeda ${theBrand(deal.brand, 'de')} despencou em uma noite. Sem dinheiro para o contrato inteiro, a empresa propõe um acordo.`,
        options: [
          ['Fechar o acordo', `Caixa +${brl(cash)}; o contrato acaba`],
          ['Apostar na recuperação', 'Sem pagamento por 8 semanas; depois o contrato volta ao normal'],
        ],
        data: { dealId: deal.id, cash },
      };
    },
    apply: [
      (state, d, deal) => { gain(state, d.cash); removeDeal(state, deal.id); return `Acordo fechado: ${brl(d.cash)} e cada um para o seu lado.`; },
      (state, d, deal) => { deal.suspended = 8; return `A marca segue exposta, sem pagar, até ${theBrand(deal.brand)} se levantar.`; },
    ],
  },
  memberVote: {
    when: (state) => state.members.count >= 30,
    build: () => ({
      title: 'Sócio quer voto',
      body: 'Os fã-clubes pedem que o sócio em dia vote para escolher a camisa e o preço do ingresso popular.',
      options: [
        ['Abrir a votação', 'Humor da torcida +5; sócios +6%; credibilidade -2'],
        ['Manter como está', 'Humor da torcida -3; credibilidade +2'],
      ],
      data: {},
    }),
    apply: [
      (state) => { moveMood(state, 5); moveCredit(state, -2); state.members.count = Math.round(state.members.count * 1.06) + 1; return 'Fila para votar na sede. A camisa ficou mais feia, mas é deles.'; },
      (state) => { moveMood(state, -3); moveCredit(state, 2); return 'A diretoria decide, o sócio reclama e o jogo segue.'; },
    ],
  },
  mallRival: {
    when: (state) => state.ventures.mall.level > 0,
    build: (state) => {
      const money = niceMoney(unit(state) * 5);
      return {
        title: 'Vitrine do inimigo',
        body: 'Uma rede de esportes quer abrir loja no shopping do clube e vender também a camisa do rival.',
        options: [
          ['Assinar o aluguel', `Caixa +${brl(money)}; humor da torcida -7`],
          ['Proibir a camisa do rival', 'Humor da torcida +4'],
        ],
        data: { money },
      };
    },
    apply: [
      (state, d) => { gain(state, d.money); moveMood(state, -7); return `Entraram ${brl(d.money)}. A vitrine amanheceu coberta de adesivo.`; },
      (state) => { moveMood(state, 4); return 'No shopping do clube, só entra um escudo.'; },
    ],
  },
};

export const isCommercialEvent = (id) => typeof id === 'string' && id.startsWith(PREFIX);

const present = (id, { title, body, options, data }) => ({ id: PREFIX + id, title, body, options: options.map(([label, effectText]) => ({ label, effectText })), data });

// Devolve um dilema quando é hora, ou null. Quem chama põe em state.pendingEvent.
export function commercialEvent(state) {
  const { sim, season, rng } = state;
  const memo = sim.commercial;
  if (state.pendingEvent || season.over || sim.week - memo.eventWeek < 5 || !chance(rng, 0.6)) return null;
  const ids = Object.keys(EVENTS).filter((id) => !memo.recent.includes(id) && !(EVENTS[id].once && memo.done.includes(id)) && EVENTS[id].when(state));
  if (!ids.length) return null;
  const id = pick(rng, ids);
  const built = EVENTS[id].build(state);
  if (!built) return null;
  memo.eventWeek = sim.week;
  memo.recent = [id, ...memo.recent].slice(0, 3);
  return present(id, built);
}

// Setor proibido pelo mundo vivo com contrato em vigor: a decisão entra assim que a fila de dilemas deixar.
export function lawEvent(state) {
  const memo = state.sim.commercial;
  if (!memo?.law || state.pendingEvent || state.season.over) return null;
  const built = EVENTS.betLaw.build(state, memo.law);
  memo.law = null;
  if (!built) return null;
  memo.eventWeek = state.sim.week;
  return present('betLaw', built);
}

export function resolveCommercialEvent(state, optionIndex) {
  const pending = state.pendingEvent;
  if (!pending || !isCommercialEvent(pending.id)) return fail('Não há nenhuma decisão comercial esperando resposta.');
  if (state.match) return fail('Resolva isso depois do apito final.');
  if (optionIndex !== 0 && optionIndex !== 1) return fail('Escolha uma das duas opções.');
  const id = pending.id.slice(PREFIX.length);
  const def = EVENTS[id];
  const data = pending.data ?? {};
  const deal = data.dealId ? findDeal(state, data.dealId) : null;
  if (deal && def?.valid && !def.valid(state, data, deal, optionIndex)) return fail('A nova marca bate com outro contrato do clube. Só dá para honrar o atual.');
  const cost = deal || !data.dealId ? data[`cost${optionIndex}`] ?? 0 : 0;
  if (cost > 0 && cost > state.club.money) return fail(`Falta caixa: ${brl(cost - state.club.money)}.`);
  let line = GONE;
  if (def && (!data.dealId || deal)) {
    if (cost) book(state, 'losses', -cost);
    line = def.apply[optionIndex](state, data, deal);
    if (def.once) state.sim.commercial.done.push(id);
  }
  state.pendingEvent = null;
  addNews(state, 'finance', line);
  return { ok: true, lines: [line] };
}
