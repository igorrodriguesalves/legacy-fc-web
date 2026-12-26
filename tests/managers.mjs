// Gerentes automáticos do lote de balanceamento (contrato, seção 10.4). Usam só a API pública.
import * as sim from '../js/sim/index.js';
import { LIFE } from '../js/sim/constants.js';

const by = (f) => (a, b) => f(b) - f(a);
const starter = (s, p) => s.lineup.starters.includes(p.id);
const wages = (s) => s.squad.reduce((n, p) => n + p.wage, 0);
const has = (p, t) => p.traits.includes(t);

function build(s, ids, reserve) {
  for (const id of ids) {
    const info = sim.buildingInfo(s, id);
    if (info.canUpgrade.ok && s.club.money - info.next.cost >= reserve) sim.upgradeBuilding(s, id);
  }
}

// Receita média por semana da temporada (sem venda de jogador): a régua de quem cuida da folha.
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
function income(s) {
  const weeks = s.finance.history.slice(0, s.season.totalRounds);
  if (weeks.length < 6) return Infinity;
  return weeks.reduce((n, w) => n + total(w.income) - w.income.sales, 0) / weeks.length;
}

// Teto da folha de quem administra bem: uma fatia da receita, mais o caixa parado diluído em duas temporadas
// (dinheiro guardado também paga salário: sem isso o dedicado da Série A juntava mais de um bilhão sem gastar).
const wageCap = (s, spend) => income(s) * spend + Math.max(0, s.club.money) / (2 * s.season.totalRounds);

// Reforços: quem melhora o time titular, do maior ganho para o menor. cap = teto da folha (só o dedicado olha).
function shop(s, reserve, { minGain = 2, max = 22, maxAge = 40, perWeek = 9, cap = Infinity } = {}) {
  const need = { GK: 1, ...sim.FORMATIONS[s.lineup.formation] };
  const list = s.market.listings.map((l) => {
    const same = s.squad.filter((p) => p.pos === l.player.pos).sort(by((p) => p.ovr));
    return { l, gain: l.player.ovr - (same[need[l.player.pos] - 1]?.ovr ?? 0), worst: same.at(-1) };
  }).filter((c) => c.gain >= minGain && c.l.player.age <= maxAge).sort(by((c) => c.gain));
  let bought = 0;
  for (const { l, worst } of list) {
    if (bought >= perWeek || s.club.money - l.price < reserve || wages(s) + l.player.wage > cap) continue;
    if (s.squad.length >= max && worst) sim.sellPlayer(s, worst.id);
    if (sim.buyPlayer(s, l.id).ok) bought += 1;
  }
}

function payDebt(s) {
  if (s.club.money >= 0) return;
  // Só vende quem rende dinheiro: dispensar quem veio sem clube não paga dívida.
  for (const p of s.squad.filter((x) => !starter(s, x) && sim.sellPrice(s, x.id) > 0).sort(by((x) => x.wage))) if (s.club.money < 0) sim.sellPlayer(s, p.id);
}

const quick = (s) => sim.quickSim(s);

// ---------- comercial ----------
const worth = (o) => o.weekly + (o.bonus?.win ?? 0) * 0.45;
const SHADY = ['apostas', 'cripto', 'funeraria'];
const offerNow = (s, id) => sim.sponsorOffers(s).find((x) => x.id === id);

// Quem só toca no aviso: uma vez por temporada, a melhor proposta de cada vaga livre. Não troca nada.
function signOnce(s) {
  if (s.season.round !== 0) return;
  for (const { id } of sim.sponsorOffers(s).sort(by(worth))) {
    const o = offerNow(s, id);
    if (o && !o.blocked && !o.replaces) sim.acceptSponsor(s, id);
  }
}

// level: 1 = básico, 2 = dedicado, 3 = apelão (aceita tudo, troca sempre, não olha para credibilidade nem torcida).
function trade(s, level, reserve) {
  if (s.season.over || s.match) return;
  const list = sim.sponsorOffers(s).filter((o) => level !== 2 || !SHADY.includes(o.brand.sector)).sort(by(worth));
  for (const { id } of list) {
    let o = offerNow(s, id);                  // cada assinatura muda replaces e blocked
    if (!o || o.blocked) continue;
    if (o.replaces) {
      if (level < 2 || o.barter) continue;
      const { round, totalRounds } = s.season;
      const rounds = totalRounds - round + (Math.min(o.seasonsLeft, o.replaces.seasonsLeft) - 1) * totalRounds;
      if ((worth(o) - worth(o.replaces)) * rounds < o.penalty * (level > 2 ? 1 : 1.5)) continue;
    }
    if (level > 1 && !o.countered && !o.barter && (level > 2 || s.sponsors.credit >= 60)) {
      sim.counterSponsor(s, id, 'money');
      o = offerNow(s, id);                    // a marca pode ter ido embora
      if (!o) continue;
    }
    sim.acceptSponsor(s, id);
  }
  // Placa de bairro paga pouco: quando só sobra proposta fraca, libera a mesa para a próxima.
  if (level > 1) for (const o of sim.sponsorOffers(s)) if (o.blocked || (o.replaces && worth(o) < worth(o.replaces))) sim.declineSponsor(s, o.id);
  if (level === 2) {
    // Mensalidade um pouco abaixo da referência é onde a base cheia mais rende; sobe com a torcida feliz.
    const ref = sim.membersInfo(s).max / 3;
    sim.setMemberPrice(s, Math.round(ref * (s.club.fansMood > 62 ? 1 : 0.92)));
    if (s.season.round === 2) sim.runMemberCampaign(s);
  }
  if (level === 3) {
    // Sanfona: enche a base com preço de amigo e cobra o máximo quando ela está cheia.
    const m = sim.membersInfo(s);
    sim.setMemberPrice(s, s.season.round % 4 === 3 ? m.max : Math.round(m.max * 0.2));
    if (s.season.round % 3 === 1) sim.runMemberCampaign(s);
  }
  for (const v of sim.listVentures(s)) {
    if (!v.canBuild.ok || s.club.money - v.next.cost < reserve) continue;
    const gain = v.next.weekly - v.weekly - (v.next.upkeep - v.upkeep);
    if (gain > 0 && v.next.cost / gain < [0, 60, 80, 1e9][level]) sim.buildVenture(s, v.id);
  }
}

// ---------- imprensa ----------
// Dedicado: lê a dica, protege o grupo na crise, cobra quando sobra e não promete o que não controla.
function carePress(s) {
  for (const q of sim.conferenceInfo(s)?.questions ?? []) {
    if (q.answered) continue;
    const { pressure } = s.press;
    const order = pressure >= 50 ? ['franco', 'humilde', 'blindar'] : ['blindar', 'bancar', 'elogiar', 'humilde', 'cobrar', 'franco'];
    const used = s.sim.press.tones.slice(0, 2);
    const pickTone = order.filter((t) => !used.includes(t)).concat(order).find((t) => q.answers.some((a) => a.tone === t));
    sim.answerPress(s, q.id, pickTone ?? q.answers[0].id);
  }
  for (const r of sim.rumorMill(s)) if (r.options.length) sim.answerRumor(s, r.id, r.kind === 'in' ? 'silence' : 'deny');
  const tv = sim.tvOffer(s);
  if (tv) sim.respondTv(s, tv.fee > sim.weeklyForecast(s).income.tickets * 0.16);
  const wary = s.press.outlets.reduce((a, b) => (b.stance < a.stance ? b : a));
  if (sim.pressActions(s).exclusive.ok && wary.stance < -20) sim.giveExclusive(s, wary.id);
}
// Apelão: provoca sempre, confirma tudo, aceita toda transmissão e abre treino quando deixam.
function abusePress(s) {
  for (const q of sim.conferenceInfo(s)?.questions ?? []) if (!q.answered) sim.answerPress(s, q.id, (['provocar', 'juiz', 'reforco'].find((t) => q.answers.some((a) => a.tone === t))) ?? q.answers[0].id);
  for (const r of sim.rumorMill(s)) if (r.options.length) sim.answerRumor(s, r.id, 'confirm');
  if (sim.tvOffer(s)) sim.respondTv(s, true);
  if (sim.pressActions(s).openTraining.ok) sim.openTraining(s);
  for (const o of s.press.outlets) sim.giveExclusive(s, o.id);
}

// ---------- parado: só escala, e uma vez por temporada toca no aviso de patrocínio ----------
const idle = {
  week(s) {
    signOnce(s);
    if (s.pendingEvent && !sim.resolveEvent(s, 1).ok) sim.resolveEvent(s, 0);
    sim.autoLineup(s);
    return quick(s);
  },
};

// ---------- básico: melhor time, obras, compras; renova titular na última hora ----------
// Empréstimo de emergência: quem cuida do elenco aceita; o parado recusa, como tudo.
const wantsFirst = (s, ids) => ids.includes(s.pendingEvent.id);
function basicWeek(s) {
  if (s.pendingEvent && !sim.resolveEvent(s, s.club.money < 0 || wantsFirst(s, ['emergencyLoan']) ? 0 : 1).ok) sim.resolveEvent(s, 0);
  payDebt(s);
  const reserve = wages(s) * 2;
  trade(s, 1, reserve);
  build(s, ['stadium', 'office', 'store'], reserve);
  shop(s, reserve);
  build(s, ['pitch', 'academy', 'gym', 'medical'], reserve);
  sim.setTicketPrice(s, sim.refPrice(s));
  sim.autoLineup(s);
}
const basic = {
  week(s) { basicWeek(s); return quick(s); },
  turn(s) { for (const p of s.squad.slice()) if (starter(s, p) && p.contract.seasons <= 1) sim.renewContract(s, p.id); },
};

// ---------- dedicado: usa tudo ----------
// Fatia da receita que o dedicado aceita gastar com folha. Acima disso não renova com aumento nem contrata:
// é o "clube bem administrado" da economia de longo prazo. O gastador (spend = Infinity) renova tudo, como antes.
const SPEND = 0.85;
function careContracts(s, spend = SPEND, selling = false) {
  const level = sim.teamStrength(s, 'club').ovr;
  const cap = wageCap(s, spend);
  for (const p of s.squad.slice().sort(by((x) => x.ovr))) {
    if (p.contract.seasons > 1) continue;
    const useful = p.ovr >= level - 5 || (p.age <= 23 && p.pot >= level);
    if (!useful || p.age >= 35) continue;
    const ask = sim.contractInfo(s, p.id)?.demand.wage ?? p.wage;
    if (ask > p.wage && wages(s) - p.wage + ask > cap) {
      // Não cabe na folha: na virada, vende em vez de perder de graça.
      if (selling && s.squad.length > 16 && sim.sellPrice(s, p.id) > 0) sim.sellPlayer(s, p.id);
      continue;
    }
    sim.renewContract(s, p.id);
  }
}

// A tecla de cada um, como as dicas da tela ensinam: cobrança para profissional, ambicioso e líder; paciência para fiel,
// profissional, caseiro e garoto no banco; elogio para vaidoso, calado e para quem está por baixo. null = hoje não há tecla.
const any = (p, ...traits) => traits.some((t) => has(p, t));
function rightKey(s, p, ids) {
  const fresh = (id) => ids.includes(id) && !(p.lastTalk === id && s.sim.week - (p.talkWeek ?? -99) <= 4);
  if (fresh('demand') && any(p, 'professional', 'ambitious', 'leader') && !any(p, 'hothead', 'quiet', 'vain') && p.morale >= 35) return 'demand';
  if (fresh('patience') && (any(p, 'loyal', 'professional', 'homebody') || p.age <= 20) && !any(p, 'ambitious', 'vain')) return 'patience';
  if (fresh('praise') && (any(p, 'vain', 'quiet') || p.morale < 45)) return 'praise';
  return null;
}

// how.talk: mania de dizer sempre a mesma coisa (mede o valor da escolha). how.keys === false: o jeito antigo, quase só elogio.
function careTalks(s, off = {}, how = {}) {
  const list = s.squad.filter((p) => !p.temp).sort((a, b) => a.morale - (starter(s, a) ? 12 : 0) - b.morale + (starter(s, b) ? 12 : 0));
  if (how.talk || how.keys === false) {
    for (const p of list) {
      const ids = sim.talkOptions(s, p.id).map((o) => o.id);
      if (!ids.length) { if (s.talks.used >= s.talks.max) return; continue; }
      if (how.talk) { if (ids.includes(how.talk)) sim.talkToPlayer(s, p.id, how.talk); continue; }
      if (ids.includes('peace') && !off.bonds) { sim.talkToPlayer(s, p.id, 'peace'); continue; }
      if (p.morale > 74) continue;
      if (ids.includes('patience') && !has(p, 'ambitious') && !has(p, 'vain')) sim.talkToPlayer(s, p.id, 'patience');
      else if (p.lastTalk === 'praise' && has(p, 'professional')) sim.talkToPlayer(s, p.id, 'demand');
      else sim.talkToPlayer(s, p.id, 'praise');
    }
    return;
  }
  // Primeiro apaga briga; depois, a tecla certa de quem vai jogar; por fim, a de quem está por baixo no banco.
  const talk = (p, id) => { if (s.talks.used < s.talks.max) sim.talkToPlayer(s, p.id, id); };
  const options = (p) => sim.talkOptions(s, p.id).map((o) => o.id);
  if (!off.bonds) for (const p of list) if (options(p).includes('peace')) talk(p, 'peace');
  for (const wanted of [true, false]) {
    for (const p of list) {
      if (s.talks.used >= s.talks.max) return;
      if (starter(s, p) !== wanted) continue;
      const ids = options(p);
      const key = ids.length ? rightKey(s, p, ids) : null;
      if (key) talk(p, key);
    }
  }
  // Sobrou conversa: elogio para quem não ouviu um há pouco tempo (não rende em campo, mas segura a moral).
  for (const p of list) {
    if (s.talks.used >= s.talks.max) return;
    if (p.morale <= 74 && options(p).includes('praise') && !(p.lastTalk === 'praise' && s.sim.week - (p.talkWeek ?? -99) <= 4)) talk(p, 'praise');
  }
}

// Papel de acordo com o que ele joga: quem é titular de fato ganha o nome de titular.
function careRoles(s) {
  if (s.season.round % 4 !== 1) return;
  for (const p of s.squad) {
    if (p.temp || sim.playerMood(s, p.id).wants !== 'Quer um papel maior no elenco' || !(p.share >= 0.6)) continue;
    sim.setPlayerRole(s, p.id, p.role === 'starter' ? 'key' : 'starter');
  }
}

function careTeamTalk(s, moment, how = {}) {
  if (how.speech) return sim.teamTalk(s, how.speech[moment]);
  const f = sim.nextFixture(s);
  const my = sim.teamStrength(s, 'club').ovr;
  const gap = my - sim.teamStrength(s, f.opponent.id).ovr + (f.isHome ? 1 : -1);
  if (moment === 'pre') {
    const form = sim.recentForm(s, 'club', 3);
    const down = form.filter((r) => r === 'L').length >= 2;
    return sim.teamTalk(s, down ? 'calm' : gap < -2 ? 'believe' : gap > 2 ? 'respect' : 'fire');
  }
  const { score, isHome } = s.match;
  const lead = isHome ? score[0] - score[1] : score[1] - score[0];
  return sim.teamTalk(s, lead > 1 ? 'praise' : lead === 1 ? 'focus' : lead === 0 ? (gap < -2 ? 'praise' : 'focus') : gap > 0 && lead === -1 ? 'scold' : 'encourage');
}

// O que o cansaço tira hoje; com ahead, a média do jogo que vem.
const heavy = (e) => (100 - e) * LIFE.tired + Math.max(0, 70 - e) * LIFE.worn;
const value = (p, ahead = 0) => p.ovr - heavy(p.energy - ahead);

// ---------- escalação do dedicado ----------
// Um bom treinador olha quatro coisas: quem é melhor, quem está inteiro para os 90 minutos, o que sobra para a
// rodada seguinte e quem já se entende com quem está do lado. Parte do time da semana passada e só mexe quando compensa.
const HALF = 16;                    // energia que se perde até a metade do jogo
const LINKS = {};
function neighbours(s) {
  const { formation, starters } = s.lineup;
  return LINKS[formation] ??= sim.chemistry(s).links.map((l) => [starters.indexOf(l.a), starters.indexOf(l.b)]);
}

// legs: 'ahead' pensa nos 90 minutos e na rodada seguinte; 'blind' não olha energia; 'total' põe sempre o mais descansado;
// 'helper' entrega a escolha ao auxiliar. ties: 0 não olha quem se entende com quem. care: quanto pesa a rodada seguinte.
function pickEleven(s, { ties = 1, legs = 'ahead', care = 1, invest = 0.35 } = {}, off = {}) {
  if (s.lineup.starters.some((id) => { const p = sim.playerById(s, id); return !p || p.temp || !ready(p); })) patch(s);
  if (legs === 'helper' || sim.lineupIssues(s).some((x) => !/exausto/.test(x))) sim.autoLineup(s);
  const slots = sim.slotPositions(s.lineup.formation);
  const f = sim.FORMATIONS[s.lineup.formation];
  const share = { GK: 0.3, DEF: 0.7 / f.DEF, MID: 0.93 / f.MID, ATT: 0.7 / f.ATT };
  const links = neighbours(s);
  const gym = s.buildings.gym.level;
  const back = (e) => Math.min(100, e + LIFE.recovery + gym * LIFE.gymRecovery + (100 - e) * LIFE.recoveryShare);
  const pool = sim.availablePlayers(s).filter((p) => !p.temp);
  const worth = {};
  for (const p of pool) {
    const base = p.ovr + (p.morale - 60) * LIFE.morale + (p.sharpness - 70) * LIFE.sharp;
    const e = p.energy;
    worth[p.id] = legs === 'ahead' ? base - heavy(e - HALF) - care * (heavy(back(e - LIFE.drain) - HALF) - heavy(back(e) - HALF))
      : legs === 'total' ? e * 3 : base;
    if (e < LIFE.exhausted) worth[p.id] -= 50;
  }
  const eleven = s.lineup.starters.slice();
  const memo = {};
  const near = {};
  const tie = (a, b) => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (memo[k] !== undefined) return memo[k];
    near[a] ??= sim.playerSocial(s, a);
    // Dupla é investimento: o laço de hoje e até onde ele pode chegar (amigo vai longe, quem não se bica empaca).
    const goal = near[a].friends.some((x) => x.id === b) ? 98 : near[a].rifts.some((x) => x.id === b) ? 48 : LIFE.bondTop;
    return memo[k] = sim.bond(s, a, b) * (1 - invest) + goal * invest;
  };
  // Braçadeira em campo: o time sente quando o capitão senta.
  const cap = off.captain ? null : s.lineup.captainId;
  const K = (ties * LIFE.chem * 2.63) / links.length;
  const score = () => (cap && eleven.includes(cap) ? 1.4 : 0) + eleven.reduce((n, id, i) => n + share[slots[i]] * worth[id], 0) + (K ? K * links.reduce((n, [a, b]) => n + tie(eleven[a], eleven[b]), 0) : 0);
  let now = score();
  for (let turn = 0; turn < 40; turn++) {
    let best = null;
    for (let i = 0; i < 11; i++) {
      const old = eleven[i];
      for (const p of pool) {
        if (p.pos !== slots[i] || p.id === old) continue;
        const j = eleven.indexOf(p.id);
        if (j >= 0 ? j < i || !K : legs === 'helper') continue;
        eleven[i] = p.id;
        if (j >= 0) eleven[j] = old;
        const gain = score() - now;
        if (gain > (j >= 0 ? 0.02 : 0.05) && (!best || gain > best.gain)) best = { gain, i, j, id: p.id };
        eleven[i] = old;
        if (j >= 0) eleven[j] = p.id;
      }
    }
    if (!best) break;
    if (best.j >= 0) eleven[best.j] = eleven[best.i];
    eleven[best.i] = best.id;
    now += best.gain;
  }
  eleven.forEach((id, i) => { if (s.lineup.starters[i] !== id) sim.setStarter(s, i, id); });
  if (sim.lineupIssues(s).length) sim.autoLineup(s);
}

const ready = (p) => p.injuredWeeks <= 0 && !p.suspended;
// Desfalque: entra o melhor da posição na vaga de quem saiu; o resto fica onde está.
function patch(s) {
  sim.slotPositions(s.lineup.formation).forEach((pos, i) => {
    const p = sim.playerById(s, s.lineup.starters[i]);
    if (p && !p.temp && ready(p)) return;
    const sub = sim.availablePlayers(s).filter((q) => q.pos === pos && !q.temp && !starter(s, q)).sort(by((q) => value(q)))[0];
    if (sub) sim.setStarter(s, i, sub.id);
  });
}

function setLoad(s) {
  const legs = s.squad.reduce((n, p) => n + p.energy, 0) / s.squad.length;
  sim.setTrainingIntensity(s, legs > 90 ? 'hard' : legs < 78 ? 'light' : 'normal');
}

function liveSubs(s, limit, how = {}) {
  if (how.subs === false) return;
  const m = s.match;
  const field = m.onPitch.map((id) => sim.playerById(s, id)).filter((p) => p.pos !== 'GK').sort((a, b) => a.energy - b.energy);
  let n = 0;
  for (const p of field) {
    if (n >= limit || m.subsLeft < 1) return;
    const sub = m.bench.map((id) => sim.playerById(s, id)).filter((q) => q.pos === p.pos ).sort(by((q) => value(q)))[0];
    if (sub && value(sub) > value(p) + 0.8 && sim.substitute(s, p.id, sub.id).ok) n += 1;
  }
}

// Arquibancada bem cuidada: banca o que cabe no orçamento, conversa quando esquenta e recorre de pena pesada.
function careStands(s) {
  const { costs, asks, heat } = sim.supportersInfo(s);
  const income = Object.values(s.finance.history[0]?.income ?? {}).reduce((a, b) => a + b, 0);
  for (const k of ['instruments', 'tickets', 'travel']) if (!s.supporters.support[k] && s.club.money > wages(s) * 3 && costs[k] < income * 0.02) sim.setSupport(s, k, true);
  if (s.club.money < 0) for (const k of Object.keys(costs)) sim.setSupport(s, k, false);
  if (heat > 35 && asks.some((a) => a.id === 'listen')) sim.talkToSupporters(s, 'listen');
  for (const c of sim.disciplineInfo(s).pending) if (c.canAppeal && s.club.money > c.appealCost * 6) sim.appealPunishment(s, c.id);
}
// Quem procura brecha: festa em todo jogo grande, apoio ligado sempre e reunião toda vez que dá.
function milkStands(s) {
  for (const k of ['instruments', 'tickets', 'travel']) sim.setSupport(s, k, true);
  for (const id of ['party', 'drums', 'smoke']) if (sim.supportersInfo(s).asks.some((a) => a.id === id)) sim.talkToSupporters(s, id);
}

// off: o que ele deixa de fazer (mede a fonte). how: manias, para medir extremos e brechas.
export const makeDedicated = (off = {}, how = {}) => ({
  week(s) {
    if (s.pendingEvent && !sim.resolveEvent(s, wantsFirst(s, ['wantsMinutes', 'mentor', 'emergencyLoan']) ? 0 : 1).ok) sim.resolveEvent(s, 0);
    payDebt(s);
    const reserve = wages(s) * 2;
    if (!off.contracts && s.season.round <= 2) careContracts(s, how.spend);
    if (!off.contracts) for (const o of s.offers.slice()) {
      const p = sim.playerById(s, o.playerId);
      const core = starter(s, p) && !(has(p, 'ambitious') && p.contract.seasons <= 1);
      sim.respondOffer(s, o.id, !core && o.price >= p.value && s.squad.length > 18);
    }
    if (off.commercial) signOnce(s); else trade(s, off.greedy ? 3 : 2, reserve);
    build(s, ['stadium', 'office', 'store'], reserve);
    shop(s, reserve, { ...(off.bonds ? {} : { minGain: 2, max: 22, perWeek: 2 }), cap: wageCap(s, how.spend ?? SPEND) });
    build(s, ['pitch', 'academy', 'gym', 'medical'], reserve);
    sim.setTicketPrice(s, sim.refPrice(s));
    pickEleven(s, { ties: off.bonds ? 0 : 1, legs: off.rotation ? 'blind' : 'ahead', ...how }, off);
    if (!off.captain) careRoles(s);
    if (!off.rotation) setLoad(s);
    if (how.focus) sim.setTrainingFocus(s, how.focus);
    if (!off.people) careTalks(s, off, how);
    if (!off.tactics) {
      const { suggestion } = sim.scoutReport(s);
      sim.setTactics(s, suggestion.tactics);
      sim.setMentality(s, 'balanced');
    }
    if (how.tactic) sim.setTactics(s, how.tactic);
    if (!off.stands) careStands(s);
    if (!off.press) carePress(s);
    if (!off.people) careTeamTalk(s, 'pre', how);
    return play(s, off, how);
  },
  turn(s) { if (!off.contracts) careContracts(s, how.spend, true); },
});

function play(s, off, how = {}) {
  const started = sim.startMatch(s);
  if (!started.ok) return started;
  const m = s.match;
  const steps = [58, 68, 78];
  let e;
  while ((e = sim.stepMatch(s))) {
    if (e.type === 'halftime') {
      if (!off.people) careTeamTalk(s, 'half', how);
      if (!off.rotation) liveSubs(s, 1, how);
    }
    for (const id of m.sim.injured.filter((x) => m.onPitch.includes(x))) {
      const { pos } = sim.playerById(s, id);
      const sub = m.bench.map((x) => sim.playerById(s, x)).sort(by((q) => q.ovr - (q.pos === pos ? 0 : 20)))[0];
      if (sub) sim.substitute(s, id, sub.id);
    }
    if (steps.length && e.minute >= steps[0]) {
      while (steps.length && e.minute >= steps[0]) steps.shift();
      if (!off.rotation) liveSubs(s, 2, how);
      else if (!steps.length) liveSubs(s, 2, how);
      if (!off.tactics) {
        const lead = m.isHome ? m.score[0] - m.score[1] : m.score[1] - m.score[0];
        if (e.minute >= 68) sim.setMentality(s, lead < 0 ? 'attacking' : lead > 0 ? 'defensive' : 'balanced');
      }
    }
  }
  return sim.finishMatch(s);
}

// ---------- apelão: caça brecha ----------
const cheat = {
  week(s) {
    if (s.pendingEvent && !sim.resolveEvent(s, 0).ok) sim.resolveEvent(s, 1);
    // Só comprar e vender: aceita toda proposta acima do valor, vende o que envelhece, compra o mais forte.
    for (const o of s.offers.slice()) if (o.price > (sim.playerById(s, o.playerId)?.value ?? 0)) sim.respondOffer(s, o.id, true);
    abusePress(s);
    payDebt(s);
    for (const p of s.squad.slice().sort(by((x) => x.age))) if (p.age >= 31 && s.squad.length > 16 && sim.sellPrice(s, p.id) > 0) sim.sellPlayer(s, p.id);
    const reserve = wages(s);
    trade(s, 3, reserve);
    milkStands(s);
    build(s, ['stadium', 'office', 'store'], reserve);
    shop(s, reserve, { minGain: 1, max: 20, maxAge: 29 });
    build(s, ['pitch', 'gym'], reserve);
    sim.setTrainingFocus(s, 'technical');
    sim.setTrainingIntensity(s, 'hard');
    sim.setTactics(s, { style: 'direct', pressing: 'high', line: 'deep', tempo: 'fast' });
    sim.setMentality(s, 'attacking');
    // 11 fixos: os mais fortes no papel, cansados ou não.
    sim.autoLineup(s);
    sim.slotPositions(s.lineup.formation).forEach((pos, i) => {
      const best = sim.availablePlayers(s).filter((p) => p.pos === pos && !s.lineup.starters.slice(0, i).includes(p.id)).sort(by((p) => p.ovr))[0];
      if (best && s.lineup.starters[i] !== best.id) sim.setStarter(s, i, best.id);
    });
    if (sim.lineupIssues(s).length) sim.autoLineup(s);
    return quick(s);
  },
  turn(s) { for (const p of s.squad.slice()) if (starter(s, p) && p.contract.seasons <= 1 && p.age < 31) sim.renewContract(s, p.id); },
};

export const MANAGERS = {
  parado: idle,
  'básico': basic,
  dedicado: makeDedicated(),
  'apelão': cheat,
  'ded. sem rodízio': makeDedicated({ rotation: true }),
  'ded. sem conversa': makeDedicated({ people: true }),
  'ded. sem tática': makeDedicated({ tactics: true }),
  'ded. sem contrato': makeDedicated({ contracts: true }),
  'ded. sem entrosar': makeDedicated({ bonds: true }),
  'ded. sem capitão': makeDedicated({ captain: true }),
  // Extremos e manias do dedicado (perfis=extremos).
  'rod. auxiliar': makeDedicated({ rotation: true }, { legs: 'helper' }),
  'onze fixos': makeDedicated({}, { legs: 'blind' }),
  'onze sem trocas': makeDedicated({}, { legs: 'blind', subs: false }),
  'rodízio total': makeDedicated({}, { legs: 'total' }),
  'só descanso': makeDedicated({}, { focus: 'rest' }),
  'ded. sem arquibancada': makeDedicated({ stands: true }),
  'ded. sem comercial': makeDedicated({ commercial: true }),
  'ded. sem imprensa': makeDedicated({ press: true }),
  'ded. comercial apelão': makeDedicated({ greedy: true }),   // futebol bem cuidado, comercial atrás de brecha
  'papo antigo': makeDedicated({}, { keys: false }),          // conversa quase só com elogio, como o dedicado fazia antes: mede o valor de acertar a tecla
  gastador: makeDedicated({}, { spend: Infinity }),           // dedicado que renova e contrata sem olhar a folha: mede a escada da dívida
};
