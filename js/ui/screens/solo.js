// "Só o jogo": na partida ao vivo, recolhe o painel e deixa o campo na tela toda (pedido do dono, 25/12/2026).
// Fica uma barra mínima: o minuto (tocar mostra o placar, scorebug.js), pausa, velocidade e o botão que traz o menu de volta.
// A escolha é do aparelho (fora do save) e vale de uma partida para a outra.
// Ninguém fica preso: intervalo, apito final, sugestão urgente do auxiliar e tutorial trazem o painel de volta sozinhos;
// folhas (troca forçada, aviso, rodada ao vivo) abrem por cima de tudo, com ou sem painel.
// Pausa e velocidade têm uma regra só, a da tela da partida: a barra aperta os botões de verdade do painel escondido.
import { h, icon } from '../kit.js';
import { view, onLayout } from '../layout.js';
import { tutorBusy } from './tutor.js';
import { scoreAlways } from './scorebug.js';

const KEY = 'legacyfc.sojogo.v1';
let pref = false;
try { pref = localStorage.getItem(KEY) === '1'; } catch { /* sem armazenamento: começa desligado */ }
const keep = (v) => { pref = !!v; try { localStorage.setItem(KEY, pref ? '1' : '0'); } catch { /* ok */ } };
const tutor = () => { try { return tutorBusy() || !!document.querySelector('.tt-layer:not(.is-away)'); } catch { return false; } };

/**
 * Liga o modo a uma partida ao vivo. controls(): a caixa de controles do painel (pausa, velocidade).
 * score(): mostra o placar por uns segundos. Devolve { button(), sync(live), clock(texto), destroy() }. sync é chamado pela tela sempre que algo muda.
 */
export function createSolo(ctx, controls, score) {
  const frame = ctx.topSlot.parentElement;
  if (!frame) return null;
  let on = false, last = null, watch = 0;

  const real = (sel) => controls()?.querySelector(sel) || null;
  const press = (sel) => { const b = real(sel); if (b && !b.disabled) b.click(); };
  const pause = h('button', { type: 'button', class: 'btn btn--icon', dataset: { act: 'solo-pause' }, onClick: () => press('[data-act="pause"]') });
  const pace = h('button', { type: 'button', class: 'btn btn--icon solobar__x num', dataset: { act: 'solo-speed' }, onClick: () => {
    const all = [...(controls()?.querySelectorAll('[data-speed]') || [])], i = all.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    if (all.length) all[(i + 1) % all.length].click();
  } });
  const back = h('button', { type: 'button', class: 'btn solobar__back', dataset: { act: 'solo-off' }, 'aria-label': 'Mostrar o menu do jogo', onClick: () => { keep(false); sync(last); } });
  const time = h('button', { type: 'button', class: 'btn solobar__clock num', dataset: { act: 'solo-score' }, title: 'Mostrar o placar', onClick: () => score?.() });
  const bar = h('div', { class: 'solobar glass glass--strong', role: 'group', 'aria-label': 'Só o jogo' }, time, pause, pace, back);

  /** Algo na tela pede resposta ou o painel inteiro? Então ele volta, sem mexer na escolha do jogador. */
  const must = (live) => !live || live.phase !== 'play' || !!live.tip || view.split === 'mesa' || tutor();

  function paintBar() {
    const p = real('[data-act="pause"]'), paused = !!p && p.getAttribute('aria-label') === 'Continuar';
    pause.replaceChildren(icon(paused ? 'play' : 'pause', 21));
    pause.setAttribute('aria-label', paused ? 'Continuar' : 'Pausar');
    pause.classList.toggle('btn--primary', paused);
    const s = real('[data-speed][aria-pressed="true"]'), n = s ? s.dataset.speed : '1';
    pace.textContent = n + '×';
    pace.setAttribute('aria-label', `Velocidade ${n}×. Tocar muda`);
    time.hidden = scoreAlways();      // com o placar fixo, o minuto já está lá em cima
    const side = view.split === 'lado';
    if (back.dataset.side !== String(side)) { back.dataset.side = String(side); back.replaceChildren(icon(side ? 'panel-right-open' : 'panel-bottom-open', 19), 'Menu'); }
  }

  function set(v) {
    if (on === v) return;
    on = v;
    clearInterval(watch);
    if (on) {
      paintBar();
      frame.append(bar);
      // o tutorial pode começar sem a tela da partida saber: com ele na tela, o painel volta
      watch = setInterval(() => { if (!bar.isConnected) clearInterval(watch); else if (tutor()) set(false); }, 500);
    } else bar.remove();
    frame.classList.toggle('is-solo', on);
    const panel = frame.querySelector('.panel');
    if (panel) panel.inert = on;      // fora do foco e do leitor de tela enquanto está recolhido
    frame.dataset.solo = on ? 'on' : 'off';
    ctx.refreshInsets?.();      // a cena reenquadra no espaço que abriu (ou fechou)
  }

  function sync(live) {
    last = live || null;
    set(pref && !must(last));
    if (on) paintBar();
  }

  const onKey = (e) => {      // Esc no computador traz o menu de volta (cena de corte e folha aberta têm a vez antes)
    if (e.key !== 'Escape' || e.defaultPrevented || !on || document.querySelector('.sheet-layer:not(.is-closing), .cine:not(.is-out)')) return;
    e.preventDefault();
    back.click();
  };
  document.addEventListener('keydown', onKey);
  const offLayout = onLayout(() => sync(last));      // abriu, fechou ou girou o aparelho: a barra muda de canto e a mesa traz o painel

  return {
    /** Botão do painel que recolhe o menu. A tela põe na barra de controles a cada redesenho. */
    button: () => (view.split === 'mesa' ? null : h('button', {
      type: 'button', class: 'btn btn--icon solo-go', dataset: { act: 'solo' }, 'aria-label': 'Só o jogo: esconder o menu', title: 'Só o jogo: esconder o menu',
      onClick: () => { keep(true); sync(last); },
    }, icon('maximize-2', 20))),
    sync,
    clock(text) { if (time.textContent !== text) { time.textContent = text; time.setAttribute('aria-label', `${text} de jogo. Mostrar o placar`); } },
    get on() { return on; },
    destroy() { document.removeEventListener('keydown', onKey); offLayout(); set(false); delete frame.dataset.solo; last = null; },
  };
}
