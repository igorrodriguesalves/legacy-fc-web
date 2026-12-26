// Cenas de corte da briga em campo (docs/CONTRATO.md, seção 24): `clash`, dois se estranham no meio do jogo, e `melee`, a confusão geral depois do apito.
// É maquete: empurrão, peito com peito, agarrão de camisa e muita turma do deixa-disso. Ninguém acerta ninguém, ninguém cai, ninguém se machuca.
// Mesmo padrão de cutscenes.js: roteiros que cedem segundos, S.put só no instante de um S.cut. Módulo puro, sem Three.js e sem DOM.
// Posição de campo sai da régua (FX, FZ, BZ, BEIRA) e vale nas duas proporções; distância entre dois corpos é em metros e não cresce com o campo.
import './moves-fight.js';
import { GX, BZ, REAL, EDGE_Z, V, REF, AS2, COACH, COACH2, AUX, AUX2, DOC, FAN, clamp, hyp, X as FX, Z as FZ } from './director/const.js';
import { shot, low, close } from './director/shots.js';
import { BEIRA } from './scale.js';
/** A boca do túnel é da frente do dia de jogo: sem ela, a fila do chuveiro sai pela lateral. */
const WALK = await import('./matchday-walk.js').catch(() => null);

const PI = Math.PI, side = (t) => (t ? 'away' : 'home'), ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const near = (S, w) => (S.M.aspect < 1 ? w * 0.8 : w), mood = (S, t, name) => S.M.stage?.('mood', { side: side(t), name });
/** Prende na pose; `soft` entra devagar, sem corte. */
const pose = (S, p, st, o = {}) => { if (!p) return; const { D } = S; D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 40; };
const soft = (S, p, st, o = {}) => { if (!p) return; S.D.stance(p, st, { fade: 0.22, ...o }); p.low = true; p.lock = S.D.t + 40; };
const set = (S, p, x, z, f, st = 'play', o) => { if (!p) return p; p.lock = 0; S.put(p, x, z, f); pose(S, p, st, o); if (st === 'play') { p.low = false; p.lock = 0; } return p; };
const act = (S, p, n, o = {}) => (p ? S.act(p, n, o, 40) : { contact: 0, duration: 0 });
const run = (S, p, x, z, v, o = {}) => { if (!p) return; p.lock = 0; if (!o.keep) p.low = false; S.go(p, x, z, v, { stop: 0.1, free: true, ...o }); };
const chance = (S) => S.D.rand();
const comic = (S) => S.full && !S.calm;

// O contato vem dos dois gestos. Se o jogador pulou a cena, o som não vaza para o lance seguinte.
function shove(S, a, b) {
  const { D } = S, { contact } = act(S, a, 'br-shove', { toward: b });
  act(S, b, 'br-shoved', { toward: a });
  D.at(contact, () => {
    if (D.cuts?.cur?.S === S) D.emit('tackle', { kind: 'shove', x: D.sx() });
  });
}
// Varia a reação pela dupla, sem consumir o sorteio do jogo ou do diretor.
function protest(S, p, ref, n, quick) {
  const old = ['why-me', 'plead', 'ball-mime', 'dive-mime'];
  const group = comic(S) ? ['br-vizinho', 'br-fresta', 'br-santo', ...old] : old;
  const variant = comic(S) ? (n < 3 ? (p.i + n) % 3 : n % group.length) : n % group.length;
  act(S, p, group[variant], { toward: ref, side: n % 2 ? -1 : 1, ...(comic(S) && quick && variant < 3 ? { contact: .21 } : {}) });
}
/** Jogo parado: a bola fica quieta longe da briga e ninguém corre atrás dela. */
function still(S, x, z) { const { D } = S, B = D.ball; D.noChase = true; if (B.owner) { D.actors.hold?.(B.owner.i, false); B.owner = null; } B.fl = null; B.put(clamp(x, -FX(14), FX(14)), clamp(z, -FZ(9), FZ(9))); B.dead = true; B.isOut = false; for (const p of D.P) if (p.i <= AS2) { p.task = null; p.dt = 0; } }
/** Tudo solto de novo, em pé. */
function thaw(S) { const { D } = S, B = D.ball; if (B.owner && B.owner.i >= DOC) { D.actors.hold?.(B.owner.i, false); B.owner = null; B.put(clamp(B.x, -FX(13), FX(13)), clamp(B.z, -FZ(9), FZ(9))); } for (const p of D.P) { if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } D.actors.setBase?.(p.i, null); D.actors.settle?.(p.i); p.lock = 0; } D.clearTasks(); B.dead = false; }

/**
 * Quem é quem. X.inc: o incidente da simulação ({ duo, cards }). Devolve { duo: [a, b], cards: [{ p, t, color, role }] }.
 * Quem não estiver em campo (veio do banco, a cena não achou) fica só na conta: um figurante com o colete do banco leva o cartão por ele.
 */
function cast(S, X) {
  const { D, M } = S, inc = X.inc || X.ev?.incident || {}, used = new Set(), T = (c) => (c?.side === 'away' ? 1 : 0);
  const take = (c, need) => { if (!c) return null; const t = T(c), L = S.team(t, true).filter((p) => !used.has(p)); let p = null; try { p = M.person?.(t, c.playerId, c.playerName) || null; } catch { p = null; } if (!L.includes(p)) p = null; if (!p && need) p = L.filter((q) => !q.gk).sort((a, b) => hyp(a.x - D.ball.x, a.z - D.ball.z) - hyp(b.x - D.ball.x, b.z - D.ball.z))[0] || L[0]; if (p) used.add(p); return p; };
  const h0 = X.h && !X.h.out && !X.h.leaving ? X.h : null, d0 = inc.duo?.[0] || { side: side(X.t ?? 0) }, d1 = inc.duo?.[1] || { side: side(1 - T(d0)) }; const duo = [take(d0, true), take(d1, true)]; if (h0 && !duo.includes(h0) && !used.has(h0)) { duo[h0.t === duo[1]?.t ? 1 : 0] = h0; used.add(h0); }
  const key = (c) => `${c.side}|${c.playerId || c.playerName}`, seen = new Map((inc.duo || []).map((c, i) => [key(c), duo[i]])); const cards = (inc.cards || [{ side: side(duo[0]?.t ?? 0), color: 'red', role: 'start' }]).map((c, i) => ({ p: seen.get(key(c)) || (inc.cards ? take(c, false) : i ? null : duo[0]), t: T(c), color: c.color, role: c.role }));
  return { duo, cards };
}
/** Abre espaço em volta de c para quem não é da cena; todos ficam de frente para a briga, em roda aberta para a lente (a: rumo da câmera). */
function ringOut(S, c, r, keep, a = 0) { const { D } = S; let k = 0; const L = D.P.filter((p) => p.i <= AS2 && !p.out && !p.leaving && !keep.includes(p) && hyp(p.x - c.x, p.z - c.z) < r + 0.6); for (const p of L) { const q = a + PI + (k % 2 ? -1 : 1) * (0.3 + Math.floor(k / 2) * 0.42), R = r + (k % 3) * 0.55; k++; const x = clamp(c.x + Math.sin(q) * R, -(GX - 0.6), GX - 0.6), z = clamp(c.z + Math.cos(q) * R, -(BZ - 0.4), BZ - 0.4); S.put(p, x, z, ang({ x, z }, c)); p.low = false; S.hold(p, c); } }

/** Dupla de briga no lugar (x, z), no rumo f: como estão se pegando. how: 'chest' | 'grab' | 'argue'. */
function pair(S, a, b, x, z, f, how = 'chest') {
  if (!a || !b) return; const g = how === 'chest' ? 0.29 : how === 'grab' ? 0.33 : 0.5, sx = Math.sin(f), sz = Math.cos(f), st = how === 'chest' ? 'br-chest' : how === 'grab' ? 'br-grab' : 'sh-argue';
  set(S, a, x - sx * g, z - sz * g, f, st, { mate: b.i, heat: 1 }); set(S, b, x + sx * g, z + sz * g, f + PI, st, { mate: a.i, heat: 1, odd: 1, back: how === 'argue' ? 1 : 0 });
}
/** Alguém segura p por trás. */
function holdBack(S, p, q) { if (!p || !q) return; const f = p.facing; set(S, q, p.x - Math.sin(f) * 0.38, p.z - Math.cos(f) * 0.38, f, 'sh-hold-back', { mate: p.i }); pose(S, p, 'sh-held-back', {}); }

/** O juiz mostra o cartão a quem está a 1,5 dele. n: qual da fila, para trocar de lado e de plano a cada corte. */
function* cardShot(S, C, K, n, quick, crew = []) {
  const { D } = S, ref = D.P[REF], s = n % 2 ? -1 : 1, f = s * 0.95, R = { x: K.x, z: K.z }, p = C.p, red = C.color === 'red', q = { x: R.x + Math.sin(f) * 1.45, z: R.z + Math.cos(f) * 1.45 };
  set(S, ref, R.x, R.z, f); if (p) { set(S, p, q.x, q.z, f + PI); S.hold(p, ref); } crew.filter((o) => o && o !== p).slice(0, 4).forEach((o, i) => { const a = PI + [0.55, -0.55, 1.05, -1.05][i], r = 1.9 + (i % 2) * 0.5, x = R.x + Math.sin(a) * r, z = R.z + Math.cos(a) * r; set(S, o, x, z, ang({ x, z }, R), i % 2 ? 'sh-argue' : 'cs-hips', { heat: 0.9 }); }); ringOut(S, R, 3.2, [ref, p, ...crew]); S.hold(ref, p ? null : { x: q.x, z: q.z });
  const a = act(S, ref, red ? 'ref-red' : 'ref-yellow', { contact: quick ? 0.42 : 0.8, toward: q }); D.warm(quick ? 0.16 : 0.2);
  S.cut(low(D, { x: R.x + Math.sin(f) * 0.62, z: R.z + Math.cos(f) * 0.62 }, s * 0.42, { fix: true, d: 7.2, h: 1.1, w: near(S, 1.5), t: 1.22, y: 1.28, skip: [ref, p, ...crew], move: { d: -0.35 } })); yield Math.max(0.1, a.contact - (quick ? 0.16 : 0.2));
  D.emit('card', { side: side(C.t), color: C.color }); D.onCrowd?.('card', { side: side(C.t), color: C.color }); if (p) {
    if (red) protest(S, p, ref, n, quick);
    else act(S, p, 'my-bad', { toward: ref });
  }
  if (comic(S) && red) {
    const bystander = crew.find((o) => o && o !== p && o.t === C.t);
    if (bystander) act(S, bystander, n % 2 ? 'br-fresta' : 'br-santo', { toward: ref });
  }
  yield quick ? 0.62 : S.T(0.95, 0.65);
}

// ---------- Briga no jogo ----------
/** X: { ev, inc?, h?, t }. `h`: quem levou o vermelho do lance. */
export function* clash(S, X) {
  const { D, M } = S, { duo: [a, b], cards } = cast(S, X), kind = String(X.inc?.kind || X.ev?.incident?.kind || X.ev?.kind || 'fight:foul').slice(6), ref = D.P[REF], B = D.ball; if (!a || !b) return; const d = D.dir(a.t);
  const K = X.K = kind === 'corner' ? { x: d * FX(12.4), z: FZ(chance(S) < 0.5 ? -2.2 : 1.2) } : kind === 'goal' ? { x: d * FX(6.5), z: -FZ(1.5) } : { x: clamp(B.x, -FX(8), FX(8)), z: clamp(B.z, -FZ(5), FZ(1.5)) };
  const s = K.x > 0 ? -1 : 1; still(S, K.x + s * 5, K.z - 3.5); S.officials(s * FX(9)); S.benches(); mood(S, 0, 'boo'); mood(S, 1, 'boo');
  const A2 = S.near(a.t, K, 3, [a, b]), B2 = S.near(b.t, K, 3, [a, b]), gk = [...D.sides[0], ...D.sides[1]].filter((p) => p.gk && !p.out && !p.leaving && p !== a && p !== b).sort((p, q) => hyp(p.x - K.x, p.z - K.z) - hyp(q.x - K.x, q.z - K.z))[0], crew = [a, b, ...A2, ...B2];
  // 1. O estopim: ele provoca ou chega duro, o outro vem tirar satisfação.
  set(S, a, K.x - 0.3, K.z, PI / 2); set(S, b, K.x + 1.9, K.z + 0.15, -PI / 2); ringOut(S, K, 3.4, [a, b]); S.hold(a, b); act(S, a, kind === 'goal' ? 'br-ear' : kind === 'corner' ? 'br-finger' : kind === 'talk' && comic(S) ? 'br-video' : 'ball-mime', { toward: b }); run(S, b, K.x + 0.34, K.z, V.jog * 1.15, { stop: 0.06, face: a });
  S.cut(low(D, { x: K.x + 0.35, z: K.z }, 0.14, { fix: true, d: 7.6, h: 1.1, w: near(S, 1.6), t: 1.12, y: 1.08, skip: crew, move: { d: -0.3 } })); yield* D.until(() => Math.abs(b.x - K.x - 0.34) < 0.12, 0.9); S.hold(b, a);
  if (kind === 'talk') { act(S, b, 'br-finger', { toward: a }); yield S.T(1.0, 0.6); soft(S, a, 'br-chest', { mate: b.i }); soft(S, b, 'br-chest', { mate: a.i, odd: 1 }); yield S.T(0.8, 0.5); }
  else { shove(S, b, a); yield 0.45; D.act(ref, 'whistle'); D.emit('whistle', { kind: 'foul' }); yield S.T(0.95, 0.5); }
  // 2. Juntou gente: um segura daqui, outro segura dali, e o goleiro entra no meio.
  if (S.mode < 2) {
    pair(S, a, b, K.x, K.z, PI / 2, kind === 'corner' ? 'grab' : 'chest'); if (S.full) { set(S, a, K.x - 0.62, K.z, PI / 2); set(S, b, K.x + 0.62, K.z, -PI / 2); holdBack(S, a, A2[0]); holdBack(S, b, B2[0]); } else { holdBack(S, a, A2[0]); }
    const mid = gk && S.full ? gk : null; if (mid) { set(S, mid, K.x - 0.05, K.z - 1.7, 0); run(S, mid, K.x, K.z - 0.1, V.jog, { stop: 0.08 }); D.at(0.55, () => { if (S.D.cuts?.cur?.S !== S) return;
      soft(S, mid, 'br-between');
      if (comic(S)) act(S, mid, 'br-sanduiche'); }); }
    [[A2[1], -1], [B2[1], 1]].forEach(([p, k]) => { if (!p) return; set(S, p, K.x + k * 3.3, K.z - 1.3, -k * PI / 2); run(S, p, K.x + k * 1.55, K.z - 0.6, V.run, { stop: 0.1, face: K }); D.at(0.75, () => { if (S.D.cuts?.cur?.S === S) act(S, p, k > 0 ? 'calm-down' : comic(S) ? 'br-video' : 'blame', { toward: k > 0 ? a : b }); }); }); if (A2[2]) set(S, A2[2], K.x - 2.1, K.z - 1.9, 0.7, 'cs-hips'); if (B2[2]) set(S, B2[2], K.x + 2.2, K.z - 1.8, -0.7, 'sh-argue', { heat: 0.8 }); ringOut(S, K, 4.6, [...crew, mid]);
    D.warm(0.15); S.cut(low(D, { x: K.x, z: K.z - 0.3 }, -0.2, { fix: true, d: 9.5, h: 1.25, w: near(S, 2.5), t: 1.25, y: 1.05, skip: [...crew, mid], move: { d: -0.4, az: 0.04 } })); yield S.T(2.2, 1.3);
  }
  // 3. Cartão. O vermelho de cada um; do resto, só o primeiro amarelo.
  const J = { x: K.x, z: K.z - 0.6 }, show = [...cards.filter((c) => c.color === 'red'), ...(S.full ? cards.filter((c) => c.color === 'yellow').slice(0, 1) : [])]; for (const [n, c] of show.entries()) yield* cardShot(S, c, J, n, n > 0, [A2[1], B2[1], A2[2], B2[2]]);
  // 4. O caminho do chuveiro, com um companheiro levando pelo braço.
  const out = cards.find((c) => c.color === 'red' && c.p)?.p; if (out && S.full) { const q = S.near(out.t, out, 1)[0], z = -1, E = { x: K.x * 0.9, z: z * (BZ + 0.4) }, f = ang(K, E); set(S, out, K.x, K.z - 0.4, f, 'sh-walk-sad'); run(S, out, E.x, E.z, V.walk * 0.9, { keep: 1 }); if (q) { set(S, q, K.x + Math.cos(f) * 0.62, K.z - 0.4 - Math.sin(f) * 0.62, f); run(S, q, E.x + Math.cos(f) * 0.62, E.z, V.walk * 0.9); } ringOut(S, { x: K.x, z: K.z - 1 }, 3.4, [out, q]); D.warm(0.4); S.cut(low(D, out, f + 0.75, { fix: true, d: 7.6, h: 1.05, w: near(S, 1.45), t: 1.12, y: 1.02, skip: [q], lead: 0.12, sweep: { x: Math.sin(f) * 2.4, z: Math.cos(f) * 2.4 } })); mood(S, 1 - out.t, 'applause'); yield 1.7; }
}
clash.end = (S, X) => { const { D } = S; thaw(S); D.noChase = false; if (D.over) return; const K = X.K || D.ball, t = X.t ?? (X.ev?.side === 'away' ? 1 : 0); if (!D.restart) D.setRestart('free-kick', 1 - t, clamp(K.x, -FX(10), FX(10)), clamp(K.z, -FZ(8), FZ(8))); };

// ---------- Confusão geral ----------
const BOLO = ['chest', 'grab', 'argue', 'chest', 'grab', 'argue'];
/** X: { ev, inc? }. Depois do apito: os bancos invadem, a turma do deixa-disso separa, e o juiz sai distribuindo vermelho. */
export function* melee(S, X) {
  const { D, M } = S, C = cast(S, X), [a, b] = C.duo, ref = D.P[REF], my = M.my; if (!a || !b) return; const inc = X.inc || X.ev?.incident || {}, size = inc.size || (C.cards.length > 7 ? 'big' : 'mid'), O = { x: 0, z: -FZ(1.2) }, T = [S.team(0, true), S.team(1, true)], keeper = (p) => p.gk && p !== a && p !== b, gk = T[1 - a.t].find(keeper) || T[a.t].find(keeper);
  // Quem leva o cartão em cena, alternando os lados; e quem sai de campo de vez, antes dos outros (nunca mais que cinco de cada lado: a cena do fim precisa de gente).
  const reds = C.cards.filter((c) => c.color === 'red'), free = [a, b, ...T[0], ...T[1]].filter((p, i, Q) => !p.gk && Q.indexOf(p) === i && !reds.some((c) => c.p === p)); for (const c of reds) if (!c.p) { const i = free.findIndex((p) => p.t === c.t); if (i >= 0) c.p = free.splice(i, 1)[0]; }
  const L = []; for (let i = 0, t = a.t; i < reds.length; i++, t = 1 - t) { const c = reds.find((q) => !L.includes(q) && q.t === t) || reds.find((q) => !L.includes(q)); L.push(c); } X.gone = size === 'all' ? [] : [0, 1].flatMap((t) => L.filter((c) => c.t === t && c.p).map((c) => c.p).slice(0, Math.max(0, Math.min(5, T[t].length - 6))));
  D.scene = 'over'; still(S, O.x + 5.5, O.z + 2.6); S.benches(); mood(S, 0, 'riot'); mood(S, 1, 'riot'); const rest = (t, skip) => T[t].filter((p) => !skip.includes(p));
  // 1. O aperto de mão que não saiu.
  const A2 = S.near(a.t, O, 2, [a, b]), B2 = S.near(b.t, O, 2, [a, b]); S.officials(FX(8)); set(S, a, O.x - 0.95, O.z, PI / 2); set(S, b, O.x + 0.95, O.z, -PI / 2); [[A2[0], -1.9, -0.9], [B2[0], 1.9, -0.8], [A2[1], -2.7, -1.6], [B2[1], 2.6, -1.7]].forEach(([p, x, z]) => { if (p) { set(S, p, O.x + x, O.z + z, x < 0 ? 1.1 : -1.1, 'cs-hips'); } }); ringOut(S, O, 4.4, [a, b, ...A2, ...B2]);
  run(S, a, O.x - 0.31, O.z, V.walk * 1.3, { stop: 0.05, face: b }); run(S, b, O.x + 0.31, O.z, V.walk * 1.3, { stop: 0.05, face: a }); S.cut(low(D, O, 0.12, { fix: true, d: 7.8, h: 1.1, w: near(S, 1.7), t: 1.15, y: 1.08, skip: [a, b, ...A2, ...B2], move: { d: -0.35 } })); yield* D.until(() => Math.abs(a.x - b.x) < 0.75, 0.9); S.hold(a, b); S.hold(b, a);
  if (S.full) {
    if (comic(S) && (size === 'big' || size === 'all' || (a.i + b.i) % 2)) {
      act(S, a, 'br-penteia', { toward: b });
      act(S, b, 'br-vacuo', { toward: a });
    } else {
      soft(S, a, 'br-chest', { mate: b.i });
      soft(S, b, 'br-chest', { mate: a.i, odd: 1 });
    }
    yield 0.75;
  }
  shove(S, a, b); yield S.T(0.75, 0.5);
  // 2. Os bancos invadem: reserva, treinador e roupeiro, todo mundo correndo.
  const inv = [[AUX, 'sub', 0], [FAN, 'sub', 1], [AUX2, 'sub', 0], [FAN + 1, 'sub', 1], [DOC, 'staff', my]].map(([i, role, t]) => S.extra(i, role, t)), coach = [S.extra(COACH, 'coach', 0), S.extra(COACH2, 'coach', 1)], all = [...inv, ...coach], z0 = -Math.min(EDGE_Z, BEIRA.banco.z), W = { x: 0, z: z0 };
  all.forEach((p, i) => { const x = (i - 3) * 0.72 + (i % 2) * 0.16, z = z0 + [0, 1.5, 0.6, 1.9][i % 4]; const st = comic(S) && i === 3 ? 'br-alarme' : i % 3 === 0 ? 'br-stop-run' : 'play';
    set(S, p, x, z, 0, st);
    run(S, p, x * 0.8, z + 8, V.fast * (0.86 + (i % 4) * 0.05), { keep: st !== 'play' }); }); for (const p of [...T[0], ...T[1]]) if (p.z < O.z - 1.5 || Math.abs(p.x) < 5) { const k = T[p.t].indexOf(p); S.put(p, (p.t ? 1 : -1) * (5.5 + (k % 4) * 1.1), O.z + 1 + (k % 3) * 1.4, 0); }
  D.warm(0.35); S.cut(low(D, all[3], 0.16, { fix: true, d: 10.5, h: 1.15, w: S.wide(3), t: 1.25, y: 1.02, skip: all, lead: 0.2, sweep: { x: 0, z: 5 } })); yield S.T(1.6, 1.1);
  // 3. Do alto: o bolo inteiro.
  // A dupla que começou a discussão continua no miolo, mesmo com o visitante iniciando.
  const team = (t) => [...[a, b].filter((p) => p.t === t), ...rest(t, [a, b, gk])];
  const P0 = team(0), P1 = team(1), n = Math.min(6, P0.length, P1.length), knot = [];
  for (let i = 0; i < n; i++) { const q = i / n * PI * 2 + 0.4, r = i ? 1.55 + (i % 2) * 0.75 : 0, x = O.x + Math.sin(q) * r * 1.25, z = O.z + Math.cos(q) * r; pair(S, P0[i], P1[i], x, z, q + PI / 2 + (i % 2) * 0.5, BOLO[i]); knot.push([P0[i], P1[i]]); }
  const L0 = P0.slice(n), L1 = P1.slice(n); L0.forEach((p, i) => { const h = knot[(i * 2 + 1) % n]?.[0]; if (h && i < 2) holdBack(S, h, p); else ringAt(S, p, O, 3.4, 0.5 + i * 0.8); }); L1.forEach((p, i) => { const h = knot[(i * 2) % n]?.[1]; if (h && i < 2) holdBack(S, h, p); else ringAt(S, p, O, 3.5, 3.4 + i * 0.8); });
  inv.forEach((p, i) => { const q = 0.9 + i * 1.25, x = O.x + Math.sin(q) * 5, z = O.z + Math.cos(q) * 4.2; set(S, p, x, z, q + PI); run(S, p, O.x + Math.sin(q) * 2.9, O.z + Math.cos(q) * 2.6, V.run, { stop: 0.15 }); }); coach.forEach((p, i) => set(S, p, O.x + (i ? 1 : -1) * 3.7, O.z + 0.6, (i ? -1 : 1) * PI / 2, i ? 'sh-argue' : 'cs-hips', { heat: 1 })); set(S, ref, O.x + 2.7, O.z + 2.5, ang({ x: 2.7, z: 2.5 }, { x: 0, z: 0 }), 'br-ref-back'); if (gk) set(S, gk, O.x - 4.4, O.z + 2.6, 2.2, 'br-stop-run');
  if (comic(S)) {
    act(S, coach[0], 'br-video');
    act(S, coach[1], 'br-vizinho');
    for (const [i, o] of inv.entries()) {
      D.at(.42 + i * .14, () => {
        if (D.cuts?.cur?.S === S) act(S, o, ['br-fresta', 'calm-down', 'br-video', 'br-santo', 'blame'][i], { toward: O });
      });
    }
  }
  D.warm(0.25); S.cut(shot('alto', { at: { x: O.x, z: O.z }, from: { az: 0.12, d: 16, h: 9 }, free: true, w: S.M.aspect < 1 ? 3.9 : 4.8, t: 2.45, y: 0.8, clip: 0.3, sway: 0, move: { d: -0.9, az: 0.05 } })); yield S.T(2.4, 1.5);
  // 4. O goleiro atravessa o campo para separar, e acaba no meio do empurrão.
  if (gk && S.mode < 2) {
    if (S.full) { const G = { x: O.x - 11, z: O.z + 0.6 }; for (const p of D.P) if (p !== gk && !p.out && p.i <= FAN + 2 && Math.abs(p.z - G.z) < 2.2 && p.x < O.x - 1) S.put(p, p.x, G.z - 3.4 - (p.i % 3) * 0.7, p.facing); set(S, gk, G.x, G.z, PI / 2, 'br-stop-run'); run(S, gk, O.x + 2, G.z, V.fast, { keep: 1 }); D.warm(0.3); S.cut(low(D, gk, 0.35, { fix: true, d: 9, h: 1.1, w: near(S, 2.0), t: 1.25, y: 1.15, lead: 0.18, sweep: { x: 8, z: 0 } })); yield 1.25; }
    const [p, q] = knot[1] || knot[0], Q = { x: O.x - 0.4, z: O.z - 0.2 }; set(S, p, Q.x - 0.78, Q.z, PI / 2, 'sh-held-back'); set(S, q, Q.x + 0.78, Q.z, -PI / 2, 'sh-held-back'); set(S, gk, Q.x, Q.z - 0.05, 0, 'br-between'); const [h1, h2] = [knot[2]?.[0], knot[2]?.[1]]; if (h1) holdBack(S, p, h1); if (h2) holdBack(S, q, h2); [knot[0], knot[3]].forEach((k, i) => k && pair(S, k[0], k[1], Q.x + (i ? 2.6 : -2.7), Q.z - 1.7 - i * 0.4, i ? 0.9 : 2.2, i ? 'grab' : 'chest')); const keep = [p, q, gk, h1, h2, ...(knot[0] || []), ...(knot[3] || [])]; ringOut(S, Q, 3.8, keep); inv.slice(0, 3).forEach((o, i) => set(S, o, Q.x + (i - 1) * 2.4, Q.z - 3.1, 0, i % 2 ? 'cs-hips' : 'sh-argue', { heat: 1 })); inv.slice(3).concat(coach).forEach((o, i) => set(S, o, Q.x + 6 + i * 0.9, Q.z - 4, -PI / 2)); S.put(ref, Q.x + 7, Q.z + 1, -PI / 2);
    D.warm(0.2);
    if (comic(S)) act(S, gk, 'br-sanduiche');
    S.cut(low(D, Q, -0.12, { fix: true, d: 8.6, h: 1.2, w: near(S, 2.1), t: 1.25, y: 1.08, skip: [...keep, ...inv], move: { d: -0.4 } })); yield S.T(1.9, 1.15);
  }
  // 5. O gandula foge com a bola.
  if (S.full) { const g = S.extra(FAN + 2, 'gandula', 0), G = { x: O.x + 2.5, z: O.z + 3.2 }, f = PI / 2; set(S, g, G.x, G.z, f, comic(S) ? 'br-fuga' : 'play'); D.give(g, 'hand'); D.poss = -1;
    run(S, g, G.x + 9, G.z + 0.4, V.fast, { keep: comic(S) });
    if (comic(S)) D.emit('escape', { x: D.sx() }); ringOut(S, { x: G.x + 3, z: G.z }, 2.4, [g]); for (const o of [...inv, ...coach]) if (Math.abs(o.z - G.z) < 2) S.put(o, o.x - 3, G.z - 4, o.facing); D.warm(0.35); S.cut(low(D, g, 0.3, { fix: true, d: 8.5, h: 1.05, w: near(S, 1.8), t: 1.12, y: 0.95, lead: 0.16, ball: true, sweep: { x: 5, z: 0 } })); yield 1.25; const B = D.ball; if (B.owner === g) { D.actors.hold?.(g.i, false); B.owner = null; B.put(G.x + 6, G.z); B.dead = true; } S.put(g, FX(13), -FZ(8), 0); }
  // 6. Vermelho, vermelho, vermelho.
  const pool = [...new Set([a, b, ...P0, ...P1])], J = { x: O.x + 1, z: O.z + 0.8 }, k = Math.min(L.length, S.full ? { small: 3, mid: 4, big: 5, all: 6 }[size] || 3 : 2);
  for (let i = 0; i < k; i++) { const c = L[i], crew = pool.filter((q) => q !== c.p && !q.gk).slice(i % 3, (i % 3) + 4); yield* cardShot(S, c, J, i, i > 0, crew); }
  if (S.full && (size === 'all' || size === 'big')) { set(S, ref, J.x, J.z, 0); act(S, ref, comic(S) ? 'br-pulso' : 'wipe-sweat', {}); ringOut(S, J, 3.6, [ref], 0); S.cut(close(D, ref, 0.2, { fix: true, d: 6, h: 1.05, w: near(S, 1.05), t: 1.1, y: 1.25, move: { d: -0.2 } })); yield 1.25; }
  // 7. A fila do chuveiro.
  const F = L.map((c) => c.p).filter(Boolean).slice(0, 9), z1 = O.z - 0.5; let K = null; try { K = WALK?.mouth(M.tunnel) || null; } catch { K = null; }
  if (K) { // quem foi expulso desce primeiro, um atrás do outro; o resto só vai depois
    const v = V.walk * 1.15; F.forEach((p, i) => { const lat = i % 2 ? K.half * 0.7 : -K.half * 0.7, q = K.at(0.7 + i * 0.95, lat); set(S, p, q.x, q.z, K.ry + PI, i % 3 === 1 ? (comic(S) ? 'br-recurso' : 'cs-hips') : 'sh-walk-sad'); p.lock = 0; WALK.enter(D, p, K, v, lat); }); const away = K.at(11), c0 = K.at(4.2, -K.cam * (K.half + 1.5)), c1 = K.at(6.2, -K.cam * (K.half + 2)), r0 = K.at(5.2, -K.cam * (K.half + 2.6)); for (const p of D.P) if (p.i <= AS2 && !p.out && !F.includes(p) && p !== ref && K.along(p) < 12) { S.put(p, clamp(away.x + (p.i % 5 - 2) * 1.2, -(GX - 1), GX - 1), clamp(away.z + (p.i % 4) * 1.1, -(BZ - 1), BZ - 1), K.ry + PI); S.hold(p, K); }
    set(S, coach[0], c0.x, c0.z, ang(c0, K.at(1.5)), 'play'); act(S, coach[0], 'coach-disbelief', {}); set(S, coach[1], c1.x, c1.z, ang(c1, K.at(2)), 'cs-hips'); set(S, ref, r0.x, r0.z, ang(r0, K.at(2)), 'br-ref-back'); inv.forEach((p, i) => { const q = K.at(12 + i, 3 + i * 0.4); set(S, p, clamp(q.x, -(GX - 1), GX - 1), clamp(q.z, -(BZ - 1), BZ - 1), K.ry + PI); }); D.warm(0.3);
    S.cut(shot('tunel', { at: K.at(2.4), from: { az: K.ry + K.cam * 0.6, d: 9.4, h: 1.45 }, w: near(S, 2.7), t: 1.22, y: 1, clip: 0.22, skip: D.P, move: { d: -0.2 } })); mood(S, 0, 'boo'); mood(S, 1, 'boo'); yield S.T(2.6, 1.5); return;
  }
  F.forEach((p, i) => { set(S, p, O.x + 3.4 - i * 1.05, z1 + (i % 2) * 0.5, -PI / 2, i % 3 === 1 ? (comic(S) ? 'br-recurso' : 'sh-held-back') : 'sh-walk-sad'); run(S, p, O.x + 3.4 - i * 1.05 - 9, z1 + (i % 2) * 0.5, V.walk * 0.95, { keep: 1 }); });
  coach.forEach((p, i) => { set(S, p, O.x + (i ? 3.4 : -1.8), z1 - 2.1, 0, i ? 'cs-hips' : 'play'); if (!i) act(S, p, 'coach-disbelief', {}); }); set(S, ref, O.x + 4.6, z1 - 1.5, -PI / 2, 'br-ref-back'); ringOut(S, { x: O.x + 1, z: z1 }, 5, [...F, ref]); inv.forEach((p, i) => set(S, p, O.x - 7 - i, z1 - 4, PI / 2)); D.warm(0.4);
  S.cut(low(D, { x: O.x + 0.3, z: z1 }, 0.1, { fix: true, d: 11, h: 1.35, w: S.wide(3.7), t: 1.9, y: 1.1, skip: [...F, ...coach, ref], move: { x: -0.5, d: -0.2 } })); mood(S, 0, 'boo'); mood(S, 1, 'boo'); yield S.T(2.2, 1.3);
}
const ringAt = (S, p, c, r, q) => { const x = clamp(c.x + Math.sin(q) * r * 1.2, -(GX - 0.6), GX - 0.6), z = clamp(c.z + Math.cos(q) * r, -(BZ - 0.4), BZ - 0.4); set(S, p, x, z, ang({ x, z }, c), ['sh-argue', 'cs-hips', 'play'][p.i % 3], { heat: 0.8 }); };
melee.end = (S, X) => { thaw(S); for (const p of X?.gone || []) { p.out = true; p.leaving = false; p.exit = null; p.task = null; S.D.actors.setActive(p.i, false); }  S.D.scene = 'over'; S.D.ball.put(0, 0); S.D.ball.dead = true; };

export const fightScenes = { clash, melee };
const TITLES = { foul: 'O tempo fechou', goal: 'Provocação e empurrão', corner: 'Empurra-empurra na área', talk: 'Bate-boca vira empurrão' };
/** Legenda das duas cenas; null para as outras. */
export function fightCaption(n, X = {}) {
  const inc = X.inc || X.ev?.incident; if (n === 'clash') return { title: TITLES[String(inc?.kind || '').slice(6)] || 'O tempo fechou', text: inc?.duo?.map((d) => d.playerName).filter(Boolean).join(' × ') || '' };
  if (n === 'melee') { const c = inc?.count; return { title: inc?.size === 'all' ? 'A súmula inteira' : 'Confusão depois do apito', text: c ? `${c} expulsos` : '' }; } return null;
}
