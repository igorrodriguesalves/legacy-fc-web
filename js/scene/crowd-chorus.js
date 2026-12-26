// Um sinal para o setor e as bandeiras. Entre 0 e 1, é a força do coro.
// O gol e os dois tipos de lamento usam o tempo do lance, sem depender do relógio da bateria.
const GOAL = 2, NEAR = -1, LOST = -2;
export function response(mood, group, atmosphere, intensity, reduced) {
  const a = atmosphere, guest = group === 1;
  if (reduced || a?.closedDoors || (guest && a?.awayFans === false) || (group === 2 && a?.ban)) return 0;
  if (mood === 'goal') return GOAL;
  if (mood === 'hands') return NEAR;
  if (mood === 'lost' || mood === 'gutted') return LOST;
  if (!guest && a?.protest) return 0;
  if (mood === 'party' || mood === 'win') return .96;
  const band = !a || (guest ? a.guestBand : a.band);
  if (mood === 'support' || mood === 'entrance') return band ? .85 : .47;
  if (!band) return 0;
  if (mood === 'sing' || mood === 'sway') return .96;
  if (mood === 'base') return .54 * Math.max(0, Math.min(1, (intensity - .23) / .52));
  return 0;
}

// x é a hora da mudança, yz a origem no estádio e w o sinal de cima.
// A distância da resposta é calculada no vértice, fora da busca por lugares.
export const CHORUS = `
uniform vec4 uChorus[3];
float terrace(int groupId, vec3 site, float time, float beat){
  vec4 h=uChorus[groupId];
  if(h.w==0.) return 0.;
  float range=distance(site.xz,h.yz)+.55*max(site.y,0.), age=time-h.x;
  if(h.w==${GOAL}.) {
    // Depois do primeiro grito a 130 m/s, o setor do gol levanta os panos. As curvas vão atrás.
    float t=age-1.05-range/73.;
    return smoothstep(0.,.38,t)*(1.-smoothstep(.76,1.31,t));
  }
  if(h.w<0.){
    // No quase gol erguem os braços por um instante antes de levar as mãos à cabeça.
    float t=age-(h.w==${LOST}. ? range/130.+.35 : .0025*range);
    if(h.w==${NEAR}. && t<.32) return .72*smoothstep(0.,.09,t)*(1.-smoothstep(.13,.32,t));
    return -smoothstep(.29,.58,t)*(1.-smoothstep(1.,1.54,t));
  }
  // Quatro tempos, dois para cada lado. Três chamadas e uma pausa.
  float block=mod(floor((range+5.)/23.),2.);
  float t=mod(beat-2.*block-min(.38,.016*max(site.y,0.)),16.);
  float bar=mod(t,4.);
  return h.w*step(t,12.)*smoothstep(.06,.74,bar)*(1.-smoothstep(1.44,2.35,bar));
}
`;

// Nas fileiras articuladas só calculamos isto quando alguém com cachecol escolhe um novo gesto.
export function scarfTiming(site, signal, wave) {
  const range = Math.hypot(site.x - signal.y, site.z - signal.z) + .55 * Math.max(0, site.y);
  if (signal.w === GOAL) {
    // O primeiro pulo já saiu. A segunda levantada (1,53 s no gesto) chega junto do setor.
    if (wave > range / 130 + .54) return null;
    return { sp: 1.53 / (1.55 + range / 73 - wave), ph: 0 };
  }
  const block = Math.floor((range + 5) / 23) % 2;
  return { ph: -(2 * block + Math.min(.38, .016 * Math.max(site.y, 0))) / 4 };
}
