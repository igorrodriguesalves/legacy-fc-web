// Ajustes → Tela: divisão, qualidade gráfica, tela cheia e atalhos de teclado.
import { h, icon, confirmDialog } from '../kit.js';
import { view, setMode } from '../layout.js';
import { quality, setQuality, onQuality, sharp, setSharpness, onSharpness } from '../../scene/quality.js';
import { fullscreen, keysOn, setKeysOn, openHelp } from '../keys.js';
import { skyPref, setSkyMode } from '../../scene/sky-pref.js';
import { scorePref, setScorePref } from './scorebug.js';
import { scale, escalaPref, setEscala } from '../../scene/scale.js';

/** A escolha da proporção do campo (docs/ESCALA.md) fica pronta e escondida até a partida em metros estar no ar. */
const MOSTRA_PROPORCAO = true;
const SCREENS = [
  ['auto', 'wand-sparkles', 'Automático', 'A tela se divide sozinha quando você abre, fecha ou gira o aparelho.'],
  ['celular', 'smartphone', 'Celular', 'O painel sobe por cima da cena, mesmo com o aparelho aberto.'],
  ['duplo', 'columns-2', 'Dois painéis', 'Cena de um lado e painel do outro. Em pé, um em cima do outro.'],
  ['mesa', 'laptop', 'Mesa', 'Jogo na metade de cima e controles na de baixo, para o aparelho meio dobrado.'],
];
const GRAPHICS = [
  ['auto', 'wand-sparkles', 'Automática', () => `Sobe ou desce sozinha para o jogo não travar. Agora: ${{ alta: 'alta', media: 'média', baixa: 'baixa' }[quality.level]}.`],
  ['ultra', 'scan-eye', 'Ultra', () => 'Luz e materiais mais detalhados no campo, na bola e nas arquibancadas. Exige mais da placa de vídeo. Se perder fluidez, volte para Automática.'],
  ['alta', 'gem', 'Alta', () => 'Mais detalhe de perto, torcida mais rica e sombra mais fina. Pede placa de vídeo boa.'],
  ['media', 'circle-dot', 'Média', () => 'Boa imagem na maioria dos aparelhos.'],
  ['baixa', 'feather', 'Baixa', () => 'Mais leve: menos detalhe e sombra simples. A suavização das bordas muda ao abrir o jogo de novo.'],
];
/** O que a cena está desenhando agora (js/scene/quality.js); aqui só vira frase. */
const drawing = () => (sharp.width ? ` Agora: ${sharp.width} × ${sharp.height} pontos, ${Math.round(sharp.ratio / sharp.full * 100)}% da tela${sharp.samples > 1 ? `, bordas suavizadas em ${sharp.samples} amostras` : ', sem suavização de bordas'}.` : '');
const SHARP = [
  ['auto', 'wand-sparkles', 'Automática', () => `Usa a tela inteira do aparelho e só baixa se o jogo ficar lento.${drawing()}`],
  ['maxima', 'scan-eye', 'Máxima', () => `Sempre no máximo, mesmo que esquente ou perca fluidez.${drawing()}`],
  ['equilibrada', 'scale', 'Equilibrada', () => `Um pouco mais macia e mais leve.${drawing()}`],
  ['economica', 'battery-charging', 'Econômica', () => `A mais leve: gasta menos bateria e esquenta menos.${drawing()}`],
];
const HOURS = [
  ['auto', 'clock', 'Automática', 'A maquete segue o relógio do seu aparelho: quem joga de noite vê o clube de noite. Na partida vale o horário do jogo.'],
  ['manha', 'sunrise', 'Manhã', 'O clube sempre de manhã cedo.'],
  ['tarde', 'sun', 'Tarde', 'O clube sempre de tarde, com sol alto.'],
  ['noite', 'moon', 'Noite', 'O clube sempre de noite, com refletor, poste e janela acesos.'],
];

const SCORE = [
  ['lances', 'tv', 'Só nos lances', 'Campo limpo: o placar entra no gol, no começo e no fim, e some. Toque no campo para conferir.'],
  ['sempre', 'pin', 'Sempre visível', 'O placar e os outros jogos da rodada ficam por cima do campo o jogo inteiro.'],
];

const FIELD = [
  ['real', 'ruler', 'Real', 'Campo de 105 por 68 metros, como no futebol de verdade: estádio gigante e jogadores pequenos.'],
  ['antiga', 'box', 'Clássica', 'Campo de maquete: jogadores grandes, lances mais perto.'],
];
/** Troca a proporção. Só vale na carga seguinte: pergunta antes de recarregar, e a escolha antiga volta se a pessoa desistir. */
async function pickField(k, paint) {
  const old = escalaPref();
  if (!setEscala(k === 'real')) return;
  const ok = await confirmDialog({ title: 'Recarregar o jogo?', text: 'A nova proporção do campo vale depois de recarregar. O seu jogo já está salvo.', confirmLabel: 'Recarregar' });
  if (ok) { location.reload(); return; }
  setEscala(old === null ? null : old === 'real');
  paint();
}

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
  return { el: [h('div', { class: ['screens__opts', list.length === 2 && 'screens__opts--2'], role: 'group', 'aria-label': label }, opts), note], paint };
}
const head = (ic, color, text) => h('div', { class: 'screens__head' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)), h('strong', { class: 'row__title' }, text));

export function displaySection() {
  const split = picker('screen', SCREENS, () => view.pref, setMode, 'Divisão da tela');
  const gfx = picker('gfx', GRAPHICS, () => quality.pref, setQuality, 'Qualidade gráfica');
  const crisp = picker('sharp', SHARP, () => sharp.pref, setSharpness, 'Nitidez da cena');
  const score = picker('score', SCORE, scorePref, setScorePref, 'Placar na partida');
  const field = MOSTRA_PROPORCAO && picker('field', FIELD, () => escalaPref() || (scale.real ? 'real' : 'antiga'), (k) => pickField(k, () => field.paint()), 'Proporção do campo');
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
    h('div', { class: 'card screens' }, head('focus', '#2f86d6', 'Nitidez'), crisp.el),
    h('div', { class: 'card screens' }, head('goal', '#28a34a', 'Placar na partida'), score.el),
    field && h('div', { class: 'card screens' }, head('ruler', '#2f86d6', 'Proporção do campo'), field.el),
    h('div', { class: 'card screens' }, head('sparkles', '#c0568f', 'Qualidade gráfica'), gfx.el),
    h('div', { class: 'card screens' }, head('sunset', '#d7791e', 'Hora do dia no clube'), sky.el),
    h('div', { class: 'card card--flush' }, extra));
  const off = onQuality(() => { if (box.isConnected) gfx.paint(); else off(); });      // o automático mudou de nível com a folha aberta
  const offSharp = onSharpness(() => { if (box.isConnected) crisp.paint(); else offSharp(); });      // a densidade mudou com a folha aberta
  return box;
}
