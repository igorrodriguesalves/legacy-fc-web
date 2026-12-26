// As matérias do jogo: manchete, crônica, notas e vídeo, cada uma no tom de quem assina.
import { chance, weighted } from './rng.js';
import { hasLine, pickOutlet, publish, say, studio } from './press-core.js';
import { goalsText } from './press-facts.js';
import { outletDef, FLOW } from './press-data.js';
import { CHRON_TITLES, CLOSERS, COLOR, DECKS, GRADE_NOTES, HEADS, NEXT, NOTES_STORY, OPENERS, RANT_FACTS, RANTS, STORM_DETAIL, TABLE, VIDEOS } from './press-text.js';

// Blocos sem tom próprio, na forma que line() lê.
const flat = (blocks) => Object.fromEntries(Object.entries(blocks).map(([k, any]) => [k, { any }]));
const [VIDEO_HEADS, CHRON_HEADS] = [flat(VIDEOS), flat(CHRON_TITLES)];

export const voice = (tone) => (tone === 'chapa-branca' ? 'chapa' : tone);

// ---------- de que ângulo contar ----------
/* As situações deste jogo, com o peso de cada uma. Um 3 a 0 pode ser goleada, clássico e fim de jejum ao mesmo tempo: cada veículo escolhe a sua. */
export function angles(f, stance = 0) {
  const out = { [f.result]: 1.6 };
  const add = (key, when, weight) => { if (when) out[key] = weight; };
  if (f.result === 'W') {
    add('W:big', f.diff >= 3, 6);
    add('W:late', f.late && f.winOurs, 4);
    add('W:back', f.back, 4);
    add('W:derby', f.derby, 5);
    add('W:dog', f.dog, 3.5);
    add('W:flat', f.diff === 1 && f.shotsR >= f.shots && !f.dog && !f.derby, stance < -25 ? 6 : 1.6);
    add('W:run', f.wins >= 3, 2.5);
    add('W:end', f.ended >= 3, 4.5);
    add('W:lead', f.lead && f.climbed && f.played >= 3, 4);
    add('W:hat', !!f.hat, 5);
    add('W:ten', f.reds.length === 1, 2.5);
  } else if (f.result === 'D') {
    add('D:nil', f.gf === 0, 4);
    add('D:saved', f.saved, 3);
    add('D:lost', f.lost, 3);
    add('D:good', f.dog, 3);
    add('D:bad', f.fav, 3);
    add('D:derby', f.derby, 3.5);
  } else {
    add('L:big', f.diff <= -3, 6);
    add('L:late', f.late && !f.winOurs && f.diff === -1, 4);
    add('L:blown', f.blown, 4);
    add('L:derby', f.derby, 5);
    add('L:shame', f.fav && f.diff > -3, 3.5);
    add('L:kind', f.dog && f.diff === -1, stance > 20 ? 6 : 3);
    add('L:run', f.losses >= 3, 4);
    add('L:down', f.down && f.fell && f.share >= 0.25, 3.5);
    add('L:ten', f.reds.length === 1, 2.5);
  }
  add('ref:against', f.swing < 0 && f.diff <= 0, 4);
  add('ref:for', f.swing > 0 && f.diff >= 0 && f.diff <= 1, 3);
  add('brawl', f.brawl, 4);
  add('fight', f.fight && !f.storm, 3.2);
  add('storm', f.storm, f.stormBig ? 14 : 9);
  add('closed', f.closed, 3);
  return out;
}

const pools = (block, tone) => [[tone, block?.[tone]], ['any', block?.any]];
// Escolhe a situação e depois a frase: na voz do veículo na maioria das vezes, neutra no resto.
function line(state, rng, name, blocks, f, outlet, taken = [], own = 0.68) {
  const tone = voice(outlet.tone);
  const weights = angles(f, outlet.stance);
  const usable = Object.keys(weights).filter((k) => pools(blocks[k], tone).some(([, p]) => hasLine(p, f)));
  if (!usable.length) return null;
  const free = usable.filter((k) => !taken.includes(k));
  const tag = weighted(rng, free.length ? free : usable, (k) => weights[k]);
  taken.push(tag);
  const [mine, any] = pools(blocks[tag], tone);
  const first = chance(rng, own) ? mine : any;
  const [key, pool] = hasLine(first[1], f) ? first : first === mine ? any : mine;
  return { tag, text: say(state, rng, `${name}:${tag}:${key}`, pool, f) };
}

// Leitura do mesmo resultado: quem gosta do clube vê o copo cheio, quem não gosta vê o vazio.
function moodOf(f, tag, stance) {
  const base = tag === 'W:big' ? 2 : tag === 'L:big' ? -2 : tag === 'W:flat' || tag === 'L:kind' || tag === 'ref:against' || tag === 'ref:for' ? 0 : tag === 'brawl' ? -2 : tag === 'storm' ? -1
    : f.result === 'W' ? (f.derby ? 2 : 1) : f.result === 'L' ? (f.derby || f.losses >= 3 ? -2 : -1) : tag === 'D:lost' || tag === 'D:bad' ? -1 : tag === 'D:saved' || tag === 'D:good' ? 1 : f.lost || f.fav ? -1 : f.dog || f.saved ? 1 : 0;
  const lean = stance >= 40 ? 1 : stance <= -40 ? -1 : 0;
  if (f.result === 'W') return Math.max(0, base + lean);
  if (f.result === 'L') return Math.min(0, base + lean);
  return base + lean;
}

const tableLine = (state, rng, f) => {
  if (f.played < 2) return '';
  const key = f.lead ? 'lead' : f.down && f.share >= 0.25 ? 'zone' : f.climbed ? 'up' : f.fell ? 'down' : 'same';
  return say(state, rng, `tabela:${key}`, TABLE[key], f);
};
const nextLine = (state, rng, f) => (f.next ? say(state, rng, 'proximo', NEXT, f) : '');
const paragraph = (...parts) => parts.filter(Boolean).join(' ');
const aboutOf = (f, tag) => {
  const about = { teamId: f.rivalId, topic: tag };
  if (tag === 'W:hat') about.playerId = f.goals.find((g) => g.ours && g.name === f.hat)?.playerId ?? null;
  return about;
};

export function noteFor(state, rng, row, f) {
  const facts = { ...row, saves: f.saves, ga: f.ga };
  const N = GRADE_NOTES;
  const level = row.grade >= 7 ? 'top' : row.grade >= 5.5 ? 'ok' : 'bad';
  const [key, pool] = row.storm ? ['storm', N.storm] : row.red ? ['red', N.red] : row.penalty ? ['penalty', N.penalty] : row.hurt ? ['hurt', N.hurt]
    : row.scored ? [`scorer:${level}`, N.scorer[level]]
      : row.kid && row.grade >= 6.5 ? ['kid', N.kid] : row.sub && row.minutes < 45 && level !== 'bad' ? ['sub', N.sub]
        : row.pos === 'GK' ? [`gk:${level}`, N.gk[level]] : [`${row.pos}:${level}`, N[row.pos][level]];
  return say(state, rng, `nota:${key}`, pool, facts);
}

/* Publica as matérias do jogo e devolve { headline, ids, moods: [{ mood, outletId }] }. */
export function matchStories(state, f, rng) {
  const { division } = state.season;
  const taken = [];
  const signed = [];
  const ids = [];
  const moods = [];
  const hot = f.derby || !!f.decisive || Math.abs(f.diff) >= 3 || f.brawl || f.storm || f.swing !== 0;
  const post = (outlet, story) => {
    const s = publish(state, { outletId: outlet.id, hot, ...story });
    ids.push(s.id);
    moods.push({ mood: s.mood, outletId: outlet.id });
    return s;
  };

  // Vídeo primeiro no sorteio e último na conta: a ordem do feed é da mais nova para a mais velha, e a capa abre a lista.
  const queue = [];
  for (const o of state.press.outlets.filter((x) => outletDef(x.id)?.does.includes('video'))) {
    if (!chance(rng, FLOW.video[division] * (o.id === 'mureta' ? 1 : 0.8))) continue;
    const head = line(state, rng, 'video', VIDEO_HEADS, f, o);
    const text = paragraph(say(state, rng, `fala:${f.result}`, RANTS[f.result], f), say(state, rng, 'fala:fato', RANT_FACTS, f));
    queue.push(() => post(o, { kind: 'video', title: head.text, text, mood: moodOf(f, head.tag, o.stance), about: aboutOf(f, head.tag) }));
  }

  const paper = pickOutlet(state, rng, 'notas');
  if (paper && f.starId) {
    queue.push(() => post(paper, {
      kind: 'notas', title: say(state, rng, `notas:${f.result}`, NOTES_STORY.titles[f.result], f), text: say(state, rng, 'notas:texto', NOTES_STORY.text, f),
      mood: 0, hot: false, about: { playerId: f.starId, topic: 'notas' },
    }));
  }

  const cover = pickOutlet(state, rng, 'manchete');
  signed.push(cover.id);
  const second = chance(rng, FLOW.second[division]) ? pickOutlet(state, rng, 'manchete', { avoid: signed }) : null;
  if (second) signed.push(second.id);
  const writer = pickOutlet(state, rng, 'cronica', { avoid: signed });

  const front = (outlet) => {
    const head = line(state, rng, 'capa', HEADS, f, outlet, taken);
    // A linha fina vai à parte; o corpo leva a tabela e o que vem depois.
    const deck = say(state, rng, `fina:${f.result}`, DECKS[f.result], f);
    const text = paragraph(tableLine(state, rng, f), nextLine(state, rng, f)) || deck;
    return post(outlet, { kind: 'manchete', title: head.text, deck, text, mood: moodOf(f, head.tag, outlet.stance), about: aboutOf(f, head.tag) });
  };
  if (second && second !== cover) queue.push(() => front(second));
  if (writer && !signed.includes(writer.id)) {
    queue.push(() => {
      const head = line(state, rng, 'cronica', f.storm ? { storm: CHRON_HEADS.storm } : CHRON_HEADS, f, writer);
      const open = line(state, rng, 'abre', OPENERS, f, writer, [], 0.55);
      const detail = f.storm ? (open.tag === 'storm' ? 'placar' : 'apito') : 'tempero';
      const text = paragraph(open.text, open.tag === 'W:late' && f.goals.length === 1 ? '' : goalsText(f, rng), say(state, rng, detail, STORM_DETAIL[detail] || COLOR, f), chance(rng, 0.5) ? tableLine(state, rng, f) : say(state, rng, `fecha:${f.result}`, CLOSERS[f.result], f), chance(rng, 0.6) ? nextLine(state, rng, f) : '');
      const lines = writer.kind === 'radio' ? studio(state, rng, writer, open.text, moodOf(f, open.tag, writer.stance), f) : null;
      return post(writer, { kind: 'cronica', title: head.text, text, lines, mood: moodOf(f, open.tag, writer.stance), about: aboutOf(f, f.storm ? head.tag : open.tag) });
    });
  }
  let headline = '';
  queue.push(() => { headline = front(cover).title; });
  for (const go of queue) go();
  return { headline, ids: ids.reverse(), moods };
}

