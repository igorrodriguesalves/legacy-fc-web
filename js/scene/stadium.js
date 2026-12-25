// Estádio de 0 (terreno herdado) a 5 (arena), com três desenhos por nível. O estilo 0 é o do clube do jogador; 1 e 2 são os da viagem.
// Aqui fica só a montagem; peças em stadium-kit.js, gramado em stadium-field.js, desenhos em stadium-small.js (0 a 2) e stadium-big.js (3 a 5).
import * as THREE from './three.js';
import { Builder, roundRect } from './geo.js';
import { STADIUM, FIELD } from './layout.js';
import { makeNature } from './nature.js';
import { goal, solid, lamp } from './props.js';
import { Ads, Screen } from './stadium-kit.js';
import { pitchField } from './stadium-field.js';
import { lot, varzea, municipal } from './stadium-small.js';
import { interior, giant, arena } from './stadium-big.js';

const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
const BUILD = [lot, varzea, municipal, interior, giant, arena];
const PAVE = '#d3cbbb';

/**
 * Monta o estádio. `look`: { colors, short }; `opts`: { style: 0 | 1 | 2 }. Devolve { group, spots, near, nets, height, outer, setScreen, dispose }.
 * `near` é o que fica do lado da câmera e some na partida. `spots.hint` diz à torcida onde o desenho foge do padrão (ver crowd.js).
 */
export function makeStadium(mats, level, look, opts) {
  const lv = Math.max(0, Math.min(5, level | 0)), style = lv && opts && typeof opts === 'object' ? Math.max(0, Math.min(2, opts.style | 0)) : 0;
  const group = new THREE.Group(), near = new THREE.Group(), spots = [], nat = [], short = (look.short || 'FC').slice(0, 3), c1 = solid(look.colors.primary), c2 = solid(look.colors.secondary); group.position.set(STADIUM.x, 0, STADIUM.z);
  const b = new Builder(40 + lv + style * 7), nb = new Builder(50 + lv), ads = new Ads(short, c1, c2), hint = {}; let screen = null;
  const track = lv === 3 && style === 2; pitchField(b, lv, track ? { around: [25, 14.9, 11.6, '#8fae58'], track: [23.6, 14.2, 11, 2.6] } : lv === 3 ? { around: [19.4, 13.6, 4, '#c3bba9'] } : lv >= 4 ? { around: [19.8, 14.2, lv === 4 && style !== 1 ? 11 : 3, lv === 4 ? '#b9b3a4' : '#3f7f38'] } : {});
  // Anel de circulação em volta, onde chegam os caminhos do lote.
  const rp = (o) => roundRect(0, 0, (31 + o) * 2, (25.4 + o) * 2, 13, 9); if (lv < 2) b.ring(rp(0.9), rp(-0.9), 0.06, lv ? '#d3bd92' : '#cfb083'); else { b.ring(rp(1.6), rp(-1.6), 0.045, '#efe4cc'); b.ring(rp(1.35), rp(-1.35), 0.06, '#dccba8'); if (lv >= 3 && !(lv === 4 && style === 2)) b.ring(rp(-1.6), roundRect(0, 0, 36, 25.2, 3, 9), 0.02, lv > 3 ? PAVE : '#cdc3a6'); for (const x of [-24, -10, 20]) lamp(b, x, 26.9, 3.6, Math.PI / 2); }
  const K = { b, nb, style, c1, c2, short, spots, nat, ads, hint, trees: null, newScreen(q, ...a) { screen ||= new Screen(lv < 5 ? 'lamp' : 'led', look, hex); const m = screen.panel(q, ...a); (q === nb ? near : group).add(m); return m; } };
  const height = BUILD[lv](K);
  if (lv) for (const s of [-1, 1]) for (const q of [-1, 1]) { b.limb([s * FIELD.a, 0.05, q * FIELD.b], [s * FIELD.a, 1.05, q * FIELD.b], 0.04, 0.04, '#ffffff', 4); b.flag(s * FIELD.a, 0.68, q * FIELD.b, 0.55, 0.36, [c2], 0.4); }
  group.add(b.build(mats)); near.add(nb.build(mats)); group.add(near); const paint = ads.build(); if (paint) group.add(paint);
  // Gols separados: a rede balança no gol.
  const nets = []; if (lv > 0) for (const s of [-1, 1]) { const gb = new Builder(1); goal(gb, 0, 0, 0, 5, 2.05, 1.5, { r: 0.1 }); const G = gb.build(mats); G.position.set(s * FIELD.a, 0, 0); G.rotation.y = s > 0 ? 0 : Math.PI; group.add(G); nets.push(G); }
  if (nat.length || K.trees) group.add(plant(nat, K.trees, mats));
  const setScreen = (home, away, score) => screen?.set(home, away, score); setScreen(); if (Object.keys(hint).length) spots.hint = hint;
  return { group, near, spots, nets, height, outer: 22, setScreen, dispose() { screen?.dispose(); ads.dispose(); } };
}
/** Árvores no chão e, em `high` ([espécie, x, y, z, escala]), as que nascem em cima do barranco. */
function plant(nat, high, mats) {
  const Y = new Map(), key = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`, list = [...nat]; for (const [sp, x, y, z, s] of high || []) { list.push([sp, x, z, s]); Y.set(key(x, z), y); } const g = makeNature(list, mats); if (!Y.size) return g;
  const m = new THREE.Matrix4(); g.traverse((o) => { if (!o.isInstancedMesh) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const y = Y.get(key(m.elements[12], m.elements[14])); if (y !== undefined) { m.elements[13] += y; o.setMatrixAt(i, m); } } }); return g;
}
