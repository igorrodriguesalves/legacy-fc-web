// Conta, sem navegador, o que a hora e o tempo acrescentam à cena: chamadas de desenho e triângulos por situação (dia, noite, chuva; maquete e partida; por porte).
// Roda a cena de verdade de sky.js (céu, luzes, lâmpadas, chuva) em node, com o Three.js de tools/node_modules no lugar da CDN e um estádio de mentira que responde a setLight.
// Serve também de teste de fumaça: qualquer erro na conta ou na montagem aparece aqui.      Uso: node dev/clima-conta.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), three = pathToFileURL(join(ROOT, 'tools/node_modules/three/build/three.module.min.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('https://cdn.jsdelivr.net/npm/three@')) return { url: ${JSON.stringify(three)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import(pathToFileURL(join(ROOT, 'js/scene/three.js')).href), { createSky } = await import(pathToFileURL(join(ROOT, 'js/scene/sky.js')).href), { lamp, flood } = await import(pathToFileURL(join(ROOT, 'js/scene/props.js')).href), { Builder } = await import(pathToFileURL(join(ROOT, 'js/scene/geo.js')).href);

/** Tudo que seria desenhado: malha, pontos e instâncias visíveis. */
function count(world) {
  let calls = 0, tris = 0, points = 0; world.traverseVisible((o) => { const g = o.geometry; if (!g || !(o.isMesh || o.isPoints)) return; const n = (g.index ? g.index.count : g.attributes.position.count) * (g.isInstancedBufferGeometry ? g.instanceCount : 1); if (!n) return; calls++; if (o.isPoints) points += n; else tris += n / 3; });
  return { calls, tris: Math.round(tris), points };
}
function scene(level, mode) {
  const world = new THREE.Scene(), sun = new THREE.DirectionalLight('#ffdcae', 3.1), hemi = new THREE.HemisphereLight('#dcebff', '#a58a5e', 1.85), rim = new THREE.DirectionalLight('#dcd0e6', 0.8); sun.position.set(-68, 84, 74); world.add(sun, hemi, rim); world.fog = new THREE.Fog('#d9dfd6', 200, 500);
  const basic = new THREE.MeshBasicMaterial(), mats = new Proxy({ time: { value: 0 }, sky: { night: { value: 0 }, glow: { value: 0 }, wet: { value: 0 } }, glass: new THREE.MeshPhongMaterial() }, { get: (t, k) => t[k] ?? basic });
  // Lote de mentira com os postes e os refletores do CT que o jogo tem do porte 2 em diante (terrain.js: 6 ou 13 postes; buildings.js: 2 ou 4 refletores).
  const b = new Builder(1); if (level) for (let i = 0; i < (level > 1 ? 13 : 6); i++) lamp(b, -40 + i * 6.5, 47.9, 3.8, -1.57); if (level > 1) for (let i = 0; i < (level > 2 ? 4 : 2); i++) flood(b, -28 + (i % 2 ? 11 : -11), 35.5 + (i > 1 ? 7 : -7), 5.6, 0, 2, 2); const lot = b.build(mats, { merge: true }); lot.name = 'lote'; world.add(lot);
  const before = count(world), cues = [], stadium = { group: new THREE.Group(), lens: { state: 'far' }, light: null, setLight(o) { this.light = o; return { lit: level >= 2 }; } }; world.add(stadium.group);
  const rig = { camera: new THREE.PerspectiveCamera(24, 0.77, 20, 900), cur: { x: 0, y: 0, z: 0, d: mode === 'match' ? 56 : 260 }, w: 416, h: 537 }, state = { sim: { seed: 'conta' }, season: { number: 1, round: 3, division: 2, totalRounds: 22, fixtures: [] }, teams: [], match: mode === 'match' ? { round: 3, isHome: true, venueLevel: level, minute: 30, half: 1 } : null };
  const sky = createSky({ world, mats, rig, sun, hemi, rim, reduced: false, emit: (c) => cues.push(c), getStadium: () => stadium, getLevel: () => level, getMatch: () => null, canAim: () => true, shadow: () => {}, renderer: { getPixelRatio: () => 1 } });
  return { world, sky, state, mode, before, cues, stadium, sun, hemi };
}
const CASES = [['dia de sol, 15h', { hour: 15, kind: 'clear' }], ['fim de tarde, 17h50', { hour: 17.85, kind: 'clear' }], ['noite limpa, 21h', { hour: 21, kind: 'clear' }], ['chuva forte de dia', { hour: 15, kind: 'rain' }], ['temporal à noite', { hour: 21, kind: 'storm' }], ['neblina de manhã', { hour: 7, kind: 'fog' }], ['calorão, 14h', { hour: 14, kind: 'heat' }]];
const rows = [];
for (const mode of ['club', 'match']) for (const level of [0, 3, 5, 6]) {
  const S = scene(level, mode);
  for (const [name, sky] of CASES) {
    S.sky.set(sky, true); S.sky.sync(S.state, mode); for (let i = 0; i < 4; i++) S.sky.update(1 / 30); const c = count(S.world), q = S.sky.info();
    rows.push({ onde: mode === 'club' ? 'maquete' : 'partida', porte: level, céu: name, chamadas: c.calls - S.before.calls, triângulos: c.tris - S.before.tris, pontos: c.points, noite: q.night, lâmpadas: q.lamps, sol: +S.sun.intensity.toFixed(2), ambiente: +S.hemi.intensity.toFixed(2), estádio: S.stadium.light ? `${S.stadium.light.hour.toFixed(1)}h chuva ${S.stadium.light.rain}` : '' });
  }
  if (!S.cues.some((c) => c.type === 'sky' && Number.isFinite(c.hour) && typeof c.weather === 'string' && c.wet >= 0)) throw new Error('faltou o cue sky');
  S.sky.dispose(); const left = count(S.world); if (left.calls !== S.before.calls) throw new Error(`sobrou malha depois de desmontar: ${left.calls} contra ${S.before.calls}`);
  if (S.sun.intensity !== 3.1 || S.hemi.intensity !== 1.85) throw new Error('as luzes não voltaram ao dia de sol');
}
console.table(rows);
console.log('O que entra a mais em cada situação (o céu troca de lugar com o da cidade e tira o fundo pintado; os halos e as poças do estádio, 2 chamadas à noite, são de stadium-light.js e não entram aqui).');
