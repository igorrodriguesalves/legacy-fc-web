// O desenho do retrato: um SVG gerado por conta, em texto, a partir da aparência (face-look.js). Sem DOM, sem imagem, sem WebGL.
// Formas simples, cor chapada e uma sombra por volume, para conversar com o boneco 3D e com o vidro da interface.
// Nenhum id dentro do SVG (nada de gradiente nem recorte): o mesmo texto pode aparecer mil vezes na página sem um pisar no outro.
// A moldura arredondada e o fundo de vidro são do CSS (css/rostos.css); com `bg` o próprio desenho pinta o fundo (folha de conferência, exportação).
//
// Quadro de 100 × 100: cabeça no meio, olhos perto de y = 46, queixo perto de y = 70, ombros embaixo.
//   crop 'bust'  o quadro inteiro (cartão, ficha, conversa)
//   crop 'close' só a cabeça, para linha de lista (24 a 40 px)
//   crop 'head'  cabeça e pescoço sem ombros nem fundo, para pôr em cima de outro corpo

// ---------- cor ----------
const rgb = (hex) => { let x = String(hex || '#888').replace('#', ''); if (x.length === 3) x = x.replace(/./g, '$&$&'); const n = parseInt(x, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hx = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hx(A.map((v, i) => v + (B[i] - v) * t)); };
const mul = (a, k) => { const A = rgb(a), K = Array.isArray(k) ? k : [k, k, k]; return hx(A.map((v, i) => v * K[i])); };
const light = (hex) => { const [r, g, b] = rgb(hex); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
/** Distância entre duas cores, 0 a 1 (mesma régua de `kits()` na partida, sem a raiz). */
const far = (a, b) => { const A = rgb(a), B = rgb(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / 441; };

// ---------- traço ----------
/** Número de atributo com duas casas. Conta que não fecha vira 0: um rosto nunca escreve NaN no SVG. */
const n2 = (v) => { if (!Number.isFinite(v)) return '0'; const s = (Math.round(v * 100) / 100).toString(); return s === '-0' ? '0' : s; };
const pt = (p) => `${n2(p[0])} ${n2(p[1])}`;
/** Curva suave por todos os pontos (Catmull-Rom em Bézier). Devolve "x y C…" sem o M, para emendar caminhos. */
function curve(P, closed = false) {
  const n = P.length, at = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]); let d = pt(P[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2); d += `C${n2(b[0] + (c[0] - a[0]) / 6)} ${n2(b[1] + (c[1] - a[1]) / 6)} ${n2(c[0] - (e[0] - b[0]) / 6)} ${n2(c[1] - (e[1] - b[1]) / 6)} ${pt(c)}`; }
  return d;
}
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
const line = (d, stroke, w, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n2(w)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const op = (v) => ` opacity="${n2(v)}"`;
const X = (x) => 50 + x;
const mirror = (R) => [...R.slice(1).reverse().map(([x, y]) => [-x, y]), ...R];      // lado direito de cima para baixo → contorno da esquerda para a direita
const abs = (P) => P.map(([x, y]) => [X(x), y]);
const fr = (v) => v - Math.floor(v);

// ---------- expressões ----------
// smile -1..1 (canto da boca), open 0..1, teeth: '' | 'top' | 'grit', lid 0..1 (pálpebra de cima), low 0..1 (de baixo, quem sorri aperta o olho),
// eyes: '' | 'arc' (fechado de riso) | 'shut' (apertado de dor), in/out: ponta de dentro e de fora da sobrancelha (+ desce), lift: sobe a sobrancelha, gx/gy: para onde olha
export const MOODS = {
  neutral: { label: 'Tranquilo', smile: 0.18, open: 0, lid: 0.16, low: 0, in: 0.2, out: 0.5, lift: 0 },
  happy: { label: 'Contente', smile: 0.95, open: 0.5, teeth: 'top', lid: 0.14, low: 0.3, in: -0.2, out: 0.4, lift: 0.7, blush: 1 },
  elated: { label: 'Eufórico', smile: 1, open: 1, teeth: 'top', eyes: 'arc', in: -0.6, out: 0.2, lift: 2, blush: 1 },
  serious: { label: 'Sério', smile: -0.12, open: 0, lid: 0.22, low: 0, in: 0.9, out: 0.2, lift: -0.5 },
  upset: { label: 'Contrariado', smile: -0.72, open: 0, lid: 0.3, low: 0.1, in: 1.8, out: -0.3, lift: -1 },
  angry: { label: 'Bravo', smile: -0.75, open: 0.22, teeth: 'grit', lid: 0.34, low: 0.22, in: 2.9, out: -1.3, lift: -1.5, crease: 1 },
  sad: { label: 'Abatido', smile: -0.8, open: 0, lid: 0.36, low: 0, in: -2.3, out: 1.5, lift: 0.3, gy: 0.9 },
  tired: { label: 'Cansado', smile: -0.3, open: 0.3, lid: 0.56, low: 0.1, in: -0.9, out: 1.1, lift: 0, gy: 0.5, bags: 1, sweat: 1 },
  pain: { label: 'Com dor', smile: -0.6, open: 0.5, teeth: 'grit', eyes: 'shut', in: 2.4, out: -0.6, lift: -1.2, crease: 1, sweat: 1 },
  wary: { label: 'Desconfiado', smile: -0.25, open: 0, lid: 0.42, low: 0.3, in: 1.3, out: 0.1, lift: -1, gx: 1, skew: 1, brow2: { in: -0.4, out: 0.3, lift: 2.4 } },
};
/** Nome de ícone do humor do kit (moodOf) → expressão. */
export const MOOD_OF_ICON = { angry: 'angry', frown: 'upset', meh: 'neutral', smile: 'happy', laugh: 'elated' };

// ---------- medidas da cabeça ----------
function measure(L) {
  const wide = fr((L.seed ?? 0.5) * 5.7), squat = fr((L.seed ?? 0.5) * 3.1), kid = L.age != null && L.age <= 19, fem = L.female;
  const hw = 19.4 + 3 * wide - (fem ? 0.9 : 0), T = 17.6 + 1.5 * squat, cy = 70.6 - 1.1 * squat + (L.jawLen - 0.5) * 2.2 - (kid ? 0.7 : 0);
  const jw = hw * (0.67 + 0.23 * L.jaw - (fem ? 0.05 : 0) + (kid ? 0.02 : 0)), jy = 60.8 + L.jaw * 2, cw = 3.8 + 6.4 * L.chin - (fem ? 1.2 : 0);
  const ey = 45.6 + (kid ? 0.6 : 0), ex = hw * (0.425 + 0.05 * L.eyeGap), ny = ey + 9.4 + L.noseLen * 2.1, my = Math.min(cy - 5.6, ny + 5.4 + (cy - 70) * 0.25), HL = T + 9.4 + (L.forehead - 0.5) * 2.4;
  return { hw, T, cy, jw, jy, cw, ey, ex, ny, my, HL, nw: fem ? Math.max(7.8, jw * 0.58) : Math.max(8.6, jw * 0.64), kid, fem, sb: 47.6, ck: 0.93 + 0.07 * L.cheek };
}
/** Lado direito do contorno do rosto, do topo ao queixo (x a partir do eixo). */
const sideOf = (g) => [[0, g.T], [g.hw * 0.62, g.T + 3], [g.hw * 0.955, g.T + 11.5], [g.hw, 42.5], [g.hw * g.ck, 52.5], [g.jw, g.jy], [g.cw, g.cy - 1.3], [0, g.cy]];
/** Arco por fora do crânio, com folga th, da esquerda à direita, descendo até y em cada lado. */
function arc(g, th, y, lift = 0) {
  const R = [[0, g.T - th - lift], [g.hw * 0.62 + th * 0.62, g.T + 3 - th * 0.74 - lift * 0.85], [g.hw * 0.955 + th * 0.93, g.T + 11.5 - th * 0.28 - lift * 0.3], [g.hw + th, 36]];
  if (y > 37) R.push([g.hw * 0.995 + th * 0.9, y]); else R[3][1] = y;
  return abs(mirror(R));
}
/** Linha do cabelo na testa, da direita para a esquerda, do pé da costeleta de um lado ao do outro. kind: 0 redonda, 1 reta, 2 bico de viúva. */
function hairline(g, kind = 0, sb = g.sb, up = 0) {
  const H = g.HL - up, R = kind === 1 ? [[0, H + 0.4], [g.hw * 0.5, H + 0.5], [g.hw * 0.76, H + 2.2], [g.hw * 0.85, H + 8.5], [g.hw * 0.875, sb]] : kind === 2 ? [[0, H + 1.9], [g.hw * 0.3, H - 0.3], [g.hw * 0.62, H + 1.6], [g.hw * 0.8, H + 6], [g.hw * 0.86, H + 10.5], [g.hw * 0.875, sb]] : [[0, H], [g.hw * 0.42, H + 0.8], [g.hw * 0.72, H + 3.6], [g.hw * 0.84, H + 9.2], [g.hw * 0.875, sb]];
  return abs(mirror(R)).reverse();
}
/** Touca de cabelo entre o arco de fora e a linha da testa. */
const cap = (g, th, kind, sb = g.sb, up = 0, lift = 0) => `M${curve(arc(g, th, sb, lift))}L${curve(hairline(g, kind, sb, up))}Z`;
/** Contorno em gomos (cachos, black): arcos pequenos em volta de uma elipse, do ângulo a0 ao a1 (graus, 0 = topo, sentido horário). */
function puffs(cx, cy, rx, ry, n, a0 = -180, a1 = 180, k = 0.62) {
  const P = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; P.push([cx + Math.sin(a) * rx, cy - Math.cos(a) * ry]); }
  let d = `M${pt(P[0])}`; for (let i = 1; i < P.length; i++) { const r = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) * k; d += `A${n2(r)} ${n2(r)} 0 0 1 ${pt(P[i])}`; } return d;
}

// ---------- cabelo ----------
/** Devolve { back, front }: o que fica atrás da cabeça e o que fica por cima da testa. */
function hair(L, g, C, d) {
  const B = [], F = [], st = L.style, hc = C.hair, ps = L.side, hl = L.line, fadeK = L.fade > 0.3 ? L.fade * 0.6 : 0, sb = L.beard === 2 ? 51 : g.sb;
  const shine = (th, k = 0.14) => { if (d > 0) F.push(line(`M${n2(X(-g.hw * 0.78))} ${n2(g.T + 5.5 - th)}Q${n2(X(-g.hw * 0.42))} ${n2(g.T - 1 - th)} ${n2(X(g.hw * 0.08))} ${n2(g.T - 1.4 - th)}`, '#fff', 2.1, op(k))); };
  /** Laterais passadas na máquina: a pele aparece por baixo do cabelo. */
  const fade = (th, k = fadeK) => { if (k <= 0) return; const c = mix(C.skin, C.shade, 0.35); for (const q of [-1, 1]) for (const [top, o] of [[g.T + 13.5, 0.5], [g.HL + 9, 0.6]]) F.push(path(`M${n2(X(q * (g.hw * 0.995 + th * 0.9)))} ${n2(sb)}L${n2(X(q * (g.hw * 0.975 + th * 0.9)))} ${n2(top + 2)}L${n2(X(q * g.hw * 0.86))} ${n2(top)}L${n2(X(q * g.hw * 0.875))} ${n2(sb)}Z`, c, op(k * o))); };
  /** Fios brancos nas têmporas de quem passou dos 32. */
  const grey = (th) => { const k = C.grey; if (k <= 0 || st === 'bald') return; for (const q of [-1, 1]) F.push(path(`M${n2(X(q * (g.hw * 0.995 + th * 0.9)))} ${n2(sb)}L${n2(X(q * (g.hw * 0.985 + th * 0.9)))} ${n2(g.HL + 10.5)}Q${n2(X(q * g.hw * 0.9))} ${n2(g.HL + 8)} ${n2(X(q * g.hw * 0.852))} ${n2(g.HL + 9.6)}L${n2(X(q * g.hw * 0.875))} ${n2(sb)}Z`, '#c4c0b9', op(0.16 + k * 0.5))); };

  if (st === 'bald') {
    if (!C.pale && d > 0) for (const q of [-1, 1]) F.push(path(`M${n2(X(q * (g.hw + 0.2)))} ${n2(g.sb)}L${n2(X(q * (g.hw * 0.955 + 0.2)))} ${n2(g.T + 13)}L${n2(X(q * g.hw * 0.84))} ${n2(g.HL + 8)}L${n2(X(q * g.hw * 0.875))} ${n2(g.sb)}Z`, C.hairN, op(0.16)));
    F.push(path(`M${n2(X(-g.hw * 0.7))} ${n2(g.T + 8)}Q${n2(X(-g.hw * 0.5))} ${n2(g.T + 1.6)} ${n2(X(-g.hw * 0.02))} ${n2(g.T + 2.2)}Q${n2(X(-g.hw * 0.4))} ${n2(g.T + 3.6)} ${n2(X(-g.hw * 0.7))} ${n2(g.T + 8)}Z`, '#fff', op(0.2)));
  } else if (st === 'buzz') { F.push(path(cap(g, 0.8, hl === 2 ? 0 : hl, sb), mix(hc, C.skin, 0.36))); fade(0.8, fadeK * 0.8); grey(0.8); }
  else if (st === 'short') {
    F.push(path(cap(g, 2.3, hl, sb), hc)); fade(2.3); grey(2.3); shine(2.3);
  } else if (st === 'quiff') {
    F.push(path(cap(g, 1.7, 1, sb), hc)); fade(1.7); grey(1.7);
    const a = g.hw * 0.8, H = g.HL, T = g.T;
    F.push(path(`M${n2(X(-a))} ${n2(H + 4)}C${n2(X(-g.hw * 0.98))} ${n2(T + 1)} ${n2(X(-g.hw * 0.5 + ps * 2))} ${n2(T - 7)} ${n2(X(ps * 3.5))} ${n2(T - 8)}C${n2(X(g.hw * 0.55 + ps * 2))} ${n2(T - 7.6)} ${n2(X(g.hw * 0.99))} ${n2(T + 1)} ${n2(X(a))} ${n2(H + 4)}Q${n2(X(g.hw * 0.42))} ${n2(H - 1.8)} ${n2(X(ps * 2))} ${n2(H + 0.4)}Q${n2(X(-g.hw * 0.42))} ${n2(H - 1.6)} ${n2(X(-a))} ${n2(H + 4)}Z`, hc));
    if (d > 0) F.push(line(`M${n2(X(-ps * g.hw * 0.5))} ${n2(H - 0.5)}Q${n2(X(-ps * g.hw * 0.25))} ${n2(T - 3.5)} ${n2(X(ps * g.hw * 0.25))} ${n2(T - 5.2)}`, '#fff', 1.8, op(0.16)));
  } else if (st === 'afro') {
    B.push(path(puffs(50, g.T + 11.5, g.hw + 8.6, 23.5, 15) + 'Z', hc));
    F.push(path(cap(g, 3, 0, g.sb + 1), hc));
    if (d > 0) F.push(line(puffs(50, g.T + 11.5, g.hw + 5.4, 20.4, 5, -78, -18).replace(/^M/, 'M'), '#fff', 1.5, op(0.13)));
  } else if (st === 'long') {
    const w = g.hw + 3.4;
    B.push(path(`M${n2(X(-w))} 33Q${n2(X(-w - 4.6))} 60 ${n2(X(-w - 0.8))} 85Q${n2(X(-w + 5))} 90 ${n2(X(-w + 9))} 85L${n2(X(w - 9))} 85Q${n2(X(w - 5))} 90 ${n2(X(w + 0.8))} 85Q${n2(X(w + 4.6))} 60 ${n2(X(w))} 33Z`, mul(hc, 0.86)));
    const H = g.HL, R = [[ps * 1.6, H - 0.6], [g.hw * 0.56, H + 4.6], [g.hw * 0.86, H + 13.5], [g.hw * 0.95, 56]], Lf = [[ps * 1.6, H - 0.6], [-g.hw * 0.56, H + 4.6], [-g.hw * 0.86, H + 13.5], [-g.hw * 0.95, 56]];
    F.push(path(`M${curve(arc(g, 3.3, 56))}L${curve(abs(R.slice().reverse()))}L${curve(abs(Lf).slice(1))}Z`, hc));
    if (d > 0) F.push(line(`M${n2(X(ps * 1.6))} ${n2(H - 0.6)}Q${n2(X(ps * 1.9))} ${n2(g.T + 2)} ${n2(X(ps * 1.2))} ${n2(g.T - 2.6)}`, mul(hc, 0.6), 0.8, op(0.7)));
    shine(3.3);
  } else if (st === 'mohawk') {
    F.push(path(cap(g, 0.7, 1, sb), mix(hc, C.skin, 0.5))); grey(0.7);
    const H = g.HL, T = g.T;
    F.push(path(`M${n2(X(-4.6))} ${n2(H + 0.9)}Q${n2(X(-5.8))} ${n2(T + 2)} ${n2(X(-3.4))} ${n2(T - 6.4)}Q50 ${n2(T - 10.4)} ${n2(X(3.4))} ${n2(T - 6.4)}Q${n2(X(5.8))} ${n2(T + 2)} ${n2(X(4.6))} ${n2(H + 0.9)}Q50 ${n2(H + 2.6)} ${n2(X(-4.6))} ${n2(H + 0.9)}Z`, hc));
    if (d > 0) F.push(line(`M${n2(X(-1.8))} ${n2(H - 1)}L${n2(X(-1.4))} ${n2(T - 6)}`, '#fff', 1.3, op(0.16)));
  } else if (st === 'bun') {
    B.push(`<circle cx="50" cy="${n2(g.T - 5.2)}" r="6.3" fill="${hc}"/>`); if (d > 0) B.push(line(`M${n2(X(-3.6))} ${n2(g.T - 7)}Q${n2(X(-1.5))} ${n2(g.T - 10)} ${n2(X(2))} ${n2(g.T - 9.6)}`, '#fff', 1.3, op(0.16)));
    F.push(path(cap(g, 1.5, 0, sb), hc)); grey(1.5);
    if (d > 0) for (const k of [-0.5, 0, 0.5]) F.push(line(`M${n2(X(k * g.hw * 0.9))} ${n2(g.HL + 0.6 + Math.abs(k) * 2)}Q${n2(X(k * g.hw * 0.7))} ${n2(g.T + 2)} ${n2(X(k * g.hw * 0.32))} ${n2(g.T - 0.6)}`, mul(hc, 0.55), 0.7, op(0.55)));
  } else if (st === 'braids') {
    for (const q of [-1, 1]) for (let k = 0; k < 2; k++) { const x = X(q * (g.nw + 2.2 + k * 3.6)); for (let i = 0; i < 4 - k; i++) B.push(`<circle cx="${n2(x + q * i * 0.3)}" cy="${n2(61.5 + i * 3.4)}" r="2" fill="${i % 2 ? mul(hc, 0.8) : hc}"/>`); }
    F.push(path(cap(g, 1.5, 0, sb), hc));
    const lanes = d > 0 ? [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5] : [-1.5, -0.5, 0.5, 1.5];
    for (const k of lanes) { const u = k / 3; F.push(line(`M${n2(X(u * g.hw * 0.86))} ${n2(g.HL + 0.9 + u * u * 4.4)}Q${n2(X(u * g.hw * 0.8))} ${n2(g.T + 4 + u * u * 4)} ${n2(X(u * g.hw * 0.5))} ${n2(g.T - 0.4 + u * u * 3)}`, mix(C.skin, '#2a1810', 0.3), d > 0 ? 0.95 : 1.3, op(0.8))); }
  } else if (st === 'dreads') {
    const rope = (x0, y0, x1, y1, w, c) => line(`M${n2(x0)} ${n2(y0)}Q${n2((x0 + x1) / 2 + (x1 > 50 ? 1.6 : -1.6))} ${n2((y0 + y1) / 2)} ${n2(x1)} ${n2(y1)}`, c, w);
    for (const q of [-1, 1]) { B.push(rope(X(q * (g.hw - 3)), g.T + 16, X(q * (g.hw - 4.5)), 74, 4.2, mul(hc, 0.78))); B.push(rope(X(q * (g.hw + 0.6)), g.T + 14, X(q * (g.hw + 2.4)), 71 + q, 4.4, hc)); B.push(rope(X(q * (g.hw + 3)), g.T + 12, X(q * (g.hw + 6)), 64 - q, 4.2, mul(hc, 0.9))); }
    F.push(path(cap(g, 3.4, 0, g.sb + 1.5), hc));
    for (const q of [-1, 1]) F.push(rope(X(q * (g.hw * 0.9)), g.HL + 6, X(q * (g.hw + 1.2)), 58.5 + q * 1.5, 3.8, hc));
    if (d > 0) for (const k of [-0.66, -0.22, 0.22, 0.66]) F.push(line(`M${n2(X(k * g.hw * 0.95))} ${n2(g.HL + 1.6 + Math.abs(k) * 3)}Q${n2(X(k * g.hw * 1.02))} ${n2(g.T + 2)} ${n2(X(k * g.hw * 0.6))} ${n2(g.T - 2.6)}`, mul(hc, 0.55), 0.9, op(0.6)));
    shine(3.4, 0.1);
  } else if (st === 'curly') {
    B.push(path(puffs(50, g.T + 7.5, g.hw + 3.2, 14.8, 11) + 'Z', hc));
    const H = g.HL, P = hairline(g, 0, sb);
    F.push(path(`M${curve(arc(g, 2.6, sb))}L${curve(P)}Z`, hc)); fade(2.6); grey(2.6);
    F.push(path(puffs(50, H + 1.4, g.hw * 0.74, 3.4, 5, -90, 90, 0.56) + `L${n2(X(g.hw * 0.72))} ${n2(H - 3)}L${n2(X(-g.hw * 0.72))} ${n2(H - 3)}Z`, hc));
    if (d > 0) for (const [x, y] of [[-0.5, -3.4], [-0.1, -5.4], [0.34, -4], [-0.72, 0.4]]) F.push(line(`M${n2(X(x * g.hw))} ${n2(g.T + y + 2)}q1.6 -2.4 3.6 -0.6`, '#fff', 1.1, op(0.16)));
  } else if (st === 'side') {
    F.push(path(cap(g, 2.5, 0, sb), hc)); grey(2.5);
    const H = g.HL, T = g.T, w = g.hw;
    F.push(path(`M${n2(X(-ps * w * 0.5))} ${n2(H - 1.4)}Q${n2(X(ps * w * 0.16))} ${n2(H + 4.6)} ${n2(X(ps * w * 0.84))} ${n2(H + 9.4)}L${n2(X(ps * (w + 2.5)))} ${n2(H + 7)}C${n2(X(ps * (w + 2.4)))} ${n2(T + 2)} ${n2(X(ps * w * 0.44))} ${n2(T - 5.6)} ${n2(X(-ps * w * 0.2))} ${n2(T - 4)}Q${n2(X(-ps * w * 0.62))} ${n2(T - 0.4)} ${n2(X(-ps * w * 0.5))} ${n2(H - 1.4)}Z`, hc));
    if (d > 0) { F.push(line(`M${n2(X(-ps * w * 0.36))} ${n2(H - 1.6)}Q${n2(X(ps * w * 0.2))} ${n2(T - 1.4)} ${n2(X(ps * w * 0.78))} ${n2(T + 4.6)}`, '#fff', 1.7, op(0.15))); F.push(line(`M${n2(X(-ps * w * 0.5))} ${n2(H - 1.4)}Q${n2(X(-ps * w * 0.56))} ${n2(T + 1)} ${n2(X(-ps * w * 0.34))} ${n2(T - 2.6)}`, mul(hc, 0.55), 0.8, op(0.6))); }
  } else if (st === 'receding') {
    for (const q of [-1, 1]) F.push(path(`M${n2(X(q * g.hw * 0.875))} ${n2(sb)}L${n2(X(q * (g.hw + 1.3)))} ${n2(sb)}C${n2(X(q * (g.hw + 2)))} 38 ${n2(X(q * (g.hw * 0.98 + 1.6)))} ${n2(g.T + 12.5)} ${n2(X(q * (g.hw * 0.72 + 1.2)))} ${n2(g.T + 4.8)}Q${n2(X(q * g.hw * 0.66))} ${n2(g.T + 9.5)} ${n2(X(q * g.hw * 0.79))} ${n2(g.T + 15.5)}Q${n2(X(q * g.hw * 0.87))} ${n2(g.HL + 10.5)} ${n2(X(q * g.hw * 0.875))} ${n2(sb)}Z`, hc));
    F.push(path(`M${n2(X(-g.hw * 0.6))} ${n2(g.T + 3.6)}Q50 ${n2(g.T - 2.4)} ${n2(X(g.hw * 0.6))} ${n2(g.T + 3.6)}Q50 ${n2(g.T + 1.2)} ${n2(X(-g.hw * 0.6))} ${n2(g.T + 3.6)}Z`, hc, op(0.5)));
    grey(1.3);
  } else if (st === 'flattop') {
    F.push(path(cap(g, 1.4, 1, sb), hc)); fade(1.4); grey(1.4);
    const H = g.HL, T = g.T, w = g.hw;
    F.push(path(`M${n2(X(-w * 0.84))} ${n2(H + 3.2)}L${n2(X(-w * 0.95))} ${n2(T + 1.6)}Q${n2(X(-w * 0.96))} ${n2(T - 5.6)} ${n2(X(-w * 0.64))} ${n2(T - 5.9)}L${n2(X(w * 0.64))} ${n2(T - 5.9)}Q${n2(X(w * 0.96))} ${n2(T - 5.6)} ${n2(X(w * 0.95))} ${n2(T + 1.6)}L${n2(X(w * 0.84))} ${n2(H + 3.2)}Q50 ${n2(H - 1.6)} ${n2(X(-w * 0.84))} ${n2(H + 3.2)}Z`, hc));
    if (d > 0) F.push(line(`M${n2(X(-w * 0.6))} ${n2(T - 3.4)}L${n2(X(w * 0.2))} ${n2(T - 3.4)}`, '#fff', 1.6, op(0.14)));
  } else if (st === 'fringe') {
    F.push(path(cap(g, 2.6, 0, sb), hc)); grey(2.6);
    const H = g.HL, w = g.hw;
    F.push(path(`M${n2(X(-w * 0.9))} ${n2(H + 8)}Q${n2(X(-w * 0.52 + ps))} ${n2(H + 3.2)} ${n2(X(ps * 2))} ${n2(H + 5.6)}Q${n2(X(w * 0.52 + ps))} ${n2(H + 3.2)} ${n2(X(w * 0.9))} ${n2(H + 8)}L${n2(X(w * 0.88))} ${n2(H - 0.6)}Q50 ${n2(H - 4.4)} ${n2(X(-w * 0.88))} ${n2(H - 0.6)}Z`, hc));
    if (d > 0) { for (const k of [-0.5, 0, 0.5]) F.push(line(`M${n2(X(k * w * 0.9 + ps * 1.4))} ${n2(H + 4.4 + Math.abs(k) * 2.2)}L${n2(X(k * w * 0.7))} ${n2(H - 1.6)}`, mul(hc, 0.55), 0.7, op(0.5))); shine(2.6); }
  } else if (st === 'locs') {
    const T = g.T;
    for (const [a, len] of [[-70, 7.5], [-38, 9], [-8, 9.6], [24, 9], [58, 7.8]]) { const r = a * Math.PI / 180; B.push(line(`M50 ${n2(T - 4)}L${n2(50 + Math.sin(r) * (len + 3.6))} ${n2(T - 4 - Math.cos(r) * (len + 1.5))}`, a % 3 ? hc : mul(hc, 0.82), 4)); }
    B.push(`<circle cx="50" cy="${n2(T - 3.6)}" r="6" fill="${hc}"/>`);
    F.push(path(cap(g, 2, 0, sb), hc));
    if (d > 0) for (const k of [-0.66, -0.22, 0.22, 0.66]) F.push(line(`M${n2(X(k * g.hw * 0.92))} ${n2(g.HL + 1.4 + Math.abs(k) * 3)}Q${n2(X(k * g.hw * 0.86))} ${n2(T + 2.4)} ${n2(X(k * g.hw * 0.34))} ${n2(T - 1.4)}`, mul(hc, 0.55), 0.9, op(0.6)));
  } else if (st === 'fauxhawk') {
    F.push(path(cap(g, 1.7, 1, sb), hc)); fade(1.7); grey(1.7);
    const H = g.HL, T = g.T, w = g.hw;
    F.push(path(`M${n2(X(-w * 0.52))} ${n2(H + 1.8)}Q${n2(X(-w * 0.46))} ${n2(T - 1.6)} ${n2(X(-3))} ${n2(T - 6.4)}Q50 ${n2(T - 8.4)} ${n2(X(3))} ${n2(T - 6.4)}Q${n2(X(w * 0.46))} ${n2(T - 1.6)} ${n2(X(w * 0.52))} ${n2(H + 1.8)}Q50 ${n2(H - 0.8)} ${n2(X(-w * 0.52))} ${n2(H + 1.8)}Z`, hc));
    if (d > 0) F.push(line(`M${n2(X(-w * 0.2))} ${n2(H - 0.6)}Q${n2(X(-w * 0.12))} ${n2(T - 3)} ${n2(X(-0.6))} ${n2(T - 5.6)}`, '#fff', 1.5, op(0.15)));
  } else if (st === 'cap') {
    for (const q of [-1, 1]) F.push(path(`M${n2(X(q * g.hw * 0.875))} ${n2(sb)}L${n2(X(q * (g.hw + 1.1)))} ${n2(sb)}L${n2(X(q * (g.hw + 1.2)))} ${n2(g.HL + 4)}L${n2(X(q * g.hw * 0.83))} ${n2(g.HL + 4)}Z`, hc));
  }
  if (L.headband && st !== 'cap') F.push(path(`M${n2(X(-g.hw - 1.5))} ${n2(g.HL + 5.6)}Q50 ${n2(g.HL - 1.4)} ${n2(X(g.hw + 1.5))} ${n2(g.HL + 5.6)}L${n2(X(g.hw + 1.5))} ${n2(g.HL + 9.2)}Q50 ${n2(g.HL + 2.4)} ${n2(X(-g.hw - 1.5))} ${n2(g.HL + 9.2)}Z`, C.band));
  if (st === 'cap' || L.cap) {
    const cc = L.cap || C.shirt, H = g.HL, T = g.T, w = g.hw, dk = mul(cc, 0.74);
    F.push(path(`M${curve(arc(g, 2.3, H + 4.2))}Q50 ${n2(H - 0.8)} ${n2(X(-w - 2.07))} ${n2(H + 4.2)}Z`, cc));
    if (d > 0) { F.push(line(`M50 ${n2(T - 1.8)}L50 ${n2(H + 1.6)}`, dk, 0.8, op(0.7))); F.push(path(`M${n2(X(-w * 0.7))} ${n2(T + 9)}Q${n2(X(-w * 0.5))} ${n2(T + 1.4)} ${n2(X(-w * 0.04))} ${n2(T + 0.4)}Q${n2(X(-w * 0.4))} ${n2(T + 3.6)} ${n2(X(-w * 0.7))} ${n2(T + 9)}Z`, '#fff', op(0.2))); }
    F.push(`<circle cx="50" cy="${n2(T + 6.6)}" r="3.5" fill="${C.trim}"/>`);
    F.push(path(`M${n2(X(-w - 2.6))} ${n2(H + 3.6)}Q50 ${n2(H - 2.4)} ${n2(X(w + 2.6))} ${n2(H + 3.6)}Q${n2(X(w + 4.2))} ${n2(H + 7.6)} ${n2(X(w - 0.6))} ${n2(H + 7.8)}Q50 ${n2(H + 3)} ${n2(X(-w + 0.6))} ${n2(H + 7.8)}Q${n2(X(-w - 4.2))} ${n2(H + 7.6)} ${n2(X(-w - 2.6))} ${n2(H + 3.6)}Z`, dk));
    F.push(path(`M${n2(X(-w + 0.6))} ${n2(H + 7.8)}Q50 ${n2(H + 3)} ${n2(X(w - 0.6))} ${n2(H + 7.8)}Q50 ${n2(H + 6.4)} ${n2(X(-w + 0.6))} ${n2(H + 7.8)}Z`, '#000', op(0.16)));
  }
  return { back: B.join(''), front: F.join('') };
}

// ---------- barba ----------
function beard(L, g, C, d) {
  const b = L.beard; if (!b) return ''; const S = sideOf(g), bc = C.beard, my = g.my, mw = C.mw, ny = g.ny;
  const tash = (k = 1, c = bc, o = 1) => path(`M50 ${n2(ny + 2.5)}C${n2(X(mw * 0.6))} ${n2(ny + 1.7)} ${n2(X(mw + 1.4 * k))} ${n2(my - 2.4)} ${n2(X(mw + 2.2 * k))} ${n2(my + 0.6 * k)}C${n2(X(mw * 0.8))} ${n2(my - 1.3)} ${n2(X(mw * 0.3))} ${n2(my - 1.5)} 50 ${n2(my - 1.1)}C${n2(X(-mw * 0.3))} ${n2(my - 1.5)} ${n2(X(-mw * 0.8))} ${n2(my - 1.3)} ${n2(X(-mw - 2.2 * k))} ${n2(my + 0.6 * k)}C${n2(X(-mw - 1.4 * k))} ${n2(my - 2.4)} ${n2(X(-mw * 0.6))} ${n2(ny + 1.7)} 50 ${n2(ny + 2.5)}Z`, c, o < 1 ? op(o) : '');
  if (b === 4) return tash(1.25);
  if (b === 6) return [-1, 1].map((q) => path(`M${n2(X(q * g.hw * 0.875))} ${n2(g.sb - 0.6)}L${n2(X(q * (g.hw * 0.995 + 0.4)))} ${n2(g.sb - 0.6)}L${n2(X(q * (g.hw * 0.985 + 0.3)))} 53L${n2(X(q * (g.hw * g.ck * 0.985)))} 58.4Q${n2(X(q * (g.hw * g.ck - 2.6)))} 59 ${n2(X(q * (g.hw * g.ck - 3.6)))} 56.4Z`, bc)).join('');
  if (b === 5) { const o5 = [[g.hw * 0.99, 50], [g.hw * g.ck + 0.3, 54], [g.jw + 0.5, g.jy + 0.3], [g.cw + 0.3, g.cy - 0.9], [0, g.cy + 0.4]], i5 = [[g.hw * 0.875, 50], [g.hw * g.ck - 2.6, 54.4], [g.jw - 2.9, g.jy - 1.4], [g.cw - 0.4, g.cy - 4.3], [0, g.cy - 3.5]];
    const all = (R) => abs([...R, ...R.slice(0, -1).reverse().map(([x, y]) => [-x, y])]); return path(`M${curve(all(o5))}L${curve(all(i5).reverse())}Z`, bc); }
  if (b === 3) { const rx = mw + 4.3, top = ny + 2.6, bot = g.cy + 0.5; return path(`M50 ${n2(top)}C${n2(X(rx * 0.8))} ${n2(top)} ${n2(X(rx))} ${n2(my - 2)} ${n2(X(rx))} ${n2(my + 1)}C${n2(X(rx))} ${n2(bot - 3)} ${n2(X(rx * 0.6))} ${n2(bot)} 50 ${n2(bot)}C${n2(X(-rx * 0.6))} ${n2(bot)} ${n2(X(-rx))} ${n2(bot - 3)} ${n2(X(-rx))} ${n2(my + 1)}C${n2(X(-rx))} ${n2(my - 2)} ${n2(X(-rx * 0.8))} ${n2(top)} 50 ${n2(top)}ZM${n2(X(-mw - 0.9))} ${n2(my + 0.2)}Q50 ${n2(my + 6.6)} ${n2(X(mw + 0.9))} ${n2(my + 0.2)}Q50 ${n2(my - 2)} ${n2(X(-mw - 0.9))} ${n2(my + 0.2)}Z`, bc, ' fill-rule="evenodd"'); }
  // por fazer e cheia: do pé da costeleta, pelo maxilar, até o outro lado; por dentro, a bochecha e a boca ficam de fora
  const full = b === 2, e = full ? 1.1 : 0, y0 = full ? 49.5 : 51.5;
  const out = [[g.hw * 0.985 + e * 0.4, y0], [g.hw * 0.965 + e * 0.5, 54], [g.jw + e, g.jy + e * 0.4], [g.cw + e * 0.6, g.cy - 1.3 + e], [0, g.cy + e]], O = abs([...out, ...out.slice(0, -1).reverse().map(([x, y]) => [-x, y])]);
  const inn = [[g.hw * 0.86, y0], [g.hw * 0.7, 56.5], [mw + 3.4, my - 2.2], [mw * 0.75, ny + 2.4], [0, ny + 2.9]], I = abs([...inn, ...inn.slice(0, -1).reverse().map(([x, y]) => [-x, y])]).reverse();
  const hole = `M${n2(X(-mw - 0.6))} ${n2(my + 0.3)}Q50 ${n2(my + (full ? 5.4 : 6))} ${n2(X(mw + 0.6))} ${n2(my + 0.3)}Q50 ${n2(my - 2.2)} ${n2(X(-mw - 0.6))} ${n2(my + 0.3)}Z`;
  const body = `M${curve(O)}L${curve(I)}Z${hole}`;
  if (full) return path(body, bc, ' fill-rule="evenodd"') + (d > 0 ? line(`M${n2(X(-g.jw * 0.5))} ${n2(g.cy - 2.4)}Q50 ${n2(g.cy - 0.2)} ${n2(X(g.jw * 0.5))} ${n2(g.cy - 2.4)}`, '#fff', 1.2, op(0.08)) : '');
  return path(body, mix(bc, C.skin, 0.3), ` fill-rule="evenodd"${op(0.27)}`);
}

// ---------- olhos, sobrancelhas, nariz e boca ----------
const EYES = [[4.7, 3.15, 0.16], [4.3, 3.6, 0.1], [4.95, 2.5, 0.2], [4.6, 2.9, 0.27], [4.8, 3.3, 0.13], [4.5, 3, 0.18]];   // meia-largura, meia-altura, pálpebra em repouso
function eyes(L, g, C, m, d, live) {
  const [rx0, ry0, rest] = EYES[L.eye % EYES.length], k = (0.94 + 0.14 * L.eyeSize) * (g.kid ? 1.07 : 1) * (g.fem ? 1.05 : 1), rx = rx0 * k, ry = ry0 * k, tilt = (L.eyeTilt - 0.45) * 9, out = [];
  const lash = '#1d130e', lidC = mix(C.skin, C.shade, 0.55), iris = C.iris, lw = g.fem ? 1.45 : 1.1;
  for (const q of [-1, 1]) {
    const cx = X(q * g.ex), cy = g.ey, P = [], e = q > 0 && m.brow2 ? { ...m, ...m.brow2 } : m;
    if (m.eyes === 'arc') P.push(line(`M${n2(cx - rx)} ${n2(cy + 1)}Q${n2(cx)} ${n2(cy - ry * 1.7)} ${n2(cx + rx)} ${n2(cy + 1)}`, lash, 1.5));
    else if (m.eyes === 'shut') P.push(line(`M${n2(cx - q * rx)} ${n2(cy - 2.1)}L${n2(cx + q * rx * 0.75)} ${n2(cy + 0.2)}L${n2(cx - q * rx)} ${n2(cy + 2.3)}`, lash, 1.45));
    else {
      const t = Math.min(0.92, Math.max(rest, m.lid ?? 0) + (C.age > 40 ? 0.06 : 0)), s = m.low || 0, ir = Math.min(2.95, ry * 0.97), gx = (m.gx || 0) * (rx - ir - 0.5), gy = (m.gy || 0) * 0.6;
      const yt = cy - 2 * ry * (1 - 2 * t), yb = cy + 2 * ry * (1 - 1.6 * s);
      P.push(`<ellipse cx="${n2(cx)}" cy="${n2(cy)}" rx="${n2(rx)}" ry="${n2(ry)}" fill="${C.white}"/>`);
      P.push(`<circle cx="${n2(cx + gx)}" cy="${n2(cy + gy)}" r="${n2(ir)}" fill="${iris}"/>`);
      if (d > 0) P.push(`<circle cx="${n2(cx + gx)}" cy="${n2(cy + gy)}" r="${n2(ir * 0.5)}" fill="#130c09"/>`);
      if (d > 1) P.push(`<circle cx="${n2(cx + gx - 0.85)}" cy="${n2(cy + gy - 0.9)}" r="0.62" fill="#fff"${op(0.9)}/>`);
      P.push(path(`M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 0 1 ${n2(cx + rx)} ${n2(cy)}Q${n2(cx)} ${n2(yt)} ${n2(cx - rx)} ${n2(cy)}Z`, lidC));
      if (s > 0.05) P.push(path(`M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 0 0 ${n2(cx + rx)} ${n2(cy)}Q${n2(cx)} ${n2(yb)} ${n2(cx - rx)} ${n2(cy)}Z`, lidC));
      P.push(line(`M${n2(cx - rx - 0.35)} ${n2(cy + 0.15)}Q${n2(cx)} ${n2(yt)} ${n2(cx + rx + 0.35)} ${n2(cy + 0.15)}`, lash, lw));
      if (g.fem && d > 0) P.push(line(`M${n2(cx + q * (rx + 0.2))} ${n2(cy + 0.1)}l${n2(q * 1.5)} -1.3`, lash, 0.9));
      if (d > 0 && s > 0.05) P.push(line(`M${n2(cx - rx * 0.86)} ${n2(cy + 0.6)}Q${n2(cx)} ${n2(yb)} ${n2(cx + rx * 0.86)} ${n2(cy + 0.6)}`, C.shade, 0.7, op(0.7)));
      if (live) P.push(`<g class="rf-blink" opacity="0">${path(`M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 0 1 ${n2(cx + rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 0 1 ${n2(cx - rx)} ${n2(cy)}Z`, lidC)}${line(`M${n2(cx - rx)} ${n2(cy + 0.5)}Q${n2(cx)} ${n2(cy + ry * 1.25)} ${n2(cx + rx)} ${n2(cy + 0.5)}`, lash, lw)}</g>`);
    }
    if (m.bags && d > 0) P.push(line(`M${n2(cx - rx * 0.8)} ${n2(cy + ry + 1.5)}Q${n2(cx)} ${n2(cy + ry + 3.4)} ${n2(cx + rx * 0.8)} ${n2(cy + ry + 1.5)}`, C.shade, 0.9, op(0.75)));
    out.push(`<g transform="rotate(${n2(q * tilt)} ${n2(cx)} ${n2(cy)})">${P.join('')}</g>`);
    // sobrancelha
    const bw = (1.45 + 1.25 * fr((L.seed ?? 0.5) * 3.7)) * (g.fem ? 0.72 : 1) * (d === 0 ? 1.15 : 1), by = cy - ry - 3.5 - (e.lift || 0) - (L.browUp ?? 0.5) * 0.9, arch = 0.9 + 1.5 * L.browArch;
    out.push(line(`M${n2(cx - q * 5)} ${n2(by + (e.in || 0) * 0.8 + 0.5)}Q${n2(cx + q * 0.6)} ${n2(by - arch)} ${n2(cx + q * 5.5)} ${n2(by + (e.out || 0) * 0.8 + 0.4)}`, C.brow, bw));
  }
  if (m.crease && d > 0) out.push(line(`M${n2(X(-1.3))} ${n2(g.ey - 7.4)}l0.5 2.6M${n2(X(1.3))} ${n2(g.ey - 7.4)}l-0.5 2.6`, C.shade, 0.8, op(0.8)));
  if (L.glasses) {
    const gc = L.glasses === 'dark' ? '#14181c' : '#2a2f36', r = Math.max(rx + 1.9, 5.6), y = g.ey + 0.3;
    for (const q of [-1, 1]) out.push(`<rect x="${n2(X(q * g.ex) - r)}" y="${n2(y - r * 0.78)}" width="${n2(r * 2)}" height="${n2(r * 1.56)}" rx="${n2(L.glasses === 'round' ? r : 2.3)}" fill="${L.glasses === 'dark' ? '#10151a' : '#dff3ff'}" fill-opacity="${L.glasses === 'dark' ? 0.86 : 0.16}" stroke="${gc}" stroke-width="1.15"/>`);
    out.push(line(`M${n2(X(-g.ex) + r)} ${n2(y - 0.6)}Q50 ${n2(y - 2.2)} ${n2(X(g.ex) - r)} ${n2(y - 0.6)}M${n2(X(-g.ex) - r)} ${n2(y - 0.8)}L${n2(X(-g.hw - 0.6))} ${n2(y - 1.8)}M${n2(X(g.ex) + r)} ${n2(y - 0.8)}L${n2(X(g.hw + 0.6))} ${n2(y - 1.8)}`, gc, 1.05));
  }
  return out.join('');
}
function nose(L, g, C, d) {
  const w = 3.1 + 2.5 * L.nose + (g.kid ? -0.2 : 0), y = g.ny, dk = mix(C.skin, C.shade, 0.8), out = [];
  if (d > 0) out.push(line(`M${n2(X(1.5))} ${n2(g.ey + 2.4)}Q${n2(X(2.5))} ${n2(y - 4.6)} ${n2(X(w * 0.72))} ${n2(y - 1.5)}`, C.shade, 1.25, op(0.5)));
  out.push(line(`M${n2(X(-w))} ${n2(y - 1.1)}Q${n2(X(-w * 0.95))} ${n2(y + 1.5)} ${n2(X(-w * 0.34))} ${n2(y + 0.8)}Q50 ${n2(y + 2.1)} ${n2(X(w * 0.34))} ${n2(y + 0.8)}Q${n2(X(w * 0.95))} ${n2(y + 1.5)} ${n2(X(w))} ${n2(y - 1.1)}`, dk, d === 0 ? 1.7 : 1.35));
  if (d > 1) out.push(`<ellipse cx="${n2(X(-0.7))}" cy="${n2(y - 2.4)}" rx="1.5" ry="2" fill="#fff"${op(0.16)}/>`);
  return out.join('');
}
function mouth(L, g, C, m, d) {
  const mw = C.mw, my = g.my, sm = m.smile || 0, o = m.open || 0, sk = (m.skew || 0) * L.side, out = [], lipD = C.lipLine;
  if (m.teeth === 'grit') {
    const w = mw * 0.92, up = sm < 0 ? 1.2 : 0;
    out.push(path(`M${n2(X(-w))} ${n2(my + up)}Q50 ${n2(my - 4.6)} ${n2(X(w))} ${n2(my + up)}Q50 ${n2(my + 4.4 + 5 * o)} ${n2(X(-w))} ${n2(my + up)}Z`, '#f3efe6', ` stroke="${lipD}" stroke-width="1.25" stroke-linejoin="round"`));
    out.push(line(`M${n2(X(-w * 0.82))} ${n2(my + up * 0.6 + 0.3)}L${n2(X(w * 0.82))} ${n2(my + up * 0.6 + 0.3)}${d > 0 ? `M${n2(X(-w * 0.36))} ${n2(my - 1.6)}v${n2(3.4 + 2 * o)}M50 ${n2(my - 2.1)}v${n2(4.4 + 2.4 * o)}M${n2(X(w * 0.36))} ${n2(my - 1.6)}v${n2(3.4 + 2 * o)}` : ''}`, mix(lipD, '#b9a8a0', 0.45), 0.75));
    return out.join('');
  }
  if (o < 0.08) {
    const c = 2 * sm, l = [X(-mw), my - c * 0.9 + sk * 0.9], r = [X(mw), my - c * 0.9 - sk * 1.3], mid = [X(sk * 1.6), my + c * 0.8];
    if (d > 0) out.push(path(`M${n2(X(-mw * 0.64))} ${n2(my + c * 0.1 + 0.7)}Q${n2(mid[0])} ${n2(my + 3.3 + L.lip * 1.5 + c * 0.7)} ${n2(X(mw * 0.64))} ${n2(my + c * 0.1 + 0.7)}Q${n2(mid[0])} ${n2(my + 1 + c * 0.8)} ${n2(X(-mw * 0.64))} ${n2(my + c * 0.1 + 0.7)}Z`, C.lip, op(g.fem ? 0.95 : 0.62)));
    if (d > 0 && g.fem) out.push(path(`M${n2(l[0] + 0.6)} ${n2(l[1])}Q${n2(X(-mw * 0.3))} ${n2(my - 2.2)} 50 ${n2(my - 1.1)}Q${n2(X(mw * 0.3))} ${n2(my - 2.2)} ${n2(r[0] - 0.6)} ${n2(r[1])}Q${n2(mid[0])} ${n2(mid[1] + 0.3)} ${n2(l[0] + 0.6)} ${n2(l[1])}Z`, C.lip, op(0.9)));
    out.push(line(`M${pt(l)}Q${pt(mid)} ${pt(r)}`, lipD, d === 0 ? 1.7 : 1.4));
    return out.join('');
  }
  // boca aberta: cantos, lábio de cima e fundo
  const yc = my - 1.5 * sm - 0.3, top = 1.2 * Math.max(0, sm) + (sm < 0 ? -1.6 : 0), dep = 1.6 + 5.4 * o + (sm < 0 ? 0.4 : 0), w = mw * (1 + 0.16 * Math.max(0, sm) * o) * (sm < 0 ? 0.74 : 1), l = X(-w), r = X(w);
  const up = `Q50 ${n2(yc + 2 * top)} ${n2(r)} ${n2(yc)}`, dn = `Q50 ${n2(yc + 2 * dep)} ${n2(l)} ${n2(yc)}`;
  out.push(path(`M${n2(l)} ${n2(yc)}${up}${dn}Z`, '#431216'));
  if (m.teeth === 'top') {
    const th = Math.min(2, (dep - top) * 0.5);
    if (L.gap && d > 0) out.push(path(`M${n2(l)} ${n2(yc)}${up}Q50 ${n2(yc + 2 * (top + th))} ${n2(l)} ${n2(yc)}Z`, '#f6f2e9') + line(`M50 ${n2(yc + top)}v${n2(th)}`, '#431216', 0.9));
    else out.push(path(`M${n2(l)} ${n2(yc)}${up}Q50 ${n2(yc + 2 * (top + th))} ${n2(l)} ${n2(yc)}Z`, '#f6f2e9'));
  }
  if (o > 0.6 && sm > 0) out.push(`<ellipse cx="50" cy="${n2(yc + dep - 1.55)}" rx="${n2(w * 0.4)}" ry="1.5" fill="#d9706f"/>`);
  out.push(line(`M${n2(r)} ${n2(yc)}${dn}`, C.lip, sm < 0 ? 0.9 : d === 0 ? 1.2 : 1.5));
  out.push(line(`M${n2(l)} ${n2(yc)}${up}`, lipD, 1.05));
  return out.join('');
}

// ---------- roupa ----------
const KEEPERS = ['#f4d000', '#ff7a1a', '#7a4bd0', '#22b8c7', '#e0408a'];
/** Camisa de goleiro: a mais distante da cor do time (na partida ainda conta a do rival, aqui só a da casa). */
export const keeperShirt = (colors) => KEEPERS.map((c) => [c, far(c, colors.primary)]).sort((a, b) => b[1] - a[1])[0][0];
/** Gola da camisa do clube, a mesma conta do 3D (dress() em actors-look.js): redonda, V ou polo, uma por clube. */
export const collarOf = (colors) => ['round', 'v', 'round', 'polo', 'v'][hashStr(String(colors.primary).toLowerCase() + String(colors.secondary).toLowerCase()) % 5];
function hashStr(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; }

function torso(g, C, K, d) {
  const nw = g.nw, out = [], sh = K.shirt, tr = K.trim, of = K.outfit, dk = mul(sh, 0.8), y0 = 76;
  const body = (c) => path(`M-4 104L-4 90C6 84 ${n2(X(-nw - 13))} 81.6 ${n2(X(-nw - 1.6))} ${y0}L${n2(X(nw + 1.6))} ${y0}C${n2(X(nw + 13))} 81.6 94 84 104 90L104 104Z`, c);
  const neck = (dip, v) => path(`M${n2(X(-nw))} 58L${n2(X(-nw))} ${y0 + 0.6}${v ? `L50 ${n2(dip)}L` : `Q50 ${n2(dip * 2 - y0 - 0.6)} `}${n2(X(nw))} ${y0 + 0.6}L${n2(X(nw))} 58Z`, C.skin);
  const chin = path(`M${n2(X(-nw))} ${n2(g.jy + 1)}L${n2(X(nw))} ${n2(g.jy + 1)}L${n2(X(nw))} ${n2(g.cy + 2.6)}Q50 ${n2(g.cy + 9)} ${n2(X(-nw))} ${n2(g.cy + 2.6)}Z`, C.shade, op(0.62));
  out.push(body(sh));
  if (of === 'suit') {
    out.push(path(`M${n2(X(-nw - 1))} ${y0}L50 96L${n2(X(nw + 1))} ${y0}Z`, K.inner || '#f1efe8'), neck(84.5, true), chin);
    if (K.tie) out.push(path('M48 86.6h4l1.4 3.4L52 104h-4l-1.4-14Z', K.tie));
    for (const q of [-1, 1]) { out.push(path(`M${n2(X(q * (nw + 1.2)))} ${y0 - 0.6}L${n2(X(q * 1.2))} 87.5L${n2(X(q * 6.8))} 91.5L${n2(X(q * (nw + 4)))} 83Z`, '#fbfaf5')); out.push(path(`M${n2(X(q * (nw + 2.6)))} ${y0 + 0.4}L${n2(X(q * 3.6))} 104L${n2(X(q * 15))} 104L${n2(X(q * (nw + 9.5)))} 86Z`, dk)); }
  } else if (of === 'medic') {
    out.push(path(`M${n2(X(-nw - 1))} ${y0}L50 97L${n2(X(nw + 1))} ${y0}Z`, K.inner || '#3f8f9c'), neck(86, true), chin);
    for (const q of [-1, 1]) out.push(path(`M${n2(X(q * (nw + 2.2)))} ${y0 - 0.4}L${n2(X(q * 1))} 96L${n2(X(q * 9))} 99L${n2(X(q * (nw + 8.5)))} 85Z`, mul(sh, 0.9)));
    if (K.prop === 'steth') out.push(line(`M${n2(X(-nw - 3.4))} 80.5Q${n2(X(-nw + 1))} 97 50 99Q${n2(X(nw - 1))} 97 ${n2(X(nw + 3.4))} 80.5`, '#2b3138', 1.9) + `<circle cx="${n2(X(nw - 3))}" cy="98.4" r="2.6" fill="#c9d1d6" stroke="#2b3138" stroke-width="1"/>`);
  } else if (of === 'staff') {
    out.push(neck(82.6, false), chin);
    for (const q of [-1, 1]) { out.push(path(`M${n2(X(q * (nw + 2.6)))} 72.4L${n2(X(q * (nw - 2.6)))} 74.8L${n2(X(q * 0.7))} 85.2L${n2(X(q * 0.7))} 91L${n2(X(q * (nw + 6.4)))} 82Z`, dk)); out.push(line(`M${n2(X(q * (nw + 8)))} 82.6L${n2(X(q * 47))} 92.5`, tr, 2.2, op(0.95))); }
    out.push(line('M50 85.6L50 104', '#d7dcdf', 1.1));
  } else if (of === 'social') {
    out.push(neck(85, true), chin);
    for (const q of [-1, 1]) out.push(path(`M${n2(X(q * (nw + 1.4)))} ${y0 - 0.8}L${n2(X(q * 0.9))} 86L${n2(X(q * 7.2))} 91.4L${n2(X(q * (nw + 4.6)))} 82.6Z`, mix(sh, '#fff', 0.35)));
    out.push(line('M50 86.4L50 104', dk, 0.9)); if (d > 0) for (const y of [91, 97.5]) out.push(`<circle cx="50" cy="${y}" r="0.9" fill="${dk}"/>`);
  } else {
    const col = K.collar || 'round';
    if (col === 'v') { out.push(neck(88.6, true), chin, `<path d="M${n2(X(-nw - 0.9))} ${y0 - 0.2}L50 89.4L${n2(X(nw + 0.9))} ${y0 - 0.2}" fill="none" stroke="${tr}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="miter"/>`); }
    else if (col === 'polo') {
      out.push(neck(85.2, true), chin);
      for (const q of [-1, 1]) out.push(path(`M${n2(X(q * (nw + 1.6)))} ${y0 - 1}L${n2(X(q * 0.8))} 85.6L${n2(X(q * 6.6))} 91L${n2(X(q * (nw + 5)))} 82.4Z`, tr));
      out.push(line('M50 86L50 96', dk, 0.9)); if (d > 0) out.push(`<circle cx="50" cy="90.4" r="0.9" fill="${tr}"/>`);
    } else out.push(neck(84.4, false), chin, line(`M${n2(X(-nw - 1))} ${y0 - 0.4}Q50 ${n2(92.4)} ${n2(X(nw + 1))} ${y0 - 0.4}`, tr, 2.8));
    if (of === 'keeper' && d > 0) for (const q of [-1, 1]) out.push(path(`M${n2(X(q * (nw + 9)))} 83.6L${n2(X(q * 47))} 93.2L${n2(X(q * 47))} 97.4L${n2(X(q * (nw + 7.6)))} 86.4Z`, tr, op(0.9)));
    if (of === 'training') out.push(line(`M${n2(X(-nw - 9))} 86Q50 104 ${n2(X(nw + 9))} 86`, tr, 1.6, op(0.8)));
  }
  // volume: luz no ombro de cima, sombra no de baixo
  out.push(path(`M-4 90C6 84 ${n2(X(-nw - 13))} 81.6 ${n2(X(-nw - 1.6))} ${y0}L${n2(X(-nw - 1.6))} ${y0 + 2}C${n2(X(-nw - 12))} 83.6 7 86.4 -4 93Z`, '#fff', op(0.14)));
  out.push(path(`M104 90C94 84 ${n2(X(nw + 13))} 81.6 ${n2(X(nw + 1.6))} ${y0}L${n2(X(nw + 4))} ${y0 + 4}C${n2(X(nw + 13))} 86 92 90 104 104Z`, '#000', op(0.1)));
  if (K.captain) out.push(path('M72.4 79.5l12.3 3.6-1.9 6.5-12.5-4.2Z', '#f2c41c', ' stroke="#14191d" stroke-width="0.5" stroke-opacity="0.5"') + (d > 0 ? `<text x="77.6" y="86.6" font-size="6" font-weight="800" text-anchor="middle" fill="#14191d" font-family="system-ui,sans-serif" transform="rotate(17 77.6 84.4)">C</text>` : ''));
  if (K.prop === 'towel') out.push(path(`M${n2(X(-nw - 16))} 84.2Q${n2(X(-nw - 9))} 80.6 ${n2(X(-nw - 3.4))} 80.8L${n2(X(-nw - 1))} 104L${n2(X(-nw - 20))} 104Z`, '#f4f1e8') + line(`M${n2(X(-nw - 15))} 98.6L${n2(X(-nw - 2.6))} 98.6`, '#4aa3b5', 1.5));
  if (K.prop === 'whistle') out.push(line(`M${n2(X(-nw - 1.6))} 79.4L${n2(X(-2.4))} 96.4M${n2(X(nw + 1.6))} 79.4L${n2(X(2.4))} 96.4`, '#1b2126', 1) + path('M45.6 95.6h8.2v3h-3.1a2.9 2.9 0 1 1-5.1-1.3Z', '#ffd34d', ' stroke="#7a5a10" stroke-width="0.6"'));
  if (K.prop === 'badge') out.push(line(`M${n2(X(-nw - 1.2))} 79.6L${n2(X(-5))} 97M${n2(X(nw + 1.2))} 79.6L${n2(X(5))} 97`, K.cord || tr, 1.3) + `<rect x="43.4" y="95.4" width="13.2" height="9" rx="1.4" fill="#f4f1e8"/><rect x="45.4" y="97.4" width="4" height="4.6" rx="0.8" fill="${tr}"/>`);
  return out.join('');
}

/** Fundo do cartão a partir das cores de um clube: a mais escura puxada para o vidro e um clarão atrás da cabeça, para qualquer pele e qualquer cabelo destacarem. */
export function tileOf(colors, kind = 'club') {
  if (!colors || kind === 'free') return { bg: '#2b3a45', halo: '#c3d0d8' };
  const { primary, secondary } = colors, a = light(primary), b = light(secondary), base = kind === 'staff' ? mix(primary, '#0d181e', 0.66) : mix(primary, '#0d181e', a > 0.62 ? 0.74 : 0.5);
  let halo = a > b ? primary : secondary; if (light(halo) < 0.5) halo = mix(halo, '#fff', 0.5); if (far(halo, base) < 0.3) halo = mix(halo, '#fff', 0.4);
  return { bg: base, halo: kind === 'staff' ? mix(halo, '#e9e2d2', 0.6) : halo };
}

/** Aparência completa: o que faltar ou vier quebrado (campo novo no 3D, save estranho) cai num valor do meio, para o desenho nunca falhar. */
const HEX = /^#[0-9a-f]{6}$/i, MID = ['eyeSize', 'eyeGap', 'eyeTilt', 'browUp', 'browArch', 'nose', 'noseLen', 'mouth', 'lip', 'jaw', 'chin', 'jawLen', 'ear', 'forehead', 'cheek', 'seed'];
function whole(look) {
  const L = { ...(look && typeof look === 'object' ? look : {}) };
  for (const k of MID) if (!Number.isFinite(L[k])) L[k] = 0.5;
  if (!HEX.test(L.skin)) L.skin = '#b97a50'; if (!HEX.test(L.hair)) L.hair = '#231812'; if (!HEX.test(L.brow)) L.brow = L.bleach ? '#2b1c12' : L.hair;
  L.beard = Number.isInteger(L.beard) && L.beard >= 0 && L.beard <= 6 ? L.beard : 0; L.fade = Number.isFinite(L.fade) ? L.fade : 0.1; L.mark = Number.isFinite(L.mark) ? L.mark : 0; L.eye = Number.isInteger(L.eye) && L.eye >= 0 ? L.eye : 0;
  L.side = L.side === -1 ? -1 : 1; L.line = Number.isInteger(L.line) ? L.line : 0; L.age = Number.isFinite(L.age) ? L.age : null; L.style = typeof L.style === 'string' ? L.style : 'short';
  if (L.cap && !HEX.test(L.cap)) L.cap = null;
  return L;
}

// ---------- o retrato ----------
const VIEW = { bust: '7 4 86 86', close: '15 7 70 70', head: '16 5 68 68' };
/**
 * Devolve o texto do SVG.
 * look: aparência (face-look.js). o: { mood, kit: { outfit, shirt, trim, collar, captain, prop, inner, tie }, crop, detail: 0 | 1 | 2, live, bg, size, title }
 */
export function drawFace(look, o = {}) {
  const L = whole(look), g = measure(L), d = o.detail ?? 2, crop = VIEW[o.crop] ? o.crop : 'bust', m = MOODS[o.mood] || MOODS.neutral, K = { outfit: 'kit', ...(o.kit || {}) };
  if (!HEX.test(K.shirt)) K.shirt = '#0b7a80'; if (!HEX.test(K.trim)) K.trim = '#f2c14e'; for (const k of ['tie', 'inner', 'cord']) if (K[k] && !HEX.test(K[k])) K[k] = null;
  const skin = L.skin, dark = light(skin) < 0.42, natural = L.brow || L.hair, pale = light(natural) > 0.45, age = L.age ?? (pale ? 58 : 27);
  const C = {
    skin, shade: mix(skin, dark ? '#1c0c08' : '#7a3320', dark ? 0.34 : 0.3), hi: mix(skin, '#fff', 0.2), hair: L.hair, hairN: natural, beard: mul(natural, pale ? 0.96 : 1.06),
    brow: pale ? mul(natural, 0.8) : mix(natural, '#000', 0.12), lip: mul(skin, dark ? [0.86, 0.66, 0.66] : [0.84, 0.6, 0.58]), lipLine: mul(skin, dark ? [0.42, 0.3, 0.3] : [0.5, 0.3, 0.28]),
    white: dark ? '#e9e2d6' : '#f6f2ea', iris: L.green ? '#5b7046' : mul('#4a2a17', 0.75 + 0.55 * (L.seed ?? 0.5)), band: K.trim, shirt: K.shirt, trim: K.trim, age, pale,
    grey: pale || L.bleach ? 0 : Math.max(0, Math.min(0.6, (age - 32) / 8)), mw: (5.9 + 2.3 * L.mouth) * (g.hw / 21),
  };
  const S = sideOf(g), H = hair(L, g, C, d), outline = abs([...S, ...S.slice(1, -1).reverse().map(([x, y]) => [-x, y])]), P = [];
  let back = '';
  if (o.bg && crop !== 'head') { const t = typeof o.bg === 'string' ? { bg: o.bg, halo: '#ffffff' } : { ...o.bg }; if (!HEX.test(t.bg)) t.bg = '#22343c'; if (!HEX.test(t.halo)) t.halo = '#ffffff'; back = (`<rect x="-10" y="-10" width="120" height="120" fill="${t.bg}"/><circle cx="50" cy="47" r="47" fill="${t.halo}" opacity="0.1"/><circle cx="50" cy="45" r="37" fill="${t.halo}" opacity="0.13"/><circle cx="50" cy="43" r="28" fill="${t.halo}" opacity="0.16"/>`); }
  P.push(H.back);
  if (crop !== 'head') P.push(torso(g, C, K, d));
  else P.push(path(`M${n2(X(-g.nw))} 58L${n2(X(-g.nw))} 80Q50 88 ${n2(X(g.nw))} 80L${n2(X(g.nw))} 58Z`, C.skin) + path(`M${n2(X(-g.nw))} ${n2(g.jy + 1)}L${n2(X(g.nw))} ${n2(g.jy + 1)}L${n2(X(g.nw))} ${n2(g.cy + 2.6)}Q50 ${n2(g.cy + 9)} ${n2(X(-g.nw))} ${n2(g.cy + 2.6)}Z`, C.shade, op(0.62)));
  // orelhas
  const er = (3 + 1.1 * L.ear) * (g.kid ? 1.06 : 1), ey = g.ey + 2.6;
  for (const q of [-1, 1]) { P.push(`<ellipse cx="${n2(X(q * (g.hw + er * 0.42)))}" cy="${n2(ey)}" rx="${n2(er)}" ry="${n2(er * 1.55)}" fill="${mix(skin, C.shade, 0.22)}"/>`); if (d > 0) P.push(line(`M${n2(X(q * (g.hw + er * 0.9)))} ${n2(ey - er * 0.7)}Q${n2(X(q * (g.hw + er * 0.25)))} ${n2(ey)} ${n2(X(q * (g.hw + er * 0.8)))} ${n2(ey + er * 0.8)}`, C.shade, 0.85, op(0.6))); }
  if (L.earring) P.push(`<circle cx="${n2(X(g.hw + er * 0.55))}" cy="${n2(ey + er * 1.45)}" r="1.25" fill="#f4e6b0" stroke="#b08a2a" stroke-width="0.4"/>`);
  if (g.fem) for (const q of [-1, 1]) P.push(`<circle cx="${n2(X(q * (g.hw + er * 0.5)))}" cy="${n2(ey + er * 1.6)}" r="1.5" fill="#f6efe0" stroke="#b9a98a" stroke-width="0.4"/>`);
  // cabeça, com a sombra de um lado e a luz na testa
  P.push(path(`M${curve(outline, true)}Z`, skin));
  const Si = S.map(([x, y], i) => [i === 0 || i === S.length - 1 ? x : x * (i >= 5 ? 0.66 : 0.8), y + (i === S.length - 1 ? -1.6 : 0)]);
  P.push(path(`M${curve(abs(S))}L${curve(abs(Si.slice().reverse()))}Z`, C.shade, op(0.3)));
  if (d > 0) P.push(`<ellipse cx="${n2(X(-g.hw * 0.36))}" cy="${n2(g.HL + 4.6)}" rx="${n2(g.hw * 0.34)}" ry="3.6" fill="#fff"${op(0.12)}/>`);
  if (d > 0) { const b = (m.blush ? 0.3 : 0.15) + (g.kid ? 0.05 : 0); for (const q of [-1, 1]) P.push(`<ellipse cx="${n2(X(q * g.hw * 0.6))}" cy="${n2(g.ny - 1.6)}" rx="${n2(3.6 + L.cheek)}" ry="2.5" fill="${dark ? '#7a2c22' : '#d8553f'}"${op(b)}/>`); }
  // marcas do tempo
  if (d > 0 && age >= 31) { const k = Math.min(0.75, 0.22 + (age - 31) * 0.022); for (const q of [-1, 1]) { P.push(line(`M${n2(X(q * (C.mw + 2.4)))} ${n2(g.ny - 0.6)}Q${n2(X(q * (C.mw + 4)))} ${n2(g.my - 2)} ${n2(X(q * (C.mw + 2.9)))} ${n2(g.my + 1.2)}`, C.shade, 0.85, op(k))); if (age >= 44 && d > 1) P.push(line(`M${n2(X(q * (g.ex + 5.6)))} ${n2(g.ey - 0.6)}l${n2(q * 2)} -1M${n2(X(q * (g.ex + 5.7)))} ${n2(g.ey + 0.9)}l${n2(q * 2)} 0.7`, C.shade, 0.7, op(k))); } if (age >= 40 && L.style !== 'cap' && !L.cap) P.push(line(`M${n2(X(-g.hw * 0.42))} ${n2(g.HL + 6.8)}Q50 ${n2(g.HL + 5.6)} ${n2(X(g.hw * 0.42))} ${n2(g.HL + 6.8)}${age >= 52 ? `M${n2(X(-g.hw * 0.34))} ${n2(g.HL + 9.6)}Q50 ${n2(g.HL + 8.6)} ${n2(X(g.hw * 0.34))} ${n2(g.HL + 9.6)}` : ''}`, C.shade, 0.75, op(k * 0.8))); }
  if (d > 1 && L.mark > 0.88) P.push(`<circle cx="${n2(X(L.side * (C.mw + 3.6)))}" cy="${n2(g.my - 2.6)}" r="0.75" fill="${mix(skin, '#2a140c', 0.6)}"/>`);
  P.push(beard(L, g, C, d), mouth(L, g, C, m, d), nose(L, g, C, d), eyes(L, g, C, m, d, !!o.live), H.front);
  if (m.sweat && d > 0) P.push(path(`M${n2(X(g.hw * 0.66))} ${n2(g.HL + 6)}q2.2 3.4 0 4.8q-2.2 -1.4 0 -4.8Z`, '#bfe6ff', op(0.9)) + (d > 1 ? path(`M${n2(X(-g.hw * 0.8))} ${n2(g.ey + 6)}q1.7 2.6 0 3.7q-1.7 -1.1 0 -3.7Z`, '#bfe6ff', op(0.8)) : ''));
  const body = back + (o.live ? `<g class="rf-b">${P.join('')}</g>` : P.join(''));
  const size = ` width="${o.size || '100%'}" height="${o.size || '100%'}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW[crop]}"${size} class="rf__art" aria-hidden="true" focusable="false">${o.title ? `<title>${String(o.title).replace(/[<&>]/g, '')}</title>` : ''}${body}</svg>`;
}
