// Cancioneiro da arquibancada: letra, melodia e levada, tudo original. Regras tiradas da pesquisa (docs/AUDIO.md, "Referências do
// som de arquibancada"): âmbito de até uma oitava, graus vizinhos e arpejo, uma nota por sílaba, duas partes que contrastam.
// Cada verso tem oito tempos: [letra em sílabas, duração de cada uma, semitons a partir de Ré]. {N} é o clube de quem canta, {R} o
// rival: ocupam uma posição só, e as sílabas do nome se dividem por dentro dela. `_` é respiro.
//   quando: em que momento serve   levada: jeito da bateria   calor: [mínimo, máximo] de ânimo   porte: público mínimo
const O = [['ô ô ô ô ô ô ô ô _', '1 .5 .5 1 1 .5 .5 2 1', '7 7 4 4 2 4 2 0 .'], ['ô ô ô ô ô ô ô ô _', '1 .5 .5 1 1 .5 .5 2 1', '4 4 2 2 0 2 0 0 .']];
const O2 = [['ô ô ô ô _', '2 1 1 2 2', '7 4 2 4 .'], ['ô ô ô ô _', '2 1 1 2 2', '4 2 0 0 .']];

export const SONGS = {
  chegou: { tela: ['A gente chegou, chegou / pra cantar com o {N}', 'Ô ô ô ô, {N} / ninguém segura você'], nome: 'A gente chegou', quando: ['abertura'], levada: 'samba', porte: 60,
    A: [['A gen-te che-gou, che-gou _', '.5 .5 .5 .5 2 .5 2.5 1', '0 0 2 4 4 2 0 .'], ["pra can-tar co'o {N} _", '.5 .5 1 .5 3.5 2', '0 2 4 4 2,0,-3 .']],
    B: [['Ô ô ô ô, {N} _', '1 1 .5 1.5 3 1', '7 4 2 4 4,2,0 .'], ['nin-guém se-gu-ra vo-cê _', '.5 .5 .5 .5 .5 .5 3 2', '2 2 4 2 0 -3 0 .']] },
  naopara: { tela: ['Não para, {N}, não para / que eu canto até o fim', 'Pede a bola e vai pra cima / que eu empurro daqui'], nome: 'Não para', quando: ['incentivo'], levada: 'samba', porte: 25,
    A: [['Não pa-ra, {N}, não pa-ra _', '.5 1 .5 3 .5 1 1 .5', '0 4 2 4,2,0 -3 0 0 .'], ["qu'eu can-to a-té o fim _", '.5 .5 .5 .5 1 .5 2.5 2', '-3 -3 0 2 4 2 0 .']],
    B: [["Pe-d'a bo-la e vai pra ci-ma _", '.5 .5 .5 .5 .5 .5 .5 1.5 1 2', '4 4 7 4 2 4 2 0 0 .'], ["qu'eu em-pur-ro da-qui _", '.5 .5 1 .5 .5 3 2', '2 2 4 2 0 -3 .']] },
  grito: { tela: ['{N}! {N}!', 'Vai, vai, vai, {N}!'], nome: 'O nome e a palma', quando: ['incentivo', 'abertura'], levada: 'palma', porte: 15, falado: true, palmas: [2, 2.5, 3, 6, 6.5, 7],
    A: [['{N} _ {N} _', '2 2 2 2', '4,4,2 . 4,4,0 .']], B: [['Vai, vai, vai, {N} _', '1 1 1 3 2', '4 4 5 5,4,0 .']] },
  terra: { tela: ['Poeira subiu, {N} / o campinho é nosso chão', 'Quem é da vila vem ver / {N} jogar com o coração'], nome: 'Terra batida', quando: ['incentivo', 'abertura'], levada: 'bumbo', porte: 15, ate: 2000,
    A: [['Po-ei-ra su-biu, {N} _', '.5 .5 .5 .5 2 3 1', '-5 -3 0 0 2 2,0,0 .'], ["o cam-pi-nh'é nos-so chão _", '.5 .5 .5 .5 .5 .5 3 2', '2 2 4 2 0 -3 0 .']],
    B: [['Quem é da vi-la vem ver _', '.5 .5 .5 1 .5 .5 2.5 2', '4 4 4 7 4 2 4 .'], ["{N} jo-gar co'o co-ra-ção _", '2 .5 .5 .5 .5 .5 2 1.5', '4,2 2 2 0 0 -3 0 .']] },
  ataque: { tela: ['Vai, {N}, vai!', 'Ô ô ô ô ô'], nome: 'Vai pra dentro', quando: ['ataque', 'incentivo'], levada: 'corrida', porte: 40,
    A: [['Vai, {N}, vai! Vai, {N}, vai!', '1 2 1 1 2 1', '4 4,2 4 2 2,0 2']], B: [['ô ô ô ô ô', '1 1 1 1 4', '0 2 4 7 7']] },
  maisum: { tela: ['Faz mais um, faz mais um / que a festa não tem hora', '{N} falou, tá falado / a rede balançou'], nome: 'Faz mais um', quando: ['gol'], levada: 'samba', porte: 25,
    A: [['Faz mais um _ faz mais um _', '.5 .5 2 1 .5 .5 2 1', '0 2 4 . 0 2 4 .'], ["qu'a fes-ta não tem ho-ra _", '.5 .5 .5 .5 .5 1 2.5 2', '4 4 2 2 0 2 0 .']],
    B: [['{N} fa-lou, tá fa-la-do _', '2 .5 1.5 .5 .5 1 1 1', '7,4 4 4 2 2 4 0 .'], ['a re-de ba-lan-çou _', '.5 .5 .5 .5 1 3 2', '0 2 4 4 2 0 .']] },
  pula: { tela: ['Quem tá feliz vai pular / que o {N} marcou', 'Ô ô ô ô ô ô ô ô'], nome: 'Quem tá feliz', quando: ['gol', 'ganhando'], levada: 'samba', porte: 60,
    A: [['Quem tá fe-liz vai pu-lar _', '.5 .5 .5 1 .5 .5 2.5 2', '0 0 2 4 4 2 0 .'], ["qu'o {N} mar-cou _", '.5 2.5 1 2 2', '2 4,4,2 2 0 .']], B: O },
  falabaixo: { tela: ['Fala baixo, {R} / visita pede licença', 'Quem manda na rua é {N} / desce o som e ouve aí'], nome: 'Fala baixo', quando: ['provoca', 'ganhando'], levada: 'marcha', porte: 200,
    A: [['Fa-la bai-xo, {R} _', '.5 .5 1 1 3 2', '0 0 4 2 4,2,0 .'], ['vi-si-ta pe-de li-cen-ça _', '.5 .5 .5 .5 .5 .5 1.5 1.5 2', '0 2 4 4 2 0 2 0 .']],
    B: [['Quem man-da na rua é {N} _', '.5 .5 .5 .5 .5 .5 3 2', '4 4 4 2 4 2 4,2,0 .'], ["des-c'o som e ou-v'a-í _", '.5 .5 1 .5 .5 .5 2.5 2', '2 2 4 2 2 0 0 .']] },
  corre: { tela: ['Quero ver correr / quero ver suar', 'Camisa pesa, {N} / tem que honrar'], nome: 'Quero ver correr', quando: ['cobra'], levada: 'marcha', porte: 60,
    A: [['Que-ro ver cor-rer _', '.5 .5 1 .5 2.5 3', '0 0 3 2 0 .'], ['que-ro ver su-ar _', '.5 .5 1 .5 2.5 3', '0 0 3 2 -2 .']],
    B: [['Ca-mi-sa pe-sa, {N} _', '.5 .5 .5 1 .5 3 2', '3 3 3 5 3 3,2,0 .'], ["tem qu'on-rar _ tem qu'on-rar _", '.5 .5 1.5 1 .5 .5 1.5 2', '0 2 3 . 0 2 0 .']] },
  chuva: { tela: ['Mesmo na chuva, {N} / eu não largo a tua mão', 'Perde ou ganha, tô aqui / é amor de geração'], nome: 'Mesmo na chuva', quando: ['perdendo', 'incentivo', 'derrota'], levada: 'lento', porte: 25,
    A: [['Mes-mo na chu-va, {N} _', '1 .5 .5 1.5 .5 3 1', '4 4 2 0 -3 0,2,0 .'], ["eu não lar-g'a tu-a mão _", '.5 .5 1 .5 .5 1 2.5 1.5', '2 2 4 2 0 -3 -5 .']],
    B: [["Per-d'ou ga-nha, tô a-qui _", '.5 .5 1 1 .5 .5 2.5 1.5', '4 4 7 4 4 2 4 .'], ['é a-mor de ge-ra-ção _', '.5 .5 1.5 .5 .5 .5 3 1', '2 2 4 2 0 -3 0 .']] },
  levanta: { tela: ['Levanta, levanta / {N}, o jogo é longo', 'Ô ô ô ô'], nome: 'Levanta', quando: ['sofreu', 'perdendo'], levada: 'lento', porte: 25,
    A: [['Le-van-ta _ le-van-ta _', '.5 1.5 1 1 .5 1.5 1 1', '0 4 4 . 0 2 2 .'], ["{N}, o jo-g'é lon-go _", '3 .5 .5 .5 1 1 1.5', '4,2,0 -3 -3 0 2 0 .']], B: O2 },
  aindada: { tela: ['Ainda dá, ainda dá / só apita depois do gol', 'Mais um pouco, {N} / mais um pouco e vai'], nome: 'Ainda dá', quando: ['reta'], levada: 'corrida', porte: 40,
    A: [['A-in-da dá _ a-in-da dá _', '.5 .5 .5 1.5 1 .5 .5 .5 1.5 1', '0 0 2 4 . 0 0 2 4 .'], ['só a-pi-ta de-pois do gol _', '.5 .5 .5 .5 .5 .5 .5 3 1.5', '4 4 4 2 2 0 2 0 .']],
    B: [['Mais um pou-co, {N} _', '.5 .5 1 1 3 2', '4 4 7 4 4,2,0 .'], ["mais um pou-c'e vai _", '.5 .5 1 1 3 2', '2 2 4 2 0 .']] },
  taca: { tela: ['Pinta a cidade, {N} / que a taça dorme em casa', 'Meu pai contou, eu vi / {N} campeão daqui'], nome: 'Pinta a cidade', quando: ['titulo'], levada: 'samba', porte: 25,
    A: [["Pin-t'a ci-da-de, {N} _", '.5 .5 .5 1 .5 3 2', '0 2 4 7 4 4,2,2 .'], ["qu'a ta-ça dor-m'em ca-sa _", '.5 1 .5 .5 .5 1 2 2', '4 7 4 2 4 2 0 .']],
    B: [['Meu pai con-tou, _ eu vi _', '.5 1 .5 1.5 .5 .5 2 1.5', '4 4 2 4 . 2 0 .'], ['{N} cam-pe-ão da-qui _', '2 .5 .5 1 .5 2 1.5', '7,4 4 2 4 2 0 .']] },
  subiu: { tela: ['Subiu, subiu / abre a porteira pro {N}', 'Ô ô ô ô ô ô ô ô'], nome: 'Abre a porteira', quando: ['acesso'], levada: 'samba', porte: 25,
    A: [['Su-biu, _ su-biu _', '.5 2.5 1 .5 2.5 1', '0 4 . 0 7 .'], ["a-br'a por-tei-ra pro {N} _", '.5 .5 .5 .5 .5 .5 3 2', '4 4 4 2 4 2 4,2,0 .']], B: O },
  estrada: { tela: ['A estrada é longa, {N} / mas o grito não cansou', 'Ô ô ô ô'], nome: 'A estrada é longa', quando: ['visita'], levada: 'palma', porte: 60, palmas: [0, 2, 4, 6],
    A: [["A es-tra-d'é lon-ga, {N} _", '.25 .25 .5 .5 1 .5 3 2', '0 0 2 4 4 2 4,2,0 .'], ['mas o gri-to não can-sou _', '.5 .5 .5 .5 .5 .5 3 2', '2 2 4 2 0 -3 0 .']], B: O2 },
};

// ---------- sílabas ----------
const V = 'aáàâãeéêiíoóôõuúy', bare = (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const isV = (c) => V.includes(c);
/** Separa um nome em sílabas de português, do jeito que a arquibancada grita. Devolve { list, strong }. */
export function syllables(word) {
  const w = [...String(word).toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu, '')], out = [];
  let cur = '';
  for (let i = 0; i < w.length; i++) {
    cur += w[i];
    if (!isV(w[i])) continue;
    if (i + 1 < w.length && isV(w[i + 1])) {                          // ditongo fica junto; hiato separa
      const b = w[i + 1], glide = 'iuy'.includes(b) || (w[i] === 'u' && 'aáâãoóô'.includes(b) && 'gq'.includes(w[i - 1])) || (w[i] === 'ã' && b === 'o') || (w[i] === 'õ' && b === 'e');
      if (!glide || w[i] === b) { out.push(cur); cur = ''; continue; }
      cur += w[++i];
    }
    let k = i + 1; while (k < w.length && !isV(w[k])) k++;
    const n = k - i - 1, pair = n >= 2 && (/[lr]/.test(w[k - 1]) && /[bcdfgptv]/.test(w[k - 2]) || w[k - 1] === 'h');
    const take = k >= w.length ? n : Math.max(0, n - (pair ? 2 : 1));    // o que sobra fecha a sílaba
    cur += w.slice(i + 1, i + 1 + take).join(''); i += take;
    out.push(cur); cur = '';
  }
  if (cur) { if (out.length) out[out.length - 1] += cur; else out.push(cur); }
  const mark = out.findIndex((s) => /[áéíóúâêôãõ]/.test(s)), end = out[out.length - 1] || '';
  return { list: out, strong: mark >= 0 ? mark : /([iuy]|[rlzxn]|im|um|om|ns)$/.test(end) || out.length < 2 ? out.length - 1 : out.length - 2 };
}
const SKIP = new Set(['fc', 'ec', 'sc', 'ac', 'cf', 'aa', 'ce', 'se', 'cr', 'clube', 'futebol', 'esporte', 'esportivo', 'esportiva', 'atletico', 'atletica', 'associacao', 'sociedade', 'gremio', 'uniao', 'de', 'do', 'da', 'dos', 'das', 'e', 'sport', 'vila', 'recreativo', 'regatas']);
/** O pedaço do nome que cabe no grito: a palavra que distingue o clube, com até quatro sílabas. */
export function shoutName(name) {
  const words = String(name || '').split(/[\s-]+/).filter(Boolean), good = words.filter((w) => !SKIP.has(bare(w.toLowerCase())) && w.length > 1), list = good.length ? good : words;
  let best = list[0] || 'time';
  if (syllables(best).list.length < 2 && list[1]) best = list[0] + list[1];
  return best.slice(0, 16);
}

const OPEN = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i' };
/** Boca de uma sílaba: de que consoante ela parte, a vogal e para onde ela vai (ditongo). */
function mouthOf(syl, last) {
  const s = [...syl.toLowerCase().replace(/[^\p{L}']/gu, '')], i = s.findIndex(isV), head = bare(s.slice(0, Math.max(0, i)).join('')).replace("'", ''), vow = s.slice(i).filter(isV), v0 = vow[0] || 'o';
  let v = OPEN[bare(v0)] || 'o', to = vow[1] ? OPEN[bare(vow[1])] || v : v;
  if (v0 === 'ã' && vow[1] === 'o') to = 'u';
  if (last && syl.length < 4 && vow.length === 1 && (v0 === 'o' || v0 === 'e')) v = to = v0 === 'o' ? 'u' : 'i';       // "samba-ênrêdu": vogal final fechada
  if ((v0 === 'u' && vow[1])) { v = OPEN[bare(vow[1])]; to = v; }
  const h = head.replace(/h$/, ''), c = h[0] || '';
  return { v, to, c: !c ? '' : /[sxzçfj]/.test(head) || /ch/.test(head) ? 's' : /[ptkcqbdg]/.test(c) ? 'p' : 'm' };      // s: chia; p: estala; m: só abaixa
}
/** Parte de um canto virada em notas: { at, len, st, v, to, c } em tempos. */
export function score(song, part, names) {
  const out = [];
  let base = 0;
  for (const [text, rhythm, pitch] of SONGS[song][part]) {
    const syl = text.split(/[\s-]+/), dur = rhythm.split(' ').map(Number), st = pitch.split(' ');
    let at = base;
    syl.forEach((s, i) => {
      const d = dur[i];
      if (s[0] !== '_') {
        const who = /\{([NR])\}/.exec(s);
        if (who) {
          const { list, strong } = syllables(names[who[1]] || 'time'), line = st[i].split(',').map(Number), weight = list.map((_, k) => (k === strong ? 2.2 : k > strong ? 1.1 : 1)), sum = weight.reduce((a, b) => a + b, 0), sung = Math.min(d, Math.max(list.length * 0.5, 1.5) + 1);
          let t = at;
          list.forEach((x, k) => { const len = Math.max(0.25, weight[k] / sum * sung), l = line[Math.min(line.length - 1, k < strong ? 0 : k === strong ? Math.max(0, line.length - 2) : line.length - 1)]; out.push({ at: t, len, st: l, ...mouthOf(x, k === list.length - 1) }); t += len; });
        } else { const word = text.slice(0), closed = !/-/.test(word.slice(word.indexOf(s) + s.length, word.indexOf(s) + s.length + 1)); out.push({ at, len: d, st: Number(st[i]), ...mouthOf(s, closed && !/[ôóéêáãâ]/.test(s)) }); }
      }
      at += d;
    });
    base += 8;
  }
  return { notes: out, beats: base };
}
/** Letra pronta para a tela, com os nomes de verdade. */
export function lyric(song, part, names) {
  return SONGS[song].tela[part === 'B' ? 1 : 0].replaceAll('{N}', names.N || 'time').replaceAll('{R}', names.R || 'visitante');
}
