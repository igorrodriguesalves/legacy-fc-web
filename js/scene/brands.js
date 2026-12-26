// Marcas na cena (docs/CONTRATO.md, seção 13): lê o estado e devolve sempre o mesmo formato, mais as tintas e os pincéis que desenham cada placa.
// Módulo puro: sem Three.js. As funções de pintura recebem um contexto 2D. Vaga sem contrato é null e aparece vazia: a cena nunca inventa marca.

export const BOARD_CAP = [2, 3, 4, 6, 8, 10];                      // placas por nível de estádio, como em js/sim/commercial-data.js
export const SHIRT_SLOTS = ['master', 'back', 'sleeve', 'shorts', 'kit'];
const HEX = /^#[0-9a-f]{6}$/i, FONT = '"Arial Black","Roboto Black","Helvetica Neue",Roboto,Arial,sans-serif';

/** Marca coberta por lei (deal.covered): uma tarja preta sobre chapa clara, sem nada que lembre o nome ou as cores dela. */
const TARJA = { name: '███████', short: '███████', colors: { primary: '#f1efe8', secondary: '#14191d' } };
/** Contrato ou marca → { name, short, colors }, ou null se a vaga está vazia. */
export function lite(d) {
  if (d?.covered) return { ...TARJA, colors: { ...TARJA.colors } }; const b = d?.brand ?? d; if (!b || typeof b !== 'object') return null; const name = String(b.name || b.short || '').trim(), short = String(b.short || name).trim().toUpperCase().slice(0, 10).trim(); if (!short) return null;
  const primary = HEX.test(b.colors?.primary) ? b.colors.primary : '#2f5f8a'; return { name, short, colors: { primary, secondary: HEX.test(b.colors?.secondary) ? b.colors.secondary : inkOver(primary) } };
}
const shirt = (o) => Object.fromEntries(SHIRT_SLOTS.map((k) => [k, lite(o?.[k])])), list = (a) => (Array.isArray(a) ? a.map(lite).filter(Boolean) : []);

/**
 * O que está vendido e onde. mode: 'club' | 'match'.
 * → { venueName, boards: [brandLite], screen, naming, training, shirts: { home, away } }, com null em toda vaga vazia.
 * Usa state.match.branding; sem ele, os contratos do clube (em casa e no modo clube); fora de casa, estádio sem marca.
 */
export function brandingOf(state, mode = 'club') {
  const S = state?.sponsors?.slots, slots = S && typeof S === 'object' ? S : {}, m = mode === 'match' ? state?.match : null, B = m?.branding && typeof m.branding === 'object' ? m.branding : null, away = m?.isHome === false;
  const own = !m || !away ? slots : {}, src = B || own, naming = src.naming?.covered ? null : lite(src.naming), out = { venueName: (B?.venueName && String(B.venueName).trim()) || (naming ? `Arena ${naming.name}` : null), boards: list(src.boards), screen: lite(src.screen), naming, training: m ? null : lite(slots.training), shirts: { home: shirt(null), away: shirt(null) } };
  if (!m) { out.shirts.home = shirt(slots); return out; }
  const other = state.teams?.find((t) => t.id === (away ? m.homeId : m.awayId)), mine = away ? 'away' : 'home', foe = away ? 'home' : 'away';
  out.shirts[mine] = shirt(B?.shirts?.[mine] || slots); out.shirts[foe] = shirt(B?.shirts?.[foe] || { master: other?.sponsor }); if (!out.shirts[foe].master) out.shirts[foe].master = lite(other?.sponsor); return out;
}
/** Chave barata para saber se algo mudou no que o estádio mostra. */
export const brandKey = (b) => JSON.stringify([b.venueName, b.boards, b.screen, b.naming]);

// ---- Tintas
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const luma = (h) => { const [r, g, b] = rgb(h); return lin(r / 255) * 0.2126 + lin(g / 255) * 0.7152 + lin(b / 255) * 0.0722; };
export const contrast = (a, b) => { const x = luma(a), y = luma(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Branco ou quase preto, o que ler melhor sobre a cor. */
export const inkOver = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#14191d') * 0.8 ? '#ffffff' : '#14191d');
/** A cor da marca, se der leitura sobre o fundo; senão, branco ou preto. */
export const inkFor = (bg, ...want) => want.find((c) => c && contrast(bg, c) >= 3.4) || inkOver(bg);
export const tint = (h, k) => { const t = k < 0 ? 0 : 255, a = Math.abs(k); return `#${rgb(h).map((v) => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('')}`; };
/** Marca na camisa: uma tinta só, sem tarja, para ler no close e sumir no plano aberto. → { text, color } ou null */
export const onCloth = (b, cloth) => (b ? { text: b.short, color: inkFor(cloth, b.colors.secondary, b.colors.primary) } : null);

/** Todas as marcas de um uniforme, prontas para actors.setLook. S: shirts.home ou shirts.away de brandingOf(). */
export const shirtMarks = (S, cloth, shorts) => ({ sponsor: onCloth(S?.master, cloth), sponsorBack: onCloth(S?.back, cloth), sponsorSleeve: onCloth(S?.sleeve, cloth), sponsorShorts: onCloth(S?.shorts, shorts), kitBrand: onCloth(S?.kit, cloth) });

// ---- Pincéis. Cada um pinta uma célula de w × h, com a origem no canto de cima.
const seed = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); let a = h >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Texto centrado que condensa até `min` antes de encolher. Devolve a largura usada. */
export function put(g, t, x, y, w, size, o = {}) {
  const { min = 0.66, wide = 1.12, font = '900' } = o; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${font} ${size}px ${FONT}`; const m = g.measureText(t).width || 1, k = Math.min(wide, w / m), s = k < min ? k / min : 1; g.save(); g.translate(x, y); g.scale(s < 1 ? k : k, s < 1 ? s : 1); g.fillText(t, 0, size * 0.04); if (o.stroke) g.strokeText(t, 0, size * 0.04); g.restore(); return m * k;
}
/** "Padaria Pão da Véia" → ["PADARIA", "PÃO DA VÉIA"]: o ramo em cima, o nome embaixo. */
function split(name) { const w = name.toUpperCase().split(/\s+/); if (w.length < 2 || name.length < 9) return [name.toUpperCase()]; const n = w.length > 3 && w[0].length < 6 && /^(CASA|LOJAS|BAR)$/.test(w[0]) && w[1].length < 4 ? 3 : 1; return [w.slice(0, n).join(' '), w.slice(n).join(' ')]; }

/** Placa fixa ou célula de LED: fundo na cor da marca, nome grande e um grafismo discreto que muda de marca para marca. */
export function plate(g, w, h, brand, o = {}) {
  const { primary: bg, secondary } = brand.colors, ink = inkFor(bg, secondary), sub = contrast(bg, secondary) > 1.35 ? secondary : tint(bg, luma(bg) > 0.4 ? -0.25 : 0.25), k = [...brand.short].reduce((s, c) => s + c.charCodeAt(0), 0) % 4; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = sub;
  if (k === 0) { g.fillRect(0, h * 0.9, w, h * 0.1); g.fillRect(0, 0, w, h * 0.05); } else if (k === 1) for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const x = s ? w - h * (0.62 - i * 0.2) : h * (0.62 - i * 0.2), d = s ? 1 : -1; g.globalAlpha = 1 - i * 0.28; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + d * h * 0.1, 0); g.lineTo(x + d * h * 0.38, h); g.lineTo(x + d * h * 0.28, h); g.fill(); } else if (k === 2) { g.fillRect(0, 0, h * 0.2, h); g.fillRect(w - h * 0.2, 0, h * 0.2, h); } else { g.lineWidth = h * 0.06; g.strokeStyle = sub; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84); }
  g.globalAlpha = 1; g.fillStyle = ink; put(g, brand.short, w / 2, h * (k === 0 ? 0.48 : 0.5), w - h * (o.pad ?? 1.5), h * 0.8);
}
/** Placa em branco: a vaga à venda. Só a chapa, os parafusos e a poeira. */
export function blankPlate(g, w, h, i = 0) { const r = seed(`v${i}`); g.fillStyle = '#f1efe8'; g.fillRect(0, 0, w, h); for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(120,108,84,${0.03 + r() * 0.05})`; g.fillRect(r() * w, 0, 1 + r() * 5, h); } g.fillStyle = 'rgba(120,100,70,.16)'; g.fillRect(0, h * 0.86, w, h * 0.14); g.strokeStyle = '#cfcabd'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86); g.fillStyle = '#a9a496'; for (const x of [h * 0.2, w - h * 0.2]) for (const y of [h * 0.22, h * 0.78]) { g.beginPath(); g.arc(x, y, h * 0.035, 0, 7); g.fill(); } }
/** Letreiro nas cores dadas. */
export function sign(g, w, h, text, bg, ink) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; put(g, text, w / 2, h / 2, w - h * 0.9, h * 0.72); }
/** Moldura apagada do placar, sem patrocinador. */
export function dark(g, w, h) { g.fillStyle = '#2a3238'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3d474e'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.12, h * 0.12, w - h * 0.24, h * 0.76); }

/** Muro à venda: o recado do pintor. O primeiro é o que aparece na primeira vaga livre. Telefone de cidade pequena, sem DDD: não liga para ninguém. */
const OFFERS = [['ANUNCIE AQUI', 'FALE COM O PRESIDENTE'], ['ESTE MURO É SEU', 'TRATAR NO BAR DA ESQUINA'], ['PINTE SUA MARCA', 'FONE 302, DEIXAR RECADO'], ['CABE O SEU NOME', 'PREÇO DE AMIGO']];
let tmp = null;
/**
 * Muro pintado à mão: cal por baixo, demão irregular de tinta, letra de pintor com sombra e falhas, reboco caindo no canto.
 * what: { brand } | { lines: [cima, baixo], bg, ink } | { offer: índice do recado } | { bare: true }
 */
export function wall(g, w, h, what, key = '') {
  const r = seed(`muro${key}`), offer = what.offer != null, R = (a, b) => a + r() * (b - a), blot = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); const n = 7 + (r() * 4 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = s * R(0.6, 1.15); g.lineTo(x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q); } g.fill(); };
  // Cal: caiação manchada, com pincelada vertical.
  g.fillStyle = '#ebe4d2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,252,240,${R(0.1, 0.35)})` : `rgba(150,132,98,${R(0.03, 0.1)})`; g.fillRect(R(-10, w), R(-h * 0.2, h * 0.6), R(4, 22), R(h * 0.2, h * 0.9)); }
  const B = what.brand, bg = B ? B.colors.primary : what.bg || null, ink = B ? inkFor(bg, B.colors.secondary) : offer ? '#23507a' : what.ink || '#7a4a2b', L = B ? split(B.name) : offer ? OFFERS[what.offer % OFFERS.length] : what.lines || [], m = h * 0.06;
  if (bg) { // fundo em duas demãos, com a borda tremida de quem pintou sem fita
    for (const [a, e] of [[0.9, 0], [0.55, h * 0.012]]) { g.globalAlpha = a; g.fillStyle = bg; g.beginPath(); const n = 18; for (let i = 0; i <= n; i++) g.lineTo(m + (w - 2 * m) * i / n, m + e + R(-1, 1) * h * 0.012); for (let i = 0; i <= 5; i++) g.lineTo(w - m + R(-1, 1) * h * 0.014, m + (h - 2 * m) * i / 5); for (let i = n; i >= 0; i--) g.lineTo(m + (w - 2 * m) * i / n, h - m + R(-1, 1) * h * 0.014); for (let i = 5; i >= 0; i--) g.lineTo(m + R(-1, 1) * h * 0.014, m + (h - 2 * m) * i / 5); g.fill(); } g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,250,235,${R(0.03, 0.09)})` : `rgba(0,0,0,${R(0.03, 0.08)})`; g.fillRect(R(m, w * 0.8), R(m, h - m * 2), R(w * 0.08, w * 0.4), R(1.5, h * 0.05)); }
  } else if (what.bare) for (let i = 0; i < 3; i++) blot(R(w * 0.15, w * 0.85), R(h * 0.3, h * 0.7), h * R(0.16, 0.3), `rgba(${['120,150,170', '180,120,90', '150,160,110'][i]},.09)`); // fantasma do anúncio antigo, coberto de cal
  if (L.length) { // letra por letra, cada uma um tiquinho fora do prumo
    tmp ||= document.createElement('canvas'); tmp.width = Math.ceil(w) * 2; tmp.height = Math.ceil(h) * 2; const q = tmp.getContext('2d'); q.setTransform(2, 0, 0, 2, 0, 0); const two = L.length > 1, main = B ? B.short.split(/[ .]+/).sort((a, b) => b.length - a.length)[0] : '', big = two && !offer && !(main && L[0].includes(main) && !L[1].includes(main)) ? 1 : 0, row = (t, cy, size, shadow) => {
      q.font = `900 ${size}px ${FONT}`; q.textBaseline = 'middle'; q.textAlign = 'left'; const W0 = q.measureText(t).width || 1, W = w - m * 2 - h * 0.46, k = Math.min(1.16, W / W0), s = k < 0.62 ? k / 0.62 : 1; let x = w / 2 - W0 * k / 2; const J = [...t].map(() => [R(-1, 1) * 0.026, R(-1, 1) * size * 0.022, R(0.97, 1.03)]);
      for (const pass of shadow ? [1, 0] : [0]) { let X = x; [...t].forEach((c, i) => { const a = q.measureText(c).width * k; q.save(); q.translate(X + a / 2 + pass * size * 0.06, cy + J[i][1] + pass * size * 0.06); q.rotate(J[i][0]); q.scale(k, s * J[i][2]); q.fillStyle = pass ? shadow : ink; q.fillText(c, -a / k / 2, size * 0.04); q.restore(); X += a; }); }
    }; q.clearRect(0, 0, tmp.width, tmp.height); const sh = bg ? (luma(bg) > 0.25 ? tint(bg, -0.45) : tint(bg, -0.6)) : 'rgba(120,100,70,.28)';
    if (!two) row(L[0], h * 0.5, h * 0.56, sh); else if (big) { row(L[0], h * 0.27, h * 0.24, null); row(L[1], h * 0.61, h * 0.45, sh); } else { row(L[0], h * 0.4, h * 0.42, sh); row(L[1], h * 0.75, h * (offer ? 0.17 : 0.24), null); }
    q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h / 420; i++) { q.fillStyle = `rgba(0,0,0,${R(0.15, 0.6)})`; q.fillRect(R(0, w), R(0, h), R(1, 7), R(0.6, 1.8)); } q.globalCompositeOperation = 'source-over'; g.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, w, h);
    if (bg && r() < 0.8) { g.fillStyle = ink; g.globalAlpha = 0.8; for (const y of [m * 2.1, h - m * 2.5]) for (let i = 0; i < 9; i++) g.fillRect(m * 2.4 + (w - m * 4.8) * i / 9, y + R(-0.8, 0.8), (w - m * 4.8) / 9 + 1, h * 0.018); g.globalAlpha = 1; } // filete puxado à mão
  }
  // Tempo: reboco caído mostrando o tijolo, cal descascada e barro respingado na base.
  const chips = 2 + (r() * 2 | 0); for (let i = 0; i < chips; i++) { const x = r() < 0.5 ? R(-0.05, 0.06) * h : w - R(-0.05, 0.06) * h, y = R(h * 0.7, h), s = h * R(0.05, 0.11); blot(x, y, s * 1.35, '#ddd3bb'); blot(x, y, s, '#ab6546'); g.fillStyle = 'rgba(235,220,195,.55)'; g.fillRect(x - s, y - 1, s * 2, 1.6); } for (let i = 0; i < 9; i++) blot(R(0, w), R(0, h), h * R(0.008, 0.026), 'rgba(238,231,214,.8)');
  const k = g.createLinearGradient(0, h * 0.74, 0, h); k.addColorStop(0, 'rgba(134,98,58,0)'); k.addColorStop(1, 'rgba(134,98,58,.42)'); g.fillStyle = k; g.fillRect(0, h * 0.74, w, h * 0.26);
}
