// Contratação como cena: o reforço na sala do treinador, com a camisa do clube, o aperto de mão, os flashes e a manchete.
// A compra já valeu antes da cena (sim.buyPlayer); aqui só se festeja. O botão está ativo desde o começo e fechar serve para pular.
// A manchete é a notícia que a própria simulação publicou (state.news); sem ela, a cena sai sem jornal.
import { h, s, icon, openSheet, ovrBadge, clubBadge } from '../kit.js';
import { face } from '../portrait.js';
import { bigHead } from '../face.js';
import { audio } from '../../audio/index.js';
import { nickOf, years, POS_NAME, shirt } from './squad.js';
import { office } from './talk-room.js';

/** O aperto de mão, num selo nas cores do clube. */
const shake = ({ primary, secondary }) => h('div', { class: 'sg-shake', 'aria-hidden': 'true' }, s('svg', { viewBox: '0 0 48 48', width: 58, height: 58 },
  s('circle', { cx: 24, cy: 24, r: 23, fill: primary }), s('circle', { cx: 24, cy: 24, r: 21.5, fill: 'none', stroke: secondary, 'stroke-width': 1.5, opacity: 0.8 })), h('i', null, icon('handshake', 32)));

/** r: resposta de sim.buyPlayer ({ player }). */
export function signingScene(ctx, r) {
  const p = r.player, { club, news } = ctx.state, c = club.colors;
  const head = news?.[0]?.kind === 'squad' && news[0].text.includes(p.nick) ? news[0].text : '';
  const stage = h('div', { class: 'tk-stage sg-stage', dataset: { state: 'signing' }, style: { '--mood': c.primary } }, office(c),
    h('div', { class: 'tk-fig' }, h('div', { class: 'tk-fig__b' }, h('span', { class: 'tk-fig__s' }, shirt(c, 104)),
      h('span', { class: 'tk-fig__h' }, face(p, { size: 58, mood: 'elated', crop: 'head', live: true, class: 'rf--pop' }) || bigHead(p, { size: 58, morale: 90, colors: c })))),
    h('div', { class: 'sg-t' }, h('span', { class: 'sg-k' }, 'Reforço'), h('strong', null, nickOf(p)), h('span', { class: 'sg-w' }, `${POS_NAME[p.pos]}, ${years(p.age)}`, ovrBadge(p.ovr))),
    shake(c), h('i', { class: 'sg-flash', 'aria-hidden': 'true' }), h('i', { class: 'sg-flash sg-flash--2', 'aria-hidden': 'true' }), h('i', { class: 'sg-flash sg-flash--3', 'aria-hidden': 'true' }));
  audio.cue({ type: 'press', kind: 'signing' });
  return openSheet({
    title: 'Contrato assinado', variant: 'talk',
    content: h('div', { class: 'tk sg' }, stage, head && h('div', { class: 'mw-clip sg-clip' }, h('div', { class: 'mw-clip__top' }, h('strong', null, 'Jornal da cidade'), clubBadge({ ...club, isPlayer: true }, 20)), h('strong', { class: 'mw-clip__h' }, head))),
    actions: [{ label: 'Bem-vindo ao clube', kind: 'primary', icon: 'handshake' }],
  });
}
