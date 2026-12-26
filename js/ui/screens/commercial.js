// Comercial: patrocínios, sócio-torcedor e negócios do clube (contrato v1.3, seção 11).
// Os segmentos aparecem dentro da folha de Finanças; as regras vêm sempre de ctx.sim.
import { h, s, icon, money, moneyFull, signed, openSheet, confirmDialog, toast, emptyState, clubBadge, onColor, contrast, luminance, ring, meter, has, ask, run } from '../kit.js';
import { openFinance } from './finance.js';
import { assistantGate } from './tutor.js';

/** Vitrine 3D (vitrine.js, docs/VITRINE.md): carregada à parte. Sem ela, ou sem cena, valem os cartões da lista e a folha do espaço. */
let vitrine = null;
import('./vitrine.js').then((m) => { vitrine = m; }).catch((err) => console.warn('Vitrine não carregou:', err?.message || err));
const vitrineOn = (ctx) => { try { return !!vitrine?.on(ctx); } catch { return false; } };
const vitrineKit = { offerCard: (...a) => offerCard(...a), openSlot: (...a) => slotSheet(...a), openOffers: (ctx) => openOffers(ctx), slotStates: (ctx) => slotStates(ctx), slotMeta: (id) => slotMeta(id), brandMark: (...a) => brandMark(...a), brandBg: (b) => brandBg(b), payLine: (d) => payLine(d), seasons: (n) => seasons(n) };
/** start: { offer } ou { slot }. A folha antiga do espaço é a reserva. */
function showPlace(hub, start, slot) {
  const plain = () => { hub.refresh(); slotSheet(hub, slot); };
  if (!vitrineOn(hub.ctx)) { slotSheet(hub, slot); return; }
  vitrine.open(hub, vitrineKit, start).then((ok) => { if (!ok) plain(); }, (err) => { console.warn('Vitrine:', err?.message || err); plain(); });
}

// ---------- vocabulário ----------
const SLOT = {
  master: ['shirt', '#2f7de1'], back: ['flip-horizontal-2', '#6a5ae0'], sleeve: ['biceps-flexed', '#b24fd0'], shorts: ['ruler', '#d1487f'],
  kit: ['scissors', '#e07a1f'], screen: ['tv', '#1597a5'], naming: ['signature', '#c08a12'], training: ['dumbbell', '#2f9e57'], boards: ['megaphone', '#d3503a'],
};
const slotMeta = (slot) => SLOT[slot] || ['handshake', '#5f7280'];
const WEAR = ['master', 'back', 'sleeve', 'shorts', 'kit', 'training'];

const SECTORS = [
  [/padar|bak/, 'croissant'], [/a[cç]oug|carne|butch|frigor/, 'beef'], [/auto.?pe|oficina|mec[aâ]n|pneu/, 'wrench'], [/super|mercad|market|groc|atacad/, 'shopping-cart'],
  [/caf[eé]|coffee/, 'coffee'], [/cer[aâ]m|tijol|tile/, 'brick-wall'], [/banc|bank|cr[eé]dit|finan|fintech/, 'landmark'], [/tele|phone|celular|internet|telecom/, 'smartphone'],
  [/^bar$|cerv|beer|chope|brew/, 'beer'], [/transp|carga|via[cç]/, 'truck'], [/entreg|deliver/, 'bike'], [/cripto|crypto/, 'bitcoin'], [/funer/, 'flower-2'], [/comunic|r[aá]dio|m[ií]dia/, 'radio'], [/^servi/, 'scissors'], [/^material/, 'shirt'], [/apost|bet|gambl/, 'dices'], [/montad|carro|ve[ií]c|autom|car\b/, 'car'], [/farm|drog|pharm/, 'pill'], [/constru|hardware|material de/, 'hard-hat'],
  [/energ|power|combust|posto|fuel/, 'fuel'], [/a[eé]re|avia|airline|turism|viag|travel/, 'plane'], [/esport|sport|confec|malha|kit|roupa|textil|apparel/, 'shirt'],
  [/refri|bebid|drink|[aá]gua/, 'cup-soda'], [/sorvet/, 'ice-cream-cone'], [/pizz/, 'pizza'], [/eletr|tech|tecnol|game/, 'cpu'], [/seguro|insur/, 'shield-check'],
  [/sa[uú]de|cl[ií]n|health/, 'heart-pulse'], [/escol|facul|educ|univ/, 'graduation-cap'], [/pet|ra[cç][aã]o|agro/, 'sprout'], [/varej|loja|retail|m[oó]ve/, 'store'],
];
const sectorIcon = (sector) => (SECTORS.find(([re]) => re.test(String(sector || '').toLowerCase())) || [0, 'briefcase-business'])[1];
/** Permuta: a marca paga com o que tem. O texto longo da proposta vem da simulação (fitText). */
const BARTER = { churrasco: ['beef', 'Churrasco para a torcida nos jogos em casa'], lanche: ['croissant', 'Café da manhã para o elenco'], radio: ['radio', 'Carro de som chamando para o jogo'] };
const barterOf = (d) => (d.barter ? BARTER[d.barter] || ['gift', 'Paga em produto ou serviço'] : null);
const TIER = { local: ['map-pin', 'Do bairro'], regional: ['map', 'Regional'], nacional: ['flag', 'Nacional'], global: ['globe', 'Global'] };

const CLAUSE = {
  performance: ['target', 'Meta de colocação', (d) => (d.target ? `Terminar a liga em ${d.target}º ou melhor. Não bateu, a marca paga menos ou vai embora.` : 'Se a campanha for fraca, a marca paga menos ou vai embora.')],
  relegation: ['trending-down', 'Corte no rebaixamento', () => 'Caiu de divisão, o valor cai junto.'],
  exclusive: ['lock-keyhole', 'Exclusividade', () => 'Nenhum concorrente do mesmo setor pode aparecer no clube.'],
  image: ['camera', 'Cláusula de imagem', () => 'Crise feia no clube pode derrubar o contrato.'],
};
const clauseOf = (id, deal) => { const c = CLAUSE[id]; return c ? { icon: c[0], label: c[1], text: c[2](deal) } : { icon: 'file-text', label: 'Outra cláusula', text: 'Condição especial do contrato.' }; };
const fanOf = (n) => (n > 0 ? ['heart', 'A torcida gosta dessa marca', 'good', 'A torcida gosta'] : n < 0 ? ['thumbs-down', 'Parte da torcida torce o nariz', 'bad', 'A torcida torce o nariz'] : ['meh', 'Para a torcida, tanto faz', '', 'Torcida indiferente']);

/** A simulação já explica esta cláusula na lista de riscos? */
const COVERED = { performance: /desempenho|meta|coloca/i, relegation: /rebaix|cair/i, exclusive: /exclusiv/i, image: /imagem|crise/i };

const plural = (n, one, many) => `${new Intl.NumberFormat('pt-BR').format(n)} ${n === 1 ? one : many}`;
const seasons = (n) => plural(n, 'temporada', 'temporadas');
const list = (v) => (Array.isArray(v) ? v : []);
const bonusList = (b) => [['win', 'Vitória'], ['promotion', 'Acesso'], ['title', 'Título']].filter(([k]) => b && b[k] > 0).map(([k, t]) => [b[k], t]);

/** Recusadas nesta sessão. O contrato não tem comando de recusa: a proposta só sai da vista e vence sozinha. */
const refused = new WeakMap();
const refusedSet = (ctx) => { if (!refused.has(ctx.state)) refused.set(ctx.state, new Set()); return refused.get(ctx.state); };
const offersOf = (ctx) => list(ask(ctx, 'sponsorOffers'));
const openOffers = (ctx) => offersOf(ctx).filter((o) => !refusedSet(ctx).has(o.id));

// ---------- o que está disponível ----------
export const SEGMENTS = [
  { id: 'resumo', label: 'Resumo', icon: 'wallet', ready: () => true },
  { id: 'patrocinios', label: 'Patrocínios', icon: 'handshake', ready: (ctx) => !!ctx.state.sponsors && has(ctx, 'sponsorSlots', 'sponsorOffers') },
  { id: 'socios', label: 'Sócios', icon: 'id-card', ready: (ctx) => !!ctx.state.members && has(ctx, 'membersInfo') },
  { id: 'negocios', label: 'Negócios', icon: 'store', ready: (ctx) => !!ctx.state.ventures && has(ctx, 'listVentures') },
];
export const readySegments = (ctx) => SEGMENTS.filter((g) => g.ready(ctx));
export const pendingOffers = (ctx) => (SEGMENTS[1].ready(ctx) ? openOffers(ctx).length : 0);

/** Conteúdo de um segmento. hub: { ctx, ui, refresh(), sheet }. */
export function segmentView(id, hub) {
  return { patrocinios: sponsorsView, socios: membersView, negocios: venturesView }[id](hub);
}

// ---------- marcas ----------
/** Tinta legível sobre a cor da marca: a segunda cor dela, se der leitura. */
const brandInk = (b) => { const { primary = '#51616b', secondary } = (b && b.colors) || {}; return secondary && contrast(primary, secondary) >= 3.2 ? secondary : onColor(primary); };
const brandBg = (b) => ((b && b.colors && b.colors.primary) || '#51616b');
function brandMark(brand, size) {
  return h('span', { class: ['cm-brandmark', size && 'cm-brandmark--' + size], style: { '--b': brandBg(brand), '--i': brandInk(brand) } }, icon(sectorIcon(brand.sector), size === 'sm' ? 18 : 24));
}
const sectorPill = (ctx, d) => { const t = d.sectorLabel || ((ctx.sim.SECTORS || {})[d.brand.sector] || {}).label; return t && h('span', { class: 'pill' }, t); };
const tierPill = (b) => { const t = TIER[b.tier]; return t && h('span', { class: 'pill' }, icon(t[0], 13), t[1]); };

export function creditLabel(n) {
  return n < 25 ? 'Nome sujo na praça' : n < 45 ? 'O comércio anda desconfiado' : n < 65 ? 'Nome limpo na praça' : n < 85 ? 'Clube bem falado' : 'As marcas fazem fila';
}
export function creditCard(ctx) {
  const c = ask(ctx, 'commercialSummary');
  if (!c || !Number.isFinite(c.credit)) return null;
  return h('section', { class: 'card cm-credit' }, ring(c.credit, { size: 76, label: 'Credibilidade comercial' }),
    h('div', { class: 'cm-credit__t' }, h('span', { class: 'stat__label' }, icon('badge-check', 15), 'Credibilidade comercial'), h('strong', null, creditLabel(c.credit)),
      list(c.lines).slice(0, 3).map((t) => h('p', { class: 'row__sub' }, t))));
}

// ---------- vitrine: desenho com propriedades ----------
let pen = null;
/** Largura real do texto, para só apertar a letra quando não couber. */
function textWidth(t, size) {
  if (!pen) { pen = document.createElement('canvas').getContext('2d'); }
  if (!pen) return t.length * size * 0.7;
  pen.font = `800 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-num') || 'sans-serif'}`;
  return pen.measureText(t).width;
}
/** Placa de uma propriedade no desenho. st: { deal, unlocked, offers }. */
function plate(x, y, w, ht, st, { size = 13, paint, led, tilt } = {}) {
  const cx = x + w / 2, cy = y + ht / 2;
  const g = s('g', { class: ['cm-plate', !st.unlocked && 'is-locked', st.unlocked && !st.deal && 'is-free', paint && 'is-paint', led && st.deal && 'is-led'].filter(Boolean).join(' '), transform: tilt ? `rotate(${tilt} ${cx} ${cy})` : null });
  const text = (t, fill) => {
    const room = w - 8;
    const wide = textWidth(t, size) > room;
    return s('text', { x: cx, y: cy + size * 0.36, 'text-anchor': 'middle', 'font-size': size, fill, textLength: wide ? room : null, lengthAdjust: wide ? 'spacingAndGlyphs' : null }, t);
  };
  if (st.deal) {
    const b = st.deal.brand;
    g.append(s('rect', { x, y, width: w, height: ht, rx: paint ? 1.5 : 4, fill: brandBg(b), class: 'cm-plate__bg', style: led ? `--b:${brandBg(b)}` : null }), text(String(b.short || b.name).slice(0, 10).toUpperCase(), brandInk(b)));
  } else {
    g.append(s('rect', { x: x + 0.7, y: y + 0.7, width: w - 1.4, height: ht - 1.4, rx: 4, class: 'cm-plate__hole' }));
    if (st.unlocked) g.append(text('À VENDA', '#fff'));
    else { const i = icon('lock', 13); i.setAttribute('x', cx - 6.5); i.setAttribute('y', cy - 6.5); g.append(i); }
  }
  if (st.offers) {
    g.append(s('circle', { cx: x + w - 6, cy: y + 1, r: 8.5, class: 'cm-plate__dot' }), s('text', { x: x + w - 6, y: y + 5, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#fff' }, String(st.offers)));
  }
  return g;
}
/** Área de toque maior que o desenho. */
function spot(slot, open, [x, y, w, ht], ...kids) {
  return s('g', { class: 'cm-spot', 'data-slot': slot }, kids, (() => {
    const r = s('rect', { x, y, width: w, height: ht, fill: 'transparent' });
    r.addEventListener('click', () => open(slot));
    return r;
  })());
}

const SHIRT = 'M60 8Q80 24 100 8L126 17Q134 20 138 28L158 62L134 76L121 58V143Q80 150 39 143V58L26 76L2 62L22 28Q26 20 34 17Z';
const SHORTS = 'M14 3H122L136 78Q104 86 74 80L68 40L62 80Q32 86 0 78Z';
const BIB = 'M28 4Q50 26 72 4L86 9Q81 36 95 46V98Q50 104 5 98V46Q19 36 14 9Z';

function wardrobe(ctx, st, open) {
  const { colors, short } = ctx.state.club;
  const c1 = colors.primary, c2 = colors.secondary;
  const num = contrast(c1, c2) >= 2.4 ? c2 : onColor(c1);
  const shade = luminance(c1) > 0.5 ? 0.16 : 0.3;
  const cloth = (d, fill) => [s('path', { d, fill }), s('path', { d, fill: 'url(#cm-fold)' }), s('path', { d, fill: 'none', stroke: 'rgba(255,255,255,.34)', 'stroke-width': 1 })];
  const cuffs = s('path', { d: 'M2 62L26 76L29 71L5 57ZM158 62L134 76L131 71L155 57ZM60 8Q80 24 100 8L104 9.5Q80 32 56 9.5Z', fill: c2 });
  const hook = (x, y) => s('path', { d: `M${x} 13v${y - 13}`, class: 'cm-peg' });
  const crest = clubBadge({ name: ctx.state.club.name, short, colors, isPlayer: true }, 20).firstChild;
  crest.setAttribute('x', 113); crest.setAttribute('y', 63);
  return s('svg', { viewBox: '0 0 320 306', class: 'cm-vit', 'aria-hidden': 'true' },
    s('defs', null,
      s('linearGradient', { id: 'cm-fold', x1: 0, y1: 0, x2: 1, y2: 0.25 },
        [[0, '#000', shade], [0.22, '#fff', 0.1], [0.45, '#000', 0.04], [0.62, '#fff', 0.13], [1, '#000', shade]].map(([o, c, a]) => s('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }))),
      s('clipPath', { id: 'cm-front' }, s('path', { d: SHIRT }))),
    s('rect', { x: 0, y: 8, width: 320, height: 10, rx: 3, class: 'cm-rail' }),
    [96, 250].map((x) => hook(x, 28)),
    // camisa, frente
    s('g', { transform: 'translate(6 18) scale(1.13)' }, cloth(SHIRT, c1), s('g', { 'clip-path': 'url(#cm-front)' }, s('path', { d: 'M30 0L130 160H156L56 0Z', fill: c2, opacity: 0.9 }), s('path', { d: SHIRT, fill: 'url(#cm-fold)', opacity: 0.6 })), cuffs),
    crest,
    // costas
    s('g', { transform: 'translate(190 22) scale(.76)' }, cloth(SHIRT, c1), cuffs, s('text', { x: 80, y: 84, 'text-anchor': 'middle', 'font-size': 52, fill: num }, '10')),
    // calção e colete de treino
    s('g', { transform: 'translate(27 200) scale(1.03)' }, cloth(SHORTS, c2), s('path', { d: 'M14 3H122L123.6 12H12.4Z', fill: c1 }), s('path', { d: 'M0 78L14 3L20 3L8 80ZM136 78L122 3L116 3L128 80Z', fill: c1 })),
    s('g', { transform: 'translate(200 176) scale(1.02)' }, cloth(BIB, '#e9662b'), s('path', { d: 'M5 88Q50 94 95 88V94Q50 100 5 94Z', fill: '#fff', opacity: 0.75 })),
    s('text', { x: 251, y: 154, 'text-anchor': 'middle', class: 'cm-vit__cap' }, 'Costas'), s('text', { x: 251, y: 298, 'text-anchor': 'middle', class: 'cm-vit__cap' }, 'Treino'), s('text', { x: 97, y: 302, 'text-anchor': 'middle', class: 'cm-vit__cap' }, 'Calção'),
    // propriedades
    st.master && spot('master', open, [46, 82, 100, 48], plate(53, 90, 88, 33, st.master, { size: 17 })),
    st.back && spot('back', open, [206, 82, 92, 50], plate(213, 96, 76, 23, st.back)),
    st.sleeve && spot('sleeve', open, [0, 60, 45, 104], s('path', { d: 'M24 82V128', class: 'cm-lead' }), s('circle', { cx: 24, cy: 80, r: 4, class: 'cm-lead-dot' }), plate(0, 128, 68, 23, st.sleeve, { size: 12 })),
    st.kit && spot('kit', open, [147, 118, 64, 46], s('path', { d: 'M79 73H150Q166 73 166 90V128', class: 'cm-lead' }), s('circle', { cx: 77, cy: 73, r: 4, class: 'cm-lead-dot' }), plate(137, 128, 68, 23, st.kit, { size: 12 })),
    st.shorts && spot('shorts', open, [27, 218, 140, 66], plate(39, 246, 54, 22, st.shorts, { size: 12, tilt: 2 })),
    st.training && spot('training', open, [203, 206, 96, 66], plate(213, 226, 76, 25, st.training)));
}

function stadiumArt(ctx, st, open) {
  const level = (ctx.state.buildings.stadium || {}).level || 0;
  const { primary: c1, secondary: c2 } = ctx.state.club.colors;
  const small = level <= 1;
  const kind = (st.boards && st.boards.kind) || (small ? 'wall' : level >= 4 ? 'led' : 'static');
  const cap = st.boards ? Math.max(st.boards.capacity || 0, st.boards.deals.length) : 0;
  const shown = Math.min(cap, 12);
  const front = shown > 4 ? Math.ceil(shown / 2) : 0;
  const cells = Array.from({ length: shown }, (_, i) => ({ unlocked: st.boards.unlocked, deal: st.boards.deals[i] || null, offers: i === shown - 1 ? st.boards.offers : 0 }));
  const row = (part, x, y, w, ht, size) => part.map((c, i) => { const g = 3, bw = (w - g * (part.length - 1)) / part.length; return plate(x + i * (bw + g), y, bw, ht, c, { size, paint: kind === 'wall', led: kind === 'led' }); });
  const wallH = front ? 20 : 27;
  const backN = shown - front;
  const backW = Math.min(276, backN * 92);
  const people = [];
  if (!small) for (let r = 0; r < 5; r++) for (let i = 0; i < 46; i++) {
    const k = (i * 7 + r * 13) % 11;
    people.push(s('circle', { cx: 14 + r * 1.6 + i * (292 - r * 3.2) / 45, cy: 91 - r * 9 - (i % 2), r: 2.3, fill: k < 5 ? c1 : k < 8 ? c2 : k < 10 ? '#e9d5bd' : '#8a5b3c', opacity: 0.92 }));
  }
  return s('svg', { viewBox: `0 0 320 ${front ? 206 : 178}`, class: 'cm-vit cm-vit--stadium', 'aria-hidden': 'true' },
    s('defs', null, s('linearGradient', { id: 'cm-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, (small ? [[0, '#5fb0dc'], [1, '#f3d9a4']] : [[0, '#0d1b3a'], [1, '#3c4f86']]).map(([o, c]) => s('stop', { offset: o, 'stop-color': c }))), s('clipPath', { id: 'cm-box' }, s('rect', { width: 320, height: front ? 206 : 178, rx: 16 }))),
    s('g', { 'clip-path': 'url(#cm-box)' },
      s('path', { d: 'M0 0H320V206H0Z', fill: 'url(#cm-sky)' }),
      small
        ? [s('path', { d: 'M0 92V72h26V60l16-10 16 10v14h22V64h30v10h26V62l14-8 14 8v12h40V60h26v14h30V66l18-9 18 9v26Z', fill: '#a86f4d', opacity: 0.55 }),
          [[14, 66, 17], [232, 62, 19], [204, 72, 13], [70, 74, 12]].map(([x, y, r]) => [s('path', { d: `M${x} ${y}V100`, stroke: '#6b4a2f', 'stroke-width': 4 }), s('circle', { cx: x, cy: y - 4, r, fill: '#3f8a4b' }), s('circle', { cx: x - r * 0.3, cy: y - 4 - r * 0.3, r: r * 0.55, fill: '#58a85c' })])]
        : [s('path', { d: 'M4 98L12 44H308L316 98Z', fill: '#27324c' }), people,
          level >= 3 && s('path', { d: 'M2 46Q160 30 318 46L314 52Q160 38 6 52Z', fill: '#dfe7ee' }),
          [22, 298].map((x) => [s('path', { d: `M${x} 98V22`, stroke: '#b9c4cc', 'stroke-width': 3 }), s('rect', { x: x - 13, y: 12, width: 26, height: 12, rx: 3, fill: '#fff8d8' }), s('circle', { cx: x, cy: 18, r: 25, fill: '#fff3b0', opacity: 0.16 })])],
      // gramado
      s('path', { d: 'M0 206V122L22 116H298L320 122V206Z', fill: small ? '#6c8f3e' : '#2f8f4e' }),
      [0, 2, 4].map((i) => s('path', { d: `M${22 + i * 46} 116h46L${-14 + (i + 1) * 58} 206h-58Z`, fill: '#fff', opacity: small ? 0.05 : 0.09 })),
      small && [s('ellipse', { cx: 160, cy: 156, rx: 62, ry: 13, fill: '#b98a56', opacity: 0.6 }), s('ellipse', { cx: 262, cy: 178, rx: 34, ry: 8, fill: '#b98a56', opacity: 0.5 })],
      s('path', { d: 'M30 122H290L312 172H8ZM160 122V172', class: 'cm-chalk' }), s('ellipse', { cx: 160, cy: 145, rx: 28, ry: 10, class: 'cm-chalk' }),
      small && cap > 0 && [s('path', { d: `M0 ${117 - wallH - 4}H320V118H0Z`, fill: '#d8cdb9' }), s('path', { d: `M0 ${117 - wallH - 4}H320v3H0Z`, fill: '#a5563b' })]),
    st.boards && cap > 0 && spot('boards', open, [0, 76, 320, 44], row(cells.slice(0, backN), 160 - backW / 2, 116 - wallH, backW, wallH, front ? 11.5 : 14)),
    front > 0 && s('path', { d: 'M0 172H320V190A16 16 0 0 1 304 206H16A16 16 0 0 1 0 190Z', fill: '#101a20' }),
    front > 0 && spot('boards', open, [0, 158, 320, 48], row(cells.slice(backN), 4, 176, 312, 25, 13)),
    st.screen && spot('screen', open, [236, 24, 76, 52], s('path', { d: 'M256 70v22M290 70v22', stroke: '#7f8d97', 'stroke-width': 4 }), s('rect', { x: 238, y: 32, width: 70, height: 39, rx: 5, fill: '#0a1116', stroke: '#8896a0', 'stroke-width': 1.5 }), s('text', { x: 273, y: 44, 'text-anchor': 'middle', 'font-size': 10, fill: '#ffd75e' }, `${ctx.state.club.short} 2 × 0`), plate(242, 48, 62, 19, st.screen, { size: 11.5 })),
    st.naming && spot('naming', open, [46, 0, 176, 48], s('path', { d: 'M70 36v18M198 36v18', stroke: '#7f8d97', 'stroke-width': 3 }), s('rect', { x: 50, y: 7, width: 168, height: 31, rx: 7, fill: 'rgba(8,16,22,.78)' }), s('text', { x: 60, y: 27, 'font-size': 12.5, fill: '#fff' }, small ? 'CAMPO' : level >= 5 ? 'ARENA' : 'ESTÁDIO'), plate(118, 11, 95, 23, st.naming, { size: 13 })));
}

// ---------- patrocínios ----------
function slotStates(ctx) {
  const offers = openOffers(ctx);
  const out = {};
  for (const sl of list(ask(ctx, 'sponsorSlots'))) {
    const deals = list(sl.deals).filter(Boolean);
    out[sl.slot] = { ...sl, deals, deal: deals[0] || null, offers: offers.filter((o) => o.slot === sl.slot).length };
  }
  return out;
}

function sponsorsView(hub) {
  const { ctx } = hub;
  const st = slotStates(ctx);
  const slots = Object.values(st);
  const offers = openOffers(ctx);
  const hidden = offersOf(ctx).length - offers.length;
  const total = slots.reduce((n, x) => n + (x.weekly || 0), 0);
  const deals = slots.reduce((n, x) => n + x.deals.length, 0);
  const free = slots.reduce((n, x) => n + (x.unlocked ? Math.max(0, (x.capacity || 1) - x.deals.length) : 0), 0);
  const open = (slot) => openSlot(hub, slot);
  const offersTitle = h('h3', { class: 'section-title' }, 'Propostas na mesa');
  const wear = slots.filter((x) => WEAR.includes(x.slot)), place = slots.filter((x) => !WEAR.includes(x.slot));
  const max = Math.max(1, ...offers.map((o) => o.weekly));
  const see = vitrineOn(ctx);
  if (see) { vitrine.warm(ctx); vitrine.followTutor(hub); }

  return h('div', { class: ['com-cols com-cols--deals', offers.length > 0 && 'has-offers'] },
    h('div', { class: 'stack' },
      h('section', { class: 'com-head' },
        h('div', null, h('strong', { class: 'com-big num' }, moneyFull(total)), h('p', { class: 'muted' }, 'por semana')),
        h('div', { class: 'com-head__n' }, h('span', { class: 'pill pill--good' }, icon('file-check', 13), plural(deals, 'contrato', 'contratos')), free > 0 && h('span', { class: 'pill' }, icon('tag', 13), plural(free, 'vaga livre', 'vagas livres')))),
      offers.length > 0 && h('button', { class: 'card row row--tap cm-jump', type: 'button', onClick: () => offersTitle.scrollIntoView({ block: 'start', behavior: 'smooth' }) },
        h('span', { class: 'tile', style: { '--tile': 'var(--info)' } }, icon('mail-open')), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, plural(offers.length, 'proposta espera', 'propostas esperam') + ' resposta'), h('span', { class: 'row__sub' }, offers.slice(0, 3).map((o) => o.brand.short || o.brand.name).join(', '))), icon('chevron-down')),
      h('section', { class: 'card cm-showcase' }, wardrobe(ctx, st, open), stadiumArt(ctx, st, open),
        h('p', { class: 'cm-showcase__hint row__sub' }, icon('pointer', 15), 'Toque em uma marca ou vaga para ver os detalhes.'))),
    h('div', { class: 'stack' },
      offersTitle,
      offers.length ? h('div', { class: 'stack' }, see && h('p', { class: 'row__sub vt-tip' }, icon('video', 15), 'Toque em uma proposta para ver a marca no lugar.'), offers.map((o) => (see ? vitrine.row(o, vitrineKit, ctx, () => showPlace(hub, { offer: o.id }, o.slot)) : offerCard(hub, o, max))))
        : h('section', { class: 'card' }, emptyState('mail-open', 'Nenhuma proposta agora', 'Ganhe jogos e encha o estádio: vitrine cheia de gente chama marca.')),
      hidden > 0 && h('button', { class: 'com-link', type: 'button', onClick: () => { refusedSet(ctx).clear(); hub.refresh(); } }, icon('undo-2', 16), `Rever ${plural(hidden, 'proposta recusada', 'propostas recusadas')}`)),
    h('div', { class: 'stack' },
      wear.length > 0 && [h('h3', { class: 'section-title' }, 'Uniforme'), h('section', { class: 'card card--flush' }, wear.map((x) => slotRow(x, open)))],
      place.length > 0 && [h('h3', { class: 'section-title' }, 'Estádio'), h('section', { class: 'card card--flush' }, place.map((x) => slotRow(x, open)))]));
}

function slotRow(x, open) {
  const [ic, color] = slotMeta(x.slot);
  const d = x.deal;
  const many = x.deals.length > 1;
  const cap = x.capacity || 1;
  const sub = !x.unlocked ? x.lockText : !d ? (cap > 1 ? plural(cap, 'espaço à venda', 'espaços à venda') : 'À venda')
    : many || cap > 1 ? `${x.label}: ${x.deals.length} de ${cap} ocupadas` : `${x.label}, ${seasons(d.seasonsLeft)}`;
  return h('button', { class: ['row row--tap cm-slotrow', !x.unlocked && 'is-locked'], type: 'button', dataset: { k: 'slot-' + x.slot }, onClick: () => open(x.slot) },
    d ? brandMark(d.brand, 'sm') : h('span', { class: 'tile', style: { '--tile': x.unlocked ? color : '#55636d' } }, icon(x.unlocked ? ic : 'lock', 19)),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, d ? (many ? x.deals.map((q) => q.brand.short || q.brand.name).join(', ') : d.brand.name) : x.label), h('span', { class: 'row__sub' }, sub)),
    h('span', { class: 'row__end' }, x.offers > 0 && h('span', { class: 'pill pill--info', 'aria-label': plural(x.offers, 'proposta', 'propostas') }, icon('mail-open', 13), x.offers), d && (x.weekly ? h('span', { class: 'num' }, money(x.weekly)) : h('span', { class: 'row__sub' }, x.deals.some((q) => q.suspended > 0) ? 'Parado' : 'Permuta')), icon('chevron-right', 18)));
}

const fact = (ic, label, ...value) => h('div', { class: 'cm-fact' }, h('span', null, icon(ic, 14), label), h('strong', null, value));
const explain = (d, ids) => ids.map((id) => { const c = clauseOf(id, d); return h('li', null, h('i', null, icon(c.icon, 16)), h('span', null, h('b', null, c.label), h('span', null, c.text))); });
function basics(d) {
  const b = bonusList(d.bonus);
  return h('div', { class: 'cm-facts cm-facts--deal' }, fact('calendar-days', 'Prazo', seasons(d.seasonsLeft)), fact('gift', 'Bônus', b.length ? b.map(([v, t]) => h('span', { class: 'cm-fact__l' }, t, h('b', { class: 'num' }, money(v)))) : 'Sem bônus'));
}
/** Contrato em vigor: cada cláusula com a explicação. */
function terms(d) {
  const [ic, t, k] = fanOf(d.fanEffect || 0);
  return [basics(d), h('ul', { class: 'cm-terms' },
    explain(d, list(d.clauses)),
    !list(d.clauses).length && h('li', { class: 'is-good' }, h('i', null, icon('circle-check', 16)), h('span', null, h('b', null, 'Sem cláusulas'), h('span', null, 'Contrato limpo, sem condição escondida.'))),
    h('li', { class: k && 'is-' + k }, h('i', null, icon(ic, 16)), h('span', null, h('b', null, t))))];
}
/** Proposta: tudo em etiquetas, para comparar rápido; a explicação fica nos riscos. */
function chips(d) {
  const [ic, , k, t] = fanOf(d.fanEffect || 0);
  const c = list(d.clauses);
  return h('div', { class: 'cluster cm-chips' }, c.length ? c.map((id) => { const x = clauseOf(id, d); return h('span', { class: 'pill pill--warn' }, icon(x.icon, 13), id === 'performance' && d.target ? `${x.label}: ${d.target}º` : x.label); }) : h('span', { class: 'pill pill--good' }, icon('circle-check', 13), 'Sem cláusulas'),
    h('span', { class: ['pill', k && 'pill--' + k] }, icon(ic, 13), t));
}
const payLine = (d) => { const b = barterOf(d); return b ? h('span', null, h('strong', null, 'Permuta'), h('span', { class: 'cm-barter' }, icon(b[0], 16), b[1])) : h('span', null, h('strong', { class: 'num' }, moneyFull(d.weekly)), ' por semana'); };

function offerCard(hub, o, max) {
  const { ctx } = hub;
  const [ic] = slotMeta(o.slot);
  const games = o.expiresRound - ctx.state.season.round + 1;
  const diff = o.replaces ? o.weekly - o.replaces.weekly : 0;
  const risks = list(o.risks);
  const rest = list(o.clauses).filter((id) => !(COVERED[id] && risks.some((r) => COVERED[id].test(r))));
  return h('article', { class: 'card cm-offer', style: { '--b': brandBg(o.brand) }, dataset: { offer: o.id } },
    h('header', { class: 'cm-offer__top' }, brandMark(o.brand), h('div', null, h('strong', { class: 'cm-offer__name' }, o.brand.name), h('span', { class: 'cluster' }, h('span', { class: 'pill pill--info' }, icon(ic, 13), o.slotLabel || 'Patrocínio'), o.renewal ? h('span', { class: 'pill pill--good' }, icon('refresh-cw', 13), 'Renovação') : tierPill(o.brand)))),
    o.fitText && h('p', { class: 'cm-offer__say' }, o.fitText),
    h('div', { class: 'cm-offer__pay' }, payLine(o), max > 0 && !o.barter && h('i', { title: 'Comparado à maior proposta na mesa' }, h('b', { style: { width: Math.max(4, (o.weekly / max) * 100) + '%' } }))),
    basics(o), chips(o),
    risks.length > 0 && h('ul', { class: 'cm-risks' }, risks.map((t) => h('li', null, icon('triangle-alert', 15), h('span', null, t)))),
    rest.length > 0 && h('ul', { class: 'cm-terms' }, explain(o, rest)),
    o.replaces && h('div', { class: 'cm-swap' }, icon('replace', 17), h('span', null, `Entra no lugar de ${o.replaces.brand.name} `, h('b', { class: diff < 0 ? 'is-bad' : 'is-good' }, `(${signed(diff)} por semana)`), o.penalty > 0 && [', com multa de ', h('b', { class: 'is-bad' }, moneyFull(o.penalty))], '.')),
    !ctx.state.season.over && Number.isFinite(games) && h('p', { class: ['cm-offer__due', games <= 1 && 'is-warn'] }, icon('hourglass', 14), games <= 1 ? 'Sai da mesa depois do próximo jogo' : `Fica na mesa por mais ${games} jogos`),
    o.blocked && h('p', { class: 'cm-offer__due is-warn' }, icon('ban', 15), h('span', null, o.blocked)),
    h('div', { class: 'cm-offer__act' },
      h('button', { class: 'btn btn--ghost btn--sm', type: 'button', dataset: { k: 'no-' + o.id }, onClick: () => refuse(hub, o) }, 'Recusar'),
      h('button', { class: 'btn btn--sm', type: 'button', dataset: { k: 'counter-' + o.id }, disabled: ctx.state.season.over || !!o.countered || !has(ctx, 'counterSponsor'), onClick: () => openCounter(hub, o) }, o.countered ? 'Já negociada' : 'Contraproposta'),
      h('button', { class: 'btn btn--primary btn--sm', type: 'button', dataset: { k: 'ok-' + o.id }, disabled: !!o.blocked, onClick: () => accept(hub, o) }, 'Assinar')));
}

async function refuse(hub, o) {
  const { ctx } = hub;
  if (!await assistantGate(ctx, { kind: 'decline-sponsor', offerId: o.id })) return;
  if (has(ctx, 'declineSponsor')) { if (!run(ctx, 'declineSponsor', o.id)) return; } else refusedSet(ctx).add(o.id);
  toast(`${o.brand.name}: proposta recusada.`, 'info');
  hub.refresh();
}
async function accept(hub, o) {
  const text = (o.barter ? `${o.brand.name} paga em permuta durante ${seasons(o.seasonsLeft)}: ${barterOf(o)[1].toLowerCase()}.` : `${o.brand.name} paga ${moneyFull(o.weekly)} por semana durante ${seasons(o.seasonsLeft)}.`)
    + (o.replaces ? ` O contrato com ${o.replaces.brand.name} acaba agora${o.penalty > 0 ? `, com multa de ${moneyFull(o.penalty)}` : ''}.` : '');
  const heard = await assistantGate(hub.ctx, { kind: 'sponsor', offerId: o.id }, { note: text });      // o auxiliar já mostrou o risco: não pergunta duas vezes
  if (!heard) return false;
  if (heard !== 'forced' && !await confirmDialog({ title: o.replaces ? 'Trocar de patrocinador?' : 'Assinar o contrato?', text, confirmLabel: 'Assinar' })) return false;
  const r = run(hub.ctx, 'acceptSponsor', o.id);
  if (r) toast(r.text || `Contrato assinado com ${o.brand.name}.`, 'good');
  hub.refresh();
  return !!r;
}

const ASKS = [
  ['money', 'banknote', 'Mais dinheiro', 'Um valor maior por semana.', '#2f9e57'],
  ['shorter', 'calendar-minus', 'Prazo menor', 'Fica livre antes para negociar de novo.', '#2f7de1'],
  ['bonus', 'gift', 'Mais bônus', 'Ganha mais quando o time vence, sobe ou é campeão.', '#c08a12'],
  ['no-clause', 'eraser', 'Tirar uma cláusula', 'Menos risco se a temporada desandar.', '#b24fd0'],
];
function openCounter(hub, o) {
  const { ctx } = hub;
  const credit = (ctx.state.sponsors || {}).credit;
  const told = Object.fromEntries(list(has(ctx, 'counterOptions') ? ctx.sim.counterOptions(ctx.state, o.id) : null).map((x) => [x.ask, x]));
  const cant = { shorter: o.seasonsLeft <= 1 && 'O contrato já é o mais curto possível.', 'no-clause': !list(o.clauses).length && 'Este contrato não tem cláusulas.' };
  for (const [k, x] of Object.entries(told)) cant[k] = x.ok ? false : x.reason;
  const sheet = openSheet({
    title: 'Contraproposta',
    content: h('div', { class: 'stack' },
      h('div', { class: 'cm-offer__top' }, brandMark(o.brand), h('div', null, h('strong', { class: 'cm-offer__name' }, o.brand.name), h('span', { class: 'row__sub' }, `${o.slotLabel}, ${o.barter ? 'permuta' : moneyFull(o.weekly) + ' por semana'}`))),
      h('div', { class: 'cm-note cm-note--warn' }, icon('triangle-alert', 18), h('span', null, h('b', null, 'Só dá para pedir uma coisa, uma vez. '), 'A marca pode aceitar, bater o pé ou desistir do negócio.', Number.isFinite(credit) && ` Sua credibilidade é ${Math.round(credit)}: quanto maior, mais ela escuta.`)),
      h('div', { class: 'card card--flush' }, ASKS.map(([id, ic, label, text, color]) => h('button', { class: 'row row--tap', type: 'button', disabled: !!cant[id], dataset: { ask: id }, onClick: () => send(id) },
        h('span', { class: 'tile', style: { '--tile': cant[id] ? '#55636d' : color } }, icon(ic)), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, (told[id] || {}).label || label), h('span', { class: 'row__sub' }, cant[id] || (told[id] || {}).hint || text)), !cant[id] && icon('chevron-right', 18))))),
  });
  function send(askId) {
    const before = { ...o, bonus: { ...o.bonus }, clauses: [...list(o.clauses)] };
    const r = run(ctx, 'counterSponsor', o.id, askId);
    if (!r) return;
    const now = offersOf(ctx).find((q) => q.id === o.id) || null;
    hub.refresh();
    const after = now || (r.accepted && r.offer) || null;
    const mood = r.accepted ? ['good', 'handshake', 'Pedido aceito'] : after ? ['warn', 'hand', 'A marca bateu o pé'] : ['bad', 'door-open', 'A marca desistiu'];
    const list3 = r.accepted && after ? changes(before, after) : [];
    sheet.setContent(h('div', { class: 'stack cm-verdict cm-verdict--' + mood[0] },
      h('div', { class: 'cm-verdict__head' }, h('span', { class: 'tile tile--lg', style: { '--tile': `var(--${mood[0]})` } }, icon(mood[1], 28)), h('strong', null, mood[2])),
      h('div', { class: 'cm-speech' }, brandMark(o.brand), h('blockquote', null, r.text || (r.accepted ? 'Negócio fechado nesses termos.' : 'Assim não dá para nós.'), !String(r.text || '').startsWith(o.brand.name) && h('cite', null, o.brand.name))),
      list3.length > 0 && h('div', { class: 'card cm-changes' }, list3.map(([label, a, b]) => h('div', null, h('span', null, label), h('s', { class: 'num' }, a), icon('arrow-right', 15), h('strong', { class: 'num' }, b)))),
      !r.accepted && after && !/original/i.test(r.text || '') && h('p', { class: 'muted' }, 'A proposta original continua na mesa, nos mesmos termos.'),
      !after && h('p', { class: 'muted' }, 'Outras marcas podem aparecer nas próximas rodadas.')));
    sheet.body.scrollTop = 0;
    sheet.setActions(now ? [{ label: 'Pensar mais', kind: 'ghost' }, { label: 'Fechar', kind: 'primary', icon: 'signature', onClick: () => { accept(hub, now).then((ok) => ok && sheet.close()); return false; } }] : [{ label: 'Entendi', kind: 'primary' }]);
  }
}
function changes(a, b) {
  const out = [];
  if (a.barter && !b.barter) out.push(['Pagamento', 'permuta', moneyFull(b.weekly) + ' por semana']);
  else if (a.weekly !== b.weekly) out.push(['Por semana', moneyFull(a.weekly), moneyFull(b.weekly)]);
  if (a.seasonsLeft !== b.seasonsLeft) out.push(['Prazo', seasons(a.seasonsLeft), seasons(b.seasonsLeft)]);
  for (const [k, l] of [['win', 'Bônus por vitória'], ['promotion', 'Bônus no acesso'], ['title', 'Bônus no título']]) if (((a.bonus || {})[k] || 0) !== ((b.bonus || {})[k] || 0)) out.push([l, money((a.bonus || {})[k]), money((b.bonus || {})[k])]);
  for (const c of a.clauses) if (!list(b.clauses).includes(c)) out.push([clauseOf(c, a).label, 'no contrato', 'fora']);
  return out;
}

function openSlot(hub, slot) { showPlace(hub, { slot }, slot); }
function slotSheet(hub, slot) {
  const { ctx } = hub;
  const label = (slotStates(ctx)[slot] || {}).label || 'Patrocínio';
  const inner = { ...hub, refresh() { hub.refresh(); draw(); } };
  const sheet = openSheet({ title: label, content: null });
  sheet.el.classList.add('sheet--slot');
  function draw() {
    const x = slotStates(ctx)[slot];
    if (!x) { sheet.close(); return; }
    const [ic, color] = slotMeta(slot);
    const offers = openOffers(ctx).filter((o) => o.slot === slot);
    const free = Math.max(0, (x.capacity || 1) - x.deals.length);
    const top = sheet.body.scrollTop;
    sheet.setContent(h('div', { class: 'stack' },
      h('div', { class: 'cm-offer__top' }, h('span', { class: 'tile tile--lg', style: { '--tile': x.unlocked ? color : '#55636d' } }, icon(x.unlocked ? ic : 'lock', 26)), h('p', { class: 'muted' }, x.where)),
      !x.unlocked && h('div', { class: 'cm-note' }, icon('lock', 18), h('span', null, x.lockText || 'Ainda não dá para vender este espaço.')),
      x.deals.map((d) => dealCard(inner, x, d)),
      x.unlocked && free > 0 && h('div', { class: 'cm-note cm-note--free' }, icon('tag', 18), h('span', null, h('b', null, (x.capacity || 1) > 1 ? plural(free, 'espaço livre', 'espaços livres') + '. ' : 'Espaço livre. '), offers.length ? 'Tem proposta esperando aqui embaixo.' : 'Quando uma marca se interessar, a proposta aparece aqui.')),
      offers.length > 0 && [h('h3', { class: 'section-title' }, offers.length > 1 ? 'Propostas para este espaço' : 'Proposta para este espaço'), offers.map((o) => offerCard(inner, o, Math.max(...offers.map((q) => q.weekly))))]));
    sheet.body.scrollTop = top;
  }
  draw();
}

function dealCard(hub, x, d) {
  const { ctx } = hub;
  const drop = async () => {
    const pen = Number.isFinite(d.penalty) ? d.penalty : null;      // sponsorSlots já traz a multa de hoje
    const text = (pen == null ? 'O clube paga a multa prevista em contrato' : pen > 0 ? `O clube paga multa de ${moneyFull(pen)}` : 'Não há multa em dinheiro')
      + (d.barter ? ', perde credibilidade com as marcas e fica sem a permuta.' : `, perde credibilidade com as marcas e deixa de receber ${moneyFull(d.weekly)} por semana.`);
    const heard = await assistantGate(ctx, { kind: 'drop-sponsor', dealId: d.id }, { note: text });
    if (!heard) return;
    if (heard !== 'forced' && !await confirmDialog({ title: `Rescindir com ${d.brand.name}?`, text, confirmLabel: 'Rescindir', danger: true })) return;
    const r = run(ctx, 'dropSponsor', d.id);
    if (r) toast(r.text || `Contrato com ${d.brand.name} rescindido${r.penalty > 0 ? `. Multa de ${moneyFull(r.penalty)}` : ''}.`, 'info');
    hub.refresh();
  };
  return h('article', { class: 'card cm-offer', style: { '--b': brandBg(d.brand) }, dataset: { deal: d.id } },
    h('header', { class: 'cm-offer__top' }, brandMark(d.brand), h('div', null, h('strong', { class: 'cm-offer__name' }, d.brand.name), h('span', { class: 'cluster' }, h('span', { class: 'pill pill--good' }, icon('file-check', 13), 'Em vigor'), sectorPill(ctx, d) || tierPill(d.brand)))),
    h('div', { class: 'cm-offer__pay' }, payLine(d)),
    d.suspended > 0 && h('div', { class: 'cm-note cm-note--warn' }, icon('circle-pause', 18), h('span', null, h('b', null, 'Pagamento parado. '), `A marca volta a pagar em ${plural(d.suspended, 'semana', 'semanas')}.`)),
    terms(d),
    has(ctx, 'dropSponsor') && h('button', { class: 'btn btn--sm btn--block btn--quit', type: 'button', dataset: { k: 'drop-' + d.id }, onClick: drop }, icon('file-x', 18), 'Rescindir'));
}

// ---------- sócios ----------
/** Efeito de outra mensalidade: pergunta à simulação numa cópia do estado, sem repetir a regra aqui. */
function pricePreview(ctx) {
  if (!has(ctx, 'setMemberPrice')) return null;
  const copy = JSON.parse(JSON.stringify(ctx.state));
  const memo = {};
  return (price) => {
    if (price in memo) return memo[price];
    try { const r = ctx.sim.setMemberPrice(copy, price); memo[price] = r && r.ok ? ctx.sim.membersInfo(copy) : null; } catch { memo[price] = null; }
    return memo[price];
  };
}

function membersView(hub) {
  const { ctx, ui } = hub;
  const m = ask(ctx, 'membersInfo');
  if (!m) return h('section', { class: 'card' }, emptyState('id-card', 'Sem dados de sócios', 'Volte depois da próxima rodada.'));
  const { club } = ctx.state;
  const nf = (n) => new Intl.NumberFormat('pt-BR').format(Math.round(n));
  const n = Math.min(m.clubs, 14);

  const card = h('section', { class: 'cm-idcard', style: { '--on': 'var(--on-club)' } },
    h('div', { class: 'cm-idcard__top' }, clubBadge({ ...club, isPlayer: true }, 40), h('div', null, h('strong', null, club.name), h('span', null, 'Sócio-torcedor')), h('i', { class: 'cm-idcard__chip' })),
    h('div', { class: 'cm-idcard__n' }, h('strong', { class: 'num' }, nf(m.count)), h('span', null, m.count === 1 ? 'sócio em dia' : 'sócios em dia')),
    h('div', { class: 'cm-idcard__foot' }, h('span', null, 'Mensalidade', h('b', { class: 'num' }, moneyFull(m.price))), h('span', null, 'Rende', h('b', { class: 'num' }, moneyFull(m.weekly) + '/semana'))));

  const ropeY = (x) => 5 + 11 * Math.abs(Math.sin((x / 300) * Math.PI * 2));
  const rope = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${i * 5} ${ropeY(i * 5).toFixed(1)}`).join('');
  const bunting = s('svg', { viewBox: '0 0 300 44', class: 'cm-bunting', 'aria-hidden': 'true' },
    Array.from({ length: 14 }, (_, i) => {
      const x = 4 + i * 21, a = ropeY(x), b = ropeY(x + 17);
      return s('path', { d: `M${x} ${a}L${x + 17} ${b}V${b + 22}L${x + 8.5} ${(a + b) / 2 + 16}L${x} ${a + 22}Z`, class: i < n ? 'on' : 'off', fill: i < n ? (i % 2 ? club.colors.secondary : club.colors.primary) : null });
    }), s('path', { d: rope, class: 'cm-bunting__rope' }));

  return h('div', { class: 'com-cols' },
    h('div', { class: 'stack' }, card,
      h('section', { class: 'card stack' },
        h('div', { class: 'cm-pot' }, h('span', { class: 'stat__label' }, icon('sprout', 15), 'Potencial hoje'), h('strong', { class: 'num' }, `${nf(m.potential)} sócios`)),
        meter(m.count, Math.max(1, m.potential), 'club'),
        m.text && h('p', { class: 'row__sub' }, m.text)),
      h('section', { class: 'card cm-fanclubs' }, bunting,
        h('div', { class: 'row' }, h('span', { class: 'tile', style: { '--tile': '#d3503a' } }, icon('flag')), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, m.clubs ? plural(m.clubs, 'fã-clube na cidade', 'fã-clubes na cidade') : 'Nenhum fã-clube ainda'), h('span', { class: 'row__sub' }, m.clubs ? 'Trazem sócios e enchem o setor visitante nos jogos fora.' : 'Quando a torcida crescer, o primeiro nasce em algum bar do bairro.'))))),
    h('div', { class: 'stack' }, priceCard(hub, m, ui, nf), campaignCard(hub, m), growthCard(ctx)));
}

function priceCard(hub, m, ui, nf) {
  const { ctx } = hub;
  const preview = pricePreview(ctx);
  if (!preview) return null;
  const lo = Math.ceil(m.min), hi = Math.floor(m.max);
  const step = Math.max(1, Math.round((hi - lo) / 40));
  const top0 = h('div', { class: 'cm-pricebox' }), under = h('div', { class: 'cm-pricebox' });
  // o deslizador fica fora do que se redesenha: trocar o nó no meio do arrasto soltaria o dedo
  const slide = h('input', { type: 'range', class: 'slider', min: lo, max: hi, step: 1, 'aria-label': 'Mensalidade', onInput: () => set(Number(slide.value)) });
  const box = h('section', { class: 'card cm-pricebox' }, top0, hi > lo && slide, under);
  const N = Math.min(13, hi - lo + 1);
  const prices = N > 1 ? [...new Set(Array.from({ length: N }, (_, i) => Math.round(lo + (i * (hi - lo)) / (N - 1))))] : [lo];
  if (ui.price != null && (ui.price < lo || ui.price > hi)) ui.price = null;
  const set = (p, k) => { ui.price = Math.max(lo, Math.min(hi, p)); draw(); if (k) { const b = box.querySelector(`[data-k="${k}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); } };
  function draw() {
    const p = ui.price ?? m.price;
    const now = preview(m.price) || m, next = preview(p) || m;
    const dp = next.potential - now.potential;
    const vals = prices.map((v) => (preview(v) || {}).potential || 0);
    const top = Math.max(1, ...vals);
    const near = prices.reduce((a, v) => (Math.abs(v - p) < Math.abs(a - p) ? v : a), prices[0]);
    const changed = p !== m.price;
    if (Number(slide.value) !== p) slide.value = p;
    slide.style.setProperty('--v', (hi > lo ? ((p - lo) / (hi - lo)) * 100 : 100) + '%');
    slide.setAttribute('aria-valuetext', moneyFull(p));
    top0.replaceChildren(
      h('div', { class: 'gh' }, icon('ticket-percent', 18), h('strong', null, 'Mensalidade')),
      h('div', { class: 'cm-stepper' },
        h('button', { class: 'btn btn--icon', type: 'button', 'aria-label': 'Baixar a mensalidade', dataset: { k: 'less' }, disabled: p <= lo, onClick: () => set(p - step, 'less') }, icon('minus')),
        h('div', { 'aria-live': 'polite' }, h('strong', { class: 'num' }, moneyFull(p)), h('span', null, 'por mês')),
        h('button', { class: 'btn btn--icon', type: 'button', 'aria-label': 'Subir a mensalidade', dataset: { k: 'more' }, disabled: p >= hi, onClick: () => set(p + step, 'more') }, icon('plus'))),
      h('div', { class: 'cm-bars', role: 'img', 'aria-label': `Potencial de sócios por mensalidade, de ${moneyFull(lo)} a ${moneyFull(hi)}` },
        prices.map((v, i) => h('span', { title: `${moneyFull(v)}: ${nf(vals[i])} sócios`, class: v === near && 'on' }, h('i', { style: { height: Math.max(3, (vals[i] / top) * 100) + '%' } })))));
    under.replaceChildren(...[
      h('div', { class: 'cm-bars__x' }, h('span', { class: 'num' }, moneyFull(lo)), h('span', null, 'mais caro, menos gente'), h('span', { class: 'num' }, moneyFull(hi))),
      h('div', { class: 'cm-effect' }, icon(!changed ? 'users' : dp < 0 ? 'trending-down' : 'trending-up', 18),
        h('span', null, 'Potencial de ', h('b', { class: 'num' }, `${nf(next.potential)} sócios`), changed && [' ', h('b', { class: ['num', dp < 0 ? 'is-bad' : dp > 0 && 'is-good'] }, `(${dp > 0 ? '+' : dp < 0 ? '−' : ''}${nf(Math.abs(dp))})`)], '. O número de sócios se ajusta aos poucos, rodada a rodada.')),
      changed && h('div', { class: 'cm-offer__act' }, h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onClick: () => { ui.price = null; draw(); } }, 'Desfazer'),
        h('button', { class: 'btn btn--primary btn--sm', type: 'button', id: 'member-price-ok', onClick: () => { const r = run(ctx, 'setMemberPrice', p); if (r) { ui.price = null; toast(`Mensalidade agora é ${moneyFull(r.price ?? p)}.`, 'good'); hub.refresh(); } } }, `Mudar para ${moneyFull(p)}`))].filter(Boolean));
  }
  draw();
  return box;
}

function campaignCard(hub, m) {
  const { ctx } = hub;
  if (!has(ctx, 'runMemberCampaign')) return null;
  const can = m.canCampaign || { ok: true };
  const done = ctx.state.members.campaigns || 0;
  const go = async () => {
    if (!await confirmDialog({ title: 'Lançar campanha de sócios?', text: `Custa ${moneyFull(m.campaignCost)} e sai do caixa agora.`, confirmLabel: 'Lançar' })) return;
    const r = run(ctx, 'runMemberCampaign');
    if (r) { const got = r.gained ?? r.joined ?? (ask(ctx, 'membersInfo') || m).count - m.count; toast(r.text || (got > 0 ? `Campanha na rua: ${plural(got, 'sócio novo', 'sócios novos')}.` : 'Campanha na rua.'), 'good'); }
    hub.refresh();
  };
  return h('section', { class: 'card stack' },
    h('div', { class: 'row row--bare' }, h('span', { class: 'tile tile--lg', style: { '--tile': '#8a5cf0' } }, icon('megaphone', 26)), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Campanha de sócios'), h('span', { class: 'row__sub' }, 'Carro de som, faixa na praça e ficha de inscrição na porta do estádio.', done > 0 && ` ${plural(done, 'campanha feita', 'campanhas feitas')} nesta temporada.`))),
    h('button', { class: 'btn btn--block', type: 'button', id: 'member-campaign', disabled: !can.ok, onClick: go }, icon('megaphone', 18), `Lançar por ${moneyFull(m.campaignCost)}`),
    !can.ok && can.reason && h('p', { class: 'cm-why' }, icon('info', 15), can.reason));
}

/** Linha do tempo: contagem de sócios se o estado guardar; senão, a receita semanal de sócios. */
function growthCard(ctx) {
  const own = list(ctx.state.members.history).filter((d) => d && Number.isFinite(d.count));
  const byCount = own.length > 1;
  const data = byCount ? own.slice(0, 20).reverse().map((d) => [d.count, d.round]) : list(ctx.state.finance.history).filter((w) => w.income && Number.isFinite(w.income.members)).slice(0, 20).reverse().map((w) => [w.income.members, w.round]);
  if (data.length < 2) return null;
  const W = 300, H = 84, max = Math.max(1, ...data.map((d) => d[0])), min = Math.min(...data.map((d) => d[0]), max * 0.6);
  const x = (i) => 6 + (i / (data.length - 1)) * (W - 12), y = (v) => 10 + (1 - (v - min) / (max - min || 1)) * (H - 20);
  const pts = data.map(([v], i) => [x(i), y(v)]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const show = (v) => (byCount ? plural(v, 'sócio', 'sócios') : moneyFull(v));
  const cap = h('p', { class: 'chart__caption', 'aria-live': 'polite' });
  const dot = s('circle', { r: 5, class: 'chart__dot' });
  const pick = (i) => { dot.setAttribute('cx', pts[i][0]); dot.setAttribute('cy', pts[i][1]); cap.replaceChildren(h('strong', { class: 'num' }, show(data[i][0])), h('span', { class: 'muted' }, 'rodada ' + data[i][1])); };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `De ${show(data[0][0])} a ${show(data[data.length - 1][0])}` },
    s('path', { d: `${path}L${pts[pts.length - 1][0]} ${H}L6 ${H}Z`, fill: 'var(--club-ink)', opacity: 0.16 }), s('path', { d: path, class: 'chart__line' }), dot);
  const seek = (e) => { const r = svg.getBoundingClientRect(); pick(Math.max(0, Math.min(data.length - 1, Math.round((((e.clientX - r.left) / r.width) * W - 6) / (W - 12) * (data.length - 1))))); };
  svg.addEventListener('pointerdown', seek); svg.addEventListener('pointermove', seek); svg.addEventListener('pointerleave', () => pick(data.length - 1));
  pick(data.length - 1);
  return h('section', { class: 'card' }, h('div', { class: 'gh' }, icon('chart-line', 18), h('strong', null, byCount ? 'Crescimento do quadro' : 'Receita de sócios por semana')), cap, svg);
}

// ---------- negócios ----------
const VENTURE = { bar: ['beer', '#d98a1c'], downtown: ['shopping-bag', '#d1487f'], museum: ['trophy', '#c0a012'], mall: ['store', '#6a5ae0'], hotel: ['bed-double', '#1597a5'] };

function ventureArt(id, v, colors) {
  const c1 = colors.primary, c2 = colors.secondary;
  const lit = '#ffe08a', glass = '#9fd4ea';
  const win = (x, y, w, ht, f = lit) => s('rect', { x, y, width: w, height: ht, rx: 1.5, fill: f });
  const grid = (x, y, cols, rows, dx, dy, w, ht) => Array.from({ length: cols * rows }, (_, i) => win(x + (i % cols) * dx, y + Math.floor(i / cols) * dy, w, ht, (i * 5 + 2) % 7 < 4 ? lit : '#4a6b86'));
  const sign = (x, y, w, t, bg = c1, size = 11) => [s('rect', { x, y, width: w, height: 17, rx: 4, fill: bg }), s('text', { x: x + w / 2, y: y + 12.5, 'text-anchor': 'middle', 'font-size': size, fill: onColor(bg) }, t)];
  const awning = (x, y, w, n) => Array.from({ length: n }, (_, i) => s('path', { d: `M${x + (i * w) / n} ${y}h${w / n}v10a${w / n / 2} 5 0 0 1 ${-w / n} 0Z`, fill: i % 2 ? '#fff' : c1 }));
  const art = {
    bar: () => [s('path', { d: 'M90 42H230V108H90Z', fill: '#c9764a' }), s('path', { d: 'M84 42L96 30H224L236 42Z', fill: '#8a4630' }), sign(116, 34, 88, 'BAR DO CLUBE', c2, 10.5), win(100, 72, 34, 22), s('path', { d: 'M146 70h28v38h-28Z', fill: '#5b2f1d' }), win(186, 72, 34, 22), awning(90, 56, 140, 10),
      [52, 262].map((x) => [s('path', { d: `M${x} 58V104`, stroke: '#d9dfe3', 'stroke-width': 2.5 }), s('path', { d: `M${x - 26} 66Q${x} 42 ${x + 26} 66Z`, fill: c2 }), s('rect', { x: x - 13, y: 88, width: 26, height: 4, rx: 2, fill: '#fff' }), s('path', { d: `M${x - 18} 96v12M${x + 18} 96v12M${x - 22} 96h8M${x + 14} 96h8`, stroke: '#ffd24a', 'stroke-width': 3 })])],
    downtown: () => [s('path', { d: 'M40 50H110V108H40Z', fill: '#7f8fa0' }), grid(50, 58, 3, 2, 19, 20, 11, 12), s('path', { d: 'M216 38H282V108H216Z', fill: '#a58a78' }), grid(226, 46, 3, 3, 18, 18, 10, 11), s('path', { d: 'M104 24H222V108H104Z', fill: '#efe6d8' }), sign(116, 30, 94, 'LOJA OFICIAL', c1), awning(104, 52, 118, 8), win(112, 70, 40, 32, glass), win(174, 70, 40, 32, glass), s('path', { d: 'M156 70h14v38h-14Z', fill: '#4d3a2b' }),
      [120, 182].map((x) => s('path', { d: 'M8 0Q12 3 16 0L24 6L21 12L18 10V24H6V10L3 12L0 6Z', fill: c1, stroke: c2, 'stroke-width': 1.5, transform: `translate(${x} 74)` }))],
    museum: () => [s('path', { d: 'M76 100H244V108H76ZM84 94H236V100H84Z', fill: '#cfc6b4' }), s('path', { d: 'M92 52H228V94H92Z', fill: '#8f8573' }), [98, 122, 146, 170, 194, 216].map((x) => s('rect', { x, y: 52, width: 9, height: 42, fill: '#f3ecdc' })), s('path', { d: 'M82 52L160 16L238 52Z', fill: '#e8dfcb' }), s('path', { d: 'M150 30h20v5a10 9 0 0 1-20 0ZM158 43h4v4h-4ZM154 47h12v3h-12Z', fill: '#d7a21a' }), s('path', { d: 'M88 52H232V56H88Z', fill: c1 }), [60, 260].map((x) => [s('path', { d: `M${x} 108V34`, stroke: '#d9dfe3', 'stroke-width': 2.5 }), s('path', { d: `M${x} 35h24l-6 8 6 8h-24Z`, fill: c1 })])],
    mall: () => [s('path', { d: 'M30 58H290V108H30Z', fill: '#d9dee6' }), s('path', { d: 'M110 30Q160 14 210 30V108H110Z', fill: glass }), s('path', { d: 'M110 30Q160 14 210 30M135 24V108M160 22V108M185 24V108M110 52H210M110 76H210', stroke: '#fff', 'stroke-width': 2, fill: 'none', opacity: 0.8 }), sign(122, 40, 76, 'SHOPPING', c1, 12), [[38, '#e24d8b'], [74, '#e0a11b'], [218, '#2f9e57'], [254, '#6a5ae0']].map(([x, f]) => [win(x, 80, 28, 24), s('rect', { x, y: 72, width: 28, height: 7, fill: f })]), s('path', { d: 'M30 58H110V64H30ZM210 58H290V64H210Z', fill: c2 }), [52, 268].map((x) => s('path', { d: `M${x} 58V38h18l-5 6 5 6h-18`, fill: c1, stroke: '#fff', 'stroke-width': 1 }))],
    hotel: () => [s('path', { d: 'M116 14H204V108H116Z', fill: '#4c6f8f' }), grid(125, 34, 5, 4, 15, 14, 9, 8), sign(128, 13, 64, 'HOTEL', c1, 12), s('path', { d: 'M74 66H116V108H74ZM204 66H246V108H204Z', fill: '#6d8fae' }), grid(81, 73, 2, 2, 17, 14, 10, 8), grid(211, 73, 2, 2, 17, 14, 10, 8), s('path', { d: 'M138 92H182V98H138Z', fill: c2 }), s('path', { d: 'M148 98h24v10h-24Z', fill: lit }), [56, 264].map((x) => [s('path', { d: `M${x} 108Q${x + 3} 88 ${x} 76`, stroke: '#7a5636', 'stroke-width': 4, fill: 'none' }), s('path', { d: `M${x} 76q-16-8-20 6M${x} 76q16-8 20 6M${x} 76q-10-14-16-8M${x} 76q10-14 16-8`, stroke: '#4fae62', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' })])],
  }[id];
  const works = v.buildWeeksLeft > 0;
  const plan = !v.level && !works;
  return s('svg', { viewBox: '0 0 320 122', class: ['cm-vart', plan && 'cm-vart--plan', works && 'cm-vart--works'].filter(Boolean).join(' '), 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax slice' },
    s('g', { class: 'cm-vart__b' }, art ? art() : s('rect', { x: 110, y: 40, width: 100, height: 68, fill: '#8796a2' })), s('path', { d: 'M-80 108H400V122H-80Z', fill: plan ? 'rgba(160,205,255,.14)' : '#3b4a45' }),
    works && s('g', { class: 'cm-scaf' }, s('path', { d: 'M70 108V22M120 108V22M170 108V22M220 108V22M250 108V22M62 50H258M62 80H258M70 80L120 50M120 80L170 50M170 80L220 50' }), s('path', { d: 'M62 47H258v5H62ZM62 77H258v5H62Z', class: 'cm-scaf__w' })));
}

function venturesView(hub) {
  const { ctx } = hub;
  const all = list(ask(ctx, 'listVentures'));
  const weekly = all.reduce((n, v) => n + (v.weekly || 0), 0), upkeep = all.reduce((n, v) => n + (v.upkeep || 0), 0);
  return h('div', { class: 'stack' },
    h('section', { class: 'com-head' }, h('div', null, h('strong', { class: 'com-big num' }, moneyFull(weekly)), h('p', { class: 'muted' }, 'por semana')), upkeep > 0 && h('div', { class: 'com-head__n' }, h('span', { class: 'pill' }, icon('wrench', 13), `Manutenção ${money(upkeep)}`))),
    all.length ? h('div', { class: 'com-grid' }, all.map((v) => ventureCard(hub, v))) : h('section', { class: 'card' }, emptyState('store', 'Nenhum negócio disponível', 'Cresça o clube para investir fora do campo.')));
}

function ventureCard(hub, v) {
  const { ctx } = hub;
  const [ic, color] = VENTURE[v.id] || ['store', '#5f7280'];
  const works = v.buildWeeksLeft > 0;
  const can = v.canBuild || { ok: false };
  const verb = v.level ? 'Ampliar' : 'Construir';
  const build = async () => {
    const heard = await assistantGate(ctx, { kind: 'venture', id: v.id }, { note: `Custa ${moneyFull(v.next.cost)} e a obra leva ${plural(v.next.weeks, 'semana', 'semanas')}.` });
    if (!heard) return;
    if (heard !== 'forced' && !await confirmDialog({ title: `${verb} ${v.name}?`, text: `Custa ${moneyFull(v.next.cost)} e a obra leva ${plural(v.next.weeks, 'semana', 'semanas')}.`, confirmLabel: verb })) return;
    if (run(ctx, 'buildVenture', v.id)) toast(`Obra começou: ${v.name}.`, 'good');
    hub.refresh();
  };
  const status = works ? h('span', { class: 'pill pill--warn' }, icon('hammer', 13), 'Em obra') : !v.unlocked ? h('span', { class: 'pill' }, icon('lock', 13), 'Bloqueado')
    : v.level ? h('span', { class: 'pill pill--good' }, icon('door-open', 13), 'Aberto') : h('span', { class: 'pill pill--info' }, icon('drafting-compass', 13), 'No papel');
  return h('article', { class: ['card cm-venture', !v.unlocked && 'is-locked'], dataset: { venture: v.id } },
    h('div', { class: 'cm-venture__art' }, ventureArt(v.id, v, ctx.state.club.colors), status),
    h('div', { class: 'cm-venture__b' },
      h('header', null, h('span', { class: 'tile', style: { '--tile': v.unlocked ? color : '#55636d' } }, icon(ic)), h('div', null, h('strong', null, v.name),
        h('span', { class: 'cm-lvl', role: 'img', 'aria-label': `Nível ${v.level} de ${v.maxLevel}` }, Array.from({ length: v.maxLevel || 0 }, (_, i) => h('i', { class: i < v.level ? 'on' : i === v.level && works && 'now' })), h('span', null, v.level && v.levelName ? v.levelName : `Nível ${v.level} de ${v.maxLevel}`)))),
      h('p', { class: 'row__sub' }, v.desc),
      v.level > 0 && h('div', { class: 'cm-facts' }, fact('trending-up', 'Rende', h('span', { class: 'num is-good' }, money(v.weekly) + '/sem.')), fact('wrench', 'Manutenção', h('span', { class: 'num' }, money(v.upkeep) + '/sem.'))),
      works && h('div', { class: 'cm-hazard' }, icon('hard-hat', 18), h('span', null, v.buildWeeksLeft === 1 ? 'Falta 1 semana de obra' : `Faltam ${v.buildWeeksLeft} semanas de obra`)),
      !works && v.next && h('div', { class: 'cm-nextlvl' }, h('span', null, icon(v.level ? 'arrow-up' : 'sparkles', 15), v.next.text || 'Próximo nível'), v.next.weekly > 0 && h('b', { class: 'num is-good' }, `Rende ${money(v.next.weekly)}/sem.`),
        v.unlocked && v.next.upkeep > v.next.weekly && h('p', { class: 'cm-why is-warn' }, icon('triangle-alert', 15), 'Com a torcida de hoje, não paga a própria manutenção.')),
      !works && (v.next ? [
        h('button', { class: ['btn btn--block', can.ok && 'btn--primary'], type: 'button', dataset: { k: 'build-' + v.id }, disabled: !can.ok || !has(ctx, 'buildVenture'), onClick: build }, icon(can.ok || v.unlocked ? 'hammer' : 'lock', 18), h('span', null, `${verb} · ${money(v.next.cost)} · ${v.next.weeks} sem.`)),
        !can.ok && h('p', { class: 'cm-why' }, icon(v.unlocked ? 'info' : 'lock', 15), (!v.unlocked && v.lockText) || can.reason || 'Ainda não dá para construir.'),
      ] : v.level > 0 && h('p', { class: 'cm-why is-good' }, icon('circle-check', 15), 'No tamanho máximo.'))));
}

// ---------- peças para outras telas ----------
/** Resumo de uma linha dos patrocínios; null sem a simulação comercial. */
export function sponsorsCard(ctx) {
  if (!SEGMENTS[1].ready(ctx)) return null;
  const st = Object.values(slotStates(ctx));
  const deals = st.flatMap((x) => x.deals);
  const n = openOffers(ctx).length;
  const weekly = st.reduce((t, x) => t + (x.weekly || 0), 0);
  const names = [...new Set(deals.map((d) => d.brand.short || d.brand.name))];
  return h('button', { class: 'card row row--tap sponsors-card', type: 'button', onClick: () => openCommercial(ctx, 'patrocinios') },
    deals.length ? h('span', { class: 'cm-brandpile' }, deals.slice(0, 3).map((d) => brandMark(d.brand, 'sm'))) : h('span', { class: 'tile', style: { '--tile': '#2f7de1' } }, icon('handshake')),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, deals.length ? 'Patrocínios' : 'Nenhum patrocinador'), h('span', { class: 'row__sub sponsors-card__n' }, names.length ? `${money(weekly)}/sem. ${names.join(', ')}` : n ? 'Tem marca querendo conversar.' : 'A camisa está limpa.')),
    h('span', { class: 'row__end' }, n > 0 && h('span', { class: 'pill pill--info', 'aria-label': plural(n, 'proposta espera', 'propostas esperam') + ' resposta' }, icon('mail-open', 13), n), icon('chevron-right', 18)));
}

/** Abre a folha de Finanças no segmento: 'resumo' | 'patrocinios' | 'socios' | 'negocios'. */
export function openCommercial(ctx, segmento = 'patrocinios') { return openFinance(ctx, segmento); }
