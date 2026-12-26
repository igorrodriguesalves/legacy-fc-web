// Entrada do jogo: carrega simulação e cena, decide entre retomar e tela de título.
import { save, playable } from './save.js';
import { h, icon, applyClubColors } from './ui/kit.js';
import { createShell } from './ui/shell.js';
import { createOnboarding } from './ui/onboarding.js';
import { offerOnTitle } from './ui/screens/backup.js';
import { openRecovery } from './ui/screens/saves.js';
import { startPwa } from './pwa.js';

const canvas = document.getElementById('scene');
const ui = document.getElementById('ui');
const SCENE_TIMEOUT = 12000;

/** Substituto da cena para quando não há WebGL ou a biblioteca não carregou. */
function nullScene() {
  return {
    sync() {}, setMode() {}, focus() {}, onPick: null, setInsets() {}, setPaused() {}, dispose() {},
    playHighlight: () => Promise.resolve(),
    anchors: () => [],
  };
}

async function loadScene() {
  if (new URLSearchParams(location.search).get('cena') === '0') { document.documentElement.classList.add('no-scene'); return nullScene(); }   // só a interface: dev/dobravel.html
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let late = false;
  const real = (async () => {
    const { createScene } = await import('./scene/index.js');
    const scene = await createScene(canvas, { reducedMotion, deferMatch: true });
    if (late) scene.dispose();
    return scene;
  })();
  try {
    return await Promise.race([
      real,
      new Promise((_, no) => setTimeout(() => { late = true; no(new Error('a cena demorou demais')); }, SCENE_TIMEOUT)),
    ]);
  } catch (err) {
    console.info('Sem cena 3D, segue só com a interface:', err && err.message);
    document.documentElement.classList.add('no-scene');
    return nullScene();
  }
}

async function start({ state } = {}) {
  let sim;
  try {
    sim = await import('./sim/index.js');
  } catch (err) {
    console.error(err);
    ui.append(h('div', { class: 'fatal glass glass--strong' }, icon('triangle-alert', 28), h('strong', null, 'O jogo não carregou'), h('span', { class: 'muted' }, 'Confira a conexão e recarregue a página.')));
    return;
  }

  const sceneReady = loadScene();
  if (/[?&]medidor=1\b/.test(location.search)) import('./ui/medidor.js').then((m) => m.openMeter(sceneReady)).catch((err) => console.warn('Medidor:', err?.message || err));      // docs/DESEMPENHO.md
  // O título já responde enquanto a transmissão é preparada. Quem toca logo em Continuar usa a mesma promessa.
  sceneReady.then((scene) => {
    if (scene.prepareMatch) requestAnimationFrame(() => requestAnimationFrame(() => scene.prepareMatch().catch(() => {})));
  });
  let shell = null;

  async function play(st) {
    let scene = await sceneReady;
    if (!shell && scene.prepareMatch) {
      let timer;
      try {
        await Promise.race([scene.prepareMatch(), new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('a transmissão demorou demais')), SCENE_TIMEOUT); })]);
      } catch (err) {
        console.info('Sem cena 3D, segue só com a interface:', err?.message);
        scene.dispose(); scene = nullScene(); document.documentElement.classList.add('no-scene');
      } finally { clearTimeout(timer); }
    }
    if (!shell) shell = createShell({ ui, sim, scene, save, onNewGame: () => { shell.stop(); onboarding.open('letter'); }, onImport: swap });
    onboarding.close();
    try { shell.start(st); } catch (err) {
      console.error(err);
      try { shell.stop(); } catch { /* parou no meio */ }
      recover({ raw: save.keepBad(st) });
    }
  }

  /** O save não abre: nunca tela em branco, e nada é apagado. */
  function recover({ reason, raw } = {}) {
    openRecovery({ ui, sim, save, reason, raw, onOpen: swap, onNew: () => onboarding.open('letter') });
  }

  /** Troca o jogo aberto pelo que veio de outro lugar (js/ui/screens/backup.js). */
  function swap(st) { if (shell && shell.running) shell.stop(); return play(st); }

  const onboarding = createOnboarding({ ui, sim, save, sceneReady, play, onTrouble: (found) => { onboarding.close(); recover(found); } });
  offerOnTitle({ ui, sim, save, onImport: swap });
  startPwa({ onReload: () => { if (shell && shell.running) save.write(shell.ctx.state); } }); // só fora do Claude
  save.registerHot(() => (shell && shell.running ? shell.ctx.state : null));
  document.addEventListener('visibilitychange', () => sceneReady.then((s) => s.setPaused(document.hidden)));

  if (state && state.club) {
    const raw = JSON.stringify(state);
    let st = null;
    try { st = playable(sim, state); applyClubColors(st.club.colors); } catch (err) {
      console.info('Estado da republicação não abre:', err && err.message);
      recover({ reason: err.message, raw: save.keepBad(JSON.parse(raw)) });
      return;
    }
    await play(st);
    save.cloudLatest(); // adianta a leitura da nuvem; js/save.js nunca grava lá sem ter lido
  } else {
    onboarding.open('title');
  }
}

save.boot(start);
