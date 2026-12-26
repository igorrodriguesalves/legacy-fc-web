// O que a imprensa tem em cada estado (docs/CONTRATO.md 19.5): quem cobre, quanta gente, se há transmissão e se a coletiva está aberta.
// Módulo puro: só lê o estado, sem Three.js e sem DOM. Sem `state.press`, a reserva é o tamanho do estádio e a divisão, com letreiro genérico
// ("RÁDIO", "TV"): a cena nunca inventa nome de veículo.
import { hash } from './director/const.js';

export const KINDS = ['radio', 'jornal', 'tv', 'portal', 'canal'];
const PLAIN = { radio: 'RÁDIO', jornal: 'JORNAL', tv: 'TV', portal: 'PORTAL', canal: 'AO VIVO' };
// Cor de cada veículo: fixa pelo nome. Todas dão leitura com a tinta ao lado, mesmo num cubo de microfone.
const PALETTE = [['#c8231f', '#ffffff'], ['#1b4fa3', '#ffffff'], ['#f2b81c', '#1c2226'], ['#15803c', '#ffffff'], ['#e8641b', '#ffffff'], ['#5b2a86', '#ffffff'], ['#1c2226', '#ffd23b'], ['#0c8fa8', '#ffffff']];
const DULL = new Set(['RADIO', 'JORNAL', 'TV', 'TEVE', 'PORTAL', 'CANAL', 'REDE', 'WEB', 'DO', 'DA', 'DE', 'DOS', 'DAS', 'E', 'O', 'A', 'OS', 'AS', 'NA', 'NO', 'EM', 'COM', 'FM', 'AM']);
const flat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Nome curto para cubo de microfone, colete e faixa: até `max` letras, sem a palavra que só diz o ramo ("Rádio", "Jornal"). */
export function shortTag(o, max = 12) {
  if (typeof o?.short === 'string' && o.short.trim()) return o.short.trim().toUpperCase().slice(0, max);
  const W = String(o?.name || '').toUpperCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), dull = (w) => DULL.has(flat(w)); let i = W.findIndex((w) => !dull(w)); if (i < 0) return PLAIN[o?.kind] || 'IMPRENSA';
  let t = '', best = ''; for (; i < W.length && (t ? t + ' ' : '').length + W[i].length <= max; i++) { t = t ? `${t} ${W[i]}` : W[i]; if (!dull(W[i])) best = t; } if (best) return best; return W.find((w) => !dull(w) && w.length >= 3 && w.length <= max) || W.find((w) => !dull(w)).slice(0, max);
}
const brandOf = (o) => { const [color, ink] = PALETTE[hash(o.id || o.name) % PALETTE.length]; return { id: o.id || null, kind: o.kind, name: String(o.name || PLAIN[o.kind]), tag: shortTag(o), color, ink }; };
const plain = (kind) => { const [color, ink] = PALETTE[KINDS.indexOf(kind)]; return { id: null, kind, name: PLAIN[kind], tag: PLAIN[kind], color, ink }; };

/** Quem cobre quando o estado ainda não traz a imprensa: rádio, jornal e canal sempre; portal do Estadual em diante; TV da Série D em diante. */
const reserve = (lv, div) => KINDS.filter((k) => (k === 'tv' ? div >= 2 || lv >= 3 : k === 'portal' ? div >= 1 || lv >= 2 : true)).map(plain);

/** Humor de uma cena da imprensa: aceita número (-2 a 2), 'W' | 'D' | 'L' ou palavra. Devolve -1, 0 ou 1. */
export function toneOf(m) { if (typeof m === 'number') return m > 0 ? 1 : m < 0 ? -1 : 0; const s = flat(String(m ?? '')).toLowerCase(); return /^(l|loss|lose|sad|down|bad|low|tense|angry|triste|derrota|cabisbaixo|irritado|tenso|crise)$/.test(s) ? -1 : /^(w|win|up|good|happy|proud|feliz|vitoria|festa|animado|orgulho|confiante)$/.test(s) ? 1 : 0; }

/**
 * mode: 'club' | 'match'. opts.level e opts.live forçam valores (bancada e reserva).
 * → { level, division, mode, outlets, by: { radio, jornal, tv, portal, canal }, live, liveBy, big, desk, fan, reporters, cams, photos, truck, conference, key }
 *   outlets e by: { id, kind, name, tag, color, ink }. `by` é null quando ninguém daquele tipo cobre o clube. As contagens já são as da cena.
 */
export function pressOf(state, mode = 'club', opts = {}) {
  const P = state?.press && typeof state.press === 'object' ? state.press : null, m = mode === 'match' ? state?.match : null, S = state?.season, num = (v, d) => (Number.isFinite(v) ? v : d);
  const level = Math.max(0, Math.min(5, Math.round(num(opts.level, num(m?.venueLevel, num(state?.buildings?.stadium?.level, 1)))))), division = num(S?.division, Math.max(0, level - 1)), list = (Array.isArray(P?.outlets) ? P.outlets : []).filter((o) => o && KINDS.includes(o.kind)).map(brandOf), outlets = list.length ? list : reserve(level, division), by = Object.fromEntries(KINDS.map((k) => [k, outlets.find((o) => o.kind === k) || null]));
  // Transmissão: no jogo, se a rodada é a da TV; no clube, se é a próxima e em casa.
  const tv = P?.tv && typeof P.tv === 'object' ? P.tv : null, now = m ? m.round : S?.round, me = state?.teams?.find((t) => t?.isPlayer)?.id, G = tv && Array.isArray(S?.fixtures?.[tv.round]) ? S.fixtures[tv.round].find((g) => g && (g.homeId === me || g.awayId === me)) : null, away = !m && G && me != null && G.homeId !== me;
  const live = opts.live ?? (!!tv && !away && (tv.round === undefined || now === undefined || tv.round === now)), liveBy = live ? outlets.find((o) => tv && o.id === tv.outletId) || by.tv || plain('tv') : null, k = m?.stakes, big = !!(opts.big ?? (live || level >= 4 || k?.derby || k?.decisive)), play = mode === 'match', C = P?.conference && typeof P.conference === 'object' ? P.conference : null;
  const shy = P?.silence > 0 ? 1 : 0, n = (a) => (play ? a[level] : 0), out = {
    level, division, mode, outlets, by, live, liveBy, big, desk: play && level < 2 ? by.radio || plain('radio') : null, fan: play && level < 3 ? by.canal || null : null,
    reporters: Math.max(play ? 1 : 0, n([1, 1, 1, 2, 2, 2]) + (live && level > 1 && level < 3 ? 1 : 0) - shy), cams: n([0, 0, by.tv ? 1 : 0, 1, 2, 3]) + (play && live ? (level < 2 ? 1 : 1) : 0), photos: play ? (level >= 4 ? (big ? 5 : 3) : level === 3 ? (big ? 4 : 2) : big && by.jornal ? 2 : 0) : 0,
    truck: live, conference: C ? (C.moment === 'post' ? 'post' : 'pre') : null, silence: !!shy,
  };
  out.key = JSON.stringify([level, mode, outlets.map((o) => o.name + o.kind), live, liveBy?.name, out.reporters, out.cams, out.photos]); return out;
}

/** Marcas do painel de coletiva, na ordem de peso: máster (duas vezes), treino e os demais contratos, sem repetir. B: brandingOf(state, 'club'). */
export function panelBrands(B) {
  const seen = new Set(), L = [], add = (b) => { if (b?.short && !seen.has(b.short)) { seen.add(b.short); L.push(b); } }, S = B?.shirts?.home; add(S?.master); add(B?.training); add(B?.naming); for (const k of ['back', 'sleeve', 'shorts', 'kit']) add(S?.[k]); add(B?.screen); (B?.boards || []).forEach(add);
  const T = L.slice(0, 6); return T.length > 2 && S?.master ? [T[0], T[1], T[0], ...T.slice(2)] : T;
}
