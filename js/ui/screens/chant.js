// A letra do canto: uma fita pequena com o verso que a arquibancada está cantando agora, embaixo do placar.
// Um verso de cada vez: a letra vem em duas metades ("verso / resposta") e a fita troca no meio do canto, sem cortar nada.
// Com placar, legenda do lance ou faixa da rodada na tela a fita some (css/polimento.css): o recado do jogo vem primeiro.
// Quem canta e o que canta é do som (audio.onChant). Desliga em Ajustes → Som. A escolha é do aparelho.
import { h, icon } from '../kit.js';
import { audio } from '../../audio/index.js';

const KEY = 'legacyfc.letra.v1';
let on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch { /* ok */ }
export const lyricsOn = () => on;
export function setLyrics(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ok */ } }

/** Põe a fita dentro de root (o .board da partida). colors: { home, away }. Devolve quem desmonta. */
export function chantRibbon(root, colors) {
  let timer = 0, turn = 0;
  const el = h('p', { class: 'chant', hidden: true, 'aria-hidden': 'true' });      // enfeite: o canto já se ouve, e lê-lo em voz alta cobriria os lances
  root.append(el);
  const clear = () => { clearTimeout(timer); clearTimeout(turn); el.hidden = true; };
  const off = audio.onChant?.((c) => {
    clear();
    if (!c?.text || !on || audio.muted) return;
    el.style.setProperty('--t', colors[c.who] || colors.home);
    const [first, ...rest] = c.text.split(' / '), words = h('span', null, first), stay = Math.min(9, Math.max(1.5, c.seconds || 3)) * 1000;
    el.replaceChildren(h('i', null, icon('music', 13)), words);
    el.hidden = false;
    if (rest.length) turn = setTimeout(() => { words.textContent = rest.join(' '); }, stay / 2);
    timer = setTimeout(clear, stay);
  });
  return () => { clear(); off?.(); el.remove(); };
}
