// Imprensa: banca (jornais, rádio, TV, vídeos, veículos), repercussão do jogo, coletiva, boatos e transmissão (contrato v1.6, seção 19).
// Cada peça devolve um elemento pronto, ou null quando a simulação ainda não tem aquilo. Textos, números e regras vêm de ctx.sim;
// aqui ficam só a cara de cada veículo e os desenhos.
import { h, s, icon, duo, moneyFull, openSheet, confirmDialog, toast, clubBadge, posBadge, ovrBadge, onColor, emptyState, has, ask, run } from '../kit.js';
import { audio } from '../../audio/index.js';
import { nickOf, clubName, openPlayer } from './squad.js';
import { face } from '../portrait.js';
import { lookOfPlayer } from '../face-look.js';
import { assistantGate } from './tutor.js';

// ---------- miudezas ----------
const hash = (t) => { let x = 2166136261; for (const c of String(t)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x ^ (x >>> 13)) >>> 0; };
const pick = (list, seed) => list[hash(seed) % list.length];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Number(v) || 0));
const list = (v) => (Array.isArray(v) ? v : []);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lookup = (table, text, fallback) => (table.find(([re]) => re.test(text)) || [0, ...fallback]).slice(1);
/** Aviso para o som: 'paper', 'radio', 'tv', 'video', e na coletiva 'mic', 'question', 'flash', 'murmur' (js/audio/press.js). */
const cue = (kind, more) => { try { audio.cue({ type: 'press', kind, ...more }); } catch { /* sem som */ } };
const tile = (ic, color, cls = '') => h('span', { class: ['tile', cls], style: { '--tile': color } }, icon(ic, cls.includes('lg') ? 27 : cls.includes('sm') ? 16 : 20));
const head = (ic, title, color, end) => h('div', { class: 'gh' }, tile(ic, color, 'tile--sm'), h('strong', null, title), end && h('span', { class: 'gh__e' }, end));
const sentences = (t) => String(t || '').match(/[^.!?…]+(?:[.!?…]+["”']?|$)\s*/g)?.map((x) => x.trim()).filter(Boolean) || [];
const roundKey = (ctx) => [ctx.state.club.name, ctx.state.season.number, ctx.state.season.round].join('|');

const minus = (t) => String(t).replace(/(^|[\s(:])-(?=[\dR])/g, '$1−');
/** Efeitos em etiquetas. Em pressão, risco, multa e ânimo do adversário, subir é ruim. */
function fx(items) {
  if (!list(items).length) return null;
  return h('div', { class: 'cluster fx' }, items.map((t) => {
    const up = /\+\s?[\dR]|\b(sobe|cresce|melhora)\b/i.test(t), down = /[−-]\s?[\dR]|\b(cai|perde|piora|menos)\b/i.test(t);
    const flip = /press[ãa]o|tens[ãa]o|risco|multa|custo|atrito|pedida|advers[áa]rio|rival/i.test(t);
    const good = up === down ? null : up !== flip;
    return h('span', { class: ['pill', good != null && (good ? 'pill--good' : 'pill--bad')] }, good != null && icon(up ? 'trending-up' : 'trending-down', 13), minus(t));
  }));
}
const verdict = (r) => h('div', { class: 'bubble pr-verdict', role: 'status' }, h('p', null, r.text || 'Recado dado.'), fx(r.effects));

/** Folha que se redesenha no mesmo lugar. draw(refresh, sheet) devolve o conteúdo; leave() roda antes de cada redesenho e ao fechar. */
function leaf({ title, draw, bar, onClose }) {
  const exits = [];
  const leave = () => { for (const fn of exits.splice(0)) fn(); };
  const sheet = openSheet({ title, content: null, onClose: () => { leave(); if (onClose) onClose(); } });
  sheet.el.classList.add('pr-sheet');
  if (bar) sheet.el.insertBefore(bar, sheet.body);
  const refresh = (top = sheet.body.scrollTop) => {
    leave();
    const active = document.activeElement, key = active && sheet.el.contains(active) && active.dataset.k;
    try { sheet.setContent(draw(refresh, sheet, (fn) => exits.push(fn))); } catch (err) {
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

// ---------- veículos ----------
const KIND = { jornal: ['newspaper', 'Jornal'], radio: ['radio', 'Rádio'], tv: ['tv', 'TV'], portal: ['globe', 'Portal'], canal: ['circle-play', 'Canal de vídeo'] };
const TONE = { serio: ['scale', 'Sério', '#4f7fa8'], popular: ['megaphone', 'Popular', '#dc4636'], corneta: ['drama', 'Corneteiro', '#a24fd6'], 'chapa-branca': ['badge-check', 'Chapa-branca', '#2a9d8a'] };
const STORY = {
  manchete: ['newspaper', 'Manchete'], cronica: ['pen-line', 'Crônica'], notas: ['star', 'Notas do jogo'], opiniao: ['message-square-quote', 'Opinião'],
  boato: ['ear', 'Boato'], bastidor: ['door-open', 'Bastidor'], entrevista: ['mic', 'Entrevista'], video: ['circle-play', 'Vídeo'],
};
const storyLook = (st) => STORY[st.kind] || ['newspaper', 'Notícia'];
/** Duas tintas por tom, com três variações para dois veículos do mesmo tom não saírem iguais. */
const PAINT = {
  serio: [['#17324d', '#b08a2e'], ['#5c1f2c', '#b08a2e'], ['#1d493b', '#a8842c']],
  popular: [['#d3151f', '#ffd91a'], ['#0b57c9', '#ffd91a'], ['#d9560a', '#ffe94a']],
  corneta: [['#54209c', '#ffe433'], ['#0f6e4a', '#ffe433'], ['#a3155a', '#a9ff4d']],
};
/** Lema do cabeçalho quando a simulação não manda um. */
const MOTTO = {
  serio: ['Primeiro o fato, depois o palpite', 'Quem lê, discute melhor'], popular: ['Lido em pé, no balcão da padaria', 'Mais barato que o cafezinho'],
  corneta: ['Elogio aqui é erro de digitação', 'A gente avisou na rodada passada'], 'chapa-branca': ['Do lado do clube, chova ou faça gol', 'Só notícia boa, até segunda ordem'],
};
const toneOf = (o) => (TONE[o.tone] ? o.tone : 'serio');
/** Variáveis de cor do veículo. O chapa-branca se veste com as cores do clube. */
function paint(ctx, o) {
  const [a, b] = toneOf(o) === 'chapa-branca' ? [ctx.state.club.colors.primary, '#d9a62b'] : pick(PAINT[toneOf(o)], o.id + o.name);
  return { '--a': a, '--b': b, '--on-a': onColor(a), '--on-b': onColor(b) };
}
const GENERIC = /^(o|a|os|as|do|da|de|dos|das|e|no|na|r[áa]dio|tv|rede|canal|portal|jornal|folha|di[áa]rio|gazeta|correio|am|fm)$/i;
const initials = (name) => { const w = String(name).replace(/[^\p{L}\d\s]/gu, ' ').split(/\s+/).filter(Boolean), good = w.filter((x) => !GENERIC.test(x)); return ((good.length ? good : w).slice(0, 2).map((x) => x[0]).join('') || '?').toUpperCase(); };
/** Selo do veículo: a forma diz o que ele é (papel, rádio, tela, site, canal) e a cor diz qual é. */
function outletMark(ctx, o, cls = '') {
  return h('span', { class: ['pr-mark', 'pr-mark--' + o.kind, 'pr-t--' + toneOf(o), cls], style: paint(ctx, o), 'aria-hidden': 'true' }, h('b', null, initials(o.name)), h('i', null, icon((KIND[o.kind] || KIND.jornal)[0], 11)));
}

const outletsOf = (ctx) => list(ask(ctx, 'pressInfo')?.outlets);
const feedOf = (ctx, options = {}) => list(ask(ctx, 'pressFeed', { limit: 40, ...options }));
/** Veículo de uma matéria. Depois de subir ou cair, o veículo pode ter saído da lista: sobra o nome. */
const outletOf = (ctx, st, outlets = outletsOf(ctx)) => outlets.find((o) => o.id === st.outletId) || list(ctx.state.press?.outlets).find((o) => o.id === st.outletId)
  || { id: st.outletId || 'x', name: st.outletName || 'Imprensa', kind: st.outletKind || 'jornal', tone: 'serio', reach: 0.4, stance: 0, persona: null };
/** Linha fina: a da simulação ou o começo do texto, em frases inteiras. */
const deckOf = (st) => { if (st.deck) return st.deck; const [a = '', b] = sentences(st.text); return b && a.length + b.length < 135 ? `${a} ${b}` : a; };
/** Degrau do corpo da manchete, pelo tamanho do título. */
const step = (t) => { const n = String(t).length; return n < 26 ? 'xl' : n < 44 ? 'l' : n < 66 ? 'm' : 's'; };

// ---------- rostos ----------
const SKIN = [['#f3cda8', '#dca67b'], ['#e0a878', '#c28654'], ['#b97a4e', '#98603a'], ['#8a5535', '#6b3f26'], ['#5f3a26', '#442819']];
const HAIR = ['#1d1613', '#1d1613', '#2c1c14', '#4a2f1d', '#7a5330', '#a9a9ae'];
const FRONT = [
  'M29 43C25 19 43 13 54 15C69 16 75 28 71 43C69 34 66 30 60 29C50 31 38 28 34 32C31 35 30 39 29 43Z',                 // curto
  'M30 39C28 22 41 17 50 17C60 17 72 22 70 39C67 30 60 26 50 26C40 26 33 30 30 39Z',                                 // raspado
  'M29 42C22 40 23 30 28 28C26 19 36 14 41 16C45 9 57 9 60 15C67 12 75 20 73 27C78 31 77 40 71 42C70 34 64 29 50 29C36 29 30 34 29 42Z', // cacheado
  'M29 47C26 39 28 33 32 30C32 37 31 42 31 48ZM71 47C74 39 72 33 68 30C68 37 69 42 69 48Z',                          // careca com lateral
  'M31 38C30 28 35 25 39 24C38 9 62 6 67 21C70 26 71 32 69 38C67 31 62 27 50 27C40 27 34 31 31 38Z',                 // topete
];
const LONG = 'M29 45C24 17 44 12 52 15C71 12 77 31 71 47C70 37 64 30 54 26C47 33 36 34 33 39C31 41 30 43 29 45Z';
const NOT_FEM = /^(zeca|juca|tuca|cuca|chica|batista|costa|joca|nica|bira|lula)$/i;
/** Traços fixos por pessoa. O papel dela põe o acessório: fone, microfone, corneta, boné. */
function lookOf(who = {}, seed) {
  const id = seed || (who.name || '') + (who.role || ''), role = String(who.role || ''), first = String(who.name || '').split(' ')[0];
  const fem = /(^|\s)(dona|\S*(dora|tora))(\s|$)/i.test(role) || (who.name ? /a$/i.test(first) && !NOT_FEM.test(first) : /rep[óo]rter/i.test(role)), n = hash(id + 'v');
  return {
    skin: SKIN[n % 5], hair: HAIR[(n >>> 4) % (who.name ? HAIR.length : HAIR.length - 1)], fem, front: fem ? LONG : FRONT[(n >>> 7) % FRONT.length], tail: fem && (n >>> 10) % 2 === 0,
    beard: fem ? 0 : [0, 0, 1, 2, 3][(n >>> 12) % 5], glasses: !!(who.name || who.role) && (n >>> 15) % 4 === 0,
    headset: /[âa]ncora|narrador|locutor|microfone|radialista/i.test(role),
    part: /cornet/i.test(role) ? 'corneta' : /[âa]ncora|narrador|locutor/i.test(role) ? 'host' : /rep[óo]rter|campo|beira/i.test(role) ? 'field' : /ex-|coment|craque/i.test(role) ? 'ex' : /dono|canal|torced|youtub|influ/i.test(role) ? 'fan' : 'host',
  };
}
const DARK = '#1a1210';
const line = (d, w = 2.6, c = DARK) => s('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const eyes = (ry = 3.1) => [42, 58].map((x) => s('ellipse', { cx: x, cy: 45, rx: 2.5, ry, fill: DARK }));
const mouthO = (rx, ry, cy = 61) => [s('ellipse', { cx: 50, cy, rx, ry, fill: '#5a1614' }), s('ellipse', { cx: 50, cy: cy + ry * 0.55, rx: rx * 0.6, ry: ry * 0.38, fill: '#e0605c' })];
/** Expressões em poucos traços. */
const EXPR = {
  calm: () => [line('M37 38.5Q42 36 46 38M54 38Q58 36 63 38.5'), eyes(), line('M43 60Q50 63.5 57 60')],
  smile: () => [line('M37 38Q42 35 46 37.5M54 37.5Q58 35 63 38'), eyes(), s('path', { d: 'M41 57Q50 69 59 57Z', fill: '#fff', stroke: DARK, 'stroke-width': 1.8, 'stroke-linejoin': 'round' })],
  cheer: () => [line('M36 37Q41 32 46 36M54 36Q59 32 64 37'), line('M38 46Q42 41 46 46M54 46Q58 41 62 46'), mouthO(9, 7.5, 61), s('path', { d: 'M42.5 57.4Q50 54 57.5 57.4L56 59.6H44Z', fill: '#fff' })],
  shout: () => [line('M36 36L46 40.5M64 36L54 40.5', 3.2), eyes(3.6), mouthO(8, 8.5, 62), s('path', { d: 'M44 56.5h12v2.6H44z', fill: '#fff' })],
  shock: () => [line('M35 31Q41 26 46 30M54 30Q59 26 65 31', 3), [41, 59].map((x) => [s('circle', { cx: x, cy: 43, r: 7.4, fill: '#fff', stroke: DARK, 'stroke-width': 1.8 }), s('circle', { cx: x, cy: 43, r: 2.3, fill: DARK })]), mouthO(6.5, 9.5, 62)],
  sad: () => [line('M36 39.5L46 36M64 39.5L54 36'), eyes(2.6), line('M42 64Q50 56 58 64'), s('path', { d: 'M61 50q4 6 0 8q-4-2 0-8z', fill: '#8fd3ff' })],
  angry: () => [line('M35 35.5L47 41M65 35.5L53 41', 3.4), eyes(2.8), s('path', { d: 'M41 58h18v6.5H41z', fill: '#fff', stroke: DARK, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }), line('M47 58v6M53 58v6', 1.3)],
  smug: () => [line('M36 37Q41 36 46 39M54 35Q59 32 64 36'), [42, 58].map((x) => [s('ellipse', { cx: x, cy: 45.5, rx: 3.4, ry: 2.8, fill: DARK }), line(`M${x - 4} 43.5h8`, 2.4)]), line('M43 61.5Q53 64 59 57')],
  cry: () => [line('M36 40L46 35.5M64 40L54 35.5'), line('M38 45Q42 49 46 45M54 45Q58 49 62 45'), s('path', { d: 'M39 48h6v18h-6zM55 48h6v18h-6z', fill: '#8fd3ff', opacity: 0.85 }), mouthO(8, 6.5, 63)],
};
/** Cara da pessoa num quadro de 100 por 110. o: { expr, kit: { primary, secondary }, suit, gear, arms, cap, flag }. */
function bust(L, o = {}) {
  const kit = o.kit || { primary: '#4d6472', secondary: '#dfe7ec' }, [skin, shade] = L.skin, gear = o.gear ?? L.part;
  const body = 'M6 112C7 88 24 80 39 76L50 82L61 76C76 80 93 88 94 112Z';
  return s('g', { class: 'pr-face' },
    L.fem && s('path', { d: 'M27 42C20 12 80 12 73 42C76 60 79 72 73 84H27C21 72 24 60 27 42Z', fill: L.hair }),
    L.tail && s('path', { d: 'M70 27C90 28 91 56 80 76C79 62 80 48 69 42Z', fill: L.hair }),
    o.arms && [s('path', { d: 'M20 96C6 78 4 52 8 26M80 96C94 78 96 52 92 26', fill: 'none', stroke: kit.primary, 'stroke-width': 15, 'stroke-linecap': 'round' }), s('path', { d: 'M8.5 38L8 22M91.5 38L92 22', fill: 'none', stroke: skin, 'stroke-width': 12, 'stroke-linecap': 'round' }), s('circle', { cx: 8, cy: 17, r: 8, fill: skin }), s('circle', { cx: 92, cy: 17, r: 8, fill: skin })],
    s('path', { d: body, fill: o.suit ? o.suit : kit.primary }),
    o.suit ? [s('path', { d: 'M39 76L50 84L61 76L57 112H43Z', fill: '#f4f6f8' }), s('path', { d: 'M47 84h6l2 28h-10z', fill: kit.primary }), s('path', { d: 'M39 76L30 88L43 108ZM61 76L70 88L57 108Z', fill: 'rgba(255,255,255,.16)' })]
      : [s('path', { d: 'M58 77L74 82L58 112H34Z', fill: kit.secondary, opacity: 0.92 }), line('M38 77Q50 90 62 77', 3.4, kit.secondary)],
    s('path', { d: 'M41 60h18v16q-9 9-18 0z', fill: shade }),
    s('ellipse', { cx: 29.5, cy: 46, rx: 4, ry: 5.5, fill: shade }), s('ellipse', { cx: 70.5, cy: 46, rx: 4, ry: 5.5, fill: shade }),
    s('path', { d: 'M30 40C30 18 70 18 70 40C70 58 63 73 50 73C37 73 30 58 30 40Z', fill: skin }),
    L.beard === 1 && s('path', { d: 'M31 48C32 66 40 75 50 75C60 75 68 66 69 48C66 56 60 55.5 50 55.5C40 55.5 34 56 31 48Z', fill: L.hair }),
    L.beard === 3 && s('path', { d: 'M42 66Q50 63 58 66Q56 75 50 75Q44 75 42 66Z', fill: L.hair }),
    s('path', { d: L.front, fill: L.hair }),
    line('M50 47Q53 52 49 53', 1.8, shade),
    (EXPR[o.expr] || EXPR.calm)(),
    (L.beard === 2 || gear === 'corneta') && !L.fem && s('path', { d: 'M38 57Q44 51 50 55Q56 51 62 57Q55 58.5 50 57Q45 58.5 38 57Z', fill: L.hair }),
    L.glasses && o.expr !== 'shock' && s('g', { fill: 'rgba(200,230,255,.28)', stroke: '#23313a', 'stroke-width': 2 }, s('rect', { x: 34.5, y: 39.5, width: 13, height: 11, rx: 4 }), s('rect', { x: 52.5, y: 39.5, width: 13, height: 11, rx: 4 }), s('path', { d: 'M47.5 44h5' })),
    (o.cap || gear === 'fan') && s('g', null, s('path', { d: 'M28 35C27 10 73 10 72 35C58 29 42 29 28 35Z', fill: kit.primary }), s('path', { d: 'M27 35C42 26 62 27 86 37C70 35 44 33 27 38Z', fill: kit.secondary }), s('circle', { cx: 50, cy: 21, r: 4, fill: kit.secondary })),
    (gear === 'host' ? L.headset : o.gear == null && L.headset && gear !== 'corneta') && !o.suit && s('g', null, s('path', { d: 'M28 42C25 8 75 8 72 42', fill: 'none', stroke: '#1c252b', 'stroke-width': 4 }), s('rect', { x: 22, y: 38, width: 9, height: 16, rx: 4.5, fill: '#1c252b' }), s('rect', { x: 69, y: 38, width: 9, height: 16, rx: 4.5, fill: '#1c252b' }), line('M26 53Q28 66 41 65', 2.2, '#1c252b'), s('circle', { cx: 42, cy: 65, r: 3.2, fill: '#1c252b' })),
    gear === 'field' && s('g', null, s('path', { d: 'M70 110L64 82', stroke: '#20282e', 'stroke-width': 6, 'stroke-linecap': 'round' }), s('circle', { cx: 63, cy: 78, r: 7, fill: '#39434a' }), s('rect', { x: 60, y: 88, width: 15, height: 11, rx: 2, fill: o.flag || kit.secondary, stroke: '#fff', 'stroke-width': 1 }), s('circle', { cx: 71, cy: 108, r: 7, fill: skin })),
    gear === 'corneta' && s('g', { stroke: '#8a5c07', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, s('path', { d: 'M46 90L22 95L4 84V108L22 99L46 94Z', fill: '#f5bd35' }), s('ellipse', { cx: 5, cy: 96, rx: 4, ry: 12.5, fill: '#c98a12' }), s('circle', { cx: 46, cy: 94, r: 6.5, fill: skin, stroke: 'none' })));
}
/** Rosto num círculo colorido. */
function avatar(who, { size = 44, expr = 'calm', color = '#4d6472', kit, seed, suit, cap, flag, cls } = {}) {
  return h('span', { class: ['pr-av', cls], style: { '--c': color, width: size + 'px', height: size + 'px' }, 'aria-hidden': 'true' },
    s('svg', { viewBox: '4 6 92 92', width: size, height: size }, bust(lookOf(who, seed), { expr, kit: kit || { primary: color, secondary: '#ffffff' }, suit, cap, flag })));
}
/** Expressão das matérias → expressão do retrato (MOODS de face-art.js). */
const MOOD_OF = { calm: 'neutral', smile: 'happy', cheer: 'elated', shout: 'angry', shock: 'wary', sad: 'sad', angry: 'angry', smug: 'wary', cry: 'sad' };
/** O jogador é a mesma pessoa do campo: o retrato de portrait.js. Sem ele (?rostos=0), o desenho de antes. */
const playerFace = (ctx, p, expr, size = 48, color = 'rgba(255,255,255,.2)') => face(p, { size, mood: MOOD_OF[expr] || 'neutral' }) || avatar({}, { size, expr, color, kit: ctx.state.club.colors, seed: 'p' + p.id });
/** Na foto da matéria o traço é o da imprensa, mas a pele, o cabelo e a barba são os do jogador. */
function pressLook(p) {
  const L = lookOfPlayer(p), i = [0, 1, 2, 3, 4, 0][['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'].indexOf(L.skin)] ?? 2;
  const front = { short: FRONT[0], buzz: FRONT[1], braids: FRONT[1], curly: FRONT[2], afro: FRONT[2], dreads: FRONT[2], bald: FRONT[3], receding: FRONT[3], quiff: FRONT[4], mohawk: FRONT[4], side: FRONT[4], bun: FRONT[1], long: LONG, cap: FRONT[1] }[L.style] || FRONT[0];
  return { skin: SKIN[i], hair: L.bleach || L.hair, fem: false, front, tail: false, beard: [0, 0, 1, 3, 2][L.beard] || 0, glasses: false, headset: false, part: '' };
}

// ---------- foto da matéria ----------
/** O que a foto mostra: pelo assunto da matéria e, na falta dele, pelo título. */
const SCENES = [
  [/juiz|[áa]rbitr|ap[ií]to|p[êe]nalti|expuls|cart[ãa]o|referee|\bvar\b|tribunal/i, 'referee'], [/torcida|arquibancada|organizad|sinalizador|mosaico|crowd|fans|p[úu]blico/i, 'stands'],
  [/sal[áa]rio|caixa|d[ií]vida|patroc|cofre|milh|dinheiro|money|finance|sponsor|cota/i, 'money'], [/treinador|t[ée]cnico|professor|prancheta|demiss|coach|comando|cargo/i, 'coach'],
  [/obra|est[áa]dio|reforma|stadium|constru/i, 'works'], [/cl[áa]ssico|rival|derby/i, 'rivals'], [/sil[êe]ncio|port[ãa]o fechado|silence/i, 'silence'],
];
function sceneOf(st) {
  const a = st.about || {};
  if (a.topic) { const t = lookup(SCENES, a.topic, [''])[0]; if (t) return t; }
  if (a.playerId) return 'player';
  return lookup(SCENES, st.title + ' ' + (a.topic || ''), ['player'])[0];
}
function photo(ctx, st, cls = '') {
  const W = 320, H = 200, seed = st.id + st.title, mood = Number(st.mood) || 0, scene = sceneOf(st), colors = ctx.state.club.colors, { primary: c1, secondary: c2 } = colors;
  const rival = st.about?.teamId && ctx.sim.teamById(ctx.state, st.about.teamId), rc = (rival && !rival.isPlayer && rival.colors) || { primary: '#c33a30', secondary: '#ffffff' };
  const p = st.about?.playerId && ctx.sim.playerById(ctx.state, st.about.playerId), L = p ? pressLook(p) : lookOf({}, 'p' + seed), id = 'pf' + hash(seed).toString(36) + Math.random().toString(36).slice(2, 6);
  const expr = mood >= 2 ? 'cheer' : mood === 1 ? 'smile' : mood === 0 ? 'calm' : mood === -1 ? 'sad' : 'cry';
  const place = (x, y, k, flip) => `translate(${x} ${y}) scale(${flip ? -k : k} ${k})`;
  const crowd = (y0, rows, r = 4.6) => Array.from({ length: rows }, (_, j) => Array.from({ length: 27 }, (_, i) => { const k = (i * 7 + j * 13 + (hash(seed) % 9)) % 11; return s('circle', { cx: i * 12.4 + (j % 2) * 6, cy: y0 + j * 11 + (i % 3), r, fill: k < 5 ? c1 : k < 8 ? c2 : k < 10 ? '#e6c8a4' : '#7d5238' }); }));
  const field = (y) => [s('path', { d: `M0 ${y}H320V200H0Z`, fill: '#3f9152' }), [0, 2, 4].map((i) => s('path', { d: `M${i * 64} ${y}h64v${200 - y}h-64z`, fill: '#fff', opacity: 0.07 })), line(`M0 ${y}H320`, 2, 'rgba(255,255,255,.7)')];
  const ball = (x, y, r) => s('g', null, s('circle', { cx: x, cy: y, r, fill: '#fff', stroke: '#1c252b', 'stroke-width': 1.6 }), s('path', { d: `M${x} ${y - r * 0.42}l${r * 0.4} ${r * 0.3}l${-r * 0.15} ${r * 0.47}h${-r * 0.5}l${-r * 0.15} ${-r * 0.47}z`, fill: '#1c252b' }), line(`M${x} ${y - r * 0.42}V${y - r}M${x + r * 0.4} ${y - r * 0.12}L${x + r * 0.95} ${y - r * 0.3}M${x - r * 0.4} ${y - r * 0.12}L${x - r * 0.95} ${y - r * 0.3}M${x + r * 0.25} ${y + r * 0.35}L${x + r * 0.58} ${y + r * 0.8}M${x - r * 0.25} ${y + r * 0.35}L${x - r * 0.58} ${y + r * 0.8}`, 1.4, '#1c252b'));
  const sky = mood < 0 ? ['#53606e', '#98a3ad'] : ['#6db8e4', '#dcefdc'];
  const rain = mood < 0 && s('path', { d: Array.from({ length: 34 }, (_, i) => `M${(i * 53) % 330} ${(i * 37) % 190}l-5 15`).join(''), stroke: '#e6f1f8', 'stroke-width': 1.6, opacity: 0.55, fill: 'none' });
  const confetti = mood > 0 && Array.from({ length: 26 }, (_, i) => s('rect', { x: (i * 67) % 318, y: (i * 41) % 150, width: 5, height: 8, fill: [c1, c2, '#fff', '#ffd23f'][i % 4], transform: `rotate(${i * 40} ${(i * 67) % 318} ${(i * 41) % 150})` }));
  const net = s('path', { d: Array.from({ length: 12 }, (_, i) => `M${i * 16} 30V160M0 ${30 + i * 12}H180`).join(''), stroke: '#fff', 'stroke-width': 1.2, opacity: 0.55, fill: 'none' });
  const art = {
    player: () => [crowd(26, 7), field(108), mood > 0 ? net : null, confetti, mood === 0 && ball(66, 158, 24), s('g', { transform: place(mood > 0 ? 92 : 108, mood > 0 ? 14 : 22, 1.74) }, bust(L, { expr, kit: colors, gear: '', arms: mood >= 1 })), rain, mood > 1 && ball(272, 62, 20)],
    rivals: () => [crowd(20, 8), field(120), s('g', { transform: place(4, 26, 1.62) }, bust(L, { expr: mood < 0 ? 'angry' : 'shout', kit: colors, gear: '' })), s('g', { transform: place(316, 26, 1.62, true) }, bust(lookOf({}, 'r' + seed), { expr: 'angry', kit: rc, gear: '' })), s('path', { d: 'M166 34L150 92H164L154 146L182 78H166L176 34Z', fill: '#ffd91a', stroke: '#1c252b', 'stroke-width': 3, 'stroke-linejoin': 'round' })],
    referee: () => [crowd(26, 7), field(108), s('g', { transform: place(64, 22, 1.76) }, bust(lookOf({}, 'ref' + seed), { expr: 'angry', kit: { primary: '#f2d21f', secondary: '#1c252b' }, gear: '' })), s('path', { d: 'M232 200C262 168 262 128 252 84', stroke: '#f2d21f', 'stroke-width': 27, 'stroke-linecap': 'round', fill: 'none' }), s('circle', { cx: 251, cy: 72, r: 16, fill: '#b97a4e' }), s('rect', { x: 230, y: 14, width: 40, height: 56, rx: 4, fill: mood < 0 ? '#e3262a' : '#ffd91a', stroke: '#fff', 'stroke-width': 2.5, transform: 'rotate(8 250 42)' })],
    stands: () => [s('path', { d: 'M0 40H320V200H0Z', fill: '#26323a' }), crowd(66, 13, 5.2), s('g', { transform: mood < 0 ? 'rotate(180 160 62)' : null }, s('path', { d: 'M46 40Q160 26 274 40V84Q160 70 46 84Z', fill: c2, stroke: '#fff', 'stroke-width': 1.5 }), s('text', { x: 160, y: 68, 'text-anchor': 'middle', 'font-size': 29, 'font-weight': 900, fill: onColor(c2), class: 'pr-photo__t' }, ctx.state.club.short)), mood > 0 && [40, 280].map((x) => s('g', null, s('circle', { cx: x, cy: 96, r: 26, fill: '#ff6a3c', opacity: 0.45 }), s('circle', { cx: x, cy: 96, r: 8, fill: '#ffe27a' }))), confetti, rain],
    money: () => [s('path', { d: 'M0 0H320V200H0Z', fill: mood < 0 ? '#4a3038' : '#1f5a45' }), s('g', { transform: 'rotate(-10 120 90)' }, [0, 1, 2].map((i) => s('g', { transform: `translate(${i * 13} ${i * -12})` }, s('rect', { x: 36, y: 66, width: 152, height: 78, rx: 6, fill: '#8fd39a', stroke: '#2b6b3d', 'stroke-width': 3 }), s('circle', { cx: 112, cy: 105, r: 22, fill: '#c9efcf', stroke: '#2b6b3d', 'stroke-width': 2.5 }), s('text', { x: 112, y: 113, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 900, fill: '#2b6b3d', class: 'pr-photo__t' }, 'R$')))),
      [0, 1, 2, 3, 4].map((i) => s('g', null, s('ellipse', { cx: 254, cy: 176 - i * (mood < 0 ? 5 : 15), rx: 32, ry: 10, fill: '#f3b929', stroke: '#8a5c07', 'stroke-width': 2 }))), s('path', { d: mood < 0 ? 'M216 42L268 92M268 92V62M268 92H238' : 'M216 108L268 50M268 50V80M268 50H238', stroke: mood < 0 ? '#ff6a5e' : '#b7ff8a', 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' })],
    coach: () => [s('path', { d: 'M0 0H320V200H0Z', fill: mood < 0 ? '#58343a' : '#2d4a5c' }), Array.from({ length: 15 }, (_, i) => s('text', { x: (i % 5) * 68 + (Math.floor(i / 5) % 2) * 24, y: 34 + Math.floor(i / 5) * 48, 'font-size': 19, 'font-weight': 900, fill: '#fff', opacity: 0.14, class: 'pr-photo__t' }, ctx.state.club.short)),
      s('g', { transform: place(74, 20, 1.78) }, bust(lookOf({}, 'coach' + ctx.state.club.name), { expr: mood >= 1 ? 'smug' : mood === 0 ? 'calm' : mood === -1 ? 'sad' : 'shock', kit: colors, suit: '#26313b', gear: '' })), mood < 0 && [30, 282].map((x, i) => s('path', { d: `M${x} 200c-34-26-22-60-8-80c2 16 10 18 14 10c6-16-2-30 4-46c26 22 40 58 26 88c-4 14-14 22-36 28z`, fill: i ? '#ff8a2b' : '#ff6a2b' })), mood < 0 && [34, 288].map((x) => s('path', { d: `M${x} 200c-16-16-12-34-2-48c4 10 8 8 10 0c12 14 16 34 4 48z`, fill: '#ffd84a' }))],
    works: () => [field(150), s('path', { d: 'M20 158V92L52 78H226L258 92V158Z', fill: '#c9d2d8' }), s('path', { d: 'M34 146V104H244V146Z', fill: c1 }), Array.from({ length: 9 }, (_, i) => s('path', { d: `M${44 + i * 23} 104v42`, stroke: c2, 'stroke-width': 4 })), s('path', { d: 'M276 158V26M276 34H170M276 34L300 52M276 26L196 34M196 34V70', stroke: '#f0a31c', 'stroke-width': 6, 'stroke-linejoin': 'round', fill: 'none' }), s('rect', { x: 184, y: 70, width: 25, height: 16, fill: '#8a4f2b' }), rain],
    silence: () => [s('path', { d: 'M0 0H320V200H0Z', fill: '#39454d' }), s('path', { d: 'M96 34H224V200H96Z', fill: '#7d8b95' }), s('path', { d: 'M160 34V200M108 48H148V186H108ZM172 48H212V186H172Z', stroke: '#4d5961', 'stroke-width': 4, fill: 'none' }), s('path', { d: 'M126 106V92a34 34 0 0 1 68 0v14', stroke: '#dfe6ea', 'stroke-width': 11, fill: 'none' }), s('rect', { x: 114, y: 104, width: 92, height: 68, rx: 11, fill: '#f0b631', stroke: '#8a5c07', 'stroke-width': 3 }), s('circle', { cx: 160, cy: 132, r: 9, fill: '#3b2a05' }), s('path', { d: 'M156 134h8l4 22h-16z', fill: '#3b2a05' })],
  };
  return h('span', { class: ['pr-photo', cls], 'aria-hidden': 'true' }, s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice' },
    s('defs', null, s('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': sky[0] }), s('stop', { offset: 0.6, 'stop-color': sky[1] }))),
    s('path', { d: 'M0 0H320V200H0Z', fill: `url(#${id})` }), (art[scene] || art.player)(), cls.includes('scrawl') && scrawl(mood, seed)));
}
/** Rabisco de caneta do jornal corneteiro por cima da foto. */
function scrawl(mood, seed) {
  const red = (d, w = 5) => s('path', { d, fill: 'none', stroke: '#ff2a2a', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  return s('g', { class: 'pr-scrawl' }, mood > 0 ? [red('M146 44L140 8L164 26L180 2L196 26L222 10L214 46'), red('M270 116q12-20 26-8q10 12-10 24v10M287 154v3', 6)]
    : [s('circle', { cx: 195, cy: 112, r: 13, fill: '#ff2a2a' }), hash(seed) % 2 ? red('M128 76C120 20 262 14 266 82C268 156 146 166 128 92') : red('M160 34L196 -6L236 34ZM172 22q24-10 50 0'), red('M54 36Q86 32 112 62M112 62L108 42M112 62L92 58', 6)]);
}

// ---------- primeira página ----------
const when = (st) => st.when || (st.round != null ? `Rodada ${st.round}` : '');
const motto = (o) => o.motto || pick(MOTTO[toneOf(o)], o.name);
/** Jornal de bairro: pouco alcance, papel de xerox. */
const tiny = (o) => (o.kind === 'jornal' && Number(o.reach) < 0.2);
const skin = (o) => [`pr-t--${toneOf(o)}`, `pr-k--${o.kind}`, tiny(o) && 'pr-xerox'];
const sticker = (st) => { const t = st.hot ? 'Bomba!' : { boato: 'Será?', entrevista: 'Exclusivo', notas: 'Notas' }[st.kind]; return t && h('b', { class: 'pr-splash' }, h('i', null, t)); };
const slug = (name) => String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(portal|canal)\s+/, '').replace(/[^a-z0-9]+/g, '') + '.bola';

function masthead(ctx, o, st) {
  if (o.kind === 'portal') return h('span', { class: 'pr-site' }, h('span', { class: 'pr-site__bar' }, h('i'), h('i'), h('i'), h('span', null, icon('lock', 10), slug(o.name))), h('span', { class: 'pr-site__top' }, h('strong', null, o.name), h('span', null, when(st))));
  return h('span', { class: 'pr-mast' }, h('span', { class: 'pr-mast__meta' }, h('span', null, when(st)), h('span', null, tiny(o) ? 'Pegue um e passe adiante' : motto(o))),
    h('strong', { class: ['pr-mast__n', o.name.length > (toneOf(o) === 'chapa-branca' ? 14 : 17) && 'is-long'] }, toneOf(o) === 'chapa-branca' && clubBadge(ctx.sim.playerTeam(ctx.state), 22), toneOf(o) === 'corneta' && icon('megaphone', 21), h('span', null, o.name)));
}
const headline = (st, cls = '') => h('span', { class: ['pr-h', 'pr-h--' + step(st.title), cls] }, h('span', null, st.title));

/** Capa inteira na banca. A capa abre a matéria; as chamadas de baixo abrem as outras do mesmo veículo. */
function cover(ctx, o, stories, open) {
  const [top, ...rest] = stories, tone = toneOf(o);
  if (!top) return h('article', { class: ['pr-cover', ...skin(o), 'is-blank'], style: paint(ctx, o) }, h('div', { class: 'pr-page' }, masthead(ctx, o, { when: 'Edição de hoje' }), h('span', { class: 'pr-blank' }, icon('coffee', 34), h('span', null, 'Nenhuma linha sobre o clube nesta edição.'))));
  return h('article', { class: ['pr-cover', ...skin(o)], style: paint(ctx, o) },
    h('span', { class: 'pr-pegs', 'aria-hidden': 'true' }, h('i'), h('i')),
    h('div', { class: 'pr-page' },
      h('button', { type: 'button', class: 'pr-cover__b', dataset: { k: 'cover-' + o.id, story: top.id }, 'aria-label': `${o.name}: ${top.title}`, onClick: () => open(top) },
        masthead(ctx, o, top), h('span', { class: 'pr-lead' }, photo(ctx, top, tone === 'corneta' ? 'pr-photo--scrawl' : ''), tone === 'popular' && sticker(top), headline(top)), h('span', { class: 'pr-deck' }, deckOf(top))),
      rest.length > 0 && h('div', { class: 'pr-calls' }, rest.slice(0, 2).map((st) => h('button', { type: 'button', class: 'pr-call', dataset: { k: 'call-' + st.id, story: st.id }, onClick: () => open(st) }, h('small', null, storyLook(st)[1]), h('span', null, st.title))))));
}

/** Tira com a manchete e a cara do veículo, para os cartões das outras telas. */
function front(ctx, st, o) {
  const [ic, label] = storyLook(st);
  return h('span', { class: ['pr-front', ...skin(o)], style: paint(ctx, o) },
    h('span', { class: 'pr-front__top' }, h('strong', null, icon((KIND[o.kind] || KIND.jornal)[0], 14), h('span', null, o.name)), h('span', null, when(st))),
    h('span', { class: 'pr-front__m' }, h('span', { class: 'pr-front__t' }, h('small', null, icon(ic, 12), st.hot ? 'Assunto do dia' : label), headline(st, 'pr-h--mini')), photo(ctx, st)));
}

// ---------- termômetros ----------
const THERMO = {
  pressure: ['Pressão', 'flame', [[30, '#4fc6d9'], [55, '#ffd23f'], [75, '#ff9a3c'], [101, '#ff5a4a']]],
  hype: ['Badalação', 'sparkles', [[30, '#8fa9bb'], [55, '#6fb3ff'], [75, '#c58bff'], [101, '#ff72c4']]],
};
export function thermometer(kind, value, label, trend = 0) {
  const [name, ic, bands] = THERMO[kind], v = clamp(value), color = bands.find(([max]) => v < max)[1];
  return h('span', { class: ['pr-thermo', 'pr-thermo--' + kind, v >= 75 && 'is-hot'], style: { '--c': color, '--v': v + '%' } },
    h('span', { class: 'pr-thermo__bulb' }, icon(ic, 19)),
    h('span', { class: 'pr-thermo__b' }, h('span', { class: 'pr-thermo__l' }, h('span', null, name), h('strong', null, label || `${Math.round(v)} de 100`, trend !== 0 && icon(trend > 0 ? 'trending-up' : 'trending-down', 15))),
      h('span', { class: 'pr-thermo__tube', role: 'meter', 'aria-label': name, 'aria-valuenow': Math.round(v), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuetext': label || null }, h('i'))));
}
const thermos = (i) => h('span', { class: 'pr-thermos' }, thermometer('pressure', i.pressure, i.pressureLabel, i.pressureTrend), thermometer('hype', i.hype, i.hypeLabel, i.hypeTrend));

/** A matéria que melhor resume o momento: a manchete quente mais nova, depois qualquer manchete, depois a mais nova. */
const topStory = (feed) => { const last = feed.filter((x) => x.round === feed[0]?.round && x.season === feed[0]?.season); return last.find((x) => x.about?.topic === 'storm' && x.kind === 'cronica') || last.find((x) => x.hot && x.kind === 'manchete') || last.find((x) => x.kind === 'manchete') || last.find((x) => x.hot) || feed[0] || null; };

/** Cartão do clube: a manchete do momento e os dois termômetros. Toque abre a banca. */
export function pressCard(ctx) {
  const i = ask(ctx, 'pressInfo');
  if (!i) return null;
  const st = topStory(feedOf(ctx)), conf = ask(ctx, 'conferenceInfo'), rumors = list(ask(ctx, 'rumorMill')).filter((x) => !x.reply).length, silence = ctx.state.press?.silence || 0;
  const flags = [silence > 0 && ['volume-x', `Silêncio: ${silence} sem`, 'warn'], conf && ['mic', 'Coletiva marcada', 'info'], rumors > 0 && ['ear', plural(rumors, 'boato', 'boatos'), 'warn'], ask(ctx, 'tvOffer') && ['tv', 'TV no jogo', 'info']].filter(Boolean);
  return h('button', { type: 'button', class: 'card pr-card', id: 'open-press', dataset: { sound: 'open' }, onClick: () => openPress(ctx) },
    st ? front(ctx, st, outletOf(ctx, st, i.outlets)) : h('span', { class: 'pr-front pr-front--none' }, icon('newspaper', 22), 'A imprensa ainda não descobriu o clube. Jogue a primeira rodada.'),
    thermos(i),
    flags.length > 0 && h('span', { class: 'cluster pr-card__f' }, flags.slice(0, 3).map(([ic, t, k]) => h('span', { class: ['pill', 'pill--' + k] }, icon(ic, 13), t))));
}

// ---------- a banca ----------
const TABS = [['jornais', 'Jornais', 'newspaper', '#d8a032'], ['radio', 'Rádio', 'radio', '#e0662f'], ['tv', 'TV', 'tv', '#2f86d6'], ['videos', 'Vídeos', 'circle-play', '#8d4fe0'], ['veiculos', 'Veículos', 'users', '#2a9d6e']];

/** Folha da imprensa. aba: 'jornais' | 'radio' | 'tv' | 'videos' | 'veiculos'. */
export function openPress(ctx, aba = 'jornais') {
  if (!ask(ctx, 'pressInfo')) return null;
  let current = TABS.some((t) => t[0] === aba) ? aba : 'jornais';
  const bar = h('div', { class: 'pr-tabs', role: 'group', 'aria-label': 'Partes da banca' }), ui = { station: null, deed: null };
  cue('paper');
  return leaf({
    title: 'Imprensa', bar,
    draw(refresh, sheet, exit) {
      sheet.el.dataset.aba = current;
      bar.replaceChildren(...TABS.map(([id, label, ic, color]) => h('button', { type: 'button', 'aria-pressed': String(id === current), style: { '--tile': color }, dataset: { k: 'aba-' + id, aba: id }, onClick: () => { if (id !== current) { current = id; cue({ jornais: 'paper', radio: 'radio', tv: 'tv', videos: 'video' }[id] || 'paper'); refresh(0); } } }, icon(ic, 20), h('span', null, label))));
      return { jornais: papersView, radio: radioView, tv: tvView, videos: videosView, veiculos: outletsView }[current]({ ctx, ui, refresh, sheet, exit, outlets: outletsOf(ctx), feed: feedOf(ctx) });
    },
  }).sheet;
}

/** Trilho que desliza de lado, com bolinhas e, com mouse, setas. */
function rail(items, label) {
  const track = h('div', { class: 'pr-rail', role: 'group', 'aria-label': label, tabindex: '-1' }, items);
  if (items.length < 2) return h('div', { class: 'pr-railbox is-single' }, track);
  const dots = h('div', { class: 'pr-dots', 'aria-hidden': 'true' }, items.map((_, i) => h('i', { class: i ? '' : 'on' })));
  const at = () => { const x = track.scrollLeft + track.clientWidth / 2; let best = 0; items.forEach((el, i) => { if (Math.abs(el.offsetLeft + el.offsetWidth / 2 - x) < Math.abs(items[best].offsetLeft + items[best].offsetWidth / 2 - x)) best = i; }); return track.scrollLeft < 4 ? 0 : track.scrollLeft > track.scrollWidth - track.clientWidth - 4 ? items.length - 1 : best; };
  const go = (d) => { const el = items[clamp(at() + d, 0, items.length - 1)]; track.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - track.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); };
  track.addEventListener('scroll', () => { const n = at(); [...dots.children].forEach((d, i) => d.classList.toggle('on', i === n)); }, { passive: true });
  const arrow = (d, ic, text) => h('button', { type: 'button', class: ['btn btn--icon pr-arrow', d < 0 && 'pr-arrow--l'], 'aria-label': text, dataset: { sound: 'slide' }, onClick: () => go(d) }, icon(ic, 20));
  return h('div', { class: 'pr-railbox' }, track, arrow(-1, 'chevron-left', 'Anterior'), arrow(1, 'chevron-right', 'Próximo'), dots);
}

function storyRow(ctx, st, o, open) {
  const [ic, label] = storyLook(st), p = st.about?.playerId && ctx.sim.playerById(ctx.state, st.about.playerId);
  return h('button', { type: 'button', class: 'row row--tap pr-row', dataset: { k: 'st-' + st.id, story: st.id }, onClick: () => open(st) }, outletMark(ctx, o),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, st.title), h('span', { class: 'row__sub pr-row__s' }, icon(ic, 13), [label, p && nickOf(p), when(st)].filter(Boolean).join(', '))), moodMark(st.mood));
}
const MOOD = { 2: ['laugh', '#4bd76f'], 1: ['smile', '#a4e36a'], 0: ['meh', '#c4ced5'], '-1': ['frown', '#ffb340'], '-2': ['angry', '#ff6a5e'] };
const moodMark = (m) => { const [ic, c] = MOOD[clamp(Math.round(m || 0), -2, 2)] || MOOD[0]; return h('span', { class: 'pr-mood', style: { color: c } }, icon(ic, 20)); };

function papersView({ ctx, outlets, feed }) {
  const papers = outlets.filter((o) => o.kind === 'jornal' || o.kind === 'portal'), mine = feed.filter((st) => papers.some((o) => o.id === st.outletId));
  const open = (st) => openStory(ctx, st, mine);
  if (!papers.length) return h('div', { class: 'card' }, emptyState('newspaper', 'Nenhum jornal cobre o clube', 'Quando o time ganhar nome, a banca enche.'));
  const shown = new Set();
  const covers = papers.map((o) => { const all = mine.filter((st) => st.outletId === o.id), top = topStory(all), set = top ? [top, ...all.filter((x) => x !== top)].slice(0, 3) : []; set.forEach((x) => shown.add(x.id)); return [o, set]; })
    .sort((a, b) => (b[1].length > 0) - (a[1].length > 0) || !!b[1][0]?.hot - !!a[1][0]?.hot || (b[1][0]?.kind === 'manchete') - (a[1][0]?.kind === 'manchete') || (b[0].reach || 0) - (a[0].reach || 0));
  const old = mine.filter((st) => !shown.has(st.id));
  return h('div', { class: 'stack' },
    h('div', { class: 'pr-stand' }, h('div', { class: 'pr-awning', 'aria-hidden': 'true' }), h('div', { class: 'pr-wire', 'aria-hidden': 'true' }), rail(covers.map(([o, set]) => cover(ctx, o, set, open)), 'Capas do dia')),
    old.length > 0 && h('h3', { class: 'section-title' }, 'Também saiu no papel'),
    old.length > 0 && h('div', { class: 'card card--flush rows-2' }, old.slice(0, 12).map((st) => storyRow(ctx, st, outletOf(ctx, st, outlets), open))));
}

// ---------- rádio ----------
/** Quem fala cada tipo de assunto quando a simulação não diz. */
const PART = { opiniao: 'corneta', notas: 'ex', bastidor: 'field', entrevista: 'field', boato: 'field' };
const CAST = { host: ['Âncora', '#2f7fc0'], corneta: ['O corneteiro', '#c9471f'], field: ['Repórter de campo', '#1f9a6a'], ex: ['O ex-jogador', '#8a5bd0'], fan: ['O torcedor', '#c08512'] };
const partOf = (who) => (who?.role ? lookOf(who).part : 'host');
/** Falas de uma matéria: as que vierem prontas (st.lines) ou o âncora puxando o assunto e quem cobre respondendo. */
function talkOf(st, o) {
  const host = { ...(o.persona || { name: o.name, role: 'Âncora' }) };
  // três falas prontas: quem puxa o assunto, quem assina e quem discorda
  if (list(st.lines).length) return st.lines.map((l, i) => ({ who: { name: l.name, role: l.role }, part: ['host', 'ex', 'corneta'][i] || 'field', lead: i ? null : st.title, text: l.text, st }));
  if (st.by?.name) return [{ who: st.by, part: 'host', lead: st.title, text: st.text, st }];
  const part = PART[st.kind] || 'host';
  if (part === 'host' || part === partOf(host)) return [{ who: host, part: 'host', lead: st.title, text: st.text, st }];
  return [{ who: host, part: 'host', text: /[.!?]$/.test(st.title) ? st.title : st.title + '.', st }, { who: { name: CAST[part][0], role: part === 'field' ? 'Direto do clube' : part === 'corneta' ? 'Sem filtro' : 'Comentários' }, part, text: st.text, st }];
}
const talkFace = (st, part) => (part === 'corneta' ? (st.mood > 0 ? 'smug' : 'shout') : st.mood > 0 ? 'smile' : st.mood < -1 ? 'shock' : 'calm');

/** Lê as falas em voz alta, uma por vez. Liga a narração emprestada e devolve como estava. */
function reader(lines, onStep) {
  let i = -1, timer = 0, borrowed = false, on = false;
  const parts = lines.flatMap((l, k) => sentences((l.lead ? l.lead + '. ' : '') + l.text).reduce((out, t) => { if (out.length && out[out.length - 1].length + t.length < 150) out[out.length - 1] += ' ' + t; else out.push(t); return out; }, []).map((text) => ({ k, text })));
  const stop = () => { if (!on) return; on = false; clearTimeout(timer); if (borrowed) audio.setNarration(false); else audio.hush?.(); borrowed = false; onStep(-1); };
  const next = () => {
    if (++i >= parts.length) { stop(); return; }
    onStep(parts[i].k);
    audio.narrate(parts[i].text);
    timer = setTimeout(next, 700 + parts[i].text.length * 62);      // a voz não avisa o fim: vale o ritmo médio de leitura
  };
  return { stop, get on() { return on; }, start() { on = true; i = -1; let wait = 0; if (!audio.narration) { borrowed = true; audio.setNarration(true); wait = 1900; } timer = setTimeout(next, wait); } };
}

function radioView({ ctx, outlets, feed, ui, refresh, exit }) {
  const radios = outlets.filter((o) => o.kind === 'radio');
  if (!radios.length) return h('div', { class: 'card' }, emptyState('radio', 'Nenhuma rádio na cobertura', 'Uma campanha boa e o microfone aparece.'));
  const o = radios.find((x) => x.id === ui.station) || radios[0], stories = feed.filter((st) => st.outletId === o.id).slice(0, 5), lines = stories.flatMap((st) => talkOf(st, o));
  const nodes = lines.map((l, i) => {
    const [, color] = CAST[l.part] || CAST.host, side = l.part === 'host' ? '' : 'is-right', same = i > 0 && lines[i - 1].part === l.part;
    return h('div', { class: ['pr-say', side, same && 'is-same'], style: { '--c': color } }, avatar(l.who, { size: 46, color, expr: talkFace(l.st, l.part), kit: { primary: color, secondary: '#fff' }, flag: paint(ctx, o)['--a'] }),
      h('div', { class: 'pr-say__b' }, h('span', { class: 'pr-say__w' }, h('strong', null, l.who.name || CAST[l.part][0]), l.who.role && l.who.role !== l.who.name && h('span', null, l.who.role), h('span', { class: 'pr-eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'))), l.lead && h('b', { class: 'pr-say__h' }, l.lead), h('p', null, l.text)));
  });
  const voice = reader(lines, (k) => { nodes.forEach((n, i) => n.classList.toggle('is-on', i === k)); if (k >= 0) nodes[k].scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' }); else button?.replaceChildren(icon('volume-2', 18), 'Ouvir'); });
  const canHear = lines.length > 0 && audio.canNarrate && !audio.narrationSilent && typeof audio.narrate === 'function';
  const button = canHear && h('button', { type: 'button', class: 'btn btn--sm pr-listen', dataset: { k: 'listen', act: 'listen', sound: 'none' }, onClick: () => { if (voice.on) voice.stop(); else { if (audio.muted) { toast('O som do jogo está desligado. Ligue em Ajustes.', 'warn'); return; } voice.start(); button.replaceChildren(icon('square', 16), 'Parar'); } } }, icon('volume-2', 18), 'Ouvir');
  exit(voice.stop);
  return duo([
    h('div', { class: ['pr-radio', 'pr-t--' + toneOf(o)], style: { ...paint(ctx, o), '--dial': 12 + (hash(o.name) % 76) + '%' } },
      h('div', { class: 'pr-radio__grille', 'aria-hidden': 'true' }),
      h('div', { class: 'pr-radio__face' }, h('div', { class: 'pr-radio__glass' }, h('span', { class: 'pr-radio__air' }, h('i'), stories.length ? (o.program ? 'No ar: ' + o.program : 'No ar') : 'Só música'), h('strong', null, o.name), h('span', { class: 'pr-radio__scale', 'aria-hidden': 'true' }, h('i')), h('span', { class: 'pr-radio__sub' }, motto(o))),
        h('div', { class: 'pr-radio__keys' }, button, h('span', { class: 'pr-radio__knob', 'aria-hidden': 'true' })))),
    radios.length > 1 && h('div', { class: 'pr-stations', role: 'group', 'aria-label': 'Estações' }, radios.map((r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(r === o), dataset: { k: 'radio-' + r.id }, onClick: () => { if (r !== o) { ui.station = r.id; cue('radio'); refresh(0); } } }, r.name))),
  ], [
    lines.length ? h('div', { class: 'pr-talk' }, nodes) : h('div', { class: 'card' }, emptyState('radio', 'Ninguém falou do clube', 'Depois da rodada a resenha esquenta.')),
  ]);
}

// ---------- televisão ----------
/** Estúdio da mesa-redonda: três lugares, quem fala fica aceso. */
function studio(ctx, o, cast, on, st) {
  const { '--a': a, '--b': b } = paint(ctx, o), seat = [160, 62, 258], suits = ['#22303b', '#3b2b48', '#4a3324'];
  const order = [0, 1, 2].filter((i) => i !== on).concat(on);
  return s('svg', { viewBox: '0 0 320 190', preserveAspectRatio: 'xMidYMid slice', class: 'pr-studio', 'aria-hidden': 'true' },
    s('path', { d: 'M0 0H320V190H0Z', fill: '#0f1d33' }), s('path', { d: 'M0 0H320V120H0Z', fill: a, opacity: 0.62 }),
    [0, 1, 2, 3, 4, 5, 6].map((i) => s('path', { d: `M${i * 60 - 50} 0L${i * 60 - 88} 122h26L${i * 60 - 20} 0Z`, fill: '#fff', opacity: 0.06 })),
    [[20, 46], [44, 66], [66, 38], [98, 58], [204, 52], [230, 34], [258, 64], [284, 44]].map(([x, hh]) => [s('path', { d: `M${x} 118V${118 - hh}h20v${hh}Z`, fill: '#0a1526', opacity: 0.75 }), [0, 1, 2].map((r) => s('path', { d: `M${x + 4} ${112 - r * 13}h4M${x + 12} ${112 - r * 13}h4`, stroke: '#ffe9a0', 'stroke-width': 3, opacity: (x + r) % 3 ? 0.65 : 0.15 }))]),
    s('rect', { x: 122, y: 8, width: 76, height: 48, rx: 5, fill: '#0a1526', stroke: b, 'stroke-width': 2.5 }),
    s('text', { x: 160, y: 40, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 900, fill: '#fff', class: 'pr-photo__t' }, ctx.state.club.short),
    order.map((i) => s('g', { class: i === on ? 'pr-seat is-on' : 'pr-seat', transform: i === on ? `translate(${seat[i] - 62} 34) scale(1.24)` : `translate(${seat[i] - 48} 54) scale(.96)` },
      bust(lookOf(cast[i]), { expr: i === on ? (st.mood > 0 ? (i === 2 ? 'smug' : 'smile') : st.mood < 0 ? 'shout' : 'calm') : st.mood < 0 ? 'angry' : 'calm', kit: { primary: i === 2 ? '#d4502c' : a, secondary: '#fff' }, suit: suits[i], gear: '' }))),
    s('path', { d: 'M-6 190V160Q160 134 326 160V190Z', fill: '#16263c' }), s('path', { d: 'M-6 163Q160 137 326 163V158Q160 132 -6 158Z', fill: b }));
}
/** Barras de cor: a emissora ainda não chegou. */
function offAir(text) {
  const bars = ['#e8e8e8', '#e6cf3a', '#3fc6cf', '#43b954', '#c450b8', '#d3443c', '#3a56c4'];
  return h('div', { class: 'pr-tv is-off' }, h('div', { class: 'pr-tv__screen' }, s('svg', { viewBox: '0 0 280 170', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, bars.map((c, i) => s('rect', { x: i * 40, y: 0, width: 41, height: 124, fill: c })), [...bars].reverse().map((c, i) => s('rect', { x: i * 40, y: 124, width: 41, height: 14, fill: i % 2 ? '#141a20' : c })), s('rect', { x: 0, y: 138, width: 280, height: 32, fill: '#141a20' })), h('strong', { class: 'pr-tv__nosignal' }, 'Sem sinal')), h('p', { class: 'pr-tv__cap' }, text));
}

function tvView({ ctx, outlets, feed, exit }) {
  const tvs = outlets.filter((o) => o.kind === 'tv'), offer = tvOfferCard(ctx), stories = feed.filter((st) => tvs.some((o) => o.id === st.outletId)).slice(0, 6);
  if (!tvs.length) return duo([offAir('A televisão ainda não manda equipe para esta divisão. Suba com o clube e a mesa-redonda vai falar de você.')], [offer]);
  if (!stories.length) return duo([offAir(`${tvs[0].name} ainda não comentou o seu clube. Volte depois da rodada.`)], [offer]);
  let on = 0, timer = 0, held = calm();
  /** Uma fala por vez: as três da mesa, quando a matéria traz o debate, ou quem assina. */
  const slides = stories.flatMap((st) => {
    const o = outletOf(ctx, st, outlets), host = st.by?.name ? st.by : o.persona || { name: o.name, role: 'Apresentação' }, generic = [host, { name: 'O ex-jogador', role: 'Comentários' }, { name: 'O corneteiro', role: 'Sem filtro' }];
    const debate = list(st.lines).length ? st.lines : list(stories.find((x) => x.outletId === st.outletId && list(x.lines).length)?.lines), table = debate.length > 2 ? debate.slice(0, 3).map(({ name, role }) => ({ name, role })) : generic;
    if (list(st.lines).length) return st.lines.slice(0, 3).map((l, seat) => ({ st, o, seat, cast: st.lines.length > 2 ? table : [...st.lines, ...generic].slice(0, 3), text: l.text }));
    if (!st.by?.name) return [{ st, o, seat: st.kind === 'opiniao' ? (st.mood < 0 ? 2 : 1) : st.kind === 'notas' ? 1 : 0, cast: generic, text: st.text }];
    const seat = Math.max(0, table.findIndex((x) => x.name === host.name)), cast = [...table];
    cast[seat] = host;
    return [{ st, o, seat, cast, text: st.text }];
  });
  const box = h('div', { class: 'pr-tv' }), dots = h('div', { class: 'pr-dots' }), toggle = h('button', { type: 'button', class: 'btn btn--icon', dataset: { act: 'tv-hold' }, onClick: () => { held = !held; paintToggle(); plan(); } });
  const paintToggle = () => { toggle.replaceChildren(icon(held ? 'play' : 'pause', 19)); toggle.setAttribute('aria-label', held ? 'Continuar o rodízio' : 'Pausar o rodízio'); };
  const plan = () => { clearTimeout(timer); if (!held && slides.length > 1) timer = setTimeout(() => { if (document.hidden) plan(); else go(on + 1); }, 4200 + String(slides[on].text).length * 42); };
  const go = (n) => { on = (n + slides.length) % slides.length; draw(); plan(); };
  function draw() {
    const { st, o, seat: n, cast, text } = slides[on];
    box.style.cssText = ''; for (const [k, v] of Object.entries(paint(ctx, o))) box.style.setProperty(k, v);
    box.replaceChildren(h('div', { class: 'pr-tv__screen' }, studio(ctx, o, cast, n, st),
      h('span', { class: 'pr-tv__bug' }, initials(o.name)), h('span', { class: 'pr-tv__live' }, h('i'), 'No ar'),
      h('div', { class: 'pr-tv__lower' }, h('span', { class: 'pr-tv__prog' }, st.program || o.program || 'Mesa-redonda'), h('span', { class: 'pr-tv__who' }, h('strong', null, cast[n].name), h('span', null, cast[n].role))),
      h('div', { class: 'pr-tv__scan', 'aria-hidden': 'true' })),
    h('button', { type: 'button', class: 'pr-tv__cap', dataset: { k: 'tv-story', story: st.id }, onClick: () => openStory(ctx, st, stories) }, h('strong', null, st.title), h('span', null, text)),
    crawl);
    dots.replaceChildren(...slides.map((_, i) => h('i', { class: i === on ? 'on' : '' })));
  }
  const heads = feed.slice(0, 7).map((st) => st.title), strip = () => h('span', null, heads.map((t) => h('span', null, t)));
  const crawl = h('div', { class: 'pr-crawl', 'aria-hidden': 'true', style: { '--t': 8 + heads.join('').length * 0.13 + 's' } }, h('b', null, 'Giro da rodada'), h('div', null, h('div', null, strip(), strip())));
  paintToggle(); draw(); plan();
  exit(() => clearTimeout(timer));
  return duo([h('div', { class: 'pr-tvset' }, box, slides.length > 1 && h('div', { class: 'pr-tvctl' }, h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': 'Comentário anterior', onClick: () => go(on - 1) }, icon('skip-back', 19)), toggle, dots, h('button', { type: 'button', class: 'btn btn--icon', dataset: { act: 'tv-next' }, 'aria-label': 'Próximo comentário', onClick: () => go(on + 1) }, icon('skip-forward', 19))))],
    [offer, h('h3', { class: 'section-title' }, 'Na pauta do programa'), h('div', { class: 'card card--flush' }, stories.map((st) => storyRow(ctx, st, outletOf(ctx, st, outlets), (x) => openStory(ctx, x, stories))))]);
}

// ---------- vídeos ----------
/** Nome da plataforma de vídeo, sempre o da simulação: pressInfo().platform ou o rótulo do veículo ("Canal na Fulana"). */
const platformOf = (ctx, channels) => ask(ctx, 'pressInfo')?.platform || (/^Canal n[oa] (.+)$/.exec(channels[0]?.kindLabel || '') || [])[1] || 'Vídeos';
const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const many = (n) => (n < 1000 ? String(Math.round(n / 5) * 5 || 5) : n < 1e6 ? nf.format(n < 1e5 ? Math.round(n / 100) / 10 : Math.round(n / 1000)) + ' mil' : nf.format(Math.round(n / 1e5) / 10) + ' mi');
/** Audiência do vídeo. Sem o número da simulação, sai do alcance do canal e da badalação do clube. */
const viewsOf = (st, o, hype) => st.views ?? Math.round(110 * 10 ** (clamp(o.reach, 0, 1) * 4) * (0.35 + clamp(hype) / 65) * (0.7 + (hash(st.id) % 80) / 100) * (st.hot ? 1.7 : 1));
const subsOf = (o) => o.subs ?? Math.round((70 + (hash(o.name) % 90)) * 10 ** (clamp(o.reach, 0, 1) * 4.2));
const DANGLE = /\s+(o|a|os|as|e|de|do|da|dos|das|no|na|nos|nas|em|um|uma|com|por|para|que|se|ao|à)$/i;
/** O grito da miniatura: o começo do título, em até quatro palavras. */
function shoutOf(st) {
  if (st.thumb) return st.thumb;
  const words = String(st.title).split(/[:,.;!?…]/)[0].trim().split(/\s+/);
  let t = '';
  for (const w of words) { if (t && (t.length + w.length > 21 || t.split(' ').length > 3)) break; t += (t ? ' ' : '') + w; }
  while (DANGLE.test(t)) t = t.replace(DANGLE, '');
  return t + (st.mood < 0 ? '?!' : '!');
}
let pen = null;
/** Corpo do grito em % da largura: a palavra mais comprida tem que caber inteira na coluna dela. */
function shoutSize(text) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `900 100px ${getComputedStyle(document.documentElement).getPropertyValue('--pr-block') || 'sans-serif'}`;
  const longest = Math.max(1, ...text.toUpperCase().split(' ').map((w) => pen.measureText(w).width)) / 100;
  return Math.min(text.length > 15 ? 11.4 : 13.6, 53 / longest).toFixed(2);
}
function thumb(ctx, st, o) {
  const m = Number(st.mood) || 0, { primary: c1, secondary: c2 } = ctx.state.club.colors, scene = sceneOf(st), seed = hash(st.id);
  const [bg, ray] = m <= -2 ? ['#b80f1c', '#ff5a2b'] : m === -1 ? ['#4a1d8f', '#e0368f'] : m === 0 ? ['#0b57c9', '#29c6ff'] : ['#0c8f4c', '#d6ff3d'];
  const expr = m <= -2 ? pick(['shock', 'cry', 'angry'], st.id) : m === -1 ? pick(['shock', 'angry'], st.id) : m === 0 ? 'shock' : pick(['shock', 'cheer'], st.id);
  const emblem = { money: () => [s('circle', { cx: 0, cy: 0, r: 24, fill: '#f3b929', stroke: '#fff', 'stroke-width': 4 }), s('text', { x: 0, y: 9, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 900, fill: '#5a3b00', class: 'pr-photo__t' }, 'R$')],
    referee: () => s('rect', { x: -17, y: -25, width: 34, height: 50, rx: 4, fill: '#e3262a', stroke: '#fff', 'stroke-width': 4, transform: 'rotate(12)' }), coach: () => [s('path', { d: 'M0 28c-30-18-20-46-8-64c4 14 12 14 14 4c22 20 26 48-6 60z', fill: '#ff8a2b', stroke: '#fff', 'stroke-width': 3.5 }), s('path', { d: 'M0 26c-12-10-8-22 0-32c10 12 12 24 0 32z', fill: '#ffe15a' })],
  }[scene] || (() => [s('circle', { cx: 0, cy: 0, r: 23, fill: '#fff', stroke: '#10181d', 'stroke-width': 3.5 }), s('path', { d: 'M0-9l9 6.5l-3.5 10.5h-11l-3.5-10.5z', fill: '#10181d' }), line('M0-9V-22M9-2.5L21-7M5.5 8L13 19M-5.5 8L-13 19M-9-2.5L-21-7', 2.8, '#10181d')]);
  return h('span', { class: 'pr-thumb' }, s('svg', { viewBox: '0 0 320 180', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' },
    s('path', { d: 'M0 0H320V180H0Z', fill: bg }), s('path', { d: Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + (seed % 7) / 10, b = a + Math.PI / 12; return `M214 96L${214 + 330 * Math.cos(a)} ${96 + 330 * Math.sin(a)}L${214 + 330 * Math.cos(b)} ${96 + 330 * Math.sin(b)}Z`; }).join(''), fill: ray, opacity: 0.5 }),
    s('g', { transform: 'translate(170 8) scale(1.6)', class: 'pr-thumb__f' }, bust(lookOf(o.persona || { name: o.name, role: 'dono do canal' }), { expr, kit: { primary: c1, secondary: c2 }, gear: 'fan' })),
    s('g', { transform: `translate(${142} 136) rotate(${(seed % 24) - 12})` }, emblem()),
    s('path', { d: 'M46 150Q70 166 104 146', fill: 'none', stroke: '#fff', 'stroke-width': 17, 'stroke-linecap': 'round' }), s('path', { d: 'M46 150Q70 166 100 148', fill: 'none', stroke: '#ff1f2d', 'stroke-width': 9, 'stroke-linecap': 'round' }), s('path', { d: 'M92 128L118 138L104 162Z', fill: '#ff1f2d', stroke: '#fff', 'stroke-width': 4, 'stroke-linejoin': 'round' })),
  h('b', { class: 'pr-thumb__t', style: { fontSize: shoutSize(shoutOf(st)) + 'cqw' } }, shoutOf(st)), h('span', { class: 'pr-thumb__d num' }, st.duration || `${6 + (seed % 17)}:${String(seed % 60).padStart(2, '0')}`));
}

function videosView({ ctx, outlets, feed }) {
  const channels = outlets.filter((o) => o.kind === 'canal'), hype = ctx.state.press?.hype ?? ask(ctx, 'pressInfo')?.hype ?? 30, vids = feed.filter((st) => channels.some((o) => o.id === st.outletId));
  if (!channels.length) return h('div', { class: 'card' }, emptyState('circle-play', 'Nenhum canal ainda', 'Logo um torcedor compra um microfone e abre um.'));
  return h('div', { class: 'stack pr-tube' }, h('div', { class: 'pr-tube__top' }, h('strong', null, icon('circle-play', 25), platformOf(ctx, channels)), h('span', null, icon('search', 15), clubName(ctx.sim.playerTeam(ctx.state)))),
    channels.map((o) => { const mine = vids.filter((st) => st.outletId === o.id); return h('section', { class: 'pr-chan' },
      h('header', null, avatar(o.persona || { name: o.name, role: 'dono do canal' }, { size: 50, expr: 'smile', color: paint(ctx, o)['--a'], kit: ctx.state.club.colors, cap: true }), h('div', { class: 'row__main' }, h('strong', { class: 'pr-chan__n' }, o.name), h('span', { class: 'row__sub' }, [o.persona?.name, `${many(subsOf(o))} ${o.subsLabel || 'inscritos'}`].filter(Boolean).join(', '))), h('span', { class: 'pill' }, icon((TONE[toneOf(o)])[0], 13), o.toneLabel || TONE[toneOf(o)][1])),
      mine.length ? h('div', { class: 'pr-vids' }, mine.slice(0, 6).map((st) => h('button', { type: 'button', class: 'pr-vid', dataset: { k: 'vid-' + st.id, story: st.id }, onClick: () => { cue('video'); openStory(ctx, st, vids); } }, thumb(ctx, st, o), h('span', { class: 'pr-vid__t' }, st.title), h('span', { class: 'pr-vid__m' }, icon('eye', 14), `${many(viewsOf(st, o, hype))} visualizações`, when(st) && h('span', null, when(st)))))) : h('p', { class: 'muted small' }, 'Nenhum vídeo sobre o clube nesta semana.')); }));
}

// ---------- veículos e trato com a imprensa ----------
const stanceLook = (v) => (v <= -45 ? ['angry', '#ff6a5e', 'De mal com o clube'] : v < -12 ? ['frown', '#ffb340', 'Pé atrás'] : v <= 12 ? ['meh', '#c4ced5', 'Neutro'] : v < 45 ? ['smile', '#a4e36a', 'Simpático'] : ['laugh', '#4bd76f', 'Fechado com o clube']);
/** Boa vontade: a barra cresce do meio para um lado ou para o outro. */
function stanceBar(v, label) {
  const n = clamp(v, -100, 100), [ic, color, name] = stanceLook(n);
  return h('div', { class: 'pr-stance', style: { '--c': color } }, h('span', { class: 'pr-stance__i' }, icon(ic, 19)), h('div', null, h('span', { class: 'pr-stance__l' }, h('span', null, 'Boa vontade'), h('strong', null, label || name)),
    h('span', { class: 'pr-stance__t', role: 'meter', 'aria-label': 'Boa vontade', 'aria-valuenow': Math.round(n), 'aria-valuemin': -100, 'aria-valuemax': 100 }, h('i', { style: { left: (n < 0 ? 50 + n / 2 : 50) + '%', width: Math.max(2, Math.abs(n) / 2) + '%' } }))));
}
const reachBars = (o) => { const n = Math.max(1, Math.round(clamp(o.reach, 0, 1) * 5)); return h('span', { class: 'pr-reach', role: 'img', 'aria-label': `Alcance: ${o.reachLabel || n + ' de 5'}` }, h('span', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= n ? 'on' : '' }))), o.reachLabel); };
const idOf = (x) => (x && typeof x === 'object' ? x.id || x.outletId : x);

function outletsView({ ctx, ui, refresh, outlets }) {
  const i = ask(ctx, 'pressInfo') || {}, acts = ask(ctx, 'pressActions') || {}, left = ctx.state.press?.silence || 0, key = roundKey(ctx), deed = ui.deed?.key === key ? ui.deed : null;
  const allowed = acts.exclusive && list(acts.exclusive.outlets).length ? new Map(acts.exclusive.outlets.map((x) => [idOf(x), x])) : null;
  const act = async (name, args, ask1) => { if (ask1 && !(await confirmDialog(ask1))) return; const r = run(ctx, name, ...args); if (r) { ui.deed = { key, text: r.text || 'Combinado com a imprensa.', effects: r.effects }; cue('flash'); refresh(0); } };
  const why = (a) => a && !a.ok && a.reason && h('p', { class: 'pr-why' }, icon('lock', 14), a.reason);
  const weeks = Array.isArray(acts.silence?.weeks) ? acts.silence.weeks : [1, 2, 3, 4].slice(0, clamp(acts.silence?.weeks ?? 3, 1, 4));
  const card = (o) => {
    const ok = acts.exclusive?.ok && (!allowed || allowed.has(o.id)) && allowed?.get(o.id)?.ok !== false, reason = allowed?.get(o.id)?.reason;
    return h('article', { class: 'card pr-outlet', style: paint(ctx, o) }, h('header', null, outletMark(ctx, o, 'pr-mark--lg'), h('div', { class: 'row__main' }, h('strong', null, o.name), h('span', { class: 'cluster' }, h('span', { class: 'pill' }, icon((KIND[o.kind] || KIND.jornal)[0], 13), o.kindLabel || (KIND[o.kind] || KIND.jornal)[1]), h('span', { class: 'pill trait', style: { '--tile': TONE[toneOf(o)][2] } }, icon(TONE[toneOf(o)][0], 13), o.toneLabel || TONE[toneOf(o)][1])))),
      h('div', { class: 'pr-outlet__m' }, o.persona?.name && h('span', { class: 'pr-outlet__p' }, avatar(o.persona, { size: 34, color: paint(ctx, o)['--a'], expr: stanceLook(o.stance || 0)[0] === 'angry' ? 'angry' : (o.stance || 0) > 12 ? 'smile' : 'calm', kit: { primary: paint(ctx, o)['--a'], secondary: '#fff' } }), h('span', null, h('strong', null, o.persona.name), h('span', null, o.persona.role))), reachBars(o)),
      o.subs > 0 && h('span', { class: 'pr-outlet__a' }, icon('users', 15), `${many(o.subs)} ${o.subsLabel || 'de público'}`),
      stanceBar(o.stance, o.stanceLabel),
      acts.exclusive && has(ctx, 'giveExclusive') && (ok ? h('button', { type: 'button', class: 'btn btn--sm btn--block', dataset: { k: 'exc-' + o.id, act: 'exclusive' }, onClick: () => act('giveExclusive', [o.id], { title: `Exclusiva para ${o.name}?`, text: 'A relação com esse veículo melhora. Os outros vão reclamar do privilégio.', confirmLabel: 'Dar a exclusiva' }) }, icon('mic', 17), 'Dar exclusiva') : acts.exclusive.ok && reason ? h('p', { class: 'pr-why' }, icon('lock', 14), reason) : null));
  };
  return duo([
    deed && verdict(deed),
    h('div', { class: 'card stack' }, thermos(i), i.text && h('p', { class: 'small muted' }, i.text), list(i.effects).length > 0 && h('div', { class: 'pr-effs pr-now' }, i.effects.map((e) => { const [ic, tone] = tvEffect(e); return h('span', { class: tone && 'is-' + tone }, icon(ic, 16), h('span', null, minus(e))); }))),
    acts.exclusive && why(acts.exclusive) && h('div', { class: 'card pr-act' }, tile('mic', '#d98a1c'), h('div', { class: 'row__main' }, h('strong', null, 'Exclusiva'), h('span', { class: 'row__sub' }, (acts.exclusive.hint ? acts.exclusive.hint + '.' : 'Uma entrevista só para um veículo. Ele agradece, os outros reclamam.')), why(acts.exclusive))),
    acts.silence && has(ctx, 'setSilence') && h('div', { class: ['card pr-act', left > 0 && 'is-on'] }, tile('volume-x', '#7b5cd6'), h('div', { class: 'row__main' }, h('strong', null, 'Lei do silêncio'), h('span', { class: 'row__sub' }, left > 0 ? `Em vigor. ${left === 1 ? 'Falta 1 semana' : `Faltam ${left} semanas`} de boca fechada.` : (acts.silence.hint ? acts.silence.hint + '.' : 'Ninguém fala. Blinda o elenco e azeda a relação com todos os veículos.')),
      left > 0 ? null : acts.silence.ok ? h('div', { class: 'pr-weeks', role: 'group', 'aria-label': 'Quantas semanas' }, weeks.map((n) => h('button', { type: 'button', class: 'chip', dataset: { k: 'sil-' + n, act: 'silence' }, onClick: () => act('setSilence', [n], { title: `Silêncio por ${plural(n, 'semana', 'semanas')}?`, text: 'Sem coletiva e sem entrevista até acabar o prazo. A imprensa não perdoa fácil.', confirmLabel: 'Fechar a boca' }) }, plural(n, 'semana', 'semanas')))) : why(acts.silence))),
    acts.openTraining && has(ctx, 'openTraining') && h('div', { class: 'card pr-act' }, tile('camera', '#2a9d6e'), h('div', { class: 'row__main' }, h('strong', null, 'Treino aberto'), h('span', { class: 'row__sub' }, (acts.openTraining.hint ? acts.openTraining.hint + '.' : 'Câmera e microfone na beira do campo. A badalação sobe, e o adversário vê o seu treino.')),
      acts.openTraining.ok ? h('button', { type: 'button', class: 'btn btn--sm', dataset: { k: 'open-training', act: 'open-training' }, onClick: () => act('openTraining', []) }, icon('door-open', 17), acts.openTraining.cost > 0 ? `Abrir por ${moneyFull(acts.openTraining.cost)}` : 'Abrir o portão') : why(acts.openTraining))),
  ], [h('h3', { class: 'section-title' }, 'Quem cobre o clube'), outlets.map(card)]);
}

// ---------- matéria ----------
const paragraphs = (t) => String(t || '').split(/\n+/).flatMap((p) => { const parts = sentences(p), out = []; for (let i = 0; i < parts.length; i += 3) out.push(parts.slice(i, i + 3).join(' ')); return out; });
function aboutRow(ctx, st, sheet) {
  const p = st.about?.playerId && ctx.sim.playerById(ctx.state, st.about.playerId);
  if (!p) return null;
  const g = ctx.state.press?.ratings?.[p.id];
  return h('button', { type: 'button', class: 'card row row--tap pr-about', dataset: { k: 'about' }, onClick: () => { sheet.close(); openPlayer(ctx, p.id); } }, playerFace(ctx, p, st.mood > 0 ? 'smile' : st.mood < 0 ? 'sad' : 'calm', 44), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, nickOf(p)), h('span', { class: 'row__sub' }, 'Abrir a ficha')), g != null && grade(g), posBadge(p.pos));
}
function article(ctx, st, o) {
  const [ic, label] = storyLook(st), tone = toneOf(o), by = st.by || o.persona, body = paragraphs(st.text), hype = ctx.state.press?.hype ?? 30;
  const sign = by?.name && h('span', { class: 'pr-by' }, h('strong', null, by.name), by.role && h('span', null, by.role));
  if (o.kind === 'canal') return h('article', { class: 'pr-watch' }, h('div', { class: 'pr-watch__p' }, thumb(ctx, st, o), h('span', { class: 'pr-watch__bar' }, h('i'))), h('h3', null, st.title), h('div', { class: 'pr-watch__m' }, avatar(by || { name: o.name, role: 'dono do canal' }, { size: 42, expr: st.mood < 0 ? 'angry' : 'smile', kit: ctx.state.club.colors, color: paint(ctx, o)['--a'], cap: true }), h('span', null, h('strong', null, o.name), h('span', null, `${many(viewsOf(st, o, hype))} visualizações, ${when(st).toLowerCase()}`))), h('div', { class: 'card pr-watch__t' }, body.map((t) => h('p', null, t))));
  if (o.kind === 'radio' || o.kind === 'tv') return h('article', { class: ['pr-air', 'pr-t--' + tone], style: paint(ctx, o) }, h('header', null, outletMark(ctx, o, 'pr-mark--lg'), h('div', null, h('strong', null, o.name), h('span', null, [label, when(st)].filter(Boolean).join(', '))), icon(KIND[o.kind][0], 22)), h('h3', null, st.title), st.deck && h('p', { class: 'pr-standfirst' }, st.deck), h('div', { class: 'pr-talk' }, talkOf(st, o).filter((l) => l.lead || l.text !== st.title + '.').map((l) => { const color = (CAST[l.part] || CAST.host)[1]; return h('div', { class: 'pr-say', style: { '--c': color } }, avatar(l.who, { size: 46, color, expr: talkFace(st, l.part), suit: o.kind === 'tv' ? '#22303b' : null, kit: { primary: color, secondary: '#fff' } }), h('div', { class: 'pr-say__b' }, h('span', { class: 'pr-say__w' }, h('strong', null, l.who.name), l.who.role && h('span', null, l.who.role)), paragraphs(l.text).map((t) => h('p', null, t)))); })));
  return h('article', { class: ['pr-article', ...skin(o)], style: paint(ctx, o) }, masthead(ctx, o, st), h('div', { class: 'pr-article__b' }, h('span', { class: 'pr-kicker' }, icon(ic, 13), label), h('h3', null, headline(st)), st.deck && h('p', { class: 'pr-standfirst' }, st.deck), sign, photo(ctx, st, tone === 'corneta' ? 'pr-photo--scrawl' : ''), h('div', { class: 'pr-cols' }, body.map((t) => h('p', null, t)))));
}
/** Lê uma matéria. siblings: a pilha de onde ela veio, para seguir lendo sem voltar. */
export function openStory(ctx, story, siblings = [story]) {
  const pile = siblings.length ? siblings : [story];
  let i = Math.max(0, pile.findIndex((x) => x.id === story.id));
  cue('paper');
  const { sheet, refresh } = leaf({ title: '', draw(_, sh) {
    const st = pile[i], o = outletOf(ctx, st);
    sh.el.querySelector('.sheet__title').textContent = storyLook(st)[1];
    return h('div', { class: 'stack' }, article(ctx, st, o), aboutRow(ctx, st, sh));
  } });
  if (pile.length > 1) {
    const step1 = (d) => { i = (i + d + pile.length) % pile.length; cue('paper'); refresh(0); return false; };
    sheet.setActions([{ label: 'Anterior', icon: 'chevron-left', onClick: () => step1(-1) }, { label: 'Próxima', icon: 'chevron-right', onClick: () => step1(1) }]);
  }
  return sheet;
}

// ---------- repercussão do jogo ----------
const BANDS = [[4, '#ff5f55'], [5.5, '#ff9b45'], [6.5, '#ffd648'], [7.5, '#a5e35c'], [8.5, '#3fd58a'], [11, '#6fd3ff']];
const oneDec = (g) => Number(g).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const grade = (g, cls = '') => h('span', { class: ['pr-grade num', cls], style: { '--c': BANDS.find(([max]) => g < max)[1] }, 'aria-label': 'Nota ' + oneDec(g) }, oneDec(g));

/** Fim de partida: manchete, craque, pior em campo e as notas. */
export function matchPressCard(ctx) {
  const m = ask(ctx, 'matchPress');
  if (!m) return null;
  const stories = list(m.stories), st = typeof m.headline === 'object' && m.headline ? m.headline : stories.find((x) => x.title === m.headline) || stories[0] || (m.headline ? { id: 'mh', title: m.headline, text: '', kind: 'manchete', mood: 0 } : null);
  const ratings = list(m.ratings).slice().sort((a, b) => b.grade - a.grade), row = (x) => (x ? ratings.find((r) => r.playerId === idOf(x) || r.playerId === x.playerId) || (typeof x === 'object' ? x : null) : null);
  const star = row(m.star), flop = row(m.flop), P = (r) => ctx.sim.playerById(ctx.state, r.playerId);
  const medal = (r, good) => { const p = P(r); return h(p ? 'button' : 'div', { type: p ? 'button' : null, class: ['pr-medal', good ? 'is-star' : 'is-flop'], dataset: { act: good ? 'star' : 'flop' }, onClick: p ? () => openPlayer(ctx, p.id) : null },
    h('span', { class: 'pr-medal__f' }, (p && face(p, { size: 62, mood: good ? 'elated' : 'sad', ring: good ? '#e0a21c' : '#8a6a75' })) || avatar({}, { size: 62, expr: good ? 'cheer' : 'cry', color: good ? '#e0a21c' : '#6b4a55', kit: ctx.state.club.colors, seed: 'p' + r.playerId }), h('i', null, icon(good ? 'star' : 'thumbs-down', 14))),
    h('span', { class: 'pr-medal__t' }, h('small', null, good ? 'Craque do jogo' : 'Pior em campo'), h('strong', null, r.name || nickOf(p)), r.note && h('span', null, r.note)), grade(r.grade, 'pr-grade--lg')); };
  let full = false;
  const box = h('div'), more = h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'grades' }, onClick: () => { full = !full; draw(); } });
  function draw() {
    box.replaceChildren(h('div', { class: ['pr-grades', full && 'is-full'] }, ratings.map((r) => { const p = P(r); return h('div', { class: 'pr-g' }, grade(r.grade), p && face(p, { size: 26, mood: r.grade >= 7 ? 'happy' : r.grade < 5 ? 'upset' : 'neutral' }), h('span', null, h('strong', null, r.name || nickOf(p)), full && r.note && h('small', null, r.note)), p && !full && r === star && icon('star', 14)); })));
    more.replaceChildren(icon(full ? 'chevron-up' : 'message-square-quote', 17), full ? 'Só as notas' : 'Comentários');
    more.setAttribute('aria-expanded', String(full));
  }
  draw();
  return h('section', { class: 'card stack pr-match' }, head('newspaper', 'Repercussão', '#d8a032'),
    st && h('button', { type: 'button', class: 'pr-frontbtn', dataset: { act: 'headline' }, onClick: () => openStory(ctx, st, stories.length ? stories : [st]) }, front(ctx, st, outletOf(ctx, st))),
    (star || flop) && h('div', { class: 'pr-medals' }, star && medal(star, true), flop && medal(flop, false)),
    ratings.length > 0 && [h('div', { class: 'headline' }, h('strong', null, 'Notas da imprensa'), more), box],
    h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'stand' }, onClick: () => openPress(ctx) }, icon('newspaper', 18), 'Ver tudo na banca'));
}

// ---------- coletiva ----------
const MOMENT = { pre: ['Coletiva antes do jogo', 'O que você disser aqui chega ao vestiário e ao adversário.'], post: ['Coletiva depois do jogo', 'O jogo acabou, o microfone continua ligado.'] };
const ANSWER = [
  [/blind|proteg|shield|protect|elenco|grupo|defend/i, 'shield', '#3f7fc4'], [/provoc|rival|alfinet|taunt|mock/i, 'swords', '#c93a6a'], [/juiz|[áa]rbitr|apito|reclam|referee|complain/i, 'gavel', '#b0541c'],
  [/cobr|demand|firme|dur[oa]|blame|critic/i, 'megaphone', '#d2553d'], [/humil|calma|seren|humble|calm|respeit/i, 'feather', '#2f9e8f'], [/confi|otim|ousad|bold|promet|promise/i, 'flame', '#e0862f'],
  [/ironi|brinc|piada|joke|humor/i, 'drama', '#a24fd6'], [/esquiv|evas|desvi|dodge|silen|sem coment/i, 'volume-x', '#66808f'], [/honest|sincer|assum|culpa|admit/i, 'hand-heart', '#2a9d6e'], [/elogi|praise|agrade/i, 'thumbs-up', '#2a9d6e'],
];
/** Tons da simulação (press-talk.js); o que vier de fora cai na busca por palavra. */
const TONE_LOOK = {
  blindar: ['shield', '#3f7fc4', 'Blindar o grupo'], cobrar: ['megaphone', '#d2553d', 'Cobrança'], humilde: ['feather', '#2f9e8f', 'Humildade'], confiante: ['flame', '#e0862f', 'Confiança'], provocar: ['swords', '#c93a6a', 'Provocação'],
  juiz: ['gavel', '#b0541c', 'Contra o juiz'], seco: ['volume-x', '#66808f', 'Seco'], franco: ['hand-heart', '#2a9d6e', 'Sincero'], piada: ['drama', '#a24fd6', 'Bom humor'], elogiar: ['thumbs-up', '#2a9d6e', 'Elogio'],
  expor: ['zap', '#c0392b', 'Expor o jogador'], bancar: ['handshake', '#3f7fc4', 'Bancar o jogador'], reforco: ['user-plus', '#8a5bd0', 'Prometer reforço'],
};
const TONE_NAME = { shield: 'Blindar o grupo', humble: 'Humildade', confident: 'Confiança', provoke: 'Provocação', referee: 'Contra o juiz', demand: 'Cobrança', honest: 'Sincero', ironic: 'Ironia', dodge: 'Pela tangente' };
const mic = (x, y, k, color, on = '#fff') => s('g', { transform: `translate(${x} ${y}) scale(${k})` }, s('path', { d: 'M0 62V20', stroke: '#1a2228', 'stroke-width': 5 }), s('rect', { x: -7, y: -4, width: 14, height: 26, rx: 7, fill: '#39454d', stroke: '#0e1418', 'stroke-width': 1.5 }), s('path', { d: 'M-7 5h14M-7 10h14', stroke: '#7b8a94', 'stroke-width': 1 }), s('rect', { x: -12, y: 23, width: 24, height: 16, rx: 2.5, fill: color, stroke: on, 'stroke-width': 1.4 }));

/** Bancada da coletiva vista da sala: painel com as marcas do clube, mesa e microfones de quem veio. */
function podium(ctx, outlets) {
  const b = ask(ctx, 'clubBranding') || {}, seen = new Set(), brands = [...Object.values(b.shirts?.home || {}), ...list(b.boards), b.screen, b.naming].filter((x) => x && x.name && !seen.has(x.name) && seen.add(x.name));
  const { club } = ctx.state, me = { name: club.short, short: club.short, colors: club.colors }, plates = brands.length ? brands.flatMap((x) => [x, me]) : [me, { ...me, colors: { primary: club.colors.secondary, secondary: club.colors.primary } }];
  const cells = []; for (let r = 0; r < 4; r++) for (let c = -1; c < 6; c++) { const x = c * 66 + (r % 2) * 33 - 6, y = 8 + r * 25, p = plates[(c + 1 + r * 2) % plates.length], bg = p.colors?.primary || '#445'; cells.push(s('g', null, s('rect', { x, y, width: 60, height: 19, rx: 3, fill: bg }), s('text', { x: x + 30, y: y + 13.5, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 800, fill: onColor(bg), class: 'pr-photo__t', textLength: String(p.short || p.name).length > 8 ? 52 : null, lengthAdjust: 'spacingAndGlyphs' }, String(p.short || p.name).slice(0, 10).toUpperCase()))); }
  const mics = outlets.slice(0, 7), w = 26;
  return s('svg', { viewBox: '0 0 340 150', preserveAspectRatio: 'xMidYMid slice', class: 'pr-podium', 'aria-hidden': 'true' }, s('path', { d: 'M0 0H340V150H0Z', fill: '#f2f4f5' }), cells,
    s('path', { d: 'M138 128V62q0-14 14-14h36q14 0 14 14v66z', fill: '#26313a' }), s('path', { d: 'M146 128V66q0-9 9-9h30q9 0 9 9v62z', fill: '#3a4954' }),
    s('path', { d: 'M0 112H340V150H0Z', fill: 'var(--club)' }), s('path', { d: 'M0 112H340V118H0Z', fill: 'var(--club-2)' }), s('g', { transform: 'translate(262 78)' }, s('path', { d: 'M4 34V12l3-6V0h8v6l3 6v22z', fill: '#bfe6ff', opacity: 0.9 }), s('path', { d: 'M4 18h14v8H4z', fill: '#2f86d6' })),
    mics.map((o, i) => mic(170 + (i - (mics.length - 1) / 2) * w, 74 + Math.abs(i - (mics.length - 1) / 2) * 3, 0.95, paint(ctx, o)['--a'])));
}
/** A sala vista da mesa: câmeras no fundo, quem pergunta em pé e aceso. */
function pressRoom(ctx, o, who, expr) {
  const a = paint(ctx, o)['--a'], heads = (y, r, n, off, fill) => Array.from({ length: n }, (_, i) => { const x = off + i * (360 / (n - 1)); return s('path', { d: `M${x - r * 2} ${y + r * 3.4}Q${x - r * 1.8} ${y + r * 1.2} ${x} ${y + r}Q${x + r * 1.8} ${y + r * 1.2} ${x + r * 2} ${y + r * 3.4}ZM${x - r} ${y}a${r} ${r * 1.15} 0 1 0 ${2 * r} 0a${r} ${r * 1.15} 0 1 0 ${-2 * r} 0`, fill }); });
  return h('div', { class: 'pr-room' }, s('svg', { viewBox: '0 0 360 150', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, s('path', { d: 'M0 0H360V150H0Z', fill: '#16222b' }), [60, 180, 300].map((x) => s('path', { d: `M${x - 16} 0h32l46 150h-124z`, fill: '#ffe9b8', opacity: 0.07 })),
    [92, 150, 322].map((x) => s('g', { transform: `translate(${x} 30)` }, s('path', { d: 'M0 22L-14 74M0 22L14 74M0 22V74', stroke: '#0a1116', 'stroke-width': 4 }), s('rect', { x: -19, y: 0, width: 34, height: 22, rx: 4, fill: '#2c3a44' }), s('path', { d: 'M15 5l12-5v22l-12-5z', fill: '#202b33' }), s('circle', { cx: -12, cy: 5, r: 2.5, fill: '#ff4438', class: 'pr-rec' }))),
    heads(84, 11, 8, -4, '#0f1920'), s('ellipse', { cx: 226, cy: 150, rx: 92, ry: 24, fill: '#ffe9b8', opacity: 0.12 }), s('g', { transform: 'translate(166 20) scale(1.2)' }, bust(lookOf(who), { expr, kit: { primary: a, secondary: '#fff' }, gear: 'field', flag: a })), heads(124, 15, 6, 14, '#0a1218').filter((_, i) => i !== 3)),
  h('span', { class: 'pr-flash', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
}

/** Convite para a coletiva, antes ou depois do jogo. */
export function conferenceCard(ctx) {
  const c = ask(ctx, 'conferenceInfo');
  if (!c || !list(c.questions).length) return null;
  const all = outletsOf(ctx), n = c.remaining ?? c.questions.length, [title, text] = MOMENT[c.moment] || MOMENT.pre, names = [...new Set(c.questions.filter((q) => !q.answered).map((q) => q.outletName).filter(Boolean))];
  // o relatório da partida não se redesenha no commit: o próprio cartão se troca quando a conversa acaba
  const renew = () => { if (box.isConnected) { const again = conferenceCard(ctx); if (again) box.replaceWith(again); else box.remove(); } };
  const box = h('section', { class: 'card pr-conf' }, h('div', { class: 'pr-conf__s' }, podium(ctx, all), h('span', { class: 'pill pr-conf__n' }, icon('messages-square', 13), plural(n, 'pergunta', 'perguntas'))),
    h('div', { class: 'pr-conf__b' }, h('strong', null, title), h('p', { class: 'small muted' }, text, names.length > 0 && ` Na fila: ${names.join(', ')}.`),
      h('div', { class: 'pr-conf__a' }, h('button', { type: 'button', class: 'btn btn--sm btn--primary', id: 'open-conference', onClick: () => openConference(ctx, renew) }, icon('mic', 17), 'Falar'), has(ctx, 'skipConference') && h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'skip-conf' }, onClick: () => leaveRoom(ctx).then((r) => r && renew()) }, icon('door-open', 17), 'Sair sem falar'))));
  return box;
}
/** Sai sem falar, com confirmação. Devolve a resposta da simulação ou null. */
async function leaveRoom(ctx, quiet) {
  if (!(await confirmDialog({ title: 'Sair sem falar?', text: 'Os repórteres ficam com o microfone na mão, e isso também vira notícia.', confirmLabel: 'Sair calado' }))) return null;
  const r = run(ctx, 'skipConference');
  if (r && !quiet) openSheet({ title: 'Você saiu calado', content: verdict(r), actions: [{ label: 'Entendido', kind: 'primary' }] });
  return r;
}

/** Sala de coletiva: uma pergunta por vez, resposta, consequência, próxima. */
export function openConference(ctx, onDone) {
  const start = ask(ctx, 'conferenceInfo');
  if (!start || !list(start.questions).length) return null;
  const queue = start.questions.filter((q) => !list(ctx.state.press?.conference?.answered).includes(q.id)), log = [];
  let i = 0, reply = null, over = null;
  cue('murmur'); cue('mic');
  const hum = setInterval(() => cue('murmur'), 8000);      // o burburinho se apaga sozinho se ninguém renovar
  const [title] = MOMENT[start.moment] || MOMENT.pre;
  const book = leaf({ title, onClose: () => { clearInterval(hum); cue('murmur', { on: false }); if (onDone) onDone(); }, draw(refresh, sheet) {
    if (over || i >= queue.length) {
      sheet.setActions([{ label: 'Sair da sala', kind: 'primary', icon: 'door-open' }]);
      return h('div', { class: 'stack' }, over && verdict(over), log.length > 0 && h('div', { class: 'card stack' }, head('clipboard-list', over ? 'Antes de sair, você disse' : 'Coletiva encerrada', '#3f7fc4', h('span', { class: 'pill' }, plural(log.length, 'resposta', 'respostas'))), h('ol', { class: 'pr-log' }, log.map((x) => h('li', null, h('span', { class: 'muted small' }, x.q), h('strong', null, `“${x.a}”`), fx(x.effects))))));
    }
    const q = queue[i], o = outletOf(ctx, q), who = q.persona || o.persona || { name: q.outletName || 'Repórter', role: 'Reportagem' };
    const ask1 = h('div', { class: 'stack pr-ask' }, h('div', { class: 'pr-ask__s' }, pressRoom(ctx, o, { ...who, role: 'repórter' }, reply ? (list(reply.effects).join('').match(/−|-\d/) ? 'shock' : 'smile') : o.tone === 'corneta' ? 'smug' : 'calm'), h('span', { class: 'pr-steps', role: 'img', 'aria-label': `Pergunta ${i + 1} de ${queue.length}` }, queue.map((_, k) => h('i', { class: k < i || (k === i && reply) ? 'done' : k === i ? 'on' : '' })))),
      h('div', { class: 'pr-q' }, h('div', { class: 'pr-q__w' }, outletMark(ctx, o), h('span', null, h('strong', null, who.name), h('span', null, [who.role, q.outletName || o.name].filter(Boolean).join(', ')))), h('p', null, q.text)));
    if (reply) {
      sheet.setActions([{ label: i + 1 < queue.length ? 'Próxima pergunta' : 'Encerrar a coletiva', kind: 'primary', icon: 'arrow-right', onClick: () => { i++; reply = null; if (i < queue.length) cue('question'); refresh(0); return false; } }]);
      return duo([ask1], [h('div', { class: 'pr-mine' }, h('small', null, 'Você'), h('p', null, reply.label)), verdict(reply)]);
    }
    sheet.setActions(has(ctx, 'skipConference') ? [{ label: 'Sair sem falar', kind: 'ghost', icon: 'door-open', onClick: () => { leaveRoom(ctx, true).then((r) => { if (r) { over = r; refresh(0); } }); return false; } }] : []);
    return duo([ask1], [h('div', { class: 'talks pr-answers' }, list(q.answers).map((a) => {
      const [ic, color] = TONE_LOOK[a.tone] || lookup(ANSWER, `${a.tone || ''} ${a.id}`, [null]), [ic2, color2] = ic ? [ic, color] : lookup(ANSWER, a.label, ['message-circle', '#66808f']);
      return h('button', { type: 'button', class: 'talk', dataset: { k: 'ans-' + a.id, answer: a.id }, onClick: async () => {
        if (!await assistantGate(ctx, { kind: 'press', questionId: q.id, answerId: a.id }) || reply) return;
        const r = run(ctx, 'answerPress', q.id, a.id);
        if (!r) return;
        const said = String(r.quote || a.label).replace(/^["“]|["”]$/g, ''); reply = { ...r, label: said }; log.push({ q: q.text, a: said, effects: r.effects });
        cue('flash'); refresh(0); sheet.el.classList.remove('is-flash'); void sheet.el.offsetWidth; sheet.el.classList.add('is-flash');
      } }, tile(ic2, color2), h('span', { class: 'row__main' }, (a.toneLabel || TONE_LOOK[a.tone]?.[2] || TONE_NAME[a.tone]) && h('small', { class: 'pr-answers__t' }, a.toneLabel || TONE_LOOK[a.tone]?.[2] || TONE_NAME[a.tone]), h('span', { class: 'row__title' }, a.label), a.hint && h('span', { class: 'row__sub' }, a.hint)));
    }))]);
  } });
  book.sheet.el.classList.add('pr-sheet--conf');
  return book.sheet;
}

// ---------- boatos ----------
const RUMOR_OPT = { deny: ['shield-x', '#d2553d'], confirm: ['circle-check', '#2a9d6e'], silence: ['volume-x', '#66808f'] };
const RUMOR_KIND = { in: ['log-in', 'Chegada', 'info'], out: ['log-out', 'Saída', 'bad'], coach: ['clipboard', 'Treinador', 'warn'] };
let answered = null;      // respostas da rodada: { key, items: [{ id, rumor, label, text, effects }] }

/** Boatos do momento, para o Mercado. */
export function rumorsCard(ctx) {
  const now = list(ask(ctx, 'rumorMill')), key = roundKey(ctx);
  if (answered && answered.key !== key) answered = null;
  const mine = list(answered?.items), done = mine.filter((x) => !now.some((r) => r.id === x.id)), open = now.filter((x) => !x.reply).length;
  if (!now.length && !done.length) return null;
  const all = outletsOf(ctx), raw = list(ctx.state.press?.rumors);
  const block = (r, res) => {
    const src = raw.find((x) => x.id === r.id) || {}, about = r.about && typeof r.about === 'object' ? r.about : {}, p = ctx.sim.playerById(ctx.state, about.playerId || src.playerId || r.playerId), kind = RUMOR_KIND[r.kind || src.kind || about.kind];
    const o = all.find((x) => x.id === (r.outletId || src.outletId)) || all.find((x) => x.name === r.outletName) || { id: r.outletName, name: r.outletName || 'Imprensa', kind: 'portal', tone: 'popular' }, left = r.left ?? (src.expiresRound == null ? null : src.expiresRound - ctx.state.season.round), who = about.playerName || (typeof r.about === 'string' ? r.about : ''), mute = !res && !list(r.options).length;
    return h('article', { class: ['pr-rumor', res && 'is-done'], style: paint(ctx, o), dataset: { rumor: r.id } }, h('header', null, outletMark(ctx, o), h('span', { class: 'row__main' }, h('strong', null, o.name), left != null && !res && h('span', { class: 'row__sub' }, left <= 0 ? 'Última rodada para responder' : `Morre sozinho em ${plural(left, 'rodada', 'rodadas')}`)), kind && h('span', { class: ['pill', 'pill--' + kind[2]] }, icon(kind[0], 13), kind[1])),
      h('blockquote', null, r.text),
      p ? h('button', { type: 'button', class: 'pr-rumor__p', onClick: () => openPlayer(ctx, p.id) }, playerFace(ctx, p, (src.kind || r.kind) === 'out' ? 'smug' : 'calm', 38), h('strong', null, nickOf(p)), posBadge(p.pos), ovrBadge(p.ovr), icon('chevron-right', 16)) : who && h('span', { class: 'cluster' }, h('span', { class: 'pill' }, icon('user-round', 13), who)),
      res ? verdict(res) : mute ? h('p', { class: 'small muted' }, 'Você preferiu não comentar.') : h('div', { class: 'pr-opts' }, list(r.options).map((op) => { const [ic, color] = RUMOR_OPT[op.id] || ['message-circle', '#66808f']; return h('button', { type: 'button', class: 'pr-opt', style: { '--tile': color }, dataset: { opt: op.id }, onClick: () => {
        const now1 = ctx.sim.answerRumor(ctx.state, r.id, op.id);
        if (!now1 || !now1.ok) { toast(now1?.reason || 'Não deu certo agora.', 'warn'); return; }
        answered = { key, items: [...list(answered?.items), { id: r.id, rumor: { ...r, kind: r.kind || src.kind, outletId: o.id, playerId: p?.id }, text: now1.text, effects: now1.effects }] };      // antes do commit: a tela se redesenha dentro dele
        cue('flash'); ctx.commit();
      } }, h('i', null, icon(ic, 19)), h('strong', null, op.label), op.hint && h('small', null, op.hint)); })));
  };
  return h('section', { class: 'card stack pr-rumors' }, head('ear', now.length + done.length === 1 ? 'Boato na praça' : 'Boatos na praça', '#c98a16', open > 0 && h('span', { class: 'count' }, open)), now.map((r) => block(r, mine.find((x) => x.id === r.id))), done.map((x) => block(x.rumor, x)));
}

// ---------- transmissão ----------
let aired = null;         // resposta da rodada: { key, yes, text, effects, offer }
const clock = (k) => { const t = String(k ?? ''), m = /(\d{1,2})\s*[h:]\s*(\d{2})?/.exec(t); return m ? [`${m[1]}:${m[2] || '00'}`, t.replace(m[0], '').replace(/^[\s,àáa]+|[\s,àá]+$/gi, '').trim()] : [/^\d+$/.test(t) ? t + ':00' : '', /^\d+$/.test(t) ? '' : t]; };
/** Proposta de transmissão do próximo jogo; depois da resposta, o combinado fica à vista até a rodada. */
export function tvOfferCard(ctx) {
  const key = roundKey(ctx), offer = ask(ctx, 'tvOffer');
  if (aired && aired.key !== key) aired = null;
  const held = ctx.state.press?.tv, round = ctx.sim.nextFixture(ctx.state)?.round;      // jogo recarregado depois de aceitar: o combinado está no estado
  const t = aired?.offer || offer || (held && held.accepted === true && held.round === round ? held : null);
  if (!t) return null;
  const done = aired || (typeof t.accepted === 'boolean' ? { yes: t.accepted } : null), all = outletsOf(ctx), o = all.find((x) => x.id === (t.outletId || ctx.state.press?.tv?.outletId)) || all.find((x) => x.name === t.outletName) || { id: 'tv', name: t.outletName || 'TV', kind: 'tv', tone: 'popular' };
  const rival = t.opponent && typeof t.opponent === 'object' ? t.opponent : ctx.sim.teamById(ctx.state, t.opponent) || ctx.sim.nextFixture(ctx.state)?.opponent, [time, day] = clock(t.kickoff), me = ctx.sim.playerTeam(ctx.state);
  const answer = (yes) => { const r = ctx.sim.respondTv(ctx.state, yes); if (!r || !r.ok) { toast(r?.reason || 'Não deu certo agora.', 'warn'); return; } aired = { key, yes, text: r.text, effects: r.effects, offer: { ...t, opponent: rival } }; if (yes) cue('tv'); ctx.commit(); if (box.isConnected) box.replaceWith(tvOfferCard(ctx)); };
  const box = h('section', { class: ['card pr-offer', done && (done.yes ? 'is-on' : 'is-no')], style: paint(ctx, o) }, h('header', null, outletMark(ctx, o), h('span', { class: 'row__main' }, h('strong', null, done ? (done.yes ? 'Jogo na TV' : 'Sem transmissão') : 'Querem passar o seu jogo'), h('span', { class: 'row__sub' }, o.name)), done?.yes && h('span', { class: 'pr-tv__live' }, h('i'), 'Ao vivo')),
    h('div', { class: 'pr-offer__s' }, h('span', { class: 'pr-offer__g' }, clubBadge(me, 40), h('b', null, '×'), rival && clubBadge(rival, 40)), h('span', { class: 'pr-offer__k' }, time && h('strong', { class: 'num' }, time), day && h('span', null, day.charAt(0).toUpperCase() + day.slice(1))), h('span', { class: 'pr-offer__f' }, h('small', null, 'Cota'), h('strong', { class: 'num' }, moneyFull(t.fee)))),
    done ? (done.text || list(done.effects).length > 0) && verdict({ ...done, text: done.text || (done.yes ? 'Câmeras confirmadas.' : 'O jogo fica só para quem for ao estádio.') }) : [list(t.effects).length > 0 && h('div', { class: 'pr-effs' }, t.effects.map((e) => { const [ic, tone] = tvEffect(e); return h('span', { class: tone && 'is-' + tone }, icon(ic, 16), h('span', null, minus(e))); })),
      h('div', { class: 'grid-2' }, h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'tv-no' }, onClick: () => answer(false) }, icon('x', 17), 'Recusar'), h('button', { type: 'button', class: 'btn btn--sm btn--primary', dataset: { act: 'tv-yes' }, onClick: () => answer(true) }, icon('tv', 17), 'Aceitar'))]);
  return box;
}
const tvEffect = (t) => { if (/^press[ãa]o:|sal[áa]rial.*\+|vesti[áa]rio:|mais ligad/i.test(t)) return [/sal[áa]r/i.test(t) ? 'wallet' : /ligad/i.test(t) ? 'swords' : 'flame', 'bad']; const bad = /menos|\bpior|\bcai\b|\bruim\b|[−-]\s?\d|vazi|calor|tarde da noite/i.test(t), good = /\+\s?[\dR]|mais|sobe|exposi|badala|patroc/i.test(t); return [lookup([[/p[úu]blico|est[áa]dio|arquibancada|torcida|ingresso/i, 'users'], [/patroc|marca|exposi/i, 'handshake'], [/hor[áa]rio|noite|manh|cedo|sol|calor/i, 'clock'], [/badala|fama/i, 'sparkles'], [/sal[áa]ri/i, 'wallet'], [/press[ãa]o|vesti[áa]rio|moral/i, 'flame'], [/cota|caixa|R\$/i, 'banknote'], [/energia|cansa/i, 'battery-medium']], t, ['circle-dot'])[0], bad === good ? '' : good ? 'good' : 'bad']; };

// ---------- ficha do jogador ----------
/** Uma linha para a ficha: a última nota e o que andam dizendo dele. null se a imprensa não falou nada. */
export function playerPressLine(ctx, id) {
  if (!has(ctx, 'pressInfo')) return null;
  const feed = feedOf(ctx), st = feed.find((x) => x.about?.playerId === id), g = ctx.state.press?.ratings?.[id], m = g != null && !st ? list(ask(ctx, 'matchPress')?.ratings).find((r) => r.playerId === id) : null;
  if (g == null && !st) return null;
  const o = st && outletOf(ctx, st), body = [g != null ? grade(g) : h('span', { class: 'pr-line__i' }, icon('newspaper', 18)), h('span', { class: 'row__main' }, h('span', { class: 'pr-line__t' }, st ? st.title : m?.note || 'Nota da imprensa no último jogo'), h('span', { class: 'row__sub' }, st ? [o.name, when(st)].filter(Boolean).join(', ') : 'Nota do último jogo')), st && icon('chevron-right', 17)];
  return st ? h('button', { type: 'button', class: 'card row row--tap pr-line', dataset: { act: 'press-line' }, onClick: () => openStory(ctx, st, feed.filter((x) => x.about?.playerId === id)) }, body) : h('div', { class: 'card row pr-line' }, body);
}
