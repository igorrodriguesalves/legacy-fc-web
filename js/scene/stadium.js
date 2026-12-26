// Estádio de 0 (terreno herdado) a 6 (o de 100 mil, stadium-tent.js), com três desenhos por nível. O estilo 0 é o do clube do jogador; 1 e 2 são os da viagem.
// Aqui fica só a montagem; peças em stadium-kit.js, publicidade em stadium-ads.js, gramado em stadium-field.js, desenhos em stadium-small.js (0 a 2) e stadium-big.js (3 a 5).
import * as THREE from './three.js';
import { Builder, roundRect } from './geo.js';
import { STADIUM, FIELD } from './layout.js';
import { makeNature } from './nature.js';
import { solid, lamp } from './props.js';
import { Screen, exit, beam } from './stadium-kit.js';
import { Ads } from './stadium-ads.js';
import { MAQUETE as miniField } from './scale.js';
import { finishPitch } from './stadium-surface.js';
import { turfNoise } from './stadium-turf.js';
import { pitchField } from './stadium-field.js';
import { farFrame, farNet } from './stadium-goal.js';
import { NoteBuilder, Lens } from './stadium-near.js';
import { fineSteps, goalLine } from './stadium-near-kit.js';
import { lot, varzea, municipal } from './stadium-small.js';
import { interior, giant, arena, rack } from './stadium-big.js';
import { colossus, raiseTent } from './stadium-tent.js';
import { StadiumLight, ceremony } from './stadium-light.js';

// O estádio da partida em metros (docs/ESCALA.md) é outro desenho e só é pedido com a chave de escala ligada. Se faltar ou falhar, a cena continua com este.
const REAL = await import('./stadium-real.js').catch((e) => { console.warn('Estádio em metros não carregou:', e?.message || e); return null; });

// A imprensa é opcional: se o módulo dela falhar, na carga ou na montagem, o estádio sai igual, só sem ela.
const PRESS = await import('./press-kit.js').catch((e) => { console.warn('Estádio sem imprensa:', e?.message || e); return null; });
/** O que a imprensa mostra neste estado, para `opts.press` e setPress(). null se o módulo dela não carregou. */
export function pressNow(state, mode) { try { return PRESS?.pressOf(state, mode) ?? null; } catch (e) { console.warn('Imprensa:', e?.message || e); return null; } }
function addPress(group, o, press, places = null) { if (!PRESS) return null; let q = null; try { q = new PRESS.StadiumPress(o); if (places) Object.assign(q.S, places); else if (o.level > 3) for (const L of [q.S.photos, q.S.cams]) for (const c of L) { const i = c.length - 2; if (Math.abs(c[i]) > 17.5 && Math.abs(c[i + 1]) < 11) c[i] += Math.sign(c[i]) * 0.75; } /* as placas de fundo dos níveis 4 e 5 recuaram 0,75 para dar passagem: quem trabalha atrás delas foi junto */ q.set(press || PRESS.pressOf(null, 'club', { level: o.level })); group.add(q.group); return q; } catch (e) { console.warn('Estádio sem imprensa:', e?.message || e); try { q?.dispose(); } catch { /* já caiu */ } return null; } }
const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
const BUILD = [lot, varzea, municipal, interior, giant, arena, colossus];
const PAVE = '#d3cbbb';
const SEATS = { '4.0': 1578, 4.2: 1512, '5.0': 1997, 5.1: 1726 };   // teto de vagas dos desenhos que ganharam recuo atrás do gol: a torcida na tela não cresce

/**
 * Monta o estádio. `look`: { colors, short }; `opts`: { style: 0 | 1 | 2, sponsors: brandingOf(), press: pressOf(), reduced }. Devolve { group, spots, near, nets, height, outer, press, setScreen, setSponsors, setPress, flash, dispose }.
 * setPress(pressOf(state, modo)) põe a imprensa daquele dia (press-kit.js; os lugares estão em `spots.press`); `press.enter(actors, base)` traz a gente dela.
 * setSponsors(brandingOf()) troca as marcas sem reconstruir nada; flash('goal', { primary, secondary }, s) pisca GOL no LED (níveis 4 e 5) e no placar (3 a 5); flash('off') apaga na hora.
 * De perto (stadium-near.js): warm() adianta, nas folgas, a montagem e os shaders do detalhe (a lente já chama sozinha na primeira imagem da partida vista de cima); setNear(true | false | null) força, proíbe ou devolve ao automático o detalhe da câmera baixa; setFar(lotação de 0 a 1, cores) enche o anel de cima do lado S, que só aparece nela.
 * setLight({ hour: 0 a 24, rain: 0 a 1, inside? }) acende refletores, poças de luz, placas e o manto do nível 6 e devolve a receita { night, sun, hemi, rim, sky } para o dono das luzes da cena (stadium-light.js). `spots.ceremony`: palco, taça, medalhas, foto e caminho do túnel.
 * `opts.real`: o estádio da partida em metros (stadium-real.js), com `real: true` no que devolve; sem ele, sai este, da maquete.
 * `near` é o que fica do lado da câmera e some na partida. `spots.hint` diz à torcida onde o desenho foge do padrão (ver crowd.js); `spots.tunnel` { x, z, ry, kind, w, len } é por onde os times entram, com ry apontando para o campo.
 */
export function makeStadium(mats, level, look, opts) {
  if (opts?.real && REAL) try { return REAL.makeRealStadium(mats, level, look, opts, { addPress, plant }); } catch (e) { console.warn('Estádio em metros falhou, fica o de sempre:', e?.message || e, e?.stack || ''); }
  const lv = Math.max(0, Math.min(6, level | 0)), style = lv && lv < 6 && opts && typeof opts === 'object' ? Math.max(0, Math.min(2, opts.style | 0)) : 0;
  const group = new THREE.Group(), near = new THREE.Group(), spots = [], nat = [], short = (look.short || 'FC').slice(0, 3), c1 = solid(look.colors.primary), c2 = solid(look.colors.secondary); group.position.set(STADIUM.x, 0, STADIUM.z);
  const b = new NoteBuilder(40 + lv + style * 7), nb = new NoteBuilder(50 + lv), ads = new Ads(lv, short, c1, c2, { time: mats.time, reduced: !!opts?.reduced }), hint = {}; let screen = null;
  const track = lv === 3 && style === 2, floor = track ? { around: [25, 14.9, 11.6, '#8fae58'], track: [23.6, 14.2, 11, 2.6] } : lv === 3 ? { around: [style ? 19.4 : 20.2, 13.6, 4, '#c3bba9'] } : lv >= 4 ? { around: [20.6, 14.2, lv === 4 && style !== 1 ? 8 : 3, lv === 4 ? '#b9b3a4' : '#3f7f38'] } : {}; pitchField(b, lv, floor);
  // Anel de circulação em volta, onde chegam os caminhos do lote.
  const rp = (o) => roundRect(0, 0, (31 + o) * 2, (25.4 + o) * 2, 13, 9); if (lv < 2) b.ring(rp(0.9), rp(-0.9), 0.06, lv ? '#d3bd92' : '#cfb083'); else { b.ring(rp(1.6), rp(-1.6), 0.045, '#efe4cc'); b.ring(rp(1.35), rp(-1.35), 0.06, '#dccba8'); if (lv >= 3 && !(lv === 4 && style === 2)) b.ring(rp(-1.6), roundRect(0, 0, 36, 25.2, 3, 9), 0.02, lv > 3 ? PAVE : '#cdc3a6'); for (const x of [-24, -10, 20]) lamp(b, x, 26.9, 3.6, Math.PI / 2); }
  const K = { b, nb, style, c1, c2, short, spots, nat, ads, hint, trees: null, lampRow: rack, newScreen(q, ...a) { screen ||= new Screen(lv < 5 ? 'lamp' : 'led', look, hex); const m = screen.panel(q, ads, ...a); (q === nb ? near : group).add(m); return m; } };
  const height = BUILD[lv](K); for (let cap = SEATS[`${lv}.${style}`], n = cap ? spots.length - cap : 0, i = n; i > 0; i--) spots.splice(Math.floor((i - 0.5) * spots.length / n), 1); // vagas a mais viram lugares vazios, espalhados if (!spots.tunnel) exit(K, -17.4, -11.7, 0.95, 'corner', 2);
  if (lv > 1) hint.spot = [hint.spot?.[0] || { x: 0, z: -12.55, ry: 0 }, hint.spot?.[1] || (lv === 2 ? { x: 12.6, z: -12.55, ry: 0 } : null)]; // a bateria toca atrás da placa, sem o surdo passar por dentro dela
  if (lv) for (const s of [-1, 1]) b.defer(() => farFrame(b, s)); if (lv) for (const s of [-1, 1]) for (const q of [-1, 1]) b.defer(() => { beam(b, [s * FIELD.a, 0.05, q * FIELD.b], [s * FIELD.a, 1.05, q * FIELD.b], 0.07, 0.07, '#ffffff'); b.flag(s * FIELD.a, 0.68, q * FIELD.b, 0.55, 0.36, [c2], 0.4); });
  const shell = b.finish().build(mats); group.add(shell); near.add(nb.finish().build(mats)); group.add(near); const tent = K.glowing ? raiseTent(K, group, near, { time: mats.time, reduced: !!opts?.reduced }) : null; ads.set(opts?.sponsors); const paint = ads.build(); if (paint) group.add(paint);
  // Redes separadas das traves: só elas balançam no gol. Esta é a de longe (malha 'net'); a de perto entra no mesmo grupo por keyplays-fx.js e esconde esta.
  const releasePitch = finishPitch(shell.getObjectByName('flat'), mats, lv, b.head, turfNoise, miniField);
  const nets = []; if (lv > 0) for (const s of [-1, 1]) { const gb = new Builder(1); farNet(gb); const G = gb.build(mats); G.position.set(s * FIELD.a, 0, 0); G.rotation.y = s > 0 ? 0 : Math.PI; group.add(G); nets.push(G); }
  const edge = goalLine(lv, style); spots.guards = edge.guards; spots.ballboys = edge.ballboys; // seguranças e gandulas: [{ x, z, ry }], usados por crowd-life.js; os fotógrafos estão em spots.press
  const lens = new Lens({ mats, lv, style, b, nb, group: shell, near, nets, ads, c1, c2, short, spots, zone: edge.zone, around: floor.around || null, steps: fineSteps, reduced: !!opts?.reduced }); spots.ceremony = ceremony(lv, spots.tunnel); const v3 = new THREE.Vector3(), light = new StadiumLight({ group, near, lens, tent, ads, time: mats.time, lv, lamps: lv === 5 && !b.log.lamps.length ? [-1, 1].flatMap((s) => [-12, -4, 4, 12].map((x) => [x, height * 0.82, s * 14.6, 1.5]).concat([-7, 7].map((z) => [s * 20.6, height * 0.82, z, 1.5]))) : b.log.lamps.map((q) => [...v3.set(...(q.p || [0, 0.3, 0.2])).applyMatrix4(q.m).toArray(), q.s]) }); lens.tick = () => screen?.tick(mats.time.value); group.add(lens); group.children.unshift(group.children.pop()); // a lente vem antes do que ela mostra e esconde
  if (nat.length || K.trees) group.add(plant(nat, K.trees, mats));
  const setScreen = (home, away, score) => screen?.set(home, away, score); setScreen(); spots.booth = ads.booth || null; const press = addPress(group, { level: Math.min(lv, 5), style, spots, hint, time: mats.time, c1, c2, reduced: !!opts?.reduced }, opts?.press); if (Object.keys(hint).length) spots.hint = hint;
  return { group, near, spots, nets, height, outer: 22, press, setScreen, setSponsors: (br) => ads.set(br), setPress(p) { try { return !!(p && press?.set(p)); } catch (e) { console.warn('Imprensa:', e?.message || e); return false; } }, flash(kind, colors, s = 6) { if (screen && kind === 'goal') screen.shout(colors, mats.time.value, s); else if (screen && kind === 'off') screen.tick(Infinity); tent?.flash(kind, colors, s); return ads.flash(kind, colors, s); }, setLight: (o) => light.set(o), warm: () => lens.warm(), setNear: (v) => lens.set(v), setFar: (f, colors) => lens.fill(f, colors), lens, dispose() { releasePitch(); lens.dispose(); light.dispose(); tent?.dispose(); screen?.dispose(); ads.dispose(); press?.dispose(); } };
}
/** Árvores no chão e, em `high` ([espécie, x, y, z, escala]), as que nascem em cima do barranco. */
function plant(nat, high, mats) {
  const Y = new Map(), key = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`, list = [...nat]; for (const [sp, x, y, z, s] of high || []) { list.push([sp, x, z, s]); Y.set(key(x, z), y); } const g = makeNature(list, mats); if (!Y.size) return g;
  const m = new THREE.Matrix4(); g.traverse((o) => { if (!o.isInstancedMesh) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const y = Y.get(key(m.elements[12], m.elements[14])); if (y !== undefined) { m.elements[13] += y; o.setMatrixAt(i, m); } } }); return g;
}
