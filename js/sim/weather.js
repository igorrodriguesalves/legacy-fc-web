// Hora e tempo de cada jogo (docs/CLIMA.md). Módulo puro e só de sabor: não mexe em resultado, público nem dinheiro.
// Tudo sai da semente do save, da temporada e da rodada, num gerador próprio: não consome state.rng.
//   match.kickoff = { day: 'quarta', hour: 21.75, label: 'quarta, 21h45', tv: true }
//   match.weather = { kind, wet: 0 a 1 (gramado molhado), wind: 0 a 1, shift?: { minute, kind, wet, wind } (o tempo vira no meio do jogo) }
import { createRng, random } from './rng.js';

export const SKY_KINDS = ['clear', 'cloudy', 'drizzle', 'rain', 'storm', 'fog', 'heat'];
const TEXT = { clear: 'céu limpo', cloudy: 'nublado', drizzle: 'chuva fina', rain: 'chuva forte', storm: 'temporal', fog: 'neblina', heat: 'calorão' };
const ICON = { clear: 'sun', cloudy: 'cloud', drizzle: 'cloud-drizzle', rain: 'cloud-rain', storm: 'cloud-lightning', fog: 'cloud-fog', heat: 'thermometer-sun' };
const NIGHT_ICON = { clear: 'moon-star', cloudy: 'cloud-moon', drizzle: 'cloud-moon-rain', heat: 'moon-star' };
const RAINY = new Set(['drizzle', 'rain', 'storm']);
const LIT_FROM = 2;                 // nível de estádio que já tem refletor (js/scene/stadium-small.js)
const GAME = 1.9;                   // horas entre o apito inicial e o final, com intervalo

/** Horários de tabela por divisão: [dia, hora, peso]. Várzea de dia; Estadual à tarde; daí para cima a noite ganha espaço. */
const TABLE = [
  [['domingo', 9.5, 4], ['domingo', 10, 3], ['domingo', 15.5, 4], ['sábado', 15, 2], ['domingo', 16, 2]],
  [['domingo', 16, 5], ['sábado', 16, 4], ['domingo', 11, 2], ['quarta', 15.5, 1], ['sábado', 18.5, 2], ['quarta', 20, 2]],
  [['sábado', 16, 4], ['domingo', 16, 4], ['sábado', 19, 3], ['quarta', 20, 3], ['domingo', 11, 1], ['domingo', 18.5, 2]],
  [['sábado', 17, 3], ['domingo', 16, 3], ['sábado', 19.5, 3], ['segunda', 20, 2], ['quarta', 19.5, 3], ['domingo', 11, 1]],
  [['sábado', 16.5, 3], ['sexta', 21.5, 2], ['terça', 21.5, 3], ['sábado', 19, 3], ['domingo', 16, 2], ['domingo', 18.5, 2], ['quarta', 19, 2]],
  [['quarta', 21.5, 4], ['quinta', 20, 2], ['sábado', 16.5, 2], ['sábado', 21, 3], ['domingo', 16, 4], ['domingo', 18.5, 3], ['domingo', 11, 1], ['segunda', 20, 1], ['sábado', 18.5, 2]],
];
/** O ano do Sudeste, de janeiro a dezembro: chance de chuva, parte da chuva que é temporal, de céu fechado, de neblina (de manhã) e de calorão (no meio do dia). */
const YEAR = {
  rain: [0.4, 0.38, 0.33, 0.2, 0.13, 0.07, 0.05, 0.07, 0.16, 0.27, 0.36, 0.42],
  storm: [0.3, 0.3, 0.25, 0.15, 0.1, 0.05, 0.05, 0.05, 0.15, 0.25, 0.3, 0.3],
  cloud: [0.2, 0.2, 0.2, 0.22, 0.22, 0.16, 0.14, 0.14, 0.18, 0.2, 0.22, 0.2],
  fog: [0.03, 0.03, 0.06, 0.14, 0.3, 0.45, 0.45, 0.35, 0.15, 0.05, 0.03, 0.03],
  heat: [0.3, 0.3, 0.22, 0.08, 0.02, 0, 0, 0.04, 0.2, 0.24, 0.2, 0.28],
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const round2 = (v) => Math.round(v * 100) / 100;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const stream = (state, topic, round) => createRng(`${state?.sim?.seed ?? 'antigo'}:clima:${topic}:${state?.season?.number ?? 1}:${round}`);
const pick = (rng, list, weightOf) => { let total = 0; for (const x of list) total += weightOf(x); let r = random(rng) * total; for (const x of list) { r -= weightOf(x); if (r < 0) return x; } return list[list.length - 1]; };

/** 'quarta, 21h45', no formato que a imprensa já usa para a transmissão. */
export const kickoffLabel = (day, hour) => { const h = Math.floor(hour + 1e-6), m = Math.round((hour - h) * 60); return `${day}, ${h}h${m ? String(m).padStart(2, '0') : ''}`; };
function parseKickoff(text) { const m = /^(\S+),\s*(\d{1,2})h(\d{2})?$/.exec(String(text || '').trim()); return m ? { day: m[1], hour: +m[2] + (m[3] ? +m[3] / 60 : 0) } : null; }

/** Mês do ano (0 = janeiro) em que cai a rodada: a temporada vai de fevereiro a dezembro. */
export function monthOf(state, round = state?.season?.round ?? 0) {
  const total = Math.max(1, state?.season?.totalRounds ?? state?.season?.fixtures?.length ?? 14);
  return 1 + Math.min(10, Math.floor(clamp(round / total, 0, 0.999) * 11));
}
/** Nascer e pôr do sol no mês, em horas: dia curto em junho, comprido em dezembro. */
export function sunTimes(month) { const k = Math.cos((month - 5.7) / 12 * Math.PI * 2); return { rise: round2(5.9 + 0.7 * k), set: round2(18 - 0.6 * k) }; }

const tvOf = (state, round) => { const tv = state?.press?.tv; return tv && tv.accepted === true && tv.round === round ? tv : null; };
const game = (state, round) => { const me = state?.teams?.find((t) => t.isPlayer)?.id, g = me && state.season?.fixtures?.[round]?.find((q) => q.homeId === me || q.awayId === me); return g ? { round, isHome: g.homeId === me, homeId: g.homeId } : null; };
const venueOf = (state, g) => Math.max(0, (g.isHome ? state.buildings?.stadium?.level : state.teams?.find((t) => t.id === g.homeId)?.stadiumLevel) ?? 0);

/** Horário do jogo: o da transmissão, quando há; senão um de tabela, coerente com a divisão. Campo sem refletor só recebe jogo que acaba, no máximo, no lusco-fusco. */
export function kickoffFor(state, { round, venueLevel = 0 }) {
  const tv = tvOf(state, round), p = tv && parseKickoff(tv.kickoff);
  if (p) return { day: p.day, hour: round2(p.hour), label: kickoffLabel(p.day, p.hour), tv: true };
  const { set } = sunTimes(monthOf(state, round)), lit = venueLevel >= LIT_FROM, list = TABLE[clamp(state?.season?.division ?? 0, 0, TABLE.length - 1) | 0];
  const ok = list.filter(([, hour]) => lit || hour + GAME <= set + 0.75), [day, hour] = pick(stream(state, 'hora', round), ok.length ? ok : list.slice(0, 1), (s) => s[2]);
  return { day, hour, label: kickoffLabel(day, hour), tv: false };
}

/** Tempo do jogo, pelo mês e pela hora: verão com pancada, inverno seco com neblina de manhã, calorão no meio do dia. */
export function weatherFor(state, round, kickoff) {
  const rng = stream(state, 'tempo', round), m = monthOf(state, round), h = kickoff?.hour ?? 16, u = random(rng), v = random(rng), w = random(rng), q = random(rng), t = random(rng);
  const morning = h < 10.6, late = h >= 15, pRain = YEAR.rain[m] * (morning ? 0.5 : late ? 1.25 : 0.9), pFog = morning ? YEAR.fog[m] : h >= 20.5 ? YEAR.fog[m] * 0.2 : 0, pHeat = h >= 10.5 && h <= 16.6 ? YEAR.heat[m] : 0;
  const make = (kind, lo, hi, w0, w1) => ({ kind, wet: round2(lo + (hi - lo) * v), wind: round2(w0 + (w1 - w0) * w) });
  let sky;
  if (u < pRain) {
    const k = q < YEAR.storm[m] ? 'storm' : q < 0.62 ? 'rain' : 'drizzle';
    sky = k === 'storm' ? make('storm', 0.92, 1, 0.6, 0.9) : k === 'rain' ? make('rain', 0.68, 0.86, 0.3, 0.6) : make('drizzle', 0.32, 0.5, 0.1, 0.4);
    const minute = 20 + Math.floor(t * 50);
    if (k !== 'drizzle' && t < 0.34 && YEAR.heat[m] > 0.1) sky = { ...make(h >= 10.5 && h <= 16.6 && q > 0.3 ? 'heat' : 'cloudy', 0, 0, 0.1, 0.4), shift: { minute, kind: sky.kind, wet: sky.wet, wind: sky.wind } };      // pancada de verão: o tempo fecha com a bola rolando
    else if (k === 'rain' && t > 0.8) sky.shift = { minute, kind: 'cloudy', wet: round2(sky.wet * 0.7), wind: sky.wind };                                                                                         // a chuva dá trégua, o campo fica pesado
    else if (k === 'drizzle' && t > 0.78) sky.shift = { minute: Math.max(46, minute), kind: 'rain', wet: 0.74, wind: round2(sky.wind + 0.2) };                                                                     // a garoa engrossa no segundo tempo
  } else if (u < pRain + pFog) sky = { ...make('fog', 0.1, 0.2, 0, 0.1), ...(morning ? { shift: { minute: 22 + Math.floor(t * 30), kind: 'clear', wet: 0.08, wind: 0.15 } } : {}) };      // neblina de manhã levanta com o sol
  else if (u < pRain + pFog + pHeat) sky = make('heat', 0, 0, 0, 0.2);
  else if (u < pRain + pFog + pHeat + YEAR.cloud[m]) sky = make('cloudy', 0, q < 0.25 ? 0.3 : 0, 0.1, 0.5);      // um quarto dos dias nublados vem depois de chuva: gramado ainda molhado
  else sky = make('clear', 0, 0, 0.1, 0.4);
  return sky;
}

/** Gancho do começo da partida: grava o horário e o tempo do jogo. Não toca em mais nada. */
export function openSky(state) {
  const m = state?.match; if (!m) return;
  try { m.kickoff = kickoffFor(state, { round: m.round, venueLevel: m.venueLevel ?? 0 }); m.weather = weatherFor(state, m.round, m.kickoff); } catch { delete m.kickoff; delete m.weather; }
}

/** O tempo num minuto do jogo, já com a virada. */
export function weatherAt(weather, minute = 0) { const s = weather?.shift, on = s && minute >= s.minute, q = on ? s : weather || {}; return { kind: SKY_KINDS.includes(q.kind) ? q.kind : 'clear', wet: clamp(+q.wet || 0), wind: clamp(+q.wind || 0) }; }
/** Hora do relógio num minuto do jogo (o intervalo conta). */
export const hourAt = (kickoff, minute = 0, half = 1) => round2(((kickoff?.hour ?? 16) + (clamp(minute, 0, 130) + (half > 1 ? 15 : 0)) / 60) % 24);
const dark = (hour, sun) => hour > sun.set + 0.35 || hour < sun.rise - 0.35;

function pack(state, g, kickoff, weather, minute, half, live) {
  const month = monthOf(state, g.round), sun = sunTimes(month), now = weatherAt(weather, live ? minute : 0), hour = live ? hourAt(kickoff, minute, half) : kickoff.hour, night = dark(hour, sun), venueLevel = g.venueLevel;
  const turn = weather?.shift && !live ? weatherAt(weather, 999) : null, sky = TEXT[now.kind], when = cap(kickoff.label);
  return {
    live, round: g.round, isHome: g.isHome, venueLevel, lit: venueLevel >= LIT_FROM, month, sun, kickoff, hour, night, endsDark: dark(kickoff.hour + GAME, sun),
    weather: now, forecast: turn, raining: RAINY.has(now.kind), rainExpected: RAINY.has(now.kind) || RAINY.has(turn?.kind) || RAINY.has(weather?.kind) || RAINY.has(weather?.shift?.kind),
    when, sky, label: `${when} · ${sky}`, icon: (night && NIGHT_ICON[now.kind]) || ICON[now.kind],
    hint: turn && turn.kind !== now.kind ? (RAINY.has(turn.kind) ? 'Previsão de chuva durante o jogo' : now.kind === 'fog' ? 'A neblina deve levantar' : RAINY.has(now.kind) ? 'A chuva deve dar trégua' : null) : null,
  };
}

/**
 * Hora e tempo do jogo, para as telas e para a cena. Com a partida aberta, o do minuto atual; fora dela, o do próximo jogo. null se não há jogo.
 * → { live, round, isHome, venueLevel, lit, month, sun: { rise, set }, kickoff, hour, night, endsDark, weather: { kind, wet, wind }, forecast, raining, rainExpected, when, sky, label, icon, hint }
 */
export function matchSky(state) {
  try {
    if (!state?.season) return null;
    const m = state.match;
    if (m) {
      const g = { round: m.round, isHome: m.isHome !== false, venueLevel: m.venueLevel ?? 0 }, kickoff = m.kickoff?.label ? m.kickoff : kickoffFor(state, g), weather = m.weather?.kind ? m.weather : weatherFor(state, m.round, kickoff);
      return pack(state, g, kickoff, weather, m.minute ?? 0, m.half ?? 1, true);
    }
    if (state.season.over) return null;
    const g = game(state, state.season.round); if (!g) return null;
    g.venueLevel = venueOf(state, g); const kickoff = kickoffFor(state, g);
    return pack(state, g, kickoff, weatherFor(state, g.round, kickoff), 0, 1, false);
  } catch { return null; }
}

/** O tempo na maquete do clube: o do próximo jogo em casa (a hora é a do relógio de quem joga). → { round, month, sun, weather: { kind, wet, wind }, kickoff } */
export function clubSky(state) {
  try {
    const s = state?.season; if (!s) return null;
    const total = s.totalRounds ?? s.fixtures?.length ?? 0, month = monthOf(state, Math.min(s.round ?? 0, Math.max(0, total - 1))), sun = sunTimes(month), plain = { round: null, month, sun, weather: { kind: 'clear', wet: 0, wind: 0.2 }, kickoff: null };
    if (s.over) return plain;
    for (let r = s.round ?? 0; r < total; r++) { const g = game(state, r); if (!g?.isHome) continue; g.venueLevel = venueOf(state, g); const kickoff = kickoffFor(state, g), w = weatherFor(state, r, kickoff); return { round: r, month, sun, weather: weatherAt(w, 0), kickoff }; }
    return plain;
  } catch { return null; }
}

const NOTES = {
  storm: ['Jogo debaixo de temporal, com raio ao longe e poça na intermediária.', 'Temporal do primeiro ao último minuto: a bola parava na poça.', 'O céu desabou. Quem ficou na arquibancada merece camisa autografada.'],
  rain: ['Choveu o jogo inteiro: bola pesada e gramado encharcado.', 'Chuva forte do apito inicial ao final. A torcida não arredou o pé.', 'Jogo de capa de chuva: gramado alagado e bola espirrando.'],
  fog: ['Neblina fechada: da arquibancada mal se via o outro gol.', 'Jogo na neblina. O goleiro só soube do ataque quando ele chegou.'],
  fogUp: ['A neblina só levantou aos {min} minutos.', 'Até os {min} minutos, a neblina escondeu meio campo.'],
  heat: ['Calorão de rachar: parada para água e camisa ensopada.', 'Sol de fritar ovo na arquibancada. O vendedor de picolé fez a festa.'],
  rainIn: ['A pancada de chuva chegou aos {min} minutos e lavou o gramado.', 'O tempo virou aos {min} minutos: do sol para a pancada de chuva.', 'Aos {min} minutos, o céu fechou e a chuva caiu de uma vez.'],
  rainOut: ['A chuva deu trégua aos {min} minutos, mas o campo ficou pesado.', 'Parou de chover aos {min} minutos. A poça ficou.'],
  harder: ['A garoa engrossou no segundo tempo e virou chuva de verdade.'],
  dusk: ['O jogo acabou no lusco-fusco: no fim, mal dava para ver a bola.', 'Sem refletor, o apito final veio junto com o escuro.'],
  bulbs: ['Jogo de noite em campo sem refletor: valeu a gambiarra de lâmpada e o farol dos carros.'],
};
/**
 * Para o relatório da rodada: o selo e, quando o clima marcou o jogo, uma frase. → { label, icon, note } (note pode ser null) ou null.
 * Recebe a partida já encerrada; não lê nada que mude depois dela.
 */
export function skyReport(state, match) {
  try {
    const m = match || state?.match; if (!m || !state?.season) return null;
    const g = { round: m.round, isHome: m.isHome !== false, venueLevel: m.venueLevel ?? 0 }, kickoff = m.kickoff?.label ? m.kickoff : kickoffFor(state, g), w = m.weather?.kind ? m.weather : weatherFor(state, m.round, kickoff);
    const sun = sunTimes(monthOf(state, m.round)), a = weatherAt(w, 0), b = weatherAt(w, 999), s = w.shift, rng = stream(state, 'frase', m.round), say = (key) => { const L = NOTES[key]; return L[Math.floor(random(rng) * L.length)].replace('{min}', String(s?.minute ?? 45)); };
    let note = null;
    if (s && RAINY.has(b.kind) && !RAINY.has(a.kind)) note = say('rainIn');
    else if (s && a.kind === 'drizzle' && b.kind === 'rain') note = say('harder');
    else if (s && RAINY.has(a.kind) && !RAINY.has(b.kind)) note = say('rainOut');
    else if (s && a.kind === 'fog') note = say('fogUp');
    else if (NOTES[a.kind]) note = say(a.kind);
    else if (g.venueLevel < LIT_FROM && dark(kickoff.hour, sun)) note = say('bulbs');
    else if (g.venueLevel < LIT_FROM && dark(kickoff.hour + GAME - 0.2, sun)) note = say('dusk');
    const top = RAINY.has(b.kind) && !RAINY.has(a.kind) ? b : a, when = cap(kickoff.label);
    return { label: `${when} · ${TEXT[top.kind]}`, icon: (dark(kickoff.hour + 0.5, sun) && NIGHT_ICON[top.kind]) || ICON[top.kind], note };
  } catch { return null; }
}
