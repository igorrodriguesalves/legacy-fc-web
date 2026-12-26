// Quem está dentro de cada obra quando ela abre em corte: academia, departamento médico, loja, sede e a casa da base.
import { clamp } from './life-core.js';
import { wear } from './life-pitch.js';
import { PRESS } from './moves-daily.js';

const PI = Math.PI, H = PI / 2, FADE = { fade: 0.75 };
/** Vai pelo corredor até o posto, sem atravessar os aparelhos. */
export function* travel(p, R, s, v = 1.25) { if (Math.abs(p.z - s.az) > 0.5 || Math.abs(p.x - s.ax) > 1.4) { if (Math.abs(p.z - R.aisle) > 0.35) yield p.go(p.x, R.aisle + p.r(-0.15, 0.15), v); yield p.go(s.ax, R.aisle + p.r(-0.15, 0.15), v); } yield p.go(s.ax, s.az, v); }
const stage0 = (p, name) => (p.s.has(name) ? name : 'talk');
export function* mount(p, s, o) { p.close = true; p.fit(s.x, s.z, s.f, s.base ?? null); yield 0.3; p.noLook(); p.pose(stage0(p, s.pose), { ...FADE, ...s.o, ...o }); yield 0.7; }
export function* dismount(p, s) { p.pose('play'); yield 0.35; p.fit(s.ax, s.az, p.a.f); yield 0.5; p.close = false; s.busy = null; p.spot = null; }
export const free = (R, ...types) => R.S.filter((s) => !s.busy && types.includes(s.type));
const claim = (p, s) => { s.busy = p; p.spot = s; return s; };
/** Já começa a cena no posto, para a sala abrir em pleno movimento. */
function seatNow(p, s, o) { claim(p, s); p.place(s.x, s.z, s.f); p.close = true; p.pose(s.pose, { ...s.o, ...o }); p.a.sw = 1; }

// ---- Academia ----
const LABEL = { treadmill: 'na esteira', bike: 'na bicicleta', bench: 'no supino', squat: 'no agachamento', press: 'no desenvolvimento', curl: 'nos halteres', row: 'na remada', mat: 'no colchonete', pool: 'na piscina', legpress: 'no leg press', pulldown: 'na puxada', rope: 'na corda', ball: 'na bola suíça', bandpost: 'no elástico' };
/** Partes móveis dos aparelhos: plataforma do leg press, barra, cabo e pilha da puxada, elástico do poste e bola suíça. Acompanham quem está usando; vazias, ficam no descanso. */
function machines(stage, sc, R) {
  const th = stage.things, A = stage.actors.a, D = Math.PI / 180, on = (s, pose) => { const p = s.busy, a = p && !p.dead ? A[p.i] : null; return a && a.st === pose && a.sw > 0.5 ? a : null; }, at = (s, x, y, z) => { const c = Math.cos(s.f), n = Math.sin(s.f); return [s.x + c * x + n * z + sc.ox, y, s.z - n * x + c * z + sc.oz]; };
  for (const s of R.S) {
    if (s.type === 'legpress') { const e = PRESS.up * D; th.add(sc, 'sled', { f: s.f, rot: [-e, 0, 0], fn(t) { const a = on(s, 'legpress'), k = t.k = (t.k ?? 1) + ((a ? a.lp || 0 : 1.12) - (t.k ?? 1)) * (a && a.sw >= 1 ? 1 : 0.08), sc0 = a ? a.scale : 1.055, d = (PRESS.near + (PRESS.far - PRESS.near) * k) * sc0 + 0.11, q = at(s, 0, 0.42 + 0.125 * sc0 + Math.sin(e) * d, -0.04 + Math.cos(e) * d); t.y = q[1]; t.x = q[0] - sc.ox; t.z = q[2] - sc.oz; } }); }
    if (s.type === 'pulldown') {
      const up = at(s, 0, 2.25, 0.3), tw = at(s, 0, 2.25, 0.75), bar = { p: at(s, 0, 1.72, 0.2) }; let d = 0;
      th.add(sc, 'latbar', { f: s.f, fn(t) { const a = on(s, 'pulldown'); if (a) { const l = stage.actors.point(a, 7, 0, -0.085, 0), q = [l.x, l.y, l.z], m = stage.actors.point(a, 10, 0, -0.085, 0); bar.p = [(q[0] + m.x) / 2, (q[1] + m.y) / 2, (q[2] + m.z) / 2]; d = a.pl || 0; } else { const z = at(s, 0, 1.78, 0.28); bar.p = bar.p.map((v, i) => v + (z[i] - v) * 0.12); d *= 0.9; } t.x = bar.p[0] - sc.ox; t.y = bar.p[1]; t.z = bar.p[2] - sc.oz; } });
      th.cord(sc, 0.012, '#22282c', () => [bar.p, up]); th.cord(sc, 0.012, '#22282c', () => [tw, [tw[0], 0.86 + d * 0.42, tw[2]]]); th.add(sc, 'stack', { f: s.f, x: tw[0] - sc.ox, z: tw[2] - sc.oz, fn(t) { t.y = 0.34 + d * 0.42; } });
    }
    if (s.type === 'bandpost') { const hook = at(s, 0, 1.0, 0.8), out = [at(s, 0.05, 0.45, 0.84), at(s, -0.05, 0.45, 0.84)]; for (const k of [0, 1]) th.cord(sc, 0.013, '#e8505b', () => { const a = on(s, 'bandpost'); if (!a) return [hook, out[k]]; const h = stage.actors.point(a, k ? 10 : 7, 0, -0.085, 0); return [hook, [h.x, h.y, h.z]]; }); }
    if (s.type === 'ball') th.add(sc, 'swiss', { color: '#e85d75', s: 0.82, x: s.x + Math.sin(s.f) * -0.12, y: 0.31, z: s.z + Math.cos(s.f) * -0.12 });
  }
}
export function gym(stage, sc, R, W) {
  const L = W.gym.slice(0, Math.max(2, Math.min(W.gym.length, [0, 6, 9, 11][sc.lv]))), used = {}, doing = (p) => (p.spot ? `${p.name} ${p.tired ? 'em recuperação leve' : 'treina'} ${LABEL[p.spot.type] || ''}` : `${p.name} toma água entre uma série e outra`); sc.say = () => sc.people.filter((p) => p.name).map(doing); machines(stage, sc, R);
  const opt = (p, s) => { if (s.type === 'treadmill') return { speed: p.tired ? 1.35 : p.r(2.9, 4) * W.pace }; if (s.type === 'bike') return { rate: p.tired ? 0.85 : 1.35 * W.pace }; if (['bench', 'squat', 'press', 'legpress', 'pulldown'].includes(s.type)) return { rate: p.r(2.4, 3.1) / W.pace }; return {}; };
  const kinds = (p) => (p.tired ? ['bike', 'treadmill', 'mat', 'pool', 'bandpost', 'bike'] : ['legpress', 'bench', 'squat', 'pulldown', 'curl', 'press', 'row', 'rope', 'ball', 'bandpost', 'treadmill', 'mat']);
  /** A pose de cada posto varia: três exercícios com halteres, cinco de chão, esteira caminhando para quem está em recuperação. */
  const poseOf = (p, s) => (s.type === 'mat' ? p.pick(p.tired ? ['stretch-floor', 'stretch-floor', 'rest'] : ['situp', 'plank', 'pushup', 'climbers', 'bridge', 'stretch-floor']) : s.type === 'curl' ? p.pick(['curl', 'side-raise', 'split-squat']) : s.type === 'treadmill' && p.tired ? 'treadmill-walk' : s.type === 'rope' ? 'rope' : s.pose);
  const HEAVY = ['bench', 'squat', 'press', 'curl', 'row', 'legpress', 'pulldown'];
  L.forEach((q, k) => {
    const p = stage.agent(sc, W.looks.player(q), { id: q.id, name: W.nick(q), seed: 300 + k * 71 + W.week * 13 }); if (!p) return; p.tired = (q.energy ?? 100) < 65; p.sad = W.low(q); if (p.rand() < 0.35) p.prop('towel');
    const wish = kinds(p), first = free(R, ...wish).sort((a, b) => (used[a.type] || 0) - (used[b.type] || 0) || ((wish.indexOf(a.type) + k * 5) % wish.length) - ((wish.indexOf(b.type) + k * 5) % wish.length))[0] || free(R, ...Object.keys(LABEL))[0]; if (first) { used[first.type] = (used[first.type] || 0) + 1; seatNow(p, first, opt(p, first)); p.pose(poseOf(p, first), { ...first.o, ...opt(p, first) }); p.a.sw = 1; } else p.place(p.r(R.box[0] + 1, R.box[1] - 1), R.aisle);
    p.run((function* () {
      for (let n = 0; ; n++) {
        const s = p.spot; if (s) {
          const T = p.r(16, 32) * (n ? 1 : p.r(0.35, 1)); for (let t = 0; t < T; t += 1.5) { yield 1.5; const w = HEAVY.includes(s.type); if (w && p.chance(0.5)) stage.cue('gym', 'weights', 1.1); else if (s.type === 'treadmill' && p.chance(0.4)) stage.cue('gym', 'treadmill', 1.6); else if (s.type === 'pool' && p.chance(0.2)) stage.cue('gym', 'water', 3); }
          // Fim da série: quem está no supino senta no banco para respirar; os outros largam o aparelho e enxugam o rosto.
          if (s.type === 'bench' && p.chance(0.7)) { p.pose('set-rest', { height: 0.46, fade: 0.8 }); p.prop('towel'); yield p.r(6, 11); if (p.chance(0.45)) { p.pose('bench', { ...s.o, ...opt(p, s), fade: 0.9 }); continue; } } yield* dismount(p, s); if (p.sad) wear(p, 'sulk'); else if (p.chance(0.85)) { wear(p, 'gym-idle', { L: 3.4, calm: 0 }); yield p.r(2.5, 5); if (p.chance(0.5)) yield p.act(p.pick(['drink', 'wipe-sweat', 'g-shake'])); }
        }
        if (p.chance(0.35)) { const m = sc.people.find((o) => o !== p && !o.spot && o.name && o.dist(p.x, p.z) < 6); if (m) { yield p.go(m.x + 0.95, R.aisle, 1.2); p.face(m.x, m.z); p.pose('banter', { L: 3.4 }); yield p.r(4, 8); p.pose('play'); } }
        // Ajuda no supino do colega.
        const mate = !p.tired && p.chance(0.4) ? sc.people.find((o) => o !== p && o.spot?.type === 'bench' && !o.spotter && o.a.st === 'bench') : null; if (mate) { const b = mate.spot; mate.spotter = p; const gx = b.x - 0.85, gz = b.z - 1.1; yield p.go(gx, R.aisle, 1.2); yield p.go(gx, gz, 1.1); if (mate.spot === b && mate.a.st === 'bench') { p.close = true; p.fit(b.x, b.z - 1.06, 0); yield 0.5; p.pose('spotter', { man: mate.a, fade: 0.6 }); for (let t = 0; t < 14 && mate.spot === b && mate.a.st === 'bench'; t += 0.5) yield 0.5; p.pose('play'); yield 0.3; p.act(p.pick(['c-clap', 'thumbs-up']), { toward: p.to(b.x, b.z) }); yield 1.2; p.fit(gx, gz, 0); yield 0.45; p.close = false; } mate.spotter = null; yield p.go(gx, R.aisle, 1.1); }
        const c = free(R, ...kinds(p)); if (!c.length) { p.pose('stretch'); yield p.r(5, 9); p.pose('play'); continue; } const nx = claim(p, p.pick(c)); if (p.sad) wear(p, 'sulk'); yield* travel(p, R, nx); p.pose('play'); yield* mount(p, nx, opt(p, nx)); p.pose(poseOf(p, nx), { ...FADE, ...nx.o, ...opt(p, nx) });
      }
    })());
  });
  // Preparador físico: conta as repetições, corrige, marca o tempo na esteira, anota.
  const c = stage.agent(sc, W.looks.staff(1), { role: 'fit', seed: 91 + W.week }); if (c) { c.prop('whistle'); c.place(R.box[0] + 3, R.aisle); const w = stage.things.add(sc, 'watch', { who: c, bone: 10, rot: [H, 0, 0], at: [0, 0, 0.02], fn: (t) => { t.on = stage.actors.a[c.i].st === 'timing'; } }); void w; c.run((function* () { while (true) { const s = c.pick(R.S.filter((q) => q.busy && q.type !== 'pool')) || R.S[0]; yield c.go(clamp(s.x + c.r(-0.4, 0.6), R.box[0] + 0.8, R.box[1] - 1), R.aisle, 1.15); c.face(s.x, s.z); const run = ['treadmill', 'bike', 'rope'].includes(s.type); c.pose(run ? 'timing' : c.pick(['clipboard', 'coach-talk', 'coach-talk']), run ? {} : { L: 3, calm: 0.05, clips: ['c-count', 'c-clap', 'c-ok', 'c-calm', 'c-push', 'c-shout'] }); yield c.r(6, 11); if (c.chance(0.6)) { yield c.act(c.pick(['thumbs-up', 'c-count', 'c-clap', 'c-shout']), { toward: c.to(s.x, s.z) }); if (c.chance(0.5)) stage.cue('gym', 'coach', 4); } c.pose('play'); } })()); }
}

// ---- Departamento médico ----
export const PART = ['tornozelo', 'joelho', 'coxa', 'panturrilha'];
/** Etapa do tratamento pelas semanas que faltam. */
export const phase = (w) => (w >= 5 ? 'crutch' : w >= 3 ? 'acute' : w === 2 ? 'physio' : 'return');
/** O que cada etapa faz na sala: [posto, exercício]. A gravidade manda: quem está pior só deita, põe gelo e anda de muleta; quem está voltando pula, sobe degrau e trota. */
const CARE = { crutch: [['seat', 'exam'], ['table', 'lie'], ['walk', 0], ['seat', 'ice']], acute: [['table', 'lie'], ['seat', 'wrap'], ['tub', 'tub'], ['seat', 'ice']], physio: [['table', 'raise'], ['band', 'band'], ['tub', 'tub'], ['table', 'rub'], ['step', 'step']], return: [['jog', 0], ['step', 'step'], ['disc', 'balance'], ['band', 'bridge']] };
const POSE = { lie: 'lie', raise: 'lie-raise', rub: 'lie', ice: 'ice', wrap: 'ice', exam: 'look-sheet', tub: 'tub-cold', band: 'band', bridge: 'bridge', balance: 'balance', step: 'step' };
export function medical(stage, sc, R, W) {
  const pts = [], th = stage.things; sc.pts = pts; const at = (q) => (['tornozelo', 'panturrilha'].includes(q.part) ? 'ankle' : 'knee');
  W.injured.slice(0, [0, 5, 7, 8][sc.lv]).forEach((q, k) => {
    const p = stage.agent(sc, W.looks.player(q), { id: q.id, name: W.nick(q), seed: 500 + k * 37 + W.week }); if (!p) return; pts.push(p); p.ph = phase(q.injuredWeeks); p.part = W.part(q); p.ice = { at: at(p) }; p.wk = q.injuredWeeks; p.sad = W.low(q);
    const go = p.ph === 'crutch' ? 'crutch' : p.ph === 'acute' ? 'limp' : 'play', want = CARE[p.ph]; let turn = k % want.length;
    const find = () => { for (let i = 0; i < want.length; i++) { const w = want[(turn + i) % want.length]; if (w[0] === 'walk' || w[0] === 'jog') { if (i === 0) { turn++; return w; } continue; } const s = free(R, w[0])[0]; if (s) { turn += i + 1; return [w[0], w[1], claim(p, s)]; } } return null; };
    const opts = (w) => (w[1] === 'lie' ? { knee: 1 } : w[1] === 'rub' ? { variant: p.chance(0.5) ? 'belly' : undefined } : w[1] === 'ice' || w[1] === 'wrap' ? p.ice : w[1] === 'exam' ? { side: 1 } : {}), dress = (w) => { p.prop('ice-pack', { ...p.ice, on: w[1] === 'lie' || w[1] === 'ice' }); p.doing = w; }, pose = (w) => (stage.has(POSE[w[1]]) ? POSE[w[1]] : w[2].pose);
    if (p.ph === 'crutch' || p.ph === 'acute') turn = 0; let w = null, first = p.ph === 'return' && !pts.some((o) => o !== p && o.first) ? ['jog', 0] : null; p.first = !!first; if (first) { p.place(R.out[0][0], R.out[0][1], 1.2); } else for (let i = 0; i < 3 && !(w && w[2]); i++) w = find(); if (w && w[2]) { seatNow(p, w[2], opts(w)); p.pose(pose(w), { ...w[2].o, ...opts(w) }); p.a.sw = 1; dress(w); } else if (!first) p.place(p.r(-3, 3), R.aisle);
    p.run((function* () {
      while (true) {
        if (p.spot) { const s = p.spot, T = p.r(20, 34); for (let t = 0; t < T || s.cared; t += 1) { yield 1; if (t > T + 34) break; if (s.type === 'tub' && p.chance(0.25)) stage.cue('medical', 'water', 1.6); } yield* dismount(p, s); p.prop('ice-pack', { on: false }); p.doing = null; if (s.type === 'tub') { p.prop('towel'); yield p.act(p.pick(['g-shake', 'g-towel'])); p.prop('towel', { on: false }); } else if (p.ph === 'return' && p.chance(0.7)) yield p.act(p.pick(['knee-check', 'small-hops', 'thumbs-up'])); }
        w = first || find(); if (!w) { p.pose(go); yield p.r(3, 6); continue; } p.doing = w;
        if (w[0] === 'jog' || w[0] === 'walk') {
          const jog = w[0] === 'jog', v = jog ? 2.3 : 0.62, [a, b] = R.out; p.pose(jog ? 'play' : 'crutch'); if (first) first = null; else { yield p.go(p.x, R.aisle, v * 0.8 + 0.2); yield p.go(R.door[0], R.aisle, Math.min(v, 1.3)); yield p.go(...R.door, Math.min(v, 1.3)); }
          // Primeiro trote: começa mancando, confere o joelho, solta a passada. O fisioterapeuta corre ao lado.
          if (jog) { yield p.go(a[0], a[1], 1.4); yield p.act('knee-check'); p.trot = true; p.pose('limp'); yield p.go(b[0], b[1], 1.5); p.pose('play'); yield p.act('small-hops'); for (let i = 0; i < 4; i++) { const e = i % 2 ? b : a; yield p.go(e[0] + p.r(-0.3, 0.3), e[1] + p.r(-0.2, 0.2), 1.9 + i * 0.35); } p.trot = false; yield p.act(p.pick(['fist', 'thumbs-up', 'clap'])); }
          else for (let i = 0; i < 2; i++) { const e = i % 2 ? a : b; yield p.go(e[0] + p.r(-0.3, 0.3), e[1] + p.r(-0.2, 0.2), v); yield p.r(0.6, 1.6); } if (p.chance(0.6) && jog) yield* p.breather(0.6); yield p.go(...R.door, Math.min(v, 1.3)); yield p.go(R.door[0], R.aisle, Math.min(v, 1.3)); p.pose(go); continue;
        }
        p.pose(go); yield* travel(p, R, w[2], p.ph === 'crutch' ? 0.62 : p.ph === 'acute' ? 0.8 : 1.15);
        if (w[0] === 'tub' && w[2].ax < w[2].x === false && stage.has('tub-cold')) { // entra na água gelada pela lateral, gemendo
          const s = w[2]; p.pose('play'); p.close = true; p.fit(s.x + 0.82, s.z + 0.05, s.f); yield 0.6; p.noLook(); stage.cue('medical', 'water', 1); const d = p.act('tub-in', { height: 0.02, side: 1 }); yield 3; stage.cue('medical', 'groan', 6); yield d - 3; p.fit(s.x, s.z, s.f); yield 0.4; p.pose('tub-cold', { ...s.o }); p.doing = w; continue;
        }
        p.pose('play'); yield* mount(p, { ...w[2], pose: pose(w) }, opts(w)); dress(w);
      }
    })());
  });
  if (!pts.length && W.prevent) { const p = stage.agent(sc, W.looks.player(W.prevent), { id: W.prevent.id, name: W.nick(W.prevent), seed: 77 }); if (p) { p.prevent = true; const c = () => free(R, 'disc', 'band', 'table', 'step'), P = { table: 'lie-raise', band: 'bridge', disc: 'balance', step: 'step' }; const s0 = c().at(-1); seatNow(p, s0); p.pose(P[s0.type], { ...s0.o }); p.doing = [s0.type, s0.type === 'table' ? 'raise' : '']; p.run((function* () { while (true) { yield p.r(18, 32); yield* dismount(p, p.spot); const s = claim(p, p.pick(c())); yield* travel(p, R, s); yield* mount(p, { ...s, pose: P[s.type] }); p.doing = [s.type, s.type === 'table' ? 'raise' : '']; } })()); } }
  // Médico e fisioterapeutas: vão de um em um, e nunca dois no mesmo lugar.
  const n = Math.min(sc.lv + 1, Math.max(2, pts.length)), team = []; for (let k = 0; k < n; k++) {
    const m = stage.agent(sc, W.looks.medic(k), { role: k ? 'physio' : 'doctor', seed: 700 + k * 53 + W.week }); if (!m) break; const idle = [[R.box[0] + 1.6, R.aisle + 0.4], [0.6, R.aisle], [2.6, R.aisle], [-1, R.aisle]][k]; m.place(...idle); m.post = null; team.push(m); const lane = R.aisle + [0.25, -0.1, 0.5, -0.35][k];
    const taken = (x, z) => team.some((o) => o !== m && o.post && Math.hypot(o.post[0] - x, o.post[1] - z) < 0.95);
    const care = function* (p, s, now) {
      const doc = k === 0, what = p.doing?.[1], c = s.type === 'table' && s.cared && s.care2 ? s.care2 : s.care, show = s.type === 'seat' && what === 'exam', C = show ? [s.x + 0.9, s.z + 0.35, -1.94] : c; if (taken(C[0], C[1])) { yield 1; return; } s.cared = m; m.post = [C[0], C[1]];
      if (now) m.place(C[0], C[1], C[2]); else { yield* travel(m, { aisle: lane }, { ax: C[0], az: s.type === 'table' ? s.z + 1.35 : lane }, 1.2); if (s.type === 'seat') { yield m.go(C[0] + (show ? 0 : 0.9), lane, 1.2); yield m.go(C[0] + (show ? 0 : 0.9), C[1], 1.2); } } m.close = true; m.fit(C[0], C[1], C[2]); yield 0.45; m.noLook(); let item = null; const f = { fade: 0.6 };
      if (show) { item = th.add(sc, 'xray', { who: m, bone: 7, level: 1, rot: [-0.12, -0.25, 0], at: [-0.02, 0.12, 0.02] }); m.pose('show-sheet', f); } else if (s.type === 'seat' && what === 'wrap') { item = th.add(sc, 'roll', { who: m, bone: 10, level: 1 }); m.pose('wrap', f); } else if (s.type === 'seat') m.pose('examine', { height: 0.58, ...f }); else if (what === 'raise') m.pose('raise-leg', { height: 0.82, ...f }); else m.pose('massage', { height: 0.82, rate: 1, ...f });
      yield m.r(11, 18); if (item) th.drop(item); if (p.spot === s && m.chance(0.75)) { m.pose(doc ? 'doctor-talk' : 'clipboard'); yield m.r(4, 7); if (m.chance(0.5)) yield m.act('thumbs-up'); } m.pose('play'); yield 0.4; m.close = false; yield m.go(C[0] + (s.type === 'table' || show ? 0 : 0.9), s.type === 'table' ? s.z + 1.35 : C[1] - 0.3, 1.1); yield m.go(m.x, lane, 1.1); m.close = false; s.cared = null; m.post = null;
    };
    m.run((function* () {
      const need = () => R.S.filter((s) => s.busy && s.care && !s.cared && s.busy.doing && s.busy.pose && Math.hypot(s.busy.x - s.x, s.busy.z - s.z) < 0.2); { const s = k === 0 ? need().find((q) => q.busy.ph !== 'physio') || need()[0] : need()[0]; if (s) yield* care(s.busy, s, true); }
      while (true) {
        const L = need(), s = L.length && m.chance(0.85) ? m.pick(L) : null; if (s) { yield* care(s.busy, s); continue; }
        const run = k && pts.find((p) => p.trot && !p.buddy); if (run) { run.buddy = m; yield m.go(R.door[0], lane, 1.7); yield m.go(...R.door, 1.9); m.close = true; while (run.trot) { m.go(run.x + 0.75, run.z + 0.7, 2.9); yield 0.15; } m.close = false; run.buddy = null; m.face(run.x, run.z); yield m.act('c-clap'); yield m.go(...R.door, 1.3); yield m.go(R.door[0], lane, 1.3); continue; }
        const q = R.S.find((o) => o.busy && ['band', 'disc', 'step'].includes(o.type) && !taken(o.x + 0.85, lane) && m.chance(0.7)); if (q) { m.post = [q.x + 0.85, lane]; yield m.go(q.x + 0.85, lane, 1.1); m.face(q.x, q.z); m.pose(m.chance(0.5) ? 'timing' : 'coach-talk', { L: 3.2, calm: 0.1, clips: ['c-count', 'c-calm', 'c-ok', 'c-clap', 'c-half-turn'] }); yield m.r(6, 10); yield m.act(m.pick(['thumbs-up', 'c-clap', 'c-ok'])); m.pose('play'); m.post = null; continue; }
        const e = m.r(0, 1), other = team.find((o) => o !== m && !o.close && !o.post && o.st === 'play'); if (e < 0.3) { m.prop('box', { color: '#eef2f3' }); m.pose('carry'); yield m.go(R.box[1] - 1.1, lane, 1); yield 0.8; m.prop('none'); m.pose('play'); } else if (e < 0.55 && other) { m.post = [other.x + 1, lane]; yield m.go(other.x + 1, lane, 1.1); m.face(other.x, other.z); m.pose('doctor-talk'); yield m.r(5, 8); m.pose('play'); m.post = null; } else if (e < 0.8) { const x = R.box[0] + 1.6 + k * 1.1; m.post = [x, lane]; yield m.go(x, lane, 1.1); m.pose('clipboard'); yield m.r(5, 8); m.pose('play'); m.post = null; } else { const t = R.S.find((o) => o.type === 'table' && !o.busy); if (t) { const f = th.add(sc, 'fold', { who: m, hands: 1, color: '#f7f6f1', color2: '#a9dccf' }); wear(m, 'carry-pile'); yield m.go(t.x, t.z + 1.5, 1.1); m.pose('play'); yield m.act('hand-over'); th.drop(f); yield m.go(m.x, lane, 1.1); } else yield 3; }
      }
    })());
  }
}

// ---- Loja ----
export function store(stage, sc, R, W) {
  const th = stage.things, n = Math.round(clamp(2 + Math.log10(Math.max(10, W.fans)) * 1.3 * (0.55 + W.mood / 130) + sc.lv - 1 + (W.big ? 2 : 0), 2, [0, 6, 9, 12][sc.lv])), Q = []; sc.queue = Q; sc.n = n; const till = R.S.find((s) => s.type === 'till'), glass = R.S.find((s) => s.type === 'mirror'), c = stage.agent(sc, W.looks.clerk(0), { role: 'clerk', seed: 21 + W.week }); if (c && till) { c.place(till.x, till.z, 0); c.close = true; }
  const spot = (i) => [R.till[0] - i * 0.16, R.till[1] + i * 0.9], hold = (p, name, o) => { if (p.item) th.drop(p.item); p.item = name ? th.add(sc, name, { who: p, ...o }) : null; }, SHIRT = { hands: 1, at: [0, -0.06, 0.04], rot: [0, PI, 0] };
  for (let k = 0; k < n; k++) {
    const p = stage.agent(sc, W.looks.fan(k), { role: 'fan', seed: 800 + k * 61 + W.week }); if (!p) break; const B = () => { const f = free(R, 'browse'); return f.length ? claim(p, p.pick(f)) : null; }; let s = k < Math.min(3, Math.ceil(n * 0.35)) ? null : k === 3 && glass && !glass.busy ? claim(p, glass) : B();
    if (s && s === glass) { p.place(s.x, s.z, s.f); p.close = true; p.pose('mirror'); hold(p, 'shirt', SHIRT); } else if (s) { p.place(s.x, s.z, s.f); p.close = true; p.pose('browse'); } else if (k < 3) { Q.push(p); p.place(...spot(Q.length - 1), PI); p.pose('queue-wait'); hold(p, 'fold', { hands: 1 }); } else p.place(p.r(R.box[0] + 1, R.box[1] - 1), R.aisle);
    p.run((function* () {
      let bag = false; const away = function* () { p.pose('play'); yield 0.3; if (p.close && s) { p.fit(s.ax, s.az, p.a.f); yield 0.45; } p.close = false; if (s) s.busy = null; s = null; p.spot = null; };
      while (true) {
        if (!Q.includes(p)) {
          for (let i = 0; i < 1 + (p.rand() * 2.4 | 0); i++) {
            if (!s) s = B(); if (!s) { p.pose('queue-wait', { L: 3.5 }); yield p.r(3, 6); continue; } if (!p.close) { yield* travel(p, R, s, 1.1); p.close = true; p.fit(s.x, s.z, s.f); yield 0.5; if (s !== glass) p.pose('browse'); } if (s !== glass) yield p.r(6, 13);
            // Gostou: leva a camisa até o espelho e confere o caimento.
            if (s !== glass && glass && !glass.busy && p.chance(0.55)) { yield* away(); s = claim(p, glass); hold(p, 'fold', { hands: 1 }); wear(p, 'carry-pile'); yield* travel(p, R, s, 1.1); p.close = true; p.fit(s.x, s.z, s.f); yield 0.5; hold(p, 'shirt', SHIRT); p.pose('mirror'); }
            if (s === glass) { yield p.r(9, 16); hold(p, 'fold', { hands: 1 }); p.pose('play'); yield p.act(p.pick(['t-shrug', 'thumbs-up', 'thumbs-up', 't-laugh'])); hold(p, null); } yield* away();
            const m = p.chance(0.3) ? sc.people.find((o) => o !== p && o.role === 'fan' && !o.close && !Q.includes(o) && o.dist(p.x, p.z) < 5) : null; if (m) { yield p.go(m.x + 0.9, m.z, 1.1); p.face(m.x, m.z); p.pose('banter', { L: 3.4 }); yield p.r(4, 7); p.pose('play'); }
          }
          if (p.chance(0.75) && Q.length < 5) { Q.push(p); hold(p, 'fold', { hands: 1 }); wear(p, 'carry-pile'); }
        }
        if (Q.includes(p)) {
          yield p.go(p.x, R.aisle, 1.1); let i = -1; while (true) { const j = Q.indexOf(p); if (j !== i) { i = j; if (p.st !== 'play') p.pose('play'); yield p.go(...spot(i), 1); p.face(R.till[0], R.till[1] - 2); hold(p, null); p.pose('queue-wait', { L: 4 }); if (i === 0) { if (c) { c.face(p.x, p.z); c.pose('talk'); } p.pose('banter', { L: 3 }); yield p.r(2.5, 4); p.pose('play'); hold(p, 'ticket', { bone: 10, color: '#8fd0a6', color2: '#5aa552' }); yield p.act('pay', { toward: p.to(R.till[0], R.till[1] - 2) }) * 0.7; hold(p, null); stage.cue('store', 'till', 2); if (c) { c.pose('play'); c.act('thumbs-up'); } yield 1.4; break; } } yield 0.5; } Q.shift(); bag = true; p.pose('play'); p.prop('bag', { color: W.c1, color2: W.c2 }); yield 0.6;
        }
        yield p.go(p.x - 1, R.aisle, 1.2); yield p.go(R.door[0], R.aisle, 1.2); yield p.go(...R.door, 1.2); yield p.go(R.door[0] + p.r(-3, 3), R.door[1] + 1.6, 1.2); if (bag && p.chance(0.5)) yield p.act(p.pick(['fist', 'kiss-badge', 'thumbs-up'])); p.show(false); yield p.r(3, 9); p.prop('none'); bag = false; p.show(true); yield p.go(...R.door, 1.2); yield p.go(R.door[0], R.aisle, 1.2);
      }
    })());
  }
  // Atendente: dobra camisa quando não tem fila.
  if (c && till) c.run((function* () { while (true) { yield c.r(3, 6); if (!Q.length) { const f = th.add(sc, 'fold', { who: c, hands: 1 }); c.pose('carry-pile'); yield 3; yield c.act('hand-over'); th.drop(f); c.pose('clipboard'); yield 4; } } })());
}

// ---- Sede ----
export function office(stage, sc, R, W) {
  const th = stage.things, L = [], sp = R.S.find((s) => s.type === 'speak'), n = Math.min(free(R, 'meet').length, [0, 3, 5, 5][sc.lv]); for (let k = 0; k < n; k++) { const p = stage.agent(sc, W.looks.suit(k), { role: 'staff', seed: 900 + k * 41 + W.week }); if (!p) break; { const f = free(R, 'meet'); seatNow(p, f[(k * 2) % f.length]); } p.pose('sit-meet', { height: 0.41 }); p.a.sw = 1; L.push(p); p.run((function* () { while (true) { yield p.r(2, 6); const q = p.chance(0.75) && S ? S : p.pick(L); if (q !== p) p.face(q.x, q.z); if (p.chance(0.12)) yield p.act(p.pick(['thumbs-up', 'clap'])); } })()); }
  const S = stage.agent(sc, W.looks.suit(7), { role: 'speaker', seed: 33 + W.week }); if (S) { S.place(sp.x, sp.z, 0); S.run((function* () { while (true) { S.pose('coach-talk', { L: 3.4, calm: 0.05, clips: ['c-point', 'c-close', 'c-count', 'c-ok', 'c-calm', 't-tell'] }); S.face(R.meet[0] + S.r(-1, 1), R.meet[1]); yield S.r(7, 12); S.pose('play'); yield S.go(R.board[0] + 0.35, R.board[1] + 0.78, 1); S.close = true; S.fit(R.board[0] + 0.35, R.board[1] + 0.72, PI); yield 0.5; S.pose('draw-board'); yield S.r(6, 10); S.pose('play'); S.close = false; yield S.go(sp.x, sp.z, 1); } })()); }
  const d = R.S.find((s) => s.type === 'desk'), visit = R.S.find((s) => s.type === 'visit'), busyPress = sc.conf && sc.lv === 1, b = busyPress ? null : stage.agent(sc, W.looks.suit(9), { role: 'boss', seed: 44 + W.week }); // na sede pequena, a coletiva é na mesa dele
  const phone = b ? th.add(sc, 'handset', { who: b, bone: 10, at: [0, -0.01, 0.03], fn: (t) => { t.on = stage.actors.a[b.i].st === 'desk-phone'; } }) : null; void phone;
  const star = !busyPress && W.newcomer && b ? stage.agent(sc, { outfit: 'casual', shirt: '#f3f4f2', shorts: '#27313b', pants: true, cap: false, belly: 1, skin: W.looks.player(W.newcomer).skin, hair: W.looks.player(W.newcomer).hair }, { id: W.newcomer.id, name: W.nick(W.newcomer), role: 'star', seed: 57 + W.week }) : null;
  // Patrocinador na sede: quem visita é da marca que está na mesa (proposta de verdade) e sai com aperto de mão e camisa.
  const brand = !star && !busyPress && b && W.agenda?.brand, guest = brand ? stage.agent(sc, { ...W.looks.suit(6), shirt: brand.colors?.primary || '#2e3a46' }, { name: '', role: 'sponsor', seed: 61 + W.week }) : null; if (guest) sc.deal = brand.name;
  if (b) { seatNow(b, d); b.pose(star || guest ? 'sit-visit' : 'desk-phone', { height: 0.41 }); b.a.sw = 1; }
  if (star || guest) signing(stage, sc, R, W, { boss: b, star: star || guest, desk: d, seat: visit });
  else if (b) b.run((function* () {
    while (true) {
      b.pose(b.chance(0.6) ? 'desk-phone' : 'desk-type', { height: 0.41, fade: 0.6 }); yield b.r(11, 20); b.pose('desk-sign', { height: 0.41, fade: 0.6 }); const pen = th.add(sc, 'pen', { who: b, bone: 10, rot: [0.5, 0, 0], at: [0, -0.02, 0.03] }), paper = th.add(sc, 'notebook', { x: d.x, y: 0.745, z: d.z + 0.46 * 1.055 }); yield b.r(7, 10); th.drop(pen); th.drop(paper);
      if (sc.lv > 1 && b.chance(0.3)) { yield* dismount(b, d); yield b.go(d.ax, R.aisle, 1.1); yield b.go(R.meet[0] + 1.8, R.aisle, 1.1); b.face(...R.meet); b.pose('coach-talk', { clips: ['c-ok', 'c-no', 'c-point', 'c-calm'] }); yield b.r(8, 12); b.pose('play'); yield b.go(d.ax, R.aisle, 1.1); yield b.go(d.ax, d.az, 1.1); claim(b, d); yield* mount(b, d); }
    }
  })());
  const extra = [...(busyPress || star || guest ? [] : free(R, 'visit')), ...free(R, 'work')]; extra.slice(0, sc.lv === 1 ? 1 : 3).forEach((s, k) => { const p = stage.agent(sc, W.looks.suit(12 + k), { seed: 60 + k * 17 }); if (!p) return; seatNow(p, s); p.pose(s.type === 'visit' ? 'sit-visit' : 'desk-type', { height: 0.41 }); p.a.sw = 1; });
  // Alguém do clube com café na mão, para lá e para cá.
  if (sc.lv > 1) { const w = stage.agent(sc, W.looks.suit(18), { role: 'aide', seed: 66 + W.week }); const far = star || guest ? d.x - 5 : 2.4; if (w) { w.place(star || guest ? -4 : -1.2, R.aisle); w.run((function* () { while (true) { const cup = th.add(sc, 'cup', { who: w, bone: 10, rot: [H, 0, 0] }); wear(w, 'coffee', { L: 3.6 }); yield w.go(w.r(R.box[0] + 2, far), R.aisle + w.r(-0.2, 0.2), 0.9); w.face(...R.meet); yield w.r(5, 9); th.drop(cup); w.pose('play'); const f = th.add(sc, 'sheet', { who: w, bone: 7, level: 1, rot: [-0.7, 0, 0], at: [-0.08, 0.04, 0.03] }); wear(w, 'reading'); yield w.go(w.r(R.box[0] + 2, far), R.aisle, 0.8); yield w.r(5, 8); th.drop(f); w.pose('play'); } })()); } }
  // Troféu lustrado por quem cuida da sala.
  const t = R.S.find((s) => s.type === 'trophy'); if (t) { const p = stage.agent(sc, W.looks.keeperMan(1), { role: 'polisher', seed: 71 }); if (p) { p.place(t.ax, t.az, PI); p.run((function* () { while (true) { const cup = th.add(sc, 'trophy', { who: p, bone: 7, level: 1, at: [-0.05, 0.13, 0.05], s: 0.85 }), rag = th.add(sc, 'cloth', { who: p, bone: 10, level: 1 }); p.pose('polish'); p.fit(t.ax, t.az, PI + 1.9); yield p.r(14, 24); th.drop(cup); th.drop(rag); p.pose('play'); p.fit(t.ax, t.az, PI); yield 0.5; yield p.act('hang-up') * 0.7; yield p.act(p.pick(['thumbs-up', 'kiss-badge', 'c-ok'])); yield 1; } })()); } }
}
/** Reforço novo: assina o contrato, aperto de mão, camisa na frente do peito e foto. Depois recomeça a conversa. */
function signing(stage, sc, R, W, { boss, star, desk, seat }) {
  const th = stage.things, z0 = R.aisle + 0.1, sx = desk.x - 1.9, cam = stage.agent(sc, W.looks.suit(14), { role: 'photo', seed: 58 }); if (star.name) sc.star = star.name; if (cam) { cam.place(sx - 1.4, z0 + 0.7, 2.05); cam.close = true; }
  const lens = cam ? th.add(sc, 'camera', { who: cam, hands: 1, at: [0, 0, 0.03] }) : null; void lens;
  if (seat) { seatNow(star, seat); star.pose('sit-visit', { height: 0.41 }); star.a.sw = 1; } else star.place(desk.x - 0.4, desk.z + 1.6, PI);
  stage.task(sc, function* () {
    while (true) {
      sc.act = 'contrato'; star.pose('sit-visit', { height: 0.41, fade: 0.6 }); boss.pose('sit-visit', { height: 0.41, fade: 0.6 }); yield 5; const paper = th.add(sc, 'notebook', { x: star.x, y: 0.745, z: star.z - 0.44 * 1.055 }), pen = th.add(sc, 'pen', { who: star, bone: 10, rot: [0.5, 0, 0], at: [0, -0.02, 0.03] }); star.pose('desk-sign', { height: 0.41, loop: 0, fade: 0.6 }); yield 7.5; th.drop(pen); boss.act('clap'); yield 1.6; th.drop(paper);
      star.pose('play'); yield 0.4; if (seat) { star.fit(seat.ax - 0.55, seat.az, star.a.f); yield 0.5; } star.close = false; if (seat) seat.busy = null; boss.run((function* () { yield* dismount(boss, desk); yield boss.go(desk.ax, R.aisle, 1.2); yield boss.go(sx + 0.5, z0, 1.2); })()); star.run((function* () { yield star.go(star.x, R.aisle, 1.2); yield star.go(sx - 0.5, z0, 1.2); })()); let t = 0; while (t < 9 && (boss.gen || star.gen)) { t += 0.3; yield 0.3; }
      sc.act = 'aperto de mão'; boss.close = star.close = true; star.fit(sx - 0.47, z0, H); boss.fit(sx + 0.47, z0, -H); yield 0.6; star.pose('handshake', { gap: 0.94, cam: -34 }); boss.pose('handshake', { gap: 0.94, cam: 34 }); if (cam) { yield 1.6; cam.act('snap'); yield 1.5; stage.cue('office', 'flash', 1); yield 1.6; } else yield 4; star.pose('play'); boss.pose('play'); yield 0.4;
      // Apresentação: a camisa sai dobrada, abre no peito e a turma aplaude.
      sc.act = 'apresentação'; star.fit(sx - 0.34, z0, 0); boss.fit(sx + 0.62, z0, -0.15); yield 0.5; const sh = th.add(sc, 'fold', { who: star, hands: 1 }); star.act('receive'); yield 1.4; th.drop(sh); const open = th.add(sc, 'shirt', { who: star, hands: 1, at: [0, -0.02, 0.05] }); star.pose('hold-shirt'); boss.pose('banter', { clips: ['c-ok', 't-laugh', 'c-clap'], L: 3 }); for (let i = 0; i < 3; i++) { if (cam) { cam.act('snap'); yield 1.5; stage.cue('office', 'flash', 1); yield 2.2; } else yield 3; if (i === 1) star.pose('hold-shirt', { up: 1 }); } for (const p of sc.people) if (p.role === 'staff' && p.chance(0.8)) p.act('clap'); yield 2.4; th.drop(open); star.pose('play'); yield star.act(star.name ? 'kiss-badge' : 'thumbs-up'); boss.pose('play');
      star.close = boss.close = false; boss.run((function* () { yield boss.go(desk.ax, R.aisle, 1.1); yield boss.go(desk.ax, desk.az, 1.1); claim(boss, desk); yield* mount(boss, desk); boss.pose('desk-phone', { height: 0.41, fade: 0.6 }); })()); if (seat) star.run((function* () { claim(star, seat); yield star.go(seat.ax, R.aisle, 1.1); yield* mount(star, seat); star.pose('sit-visit', { height: 0.41, fade: 0.5 }); })()); yield 22;
    }
  }, 59);
}

// ---- Categorias de base: a sala de aula, o alojamento e o refeitório ----
export function academy(stage, sc, R, W) {
  const th = stage.things, P = free(R, 'pupil'), n = sc.lite ? 3 : [0, 4, 5, 6][sc.lv], tch = R.S.find((s) => s.type === 'teach'), kid = (k, seed) => stage.agent(sc, W.looks.kid(k), { seed: seed + W.week, role: 'kid' });
  for (let k = 0; k < n; k++) { const p = kid(k + 20, 1000 + k * 31); if (!p) return; seatNow(p, P[k]); p.pose('study', { height: 0.3 }); p.a.sw = 1; th.add(sc, 'pencil', { who: p, bone: 10, rot: [0.6, 0, 0], at: [0, -0.02, 0.02], fn: (t) => { t.on = (p.a.st2 || 0) > 0.2; } }); p.run((function* () { while (true) { yield p.r(2, 6); if (p.chance(0.6)) p.face(tch.x, tch.z); else p.face(p.x + p.r(-2, 2), p.z - 1); } })()); }
  const t = stage.agent(sc, W.looks.staff(3), { seed: 1200 + W.week, role: 'teacher' }); if (t) { t.place(tch.x, tch.z, 0); t.run((function* () { while (true) { t.pose('coach-talk', { L: 3.4, calm: 0.05, clips: ['c-count', 'c-think', 'c-close', 'c-ok', 'c-calm', 't-tell'] }); t.face(tch.x - 1.4 + t.r(-1, 1), tch.z + 3); yield t.r(7, 12); t.pose('play'); yield t.go(tch.x - 0.9, tch.z - 0.02, 0.9); t.close = true; t.fit(tch.x - 0.9, tch.z - 0.06, PI); yield 0.5; t.pose('draw-board'); yield t.r(5, 9); t.pose('play'); t.close = false; yield t.act(t.pick(['clap', 'thumbs-up', 'c-ok'])); yield t.go(tch.x, tch.z, 0.9); } })()); }
  // Beliche: um lê deitado, outro balança as pernas na beirada, outro dorme.
  free(R, 'bed').slice(0, sc.lv).forEach((s, k) => { const p = kid(40 + k, 1300 + k); if (!p) return; const m = (k + W.week) % 3; if (m === 1) { claim(p, s); p.place(s.x + 0.18, s.z + 0.35, H); p.close = true; p.pose('bunk-legs', { height: 1.48 }); p.a.sw = 1; } else { seatNow(p, s); if (!m) { p.pose('bunk-read', { height: 1.48 }); p.a.sw = 1; th.add(sc, 'book', { who: p, hands: 1, rot: [-2.2, 0, 0], color: '#c9554a' }); } } });
  // Refeitório: pega a bandeja no balcão, procura lugar, come e volta.
  const E = R.S.filter((s) => s.type === 'eat'), srv = R.S.find((s) => s.type === 'serve'); if (!E.length) return; const cook = srv ? stage.agent(sc, { outfit: 'casual', shirt: '#f6f6f2', shorts: '#e9e6dd', pants: true, cap: '#ffffff', skin: '#8d5836', hair: '#17110e' }, { role: 'cook', seed: 1400 }) : null; if (cook) { cook.place(srv.x, srv.z, srv.f); cook.close = true; cook.pose('serve'); }
  const eaters = sc.lite ? 1 : Math.min(E.length - 1, sc.lv + 1), tray = (s) => { const q = th.add(sc, 'tray', { x: s.x + Math.sin(s.f) * 0.5, z: s.z + Math.cos(s.f) * 0.5, y: 0.745, f: s.f }); return q; };
  for (let k = 0; k < eaters; k++) {
    const p = kid(60 + k, 1500 + k * 19); if (!p) break; const s0 = E.find((e, i) => !e.busy && i >= (k * 2) % E.length) || E.find((e) => !e.busy); if (!s0) break; seatNow(p, s0); p.pose('eat', { height: 0.41 }); p.a.sw = 1; p.dish = tray(s0); th.add(sc, 'fork', { who: p, bone: 10, rot: [H + 0.4, 0, 0], at: [0, 0, 0.02], fn: (q) => { q.on = p.a.st === 'eat'; } });
    p.run((function* () { while (true) { yield p.r(22, 44) * (k ? 1 : 0.5); const s = p.spot; th.drop(p.dish); p.pose('play'); yield 0.4; const f = th.add(sc, 'tray', { who: p, hands: 1, at: [0, 0.03, 0] }); p.fit(s.ax, s.az, s.f); yield 0.5; p.close = false; s.busy = null; p.spot = null; wear(p, 'tray-walk'); yield p.go(s.ax, R.aisle, 0.95); if (srv) { const qx = srv.x + (srv.ax > srv.x ? 0.4 : -0.4); yield p.go(srv.ax, R.aisle, 0.95); yield p.go(srv.ax, srv.z + 1.45, 0.95); yield p.go(qx, srv.z + 1.4, 0.9); p.face(srv.x, srv.z); yield p.r(3, 5); p.pose('play'); yield p.act('thumbs-up'); wear(p, 'tray-walk'); yield p.go(srv.ax, srv.z + 1.45, 0.95); yield p.go(srv.ax, R.aisle, 0.95); } const nx = p.pick(E.filter((e) => !e.busy)) || s; claim(p, nx); yield p.go(nx.ax, R.aisle, 0.95); yield p.go(nx.ax, nx.az, 0.9); p.close = true; p.fit(nx.x, nx.z, nx.f); yield 0.5; th.drop(f); p.dish = tray(nx); p.pose('eat', { height: 0.41, fade: 0.6 }); } })());
  }
}
