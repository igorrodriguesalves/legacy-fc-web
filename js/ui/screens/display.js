// Ajustes → Tela: divisão, qualidade gráfica, tela cheia e atalhos de teclado.
import { h, icon } from '../kit.js';
import { view, setMode } from '../layout.js';
import { quality, setQuality, onQuality } from '../../scene/quality.js';
import { fullscreen, keysOn, setKeysOn, openHelp } from '../keys.js';
import { skyPref, setSkyMode } from '../../scene/sky-pref.js';

const SCREENS = [
  ['auto', 'wand-sparkles', 'Automático', 'A tela se divide sozinha quando você abre, fecha ou gira o aparelho.'],
  ['celular', 'smartphone', 'Celular', 'O painel sobe por cima da cena, mesmo com o aparelho aberto.'],
  ['duplo', 'columns-2', 'Dois painéis', 'Cena de um lado e painel do outro. Em pé, um em cima do outro.'],
  ['mesa', 'laptop', 'Mesa', 'Jogo na metade de cima e controles na de baixo, para o aparelho meio dobrado.'],
];
const GRAPHICS = [
  ['auto', 'wand-sparkles', 'Automática', () => `Sobe ou desce sozinha para o jogo não travar. Agora: ${{ alta: 'alta', media: 'média', baixa: 'baixa' }[quality.level]}.`],
  ['alta', 'gem', 'Alta', () => 'Imagem e sombras mais nítidas. Pede placa de vídeo boa.'],
  ['media', 'circle-dot', 'Média', () => 'Boa imagem na maioria dos aparelhos.'],
  ['baixa', 'feather', 'Baixa', () => 'Mais leve: menos detalhe e sombra simples. A suavização das bordas muda ao abrir o jogo de novo.'],
];
const HOURS = [
  ['auto', 'clock', 'Automática', 'A maquete segue o relógio do seu aparelho: quem joga de noite vê o clube de noite. Na partida vale o horário do jogo.'],
  ['manha', 'sunrise', 'Manhã', 'O clube sempre de manhã cedo.'],
  ['tarde', 'sun', 'Tarde', 'O clube sempre de tarde, com sol alto.'],
  ['noite', 'moon', 'Noite', 'O clube sempre de noite, com refletor, poste e janela acesos.'],
];

/** Grade de escolhas com ícone e uma frase que explica a atual. */
function picker(id, list, now, pick, label) {
  const note = h('p', { class: 'muted screens__note', 'aria-live': 'polite' });
  const opts = list.map(([k, ic, text]) => h('button', { class: 'screens__opt', type: 'button', id: `${id}-${k}`, onClick: () => { pick(k); paint(); } }, icon(ic, 21), h('span', null, text)));
  function paint() {
    list.forEach(([k, , , text], i) => {
      opts[i].setAttribute('aria-pressed', String(now() === k));
      if (now() === k) note.textContent = typeof text === 'function' ? text() : text;
    });
  }
  paint();
  return { el: [h('div', { class: 'screens__opts', role: 'group', 'aria-label': label }, opts), note], paint };
}
const head = (ic, color, text) => h('div', { class: 'screens__head' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)), h('strong', { class: 'row__title' }, text));

export function displaySection() {
  const split = picker('screen', SCREENS, () => view.pref, setMode, 'Divisão da tela');
  const gfx = picker('gfx', GRAPHICS, () => quality.pref, setQuality, 'Qualidade gráfica');
  const sky = picker('sky', HOURS, () => skyPref.mode, setSkyMode, 'Hora do dia na maquete do clube');
  const row = (ic, color, title, sub, end, attrs) => h(attrs ? 'button' : 'div', { class: ['row', attrs && 'row--tap'], ...(attrs || {}) }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, title), sub && h('span', { class: 'row__sub' }, sub)), h('span', { class: 'row__end' }, end));
  const keys = h('button', { class: 'switch', type: 'button', role: 'switch', id: 'set-keys', 'aria-label': 'Atalhos do teclado', 'aria-checked': String(keysOn()), onClick: () => { setKeysOn(!keysOn()); keys.setAttribute('aria-checked', String(keysOn())); } }, h('i'));
  const extra = [
    fullscreen.can && row('maximize', '#2f86d6', 'Tela cheia', null, icon('chevron-right', 18), { type: 'button', id: 'set-full', onClick: () => fullscreen.toggle() }),
    h('div', { class: 'only-mouse' }, row('keyboard', '#7b5cd6', 'Atalhos do teclado', 'Desligue se atrapalharem o leitor de tela', keys)),
    h('div', { class: 'only-mouse' }, row('circle-help', '#d7791e', 'Ver os atalhos', 'Tecla ?', icon('chevron-right', 18), { type: 'button', id: 'set-help', onClick: openHelp })),
  ];
  const box = h('div', { class: 'stack' },
    h('div', { class: 'card screens' }, head('monitor-smartphone', '#12989a', 'Tela'), split.el),
    h('div', { class: 'card screens' }, head('sparkles', '#c0568f', 'Qualidade gráfica'), gfx.el),
    h('div', { class: 'card screens' }, head('sunset', '#d7791e', 'Hora do dia no clube'), sky.el),
    h('div', { class: 'card card--flush' }, extra));
  const off = onQuality(() => { if (box.isConnected) gfx.paint(); else off(); });      // o automático mudou de nível com a folha aberta
  return box;
}
