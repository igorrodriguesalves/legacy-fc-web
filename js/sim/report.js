// O auxiliar: resume o que pede atenção, em ordem de gravidade.
import { LIFE, MATCH } from './constants.js';
import { has } from './players.js';
import { chemistry, FRIEND, relation } from './bonds.js';
import { clique, EXPECTED, worstRift } from './social.js';
import { fatigue, findPlayer, isAvailable, realSquad } from './lineup.js';
import { tacticFit } from './tactics.js';
import { masterAlert } from './commercial.js';
import { cardState, energyBand } from './swaps.js';
import { suspensions } from './bans.js';
import { fightRisk } from './fights.js';

export function injuryRisk(state, p) {
  let r = (100 - p.energy) / 100 + (p.age >= 32 ? 0.12 : 0) + (p.sharpness < 45 ? 0.1 : 0);
  if (state.training.intensity === 'hard') r += 0.12;
  if (state.training.intensity === 'light') r -= 0.06;
  if (has(p, 'professional')) r -= 0.05;
  return r - 0.04 * state.buildings.medical.level;
}

export function playerFitness(state, id) {
  const p = findPlayer(state, id);
  if (!p) return null;
  const r = injuryRisk(state, p);
  const risk = r >= 0.5 ? 'alto' : r >= 0.3 ? 'médio' : 'baixo';
  let text;
  if (p.injuredWeeks > 0) text = `Lesionado: volta em ${p.injuredWeeks} ${p.injuredWeeks === 1 ? 'rodada' : 'rodadas'}.`;
  else if (p.energy < LIFE.exhausted) text = 'Exausto. Precisa parar.';
  else if (p.energy < 50) text = 'No limite: vai cair cedo no jogo. Melhor poupar.';
  else if (p.energy < 68) text = 'Cansado: aguenta um tempo, sofre no fim.';
  else if (p.sharpness < 45) text = 'Descansado, mas sem ritmo de jogo.';
  else if (p.sharpness >= 85 && p.energy >= 80) text = 'Voando: descansado e no ritmo.';
  else text = 'Pronto para jogar.';
  const cost = Math.round(fatigue(p.energy));
  if (!p.injuredWeeks && cost >= 2) text += ` Hoje rende ${cost} pontos a menos.`;
  return { energy: p.energy, energyBand: energyBand(p), sharpness: p.sharpness, risk, text, ...cardState(state, p) };
}

const list = (players, n = 3) => {
  const names = players.slice(0, n).map((p) => p.nick);
  const more = players.length - names.length;
  return more > 0 ? `${names.join(', ')} e mais ${more}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0];
};

export function squadReport(state) {
  const out = [];
  // kind diz o assunto e playerIds de quem se fala, para o botão do recado agir sem ler a frase. playerId: quando é de um só.
  const add = (kind, severity, text, players = [], playerId = players.length === 1 ? players[0].id : undefined) => out.push({ kind, severity, text, playerIds: players.map((p) => p.id), ...(playerId ? { playerId } : {}) });
  const squad = realSquad(state);
  const starters = state.lineup.starters.map((id) => findPlayer(state, id)).filter(Boolean);
  const { round, totalRounds, over } = state.season;

  for (const p of starters) {
    if (p.injuredWeeks > 0) add('injured', 'bad', `${p.nick} está lesionado e segue na escalação.`, [p]);
    else if (p.suspended > 0) add('suspended', 'bad', `${p.nick} está suspenso e segue na escalação.`, [p]);
  }
  const vacant = masterAlert(state);
  if (vacant) add('sponsor', 'warn', vacant);
  const angry = squad.filter((p) => p.morale < 28).sort((a, b) => a.morale - b.morale);
  for (const p of angry.slice(0, 2)) add('angry', 'bad', `${p.nick} está revoltado. Converse antes que contamine o grupo.`, [p]);
  const dead = starters.filter((p) => isAvailable(p) && p.energy < 50).sort((a, b) => a.energy - b.energy);
  if (dead.length) add('spent', dead.length >= 3 || dead[0].energy < 35 ? 'bad' : 'warn', `${list(dead)} no limite físico. Hora de rodar o elenco.`, dead);

  const expiring = squad.filter((p) => p.contract.seasons <= 1 && !p.loan);
  const stars = expiring.filter((p) => ['key', 'starter'].includes(p.role) || (p.age <= 22 && p.pot >= p.ovr + 8)).sort((a, b) => b.value - a.value);
  if (stars.length && !over) add('contract', round > totalRounds * 0.6 ? 'bad' : 'warn', `Contrato no fim: ${list(stars)}. Sem renovar, ${stars.length === 1 ? 'sai' : 'saem'} de graça.`, stars);
  const others = expiring.filter((p) => !stars.includes(p));
  if (others.length && !over && round > totalRounds * 0.4) add('contractBench', 'info', `Reservas com contrato no fim: ${list(others)}.`, others);

  const group = clique(state);
  if (group) add('clique', 'warn', `Panelinha: ${list(group.members)} fecharam entre si, e ${group.head.nick} está de cara fechada.`, group.members, group.head.id);
  const rift = worstRift(state, starters);
  if (rift) add('rift', 'warn', `${rift.a.nick} e ${rift.b.nick} não se bicam e jogam juntos.`, [rift.a, rift.b], rift.a.id);

  const cap = findPlayer(state, state.lineup.captainId);
  if (!cap) add('noCaptain', 'warn', 'O time está sem capitão.');
  else if (!state.lineup.starters.includes(cap.id)) add('captainOut', 'warn', `O capitão ${cap.nick} está fora do time titular.`, [cap]);

  const promised = squad.filter((p) => p.promise && isAvailable(p));
  for (const p of promised) add('promise', 'warn', `Você prometeu chance a ${p.nick}: ${left(Math.max(1, p.promise.week - state.sim.week))} para cumprir.`, [p]);
  const idle = squad.filter((p) => isAvailable(p) && !p.promise && p.share !== null && p.share < EXPECTED[p.role] - 0.25 && p.morale < 50);
  if (idle.length) add('minutes', 'warn', `${list(idle)} ${idle.length === 1 ? 'joga' : 'jogam'} menos do que foi combinado.`, idle);
  const sulky = squad.filter((p) => p.morale >= 28 && p.morale < 42 && !idle.includes(p) && p !== group?.head);
  if (sulky.length) add('unhappy', 'warn', `${list(sulky)} ${sulky.length === 1 ? 'anda insatisfeito' : 'andam insatisfeitos'}.`, sulky);

  const tired = starters.filter((p) => isAvailable(p) && p.energy >= 50 && p.energy < 65);
  if (tired.length) add('tired', 'info', `${list(tired)} ${tired.length === 1 ? 'chega cansado' : 'chegam cansados'} ao próximo jogo.`, tired);
  const edge = starters.filter((p) => p.yellows === LIFE.yellowsToBan - 1);
  if (edge.length) add('oneFromBan', 'info', `${edge.length === 1 ? 'Pendurado' : 'Pendurados'}: ${list(edge)}. Mais um amarelo e ${edge.length === 1 ? 'fica' : 'ficam'} fora.`, edge);
  const out2 = squad.filter((p) => p.suspended > 0 && !starters.includes(p));
  if (out2.length) add('banned', 'info', `${out2.length === 1 ? 'Suspenso' : 'Suspensos'} na próxima rodada: ${list(out2)}.`, out2);
  const waiting = suspensions(state).filter((x) => x.waiting > 0 && !x.games).map((x) => findPlayer(state, x.playerId));
  if (waiting.length) add('banned', 'info', `${list(waiting)} ainda ${waiting.length === 1 ? 'cumpre' : 'cumprem'} gancho da confusão, quando os outros voltarem.`, waiting);
  // Jogo com cara de briga e pavio curto entre os titulares: dá tempo de poupar.
  const heat = over ? null : fightRisk(state);
  if (heat?.hotheads.length && (heat.level === 'quente' || heat.level === 'fervendo')) {
    const wicks = heat.hotheads.map((x) => findPlayer(state, x.playerId));
    add('hot', 'info', `${heat.text} Banco para ${list(wicks, 2)} evita vermelho.`, wicks);
  }
  for (const o of state.offers) add('offer', 'info', `Proposta do ${o.fromName} por ${findPlayer(state, o.playerId)?.nick ?? 'um jogador seu'} espera resposta.`, [findPlayer(state, o.playerId)].filter(Boolean));

  const chem = chemistry(state);
  // Amigo longe de amigo: juntar os dois é o jeito mais rápido de entrosar o setor.
  const beside = new Set(chem.links.flatMap((l) => [`${l.a}|${l.b}`, `${l.b}|${l.a}`]));
  const apart = starters.flatMap((p, i) => starters.slice(i + 1).map((q) => [p, q])).find(([p, q]) => p.pos === q.pos && !beside.has(`${p.id}|${q.id}`) && relation(state, p, q) >= FRIEND + 8);
  if (apart) add('apart', 'info', `${apart[0].nick} e ${apart[1].nick} são amigos e jogam longe um do outro. Lado a lado, eles se entrosam mais rápido.`, apart, apart[0].id);
  if (chem.overall < 45) add('chemistry', 'warn', 'O time titular quase não se conhece. Repita a escalação por algumas rodadas.');
  if (state.training.intensity === 'hard' && squad.filter((p) => p.energy < 65).length >= 5) add('training', 'warn', 'O treino forte está pesando: tem gente demais cansada.');
  if (tacticFit(state).score < 42) add('tactics', 'info', 'A tática atual não combina com os titulares.');
  const rusty = starters.filter((p) => isAvailable(p) && p.sharpness < 42);
  if (rusty.length) add('rusty', 'info', `Sem ritmo de jogo: ${list(rusty)}.`, rusty);
  const keepers = squad.filter((p) => p.pos === 'GK' && isAvailable(p));
  if (keepers.length < 1) add('noKeeper', 'bad', 'Nenhum goleiro disponível para o próximo jogo.');

  const rank = { bad: 0, warn: 1, info: 2 };
  return out.map((x, i) => [x, i]).sort((a, b) => rank[a[0].severity] - rank[b[0].severity] || a[1] - b[1]).map(([x]) => x);
}
const left = (n) => (n === 1 ? 'falta 1 rodada' : `faltam ${n} rodadas`);

// Por que o jogo terminou assim, em uma ou duas frases, pelos números da partida. null quando nada se destaca. Só leitura.
export function gameReading(match) {
  const me = match.isHome ? 0 : 1, it = 1 - me;
  const { shots, onTarget, possession } = match.stats, diff = match.score[me] - match.score[it];
  const more = shots[me] - shots[it], reds = (match.sim.reds ?? []).filter((r) => (match.sim.leave?.[r.id] ?? Infinity) <= MATCH.possessions * 0.78).length;      // expulso no fim, ou depois do apito, não explica o placar
  if (diff < 0) {
    if (reds) return reds === 1 ? 'Com um a menos, o jogo ficou grande demais para o time.' : 'Com tanta gente expulsa, não há tática que segure.';
    if (onTarget[it] - onTarget[me] >= 3) return `Foram ${onTarget[it]} chutes deles no gol contra ${onTarget[me] || 'nenhum'} dos nossos: a defesa deu espaço demais.`;
    if (more >= 3) return `Chutamos ${shots[me]} vezes contra ${shots[it]} e saímos sem nada. O jogo foi melhor que o placar.`;
    if (possession[me] <= 43) return `Eles ficaram com ${possession[it]}% da bola. Perdemos o jogo no meio-campo.`;
    return null;
  }
  if (diff === 0) {
    if (more >= 4) return `Chutamos ${shots[me]} vezes contra ${shots[it]}. Faltou capricho para sair com os três pontos.`;
    return more <= -4 ? `Eles chutaram ${shots[it]} vezes contra ${shots[me]}. Esse ponto saiu no suor.` : null;
  }
  return more <= -4 ? `Vencemos, mas eles chutaram ${shots[it]} vezes contra ${shots[me]}. A sorte não joga toda semana.` : null;
}
