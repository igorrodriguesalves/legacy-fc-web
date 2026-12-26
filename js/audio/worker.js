// Gera os sons fora da linha principal, para a cena 3D não engasgar.
import { make } from './bank.js';

self.onmessage = ({ data: name }) => {
  let made = null;
  try { made = make(name); } catch { /* receita com defeito: o som fica mudo, o jogo segue */ }
  self.postMessage({ name, made }, made ? made.channels.map((c) => c.buffer) : []);
};
