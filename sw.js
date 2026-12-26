// Service worker do Legacy FC: abre o jogo sem internet e nunca prende o jogador numa versão velha.
// Só é registrado por js/pwa.js, fora do Claude. Como funciona:
//   - Com conexão, página, módulos e CSS vêm sempre da rede (conferidos no servidor, sem confiar no cache do navegador).
//   - Sem conexão, a página inteira sai da cópia guardada: uma versão só, completa, nunca metade de cada.
//   - Cada versão tem o seu cache. A nova é baixada por inteiro antes de assumir (só o que mudou desce de novo) e, quando
//     assume, a antiga é apagada. Quem decide a hora é o jogador, pelo aviso "Nova versão disponível".
// tools/pack.mjs preenche as três constantes abaixo. Vazias (pasta servida sem empacotar), o jogo vai sendo guardado
// conforme é usado, e continua funcionando sem internet.
const VERSION = "4a7a9efa7d";
const FILES = {"assets/audio/aplauso-2.mp3":"e87cb4d343347c53","assets/audio/aplauso-poucos.mp3":"cbfbd78f8c804a5e","assets/audio/aplauso.mp3":"0233f1bdb871940f","assets/audio/bafo.mp3":"4dc0b6d3842374b9","assets/audio/bateria-cheia.mp3":"b341ca9179a9324c","assets/audio/bateria.mp3":"6c6e110f0c5be8cf","assets/audio/bola-murcha.mp3":"940b77276d6be03e","assets/audio/chute-1.mp3":"06a16ddc142f317d","assets/audio/chute-2.mp3":"fb2166d558179b16","assets/audio/coletiva.mp3":"a2d3b6b84dc47cbf","assets/audio/conversa.mp3":"d54ba696a422c7d2","assets/audio/estadio-fundo.mp3":"36f5221bde77819d","assets/audio/gol-festa.mp3":"d307930c98a3143b","assets/audio/gol-multidao.mp3":"a3295b009feb40db","assets/audio/gol-turma-2.mp3":"11c4afe187d29485","assets/audio/gol-turma.mp3":"9dfd9f3a664cfa4f","assets/audio/manifesto.json":"c542fc1928d151e2","assets/audio/mineirao-comemoracao.mp3":"37b9f7ccc37fac66","assets/audio/passe.mp3":"0788ed450037928d","assets/audio/risada.mp3":"ed155c01d2c7da39","assets/audio/torcida-laco.mp3":"9c6113b79bca61a9","css/club.css":"9805e5d96fed6b88","css/comercial.css":"4e22a34a2273c2af","css/desktop.css":"f5e7e7f4d4a0a53f","css/gestao.css":"8847cde2647cbca1","css/glass.css":"3c2a13220c880550","css/guia.css":"a426826ad118fc65","css/imprensa.css":"18688724098173de","css/legado.css":"4a273b55dcac83a0","css/mundo.css":"fa58eaeb2ef6a1a1","css/polimento.css":"74ec475d86bbc8eb","css/rostos.css":"62a03abd40d89ede","css/screens.css":"64c214384e10ec25","css/shell.css":"9804bcb706212908","css/tutor.css":"f081866df3d5bb99","css/vitrine.css":"79d44455eec52219","icons/favicon.svg":"f1560223e37c086e","icons/icon-192.png":"50c2e3c5dbda27dd","./":"06952766a46c62a6","js/audio/bank.js":"f76f26e7be271aaa","js/audio/bridge.js":"3318704b7e12a08a","js/audio/chorus.js":"be99587f26bb64a0","js/audio/club.js":"117e189d28629299","js/audio/cuts.js":"0752f35f3388c8c6","js/audio/drama.js":"b67ba08e2d765c2a","js/audio/drums.js":"2b03adb0d5e92ad6","js/audio/dsp.js":"5e3200f8807ce93b","js/audio/effects.js":"000c6a3540305025","js/audio/engine.js":"5bf3da79267b3974","js/audio/field.js":"06c716e31ab3cd06","js/audio/front.js":"1d33f43bccf8f9ed","js/audio/haptics.js":"7bad63b672f80b0e","js/audio/index.js":"2b1ac5e3de30324b","js/audio/keyplay.js":"641bf073d8e2b105","js/audio/life.js":"f61a77854796b7bd","js/audio/match.js":"c882ac2f63b56444","js/audio/music.js":"30309c84c55bf5ed","js/audio/palette.js":"070913f32987f182","js/audio/prefs.js":"f93835c08c14a3e5","js/audio/press.js":"5e4ceacb5adeb3c5","js/audio/prizes.js":"74a904ec5ac5cf82","js/audio/radio.js":"5df0507eb286cb71","js/audio/recipes.js":"d2480d520f99d3a8","js/audio/rewards.js":"3d133e6ad2d160dd","js/audio/songbook.js":"932a18acd07af6bd","js/audio/stings.js":"dae897ca079091b4","js/audio/talkroom.js":"c554b1554a55c028","js/audio/tapes.js":"ac6c8cf0d3a92ba9","js/audio/touch.js":"311c2edbda17f3f8","js/audio/ui.js":"bb0cb75692df1203","js/audio/voices.js":"d90ebd15cf40f830","js/audio/worker.js":"cb9458486f14ba58","js/audio/world.js":"795350846b503bda","js/main.js":"8533c9b51b262a93","js/pwa.js":"02fbea868d6edb12","js/save.js":"8a2d47d567f290a5","js/scene/actors-body.js":"b7abac73432683bd","js/scene/actors-daily.js":"5c6d2a4bb1bf9263","js/scene/actors-look-mat.js":"d74f78399c88c35e","js/scene/actors-look-mesh.js":"356ef590c6365ac8","js/scene/actors-look.js":"b21a1fc8dd147f5b","js/scene/actors-moves.js":"4c0d7e2d17ec51e2","js/scene/actors.js":"e44385df6bac1a97","js/scene/appearance.js":"d8de950e8d5fed94","js/scene/ball.js":"56c02a419fe851bb","js/scene/brands.js":"29886bf8ded68c8a","js/scene/buildings-near-art.js":"83748fa00dca240e","js/scene/buildings-near-furniture.js":"9a023f435dc8d6ed","js/scene/buildings-near-kit.js":"ab6bfdb5be1b61d9","js/scene/buildings-near-mat.js":"c8c159bf9c9f8914","js/scene/buildings-near-props.js":"6784099c5103709c","js/scene/buildings-near-site.js":"772d048f630a74f6","js/scene/buildings-near.js":"dfbf720eb3e6c2cb","js/scene/buildings.js":"9a735342b78632b0","js/scene/camera.js":"03d4858cbb621a04","js/scene/city-folk.js":"97a49ff42bd2c49c","js/scene/city-kit.js":"89dea27c777802bc","js/scene/city-mesh.js":"8a91019c2cecd9c5","js/scene/city-move.js":"4b9768fe3a78be58","js/scene/city-names.js":"ca785c47fa19ce44","js/scene/city-near-cars.js":"8498ce3216ee2dfe","js/scene/city-near-kit.js":"a668f9fd6ea345de","js/scene/city-near-street.js":"fa6f2e8f0f89e28d","js/scene/city-near.js":"b7e764291a3f2104","js/scene/city-plan.js":"030ac05b3d85f9c9","js/scene/city.js":"097503f95a000426","js/scene/crowd-atlas.js":"e16e1d7752ecad50","js/scene/crowd-brain.js":"ecd8d9714c2ea541","js/scene/crowd-clips.js":"6248e0564a7a6c35","js/scene/crowd-cloth.js":"c9e1731ee3441bc2","js/scene/crowd-far.js":"75a4e40feb86e0c3","js/scene/crowd-gear.js":"97b042750a699bac","js/scene/crowd-life.js":"b69ef943167b5512","js/scene/crowd-mass.js":"c164e3355c704ac3","js/scene/crowd-org.js":"4d724d874d364768","js/scene/crowd-poses.js":"23d9a21fe1232145","js/scene/crowd-raiz.js":"3514b6a4196207af","js/scene/crowd-show-air.js":"40ab562d0243fe91","js/scene/crowd-show-cards.js":"264c243780ac898c","js/scene/crowd-show-cloth.js":"a9749fe874b0a2d5","js/scene/crowd-show-night.js":"765432dc92c619ad","js/scene/crowd-show-seats.js":"e80a268c801fea1f","js/scene/crowd-walk.js":"a45d00b7a6bf9d38","js/scene/crowd.js":"08c89bd728adb2c0","js/scene/cutscenes-events.js":"5c0bde2d3db4ab41","js/scene/cutscenes-game.js":"ca8bb4ebe40f05f7","js/scene/cutscenes-goal.js":"bb15d7fadda71415","js/scene/cutscenes-party-rites.js":"163f5c1e7a1146c1","js/scene/cutscenes-party.js":"6326789285ea0269","js/scene/cutscenes-poses.js":"580ffaccec5089b5","js/scene/cutscenes-press.js":"ac28fdc8df6679ae","js/scene/cutscenes-staging.js":"59fc618c74866da1","js/scene/cutscenes.js":"ec8d6705e047efd3","js/scene/director/ballsim.js":"e1c64cc36597e648","js/scene/director/brain.js":"1c2263992c8b5216","js/scene/director/const.js":"6c5b5181f6b07b8d","js/scene/director/director.js":"602ca66887ceef6b","js/scene/director/fallback.js":"175a22e6f50a71bb","js/scene/director/gestures.js":"1c8b8b42a1097cfa","js/scene/director/keyplays-life.js":"813384fb8ca68423","js/scene/director/keyplays.js":"a462ad4c205a8884","js/scene/director/keyrule.js":"eac3b6adf588040f","js/scene/director/plays.js":"feaf050e03113299","js/scene/director/replay.js":"bc13321a139948b7","js/scene/director/shots.js":"50d226e909693cea","js/scene/director/squad.js":"0e97a43b105f7933","js/scene/director/stub.js":"0dbd559fe18e7882","js/scene/director/tv-frame.js":"ee1d535a98a8e651","js/scene/director/tv-replay.js":"67a2c0efefcf2791","js/scene/director/tv.js":"bb68a06ca4ad27df","js/scene/dog.js":"d691af319ec3c78b","js/scene/fx.js":"1f28a938096d55ba","js/scene/geo.js":"12f93fad0b9132a6","js/scene/index.js":"0856f017da9fb200","js/scene/keyplays-fx.js":"06df50c3e8eb4865","js/scene/layout.js":"80689c0c0b65e3d8","js/scene/life-brand.js":"6148335fa98c49c3","js/scene/life-core.js":"5c05b5e0fed3e525","js/scene/life-inside.js":"c7d442f2684d1a89","js/scene/life-outside.js":"ae3c278d5c508a7d","js/scene/life-pitch.js":"c8e0e910dd76c1f6","js/scene/life-press.js":"40d61b374a75a0dc","js/scene/life-rooms.js":"1fa71b7c1b2008c5","js/scene/life.js":"6c3a913a7694a91b","js/scene/mascot-costumes.js":"b4a418da98860f11","js/scene/match.js":"9dfed562d1692fff","js/scene/matchday-break.js":"af36de76960794c9","js/scene/matchday-rule.js":"d1e3bd4eb591cad6","js/scene/matchday-scenes.js":"a8b614e2aedc4919","js/scene/matchday-walk.js":"99379788c6fab39e","js/scene/moves-daily-care.js":"97d36cb2e129afd4","js/scene/moves-daily-gym.js":"f47f07db131328bb","js/scene/moves-daily-kit.js":"b7b3e782ac0ad3af","js/scene/moves-daily-locker.js":"d44e07339f58af68","js/scene/moves-daily-pitch.js":"dc08dd54d223679f","js/scene/moves-daily-props.js":"b504de239366354c","js/scene/moves-daily-room.js":"b73d159974820c5d","js/scene/moves-daily-town.js":"eac95e8d08c06afd","js/scene/moves-daily-week.js":"9b1d9f3145736ba6","js/scene/moves-daily.js":"a2d5c46f13dacf10","js/scene/moves-play-contact.js":"e050e0636c1648aa","js/scene/moves-play-control.js":"ef78545325ef06ee","js/scene/moves-play-defense.js":"c018c20b4a8e5ba5","js/scene/moves-play-dribble.js":"258085392602e57e","js/scene/moves-play-hits.js":"0d7d071b18dabf5c","js/scene/moves-play-keeper.js":"e9cdc152528501eb","js/scene/moves-play-kit.js":"c1f273acdb20d26c","js/scene/moves-play-pass.js":"3a3e18f7f450cde2","js/scene/moves-play-react.js":"6a38635756195e19","js/scene/moves-play-set.js":"5d0759a21f14ddcb","js/scene/moves-play-shot.js":"c38a6a4649dadf2d","js/scene/moves-play.js":"75bacf810e74d438","js/scene/moves-play2-contact.js":"c06310a8bdeb1936","js/scene/moves-play2-kit.js":"cdf03763a0afe987","js/scene/moves-play2-loco.js":"0e2b439b0910f9a2","js/scene/moves-play2-react.js":"7aecc01a08a5aeba","js/scene/moves-play2-ref.js":"52eaad8ac4366277","js/scene/moves-play2.js":"71c98d7a5abb694d","js/scene/moves-show-bench.js":"d8acb3233a0179b0","js/scene/moves-show-dance.js":"6b1f06decd4bdb35","js/scene/moves-show-goal.js":"3c4a53caf9f0460a","js/scene/moves-show-grief.js":"5f582e99acacd103","js/scene/moves-show-ref.js":"b2704a854c675223","js/scene/moves-show-rig.js":"7d3bd1711d3e532e","js/scene/moves-show-rite.js":"2337ede801ef4aee","js/scene/moves-show.js":"d13b9530503a9b45","js/scene/nature.js":"da18e0daf3a5ae33","js/scene/people.js":"bf37e1c97e5ae8e8","js/scene/press-kit.js":"1008bbf5d8878eb9","js/scene/press-mesh.js":"93b138350559bb8a","js/scene/press-poses.js":"babd048fc89121a4","js/scene/press-set.js":"2a9c9ba586f315a8","js/scene/press.js":"00a2dbf71c0650e1","js/scene/props.js":"2dc91222dbe2b658","js/scene/quality.js":"bf19a4b5b0355991","js/scene/scale.js":"b6ebe429069b9674","js/scene/show-things.js":"9d92f8090966076b","js/scene/showcase.js":"4a7e6194afc73cb7","js/scene/sky-dome.js":"796a731f1e9fb687","js/scene/sky-lamps.js":"c1735db0ff1a66a6","js/scene/sky-pref.js":"505ed05da869fb68","js/scene/sky-rain.js":"d3227c80cb05818e","js/scene/sky-recipe.js":"6d77866121a13b13","js/scene/sky.js":"97d680031a841974","js/scene/stadium-ads.js":"f7439dad5d00dec3","js/scene/stadium-big.js":"416f72b18692516c","js/scene/stadium-field.js":"797cae2ef05c9cef","js/scene/stadium-goal.js":"5013da314a944068","js/scene/stadium-kit.js":"28677f5755fb95a3","js/scene/stadium-light.js":"b78b09d18e93e1e8","js/scene/stadium-near-kit.js":"1faecabd8f7a336e","js/scene/stadium-near.js":"65643bfbb244830c","js/scene/stadium-real-high.js":"949db5cb482a73d9","js/scene/stadium-real-kit.js":"83fdcd1afaf79f01","js/scene/stadium-real-mat.js":"eead76581cf54118","js/scene/stadium-small.js":"74712c7286a8e938","js/scene/stadium-tent.js":"1fb843c032844b37","js/scene/stadium-turf.js":"b5160df569dc356b","js/scene/stadium.js":"b654a952bf91c25a","js/scene/terrain-near.js":"584afad9cad85258","js/scene/terrain.js":"6bc66a9b7b475ea8","js/scene/three.js":"b547dc3fafcdf33b","js/sim/board.js":"b8eba9ee71324f33","js/sim/bonds.js":"5b85d31f337ee08b","js/sim/brief.js":"d2c3f654d2c4653b","js/sim/buildings.js":"d06817d2df38b440","js/sim/commercial-branding.js":"8c0e18b37b96322a","js/sim/commercial-data.js":"87f70a88e469b7b0","js/sim/commercial-events.js":"b30fff7219a647ea","js/sim/commercial-members.js":"2aae2c32331c0e85","js/sim/commercial-sponsors.js":"5cad7cf024b89e30","js/sim/commercial-world.js":"204b842b951e670a","js/sim/commercial.js":"09d894868895c2d0","js/sim/constants.js":"c0b3f8d724014d45","js/sim/contracts.js":"438e53f7e549bf5e","js/sim/debt.js":"3d1bded4df0dbfc7","js/sim/dilemmas.js":"67ae5619aba942aa","js/sim/economy.js":"570811e48f3ef4aa","js/sim/engine.js":"2aa0a5286acff160","js/sim/events.js":"a81cab4ec4b5de51","js/sim/history-data.js":"1fb3bb4c17a51b7e","js/sim/history.js":"3c4dae0afc0f95a9","js/sim/index.js":"9dece4b994d956e9","js/sim/league.js":"9cf750d724b8f426","js/sim/lineup.js":"3ce5609ef75618d4","js/sim/live.js":"9b63b42e6d1138a7","js/sim/market.js":"e905c03595b35b3a","js/sim/mascot.js":"0bad17c59b2bda4d","js/sim/match.js":"fbfc1902aca938c6","js/sim/names.js":"d3d48e87b3ad31ea","js/sim/narration.js":"2f7a48a5d091d70e","js/sim/players.js":"8777b8378727ed9e","js/sim/press-core.js":"556332497fc522ad","js/sim/press-data.js":"269c0a6b1840a8d8","js/sim/press-deals.js":"20bd205a72827a23","js/sim/press-facts.js":"d0cae34be98f2de2","js/sim/press-hooks.js":"62a60960bc0c299c","js/sim/press-match.js":"8e531a06ee785797","js/sim/press-room.js":"0e774cd9adc71a32","js/sim/press-rumors.js":"2369950a388e61e5","js/sim/press-talk.js":"4f02b42d50fab388","js/sim/press-text.js":"6f1a673817b748e3","js/sim/press-week-text.js":"400c42974373a947","js/sim/press-week.js":"3345452a0cc2a3fa","js/sim/press.js":"8f875a42d1a215a2","js/sim/referee.js":"863f4024b2153ac0","js/sim/report.js":"8e2f429f096da14d","js/sim/rivals.js":"d68c876d9ba7dd60","js/sim/rng.js":"7c6fdfe90a7ba9e3","js/sim/season.js":"04039fb8030c6656","js/sim/setup.js":"58bc6925bbbc9bd7","js/sim/social.js":"63fe0ebc347e54f2","js/sim/staff-data.js":"7f8d400948617dbf","js/sim/staff.js":"d75cc14f8543d17f","js/sim/stands.js":"b658236a74959a6e","js/sim/swap-data.js":"44f73185e1e667f3","js/sim/swaps.js":"4973919040e258bf","js/sim/tactics.js":"ce1713699a4ab996","js/sim/util.js":"65360356f2e5c752","js/sim/voice.js":"286fc4cce34baf73","js/sim/weather.js":"382728e276584d67","js/sim/week.js":"381c8d580aeaf814","js/sim/world-core.js":"e617466b7f0cecca","js/sim/world-court.js":"a14bf3801b4c3c9a","js/sim/world-data.js":"cb0dcaab498ae7a6","js/sim/world-hooks.js":"b70caf625067ddb2","js/sim/world.js":"2fcfc75046628f20","js/ui/dialogs.js":"6736ecf7891c9136","js/ui/face-art.js":"0f00e66fde1f61e4","js/ui/face-look.js":"e09739ef1f58a2b4","js/ui/face.js":"99ae84ffb983219f","js/ui/keys.js":"7923ca8534d45cba","js/ui/kit.js":"7d3737be58a5b96c","js/ui/layout.js":"aff835b8f99ddb6d","js/ui/motion.js":"a29d4d2d7bb5913b","js/ui/onboarding.js":"7704a6b5818c3c00","js/ui/portrait.js":"bbee6c2c22d06ab8","js/ui/screens/backup.js":"ac919e6353c45057","js/ui/screens/club.js":"000aa1df14cbc23e","js/ui/screens/commercial.js":"07be05cf2e5c52d2","js/ui/screens/display.js":"5386e95cec1e825d","js/ui/screens/finance.js":"a6290e443d5e5b6e","js/ui/screens/gestao.js":"881b5509e5af58d5","js/ui/screens/guide.js":"6483da0b13501e20","js/ui/screens/league.js":"ea8fd80b82a51605","js/ui/screens/legacy.js":"14301ba973c574e0","js/ui/screens/market.js":"c33f87048eafbe36","js/ui/screens/match.js":"e389479c762cc670","js/ui/screens/press.js":"7ad557f329ddb70d","js/ui/screens/rotation.js":"621f0dcaeec2fbb5","js/ui/screens/saves.js":"a27100c67b72f27f","js/ui/screens/scorebug.js":"1d877184cd6fab4f","js/ui/screens/solo.js":"7cf516c8b8dcf7bb","js/ui/screens/sound.js":"48590d60a12d2dab","js/ui/screens/squad.js":"f062779fddbf6249","js/ui/screens/staff.js":"95ba2ea1c4b64194","js/ui/screens/swap.js":"0948ee3909f06e67","js/ui/screens/talk-room.js":"73205b9e021ce1d0","js/ui/screens/talk.js":"6427990e4d429104","js/ui/screens/tutor-ask.js":"2d1a331148a8667c","js/ui/screens/tutor-check.js":"b5f304bd4abe2d7b","js/ui/screens/tutor-trails.js":"07dab1c8866da2aa","js/ui/screens/tutor.js":"69dc38446aaf7efc","js/ui/screens/vitrine.js":"9d601471b156dfda","js/ui/screens/world.js":"feb9826a4d8a08ad","js/ui/shell.js":"1bf174c7d48ade36","manifest.webmanifest":"9b1915c0e893b859"};      // caminho → resumo do conteúdo
const LIBS = ["https://cdn.jsdelivr.net/npm/lucide@0.460.0/dist/umd/lucide.min.js","https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js"];       // bibliotecas da CDN, com a versão no endereço: não mudam nunca

const SCOPE = self.registration.scope;
const HOME = new URL(SCOPE).pathname;
const PREFIX = `legacyfc|${HOME}|`;      // o domínio pode ter outros sites: só mexemos no que é desta pasta
const APP = PREFIX + 'jogo|' + VERSION;
const LIB = PREFIX + 'libs';
const INDEX = SCOPE + '__indice';        // resumo de cada arquivo guardado; só existe em cópia completa
const CDN = 'https://cdn.jsdelivr.net/npm/';
const PACKED = Object.keys(FILES).length > 0;
const PAGE_WAIT = 4500, FILE_WAIT = 9000;      // ms de rede lenta antes de usar a cópia guardada

const offline = new Set();      // páginas abertas pela cópia guardada: o resto delas sai do mesmo lugar

// ---------- instalar: guarda a versão inteira ----------
self.addEventListener('install', (e) => e.waitUntil(storeAll()));

async function storeAll() {
  const cache = await caches.open(APP);
  const before = PACKED ? await olderCopies() : [];
  await each(PACKED ? Object.entries(FILES) : [['./', '']], async ([path, hash]) => {
    const url = new URL(path, SCOPE).href;
    if (PACKED && await cache.match(url)) return;      // instalação retomada de onde parou
    const same = before.find((c) => c.index[path] === hash);
    const res = (same && await same.cache.match(url)) || await download(url, hash);
    await cache.put(url, res);
  });
  // sem as bibliotecas o jogo ainda abre (sem a cena 3D ou sem ícones): falha aqui não impede a instalação
  const libs = await caches.open(LIB);
  await each(LIBS, async (url) => {
    try { if (!(await libs.match(url))) await keepLib(libs, url); } catch { /* entra no cache quando a página pedir */ }
  });
  if (PACKED) await cache.put(INDEX, new Response(JSON.stringify(FILES)));
}

/** Versões anteriores completas, para reaproveitar o que não mudou. */
async function olderCopies() {
  const out = [];
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX + 'jogo|') || key === APP) continue;
    const cache = await caches.open(key), index = await cache.match(INDEX);
    if (index) out.push({ cache, index: await index.json() });
  }
  return out;
}

/** Baixa um arquivo e confere o resumo. No meio de uma publicação a CDN pode entregar o antigo: tenta mais uma vez, sem cache. */
async function download(url, hash) {
  let res = await fetch(url, { cache: 'no-cache' });
  if (hash && res.ok && await digest(res.clone()) !== hash) {
    const again = await fetch(url + '?v=' + VERSION, { cache: 'reload' });
    if (again.ok) res = again;
  }
  if (!res.ok) throw new Error(`${res.status} em ${url}`);
  return new Response(res.body, { headers: res.headers });      // sem o endereço de origem, que pode ter vindo de um desvio
}

async function digest(res) {
  const sum = await crypto.subtle.digest('SHA-256', await res.arrayBuffer());
  return [...new Uint8Array(sum)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function keepLib(cache, url) {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.ok) await cache.put(url, res.clone());
  return res;
}

/** Até 6 ao mesmo tempo, para não disputar a rede com o jogo aberto. */
async function each(list, work) {
  const queue = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await work(queue.shift()); }));
}

// ---------- assumir: limpa o que ficou para trás ----------
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== APP && key !== LIB) await caches.delete(key);
  if (PACKED) {
    const libs = await caches.open(LIB);
    for (const { url } of await libs.keys()) if (!LIBS.includes(url)) await libs.delete(url);
  }
  await self.clients.claim();
})()));

// ---------- pedidos ----------
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.href.startsWith(CDN)) e.respondWith(lib(url.href));
  else if (!url.href.startsWith(SCOPE)) return;
  else if (request.mode === 'navigate') e.respondWith(page(e, url));
  else e.respondWith(file(e, url));
});

async function lib(url) {
  const cache = await caches.open(LIB);
  return (await cache.match(url, { ignoreVary: true })) || keepLib(cache, url);
}

async function page(e, url) {
  if (url.pathname !== HOME && url.pathname !== HOME + 'index.html') {
    return fetch(e.request).catch(() => Response.redirect(SCOPE));      // endereço perdido e sem rede: vai para o jogo
  }
  const saved = await stored('./');
  try {
    const res = await within(fetch(e.request, { cache: 'no-cache' }), saved && PAGE_WAIT);
    if (res.ok || res.type === 'opaqueredirect' || !saved) { keep(e, './', res); return res; }      // desvio: o site mudou de endereço
  } catch (err) { if (!saved) throw err; }
  if (e.resultingClientId) offline.add(e.resultingClientId);
  return saved;
}

async function file(e, url) {
  const path = url.pathname.slice(HOME.length);
  // som e ícones só mudam junto com a versão; numa página aberta sem rede, tudo sai da cópia
  if ((PACKED && /^(assets|icons)\//.test(path)) || offline.has(e.clientId)) {
    const saved = await stored(path);
    if (saved) return saved;
  }
  try {
    const res = await within(fetch(e.request, { cache: 'no-cache' }), FILE_WAIT);
    if (res.ok) { keep(e, path, res); return res; }
    return (await stored(path)) || res;
  } catch (err) {
    const saved = await stored(path);
    if (saved) return saved;
    throw err;
  }
}

const stored = async (path) => (await caches.open(APP)).match(new URL(path, SCOPE).href, { ignoreVary: true });

/** Sem empacotar não há lista de arquivos: guarda cada um quando passa. Empacotado, a cópia completa não é tocada. */
function keep(e, path, res) {
  if (PACKED || !res.ok || res.type !== 'basic' || res.redirected) return;
  const copy = res.clone();
  e.waitUntil(caches.open(APP).then((c) => c.put(new URL(path, SCOPE).href, copy)).catch(() => {}));
}

function within(promise, ms) {
  if (!ms) return promise;
  return Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('rede lenta demais')), ms))]);
}

// ---------- conversa com js/pwa.js ----------
self.addEventListener('message', (e) => {
  const { type, urls } = e.data || {};
  if (type === 'assumir') self.skipWaiting();
  if (type === 'estado' && e.ports[0]) e.waitUntil(state().then((s) => e.ports[0].postMessage(s)));
  if (type === 'guardar' && Array.isArray(urls)) e.waitUntil(remember(urls));
});

/** Versão deste service worker, se o jogo já abre sem internet e quais são as telas (null sem empacotar). */
async function state() {
  const cache = await caches.open(APP), libs = await caches.open(LIB);
  const ready = PACKED
    ? !!(await cache.match(INDEX)) && (await libs.keys()).length >= LIBS.length
    : (await cache.keys()).length > 20 && (await libs.keys()).length > 0;
  const screens = PACKED ? Object.keys(FILES).filter((path) => path.startsWith('js/ui/screens/')) : null;
  return { version: VERSION, ready, screens };
}

/** O que a página baixou antes de o service worker assumir (primeira visita). */
async function remember(urls) {
  const cache = await caches.open(APP), libs = await caches.open(LIB);
  await each(urls, async (raw) => {
    try {
      const url = new URL(raw);
      if (url.href.startsWith(CDN)) { if (!(await libs.match(url.href))) await keepLib(libs, url.href); return; }
      if (PACKED || !url.href.startsWith(SCOPE) || await cache.match(url.origin + url.pathname)) return;
      const res = await fetch(url.origin + url.pathname, { cache: 'no-cache' });
      if (res.ok && !res.redirected) await cache.put(url.origin + url.pathname, res);
    } catch { /* fica para a próxima visita */ }
  });
}
