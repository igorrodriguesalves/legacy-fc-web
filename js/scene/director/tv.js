// Câmera de transmissão: decide o enquadramento a cada quadro a partir do que o diretor está mostrando.
// Três níveis (docs/CONTRATO.md, 20.4): 1, jogo corrido, alto e aberto; 2, lance importante com a bola rolando, a mesma câmera fecha e gira
// para o gol, sem corte; 3, corte para dentro do campo, que chega pronto das cenas (`shot`, `aim`, `eye`). As contas dos níveis 1 e 2 e a
// regra que escolhe entre eles ficam em tv-frame.js; os ângulos do replay, em tv-replay.js. Tudo é enquadrado na área livre (`rig.free()`).
// `D.cam.kind` escolhe o modo: 'play' (níveis 1 e 2 pela regra), 'box' e 'set' (nível 2 pedido pela jogada), 'card', 'celebrate', 'lineup', 'wide',
// 'crowd' (grua na torcida de `cam.side`), 'shot' (plano de cena em `cam.shot`), e os planos gerais de dia de jogo: 'aerial' (estádio inteiro do
// alto, girando devagar; `cam.side` escolhe a quina), 'stage' (cerimônia em `cam.x`, `cam.z`), 'follow' (acompanha `cam.p` de longe) e 'half'
// (meio campo do lado de `cam.x`). Fora da partida narrada: `tv.mode = 'tatica'`, `tv.speed` (ritmo), `tv.venue = { level }` (porte do estádio).
// Com a área livre bem em pé (celular com o painel recolhido) os planos de dentro do campo fecham, sobem e deixam a sobra para o gramado
// (`aim` e `tall`). O replay sabe da arquibancada de trás do gol (`stand`) e do primeiro plano, e escolhe a lente livre (tv-replay.js).
import { GX, BZ, clamp, lerp, hyp } from './const.js';
import { resolve, solveView } from './shots.js';
import { layout, fit, keepIn, reach, boxPoints, importance, newRule, spring, smooth, ease } from './tv-frame.js';
import { pick } from './tv-replay.js';

const OZ = -3, OY = 0.1;                         // o gramado fica em z = -3 e y = 0,1 no mundo
const AMP = [1, 1, 0.6, 0.6, 0.3];               // quanto do giro e da descida do nível 2 vale em 1×, 2× e 4×
const NP = 23, NS = 1 + NP * 2, NR = 90;         // memória para o replay: 22 jogadores e o juiz, 90 amostras de 0,1 s
const BODY = 0.45, TALL = 1.95;                  // proteção de lente: raio e altura de um ator (jogador, juiz, bandeirinha, figurante)
const view = () => ({ x: 0, y: 0.3, z: 0, yaw: 0, pitch: 0.66, d: 46, s: 30 }); // alvo a 0,3 do gramado: a altura da cintura de quem joga
export class TV {
  constructor(rig, D) {
    this.rig = rig; this.D = D; this.mode = 'tv'; this.vx = 0; this.f = { x: 0, v: 0, z: 0, h: 9 }; this.kind = ''; this.focus = null; this.t = 0; this.sh = null; this.q0 = {}; this.calm = false;
    this.L = { a: -1 }; this.V1 = view(); this.V2 = view(); this.VE = view(); this.V = view(); this.S = null; this.fz = { x: 0, v: 0 }; this.m = { x: 0, v: 0 }; this.rule = newRule(); this.bs = { x: 0, z: 0 }; this.dir = 0; this.pp = -2; this.pt = 0; this.w1 = 18; this.lt = 9; this.was = false; this.near2 = false;
    this.P = new Float32Array(72); this.o = {}; this.rc = {}; this.ring = new Float32Array(NR * NS).fill(-1); this.ri = 0; this.rt = -9; this.rl = null;
    this.up = false; this.ca = 0; this.bt = 0; this.io = null; this.SO = {}; this.half0 = null; this.gT = -99; this.gSide = 0; this.venue = null; this.rp2 = null;   // tática em pé, contra-ataque, respiração, chegada, intervalo e gol, porte do estádio, segundo ângulo do replay
    this.gu = false; this.gp = 0; this.go = { x: 0, z: 0 }; this.gt = { x: 0, z: 0 }; this.gq = { x: 0, z: 0, lo: 0, hi: 0 }; this.gdt = 0; this.who = null;   // proteção de lente: se o plano subiu, quanto a lente avançou e saiu de lado, passo do quadro e gente do replay
  }
  /** Ritmo da partida (1, 2 ou 4): quem monta a partida pode gravar em `tv.speed`; senão, lê o das cenas. */
  get pace() { return this.speed || this.D.cuts?.M?.pace || 1; }
  /** Porte do estádio, de 0 a 6: quem monta a partida pode gravar em `tv.venue = { level }`; senão, lê o das cenas. As câmeras altas sobem com ele. */
  get site() { return this.venue?.level ?? this.D.cuts?.M?.level ?? 2; }
  /** Quanto a câmera está no nível 2 agora, de 0 a 1 (para teste e diagnóstico). */
  get level2() { return clamp(this.m.x, 0, 1); }
  /** Vista em órbita: centro no gramado, meia-largura visível hw, inclinação e distância. O campo de visão sai da área livre. */
  orbit(x, y, z, hw, hd, pitch, yaw, d) { const r = this.rig, fr = r.free(), F = Math.min(fr.w / 2 / hw, fr.h / 2 / (hd * Math.sin(pitch))) * d, fov = clamp(2 * Math.atan(r.h / 2 / F) * 180 / Math.PI, 8, 74), D = r.des; r.setOffset(); D.x = x; D.y = y; D.z = z + OZ; D.pitch = pitch; D.yaw = yaw; D.d = d; D.fov = fov; D.near = 0; }
  /** Vista de um ponto para outro (câmera baixa, atrás do gol, arquibancada). */
  look(px, py, pz, x, y, z, hw) { const r = this.rig, fx = x - px, fy = y - py, fz = z - pz, l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1, fr = r.free(), F = Math.min(fr.w, fr.h * 1.5) / 2 / hw * l, D = r.des; r.setOffset(); let yaw = Math.atan2(-fx, -fz); yaw = r.cur.yaw + Math.atan2(Math.sin(yaw - r.cur.yaw), Math.cos(yaw - r.cur.yaw)); D.x = x; D.y = y; D.z = z + OZ; D.pitch = Math.asin(clamp(-fy / l, -1, 1)); D.yaw = yaw; D.d = l; D.fov = clamp(2 * Math.atan(r.h / 2 / F) * 180 / Math.PI, 10, 80); D.near = 0; }
  /** Ponto a ponto, com meia-largura w e meia-altura t garantidas na área livre. `clip` afasta o plano de corte sem comer o gramado.
   *  Com a área livre bem em pé (celular com o painel recolhido) o plano fecha até 26% na largura e olha um pouco mais para baixo: o
   *  assunto cresce e a sobra de altura vira gramado, não céu. */
  aim(q) {
    const r = this.rig, D = r.des, fx = q.x - q.px, fy = q.y - q.py, fz = q.z - q.pz, l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1, fr = r.free(), tl = smooth(0.9, 0.62, fr.w / fr.h), F = Math.min(fr.w / 2 / (q.w * (1 - 0.26 * tl)), fr.h / 2 / q.t) * l; if (fr.h > fr.w) q.y += lerp(0.1, -0.14, tl) * (fr.h - fr.w) / 2 * l / F; r.setOffset(); D.x = q.x; D.y = q.y; D.z = q.z + OZ; D.pitch = Math.asin(clamp(-fy / l, -1, 1)); D.yaw = Math.atan2(-fx, -fz); D.d = l; D.fov = clamp(2 * Math.atan(r.h / 2 / F) * 180 / Math.PI, 4, 84);
    const G = r.h / 2 / Math.tan(D.fov * Math.PI / 360), dn = D.pitch + Math.atan((r.h - fr.cy) / G), g = dn > 0.02 ? q.py / Math.sin(dn) * Math.cos(dn - D.pitch) * 0.92 : 1e3; D.near = clamp(Math.min(q.clip * l, g), 0.3, 60); this.guard(l, true);
  }
  shot(dt, s, first) { this.gdt = first ? 0 : dt; this.who = null; if (first) { this.gu = false; this.gp = this.go.x = this.go.z = 0; } if (first && !s.keep) { s.time = 0; s.k = null; } if (s.view) this.eye(this.tall(s, solveView(s, first ? 0 : dt, this.rig.free(), this.rig.h, this.calm, this.q1 || (this.q1 = {})))); else this.aim(resolve(s, first ? 0 : dt, this.q0, this.calm)); this.cut(); }
  /** Área livre bem em pé (celular com o painel recolhido): o plano `view` já resolvido se ajeita ao quadro alto, que não tem lugar para céu.
   *  Quando o conjunto que tem de caber (`see`) ocupa pouco da altura, a câmera sobe (até 3,2, no máximo a 6,5 do chão) o quanto precisa
   *  para o horizonte ficar no alto do quadro, ou para o conjunto encher mais (conjunto fundo: batedor, barreira e gol); a lente fecha
   *  enquanto o conjunto ainda cabe com as margens dele; e a sobra de altura vai para o gramado de baixo: o conjunto fica a 16% do alto.
   *  Plano fechado em alguém (ocupa mais de 62% da altura) fica como a cena pediu. Deitado, não mexe. */
  tall(s, q) {
    const r = this.rig, fr = r.free(), t = smooth(0.9, 0.62, fr.w / fr.h); if (t <= 0 || typeof s.see !== 'function') return q; const L = s.see(s.time, s); if (!L || !L.length) return q;
    const sn = Math.sin(q.yaw), c = Math.cos(q.yaw), B = this.tb || (this.tb = {}), m = s.m || [0.05, 0.05], G = r.h / 2 / Math.tan(q.fov * Math.PI / 360), tw = fr.w / 2 / G * (1 - 2 * m[0]), th = fr.h / 2 / G;
    // o conjunto visto da altura py com a inclinação dada: centro, alto e meia-altura na vertical, o zoom que ainda cabe e quanto da altura ocupa
    const box = (py, pitch) => {
      const sp = Math.sin(pitch), cp = Math.cos(pitch); let hx = 0, y0 = 9, y1 = -9; for (const p of L) { const X = p[0] - q.px, Y = p[1] - py, Z = p[2] - q.pz, f = Math.max(0.35, -sn * cp * X - sp * Y - c * cp * Z), u = Math.abs((c * X - sn * Z) / f), v = (-sn * sp * X + cp * Y - c * sp * Z) / f; if (u > hx) hx = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
      B.cy = (y0 + y1) / 2; B.y1 = y1; B.z = clamp(Math.min(tw / Math.max(1e-3, hx), th * 0.84 / Math.max(1e-3, (y1 - y0) / 2)), 1, 1.6); B.u = (y1 - y0) / 2 * B.z / th; return B;
    };
    // a inclinação que a altura py pede: conjunto centrado e, sobrando altura, encostado a 16% do alto do quadro
    const tilt = (py) => { let p = q.pitch; for (let i = 0; i < 2; i++) p -= Math.atan(box(py, p).cy); const b = box(py, p), cy = b.y1 - th / (1 + (b.z - 1) * t) * 0.68; return cy < 0 ? p - Math.atan(cy) : p; };
    const u1 = box(q.py, q.pitch).u, need = smooth(0.62, 0.42, u1), top = Math.min(q.py + 3.2, Math.max(q.py, 6.5)), want = 0.76 * Math.atan(th) * need; let py = q.py;
    if (need > 0 && top - q.py > 0.05) {
      // sobe até o horizonte ficar a 12% do alto do quadro (olhando 76% da meia-abertura para baixo)...
      let lo = q.py, hi = top; if (tilt(lo) < want) { if (tilt(hi) < want) lo = hi; else for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if (tilt(mid) < want) lo = mid; else hi = mid; } }
      // ...ou até 90% a mais, se subir enche mais o quadro
      const up = Math.min(q.py * (1 + 0.9 * smooth(0.78, 0.45, u1)), top), g = up - q.py > 0.05 ? smooth(0.01, 0.1, box(up, tilt(up)).u - u1) : 0; py = q.py + Math.max(lo - q.py, (up - q.py) * g) * t;
    }
    const pitch = q.pitch + (tilt(py) - q.pitch) * t, zt = 1 + (box(py, pitch).z - 1) * t;
    q.py = py; q.pitch = pitch; q.fov = clamp(2 * Math.atan(Math.tan(q.fov * Math.PI / 360) / zt) * 180 / Math.PI, 4, 88); return q;
  }
  /** Olho no gramado (planos `view`): posição, rumo e abertura já resolvidos. */
  eye(q) { const r = this.rig, D = r.des, d = 6, sp = Math.sin(q.pitch), cp = Math.cos(q.pitch); r.setOffset(); D.x = q.px - Math.sin(q.yaw) * cp * d; D.y = q.py - sp * d; D.z = q.pz - Math.cos(q.yaw) * cp * d + OZ; D.pitch = q.pitch; D.yaw = q.yaw; D.d = d; D.fov = q.fov; D.near = q.near; this.guard(8, false); }
  cut() { this.rig.snap(); }
  /**
   * Proteção de lente dos planos de dentro do campo (`aim` e `eye`): ninguém é desenhado por dentro. O plano de corte próximo nunca passa
   * pelo meio de um ator (jogador, juiz, bandeirinha, figurante). Quem ele só roçaria aparece inteiro (o plano recua para a frente dele);
   * quem ele cortaria fundo some inteiro: o plano sobe até passar por ele e, se isso comeria o gramado na borda de baixo ou o assunto do
   * plano, a lente avança ao longo do eixo e o deixa para trás. Lente dentro do corpo de alguém que não dá para esconder (o próprio
   * assunto veio para cima da câmera): ela vai para o ponto livre mais próximo, olhando para o mesmo lugar. No meio de um plano, desliza.
   * `l`: distância até o assunto; `keep`: o enquadramento do assunto se mantém quando a lente anda (em `eye` a abertura é a do plano).
   * No replay a gente vem de `this.who` (onde cada um estava naquele instante), não dos atores de agora.
   */
  guard(l, keep) {
    const r = this.rig, D = r.des, A = this.D.actors, fr = r.free(), who = this.who, n = who ? who.length >> 1 : A.count ?? A.a?.length ?? this.D.P.length, dt = this.gdt, go = this.go, p = this.gq;
    const at = (i) => { if (who) { p.x = who[i * 2]; p.z = who[i * 2 + 1]; return p.x < 500; } const g = A.get(i); if (!g || g.active === false) return false; p.x = g.x; p.z = g.z; return true; };
    let G = r.h / 2 / Math.tan(D.fov * Math.PI / 360), sy = Math.sin(D.yaw), cy = Math.cos(D.yaw), sp = Math.sin(D.pitch), cp = Math.cos(D.pitch) || 1e-3, ex = D.x + sy * cp * D.d, ez = D.z + cy * cp * D.d - OZ; const ey = D.y + sp * D.d - OY;
    const ground = () => { const dn = D.pitch + Math.atan((r.h - fr.cy) / G); return Math.max(D.near, Math.min(dn > 0.02 ? ey / Math.sin(dn) * Math.cos(dn - D.pitch) * 0.92 : 1e3, 0.72 * l)); };
    // lente dentro de alguém que o plano de corte não tem como esconder: ela vai para o ponto livre mais próximo, de preferência recuando do
    // assunto, e fica nele enquanto estiver livre (no meio de uma comemoração, sair de um corpo não pode ser entrar em outro)
    let ox = 0, oz = 0; if (ey < TALL) {
      const cap = ground(), on = Math.abs(go.x) + Math.abs(go.z) > 0.01, room = (x, z) => { let m = 9; for (let i = 0; i < n; i++) if (at(i)) m = Math.min(m, hyp(p.x - x, p.z - z)); return m; }; let stuck = false;
      for (let i = 0; i < n && !stuck; i++) { if (!at(i)) continue; const qx = p.x - ex, qz = p.z - ez; if (hyp(qx, qz) >= (on ? 0.75 : 0.4)) continue; const h = -(qx * sy + qz * cy) * cp; stuck = Math.max(h + ey * sp, h - (TALL - ey) * sp) + BODY + 0.04 > cap; }
      if (stuck && on && room(ex + this.gt.x, ez + this.gt.z) > 0.8) { ox = this.gt.x; oz = this.gt.z; }
      else if (stuck) { const back = Math.atan2(sy, cy); let bs = -9; for (const rad of [1.3, 1.9, 2.7]) for (let k = 0; k < 12; k++) { const q = back + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.524, x = clamp(ex + Math.sin(q) * rad, -GX - 1.1, GX + 1.1), z = clamp(ez + Math.cos(q) * rad, -BZ - 1, BZ + 1), c = room(x, z), v = Math.min(c, 1.5) - Math.ceil(k / 2) * 0.08 - rad * 0.15 - (c < 0.9 ? 2 : 0); if (v > bs) { bs = v; ox = x - ex; oz = z - ez; } } this.gt.x = ox; this.gt.z = oz; }
    }
    const kg = dt > 0 ? ease(ox || oz ? 10 : 3, dt) : 1; go.x += (ox - go.x) * kg; go.z += (oz - go.z) * kg;
    if (Math.abs(go.x) + Math.abs(go.z) > 0.01) { ex += go.x; ez += go.z; const fx = D.x - ex, fy = D.y - OY - ey, fz = D.z - OZ - ez, l1 = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; if (keep) { D.fov = clamp(2 * Math.atan(Math.tan(D.fov * Math.PI / 360) * D.d / l1) * 180 / Math.PI, 4, 84); G = r.h / 2 / Math.tan(D.fov * Math.PI / 360); } D.pitch = Math.asin(clamp(-fy / l1, -1, 1)); D.yaw = Math.atan2(-fx, -fz); D.d = l = l1; sy = Math.sin(D.yaw); cy = Math.cos(D.yaw); sp = Math.sin(D.pitch); cp = Math.cos(D.pitch) || 1e-3; }
    // quem o plano de corte pega pelo meio: ele sobe até não passar por dentro de ninguém, ou desce, o que mexer menos na cena
    const near0 = D.near, d0 = D.d, cap = ground(), tl = fr.cx / G, tr = (r.w - fr.cx) / G, tt = fr.cy / G, tb = (r.h - fr.cy) / G, f0 = -sy * cp, f2 = -cy * cp;
    const hit = (v) => { for (let i = 0; i < n; i++) { if (!at(i)) continue; const qx = p.x - ex, qz = p.z - ez, h = qx * f0 + qz * f2, a0 = h + ey * sp, a1 = h - (TALL - ey) * sp, lo = Math.min(a0, a1) - BODY, hi = Math.max(a0, a1) + BODY; if (!(v > lo && v < hi)) continue;
      const a = qx * cy - qz * sy, m0 = Math.max(a0, 0.05), m1 = Math.max(a1, 0.05), dm = Math.max(m0, m1), b0 = sp * h / cp - ey * cp, b1 = sp * h / cp + (TALL - ey) * cp; if (a < -tl * dm - BODY || a > tr * dm + BODY || (b0 < -tb * m0 - BODY && b1 < -tb * m1 - BODY) || (b0 > tt * m0 + BODY && b1 > tt * m1 + BODY)) continue;   // fora do quadro
      p.lo = lo; p.hi = hi; return true; } return false; };
    let up = near0, down = near0, k = 0; while (k++ < 8 && hit(up)) up = p.hi + 0.04; if (up === near0) this.gu = false; else { k = 0; while (k++ < 8 && down > 0.05 && hit(down)) down = p.lo - 0.04; }
    // de leve (o plano só roça a frente de um corpo): desce e ele aparece inteiro. Fundo: sobe e ele some; se subir comeria o gramado ou o
    // assunto, a lente avança o que falta (deslizando, no meio do plano); se nem assim (um bolo de gente), todos aparecem inteiros
    let need = 0, near = near0; if (up > near0) { const light = down >= 0.05 && near0 - down <= (this.gu ? 0.14 : 0.32); if (light) near = down; else if (up - cap + 0.05 <= 0.3 * l || down < 0.05) { near = up; need = clamp(up - cap + 0.05, 0, 0.3 * l); } else near = down; this.gu = near > near0; }
    this.gp = dt > 0 ? this.gp + (need - this.gp) * ease(need > this.gp ? 12 : 4, dt) : need; const push = this.gp < 0.01 ? 0 : this.gp; if (near === near0 && !push) return;
    if (push) { D.d = d0 - push; if (keep) D.fov = clamp(2 * Math.atan(Math.tan(D.fov * Math.PI / 360) * d0 / D.d) * 180 / Math.PI, 4, 84); }
    D.near = Math.max(0.05, near - push);
  }

  update(dt, replay) {
    const { D, rig } = this, B = D.ball, C = D.cam, kind = replay?.on ? 'replay' : C.kind === 'shot' && C.shot ? 'shot' : this.mode === 'tatica' ? 'tatica' : C.kind, changed = kind !== this.kind; this.t = changed ? 0 : this.t + dt; const from = this.kind; this.kind = kind;
    if (D.scene === 'goal') { this.gT = D.t; if (D.play) this.gSide = D.play.t; }
    if (kind === 'replay') return this.replay(dt, replay, changed); this.note(); if (kind === 'shot') { const first = changed || C.shot !== this.sh; this.sh = C.shot; return this.shot(dt, C.shot, first); } let hard = from === 'replay' || from === 'shot';
    if (kind === 'tatica') { this.tatica(hard); this.half0 = D.half; return; }
    if (kind === 'crowd') { const q = this.focus?.(C.side); if (q) { const n = [Math.sin(q.facing), Math.cos(q.facing)], w = clamp((q.width || 14) * 0.5, 7, 11), dd = 21, side = Math.abs(n[1]) > 0.7 && C.p ? clamp(C.p.x - q.x, -5, 5) : 0, qx = q.x + side, up = this.calm ? 0.5 : smooth(0, 3.4, this.t); this.look(qx + n[0] * dd, lerp(3, 5.4, up), q.z + n[1] * dd, qx, Math.max(3.4, (q.y || 2) + 2.2) + lerp(-0.7, 0.7, up), q.z, w * lerp(1.04, 0.96, up)); rig.rate = 3.2; if (changed) this.cut(); this.rig.des.x += Math.sin(this.t * 0.5) * 0.4; return; } } // grua: sobe devagar, dos jogadores para a arquibancada
    hard = hard || from === 'crowd'; const fr = rig.free(), a = fr.w / fr.h, L = Math.abs(a - this.L.a) > 0.004 ? layout(a, this.L) : this.L, live = kind === 'play' || kind === 'box' || kind === 'set', fresh = hard || !this.S || from === '' || from === 'tatica', V = this.V;
    this.vx += ((B.owner ? B.owner.vx : B.fl ? 0 : clamp(B.vx, -6, 6) * 0.6) - this.vx) * ease(1.8, dt); this.lt = fresh ? 9 : live && !this.was ? 0 : this.lt + dt; this.was = live; // quem conduz puxa a câmera; passe tem destino (B.fl), não precisa de embalo
    // cada modo escreve a vista desejada em V e diz com que pressa chegar: posição, abertura e ângulos
    let rp, rs, ra; if (live) { this.live(dt, fr, L, fresh); rp = rs = ra = lerp(2.4, 12, smooth(0, 1.4, this.lt)); } else { rp = this.staged(dt, kind, fr, L); rs = 1.8; ra = 2; }
    const S = this.S || (this.S = { ...V, ls: Math.log(V.s) }), kp = fresh ? 1 : ease(rp, dt), ks = fresh ? 1 : ease(rs, dt), ka = fresh ? 1 : ease(ra, dt);
    S.x += (V.x - S.x) * kp; S.z += (V.z - S.z) * kp; S.y += (V.y - S.y) * kp; S.ls += (Math.log(V.s) - S.ls) * ks; S.pitch += (V.pitch - S.pitch) * ka; S.yaw += (V.yaw - S.yaw) * ka; S.d += (V.d - S.d) * ka;
    if (live && !fresh) { const o = this.o, x = S.x, z = S.z; S.s = Math.exp(S.ls); o.w = fr.w; o.h = fr.h; o.mx = fr.w * 0.04; o.mt = fr.h * 0.05; o.mb = fr.h * 0.04; keepIn(S, B.x, Math.min(B.y, 3), B.z, o); const q = hyp(S.x - x, S.z - z), cap = 30 * dt; if (q > cap) { S.x = x + (S.x - x) * cap / q; S.z = z + (S.z - z) * cap / q; } } // bola rápida demais para a mola: o quadro vai junto, com teto de velocidade
    // volta ao jogo vindo de longe: aérea do estádio na volta do intervalo; por cima da torcida de quem marcou, depois do gol
    if (from === '') this.half0 = D.half; if (hard) this.io = this.arrive(fr, L); this.half0 = D.half;
    if (this.io) { const I = this.io, A = I.A, O = this.SO, u = Math.min(1, (I.t += dt) / I.T), e = u * u * u * (u * (6 * u - 15) + 10); if (u >= 1) this.io = null;
      O.x = lerp(A.x, S.x, e); O.z = lerp(A.z, S.z, e); O.y = lerp(A.y, S.y, e); O.yaw = lerp(A.yaw, S.yaw, e); O.pitch = lerp(A.pitch, S.pitch, e); O.d = lerp(A.d, S.d, e); O.ls = lerp(Math.log(A.s), S.ls, e); this.frame(O); rig.rate = 14; }
    else { this.frame(S); rig.rate = live ? 8 : 4.2; }
    if (hard) this.cut();
  }
  /** Câmera tática: o gramado inteiro, quase de cima. Com a área livre em pé o campo fica em pé, com o time do jogador atacando para cima,
   *  como a prancheta da aba Tática (os jogadores ficam até 50% maiores do que deitado); com ela deitada, de lado, como a transmissão. */
  tatica(hard) {
    const r = this.rig, fr = r.free(), a = fr.w / fr.h; this.up = a < (this.up ? 1.15 : 1);   // com folga, para não virar no limiar
    if (this.up) this.orbit(0, 0, 0, BZ + 1.2, GX + 1.6, 1.3, -this.D.dir(this.D.cuts?.M?.my ?? 0) * Math.PI / 2, 60); else this.orbit(0, 0, 0.4, GX + 1.6, BZ + 1.2, 1.18, 0, 60);
    r.rate = 3; if (hard) this.cut();
  }
  /** A volta ao jogo merece uma chegada? Devolve de onde a câmera parte (ela desce até o enquadramento normal) ou null. Não há chegada com
   *  movimento reduzido, em 4× nem no fim do jogo; a de depois do gol, só em 1×. As alturas sobem com o porte do estádio (o de 100 mil é mais alto e tem cobertura). */
  arrive(fr, L) {
    const D = this.D, lv = this.site, pace = this.pace; if (this.calm || pace > 2 || D.over) return null; const A = view();
    if (this.half0 !== null && D.half !== this.half0) { A.z = -1; A.yaw = 0.5; A.pitch = lv > 5 ? 0.8 : 0.62; A.d = 84 + lv * 3 + (lv > 5 ? 10 : 0); A.s = Math.min(fr.w / 62, fr.h / (48 * Math.sin(A.pitch) + 14)); return { A, t: 0, T: 3.6 * (1 + (pace - 1) * 0.6) }; } // o estádio inteiro, do alto e de quina; em 2× dura o mesmo
    if (pace === 1 && D.restart?.type === 'kickoff' && D.t - this.gT < 2.5) { const q = this.focus?.(this.gSide), end = q && Math.abs(q.x) > 14; A.x = q ? clamp(q.x * 0.35, -6, 6) : 0; A.z = q ? clamp(q.z * 0.3, -4, 2) : -2; A.yaw = end ? -Math.sign(q.x) * 0.42 : this.gSide ? -0.2 : 0.2; A.pitch = 0.5; A.d = 60 + lv * 1.5; A.s = fr.w / lerp(24, 36, L.wide); return { A, t: 0, T: 2.1 }; }
    return null;
  }
  /** Entrega a vista ao rig. O foco da lente sai da escala no alvo; se a lente fosse abrir demais (tela pequena), a câmera recua e a escala fica. */
  frame(S) { const r = this.rig, D = r.des, s = Math.exp(S.ls), d = Math.max(S.d, r.h * 0.72 / s); r.setOffset(); D.x = S.x; D.y = S.y + OY; D.z = S.z + OZ; D.pitch = S.pitch; D.yaw = S.yaw; D.d = d; D.fov = clamp(2 * Math.atan(r.h / 2 / (s * d)) * 180 / Math.PI, 6, 74); D.near = 0; }

  /** Bola rolando: nível 1, e nível 2 por cima dele quando o ataque vira lance importante (a regra está em tv-frame.js, `importance`). */
  live(dt, fr, L, fresh) {
    const { D, f, fz, V, V1, V2, rule, bs, rc, o, calm } = this, B = D.ball, K = this.kind === 'play' ? D.restart : null;
    // ---- nível 1: alto e aberto. Segue a bola com antecipação para o lado do ataque, zona morta (passe curto não mexe a câmera) e mola amortecida
    if (D.poss !== this.pp) { this.pp = D.poss; this.pt = 0; } else this.pt += dt; const want = D.poss >= 0 && !K ? D.dir(D.poss) * (fresh ? 1 : smooth(1.8, 4.2, this.pt)) : 0; this.dir = fresh ? want : this.dir + (want - this.dir) * ease(want * this.dir > 0 && Math.abs(want) > Math.abs(this.dir) ? 1.6 : 1.1, dt); // só posse firme adianta o quadro (dividida no meio não balança); perdida a bola, o quadro volta ao centro devagar
    // contra-ataque nascendo: bola recuperada há pouco e já indo para a frente, ainda longe do gol. O quadro abre e adianta, para mostrar o espaço
    const fw = D.poss >= 0 && !K ? D.dir(D.poss) : 0, go = fw && this.pt < 5 && B.x * fw < 5 && (B.owner ? B.owner.vx : B.fl ? (B.fl.x - B.x) * 0.8 : B.vx) * fw > 4; this.ca = fresh ? 0 : this.ca + ((go ? 1 : 0) - this.ca) * ease(go ? 2.2 : 0.9, dt);
    const W = L.W1 * (K ? 1.16 : 1 + 0.13 * this.ca); this.w1 = fresh ? W : this.w1 + (W - this.w1) * ease(1.8, dt); const w1 = this.w1;
    // alvo: a bola mais 0,9 s do embalo de quem a conduz (paga o atraso da mola e do rig e ainda sobra frente) e um passo para o lado do ataque
    let ax, az; if (K) { ax = lerp(B.x, K.x, 0.6); az = lerp(B.z, K.z, 0.5); } else { ax = B.x + lerp(this.vx, B.owner ? clamp(B.owner.vx, -7, 7) : this.vx, this.ca) * 0.9 + this.dir * w1 * 0.115 + fw * w1 * 0.12 * this.ca; az = B.z; if (B.fl) { const far = smooth(5, 14, hyp(B.fl.x - B.x, B.fl.z - B.z)); ax = lerp(ax, B.fl.x, 0.3 + 0.25 * far); az = lerp(az, B.fl.z, 0.3); } }
    V1.s = fr.w / w1; V1.pitch = L.pitch1; V1.d = L.d1; const lim = Math.max(0, GX + L.past - w1 / 2); ax = clamp(ax, -lim, lim);
    // zona morta: 8,5% da largura para cada lado (uma troca de passes curtos cabe dentro); no contra-ataque ela encolhe e a câmera vai junto
    const dz = K ? 0.3 : w1 * 0.085 * (1 - 0.8 * this.ca);
    if (fresh) { f.x = ax; f.v = 0; } else { f.x = clamp(f.x, -lim - 1, lim + 1); spring(f, Math.abs(ax - f.x) > dz ? ax - Math.sign(ax - f.x) * dz : f.x, K ? 2.2 : 3.2 + 1.3 * this.ca, dt); }
    // profundidade: o quadro encosta na lateral de cá e não passa das placas de lá; se o gramado inteiro não cabe na altura, acompanha a bola
    reach(V1, fr.h, rc); const hi = BZ + 1.1 - rc.near, lo = Math.min(hi, rc.far - BZ - 2.6); az = clamp(az * 0.5, lo, hi);
    if (fresh) { fz.x = az; fz.v = 0; } else spring(fz, Math.abs(az - fz.x) > 0.5 ? az - Math.sign(az - fz.x) * 0.5 : fz.x, 2.6, dt);
    f.z = fz.x; f.h = w1 / 2; V1.x = f.x; V1.z = fz.x; V1.yaw = calm ? 0 : -L.pan1 * clamp(f.x / 9, -1, 1);
    // ---- nível 2: a mesma câmera aproxima, baixa e gira para o gol. Em 2× e 4× gira e baixa menos; com movimento reduzido só aproxima, devagar.
    // Sai devagar (a jogada morreu) ou mais depressa, quando a defesa retoma a bola e sai correndo: o quadro abre para o contra-ataque
    const to = importance(D, this.kind, rule, dt, this.m.x), m0 = this.m.x; if (fresh) { this.m.x = to; this.m.v = 0; } else spring(this.m, to, calm ? 1.2 : to > m0 ? (rule.why === 'shot' ? 4.5 : 3) : 2 + 1.5 * this.ca, dt); const m = clamp(this.m.x, 0, 1);
    const bx = B.fl && !B.fl.back ? lerp(B.x, B.fl.x, 0.25) : B.x, bz = B.fl && !B.fl.back ? lerp(B.z, B.fl.z, 0.25) : B.z, kb = fresh ? 1 : ease(5, dt); bs.x += (bx - bs.x) * kb; bs.z += (bz - bs.z) * kb;
    if (m > 0.002 || to > 0) {
      const g = rule.g, amp = calm ? 0 : AMP[this.pace] ?? 1, zz = calm ? 0.6 : 0.5 + 0.5 * amp, s1 = fr.w / L.W1, set = this.kind === 'set' || rule.why === 'corner';
      V2.yaw = lerp(V1.yaw, -g * L.yaw2, amp); V2.pitch = lerp(L.pitch1, L.pitch2, amp); V2.d = lerp(L.d1, L.d2, amp); if (!this.near2 || fresh) { V2.x = g * 12.6; V2.z = 0; V2.s = s1 * L.zoom0; } this.near2 = true;
      // cabe o gol, a grande área, a meia-lua e a bola com folga; na largura, a sobra vai para o lado de onde vem a jogada e o gol encosta na borda; na altura, fica no meio
      const pad = set ? 2.4 : 1.6, n = boxPoints(this.P, g, bs.x, bs.z, pad, set ? 2 : 3, L.near2); o.w = fr.w; o.h = fr.h; o.mx = fr.w * 0.045; o.mt = fr.h * L.top2; o.mb = fr.h * 0.07; o.ax = g; o.ay = 0;
      o.smin = s1 * lerp(1, L.zoom0, zz); o.smax = Math.max(o.smin, Math.min(s1 * lerp(1, L.zoom1, zz), 0.25 * fr.h / (1.9 * Math.cos(V2.pitch)))); const room = fit(V2, this.P, n, o);
      if (room < 0.995) { const E = this.VE, x = V2.x, z = V2.z; o.smin = o.smax = V2.s; fit(V2, this.P, boxPoints(this.P, g, bs.x, bs.z, pad, 0, L.near2, false), o); const t = smooth(0.8, 0.995, room); E.x = V2.x; E.z = V2.z; V2.x = lerp(E.x, x, t); V2.z = lerp(E.z, z, t); } // não coube (faixa baixa, bola longe da área): ficam o gol e a bola
      o.mx = fr.w * 0.08; o.mt = fr.h * 0.1; keepIn(V2, bs.x, 0, bs.z, o); keepIn(V2, bs.x, 2.1, bs.z, o);                       // se não coube tudo, quem fica é a bola
      V.x = lerp(V1.x, V2.x, m); V.z = lerp(V1.z, V2.z, m); V.yaw = lerp(V1.yaw, V2.yaw, m); V.pitch = lerp(V1.pitch, V2.pitch, m); V.d = lerp(V1.d, V2.d, m); V.s = Math.exp(lerp(Math.log(V1.s), Math.log(V2.s), m));
    } else { this.near2 = false; V.x = V1.x; V.z = V1.z; V.yaw = V1.yaw; V.pitch = V1.pitch; V.d = V1.d; V.s = V1.s; }
    // respiração de câmera na mão nos momentos de tensão (só no nível 2): um quarto de grau, devagar. Encolhe em 2× e 4×; some com movimento reduzido
    if (!calm && m > 0.01) { const a = 0.0042 * m * (AMP[this.pace] ?? 1) * (rule.why === 'shot' || this.kind === 'set' ? 1.3 : 1), t = this.bt += dt / (1 + (this.pace - 1) * 0.6); V.yaw += a * (0.6 * Math.sin(t * 0.83) + 0.4 * Math.sin(t * 1.93 + 1.3)); V.pitch += a * 0.7 * (0.6 * Math.sin(t * 1.07 + 0.6) + 0.4 * Math.sin(t * 2.41)); }
    V.y = 0.3; o.w = fr.w; o.h = fr.h; o.mx = fr.w * 0.08; o.mt = fr.h * 0.12; o.mb = fr.h * 0.09; const px = clamp(B.x + B.vx * 0.2, -GX - 1, GX + 1), pz = clamp(B.z + B.vz * 0.2, -BZ - 1, BZ + 1); keepIn(V, px, 0, pz, o); keepIn(V, B.x, Math.min(B.y, 3), B.z, o); keepIn(V, B.x, 2.1, B.z, o); // a bola (e onde ela estará em 0,2 s) e quem a leva ficam na área livre
  }
  /** Momentos parados: cartão, comemoração de cima, times perfilados e plano aberto. Devolve a pressa da posição. */
  staged(dt, kind, fr, L) {
    const { D, V, rc, calm } = this, B = D.ball, C = D.cam, by = (tall, wide) => lerp(tall, wide, smooth(0.95, 1.6, L.a)), low = (v) => (v > 2.5 ? 0.66 : 0.46); let x = B.x, z = B.z * 0.45, hw = by(7.1, 11.5), hd = 6.4, pitch = by(0.72, 0.66), rate = 2.6, y = 0.3, d = L.d1, yaw = null, free = false;
    if (kind === 'card') { x = C.p ? C.p.x : C.x; z = C.p ? C.p.z * 0.9 : C.z * 0.9; hw = by(4.4, 7); hd = 3.6; pitch = low(z); }
    else if (kind === 'celebrate' && C.p) { x = C.p.x + C.p.vx * 0.5; z = (C.p.z + C.p.vz * 0.4) * 0.95; hw = by(4.8, 7.4); hd = 3.8; pitch = low(z); rate = 3.4; }
    else if (kind === 'lineup') { x = 0; z = -0.4; hw = by(8.5, 12.5); hd = 4.6; pitch = 0.42; rate = 1.6; y = 0.8; }
    // planos gerais para as cenas de dia de jogo (aquecimento, entrada, cerimônia, volta olímpica): quem dirige a cena pede por `cam.kind`
    else if (kind === 'aerial') { const lv = this.site, s = C.side ? -1 : 1; x = 0; z = -1; yaw = s * (0.56 - (calm ? 0 : Math.min(this.t, 12) * 0.022)); pitch = lv > 5 ? 0.8 : 0.62; d = 84 + lv * 3 + (lv > 5 ? 10 : 0); hw = 31; hd = 5; free = true; rate = 1.2; } // o estádio inteiro, do alto e de quina, girando devagar
    else if (kind === 'stage') { x = C.x || 0; z = C.z || 0; hw = by(5.6, 9); hd = 4.4; pitch = 0.44; y = 0.8; rate = 1.4; free = true; }      // cerimônia: palco ou roda em (cam.x, cam.z), de frente e baixo
    else if (kind === 'follow' && C.p) { x = C.p.x + (C.p.vx || 0) * 0.6; z = (C.p.z + (C.p.vz || 0) * 0.5) * 0.9; hw = by(6.2, 9.6); hd = 5; pitch = 0.56; rate = 2.2; free = true; } // volta olímpica, aquecimento: acompanha `cam.p` de longe
    else if (kind === 'half') { x = Math.sign(C.x || 1) * 8.2; z = 0; hw = by(8.6, 10.8); hd = 6.6; }                                       // meio campo do lado de `cam.x`
    else if (kind === 'wide' || D.restart) { x = B.x * 0.5; hw = by(9.4, 13.5); hd = 7.4; }
    const lim = free ? GX + 4 : Math.max(0, GX + 2.2 - hw * 0.86); V.x = clamp(x, -lim, lim); V.y = y; V.pitch = pitch; V.d = d; V.yaw = yaw !== null ? yaw : calm ? 0 : -L.pan1 * clamp(V.x / 9, -1, 1); V.s = Math.min(fr.w / 2 / hw, fr.h / 2 / (Math.min(hd, 5) * Math.sin(pitch)));
    reach(V, fr.h, rc); V.z = free ? z : Math.min(z, BZ + 0.9 - rc.near); importance(D, kind, this.rule, dt, this.m.x); spring(this.m, 0, 2.3, dt); this.near2 = false; this.f.x = V.x; this.f.v = 0; this.fz.x = V.z; this.fz.v = 0; this.f.z = V.z; this.f.h = hw; return rate;
  }

  /** Guarda onde cada um estava nos últimos segundos: o replay usa para achar o ângulo em que ninguém tapa a lente. */
  note() { const D = this.D, t = D.t; if (t < this.rt) { this.ring.fill(-1); this.rt = -9; } if (t - this.rt < 0.1) return; this.rt = t; const A = this.ring, o = (this.ri++ % NR) * NS; A[o] = t; for (let i = 0; i < NP; i++) { const p = D.P[i]; A[o + 1 + i * 2] = p.out && !p.leaving ? 1e3 : p.x; A[o + 2 + i * 2] = p.z; } }
  /** Onde cada um estava no instante t (x, z em sequência; 1000 = fora de campo): da memória, ou de agora se ela não cobre esse instante. */
  people(t) { const A = this.ring; let best = -1, bd = 0.35; for (let k = 0; k < NR; k++) { const q = A[k * NS]; if (q >= 0 && Math.abs(q - t) < bd) { bd = Math.abs(q - t); best = k; } } return best < 0 ? this.D.P.slice(0, NP).flatMap((p) => [p.out && !p.leaving ? 1e3 : p.x, p.z]) : A.subarray(best * NS + 1, best * NS + NS); }
  /** Amostras do trecho do replay: a bola de R.L e a gente de cada instante. */
  samples(R, n = 12) { const L = R.L, S = []; let j = 0; for (let i = 0; i < n; i++) { const t = lerp(L[0].t, R.end, i / (n - 1)); while (j < L.length - 1 && L[j + 1].t <= t) j++; S.push({ x: L[j].x, y: L[j].y, z: L[j].z, after: t > R.k, P: this.people(t) }); } return S; }
  /** Gol que pesa: clássico ou decisão, gol que deixa o placar apertado dos 75 em diante, ou qualquer gol dos 88 em diante. */
  big() { const ev = this.D.play?.ev, st = this.D.cuts?.M?.state?.match?.stakes, q = ev?.score, min = ev?.minute || 0; return !!ev && (!!st?.derby || !!st?.decisive || min >= 88 || (min >= 75 && !!q && Math.abs(q[0] - q[1]) <= 1)); }
  /** A arquibancada de trás do gol do lado d, pelo que a torcida informa às cenas (`stage` dos ganchos da partida): onde fica a primeira fila,
   *  a altura da última e as faixas em z com bandeira e bateria (setor da organizada, canto visitante). Sem torcida ou sem ganchos, null. */
  stand(d) {
    const M = this.D.cuts?.M; if (!M?.stage) return null; let b = null; const secs = [];
    try { b = M.stage('behind', { goal: d }); for (const side of ['home', 'away']) { const q = M.stage('front', { side }); if (q && !q.empty && q.x * d > GX) secs.push([q.z - (q.width || 9) / 2, q.z + (q.width || 9) / 2]); } } catch (e) { return null; }
    return b ? { x: Math.abs(b.x), top: b.top || 0, secs } : null;
  }
  /** Ângulos de replay: atrás do gol (alta e recuada), beira do campo (cinejornal) e rasteira perto da linha de fundo. O ângulo é sorteado;
   *  o ponto da câmera é o que deixa a lente livre de trave, rede, gente e bandeira no trecho inteiro (tv-replay.js). O olhar não passa da linha do gol.
   *  Em gol que pesa o replay encadeia dois ângulos: no instante do chute corta para o segundo (mesma duração, um corte só). */
  replay(dt, R, start) {
    const B = R.ball; if (start || this.rl !== R.L || !this.rp) { const d = Math.sign(this.D.goalX || B.x || 1), n = Math.floor(this.D.rand() * 3), s = R.L[0].z > 0 ? 1 : -1; const S = this.samples(R), late = S.filter((q) => q.after); const st = this.stand(d), fr = this.rig.free(), a = fr.w / fr.h, below = (this.rig.h - fr.cy) / (fr.h / 2); this.rl = R.L; this.rp = pick(d, s, S, n, st, a, below); this.rp2 = this.big() && late.length > 2 ? pick(d, s, late, n ? 0 : 2, st, a, below) : null; if (this.rp2 && this.rp2.n === this.rp.n) this.rp2 = null; this.q = { x: B.x, y: 0.9, z: B.z }; this.d = d; start = true; }
    if (this.rp2 && R.t > R.k - 0.12) { this.rp = this.rp2; this.rp2 = null; this.q.x = B.x; this.q.z = B.z; start = true; }   // gol que pesa: no chute, corta para o segundo ângulo
    const q = this.q, p = this.rp, d = this.d, k = start ? 1 : ease(5, dt), after = R.t > R.k, tx = d * Math.min(d * lerp(B.x, after ? d * GX : B.x, 0.35), p.stop), l = hyp(B.x - p.x, B.z - p.z); q.x += (tx - q.x) * k; q.y += (Math.max(0.9, B.y * 0.7) - q.y) * k; q.z += (B.z * 0.9 - q.z) * k;
    const Q = this.q0; Q.px = p.x; Q.py = p.y; Q.pz = p.z; Q.x = q.x; Q.y = q.y; Q.z = q.z; Q.w = Math.max(p.w * 0.78, l * p.far); Q.t = Q.w * 0.75; Q.clip = p.clip; this.gdt = start ? 0 : dt; this.who = this.people(R.t); if (start) { this.gu = false; this.gp = this.go.x = this.go.z = 0; } this.aim(Q); this.who = null; this.cut();
  }
}
