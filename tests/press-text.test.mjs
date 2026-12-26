import test from 'node:test';
import assert from 'node:assert/strict';
import * as text from '../js/sim/press-text.js';
import * as week from '../js/sim/press-week-text.js';
import { REACTIONS, SKIPPED, TONES, TOPICS, WORN } from '../js/sim/press-talk.js';
import { FACE, OUTLETS, PLATFORM } from '../js/sim/press-data.js';
import { pressFeed } from '../js/sim/press.js';
import { snapshot, weekFacts } from '../js/sim/press-week.js';
import { roomFacts } from '../js/sim/press-room.js';
import { clubAt, playRound } from './press-harness.mjs';

// Todo texto escrito à mão, com o caminho até ele.
const lines = [];
(function walk(node, path) {
  if (typeof node === 'string') { if (!/\.(id|player|kind)$|^TOPICS.*\.(moment)$/.test(path)) lines.push([path, node]); } else if (Array.isArray(node)) node.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
})({ ...text, ...week, REACTIONS, SKIPPED, TONES, WORN, TOPICS: TOPICS.map((t) => ({ asks: t.asks, answers: t.answers.map(([, label, quotes]) => ({ label, quotes })) })), OUTLETS: OUTLETS.map((o) => [o.name, o.persona.name, o.persona.role]), FACE }, '');

const titles = [
  ...Object.values(text.HEADS).flatMap((b) => Object.values(b).flat()), ...Object.values(text.CHRON_TITLES).flat(), ...Object.values(text.VIDEOS).flat(), ...Object.values(text.NOTES_STORY.titles).flat(),
  ...week.OPINIONS.flatMap((o) => Object.values(o.titles).flat()), ...week.BACKSTAGE.flatMap((o) => o.titles), ...Object.values(week.RUMORS).flatMap((o) => Object.values(o.titles).flat()), ...Object.values(week.PIECES).flatMap((o) => o.titles ?? []),
].map((x) => (Array.isArray(x) ? x[1] : x));

test('texto: há variedade, e nenhuma frase se repete', () => {
  assert.ok(lines.length > 1400, `${lines.length} frases`);
  assert.deepEqual(titles.filter((x, i) => titles.indexOf(x) !== i), []);
  for (const tag of ['W', 'D', 'L']) for (const tone of ['any', 'serio', 'popular', 'corneta', 'chapa']) assert.ok(text.HEADS[tag][tone].length >= 3, `${tag}.${tone}`);
});

test('texto: português do Brasil, sem palavrão, emoji, grito em série nem marcador solto', () => {
  const portugal = /\b(equipa|golos?|guarda-redes|relvado|balneário|adeptos?|camisola|bancada|jornada|fora de jogo|grande penalidade|ecrã|desporto|telemóvel|autocarro|treinador-adjunto)\b/i;
  const rude = /\b(merda|porra|caralho|puta|cacete|bosta|cu|foda|desgraçad[oa])\b/i;
  for (const [path, x] of lines) {
    assert.doesNotMatch(x, portugal, path);
    assert.doesNotMatch(x, rude, path);
    assert.doesNotMatch(x, /!!|!.*!.*!.*!|\?\?|\s{2}|^\s|\s$|\s[,.;:!?]|\p{Extended_Pictographic}|—/u, `${path}: ${x}`);
    assert.equal((x.match(/"/g) ?? []).length % 2, 0, x);
    assert.equal(x, x.normalize('NFC'), path);
    // O sexo de quem joga e de quem treina não é da conta da frase; e clube sempre pede "o".
    assert.doesNotMatch(x, /\b(o|do|no|ao|pelo|um) \{(star|flop|artilheiro|promessa|b|p|triste|autor|goleiro|chegou|saiu)\}/i, x);
    assert.doesNotMatch(x, /\b(a|da|na|à|pela) \{(t|r|x)\}/, x);
  }
});

test('nomes: nenhum veículo, programa ou plataforma de verdade', () => {
  const real = ['globo', 'sbt', 'band', 'record', 'redetv', 'espn', 'sportv', 'premiere', 'lance', 'placar', 'gazeta esportiva', 'folha', 'estadão', 'uol', 'terra', 'youtube', 'cazé', 'desimpedidos', 'jovem pan', 'itatiaia', 'cbn', 'tupi',
    'zero hora', 'trivela', 'ge', 'extra', 'tnt', 'dazn', 'twitch', 'tiktok', 'instagram', 'whatsapp', 'cultura', 'o dia', 'o povo', 'mesa redonda', 'bem, amigos'];
  const names = [PLATFORM, ...OUTLETS.map((o) => o.name)].map((x) => x.toLowerCase());
  for (const n of names) for (const r of real) { assert.notEqual(n, r); assert.notEqual(n.replace(/^(rádio|tv|rede|portal|canal|jornal|diário) /, ''), r); }
  // Decisão do dono: nada de grafia alterada de marca. Uma ou duas letras de distância já é imitação, sem exceção. Marca de duas palavras é comparada inteira, mais acima.
  const near = (x, y) => {
    let row = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i++) row = row.reduce((out, up, j) => [...out, j ? Math.min(up + 1, out[j - 1] + 1, row[j - 1] + (x[i - 1] !== y[j - 1])) : i], []);
    return row.at(-1);
  };
  const words = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/).filter((w) => w.length >= 4);
  for (const n of names) for (const w of words(n)) for (const r of real.filter((x) => !x.includes(' ')).flatMap(words)) assert.ok(near(w, r) > (Math.min(w.length, r.length) > 5 ? 2 : 1), `${n} parece ${r}`);
  for (const old of ['jovem pão', 'glóbulo', 'espênalti', 'uau', 'recorte', 'tutuba', 'apitaia', 'terrão', 'relance', 'bandeirinha', 'folha seca']) assert.ok(!names.some((n) => n.includes(old)), old);
  assert.equal(new Set(OUTLETS.map((o) => o.name)).size, OUTLETS.length);
  for (const [path, x] of lines) assert.doesNotMatch(x, /\b(globo|espn|sbt|youtube|instagram|whatsapp|twitter|tiktok|record)\b/i, path);
});

test('marcadores: toda chave existe nos fatos que a frase recebe', () => {
  const s = clubAt(4, 'chaves');
  for (let i = 0; i < 6; i++) playRound(s);
  const facts = { ...roomFacts(s), ...weekFacts(s, { in: s.squad.slice(0, 1), out: [], renewed: [], master: null, built: [] }) };
  const extra = ['starNote', 'flopNote', 'scored', 'saves', 'ga', 'b', 'bPos', 'bIdade', 'bPreco', 'alvo', 'veiculo', 'cota', 'horario', 'patrocinador', 'semanas', 'frase', 'p', 'persona',
    'tristeMotivo', 'promessaIdade', 'lesaoTempo', 'chegouPos', 'chegouIdade', 'chegouPreco', 'mesaClube', 'mesaPreco'];
  for (const [path, x] of lines) for (const [, key] of x.matchAll(/\{(\w+)\}/g)) assert.ok(key in facts || extra.includes(key), `${path}: {${key}} em "${x}"`);
  assert.ok(snapshot(s).ids);
});

test('tamanho: rótulo cabe no botão, manchete cabe na capa', () => {
  for (const t of TOPICS) for (const [, label] of t.answers) assert.ok(label.replace(/\{\w+\}/g, 'Marreta').length <= 30, label);
  const s = clubAt(5, 'capa');
  while (!s.season.over) {
    playRound(s);
    for (const x of pressFeed(s, { limit: 9 })) { assert.ok(x.title.length <= 95, `${x.title.length}: ${x.title}`); assert.ok(x.text.length <= 760, `${x.text.length}: ${x.text}`); }
  }
});

test('leitura de uma temporada: título quase nunca volta, e nunca em rodada seguida', () => {
  for (const [d, seed] of [[0, 'l1'], [2, 'l2'], [5, 'l3']]) {
    const s = clubAt(d, seed);
    const seen = new Map();
    const ids = new Set();
    let total = 0;
    let again = 0;
    while (!s.season.over) {
      playRound(s);
      for (const x of pressFeed(s).filter((y) => !ids.has(y.id))) {
        ids.add(x.id);
        total += 1;
        const last = seen.get(x.title);
        if (last !== undefined) { again += 1; assert.ok(s.season.round - last > 1, `repetido em seguida: ${x.title}`); }
        seen.set(x.title, s.season.round);
      }
    }
    assert.ok(again / total < 0.1, `divisão ${d}: ${again} de ${total}`);
  }
});
