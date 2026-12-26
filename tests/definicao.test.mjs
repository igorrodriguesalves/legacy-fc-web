// Nitidez da cena 3D (js/scene/quality.js, docs/DEFINICAO.md): com quantos pixels começa, quando desce, quando volta a subir.
// Aqui não há placa de vídeo: os tempos de quadro são inventados por um aparelho de mentira, com custo fixo + custo por pixel e tela que só troca de imagem de tantos em tantos ms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpPlan, deviceClass, drawSize, newTune, tuneStep, retune, Meter, TUNE, PIXELS, FIXED, SHARPNESS, sharp, setSharpness, onSharpness, openRenderer, createSharpness, quality } from '../js/scene/quality.js';

const FOLD = { w: 932, h: 704, dpr: 2448 / 932, touch: true }, near = (a, b, e = 0.02) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

/** Joga `secs` segundos num aparelho de mentira. cpu: ms fixos; gpu: ms por milhão de pixels; hz: tela; jam(t): ms a mais naquele instante. Devolve o rastro de mudanças. */
function play(dev, secs, { screen = FOLD, tune = null, cls = 'forte', high = '', t0 = 0, warm = 4, pref = 'auto', detail = true } = {}) {
  const plan = sharpPlan({ ...screen, cls, pref }), area = screen.w * screen.h / 1e6, meter = new Meter(warm), log = []; let s = tune || newTune({ steps: plan.ratios.length, step: plan.start, high, pixels: !plan.fixed, detail }), t = t0;
  while (t < t0 + secs) {
    const r = plan.ratios[s.step], heavy = { alta: 1.25, media: 1, baixa: 0.6 }[s.level], work = dev.cpu * heavy + dev.gpu(t) * r * r * area + (dev.jam?.(t) || 0), tick = 1000 / (dev.hz || 60), dt = Math.max(1, Math.ceil(work / tick - 0.02)) * tick;
    t += dt / 1000; const ms = meter.add(dt / 1000); if (ms === null) continue; const was = s; s = tuneStep(s, ms); if (s.step !== was.step || s.level !== was.level) { meter.reset(1.2); log.push({ t: +(t - t0).toFixed(1), step: s.step, level: s.level, why: s.why }); }
  }
  return { s, log, ratio: plan.ratios[s.step], plan };
}
const flat = (g) => () => g;

test('o Fold8 aberto começa com todos os pixels da tela, e não com 2,0', () => {
  const p = sharpPlan({ ...FOLD, cls: deviceClass({ gpu: 'Adreno (TM) 840', cores: 8, memory: 8, touch: true }) });
  assert.equal(p.start, 0); near(p.ratios[0], FOLD.dpr, 1e-9); assert.equal(p.fixed, false);
  assert.deepEqual(drawSize({ ...FOLD, ratio: p.ratios[0] }), [2448, 1849]); assert.deepEqual(drawSize({ ...FOLD, ratio: p.ratios[0], exact: [2448, 1848] }), [2448, 1848], 'vale o tamanho exato do navegador');
  assert.deepEqual(drawSize({ ...FOLD, ratio: p.ratios[0], exact: [1080, 2520] }), [2448, 1849], 'medida velha, de antes de abrir o aparelho, não vale');
});

test('classe do aparelho pelo nome da placa', () => {
  const is = (gpu, c, o = {}) => assert.equal(deviceClass({ gpu, cores: 8, memory: 8, touch: true, ...o }), c, gpu);
  for (const g of ['Adreno (TM) 840', 'Adreno (TM) 740', 'ANGLE (Qualcomm, Adreno (TM) 750, OpenGL ES 3.2)', 'Mali-G715', 'Mali-G720-Immortalis MC12', 'Mali-G1-Ultra', 'Apple GPU', 'ANGLE (Samsung Xclipse 940) on Vulkan']) is(g, 'forte');
  for (const g of ['Adreno (TM) 660', 'Adreno (TM) 720', 'Adreno (TM) 810', 'Mali-G78', 'Mali-G615 MC2', 'Mali-G68']) is(g, 'medio');
  for (const g of ['Adreno (TM) 610', 'Adreno (TM) 540', 'Mali-G57', 'Mali-G52 MC2', 'Mali-T830', 'PowerVR Rogue GE8320', 'Google SwiftShader']) is(g, 'fraco');
  is('', 'forte'); is('', 'medio', { memory: 6 }); is('', 'fraco', { memory: 2 });
  is('ANGLE (NVIDIA GeForce RTX 3060)', 'forte', { touch: false }); is('ANGLE (Intel, Intel(R) UHD Graphics 620)', 'medio', { touch: false }); is('ANGLE (Microsoft Basic Render Driver)', 'fraco', { touch: false });
});

test('os degraus: do cheio ao leve, sem passar do teto de pixels e sem descer de 1 no celular', () => {
  for (const [w, h, dpr, touch] of [[416, 537, 2.6, 1], [932, 640, 2.63, 1], [360, 800, 3, 1], [1280, 800, 2, 1], [1920, 1080, 1, 0], [2560, 1440, 1.5, 0], [3840, 2160, 1, 0], [5120, 2880, 2, 0]]) for (const cls of ['forte', 'medio', 'fraco']) {
    const p = sharpPlan({ w, h, dpr, touch: !!touch, cls }), B = touch ? PIXELS.touch : PIXELS.desk, px = (r) => r * r * w * h;
    assert.ok(px(p.ratios[0]) <= B.auto * 1.001, `${w}×${h}: ${px(p.ratios[0])}`); for (let i = 1; i < p.ratios.length; i++) assert.ok(p.ratios[i] < p.ratios[i - 1]);
    assert.ok(px(p.ratios[p.start]) <= B[cls] * 1.03 || p.start === p.ratios.length - 1); assert.ok(p.ratios.at(-1) >= (touch ? Math.min(1, p.ratios[0]) : 0.4) - 1e-9);
  }
  assert.ok(sharpPlan({ w: 412, h: 915, dpr: 2.625, cls: 'fraco' }).start > 0, 'aparelho fraco não começa no cheio');
});

test('escolhas do jogador: Máxima é a tela inteira, Equilibrada uns 58% dos pixels, Econômica uns 25%; nenhuma se ajusta sozinha', () => {
  const r = (pref, o = FOLD) => { const p = sharpPlan({ ...o, pref, cls: 'fraco' }); assert.equal(p.fixed, true); assert.equal(p.ratios.length, 1); return p.ratios[0]; };
  near(r('maxima'), FOLD.dpr, 1e-9); near(r('equilibrada') ** 2 / FOLD.dpr ** 2, 0.58, 0.01); near(r('economica') ** 2 / FOLD.dpr ** 2, 0.25, 0.01);
  const pc = { w: 1920, h: 1080, dpr: 1, touch: false }; assert.equal(r('maxima', pc), 2); assert.equal(r('equilibrada', pc), 1); assert.equal(r('economica', pc), 0.75); assert.ok(FIXED.economica < FIXED.equilibrada);
});

test('aparelho de topo: fica no cheio e não mexe em nada', () => { const { s, log } = play({ cpu: 5, gpu: flat(1.6) }, 180); assert.equal(s.step, 0); assert.deepEqual(log, []); });

test('engasgo de carregar cena não derruba a nitidez', () => {
  const jam = (t) => (t < 1.5 ? 420 : t > 10 && t < 10.6 ? 180 : Math.abs(t - 20) < 0.02 ? 900 : t % 7 < 0.02 ? 60 : 0), { s, log } = play({ cpu: 5, gpu: flat(1.6), jam }, 120);
  assert.equal(s.step, 0); assert.deepEqual(log, []);
});

test('aparelho fraco de verdade desce rápido, para onde aguenta, e sossega', () => {
  const screen = { w: 412, h: 915, dpr: 2.625, touch: true }, { s, log, ratio } = play({ cpu: 7, gpu: flat(14) }, 240, { screen, cls: 'medio' });
  assert.ok(s.step > 0); assert.equal(s.level, 'media', 'resolvido só com pixel'); assert.ok(log[0].t < 12, `primeira descida em ${log[0].t} s`); assert.ok(7 + 14 * ratio * ratio * 0.377 <= 1000 / 45 + 0.5, `ficou em ${ratio}`);
  assert.ok(log.length <= 12, JSON.stringify(log)); const last = play({ cpu: 7, gpu: flat(14) }, 300, { screen, cls: 'medio', tune: s, t0: 240 }).log; assert.ok(last.length <= 2, `ainda oscila: ${JSON.stringify(last)}`);
});

test('lentidão que passa (celular quente, aplicativo atrás): desce e depois volta ao cheio', () => {
  const { s, log } = play({ cpu: 5, gpu: (t) => (t > 20 && t < 50 ? 7 : 1.6) }, 160); assert.ok(log.some((q) => q.why === 'desceu')); assert.equal(s.step, 0, JSON.stringify(log)); assert.ok(log.some((q) => q.why === 'subiu'));
});

test('subida que não se sustenta: volta, e a próxima tentativa demora cada vez mais', () => {
  const { log } = play({ cpu: 5, gpu: flat(3.6) }, 600), ups = log.filter((q) => q.why === 'subiu').map((q) => q.t), backs = log.filter((q) => q.why === 'voltou'); assert.ok(ups.length >= 2 && ups.length <= 4, JSON.stringify(log)); assert.ok(backs.length <= 3);
  for (let i = 2; i < ups.length; i++) assert.ok(ups[i] - ups[i - 1] > (ups[i - 1] - ups[i - 2]) * 1.5, `intervalos ${ups}`);
});

test('gargalo que não é pixel: a nitidez volta, e só sai detalhe se estiver abaixo de 28 por segundo', () => {
  const a = play({ cpu: 30, gpu: flat(0.3) }, 90); assert.equal(a.s.step, 0, JSON.stringify(a.log)); assert.equal(a.s.level, 'media'); assert.ok(a.log.some((q) => q.why === 'nao-e-pixel')); assert.ok(a.log.length <= 2);
  const b = play({ cpu: 47, gpu: flat(0.3) }, 90); assert.equal(b.s.step, 0, JSON.stringify(b.log)); assert.equal(b.s.level, 'baixa');
});

test('economia de energia que trava em 30 por segundo não estraga a imagem', () => { const { s } = play({ cpu: 4, gpu: flat(1), hz: 30 }, 120); assert.equal(s.step, 0); assert.equal(s.level, 'media'); });

test('qualidade alta sozinha: celular só com tela rápida sobrando; computador com folga; uma vez só', () => {
  assert.equal(play({ cpu: 3, gpu: flat(0.8), hz: 120 }, 40, { high: 'medida' }).s.level, 'alta'); assert.equal(play({ cpu: 3, gpu: flat(0.8), hz: 60 }, 40, { high: 'medida' }).s.level, 'media'); assert.equal(play({ cpu: 3, gpu: flat(0.8) }, 40, { high: 'folga' }).s.level, 'alta');
  const { s, log } = play({ cpu: 14.5, gpu: flat(0.3) }, 200, { high: 'folga' }); assert.equal(log.filter((q) => q.level === 'alta').length, 1); assert.notEqual(s.level, 'alta');
});

test('quem escolheu na mão não é mexido', () => { const { s, log } = play({ cpu: 5, gpu: flat(30) }, 120, { pref: 'maxima', detail: false }); assert.equal(s.step, 0); assert.deepEqual(log, []); });

test('trocar de cena recomeça a conta sem perder o que aprendeu; a decisão não guarda nada fora do estado', () => {
  const s = Object.freeze(newTune({ steps: 5, step: 2, fails: 3 })), k = JSON.stringify(s), a = tuneStep(s, 40), b = tuneStep(s, 40); assert.equal(JSON.stringify(s), k); assert.deepEqual(a, b); let q = s; for (let i = 0; i < 100; i++) q = tuneStep(q, 12); assert.equal(q.step, 2, 'depois de três subidas falhas não tenta mais');
  q = retune(q); assert.equal(q.step, 2); assert.equal(q.fails, 2); for (let i = 0; i < TUNE.up * 16; i++) q = tuneStep(q, 12); assert.equal(q.step, 1, 'na cena nova, tenta de novo');
});

test('o medidor: ignora aquecimento, volta de outra aba e engasgo solto; lentidão extrema conta', () => {
  const m = new Meter(1), run = (n, dt) => { let v = null; for (let i = 0; i < n; i++) v = m.add(dt) ?? v; return v; }; assert.equal(run(60, 1 / 60), null, 'aquecendo'); near(run(140, 1 / 60), 16.67, 0.1); m.reset(0); assert.equal(m.add(5), null); assert.equal(run(30, 1 / 60), null, 'voltou de outra aba: aquece de novo');
  m.reset(0); const slow = run(40, 0.4); near(slow, 400, 1); assert.equal(m.add(NaN), null); assert.equal(m.add(0), null);
});

test('a escolha é avisada, e valor estranho é ignorado', () => { let n = 0; const off = onSharpness(() => n++); setSharpness('equilibrada'); assert.equal(sharp.pref, 'equilibrada'); setSharpness('xpto'); assert.equal(sharp.pref, 'equilibrada'); assert.equal(n, 1); off(); setSharpness('auto'); assert.equal(n, 1); assert.equal(SHARPNESS.length, 4); });

test('aparelho que recusa a suavização abre sem ela; se recusar tudo, o erro sobe para a tela de aviso', () => {
  const asked = []; assert.equal(openRenderer((o) => { asked.push(o.antialias); if (o.antialias) throw new Error('não'); return 'ok'; }), 'ok'); assert.deepEqual(asked, [quality.msaa, false]); assert.throws(() => openRenderer(() => { throw new Error('sem WebGL'); }), /sem WebGL/);
});

test('uma janela ruim sozinha não desce; um soluço por segundo não entra na conta; um engasgo longo nem conta como tempo', () => {
  let s = newTune({ steps: 5 }); for (let i = 0; i < 20; i++) s = tuneStep(s, i % 2 ? 15 : 45); assert.equal(s.step, 0);
  const m = new Meter(0), ms = []; for (let i = 0; i < 600; i++) { const v = m.add(i % 60 === 59 ? 0.2 : 1 / 60); if (v !== null) ms.push(v); } assert.ok(ms.length >= 4); for (const v of ms) near(v, 16.67, 0.2);
  m.reset(0); const long = []; for (let i = 0; i < 400; i++) { const v = m.add(i % 6 === 5 ? 0.4 : 1 / 60); if (v !== null) long.push(v); } for (const v of long) near(v, 16.67, 0.2);
});

test('ligação com o renderizador: começa cheia, desce e volta, guarda por cena, obedece à escolha e sempre redesenha o que apagou', () => {
  const G = globalThis, old = { window: G.window, matchMedia: G.matchMedia }; G.window = { devicePixelRatio: 2448 / 932 }; G.matchMedia = (q) => ({ matches: /coarse/.test(q) });
  try {
    const canvas = { width: 300, height: 150, clientWidth: 932, clientHeight: 704 }, gl = { SAMPLES: 1, RENDERER: 2, getExtension: () => null, getParameter: (k) => (k === 1 ? 4 : 'Adreno (TM) 840'), getContextAttributes: () => ({ antialias: true }) };
    let drawn = 0; const renderer = { getContext: () => gl, setDrawingBufferSize(w, h, r) { canvas.width = Math.floor(w * r); canvas.height = Math.floor(h * r); } }, C = createSharpness({ renderer, canvas, on: true, redraw: () => drawn++ }), run = (ms, s) => { let hit = 0; for (let t = 0; t < s; t += ms / 1000) hit += C.frame(ms / 1000) ? 1 : 0; return hit; };
    C.fit(932, 704); assert.deepEqual([canvas.width, canvas.height], [2448, 1849]); assert.equal(sharp.samples, 4); assert.equal(sharp.cls, 'forte');
    assert.equal(run(16.7, 30), 0); assert.equal(run(33, 6), 1); assert.ok(canvas.width < 2000, `${canvas.width}`); assert.equal(sharp.width, canvas.width);
    C.area(0.4); assert.ok(run(16.7, 40) >= 2); assert.equal(canvas.width, 2448, 'voltou ao cheio'); C.scene('match'); run(33, 9); const low = canvas.width; assert.ok(low < 2448); C.scene('club'); assert.equal(canvas.width, 2448, 'o clube lembra do dele'); C.scene('match'); assert.equal(canvas.width, low, 'e a partida também');
    const n = drawn; setSharpness('economica'); assert.ok(Math.abs(canvas.width - 1224) <= 1); assert.ok(drawn > n); assert.equal(run(60, 60), 0, 'escolha do jogador não desce sozinha'); setSharpness('maxima'); assert.equal(canvas.width, 2448); setSharpness('auto'); assert.equal(canvas.width, 2448);
    C.fit(416, 960); assert.ok(Math.abs(canvas.width - 1093) <= 1); C.dispose(); const w = canvas.width; setSharpness('economica'); assert.equal(canvas.width, w, 'cena encerrada não escuta mais'); setSharpness('auto');
  } finally { G.window = old.window; G.matchMedia = old.matchMedia; if (!old.window) delete G.window; if (!old.matchMedia) delete G.matchMedia; }
});

test('automático guarda a nitidez estável entre sessões, sem misturar postura, clube e partida', (t) => {
  const db = new Map();
  for (const [k, value] of Object.entries({
    window: { devicePixelRatio: 2.63 }, matchMedia: () => ({ matches: true }),
    localStorage: { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, k, old) : delete globalThis[k]);
  }
  const open = () => {
    const canvas = {}, renderer = { getContext: () => ({ getExtension: () => null, getParameter: () => 'Adreno 840' }), setDrawingBufferSize() {} };
    const c = createSharpness({ renderer, canvas }); c.fit(932, 640); return c;
  };
  const a = open(); a.scene('match');
  for (let i = 0; i < 260; i++) a.frame(0.033);
  const step = a.info().step;
  assert.ok(step > 0);
  for (let i = 0; i < 550; i++) a.frame(0.020);
  a.dispose();
  const b = open();
  assert.equal(b.info().step, 0);
  b.scene('match'); assert.equal(b.info().step, step);
  b.fit(416, 537); assert.equal(b.info().step, 0);
  b.dispose();
  assert.deepEqual([...db.keys()], ['legacyfc.automatico.v1']);
});
