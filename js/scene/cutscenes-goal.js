// Cena do gol. Começa onde o lance terminou, segue com a comemoração (cutscenes-party.js) e fecha com quem reagiu: banco, torcida e o goleiro vencido.
//
// O que a cena recebe (docs/ANIMACOES.md): { h: quem marcou, t: time dele, ev: evento da partida } e, quando quem chama souber mais:
//   how: { kind, golaco }   como foi ('free-kick', 'penalty', 'header'...); sem isso vale ev.kind
//   title, comeback, ex     gol do título, da virada, contra o ex-clube
// Câmera: se D.cam já estiver num plano (D.cam.kind 'shot' com D.cam.shot), ele continua até o goleador arrancar; senão vale a câmera de TV.
// Ninguém é reposicionado antes do primeiro corte para o palco da festa: goleador, bola na rede e goleiro seguem de onde o lance os deixou.
import { V, COACH, clamp, hyp, GX, BZ, REAL, X as FX } from './director/const.js';
import { low, fans } from './director/shots.js';
import { PARTY, clearPath, prepare, byBench, pickParty, sweep, coachShot, benchShot, beaten } from './cutscenes-party.js';

/** O estalo: a rede balança, ele entende o que fez e sai correndo; a turma vai atrás. Tudo a partir das posições reais. */
function* burst(S, X) {
  const { D } = S, { h, K, F, c, mates } = X, held = D.cam.kind === 'shot' && !!D.cam.shot; if (!(X.ev && D.lateGoal === X.ev)) yield held ? S.T(0.4, 0.3, 0.2) : S.T(0.6, 0.42, 0.35);
  let dx = K.x - h.x, dz = K.z - h.z; const l = hyp(dx, dz) || 1, far = Math.min(l, S.T(7.5, 6, 4.5)); dx /= l; dz /= l; const R = S.field(h.x + dx * far, h.z + dz * far); h.lock = 0; h.low = false;
  // Lente: de três quartos, do lado do campo e à frente dele, para ver o rosto; a turma vem por trás ou pelo lado de lá, nunca entre ele e a câmera.
  const ra = Math.atan2(dx, dz), m = { x: h.x + dx * far * 0.55, z: h.z + dz * far * 0.55 }, [nx, nz] = F.n; let az = F.a, best = -9; for (const a of [F.a - X.sd * 0.4, F.a + X.sd * 0.4, ra + 0.75, ra - 0.75, ra + 1.15, ra - 1.15]) { const sx = Math.sin(a), sz = Math.cos(a), out = Math.max(0, Math.abs(m.x + sx * 9.5) - (REAL ? GX + 0.5 : 16.5)) + Math.max(0, Math.abs(m.z + sz * 9.5) - (REAL ? BZ + 0.7 : 11.2)), v = 0.55 * (sx * nx + sz * nz) + 0.9 * Math.min(0.55, sx * dx + sz * dz) - out * 0.35; if (v > best) { best = v; az = a; } }
  const cx = Math.sin(az), cz = Math.cos(az), far0 = Math.sign(dx * cz - dz * cx) || 1, chase = mates.slice(0, 6).filter((p) => (p.x - h.x) * cx + (p.z - h.z) * cz < 0.5 && (p.x - h.x) * dx + (p.z - h.z) * dz < 1.2).slice(0, 5);
  clearPath(S, h, R, [h, ...chase], 1.3, 1.6); S.go(h, R.x, R.z, V.fast * 1.04, { stop: 0.15, free: true }); h.task.fn = undefined;
  const W = c.traits.has('joker') || c.traits.has('party') ? ['run-spin', 'run-arms'] : c.traits.has('hothead') || c.traits.has('ambitious') ? ['show-shirt', 'run-arms'] : c.traits.has('leader') ? ['thank-assist', 'run-arms'] : c.traits.has('quiet') ? ['celebrate'] : ['run-arms', 'run-spin', 'celebrate', 'thank-assist'], g = c.ex ? null : W[Math.floor(D.rand() * W.length)]; if (g) D.at(0.18, () => S.act(h, g, { style: 'arms' }, 0));
  chase.forEach((p, i) => { p.lock = Math.min(p.lock, D.t + 0.2); const a = -far0 * [0.75, 1.55, 0.1, 2.3, 1.0][i], b = [1.3, 1.7, 2.5, 2.7, 3.4][i]; S.go(p, R.x - dx * b - dz * a, R.z - dz * b + dx * a, V.sprint * 0.95, { stop: 0.3 }); if (i < 3) D.at(0.3 + i * 0.22, () => S.act(p, i % 2 ? 'run-spin' : 'run-arms', {}, 0)); });
  S.cut(low(D, h, az, { fix: true, route: [{ x: h.x, z: h.z }, R, 1.2], d: 9.5, h: 0.92, w: 1.75, t: 1.55, y: 1.15, skip: chase, lead: 0.18, span: 0.8, depth: 1.02, sweep: { x: R.x - h.x, z: R.z - h.z } })); yield* D.until(() => hyp(h.x - R.x, h.z - R.z) < 0.7, S.T(1.75, 1.15, 0.8));
}

export function* goal(S, X) {
  const { D, M } = S, mine = X.h.t === M.my; prepare(S, X); const { c, t } = X, d = D.dir(t), k = pickParty(S, c); D.cuts.lastGoal = k;
  if (k !== 'hurry') yield* burst(S, X); else yield S.T(0.5, 0.35, 0.3); if (k === 'bench') byBench(S, X);
  S.slow(1); D.timers.length = 0; S.officials(-d * FX(9)); S.benches(k === 'bench' || k === 'title' ? X.coach : null); yield* PARTY[k].run(S, X); S.slow(1); if (S.mode === 2 || k === 'hurry') return;
  // Quem reagiu. Em gol comum entram dois planos; em gol que pesa, os três.
  const heavy = c.big || c.late || c.title || c.comeback, F = S.front(t), O = S.front(M.my), r = D.rand();
  if (mine) { S.cut(fans(F, { d: 17, h: 2.7, w: S.wide(clamp(F.width * 0.55, 4.5, 7.5)), t: 4, y: 3.1, move: { w: -0.05 } })); yield S.T(1.3, 1.1); }
  if (S.full && k !== 'bench' && k !== 'title') { if (heavy) yield* benchShot(S, X, true, 1.5); else if (mine && r < 0.4) yield* coachShot(S, X, c.d > 1 ? 'coach-fist' : 'coach-leap', 1.35); }
  if (S.full && (heavy || !mine || r >= 0.4)) yield* beaten(S, X, 1.9); else if (!S.full && !mine) yield* beaten(S, X, 1.7);
  if (S.full && !mine) { M.mood(M.my, 'lost'); const B = { ...X, t: M.my, coach: D.P[COACH + M.my] }; if (c.late || c.big || r < 0.5) yield* coachShot(S, B, r < 0.25 ? 'coach-disbelief' : 'coach-kick-bottle', 1.6); else { S.slow(0.5); S.cut(fans(O, { a: O.width < 8 ? -0.2 : (D.rand() < 0.5 ? -1 : 1) * (M.level < 2 ? 3.6 : 1.4), d: 11, h: 1.35, w: 1.75, t: 1.7, y: 1.5, sway: 1, move: { az: 0.03 } })); yield 0.8; S.slow(1); } }
  if (M.replay()) { D.emit('wipe', {}); yield 0.24; D.replay.want = true; yield () => !D.replay.want; }
}
/** Volta: todos no chão, bola no centro, times recompondo. */
goal.end = (S) => { const { D } = S; if (D.replay) D.replay.want = false; if (D.ball.owner) { D.actors.hold?.(D.ball.owner.i, false); D.ball.owner = null; } sweep(S); D.clearTasks(); D.noChase = false; D.kickPositions(1.4); };
