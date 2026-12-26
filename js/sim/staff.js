// Gente do clube: o auxiliar, o preparador, a médica, o massagista, o roupeiro, o olheiro, a base, o conselho, a imprensa e o porteiro.
// Cada um tem nome, apelido, idade, jeito e rosto. SÓ VOZ E PRESENÇA: nenhuma conta do jogo lê este módulo.
// As telas assinam os recados com staffFor(state, assunto); a cena veste os bonecos com `look` (docs/ROSTOS.md).
//
// state.staff = { v: 1, people: { [cargo]: { name, nick, age0, since, female, way } } }
// O resto (rótulo do cargo, idade de hoje, aparência, assuntos) é calculado na consulta, para poder melhorar sem migrar save.
import { BR, COACH_FIRST } from './names.js';
import { createRng, hashString, random } from './rng.js';
import { ALERT_OWNERS, KIND_OWNERS, BEARD_ODDS, CUTS, DARK_SKINS, GREY, HAIRS, MEN_YOUNG, NICKS, ROLES, SKINS, WHITE, WOMEN } from './staff-data.js';

export const STAFF_VERSION = 1;
export const STAFF_ROLES = ROLES.map((r) => r.id);
const roleOf = (id) => ROLES.find((r) => r.id === id);

// Sorteio próprio de cada cargo: mesma semente, mesmo clube e mesmo cargo dão sempre a mesma pessoa, sem tocar em state.rng.
const seedOf = (state) => `${state.sim?.seed ?? 'antigo'}:${state.club?.name ?? ''}:gente`;
const stream = (state, topic) => createRng(`${seedOf(state)}:${topic}`);
const pickOf = (rng, list) => list[Math.floor(random(rng) * list.length)];

function makePerson(state, role, used) {
  if (role.fixed) return { name: role.fixed.name, nick: role.fixed.nick, age0: role.fixed.age, since: state.season?.number ?? 1, female: !!role.fixed.female, way: 0 };
  const rng = stream(state, role.id), female = random(rng) < (role.women ?? 0), [lo, hi] = role.age, age0 = lo + Math.floor(random(rng) * (hi - lo + 1));
  const pool = female ? (age0 >= 45 ? WOMEN.old : WOMEN.young) : age0 >= 45 ? COACH_FIRST : MEN_YOUNG;
  let first = pickOf(rng, pool); for (let i = 0; i < 40 && used.has(first); i++) first = pickOf(rng, pool);
  let last = pickOf(rng, BR.last); for (let i = 0; i < 40 && used.has(last); i++) last = pickOf(rng, BR.last);
  used.add(first); used.add(last);
  const craft = NICKS[role.id] ? pickOf(rng, NICKS[role.id]) : null, way = Math.floor(random(rng) * role.ways.length);
  const nick = role.call === 'dr' ? `${female ? 'Dra.' : 'Dr.'} ${first}` : role.call === 'seu' ? `${female ? 'Dona' : 'Seu'} ${first}` : role.call === 'nick-seu' ? `Seu ${craft}` : role.call === 'nick' ? craft : first;
  return { name: `${first} ${last}`, nick, age0, since: state.season?.number ?? 1, female, way };
}

/** Jogo novo e save antigo. Idempotente: completa quem falta e não toca em quem já existe. Não consome state.rng. */
export function initStaff(state) {
  if (!state || typeof state !== 'object' || !state.club || !state.season) return state;
  const S = (state.staff ??= { v: STAFF_VERSION, people: {} });
  S.v = STAFF_VERSION; S.people ??= {};
  const used = new Set(Object.values(S.people).flatMap((p) => String(p.name).split(' ')));
  for (const role of ROLES) { const p = (S.people[role.id] ??= makePerson(state, role, used)); for (const w of String(p.name).split(' ')) used.add(w); }
  return state;
}

/** Aparência estável, toda explícita: o retrato e o boneco 3D leem os mesmos campos. */
function lookOf(role, p, age) {
  const key = `gente:${role.id}:${p.name}`, h = hashString(key), rng = createRng(`${key}:cara`), u = () => random(rng), fx = role.fixed?.look || {};
  const skin = fx.skin || SKINS[h % SKINS.length], dark = DARK_SKINS.includes(skin), hair = fx.hair || (age >= 58 ? WHITE : age >= 48 ? GREY : HAIRS[(h >>> 4) % HAIRS.length]);
  const cuts = p.female ? (age >= 58 ? CUTS.womanOld : CUTS.woman[dark ? 'dark' : 'light']) : age >= 48 ? CUTS.manOld : CUTS.man[dark ? 'dark' : 'light'], a = u(), b = u(), c = u(), e = u();
  let beard = 0; if (!p.female) { let t = b * BEARD_ODDS.reduce((s, [, w]) => s + w, 0); beard = (BEARD_ODDS.find(([, w]) => (t -= w) < 0) || BEARD_ODDS[0])[0]; }
  const cap = (role.cap ?? 0) > c, style = fx.style || (cap && !p.female ? 'cap' : cuts[Math.floor(a * cuts.length)]);
  const glasses = (role.glasses ?? 0) > e ? (role.shades ? 'dark' : age >= 50 ? 'round' : 'square') : null;
  return { key, skin, hair, style, beard: fx.beard ?? beard, old: age >= 48, female: !!p.female, cap: style === 'cap', glasses, outfit: role.outfit, prop: role.prop || null, tie: !!role.tie && !p.female };
}

function member(state, role) {
  const p = state.staff?.people?.[role.id]; if (!p) return null;
  const age = p.age0 + Math.max(0, (state.season?.number ?? 1) - (p.since ?? 1)), roleLabel = role.label[p.female ? 1 : 0];
  // O roupeiro é o das lembranças do pai: se a memória do clube já deu nome a ele, é esse.
  const told = role.id === 'kitman' ? state.legacy?.people?.roupeiro : null, nick = told ? `Seu ${told}` : p.nick;
  return {
    id: `gente:${role.id}`, role: role.id, roleLabel, icon: role.icon, color: role.color, name: p.name, nick, age, female: !!p.female, since: p.since ?? 1,
    by: `${nick}, ${roleLabel.charAt(0).toLowerCase()}${roleLabel.slice(1)}`, bio: role.bio, way: role.ways[p.way % role.ways.length], topics: role.topics.slice(), look: lookOf(role, p, age),
  };
}

/** Toda a gente do clube, na ordem dos cargos. Save sem a lista (ainda não migrado) devolve vazio, sem erro. */
export function staffInfo(state) {
  const people = ROLES.map((r) => member(state, r)).filter(Boolean);
  return { people, text: people.length ? `${people.length} pessoas tocam o dia a dia do clube, do portão ao conselho.` : '' };
}
/** Uma pessoa pelo cargo ('doctor') ou pelo id ('gente:doctor'). */
export const staffMember = (state, id) => { const r = roleOf(String(id).replace(/^gente:/, '')); return r ? member(state, r) : null; };
/** Quem assina o assunto. Assunto desconhecido é do auxiliar: ele é a voz padrão do clube. */
export function staffFor(state, topic) {
  const t = String(topic ?? ''), role = roleOf(t) || ROLES.find((r) => r.topics.includes(t)) || ROLES[0];
  return member(state, role) || member(state, ROLES[0]);
}
/** De quem é um recado de squadReport (ou qualquer frase de aviso): lê as palavras do texto. */
export function staffForAlert(state, alert) {
  const text = typeof alert === 'string' ? alert : alert?.text || '';
  const kind = typeof alert === 'object' && alert ? KIND_OWNERS[alert.kind] : null, hit = kind ? [0, kind] : ALERT_OWNERS.find(([re]) => re.test(text));
  return staffFor(state, hit ? hit[1] : 'advice');
}
