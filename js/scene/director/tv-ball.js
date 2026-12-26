// Leitura da bola na câmera de transmissão (proporção real). No celular em pé cabem uns 24 m de campo na largura da tela e a bola, de 28 cm,
// fica com 4 ou 5 px. O tamanho se resolve na tela, não no mundo: a cada quadro a câmera mede o diâmetro da bola em px e, abaixo de 7,5,
// pede o realce à bola (`ball.setBoost(k)`, de 1 a 3: a malha e as sombras crescem k vezes) e acende um anel fino e claro no gramado, embaixo
// dela, enquanto ela está no chão. O anel some no nível 2 (a câmera já fechou) e nos planos de dentro do campo e do replay, onde a bola também
// volta ao tamanho de verdade. Na proporção antiga nada disto liga (tv.js só chama com a chave `scale.real`).
import * as THREE from '../three.js';
import { clamp } from './const.js';
import { smooth, ease } from './tv-frame.js';
import { CAMPO } from '../scale.js';

const OZ = -3, OY = 0.1;                         // o gramado fica em z = -3 e y = 0,1 no mundo (como em tv.js)
/** want: diâmetro que a bola passa a ter na tela, em px; max: teto do realce; ring: diâmetros naturais entre os quais o anel acende (acima do
 *  primeiro, apagado; abaixo do segundo, inteiro); ringPx: raio do anel na tela; alpha: opacidade do anel; n2: quanto do nível 2 o apaga. */
export const AID = { want: 7.5, max: 3, ring: [7.5, 5.5], ringPx: 10, alpha: 0.62, n2: [0.15, 0.7] };

export class BallAid {
  constructor() { this.k = 1; this.a = 0; this.px = 99; this.rw = 0.5; this.wide = false; this.ring = null; this.ref = null; this.raw = false; }
  /** A bola da cena: a que a partida entregou (`tv.ball`, ou `ball` nos ganchos das cenas); sem isso, a malha achada pelo nome ao lado dos atores. */
  find(tv) {
    const b = tv.ball || tv.D.cuts?.M?.ball; if (b?.mesh) return b; const g = tv.D.actors?.group?.parent?.getObjectByName?.('bola'); if (!g) return null;
    if (this.ref?.group !== g) this.ref = { group: g, mesh: g.children[0], radius: CAMPO.ball }; return this.ref;
  }
  /** B: a bola que está na tela (a do diretor ou a do replay); wide: câmera de transmissão ou tática (nos planos de dentro do campo e no replay,
   *  não); m: quanto a câmera está no nível 2 (0 a 1). Guarda `px` (diâmetro natural), `k` (realce) e `a` (opacidade do anel) e desenha. */
  update(dt, tv, B, wide, m) {
    const r = tv.rig, D = r.des, R = CAMPO.ball, sy = Math.sin(D.yaw), cy = Math.cos(D.yaw), sp = Math.sin(D.pitch), cp = Math.cos(D.pitch), fx = -sy * cp, fy = -sp, fz = -cy * cp;
    const w = (B.x - D.x) * fx + (B.y + OY - D.y) * fy + (B.z + OZ - D.z) * fz + D.d, F = r.h / 2 / Math.tan(Math.min(84, D.fov * (r.mz || 1)) * Math.PI / 360), px = w > 0.5 ? 2 * R * F / w : 99;
    const cut = wide !== this.wide || !(dt > 0), k = wide ? clamp(AID.want / px, 1, AID.max) : 1, a = wide ? AID.alpha * smooth(AID.ring[0], AID.ring[1], px) * (1 - smooth(AID.n2[0], AID.n2[1], m)) * smooth(1.1, 0.35, B.y - R) : 0;
    this.wide = wide; this.px = px; this.k += (k - this.k) * (cut ? 1 : ease(6, dt)); this.a += (a - this.a) * (cut ? 1 : ease(a > this.a ? 5 : 9, dt)); this.rw = clamp(AID.ringPx * w / F, 0.3, 2.4);
    this.draw(tv, B);
  }
  draw(tv, B) {
    const b = this.find(tv); if (!b) return; const k = Math.abs(this.k - 1) < 0.004 ? 1 : this.k;
    // sem `setBoost` (bola antiga): cresce a malha e a levanta o que cresceu, para continuar apoiada no gramado
    try { if (typeof b.setBoost === 'function') b.setBoost(k); else if (b.mesh && (k > 1 || this.raw)) { b.mesh.scale.setScalar(k); b.mesh.position.y = B.y + (k - 1) * (b.radius || CAMPO.ball); this.raw = k > 1; } } catch (e) { /* bola sem realce: segue */ }
    const host = b.group?.parent; if (!host) return;
    if (!this.ring) { const g = new THREE.RingGeometry(0.8, 1, 48); g.rotateX(-Math.PI / 2); this.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf6f8ee, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.ring.name = 'anel-da-bola'; this.ring.renderOrder = 1; this.ring.frustumCulled = false; }
    if (this.ring.parent !== host) host.add(this.ring);
    const on = this.a > 0.012 && b.group.visible !== false; this.ring.visible = on; if (on) { this.ring.position.set(B.x, 0.055, B.z); this.ring.scale.set(this.rw, 1, this.rw); this.ring.material.opacity = this.a; }
  }
}
