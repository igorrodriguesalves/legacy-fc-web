// Rodízio: quem poupar, quem precisa jogar e quanto o treino da semana aperta. Cada linha se resolve em um toque, com Desfazer.
// Quem sai e quem entra vem de rotationAdvice; risco e condição, de playerFitness; o efeito de uma troca sozinha, de subPreview.
import { h, icon, toast, openSheet, meter, posBadge, emptyState, ask, run } from '../kit.js';
import { headOf } from '../face.js';
import { flip, leave } from '../motion.js';
import { nickOf, segmented, undoTo, openPlayer } from './squad.js';
import { rank, effectText, signedOne, toneIn } from './swap.js';

const RISK = { alto: ['bad', 'battery-warning', 'Risco alto'], médio: ['warn', 'battery-low', 'Risco médio'] };
const LOAD = { light: ['Leve', 'feather', 'Recupera energia e machuca menos. O elenco evolui menos.'], normal: ['Normal', 'activity', 'Evolui e recupera no ritmo de sempre.'], hard: ['Forte', 'flame', 'Ganha forma e evolui mais. Cansa e machuca mais.'] };
/** O preço do descanso, dito junto de todo controle que mexe nele. */
export const REST_COST = 'Semana de descanso: a energia volta, mas o time perde bastante ritmo de jogo. Repetida, todo mundo entra frio.';
const riskOf = (ctx, id) => (ask(ctx, 'playerFitness', id) || {}).risk;
const WHY = { promise: ['handshake', 'Você prometeu uma chance'], minutes: ['frown', 'Quer mais minutos'], rusty: ['activity', 'Sem ritmo de jogo'] };
const adviceOf = (ctx) => ask(ctx, 'rotationAdvice') || [];
const named = (ctx, id) => nickOf(ctx.sim.playerById(ctx.state, id));
/** Titulares cansados, do pior ao melhor: [{ p, risk }]. */
function worn(ctx, only = ['alto', 'médio']) {
  return ctx.sim.pitchSlots(ctx.state).filter((s) => s.id).map((s) => ({ p: ctx.sim.playerById(ctx.state, s.id), risk: riskOf(ctx, s.id) })).filter((x) => x.p && only.includes(x.risk)).sort((a, b) => a.p.energy - b.p.energy);
}
/** O que o conjunto faz com a força: cada delta já conta com as trocas anteriores. */
function cost(advice) {
  const n = Math.round(advice.reduce((t, a) => t + a.delta.ovr, 0) * 10) / 10;
  return n === 0 ? 'A força do time não muda.' : `Força do time ${signedOne(n)}.`;
}
function put(ctx, outId, inId) { const slot = ctx.sim.pitchSlots(ctx.state).find((s) => s.id === outId); return slot ? ctx.sim.setStarter(ctx.state, slot.slot, inId) : { ok: false, reason: 'Ele já não está no time.' }; }

/** Aplica o rodízio inteiro, na ordem da simulação. Devolve true se mexeu. */
export function rotateTeam(ctx, advice = adviceOf(ctx)) {
  const old = ctx.state.lineup.starters.slice(), done = advice.filter((a) => ctx.sim.setStarter(ctx.state, a.slot, a.playId).ok);
  if (!done.length) { toast('Não há troca boa para fazer agora', 'warn'); return false; }
  ctx.commit();
  toast(`${done.length === 1 ? '1 troca feita: entra' : `${done.length} trocas feitas: entram`} ${done.map((a) => named(ctx, a.playId)).join(', ')}`, 'good', undoTo(ctx, old));
  return true;
}

/** Intensidade do treino da semana, com o efeito dito em palavras. */
export function loadControl(ctx, onDone) {
  const now = ctx.state.training.intensity || 'normal';
  if (!ctx.sim.setTrainingIntensity) return null;
  return h('div', { class: 'card stack stack--s rot-load' }, h('div', { class: 'gh' }, h('span', { class: 'tile tile--sm', style: { '--tile': '#e0662f' } }, icon('dumbbell', 16)), h('strong', null, 'Treino da semana')),
    segmented(Object.entries(LOAD).map(([id, [label, ic]]) => [id, label, ic]), now, (id) => { if (run(ctx, 'setTrainingIntensity', id)) onDone?.(); }, 'Intensidade do treino'),
    h('p', { class: 'small' }, LOAD[now][2]),
    ctx.state.training.focus === 'rest' && h('p', { class: 'small rest-note' }, icon('snowflake', 15), REST_COST));
}

/** Folha do rodízio. */
export function openRotation(ctx) {
  const box = h('div', { class: 'stack' });
  /** Quem descansa sai da lista, os outros sobem. A troca já está feita; isto só a mostra. */
  const settle = async (ids) => { box.inert = true; await leave(ids.map((id) => box.querySelector(`.rot[data-rot="${id}"]`))); box.inert = false; flip(box, '[data-rot]', 'rot', draw); };
  const act = (label, key, fn) => h('button', { type: 'button', class: 'btn btn--sm rot-go', dataset: { act: key }, onClick: fn }, label);
  const change = (outId, inId, text, row = outId) => {
    const old = ctx.state.lineup.starters.slice(), r = put(ctx, outId, inId);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    ctx.commit();
    const undo = undoTo(ctx, old);
    toast(text, 'good', undo && { ...undo, onClick: () => { undo.onClick(); flip(box, '[data-rot]', 'rot', draw); } });
    settle([row]);
  };
  const row = (p, tag, text, tone, button) => h('div', { class: 'rot', dataset: { rot: p.id } },
    h('span', { class: 'rot__t' }, headOf(p, { size: 34 }), posBadge(p.pos), h('strong', null, nickOf(p)), tag), h('span', { class: 'rot__e' }, icon('zap', 12), meter(p.energy, 100, toneIn(ctx.sim, 'energy', p.energy)), h('b', { class: 'num' }, Math.round(p.energy))),
    h('span', { class: ['rot__x', tone && 'is-' + tone] }, text), button);
  function draw() {
    const advice = adviceOf(ctx), rests = advice.filter((a) => !WHY[a.why]), plays = advice.filter((a) => WHY[a.why]), stuck = worn(ctx).filter((x) => !advice.some((a) => a.restId === x.p.id));
    const alone = (a) => rank(ctx, a.restId, [a.playId])[0], who = (id) => ctx.sim.playerById(ctx.state, id);      // a linha vale por si: o efeito dela é o da troca sozinha
    box.replaceChildren(...[
      advice.length > 0 && h('div', { class: 'card card--tint rot-all' }, h('div', null, h('strong', null, [rests.length > 0 && `${rests.length} para poupar`, plays.length > 0 && `${plays.length} para dar chance`].filter(Boolean).join(', ')),
        h('span', { class: 'small' }, `${advice.length === 1 ? 'Entra' : 'Entram'} ${advice.map((a) => named(ctx, a.playId)).join(', ')}. ${cost(advice)}`)),
        h('button', { type: 'button', class: 'btn btn--primary btn--block', dataset: { act: 'rotate-all' }, onClick: () => { if (rotateTeam(ctx, advice)) settle(advice.map((a) => (WHY[a.why] ? a.playId : a.restId))); } }, icon('refresh-cw', 18), 'Rodar o time')),
      rests.length > 0 && h('h3', { class: 'section-title' }, 'Quem poupar'),
      rests.length > 0 && h('div', { class: 'card card--flush rots' }, rests.map((a) => { const p = who(a.restId), c = alone(a), [k, ic, label] = a.why === 'spent' ? ['bad', 'battery-warning', 'No bagaço'] : RISK[riskOf(ctx, p.id)] || ['warn', 'battery-low', 'Cansado'];
        return row(p, h('span', { class: 'pill pill--' + k }, icon(ic, 13), label), `Entra ${named(ctx, a.playId)}. ${c ? effectText(c) : ''}`, c?.tone === 'bad' ? 'warn' : '',
          act('Poupar', 'spare', () => change(p.id, a.playId, `${nickOf(p)} descansa, ${named(ctx, a.playId)} joga`))); })),
      !rests.length && !stuck.length && h('div', { class: 'card' }, emptyState('battery-full', 'Time de perna boa', 'Nenhum titular corre risco por cansaço.')),
      stuck.length > 0 && h('div', { class: 'card stack stack--s rot-stuck' }, h('p', { class: 'small muted' }, stuck.length === 1 ? 'Cansado, mas sem troca que compense:' : 'Cansados, mas sem troca que compense:'),
        h('div', { class: 'cluster' }, stuck.map(({ p, risk }) => h('button', { type: 'button', class: 'chip', dataset: { rot: p.id }, 'aria-label': `${nickOf(p)}, energia ${Math.round(p.energy)}, risco ${risk}. Abrir a ficha`, onClick: () => openPlayer(ctx, p.id) }, nickOf(p), h('b', { class: ['num', risk === 'alto' ? 'is-bad' : 'is-warn'] }, Math.round(p.energy)))))),
      plays.length > 0 && h('h3', { class: 'section-title' }, 'Quem precisa jogar'),
      plays.length > 0 && h('div', { class: 'card card--flush rots' }, plays.map((a) => { const p = who(a.playId), c = alone(a);
        return row(p, h('span', { class: 'pill' }, icon(WHY[a.why][0], 13), WHY[a.why][1]), `No lugar de ${named(ctx, a.restId)}. ${c ? effectText(c) : ''}`, c?.tone === 'bad' ? 'warn' : '',
          act('Dar chance', 'chance', () => change(a.restId, p.id, `${nickOf(p)} ganha a vaga neste jogo`, p.id))); })),
      loadControl(ctx, draw),
    ].filter(Boolean));
  }
  const sheet = openSheet({ title: 'Rodízio', content: box });
  draw();
  return sheet;
}

/** Resumo para a Escalação e o Treino: o que o cansaço pede agora. null com o time inteiro. */
export function rotationCard(ctx) {
  const hot = worn(ctx, ['alto']);
  if (!hot.length) return null;
  const advice = adviceOf(ctx), names = hot.slice(0, 3).map((x) => nickOf(x.p));
  return h('div', { class: 'card stack stack--s rotcard' }, h('div', { class: 'gh' }, h('span', { class: 'tile tile--sm', style: { '--tile': '#d8402f' } }, icon('battery-warning', 16)), h('strong', null, hot.length === 1 ? '1 titular no limite' : `${hot.length} titulares no limite`)),
    h('p', { class: 'small' }, `${names.join(', ')}${hot.length > 3 ? ` e mais ${hot.length - 3}` : ''}. ${advice.length ? `${advice.length === 1 ? 'Uma troca sugerida' : `${advice.length} trocas sugeridas`}. ${cost(advice)}` : 'Não há troca que compense agora.'}`),
    h('div', { class: 'grid-2' }, h('button', { type: 'button', class: 'btn btn--sm btn--primary', disabled: !advice.length, dataset: { act: 'rotate', tutor: 'rodizio' }, onClick: () => rotateTeam(ctx, advice) }, icon('refresh-cw', 16), 'Rodar o time'),
      h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'rotation' }, onClick: () => openRotation(ctx) }, 'Um por um')));
}
