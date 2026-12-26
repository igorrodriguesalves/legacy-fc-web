// Lances decisivos vistos de dentro do campo: pênalti, falta, cruzamento (ponta ou escanteio) e defesa. É uma cena de corte ('lance', em cutscenes.js)
// que acontece AO VIVO: a bola, o gesto e o resultado são os da jogada (plays.js); aqui ficam a marcação de cada um, a câmera e o tempo.
// Quem decide se o lance merece é keyrule.js. Se algo falhar aqui, a jogada continua na câmera de cima, do ponto em que parou.
// Coordenadas de mundo do gramado: d = sentido do ataque (±1); o gol fica em x = d * GX. Medida de campo sai da régua (scale.js); de corpo, em metros. Módulo puro: roda no node com StubActors.
import { GX, BZ, GW, GH, SPOT, R, ROLL, V, REF, AS1, AS2, EXTRA, COACH, COACH2, clamp, lerp, hyp, hash } from './const.js';
import { fx, fz, fzg, fy, sel, CAMPO } from '../scale.js';
import { view } from './shots.js';
import { clues } from './keyrule.js';
import { life, ballBoy } from './keyplays-life.js';
import { loose, touch, rebound, missed } from './plays.js';
import { BallSim } from './ballsim.js';
import { ACTS, STANCES } from '../actors-moves.js';

/** Repertório de gestos da bola parada e da finalização. Opcional: sem ele, os lances usam os gestos de sempre. */
const MOVES = await import('../moves-play.js').catch((e) => { console.warn('Lances sem o repertório novo:', e?.message || e); return null; }), BALLS = MOVES && await import('../moves-play-kit.js').catch(() => null);
/** Barreira: distância da bola. As medidas de campo saem da régua (docs/ESCALA.md); as de corpo ficam em metros nas duas proporções. */
const WD = sel(CAMPO.circle, 3.05);
const RW = sel(4.6, 1.4), RS = sel(4.2, 2.9);     // juiz na falta: ao longo e ao lado da linha da bola à barreira
const WZ = sel(22.5, 8.35), MX = GX - sel(5.2, 3.7), MZ = BZ - sel(5, 3);   // faixa do ponta; onde encosta quem recebe o escanteio curto
const EX = sel(2.6, 1.3); // quanto a bola espalmada passa da linha de fundo
const S0 = 1.9 / 1.8, side = (t) => (t ? 'away' : 'home'), sgn = (v) => (v < 0 ? -1 : 1);

/** Ferramentas de um lance: marcação, gestos com a bola no ponto certo, goleiro e câmera. */
class Kit {
  constructor(S, X) { const C = X.C; this.S = S; this.X = X; this.C = C; this.D = S.D; this.B = S.D.ball; this.d = C.d; this.t = C.t; this.h = C.h; this.gk = C.gk; this.r = C.r; this.ref = S.D.P[REF]; this.F = C.d * Math.PI / 2; this.used = new Set(); this.say = clues(C.ev.text, `${C.ev.type}/${C.ev.kind}`); this.tall = S.M.aspect < 1.15; this.slim = CAMPO.real && S.M.aspect < 0.95; /* tela estreita no campo de verdade: menos coisa no quadro, câmera mais atrás */ }
  has(n) { return !!ACTS[n]; }
  /** Uma variação entra? Pelo sorteio; na bancada (dev/lances.html), `plan` do evento escolhe as variações pelo nome, separadas por vírgula. */
  on(n, p) { const k = this.r() < p, L = this.C.ev.plan; return L ? String(L).split(',').includes(n) : k; }
  /** Primeiro gesto da lista que existe no repertório. */
  pick(...L) { return L.find((n) => this.has(n)) || L.at(-1); }
  one(...L) { return L[Math.floor(this.r() * L.length)]; }
  /** Primeira pose-base que existe. */
  stand(...L) { return L.find((n) => STANCES[n]) || L.at(-1); }
  scale(p) { return this.D.actors.a?.[p.i]?.scale || S0; }
  /** Pé bom, sempre o mesmo para o mesmo jogador. */
  foot(p) { return hash(`${p.pid ?? p.i}pe`) % 5 === 0 ? -1 : 1; }
  put(p, x, z, f, st = 'play') { if (!p || (p.out && !p.leaving)) return; this.used.add(p); this.S.put(p, x, z, f, st); this.hold(p, this.B); }
  hold(p, face = null) { this.S.go(p, p.x, p.z, 0, { face, stop: 9, turn: true, free: true }); }
  go(p, x, z, v, o) { this.used.add(p); return this.S.go(p, x, z, v, { free: true, ...o }); }
  act(p, n, o, l) { return this.S.act(p, n, o, l); }
  face(p, q) { return Math.atan2(q.x - p.x, q.z - p.z); }
  /** De onde o ator parte para tocar a bola em b (no instante do contato) mandando para g. */
  start(p, name, b, g, foot = 1) {
    const q = MOVES?.startFor?.(name, b, g, { foot, scale: this.scale(p) }), f = this.face(b, g); if (q) return { ...q, foot }; const n = Math.sin(f), c = Math.cos(f); return { x: b.x - n * 1.7 + c * 0.35 * foot, z: b.z - c * 1.7 - n * 0.35 * foot, facing: f, foot, plain: true };
  }
  /** Bola na mão ou no pé de quem ajeita: segue o caminho gravado no gesto. Devolve a função que se chama a cada passo. */
  carry(p, name, t0, k = 1) { const A = MOVES?.PLAY?.[name], s = this.scale(p), f = p.facing, c = Math.cos(f), n = Math.sin(f), x0 = p.x, z0 = p.z, o = [0, 0, 0]; if (!A || !BALLS?.ballAt) return () => {}; return () => { const q = BALLS.ballAt(name, A, clamp((this.D.t - t0) / k, 0, A.d), 1, o); if (q) { this.B.put(x0 + s * (c * q[0] + n * q[2]), z0 + s * (-n * q[0] + c * q[2]), Math.max(R, q[1] * s)); this.B.dead = true; } }; }
  /** Todos os outros nos seus lugares: A do ataque, Z da defesa, em [u, z]; quem sobra fica no meio-campo. O último de cada lista é o mais afastado. */
  field(A, Z, o = {}) {
    const { D, d, t } = this, put = (L, Q, k, st) => L.forEach((p, i) => { const q = Q[i] || [k ? 3.5 - i * 0.9 : 5 - i * 0.8, ((i % 5) - 2) * 3.4]; this.put(p, d * (fx(q[0]) + (this.r() - 0.5) * 0.24), fzg(q[1]) + (this.r() - 0.5) * 0.3, this.face({ x: d * fx(q[0]), z: fzg(q[1]) }, this.B), q[2] || st); });
    const rank = (T) => D.sides[T].filter((p) => !p.gk && !p.out && !p.leaving && !this.used.has(p)).sort((a, b) => ({ att: 0, mid: 1, def: 2 }[a.slot.line] - { att: 0, mid: 1, def: 2 }[b.slot.line]) * (T === t ? 1 : -1) || a.i - b.i);
    put(rank(t), A, 0, 'play'); put(rank(1 - t), Z, 1, o.st || 'ready'); const own = D.gk(t); if (own && !this.used.has(own)) this.put(own, -d * fx(11.5), 0, this.F, 'keeper');
  }
  /** Bandeirinhas longe da lente: parados na linha lateral, na altura do meio do campo de ataque. */
  flags() { const { D, d } = this; for (const [i, z] of [[AS1, 1], [AS2, -1]]) { const p = D.P[i]; if (p.out) continue; const on = z * d > 0; this.S.put(p, d * (on ? fx(5.2) : fx(-6)), z * (BZ + 0.55), z > 0 ? Math.PI : 0, 'play'); this.hold(p, this.B); } }
  /** Goleiro. T: segundos até a bola chegar. how: 'save' alcança; 'late' vai certo e não chega; 'wrong' cai para o outro lado; 'stay' fica vendo.
   *  As mãos chegam a (z, y) um palmo à frente dele: mande a bola para saveX(). */
  dive(T, how, z, y) {
    const { D, gk } = this; if (gk.out) return; if (how === 'stay') { D.at(Math.max(0, T - 0.3), () => { gk.task = null; this.act(gk, this.pick('gk-frozen', 'lament')); }); return; }
    const dz = z - gk.z || 0.01, sd = sgn(dz) * (how === 'wrong' ? -1 : 1), reach = how === 'wrong' ? 1.75 : how === 'late' ? clamp(Math.abs(dz) - 0.5, 0.6, 2.4) : Math.abs(dz), yy = how === 'wrong' ? 0.35 : how === 'late' ? Math.max(0.2, y - 0.15) : y, k0 = 0.42, late = how === 'late' ? 0.07 : how === 'wrong' ? -0.08 : 0, w = Math.max(0, T + late - k0), k = clamp(T + late - w, 0.2, k0);
    this.X.dive = { z, y, how }; D.at(w, () => { if (gk.out) return; this.X.dived = true; gk.task = null; const s = this.right(gk, sd); this.act(gk, this.pick('gk-dive', 'dive'), { side: s, reach, height: clamp((yy - 0.16) / 2, 0, 1), contact: k, toward: this.has('gk-dive') ? { x: gk.x - this.d * 20, z: gk.z } : { x: gk.x, z: gk.z + sd * reach } }, 3); });
  }
  /** Lado do ator (1 direita, -1 esquerda) para onde fica z crescente (sd = 1) ou decrescente. */
  right(p, sd) { return sd * Math.sin(p.facing) >= 0 ? 1 : -1; }
  saveX() { return this.gk.x - this.d * 0.25; }
  /** A bola sai: chute, cabeçada ou voleio. Marca o lance como resolvido e liga o rastro. */
  fire(o) { const { C, D } = this; C.hit = true; let T = loose(C, o); if (o.roll) { T = this.B.roll(o.x, o.z, o.roll, { done: o.done }); C.arr = D.t + T; D.shot.T = T; } D.trail?.(true, { t: this.t, wide: o.trail }); return T; }
  /** Defesa e pênalti perdido também ganham replay em câmera lenta (o do gol é da comemoração). Quem grava e mostra é match.js. */
  *again(chance = 0.7) { const { S, D } = this; if (!S.full || S.calm || !D.replay || this.C.ev.type === 'goal' || !this.on('replay', chance)) return; D.emit('wipe', {}); yield 0.24; D.replay.want = true; yield () => !D.replay.want; }
  /** O goleiro fica com a bola: abraçado nela, e o jogo recomeça da mão dele. */
  keep() { const { D, gk, X } = this; if (X.two === 2 || gk.out) return; X.two = 2; D.give(gk, 'hand'); D.setRestart('keeper', gk.t, gk.x, gk.z); }
  trailOff() { this.D.trail?.(false); }
  /** Cue do lance (contrato 20.3): 'setup' na abertura, 'run' na corrida, 'strike' no toque e 'result' no desfecho. Cada fase sai uma vez. */
  phase(n, o) { const i = ['setup', 'run', 'strike', 'result'].indexOf(n); if (i <= (this.ph ?? -1)) return; this.ph = i; this.D.emit('keyplay', { kind: { falta: 'free-kick', penalti: 'penalty', cruzamento: 'cross', defesa: 'save' }[this.X.kind], phase: n, side: side(this.t), x: this.d, ...o }); }
  result(outcome) { this.phase('result', { outcome }); }
  whistle() { const { D, ref } = this; this.act(ref, 'whistle', {}, 0.9); D.emit('whistle', { kind: 'start' }); }
  /** Abre o quadro no instante do corte: quem ficaria entre a lente e o assunto, ou no caminho da bola, vai para o lugar livre mais perto.
   *  L: faixas { eye: [x, y, z], see: [[x, z], ...], half }: do olho a cada ponto, com meia-largura `half` na altura do assunto. keep: quem pode ficar. */
  off(L) { return (x, z) => L.some(({ eye: [ex, , ez], see, half = 0.9, base = 0.5 }) => see.some(([tx, tz]) => { const dx = tx - ex, dz = tz - ez, l = hyp(dx, dz) || 1, f = ((x - ex) * dx + (z - ez) * dz) / (l * l); return f > -0.08 && f < 0.95 && Math.abs((x - ex) * dz - (z - ez) * dx) / l < base + (half - base) * f; })); }
  /** Alguém tapa a faixa agora? Com a bola no ar ninguém é mudado de lugar (o replay mostraria o salto): quem muda é a câmera. */
  blocked(L, keep = []) { const off = this.off(L); return this.D.P.some((p) => !((p.out && !p.leaving) || p.i >= EXTRA || keep.includes(p)) && off(p.x, p.z)); }
  clear(L, keep = []) {
    const D = this.D, off = this.off(L);
    for (const p of D.P) { if ((p.out && !p.leaving) || p.i >= EXTRA || keep.includes(p) || !off(p.x, p.z)) continue; let best = null, bd = 1e9; for (let q = 0.6; q < 11 && !best; q += 0.7) for (let a = 0; a < 12; a++) { const x = p.x + Math.sin(a * 0.524) * q, z = p.z + Math.cos(a * 0.524) * q; if (Math.abs(x) > GX - 0.4 || Math.abs(z) > BZ || off(x, z)) continue; const c = Math.min(...D.P.map((o) => (o === p || (o.out && !o.leaving) ? 9 : hyp(o.x - x, o.z - z)))); if (c > 0.75 && q - c * 0.1 < bd) { bd = q - c * 0.1; best = [x, z]; } } if (best) { const st = p.stance; this.put(p, best[0], best[1], p.facing, st || 'ready'); D.clearAt = D.t; } }
  }
  /** Roda livre em volta de p: quem está a menos de R sai para a beira dela. */
  room(p, R, keep = []) { const D = this.D; for (const q of D.P) { if (q === p || (q.out && !q.leaving) || q.i >= EXTRA || keep.includes(q)) continue; const l = hyp(q.x - p.x, q.z - p.z); if (l >= R) continue; const a = l > 0.1 ? Math.atan2(q.x - p.x, q.z - p.z) : this.r() * 6.28; let best = null; for (let k = 0; k < 9 && !best; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, x = p.x + Math.sin(b) * (R + 0.4 + k * 0.15), z = p.z + Math.cos(b) * (R + 0.4 + k * 0.15); if (Math.abs(x) < GX - 0.6 && Math.abs(z) < BZ && !D.P.some((o) => o !== q && !o.out && hyp(o.x - x, o.z - z) < 0.75)) best = [x, z]; } if (best) this.put(q, best[0], best[1], q.facing, q.stance || 'ready'); } }
  /** Só o caminho da bola. */
  /** Daqui a `s` segundos a bola passa de a até b: o cérebro da partida afasta quem ainda estiver no corredor. */
  lane(a, b, s) { this.D.brain.G?.open?.(a, b, s); }
  path(a, b) { return { eye: [a.x, 0, a.z], see: [[b.x, b.z]], half: 1.3 }; } // folga para quem ainda anda um passo depois do corte
  open(eye, see, keep = [], half = 0.9) { this.clear([{ eye, see, half }], keep); }
  /** O juiz autoriza: braço no alto, apito (o cue sai no instante do sopro) e sai de lado. */
  *signal() { const { S, D, ref } = this; if (!this.has('rf-whistle-go')) { yield S.T(0.55, 0.25); this.whistle(); return; } const c = S.T(0.95, 0.5); this.act(ref, 'rf-whistle-go', { contact: c }); yield c; D.emit('whistle', { kind: 'start' }); }
  cut(s) { this.shot = this.X.shot2 = this.S.cut(s); return s; }
  /** Rumo livre em volta de p: o mais perto de `want` em que ninguém fica entre a lente e ele. */
  free(p, want, dist, keep = []) {
    let best = want, bs = 1e9; for (let k = 0; k < 13; k++) { const a = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.17, sx = Math.sin(a), cz = Math.cos(a); let c = Math.abs(a - want); if (Math.abs(p.x + sx * dist) > GX - 0.4 && Math.abs(p.z + cz * dist) < GW + 0.7) c += 4; if (Math.abs(p.x + sx * dist) > GX + 1.6 || Math.abs(p.z + cz * dist) > BZ + 1) c += 2; for (const q of this.D.P) { if (q === p || keep.includes(q) || (q.out && !q.leaving)) continue; const f = (q.x - p.x) * sx + (q.z - p.z) * cz, l = Math.abs((q.x - p.x) * cz - (q.z - p.z) * sx); if (f > 0.35 && f < dist + 0.6 && l < 0.45 + 0.35 * f / dist) c += 1.5; } if (c < bs - 1e-6) { bs = c; best = a; } } return best;
  }
  /** Rede de cantos do gol, para os planos abrirem até ele. w: folga para os lados, em meia-largura do gol. */
  goal(w = 1, h = GH) { const x = this.d * GX; return [[x, h, -GW * w], [x, h, GW * w], [x, 0, 0]]; }
}

// ---------- Câmeras ----------
const CAM = {
  /** Alta atrás do batedor, no eixo do campo: a espera do pênalti, feita para tela em pé. */
  high: (K, x, P) => { const { d } = K, u = Math.min(x - 3.4, P.x * d - 0.35); return view('alta', { eye: [d * (x - 12.3), 9.1, K.r() < 0.5 ? 0.5 : -0.5], see: () => [[d * u, 0, -2.9], [d * u, 0, 2.9], [d * GX, GH, -4.4], [d * GX, GH, 4.4], [d * (GX + 3), GH + 0.55, 0]], m: [0.02, 0.02], drift: [d * 0.16, -0.1, 0], sway: 0.25, near: 1 }); },
  /** Rasteira, com a bola no primeiro plano e o goleiro sozinho lá na frente. */
  ball: (K, b, e = 0.4) => { const { d } = K; return view('bola', { eye: [b.x - d * 2.5, 0.5, b.z + e], see: () => [[b.x, 0.02, b.z - 0.34], [b.x, 0.02, b.z + 0.34], ...K.goal(1.12, GH + 0.3)], m: [0.03, 0.04], drift: [d * 0.12, 0.02, 0] }); },
  /** De frente, baixa: o batedor ajeitando a bola. */
  place: (K, b, e) => { const { d, h } = K; return view('ajeita', { eye: [b.x + d * 2.7, 0.62, b.z + e * 1.7], see: () => [[b.x + d * 0.1, 0, b.z], [h.x, 1.95, h.z - 0.35], [h.x, 1.95, h.z + 0.35], [h.x - d * 0.4, 0, h.z]], m: [0.2, 0.06], drift: [-d * 0.1, 0.03, -e * 0.08] }); },
  /** Dentro do gol, no canto de baixo oposto à bola: o goleiro voa na frente da lente. */
  net: (K, z, b, o = {}) => { const { d, B, gk } = K, sz = -sgn(z); return view('rede', { eye: [d * (GX + 1), o.y ?? 0.62, sz * (GW - 0.55)], see: () => [[b.x, 0.1, b.z], [b.x - d * 0.6, 1.95, b.z], [clamp(B.x * d, -99, GX + 0.2) * d, clamp(B.y, 0.1, GH - 0.05), clamp(B.z, 0.2 - GW, GW - 0.2)], [d * (GX - 0.4), 1.6, clamp(z, 0.4 - GW, GW - 0.4)], [gk.x, 0.3, clamp(gk.z, -2, 2)]], m: [0.04, 0.06], fov: [30, 80], lag: 7, near: 0.12, sway: 0.8 }); },
  /** Atrás do gol, mais alta, através da rede. */
  behind: (K, z, b, o = {}) => { const { d, B } = K, wild = K.S.M.level === 0; return view('atras', { eye: [d * (GX + 4.7), o.y ?? (wild ? 2.7 : 2.15), -sgn(z) * 1.2], see: () => [...K.goal(1.02, GH + 0.1), [b.x, 0, b.z], [B.x, B.y, clamp(B.z, -GW - 0.7, GW + 0.7)]], m: [0.05, 0.08], fov: [16, sel(86, 64)], ay: 0.7, lag: 8, near: wild ? 4 : 3.05 }); }, // o plano de corte tira placa, fotógrafo e torcida; no terrão não há rede, então ele chega até a trave
  /** De frente para o gol, na altura do peito: o voo do goleiro inteiro. */
  front: (K, z, o = {}) => { const { d, B, gk, tall } = K, g0 = gk.z, sz = sgn(z); return view('frente', { eye: o.side ? [d * (GX - sel(8.6, 4.3)), 0.85, -sz * sel(4.6, 3.7)] : [d * (GX - (tall ? sel(7, 5.4) : sel(6.2, 4.7))), 0.85, z * 0.35 - sz * 1.1], see: () => [[d * (GX - 0.4), 0, g0 - sz * 0.8], [d * (GX - 0.4), GH, g0 - sz * 0.5], [d * GX, GH + 0.15, sz * (GW + 0.15)], [d * GX, 0, sz * (GW + 0.1)], [clamp(B.x * d, GX - 2.5, GX + 0.4) * d, clamp(B.y, 0.1, GH + 0.55), clamp(B.z, -GW - 0.7, GW + 0.7)], ...(CAMPO.real && o.side ? [[gk.x, 0.3, gk.z - sz * 1.5]] : [])], m: [0.05, 0.08], fov: [18, sel(70, 60)], lag: 9, ...o.v }); },
  /** Na linha de fundo, ao lado da trave: vê o goleiro esticar de perfil. */
  line: (K, z, o = {}) => { const { d, B, gk } = K, sz = o.near ? sgn(z) : -sgn(z); return view('linha', { eye: [d * (GX - 2.1), 0.6, sz * (GW + sel(4, 3.6))], see: () => [[d * GX, GH + 0.1, -GW], [d * GX, GH + 0.1, GW], [gk.x - d * 0.9, 0, gk.z], [clamp(B.x * d, GX - 4.5, GX + 0.6) * d, B.y, clamp(B.z, -GW - 0.5, GW + 0.5)]], m: [0.05, 0.08], fov: [16, 64], lag: 8 }); },
  /** Barreira se arrumando, de lado: juiz, batedor e a bola parada. */
  wall: (K, b, ux, uz, e) => { if (CAMPO.real) { const at = (f, q, y) => [b.x + ux * f - uz * q * e, y, b.z + uz * f + ux * q * e]; return view('barreira', { eye: K.slim ? at(WD + 5.5, 3.3, 1.5) : at(WD + 2.6, 3.9, 1.35), see: () => (K.slim ? [at(0, -0.3, 0), at(-0.8, 0.6, 1.95), at(WD, 1.2, 2.05), at(WD, 1.2, 0), at(WD, -0.5, 2.05)] : [at(0, 0, 0), at(-0.8, 0.6, 1.95), at(WD, 1.6, 2.05), at(WD, 1.6, 0), at(WD, -1.4, 2.05)]), m: [0.06, 0.06], fov: [16, 66], drift: at(-0.16, 0, 0).map((v, i) => v - at(0, 0, 0)[i]) }); } // campo de verdade: de trás da barreira, com a bola e o batedor lá no fundo
    const c = sel(6, 2), k = sel(8.2, 5.4), f = WD + 0.35, x = b.x + ux * c, z = b.z + uz * c; return view('barreira', { eye: [x + ux * 1.4 - uz * k * e, 1.15, z + uz * 1.4 + ux * k * e], see: () => [[b.x, 0, b.z], [b.x - ux * 0.6, 1.9, b.z - uz * 0.6], [b.x + ux * f, 2.1, b.z + uz * f], [b.x + ux * f, 0, b.z + uz * f]], m: [0.07, 0.06], drift: [ux * 0.18, 0, uz * 0.18] }); },
  /** Baixa atrás do batedor, um pouco de lado: bola, barreira e gol em profundidade. */
  behindKicker: (K, b, P, m) => { const { d, tall } = K, f = P.facing, n = Math.sin(f), c = Math.cos(f), bk = tall ? 6.3 : 4.6, sd = (tall ? 0.5 : 1.0) * m, x = b.x - n * bk - c * sd, z = b.z - c * bk + n * sd; return view('batedor', { eye: [x, tall ? 2.75 : 2.45, z], see: () => [[b.x, 0, b.z], [P.x + c * 0.4 * m, 0.15, P.z - n * 0.4 * m], [P.x + c * 0.4 * m, 1.6, P.z - n * 0.4 * m], ...K.goal(1.06, GH + 0.25), ...(CAMPO.real ? [[K.B.x, Math.min(K.B.y, 3.6), K.B.z]] : [])], m: [0.04, 0.05], fov: [9, tall ? 80 : 72], drift: [n * 0.14, -0.02, c * 0.14], ay: 0.3 }); },
  /** Atrás de quem vai cobrar o escanteio, na altura do ombro: bandeirinha e bola embaixo, área cheia e gol ao fundo. */
  corner: (K, c, w) => { const { d, C, tall } = K, s = C.s, eye = K.slim ? [c.x - d * 0.7, 3.1, c.z + s * 6.6] : tall ? [c.x - d * 0.9, 2.7, c.z + s * 5] : [c.x + d * 1.1, 2.3, c.z + s * 3.9]; return view('escanteio', { eye, see: () => [[c.x + d * 0.3, 0, c.z], [w.x - d * 0.45, 1.9, w.z], [w.x, 0.6, w.z], [d * GX, GH + 0.2, -s * GW], [d * SPOT, 0.4, 0]], m: [0.04, 0.05], ay: 1, fov: [9, tall ? 84 : 72], drift: [0, 0.02, -s * 0.06], near: K.slim ? 5 : tall ? 4.9 : 2.9, lag: 5 }); }, // o plano de corte tira a mureta e a placa que, em alguns estádios, encostam no canto
  /** Beira do campo, atrás do ponta que chega à linha de fundo. */
  wing: (K, w) => { const { d, C } = K, s = C.s; return view('ponta', { eye: () => (K.slim ? [w.x - d * 1.5, 1.6, w.z + s * 6] : [w.x - d * 2.9, 1.35, sel(w.z + s * 2.6, s * (BZ + 0.75))]), see: () => [[w.x - d * 0.3, 0, w.z + s * 0.3], [w.x + d * 0.7, 1.95, w.z + s * 0.35], [d * GX, GH, s * GW], ...(K.slim ? [] : [[d * fx(13), 0.2, -s * 0.5], [d * fx(13.4), 1.9, -s * 1.5]])], m: [0.05, 0.07], lag: 6, sway: 1, near: 1.7 }); },
  /** Na área, na hora da cabeçada: por trás do artilheiro, de perfil ou de dentro do gol. */
  box: (K, F, P, z, s, type) => {
    const { d, B, r } = K, k0 = r(), k = K.slim || (CAMPO.real && GX - F.x * d > 8) ? 0 : k0, ball = () => [clamp(B.x * d, F.x * d - 3, GX + 0.6) * d, clamp(B.y, 0.1, 2.9), clamp(B.z, F.z - 3, F.z + 3)], sd = k < 0.5 ? 1 : -1;
    if (k < 0.36) return view('area-atras', { eye: K.slim ? [F.x - d * 8, sel(1.2, 1.5), F.z - s * 1.5] : [F.x - d * 5.2, 1.1, F.z - s * 1.7], see: () => [[P.x, 0, P.z], [F.x, 2.75, F.z], ...(K.slim ? [[F.x, 1, F.z + s * 0.6], [d * GX, GH, -s * GW * 0.6]] : [...K.goal(1, GH), ball()])], m: [0.05, 0.05], fov: [22, 66], lag: 8 });
    if (k < 0.72) return view('area-perfil', { eye: [F.x + d * 0.3, 0.7, F.z - s * (K.tall ? sel(8, 5.4) : sel(7.6, 5.9))], see: () => [[P.x - d * 0.4, 0, P.z], [F.x, 2.7, F.z], [d * GX, GH, 0], [d * (GX - 0.6), 0, 0], ball()], m: [0.06, 0.05], fov: [20, sel(82, 64)], lag: 8 });
    return view('area-gol', { eye: [d * (GX + 0.9), 0.75, -sgn(z) * (GW - 0.6)], see: () => [[P.x, 0, P.z], [F.x, 2.65, F.z], [F.x, 1, F.z + sd * 0.7], [d * (GX - 0.4), 1.1, clamp(z, 0.5 - GW, GW - 0.5)], ball()], m: [0.05, 0.05], fov: [28, 78], lag: 8, near: 0.12 });
  },
  /** Atrás de quem conduz e chuta, acompanhando. */
  chase: (K, h, s) => { const { d, tall } = K; return view('conducao', { eye: () => [h.x - d * 3.7, 1.3, h.z + s * (tall ? 0.7 : 1.3)], see: () => [[h.x, 0, h.z], [h.x, 1.95, h.z], ...K.goal(1.05, GH + 0.2)], m: [0.05, 0.05], lag: 7, sway: 1 }); },
  /** Cara a cara, de lado: o atacante, o goleiro crescendo e a bola entre os dois. */
  duel: (K, h, gk, e) => { const { d, B } = K, x = (h.x + gk.x) / 2, z = (h.z + gk.z) / 2; return view('duelo', { eye: [x - d * 0.9, 0.7, z + e * sel(7, 4.6)], see: () => [[h.x - d * 0.5, 0, h.z], [h.x - d * 0.3, 1.95, h.z], [gk.x + d * 0.5, 0, gk.z], [gk.x + d * 0.3, 1.95, gk.z], [clamp(B.x, Math.min(h.x, gk.x) - 1.5, Math.max(h.x, gk.x) + 1.5), clamp(B.y, 0, 2.2), clamp(B.z, z - 2, z + 2)]], m: [0.07, 0.08], fov: [18, 64], lag: 7 }); },
  /** Defesa em dois tempos, de perfil: o encaixe que escapa e o mergulho para a frente cabem no mesmo plano. */
  spill: (K, gk, e) => { const { d, B } = K, x = gk.x, z = gk.z; return view('dois-tempos', { eye: [x - d * 2.6, 0.8, z + e * (K.tall ? 6 : 5)], see: () => [[x + d * 0.5, 0, z], [x + d * 0.4, 2.0, z], [x - d * 3.1, 0, z], [clamp(B.x * d, x * d - 3.3, GX) * d, clamp(B.y, 0.1, 2), clamp(B.z, z - 1.5, z + 1.5)]], m: [0.06, 0.06], fov: [16, 64], lag: 7, sway: 0.8 }); },
  /** Um só, de corpo inteiro ou da cintura para cima. az: rumo da câmera em volta dele. */
  man: (K, p, az0, o = {}) => { const { d: dist = 3.6, h = 0.9, low = 0, top = 2.05, w = 0.6 } = o, az = K.free(p, az0, dist, o.with); return view('homem', { eye: [p.x + Math.sin(az) * dist, h, p.z + Math.cos(az) * dist], see: () => [[p.x, low, p.z], [p.x + Math.cos(az) * w, top, p.z - Math.sin(az) * w], [p.x - Math.cos(az) * w, top, p.z + Math.sin(az) * w]], m: [0.06, 0.05], lag: 5, ...o.v }); },
};

// ---------- Pênalti ----------
/** Gesto da cobrança conforme o que a narração conta e o canto escolhido. */
function penaltyMove(K, z, y, foot) {
  const { C, r, d } = K, g = K.say.gesto, left = -z * d * foot > 0; // left: cruzado, para o lado de dentro do pé
  if (g === 'cavadinha') return 'pen-chip'; if (C.ev.type === 'miss') return K.one('pen-power', 'pen-power-3'); if (g === 'pancada') return K.one('pen-power', 'pen-power-3'); if (Math.abs(z) < 0.6) return 'pen-power'; if (g === 'paradinha' && !left) return 'pen-stutter';
  return left ? (y < 0.6 && r() < 0.5 ? 'pen-low' : K.one('pen-placed', 'pen-placed', 'pen-placed-2')) : K.one('pen-stutter', 'pen-power-3', 'pen-power');
}
function* penalti(K) {
  const { S, D, C, B, d, h, gk, r, ref } = K, shot = { ...K.X.shot }, b = { x: d * SPOT, z: 0 }, type = C.ev.type, foot = K.foot(h), high = K.say.altura; if (type !== 'miss') { if (high === 'alto') shot.y = type === 'save' ? 1.45 : fy(1.62); else if (high === 'baixo') shot.y = 0.34; if (K.say.gesto === 'paradinha' && Math.abs(shot.z) > 0.6) shot.z = Math.abs(shot.z) * d * foot; if (K.say.gesto === 'cavadinha') { shot.z *= 0.25; shot.y = 1.0; shot.T = sel(0.95, 0.82); } }
  const z = shot.z, name = K.pick(penaltyMove(K, z, shot.y ?? 1, foot), 'pen-power', 'shot'), P = K.start(h, name, b, { x: d * GX, z: z * 0.4 }, foot), e = r() < 0.5 ? -1 : 1, far = { x: gk.x - d * 40, z: 0 };
  // Marcação: um de cada lado na ponta da meia-lua, o resto na linha da área.
  const set = () => { K.used.clear(); B.put(b.x, b.z); B.dead = true; K.put(h, P.x, P.z, P.facing); K.put(gk, d * (GX - 0.28), 0, -K.F, 'keeper'); K.put(ref, d * fx(13.7), -e * sel(9, 5), K.face({ x: d * fx(13.7), z: -e * sel(9, 5) }, b)); K.field([[10.5, e * 3.05], [10.6, -e * 4.7], [10.5, e * 5.6], [9.7, -e * 6.6], [6.2, 5.5]], [[10.5, -e * 3.05], [10.65, e * 4.4], [10.6, -e * 5.8], [10.3, e * 6.9], [7.4, -5.4]]); K.hold(gk, { x: gk.x - d * 40, z: gk.z }); };
  K.phase('setup');
  const open = !S.full ? 0 : r() < 0.4 ? 1 : r() < 0.35 ? 2 : 0, late = (C.ev.minute || 0) >= 75;
  if (S.full) yield* life(K, [['captain', open & 1 ? 1 : 0.6], ['coach', late ? 1 : 0.35]], r() < (open ? 0.45 : 0.7) ? 1 : 0, { b, z, e }, set);
  if (open & 1) { // ajeita a bola na marca
    set(); const n = K.pick('place-ball', 'kneel'), s = K.scale(h); K.put(h, b.x - d * 0.54 * s, 0, K.F); D.warm(0.15); K.act(h, n, { duration: 2 }); const t0 = D.t, put = K.carry(h, n, t0); put(); K.cut(CAM.place(K, b, e)); const T = 1.75; yield () => { put(); return D.t >= t0 + T; };
  }
  if (open & 2) { // o goleiro na linha, com a bola na frente
    set(); K.put(h, b.x - d * 3.6, e * 2.4, K.F); D.warm(0.2); K.cut(CAM.ball(K, b, -e * 0.35)); K.act(gk, K.pick(K.one('gk-arms', 'gk-ready', 'gk-point'), 'clap'), { side: e }); yield 1.3;
  }
  if (S.full) yield* life(K, open & 2 ? [['breath', 1]] : [['breath', 1], ['provoke', 1], ['bar', 0.8]], r() < (open ? 0.45 : 1) ? 1 : 0, { b, z, e }, set);
  // Plano principal: alta, atrás do batedor. A batida acontece aqui.
  const kc = r(), save = type === 'save'; set(); goalCam(K, z, b, save ? 'save' : 'wrong', kc, true); if (K.has('deep-breath') && S.full) K.act(h, 'deep-breath'); D.warm(0.25); K.cut(CAM.high(K, SPOT, P)); D.stance(gk, 'gk-line'); if (r() < 0.6) D.at(0.3, () => K.act(gk, K.pick(K.one('gk-arms', 'gk-touch-bar', 'gk-ready'), 'clap'))); yield* K.signal(); yield S.T(0.5, 0.3); K.phase('run');
  const T = shot.T ?? (/power/.test(name) ? sel(0.41, 0.36) : /stutter|low/.test(name) ? sel(0.52, 0.46) : sel(0.48, 0.43)), out = type === 'miss' ? 0 : 1, how = type === 'save' ? 'save' : 'wrong', x = type === 'save' ? K.saveX() : shot.x;
  if (P.plain) { K.go(h, b.x - d * 0.4, 0, V.fast); yield* D.until(() => hyp(h.x - b.x, h.z) < 0.8, 1); D.give(h); }
  const c = D.kick(h, name, { foot, toward: P.toward || { x: d * GX, z: z * 0.4 }, power: /power/.test(name) ? 0.9 : 0.6 }, () => { K.phase('strike'); if (type === 'miss') missedAt(K, T, shot); K.fire({ ...shot, x, T, gk: null, done: type === 'save' ? () => { touch(C); K.result('save'); K.trailOff(); parried(K, z); } : shot.done }); });
  if (K.has('gk-split')) D.at(Math.max(0, c - 0.36), () => K.act(gk, 'gk-split', { contact: 0.24 }, 0.2)); K.dive(c + T, how, z, shot.y ?? 0.8); void out; yield Math.max(0.05, c - 0.07); S.slow(0.5); yield* D.until(() => C.hit, 0.4); yield* ending(K, T, z, b, shot, type, how, 0.42, kc);
}
/** Câmera do desfecho, sorteada entre as que mostram bem aquele tipo de voo; quem estiver na frente da lente sai. */
function goalCam(K, z, b, how, k, pre = false) {
  const { d, gk, h, tall } = K, w = how === 'wrong', pen = K.X.kind === 'penalti', net = () => CAM.net(K, z, b), front = () => CAM.front(K, z, { side: pen }), back = () => CAM.behind(K, z, b), line = () => CAM.line(K, z, { near: true }), L = w ? (k < 0.6 ? [front, back] : [back]) : k < 0.36 ? [net, front, back] : k < 0.72 ? [front, net, back] : k < 0.86 || tall ? [back] : [line, back];
  const lanes = (c) => (c.kind === 'frente' || c.kind === 'linha' ? [[{ eye: c.eye, see: [[d * GX, z], [gk.x, gk.z], [d * GX, 0]], half: 0.9 }], pen && !pre ? [gk] : [gk, h]] : c.kind === 'rede' ? [[{ eye: c.eye, see: [[b.x, b.z]], half: 0.9 }], [gk, h]] : null);
  if (pre) { const q = lanes(L[0]()); if (q) K.clear(...q); return null; } for (const f of L) { const c = f(), q = lanes(c); if (!q || !K.blocked(...q)) return c; } return back();
}
/** Do toque ao desfecho: segura o plano principal, corta para o gol e deixa a bola morrer. */
function* ending(K, T, z, b, shot, type, how = 'late', hold = 0.42, k = K.r()) {
  const { S, D, C } = K, arr = () => D.t >= C.arr - 1e-4, y = shot.y ?? 1; // sem câmera lenta (2× ou movimento reduzido) o voo é curto demais para um corte: fica no plano principal
  if (S.full && !S.calm) {
    yield T * hold; const over = type === 'miss' && y > GH; S.slow(0.3); K.cut(over ? CAM.behind(K, z, b) : goalCam(K, z, b, how, k)); yield* D.until(() => (type === 'goal' ? !!D.scored : arr()), 1.6);
  } else yield* D.until(() => (type === 'goal' ? !!D.scored : arr()), T + 0.6);
  K.trailOff(); if (type === 'goal') return; D.nearAt = D.t; S.slow(0.45); yield 0.16; S.slow(1); yield S.T(0.55, 0.45); yield* reaction(K, type); yield* K.again();
}
/** Espalmada: a bola sai pela linha de fundo ou sobra na área. */
function parried(K, z) { const { C, d, r } = K, s = sgn(z), e = K.shot?.kind === 'area-perfil' && K.shot.eye[2] * s > 0; if (r() < 0.6 || e) { /* e: a sobra iria direto na lente */ const a = K.B.z, k = (GX - K.B.x * d) / (GX + EX - K.B.x * d); K.B.fly(d * (GX + EX), 0.9, a + (s * (GW + sel(1.6, 0.6) + r() * 0.5) - a) / Math.max(0.12, k), 0.85, {}); } else rebound(C, d * (GX - sel(5, 2.6)), s * sel(9, 5.8), 0.75); }
/** Avisos da chance perdida no instante em que ela se perde. */
function missedAt(K, T, shot) { const { D, C } = K; D.at(T, () => { const post = /post/.test(C.ev.kind); missed(C, post ? 'post' : 'miss'); K.result(post ? 'post' : 'miss'); void shot; }); }
/** Depois do lance sem gol: quem defendeu levanta gritando, quem perdeu põe as mãos na cabeça. */
function* reaction(K, type, held = false) {
  const { S, D, d, h, gk, t, r } = K, e = r() < 0.5 ? -1 : 1, keeper = !held && (type === 'save' || r() < 0.35); if (!S.full) return; if (K.X.kind === 'penalti') return; // quem perdeu o pênalti tem cena própria logo depois ('pen-miss', em cutscenes-party-rites.js)
  const solo = (cam, p, keep, w) => { K.clear([{ eye: cam.eye, see: [[p.x, p.z]], half: w * (K.tall ? 1 : 1.8), base: 0.85 }], keep); K.cut(cam); };
  if (keeper) {
    const x = d * clamp(gk.x * d - 0.3, GX - 3, GX - 0.7), z = clamp(gk.z, -1.9, 1.9); K.put(h, d * Math.min(h.x * d, x * d - 3.4), h.z + (Math.abs(h.z - z) < 1.6 ? e * 1.8 : 0), K.F); K.put(gk, x, z, -K.F + d * e * 0.3, 'keeper'); D.warm(0.1); K.act(gk, K.pick('gk-celebrate', 'fist')); const m = D.near(1 - t, x - d * 2, z, [gk]); K.room(gk, 3, [m]); if (m) { K.put(m, x - d * 0.5, z - e * 2.4, K.F, 'play'); K.go(m, x - d * 0.35, z - e * 1.0, V.jog, { face: gk }); D.at(0.55, () => K.act(m, 'clap')); }
    solo(CAM.man(K, gk, -K.F + d * e * 0.55, { d: 4.4, h: 0.75, w: 0.95, with: [m] }), gk, [gk, m], 1.3); yield 1.05; D.at(0, () => K.act(gk, K.pick('gk-shout', 'protest'), { toward: { x: x - d * 6, z: z - e * 4 } })); yield 0.75; if (r() < 0.45) return;
  }
  K.put(h, d * Math.min(h.x * d, held ? GX - sel(9, 5.4) : GX - sel(8, 4.6)), clamp(h.z, -6, 6), K.F); K.room(h, 4.3, held ? [gk] : []); K.act(h, K.pick(K.one('hands-head', 'knees-drop', 'disbelief', 'punch-grass'), 'lament')); D.warm(0.35); solo(CAM.man(K, h, K.F + e * 0.5, { d: 3.8, h: 1.0, low: 0.35, w: 0.8 }), h, [h], 1.1); yield 1.15;
}

// ---------- Falta direta ----------
function* falta(K) {
  const { S, D, C, B, d, h, gk, r, ref, X } = K, s = C.s, b = { x: X.x, z: X.z }, m = K.foot(h), shot = { ...X.shot }, z = shot.z, under = S.mode < 2 && !K.say.sobre && K.on('rasteira', 0.42), decoy = S.full && !under && K.on('ensaiada', 0.34), name = K.pick(under ? 'fk-low' : K.say.gesto === 'pancada' ? K.one('fk-power', 'fk-power-3') : K.one('fk-over', 'fk-over', 'fk-over-2', K.tall ? 'fk-over' : 'fk-over-5', 'fk-dry'), 'fk-over', 'shot'), G = { x: d * GX, z: z * 0.7 }, P = K.start(h, name, b, G, m), va = sel(18, 8.2), T = under ? BallSim.groundTime(hyp(d * (GX + 0.35) - b.x, z - b.z), va) : sel(hyp(d * (GX + 0.35) - b.x, z - b.z) / 19.4, 1.24); if (under) shot.y = R;
  const gx = d * GX - b.x, gz = s * fzg(1.15) - b.z, l = hyp(gx, gz), ux = gx / l, uz = gz / l, n = 4 + (r() < 0.4 ? 1 : 0), e = r() < 0.5 ? -1 : 1, W = D.sides[1 - C.t].filter((p) => !p.gk && !p.out && !p.leaving).sort((p, q) => hyp(p.x - b.x, p.z - b.z) - hyp(q.x - b.x, q.z - b.z)).slice(0, n), spot = (i, back = 0, wide = 0.6) => { const q = (i - (n - 1) / 2) * wide; return [b.x + ux * (WD + back) - uz * q, b.z + uz * (WD + back) + ux * q]; };
  const lie = !under && K.stand('wall-lie', '') && r() < 0.4 ? D.sides[1 - C.t].filter((p) => !p.gk && !p.out && !p.leaving && !W.includes(p))[2] : null; // o homem deitado atrás da barreira
  const set = (loose = 0) => { K.used.clear(); B.put(b.x, b.z); B.dead = true; K.put(h, P.x, P.z, P.facing); K.put(gk, d * (GX - 0.55), -s * fzg(0.55), -K.F, 'keeper'); W.forEach((p, i) => { const q = spot(i, loose, 0.6 + loose * 0.5); K.put(p, q[0], q[1], K.face({ x: q[0], z: q[1] }, b), loose ? 'play' : K.wallPose); }); if (lie) { K.put(lie, b.x + ux * (WD + 0.67), b.z + uz * (WD + 0.67), K.face({ x: 0, z: 0 }, { x: -uz * e, z: ux * e }), 'wall-lie'); lie.low = true; K.hold(lie, null); } K.put(ref, b.x + ux * RW - uz * RS * s * d, b.z + uz * RW + ux * RS * s * d * (Math.abs(b.z) > 5 ? -1 : 1), 0); K.hold(ref, b);
    K.field([[12.1, -s * 0.9], [12.4, -s * 2.6], [11.5, -s * 4.3], [11.6, s * 4.9], [7.2, -s * 3.2]], [[12.5, -s * 1.5], [12.8, -s * 3.1], [11.9, -s * 4.9], [12.3, s * 4.2], [9.5, -s * 5.5]]); K.hold(gk, { x: gk.x - d * 40, z: gk.z }); if (mate) { K.put(mate, D0.x, D0.z, K.face(D0, b)); K.hold(mate, b); } };
  // Falta ensaiada: um companheiro corre por cima da bola e abre; a barreira morde a isca e o batedor vem logo atrás.
  const ps = sgn((P.x - b.x) * -uz + (P.z - b.z) * ux) * -1, at = (f, q) => ({ x: b.x + ux * f - uz * q * ps, z: b.z + uz * f + ux * q * ps }), D0 = at(-1.7, 2.0), D1 = at(0.15, 0.62), D2 = at(1.5, 2.9), mate = decoy ? D.sides[C.t].filter((p) => !p.gk && !p.out && !p.leaving && p !== h).sort((p, q) => hyp(p.x - b.x, p.z - b.z) - hyp(q.x - b.x, q.z - b.z))[0] : null;
  K.wallPose = K.stand('wall-cover', 'wall-hold', 'wall'); K.phase('setup');
  if (S.full) yield* life(K, [['captain', 0.5], ['coach', (C.ev.minute || 0) >= 75 ? 0.8 : 0.25]], r() < 0.25 ? 1 : 0, { b, z, e }, set);
  const wallShot = S.full && K.on('barreira', 0.62);
  if (wallShot) { // a barreira se arruma e o juiz conta os passos
    set(0.42); const pace = K.has('rf-wall-pace'), k0 = WD - (pace ? 2.55 : 2.1); K.put(ref, b.x + ux * k0 + uz * 0.55 * e, b.z + uz * k0 - ux * 0.55 * e, K.face(pace ? { x: d * GX, z: s * fzg(1.15) } : b, pace ? b : { x: d * GX, z: s * fzg(1.15) })); // de costas para o gol, conta os passos e risca a linha
    if (pace) { K.act(ref, 'rf-wall-pace', { dist: 2.05 }, 5); D.warm(1.15); } else { K.go(ref, b.x + ux * (WD - 0.55) + uz * 0.5 * e, b.z + uz * (WD - 0.55) - ux * 0.5 * e, V.walk); D.warm(0.35); }
    W.forEach((p, i) => { const q = spot(i); K.go(p, q[0], q[1], V.walk * 0.9, { face: b, stop: 0.03 }); D.at(0.75 + i * 0.09, () => { K.hold(p, b); D.stance(p, K.wallPose); }); }); K.act(gk, K.pick('gk-organize', 'wave-on'), {}, 1.6); { const cam = CAM.wall(K, b, ux, uz, e); K.clear([{ eye: cam.eye, see: [[b.x, b.z], [b.x + ux * sel(4.8, 1.6), b.z + uz * sel(4.8, 1.6)], [b.x + ux * (WD + 0.35), b.z + uz * (WD + 0.35)]], half: 1.1, base: 0.9 }], [ref, ...W]); K.cut(cam); } yield 1.95;
  }
  if (S.full) yield* life(K, [['breath', 1]], r() < (wallShot ? 0.35 : 0.75) ? 1 : 0, { b, z, e }, set);
  // Plano principal: baixa atrás do batedor, um pouco de lado.
  const kc = r(); set(); goalCam(K, z, b, 'late', kc, true); if (K.has('deep-breath') && S.full) K.act(h, 'deep-breath'); D.warm(0.25); K.cut(CAM.behindKicker(K, b, P, m)); yield* K.signal(); yield S.T(0.5, 0.3); K.phase('run');
  if (mate) { K.go(mate, D1.x, D1.z, V.fast); yield* D.until(() => hyp(mate.x - D1.x, mate.z - D1.z) < 0.55, 1.1); K.go(mate, D2.x, D2.z, V.fast); W.slice(0, 2).forEach((w, i) => D.at(i * 0.06, () => K.act(w, K.pick('wall-flinch', 'jump'), {}))); K.go(gk, gk.x, -s * 0.2, V.walk, { face: b }); }
  if (P.plain) { K.go(h, b.x - ux * 0.4, b.z - uz * 0.4, V.fast); yield* D.until(() => hyp(h.x - b.x, h.z - b.z) < 0.85, 1); D.give(h); }
  const Lb = hyp(d * (GX + 0.35) - b.x, z - b.z), tw = under ? WD / Math.sqrt(va * va + 2 * ROLL * Lb) * 1.05 : T * WD / Lb, c = D.kick(h, name, { foot: m, toward: P.toward || G, power: 0.7 }, () => { K.phase('strike'); K.fire(under ? { ...shot, x: d * (GX + 0.35), roll: va, gk: null } : { ...shot, T, curl: 0.62 * m, gk: null }); if (!under) W.forEach((w) => D.at(Math.max(0, tw - 0.42 + (r() - 0.5) * 0.07), () => K.act(w, K.pick(r() < 0.22 ? 'wall-jump-turn' : r() < 0.1 ? 'wall-flinch' : 'wall-jump', 'jump'), { power: 0.12 + r() * 0.2, contact: 0.42 }))); });
  if (under) W.forEach((w) => D.at(Math.max(0, c + tw - 0.42 + (r() - 0.5) * 0.03), () => K.act(w, K.pick('wall-jump', 'jump'), { power: 1, height: 0.52, contact: 0.42 }))); // sobem antes da batida: a bola passa rente à grama, por baixo das chuteiras
  K.go(gk, gk.x, -s * fzg(0.3), V.walk, { face: b }); K.dive(c + T, 'late', z, shot.y ?? 1.5); yield Math.max(0.05, c - 0.07); S.slow(0.42); yield* D.until(() => C.hit, 0.4); yield 0.09; S.slow(0.85); yield* ending(K, T - 0.09, z, b, shot, 'goal', 'late', 0.6, kc);
}

// ---------- Cruzamento e escanteio ----------
function* cruzamento(K) {
  const { S, D, C, B, d, h, gk, r, X } = K, s = C.s, type = C.ev.type, head = X.act === 'header', say = K.say, shot = { ...X.shot }, z = shot.z, corner = !!X.corner, back0 = !corner && !head && type === 'goal' && say.gesto !== 'voleio' && K.on('para-tras', 0.55); /* back0: da linha de fundo, rasteira para trás */ if (type === 'goal') { if (say.altura === 'alto') shot.y = fy(1.62); else if (say.altura === 'baixo') shot.y = 0.32; }
  const name = back0 ? K.pick(K.one('shot-instep', 'shot-placed'), 'shot') : head ? K.pick(say.gesto === 'chao' ? 'header-down' : type === 'save' ? 'header-jump' : say.altura === 'baixo' ? 'header-down' : r() < 0.13 ? 'diving-header' : K.one('header-run', 'header-jump', 'header-run', 'header-glance'), 'header-jump', 'header') : K.pick(say.gesto === 'voleio' ? K.one('shot-volley', 'shot-scissor') : r() < 0.3 ? K.one('bicycle', 'half-bicycle') : K.one('shot-volley', 'shot-scissor'), 'volley'), back = /bicycle/.test(name);
  const m = head ? 1 : s * d > 0 ? -1 : 1, F = { x: d * (GX - (back0 ? sel(9.5, 4.1) - r() * 0.5 : name === 'diving-header' ? sel(5.5, 2.6) : sel(7, 3.1) - r() * 0.4)), z: s * (r() - 0.6) * 0.9 }, G = { x: d * GX, z: z * 0.35 }, sc = K.scale(h), P = K.start(h, name, F, G, m), at = MOVES?.contactSpot?.(name, { foot: m, scale: sc }), y = back0 ? R : at?.y ?? X.y ?? (head ? 2 : 0.85);
  let w = (X.by && X.by !== h && !X.by.gk && !X.by.out && X.by) || D.near(C.t, d * fx(12), s * WZ, [h]), cf = s * d > 0 ? 1 : -1, short = corner && S.full && K.on('curto', 0.3), kick = corner ? K.pick(K.one('corner-in', 'corner-out'), 'corner-in', 'long-pass') : K.pick(back0 ? 'cross-low' : 'cross-run', 'long-pass'), c0 = { x: d * (GX - 0.28), z: s * (BZ - 0.3) }, mark = D.near(1 - C.t, h.x, h.z, [gk]);
  // Marcação: o ponta (ou o cobrador) com a bola, a área cheia.
  K.used.clear(); const u = back ? -1 : 1, rx = Math.sin(P.facing), rz = Math.cos(P.facing), run = back0 || name === 'diving-header' || name === 'header-run' ? 2.5 : 1.5, Q = back ? { x: P.x + d * 0.4, z: P.z + s * 1.1 } : { x: P.x - rx * run, z: P.z - rz * run - s * 0.35 }; K.put(h, Q.x, Q.z, K.face(Q, F)); K.put(gk, d * (GX - 0.7), corner ? -s * 0.2 : s * 0.45, -K.F, 'keeper');
  const mk = back ? { x: P.x + d * 0.4, z: P.z + sgn(P.z - z * 0.5 || s) * 1.35 } : K.slim && head ? { x: P.x + d * 0.15, z: P.z + s * 0.95 } : CAMPO.real && back0 ? { x: P.x - d * 0.3, z: P.z + s * 1.35 } : { x: P.x - rx * 0.65 + rz * 0.14, z: P.z - rz * 0.65 - rx * 0.14 }; K.put(mark, mk.x - rx * run * 0.7, mk.z - rz * run * 0.7, K.face(mk, F), 'ready'); K.put(K.ref, d * fx(9.6), -s * sel(8, 3.6), K.F);
  let start; const mate = short ? D.near(C.t, d * fx(12.6), s * fz(7), [h, w, D.gk(C.t)]) : null; if (mate) { B.put(c0.x, c0.z); B.dead = true; start = K.start(w, K.pick('pass-inside', 'pass'), c0, { x: d * (MX + 0.25), z: s * (MZ + 0.1) }, cf); K.put(w, start.x, start.z, start.facing); K.hold(w, F); } else if (corner) { B.put(c0.x, c0.z); B.dead = true; for (let a = 0.75; a < 1.5; a += 0.12) { start = K.start(w, kick, c0, { x: c0.x + d * 5 * Math.sin(a), z: c0.z - s * 5 * Math.cos(a) }, cf); if (start.z * s < BZ + 0.45) break; } K.put(w, start.x, start.z, start.facing); K.hold(w, F); } else { K.put(w, d * (GX - sel(8.4, 7.1)), s * WZ, K.F); D.give(w); K.go(w, d * (GX - 1.4), s * (WZ + 0.15), V.sprint); }
  if (mate) { { K.put(mate, d * MX, s * MZ, K.face({ x: d * MX, z: s * MZ }, B)); K.hold(mate, B); } }
  // Escanteio: cada um com o seu, agarrado; na bola que vem da ponta, a zaga ainda está voltando.
  if (corner) { const A = [[13.7, s * 1.7], [12.4, -s * 2.5], [14.6, -s * 1.3], [11.6, s * 2.9]], T1 = D.sides[C.t].filter((p) => !p.gk && !p.out && !p.leaving && !K.used.has(p)).sort((a, b) => b.x * d - a.x * d), T2 = D.sides[1 - C.t].filter((p) => !p.gk && !p.out && !p.leaving && !K.used.has(p)).sort((a, b) => b.x * d - a.x * d); A.forEach(([a, zz], i) => { const p = T1[i], q = T2[i]; if (!p || !q) return; a = fx(a); zz = fzg(zz); const f = K.face({ x: d * a, z: zz }, B), g = K.F + (r() - 0.5) * 0.8; K.put(p, d * a, zz, f, K.stand('box-jostle', 'ready')); K.put(q, d * (a + 0.6), zz + (r() - 0.5) * 0.3, f, K.stand('mark-box', 'ready')); void g; K.X.pairs = [...(K.X.pairs || []), [q, p]]; }); }
  K.field(corner ? [[10.4, -s * 3.6], [8.6, s * 1.4], [2, -s * 3]] : [[12.2, s * 2.1], [13.6, -s * 2.7], [11.2, -s * 0.9], [9.2, s * 3.6], [6.5, -s * 4]], corner ? [[15.5, s * 2.2], [10.6, s * 1.6], [9.6, -s * 4], [6, 0]] : [[13.7, s * 1.9], [14.2, -s * 2.2], [12.3, -s * 1.9], [12.4, s * 5.6], [10.6, s * 1.2], [9, -s * 3]]); const push = [...K.used].filter((p) => p.t < 2 && !p.gk && p !== w && p !== h && p !== mark && Math.abs(p.x) > fx(10.5));
  K.phase('setup'); if (corner && S.full && K.on('gandula', 0.4)) { const q = { x: w.x, z: w.z, f: w.facing }; yield* ballBoy(K, c0, w); K.put(w, q.x, q.z, q.f); K.hold(w, F); } D.warm(corner ? 0.3 : 0.6); if (!corner) { const v = D.actors.footPoint(w.i, D.v); B.put(v.x, v.z); B.owner = w; B.dead = false; }
  // Quem não disputa a bola se mexe: ataca a primeira trave, segura a segunda, puxa a marcação.
  push.forEach((p, i) => { K.go(p, p.x + d * (0.5 + r() * 0.6), p.z + (r() - 0.5) * 1.3, V.walk, { face: B }); }); for (const [i, [q, p]] of (K.X.pairs || []).entries()) { K.hold(q, B); K.hold(p, B); if (K.has('box-push') && i < 3) D.at(0.15 + i * 0.5, () => { const a = { toward: { x: p.x, z: p.z } }, b = { toward: { x: 2 * p.x - q.x, z: 2 * p.z - q.z } }; K.act(q, i === 1 ? 'hold-box' : 'box-push', a, 1.2); K.act(p, 'box-pushed', b, 1.2); }); }
  let c; const T = sel(clamp(hyp(d * (GX - 1) - F.x, (corner && !mate ? BZ : WZ) - Math.abs(F.z)) / (back0 ? 15 : 20), 1.1, 1.75), corner && !mate ? 1.22 : 1.12), spin = (corner && !mate ? 0.75 : 0.5) * cf, low = (x, zz, T) => { const done = B.fl?.done || (() => { if (!C.hit) B.stuck = 0.4; }); B.roll(x, zz, Math.max(1.5, hyp(x - B.x, zz - B.z) / T - ROLL * T / 2), { done }); }, fly = () => { K.phase('strike'); B.stuck = 0; if (back0) { B.fl = null; low(F.x, F.z, T); D.trail?.(true, { t: C.t }); return; } B.fly(F.x, y, F.z, T, { curl: spin, done: () => { if (!C.hit) B.stuck = 0.4; } }); D.trail?.(true, { t: C.t }); };
  if (corner) { K.act(w, K.pick('set-signal', 'point-sky'), {}, 1.2); K.cut(CAM.corner(K, c0, w)); yield S.T(1.35, 0.7); w.lock = 0; if (!mate) K.phase('run'); }
  else { if (back0) K.clear([K.path({ x: d * (GX - 1.4), z: s * (WZ + 0.05) }, F), K.path({ x: d * (GX - 2.1), z: s * (WZ + 0.05) }, F)], [w, h, gk]); K.cut(CAM.wing(K, w)); yield S.T(0.62, 0.4); K.phase('run'); }
  if (mate) { // escanteio curto: toque para quem encostou, que leva até perto da linha de fundo e cruza
    const P2 = { x: mate.x + d * 0.25, z: mate.z + s * 0.1 }; mate.lock = 0; D.kick(w, K.pick('pass-inside', 'pass'), { foot: cf, toward: start.toward || P2 }, () => { B.stuck = 0; B.last = C.t; B.roll(P2.x, P2.z, 3, { done: () => { D.give(mate); K.go(mate, d * (GX - 1.3), s * sel(MZ - 3, 8.3), V.run); } }); }); w.task = null; yield* D.until(() => B.owner === mate, 2.2); if (B.owner !== mate) D.give(mate); D.at(0.2, () => K.go(w, d * (GX - 1.6), s * (BZ - 0.9), V.jog, { face: B })); yield 0.12;
    w = mate; K.cut(CAM.wing(K, w)); yield S.T(0.5, 0.35); K.phase('run');
  }
  c = D.kick(w, mate ? K.pick('cross-run', 'long-pass') : kick, { foot: cf, toward: corner && !mate ? start.toward : { x: w.x + d * 10, z: w.z - s * 1.6 }, power: 0.7 }, fly); const ca = MOVES?.PLAY?.[name]?.c ?? D.contactOf[X.act], tS = D.t + c + T - ca; w.task = null;
  // O artilheiro ataca a bola: chega ao ponto de salto na hora certa e a bola termina na testa (ou no pé) dele.
  const leg = hyp(Q.x - P.x, Q.z - P.z), tr = tS - (leg / V.run + 0.42); D.at(Math.max(0, tr - D.t), () => { K.go(h, P.x, P.z, CAMPO.real && name === 'diving-header' ? V.run : V.fast, { stop: 0.02, face: back ? { x: P.x - d * 6, z: P.z } : null }); K.go(mark, mk.x, mk.z, V.fast, { stop: 0.05 }); });
  yield* D.until(() => !!B.fl && B.last === C.t && !B.owner, c + 0.4); yield S.T(0.34, 0.3); { const cam = CAM.box(K, F, P, z, s, type), e = cam.eye; K.clear([{ eye: e, see: [[F.x, F.z], [P.x, P.z], [Q.x, Q.z], [d * GX, z * 0.9], [d * GX, 0], ...(CAMPO.real ? [[(F.x + d * GX) / 2, F.z], [gk.x, gk.z]] : [])], half: K.tall ? 1.3 : 1.5, base: 0.75 }, K.path(F, { x: d * GX, z }), ...(back0 ? [K.path(B, F)] : [])], [h, mark, gk]); for (const p of push) K.hold(p, B); /* daqui em diante ninguém entra na frente */ K.cut(cam); }
  K.lane(F, { x: d * GX, z }, tS + ca + 0.4 - D.t); yield () => D.t >= tS - 0.02; h.task = null; const o = { foot: m, head, power: head ? 0.72 : 0.9, toward: { x: h.x + rx * 20, z: h.z + rz * 20 } }, left = tS + ca - D.t; K.go(gk, d * (GX - 0.7), clamp(F.z * 0.3, -0.6, 0.6), V.jog, { face: F });
  const Ts = clamp(hyp(d * GX - F.x, z - F.z) / sel(head ? 15 : 22, head ? 9.5 : 12), 0.26, sel(0.62, 0.4)), sx = type === 'save' ? K.saveX() : undefined, a = D.kick(h, name, o, () => { B.stuck = 0; B.fl = null; K.trailOff(); const q = head ? D.actors.headPoint(h.i, D.v) : null; if (q && hyp(q.x - B.x, q.z - B.z) < 0.6) { B.x = q.x; B.y = q.y; B.z = q.z; } K.fire({ ...shot, x: type === 'save' ? sx : shot.x, T: Ts, gk: null, done: type === 'save' ? () => { touch(C); K.result('save'); K.trailOff(); parried(K, z); } : undefined }); });
  if (at) { const cf0 = Math.cos(P.facing), sf0 = Math.sin(P.facing), X1 = h.x + cf0 * at.x + sf0 * at.z, Z1 = h.z - sf0 * at.x + cf0 * at.z; if (hyp(X1 - F.x, Z1 - F.z) < 1.2) { if (back0) low(X1, Z1, a); else B.retarget(X1, y, Z1, a); } } void left;
  D.at(0.05, () => { if (mark.lock < D.t) K.act(mark, head ? K.pick('header-duel', 'jump') : K.pick('block-stand', 'jump'), { power: 0.45, toward: { x: mark.x + rx * 20, z: mark.z + rz * 20 }, ...(head && K.has('header-duel') ? { contact: a } : {}) }); }); K.dive(a + Ts, type === 'save' ? 'save' : 'late', z, shot.y ?? 0.8);
  yield Math.max(0.02, a - 0.16); S.slow(0.36); yield* D.until(() => C.hit, 0.5); yield 0.05; S.slow(0.5); yield* D.until(() => (type === 'goal' ? !!D.scored : D.t >= C.arr - 1e-4), Ts + 0.6); K.trailOff();
  if (type === 'goal') return; D.nearAt = D.t; S.slow(0.45); yield 0.14; S.slow(1); yield S.T(0.5, 0.4); yield* reaction(K, type); yield* K.again();
}

// ---------- Defesa decisiva ----------
function* defesa(K) {
  const { S, D, C, B, d, h, gk, r, X } = K, kind = C.ev.kind, s = sgn(h.z || C.s), one = kind === 'one-on-one', lob = kind === 'lob', put = kind === 'placed-corner' || K.say.sai, o = X.shot, sd = r() < 0.5 ? -1 : 1, u0 = GX - (one ? sel(14.5, 6.3) : lob ? sel(17, 7.8) : sel(21, 8.6)), v0 = clamp(h.z, -2.6, 2.6), gx = GX - (one ? sel(4, 1.1) : lob ? sel(4.6, 2.4) : 0.65), name = K.pick(lob ? 'shot-chip' : put || one ? 'shot-placed' : K.one('shot-instep', 'shot-long'), o.act || 'shot');
  const near = D.sides[1 - C.t].filter((p) => !p.gk && !p.out && !p.leaving).sort((p, q) => hyp(p.x - h.x, p.z - h.z) - hyp(q.x - h.x, q.z - h.z)).slice(0, 2);
  K.used.clear(); K.put(h, d * u0, v0, K.F); D.give(h); K.go(h, d * (u0 + 5), v0 * 0.8, one ? V.fast : V.run); K.put(gk, d * gx, v0 * 0.18, -K.F, 'keeper'); if (one) K.go(gk, d * (GX - sel(6, 2.25)), v0 * 0.5, V.fast, { face: B }); near.forEach((p, i) => { if (one && CAMPO.real) { K.put(p, d * (u0 + 0.2 - i * 0.8), v0 + (i ? 3.3 : -2.5) * sd, K.F, 'ready'); K.go(p, d * (u0 + 2.7), v0 + (i ? 2.7 : -2.1) * sd, V.run, { face: B }); return; } /* câmera atrás de quem conduz: a perseguição vem pelos lados */ K.put(p, d * (u0 - (one || lob ? 1.3 : -sel(5.4, 3.1)) - i * 0.5), v0 + (i ? sel(5, 2.2) : -sel(1.7, 1.0)) * sd, i || !(one || lob) ? -K.F : K.F, 'ready'); K.go(p, d * (u0 + (one ? 2.5 : lob ? 3.4 : sel(6.8, 3.3))), v0 + (i ? sel(4.4, 1.9) : -sel(1.6, 0.85)) * sd, V.run, { face: B }); });
  K.field([[11.6, -s * 4.2], [12.4, s * 4.6], [9.2, -s * 2.8], [6.2, s * 5.5]], [[12.4, -s * 3.4], [12.9, s * 3.6], [11.3, s * 1.9], [9.6, -s * 4.6]]); K.put(K.ref, d * (u0 - 2.4), -s * 4.4, K.F); { const see = [[gk.x + d * 0.6, gk.z], [gk.x - d * 1.4, gk.z], [gk.x - d * 3, gk.z]]; if (kind === 'power-shot' && K.say.defesa === 'tempos') K.clear([1, -1].map((e) => ({ eye: CAM.spill(K, gk, e).eye, see, half: 1.3 })), [gk, h, near[0]]); else if (!one && !lob) K.clear([1, -1].map((q) => ({ eye: CAM.front(K, q * 1.4).eye, see: [[d * GX, q * 1.4], [gk.x, gk.z], [d * GX, 0]], half: 1.1 })), [gk, h, near[0]]); } /* os lugares das câmeras do desfecho ficam livres já aqui */ D.warm(0.5); { const q = D.actors.footPoint(h.i, D.v); B.put(q.x, q.z); B.owner = h; B.dead = false; } K.phase('setup');
  { const near1 = one && !CAMPO.real, cam = near1 ? CAM.net(K, h.z || 0.5, h, { duel: true }) : CAM.chase(K, h, s), e = typeof cam.eye === 'function' ? cam.eye(0, cam) : cam.eye; K.clear([{ eye: e, see: near1 ? [[h.x, h.z]] : [[h.x, h.z], [d * GX, -GW], [d * GX, GW], [d * GX, 0]], half: K.tall ? 0.9 : 1.4, base: 0.75 }, ...(near1 ? [] : [{ eye: [e[0] + d * 2.4, 0, e[2]], see: [[h.x + d * 2.4, h.z]], half: K.tall ? 1 : 2, base: 0.85 }]), ...[-1, 0, 1].map((q) => K.path(h, { x: d * GX, z: q * 1.4 }))], near1 ? [h, gk] : [h, gk, near[0]]); K.cut(cam); } yield one ? S.T(0.5, 0.4) : S.T(0.42, 0.3);
  const two = kind === 'power-shot' && K.say.defesa === 'tempos', body = two || one || K.say.defesa === 'corpo', mv = body ? K.pick(two ? 'gk-catch-chest' : K.say.defesa === 'corpo' ? 'gk-spread' : K.one('gk-spread', 'gk-kick-save'), 'dive') : null, gf = body ? sd : 1, at = body ? MOVES?.contactSpot?.(mv, { foot: gf, scale: K.scale(gk) }) : null, gz = clamp(gk.z, -1, 1), go = at && { x: gk.x - d * at.z, z: gk.z + d * at.x }, z = go ? go.z : one ? h.z * 0.8 + sd * 0.42 : lob ? gz + sd * 0.17 : clamp(gz + sd * (put ? sel(2, 1.5) : sel(1.75, 1.3)), 0.35 - GW, GW - 0.35), y = lob ? 2.95 : go ? at.y : one ? 0.5 : K.say.altura === 'baixo' ? 0.36 : put || K.say.altura === 'alto' || /dedos|trocada/.test(K.say.defesa || '') ? 1.7 : 0.65 + r() * 0.95, tx = lob ? d * (GX - 0.6) : go ? go.x : K.saveX(), L = hyp(tx - B.x, z - B.z), T = lob ? sel(1.3, 1.08) : clamp(L / sel(24, 17), one ? sel(0.13, 0.2) : 0.38, sel(1, 0.6)), P = { x: d * GX, z: z * 0.8 };
  // Dois tempos: a bola bate no peito, escapa para a frente, e o goleiro mergulha nela antes do atacante.
  const drop = () => { const q = MOVES?.contactSpot?.('gk-smother', { foot: gf, scale: K.scale(gk) }) || { x: 0, z: 1.4 }, X2 = gk.x - d * q.z, Z2 = gk.z + d * q.x, k = 0.62; X.two = 1; B.fly(X2, R, Z2, 0.52, { done: () => { B.stuck = 3; } }); D.want2 = gk; K.go(h, X2 - d * 1.5, Z2 + 0.5 * sd, V.sprint, { face: B, stop: 0.2 });
    D.at(0.22, () => { gk.task = null; K.act(gk, K.pick('gk-smother', 'catch'), { foot: gf, contact: k, toward: { x: gk.x - d * 20, z: gk.z } }, 3); D.at(k, () => K.keep()); }); };
  const after = () => { if (two) return drop(); if (lob) B.fly(d * (GX + 1.7), 1.6, sgn(z) * (GW + 0.1), 0.75, {}); else if (put) { const k = (GX - B.x * d) / (GX + EX - B.x * d); B.fly(d * (GX + EX), 0.9, B.z + (sgn(z) * (GW + 0.8) - B.z) / Math.max(0.12, k), 0.8, {}); } else if (one) rebound(C, d * (GX - sel(11, 5.4)), sgn(z) * sel(8, 5.4), 0.85); else rebound(C, d * (GX - sel(6, 3)), sgn(z) * sel(9.5, 6), 0.8); };
  h.task = null; K.phase('run'); K.lane(h, { x: tx, z }, 0.5 + T); const c = D.kick(h, name, { toward: P, power: lob ? 0.45 : 0.95 }, () => { K.phase('strike'); K.fire({ y, z, x: tx, T, curl: put ? 0.45 * -sgn(z) * d : 0, gk: null, done: () => { touch(C); K.result('save'); K.trailOff(); after(); } }); });
  if (lob) { D.at(c * 0.3, () => K.go(gk, d * (GX - 1.38), z - d * 0.16, V.sprint, { face: { x: -d * 20, z }, stop: 0.03 })); const n = K.pick('gk-tip-over', 'parry'), k = K.has('gk-tip-over') ? 0.46 : 0.26; D.at(Math.max(0, c + T - k), () => { gk.task = null; K.act(gk, n, { height: 0.9, contact: k, toward: { x: gk.x - d * 20, z: gk.z } }); }); } else if (body && at) { K.hold(gk, { x: gk.x - d * 30, z: gk.z }); const k = Math.min(T + c, 0.3); D.at(Math.max(0, c + T - k), () => { gk.task = null; K.act(gk, mv, { foot: gf, contact: k, toward: { x: gk.x - d * 20, z: gk.z } }, 1.1); }); } else { if (!one) K.hold(gk, B); K.dive(c + T, 'save', z, y); }
  yield Math.max(0.05, c - 0.06); S.slow(0.5); yield* D.until(() => C.hit, 0.5); K.b0 = { x: B.x, z: B.z }; yield 0.05; S.slow(lob ? 0.8 : 0.6);
  if (S.full && !S.calm) { yield T * (lob ? 0.5 : one ? 0.3 : 0.46); S.slow(0.3); const k = r(); for (const p of near) K.hold(p, B); if (one) { const L = [CAM.duel(K, h, gk, k < 0.5 ? 1 : -1), CAM.duel(K, h, gk, k < 0.5 ? -1 : 1)]; K.cut((k < 0.85 && L.find((c) => !K.blocked([{ eye: c.eye, see: [[h.x, h.z], [gk.x, gk.z]], half: 1.2 }], [h, gk]))) || CAM.behind(K, z, K.b0)); } else if (two) { const e = -sgn(h.z - gk.z || 1), see = [[gk.x + d * 0.6, gk.z], [gk.x - d * 1.4, gk.z], [gk.x - d * 3, gk.z]], L = [CAM.spill(K, gk, e), CAM.spill(K, gk, -e)]; K.cut(L.find((c) => !K.blocked([{ eye: c.eye, see, half: 1.1 }], [gk])) || CAM.front(K, z || sd * 0.4)); } else K.cut(goalCam(K, z, K.b0, 'save', k)); }
  yield () => D.t >= C.arr - 1e-4; K.trailOff(); D.nearAt = D.t + (two ? 0.5 : 0); yield 0.13; S.slow(two ? 0.6 : 1); if (two) { yield* D.until(() => X.two === 2, 1.6); S.slow(1); yield S.T(1.1, 0.7); } else yield S.T(0.6, 0.5); yield* reaction(K, 'save', two); yield* K.again();
}

const PLAYS = { penalti, falta, cruzamento, defesa };

export function* lance(S, X) {
  const { C } = X, k = C.key; X.kind = k; C.live = true; S.D.noChase = true; const K = X.K = new Kit(S, X); K.flags(); yield* (PLAYS[k] || PLAYS.penalti)(K);
}
/** Fecha o lance: tudo no estado final. Se a bola já saiu, ela segue sozinha até o desfecho; se não, plays.js cobra de cima. */
lance.end = (S, X, skipped) => {
  const { C, K } = X, { D } = S; C.live = false; if (!K) return; { const v = C.ev, out = v.type === 'miss' ? (/post/.test(v.kind) ? 'post' : 'miss') : v.type; C.result = () => K.result(out); if (C.hit) C.result(); } if (skipped || !D.scored) D.trail?.(false); const goal = C.ev.type === 'goal';
  if (goal && D.scored && !skipped && K.shot && C.e) { K.shot.keep = true; C.e.hold = K.shot; }                       // a comemoração começa nesta câmera, com a bola morrendo na rede
  if (skipped && C.hit && D.t < C.arr && X.dive && !X.dived) K.dive(C.arr - D.t, X.dive.how, X.dive.z, X.dive.y);
  if (X.two === 1) K.keep();
  if (C.hit) for (const p of D.P) { if (p.leaving || p.i >= EXTRA) continue; p.task = null; if (p.i < REF) D.stance(p, p.gk ? 'keeper' : 'play'); } D.noChase = goal;
};
void COACH; void COACH2; void lerp; void BZ;
