// O que é lance decisivo: a regra inteira mora aqui. Lance decisivo é visto de dentro do campo (keyplays.js); o resto segue na câmera de cima.
// Módulo puro. Calibrar = mexer só nesta tabela.
export const KEY = {
  // Entram sempre, sem limite: gol de falta direta, gol de cabeça ou de primeira em cruzamento e todo pênalti (gol, defesa, por cima, na trave).
  always: { goal: { 'free-kick': 'falta', header: 'cruzamento', 'cross-volley': 'cruzamento', penalty: 'penalti' }, save: { penalty: 'penalti' }, miss: { 'penalty-over': 'penalti', 'penalty-post': 'penalti' } },
  // Defesas do goleiro: só quando pesam.
  saves: { 'power-shot': 'defesa', 'one-on-one': 'defesa', 'placed-corner': 'defesa', lob: 'defesa', header: 'cruzamento' },
  need: 3,                                       // pontos para a defesa pesar
  points: { tight: 2, loose: -2, late: 1, end: 2, derby: 1, decisive: 1, face: 0.5 },   // tight: empate ou um gol; loose: três ou mais; late e end somam pelo minuto (75 e 85); face: cara a cara
  late: 75, end: 85,
  max: 2, maxBig: 3,                             // defesas por partida; maxBig em clássico ou decisão
  gap: 9, gapAny: 3,                             // minutos de jogo desde a última defesa mostrada e desde qualquer lance decisivo
};

/** Quanto pesa uma defesa, em pontos da tabela. */
export function weight(ev, stakes) {
  const s = ev.score || [0, 0], d = Math.abs(s[0] - s[1]), m = ev.minute || 0, P = KEY.points; let w = d < 2 ? P.tight : d > 2 ? P.loose : 0;
  if (m >= KEY.end) w += P.end; else if (m >= KEY.late) w += P.late; if (stakes?.derby) w += P.derby; if (stakes?.decisive) w += P.decisive; if (ev.kind === 'one-on-one') w += P.face; return w;
}
/** Sequência do lance ('falta' | 'penalti' | 'cruzamento' | 'defesa') ou null. `log`: o que já foi mostrado nesta partida, [{ min, save }]. */
export function decisive(ev, { stakes = null, log = [] } = {}) {
  if (!ev || ev.incident?.kind === 'ref:var' && ev.type !== 'goal' && !/penalty/.test(ev.kind || '')) return null; const a = KEY.always[ev.type]?.[ev.kind]; if (a) return a;
  const q = ev.type === 'save' && KEY.saves[ev.kind]; if (!q) return null;
  const m = ev.minute || 0, big = !!(stakes?.derby || stakes?.decisive), S = log.filter((k) => k.save); if (S.length >= (big ? KEY.maxBig : KEY.max)) return null; if (S.some((k) => Math.abs(m - k.min) < KEY.gap) || log.some((k) => Math.abs(m - k.min) < KEY.gapAny)) return null;
  return weight(ev, stakes) >= KEY.need ? q : null;
}

/** Pistas que a narração deixa no texto do evento, para a imagem casar com o que se lê e ouve. Sem pista, o campo vem null e a cena sorteia.
 *  { altura: 'alto' | 'baixo' | 'fora', canto: 'canto' | 'meio', gesto: 'paradinha' | 'pancada' | 'cavadinha' | 'voleio' | 'primeira' | 'chao', defesa: 'corpo' | 'dedos' | 'trocada' | 'tempos' | 'espalma', sai: true se a defesa vai a escanteio, sobre: true se a falta passa por cima da barreira, corner, wing }. */
export function clues(text = '', where = '') {
  const raw = String(text).toLowerCase(), t = raw.replace(OVER, 'barreira'), has = (k) => WORDS[k].test(t) && (!where || !CLUE_IN[k] || CLUE_IN[k].test(where)); // where: 'tipo/jogada' do evento; pista fora do lugar dela não vale
  return {
    altura: has('alto') ? 'alto' : has('baixo') ? 'baixo' : has('fora') ? 'fora' : null,
    canto: has('meio') ? 'meio' : has('canto') ? 'canto' : null,
    gesto: has('cavadinha') ? 'cavadinha' : has('paradinha') ? 'paradinha' : has('pancada') ? 'pancada' : has('chao') ? 'chao' : has('voleio') ? 'voleio' : has('primeira') ? 'primeira' : null,
    defesa: has('corpo') ? 'corpo' : has('dedos') ? 'dedos' : has('trocada') ? 'trocada' : has('tempos') ? 'tempos' : has('espalma') ? 'espalma' : null,
    sai: has('escanteio'), sobre: WORDS.sobre.test(raw), corner: has('escanteio'), wing: has('ponta'),
  };
}
/** Palavra inteira, com acento contando como letra (o \\b do JavaScript não conta: "aponta" não pode valer como "ponta"). */
const word = (w) => new RegExp(`(?<!\\p{L})(?:${w})(?!\\p{L})`, 'u'), OVER = new RegExp(`(?<!\\p{L})(?:por cima da barreira|passa por cima d[ao] \\p{L}+)(?!\\p{L})`, 'gu');
/** As pistas, uma por linha. Pista nova entra aqui, em CLUE_IN e na tabela de docs/GLOSSARIO.md. */
export const WORDS = Object.fromEntries(Object.entries({
  alto: 'ângulo|gaveta|forquilha|cantinho de cima', baixo: 'lá embaixo|para o chão|pé da trave|rasteir[oa]', fora: 'por cima|nas nuvens|lá no alto',
  meio: 'meio(?!-campo| de campo| da área| metro)', canto: 'canto|cantinho',
  cavadinha: 'cavadinha|cobertura', paradinha: 'espera|desloca', pancada: 'firme|força|enche|bomba|pancada', chao: 'para o chão', voleio: 'voleio|sem deixar cair|no ar', primeira: 'de primeira',
  corpo: 'com o corpo', dedos: 'ponta dos dedos', trocada: 'mão trocada', tempos: 'dois tempos', espalma: 'espalma', sobre: 'por cima|encobre|passa por cima|gaveta|ângulo', escanteio: 'escanteio', ponta: 'ponta(?! dos dedos)|linha de fundo|lateral',
}).map(([k, w]) => [k, word(w)]));
/** Em que lances cada pista vale; fora deles a palavra pode aparecer no texto sem efeito ("espera a bola cair" num cabeceio não é paradinha). */
export const CLUE_IN = { meio: /penalty/, paradinha: /^goal\/penalty/, pancada: /penalty|free-kick|power|long/, cavadinha: /penalty|lob/, fora: /^miss/, chao: /header/, voleio: /cross/, primeira: /cross/, corpo: /^save/, dedos: /^save/, trocada: /^save/, tempos: /^save/, espalma: /^save/, sobre: /free-kick/, escanteio: /^(save|goal)/, ponta: /header|cross/ };
