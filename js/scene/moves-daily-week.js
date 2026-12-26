// A semana do clube: o que aconteceu com este time nesta semana (lido só do estado) e as cenas que isso dispara no campo de treino.
// agenda() é pura e estável: mesma semana, mesma agenda. Nada aqui usa a semente da simulação nem guarda estado.
import { clamp } from './life-core.js';
import { flock, opening, aside, wear } from './life-pitch.js';

const PI = Math.PI, H = PI / 2, ang = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0);
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** O que marca a semana. Todo campo é um dado do estado ou nulo. Quem voltou de lesão vem de state.lastWeek; healed, { week, id } visto pela cena ao comparar dois estados, é só reserva para save sem o campo. */
export function agenda(state, healed = null) {
  const S = state?.season || {}, r = S.round | 0, squad = (state?.squad || []).filter(Boolean), me = state?.teams?.find((t) => t.isPlayer)?.id, week = (S.number | 0) * 100 + r;
  const game = (k) => S.fixtures?.[k]?.find?.((q) => q.homeId === me || q.awayId === me) || null, last = game(r - 1), next = S.over ? null : game(r), home = last?.homeId === me, sc = last?.score, d = Array.isArray(sc) ? (home ? sc[0] - sc[1] : sc[1] - sc[0]) : null;
  const news = (re) => (Array.isArray(state?.news) ? state.news : []).filter((n) => n?.season === S.number && n.round === r && re.test(n.text || '')), who = (L) => { for (const n of L) { const p = squad.find((q) => q.nick && n.text.includes(q.nick)); if (p) return p; } return null; };
  const fit = squad.filter((p) => !(p.injuredWeeks > 0)), out = fit.filter((p) => p.pos !== 'GK'), born = fit.filter((p) => hash(p.id + 'nasc') % 30 === r), old = [...out].sort((a, b) => b.age - a.age)[0], kid = [...out].sort((a, b) => a.age - b.age)[0];
  const lw = state?.lastWeek, told = lw && lw.season === S.number && lw.round === r ? lw.recovered || [] : null;
  const back = told ? fit.find((p) => told.includes(p.id)) || null : healed?.week === week ? squad.find((p) => p.id === healed.id) || null : null, signed = who(news(/novo refor/i)), deals = Object.values(state?.sponsors?.slots || {}).filter(Boolean), offer = state?.sponsors?.offers?.[0] || null;
  return {
    result: d === null ? null : d > 0 ? 'win' : d < 0 ? 'loss' : 'draw', margin: Math.abs(d || 0), away: !!last && !home, travel: !!next && next.awayId === me,
    birthday: born[0]?.id || null, back: back && !(back.injuredWeeks > 0) ? back.id : null, signed: signed?.id || null, debt: (state?.club?.money ?? 0) < 0,
    mentor: old && kid && old.age >= 31 && kid.age <= 20 && week % 3 !== 1 ? [old.id, kid.id] : null, eve: week % 2 === 0,
    visit: week % 5 === 2 && (state?.buildings?.academy?.level | 0) > 0 ? 'school' : week % 4 === 1 && (state?.members?.count | 0) > 0 ? 'members' : null, trial: week % 4 === 3, brand: offer?.brand || (week % 6 === 4 ? deals[0]?.brand : null) || null,
    tribute: (state?.legacy?.plaza?.flowers | 0) > 0 ? 'title' : state?.legacy?.plaza?.banner ? 'birthday' : null,      // memória do clube (docs/LEGADO.md): semanas de taça ou de aniversário do clube, com flores no pé da estátua
  };
}
/** Cenas da semana, da mais marcante para a mais comum. */
export const weekScenes = (A) => (A ? [A.debt && 'unpaid', A.back && 'comeback', A.signed && 'welcome', A.birthday && 'birthday', A.result === 'loss' && 'heavy', A.result === 'win' && 'winners', A.mentor && 'mentor', A.eve && 'eve'].filter(Boolean) : []);
/** Quem precisa estar no campo para a cena acontecer (não vai para a academia nem fica no vestiário). */
export const weekCast = (A) => [A.birthday, A.back, A.signed, ...(A.mentor || [])].filter(Boolean);

const find = (S, id) => [...S.P, ...S.G].find((p) => p.id === id), free = (p) => { p.gen = null; p.close = false; p.pose('play'); };
/** Espera um grupo chegar, com prazo. */
function* until(L, max = 7) { let t = 0; while (t < max && L.some((p) => p.gen)) { t += 0.3; yield 0.3; } }
/** Roda em ferradura em volta de um ponto: a boca fica virada para a câmera. */
const VIEW = 0.42, ring = (C, n, R) => (i) => { const a = VIEW + 0.62 + (n > 1 ? i / (n - 1) : 0.5) * (PI * 2 - 1.24), x = C[0] + Math.sin(a) * R, z = C[1] + Math.cos(a) * R; return [x, z, ang(x, z, ...C)]; };
/** Quem não faz parte da cena assiste do fundo, longe da câmera, e o auxiliar larga as bolas soltas. */
function watch(S, C, skip = []) {
  const st = S.sc.stray; if (st) { S.stage.balls.free(st); const i = S.sc.balls.indexOf(st); if (i >= 0) S.sc.balls.splice(i, 1); S.sc.stray = null; } if (S.sc.aide?.cone) { S.stage.things?.drop(S.sc.aide.cone); S.sc.aide.cone = null; }
  [S.coach, S.fit, S.gkCoach, S.sc.aide].filter((p) => p && !skip.includes(p)).forEach((p, i) => p.run((function* () { p.close = false; p.pose('play'); const q = aside(S.sc, [clamp(C[0] - 3.7 - i * 0.2, -S.F.gx + 1.2, 9), clamp(C[1] - 1.9 + i * 0.95, -4.6 * S.F.k, 4.6 * S.F.k)]); yield p.go(q[0], q[1], 1.6); p.face(...C); p.pose(i % 2 ? 'listen' : 'clipboard'); while (true) { yield p.r(4, 8); if (p.chance(0.4)) { p.pose('play'); yield p.act(p.pick(['l-nod', 'c-ok', 't-point-mate'])); p.pose('listen'); } } })()));
}
/** Corredor de duas filas ao longo do eixo x, com 1,5 de vão. */
const lane = (C, n) => (i) => [C[0] + ((i >> 1) - (Math.ceil(n / 2) - 1) / 2) * 0.86, C[1] + (i % 2 ? 0.95 : -0.8), i % 2 ? PI : 0];

/** Corredor de palmas: o homenageado passa no meio, ganha tapinha de cada um e abraço do treinador no fim. */
function* corridor(T, S, star, { slap = 0.5, end = null } = {}) {
  const L = [...S.P, ...S.G].filter((p) => p !== star).slice(0, 12), C = opening(S.sc, 2), at = lane(C, L.length), x0 = C[0] - (Math.ceil(L.length / 2) / 2 + 0.7) * 0.86, x1 = C[0] + (Math.ceil(L.length / 2) / 2 + 0.9) * 0.86; watch(S, [x0 - 0.4, C[1]], [S.coach]);
  star.run((function* () { wear(star, 'listen'); yield star.go(x0 - 0.8, C[1], 1.8); star.face(C[0], C[1]); })()); S.coach?.run((function* (c) { yield c.go(x1 + 0.35, C[1], 1.7); c.fit(x1 + 0.35, C[1], -H); })(S.coach)); yield* flock(T, L, at, 2.1); yield* until([star], 5);
  L.forEach((p) => p.run((function* () { yield p.r(0, 0.5); while (true) yield p.act(p.pick(['clap', 'clap', 'c-clap'])); })())); S.stage.cue(S.id, 'huddle', 3); star.close = true; star.go(x1 - 0.75, C[1], 0.95);
  const hit = new Set(); for (let t = 0; t < 12 && star.x < x1 - 1; t += 0.15) { L.forEach((p, i) => { if (!hit.has(p) && Math.abs(p.x - star.x) < 0.3) { hit.add(p); if (T.chance(slap)) { p.run((function* () { yield p.act('pat-back', { toward: p.to(star.x + 0.1, star.z) }); while (true) yield p.act('clap'); })()); void i; } } }); yield 0.15; }
  star.halt(); star.fit(x1 - 0.55, C[1], H); yield 0.5; if (S.coach) { S.coach.pose('handshake', { gap: 0.9 }); star.pose('handshake', { gap: 0.9 }); yield 2.6; S.coach.pose('play'); star.pose('play', { fade: 0.4 }); yield 0.4; S.coach.act('pat-back', { toward: S.coach.to(star.x, star.z) }); } star.fit(star.x, star.z, -H); yield 0.6; yield star.act(end || 'thumbs-up'); S.stage.cue(S.id, 'laugh', 3); yield 1; [star, ...L].forEach(free); yield 0.8;
}
const cantar = ['groove-clap', 'groove-sing', 'clap'];

export const WEEK = {
  /** Reapresentação depois da derrota: silêncio, bronca, o capitão levanta o grupo. */
  *heavy(T, S) {
    const L = [...S.P, ...S.G], O = opening(S.sc, 2.2), C = [clamp(O[0] - 1.7, -S.F.gx + 2.6, 5), O[1]], cap = L.find((p) => p.cap) || L.find((p) => p.traits.includes('leader')) || L[0], n = L.length, n1 = Math.min(6, Math.ceil(n * 0.5));
    S.coach?.run((function* (c) { c.pose('play'); yield c.go(C[0], C[1], 1.1); c.fit(C[0], C[1], H); yield 0.5; c.pose('listen'); yield 6; c.pose('scold', { L: 3.6, calm: 0.15 }); while (true) { yield c.r(3, 5); S.stage.cue(S.id, 'coach', 3); } })(S.coach)); watch(S, [C[0] + 2.2, C[1] + 0.4], [S.coach]);
    L.forEach((p) => wear(p, 'sulk')); yield* flock(T, L, (i) => { const back = i >= n1, m = back ? n - n1 : n1, j = back ? i - n1 : i, a = H + (m > 1 ? (j / (m - 1) - 0.5) * 1.6 : 0), R = back ? 3.2 : 2.1, x = C[0] + Math.sin(a) * R, z = C[1] + Math.cos(a) * R; return [x, z, ang(x, z, ...C)]; }, 1.05);
    L.forEach((p, i) => p.run((function* () { yield p.r(0, 1.2); if (i < n1) p.pose(p.pick(['grass-listen', 'crouch-listen', 'knee-listen']), { fade: 0.9 }); else wear(p, p.pick(['sulk', 'sulk', 'hips-tired', 'head-tired'])); yield p.r(5, 9); if (i >= n1 && p.chance(0.5)) yield p.act(p.pick(['l-down', 'l-no', 't-neck'])); })())); yield T.r(13, 16);
    if (S.coach) { S.coach.gen = null; S.coach.pose('listen'); } cap.run((function* () { cap.pose('play', { fade: 0.7 }); yield 0.7; yield cap.go(C[0] + 0.95, C[1] + 0.75, 1.3); cap.face(C[0] + 3, C[1]); yield 0.5; for (let i = 0; i < 3; i++) yield cap.act(['c-close', 'c-push', 'c-clap'][i]); })()); yield 5.5; S.stage.cue(S.id, 'huddle', 3);
    L.forEach((p) => { if (p !== cap) p.run((function* () { yield p.r(0, 1.4); p.pose('play', { fade: 0.7 }); yield 0.8; for (let i = 0; i < 2; i++) yield p.act('clap'); })()); }); yield 4.5; L.forEach(free);
  },
  /** Reapresentação depois da vitória: caixa de som, roda e quem decidiu dança no meio. */
  *winners(T, S) {
    const L = [...S.P, ...S.G], C = opening(S.sc, 1.9), star = L.find((p) => p.traits.some((t) => t === 'joker' || t === 'party')) || L[0], R = L.filter((p) => p !== star), th = S.stage.things, rad = Math.max(1.85, R.length * 0.2), box = th?.add(S.sc, 'speaker', { x: C[0] - rad - 0.7, z: C[1] - 0.6, f: 0.9 }); watch(S, [C[0] - rad + 1.4, C[1]]);
    star.run((function* () { yield star.go(...C, 2); star.fit(...C, 0); })()); yield* flock(T, R, ring(C, R.length, rad), 2.1); R.forEach((p) => p.run((function* () { yield p.r(0, 0.6); p.pose(p.pick(['groove-clap', 'groove-clap', 'groove-side', 'groove-sing']), { fade: 0.5 }); while (true) { yield p.r(4, 8); if (p.chance(0.35)) { p.pose('play'); yield p.act(p.pick(['t-laugh', 't-point-mate', 't-bend-laugh'])); p.pose('groove-clap', { fade: 0.4 }); } } })()));
    const dance = ['sh-samba', 'sh-passinho', 'groove-side'].filter((n) => S.stage.has(n)); let who = star; for (let k = 0; k < 3; k++) {
      who.pose(dance[k % dance.length], { fade: 0.4 }); for (let t = 0; t < 7; t++) { if (box) th.burst(S.sc, 'note', box.x, 0.7, box.z, 1); S.stage.cue(S.id, 'music', 3); yield 1; } S.stage.cue(S.id, 'laugh', 3); if (k === 2) break;
      const nx = R[Math.floor(T.rand() * R.length)], old = who, sp = [nx.x, nx.z, nx.a.f]; nx.gen = old.gen = null; old.pose('play'); nx.pose('play'); nx.go(C[0] + 0.45, C[1], 1.7); yield 0.8; old.go(sp[0], sp[1], 1.7); yield 1.4; old.fit(...sp); nx.fit(...C, 0); yield 0.5; old.pose('groove-clap', { fade: 0.4 }); R[R.indexOf(nx)] = old; who = nx;
    }
    if (box) th.drop(box); L.forEach(free); L.forEach((p) => p.act(T.pick(['clap', 'fist', 't-laugh']))); yield 1.6;
  },
  /** Véspera: o time se arma em campo e o bloco anda junto, sem bola, no comando do treinador. */
  *eve(T, S) {
    const L = S.P.slice(0, 10), g = S.G[0], n = L.length, back = Math.min(4, Math.ceil(n * 0.4)), k = S.F.k, th = S.stage.things, home = (i) => { const row = i < back ? 0 : i < back + Math.ceil((n - back) * 0.65) ? 1 : 2, a = row === 0 ? 0 : row === 1 ? back : back + Math.ceil((n - back) * 0.65), m = row === 0 ? back : row === 1 ? Math.ceil((n - back) * 0.65) : n - a; return [-3.4 * k + row * 2.6 * k, (m > 1 ? (i - a) / (m - 1) - 0.5 : 0) * 5.4 * k]; }, bib = th?.add(S.sc, 'easel', { x: 5.6 * k, z: -3.7 * k, y: 0, f: -H });
    S.coach?.run((function* (c) { yield c.go(4.3 * k, 0, 1.7); c.face(0, 0); c.pose('coach-talk', { L: 3, calm: 0.1, clips: ['c-point', 'c-push', 'c-close', 'c-far-call'] }); })(S.coach)); S.fit?.run((function* (f) { yield f.go(5 * k, 2.6 * k, 1.5); f.face(0, 0); f.pose('clipboard'); })(S.fit)); if (g) g.go(-7.6 * k, 0, 2, [4, 0]);
    yield* flock(T, L, (i) => [...home(i), H], 2.2); const M = [[0, 1.1], [0.9, 1.1], [0.9, -1.1], [-0.8, -1.1], [-0.8, 0], [1.2, 0], [0, 0]]; for (const [mx, mz] of M) {
      S.coach?.act(mz > 0 ? 'c-point' : mz < 0 ? 'c-far-call' : 'c-push'); S.stage.cue(S.id, 'coach', 2); yield 0.7; L.forEach((p, i) => { const h = home(i), q = aside(S.sc, [h[0] + mx * k, clamp(h[1] + mz * k, -5 * k, 5 * k)]); p.run((function* () { yield p.r(0, 0.35); p.pose('ready'); yield p.go(q[0], q[1], 2.6, [h[0] + mx * k + 6, h[1] + mz * k]); if (p.chance(0.25)) yield p.act(p.pick(['t-point-mate', 'l-nod', 'c-close'])); })()); }); if (g) g.go(-7.6 * k + mx * 0.4, mz * 0.5, 1.6, [4, 0]); yield 3.6;
    }
    S.coach?.act('thumbs-up'); if (bib) th.drop(bib); L.forEach(free); L.forEach((p) => { if (T.chance(0.6)) p.act('clap'); }); yield 1.8;
  },
  /** Aniversário: bolo na mão do preparador, parabéns em roda, água e farinha no fim. */
  *birthday(T, S) {
    const b = find(S, S.agenda.birthday); if (!b) return; const L = [...S.P, ...S.G].filter((p) => p !== b), C = opening(S.sc, 1.9), th = S.stage.things, R = Math.max(1.85, L.length * 0.2), f = S.fit || S.coach; watch(S, [C[0] - R + 1.4, C[1]], [f]); b.run((function* () { yield b.go(...C, 1.7); b.fit(...C, 0.4); yield 0.5; b.pose('banter', { clips: ['t-laugh', 't-shrug', 't-scratch'], L: 3 }); })());
    yield* flock(T, L, ring(C, L.length, R), 2); L.forEach((p) => p.run((function* () { yield p.r(0, 0.3); p.pose(p.pick(cantar.slice(0, 2)), { fade: 0.4 }); })())); const cake = f && th?.add(S.sc, 'cake', { who: f, hands: 1, at: [0, 0.02, 0.06] }); if (f) { f.gen = null; f.pose('carry-pile'); f.st = 'play'; f.run((function* () { yield f.go(C[0] + Math.sin(0.4) * (R + 1.2), C[1] + Math.cos(0.4) * (R + 1.2), 1.5); f.close = true; yield f.go(C[0] + 0.95, C[1] + 0.12, 0.9); f.fit(C[0] + 0.95, C[1] + 0.12, -H); b.gen = null; b.pose('play'); b.fit(...C, H - 0.25); })()); }
    for (let t = 0; t < 10; t++) { S.stage.cue(S.id, 'huddle', 4); yield 1; } b.pose('play'); yield 0.3; b.act('g-blow'); yield 1.4; S.stage.cue(S.id, 'huddle', 1); L.forEach((p) => { p.gen = null; p.pose('play'); p.act('clap'); }); yield 1.5;
    if (f) { f.run((function* () { yield f.go(C[0] + Math.sin(0.4) * (R + 1), C[1] + Math.cos(0.4) * (R + 1), 1.3); yield f.go(C[0] + R + 2, C[1] + 0.8, 1.3); f.close = false; f.face(...C); })()); } const J = L.filter((p) => p.dist(...C) < R + 0.4).slice(0, 3); J.forEach((p) => p.run((function* () { p.close = true; const a = ang(...C, p.x, p.z); yield p.go(C[0] + Math.sin(a) * 0.72, C[1] + Math.cos(a) * 0.72, 2.4); p.face(...C); yield p.act('toss-ball', { toward: p.to(...C) }); })())); yield 1.1; for (let i = 0; i < 5; i++) { th?.burst(S.sc, i % 2 ? 'dust' : 'water', C[0], 1.95, C[1], 6); yield 0.28; }
    b.act('g-shake'); S.stage.cue(S.id, 'laugh', 1); L.forEach((p) => { if (!J.includes(p) && T.chance(0.7)) p.act(T.pick(['t-bend-laugh', 't-laugh', 't-point-mate'])); }); yield 2.4; for (const p of J.slice(0, 2)) p.act('pat-back', { toward: p.to(...C) }); yield 1.8; if (cake) th.drop(cake); if (f) { f.gen = null; f.pose('play'); f.close = false; } [b, ...L].forEach(free); yield 0.6;
  },
  /** O veterano para o garoto num canto: mostra o gesto, o garoto repete, tapinha nas costas. */
  *mentor(T, S) {
    const [a, b] = (S.agenda.mentor || []).map((id) => find(S, id)); if (!a || !b) return; const C = opening(S.sc, 1.4), th = S.stage, ball = th.ball(S.sc, C[0], C[1] + 0.35), X = C[0], Z = C[1], rest = [...S.P, ...S.G].filter((p) => p !== a && p !== b); watch(S, [X - 1, Z - 1]); rest.forEach((p, i) => p.run((function* () { yield p.r(0, 1); const w = i / rest.length * PI * 1.15 + PI * 0.62, s = aside(S.sc, [X + Math.sin(w) * 4.2, clamp(Z + Math.cos(w) * 3.4, -4.4 * S.F.k, 4.4 * S.F.k)]); yield p.go(s[0], s[1], 1.4); p.face(X, Z); yield p.act(p.pick(['drink', 'wipe-sweat', 'drink'])); p.pose(p.pick(['listen', 'grass-lounge', 'banter', 'hips-tired']), { L: 4 }); })()));
    a.run((function* () { yield a.go(X - 0.1, Z - 0.1, 1.7); a.fit(X - 0.1, Z - 0.1, 0); })()); b.run((function* () { yield b.go(X + 1.15, Z, 1.8); b.fit(X + 1.15, Z, -H + 0.3); })()); yield* until([a, b], 6); yield 0.6; b.pose('listen'); a.pose('coach-talk', { L: 2.6, calm: 0, clips: ['c-close', 't-tell', 'c-eyes', 'c-half-turn'] }); a.face(b.x, b.z); yield 6;
    for (let k = 0; k < 2; k++) for (const [p, q] of [[a, b], [b, a]]) {
      p.pose('play'); q.pose('listen'); q.face(p.x, p.z); if (p === b) { const s = [a.x, a.z]; a.close = b.close = true; a.go(X - 1.15, Z, 1.4); yield 0.9; b.go(s[0], s[1], 1.5); yield 1.2; b.fit(X - 0.1, Z - 0.1, 0); a.fit(X - 1.15, Z, H - 0.3); yield 0.6; }
      th.balls.hold(ball, p); yield 0.3; const G = [X, Z + 3.4]; p.act(k ? 'shot-placed' : 'pass-outside', { toward: p.to(...G), contact: 0.34, power: 0.5 }); yield Math.max(0.05, p.contact); th.cue(S.id, 'kick', 0.3); th.balls.fly(ball, G[0] + S.sc.ox, G[1] + S.sc.oz, 0.6, { ease: 1.4 }); yield 0.9; q.act(p === b ? T.pick(['thumbs-up', 'c-ok', 'clap']) : 'l-nod'); yield 1.2; th.balls.fly(ball, X + S.sc.ox, Z + 0.35 + S.sc.oz, 1, { ease: 1.3 }); yield 1.1;
      if (p === b) { const s = [b.x, b.z]; b.go(X + 1.15, Z, 1.4); yield 0.9; a.go(s[0], s[1], 1.5); yield 1.2; b.fit(X + 1.15, Z, -H + 0.3); a.fit(X - 0.1, Z - 0.1, 0); yield 0.6; }
    }
    a.pose('play'); b.pose('play'); a.go(X + 0.45, Z, 1); yield 0.9; a.face(b.x, b.z); yield 0.4; yield a.act('pat-back', { toward: a.to(b.x, b.z) }); b.act('l-nod'); yield 1.2; th.balls.free(ball); S.sc.balls.splice(S.sc.balls.indexOf(ball), 1); [a, b, ...rest].forEach(free);
  },
  *comeback(T, S) { const p = find(S, S.agenda.back); if (p) yield* corridor(T, S, p, { slap: 0.6, end: 'fist' }); },
  *welcome(T, S) { const p = find(S, S.agenda.signed); if (p) yield* corridor(T, S, p, { slap: 0.85, end: 'wave-fans' }); },
  /** Pagamento atrasado: ninguém começa o treino, braço cruzado; o capitão cobra e o presidente vem se explicar. */
  *unpaid(T, S) {
    const L = [...S.P, ...S.G], C = opening(S.sc, 2), cap = L.find((p) => p.cap) || L.find((p) => p.traits.includes('leader')) || L[0], R = L.filter((p) => p !== cap), boss = S.boss; wear(cap, 'hips-tired');
    S.coach?.run((function* (c) { yield c.go(C[0] - 3.4, C[1] - 1.4, 1.1); c.face(...C); c.pose('listen'); })(S.coach)); watch(S, C, [S.coach]); if (boss) { boss.place(...S.door); boss.show(true); boss.run((function* () { yield boss.go(S.door[0], 5.2, 1.3); yield boss.go(C[0] + 0.6, C[1] + 0.5, 1.3); boss.fit(C[0] + 0.55, C[1] + 0.4, -2.2); })()); }
    yield* flock(T, R, (i) => { const n = R.length, a = PI * 0.62 + i / Math.max(1, n - 1) * PI * 0.95, rr = i % 2 ? 2.9 : 2.1, x = C[0] + Math.sin(a) * rr, z = C[1] + Math.cos(a) * rr; return [x, z, ang(x, z, ...C)]; }, 1.2); R.forEach((p, i) => { if (i % 2) p.pose('listen'); else p.pose(p.pick(['grass-lounge', 'grass-listen']), { fade: 0.9 }); }); yield* until([boss].filter(Boolean), 12);
    cap.run((function* () { yield cap.go(C[0] - 0.4, C[1] - 0.35, 1.2); cap.fit(C[0] - 0.4, C[1] - 0.35, 0.9); yield 0.5; cap.pose('coach-talk', { L: 2.8, calm: 0, clips: ['c-no', 'q-money', 'c-count', 't-shrug'] }); })()); yield 8; if (boss) boss.pose('coach-talk', { L: 2.8, calm: 0.1, clips: ['c-calm', 't-shrug', 'c-calm', 'c-ok'] }); for (let t = 0; t < 10; t += 2) { if (T.chance(0.7)) { const p = T.pick(R); if (R.indexOf(p) % 2) p.act(T.pick(['l-no', 'q-sigh', 't-shrug'])); } yield 2; }
    if (boss) { boss.pose('play'); cap.pose('play'); yield 0.4; boss.pose('handshake', { gap: 1.15 }); cap.pose('handshake', { gap: 1.15 }); yield 2.4; boss.run((function* () { boss.pose('play'); yield boss.go(C[0] + 0.8, 5.2, 1.3); yield boss.go(S.door[0], 5.2, 1.3); yield boss.go(...S.door, 1.3); boss.show(false); })()); } cap.pose('play'); cap.face(...R[0] ? [R[0].x, R[0].z] : C); yield 1; yield cap.act('c-clap'); R.forEach((p) => p.run((function* () { yield p.r(0, 2); p.pose('play', { fade: 0.8 }); wear(p, 'sulk'); })())); yield 3; L.forEach(free);
  },
};
export const WEEK_LABEL = {
  heavy: () => 'Reapresentação depois da derrota: conversa dura e cabeça baixa', winners: () => 'Reapresentação com música: o grupo comemora a vitória', eve: () => 'Treino tático sem bola: o time anda em bloco no comando do treinador',
  birthday: (n) => `Aniversário de ${n}: bolo, parabéns e banho de água`, mentor: (n, m) => `${n} para o treino e ensina o gesto a ${m}`, comeback: (n) => `${n} voltou de lesão e passa pelo corredor de palmas`, welcome: (n) => `${n} chega ao grupo e passa pelo corredor de tapinhas`, unpaid: () => 'Salário atrasado: o grupo cruza os braços e o presidente vem se explicar',
};
export const nameOf = (S, key) => { const A = S.agenda || {}, n = (id) => find(S, id)?.name || 'O jogador', a = A.mentor || []; return key === 'mentor' ? WEEK_LABEL.mentor(n(a[0]), n(a[1])) : WEEK_LABEL[key](n({ birthday: A.birthday, comeback: A.back, welcome: A.signed }[key])); };
/** A cena só entra na fila se o elenco dela está em campo. */
export const canPlay = (S, key) => { const A = S.agenda, has = (id) => !!find(S, id), n = S.P.length; if (n < 4) return false; return key === 'birthday' ? has(A.birthday) : key === 'comeback' ? has(A.back) : key === 'welcome' ? has(A.signed) : key === 'mentor' ? has(A.mentor?.[0]) && has(A.mentor?.[1]) : key === 'eve' ? n >= 6 : true; };

/** Visita no alambrado, do lado de fora da linha da frente: a escolinha com a professora, ou sócios com o guia. */
export function visitors(stage, sc, W) {
  const kind = W.agenda?.visit; if (!kind || sc.lite) return; const kids = kind === 'school', n = kids ? 5 : 4, L = [], th = stage.things; for (let i = 0; i < n; i++) { const p = stage.agent(sc, kids ? W.looks.kid(90 + i) : W.looks.fan(140 + i), { role: 'visit', seed: 2100 + i * 37 + W.week }); if (!p) break; p.place(-6.6 + i * 0.95, 7.95 + (i % 2) * 0.35, PI); L.push(p); }
  const g = stage.agent(sc, kids ? W.looks.suit(16) : W.looks.clerk(2), { role: 'visit', seed: 2090 + W.week }); if (g) { g.place(-7.7, 8.1, 2.4); g.run((function* () { while (true) { g.face(-4.5, 8); g.pose('coach-talk', { L: 3, clips: ['c-point', 't-tell', 'c-count', 'c-ok'] }); yield g.r(6, 10); g.pose('play'); yield g.act('c-far-call', { toward: g.to(-3, 0) }); } })()); }
  L.forEach((p, i) => p.run((function* () { while (true) { p.face(p.x + p.r(-2, 2), 0); p.pose(kids ? p.pick(['queue-wait', 'banter']) : p.pick(['banter', 'listen', 'queue-wait']), { L: 3 }); yield p.r(3, 7); p.pose('play'); if (!kids && i === 1) { const c = th.add(sc, 'camera', { who: p, hands: 1, at: [0, 0, 0.03] }); yield p.act('snap'); th.drop(c); } else yield p.act(p.pick(kids ? ['wave-fans', 'clap', 'squat-jump', 't-point-mate'] : ['wave-fans', 'clap', 'thumbs-up', 't-point-mate'])); if (kids && p.chance(0.4)) stage.cue('pitch', 'kids', 4); } })())); sc.visit = kids ? 'Visita da escolinha: criançada no alambrado de olho no treino' : 'Visita de sócios: o guia mostra o treino pelo alambrado';
}
