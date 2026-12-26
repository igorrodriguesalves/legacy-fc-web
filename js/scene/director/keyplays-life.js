// O que acontece em volta do lance decisivo antes da batida: o batedor respira e olha o canto, o goleiro provoca, o capitão conversa com o juiz,
// o treinador vira de costas, o gandula devolve a bola. Planos curtos, um ou dois por lance, sorteados pela semente. Módulo puro.
import { GX, BZ, GW, GH, COACH, FAN, REF, clamp, hyp } from './const.js';
import { fx, fzg, sel } from '../scale.js';
import { view } from './shots.js';

/** Dois de perto, conversando: a câmera fica de lado, com o campo atrás. */
const pair = (K, p, q, az) => { const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2, a = K.free({ x, z }, az, 3.5, [p, q]); return view('conversa', { eye: [x + Math.sin(a) * 3.5, 1.35, z + Math.cos(a) * 3.5], see: () => [[p.x, 0.75, p.z], [p.x, 2.05, p.z], [q.x, 0.75, q.z], [q.x, 2.05, q.z]], m: [0.12, 0.05], fov: [16, 60], drift: [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12] }); };
const solo = (K, cam, p, keep = [p], half = 1) => { K.clear([{ eye: cam.eye, see: [[p.x, p.z]], half: half * (K.tall ? 1 : 1.7), base: 0.8 }], keep); K.cut(cam); };

const LIFE = {
  /** Capitão de quem sofreu a marcação tenta convencer o juiz. */
  *captain(K, { e }) {
    const { D, d, t, ref } = K, L = D.sides[1 - t].filter((p) => !p.gk && !p.out && !p.leaving), c = L.find((p) => p.captain) || L.sort((a, b) => hyp(a.x - ref.x, a.z - ref.z) - hyp(b.x - ref.x, b.z - ref.z))[0]; if (!c || ref.out) return false;
    const x = d * fx(11.6), z = e * fzg(4.4); K.put(ref, x + d * 0.74, z, -K.F); K.put(c, x - d * 0.74, z, K.F, K.stand('sh-argue', 'play')); K.hold(ref, c); K.hold(c, ref); D.warm(0.3); K.act(ref, K.pick('rf-finger', 'rf-split', 'wave-on'), { toward: c }); D.at(0.8, () => K.act(c, K.pick('plead', 'protest'), { toward: ref })); const cam = pair(K, c, ref, e > 0 ? Math.PI : 0); K.clear([{ eye: cam.eye, see: [[c.x, c.z], [ref.x, ref.z]], half: 1.2, base: 0.7 }], [c, ref]); { const [ex, , ez] = cam.eye, q = (o) => [o.x + (o.x - ex) * 0.75, o.z + (o.z - ez) * 0.75]; K.clear([{ eye: cam.eye, see: [q(c), q(ref)], half: 1.3, base: 0.7 }], [c, ref]); } K.cut(cam); yield 1.6; return true; // ninguém logo atrás dos dois também
  },
  /** O treinador de quem vai cobrar não quer ver: de costas para o campo, com o gramado atrás dele. */
  *coach(K) {
    const { S, D, d, r } = K, c = D.P[COACH + K.t]; if (!c || c.out) return false; const s = K.t ? 1 : -1, x = s * (S.M.level < 2 ? 6.4 : 1.3), z = -BZ - 0.25, side = -d; S.used.add(c.i);
    S.put(c, x, z, Math.atan2(side * 0.75, -0.65), K.stand('sh-coach-cross', 'play')); K.hold(c, { x: x + side * 7.5, z: z - 6.5 }); D.warm(0.3); if (r() < 0.6) D.at(0.35, () => K.act(c, K.pick(K.one('face-shirt', 'clench', 'hands-head'), 'lament')));
    solo(K, view('tecnico', { eye: [x + side * 2.5, 1.35, z + 2.7], see: () => [[c.x, 1.0, c.z], [c.x, 2.1, c.z + 0.45], [c.x, 2.1, c.z - 0.45]], m: [0.12, 0.05], fov: [16, 56], drift: [-side * 0.12, 0, -0.1] }), c); D.emit('life', { id: 'coach', sound: 'coach', near: 0.4 }); yield 1.5; return true;
  },
  /** O batedor respira fundo e olha o canto. */
  *breath(K, { b, z = 0, e }) {
    const { D, d, h } = K; K.put(h, b.x - Math.sin(K.F) * 1.9, b.z + 0.25 * e, K.face({ x: b.x - d * 1.9, z: b.z }, { x: d * GX, z: 0 })); K.hold(h, { x: d * 30, z: 0 }); D.warm(0.1); K.act(h, K.pick('deep-breath', 'clap'), {}); D.at(0.9, () => D.actors.lookAt?.(h.i, d * GX, clamp(z * 1.1, -GW, GW)));
    solo(K, view('batedor-perto', { eye: [h.x + d * 2.35, 1.45, h.z + e * 1.15], see: () => [[h.x, 0.95, h.z], [h.x, 2.08, h.z - 0.42], [h.x, 2.08, h.z + 0.42]], m: [0.1, 0.05], fov: [16, 56], drift: [-d * 0.16, 0.02, -e * 0.06] }), h); yield 1.7; return true;
  },
  /** O goleiro sai da linha e aponta o canto: "é ali que você vai bater". */
  *provoke(K, { e }) {
    const { D, d, gk } = K; if (gk.out) return false; K.put(gk, d * (GX - 0.9), 0, -K.F, 'keeper'); K.go(gk, d * (GX - 1.25), e * 0.2, 1.1, { face: { x: -d * 20, z: 0 } }); D.warm(0.1); D.at(0.12, () => K.act(gk, K.pick('gk-point', 'gk-arms', 'clap'), { side: e })); D.at(1.35, () => K.act(gk, K.pick('gk-ready', 'clap')));
    solo(K, view('goleiro-perto', { eye: [d * (GX - 4.3), 1.0, -e * 0.9], see: () => [[gk.x, 0.2, gk.z], [gk.x, 2.2, gk.z - 0.9], [gk.x, 2.2, gk.z + 0.9]], m: [0.08, 0.05], fov: [16, 56], drift: [d * 0.2, 0, 0] }), gk); yield 1.75; return true;
  },
  /** O goleiro bate as luvas, pula e toca o travessão. */
  *bar(K, { e }) {
    const { D, d, gk } = K; if (gk.out) return false; K.put(gk, d * (GX - 0.25), 0, -K.F, 'keeper'); K.hold(gk, { x: -d * 20, z: 0 }); D.warm(0.1); K.act(gk, K.pick('gk-touch-bar', 'jump'), {}); D.at(1.15, () => K.act(gk, K.pick('gk-ready', 'clap')));
    solo(K, view('travessao', { eye: [d * (GX - sel(5.6, 4.6)), 0.75, e * 1.5], see: () => [[d * GX, 0, -1.5], [d * GX, 0, 1.5], [d * GX, GH + 0.45, -1.5], [d * GX, GH + 0.45, 1.5]], m: [0.04, 0.05], fov: [16, 60], drift: [d * 0.15, 0, 0] }), gk, [gk], 1.5); yield 1.7; return true;
  },
};
/** Sorteia até n planos de `names` ([nome, peso]), sem repetir, e toca na ordem da lista. set(): repõe a marcação do lance antes de cada um. */
export function* life(K, names, n, X, set) {
  const L = names.filter(([k]) => LIFE[k]), on = new Set(); for (let i = 0; i < n && on.size < L.length; i++) { const Q = L.filter(([k]) => !on.has(k)), sum = Q.reduce((a, q) => a + q[1], 0); let k = K.r() * sum; for (const q of Q) if ((k -= q[1]) <= 0) { on.add(q[0]); break; } }
  const plan = K.C.ev.plan; if (plan) { on.clear(); for (const k of String(plan).split(',')) on.add(k); }
  for (const [k] of L) if (on.has(k)) { set(); yield* LIFE[k](K, X); }
}
/** Escanteio: o gandula joga a bola, o cobrador mata no pé e ajeita. c: canto; w: cobrador. */
export function* ballBoy(K, c, w) {
  const { S, D, B, d, C } = K, s = C.s, g = S.extra(FAN, 'gandula', 0), x = c.x - d * 2.9, z = s * (BZ + 0.75), P = { x: c.x - d * 0.35, z: c.z + s * 0.05 }; S.put(g, x, z, K.face({ x, z }, w)); K.put(w, P.x + d * 0.35, P.z - s * 0.15, K.face(w, g), 'play'); w.facing = K.face(w, g); K.put(w, w.x, w.z, w.facing); S.hold(g, w); K.hold(w, g); D.give(g, 'hand'); B.last = C.t; D.warm(0.45);
  const a = S.act(g, K.pick('boy-throw', 'throw-in'), {}); D.at(Math.max(0, (a.contact || 0.5) - 0.02), () => { D.actors.hold?.(g.i, false); B.owner = null; B.fly(w.x - d * 0.5, 0.2, w.z + s * 0.1, 0.62, { done: () => { B.stuck = 9; } }); }); D.at((a.contact || 0.5) + 0.42, () => K.act(w, K.pick('trap-sole', 'control'), { contact: 0.2 }));
  const mx = (x + w.x) / 2; const far = K.slim ? 9.5 : 5.2; K.clear([{ eye: [mx, 0, z - s * far], see: [[x, z], [w.x, w.z]], half: 1.1, base: 0.8 }], [w, g]); K.cut(view('gandula', { eye: [mx - d * 0.6, 1.25, z - s * far], see: () => [[x - d * 0.4, 0, z], [x, 1.7, z], [w.x + d * 0.4, 0, w.z], [w.x, 1.95, w.z]], m: [0.08, 0.08], fov: [16, 60], drift: [d * 0.15, 0, 0] })); yield 1.6; B.stuck = 0; D.actors.hold?.(g.i, false); B.owner = null; S.put(g, d * fx(5.5), z, s > 0 ? Math.PI : 0); B.put(c.x, c.z); B.dead = true;
}
void REF;
