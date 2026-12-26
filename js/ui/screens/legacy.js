// Memória do clube: linha do tempo, sala de troféus, ídolos e camisas, recordes e o caderno do pai (docs/LEGADO.md).
// Cada peça devolve um elemento pronto, ou null quando a simulação ainda não tem aquilo. Texto, número e regra vêm de ctx.sim;
// aqui ficam só o papel, a estante, as camisas e os desenhos.
import { h, s, icon, duo, money, openSheet, openSheetCount, confirmDialog, toast, posBadge, ovrBadge, emptyState, has, ask, run, onColor, luminance } from '../kit.js';
import { audio } from '../../audio/index.js';
import { face, staffFace } from '../portrait.js';

// ---------- miudezas ----------
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const int = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const list = (v) => (Array.isArray(v) ? v : []);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Aviso para o som: 'page' (página nova e virar de folha), 'letter', 'memory', 'trophy' (js/audio/index.js, LEGACY). */
const cue = (what) => { try { audio.cue({ type: 'legacy', what }); } catch { /* sem som */ } };
const tile = (ic, color, cls = '') => h('span', { class: ['tile', cls], style: { '--tile': color } }, icon(ic, cls.includes('lg') ? 27 : cls.includes('sm') ? 16 : 20));
const head = (ic, title, color, end) => h('div', { class: 'gh' }, tile(ic, color, 'tile--sm'), h('strong', null, title), end && h('span', { class: 'gh__e' }, end));
const DIVISION = ['#a8703a', '#2c9f4b', '#12989a', '#2f78dc', '#7a5bea', '#d79a1e'];
const divColor = (d) => DIVISION[d] || '#5d7482';
const colorsOf = (ctx) => ctx.state.club?.colors || { primary: '#0b7a80', secondary: '#f2c14e' };

// A folha de estilo vem junto com a tela: se a página não trouxe css/legado.css, este módulo a pendura ao ser importado.
if (typeof document !== 'undefined' && !document.querySelector('link[href$="css/legado.css"]')) {
  const link = h('link', { rel: 'stylesheet', href: new URL('../../../css/legado.css', import.meta.url).href }), desk = document.querySelector('link[href$="css/desktop.css"]');
  if (desk) desk.before(link); else document.head.append(link);      // antes da folha do computador, que precisa valer por último
}

// Quem conheceu o pai tem rosto (docs/ROSTOS.md). O roupeiro é o mesmo da Gente do clube; o dono do bar e a dona da pensão
// têm o deles, estável pelo nome. Sem retratos (?rostos=0), fica o ícone.
const ELDER = {
  bar: { age: 66, cuts: ['receding', 'short', 'bald', 'side'], beards: [4, 0, 1, 4], shirt: '#8a9a5b' },
  pensao: { age: 71, cuts: ['bun', 'curly', 'bun', 'long'], female: true, shirt: '#b9658a' },
  roupeiro: { age: 68, cuts: ['short', 'receding', 'bald', 'side'], beards: [0, 4, 1, 0], shirt: '#c9b79a' },
};
const hashOf = (text) => { let x = 2166136261; for (const c of String(text)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0; };
function personFace(ctx, who, name, size = 44, fallback = null) {
  let el = who === 'roupeiro' ? staffFace(ask(ctx, 'staffFor', 'locker'), { size }) : null;
  const o = ELDER[who];
  if (!el && o) {
    const k = hashOf(`${who}:${name}`);
    el = face({ id: 'legado:' + who, age: o.age, female: !!o.female, look: { key: `legado:${who}:${name}`, outfit: 'casual', hair: '#cfd3d6', style: o.cuts[k % o.cuts.length], beard: o.female ? 0 : o.beards[(k >>> 3) % o.beards.length], female: !!o.female, shirt: o.shirt } }, { size });
  }
  return el || fallback;
}

/** Folha que se redesenha no mesmo lugar: rolagem e foco ficam onde estavam. draw(refresh, sheet) devolve o conteúdo. */
function folio({ title, draw, bar, cls }) {
  const sheet = openSheet({ title, content: null });
  sheet.el.classList.add('lg-sheet');
  if (cls) sheet.el.classList.add(cls);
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

// ---------- desenhos ----------
/** Camisa vista de costas, com número e nome. bronze: a 10 do pai, em metal. */
export function jersey(colors, number, { size = 84, name = '', bronze = false, framed = false } = {}) {
  const a = bronze ? '#b9772a' : colors.primary, b = bronze ? '#f0c987' : colors.secondary;
  const ink = bronze ? '#fff1d6' : luminance(a) > 0.55 ? (luminance(b) < 0.5 ? b : '#10181d') : (luminance(b) > 0.4 ? b : '#ffffff');
  const id = 'lgj' + Math.random().toString(36).slice(2, 8);
  const label = String(name || '').toUpperCase().slice(0, 12);
  return s('svg', { width: size, height: Math.round(size * 1.04), viewBox: '0 0 120 125', class: ['lg-jersey', bronze && 'lg-jersey--bronze', framed && 'lg-jersey--framed'].filter(Boolean).join(' '), role: 'img', 'aria-label': `Camisa ${number || ''}${name ? ` de ${name}` : ''}` },
    s('defs', null, s('linearGradient', { id, x1: 0, y1: 0, x2: 0.4, y2: 1 },
      s('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': bronze ? 0.5 : 0.3 }), s('stop', { offset: 0.45, 'stop-color': '#fff', 'stop-opacity': 0 }), s('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.28 }))),
    s('path', { d: 'M40 8 L18 16 L2 40 L20 54 L28 44 V116 Q28 121 33 121 H87 Q92 121 92 116 V44 L100 54 L118 40 L102 16 L80 8 Q60 20 40 8Z', fill: a }),
    s('path', { d: 'M18 16 L2 40 L20 54 L28 44 V30Z M102 16 L118 40 L100 54 L92 44 V30Z', fill: b, opacity: 0.92 }),
    s('path', { d: 'M40 8 Q60 20 80 8 L76 5 Q60 13 44 5Z', fill: b }),
    s('path', { d: 'M28 108 H92 V116 Q92 121 87 121 H33 Q28 121 28 116Z', fill: b, opacity: 0.55 }),
    s('path', { d: 'M40 8 L18 16 L2 40 L20 54 L28 44 V116 Q28 121 33 121 H87 Q92 121 92 116 V44 L100 54 L118 40 L102 16 L80 8 Q60 20 40 8Z', fill: `url(#${id})` }),
    label && s('text', { x: 60, y: 40, 'text-anchor': 'middle', fill: ink, 'font-size': label.length > 9 ? 9.5 : 11.5, 'font-weight': 800, 'letter-spacing': 0.6, textLength: label.length > 7 ? 52 : null, lengthAdjust: 'spacingAndGlyphs', style: 'font-family:var(--font);text-shadow:none' }, label),
    s('text', { x: 60, y: label ? 91 : 86, 'text-anchor': 'middle', fill: ink, 'font-size': number > 9 ? 46 : 52, 'font-weight': 900, style: 'font-family:var(--font-num);text-shadow:none' }, number || ''));
}

// Metal da taça pela divisão: a da Várzea é de lata, como o pai avisa na página dela.
const METAL = [['#aeb9c0', '#e9eef1', '#6d7a83'], ['#c98a4b', '#f3c79a', '#7d4c22'], ['#c9d1d8', '#ffffff', '#7d8a94'], ['#d9c58a', '#fff6d6', '#8a7434'], ['#e5b93c', '#fff0b3', '#8f6a10'], ['#f6c62a', '#fff6c7', '#9a6f08']];
/** Taça com a temporada gravada na base. division escolhe o metal e o tamanho; old: de antes do caderno. */
function cup(division, label, { old = false } = {}) {
  const [m, hi, lo] = old ? ['#8f9aa1', '#c9d2d8', '#56626a'] : METAL[division] || METAL[0], id = 'lgc' + Math.random().toString(36).slice(2, 8), k = old ? 0.84 : 0.84 + Math.min(5, division) * 0.04;
  return s('svg', { viewBox: '0 0 80 96', class: 'lg-cup', 'aria-hidden': 'true' },
    s('defs', null, s('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 0 }, s('stop', { offset: 0, 'stop-color': lo }), s('stop', { offset: 0.32, 'stop-color': hi }), s('stop', { offset: 0.62, 'stop-color': m }), s('stop', { offset: 1, 'stop-color': lo }))),
    s('g', { transform: `translate(40 74) scale(${k}) translate(-40 -74)` },
      s('path', { d: 'M22 14 H58 V20 C58 40 50 50 44 54 V64 H52 V70 H28 V64 H36 V54 C30 50 22 40 22 20Z', fill: `url(#${id})` }),
      s('path', { d: 'M22 18 C8 18 8 40 25 42 M58 18 C72 18 72 40 55 42', fill: 'none', stroke: `url(#${id})`, 'stroke-width': 5, 'stroke-linecap': 'round' }),
      s('ellipse', { cx: 40, cy: 14, rx: 18, ry: 3.6, fill: lo, opacity: 0.55 }),
      s('path', { d: 'M27 20 C27 34 31 44 36 49', fill: 'none', stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: 0.55 }),
      division >= 5 && !old && s('path', { d: 'M40 24 l3 6.2 6.8.9 -5 4.7 1.3 6.7 -6.1-3.3 -6.1 3.3 1.3-6.7 -5-4.7 6.8-.9z', fill: '#fff', opacity: 0.85 })),
    s('path', { d: 'M20 74 H60 L64 90 H16Z', fill: '#4a2e1c' }), s('path', { d: 'M20 74 H60 L61 78 H19Z', fill: '#7a4f30' }),
    s('rect', { x: 25, y: 79.5, width: 30, height: 8.5, rx: 1.6, fill: old ? '#9aa4aa' : '#e7c66a' }),
    s('text', { x: 40, y: 86.2, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 800, fill: '#3a2a12', style: 'font-family:var(--font-num);text-shadow:none' }, label));
}
/** Flâmula do acesso, nas cores do clube, com a divisão conquistada. */
function pennant(colors, to, label) {
  const ink = onColor(colors.primary);
  return s('svg', { viewBox: '0 0 80 96', class: 'lg-pennant', 'aria-hidden': 'true' },
    s('path', { d: 'M8 8 H72', stroke: '#d9c9a6', 'stroke-width': 3.4, 'stroke-linecap': 'round' }), s('circle', { cx: 8, cy: 8, r: 3.2, fill: '#e7c66a' }), s('circle', { cx: 72, cy: 8, r: 3.2, fill: '#e7c66a' }),
    s('path', { d: 'M14 9 H66 V58 L40 84 L14 58Z', fill: colors.primary }), s('path', { d: 'M14 9 H66 V19 H14Z', fill: colors.secondary }),
    s('path', { d: 'M14 52 L40 78 L66 52 V58 L40 84 L14 58Z', fill: colors.secondary, opacity: 0.9 }),
    s('path', { d: 'M14 9 H40 V84 L14 58Z', fill: '#fff', opacity: 0.08 }),
    s('path', { d: 'M40 27 l9 10 h-5.6 v9 h-6.8 v-9 H31z', fill: ink, opacity: 0.92 }),
    s('text', { x: 40, y: 60, 'text-anchor': 'middle', 'font-size': to.length > 2 ? 9.5 : 13, 'font-weight': 900, fill: ink, style: 'font-family:var(--font);text-shadow:none' }, to),
    s('text', { x: 40, y: 93.5, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 800, fill: '#f3e7c8', style: 'font-family:var(--font-num);text-shadow:none' }, label));
}
/** Envelope lacrado com o selo de cera. */
function envelope(open = false) {
  return s('svg', { viewBox: '0 0 120 86', class: ['lg-env', open && 'is-open'].filter(Boolean).join(' '), 'aria-hidden': 'true' },
    s('rect', { x: 6, y: 14, width: 108, height: 66, rx: 6, fill: '#efe3c6' }), s('path', { d: 'M6 20 L60 58 L114 20 V74 Q114 80 108 80 H12 Q6 80 6 74Z', fill: '#e2d3ae' }),
    s('path', { d: 'M6 78 L46 46 M114 78 L74 46', stroke: '#c9b88f', 'stroke-width': 1.6 }),
    s('path', { class: 'lg-env__flap', d: 'M6 20 Q6 14 12 14 H108 Q114 14 114 20 L60 58Z', fill: '#f6ecd2', stroke: '#d6c69c', 'stroke-width': 1.2 }),
    s('g', { class: 'lg-env__wax' }, s('circle', { cx: 60, cy: 54, r: 12, fill: '#a92a22' }), s('circle', { cx: 60, cy: 54, r: 8.6, fill: 'none', stroke: '#d8584c', 'stroke-width': 1.6 }),
      s('text', { x: 60, y: 58.4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 900, fill: '#f6d9c9', style: 'font-family:var(--font-num);text-shadow:none' }, '10')));
}

// ---------- história: linha do tempo ----------
const RESULT = { W: ['good', 'Vitória'], D: ['', 'Empate'], L: ['bad', 'Derrota'] };
function gameRow(g) {
  const [tone] = RESULT[g.result] || RESULT.D;
  return h('div', { class: 'lg-game', dataset: { kind: g.kind } }, tile(g.icon, g.color, 'tile--sm'),
    h('div', { class: 'lg-game__b' },
      h('span', { class: 'lg-game__h' }, h('strong', null, g.label), h('b', { class: ['num', tone && 'is-' + tone] }, g.score.replace(' x ', ' × '))),
      h('span', { class: 'lg-game__t' }, g.text),
      h('span', { class: 'lg-game__w' }, icon(g.home ? 'house' : 'bus', 13), `${g.home ? 'Em casa' : 'Fora'}, contra o ${g.opponent}. Rodada ${g.round}`)));
}

function seasonCard(ctx, t) {
  const fact = (ic, label, value) => value && h('div', { class: 'lg-fact' }, icon(ic, 15), h('span', null, label), h('strong', null, value));
  const mark = t.champion ? ['champ', 'trophy', 'Campeão'] : t.promoted ? ['up', 'trending-up', 'Acesso'] : t.relegated ? ['down', 'trending-down', 'Queda'] : t.live ? ['live', 'circle-dot', 'Em andamento'] : null;
  const played = t.wins + t.draws + t.losses;
  return h('li', { class: ['lg-season', mark && 'lg-season--' + mark[0]], style: { '--d': divColor(t.division) }, dataset: { season: t.number } },
    h('span', { class: 'lg-season__n', 'aria-hidden': 'true' }, h('small', null, 'T'), h('strong', { class: 'num' }, t.number)),
    h('article', { class: 'card lg-season__c', 'aria-label': `Temporada ${t.number}: ${t.text}` },
      h('header', { class: 'lg-season__h' },
        h('div', { class: 'lg-season__k' }, h('span', { class: 'lg-season__d' }, t.divisionName), mark && h('span', { class: ['pill', 'lg-mark', 'lg-mark--' + mark[0]] }, icon(mark[1], 13), mark[2])),
        h('strong', null, t.text)),
      played > 0 && h('div', { class: 'lg-nums lg-nums--season' },
        h('span', null, h('b', { class: 'num' }, `${t.position}º`), h('i', null, `de ${t.teams}`)),
        h('span', null, h('b', { class: 'num' }, t.points), h('i', null, 'pontos')),
        h('span', null, h('b', { class: 'num' }, `${t.wins}-${t.draws}-${t.losses}`), h('i', null, 'V-E-D')),
        h('span', null, h('b', { class: 'num' }, `${t.goalsFor}:${t.goalsAgainst}`), h('i', null, 'gols'))),
      (t.scorer || t.star || t.crowd || t.work || t.signing || t.sale) && h('div', { class: 'lg-facts' },
        fact('target', 'Artilheiro', t.scorer && `${t.scorer.nick}, ${plural(t.scorer.goals, 'gol', 'gols')}`),
        fact('star', 'Craque', t.star && `${t.star.nick}, nota ${t.star.rating.toFixed(1).replace('.', ',')}`),
        fact('users', 'Maior público', t.crowd && `${int(t.crowd.attendance)}, na rodada ${t.crowd.round}`),
        fact('hammer', 'Maior obra', t.work && t.work.name),
        fact('handshake', 'Maior reforço', t.signing && `${t.signing.nick}, ${money(t.signing.price)}`),
        fact('hand-coins', 'Maior venda', t.sale && `${t.sale.nick}, ${money(t.sale.price)}`)),
      t.games.length > 0 && h('div', { class: 'lg-games' }, h('span', { class: 'lg-sub' }, icon('bookmark', 13), t.games.length === 1 ? 'O jogo que ficou' : 'Os jogos que ficaram'), t.games.map(gameRow)),
      ALBUM_DOOR && t.album && has(ctx, 'seasonAlbum') && h('button', { type: 'button', class: 'lg-album-go', dataset: { act: 'album', k: 'album-' + t.number }, 'aria-label': `Álbum de figurinhas da temporada ${t.number}: ${t.album.filled} de ${t.album.total}`,
        onClick: () => openAlbum(ctx, t.number) }, h('span', { class: 'lg-album-go__i', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Álbum de figurinhas'), h('span', { class: 'row__sub' }, t.album.filled < t.album.total ? `${t.album.filled} de ${t.album.total} coladas` : `Completo: ${plural(t.album.total, 'figurinha', 'figurinhas')}`)), icon('chevron-right', 17))));
}

// ---------- álbum de figurinhas da temporada ----------
/** A porta do álbum no cartão da temporada. Desligada até a conferência visual nos três tamanhos; openAlbum já funciona. */
export const ALBUM_DOOR = true;
const SECTORS = [['GK', 'Goleiros'], ['DEF', 'Defesa'], ['MID', 'Meio-campo'], ['ATT', 'Ataque']];
/** Uma figurinha: retrato, número, posição, nome e a conta da temporada. Brilhante para o craque e o artilheiro; vaga para quem não estreou. */
function sticker(ctx, x, order = 0) {
  const why = x.star && x.scorer ? 'Craque e artilheiro' : x.star ? 'Craque' : x.scorer ? 'Artilheiro' : '';
  const label = x.empty ? `${x.nick}, ${String(x.posName).toLowerCase()}: ainda não estreou` : `${x.nick}, ${String(x.posName).toLowerCase()}: ${plural(x.apps, 'jogo', 'jogos')} e ${plural(x.goals, 'gol', 'gols')}${why ? `. ${why} da temporada` : ''}`;
  const art = x.empty ? h('span', { class: 'lg-fig__q', 'aria-hidden': 'true' }, icon('user-round', 30))
    : face({ id: x.id, pos: x.pos, age: x.age || 25, name: x.nick, nick: x.nick }, { size: 96, crop: 'bust', mood: x.shiny ? 'elated' : 'happy', live: false }) || h('span', { class: 'lg-fig__q', 'aria-hidden': 'true' }, icon('shirt', 30));
  return h('figure', { class: ['lg-fig', x.shiny && 'lg-fig--shiny', x.empty && 'lg-fig--empty'], role: 'img', 'aria-label': label, dataset: { fig: x.id }, style: { '--i': order } },
    h('span', { class: 'lg-fig__art' }, art, x.number > 0 && h('b', { class: 'lg-fig__no num' }, x.number), h('i', { class: 'lg-fig__pos pos--' + x.pos }, POS_SHORT[x.pos] || x.pos)),
    h('figcaption', null, h('strong', null, x.nick), h('span', null, x.empty ? 'Falta estrear' : `${x.apps} j, ${x.goals} g`)),
    why && h('span', { class: 'lg-fig__star' }, x.star && icon('star', 11), x.scorer && icon('target', 11), x.star ? 'Craque' : 'Artilheiro'));
}
const POS_SHORT = { GK: 'GOL', DEF: 'DEF', MID: 'MEI', ATT: 'ATA' };

/** Folha do álbum: uma página por temporada, com as setas para folhear as que ainda estão guardadas. */
export function openAlbum(ctx, number) {
  const seasons = () => list(ask(ctx, 'clubTimeline')?.seasons).filter((t) => t.album).map((t) => t.number).sort((a, b) => a - b);
  const all = seasons();
  const ui = { n: all.includes(number) ? number : all.at(-1) };
  if (ui.n == null) return null;
  cue('page');
  return folio({ title: 'Álbum de figurinhas', cls: 'lg-album', draw: (refresh) => {
    const book = seasons(), album = ask(ctx, 'seasonAlbum', ui.n);
    if (!album) return h('div', { class: 'card' }, emptyState('images', 'Este álbum não foi guardado', 'O clube guarda os álbuns das últimas temporadas.'));
    const i = book.indexOf(ui.n), turn = (d) => () => { ui.n = book[i + d]; cue('page'); refresh(0); };
    const shiny = album.stickers.filter((x) => x.shiny).length;
    let order = 0;
    return h('div', { class: 'stack' },
      h('div', { class: 'card lg-album__h', style: { '--d': divColor(album.division) } },
        h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': 'Temporada anterior', disabled: i <= 0, dataset: { act: 'album-prev', k: 'album-prev' }, onClick: turn(-1) }, icon('chevron-left', 20)),
        h('div', { class: 'lg-album__t' }, h('span', { class: 'lg-season__d' }, album.divisionName), h('strong', null, `Temporada ${album.season}`),
          h('span', { class: 'row__sub' }, album.missing > 0 ? `${album.filled} de ${album.total} figurinhas coladas` : `Álbum completo: ${plural(album.total, 'figurinha', 'figurinhas')}${shiny ? `, ${plural(shiny, 'brilhante', 'brilhantes')}` : ''}`),
          h('span', { class: 'lg-bar', role: 'meter', 'aria-label': 'Figurinhas coladas', 'aria-valuemin': 0, 'aria-valuemax': album.total, 'aria-valuenow': album.filled }, h('i', { style: { width: Math.round((album.filled / Math.max(1, album.total)) * 100) + '%' } }))),
        h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': 'Temporada seguinte', disabled: i < 0 || i >= book.length - 1, dataset: { act: 'album-next', k: 'album-next' }, onClick: turn(1) }, icon('chevron-right', 20))),
      SECTORS.map(([pos, name]) => {
        const group = album.stickers.filter((x) => x.pos === pos);
        return group.length > 0 && h('section', { class: 'lg-album__s' }, h('span', { class: 'lg-sub' }, name), h('div', { class: 'lg-figs' }, group.map((x) => sticker(ctx, x, order++))));
      }),
      album.live && album.missing > 0 && h('p', { class: 'muted small' }, 'A figurinha é colada quando o jogador entra em campo pela primeira vez na temporada.'));
  } }).sheet;
}

/** Faixa do legado: a 10 em bronze, o apelido do pai e a conta do que já foi escrito. */
function hero(ctx, info) {
  const count = (n, one, many, ic) => h('span', { class: 'lg-hero__n' }, icon(ic, 14), h('b', { class: 'num' }, n), n === 1 ? one : many);
  return h('section', { class: 'card lg-hero' }, h('span', { class: 'lg-hero__s' }, jersey(colorsOf(ctx), 10, { size: 62, bronze: true })),
    h('div', { class: 'lg-hero__b' }, h('span', { class: 'lg-hero__k' }, 'O legado de'), h('strong', null, info.father.nick), h('span', { class: 'lg-hero__f' }, info.father.name),
      h('div', { class: 'lg-hero__c' }, info.seasons + info.titles + info.promotions + info.idols > 0
        ? [info.seasons > 0 && count(info.seasons, 'temporada', 'temporadas', 'calendar-days'), info.titles > 0 && count(info.titles, 'título', 'títulos', 'trophy'), info.promotions > 0 && count(info.promotions, 'acesso', 'acessos', 'trending-up'), info.idols > 0 && count(info.idols, 'ídolo', 'ídolos', 'heart')]
        : h('span', { class: 'lg-hero__n' }, icon('sprout', 14), 'Tudo começa agora: o terreno, o caderno e a 10.'))));
}

/** Figurinha da Memória. A geometria é da tela, as cinco tintas vêm da fantasia de campo. */
function mascotCard(m) {
  if (!m) return null;
  const { species: id, colors: { fur, belly, detail, shirt, trim } } = m;
  const ink = '#272126', disk = (cx, cy, r, fill) => s('circle', { cx, cy, r, fill });
  const shape = (d, fill) => s('path', { d, fill, stroke: ink, 'stroke-width': 1.3, 'stroke-linejoin': 'round' });
  const bird = ['coruja', 'galo', 'periquito'].includes(id);
  const ears = {
    boi: 'M17 32Q3 30 5 12Q10 21 23 19Z', bode: 'M17 25Q13 10 30 4Q23 10 26 21Z',
    jegue: 'M19 27Q6 13 13 3Q25 8 26 24Z', caramelo: 'M18 21Q2 16 8 43Q17 40 21 26Z',
    coruja: 'M15 31L11 11L29 21Z', tatu: 'M18 27Q10 4 18 9L26 25Z', peixe: 'M19 31L5 22L6 43L17 38Z',
  };
  const pair = (draw) => [draw(), s('g', { transform: 'translate(72 0) scale(-1 1)' }, draw())];
  const sticker = s('svg', { width: 68, height: 68, viewBox: '0 0 72 72', 'aria-hidden': 'true', style: 'flex:none;align-self:center' },
    disk(36, 37, 34, '#fff7dc'), disk(36, 37, 32, shirt), disk(36, 37, 29, trim),
    shape('M14 56Q36 39 58 56Q36 79 14 56Z', shirt),
    pair(() => ears[id] ? shape(ears[id], ['boi', 'bode'].includes(id) ? '#fce4b7' : fur)
      : disk(20, 22, id === 'sapo' ? 9 : 7, fur)),
    shape('M14 35C14 7 58 7 58 35Q60 55 36 56Q12 55 14 35Z', fur),
    id === 'peixe' && shape('M23 20Q27 6 46 6L42 16L34 15Z', trim),
    id === 'espantalho' && shape('M8 25L17 20L23 7L48 7L55 20L64 25Z', detail),
    id === 'galo' && shape('M27 18Q20 6 31 9Q36 -4 42 9Q57 6 45 18Z', detail),
    id === 'periquito' && shape('M29 19L24 7L37 13L49 6L44 18Z', detail),
    id === 'onca' && [disk(28, 22, 2, ink), disk(36, 19, 2, ink), disk(44, 22, 2, ink)],
    pair(() => [disk(26, 32, bird ? 8 : 5, '#fff'), disk(27, 33, 3.5, ink), disk(28, 32, 1, '#fff')]),
    bird ? shape('M28 41L36 37L44 41L36 50Z', detail) :
      [s('ellipse', { cx: 36, cy: 45, rx: id === 'jacare' ? 22 : 15, ry: 9, fill: belly }),
        ['sapo', 'jacare', 'peixe', 'boi'].includes(id) ? pair(() => disk(31, 42, 1.5, ink)) : shape('M32 40H40Q36 48 32 40Z', ink),
        s('path', { d: 'M29 46Q36 52 43 46', stroke: ink, fill: 'none', 'stroke-width': 1.8 })]);
  return h('section', { class: 'card lg-today', dataset: { mascot: id } }, sticker,
    h('div', { class: 'row__main' }, h('div', { class: 'lg-sub' }, 'Mascote do clube'),
      h('strong', { class: 'lg-today__t', style: { display: 'block', fontSize: '17px', marginBottom: '3px' } }, m.line), h('span', { class: 'row__sub' }, m.way)));
}

const RECENT = 8;      // temporadas à vista na linha do tempo; as outras abrem no botão
function timelineView(ctx, ui = {}, refresh = () => {}) {
  const info = ask(ctx, 'legacyInfo'), line = ask(ctx, 'clubTimeline');
  if (!info || !line) return h('div', { class: 'card' }, emptyState('book-open', 'A memória ainda não abriu', 'Jogue uma rodada e volte aqui.'));
  const seasons = list(line.seasons), blank = seasons.length <= 1 && !(seasons[0] && seasons[0].wins + seasons[0].draws + seasons[0].losses > 0) && !line.before;
  return h('div', { class: 'stack' }, hero(ctx, info),
    info.today && h('div', { class: 'card lg-today', dataset: { today: info.today.kind } }, tile('history', '#8a6a3a'),
      h('div', { class: 'row__main' }, h('span', { class: 'lg-sub' }, 'Lembrança da rodada'), h('span', { class: 'lg-today__t' }, info.today.text), info.today.line && h('span', { class: 'row__sub' }, info.today.line))),
    mascotCard(ask(ctx, 'mascotInfo')),
    h('h3', { class: 'section-title' }, 'Linha do tempo'),
    blank && h('div', { class: 'card' }, emptyState('feather', 'A primeira página dessa história é sua', 'Cada temporada vira um cartão aqui, com a campanha, o artilheiro, a obra do ano e os jogos que ninguém esquece.')),
    h('ol', { class: 'lg-line' }, (ui.all ? seasons : seasons.slice(0, RECENT)).map((t) => seasonCard(ctx, t))),
    seasons.length > RECENT && h('button', { type: 'button', class: 'more', 'aria-expanded': String(!!ui.all), dataset: { k: 'mais-temporadas', act: 'more-seasons' }, onClick: () => { ui.all = !ui.all; refresh(); } },
      ui.all ? 'Mostrar só as últimas' : `Ver as ${seasons.length - RECENT} temporadas anteriores`, icon(ui.all ? 'chevron-up' : 'chevron-down', 15)),
    line.before && h('div', { class: 'card lg-before' }, tile('archive', '#8a6a3a'), h('div', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Antes do caderno'), h('span', { class: 'row__sub' }, line.before.text))));
}

// ---------- sala de troféus ----------
const SHORT_DIV = ['VÁRZEA', 'EST', 'D', 'C', 'B', 'A'];
function trophiesView(ctx, ui, refresh) {
  const room = ask(ctx, 'trophyRoom');
  if (!room) return null;
  const pieces = list(room.pieces), colors = colorsOf(ctx);
  const sel = pieces[Math.min(ui.piece ?? pieces.length - 1, pieces.length - 1)];
  const art = (p) => (p.kind === 'promotion' ? pennant(colors, SHORT_DIV[Math.min(p.division + 1, 5)], `T${p.season}`) : cup(p.division, p.kind === 'old' ? '?' : `T${p.season}`, { old: p.kind === 'old' }));
  const count = (n, one, many, ic, color) => h('div', { class: 'card stat lg-count' }, h('span', { class: 'stat__label' }, tile(ic, color, 'tile--sm'), n === 1 ? one : many), h('strong', { class: 'stat__value' }, n));
  return h('div', { class: 'stack' },
    h('div', { class: 'grid-2' }, count(room.titles, 'Título', 'Títulos', 'trophy', '#d79a1e'), count(room.promotions, 'Acesso', 'Acessos', 'trending-up', '#23933f')),
    h('section', { class: ['lg-cabinet', !pieces.length && 'is-empty'], 'aria-label': 'Estante de troféus' },
      pieces.length ? pieces.map((p, i) => h('button', { type: 'button', class: 'lg-piece', 'aria-pressed': String(p === sel), 'aria-label': `${p.label}, ${p.when}`, dataset: { k: 'peca-' + i, piece: p.kind },
        onClick: () => { ui.piece = i; cue('trophy'); refresh(); } }, art(p), h('span', { class: 'lg-piece__l' }, p.kind === 'promotion' ? 'Acesso' : p.kind === 'old' ? 'Taça' : 'Campeão')))
        : [h('span', { class: 'lg-ghost' }, cup(0, '', { old: true })), h('span', { class: 'lg-ghost' }, cup(2, '', { old: true })), h('span', { class: 'lg-ghost' }, cup(4, '', { old: true }))]),
    sel ? h('div', { class: 'card lg-plaque', role: 'status' }, tile(sel.kind === 'promotion' ? 'trending-up' : 'trophy', sel.kind === 'promotion' ? '#23933f' : '#d79a1e'),
      h('div', { class: 'row__main' }, h('span', { class: 'row__title' }, sel.label), h('span', { class: 'row__sub' }, `${sel.when}. ${sel.text}`)))
      : h('div', { class: 'card' }, emptyState('trophy', 'A estante está pronta', 'A primeira taça e a primeira flâmula de acesso vêm para cá, com a temporada gravada na base.')));
}

// ---------- ídolos e camisas ----------
function statCells(x) {
  const cell = (label, value) => h('span', null, h('b', { class: 'num' }, value), h('i', null, label));
  return h('div', { class: 'lg-nums' }, cell(x.apps === 1 ? 'jogo' : 'jogos', x.apps), cell(x.goals === 1 ? 'gol' : 'gols', x.goals), cell(x.seasons === 1 ? 'temporada' : 'temporadas', x.seasons),
    x.rating != null ? cell('nota média', x.rating.toFixed(1).replace('.', ',')) : cell(x.titles === 1 ? 'título' : 'títulos', x.titles));
}

function idolCard(ctx, x, refresh) {
  const colors = colorsOf(ctx), legend = x.level === 'legend';
  const retire = async () => {
    const ok = await confirmDialog({ title: `Aposentar a ${x.shirt}?`, text: `Ninguém mais veste a ${x.shirt} que foi de ${x.nick}. A torcida agradece: humor da torcida +3. A homenagem é para sempre.`, confirmLabel: 'Aposentar' });
    if (!ok) return;
    const r = run(ctx, 'retireShirt', x.id);
    if (!r) return;
    cue('memory');
    toast(r.text, 'good');
    refresh();
    newPageMoment(ctx, { now: true, page: 'camisa' });
  };
  return h('article', { class: ['card lg-idol', legend && 'lg-idol--legend', x.retired && 'lg-idol--retired'], dataset: { idol: x.id } },
    h('div', { class: 'lg-idol__s' }, jersey(colors, x.shirt, { size: 86, name: x.nick, framed: x.retired }), x.retired && h('span', { class: 'lg-stamp' }, 'Aposentada')),
    h('header', { class: 'lg-idol__h' }, h('span', { class: 'lg-idol__k' }, icon(legend ? 'crown' : 'heart', 13), x.levelName, x.youth && ', cria da base'), h('strong', null, x.nick), h('span', { class: 'lg-idol__f' }, `${x.name}, ${String(x.posName).toLowerCase()}`),
      x.here ? h('span', { class: 'pill pill--good' }, icon('house', 13), 'No clube') : h('span', { class: 'pill' }, icon('door-open', 13), 'Despediu-se')),
    h('div', { class: 'lg-idol__r' },
      statCells(x),
      (x.titles > 0 || x.promotions > 0) && h('div', { class: 'cluster lg-honors' }, x.titles > 0 && h('span', { class: 'pill lg-mark lg-mark--champ' }, icon('trophy', 13), plural(x.titles, 'título', 'títulos')),
        x.promotions > 0 && h('span', { class: 'pill lg-mark lg-mark--up' }, icon('trending-up', 13), plural(x.promotions, 'acesso', 'acessos')), x.wearsTen && h('span', { class: 'pill lg-mark lg-mark--ten' }, icon('crown', 13), 'Vestiu a 10 do pai')),
      h('p', { class: 'lg-idol__w' }, icon('heart', 14), `Ídolo desde: ${String(x.made.when).toLowerCase()}`),
      x.farewell && h('p', { class: 'lg-idol__w' }, icon('door-open', 14), `${x.farewell.text}. ${x.farewell.when}`),
      !x.here && !x.retired && h('div', { class: 'lg-idol__a' },
        h('button', { type: 'button', class: 'btn btn--sm', disabled: !x.canRetire.ok, dataset: { act: 'retire', k: 'ap-' + x.id }, onClick: retire }, icon('shirt', 17), 'Aposentar a camisa'),
        !x.canRetire.ok && h('span', { class: 'lg-why' }, icon('lock', 14), x.canRetire.reason))));
}

/** A 10 do pai: guardada ou nas costas de alguém, com a entrega. */
function tenCard(ctx, data, refresh) {
  const father = ask(ctx, 'fatherInfo');
  const give = () => {
    const options = list(ask(ctx, 'tenCandidates'));
    const sheet = openSheet({
      title: 'Entregar a 10',
      content: h('div', { class: 'stack' },
        h('p', { class: 'muted' }, `A 10 foi do ${father?.nick || 'seu pai'}. Quem recebe se anima; quem a vestia sente a perda. Vale uma entrega por semana.`),
        options.length ? h('div', { class: 'card card--flush' }, options.map((p) => h('button', { type: 'button', class: 'row row--tap', dataset: { ten: p.id },
          onClick: () => {
            const r = run(ctx, 'giveTen', p.id);
            if (!r) return;
            sheet.close();
            cue('memory');
            toast(r.text, 'good');
            refresh();
            newPageMoment(ctx, { now: true, page: 'dez' });
          } }, h('span', { class: 'lg-no num' }, p.shirt || ''), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, p.nick), h('span', { class: 'row__sub' }, `${plural(p.apps, 'jogo', 'jogos')} e ${plural(p.goals, 'gol', 'gols')} pelo clube`)),
          posBadge(p.pos), ovrBadge(p.ovr))))
          : emptyState('users', 'Ninguém para receber', 'A 10 é de jogador de linha do elenco.')),
    });
  };
  return h('section', { class: 'card lg-ten' }, h('span', { class: 'lg-ten__s' }, jersey(colorsOf(ctx), 10, { size: 74, bronze: !data.ten, name: data.ten?.nick || '' })),
    h('div', { class: 'lg-ten__b' }, h('span', { class: 'lg-hero__k' }, 'A 10 do seu pai'),
      h('strong', null, data.ten ? `Nas costas de ${data.ten.nick}` : 'Guardada na rouparia'),
      h('p', { class: 'muted' }, data.ten ? 'Ela não se aposenta: passa de dono em dono.' : 'Ninguém a veste desde que ele parou. Entregue a quem merecer.'),
      has(ctx, 'giveTen') && h('button', { type: 'button', class: ['btn btn--sm', !data.ten && 'btn--primary'], dataset: { act: 'give-ten', k: 'dar-10' }, disabled: !!ctx.state.match, onClick: give }, icon('crown', 17), data.ten ? 'Trocar o dono' : 'Entregar a 10')));
}

function idolsView(ctx, ui, refresh) {
  const data = ask(ctx, 'clubIdols');
  if (!data) return null;
  const idols = list(data.idols), rising = list(data.rising), colors = colorsOf(ctx);
  return duo([tenCard(ctx, data, refresh),
    idols.length ? idols.map((x) => idolCard(ctx, x, refresh)) : h('div', { class: 'card' }, emptyState('heart', 'A arquibancada ainda não escolheu ninguém', 'Ídolo nasce de tempo de casa, gols, títulos e boas notas. Três temporadas completas no clube é o começo da conversa.'))],
  [rising.length > 0 && h('section', { class: 'card stack' }, head('flame', 'De olho neles', '#e2562f'),
    h('p', { class: 'muted small' }, 'Quem está mais perto de virar ídolo.'),
    rising.map((p) => h('div', { class: 'lg-rise' }, h('span', { class: 'lg-no num' }, p.shirt || ''), h('div', { class: 'lg-rise__b' },
      h('span', { class: 'lg-rise__h' }, h('strong', null, p.nick), h('span', { class: 'muted small' }, `${plural(p.apps, 'jogo', 'jogos')}, ${plural(p.goals, 'gol', 'gols')}, ${plural(p.seasons, 'temporada', 'temporadas')}`)),
      h('span', { class: 'lg-bar', role: 'meter', 'aria-label': `Caminho de ${p.nick} até ídolo`, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p.progress * 100) }, h('i', { style: { width: Math.round(p.progress * 100) + '%' } }))), posBadge(p.pos)))),
  list(data.retired).length > 0 && h('section', { class: 'card stack' }, head('shirt', 'Camisas na parede', '#b9772a'),
    h('div', { class: 'lg-wall' }, data.retired.map((x) => h('figure', { class: 'lg-frame' }, jersey(colors, x.number, { size: 64, name: x.nick }), h('figcaption', null, h('strong', null, x.nick), h('span', null, `Temporada ${x.season}`))))))]);
}

// ---------- recordes ----------
function recordsView(ctx) {
  const data = ask(ctx, 'clubRecords');
  if (!data) return null;
  const records = list(data.records);
  const rank = (title, ic, color, rows, value) => rows.length > 0 && h('section', { class: 'card stack' }, head(ic, title, color),
    h('ol', { class: 'lg-rank' }, rows.map((x, i) => h('li', null, h('span', { class: 'lg-rank__n num' }, i + 1), h('span', { class: 'lg-rank__b' }, h('strong', null, x.nick, x.idol && icon('heart', 13)), h('span', { class: 'muted small' }, x.here ? 'No clube' : 'Já saiu')),
      posBadge(x.pos), h('b', { class: 'num' }, value(x))))));
  if (!records.length) return h('div', { class: 'card' }, emptyState('medal', 'Os recordes começam no primeiro apito', 'Maior goleada, maior público, sequência invicta, maior venda: tudo o que o clube fizer de grande fica anotado aqui.'));
  return duo([h('div', { class: 'lg-records' }, records.map((r) => h('div', { class: 'card lg-record', dataset: { record: r.id } }, h('span', { class: 'lg-record__l' }, tile(r.icon, r.color, 'tile--sm'), r.label),
    h('strong', { class: 'num' }, r.amount != null ? money(r.amount) : String(r.value).replace(' x ', ' × ')), h('span', { class: 'lg-record__d' }, r.detail), h('span', { class: 'lg-record__w' }, r.when))))],
  [rank('Artilheiros de todos os tempos', 'target', '#dc3f72', list(data.scorers), (x) => plural(x.goals, 'gol', 'gols')),
    rank('Quem mais vestiu a camisa', 'shirt', '#2f78dc', list(data.caps), (x) => plural(x.apps, 'jogo', 'jogos'))]);
}

// ---------- caderno do pai ----------
/** A página em papel pautado. sealed: ainda no envelope (o momento da página nova). */
function paper(page, { sealed = false } = {}) {
  if (sealed) {
    return h('div', { class: 'lg-sealed' }, envelope(), h('span', { class: 'lg-sealed__k' }, 'Chegou o dia'), h('strong', null, page.seal), h('p', null, 'Uma página do caderno do seu pai esperava por hoje.'));
  }
  return h('article', { class: 'lg-paper', dataset: { page: page.id } },
    h('span', { class: 'lg-paper__seal' }, page.seal), h('h3', null, page.title),
    list(page.paragraphs).map((p, i) => h('p', { style: { '--i': i } }, p)),
    h('span', { class: 'lg-paper__sign', style: { '--i': list(page.paragraphs).length } }, page.sign),
    h('span', { class: 'lg-paper__when' }, icon('calendar-days', 13), page.when));
}

/**
 * Leitura em tela cheia. moment: a página chega lacrada e termina em "Guardar no caderno".
 * Devolve uma promessa: true se a página foi guardada.
 */
function readPage(ctx, page, { moment = false, pages = null, onChange } = {}) {
  return new Promise((resolve) => {
    let kept = false, now = page;
    const found = list(pages).filter((p) => p.found);
    const keep = () => {
      const r = ctx.sim.keepPage(ctx.state, now.id);
      if (!r || !r.ok) { toast((r && r.reason) || 'Não deu certo agora.', 'warn'); return false; }
      kept = true;
      cue('letter');
      ctx.commit();
      if (onChange) onChange();
      return true;
    };
    const sheet = openSheet({ title: 'Caderno do pai', content: null, variant: 'legado', onClose: () => resolve(kept) });
    sheet.el.classList.add('lg-read');
    const show = (sealed) => {
      sheet.el.dataset.state = sealed ? 'sealed' : 'open';
      sheet.setContent(paper(now, { sealed }));
      sheet.body.scrollTop = 0;
      const i = found.findIndex((p) => p.id === now.id);
      const go = (d) => () => { now = found[i + d]; cue('page'); show(false); return false; };
      sheet.setActions(sealed ? [{ label: 'Depois', kind: 'ghost' }, { label: 'Abrir a página', kind: 'primary', icon: 'mail-open', onClick: () => { cue('page'); show(false); return false; } }]
        : !now.read ? [{ label: 'Guardar no caderno', kind: 'primary', icon: 'bookmark', onClick: () => keep() }]
          : [found.length > 1 && { label: 'Anterior', kind: 'ghost', icon: 'chevron-left', disabled: i <= 0, onClick: go(-1) }, { label: 'Fechar', kind: 'primary' }, found.length > 1 && { label: 'Próxima', kind: 'ghost', icon: 'chevron-right', disabled: i < 0 || i >= found.length - 1, onClick: go(1) }].filter(Boolean));
      // nomes estáveis para teste e tutorial
      const names = sealed ? ['page-later', 'page-open'] : !now.read ? ['page-keep'] : found.length > 1 ? ['page-prev', 'page-close', 'page-next'] : ['page-close'];
      sheet.el.querySelectorAll('.sheet__actions > .btn').forEach((b, k) => { b.dataset.act = names[k] || ''; if (names[k] === 'page-keep' || names[k] === 'page-open') b.dataset.key = 'next'; });
    };
    // No teclado, as setas viram a folha entre as páginas já guardadas.
    sheet.el.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, next = d && now.read ? found[found.findIndex((p) => p.id === now.id) + d] : null;
      if (!next || sheet.el.dataset.state !== 'open') return;
      e.preventDefault();
      now = next; cue('page'); show(false);
    });
    show(moment && !now.read);
    if (!(moment && !now.read)) cue('page');
  });
}

function fatherCard(ctx, ui, refresh) {
  const f = ask(ctx, 'fatherInfo');
  if (!f) return null;
  const open = !!ui.father;
  return h('section', { class: ['card lg-father', open && 'is-open'] },
    h('button', { type: 'button', class: 'lg-father__h', 'aria-expanded': String(open), dataset: { k: 'pai', act: 'father' }, onClick: () => { ui.father = !open; refresh(); } },
      h('span', { class: 'lg-father__s' }, jersey(colorsOf(ctx), f.shirt, { size: 52, bronze: true })),
      h('span', { class: 'row__main' }, h('span', { class: 'lg-hero__k' }, 'Quem escreveu'), h('strong', null, `${f.name}, o ${f.nick}`), h('span', { class: 'row__sub' }, f.text)), icon(open ? 'chevron-up' : 'chevron-down', 18)),
    open && h('div', { class: 'lg-father__b' },
      h('p', { class: 'lg-father__p' }, icon('sparkles', 15), f.playText),
      h('ol', { class: 'lg-career' }, list(f.clubs).map((c) => h('li', { style: { '--d': divColor(c.division) } }, h('span', { class: 'lg-career__d' }, c.divisionName), h('span', null, c.text)))),
      h('p', { class: 'lg-father__p' }, icon('map-pin', 15), f.land)));
}

function notebookView(ctx, ui, refresh) {
  const book = ask(ctx, 'notebook'), f = ask(ctx, 'fatherInfo');
  if (!book) return null;
  const notes = list(ask(ctx, 'legacyNotes')), people = list(f?.people);
  // Os três das lembranças e, da Gente do clube, o porteiro que abriu o portão para o pai.
  const gate = ask(ctx, 'staffFor', 'father');
  const friends = [...people.map((p) => ({ id: p.id, name: p.name, text: p.role, face: personFace(ctx, p.id, p.name, 46, tile(p.icon, p.color)) })),
    gate && gate.role === 'gate' && { id: 'porteiro', name: gate.nick, text: gate.bio, face: staffFace(gate, { size: 46 }) || tile(gate.icon, gate.color) }].filter(Boolean);
  const open = (p) => readPage(ctx, p, { pages: book.pages, onChange: refresh }).then(() => refresh());
  return duo([
    h('section', { class: 'lg-book', 'aria-label': 'Caderno do pai' },
      h('span', { class: 'lg-book__band', 'aria-hidden': 'true' }), h('span', { class: 'lg-book__tag' }, h('small', null, 'Caderno do'), h('strong', null, f?.nick || 'pai')),
      h('span', { class: 'lg-book__n' }, h('b', { class: 'num' }, book.found), ` de ${book.total} páginas`, book.unread > 0 && h('i', { class: 'lg-new' }, book.unread === 1 ? '1 por ler' : `${book.unread} por ler`))),
    h('ol', { class: 'lg-pages' }, list(book.pages).map((p, i) => (p.found
      ? h('li', null, h('button', { type: 'button', class: ['lg-page', !p.read && 'is-new'], dataset: { page: p.id, k: 'pag-' + p.id }, onClick: () => open(p) },
        h('span', { class: 'lg-page__n num' }, i + 1), h('span', { class: 'lg-page__b' }, h('strong', null, p.title), h('span', null, p.when)), !p.read && h('i', { class: 'lg-new' }, 'Nova'), icon('chevron-right', 17)))
      : h('li', null, h('div', { class: 'lg-page lg-page--sealed', dataset: { sealed: p.id } }, h('span', { class: 'lg-page__n' }, icon('lock', 15)), h('span', { class: 'lg-page__b' }, h('em', null, p.seal)))))))],
  [fatherCard(ctx, ui, refresh),
    friends.length > 0 && h('section', { class: 'card stack lg-people' }, head('message-square-quote', 'Gente que conheceu o seu pai', '#b9772a'),
      h('div', { class: 'lg-who' }, friends.map((p) => h('div', { class: 'lg-who__p', dataset: { who: p.id } }, p.face, h('div', null, h('strong', null, p.name), h('span', null, p.text))))),
      notes.length ? h('div', { class: 'lg-notes' }, notes.slice(0, 6).map((n) => h('blockquote', { style: { '--c': n.color } }, personFace(ctx, n.who, n.name, 36, tile(n.icon, n.color, 'tile--sm')),
        h('div', null, h('p', null, n.text), h('footer', null, icon(n.icon, 13), `${n.name}. ${n.when}`)))))
        : h('p', { class: 'muted small' }, 'Eles aparecem de vez em quando, com um recado sobre o que está acontecendo no clube.'))]);
}

// ---------- a tela ----------
const TABS = [
  ['tempo', 'História', 'calendar-days', '#2a9d6e'], ['trofeus', 'Troféus', 'trophy', '#d79a1e'], ['idolos', 'Ídolos', 'heart', '#dc3f72'],
  ['recordes', 'Recordes', 'medal', '#3f7fc4'], ['caderno', 'Caderno', 'book-heart', '#b9772a'],
];
const VIEWS = { tempo: timelineView, trofeus: trophiesView, idolos: idolsView, recordes: recordsView, caderno: notebookView };

/** Barra de abas e desenho da aba atual, para a folha e para a tela inteira. */
function board(ctx, start) {
  const ui = { tab: TABS.some((t) => t[0] === start) ? start : 'tempo', enter: true };
  const bar = h('div', { class: 'lg-tabs', role: 'group', 'aria-label': 'Partes da memória' });
  const draw = (refresh, host) => {
    const unread = ask(ctx, 'notebook')?.unread || 0;
    if (host) { host.dataset.memoria = ui.tab; host.classList.toggle('lg-enter', !!ui.enter); }
    ui.enter = false;
    bar.replaceChildren(...TABS.map(([id, label, ic, color]) => h('button', { type: 'button', 'aria-pressed': String(id === ui.tab), style: { '--tile': color }, dataset: { k: 'aba-' + id, aba: id },
      onClick: () => { if (id === ui.tab) return; ui.tab = id; ui.enter = true; cue(id === 'trofeus' ? 'trophy' : 'page'); refresh(0); } }, icon(ic, 20), h('span', null, label), id === 'caderno' && unread > 0 && h('b', { class: 'num' }, unread))));
    return VIEWS[ui.tab](ctx, ui, refresh) || h('div', { class: 'card' }, emptyState('book-open', 'A memória ainda não abriu', 'Jogue uma rodada e volte aqui.'));
  };
  return { ui, bar, draw };
}

/** Folha "Memória". aba: 'tempo' | 'trofeus' | 'idolos' | 'recordes' | 'caderno'. */
export function openLegacy(ctx, aba) {
  if (!has(ctx, 'legacyInfo') || !ask(ctx, 'legacyInfo')) return null;
  const info = ask(ctx, 'legacyInfo');
  const b = board(ctx, aba || (info.pages.unread > 0 ? 'caderno' : 'tempo'));
  cue('page');
  return folio({ title: 'Memória', bar: b.bar, draw: (refresh, sheet) => b.draw(refresh, sheet.el) }).sheet;
}

/** Cartão para a aba Clube: a memória em uma linha, ou a página nova pedindo leitura. */
export function legacyCard(ctx) {
  const info = ask(ctx, 'legacyInfo');
  if (!info) return null;
  const fresh = !!info.page, unread = info.pages.unread;
  return h('button', { type: 'button', class: ['card row row--tap lg-card', fresh && 'lg-card--new'], id: 'open-legacy',
    'aria-label': fresh ? 'Página nova no caderno do seu pai. Abrir' : `Memória do clube: ${info.today?.text || info.text}`,
    onClick: () => { if (fresh) newPageMoment(ctx, { now: true }); else openLegacy(ctx); } },
  h('span', { class: 'lg-card__i' }, icon(fresh ? 'mail' : 'book-heart', 21), unread > 0 && h('b', { class: 'num' }, unread)),
  h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, fresh ? 'Página nova no caderno do seu pai' : 'Memória do clube'),
    h('span', { class: 'row__sub' }, fresh ? 'Chegou o dia de abrir uma delas' : info.today?.text || info.text)),
  h('span', { class: 'lg-card__n' }, h('b', { class: 'num' }, `${info.pages.found}/${info.pages.total}`), h('i', null, 'páginas')), icon('chevron-right', 18));
}

/** Atalho para a fileira de portas do Clube: door(d.id, d.icon, d.color, d.label, d.text, d.open, d.count). */
export function legacyDoor(ctx) {
  const info = ask(ctx, 'legacyInfo');
  if (!info) return null;
  return { id: 'open-legacy', icon: 'book-heart', color: '#b9772a', label: 'Memória', text: info.page ? 'página nova' : `${info.pages.found} de ${info.pages.total}`, count: info.pages.unread, open: () => (info.page ? newPageMoment(ctx, { now: true }) : openLegacy(ctx)) };
}

// ---------- o momento da página nova ----------
let showing = null;      // promessa em curso: um momento por vez
let waiting = null;      // quem ainda espera a tela ficar livre: { cancelled }
let lastBeat = '';       // rodada ou virada que já teve a página dela
const offered = new Map();      // por save: páginas já oferecidas nesta sessão. Depois de um "Depois", só voltam pelo cartão do Clube
const seen = (st) => { const k = `${st.club?.name}|${st.sim?.seed}`; if (!offered.has(k)) offered.set(k, new Set()); return offered.get(k); };
const beatOf = (st) => [st.sim?.seed, st.club?.name, st.season?.number, st.season?.round, st.season?.over ? 1 : 0].join('|');
/** Tela ocupada: partida, dilema na mesa, folha aberta, tela imersiva (relatório da rodada), cena de cinema, abertura ou tutorial em curso
    (a camada dele fica na página do começo ao fim da trilha, mesmo recolhida). */
const busy = (ctx) => !!(ctx.state.match || ctx.state.pendingEvent || openSheetCount() || document.querySelector('.shell.is-immersive, .shell[hidden], .tt-layer, .cine:not(.is-out), .intro'));

/**
 * Mostra a página que chegou, quando a tela ficar livre: aviso lacrado, leitura em tela cheia e "Guardar no caderno".
 * Uma página por rodada ou virada; as outras esperam a vez. now: o jogador pediu (toque no cartão, entrega da 10), sem espera.
 * page: só aquela página (a do gesto que o jogador acabou de fazer); se ela não estiver por ler, nada abre.
 * Pode ser chamada a cada commit: se não houver página, ou se a desta rodada já saiu, não faz nada. Devolve promessa de boolean.
 */
export function newPageMoment(ctx, { now = false, page: wanted = '' } = {}) {
  if (showing && !(now && waiting)) return showing;
  if (!has(ctx, 'nextPage', 'keepPage')) return Promise.resolve(false);
  const state = ctx.state;
  // Sozinha, a tela oferece cada página uma vez; a pedido do jogador, vale a mais importante das que estão por ler.
  const pick = () => (wanted ? list(ask(ctx, 'notebook')?.pages).find((p) => p.id === wanted && p.found && !p.read) ?? null
    : now ? ask(ctx, 'nextPage') : ask(ctx, 'nextPage', [...seen(state)]));
  if (!pick() || (!now && beatOf(state) === lastBeat)) return Promise.resolve(false);
  if (waiting) waiting.cancelled = true;      // o jogador pediu agora: quem esperava a tela livre desiste
  const token = now ? null : { cancelled: false };
  waiting = token;
  const run = (async () => {
    if (token) {
      // Espera a tela ficar livre e continuar livre por um instante: nada de abrir no vão entre duas folhas.
      await sleep(calm() ? 200 : 650);
      for (let i = 0, free = 0; free < 2; i++) { if (token.cancelled || i > 600 || ctx.state !== state) return false; free = busy(ctx) ? 0 : free + 1; await sleep(300); }
      if (token.cancelled || busy(ctx)) return false;
      waiting = null;
    }
    if (ctx.state !== state) return false;
    const page = pick();
    if (!page) return false;
    lastBeat = beatOf(state);
    seen(state).add(page.id);
    cue('page');
    return readPage(ctx, page, { moment: true });
  })().catch((err) => { console.error(err); return false; }).finally(() => { if (showing === run) showing = null; if (waiting === token) waiting = null; });
  showing = run;
  return run;
}

// ---------- tela inteira (contrato 6.3), para quem quiser a Memória como aba ----------
export default {
  id: 'legacy', label: 'Memória', icon: 'book-heart', panel: 'full',
  mount(root, ctx) {
    const b = board(ctx, ask(ctx, 'legacyInfo')?.pages.unread > 0 ? 'caderno' : 'tempo');
    const body = h('div', { class: 'lg-body' });
    const box = h('div', { class: 'stack lg-screen' }, b.bar, body);
    root.append(box);
    const refresh = () => { try { body.replaceChildren(b.draw(refresh, box)); } catch (err) { console.error(err); body.replaceChildren(emptyState('triangle-alert', 'Esta parte não abriu', 'Tente de novo depois da próxima rodada.')); } };
    refresh();
    return { update: refresh, unmount() {} };
  },
};
