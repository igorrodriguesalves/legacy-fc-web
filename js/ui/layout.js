// Leiaute por tamanho da janela (contrato, seção 14). É o único lugar que decide como a tela se divide:
// mede a janela, procura o vinco e grava o resultado em <html>. O CSS só responde a estes atributos.
//   data-layout  compacto | duplo | largo
//   data-split   folha (painel sobe sobre a cena) | pilha (cena em cima, painel embaixo) | lado (cena à esquerda) | mesa (metade e metade, fixo)
//   data-short   existe quando falta altura: barra, HUD e folhas enxutos
//   data-fold    v | h: a divisão cai no vinco (informado pelo aparelho ou estimado no meio)
//   data-desk    computador: navegação lateral, coluna larga, folhas em janela (contrato, seção 21; css/desktop.css)
//   data-screen  tela aberta: a coluna do computador muda de largura com ela
//   --col        largura da coluna do painel, da borda direita até a divisão;  --mid: altura da divisão na mesa;  --gut: respiro da divisão

const KEY = 'legacyfc.tela.v1';
export const MODES = ['auto', 'celular', 'duplo', 'mesa'];
const NARROW = 600, WIDE = 1000, LOW = 620;      // cortes da seção 14
const RAIL = 84;                                 // navegação lateral do computador
const CALM = 260;                                // ms sem transições depois de um ajuste

/** O leiaute em vigor. Só leitura para quem importa. */
export const view = { w: 0, h: 0, layout: 'compacto', split: 'folha', short: false, fold: null, desk: false, screen: 'club', rail: 0, pref: 'auto' };
/** O painel sobe e desce sobre a cena (tem alça e três alturas)? */
export const isSheet = () => view.split === 'folha' || view.split === 'pilha';

const root = document.documentElement;
const query = (q) => { try { return matchMedia(q); } catch { return { matches: false }; } };
const POSTURE = { folded: query('(device-posture: folded)'), cols: query('(horizontal-viewport-segments: 2)'), rows: query('(vertical-viewport-segments: 2)') };
const touch = query('(any-pointer: coarse)');

try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved && MODES.includes(saved.mode)) view.pref = saved.mode; } catch { /* sem armazenamento: vale o automático */ }
try { const q = new URLSearchParams(location.search).get('tela'); if (MODES.includes(q)) view.pref = q; } catch { /* ok */ }      // ?tela=mesa: conferência em dev/dobravel.html, não grava

/** Onde está o vinco: { axis: 'v' | 'h', at, gap } em px, ou null. Sem segmentos informados (iframe), `at` fica null e vale o meio. */
function readFold(w, h) {
  const cols = POSTURE.cols.matches, rows = POSTURE.rows.matches;
  if (cols || rows) {
    const probe = document.createElement('i');
    probe.style.cssText = `position:fixed;visibility:hidden;height:0;left:0;margin:0;border:0;${cols
      ? 'width:env(viewport-segment-right 0 0, 0px);padding-left:env(viewport-segment-left 1 0, 0px)'
      : 'width:env(viewport-segment-bottom 0 0, 0px);padding-left:env(viewport-segment-top 0 1, 0px)'};box-sizing:content-box`;
    root.append(probe);
    const s = getComputedStyle(probe), a = parseFloat(s.width) || 0, b = parseFloat(s.paddingLeft) || a;
    probe.remove();
    return { axis: cols ? 'v' : 'h', at: a > 0 ? (a + b) / 2 : null, gap: a > 0 ? Math.max(0, b - a) : 0 };
  }
  if (POSTURE.folded.matches) return { axis: w > h ? 'v' : 'h', at: null, gap: 0 };
  return null;
}

/** Altura coberta pelas barras do sistema quando o jogo roda instalado, em tela cheia. */
function safeHeight() {
  const p = document.createElement('i');
  p.style.cssText = 'position:fixed;visibility:hidden;width:0;height:0;border:0;margin:0;padding:env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px)';
  root.append(p);
  const s = getComputedStyle(p), n = (parseFloat(s.paddingTop) || 0) + (parseFloat(s.paddingBottom) || 0);
  p.remove();
  return n;
}

/** Regra pura: do tamanho, do vinco e da escolha do jogador sai o leiaute. */
/** Coluna do computador, com as margens: painel de leitura (clube, jogo) ou de trabalho (elenco, liga, mercado), onde cabem duas colunas. */
export function deskColumn(w, screen) {
  const work = screen === 'squad' || screen === 'league' || screen === 'market';
  const inner = work ? Math.min(1020, w * 0.55) : w >= 1500 ? Math.min(800, Math.max(690, w * 0.38)) : Math.min(480, Math.max(400, w * 0.35));
  return Math.round(inner) + 32;
}

export function decide({ w, h, safe = 0, fold = null, pref = 'auto', coarse = false, screen = 'club' }) {
  const flat = w > h * 1.04;
  let split;
  if (pref === 'celular') split = 'folha';
  else if (pref === 'mesa' || (pref === 'auto' && fold && fold.axis === 'h')) split = 'mesa';
  else if (w < NARROW) split = pref === 'duplo' ? 'pilha' : 'folha';
  else split = flat || (fold && fold.axis === 'v') ? 'lado' : 'pilha';
  const layout = pref === 'celular' || w < NARROW ? 'compacto' : w < WIDE ? 'duplo' : 'largo';
  const short = h - safe < LOW || (split === 'mesa' && h < 900);
  let seam = null, at = null, gap = 0, desk = false;
  if (split === 'mesa') { seam = 'h'; at = fold && fold.axis === 'h' && fold.at || h / 2; gap = fold?.gap || 0; }
  if (split === 'lado') {
    // tela aberta de dobrável: metade e metade. No computador a coluna tem largura fixa.
    const half = (fold && fold.axis === 'v') || layout === 'duplo' || (w <= 1100 && w < h * 1.8) || (coarse && w <= 1300 && w < h * 1.45);
    if (half) { seam = 'v'; at = fold && fold.axis === 'v' && fold.at || w / 2; gap = fold?.gap || 0; }
    else { desk = true; at = w - deskColumn(w, screen); }
  }
  return { layout, split, short, seam, at, gap, desk };
}

const listeners = new Set();
/** Avisa depois de cada mudança de tamanho, postura ou preferência. Devolve quem cancela. */
export function onLayout(fn) { listeners.add(fn); return () => listeners.delete(fn); }

let calm = 0, last = '';
const typing = () => document.activeElement?.matches?.('input:not([type=range]), textarea');

function fit() {
  const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
  if (!w || !h) return;
  // teclado aberto num app que encolhe a página: a janela é a mesma, só a altura diminuiu
  const tall = typing() && w === view.w && h < view.h ? view.h : h;
  const fold = readFold(w, tall), r = decide({ w, h: tall, safe: safeHeight(), fold, pref: view.pref, coarse: touch.matches, screen: view.screen });
  const key = [w, h, r.layout, r.split, r.short, r.seam, r.at, r.desk].join();
  if (key === last) return;
  const first = !last;
  last = key;
  Object.assign(view, { w, h: tall, layout: r.layout, split: r.split, short: r.short, fold: r.seam, desk: r.desk, rail: r.desk ? RAIL : 0 });
  const d = root.dataset;
  d.layout = r.layout;
  d.split = r.split;
  if (r.short) d.short = ''; else delete d.short;
  if (r.seam) d.fold = r.seam; else delete d.fold;
  if (r.desk) d.desk = ''; else delete d.desk;
  root.style.setProperty('--col', (r.split === 'lado' ? w - r.at : w / 2) + 'px');
  root.style.setProperty('--mid', (r.split === 'mesa' ? Math.min(r.at, h * 0.6) : h / 2) + 'px');
  root.style.setProperty('--gap-fold', r.gap / 2 + 'px');
  if (!first) {
    // o ajuste é seco: nada de painel deslizando enquanto o aparelho abre
    root.classList.add('is-fitting');
    clearTimeout(calm);
    calm = setTimeout(() => root.classList.remove('is-fitting'), CALM);
  }
  for (const fn of [...listeners]) try { fn(view); } catch (err) { console.error(err); }
}

/** A casca avisa que tela abriu: no computador, a largura da coluna acompanha. */
export function setScreen(id) { view.screen = id; root.dataset.screen = id; fit(); }

/** Escolha do jogador em Ajustes → Tela. Fica no aparelho, fora do save. */
export function setMode(mode) {
  if (!MODES.includes(mode) || mode === view.pref) return;
  view.pref = mode;
  try { localStorage.setItem(KEY, JSON.stringify({ mode })); } catch { /* ok */ }
  last = last || '-';
  fit();
}

// aplicativo instalado no computador: a primeira janela nasce num tamanho bom (o manifesto não tem como pedir isso)
try {
  if (query('(display-mode: standalone)').matches && query('(hover: hover) and (pointer: fine)').matches && !localStorage.getItem('legacyfc.janela.v1')) {
    localStorage.setItem('legacyfc.janela.v1', '1');
    const w = Math.min(1440, screen.availWidth), h = Math.min(900, screen.availHeight);
    if (outerWidth < w - 40 || outerHeight < h - 40) { resizeTo(w, h); moveTo((screen.availLeft || 0) + (screen.availWidth - w) / 2, (screen.availTop || 0) + (screen.availHeight - h) / 2); }
  }
} catch { /* navegador não deixa: fica como abriu */ }
new ResizeObserver(fit).observe(root);
addEventListener('resize', fit);
document.addEventListener('focusout', () => setTimeout(fit, 60));      // teclado fechou
for (const q of [...Object.values(POSTURE), touch]) q.addEventListener?.('change', fit);
fit();
