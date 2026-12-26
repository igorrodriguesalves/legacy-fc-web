// Dia de jogo, a parte desenhada (docs/DIA-DE-JOGO.md): palco da cerimônia, papel picado e a bola de treino do aquecimento, mais a instalação dos
// roteiros de matchday-scenes.js por cima das cenas da casa. Opcional: matchday-break.js o carrega; se falhar, a partida fica com as cenas de sempre.
import * as THREE from './three.js';
import { SCENES } from './cutscenes.js';
import { RITES } from './cutscenes-party.js';
import { installDay } from './matchday-scenes.js';
import { CAMPO } from './scale.js';

/** Consulta da simulação que diz, no apito final, o que a última rodada decidiu (docs/RUA.md). Sem ela, a cena de queda não roda. */
const FATE = await import('../sim/live.js').then((q) => q.matchFate).catch(() => null);
const N = 170, TOP = 5;     // papéis no ar; divisão mais alta (Série A): só lá o "É campeão!" é certo, nas outras a festa é de acesso
export function mount(m) {
  const g = new THREE.Group(); g.name = 'dia-de-jogo'; m.group.add(g); let stage = null, toss = null, ball = null, paper = null, left = 0; const guns = [], drops = [], o = new THREE.Object3D(), col = new THREE.Color(), junk = [];
  const keep = (x) => (junk.push(x), x), mat = (c) => keep(new THREE.MeshLambertMaterial({ color: c })), club = () => m.state?.club?.colors || { primary: '#0b7a80', secondary: '#f2c14e' };
  const drop = (q) => { if (!q) return null; q.traverse((a) => { a.geometry?.dispose(); a.material?.dispose?.(); }); q.removeFromParent(); return null; };
  // A rua do estádio (street.js): chegada, ônibus, catraca e saída. Opcional: sem ela, a partida começa pelo aquecimento.
  let street = null, gone = false, afterWhistle = 0;
  if (new URLSearchParams(globalThis.location?.search).get('rua') !== '0') {
    import('./street.js').then((q) => { if (!gone) street = q.createStreet(m); }).catch((e) => console.warn('Dia de jogo sem a rua:', e?.message || e));
  }
  const rua = (fn) => { if (!street) return null; try { return fn(street) ?? null; } catch (e) { console.warn('Rua do estádio desligada:', e?.message || e); const q = street; street = null; try { q.dispose(); } catch { /* já saiu */ } return null; } };
  const down = () => { try { return FATE?.(m.state) === 'relegation' ? 'relegation' : false; } catch { return false; } };
  const hooks = {
    arrival: (o) => rua((q) => q.arrival(o)), leaving: (o) => rua((q) => q.leaving({ ...o, spent: Math.max(o.spent, afterWhistle) })), outside: (k, o) => rua((q) => q.show(k, o)), inside: () => rua((q) => q.hide()),
    fate: (X) => (X.party ? ((m.state?.season?.division | 0) >= TOP ? 'title' : 'promotion') : down()),      // título e acesso só com a festa anunciada pela tela; a queda, só quando a simulação confirma
    stage(q) {
      stage = drop(stage); if (!q) return; const c = club(), box = (w, h, d, x, y, z, k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: k })); b.position.set(x, y, z); b.receiveShadow = true; stage.add(b); };
      stage = new THREE.Group(); stage.position.set(q.x, 0, q.z); stage.rotation.y = q.ry || 0; box(q.w, q.h, q.d, 0, q.h / 2 - 0.01, 0, '#e9e4d8'); box(q.w + 0.04, q.h * 0.55, 0.05, 0, q.h * 0.42, q.d / 2 + 0.01, c.primary); box(q.w + 0.04, q.h * 0.14, 0.06, 0, q.h * 0.86, q.d / 2 + 0.01, c.secondary);
      g.add(stage);
    },
    confetti(at, T = 5) {
      if (m.reduced) return; if (!paper) { paper = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.11, 0.17)), keep(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), N); paper.frustumCulled = false; g.add(paper); }
      const c = club(), K = [c.primary, c.secondary, '#ffffff', '#f3c33c']; guns.length = drops.length = 0; for (const q of at) guns.push(q); left = T;
      for (let i = 0; i < N; i++) { paper.setColorAt(i, col.set(K[i % 4])); drops.push({ t: -(i / N) * T * 0.5, y: -9 }); } paper.instanceColor.needsUpdate = true; paper.visible = true;
    },
    toss(q) { if (!q) { if (ball) ball.visible = false; toss = null; return; } if (!ball) { ball = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(1, 2)), mat('#f4f4ef')); ball.castShadow = true; g.add(ball); } ball.scale.setScalar(CAMPO.ball); ball.visible = true; toss = { ...q, t: 0 }; },
  };
  const undo = installDay(SCENES, RITES, hooks);
  return {
    /** Anda com o relógio da partida, inclusive na câmera lenta. */
    update(dt) {
      // A tela conta desde o apito, antes da entrevista. Recess já descontou as pausas e aplicou a câmera lenta.
      if (m.cur?.ev?.type === 'fulltime' || m.D.over === 'fulltime' || m.cs?.name === 'fulltime') afterWhistle += dt / (m.D.slow || 1);
      else afterWhistle = 0;
      rua((q) => q.update(dt)); if (toss) { toss.t += dt; const u = Math.min(1, toss.t / toss.T), a = toss.from, b = toss.to; ball.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + (toss.lift || 0) * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u); if (toss.t > toss.T + (toss.hold || 0)) hooks.toss(null); }
      if (left <= 0 || !paper) return; left -= dt; if (left <= 0) { paper.visible = false; return; }
      drops.forEach((p, i) => {
        p.t += dt; if (p.t > 0 && p.y < -5) { const k = guns[i % guns.length], a = i * 2.4; Object.assign(p, { x: k.x, y: 0.6, z: k.z, vx: -Math.sign(k.x || 1) * (0.6 + (i % 7) * 0.45), vy: 6.5 + (i % 5) * 0.8, vz: Math.sin(a) * 1.5 }); }
        if (p.t > 0) { p.vy = Math.max(-0.95, p.vy - 7 * dt); p.vx *= 1 - dt * 0.5; p.x += (p.vx + Math.sin(p.t * 4 + i) * 0.4) * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt; }
        o.position.set(p.x || 0, p.t > 0 ? p.y : -9, p.z || 0); const f = p.y > 0.03 ? p.t : 0; o.rotation.set(f * 5 + i, f * 3 + i, i); if (p.y <= 0.03) o.rotation.set(-Math.PI / 2, 0, i); o.updateMatrix(); paper.setMatrixAt(i, o.matrix);
      }); paper.instanceMatrix.needsUpdate = true;
    },
    get street() { return street; },
    stop() { afterWhistle = 0; rua((q) => q.drop()); hooks.stage(null); hooks.toss(null); left = 0; if (paper) paper.visible = false; },
    dispose() { this.stop(); gone = true; rua((q) => q.dispose()); undo(); paper?.dispose(); for (const x of junk) x.dispose(); g.removeFromParent(); },
  };
}
