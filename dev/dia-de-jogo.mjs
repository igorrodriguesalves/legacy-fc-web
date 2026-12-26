// Prova dos roteiros do dia de jogo, sem navegador: roda as cenas embrulhadas (antes e entrada, intervalo, fim de jogo, cerimônias) com o diretor de
// verdade e atores de mentira, nos três ritmos, em três portes, com pulo em vários instantes. Confere que toda cena termina, que ninguém salta fora
// de um corte, que nenhum figurante fica esquecido, que o jogo volta a andar e quais avisos { type: 'day' } saíram.
//   node dev/dia-de-jogo.mjs [--so=entrada|intervalo|fim|volta|titulo|acesso|queda] [--cues] [--sementes=2]
//   ESCALA=real node dev/dia-de-jogo.mjs        a mesma prova na proporção real
import { makeTest } from '../js/scene/director/selftest.js';
import { Cuts, SCENES } from '../js/scene/cutscenes.js';
import { RITES } from '../js/scene/cutscenes-party.js';
import { installDay, DAY } from '../js/scene/matchday-scenes.js';
import { rule } from '../js/scene/matchday-rule.js';
import { arrivalPlan, exitPlan } from '../js/scene/street-plan.js';
import { SPARE, COACH, COACH2, hyp } from '../js/scene/director/const.js';

const args = process.argv.slice(2), flag = (k, d) => { const q = args.find((x) => x.startsWith('--' + k)); return q ? (q.includes('=') ? q.split('=')[1] : true) : d; }, only = flag('so', ''), seeds = +flag('sementes', 2), dt = 1 / 30, U = rule();
const asked = []; // o que os roteiros pediram à parte desenhada
let elapsed = 0, outside = null, since = 0, duration = 0;
const skipped = new Set();
const hooks = {
  arrival: (o) => (asked.push('arrival'), arrivalPlan(now, o)), leaving: (o) => (asked.push('leaving'), exitPlan(now, { ...o, spent: Math.max(o.spent, elapsed) })),
  outside: (k) => {
    if (!outside) since = elapsed;
    outside = k; asked.push('outside:' + k);
    return { eye: [10, 6, 70], see: [[8, 0, 50], [8, 4, 50], [-4, 0, 52], [20, 0, 54]], near: 0.8, cue: { what: k === 'bus' ? 'horns' : k } };
  },
  inside: () => { duration = elapsed - since; outside = null; asked.push('inside'); },
  fill: (k) => asked.push('fill:' + k), arrive: (d) => asked.push('arrive:' + d),
  toss: (o) => asked.push(o ? 'toss' : 'toss:off'), stage: (o) => asked.push(o ? 'stage' : 'stage:off'), confetti: () => asked.push('confetti'), flash: () => asked.push('flash'), shirts: () => asked.push('shirts'), shirtsBack: () => asked.push('shirtsBack'), break: () => asked.push('break'),
  queue: (name, data) => { asked.push('queue:' + name); queued.push([name, data]); }, fate: () => null, ceremony: () => null, screen: () => null,
};
let now = null; const queued = [], undo = installDay(SCENES, RITES, hooks);
const state = (o = {}) => ({ club: { name: 'Legacy FC', short: 'LEG', colors: { primary: '#0b7a80', secondary: '#f2c14e' } }, teams: [{ id: 't0', name: 'Legacy FC', isPlayer: true }, { id: 't1', name: 'União da Serra' }], supporters: { heat: o.heat ?? 20 }, season: { round: o.round ?? 3, totalRounds: 14 }, match: { homeId: 't0', awayId: 't1', isHome: true, score: o.score || [0, 0], stakes: { derby: !!o.derby, decisive: o.decisive || null }, atmosphere: {} } });
// nome → [como dispara, dados da cena, estado]
const CASES = {
  'entrada': ['kickoff', {}, {}], 'entrada grande': ['kickoff', {}, { derby: true }],
  'entrada reduzida': ['kickoff', {}, { derby: true, calm: true }],
  'fim após entrevista': ['fulltime', { result: 'D' }, { derby: true, score: [0, 0], interview: 4.8 }],
  'intervalo': ['halftime', {}, { score: [1, 0] }],
  'fim vitória': ['fulltime', { result: 'W' }, { score: [2, 1] }], 'fim goleada': ['fulltime', { result: 'W' }, { score: [4, 0] }], 'fim empate': ['fulltime', { result: 'D' }, { score: [1, 1] }], 'fim derrota': ['fulltime', { result: 'L' }, { score: [0, 1] }], 'fim vaia': ['fulltime', { result: 'L' }, { score: [0, 3] }],
  'fim título': ['fulltime', { result: 'W', party: true }, { score: [2, 0], decisive: 'title', round: 13 }], 'fim acesso': ['fulltime', { result: 'W', party: true }, { score: [1, 0], decisive: 'promotion', round: 13 }], 'fim queda': ['fulltime', { result: 'L' }, { score: [0, 1], decisive: 'relegation', round: 13 }],
  'volta': ['day-lap', { t: 0 }, { score: [4, 0] }], 'título': ['day-title', { t: 0 }, { score: [2, 0], decisive: 'title', round: 13 }], 'acesso': ['day-up', { t: 0 }, { score: [1, 0], decisive: 'promotion', round: 13 }], 'queda': ['day-down', { t: 0 }, { score: [0, 1], decisive: 'relegation', round: 13 }],
};
const out = { cenas: 0, erros: [], dura: {}, avisos: {}, pedidos: {} }, KEY = { entrada: 'entrada', intervalo: 'intervalo', fim: 'fim ', titulo: 'título', acesso: 'acesso', queda: 'queda', volta: 'volta' };
for (let s = 1; s <= seeds; s++) for (const pace of [1, 2, 4]) for (const level of [0, 3, 5, 6]) for (const [label, [how, X0, st]] of Object.entries(CASES)) for (const cutAt of s === 1 ? [0] : [0.4, 1.6, 3.1, 5.2, 8.4, 10.5]) {
  if (only && !label.startsWith(KEY[only] ?? only)) continue; DAY.memo.pre = s + level; DAY.memo.swap = s === 1 ? 0 : 1; asked.length = 0; queued.length = 0;
  elapsed = how === 'fulltime' ? 0.9 + (st.interview || 0) : 0; duration = 0; outside = null;
  const T = makeTest(s * 11 + level), { D, cues } = T, C = new Cuts(D, { pace, level, reduced: !!st.calm, state: now = state(st), aspect: s % 2 ? 0.78 : 1.45, board: () => (level < 3 ? { x: U.gx - 1, y: 4, z: -U.bz - 3.5, ry: 0 } : null) }), id = `${label} ${pace}x n${level} s${s}${cutAt ? ` pulo ${cutAt}` : ''}`; D.begin(1); for (let k = 0; k < 90; k++) D.step(dt); let done = false; const X = { ...X0 };
  if (how === 'kickoff' || how === 'halftime') D.start({ type: how, kind: null, side: 'home', minute: how === 'kickoff' ? 0 : 45, score: [0, 0], text: '' }, null, () => { done = true; });
  else { if (!C.want(how)) continue; D.over = 'fulltime'; D.suspend(); D.run(C.run(how, X), () => { done = true; }); }
  let prev = null, shot = null, t = 0, seen = 0, off = -1, sk = false; while (!done && t < 70) {
    const was = D.cam.shot; elapsed += dt; D.step(dt * D.slow); t += dt; const c = C.cur; if (c && !seen) seen = t; if (seen && !c && off < 0) off = t;
    if (c && cutAt && !sk && t - seen > cutAt) { sk = true; if (outside) skipped.add(outside); C.skip(); D.advance(); if (outside || C.cur) out.erros.push(id + ': não saiu com um toque'); }
    const cut = D.cam.shot !== was || (!c && !!prev?.on); if (c && prev && !cut) for (const p of D.P) { if ((p.out && !p.leaving) || p.i >= 36) continue; const q = prev.a[p.i], g = D.actors.get(p.i); if (q && g.active && hyp(g.x - q[0], g.z - q[1]) > 0.42) { out.erros.push(`${id}: ator ${p.i} saltou ${hyp(g.x - q[0], g.z - q[1]).toFixed(1)} em ${(t - seen).toFixed(2)} (${D.cam.shot?.kind})`); break; } }
    prev = { on: !!c, a: D.P.map((p) => { const g = D.actors.get(p.i); return (p.out && !p.leaving) || !g.active ? null : [g.x, g.z]; }) }; shot = D.cam.shot;
  }
  out.cenas++; const on = cues.filter((c) => c.type === 'cutscene'), ran = pace < 4; if (!done) out.erros.push(`${id}: não terminou`);
  const plans = asked.filter((k) => k.startsWith('outside:'));
  if (outside || (pace !== 1 && plans.length) || (st.calm && plans.length > 1)) out.erros.push(id + ': rua fora de hora');
  if (how === 'kickoff' && duration >= 7) out.erros.push(id + ': chegada longa');
  if (how === 'fulltime' && elapsed >= 20) out.erros.push(id + ': excedeu 20 s desde o apito');
  if (!cutAt && plans.length) (out.dura[how === 'kickoff' ? 'só chegada' : 'apito até sair da rua'] ||= []).push(+(how === 'kickoff' ? duration : elapsed).toFixed(2));
  if (ran) { if (!on.length || on[0].on !== true || on.at(-1).on !== false) out.erros.push(`${id}: cues de cena ${on.map((c) => c.name + (c.on ? '+' : '-')).join(' ')}`); else if (!cutAt) (out.dura[`${label} ${pace}x`] ||= []).push(+((off < 0 ? t : off) - seen).toFixed(1)); }
  if (shot) out.erros.push(`${id}: plano preso`); if (D.slow !== 1) out.erros.push(`${id}: câmera lenta presa`);
  if (D.P.some((p) => p.i >= SPARE && p.i !== COACH && p.i !== COACH2 && !p.out)) out.erros.push(`${id}: figurante esquecido (${D.P.filter((p) => p.i >= SPARE && p.i !== COACH && p.i !== COACH2 && !p.out).map((p) => p.i)})`);
  if (how === 'kickoff') { if (D.P.some((p) => p.i < 22 && !p.out && !D.actors.get(p.i).active)) out.erros.push(`${id}: jogador escondido depois da entrada`); let own = false; for (let k = 0; k < 15 / dt && !own; k++) { D.step(dt); own = !!D.ball.owner && D.ball.owner.t < 2 && !D.restart; } if (!own) out.erros.push(`${id}: o jogo não voltou`); }
  const day = cues.filter((c) => c.type === 'day'), open = {}; for (const c of day) if ('on' in c && c.what !== 'ceremony') open[c.what] = c.on; const left = Object.keys(open).filter((k) => open[k] && !['verdict'].includes(k)); if (left.length) out.erros.push(`${id}: aviso sem fim (${left})`);
  if (!cutAt && ran) { out.avisos[`${label} ${pace}x n${level}`] = day.map((c) => `${c.what}${c.step ? ':' + c.step : ''}${c.on === false ? '-' : ''}`).join(' '); out.pedidos[`${label} ${pace}x n${level}`] = asked.join(' '); }
}
undo(); if (SCENES.entrance.dayBase || SCENES['day-title']) out.erros.push('desinstalar não devolveu as cenas da casa');
if (!only && seeds > 1) for (const k of ['street', 'bus', 'gates', 'leave']) if (!skipped.has(k)) out.erros.push('Faltou testar pulo em ' + k);
for (const k in out.dura) { const a = out.dura[k]; out.dura[k] = `${Math.min(...a)}–${Math.max(...a)}`; }
console.log(`Dia de jogo, proporção ${U.real ? 'real' : 'antiga'} (campo ${U.gx * 2} × ${U.bz * 2}): ${out.cenas} cenas, ${out.erros.length} erro(s)`); for (const e of out.erros.slice(0, 40)) console.log('  ERRO', e); console.log('Duração (s):', out.dura);
if (flag('cues')) { console.log('Avisos:'); for (const [k, v] of Object.entries(out.avisos)) if (/ n3$/.test(k)) console.log(`  ${k}: ${v}`); console.log('Pedidos à parte desenhada:'); for (const [k, v] of Object.entries(out.pedidos)) if (/ 1x n3$/.test(k)) console.log(`  ${k}: ${v}`); }
process.exit(out.erros.length ? 1 : 0);
