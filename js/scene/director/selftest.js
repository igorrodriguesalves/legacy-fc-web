// Verificação automática do núcleo, sem desenho: roda no node e no dev/diretor.html.
import { Director } from './director.js';
import { StubActors } from './stub.js';
import { GX, BZ, REAL, REF, COUNT, VMAX, hyp } from './const.js';

export const KINDS = {
  goal: ['area-finish', 'header', 'long-shot', 'rebound', 'round-keeper', 'counter', 'cross-volley', 'free-kick', 'penalty'], save: ['power-shot', 'header', 'one-on-one', 'placed-corner', 'lob', 'penalty'],
  miss: ['mishit-wide', 'long-shot-wide', 'post', 'header-over', 'blocked', 'side-net', 'over', 'penalty-over', 'penalty-post', 'goal-off:offside', 'goal-off:var'], foul: ['late', 'shirt-pull', 'tactical', 'midfield-clash', 'niggly'],
  yellow: ['slide', 'dissent', 'hard-foul', 'tactical'], red: ['studs-up', 'dissent', 'second-yellow'], injury: ['muscle', 'ankle', 'clash'], kickoff: [null], halftime: [null], fulltime: [null],
};
export function makeTest(seed = 1, actors = new StubActors({ count: COUNT })) {
  const cues = [], D = new Director({ actors, seed, emit: (c) => cues.push({ ...c, t: D.t }) }); D.setOpponent(1, 'x' + seed); return { D, cues, actors };
}
/** Fiscal: chamado a cada passo, acumula violações. */
export function watcher(D) {
  const W = { vmax: 0, bmax: 0, fast: 0, outside: 0, gkOut: 0, overlap: 0, steps: 0, notes: [] }, prev = D.P.map(() => null); let pb = null;
  W.reset = () => { prev.fill(null); pb = null; };
  let cut = D.cam.cut;
  W.check = (dt) => {
    if (D.cam.cut !== cut) { cut = D.cam.cut; W.reset(); W.cuts = (W.cuts || 0) + 1; }   // corte seco (proporção real): gente reposicionada não é gente correndo
    W.steps++; for (const p of D.P) { if (p.out && !p.leaving) { prev[p.i] = null; continue; } const g = D.actors.get(p.i), q = prev[p.i]; if (q) { const v = hyp(g.x - q[0], g.z - q[1]) / dt; const slide = D.lowT?.[p.i] > D.t; if (slide) W.slideV = Math.max(W.slideV || 0, v); else W.vmax = Math.max(W.vmax, v); if (v > (slide ? (REAL ? 12.3 : 9.5) : VMAX + 0.05)) { W.fast++; if (W.notes.length < 12) W.notes.push(`v ${v.toFixed(1)} ator ${p.i} ${D.lastPlay} t${D.t.toFixed(1)}`); } } prev[p.i] = [g.x, g.z];
      if (p.i < 22 && !p.leaving && (Math.abs(g.x) > GX + 1 || Math.abs(g.z) > BZ + 1.2) && D.scene === 'play') { W.outside++; if (W.notes.length < 60 && W.outside % 12 === 1) W.notes.push(`fora ator ${p.i} (${g.x.toFixed(1)},${g.z.toFixed(1)}) ${D.play ? D.lastPlay : 'corrido'} t${D.t.toFixed(1)}`); }
      if (p.gk && !p.out && D.scene === 'play' && !(D.play && D.play.hero === p) && (Math.abs(g.x) < 11 || Math.abs(g.z) > 6.2)) W.gkOut++; }
    for (let i = 0; i < REF; i++) for (let j = i + 1; j <= REF; j++) { const a = D.P[i], b = D.P[j]; if (a.out || b.out || a.leaving || b.leaving) continue; if (D.scene === 'play' && hyp(a.x - b.x, a.z - b.z) < 0.42) W.overlap++; }
    const B = D.ball; if (pb) { const v = Math.sqrt((B.x - pb[0]) ** 2 + (B.y - pb[1]) ** 2 + (B.z - pb[2]) ** 2) / dt; if (v > W.bmax) { W.bmax = v; W.bnote = `${v.toFixed(0)} ${D.lastPlay} t${D.t.toFixed(1)} own${B.owner?.i} rs${D.restart?.type}`; } } pb = [B.x, B.y, B.z];
  };
  return W;
}
/** Roda um lance até o fim e confere o desfecho. */
export function runPlay(T, W, type, kind, sideName, hero = null, dt = 1 / 30, text = '') {
  const { D, cues } = T, n = cues.length, t0 = D.t; let done = false; D.start({ type, kind, side: sideName, minute: type === 'kickoff' ? 0 : 30, score: [1, 0], text }, hero, () => { done = true; }); const cross = D.ball.cross; const t = sideName === 'away' ? 1 : 0;
  let nGoal = 0, wrong = 0; while (!done && D.t - t0 < 30) { D.step(dt); W?.check(dt); } for (const c of cross) if (c.goal) { nGoal++; if (c.s !== D.dir(t)) wrong++; }
  const L = cues.slice(n), goalCue = L.find((c) => c.type === 'goal'), errs = []; if (!done) errs.push('não terminou');
  if (type === 'goal' && (nGoal !== 1 || wrong || !goalCue)) errs.push(`gol: cruzou ${nGoal}, errado ${wrong}`); if (type !== 'goal' && nGoal && !/^goal-off/.test(kind || '')) errs.push('entrou sem ser gol'); if (type === 'save' && !L.some((c) => c.type === 'save')) errs.push('sem defesa'); if (/post/.test(kind || '') && !L.some((c) => c.type === 'post')) errs.push('sem trave'); if ((type === 'yellow' || type === 'red') && !L.some((c) => c.type === 'card' && c.color === type)) errs.push('sem cartão'); if (type === 'miss' && L.some((c) => c.type === 'save')) errs.push('defesa em erro');
  return { type, kind, side: sideName, dur: +(D.t - t0).toFixed(2), toGoal: goalCue ? +(goalCue.t - t0).toFixed(2) : null, errs };
}
export function runAll({ seeds = 3, live = 600, dt = 1 / 30, make = makeTest } = {}) {
  const out = { plays: 0, errors: [], dur: {}, live: [], slow: [] };
  for (let s = 1; s <= seeds; s++) {
    const T = make(s), { D } = T, W = watcher(D); D.want = s % 2 ? [0.62, 0.38] : [0.45, 0.55]; D.begin(1); const n = Math.round(live / dt); let dead = 0, passes = 0; const c0 = T.cues.length; for (let k = 0; k < n; k++) { D.step(dt); W.check(dt); if (D.restart) dead += dt; } for (const c of T.cues.slice(c0)) if (c.type === 'kick') passes++;
    out.live.push({ seed: s, share: D.info().share, want: D.want[0], dead: +(dead / live).toFixed(2), passesPerMin: Math.round(passes / live * 60), vmax: +W.vmax.toFixed(2), bmax: W.bnote, fast: W.fast, outside: W.outside, gkOut: W.gkOut, overlapPct: +(W.overlap / W.steps).toFixed(3), notes: W.notes, tackles: T.cues.filter((c) => c.type === 'tackle').length });
    const X = watcher(D); for (const half of [1, 2]) for (const sd of ['home', 'away']) for (const type in KINDS) for (const kind of KINDS[type]) {
      if (type === 'kickoff' || type === 'halftime' || type === 'fulltime') continue; if (D.half !== half || D.sides.some((L) => L.filter((p) => !p.out).length < 9)) { for (const p of D.P) if (p.i < 22) p.out = false; D.begin(half); X.reset(); for (let k = 0; k < 120; k++) D.step(dt); X.reset(); }
      const r = runPlay(T, X, type, kind, sd, null, dt); out.plays++; const K = `${type}/${kind}`; const v = r.toGoal ?? r.dur; (out.dur[K] ||= []).push(v); if (r.errs.length) out.errors.push(`s${s} h${half} ${sd} ${K}: ${r.errs}`); if (v > 9.5) out.slow.push(`${K} ${v}`); const g = Math.round((0.6 + D.rand() * 1.4) / dt); for (let k = 0; k < g; k++) { D.step(dt); X.check(dt); }
    }
    Object.assign(out.live.at(-1), { playVmax: +X.vmax.toFixed(2), slideVmax: +(X.slideV || 0).toFixed(2), playFast: X.fast, playOutside: X.outside, playGkOut: X.gkOut, playOverlap: +(X.overlap / X.steps).toFixed(3), playBall: X.bnote, playNotes: X.notes });
  }
  for (const k in out.dur) { const a = out.dur[k].sort((x, y) => x - y); out.dur[k] = `${a[0]}–${a.at(-1)} med ${a[a.length >> 1]}`; } return out;
}
/** Cenas de corte sem desenho: toda cena termina, ninguém salta fora de um corte, pular funciona a qualquer momento e o jogo volta a andar. */
export async function runScenes({ seeds = 2, dt = 1 / 30 } = {}) {
  const { Cuts } = await import('../cutscenes.js'), out = { scenes: 0, errors: [], dur: {} }, PL = { goal: 'area-finish', /* os gols que passam por dentro do campo são conferidos em runKeys */ card: 'slide', injury: 'ankle', entrance: null, halftime: null }, EV = { goal: 'goal', card: 'yellow', red: 'red', injury: 'injury', entrance: 'kickoff', halftime: 'halftime' };
  const names = ['entrance', 'goal', 'goal:fence', 'goal:pile', 'goal:knees', 'goal:airplane', 'goal:badge', 'goal:dance', 'goal:bench', 'substitution', 'crowd', 'crowd:mosaic', 'crowd:protest', 'card', 'red', 'injury', 'halftime', 'fulltime:W', 'fulltime:D', 'fulltime:L', 'fulltime:P', 'var:goal-off', 'var:penalty', 'var:red', 'var:confirmed', 'trouble:brawl', 'trouble:objects', 'trouble:invasion', 'trouble:flares', 'goal-off:offside', 'goal-off:var', 'interview:1', 'interview:-1', 'conference:0', 'conference:-1'];
  for (let s = 1; s <= seeds; s++) for (const pace of [1, 2, 4]) for (const level of [0, 2, 5]) for (const full of names) for (const cutAt of s === 1 ? [0] : [0.3, 1.7, 3.6]) {
    const [name, v] = full.split(':'), T = makeTest(s * 7 + level), { D, cues } = T, C = new Cuts(D, { pace, level, board: () => (level < 3 ? { x: 15, y: 4, z: -14, ry: 0 } : null) }), id = `${full} ${pace}x n${level} s${s}${cutAt ? ` pulo ${cutAt}` : ''}`; D.begin(1); for (let k = 0; k < 90; k++) D.step(dt); let done = false; const side = s % 2 ? 'home' : 'away';
    if (EV[name]) D.start({ type: EV[name], kind: name === 'red' ? 'studs-up' : PL[name], side, minute: name === 'entrance' ? 0 : 30, score: name === 'goal' && !v ? [1, 0] : [2, 1], text: '', style: v }, null, () => { done = true; });
    else { const p = D.sides[0][6], X = name === 'interview' || name === 'conference' ? { mood: +v, moment: 'post' } : name === 'var' ? { decision: v, side } : name === 'trouble' ? { kind: v, side } : name === 'goal-off' ? { reason: v, side } : name === 'crowd' ? { kind: v, side } : name === 'substitution' ? { inn: p, outp: null, in: { id: 'b', number: 12, name: 'B' }, out: { id: 'a', number: 6, name: 'A' } } : { result: v === 'P' ? 'W' : v, party: v === 'P' }; if (name === 'substitution') { D.replace(p, 'b'); X.outp = D.P[25]; X.outp.exit = null; } if (!C.want(name)) continue; if (name === 'fulltime') D.over = 'fulltime'; D.suspend(); D.run(C.run(name, X), () => { done = true; if (!D.over) { D.settle(); D.resume(); } }); }
    let prev = null, shot = null, t = 0, seen = 0, off = -1, sk = false; while (!done && t < 45) { const was = D.cam.shot, wasCut = D.cam.cut; D.step(dt); t += dt; const c = C.cur; if (c && !seen) seen = t; if (seen && !c && off < 0) off = t; if (c && cutAt && !sk && t - seen > cutAt) { sk = true; C.skip(); }
      const cut = D.cam.shot !== was || D.cam.cut !== wasCut || (!c && !!prev?.on); if (c && prev && !cut) for (const p of D.P) { if ((p.out && !p.leaving) || p.i >= 36) continue; const q = prev.a[p.i], g = D.actors.get(p.i); if (q && g.active && hyp(g.x - q[0], g.z - q[1]) > 0.42) { out.errors.push(`${id}: ator ${p.i} saltou ${hyp(g.x - q[0], g.z - q[1]).toFixed(1)} em ${(t - seen).toFixed(2)} (${D.cam.shot?.kind})`); break; } }
      prev = { on: !!c, a: D.P.map((p) => { const g = D.actors.get(p.i); return (p.out && !p.leaving) || !g.active ? null : [g.x, g.z]; }) }; shot = D.cam.shot; }
    out.scenes++; const on = cues.filter((c) => c.type === 'cutscene'); if (!done) out.errors.push(`${id}: não terminou`); if (pace < 4 || name === 'goal') { if (on.length !== 2 || on[0].on !== true || on[1].on !== false) out.errors.push(`${id}: cues ${on.map((c) => c.name + c.on)}`); else if (!cutAt) (out.dur[`${full} ${pace}x`] ||= []).push(+((off < 0 ? t : off) - seen).toFixed(1)); }
    if (shot) out.errors.push(`${id}: plano preso`); if (!D.over) { let own = false; for (let k = 0; k < 15 / dt && !own; k++) { D.step(dt); own = !!D.ball.owner && D.ball.owner.t < 2 && !D.restart; } if (!own) out.errors.push(`${id}: o jogo não voltou`); } if (D.P.some((p) => p.i >= 30 && !p.out)) out.errors.push(`${id}: figurante esquecido`);
  }
  for (const k in out.dur) { const a = out.dur[k]; out.dur[k] = `${Math.min(...a)}–${Math.max(...a)}`; } return out;
}
/** Lances decisivos (keyplays.js): resultado certo, sem salto fora de um corte, pular em qualquer instante, e o jogo volta a andar. */
export async function runKeys({ seeds = 3, dt = 1 / 30, only = null } = {}) {
  const { Cuts } = await import('../cutscenes.js'), out = { plays: 0, errors: [], dur: {}, live: {} }, L = [['goal', 'penalty'], ['goal', 'penalty', 'GOL! Fulano cobra o pênalti com força, no meio do gol.'], ['save', 'penalty'], ['miss', 'penalty-over'], ['miss', 'penalty-post'], ['goal', 'free-kick'], ['goal', 'header'], ['goal', 'cross-volley'], ['save', 'header'], ['save', 'power-shot'], ['save', 'power-shot', 'Bomba de Fulano, e Beltrano defende em dois tempos.'], ['goal', 'header', 'GOL de cabeça depois do escanteio!'], ['goal', 'cross-volley', 'GOL! Fulano completa de primeira.'], ['save', 'one-on-one'], ['save', 'placed-corner'], ['save', 'lob']];
  for (let s = 1; s <= seeds; s++) for (const pace of [1, 2, 4]) for (const calm of [false, true]) for (const half of [1, 2]) for (const [type, kind, text = ''] of L) for (const cutAt of s === 1 ? [0] : [0, 0.4, 2.1, 3.6, 5]) {
    if (only && !`${type}/${kind}`.includes(only)) continue; const T = makeTest(s * 13 + half), { D, cues } = T, C = new Cuts(D, { pace, reduced: calm, level: 2, aspect: s % 2 ? 0.75 : 1.4 }), sd = s % 2 ? 'home' : 'away', id = `${type}/${kind} ${pace}x${calm ? ' calmo' : ''} t${half} s${s}${cutAt ? ` pulo ${cutAt}` : ''}`; D.keyLog = []; D.begin(half); for (let k = 0; k < 90; k++) D.step(dt);
    let done = false, t = 0, on = -1, off = -1, sk = false, prev = null, was = null, wasCut = D.cam.cut; D.start({ type, kind, side: sd, minute: 89, score: type === 'goal' ? [1, 1] : [1, 0], text }, null, () => { done = true; }); const cross = D.ball.cross;
    while (!done && t < 60) {
      const step = dt * D.slow; D.step(step); t += dt; const c = C.cur?.name === 'lance' ? C.cur : null; if (c && on < 0) on = t; if (on >= 0 && !c && off < 0) off = t; if (c && cutAt && !sk && t - on > cutAt) { sk = true; C.skip(); }
      const cut = D.cam.shot !== was || D.cam.cut !== wasCut || !c !== !prev?.on; wasCut = D.cam.cut; /* corte seco do diretor (proporção real) também é corte */ if (prev && !cut) for (const p of D.P) { if ((p.out && !p.leaving) || p.i >= 36) continue; const q = prev.a[p.i], g = D.actors.get(p.i); if (q && g.active && hyp(g.x - q[0], g.z - q[1]) > 0.42) { out.errors.push(`${id}: ator ${p.i} saltou ${hyp(g.x - q[0], g.z - q[1]).toFixed(1)} em ${(t - on).toFixed(2)} (${D.cam.shot?.kind || D.cam.kind})`); break; } }
      was = D.cam.shot; prev = { on: !!c, a: D.P.map((p) => { const g = D.actors.get(p.i); return (p.out && !p.leaving) || !g.active ? null : [g.x, g.z]; }) };
    }
    out.plays++; const hits = cross.filter((c) => c.goal), n = cues.filter((c) => c.type === 'goal').length, K = `${type}/${kind} ${pace}x`; if (!done) out.errors.push(`${id}: não terminou`); if (type === 'goal' ? hits.length !== 1 || n !== 1 : hits.length || n) out.errors.push(`${id}: cruzou ${hits.length}, gol ${n}`); if (type === 'save' && cues.filter((c) => c.type === 'save').length !== 1) out.errors.push(`${id}: defesas ${cues.filter((c) => c.type === 'save').length}`);
    if (type === 'miss' && cues.filter((c) => c.type === 'near').length !== 1) out.errors.push(`${id}: quase ${cues.filter((c) => c.type === 'near').length}`); if (pace < 4 ? on < 0 : on >= 0) out.errors.push(`${id}: ${pace < 4 ? 'sem sequência' : 'sequência em 4x'}`); const q = cues.filter((c) => c.type === 'keyplay').map((c) => c.phase); if (new Set(q).size !== q.length || (pace < 4 && (q[0] !== 'setup' || q.at(-1) !== 'result'))) out.errors.push(`${id}: fases ${q}`); const oc = cues.find((c) => c.type === 'keyplay' && c.outcome)?.outcome, wo = type === 'miss' ? (/post/.test(kind) ? 'post' : 'miss') : type; if (pace < 4 && oc !== wo) out.errors.push(`${id}: desfecho ${oc}`); if (D.slow !== 1) out.errors.push(`${id}: câmera lenta presa`); if (D.cam.shot) out.errors.push(`${id}: plano preso`);
    if (!cutAt && on >= 0) (out.live[K] ||= []).push(+(off - on).toFixed(1)); let own = false; for (let k = 0; k < 15 / dt && !own; k++) { D.step(dt); own = !!D.ball.owner && D.ball.owner.t < 2 && !D.restart; } if (!own) out.errors.push(`${id}: o jogo não voltou`);
  }
  for (const k in out.live) { const a = out.live[k]; out.live[k] = `${Math.min(...a)}–${Math.max(...a)}`; } return out;
}
/** Composição dos planos de dentro do campo, sem desenhar: em cada formato de tela, por quanto tempo a bola e quem interessa estão dentro da área livre, se alguém tapa a lente e o tamanho do protagonista. */
export async function runFrames({ seeds = 3, dt = 1 / 30, only = null, sizes = [[416, 537, 106, 106], [390, 844, 120, 190], [932, 640, 66, 40], [1280, 720, 66, 40], [1920, 1080, 70, 60]] } = {}) {
  const { Cuts } = await import('../cutscenes.js'), { solveView } = await import('./shots.js'), acc = {}, L = [['goal', 'penalty'], ['save', 'penalty'], ['miss', 'penalty-over'], ['goal', 'free-kick'], ['goal', 'header'], ['goal', 'header', 'depois do escanteio'], ['goal', 'cross-volley'], ['save', 'header'], ['save', 'power-shot'], ['save', 'one-on-one'], ['save', 'placed-corner'], ['save', 'lob']];
  for (const [w, h, top, bottom] of sizes) for (let s = 1; s <= seeds; s++) for (const [type, kind, text = ''] of L) {
    if (only && !`${type}/${kind}`.includes(only)) continue; const { D } = makeTest(s * 17), fr = { w, h: h - top - bottom }, C = new Cuts(D, { pace: 1, level: 4, aspect: fr.w / fr.h }); D.keyLog = []; D.begin(1 + (s % 2)); for (let k = 0; k < 90; k++) D.step(dt); let done = false, last = null; D.start({ type, kind, side: s % 2 ? 'home' : 'away', minute: 89, score: [1, 1], text }, null, () => { done = true; }); const Q = {};
    for (let t = 0; t < 40 && !done; t += dt) {
      D.step(dt * D.slow); const c = D.cam.shot; if (D.cam.kind !== 'shot' || !c?.view) { last = null; continue; } if (c !== last) { c.time = 0; c.k = null; last = c; } solveView(c, dt, fr, h, false, Q); const F = h / 2 / Math.tan(Q.fov * Math.PI / 360), sn = Math.sin(Q.yaw), cs = Math.cos(Q.yaw), sp = Math.sin(Q.pitch), cp = Math.cos(Q.pitch), at = (x, y, z) => { const X = x - Q.px, Y = y - Q.py, Z = z - Q.pz, f = -sn * cp * X - sp * Y - cs * cp * Z; return [(cs * X - sn * Z) / f * F / (fr.w / 2), (-sn * sp * X + cp * Y - cs * sp * Z) / f * F / (fr.h / 2), f]; };
      const K = `${w}x${h} ${c.kind}`, a = acc[K] || (acc[K] = { n: 0, bola: 0, ele: 0, tapa: 0, alt: 0, fov: 0 }), B = D.ball, p = at(B.x, B.y, B.z), who = c.kind === 'homem' ? null : /rede|atras|linha|frente/.test(c.kind) && !/area/.test(c.kind) ? D.gk(D.dir(0) === Math.sign(c.see(0, c)[0][0]) ? 1 : 0) : C.cur?.data?.h, hit = (q, m = 1) => q[2] > c.near && Math.abs(q[0]) < m && Math.abs(q[1]) < m; a.n++; a.fov += Q.fov; if (hit(p, 1.02)) a.bola++;
      if (who) { const u = at(who.x, 1.8, who.z), v = at(who.x, 0.1, who.z); if (hit(u, 1.15) && hit(v, 1.25)) a.ele++; a.alt += Math.abs(u[1] - v[1]) / 2; }
      for (const o of D.P) { if ((o.out && !o.leaving) || o === who || o.i >= 28) continue; const tx = B.x - Q.px, tz = B.z - Q.pz, l = hyp(tx, tz), f = ((o.x - Q.px) * tx + (o.z - Q.pz) * tz) / (l * l), y = Q.py + (B.y - Q.py) * f; if (f > 0.04 && f < 0.93 && y < 1.85 && y > 0.1 && Math.abs((o.x - Q.px) * tz - (o.z - Q.pz) * tx) / l < 0.26 && f * l > c.near) { a.tapa++; break; } }
    }
  }
  return Object.fromEntries(Object.entries(acc).sort().map(([k, a]) => [k, `bola ${Math.round(a.bola / a.n * 100)}%  ele ${Math.round(a.ele / a.n * 100)}%  tapada ${Math.round(a.tapa / a.n * 100)}%  altura ${(a.alt / a.n).toFixed(2)}  fov ${Math.round(a.fov / a.n)}  (${a.n})`]));
}
/** Pistas da narração (keyrule.js): varre as frases do jogo e do mundo vivo. `found`: onde cada pista vale. `errors`: pistas que se contradizem na mesma frase ou que caem na frase da marcação do pênalti. */
export async function runClues() {
  const { WORDS, CLUE_IN, clues } = await import('./keyrule.js'), N = await import('../../sim/narration.js'), W = await import('../../sim/world-data.js'), out = { phrases: 0, found: {}, errors: [] }, TYPE = { goal: 'goal', penaltyGoal: 'goal', penaltySave: 'save', penaltyMiss: 'miss', save: 'save', miss: 'miss' };
  const look = (where, text) => { out.phrases++; const c = clues(text, where), t = text.toLowerCase(), hit = Object.keys(WORDS).filter((k) => WORDS[k].test(t) && (!CLUE_IN[k] || CLUE_IN[k].test(where))); for (const k of hit) (out.found[k] ||= new Set()).add(where); const bad = (q) => out.errors.push(`${q} em ${where}: ${text}`);
    if (hit.includes('alto') && hit.includes('baixo')) bad('alto e baixo'); if (['cavadinha', 'paradinha', 'pancada'].filter((k) => hit.includes(k)).length > 1) bad('dois gestos'); if (where.startsWith('goal') && WORDS.fora.test(t.replace(/por cima da barreira|passa por cima d[ao] \p{L}+/gu, '')) && /penalty|header|cross/.test(where)) bad('gol que vai para fora'); if (/aponta/.test(t) && c.wing && !/(?<!\p{L})(ponta|lateral|linha de fundo)(?!\p{L})/u.test(t)) bad('aponta'); };
  for (const [key, L] of Object.entries(N.LINES)) if (TYPE[key]) L.forEach((t, i) => look(`${TYPE[key]}/${N.KINDS[key]?.[i] || ''}`, t)); else out.phrases += L.length;
  // Mundo vivo: a frase da marcação do pênalti vem grudada na do desfecho; nela nenhuma pista de batida pode aparecer.
  for (const [key, L] of Object.entries(W.REF_LINES || {})) for (const t of [L].flat()) { const m = /^penalty:(goal|save|miss)/.exec(key); if (m) look(`${m[1]}/penalty`, String(t)); else out.phrases++; if (/^penalty:(right|wrong)$|^var:penalty/.test(key)) for (const k of ['meio', 'canto', 'paradinha', 'pancada', 'cavadinha', 'alto', 'baixo', 'corpo', 'dedos', 'trocada', 'espalma', 'escanteio']) if (WORDS[k].test(String(t).toLowerCase())) out.errors.push(`${k} na marcação ${key}: ${t}`); }
  for (const k in out.found) out.found[k] = [...out.found[k]].join(', '); return out;
}
