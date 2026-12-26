// Comemorações de gol: as coreografias, a escolha de qual fazer e as ferramentas de quem as dirige.
// Cada item de PARTY é um roteiro no padrão das cenas de corte (cutscenes.js): `run*(S, X)` cede segundos; S.put só no instante de um S.cut.
//   X = { h: goleador, mates: companheiros por distância, t: time, F: frente da torcida (S.front), K: palco { x, z }, coach, c: contexto (context()) }
//   Palco (deck): u corre ao longo da arquibancada, n entra no campo; giro 0 = de frente para a câmera, com a torcida ao fundo.
// Os gestos e poses são de moves-show*.js. Módulo puro: sem Three.js e sem DOM.
import './moves-show.js';
import { GX, BZ, V, COACH, DOC, AUX, AUX2, FAN, clamp, hyp, X as FX, Z as FZ } from './director/const.js';
import { shot, low } from './director/shots.js';
import { clearPath, vacant, arrive, park } from './cutscenes-staging.js';
export { clearPath, vacant };
import { RITES, link } from './cutscenes-party-rites.js';

const PI = Math.PI, ang = (x, z) => Math.atan2(x, z);
export { RITES };

/** Ferramentas do palco. */
export function deck(S, X) {
  const { D } = S, { F, K } = X, [nx, nz] = F.n, [ux, uz] = F.u, cast = X.cast || (X.cast = new Set()), P = (u, n) => ({ x: K.x + ux * u + nx * n, z: K.z + uz * u + nz * n });
  if (D.ball.owner && D.ball.hold !== 'hand') { D.ball.owner = null; D.ball.dead = true; } // ninguém dribla no meio da festa
  const G = {
    P, a: F.a,
    /** Põe em cena, na pose, preso ali. */
    set(p, u, n, rel = 0, st = 'play', o = {}) { if (!p) return p; cast.add(p); const q = P(u, n); S.put(p, q.x, q.z, F.a + rel); D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 30; return p; },
    /** Troca de pose onde está. */
    st(p, st, o = {}) { if (!p) return; D.stance(p, st, o); p.low = true; p.lock = D.t + 30; },
    /** Gesto; quem o faz continua preso até alguém soltar. */
    act(p, name, o = {}) { return p ? S.act(p, name, o, 30) : { contact: 0, duration: 0 }; },
    /** Sai andando ou correndo no palco. */
    go(p, u, n, v, o = {}) { if (!p) return; p.lock = 0; const q = P(u, n), k = S.go(p, q.x, q.z, v, { stop: 0.08, free: p === X.h, ...o }); if (o.tight && k) D.at(Math.max(0.05, D.eta(p, q.x, q.z, v) - 0.4), () => { k.free = true; }); return k; }, // quem corre desvia dos outros; `tight` solta o desvio na chegada, para o abraço
    /** Chega correndo e, ao chegar, assume a pose virado para um ponto. */
    come(p, u, n, v, st, o = {}, face = null) { if (!p) return 0; G.go(p, u, n, v, { tight: 1 }); const q = P(u, n), e = Math.max(0.1, D.eta(p, q.x, q.z, v)); arrive(S, p, q.x, q.z, e * 0.9, () => { if (face) S.hold(p, face); D.at(0.12, () => { if (st) G.st(p, st, o); }); }); return e; },
    /** Todo mundo pula em cima do goleador. Cada um vai para o lugar mais perto de onde vem, e o lado da câmera (rel) fica aberto. */
    mob(L, h, r = 0.58, rel = 0, st = 'sh-mob') {
      let e = 0; const c = { x: h.x, z: h.z }, A = []; L = L.filter(Boolean); for (let i = 0; i < 6; i++) A.push(F.a + rel + PI + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 1.0); const free = A.slice(0, 5).map((a, i) => [a, r]).concat([0.5, -0.5, 1.5, -1.5].map((o) => [F.a + rel + PI + o, r + 0.55]));
      const jobs = []; for (const s of free.slice(0, L.length)) { const x = c.x + Math.sin(s[0]) * s[1], z = c.z + Math.cos(s[0]) * s[1]; let b = null, bd = 1e9; for (const p of L) if (!jobs.some((j) => j[0] === p)) { const q = hyp(p.x - x, p.z - z); if (q < bd) { bd = q; b = p; } } if (b) jobs.push([b, x, z]); }
      jobs.sort((a, b) => hyp(a[0].x - a[1], a[0].z - a[2]) - hyp(b[0].x - b[1], b[0].z - b[2])); // chegam um depois do outro
      jobs.forEach(([p, x, z], i) => { p.lock = 0; const v = V.sprint * Math.max(0.62, 0.96 - i * 0.07), k = S.go(p, x, z, v, { stop: 0.1 }), T = Math.max(0.08, D.eta(p, x, z, v) * 0.98); e = Math.max(e, T); D.at(Math.max(0.03, T - 0.2), () => { if (k) k.free = true; }); arrive(S, p, x, z, T * 0.92, () => { S.hold(p, h); D.at(0.08, () => G.st(p, st, { mate: h.i, off: (i % 3) * 0.04 })); }); }); return e;
    },
    /** Plano do palco: rel é o lado da câmera (0 = do campo para a torcida). */
    cam(u, n, rel, o = {}) { const q = P(u, n); return S.cut(low(D, q, F.a + rel, { fix: true, lead: 0, clip: 0.34, d: 8, h: 1.0, w: 1.6, t: 1.4, y: 1.1, skip: [...cast], ...o })); },
    /** Plano que acompanha alguém. */
    follow(p, rel, o = {}) { return S.cut(low(D, p, F.a + rel, { fix: true, lead: 0.15, clip: 0.34, d: 8, h: 1.0, w: 1.6, t: 1.45, y: 1.15, skip: [...cast], ...o })); },
    /** Limpa o palco: quem não dança bate palma nas pontas; adversários e juiz vão para trás da câmera. */
    rest(L, side = 0) {
      L.forEach((p, i) => { if (!p || cast.has(p)) return; const q = side ? P(side * (5.3 + i * 0.95), -0.95 - (i % 2) * 0.45) : P((i % 2 ? -1 : 1) * (5.3 + (i >> 1) * 0.95), -0.95 - ((i >> 1) % 2) * 0.45), f = ang(K.x - q.x, K.z - q.z); S.put(p, clamp(q.x, -FX(15), FX(15)), clamp(q.z, -FZ(10.4), FZ(10.2)), f, 'play'); G.st(p, i % 3 ? 'sh-clap' : 'party'); });
      const O = D.P.filter((p) => p.i < COACH && !cast.has(p) && !L.includes(p) && !(p.out && !p.leaving) && !(p.t === X.t && p.gk)); O.forEach((p, i) => { const q = P((i % 7 - 3) * 1.9 + (i % 2) * 0.4, 15.9 + Math.floor(i / 7) * 1.3); S.put(p, clamp(q.x, -FX(15.2), FX(15.2)), clamp(q.z, -FZ(10.2), FZ(10.2)), ang(-q.x, -q.z), 'play'); S.hold(p, null); });
    },
    /** Chegam correndo de um lado, em leque; devolve a lista. */
    line(L, u, n, du = 0.85, dn = 0.95) { L.forEach((p, i) => { if (!p) return; cast.add(p); const q = P(u + Math.sign(u) * i * du, n + (i % 2) * dn); S.put(p, clamp(q.x, -FX(15.6), FX(15.6)), clamp(q.z, -FZ(10.6), FZ(10.4)), ang(K.x - q.x, K.z - q.z), 'play'); p.low = true; }); return L; },
  };
  return G;
}

// ---------- Modelos ----------
/** Um faz, a turma chega. act: gesto; rel: para onde vira; join: quando a turma abraça; cam: plano. */
const solo = (act, q = {}) => function* (S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), T = S.T(q.T ?? 2.6, (q.T ?? 2.6) * 0.62, 1.1), n = S.full ? 5 : 3, sd = X.sd || 1; G.set(h, 0, q.n ?? 0, q.rel ?? 0, q.stance || 'play'); const L = G.line(mates.slice(0, n), sd * (4.6 + (q.away || 0)), 0.4); G.rest(mates.slice(n)); D.warm(0.12);
  const r = q.stance && !act ? 0 : G.act(h, act, { ...(typeof q.o === 'function' ? q.o(X) : q.o) }).contact; L.forEach((p, i) => { G.go(p, sd * (1.7 + i * 0.5), 0.5 + (i % 2) * 0.6, V.jog, { face: h }); D.at(0.5 + i * 0.2, () => S.act(p, i % 2 ? 'clap' : 'raise-crowd', { toward: h }, 0)); });
  const cam = G.cam(0, q.n ?? 0, q.az ?? -0.25 * sd, { d: 6.4, h: 0.85, w: 1.15, t: 1.32, y: 1.12, move: { d: -0.18 }, ...q.cam }); if (S.full && q.slow) { yield Math.max(0.1, r * 0.85); S.slow(0.55); yield 0.4; S.slow(1); yield Math.max(0.2, T - r - 0.4); } else yield T;
  if (S.mode === 2) return; G.st(h, 'sh-mobbed', { fade: 0.3 }); const a2 = q.az2 ?? -0.5 * sd, e = G.mob(L, h, 0.58, a2); G.cam(0, (q.n ?? 0) + 0.1, a2, { d: 7, w: 1.45, t: 1.42, h: 1.05, move: { az: -0.08 * sd, d: -0.15 } }); yield Math.min(1.1, e) + S.T(1.15, 0.6); return cam;
};
/** Dança em linha, no tempo da bateria, de frente para a câmera. */
const row = (name, q = {}) => function* (S, X) {
  const { D } = S, G = deck(S, X), n = Math.min(q.n || 4, X.mates.length + 1), L = [X.h, ...X.mates.slice(0, n - 1)], half = (n - 1) / 2, order = L.map((p, i) => [p, (i % 2 ? -1 : 1) * Math.ceil(i / 2)]); order.forEach(([p, k]) => G.set(p, k * (q.gap || 0.98) + (n % 2 ? 0 : 0.49), Math.abs(k) * -0.16, 0, q.act ? 'play' : name, q.o?.(k) || {})); G.rest(X.mates.slice(n - 1)); D.warm(0.25); if (q.act) L.forEach((p) => G.act(p, name, {}));
  const T = S.T(q.T || 4.0, 2.4, 1.6), w = half * (q.gap || 0.98) + 0.7; G.cam(0, 0, q.az ?? 0.1, { d: 8.5, h: 0.95, w, t: 1.42, y: 1.08, move: { az: -0.05, d: -0.12 } }); if (!S.full) { yield T; return; } yield T * 0.52; G.follow(X.h, -0.5, { d: 5.4, h: 0.7, w: 1.0, t: 1.3, y: 1.1, lead: 0, move: { az: 0.12 } }); yield T * 0.48;
};
/** Meia-lua de gente batendo palma no tempo em volta do centro. */
function halfMoon(G, L, r = 1.75, st = 'sh-clap', o = {}) { const n = L.length; L.forEach((p, i) => { const a = PI + (i - (n - 1) / 2) * (n > 1 ? 2.7 / (n - 1) : 0); G.set(p, Math.sin(a) * r, Math.cos(a) * r * 0.8, a + PI, st, o); }); }

// ---------- O repertório ----------
/** nome → { pt, traits: quem costuma fazer, w: peso de base ou função do contexto, group: 1 se depende de companheiro disposto, run }. */
export const PARTY = {
  // ---- As da casa (nomes antigos valem em ev.style) ----
  sky: { pt: 'Para o céu', traits: ['quiet', 'loyal', 'professional'], w: 1.1, run: solo('sky-kneel', { T: 4.0, cam: { h: 0.6, y: 1.05, t: 1.4, d: 6 } }) },
  fence: { pt: 'No alambrado, com a torcida', traits: ['party', 'hothead', 'loyal'], w: (c) => (c.near ? (c.level < 3 ? 2.6 : 1.4) * (c.late ? 2 : 1) : 0), run: fence },
  pile: { pt: 'Montinho', w: (c) => 1.5 * (c.late ? 2.4 : 1), group: 1, run: pile },
  airplane: { pt: 'Esquadrilha', traits: ['joker', 'party'], w: 0.9, group: 1, run: squadron },
  knees: { pt: 'De joelhos no gramado', traits: ['ambitious', 'hothead'], w: 1.4, run: kneeSlide },
  badge: { pt: 'Beijo no escudo', traits: ['loyal', 'leader'], w: 1.3, run: solo('badge-thump', { T: 3.0, cam: { d: 5, h: 0.75, y: 1.4, t: 1.0, w: 0.95 } }) },
  dance: { pt: 'Passo combinado', traits: ['party', 'joker'], w: (c) => (c.d > 1 ? 1.8 : 0.9), group: 1, run: (S, X) => routine(S, X) },
  bench: { pt: 'Abraço no treinador', traits: ['loyal', 'homebody'], w: 1.1, run: coachHug },
  // ---- Dança ----
  samba: { pt: 'Sambadinha na roda', traits: ['joker', 'party'], w: (c) => (c.d > 0 ? 1.4 : 0.5), group: 1, run: (S, X) => circle(S, X, 'sh-samba') },
  passinho: { pt: 'Passinho', traits: ['party', 'joker'], w: 0.9, group: 1, run: row('sh-passinho', { n: 3 }) },
  frevo: { pt: 'Frevo', traits: ['party', 'joker'], w: 0.7, group: 1, run: row('sh-frevo', { n: 3, gap: 1.25 }) },
  pagode: { pt: 'Pagodinho', traits: ['joker', 'party'], w: (c) => (c.d > 0 ? 0.9 : 0.3), group: 1, run: pagode },
  forro: { pt: 'Forró agarradinho', traits: ['joker'], w: (c) => (c.d > 1 ? 0.9 : 0.3), group: 1, run: forro },
  capoeira: { pt: 'Capoeira', traits: ['party', 'joker'], w: 0.7, group: 1, run: capoeira },
  waves: { pt: 'Braços com a torcida', traits: ['party', 'leader'], w: 0.7, group: 1, run: row('sh-wave-arms', { n: 5, gap: 0.86 }) },
  // ---- Turma ----
  baby: { pt: 'Embala-neném', traits: ['homebody'], w: 0.9, group: 1, run: row('rock-baby', { act: 1, n: 4, gap: 0.92, T: 3.8 }) },
  train: { pt: 'Trenzinho', traits: ['joker', 'party'], w: 0.8, group: 1, run: train },
  rowing: { pt: 'Remada', traits: ['joker'], w: (c) => (c.d > 0 ? 0.7 : 0.2), group: 1, run: rowing },
  arch: { pt: 'Túnel de festa junina', traits: ['joker', 'party'], w: (c) => (c.d > 1 ? 0.7 : 0.15), group: 1, run: arch },
  photo: { pt: 'Foto da turma', traits: ['vain', 'joker'], w: 0.8, group: 1, run: photo },
  bowling: { pt: 'Boliche humano', traits: ['joker'], w: (c) => (c.d > 0 ? 0.7 : 0.15), group: 1, run: bowling },
  worship: { pt: 'Reverência ao craque', traits: ['vain'], w: (c) => (c.golaco ? 3 : 0.4), group: 1, run: worship },
  huddle: { pt: 'Roda pulando', traits: ['leader', 'professional'], w: (c) => 0.9 * (c.late ? 1.6 : 1), group: 1, run: huddle },
  shoulders: { pt: 'Nos ombros da turma', traits: ['leader'], w: (c) => (c.golaco || c.title ? 2.4 : c.n >= 3 ? 1.6 : 0.2), group: 1, run: shoulders },
  dive: { pt: 'Peixinho em fila', traits: ['party', 'joker'], w: 0.9, group: 1, run: diveLine },
  // ---- Dupla ----
  boots: { pt: 'Engraxa a chuteira', traits: ['joker', 'leader'], w: (c) => (c.golaco || c.fk ? 1.8 : 0.6), group: 1, run: boots },
  fishing: { pt: 'Pescaria', traits: ['joker'], w: (c) => (c.d > 0 ? 0.8 : 0.2), group: 1, run: fishing },
  bull: { pt: 'Toureiro', traits: ['joker'], w: (c) => (c.d > 0 ? 0.6 : 0.15), group: 1, run: bull },
  combo: { pt: 'Cumprimento ensaiado', traits: ['joker', 'party', 'professional'], w: 1.0, group: 1, run: duo('handshake-combo', 0.43, 3.0) },
  bump: { pt: 'Peitada no ar', traits: ['hothead', 'ambitious'], w: 0.9, group: 1, run: duo('chest-bump', 0.5, 1.6) },
  piggy: { pt: 'Pula nas costas', traits: ['party', 'homebody'], w: 0.9, group: 1, run: piggy },
  ballboy: { pt: 'Abraço no gandula', traits: ['homebody', 'loyal', 'quiet'], w: 0.8, run: ballboy },
  // ---- Sozinho ----
  roar: { pt: 'Desabafo', traits: ['hothead', 'leader', 'ambitious'], w: (c) => (c.equal || c.late ? 2.2 : 0.8), run: solo('roar', { T: 2.3, slow: 1 }) },
  shirt: { pt: 'Mostra a camisa', traits: ['loyal', 'leader', 'hothead'], w: (c) => (c.big ? 2 : 0.8), run: solo('show-shirt', { T: 2.7, cam: { d: 5, h: 0.75, y: 1.35, t: 1.05, w: 0.95 } }) },
  heart: { pt: 'Coração para a torcida', traits: ['homebody', 'loyal'], w: 1.0, run: solo('heart-hands', { T: 3.3, cam: { d: 5.6, y: 1.25, t: 1.2 } }) },
  ear: { pt: 'Mão na orelha', traits: ['hothead', 'vain'], w: (c) => (c.away ? 1.6 : 0.6), run: solo('cup-ear', { T: 3.5 }) },
  hush: { pt: 'Pede silêncio', traits: ['hothead'], w: (c) => (c.away ? 1.6 : c.big ? 0.6 : 0.15), run: solo('hush', { T: 3.0, cam: { d: 4.6, h: 1.15, y: 1.5, t: 0.85, w: 0.8 } }) },
  phone: { pt: 'Telefonema', traits: ['joker'], w: 0.6, run: solo('phone-call', { T: 3.9 }) },
  bow: { pt: 'Reverência', traits: ['vain', 'joker'], w: (c) => (c.golaco ? 1.6 : 0.6), run: solo('bow', { T: 3.3 }) },
  maestro: { pt: 'Rege a arquibancada', traits: ['leader', 'party'], w: 0.9, run: solo('raise-crowd', { T: 2.7, rel: PI, az: PI - 0.5, cam: { d: 6, h: 1.5, y: 1.5, w: 1.5, t: 1.5 } }) },
  name: { pt: 'Mostra o nome', traits: ['vain', 'ambitious'], w: 0.7, run: solo('name-back', { T: 3.4 }) },
  flex: { pt: 'Muque', traits: ['vain', 'ambitious'], w: 0.5, run: solo('flex', { T: 3.0 }) },
  preen: { pt: 'Ajeita o cabelo', traits: ['vain'], w: 0.25, run: solo('preen', { T: 3.7 }) },
  kiss: { pt: 'Beijo na câmera', traits: ['vain', 'party'], w: 0.5, run: solo('camera-kiss', { T: 3.0, az: 0, cam: { d: 3.6, h: 1.45, y: 1.42, t: 0.8, w: 0.75, move: {} } }) },
  shrug: { pt: 'Dá de ombros', traits: ['quiet', 'vain'], w: (c) => (c.golaco ? 1.4 : 0.35), run: solo('shrug', { T: 2.4 }) },
  nap: { pt: 'Soneca', traits: ['joker', 'homebody'], w: 0.35, run: solo('nap', { T: 3.0 }) },
  scope: { pt: 'Luneta', traits: ['joker'], w: 0.4, run: solo('binoculars', { T: 3.4 }) },
  watch: { pt: 'Ainda dava tempo', traits: ['ambitious', 'hothead'], w: (c) => (c.late ? 1.8 : 0), run: solo('tap-watch', { T: 2.4 }) },
  tears: { pt: 'Chora de alegria', traits: ['homebody', 'loyal', 'quiet'], w: (c) => (c.title ? 2 : c.late || c.pen && c.big ? 0.9 : 0.15), run: tears },
  flip: { pt: 'Mortal', traits: ['vain', 'party', 'ambitious'], w: 0.8, run: acrobat },
  // ---- Contexto ----
  respect: { pt: 'Sem festa: gol no ex-clube', w: 0, run: respect },
  hurry: { pt: 'Pega a bola e corre', w: 0, run: hurry },
  title: { pt: 'Gol do título: o banco invade', w: 0, run: title },
};

// ---------- Roteiros próprios ----------
/** Agarra-se ao alambrado com a torcida do outro lado. */
function* fence(S, X) {
  const { D, M } = S, { h, mates, F, t } = X, G = deck(S, X), [nx, nz] = F.n, sd = X.sd || 1, wall = M.level < 3 && X.c?.near; X.K = { x: F.x + nx * (M.level < 2 ? 0.95 : 0.9), z: F.z + nz * (M.level < 2 ? 0.95 : 0.9) }; const Q = deck(S, X);
  if (wall) for (let i = 0; i < 3; i++) { const p = S.extra(FAN + i, 'fan', t); Q.set(p, (i - 1) * 0.66, -(M.level < 2 ? 0.83 : 0.78), 0, i === 1 ? 'party' : 'party'); }
  Q.set(h, 0, 0.0, PI, wall && M.level > 0 ? 'sh-fence' : 'play', { base: 0.42 }); const L = Q.line(mates.slice(0, 5), sd * 4, 0.6); Q.rest(mates.slice(5)); D.warm(0.3); if (!(wall && M.level > 0)) Q.act(h, 'raise-crowd', {});
  L.forEach((p, i) => Q.come(p, [0.9, 1.7, 2.5, 3.3, 4.1][i] * sd, 0.05 + (i > 1 ? 0.2 : 0), V.sprint, i % 2 ? 'party' : 'sh-wave-arms', {}, { x: F.x, z: F.z })); Q.cam(0.35 * sd, 0.1, -0.42 * sd, { d: 7.4, h: 1.2, w: 2.0, t: 1.65, y: 1.35, move: { d: -0.3, az: 0.04 * sd } }); yield S.T(2.1, 1.4, 1.2);
  if (S.mode === 2) return; if (wall) { G.st(h, 'play', { fade: 0.3 }); D.at(0.35, () => { Q.act(h, 'hug', { toward: { x: F.x, z: F.z } }); Q.act(D.P[FAN + 1], 'hug', { toward: h }); }); } Q.cam(0.1 * sd, 0, -0.95 * sd, { d: 5.6, h: 1.1, w: 1.35, t: 1.45, y: 1.25, move: { d: -0.2 } }); if (S.full) { yield 0.7; S.slow(0.55); yield 0.7; S.slow(1); } else yield 1.0;
}
/** Um deita, os outros voam em cima. */
function* pile(S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1; G.set(h, 0, 0, 0.7, 'sh-heap', { v: 1, base: 0 }); G.set(mates[0], 0.05, 0.1, 1.5, 'sh-heap', { v: 0, base: 0.26 }); const L = mates.slice(1, S.mode === 2 ? 3 : 5), far = mates.slice(5, 8); far.forEach((p, i) => G.set(p, (i - 1) * 1.2 - 0.3, -1.4 - (i % 2) * 0.3, 0, ['party', 'sh-wave-arms', 'party'][i])); G.rest(mates.slice(8));
  L.forEach((p, i) => { const a = [1.45, -1.3, 0.55, -0.45][i], q = G.P(Math.sin(a) * (2.6 + i * 1.3), Math.cos(a) * (2.6 + i * 1.3)), c = G.P(0, 0); G.set(p, Math.sin(a) * (2.6 + i * 1.3), Math.cos(a) * (2.6 + i * 1.3), a + PI); const go = G.P(Math.sin(a) * 1.5, Math.cos(a) * 1.5); p.lock = 0; S.go(p, go.x, go.z, V.sprint, { stop: 0.05, free: true }); const T = Math.max(0.1, hyp(go.x - q.x, go.z - q.z) / 5.2), h2 = 0.5 + i * 0.22; D.at(T, () => { G.act(p, 'pile-dive', { d: 1.5, h: h2, toward: c }); D.at(0.42, () => G.st(p, 'sh-heap', { v: i % 2 ? 2 : 0, base: h2, fade: 0.4 })); }); });
  D.warm(0.12); G.cam(0, 0, 0.3 * sd, { d: 7.5, h: 0.75, w: 1.9, t: 1.35, y: 0.75, move: { az: 0.06 * sd, d: -0.2 } }); if (S.full) { yield 0.75; S.slow(0.6); yield 0.6; S.slow(1); yield 1.35; G.cam(0, 0, -0.9 * sd, { d: 6, h: 0.7, w: 1.6, t: 1.2, y: 0.85, move: { az: 0.1 * sd } }); yield 1.0; } else yield S.T(2, 1.8, 1.3);
}
/** O avião e a esquadrilha fazem a curva e vêm na direção da lente. */
function* squadron(S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = [h, ...mates.slice(0, 4)], k = [0, -1, 1, -2, 2], ex = -0.79 * sd, en = 0.61, at = (i, u, n) => [u + 0.61 * sd * k[i] * 1.35 - ex * Math.abs(k[i]) * 1.05, n + 0.79 * k[i] * 1.35 - en * Math.abs(k[i]) * 1.05]; L.forEach((p, i) => { G.set(p, ...at(i, sd * 2.6, 1.9), 0.91 * -sd); p.low = false; G.go(p, ...at(i, -sd * 3.4, 6.5), V.run * 0.86, { free: true }); }); G.rest(mates.slice(4)); D.warm(0.4); L.forEach((p, i) => D.at(i * 0.08, () => S.act(p, 'airplane', {}, 0)));
  G.follow(h, -0.55 * sd, { d: 9, h: 0.9, w: 2.3, t: 1.6, lead: 0, clip: 0.25 }); yield S.T(2.2, 1.5, 1.3); if (S.full) { G.follow(h, -0.05 * sd, { d: 7, h: 0.8, w: 1.9, t: 1.45, lead: 0.1 }); yield 0.9; }
}
/** Escorrega de joelhos da corrida e recebe a turma no chão. */
function* kneeSlide(S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1; G.set(h, sd * 4.2, 0.6, -sd * PI / 2); h.low = false; G.go(h, -sd * 6, 0.6, V.fast); const L = G.line(mates.slice(0, S.mode === 2 ? 3 : 5), sd * 6, 0.1, 0.9, 1.0); L.forEach((p, i) => G.go(p, sd * (2.4 + (i >> 1) * 1.0), 0.1 + (i % 2) * 1.0, V.fast)); G.rest(mates.slice(5)); D.warm(0.45); G.act(h, 'knee-slide-fists', { stay: 1 });
  const q = G.P(-sd * 0.4, 0.6); G.follow(h, -0.75 * sd, { d: 7.5, h: 0.62, w: 1.7, t: 1.3, y: 0.95, lead: 0.05, depth: 1.05 }); if (S.full) { yield 1.15; S.slow(0.5); yield 0.6; S.slow(1); yield 0.55; } else yield S.T(2, 1.6, 1.2);
  if (S.mode === 2) return; G.st(h, 'sh-kneel', { up: 0.2, fade: 0.3 }); G.mob(L.slice(0, 2), h, 0.62, -0.5 * sd, 'sh-kneel-hug'); L.slice(2).forEach((p, i) => { const a = -0.5 * sd + PI + [0, 1.05, -1.05][i], x = h.x + Math.sin(G.a + a) * 1.12, z = h.z + Math.cos(G.a + a) * 1.12; p.lock = 0; S.go(p, x, z, V.fast, { stop: 0.08 }); D.at(Math.max(0.1, D.eta(p, x, z)), () => { S.hold(p, h); D.at(0.1, () => G.st(p, i % 2 ? 'sh-clap' : 'party')); }); }); S.cut(low(D, h, G.a - 0.5 * sd, { fix: true, d: 6.5, h: 0.85, w: 1.5, t: 1.35, y: 0.95, lead: 0, skip: [...X.cast], move: { az: -0.08 * sd } })); yield S.T(1.7, 1.0); return q;
}
/** Passo ensaiado de três ou quatro, sorteado entre os três da casa. */
function* routine(S, X) { const k = ['routine-side', 'routine-spin', 'routine-slide'][Math.floor(S.D.rand() * 3)]; yield* row(k, { act: 1, n: S.D.rand() < 0.5 ? 3 : 4, gap: 1.12, T: 4.1 })(S, X); }
/** Abraça o treinador na beira do campo: pula no colo dele. */
function* coachHug(S, X) {
  const { D } = S, { h, mates, coach } = X, G = deck(S, X), sd = X.sd || 1; if (!coach || coach.out && coach.i < COACH) { yield* huddle(S, X); return; } S.used.add(coach.i); G.set(coach, 0, 0, sd * PI / 2, 'sh-coach-cross'); G.set(h, sd * 4.6, 0.35, -sd * PI / 2); h.low = false; G.go(h, sd * 0.95, 0.05, V.fast); const L = G.line(mates.slice(0, 4), sd * 6.2, 0.6); L.forEach((p) => G.go(p, sd * 3.4, 0.7, V.run)); G.rest(mates.slice(4)); D.warm(0.4); G.act(coach, 'coach-leap', {});
  G.cam(0.5 * sd, 0, 0.35 * sd, { d: 7.5, h: 1.0, w: 1.7, t: 1.45, y: 1.15 }); yield* D.until(() => hyp(h.x - coach.x, h.z - coach.z) < 1.25, S.T(1.6, 1.2, 0.9)); G.st(coach, 'sh-hold', { mate: h.i, fade: 0.25 }); G.st(h, 'sh-held', { on: coach.i, mate: coach.i, hop: 0.2, fade: 0.36 }); yield 0.45; if (S.mode === 2) { yield 0.6; return; } if (S.full) S.slow(0.6); yield S.T(0.55, 0.4); S.slow(1);
  L.forEach((p, i) => { const a = [1.6, 0.6, 2.6, 1.0][i] * sd, r = i === 3 ? 1.9 : 1.0; G.come(p, Math.sin(a) * r, Math.cos(a) * r * 0.95, V.sprint, i < 2 ? 'sh-mob' : 'party', { mate: h.i }, coach); }); G.cam(0.1 * sd, 0.1, -0.35 * sd, { d: 6.6, w: 1.5, t: 1.45, y: 1.2, move: { d: -0.2 } }); yield S.T(1.5, 0.9);
}
/** Samba na roda: o goleador no meio, a turma na palma. */
function* circle(S, X, st) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = mates.slice(0, S.mode === 2 ? 4 : 7); G.set(h, 0, 0.1, 0, st); halfMoon(G, L); G.rest(mates.slice(7)); D.warm(0.3); G.cam(0, -0.2, 0.12 * sd, { d: 9, h: 1.05, w: 2.15, t: 1.5, y: 1.1, move: { az: -0.08 * sd, d: -0.2 } }); yield S.T(2.0, 1.8, 1.5); if (!S.full) return;
  G.cam(0, 0.1, -0.45 * sd, { d: 5.2, h: 0.55, w: 1.05, t: 1.28, y: 0.95, move: { az: 0.14 * sd } }); yield 1.6; const p = L[Math.floor(L.length / 2)]; G.go(p, 0.95 * sd, 0.35, V.jog); D.at(0.6, () => { G.st(p, st, { off: 0.5 }); }); G.cam(0.4 * sd, 0, 0.2 * sd, { d: 7, h: 0.9, w: 1.7, t: 1.4, y: 1.05 }); yield 1.7;
}
function* pagode(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1; G.set(h, 0.72, 0.75, 0, 'sh-samba'); [['sh-cavaco', -1.3, -0.2, 0.35], ['sh-pandeiro', -0.25, -0.5, 0.1], ['sh-surdo', 1.75, -0.25, -0.35]].forEach(([st, u, n, r], i) => G.set(mates[i], u, n, r, st)); mates.slice(3, 6).forEach((p, i) => G.set(p, [-2.35, 2.75, -0.85][i], [-0.6, -0.7, -1.45][i], [0.6, -0.6, 0][i], 'sh-clap', { high: 1 })); G.rest(mates.slice(6)); D.warm(0.3); G.cam(0, 0, 0.1 * sd, { d: 9, h: 1.0, w: 2.2, t: 1.5, y: 1.1, move: { d: -0.25 } }); yield S.T(2.2, 1.9, 1.4); if (S.full) { G.cam(-0.6 * sd, -0.2, -0.5 * sd, { d: 5.4, h: 0.85, w: 1.2, t: 1.3, y: 1.15, move: { az: 0.1 * sd } }); yield 1.7; } }
function* forro(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, [b, c, d, ...R] = mates; G.set(h, -0.24, 0.2, PI / 2, 'sh-forro', { mate: b.i }); G.set(b, 0.24, 0.2, -PI / 2, 'sh-forro-par', { mate: h.i }); if (c && d && S.full) { G.set(c, 1.35, -0.9, PI / 2 + 0.3, 'sh-forro', { mate: d.i }); G.set(d, 1.35 + 0.48 * Math.cos(0.3), -0.9 - 0.48 * Math.sin(0.3), -PI / 2 + 0.3, 'sh-forro-par', { mate: c.i }); } R.slice(0, 3).forEach((p, i) => G.set(p, [-1.7, -2.3, -0.9][i], [-0.8, 0.1, -1.4][i], 0.5, 'sh-clap')); G.rest(R.slice(3)); D.warm(0.3); G.cam(0.1, 0, 0.25 * sd, { d: 7.5, h: 0.95, w: 1.75, t: 1.42, y: 1.1, move: { az: -0.07 * sd } }); yield S.T(2.4, 2.0, 1.4); if (S.full) { G.cam(0, 0.2, -0.3 * sd, { d: 5, h: 1.1, w: 0.95, t: 1.2, y: 1.15, move: { az: 0.1 * sd } }); yield 1.6; } }
function* capoeira(S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(h, -0.95, 0.3, PI / 2, 'sh-ginga'); G.set(b, 0.95, 0.3, -PI / 2, 'sh-ginga', { off: 0.5 }); halfMoon(G, mates.slice(1, 7), 2.1); G.rest(mates.slice(7)); D.warm(0.4); G.cam(0, 0, 0.12 * sd, { d: 9, h: 0.9, w: 2.1, t: 1.45, y: 1.0, move: { az: -0.06 * sd } }); yield S.T(1.1, 0.8, 0.5); G.act(h, 'meia-lua', {}); D.at(0.35, () => G.act(b, 'grief-crouch', { contact: 0.4 })); yield S.T(1.5, 1.2, 0.8); if (!S.full) return;
  G.st(b, 'sh-ginga', { off: 0.5, fade: 0.3 }); G.act(b, 'meia-lua', { foot: -1 }); G.cam(0, 0.2, -0.4 * sd, { d: 6.4, h: 0.65, w: 1.5, t: 1.35, y: 0.95, move: { az: 0.1 * sd } }); yield 1.5; G.st(h, 'play'); G.act(h, 'backflip', {}); yield 1.7;
}
function* train(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = [h, ...mates.slice(0, S.mode === 2 ? 3 : 5)]; L.forEach((p, i) => { G.set(p, sd * (2.6 + i * 0.82), 0.3, -sd * PI / 2, 'sh-train', i ? { mate: L[i - 1].i } : {}); p.low = true; G.go(p, -sd * (9 - i * 0.82), 0.3, 1.75); }); G.rest(mates.slice(5)); D.warm(0.5); G.follow(L[1], 0.25 * sd, { d: 9, h: 0.9, w: 2.3, t: 1.45, y: 1.05, lead: 0 }); yield S.T(2.1, 1.8, 1.4); if (S.full) { G.follow(h, -1.05 * sd, { d: 5.6, h: 0.85, w: 1.2, t: 1.35, y: 1.15, lead: 0.1 }); yield 1.5; } }
function* rowing(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = [h, ...mates.slice(0, 3)]; L.forEach((p, i) => G.set(p, sd * (-1.35 + i * 0.95), 0.2, -sd * PI / 2, 'sh-row')); const c = mates[3]; if (c) G.set(c, -sd * 2.9, -1.1, sd * 0.9, 'sh-clap', { high: 1 }); mates.slice(4, 7).forEach((p, i) => G.set(p, (i - 1) * 1.1, -1.3, 0, 'party')); G.rest(mates.slice(7)); D.warm(0.35); G.cam(-0.1 * sd, 0.2, 0.2 * sd, { d: 8.5, h: 0.7, w: 2.15, t: 1.25, y: 0.65, move: { d: -0.2 } }); yield S.T(2.3, 1.9, 1.4); if (S.full) { G.cam(-1 * sd, 0.2, -0.75 * sd, { d: 5, h: 0.5, w: 1.1, t: 1.05, y: 0.55 }); yield 1.5; } }
function* arch(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = mates.slice(0, 6); L.forEach((p, i) => { const k = i >> 1, s = i % 2 ? 1 : -1; G.set(p, (k - 1) * 1.05, s * 0.75, s > 0 ? PI : 0, 'sh-arch'); }); G.set(h, sd * 3.8, 0, -sd * PI / 2); h.low = true; G.go(h, -sd * 4.4, 0, V.jog); G.rest(mates.slice(6)); D.warm(0.4); S.act(h, 'run-arms', {}, 0); G.cam(-0.3 * sd, 0, -1.25 * sd, { d: 8, h: 0.95, w: 1.7, t: 1.5, y: 1.15 }); yield S.T(2.1, 1.6, 1.3); if (S.full) { S.act(h, 'bow', {}, 0); G.follow(h, -0.3 * sd, { d: 7, w: 1.7, lead: 0 }); yield 1.6; } }
function* photo(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, [ph, a, b, c, d, e] = mates; G.set(h, 0, 0, 0, 'sh-pose-cross'); [[a, -0.95, -0.1, 0.12, 'sh-pose-flex'], [b, 0.95, -0.1, -0.12, 'sh-wave-arms'], [c, -0.5, 0.75, 0.1, 'sh-pose-crouch'], [d, 0.55, 0.95, 0, 'sh-pose-lie'], [e, 1.8, -0.2, -0.2, 'sh-pose-flex']].forEach(([p, u, n, r, st]) => G.set(p, u, n, r, st)); G.set(ph, -sd * 0.5, 3.1, PI + 0.15 * sd); G.rest(mates.slice(6)); D.warm(0.3); G.act(ph, 'photo-click', {}); G.cam(0.1, 0.9, 0.62 * sd, { d: 8.5, h: 1.15, w: 2.1, t: 1.5, y: 1.0, move: { d: -0.2 } }); yield S.T(1.9, 1.8, 1.3); D.emit('camera', {}); if (S.full) { { const q = G.P(-sd * 3.2, 2.6); S.put(ph, q.x, q.z, ph.facing); ph.lock = D.t + 30; } S.cut(low(D, G.P(0.15, 0.2), G.a, { fix: true, d: 6.5, h: 1.0, w: 1.75, t: 1.35, y: 0.95, lead: 0, skip: [...X.cast, ph], clip: 0.62, sway: 0 })); yield 1.5; } }
function* bowling(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = mates.slice(0, 6), Q = [[0, 0], [0.6, 0.42], [0.6, -0.42], [1.2, 0.84], [1.2, 0], [1.2, -0.84]]; G.set(h, sd * 3.4, 0.2, -sd * PI / 2); L.forEach((p, i) => G.set(p, -sd * (1.1 + Q[i][0]), 0.2 + Q[i][1], sd * PI / 2, 'sh-pin')); G.rest(mates.slice(6)); D.warm(0.2); const B = D.ball, po = D.poss; D.give(h, 'hand'); D.poss = po; const bw = G.act(h, 'bowl', {}); D.at((bw.contact || 1.12) - 0.04, () => { D.actors.hold?.(h.i, false); B.owner = null; const q = G.P(-sd * 3.4, 0.2); B.roll(q.x, q.z, 9.5); }); L.forEach((p, i) => D.at(1.62 + Q[i][0] * 0.16, () => { const r = G.act(p, 'pin-fall', { delay: (i % 3) * 0.05, stay: 1.6 }); D.at(r.contact + 0.55, () => G.st(p, i % 2 ? 'sh-laugh' : 'sh-starfish', { fade: 0.3 })); }));
  G.cam(0.42 * sd, 0.2, 0.22 * sd, { d: 10, h: 0.95, w: 3.3, t: 1.6, y: 0.95 }); yield S.T(2.75, 2.4, 1.9); if (S.full) { G.follow(h, -0.7 * sd, { d: 6.4, h: 0.85, w: 1.4, t: 1.4, lead: 0 }); yield 1.4; } }
function* worship(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = mates.slice(0, 4); G.set(h, 0, -0.5, 0, 'sh-pose-cross'); L.forEach((p, i) => { const a = (i - (L.length - 1) / 2) * 0.62; G.set(p, Math.sin(a) * 1.9, -0.5 + Math.cos(a) * 1.5, a + PI); }); mates.slice(4, 7).forEach((p, i) => G.set(p, [-2.3, 2.3, 1.3][i], [-0.8, -0.8, -1.5][i], [0.7, -0.7, -0.3][i], 'sh-clap', { high: 1 })); G.rest(mates.slice(7)); D.warm(0.2); L.forEach((p, i) => D.at(i * 0.05, () => G.act(p, 'worship', {}))); D.at(1.1, () => G.act(h, 'bow', {})); G.cam(0, -0.1, 0.55 * sd, { d: 8, h: 0.85, w: 1.95, t: 1.45, y: 0.95, move: { az: -0.08 * sd } }); yield S.T(3.3, 2.2, 1.5); if (S.full) { G.cam(0, -0.5, -0.15 * sd, { d: 5.2, h: 0.55, w: 1.05, t: 1.3, y: 1.15, clip: 0.5 }); yield 1.0; } }
function* huddle(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = [h, ...mates.slice(0, 6)], n = L.length, r = n * 0.125; L.forEach((p, i) => { const a = i / n * PI * 2; G.set(p, Math.sin(a) * r, Math.cos(a) * r, a + PI, 'sh-huddle-jump', { gap: 2 * Math.sin(PI / n) * r / 1.055 }); }); G.rest(mates.slice(6)); D.warm(0.3); G.cam(0, 0, 0.3 * sd, { d: 7.5, h: 0.8, w: 1.7, t: 1.45, y: 1.05, move: { az: 0.16 * sd, d: -0.2 } }); yield S.T(2.2, 1.7, 1.3); if (S.full) { S.cut(shot('low', { at: G.P(0, 0), from: { az: G.a, d: 0.7, h: 0.4 }, free: true, w: 0.95, t: 0.8, y: 1.75, clip: 0.05, sway: 0.2, move: { az: 0.3 } })); yield 1.2; } }
/** No pescoço de um, a turma em volta, andando devagar para a torcida. */
function* shoulders(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(b, sd * 0.9, 0.7, -sd * PI / 2 + 0.25 * sd, 'sh-carry', { mate: h.i }); G.set(h, sd * 0.9, 0.7, 0, 'sh-ride', { on: b.i }); const v = 1.05; G.go(b, -sd * 5, 1.2, v); mates.slice(1, 6).forEach((p, i) => { G.set(p, sd * (0.9 + [0.95, -1.0, 1.8, -1.9, 0.1][i]), 0.7 + [-0.5, -0.55, -0.25, -0.2, -1.15][i], -sd * PI / 2, i % 2 ? 'party' : 'play'); if (i % 2 === 0) { G.go(p, -sd * (5 - [0.95, 0, 1.8, 0, 0.1][i]), 1.2 + [-0.5, 0, -0.25, 0, -1.15][i], v); D.at(0.2 + i * 0.1, () => S.act(p, 'applaud-high', {}, 0)); } }); G.rest(mates.slice(6)); D.warm(0.45); G.follow(b, 0.2 * sd, { d: 8.5, h: 0.75, w: 1.8, t: 1.75, y: 1.5, lead: 0, move: { d: -0.2 } }); yield S.T(2.3, 1.8, 1.4); if (S.full) { S.slow(0.6); G.follow(b, -0.8 * sd, { d: 6, h: 0.6, w: 1.2, t: 1.45, y: 1.75, lead: 0.1 }); yield 0.95; S.slow(1); } }
function* diveLine(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, L = [h, ...mates.slice(0, 3)], k = [0, -1, 1, 2]; L.forEach((p, i) => { G.set(p, -0.4 + k[i] * 1.05, -2.2 - (i % 2) * 0.3, 0); p.low = false; G.go(p, -0.4 + k[i] * 1.05, 9, V.fast * 0.95); }); X.K = { ...X.K }; G.rest(mates.slice(3)); D.warm(0.4); L.forEach((p, i) => D.at(i * 0.1, () => G.act(p, 'belly-slide', { stay: 1 }))); G.cam(0, 2.6, 0.5 * sd, { d: 8.5, h: 0.6, w: 2.4, t: 1.35, y: 0.7 }); if (S.full) { yield 0.55; S.slow(0.5); yield 0.7; S.slow(1); yield 1.4; } else yield S.T(2, 1.8, 1.4); }
function* boots(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(h, -0.36, 0, PI / 2); G.set(b, 0.36, 0, -PI / 2); mates.slice(1, 5).forEach((p, i) => G.set(p, [-1.5, 1.6, -0.6, 0.9][i], [-0.7, -0.7, -1.4, -1.4][i], [0.6, -0.6, 0.2, -0.2][i], i % 2 ? 'sh-clap' : 'cs-hips')); G.rest(mates.slice(5)); D.warm(0.1); G.act(h, 'boot-shown', { mate: b.i }); G.act(b, 'boot-shine', { mate: h.i }); G.cam(0.05, 0, 0.18 * sd, { d: 7, h: 0.8, w: 1.5, t: 1.4, y: 1.0, move: { d: -0.2 } }); yield S.T(1.9, 1.9, 1.4); if (S.full) { G.cam(0.1, 0, -0.35 * sd, { d: 4.4, h: 0.6, w: 0.85, t: 0.75, y: 0.62, move: { az: 0.1 * sd } }); yield 1.1; G.cam(-0.1, 0, 0.5 * sd, { d: 6, h: 0.7, w: 1.2, t: 1.4, y: 1.1 }); yield 1.0; } }
function* fishing(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = -1, b = mates[0]; /* o peixe vem de cabeça */ G.set(h, sd * 1.7, 0.2, -sd * PI / 2); G.set(b, -sd * 1.2, 0.3, 0.1, 'sh-fish'); mates.slice(1, 5).forEach((p, i) => G.set(p, sd * [2.7, 0.2, -0.9, 3.4][i], [-0.8, -1.3, -1.4, -0.4][i], [-0.4, 0, 0, -0.7][i] * sd, i % 2 ? 'party' : 'sh-clap')); G.rest(mates.slice(5)); D.warm(0.2); G.act(h, 'fish-cast', {}); D.at(1.9, () => G.act(b, 'fish-haul', { toward: null })); G.cam(0.2 * sd, 0.1, 0.18 * sd, { d: 9, h: 0.85, w: 2.4, t: 1.5, y: 0.9, move: { d: -0.15 } }); yield S.T(2.2, 2.3, 1.7); if (S.full) { G.follow(b, -0.5 * sd, { d: 5, h: 0.5, w: 1.2, t: 1.0, y: 0.4, lead: 0 }); yield 1.1; G.follow(h, 0.45 * sd, { d: 6, h: 0.85, w: 1.2, t: 1.35, lead: 0 }); yield 1.2; } }
function* bull(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(h, 0, 0, sd * PI / 2); G.set(b, sd * 4, 0.62, -sd * PI / 2, 'sh-bull'); mates.slice(1, 6).forEach((p, i) => G.set(p, (i - 2) * 0.95, -1.35 - (i % 2) * 0.25, 0, i % 2 ? 'party' : 'sh-wave-arms')); G.rest(mates.slice(6)); D.warm(0.2); D.at(0.15, () => { G.act(h, 'matador', { foot: sd > 0 ? -1 : 1 }); G.go(b, -sd * 4.5, 0.62, 3.6); }); G.cam(0.3 * sd, 0.2, 0.15 * sd, { d: 8.5, h: 0.95, w: 2.2, t: 1.5, y: 1.05 }); yield S.T(1.9, 1.8, 1.5); if (S.full) { G.follow(h, -0.45 * sd, { d: 5.6, h: 0.65, w: 1.1, t: 1.4, lead: 0 }); yield 1.5; } }
/** Dois de frente um para o outro. */
function duo(act, half, T) { return function* (S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(h, -half, 0.1, PI / 2); G.set(b, half, 0.1, -PI / 2); const L = G.line(mates.slice(1, 5), sd * 4.4, 0.3); G.rest(mates.slice(5)); D.warm(0.1); G.act(h, act, { mate: b.i }); G.act(b, act, { mate: h.i }); L.forEach((p) => G.go(p, sd * 2.2, 0.3, V.jog)); G.cam(0, 0.1, 0.15 * sd, { d: 6, h: 0.9, w: 1.25, t: 1.42, y: 1.15, move: { d: -0.15 } }); yield S.T(T, T * 0.8, 1.1); if (S.mode === 2) return; G.st(h, 'sh-mobbed', { fade: 0.3 }); const e = G.mob([b, ...L], h, 0.58, -0.4 * sd); G.cam(-0.2, 0.1, -0.4 * sd, { d: 7, w: 1.5, t: 1.42, h: 1.0, move: { az: 0.08 * sd } }); yield Math.min(1, e) + S.T(1.1, 0.5); }; }
function* piggy(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, b = mates[0]; G.set(h, sd * 1.2, 0.4, -sd * PI / 2 + 0.3 * sd, 'play'); h.low = false; G.go(h, -sd * 4, 1.0, 1.9); S.act(h, 'run-arms', {}, 0); G.set(b, sd * 3.6, 0.2, -sd * PI / 2); b.low = false; G.go(b, -sd * 2, 0.7, V.sprint); const L = G.line(mates.slice(1, 5), sd * 5, 0.5); L.forEach((p) => G.go(p, -sd * 1.6, 0.6, V.run)); G.rest(mates.slice(5)); D.warm(0.35); G.follow(h, 0.35 * sd, { d: 8, h: 0.9, w: 1.9, t: 1.5, lead: 0 }); yield* D.until(() => hyp(h.x - b.x, h.z - b.z) < 1.15, S.T(1.4, 1.1, 0.8)); D.actors.act && G.st(h, 'sh-piggy', { mate: b.i, fade: 0.3 }); h.lock = 0; G.st(b, 'sh-on-back', { on: h.i, mate: h.i, hop: 0.24, fade: 0.38 }); D.at(0.1, () => G.go(h, -sd * 5, 1.2, 1.5)); yield S.T(1.4, 1.0, 0.7); if (S.full) { G.follow(h, -0.7 * sd, { d: 6, h: 0.75, w: 1.3, t: 1.5, y: 1.25, lead: 0.1 }); yield 1.4; } }
/** Corre até o gandula, levanta o menino e gira com ele. */
function* ballboy(S, X) {
  const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, k = S.extra(FAN, 'gandula'); G.set(k, 0, -0.1, sd * PI / 2, 'sh-kneel-wait'); G.set(h, sd * 4, 0.3, -sd * PI / 2); h.low = false; G.go(h, sd * 0.75, 0, V.fast); const L = G.line(mates.slice(0, 4), sd * 5.8, 0.4); L.forEach((p) => G.go(p, sd * 3.2, 0.6, V.run)); G.rest(mates.slice(4)); D.warm(0.35); G.act(k, 'coach-leap', {}); G.cam(0.4 * sd, 0, 0.3 * sd, { d: 7.4, h: 0.85, w: 1.7, t: 1.65, y: 1.25 });
  yield* D.until(() => hyp(h.x - k.x, h.z - k.z) < 1.0, S.T(1.4, 1.1, 0.8)); G.st(h, 'sh-lift-kid', { mate: k.i, fade: 0.3 }); G.st(k, 'sh-lifted', { on: h.i, mate: h.i, hop: 0.12, fade: 0.4 }); yield 0.45; G.act(h, 'spin-round', {}); if (S.full) S.slow(0.75); yield S.T(1.5, 0.9, 0.6); S.slow(1); if (S.mode === 2) return; L.forEach((p, i) => G.come(p, sd * 0.4 + [1.05, 0.65, -0.5, -1.05][i] * sd, [-0.35, -1.1, -1.2, -0.4][i], V.sprint, i % 2 ? 'sh-clap' : 'party', {}, h)); G.follow(h, -0.35 * sd, { d: 6.6, w: 1.5, t: 1.6, y: 1.35, lead: 0 }); yield S.T(1.3, 0.7);
}
function* tears(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1; G.set(h, 0, 0, 0.1 * sd); const L = G.line(mates.slice(0, 4), sd * 4.6, 0.2); G.rest(mates.slice(4)); D.warm(0.1); G.act(h, 'tears-joy', {}); L.forEach((p, i) => G.go(p, sd * (1.9 + i * 0.3), 0.3, V.walk, { face: h })); G.cam(0, 0, -0.35 * sd, { d: 5.6, h: 0.7, w: 1.05, t: 1.2, y: 0.9, move: { d: -0.2 } }); yield S.T(2.6, 1.8, 1.2); if (S.mode === 2) return; L.forEach((p, i) => G.come(p, [0.62, -0.62, 0.45, -0.5][i], [0.1, 0.05, -0.62, -0.62][i], V.run, i < 2 ? 'sh-kneel-hug' : 'sh-mob', { mate: h.i }, h)); G.cam(0, 0, 0.3 * sd, { d: 6, h: 0.8, w: 1.4, t: 1.35, y: 0.95, move: { az: -0.08 * sd } }); yield S.T(2.2, 1.1); }
/** Mortal, estrela ou cambalhota, vindo da corrida; e a turma chega. */
function* acrobat(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1, k = ['cartwheel', 'front-flip', 'roll'][Math.floor(D.rand() * 3)]; G.set(h, sd * 3.9, 0.5, -sd * PI / 2); h.low = false; G.go(h, -sd * 7, 0.5, 4.4); const L = G.line(mates.slice(0, 5), sd * 6.4, 0.3, 0.7); L.forEach((p) => G.go(p, sd * 2.6, 0.4, V.run)); G.rest(mates.slice(5)); D.warm(0.42); G.act(h, k, {}); G.cam(0.4 * sd, 0.5, 0.12 * sd, { d: 9, h: 0.75, w: 2.4, t: 1.6, y: 1.15 }); yield S.T(1.25, 1.1, 0.9); if (S.full && k !== 'roll') { S.put(h, h.x, h.z, G.a + 0.15 * sd); D.warm(0.05); G.act(h, 'backflip', {}); G.follow(h, -0.55 * sd, { d: 7.4, h: 0.6, w: 1.5, t: 1.65, y: 1.25, lead: 0 }); yield 0.45; S.slow(0.5); yield 0.75; S.slow(1); yield 0.8; } if (S.mode === 2) return; G.st(h, 'sh-mobbed', { fade: 0.3 }); const e = G.mob(L, h, 0.58, -0.45 * sd); G.follow(h, -0.45 * sd, { d: 7, w: 1.5, lead: 0 }); yield Math.min(1.1, e) + S.T(0.9, 0.4); }
/** Gol no ex-clube: não há festa; os companheiros entendem e chegam de mansinho. */
function* respect(S, X) { const { D } = S, { h, mates } = X, G = deck(S, X), sd = X.sd || 1; G.set(h, 0, 0.6, 0.15 * sd); const L = G.line(mates.slice(0, 3), sd * 3.6, 0.7); G.rest(mates.slice(3)); D.warm(0.1); G.act(h, 'respect', {}); L.forEach((p, i) => G.go(p, sd * (1.6 + i * 0.4), 0.7, V.walk, { face: h })); G.cam(0, 0.6, -0.2 * sd, { d: 5, h: 0.95, w: 0.95, t: 1.1, y: 1.35, move: { d: -0.15 } }); yield S.T(2.9, 1.9, 1.2); if (S.mode === 2) return; G.st(h, 'sh-walk-sad', { fade: 0.4 }); L.forEach((p, i) => { if (i) return; G.come(p, sd * 0.52, 0.62, V.walk, 'sh-console', { mate: h.i }); }); S.act(L[1] || L[0], 'clap', { toward: h }, 0); G.cam(0.2 * sd, 0.6, 0.35 * sd, { d: 6.4, w: 1.35, t: 1.4, y: 1.15 }); yield S.T(1.7, 0.9); }
/** Prende numa pose, no lugar. */
function G0(S, p, st, o = {}) { S.D.stance(p, st, { fade: 0.01, ...o }); S.D.actors.settle?.(p.i); p.low = true; p.lock = S.D.t + 30; }
/** Ainda atrás no placar: busca a bola na rede, chama o time e corre para o meio. */
function* hurry(S, X) {
  const { D } = S, { h, mates, t } = X, d = D.dir(t), B = D.ball, gx = d * (GX - 0.4), gz = clamp(B.z || 0, -1.6, 1.6); X.cast = new Set([h]); S.put(h, gx - d * 2.2, gz + 0.5, d * PI / 2); h.low = false; S.go(h, gx + d * 0.1, gz, V.fast, { stop: 0.05, free: true }); mates.forEach((p, i) => { S.put(p, d * (12.4 - (i >> 1) * 1.0), (i % 2 ? -1 : 1) * (3.4 + (i >> 1) * 0.9), d * PI / 2, 'play'); S.hold(p, h); }); const gk = D.gk(1 - t); if (gk) { S.put(gk, d * (GX - 1.3), gz > 0 ? -1.7 : 1.7, -d * PI / 2); G0(S, gk, 'cs-beaten'); } park(S, D.P.filter((p) => p.i < COACH && p !== h && p !== gk && !mates.includes(p)), -d * 7, 5.5); D.warm(0.2); S.cut(low(D, h, -d * PI / 2 + 0.5, { fix: true, d: 7, h: 0.85, w: 1.5, t: 1.4, y: 1.0, lead: 0.1, skip: [h, gk, ...mates] })); yield* D.until(() => hyp(h.x - gx, h.z - gz) < 0.6, S.T(0.9, 0.7, 0.5));
  B.netFree = true; S.act(h, 'kit-pick', { contact: 0.35 }, 0.55); yield 0.4; D.give(h, 'hand'); yield 0.2; h.lock = 0; S.go(h, 0, 0.3, V.sprint, { stop: 0.2, free: true }); mates.slice(0, 5).forEach((p, i) => D.at(0.15 + i * 0.1, () => { S.act(p, i % 2 ? 'raise-crowd' : 'rally', { toward: h }, 0.7); D.at(0.75, () => S.go(p, d * (4 - i), p.z, V.fast)); })); S.cut(low(D, h, -d * PI / 2 - 0.45, { fix: true, d: 8, h: 0.95, w: 1.9, t: 1.5, y: 1.1, lead: 0.2, clip: 0.2, skip: D.P })); yield S.T(1.9, 1.3, 0.8); if (S.full && X.coach && !X.coach.out) { yield* coachShot(S, X, 'coach-push-up', 1.4); }
}
/** O gol do título: montinho com o banco inteiro por cima e o treinador de joelhos. */
function* title(S, X) {
  const { D, M } = S, { h, mates, coach, t } = X, G = deck(S, X), sd = X.sd || 1, subs = [AUX, AUX2, FAN, FAN + 1, FAN + 2].map((i) => S.extra(i, 'sub', t)); // o banco vem da linha lateral
  G.set(h, 0, 0, 0.7, 'sh-heap', { v: 1, base: 0 }); mates.slice(0, 3).forEach((p, i) => G.set(p, [0.1, -0.15, 0.1][i], [0.1, 0, -0.1][i], [1.5, -0.8, 2.6][i], 'sh-heap', { v: [0, 0, 2][i], base: 0.26 + i * 0.22 })); mates.slice(3, 6).forEach((p, i) => G.set(p, [-1.35, 1.4, -0.7][i], [-0.4, -0.5, -1.2][i], [0.8, -0.8, 0.3][i], 'party')); subs.forEach((p, i) => { G.set(p, sd * (3.9 + i * 0.75), [0, 0.75, -0.75, -1.3, 1.4][i], -sd * PI / 2); p.low = false; }); G.rest(mates.slice(6), -sd); D.warm(0.2);
  subs.forEach((p, i) => { G.go(p, sd * [1.5, 1.45, 1.4, 1.9, 2.1][i], [0, 0.55, -0.55, -1.15, 1.15][i], V.sprint); if (i < 3) { const T = 0.55 + i * 0.28, hh = 0.86 + i * 0.16; D.at(T, () => { G.act(p, 'pile-dive', { d: 1.5, h: hh, toward: G.P(0, 0) }); D.at(0.42, () => G.st(p, 'sh-heap', { v: i % 2 ? 2 : 0, base: hh, fade: 0.4 })); }); } else D.at(0.9 + i * 0.12, () => { G.st(p, 'party'); }); }); G.cam(0.4 * sd, 0, 0.25 * sd, { d: 9, h: 0.85, w: 2.5, t: 1.6, y: 1.0, move: { d: -0.3 } }); yield S.T(2.2, 1.7, 1.3); if (S.mode === 2) return;
  if (coach && !coach.out) { S.used.add(coach.i); G.set(coach, -sd * 3.4, 0.4, 0); G.act(coach, 'coach-knees', {}); S.cut(low(D, coach, G.a + 0.3 * sd, { fix: true, d: 5.6, h: 0.75, w: 1.1, t: 1.25, y: 0.95, lead: 0, skip: [coach] })); if (S.full) { yield 1.05; S.slow(0.55); yield 0.6; S.slow(1); yield 0.5; } else yield 1.1; }
  G.cam(0, 0, -0.6 * sd, { d: 6.4, h: 0.65, w: 1.6, t: 1.3, y: 0.75, move: { az: 0.14 * sd } }); yield S.T(1.3, 0.7); M.show?.(t);
}
/** Um plano do treinador reagindo, na área técnica. */
export function* coachShot(S, X, act, T = 1.5, o = {}) { const { D } = S, c = X.coach || D.P[COACH + X.t]; if (!c) return; S.used.add(c.i); const x = (c.i === COACH ? -1 : 1) * (S.M.level < 2 ? 7.4 : 2.7), z = -BZ - 0.95; S.put(c, x, z, 0, 'play'); c.lock = D.t + 20; D.warm(0.05); const r = S.act(c, act, o, 20); S.cut(low(D, { x, z }, 0.32 * (x > 0 ? 1 : -1), { fix: true, d: 6, h: 1.1, w: 1.05, t: 1.3, y: 1.15, lead: 0, clip: 0.4, skip: [c], move: { d: -0.2 } })); yield S.T(T, T * 0.7); return r; }
/** O banco (sem quem está em campo) sobe junto. goal: pula e invade; senão, a mão vai à cabeça. */
export function* benchShot(S, X, goal = true, T = 1.6) {
  const { D, M } = S, t = X.t, dug = M.level >= 2, bx = (t ? 1 : -1) * (dug ? 5.2 : 5.6), z = -BZ - (dug ? 1.0 : 0.95), sh = dug ? (M.level > 3 ? 0.55 : 0.47) : 0.54, gap = dug ? 0.568 : 0.68, L = [DOC, AUX, AUX2, FAN, FAN + 1].map((i, k) => S.extra(i, k ? 'sub' : 'medic', t)); if (!dug) M.thing('bench', { x: bx, z: z - 0.02 }); clearPath(S, { x: bx, z: z + 0.5 }, { x: bx, z: z + (goal ? 7.5 : 4) }, [], 2.7, 0, true); L.forEach((p, i) => { S.put(p, bx + (i - 2) * gap, z, 0); D.stance(p, 'sh-bench', { v: i, height: sh, fade: 0.01 }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 30; }); D.warm(0.1); L.forEach((p, i) => D.at([0.1, 0.04, 0, 0.12, 0.06][i], () => S.act(p, 'bench-rise', { v: i, goal, late: 0, height: sh, step: dug ? 0.6 : 0 }, 30)));
  S.cut(low(D, { x: bx, z }, 0.3 * (t ? 1 : -1), { fix: true, d: 8, h: 1.05, w: 2.0, t: 1.5, y: 1.05, lead: 0, clip: 0.4, skip: L, move: { d: -0.25 } })); if (goal) { L.forEach((p, i) => D.at(1.42 + i * 0.03, () => { D.stance(p, 'play', { fade: 0.2 }); p.low = false; p.lock = 0; S.go(p, bx + (i - 2) * 0.9, z + 6, V.fast, { free: true }); })); } yield S.T(goal ? T + 0.5 : T + 0.9, T * 0.8); M.thing('bench', null);
}
/** Quem levou o gol: goleiro no chão, zaga se cobrando, alguém de mãos na cintura. */
export function* beaten(S, X, T = 2.0) {
  const { D } = S, foe = 1 - X.t, d = D.dir(X.t), gk = D.gk(foe), r = D.rand, z = clamp(gk.z, -1.4, 1.4) || 0.6, gx = d * (GX - 1.1), L = S.near(foe, { x: d * 13, z }, 3, [gk]), k = Math.floor(r() * 4), away = -d * PI / 2, all = [gk, ...L]; const hold = (p, st, o = {}) => { D.stance(p, st, { fade: 0.01, ...o }); D.actors.settle?.(p.i); p.low = true; p.lock = D.t + 20; };
  S.put(gk, gx, z, away + 0.3); if (k === 0) { hold(gk, 'cs-beaten'); D.at(0.35, () => S.act(gk, 'gk-ground-punch', {}, 20)); } else if (k === 1) { S.put(gk, d * (GX - 0.62), Math.sign(z) * 2.5 - Math.sign(z) * 0.38, z > 0 ? 0 : PI); hold(gk, 'sh-post-lean'); } else if (k === 2) hold(gk, 'sh-lie-grief'); else { gk.lock = D.t + 20; D.at(0.1, () => S.act(gk, 'gk-scold', { toward: L[0] ? { x: L[0].x, z: L[0].z } : undefined }, 20)); }
  const s = z > 0 ? -1 : 1, [a, b, c] = L; if (a) S.put(a, gx - d * 2.1, z + s * 0.4, 0); if (b) S.put(b, gx - d * 2.3, z + s * 1.9, 0); if (a && b) { S.put(a, gx - d * 2.1, z + s * 0.4, s > 0 ? 0 : PI); S.put(b, gx - d * 2.2, z + s * 1.85, s > 0 ? PI : 0); if (k === 3) { hold(a, 'cs-hips'); hold(b, 'sh-hands-knees'); } else { a.lock = b.lock = D.t + 20; D.at(0.05, () => S.act(a, 'blame', { toward: b }, 20)); D.at(0.75, () => S.act(b, r() < 0.5 ? 'my-bad' : 'blame', { toward: a }, 20)); } } if (c) { S.put(c, gx - d * 3.6, z - s * 1.2, away); hold(c, r() < 0.5 ? 'sh-hands-knees' : 'cs-hips'); }
  D.warm(0.15); S.cut(low(D, { x: gx - d * 0.9, z: z + s * 0.5 }, away + d * s * 0.35, { fix: true, d: 8.5, h: 0.95, y: 0.95, w: 1.95, t: 1.4, lead: 0, skip: all, move: { d: -0.35 } })); yield S.T(T, T * 0.6);
}

link({ benchShot, coachShot, clearPath });

// ---------- Contexto e escolha ----------
/**
 * O que importa saber do gol. `X` é o que a cena recebe (docs/ANIMACOES.md): { h, t, ev, how?, ex?, title?, comeback? }. O que não vier sai do estado da partida.
 */
export function context(S, X) {
  const { D, M } = S, t = X.h.t, ev = X.ev || {}, sc = ev.score || [1, 0], m = M.state?.match, st = m?.stakes || {}, sq = M.state?.squad?.find((p) => p.id === (X.h.pid ?? ev.playerId)), min = ev.minute || 0, d = sc[t] - sc[1 - t], k = X.how?.kind || ev.kind || '', mine = t === M.my, opp = m ? (m.isHome === false ? m.homeId : m.awayId) : null;
  return { mine, t, n: sc[t], d, min, late: min >= 80 && d >= 0 && d < 2, equal: d === 0, behind: d < 0, pen: k === 'penalty', fk: k === 'free-kick', header: /header/.test(k), golaco: X.how?.golaco ?? /long|volley|chip|solo|free-kick/.test(k), big: !!(st.derby || st.decisive), derby: !!st.derby, title: !!X.title || !!ev.title || (!!st.decisive && min >= 80 && d > 0 && d < 2), comeback: X.comeback ?? (d === 1 && sc[1 - t] > 0), ex: !!X.ex || !!ev.exClub || (!!opp && !!sq && (sq.formerTeamId === opp || sq.fromTeamId === opp)), away: mine ? m?.isHome === false : t === 1, level: M.level, near: X.near ?? true, traits: new Set(sq?.traits || []), style: ev.style || X.style || null };
}
/** Monta o palco: frente da torcida, ponto da festa, quem vem junto e de que lado o goleador chega. Preenche X e devolve. */
export function prepare(S, X) {
  const { D, M } = S, h = X.h, t = X.t = h.t; let F = X.F = S.front(t); const [nx, nz] = F.n, side = Math.abs(nx) > 0.6, gap = M.level < 2 ? 0.95 : 0.9; const edge = S.field(F.x + nx * gap, F.z + nz * gap); X.near = side ? Math.abs(F.x) < GX + 2.6 : Math.abs(F.z) < BZ + 2.6; X.coach = D.P[COACH + t]; X.c = context(S, X);
  const K = { x: edge.x + nx * 1.9, z: edge.z + nz * 1.9 }; if (side) { if (Math.abs(K.z) < 6) K.z = (h.z >= 0 ? 1 : -1) * 6.2; K.x = clamp(K.x, -FX(13.4), FX(13.4)); } else { K.x = clamp(K.x + clamp(h.x - K.x, -5, 5) * 0.8, -FX(9.5), FX(9.5)); K.z = clamp(K.z, -FZ(8.9), FZ(8.6)); } X.K = K;
  X.sd = Math.sign((h.x - K.x) * F.u[0] + (h.z - K.z) * F.u[1]) || D.dir(t); X.mates = S.near(t, h, S.mode === 2 ? 5 : 9); const B = D.ball, o = B.owner; if (o) { B.owner = null; B.put(clamp(B.x, -FX(16.8), FX(16.8)), clamp(B.z, -FZ(10), FZ(10))); B.dead = true; } return X;
}
/** Leva o palco para a beira do campo, junto do treinador. */
export function byBench(S, X) { const c = X.coach, x = c && c.i === COACH ? -2.7 : 2.7; X.F = { ...X.F, x, z: -BZ - 1.7, n: [0, 1], u: [1, 0], a: 0 }; X.K = { x, z: -BZ + 0.15 }; X.sd = Math.sign(X.h.x - x) || 1; return X; }
/** Escolhe a comemoração: contexto primeiro, depois personalidade, sorteio com peso, sem repetir as últimas. */
export function pickParty(S, c) {
  const { D } = S, log = D.cuts.party || (D.cuts.party = []), done = (k) => { log.push(k); if (log.length > 8) log.shift(); return k; }; if (c.style && PARTY[c.style]) return done(c.style); if (c.ex) return done('respect'); if (c.title) return done('title'); if (c.behind && c.min >= 25) return done('hurry'); if (c.equal && c.min >= 82 && D.rand() < 0.45) return done('hurry'); if (c.mine && c.n === 1 && !c.behind && (!log.length || D.rand() < (c.big ? 0.6 : 0.3))) return done('sky'); // a primeira é para o pai
  const quiet = c.traits.has('quiet'), W = []; let sum = 0; for (const k in PARTY) { const q = PARTY[k]; let w = typeof q.w === 'function' ? q.w(c) : q.w; if (!w) continue; const i = log.lastIndexOf(k); if (i === log.length - 1 && i >= 0) continue; if (i >= 0) w *= 0.15; if (q.traits?.some((x) => c.traits.has(x))) w *= 3.2; if (quiet && q.group) w *= 0.45; if (c.late && !q.group && k !== 'roar' && k !== 'watch' && k !== 'fence') w *= 0.6; if (!c.mine) w *= ['knees', 'pile', 'dance', 'ear', 'hush', 'dive', 'roar', 'samba', 'airplane'].includes(k) ? 1.6 : 0.6; W.push([k, w]); sum += w; }
  let r = D.rand() * sum; for (const [k, w] of W) { r -= w; if (r <= 0) return done(k); } return done('pile');
}
/** Deixa todo mundo no chão e solto depois da festa. */
export function sweep(S) { const { D, M } = S; M.thing('bench', null); for (const p of D.P) { if (p.low) { D.stance(p, p.gk ? 'keeper' : 'play'); p.low = false; } D.actors.setBase?.(p.i, null); D.actors.settle?.(p.i); p.lock = 0; } }
