// Base da imprensa: sorteio próprio, memória, escolha de frase sem repetir e efeitos que se explicam.
import { PLAYER_TEAM_ID } from './constants.js';
import { chance, createRng, random, weighted } from './rng.js';
import { clamp } from './util.js';
import { teamById } from './league.js';
import { findPlayer, realSquad } from './lineup.js';
import { addMemo, leadership } from './social.js';
import { has } from './players.js';
import { CROWD, FACE, FAN_SHARE, FEED_MAX, outletDef, PRESS } from './press-data.js';
import { TABLE_TALK } from './press-week-text.js';

// ---------- sorteio ----------
// Derivado da semente do save, da temporada e da rodada: nada aqui gasta state.rng, e abrir uma tela não muda nada.
export const stream = (state, topic) => createRng(`${state.sim?.seed ?? 'antigo'}:imprensa:${topic}`);
export const weekStream = (state, topic) => stream(state, `${topic}:${state.season.number}:${state.season.round}`);

const SAID_MAX = 30;   // teto da memória de frases por bloco: nenhum bloco de títulos passa disto

export const memoOf = (state) => state.sim.press;
export const pressOf = (state) => state.press;
export const freshId = (state, prefix) => `${prefix}${memoOf(state).nextId++}`;   // contador próprio: não mexe nos ids do resto do jogo
export const now = (state) => state.sim.week ?? 0;

// ---------- texto ----------
// O nome do clube como a imprensa fala: sem a sigla no fim. Todo clube do jogo pede "o" (tests/names.test.mjs garante).
export const plain = (name) => { const short = name.replace(/ (FC|EC|SC|AC|F\.C\.)$/i, ''); return short.length >= 3 ? short : name; };
export const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const low = (text) => text.charAt(0).toLowerCase() + text.slice(1);
export const listText = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1)}` : list[0] ?? '');
const WORDS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
export const inWords = (n, feminine = false) => (feminine && n === 1 ? 'uma' : feminine && n === 2 ? 'duas' : WORDS[n] ?? String(n));
export const grade = (n) => String(n).replace('.', ',');

// Marcador sem valor fica visível: os testes procuram chave aberta no texto.
export const render = (text, vars) => text.replace(/\{(\w+)\}/g, (whole, key) => (vars[key] === undefined || vars[key] === null ? whole : String(vars[key])));

/* Uma frase do bloco que caiba nos fatos e não tenha saído há pouco. pool: textos soltos ou [condição, texto].
   key: nome do bloco na memória de frases usadas. Um sorteio só. */
export function say(state, rng, key, pool, facts) {
  const said = memoOf(state).said;
  const recent = said[key] ?? [];
  const fits = [];
  pool.forEach((item, i) => { if (typeof item === 'string' || item[0](facts)) fits.push(i); });
  if (!fits.length) return '';
  const fresh = fits.filter((i) => !recent.includes(i));
  // Tudo que cabe já saiu: volta a frase usada há mais tempo.
  const list = fresh.length ? fresh : [recent.filter((i) => fits.includes(i)).at(-1) ?? fits[0]];
  const i = list[Math.floor(random(rng) * list.length)];
  said[key] = [i, ...recent.filter((x) => x !== i)].slice(0, Math.max(1, Math.min(SAID_MAX, pool.length - 1)));
  return render(typeof pool[i] === 'string' ? pool[i] : pool[i][1], facts);
}
export const hasLine = (pool, facts) => !!pool?.some((item) => typeof item === 'string' || item[0](facts));

// ---------- plateia ----------
const tidy = (n) => { const step = 10 ** Math.max(0, String(Math.round(n)).length - 2); return Math.max(1, Math.round(n / step) * step); };
/** Inscritos, ouvintes, leitores: alcance do veículo, porte da divisão e badalação do clube. Fixo para o mesmo momento do save. */
export function audienceOf(state, outlet) {
  const taste = 0.85 + random(stream(state, `plateia:${outlet.id}`)) * 0.3;
  const base = outletDef(outlet.id)?.fans ? state.club.fans * FAN_SHARE : CROWD[state.season.division] * outlet.reach;
  return tidy(base * (0.7 + state.press.hype / 130) * taste);
}
function viewsOf(state, story) {
  const outlet = outletById(state, story.outletId);
  if (!outlet) return 0;
  // Vídeo de extremo roda mais: festa e desastre dão clique.
  return tidy(audienceOf(state, outlet) * (0.18 + random(stream(state, `cliques:${story.id}`)) * 0.35) * (1 + Math.abs(story.mood) * 0.35) * (story.hot ? 1.5 : 1));
}

/* Conversa de estúdio em três falas, só para quem tem programa. text: a opinião de quem assina. */
export function studio(state, rng, outlet, text, mood, f) {
  const cast = FACE[outlet.id]?.cast;
  if (!cast) return null;
  const side = mood > 0 ? 'good' : mood < 0 ? 'bad' : 'even';
  const voice = ([name, role], words) => ({ name, role, text: words });
  return [voice(cast[0], say(state, rng, 'mesa:abre', TABLE_TALK.open, f)), { ...outlet.persona, text }, voice(cast[1], say(state, rng, `mesa:${side}`, TABLE_TALK[side], f))];
}

// ---------- matérias ----------
// story.round segue match.round: a rodada do último jogo (0 na primeira), e não a do próximo.
export function publish(state, story) {
  const { press, season } = state;
  const about = {};
  for (const key of ['playerId', 'teamId', 'topic']) if (story.about?.[key]) about[key] = story.about[key];
  const out = {
    id: freshId(state, 'n'), season: season.number, round: state.match ? state.match.round : Math.max(0, season.round - 1), outletId: story.outletId, kind: story.kind,
    title: story.title, text: story.text, mood: clamp(Math.round(story.mood ?? 0), -2, 2) + 0, about, hot: !!story.hot,
  };
  if (story.deck) out.deck = story.deck;
  if (story.lines) out.lines = story.lines;
  if (out.kind === 'video') out.views = viewsOf(state, out);
  press.feed.unshift(out);
  if (press.feed.length > FEED_MAX) press.feed.length = FEED_MAX;
  return out;
}

export const outletById = (state, id) => state.press.outlets.find((o) => o.id === id) ?? null;
// Um veículo que faça esse tipo de peça, puxando pelo alcance e evitando os que já falaram.
export function pickOutlet(state, rng, kind, { avoid = [], tone = null } = {}) {
  const able = state.press.outlets.filter((o) => outletDef(o.id)?.does.includes(kind));
  const pool = able.filter((o) => !avoid.includes(o.id) && (!tone || o.tone === tone));
  const list = pool.length ? pool : able.filter((o) => !avoid.includes(o.id));
  return list.length ? weighted(rng, list, (o) => 0.3 + o.reach) : able.length ? weighted(rng, able, (o) => 0.3 + o.reach) : null;
}

// ---------- efeitos ----------
/* Junta mudanças e devolve as frases que as explicam. Tudo que a imprensa mexe passa por aqui: nada de efeito escondido. */
export function effectLog(state) {
  const { club, press, board } = state;
  const out = [];
  const sums = new Map();       // o mesmo assunto mexido duas vezes aparece somado, no lugar da primeira vez
  const add = (label, delta, tail = '') => {
    if (!delta) return;
    const old = sums.get(label);
    const total = Math.round(((old?.total ?? 0) + delta) * 10) / 10;
    const text = `${label} ${total > 0 ? '+' : '-'}${grade(Math.abs(total))}${tail}`;
    const i = old ? out.indexOf(old.text) : -1;
    if (i >= 0) { if (total) out[i] = text; else out.splice(i, 1); } else if (total) out.push(text);
    sums.set(label, { total, text });
  };
  const move = (obj, key, n, label) => {
    const before = obj[key];
    obj[key] = clamp(Math.round(before + n), 0, 100);
    add(label, obj[key] - before);
  };
  return {
    list: out,
    note(text) { if (text && !out.includes(text)) out.push(text); },
    fans(n) { if (n) move(club, 'fansMood', n, 'Humor da torcida'); },
    pressure(n) { if (n) move(press, 'pressure', n, 'Pressão'); },
    hype(n) { if (n) move(press, 'hype', n, 'Badalação'); },
    board(n) { if (n && board) move(board, 'confidence', n, 'Confiança da diretoria'); },
    stance(outlet, n) {
      if (!outlet || !n) return;
      const before = outlet.stance;
      outlet.stance = clamp(Math.round(before + n), -100, 100) + 0;
      add(`Boa vontade: ${outlet.name}`, outlet.stance - before);
    },
    // Todos os veículos de uma vez, com uma frase só.
    stances(n, { except = null, text = 'Boa vontade da imprensa' } = {}) {
      let sum = 0;
      const list = press.outlets.filter((o) => o.id !== except);
      for (const o of list) { const before = o.stance; o.stance = clamp(Math.round(before + n), -100, 100) + 0; sum += o.stance - before; }
      const mean = list.length ? Math.round(sum / list.length) : 0;
      add(text, mean);
    },
    // Lembrança que pesa na moral por algumas semanas (social.js) e aparece em playerMood.
    memo(player, text, delta, weeks) {
      if (!player || Math.abs(delta) < 1) return;
      const before = player.morale;
      addMemo(player, text, delta, weeks);
      add(`Moral de ${player.nick}`, player.morale - before);
    },
    // Grupo: cada personalidade ouve de um jeito. Mexe pouco e na hora, sem gastar as lembranças de ninguém.
    squad(byTrait, { calm = false } = {}) {
      const players = realSquad(state);
      const hold = calm ? 1 - 0.5 * leadership(state) : 1;
      let sum = 0;
      for (const p of players) {
        const n = byTrait(p);
        const before = p.morale;
        p.morale = clamp(Math.round(p.morale + (n < 0 ? n * hold : n)), 0, 100);
        sum += p.morale - before;
      }
      const mean = players.length ? Math.round((sum / players.length) * 10) / 10 : 0;
      if (Math.abs(mean) >= 0.3) add('Moral do elenco', mean, ' em média');
      return mean;
    },
  };
}

export const is = (player, ...traits) => traits.some((t) => has(player, t));
export const mine = (state) => teamById(state, PLAYER_TEAM_ID);
export const force = (t) => (t.atk + t.mid + t.def) / 3;
export const captainOf = (state) => findPlayer(state, state.lineup.captainId);
export const roll = chance;
export const homeStance = (tone) => PRESS.stance.home[tone] ?? 0;
