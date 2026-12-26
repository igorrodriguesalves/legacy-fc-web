// Catálogo dos sons sintetizados. Sem DOM nem Web Audio: roda na página ou no worker.
import { rng, seedOf } from './dsp.js';
import { chantRecipe } from './chorus.js';
import { FIELD_RECIPES } from './field.js';
import { WORLD_RECIPES } from './world.js';
import { DRUM_RECIPES, drumRecipe } from './drums.js';
import { VOICE_RECIPES } from './voices.js';
import { FX_RECIPES } from './effects.js';
import { CLUB_RECIPES } from './club.js';
import { LIFE_RECIPES } from './life.js';
import { TOUCH_RECIPES } from './touch.js';
import { PRIZE_RECIPES } from './prizes.js';
import { STING_RECIPES } from './stings.js';
import { MUSIC_RECIPES } from './music.js';
import { PRESS_RECIPES } from './press.js';

const RECIPES = { ...DRUM_RECIPES, ...VOICE_RECIPES, ...FX_RECIPES, ...CLUB_RECIPES, ...LIFE_RECIPES, ...TOUCH_RECIPES, ...PRIZE_RECIPES, ...STING_RECIPES, ...MUSIC_RECIPES, ...PRESS_RECIPES, ...FIELD_RECIPES, ...WORLD_RECIPES };

/** Devolve { rate, channels: [Float32Array] } ou null se o nome não existe. */
export function cook(name, sampleRate) {
  const make = RECIPES[name] || drumRecipe(name) || chantRecipe(name);
  if (!make) return null;
  const rate = make.rate || sampleRate, ch = make(rate, rng(seedOf(name)));
  return { rate, channels: Array.isArray(ch) ? ch : [ch] };
}
