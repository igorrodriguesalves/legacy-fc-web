// Kit da interface: elementos, ícones, dinheiro, folhas, avisos e escudos (contrato 6.4).
import { isSheet } from './layout.js';

/** Cria um elemento. attrs: class, dataset, style (objeto), on<Evento>, demais atributos. */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class' || k === 'className') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (val == null) continue;
        if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val;
      }
    } else if (/^on[A-Za-z]/.test(k) && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el, kids) {
  for (const c of kids) {
    if (c == null || c === false || c === true) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

const NS = 'http://www.w3.org/2000/svg';
/** Igual a h(), para SVG. */
export function s(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, v);
  append(el, children);
  return el;
}

// O Lucide não tem estádio nem campo: dois desenhos no mesmo traço.
const CUSTOM = {
  stadium: [['ellipse', { cx: 12, cy: 8.5, rx: 9.5, ry: 4.5 }], ['ellipse', { cx: 12, cy: 8.8, rx: 4.6, ry: 1.7 }],
    ['path', { d: 'M2.5 8.5V15c0 2.6 4.2 4.6 9.5 4.6s9.5-2 9.5-4.6V8.5M7.5 13v5.7M16.5 13v5.7' }]],
  pitch: [['rect', { x: 2.5, y: 5, width: 19, height: 14, rx: 2 }], ['circle', { cx: 12, cy: 12, r: 2.6 }],
    ['path', { d: 'M12 5v4.4M12 14.6V19M2.5 9H6v6H2.5M21.5 9H18v6h3.5' }]],
};

/** Ícone Lucide em kebab-case. Sem a biblioteca (offline), devolve um svg vazio do mesmo tamanho. */
export function icon(name, size = 20) {
  const key = String(name).split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
  const lib = globalThis.lucide && globalThis.lucide.icons;
  const def = lib && (lib[key] || lib.Circle);
  const svg = s('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon',
  });
  const nodes = CUSTOM[name] || (def ? (def[0] === 'svg' ? def[2] : def) : []);
  for (const [tag, attrs] of nodes) svg.append(s(tag, attrs));
  return svg;
}

// ---------- dinheiro ----------
const nf = (max) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: max });
const nf0 = nf(0);
const nf1 = nf(1);

function compact(abs) {
  if (abs < 1000) return nf0.format(abs);
  const step = (div) => { const v = abs / div; return v < 100 ? Math.round(v * 10) / 10 : Math.round(v); };
  let v = step(1e3);
  if (v < 1000) return nf1.format(v) + '\u00a0mil';
  v = step(1e6);
  if (v < 1000) return nf1.format(v) + '\u00a0mi';
  return nf1.format(step(1e9)) + '\u00a0bi';
}

export function money(n) {
  n = Math.round(Number(n) || 0);
  return (n < 0 ? '−' : '') + 'R$\u00a0' + compact(Math.abs(n));
}
export function moneyFull(n) {
  n = Math.round(Number(n) || 0);
  return (n < 0 ? '−' : '') + 'R$\u00a0' + nf0.format(Math.abs(n));
}
export function signed(n) {
  n = Math.round(Number(n) || 0);
  return (n > 0 ? '+' : '') + money(n);
}

/**
 * As linhas de uma semana (ou da previsão), na ordem dos mapas { chave: [ícone, rótulo] }: [{ key, icon, label, value }], value com sinal.
 * Chave desconhecida nunca some, e a soma das linhas é sempre o resultado: o que faltar para fechar aparece como acerto.
 */
export function weekLines(week, income, expense) {
  const part = (map, data, sign, other) => {
    const vals = data || {}, keys = [...Object.keys(map), ...Object.keys(vals).filter((k) => !Object.hasOwn(map, k))];
    return keys.filter((k) => Number.isFinite(vals[k]) && vals[k]).map((key) => { const [ic, label] = map[key] || ['circle-dollar-sign', other]; return { key, icon: ic, label, value: sign * vals[key] }; });
  };
  const out = [...part(income, week.income, 1, 'Outras receitas'), ...part(expense, week.expense, -1, 'Outras despesas')];
  const gap = Number.isFinite(week.net) ? Math.round(week.net - out.reduce((t, l) => t + l.value, 0)) : 0;
  if (gap) out.push({ key: 'gap', icon: 'circle-dollar-sign', label: gap > 0 ? 'Outras receitas' : 'Outras despesas', value: gap });
  return out;
}

// ---------- cores ----------
function rgb(hex) {
  let x = String(hex || '#888888').replace('#', '');
  if (x.length === 3) x = x.replace(/./g, '$&$&');
  const n = parseInt(x, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex(c) { return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = rgb(a), B = rgb(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); }
export function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Texto claro ou escuro, o que contrastar mais com a cor. */
export function onColor(hex) { return contrast(hex, '#ffffff') >= contrast(hex, '#0d151a') ? '#ffffff' : '#0d151a'; }

/** Atualiza a tinta da interface a partir das cores do clube. */
export function applyClubColors({ primary, secondary }) {
  // preto e marinho sumiriam no vidro escuro: clareia só o suficiente para a tinta aparecer
  let club = primary;
  for (let i = 0; i < 8 && luminance(club) < 0.035; i++) club = mix(club, '#ffffff', 0.08);
  let ink = club;
  for (let i = 0; i < 12 && contrast(ink, '#26323a') < 4.8; i++) ink = mix(ink, '#ffffff', 0.12);
  const r = document.documentElement.style;
  r.setProperty('--club', club);
  r.setProperty('--club-2', secondary);
  r.setProperty('--on-club', onColor(club));
  r.setProperty('--club-ink', ink);
}

/** Duas partes do conteúdo: em sequência no painel estreito, lado a lado no largo (aberto em pé, mesa). */
export const duo = (a, b) => h('div', { class: 'duo' }, h('div', { class: 'stack' }, a), h('div', { class: 'stack' }, b));

// ---------- folhas ----------
const sheets = [];
let uid = 0;
const DOUBLE_TAP = 450;      // ms: toque no fundo logo depois de a folha abrir é resto do toque que a abriu

/**
 * Folha modal de vidro. Tocar numa ação chama onClick e fecha a folha, a menos que onClick devolva false.
 * Extras: onClose (depois de fechar, por qualquer caminho), dismissible (false = só fecha por ação), variant 'alert'.
 */
export function openSheet({ title, content, actions = [], onClose, dismissible = true, variant }) {
  const id = 'sheet-' + (++uid), born = performance.now();
  const before = document.activeElement;
  let closed = false;

  const body = h('div', { class: 'sheet__body' }, content);
  const top = h('div', { class: 'sheet__top' },
    h('div', { class: 'sheet__grab' }),
    h('div', { class: 'sheet__head' },
      h('h2', { class: 'sheet__title', id }, title || ''),
      dismissible && variant !== 'alert' && h('button', { class: 'btn btn--icon', type: 'button', 'aria-label': 'Fechar', onClick: () => api.close() }, icon('x', 20))));
  const foot = h('div', { class: 'sheet__actions' });
  const panel = h('section', { class: 'sheet glass glass--strong', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, tabindex: '-1' }, top, body, foot);
  const layer = h('div', { class: ['sheet-layer', variant && 'sheet-layer--' + variant] },
    h('div', { class: 'sheet-layer__scrim', onClick: () => dismissible && performance.now() - born > DOUBLE_TAP && api.close() }), panel);      // o segundo toque de um toque duplo não vale como "fora da folha"

  const api = {
    el: panel,
    body,
    setActions(list) {
      foot.replaceChildren(...list.map((a) => h('button', {
        class: ['btn', a.kind && 'btn--' + a.kind], type: 'button', disabled: !!a.disabled,
        onClick: () => { if (!a.onClick || a.onClick() !== false) api.close(); },
      }, a.icon && icon(a.icon, 19), a.label)));
      foot.hidden = !list.length;
    },
    setContent(...nodes) { body.replaceChildren(); append(body, nodes); },
    close() {
      if (closed) return;
      closed = true;
      sheets.splice(sheets.indexOf(api), 1);
      panel.style.transform = '';
      layer.classList.add('is-closing');
      setTimeout(() => layer.remove(), 230);
      if (before && before.isConnected) before.focus({ preventScroll: true });
      if (onClose) onClose();
    },
    dismiss() { if (dismissible) api.close(); },
  };
  api.setActions(actions);

  // arrastar para baixo fecha
  if (dismissible && variant !== 'alert') {
    let y0 = null, dy = 0;
    top.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || !isSheet()) return;
      y0 = e.clientY; dy = 0; top.setPointerCapture(e.pointerId); panel.style.transition = 'none';
    });
    top.addEventListener('pointermove', (e) => {
      if (y0 == null) return;
      dy = e.clientY - y0;
      panel.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`;
    });
    const end = () => {
      if (y0 == null) return;
      y0 = null;
      panel.style.transition = '';
      if (dy > 90) { api.close(); return; }
      panel.style.transition = 'transform .4s var(--spring)';
      panel.style.transform = '';
    };
    top.addEventListener('pointerup', end);
    top.addEventListener('pointercancel', end);
  }

  // foco preso dentro da folha
  layer.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = [...panel.querySelectorAll('button:not(:disabled), input, [href], [tabindex="0"]')].filter((x) => x.offsetParent);
    if (!f.length) { e.preventDefault(); return; }
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });

  sheets.push(api);
  document.body.append(layer);
  panel.focus({ preventScroll: true });
  return api;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheets.length) { e.preventDefault(); sheets[sheets.length - 1].dismiss(); }
});

/** Quantas folhas estão abertas agora. */
export function openSheetCount() { return sheets.length; }

/** Pergunta de sim ou não. Fechar sem escolher vale como não. */
export function confirmDialog({ title, text, confirmLabel = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    openSheet({
      title, variant: 'alert',
      content: text && h('p', { class: 'muted' }, text),
      actions: [
        { label: 'Cancelar' },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: () => { answer = true; } },
      ],
      onClose: () => resolve(answer),
    });
  });
}

// ---------- avisos ----------
const TOAST = {
  good: ['check', 'var(--good)'], warn: ['triangle-alert', 'var(--warn)'],
  bad: ['x', 'var(--bad)'], info: ['info', 'var(--info)'],
};
/** action: { label, onClick } põe um botão no aviso (Desfazer, por exemplo) e ele fica mais tempo na tela. */
export function toast(text, kind, action) {
  let box = document.querySelector('.toasts');
  if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const [ic, color] = TOAST[kind] || TOAST.info;
  const el = h('div', { class: 'toast glass glass--strong' }, h('span', { class: 'tile tile--sm', style: { '--tile': color, borderRadius: '50%' } }, icon(ic, 16)), h('span', null, text));
  const leave = () => { el.classList.add('is-out'); setTimeout(() => el.remove(), 260); };
  if (action) el.append(h('button', { type: 'button', class: 'toast__act', onClick: () => { leave(); action.onClick(); } }, icon('undo-2', 16), action.label));
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(leave, (action ? 4600 : 2600) + String(text).length * 28);
}

// ---------- peças ----------
export function ovrBadge(ovr) {
  const n = Math.round(ovr);
  const band = n < 30 ? 1 : n < 45 ? 2 : n < 60 ? 3 : n < 75 ? 4 : n < 88 ? 5 : 6;
  return h('span', { class: `ovr ovr--${band}`, 'aria-label': 'Força ' + n }, n);
}

export const POS_LABEL = { GK: 'GOL', DEF: 'DEF', MID: 'MEI', ATT: 'ATA' };
export function posBadge(pos) { return h('span', { class: 'pos pos--' + pos }, POS_LABEL[pos] || pos); }

/** kind: 'good' | 'warn' | 'bad' | 'info' | 'club'. Sem kind, a cor sai do próprio valor. */
export function meter(value, max = 100, kind) {
  const p = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const k = kind || (p >= 60 ? 'good' : p >= 35 ? 'warn' : 'bad');
  return h('span', { class: 'meter meter--' + k, role: 'meter', 'aria-valuenow': Math.round(value), 'aria-valuemin': 0, 'aria-valuemax': max },
    h('i', { style: { width: p + '%' } }));
}

const FORM = { W: ['w', 'V', 'vitória'], D: ['d', 'E', 'empate'], L: ['l', 'D', 'derrota'] };
export function formDots(form) {
  const list = form || [];
  return h('span', { class: 'form-dots', role: 'img', 'aria-label': 'Últimos jogos: ' + (list.map((r) => FORM[r][2]).join(', ') || 'nenhum') },
    list.map((r) => h('span', { class: FORM[r][0], 'aria-hidden': 'true' }, FORM[r][1])));
}

export function emptyState(iconName, title, text) {
  return h('div', { class: 'empty' }, icon(iconName, 30), h('strong', null, title), text && h('span', null, text));
}

// ---------- escudo ----------
const SHIELDS = [
  'M32 2 C40 7 50 8 59 7 V34 C59 52 46 63 32 70 C18 63 5 52 5 34 V7 C14 8 24 7 32 2Z',   // clássico
  'M8 4 H56 Q60 4 60 9 V38 C60 54 46 64 32 70 C18 64 4 54 4 38 V9 Q4 4 8 4Z',            // reto
  'M32 3 A33 33 0 0 1 32 69 A33 33 0 0 1 32 3Z',                                          // redondo
  'M32 2 L60 13 V44 C60 55 46 63 32 70 C18 63 4 55 4 44 V13Z',                            // ponta
];
const PATTERNS = {
  sash: 'M-6 50 L50 -6 H78 L-6 78Z',
  stripes: 'M13 0h9v72h-9z M42 0h9v72h-9z M27.5 0h9v72h-9z',
  half: 'M32 0h34v72H32z',
  hoops: 'M0 8h64v9H0z M0 53h64v9H0z',
  chevron: 'M0 6 L32 30 L64 6 V22 L32 46 L0 22Z',
  cross: 'M25 0h14v72H25z',
};
const NAMES = Object.keys(PATTERNS);

/** Escudo do time. O do jogador tem desenho fixo (faixa diagonal); os rivais variam pelo nome. */
export function clubBadge(team, size = 28) {
  const t = team || {};
  const { primary = '#66757e', secondary = '#ffffff' } = t.colors || {};
  const rival = t.isPlayer === false;
  let hash = 0;
  if (rival) for (const ch of String(t.name || t.short || '')) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  const shape = SHIELDS[rival ? hash % SHIELDS.length : 0];
  const pattern = PATTERNS[rival ? NAMES[(hash >>> 4) % NAMES.length] : 'sash'];
  const id = 'b' + (++uid);
  const text = String(t.short || '').slice(0, 3).toUpperCase();
  const plate = mix(primary, '#000000', luminance(primary) > 0.5 ? 0.04 : 0.24);
  return h('span', { class: 'badge', role: 'img', 'aria-label': 'Escudo ' + (t.name || text) },
    s('svg', { width: size, height: Math.round(size * 1.125), viewBox: '0 0 64 72' },
      s('defs', null,
        s('clipPath', { id }, s('path', { d: shape })),
        s('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0.5, y2: 1 },
          s('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0.42 }),
          s('stop', { offset: 0.5, 'stop-color': '#fff', 'stop-opacity': 0.02 }),
          s('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.2 }))),
      s('g', { 'clip-path': `url(#${id})` },
        s('path', { d: 'M0 0h64v72H0z', fill: primary }),
        s('path', { d: pattern, fill: secondary }),
        s('path', { d: 'M0 24h64v23H0z', fill: plate }),
        s('path', { d: 'M0 23h64M0 48h64', stroke: secondary, 'stroke-width': 2 }),
        s('path', { d: 'M0 0h64v72H0z', fill: `url(#${id}g)` })),
      s('path', { d: shape, fill: 'none', stroke: secondary, 'stroke-width': 3.4 }),
      s('path', { d: shape, fill: 'none', stroke: 'rgba(255,255,255,.4)', 'stroke-width': 1 }),
      s('text', {
        x: 32, y: 42.4, 'text-anchor': 'middle', fill: onColor(plate), 'font-size': 19, 'font-weight': 800,
        textLength: text.length === 3 ? 43 : null, lengthAdjust: 'spacingAndGlyphs',
        style: 'font-family:var(--font-num);text-shadow:none',
      }, text)));
}

// ---------- gestão do elenco (contrato v1.2) ----------
/** A simulação já tem todas estas funções? */
export const has = (ctx, ...names) => names.every((n) => typeof ctx.sim[n] === 'function');

/** Consulta que pode ainda não existir ou falhar num save antigo: devolve null em vez de quebrar a tela. */
export function ask(ctx, name, ...args) {
  if (!has(ctx, name)) return null;
  try { return ctx.sim[name](ctx.state, ...args) ?? null; } catch (err) { console.info(`Consulta ${name} falhou:`, err && err.message); return null; }
}

/** Comando com o rito completo: erro vira aviso; ok vira commit. Devolve a resposta ou null. */
export function run(ctx, name, ...args) {
  if (!has(ctx, name)) return null;
  const r = ctx.sim[name](ctx.state, ...args);
  if (!r || !r.ok) { toast((r && r.reason) || 'Não deu certo agora.', 'warn'); return null; }
  ctx.commit();
  return r;
}

const MOODS = [
  [25, 'Revoltado', 'angry', '#ff5a4f'], [42, 'Insatisfeito', 'frown', '#ff9f45'], [58, 'Tranquilo', 'meh', '#e3c65a'],
  [76, 'Contente', 'smile', '#7fd66a'], [101, 'Feliz da vida', 'laugh', '#2fd07a'],
];
/** Humor a partir da moral: { label, icon, color, kind }. */
export function moodOf(morale) {
  const [max, label, ic, color] = MOODS.find((m) => morale < m[0]) || MOODS[4];
  return { label, icon: ic, color, kind: max <= 25 ? 'bad' : max <= 42 ? 'warn' : max <= 58 ? '' : 'good' };
}
export function moodFace(morale, size = 26) {
  const m = moodOf(morale);
  return h('span', { class: 'face-dot', role: 'img', 'aria-label': 'Humor: ' + m.label, style: { '--c': m.color, width: size + 'px', height: size + 'px' } }, icon(m.icon, Math.round(size * 0.76)));
}

/** Medidor circular com o número no meio. kind como em meter(). */
export function ring(value, { size = 72, label, kind, max = 100 } = {}) {
  const p = Math.max(0, Math.min(1, value / max));
  const k = kind || (p >= 0.6 ? 'good' : p >= 0.35 ? 'warn' : 'bad');
  const L = 2 * Math.PI * 26;
  return h('span', { class: `ring ring--${k}`, role: 'meter', 'aria-label': label, 'aria-valuenow': Math.round(value), 'aria-valuemin': 0, 'aria-valuemax': max, style: { width: size + 'px', height: size + 'px' } },
    s('svg', { viewBox: '0 0 64 64', width: size, height: size, 'aria-hidden': 'true' },
      s('circle', { cx: 32, cy: 32, r: 26, class: 'ring__bg' }),
      s('circle', { cx: 32, cy: 32, r: 26, class: 'ring__v', 'stroke-dasharray': `${L * p} ${L}`, transform: 'rotate(-90 32 32)' })),
    h('strong', { class: 'num', style: { fontSize: Math.round(size * 0.3) + 'px' } }, Math.round(value)));
}

/**
 * Um número comparado com o de outra pessoa: valor, seta com a diferença e uma barrinha.
 * ref null = só o valor. color: cor da barra; badge: elemento no lugar do número (a força usa ovrBadge).
 */
export function versus(ic, label, value, ref, { color, badge } = {}) {
  const v = Math.round(value), d = ref == null ? 0 : v - Math.round(ref);
  return h('span', { class: 'vs', 'aria-label': `${label} ${v}${d ? `, ${Math.abs(d)} a ${d > 0 ? 'mais' : 'menos'}` : ref == null ? '' : ', igual'}` },
    h('span', { class: 'vs__l' }, icon(ic, 12), label),
    h('span', { class: 'vs__v num' }, badge || h('strong', null, v),
      d !== 0 && h('b', { class: d > 0 ? 'is-good' : 'is-bad' }, icon(d > 0 ? 'arrow-up' : 'arrow-down', 12), Math.abs(d))),
    h('i', { class: 'vs__b', style: { '--c': color || 'var(--club-ink)' } }, h('i', { style: { width: Math.max(3, Math.min(100, v)) + '%' } })));
}

/** Efeitos de uma conversa ou preleção: o sinal dá a cor, menos quando subir é ruim (cansaço, risco). */
export function effectPills(list) {
  if (!list || !list.length) return null;
  return h('div', { class: 'cluster fx' }, list.map((t) => {
    const up = /\+\s?\d|sobe|subiu|cresce|melhor/i.test(t), down = /[−-]\s?\d|\bcai|caiu|perde|pior/i.test(t);
    const flip = /cansa|risco|atrito|briga/i.test(t);
    const good = up !== down ? up !== flip : null;
    return h('span', { class: ['pill', good != null && (good ? 'pill--good' : 'pill--bad')] }, good != null && icon(up ? 'trending-up' : 'trending-down', 13), t.replace(/-(?=\d)/g, '−'));
  }));
}
