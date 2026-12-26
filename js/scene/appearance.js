// A cara de cada pessoa: um lugar só, puro (sem Three.js, sem DOM). A cena veste o boneco com isto e a interface desenha o retrato com os mesmos dados.
//
//   appearanceOf(id, { skin, hair, role }) → aparência (ver o retorno)      playerKey(jogador) e foeKey(idDoClube, nome) → o id certo
//
// O mesmo id dá sempre a mesma pessoa. Não consome a semente da simulação. skin e hair, se vierem, mandam na cor; role: 'player' (padrão), 'keeper' ou 'staff'.
export const SKINS = ['#f1c7a3', '#d9a077', '#b97a50', '#8d5836', '#5f3a25', '#e6b48c'];
export const HAIRS = ['#17110e', '#231812', '#0f0c0b', '#3a2416', '#5b3a1e', '#1b1512'];
/** Cortes, na ordem da textura de cabelo (não reordene: só acrescente no fim). */
export const STYLES = ['bald', 'buzz', 'short', 'quiff', 'afro', 'long', 'mohawk', 'bun', 'braids', 'dreads', 'curly', 'side', 'receding', 'cap', 'flattop', 'fringe', 'locs', 'fauxhawk'];
/** Barbas: o número é o que o sombreador recebe. */
export const BEARDS = ['none', 'stubble', 'full', 'goatee', 'moustache', 'chinstrap', 'sideburns'];
export const BOOTS = [['#16191c', '#e9ecee'], ['#16191c', '#f0d43a'], ['#16191c', '#19d3a2'], ['#16191c', '#e2572b'], ['#f2f2ee', '#16191c'], ['#f2f2ee', '#e2572b'], ['#f2f2ee', '#2456c9'], ['#e2572b', '#ffe23b'], ['#f0d43a', '#16191c'], ['#19b5d8', '#ffffff'], ['#e83e8c', '#ffffff'], ['#3ddc6b', '#12261a'], ['#2456c9', '#ffd21f'], ['#c8202b', '#ffffff'], ['#7a3ff0', '#e9ff3a']];
const GLOVES = ['#e2572b', '#19b5d8', '#3ddc6b', '#16191c', '#e83e8c', '#2456c9'];
const DARK = [['short', 15], ['buzz', 13], ['afro', 10], ['curly', 8], ['braids', 11], ['dreads', 7], ['locs', 4], ['flattop', 6], ['fauxhawk', 5], ['quiff', 5], ['mohawk', 3], ['bald', 6], ['bun', 2]];
const LIGHT = [['short', 17], ['quiff', 14], ['fringe', 9], ['side', 8], ['buzz', 9], ['curly', 9], ['fauxhawk', 7], ['long', 7], ['bun', 6], ['mohawk', 4], ['receding', 4], ['bald', 4]];
const OLD = [['side', 6], ['receding', 6], ['short', 3], ['bald', 2]];

export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (h) => [1, 3, 5].reduce((s, k, i) => s + lin(parseInt(h.slice(k, k + 2), 16) / 255) * [0.3, 0.59, 0.11][i], 0);
const pick = (L, u) => { let t = 0; for (const [, w] of L) t += w; u *= t; for (const [k, w] of L) if ((u -= w) < 0) return k; return L[0][0]; };

/** Jogador do seu elenco → id. */
export const playerKey = (p) => String(typeof p === 'object' ? p.id : p);
/** Rival → id: o clube e o nome que está em state.match.sim.oppPlayers. */
export const foeKey = (teamId, name) => `${teamId}:${name}`;

export function appearanceOf(id, o = {}) {
  const h = hash(id), r = random(h || 1), U = Array.from({ length: 32 }, () => r()), skin = o.skin || SKINS[h % 6], own = o.hair || HAIRS[(h >>> 4) % 6], dark = lum(skin) < 0.19, grey = lum(own) > 0.2, player = o.role !== 'staff', keeper = o.role === 'keeper';
  const style = pick(grey ? OLD : dark ? DARK : LIGHT, U[0]), clipped = ['short', 'quiff', 'buzz', 'curly', 'mohawk', 'flattop', 'fauxhawk'].includes(style), bleach = player && !grey && U[1] < 0.1 && clipped;
  return {
    id: String(id), seed: U[3],
    skin,                                                          // pele
    hair: bleach ? (U[4] < 0.6 ? '#d6a94f' : '#e9ddbd') : own,     // cor do cabelo (descolorido em 1 de cada 10)
    brow: bleach ? '#2b1c12' : own,                                // sobrancelha e barba
    style,                                                         // um de STYLES
    beard: BEARDS[U[5] < 0.36 ? 0 : U[5] < 0.56 ? 1 : U[5] < 0.72 ? 2 : U[5] < 0.83 ? 3 : U[5] < 0.9 ? 4 : U[5] < 0.96 ? 5 : 6],
    fade: clipped ? (U[13] < 0.75 ? 0.55 + 0.45 * U[14] : 0.1) : 0.1, // degradê do lado, 0 a 1
    bleach, headband: U[10] < 0.4, earring: U[11] < 0.24, tattoo: U[12] < 0.4,
    eyes: U[3] > 0.9 && !dark ? 'green' : 'brown', faceWide: (U[3] * 5.7) % 1, faceTall: (U[3] * 3.1) % 1, // formato do rosto, 0 a 1
    // Do pescoço para baixo
    tall: U[15] + U[16] - 1, wide: U[17] + U[18] - 1,              // -1 a 1
    boots: BOOTS[Math.floor(U[2] * BOOTS.length)], bootModel: Math.floor(U[6] * 4), oddBoots: player && U[21] < 0.06,
    tuck: U[7] < 0.22, long: player && U[8] < 0.1, under: player && U[8] > 0.9, warmGloves: player && !keeper && (U[8] < 0.035 || U[8] > 0.975),
    wrist: U[9] < 0.16 ? 1 : U[9] < 0.3 ? 2 : U[9] < 0.36 ? 3 : 0, lowSocks: player && U[22] < 0.12, tape: U[23] > 0.62,
    gloves: GLOVES[Math.floor(U[19] * GLOVES.length)], cap: keeper && U[24] < 0.14, polo: U[20] < 0.55,
  };
}


/** O sorteio original do retrato, também usado nos closes. Este fluxo é independente do uniforme e do save. */
export function faceTraits(id) {
  const draw = random(hash(`rosto:${id}`) || 1), F = Array.from({ length: 20 }, () => draw());
  return {
    eye: Math.floor(F[0] * 6), eyeSize: F[1], eyeGap: F[2], eyeTilt: F[3], browUp: F[4], browArch: F[5],
    nose: F[6], noseLen: F[7], mouth: F[8], lip: F[9], jaw: F[10], chin: F[11], jawLen: F[12],
    ear: F[13], forehead: F[14], side: F[15] < 0.5 ? -1 : 1, mark: F[16], line: Math.floor(F[17] * 3), gap: F[18] < 0.1, cheek: F[19],
  };
}
