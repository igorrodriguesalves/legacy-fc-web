// Tabela de sons de interface, recompensa e vinheta. O volume é dito em LUFS percebido: quem toca calcula o ganho
// a partir da medida de cada som, então mexer numa receita não desequilibra a mesa.
//   s: sons que se revezam (nunca o mesmo duas vezes)   lufs: volume (janela de 0,1 s; vinhetas, 0,4 s)
//   vary: desvio de afinação   gap: segundos mínimos entre dois iguais   duck: quanto o resto abaixa enquanto toca   crowd: dB a mais com o estádio cheio
const four = (n) => [1, 2, 3, 4].map((i) => n + '-' + i), three = (n) => four(n).slice(0, 3), two = (n) => four(n).slice(0, 2);

export const UI = {
  // gestos
  tap: { s: four('ui-toque'), lufs: -31, vary: 0.03, gap: 0.03 },
  tab: { s: three('ui-aba'), lufs: -29, vary: 0.006, gap: 0.05 },
  open: { s: two('ui-abre'), lufs: -32, vary: 0.04, gap: 0.12 },
  close: { s: two('ui-fecha'), lufs: -33, vary: 0.04, gap: 0.12 },
  on: { s: ['ui-liga'], lufs: -30, vary: 0.01, gap: 0.05 },
  off: { s: ['ui-desliga'], lufs: -31, vary: 0.01, gap: 0.05 },
  select: { s: three('ui-escolhe'), lufs: -31, vary: 0.02, gap: 0.04 },
  slide: { s: two('ui-catraca'), lufs: -36, vary: 0, gap: 0.038 },
  confirm: { s: three('ui-confirma'), lufs: -28, vary: 0.004, gap: 0.12 },
  deny: { s: two('ui-nega'), lufs: -27, vary: 0.02, gap: 0.2, crowd: 8 },
  error: { s: ['ui-erro'], lufs: -27, vary: 0.02, gap: 0.3 },
  good: { s: ['ui-bom'], lufs: -29, vary: 0.004, gap: 0.25 },
  kickoff: { s: ['ui-jogar'], lufs: -23, vary: 0, gap: 1, duck: 0.4 },
  // chegadas
  dilemma: { s: ['ui-porta'], lufs: -24, vary: 0.02, gap: 1, duck: 0.45 },
  news: { s: ['ui-plantao'], lufs: -25, vary: 0, gap: 1.5, duck: 0.45 },
  phone: { s: ['ui-telefone'], lufs: -28, vary: 0.01, gap: 2, duck: 0.6 },
  // imprensa. O intervalo longo é de propósito: vinheta a cada troca de aba viraria castigo
  paper: { s: two('capa'), lufs: -25, vary: 0.03, gap: 1.2 },
  radio: { s: ['radio-resenha'], lufs: -23, vary: 0, gap: 25, prize: true, duck: 0.45 },
  tv: { s: ['tv-mesa'], lufs: -20.5, gap: 25, sting: true, duck: 0.42 },
  live: { s: ['tv-ao-vivo'], lufs: -24, vary: 0, gap: 4, duck: 0.6 },
  video: { s: ['canal-video'], lufs: -25, vary: 0.02, gap: 6, duck: 0.6 },
  // caderno do pai e casa nova
  page: { s: two('caderno'), lufs: -25, vary: 0.02, gap: 0.6, duck: 0.5 },
  photo: { s: ['caderno-foto'], lufs: -25, vary: 0, gap: 1, duck: 0.5 },
  'home-up': { s: ['vinheta-casa'], lufs: -16.5, sting: true, gap: 5, duck: 0.3 },
  // partida e auxiliar
  added: { s: ['ui-acrescimo'], lufs: -22, vary: 0, gap: 3, duck: 0.6 },
  assist: { s: ['ui-auxiliar'], lufs: -27, vary: 0.02, gap: 0.6, crowd: 5 },
  care: { s: ['ui-cuidado'], lufs: -25, vary: 0.01, gap: 0.8, duck: 0.6 },
  // recompensas
  coin: { s: three('moeda'), lufs: -28, vary: 0.05, gap: 0.05, prize: true },
  cash: { s: two('caixa'), lufs: -24, vary: 0.012, gap: 0.25, prize: true },
  'cash-big': { s: ['caixa-cheia'], lufs: -21.5, vary: 0.01, gap: 0.5, prize: true, duck: 0.5 },
  spend: { s: ['caixa-fecha'], lufs: -26, vary: 0.03, gap: 0.3, prize: true },
  count: { s: ['conta'], lufs: -30, vary: 0, gap: 0, prize: true },
  sign: { s: two('assina'), lufs: -23, vary: 0.01, gap: 0.6, prize: true, duck: 0.5 },
  build: { s: ['obra-comeca'], lufs: -23, vary: 0.02, gap: 0.6, prize: true, duck: 0.5 },
  built: { s: ['obra-pronta'], lufs: -22.5, vary: 0, gap: 1, prize: true, duck: 0.45 },
  levelup: { s: two('evolui'), lufs: -23.5, vary: 0, gap: 0.8, prize: true, duck: 0.5 },
  plate: { s: two('placa'), lufs: -27, vary: 0, gap: 0, prize: true },
  up: { s: ['sobe-fim'], lufs: -24, vary: 0, gap: 0.4, prize: true },
  down: { s: ['desce-fim'], lufs: -27, vary: 0, gap: 0.4, prize: true },
  plim: { s: two('plim'), lufs: -28, vary: 0, gap: 0.25, prize: true },
  'plim-up': { s: ['plim-forte'], lufs: -22.5, vary: 0, gap: 0.8, prize: true, duck: 0.5 },
  'plim-down': { s: ['plim-ruim'], lufs: -24, vary: 0, gap: 0.8, prize: true, duck: 0.5 },
  // vinhetas
  goal: { s: ['vinheta-gol'], lufs: -14.5, sting: true, gap: 3, duck: 0.42 },
  'goal-against': { s: ['vinheta-gol-contra'], lufs: -19.5, sting: true, gap: 3, duck: 0.55 },
  win: { s: three('vinheta-vitoria'), lufs: -17, sting: true, gap: 4, duck: 0.42 },
  loss: { s: two('vinheta-derrota'), lufs: -21, sting: true, gap: 4, duck: 0.5 },
  draw: { s: ['vinheta-empate'], lufs: -19.5, sting: true, gap: 4, duck: 0.5 },
  promoted: { s: ['vinheta-acesso'], lufs: -15.5, sting: true, gap: 6, duck: 0.3 },
  title: { s: ['vinheta-titulo'], lufs: -15, sting: true, gap: 8, duck: 0.25 },
  relegated: { s: ['vinheta-queda'], lufs: -19, sting: true, gap: 6, duck: 0.3 },
  season: { s: ['vinheta-temporada'], lufs: -21, sting: true, gap: 4, duck: 0.45 },
  roll: { s: ['rufar'], lufs: -22, sting: true, gap: 1, duck: 0.45 },
  'roll-short': { s: ['rufar-curto'], lufs: -23, sting: true, gap: 0.6, duck: 0.5 },
  hit: { s: ['golpe'], lufs: -19, sting: true, gap: 0.5, duck: 0.6 },
};
export const MEASURED = new Set(Object.values(UI).flatMap((u) => u.s));

/** Ordem de preparo: o que responde ao dedo primeiro, depois o que a primeira sessão vai pedir. */
export const FIRST = ['tap', 'tab', 'open', 'close', 'confirm', 'select', 'on', 'off', 'deny', 'slide', 'good', 'dilemma', 'build', 'kickoff', 'error', 'sign', 'cash', 'count', 'plate', 'up', 'down', 'spend', 'coin'].flatMap((n) => UI[n].s);
export const THEN = Object.keys(UI).flatMap((n) => UI[n].s).filter((n) => !FIRST.includes(n));
