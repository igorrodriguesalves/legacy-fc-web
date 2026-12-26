// Cotidiano do clube (docs/CONTRATO.md 9.11): distribui gente de verdade do elenco pelas obras, abre os prédios em corte e conduz a câmera de perto.
//
// life-core.js: palco, rotinas e bolas · life-pitch.js: treino · life-brand.js: marca do CT · life-rooms.js: interiores · life-inside.js e life-outside.js: quem faz o quê.
// moves-daily*.js: gestos do dia a dia e objetos de mão (Things).
import * as THREE from './three.js';
import { Builder, disposeGroup, mix } from './geo.js';
import { PLOTS, STADIUM, FIELD, IDS } from './layout.js';
import { solid } from './props.js';
import { hash } from './director/const.js';          // mesma conta da partida: o jogador tem a mesma cara nos dois lugares
import { drawYard } from './buildings.js';
import { Actors } from './actors.js';
import { Dog } from './dog.js';
import { Stage, Balls, clamp } from './life-core.js';
import { buildTraining, apart, dodge, kitMesh, FOCUS_NAME, names } from './life-pitch.js';
import { drawRoom, hasRoom, RoomBuilder } from './life-rooms.js';
import * as inside from './life-inside.js';
import * as outside from './life-outside.js';
import { CtBrand } from './life-brand.js';
import { brandingOf, onCloth } from './brands.js';
import { STANCES } from './actors-moves.js';
import { Things } from './moves-daily-props.js';
import './moves-daily.js'; // registra os gestos do dia a dia
import { HUT, drawHut, drawLocker, locker } from './moves-daily-locker.js';
import { quality } from './quality.js';
import { agenda, weekCast, weekScenes, visitors } from './moves-daily-week.js';

/** Imprensa no cotidiano: opcional. Se o módulo falhar, a sede e a rua ficam sem ela e o resto segue. */
const PR = await import('./life-press.js').catch((e) => { console.warn('Cotidiano sem imprensa:', e?.message || e); return null; }), press = (fn, plain = null) => { if (!PR) return plain; try { return fn(PR); } catch (e) { console.warn('Imprensa no cotidiano:', e?.message || e); return plain; } };
const COUNT = 84, FLOOR = 0.1, SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'], HAIR = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];
const hex = (c) => '#' + new THREE.Color(...solid(c)).getHexString(), weeksText = (n) => `${n} ${n === 1 ? 'semana' : 'semanas'}`, cap = (s) => s[0].toUpperCase() + s.slice(1);
const PACE = { light: 0.82, normal: 1, hard: 1.16 };

export function createLife({ world, mats, rig, emit, reduced, renderer, getState, getMode, getHeight, getBuilding, getStadium, wake }) {
  const actors = new Actors({ count: COUNT, height: 1.9, time: mats.time, reducedMotion: reduced }), balls = new Balls(actors), stage = new Stage(actors, balls, emit), root = new THREE.Group(); root.name = 'cotidiano';
  const things = stage.things = new Things(actors, mats); stage.has = (name) => !!STANCES[name]; stage.mats = mats; stage.root = root;
  actors.group.position.y = balls.group.position.y = things.mesh.position.y = FLOOR; root.add(actors.group, balls.group, things.mesh); world.add(root);
  const dog = new Dog({ size: 0.62, time: mats.time }); dog.group.position.y = 0.07; root.add(dog.group);
  const flowers = (() => { const b = new Builder(8); for (let i = 0; i < 9; i++) b.blob(8.9 + (i % 3) * 0.13, 0.22 + (i % 2) * 0.06, 38.35 + Math.floor(i / 3) * 0.1, 0.09, '#5aa552', ['#e86aa6', '#ffffff', '#f7c948'][i % 3], { detail: 0 }); b.box(9.03, 0.08, 38.5, 0.3, 0.1, 0.34, '#f2ede0', { r: 0 }); const g = b.build(mats); g.visible = false; root.add(g); return g; })();
  const lit = { ...mats, matte: mats.matte.clone(), flat: mats.flat.clone() }; lit.matte.color.setScalar(1.12); lit.flat.color.setScalar(1.12);   // luz acesa dentro das salas
  let state = null, mode = 'club', focus = null, dead = false, t = 0, owed = 0, settled = false;
  /** Cenas por obra: { id, ox, oz, people, tasks, balls, mesh, key }. `in:<id>` é o interior da obra em foco. */
  const scenes = new Map(); let cut = null, sink = 0, sinkTo = 0, sunk = null;

  // ---- Leitura do estado, sempre com valor padrão ----
  const B = (id) => state?.buildings?.[id] || {}, lvl = (id) => clamp(B(id).level | 0, 0, id === 'stadium' ? 5 : 3), weeks = (id) => Math.max(0, B(id).buildWeeksLeft | 0), open = (id) => lvl(id) > 0 && !weeks(id);
  const squad = () => (Array.isArray(state?.squad) ? state.squad.filter(Boolean) : []), nick = (q) => q.nick || q.name || 'Jogador', part = (q) => q.injury?.part || q.injuryPart || inside.PART[hash(q.id) % 4], bad = (q) => (q.morale ?? 60) < 35;
  const colors = () => state?.club?.colors || { primary: '#0b7a80', secondary: '#f2c14e' };
  /** Quem pagou pelo centro de treinamento: vai no uniforme de treino, no colete, no portão e no alambrado. */
  const ct = new CtBrand(), ctBrand = () => brandingOf(state, 'club').training, worn = (cloth) => { const t = onCloth(ctBrand(), cloth); return t ? { sponsor: t, sponsorBack: t } : {}; };
  /** Quem está onde: lesionado, academia, campo (de onde sai a turma do vestiário). Cansado vai para a recuperação. */
  function roster() {
    const all = squad(), injured = all.filter((q) => (q.injuredWeeks || 0) > 0).sort((a, b) => b.injuredWeeks - a.injuredWeeks), ok = all.filter((q) => !((q.injuredWeeks || 0) > 0)), phys = state?.training?.focus === 'physical', g = open('gym') ? Math.min([0, 4, 6, 8][lvl('gym')] + (phys ? 2 : 0), Math.max(0, Math.floor(ok.length * (phys ? 0.5 : 0.42)))) : 0;
    const cast = new Set(weekCast(agenda(state, healed))), byE = ok.filter((q) => q.pos !== 'GK' && !cast.has(q.id)).sort((a, b) => (a.energy ?? 100) - (b.energy ?? 100) || hash(a.id) - hash(b.id)), low = byE.slice(0, Math.ceil(g / 2)), gym = [...low, ...byE.filter((q) => !low.includes(q)).sort((a, b) => hash(a.id + 'f') - hash(b.id + 'f')).slice(0, g - low.length)], rest = ok.filter((q) => !gym.includes(q)), prevent = !injured.length && open('medical') && rest.length > 6 ? rest.filter((q) => q.pos !== 'GK' && !cast.has(q.id)).sort((a, b) => (a.energy ?? 100) - (b.energy ?? 100) || (b.age ?? 0) - (a.age ?? 0))[0] : null; return { all, injured, gym, prevent, field: rest.filter((q) => q !== prevent) };
  }
  function looks() {
    const c = colors(), c1 = hex(c.primary), c2 = hex(c.secondary), num = new Map(squad().map((q, i) => [q.id, i + 1])), body = (h) => ({ skin: SKINS[h % 6], hair: HAIR[(h >>> 4) % 6] }), casual = ['#e8e2d6', '#c25b4a', '#3f6f9b', '#e0b04c', '#6d8f5a', '#8a6fb0', '#d98a5a', '#f1f0ea'];
    return {
      player(q) { const h = hash(q.id), s = { id: String(q.id), ...body(h) }; return q.pos === 'GK' ? { outfit: 'keeper', shirt: '#7ac143', shorts: '#22282e', socks: '#22282e', number: num.get(q.id), ...s, ...worn('#7ac143') } : { outfit: 'training', shirt: c1, shorts: '#27313b', socks: c2, trim: c2, number: num.get(q.id), ...s, ...worn(c1) }; },      // id: a mesma chave da partida (who() em match.js) e do retrato (playerKey)
      staff: (k) => ({ outfit: 'staff', shirt: k % 2 ? hex(mix(c.primary, '#ffffff', 0.25)) : hex(mix(c.primary, '#10161b', 0.35)), pants: k !== 1, cap: k === 0 || k === 2 ? c2 : false, belly: [1.3, 1, 1.1, 1.05, 1.15][k % 5], ...body(k * 53 + 17), ...(k === 0 ? { hair: '#8b8580' } : {}) }),
      medic: (k) => ({ outfit: 'medic', ...body(k * 71 + 5) }), clerk: (k) => ({ outfit: 'staff', shirt: c1, trim: c2, cap: c2, pants: true, ...body(k * 31 + 3) }),
      suit: (k) => ({ outfit: 'casual', shirt: ['#f3f4f2', '#cfe0ea', '#2e3a46', '#e9ddc8', c1][k % 5], shorts: ['#27313b', '#3b4a5c', '#4d4438'][k % 3], pants: true, cap: false, belly: 1.05 + (k % 3) * 0.12, ...body(k * 97 + 11) }),
      fan: (k) => ({ outfit: 'casual', shirt: k % 3 ? casual[(k * 5) % 8] : c1, pants: k % 2 === 0, cap: k % 5 === 1 ? c2 : false, ...body(k * 43 + 9) }), vendor: () => ({ outfit: 'casual', shirt: '#f6f2e6', shorts: '#3f6f9b', cap: '#e8432f', ...body(41) }),
      kid: (k, street) => ({ outfit: 'kid', shirt: street ? casual[(k * 3) % 8] : k % 9 === 4 ? '#7ac143' : c2, shorts: street ? '#3b4a5c' : c1, socks: street ? undefined : c1, trim: c1, scale: 0.66 + (k % 4) * 0.035, hairStyle: ['short', 'curly', 'buzz', 'side', 'afro', 'quiff', 'long', 'braids'][(k * 5 + (k >> 3)) % 8], ...body(k * 67 + 23) }),
      keeperMan: (k = 0) => ({ outfit: 'casual', shirt: ['#6b8a5a', '#8a9aa3', '#5d7f98'][k], shorts: '#4a5560', pants: true, cap: ['#d9c48a', false, '#f3f1ea'][k], ...body(k * 29 + 31) }), worker: (k, h) => ({ outfit: 'worker', helmet: h || '#f2b91d', ...body(k * 37 + 13) }),
    };
  }
  /** Quem ainda está no vestiário enquanto os outros treinam: o mais abatido, o capitão de vez em quando e mais uns, no máximo seis e nunca desfalcando o treino. */
  function dressing(F) { if (!open('pitch')) return []; const cast = new Set(weekCast(agenda(state, healed))), L = F.filter((q) => q.pos !== 'GK' && !cast.has(q.id)), n = Math.min(quality.near > 0 ? 5 : 2, Math.max(L.length > 5 ? 2 : 0, Math.floor((L.length - 4) * 0.55))), gk = F.filter((q) => q.pos === 'GK').slice(1, 2); if (n < 2) return []; const w = week(), cap = state?.lineup?.captainId, rank = (q) => hash(`${q.id}v${w}`) % 1000 - (bad(q) ? 900 : 0) - (q.id === cap && w % 2 ? 900 : 0); return [...[...L].sort((a, b) => rank(a) - rank(b)).slice(0, n), ...gk]; }
  /** Semana corrente: escolhe as variações do dia a dia, sempre as mesmas para a mesma semana e o mesmo jogador, sem tocar na semente da simulação. */
  let healed = null, hurtWas = null, showed = ''; // quem estava lesionado na rodada anterior e agora está apto: volta aplaudido
  function noteHealed() { const w = week(), club = state.club?.name, now = new Set(squad().filter((q) => q.injuredWeeks > 0).map((q) => q.id)); if (hurtWas && hurtWas.club === club && w === hurtWas.w + 1) { const q = squad().find((p) => hurtWas.ids.has(p.id) && !now.has(p.id)); healed = q ? { week: w, id: q.id } : null; } if (!hurtWas || hurtWas.club !== club || w !== hurtWas.w) hurtWas = { club, w, ids: now }; }
  const week = () => (state?.season?.number | 0) * 100 + (state?.season?.round | 0), avg = (L, f, d) => (L.length ? L.reduce((t, q) => t + (f(q) ?? d), 0) / L.length : d);
  /** Dois que não se bicam (pior entrosamento do elenco, bem abaixo do neutro) e que estão em condição de treinar. */
  function rift(L) { const B = state?.bonds, on = new Set(L.map((q) => q.id)); let best = null, v = 24; if (B && typeof B === 'object') for (const k in B) if (B[k] < v) { const [a, b] = k.split('|'); if (on.has(a) && on.has(b)) { v = B[k]; best = [a, b]; } } return best; }
  /** Reforço anunciado nesta rodada, lido do noticiário do clube. */
  function newcomer(L) { const n = (Array.isArray(state?.news) ? state.news : []).find((q) => q?.kind === 'squad' && q.season === state.season?.number && q.round === state.season?.round && /novo refor/i.test(q.text || '')); return n ? L.find((q) => q.nick && n.text.startsWith(q.nick)) || null : null; }
  /** Jogo da rodada `d` a partir de hoje (0: o próximo; -1: o último): { home, opp }. */
  function fixture(d = 0) { const S = state?.season, me = state?.teams?.find((t) => t.isPlayer)?.id, g = S?.fixtures?.[(S.round | 0) + d]?.find?.((q) => q.homeId === me || q.awayId === me); return g ? { home: g.homeId === me, opp: state.teams.find((t) => t.id === (g.homeId === me ? g.awayId : g.homeId)) || null } : null; }
  /** Semana de jogo grande em casa: adversário mais forte ou reta final. */
  function bigGame() { const f = fixture(), me = state?.teams?.find((t) => t.isPlayer), pw = (t) => (t ? (t.atk + t.mid + t.def) / 3 : 0); return !!f?.home && (pw(f.opp) > pw(me) * 1.05 || (state.season.totalRounds || 14) - (state.season.round | 0) <= 3); }
  function wrapState() { const c = colors(), r = roster(), all = r.all, ag = agenda(state, healed), away = dressing(r.field), on = r.field.filter((q) => !away.includes(q)); return { ...r, week: week(), agenda: ag, vibe: clamp(avg(all, (q) => q.morale, 60) + (ag.result === 'win' ? 6 : ag.result === 'loss' ? -8 : 0) - (ag.debt ? 12 : 0), 0, 100), tired: avg(r.field, (q) => q.energy, 80), rift: rift(on), field: on, locker: away, captain: state?.lineup?.captainId || null, newcomer: newcomer(all), big: bigGame(), back: fixture(-1)?.home === false, leave: ag.travel && fixture(-1)?.home !== false, level: lvl('stadium'), looks: looks(), nick, part, c1: hex(c.primary), c2: hex(c.secondary), fans: state?.club?.fans ?? 100, mood: state?.club?.fansMood ?? 55, pace: PACE[state?.training?.intensity] || 1, focus: FOCUS_NAME[state?.training?.focus] ? state.training.focus : 'balanced', bonds: state?.bonds && typeof state.bonds === 'object' ? state.bonds : null, low: bad, titles: state?.stats?.titles | 0 }; }

  // ---- Montagem ----
  const mkScene = (id, extra) => { const P = id === 'street' ? { x: 0, z: 0 } : PLOTS[id], sc = { id, ox: P.x, oz: P.z, lv: PLOTS[id] ? lvl(id) : 0, people: [], tasks: [], balls: [], mesh: null, stage, near: focus === id, lite: !(quality.near > 0), ...extra }; return sc; };
  function wipe(name) { const sc = scenes.get(name); if (!sc) return; if (name === 'hut' && hut && !keys.hut) hut = null; stage.clear(sc); things.clear(sc); if (sc.mesh) disposeGroup(sc.mesh); press(() => sc.press?.dispose()); if (sc.bus) disposeGroup(sc.bus); scenes.delete(name); }
  const mesh = (sc, draw, x = sc.ox, z = sc.oz) => { const b = new Builder(5); draw(b); const g = b.build(mats); g.position.set(x, 0, z); root.add(g); sc.mesh = g; shadows(); return g; };
  let wantShadow = false; const shadows = () => { wantShadow = true; };
  /** Perto da obra a sombra do sol cobre só o lote: fica nítida e sem riscos nas paredes. */
  const sun = world.children.find((o) => o.isDirectionalLight && o.castShadow), wideSun = sun ? (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(sun.shadow.camera) : null, v = new THREE.Vector3(); let tight = null;
  function sunOn(id) { if (!sun || tight === id) return; tight = id; const c = sun.shadow.camera; if (id) { const P = PLOTS[id], r = id === 'stadium' ? 34 : 21; sun.updateMatrixWorld(); sun.shadow.updateMatrices(sun); v.set(P.x, 0, P.z).applyMatrix4(c.matrixWorldInverse); Object.assign(c, { left: v.x - r, right: v.x + r, top: v.y + r * 0.9, bottom: v.y - r * 0.9 }); } else Object.assign(c, wideSun); c.updateProjectionMatrix(); shadows(); }
  const at = () => (open('pitch') ? 'pitch' : 'stadium');       // onde é o treino

  function buildField(W) {
    const home = at(), big = home === 'stadium', sc = mkScene(home), F = big ? { gx: FIELD.a, gw: 4.6, k: 1.45, big: true } : { gx: 9.85, gw: 2.9, k: 1, big: false }, lv = big ? Math.min(3, Math.max(1, lvl('stadium') - 1)) : lvl('pitch'), hurt = open('medical') ? [] : W.injured, bench = big ? [4.6, -11.6, 0] : [6.4, -5.95, 0];
    sc.F = F; const gate = !big && lv >= 2; if (gate) ct.paint(ctBrand(), { primary: W.c1, secondary: W.c2 }, state?.club?.short || 'FC'); const m = kitMesh(mats, W.focus, F, lv, W.c1, W.c2, (b) => { if (gate) ct.frame(b, W.c1, W.c2); if (!big) outside.clothesline(b, W); }, W.week); if (gate) m.add(ct.mesh()); sc.marks = m.userData.marks; if (!big) { const h = new Builder(6), k = m.children.find((o) => o.name === 'matte'); drawHut(h, lv, { c1: solid(colors().primary), c2: solid(colors().secondary) }); const q = h.build(mats, { merge: true }).children[0]; if (k && q) sc.shut = { mesh: k, n: fuse(k, q) }; } m.position.set(sc.ox, 0, sc.oz); root.add(m); sc.mesh = m; if (hurt.length) { const b = new Builder(4); outside.sidelineKit(b, Math.min(6, hurt.length), bench[0], bench[1], 0); const g = b.build(mats); g.position.y = 0.06; m.add(g); } shadows();
    if (W.agenda.debt && !big) { sc.boss = stage.agent(sc, W.looks.suit(9), { role: 'boss', seed: 44 + W.week }); if (sc.boss) { sc.boss.place(5.6, 8.4, Math.PI); sc.boss.show(false); } }
    buildTraining(stage, sc, { players: W.field, focus: W.focus, F, lv, pace: W.pace, vest: '#ff7a1a', looks: W.looks, bonds: W.bonds, low: W.low, week: W.week, vibe: W.vibe, tired: W.tired, rift: W.rift, captain: W.captain, agenda: W.agenda }); outside.sideline(stage, sc, W, hurt, bench); scenes.set('field', sc); if (hut?.u > 0) hideShut(true); // treino trocado com o vestiário aberto: a malha nova também nasce sem o anexo fechado
  }
  function buildSpot(id, W) {
    const lv = lvl(id);
    if (!lv || id === 'pitch') return; const sc = mkScene(id); if (id === 'academy') outside.academyYard(stage, sc, W);
    else if (focus !== id) outside.doorway(stage, sc, W, id === 'gym' ? W.gym.slice(0, 2).map((q) => ({ o: W.looks.player(q), name: nick(q) })) : id === 'medical' ? doorMedical(W) : id === 'store' ? Array.from({ length: Math.round(clamp(1 + Math.log10(Math.max(10, W.fans)) * (0.5 + W.mood / 150), 2, 5)) }, (_, k) => ({ o: W.looks.fan(k), bag: 1 })) : [0, 1].map((k) => ({ o: W.looks.suit(k) })));
    if (id === 'office') { const p = outside.flagPole(mats, lv, W); root.add(p.g); sc.mesh = p.g; shadows(); outside.flagKeeper(stage, sc, W, p); }
    scenes.set(id, sc);
  }
  const doorMedical = (W) => { const L = W.injured, c = L.find((q) => inside.phase(q.injuredWeeks) === 'crutch'), j = L.find((q) => inside.phase(q.injuredWeeks) === 'return'), out = []; if (j) out.push({ o: W.looks.player(j), name: nick(j), jog: 1 }); if (c) out.unshift({ o: W.looks.player(c), name: nick(c), pose: 'crutch', v: 0.62 }); if (!out.length) out.push({ o: W.looks.medic(0) }); if (out.length === 1) out.push({ o: W.looks.medic(1) }); return out; };
  function buildStreet(W) { const sc = mkScene('street'); mesh(sc, (b) => outside.streetKit(b)); outside.street(stage, sc, W, dog, flowers); scenes.set('street', sc); }

  /** Vestiário atrás do campo de treino: fechado na visão geral, aberto e com gente no foco do campo. */
  /** Junta a malha `b` no fim da malha `a` (mesmo material): uma chamada de desenho só. Devolve quantos vértices eram de `a`. */
  function fuse(a, b) { const G = a.geometry, Q = b.geometry, g = new THREE.BufferGeometry(), n = G.attributes.position.count; for (const k of ['position', 'color', 'normal']) { const x = G.attributes[k].array, y = Q.attributes[k].array, o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); g.setAttribute(k, new THREE.BufferAttribute(o, 3)); } G.dispose(); Q.dispose(); a.geometry = g; return n; }
  /** O anexo fechado mora na malha do treino; com o telhado aberto, essa parte some e entram o interior e o telhado que se move. */
  const hideShut = (on) => { const f = scenes.get('field'); if (f?.shut) f.shut.mesh.geometry.setDrawRange(0, on ? f.shut.n : Infinity); };
  function buildHut(W) {
    const lv = lvl('pitch'), on = focus === 'pitch', was = hut, sc = mkScene('pitch', { hut: true }); hut = { sc, u: was?.u ?? 0, to: on ? 1 : 0 }; if (reduced) hut.u = hut.to; scenes.set('hut', sc); if (!on && hut.u <= 0) { hideShut(false); return; }
    const c = colors(), look = { c1: solid(c.primary), c2: solid(c.secondary) }, g = new THREE.Group(), lid = new Builder(6), rb = new RoomBuilder(11); drawHut(lid, lv, look); sc.lid = lid.build(mats, { merge: true }); drawLocker(rb, lv, look); sc.room = rb.build(lit, { merge: true }); g.add(sc.lid, sc.room); g.position.set(sc.ox, 0, sc.oz); root.add(g); sc.mesh = g; liftRoof(); if (on) { locker(stage, sc, W); if (!sc.lite) outside.laundry(stage, sc, W); visitors(stage, sc, W); } shadows();
  }
  let hut = null; const liftRoof = () => { hideShut(hut.u > 0); const e = hut.u * hut.u * (3 - 2 * hut.u), L = hut.sc.lid; if (!L) return; L.scale.y = Math.max(0.02, 1 - e); L.visible = hut.u < 0.97; if (hut.sc.room) hut.sc.room.visible = hut.u > 0.03; for (const p of hut.sc.people) actors.setActive(p.i, hut.u > 0.6 && !p.hidden); };

  /** Interior da obra em foco: quintal sem prédio, sala mobiliada e gente. */
  function buildCut(id, W) {
    const lv = lvl(id), sc = mkScene(id, { inner: true }), c = colors(), look = { c1: solid(c.primary), c2: solid(c.secondary), short: state?.club?.short || 'FC', titles: W.titles }, yard = new Builder(id.length * 97 + lv), rb = new RoomBuilder(9); drawYard(yard, id, lv, look); const R = drawRoom(rb, id, lv, look), g = new THREE.Group(), y = yard.build(mats), r = rb.build(lit); g.add(y, r); g.position.set(sc.ox, 0, sc.oz); root.add(g); sc.mesh = g; sc.room = r; sc.R = R; if (id === 'office') { sc.conf = press((q) => q.isOpen(state), false); sc.press = press((q) => q.office(stage, sc, R, W, { state, time: mats.time, reduced })); if (sc.press) r.add(sc.press.k.mesh); } inside[id](stage, sc, R, W); scenes.set('in:' + id, sc); shadows(); return sc;
  }

  // ---- Chaves: só refaz a cena que mudou ----
  const keys = {}; function plan(W) {
    const c = colors(), col = c.primary + c.secondary + (state?.club?.short || '') + (ctBrand()?.name || ''), who = (L) => L.map((q) => `${q.id}${bad(q) ? '-' : ''}`).join(), hurt = W.injured.map((q) => `${q.id}:${q.injuredWeeks}`).join(), out = {}, f = (id) => (focus === id ? '*' : ''); let nb = 0; if (W.bonds) for (const k in W.bonds) if (W.bonds[k] >= 60) nb++;
    out.field = [at(), lvl(at()), W.week, Math.round(W.vibe / 12), W.focus, W.pace, who(W.field), nb, Object.values(W.agenda).map((v) => v?.id || v).join(), open('medical') ? '' : hurt, col, squad().length].join('|');
    for (const id of IDS) { if (id === 'pitch') { if (weeks(id)) out['site:' + id] = [lvl(id), col, f(id)].join('|'); continue; } if (weeks(id)) { out['site:' + id] = [lvl(id), col, f(id)].join('|'); if (id !== 'stadium') continue; } if (id === 'stadium') out[id] = [lvl(id), at() === id, col].join('|'); else if (lvl(id)) out[id] = [lvl(id), col, f(id), id === 'academy' ? W.agenda.trial : '', id === 'gym' ? who(W.gym.slice(0, 2)) : id === 'medical' ? hurt : id === 'store' ? `${Math.round(Math.log2(W.fans + 1))},${Math.round(W.mood / 20)}` : ''].join('|'); }
    if (open('pitch')) out.hut = [lvl('pitch'), col, focus === 'pitch' ? `*${who(W.locker)},${W.week},${Math.round(W.vibe / 12)}` : ''].join('|');
    out.street = [col, W.fans > 800, W.week, W.big, W.back, W.leave].join('|'); if (PR && !weeks('stadium')) out.passage = [col, press((q) => q.streetKey(state), '')].join('|'); if (focus && hasRoom(focus) && open(focus)) out['in:' + focus] = [lvl(focus), col, focus === 'gym' ? who(W.gym) + W.pace : focus === 'medical' ? hurt + (W.prevent?.id || '') : focus === 'office' ? W.titles + (W.agenda.brand?.id || '') + '|' + (W.newcomer?.id || '') + press((q) => q.roomKey(state), '') : focus === 'store' ? `${Math.round(Math.log2(W.fans + 1))},${Math.round(W.mood / 20)}` : ''].join('|'); return out;
  }
  function refresh() {
    if (dead || mode !== 'club' || !state?.club) return; const W = wrapState(), want = plan(W); for (const k of Object.keys(keys)) if (want[k] !== keys[k]) { wipe(k); delete keys[k]; }
    if (cut && !want['in:' + cut.id]) closeCut(true);
    for (const k of Object.keys(want)) { if (keys[k] === want[k]) continue; keys[k] = want[k]; try { if (k === 'field') buildField(W); else if (k === 'hut') buildHut(W); else if (k === 'street') buildStreet(W); else if (k === 'passage') { const sc = mkScene('street'); scenes.set(k, sc); sc.press = press((q) => q.street(stage, sc, W, { state, time: mats.time, reduced })); if (sc.press) root.add(sc.press.k.mesh); } else if (k.startsWith('in:')) buildCut(k.slice(3), W); else if (k.startsWith('site:')) buildSiteOnly(k.slice(5), W); else buildPlain(k, W); } catch (e) { console.error('Cotidiano, cena ' + k + ':', e); } }
    if (settled) hideFar(); applyCut();
  }
  function buildSiteOnly(id, W) { const sc = mkScene(id); sc.site = true; scenes.set('site:' + id, sc); mesh(sc, (b) => outside.site(stage, sc, W, b), 0, 0); }
  function buildPlain(id, W) { const w = weeks(id); if (w && id !== 'stadium') return; if (id === 'stadium') { const sc = mkScene(id); scenes.set(id, sc); outside.stadium(stage, sc, W, getStadium?.(), at() === 'stadium'); } else buildSpot(id, W); }

  // ---- Corte e câmera ----
  const ease = (u) => u * u * (3 - 2 * u);
  function applyCut() {
    if (!cut) return; const e = ease(cut.u), b = getBuilding?.(cut.id), sc = scenes.get('in:' + cut.id); if (b) { b.scale.y = Math.max(0.015, 1 - e); b.visible = cut.u < 0.98; } if (sc?.mesh) { sc.mesh.visible = cut.u > 0.02; sc.room.scale.y = Math.max(0.03, e); } if (sc) for (const p of sc.people) actors.setActive(p.i, cut.u > 0.72 && !p.hidden);
  }
  function closeCut(now) { if (!cut) return; const b = getBuilding?.(cut.id); if (now) { if (b) { b.scale.y = 1; b.visible = true; } cut = null; shadows(); } else cut.to = 0; }
  function applySink() { const g = getStadium?.()?.group; if (sunk && sunk !== g) { sunk.scale.y = 1; sunk.visible = true; } sunk = g; if (g) { g.scale.y = Math.max(0.012, 1 - ease(sink)); g.visible = sink < 1; } }
  /** Longe da obra em foco ninguém é desenhado nem calculado. */
  const visible = (sc) => !focus || sc.id === focus; const hideFar = () => { for (const sc of scenes.values()) { const on = visible(sc); for (const p of sc.people) if (!sc.inner) actors.setActive(p.i, on && !p.hidden); } dog.group.visible = !focus; }; const showAll = () => { for (const sc of scenes.values()) if (!sc.inner) for (const p of sc.people) actors.setActive(p.i, !p.hidden); dog.group.visible = true; };

  const cam = { t: 0, next: 0, look: 0, wide: true, free: '', n: 0, who: null }, own = (rate) => { rig.mode = 'life'; rig.rate = rate; rig.vel.x = rig.vel.z = 0; };
  function wideBox() { const P = PLOTS[focus], sc = scenes.get('in:' + focus); if (sc) { const q = sc.R.box; return [P.x + q[0], P.x + q[1], P.z + q[2], P.z + q[3], 2.2]; } if (focus === 'pitch') return [P.x - 10.8, P.x + 10.8, P.z - 6.6, P.z + 6.6, 2]; if (focus === 'stadium') return [STADIUM.x - 17, STADIUM.x + 17, STADIUM.z - 13, STADIUM.z + 12, 2]; const w = P.w / 2, d = P.d / 2; return [P.x - w, P.x + w, P.z - d, P.z + d, Math.min(8, getHeight?.(focus) ?? 4)]; }
  const area = () => { const i = rig.insets; return `${rig.w}|${rig.h}|${Math.round(i.top + i.bottom * 3 + i.right * 7)}`; };
  function shootWide(rate) { const [x0, x1, z0, z1, h] = wideBox(), q = []; for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, h]) q.push([x, y, z]); const yaw = 0.42, pitch = focus === 'stadium' ? 0.86 : 0.74, f = rig.fit(q, yaw, pitch, 0.97, 0.9); own(rate); rig.setOffset(); Object.assign(rig.des, f, { y: 0.4, yaw, pitch, fov: 24 }); cam.wideD = f.d; cam.wide = true; cam.free = area(); cam.next = cam.t + (cam.n ? 5.5 : 5); }
  /** O que pode tapar a câmera no campo de treino, em coordenadas do lote: [x, y, z, raio] (refletores e o portal da frente). */
  const blockers = () => { if (focus !== 'pitch') return []; const lv = lvl('pitch'), L = []; if (lv >= 2) { for (const i of [-1, 1]) for (const j of lv === 3 ? [-1, 1] : [-1]) L.push([i * 11.25, lv === 3 ? 7.2 : 5.8, j * 7, 1.7]); for (const x of [3.6, 5.6, 7.6]) L.push([x, 1.6, 6.7, 1.25]); } if (lv === 3) L.push([7, 3.2, -7.1, 2]); return L; };
  /** Vista livre até (x, z)? Devolve o giro pedido ou o mais perto dele que não passa por um obstáculo. */
  function openYaw(x, z, d, yaw, pitch) { const L = blockers(); if (!L.length) return yaw; const P = PLOTS[focus], cp = Math.cos(pitch), sp = Math.sin(pitch), bad = (w) => { const a = Math.sin(w) * cp, c = Math.cos(w) * cp; let n = 0; for (const [bx, by, bz, r] of L) { const dx = P.x + bx - x, dy = by - 0.85, dz = P.z + bz - z, t = dx * a + dy * sp + dz * c; if (t < 1 || t > d + 1) continue; const q = Math.hypot(dx - a * t, dy - sp * t, dz - c * t); if (q < r + 0.5) n += r + 0.5 - q; } return n; }; let best = yaw, v = bad(yaw); for (const o of [0.2, -0.2, 0.4, -0.4, 0.62, -0.62, 0.85]) { if (v <= 0) break; const q = bad(yaw + o); if (q < v - 0.05) { v = q; best = yaw + o; } } return best; }
  /** Plano fechado: segue um grupo ou alguém por alguns segundos. */
  function shootNear() {
    const sc = scenes.get('in:' + focus) || (scenes.get('field')?.id === focus ? scenes.get('field') : scenes.get('site:' + focus) || scenes.get(focus)); const hutTurn = focus === 'pitch' && cam.n % 3 === 1 && scenes.get('hut')?.people.length; const L = hutTurn ? scenes.get('hut').people.filter((p) => !p.hidden && p.role !== 'laundry') : [...(sc?.people || []), ...(focus === 'academy' && sc?.inner ? scenes.get('academy')?.people || [] : [])].filter((p) => !p.hidden); if (!L.length) return shootWide(1.3); cam.n++; const named = L.filter((p) => p.name), pool = named.length && cam.n % 4 ? named : L; cam.who = pool[(cam.n * 5 + 2) % pool.length]; cam.wide = false; cam.next = cam.t + 7.5; own(1.25); const f = rig.free(), port = f.w < f.h * 0.9; rig.setOffset(); Object.assign(rig.des, { yaw: 0.42 + Math.sin(cam.n * 2.1) * 0.22 + (cam.who.spot?.type === 'legpress' ? 0.72 : 0), pitch: scenes.has('in:' + focus) ? 0.72 : 0.6, d: clamp((port ? 5.2 : 7.4) * rig.focal / f.w, 15, 44), y: 0.85, fov: 24 }); rig.des.yaw = openYaw(cam.who.a.x, cam.who.a.z, rig.des.d, rig.des.yaw, rig.des.pitch); cam.look = cam.t; if (rig.des.d > cam.wideD) shootWide(1.3);
  }
  function camera(dt) {
    cam.t += dt; if (!focus) return; if (rig.mode !== 'life') { cam.who = null; return; } if (cam.free !== area()) { shootWide(2.6); return; } if (cam.who && !cam.wide) { const a = cam.who.a; rig.des.x += (a.x - rig.des.x) * Math.min(1, dt * 1.6); rig.des.z += (a.z - rig.des.z) * Math.min(1, dt * 1.6); if (cam.who.dead || cam.who.hidden) cam.next = 0; if (cam.t - cam.look > 0.5) { cam.look = cam.t; rig.des.yaw = openYaw(a.x, a.z, rig.des.d, rig.des.yaw, rig.des.pitch); } } if (!reduced && cam.t > cam.next) { if (cam.wide || cam.n % 3) shootNear(); else { cam.n++; shootWide(1.2); } }
  }
  /** Limites de quem arrasta e aproxima com os dedos durante o foco. */
  function reach() { const D = rig.des, q = wideBox(), [x0, x1, , z1] = q, z0 = focus === 'pitch' && hut ? PLOTS.pitch.z + HUT[2] : q[2]; D.d = clamp(D.d, 13, cam.wideD * 1.25); D.x = clamp(D.x, x0, x1); D.z = clamp(D.z, z0, z1); D.y = 0.6; }

  function setFocus(id) {
    if (dead) return false; const ok = id && PLOTS[id] && mode === 'club' && state ? id : null; if (!ok) { if (focus) { emit?.({ type: 'life', id: focus, sound: 'place', near: 0 }); focus = null; stage.focus = null; settled = false; delete rig.limit; sinkTo = 0; sunOn(null); showAll(); if (cut) { cut.to = 0; } else refresh(); } return false; }
    if (focus !== ok) { if (cut && cut.id !== ok) { wipe('in:' + cut.id); delete keys['in:' + cut.id]; closeCut(true); } focus = ok; stage.focus = ok; settled = false; cam.n = 0; cam.t = 0; showAll(); if (hasRoom(ok) && open(ok)) { cut = { id: ok, u: cut?.id === ok ? cut.u : 0, to: 1 }; if (reduced) cut.u = 1; } sinkTo = PLOTS[ok].z < 0 && ok !== 'stadium' && (getHeight?.('stadium') ?? 0) > 7 ? 1 : 0; refresh(); }
    emit?.({ type: 'life', id: ok, sound: 'place', near: 1, open: open(ok), site: weeks(ok) > 0 }); // cama de som da obra
    rig.limit = reach; if (rig.mode !== 'life' || cam.t === 0) shootWide(3); if (ok === 'pitch') { const f = scenes.get('field'), k = weekScenes(agenda(state, healed))[0], t = f?.tasks[0], tag = `${week()}${k}`; if (k && t && !f.scene && showed !== tag) { showed = tag; f.next = k; if (t.wait > 9) t.wait = 9; } } wake?.(); return true;
  }

  // ---- Texto para a interface ----
  const list = (L, max = 3) => names(L.map((q) => ({ name: q.name && q.a ? q.name : nick(q) })), max);
  function trainingLines(max = 4) {
    const sc = scenes.get('field'), W = roster(), n = W.field.length, f = FOCUS_NAME[state?.training?.focus] || 'equilibrado', out = []; out.push(n ? `Treino ${f}: ${n} ${n === 1 ? 'jogador' : 'jogadores'} em campo${{ light: ', ritmo leve', hard: ', ritmo puxado' }[state?.training?.intensity] || ''}` : 'Ninguém em condição de treinar hoje'); if (sc?.scene) out.push(sc.scene); if (sc) for (const g of sc.groups || []) { if (out.length > max) break; if (g.L.length) out.push(cap(g.label())); } const sad = W.field.find(bad); if (sad && out.length <= max + 1) out.push(`${nick(sad)} treina à parte, de cabeça baixa`); return out;
  }
  const HOW = { crutch: 'de muletas, fazendo exame', acute: 'com gelo no', physio: 'na fisioterapia', return: 'quase de volta, já dá um trote' };
  function treat(q) { const ph = inside.phase(q.injuredWeeks), live = scenes.get('in:medical')?.pts?.find((p) => p.id === q.id), d = live?.doing?.[1]; const now = d === 'tub' ? 'na banheira de gelo' : d === 'band' ? 'no exercício com elástico' : d === 'balance' ? 'no disco de equilíbrio' : d === 'raise' ? 'alongando a posterior na maca' : d === 'step' ? 'no sobe e desce do degrau' : d === 'bridge' ? 'fazendo ponte no colchonete' : d === 'exam' ? 'ouvindo o médico explicar o exame' : d === 'wrap' ? `enfaixando ${part(q) === 'coxa' || part(q) === 'panturrilha' ? 'a' : 'o'} ${part(q)}` : live?.trot ? 'dando o primeiro trote da volta' : d === 'rub' ? `recebendo massagem na ${part(q) === 'coxa' ? 'coxa' : 'perna'}` : d === 'ice' || d === 'lie' || ph === 'acute' ? `com gelo ${part(q) === 'coxa' || part(q) === 'panturrilha' ? 'na' : 'no'} ${part(q)}` : HOW[ph]; return `Em tratamento: ${nick(q)} (${weeksText(q.injuredWeeks)}), ${now}`; }
  function info(id) {
    if (!state?.club || !PLOTS[id]) return null; const w = weeks(id), lv = lvl(id), lines = [], R = roster(), W = state.club; let title = 'Agora';
    if (w) { title = 'Obra em andamento'; lines.push(`${lv ? `Obra do nível ${lv + 1}` : 'Obra do nível 1'}: ${w === 1 ? 'falta' : 'faltam'} ${weeksText(w)}`, 'Pedreiros no batente e o mestre de obras com a planta na mão'); if (id === 'pitch') lines.push('Enquanto isso, o treino é no gramado do estádio'); if (id === 'medical' && R.injured.length) lines.push(`${list(R.injured)} no banco, com gelo`); if (id !== 'stadium') return { title, lines }; }
    if (id === 'pitch') { const hutSays = scenes.get('hut')?.say?.(); if (!lv) return { title: 'Terreno vazio', lines: ['Sem campo próprio, o elenco treina no gramado do estádio', trainingLines(0)[0]] }; return { title: `Treino ${FOCUS_NAME[state.training?.focus] || 'equilibrado'}`, lines: [...trainingLines(), ...(scenes.get('hut')?.visit ? [scenes.get('hut').visit] : []), ...(hutSays ? [hutSays] : [])] }; }
    if (id === 'stadium') { title = w ? title : 'Dia sem jogo no estádio'; if (at() === 'stadium') lines.push(...trainingLines(2)); lines.push(...(scenes.get('stadium')?.does || ['O zelador cuida do campo']).slice(0, at() === 'stadium' ? 1 : 3)); if (!open('medical') && !weeks('medical') && R.injured.length && at() === 'stadium') lines.push(...R.injured.slice(0, 2).map(treat)); return { title, lines }; }
    if (id === 'medical') { if (!lv) return { title: 'Terreno vazio', lines: R.injured.length ? R.injured.slice(0, 4).map((q) => `${nick(q)} (${weeksText(q.injuredWeeks)}) está no banco do treino, com gelo ${['coxa', 'panturrilha'].includes(part(q)) ? 'na' : 'no'} ${part(q)}`) : ['Só uma caixa de primeiros socorros; sorte que ninguém se machucou'] }; if (!R.injured.length) return { title: 'Sala tranquila', lines: ['Nenhum lesionado: estaleiro vazio', R.prevent ? `${nick(R.prevent)} faz trabalho preventivo com o fisioterapeuta` : 'O fisioterapeuta aproveita para arrumar a sala'] }; return { title: 'No departamento médico', lines: R.injured.slice(0, 5).map(treat) }; }
    if (!lv) return { title: 'Terreno vazio', lines: [{ gym: 'Sem academia, força é flexão e agachamento no gramado', academy: 'A molecada bate bola na rua, em frente ao portão', store: 'Ainda não tem onde comprar a camisa do clube', office: 'Por enquanto, a diretoria se reúne na mesa do boteco' }[id]] };
    if (id === 'gym') { title = 'Na academia'; const say = scenes.get('in:gym')?.say?.() || [], tired = R.gym.filter((q) => (q.energy ?? 100) < 65), fit = R.gym.filter((q) => !tired.includes(q)); if (say.length) lines.push(...say.slice(0, 5)); else { if (tired.length) lines.push(`Recuperação leve: ${list(tired)}`); if (fit.length) lines.push(`Puxando ferro: ${list(fit)}`); } if (!lines.length) lines.push('Aparelhos livres: só o preparador físico na sala'); }
    else if (id === 'academy') { title = 'Garotos em campo'; const s = scenes.get('academy'); lines.push(`${s?.kids || 6} garotos no treino${s?.does?.length ? `: ${s.does.join(' e ')}` : ''}`, lv > 1 ? 'Aula na sala, prato feito no refeitório, soneca no beliche e família coruja na beira do campo' : 'Aula na sala e família coruja na beira do campo'); }
    else if (id === 'store') { const s = scenes.get('in:store'), m = W.fansMood ?? 55; title = 'Na loja'; lines.push(s ? `${s.n} torcedores na loja${s.queue.length ? `, ${s.queue.length} na fila do caixa` : ''}` : (W.fans ?? 0) > 1500 ? 'Movimento bom: gente saindo de sacola cheia' : 'Movimento de bairro, uma venda por vez', m >= 65 ? 'Torcida animada: camisa sai que nem pão quente' : m < 40 ? 'Torcida de cara fechada: olha muito e compra pouco' : 'Torcida curiosa, namorando a vitrine'); }
    else { title = 'Na sede'; if (press((q) => q.isOpen(state), false)) lines.push('Coletiva do treinador: sala cheia e microfone ligado'); const star = scenes.get('in:office')?.star; if (star) lines.push(`Contrato novo: ${star} assina, aperta a mão do presidente e posa com a camisa`); lines.push('Reunião em volta do quadro tático', star ? 'Fotógrafo a postos para a apresentação' : scenes.get('in:office')?.deal ? `Presidente negocia patrocínio com a marca ${scenes.get('in:office').deal}` : 'Presidente no telefone, resolvendo a semana'); const n = state.stats?.titles | 0; if (n) lines.push(`${n} ${n === 1 ? 'troféu' : 'troféus'} na estante`); }
    return { title, lines };
  }

  return {
    sync(s, m) { if (dead || !s) return; state = s; if (m) mode = m; root.visible = mode === 'club'; noteHealed(); refresh(); },
    setMode(m) { if (dead || m === mode && root.visible === (m === 'club')) return; mode = m; root.visible = m === 'club'; if (m !== 'club') { if (cut) { wipe('in:' + cut.id); delete keys['in:' + cut.id]; closeCut(true); } focus = stage.focus = null; delete rig.limit; settled = false; sunOn(null); sink = sinkTo = 0; applySink(); showAll(); } else refresh(); },
    update(dt) {
      if (dead || mode !== 'club' || !state) return; dt = Math.min(0.5, dt || 0); t += dt;
      if (cut) { const d = Math.sign(cut.to - cut.u); if (d) { cut.u = clamp(cut.u + d * dt / (reduced ? 0.01 : 0.62), 0, 1); applyCut(); if (cut.u === cut.to) { shadows(); if (!cut.to) { const id = cut.id; closeCut(true); wipe('in:' + id); delete keys['in:' + id]; refresh(); } } } }
      if (hut && hut.u !== hut.to) { hut.u = clamp(hut.u + Math.sign(hut.to - hut.u) * dt / (reduced ? 0.01 : 0.7), 0, 1); liftRoof(); if (hut.u === hut.to) { if (!hut.to && hut.sc.mesh) { disposeGroup(hut.sc.mesh); hut.sc.mesh = hut.sc.lid = hut.sc.room = null; } shadows(); } }
      if (sink !== sinkTo || (sunk && sunk !== getStadium?.()?.group)) { sink = clamp(sink + Math.sign(sinkTo - sink) * dt / (reduced ? 0.01 : 0.8), 0, 1); applySink(); if (sink === sinkTo) shadows(); }
      if (focus && !settled && cam.t > 1.3) { settled = true; hideFar(); sunOn(focus); }
      const skip = settled ? (sc) => !visible(sc) : null; for (let k = Math.max(1, Math.ceil(dt / 0.05)), h = dt / k; k > 0; k--) { stage.update(h, skip); const f = scenes.get('field'); if (f && !(skip && skip(f))) dodge(f, h); for (const sc of scenes.values()) if (sc.people.length > 1 && !(skip && skip(sc))) apart(sc, h, sc.id === 'pitch' ? 0.5 : 0.44); balls.update(h); }
      owed += dt; if (focus || owed > 0.03) { actors.update(owed); things.update(owed, !!focus || rig.cur.d < 126, skip); for (const sc of scenes.values()) if (sc.press) press(() => { if (sc.id === 'street') sc.press.k.mesh.scale.setScalar(focus ? 0 : 1); sc.press.update(owed); }); owed = 0; } if (dog.group.visible) dog.update(dt); camera(dt); if (wantShadow) { wantShadow = false; if (renderer) renderer.shadowMap.needsUpdate = true; }
    },
    focus: setFocus, info,
    /** Chuva na maquete (sky.js): roupa e cabelo molhados em quem está no treino, de 0 a 1. */
    setWet(v) { try { actors.setWet?.(v); } catch { /* sem roupa molhada */ } },
    /** Direção e força da sombra de quem treina, conforme a hora (sky.js): deslocamento por unidade de altura e opacidade. */
    setSun(dx, dz, alpha) { try { actors.setSun?.(dx, dz, alpha); } catch { /* sombra como estava */ } },
    /** Diagnóstico para dev/cotidiano.html. */
    debug: () => ({ focus, cut: cut?.u, active: actors.a.filter((a) => a.active).length, used: stage.used.filter(Boolean).length, scenes: [...scenes.keys()], cam: { ...rig.des, who: cam.who?.name } }), scenes, stage, rig, shoot: (near) => (near ? shootNear() : shootWide(9)),
    dispose() { if (dead) return; dead = true; delete rig.limit; sunOn(null); for (const k of [...scenes.keys()]) wipe(k); if (sunk) { sunk.scale.y = 1; sunk.visible = true; } closeCut(true); disposeGroup(flowers); actors.dispose(); balls.dispose(); things.dispose(); dog.dispose(); ct.dispose(); lit.matte.dispose(); lit.flat.dispose(); root.removeFromParent(); },
  };
}
