// Receita de luz e de céu para uma hora e um tempo (docs/CLIMA.md). Conta pura, sem Three.js: cores em sRGB de 0 a 1, forças nas unidades das luzes de index.js.
// A tarde de céu limpo (15h) devolve exatamente a luz que o jogo sempre teve: sol '#ffdcae' 3.1 em (-68, 84, 74), céu '#dcebff', chão '#a58a5e' 1.85, contraluz '#dcd0e6' 0.8.
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const C = (...list) => list.map(hex);
const RAD = Math.PI / 180, DIST = 131, AZ0 = Math.atan2(74, -68);      // distância e rumo do sol de sempre

// Céu por momento: [alto, meio, horizonte]. O horizonte é também a cor da névoa da cidade.
const SKY = { day: C('#6fa9d2', '#a3cbe0', '#d9dfd6'), morning: C('#74aedb', '#b4d6e6', '#f1e3cd'), gold: C('#6f9cc8', '#cfd0c4', '#f6cf96'), dusk: C('#374c8a', '#a184a4', '#f29a5e'), blue: C('#16224f', '#2b3a74', '#5c5f97'), night: C('#070c22', '#111a3c', '#252d58') };
const GREY = { day: C('#8794a0', '#a9b3b8', '#c4c9c8'), dusk: C('#484e66', '#6a6779', '#96877f'), night: C('#12172a', '#1c2236', '#2e3348') };
const MIST = C('#e3e8e8', '#3d445c');

/** Para onde cada tempo leva o céu: nuvem, chuva caindo, neblina, calorão e temporal, de 0 a 1. */
export const WEATHER = {
  clear: { cloud: 0, rain: 0, fog: 0, heat: 0, storm: 0 }, cloudy: { cloud: 0.82, rain: 0, fog: 0, heat: 0, storm: 0 }, drizzle: { cloud: 0.9, rain: 0.34, fog: 0.12, heat: 0, storm: 0 },
  rain: { cloud: 1, rain: 0.8, fog: 0.16, heat: 0, storm: 0 }, storm: { cloud: 1, rain: 1, fog: 0.2, heat: 0, storm: 1 }, fog: { cloud: 0.45, rain: 0, fog: 1, heat: 0, storm: 0 }, heat: { cloud: 0, rain: 0, fog: 0, heat: 1, storm: 0 },
};
/** Neblina só de manhã cedo ou tarde da noite, e calorão só com sol alto: na maquete a hora é a do relógio de quem joga, não a do jogo. */
export function kindAt(kind, hour, sun = { rise: 6, set: 18 }) { if (kind === 'fog' && hour > sun.rise + 3.6 && hour < 20.5) return 'clear'; if (kind === 'heat' && (hour < 9.5 || hour > sun.set - 0.6)) return 'clear'; return WEATHER[kind] ? kind : 'clear'; }
/** 0 de dia, 1 de noite fechada. O lusco-fusco dura perto de uma hora: começa a escurecer 20 minutos antes do pôr do sol e fecha 45 minutos depois. */
export const nightAt = (hour, rise = 6, set = 18) => 1 - sm(rise - 0.6, rise + 0.6, hour) * (1 - sm(set - 0.35, set + 0.75, hour));
/** Hora que, no relógio fixo do estádio (stadium-light.js: escurece de 17,4 a 19), dá a mesma noite k. */
export function lampHour(k) { k = cl(k); if (k <= 0.001) return 13; if (k >= 0.999) return 22; let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (m * m * (3 - 2 * m) < k) a = m; else b = m; } return 17.4 + 1.6 * a; }

/**
 * P: { hour, rise, set, cloud, rain, fog, heat, storm, wet, lit (o lugar tem refletor), inside (a câmera está no jogo) }.
 * → { night, lamps, sun: { color, intensity, position, k: [dx, dz] da sombra por unidade de altura, alpha }, hemi: { sky, ground, intensity }, rim: { color, intensity },
 *     sky: [alto, meio, horizonte], fog: { color, k }, stars, moon, disc, cloud, rain, wet, heat, storm, glow (janelas e postes acesos) }
 */
export function recipeOf(P = {}) {
  const rise = P.rise ?? 6, set = P.set ?? 18, hour = (((P.hour ?? 15) % 24) + 24) % 24, cloud = cl(P.cloud ?? 0), rain = cl(P.rain ?? 0), fogW = cl(P.fog ?? 0), storm = cl(P.storm ?? 0), heat = cl(P.heat ?? 0), lit = P.lit !== false, inside = !!P.inside;
  const night = nightAt(hour, rise, set), day = 1 - night, t = cl((hour - rise) / (set - rise)), s = Math.sin(Math.PI * t), am = hour < (rise + set) / 2;
  const el0 = 17 + 29.2 * Math.pow(s, 0.7), low = 1 - sm(17.5, 31, el0), gold = low * (am ? 0.4 : 1) * (1 - cloud * 0.85), fresh = am ? sm(0.42, 0.12, t) * (1 - cloud) : 0;
  // Céu: do dia para o dourado, daí o pôr do sol, a hora azul e a noite; nublado puxa tudo para o cinza.
  const tw = (A, B, D, N) => (night < 0.42 ? mix3(A, B, night / 0.42) : night < 0.72 ? mix3(B, D, (night - 0.42) / 0.3) : mix3(D, N, (night - 0.72) / 0.28));
  const sky = [0, 1, 2].map((i) => {
    const d = mix3(mix3(SKY.day[i], SKY.morning[i], fresh), SKY.gold[i], gold), clear = tw(d, SKY.dusk[i], SKY.blue[i], SKY.night[i]), g = tw(GREY.day[i], GREY.dusk[i], GREY.night[i], GREY.night[i]).map((v) => v * (1 - 0.16 * rain * day));
    const c = mix3(clear, g, cloud * 0.94), m = mix3(MIST[0], MIST[1], night); return mix3(c, m, fogW * [0.34, 0.62, 0.86][i]);
  });
  const hot = heat * day * (1 - cloud); if (hot > 0.01) { sky[2] = mix3(sky[2], hex('#efe6cf'), hot * 0.4); sky[1] = mix3(sky[1], hex('#cfdde0'), hot * 0.3); }      // calorão: horizonte esbranquiçado
  // Sol: altura e rumo pela hora; de noite vira o luar (maquete) ou a luz dos refletores (partida), mais alto e mais a prumo.
  const nightEl = inside ? (lit ? 68 : 52) : 56, up = sm(0.38, 0.9, night), el = mix(el0, nightEl, up) * RAD, az = AZ0 + (am ? 14 * sm(0.45, 0.05, t) : -10 * sm(0.78, 1, t)) * RAD * (1 - up);
  const dir = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], k = 1 / Math.tan(el);
  const warm = mix3(mix3(hex('#ffdcae'), hex('#fff1d8'), fresh), hex('#ff9f4a'), gold), dayCol = mix3(warm, hex('#e6ebf0'), cloud * 0.8), nightCol = hex(inside && lit ? '#eef3ff' : inside ? '#ffd9a0' : '#b6caff');
  const dayI = 3.1 * (1 - 0.52 * cloud - 0.12 * rain - 0.2 * fogW * (1 - cloud)) * (1 - 0.16 * gold), nightI = inside ? (lit ? 1.5 : 0.72) : 1.5 * (1 - 0.25 * cloud);
  const sun = { color: mix3(dayCol, nightCol, sm(0.3, 0.8, night)), intensity: dayI * Math.pow(day, 1.25) + nightI * Math.pow(night, 1.6), position: dir.map((v) => v * DIST), k: [-Math.cos(az) * k, -Math.sin(az) * k], alpha: mix(0.36 * (1 - 0.6 * cloud) * (1 - 0.3 * gold), inside && lit ? 0.22 : 0.16, night) };
  // Luz ambiente: de noite é azulada e clara, nunca um breu (dá para ler a tela no celular, debaixo de sol).
  const hs = mix3(mix3(mix3(hex('#dcebff'), hex('#c4c9f2'), gold * 0.8), hex('#d0d7dd'), cloud * 0.85), hex(inside && lit ? '#8ea2d8' : inside ? '#7f8fc4' : '#86a0e4'), night);
  const hg = mix3(mix3(hex('#a58a5e'), hex('#8f8a80'), cloud * 0.6), hex(inside && lit ? '#4c6a4e' : inside ? '#2c3757' : '#46557f'), night);
  const hemi = { sky: hs, ground: hg, intensity: mix(1.85 * (1 + 0.1 * cloud - 0.12 * rain) * (1 - 0.2 * gold), inside ? (lit ? 1.14 : 1.42) : 2.1, night) };
  const rim = { color: mix3(mix3(hex('#dcd0e6'), hex('#f2b78a'), gold * 0.6), hex('#7f9be0'), night), intensity: mix(0.8 * (1 - 0.3 * cloud), inside && lit ? 1.05 : 0.62, night) };
  const lamps = Math.max(sm(0.22, 0.6, night), 0.55 * storm * day, 0.3 * sm(0.75, 1, cloud) * rain * day);      // refletor e poste acendem no lusco-fusco e em tarde de temporal
  return {
    night, lamps, sun, hemi, rim, sky, fog: { color: sky[2], k: fogW }, stars: Math.pow(night, 3) * (1 - cloud) * (1 - fogW * 0.8), moon: sm(0.5, 1, night) * (1 - cloud * 0.9) * (1 - fogW * 0.7), disc: day * (1 - cloud) * (1 - fogW * 0.6),
    cloud, rain, storm, heat: heat * day * sm(0.25, 0.7, s), wet: cl(P.wet ?? 0), glow: sm(0.3, 0.72, night),
  };
}

const lerpAny = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerpAny(v, b[i], t)) : typeof a === 'number' ? a + (b - a) * t : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((k) => [k, lerpAny(a[k], b[k], t)])) : b);
/** Mistura duas receitas (t de 0 a 1), campo a campo. */
export const mixRecipe = (a, b, t) => (!a || t >= 1 ? b : t <= 0 ? a : lerpAny(a, b, t));
/** Luminância aproximada de uma cor sRGB, para a guarda de legibilidade. */
export const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
