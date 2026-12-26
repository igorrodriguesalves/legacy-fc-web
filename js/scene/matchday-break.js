// Dia de jogo, o gramado sem jogo (docs/DIA-DE-JOGO.md). Liga sozinho quando a partida está no intervalo ou acabou e nenhuma cena está passando, e
// desliga sozinho quando o jogo ou uma cena recomeça. Vale também com a folha "Intervalo" aberta, que congela a partida: foi por isso que os times
// ficavam parados no campo. No intervalo: ninguém em campo, irrigadores ligados (níveis 2 a 6, sem chuva), dois ou três reservas aquecendo na beira,
// o gandula sentado na bola e a câmera alternando dois planos calmos. No fim: os últimos somem pela boca do túnel.
// Quem chama é match.js: tick(dt) no alto e no meio de update(), stop() ao sair da partida. A saída e a volta filmadas são de matchday-walk.js.
import { AS2, SPARE, FAN, COACH, COACH2 } from './director/const.js';
import { view, shot } from './director/shots.js';
import { rule } from './matchday-rule.js';
import { mouth, clear, wake, drift, back, CAST } from './matchday-walk.js';
import { SCENES } from './cutscenes.js';

if (!SCENES.return) SCENES.return = back;            // volta do intervalo: cena própria, com legenda e toque que pula
/** Aquecimento, volta olímpica e cerimônias (matchday.js): false desliga tudo de uma vez e ficam as cenas da casa, a saída e o intervalo. */
const RITUAL = true;
const PI = Math.PI, SUBS = [SPARE, SPARE + 1, SPARE + 2], MOVES = ['sh-warm-arms', 'jacks', 'sh-warm-gate', 'knees-high'];

export class Recess {
  /** m: a partida (Match). time: relógio dos shaders da cena. */
  constructor(m, time) { this.m = m; this.time = time; this.on = null; this.wait = 0; this.t = 0; this.crew = []; this.water = null; this.job = null; this.art = null;
    if (RITUAL) import('./matchday.js').then((M) => { if (!this.dead) this.art = M.mount(m); }).catch((e) => console.warn('Dia de jogo só com o intervalo:', e?.message || e)); }

  /** Uma vez no começo e uma vez no meio de cada quadro (dt = 0 na segunda). Devolve true enquanto o gramado está em recesso. */
  tick(dt) {
    const { m } = this, D = m.D; if (dt > 0 && this.art && !m.frozen) this.art.update(dt * D.slow); const busy = m.cs || m.cur || null; if (this.on && (busy || D.over !== this.on)) this.end();
    if (busy !== this.job) { this.job = busy; if (busy && D.dayAt) wake(D, !!D.over); }      // entrevista ou coletiva depois da saída: quem já tinha descido volta para a cena
    if (busy || !D.over) { this.wait = 0; return false; }
    if (!this.on) { this.wait += dt; if (D.over === 'halftime' || this.wait > 0.2 || !m.doneEv || D.dayLeft) this.begin(D.over); else return false; }   // no fim do jogo a cena de encerramento entra logo depois do apito
    this.keep(); if (this.on === 'halftime' && dt > 0) this.live(dt); return true;
  }
  begin(kind) {
    const { m } = this, D = m.D; this.on = kind; this.t = 0; D.noChase = true;
    if (kind === 'halftime') { clear(D); this.warm(); this.sprinkle(true); this.cut(0); this.say(true); return; }
    if (D.dayParty) return;                          // título ou acesso: o time fica no gramado, em festa
    if (!m.doneEv || (D.dayLeft && !D.dayAt)) clear(D);   // partida reaberta já encerrada, ou entrevista depois da saída: ninguém em campo
    else if (!D.dayAt) drift(D, m.tunnel, m.my, this.won());
    D.dayLeft = true; if (this.won() && !m.my) D.emit('day', { what: 'horns', on: true, near: 0.5 });      // buzinaço de quem ganhou em casa; o som some sozinho em 60 s
  }
  won() { const s = this.m.state?.match?.score || [0, 0]; return s[this.m.my] > s[1 - this.m.my]; }
  end() { const { m } = this, D = m.D, was = this.on; this.on = null; this.off(); this.sprinkle(false); if (was === 'halftime') { if (D.cam.shot?.recess) { D.cam.kind = 'play'; D.cam.shot = null; } this.say(false); wake(D, !!D.over); } else if (D.dayAt) wake(D, !!D.over); }
  stop() { const { D } = this.m; this.art?.stop(); if (this.on) this.end(); D.dayAt = null; D.dayParty = D.dayLeft = false; this.job = null; this.wait = 0; }
  dispose() { this.stop(); this.dead = true; this.art?.dispose(); this.art = null; if (this.water) { this.water.removeFromParent(); this.water.geometry.dispose(); this.water.material.dispose(); this.water = null; } }
  say(on) { this.said = this.t; this.m.D.emit('day', on ? { what: 'break', on: true, near: 0.7 } : { what: 'break', on: false }); }

  /** Troca feita na folha do intervalo, por exemplo, põe gente nova em campo: ela também espera no vestiário. */
  keep() { if (this.on !== 'halftime') return; const { m } = this, D = m.D, A = m.actors; for (const i of CAST) if (!D.P[i].out && A.get(i).active) A.setActive(i, false); for (const i of SUBS) { const p = D.P[i]; if (!p.out && !this.crew.includes(p)) this.bench(p); } }
  bench(p) { p.out = true; p.leaving = false; p.exit = null; p.task = null; this.m.actors.setActive(p.i, false); }

  // ---------- Quem fica no gramado durante o intervalo ----------
  /** Beira do lado dos bancos, na metade oposta à do túnel: { x, z } do aquecimento e o lado. */
  spot() { const U = rule(), K = mouth(this.m.tunnel, U), s = K.x > 0 ? -1 : 1; return { U, K, s, x: U.warm ? U.warm.x : U.gx * 0.58, z: U.warm ? -U.warm.z : -U.bz - 0.75 }; }
  warm() {
    const { m } = this, D = m.D, { s, x, z } = this.at = this.spot(); this.crew = []; for (const i of SUBS) if (!D.P[i].out) this.bench(D.P[i]);
    const add = (i, role, px, pz, f) => { const p = D.P[i]; if (!p.out) return null; m.staff(i, role, m.my); m.actors.setProp?.(i, 'none'); p.out = false; p.leaving = false; p.exit = null; p.lock = 0; D.place(p, px, pz, f); p.tx = px; p.tz = pz; p.ts = 0; D.stance(p, 'play', {}); m.actors.setActive(i, true); p.dayNext = 0; p.dayK = this.crew.length; this.crew.push(p); return p; };
    const n = m.level < 1 ? 2 : 3; for (let k = 0; k < n; k++) { const p = add(SUBS[k], 'sub', s * (x + [0.7, -0.75, -2.6][k]), z + [0, 0.15, 0.35][k], [0, 0.25, s * PI / 2][k]); if (p) p.day = k === 2 ? 'run' : 'still'; }
    const g = add(FAN, 'gandula', s * (x - 4.4), z + 0.25, s * 0.35), B = D.ball; if (g) { g.day = 'sit'; D.stance(g, 'sh-boy-sit', { fade: 0.01 }); m.actors.settle?.(g.i); }
    B.owner = null; B.put(s * (x - 4.4), z + 0.25); B.dead = true; B.isOut = false;
  }
  off() { const { m } = this, D = m.D; for (const p of this.crew) { p.out = true; p.leaving = false; p.task = null; p.lock = 0; p.day = null; D.stance(p, 'play', {}); m.actors.setProp?.(p.i, 'none'); m.actors.setActive(p.i, false); } if (this.crew.length) D.ball.put(0, 0); this.crew = []; }
  live(dt) {
    const { m, at } = this, D = m.D, U = at.U; this.t += dt; if (this.t - this.said > 40) this.say(true);      // o som do lugar some em 60 s se ninguém repetir
    for (const p of this.crew) {
      if (p.day === 'sit') { D.task(p, p.x, p.z, 0, { stop: 9 }); continue; } if (this.t < p.dayNext) continue;
      if (p.day === 'run') { const e = p.dayFar = !p.dayFar; D.stance(p, 'play'); D.task(p, at.s * (at.x + (e ? 4.6 : -2.6)), at.z + 0.35, U.V.jog * 0.9, { stop: 0.2, free: true }); p.dayNext = this.t + 7.2 / (U.V.jog * 0.9) + (e ? 0.5 : 2.2); }
      else { D.task(p, p.x, p.z, 0, { stop: 9 }); D.stance(p, MOVES[(Math.floor(this.t / 6) + p.dayK) % MOVES.length], {}); p.dayNext = this.t + 5.5 + p.dayK * 1.3; }
    }
    if (this.t - this.cutAt > (this.plan ? 8 : 11) && !m.reduced) this.cut(1 - this.plan);
  }
  /** Os irrigadores do estádio (stadium-light.js), na medida do campo: o jato cresce com o gramado. Sem eles, o intervalo segue seco. */
  sprinkle(on) {
    const { m } = this, wet = (m.actors.art?.wet || 0) > 0.25; this.wets = on && m.level >= 2 && !m.reduced && !wet; if (this.water) this.water.visible = this.wets; if (!this.wets || this.water || this.asked) return;
    this.asked = true; import('./stadium-light.js').then((L) => {
      const w = this.dead ? null : L.sprinklers?.(this.time); if (!w) return; const a = w.geometry.attributes.position; let x = 0; for (let i = 0; i < a.count; i += 7) x = Math.max(x, Math.abs(a.getX(i)));
      const k = rule().gx * 0.6 / (x || 10); w.name = 'irrigacao-do-intervalo'; w.scale.set(k, Math.min(k, 2.2), k); w.visible = this.wets; m.group.add(w); this.water = w;
    }).catch((e) => console.warn('Intervalo sem irrigação:', e?.message || e));
  }

  // ---------- Câmera ----------
  /** 0: o gramado vazio, do alto. 1: a beira do campo, com quem aquece e o gandula. Deriva de vaivém: o intervalo dura o que o jogador quiser. */
  cut(n) {
    const { m } = this, D = m.D, { U, s, x, z } = this.at; this.plan = n; this.cutAt = this.t; let q;
    if (!n) { // em tela alta cabe meio campo: o lado de quem aquece, com dois irrigadores inteiros no quadro
      const f = m.rig?.free?.(), half = f && f.w / f.h < 1.25, x0 = half ? -s * U.gx * 0.02 : -U.gx * 0.66, x1 = half ? s * U.gx * 0.98 : U.gx * 0.66, see = [[x0, 0, -U.bz], [x1, 0, -U.bz], [(x0 + x1) / 2, 0, U.bz * 0.62], [(x0 + x1) / 2, 2.4, -U.bz - 1.5]], h = Math.max(12.8, U.gx * 0.62), mx = (x0 + x1) / 2;
      q = view('intervalo', { eye: (T) => [mx - s * U.gx * 0.2 + Math.sin(T * 0.12) * U.gx * 0.05, h, U.bz + h * 0.92], see: () => see, m: [0.02, 0.04], fov: [14, 62], lag: 99, sway: 0.15, near: 0.5 });
    } else { const c = { x: s * (x - 1.9), z: z + 0.3 }; q = shot('aquecimento', { at: c, from: { az: -s * 0.98, d: 10.5, h: 1.7 }, w: 3.5, t: 1.9, y: 1.0, clip: 0.15, free: true, sway: 0.3 }); }
    q.recess = true; D.cam.kind = 'shot'; D.cam.shot = q; D.cam.p = null;
  }
}
/** Cria o recesso da partida. */
export const createRecess = (match, time) => new Recess(match, time);
