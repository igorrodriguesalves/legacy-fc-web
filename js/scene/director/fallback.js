// Desenho mínimo para quando actors.js, ball.js ou crowd.js não carregam: a partida continua jogável com bonecos simples.
import * as THREE from '../three.js';
import { StubActors } from './stub.js';
import { People, Crowd } from '../people.js';

export class PlainActors extends StubActors {
  constructor(o = {}) { super(o); this.people = new People(o.count || 28, false, o.time || { value: 0 }); this.group = this.people.mesh; this.k = (o.height || 1.9) / 1.92; this.ph = this.a.map((_, i) => i); }
  setLook(i, o) { super.setLook(i, o); this.people.look(i, o.shirt || '#888888', o.shorts || '#f4f4ef', o.trim || o.socks || '#ffffff', o.skin || '#b97a50'); this.people.flush(true); }
  update(dt) { super.update(dt); this.a.forEach((p, i) => { this.ph[i] += dt * (3 + p.speed * 1.9); const low = p.stance === 'down' || p.act === 'fall' || p.act === 'slide' || p.act === 'dive'; this.people.aAnim.setXYZW(i, this.ph[i], Math.min(0.95, p.speed * 0.17), p.act === 'celebrate' ? 1 : 0, p.act === 'shot' || p.act === 'pass' ? -0.8 : 0); this.people.place(i, p.x, low ? 0.2 : 0, p.z, p.facing, p.active ? this.k : 0, 0, low ? 1.4 : 0); }); this.people.mesh.count = this.a.length; this.people.flush(); }
  dispose() { this.people.dispose(); }
}
export class PlainBall {
  constructor({ radius = 0.2 } = {}) { this.group = new THREE.Group(); this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), new THREE.MeshLambertMaterial({ color: '#fbfbf6' })); this.group.add(this.mesh); }
  set(x, y, z) { this.mesh.position.set(x, y, z); } update() {} setVisible(v) { this.group.visible = v; } dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
/** Torcida antiga com a API da Atmosphere. */
export class PlainAtmosphere {
  constructor({ time }) { this.c = new Crowd(time); this.group = this.c.mesh; }
  fill(s, o, h, a, f) { this.c.fill(s, o, h, a, f); } setVisible(v) { this.group.visible = v; } setIntensity() {} setScore() {} focus() { return null; }
  cue(t, d = {}) { if (t === 'goal') this.c.celebrate(d.side === 'away' ? 1 : 0, 4); else if (t === 'save') this.c.celebrate(d.side === 'away' ? 0 : 1, 0.8); else if (t === 'entrance') { this.c.celebrate(0, 3); this.c.celebrate(1, 2); } }
  update(dt) { this.c.update(dt); } dispose() { this.c.p.dispose(); }
}
