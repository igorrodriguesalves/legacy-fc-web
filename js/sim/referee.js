// Arbitragem: quem apita, lances polêmicos, árbitro de vídeo, nota do jogo e como o clube reage.
import { BR } from './names.js';
import { chance, int, pick, random, range, weighted } from './rng.js';
import { brl, clamp, fill } from './util.js';
import { nextFixture, teamById } from './league.js';
import { findPlayer } from './lineup.js';
import { ERROR_TEXT, FEDERATION, FED_SHORT, REF_KINDS, REF_LINES, REF_ODDS, REF_STYLES } from './world-data.js';
import { ask, freshLine, memoOf, moveMood, moveReputation, moveSquad, moveSupporters, plural, stream, weekStream, worldRules } from './world-core.js';
import { appealCost, openCase } from './world-court.js';

const SIDES = ['home', 'away'];
const POOL = 9;

// ---------- quadro de árbitros ----------
// O mesmo quadro a temporada inteira: dá para reconhecer o nome e lembrar do estilo.
export function refereePool(state) {
  const rng = stream(state, `quadro:${state.season.number}:${state.season.division}`);
  const taken = new Set(state.squad.map((p) => p.name));
  const pool = [];
  while (pool.length < POOL) {
    const name = `${pick(rng, BR.first)} ${pick(rng, BR.last)}`;
    const style = weighted(rng, REF_STYLES, (s) => s.weight).id;
    if (taken.has(name)) continue;
    taken.add(name);
    pool.push({ name, style });
  }
  return pool;
}

export function pickReferee(state, round) {
  const { benched, report } = memoOf(state);
  const pool = refereePool(state);
  const free = pool.filter((r) => !(benched[r.name] > state.sim.week) && r.name !== report?.name);
  const ref = pick(stream(state, `juiz:${state.season.number}:${round}`), free.length ? free : pool);
  return { name: ref.name, style: ref.style, var: worldRules(state).var };
}

const STYLE_TEXT = {
  caseiro: 'Costuma sentir a pressão da arquibancada. Na dúvida, apita para o dono da casa.',
  rigoroso: 'Cartão fácil e tolerância curta. Dividida fora de hora sai caro.',
  'deixa jogar': 'Segura o apito e deixa o jogo correr. Pênalti com ele, só se for claro.',
  confuso: 'Muda de critério no meio do jogo. Prepare o coração.',
};
// Quem apita: o jogo em andamento ou o próximo. Consulta pura, o mesmo nome que a partida vai usar.
export function refereeInfo(state) {
  const next = state.match ? null : nextFixture(state);
  const ref = state.match?.referee ?? (next && pickReferee(state, next.round));
  return ref ? { name: ref.name, style: ref.style, var: ref.var, text: STYLE_TEXT[ref.style] } : null;
}

// ---------- roteiro ----------
// Sorteia no começo do jogo os lances polêmicos: [{ call, side, minute, wrong, video }].
// side: time do lance (quem ataca, ou quem leva o vermelho). O acaso não olha para qual lado é o seu.
export function refereeScript(state, rng) {
  const { match } = state;
  const { referee, stakes, atmosphere } = match;
  const O = REF_ODDS;
  const p = O.any * O.style[referee.style] * (stakes.derby ? O.derby : 1) * (stakes.decisive ? O.decisive : 1) * (referee.var ? O.video : 1);
  const n = chance(rng, p) ? (chance(rng, O.second) ? 2 : 1) : 0;
  const crowd = atmosphere.closedDoors ? 0 : clamp(match.attendance / Math.max(1, match.capacity), 0, 1);
  const tilt = (referee.style === 'caseiro' ? O.homeTilt.caseiro : O.homeTilt.other) * crowd;
  const lean = O.lean[referee.style];
  const out = [];
  for (let i = 0; i < n; i++) {
    const call = weighted(rng, Object.keys(O.kinds), (k) => O.kinds[k].weight * (lean[k] ?? 1));
    const wrong = chance(rng, O.kinds[call].wrong);
    // Primeiro quem o lance beneficia; dele sai o time do lance.
    const lucky = random(rng) < 0.5 + tilt ? 0 : 1;
    const side = call === 'penalty' || call === 'goal-on' ? lucky : 1 - lucky;
    let video = null;
    if (referee.var && chance(rng, O.review)) video = wrong && !chance(rng, O.fix) ? null : wrong ? 'fixed' : 'confirmed';
    out.push({ call, side: SIDES[side], minute: int(rng, 6, 88), wrong, video });
  }
  return out.sort((a, b) => a.minute - b.minute);
}

// ---------- gente do lance ----------
const mine = (match) => (match.isHome ? 'home' : 'away');
const WEIGHT = { shot: { GK: 0, DEF: 0.6, MID: 2.2, ATT: 5 }, foul: { GK: 0, DEF: 2.4, MID: 2, ATT: 0.8 } };

function someone(state, rng, side, role) {
  const { match } = state;
  const w = WEIGHT[role];
  // Vermelho direto: quem já tem amarelo fica de fora, para a troca por amarelo no vídeo fazer sentido.
  const clean = (list, booked) => (role === 'foul' && list.some((x) => !booked(x)) ? list.filter((x) => !booked(x)) : list);
  if (side !== mine(match)) return weighted(rng, clean(match.sim.oppPlayers.filter((p) => !p.off), (p) => p.yellow), (p) => w[p.pos]);
  const list = clean(match.sim.slots.filter((s) => s.id && !match.sim.injured.includes(s.id)), (s) => match.sim.yellows.includes(s.id))
    .map((s) => ({ pos: s.pos, player: findPlayer(state, s.id) }));
  return weighted(rng, list, (x) => w[x.pos] * (role === 'shot' ? 0.4 + x.player.ovr / 100 : 1)).player;
}

function keeper(state, side) {
  const { match } = state;
  if (side !== mine(match)) return match.sim.oppPlayers.find((p) => p.pos === 'GK' && !p.off)?.name ?? 'o goleiro';
  const slot = match.sim.slots.find((s) => s.pos === 'GK');
  return (!match.sim.injured.includes(slot.id) && findPlayer(state, slot.id)?.nick) || 'o goleiro improvisado';
}

// ---------- lance ----------
const other = (side) => (side === 'home' ? 'away' : 'home');

/* Transforma um item do roteiro num lance: { type, side, kind, player, text, goal, red, yellow, incident }.
   scorer: autor de um gol de verdade que está sendo anulado (ver annul em world-hooks.js). */
export function refereeCall(state, item, rng, scorer = null) {
  const { match } = state;
  const { call, side, wrong, video } = item;
  const foe = other(side);
  const player = scorer ?? someone(state, rng, side, call === 'red' ? 'foul' : 'shot');
  const name = player.nick || player.name;
  const vars = {
    p: name, t: teamById(state, side === 'home' ? match.homeId : match.awayId).name,
    o: teamById(state, side === 'home' ? match.awayId : match.homeId).name, g: keeper(state, foe),
  };
  let line = 0;
  const say = (key) => { line = freshLine(state, rng, key, REF_LINES[key].length); return fill(REF_LINES[key][line], vars); };
  const fixed = video === 'fixed';
  const right = !wrong || fixed;                 // a decisão que valeu está certa
  // Quem ganhou com o erro que ficou de pé.
  const favors = right ? null : call === 'penalty' || call === 'goal-on' ? side : foe;
  const reviewed = video !== null;
  const incident = {
    minute: match.minute, kind: reviewed ? 'ref:var' : `ref:${call}`, side, favors,
    stops: Math.round((reviewed ? range(rng, 80, 240) : range(rng, 20, 70)) / 10) * 10,
    text: '', call, error: !right, scored: false,
  };
  const out = { type: 'miss', side, kind: null, player, incident, goal: false, red: false, yellow: false, shot: null };
  const penalty = () => {
    const x = random(rng);
    const [goal, save] = REF_ODDS.penalty;
    const end = x < goal ? 'goal' : x < save ? 'save' : 'miss';
    out.type = end;
    out.kind = end === 'miss' ? pick(rng, ['penalty-over', 'penalty-post']) : 'penalty';
    out.goal = end === 'goal';
    out.shot = end !== 'miss';
    out.text += ` ${end === 'miss' ? fill(REF_LINES['penalty:miss'][out.kind === 'penalty-over' ? 0 : 1], vars) : say(`penalty:${end}`)}`;
  };

  if (call === 'penalty') {
    if (fixed) { out.kind = 'blocked'; out.text = say('var:penalty-off'); incident.decision = 'no-penalty'; }
    else { out.text = say(reviewed ? 'var:penalty:right' : `penalty:${wrong ? 'wrong' : 'right'}`); incident.decision = 'penalty'; penalty(); }
  } else if (call === 'no-penalty') {
    if (fixed) { out.text = say('var:penalty'); incident.decision = 'penalty'; penalty(); }
    else { out.kind = 'blocked'; out.text = say(reviewed ? 'var:no-penalty:right' : `no-penalty:${wrong ? 'wrong' : 'right'}`); incident.decision = reviewed ? 'confirmed' : 'no-penalty'; }
  } else if (call === 'goal-off') {
    if (fixed) { out.type = 'goal'; out.goal = true; out.shot = true; out.text = say('var:goal'); out.kind = REF_KINDS['var:goal'][line]; incident.decision = 'confirmed'; }
    else { out.kind = reviewed ? 'goal-off:var' : 'goal-off:offside'; out.text = say(reviewed ? 'var:goal-off:right' : `goal-off:${wrong ? 'wrong' : 'right'}`); incident.decision = 'goal-off'; }
  } else if (call === 'goal-on') {
    if (fixed) { out.kind = 'goal-off:var'; out.text = say('var:goal-off'); incident.decision = 'goal-off'; }
    else { out.type = 'goal'; out.goal = true; out.shot = true; out.text = say('goal-on:wrong'); out.kind = REF_KINDS['goal-on:wrong'][line]; incident.decision = 'confirmed'; }
  } else if (fixed) { out.type = 'yellow'; out.kind = 'hard-foul'; out.yellow = true; out.text = say('var:no-red'); incident.decision = 'no-red'; }
  else { out.type = 'red'; out.kind = 'studs-up'; out.red = true; out.text = say(reviewed ? 'var:red:right' : `red:${wrong ? 'wrong' : 'right'}`); incident.decision = 'red'; }

  // O erro mexeu no placar? Gol que não devia valer, ou gol legal que não valeu.
  incident.scored = incident.error && ((call === 'penalty' || call === 'goal-on') ? out.goal : call === 'goal-off');
  incident.text = out.text;
  if (incident.error) {
    incident.short = fill(ERROR_TEXT[call], vars);
    if (player.id) incident.playerId = player.id;
  }
  return out;
}

// ---------- depois do jogo ----------
const half = (v) => Math.round(v * 2) / 2;
const GRADES = [
  [8, ['Apitou firme e quase ninguém lembra o nome dele. Melhor elogio não há.', 'Passou despercebido, como juiz bom gosta.', 'Deixou o jogo andar e acertou no que apitou.']],
  [6.5, ['Atuação correta, com uma ou outra reclamação de praxe.', 'Arbitragem segura, sem mexer no resultado.', 'Apito discreto: reclamaram pouco, e por costume.']],
  [5, ['Jogo confuso no apito, e os dois bancos reclamaram.', 'O critério foi e voltou durante o jogo. Ninguém saiu satisfeito.', 'Arbitragem nervosa, de muita conversa e pouca certeza.']],
  [3.5, ['Errou em lance importante e saiu de campo ouvindo.', 'Um erro grande manchou a atuação.', 'Complicou o jogo num lance capital e vai ouvir a semana inteira.']],
  [0, ['Tarde para esquecer: o jogo acabou falando dele.', 'Errou demais. O apito virou o assunto do jogo.', 'Atuação para esquecer: errou e perdeu o controle do jogo.']],
];

function buildReport(state) {
  const { match } = state;
  const errors = match.incidents.filter((i) => i.error);
  const rng = stream(state, `nota:${state.season.number}:${match.round}`);
  const base = { caseiro: 7.2, rigoroso: 7.4, 'deixa jogar': 7.6, confuso: 6.7 }[match.referee.style] + (random(rng) - 0.5) * 1.6;
  const grade = half(clamp(base - errors.reduce((n, e) => n + (e.scored ? 2.4 : 1.6), 0) - 0.2 * match.incidents.filter((i) => i.kind.startsWith('ref:') && !i.error).length, 1.5, 9.5));
  const notes = GRADES.find(([min]) => grade >= min)[1];
  return {
    name: match.referee.name, style: match.referee.style, var: match.referee.var, grade,
    errors: errors.map((e) => ({ minute: e.minute, text: `${e.short}.`, favors: e.favors })),
    text: notes[Math.floor(random(rng) * notes.length)], isHome: match.isHome,
  };
}

export function refereeReport(state) {
  if (state.match) return state.match.finished && state.match.referee ? buildReport(state) : null;
  const report = memoOf(state)?.report;
  return report ? structuredClone(report) : null;
}

// Guarda a nota e decide se há assunto para a coletiva.
export function closeReferee(state, lines) {
  const { match } = state;
  const memo = memoOf(state);
  memo.report = buildReport(state);
  const me = mine(match);
  const diff = (match.score[0] - match.score[1]) * (match.isHome ? 1 : -1);
  const errors = match.incidents.filter((i) => i.error);
  const swing = errors.filter((e) => e.scored).reduce((n, e) => n + (e.favors === me ? 1 : -1), 0);
  const against = errors.filter((e) => e.favors !== me);
  const rng = stream(state, `coletiva:${state.season.number}:${match.round}`);
  const rival = teamById(state, match.isHome ? match.awayId : match.homeId).name;
  const data = { ref: match.referee.name, video: match.referee.var, rival };
  if (errors.length) lines.push(`Arbitragem: ${errors.map((e) => low(e.short)).join('; ')}.`);
  if (against.length) moveSupporters(state, { heat: 3 });
  const red = against.find((e) => e.call === 'red' && e.side === me && e.playerId);
  // Erro que tirou ponto: chance de virada de resultado conta mais que o lance em si.
  const cost = swing < 0 && diff <= 0 && diff - swing >= 0;
  if (cost && chance(rng, 0.9)) ask(state, 'juiz:erro', { ...data, what: against.find((e) => e.scored)?.short ?? against[0].short }, { urgent: true });
  else if (red && chance(rng, 0.85)) ask(state, 'juiz:expulsao', { ...data, playerId: red.playerId }, { weeks: 1, urgent: true });
  else if (against.length && diff < 0 && chance(rng, 0.3)) ask(state, 'juiz:erro', { ...data, what: against[0].short }, { urgent: true });
  else if (swing > 0 && diff >= 0 && diff - swing <= 0 && chance(rng, 0.4)) ask(state, 'juiz:favor', { ...data, what: errors.find((e) => e.scored && e.favors === me).short }, { urgent: true });
}

// ---------- decisões ----------
const BENCH = 6;     // rodadas do árbitro na geladeira
export const REF_DILEMMAS = {
  'juiz:erro': {
    build: (state, d) => ({
      title: 'Todo microfone aponta para você',
      body: `O lance do jogo contra o ${d.rival}: ${low(d.what)}. A sala de imprensa quer saber o que o clube acha do árbitro ${d.ref}.`,
      options: [
        ['Reclamar na coletiva', 'Humor da torcida +4; relação com a organizada +2; risco de multa e gancho no tribunal'],
        ['Pedir os áudios', `A ${FED_SHORT} pode admitir o erro: humor da torcida +3; reputação +1; árbitro afastado. Ou pode negar: humor da torcida -1`],
        ['Engolir e seguir', 'Moral do elenco +2; humor da torcida -2'],
      ],
      data: d,
    }),
    apply: [
      (state, d) => {
        moveMood(state, 4);
        moveSupporters(state, { relation: 2, heat: -2 });
        const c = chance(weekStream(state, 'coletiva'), 0.55) ? openCase(state, 'coach') : null;
        return c ? `A coletiva rodou o país. A torcida aplaudiu, ${d.ref} anotou, e o tribunal abriu processo.` : `A coletiva rodou o país. A torcida aplaudiu, e ${d.ref} preferiu não responder.`;
      },
      (state, d) => {
        if (chance(weekStream(state, 'audios'), d.video ? 0.55 : 0.4)) {
          memoOf(state).benched[d.ref] = state.sim.week + BENCH;
          moveMood(state, 3);
          moveReputation(state, 1);
          return `A ${FEDERATION} ouviu a gravação, admitiu o erro e tirou ${d.ref} das próximas ${BENCH} rodadas. O ponto não volta.`;
        }
        moveMood(state, -1);
        return `A ${FED_SHORT} respondeu com uma nota de três linhas: "lance interpretativo".`;
      },
      (state) => { moveSquad(state, 'morale', 2); moveMood(state, -2); return 'Você falou do próximo jogo e de mais nada. O elenco gostou; a torcida queria briga.'; },
    ],
  },
  'juiz:favor': {
    build: (state, d) => ({
      title: 'Ajuda que não foi pedida',
      body: `O lance que todo mundo comenta: ${low(d.what)}. O ${d.rival} chiou, e perguntaram se você viu o que o juiz não viu.`,
      options: [
        ['Admitir que foi erro', 'Reputação +2; humor da torcida -2'],
        ['Dizer que foi normal', 'Humor da torcida +2; reputação -1'],
      ],
      data: d,
    }),
    apply: [
      (state) => { moveReputation(state, 2); moveMood(state, -2); return 'Você admitiu o erro. A imprensa elogiou, e o torcedor perguntou de que lado você está.'; },
      (state, d) => { moveMood(state, 2); moveReputation(state, -1); return `"Lance normal", você disse, sem piscar. O ${d.rival} recortou a frase e guardou.`; },
    ],
  },
  'juiz:expulsao': {
    valid: (state, d) => findPlayer(state, d.playerId)?.suspended > 0,
    build: (state, d) => {
      const p = findPlayer(state, d.playerId);
      if (!p || !(p.suspended > 0)) return null;
      const cost = appealCost(state);
      return {
        title: 'Vermelho sem motivo',
        body: `As imagens mostram que a expulsão de ${p.nick} foi exagero. O gancho é de ${plural(p.suspended, 'jogo', 'jogos')}, e o advogado acha que dá para derrubar.`,
        options: [
          ['Pedir a anulação', `Caixa -${brl(cost)}; metade de chance de ${p.nick} ficar livre`],
          ['Cumprir o gancho', `${p.nick} descansa: energia +10`],
        ],
        data: { ...d, cost0: cost },
      };
    },
    apply: [
      (state, d) => {
        const p = findPlayer(state, d.playerId);
        if (!p) return 'O jogador já não está no clube, e o pedido foi arquivado.';
        if (chance(weekStream(state, 'anulacao'), 0.5)) { p.suspended = 0; return `Cartão anulado: ${p.nick} está livre para jogar.`; }
        return `Pedido negado. ${p.nick} cumpre o gancho até o fim.`;
      },
      (state, d) => {
        const p = findPlayer(state, d.playerId);
        if (p) p.energy = clamp(p.energy + 10, 0, 100);
        return p ? `${p.nick} vai ver o jogo da arquibancada, com pipoca.` : 'O assunto morreu ali.';
      },
    ],
  },
};
const low = (text) => text.charAt(0).toLowerCase() + text.slice(1);
