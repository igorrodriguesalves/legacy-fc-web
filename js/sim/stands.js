// Arquibancada: torcida organizada, atmosfera do jogo e o que acontece nela. O tribunal fica em world-court.js.
import { BALANCE, NETS, PLAYER_TEAM_ID } from './constants.js';
import { chance, hashString, int, range } from './rng.js';
import { brl, clamp, fail, niceMoney, round2 } from './util.js';
import { nextFixture, recentForm, teamById } from './league.js';
import { CLOSED_EDGE, CROWD_LINES, CROWD_ODDS, CROWD_STOPS, SUPPORTER_NAMES, WORLD_EVENTS } from './world-data.js';
import {
  ask, askedRecently, freshLine, memoOf, moveMood, moveReputation, moveSquad, moveSupporters, pay, plural, refTicket, signed, stakesOf, tell, unit, weekStream, worldRules,
} from './world-core.js';
import { COURT_DILEMMAS, initDiscipline, openCase, serve } from './world-court.js';

export { appealPunishment, courtWeek, disciplineInfo } from './world-court.js';

export const SUPPORT_KEYS = ['tickets', 'travel', 'instruments'];
export const POLICIES = { flares: ['tolerate', 'ban'], organized: ['welcome', 'restrict', 'ban'] };
const RELATION = [[25, 'Rompida'], [42, 'Fria'], [60, 'Respeitosa'], [78, 'Boa'], [101, 'De irmão']];
const HEAT = [[25, 'Tranquila'], [45, 'Atenta'], [62, 'Irritada'], [80, 'Quente'], [101, 'No limite']];
const BAND = ['Sem instrumentos', 'Surdo e caixa', 'Bateria montada', 'Bateria completa'];
const labelOf = (table, v) => table.find(([max]) => v < max)[1];
const TALK_EVERY = 3;

// ---------- criação ----------
const sizeFor = (state) => Math.round(12 + 0.16 * Math.max(0, state.club.fans) ** 0.88);

export function initStands(state) {
  initDiscipline(state);
  const memo = memoOf(state);
  memo.stands ??= { talkWeek: -9, drums: 0, party: null, bus: null, deal: -1 };
  const s = (state.supporters ??= {});
  s.name ??= SUPPORTER_NAMES[hashString(`${state.sim.seed ?? 'antigo'}:organizada:${state.club.name}`) % SUPPORTER_NAMES.length];
  s.size ??= sizeFor(state);
  s.relation ??= 60;
  s.heat ??= 20;
  s.band ??= 1;
  s.support ??= {};
  for (const key of SUPPORT_KEYS) s.support[key] ??= false;
  s.policy ??= {};
  s.policy.flares ??= 'tolerate';
  s.policy.organized ??= 'welcome';
  s.record ??= {};
  for (const key of ['incidents', 'fines', 'flares']) s.record[key] ??= 0;
}

// ---------- custos ----------
const cost = (v) => Math.max(10, Math.round(v / 10) * 10);
export const supportCosts = (state) => {
  const { size } = state.supporters;
  return {
    tickets: cost(size * refTicket(state) * 0.18),
    travel: cost(size * refTicket(state) * 0.14),
    instruments: cost(unit(state) * 0.06),
  };
};
export const supportTotal = (state) => {
  const costs = supportCosts(state);
  return SUPPORT_KEYS.reduce((n, k) => n + (state.supporters.support[k] ? costs[k] : 0), 0);
};

// ---------- força da festa ----------
const roundKey = (state, round) => `${state.season.number}:${round}`;

// 0 a 1: presença da organizada em casa. Perto de 0,5 para o clube que não faz nada.
export function organizedLevel(state) {
  const s = state.supporters;
  if (state.discipline.sectorBan > 0) return 0.12;
  if (s.policy.organized === 'ban') return 0.08;
  const base = 0.4 + 0.1 * s.band + 0.15 * ((s.relation - 50) / 50) + (s.support.tickets ? 0.07 : 0) + (state.club.fansMood - 60) / 250;
  return clamp(base * (s.policy.organized === 'restrict' ? 0.6 : 1), 0.05, 1);
}
const bandNow = (state) => (state.discipline.sectorBan > 0 || state.supporters.policy.organized === 'ban' ? 0 : state.supporters.band);

// Torcida visitante: a lei de torcida única vale nos clássicos.
const visitorsAllowed = (state, stakes, isHome) => !(stakes.derby && !worldRules(state).awayFans) && !(!isHome && state.discipline.awayBan > 0);
const travels = (state, round) => state.supporters.support.travel || memoOf(state).stands.bus === roundKey(state, round);

// Clima previsto de um jogo, antes de sortear a festa e a confusão.
export function moodOfMatch(state, { homeId, awayId, isHome, round }, stakes = stakesOf(state, homeId, awayId, round)) {
  const closedDoors = isHome && state.discipline.closedDoors > 0;
  const awayFans = !closedDoors && visitorsAllowed(state, stakes, isHome);
  const extra = (stakes.derby ? 0.3 : 0) + (stakes.decisive ? 0.15 : 0);
  if (isHome) {
    return {
      organized: closedDoors ? 0 : round2(organizedLevel(state)), band: closedDoors ? 0 : bandNow(state), flares: false, mosaic: false, protest: false,
      tension: round2(clamp(0.05 + state.supporters.heat / 200 + extra, 0, 1)), closedDoors, awayFans,
    };
  }
  const { division } = state.season;
  const host = teamById(state, homeId);
  const big = clamp(host.fans / BALANCE.teamFans[division], 0.4, 2) - 1;
  return {
    organized: round2(clamp(0.38 + 0.07 * division + 0.2 * big + (stakes.derby ? 0.12 : 0), 0.1, 1)),
    band: clamp(Math.round(0.8 + 0.42 * division + 0.9 * big), 0, 3), flares: false, mosaic: false, protest: false,
    tension: round2(clamp(0.12 + extra, 0, 1)), closedDoors: false, awayFans,
  };
}

// Multiplica a vantagem de casa (MATCH.home) na sua partida. Perto de 1 no dia comum; CLOSED_EDGE com portões fechados.
export function homeEdge(state) {
  const { match } = state;
  const a = match?.atmosphere;
  if (!a) return 1;
  if (a.closedDoors) return CLOSED_EDGE;
  const { derby } = match.stakes;
  // Jogo contra a queda na reta final: sem protesto no portão, a torcida abraça o time (NETS.embrace).
  const embrace = match.stakes.decisive === 'relegation' && !a.protest ? NETS.embrace : 0;
  if (match.isHome) return round2(clamp((0.62 + 0.7 * a.organized + (a.mosaic ? 0.08 : 0) + (a.awayFans ? 0 : 0.04)) * (a.protest ? 0.7 : 1), 0.45, 1.4) + embrace);
  // Fora: caravana sua tira um pouco da pressão da casa.
  return round2(1 + (derby ? 0.05 : 0) - (a.awayFans && travels(state, match.round) ? 0.12 : 0) + (a.awayFans ? 0 : 0.05));
}

// Multiplica a procura por ingresso em casa. Não inclui portões fechados: ver gateClosed.
export function gateFactor(state, fixture) {
  const rules = worldRules(state);
  if (!fixture || !state.supporters) return rules.ticketDemand;
  const stakes = state.match?.stakes ?? stakesOf(state, fixture.homeId, fixture.awayId, fixture.round);
  const sector = state.discipline.sectorBan > 0 ? 0.94 : 1;
  const party = memoOf(state).stands.party === roundKey(state, fixture.round) ? 1.03 : 1;
  return round3(rules.ticketDemand * (0.97 + 0.06 * organizedLevel(state)) * (stakes.derby ? 1.14 : 1) * (stakes.decisive ? 1.15 : 1) * sector * party);
}
const round3 = (v) => Math.round(v * 1000) / 1000;
export const gateClosed = (state) => state.discipline?.closedDoors > 0;
// A sua torcida na casa do outro: 0 quando está proibida, mais gente quando o clube paga o ônibus.
export function caravanFactor(state, fixture) {
  if (!state.supporters) return 1;
  const stakes = stakesOf(state, fixture.homeId, fixture.awayId, fixture.round);
  if (!visitorsAllowed(state, stakes, false)) return 0;
  return travels(state, fixture.round) ? 1.6 : 1;
}

// ---------- o que vai acontecer na arquibancada ----------
const heatRisk = (heat) => 0.45 + (heat / 27) ** 1.5 * 0.86;    // 1 com tensão 20; perto de 4 com 70

// Sorteia no começo do jogo; devolve [{ kind, side, minute, allowed? }] e marca a atmosfera.
export function crowdScript(state, rng) {
  const { match } = state;
  const { atmosphere: a, stakes, isHome } = match;
  if (a.closedDoors) return [];
  const s = state.supporters;
  const memo = memoOf(state).stands;
  const rules = worldRules(state);
  const O = CROWD_ODDS;
  const calm = state.world.active.reduce((x, e) => x * (WORLD_EVENTS[e.id]?.calm ?? 1), 1);
  const full = 0.75 + 0.4 * (match.attendance / Math.max(1, match.capacity));
  const heatUp = (stakes.derby ? O.derby : 1) * (stakes.decisive ? O.decisive : 1) * O.division[state.season.division] * full;
  // Briga: rara em jogo comum; em clássico e em jogo que decide, um a cada cinco, mais ou menos conforme a tensão e a regra da casa.
  const big = stakes.derby || !!stakes.decisive;
  const past = memoOf(state).brawls ?? [];
  const rest = past.includes(state.season.number) ? O.brawlRest[0] : past.includes(state.season.number - 1) ? O.brawlRest[1] : 1;
  const brawl = (risk) => rest * (big ? Math.min(0.45, O.brawlBig * risk) : O.brawl * heatUp * risk);
  const out = [];
  const add = (kind, side, minute, extra = {}) => out.push({ kind, side, minute, ...extra });
  const homeSide = 'home';

  if (isHome) {
    const limit = { welcome: 1, restrict: 0.4, ban: 0.2 }[s.policy.organized];
    const happy = clamp((s.relation - 15) / 40, 0.1, 1.3) * (0.5 + a.organized);
    const risk = heatRisk(s.heat) * limit * calm;
    // Protesto: só com a paciência no fim. Quem protesta não faz mosaico.
    const upset = Math.max(0, s.heat - 48) * 0.011 + Math.max(0, 32 - state.club.fansMood) * 0.012;
    if (chance(rng, Math.min(0.55, upset))) {
      a.protest = true;
      add('crowd:protest', homeSide, 1);
    } else if (memo.party === roundKey(state, match.round) || chance(rng, O.mosaic * heatUp * happy * (s.support.instruments ? 1.4 : 1))) {
      a.mosaic = true;
      add('crowd:mosaic', homeSide, 1);
    }
    const deal = memo.deal >= state.sim.week;
    const flares = O.flares * heatUp * happy * (s.policy.flares === 'ban' ? 0.25 : 1) * { allowed: 1.5, tolerated: 1, banned: 0.6 }[rules.flares];
    if (chance(rng, flares)) {
      a.flares = true;
      const tidy = rules.flares === 'allowed' || deal;
      add('crowd:flares', homeSide, tidy || chance(rng, 0.35) ? 2 : int(rng, 12, 84), { allowed: tidy });
    }
    for (const kind of ['chant', 'objects']) if (chance(rng, O[kind] * heatUp * risk)) add(`crowd:${kind}`, homeSide, int(rng, 18, 86));
    if (chance(rng, O.invasion * heatUp * risk)) add('crowd:invasion', homeSide, int(rng, 55, 88));
    if (chance(rng, brawl(risk) * (a.awayFans ? 1 : 0.3))) add('crowd:brawl', homeSide, int(rng, 25, 78));
  } else {
    // Casa do adversário: a festa e a confusão são deles, e o tribunal também.
    if (chance(rng, O.mosaic * heatUp * O.away)) { a.mosaic = true; add('crowd:mosaic', homeSide, 1); }
    if (chance(rng, O.flares * heatUp * O.away)) { a.flares = true; add('crowd:flares', homeSide, int(rng, 2, 80), { allowed: rules.flares === 'allowed' }); }
    if (chance(rng, O.objects * heatUp * O.away)) add('crowd:objects', homeSide, int(rng, 20, 86));
    if (a.awayFans && chance(rng, brawl(heatRisk(s.heat) * calm * (travels(state, match.round) ? 1.2 : big ? 1 : 0.8)))) add('crowd:brawl', 'away', int(rng, 20, 80));
  }
  // No máximo duas ocorrências por jogo: ficam as mais marcantes.
  const rank = ['crowd:brawl', 'crowd:invasion', 'crowd:protest', 'crowd:objects', 'crowd:mosaic', 'crowd:flares', 'crowd:chant'];
  out.sort((x, y) => rank.indexOf(x.kind) - rank.indexOf(y.kind));
  const keep = out.slice(0, 2).sort((x, y) => x.minute - y.minute);
  a.flares = keep.some((x) => x.kind === 'crowd:flares');
  a.mosaic = keep.some((x) => x.kind === 'crowd:mosaic');
  return keep;
}

// Monta o incidente e o lance narrado.
export function crowdIncident(state, rng, item, minute, names) {
  const key = item.kind === 'crowd:flares' && item.allowed ? 'crowd:flares:allowed' : item.kind;
  const [min, max] = item.kind === 'crowd:flares' && item.allowed ? [0, 0] : CROWD_STOPS[item.kind];
  const text = CROWD_LINES[key][freshLine(state, rng, key, CROWD_LINES[key].length)].replaceAll('{t}', names[item.side]);
  return { minute, kind: item.kind, side: item.side, favors: null, stops: max ? Math.round(range(rng, min, max) / 10) * 10 : 0, text, allowed: !!item.allowed };
}

// ---------- depois do jogo ----------
const AFTER = {
  'crowd:mosaic': { mood: 2, relation: 1 },
  'crowd:flares': { mood: 1 },
  'crowd:protest': { mood: -2, squad: -2 },
  'crowd:chant': { mood: 0 },
  'crowd:objects': { mood: -1 },
  'crowd:invasion': { mood: -2, reputation: -1 },
  'crowd:brawl': { mood: -3, reputation: -1, fans: -0.005 },
};

export function closeStands(state, lines) {
  const { match } = state;
  const mine = match.isHome ? 'home' : 'away';
  for (const inc of match.incidents) {
    if (!inc.kind.startsWith('crowd:') || inc.side !== mine) continue;
    const e = AFTER[inc.kind];
    if (e.mood) moveMood(state, e.mood);
    if (e.reputation) moveReputation(state, e.reputation);
    if (e.squad) moveSquad(state, 'morale', e.squad);
    if (e.fans) state.club.fans = Math.max(60, Math.round(state.club.fans * (1 + e.fans)));
    if (e.relation) moveSupporters(state, { relation: e.relation });
    if (inc.kind === 'crowd:mosaic') lines.push('A festa da arquibancada rodou a cidade: humor da torcida +2.');
    if (inc.kind === 'crowd:mosaic' || inc.kind === 'crowd:protest' || inc.allowed) continue;
    state.supporters.record.incidents += 1;
    if (inc.kind === 'crowd:flares') state.supporters.record.flares += 1;
    let repeat = false;
    if (inc.kind === 'crowd:brawl') {
      // Reincidência: outra briga nesta temporada ou na anterior.
      const memo = memoOf(state);
      const { number } = state.season;
      repeat = (memo.brawls ?? []).some((n) => n >= number - 1);
      memo.brawls = [...(memo.brawls ?? []).filter((n) => n >= number - 1), number];
      lines.push(`Briga na arquibancada parou o jogo por ${Math.max(1, Math.round(inc.stops / 60))} minutos: humor da torcida ${e.mood}; reputação ${e.reputation}.`);
    }
    const c = openCase(state, inc.kind, { where: mine, derby: match.stakes.derby, minute: inc.minute, repeat });
    if (!c) continue;
    lines.push(c.text);
    if (inc.kind === 'crowd:brawl' || inc.kind === 'crowd:invasion' || inc.kind === 'crowd:objects') ask(state, 'torcida:responsaveis', { caseId: c.id }, { weeks: 2, urgent: true });
  }
  serve(state, match);
}

// ---------- semana ----------
// Rodada já virada. ctx = { diff, isHome, derby }. Devolve { cost }: apoio do clube à organizada nesta semana (já somado por supportTotal na despesa, ver roteiro).
export function standsWeek(state, ctx, lines) {
  const s = state.supporters;
  const memo = memoOf(state).stands;
  const { club } = state;
  const spend = supportTotal(state);
  const { support, policy } = s;
  const expensive = Math.max(0, club.ticketPrice / refTicket(state) - 1.15);
  const form = recentForm(state, PLAYER_TEAM_ID);
  const losses = form.filter((r) => r === 'L').length;

  const wantRelation = 54 + (support.tickets ? 11 : 0) + (support.travel ? 8 : 0) + (support.instruments ? 7 : 0)
    - (policy.flares === 'ban' ? 9 : 0) - { welcome: 0, restrict: 15, ban: 36 }[policy.organized]
    + (club.fansMood - 60) * 0.2 - expensive * 18;
  const wantHeat = 15 + Math.max(0, 58 - club.fansMood) + Math.max(0, losses - 1) * 6 + Math.max(0, 45 - s.relation) * 0.45
    + { welcome: 0, restrict: 3, ban: 8 }[policy.organized] + expensive * 14;
  const derby = ctx.derby ? Math.sign(ctx.diff) : 0;
  const step = (now, want, rate) => { const d = (want - now) * rate; return Math.abs(d) < 0.5 ? 0 : Math.round(d); };
  moveSupporters(state, {
    relation: step(s.relation, wantRelation, 0.12) + derby * 2,
    heat: step(s.heat, wantHeat, 0.22) - derby * 7,
  });
  if (derby) moveMood(state, derby * 2);

  s.size = Math.max(10, Math.round(s.size + (sizeFor(state) * (0.7 + s.relation / 200) - s.size) * 0.12));
  // Bateria: instrumento, relação e regra da casa. Muda um degrau por vez.
  const cap = { welcome: 3, restrict: 1, ban: 0 }[policy.organized];
  const wantBand = clamp(1 + (support.instruments ? 1 : 0) + (memo.drums === state.season.number ? 1 : 0) + (s.relation >= 70 ? 1 : 0) - (s.relation < 32 ? 1 : 0), 0, cap);
  if (wantBand !== s.band) s.band += Math.sign(wantBand - s.band);
  // A arquibancada contagia o resto da torcida, devagar.
  const rng = weekStream(state, 'contagio');
  const level = organizedLevel(state);
  if (level >= 0.75 && chance(rng, 0.2)) moveMood(state, 1);
  if (policy.organized === 'ban' && chance(rng, 0.3)) moveMood(state, -1);

  standsAsks(state, form, losses);
  if (spend) lines.push(`Apoio à ${s.name}: ${brl(spend)} na semana.`);
  return { cost: spend };
}

function standsAsks(state, form, losses) {
  const s = state.supporters;
  const memo = memoOf(state);
  const rng = weekStream(state, 'pedidos');
  if (state.season.over) return;
  if (s.heat >= 48 && losses >= 2 && !askedRecently(state, 'torcida:cobranca', 9) && chance(rng, 0.2 + (s.heat - 48) / 60)) { ask(state, 'torcida:cobranca'); return; }
  const next = nextFixture(state);
  if (!next || s.policy.organized === 'ban') return;
  const stakes = stakesOf(state, next.homeId, next.awayId, next.round);
  const big = stakes.derby || stakes.decisive;
  if (big && next.isHome && !state.discipline.closedDoors && !askedRecently(state, 'torcida:mosaico', 6) && s.relation >= 30 && chance(rng, 0.55)) ask(state, 'torcida:mosaico', { round: next.round, derby: stakes.derby }, { weeks: 1 });
  else if (big && !next.isHome && !s.support.travel && visitorsAllowed(state, stakes, false) && !askedRecently(state, 'torcida:caravana', 6) && chance(rng, 0.55)) ask(state, 'torcida:caravana', { round: next.round, derby: stakes.derby }, { weeks: 1 });
  else if (s.band < 3 && s.relation >= 45 && memo.stands.drums !== state.season.number && !askedRecently(state, 'torcida:surdo', 30) && chance(rng, 0.018)) ask(state, 'torcida:surdo');
  else if (s.relation >= 50 && !askedRecently(state, 'torcida:batismo', 34) && chance(rng, 0.018)) ask(state, 'torcida:batismo');
}

export function standsSeason(state) {
  const s = state.supporters;
  s.record = { incidents: 0, fines: 0, flares: 0 };
  s.heat = Math.round((s.heat + 20) / 2);
}

// ---------- decisões ----------
const money = (state, share) => niceMoney(unit(state) * share);
export const STAND_DILEMMAS = {
  ...COURT_DILEMMAS,
  'torcida:cobranca': {
    build: (state) => ({
      title: 'Tem gente no portão do CT',
      body: `A ${state.supporters.name} apareceu no treino com faixa e cara fechada. Quer explicação para a fase e pede para falar com o elenco.`,
      options: [
        ['Receber uma comissão', 'Tensão -16; relação +6; moral do elenco -3'],
        ['Manter o portão fechado', 'Moral do elenco +2; relação -9; tensão +5'],
        ['Descer e falar com todos', 'Arriscado: a chance de acalmar de vez cresce com a relação; se der errado, a tensão sobe'],
      ],
    }),
    apply: [
      (state) => { moveSupporters(state, { heat: -16, relation: 6 }); moveSquad(state, 'morale', -3); return 'Cinco torcedores, meia hora de conversa e cobrança olho no olho. A organizada saiu mais calma que o elenco.'; },
      (state) => { moveSupporters(state, { heat: 5, relation: -9 }); moveSquad(state, 'morale', 2); return 'O portão não abriu. O time treinou em paz, e a faixa ficou lá fora até escurecer.'; },
      (state) => {
        const good = chance(weekStream(state, 'cobranca'), clamp(0.25 + state.supporters.relation / 130, 0.2, 0.9));
        if (good) { moveSupporters(state, { heat: -24, relation: 5 }); moveMood(state, 2); return 'Você desceu sem segurança e ouviu tudo. No fim, teve aperto de mão e promessa de apoio no próximo jogo.'; }
        moveSupporters(state, { heat: 4, relation: -4 });
        return 'A conversa virou bate-boca, e você subiu com mais problema do que desceu.';
      },
    ],
  },
  'torcida:mosaico': {
    valid: (state, d) => state.season.round <= d.round,
    build: (state, d) => {
      const price = money(state, 0.4);
      return {
        title: d.derby ? 'Festa para o clássico' : 'Festa para a decisão',
        body: `A ${state.supporters.name} desenhou um mosaico para o próximo jogo em casa. Falta quem pague papel, tinta e tecido.`,
        options: [
          ['Bancar o mosaico', `Caixa -${brl(price)}; mosaico garantido, casa mais cheia e mais pressão`],
          ['Deixar com eles', 'Sem custo; a festa sai do jeito que der'],
        ],
        data: { ...d, cost0: price },
      };
    },
    apply: [
      (state, d) => { memoOf(state).stands.party = roundKey(state, d.round); moveSupporters(state, { relation: 4 }); return 'Caminhão de papel na porta do estádio. A organizada virou a noite dobrando mosaico.'; },
      (state) => { moveSupporters(state, { relation: -1 }); return 'A organizada passou o chapéu no bairro. Vai ter festa, do tamanho que der.'; },
    ],
  },
  'torcida:caravana': {
    valid: (state, d) => state.season.round <= d.round,
    build: (state, d) => {
      const price = niceMoney(state.supporters.size * refTicket(state) * 0.6);
      return {
        title: 'Falta ônibus para a caravana',
        body: `O próximo jogo é fora${d.derby ? ' e é clássico' : ' e vale muito'}. A ${state.supporters.name} tem gente para encher os ônibus, mas não tem como pagar.`,
        options: [
          ['Pagar os ônibus', `Caixa -${brl(price)}; mais voz fora de casa neste jogo; relação +6`],
          ['Cada um por sua conta', 'Relação -4'],
        ],
        data: { ...d, cost0: price },
      };
    },
    apply: [
      (state, d) => { memoOf(state).stands.bus = roundKey(state, d.round); moveSupporters(state, { relation: 6 }); return 'Ônibus na porta da sede às seis da manhã. A torcida vai junto.'; },
      (state) => { moveSupporters(state, { relation: -4 }); return 'Foi quem tinha carro. O setor visitante vai ter clarão.'; },
    ],
  },
  'torcida:surdo': {
    build: (state) => {
      const price = money(state, 0.3);
      return {
        title: 'O surdo rachou',
        body: `A pele do surdo da ${state.supporters.name} não aguentou o último jogo. O mestre da bateria veio pedir ajuda.`,
        options: [
          ['Comprar instrumentos', `Caixa -${brl(price)}; bateria mais forte até o fim da temporada; relação +5`],
          ['Hoje não dá', 'Relação -2'],
        ],
        data: { cost0: price },
      };
    },
    apply: [
      (state) => { memoOf(state).stands.drums = state.season.number; moveSupporters(state, { relation: 5 }); return 'Chegou surdo, repique e meia dúzia de tamborins. O bairro inteiro ouviu o teste.'; },
      (state) => { moveSupporters(state, { relation: -2 }); return 'O surdo voltou para casa com fita adesiva.'; },
    ],
  },
  'torcida:batismo': {
    build: (state) => ({
      title: 'Batismo do bandeirão',
      body: `A ${state.supporters.name} costurou um bandeirão novo e quer os jogadores na festa de batismo, no meio da semana.`,
      options: [
        ['Levar o elenco', 'Relação +6; humor da torcida +2; energia do elenco -4'],
        ['Mandar um vídeo', 'Relação -2'],
      ],
    }),
    apply: [
      (state) => { moveSupporters(state, { relation: 6 }); moveMood(state, 2); moveSquad(state, 'energy', -4); return 'Teve batucada, churrasco e jogador segurando a ponta do bandeirão.'; },
      (state) => { moveSupporters(state, { relation: -2 }); return 'O vídeo passou no telão da sede. Teve quem virasse as costas.'; },
    ],
  },
};

// ---------- reunião ----------
// Uma a cada três rodadas: conversa demais perde o peso.
const ASKS = {
  listen: { label: 'Ouvir as queixas', hint: 'Baixa a tensão e melhora um pouco a relação.', price: () => 0 },
  peace: { label: 'Pedir paz no estádio', hint: 'Funciona com relação boa: menos confusão nas próximas rodadas.', price: () => 0 },
  party: { label: 'Combinar uma festa', hint: 'O clube paga o material, e o próximo jogo em casa tem mosaico.', price: (s) => money(s, 0.45) },
  drums: { label: 'Dar instrumentos', hint: 'A bateria sobe um degrau até o fim da temporada.', price: (s) => money(s, 0.35) },
  smoke: { label: 'Combinar o sinalizador', hint: 'Só na entrada dos times, com bombeiro ao lado: seis rodadas sem multa por fumaça.', price: (s) => money(s, 0.15) },
};
export function supporterAsks(state) {
  const s = state.supporters;
  const memo = memoOf(state).stands;
  if (state.match || state.sim.week - memo.talkWeek < TALK_EVERY) return [];
  const ids = ['listen', 'peace'];
  if (s.policy.organized !== 'ban') {
    const next = nextHome(state);
    if (next && memo.party !== roundKey(state, next.round) && !state.discipline.closedDoors) ids.push('party');
    if (memo.drums !== state.season.number && s.policy.organized === 'welcome') ids.push('drums');
    if (s.policy.flares === 'tolerate' && worldRules(state).flares !== 'allowed' && s.relation >= 50 && memo.deal < state.sim.week) ids.push('smoke');
  }
  return ids.map((id) => ({ id, label: ASKS[id].label, hint: ASKS[id].hint, cost: ASKS[id].price(state) }));
}

function nextHome(state) {
  const { season } = state;
  for (let r = season.round; r < season.totalRounds; r++) {
    const g = season.fixtures[r].find((x) => x.homeId === PLAYER_TEAM_ID);
    if (g) return { round: r };
  }
  return null;
}

export function talkToSupporters(state, askId) {
  const s = state.supporters;
  const memo = memoOf(state).stands;
  if (state.match) return fail('Agora é hora de jogo. A reunião fica para depois do apito final.');
  const wait = TALK_EVERY - (state.sim.week - memo.talkWeek);
  if (wait > 0) return fail(`A última reunião foi há pouco. Espere ${plural(wait, 'rodada', 'rodadas')}.`);
  const option = supporterAsks(state).find((o) => o.id === askId);
  if (!option) return fail('Essa conversa não cabe agora.');
  if (option.cost > state.club.money) return fail(`Falta caixa: ${brl(option.cost - state.club.money)}.`);
  pay(state, option.cost);
  const rng = weekStream(state, `reuniao:${askId}`);
  const before = { relation: s.relation, heat: s.heat };
  const effects = [];
  let text;
  if (askId === 'listen') {
    moveSupporters(state, { relation: 4, heat: -9 });
    text = 'Café, biscoito e duas horas de reclamação. Saíram falando que pelo menos alguém ouviu.';
  } else if (askId === 'peace') {
    const good = chance(rng, clamp(0.2 + s.relation / 110, 0.15, 0.92));
    moveSupporters(state, good ? { heat: -17, relation: -1 } : { heat: 4, relation: -3 });
    text = good ? 'A liderança deu a palavra: quem procurar confusão está fora da organizada.' : 'Ouviram de braço cruzado. "Paz se pede com vitória", disseram na saída.';
  } else if (askId === 'party') {
    memo.party = roundKey(state, nextHome(state).round);
    moveSupporters(state, { relation: 5, heat: -4 });
    effects.push('Mosaico no próximo jogo em casa');
    text = 'Fechado: o clube paga o material, eles viram a noite montando.';
  } else if (askId === 'drums') {
    memo.drums = state.season.number;
    moveSupporters(state, { relation: 6 });
    effects.push('Bateria sobe um degrau');
    text = 'O mestre da bateria testou o surdo novo ali mesmo. O vizinho já ligou.';
  } else {
    memo.deal = state.sim.week + 6;
    moveSupporters(state, { relation: 3 });
    effects.push('Sinalizador só na entrada, por 6 rodadas');
    text = 'Combinado: fumaça só na entrada do time, no setor marcado e com bombeiro do lado.';
  }
  memo.talkWeek = state.sim.week;
  const relation = s.relation - before.relation;
  const heat = s.heat - before.heat;
  if (heat) effects.unshift(`Tensão ${signed(heat)}`);
  if (relation) effects.unshift(`Relação ${signed(relation)}`);
  if (option.cost) effects.push(`Caixa -${brl(option.cost)}`);
  return { ok: true, text, effects };
}

// ---------- política da casa ----------
export function setSupport(state, key, on) {
  if (!SUPPORT_KEYS.includes(key)) return fail('Esse apoio não existe.');
  if (state.match) return fail('Com a bola rolando, não. Mude depois do apito final.');
  const s = state.supporters;
  const want = !!on;
  if (s.support[key] === want) return { ok: true, on: want };
  if (want && s.policy.organized === 'ban') return fail('A organizada está proibida de entrar. Libere antes de bancar.');
  s.support[key] = want;
  // Cortar dói mais do que dar agrada: ligar e desligar não compensa.
  moveSupporters(state, want ? { relation: 2 } : { relation: -7, heat: 4 });
  return { ok: true, on: want, cost: supportCosts(state)[key] };
}

const STRICT = { tolerate: 0, welcome: 0, restrict: 1, ban: 2 };
export function setStandPolicy(state, key, value) {
  if (!Object.hasOwn(POLICIES, String(key)) || !POLICIES[key].includes(value)) return fail('Essa regra não existe.');
  if (state.match) return fail('Com a bola rolando, não. Mude depois do apito final.');
  const s = state.supporters;
  const old = s.policy[key];
  if (old === value) return { ok: true };
  s.policy[key] = value;
  const harder = STRICT[value] - STRICT[old];
  if (key === 'flares') moveSupporters(state, harder > 0 ? { relation: -6, heat: 4 } : { relation: 3 });
  else if (harder > 0) {
    moveSupporters(state, { relation: -8 * harder, heat: 5 * harder });
    if (value === 'ban') {
      for (const k of SUPPORT_KEYS) s.support[k] = false;
      moveMood(state, -5);
      tell(state, null, 'club', `O clube proibiu a ${s.name} de entrar no estádio. A arquibancada ficou mais calma e mais muda.`);
    }
  } else {
    moveSupporters(state, { relation: -3 * harder });
    if (old === 'ban') tell(state, null, 'club', `A ${s.name} está liberada para voltar ao estádio.`);
  }
  return { ok: true };
}

// ---------- consulta ----------
export function supportersInfo(state) {
  const s = state.supporters;
  const { relation, heat, band, policy, support } = s;
  const { flares } = worldRules(state);
  const risks = [];
  if (heat >= 50) risks.push('Tensão alta: pode ter protesto no jogo e cobrança no portão do CT.');
  if (heat >= 40 && policy.organized !== 'ban') risks.push('Clássico com a torcida irritada costuma acabar no tribunal.');
  if (policy.flares === 'tolerate' && flares === 'banned') risks.push('O tribunal está multando sinalizador em dobro.');
  else if (policy.flares === 'tolerate' && flares === 'tolerated' && s.record.flares >= 2) risks.push('Mais um sinalizador e o setor pode ser interditado.');
  if (relation < 32) risks.push('Relação ruim: menos festa e menos pressão a favor em casa.');
  if (policy.organized === 'ban') risks.push('Sem a organizada, o estádio empurra menos o time.');
  const text = policy.organized === 'ban' ? `A ${s.name} está proibida de entrar. O setor dela vira arquibancada comum.`
    : state.discipline.sectorBan ? `O setor da ${s.name} está interditado pelo tribunal.`
      : heat >= 62 ? `A ${s.name} está por um fio. Vitória resolve; conversa ajuda.`
        : relation >= 70 ? `A ${s.name} fecha com o clube e canta os noventa minutos.`
          : relation >= 42 ? `A ${s.name} apoia o time e cobra a diretoria, como deve ser.`
            : `A ${s.name} torce pelo time e desconfia de você.`;
  return {
    name: s.name, size: s.size, relation, relationLabel: labelOf(RELATION, relation), heat, heatLabel: labelOf(HEAT, heat),
    band, bandLabel: BAND[band], support: { ...support }, policy: { ...policy }, text, risks, asks: supporterAsks(state), costs: supportCosts(state),
  };
}

