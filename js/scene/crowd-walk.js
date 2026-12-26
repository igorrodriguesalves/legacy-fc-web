// Quem anda na arquibancada e na beira do campo: vendedor com isopor, amendoim e algodão-doce, pipoqueiro, menino correndo, quem chega atrasado, quem vai embora,
// quem desce o degrau no gol, e o pessoal de colete atrás do gol. Mesmo corpo e mesmos gestos da massa (camada `walk` de crowd-mass.js), com o caminho feito aqui.
import { C } from './geo.js';
import { SKINS } from './people.js';
import { ID, CLIPS } from './crowd-clips.js';
import { WEAR, HAT, CUT } from './crowd-mass.js';

const PI = Math.PI, wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), HAIR = ['#17110d', '#2b1a10', '#0f0d0c', '#4a2c16', '#8b8580'].map(C), SKIN = SKINS.map(C);
/** Velocidade em que cada passada não patina. */
const PACE = { walk: 1.3, 'sad-walk': 0.95, climb: 0.85, descend: 0.95, run: 3.4, 'run-arms': 3.3, tray: 1.15, 'tray-stairs': 0.72, push: 1.05 };
const TOP = { tray: 'tray-stairs' };

export class Walkers {
  /** gear: Gear de crowd-gear.js, para o que vai na mão. */
  constructor(mass) { this.M = mass; this.L = mass.walk; this.list = []; this.free = []; this.top = 0; this.t = 0; }
  clear() { for (const w of this.list) this.L.hide(w.i); this.list = []; this.free = []; this.top = 0; this.L.mesh.count = 0; this.L.mesh.visible = false; this.L.upload(); }
  get left() { return this.L.max - this.list.length; }
  /**
   * o: { look, x, y, z, ry, s?, steps: [...], tag?, gear?: { kind, col }, loop?, done? }. Passos: { x, y, z, v?, clip? } anda até o ponto;
   * { wait, clip, ry?, mir? } faz um gesto parado; { do: fn(w) } chama. Sem passos, fica no gesto `clip`.
   */
  add(o) {
    if (this.list.length >= this.L.max) return null; const i = this.free.pop() ?? this.top++, w = { i, x: o.x, y: o.y || 0, z: o.z, f: o.ry || 0, ry: o.ry || 0, s: o.s || 1, steps: o.steps || null, k: 0, wait: 0, tag: o.tag || '', gear: o.gear || null, loop: !!o.loop, done: o.done || null, look: o.look, clip: -1, home: o.ry || 0, still: 0, role: o.role || '', side: o.side ?? 0 }; this.L.look(i, { side: 0, heat: 0.5, ...o.look }); this.L.show(i); this.L.place(i, w.x, w.y, w.z, w.f, w.s); this.L.A.aNow.array[i * 4] = 0; this.list.push(w); this.fresh = true; if (!w.steps) this.pose(w, o.clip || 'idle', o.mir); this.L.mesh.count = this.top; this.L.mesh.visible = true; return w;
  }
  drop(w) { const k = this.list.indexOf(w); if (k < 0) return; this.list.splice(k, 1); this.L.hide(w.i); this.free.push(w.i); w.dead = true; }
  dropTag(tag) { for (const w of this.list.slice()) if (w.tag === tag) this.drop(w); }
  pose(w, name, mir = false, fade = 0.3, sp = 1) { const id = ID[name]; if (w.clip === id && w.mir === mir && Math.abs(w.sp - sp) < 0.12 && !CLIPS[id].once) return; w.clip = id; w.mir = mir; w.sp = sp; w.name = name; this.L.clip(w.i, id, mir, this.t, fade, sp, (w.i * 0.37) % 1); }
  update(dt, t) {
    this.t = t; if (!this.list.length) return; const A = this.L.A; let moved = this.fresh; for (const w of this.list.slice()) {
      let go = null; for (let g = 0; g < 8 && w.steps; g++) { const s = w.steps[w.k]; if (!s) { if (w.loop) { w.k = 0; if (!w.steps.length) break; continue; } const f = w.done; w.steps = null; w.done = null; if (f) f(w); break; } if (s.do) { w.k++; s.do(w); continue; } if (s.wait !== undefined) { if (!w.still) { w.still = s.wait; this.pose(w, s.clip || 'idle', !!s.mir, s.fade || 0.35); if (s.clip === 'sell') this.onSell?.(w); if (s.ry !== undefined) w.ry = s.ry; } w.still -= dt; if (w.still <= 0) { w.still = 0; w.k++; continue; } break; } go = s; break; }
      if (w.dead) continue; if (go) {
        const dx = go.x - w.x, dz = go.z - w.z, dy = (go.y || 0) - w.y, l = Math.hypot(dx, dz), slope = Math.abs(dy) / (l + 0.01) > 0.25, base = go.clip || 'walk', name = slope && l > 0.05 ? TOP[base] || (base.startsWith('run') ? 'run-arms' : dy > 0 ? 'climb' : 'descend') : base, v = go.v || PACE[name] || 1.2; this.pose(w, name, false, 0.3, v / (PACE[name] || 1.2)); if (l > 0.04) w.ry = go.face ?? Math.atan2(dx, dz); const st = v * dt; if (l <= st || l < 0.02) { w.x = go.x; w.y = go.y || 0; w.z = go.z; w.k++; } else { w.x += dx / l * st; w.z += dz / l * st; w.y += dy / l * st; } moved = true; w.moving = true;
      } else w.moving = false;
      const d = wrap(w.ry - w.f); if (Math.abs(d) > 0.004) { w.f += d * (1 - Math.exp(-dt * 7)); moved = true; w.moving = true; } if (w.moving || this.fresh) this.L.place(w.i, w.x, w.y, w.z, w.f, w.s);
    }
    if (moved) this.L.mesh.instanceMatrix.needsUpdate = true; if (this.fresh) { this.L.upload(); this.fresh = false; } else this.L.flush(); void A;
  }
  /** Desenha no Gear o que cada um carrega. */
  carry(G, beat) { for (const w of this.list) { const g = w.gear; if (!g) continue; const s = Math.sin(w.f), c = Math.cos(w.f), k = w.s; if (g.kind === 'cart') G.put('cart', w.x + s * 0.98 * k, w.y, w.z + c * 0.98 * k, w.f, { s: k, col: g.col }); else if (g.kind === 'candy') G.put('candy', w.x + s * 0.34 * k - c * 0.08, w.y + 1.02 * k, w.z + c * 0.34 * k + s * 0.08, w.f + 0.2 * Math.sin(beat * 0.5), { s: k, rx: 0.1 }); else G.put(g.kind, w.x + s * 0.17 * k, w.y + (0.98 + (w.moving ? 0.015 * Math.sin(beat * 5) : 0)) * k, w.z + c * 0.17 * k, w.f, { s: k * 1.05, col: g.col }); } }
}

/** Aparência de quem trabalha. role: vendor, steward, police, ballboy, popcorn. */
export function staffLook(role, i, col) {
  const sk = { skin: SKIN[(i * 5 + 1) % SKIN.length], hair: HAIR[(i * 3) % 5], ph: i * 1.7, rn: (i * 0.37 + 0.11) % 1, girth: 1 + ((i * 7) % 5) * 0.05, hip: 0.3, body: 0, yaw: 0, heat: 0.3 }, dark = C('#23282e');
  if (role === 'steward') return { ...sk, shirt: C('#f0781c'), trim: C('#f4f6ee'), leg: dark, dress: WEAR.tee + WEAR.club, cut: i % 3 ? CUT.short : CUT.bald + CUT.beard, hat: 0, girth: 1.08 + (i % 3) * 0.07 }; if (role === 'police') return { ...sk, shirt: C('#39465a'), trim: C('#1d242c'), leg: C('#2a323c'), dress: WEAR.long, hat: HAT.cap, cut: 0, girth: 1.1 };
  if (role === 'ballboy') return { ...sk, shirt: C('#f2c14e'), trim: C('#ffffff'), leg: C('#f4f4ef'), dress: WEAR.tee + WEAR.shorts + WEAR.club, cut: i % 4 === 2 ? CUT.tail : 0, hat: 0, body: i % 4 === 2 ? -1 : -1, girth: 0.98 }; if (role === 'popcorn') return { ...sk, shirt: C('#fbfaf4'), trim: C('#c8302a'), leg: dark, dress: WEAR.long + WEAR.club, hat: HAT.hood * 0 + HAT.bucket, cut: CUT.beard };
  return { ...sk, shirt: C(['#f4f1e8', '#f6dd86', '#cfe6ee'][i % 3]), trim: col || C(['#2f7fb5', '#c8302a', '#3d9a55'][i % 3]), leg: C('#4a4640'), dress: WEAR.tee + (i % 2 ? WEAR.shorts : 0), hat: i % 2 ? HAT.straw : HAT.cap, cut: i % 2 ? CUT.beard : 0 };
}
