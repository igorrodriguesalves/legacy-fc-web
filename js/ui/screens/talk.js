// Conversas como cena: o jogador à sua frente, o tom que você escolhe e a reação dele na hora. A preleção é a mesma cena com o grupo.
// Toda regra é da simulação (playerMood, talkOptions, talkToPlayer, teamTalkOptions, teamTalk); aqui só se compara o antes e o depois.
import { h, icon, toast, openSheet, meter, moodOf, effectPills, clubBadge, ask } from '../kit.js';
import { faceOf, bigHead } from '../face.js';
import { calm, leave, fly, count } from '../motion.js';
import { audio } from '../../audio/index.js';
// gestao.js e squad.js também importam daqui: o ciclo é seguro porque tudo só é usado depois que todos carregam
import { nickOf, years, POS_NAME, shirt, clubName } from './squad.js';
import { traitInfo, talkRows, talkLook } from './gestao.js';
import { office, dressing } from './talk-room.js';

const nap = (ms) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));

/** Palavra da personalidade como aparece nas dicas da simulação. */
const WORD = { leader: 'líder', professional: 'profissional', ambitious: 'ambicioso', loyal: 'fiel', quiet: 'calado', vain: 'vaidoso', hothead: 'pavio curto', homebody: 'caseiro', party: 'noitada', joker: 'brincalhão' };
/** A dica com o que fala dele em destaque: a escolha é de quem lê a pessoa, não de quem decora. */
function hintFor(p, hint) {
  const words = [...(p.traits || []).map((t) => WORD[t]), p.age <= 20 && 'garoto'].filter(Boolean);
  if (!words.length || !hint) return hint;
  return String(hint).split(new RegExp(`(${words.join('|')})`, 'i')).map((t, i) => (i % 2 ? h('b', { class: 'tk-me' }, t) : t));
}

/** Ele à sua frente. O estado da cena (data-state no palco) manda no corpo: idle, think, glad, hurt, same. */
const figure = (ctx, p, morale) => h('div', { class: 'tk-fig' }, h('div', { class: 'tk-fig__b' }, h('span', { class: 'tk-fig__s' }, shirt(ctx.state.club.colors, 104)), h('span', { class: 'tk-fig__h' }, bigHead(p, { size: 58, morale, colors: ctx.state.club.colors }))));
/** A cara de quem acabou de ouvir: a moral pode seguir baixa, mas a reação é ao que você disse. */
const mien = (morale, d) => (d > 0 ? Math.max(morale, 62) : d < 0 ? Math.min(morale, 38) : morale);

/** O que você diz de fato, para a conversa ter duas vozes. Sem frase pronta, vale o nome do tom. */
const LINES = {
  praise: 'Gostei do que vi de você. Continue assim.', demand: 'Eu espero mais de você. E sei que você tem para dar.', promise: 'Vou te dar uma chance. Pode se preparar.', patience: 'Calma. A sua hora vai chegar.', peace: 'Chamei os dois. Vamos resolver isso agora.',
  believe: 'Eles são grandes, mas não são dois. Dá para ganhar!', respect: 'Ninguém ganha na véspera. Seriedade do início ao fim.', fire: 'Hoje é no grito e na raça! Vamos para cima!', calm: 'Tirem o peso das costas. Joguem o que vocês sabem.',
  scold: 'Esse não é o nosso time! Acordem!', encourage: 'Cabeça erguida. Ainda tem jogo.', focus: 'Concentração. Um lance de cada vez.',
};
const said = (o) => h('p', { class: 'tk-you' }, h('span', null, 'Você'), LINES[o.id] || o.label);
/** A fala chega palavra por palavra, no ritmo de quem fala. O texto inteiro já está na tela para quem usa leitor. */
const spoken = (text) => String(text).split(' ').flatMap((w, i) => [i ? ' ' : '', h('span', { class: 'tk-w', style: { '--i': i } }, w)]);
const dots = () => h('p', { class: 'tk-dots', role: 'status', 'aria-label': 'Ele está pensando' }, h('i'), h('i'), h('i'));
/** Barra que anda do valor antigo para o novo depois de aparecer; um risco marca de onde ela saiu. */
function slide(from, to, kind) {
  const el = meter(from, 100, kind || 'club'), bar = el.firstChild;
  if (Math.round(from) !== Math.round(to)) el.append(h('b', { class: 'tk-was', style: { left: Math.max(0, Math.min(100, from)) + '%' } }));
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = Math.max(0, Math.min(100, to)) + '%'; el.setAttribute('aria-valuenow', Math.round(to)); }));
  return el;
}
function counted(from, to) { const el = h('strong', { class: 'num' }); count(el, Math.round(from), Math.round(to)); return el; }
const jump = (n) => n !== 0 && h('b', { class: ['tk-jump num', n > 0 ? 'is-up' : 'is-down'] }, n > 0 ? '+' + n : '−' + -n);
/** Faíscas nas cores do clube quando ele gosta; fumaça curta quando ele se irrita. */
function burst(good) {
  const n = good ? 14 : 6;
  const el = h('div', { class: ['tk-burst', good ? 'is-good' : 'is-bad'], 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => {
    const a = good ? Math.PI * (1.08 + (0.84 * i) / (n - 1)) : Math.PI * (i % 2 ? 1.12 : 1.88), d = good ? 46 + ((i * 37) % 34) : 34 + i * 5;
    return h('i', { style: { '--x': Math.round(Math.cos(a) * d) + 'px', '--y': Math.round(Math.sin(a) * d) + 'px', '--d': (good ? (i * 23) % 90 : i * 70) + 'ms' } });
  }));
  setTimeout(() => el.remove(), 1700);
  return el;
}
/** Os tons entram em sequência; o escolhido vira a sua fala. */
function tones(options, onPick) {
  const rows = talkRows(options, (o) => { const el = rows.querySelector(`[data-talk="${o.id}"]`); onPick(o, el && el.getBoundingClientRect()); });
  [...rows.children].forEach((el, i) => el.style.setProperty('--i', i));
  rows.classList.add('tk-tones');
  return rows;
}

// ---------- conversa com um jogador ----------
/** queue: outros que também pedem conversa, na ordem. onDone: a tela de trás se redesenha depois de cada fala. */
export function openTalk(ctx, id, { queue = [], onDone } = {}) {
  const { sim } = ctx;
  if (!sim.playerById(ctx.state, id)) return null;
  let who = id, busy = false;
  const box = h('div', { class: 'tk' });
  const leftNow = () => { const t = ctx.state.talks; return t ? Math.max(0, t.max - t.used) : 0; };
  const count = h('span', { class: 'pill tk-left' });
  const next = () => queue.find((q) => q !== who && (ask(ctx, 'talkOptions', q) || []).length);

  function foot(done) {
    const q = done && next(), p = q && sim.playerById(ctx.state, q);
    sheet.setActions(done ? [{ label: q ? 'Encerrar' : 'Voltar', kind: q ? 'ghost' : 'primary' }, q && { label: `Chamar ${nickOf(p)}`, kind: 'primary', icon: 'message-circle', onClick: () => { swapIn(q); return false; } }].filter(Boolean) : []);
    const n = leftNow();
    count.replaceChildren(icon('message-circle', 13), n === 0 ? 'Acabaram' : n === 1 ? 'Resta 1' : `Restam ${n}`);
  }
  /** Um sai pela porta, o outro entra. */
  async function swapIn(q) {
    if (busy) return;
    busy = true;
    await leave([box.querySelector('.tk-fig'), box.querySelector('.tk-say')], -1, 230);
    busy = false; who = q;
    scene();
  }
  function scene() {
    const p = sim.playerById(ctx.state, who), mood = ask(ctx, 'playerMood', who) || { morale: p.morale, reasons: [] }, options = ask(ctx, 'talkOptions', who) || [];
    sheet.el.querySelector('.sheet__title').textContent = nickOf(p);
    const traits = (p.traits || []).map((t) => traitInfo(ctx, t));
    const stage = h('div', { class: 'tk-stage', dataset: { state: 'idle' }, style: { '--mood': moodOf(p.morale).color } }, office(ctx.state.club.colors), figure(ctx, p, p.morale),
      h('div', { class: 'tk-say' }, h('p', { class: 'tk-bubble' }, spoken(mood.says || 'Mandou me chamar, professor?')),
        h('div', { class: 'cluster tk-who' }, traits.map((t) => h('span', { class: 'pill trait', style: { '--tile': t.color }, title: t.desc }, icon(t.icon, 13), t.name)), !traits.length && h('span', { class: 'pill' }, `${POS_NAME[p.pos]}, ${years(p.age)}`))));
    const moral = h('div', { class: 'tk-moral' }, h('span', null, 'Moral'), meter(p.morale, 100, moodOf(p.morale).kind || 'warn'), h('strong', { class: 'num' }, Math.round(p.morale)));
    const body = h('div', { class: 'tk-body' });
    if (options.length) {
      body.append(h('h3', { class: 'tk-ask' }, 'O que você diz?'), tones(options.map((o) => ({ ...o, hint: hintFor(p, o.hint) })), (o, from) => speak(p, o, stage, moral, body, from)));
      body.lastChild.dataset.tutor = 'conversa';
      foot(false);
    } else {
      body.append(h('p', { class: 'swap__none tk-none' }, icon('hourglass', 18), h('span', null, ctx.state.match ? 'Agora é hora de jogo. Converse depois do apito final.' : leftNow() === 0 ? 'As conversas desta semana acabaram. Depois da rodada tem mais.' : 'Vocês já conversaram nesta semana. Dê um tempo a ele.')));
      foot(true);
    }
    box.replaceChildren(stage, moral, mood.talkEffect ? h('p', { class: 'tk-lift' }, icon('message-circle', 16), mood.talkEffect) : '', body);
    sheet.body.scrollTop = 0;
  }
  async function speak(p, o, stage, moral, body, from) {
    if (busy) return;
    busy = true;
    const was = p.morale;
    const r = sim.talkToPlayer(ctx.state, p.id, o.id);
    if (!r.ok) { busy = false; toast(r.reason, 'warn'); return; }
    // a decisão já valeu; o que vem agora é a reação dele, no tempo de quem pensa antes de responder
    const say = stage.querySelector('.tk-bubble');
    const mine = said(o);
    body.replaceChildren(mine);
    sheet.body.scrollTop = 0;
    mine.style.animation = 'none'; fly(mine, from);
    stage.dataset.state = 'think';
    say.replaceChildren(dots());
    await nap(1150);
    const now = p.morale, d = Math.round(now) - Math.round(was), m = moodOf(now), way = { good: 1, bad: -1 }[r.tone] || 0;      // o tom vem da simulação
    stage.style.setProperty('--mood', m.color);
    stage.querySelector('.tk-fig').replaceWith(figure(ctx, p, mien(now, way)));
    stage.dataset.state = way > 0 ? 'glad' : way < 0 ? 'hurt' : 'same';
    if (way && !calm()) stage.append(burst(way > 0));
    say.replaceChildren(...spoken(r.reply));
    moral.replaceChildren(h('span', null, 'Moral'), slide(was, now, m.kind || 'warn'), counted(was, now), jump(d) || '');
    const q = r.bond && sim.playerById(ctx.state, r.bond.playerId);
    body.append(...[
      h('div', { class: ['card tk-after', way > 0 ? 'is-up' : way < 0 && 'is-down'], role: 'status' }, h('strong', null, way > 0 ? 'Ele gostou' : way < 0 ? 'Não caiu bem' : 'Ele ouviu'), h('p', { class: 'small' }, r.text), effectPills(r.effects)),
      q && h('div', { class: 'card tk-pair' }, faceOf(p, { size: 38, plain: 30 }), h('span', null, h('small', null, `Entrosamento com ${nickOf(q)}`), slide(r.bond.value - r.bond.delta, r.bond.value)), counted(r.bond.value - r.bond.delta, r.bond.value), faceOf(q, { size: 38, plain: 30 }))].filter(Boolean));
    audio.ui?.(way < 0 ? 'deny' : way > 0 ? 'good' : 'tap');
    busy = false;
    foot(true);
    ctx.commit();
    onDone?.();
  }
  const sheet = openSheet({ title: '', variant: 'talk', content: box, onClose: () => onDone?.() });
  sheet.el.querySelector('.sheet__head .btn')?.before(count);
  scene();
  return sheet;
}

/** Quem pede conversa agora, do mais bravo ao menos: só quem ainda pode ser chamado nesta semana. */
export const wantsTalk = (ctx, low = 42) => ctx.state.squad.filter((p) => !p.temp && p.morale < low && (ask(ctx, 'talkOptions', p.id) || []).length).sort((a, b) => a.morale - b.morale).map((p) => p.id);

// ---------- preleção ----------
/** O grupo inteiro ouve. moment: 'pre' | 'half'. open: quem abre a folha (a partida passa a dela, que segura o relógio). onSaid(resposta, opção). */
export function openTeamTalk(ctx, moment, { open = openSheet, onSaid } = {}) {
  const { sim, state } = ctx, options = ask(ctx, 'teamTalkOptions', moment) || [];
  if (!options.length) return null;
  const m = state.match, ids = (m ? m.onPitch : state.lineup.starters).filter((x) => sim.playerById(state, x));
  const fx = m ? { opponent: sim.teamById(state, m.isHome ? m.awayId : m.homeId), isHome: m.isHome } : sim.nextFixture(state);
  const me = sim.playerTeam(state), rows = sim.leagueTable(state), pos = (t) => rows.find((r) => r.teamId === t.id)?.pos;
  const a = sim.teamStrength(state, me.id).ovr, b = sim.teamStrength(state, fx.opponent.id).ovr;
  // atrás no placar, ninguém espera o treinador sorrindo
  const lead = m ? (m.isHome ? 1 : -1) * (m.score[0] - m.score[1]) : 0, air = (v) => (lead < 0 ? Math.min(v, lead < -1 ? 40 : 52) : v);
  const seat = (id, tone, i) => {
    const p = sim.playerById(state, id), d = { good: 1, bad: -1 }[tone] || 0;
    return h('div', { class: ['tk-p', d > 0 && 'is-up', d < 0 && 'is-down', state.lineup.captainId === id && 'is-cap'], style: { '--i': i } }, h('span', { class: 'tk-p__f' }, faceOf(p, { size: 40, plain: 34, morale: mien(air(p.morale), d), colors: state.club.colors }), d !== 0 && h('i', null, icon(d > 0 ? 'arrow-up' : 'arrow-down', 12))), h('span', { class: 'tk-p__n' }, nickOf(p)));
  };
  const seats = h('div', { class: 'tk-seats' }, ids.map((id, i) => seat(id, null, i))), group = h('div', { class: 'tk-room', dataset: { state: 'idle' } }, dressing(state.club.colors), seats);
  const facts = h('div', { class: 'tk-facts' }, clubBadge(fx.opponent, 30), h('span', null, h('strong', null, `${fx.isHome ? 'Em casa' : 'Fora'}, contra ${clubName(fx.opponent)}`),
    h('small', null, m ? `Placar ${m.score[0]} × ${m.score[1]}. ` : `Eles em ${pos(fx.opponent)}º, nós em ${pos(me)}º. `, `Força ${a} contra ${b}.`)));
  const body = h('div', { class: 'tk-body' });
  let busy = false;
  body.append(h('h3', { class: 'tk-ask' }, 'Que tom você usa?'), tones(options, async (o, from) => {
    if (busy) return;
    busy = true;
    const r = sim.teamTalk(ctx.state, o.id);
    if (!r.ok) { busy = false; toast(r.reason, 'warn'); return; }
    const mine = said(o);
    body.replaceChildren(mine);
    sheet.body.scrollTop = 0;
    mine.style.animation = 'none'; fly(mine, from);
    group.style.setProperty('--tone', talkLook(o)[1]);      // a luz do vestiário pega o tom da fala
    group.dataset.state = 'hear';
    await nap(1300);
    group.dataset.state = 'done';
    const felt = Object.fromEntries(r.reactions.map((x) => [x.playerId, x.tone])), up = r.reactions.filter((x) => x.tone === 'good').length, down = r.reactions.filter((x) => x.tone === 'bad').length, { tone } = r;
    seats.replaceChildren(...ids.map((id, i) => seat(id, felt[id], i)));
    body.append(h('div', { class: ['card tk-after', { good: 'is-up', bad: 'is-down' }[tone]], role: 'status' }, h('strong', null, r.text),
      h('div', { class: 'cluster' }, up > 0 && h('span', { class: 'pill pill--good' }, icon('smile', 14), up === 1 ? '1 gostou' : `${up} gostaram`), down > 0 && h('span', { class: 'pill pill--bad' }, icon('frown', 14), down === 1 ? '1 fechou a cara' : `${down} fecharam a cara`), !up && !down && h('span', { class: 'pill' }, icon('meh', 14), 'Ninguém mudou de cara')),
      effectPills(r.effects)));
    audio.ui?.(tone === 'bad' ? 'deny' : tone === 'good' ? 'good' : 'tap');
    sheet.setActions([{ label: m ? 'Voltar ao intervalo' : 'Voltar ao pré-jogo', kind: 'primary', icon: 'check' }]);
    ctx.commit();
    onSaid?.(r, o);
  }));
  const sheet = open({ title: moment === 'half' ? 'Conversa do intervalo' : 'Preleção', variant: 'talk', content: h('div', { class: 'tk' }, facts, group, body) });
  sheet.el.querySelector('.sheet__head .btn')?.before(h('span', { class: 'pill tk-left' }, icon('mic', 13), 'Uma fala só'));
  return sheet;
}
