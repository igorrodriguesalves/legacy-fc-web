// Ajustes → Som: volumes por grupo, mudo, música, onde se ouve, narração e vibração. Tudo fica guardado no aparelho.
import { h, icon } from '../kit.js';
import { audio } from '../../audio/index.js';
import { lyricsOn, setLyrics } from './chant.js';

const VOLUMES = [
  ['master', 'sliders-horizontal', '#2f86d6', 'Geral'],
  ['crowd', 'megaphone', '#d7791e', 'Torcida', 'Canto, vaia e o murmúrio'],
  ['drums', 'drum', '#c0892b', 'Bateria', 'Surdo, caixa e a charanga'],
  ['fx', 'goal', '#1f9d63', 'Campo', 'Bola, apito, gritos, fogos e o clube'],
  ['ui', 'pointer', '#12989a', 'Interface', 'Toques, avisos e vinhetas'],
  ['music', 'music', '#c2457a', 'Música', 'Roda de samba nos menus'],
];
const EXAMPLES = new Set(['crowd', 'drums', 'fx', 'ui']);
const PLACES = [['speaker', 'smartphone', 'Alto-falante'], ['phones', 'headphones', 'Fone']];

const tile = (color, ...kids) => h('span', { class: 'tile', style: { '--tile': color } }, ...kids);
const flip = (id, label, onClick) => h('button', { id, class: 'switch', type: 'button', role: 'switch', 'aria-label': label, onClick }, h('i'));
const line = (left, title, sub, end) => h('div', { class: 'row' }, left, h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, title), sub && h('span', { class: 'row__sub' }, sub)), h('span', { class: 'row__end' }, end));

/** Cartão pronto para a folha de Ajustes, ou null se o navegador não tem nada a ajustar. */
export function soundSection() {
  const paints = [];
  const paint = () => paints.forEach((fn) => fn());
  const toggle = (id, label, get, set) => {
    const el = flip(id, label, () => { set(!get()); paint(); });
    paints.push(() => el.setAttribute('aria-checked', String(!!get())));
    return el;
  };

  function volume([group, ic, color, label, sub]) {
    const id = group === 'master' ? 'set-volume' : 'set-volume-' + group, isMusic = group === 'music', out = h('strong', { class: 'num' });
    const input = h('input', {
      id, class: 'slider', type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Volume: ' + label,
      onInput: () => {
        const v = Number(input.value) / 100;
        audio.setMix({ [group]: v });
        if (audio.muted && v > 0) audio.setMuted(false);
        if (isMusic && v > 0 && !audio.music) audio.setMusic(true);
        paint();
      },
      onChange: () => audio.preview(group),
    });
    input.value = Math.round(audio.mix[group] * 100);
    paints.push(() => {
      const off = audio.muted || (isMusic && !audio.music);
      out.textContent = isMusic && !audio.music ? 'Desligada' : input.value + '%';
      input.style.setProperty('--v', input.value + '%');
      input.setAttribute('aria-valuetext', out.textContent);
      input.classList.toggle('is-off', off);
    });
    return h('div', { class: 'row' }, tile(color, icon(ic)),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title volume__t' }, label, out), sub && h('span', { class: 'row__sub' }, sub), input),
      EXAMPLES.has(group) && h('span', { class: 'row__end' }, h('button', { type: 'button', class: 'btn btn--icon', 'aria-label': 'Ouvir um exemplo: ' + label, dataset: { act: 'hear-' + group, sound: 'none' }, onClick: () => { audio.unlock(); audio.preview(group); } }, icon('play', 17))),
      isMusic && h('span', { class: 'row__end' }, toggle('set-music', 'Música nos menus', () => audio.music, (on) => audio.setMusic(on))));
  }
  function where() {
    const picks = PLACES.map(([kind, ic, label]) => h('button', { type: 'button', id: 'set-output-' + kind, onClick: () => { audio.setOutput(kind); paint(); } }, icon(ic, 16), label));
    paints.push(() => PLACES.forEach(([kind], i) => picks[i].setAttribute('aria-pressed', String(audio.output === kind))));
    return h('div', { class: 'row' }, tile('#5d6bd8', icon('speaker')),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Onde você ouve'), h('div', { class: 'segmented', role: 'group', 'aria-label': 'Onde você ouve', style: { marginTop: '6px' } }, picks)));
  }

  const rows = [];
  if (audio.supported) {
    const face = tile('#8a5cf0');
    paints.push(() => face.replaceChildren(icon(audio.muted ? 'volume-x' : 'volume-2')));
    rows.push(line(face, 'Som do jogo', null, toggle('set-mute', 'Som do jogo', () => !audio.muted, (on) => { audio.setMuted(!on); audio.unlock(); })), ...VOLUMES.map(volume), where());
    rows.push(line(tile('#c2457a', icon('music')), 'Letra do canto', 'Na partida, o verso que a torcida está cantando', toggle('set-lyrics', 'Letra do canto', lyricsOn, setLyrics)));
  }
  if (audio.canNarrate) {
    rows.push(line(tile('#d7791e', icon('radio')), 'Narração de rádio', audio.narrationSilent ? 'Este aparelho não tem voz em português' : 'Fala os gols, as expulsões, o intervalo e o fim',
      toggle('set-narration', 'Narração de rádio', () => audio.narration, (on) => audio.setNarration(on))));
  }
  if (audio.canVibrate) rows.push(line(tile('#7a8a94', icon('vibrate')), 'Vibração', 'No gol, no apito final e no título', toggle('set-vibration', 'Vibração', () => audio.vibration, (on) => audio.setVibration(on))));
  if (!rows.length) return null;
  paint();
  return h('div', { class: 'card card--flush' }, rows);
}
