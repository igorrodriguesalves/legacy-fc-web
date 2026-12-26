// Hora e tempo do mundo do jogo (docs/CLIMA.md). Dono do sol, da luz ambiente, do céu e da névoa: lê a hora e o tempo (da partida, pela simulação; da maquete, pelo relógio
// de quem joga), calcula a receita (sky-recipe.js) e a aplica com transição suave. Acende o estádio (stadium.setLight), os postes, as janelas e a gambiarra da várzea
// (sky-lamps.js), faz chover (sky-rain.js) e avisa o som com um cue só. Tudo aqui é opcional: se falhar, index.js desmonta e o jogo volta ao dia de sol.
import * as THREE from './three.js';
import { quality } from './quality.js';
import { onSkyMode, clubHour, skyPref } from './sky-pref.js';
import { recipeOf, mixRecipe, WEATHER, kindAt, lampHour } from './sky-recipe.js';
import { makeSkyDome } from './sky-dome.js';
import { Lamps } from './sky-lamps.js';
import { Rain } from './sky-rain.js';

// A consulta é da simulação (js/sim/weather.js, pura). Sem ela, o céu fica limpo e a hora é a do relógio.
const SIM = await import('../sim/weather.js').catch((e) => { console.warn('Céu sem a tabela de horários:', e?.message || e); return null; });
const SRGB = THREE.SRGBColorSpace, RAINY = { drizzle: 1, rain: 1, storm: 1 }, BRIDGE = true;   // BRIDGE: repete o aviso no formato que js/audio/world.js já toca ({ type: 'weather' }); sai quando o áudio ouvir 'sky'
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/**
 * o: { world, renderer, mats, rig, sun, hemi, rim, reduced, emit, getStadium, getLevel, getMatch, canAim, shadow }
 * → { sync(state, mode), update(dt), hear(cue), set(o | null, snap), info(), crowdWeather(state), touch(), dispose() }
 */
export function createSky(o) {
  const { world, mats, rig, sun, hemi, rim, reduced, emit } = o, U = mats.sky || { night: { value: 0 }, glow: { value: 0 }, wet: { value: 0 } };
  const day = { sunC: sun.color.clone(), sunI: sun.intensity, sunP: sun.position.clone(), hs: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: hemi.intensity, rc: rim.color.clone(), ri: rim.intensity, bg: world.background, fog: world.fog?.color?.clone() || null };
  const dome = makeSkyDome(mats.time, quality.level !== 'baixa'), lamps = new Lamps({ world, mats }), rain = new Rain({ world, time: mats.time, reduced, max: quality.level === 'baixa' ? 0 : quality.level === 'alta' ? 3600 : 2600 }); world.add(dome.mesh);
  const v = new THREE.Vector3(), aim = new THREE.Vector3().copy(sun.position), flash = { next: 0, t: -1, boom: -1 };
  let state = null, mode = 'club', forced = null, P = null, target = null, shown = null, fast = 0, settled = false, clock = 0, cueKey = '', lit = true, lightKey = '', wetOn = -1, fogK = 0, cityDome = null, fogWas = null, dead = false, aimT = 0, last = null, owed = false, lowWas = false, seek = 0;

  // O céu da cidade sai de cena enquanto este existe; a conta da névoa por quadro, que era dele, passa para cá.
  dome.mesh.onBeforeRender = (_r, _s, cam) => { const f = world.fog; if (!f || !f.isFog) return; const far = cam.far || 500, d = Math.max(20, far - 260); f.far = far - 8 + (d * 1.93 - (far - 8)) * fogK; f.near = Math.max(70, far - 246) + (d * 0.6 - Math.max(70, far - 246)) * fogK; };
  function takeOver(dt = 1) { if (!cityDome && (seek -= dt) <= 0) { seek = 0.8; cityDome = world.getObjectByName('city-sky') || null; if (cityDome) cityDome.visible = false; } if (world.fog && fogWas !== world.fog) { fogWas = world.fog; day.fog = world.fog.color.clone(); settled = false; } if (world.background) { day.bg = world.background; world.background = null; } }

  /** Hora e tempo de agora: da partida (simulação), da maquete (relógio e próximo jogo em casa) ou forçados pela bancada. */
  function read() {
    const level = o.getLevel?.() ?? 3, inside = mode === 'match'; if ((o.getStadium?.() || null) !== last) lit = level >= 2;      // até o estádio responder, vale a regra dos portes: refletor do 2 em diante
    let hour = 15, sunT = { rise: 6, set: 18 }, kind = 'clear', wet = 0, wind = 0.3;
    if (inside) { const q = SIM?.matchSky(state); if (q) { hour = q.hour; sunT = q.sun; kind = q.weather.kind; wet = q.weather.wet; wind = q.weather.wind; } }
    else { hour = clubHour(); const q = SIM?.clubSky(state); if (q) { sunT = q.sun; kind = kindAt(q.weather.kind, hour, q.sun); wet = RAINY[kind] ? q.weather.wet : kind === q.weather.kind ? q.weather.wet : 0; wind = q.weather.wind; } }
    if (forced) { if (forced.hour !== undefined) hour = +forced.hour; if (forced.kind) { kind = WEATHER[forced.kind] ? forced.kind : 'clear'; wet = forced.wet ?? (RAINY[kind] ? { drizzle: 0.4, rain: 0.78, storm: 1 }[kind] : 0); } else if (forced.wet !== undefined) wet = forced.wet; if (forced.wind !== undefined) wind = forced.wind; }
    return { hour: ((hour % 24) + 24) % 24, rise: sunT.rise, set: sunT.set, kind, wet: cl(wet), wind: cl(wind), ...WEATHER[kind], lit, inside, level };
  }
  function retarget(jump) { P = read(); target = recipeOf(P); settled = false; if (jump) fast = 1.6; cue(); }
  /** Um aviso só, quando muda a noite, o tempo ou o lugar: { type: 'sky', hour, weather, wet, night, rain, wind, roof, lights, place }. */
  function cue(thunder) {
    if (!P || !target) return; const night = target.night > 0.5, lights = target.lamps > 0.3 && lit, key = [mode, night, P.kind, Math.round(P.wet * 4), lights].join(); if (key === cueKey && !thunder) return; cueKey = key;
    const roof = P.level >= 6 ? 'lona' : P.level <= 2 ? 'zinco' : null, c = { type: 'sky', hour: Math.round(P.hour * 100) / 100, weather: P.kind, wet: P.wet, night, rain: P.rain, wind: P.wind, roof, lights, place: mode, ...(thunder ? { thunder: true } : {}) };
    try { emit?.(c); if (BRIDGE) emit?.({ type: 'weather', rain: P.rain, night, roof: P.rain > 0.05 ? roof : null, ...(thunder ? { thunder: true } : {}), from: 'sky' }); } catch (e) { console.error(e); }
  }
  const col = (c, q) => c.setRGB(q[0], q[1], q[2], SRGB);
  function apply(r, force) {
    const st = o.getStadium?.() || null, inside = mode === 'match', D = dome.U;
    col(sun.color, r.sun.color); sun.intensity = r.sun.intensity; col(hemi.color, r.hemi.sky); col(hemi.groundColor, r.hemi.ground); hemi.intensity = r.hemi.intensity; col(rim.color, r.rim.color); rim.intensity = r.rim.intensity;
    // O sol só anda em degraus (cada passo refaz o mapa de sombra) e nunca com uma obra em foco, que tem a sombra dela ajustada por life.js.
    v.set(...r.sun.position); const now = performance.now(), move = force ? v.distanceTo(aim) > 0.05 : v.distanceTo(aim) > 4.6 && now - aimT > 260; owed = move && !(o.canAim?.() ?? true); if (move && !owed) {
      aim.copy(v); aimT = now; sun.position.copy(v); o.shadow?.(); const [kx, kz] = r.sun.k, m = o.getMatch?.(); try { m?.actors?.setSun?.(kx, kz, r.sun.alpha); if (m?.ballMesh?.sunDir) m.ballMesh.sunDir = [kx, kz]; st?.lens?.turf?.userData.sun?.set(kx, kz); } catch { /* sombra de quem joga fica como estava */ }
    }
    D.uZen.value.set(...r.sky[0]); D.uMid.value.set(...r.sky[1]); D.uHor.value.set(...r.sky[2]); D.uDisc.value = r.disc; D.uMoon.value = r.moon; D.uStars.value = r.stars; D.uCloud.value = r.cloud; D.uNight.value = r.night; if (r.night < 0.5) D.uSunDir.value.copy(sun.position).normalize(); D.uSunCol.value.set(...r.sun.color);
    if (world.fog?.color) col(world.fog.color, r.fog.color); fogK = r.fog.k; U.night.value = r.night; U.glow.value = r.glow; U.wet.value = r.wet;
    // Estádio: refletores, poças de luz, placas, manto do nível 6 e gramado molhado são dele; aqui só se diz a hora e a chuva.
    const k = Math.max(r.night, r.lamps), key = `${Math.round(k * 50)}|${Math.round(r.wet * 25)}|${inside}`; if (st && (st !== last || key !== lightKey)) { last = st; lightKey = key; try { const q = st.setLight?.({ hour: lampHour(k), rain: r.wet, inside }); if (q && q.lit !== lit) { lit = q.lit; P = read(); target = recipeOf(P); settled = false; } } catch (e) { console.warn('Céu: o estádio não acendeu.', e?.message || e); } }
    if (lamps.set(r.lamps, st, !lit && (P?.level ?? 3) < 2 ? P.level : -1)) o.shadow?.();
    rain.set(r, { wind: P?.wind, lit, inside, level: P?.level, low: st?.lens?.state === 'low', particles: quality.level !== 'baixa' });
    const m = inside ? o.getMatch?.() : null, w = inside ? cl(r.rain * 1.3 + r.wet * 0.2) : 0; if (m?.actors?.setWet && Math.abs(w - wetOn) > (w === 0 || w === 1 ? 0.001 : 0.12)) { wetOn = w; try { m.actors.setWet(w); } catch { /* sem roupa molhada */ } }
  }
  function sync(s, md) { if (dead) return; const jump = md !== mode || !state; state = s; mode = md; if (jump) wetOn = -1; takeOver(); retarget(jump); if (jump) lamps.touch(); }
  function update(dt) {
    if (dead || !target) return; takeOver(dt);
    if (mode === 'club' && !forced && (clock += dt) > 20) { clock = 0; const h = clubHour(); if (Math.abs(h - P.hour) > 0.02) retarget(false); }
    if (!settled) { const first = !shown, rate = fast > 0 ? 4 : 0.55; fast = Math.max(0, fast - dt); const t = first ? 1 : 1 - Math.exp(-dt * rate); shown = mixRecipe(shown, target, t); const d = Math.abs(shown.night - target.night) + Math.abs(shown.rain - target.rain) + Math.abs(shown.wet - target.wet) + Math.abs(shown.cloud - target.cloud) + Math.abs(shown.sun.intensity - target.sun.intensity) + Math.abs(shown.sun.position[1] - target.sun.position[1]) * 0.02 + Math.abs(shown.fog.k - target.fog.k); if (d < 0.004 && !first) { shown = target; settled = true; } apply(shown, first || settled); }
    else { const st = o.getStadium?.() || null, low = st?.lens?.state === 'low'; if (st !== last || low !== lowWas || (owed && (o.canAim?.() ?? true))) { lowWas = low; apply(shown, true); } }      // estádio novo, câmera que entrou ou saiu do campo, ou sol que esperava a obra sair de foco
    { const pr = o.renderer?.getPixelRatio?.() || 1; rain.update(rig.camera, rig.cur, rig.w * pr, rig.h * pr); }
    // Raio ao longe, só no temporal: um clarão manso atrás das nuvens, sem piscar a cena, e o trovão segundos depois. Com movimento reduzido, só o trovão.
    const F = flash, T = mats.time.value, D = dome.U; if (shown && shown.storm > 0.5) { if (!F.next) F.next = T + 5 + Math.random() * 9; if (T > F.next) { F.next = T + 11 + Math.random() * 16; F.boom = T + 1.3 + Math.random() * 2; if (!reduced) { F.t = T; D.uFlashAt.value.set(-Math.PI / 2 + (Math.random() - 0.5) * 1.5, 0.1 + Math.random() * 0.14); } } } else F.next = 0;
    if (F.t >= 0) { const a = T - F.t; D.uFlash.value = a > 1.4 ? 0 : 0.5 * Math.min(1, a / 0.14) * Math.exp(-Math.max(0, a - 0.14) * 3.6) * (1 + 0.35 * Math.sin(a * 23) * Math.exp(-a * 4)); if (a > 1.4) F.t = -1; }
    if (F.boom > 0 && T > F.boom) { F.boom = -1; if (shown?.storm > 0.3) cue(true); }
  }
  /** Respingo no quique da bola, na dividida e no chute forte, com o campo molhado. */
  function hear(c) { if (dead || mode !== 'match' || !shown || shown.wet < 0.3 || !c) return; const p = c.type === 'bounce' ? 0.55 : c.type === 'tackle' ? 0.9 : c.type === 'kick' && c.power > 0.72 ? 0.35 : c.type === 'save' ? 0.5 : 0; if (!p) return; const b = o.getMatch?.()?.ballMesh?.mesh; if (!b || b.position.y > 1.2) return; b.getWorldPosition(v); rain.splash(v.x, 0.16, v.z, p * shown.wet); }
  const offPref = onSkyMode(() => { if (!dead && mode === 'club') { clock = 0; retarget(true); o.wake?.(); } });
  return {
    sync, update, hear,
    /** Força hora e tempo (bancada e testes): { hour?, kind?, wet?, wind? }; null devolve ao automático. */
    set(q, snap) { forced = q && typeof q === 'object' ? { ...q } : null; if (snap) shown = null; if (state) retarget(true); },
    /** Algo foi reconstruído na cena: postes e refletores são recolhidos de novo. */
    touch() { lamps.touch(); settled = settled && !(shown?.lamps > 0.02); },
    /** 'rain' quando a torcida deve vir de capa (chove ou vai chover neste jogo). */
    crowdWeather(s) { try { if (forced?.kind) return RAINY[forced.kind] ? 'rain' : null; return s?.match && SIM?.matchSky(s)?.rainExpected ? 'rain' : null; } catch { return null; } },
    info: () => (P ? { mode, pref: skyPref.mode, hour: +P.hour.toFixed(2), kind: P.kind, wet: P.wet, night: +(shown?.night ?? 0).toFixed(2), lamps: +(shown?.lamps ?? 0).toFixed(2), rain: +(shown?.rain ?? 0).toFixed(2), lit, forced: !!forced, settled, table: !!SIM } : null),
    dispose() {
      if (dead) return; dead = true; offPref(); sun.color.copy(day.sunC); sun.intensity = day.sunI; sun.position.copy(day.sunP); hemi.color.copy(day.hs); hemi.groundColor.copy(day.hg); hemi.intensity = day.hi; rim.color.copy(day.rc); rim.intensity = day.ri;
      if (cityDome) cityDome.visible = true; if (!world.background) world.background = day.bg; if (world.fog?.color && day.fog) world.fog.color.copy(day.fog); U.night.value = U.glow.value = U.wet.value = 0;
      try { const st = o.getStadium?.(); st?.setLight?.({ hour: 13, rain: 0 }); st?.lens?.turf?.userData.sun?.set(0.81, -0.88); const m = o.getMatch?.(); m?.actors?.setSun?.(0.81, -0.88, 0.36); m?.actors?.setWet?.(0); if (m?.ballMesh?.sunDir) m.ballMesh.sunDir = [0.81, -0.88]; } catch { /* já está de dia */ }
      lamps.dispose(); rain.dispose(); dome.dispose(); o.shadow?.();
    },
  };
}
