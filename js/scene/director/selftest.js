// Verificação automática do núcleo, sem desenho: roda no node e no dev/diretor.html.
import { Director } from './director.js';
import { StubActors } from './stub.js';
import { GX, BZ, REF, VMAX, hyp } from './const.js';

export const KINDS = {
  goal: ['area-finish', 'header', 'long-shot', 'rebound', 'round-keeper', 'counter', 'cross-volley', 'free-kick', 'penalty'], save: ['power-shot', 'header', 'one-on-one', 'placed-corner', 'lob', 'penalty'],
  miss: ['mishit-wide', 'long-shot-wide', 'post', 'header-over', 'blocked', 'side-net', 'over', 'penalty-over', 'penalty-post'], foul: ['late', 'shirt-pull', 'tactical', 'midfield-clash', 'niggly'],
  yellow: ['slide', 'dissent', 'hard-foul', 'tactical'], red: ['studs-up', 'dissent', 'second-yellow'], injury: ['muscle', 'ankle', 'clash'], kickoff: [null], halftime: [null], fulltime: [null],
};
export function makeTest(seed = 1, actors = new StubActors({ count: 28 })) {
  const cues = [], D = new Director({ actors, seed, emit: (c) => cues.push({ ...c, t: D.t }) }); D.setOpponent(1, 'x' + seed); return { D, cues, actors };
}
/** Fiscal: chamado a cada passo, acumula violações. */
export function watcher(D) {
  const W = { vmax: 0, bmax: 0, fast: 0, outside: 0, gkOut: 0, overlap: 0, steps: 0, notes: [] }, prev = D.P.map(() => null); let pb = null;
  W.reset = () => { prev.fill(null); pb = null; };
  W.check = (dt) => {
    W.steps++; for (const p of D.P) { if (p.out && !p.leaving) { prev[p.i] = null; continue; } const g = D.actors.get(p.i), q = prev[p.i]; if (q) { const v = hyp(g.x - q[0], g.z - q[1]) / dt; const slide = D.lowT?.[p.i] > D.t; if (slide) W.slideV = Math.max(W.slideV || 0, v); else W.vmax = Math.max(W.vmax, v); if (v > (slide ? 9.5 : VMAX + 0.05)) { W.fast++; if (W.notes.length < 12) W.notes.push(`v ${v.toFixed(1)} ator ${p.i} ${D.lastPlay} t${D.t.toFixed(1)}`); } } prev[p.i] = [g.x, g.z];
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
  if (type === 'goal' && (nGoal !== 1 || wrong || !goalCue)) errs.push(`gol: cruzou ${nGoal}, errado ${wrong}`); if (type !== 'goal' && nGoal) errs.push('entrou sem ser gol'); if (type === 'save' && !L.some((c) => c.type === 'save')) errs.push('sem defesa'); if (/post/.test(kind || '') && !L.some((c) => c.type === 'post')) errs.push('sem trave'); if ((type === 'yellow' || type === 'red') && !L.some((c) => c.type === 'card' && c.color === type)) errs.push('sem cartão'); if (type === 'miss' && L.some((c) => c.type === 'save')) errs.push('defesa em erro');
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
