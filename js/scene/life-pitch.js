// Treino: cada exercício é uma Task que comanda jogadores e bolas; a sessão distribui o elenco, apita e troca os grupos.
import { Builder } from './geo.js';
import { goal, cone, figure, bench, INK, WHITE, line } from './props.js';
import { GO, clamp } from './life-core.js';
import { contactSpot } from './moves-play.js';
import { RUNS } from './moves-daily.js';
import { WEEK, weekScenes, canPlay, nameOf } from './moves-daily-week.js';

const PI = Math.PI, ang = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0);
const INKED = { technical: 'técnico', physical: 'físico', balanced: 'equilibrado', rest: 'regenerativo' };
export const FOCUS_NAME = INKED;
/** "Maestro, Tatu e Bola". Acima de `max`, resume. */
export function names(list, max = 3) { const n = list.map((p) => p.name).filter(Boolean); if (!n.length) return 'O grupo'; if (n.length > max) return `${n.slice(0, max - 1).join(', ')} e mais ${n.length - max + 1}`; return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0]; }
const verb = (list, one, many) => (list.length > 1 ? many : one);

/** Veste uma pose com que se pode andar (mão na cintura, cabeça baixa, aquecimento): a locomoção continua por baixo. */
export const wear = (p, name, o) => { p.s.actors.setStance(p.i, name, o); p.st = 'play'; };
const PASSES = ['pass-inside', 'pass-inside', 'pass-firm', 'pass-outside', 'pass-first', 'pass-no-look', 'pass-heel'], TRAPS = ['trap-inside', 'trap-sole', 'trap-inside', 'trap-outside', 'control'], DODGE = ['step-over', 'body-feint', 'croqueta', 'drag-back', 'step-over', 'cut-inside'], JOY = ['fist', 'arms', 'point'];
/** Cansaço de quem acabou um esforço: mão no joelho, na cintura ou na cabeça. */
const winded = (p) => p.pick(['panting', 'hips-tired', 'hips-tired', 'head-tired']);
/** Põe o ator no lugar exato para o gesto tocar a bola em (bX, bZ), virado para o alvo; devolve { x, z, f }. Coordenadas do lote. */
function stand(p, name, bX, bZ, tX, tZ) { const q = p.s.actors.startFor?.(p.i, name, p.to(bX, bZ), p.to(tX, tZ)); return q ? { x: q.x - p.ox, z: q.z - p.oz, f: q.facing } : { x: bX, z: bZ, f: ang(bX, bZ, tX, tZ) }; }
/** Altura da bola no toque do gesto, em unidades de cena. */
const heightOf = (p, name, plain = 1) => contactSpot(name, { scale: p.a.scale })?.y ?? plain;

/** Leva cada um ao seu lugar; resolve quando todos chegaram (ou desistiram de esperar). */
function* gather(T, L, spots, speed = 2.4, face) {
  L.forEach((p, i) => { const s = spots(i, p); p.run((function* () { yield p.r(0, 0.7); yield p.go(s[0], s[1], speed * p.r(0.85, 1.1)); if (s[2] !== undefined) p.face(s[0] + Math.sin(s[2]) * 4, s[1] + Math.cos(s[2]) * 4); else if (face) p.face(...face); })()); });
  let t = 0; while (t < 9 && L.some((p) => p.gen)) { t += 0.3; yield 0.3; } L.forEach((p) => { p.gen = null; });
}
/** Passe de A para B. Devolve quando a bola sai do pé; o valor é o tempo de viagem. */
function* pass(T, D, b, from, to, { speed = 7.5, h = 0, lead = null, name = 'pass' } = {}) {
  const tx = lead ? lead[0] : to.x, tz = lead ? lead[1] : to.z; from.act(name, { toward: from.to(tx, tz), contact: 0.34, power: 0.5 }); yield Math.max(0.05, from.contact);
  const dx = tx - from.x, dz = tz - from.z, d = Math.hypot(dx, dz) || 1, k = lead ? 0 : 0.42, X = tx - dx / d * k, Z = tz - dz / d * k, tt = Math.max(0.3, d / speed); D.stage.balls.fly(b, X + D.sc.ox, Z + D.sc.oz, tt, { h, ease: h ? 1 : 1.4 }); D.stage.cue(D.id, 'kick', 0.45); return tt;
}
const bx = (D, b) => b.x - D.sc.ox, bz = (D, b) => b.z - D.sc.oz;
/** Quem está perto da bola a ajeita no pé. */
function own(D, b, p) { p.pose('play'); D.stage.balls.hold(b, p); }

const DRILLS = {
  rondo: {
    label: (L) => `${names(L.slice(-2))} no meio do bobinho, ${L.length - 2} na roda`,
    *run(T, D) {
      const { L, x, z } = D, mid = L.length > 4 ? L.slice(-2) : L.slice(-1), out = L.slice(0, L.length - mid.length), n = out.length, R = 1.55 + n * 0.13; const home = (i) => [x + Math.sin(i / n * PI * 2 + 0.3) * R, z + Math.cos(i / n * PI * 2 + 0.3) * R];
      yield* gather(T, L, (i) => (i < n ? home(i) : [x + (i - n) * 0.8 - 0.4, z]), 2.6, [x, z]); let h = T.pick(out); const b = D.ball(h.x, h.z); own(D, b, h);
      for (let c = 0; ; c++) {
        const hl = Math.hypot(x - h.x, z - h.z) || 1, sx = (z - h.z) / hl, sz = -(x - h.x) / hl, lado = c % 2 ? 1 : -1; mid.forEach((m, k) => { const u = 0.45 + k * 0.28, o = mid.length > 1 ? (k ? -0.42 : 0.42) * lado + T.r(-0.12, 0.12) : T.r(-0.3, 0.3); m.pose('ready'); m.go(h.x + (x - h.x) * u + sx * o, h.z + (z - h.z) * u + sz * o, 3.4, [h.x, h.z]); });
        out.forEach((p, i) => { if (p !== h) { const q = home(i); if (T.chance(0.5)) p.go(q[0] + T.r(-0.35, 0.35), q[1] + T.r(-0.35, 0.35), 1.6, [h.x, h.z]); p.face(h.x, h.z); } });
        yield T.r(0.2, 0.75) / D.pace; let best = null, bs = -9; for (const p of out) { if (p === h) continue; const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz) || 1; let s = T.r(0, 1.3); for (const m of mid) { const u = clamp(((m.x - h.x) * dx + (m.z - h.z) * dz) / l / l, 0, 1); s += Math.min(1.1, Math.hypot(h.x + dx * u - m.x, h.z + dz * u - m.z)); } if (s > bs) { bs = s; best = p; } }
        if (c > 2 && T.chance(0.13)) { // interceptou: quem errou vai para o meio
          const m = mid.reduce((q, o) => (o.dist(h.x, h.z) > q.dist(h.x, h.z) ? o : q)); if (m.dist(h.x, h.z) > 1.1) { const tt = yield* pass(T, D, b, h, m); yield tt; } m.act('control'); D.stage.balls.hold(b, m); if (T.chance(0.6)) h.act(T.pick(['lament', 't-shrug', 'protest'])); const i = out.indexOf(h), k = mid.indexOf(m), q = home(i); yield 0.7; mid[k] = h; out[i] = m; L[i] = m; L[n + k] = h; D.dirty = true; m.pose('dribble'); m.go(q[0], q[1], 2.2); { const o = mid[1 - k]; h.go(x + (o ? Math.sign(x - o.x || 1) * 0.4 : 0), z, 1.8); } for (const q of out) if (q !== m && T.chance(0.4)) q.act(T.pick(['t-laugh', 't-point-mate', 'clap', 't-bend-laugh']), { toward: q.to(h.x, h.z) }); D.stage.cue(D.id, 'laugh', 6); yield 1.6; m.pose('play'); m.face(x, z); h = m; yield T.r(0.4, 1.4); continue;
        }
        const tt = yield* pass(T, D, b, h, best, { speed: 7, name: T.pick(PASSES) }); best.face(h.x, h.z); yield tt * 0.8; best.act(T.pick(TRAPS), { contact: Math.max(0.1, tt * 0.2) }); yield tt * 0.2; D.stage.balls.hold(b, best); h = best; if (c % 26 === 25) { for (const p of L) if (T.chance(0.55)) p.act(T.pick(['drink', 'wipe-sweat', 't-shirt-wipe', 't-sock', 't-neck'])); yield T.r(2.8, 4); }
      }
    },
  },
  pairs: {
    label: (L, D) => `${names(L, 4)} ${L.length > 1 ? ['trocam passes em dois toques', 'devolvem de cabeça e de peito'][D.air ? 1 : 0] : 'treina passe'}`,
    *run(T, D) {
      const { L, x, z } = D, P = [], air = D.air, g = air ? 1.75 : 2.5; for (let i = 0; i + 1 < L.length; i += 2) P.push([L[i], L[i + 1], z + (i / 2) * 1.75]); yield* gather(T, L, (i) => [x + (i % 2 ? g : -g), z + Math.floor(i / 2) * 1.75, i % 2 ? -PI / 2 : PI / 2]);
      for (const [a, c, zz] of P) D.stage.task(D.sc, function* (t) {
        const b = D.ball(a.x, a.z); let h = a, o = c;
        if (air) { // um joga com a mão, o outro devolve no alto; depois de uma série, troca
          D.stage.balls.hold(b, h, true); for (let k = 0; ; k++) {
            h.face(o.x, o.z); o.face(h.x, h.z); yield t.r(0.5, 1); const name = t.pick(['pass-head', 'pass-chest', 'pass-head', 'trap-thigh', 'pass-scoop']), q = contactSpot(name, { scale: o.a.scale }) || { x: 0, y: 1.2, z: 0.3 }, f = ang(o.x, o.z, h.x, h.z), bX = o.x + Math.cos(f) * q.x + Math.sin(f) * q.z, bZ = o.z - Math.sin(f) * q.x + Math.cos(f) * q.z, tt = 0.72; h.act('toss-ball', { toward: h.to(o.x, o.z), contact: 0.4 }); yield 0.4;
            D.stage.balls.fly(b, bX + D.sc.ox, bZ + D.sc.oz, tt, { y: q.y, h: 0.55, ease: 1 }); const c0 = Math.min(0.34, tt - 0.1); yield tt - c0; o.act(name, { toward: o.to(h.x, h.z), contact: c0 }); yield c0; const P1 = 0.62; D.stage.balls.fly(b, h.x + (o.x - h.x) * 0.16 + D.sc.ox, h.z + D.sc.oz, P1, { y: 1.12, h: 0.5, ease: 1 }); D.stage.cue(D.id, 'kick', 0.7); yield P1 * 0.7; D.stage.balls.hold(b, h, true); yield 0.35;
            if (k % 9 === 8) { [h, o] = [o, h]; D.stage.balls.fly(b, h.x + D.sc.ox, h.z + D.sc.oz, 0.7, { y: 1.1, h: 0.6, ease: 1 }); yield 0.6; D.stage.balls.hold(b, h, true); if (t.chance(0.5)) o.act('t-shirt-wipe'); yield 1.2; }
          }
        }
        own(D, b, h); for (let k = 0; ; k++) { yield t.r(0.2, 0.7) / D.pace; o.go(x + (o === a ? -g : g) + t.r(-0.3, 0.3), zz + t.r(-0.3, 0.3), 1.5, [h.x, h.z]); const hi = t.chance(0.14), tt = yield* pass(t, D, b, h, o, { h: hi ? 1.3 : 0, speed: hi ? 5.5 : 7, name: hi ? 'pass-scoop' : t.pick(PASSES) }); o.face(h.x, h.z); yield tt * 0.75; o.act(hi ? 'trap-thigh' : t.pick(TRAPS)); yield tt * 0.25; D.stage.balls.hold(b, o); [h, o] = [o, h]; if (k > 6 && t.chance(0.08)) { h.act(t.pick(['drink', 't-sock', 't-neck'])); yield t.r(0.3, 1); o.act(t.pick(['wipe-sweat', 't-shirt-wipe'])); yield 2.8; k = 0; } }
      }, T.rand() * 1e6);
      while (true) yield 5;
    },
  },
  finish: {
    label: (L) => `${names(L.filter((p) => p.role !== 'gk'))} na finalização`,
    *run(T, D) {
      const s = 1, gx = D.F.gx, gk = L0(D, 'gk'), Q = D.L.filter((p) => p !== gk), sv = Q.length > 2 ? Q.pop() : null, spot = (i) => [gx - s * (6.4 + i * 1.1), D.z + 1.9 + (i % 2) * 0.35, PI / 2]; const S = [gx - 5.6, D.z - 2.3];
      yield* gather(T, D.L, (i, p) => (p === gk ? [gx - 0.45, D.z, -PI / 2] : p === sv ? [...S, 0] : spot(Q.indexOf(p)))); if (gk) gk.pose('keeper'); const b = D.ball(S[0], S[1] + 0.4);
      while (Q.length) {
        const p = Q[0], X = gx - T.r(3.5, 4.6), Z = D.z + T.r(-0.5, 1.1); if (gk) { gk.pose('keeper'); gk.go(gx - 0.5, D.z + T.r(-0.3, 0.3), 1.6, [X, Z]); } yield T.r(0.5, 1.3) / D.pace; p.go(X - 0.35, Z, 4.4); yield 0.35;
        if (sv) { sv.pose('play'); const tt = yield* pass(T, D, b, sv, p, { lead: [X, Z], speed: 6 }); yield Math.max(0.05, tt - 0.32); } else { D.stage.balls.fly(b, X + D.sc.ox, Z + D.sc.oz, 0.6); yield 0.4; }
        const k = T.rand(), side = T.chance(0.5) ? 1 : -1, w = D.F.gw * 0.5, out = k > 0.84, save = !out && gk && k > 0.4, tz = D.z + side * (out ? w + T.r(0.4, 1) : T.r(0.35, 0.86) * w), ty = T.chance(0.4) ? T.r(0.7, 1.35) : 0.17; p.act(T.pick(ty > 1 ? ['shot-instep', 'shot-long', 'shot-half-volley', 'shot-placed'] : ['shot-placed', 'shot-instep', 'shot-outside', 'shot-toe']), { toward: p.to(gx, tz), contact: 0.32, power: 0.9 }); yield Math.max(0.05, p.contact);
        const d = Math.hypot(gx - bx(D, b), tz - bz(D, b)), tt = d / 15; D.stage.balls.fly(b, gx + (save ? -0.55 : out ? 0.62 : 0.62) + D.sc.ox, tz + D.sc.oz, tt + (save ? 0 : 0.05), { y: ty, h: 0.12, ease: 1 }); D.stage.cue(D.id, 'kick', 0.3); if (gk) leap(D, gk, gx - 0.5, save ? tz : tz * 0.8 + D.z * 0.2, ty, save ? tt : tt + 0.18); yield tt + 0.04;
        if (save) { const px = gx - T.r(1.6, 2.6), pz = tz + side * T.r(0.2, 0.7); D.stage.balls.fly(b, px + D.sc.ox, pz + D.sc.oz, 0.8, { h: 0.4, ease: 1.7 }); if (T.chance(0.4)) p.act('lament'); } else if (!out) { D.shake?.(D.z); if (T.chance(0.6)) p.act('celebrate', { style: T.pick(JOY) }); if (sv && T.chance(0.4)) sv.act('clap'); } else if (T.chance(0.7)) p.act(T.pick(['lament', 't-shrug', 'lament'])); if (out && T.chance(0.35) && Q[1]) Q[1].act('t-laugh');
        yield 0.9; Q.push(Q.shift()); const last = Q.length - 1; if (gk && !out) { gk.pose('play'); yield 0.7; gk.go(gx - (save ? 1.7 : 0.35), clamp(bz(D, b), D.z - w * 0.8, D.z + w * 0.8), 2.4); Q.forEach((q, i) => q.go(...spot(i).slice(0, 2), i === last ? 2.2 : 1.3)); yield 1.4; D.stage.balls.hold(b, gk, true); yield 0.5; gk.act('roll-out', { toward: gk.to(...S) }); yield Math.max(0.3, gk.contact); D.stage.balls.fly(b, S[0] + D.sc.ox, S[1] + 0.42 + D.sc.oz, 1.2, { ease: 1.6 }); yield 1.1; } else { Q.forEach((q, i) => { if (i !== last) q.go(...spot(i).slice(0, 2), 1.3); }); yield p.go(bx(D, b) - 0.3, bz(D, b), 2.6) === GO ? clamp(p.dist(bx(D, b), bz(D, b)) / 2.2, 0.3, 3) : 0.1; p.pose('dribble'); D.stage.balls.hold(b, p); p.go(S[0] + 0.7, S[1] + 0.7, 2.6); yield clamp(p.dist(...S) / 2.3, 0.4, 4); p.pose('play'); D.stage.balls.fly(b, S[0] + D.sc.ox, S[1] + 0.42 + D.sc.oz, 0.4); p.go(...spot(last).slice(0, 2), 2); }
        for (const q of Q) if (q !== Q[0] && T.chance(0.2)) q.act(T.pick(['drink', 'wipe-sweat', 't-neck', 't-sock', 't-shirt-wipe', 't-tell'])); if (sv) sv.face(X, Z); if (T.chance(0.12)) yield T.r(1.5, 3);
      }
      while (true) yield 5;
    },
  },
  /** Cruzamento da ponta e chegada no segundo tempo: cabeça, voleio, peixinho. */
  cross: {
    label: (L) => `${names(L.filter((p) => p.role !== 'gk'))} em cruzamento e finalização`,
    *run(T, D) {
      const gx = D.F.gx, gk = L0(D, 'gk'), Q = D.L.filter((p) => p !== gk), w = D.F.gw * 0.5, wing = 4.2 * Math.min(1.3, D.F.k), W0 = [gx - 5.4, D.z + wing], spot = (i) => [gx - 5.8 - i * 0.95, D.z - 1.5 - (i % 2) * 0.4, PI / 2]; let sv = Q.pop();
      yield* gather(T, D.L, (i, p) => (p === gk ? [gx - 0.45, D.z, -PI / 2] : p === sv ? [...W0, PI / 2] : spot(Q.indexOf(p)))); if (gk) gk.pose('keeper'); const b = D.ball(W0[0] + 0.4, W0[1]);
      while (Q.length) {
        const p = Q[0], name = T.pick(['header-jump', 'header-stand', 'shot-volley', 'header-jump', 'shot-half-volley', 'header-down']), y = heightOf(p, name, 1.7), X = gx - T.r(2.1, 3), Z = D.z + T.r(-0.9, 0.5), side = T.chance(0.5) ? 1 : -1, out = T.chance(0.2), save = !out && gk && T.chance(0.4), tz = D.z + side * (out ? w + T.r(0.4, 1) : T.r(0.35, 0.86) * w), at = stand(p, name, X, Z, gx, tz);
        if (gk) { gk.pose('keeper'); gk.go(gx - 0.5, D.z + 0.3, 1.6, [W0[0] + 3, W0[1]]); } D.stage.balls.hold(b, sv); sv.pose('dribble'); yield T.r(0.4, 1) / D.pace; sv.go(gx - 2.4, W0[1], 3.6); yield 0.55; p.pose('play'); p.go(at.x, at.z, 4.2); yield 0.25; sv.pose('play'); sv.act(T.pick(['cross-run', 'cross-outside', 'cross-low']), { toward: sv.to(X, Z), contact: 0.32 }); yield Math.max(0.05, sv.contact);
        const tt = 1.0, c0 = Math.min(0.42, tt - 0.15); D.stage.balls.fly(b, X + D.sc.ox, Z + D.sc.oz, tt, { y, h: 1.25, ease: 1 }); D.stage.cue(D.id, 'kick', 0.3); yield tt - c0; p.act(name, { toward: p.to(gx, tz), contact: c0 }); yield c0;
        const ty = out ? T.r(0.4, 2.1) : name === 'header-down' ? 0.17 : T.r(0.3, 1.25), t2 = Math.hypot(gx - X, tz - Z) / 10; D.stage.balls.fly(b, gx + (save ? -0.55 : 0.62) + D.sc.ox, tz + D.sc.oz, t2, { y: ty, h: 0.1, ease: 1 }); D.stage.cue(D.id, 'kick', 0.3); if (gk) leap(D, gk, gx - 0.5, save ? tz : D.z + (tz - D.z) * 0.7, ty, save ? t2 : t2 + 0.2); yield t2 + 0.05;
        if (save) D.stage.balls.fly(b, gx - T.r(1.6, 2.6) + D.sc.ox, tz + side * 0.6 + D.sc.oz, 0.8, { h: 0.4, ease: 1.7 }); else if (!out) D.shake?.(D.z); if (out || save) { if (T.chance(0.6)) p.act('lament'); } else { p.act('celebrate', { style: T.pick(JOY) }); if (T.chance(0.7)) sv.act(T.pick(['clap', 'thumbs-up', 'fist']), { toward: sv.to(p.x, p.z) }); }
        yield 1.3; Q.push(Q.shift()); const last = Q.length - 1; Q.forEach((q, i) => q.go(...spot(i).slice(0, 2), i === last ? 2.4 : 1.3)); sv.pose('play'); sv.go(...W0, 2.6); if (gk) { yield 0.7; gk.pose('play'); gk.go(gx - (save ? 1.7 : 0.3), clamp(bz(D, b), D.z - w, D.z + w), 2.4); yield 1.5; D.stage.balls.hold(b, gk, true); yield 0.4; gk.act('gk-throw', { toward: gk.to(...W0) }); yield Math.max(0.3, gk.contact); D.stage.balls.fly(b, W0[0] + 0.4 + D.sc.ox, W0[1] + D.sc.oz, 1.0, { h: 1.1, ease: 1 }); yield 1.1; } else { D.stage.balls.fly(b, W0[0] + 0.4 + D.sc.ox, W0[1] + D.sc.oz, 1.4, { h: 0.6 }); yield 1.5; }
        if (T.chance(0.3) && Q.length > 1) { const q = Q.pop(); Q.push(sv); sv = q; Q.forEach((o, i) => o.go(...spot(i).slice(0, 2), 2)); sv.go(...W0, 2.6); yield 2.4; } sv.face(gx, D.z); for (const q of Q) if (T.chance(0.15)) q.act(T.pick(['t-neck', 'wipe-sweat', 'clap']));
      }
      while (true) yield 5;
    },
  },
  /** Cobrança de falta: barreira de boneco (na várzea, os próprios colegas) e goleiro. */
  freekick: {
    label: (L, D) => `${names(L.filter((p) => p.role !== 'gk'))} ${verb(L.slice(1), 'bate', 'batem')} falta${D.men ? ' com barreira de colega' : ' com barreira de boneco'}`,
    *run(T, D) {
      const gx = D.F.gx, gk = L0(D, 'gk'), w = D.F.gw * 0.5, all = D.L.filter((p) => p !== gk), wall = D.men ? all.splice(-Math.min(3, all.length - 1)) : [], Q = all, B0 = [gx - 6.1, D.z + 1.15], a = ang(...B0, gx, D.z), WX = B0[0] + Math.sin(a) * 2.7, WZ = B0[1] + Math.cos(a) * 2.7, spot = (i) => [B0[0] - 1.6 - i * 0.8, B0[1] + 1.1 + (i % 2) * 0.5, PI / 2];
      yield* gather(T, D.L, (i, p) => (p === gk ? [gx - 0.45, D.z, -PI / 2] : wall.includes(p) ? [WX + Math.cos(a) * (wall.indexOf(p) - 1) * 0.48, WZ - Math.sin(a) * (wall.indexOf(p) - 1) * 0.48, a + PI] : spot(Q.indexOf(p)))); if (gk) gk.pose('keeper'); wall.forEach((q, i) => { q.fit(WX + Math.cos(a) * (i - 1) * 0.48, WZ - Math.sin(a) * (i - 1) * 0.48, a + PI); }); yield 0.6; wall.forEach((q) => q.pose('wall')); const b = D.ball(...B0);
      while (Q.length) {
        const p = Q[0], name = T.pick(['fk-over-2', 'fk-over', 'fk-power-3', 'fk-dry', 'fk-outside', 'fk-low']), side = T.chance(0.5) ? 1 : -1, out = T.chance(0.24), save = !out && gk && T.chance(0.42), tz = D.z + side * (out ? w + T.r(0.3, 0.9) : T.r(0.5, 0.88) * w), ty = out && T.chance(0.5) ? 2.3 : name === 'fk-low' ? 0.17 : T.r(0.7, 1.3), at = stand(p, name, ...B0, gx, tz);
        p.pose('play'); yield p.go(B0[0] - 0.35, B0[1] + 0.1, 1.7) === GO ? clamp(p.dist(...B0) / 1.6, 0.3, 3) : 0.1; p.act('t-toe'); D.stage.balls.fly(b, B0[0] + D.sc.ox, B0[1] + D.sc.oz, 0.3); yield 1.1; yield p.go(at.x, at.z, 1.5, B0) === GO ? clamp(p.dist(at.x, at.z) / 1.3, 0.3, 3) : 0.1; p.fit(at.x, at.z, at.f); if (gk) { gk.pose('keeper'); if (T.chance(0.5)) gk.act(T.pick(['gk-organize', 'gk-ready', 'gk-shout'])); } yield T.r(0.9, 1.6);
        p.act(name, { toward: p.to(gx, tz) }); yield Math.max(0.05, p.contact); const tt = Math.hypot(gx - B0[0], tz - B0[1]) / 9.5; D.stage.balls.fly(b, gx + (save ? -0.55 : 0.62) + D.sc.ox, tz + D.sc.oz, tt, { y: ty, h: name === 'fk-low' ? 0 : 1.05, ease: 1 }); D.stage.cue(D.id, 'kick', 0.3); wall.forEach((q) => { if (name !== 'fk-low' || T.chance(0.7)) q.act('jump', { power: 0.35 }); }); if (gk) leap(D, gk, gx - 0.5, save ? tz : D.z + (tz - D.z) * 0.75, ty, save ? tt : tt + 0.16); yield tt + 0.05;
        if (save) { D.stage.balls.fly(b, gx - T.r(1.4, 2.4) + D.sc.ox, tz + side * 0.7 + D.sc.oz, 0.8, { h: 0.4, ease: 1.7 }); p.act('lament'); } else if (out) { p.act(T.pick(['lament', 't-shrug'])); wall.concat(Q.slice(1)).forEach((q) => { if (T.chance(0.3)) q.act('t-laugh'); }); } else { D.shake?.(D.z); p.act('celebrate', { style: T.pick(JOY) }); Q.slice(1).concat(wall).forEach((q) => { if (T.chance(0.45)) q.act('clap'); }); }
        yield 1.5; Q.push(Q.shift()); const last = Q.length - 1; Q.forEach((q, i) => q.go(...spot(i).slice(0, 2), i === last ? 1.9 : 1.2)); if (gk) { yield 0.7; gk.pose('play'); gk.go(gx - (save ? 1.6 : 0.3), clamp(bz(D, b), D.z - w, D.z + w), 2.4); yield 1.5; D.stage.balls.hold(b, gk, true); yield 0.4; gk.act('gk-roll-out', { toward: gk.to(...B0) }); yield Math.max(0.3, gk.contact); D.stage.balls.fly(b, B0[0] + D.sc.ox, B0[1] + D.sc.oz, 1.3, { ease: 1.6 }); yield 1.2; } else { D.stage.balls.fly(b, B0[0] + D.sc.ox, B0[1] + D.sc.oz, 1.5, { ease: 1.6 }); yield 1.6; }
      }
      while (true) yield 5;
    },
  },
  /** Zigue-zague entre as estacas com a bola, um drible no fim e passe de volta. */
  slalom: {
    label: (L) => `${names(L)} ${verb(L, 'conduz', 'conduzem')} a bola entre as estacas`,
    *run(T, D) {
      const { L, x, z } = D, w = 4.6, n = 6, pole = (i) => x - w / 2 + (i + 0.5) * w / n, q0 = (i) => [x - w / 2 - 0.9 - i * 0.85, z + (i % 2) * 0.25, PI / 2]; yield* gather(T, L, q0); const Q = [...L]; let b = D.ball(Q[0].x + 0.4, z); own(D, b, Q[0]);
      while (true) {
        const p = Q.shift(); Q.push(p); p.close = true; p.pose('dribble'); D.stage.balls.hold(b, p); Q.slice(0, -1).forEach((o, i) => { o.go(...q0(i).slice(0, 2), 1.3); o.face(x, z); });
        for (let i = 0; i <= n; i++) { const X = i < n ? pole(i) - 0.02 : x + w / 2 + 0.5, Z = z + (i % 2 ? -1 : 1) * 0.44; p.go(X, i < n ? Z : z, 2.7 * D.pace); let t = 0; while (p.dist(X, i < n ? Z : z) > 0.34 && t < 1.4) { t += 0.06; yield 0.06; } if (T.chance(0.25)) D.stage.cue(D.id, 'kick', 0.6); }
        p.close = false; p.go(x + w / 2 + 2, z, 3); yield 0.3; yield p.act(T.pick(['step-over', 'roulette', 'elastico', 'drag-back', 'croqueta'])) * 0.85; p.pose('play'); const o = Q[0]; o.face(p.x, p.z); if (o !== p) { const tt = yield* pass(T, D, b, p, o, { speed: 8.5, h: 0.5, name: 'pass-firm' }); if (T.chance(0.3)) p.act('thumbs-up', { toward: p.to(o.x, o.z) }); yield tt * 0.85; o.act(T.pick(TRAPS)); yield tt * 0.15 + 0.15; }
        p.run((function* () { yield 0.5; yield p.go(x + p.r(0.2, 1), z + 1.25, 2.4); yield p.go(...q0(Math.max(0, Q.length - 1)).slice(0, 2), 2.2); p.face(x, z); if (p.chance(0.4)) yield p.act(p.pick(['wipe-sweat', 't-shirt-wipe', 't-sock'])); })()); if (o === p) { yield 3; own(D, b, p); }
      }
    },
  },
  /** Roda alta por cima da rede: cabeça, peito e pé, sem deixar cair. Quem erra ouve. */
  footvolley: {
    label: (L) => `${names(L, 4)} no futevôlei`,
    *run(T, D) {
      const { L, x, z } = D, home = (i) => [x + (i % 2 ? 1.75 : -1.75), z + (L.length > 2 ? (i < 2 ? -0.95 : 0.95) : 0), i % 2 ? -PI / 2 : PI / 2]; yield* gather(T, L, home); const b = D.ball(...home(0).slice(0, 2)), B = D.stage.balls, side = (p) => L.indexOf(p) % 2; let h = L[0];
      while (true) {
        L.forEach((p, i) => { p.pose('play'); if (p.dist(...home(i).slice(0, 2)) > 0.3) p.go(...home(i).slice(0, 2), 1.8); p.face(x, z); }); B.hold(b, h, true); yield T.r(1.4, 2.2); L.forEach((p) => { if (p !== h) p.pose('ready'); }); let q = T.pick(L.filter((p) => side(p) !== side(h))); h.act('toss-ball', { toward: h.to(q.x, q.z), contact: 0.4 }); yield 0.4; let from = h, own = 0;
        while (true) {
          const mate = L.filter((p) => p !== q && side(p) === side(q)), over = L.filter((p) => side(p) !== side(q)), nx = mate.length && own < 1 && T.chance(0.45) ? T.pick(mate) : T.pick(over), name = T.pick(['pass-head', 'pass-chest', 'pass-scoop', 'pass-head']), c = contactSpot(name, { scale: q.a.scale }) || { x: 0, y: 1.2, z: 0.3 }, f = ang(q.x, q.z, nx.x, nx.z), cf = Math.cos(f), sf = Math.sin(f), far = side(from) !== side(q), tt = far ? 1.05 : 0.85, miss = T.chance(0.11);
          B.fly(b, q.x + cf * c.x + sf * c.z + (miss ? T.r(-0.8, 0.8) : 0) + D.sc.ox, q.z - sf * c.x + cf * c.z + (miss ? 0.7 : 0) + D.sc.oz, miss ? tt + 0.3 : tt, { y: miss ? 0.17 : Math.max(0.3, c.y), h: far ? 1.35 : 0.9, ease: 1 }); L.forEach((p) => p.face(q.x, q.z)); const c0 = 0.34; yield tt - c0; if (miss) { q.act('lament'); yield 0.8; L.forEach((p) => { if (p !== q && T.chance(0.7)) p.act(T.pick(['t-laugh', 't-bend-laugh', 't-point-mate']), { toward: p.to(q.x, q.z) }); }); D.stage.cue(D.id, 'laugh', 5); yield 1.8; q.pose('play'); q.go(bx(D, b), bz(D, b), 2, null, 0.3); yield clamp(q.dist(bx(D, b), bz(D, b)) / 1.7, 0.4, 2.4); yield q.act('pick-ball') * 0.5; h = q; break; }
          q.act(name, { toward: q.to(nx.x, nx.z), contact: c0 }); yield c0; D.stage.cue(D.id, 'kick', 0.6); own = side(nx) === side(q) ? own + 1 : 0; from = q; q = nx;
        }
      }
    },
  },
  juggle: {
    label: (L) => `${names(L)} ${verb(L, 'faz', 'fazem')} embaixadinha`,
    *run(T, D) {
      const { L, x, z } = D; yield* gather(T, L, (i) => [x + i * 1.7, z + (i % 2) * 0.8, 0]);
      for (const p of L) { const b = D.ball(p.x, p.z + 0.4); p.run((function* () { while (true) { p.noLook(); p.pose('juggle'); D.stage.balls.hold(b, p); const n = p.r(7, 18); for (let t = 0; t < n; t += 0.64) { yield 0.64; if (p.chance(0.3)) D.stage.cue(D.id, 'kick', 0.9); } const f = p.a.f + p.r(-0.8, 0.8), q = p.r(1, 1.9), X = p.x + Math.sin(f) * q, Z = p.z + Math.cos(f) * q; p.pose('play'); D.stage.balls.fly(b, X + p.ox, Z + p.oz, 0.7, { h: 0.5, ease: 1.6 }); yield p.r(0.3, 0.8); if (p.chance(0.3)) yield p.act(p.pick(['lament', 'wipe-sweat'])); yield p.go(X - Math.sin(f) * 0.4, Z - Math.cos(f) * 0.4, 1.7); if (Math.hypot(p.x - x, p.z - z) > 3) { p.pose('dribble'); D.stage.balls.hold(b, p); yield p.go(x + p.r(-0.6, 0.6), z + p.r(-0.6, 0.6), 1.8); p.pose('play'); } if (p.chance(0.3)) yield* p.breather(); } })()); }
      while (true) yield 5;
    },
  },
  sprint: {
    label: (L) => `${names(L)} ${verb(L, 'dá', 'dão')} tiros de velocidade`,
    *run(T, D) {
      const { L, x, z } = D, len = D.F.big ? 10 : 8, lane = (i) => z + (i - (L.length - 1) / 2) * 1.0; let dir = 1; yield* gather(T, L, (i) => [x - len / 2, lane(i), PI / 2]);
      for (let k = 0; ; k++) {
        const mode = k % 3, f = D.sc.fit; L.forEach((p, i) => { p.gen = null; p.fit(x - dir * len / 2, lane(i), dir * PI / 2); }); yield 0.5; L.forEach((p) => p.pose(mode === 1 ? 'on-marks' : T.chance(0.7) ? 'knees-high' : 'ready', { fade: 0.5 })); if (f) { wear(f, 'timing'); f.face(x, z); } yield mode === 1 ? T.r(1.6, 2.2) : T.r(2.4, 3.4); L.forEach((p) => { if (mode === 1) p.pose('on-marks', { up: 1, fade: 0.3 }); else p.pose('ready'); }); yield 0.5; if (f) { f.act('whistle-coach', { toward: f.to(x, z) }); yield Math.max(0.1, f.contact); } D.stage.cue(D.id, 'whistle', 2);
        // k % 3 === 2: ida e volta tocando o cone; nas outras, tiro reto.
        L.forEach((p, i) => p.run((function* () { yield p.r(0.02, 0.2); p.pose('play'); const v = p.r(5.6, 7) * D.pace, X = x + dir * len / 2; if (mode === 2) { for (const e of [0.05, 0.62, 0.05]) { yield p.go(x - dir * len / 2 + dir * len * (e > 0.5 ? 0.5 : 0.98) + (e > 0.5 ? 0 : 0), lane(i), v * 0.85); yield p.act('touch-cone') * 0.8; } yield p.go(X, lane(i), v * 0.7); } else { yield p.go(X, lane(i), v); yield p.go(X + dir * p.r(0.2, 0.7), lane(i), 1.6); } wear(p, winded(p)); if (p.chance(0.3)) { yield p.r(1, 2); yield p.act(p.pick(['wipe-sweat', 't-shirt-wipe', 'g-shake'])); } })())); yield len / 5 + (mode === 2 ? 6.5 : 3); if (f && T.chance(0.6)) f.act(T.pick(['c-clap', 'thumbs-up', 'c-shout']), { toward: f.to(x, z) }); dir = -dir;
        if (mode === 2) { L.forEach((p) => p.run((function* () { yield p.r(0, 1.4); if (p.chance(0.35)) { const h = p.act('pour-head'); D.stage.things?.burst(D.sc, 'water', p.x, 1.75, p.z, 0); yield 1.9; for (let q = 0; q < 3; q++) { D.stage.things?.burst(D.sc, 'water', p.x + Math.sin(p.a.f) * 0.25, 1.7, p.z + Math.cos(p.a.f) * 0.25, 4); yield 0.35; } yield h - 3; } else yield* p.breather(0.7); wear(p, 'hips-tired'); })())); yield T.r(6, 8); }
      }
    },
  },
  ladder: {
    label: (L) => `${names(L)} na escada de agilidade`,
    *run(T, D) {
      const { L, x, z } = D, w = 4.4; yield* gather(T, L, (i) => [x - w / 2 - 0.9 - i * 0.95, z, PI / 2]);
      L.forEach((p, i) => p.run((function* () {
        yield i * 2.6; const kid = p.a.scale < 0.9; for (let k = i; ; k++) {
          const name = ['ladder-two', 'ladder-icky', 'ladder-knees'][k % 3], q = RUNS[name], X = x - w / 2 - q.off * p.a.scale; for (let n = 0; n < 20 && L.some((o) => o !== p && o.close && o.x < x - w / 2 + 1.1); n++) yield 0.3; p.close = true;
          if (kid) { yield p.go(x - w / 2 - 0.3, z, 1.8); p.pose('skip', { rate: 2.3 }); yield p.go(x + w / 2 + 0.2, z, 1.75); p.pose('play'); } else { yield p.go(X - 0.1, z, 1.6); p.fit(X, z, PI / 2); yield 0.55; yield p.act(name) - 0.15; if (D.sc.fit && p.chance(0.2)) D.sc.fit.act('c-clap'); }
          p.close = false; yield p.go(x + w / 2 + p.r(0.9, 1.6), z + 0.5, 4.8); if (p.chance(0.3)) yield* p.breather(0.6); if (p.low) wear(p, 'sulk'); else if (p.chance(0.4)) wear(p, 'hips-tired'); yield p.go(x + p.r(-0.6, 0.6), z + 1.35, 2.0); p.pose('play'); yield p.go(x - w / 2 - 1.1 - (i % 4) * 0.6, z + 0.55 + (i % 2) * 0.25, 2.1); p.face(x, z); yield p.r(0.6, 2.2);
        }
      })()));
      while (true) yield 5;
    },
  },
  hurdles: {
    label: (L) => `${names(L)} nas barreirinhas`,
    *run(T, D) {
      const { L, x, z } = D, w = 4; yield* gather(T, L, (i) => [x - w / 2 - 1 - i * 0.95, z, PI / 2]);
      L.forEach((p, i) => p.run((function* () {
        yield i * 2.8; for (let k = i; ; k++) {
          const name = k % 3 === 2 ? 'lunges' : 'hurdles', q = RUNS[name], row = name === 'lunges' ? 0.85 : 0, X = x - w / 2 - q.off * p.a.scale; yield p.go(X - 0.1, z - row, 1.7); p.close = true; p.fit(X, z - row, PI / 2); yield 0.55; yield p.act(name) - 0.15; p.close = false; if (name === 'hurdles') yield p.go(x + w / 2 + p.r(1, 1.6), z - row, 5); wear(p, p.low ? 'sulk' : p.chance(0.4) ? 'hips-tired' : 'play'); if (p.chance(0.25)) yield* p.breather(0.6); yield p.go(x + p.r(-0.6, 0.6), z + 1.2, 1.9); yield p.go(x - w / 2 - 1.4 - p.r(0, 1), z + p.r(0.1, 0.5), 2); p.pose('play'); p.face(x, z); yield p.r(0.5, 2);
        }
      })()));
      while (true) yield 5;
    },
  },
  circuit: {
    label: (L) => `${names(L)} no circuito de força`,
    *run(T, D) {
      const { L, x, z } = D, N = 6, at = (k) => [x - 1.7 + (k % 3) * 1.8, z + (k >= 3 ? 2.2 : 0)], M = ['pushup', 'jump-rope', 'climbers', 'air-squat', 'burpee', 'situp']; D.sc.posts = M.map((_, j) => at(j)); // a comissão não para em cima de uma estação
      for (let k = 0; ; k++) {
        L.forEach((p, i) => p.run((function* () { const s = (i + k) % N, q = at(s); yield p.r(0, 0.6); if (p.st !== 'play') p.pose('play'); yield p.r(0.3, 0.7); yield p.go(q[0], q[1], 2.1); p.fit(q[0], q[1], p.r(-0.25, 0.45)); yield 0.6; p.noLook(); const m = M[s]; if (m === 'burpee') { while (true) { for (let j = 0; j < 4; j++) yield p.act('burpee'); wear(p, 'panting'); yield p.r(1.6, 2.6); p.pose('play'); yield 0.3; } } if (m === 'air-squat') { if (D.lv >= 2) p.pose('squat', { rate: 2.6, fade: 0.6 }); else { p.pose('air-squat', { load: 1, fade: 0.6 }); p.load = D.stage.things?.add(D.sc, 'tinbar', { who: p, bone: 2, at: [0, 0.255, -0.1] }); } } else p.pose(m, { fade: 0.6 }); })())); yield T.r(13, 19); if (D.sc.fit && k % 1 === 0) { D.sc.fit.act('whistle-coach', { toward: D.sc.fit.to(x, z) }); yield Math.max(0.1, D.sc.fit.contact); } D.stage.cue(D.id, 'whistle', 3); L.forEach((p) => p.run((function* () { if (p.load) { D.stage.things.drop(p.load); p.load = null; } p.pose('play'); yield p.r(0.6, 1.1); wear(p, winded(p)); yield p.r(0.4, 1); if (p.chance(0.5)) yield p.act(p.pick(['drink', 'wipe-sweat', 't-shirt-wipe', 'g-blow'])); })())); yield 3.8;
      }
    },
  },
  game: {
    label: (L, D) => (D.soft ? `Rachão leve com ${names(L, 3)}` : `Coletivo reduzido: ${names(L.filter((_, i) => i % 2 === 0), 3)} de colete`),
    *run(T, D) {
      const { L, x, z } = D, W = D.w || 3.9, H = D.h || 2.5, v = (D.soft ? 0.62 : 1) * D.pace, tm = L.map((_, i) => i % 2), n = Math.ceil(L.length / 2), dir = (t) => (t ? -1 : 1); L.forEach((p, i) => { if (!tm[i]) p.prop('vest', { color: D.vest }); });
      const home = (i, bX) => { const k = Math.floor(i / 2), row = n > 1 ? k / (n - 1) : 0.5, back = k % 2; return [clamp(x + (bX - x) * 0.45 - dir(tm[i]) * (back ? 1.9 : 0.1), x - W + 0.4, x + W - 0.4), z + (row - 0.5) * H * 1.6]; };
      yield* gather(T, L, (i) => home(i, x)); const b = D.ball(x, z); let o = 0, t0 = 0;
      const start = function* (i) { o = i; L[i].go(x - dir(tm[i]) * 0.4, z, 2.2); yield 1.2; D.stage.balls.hold(b, L[o]); L[o].pose('dribble'); t0 = 0; }; yield* start(0);
      while (true) {
        const p = L[o], d = dir(tm[o]), X = p.x, Z = p.z; let foe = null, fd = 9; L.forEach((q, i) => { if (tm[i] !== tm[o]) { const e = q.dist(X, Z); if (e < fd) { fd = e; foe = q; } } });
        L.forEach((q, i) => { if (q === p) return; if (q === foe) { q.pose('ready'); q.go(X + d * 0.95, Z + T.r(-0.2, 0.2), 3.6 * v, [X, Z]); return; } if (T.chance(0.6)) { const h = home(i, X); q.pose('play'); q.go(h[0] + T.r(-0.5, 0.5), clamp(h[1] + T.r(-0.6, 0.6), z - H, z + H), (tm[i] === tm[o] ? 2.9 : 2.5) * v); } q.face(X, Z); });
        const gd = Math.abs(x + d * W - X); t0 += 0.35;
        if (gd < 3 && (T.chance(0.45) || fd < 0.9)) { p.pose('play'); const tz = z + T.r(-1, 1), gol = Math.abs(tz - z) < 0.62; p.act(T.pick(['shot-placed', 'shot-toe', 'shot-tap', 'shot-outside', 'shot-instep']), { toward: p.to(x + d * W, tz), contact: 0.3, power: 0.7 }); yield Math.max(0.05, p.contact); D.stage.balls.fly(b, x + d * (W + (gol ? 0.35 : 0.5)) + D.sc.ox, tz + D.sc.oz, gd / 9 + 0.12, { ease: 1.1, h: 0.1 }); D.stage.cue(D.id, 'kick', 0.3); yield gd / 9 + 0.2; L.forEach((q, i) => { if (tm[i] === tm[o]) { if (gol && T.chance(0.7)) q.act(q === p ? 'celebrate' : T.pick(['clap', 'fist', 'thumbs-up']), { style: T.pick(JOY) }); else if (!gol && q === p) q.act('lament'); } else if (gol && T.chance(0.4)) q.act(T.pick(['protest', 't-shrug', 'lament'])); }); yield 1.4; const nx = L.findIndex((q, i) => tm[i] !== tm[o]); const g = L[nx < 0 ? o : nx]; g.pose('play'); g.go(x + d * (W - 0.1), clamp(tz, z - 1.4, z + 1.4), 2.8); yield clamp(g.dist(x + d * W, tz) / 2.6, 0.3, 3); D.stage.balls.fly(b, x + D.sc.ox, z + D.sc.oz, 1.1, { ease: 1.5 }); yield 0.6; yield* start(nx < 0 ? o : nx); continue; }
        if (t0 > T.r(0.7, 2.4) || fd < 0.75) {
          let to = -1, bs = -9; L.forEach((q, i) => { if (i === o || tm[i] !== tm[o] || q.dist(X, Z) < 1.3) return; const s = (q.x - X) * d * 0.4 + T.r(0, 1.5) - Math.abs(q.dist(X, Z) - 2.6) * 0.3; if (s > bs) { bs = s; to = i; } }); if (to >= 0) {
            let cut = -1; if (T.chance(0.2)) { const q = L[to], dx = q.x - X, dz = q.z - Z, l = dx * dx + dz * dz || 1; L.forEach((m, i) => { if (tm[i] === tm[o]) return; const u = clamp(((m.x - X) * dx + (m.z - Z) * dz) / l, 0.2, 1); if (Math.hypot(X + dx * u - m.x, Z + dz * u - m.z) < 1) cut = i; }); } if (cut >= 0 && L[cut].dist(X, Z) < 1.1) { const q = L[cut]; p.pose('play'); q.halt(); q.act('trap-outside', { toward: q.to(X, Z) }); yield Math.max(0.05, q.contact); D.stage.balls.hold(b, q); if (T.chance(0.5)) p.act(T.pick(['lament', 't-shrug'])); q.pose('dribble'); o = cut; t0 = 0; continue; } const r = cut >= 0 ? cut : to, q = L[r]; p.pose('play'); q.halt(); q.face(X, Z); const tt = yield* pass(T, D, b, p, q, { speed: 7.5, name: T.pick(PASSES) }); yield tt * 0.8; q.act(T.pick(TRAPS)); yield tt * 0.2 + 0.12; D.stage.balls.hold(b, q); q.pose('dribble'); o = r; t0 = 0; continue;
          }
        }
        p.pose('dribble'); if (fd < 1.3 && p.a.speed > 1.2 && T.chance(0.3)) { p.act(T.pick(DODGE)); if (foe && T.chance(0.4)) foe.act('tackle', { toward: foe.to(X, Z) }); } p.go(clamp(X + d * 1.6, x - W + 0.5, x + W - 0.5), clamp(Z + T.r(-1, 1) + (foe ? Math.sign(Z - foe.z) * 0.5 : 0), z - H, z + H), 2.6 * v); yield 0.35;
      }
    },
  },
  stretch: {
    label: (L, D) => (D.duo && L.length > 1 ? `${names(L)} alongam em dupla` : `${names(L)} ${verb(L, 'alonga', 'alongam em roda')}`),
    *run(T, D) {
      const { L, x, z } = D, n = L.length;
      if (D.duo && n > 1) { // de dois em dois; quem sobra alonga sozinho
        const at = (k) => [x - 1.6 + (k % 3) * 2.1, z + Math.floor(k / 3) * 1.9], A = D.stage.actors; yield* gather(T, L, (i) => { const q = at(i >> 1); return [q[0] + (i % 2 ? 0.6 : -0.6), q[1], i % 2 ? -PI / 2 : PI / 2]; }, 1.7);
        for (let k = 0; ; k++) {
          for (let i = 0; i < n; i += 2) { const a = L[i], b = L[i + 1], q = at(i >> 1), m = (k + (i >> 1)) % 3; if (!b) { a.pose('stretch'); continue; } const salt = i * 1.7, g = [1.3, 1.05, 0.95][m];
            if (m < 2) for (const [p, s] of [[a, -1], [b, 1]]) p.run((function* () { p.close = true; p.fit(q[0] + s * g / 2, q[1], -s * PI / 2); yield 0.55; p.pose(m ? 'pair-quad' : 'pair-lean', { gap: g, salt, fade: 0.7 }); })());
            else { const [d, e] = k % 2 ? [a, b] : [b, a]; d.run((function* () { d.close = true; d.fit(q[0] - 0.35, q[1], PI / 2); yield 0.6; d.pose('pair-ham', { salt, fade: 1.1 }); })()); e.run((function* () { e.close = true; e.fit(q[0] - 0.35 + g, q[1] + 0.28, -PI / 2); yield 1; e.pose('pair-ham-push', { gap: g, side: -0.18, salt, fade: 0.8 }); })()); } }
          yield T.r(11, 15); L.forEach((p) => { p.gen = null; p.pose('play'); }); yield 1.2; if (T.chance(0.5)) { L.forEach((p) => p.run((function* () { yield p.r(0, 1); yield p.act(p.pick(['t-neck', 'drink', 't-laugh', 't-sock', 'g-shake'])); })())); yield 3; } L.forEach((p) => { p.close = false; }); void A;
        }
      }
      const R = n > 1 ? 0.75 + n * 0.2 : 0; yield* gather(T, L, (i) => [x + Math.sin(i / n * PI * 2) * R, z + Math.cos(i / n * PI * 2) * R], 1.7, [x, z]);
      for (let k = 0; ; k++) { const floor = k % 2; L.forEach((p) => p.run((function* () { yield p.r(0, 1.4); p.pose(floor ? 'stretch-floor' : 'stretch', { fade: floor ? 0.9 : 0.4 }); while (true) { yield p.r(7, 13); if (!floor && p.chance(0.35)) { p.pose('play'); yield p.act(p.pick(['drink', 'wipe-sweat', 't-neck', 't-laugh', 't-tell'])); p.pose('stretch'); } } })())); yield T.r(18, 28); L.forEach((p) => { p.gen = null; p.pose('play'); }); yield 1.6; if (T.chance(0.5)) { L.forEach((p) => p.run((function* () { yield p.r(0, 1.2); yield* p.breather(0.6); })())); yield 4; } }
    },
  },
  sit: {
    label: (L) => `${names(L)} ${verb(L, 'descansa', 'descansam')} no gramado, com água`,
    *run(T, D) {
      const { L, x, z } = D, n = L.length, R = n > 1 ? 0.75 + n * 0.07 : 0; yield* gather(T, L, (i) => [x + Math.sin(i / n * PI * 2 + 0.6) * R, z + Math.cos(i / n * PI * 2 + 0.6) * R], 1.3, [x, z]); yield 0.6;
      L.forEach((p) => p.run((function* () { yield p.r(0, 2); p.noLook(); while (true) { p.pose(p.low ? 'sit-low' : p.pick(['rest', 'grass-lounge', 'grass-lounge', 'grass-listen']), { fade: 0.9, height: 0.12 }); yield p.r(14, 32); if (p.chance(0.3)) { p.pose('stretch-floor', { fade: 0.8 }); yield p.r(6, 11); } } })())); while (true) yield 5;
    },
  },
  gk: {
    label: (L) => `${names(L.filter((p) => p.role === 'gk'))} com o preparador de goleiros`,
    *run(T, D) {
      const gx = -D.F.gx, K = D.L, c = D.sc.gkCoach, C0 = [gx + 3.6, D.z], B = D.stage.balls, line = (i) => [C0[0] - 0.35, C0[1] + (i - 1) * 0.62], rest = (i) => [gx + 1.5, D.z + 2.7 + i * 0.6]; if (!c || !K.length) return; c.gen = null; yield* gather(T, [...K, c], (i, p) => (p === c ? [C0[0] + 0.3, C0[1], -PI / 2] : i === 0 ? [gx + 0.5, D.z, PI / 2] : [...rest(i), PI])); const L = [0, 1, 2].map((i) => D.ball(...line(i)));
      const kick = function* (b, name, tz, y, tt, to = 0.75) { const at = stand(c, name, bx(D, b), bz(D, b), gx, tz); c.pose('play'); c.go(at.x, at.z, 2.2); let t = 0; while (c.dist(at.x, at.z) > 0.16 && t < 1.2) { t += 0.08; yield 0.08; } c.act(name, { toward: c.to(gx, tz), contact: 0.34 }); yield Math.max(0.05, c.contact); B.fly(b, gx + to + D.sc.ox, tz + D.sc.oz, tt, { y, h: 0.22, ease: 1 }); D.stage.cue(D.id, 'kick', 0.5); };
      for (let k = 0; ; k++) {
        const g = K[0], tired = k % 2; g.pose('keeper'); g.go(gx + 0.5, D.z, 1.8, C0); K.slice(1).forEach((q, i) => { if (q.dist(...rest(i + 1)) > 0.8) q.go(...rest(i + 1), 1.6); q.face(g.x, g.z); }); yield T.r(0.8, 1.3); g.act(T.pick(['gk-ready', 'gk-split', 'gk-split'])); yield 0.8; let side = T.chance(0.5) ? 1 : -1;
        // Três bolas seguidas: cai de um lado, levanta, cai do outro; a última é no alto ou encaixada.
        for (let n = 0; n < 3; n++) {
          const b = L[n], last = n === 2, high = last && T.chance(0.45), y = high ? 1.3 : last ? T.r(0.8, 1.2) : T.r(0.18, 0.75), tz = D.z + (last && !high ? T.r(-0.15, 0.15) : side * T.r(0.95, 1.35)), tt = 0.44; yield* kick(b, n % 2 ? 'pass-firm' : 'pass-inside', tz, y, tt); let d = 1;
          if (last && !high) d = g.act(T.pick(['gk-catch-chest', 'gk-scoop']), { contact: tt }); else d = leap(D, g, gx + 0.5, tz, y, tt); yield tt; if (last && !high) { B.hold(b, g, true); yield 0.9; } else { B.fly(b, gx + T.r(1.3, 2) + D.sc.ox, tz + side * T.r(0.5, 0.9) + D.sc.oz, 0.9, { h: 0.35, ease: 1.7 }); yield Math.max(0.6, d - tt - (tired ? 0 : 0.15)); g.pose('keeper'); g.go(gx + 0.5, D.z, 2.4, C0); yield 0.25; } side = -side;
        }
        if (T.chance(0.6)) c.act(T.pick(['thumbs-up', 'c-clap', 'c-ok', 'c-count']), { toward: c.to(g.x, g.z) }); if (T.chance(0.4)) D.stage.cue(D.id, 'coach', 2);
        // Devolve as bolas: quem estava com a dele repõe com a mão; o colega busca as outras.
        const h = L.find((b) => b.who === g), free = L.filter((b) => b !== h), q = K[1] || g; if (h) { g.act(T.pick(['gk-throw', 'gk-roll-out']), { toward: g.to(...C0) }); yield Math.max(0.3, g.contact); B.fly(h, ...line(L.indexOf(h)).map((v, i) => v + (i ? D.sc.oz : D.sc.ox)), 0.9, { h: 0.5, ease: 1.3 }); yield 0.7; } if (K[1]) wear(g, 'panting');
        for (const b of free) { q.pose('play'); q.go(bx(D, b), bz(D, b), 2.8, null, 0.34); yield clamp(q.dist(bx(D, b), bz(D, b)) / 2.4, 0.3, 2.4); const e = line(L.indexOf(b)); q.act('pass-inside', { toward: q.to(...e), contact: 0.3 }); yield 0.3; B.fly(b, e[0] + D.sc.ox, e[1] + D.sc.oz, 0.9, { ease: 1.7 }); D.stage.cue(D.id, 'kick', 0.6); yield 0.45; } yield 0.6;
        if (K.length > 1) { K.push(K.shift()); D.dirty = true; } else { wear(g, 'panting'); yield T.r(2, 3.4); g.pose('play'); if (T.chance(0.5)) yield g.act(T.pick(['drink', 'wipe-sweat'])); } c.face(gx, D.z);
      }
    },
  },
};
/** Goleiro voa para (X, tz) na altura y e chega em tt segundos. Devolve a duração, com a levantada. */
function leap(D, g, X, tz, y, tt) { const dz = tz - g.z, r = -(X - g.x) * Math.cos(g.a.f) + dz * Math.sin(g.a.f); return g.act('gk-dive', { side: r >= 0 ? 1 : -1, reach: Math.max(0.5, Math.abs(r)), height: clamp((y - 0.16) / 2, 0.02, 1), contact: tt }); }
/** Grupo pequeno demais vira o exercício que cabe. */
const fits = (kind, n) => { if (n < 2 && ['rondo', 'pairs', 'game', 'footvolley'].includes(kind)) return 'juggle'; if (n < 3 && ['cross', 'freekick'].includes(kind)) return 'finish'; if (n < 3 && (kind === 'rondo' || kind === 'game')) return 'pairs'; return n < 4 && kind === 'game' ? 'rondo' : kind; };
const L0 = (D, role) => D.L.find((p) => p.role === role) || null;

/** Plano da semana: exercícios com lugar, mínimo e ideal de gente. `week` escolhe as variações, sempre as mesmas para a mesma semana. */
function plan(focus, F, week = 0, lv = 1) {
  const k = F.k, m = F.gx, v = (n, salt) => Math.floor((Math.sin((week + 1) * 12.9898 + salt * 78.233) * 43758.5453 % 1 + 1) % 1 * n), shoot = ['finish', 'cross', 'freekick'][v(3, 1)], q = {
    technical: [['rondo', -1.9 * k, 2.7 * k, 5, 8], [shoot, 0, 0.3, 3, 5, { men: lv < 2 }], v(2, 2) ? ['slalom', -2.6 * k, -4.4 * k, 2, 4] : ['pairs', -3 * k, -5 * k, 2, 4, { air: v(2, 3) }], ['juggle', 1.4 * k, -4.7 * k, 1, 2], ['pairs', 3.9 * k, 4.9 * k, 2, 2]],
    physical: [['sprint', 4.2 * k, -3 * k, 2, 5], ['circuit', -2.6 * k, 1.3 * k, 2, 6], [v(2, 4) ? 'hurdles' : 'ladder', 5 * k, 3.6 * k, 2, 4], ['stretch', -2.4 * k, -4.1 * k, 1, 3, { duo: 1 }]],
    balanced: [['rondo', -2.6 * k, 3.1 * k, 4, 6], ['game', m - 5, 1.4, 4, 8], [['ladder', 'hurdles', 'slalom'][v(3, 5)], -1.6 * k, -2.8 * k, 2, 3], ['juggle', 2 * k, -4.8 * k, 1, 1]],
    rest: [['stretch', -3.2 * k, 0.4 * k, 3, 7, { duo: v(3, 6) > 0 }], v(2, 7) ? ['footvolley', m - 5, -1.6, 4, 4] : ['game', m - 5, -1.6, 4, 6, { soft: 1 }], ['sit', 1.6 * k, 4.3 * k, 1, 4], ['juggle', -1 * k, -4.7 * k, 1, 1]],
  }[focus] || null; return (q || plan('balanced', F, week, lv)).filter((e) => e[4] > 0);
}

/** Material do exercício, por nível: chinelo e garrafa, cones, estrutura completa. */
export function kitMesh(mats, focus, F, lv, c1, c2, extra = null, week = 0) {
  const b = new Builder(19 + lv), marks = []; extra?.(b); b.push(0, 0.09, 0);   // marks: [x, z, raio] do que está no chão, para quem corre desviar
  const mark = (x, z, i = 0) => { marks.push([x, z, 0.34]); if (lv >= 2) cone(b, x, z, lv === 3 ? 1.15 : 1); else if (i % 3 === 0) { b.push(x, 0, z, i); for (const s of [-0.09, 0.09]) b.box(s, 0, s, 0.13, 0.05, 0.32, i % 2 ? '#2f6fb0' : '#e8dcc0', { r: 0 }); b.pop(); } else if (i % 3 === 1) b.cyl(x, 0, z, 0.07, 0.05, 0.32, '#8fd0a6', { seg: 6 }); else b.box(x, 0, z, 0.36, 0.17, 0.18, '#c9603f', { r: 0 }); };
  const mini = (x, z, ry) => goal(b, x, z, ry, 1.5, 0.85, 0.55, { r: lv > 1 ? 0.045 : 0.055, col: lv > 1 ? '#f2c14e' : '#9a7048', net: lv > 1, y: 0 });
  for (const [d, x, z] of plan(focus, F, week, lv)) {
    if (d === 'rondo') for (let i = 0; i < 8; i++) mark(x + Math.sin(i * PI / 4) * 3, z + Math.cos(i * PI / 4) * 3, i);
    if (d === 'sprint') { const len = F.big ? 10 : 8; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) mark(x + s * (len / 2 + 0.1), z + (i - 2) - 0.5, i); }
    if (d === 'ladder') { const w = 4.4, n = 9; if (lv >= 2) { for (const s of [-0.3, 0.3]) line(b, x - w / 2, z + s, x + w / 2, z + s, 0.05, 0.045, '#22282c'); for (let i = 0; i <= n; i++) line(b, x - w / 2 + i * w / n, z - 0.3, x - w / 2 + i * w / n, z + 0.3, 0.09, 0.05, '#ffd83b'); } else for (let i = 0; i <= n; i++) b.limb([x - w / 2 + i * w / n, 0.03, z - 0.32], [x - w / 2 + i * w / n, 0.03, z + 0.32], 0.03, 0.03, '#b98a58', 4); }
    if (d === 'circuit') for (let k = 0; k < 6; k++) { const X = x - 1.7 + (k % 3) * 1.8, Z = z + (k >= 3 ? 2.2 : 0); if (lv >= 2) b.box(X, 0, Z, 0.8, 0.035, 1.95, [c1, c2, '#3f7fb5'][k % 3], { r: 0 }); else b.box(X, 0, Z, 0.8, 0.02, 1.9, k % 2 ? '#c9b48a' : '#b59f77', { r: 0 }); }
    if (d === 'game') { const W = 3.9; mini(x + W, z, 0); mini(x - W, z, PI); for (const s of [-1, 1]) for (const e of [-1, 1]) mark(x + s * W, z + e * 2.9, s + e + 2); }
    if (d === 'hurdles') for (let i = 0; i < 5; i++) { const X = x - 2 + (2 * i + 1.42) * 0.38 * 1.03; if (lv >= 2) { for (const s of [-0.34, 0.34]) b.box(X, 0, z + s, 0.2, 0.2, 0.03, '#ff7a1a', { r: 0 }); b.limb([X, 0.2, z - 0.34], [X, 0.2, z + 0.34], 0.018, 0.018, '#ffd83b', 5); } else { for (const s of [-0.34, 0.34]) b.box(X, 0, z + s, 0.17, 0.17, 0.14, '#c9603f', { r: 0 }); b.limb([X, 0.19, z - 0.46], [X, 0.19, z + 0.46], 0.02, 0.02, '#b98a58', 4); } }
    if (d === 'slalom') for (let i = 0; i < 6; i++) { const X = x - 2.3 + (i + 0.5) * 4.6 / 6; if (lv >= 2) marks.push([X, z, 0.3]); if (lv >= 2) { b.cyl(X, 0, z, 0.1, 0.07, 0.05, '#22282c', { seg: 8 }); b.limb([X, 0.04, z], [X, 1.5, z], 0.026, 0.022, i % 2 ? '#ffd83b' : '#ff5a1f', 5); } else mark(X, z, i); }
    if (d === 'footvolley') { for (const s of [-1.9, 1.9]) b.limb([x, 0, z + s], [x, 1.15, z + s], 0.045, 0.04, lv >= 2 ? '#e9ecee' : '#9a7048', 5); b.net([x, 0.55, z - 1.9], [x, 0.55, z + 1.9], [x, 1.1, z + 1.9], [x, 1.1, z - 1.9]); b.limb([x, 1.1, z - 1.9], [x, 1.1, z + 1.9], 0.02, 0.02, '#f7f7f2', 4); for (const s of [-1, 1]) { line(b, x + s * 3, z - 1.9, x + s * 3, z + 1.9, 0.06, 0.05, '#f7faf0'); line(b, x - 3, z + s * 1.9, x + 3, z + s * 1.9, 0.06, 0.05, '#f7faf0'); } }
    if (d === 'freekick' && lv >= 2) { const X0 = F.gx - 6.1, Z0 = z - 0.3 + 1.15, a = ang(X0, Z0, F.gx, z - 0.3), WX = X0 + Math.sin(a) * 2.7, WZ = Z0 + Math.cos(a) * 2.7; for (let i = 0; i < 4; i++) { marks.push([WX + Math.cos(a) * (i - 1.5) * 0.52, WZ - Math.sin(a) * (i - 1.5) * 0.52, 0.55]); b.push(WX + Math.cos(a) * (i - 1.5) * 0.52, 0, WZ - Math.sin(a) * (i - 1.5) * 0.52, a + PI, 0, 0, 0.82); figure(b, c2); b.pop(); } }
    if (d === 'finish' && lv >= 2) for (let i = 0; i < 3; i++) { marks.push([F.gx - 2.5, z - 2.9 + i * 0.62, 0.55]); b.push(F.gx - 2.6 + 0.1, 0, z - 2.9 + i * 0.62, -PI / 2, 0, 0, 0.82); figure(b, c2); b.pop(); }
    if (d === 'finish') mark(F.gx - 7, z + 1.4, 2);
    if (d === 'sit' || d === 'stretch') { const X = x + (d === 'sit' ? 1.6 : 2.9); marks.push([X, z + 0.2, 0.6]); b.box(X, 0, z + 0.2, 0.55, 0.34, 0.36, '#d8402f', { r: 0 }); b.box(X, 0.34, z + 0.2, 0.6, 0.08, 0.4, '#f7f7f2', { r: 0 }); }
  }
  // Beira do campo: caixa de garrafas e saco de bolas.
  const bz = -5.3 * F.k; marks.push([-1.2, bz, 0.6], [-6.4 * F.k, bz, 0.8]); b.box(-1.2, 0, bz, 0.8, 0.26, 0.42, c1, { r: 0 }); for (let i = 0; i < 6; i++) b.cyl(-1.5 + (i % 3) * 0.28, 0.1, bz - 0.09 + (i > 2 ? 0.2 : 0), 0.055, 0.05, 0.34, i % 2 ? '#dff1f8' : '#8ccbe6', { seg: 6 });
  if (lv < 2 && !F.big) bench(b, 2.6, bz - 1, 0);
  if (lv >= 2) { b.at(-6.4 * F.k, 0, bz, 0.2, () => { b.box(0, 0, 0, 1.2, 0.5, 0.75, INK, { r: 0 }); for (let i = 0; i < 6; i++) b.blob(-0.38 + (i % 3) * 0.38, 0.56, i > 2 ? 0.17 : -0.17, 0.17, '#d9d9d4', WHITE, { jit: 0, detail: 1 }); }); }
  b.pop(); const g = b.build(mats, { merge: true }); g.userData.marks = marks; return g;
}

/** Monta o treino inteiro numa cena: comissão, goleiros, grupos, rodízio e, entre uma rodada e outra, a vida do grupo. */
export function buildTraining(stage, sc, { players, focus, F, pace, vest, looks, bonds, low, week = 0, vibe = 60, tired = 80, rift = null, captain = null, agenda = null, lv = 1 }) {
  const field = players.filter((p) => p.pos !== 'GK').slice(0, sc.lite ? 8 : 40), gks = players.filter((p) => p.pos === 'GK'); let seed = 11 + week * 7; const mk = (p) => { const a = stage.agent(sc, looks.player(p), { id: p.id, name: p.nick || p.name, role: p.pos === 'GK' ? 'gk' : 'player', pace: pace * ((p.energy ?? 100) < 45 ? 0.88 : 1), seed: (seed += 97) }); if (a) { a.low = low(p); a.weary = (p.energy ?? 100) < 50; a.traits = Array.isArray(p.traits) ? p.traits : []; a.cap = p.id === captain; a.place(a.r(-0.8, 0.8) * F.gx, a.r(-4.5, 4.5) * F.k); } return a; };
  sc.coach = stage.agent(sc, looks.staff(0), { role: 'coach', seed: 5 + week }); sc.fit = stage.agent(sc, looks.staff(1), { role: 'fit', seed: 6 + week }); sc.gkCoach = gks.length ? stage.agent(sc, looks.staff(2), { role: 'gkCoach', seed: 7 + week }) : null;
  sc.coach?.place(0.4, -0.4 * F.k); sc.fit?.place(1.2 * F.k, -1.2 * F.k); if (sc.fit) sc.fit.prop('whistle'); if (sc.coach) sc.coach.prop('whistle'); sc.gkCoach?.place(-F.gx + 3.6, 0); if (sc.fit && stage.things) sc.watch = stage.things.add(sc, 'watch', { who: sc.fit, bone: 10, rot: [Math.PI / 2, 0, 0], at: [0, 0, 0.02], fn: (t) => { t.on = stage.actors.a[sc.fit.i].st === 'timing'; } });
  const G = gks.map(mk).filter(Boolean); let P = friends(field, bonds).map(mk).filter(Boolean); sc.groups = []; const aide = lv >= 2 && P.length > 5 && !sc.lite ? stage.agent(sc, looks.staff(3), { role: 'aide', seed: 8 + week }) : null; if (aide) { sc.aide = aide; aide.place(-5.2 * F.k, -4.9 * F.k); aide.run(ballBoy(aide, sc, F)); }
  const D0 = (L, x, z, o) => ({ stage, sc, id: sc.id, L, x, z, F, lv, pace, vest, ball: (bX, bZ) => stage.ball(sc, bX, bZ), shake: sc.shake, ...o });
  stage.task(sc, function* (T) {
    const S = { stage, sc, F, G, coach: sc.coach, fit: sc.fit, gkCoach: sc.gkCoach, vibe, tired, rift, focus, id: sc.id, agenda, boss: sc.boss, door: [5.6, 8.4], get P() { return P; } }; if (week % 3 === 1 && P.length > 3 && focus !== 'rest') yield* INTER.lap(T, S);
    for (let round = 0; ; round++) {
      // Monta os grupos da vez.
      const E = plan(focus, F, week, lv).map((e) => ({ e, L: [] })), sad = P.filter((p) => p.low).slice(0, 2), Q = P.filter((p) => !sad.includes(p)); for (const g of E) while (Q.length >= 1 && g.L.length < g.e[3] && (g.L.length || Q.length >= g.e[3])) g.L.push(Q.shift()); for (const g of E) if (g.L.length) while (Q.length && g.L.length < g.e[4]) g.L.push(Q.shift()); { let i = 0; const ok = E.filter((g) => g.L.length && !['pairs', 'juggle', 'footvolley', 'slalom'].includes(g.e[0])); while (Q.length) (ok.length ? ok[i++ % ok.length] : E[0]).L.push(Q.shift()); }
      const goalie = E.find((g) => ['finish', 'cross', 'freekick'].includes(g.e[0]) && g.L.length), gk1 = goalie && G.length > 1 ? G[G.length - 1] : goalie && G.length && sc.lone ? G[0] : null, rest = G.filter((g) => g !== gk1); sc.groups = []; const tasks = [];
      const add = (kind, L, x, z, o) => { if (!L.length || !DRILLS[kind]) return; kind = fits(kind, L.length); const D = D0(L, x, z, o); sc.groups.push({ kind, L, D, label: () => DRILLS[kind].label(L, D) }); tasks.push(stage.task(sc, (t) => DRILLS[kind].run(t, D), T.rand() * 1e6)); };
      for (const g of E) add(g.e[0], g === goalie && gk1 ? [...g.L, gk1] : g.L, g.e[1], g.e[2], g.e[5]); if (rest.length) add('gk', rest, 0, 0); if (sad.length) { sad.forEach((p, i) => add(focus === 'physical' || focus === 'rest' ? 'stretch' : 'juggle', [p], (-8.3 + i * 2.2) * F.k, 4.6 * F.k)); sc.groups.at(-1).sad = true; }
      // Comissão: circula, orienta, anota.
      sc.coach?.run(coachWalk(sc.coach, sc, F, 0)); sc.fit?.run(coachWalk(sc.fit, sc, F, 1)); if (!rest.length) sc.gkCoach?.run(coachWalk(sc.gkCoach, sc, F, 2));
      yield sc.next ? 9 : T.r(50, 72); if (sc.fit) { sc.fit.act('whistle-coach'); yield Math.max(0.1, sc.fit.contact); } stage.cue(sc.id, 'whistle', 1);
      for (const t of tasks) stage.drop(t), sc.tasks.splice(sc.tasks.indexOf(t), 1); for (const t of [...sc.tasks]) if (t !== T) { stage.drop(t); sc.tasks.splice(sc.tasks.indexOf(t), 1); } for (const b of sc.balls) if (b !== sc.stray) stage.balls.free(b); sc.balls = sc.balls.filter((b) => b === sc.stray);
      for (const p of [...P, ...G]) { p.close = false; if (p.load) { stage.things?.drop(p.load); p.load = null; } p.prop('vest', { on: false }); p.run((function* () { p.pose('play'); yield p.r(0.3, 1); if (p.chance(0.4)) yield p.act(p.pick(['wipe-sweat', 't-shirt-wipe', 'g-blow'])); wear(p, p.low ? 'sulk' : winded(p)); })()); } yield T.r(1.8, 2.6);
      sc.groups = []; const name = interlude(T, S, round); sc.scene = WEEK[name] ? nameOf(S, name) : INTER[name].label; try { yield* (WEEK[name] || INTER[name])(T, S); } finally { sc.scene = null; } for (const p of [...P, ...G]) { p.close = false; p.gen = null; p.pose('play'); p.noLook(); } if (WEEK[name] && sc.aide) { sc.aide.noLook(); sc.aide.pose('play'); sc.aide.run(ballBoy(sc.aide, sc, F)); } P = [...P.slice(4), ...P.slice(0, 4)];
    }
  }, 41 + week);
}

// ---- Entre uma rodada e outra ----
/** Escolhe a cena do intervalo pelo clima do grupo: briga antiga, bronca, conversa, oração ou resenha. */
function interlude(T, S, round) {
  const n = S.P.length, ask = S.sc.next; if (INTER[ask] || WEEK[ask] && canPlay(S, ask)) { S.sc.next = null; return ask; } if (n < 4) return 'water'; // sc.next: a bancada escolhe a cena
  if (S.rift && round === 0 && S.P.some((p) => p.id === S.rift[0]) && S.P.some((p) => p.id === S.rift[1])) return 'fight';
  // A semana manda: as cenas dela se alternam com a rotina, começando pela mais marcante.
  const A = weekScenes(S.agenda).filter((k) => canPlay(S, k)); if (A.length && (round % 2 === 0 || round < A.length && A.length > 1)) return A[(round % 2 === 0 ? round >> 1 : round) % A.length];
  const L = S.focus === 'rest' ? ['water', 'pray', 'water'] : S.vibe < 42 ? ['talk', 'pray', 'water'] : ['water', 'talk', 'pray', 'lap']; return L[(round + Math.floor(T.r(0, 1.6))) % L.length];
}
/** Ponto vizinho sem cone, caixa nem estaca no pé. */
export function aside(sc, q) { let [x, z] = q; for (const [mx, mz, r] of sc.marks || []) { const d = Math.hypot(x - mx, z - mz), R = r + 0.2; if (d < R) { const k = (R - d) / (d || 1); x += (x - mx || 0.01) * k; z += (z - mz) * k; } } return [x, z, q[2]]; }
/** Centro livre mais perto do meio do campo para uma roda de raio R (ring: só a linha da roda precisa estar limpa). */
export function opening(sc, R, ring = false) { let best = [0, 0], v = -1e9; for (let x = -5.6; x <= 5.6; x += 0.4) for (let z = -2.6; z <= 2.8; z += 0.4) { let s = -Math.hypot(x, z) * 0.12; for (const [mx, mz, r] of sc.marks || []) { const d = Math.hypot(x - mx, z - mz), g = ring ? Math.abs(d - R) - r - 0.25 : d - R - r; if (g < 0) s += g * 3 - 0.4; else if (ring && d < R) s -= 0.6; } if (s > v) { v = s; best = [x, z]; } } return best; }
/** Junta o grupo em volta de um ponto; devolve quando quase todos chegaram. */
export function* flock(T, L, spot, speed = 1.9) { L.forEach((p, i) => { const s = aside(p.scene, spot(i, p)); p.run((function* () { yield p.r(0, 0.6); if (p.st !== 'play') p.pose('play'); yield p.go(s[0], s[1], speed * p.r(0.9, 1.15)); p.fit(s[0], s[1], s[2]); yield 0.5; })()); }); let t = 0; while (t < 8 && L.some((p) => p.gen)) { t += 0.3; yield 0.3; } }
const INTER = {
  /** Conversa: uns de cócoras, outros sentados, os de trás em pé; o treinador fala no quadro. */
  *talk(T, S) {
    const L = [...S.P, ...S.G], O = opening(S.sc, 2.3), C = [clamp(O[0] - 1.8, -S.F.gx + 2.6, 5), O[1]], n1 = Math.min(6, Math.ceil(L.length * 0.45)), mad = S.vibe < 42, th = S.stage.things, board = th?.add(S.sc, 'easel', { x: C[0] - 0.75, z: C[1] - 0.85, y: 0, f: PI / 2 - 0.35 });
    S.coach?.run((function* (c) { yield c.go(C[0], C[1], 1.6); c.fit(C[0], C[1], PI / 2); yield 0.5; c.pose(mad ? 'scold' : 'coach-talk', { L: 3.4, calm: 0 }); while (true) { yield c.r(3, 6); S.stage.cue(S.id, 'coach', 3); } })(S.coach)); [S.fit, S.gkCoach].forEach((f, i) => f?.run((function* () { yield f.go(C[0] - 0.9 - i * 0.3, C[1] + 1.1 + i * 0.95, 1.5); f.face(C[0] + 3, C[1]); f.pose('listen'); })()));
    yield* flock(T, L, (i) => { const back = i >= n1, m = back ? L.length - n1 : n1, j = back ? i - n1 : i, a = PI / 2 + (m > 1 ? (j / (m - 1) - 0.5) * (back ? 1.75 : 1.5) : 0), R = back ? 3.25 : 2.15, x = C[0] + Math.sin(a) * R, z = C[1] + Math.cos(a) * R; return [x, z, ang(x, z, C[0], C[1])]; });
    L.forEach((p, i) => p.pose(i >= n1 ? (mad || p.low ? 'sulk' : 'listen') : p.weary ? 'grass-listen' : p.pick(['crouch-listen', 'knee-listen', 'grass-listen', 'crouch-listen']), { fade: 0.8 })); yield T.r(9, 12); if (S.coach && board && !mad) { S.coach.act('c-point', { toward: S.coach.to(C[0] - 0.6, C[1] - 0.7) }); yield 3; } yield T.r(5, 8);
    L.forEach((p) => { if (T.chance(0.7)) p.run((function* () { yield p.r(0, 0.5); p.pose('play', { fade: 0.6 }); yield p.r(0.4, 0.9); yield p.act('clap'); })()); }); yield 2.2; if (board) th.drop(board);
  },
  /** Oração em roda, sinal da cruz, mãos no meio e o grito. */
  *pray(T, S) {
    const L = [...S.P, ...S.G, S.coach, S.fit].filter(Boolean).slice(0, 16), n = L.length, R = Math.max(0.95, 0.33 / Math.sin(PI / n)), C = opening(S.sc, R, true), at = (i) => { const a = i / n * PI * 2 + 0.2; return [C[0] + Math.sin(a) * R, C[1] + Math.cos(a) * R, a + PI]; };
    S.gkCoach?.run((function* (f) { yield f.go(C[0] - R - 1.2, C[1] - 0.6, 1.4); f.face(...C); f.pose('listen', { way: 1 }); })(S.gkCoach)); yield* flock(T, L, at, 1.7); const hug = T.chance(0.55); L.forEach((p, i) => { p.close = true; p.pose(hug ? 'ring-hug' : 'ring-pray', { n, R, k: i, fade: 0.8 }); }); yield T.r(8, 11); L.forEach((p) => p.run((function* () { yield p.r(0, 0.5); p.pose('play', { fade: 0.5 }); yield 0.3; yield p.act('sign-cross'); })())); yield 3.6;
    L.forEach((p, i) => { p.gen = null; p.pose('ring-hands', { n, R, k: i, fade: 0.6 }); }); yield 2.6; S.stage.cue(S.id, 'huddle', 4); L.forEach((p) => { p.pose('play', { fade: 0.2 }); p.act('huddle-burst'); }); yield 1.8; L.forEach((p) => { p.close = false; if (T.chance(0.4)) p.act(T.pick(['clap', 'fist'])); }); yield 1.4;
  },
  /** Volta de aquecimento em fila dupla e dois minutos de polichinelo com o preparador. */
  *lap(T, S) {
    const L = [...S.P, ...S.G], A = S.stage.actors, hx = 9 * S.F.k, hz = 4.6 * S.F.k, r = 2.4, side = [2 * (hx - r), 2 * (hz - r)], arc = PI / 2 * r, per = 2 * (side[0] + side[1]) + 4 * arc, path = (s, o) => { s = ((s % per) + per) % per; const seg = [[side[0], 0], [arc, 1], [side[1], 2], [arc, 3], [side[0], 4], [arc, 5], [side[1], 6], [arc, 7]]; let x = -hx + r, z = -hz, a = 0; for (const [l, k] of seg) { const u = Math.min(s, l), tn = k % 2; if (tn) { const w = u / r, cx = x - Math.sin(a) * r, cz = z + Math.cos(a) * r; x = cx + Math.sin(a + w) * r; z = cz - Math.cos(a + w) * r; a += w; } else { x += Math.cos(a) * u; z += Math.sin(a) * u; } s -= u; if (s <= 1e-6) break; } return [x - Math.sin(a) * o, z + Math.cos(a) * o]; };
    const aide = S.sc.aide; if (aide) { if (aide.cone) { S.stage.things?.drop(aide.cone); aide.cone = null; } aide.pose('play'); aide.run((function* (q) { yield q.go(2.1 * S.F.k, -2.7 * S.F.k, 1.9); while (true) { const c = L[0]; q.face(c.x, c.z); yield 1.6; if (q.chance(0.35)) q.act(q.pick(['clap', 'c-clap', 'thumbs-up'])); } })(aide)); } const row = (i) => -(i >> 1) * 1.05, off = (i) => (i % 2 ? 0.36 : -0.36); yield* flock(T, L, (i) => { const q = path(3 + row(i), off(i)), w = path(3.6 + row(i), off(i)); return [...q, ang(...q, ...w)]; }, 2.4); L.forEach((p) => { p.gen = null; p.close = p.lapping = true; wear(p, p.low ? 'sulk' : 'warm'); }); const v = (S.tired < 55 ? 2 : 2.5) * (S.P[0]?.pace || 1), dur = (per + 1) / v; S.fit?.run((function* (f) { const o = opening(S.sc, 0.6); yield f.go(o[0], o[1], 1.5); while (true) { const c = L[0]; f.face(c.x, c.z); yield 1.4; if (f.chance(0.5)) f.act(f.pick(['c-clap', 'c-shout', 'c-count'])); } })(S.fit));
    for (let t = 0; t < dur; t += 0.1) { const s = 3 + v * t; L.forEach((p, i) => { const q = path(s + row(i) + 1.0, off(i)); A.goTo(p.i, q[0] + p.ox, q[1] + p.oz, { speed: v * 1.25 }); const a = A.a[p.i], w = path(s + row(i), off(i)), d = Math.hypot(w[0] - p.x, w[1] - p.z); if (d > 0.6 && a.goal) a.goal.speed = v * 1.7; }); yield 0.1; }
    if (S.fit) { S.fit.gen = null; S.fit.go(0.4, -2.4, 2); } yield* flock(T, L, (i) => { const c = Math.ceil(L.length / 2); return [(i % c - (c - 1) / 2) * 1.15, 0.2 + Math.floor(i / c) * 1.3, PI]; }, 2.2); L.forEach((p) => { p.lapping = false; }); S.fit?.fit(0.4, -2.2, 0); yield 0.6; for (const m of ['jacks', 'knees-high']) { S.fit?.pose(m); yield 0.8; L.forEach((p) => p.run((function* () { yield p.r(0, 0.5); if (p.low) wear(p, 'sulk'); else p.pose(m); })())); yield T.r(5, 7); } L.forEach((p) => { p.gen = null; p.close = false; wear(p, winded(p)); }); S.fit?.pose('play'); S.stage.cue(S.id, 'whistle', 2); if (aide) { aide.noLook(); aide.run(ballBoy(aide, S.sc, S.F)); } yield 1.6;
  },
  /** Água e resenha: rodinhas, gente na grama, garrafa na cabeça; quem está mal fica longe, sentado na bola. */
  *water(T, S) {
    const L = [...S.P, ...S.G], th = S.stage.things, k = S.F.k, fun = S.vibe >= 62, spots = [[-1.3, -3.9 * k], [2.2, -3.4 * k], [-4.8 * k, -2.2], [5.2, 0.8]], sad = L.filter((p) => p.low).slice(0, 2), R = L.filter((p) => !sad.includes(p)), box = fun && R.length > 5 ? th?.add(S.sc, 'speaker', { x: spots[1][0] + 1.7, z: spots[1][1] - 1.1, f: -0.4 }) : null, groups = spots.map(() => []); R.forEach((p, i) => groups[i % Math.max(2, Math.min(4, Math.ceil(R.length / 4)))].push(p)); S.sc.does2 = fun ? 'resenha' : 'água';
    S.coach?.run((function* (c) { yield c.go(0.5, 2.6, 1.3); c.face(0, 0); c.pose('clipboard'); })(S.coach));
    sad.forEach((p, i) => { const b = S.stage.ball(S.sc, (-7.6 + i * 1.6) * k, 4.2 * k); p.run((function* () { wear(p, 'sulk'); yield p.go((-7.6 + i * 1.6) * k, 3.9 * k, 1.1); p.fit((-7.6 + i * 1.6) * k, 4.2 * k, 0.5); yield 0.5; p.pose('sit-low', { height: 0.33, fade: 0.8 }); void b; })()); });
    // O capitão vai até quem está no canto.
    const cap = R.find((p) => p.cap) || R.find((p) => p.traits.includes('leader')); groups.forEach((g, gi) => g.forEach((p, j) => p.run((function* () {
      const a = j / g.length * PI * 2 + gi, r = 0.62 + g.length * 0.14, [x, z] = aside(S.sc, [spots[gi][0] + Math.sin(a) * r, spots[gi][1] + Math.cos(a) * r]); yield p.r(0, 0.8); yield p.go(x, z, 1.5); p.fit(x, z, a + PI); yield 0.5;
      if (p === cap && sad[0]) { yield p.r(1, 2); yield p.go(sad[0].x + 0.75, sad[0].z + 0.2, 1.4); p.face(sad[0].x, sad[0].z); yield 0.6; yield p.act('pat-back', { toward: p.to(sad[0].x, sad[0].z) }); p.pose('crouch-listen', { fade: 0.7 }); return; }
      if (p.chance(0.3)) { p.act('pour-head'); yield 1.9; for (let q = 0; q < 3; q++) { th?.burst(S.sc, 'water', p.x + Math.sin(p.a.f) * 0.25, 1.7, p.z + Math.cos(p.a.f) * 0.25, 4); yield 0.35; } yield 1.8; } else if (p.chance(0.7)) yield p.act('drink');
      const dancer = box && gi === 1 && (p.traits.some((t) => t === 'joker' || t === 'party') || p.chance(0.5)); if (dancer) { p.pose(p.pick(['groove-side', 'groove-clap', 'groove-sing', 'sh-samba'].filter((n) => S.stage.has(n))), { fade: 0.5 }); return; }
      if (p.weary || p.chance(0.3)) p.pose(p.weary ? 'grass-listen' : 'grass-lounge', { fade: 0.9 }); else if (fun || p.chance(0.4)) p.pose('banter', { L: 3.6 }); else wear(p, winded(p));
    })()))); for (let t = 0; t < 19; t += 1) { if (box && t > 3 && t % 2 === 0) { th.burst(S.sc, 'note', box.x, 0.7, box.z, 1); S.stage.cue(S.id, 'music', 4); } if (fun && T.chance(0.12)) S.stage.cue(S.id, 'laugh', 5); yield 1; } if (box) th.drop(box);
  },
  /** Desentendimento antigo que estoura: encarada, empurrão, turma do deixa-disso e bronca do treinador. */
  *fight(T, S) {
    const Q = S.rift || S.P.slice(0, 2).map((p) => p.id), a = S.P.find((p) => p.id === Q[0]), b = S.P.find((p) => p.id === Q[1]), L = [...S.P, ...S.G].filter((p) => p !== a && p !== b).sort((p, q) => p.dist(0, 0.4) - q.dist(0, 0.4)), C = opening(S.sc, 2.2), [h1, h2, mid] = L, rest = L.slice(3); if (!a || !b || !mid) return; a.gen = b.gen = null; rest.forEach((p, i) => p.run((function* () { yield 1 + p.r(0, 1); const w = -1.2 + i / Math.max(1, rest.length - 1) * 4.6 + PI / 2; yield p.go(C[0] + Math.sin(w) * 3.3, C[1] + Math.cos(w) * 2.6, 1.6); p.face(...C); p.pose(p.pick(['listen', 'hips-tired', 'listen'])); })()));
    a.pose('play'); b.pose('play'); a.close = b.close = true; a.go(C[0] - 0.55, C[1], 2.6); b.go(C[0] + 0.55, C[1], 2.4); yield 2.6; a.fit(C[0] - 0.52, C[1], PI / 2); b.fit(C[0] + 0.52, C[1], -PI / 2); yield 0.5; a.pose('argue'); b.pose('argue'); yield T.r(2.6, 3.6); a.pose('play', { fade: 0.15 }); a.act('shove'); yield 0.4; b.pose('play', { fade: 0.1 }); b.act('shoved'); yield 0.9; b.go(C[0] + 0.55, C[1], 3); [h1, h2, mid].forEach((p) => { p.gen = null; p.close = true; p.pose('play'); }); h1.go(C[0] - 1.4, C[1] + 0.2, 4); h2.go(C[0] + 1.5, C[1] + 0.2, 4); mid.go(C[0], C[1] - 0.9, 4); S.stage.cue(S.id, 'whistle', 1); yield 0.9;
    a.fit(C[0] - 0.95, C[1], PI / 2); b.fit(C[0] + 0.95, C[1], -PI / 2); h1.fit(C[0] - 1.37, C[1], PI / 2); h2.fit(C[0] + 1.37, C[1], -PI / 2); mid.fit(C[0], C[1], 0); yield 0.45; a.pose('held-back'); b.pose('held-back'); h1.pose('hold-back'); h2.pose('hold-back'); mid.pose('separate', { gap: 0.95 });
    S.coach?.run((function* (c) { c.pose('play'); yield c.go(C[0] + 0.3, C[1] + 1.5, 3.4); c.face(...C); yield 0.3; c.pose('scold', { calm: 0.1 }); while (true) { yield 2; S.stage.cue(S.id, 'coach', 2); } })(S.coach)); yield T.r(7, 9);
    // Cada um para um lado, de cabeça baixa; às vezes o aperto de mão vem depois.
    [a, b, h1, h2, mid].forEach((p) => p.pose('play', { fade: 0.4 })); yield 0.5; if (T.chance(0.5)) { a.fit(C[0] - 0.48, C[1], PI / 2); b.fit(C[0] + 0.48, C[1], -PI / 2); mid.go(C[0], C[1] - 1.5, 1.4); yield 0.6; a.pose('handshake', { gap: 0.96, warm: 0 }); b.pose('handshake', { gap: 0.96, warm: 0 }); yield 3; a.pose('play'); b.pose('play'); yield 0.4; }
    wear(a, 'sulk'); wear(b, 'sulk'); a.go(-5 * S.F.k, 2.4, 1.2); b.go(5 * S.F.k, 2.6, 1.2); h1.go(-4.4 * S.F.k, 1.7, 1.25); h2.go(4.4 * S.F.k, 1.9, 1.25); yield 3; h1.act('pat-back', { toward: h1.to(a.x, a.z) }); h2.act('pat-back', { toward: h2.to(b.x, b.z) }); yield 2;
  },
};
Object.assign(INTER.talk, { label: 'Conversa no meio do campo: o treinador explica no quadro' }); Object.assign(INTER.pray, { label: 'Roda no centro do campo: oração e grito do grupo' }); Object.assign(INTER.lap, { label: 'Aquecimento em fila em volta do campo' }); Object.assign(INTER.water, { label: 'Pausa para água e resenha' }); Object.assign(INTER.fight, { label: 'Clima quente: a turma separa dois que não se bicam' });

/** Auxiliar que recolhe bola perdida e a leva para o carrinho, e acerta os cones. */
function* ballBoy(p, sc, F) {
  const k = F.k, cart = [-6.4 * k, -4.45 * k], B = p.s.balls, D = { sc }, fresh = (x, z) => p.s.ball(sc, x, z), put = (b) => { B.free(b); const i = sc.balls.indexOf(b); if (i >= 0) sc.balls.splice(i, 1); sc.stray = null; }; if (sc.stray) put(sc.stray); let b = sc.stray = fresh(p.r(-8, -3) * k, -4.9 * k); while (true) {
    p.pose('play'); const X = bx(D, b), Z = bz(D, b); yield p.go(X, Z, 1.7, null, 0.34); p.face(X, Z); yield 0.4; p.act('pick-ball', { toward: p.to(X, Z) }); yield 0.75; B.hold(b, p, true); yield 0.9; yield p.go(cart[0] + 0.2, cart[1], 1.5); p.act('toss-ball', { toward: p.to(cart[0], cart[1] - 0.85) }); yield 0.5; B.fly(b, cart[0] + sc.ox, cart[1] - 0.85 + sc.oz, 0.45, { y: 0.7, h: 0.35, ease: 1 }); yield 0.9; put(b);
    if (p.chance(0.6)) { const x = p.r(-4, 3) * k, z = p.pick([-4.6, 5]) * k; yield p.go(x, z, 1.4); yield p.act('place-cone'); const c = p.s.things?.add(sc, 'cone', { x: x + Math.sin(p.a.f) * 0.45, z: z + Math.cos(p.a.f) * 0.45, y: 0 }); p.cone = c; p.pose('listen'); p.face(0, 0); yield p.r(6, 10); p.s.things?.drop(c); p.cone = null; p.pose('play'); } else { p.face(0, 0); p.pose('clipboard'); yield p.r(5, 9); p.pose('play'); }
    b = sc.stray = fresh(p.r(-7, 7) * k, p.pick([-5.6, 5.5]) * k);
  }
}
function* coachWalk(p, sc, F, k) {
  yield k * 0.8; const near = (n) => { const g = sc.groups[Math.floor(n * sc.groups.length)]; if (!g) return [0, 0, 0, 1]; const L = g.L, cx = L.reduce((s, q) => s + q.x, 0) / L.length, cz = L.reduce((s, q) => s + q.z, 0) / L.length, r = clamp(L.reduce((m, q) => Math.max(m, q.dist(cx, cz)), 0) + 1, 1.9, 4.4), a = Math.atan2(-cx, -cz) + (k - 1) * 0.75 + p.r(-0.25, 0.25); let best = null, bs = -1; for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const X = clamp(cx + Math.sin(a + o) * r, -F.gx + 2, F.gx - 2), Z = clamp(cz + Math.cos(a + o) * r, -5.2 * F.k, 5.2 * F.k), free = Math.min(...sc.people.map((q) => (q === p || q.hidden ? 9 : q.dist(X, Z))), ...(sc.posts || []).map(([mx, mz]) => Math.hypot(mx - X, mz - Z)), ...(sc.marks || []).map(([mx, mz, mr]) => Math.hypot(mx - X, mz - Z) - mr + 0.7)); if (free > 1.25) { best = [X, Z]; break; } if (free > bs) { bs = free; best = [X, Z]; } } return [...best, cx, cz]; };
  while (true) {
    const [x, z, cx, cz] = near(p.rand()); p.pose('play'); yield p.go(x, z, 1.35); p.face(cx, cz); if (k === 0) p.pose(p.chance(0.3) ? 'clipboard' : 'coach-talk'); else if (k === 1) p.pose(p.chance(0.55) ? 'timing' : 'coach-talk', { clips: ['c-clap', 'c-count', 'c-shout', 'c-ok', 'c-push'] }); else p.pose(p.chance(0.5) ? 'clipboard' : 'coach-talk'); yield p.r(7, 13); const q = p.rand(); if (q < 0.35) { p.act(p.pick(['c-far-call', 'c-shout', 'c-stop']), { toward: p.to(cx, cz) }); sc.stage.cue(sc.id, 'coach', 2); yield 2; } else if (q < 0.55) yield p.act(p.pick(['thumbs-up', 'c-ok', 'c-clap']), { toward: p.to(cx, cz) }); yield p.r(1, 3); p.noLook();
  }
}
/** Ordena para que amigos (entrosamento alto) caiam no mesmo grupo. */
function friends(list, bonds) {
  if (!bonds) return list; const L = [...list], out = []; const B = (a, b) => bonds[a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`] ?? bonds[`${b.id}|${a.id}`] ?? bonds[`${a.id}|${b.id}`] ?? 40; while (L.length) { let k = 0; const q = out.at(-1); if (q) { let s = 55; L.forEach((p, i) => { const v = B(p, q); if (v > s) { s = v; k = i; } }); } out.push(L.splice(k, 1)[0]); } return out;
}
/** Um exercício avulso (garotos da base, molecada na rua). Devolve a Task. */
export function drill(stage, sc, kind, L, x, z, F, o = {}) { kind = fits(kind, L.length); const D = { stage, sc, id: sc.id, L, x, z, F, lv: 1, pace: 1, vest: '#ff7a1a', ball: (a, c) => stage.ball(sc, a, c), ...o }; return stage.task(sc, (t) => DRILLS[kind].run(t, D), o.seed || 77); }
/** Quem anda ou corre passa ao lado do cone, da estaca e da caixa em vez de atravessar. */
export function dodge(sc, dt) { const M = sc.marks; if (!M) return; for (const p of sc.people) { const a = p.a; if (!a.active || a.speed < 0.3 || p.close === true && !p.lapping) continue; const x = a.x - sc.ox, z = a.z - sc.oz; for (const [mx, mz, r] of M) { const dx = x - mx, dz = z - mz, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) continue; const d = Math.sqrt(d2), k = (r - d) * Math.min(1, dt * 7), t = dx * a.vz - dz * a.vx > 0 ? 1 : -1; a.x += dx / d * k * 0.7 + t * a.vz / a.speed * k * 0.5; a.z += dz / d * k * 0.7 - t * a.vx / a.speed * k * 0.5; } } }
/** Gente não atravessa gente: quem anda desvia de quem está perto, cada um pela sua direita, e quem ia parar em cima de outro para ao lado. Só move quem já está em movimento, então ninguém desliza parado. */
export function apart(sc, dt, R = 0.5) {
  const L = sc.people, n = L.length, going = (p) => { const a = p.a; return a.active && !p.dead && !p.hidden && (a.speed > 0.3 || a.act?.root) && (p.close !== true || p.lapping) && !(a.act && a.act.t < a.act.contact) ? 1 : 0; };
  for (let i = 0; i < n; i++) {
    const p = L[i], wp = going(p); if (!wp) continue; const a = p.a, g = a.goal;
    for (let j = 0; j < n; j++) {
      const q = L[j]; if (q === p || q.dead || q.hidden) continue; const b = q.a; if (!b.active) continue; const wq = going(q); if (wq && j < i) continue;
      if (!wq && g && !g.stop) { const gx = g.x - b.x, gz = g.z - b.z, gd = Math.hypot(gx, gz); if (gd < R - 0.02 && Math.hypot(g.x - a.x, g.z - a.z) < 1.6) { const ux = a.x - b.x, uz = a.z - b.z, ul = Math.hypot(ux, uz) || 1; g.x = p.gx = b.x + ux / ul * R; g.z = p.gz = b.z + uz / ul * R; } }
      const dx = a.x - b.x, dz = a.z - b.z, S = R + 0.35; if (Math.abs(dx) > S || Math.abs(dz) > S) continue; const d = Math.hypot(dx, dz) || 1e-3, vx = a.vx - (wq ? b.vx : 0), vz = a.vz - (wq ? b.vz : 0), cl = -(dx * vx + dz * vz) / d; if (d >= S || d >= R && cl < 0.25) continue;
      const v = Math.hypot(vx, vz) || 1, side = dx * vz - dz * vx > -0.05 * v ? 1 : -1, k = d < R ? (R - d) * Math.min(1, dt * 9) : 0, t = Math.min(cl, 3) * dt * (S - d) / S * 1.1 * (cl > 0 ? 1 : 0), w = wq ? 0.5 : 1; const mx = dx / d * k + side * vz / v * t, mz = dz / d * k - side * vx / v * t;
      a.x += mx * w; a.z += mz * w; if (wq) { b.x -= mx * w; b.z -= mz * w; }
    }
  }
}
