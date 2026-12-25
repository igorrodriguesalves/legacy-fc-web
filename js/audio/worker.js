// Gera os sons fora da linha principal, para a cena 3D não engasgar.
import { cook } from './recipes.js';

self.onmessage = ({ data: { name, sampleRate } }) => {
  const made = cook(name, sampleRate);
  self.postMessage({ name, made }, made ? made.channels.map((c) => c.buffer) : []);
};
