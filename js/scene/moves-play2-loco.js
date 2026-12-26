// Locomoção: o jeito de cada um andar e correr, os estados (cansado, de costas, de lado, pique final, goleiro, treinador) e as passagens (arrancada, freada, corte, bola no pé).
//
// O passo em si é do motor (actors.js): ele põe os pés pela velocidade real e não deixa a chuteira patinar. O que entra aqui, no formato que ele já consome:
//   POSES-BASE (LOCO_STANCES)  `actors.setStance(i, nome)`: `fn` soma ao ciclo do motor (tronco, quadril, braços, cabeça) e `stride` muda o comprimento da passada.
//                              Valem em qualquer velocidade: o motor continua escolhendo andar, trote, corrida ou pique; a pose dá o caráter.
//   BIOTIPOS (BODIES)          quatro números que o motor já lê de cada ator (kS passada, kA balanço do braço, kP postura, kO braço aberto). `setBody(actors, i, nome)`
//                              grava esses números: a variação fica no jogador mesmo quando a pose-base muda para 'ready', 'dribble' ou 'jockey'.
//   GESTOS (LOCO)              passagens com passos marcados (`steps`), que entram da corrida e devolvem para ela (`exit`), e a condução com a bola acompanhando o pé.
import { T, B, RL, onR, on, AR, P, C, cl, lerp, sm } from './moves-play-kit.js';
import { afterRun, brakeZ, gait, seq } from './moves-play2-kit.js';


const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
// Fração do passo com o pé no chão, por velocidade: os mesmos números de actors.js, só para achar o instante do pouso (o sobe e desce do quadril).
const VT = [0, 0.8, 1.5, 2.3, 3.5, 5, 7, 9], DU = [0.72, 0.65, 0.61, 0.47, 0.37, 0.31, 0.26, 0.23];
const duty = (v) => { let i = 0; while (i < VT.length - 2 && VT[i + 1] < v) i++; return lerp(DU[i], DU[i + 1], cl((v - VT[i]) / (VT[i + 1] - VT[i]))); };
const noise = (t, k = 0) => sin(t * 1.3 + k * 2.1) * 0.6 + sin(t * 0.47 + k) * 0.4;

/** O passo do motor lido por uma pose: quanto anda (m), quanto corre (r), braço direito à frente (c1), peso no pé esquerdo (s1), sobe e desce (bob), de costas, de lado. */
function beat(a) {
  const m = a.mv, r = a.run, vm = a.gs / a.scale, ph = TAU * a.phase, c1 = cos(ph) * m * (a.gait ? 1 : 0.5), s1 = sin(ph) * m, bob = cos(2 * (ph - Math.PI * duty(vm))), cf = cos(a.f), sf = sin(a.f), v = a.speed;
  return { m, r, vm, c1, s1, bob, rs: cl((vm - 2) / 6), back: v > 0.5 ? cl(-(a.vx * sf + a.vz * cf) / v) : 0, side: v > 0.5 ? (a.vx * cf - a.vz * sf) / v : 0 };
}
/**
 * Estilo de locomoção: soma ao ciclo do motor, sem trocar o ciclo.
 *   arm     balanço dos braços (1 = o do motor)          elbow   graus a mais no cotovelo, correndo
 *   open    graus a mais de braço aberto                 lean    graus a mais de tronco à frente, andando
 *   twist   giro de ombros e quadril (1 = o do motor)    bounce  sobe e desce do quadril (1 = o do motor)
 *   drop    metros a menos de altura, andando            roll    graus de ombro tombando para o pé de apoio
 *   sway    metros de quadril indo para o pé de apoio    head    graus a mais de cabeça baixa, andando
 * `extra(add, set, t, a, b, o)` acerta o que for próprio de cada pose: add soma ao canal, set fixa.
 */
function style(p, extra) {
  return function (s, t, a, o) {
    const b = beat(a), Q = a.P, D = {}, add = (k, v) => { D[k] = (D[k] || 0) + v; }, { m, r, c1, s1, bob } = b, mean = (Q[C.Rs] + Q[C.Ls]) * 0.5, k = p.arm ?? 1, w = p.twist ?? 1;
    if (k !== 1) { add('Rs', (k - 1) * (Q[C.Rs] - mean)); add('Ls', (k - 1) * (Q[C.Ls] - mean)); }
    if (p.lean) { add('sp', p.lean * m); add('rp', p.lean * 0.3 * m); add('hp', -p.lean * 0.55 * m); }
    if (p.elbow) { add('Le', p.elbow * m); add('Re', p.elbow * m); }
    if (p.open) { add('Lo', p.open * (0.35 + 0.65 * m)); add('Ro', p.open * (0.35 + 0.65 * m)); }
    if (w !== 1) { const d = (w - 1) * (13 + 12 * r) * c1, e = (w - 1) * -(6 + 5 * r) * c1; add('sy', d); add('ry', e); add('hy', -(d + e)); }
    if (p.bounce) add('py', (p.bounce - 1) * m * bob * lerp(0.013, -0.034, r));
    if (p.drop) add('py', -p.drop * m);
    if (p.roll) { add('sr', -p.roll * s1); add('hr', p.roll * 0.6 * s1); }
    if (p.sway) add('px', p.sway * s1);
    if (p.head) add('hp', p.head * m);
    if (extra) extra(add, s, t, a, b, o || {});
    for (const c in D) { const v = Q[C[c]] + D[c]; s(c, c === 'Le' || c === 'Re' ? Math.max(4, v) : v); }
  };
}

/** Poses-base de locomoção. `speed`: faixa em unidades por segundo em que a pose foi olhada. */
export const LOCO_STANCES = {
  // ---- O jeito de cada jogador (vale em qualquer velocidade) ----
  'gait-long': { pt: 'Passada larga: menos passos, braço amplo, o corpo sobe e desce mais', speed: '1 a 8', stride: 1.12, fn: style({ arm: 1.22, lean: 2, bounce: 1.35, twist: 1.2 }) },
  'gait-short': { pt: 'Passada curta e ligeira: braço recolhido, corpo quieto', speed: '1 a 8', stride: 0.86, fn: style({ arm: 0.78, elbow: 12, lean: -1.5, bounce: 0.6, twist: 0.8 }) },
  'gait-open': { pt: 'Braço aberto: cotovelos para fora, ombros que rolam', speed: '1 a 8', stride: 1.02, fn: style({ open: 15, elbow: -8, roll: 3.5, arm: 1.05, sway: 0.012 }) },
  'gait-tight': { pt: 'Braço fechado: cotovelos colados, tronco reto', speed: '1 a 8', stride: 0.97, fn: style({ open: -5, elbow: 14, arm: 0.72, twist: 0.7, lean: -2 }) },

  // ---- Estados ----
  // Andar e trote de quem recompõe sem pressa: braços baixos e soltos, ombros caídos, a cabeça procura o jogo.
  'gait-easy': { pt: 'Andar e trote leve de quem recompõe: braços soltos, cabeça procurando o jogo', speed: '0,8 a 3,4', stride: 0.96,
    fn: style({ arm: 0.82, elbow: -18, lean: -2, bounce: 1.2, roll: 1.6, sway: 0.008 }, (add, s, t, a, b) => { add('hy', 14 * noise(t * 0.7, a.i) * b.m); add('Lq', 6 * b.m); add('Rq', 6 * b.m); }) },
  // Corrida e pique de quem ataca o espaço: tronco à frente, braço forte, quadril gira com a passada.
  'gait-drive': { pt: 'Corrida e pique de quem ataca o espaço: tronco à frente, braço forte', speed: '3,4 a 7,5', stride: 1.03, fn: style({ lean: 4, arm: 1.18, elbow: 4, twist: 1.15, drop: 0.012 }) },
  // Pique final: o corpo cai para a frente, o queixo vai junto, os braços batem do quadril ao rosto.
  'gait-sprint': { pt: 'Pique final com o corpo inclinado: queixo à frente, braços do quadril ao rosto', speed: '6,5 a 9', stride: 1.06,
    fn: style({ lean: 10, arm: 1.34, elbow: 6, twist: 1.25, drop: 0.025, bounce: 0.8, head: 5 }, (add, s, t, a, b) => { add('pz', 0.03 * b.m * b.r); }) },
  // Fim de jogo: passada curta que bate no chão, tronco para trás, cabeça solta, braços baixos e pesados; parado, arqueia e puxa o ar.
  'gait-tired': { pt: 'Corrida cansada do fim de jogo: passada pesada, cabeça solta, braços baixos', speed: '1,5 a 5', stride: 0.84,
    fn: style({ lean: -4, arm: 0.64, elbow: -34, open: 7, roll: 4.5, sway: 0.018, bounce: 1.6, drop: 0.012 }, (add, s, t, a, b) => { const i = 1 - b.m, w = sin(t * 3.3 + a.ph); add('hp', -8 * b.m + 3 * b.bob * b.m + 10 * i); add('hr', 2.5 * b.s1); add('sp', 9 * i + 2.5 * w * i); add('py', -0.02 * i - 0.008 * w * i); add('Lo', 3 * w * i); add('Ro', 3 * w * i); add('Lq', 8); add('Rq', 8); }) },
  // De costas, olhando o lance: joelhos dobrados, tronco um pouco à frente, braços abertos de equilíbrio, quase sem balanço.
  'gait-back': { pt: 'Recuo de costas olhando o lance: joelhos dobrados, braços de equilíbrio', speed: '1 a 4 (goTo com face)', stride: 0.94,
    fn: style({ arm: 0.5, open: 12, elbow: -12, drop: 0.05, sway: 0.01 }, (add, s, t, a, b) => { add('sp', 5 * b.m); add('hp', -9 * b.m); add('Lw', 10 * b.m); add('Rw', 10 * b.m); }) },
  // Passo lateral de marcação: baixo, pés largos, mãos abertas na altura da cintura, a cabeça não sai da bola.
  'gait-shuffle': { pt: 'Passo lateral de marcação: baixo e largo, mãos na altura da cintura', speed: '1 a 4 (goTo com face)', width: 0.17, stride: 0.9,
    fn: style({ arm: 0.25, sway: 0.012 }, (add, s, t, a, b) => { const w = sin(t * 3.1 + a.ph) * (1 - b.m), k = 1 - 0.6 * b.r; s('py', a.P[C.py] - 0.1 * k + 0.012 * w); s('sp', 17 * k + a.P[C.sp] * (1 - k)); add('hp', -11 * k); add('Ls', 18 * k); add('Rs', 18 * k); add('Lo', 30 * k); add('Ro', 30 * k); add('Le', 30 * k); add('Re', 30 * k); add('rr', -3 * b.side * b.m); }) },
  // Goleiro: luvas longe do corpo, passada curta e pesada, tronco reto; de costas, as mãos sobem prontas.
  'gait-keeper': { pt: 'Corrida do goleiro: braços largos, passada pesada; de costas, mãos prontas', who: 'goleiro', speed: '1 a 6', width: 0.16, stride: 0.93,
    fn: style({ open: 13, elbow: -10, arm: 0.85, bounce: 1.25, lean: -2, roll: 2 }, (add, s, t, a, b) => { const k = b.back * b.m; add('Ls', 26 * k); add('Rs', 26 * k); add('Le', 40 * k); add('Re', 40 * k); add('py', -0.04 * k); add('hp', -6 * k); }) },
  // Treinador na área técnica: passo curto, mãos nas costas (ou nos bolsos: opts.variant 'pockets'), o rosto virado para o campo (opts.side: 1 esquerda, -1 direita).
  'gait-coach': { pt: 'Andar do treinador na área técnica: mãos nas costas, rosto no campo', who: 'treinador', speed: '0 a 1,6', width: 0.13, stride: 0.88,
    fn: style({ arm: 0, bounce: 1.1, sway: 0.012, roll: 1.2 }, (add, s, t, a, b, o) => { const w = noise(t * 0.5, a.i), side = o.side ?? 1, pk = o.variant === 'pockets';
      add('sp', 5 + 2 * b.m); s('hp', lerp(2 + 4 * w, 6, b.m)); s('hy', 36 * side * (0.55 + 0.45 * sm(0.5 + 0.5 * noise(t * 0.23, a.i + 4))) + 6 * w);
      if (pk) { s('LX', 0.215); s('LY', -0.3); s('LZ', 0.05); s('RX', -0.215); s('RY', -0.3); s('RZ', 0.05); s('LP', 0.45); s('RP', 0.45); } else { s('LX', 0.045); s('LY', -0.33); s('LZ', -0.17); s('RX', -0.055); s('RY', -0.3); s('RZ', -0.19); s('LP', 0.35); s('RP', 0.35); }
      s('LI', 1); s('RI', 1); s('Lq', 0); s('Rq', 0); }) },
  // Juiz acompanhando o lance: trote reto, braços curtos e quietos, a cabeça no jogo.
  'rf-jog': { pt: 'Juiz acompanhando o lance: trote reto, braços curtos', who: 'juiz', speed: '1 a 6,5', stride: 0.95, fn: style({ arm: 0.78, elbow: 10, lean: -3, twist: 0.8, bounce: 0.85 }) },
};

/** Biotipos: os quatro números que o motor lê de cada ator. kS passada (0,86 a 1,14), kA balanço do braço (0,7 a 1,35), kP postura em graus (negativo: reto), kO braço aberto em graus. */
export const BODIES = {
  plain: { kS: 1, kA: 1, kP: 0, kO: 2 }, long: { kS: 1.12, kA: 1.2, kP: 3, kO: 2 }, short: { kS: 0.87, kA: 0.82, kP: -2, kO: 1 }, open: { kS: 1.02, kA: 1.08, kP: 1, kO: 13 },
  tight: { kS: 0.97, kA: 0.72, kP: -4, kO: 0 }, loose: { kS: 1.06, kA: 1.32, kP: 5, kO: 6 }, stiff: { kS: 0.92, kA: 0.76, kP: -6, kO: 4 }, power: { kS: 1.08, kA: 1.14, kP: 7, kO: 9 },
};
const NAMES = Object.keys(BODIES);
/** Dá um biotipo ao ator i: pelo nome, ou sorteado de forma estável por um número (o id do jogador). Não muda mais nada nele. */
export function setBody(actors, i, type) {
  const a = actors?.a?.[i]; if (!a) return null; const n = typeof type === 'string' ? type : NAMES[Math.abs(Math.floor((sin((+type || 0) * 127.1 + 311.7) * 43758.5453) % 1 * NAMES.length)) % NAMES.length], b = BODIES[n] || BODIES.plain;
  a.kS = b.kS; a.kA = b.kA; a.kP = b.kP; a.kO = b.kO; return n;
}

// ---- Gestos: passagens da corrida ----
const N = { fam: 'locomocao', noBall: 1 };
/** Braços de corrida para o pé que acabou de pousar (o braço do outro lado está à frente). k: força. */
const arms = (foot, k = 1, open = 18) => (foot === 'L' ? AR(-34 * k - 6, open, 78, 38 * k - 4, open, 88) : AR(38 * k - 4, open, 88, -34 * k - 6, open, 78));

/** Arrancada: metros andados em t (parado até 0,12 s, depois acelera a 7 m/s²). */
const BURST_Z = (t) => 3.5 * Math.max(0, t - 0.12) ** 2;
/** Corte: freia até plantar o pé de fora em `tp`, gira `deg` graus e sai na nova direção. Devolve caminho, giro e passos. */
function cut(deg = 90, v0 = 5) {
  const th = cl(deg, 30, 160) * Math.PI / 180, k = th / (Math.PI / 2), tp = 0.42, te = 0.9, d = 1.18, vb = v0 / 1.055, lo = 1.0 + 0.5 * (1 - cl(k, 0, 1.6) / 1.6), out = 4.3, path = [], dt = 0.03; let x = 0, z = 0;
  const speed = (t) => (t < tp ? lerp(vb, lo, sm(t / tp)) : lerp(lo, out, sm((t - tp) / (te - tp)))), ang = (t) => th * sm((t - tp + 0.08) / 0.3), tb = v0 / 13, res = (t) => (t < tb ? v0 * t - 6.5 * t * t : v0 * v0 / 26) / 1.055, pos = [];
  for (let t = 0; t <= d + 1e-6; t += dt) { pos.push([t, x, z]); const v = speed(t + dt / 2), a = ang(t + dt / 2); x += sin(a) * v * dt; z += cos(a) * v * dt; }
  let last = 0; for (const [t, px, pz] of pos) { if (Math.round(t / dt) % 2) continue; const zz = Math.max(last, pz - res(t)); path.push([+t.toFixed(3), +px.toFixed(3), +zz.toFixed(3)]); last = zz; }
  const turn = [[0, 0], [0.24, deg * 0.06], [tp, deg * 0.42], [0.62, deg * 0.9], [0.8, deg], [d, deg]];
  // O pé de fora (direito, no corte para a esquerda) planta aberto e virado para dentro; o esquerdo já pisa na direção nova.
  const steps = [['L', 0.01, 0.13, 0.1, 0.34], ['R', 0.17, 0.4, -0.27, 0.3, 24 + 10 * k, 0.07], ['L', 0.42, 0.64, 0.13, 0.26], ['R', 0.64, 0.86, -0.1, 0.3]];
  const keys = [[0, P(T(12, 0, 0, -6), B(-0.03, 0, 0, 3, 0, 0), on, arms('R', 0.8))], [0.13, P(T(6, 6 * k, 0, -4, 14 * k), B(-0.09, 0, -0.03, -5, 0, 0), arms('L', 0.6, 26))],
    [0.4, P(T(10, 22 * k, -7 * k, -8, 30 * k), B(-0.2, 0.07 * k, -0.04, -3, -13 * k, 8 * k), AR(20, 30, 60, -8, 60, 34))], [0.52, P(T(20, 16 * k, -5 * k, -14, 16 * k), B(-0.19, 0.05 * k, 0.02, 8, -10 * k, 4 * k), AR(34, 24, 80, -30, 40, 60))],
    [0.64, P(T(27, 6, 0, -19, 0), B(-0.13, 0.01, 0.07, 13, -3 * k, 0), arms('L', 1.1))], [0.86, P(T(21, -6, 0, -15), B(-0.07, 0, 0.05, 9, 0, 0), arms('R', 1))], [d, P(T(14, 0, 0, -10), B(-0.04, 0, 0.02, 6, 0, 0), arms('L', 0.5))]];
  return { path, turn, steps, keys };
}

/** Tempo de apoio do pé para a velocidade real `v` (u/s): o corpo anda no máximo 0,76 m por apoio, senão a perna estica e o quadril afunda. */
const holdFor = (v, max) => (v > 0.5 ? cl(0.76 / (v / 1.055), 0.13, max) : max);
/**
 * Condução: n toques com o mesmo pé, um a cada `per` segundos (dois passos), a bola correndo um pouco à frente e voltando para o pé.
 * A bola vai em metros À FRENTE DO CORPO (o gesto acontece por cima da corrida), então `actors.ballPoint(i)` acompanha a velocidade real.
 * step: intervalo entre pousos; reach: onde o pé encontra a bola; push: quanto ela se adianta; lean: tronco; look: cabeça baixa no toque.
 */
function carry({ n = 3, per = 0.6, step = 0.3, reach = [-0.26, 0.56], push = 0.4, lean = 15, look = 18, arm = 0.8, ahead = 0.28, hold = 0.2, drop = 0.055, each = 2 } = {}) {
  // Começa como o motor entrega com `foot: 'auto'`: o pé que toca (direito) já vem no ar e o outro está no apoio.
  const t1 = 0.16, keys = [[0, P(T(lean - 3, 0, 0, 2), B(-drop * 0.6, 0, 0, 4, 0, 0), on, arms('L', arm * 0.6, 22))]], steps = [], ball = [], lastL = {}, tc = [];
  const land = (f, t, z = ahead, first) => { const p = lastL[f]; steps.push([f, p === undefined ? first ?? 0.01 : Math.max(0.01, Math.min(p + hold, t - 0.14)), t, (f === 'L' ? 1 : -1) * 0.085, z]); lastL[f] = t; };
  let tL = 0;
  for (let k = 0; k < n; k++) {
    const tk = t1 + k * per, tR = tk + 0.1; tc.push(tk); land('R', tR); tL = tR + step; land('L', tL, ahead, Math.max(0.01, tR - 0.08));
    // Perna que toca: sai de trás dobrada, o joelho passa, o pé vira para dentro e encosta o lado de fora na bola, e pousa logo depois.
    if (k) keys.push([tR - step * 2 + hold - 0.02, onR], [tR - step * 2 + hold + 0.02, RL(-24, 60, 2, 0, 34)]);
    keys.push([k ? tk - 0.13 : 0.04, RL(16, 88, 1, 0, 26)], [tk, RL(42, 24, -4, -22, 34)], [tk + 0.045, RL(45, 16, -3, -10, 20)], [tk + 0.07, onR]);
    keys.push([tk, P(T(lean + 2, -7, 0, look), B(-drop - 0.012, -0.008, 0.01, 6, 0, -6), arms('R', arm, 28))], [tL, P(T(lean - 2, 6, 0, look * 0.2), B(-drop, 0.008, 0, 5, 0, 5), arms('L', arm, 24))], [tL + step * 0.4, T(lean - 3, 0, 0, -3)]);
    for (let j = 1; j < each / 2; j++) { const t2 = tR + 2 * j * step; land('R', t2); tL = t2 + step; land('L', tL); keys.push([t2, P(T(lean - 1, -6, 0, -3), B(-drop, -0.008, 0, 5, 0, -5), arms('R', arm, 20))], [tL, P(T(lean - 2, 6, 0, -3), B(-drop, 0.008, 0, 5, 0, 5), arms('L', arm, 20))]); }
    ball.push([tk, reach[0], 0.19, reach[1]], [tk + per * 0.46, reach[0] + 0.03, 0.19, reach[1] + push]);
  }
  land('R', tL + step); ball.push([tL + hold, reach[0] + 0.02, 0.19, reach[1] + push * 0.5]); // o direito já sai no ar: o motor pega a passada no meio
  const d = +(tL + hold + 0.14).toFixed(2); // os passos marcados soltam em tL + hold: o esquerdo no fim do apoio e o direito no ar, que é como o motor retoma a corrida
  keys.push([d, P(T(lean - 4, 0, 0, -4), B(-drop * 0.5, 0, 0, 4, 0, 0), arms('R', arm * 0.5, 18))]);
  return { c: +tc[0].toFixed(2), d, keys: seq(keys), steps, ball, touches: tc.map((t) => +t.toFixed(2)), rel: 0.14 };
}

/** As três conduções: ritmo dos toques, do passo e do corpo. */
const CARRY = { run: {}, jog: { per: 0.76, step: 0.38, push: 0.24, lean: 9, look: 12, arm: 0.5, ahead: 0.2, hold: 0.3, drop: 0.035 }, sprint: { n: 2, per: 1.04, step: 0.26, push: 1.25, lean: 21, look: 14, arm: 1.15, ahead: 0.3, hold: 0.15, drop: 0.06, each: 4 } };

export const LOCO = {
  // Arrancada: afunda no pé de trás, o tronco cai para a frente e ele empurra o chão em três passos curtos que vão alongando; sai correndo de verdade.
  'burst': { ...N, pt: 'Arrancada: afunda, empurra e sai em três passos', c: 0.16, d: 1.02, in: 0.08, out: 0.3, exit: 0.72, rel: 0.1, exitSpeed: 6.5,
    path: Array.from({ length: 18 }, (_, i) => [+(i * 0.06).toFixed(2), 0, +BURST_Z(i * 0.06).toFixed(3)]), steps: [['L', 0.16, 0.3, 0.1, 0.1], ['R', 0.33, 0.48, -0.09, 0.18], ['L', 0.5, 0.66, 0.085, 0.24], ['R', 0.68, 0.86, -0.085, 0.28]],
    keys: seq([0, P(T(10, 0, 0, -4), B(-0.03, 0, 0, 2, 0, 0), on, AR(8, 16, 56, 8, 16, 56))], [0.15, P(T(31, -9, 0, -24), B(-0.15, -0.02, 0.03, 12, 2, -7), AR(-44, 20, 84, 46, 18, 96))],
      [0.3, P(T(36, 9, 0, -28), B(-0.13, 0.01, 0.09, 17, -1, 7), arms('L', 1.25))], [0.48, P(T(31, -9, 0, -24), B(-0.1, -0.01, 0.09, 14, 1, -7), arms('R', 1.2))], [0.66, P(T(25, 8, 0, -19), B(-0.075, 0, 0.07, 11, 0, 6), arms('L', 1.1))], [0.84, P(T(20, -6, 0, -15), B(-0.055, 0, 0.05, 9, 0, -4), arms('R', 0.9))], [1.02, P(T(15, 0, 0, -11), B(-0.045, 0, 0.03, 7, 0, 0), arms('L', 0.5))]) },
  // Freada: três passos que cravam à frente do corpo, o tronco vai para trás, os braços abrem, e ele assenta baixo, pronto para o lance.
  'brake-stop': { ...N, pt: 'Freia em três passos e assenta pronto', run: 5.5, halt: 1, c: 0.36, d: 1.2, in: 0.08, out: 0.3,
    path: afterRun(5.5, 1.2, brakeZ(5.5, 0.8)), steps: gait(brakeZ(5.5, 0.8), [['L', 0.12, 0.4, 0.1], ['R', 0.36, 0.38, 0.12], ['L', 0.62, 0.26, 0.14], ['R', 0.9, 0.03, 0.14]]),
    keys: seq([0, P(T(12, 0, 0, -6), B(-0.03, 0, 0, 3, 0, 0), on, arms('R', 0.8))], [0.12, P(T(3, 5, 0, -3), B(-0.1, 0, -0.04, -7, 0, 0), AR(-10, 30, 50, 34, 30, 50))], [0.36, P(T(-5, -5, 0, 0), B(-0.18, 0, -0.07, -10, 0, 0), AR(44, 38, 34, 20, 40, 40))],
      [0.62, P(T(7, 3, 0, -4), B(-0.17, 0, -0.03, -3, 0, 0), AR(30, 36, 44, 36, 34, 44))], [0.9, P(T(18, 0, 0, -12), B(-0.12, 0, 0.01, 3, 0, 0), AR(22, 32, 50, 22, 32, 50))], [1.2, P(T(15, 0, 0, -9), B(-0.08, 0, 0, 2, 0, 0), AR(16, 26, 46, 16, 26, 46))]) },
  // Corte: freia, planta o pé de fora aberto, o corpo tomba para dentro da curva e ele empurra para a direção nova. opts.turn: graus (30 a 160; padrão 90, para a esquerda; `foot: -1` corta para a direita).
  'brake-cut': { ...N, pt: 'Freia, planta o pé de fora e muda de direção', run: 5, c: 0.4, d: 1.18, in: 0.08, out: 0.3, exit: 0.88, rel: 0.1, exitSpeed: 6, ...cut(90), dyn: (o) => (o.turn ? cut(o.turn) : {}), cams: 'lado,frente,cima' },

  // Condução em velocidade: três toques curtos com o lado de fora do pé, um a cada dois passos; a cabeça baixa no toque e levanta entre um e outro.
  'carry-run': { ...N, noBall: 0, foot: 'auto', pt: 'Corrida com a bola: toques curtos a cada dois passos', run: 4.6, carry: 1, in: 0.08, out: 0.2, ...carry(CARRY.run), dyn: (o, a) => carry({ ...CARRY.run, n: o.touches || 3, hold: holdFor(a.speed, 0.2) }), go: [0, 0, 0.8] },
  // Trote com a bola: toques mais juntos, cabeça mais tempo em pé.
  'carry-jog': { ...N, noBall: 0, foot: 'auto', pt: 'Trote com a bola: toques curtos e cabeça em pé', run: 2.9, carry: 1, in: 0.1, out: 0.24, ...carry(CARRY.jog), dyn: (o, a) => carry({ ...CARRY.jog, n: o.touches || 3, hold: holdFor(a.speed, 0.3) }), go: [0, 0, 0.4] },
  // Pique com a bola: empurra longe e corre atrás; um toque a cada quatro passos.
  'carry-sprint': { ...N, noBall: 0, foot: 'auto', pt: 'Pique com a bola: toque longo a cada quatro passos', run: 6.6, carry: 1, in: 0.08, out: 0.2, ...carry(CARRY.sprint), dyn: (o, a) => carry({ ...CARRY.sprint, n: o.touches || 2, hold: holdFor(a.speed, 0.15) }), go: [0, 0, 1.6] },
};
void onR;
