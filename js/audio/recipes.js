// Catálogo dos sons sintetizados. Sem DOM nem Web Audio: roda na página ou no worker.
import { rng, seedOf } from './dsp.js';
import { DRUM_RECIPES, drumRecipe } from './drums.js';
import { VOICE_RECIPES } from './voices.js';
import { FX_RECIPES } from './effects.js';
import { CLUB_RECIPES } from './club.js';

const RECIPES = { ...DRUM_RECIPES, ...VOICE_RECIPES, ...FX_RECIPES, ...CLUB_RECIPES };

/** Devolve { rate, channels: [Float32Array] } ou null se o nome não existe. */
export function cook(name, sampleRate) {
  const make = RECIPES[name] || drumRecipe(name);
  if (!make) return null;
  const rate = make.rate || sampleRate, ch = make(rate, rng(seedOf(name)));
  return { rate, channels: Array.isArray(ch) ? ch : [ch] };
}
