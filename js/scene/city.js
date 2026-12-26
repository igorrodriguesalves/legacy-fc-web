import { cityClip } from './city-clip.js';
// Cidade em volta do clube: cresce com o estádio (porte 0 a 5) e, dentro do porte, com a torcida. Contrato, seção 9.13.
// city-mesh.js: malha e material; city-kit.js: peças; city-plan.js: ruas, terrenos e marcos; city-names.js: o que está escrito nas placas; city-move.js: trânsito e gente.
// De perto: city-near.js (troca por distância e sombra), city-near-kit.js e city-near-street.js (peças), city-near-cars.js (veículos), city-folk.js (gente e trânsito detalhados).
import { quality, onQuality } from './quality.js';
import * as THREE from './three.js';
import { solid } from './props.js';
import { col, cityMaterial, makeDome } from './city-mesh.js';
import { Kit, SPAN } from './city-kit.js';
import { buildCity } from './city-plan.js';
import { Movers, disposeModels } from './city-move.js';
import { townMood } from './street-plan.js';
import { cityHorns, dressWeek } from './city-week.js';
import { Near } from './city-near.js';

const HAZE = '#d9dfd6';
const FANS = [[60, 420], [350, 4000], [2500, 14000], [9000, 44000], [30000, 86000], [55000, 108000]];   // torcida no começo e no fim de cada porte
const STEPS = 14, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d) => (Number.isFinite(+v) && v !== null ? +v : d);
const VENTURES = ['bar', 'downtown', 'museum', 'mall', 'hotel'];
const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;

export function createCity({ world, mats, rig, emit, reduced, renderer, getState, getMode, getVenueLevel, wake }) {
  let clip = null;
  const kit = new Kit(), U = { uAir: { value: 0 }, uUltra: { value: quality.ultra }, uCast: { value: new THREE.Vector2(kit.sh.sx, kit.sh.sz) }, uTime: mats.time, uShade: { value: kit.sh.tex }, uSigns: { value: kit.signs.tex }, uSpan: { value: SPAN }, uGlow: mats.sky?.glow || { value: 0 }, uRain: mats.sky?.wet || { value: 0 } };
  const offDetail = onQuality(() => { U.uUltra.value = quality.ultra; });
  const group = new THREE.Group(); group.name = 'city'; world.add(group); const near = new Near({ group, U, signs: kit.signs, time: mats.time, renderer, reduced }), still = cityMaterial(U, false), moving = cityMaterial(U, true), movers = new Movers(moving); const dome = makeDome(HAZE); group.add(dome); let mesh = null, key = '', still0 = '', plan = null, hot = null, dead = false, stats = { ms: 0, level: -1 };
  // A névoa acompanha o recorte da câmera do quadro: tudo some na cor do horizonte antes de chegar ao fim do mundo, em qualquer zoom.
  const before = world.fog, fog = new THREE.Fog(HAZE, 200, 500); world.fog = fog;
  dome.onBeforeRender = (_r, _s, cam) => { const f = cam.far || 500; fog.far = f - 8; fog.near = Math.max(70, f - 246); };

  const horns = cityHorns(emit); let decor;
  /** Resumo do que a cidade precisa saber do estado, já em faixas; é também a chave de reconstrução. */
  function read(s, mode) {
    const club = s?.club || {}, m = mode === 'match' ? s?.match : null, away = m && m.isHome === false, host = away ? s.teams?.find((t) => t.id === m.homeId) : null, look = host?.colors ? host : club;
    const level = clamp(Math.round(num(getVenueLevel?.(), num(s?.buildings?.stadium?.level, 0))), 0, 5), fans = Math.max(1, num(look.fans, FANS[level][0])), mood = away ? 60 : clamp(num(club.fansMood, 60), 0, 100), [a, b] = FANS[level];
    const g = Math.round(clamp(Math.sqrt(Math.max(0, fans - a) / (b - a)), 0, 1) * STEPS) / STEPS, F = Math.round(clamp(Math.log10(fans / 90) / 2.95, 0, 1) * (0.35 + mood / 115) * 12) / 12;
    const ventures = {}; for (const id of VENTURES) { const v = s?.ventures?.[id]; ventures[id] = { level: clamp(num(v?.level, 0) | 0, 0, 5), weeks: num(v?.buildWeeksLeft, 0) > 0 ? 1 : 0 }; }
    const brands = [], seen = new Set(), slots = away ? null : s?.sponsors?.slots; if (slots && typeof slots === 'object') for (const d of Object.values(slots).flat()) { const q = d?.covered ? null : d?.brand, t = q && String(q.short || q.name || '').toUpperCase().slice(0, 12); if (t && !seen.has(t) && brands.length < 9) { seen.add(t); brands.push({ short: t, name: String(q.name || ''), c: q.colors?.primary || '#2f5f8a' }); } }
    return { level, g, F: clamp(F, 0, 1), c1: look.colors?.primary || '#3f7f56', c2: look.colors?.secondary || '#f2ead8', short: String(look.short || 'FC').slice(0, 4).toUpperCase(), ventures: away ? {} : ventures, clubs: clamp(Math.round(num(away ? 0 : s?.members?.clubs, 0)), 0, 44), brands, match: !!away, party: mode === 'match', week: townMood(mode === 'club' && !s.match ? s : null) };
  }
  /** A parte parada: prédios, chão, sombra. Dia de jogo não mexe nela, só no movimento. */
  function raise(p) {
    hot = [hex(p.c1), hex(p.c2)]; kit.signs.set();
    kit.begin({ F: p.F, c1: col(hot[0]), c2: col(hot[1]), short: p.short, trains: null }); kit.sh.aim(mats.sky?.citySun); U.uCast.value.set(kit.sh.sx, kit.sh.sz); plan = buildCity(kit, p);
    clip = null; kit.sh.tex.needsUpdate = true; if (mesh) { mesh.geometry.dispose(); mesh.removeFromParent(); } mesh = new THREE.Mesh(kit.m.geometry(), still); mesh.name = 'city-static'; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh); near.reset(kit, p.level, mesh);
  }
  function build(p) {
    const t0 = performance.now(), k = JSON.stringify({ ...p, party: 0, week: 0 }); if (k !== still0) { raise(p); still0 = k; } const { lanes, walks } = plan;
    const { win, parade, gloom, eve } = p.week, L = p.level, e = p.party ? 1 : eve ? 0.6 : 0;
    // A carreata toma a pista que passa no portão. Não há carros vindo da rua transversal nessa mão.
    const roads = gloom ? [] : win || parade ? lanes.filter(l => l.z !== 58.8) : lanes;
    movers.begin(); movers.traffic(roads, Math.round([4, 11, 34, 62, 100, 140][L] * (1 + p.g * 0.4)), [[0.2, 0.07, 0.08, 0.1, 0.1, 0.12][L] + e * 0.12, L < 1 ? 0.25 : 0.2], hot, p.F);
    const front = [{ x0: -46, z0: 63.3, x1: 46, z1: 63.3, w: 0.8 + e * 5 }, { x0: 54, z0: -56, x1: 54, z1: 56, w: 0.8 + e * 3 }, { x0: -54, z0: -56, x1: -54, z1: 56, w: 0.8 + e * 3 }];
    if (!gloom) {
      movers.walkers(walks.concat(front), Math.round([8, 40, 90, 140, 190, 250][L] * (0.8 + p.g * 0.4) * (1 + e * 0.6)), hot, Math.min(1, p.F + e * 0.35 + eve * 0.2));
      movers.stills(kit.still, hot, p.F);
    }
    movers.smoke(kit.smoke);
    const how = gloom ? new Map() : eve || parade ? new Map(kit.how) : kit.how;
    if (decor) { decor.geometry.dispose(); decor.removeFromParent(); decor = null; }
    const geo = dressWeek(p.week, kit, movers, how, hot, reduced, mats.time.value);
    if (geo) { decor = new THREE.Mesh(geo, still); decor.name = 'city-portao'; group.add(decor); }
    for (const [x, z, y] of kit.trains || []) for (let i = 0; i < 2; i++) movers.add('train', [x, z, 1, 0], [560, 13, i * 280, 0], '#3f6f9b', [410, y, 999, 0]);
    movers.end(group); near.folk.reset(movers, hot, Math.min(1, p.F + (eve ? 0.2 : 0)), L, how, eve, gloom); stats = { ms: Math.round(performance.now() - t0), level: L, g: p.g, F: p.F, tris: kit.m.ni / 3 | 0, verts: kit.m.n, calls: 2 + movers.list.length + (decor ? 1 : 0), moving: Object.fromEntries(Object.entries(movers.q).map(([k, v]) => [k, v.length])) }; group.userData.stats = stats;
  }
  function sync(state, mode) {
    if (dead) return; const s = state || getState?.(); if (!s) return;
    try { const p = read(s, mode || getMode?.() || 'club'), k = JSON.stringify(p); horns.sync(s, p.week); if (k === key) return; key = k; build(p); wake?.(); } catch (e) { still0 = ''; console.error('Cidade:', e); }
  }
  const px = () => rig.h * (renderer?.getPixelRatio?.() || 1);
  /** Só para a bancada: leva o detalhe de perto até o fim, sem esperar os quadros. */
  group.userData.near = near; group.userData.settle = () => { if (!mesh || !rig) return; const K = rig.cur; for (let i = 0; i < 60 && near.update(1, rig.camera, K.d, K.x, K.z, px(), getMode?.() !== 'match'); i++); stats.near = { cells: near.cells.size, ms: Math.round(near.ms) }; };
  return {
    sync, setMode(mode) { if (mode !== 'match') clip?.(null); sync(getState?.(), mode); },
    clip(camera) { if (mesh) (clip ||= cityClip(mesh))(camera); },
    /** De longe tudo anda no shader, pelo relógio da cena (mats.time). De perto, monta e mostra o detalhe das células à vista. */
    update(dt = 0) {
      if (dead || !mesh || !rig) return;
      const club = (getMode?.() || 'club') === 'club';
      if (!reduced && quality.ultra) U.uAir.value = .34 + .66 * U.uRain.value;
      else U.uAir.value = 0;
      if (kit.sh.aim(mats.sky?.citySun)) {
        U.uCast.value.set(kit.sh.sx, kit.sh.sz);
        near.dirty = true;
      }
      if (club && horns.active) horns.update(dt);
      const K = rig.cur; near.update(dt, rig.camera, K.d, K.x, K.z, px(), club);
    },
    info: () => stats, group,
    dispose() { if (dead) return; dead = true; offDetail(); horns.stop(); decor?.geometry.dispose(); near.dispose(); movers.clear(); disposeModels(); mesh?.geometry.dispose(); dome.geometry.dispose(); dome.material.dispose(); still.dispose(); moving.dispose(); kit.sh.tex.dispose(); kit.signs.tex.dispose(); group.removeFromParent(); if (world.fog === fog) world.fog = before || null; },
  };
}
