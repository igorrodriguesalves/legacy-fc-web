// Variações do corpo acima da cintura. Seguem o relógio e o lado do próprio
// gesto, inclusive na câmera lenta. Não escrevem passos, alvos, apoios ou raiz.
import { C } from './actors-moves.js';

const gestures = Object.create(null);
function group(names, fn) { for (const name of names.split(' ')) gestures[name] = fn; }
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const hit = (w, t, peak, rise, fall) => w * smooth(t < peak ? 1 + (t - peak) / rise : 1 - (t - peak) / fall);

// Canais contíguos a partir de Ls ou Rs. Uma mão já presa por um alvo, como a que
// segura a bola, não recebe a variação de braço livre.
function arm(p, k, w, forward, open, bend, twist, wrist) {
  w *= 1 - p[k + 8];
  if (!w) return;
  p[k] += forward * w; p[k + 1] += open * w; p[k + 2] += twist * w;
  p[k + 3] = Math.max(0, Math.min(144, p[k + 3] + bend * w));
  p[k + 4] += wrist * w;
}

// O ombro engana o marcador, a mão do lado de fora amortece o corte. Na
// pedalada dupla a finta troca de lado outra vez antes do toque de saída.
group('step-over step-over-double elastico body-feint fake-shot nutmeg vaca half-moon sombrero lambreta', (p, w, t, c, l, r, m, name) => {
  const fake = hit(w, t, c * .84, c * .8, .21), go = hit(w, t, c + .23, .19, .25);
  const roll = name === 'step-over-double' ? hit(w, t, c * .4, .16, .14) : 0;
  arm(p, l, fake - roll, 18, 20, -13, 13, -20);
  arm(p, r, fake - roll, -18, 5, 20, -16, 15);
  arm(p, r, go, 16, 23, -12, 7, -22);
  p[C.sr] += m * (9 * fake - 7 * go - 8 * roll);
  p[C.hy] += m * (14 * fake - 21 * go - 15 * roll);
});
group('cut-inside cut-outside croqueta drag-back stop-go cruyff heel-chop roulette trap-turn brake-cut brake-stop', (p, w, t, c, l, r, m, name, side) => {
  const load = hit(w, t, c * .72, c * .7, .16), out = hit(w, t, c + .16, .18, .23);
  arm(p, side > 0 ? r : l, load, 19, 22, -10, 8, -18);
  arm(p, side > 0 ? l : r, out, -27, 16, 18, -16, 26);
  p[C.hy] += m * side * (24 * out - 13 * load);
  p[C.sr] += m * side * (7 * load - 8 * out);
});

// Passe curto usa o braço de apoio como contrapeso. No lançamento o braço
// continua o arco para trás e o queixo sobe para acompanhar o destino da bola.
group('pass-inside pass-firm pass-first pass-outside pass-heel pass-no-look pass-stretch pass-layoff pass-rabona pass-scoop', (p, w, t, c, l, r, m, name) => {
  const open = hit(w, t, c * .82, c * .9, .23), swing = hit(w, t, c + .12, .17, .24);
  arm(p, l, open, 14, 20, -11, 9, -12);
  arm(p, r, swing, 23, 8, 17, -14, 16);
  p[C.sy] += m * (6 * open - 8 * swing);
  p[C.hy] += m * (name === 'pass-no-look' ? -18 * open : 12 * swing);
  p[C.hp] -= 10 * swing;
});
group('pass-long pass-switch pass-through cross-run cross-low cross-outside shot-chip shot-outside shot-rabona', (p, w, t, c, l, r, m) => {
  const reach = hit(w, t, c * .64, c * .65, c * .65), chase = hit(w, t, c + .21, .23, .38);
  arm(p, l, reach, 19, 21, -13, 7, -15);
  arm(p, l, chase, -22, 7, 14, -15, 19);
  arm(p, r, chase, 22, 4, 16, -11, 13);
  p[C.hp] += 7 * reach - 15 * chase; p[C.hy] -= m * 13 * chase;
});

// O domínio amortece a chegada. Depois do toque o olhar procura o próximo passe.
group('trap-inside trap-sole trap-instep trap-outside trap-run trap-thigh flick-up sole-roll shield-hold', (p, w, t, c, l, r, m) => {
  const brace = hit(w, t, c, Math.max(.14, c), .23), scan = hit(w, t, c + .27, .2, .32);
  arm(p, l, brace, 9, 29, -8, 13, -17);
  arm(p, r, brace, -10, 13, 14, -9, 22);
  p[C.hp] += 9 * brace - 14 * scan; p[C.hy] += m * 24 * scan;
});
group('trap-chest trap-chest-jump pass-chest', (p, w, t, c, l, r) => {
  const spread = hit(w, t, c - .04, c, .16), wrap = hit(w, t, c + .15, .14, .32);
  arm(p, l, spread, -22, 18, -9, 17, -12); arm(p, r, spread, -15, 24, -12, 12, -14);
  arm(p, l, wrap, 23, -10, 12, -18, 15); arm(p, r, wrap, 16, -9, 19, -15, 9);
});

// Impulso e aterrissagem. A testa e o peito continuam nas âncoras da ficha.
group('header-jump header-run header-stand header-down header-flick header-glance pass-head trap-head header-duel', (p, w, t, c, l, r) => {
  const lift = hit(w, t, c - .12, .22, .19), snap = hit(w, t, c + .095, .15, .27);
  arm(p, l, lift, 31, 8, 21, -13, 14); arm(p, r, lift, 22, 16, 12, -12, 17);
  arm(p, l, snap, -25, 15, -14, 13, -25); arm(p, r, snap, -19, 10, -7, 12, -21);
});

// Na linha, duas palmadas nas luvas e braços abertos. Fora da pequena área,
// dois sinais de ajuste da barreira, com o rosto virando para o último homem.
group('gk-ready gk-arms gk-split', (p, w, t, c, l, r, m, name) => {
  const slap = hit(w, t, c, .12, .13) + hit(w, t, c + .24, .11, .15), ready = hit(w, t, c + .57, .26, .5);
  p[C.Lq] += 24 * slap; p[C.Rq] += 22 * slap; p[C.hp] += 10 * slap;
  arm(p, l, ready, 6, 7, 24, -9, -20); arm(p, r, ready, -4, 4, 14, -8, -18);
  if (name === 'gk-arms') p[C.hy] += m * 17 * (slap - ready);
});
group('gk-organize gk-point gk-shout team-up point-pass', (p, w, t, c, l, r, m) => {
  const call = hit(w, t, c, .27, .29), again = hit(w, t, c + .56, .21, .30), settle = hit(w, t, c + 1.16, .38, .4);
  arm(p, l, call + again, 28, 13, 26, -16, 32);
  arm(p, r, call - again, 13, 17, 7, -16, -32);
  arm(p, r, settle, -14, -14, 25, 8, 24);
  p[C.hy] += m * (20 * again - 13 * settle); p[C.hp] += 9 * call - 5 * again;
});
// Fora do filtro de atraso dos punhos para que a luva volte à orientação
// exata da defesa antes do contato, até na câmera lenta.
const catches = new Set('gk-dive gk-dive-high gk-dive-mid gk-dive-low gk-catch-high gk-catch-chest gk-scoop gk-smother gk-punch gk-punch-one gk-tip-over'.split(' '));
export function openGloves(a, A) {
  if (!catches.has(A.name) || a.holding || A.t >= A.contact * .7) return;
  const ready = hit(a.soft, A.t, A.contact * .42, A.contact * .42, A.contact * .28);
  a.P[C.Lq] -= 28 * ready; a.P[C.Rq] -= 22 * ready;
}

// Chamadas e respostas de quem está sem a bola.
group('ask-ball ask-feet crowd-call raise-crowd', (p, w, t, c, l, r, m) => {
  const wave = hit(w, t, c + .12, .18, .21) - hit(w, t, c + .41, .18, .24);
  arm(p, r, wave, -10, 19, 12, 16, -28);
  arm(p, l, Math.abs(wave), 15, 14, -4, 7, 16);
  p[C.hy] += 16 * wave * m;
});
group('watch-ball look-flag relief lament gk-frozen gk-beaten', (p, w, t, c, l, r, m) => {
  const hope = hit(w, t, c, .27, .32), drop = hit(w, t, c + .47, .36, .5);
  arm(p, l, hope, 23, 18, 7, 11, -12); arm(p, r, hope, 13, 12, 14, 7, -15);
  p[C.hp] += 16 * drop - 8 * hope; p[C.hr] += 9 * drop * m;
});

// Depois de erguer os braços, puxa o punho e responde à arquibancada.
group('arms celebrate fist gk-celebrate roar run-arms', (p, w, t, c, l, r, m, name, side, style) => {
  if (name === 'celebrate' && style && style !== 'arms' && style !== 'fist') return;
  const first = hit(w, t, c + .38, .26, .29), second = hit(w, t, c + .86, .24, .36);
  arm(p, r, first, -46, 16, 59, -24, 24); arm(p, l, second, -34, 19, 45, -18, 20);
  p[C.sr] += m * (7 * first - 6 * second); p[C.hp] += 14 * first - 7 * second;
  p[C.hy] += m * (21 * first - 20 * second);
});

// O mesmo lado do corpo que o motor escolheu para a perna vale para o gesto.
// A intensidade segue a transição do ator e a preferência de movimento reduzido.
export function gestureDetail(a, A, w) {
  const fn = gestures[A.name];
  if (!fn || a.holding || a.holdW > .01 || a.P[C.gnd] > 0) return;
  const m = A.m, k = w * a.soft * (A.o.plain ? 1 : .82 + .28 * a.rnd);
  fn(a.P, k, A.t, A.contact, m > 0 ? C.Ls : C.Rs, m > 0 ? C.Rs : C.Ls, m, A.name, A.spec?.side || 1, A.o.style);
}
