// O retrato de cada pessoa do jogo, para a interface. Como usar em cada tela: docs/ROSTOS.md.
//
//     face(pessoa, { size, mood, kit, ring, badge })   → <span class="rf"> com o retrato (SVG gerado por conta, sem imagem nem WebGL)
//     rivalFace(time, jogador, opções)                  → o mesmo, com as cores e a cara que ele tem no campo
//     staffFace(funcionário, opções)                    → gente do clube (staffInfo / staffFor da simulação)
//     freeFace(jogador, opções)                         → jogador sem clube (mercado)
//
// Este módulo se apresenta a js/ui/face.js (usePortraits) ao ser carregado: faceOf, headOf e bigHead, que as telas da conversa, da troca,
// do rodízio e do elenco já chamam, passam a mostrar o retrato. Quem é quem sai de face-look.js (a mesma conta do boneco 3D) e o desenho de
// face-art.js. Aqui ficam as cores do clube, o humor, o selo de estado e o cache.
import { h, icon, moodOf } from './kit.js';
import { usePortraits } from './face.js';
import { drawFace, MOODS, MOOD_OF_ICON, tileOf, keeperShirt, collarOf } from './face-art.js';
import { lookFromId, lookOfPlayer, lookOfRival, lookOfPerson, hash } from './face-look.js';

export { MOODS } from './face-art.js';

/** ?rostos=0 no endereço desliga os retratos (as telas voltam à camisa e ao rosto de humor): serve para comparar antes e depois. */
const OFF = typeof location !== 'undefined' && /[?&]rostos=0\b/.test(location.search || '');
export const portraitsOn = () => !OFF;

// ---------- de onde vêm as cores e o capitão ----------
let getState = null;
/** O shell entrega o estado do jogo uma vez: daí saem as cores do clube e o capitão, sem cada tela repetir. */
export const bindFaces = (fn) => { getState = typeof fn === 'function' ? fn : null; };
const stateNow = () => { try { return getState ? getState() : null; } catch { return null; } };
/** Cores do clube do jogador: do estado; sem ele (bancada), das tintas que o kit já pôs na página. */
function clubColors() {
  const c = stateNow()?.club?.colors; if (c?.primary) return c;
  const css = typeof document !== 'undefined' && getComputedStyle(document.documentElement), a = css && css.getPropertyValue('--club').trim(), b = css && css.getPropertyValue('--club-2').trim();
  return { primary: /^#[0-9a-f]{6}$/i.test(a) ? a : '#0b7a80', secondary: /^#[0-9a-f]{6}$/i.test(b) ? b : '#f2c14e' };
}
const colorsOf = (k) => (k && k.primary ? k : k && k.colors && k.colors.primary ? k.colors : null);

// ---------- humor ----------
/** Expressão a partir do que se sabe da pessoa. mood: nome de MOODS, nome de ícone do kit, número de moral, ou nada (decide pelo estado dela). */
export function moodName(person, mood) {
  if (typeof mood === 'string' && mood !== 'auto') return MOODS[mood] ? mood : MOOD_OF_ICON[mood] || 'neutral';
  if (typeof mood === 'number') return MOOD_OF_ICON[moodOf(mood).icon];
  if (!person) return 'neutral';
  if (person.injuredWeeks > 0) return 'pain';
  if (person.morale == null) return 'neutral';
  const m = MOOD_OF_ICON[moodOf(person.morale).icon];
  return person.energy != null && person.energy < 30 && m !== 'angry' && m !== 'upset' ? 'tired' : m;
}

// ---------- selo de estado ----------
const BADGES = {
  injured: ['cross', '#ff5a4f', 'Machucado'], suspended: ['ban', '#ff453a', 'Suspenso'], booked: ['square', '#ffd60a', 'Pendurado'], hot: ['flame', '#ff9f0a', 'Em alta'],
  captain: [null, '#f2c41c', 'Capitão'], star: ['star', '#ffd60a', 'Craque do jogo'], down: ['trending-down', '#ff9f45', 'Em baixa'], new: ['sparkles', '#64d2ff', 'Recém-chegado'], youth: ['sprout', '#30d158', 'Da base'],
};
/** Estado que vale selo, lido da própria pessoa: machucado ou suspenso. As telas que sabem mais (pendurado, em alta) passam `badge`. */
export const badgeOf = (p) => (p?.injuredWeeks > 0 ? 'injured' : p?.suspended > 0 ? 'suspended' : null);
function badgeEl(kind, size) {
  const b = BADGES[kind]; if (!b) return null; const s = Math.max(12, Math.round(size * 0.36));
  return h('i', { class: ['rf__b', 'rf__b--' + kind], title: b[2], style: { '--c': b[1], width: s + 'px', height: s + 'px' } }, b[0] ? icon(b[0], Math.max(8, Math.round(s * 0.66))) : 'C', h('span', { class: 'sr' }, b[2]));
}

// ---------- quem é e o que veste ----------
const FREE = { primary: '#8b9aa5', secondary: '#dfe7ec' };
/** Tudo que o desenho precisa de uma pessoa: { id, look, kit, tile, name }. */
function resolve(person, o) {
  const p = person || {}, st = stateNow(), own = clubColors();
  // funcionário: a simulação entrega a aparência pronta (staff.js)
  if (p.look && typeof p.look === 'object') {
    const L = p.look, c = colorsOf(o.kit) || own, look = L.seed !== undefined ? L : lookOfPerson(L.key || p.id, { ...L, age: p.age ?? L.age, female: p.female ?? L.female, cap: L.cap ? (typeof L.cap === 'string' ? L.cap : c.primary) : null });
    const of = L.outfit || 'staff', shirt = of === 'medic' ? '#f4f6f5' : of === 'suit' ? '#27313d' : of === 'social' ? '#dfe6ea' : of === 'casual' ? (L.shirt || '#c9b79a') : c.primary;
    return { id: p.id || L.key, look, kit: { outfit: of, shirt, trim: of === 'medic' ? '#4aa3b5' : c.secondary, collar: of === 'casual' ? 'round' : 'polo', prop: L.prop, tie: L.tie ? c.primary : null, cord: c.primary }, tile: tileOf(c, 'staff'), name: p.nick || p.name };
  }
  const team = o.team && o.team.isPlayer === false ? o.team : null, free = o.kit === 'free', c = free ? FREE : colorsOf(o.kit) || (team ? team.colors : own), gk = p.pos === 'GK';
  const look = team ? lookOfRival(team, p) : p.id != null ? lookOfPlayer(p) : lookFromId(p.name || 'alguém', { age: p.age, keeper: gk });
  const captain = o.captain ?? (!team && !free && st?.lineup?.captainId != null && st.lineup.captainId === p.id);
  return { id: look.id, look, kit: { outfit: gk ? 'keeper' : 'kit', shirt: gk ? (free ? '#66737c' : keeperShirt(c)) : c.primary, trim: gk ? '#22282e' : c.secondary, collar: collarOf(c), captain }, tile: tileOf(free ? null : c, free ? 'free' : 'club'), name: p.nick || p.name };
}

// ---------- cache ----------
const CACHE = new Map();
function svgOf(R, mood, crop, detail, live) {
  const L = R.look, K = R.kit, key = [L.id, L.age, L.style, L.beard, L.skin, L.hair, L.cap, L.glasses, L.female ? 1 : 0, mood, crop, detail, live ? 1 : 0, K.outfit, K.shirt, K.trim, K.collar, K.captain ? 1 : 0, K.prop, K.tie, K.cord, R.tile.bg, R.tile.halo].join('|');
  let s = CACHE.get(key);
  if (!s) { if (CACHE.size > 900) CACHE.clear(); s = drawFace(L, { mood, kit: K, crop, detail, live, bg: crop === 'head' ? null : R.tile }); CACHE.set(key, s); }
  return s;
}

/**
 * O retrato.
 *   size   24 a 160 px (padrão 40). Até 44 px sai só a cabeça; acima, o busto com a camisa.
 *   mood   expressão: nome de MOODS, número de moral ou nada (decide por lesão, cansaço e moral)
 *   kit    de quem é a camisa: nada (o clube do jogador), { primary, secondary }, um time, ou 'free' (sem clube)
 *   team   time rival: usa as cores dele e a mesma chave do campo
 *   ring   true (cor do humor) ou uma cor: anel em volta
 *   badge  'auto' (machucado, suspenso), 'injured' | 'suspended' | 'booked' | 'hot' | 'captain' | 'star' | 'down' | 'new' | 'youth', ou false
 *   Com ?rostos=0 devolve null: escreva `face(p, …) || reserva` onde a tela tinha outra coisa no lugar.
 *   crop   'bust' | 'close' | 'head';  live: pisca e respira (padrão: a partir de 72 px);  label: texto para leitor de tela (sem ele, é enfeite)
 */
export function face(person, o = {}) {
  if (OFF) return null;
  try { return build(person, o || {}); } catch (err) { console.error('Retrato:', err); return null; }      // um rosto nunca derruba a tela: sem ele, vale a reserva de quem chamou
}
function build(person, o) {
  const size = Math.max(16, Math.round(o.size || 40)), mood = moodName(person, o.mood);
  const R = resolve(person, o), crop = o.crop || (size <= 44 ? 'close' : 'bust'), detail = size <= 30 ? 0 : size <= 60 ? 1 : 2, live = o.live ?? size >= 72;
  const ring = o.ring === true ? moodOf(typeof o.mood === 'number' ? o.mood : person?.morale ?? 50).color : o.ring || null, kind = o.badge === 'auto' ? badgeOf(person) : o.badge;
  const el = h('span', {
    class: ['rf', crop === 'head' && 'rf--head', live && 'rf--live', ring && 'rf--ring', o.class], role: o.label ? 'img' : null, 'aria-label': o.label || null, 'aria-hidden': o.label ? null : 'true',
    dataset: { face: R.id, mood }, style: { '--rf-s': size + 'px', '--rf-ring': ring, '--rf-d': live ? -((hash(R.id) % 50) / 10) + 's' : null },
  });
  el.innerHTML = svgOf(R, mood, crop, detail, live);
  const b = kind && badgeEl(kind, size); if (b) el.append(b);
  return el;
}
/** Jogador de outro clube, com a cara que ele tem no gramado ("<id do clube>:<nome>"). p: { name, pos, age? }. */
export const rivalFace = (team, p, o = {}) => face(p, { ...o, team });
/** Gente do clube: um item de staffInfo(state).people ou staffFor(state, assunto). */
export const staffFace = (member, o = {}) => (member ? face(member, o) : null);
/** Assinatura de um recado: rosto pequeno, nome e cargo. member: staffFor(state, assunto); sem ele (save sem a gente do clube), nada. */
export function signedBy(member, { size = 24, prefix = '' } = {}) {
  if (!member) return null;
  return h('span', { class: 'rf-sig' }, face(member, { size }), h('span', null, prefix, h('b', null, member.nick), `, ${member.roleLabel.charAt(0).toLowerCase()}${member.roleLabel.slice(1)}`));
}
/** Jogador sem clube (mercado): camisa neutra. */
export const freeFace = (p, o = {}) => face(p, { ...o, kit: 'free' });

// ---------- o lugar do rosto que as telas já usam (face.js) ----------
// faceOf, headOf e bigHead de face.js passam por aqui. mood chega como nome de ícone do kit; bare pede só a cabeça, sem fundo.
if (!OFF) usePortraits((person, { size, mood, colors, bare }) => (person && person.id != null ? face(person, { size, mood, kit: colors, crop: bare ? 'head' : undefined, live: bare ? true : undefined, class: bare ? 'rf--pop' : undefined }) : null));
