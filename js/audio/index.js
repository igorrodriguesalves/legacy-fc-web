// Som do jogo (contrato 9.6 e 9.9). Fora de um clique nada toca; sem Web Audio nada quebra.
import { Engine } from './engine.js';
import { MatchSound } from './match.js';
import { ClubAmbience } from './club.js';
import { clamp } from './dsp.js';

const KEY = 'legacyfc.audio.v1';
const TICK = 60;             // ms entre conferências da agenda; a hora exata vem do relógio do contexto
const FILES = { gol: 'mineirao-comemoracao.mp3', laco: 'torcida-laco.mp3' };
const UI = { tap: ['ui-tap', 0.05], confirm: ['ui-confirm', 0.085], cash: ['ui-cash', 0.075], build: ['ui-build', 0.16], error: ['ui-error', 0.09] };
// o que toda partida usa: fica pronto enquanto o jogador ainda está no clube
const COMMON = ['burburinho', 'burburinho-perto', 'gol-coro', 'gol-pouca', 'uuh', 'uuh-pouca', 'vaia', 'vaia-pouca', 'aplauso', 'aplauso-pouca', 'assobios', 'assobios-pouca',
  'bomba-1', 'rojao-1', 'rojao-2', 'rojao-3', 'rojao-sobe-1', 'rojao-sobe-2', 'apito-longo', 'apito-medio', 'surdo1', 'surdo2', 'surdo3'];

const prefs = { volume: 0.8, muted: false, narration: false };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  if (Number.isFinite(saved.volume)) prefs.volume = clamp(saved.volume);
  prefs.muted = saved.muted === true;
  prefs.narration = saved.narration === true;
} catch { /* sem armazenamento: vale o padrão */ }
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ok */ } };

let ctx = null, engine = null, timer = 0, dead = false;
let place = null;            // { kind: 'match', info } | { kind: 'club' }: onde o jogador está, mesmo antes do primeiro clique
let match = null, club = null, pace = 1;
let tts = null, talking = 0;

const safe = (fn) => { try { return fn(); } catch (err) { console.info('Som:', err && err.message); return undefined; } };
const awake = () => ctx && ctx.state === 'running' && !document.hidden && !prefs.muted;

function resume() {
  if (!ctx || document.hidden || prefs.muted || ctx.state === 'running') return;
  const p = safe(() => ctx.resume());
  if (p && p.catch) p.catch(() => {});       // iPhone recusa fora de um toque: o próximo clique tenta de novo
}
function suspend() { if (ctx && ctx.state === 'running') { const p = safe(() => ctx.suspend()); if (p && p.catch) p.catch(() => {}); } }

function applyVolume() {
  if (!engine) return;
  const v = prefs.volume ** 1.6, g = engine.volume.gain;      // curva de ouvido: metade do controle soa como metade
  g.cancelScheduledValues(ctx.currentTime);
  g.setTargetAtTime(v, ctx.currentTime, 0.03);
}

function build() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { dead = true; return; }
  try {
    ctx = new Ctx({ latencyHint: 'interactive' });
    engine = new Engine(ctx);
  } catch (err) {
    console.info('Sem áudio neste navegador:', err && err.message);
    dead = true; ctx = engine = null;
    return;
  }
  engine.quiet = () => !awake();
  engine.volume.gain.value = 0;
  applyVolume();
  engine.useWorker(new URL('./worker.js', import.meta.url));
  engine.prepare([...Object.values(UI).map(([n]) => n), ...COMMON]);
  // os lugares esperam os arquivos chegarem (ou falharem), para a cama nascer com a gravação
  const files = Promise.all(Object.entries(FILES).map(([n, f]) => engine.load(n, new URL('../../assets/audio/' + f, import.meta.url))));
  Promise.race([files, new Promise((r) => setTimeout(r, 7000))]).then(() => { engine.loaded = true; settle(); });
  timer = setInterval(() => {
    if (ctx.state !== 'running') return;
    safe(() => { engine.tick(); if (match) match.tick(); if (club) club.tick(ctx.currentTime + 0.3); });
  }, TICK);
  settle();
}

/** Deixa tocando o que combina com o lugar atual. */
function settle() {
  if (!engine) return;
  safe(() => {
    const kind = place && place.kind;
    if (kind !== 'match' && match) { match.leave(); match = null; }
    if (kind !== 'club' && club) { club.leave(); club = null; }
    if (kind === 'club' && !club) { club = new ClubAmbience(engine, (Math.random() * 1e6) | 0); engine.prepare(club.names()); }
    if (kind === 'match' && !match && engine.loaded) { match = new MatchSound(engine, place.info, (Math.random() * 1e6) | 0); match.pace = pace; }
  });
}

document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); else resume(); });

(async () => {
  try { tts = (window.claude && window.claude.use && await window.claude.use('tts')) || null; } catch { tts = null; }
})();

function duck(on) {
  if (!engine) return;
  safe(() => engine.duck.gain.setTargetAtTime(on ? 0.45 : 1, ctx.currentTime, on ? 0.12 : 0.5));
}

export const audio = {
  get volume() { return prefs.volume; },
  get muted() { return prefs.muted; },
  get canNarrate() { return !!tts; },
  get narration() { return prefs.narration; },
  get supported() { return !dead && !!(window.AudioContext || window.webkitAudioContext); },
  get state() { return ctx ? ctx.state : 'off'; },

  unlock() {
    if (dead) return;
    if (!ctx) build();
    resume();
  },
  setVolume(v) {
    prefs.volume = clamp(Number(v) || 0);
    remember();
    safe(applyVolume);
  },
  setMuted(on) {
    prefs.muted = !!on;
    remember();
    if (on) { suspend(); if (tts) safe(() => tts.stop()); } else resume();
  },
  setPace(n) { pace = Number(n) || 1; if (match) match.pace = pace; },

  enterMatch(info) {
    if (match) { match.leave(); match = null; }
    place = { kind: 'match', info: { ...info } };
    settle();
  },
  leaveMatch() {
    if (!place || place.kind !== 'match') return;
    place = null;
    settle();
    if (tts) safe(() => tts.stop());
  },
  enterClub() { place = { kind: 'club' }; settle(); },
  leaveClub() { if (place && place.kind === 'club') { place = null; settle(); } },

  cue(cue) { if (match) safe(() => match.cue(cue)); },
  ui(name) {
    const u = UI[name];
    if (u && engine) safe(() => engine.play(u[0], { gain: u[1], bus: 'ui' }));
  },

  setNarration(on) { prefs.narration = !!on; remember(); if (!on && tts) safe(() => tts.stop()); },
  async narrate(text) {
    if (!tts || !prefs.narration || prefs.muted || document.hidden || !text) return;
    const me = ++talking;
    duck(true);
    try { await tts.speak(String(text), { language: 'pt-BR', rate: 1.15 }); } catch (err) {
      if (err && err.code === 'not_granted') tts = null;      // desligado pelo jogador: a opção some
    }
    if (me === talking) duck(false);
  },
};
