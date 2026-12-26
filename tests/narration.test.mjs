import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { COUNT, KINDS, LINES, STANCE } from '../js/sim/narration.js';
import { fill } from '../js/sim/util.js';
import { gameReading } from '../js/sim/report.js';
import { start } from './helpers.mjs';

// Retrato do arquivo de antes das variações: um item por frase original, com o tipo de jogada e os marcadores.
// O número sorteado precisa continuar caindo na mesma jogada; por isso esta tabela não acompanha frase nova.
const BEFORE = {
  kickoff: [[null, 'h a'], [null, 'h a'], [null, 'h a']],
  goal: [['area-finish', 'p t'], ['header', 'p t'], ['long-shot', 'p'], ['rebound', 'p t'], ['round-keeper', 'p'], ['counter', 'p t'], ['cross-volley', 'p'], ['free-kick', 'p t']],
  penaltyGoal: [['penalty', 'p t'], ['penalty', 'p']],
  penaltySave: [['penalty', 't p g'], ['penalty', 'g p']],
  penaltyMiss: [['penalty-over', 't p'], ['penalty-post', 'p o']],
  save: [['power-shot', 'p g'], ['header', 'p g'], ['one-on-one', 'p g'], ['placed-corner', 'p g'], ['lob', 'p g'], ['power-shot', 'p g']],
  miss: [['mishit-wide', 'p'], ['long-shot-wide', 'p'], ['post', 'p t'], ['header-over', 'p'], ['blocked', 'p o'], ['side-net', 'p'], ['over', 't p']],
  foul: [['late', 'p'], ['shirt-pull', 'p'], ['tactical', 'p'], ['midfield-clash', 'p'], ['niggly', 'p']],
  yellow: [['slide', 'p'], ['dissent', 'p'], ['hard-foul', 'p'], ['tactical', 'p']],
  red: [['studs-up', 'p t'], ['dissent', 'p t']],
  secondYellow: [['second-yellow', 'p t']],
  injury: [['muscle', 'p'], ['ankle', 'p'], ['clash', 'p']],
  injurySub: [[null, ''], [null, 't']],
  injuryNoSub: [[null, 't']],
  injuryOther: [[null, 't'], [null, 't']],
  halftime: [[null, 'h s0 s1 a'], [null, 'h s0 s1 a']],
  fulltime: [[null, 'h s0 s1 a'], [null, 'h s0 s1 a']],
};
const BEFORE_STANCE = { defensive: ['t', 't', 't'], attacking: ['t', 't', 't'], balanced: ['t', 't'], tactic: ['t', 't'] };

const all = [...Object.entries(LINES), ...Object.entries(STANCE)].flatMap(([key, lines]) => lines.map((line) => ({ key, line })));
const markers = (line) => [...line.matchAll(/\{(\w*)\}/g)].map((m) => m[1]);
const sorted = (list) => [...new Set(list)].sort().join(' ');
const blocksOf = (lines, n) => Array.from({ length: n }, (_, i) => lines.slice((i * lines.length) / n, ((i + 1) * lines.length) / n));

test('narração: frases e tipos de jogada alinhados', () => {
  for (const [key, kinds] of Object.entries(KINDS)) {
    assert.equal(kinds.length, LINES[key].length, key);
    assert.ok(kinds.every((k) => typeof k === 'string' && k), key);
  }
  for (const [key, blocks] of Object.entries(BEFORE)) assert.equal(key in KINDS, blocks[0][0] !== null, key);
});

test('narração: blocos do mesmo tamanho, com os marcadores do lance original', () => {
  const least = { goal: 5, penaltyGoal: 5, save: 5, penaltySave: 5, kickoff: 4, halftime: 4, fulltime: 4 };
  const check = (key, lines, wanted) => {
    const k = lines.length / wanted.length;
    assert.ok(Number.isInteger(k) && k >= (least[key] ?? 4), `${key}: ${lines.length} frases em ${wanted.length} blocos`);
    blocksOf(lines, wanted.length).forEach((block, i) => {
      for (const line of block) assert.equal(sorted(markers(line)), sorted(wanted[i].split(' ').filter(Boolean)), line);
    });
  };
  for (const [key, blocks] of Object.entries(BEFORE)) check(key, LINES[key], blocks.map(([, m]) => m));
  for (const [key, blocks] of Object.entries(BEFORE_STANCE)) check(key, STANCE[key], blocks);
});

test('narração: o mesmo número sorteado cai na mesma jogada de antes', () => {
  const STEPS = 4294967296; // rng.js devolve múltiplos de 1/2³²
  for (const [key, kinds] of Object.entries(KINDS)) {
    const old = BEFORE[key];
    const edges = Array.from({ length: kinds.length + 1 }, (_, i) => Math.round((i * STEPS) / kinds.length));
    const draws = [...edges.flatMap((m) => [m - 1, m, m + 1]), ...Array.from({ length: 5000 }, (_, i) => (i * 2654435761) % STEPS)];
    for (const m of draws.filter((x) => x >= 0 && x < STEPS)) {
      const r = m / STEPS;
      const i = Math.floor(r * old.length);
      const j = Math.floor(r * kinds.length);
      assert.equal(kinds[j], old[i][0], `${key} em ${r}`);
      assert.equal(Math.floor((j * old.length) / kinds.length), i, `${key}: bloco trocado em ${r}`);
    }
  }
});

test('narração: nenhuma frase repetida', () => {
  const seen = new Map();
  for (const { key, line } of all) {
    const plain = line.toLowerCase().replace(/[^\p{L}{}\d ]/gu, '').replace(/\s+/g, ' ');
    assert.ok(!seen.has(plain), `${key} repete ${seen.get(plain)}: ${line}`);
    seen.set(plain, key);
  }
});

test('narração: cabe em duas linhas e soa bem em voz alta', () => {
  const club = 'Unidos do Morro Verde EC'; // 24 letras, o limite do nome na criação do clube
  const vars = { p: 'Pé de Ferro', g: 'Cícero Meireles', t: club, o: club, h: club, a: club, s0: 2, s1: 1, n: 'quatro', q: 'Pé de Vento' };
  const tails = new Set([...Object.keys(STANCE), 'injurySub', 'injuryNoSub', 'injuryOther']); // vão coladas no fim de outra frase, como as da lesão
  for (const { key, line } of all) {
    const text = fill(line, vars);
    assert.ok(text.length <= (tails.has(key) || key === 'injury' ? 70 : 90), `${text.length}: ${text}`);
    assert.match(line, /^(\p{Lu}|\{)/u, line);
    assert.match(line, /[.!?]$/, line);
    assert.doesNotMatch(line, /\s{2}|\s[.,!?;:]|[!?]{2}/, line);
    assert.ok((line.match(/!/g) ?? []).length <= 2, line);
    // Sem símbolo, número solto ou abreviação: a voz sintética lê o que está escrito.
    assert.match(line.replace(/\{\w+\}/g, ''), /^[\p{L}\s.,:!?-]*$/u, line);
    assert.doesNotMatch(line, /\sx\s/, line);
    assert.doesNotMatch(line, /\b(golo|equipa|guarda-redes|relvado|balneário|adeptos|camisola|bancada|fora de jogo|grande penalidade|desporto)\b/i, line);
  }
});

test('narração: funciona com clube de nome feminino e com goleiro sem nome', () => {
  for (const { line } of all) {
    assert.doesNotMatch(line, /(^|[^\p{L}])(o|a|os|as|um|uma|do|da|de|no|na|em|ao|à|pelo|pela|por)\s\{[toha]\}/iu, line);
    assert.doesNotMatch(line, /(^|[.!?]\s)\{g\}/, line);
    assert.doesNotMatch(line, /(^|\s)(o|de|do|em|no|por|pelo|a|ao)\s\{g\}/i, line);
  }
});

test('narração: GOL em maiúsculas em todo gol e só em gol', () => {
  for (const { key, line } of all) {
    if (key === 'goal' || key === 'penaltyGoal') assert.match(line, /^GOL\b/, line);
    else assert.doesNotMatch(line, /GOL/, line);
  }
});

// js/scene/director/plays.js escolhe a encenação por estas palavras do texto.
test('narração: as palavras que a cena lê estão só no lance certo', () => {
  assert.ok(![...LINES.penaltySave].some((l) => /espera|desloca/.test(l)), 'paradinha é só do pênalti convertido');
  const [side, middle] = blocksOf(LINES.penaltyGoal, 2);
  assert.ok(!middle.some((l) => /espera|desloca/.test(l)));
  assert.ok(middle.every((l) => /meio/.test(l)) && !side.some((l) => /meio/.test(l)));
  const saves = blocksOf(LINES.save, 6);
  assert.ok(saves[5].every((l) => /dois tempos/.test(l)) && !saves.slice(0, 5).flat().some((l) => /dois tempos/.test(l)));
  assert.ok(!Object.values(STANCE).flat().some((l) => /dois tempos/.test(l)));
});

test('narração: na partida, o tipo do evento é o da frase narrada', () => {
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const models = Object.entries(KINDS).flatMap(([key, kinds]) => LINES[key].map((line, i) => (
    { kind: kinds[i], re: new RegExp(`^${line.split(/\{\w+\}/).map(escape).join('.+')}`) })));
  let told = 0;
  for (const seed of ['rádio1', 'rádio2', 'rádio3', 'rádio4']) {
    const s = start(seed);
    assert.equal(sim.startMatch(s).ok, true);
    let e;
    while ((e = sim.stepMatch(s))) {
      assert.ok(e.text && !/[{}]|undefined|null/.test(e.text), e.text);
      const found = models.filter((m) => m.re.test(e.text));
      if (!found.length || !e.kind) continue;
      told += 1;
      assert.ok(found.some((m) => m.kind === e.kind), `${e.kind}: ${e.text}`);
    }
  }
  assert.ok(told >= 30, `${told} lances conferidos`);
});

test('narração: acréscimos antes do apito final, com o tempo por extenso', () => {
  let shown = 0;
  for (let i = 0; i < 20; i++) {
    const s = start(`placa${i}`);
    sim.startMatch(s);
    while (sim.stepMatch(s));
    const list = s.match.events.filter((e) => e.type === 'added');
    assert.ok(list.length <= 1 && s.match.events.length <= 26);
    if (!list.length) continue;
    shown += 1;
    assert.equal(s.match.events.at(-2), list[0]);
    assert.ok(list[0].added >= 2 && list[0].added <= 8 && list[0].minute === 90);
    assert.match(list[0].text, new RegExp(COUNT[list[0].added]));
  }
  assert.ok(shown >= 15, `${shown}`);
});

test('narração: a troca devolve frase com quem entra e quem sai, sem gastar o sorteio do jogo', () => {
  const s = start('troca');
  sim.startMatch(s);
  for (let i = 0; i < 5; i++) sim.stepMatch(s);
  const before = JSON.stringify(s.rng);
  const said = new Set();
  for (let i = 0; i < 3; i++) {
    const [out, inn] = [s.match.onPitch[5 + i], s.match.bench[0]];
    const r = sim.substitute(s, out, inn);
    assert.equal(r.ok, true);
    assert.ok(r.text.includes(sim.playerById(s, out).nick) && r.text.includes(sim.playerById(s, inn).nick), r.text);
    said.add(r.text.replace(sim.playerById(s, out).nick, 'Q').replace(sim.playerById(s, inn).nick, 'P'));
  }
  assert.equal(said.size, 3);
  assert.equal(JSON.stringify(s.rng), before);
});

test('narração: adversário que saiu machucado não volta a aparecer, e a troca de nome não mexe no sorteio', () => {
  let hurt = 0;
  for (let i = 0; i < 60; i++) {
    const s = start(`machucado${i}`);
    sim.startMatch(s);
    const mine = s.match.isHome ? 'home' : 'away';
    const gone = new Set();
    for (let e; (e = sim.stepMatch(s));) {
      for (const name of gone) assert.ok(e.playerName !== name && !e.text.includes(name), `${name}: ${e.text}`);
      if (e.type !== 'injury' || e.side === mine) continue;
      hurt += 1;
      gone.add(e.playerName);
      const names = s.match.sim.oppPlayers.map((p) => p.name);
      assert.equal(new Set(names).size, 11);
      assert.ok(!names.includes(e.playerName));
    }
  }
  assert.ok(hurt >= 5, `${hurt}`);
});

test('relatório: a leitura do jogo bate com os números da partida e não mexe no estado', () => {
  const game = (over) => ({ isHome: true, score: [0, 1], stats: { shots: [9, 9], onTarget: [4, 4], possession: [50, 50] }, sim: { reds: [] }, ...over });
  const stats = (shots, onTarget, possession = [50, 50]) => ({ shots, onTarget, possession });
  assert.equal(gameReading(game()), null);
  assert.match(gameReading(game({ stats: stats([5, 12], [1, 7]) })), /7 chutes deles no gol contra 1 dos nossos/);
  assert.match(gameReading(game({ isHome: false, score: [1, 0], stats: stats([12, 5], [7, 0]) })), /7 chutes deles no gol contra nenhum dos nossos/);
  assert.match(gameReading(game({ stats: stats([14, 6], [5, 4]) })), /Chutamos 14 vezes contra 6/);
  assert.match(gameReading(game({ stats: stats([8, 9], [3, 4], [40, 60]) })), /60% da bola/);
  assert.match(gameReading(game({ sim: { reds: [{ id: 'x' }], leave: { x: 10 } } })), /um a menos/);
  assert.equal(gameReading(game({ sim: { reds: [{ id: 'x' }], leave: { x: 999 } } })), null);
  assert.match(gameReading(game({ score: [2, 1], stats: stats([5, 12], [4, 7]) })), /Vencemos, mas eles chutaram 12/);
  let said = 0;
  for (let i = 0; i < 40; i++) {
    const s = start(`leitura${i}`);
    sim.startMatch(s);
    while (sim.stepMatch(s));
    const before = JSON.stringify(s.match), text = gameReading(s.match);
    assert.equal(JSON.stringify(s.match), before);
    const { report } = sim.finishMatch(s);
    assert.equal(report.reading, text);
    if (text) said += 1;
  }
  assert.ok(said >= 5, `${said}`);
});
