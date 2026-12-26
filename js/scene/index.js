// Cena 3D do Legacy FC Web: API pública (docs/CONTRATO.md, seção 5).
import * as THREE from './three.js';
import { makeMaterials, disposeGroup, roundRect } from './geo.js';
import { PLOTS, IDS, LOT, STADIUM, PLAZA } from './layout.js';
import { makeTerrain, makeGate } from './terrain.js';
import { makeStadium, pressNow } from './stadium.js';
import { makeBuilding, makeStadiumSite } from './buildings.js';
import { People, Blobs, SKINS } from './people.js';
import { Rig } from './camera.js';
import { solid } from './props.js';
import { COUNT } from './director/const.js';
import { scale, CAMPO, ENTORNO } from './scale.js';
import { brandingOf } from './brands.js';
import { quality, sharp, onQuality, createSharpness, openRenderer } from './quality.js';

/** Carrega um módulo das outras frentes; se falhar, usa o desenho mínimo de director/fallback.js. */
async function pick(path, name, plain) { try { const m = await import(path); if (m[name]) return m[name]; } catch (e) { console.warn(`Cena: ${path} não carregou, usando o desenho simples.`, e?.message || e); } return (await import('./director/fallback.js'))[plain]; }

function sky() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#6fa9d2'], [0.3, '#a3cbe0'], [0.55, '#d3dfdc'], [0.78, '#f6d9b6'], [1, '#efb48f']].forEach(([t, q]) => k.addColorStop(t, q)); g.fillStyle = k; g.fillRect(0, 0, 64, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion; let renderer;
  try { renderer = openRenderer((o) => new THREE.WebGLRenderer({ canvas, ...o })); } catch (e) { throw new Error('WebGL indisponível neste aparelho: ' + (e?.message || e)); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  const world = new THREE.Scene(), bg = sky(); world.background = bg; const mats = makeMaterials();
  const hemi = new THREE.HemisphereLight('#dcebff', '#a58a5e', 1.85); world.add(hemi); let skies = null;   // skies: hora e tempo (sky.js)
  const sun = new THREE.DirectionalLight('#ffdcae', 3.1); sun.position.set(-68, 84, 74); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.set(quality.shadows, quality.shadows); Object.assign(sc.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 20, far: 240 }); sc.bias = -0.0004; sc.normalBias = 0.12; sc.radius = 3; world.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#dcd0e6', 0.8); rim.position.set(60, 40, -30); world.add(rim);

  const api = { onPick: null }; let heard = null; Object.defineProperty(api, 'onCue', { enumerable: true, get: () => heard, set(fn) { heard = fn; if (fn) skyDo((q) => q.announce()); } });   // ouvinte novo recebe logo o cue 'sky' de agora
  const emit = (cue) => { if (cue?.type === 'goal') ledGoal(cue.side); skyDo((q) => q.hear(cue)); try { api.onCue?.(cue); } catch (e) { console.error(e); } };   // única saída de cues: diretor e torcida
  // O título só precisa da maquete. Nas bancadas, createScene ainda entrega a partida pronta.
  const rig = new Rig(canvas);
  let match = null, crowd = null, preparing = null;
  function prepareMatch() {
    return preparing ||= Promise.all([
      import('./match.js'), pick('./actors.js', 'Actors', 'PlainActors'), pick('./ball.js', 'Ball', 'PlainBall'),
      pick(scale.real ? './crowd-real.js' : './crowd.js', 'Atmosphere', 'PlainAtmosphere'),
    ]).then(([{ Match, PRESS_CREW, SIDE_CREW }, Actors, Ball, Atmosphere]) => {
      if (disposed) return;
      crowd = new Atmosphere({ time: mats.time, emit, reducedMotion: reduced });
      match = new Match({ parent: world, actors: new Actors({ count: COUNT + PRESS_CREW + SIDE_CREW, banks: mats.sky.banks, height: 1.9, time: mats.time, reducedMotion: reduced }), ball: new Ball({ radius: CAMPO.ball }), rig, reduced, emit, time: mats.time });
      if (scale.real) match.actors.ballRadius = CAMPO.ball;
      world.add(crowd.group); crowd.setVisible(false); match.atmo = crowd; match.onScore = showScore;
      api.match = match;
      import('./dog.js').then((m) => { if (!disposed) match.addDog(new m.Dog({ size: 0.62, time: mats.time }), venue()); }).catch(() => {});
    });
  }
  // Gente circulando no clube.
  const folk = new People(30, false, mats.time), folkBlob = new Blobs(30); world.add(folk.mesh, folkBlob.mesh); let walkers = []; folk.mesh.visible = folkBlob.mesh.visible = false;   // figuras simples: só se o cotidiano (life.js) não carregar

  // Cidade em volta do clube (js/scene/city.js): cresce com o estádio. Carregada se existir.
  let city = null;
  import('./city.js').then((m) => { if (disposed) return; city = m.createCity({ world, mats, rig, emit, reduced, renderer, getState: () => state, getMode: () => mode, getVenueLevel: () => venue(), wake: () => wake() }); if (state) { city.sync(state, mode); renderer.shadowMap.needsUpdate = true; wake(); } }).catch((e) => { if (!/Failed to fetch|Importing a module script failed|error loading dynamically imported module/i.test(String(e?.message))) console.error(e); });
  // Cotidiano do clube (js/scene/life.js): treino, academia, fisioterapia, base, loja. Carregado se existir; sem ele, fica o pessoal antigo.
  let life = null, asked = null;   // asked: obra aberta na interface; se o módulo chegar depois do toque, o foco vale assim que ele chegar
  let clubMascot = null;
  const readyLife = import('./life.js').then((m) => { if (disposed) return; life = m.createLife({ world, mats, rig, emit, reduced, renderer, getState: () => state, getMode: () => mode, getHeight: (id) => height[id], getBuilding: (id) => groups[id] || null, getStadium: () => stadium, wake: () => wake() }); folk.mesh.visible = folkBlob.mesh.visible = false; if (state) { life.sync(state, mode); if (asked && mode === 'club' && inited) { rig.setOffset(); life.focus(asked); } wake(); } }).catch((e) => { folk.mesh.visible = folkBlob.mesh.visible = true; if (!/Failed to fetch|Importing a module script failed|error loading dynamically imported module/i.test(String(e?.message))) console.error(e); });
  readyLife.then(async () => {
    if (!life || disposed) return;
    const { createClubMascot } = await import('./mascot-club.js');
    if (!disposed) { clubMascot = createClubMascot(life, reduced); clubMascot(state, mode); wake(); }
  }).catch((e) => console.warn('CT sem mascote:', e?.message || e));
  // Hora e tempo (js/scene/sky.js): sol, céu, refletores, janelas, chuva. Carregado se existir; se falhar, em qualquer ponto, sai de cena e fica o dia de sol de sempre.
  function sunny() { sun.color.set('#ffdcae'); sun.intensity = 3.1; sun.position.set(-68, 84, 74); hemi.color.set('#dcebff'); hemi.groundColor.set('#a58a5e'); hemi.intensity = 1.85; rim.color.set('#dcd0e6'); rim.intensity = 0.8; if (!world.background) world.background = bg; const d = world.getObjectByName('city-sky'); if (d) d.visible = true; renderer.shadowMap.needsUpdate = true; }
  function skyDo(fn) { if (!skies) return undefined; try { return fn(skies); } catch (e) { console.warn('Cena: hora e tempo desligados, fica o dia de sol.', e?.message || e); const q = skies; skies = null; try { q.dispose(); } catch { /* já saiu */ } try { sunny(); } catch { /* luzes como estão */ } return undefined; } }
  import('./sky.js').then((m) => { if (disposed) return; skies = m.createSky({ world, renderer, mats, rig, sun, hemi, rim, reduced, emit, getStadium: () => stadium, getLevel: () => (state ? venue() : 0), getMatch: () => match, getLife: () => life, canAim: () => !(asked && mode === 'club' && life), shadow: () => { renderer.shadowMap.needsUpdate = true; }, wake: () => wake() }); if (state) { skyDo((q) => q.sync(state, mode)); if (mode === 'match') fillCrowd(); wake(); } }).catch((e) => { console.warn('Cena sem hora e tempo:', e?.message || e); });
  const parts = {}, height = Object.fromEntries(IDS.map((i) => [i, 4])); let state = null, mode = 'club', terrain = null, gate = null, stadium = null, stadiumSite = null, folkKey = '', disposed = false, paused = false, inited = false, raf = 0, last = 0, acc = 0;
  const lvl = (id) => Math.max(0, state?.buildings?.[id]?.level | 0), weeks = (id) => (state?.buildings?.[id]?.buildWeeksLeft || 0) > 0;
  const team = (id) => state?.teams?.find((t) => t.id === id), ck = (c) => `${c.colors.primary}${c.colors.secondary}${c.short}`;

  function lookNow() { const m = state.match; if (mode === 'match' && m && !m.isHome) { const h = team(m.homeId); if (h?.colors) return h; } return state.club; }
  /** Nível do estádio em cena: na partida, o do mandante (state.match.venueLevel); no clube, o seu. */
  function venue() { const v = mode === 'match' ? state.match?.venueLevel : null; return Number.isFinite(v) ? Math.max(0, Math.min(6, Math.round(v))) : lvl('stadium'); }
  /** O LED do estádio grita gol nas cores do uniforme de quem marcou. */
  function ledGoal(side) { const k = match?.kit?.[side === 'away' ? 'a' : 'h'], hex = (c) => `#${new THREE.Color(...c).getHexString()}`; if (mode === 'match' && k) stadium?.flash('goal', { primary: hex(k[0]), secondary: hex(k[1]) }, match.pace > 1 ? 3 : 6.5); }
  function buildStadium() {
    const look = lookNow(), lv = venue(), real = scale.real && mode === 'match', /* proporção real: o estádio da partida é desenhado em metros (docs/ESCALA.md) */ style = mode === 'match' ? (state.match?.venueStyle ?? 0) | 0 : 0, b = weeks('stadium') && mode === 'club', key = `${lv}|${style}|${ck(look)}${real ? '|real' : ''}`, sKey = `${lv}|${b}`, gKey = `${lv ? 1 : 0}|${ck(look)}`; let ch = false;
    // O chão do lote, a rua e o portão acompanham o nível, como a cidade em volta.
    if (parts.ground !== lv) { if (terrain) { disposeGroup(terrain); terrain.userData.dispose(); } terrain = makeTerrain(mats, lv); world.add(terrain); parts.ground = lv; ch = true; }
    if (parts.gate !== gKey) { if (gate) disposeGroup(gate); gate = makeGate(mats, look, lv); world.add(gate); parts.gate = gKey; ch = true; }
    if (parts.stadium !== key) { if (stadium) { disposeGroup(stadium.group); stadium.dispose(); } stadium = makeStadium(mats, lv, look, { style, sponsors: brandingOf(state, mode), press: pressNow(state, mode), reduced, real }); world.add(stadium.group); parts.stadium = key; height.stadium = stadium.height; ch = true; stadium.near.visible = mode !== 'match'; crowdKey = ''; if (match?.active) { match.tunnel = stadium.spots.tunnel; match.nets = stadium.nets; match.D.ball.netFree = !stadium.nets.length; match.pressDo((q) => q?.start(stadium, state)); } } else { stadium.setSponsors(brandingOf(state, mode)); if (stadium.setPress(pressNow(state, mode))) ch = true; }
    if (parts.site !== sKey) { if (stadiumSite) { disposeGroup(stadiumSite); stadiumSite = null; } if (b) { stadiumSite = makeStadiumSite(mats, lv, height.stadium); world.add(stadiumSite); } parts.site = sKey; ch = true; }
    return ch;
  }
  let crowdKey = ''; const groups = {};
  function framePoints() {
    const P = roundRect(0, 0, LOT.hw * 2, LOT.hd * 2, LOT.r, 4).map(([x, z]) => [x, 0, z]);
    for (const id of IDS) { const p = PLOTS[id]; for (const s of [-1, 1]) P.push([p.x + s * p.w * 0.35, height[id] * 0.9, p.z - p.d * 0.3]); } rig.points = P;
  }
  function sync(s) {
    if (disposed || !s?.club) return; state = s; let ch = false; const club = s.club;
    if (buildStadium()) ch = true;
    for (const id of IDS) { if (id === 'stadium') continue; const key = `${Math.min(3, lvl(id))}|${weeks(id)}|${ck(club)}`; if (parts[id] === key) continue; if (groups[id]) disposeGroup(groups[id]); const g = groups[id] = makeBuilding(mats, id, lvl(id), weeks(id), club); world.add(g); parts[id] = key; height[id] = g.userData.height; ch = true; }
    if (ch) { findFine(); renderer.shadowMap.needsUpdate = true; framePoints(); rig.relayout(); if (!inited) { rig.snap(); inited = true; } }
    setFolk(); life?.sync(state, mode); city?.sync(state, mode); skyDo((q) => { if (ch) q.touch(); q.sync(state, mode); }); if (mode === 'match' && s.match) { fillCrowd(); match.sync(s); }
    clubMascot?.(state, mode);
    wake();
  }
  function setFolk() {
    const key = `${parts.pitch}|${parts.academy}|${parts.store}|${parts.gate}|${mode}`; if (key === folkKey) return; folkKey = key; walkers = []; const c1 = solid(state.club.colors.primary), c2 = solid(state.club.colors.secondary), on = (id) => lvl(id) > 0 && !weeks(id); let n = 0;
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
    const m = state.match; if (!m || !stadium) return; const h = team(m.homeId) || state.club, a = team(m.awayId) || state.club, f = m.capacity > 0 ? m.attendance / m.capacity : 0.4, wx = skyDo((q) => q.crowdWeather(state)) || undefined, key = [m.homeId, m.awayId, m.round, m.attendance, m.capacity, parts.stadium, wx].join(); if (key === crowdKey) return; crowdKey = key; crowd.fill(stadium.spots, STADIUM, h.colors, a.colors, f, { weather: wx, sky: mats.sky, level: venue(), playerIsHome: m.isHome !== false, homeShort: h.short, awayShort: a.short, atmosphere: m.atmosphere, stakes: m.stakes, supporters: state.supporters, detail: quality.crowd, sectorBan: m.isHome !== false && state.discipline?.sectorBan > 0 }); try { stadium.setFar?.(f, h.colors); } catch { /* o anel de cima segue a lotação só onde o estádio sabe fazer isso */ } showScore(m);
  }
  // Vitrine dos patrocínios (js/scene/showcase.js, docs/VITRINE.md): câmera até o espaço à venda. Carregada só quando a tela pede; se falhar, a proposta abre no formato de lista.
  let show = null, asking = null, back = null; const unshow = (e) => { const q = show; show = asking = null; if (e) console.warn('Vitrine desligada:', e?.message || e); try { q?.close({ instant: true }); q?.dispose(); } catch { /* já saiu */ } if (e && mode === 'club') { rig.enabled = true; rig.frameAll(); } };
  function showcase() {
    if (disposed || mode !== 'club' || !inited) return Promise.resolve(null);
    return asking ||= import('./showcase.js').then((m) => (disposed ? null : show = m.createShowcase({ world, rig, reduced, time: mats.time, getStadium: () => stadium, getState: () => state, wake: () => wake(), quiet: () => { back = asked; if (asked) api.focus(null); }, resume: () => { const id = back; back = null; if (id) api.focus(id); } }))).catch((e) => { asking = null; console.warn('Vitrine não carregou:', e?.message || e); return null; });
  }
  function setMode(next) {
    if (disposed || !state || (next === 'club' && mode === 'club')) return; if (next === 'match' && show?.on) show.close({ instant: true });
    if (next === 'match') {
      if (!state.match) return; asked = null; const m = state.match, h = team(m.homeId) || state.club, a = team(m.awayId) || state.club, was = mode; mode = 'match'; if (buildStadium() || was !== 'match') findFine(), renderer.shadowMap.needsUpdate = true; stadium.near.visible = false; stadium.warm?.(); for (const id of IDS) if (groups[id]) groups[id].visible = !(scale.real && !lvl(id));   /* proporção real: lote ainda vazio fica de fora, senão a placa dele, ampliada, passa do telhado das casas */
      crowd.setVisible(true); if (was !== 'match') crowdKey = ''; fillCrowd(); if (was !== 'match' || !match.active || match.key !== `${m.homeId}${m.awayId}${m.round}`) { rig.enabled = false; rig.mode = 'match'; match.start(state, h, a, stadium); match.showDog(venue()); match.key = `${m.homeId}${m.awayId}${m.round}`; } rig.enabled = false; rig.mode = 'match'; setFolk();
    } else if (mode === 'match') { match.stop(); mode = 'club'; for (const id of IDS) if (groups[id]) groups[id].visible = true; crowd.setVisible(false); buildStadium(); findFine(); stadium.near.visible = true; stadium.setScreen(); renderer.shadowMap.needsUpdate = true; rig.enabled = true; rig.shake = 0; framePoints(); rig.setOffset(); rig.frameAll(); setFolk(); }
    if (crisp.scene(mode)) acc = Math.max(acc, 0.03); life?.setMode(mode); city?.setMode(mode); skyDo((q) => { q.touch(); q.sync(state, mode); });
    clubMascot?.(state, mode);
    wake();
  }
  // Toque nas obras.
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), box = new THREE.Box3();
  function pickAt(x, y) {
    if (mode !== 'club' || !state) return null; v2.set(x / rig.w * 2 - 1, 1 - y / rig.h * 2); ray.setFromCamera(v2, rig.camera); let best = null, bd = 1e9;
    for (const id of IDS) { const p = PLOTS[id], e = id === 'stadium' ? 0 : 0.8; box.min.set(p.x - p.w / 2 - e, 0, p.z - p.d / 2 - e); box.max.set(p.x + p.w / 2 + e, Math.max(2.5, height[id] * 0.85), p.z + p.d / 2 + e); if (ray.ray.intersectBox(box, v3)) { const d = v3.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = id; } } }
    if (!best) { let m = 40; for (const a of anchors()) { const d = Math.hypot(a.x - x, a.y - y); if (d < m) { m = d; best = a.id; } } } return best;
  }
  rig.onTap = (x, y) => { const id = pickAt(x, y); if (id) try { api.onPick?.(id); } catch (e) { console.error(e); } };
  rig.onHover = pickAt;
  rig.onDouble = (x, y) => api.focus(pickAt(x, y));      // duplo clique: voa até a obra; no chão, volta à vista geral
  function anchors() { return IDS.map((id) => { const p = PLOTS[id]; v3.set(p.x, height[id] + 1.6, p.z - (id === 'stadium' ? 10 : 1)).project(rig.camera); const x = (v3.x + 1) / 2 * rig.w, y = (1 - v3.y) / 2 * rig.h; return { id, x, y, visible: mode === 'club' && inited && v3.z < 1 && x > 0 && y > 0 && x < rig.w && y < rig.h }; }); }

  // Nitidez (quality.js, docs/DEFINICAO.md): começa na densidade da tela quando o aparelho aguenta, desce e volta a subir pela medida dos quadros. Nos prints automáticos fica parada.
  const crisp = createSharpness({ renderer, canvas, on: opts.autoResolution ?? !navigator.webdriver, redraw: () => { wake(); if (inited && !paused) draw(0); } });
  let lastDetail = quality.level;
  const offQuality = onQuality(() => {
    if (disposed) return;
    if (lastDetail !== quality.level) {
      lastDetail = quality.level;
      if (sc.mapSize.x !== quality.shadows) { sc.mapSize.set(quality.shadows, quality.shadows); sc.map?.dispose(); sc.map = null; }
      renderer.shadowMap.needsUpdate = true;
      if (mode === 'match' && quality.pref !== 'auto') { crowdKey = ''; fillCrowd(); }
    }
    // A troca Alta ↔ Ultra muda só materiais e adereços. Desenhar depois de todos os ouvintes.
    wake();
    if (manual) queueMicrotask(() => { if (!disposed && inited && !paused && manual) draw(0); });
  });
  // Redimensionar: o primeiro aviso vale na hora; numa sequência (aparelho abrindo, janela arrastada), um a cada 120 ms, e o último sempre vale. `settle`: quadros em que a câmera vai direto para o lugar.
  let sized = -1e4, later = 0, settle = 0; const refit = () => { clearTimeout(later); const wait = sized + 120 - performance.now(); if (wait > 0) later = setTimeout(resize, wait); else resize(); };
  function resize() { if (disposed) return; const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === rig.w && h === rig.h && sharp.full === (window.devicePixelRatio || 1)) return; const first = rig.w === 1; sized = performance.now(); settle = 3; rig.resize(w, h); crisp.fit(w, h); if (mode === 'match') rig.easeInsets(0); if (mode === 'match') match.tv.update(0, match.replay.on ? match.replay : null); else if (rig.points.length) rig.relayout(); else rig.setOffset(); if (first) rig.snap(); wake(); draw(0); }
  // De perto: liga o detalhe fino (qualquer grupo chamado 'perto'), o grão das superfícies e fecha a sombra do sol em volta do que se vê.
  const fine = [], wide = { left: sc.camera.left, right: sc.camera.right, top: sc.camera.top, bottom: sc.camera.bottom }; let close = false;
  // Proporção real (docs/ESCALA.md): na partida o estádio é desenhado em metros, no lugar dele; a maquete em volta (lote, prédios do clube, cidade, postes) cresce ENTORNO vezes
  // em torno do centro do estádio e desce meio metro, e o sol e a sombra dele acompanham. De volta ao clube, tudo volta a ser a miniatura. Só roda com a chave ligada.
  const amb = { k: 1, sun: null, put: new THREE.Vector3(), bias: sc.normalBias, near: sc.camera.near, far: sc.camera.far, lamps: null, wire: null, wet: null, seek: 0 };
  function proportion() {
    const on = mode === 'match', k = on ? ENTORNO : 1; let ch = false; amb.lamps = amb.wire = amb.wet = null; for (const o of world.children) if (o.name === 'luzes-da-noite') amb.lamps = o; else if (o.name === 'gambiarra') amb.wire = o; else if (o.name === 'campo-molhado') amb.wet = o;   // peças do céu (sky-lamps.js, sky-rain.js) que nascem e renascem depois: o varal da várzea da maquete cresce com o entorno (o da partida em metros é outro desenho, 'gambiarra-real', e não passa por aqui) e a película do campo molhado cobre o campo de 105 × 68
    if (amb.wet && amb.wet.userData.entK !== k) { amb.wet.userData.entK = k; amb.wet.scale.set(on ? CAMPO.kx : 1, 1, on ? CAMPO.kz : 1); }
    for (const o of [terrain, gate, stadiumSite, ...Object.values(groups), city?.group, amb.lamps, amb.wire]) {
      if (!o) continue; const u = o.userData; if (u.entK === k) continue; if (!u.ent0) { u.ent0 = o.position.clone(); u.entS = o.scale.clone(); } u.entK = k;
      o.scale.copy(u.entS).multiplyScalar(k); o.position.set(STADIUM.x + (u.ent0.x - STADIUM.x) * k, u.ent0.y * k - (on ? 0.5 : 0), STADIUM.z + (u.ent0.z - STADIUM.z) * k); ch = true;
    }
    if (!amb.sun || !sun.position.equals(amb.put)) { amb.sun = sun.position.clone(); amb.k = 0; }   // o céu (sky.js) moveu o sol: essa é a posição dele na maquete
    if (amb.k !== k) { amb.k = k; sun.position.set(STADIUM.x + (amb.sun.x - STADIUM.x) * k, amb.sun.y * k, STADIUM.z + (amb.sun.z - STADIUM.z) * k); amb.put.copy(sun.position); sun.target.position.set(STADIUM.x * (1 - k), 0, STADIUM.z * (1 - k)); sun.target.updateMatrixWorld(); sc.normalBias = amb.bias * k; sc.camera.near = amb.near * k; sc.camera.far = amb.far * k; sc.camera.updateProjectionMatrix(); ch = true; }
    if (ch) renderer.shadowMap.needsUpdate = true;
  }
  function closeUp() {
    const K = rig.cur, club = mode === 'club', on = club && quality.near > 0 && K.d < (close ? 138 : 126); mats.near.value = club ? quality.near * Math.min(1, Math.max(0, (150 - K.d) / 50)) : 0;
    if (on !== close) { close = on; for (const g of fine) g.visible = on; renderer.shadowMap.needsUpdate = true; }
    if (asked && club && life) return;   // obra em foco: a sombra é do cotidiano (life.js, sunOn)
    const c = sc.camera, kk = scale.real && !club ? ENTORNO : 1, want = kk === 1 ? { ...wide } : { left: wide.left * kk, right: wide.right * kk, top: wide.top * kk, bottom: wide.bottom * kk }, lim = CAMPO.a * 0.75, hs = scale.real ? 62 : 26, gr = scale.real ? 14 : 6; if (!club && stadium?.lens?.state === 'low') { sun.updateMatrixWorld(); sc.updateMatrices(sun); v3.set(STADIUM.x + Math.max(-lim, Math.min(lim, K.x - STADIUM.x)) * 0.55, 0, STADIUM.z).applyMatrix4(c.matrixWorldInverse); const x = Math.round(v3.x / gr) * gr, y = Math.round(v3.y / gr) * gr; Object.assign(want, { left: x - hs, right: x + hs, top: y + hs, bottom: y - hs }); } /* câmera dentro do campo: a sombra do sol fecha em volta do gramado */ else if (club && K.d < 100) { sun.updateMatrixWorld(); sc.updateMatrices(sun); v3.set(K.x, 0, K.z).applyMatrix4(c.matrixWorldInverse); const r = Math.ceil((K.d * Math.max(0.42, 0.24 * rig.w / rig.h) + 6) / 8) * 8, q = r / 4, x = Math.round(v3.x / q) * q, y = Math.round(v3.y / q) * q; Object.assign(want, { left: x - r, right: x + r, top: y + r, bottom: y - r }); }
    if (['left', 'right', 'top', 'bottom'].some((k) => Math.abs(c[k] - want[k]) > 0.01)) { Object.assign(c, want); c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; }
  }
  const findFine = () => { fine.length = 0; world.traverse((o) => { if (o.name === 'perto') { fine.push(o); o.visible = close; } }); };
  function draw(dt) {
    if (disposed || !inited) return; mats.time.value += dt * (reduced ? 0.5 : 1);
    if (mode === 'match') { match.update(dt); crowd.update(dt); } else if (life) life.update(dt); else moveFolk(dt);
    if (scale.real) proportion();   /* antes do céu: ele recolhe os postes do lote já no tamanho certo */
    city?.update(dt); skyDo((q) => q.update(dt)); if (mode === 'match') rig.lens = !['shot', 'replay'].includes(match.tv.kind); if (settle > 0) { settle--; rig.snap(); }
    const sw = Math.sin(mats.time.value * 0.22) * 0.3; for (const g of [stadiumSite, ...Object.values(groups)]) if (g?.userData.jib) g.userData.jib.rotation.y = (g === stadiumSite ? -0.7 : 2.7) + sw;
    if (show?.on) try { show.update(dt); } catch (e) { unshow(e); }
    if (scale.real) proportion();
    rig.update(dt);
    if (mode === 'match') {
      rig.camera.updateMatrixWorld();
      stadium?.lens?.update?.(rig.camera);   // troca o gramado antes do desenho, sem um quadro vazio
      city?.clip?.(rig.camera);
    }
    closeUp();
    if (probe && renderer.shadowMap.needsUpdate) probe.shadow();
    renderer.render(world, rig.camera);
  }
  // Ao mudar de aba, dê ao navegador um quadro para pintar os controles antes do próximo desenho da maquete.
  let screen = '', yieldPaint = false;
  function loop(now) { raf = 0; if (disposed || paused || document.hidden) return; raf = requestAnimationFrame(loop);
    if (yieldPaint) {
      yieldPaint = false;
      if (mode === 'club' && last && !settle && !probe && !asked && !show?.on) return;
    }
    if (last && crisp.frame((now - last) / 1000)) acc = Math.max(acc, 0.03); /* mudar a densidade apaga o canvas: este quadro tem que ser desenhado */ const dt = Math.min(0.5, (now - (last || now)) / 1000); last = now; acc += dt; if (mode === 'club' && rig.moving <= 0 && acc < 0.03) return; if (probe) probe.frame(draw, acc, renderer); else draw(acc); acc = 0; }
  let manual = false, probe = null;   // probe: medidor de desempenho (js/ui/medidor.js), só quando aberto
  function wake() { if (!raf && !manual && !paused && !disposed && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; match?.finish(); } else wake(); }; document.addEventListener('visibilitychange', onVis);
  const onLost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; match?.finish(); }, onBack = () => { renderer.shadowMap.needsUpdate = true; wake(); }; canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);
  const ro = new ResizeObserver(refit); ro.observe(canvas); resize(); framePoints();

  if (!opts.deferMatch) await prepareMatch();
  return Object.assign(api, {
    sync, setMode, anchors, prepareMatch,
    playHighlight(ev) { if (disposed || mode !== 'match' || !ev || paused || document.hidden) { if (ev?.score) showScore(ev); return Promise.resolve(); } stadium?.flash?.('off'); /* o GOL! do lance anterior sai das placas */ let p; try { p = match.play(ev); } catch (e) { console.error(e); p = Promise.resolve(); } wake(); return p.then(() => { if (!disposed && ev.score) showScore(ev); }); },
    setMatchPace(n) { match?.setPace(+n); }, setBeat(b) { crowd?.setBeat?.(b); },   // b: audio.beat() → { bpm, phase }; palma, pulo e bandeira caem no tempo da bateria
    setReplays(b) { if (!match) return; match.replays = !!b; if (!b && match.replay.on) match.endReplay(); }, setMatchCamera(m) { if (!match) return; match.tv.mode = m === 'tatica' ? 'tatica' : 'tv'; },
    focus(id) { if (disposed || mode !== 'club') return; const ok = id && PLOTS[id]; asked = ok ? id : null; if (!inited) return; rig.setOffset(); if (!(life?.focus(ok ? id : null))) { if (ok) rig.frameBox(PLOTS[id], height[id]); else rig.frameAll(); } wake(); },
    /** Cenas de corte da partida (js/scene/cutscenes.js, via Match). Sempre resolve. */
    playCutscene(name, data) { if (disposed || mode !== 'match' || paused || document.hidden || !match.playCutscene) return Promise.resolve(); let p; try { p = match.playCutscene(name, data); } catch (e) { console.error(e); p = null; } wake(); return Promise.resolve(p).catch(() => {}); },
    skipCutscene() { try { match?.skipCutscene?.(); } catch (e) { console.error(e); } },
    /** O que está acontecendo numa obra agora, para a interface: { title, lines: [string] } ou null. */
    lifeInfo(id) { try { return life?.info?.(id) ?? null; } catch (e) { return null; } },
    setInsets(i = {}) {
      const tab = document.documentElement.dataset.screen || '';
      if (screen !== tab) { yieldPaint = !!screen; screen = tab; }
      for (const k of ['top', 'right', 'bottom', 'left']) rig.insets[k] = Math.max(0, +i[k] || 0); crisp.area(Math.max(0, 1 - (rig.insets.left + rig.insets.right) / rig.w) * Math.max(0, 1 - (rig.insets.top + rig.insets.bottom) / rig.h)); if (performance.now() - sized < 400) { settle = 3; if (mode === 'match') rig.easeInsets(0); } if (mode !== 'match' && rig.points.length) rig.relayout(); wake(); },
    /** Vitrine dos patrocínios: resolve no palco (show, look, setArea, skip, sign, close) ou em null. */
    showcase,
    setPaused(p) { paused = !!p; if (paused) { cancelAnimationFrame(raf); raf = 0; match?.finish(); } else wake(); },
    dispose() { if (disposed) return; disposed = true; cancelAnimationFrame(raf); clearTimeout(later); offQuality(); crisp.dispose(); ro.disconnect(); rig.unbind(); document.removeEventListener('visibilitychange', onVis); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); skyDo((q) => q.dispose()); skies = null; unshow(); match?.dispose(); life?.dispose(); city?.dispose(); crowd?.dispose(); folk.dispose(); folkBlob.dispose(); stadium?.dispose(); terrain?.userData.dispose(); disposeGroup(world); mats.dispose(); bg.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); },
    /** Diagnóstico para dev/scene.html: avança a cena à mão, em passos fixos (o laço automático para). */
    step(t) { manual = true; if (match) match.manual = true; cancelAnimationFrame(raf); raf = 0; for (let k = Math.round(t * 30); k > 1; k--) { if (mode === 'match') { match.update(1 / 30); crowd.update(1 / 30); } else life?.update(1 / 30); mats.time.value += 1 / 30; rig.update(1 / 30); } draw(1 / 30); },
    /** Hora e tempo forçados (bancada dev/clima.html): { hour, kind, wet, wind } ou null para o automático; snap: sem transição. skyInfo(): o que está valendo. */
    setSky(o, snap) { skyDo((q) => q.set(o, snap)); wake(); }, skyInfo: () => skyDo((q) => q.info()) ?? null,
    debugMatch: () => match?.debug(), match, getLife: () => life,
    /** Medidor (docs/DESEMPENHO.md): { frame(draw, dt, renderer), shadow() } ou null. */
    setProbe(p) { probe = p || null; },
    /** Números para dev/scene.html e para o medidor. */
    info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, texs: renderer.info.memory.textures, progs: renderer.info.programs?.length ?? 0, crowd: crowd?.mass?.mesh?.count ?? null, play: match?.act?.name, mode, ratio: +renderer.getPixelRatio().toFixed(2), quality: quality.level, crisp: crisp.info() }),
  });
  function showScore(ev) { const m = state?.match; if (mode === 'match' && m && stadium) stadium.setScreen(team(m.homeId) || state.club, team(m.awayId) || state.club, ev.score || m.score || [0, 0]); if (mode === 'match' && m) { const q = ev.score || m.score || [0, 0]; crowd.setScore(q[0], q[1]); } }
}
