import test from 'node:test';
import assert from 'node:assert/strict';
import { writeTraits } from '../js/scene/actors-look-close.js';
import { lookFromId } from '../js/ui/face-look.js';

// A textura de aparência é Float32. O sombreador lê três bytes de cada quarto canal.
const fields = [
  'jaw', 'chin', 'jawLen', 'nose', 'noseLen', 'ear',
  'eyeSize', 'eyeGap', 'eyeTilt', 'mouth', 'lip', 'browArch',
];
const unpack = (n) => [n >> 16, (n >> 8) & 255, n & 255];

test('close 3D lê os doze traços do retrato e preserva as cores e os demais atores', () => {
  const stride = 37 * 4, base = stride + 10 * 4;
  const offsets = [3, 7, 11, 15].map(i => base + i);
  const data = new Float32Array(stride * 3).fill(-1);
  for (let i = 0; i < 256; i++) {
    const id = i % 2 ? i : `vila${i}:Ítalo da Serra`;
    writeTraits(data, base, id);
    const face = lookFromId(id, { keeper: i % 11 === 0 });
    const read = offsets.flatMap(j => unpack(data[j]));
    fields.forEach((name, k) => assert.equal(read[k], Math.round(255 * face[name]), `${id} / ${name}`));
  }
  data.forEach((value, i) => { if (!offsets.includes(i)) assert.equal(value, -1); });
});

test('a troca de jogador não herda o maxilar, os olhos e a boca de quem saiu', () => {
  const id = 'rival:Inácio do Vale', data = new Float32Array(16);
  const read = () => [data[3], data[7], data[11], data[15]];
  // Traços do retrato anterior à divisão desse cálculo com a cena.
  const original = [12524949, 6162695, 7897074, 1450563];
  writeTraits(data, 0, id);
  assert.deepEqual(read(), original);
  writeTraits(data, 0, 'rival:Nilton do Rio');
  read().forEach((n, i) => assert.notEqual(n, original[i]));
  writeTraits(data, 0, id);
  assert.deepEqual(read(), original);
});
