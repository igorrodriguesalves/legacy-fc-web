// Som do jogo (contrato 9.6, 9.9 e 17). Fora de um gesto nada toca; sem Web Audio nada quebra.
// A mesa está em engine.js; os níveis e a cadeia de mixagem, documentados em docs/AUDIO.md.
import { Engine } from './engine.js';
import { Bank } from './bank.js';
import { Tapes } from './tapes.js';
import { MatchSound } from './match.js';
import { ClubAmbience } from './club.js';
import { Front } from './front.js';
import { Music } from './music.js';
import { Rewards } from './rewards.js';
import { Press, NEWSSTAND } from './press.js';
import { Radio } from './radio.js';
import { bridge } from './bridge.js';
import { World } from './world.js';
import { listen, outcome } from './ui.js';
import { buzz as vibrate, canVibrate, stopBuzz } from './haptics.js';
import { FIRST, THEN, UI } from './palette.js';
import { GROUPS, loadPrefs, savePrefs } from './prefs.js';
import { clamp, lerp } from './dsp.js';

const TICK = 60;             // ms entre conferências da agenda; a hora exata vem do relógio do contexto
const TAPES = new URL('../../assets/audio/', import.meta.url);      // gravações e manifesto; relativo: serve em subpasta
// o que toda partida usa: fica pronto enquanto o jogador ainda está no clube, do mais ouvido para o mais raro
const COMMON = ['burburinho-perto', 'apito-longo', 'surdo1', 'surdo-abafado', 'toque', 'chute', 'burburinho', 'gol-pouca', 'aplauso-pouca', 'uuh-pouca', 'rede', 'luva', 'apito-curto', 'apito-medio',
  'vaia-pouca', 'assobios-pouca', 'gol-coro', 'uuh', 'aplauso', 'vaia', 'assobios', 'rojao-1', 'rojao-2', 'rojao-3', 'rojao-sobe-1', 'rojao-sobe-2', 'bomba-1', 'surdo2', 'surdo3',
  'placa-acesa', 'aperto-mao', 'reforco', 'foto-1', 'foto-2', 'foto-3'];

const prefs = loadPrefs();
const remember = () => savePrefs(prefs);

let ctx = null, engine = null, front = null, music = null, newsroom = null, world = null, dead = false;
let place = null;            // { kind: 'match', info } | { kind: 'club' }: onde o jogador está, mesmo antes do primeiro clique
let match = null, club = null, pace = 1;
let live = null, simRef = null;         // o jogo em andamento, só para ler placar, minuto e nomes
let chantNow = null; const chantEars = new Set();
let skyNow = null;                      // último céu contado pela cena
let light = false, unlink = null;      // aparelho em qualidade baixa; ponte com a cena
let missed = null;           // toque dado enquanto o contexto ainda acordava

/** "Ouvir um exemplo" em Ajustes: um pedacinho de cada grupo, no volume em que ele toca no jogo. */
const EXAMPLE = {
  crowd: [['uuh-pouca', { gain: 0.34, bus: 'crowd' }], ['aplauso-pouca', { gain: 0.3, bus: 'crowd' }, 1.4]],
  drums: [['surdo2', { gain: 0.34, bus: 'drums' }], ['surdo1', { gain: 0.45, bus: 'drums' }, 0.43], ['caixa:A:1', { gain: 0.6, bus: 'drums' }], ['tamborim:A:2', { gain: 0.5, bus: 'drums' }], ['surdo2', { gain: 0.34, bus: 'drums' }, 0.857], ['surdo1', { gain: 0.45, bus: 'drums' }, 1.286], ['caixa:V:1', { gain: 0.6, bus: 'drums' }, 0.857]],
  fx: [['zaga-1', { gain: 0.3, bus: 'field', pan: -0.4 }], ['apito-curto', { gain: 0.2 }, 0.8], ['batida-perto', { gain: 0.6, bus: 'close' }, 1.5]],
};
const LEGACY = { page: 'page', letter: 'page', photo: 'photo', memory: 'photo', stadium: 'home-up', trophy: 'promoted' };      // caderno do pai
const safe = (fn) => { try { return fn(); } catch (err) { console.info('Som:', err && err.message); return undefined; } };
const awake = () => ctx && ctx.state === 'running' && !document.hidden && !prefs.muted;
const buzz = (name) => { if (prefs.vibration) vibrate(name); };

// a cozinha abre junto com a página, antes de qualquer toque: só os sons curtos, que respondem ao dedo primeiro
const bank = new Bank();
const kitchen = () => { bank.onDrop = () => simmer(); bank.useWorker(new URL('./worker.js', import.meta.url)); bank.want(FIRST); setTimeout(() => { bank.want(THEN, true); if (!bank.worker) simmer(); }, 5000);      // o resto espera a cena 3D subir
  if (!bank.worker) simmer(); };
/** Sem worker e sem contexto ainda: aproveita as folgas da página para os primeiros sons. */
const simmer = () => { if (ctx || bank.worker || !bank.queue.length) return; safe(() => bank.idle()); setTimeout(simmer, 60); };
if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) setTimeout(() => safe(kitchen), 0);

const rewards = new Rewards({ play: (...a) => (front ? front.play(...a) : 0), count: (...a) => (front ? front.count(...a) : 0), climb: (...a) => (front ? front.climb(...a) : 0), skip: () => front && front.skip() }, buzz);

const radio = new Radio({
  // enquanto o locutor fala, torcida, bateria e música abaixam; ao terminar, o contexto pode ter sido suspenso pelo sistema
  onAir: (on) => { if (!engine) return; safe(() => (on ? engine.hold('radio', { crowd: 0.42, drums: 0.42, music: 0.3, club: 0.5, fire: 0.6, sting: 0.6, field: 0.58, world: 0.7, voice: 0.65, close: 0.86, fx: 0.8 }, Infinity, { attack: 0.12, release: 0.6 }) : engine.free('radio'))); if (!on) resume(); },
});

function resume() {
  if (!ctx || document.hidden || prefs.muted || ctx.state === 'running') return;
  const p = safe(() => ctx.resume());
  if (p && p.catch) p.catch(() => {});       // iPhone recusa fora de um toque: o próximo gesto tenta de novo
}
function suspend() { if (ctx && ctx.state === 'running') { const p = safe(() => ctx.suspend()); if (p && p.catch) p.catch(() => {}); } }

function applyMix() {
  if (!engine) return;
  const g = engine.volume.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setTargetAtTime(prefs.mix.master ** 1.6, ctx.currentTime, 0.02);      // curva de ouvido: metade do controle soa como metade
  engine.setMix(prefs.mix);
  engine.setOutput(prefs.output);
}

function build() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { dead = true; return; }
  try {
    ctx = new Ctx({ latencyHint: 'interactive' });
    engine = new Engine(ctx, { bank, lazy: true });
  } catch (err) {
    console.info('Sem áudio neste navegador:', err && err.message);
    dead = true; ctx = engine = null;
    return;
  }
  engine.quiet = () => !awake();
  engine.setLight(light);
  front = engine.front = new Front(engine, (Math.random() * 1e6) | 0);
  music = new Music(engine, (Math.random() * 1e6) | 0);
  world = new World(engine, (Math.random() * 1e6) | 0);
  if (skyNow) safe(() => world.cue(skyNow));
  newsroom = new Press(engine, (Math.random() * 1e6) | 0);
  engine.volume.gain.value = 0;
  engine.setMix(prefs.mix, 0); engine.setOutput(prefs.output, 0);
  applyMix();
  ctx.addEventListener?.('statechange', () => {
    if (ctx.state !== 'running') return;
    if (missed && performance.now() - missed.at < 350) front.play(missed.name, missed.opts);      // o primeiro toque do jogo também responde
    missed = null;
  });
  engine.tapes = new Tapes(ctx, TAPES);
  setTimeout(() => engine.tapes.load('toque'), 1500);      // depois da abertura: nada aqui disputa com o jogo carregando
  setInterval(() => {
    if (ctx.state !== 'running') return;
    safe(() => { engine.tick(); if (match) match.tick(); if (club) club.tick(ctx.currentTime + 0.3); music.tick(); newsroom.tick(); world.tick(ctx.currentTime + 0.3); });
  }, TICK);
  settle();
  engine.prepare(COMMON, true);                      // por último na fila: quem está no lugar atual passa na frente
}

/** Baixa as gravações da partida. O estádio espera por elas até 2,5 s; o que atrasar entra no próximo lance. */
function warm() {
  if (!engine || engine.warming) return;
  engine.warming = true;
  safe(() => world.warm());
  Promise.race([engine.tapes.load('jogo'), new Promise((r) => setTimeout(r, 2500))]).then(() => { engine.loaded = true; settle(); });
}

/** Nomes, placar e ânimo da partida, lidos do estado que a interface entrega em commit(). */
function facts() {
  const m = live && live.match, team = (id) => { try { return simRef.teamById(live, id)?.name; } catch { return null; } };
  if (!m) return {};
  const home = team(m.homeId), away = team(m.awayId);
  return { names: { N: home, R: away }, mood: m.isHome ? clamp((live.club.fansMood ?? 60) / 100) : 0.6, atmosphere: m.atmosphere, stakes: m.stakes };
}
const chant = (c) => { chantNow = c; for (const fn of chantEars) safe(() => fn(c)); };

/** Deixa tocando o que combina com o lugar atual. */
function settle() {
  if (!engine) return;
  safe(() => {
    const kind = place && place.kind;
    if (kind !== 'match' && match) { match.leave(); match = null; front.crowded = false; }
    if (kind !== 'club' && club) { club.leave(); club = null; }
    if (kind === 'club' && !club) { club = new ClubAmbience(engine, (Math.random() * 1e6) | 0); engine.prepare(club.names(), true); setTimeout(() => engine.tapes.load('clube'), 4000); }
    if (kind === 'match' && !match && !engine.loaded) warm();
    if (kind === 'match' && !match && engine.loaded) {
      match = new MatchSound(engine, { ...facts(), ...place.info }, (Math.random() * 1e6) | 0); match.pace = pace;
      match.field.weather(skyNow);
      match.choir.on = chant;
      const own = match.game.bind(match);
      match.game = () => ({ ...own(), minute: live?.match?.minute ?? 30 });
      match.tell = (what, detail) => { if (what === 'final') { rewards.told(detail); buzz('final-whistle'); } else if (what === 'decision') buzz('decision'); else buzz(what); };
      front.crowded = match.people > 400;
      front.skip();
      engine.prepare(['goal', 'goal-against', 'added', 'assist', 'plim', 'plim-up', 'plim-down', 'win', 'draw', 'loss', 'hit'].flatMap((n) => UI[n].s));      // o que a partida pede da mesa da frente
    }
    bank.rest = kind === 'match' ? 7 : 2.5;                // sem worker, a partida cede menos tempo à cozinha
    world.at(match ? match.people : 0, !!match);
    if (kind === 'match' || !prefs.music || !place) music.stop(); else music.start();
  });
}

document.addEventListener('visibilitychange', () => { if (document.hidden) { suspend(); radio.stop(); stopBuzz(); } else resume(); });

/** Toca um nome da tabela. Chamado durante um gesto, disputa a vez com as outras consequências (ui.js). */
function press(name, opts) {
  if (!engine) return;
  if (ctx.state !== 'running') { missed = { name, opts, at: performance.now() }; return; }
  safe(() => front.play(name, opts));
}

export const audio = {
  // ---------- estado ----------
  get volume() { return prefs.mix.master; },
  get muted() { return prefs.muted; },
  get mix() { return { ...prefs.mix }; },
  get music() { return prefs.music; },
  get output() { return prefs.output; },
  get vibration() { return prefs.vibration; },
  get canVibrate() { return canVibrate(); },
  get narration() { return prefs.narration; },
  get canNarrate() { return radio.available; },
  /** O aparelho tem voz, mas nenhuma em português. */
  get narrationSilent() { return radio.wrongTongue; },
  get supported() { return !dead && !!(window.AudioContext || window.webkitAudioContext); },
  get state() { return ctx ? ctx.state : 'off'; },

  unlock() {
    if (prefs.narration) radio.prime();
    if (dead) return;
    if (!ctx) build();
    resume();
  },

  // ---------- ajustes ----------
  setVolume(v) { this.setMix({ master: v }); },
  /** { master, crowd, fx, ui, music }, 0 a 1. Em 0,8 os grupos tocam como foram mixados; acima disso, mais altos. */
  setMix(mix) {
    for (const g of GROUPS) if (Number.isFinite(Number(mix[g])) && mix[g] !== null && mix[g] !== '') prefs.mix[g] = clamp(Number(mix[g]));
    remember();
    safe(applyMix);
  },
  setMuted(on) {
    prefs.muted = !!on;
    remember();
    if (on) { suspend(); radio.stop(); } else resume();
  },
  setMusic(on) { prefs.music = !!on; remember(); settle(); },
  setOutput(kind) { prefs.output = kind === 'phones' ? 'phones' : 'speaker'; remember(); safe(applyMix); },
  setVibration(on) { prefs.vibration = !!on; remember(); if (on) vibrate('decision'); else stopBuzz(); },
  setNarration(on) {
    prefs.narration = !!on;
    remember();
    if (!on) { radio.stop(); return; }
    radio.prime();
    if (!prefs.muted) radio.say('Rádio no ar. Bom jogo!', prefs.mix.master);      // mostra a voz e libera a fala no iPhone
  },
  /** Amostra de um grupo, ao soltar o controle dele. */
  preview(group) {
    if (!match && engine && EXAMPLE[group]) { safe(() => EXAMPLE[group].forEach(([n, o, dt = 0]) => engine.play(n, { ...o, t: ctx.currentTime + dt }))); return; }
    if (group === 'crowd') { if (!match && engine) safe(() => engine.play('aplauso-pouca', { gain: 0.3, bus: 'crowd' })); }
    else if (group === 'fx') { if (!match && engine) safe(() => engine.play('chute', { gain: 0.6 })); }
    else if (group !== 'music') press('confirm');
  },

  // ---------- lugares ----------
  setPace(n) { pace = Number(n) || 1; if (match) match.pace = pace; },
  /** info: { isHome, attendance, capacity, stadiumLevel, atmosphere?, stakes? } */
  enterMatch(info) {
    if (match) { match.leave(); match = null; }
    place = { kind: 'match', info: { ...info } };
    settle();
  },
  leaveMatch() {
    if (!place || place.kind !== 'match') return;
    place = null;
    settle();
    radio.stop();
  },
  enterClub() { place = { kind: 'club' }; settle(); },
  leaveClub() { if (place && place.kind === 'club') { place = null; settle(); } },

  /** Todo cue da cena passa por aqui: na partida quem ouve é o estádio, fora dela o clube. O que não couber no lugar é ignorado. */
  cue(cue) {
    if (!cue) return;
    if (cue.type === 'other-goal') this.otherGoal(cue);
    else if (cue.type === 'sub') { this.ui(cue.auto ? 'assist' : 'plate'); return; }      // prancheta do auxiliar ou a placa do quarto árbitro
    if (cue.type === 'press' && Object.hasOwn(NEWSSTAND, cue.kind)) { this.ui(NEWSSTAND[cue.kind]); return; }      // aba da banca aberta
    if (cue.type === 'sky') { skyNow = cue; match?.field.weather(cue); }                       // chega antes do primeiro toque: guarda e aplica quando a mesa ligar
    if (!engine) return;
    if (cue.type === 'sky' || cue.type === 'weather' || cue.type === 'day' || cue.type === 'radio') { safe(() => { world.cue(cue); if (cue.win && cue.on !== false && match) match.choir.want(cue.win === 'title' ? 'titulo' : 'acesso', 2, 0.85); }); return; }      // volta olímpica: win 'title' | 'promotion'
    if (cue.type === 'legacy') { this.ui(LEGACY[cue.what] || 'page'); return; }
    if (cue.type === 'press') { safe(() => newsroom.cue(cue)); return; }
    if (cue.type === 'cutscene' && cue.on === false) { safe(() => newsroom.quiet()); safe(() => world.cue(cue)); }
    if (match) safe(() => match.cue(cue)); else if (club) safe(() => club.cue(cue));
  },
  /** Gol em outro jogo da rodada. good: true ajuda você, false atrapalha; sem ele, só chama a atenção. */
  otherGoal({ important, good }) {
    const name = !important ? 'plim' : good === false ? 'plim-down' : 'plim-up';
    if (important) buzz(name);
    if (engine && awake()) safe(() => front.play(name, { pan: important ? 0 : (Math.random() - 0.5) * 0.7, db: match ? lerp(0, 1.5, match.size) : 0 }));
  },

  // ---------- interface ----------
  /** Nomes em palette.js: tap, tab, open, close, on, off, select, slide, confirm, deny, error, good, cash, sign, build… */
  ui(name) { if (Object.hasOwn(UI, name) && !outcome(name)) press(name); },
  /**
   * A interface chama depois de cada comando: audio.commit(null, state, sim). O áudio guarda o retrato anterior e toca a
   * recompensa certa. Com prev === next, só tira o retrato (jogo carregado, clube novo).
   */
  commit(prev, next, sim) {
    live = next; if (sim) simRef = sim;
    const played = safe(() => rewards.commit(prev, next, sim));
    if (played && engine) outcome('prize');
    if (music && next && next.season) music.mood = clamp(0.35 + (next.club.fansMood ?? 50) / 200);
  },
  /** Rufo antes de revelar um resultado: espere a promessa e mostre. Segura até 0,3 s; full (jogo que decide), o rufo inteiro. Sem som ou com movimento reduzido, resolve na hora. */
  roll(full = false) {
    const still = !prefs.mix.master || !prefs.mix.ui || safe(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    const d = engine && awake() && !still ? safe(() => front.play(full ? 'roll' : 'roll-short')) || 0 : 0;
    if (!d) return Promise.resolve();
    return new Promise((done) => setTimeout(() => { safe(() => front.play('hit')); done(); }, full ? d * 820 : Math.min(300, d * 820)));
  },
  /** Liga os gestos da página ao som. Uma vez, na estrutura do jogo. */
  listen() { listen({ unlock: () => this.unlock(), play: press, talk: (step, where, tone) => { if (engine) safe(() => world.talk(step, where, tone)); }, reading: (on) => { if (engine) safe(() => (on ? engine.hold('leitura', { crowd: 0.45, drums: 0.35, club: 0.5, world: 0.5, music: 0.5, field: 0.4, voice: 0.5, fire: 0.5 }, Infinity, { attack: 0.25, release: 0.9 }) : engine.free('leitura'))); }, warm: () => safe(warm) }); },

  /** force: fala mesmo com a narração desligada em Ajustes (botão "Ouvir" da banca). */
  narrate(text, { force = false } = {}) {
    if (!(prefs.narration || force) || prefs.muted || document.hidden || !text) return;
    radio.say(text, prefs.mix.master);
  },
  /** Cala a fala em andamento e esvazia a fila, nos dois caminhos. O resto do som continua. */
  hush() { radio.stop(); },
  /** Liga a cena à mesa, uma vez, logo depois de criá-la: ritmo da bateria para a arquibancada, qualidade gráfica para o som. */
  linkScene(scene) {
    if (unlink) unlink();
    unlink = bridge(scene, { beat: () => (awake() ? this.beat() : null), view: (level) => { if (match) safe(() => match.field.follow(level)); }, quality: (level) => { light = level === 'baixa'; if (engine) safe(() => engine.setLight(light)); } });
  },
  /** O que a arquibancada canta agora: { title, text, who: 'home' | 'away', level: 0 a 1, seconds } ou null. onChant avisa a cada verso; devolve quem cancela. */
  chant() { return chantNow; },
  onChant(fn) { chantEars.add(fn); return () => chantEars.delete(fn); },
  /** Relógio da bateria: { bpm, phase (0 a 1 no compasso), next (s até o próximo) }, ou null com a bateria parada. */
  beat() { return match ? match.band.beat() : null; },
};
/** Só para a bancada e os testes. */
export const inside = () => ({ ctx, engine, front, match, club, music, newsroom, world, bank, radio, rewards, prefs });
