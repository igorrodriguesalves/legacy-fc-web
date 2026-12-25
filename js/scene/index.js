// Cena 3D do Legacy FC Web: API pública (docs/CONTRATO.md, seção 5).
import * as THREE from './three.js';
import { makeMaterials, disposeGroup, roundRect } from './geo.js';
import { PLOTS, IDS, LOT, STADIUM, PLAZA } from './layout.js';
import { makeTerrain, makeGate } from './terrain.js';
import { makeStadium } from './stadium.js';
import { makeBuilding, makeStadiumSite } from './buildings.js';
import { People, Blobs, SKINS } from './people.js';
import { Rig } from './camera.js';
import { Match } from './match.js';
import { solid } from './props.js';
import { COUNT } from './director/const.js';

/** Carrega um módulo das outras frentes; se falhar, usa o desenho mínimo de director/fallback.js. */
async function pick(path, name, plain) { try { const m = await import(path); if (m[name]) return m[name]; } catch (e) { console.warn(`Cena: ${path} não carregou, usando o desenho simples.`, e?.message || e); } return (await import('./director/fallback.js'))[plain]; }

function sky() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#6fa9d2'], [0.3, '#a3cbe0'], [0.55, '#d3dfdc'], [0.78, '#f6d9b6'], [1, '#efb48f']].forEach(([t, q]) => k.addColorStop(t, q)); g.fillStyle = k; g.fillRect(0, 0, 64, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion; let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { throw new Error('WebGL indisponível neste aparelho: ' + (e?.message || e)); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  const world = new THREE.Scene(), bg = sky(); world.background = bg; const mats = makeMaterials();
  world.add(new THREE.HemisphereLight('#dcebff', '#a58a5e', 1.85));
  const sun = new THREE.DirectionalLight('#ffdcae', 3.1); sun.position.set(-68, 84, 74); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 20, far: 240 }); sc.bias = -0.0004; sc.normalBias = 0.12; sc.radius = 3; world.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#dcd0e6', 0.8); rim.position.set(60, 40, -30); world.add(rim);
  const terrain = makeTerrain(mats); world.add(terrain);

  const api = { onPick: null, onCue: null };
  const emit = (cue) => { try { api.onCue?.(cue); } catch (e) { console.error(e); } };   // única saída de cues: diretor e torcida
  const [Actors, Ball, Atmosphere] = await Promise.all([pick('./actors.js', 'Actors', 'PlainActors'), pick('./ball.js', 'Ball', 'PlainBall'), pick('./crowd.js', 'Atmosphere', 'PlainAtmosphere')]);
  const rig = new Rig(canvas), crowd = new Atmosphere({ time: mats.time, emit, reducedMotion: reduced }), match = new Match({ parent: world, actors: new Actors({ count: COUNT, height: 1.9, time: mats.time, reducedMotion: reduced }), ball: new Ball({ radius: 0.2 }), rig, reduced, emit }); world.add(crowd.group); crowd.setVisible(false); match.atmo = crowd; import('./dog.js').then((m) => { if (!disposed) match.addDog(new m.Dog({ size: 0.62, time: mats.time }), venue()); }).catch(() => {}); match.onScore = (ev) => showScore(ev);
  // Gente circulando no clube.
  const folk = new People(30, false, mats.time), folkBlob = new Blobs(30); world.add(folk.mesh, folkBlob.mesh); let walkers = [];

  // Cotidiano do clube (js/scene/life.js): treino, academia, fisioterapia, base, loja. Carregado se existir; sem ele, fica o pessoal antigo.
  let life = null;
  import('./life.js').then((m) => { if (disposed) return; life = m.createLife({ world, mats, rig, emit, reduced, renderer, getState: () => state, getMode: () => mode, getHeight: (id) => height[id], getBuilding: (id) => groups[id] || null, getStadium: () => stadium, wake: () => wake() }); folk.mesh.visible = folkBlob.mesh.visible = false; if (state) { life.sync(state, mode); wake(); } }).catch((e) => { if (!/Failed to fetch|Importing a module script failed|error loading dynamically imported module/i.test(String(e?.message))) console.error(e); });
  const parts = {}, height = Object.fromEntries(IDS.map((i) => [i, 4])); let state = null, mode = 'club', gate = null, gateKey = '', stadium = null, stadiumSite = null, folkKey = '', disposed = false, paused = false, inited = false, raf = 0, last = 0, acc = 0;
  const lvl = (id) => Math.max(0, state?.buildings?.[id]?.level | 0), weeks = (id) => (state?.buildings?.[id]?.buildWeeksLeft || 0) > 0;
  const team = (id) => state?.teams?.find((t) => t.id === id), ck = (c) => `${c.colors.primary}${c.colors.secondary}${c.short}`;

  function lookNow() { const m = state.match; if (mode === 'match' && m && !m.isHome) { const h = team(m.homeId); if (h?.colors) return h; } return state.club; }
  /** Nível do estádio em cena: na partida, o do mandante (state.match.venueLevel); no clube, o seu. */
  function venue() { const v = mode === 'match' ? state.match?.venueLevel : null; return Number.isFinite(v) ? Math.max(0, Math.min(5, Math.round(v))) : lvl('stadium'); }
  function buildStadium() {
    const look = lookNow(), lv = venue(), style = mode === 'match' ? (state.match?.venueStyle ?? 0) | 0 : 0, b = weeks('stadium') && mode === 'club', key = `${lv}|${style}|${ck(look)}`, sKey = `${lv}|${b}`; let ch = false;
    if (parts.stadium !== key) { if (stadium) { disposeGroup(stadium.group); stadium.dispose(); } stadium = makeStadium(mats, lv, look, { style }); world.add(stadium.group); parts.stadium = key; height.stadium = stadium.height; ch = true; stadium.near.visible = mode !== 'match'; crowdKey = ''; if (match.active) { match.nets = stadium.nets; match.D.ball.netFree = !stadium.nets.length; } }
    if (parts.site !== sKey) { if (stadiumSite) { disposeGroup(stadiumSite); stadiumSite = null; } if (b) { stadiumSite = makeStadiumSite(mats, lv, height.stadium); world.add(stadiumSite); } parts.site = sKey; ch = true; }
    return ch;
  }
  let crowdKey = ''; const groups = {};
  function framePoints() {
    const P = roundRect(0, 0, LOT.hw * 2, LOT.hd * 2, LOT.r, 4).map(([x, z]) => [x, 0, z]); P.push(...P.filter((p) => p[2] > 20).map(([x, , z]) => [x * 0.97, -6, z * 0.97]));
    for (const id of IDS) { const p = PLOTS[id]; for (const s of [-1, 1]) P.push([p.x + s * p.w * 0.35, height[id] * 0.9, p.z - p.d * 0.3]); } rig.points = P;
  }
  function sync(s) {
    if (disposed || !s?.club) return; state = s; let ch = false; const club = s.club;
    if (gateKey !== ck(club)) { if (gate) disposeGroup(gate); gate = makeGate(mats, club); world.add(gate); gateKey = ck(club); ch = true; }
    if (buildStadium()) ch = true;
    for (const id of IDS) { if (id === 'stadium') continue; const key = `${Math.min(3, lvl(id))}|${weeks(id)}|${ck(club)}`; if (parts[id] === key) continue; if (groups[id]) disposeGroup(groups[id]); const g = groups[id] = makeBuilding(mats, id, lvl(id), weeks(id), club); world.add(g); parts[id] = key; height[id] = g.userData.height; ch = true; }
    if (ch) { renderer.shadowMap.needsUpdate = true; framePoints(); rig.relayout(); if (!inited) { rig.snap(); inited = true; } }
    setFolk(); life?.sync(state, mode); if (mode === 'match' && s.match) { fillCrowd(); match.sync(s); }
    wake();
  }
  function setFolk() {
    const key = `${parts.pitch}|${parts.academy}|${parts.store}|${gateKey}|${mode}`; if (key === folkKey) return; folkKey = key; walkers = []; const c1 = solid(state.club.colors.primary), c2 = solid(state.club.colors.secondary), on = (id) => lvl(id) > 0 && !weeks(id); let n = 0;
    const add = (o) => { if (n >= 30) return; const casual = ['#e8e2d6', '#c25b4a', '#3f6f9b', '#e0b04c', '#6d8f5a']; folk.look(n, o.kit ? c1 : casual[n % 5], o.kit ? c2 : '#3c4652', o.kit ? c2 : casual[n % 5], SKINS[(n * 5) % 6]); walkers.push({ ph: n * 1.7, ...o }); n++; };
    if (mode === 'club') {
      if (on('pitch')) { const p = PLOTS.pitch; for (let i = 0; i < 7; i++) add({ kit: 1, cx: p.x - 3 + (i > 3 ? 7 : 0), cz: p.z + (i > 3 ? 1.6 : -0.6), rx: 2.6 + (i % 3) * 0.7, rz: 1.8 + (i % 2) * 0.7, v: 0.55 * (i % 2 ? 1 : -1), a: i * 1.5, s: 1 }); }
      if (on('academy')) { const p = PLOTS.academy; for (let i = 0; i < 6; i++) add({ kit: 1, cx: p.x - 2.5 + (i % 3) * 2.6, cz: p.z + 3.9, rx: 1.6 + (i % 2), rz: 1.2, v: 0.8 * (i % 2 ? 1 : -1), a: i * 1.1, s: 0.78 }); }
      const vis = 3 + (on('store') ? 3 : 0); for (let i = 0; i < 3; i++) add({ cx: PLAZA.x, cz: PLAZA.z, rx: 3.9, rz: 3.9, v: 0.16 * (i % 2 ? 1 : -1), a: i * 2.2, s: 0.95 }); for (let i = 3; i < vis; i++) add({ line: [PLOTS.store.x - 6 + i * 1.4, PLOTS.store.z + 5.6 + (i % 2) * 0.7, PLOTS.store.x - 1 + i * 1.4], v: 0.35, a: i, s: 0.95 }); add({ line: [-14, 48, 4], v: 0.25, a: 1, s: 0.95 }); add({ line: [14, 48, 26], v: 0.22, a: 2, s: 0.95 });
    }
    folk.mesh.count = folkBlob.mesh.count = n; folk.flush(true);
  }
  function moveFolk(dt) {
    walkers.forEach((w, i) => { w.a += w.v * dt; let x, z, ry, sp; if (w.line) { const t = Math.asin(Math.sin(w.a)) / Math.PI + 0.5, f = Math.cos(w.a) > 0 ? 1 : -1; x = w.line[0] + (w.line[2] - w.line[0]) * t; z = w.line[1]; ry = f * Math.PI / 2; sp = 1.8; } else { x = w.cx + Math.cos(w.a) * w.rx; z = w.cz + Math.sin(w.a) * w.rz; ry = Math.atan2(-Math.sin(w.a) * w.rx * w.v, Math.cos(w.a) * w.rz * w.v); sp = Math.abs(w.v) * w.rx * 1.6; } w.ph += dt * (3 + sp * 1.8); folk.aAnim.setXYZW(i, w.ph, Math.min(0.8, sp * 0.24), 0, 0); folk.place(i, x, 0.1, z, ry, w.s); folkBlob.place(i, x + 0.12, 0.17, z - 0.04, 1.15 * w.s); }); if (walkers.length) { folk.flush(); folkBlob.mesh.instanceMatrix.needsUpdate = true; }
  }
  function fillCrowd() {
    const m = state.match; if (!m || !stadium) return; const h = team(m.homeId) || state.club, a = team(m.awayId) || state.club, f = m.capacity > 0 ? m.attendance / m.capacity : 0.4, key = [m.homeId, m.awayId, m.round, m.attendance, m.capacity, parts.stadium].join(); if (key === crowdKey) return; crowdKey = key; crowd.fill(stadium.spots, STADIUM, h.colors, a.colors, f, { level: venue(), playerIsHome: m.isHome !== false, homeShort: h.short, awayShort: a.short }); showScore(m);
  }
  function setMode(next) {
    if (disposed || !state) return;
    if (next === 'match') {
      if (!state.match) return; const m = state.match, h = team(m.homeId) || state.club, a = team(m.awayId) || state.club, was = mode; mode = 'match'; if (buildStadium() || was !== 'match') renderer.shadowMap.needsUpdate = true; stadium.near.visible = false; for (const id of IDS) if (groups[id]) groups[id].visible = true;
      crowd.setVisible(true); if (was !== 'match') crowdKey = ''; fillCrowd(); if (was !== 'match' || !match.active || match.key !== `${m.homeId}${m.awayId}${m.round}`) { rig.enabled = false; rig.mode = 'match'; match.start(state, h, a, stadium); match.showDog(venue()); match.key = `${m.homeId}${m.awayId}${m.round}`; } rig.enabled = false; rig.mode = 'match'; setFolk();
    } else if (mode === 'match') { match.stop(); mode = 'club'; crowd.setVisible(false); buildStadium(); stadium.near.visible = true; stadium.setScreen(); renderer.shadowMap.needsUpdate = true; rig.enabled = true; rig.shake = 0; framePoints(); rig.setOffset(); rig.frameAll(); setFolk(); }
    life?.setMode(mode);
    wake();
  }
  // Toque nas obras.
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), box = new THREE.Box3();
  rig.onTap = (x, y) => {
    if (mode !== 'club' || !state) return; v2.set(x / rig.w * 2 - 1, 1 - y / rig.h * 2); ray.setFromCamera(v2, rig.camera); let best = null, bd = 1e9;
    for (const id of IDS) { const p = PLOTS[id], e = id === 'stadium' ? 0 : 0.8; box.min.set(p.x - p.w / 2 - e, 0, p.z - p.d / 2 - e); box.max.set(p.x + p.w / 2 + e, Math.max(2.5, height[id] * 0.85), p.z + p.d / 2 + e); if (ray.ray.intersectBox(box, v3)) { const d = v3.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = id; } } }
    if (!best) { let m = 40; for (const a of anchors()) { const d = Math.hypot(a.x - x, a.y - y); if (d < m) { m = d; best = a.id; } } } if (best) try { api.onPick?.(best); } catch (e) { console.error(e); }
  };
  function anchors() { return IDS.map((id) => { const p = PLOTS[id]; v3.set(p.x, height[id] + 1.6, p.z - (id === 'stadium' ? 10 : 1)).project(rig.camera); const x = (v3.x + 1) / 2 * rig.w, y = (1 - v3.y) / 2 * rig.h; return { id, x, y, visible: mode === 'club' && inited && v3.z < 1 && x > 0 && y > 0 && x < rig.w && y < rig.h }; }); }

  function resize() { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === rig.w && h === rig.h) return; const first = rig.w === 1; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); rig.resize(w, h); if (mode === 'match') match.tv.update(0, match.replay.on ? match.replay : null); else if (rig.points.length) rig.relayout(); else rig.setOffset(); if (first) rig.snap(); wake(); draw(0); }
  function draw(dt) {
    if (disposed || !inited) return; mats.time.value += dt * (reduced ? 0.5 : 1);
    if (mode === 'match') { match.update(dt); crowd.update(dt); } else if (life) life.update(dt); else moveFolk(dt);
    const sw = Math.sin(mats.time.value * 0.22) * 0.3; for (const g of [stadiumSite, ...Object.values(groups)]) if (g?.userData.jib) g.userData.jib.rotation.y = (g === stadiumSite ? -0.7 : 2.7) + sw;
    rig.update(dt); renderer.render(world, rig.camera);
  }
  function loop(now) { raf = 0; if (disposed || paused || document.hidden) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.5, (now - (last || now)) / 1000); last = now; acc += dt; if (mode === 'club' && rig.moving <= 0 && acc < 0.03) return; draw(acc); acc = 0; }
  let manual = false;
  function wake() { if (!raf && !manual && !paused && !disposed && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; match.finish(); } else wake(); }; document.addEventListener('visibilitychange', onVis);
  const onLost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; match.finish(); }, onBack = () => { renderer.shadowMap.needsUpdate = true; wake(); }; canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize(); framePoints();

  return Object.assign(api, {
    sync, setMode, anchors,
    playHighlight(ev) { if (disposed || mode !== 'match' || !ev || paused || document.hidden) { if (ev?.score) showScore(ev); return Promise.resolve(); } let p; try { p = match.play(ev); } catch (e) { console.error(e); p = Promise.resolve(); } wake(); return p.then(() => { if (!disposed && ev.score) showScore(ev); }); },
    setMatchPace(n) { match.setPace(+n); }, setReplays(b) { match.replays = !!b; if (!b && match.replay.on) match.endReplay(); }, setMatchCamera(m) { match.tv.mode = m === 'tatica' ? 'tatica' : 'tv'; },
    focus(id) { if (disposed || mode !== 'club' || !inited) return; rig.setOffset(); const ok = id && PLOTS[id]; if (!(life?.focus(ok ? id : null))) { if (ok) rig.frameBox(PLOTS[id], height[id]); else rig.frameAll(); } wake(); },
    /** Cenas de corte da partida (js/scene/cutscenes.js, via Match). Sempre resolve. */
    playCutscene(name, data) { if (disposed || mode !== 'match' || paused || document.hidden || !match.playCutscene) return Promise.resolve(); let p; try { p = match.playCutscene(name, data); } catch (e) { console.error(e); p = null; } wake(); return Promise.resolve(p).catch(() => {}); },
    skipCutscene() { try { match.skipCutscene?.(); } catch (e) { console.error(e); } },
    /** O que está acontecendo numa obra agora, para a interface: { title, lines: [string] } ou null. */
    lifeInfo(id) { try { return life?.info?.(id) ?? null; } catch (e) { return null; } },
    setInsets(i = {}) { for (const k of ['top', 'right', 'bottom', 'left']) rig.insets[k] = Math.max(0, +i[k] || 0); if (mode !== 'match' && rig.points.length) rig.relayout(); wake(); },
    setPaused(p) { paused = !!p; if (paused) { cancelAnimationFrame(raf); raf = 0; match.finish(); } else wake(); },
    dispose() { if (disposed) return; disposed = true; cancelAnimationFrame(raf); ro.disconnect(); rig.unbind(); document.removeEventListener('visibilitychange', onVis); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); match.dispose(); life?.dispose(); crowd.dispose(); folk.dispose(); folkBlob.dispose(); stadium?.dispose(); terrain.userData.dispose(); disposeGroup(world); mats.dispose(); bg.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); },
    /** Diagnóstico para dev/scene.html: avança a cena à mão, em passos fixos (o laço automático para). */
    step(t) { manual = match.manual = true; cancelAnimationFrame(raf); raf = 0; for (let k = Math.round(t * 30); k > 1; k--) { if (mode === 'match') { match.update(1 / 30); crowd.update(1 / 30); } mats.time.value += 1 / 30; rig.update(1 / 30); } draw(1 / 30); },
    debugMatch: () => match.debug(), match,
    /** Números para dev/scene.html. */
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, crowd: crowd.mass?.mesh?.count ?? null, play: match.act?.name, mode }),
  });
  function showScore(ev) { const m = state?.match; if (mode === 'match' && m && stadium) stadium.setScreen(team(m.homeId) || state.club, team(m.awayId) || state.club, ev.score || m.score || [0, 0]); if (mode === 'match' && m) { const q = ev.score || m.score || [0, 0]; crowd.setScore(q[0], q[1]); } }
}
