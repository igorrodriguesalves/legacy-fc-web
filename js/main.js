// Entrada do jogo: carrega simulação e cena, decide entre retomar e tela de título.
import { save } from './save.js';
import { h, icon, applyClubColors } from './ui/kit.js';
import { createShell } from './ui/shell.js';
import { createOnboarding } from './ui/onboarding.js';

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
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let late = false;
  const real = (async () => {
    const { createScene } = await import('./scene/index.js');
    const scene = await createScene(canvas, { reducedMotion });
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
  let shell = null;

  async function play(st) {
    const scene = await sceneReady;
    if (!shell) shell = createShell({ ui, sim, scene, save, onNewGame: () => { shell.stop(); onboarding.open('letter'); } });
    onboarding.close();
    shell.start(st);
  }

  const onboarding = createOnboarding({ ui, sim, save, sceneReady, play });
  save.registerHot(() => (shell && shell.running ? shell.ctx.state : null));
  document.addEventListener('visibilitychange', () => sceneReady.then((s) => s.setPaused(document.hidden)));

  if (state && state.club) {
    const st = sim.migrate(state);
    applyClubColors(st.club.colors);
    await play(st);
    save.cloudLatest(); // libera a gravação na nuvem, que só começa depois de uma leitura
  } else {
    onboarding.open('title');
  }
}

save.boot(start);
