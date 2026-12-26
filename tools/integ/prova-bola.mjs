// A bola segura (na mão do árbitro, no braço, parada na marca) não gira: node tools/integ/prova-bola.mjs <raiz>
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(process.argv[2]), three = pathToFileURL(ROOT + '/tools/node_modules/three/build/three.module.min.js').href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s.includes('cdn.jsdelivr.net/npm/three@')) return {url:${JSON.stringify(three)},shortCircuit:true}; return n(s,c); } export async function load(u,c,n){ if(u.startsWith('file:')&&u.includes('/js/')&&u.endsWith('.js')) return n(u,{...c,format:'module'}); return n(u,c); }`), import.meta.url);
const G2 = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 100 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => G2 }) };
const { Ball } = await import(ROOT + '/js/scene/ball.js');
const b = new Ball({ radius: 0.2 }), dt = 1 / 60, same = (a, q) => Math.abs(a.x - q.x) + Math.abs(a.y - q.y) + Math.abs(a.z - q.z) + Math.abs(a.w - q.w) < 1e-9;
const q0 = b.mesh.quaternion.clone();
for (let i = 0; i < 40; i++) { b.set(i * 0.06, 0.2, 0); b.update(dt); }
const rolou = !same(b.mesh.quaternion, q0);
// o árbitro apanha a bola rolando e anda com ela na mão
const temHeld = 'held' in b; b.held = true;
const q1 = b.mesh.quaternion.clone(); let girouNaMao = 0;
for (let i = 0; i < 120; i++) { b.set(2.4 + i * 0.02, 1.1, 0.3); b.update(dt); if (!same(b.mesh.quaternion, q1)) girouNaMao++; }
// soltou parada: não herda o giro de antes
b.held = false; const q2 = b.mesh.quaternion.clone(); let girouParada = 0;
for (let i = 0; i < 60; i++) { b.set(4.8, 0.2, 0.3); b.update(dt); if (i > 2 && !same(b.mesh.quaternion, q2)) girouParada++; }
console.log(JSON.stringify({ raiz: ROOT, temHeld, rolaNoChao: rolou, quadrosGirandoNaMao: girouNaMao, quadrosGirandoDepoisDeSolta: girouParada }));

// Diretor: no intervalo e no apito final, alguém segura a bola? (mesma mesa do tools/prova-jogo.mjs)
const { table } = await import(ROOT + '/tools/prova-jogo.mjs');
for (const type of ['halftime', 'fulltime']) {
  const T = table(3), { D } = T; D.begin(1); for (let k = 0; k < 240; k++) T.step();
  let done = false, held = 0, n = 0, hand = 0; const who = new Set();
  D.start({ type, kind: null, side: null, minute: type === 'halftime' ? 45 : 90, score: [1, 0], text: '' }, null, () => { done = true; });
  for (let k = 0; k < 60 * 14 && !done; k++) { T.step(); n++; if (D.ballHeld) held++; if (D.ball.owner && D.ball.hold === 'hand') { hand++; who.add(D.ball.owner.i); } }
  for (let k = 0; k < 60 * 6; k++) { T.step(); n++; if (D.ballHeld) held++; if (D.ball.owner && D.ball.hold === 'hand') { hand++; who.add(D.ball.owner.i); } }
  console.log(JSON.stringify({ cena: type, terminou: done, quadros: n, comBallHeld: held, naMao: hand, quemSegura: [...who] }));
}
