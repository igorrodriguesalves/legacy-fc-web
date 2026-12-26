// Medidas e ritmos da partida, em unidades de cena e segundos. Módulo puro: sem Three.js e sem DOM.
export const GX = 16, BZ = 10.5;                 // meia-medida do gramado
export const GW = 2.5, GH = 2.05;                // meia-largura e altura do gol
export const BOX_X = 11.1, BOX_Z = 6, SPOT = 12.6; // área e marca do pênalti
export const R = 0.2;                            // raio da bola
export const G = 11, ROLL = 2.4;                 // gravidade e atrito da grama
export const V = { limp: 0.95, walk: 1.35, jog: 2.8, run: 4.3, fast: 5.3, sprint: 6.3 };
export const VMAX = 6.9;                         // teto absoluto, usado nos testes
export const REF = 22, AS1 = 23, AS2 = 24, SPARE = 25;
export const EXTRA = 28, COACH = 28, COACH2 = 29, DOC = 30, AUX = 31, AUX2 = 32, FAN = 33, COUNT = 36; // gente de apoio: treinadores, massagista, quarto árbitro/maqueiros e três torcedores

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);

export function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
