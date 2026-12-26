// Vitrine dos patrocínios (docs/VITRINE.md): abre o estádio inteiro, voa até o espaço que está à venda, destaca o lugar e mostra a marca aplicada.
// Só lê o que já existe: a câmera (camera.js), a malha de publicidade do estádio (stadium-ads.js, pela lente), a marca do CT (life-brand.js) e os atores.
// Quem chama é js/scene/index.js, em `scene.showcase()`. Se qualquer coisa falhar, a tela abre a proposta no formato de lista.
import * as THREE from './three.js';
import { STADIUM, PLOTS } from './layout.js';
import { brandingOf, shirtMarks, luma } from './brands.js';
import { solid } from './props.js';
import { numberOf } from './director/squad.js';

const OPEN = 0.8, REST = 0.2, DIVE = 1.2, SLIDE = 0.85, LEAVE = 0.8, SIGN = 1.5;   // segundos de cada tempo da jogada
const WIDE = { yaw: 0.42, pitch: 0.7, fov: 24 };                                    // plano geral do estádio
const SHIRT = ['master', 'back', 'sleeve', 'shorts', 'kit'];
const KEYS = ['x', 'y', 'z', 'd', 'yaw', 'pitch', 'ox', 'oy', 'fov'];
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = cl(t); return t * t * t * (t * (t * 6 - 15) + 10); }, step = (a, b, t) => { t = cl((t - a) / (b - a)); return t * t * (3 - 2 * t); };
const turn = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d; };   // o mesmo ângulo, pelo lado mais curto
const hex = (c) => `#${new THREE.Color(...solid(c)).getHexString()}`;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Onde cada marca de camisa fica no corpo: rumo da câmera, centro e meia-medida da moldura, e quanto do corpo entra no quadro. O ator olha para +z (as costas, para a câmera). */
const BODY = {      // alturas e larguras das marcas: as do desenho da roupa (actors-look-mat.js: tronco, mangas, calcao)
  master: { yaw: 0.16, y: 1.268, w: 0.185, h: 0.05, show: [1.0, 1.95], half: 0.44 },
  kit: { yaw: 0.04, y: 1.362, x: -0.082, w: 0.05, h: 0.026, show: [1.12, 1.62], half: 0.27 },
  back: { yaw: 0.12, y: 1.09, w: 0.155, h: 0.052, show: [0.92, 1.72], half: 0.4, back: true },
  sleeve: { yaw: 1.3, y: 1.33, x: 0.2, w: 0.09, h: 0.04, show: [1.05, 1.7], half: 0.3 },
  shorts: { yaw: 0.12, y: 0.645, x: 0.115, w: 0.08, h: 0.034, show: [0.42, 0.98], half: 0.3 },
};

export function createShowcase({ world, rig, reduced = false, time, getStadium, getState, wake, quiet = () => {}, resume = () => {} }) {
  let on = false, phase = 'off', t = 0, clock = 0, area = { top: 0, right: 0, bottom: 0, left: 0 }, dead = false;
  let from = null, wide = null, home = null, spot = null, pose = null, legs = [], arrive = null, side = 'next', looks = { now: null, next: null }, shown = '', lit = 0, signed = -1, sweep = -1, tone = 0, led = null;
  let cast = null, vest = null, ground = null;

  // ---- O que se desenha por cima: véu, moldura, brilho da peça e o clarão no chão
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uC: { value: new THREE.Vector2(0.5, 0.5) }, uR: { value: new THREE.Vector2(0.4, 0.2) }, uK: { value: 0 }, uF: { value: 0 } },
    vertexShader: 'varying vec2 vS; void main(){ vS=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'varying vec2 vS; uniform vec2 uC,uR; uniform float uK,uF; void main(){ float d=length((vS-uC)/uR), k=uK*smoothstep(.72,2.1,d); vec3 c=mix(vec3(.012,.035,.055),vec3(1.,.97,.9),uF/max(uF+k*(1.-uF),1e-4)); gl_FragColor=vec4(c,uF+k*(1.-uF)); }',
  })); veil.frustumCulled = false; veil.renderOrder = 900; veil.visible = false; veil.name = 'vitrine-veu';
  const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  /** Moldura: linha de cantos redondos na borda da peça e um halo para fora, pulsando devagar. */
  const frame = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uH: { value: new THREE.Vector2(1, 1) }, uW: { value: 0.05 }, uA: { value: 0 }, uP: { value: 0 }, uC: { value: new THREE.Color('#fff1c2') } },
    vertexShader: 'attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform vec2 uH; uniform float uW,uA,uP; uniform vec3 uC;
      void main(){ float r=uW*2.2; vec2 q=abs(vP)-uH+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r, w=max(uW*.5,fwidth(d)*.9), line=1.-smoothstep(w*.55,w*1.25,abs(d-w)), halo=exp(-max(d,0.)/(uW*(2.4+2.2*uP)))*step(0.,d)*(.28+.34*uP);
        float a=max(line*(.72+.28*uP),halo)*uA; if(a<.004) discard; gl_FragColor=vec4(uC,a); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include'),
  })); frame.frustumCulled = false; frame.renderOrder = 902; frame.visible = false; frame.name = 'vitrine-moldura';
  /** A própria peça, acesa: a célula do atlas somada por cima, com uma faixa de luz que varre quando a marca muda. */
  const glow = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: null }, uG: { value: 0 }, uS: { value: -1 } },
    vertexShader: 'attribute vec2 aP; varying vec2 vU,vP; void main(){ vU=uv; vP=aP; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float uG,uS; varying vec2 vU,vP; void main(){ float b=vP.x*.5+.5+vP.y*.06, s=exp(-pow((b-uS)*7.,2.)); gl_FragColor=vec4(texture2D(map,vU).rgb*uG+vec3(1.,.97,.88)*s*.55,1.); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include'),
  })); glow.frustumCulled = false; glow.renderOrder = 901; glow.visible = false; glow.name = 'vitrine-brilho';
  const floor = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#ffffff') }, uA: { value: 0 } },
    vertexShader: 'attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vP; uniform vec3 uC; uniform float uA; void main(){ float x=1.-smoothstep(.55,1.,abs(vP.x)), z=1.-(vP.y*.5+.5); gl_FragColor=vec4(uC*x*z*z*uA,1.); }',
  })); floor.frustumCulled = false; floor.renderOrder = 899; floor.visible = false; floor.name = 'vitrine-clarao';
  const kit = new THREE.Group(); kit.name = 'vitrine'; kit.add(veil, floor, glow, frame); kit.visible = false; world.add(kit);

  const ads = () => getStadium()?.lens?.o?.ads || null, paint = () => getStadium()?.group?.getObjectByName('pinturas') || null;

  // ---- Achar o lugar
  /** Um retângulo da malha de publicidade: cantos a (baixo, esquerda), b, c, d (alto, esquerda) de quem olha, com os UVs da célula. */
  function rect(corners, uv, extra) {
    const [a, b, c, d] = corners, r = V().subVectors(b, a), u = V().subVectors(d, a), w = r.length(), h = u.length(); r.normalize(); u.normalize();
    return { corners, uv, w, h, r, u, n: V().crossVectors(r, u), c: V().add(a).add(b).add(c).add(d).multiplyScalar(0.25), ...extra };
  }
  function faces(test) {
    const A = ads(), m = paint(), out = []; if (!A?.q || !m) return out; const P = m.geometry.attributes.position, U = m.geometry.attributes.uv, O = getStadium().group.position, at = (i) => V(P.getX(i), P.getY(i), P.getZ(i)).add(O);
    for (let i = 0; i + 5 < A.q.length; i += 6) { const q = A.q[i]; if (!q || !test(q[0].key) || Math.abs(A.q[i + 1][1] - q[1]) < 0.5) continue; /* laterais da moldura do placar são só cor */ const k = [0, 1, 2, 5]; out.push(rect(k.map((j) => at(i + j)), k.flatMap((j) => [U.getX(i + j), U.getY(i + j)]), { key: q[0].key, map: A.tex })); }
    return out;
  }
  /** Trechos do LED, um por marca que aparece ao mesmo tempo. `s`: posição do trecho na conta do rodízio. */
  function ledParts() {
    const A = ads(), m = paint(), out = []; if (!A?.led || !m) return out; const P = m.geometry.attributes.position, O = getStadium().group.position, at = (i) => V(P.getX(i), P.getY(i), P.getZ(i)).add(O);
    for (let i = 0; i + 5 < A.q.length; i += 6) { if (A.q[i]) continue; const s0 = A.l[i * 3 + 1], n = Math.max(1, Math.round(A.l[(i + 1) * 3 + 1] - s0)), [a, b, c, d] = [0, 1, 2, 5].map((j) => at(i + j)); for (let k = 0; k < n; k++) { const L = (p, q, e) => V().lerpVectors(p, q, e); out.push(rect([L(a, b, k / n), L(a, b, (k + 1) / n), L(d, c, (k + 1) / n), L(d, c, k / n)], null, { s: Math.round(s0) + k, map: A.tex })); } }
    return out;
  }
  /** De frente para a câmera, perto do meio e larga: a melhor das placas onde a mesma vaga aparece. */
  const best = (L, bonus = () => 0) => L.map((f) => [f, f.n.z * 3 - Math.abs(f.c.x - STADIUM.x) * 0.045 + Math.min(1.2, f.w / 6) + (f.c.z > STADIUM.z + 9 ? -2.5 : 0) + bonus(f)]).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  /** Em que célula do rodízio do LED cai a placa i: depois das três primeiras marcas (ou de cada quatro) entra o painel do clube (Ads.playlist). */
  const ledCell = (i, n) => (n < 4 ? i * 2 : i + Math.floor(i / 4));
  const ledUV = (i) => { const x = (i % 2) * 0.5, y = 1 - (Math.floor(i / 2) + 1) / 16, e = 0.002; return [x + e, y + e, x + 0.5 - e, y + e, x + 0.5 - e, y + 0.0625 - e, x + e, y + 0.0625 - e]; };

  /** O lugar de um espaço na cena, ou null se ele não existe em 3D agora. i: qual das placas. */
  function locate(slot, i = 0) {
    const A = ads(); if (!A) return null;
    if (slot === 'boards') {
      if (A.led) { const f = best(ledParts()); return f && { ...f, slot, i, led: true, pad: 0.05, tilt: 0.2, minD: 13, floor: true }; }
      let f = A.level > 1 ? best(faces((k) => k === `b${i}`)) : null; f ||= best(faces((k) => k === `lw${i}`)) || best(faces((k) => k === `w${i}`)); return f && { ...f, slot, i, pad: 0.05, tilt: 0.2, minD: 11.5, floor: true };
    }
    if (slot === 'naming') { const f = best(faces((k) => k === 'venue'), () => 2.5); return f && { ...f, slot, pad: 0.12, tilt: 0.2, swing: 0.24, minD: 20, fill: 0.66 }; }
    if (slot === 'screen') { const f = best(faces((k) => k === 'screen'), (q) => q.w * 0.12); return f && { ...f, slot, pad: 0.1, tilt: 0.12, swing: 0.2, minD: 20, fill: 0.6, below: f.w * 0.36 }; }
    if (slot === 'training') { const m = world.getObjectByName('marca-ct'); if (!m) return null; m.updateWorldMatrix(true, false); const P = m.geometry.attributes.position, U = m.geometry.attributes.uv, k = [0, 1, 2, 5]; const f = rect(k.map((j) => V(P.getX(j), P.getY(j), P.getZ(j)).applyMatrix4(m.matrixWorld)), k.flatMap((j) => [U.getX(j), U.getY(j)]), { map: m.material.map }); return { ...f, slot, pad: 0.12, tilt: 0.3, swing: -0.34, minD: 14, fill: 0.6, below: 1.4 }; }
    if (SHIRT.includes(slot)) return body(slot);
    return null;
  }
  /** O jogador que veste a marca: fica de pé no gramado, perto da linha do meio, com a camisa de jogo. */
  function body(slot) {
    if (!cast) return null; const B = BODY[slot], x = STADIUM.x - 1.6, z = STADIUM.z - 2.4, y0 = 0.1, r = V(Math.cos(B.yaw), 0, -Math.sin(B.yaw)), n = V(Math.sin(B.yaw), 0, Math.cos(B.yaw)), c = V(x, y0 + B.y, z).addScaledVector(r, 0).add(V(B.x || 0, 0, 0)).addScaledVector(n, 0.2), u = V(0, 1, 0), at = (i, j) => c.clone().addScaledVector(r, i * B.w).addScaledVector(u, j * B.h);
    const f = rect([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], [0, 0, 0, 0, 0, 0, 0, 0], { slot, map: null }), F = (i, y) => V(x, y0 + y, z).addScaledVector(r, i);
    return { ...f, body: B, at: [x, z], pad: 0.02, tilt: 0.05, yaw: B.yaw, minD: 1, fill: 0.9, points: [F(-B.half, B.show[0]), F(B.half, B.show[0]), F(B.half, B.show[1]), F(-B.half, B.show[1])], thin: 0.4 };
  }
  async function dress() {
    if (!cast) { const { Actors } = await import('./actors.js'); if (dead) return; cast = new Actors({ count: 1, height: 1.9, time, reducedMotion: reduced }); cast.group.position.set(STADIUM.x, 0.1, STADIUM.z); cast.group.visible = false; world.add(cast.group); }
  }
  /** O capitão; sem ele, o mais forte que não seja goleiro. */
  function model(s) { const L = (s?.squad || []).filter((p) => p && p.pos !== 'GK' && p.pos !== 'GOL'), cap = L.find((p) => p.id === s.lineup?.captainId); return cap || [...L].sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0] || (s?.squad || [])[0] || null; }
  function wear(br) {
    const s = getState(), p = model(s), c = s.club.colors, c1 = hex(c.primary), c2 = hex(c.secondary), shorts = Math.abs(luma(c1) - luma(c2)) < 0.06 ? '#f4f4ef' : c2;
    cast.setLook(0, { outfit: 'kit', ...(spot?.slot === 'sleeve' ? { longSleeve: false, collar: 0 } : {}), shirt: c1, shorts, socks: c1, trim: c2, id: String(p?.id ?? 'vitrine'), name: p?.nick || p?.name || '', captain: !!p && p.id === s.lineup?.captainId && spot?.slot !== 'sleeve', number: p ? numberOf(s, p.id) || 10 : 10, ...shirtMarks(br?.shirts?.home, c1, shorts) });
  }
  async function brandCT() { if (!vest) { const { CtBrand } = await import('./life-brand.js'); if (!dead) vest = new CtBrand(); } }

  // ---- Pôr e tirar a marca
  const key = (br) => JSON.stringify([br?.boards, br?.screen, br?.naming, br?.training, br?.shirts?.home]);
  function apply(which, force) {
    const br = looks[which] || looks.now; if (!br) return; const k = key(br) + (spot?.slot || ''); if (!force && k === shown) return; shown = k; getStadium()?.setSponsors(br);
    if (spot?.body && cast) wear(br);
    if (spot?.slot === 'training' && vest) { const m = world.getObjectByName('marca-ct'), c = getState().club; if (m) { vest.paint(br.training, { primary: hex(c.colors.primary), secondary: hex(c.colors.secondary) }, c.short); if (m.material !== vest.mat) { m.userData.own ||= m.material; m.material = vest.mat; } spot.map = vest.tex; glow.material.uniforms.map.value = vest.tex; } }
    if (spot?.led) aimLed(which);
  }
  /** O rodízio do LED para com a marca no trecho em destaque: a conta do shader é a mesma, só o relógio dela passa a ser nosso. */
  function aimLed(which) {
    const A = ads(); if (!A?.U) return; const n = A.U.uN.value, L = (looks[which] || looks.now)?.boards || [], sold = spot.i < L.length, cell = sold ? ledCell(spot.i, Math.min(L.length, A.cap)) % n : (L.length < 4 ? (L.length ? 1 : 0) : 4) % n, k = ((cell - spot.s) % n + n) % n;
    led = { from: led ? led.k : k - 1 + n * 4, to: k + n * 4, t: reduced || phase === 'fly' ? 1 : 0, cell, k: k + n * 4 }; if (led.from > led.to || led.to - led.from > 1.01) led.from = led.to - 1; if (led.t === 1) led.k = led.to; seat();
  }
  function freeLed() { const A = ads(); if (A?.U && led) A.U.uMove.value = reduced ? 0 : 1; led = null; }

  // ---- Moldura e brilho em cima da peça
  const put = (mesh, pts, P) => { const p = mesh.geometry.attributes.position, a = mesh.geometry.attributes.aP; pts.forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z)); P.forEach((v, i) => a.setXY(i, v[0], v[1])); p.needsUpdate = a.needsUpdate = true; };
  function seat() {
    if (!spot) return; const { c, r, u, n, w, h } = spot, at = (i, j, off) => c.clone().addScaledVector(r, i).addScaledVector(u, j).addScaledVector(n, off), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]], pad = spot.pad || 0.05, line = Math.max(0.012, Math.min(0.075, h * 0.075)) * (spot.thin ? 1.1 : 1), m = line * 14, hw = w / 2 + pad, hh = h / 2 + pad;
    put(frame, S.map(([i, j]) => at(i * (hw + m), j * (hh + m), 0.05)), S.map(([i, j]) => [i * (hw + m), j * (hh + m)])); frame.material.uniforms.uH.value.set(hw, hh); frame.material.uniforms.uW.value = line;
    const uv = spot.led ? ledUV(led?.cell ?? 0) : spot.uv; if (spot.map && uv) { put(glow, S.map(([i, j]) => at(i * w / 2, j * h / 2, 0.03)), S); const U = glow.geometry.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, uv[i * 2], uv[i * 2 + 1]); U.needsUpdate = true; glow.material.uniforms.map.value = spot.map; }
    if (spot.floor) { const y = 0.17, base = c.clone().addScaledVector(n, 0.12), at2 = (i, z) => { const v = base.clone().addScaledVector(r, i * (w / 2 + 0.5)).addScaledVector(n, z); v.y = y; return v; }; put(floor, [at2(-1, 0), at2(1, 0), at2(1, 3), at2(-1, 3)], S); }
  }

  // ---- Câmera
  const basis = (yaw, pitch) => { const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch); return { r: V(c, 0, -s), u: V(-s * sp, cp, -c * sp), f: V(-s * cp, -sp, -c * cp) }; };
  const room = () => { const w = Math.max(80, rig.w - area.left - area.right), h = Math.max(80, rig.h - area.top - area.bottom); return { w, h, ox: rig.w / 2 - area.left - w / 2, oy: rig.h / 2 - area.top - h / 2 }; };
  /** Centro e distância que põem os pontos na área livre, ocupando no máximo as frações dadas. */
  function fit(points, { yaw, pitch, fov, fill = 0.8, tall = 0.62, minD = 5 }) {
    const { r, u, f } = basis(yaw, pitch), F = rig.h / 2 / Math.tan(fov * Math.PI / 360), a = room(), T = points.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / points.length), q = V(); let d = 40;
    for (let k = 0; k < 18; k++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of points) { q.subVectors(p, T); const z = Math.max(2, d + q.dot(f)), x = q.dot(r) / z * F, y = q.dot(u) / z * F; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      T.addScaledVector(r, (x0 + x1) / 2 * d / F).addScaledVector(u, (y0 + y1) / 2 * d / F); d *= cl(Math.max((x1 - x0) / (a.w * fill), (y1 - y0) / (a.h * tall)), 0.4, 2.5);
    }
    return { x: T.x, y: T.y, z: T.z, d: Math.max(minD, d), yaw, pitch, fov, ox: a.ox, oy: a.oy };
  }
  function whole() { const P = PLOTS.stadium, h = Math.max(3, getStadium()?.height || 4), q = []; for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, h * 0.92]) q.push(V(P.x + x * P.w * 0.5, y, P.z + z * P.d * 0.5)); return fit(q, { ...WIDE, fill: 0.99, tall: 0.94, minD: 60 }); }
  function closeUp() {
    if (!spot) return wide; const L = Math.atan2(spot.n.x, spot.n.z), s = Math.sign((spot.c.x - STADIUM.x) * spot.r.x + (spot.c.z - STADIUM.z) * spot.r.z) || -1, yaw = spot.yaw ?? L - s * (spot.swing ?? 0.26), pts = spot.points || (spot.below ? [...spot.corners, ...spot.corners.slice(0, 2).map((p) => p.clone().addScaledVector(spot.u, -spot.below))] : spot.corners);
    if (spot.body) { const p = fit(pts, { yaw, pitch: spot.tilt, fov: 24, fill: spot.fill, tall: 0.92, minD: 0.5 }), D = 5.8; return { ...p, d: D, fov: Math.atan(Math.tan(Math.PI / 15) * p.d / D) * 360 / Math.PI }; }   // teleobjetiva: a câmera não chega a menos de 4 m, então quem fecha é a lente
    return fit(pts, { yaw, pitch: spot.tilt ?? 0.2, fov: spot.body ? 24 : 30, fill: spot.fill || 0.78, tall: spot.body ? 0.92 : 0.6, minD: spot.minD });
  }
  /** Do plano geral ao lugar: a distância cai em escala e a câmera só baixa no fim, por dentro do estádio, para não atravessar a arquibancada. */
  function dive(a, b, k) {
    const s = ease(k), low = step(0.74, 1, s), o = {}; for (const n of ['x', 'y', 'z', 'ox', 'oy']) o[n] = mix(a[n], b[n], s); o.d = a.d * (b.d / a.d) ** s; o.yaw = mix(a.yaw, turn(a.yaw, b.yaw), s); o.pitch = mix(a.pitch, b.pitch, low); o.fov = mix(a.fov, b.fov, low); return o;
  }
  const glide = (a, b, k) => { const s = ease(k), o = {}; for (const n of KEYS) o[n] = mix(a[n], n === 'yaw' ? turn(a.yaw, b.yaw) : b[n], s); return o; };
  const read = () => Object.fromEntries(KEYS.map((n) => [n, rig.cur[n]]));
  function write(p) { for (const n of KEYS) rig.cur[n] = rig.des[n] = p[n]; rig.shake = 0; }
  const inside = (p) => p.d < 46;

  /** Monta a jogada até o lugar atual, a partir de onde a câmera está. */
  function plan(first) {
    from = read(); wide = whole(); home = closeUp(); const near = !first && inside(from) && spot && Math.hypot(from.x - home.x, from.z - home.z) < 20 && Math.abs(turn(from.yaw, home.yaw) - from.yaw) < 0.75;
    legs = !spot ? [[inside(from) ? DIVE * 0.8 : OPEN, (k) => (inside(from) ? dive(wide, from, 1 - k) : glide(from, wide, k))]]
      : near ? [[SLIDE, (k) => glide(from, home, k)]]
        : [[inside(from) ? DIVE * 0.75 : OPEN, (k) => (inside(from) ? dive(wide, from, 1 - k) : glide(from, wide, k))], [REST, (k) => ({ ...wide, yaw: wide.yaw + 0.012 * k, d: wide.d * (1 - 0.012 * k) })], [DIVE, (k) => dive({ ...wide, yaw: wide.yaw + 0.012, d: wide.d * 0.988 }, home, k)]];
    t = 0; phase = 'fly'; if (reduced) land();
  }
  const total = () => legs.reduce((s, l) => s + l[0], 0);
  function land() { t = 1e9; phase = 'hold'; clock = 0; home = spot ? closeUp() : wide; pose = { ...home }; if (spot?.led && led) { led.t = 1; led.k = led.to; } write(pose); const f = arrive; arrive = null; f?.(); }

  // ---- Um quadro
  const p3 = V(), box = (P) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of P) { p3.copy(q).project(rig.camera); x0 = Math.min(x0, p3.x); x1 = Math.max(x1, p3.x); y0 = Math.min(y0, p3.y); y1 = Math.max(y1, p3.y); } return [(x0 + x1) / 4 + 0.5, (y0 + y1) / 4 + 0.5, (x1 - x0) / 4, (y1 - y0) / 4]; };
  function update(dt) {
    if (!on) return; dt = Math.min(0.25, Math.max(0, dt));
    if (phase === 'leave') {
      t += dt; if (rig.mode === 'free' && from.mode !== 'free') { off(); return; } const to = Object.fromEntries(KEYS.map((n) => [n, rig.des[n]])), k = cl(t / LEAVE), q = inside(from) ? dive(to, from, 1 - k) : glide(from, to, k); for (const n of KEYS) rig.cur[n] = q[n]; rig.moving = 0.3; lit = Math.max(0, lit - dt * 4); if (k >= 1) { off(); return; }
    } else if (phase === 'fly') {
      t += dt; let q = t, i = 0; while (i < legs.length && q >= legs[i][0]) q -= legs[i++][0]; if (i >= legs.length) land(); else write(legs[i][1](q / legs[i][0])); rig.moving = 0.3; const left = total() - t; lit = spot ? Math.max(lit * (left > 0.5 ? 0.86 : 1), step(0.55, 0.05, left)) : Math.max(0, lit - dt * 3);
    } else if (phase === 'hold') {
      clock += dt; const e = 1 - Math.exp(-dt * 7); let far = 0; for (const n of KEYS) { const q = (n === 'yaw' ? turn(pose.yaw, home.yaw) : home[n]) - pose[n]; far += Math.abs(q); pose[n] += q * e; } const sway = reduced ? 0 : Math.min(1, clock / 2); write({ ...pose, yaw: pose.yaw + Math.sin(clock * 0.42) * 0.035 * sway, d: pose.d * (1 - 0.02 * sway * (0.5 - 0.5 * Math.cos(clock * 0.3))) }); if (far > 0.02) rig.moving = Math.max(rig.moving, 0.15); lit = spot ? Math.min(1, lit + dt * 4) : Math.max(0, lit - dt * 4);
    }
    const A = ads(); if (spot?.led && led && A?.U) { if (led.t < 1) { led.t = Math.min(1, led.t + dt / 0.6); led.k = mix(led.from, led.to, ease(led.t)); rig.moving = Math.max(rig.moving, 0.1); } A.U.uMove.value = (5 * (Math.floor(led.k) + (led.k % 1 ? 0.84 + 0.16 * unease(led.k % 1) : 0) + 1e-4)) / Math.max(1e-3, A.U.uT.value); }
    if (phase !== 'leave' && spot && looks[side]) { const k = key(looks[side]) + spot.slot; if (k !== shown || (A && keyed !== A.key)) { apply(side, true); keyed = ads()?.key; } }   // a cena sincronizou por baixo: a prova volta
    if (cast?.group.visible) cast.update(reduced ? 0.001 : dt);
    if (sweep >= 0) { sweep += dt / 0.7; if (sweep > 1.4) sweep = -1; rig.moving = Math.max(rig.moving, 0.1); } if (signed >= 0) { signed += dt; rig.moving = Math.max(rig.moving, 0.1); if (signed > SIGN) signed = -1; }
    if (tone < (won ? 1 : 0)) tone = Math.min(1, tone + dt * 6);
    if (phase !== 'leave') clear(!!spot && spot.slot !== 'training' && spot.slot !== 'naming' && (phase === 'hold' || total() - t < 0.55));
    const pulse = reduced ? 0.6 : 0.5 - 0.5 * Math.cos(clock * 2.4), burst = signed >= 0 ? Math.exp(-signed * 2.6) : 0, U = frame.material.uniforms; rig.apply(0);
    U.uA.value = lit * (phase === 'fly' ? 0.7 : 1); U.uP.value = Math.max(pulse, burst); frame.visible = lit > 0.01 && !!spot; glow.visible = !!spot?.map && (lit > 0.01) && phase !== 'leave'; glow.material.uniforms.uG.value = lit * ((spot?.led ? 0.04 : 0.1) * (side === 'next' || won ? 1 : 0) + (side === 'next' || won ? 0.06 : 0) * pulse + tone * (spot?.led ? 0.12 : 0.2) + burst * 0.75); glow.material.uniforms.uS.value = sweep >= 0 ? sweep * 1.3 - 0.15 : -9;
    floor.visible = !!spot?.floor && tone > 0 && lit > 0.01; floor.material.uniforms.uA.value = lit * tone * (0.2 + burst * 0.7); const W = veil.material.uniforms; W.uK.value = lit * (0.42 - burst * 0.2); W.uF.value = signed >= 0 && !reduced ? 0.42 * Math.max(0, 1 - signed / 0.3) ** 2 : 0; veil.visible = W.uK.value > 0.004 || W.uF.value > 0;
    if (veil.visible && spot) { rig.camera.updateMatrixWorld(); const [x, y, w, h] = box(spot.points || spot.corners); W.uC.value.set(x, y); W.uR.value.set(Math.max(w * 1.25, 0.1), Math.max(h * (spot.body ? 1.1 : 1.9), 0.12 * rig.w / rig.h)); }
  }
  let keyed = null, won = false; const unease = (v) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (m * m * (3 - 2 * m) < v) a = m; else b = m; } return (a + b) / 2; };   // o shader já suaviza a passagem: aqui desfaz, para o deslize ser o nosso

  function strip() { const m = world.getObjectByName('marca-ct'); if (m?.userData.own) { m.material = m.userData.own; delete m.userData.own; } if (cast) cast.group.visible = false; clear(false); freeLed(); }
  /** Gente do dia a dia (jardineiro, treino no campo) sai do quadro no fim do mergulho, para ninguém passar na frente da marca. No CT e na fachada ela é o cenário e fica. */
  function clear(v) { if (!v && !ground) return; ground = v; const L = world.getObjectByName('cotidiano'); if (L) L.visible = !v; }
  function off() { on = false; phase = 'off'; kit.visible = false; lit = tone = 0; signed = sweep = -1; spot = null; for (const n of KEYS) if (from?.mode !== 'free' || n !== 'd') rig.cur[n] = rig.des[n]; rig.enabled = true; const f = gone; gone = null; f?.(); wake(); }
  let gone = null, kept = null;

  return {
    get on() { return on; }, get phase() { return phase; }, get time() { return phase === 'fly' ? t : 0; }, get length() { return total(); },
    /** Carrega o que a jogada usa e adianta o detalhe de perto do estádio nas folgas. */
    async prepare(slot) { if (SHIRT.includes(slot)) await dress(); if (slot === 'training') await brandCT(); getStadium()?.warm?.(); },
    /** O espaço existe em 3D neste momento? */
    has: (slot, i = 0) => { try { return SHIRT.includes(slot) || !!locate(slot, i); } catch { return false; } },
    /** Vai até um espaço. o: { slot, index, now, next, side, won }: `now` e `next` são estados (ou só { sponsors }) de antes e depois do contrato. → { found, arrived } */
    async show(o) {
      await this.prepare(o.slot); if (dead) return { found: false, arrived: Promise.resolve() }; const first = !on || phase === 'leave';
      if (!on) { quiet(); kept = { mode: rig.mode, box: rig.box, des: { ...rig.des } }; on = true; kit.visible = true; } else if (phase === 'leave') { const f = gone; gone = null; f?.(); } rig.mode = 'show'; rig.enabled = false; rig.vel.x = rig.vel.z = 0; strip(); arrive?.(); arrive = null;
      won = !!o.won; tone = won ? 1 : 0; signed = sweep = -1; looks = { now: brandingOf(o.now, 'club'), next: o.next ? brandingOf(o.next, 'club') : null }; side = o.side === 'now' || !looks.next ? 'now' : 'next'; shown = ''; spot = locate(o.slot, o.index | 0);
      if (spot?.body) { const b = spot.body, [x, z] = spot.at; cast.group.visible = true; cast.setActive(0, true); cast.place(0, x - STADIUM.x, z - STADIUM.z, b.back ? Math.PI : 0); cast.setStance(0, b.back || spot.slot === 'sleeve' ? 'play' : 'lineup'); /* perfilado põe as mãos para trás e cobriria as costas e a manga */ }
      phase = 'fly'; if (spot) { getStadium().setSponsors(looks[side]); apply(side, true); keyed = ads()?.key; seat(); } plan(first); const found = !!spot, arrived = phase === 'fly' ? new Promise((res) => { arrive = res; }) : Promise.resolve(); wake(); return { found, arrived };
    },
    /** 'now' (como está) ou 'next' (como fica). */
    look(which) { if (!on || phase === 'leave' || which === side) return; side = which === 'next' && looks.next ? 'next' : 'now'; apply(side, true); keyed = ads()?.key; if (!reduced && phase === 'hold') sweep = 0; wake(); },
    /** Px da janela cobertos pelo cartão e pelo que mais estiver por cima. */
    setArea(a) { const n = { top: +a.top || 0, right: +a.right || 0, bottom: +a.bottom || 0, left: +a.left || 0 }; if (Object.keys(n).every((k) => Math.abs(n[k] - area[k]) < 1) && kept?.w === rig.w && kept?.h === rig.h) return; area = n; if (kept) { kept.w = rig.w; kept.h = rig.h; } if (on && phase !== 'leave') { wide = whole(); home = closeUp(); if (phase === 'hold' && reduced) land(); } wake(); },
    /** Pula para o fim da jogada. */
    skip() { if (on && phase === 'fly') { land(); lit = spot ? 1 : 0; wake(); } },
    /** Contrato assinado: a placa acende, um clarão curto e, na camisa, o jogador comemora. now: o estado já com o contrato. */
    sign(now) { if (!on || phase === 'leave') return; if (phase === 'fly') this.skip(); looks = { now: brandingOf(now, 'club'), next: null }; side = 'now'; won = true; signed = 0; if (!reduced) sweep = 0; apply('now', true); keyed = ads()?.key; if (spot?.body && !reduced) try { cast.act(0, spot.body.back ? 'clap' : 'kiss-badge'); } catch { /* sem o gesto, fica parado */ } wake(); },
    /** Devolve a câmera para onde estava. Resolve quando ela chega. */
    close({ instant = false } = {}) {
      if (!on) return Promise.resolve(); if (phase === 'leave' && instant) { off(); return Promise.resolve(); } if (phase === 'leave') return new Promise((r) => { const f = gone; gone = () => { f?.(); r(); }; }); strip(); arrive?.(); arrive = null; from = { ...read(), mode: kept?.mode }; rig.mode = kept?.mode || 'all'; if (kept?.box) rig.box = kept.box; getStadium()?.setSponsors(brandingOf(getState(), 'club')); if (rig.mode === 'free' && kept) Object.assign(rig.des, kept.des); else rig.des.y = 0; rig.des.fov = WIDE.fov; rig.relayout(); resume(); rig.enabled = true; frame.visible = glow.visible = floor.visible = false;
      phase = 'leave'; t = 0; const p = new Promise((r) => { gone = r; }); if (instant || reduced) { t = 1e9; off(); } wake(); return p;
    },
    update,
    /** Bancada: vai para o instante `s` da jogada (ou o fim, com Infinity), sem depender do relógio. */
    seek(s) { if (phase === 'hold' && s < total()) { phase = 'fly'; } if (s >= total()) { if (phase === 'fly') land(); lit = spot ? 1 : 0; clock = 1.3; } else { t = s; } update(0); },
    debug: () => ({ phase, t, lit, spot: spot && { slot: spot.slot, key: spot.key, s: spot.s, c: spot.c.toArray().map((v) => +v.toFixed(2)), n: spot.n.toArray().map((v) => +v.toFixed(2)), w: +spot.w.toFixed(2), h: +spot.h.toFixed(2) }, home, wide, led: led && { k: led.k, cell: led.cell }, total: total() }),
    parts: (test = () => true) => [...faces(test), ...ledParts()].map((f) => ({ key: f.key || `led${f.s}`, c: f.c.toArray().map((v) => +v.toFixed(1)), n: [f.n.x, f.n.z].map((v) => +v.toFixed(2)), w: +f.w.toFixed(2), h: +f.h.toFixed(2) })),
    dispose() { if (dead) return; dead = true; strip(); on = false; world.remove(kit); for (const m of [veil, frame, glow, floor]) { m.geometry.dispose(); m.material.dispose(); } if (cast) { world.remove(cast.group); cast.dispose?.(); } vest?.dispose(); },
  };
}
