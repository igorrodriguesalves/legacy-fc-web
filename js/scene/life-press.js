// A imprensa no cotidiano (docs/CONTRATO.md 19.5): a sala de coletiva da sede e o repórter que grava passagem na frente do estádio.
// life.js carrega este módulo à parte: se ele falhar, a sede e a rua seguem sem imprensa. Cada cena custa uma chamada de desenho.
import * as THREE from './three.js';
import './press-poses.js';
import { pressOf } from './press.js';
import { PressMesh, mic, shoulderCam, tvHead, tripod, photoCam, star, chestTag, notepad, panelCell, deskMic } from './press-mesh.js';
import { confTable } from './press-set.js';
import { brandingOf } from './brands.js';

const PI = Math.PI, FLASH = new THREE.Matrix4().makeTranslation(-0.02, 0.12, 0.14);
/** Chave do que a sala e a rua mostram, para life.js só refazer quando mudar. */
export const roomKey = (state) => { const p = pressOf(state, 'club'), B = brandingOf(state, 'club'); return JSON.stringify([p.outlets.map((o) => o.name), p.conference, p.live, B.training, B.boards, B.shirts.home]); };
export const streetKey = (state) => { const p = pressOf(state, 'club'); return JSON.stringify([p.outlets.map((o) => o.name), p.live]); };
export const isOpen = (state) => !!pressOf(state, 'club').conference;

/** Liga a malha ao relógio da cena: segue as mãos dos atores e solta os clarões. */
function live(k, sc, stage, reduced) {
  const F = []; return { k, flash(fl, cam) { if (!reduced) F.push({ fl, cam, t: 0 }); stage.out?.({ type: 'press', kind: 'flash', near: sc.near ? 1 : 0 }); }, update(dt) { if (!k.mesh?.visible) return; k.follow(-sc.ox, 0, -sc.oz); for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt; if (f.t < 0.1) k.M[f.fl].copy(k.M[f.cam]).multiply(FLASH); else { k.hide(f.fl); F.splice(i, 1); } } }, dispose() { k.dispose(); } };
}

/** Sala de coletiva: painel com os patrocinadores, mesa com os microfones, tripés e gente. R: retorno de drawRoom('office'), com R.press = { x, z, w, lv, seats, seat, aide }. */
export function office(stage, sc, R, W, { state, time, reduced }) {
  const P = R.press; if (!P) return null; const press = pressOf(state, 'club'), B = brandingOf(state, 'club'), c = state.club, club = { c1: W.c1, c2: W.c2, short: (c.short || 'FC').slice(0, 3) }, open = !!press.conference, k = new PressMesh({ time, size: 1024, seed: 31 }), small = P.lv === 1, O = press.outlets, o = (i) => O[i % O.length], lead = press.liveBy || press.by.tv || o(0);
  const cols = small ? 4 : 5, cell = panelCell(k, B, club, { cols, rows: 4, w: 768, h: 420 }), H = small ? 1.75 : 2.05; k.box(P.x, 0.5, P.z + 0.05, P.w + 0.1, H + 0.1, 0.05, '#c9d1d6', { r: 0, ao: 0 }); k.label(cell, P.x, 0.55, P.z + 0.085, 0, P.w, H);
  if (!small) confTable(k, P.x, P.z + 1.4, Math.min(3.2, P.w - 0.5), press, club, { seats: 2 }); else if (open) for (let i = 0; i < 3; i++) deskMic(k, o(i), P.x - 0.62 + i * 0.2, 0.74, P.z + 1.92, 0, { h: 0.22, foam: ['#c8231f', null, '#f2b81c'][i] });
  if (!small || open) { const tx = small ? [P.x + 1.15] : [P.x - P.w * 0.36, P.x + P.w * 0.36]; tx.forEach((x, i) => { const z = P.back; tripod(k, x, z, 1.25, 0, PI); k.push(x, 1.29, z, PI, 0.06); tvHead(k, i ? o(1) : lead, open && press.live); k.pop(); }); }
  const jobs = []; if (open) {
    const look = (i) => W.looks.suit(i + 21), A = [[P.seat, { ...W.looks.staff(3), cap: false, pants: true }, 'pr-coach', { height: 0.44, talk: 1, lean: 0.4 }], ...(P.aide ? [[P.aide, W.looks.clerk(2), 'pr-coach', { height: 0.44 }]] : [])]; const main = [];
    for (const [q, lk, pose, op] of A) { const p = stage.agent(sc, { ...lk, cap: false }, { role: 'press', seed: 2000 + main.length * 17 }); if (!p) break; p.place(q[0], q[1], 0); p.close = true; p.pose(pose, op); p.a.sw = 1; main.push(p); }
    const coach = main[0], L = []; P.seats.forEach((q, i) => { const p = stage.agent(sc, look(i), { role: 'press', seed: 2100 + i * 23 }); if (!p) return; p.place(q[0], q[1], PI); p.close = true; p.pose('pr-seat', { height: 0.41 }); p.a.sw = 1; if (i < 6) k.hold(k.part(() => notepad(k)), stage.actors, p.i, 7); L.push(p); });
    const f = stage.agent(sc, { ...W.looks.suit(33), vest: '#e8641b' }, { role: 'press', seed: 2300 }); if (f) { const x = P.x - P.w * 0.46, z = P.z + (small ? 2.7 : 2.35); f.place(x, z, Math.atan2(P.seat[0] - x, P.seat[1] - z)); f.close = true; f.pose('pr-snap', { up: 1 }); jobs.push([f, k.part(() => photoCam(k, false)), k.part(() => star(k, 0.36))]); k.hold(jobs[0][1], stage.actors, f.i, 'gear'); }
    const api = live(k, sc, stage, reduced); if (jobs[0]) { const [p, cam, fl] = jobs[0]; p.run((function* () { while (true) { yield p.r(2, 5); api.flash(fl, cam); if (p.chance(0.4)) { yield 0.6; api.flash(fl, cam); } } })()); }
    stage.task(sc, function* (T) { while (true) { if (coach) coach.pose('pr-coach', { height: 0.44, talk: 1, lean: 0.4 }); yield T.r(5, 9); if (coach) coach.pose('pr-coach', { height: 0.44, talk: 0, lean: 0.2 }); const U = L.filter(() => T.chance(0.6)); for (const p of U) p.a.so.up = 1; stage.out?.({ type: 'press', kind: 'murmur', near: sc.near ? 1 : 0 }); yield T.r(1.2, 2); for (const p of U) p.a.so.up = 0; const q = T.pick(L); if (q) { q.a.so.ask = 1; coach?.face(q.x, q.z); stage.out?.({ type: 'press', kind: 'question', near: sc.near ? 1 : 0 }); } yield T.r(2.4, 4); if (q) q.a.so.ask = 0; } }, 77); return finish(api, k);
  }
  // Sem coletiva: o assessor ajeita a sala, confere o painel e testa o microfone.
  if (!small) { const p = stage.agent(sc, W.looks.clerk(2), { role: 'press', seed: 2400 }), z = R.aisle, zs = P.z + 2.25; if (p) { p.place(P.x, zs, PI); p.run((function* () { while (true) { yield p.go(P.x + p.r(-1, 1), zs, 1); p.face(P.x, P.z); p.pose('clipboard'); yield p.r(5, 9); p.pose('play'); yield p.act(p.pick(['thumbs-up', 'wipe-sweat', 'call-over'])); yield p.go(P.x, z, 1.1); p.prop('box', { color: W.c1 }); p.pose('carry'); yield p.go(P.x, zs, 1); yield 0.8; p.prop('none'); p.pose('play'); } })()); } } return finish(live(k, sc, stage, reduced), k);
}
function finish(api, k) { const m = k.finish({ cast: false }); m.position.y = 0.1; return api; }

/** Passagem na frente do estádio: repórter de costas para o portão, cinegrafista de frente para ele. Em dia de transmissão quase não param. */
export function street(stage, sc, W, { state, time, reduced }) {
  const press = pressOf(state, 'club'), o = press.liveBy || press.by.tv || press.by.radio || press.outlets[0], k = new PressMesh({ time, size: 256, seed: 41 }), X = 7.1, Z = 26.5, r = stage.agent(sc, { ...W.looks.suit(20), shirt: '#f4f1e8', vest: o.color, hairStyle: 'bun', beard: false }, { seed: 2500 }), c = stage.agent(sc, { ...W.looks.suit(24), shirt: '#3b434a', vest: o.color, cap: '#2b333b' }, { seed: 2501 }); if (!r || !c) { for (const p of [r, c]) if (p) stage.drop(p); return null; }
  const A = stage.actors; k.hold(k.part(() => mic(k, o, { size: 1.3 })), A, r.i, 10); k.hold(k.part(() => chestTag(k, o)), A, r.i, 2); k.hold(k.part(() => shoulderCam(k, o, true)), A, c.i, 'gear'); k.hold(k.part(() => chestTag(k, o)), A, c.i, 2); const api = live(k, sc, stage, reduced); finish(api, k); k.mesh.castShadow = false;
  r.place(X, Z, 0); c.place(X + 0.35, Z + 2.9, PI); r.close = c.close = true; const on = (v) => { r.show(v); c.show(v); k.mesh.visible = v; }; on(press.live);
  stage.task(sc, function* (T) { if (!press.live) yield T.r(6, 20); while (true) { r.place(X, Z, 0); c.place(X + 0.35, Z + 2.9, PI); on(true); c.pose('pr-cam'); r.pose('pr-mic', { idle: 1 }); r.face(c.x, c.z); yield 2; for (let n = 0; n < 3; n++) { r.pose('pr-mic', { ask: 1, ear: n === 1 }); yield T.r(5, 9); r.pose('pr-mic', { idle: 1 }); yield r.act(T.pick(['wipe-sweat', 'thumbs-up'])); yield T.r(1, 2.5); } if (press.live) continue; c.pose('play'); r.pose('play'); yield 1.5; on(false); yield T.r(35, 80); } }, 78); return api;
}
