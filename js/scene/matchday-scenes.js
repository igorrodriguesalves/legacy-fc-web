// Dia de jogo, os roteiros (docs/DIA-DE-JOGO.md; contrato, seção 23): o que cerca a partida. Antes: a rua, a catraca, o ônibus e o aquecimento com a
// arquibancada enchendo. Intervalo: irrigadores, reservas aquecendo, telão. Depois: troca de camisa, vaia ou aplauso, volta olímpica. Cerimônias:
// título, acesso e queda. Nada aqui refaz o que já existe (entrada, cara ou coroa, foto, roda, bênção, cumprimentos, banho, taça): as cenas da casa
// são embrulhadas, e o que é novo entra antes ou depois delas. Módulo puro, sem Three.js nem DOM: roda no node com StubActors (dev/dia-de-jogo.mjs).
// Toda posição sai da régua (matchday-rule.js) e dos pontos do estádio; o que é de corpo (fila, roda, abraço, close) multiplica por U.b.
import { REF, AS1, AS2, SPARE, EXTRA, COACH, DOC, AUX, AUX2, FAN, clamp } from './director/const.js';
import { shot, low, fans, view } from './director/shots.js';
import { rule, inside, around, ceremonySpots } from './matchday-rule.js';

/** Registro de gestos e poses do elenco, para escolher entre os que existem. Sem ele (testes), vale o primeiro nome. */
const REG = await import('./actors-moves.js').catch(() => null);
const PI = Math.PI, ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), side = (t) => (t ? 'away' : 'home');
/** O que liga os roteiros à parte desenhada (matchday.js) e o que cada jogo já mostrou, para não repetir. `on`: cada bloco desliga sozinho. */
export const DAY = { hooks: null, memo: { pre: 0, swap: 0, half: 0 }, on: { before: true, half: true, after: true, ceremony: true } };
/** Pedido à parte desenhada (rua, palco, bolas a mais, torcida entrando). Sem ela (testes, falha na carga), devolve null e a cena segue. */
const amb = (name, ...a) => { try { return DAY.hooks?.[name]?.(...a) ?? null; } catch (e) { console.warn('Dia de jogo:', e?.message || e); return null; } };
/** Aviso de cada momento do ritual: { type: 'day', what, ... }. Som, mascote, festa e telas ouvem. */
const say = (S, what, o = {}) => S.D.emit('day', { what, ...o });
/** Troca a legenda no meio da cena (o nome muda para o som da cena da casa não recomeçar). */
const recap = (S, title, text = '', name = 'matchday') => S.D.emit('cutscene', { name, on: true, caption: { title, text } });
const club = (S, t = S.M.my) => S.M.state?.teams?.find((q) => q.id === (t ? S.M.state?.match?.awayId : S.M.state?.match?.homeId))?.name || (t === S.M.my ? S.M.state?.club?.name : '') || '';

// ---------- Ferramentas (as mesmas regras das cenas da casa: teleporte só junto de um corte) ----------
const pose = (S, p, st, o = {}) => { if (!p) return; const { D } = S; D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 40; };
const set = (S, p, x, z, f, st = 'play', o) => { if (!p) return p; S.put(p, x, z, f); pose(S, p, st, o); if (st === 'play') p.low = false; return p; };
const go = (S, p, x, z, v, o = {}) => { if (!p) return; p.lock = 0; S.go(p, x, z, v, { stop: 0.08, free: true, ...o }); };
const act = (S, p, n, o = {}, lock = 40) => (p ? S.act(p, n, o, lock) : { contact: 0, duration: 0 });
/** Primeiro gesto da lista que o elenco conhece (o repertório do dia a dia pode não ter chegado). */
const actAny = (S, p, names, o = {}, lock = 0) => { for (const n of names) { const r = act(S, p, n, o, lock); if (r.duration > 0) return r; } return { contact: 0, duration: 0 }; };
/** Pose em laço de uma lista: a primeira que pegar. */
const poseAny = (S, p, names, o) => { if (!p) return; const n = names.find((k) => !REG || Object.hasOwn(REG.STANCES, k)) || names.at(-1); pose(S, p, n, o); };
const cap = (S, t) => S.D.sides[t].find((p) => p.captain && !p.out && !p.leaving) || S.team(t)[0];
/** Figurante: os seis de apoio e, se estiverem livres, os três lugares de quem entra no jogo. */
function extra(S, i, role, t = S.M.my) { const p = S.D.P[i]; if (!p || (i < EXTRA && (!p.out || p.leaving))) return null; S.extra(i, role, t); if (i < EXTRA) { p.out = false; p.leaving = false; p.exit = null; S.D.actors.setActive(i, true); } return p; }
function off(S, L) { for (const p of L) { if (!p) continue; p.out = true; p.leaving = false; p.task = null; p.low = false; p.lock = 0; S.D.stance(p, 'play'); S.M.prop(p.i, 'none'); S.D.actors.setBase?.(p.i, null); S.D.actors.setActive(p.i, false); } }
/** Todo mundo de volta ao jeito de sempre, sem sair do lugar. */
function tidy(S) { const { D } = S; for (const p of D.P) { if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } D.actors.setBase?.(p.i, null); D.actors.hold?.(p.i, false); if (p.i <= AS2) { p.lock = 0; p.task = null; } } }
/** Escala as medidas de corpo de um plano. */
const B = (U, o) => { const q = { ...o }; for (const k of ['d', 'h', 'w', 't', 'y']) if (q[k] !== undefined) q[k] *= U.b; if (q.move) { q.move = { ...q.move }; for (const k of ['d', 'h', 'x', 'y', 'z']) if (q.move[k] !== undefined) q.move[k] *= U.b; } return q; };
const lo = (S, U, at, az, o = {}) => low(S.D, at, az, B(U, { fix: true, lead: 0, ...o }));
/** Jogo grande: clássico, decisão, estreia da temporada ou última rodada. Aí o ritual vem inteiro. */
function bigDay(st) { const m = st?.match, q = st?.season; return !!(m?.stakes?.derby || m?.stakes?.decisive || (q && ((q.round | 0) === 0 || (q.round | 0) >= (q.totalRounds || 1e9) - 1))); }
/** O que este jogo decidiu: 'title' | 'promotion' | 'relegation' | null. Quem chama pode dizer (X.fate); senão a parte desenhada consulta a tabela ao vivo da simulação. */
function fateOf(S, X) {
  if (X.fate !== undefined) return X.fate || null; const q = amb('fate', X); if (q !== null) return q || null;
  const st = S.M.state, dec = st?.match?.stakes?.decisive, last = st?.season && (st.season.round | 0) >= (st.season.totalRounds || 1e9) - 1; if (X.party) return dec === 'title' ? 'title' : 'promotion'; return dec === 'relegation' && X.result === 'L' && last ? 'relegation' : null;
}

// =====================================================================================================================
// ANTES
// =====================================================================================================================
const OUT = { street: ['Dia de jogo', 'A rua do estádio vai enchendo'], bus: ['O ônibus chegou', ''], gates: ['Catraca', 'A torcida entra'] };
/** Rua, catraca, ônibus e aquecimento, antes de os times entrarem. Em 2× só o aquecimento, curto; em 4× nada (a entrada já não roda). */
function* before(S, X) {
  const { D, M } = S, st = M.state, m = st?.match; if (!DAY.on.before || S.mode > 1 || !m) return false; const U = rule(), big = bigDay(st), home = M.my === 0, K = ['street', 'bus', 'gates'];
  const beats = !S.full ? [] : big ? K : [K[DAY.memo.pre++ % 3]]; X.day = { extras: [], big }; D.noChase = true; for (const p of D.P) if (p.i <= AS2 && !p.out) D.actors.setActive(p.i, false);      // ninguém em campo ainda
  if (S.full) amb('fill', big ? 0.32 : 0.5); let was = null;
  for (const k of beats) {
    const q = amb('outside', k, { my: M.my, home, level: M.level, big, aspect: M.aspect, pace: S.mode }); if (!q) continue; if (was) say(S, was, { on: false }); was = k;
    recap(S, OUT[k][0], k === 'bus' ? club(S) : OUT[k][1]); say(S, k, { on: true, near: q.near ?? 0.8, home, big, ...(q.cue || {}) });
    S.cut(view('rua', { eye: q.eye, see: () => q.see, drift: q.drift || [0, 0, 0], m: q.m || [0.04, 0.06], fov: q.fov || [12, 66], lag: 99, sway: 0.25, near: 0.3 })); yield S.T(q.T || (big ? 1.75 : 1.95), 1.3);
  }
  if (was) { amb('inside'); say(S, was, { on: false }); }
  if (S.full) amb('arrive', big ? 11 : 9);
  yield* warmup(S, X, U, big);
  // Entrega para a entrada dos times: tudo limpo e a legenda da casa de volta.
  endBefore(S, X); recap(S, ...Object.values(M.caption('entrance', X) || { title: '', text: '' }), 'entrance'); return true;
}
function endBefore(S, X) { const { D } = S, q = X.day; if (!q || q.done) return; q.done = true; q.alive = false; amb('toss', null); const Bl = D.ball; if (Bl.owner) { D.actors.hold?.(Bl.owner.i, false); Bl.owner = null; } Bl.put(0, 0); Bl.dead = true; tidy(S); off(S, q.extras); if (q.warm) say(S, 'before', { on: false }); }

/** Aquecimento no gramado: roda de bobinho, goleiro com o preparador, dupla trotando, o rival na ginástica, o trio de arbitragem soltando as pernas. */
function* warmup(S, X, U, big) {
  const { D, M } = S, b = U.b, my = M.my, q = X.day, h = -D.dir(my), h2 = -D.dir(1 - my), L = S.team(my, true), O = S.team(1 - my, true), gk = L.find((p) => p.gk), gk2 = O.find((p) => p.gk), F = L.filter((p) => !p.gk), ring = F.slice(0, 6), mids = F.slice(6, 8), pair = F.slice(8), n = ring.length;
  for (const p of D.P) if (p.i <= AS2 && !p.out) D.actors.setActive(p.i, true); q.warm = true; q.alive = true; recap(S, 'Aquecimento', club(S)); say(S, 'before', { on: true, near: 0.75, big });
  // Bobinho: seis na roda, dois no meio correndo atrás da bola.
  const c = inside(U, h * U.gx * 0.34, U.bz * 0.28), r = 2.75 * b; ring.forEach((p, i) => { const a = i / n * PI * 2 + 0.3; set(S, p, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + PI); S.hold(p, c); }); const Bl = D.ball;
  mids.forEach((p, i) => { set(S, p, c.x + (i ? 0.7 : -0.6) * b, c.z + (i ? -0.5 : 0.6) * b, i * PI); p.lock = 0; S.go(p, c.x, c.z, U.V.jog * 1.15, { stop: 0.5 * b, free: true, fn: (_a, t) => { t.x = c.x + clamp(Bl.x - c.x, -r * 0.8, r * 0.8) * (i ? 0.75 : 0.5); t.z = c.z + clamp(Bl.z - c.z, -r * 0.8, r * 0.8) * (i ? 0.75 : 0.5); } }); });
  const pass = (i) => { if (!q.alive || !ring[i]) return; const p = ring[i], j = (i + 2 + (D.rand() < 0.5 ? 1 : 0)) % n, to = ring[j]; D.give(p); p.lock = 0; const r0 = act(S, p, 'pass', { toward: to, power: 0.3 }, 0); D.at(r0.contact || 0.24, () => { if (!q.alive || Bl.owner !== p) return; D.emit('kick', { power: 0.3, x: D.sx() }); const T = Bl.roll(to.x - Math.sin(ang(p, to)) * 0.4 * b, to.z - Math.cos(ang(p, to)) * 0.4 * b, 3.4); D.at(T + 0.06, () => pass(j)); }); }; if (n > 2) { Bl.put(ring[0].x, ring[0].z); pass(0); }
  // Goleiro e preparador: a bola é a de treino (some com a cena).
  const pg = extra(S, AUX, 'staff', my), kx = h * (U.gx - 0.35 * b); if (pg) q.extras.push(pg); if (gk) { set(S, gk, kx, 0, h > 0 ? -PI / 2 : PI / 2, 'keeper'); gk.low = false; } if (pg) set(S, pg, h * (U.spot - 0.6 * b), 0.5 * b, h > 0 ? PI / 2 : -PI / 2);
  const drill = (k, g = q.gen) => { if (!q.alive || g !== q.gen || !gk || !pg) return; const sd = k % 2 ? 1 : -1, T = 0.62, r0 = act(S, pg, 'shot', { toward: gk, power: 0.5 }, 0); D.at(r0.contact || 0.4, () => { if (!q.alive || g !== q.gen) return; const y = (0.5 + 0.9 * (k % 3) / 2) * b, to = [kx - h * 0.25 * b, y, sd * 1.7 * b]; amb('toss', { from: [pg.x + h * 0.7 * b, 0.2 * b, pg.z], to, T, lift: 0.5 * b, hold: 0.9 }); gk.lock = 0; actAny(S, gk, ['gk-dive', 'dive'], { side: -sd * h, reach: 1.7 * b, height: clamp(y / U.gh, 0, 1), contact: T, hold: 1, toward: { x: to[0], z: to[2] } }, 2.2); }); D.at(3.3, () => drill(k + 1, g)); }; q.gen = 0; D.at(0.25, () => drill(0));
  // Dupla trotando com os braços girando, do meio para a ponta.
  pair.forEach((p, i) => { const z = U.bz - (1.3 + i * 1.1) * b, a = inside(U, h * U.gx * 0.08, z), e = inside(U, h * U.gx * 0.78, z); set(S, p, a.x, a.z, h * PI / 2, 'warm'); S.go(p, e.x, e.z, U.V.jog * 0.9, { free: true }); });
  // O rival faz ginástica em duas fileiras, de frente para o treinador dele.
  const co2 = D.P[COACH + (1 - my)], co = D.P[COACH + my], bx = h2 * U.gx * 0.3, G = O.filter((p) => !p.gk); G.forEach((p, i) => { const row = i % 2, k = (i >> 1) - (G.length / 4 - 0.5); set(S, p, bx + h2 * (2.4 + row * 1.5) * b, k * 1.35 * b - U.bz * 0.12, h2 > 0 ? -PI / 2 : PI / 2); poseAny(S, p, row ? ['jacks', 'sh-warm-arms'] : ['knees-high', 'sh-warm-gate'], { fade: 0.2 }); });
  if (gk2) { set(S, gk2, h2 * (U.gx - 0.35 * b), 0, h2 > 0 ? -PI / 2 : PI / 2, 'keeper'); gk2.low = false; D.at(0.6, () => q.alive && actAny(S, gk2, ['gk-touch-bar', 'gk-ready', 'jump'], {}, 0)); }
  for (const [p, x, z, f] of [[co2, bx, -U.bz * 0.12, h2 > 0 ? PI / 2 : -PI / 2], [co, c.x - h * 4.6 * b, c.z - 1.2 * b, h > 0 ? PI / 2 : -PI / 2]]) if (p && !p.out) { S.used.add(p.i); S.put(p, x, z, f, 'play'); S.hold(p, { x: x + Math.sin(f), z: z + Math.cos(f) }); } D.at(0.5, () => { if (q.alive) { actAny(S, co2, ['c-count', 'coach-push-up'], {}, 0); actAny(S, co, ['c-clap', 'coach-eyes'], {}, 0); } });
  // Trio de arbitragem solta as pernas na lateral de lá.
  [REF, AS1, AS2].forEach((i, k) => { const p = D.P[i], z = -U.bz + 1.3 * b, x0 = -h * U.gx * 0.1 - k * 1.2 * b * -h; if (p.out) return; S.put(p, x0, z, -h * PI / 2, 'play'); S.go(p, x0 - h * U.gx * 0.5, z, U.V.jog * 0.85, { free: true }); });
  D.warm(0.6);
  // Plano 1: a roda na frente, o resto do campo e a arquibancada enchendo ao fundo.
  S.cut(lo(S, U, c, h * 0.42, { d: 11.5, h: 1.9, w: 3.9, t: 2.5, y: 1.0, skip: D.P, clip: 0.2, move: { az: -h * 0.05, d: -0.35 } })); yield S.T(big ? 2.1 : 2.0, 1.35);
  // Plano 2 (só no ritmo normal): o goleiro voa.
  if (S.full && big && gk && pg) { say(S, 'before', { on: true, near: 1, big, step: 'keeper' }); S.cut(lo(S, U, { x: kx - h * 1.2 * b, z: 0 }, h * (PI / 2 - 0.62) + PI, { d: 8.5, h: 1.05, w: 2.9, t: 1.75, y: 1.05, skip: D.P, clip: 0.2, move: { d: -0.3 } })); q.gen++; D.at(0.05, () => drill(1)); yield 1.8; }
}

// =====================================================================================================================
// INTERVALO
// =====================================================================================================================
/** Um quadro só, depois que os times desceram: irrigadores ligados, reservas trotando com o preparador e o telão (ou o radinho) dando a rodada. Só em 1×. */
function* interval(S, X) {
  const { D, M } = S; if (!DAY.on.half || !S.full) return; const U = rule(), b = U.b, my = M.my, sb = my ? 1 : -1, z = U.warm ? -U.warm.z : -U.bz + 1.5 * b, xc = U.warm ? U.warm.x : U.gx * 0.4, K = [SPARE, SPARE + 1, SPARE + 2], q = X.day = { extras: [] };
  const subs = K.map((i) => extra(S, i, 'sub', my)).filter(Boolean), pf = extra(S, AUX, 'staff', my); q.extras.push(...subs, pf); for (const p of D.P) if (p.i <= AS2 && !p.out) { p.task = null; D.actors.setActive(p.i, false); }      // os times já estão no vestiário
  subs.forEach((p, k) => { const x0 = sb * (xc - 5 * b + k * 1.25 * b); set(S, p, x0, z + (k % 2) * 0.5 * b, sb * PI / 2, 'warm'); S.go(p, x0 + sb * 9 * b, z + (k % 2) * 0.5 * b, U.V.jog * 0.9, { free: true }); });
  if (pf) { const x0 = sb * (xc - 6.5 * b); S.put(pf, x0, z + 1.1 * b, sb * PI / 2, 'play'); S.go(pf, x0 + sb * 8 * b, z + 1.1 * b, U.V.jog * 0.8, { free: true }); D.at(0.4, () => actAny(S, pf, ['c-clap', 'c-count', 'coach-push-up'], {}, 0)); }
  D.warm(0.5); amb('break', true); const sc = amb('screen'), see = [[sb * (xc + 7 * b), 0, z - 0.5 * b], [sb * (xc - 9 * b), 0, z], [sb * U.gx * 0.62, 0, U.bz * 0.5], [-sb * U.gx * 0.1, 0, U.bz * 0.35]]; if (sc) see.push([sc.x, sc.y, sc.z]); else see.push([sb * U.gx * 0.4, 5.5 * b, -U.bz - 3 * b]);
  say(S, 'subs', { on: true, side: side(my), x: sb * 0.5 });
  S.cut(view('intervalo', { eye: [-sb * U.gx * 0.3, Math.max(5 * b, U.gx * 0.3), U.bz * 1.25], see: () => see, drift: [sb * 0.5 * U.f, -0.12 * U.f, 0], m: [0.03, 0.05], fov: [16, 70], lag: 99, sway: 0.2, near: 0.3 })); yield 1.65;
}
function endInterval(S, X) { const q = X.day; if (!q || q.done) return; q.done = true; say(S, 'subs', { on: false }); off(S, q.extras); for (const p of S.D.P) if (p.i <= AS2 && !p.out) S.D.actors.setActive(p.i, true); }

// =====================================================================================================================
// DEPOIS
// =====================================================================================================================
/** O que vem depois da cena de fim de jogo da casa: volta olímpica em vitória grande, vaia em derrota feia em casa, troca de camisa de vez em quando. */
function* after(S, X) {
  const { D, M } = S, my = M.my, m = M.state?.match, sc = m?.score || [0, 0], d = sc[my] - sc[1 - my], fate = X.dayFate; if (!DAY.on.after || S.mode > 1) return; const U = rule(), heat = M.state?.supporters?.heat ?? 20;
  const big = d >= 3 || (d > 0 && !!(m?.stakes?.derby || m?.stakes?.decisive)), boo = d < 0 && my === 0 && (d <= -2 || heat >= 70) && !m?.atmosphere?.closedDoors; X.day = { extras: [], fate };
  say(S, 'verdict', { mood: boo ? 'boo' : d < 0 ? 'applause' : d > 0 ? 'party' : 'applause', result: d > 0 ? 'W' : d < 0 ? 'L' : 'D', side: side(my), big });
  if (fate) return;                                // título, acesso e queda têm cena própria, logo em seguida
  if (big) { X.dayNext = 'day-lap'; return; }      // a volta olímpica também: a tela só espera 20 s pelo fim de jogo, contados do apito
  if (boo) { yield* boos(S, X, U); return; }
  if (S.full && DAY.memo.swap++ % 3 === 0) yield* shirts(S, X, U);
}
function endAfter(S, X, skipped) {
  const q = X.day; if (q && !q.done) { q.done = true; q.alive = false; amb('shirtsBack'); S.M.thing('cup', null); for (const p of S.D.P) if (p.i <= AS2) S.M.prop(p.i, 'none'); off(S, q.extras); if (q.lap) say(S, 'lap', { on: false }); }
  // Cerimônia e volta olímpica entram como cena própria, depois desta: não cabem no tempo que a tela espera pelo fim de jogo. Quem pulou o fim de jogo
  // não quer volta olímpica nem a cena da queda; título e acesso são uma vez por temporada e começam assim mesmo (mais um toque pula).
  const f = X.dayFate, next = f ? { title: 'day-title', promotion: 'day-up', relegation: 'day-down' }[f] : X.dayNext; if (next && DAY.on.ceremony && S.mode < 2 && !X.dayAsked && (!skipped || f === 'title' || f === 'promotion')) { X.dayAsked = true; amb('queue', next, { t: S.M.my, fate: f || null }); }
}

/** Dois que se respeitam trocam de camisa: o abraço e, depois do corte, cada um com a do outro, saindo juntos. */
function* shirts(S, X, U) {
  const { D, M } = S, b = U.b, a = S.team(M.my)[3], o = S.team(1 - M.my)[4]; if (!a || !o) return; const c = inside(U, U.gx * 0.12, U.bz * 0.18); tidy(S); recap(S, 'Troca de camisa', 'Respeito'); say(S, 'shirts', {});
  set(S, a, c.x - 0.9 * b, c.z, PI / 2); set(S, o, c.x + 0.9 * b, c.z, -PI / 2); a.low = o.low = false; go(S, a, c.x - 0.34 * b, c.z, U.V.walk); go(S, o, c.x + 0.34 * b, c.z, U.V.walk); D.warm(0.25); D.at(0.3, () => { act(S, a, 'hug', { toward: o, mate: o.i }, 1.2); act(S, o, 'hug', { toward: a, mate: a.i }, 1.2); });
  S.cut(lo(S, U, c, 0.3, { d: 6.8, h: 1.0, w: 1.5, t: 1.4, y: 1.15, skip: [a, o], move: { d: -0.3 } })); yield S.T(1.25, 0.9);
  amb('shirts', a.i, o.i); set(S, a, c.x - 0.36 * b, c.z + 0.6 * b, 0); set(S, o, c.x + 0.36 * b, c.z + 0.6 * b, 0); a.low = o.low = false; go(S, a, c.x - 0.36 * b, c.z + 6 * b, U.V.walk * 0.85); go(S, o, c.x + 0.36 * b, c.z + 6 * b, U.V.walk * 0.85); D.warm(0.3); D.at(0.35, () => actAny(S, o, ['pat-back', 'clap'], { toward: a, mate: a.i }, 0));
  S.cut(lo(S, U, { x: c.x, z: c.z + 1.6 * b }, 0.12, { d: 5.6, h: 1.15, w: 1.25, t: 1.35, y: 1.2, skip: [a, o], clip: 0.3, sweep: { x: 0, z: 1.2 * b } })); yield S.T(1.5, 1.0);
}
/** Derrota feia em casa: a torcida vaia e vai embora, o time sai de cabeça baixa. */
function* boos(S, X, U) {
  const { D, M } = S, b = U.b, my = M.my, F = S.front(my), [nx, nz] = F.n, [ux, uz] = F.u, L = S.team(my).slice(0, 5); tidy(S); recap(S, 'Vaia', club(S)); say(S, 'boo', { side: side(my) });
  M.stage('mood', { side: side(my), name: 'boo' }); M.stage('exit', { side: side(my), k: 0.7, rate: 60 }); D.at(1.0, () => M.stage('mood', { side: side(my), name: 'boo' }));
  L.forEach((p, i) => { const k = (i - 2) * 1.5 * b, q = around(U, F.x + nx * (2.2 + (i % 2) * 0.9) * b + ux * (k + 2.5 * b), F.z + nz * (2.2 + (i % 2) * 0.9) * b + uz * (k + 2.5 * b)); set(S, p, q.x, q.z, F.a + PI / 2 + PI, 'sh-walk-sad'); S.go(p, q.x - ux * 7 * b, q.z - uz * 7 * b, U.V.walk * 0.8, { free: true }); }); D.warm(0.4);
  S.cut(fans(F, { d: 12 * b, h: 1.6 * b, w: S.wide(3.4 * b), t: 2.1 * b, y: 1.7 * b, skip: L, move: { w: -0.03 } })); yield S.T(2.0, 1.3);
}

/**
 * Volta olímpica: o time dá a volta no gramado saudando a arquibancada. Três trechos com corte entre eles (a volta inteira não cabe numa cena, menos ainda
 * na proporção real): a lateral de lá, a frente da torcida mais animada e a saída aberta. o: { cup: a taça vai na mão do capitão, win: 'title' | 'promotion' }.
 */
export function* lapOfHonor(S, X, U, o = {}) {
  const { D, M } = S, b = U.b, t = M.my, C = cap(S, t), L = S.team(t, true).filter((p) => p !== C), q = X.day || (X.day = { extras: [] }); if (!C) return; const st = M.state, col = st?.club?.colors || {};
  q.lap = true; q.alive = true; tidy(S); recap(S, 'Volta olímpica', club(S, t)); say(S, 'lap', { on: true, near: 1, side: side(t), ...(o.win ? { win: o.win } : {}) }); M.mood(t, 'win'); M.show(t);
  for (const p of D.P) if (p.t === 1 - t && p.i < 22 && !p.out) D.actors.setActive(p.i, false);      // o rival já desceu
  S.officials(0); for (const i of [REF, AS1, AS2]) if (!D.P[i].out) D.actors.setActive(i, false);
  const flag = L[0], cupAt = () => { if (!o.cup) return; const h = D.actors.handPoint(C.i, D.v); M.thing('cup', { x: h.x, y: h.y - 0.12 * b, z: h.z, ry: C.facing }); };
  const run = function* (T) { const e = D.t + T; yield () => { cupAt(); return D.t >= e; }; };
  /** O bloco em marcha: capitão na frente, os outros em duas colunas soltas atrás. (x, z): onde o capitão começa; f: rumo; L0: quanto correm. */
  const pack = (x, z, f, L0, v = U.V.jog * 1.12) => {
    const sx = Math.sin(f), cx = Math.cos(f), at = (k, w) => ({ x: x - sx * k + cx * w, z: z - cx * k - sx * w }), to = (p) => ({ x: p.x + sx * L0, z: p.z + cx * L0 });
    { const a = at(0, 0), e = to(a); set(S, C, a.x, a.z, f, o.cup ? 'sh-cup-run' : 'play'); C.low = !!o.cup; S.go(C, e.x, e.z, v, { free: true }); }
    L.forEach((p, i) => { const a = at((1.3 + (i >> 1) * 1.2) * b, ((i % 2 ? 1 : -1) * (0.75 + (i % 3) * 0.22)) * b), e = to(a); set(S, p, a.x, a.z, f); p.low = false; S.go(p, e.x, e.z, v * (0.96 + (i % 3) * 0.03), { free: true }); D.at(0.15 + i * 0.11, () => q.alive && S.act(p, ['applaud-high', 'run-arms', 'wave-fans', 'run-spin'][i % 4], {}, 0)); });
    if (flag && !o.cup) M.prop(flag.i, 'flag', { color: col.primary || '#0b7a80', color2: col.secondary || '#f2c14e' });
  };
  // 1. Pela lateral de lá, com a arquibancada principal ao fundo.
  const z1 = -U.bz + 1.2 * b, x1 = -U.gx * 0.18; pack(x1, z1, PI / 2, 9 * b); D.warm(0.5); cupAt();
  S.cut(lo(S, U, C, 0.3, { d: 10.5, h: 1.05, w: 3.1, t: 1.9, y: 1.3, lead: 0.2, skip: [C, ...L], sweep: { x: 5 * b, z: 0 } })); yield* run(S.T(1.9, 1.3));
  // 2. Diante do setor mais animado: o povo desce para a mureta.
  const F = S.front(t), [nx, nz] = F.n, [ux, uz] = F.u, s2 = around(U, F.x + nx * 2.0 * b - ux * 5 * b, F.z + nz * 2.0 * b - uz * 5 * b); M.stage('hurry', { side: side(t) }); M.mood(t, 'party'); pack(s2.x, s2.z, Math.atan2(ux, uz), 9 * b, U.V.jog); D.warm(0.5); cupAt(); say(S, 'thanks', { side: side(t), x: clamp(F.x / U.gx, -1, 1) });
  S.cut(fans(F, { d: 13 * b, h: 1.7 * b, w: S.wide(4.2 * b), t: 2.4 * b, y: 1.6 * b, az: 0.3, skip: [C, ...L], move: { w: -0.04 } })); yield* run(S.T(2.0, 1.35));
  // 3. A saída aberta: o bloco inteiro e o estádio em festa.
  if (S.full) { const z3 = U.bz - 1.4 * b, x3 = U.gx * 0.3; pack(x3, z3, -PI / 2, 10 * b); D.warm(0.5); cupAt(); D.onCrowd?.('goal', { side: side(t) }); S.cut(shot('volta', { at: C, from: { az: -0.5, d: 17 * b + 4 * U.f, h: 5.5 * b + 2.5 * U.f }, free: true, w: 6.5 * b, t: 4.2 * b, y: 1.2 * b, clip: 0.2, lag: 5, skip: [C, ...L], move: { az: 0.06 } })); yield* run(1.9); }
  q.alive = false;
}

// =====================================================================================================================
// CERIMÔNIAS (cenas próprias: 'day-title', 'day-up', 'day-down')
// =====================================================================================================================
const spots = (S, U) => amb('ceremony') || ceremonySpots(U, S.M.level, S.M.tunnel);
/** Título: palco no gramado, medalhas, a taça erguida com papel picado e fogos, a foto dos campeões e a volta olímpica com a taça. X: { t }. */
function* title(S, X) {
  const { D, M } = S, t = X.t ?? M.my, U = rule(), b = U.b, P = spots(S, U), st = P.stage, C = cap(S, t), L = S.team(t, true).filter((p) => p !== C), q = X.day = { extras: [], alive: true }; if (!C) return; D.noChase = true; D.scene = 'over';
  recap(S, 'É campeão!', club(S, t), 'day-title'); say(S, 'ceremony', { kind: 'title', step: 'stage', on: true, side: side(t), x: st.x, z: st.z }); amb('stage', { ...st, on: true }); tidy(S); D.ball.put(st.x + 6 * b, st.z + 6 * b); D.ball.dead = true; S.benches();
  for (const p of D.P) if ((p.t === 1 - t && p.i < 22) || (p.t === 2 && p.i <= AS2)) { if (!p.out) D.actors.setActive(p.i, false); }
  const boss = extra(S, DOC, 'staff', t), aide = extra(S, AUX2, 'staff', t), ph = [extra(S, FAN, 'photographer', t), extra(S, FAN + 1, 'photographer', t)].filter(Boolean); q.extras.push(boss, aide, ...ph); const front = st.z + st.d / 2, ry = st.ry || 0;
  // 1. Medalhas: a fila anda, o dirigente cumprimenta um por um ao pé do palco.
  const line = [...P.medals].reverse(), m0 = line[0], mf = m0.ry ?? PI / 2, who = [C, ...L].slice(0, line.length); who.forEach((p, i) => { const s = line[i]; set(S, p, s.x, s.z, s.ry ?? PI / 2); p.low = false; }); L.slice(line.length - 1).forEach((p, i) => set(S, p, st.x + (i - 1.5) * 0.9 * b, st.z - st.d / 2 - 1.2 * b, 0, i % 2 ? 'sh-clap' : 'party'));
  if (boss) set(S, boss, m0.x + Math.sin(mf) * 1.0 * b, m0.z + Math.cos(mf) * 1.0 * b, mf + PI); if (aide) set(S, aide, m0.x + Math.sin(mf) * 1.25 * b - Math.cos(mf) * 0.85 * b, m0.z + Math.cos(mf) * 1.25 * b + Math.sin(mf) * 0.85 * b, mf + PI - 0.4); D.warm(0.3); D.at(0.25, () => { act(S, boss, 'handshake', { mate: who[0].i }, 1.4); act(S, who[0], 'handshake', { mate: boss?.i ?? who[0].i }, 1.4); }); D.at(1.2, () => q.alive && who[1] && act(S, who[1], 'applaud-high', {}, 0));
  S.cut(lo(S, U, { x: m0.x + Math.sin(mf) * 0.5 * b, z: m0.z + Math.cos(mf) * 0.5 * b }, 0.42, { d: 7.2, h: 1.05, w: 1.75, t: 1.45, y: 1.2, skip: [...who, boss, aide], move: { az: -0.05, d: -0.25 } })); say(S, 'ceremony', { kind: 'title', step: 'medals', on: true }); yield S.T(2.0, 1.3);
  // 2. A taça: o time em cima e em volta do palco, o capitão recebe e ergue. Papel picado, fogos, câmera lenta.
  const up = (p, x, z, f, pz, o) => { set(S, p, x, z, f, pz, o); D.actors.setBase?.(p.i, st.h); }, row = L.slice(0, 6), rest = L.slice(6);
  up(C, st.x, st.z + st.d * 0.18, ry, 'sh-cup-hold'); row.forEach((p, i) => up(p, st.x + (i - 2.5) * 0.74 * b + (i > 2 ? 0.5 : -0.5) * b, st.z - st.d * 0.2, ry, i % 2 ? 'party' : 'sh-wave-arms')); rest.forEach((p, i) => set(S, p, st.x + (i % 2 ? 1 : -1) * (st.w / 2 + (0.7 + (i >> 1) * 0.8) * b), front - 0.4 * b, ry, 'party'));
  if (boss) { up(boss, st.x - 0.95 * b, st.z + st.d * 0.18, ry + PI / 2, 'play'); boss.low = false; } if (aide) off(S, [aide]);
  const cupAt = () => { const h = D.actors.handPoint(C.i, D.v); M.thing('cup', { x: h.x, y: h.y - 0.12 * b, z: h.z, ry: C.facing }); }, run = function* (T) { const e = D.t + T; yield () => { cupAt(); return D.t >= e; }; };
  D.warm(0.3); cupAt(); const lift = act(S, C, 'cup-lift', {}); if (boss) actAny(S, boss, ['clap', 'sh-clap'], {}, 0);
  S.cut(lo(S, U, { x: st.x, z: st.z }, ry + 0.14, { d: 9, h: 0.8, w: 2.6, t: 1.9, y: 1.45 + st.h / b, skip: [C, ...L, boss], move: { d: -0.3 } })); say(S, 'ceremony', { kind: 'title', step: 'cup', on: true }); yield* run(Math.max(0.9, (lift.contact || 1.5) - 0.15));
  amb('confetti', P.confetti, 6); D.onCrowd?.('goal', { side: side(t) }); D.onCrowd?.('entrance'); M.show(t); M.mood(t, 'win'); if (S.full) { S.slow(0.5); yield* run(0.9); S.slow(1); } yield* run(S.T(1.3, 0.9));
  // 3. A foto dos campeões: fotógrafos de costas, o clarão.
  if (S.full) {
    const ph0 = P.photo, back = [C, ...L].slice(0, 6), low0 = L.slice(5); back.forEach((p, i) => up(p, st.x + (i - 2.5) * 0.58 * b, st.z, ry, p === C ? 'sh-cup-hold' : 'sh-photo-stand')); low0.forEach((p, i) => set(S, p, st.x + (i - (low0.length - 1) / 2) * 0.62 * b, front + 0.55 * b, ry, 'sh-photo-squat'));
    ph.forEach((p, i) => { set(S, p, ph0.x + (i ? 1.1 : -1.0) * b, ph0.z + 0.6 * b, ry + PI); D.at(0.3 + i * 0.25, () => q.alive && actAny(S, p, ['photo-click', 'clap'], {}, 0)); }); if (boss) off(S, [boss]); D.warm(0.3); cupAt();
    S.cut(lo(S, U, { x: st.x, z: st.z + 0.9 * b }, ry, { d: 8.2, h: 1.2, w: 2.4, t: 1.6, y: 1.1 + st.h / b * 0.5, clip: 0.5, sway: 0, skip: [C, ...L, ...ph] })); say(S, 'ceremony', { kind: 'title', step: 'photo', on: true }); yield* run(0.75); D.emit('camera', {}); amb('flash'); yield* run(0.95);
    off(S, ph);
  }
  // 4. A volta olímpica com a taça.
  for (const p of [C, ...L]) D.actors.setBase?.(p.i, null); yield* lapOfHonor(S, X, U, { cup: true, win: 'title' });
}
const endCeremony = (S, X) => { const q = X.day; if (!q || q.done) return; q.done = true; q.alive = false; const { D, M } = S; M.thing('cup', null); amb('stage', null); for (const p of D.P) { if (p.i <= AS2) { M.prop(p.i, 'none'); p.lock = 0; p.task = null; } D.actors.setBase?.(p.i, null); } off(S, q.extras); if (q.lap) say(S, 'lap', { on: false }); if (X.fate) say(S, 'ceremony', { kind: X.fate, on: false }); D.scene = 'over'; for (const p of S.team(S.M.my, true)) D.stance(p, X.fate === 'relegation' ? 'play' : 'party'); };

/** Acesso: festa no alambrado com a torcida descendo, um em cima do travessão, e a volta olímpica com a bandeira. X: { t }. */
function* promotion(S, X) {
  const { D, M } = S, t = X.t ?? M.my, U = rule(), b = U.b, L = S.team(t, true), F = S.front(t), [nx, nz] = F.n, [ux, uz] = F.u, q = X.day = { extras: [], alive: true, kind: 'promotion' }; if (!L.length) return; D.noChase = true; D.scene = 'over'; tidy(S); S.benches();
  recap(S, 'Subiu!', club(S, t), 'day-up'); say(S, 'ceremony', { kind: 'promotion', step: 'fence', on: true, side: side(t), x: clamp(F.x / U.gx, -1, 1) }); for (const p of D.P) if ((p.t === 1 - t && p.i < 22) || (p.t === 2 && p.i <= AS2)) { if (!p.out) D.actors.setActive(p.i, false); }
  // 1. No alambrado: o time corre para a torcida, que desce até a mureta.
  M.stage('hurry', { side: side(t) }); M.mood(t, 'win'); M.show(t); D.onCrowd?.('goal', { side: side(t) });
  L.forEach((p, i) => { const k = (i - (L.length - 1) / 2) * 0.86 * b, e = around(U, F.x + nx * (0.75 + (i % 2) * 0.7) * b + ux * k, F.z + nz * (0.75 + (i % 2) * 0.7) * b + uz * k), a = around(U, e.x + nx * 6.5 * b, e.z + nz * 6.5 * b); set(S, p, a.x, a.z, F.a + PI); p.low = false; S.go(p, e.x, e.z, U.V.fast * (0.9 + (i % 4) * 0.05), { stop: 0.12, free: true }); if (i % 3 === 0) S.act(p, i % 2 ? 'run-spin' : 'run-arms', {}, 0); D.at(1.2 + (i % 5) * 0.08, () => q.alive && pose(S, p, ['party', 'sh-wave-arms', 'party', 'sh-clap'][i % 4], { high: 1, fade: 0.3 })); }); D.warm(0.5);
  S.cut(shot('alambrado', { at: { x: F.x + nx * 1.1 * b, z: F.z + nz * 1.1 * b }, from: { az: F.a + 0.34, d: 14 * b, h: 1.7 * b }, w: 3.7 * b, t: 2.3 * b, y: 1.6 * b, clip: 0.25, skip: L, move: { d: -0.8 * b } })); yield S.T(2.4, 1.6);
  // 2. Um sobe no travessão do gol mais perto da festa e rege a arquibancada.
  const gs = Math.sign(F.x) || 1, hero = L.find((p) => !p.gk && p !== cap(S, t)) || L[0], gx = gs * U.gx, mates = L.filter((p) => p !== hero).slice(0, 5); if (S.full) {
    set(S, hero, gx - gs * 0.05 * b, 0.25 * b, gs > 0 ? -PI / 2 : PI / 2, 'sit', { fade: 0.01 }); D.actors.setBase?.(hero.i, U.gh - 0.52 * b); mates.forEach((p, i) => set(S, p, gx - gs * (1.6 + (i % 2) * 0.9) * b, (i - 2) * 1.05 * b, gs > 0 ? PI / 2 : -PI / 2, i % 2 ? 'party' : 'sh-wave-arms')); D.warm(0.3); D.at(0.3, () => q.alive && actAny(S, hero, ['maestro', 'raise-crowd', 'wave-fans'], {}, 0));
    S.cut(lo(S, U, { x: gx - gs * 0.6 * b, z: 0 }, gs * (PI / 2 - 0.5) + PI, { d: 8.5, h: 0.9, w: 2.7, t: 2.0, y: 1.55, skip: [hero, ...mates], clip: 0.2, move: { az: gs * 0.05, d: -0.25 } })); say(S, 'ceremony', { kind: 'promotion', step: 'crossbar', on: true, x: gs }); yield 2.0; D.actors.setBase?.(hero.i, null); pose(S, hero, 'play'); hero.low = false;
  }
  // 3. A volta olímpica com a bandeira do clube.
  yield* lapOfHonor(S, X, U, { win: 'promotion' });
}

/** Queda: o silêncio, gente no chão, a arquibancada indo embora, um que levanta o outro. X: { t }. */
function* relegation(S, X) {
  const { D, M } = S, t = X.t ?? M.my, U = rule(), b = U.b, L = S.team(t, true), q = X.day = { extras: [], alive: true, kind: 'relegation' }, F = S.front(t); if (L.length < 3) return; D.noChase = true; D.scene = 'over'; tidy(S); S.benches(); S.officials(U.gx * 0.7);
  recap(S, 'Rebaixado', club(S, t), 'day-down'); say(S, 'ceremony', { kind: 'relegation', step: 'silence', on: true, side: side(t) }); M.stage('mood', { side: side(t), name: 'hush' }); M.stage('exit', { side: side(t), k: 0.85, rate: 90 }); for (const p of D.P) if (p.t === 1 - t && p.i < 22 && !p.out) D.actors.setActive(p.i, false);
  // 1. O silêncio: um sentado no círculo central, os outros espalhados, ninguém fala.
  const [a, c2, e] = [L.find((p) => !p.gk) || L[0], L[4] || L[1], L[2]], c = inside(U, U.circle * 0.2, U.bz * 0.1), st = ['sh-hands-knees', 'sh-lie-grief', 'cs-hips', 'sh-sit-grief', 'cs-beaten'];
  L.forEach((p, i) => { const g = 2 * PI * i / L.length + 0.7, r = (3.2 + (i % 3) * 1.6) * b + U.circle * 0.4; if (p !== a) set(S, p, c.x + Math.sin(g) * r, c.z + Math.cos(g) * r * 0.7, g + 2.2, p.gk ? 'cs-beaten' : st[i % 5]); }); set(S, a, c.x, c.z, 0.3, 'sh-sit-grief'); D.warm(0.3);
  S.cut(lo(S, U, c, 0.3, { d: 10, h: 1.5, w: 3.2, t: 2.0, y: 0.7, skip: L, clip: 0.2, move: { d: -0.5, az: 0.04 } })); if (S.full) { yield 1.2; S.slow(0.7); yield 0.9; S.slow(1); } else yield 1.4;
  // 2. A arquibancada esvazia.
  M.stage('mood', { side: side(t), name: 'lost' }); S.cut(fans(F, { d: 15 * b, h: 2.6 * b, w: S.wide(4.6 * b), t: 3 * b, y: 2.4 * b, skip: L, move: { w: 0.04 } })); say(S, 'ceremony', { kind: 'relegation', step: 'leaving', on: true }); yield S.T(1.9, 1.3);
  // 3. O mais velho levanta o garoto, e os dois saem juntos.
  if (S.full) { set(S, a, c.x, c.z, 0.3, 'sh-sit-grief'); set(S, c2, c.x - 1.4 * b, c.z - 0.4 * b, PI / 2); c2.low = false; go(S, c2, c.x - 0.55 * b, c.z + 0.1 * b, U.V.walk); D.at(0.9, () => q.alive && pose(S, c2, 'sh-kneel-hug', { mate: a.i, fade: 0.3 })); if (e) set(S, e, c.x + 2.4 * b, c.z - 1.2 * b, -0.6, 'sh-hands-knees'); D.warm(0.3); S.cut(lo(S, U, { x: c.x - 0.2 * b, z: c.z }, -0.35, { d: 6.4, h: 0.85, w: 1.5, t: 1.3, y: 0.8, skip: [a, c2, e], move: { az: 0.05 } })); say(S, 'ceremony', { kind: 'relegation', step: 'consolation', on: true }); yield 2.4; }
}

// =====================================================================================================================
// Ligação com as cenas da casa
// =====================================================================================================================
/** Roda um pedaço do dia de jogo sem deixar que um erro dele derrube a cena da casa. */
function* safe(g, S, X, undo) { try { return yield* g; } catch (e) { console.warn('Dia de jogo: bloco desligado nesta cena.', e?.message || e); try { undo?.(S, X); } catch { /* segue */ } return false; } }
/** Volta olímpica de vitória grande, sem taça: cena própria. X: { t }. */
function* lapScene(S, X) { const { D } = S, U = rule(); X.day = { extras: [], alive: true, kind: 'lap' }; D.noChase = true; D.scene = 'over'; S.benches(); yield* lapOfHonor(S, X, U, {}); }
const NAMES = { 'day-title': title, 'day-up': promotion, 'day-down': relegation, 'day-lap': lapScene };
/** Legenda das cenas daqui (as da casa não conhecem estes nomes). */
export const dayCaption = (name, club0 = '') => ({ 'day-title': { title: 'É campeão!', text: club0 }, 'day-up': { title: 'Subiu!', text: club0 }, 'day-down': { title: 'Rebaixado', text: club0 }, 'day-lap': { title: 'Volta olímpica', text: club0 } }[name] || null);
/** Avisos dos ritos da casa: { type: 'day', what: 'huddle' | 'coin' | 'photo' | 'blessing' | 'handshake' | 'bath' | 'lap' }. */
const RITE_CUE = { huddle: 'huddle', coin: 'coin', 'team-photo': 'photo', blessing: 'blessing', farewell: 'handshake', bath: 'bath', lap: 'lap', defeat: 'defeat' };

/**
 * Embrulha as cenas da casa e registra as cerimônias. `SCENES` e `RITES` são as tabelas vivas de cutscenes.js e cutscenes-party.js; `hooks`, a parte desenhada.
 * Devolve quem desfaz tudo. Chamar duas vezes não embrulha duas vezes.
 */
export function installDay(SCENES, RITES, hooks = null) {
  DAY.hooks = hooks; const base = {}, rites = {}; for (const k of ['entrance', 'halftime', 'fulltime']) { const f = SCENES[k]; base[k] = f?.dayBase || f; }
  const wrap = (k, fn, end) => { if (!base[k]) return; const b = base[k], w = function* (S, X = {}) { yield* fn(b, S, X); }; w.end = (S, X, skipped) => { try { end(S, X || {}, skipped); } catch (e) { console.warn('Dia de jogo:', e?.message || e); } b.end?.(S, X, skipped); }; w.dayBase = b; if (b.pt) w.pt = b.pt; SCENES[k] = w; };
  wrap('entrance', function* (b, S, X) { yield* safe(before(S, X), S, X, endBefore); say(S, 'tunnel', { on: true }); yield* b(S, X); }, (S, X) => { if (X.day && !X.day.done) { amb('inside'); endBefore(S, X); } amb('arrive', 0); say(S, 'tunnel', { on: false }); });
  wrap('halftime', function* (b, S, X) { yield* b(S, X); yield* safe(interval(S, X), S, X, endInterval); }, (S, X) => endInterval(S, X));
  wrap('fulltime', function* (b, S, X) { const f = X.dayFate = fateOf(S, X); if (f && DAY.on.ceremony && S.mode < 2) X.cup = false; /* a taça e a volta ficam com a cerimônia */ yield* b(S, X); yield* safe(after(S, X), S, X); }, (S, X, skipped) => endAfter(S, X, skipped));
  for (const [k, fn] of Object.entries(NAMES)) { const w = function* (S, X = {}) { X.fate = X.fate || { 'day-title': 'title', 'day-up': 'promotion', 'day-down': 'relegation' }[k] || null; yield* fn(S, X); }; w.end = endCeremony; w.day = true; SCENES[k] = w; }
  if (RITES) for (const [k, what] of Object.entries(RITE_CUE)) { const f = RITES[k]; if (!f) continue; const b = f.dayBase || f, w = function* (S, X = {}) { const t = X.t ?? S.M.my; say(S, what, { side: side(t), ...(what === 'lap' ? { on: true, near: 1, ...(S.M.state?.match?.stakes?.decisive === 'title' ? { win: 'title' } : {}) } : {}) }); try { yield* b(S, X); } finally { if (what === 'lap') say(S, what, { on: false }); } }; w.end = b.end; w.pt = b.pt; w.dayBase = b; rites[k] = b; RITES[k] = w; }
  return () => { for (const k in base) if (SCENES[k]?.dayBase === base[k]) SCENES[k] = base[k]; for (const k in NAMES) if (SCENES[k]?.day) delete SCENES[k]; if (RITES) for (const k in rites) if (RITES[k]?.dayBase === rites[k]) RITES[k] = rites[k]; if (DAY.hooks === hooks) DAY.hooks = null; };
}
