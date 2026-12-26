// Adversário que pensa: treinador, jeito de jogar, fase, desgaste, reforços e postura durante o jogo.
import { BALANCE, COACH_PROFILES, MENTALITIES, PLAYER_TEAM_ID } from './constants.js';
import { BR, COACH_FIRST } from './names.js';
import { chance, createRng, gauss, pick, random } from './rng.js';
import { addNews, clamp, round2 } from './util.js';
import { divisionInfo, leagueTable, nextFixture, recentForm, teamById } from './league.js';
import { allTactics, cleanTactics, edgeReasons, fitBonus, styleText, tacticEdge, tacticFit, tacticLabel, tacticLoad } from './tactics.js';
import { lineupStrength } from './lineup.js';
import { opponentPlayers } from './match.js';
import { rivalReasons } from './press-hooks.js';

const weightedPick = (rng, table) => {
  const list = Object.entries(table);
  let r = random(rng) * list.reduce((s, [, w]) => s + w, 0);
  return (list.find(([, w]) => (r -= w) < 0) ?? list[0])[0];
};

// Gosto de cada perfil: pesos do sorteio do jeito de jogar.
const TASTE = {
  cautious: { style: { possession: 1, balanced: 3, counter: 5, direct: 2 }, pressing: { low: 5, mid: 4, high: 0.5 }, line: { deep: 6, normal: 3, high: 0.5 }, tempo: { slow: 4, normal: 5, fast: 1 }, mentality: { defensive: 4, balanced: 6, attacking: 0 } },
  bold: { style: { possession: 3, balanced: 2, counter: 1, direct: 4 }, pressing: { low: 0.5, mid: 3, high: 6 }, line: { deep: 0.5, normal: 3, high: 6 }, tempo: { slow: 1, normal: 4, fast: 5 }, mentality: { defensive: 0, balanced: 6, attacking: 4 } },
  pragmatic: { style: { possession: 1.5, balanced: 5, counter: 2.5, direct: 3 }, pressing: { low: 2, mid: 6, high: 2 }, line: { deep: 3, normal: 6, high: 1.5 }, tempo: { slow: 2, normal: 6, fast: 2 }, mentality: { defensive: 1, balanced: 9, attacking: 1 } },
  strategist: { style: { possession: 5, balanced: 2, counter: 3, direct: 1 }, pressing: { low: 2, mid: 3, high: 4 }, line: { deep: 2, normal: 4, high: 4 }, tempo: { slow: 4, normal: 4, fast: 2 }, mentality: { defensive: 1, balanced: 8, attacking: 1 } },
  motivator: { style: { possession: 1, balanced: 3, counter: 2.5, direct: 5 }, pressing: { low: 1, mid: 4, high: 4 }, line: { deep: 2.5, normal: 5, high: 2 }, tempo: { slow: 1, normal: 4, fast: 5 }, mentality: { defensive: 1, balanced: 7, attacking: 2 } },
};
// Minuto em que passa a arriscar (perdendo) e a segurar (ganhando por um).
const CLOCK = { cautious: [76, 58], bold: [52, 86], pragmatic: [66, 74], strategist: [62, 74], motivator: [58, 80] };

// Sorteio próprio do clube: não gasta o gerador da partida e não muda ao recarregar.
export function ensureRival(state, team) {
  if (team.isPlayer) return team;
  if (!team.coach || !team.style) {
    const rng = createRng(`${state.sim.seed}:banco:${team.id}:${team.name}`);
    const profile = pick(rng, COACH_PROFILES).id;
    const taste = TASTE[profile];
    team.coach ??= { name: `${pick(rng, COACH_FIRST)} ${pick(rng, BR.last)}`, profile };
    const t = TASTE[team.coach.profile] ?? taste;
    team.style ??= Object.fromEntries(['style', 'pressing', 'line', 'tempo', 'mentality'].map((k) => [k, weightedPick(rng, t[k])]));
  }
  team.form ??= 0;     // fase, de -3 a 3
  team.wear ??= 0;     // desgaste do elenco, de 0 a 3 (interno)
  return team;
}

// Força de hoje: base, fase e desgaste.
export function teamNow(team) {
  const x = (team.form ?? 0) * 0.6 - (team.wear ?? 0) * 0.6;
  return { atk: team.atk + x, mid: team.mid + x, def: team.def + x };
}

// ---------- durante a partida ----------
export function wantedMentality(team, minute, lead, reds) {
  const { profile } = team.coach;
  const [chase, hold] = CLOCK[profile] ?? CLOCK.pragmatic;
  if (lead <= -4 && minute >= 60) return 'defensive';
  if (lead < 0 && minute >= chase - (lead <= -2 ? 12 : 0)) return 'attacking';
  if (lead >= 1 && minute >= hold - (lead >= 2 ? 10 : 0)) return 'defensive';
  if (reds > 0 && lead >= 0) return 'defensive';
  if (lead >= 3) return 'balanced';
  return MENTALITIES.includes(team.style.mentality) ? team.style.mentality : 'balanced';
}

// Resposta do banco deles à sua tática: escolhe entre alguns ajustes possíveis, não o perfeito.
export function counterPlan(rng, theirs, mine, gap) {
  const value = (t) => { const a = tacticEdge(t, mine, gap); const b = tacticEdge(mine, t, -gap); return a.atk + a.def + 0.6 * a.mid - b.atk - b.def - 0.6 * b.mid; };
  const near = allTactics().filter((t) => ['style', 'pressing', 'line', 'tempo'].filter((k) => t[k] !== theirs[k]).length <= 1);
  return near.map((t) => [value(t) + gauss(rng, 0, 1), t]).sort((a, b) => b[0] - a[0])[0][1];
}

// ---------- durante a temporada ----------
export function weeklyRivals(state, round) {
  const { rng, season } = state;
  for (const team of state.teams) {
    if (team.isPlayer) continue;
    const game = season.fixtures[round].find((g) => g.homeId === team.id || g.awayId === team.id);
    const diff = game?.score ? (game.score[0] - game.score[1]) * (game.homeId === team.id ? 1 : -1) : 0;
    const swing = team.coach.profile === 'motivator' ? 1.4 : 1;
    team.form = round2(clamp(team.form * 0.82 + (Math.sign(diff) * 0.35 + gauss(rng, 0, 0.35)) * swing, -3, 3));
    // Quem aperta e corre chega ao fim da temporada mais gasto.
    const pace = tacticLoad(team.style) - 0.97;
    team.wear = round2(clamp(team.wear + (14 / season.totalRounds) * (0.07 + pace * 0.5) + gauss(rng, 0, 0.08), 0, 3));
  }
  reactToLeader(state);
  if (season.round === Math.floor(season.totalRounds / 2)) midSeason(state);
}

const weakest = (team) => ['atk', 'mid', 'def'].reduce((a, b) => (team[b] < team[a] ? b : a));
const PLACE = { atk: 'o ataque', mid: 'o meio-campo', def: 'a defesa' };

// Janela do meio do ano: quem está mal se mexe, quem está gasto descansa.
function midSeason(state) {
  const { rng } = state;
  const table = leagueTable(state);
  for (const { teamId, pos } of table) {
    const team = teamById(state, teamId);
    if (team.isPlayer) continue;
    team.wear = round2(team.wear * 0.6);
    if (!chance(rng, pos <= 3 || pos > table.length - 3 ? 0.55 : 0.3)) continue;
    const key = weakest(team);
    team[key] = clamp(team[key] + 1 + (chance(rng, 0.4) ? 1 : 0), 1, 97);
    if (pos <= 3) addNews(state, 'club', `O ${team.name} contratou e reforçou ${PLACE[key]} para o returno.`);
  }
}

// Disparou na ponta? Os perseguidores diretos abrem o bolso, uma vez por temporada.
function reactToLeader(state) {
  const { season, sim } = state;
  if (sim.chaseSeason === season.number || season.round < season.totalRounds * 0.4 || season.round > season.totalRounds - 3) return;
  const table = leagueTable(state);
  if (table[0].teamId !== PLAYER_TEAM_ID || table[0].pts - table[1].pts < 5) return;
  sim.chaseSeason = season.number;
  const names = [];
  for (const row of table.slice(1, 4)) {
    const team = teamById(state, row.teamId);
    const key = weakest(team);
    team[key] = clamp(team[key] + 2, 1, 97);
    team.form = round2(Math.min(3, team.form + 0.8));
    names.push(team.name);
  }
  addNews(state, 'club', `Você disparou na ponta e os rivais reagiram: ${names.slice(0, 2).join(' e ')} foram às compras.`);
}

// ---------- olheiro ----------
const SCOUT_RIGHT = [0.7, 0.8, 0.88, 0.95];   // chance de ler certo cada detalhe, por nível da sede

export function scoutReport(state) {
  const fixture = nextFixture(state);
  if (!fixture) return null;
  const team = fixture.opponent;
  const level = state.buildings.office.level;
  // Sorteio do relatório: o mesmo durante a semana inteira.
  const rng = createRng(`${state.sim.seed}:olheiro:${state.season.number}:${state.season.round}:${team.id}`);
  const seen = { ...team.style };
  const wrong = { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' };
  for (const key of Object.keys(wrong)) if (random(rng) > SCOUT_RIGHT[level]) seen[key] = wrong[key];

  const now = teamNow(team);
  const mine = lineupStrength(state);
  const avg = BALANCE.strength[state.season.division];
  const strengths = [];
  const weaknesses = [];
  const words = {
    atk: ['Ataque perigoso', 'Ataque que assusta pouco'],
    mid: ['Meio-campo forte, difícil de tomar a bola', 'Meio-campo fraco no passe'],
    def: ['Defesa firme', 'Defesa que dá espaço'],
  };
  const mean = (now.atk + now.mid + now.def) / 3;
  for (const key of ['atk', 'mid', 'def']) {
    if (now[key] >= mean + 1 && now[key] >= avg - 3) strengths.push(`${words[key][0]} (${Math.round(now[key])})`);
    if (now[key] <= mean - 1) weaknesses.push(`${words[key][1]} (${Math.round(now[key])})`);
  }
  const traits = {
    'pressing.high': ['Aperta a saída de bola', 'Cansa e abre espaço atrás da pressão'],
    'pressing.low': [null, 'Deixa o adversário trocar passes à vontade'],
    'line.high': [null, 'Linha adiantada: tem campo nas costas da zaga'],
    'line.deep': ['Joga fechado, sem espaço para contra-ataque', null],
    'style.counter': ['Sai rápido no contra-ataque', null],
    'style.possession': ['Fica com a bola', 'Arrisca na saída de bola'],
    'style.direct': ['Bola longa perigosa', 'Entrega o meio-campo'],
    'tempo.slow': [null, 'Demora a acelerar o jogo'],
    'tempo.fast': ['Ritmo forte desde o começo', null],
  };
  for (const key of ['style', 'pressing', 'line', 'tempo']) {
    const [good, bad] = traits[`${key}.${seen[key]}`] ?? [];
    if (good) strengths.push(good);
    if (bad) weaknesses.push(bad);
  }
  strengths.unshift(...rivalReasons(state, team.id, fixture.round));
  if (team.form >= 1) strengths.push('Vive boa fase');
  if (team.form <= -1) weaknesses.push('Está em má fase');
  if (team.crisis) weaknesses.unshift('Clube em crise: elenco desfeito e salário atrasado');
  if (team.favorite) strengths.unshift(divisionInfo(state).promote ? 'Um dos favoritos ao acesso' : 'Um dos favoritos ao título');
  if (team.wear >= 1.2) weaknesses.push('Elenco desgastado: cai no 2º tempo');
  if (!strengths.length) strengths.push('Time certinho, sem um setor que se destaque');
  if (!weaknesses.length) weaknesses.push('Nenhum buraco evidente');

  return {
    opponent: team,
    coach: { ...team.coach },
    style: seen,
    styleText: styleText(seen),
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
    keyPlayer: keyPlayer(state, team, now, rng),
    form: recentForm(state, team.id),
    suggestion: suggest(state, cleanTactics(seen), mine, now, team, rng, level),
  };
}

function keyPlayer(state, team, now, rng) {
  const pos = now.atk >= now.mid && now.atk >= now.def ? 'ATT' : now.mid >= now.def ? 'MID' : 'DEF';
  const list = opponentPlayers(state, team).filter((p) => p.pos === pos);
  const text = {
    ATT: ['Decide quando a bola chega nele na área.', 'Vive do último passe: marque de perto.', 'Precisa de meio metro para finalizar. Não dê esse meio metro.'],
    MID: ['Todo ataque deles passa por ele.', 'Dita o ritmo e chega para finalizar.', 'Acha passe onde ninguém vê. Vale encurtar o espaço dele.'],
    DEF: ['Manda na área e ganha quase todas por cima.', 'Segura a zaga e ainda sai jogando.', 'Arruma a defesa no grito. Sem ele, a linha se perde.'],
  }[pos];
  return { name: pick(rng, list).name, pos, text: pick(rng, text) };
}

function suggest(state, theirs, mine, now, team, rng, level) {
  const gap = mine.mid - now.mid;
  const mean = (s) => (s.atk + s.mid + s.def) / 3;
  const noise = 0.9 - level * 0.25;
  let best = null;
  for (const t of allTactics()) {
    const a = tacticEdge(t, theirs, gap);
    const b = tacticEdge(theirs, t, -gap);
    const value = (a.atk + a.def + 0.6 * a.mid - b.atk - b.def - 0.6 * b.mid) / 2.6
      + fitBonus(tacticFit(state, t).score) - (tacticLoad(t) - 1) * 4 + gauss(rng, 0, noise);
    if (!best || value > best.value) best = { value, t };
  }
  const diff = mean(mine) - mean(now);
  const mentality = diff > 4 ? 'attacking' : diff < -5 ? 'defensive' : 'balanced';
  const good = edgeReasons(best.t, theirs).filter((r) => r.value > 0).sort((a, b) => b.value - a.value)[0];
  const lead = good ? `Aposte em ${good.why}.` : `${tacticLabel('style', best.t.style)} deve dar conta.`;
  const doubt = level === 0 ? ' Vi pouco deles: confirme nos primeiros minutos.' : level === 1 ? ' Ainda faltam detalhes.' : '';
  return { tactics: { ...best.t }, mentality, text: lead + doubt };
}
