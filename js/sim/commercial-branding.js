// Marcas que a cena desenha (docs/CONTRATO.md, seção 13): máster de cada clube da liga, placas e uniformes da partida.
// Todo sorteio usa semente própria, presa ao clube e à temporada: recarregar não troca placa e nada gasta state.rng.
import { chance, createRng, range, weighted } from './rng.js';
import { teamById } from './league.js';
import { BOARDS, brandLite, BRANDS, SLOTS, SPONSOR_SLOTS, TIER_WEIGHTS, TIERS } from './commercial-data.js';
import { boardCapacity, FIT_SLOTS, isBanned, shown, syncOwnSponsor } from './commercial-sponsors.js';

const SHIRT = ['master', 'back', 'sleeve', 'shorts', 'kit'];
const NAMING_LEVEL = SLOTS.naming.stadium;
const dice = (state, topic) => createRng(`${state.sim?.seed ?? 'antigo'}:marca:${topic}`);

// Marca do porte da divisão, sem repetir as que já estão em uso.
function draw(state, rng, slot, taken, sectors = null) {
  const weights = TIER_WEIGHTS[state.season.division];
  const fits = BRANDS.filter((b) => weights[b.tier] > 0 && FIT_SLOTS[slot](b) && !isBanned(state, b.sector) && b.sector !== 'funeraria');
  const pool = fits.filter((b) => !taken.has(b.name) && !sectors?.has(b.sector));
  if (!pool.length) return null;
  const size = Object.fromEntries(TIERS.map((t) => [t, pool.filter((b) => b.tier === t).length]));
  const brand = weighted(rng, pool, (b) => weights[b.tier] / size[b.tier]);
  taken.add(brand.name);
  sectors?.add(brand.sector);
  return brand;
}

// ---------- máster de cada clube ----------
// Liga nova e save antigo: só completa quem não tem. Virada (turn): parte renova, o resto troca de marca.
export function assignSponsors(state, { turn = false } = {}) {
  const weights = TIER_WEIGHTS[state.season.division];
  const rivals = state.teams.filter((t) => !t.isPlayer);
  // Ninguém na liga estampa a marca que já é do seu clube ou que está negociando com você.
  const { slots, offers } = state.sponsors;
  const taken = new Set([...SPONSOR_SLOTS.flatMap((slot) => slots[slot] ?? []), ...offers].map((d) => d.brand.name));
  const open = [];
  for (const team of rivals) {
    const rng = dice(state, `renova:${state.season.number}:${team.id}`);
    const brand = team.sponsor && BRANDS.find((b) => b.name === team.sponsor.name);
    const stays = turn ? brand && weights[brand.tier] > 0 && !isBanned(state, brand.sector) && !taken.has(brand.name) && chance(rng, 0.65) : team.sponsor !== undefined;
    if (stays) { if (team.sponsor) taken.add(team.sponsor.name); } else open.push(team);
  }
  for (const team of open) team.sponsor = brandLite(draw(state, dice(state, `master:${state.season.number}:${team.id}`), 'master', taken));
  syncOwnSponsor(state);
}

// ---------- estádio e uniforme ----------
const PLACE = ['Terreno', 'Campo', 'Estádio', 'Estádio', 'Estádio', 'Arena', 'Templo'];
const venueName = (team, level, naming) => (naming ? `Arena ${naming.name}` : `${PLACE[level]} do ${team.name.replace(/ (FC|EC|SC|AC)$/, '')}`);
const own = (state, slot) => brandLite(shown(state.sponsors.slots[slot])?.brand);
const ownShirt = (state) => Object.fromEntries(SHIRT.map((slot) => [slot, own(state, slot)]));
const bareShirt = () => Object.fromEntries(SHIRT.map((slot) => [slot, null]));
const ownBoards = (state) => state.sponsors.slots.boards.filter(shown).slice(0, boardCapacity(state)).map((d) => brandLite(d.brand));

// Uniforme do rival: máster da liga e, conforme a divisão, costas, mangas e calção; todo mundo tem quem costure a camisa.
const CROWDED = { back: 0.8, sleeve: 0.7, shorts: 0.6 };
function rivalShirt(state, team) {
  const rng = dice(state, `camisa:${state.season.number}:${team.id}`);
  const master = BRANDS.find((b) => b.name === team.sponsor?.name);
  const taken = new Set(master ? [master.name] : []);
  const sectors = new Set(master ? [master.sector] : []);
  const out = { ...bareShirt(), master: brandLite(team.sponsor) };
  for (const slot of Object.keys(CROWDED)) {
    const sold = chance(rng, CROWDED[slot]);
    if (state.season.division >= SLOTS[slot].division && sold) out[slot] = brandLite(draw(state, rng, slot, taken, sectors));
  }
  out.kit = brandLite(draw(state, rng, 'kit', taken));
  return out;
}

// Estádio do rival: o mesmo a temporada inteira, com uma ou outra vaga sem vender.
function rivalVenue(state, team, level) {
  const rng = dice(state, `placas:${state.season.number}:${team.id}`);
  const taken = new Set();
  const naming = level >= NAMING_LEVEL && state.season.division >= SLOTS.naming.division && chance(rng, 0.35) ? draw(state, rng, 'naming', taken) : null;
  const screen = level >= SLOTS.screen.stadium && chance(rng, 0.8) ? draw(state, rng, 'screen', taken) : null;
  const count = Math.max(1, Math.round(BOARDS.capacity[level] * range(rng, 0.65, 1)));
  const boards = [];
  if (team.sponsor && !taken.has(team.sponsor.name) && chance(rng, 0.6)) {
    boards.push(brandLite(team.sponsor));   // quem paga a camisa costuma levar uma placa junto
    taken.add(team.sponsor.name);
  }
  while (boards.length < count) {
    const brand = draw(state, rng, 'boards', taken);
    if (!brand) break;
    boards.push(brandLite(brand));
  }
  return { venueName: venueName(team, level, naming), boards, screen: brandLite(screen), naming: brandLite(naming) };
}

function ownVenue(state) {
  const naming = own(state, 'naming');
  const team = state.teams.find((t) => t.isPlayer);
  return { venueName: venueName(team, state.buildings.stadium.level, naming), boards: ownBoards(state), screen: own(state, 'screen'), naming };
}

// Fotografia das marcas do jogo, tirada quando a partida começa. Usa só mando, times e estádio de state.match.
export function matchBranding(state) {
  const { homeId, awayId, isHome, venueLevel } = state.match;
  const rival = teamById(state, isHome ? awayId : homeId);
  const [mine, theirs] = [ownShirt(state), rivalShirt(state, rival)];
  return {
    ...(isHome ? ownVenue(state) : rivalVenue(state, rival, venueLevel)),
    shirts: isHome ? { home: mine, away: theirs } : { home: theirs, away: mine },
  };
}

// Mesmo formato para o modo clube: o seu estádio, o seu uniforme (em home) e a marca do centro de treinamento.
export const clubBranding = (state) => ({ ...ownVenue(state), training: own(state, 'training'), shirts: { home: ownShirt(state), away: bareShirt() } });
