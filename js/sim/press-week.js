// A semana da imprensa: o que mudou no clube desde o último fechamento e as matérias de opinião e de bastidor.
import { COACH_PROFILES } from './constants.js';
import { chance, weighted } from './rng.js';
import { brl, totalWages } from './util.js';
import { leagueTable, recentForm, teamById } from './league.js';
import { realSquad, findPlayer } from './lineup.js';
import { listBuildings } from './buildings.js';
import { refPrice } from './economy.js';
import { playerMood, worstRift } from './social.js';
import { inWords, listText, low, memoOf, pickOutlet, plain, publish, say, studio } from './press-core.js';
import { clubFacts } from './press-facts.js';
import { FLOW } from './press-data.js';
import { BACKSTAGE, OPINIONS, PIECES } from './press-week-text.js';
import { posName } from './press-rumors.js';
import { voice } from './press-match.js';

// ---------- retrato do clube ----------
// A imprensa compara o clube de hoje com o da semana passada: assim vê contratação, venda, renovação, patrocínio e obra sem ninguém avisar.
export function snapshot(state) {
  return {
    ids: Object.fromEntries(realSquad(state).map((p) => [p.id, [p.nick, p.ovr, p.contract?.seasons ?? 1]])),
    master: state.sponsors?.slots?.master?.brand?.name ?? null,
    levels: Object.fromEntries(Object.entries(state.buildings).map(([id, b]) => [id, b.level])),
  };
}

export function readChanges(state) {
  const old = memoOf(state).seen;
  const squad = realSquad(state);
  const here = new Set(squad.map((p) => p.id));
  return {
    in: squad.filter((p) => !old.ids[p.id] && !p.youth),
    out: Object.entries(old.ids).filter(([id]) => !here.has(id)).map(([id, [nick, ovr]]) => ({ id, nick, ovr })),
    renewed: squad.filter((p) => old.ids[p.id] && (p.contract?.seasons ?? 1) > old.ids[p.id][2]),
    master: snapshot(state).master !== old.master ? snapshot(state).master : null,
    built: Object.entries(state.buildings).filter(([id, b]) => b.level > (old.levels[id] ?? 0)).map(([id]) => id),
  };
}

// ---------- fatos da semana ----------
const weeks = (n) => (n === 1 ? 'uma semana' : `${inWords(n, true)} semanas`);
const rounds = (n) => (n === 1 ? 'uma rodada' : `${inWords(n, true)} rodadas`);
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const best = (list, by = (p) => p.ovr) => list.reduce((a, b) => (!a || by(b) > by(a) ? b : a), null);

export function weekFacts(state, changes) {
  const f = clubFacts(state);
  const squad = realSquad(state);
  const eleven = state.lineup.starters.map((id) => findPlayer(state, id)).filter(Boolean);
  const level = mean(eleven.map((p) => p.ovr));
  const set = (key, player, extra = {}) => { f[key] = player?.nick ?? ''; f[`${key}Id`] = player?.id ?? null; if (player) Object.assign(f, extra); };
  const important = squad.filter((p) => p.ovr >= level - 4);

  const sad = important.filter((p) => p.morale < 40).sort((a, b) => a.morale - b.morale)[0];
  set('triste', sad, sad && { tristeMotivo: playerMood(state, sad.id).reasons.find((r) => r.delta < 0)?.text ?? 'O motivo, ninguém conta' });
  const rift = worstRift(state);
  f.rachaA = rift?.a.nick ?? '';
  f.rachaB = rift?.b.nick ?? '';
  set('contrato', best(important.filter((p) => p.contract.seasons <= 1 && !p.loan)));
  set('renovou', best(changes.renewed));
  const kid = best(squad.filter((p) => p.age <= 20 && p.pot - p.ovr >= 6), (p) => p.pot);
  set('promessa', kid, { promessaIdade: kid?.age });
  const top = best(squad, (p) => p.goals);
  set('artilheiro', top);
  f.golsArt = top?.goals ?? 0;
  const hurt = best(important.filter((p) => p.injuredWeeks >= 2));
  set('lesao', hurt, { lesaoTempo: rounds(hurt?.injuredWeeks ?? 0) });
  set('volta', best(important.filter((p) => p.injuredWeeks === 1)));
  set('suspenso', best(important.filter((p) => p.suspended > 0)));
  set('pendurado', best(eleven.filter((p) => p.yellows >= 2)));

  const { history } = state.finance;
  const week = history[0];
  const came = changes.in;
  const star = best(came);
  // Preço só quando a conta da semana é de um jogador só: a imprensa não chuta valor.
  set('chegou', came.length && came.length < 3 ? star : null, star && {
    chegouPos: posName(star.pos), chegouIdade: star.age, chegouBom: star.ovr >= level - 1, chegouPreco: came.length === 1 && week?.expense.signings ? brl(week.expense.signings) : '',
  });
  Object.assign(f, { chegaram: came.length, chegaramN: inWords(came.length), chegaramNomes: listText(came.slice(0, 5).map((p) => p.nick)) });
  const gone = best(changes.out);
  Object.assign(f, { saiu: gone?.nick ?? '', saiuBom: !!gone && gone.ovr >= level - 1, saiuPreco: changes.out.length === 1 && week?.income.sales ? brl(week.income.sales) : '' });
  const bid = state.offers.find((o) => findPlayer(state, o.playerId));
  set('mesa', bid ? findPlayer(state, bid.playerId) : null, bid && { mesaClube: plain(bid.fromName), mesaPreco: brl(bid.price) });

  const works = listBuildings(state);
  const site = works.find((b) => b.buildWeeksLeft > 0);
  Object.assign(f, { obra: site?.name ?? '', obraMin: low(site?.name ?? ''), obraTempo: weeks(site?.buildWeeksLeft ?? 0), FaltaObra: site?.buildWeeksLeft === 1 ? 'Falta uma semana' : `Faltam ${weeks(site?.buildWeeksLeft ?? 0)}` });
  const done = works.find((b) => changes.built.includes(b.id));
  Object.assign(f, { pronta: done?.name ?? '', prontaMin: done ? low(done.name) + (done.levelName && done.levelName !== done.name ? `, agora ${low(done.levelName)}` : '') : '' });
  Object.assign(f, {
    master: changes.master ?? '', semMaster: !!state.sponsors && !state.sponsors.slots?.master,
    treino: state.training.intensity, energia: mean(eleven.map((p) => p.energy)), idade: mean(eleven.map((p) => p.age)), idadeN: Math.floor(mean(eleven.map((p) => p.age))),
    moral: mean(squad.map((p) => p.morale)), precoRel: state.club.ticketPrice / refPrice(state), cofre: state.club.money > totalWages(state) * 30,
    relacao: state.supporters?.relation ?? 55,
  });
  if (f.next) {
    const rival = teamById(state, f.nextId);
    const form = recentForm(state, rival.id, 3);
    const w = form.filter((r) => r === 'W').length;
    const l = form.filter((r) => r === 'L').length;
    f.rivalPos = `${leagueTable(state).find((r) => r.teamId === rival.id).pos}º`;
    f.perfil = (COACH_PROFILES.find((p) => p.id === rival.coach?.profile)?.name ?? 'pragmático').toLowerCase();
    f.rivalFase = form.length < 3 ? `O ${f.x} ainda busca o melhor time.` : w === 3 ? `O ${f.x} vem de três vitórias seguidas.` : l === 3 ? `O ${f.x} perdeu os três últimos jogos.` : w === 2 ? `O ${f.x} venceu dois dos três últimos jogos.` : `O ${f.x} alterna bons e maus resultados.`;
  }
  // Lei, crise, obra da prefeitura: assunto novo do mundo vivo, quando ele existir.
  const event = state.world?.active?.find((e) => e.started?.season === state.season.number && state.season.round - e.started.round <= 1);
  const facts = state.world?.facts?.season === state.season.number && state.world.facts.round === state.season.round - 1 ? state.world.facts : null;
  const court = facts?.court.find((c) => c.stage === 'sentenced' || c.stage === 'acquitted');
  const ref = facts?.referee;
  Object.assign(f, {
    mundo: event?.title ?? '', mundoTexto: event?.text ?? '', mundoFim: facts?.events.find((e) => e.phase === 'end')?.text ?? '',
    julgado: court?.stage ?? '', tribunal: court?.text ?? '', processos: state.discipline?.pending.filter((c) => c.stage === 'trial').length ?? 0,
    apito: ref?.name ?? '', apitoN: ref?.grade ?? 6, apitoG: String(ref?.grade ?? 6).replace('.', ','), apitoErros: ref?.errors.length ?? 0,
    festa: !!facts?.match.incidents.some((i) => i.side === (facts.match.isHome ? 'home' : 'away') && (i.kind === 'crowd:mosaic' || (i.kind === 'crowd:flares' && i.allowed))),
    fechado: state.discipline?.closedDoors ?? 0, gancho: state.discipline?.touchlineBan ?? 0,
  });
  return f;
}

// ---------- matérias ----------
// Assunto que acabou de sair descansa algumas semanas.
function topicOf(state, rng, list, f, urgent = []) {
  const memo = memoOf(state);
  const able = list.filter((t) => t.when(f));
  const hot = able.filter((t) => urgent.includes(t.id));
  const rested = able.filter((t) => !memo.topics.includes(t.id));
  const pool = hot.length ? hot : rested;
  if (!pool.length) return null;
  const t = weighted(rng, pool, (x) => (x.hot ? 3 : Math.abs(x.mood) + 0.6));
  memo.topics = [t.id, ...memo.topics.filter((x) => x !== t.id)].slice(0, 9);
  return t;
}

export function opinion(state, rng, f) {
  if (!chance(rng, FLOW.opinion[state.season.division])) return null;
  const outlet = pickOutlet(state, rng, 'opiniao');
  const t = outlet && topicOf(state, rng, OPINIONS, f);
  if (!t) return null;
  const tone = voice(outlet.tone);
  const own = t.titles[tone] && chance(rng, 0.65);
  // O mesmo assunto pesa diferente conforme quem escreve.
  const lean = tone === 'chapa' && t.mood < 0 ? 1 : tone === 'corneta' && t.mood > 0 ? -1 : 0;
  const text = say(state, rng, `op:${t.id}`, t.texts, f);
  return publish(state, {
    outletId: outlet.id, kind: 'opiniao', title: say(state, rng, `op:${t.id}:${own ? tone : 'any'}`, own ? t.titles[tone] : t.titles.any, f), text,
    lines: studio(state, rng, outlet, text, t.mood + lean, f), mood: t.mood + lean, hot: !!t.hot, about: { playerId: t.player ? f[t.player] : null, topic: t.id },
  });
}

// O que acabou de acontecer passa na frente e sai com certeza.
const NEWS = ['chegadas', 'chegada', 'saida', 'obraPronta', 'masterNovo', 'mesa', 'sentenca', 'absolvido', 'mundoFim'];
export function backstage(state, rng, f, changes) {
  const news = changes.in.length || changes.out.length || changes.built.length || changes.master || f.mesa || f.julgado || f.mundoFim;
  if (!chance(rng, news ? 0.9 : FLOW.backstage[state.season.division])) return null;
  const outlet = pickOutlet(state, rng, 'bastidor');
  const t = outlet && topicOf(state, rng, BACKSTAGE, f, NEWS.filter((id) => id !== 'mesa' || !memoOf(state).topics.includes('mesa')));
  if (!t) return null;
  return publish(state, {
    outletId: outlet.id, kind: 'bastidor', title: say(state, rng, `bast:${t.id}`, t.titles, f), text: say(state, rng, `bast:${t.id}:texto`, t.texts, f),
    mood: t.mood, hot: !!t.hot, about: { playerId: t.player ? f[t.player] : null, topic: t.id },
  });
}

export function pieceBy(state, rng, key, kind, vars, story = {}) {
  const outlet = pickOutlet(state, rng, kind);
  if (!outlet) return null;
  return publish(state, { outletId: outlet.id, kind, title: say(state, rng, key, PIECES[key].titles, vars), text: say(state, rng, `${key}:texto`, PIECES[key].texts, vars), mood: 0, about: { topic: key }, ...story });
}

/* Palavra dada e o que veio depois: vendeu quem "ficava", trouxe quem confirmou, contratou quem negou. */
export function checkWords(state, changes, log, rng, f) {
  const memo = memoOf(state);
  for (const { id, nick } of changes.out) {
    const word = memo.words.find((w) => w.playerId === id);
    if (!word) continue;
    memo.words = memo.words.filter((w) => w !== word);
    log.fans(-2);
    log.stances(-5);
    pieceBy(state, rng, 'negou', 'bastidor', { ...f, b: nick }, { mood: -2, hot: true });
  }
  for (const p of changes.in) {
    if (memo.want?.playerId === p.id) {
      if (memo.want.said === 'confirm') { log.fans(2); log.note(`${p.nick} veio, como você tinha dito`); }
      else { log.stances(-3); log.note(`Você negou o interesse em ${p.nick} e contratou`); }
      memo.want = null;
    }
    const rumor = state.press.rumors.find((r) => r.kind === 'in' && r.playerId === p.id);
    if (rumor) {
      state.press.rumors = state.press.rumors.filter((r) => r !== rumor);
      publish(state, { outletId: rumor.outletId, kind: 'bastidor', title: say(state, rng, 'furo', PIECES.furo.titles, { ...f, b: p.nick }), text: say(state, rng, 'furo:texto', PIECES.furo.texts, { ...f, b: p.nick }), mood: 1, about: { playerId: p.id, topic: 'furo' } });
    }
  }
}
