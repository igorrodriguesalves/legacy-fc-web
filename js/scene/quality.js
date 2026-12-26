// Qualidade gráfica (contrato, seção 21; a nitidez está em docs/DEFINICAO.md). Um objeto só: a cena e as frentes de detalhe leem daqui, a interface escolhe.
//   quality.level    'alta' | 'media' | 'baixa' em vigor     quality.pref  o que o jogador escolheu ('auto' ou um nível)
//   quality.near     0..1 detalhe de perto                   quality.crowd  0..1 riqueza da torcida (não é a lotação: essa é da simulação)
//   quality.shadows  lado do mapa de sombra em px            quality.msaa   suavização de serrilhado (só vale ao abrir o jogo)
//   quality.ratio e quality.sharpen: ampliação de tela comum (densidade 1); a densidade da tela é da NITIDEZ, abaixo
//
// NITIDEZ: quantos pixels a cena desenha por px de CSS. sharp.pref: 'auto' | 'maxima' | 'equilibrada' | 'economica'. Tudo que decide é função pura (deviceClass, sharpPlan, tuneStep, Meter), provada em tests/definicao.test.mjs.
const LEARNED = 'legacyfc.automatico.v1';
const KEY = 'legacyfc.grafico.v1', SHARP_KEY = 'legacyfc.nitidez.v1';
export const LEVELS = ['auto', 'alta', 'media', 'baixa', 'ultra'];
export const SHARPNESS = ['auto', 'maxima', 'equilibrada', 'economica'];
const SET = {
  alta: { near: 1, crowd: 1, shadows: 4096, ratio: 2, sharpen: 1.5, msaa: true },
  media: { near: 1, crowd: 0.8, shadows: 2048, ratio: 2, sharpen: 1, msaa: true },
  baixa: { near: 0, crowd: 0.5, shadows: 1024, ratio: 1, sharpen: 1, msaa: false },
};
const listeners = new Set(), sharpEars = new Set();
const tell = (set, v) => { for (const fn of [...set]) try { fn(v); } catch (err) { console.error(err); } };

export const quality = { pref: 'auto', level: 'media', ultra: false, ...SET.media };

function use(level) {
  // Ultra soma materiais à Alta. O ajuste de nitidez continua independente.
  // Nunca se entra em Ultra por uma medição automática da taxa de quadros.
  const ultra = level === 'ultra' && quality.pref === 'ultra';
  if (ultra) level = 'alta';
  if (!SET[level]) return;
  const same = quality.level === level;
  Object.assign(quality, SET[level], { level, ultra });
  if (!same) tell(listeners, quality);
}
/** Escolha do jogador, guardada no aparelho. 'auto' recomeça do meio e se ajusta sozinha. */
export function setQuality(pref) {
  if (!LEVELS.includes(pref)) return;
  quality.pref = pref;
  try { localStorage.setItem(KEY, JSON.stringify({ level: pref })); } catch { /* ok */ }
  const old = quality.level;
  use(pref === 'auto' ? 'media' : pref);
  if (old === quality.level) tell(listeners, quality);
}
/** Só no automático: a cena sobe ou desce o nível conforme o tempo de quadro. */
export function autoLevel(level) { if (quality.pref === 'auto') use(level); }
/** Avisa quando o nível ou a escolha muda. Devolve quem cancela. */
export function onQuality(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Computador com folga aparente: só aí o automático tenta a qualidade alta sem medir tela rápida. */
export const strong = () => { try { return matchMedia('(hover: hover) and (pointer: fine)').matches && (navigator.hardwareConcurrency || 4) >= 6; } catch { return false; } };

// ---------------------------------------------------------------------------------------------------------------------
// NITIDEZ: as contas (puras)
// ---------------------------------------------------------------------------------------------------------------------
/** Teto de pixels por quadro no automático e na Máxima, e com quantos o automático COMEÇA em cada classe de aparelho. */
export const PIXELS = { touch: { auto: 5.5e6, max: 7e6, forte: 5.5e6, medio: 2.2e6, fraco: 1.1e6 }, desk: { auto: 9e6, max: 9e6, forte: 9e6, medio: 4.2e6, fraco: 2.1e6 } };
const RUNGS = [1, 0.86, 0.74, 0.62, 0.5, 0.4, 0.33];      // degraus do automático (lado da imagem): 100%, 74%, 55%, 38%, 25%, 16% e 11% dos pixels
export const FIXED = { equilibrada: 0.76, economica: 0.5 };  // fração do lado: 58% e 25% dos pixels

/** Classe do aparelho pelo nome da placa de vídeo; sem nome conhecido, 'medio'. Só escolhe por onde o automático começa: quem manda depois é a medida. */
export function deviceClass({ gpu = '', cores = 4, memory = 0, touch = false } = {}) {
  const g = String(gpu).toLowerCase(), num = (re) => { const m = re.exec(g); return m ? +m[1] : NaN; };
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(g)) return 'fraco';
  let n = num(/adreno[^0-9]*(\d{3})/); if (n) return n >= 820 || (n >= 730 && n < 800) ? 'forte' : n >= 620 ? 'medio' : 'fraco';
  if (/immortalis|mali-g1-/.test(g)) return 'forte';
  n = num(/mali-g(\d+)/); if (n) return n >= 700 ? 'forte' : n >= 600 || (n >= 76 && n < 100) || n === 68 ? 'medio' : 'fraco';
  if (/mali|powervr sgx|powervr rogue/.test(g)) return 'fraco';
  n = num(/xclipse[^0-9]*(\d{3})/); if (n) return n >= 940 ? 'forte' : 'medio';
  if (/apple/.test(g)) return 'forte';
  if (!touch && /nvidia|geforce|rtx|gtx|radeon rx|radeon pro|intel.*arc/.test(g)) return 'forte';
  if (touch && memory >= 8 && cores >= 8 && !/adreno|mali|intel/.test(g)) return 'forte';      // navegador que esconde o nome: vai pela memória e pelos núcleos
  return (touch && memory && memory <= 3) || cores <= 2 ? 'fraco' : 'medio';
}

/** Os degraus de densidade para uma tela de w × h px de CSS. → { ratios: do mais nítido ao mais leve, start: por onde começar, fixed: escolha do jogador (não se ajusta) } */
export function sharpPlan({ w, h, dpr = 1, pref = 'auto', cls = 'medio', touch = true, sharpen = 1 }) {
  const area = Math.max(1, w * h), B = touch ? PIXELS.touch : PIXELS.desk, cap = (px) => Math.sqrt(px / area);
  if (pref === 'maxima') return { ratios: [Math.min(Math.max(dpr, touch ? 1 : Math.min(2, dpr * 2)), cap(B.max))], start: 0, fixed: true };
  const top = Math.min(Math.max(dpr, touch ? 1 : sharpen), cap(B.auto));
  const floor = Math.min(top, area > 1.5e6 ? 0.75 : 1), ratios = [];      // janela grande de computador aceita um pouco menos que 1; celular nunca
  if (FIXED[pref]) return { ratios: [Math.max(pref === 'economica' ? floor : Math.min(1, top), Math.min(dpr, cap(B.auto)) * FIXED[pref])], start: 0, fixed: true };
  for (const k of RUNGS) { const r = Math.max(floor, top * k); if (!ratios.length || r < ratios.at(-1) * 0.97) ratios.push(r); }
  let start = ratios.findIndex((r) => r * r * area <= B[cls] * 1.02); if (start < 0) start = ratios.length - 1;
  return { ratios, start, fixed: false };
}

/** Tamanho do desenho em pixels inteiros. Na densidade cheia vale o tamanho exato que o navegador informa (`exact`): um pixel de diferença já borra a tela inteira. */
export function drawSize({ w, h, ratio, dpr = 1, exact = null }) {
  if (Math.abs(ratio - dpr) < 1e-3) { const W = Math.round(w * dpr), H = Math.round(h * dpr); if (exact && Math.abs(exact[0] - W) <= 3 && Math.abs(exact[1] - H) <= 3) return [exact[0], exact[1]]; return [W, H]; }
  return [Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio))];
}

/** Os números do automático. Tempos de quadro em ms, janelas de 2 s. */
export const TUNE = {
  slow: 22,      // acima disto (menos de 45 quadros por segundo) a janela é ruim
  ok: 18.2,      // até aqui (55 ou mais) a janela é boa; entre os dois, fica como está
  fast: 11,      // tela rápida sobrando: só aí o celular tenta a qualidade alta
  detail: 36,    // abaixo de 28 por segundo, quando pixel não resolve, sai detalhe (aparelho travado em 30 pela economia de energia não perde nada)
  bad: 2,        // janelas ruins seguidas para descer
  up: 3,         // janelas boas seguidas para subir um degrau; cada subida que não se sustenta multiplica por 4 (3, 12, 48), e depois de três não tenta mais
  relapse: 30,   // voltou a ficar ruim até 30 janelas (1 min) depois de subir: a subida não se sustentou
  gain: 0.1,     // descer tem que render 10% no tempo de quadro; senão o gargalo não é pixel e a nitidez volta
};
const LOWER = { alta: 'media', media: 'baixa' };

/** Estado do automático. steps: quantos degraus há; pixels, detail: o que ele pode mexer; high: 'medida' (tela rápida) | 'folga' (computador) | '' */
export function newTune({ steps = 1, step = 0, level = 'media', pixels = true, detail = true, high = '', fails = 0 } = {}) {
  return { steps, step: Math.max(0, Math.min(step, steps - 1)), level, pixels, detail, high, bad: 0, good: 0, fails, since: 1e9, fell: null, stuck: false, why: '' };
}
/** Uma janela medida (ms: tempo de quadro típico) → novo estado. `why` diz o que mudou: 'desceu' | 'subiu' | 'voltou' | 'nao-e-pixel' | 'menos-detalhe' | 'mais-detalhe' | ''. Pura: não guarda nada fora do estado. */
export function tuneStep(s, ms) {
  const n = { ...s, why: '', since: s.since + 1 }, need = n.fails > 2 ? Infinity : TUNE.up * 4 ** n.fails;
  if (ms <= TUNE.ok) {
    n.bad = 0; n.good++; n.fell = null;
    if (n.pixels && !n.stuck && n.step > 0) { if (n.good >= need) Object.assign(n, { step: n.step - 1, good: 0, since: 0, why: 'subiu' }); }
    else if (n.detail && n.high && n.level === 'media' && n.step === 0 && n.good >= TUNE.up && (n.high === 'folga' || ms <= TUNE.fast)) Object.assign(n, { level: 'alta', high: '', good: 0, why: 'mais-detalhe' });      // uma vez só: não oscila
    return n;
  }
  n.good = 0; if (ms <= TUNE.slow) { n.bad = 0; n.fell = null; return n; }
  n.bad++;
  if (n.pixels && n.since <= TUNE.relapse && (n.since <= 2 || n.bad >= TUNE.bad)) return Object.assign(n, { step: Math.min(n.steps - 1, n.step + 1), fails: n.fails + 1, bad: 0, since: 1e9, fell: null, why: 'voltou' });
  if (n.bad < TUNE.bad) return n;
  n.bad = 0;
  if (n.detail && n.level === 'alta') return Object.assign(n, { level: 'media', high: '', why: 'menos-detalhe' });
  if (n.fell && ms > n.fell.ms * (1 - TUNE.gain)) { Object.assign(n, { step: n.fell.step, stuck: true, fell: null, why: 'nao-e-pixel' }); }
  else if (n.pixels && !n.stuck && n.step < n.steps - 1) return Object.assign(n, { fell: { ms, step: n.step }, step: Math.min(n.steps - 1, n.step + (ms >= 50 ? 3 : ms >= 30 ? 2 : 1)), why: 'desceu' });
  if (ms > TUNE.detail && n.detail && LOWER[n.level]) Object.assign(n, { level: LOWER[n.level], fell: null, why: 'menos-detalhe' });
  return n;
}
/** Outra cena ou outra área livre: a conta recomeça, no degrau em que estava. */
export const retune = (s, o = {}) => newTune({ ...s, fails: Math.max(0, s.fails - 1), ...o });

/** Junta tempos de quadro (s) e devolve, a cada 2 s, o tempo típico em ms (média sem os 10% piores) ou null. Ignora o aquecimento, a volta de outra aba e engasgo solto (compilar, carregar cena); três quadros longos seguidos já são lentidão de verdade. */
export class Meter {
  constructor(warm = 4) { this.buf = new Float32Array(1024); this.reset(warm); }
  reset(warm = 1.2) { this.warm = warm; this.n = 0; this.sum = 0; this.row = 0; }
  add(dt) {
    if (!(dt > 0)) return null; if (dt > 2) { this.reset(1.2); return null; }
    if (dt > 0.25) { if (++this.row < 3) { this.warm = Math.max(this.warm, 0.5); return null; } } else this.row = 0;
    if (this.warm > 0) { this.warm -= dt; return null; }
    this.buf[this.n++] = dt; this.sum += dt; if ((this.sum < 2 || this.n < 8) && this.sum < 4 && this.n < 1024) return null;
    const a = this.buf.slice(0, this.n).sort(), k = Math.max(1, Math.ceil(this.n * 0.9)); let t = 0; for (let i = 0; i < k; i++) t += a[i];
    this.n = 0; this.sum = 0; return t / k * 1000;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// NITIDEZ: a escolha e a ligação com o renderizador
// ---------------------------------------------------------------------------------------------------------------------
/** O que está valendo agora; a cena escreve, a interface lê. ratio: px desenhados por px de CSS; full: densidade da tela; samples: amostras da suavização (0 = desligada). */
export const sharp = { pref: 'auto', forced: false, ratio: 0, full: 0, width: 0, height: 0, samples: 0, cls: '', why: '' };
const ALIAS = { max: 'maxima', maxima: 'maxima', equilibrada: 'equilibrada', eq: 'equilibrada', economica: 'economica', eco: 'economica', auto: 'auto' };
/** Escolha do jogador, guardada no aparelho. */
export function setSharpness(pref) {
  if (!SHARPNESS.includes(pref)) return; sharp.pref = pref; sharp.forced = false;
  try { localStorage.setItem(SHARP_KEY, pref); } catch { /* ok */ }
  tell(sharpEars, sharp);
}
/** Avisa quando a escolha ou o que está valendo muda. Devolve quem cancela. */
export function onSharpness(fn) { sharpEars.add(fn); return () => sharpEars.delete(fn); }

/** Pontos de canvas por ponto do atlas nas placas e letreiros: 2; em aparelho fraco ou qualidade baixa, 1. */
export const fineArt = () => (quality.level === 'baixa' || (sharp.cls === 'fraco' && sharp.pref !== 'maxima') ? 1 : 2);

/** Abre o renderizador com o que o aparelho aceitar: suavização e placa forte; sem suavização; o básico. `make(opções)` cria o WebGLRenderer. */
export function openRenderer(make) {
  let err; for (const o of [{ antialias: quality.msaa, powerPreference: 'high-performance' }, { antialias: false, powerPreference: 'high-performance' }, { antialias: false }]) try { return make(o); } catch (e) { err = e; }
  throw err;
}
const gpuName = (gl) => { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { return ''; } };

/**
 * Nitidez de uma cena. on: se ajusta sozinha (desligado nos prints automáticos); redraw(): redesenha já, porque trocar o tamanho apaga o canvas.
 * fit(w, h): tamanho novo em px de CSS. frame(dt): um quadro; true se a densidade mudou e é preciso desenhar. scene(nome): entrou ou saiu da partida. area(fração livre da tela): painel recolhido ou aberto.
 */
export function createSharpness({ renderer, canvas, on = true, redraw }) {
  const gl = renderer.getContext(), touch = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch { return true; } })(), nav = typeof navigator === 'undefined' ? {} : navigator;
  sharp.cls = deviceClass({ gpu: gpuName(gl), cores: nav.hardwareConcurrency || 4, memory: nav.deviceMemory || 0, touch }); try { sharp.samples = gl.getContextAttributes()?.antialias ? gl.getParameter(gl.SAMPLES) : 0; } catch { sharp.samples = 0; }
  const meter = new Meter(4), known = {}; let W = 0, H = 0, name = 'club', free = 1, plan = null, tune = null, exact = null, ro = null, busy = false, seen = '';
  const key = () => `${name}|${W * H > 4e5 ? 'aberta' : 'fechada'}|${W > H ? 'deitada' : 'em-pe'}`, dpr = () => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
  // Só guarda degraus confirmados, sem identificar a placa ou tocar no save.
  const slot = () => `${key()}|${sharp.cls}|${Math.round(dpr() * 10)}|${quality.pref}`;
  const canLearn = () => on && !plan.fixed && !sharp.forced;
  let stable = 0, lastSaved = '';
  function recall() {
    if (!canLearn()) return null;
    try {
      const item = JSON.parse(localStorage.getItem(LEARNED))?.[slot()];
      if (item && Date.now() - item.at < 7 * 86400000 && Number.isInteger(item.step) && item.step >= 0 && item.step < plan.ratios.length) {
        lastSaved = slot() + ':' + item.step;
        return item.step;
      }
    } catch { /* sem armazenamento */ }
    return null;
  }
  function remember() {
    if (!canLearn() || tune.why || tune.fell || tune.bad) { stable = 0; return; }
    if (++stable < 3 || (tune.since < TUNE.relapse && tune.step < tune.steps - 1)) return;
    const id = slot(), tag = id + ':' + tune.step;
    if (tag === lastSaved) return;
    lastSaved = tag;
    try {
      const saved = JSON.parse(localStorage.getItem(LEARNED) || '{}');
      const next = Object.fromEntries(Object.entries(saved || {}).filter(([k, v]) => k !== id && Date.now() - v?.at < 7 * 86400000).slice(-11));
      next[id] = { step: tune.step, at: Date.now() };
      localStorage.setItem(LEARNED, JSON.stringify(next));
    } catch { /* o automático continua nesta sessão */ }
  }
  function lay() {      // refaz os degraus para a tela e a escolha de agora
    plan = sharpPlan({ w: W, h: H, dpr: dpr(), pref: sharp.pref, cls: quality.pref === 'baixa' ? 'fraco' : sharp.cls, touch, sharpen: Math.min(quality.sharpen, strong() ? 2 : 1) });
    if (!on && !plan.fixed) plan = { ratios: [Math.min(2, plan.ratios[0])], start: 0, fixed: true };      // print automático: cheia, até 2, como sempre foi
  }
  function open() {      // conta nova para este lugar: parte do que já se aprendeu nele, ou de onde se estava
    const k = known[key()], high = strong() ? 'folga' : touch && sharp.cls === 'forte' ? 'medida' : '', o = { steps: plan.ratios.length, level: quality.level, pixels: on && !plan.fixed, detail: on && quality.pref === 'auto' };
    stable = 0; lastSaved = '';
    tune = k ? retune(k, o) : newTune({ ...o, step: recall() ?? plan.start, high: tune ? tune.high : high });
  }
  function apply() {      // põe a densidade em vigor; true se o canvas mudou de tamanho
    const r = plan.ratios[tune.step], [bw, bh] = drawSize({ w: W, h: H, ratio: r, dpr: dpr(), exact }), changed = canvas.width !== bw || canvas.height !== bh;
    if (changed) renderer.setDrawingBufferSize((bw + 0.01) / r, (bh + 0.01) / r, r);
    Object.assign(sharp, { ratio: r, full: dpr(), width: bw, height: bh, why: tune.why || sharp.why }); const now = `${sharp.pref}|${bw}|${bh}`; if (now !== seen) { seen = now; tell(sharpEars, sharp); } return changed;
  }
  function again(warm) { if (!W) return; lay(); open(); meter.reset(warm); if (apply()) redraw?.(); }
  const offs = [onSharpness(() => { const k = `${sharp.pref}|${sharp.forced}`; if (k === picked) return; picked = k; for (const q of Object.keys(known)) delete known[q]; tune = null; again(1.2); }), onQuality(() => { if (busy) return; for (const q of Object.keys(known)) delete known[q]; again(1.2); })]; let picked = `${sharp.pref}|${sharp.forced}`;
  try {      // tamanho exato em pixels do aparelho, onde o navegador informa (Safari não)
    ro = new ResizeObserver((L) => { const b = L.at(-1)?.devicePixelContentBoxSize?.[0]; if (!b) return; exact = [b.inlineSize, b.blockSize]; if (W && canvas.clientWidth === W && canvas.clientHeight === H && apply()) redraw?.(); }); ro.observe(canvas, { box: 'device-pixel-content-box' });
  } catch { ro = null; }
  return {
    fit(w, h) { if (tune && W) known[key()] = tune; W = w; H = h; lay(); open(); meter.reset(1.2); return apply(); },
    scene(next) { if (next === name) return false; if (tune && W) known[key()] = tune; name = next; if (!W) return false; lay(); open(); meter.reset(4); return apply(); },
    area(f) { if (Math.abs(f - free) < 0.2) return; free = f; if (tune) { tune = retune(tune); meter.reset(1.2); } },
    frame(dt) {
      if (!on || !tune || !(tune.pixels || tune.detail)) return false; const ms = meter.add(dt); if (ms === null) return false;
      const was = tune; tune = tuneStep(was, ms); remember(); if (tune.step === was.step && tune.level === was.level) return false;
      meter.reset(1.2); if (tune.level !== was.level) { busy = true; autoLevel(tune.level); busy = false; const n = plan.ratios.length; lay(); if (plan.ratios.length !== n) tune = { ...tune, steps: plan.ratios.length, step: Math.min(tune.step, plan.ratios.length - 1) }; }
      return apply();
    },
    info: () => ({ ...sharp, step: tune?.step ?? 0, steps: plan?.ratios.length ?? 1, level: quality.level, gpu: gpuName(gl) }),
    dispose() { for (const f of offs) f(); ro?.disconnect(); },
  };
}

/** Pixels de desenho por px de CSS numa tela de w × h, sem o ajuste automático (bancadas de dev/). */
export function drawRatio(w, h) {
  const dpr = window.devicePixelRatio || 1, want = Math.min(quality.ratio, Math.max(dpr, Math.min(quality.sharpen, strong() ? 2 : 1)));
  return Math.min(want, Math.sqrt(PIXELS.desk.auto / Math.max(1, w * h)));
}

try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && LEVELS.includes(s.level)) quality.pref = s.level; } catch { /* sem armazenamento: automático */ }
try { const v = new URLSearchParams(location.search).get('qualidade'); if (LEVELS.includes(v)) quality.pref = v; } catch { /* fora do navegador */ }
if (quality.pref !== 'auto') use(quality.pref);
try { const v = localStorage.getItem(SHARP_KEY); if (SHARPNESS.includes(v)) sharp.pref = v; } catch { /* automática */ }
try { const v = ALIAS[new URLSearchParams(location.search).get('nitidez')]; if (v) { sharp.pref = v; sharp.forced = true; } } catch { /* fora do navegador */ }      // ?nitidez=max: só nesta visita, não grava
