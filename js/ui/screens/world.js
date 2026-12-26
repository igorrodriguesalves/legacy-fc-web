// Mundo vivo: notícias e leis, torcida organizada, tribunal, o que vale o jogo, rodada ao vivo e arbitragem (contrato v1.5, seção 16).
// Cada peça devolve um elemento pronto, ou null quando a simulação ainda não tem aquilo.
import { h, s, icon, duo, money, moneyFull, openSheet, confirmDialog, clubBadge, onColor, emptyState, has, ask, run, moodOf } from '../kit.js';
import { audio } from '../../audio/index.js';
import { clubName } from './squad.js';
import { assistantGate } from './tutor.js';

// ---------- miudezas ----------
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const int = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const flag = (v) => (v && typeof v === 'object' ? !!v.ok : !!v);      // aceita true ou { ok, reason }

// O Lucide não tem apito: desenho no mesmo traço.
const DRAW = {
  whistle: [['circle', { cx: 8.6, cy: 14.6, r: 6 }], ['circle', { cx: 8.6, cy: 14.6, r: 1.9 }], ['path', { d: 'M8.6 8.6h12a1 1 0 0 1 1 1v2.6a1 1 0 0 1-1 1h-6M8.6 8.6V6.2M13 2.6v2.6M17.6 3.4l-1.2 2.2' }]],
};
/** Ícone Lucide ou um dos desenhos daqui. */
function ico(name, size = 20) {
  if (!DRAW[name]) return icon(name, size);
  return s('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon' },
    DRAW[name].map(([tag, attrs]) => s(tag, attrs)));
}
const tile = (ic, color, cls = '') => h('span', { class: ['tile', cls], style: { '--tile': color } }, ico(ic, cls.includes('lg') ? 27 : cls.includes('sm') ? 16 : 20));
const head = (ic, title, color, end) => h('div', { class: 'gh' }, tile(ic, color, 'tile--sm'), h('strong', null, title), end && h('span', { class: 'gh__e' }, end));
/** Primeiro par cuja expressão casa com o texto. */
const lookup = (table, text, fallback) => (table.find(([re]) => re.test(text)) || [0, ...fallback]).slice(1);

/** Folha que se redesenha no mesmo lugar: rolagem e foco ficam onde estavam. draw(refresh, sheet) devolve o conteúdo. */
function folio({ title, draw, bar }) {
  const sheet = openSheet({ title, content: null });
  if (bar) sheet.el.insertBefore(bar, sheet.body);
  const refresh = (top = sheet.body.scrollTop) => {
    const active = document.activeElement, key = active && sheet.el.contains(active) && active.dataset.k;
    try { sheet.setContent(draw(refresh, sheet)); } catch (err) {
      console.error(err);
      sheet.setContent(emptyState('triangle-alert', 'Esta parte não abriu', 'Tente de novo depois da próxima rodada.'));
    }
    sheet.body.scrollTop = top;
    const again = key && sheet.el.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (again && !again.disabled) again.focus({ preventScroll: true });
  };
  refresh(0);
  return { sheet, refresh };
}

// ---------- mundo da bola ----------
const KIND = {
  law: ['gavel', '#7b5cd6', 'Lei'], economy: ['coins', '#d98412', 'Economia'],
  football: ['trophy', '#2c9f4b', 'Futebol'], city: ['building-2', '#2f78dc', 'Cidade'],
};
const kindOf = (e) => KIND[e.kind] || ['newspaper', '#5d7482', 'Notícia'];

const EFFECT_ICON = [
  [/patroc|aposta|marca|camisa/i, 'handshake'], [/visitante|torcida/i, 'users'], [/ingresso|bilheteria|p[úu]blico/i, 'ticket'],
  [/cerveja|bebida|\bbar\b|comida/i, 'beer'], [/sal[áa]rio|pedid/i, 'wallet'], [/obra|constru/i, 'hammer'], [/garoto|base\b|jovens/i, 'graduation-cap'],
  [/pr[êe]mio|cota|\bTV\b/i, 'tv'], [/energia|calend[áa]rio/i, 'battery-medium'], [/sinalizador/i, 'flame'], [/v[íi]deo/i, 'monitor-play'], [/mercado|contrata|jogador/i, 'arrow-left-right'],
];
const minus = (t) => String(t).replace(/(^|[\s(])-(?=[\dR])/g, '$1−');      // hífen antes de número vira sinal de menos
/** 'good' | 'bad' | '' pelo sinal do número. Em tensão, risco e multa, subir é ruim. */
const toneOf = (t) => {
  const up = /\+\s?[\dR]/.test(t), down = /[−-]\s?[\dR]/.test(t);
  return up === down ? '' : up !== /tens[ãa]o|risco|multa/i.test(t) ? 'good' : 'bad';
};
const effects = (list) => list?.length > 0 && h('div', { class: 'cluster fx' }, list.map((t) => h('span', { class: ['pill', toneOf(t) && 'pill--' + toneOf(t)] }, toneOf(t) && icon(/\+/.test(t) ? 'trending-up' : 'trending-down', 13), minus(t))));
/** Efeito em texto ou { text, tone, icon }: devolve [ícone, texto, tom, número]. Em custo, subir é ruim. */
function effectLook(e) {
  const text = typeof e === 'string' ? e : e.text, value = text.match(/^(.+): ([+−-]\d+%)$/);
  const cost = /custa|custo|obra|sal[áa]rio|pedid|pre[çc]o|mercado/i.test(text);
  const down = /menos|\bcai|encolhe|proibid|vetad|suspens|perde|\bsem\b|[−-]\s?\d/i.test(text), up = /mais|sobe|cresce|liberad|volta|melhor|\+\s?\d/i.test(text);
  const tone = e.tone || (down === up ? '' : (down ? cost && !/proibid|vetad/i.test(text) : !cost) ? 'good' : 'bad');
  return [e.icon || lookup(EFFECT_ICON, text, ['circle-dot'])[0], value ? value[1] : text, tone, value && value[2].replace('-', '−')];
}
const effectLine = (e) => { const [ic, text, tone, value] = effectLook(e); return h('span', { class: ['mw-eff', tone && 'mw-eff--' + tone] }, h('i', null, ico(ic, 15)), h('span', null, text), value && h('b', { class: 'num' }, value)); };
const leftText = (left) => (typeof left === 'string' ? left : left == null ? 'Sem prazo' : left <= 1 ? 'Última semana' : `${left} semanas`);

/** Recorte de jornal com a manchete. */
function clipping(ctx, headline) {
  const { season } = ctx.state;
  return h('span', { class: 'mw-clip' },
    h('span', { class: 'mw-clip__top' }, h('strong', null, 'Mundo da bola'), h('span', { class: 'num' }, `Temporada ${season.number}, rodada ${Math.min(season.round + 1, season.totalRounds)}`)),
    h('span', { class: 'mw-clip__h' }, headline || 'Semana calma no futebol'));
}

/** Cartão do clube: manchete e o que está em vigor. Toque abre a folha. */
export function worldCard(ctx) {
  const w = ask(ctx, 'worldInfo');
  if (!w) return null;
  const list = w.active || [];
  return h('button', { type: 'button', class: 'card mw-world', id: 'open-world', onClick: () => openWorld(ctx) },
    clipping(ctx, w.headline),
    list.slice(0, 3).map((e) => {
      const [ic, color, label] = kindOf(e), first = e.effects?.[0] && effectLook(e.effects[0]);
      return h('span', { class: 'mw-world__e' }, tile(ic, color),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, first ? first[1] : e.title, first?.[3] && h('b', { class: ['num', first[2] && 'is-' + first[2]] }, ' ' + first[3])), h('span', { class: 'row__sub' }, first ? e.title : label)),
        h('span', { class: 'pill' }, icon('hourglass', 13), typeof e.left === 'number' && e.left > 1 ? `${e.left} sem` : leftText(e.left)));
    }),
    h('span', { class: 'mw-world__more' }, list.length > 3 ? `Mais ${list.length - 3} em vigor` : list.length ? 'Ver o que muda para o clube' : 'Nenhuma regra mudou. Ver o regulamento', icon('chevron-right', 16)));
}

const SECTOR = { bet: 'Apostas', apostas: 'Apostas', beer: 'Cerveja', cervejaria: 'Cerveja' };
const FLARES = { allowed: ['good', 'Permitido'], tolerated: ['warn', 'Tolerado'], banned: ['bad', 'Proibido'] };
/** O regulamento em quatro faróis. */
function rulesCard(rules) {
  if (!rules) return null;
  const banned = (rules.bannedSectors || []).map((x) => SECTOR[x] || x);
  const cell = (ic, label, [tone, value]) => h('div', { class: 'mw-rule mw-rule--' + tone }, h('i', null, ico(ic, 19)), h('div', null, h('span', null, label), h('strong', null, value)));
  // multiplicadores que saíram do normal; em custo, subir é ruim
  const gauges = [['sponsorMarket', 'handshake', 'Patrocínio'], ['ticketDemand', 'ticket', 'Procura por ingresso'], ['barIncome', 'beer', 'Bar do estádio'], ['prizes', 'tv', 'Prêmios e cotas'],
    ['youthGrowth', 'graduation-cap', 'Evolução da base'], ['recovery', 'battery-medium', 'Recuperação de energia'], ['wageDemand', 'wallet', 'Pedida salarial', 1], ['marketPrices', 'arrow-left-right', 'Preço de jogador', 1], ['buildCost', 'hammer', 'Custo de obra', 1]]
    .map(([k, ic, label, cost]) => [ic, label, Math.round(((rules[k] ?? 1) - 1) * 100), cost]).filter((g) => g[2]);
  return h('div', { class: 'card stack' }, head('scroll-text', 'O regulamento hoje', '#5d7482'),
    h('div', { class: 'mw-rules' },
      cell('handshake', 'Marca vetada', banned.length ? ['bad', banned.join(', ')] : ['good', 'Nenhuma']),
      cell('flame', 'Sinalizador', FLARES[rules.flares] || ['warn', 'Tolerado']),
      cell('users', 'Visitante no clássico', rules.awayFans === false ? ['bad', 'Torcida única'] : ['good', 'Liberado']),
      cell('monitor-play', 'Árbitro de vídeo', rules.var ? ['good', 'Tem'] : ['off', 'Não tem'])),
    gauges.length > 0 && h('div', { class: 'mw-trends' }, gauges.map(([ic, label, v, cost]) => h('div', { class: (v > 0) !== !!cost ? 'is-good' : 'is-bad' }, ico(ic, 16), h('span', null, label),
      h('strong', { class: 'num' }, icon(v > 0 ? 'trending-up' : 'trending-down', 15), `${v > 0 ? '+' : '−'}${Math.abs(v)}%`)))));
}

/** Folha: cada evento em vigor com causa, efeito e prazo; regulamento e histórico. */
export function openWorld(ctx) {
  if (!has(ctx, 'worldInfo')) return null;
  return folio({
    title: 'Mundo da bola',
    draw() {
      const w = ask(ctx, 'worldInfo') || {}, world = ctx.state.world || {}, list = w.active || [], log = world.log || [];
      const event = (e) => {
        const [ic, color, label] = kindOf(e), since = (world.active || []).find((x) => x.id === e.id)?.started;
        return h('article', { class: 'card mw-event', style: { '--tile': color } },
          h('header', null, tile(ic, color, 'tile--lg'), h('div', null, h('span', { class: 'mw-event__k' }, label), h('strong', null, e.title))),
          e.text && h('p', null, e.text),
          e.effects?.length > 0 && h('div', { class: 'mw-effs' }, e.effects.map(effectLine)),
          h('footer', null, icon(e.left == null ? 'infinity' : 'hourglass', 16), h('span', null, typeof e.left === 'number' && e.left > 1 ? `Faltam ${e.left} semanas` : e.left == null ? 'Sem data para acabar' : leftText(e.left)),
            e.left > 0 && e.left <= 12 && h('i', { class: 'mw-weeks', 'aria-hidden': 'true' }, Array.from({ length: e.left }, () => h('i'))),
            since && h('span', { class: 'muted' }, `Desde a rodada ${since.round + 1}`)));
      };
      return duo([clipping(ctx, w.headline), list.length ? list.map(event) : h('div', { class: 'card' }, emptyState('sun', 'Nada fora do normal', 'Quando sair lei nova, crise ou cota de TV, a notícia chega aqui com o prazo e o efeito no clube.'))],
        [rulesCard(w.rules), log.length > 0 && h('div', { class: 'card stack' }, head('history', 'O que já aconteceu', '#8a6a3a'),
          h('ol', { class: 'mw-log' }, log.slice(0, 12).map((x) => h('li', { style: { '--tile': x.kind ? kindOf(x)[1] : null } }, h('span', { class: 'num' }, `T${x.season}, rod. ${x.round + 1}`), h('strong', null, x.title)))))]);
    },
  }).sheet;
}

// ---------- torcida organizada ----------
const SKIN = ['#f1c9a2', '#cf9468', '#93613f', '#653f29'];
const BAND = ['Sem instrumentos', 'Surdo e caixa', 'Bateria montada', 'Bateria completa'];

/** Um tambor visto de frente: raio w, altura H, base em y. ghost = instrumento que a torcida ainda não tem. */
function drum(x, y, w, H, body, trim, ghost) {
  const ry = w * 0.3, top = y - H;
  const shell = `M${x - w} ${top}V${y}a${w} ${ry} 0 0 0 ${2 * w} 0V${top}`;
  if (ghost) return s('g', { class: 'mw-ghost' }, s('path', { d: shell }), s('ellipse', { cx: x, cy: top, rx: w, ry }));
  const rods = [-0.62, 0, 0.62].map((f) => `M${x + f * w} ${top + ry * Math.sqrt(1 - f * f)}V${y + ry * Math.sqrt(1 - f * f)}`).join('');
  return s('g', null, s('path', { d: shell, fill: body }),
    s('path', { d: `M${x - w} ${y - H * 0.62}a${w} ${ry} 0 0 0 ${2 * w} 0v${H * 0.3}a${w} ${ry} 0 0 1 ${-2 * w} 0z`, fill: trim }),
    s('path', { d: rods, class: 'mw-rod' }), s('path', { d: `M${x - w} ${y}a${w} ${ry} 0 0 0 ${2 * w} 0`, class: 'mw-rim' }),
    s('ellipse', { cx: x, cy: top, rx: w, ry, class: 'mw-skin' }));
}
/** Instrumentos por nível de bateria, da esquerda para a direita. draw(ghost, cores). */
const KIT = [
  { lv: 3, x: 34, draw: (g) => s('g', { class: g ? 'mw-ghost' : 'mw-horn' }, s('path', { d: 'M22 96l20-8v18l-20-6zM42 86c5 2 5 20 0 22' }), !g && s('path', { d: 'M12 97l10-1', class: 'mw-stick' })) },
  { lv: 2, x: 78, draw: (g, a, b) => (g ? s('g', { class: 'mw-ghost' }, s('circle', { cx: 78, cy: 104, r: 11 })) : s('g', null, s('circle', { cx: 78, cy: 104, r: 11, fill: b }), s('circle', { cx: 78, cy: 104, r: 8, class: 'mw-skin' }))) },
  { lv: 1, x: 128, draw: (g, a, b) => drum(128, 118, 19, 13, b, a, g) },
  { lv: 1, x: 186, draw: (g, a, b) => drum(186, 124, 27, 34, a, b, g) },
  { lv: 2, x: 240, draw: (g, a, b) => drum(240, 122, 13, 27, b, a, g) },
  { lv: 3, x: 294, draw: (g, a, b) => drum(294, 124, 24, 30, a, b, g) },
  { lv: 3, x: 336, draw: (g) => s('g', { class: g ? 'mw-ghost' : 'mw-shaker' }, s('rect', { x: 325, y: 92, width: 24, height: 9, rx: 3 }), !g && [330, 337, 344].map((x) => s('circle', { cx: x, cy: 96.5, r: 3 }))) },
];

/** O setor da organizada: faixa com o nome, gente e a bateria que ela tem. Faixa de cabeça para baixo é protesto. */
export function standArt(ctx, info) {
  const { primary, secondary } = ctx.state.club.colors, band = Math.max(0, Math.min(3, info.band || 0));
  const angry = info.heat >= 70 || info.relation <= 22, out = info.policy?.organized === 'ban', fenced = info.policy?.organized === 'restrict';
  const shirts = [primary, secondary, '#eef2f4', primary];
  const fan = (x, y, r, i) => {
    const up = !angry && !out && (i * 7) % 5 < 2 + band;
    return s('g', null,
      up && s('path', { d: `M${x - r * 1.05} ${y + r * 1.7}L${x - r * 1.5} ${y - r * 1.2}M${x + r * 1.05} ${y + r * 1.7}L${x + r * 1.5} ${y - r * 1.2}`, stroke: SKIN[(i * 3) % 4], 'stroke-width': r * 0.55, 'stroke-linecap': 'round' }),
      s('path', { d: `M${x - r * 1.45} ${y + r * 4}v${-r * 1.7}a${r * 1.45} ${r * 1.45} 0 0 1 ${r * 2.9} 0v${r * 1.7}z`, fill: shirts[(i * 5 + 1) % 4] }), s('circle', { cx: x, cy: y, r, fill: SKIN[(i * 3) % 4] }));
  };
  // torcida pequena aparece rala: no máximo um boneco por integrante
  const few = Math.max(7, Number(info.size) || 35);
  const rows = [[18, 53, 5.6, 19], [8, 74, 6.6, 16]].flatMap(([x0, y, r, n], k) => Array.from({ length: n }, (_, i) => fan(x0 + i * (k ? 23.2 : 18.2) + ((i * 11) % 5) - 2, y + ((i * 7) % 4), r, i + k * 19))).filter((_, i) => (i * 13 + 5) % 35 < few);
  const name = String(info.name || 'Torcida organizada').toUpperCase(), ink = onColor(secondary);
  const label = `${info.name}: ${info.bandLabel || BAND[band]}${out ? ', barrada no estádio' : angry ? ', em protesto, com a faixa de cabeça para baixo' : ''}`;
  return s('svg', { class: ['mw-stand', out && 'is-out', angry && 'is-angry'].filter(Boolean).join(' '), viewBox: '0 0 360 132', preserveAspectRatio: 'xMidYMax slice', role: 'img', 'aria-label': label },
    s('path', { d: 'M0 0H360V132H0z', class: 'mw-stand__bg' }), s('path', { d: 'M0 68H360M0 92H360', class: 'mw-stand__step' }),
    !out && info.policy?.flares === 'tolerate' && s('g', { class: 'mw-smoke' }, s('circle', { cx: 318, cy: 34, r: 24, fill: secondary }), s('circle', { cx: 340, cy: 14, r: 22, fill: primary }), s('circle', { cx: 300, cy: 12, r: 16, fill: '#fff' })),
    s('g', { class: 'mw-crowd' }, [0, 1, 2].map((n) => s('g', { class: 'mw-fan' }, rows.filter((_, i) => i % 3 === n)))),
    !out && info.policy?.flares === 'tolerate' && s('g', { class: 'mw-flare' }, s('path', { d: 'M316 70V52', class: 'mw-stick' }), s('circle', { cx: 316, cy: 49, r: 9 }), s('circle', { cx: 316, cy: 49, r: 3.6 })),
    !out && s('g', { class: 'mw-faixa', transform: angry ? 'rotate(180 180 25)' : null },
      s('path', { d: 'M54 12Q118 7 180 12T306 12V37Q244 42 180 37T54 37Z', fill: secondary }), s('path', { d: 'M54 12Q118 7 180 12T306 12M306 37Q244 42 180 37T54 37', stroke: primary }),
      s('text', { x: 180, y: 30.4, 'text-anchor': 'middle', fill: ink, textLength: name.length > 17 ? 232 : null, lengthAdjust: 'spacingAndGlyphs' }, name)),
    fenced && s('path', { class: 'mw-fence', d: 'M0 84H360M0 100H360' + Array.from({ length: 19 }, (_, i) => `M${i * 20} 80V112`).join('') }),
    s('path', { d: 'M0 112H360V132H0z', class: 'mw-stand__floor' }),
    KIT.map((it, i) => {
      const own = it.lv <= band && !out, r = 8;
      return s('g', null,
        own && s('g', null, s('path', { d: `M${it.x - 13} 112V98a13 13 0 0 1 26 0v14z`, fill: shirts[i % 2] }), s('circle', { cx: it.x, cy: 76, r, fill: SKIN[(i * 3 + 1) % 4] })),
        it.draw(!own, primary, secondary),
        own && i > 2 && i < 6 && s('g', { class: 'mw-beat', style: `animation-delay:${-i * 0.23}s` }, s('path', { d: `M${it.x - 15} 97L${it.x - 5} 90M${it.x + 15} 97L${it.x + 5} 90`, class: 'mw-stick' }), s('circle', { cx: it.x - 4, cy: 89, r: 3, fill: '#fff' }), s('circle', { cx: it.x + 4, cy: 89, r: 3, fill: '#fff' })));
    }));
}

const HEAT = [[25, '#45c8d8'], [50, '#d9cf5c'], [70, '#ff9f45'], [101, '#ff5a4f']];
const heatColor = (v) => HEAT.find(([max]) => v < max)[1];
/** Medidor em faixa colorida com marcador. heat: nele, subir é ruim. */
function gauge(label, ic, value, word, color, heat) {
  return h('div', { class: ['mw-gauge', heat && 'mw-gauge--heat'], role: 'meter', 'aria-label': `${label}: ${word || ''}`, 'aria-valuenow': Math.round(value), 'aria-valuemin': 0, 'aria-valuemax': 100, style: { '--c': color } },
    h('span', { class: 'mw-gauge__i' }, icon(ic, 19)),
    h('span', { class: 'mw-gauge__l' }, label, word && h('b', null, word)),
    h('span', { class: 'mw-gauge__t' }, h('i', { style: { left: Math.max(0, Math.min(100, value)) + '%' } })));
}
const gauges = (i) => h('div', { class: 'mw-gauges' },
  gauge('Relação', moodOf(i.relation).icon, i.relation, i.relationLabel, moodOf(i.relation).color),
  gauge('Tensão', 'flame', i.heat, i.heatLabel, heatColor(i.heat), true));

/** Cartão do clube: o setor desenhado, relação e tensão. Toque abre a folha. */
export function supportersCard(ctx) {
  const i = ask(ctx, 'supportersInfo');
  if (!i) return null;
  return h('button', { type: 'button', class: 'card mw-sup', id: 'open-supporters', onClick: () => openSupporters(ctx) }, standArt(ctx, i),
    h('span', { class: 'mw-sup__b' },
      h('span', { class: 'mw-sup__t' }, h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, i.name), h('span', { class: 'row__sub' }, `${int(i.size)} integrantes, ${(i.bandLabel || BAND[i.band] || '').toLowerCase()}`)), icon('chevron-right', 18)),
      gauges(i)));
}

const SUPPORT = [
  ['tickets', 'ticket', '#d98412', 'Ingressos', 'Entrada mais barata no setor deles'],
  ['travel', 'bus', '#2f78dc', 'Caravana', 'Ônibus para os jogos fora'],
  ['instruments', 'drum', '#d4477e', 'Instrumentos', 'Pele, baqueta e tambor novo'],
];
const POLICY = {
  flares: ['flame', 'Sinalizador', { tolerate: ['Fazer vista grossa', 'Festa maior e fumaça na arquibancada. Se o juiz relatar, a multa vem para o clube.'], ban: ['Proibir', 'Revista na entrada. Menos multa e menos festa, e a organizada reclama.'] }],
  organized: ['users', 'Organizada', { welcome: ['Liberada', 'Setor próprio, faixa e bateria. É dela que vem a pressão em casa.'], restrict: ['Com limites', 'Cadastro e grade no setor. A festa diminui e o risco também.'], ban: ['Barrada', 'Ninguém entra como organizada. Acaba a confusão, acaba a festa e a relação azeda.'] }],
};
const ASK_LOOK = [
  [/ingress|ticket/i, 'ticket', '#d98412'], [/carav|travel|[ôo]nibus|viag/i, 'bus', '#2f78dc'], [/instrum|bateria|bumbo|band/i, 'drum', '#d4477e'], [/faix|mosaic|festa|party/i, 'party-popper', '#a05be0'],
  [/desculp|sorry|apolog/i, 'hand-heart', '#2a9d6e'], [/paz|calm|tr[ée]gua|peace|acalm/i, 'heart-handshake', '#2a9d6e'], [/listen|ouvir|queixa/i, 'ear', '#3f7fc4'], [/smoke|sinaliz|fuma/i, 'flame', '#e2562f'], [/promet|promis|refor[çc]o/i, 'handshake', '#3f7fc4'], [/cobr|limite|firm|dur[oa]|warn/i, 'megaphone', '#d2553d'],
];

let lastTalk = null;      // resposta da última reunião: { key, label, text, effects }
/** Folha da organizada. tab: 'torcida' | 'tribunal'. */
export function openSupporters(ctx, tab = 'torcida') {
  const tabs = [['torcida', 'Torcida', 'supportersInfo'], ['tribunal', 'Tribunal', 'disciplineInfo']].filter((t) => has(ctx, t[2]));
  if (!tabs.length) return null;
  let current = tabs.some((t) => t[0] === tab) ? tab : tabs[0][0];
  const seg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Partes da torcida' });
  const book = folio({
    title: 'Torcida organizada',
    bar: tabs.length > 1 && h('div', { class: 'mw-seg' }, seg),
    draw(refresh) {
      const open = ask(ctx, 'disciplineInfo'), n = open ? PUNISH.filter((p) => open[p[0]] > 0).length + (open.pending || []).length : 0;
      seg.replaceChildren(...tabs.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(id === current), dataset: { k: 'seg-' + id, seg: id }, onClick: () => { if (id !== current) { current = id; refresh(0); } } },
        ico(id === 'torcida' ? 'drum' : 'gavel', 17), label, id === 'tribunal' && n > 0 && h('b', { class: 'mw-count', 'aria-label': plural(n, 'caso', 'casos') }, n))));
      return current === 'tribunal' ? tribunalView(ctx, refresh) : supportersView(ctx, refresh);
    },
  });
  return book.sheet;
}

function supportersView(ctx, refresh) {
  const i = ask(ctx, 'supportersInfo');
  if (!i) return emptyState('users', 'Sem organizada por enquanto', 'Ela aparece quando a torcida cresce.');
  const { season } = ctx.state, costs = i.costs || {}, support = i.support || {}, policy = i.policy || {}, record = ctx.state.supporters?.record;
  const key = [season.number, season.round].join('|'), talk = lastTalk && lastTalk.key === key ? lastTalk : null;
  const total = SUPPORT.reduce((t, [k]) => t + (support[k] ? costs[k] || 0 : 0), 0);
  const rule = (k) => {
    const [ic, label, opts] = POLICY[k];
    return h('div', { class: 'mw-policy' }, h('strong', null, ico(ic, 16), label),
      h('div', { class: 'segmented', role: 'group', 'aria-label': label }, Object.entries(opts).map(([id, [text]]) => h('button', {
        type: 'button', 'aria-pressed': String(policy[k] === id), dataset: { k: `${k}-${id}` }, onClick: () => { if (policy[k] !== id && run(ctx, 'setStandPolicy', k, id)) refresh(); },
      }, text))),
      opts[policy[k]] && h('p', { class: 'muted small' }, opts[policy[k]][1]));
  };
  return duo([
    h('div', { class: 'card mw-hero' }, standArt(ctx, i), h('div', { class: 'mw-sup__b' },
      h('div', { class: 'mw-facts' }, h('div', null, h('strong', { class: 'num' }, int(i.size)), h('span', null, 'integrantes')),
        h('div', null, h('span', { class: 'mw-pips', role: 'img', 'aria-label': `Bateria nível ${i.band} de 3` }, [1, 2, 3].map((n) => h('i', { class: n <= i.band ? 'on' : '' }, icon('drum', 17)))), h('span', null, i.bandLabel || BAND[i.band]))),
      gauges(i), i.text && h('p', { class: 'mw-say' }, i.text))),
    i.risks?.length > 0 && h('div', { class: 'card mw-risks' }, icon('triangle-alert', 19), h('div', null, i.risks.map((t) => h('p', null, t)))),
    (talk || i.asks) && h('div', { class: 'card stack' }, head('messages-square', 'Reunião com a organizada', '#a05be0'),
      talk && h('div', { class: 'bubble', role: 'status' }, h('p', null, talk.text), effects(talk.effects)),
      i.asks?.length ? h('div', { class: 'talks' }, i.asks.map((a) => {
        const [ic, color] = lookup(ASK_LOOK, a.id + ' ' + a.label, ['message-circle', '#66808f']);
        return h('button', { type: 'button', class: 'talk', dataset: { k: 'ask-' + a.id }, onClick: () => {
          const r = run(ctx, 'talkToSupporters', a.id);
          if (r) { lastTalk = { key, label: a.label, text: r.text, effects: r.effects }; refresh(); }
        } }, tile(ic, color), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, a.label), a.hint && h('span', { class: 'row__sub' }, a.hint)), a.cost > 0 && h('span', { class: 'pill num' }, money(a.cost)));
      })) : !talk && h('p', { class: 'muted small' }, 'Sem reunião por enquanto. Conversa demais perde o peso: a próxima fica para daqui a algumas rodadas.')),
  ], [
    has(ctx, 'setSupport') && h('div', { class: 'card stack' }, head('hand-coins', 'O que o clube banca', '#d98412', h('strong', { class: ['num', total > 0 && 'is-warn'] }, total ? money(total) + '/sem' : 'Nada')),
      h('div', { class: 'mw-gives' }, SUPPORT.map(([k, ic, color, label, desc]) => h('div', { class: ['mw-give', support[k] && 'is-on'] }, tile(ic, color),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, label), h('span', { class: 'row__sub' }, desc), costs[k] != null && h('span', { class: 'mw-give__c num' }, `${money(costs[k])} por semana`)),
        h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(!!support[k]), 'aria-label': `${label}: ${moneyFull(costs[k] || 0)} por semana`, dataset: { k: 'give-' + k }, onClick: () => { if (run(ctx, 'setSupport', k, !support[k])) refresh(); } }, h('i')))))),
    has(ctx, 'setStandPolicy') && h('div', { class: 'card stack' }, head('shield-check', 'Regras da casa', '#2f86d6'), rule('flares'), rule('organized')),
    record && (record.incidents > 0 || record.fines > 0) && h('p', { class: 'muted small mw-record' }, icon('clipboard-list', 15), `Na temporada: ${plural(record.incidents, 'ocorrência', 'ocorrências')} na arquibancada${record.fines > 0 ? ` e ${moneyFull(record.fines)} em multas` : ''}.`),
  ]);
}

// ---------- tribunal ----------
/** Chave em disciplineInfo, ícone, cor, nome, unidade e o que significa. */
const PUNISH = [
  ['closedDoors', 'door-closed', '#c8372d', 'Portões fechados', ['jogo em casa', 'jogos em casa'], 'Sem público, sem renda e sem pressão da torcida.'],
  ['sectorBan', 'ban', '#d9711c', 'Setor interditado', ['jogo em casa', 'jogos em casa'], 'O lugar da organizada fica vazio.'],
  ['awayBan', 'bus', '#2f78dc', 'Fora sem a nossa torcida', ['jogo fora', 'jogos fora'], 'Ninguém viaja com o time.'],
  ['touchlineBan', 'user-x', '#7b5cd6', 'Treinador suspenso', ['jogo', 'jogos'], 'Sem preleção e com menos trocas.'],
];
const listText = (l) => l.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(', ').replace(/, ([^,]*)$/, ' e $1');
const whenText = (w) => (typeof w === 'number' ? `Julgamento na rodada ${w}` : w || 'Aguardando julgamento');

let verdict = null;       // resposta do último recurso: { key, text }
function tribunalView(ctx, refresh) {
  const d = ask(ctx, 'disciplineInfo') || {}, { season } = ctx.state, key = [season.number, season.round].join('|');
  const now = PUNISH.filter((p) => d[p[0]] > 0), cases = d.pending || [];
  const appeal = async (c) => {
    const ok = await confirmDialog({ title: 'Recorrer da decisão?', text: `O advogado cobra ${moneyFull(c.appealCost)}. A pena pode cair, ficar igual ou aumentar.`, confirmLabel: 'Recorrer' });
    if (!ok) return;
    const r = run(ctx, 'appealPunishment', c.id);
    if (r) { verdict = { key, text: r.text }; refresh(0); }
  };
  const answer = [d.court && h('p', { class: 'mw-courtname' }, icon('landmark', 17), d.court), verdict && verdict.key === key && h('div', { class: 'bubble', role: 'status' }, h('p', null, verdict.text))];
  if (!now.length && !cases.length) return h('div', { class: 'stack' }, answer, h('div', { class: 'card mw-clean' }, emptyState('shield-check', 'Ficha limpa', 'Nenhuma punição em vigor e nenhum processo na fila.')));
  return duo([
    ...answer,
    now.length > 0 && h('div', { class: 'card stack' }, head('gavel', 'Pena em vigor', '#c8372d'),
      now.map(([k, ic, color, label, unit, text]) => h('div', { class: 'mw-pun', style: { '--tile': color } }, tile(ic, color),
        h('div', { class: 'row__main' }, h('span', { class: 'row__title' }, label), h('span', { class: 'row__sub' }, text)),
        h('div', { class: 'mw-pun__n' }, h('strong', { class: 'num' }, d[k]), h('span', null, unit[d[k] === 1 ? 0 : 1]))))),
  ], [
    cases.length > 0 && h('div', { class: 'card stack' }, head('scale', cases.length > 1 ? 'Processos na fila' : 'Processo na fila', '#7b5cd6'),
      cases.map((c) => h('div', { class: 'mw-case' }, h('p', null, c.text), h('span', { class: 'pill pill--warn' }, icon('calendar-clock', 13), whenText(c.when)),
        flag(c.canAppeal) ? h('button', { type: 'button', class: 'btn btn--sm btn--block', dataset: { k: 'appeal-' + c.id }, onClick: () => appeal(c) }, icon('scale', 17), `Recorrer por ${money(c.appealCost)}`)
          : c.canAppeal?.reason && h('p', { class: 'muted small' }, c.canAppeal.reason)))),
  ]);
}

/** Aviso do tribunal para o clube: só existe quando há pena ou processo. */
export function disciplineCard(ctx) {
  const d = ask(ctx, 'disciplineInfo');
  if (!d) return null;
  const now = PUNISH.filter((p) => d[p[0]] > 0), cases = d.pending || [];
  if (!now.length && !cases.length) return null;
  const [, ic, color] = now[0] || [0, 'gavel', '#7b5cd6'];
  return h('button', { type: 'button', class: 'card mw-court', id: 'open-court', style: { '--tile': color }, onClick: () => openSupporters(ctx, 'tribunal') }, tile(ic, color),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, now.length ? listText(now.map((p) => p[3])) : 'Julgamento à vista'),
      h('span', { class: 'row__sub' }, cases.length ? `${plural(cases.length, 'processo espera', 'processos esperam')} julgamento` : `Falta cumprir ${plural(d[now[0][0]], ...now[0][4])}`)),
    icon('chevron-right', 18));
}

// ---------- o que vale o jogo ----------
const DECISIVE = { title: ['trophy', '#c98d12', 'Vale o título'], promotion: ['trending-up', '#23933f', 'Vale o acesso'], relegation: ['life-buoy', '#c8372d', 'Vale a permanência'] };
/** O que marca o próximo jogo (ou o que está rolando): [[ícone, cor, rótulo, explicação]], do mais forte ao mais fraco. */
function marksOf(ctx) {
  const { state } = ctx, m = state.match, fx = m || ctx.sim.nextFixture(state);
  if (!fx) return [];
  const st = ask(ctx, 'matchStakes'), d = ask(ctx, 'disciplineInfo') || {}, air = m?.atmosphere, rules = ask(ctx, 'worldInfo')?.rules || {}, out = [];
  if (st?.decisive && DECISIVE[st.decisive]) out.push([...DECISIVE[st.decisive], '']);
  if (st?.derby) out.push(['swords', '#d9502b', 'Clássico', '']);
  const pun = (i) => { const [, ic, color, label, , text] = PUNISH[i]; out.push([ic, color, label, text]); };
  const closed = m ? !!air?.closedDoors : fx.isHome && d.closedDoors > 0;
  if (closed) pun(0);
  else if (!m && fx.isHome && d.sectorBan > 0) pun(1);
  if (!m && !fx.isHome && d.awayBan > 0) pun(2);
  if (m && !m.isHome && d.awayBan > 0) pun(2);
  else if (!closed && (m ? air?.awayFans === false : st?.derby && rules.awayFans === false)) out.push(['users', '#2f86d6', 'Torcida única', fx.isHome ? 'Só a nossa torcida entra.' : 'Só a torcida deles entra.']);
  if (!m && d.touchlineBan > 0) pun(3);
  return out;
}
const seal = ([ic, color, label]) => h('span', { class: 'mw-seal', style: { '--tile': color } }, ico(ic, 14), label);

/** Selos do próximo jogo (ou do jogo em andamento). null quando é um jogo comum. */
export function matchSeals(ctx) {
  const list = marksOf(ctx);
  return list.length ? h('div', { class: 'mw-seals' }, list.map(seal)) : null;
}
/** Pré-jogo: selos com a explicação de cada coisa. */
export function stakesCard(ctx) {
  const list = marksOf(ctx), st = ask(ctx, 'matchStakes');
  if (!list.length) return null;
  const notes = list.filter((x) => x[3]);
  return h('div', { class: 'card mw-stakes', style: { '--tile': list[0][1] } }, h('div', { class: 'mw-seals' }, list.map(seal)),
    (st?.derby || st?.decisive) && st.text && h('p', null, st.text), notes.map(([ic, , label, text]) => h('p', { class: 'mw-stakes__n' }, ico(ic, 16), h('span', null, h('b', null, label + '. '), text))));
}
/** Marca pequena de clássico, para listas de jogos. */
export function derbyMark(ctx, homeId, awayId) {
  const a = ctx.sim.teamById(ctx.state, homeId), b = ctx.sim.teamById(ctx.state, awayId);
  return a && b && (a.isPlayer ? a.rivalId === b.id : b.isPlayer ? b.rivalId === a.id : a.rivalId === b.id && b.rivalId === a.id) ? seal(['swords', '#d9502b', 'Clássico']) : null;
}

const REF_STYLE = {
  caseiro: ['house', '#d98412', 'Caseiro', 'Costuma puxar para quem joga em casa.'], rigoroso: ['card', '#c8372d', 'Rigoroso', 'Cartão sai fácil. Cuidado com quem está pendurado.'],
  'deixa jogar': ['wind', '#2a9d6e', 'Deixa jogar', 'Só marca falta clara. Jogo corrido e pegado.'], confuso: ['shuffle', '#8a63e0', 'Confuso', 'Pode errar para qualquer lado.'],
};
const styleOf = (r) => REF_STYLE[String(r?.style || '').toLowerCase()] || ['whistle', '#5d7482', r?.style || 'Árbitro', ''];
const stylePill = (r) => { const [ic, color, label] = styleOf(r); return h('span', { class: 'pill mw-tint', style: { '--tile': color } }, ic === 'card' ? h('i', { class: 'gcard gcard--red' }) : ico(ic, 13), label); };

/** Quem apita o próximo jogo. */
export function refereeCard(ctx) {
  const { state } = ctx, r = ask(ctx, 'refereeInfo') || ask(ctx, 'matchStakes')?.referee || state.match?.referee;
  if (!r?.name) return null;
  const fx = state.match || ctx.sim.nextFixture(state), video = r.var ?? ask(ctx, 'worldInfo')?.rules?.var;
  const [, , , text] = styleOf(r), home = /caseiro/i.test(r.style) && fx;
  return h('div', { class: 'card mw-ref' }, h('span', { class: 'mw-ref__a', 'aria-hidden': 'true' }, h('i'), h('i'), h('span', null, ico('whistle', 23))),
    h('div', { class: 'row__main' }, h('span', { class: 'stat__label' }, 'Quem apita'), h('strong', null, r.name),
      h('div', { class: 'cluster' }, stylePill(r), h('span', { class: ['pill', video && 'pill--info'] }, icon(video ? 'monitor-play' : 'monitor-off', 13), video ? 'Com vídeo' : 'Sem vídeo')),
      (text || r.text) && h('p', { class: 'small' }, r.text || text, home && h('b', { class: fx.isHome ? 'is-good' : 'is-bad' }, fx.isHome ? ' Hoje é a gente.' : ' Hoje são eles.'))));
}

// ---------- rodada ao vivo ----------
/** O estado no minuto que está na tela: a simulação já andou até o próximo lance, a interface ainda não. */
function atMinute(state, v) {
  const m = state.match;
  if (!m || !v) return state;
  const end = v.phase === 'end';
  return { ...state, match: { ...m, minute: end ? Math.max(130, m.minute) : v.half === 1 ? Math.min(v.minute, 45) : v.minute, half: v.half || m.half, score: v.score ? [...v.score] : m.score, finished: end } };
}
const query = (ctx, name, v) => ask({ sim: ctx.sim, state: atMinute(ctx.state, v) }, name);
const zoneOf = (ctx, pos) => {
  const i = ctx.sim.divisionInfo ? ctx.sim.divisionInfo(ctx.state) : null;
  if (!i) return '';
  return pos <= Math.max(1, i.promote || 0) ? 'up' : i.relegate > 0 && pos > i.teams - i.relegate ? 'down' : '';
};
const myId = (ctx) => ctx.sim.playerTeam(ctx.state).id;

/** Lista dos outros jogos com o placar de agora. v = { minute, half, score, phase } da tela; sem v, vale o estado. */
export function roundCard(ctx, v) {
  const games = query(ctx, 'liveRound', v);
  if (!games || !games.length) return null;
  const rival = ctx.sim.playerTeam(ctx.state).rivalId;
  const side = (g, i) => {
    const t = ctx.sim.teamById(ctx.state, i ? g.awayId : g.homeId) || { name: i ? g.away : g.home, short: i ? g.awayShort : g.homeShort };
    const lost = g.score[i] < g.score[1 - i], last = g.lastGoal && g.lastGoal.side === (i ? 'away' : 'home');
    return [h('span', { class: ['game__t', lost && 'is-lost'] }, clubName(t), t.id && t.id === rival && h('i', { class: 'mw-riv' }, 'rival'), last && h('span', { class: 'mw-last num' }, icon('goal', 12), g.lastGoal.minute + "'")), clubBadge(t, 26)];
  };
  return h('div', { class: 'card card--flush mw-round' }, games.map((g) => { const a = side(g, 0), b = side(g, 1);
    return h('div', { class: 'game' }, a, h('strong', { class: 'game__s num', 'aria-label': `${g.score[0]} a ${g.score[1]}` }, h('b', null, g.score[0]), h('i', null, '×'), h('b', null, g.score[1])), b.reverse()); }));
}

/** Tabela no minuto atual, com seta contra a tabela de antes do jogo. around: só os vizinhos do seu time. */
export function liveTableCard(ctx, v, { around = 0 } = {}) {
  const table = query(ctx, 'liveTable', v);
  if (!table || !table.length) return null;
  const { sim, state } = ctx, me = myId(ctx), was = state.season.round > 0 ? new Map(sim.leagueTable(state).map((r) => [r.teamId, r.pos])) : null;
  const mine = table.findIndex((r) => r.teamId === me), from = around ? Math.max(0, Math.min(mine - around, table.length - around * 2 - 1)) : 0;
  return h('div', { class: 'card card--flush mw-table', role: 'table', 'aria-label': 'Tabela agora' }, (around ? table.slice(from, from + around * 2 + 1) : table).map((r) => {
    const t = sim.teamById(state, r.teamId), d = was ? was.get(r.teamId) - r.pos : 0, zone = zoneOf(ctx, r.pos);
    return h('div', { class: ['mw-tr', r.teamId === me && 'is-me', zone && 'mw-tr--' + zone], role: 'row' },
      h('span', { class: 'mw-tr__p num', role: 'cell' }, r.pos),
      h('span', { class: ['mw-tr__d', d > 0 ? 'is-good' : d < 0 ? 'is-bad' : ''], role: 'cell', 'aria-label': d > 0 ? `subiu ${d}` : d < 0 ? `caiu ${-d}` : 'manteve' }, icon(d > 0 ? 'chevron-up' : d < 0 ? 'chevron-down' : 'minus', 15)),
      h('span', { role: 'cell' }, clubBadge(t, 21)), h('span', { class: 'mw-tr__n', role: 'cell' }, clubName(t)),
      h('span', { class: 'num muted', role: 'cell' }, r.gd > 0 ? '+' + r.gd : r.gd < 0 ? '−' + -r.gd : '0'), h('strong', { class: 'num', role: 'cell' }, r.pts));
  }));
}

/**
 * Faixa da rodada durante a partida: selo do jogo, sua posição agora e os outros placares.
 * open: quem abre folha durante a partida (o da tela pausa o relógio). tick(v) a cada minuto e a cada gol seu;
 * o primeiro tick só acerta os placares, sem aviso nem som. Devolve { el, tick, open, destroy } ou null.
 * Para o placar que só aparece nos lances (scorebug.js): picky() verdadeiro = só avisa gol que mudou a sua posição (os outros placares
 * mudam calados); onNews(gol) a cada aviso; onPlace({ pos, dir, cls, label }) quando a sua posição muda.
 */
export function roundStrip(ctx, { open = openSheet, picky, onNews, onPlace } = {}) {
  if (!has(ctx, 'liveRound')) return null;
  const { sim } = ctx, me = myId(ctx), rival = sim.playerTeam(ctx.state).rivalId;
  const was = ctx.state.season.round > 0 ? sim.leagueTable(ctx.state).find((r) => r.teamId === me)?.pos : null;
  const colorOf = (id) => sim.teamById(ctx.state, id)?.colors?.primary || '#66757e';
  const chips = new Map(), queue = [];
  let v = null, scores = null, mineScore = '', order = null, pos = null, step = 0, turned = 0, touched = 0, timer = 0, live = true;

  // o selo abre com o nome no começo do jogo e depois vira só o ícone, para os placares caberem
  const mark = marksOf(ctx)[0];
  const badge = mark && h('span', { class: 'mw-seal mw-seal--live is-fresh', style: { '--tile': mark[1] }, role: 'img', 'aria-label': mark[2], title: mark[2], onAnimationend: () => settle() }, ico(mark[0], 14), h('span', null, mark[2]));
  const settle = () => badge && badge.classList.remove('is-fresh');
  const place = h('b', { class: 'num' }), arrow = h('i', { class: 'mw-pos__a' });
  const posBtn = h('button', { type: 'button', class: 'mw-pos', dataset: { act: 'round' }, hidden: true }, place, arrow);
  const list = h('div', { class: 'mw-strip__l', onPointerdown: () => { touched = performance.now(); } });
  const pop = h('div', { class: 'mw-strip__f', role: 'status' });
  const el = h('div', { class: 'mw-strip glass glass--strong', role: 'group', 'aria-label': 'Rodada ao vivo', hidden: true, onClick: show },
    badge, posBtn, h('div', { class: 'mw-strip__w' }, list, pop));

  function show() {
    const now = { ...v };
    open({ title: 'Rodada ao vivo', content: duo([matchSeals(ctx), h('h3', { class: 'section-title' }, 'Outros jogos'), roundCard(ctx, now)], [h('h3', { class: 'section-title' }, 'Tabela agora'), liveTableCard(ctx, now)]) });
  }
  function chip(g) {
    const n = [h('b'), h('b')];
    const root = h('span', { class: ['mw-g', (g.homeId === rival || g.awayId === rival) && 'mw-g--riv'], style: { '--a': colorOf(g.homeId), '--b': colorOf(g.awayId) } }, h('span', null, g.homeShort), n[0], h('small', null, '×'), n[1], h('span', null, g.awayShort));
    list.append(root);
    return { root, set(sc) { n.forEach((b, i) => { b.textContent = sc[i]; }); root.classList.toggle('is-1', sc[0] > sc[1]); root.classList.toggle('is-2', sc[1] > sc[0]); } };
  }
  const bring = (root) => { const x = root.offsetLeft - 4; if (list.scrollWidth > list.clientWidth + 2) list.scrollTo({ left: x, behavior: calm() ? 'auto' : 'smooth' }); };
  /** Com mais jogos do que cabem, a lista vira de página sozinha enquanto o relógio anda. */
  function turn() {
    const now = performance.now();
    if (now - turned < 4800 || now - touched < 7000 || queue.length || list.scrollWidth <= list.clientWidth + 2) return;
    turned = now;
    const next = list.scrollLeft + list.clientWidth * 0.86;
    list.scrollTo({ left: list.scrollLeft + list.clientWidth >= list.scrollWidth - 4 ? 0 : next, behavior: calm() ? 'auto' : 'smooth' });
  }

  function drawPos(table, quiet) {
    const next = table.findIndex((r) => r.teamId === me) + 1;
    if (!next) return;
    if (pos && next !== pos) step = Math.sign(pos - next);
    const moved = pos && next !== pos, d = was ? Math.sign(was - next) : step;
    pos = next;
    posBtn.hidden = false;
    posBtn.className = ['mw-pos', zoneOf(ctx, pos) && 'mw-pos--' + zoneOf(ctx, pos)].filter(Boolean).join(' ');
    posBtn.setAttribute('aria-label', `${pos}º lugar agora${d ? d > 0 ? ', subindo' : ', caindo' : ''}. Ver a rodada`);
    place.textContent = pos + 'º';
    arrow.className = 'mw-pos__a ' + (d > 0 ? 'is-up' : d < 0 ? 'is-down' : '');
    arrow.replaceChildren(icon(d > 0 ? 'chevron-up' : d < 0 ? 'chevron-down' : 'minus', 15));
    onPlace?.({ pos, dir: d, cls: posBtn.className, label: posBtn.getAttribute('aria-label') });
    if (moved && !quiet && posBtn.animate && !calm()) {
      posBtn.animate([{ transform: 'none' }, { transform: `translateY(${step > 0 ? -5 : 5}px) scale(1.16)`, offset: 0.3 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.32, 1.42, .5, 1)' });
    }
  }

  /** O gol na lista: o jogo vem para a frente, acende na cor do time e toca. */
  function land(g) {
    const c = chips.get(g.homeId);
    if (c) { bring(c.root); c.root.classList.remove('is-new'); void c.root.offsetWidth; c.root.style.setProperty('--team', colorOf(g.teamId)); c.root.classList.add('is-new'); }
    turned = performance.now();
    audio.cue({ type: 'other-goal', important: !!g.important, good: g.good });
  }
  function flash() {
    clearTimeout(timer);
    // rodada cheia ou relógio acelerado: gol velho que não mexe com você acende só na lista, para a faixa não ficar para trás
    while (live && queue.length && !queue[0].important && (queue.length > 4 || v.minute - queue[0].minute > 9 || (v.phase === 'end' && queue.length > 1))) land(queue.shift());
    const g = live && queue.shift();
    if (!g) { pop.classList.remove('is-on'); return; }
    const color = colorOf(g.teamId);
    settle();
    onNews?.(g);
    pop.replaceChildren(h('div', { class: ['mw-flash', g.important && 'is-big', onColor(color) !== '#ffffff' && 'is-light'], style: { '--team': color } },
      h('b', { class: 'mw-flash__g' }, 'Gol'), h('span', { class: 'mw-flash__m num' }, g.minute + "'"), h('strong', { class: 'mw-flash__t' }, g.name),
      h('span', { class: 'mw-flash__s num' }, h('span', { class: g.side === 0 ? 'on' : '' }, g.short[0]), h('b', null, g.score[0]), h('small', null, '×'), h('b', null, g.score[1]), h('span', { class: g.side === 1 ? 'on' : '' }, g.short[1]))));
    pop.classList.add('is-on');
    land(g);
    timer = setTimeout(flash, queue.length > 1 ? 800 : queue.length ? 1250 : g.important ? 3000 : 2300);
  }

  function tick(next) {
    if (!live) return;
    v = { minute: next.minute, half: next.half, score: [...next.score], phase: next.phase };
    const games = query(ctx, 'liveRound', v);
    if (!games || !games.length) { el.hidden = true; return; }
    el.hidden = false;
    const first = !scores, goals = [];
    if (first) scores = new Map();
    for (const g of games) {
      if (!chips.has(g.homeId)) chips.set(g.homeId, chip(g));
      const old = scores.get(g.homeId), now = old ? g.score.map((n, i) => Math.max(n, old[i])) : [...g.score];   // placar de outro jogo nunca volta atrás
      if (old && now[0] === old[0] && now[1] === old[1]) continue;
      scores.set(g.homeId, now);
      chips.get(g.homeId).set(now);
      if (!first) for (const side of [0, 1]) for (let n = old[side]; n < now[side]; n++) goals.push({ homeId: g.homeId, awayId: g.awayId, side, teamId: side ? g.awayId : g.homeId, name: clubName({ name: side ? g.away : g.home }), short: [g.homeShort, g.awayShort], score: now, minute: g.lastGoal?.minute ?? v.minute });
    }
    const from = pos, mine = v.score.join(), table = (first || goals.length || mine !== mineScore) && query(ctx, 'liveTable', v);
    mineScore = mine;
    if (table) {
      const ahead = (t) => new Set(t.slice(0, t.findIndex((r) => r.teamId === me)).map((r) => r.teamId)), a = order, b = ahead(table);
      // quem cruzou com você na tabela neste minuto: o gol desse jogo mexeu com a sua posição
      for (const g of goals) {
        g.rival = !!rival && (g.homeId === rival || g.awayId === rival);
        const crossed = [g.homeId, g.awayId].filter((id) => a && a.has(id) !== b.has(id));
        g.crossed = crossed.length > 0;
        g.important = g.rival || g.crossed;
        // ajuda ou atrapalha sai da tabela ao vivo da simulação: quem ficou para trás ou passou à frente; sem cruzamento, vale de quem foi o gol no jogo do rival
        if (crossed.length) g.good = !crossed.some((id) => b.has(id)); else if (g.rival) g.good = g.teamId !== rival;
      }
      order = b;
      drawPos(table, first);
    }
    const news = picky?.() ? (pos === from ? [] : goals.filter((g) => g.crossed)) : goals;
    if (news.length) { const idle = !pop.classList.contains('is-on'); queue.push(...news); if (idle) flash(); } else turn();
  }
  return { el, tick, open: show, destroy() { live = false; clearTimeout(timer); queue.length = 0; } };
}

// ---------- incidentes da partida ----------
const GROUP = { ref: ['Arbitragem', '#d99a16'], video: ['Vídeo', '#2f86e8'], crowd: ['Arquibancada', '#d4477e'], fight: ['Briga', '#c8372d'] };
const INCIDENT = {
  'ref:penalty': ['whistle', 'Pênalti duvidoso'], 'ref:no-penalty': ['whistle', 'Pênalti não marcado'], 'ref:goal-off': ['flag', 'Gol anulado'], 'ref:goal-on': ['circle-help', 'Gol irregular'],
  'ref:red': ['card', 'Expulsão rigorosa'], 'ref:var': ['monitor-play', 'Árbitro de vídeo', 'video'], 'goal-off:offside': ['flag', 'Gol anulado'], 'goal-off:var': ['monitor-play', 'Anulado no vídeo', 'video'],
  'crowd:flares': ['flame', 'Sinalizador', 0, '#e2562f'], 'crowd:mosaic': ['layout-grid', 'Mosaico', 0, '#2c9f4b'], 'crowd:protest': ['megaphone', 'Protesto', 0, '#8a63e0'], 'crowd:brawl': ['siren', 'Confusão na arquibancada', 0, '#c8372d'],
  'crowd:objects': ['cup-soda', 'Objeto no gramado', 0, '#c8372d'], 'crowd:invasion': ['footprints', 'Invasão de campo', 0, '#c8372d'], 'crowd:chant': ['mic-vocal', 'Canto na mira do juiz', 0, '#d9711c'],
  'fight:foul': ['swords', 'O tempo fechou', 'fight'], 'fight:goal': ['swords', 'Provocação e briga', 'fight'], 'fight:corner': ['swords', 'Briga na área', 'fight'], 'fight:talk': ['swords', 'Bate-boca e briga', 'fight'], 'fight:final': ['swords', 'Confusão depois do apito', 'fight'],
};
const RIGHT = { 'ref:penalty': 'Pênalti marcado', 'ref:no-penalty': 'Pediram pênalti', 'ref:red': 'Vermelho direto', 'ref:goal-on': 'Gol validado' };
/** O que o vídeo decidiu (incident.decision). */
const VIDEO = { goal: 'Vídeo: valeu o gol', 'goal-off': 'Vídeo: gol anulado', penalty: 'Vídeo: pênalti', 'no-penalty': 'Vídeo: não foi pênalti', red: 'Vídeo: vermelho', 'no-red': 'Vídeo: só amarelo', confirmed: 'Vídeo: decisão mantida' };
/** De um lance (ou do próprio incidente) para { kind, group, groupLabel, icon, label, color }; null em lance comum. */
export function incidentLook(ev) {
  const inc = ev && (ev.incident || (/^(ref|crowd|fight):/.test(ev.kind || '') && ev)), kind = inc ? inc.kind : /^goal-off:/.test(ev?.kind || '') ? ev.kind : null;
  if (!kind) return null;
  const base = kind.startsWith('crowd') ? 'crowd' : kind.startsWith('fight') ? 'fight' : 'ref', [ic, label, group, color] = (ev.kind !== kind && INCIDENT[ev.kind]) || INCIDENT[kind] || [base === 'crowd' ? 'users' : 'whistle', GROUP[base][0]];
  const g = group || base, right = base === 'ref' && !inc?.favors;      // sem ninguém favorecido, o juiz acertou
  const text = (g === 'video' && VIDEO[ev.type === 'goal' && inc?.decision === 'confirmed' ? 'goal' : inc?.decision]) || (right && RIGHT[kind]) || label;
  return { kind, group: g, groupLabel: GROUP[g][0], icon: ic, label: text, color: color || GROUP[g][1] };
}
const lookIcon = (look, size) => (look.icon === 'card' ? h('i', { class: 'cardmark' }) : ico(look.icon, size));
/** Quem o erro ajudou, do ponto de vista do seu time. */
const favorPill = (favors, isHome) => {
  if (!favors) return null;
  const good = favors === 'us' || favors === (isHome ? 'home' : 'away');
  return h('span', { class: ['pill mw-favor', good ? 'pill--good' : 'pill--bad'] }, icon(good ? 'thumbs-up' : 'thumbs-down', 12), good ? 'A favor' : 'Contra');
};

/** Quem levou cartão na briga: o cartão e o nome, um ao lado do outro. */
function cardPills(cards, max = 8) {
  if (!cards?.length) return null;
  const more = cards.length - max;
  return h('span', { class: 'mw-cards' }, cards.slice(0, max).map((c) => h('span', { class: 'pill' }, h('i', { class: ['gcard', c.color === 'red' && 'gcard--red'] }), h('span', { class: 'sr' }, c.color === 'red' ? 'Vermelho: ' : 'Amarelo: '), c.playerName)), more > 0 && h('span', { class: 'pill' }, `e mais ${more}`));
}

/** Linha do lance com ícone e cor por tipo, na mesma grade do feed. null em lance comum: aí vale a linha de sempre. */
export function incidentRow(ctx, ev, { isHome = ctx.state.match?.isHome } = {}) {
  const look = incidentLook(ev), inc = ev.incident || ev;
  if (!look) return null;
  const goal = ev.type === 'goal', m = ctx.state.match, text = ev.text || inc.text;
  const favor = look.group !== 'crowd' && favorPill(inc.favors, isHome);
  // gol continua com cara de gol, na cor do time; o que o juiz fez vai em cima, como etiqueta
  if (goal) {
    const color = ctx.sim.teamById(ctx.state, ev.side === 'home' ? m?.homeId : m?.awayId)?.colors.primary;
    return h('div', { class: 'ev ev--goal mw-evg', style: { '--tile': look.color, '--team': color } }, h('span', { class: 'ev__m num' }, ev.minute + "'"), h('span', { class: 'ev__i' }, icon('goal', 20)),
      h('span', { class: 'ev__t' }, h('span', { class: 'mw-ev__h' }, h('span', { class: 'mw-seal', style: { '--tile': look.color } }, lookIcon(look, 13), look.label), favor), h('strong', null, text)),
      h('span', { class: 'score num', 'aria-label': `${ev.score[0]} a ${ev.score[1]}` }, h('b', null, ev.score[0]), h('i', null, '×'), h('b', null, ev.score[1])));
  }
  return h('div', { class: ['ev mw-ev', 'mw-ev--' + look.group], style: { '--tile': look.color } }, h('span', { class: 'ev__m num' }, ev.minute + "'"), h('span', { class: 'ev__i' }, lookIcon(look, 16)),
    h('span', { class: 'ev__t' }, h('span', { class: 'mw-ev__h' }, h('strong', null, look.label), favor), h('span', null, text), cardPills(inc.cards)));
}

/** Aviso de jogo parado para a legenda do placar. null quando o incidente não para o jogo. done: a decisão do vídeo já saiu. */
export function stopNotice(ctx, ev, { done = false } = {}) {
  const look = incidentLook(ev), inc = ev && (ev.incident || ev);
  if (!look || (!(inc.stops > 0) && look.group !== 'video')) return null;
  const min = Math.round((inc.stops || 0) / 60), video = look.group === 'video';
  return h('div', { class: ['mw-stop glass glass--strong', 'mw-stop--' + look.group], role: 'status', style: { '--tile': look.color } },
    h('span', { class: 'mw-stop__i' }, video ? s('svg', { viewBox: '0 0 34 24', 'aria-hidden': 'true' }, s('rect', { x: 2, y: 2, width: 30, height: 20, rx: 3 })) : lookIcon(look, 20)),
    h('span', { class: 'row__main' }, h('strong', null, !video ? 'Jogo parado' : done ? look.label.replace(/^Vídeo: (.)/, (_, c) => c.toUpperCase()) : 'Juiz no vídeo'), h('span', null, !video ? look.label : done ? 'Decisão do vídeo' : 'O estádio inteiro espera')),
    min > 0 && h('span', { class: 'pill num' }, icon('timer', 13), `${min} min`));
}

// ---------- relatório do árbitro ----------
/** Mando do último jogo encerrado, para saber quem o erro ajudou. */
function lastHome(ctx) {
  const { season } = ctx.state, me = myId(ctx), g = (season.fixtures[season.round - 1] || []).find((x) => x.homeId === me || x.awayId === me);
  return g ? g.homeId === me : true;
}
const gradeColor = (n) => (n >= 7 ? '#30d158' : n >= 5 ? '#f3cf4b' : n >= 3.5 ? '#ff9f45' : '#ff5a4f');
const gradeText = (g) => (typeof g === 'number' ? g.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : String(g ?? '–'));

/** Nota e balança: pende para o lado que o juiz mais ajudou. */
function gradeBox(r, isHome) {
  const mine = (e) => e.favors === 'us' || e.favors === (isHome ? 'home' : 'away'), list = r.errors || [], pro = list.filter(mine).length, con = list.filter((e) => e.favors && !mine(e)).length;
  const tilt = Math.max(-14, Math.min(14, (con - pro) * 7)), pan = (x, n, cls) => s('g', { transform: `translate(${x} 0) rotate(${-tilt})`, class: cls }, s('path', { d: 'M0 0L-15 25H15Z', class: 'mw-scale__r' }), s('path', { d: 'M-17 25H17a17 12 0 0 1-34 0z' }), s('text', { x: 0, y: 21, 'text-anchor': 'middle' }, n));
  return h('div', { class: 'mw-grade' },
    h('div', { class: 'mw-grade__n', style: { '--c': gradeColor(Number(r.grade)) } }, h('strong', { class: 'num' }, gradeText(r.grade)), h('span', null, 'Nota')),
    h('div', { class: 'mw-grade__b', role: 'img', 'aria-label': `Erros a favor: ${pro}. Erros contra: ${con}.` }, h('span', null, 'A favor'),
      s('svg', { viewBox: '-62 -9 124 66', class: 'mw-scale' }, s('path', { d: 'M0 0V52M-16 53H16', class: 'mw-scale__p' }), s('g', { transform: `rotate(${tilt})` }, s('path', { d: 'M-42 0H42', class: 'mw-scale__p' }), pan(-42, pro, 'is-pro'), pan(42, con, 'is-con')), s('circle', { r: 4.5, class: 'mw-scale__k' })),
      h('span', null, 'Contra')));
}

const CHOICE = [
  [/[áa]udio|federa|of[íi]cio/i, 'headphones', '#2f86e8'], [/engol|calad|sil[êe]ncio|quieto/i, 'volume-x', '#5d7482'], [/reclam|critic|protest/i, 'megaphone', '#d2553d'], [/recorr|anula[çc]|admitir/i, 'scale', '#7b5cd6'],
  [/[ôo]nibus|caravana|viag/i, 'bus', '#2f78dc'], [/instrument|bateria|bumbo/i, 'drum', '#d4477e'], [/mosaico|festa/i, 'party-popper', '#a05be0'], [/lote|ingresso|pre[çc]o/i, 'ticket', '#d98412'], [/v[íi]deo/i, 'video', '#2f86e8'],
  [/port[ãa]o|seguran|pol[íi]cia/i, 'shield', '#2f78dc'], [/comiss|receb|reuni|convers|ouvi|falar/i, 'messages-square', '#a05be0'], [/entreg|respons[áa]ve|cumprir/i, 'gavel', '#8a6a3a'], [/n[ãa]o deu para ver/i, 'eye-off', '#5d7482'],
  [/elenco|jogador|garoto|projeto/i, 'users', '#2f78dc'], [/recus|pro[íi]b|\bn[ãa]o\b|nega/i, 'ban', '#c8372d'], [/esperar/i, 'hourglass', '#8d63e6'], [/seguir|deixar|manter|ficar|b[áa]sico|normal|conta/i, 'arrow-right', '#5d7482'],
  [/pag|banc|invest|compr/i, 'hand-coins', '#d98412'], [/vend|alug|aceit|assin/i, 'banknote', '#2a9d6e'], [/torcedor|torcida/i, 'hand-heart', '#d4477e'],
];
/** Efeitos separados por ponto e vírgula, cada um na cor do que faz. */
const tinted = (text) => text.split(/;\s*/).map((part, i) => [i > 0 && '; ', h('span', { class: toneOf(part) && 'is-' + toneOf(part) }, minus(part))]);
/**
 * O que trava cada opção agora ("Falta caixa: R$ 900."), ou null se dá para escolher. Quem responde é a simulação, numa cópia do jogo.
 */
export function optionLocks(ctx) {
  const { sim, state } = ctx, text = JSON.stringify(state);
  const locks = state.pendingEvent.options.map((_, i) => { try { const r = sim.resolveEvent(JSON.parse(text), i); return r && !r.ok ? r.reason || 'Não dá agora.' : null; } catch { return null; } });
  return locks;
}
/** Respostas de um dilema, com ícone, efeito e o motivo de não dar para escolher. Duas ou três opções; se nenhuma vale agora, uma saída: onPick(null). */
export const choiceRows = (ctx, ev, onPick, locks = optionLocks(ctx)) => h('div', { class: 'talks choices dilemma__options' }, ev.options.map((o, i) => {
  const [ic, color] = lookup(CHOICE, o.label, ['message-circle', '#66808f']);
  return h('button', { type: 'button', class: 'talk dilemma__option', id: 'event-option-' + i, disabled: !!locks[i], onClick: () => assistantGate(ctx, { kind: 'event', option: i }).then((go) => { if (go) onPick(i); }) }, tile(locks[i] ? 'lock' : ic, locks[i] ? '#5d7482' : color),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, o.label), o.effectText && h('span', { class: 'row__sub' }, tinted(o.effectText)), locks[i] && h('span', { class: 'choices__no' }, icon('wallet', 14), locks[i])), !locks[i] && icon('chevron-right', 18));
}), locks.every(Boolean) && h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'event-later' }, onClick: () => onPick(null) }, icon('clock', 18), 'Decidir depois'));

/**
 * Relatório do árbitro, depois do jogo. Se a decisão `juiz:*` estiver esperando, as opções aparecem aqui mesmo;
 * quem não responder agora recebe o diálogo na saída. isHome: mando do jogo que acabou.
 */
export function refereeReportCard(ctx, { isHome } = {}) {
  const r = ask(ctx, 'refereeReport');
  if (!r) return null;
  const home = isHome ?? r.isHome ?? lastHome(ctx), ev = ctx.state.pendingEvent, slot = h('div', { class: 'mw-choice' });
  if (/^juiz:/.test(ev?.id || '')) {
    slot.append(h('p', { class: 'mw-choice__q' }, ev.body), choiceRows(ctx, ev, (i) => {
      if (i == null) { slot.remove(); return; }
      if (ctx.state.pendingEvent !== ev) return;
      const res = run(ctx, 'resolveEvent', i);
      if (res) slot.replaceChildren(h('div', { class: 'bubble', role: 'status' }, (res.lines || []).map((t) => h('p', null, t))));
    }));
  }
  return h('div', { class: 'card stack mw-report' }, head('whistle', r.name || 'Arbitragem', '#d99a16', stylePill(r)), gradeBox(r, home), r.text && h('p', { class: 'small' }, r.text),
    r.errors?.length > 0 && h('div', { class: 'mw-errs' }, r.errors.map((e) => h('div', null, h('span', { class: 'num' }, e.minute + "'"), h('span', null, e.text), favorPill(e.favors, home)))), slot.children.length > 0 && slot);
}

// ---------- decisões ----------
const SENDER = { mundo: ['newspaper', '#2f78dc', 'Mundo da bola'], torcida: ['drum', '#d4477e', 'Torcida organizada'], juiz: ['whistle', '#d99a16', 'Arbitragem'], briga: ['swords', '#c8372d', 'Vestiário'] };
/** Diálogo dos ids `mundo:*`, `torcida:*` e `juiz:*`: quem fala, o contexto e as opções com ícone. Mesma resposta do askEvent; null se o evento não é daqui. */
export function askWorldEvent(ctx) {
  const ev = ctx.state.pendingEvent, from = ev && SENDER[String(ev.id).split(':')[0]];
  if (!from || !String(ev.id).includes(':')) return null;
  const [ic, color, label] = from, i = from === SENDER.torcida && ask(ctx, 'supportersInfo'), r = from === SENDER.juiz && ask(ctx, 'refereeReport');
  return new Promise((resolve) => {
    let choice = null;
    const sheet = openSheet({
      title: ev.title, dismissible: false,
      content: h('div', { class: 'stack mw-ask', style: { '--tile': color } }, h('div', { class: 'mw-ask__f' }, tile(ic, color), h('strong', null, i ? i.name : r ? r.name : label), (i || r) && h('span', { class: 'muted small' }, label)),
        h('p', { class: 'dilemma__text' }, ev.body), i && h('div', { class: 'card' }, gauges(i)), r && h('div', { class: 'card' }, gradeBox(r, r.isHome ?? lastHome(ctx))),
        choiceRows(ctx, ev, (n) => { choice = n; sheet.close(); })),
      onClose: () => resolve(choice),
    });
  });
}
