// Guia do jogador: primeiros passos, dica do auxiliar, manual do treinador e ajuda no lugar.
// Nada aqui decide regra: tudo é lido do estado e das consultas de ctx.sim. O que a simulação ainda não tem não aparece.
// As preferências ficam no aparelho, fora do save, como as do som e as da tela.
import { staffFace } from '../portrait.js';
import { h, s, icon, duo, money, moneyFull, openSheet, toast, meter, has, ask } from '../kit.js';

// ---------- preferências ----------
const KEY = 'legacyfc.guia.v1';
const prefs = { tips: true, told: false, games: {} };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  prefs.tips = saved.tips !== false;
  prefs.told = saved.told === true;
  if (saved.games && typeof saved.games === 'object') prefs.games = saved.games;
} catch { /* sem armazenamento: vale o padrão */ }
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ok */ } };

/** O auxiliar técnico. Nome e jeito inventados; todo texto que o cita lê daqui. */
export const COACH = { name: 'Nivaldo Bigode', nick: 'Seu Nivaldo' };
/** O tutorial guiado se pluga aqui ao ser importado (tutor.js). Sem ele, o guia funciona igual, só sem as trilhas. */
let tutor = null;
export function plugTutor(t) { tutor = t; }
/** Mouse e teclado? No computador se clica; no aparelho se toca. */
export const byMouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
/** Troca o verbo do gesto conforme o aparelho. Só para textos que mandam apertar alguma coisa. */
export const gesture = (text) => (text && byMouse() ? String(text).replace(/\b([Tt])oque(?= (?:de novo|duas|em |n[ao]s? |num |numa |nel[ea]|nest[ea]|aqui|para |fora))/g, (_, t) => (t === 'T' ? 'Clique' : 'clique')).replace(/\btoque\. /g, 'clique. ').replace(/\btocar\b/g, 'clicar') : text);
export const saveNotes = () => remember();

/** Anotações deste jogo no aparelho: passos feitos, dicas vistas, trilhas e como o clube começou. */
export function notes(ctx) {
  const { state } = ctx, key = `${state.sim?.seed ?? ''}|${state.club.name}`;
  let g = prefs.games[key];
  if (!g) {
    const deals = dealCount(ctx), late = state.stats.played > 0;      // save já em andamento: contrato assinado conta como passo feito
    g = prefs.games[key] = {
      at: Date.now(), steps: state.season.number > 1 ? 'off' : 'on', done: [], looked: [], seen: {}, spent: {},
      base: { lineup: state.lineup.starters.join(), ticket: state.club.ticketPrice, deals: late && deals.wear ? 0 : deals.all },
    };
    const old = Object.entries(prefs.games).sort((a, b) => b[1].at - a[1].at).slice(4);
    for (const [k] of old) delete prefs.games[k];
    remember();
  }
  return g;
}

// ---------- miudezas ----------
const COUNT = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze'];
const words = (n) => COUNT[n] || String(n);
const wordsF = (n) => ({ 1: 'uma', 2: 'duas' })[n] || words(n);
const int = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const nickOf = (p) => p.nick || p.name;
const both = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1)}` : list[0]);
const tile = (ic, color, cls = '') => h('span', { class: ['tile', cls], style: { '--tile': color } }, icon(ic, cls.includes('lg') ? 27 : cls.includes('sm') ? 16 : 20));
const safe = (fn) => { try { return fn(); } catch (err) { console.info('Guia:', err && err.message); return null; } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Contratos de patrocínio em vigor: { all, wear }, com wear sem contar as placas (o clube já nasce com uma). */
function dealCount(ctx) {
  const list = has(ctx, 'sponsorSlots') && ctx.state.sponsors ? ask(ctx, 'sponsorSlots') || [] : [], sum = (part) => part.reduce((n, x) => n + (x.deals || []).filter(Boolean).length, 0);
  return { all: sum(list), wear: sum(list.filter((x) => x.slot !== 'boards')) };
}
const divisionName = (ctx, i = ctx.state.season.division) => ctx.sim.DIVISIONS[Math.min(i, ctx.sim.DIVISIONS.length - 1)].name;

// ---------- ir direto ao lugar ----------
/** Espera um elemento aparecer depois da troca de aba. */
async function wait(selector, ms = 1600) {
  for (let t = 0; t < ms; t += 50) {
    const el = document.querySelector(selector);
    if (el) return el;
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}
const reveal = (el, block = 'start') => el && el.scrollIntoView({ block, behavior: calm() ? 'auto' : 'smooth' });

/**
 * Leva o jogador a um lugar do jogo. Lugares: 'squad:<aba>', 'player:<id>[:conversa|contrato]', 'finance:<segmento>',
 * 'club:works', 'club:stadium', 'match', 'match:scout', 'market', 'league', 'supporters', 'court', 'world', 'press[:<aba>]', 'conference', 'settings[:<seletor>]'.
 */
export async function goTo(ctx, place) {
  if (!ctx.go) return;
  const [where, part, more] = String(place).split(':');
  if (book) book.close();
  try {
    if (where === 'finance') (await import('./finance.js')).openFinance(ctx, part);
    else if (where === 'squad') { (await import('./squad.js')).openSquadTab(part || 'lineup'); await ctx.go('squad'); }
    else if (where === 'player') {
      (await import('./squad.js')).openPlayer(ctx, part);
      if (more === 'contrato') document.querySelector('.sheet [data-seg="deal"]')?.click();
      if (more === 'conversa') (await import('./talk.js')).openTalk(ctx, part);
    } else if (where === 'supporters' || where === 'court' || where === 'world') {
      const m = await import('./world.js');
      if (where === 'world') m.openWorld(ctx); else m.openSupporters(ctx, where === 'court' ? 'tribunal' : 'torcida');
    } else if (where === 'press') (await import('./press.js')).openPress(ctx, part);
    else if (where === 'conference') (await import('./press.js')).openConference(ctx, () => ctx.commit());
    else if (where === 'settings') { document.getElementById('hud-settings')?.click(); if (part) reveal(await wait('.sheet ' + part), 'center'); }
    else if (where === 'club') {
      if (!document.getElementById('work-stadium')) await ctx.go('club');
      const row = await wait('#work-stadium');
      if (part === 'stadium') { row?.click(); reveal(await wait('.sheet .ticket'), 'center'); } else { ctx.setPanel?.('full'); reveal(row, 'center'); }
    } else {
      await ctx.go(where);
      if (part === 'scout') { const card = await wait('.scout'); ctx.setPanel?.('full'); reveal(card); }
    }
  } catch (err) { console.info('Guia: não deu para abrir', place, err && err.message); }
}

// ==================== primeiros passos ====================
const isPlain = (t) => !t || ((t.style ?? 'balanced') === 'balanced' && (t.pressing ?? 'mid') === 'mid' && (t.line ?? 'normal') === 'normal' && (t.tempo ?? 'normal') === 'normal');
/**
 * done lê o estado. look: também vale ter olhado e decidido deixar como está (escalação, tática, ingresso) ou só ler (olheiro).
 * need: consulta sem a qual o passo não existe ainda.
 */
const STEPS = [
  { id: 'lineup', icon: 'users', color: '#2f78dc', go: 'squad:lineup', look: true, title: 'Confira quem joga',
    why: 'O auxiliar já escalou os onze. Toque em uma camisa para trocar.',
    done: ({ state }, g) => state.lineup.starters.join() !== g.base.lineup },
  { id: 'scout', icon: 'binoculars', color: '#7b5cd6', go: 'match:scout', look: true, need: 'scoutReport', title: 'Leia o relatório do olheiro',
    why: 'Mostra como o adversário joga e onde dá para machucar. A tática sai daí.',
    done: () => false },
  { id: 'tactics', icon: 'route', color: '#e0662f', go: 'squad:tactics', look: true, need: 'setTactics', title: 'Escolha a tática',
    why: 'Cada escolha ganha de um lado e paga do outro. O olheiro sugere; a decisão é sua.',
    done: ({ state }) => !isPlain(state.lineup.tactics) || state.lineup.mentality !== 'balanced' || state.lineup.formation !== '4-4-2' },
  { id: 'talk', icon: 'messages-square', color: '#c25db4', go: (ctx) => `player:${ctx.state.lineup.captainId || ctx.state.squad[0].id}:conversa`, need: 'talkToPlayer', title: 'Converse com um jogador',
    why: 'Comece pelo capitão. Elogio, cobrança e promessa mexem com o ânimo, e moral entra em campo.',
    done: ({ state }) => (state.talks?.used || 0) > 0 || state.squad.some((p) => p.lastTalk) },
  { id: 'sponsor', icon: 'handshake', color: '#2a9d6e', go: 'finance:patrocinios', need: 'sponsorSlots', title: 'Feche o primeiro patrocínio',
    why: 'Há propostas na mesa. O peito da camisa é o espaço que mais paga.',
    done: (ctx, g) => dealCount(ctx).all > g.base.deals },
  { id: 'work', icon: 'hammer', color: '#d98412', go: 'club:works', title: 'Comece a primeira obra',
    why: 'Estádio maior vende mais ingresso; treino e academia melhoram o time. Obra leva semanas: comece cedo.',
    done: ({ state }) => [...Object.values(state.buildings), ...Object.values(state.ventures || {})].some((b) => b.level > 0 || b.buildWeeksLeft > 0) },
  { id: 'ticket', icon: 'ticket', color: '#12989a', go: 'club:stadium', look: true, title: 'Acerte o preço do ingresso',
    why: 'Caro demais esvazia o estádio; barato demais deixa dinheiro no portão. A tela mostra a bilheteria prevista.',
    done: ({ state, sim }, g) => state.club.ticketPrice !== g.base.ticket || (sim.refPrice ? state.club.ticketPrice !== sim.refPrice(state) : false) },
  { id: 'play', icon: 'play', color: '#dc3f55', go: 'match', title: 'Jogue a primeira partida',
    why: 'Assista e mexa no time durante o jogo, ou simule e vá direto ao resultado.',
    done: ({ state }) => state.stats.played > 0 },
];

/** Passos com a situação de cada um. Passo feito fica feito, mesmo que o estado volte atrás. */
export function stepList(ctx) {
  const g = notes(ctx);
  let news = false;
  const list = STEPS.filter((x) => !x.need || (has(ctx, x.need) && (x.id !== 'sponsor' || ctx.state.sponsors))).map((x) => {
    let done = g.done.includes(x.id);
    if (!done && ((x.look && g.looked.includes(x.id)) || safe(() => x.done(ctx, g)))) { g.done.push(x.id); done = news = true; }
    return { ...x, done };
  });
  if (news) remember();
  return list;
}
const stepsOn = (ctx) => ctx.state.season.number === 1 && notes(ctx).steps === 'on';
const pendingSteps = (ctx) => (stepsOn(ctx) ? stepList(ctx).filter((x) => !x.done).map((x) => x.id) : []);

export function look(ctx, id) {
  const g = notes(ctx);
  if (g.looked.includes(id)) return;
  g.looked.push(id);
  remember();
}
/** Marca o passo quando o cartão fica à vista por um instante. Devolve o próprio elemento, para encaixar em uma linha. */
export function markSeen(ctx, id, el) {
  if (!el || !safe(() => stepsOn(ctx)) || notes(ctx).looked.includes(id) || typeof IntersectionObserver !== 'function') return el;
  let timer = 0;
  const io = new IntersectionObserver((list) => {
    clearTimeout(timer);
    if (list.at(-1).isIntersecting) timer = setTimeout(() => { if (el.isConnected) { look(ctx, id); io.disconnect(); } }, 1200);
  }, { threshold: 0.35 });
  io.observe(el);
  return el;
}

let allSteps = false;                 // lista aberta?
let drawn = null;                     // passos feitos no último desenho, para animar só os novos

/** Cartão dos primeiros passos. Some quando tudo foi feito, quando o jogador dispensa ou quando a primeira temporada acaba. */
export function firstStepsCard(ctx) {
  return safe(() => {
    if (!stepsOn(ctx)) return null;
    const list = stepList(ctx), next = list.find((x) => !x.done), count = list.filter((x) => x.done).length;
    if (!next) {
      notes(ctx).steps = 'off';
      remember();
      toast('Primeiros passos completos. Daqui em diante é com você, treinador.', 'good');
      return null;
    }
    const before = drawn || new Set(list.filter((x) => x.done).map((x) => x.id));
    drawn = new Set(list.filter((x) => x.done).map((x) => x.id));
    const run = (x) => { if (x.look) look(ctx, x.id); goTo(ctx, typeof x.go === 'function' ? x.go(ctx) : x.go); };
    const again = () => { const fresh = firstStepsCard(ctx); if (fresh) card.replaceWith(fresh); else card.remove(); return fresh; };
    const card = h('section', { class: 'card gd-steps', 'aria-label': 'Primeiros passos' },
      h('header', { class: 'gd-steps__h' },
        h('div', null, h('strong', null, 'Primeiros passos'), h('span', { class: 'num' }, `${count} de ${list.length} feitos`)),
        helpDot(ctx, 'semana'),
        h('button', { type: 'button', class: 'gd-x', id: 'guide-steps-close', 'aria-label': 'Dispensar os primeiros passos', onClick: () => {
          notes(ctx).steps = 'off';
          remember();
          card.remove();
          toast('Passos guardados. Para rever, abra Ajustes.', 'info');
        } }, icon('x', 18))),
      h('div', { class: 'gd-track', 'aria-hidden': 'true' }, list.map((x) => h('i', { class: [x.done && 'is-done', x.done && !before.has(x.id) && 'is-new', x === next && 'is-next'], style: { '--tile': x.color } }, icon(x.done ? 'check' : x.icon, 14)))),
      h('button', { type: 'button', class: 'gd-now', id: 'guide-next', style: { '--tile': next.color }, dataset: { step: next.id }, onClick: () => run(next) },
        tile(next.icon, next.color, 'tile--lg'),
        h('span', { class: 'row__main' }, h('span', { class: 'gd-now__t' }, next.title), h('span', { class: 'gd-now__w' }, gesture(next.why))),
        icon('chevron-right', 20)),
      allSteps && h('ul', { class: 'gd-list' }, list.filter((x) => x !== next).map((x) => h('li', null,
        x.done ? h('span', { class: 'gd-step is-done' }, h('i', { style: { '--tile': x.color } }, icon('check', 15)), h('span', null, x.title), h('span', { class: 'sr' }, 'feito'))
          : h('button', { type: 'button', class: 'gd-step', dataset: { step: x.id }, onClick: () => run(x) }, h('i', { style: { '--tile': x.color } }, icon(x.icon, 15)), h('span', null, x.title), icon('chevron-right', 17))))),
      h('button', { type: 'button', class: 'gd-more', id: 'guide-steps-all', 'aria-expanded': String(allSteps), onClick: () => { allSteps = !allSteps; again()?.querySelector('.gd-more')?.focus({ preventScroll: true }); } },
        allSteps ? 'Mostrar só o próximo' : 'Ver todos os passos', icon(allSteps ? 'chevron-up' : 'chevron-down', 16)));
    return card;
  });
}

// ==================== dica do auxiliar ====================
const HURRY = 80;       // daqui para cima a dica fura o limite da semana
const PER_WEEK = 3;
const POS_MANY = { DEF: ['defensor', 'defensores'], MID: ['meia', 'meias'], ATT: ['atacante', 'atacantes'] };

/** O que as dicas consultam, cada coisa calculada uma vez e só se alguém pedir. */
function outlook(ctx) {
  const { state, sim } = ctx, memo = new Map();
  const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
  const { season } = state;
  return {
    ctx, state, sim, season,
    ask: (name, ...args) => once([name, ...args].join(), () => ask(ctx, name, ...args)),
    get squad() { return once('squad', () => state.squad.filter((p) => !p.temp)); },
    get starters() { return once('starters', () => state.lineup.starters.map((id) => sim.playerById(state, id)).filter(Boolean)); },
    get next() { return once('next', () => sim.nextFixture(state)); },
    get plays() { return once('plays', () => new Set(state.lineup.starters)); },
    get tactics() { return state.lineup.tactics || {}; },
    get rival() { return this.ask('scoutReport')?.style || {}; },
    get offers() { return state.sponsors ? this.ask('sponsorOffers') || [] : []; },
    ready: (p) => !(p.injuredWeeks > 0) && !(p.suspended > 0),
    /** Bilheteria prevista se o ingresso custasse isto: a conta é da simulação, numa cópia. */
    gate(price) { return once('gate' + price, () => safe(() => sim.weeklyForecast({ ...state, club: { ...state.club, ticketPrice: price } }).income.tickets) || 0); },
    left: season.totalRounds - season.round,
  };
}

/** Quanto o clube perde por semana no dia a dia, sem obra, compra, venda e prêmio. 0 quando se paga. */
function weeklyLeak({ state }) {
  const weeks = state.finance.history.slice(0, 4);
  if (weeks.length < 4) return 0;
  const run = weeks.reduce((n, w) => n + w.net + (w.expense.construction || 0) + (w.expense.signings || 0) - (w.income.sales || 0) - (w.income.prize || 0), 0) / weeks.length;
  return run < 0 ? -run : 0;
}

/*
 * at: onde aparece (o Clube recebe todas, menos as do intervalo). prio: a maior vence. rest: semanas até poder voltar.
 * step: calada enquanto o passo equivalente está aberto. when devolve o texto, { text, go, label } ou nada.
 */
const TIPS = [
  // ---------- intervalo ----------
  { id: 'half-hurt', prio: 99, at: ['half'], kind: 'bad', topic: 'fisico',
    when: ({ state, sim }) => { const m = state.match, p = m.subsLeft > 0 && m.bench.length && m.onPitch.map((id) => sim.playerById(state, id)).find((x) => x && x.injuredWeeks > 0); return p && `${nickOf(p)} não tem condição de voltar. Troque antes do apito.`; } },
  { id: 'half-tired', prio: 90, at: ['half'], kind: 'warn', topic: 'fisico',
    when: ({ state, sim }) => { const m = state.match, p = m.subsLeft > 0 && m.onPitch.map((id) => sim.playerById(state, id)).filter((x) => x && x.pos !== 'GK' && x.energy < 42).sort((a, b) => a.energy - b.energy)[0]; return p && `${nickOf(p)} não aguenta o segundo tempo. Troque agora: ${m.subsLeft === 1 ? 'ainda resta uma' : `ainda temos ${wordsF(m.subsLeft)}`}.`; } },
  { id: 'half-card', prio: 80, at: ['half'], kind: 'warn', topic: 'fisico',
    when: ({ state, sim }) => { const m = state.match, id = m.events.filter((e) => e.type === 'yellow' && e.playerId).map((e) => e.playerId).find((x) => m.onPitch.includes(x)); return id && `${nickOf(sim.playerById(state, id))} já tem amarelo. Mais um e ficamos com dez.`; } },
  { id: 'half-behind', prio: 70, at: ['half'], kind: 'info', topic: 'grupo',
    when: ({ state }) => { const m = state.match, d = (m.score[0] - m.score[1]) * (m.isHome ? 1 : -1); return d < 0 && m.teamTalk && !m.teamTalk.half && 'Estamos atrás no placar. Escolha bem a conversa: ela vale o segundo tempo inteiro.'; } },

  // ---------- não dá para esperar ----------
  { id: 'issues', prio: 96, kind: 'bad', rest: 1, topic: 'fisico', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => { const [first] = c.ask('lineupIssues') || []; return first && `${first}. Desse jeito o time não entra em campo.`; } },
  { id: 'debt', prio: 92, at: ['resumo'], kind: 'bad', rest: 3, topic: 'dinheiro', go: 'finance:resumo', label: 'Ver finanças',
    when: ({ state }) => state.club.money < 0 && 'O caixa está no vermelho, e clube devendo não contrata nem constrói. Feche um patrocínio ou venda alguém.' },
  { id: 'doors', prio: 89, kind: 'bad', rest: 4, topic: 'torcida', go: 'court', label: 'Ver o tribunal',
    when: (c) => c.ask('disciplineInfo')?.closedDoors > 0 && 'O próximo jogo em casa é de portões fechados: sem renda e sem o grito da torcida. Segure o gasto.' },
  { id: 'tired', prio: 88, at: ['match'], kind: 'warn', rest: 3, topic: 'fisico', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => { const n = c.starters.filter((p) => c.ready(p) && c.ask('playerFitness', p.id)?.risk === 'alto').length; return n >= 3 && `Treinador, ${words(n)} titulares estão no bagaço. Rode o time ou alguém estoura.`; } },
  { id: 'last-call', prio: 87, over: true, kind: 'bad', rest: 1, topic: 'base', go: 'squad:list', label: 'Ver contratos',
    when: ({ squad, season }) => { const n = season.over && squad.filter((p) => p.contract && p.contract.seasons <= 1 && ['key', 'starter'].includes(p.role)).length; return n > 0 && (n === 1 ? 'A temporada acabou e o contrato de um titular acaba junto. Renove antes de virar a página.' : `A temporada acabou e o contrato de ${words(n)} titulares acaba junto. Renove antes de virar a página.`); } },
  { id: 'counter', prio: 86, at: ['match', 'tactics'], kind: 'warn', rest: 2, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => c.rival.style === 'counter' && c.tactics.line === 'high' && 'Eles vivem de contra-ataque e a nossa linha está alta. Recue a zaga ou vai ser correria para trás.' },
  { id: 'sponsor-due', prio: 84, at: ['patrocinios'], kind: 'warn', rest: 2, topic: 'patrocinio', step: 'sponsor', go: 'finance:patrocinios', label: 'Ver a proposta',
    when: (c) => { const o = c.offers.filter((x) => !x.blocked && !x.replaces && x.weekly > 0 && x.expiresRound <= c.season.round).sort((a, b) => b.weekly - a.weekly)[0]; return o && `${o.brand.name} só espera resposta até o próximo jogo. É assinar ou deixar passar.`; } },
  { id: 'bid', prio: 82, kind: 'warn', rest: 1, topic: 'base', go: 'market', label: 'Ver a proposta',
    when: ({ state, sim, season }) => { const o = (state.offers || []).find((x) => x.expiresRound <= season.round), p = o && sim.playerById(state, o.playerId); return p && `A proposta por ${nickOf(p)} vence no próximo jogo. Se for vender, olhe antes quem entra no lugar.`; } },
  { id: 'court', prio: 81, kind: 'warn', rest: 4, topic: 'torcida', go: 'court', label: 'Ver o tribunal',
    when: (c) => {
      const list = c.ask('disciplineInfo')?.pending || [];
      if (list.some((x) => x.canAppeal === true || x.canAppeal?.ok)) return 'Saiu a sentença do tribunal e ainda cabe recurso. Decida antes do próximo jogo: depois a pena passa a valer.';
      return list.length > 0 && 'O clube tem processo no tribunal. Se der portões fechados, some a renda de casa: olhe o caso e guarde caixa.';
    } },

  // ---------- pede atenção ----------
  { id: 'master', prio: 78, at: ['patrocinios'], kind: 'info', rest: 3, topic: 'patrocinio', step: 'sponsor', go: 'finance:patrocinios', label: 'Ver propostas',
    when: (c) => { const slot = c.state.sponsors && (c.ask('sponsorSlots') || []).find((x) => x.slot === 'master'); return slot && slot.unlocked && !slot.deals.length && c.offers.some((o) => o.slot === 'master' && !o.blocked) && 'O peito da camisa está vago e já tem marca querendo. É o espaço que mais paga: eu não deixaria parado.'; } },
  { id: 'angry', prio: 76, kind: 'warn', rest: 2, topic: 'grupo', label: 'Conversar',
    when: (c) => { const p = c.squad.filter((x) => x.morale < 28).sort((a, b) => a.morale - b.morale).find((x) => (c.ask('talkOptions', x.id) || []).length); return p && { text: `${nickOf(p)} fechou a cara. Chame para conversar antes que o grupo compre a briga.`, go: `player:${p.id}:conversa` }; } },
  { id: 'tense', prio: 75, kind: 'warn', rest: 3, topic: 'torcida', go: 'supporters', label: 'Falar com eles',
    when: (c) => c.ask('supportersInfo')?.heat >= 62 && 'A organizada está perdendo a paciência. Sente com eles antes que vire protesto.' },
  { id: 'leak', prio: 74, at: ['resumo'], kind: 'warn', rest: 4, topic: 'dinheiro', go: 'finance:resumo', label: 'Ver finanças',
    when: (c) => { const leak = weeklyLeak(c), n = leak && c.state.club.money >= 0 ? Math.floor(c.state.club.money / leak) : 99; return n <= 6 && `No dia a dia o clube gasta mais do que ganha. Nesse ritmo, o dinheiro acaba ${n <= 1 ? 'já na semana que vem' : `em umas ${wordsF(n)} semanas`}.`; } },
  { id: 'promise', prio: 72, at: ['match'], kind: 'warn', rest: 2, topic: 'grupo', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => { const p = c.squad.find((x) => x.promise && c.ready(x) && !c.plays.has(x.id)); return p && `Você prometeu chance a ${nickOf(p)} e ele está no banco. Promessa quebrada o vestiário não esquece.`; } },
  { id: 'contract', prio: 71, kind: 'warn', rest: 4, topic: 'base',
    when: (c) => {
      if (c.season.round < c.season.totalRounds * 0.4) return null;
      const list = c.squad.filter((p) => ['key', 'starter'].includes(p.role) && c.ask('contractInfo', p.id)?.seasons <= 1).sort((a, b) => b.value - a.value);
      if (!list.length) return null;
      if (list.length > 1) return { text: `O contrato de ${words(list.length)} titulares acaba no fim da temporada. Sem renovar, eles saem de graça.`, go: 'squad:list', label: 'Ver o elenco' };
      const p = list[0], ok = c.ask('contractInfo', p.id).willing;
      return ok ? { text: `O contrato de ${nickOf(p)} acaba no fim da temporada. Renove cedo: na reta final ele pede mais.`, go: `player:${p.id}:contrato`, label: 'Ver o contrato' }
        : { text: `O contrato de ${nickOf(p)} está acabando e ele não quer renovar agora. Acerte o clima antes que ele saia de graça.`, go: `player:${p.id}:conversa`, label: 'Abrir a ficha' };
    } },
  { id: 'training', prio: 68, at: ['training'], kind: 'warn', rest: 3, topic: 'fisico', go: 'squad:training', label: 'Ver o treino',
    when: ({ state, squad }) => state.training.intensity === 'hard' && squad.filter((p) => p.energy < 65).length >= 5 && 'O treino forte está comendo a perna do grupo. Alivie a carga por uma semana.' },
  { id: 'cold', prio: 67, kind: 'warn', rest: 5, topic: 'torcida', go: 'supporters', label: 'Falar com eles',
    when: (c) => c.ask('supportersInfo')?.relation < 32 && 'A relação com a organizada azedou. Bancar ingresso, caravana ou instrumento ajuda a fazer as pazes.' },
  { id: 'decisive', prio: 66, at: ['match'], kind: 'info', rest: 1, topic: 'grupo', go: 'match', label: 'Preparar o jogo',
    when: (c) => { const x = { title: 'o título', promotion: 'o acesso', relegation: 'a permanência' }[c.ask('matchStakes')?.decisive]; return x && `Este jogo vale ${x}. Quem estiver inteiro joga: hoje não é dia de teste.`; } },
  { id: 'press', prio: 65, at: ['match', 'tactics'], kind: 'info', rest: 2, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => c.rival.pressing === 'high' && c.tactics.style === 'possession' && 'Eles marcam lá em cima e o nosso time quer sair tocando. Bola longa pula essa pressão.' },
  { id: 'deep', prio: 64, at: ['match', 'tactics'], kind: 'info', rest: 2, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => c.rival.line === 'deep' && c.tactics.style === 'counter' && 'Eles se fecham lá atrás e o nosso contra-ataque fica sem campo. Melhor ter a bola e paciência.' },
  { id: 'long', prio: 63, at: ['match', 'tactics'], kind: 'info', rest: 2, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => c.rival.style === 'direct' && c.tactics.pressing === 'high' && 'Eles jogam na bola longa. A nossa pressão alta só vai gastar perna.' },
  { id: 'derby', prio: 62, at: ['match'], kind: 'info', rest: 1, topic: 'torcida', go: 'match', label: 'Preparar o jogo',
    when: (c) => c.ask('matchStakes')?.derby && 'É clássico: arquibancada quente e jogo nervoso. Capricha na preleção.' },
  { id: 'world', prio: 61, kind: 'info', rest: 1, topic: 'mundo', go: 'world', label: 'Ver o que muda',
    when: ({ state, season }) => { const e = (state.world?.active || []).find((x) => x.started && x.started.season === season.number && season.round - x.started.round <= 1); return e && `Tem novidade fora de campo: ${e.title}. Veja o que isso mexe no clube.`; } },

  // ---------- imprensa e arbitragem ----------
  { id: 'conference', prio: 77, at: ['match'], kind: 'info', rest: 1, topic: 'imprensa', go: 'conference', label: 'Ir à coletiva',
    when: (c) => { const r = c.ask('conferenceInfo'); return r && r.remaining > 0 && `A imprensa está esperando na sala: ${r.remaining === 1 ? 'uma pergunta' : `${wordsF(r.remaining)} perguntas`}. Pense antes de falar, que tudo vira manchete.`; } },
  { id: 'tv', prio: 76.5, at: ['match'], kind: 'info', rest: 1, topic: 'imprensa', go: 'match', label: 'Ver a proposta',
    when: (c) => { const o = c.ask('tvOffer'); return o && `${o.outletName} quer transmitir o próximo jogo e paga ${moneyFull(o.fee)}. Compare com o que a bilheteria perde.`; } },
  { id: 'rumor', prio: 69, at: ['market'], kind: 'info', rest: 2, topic: 'imprensa', go: 'market', label: 'Ver o boato',
    when: (c) => { const r = (c.ask('rumorMill') || []).find((x) => !x.reply && !x.answered && x.options?.length); return r && `Saiu boato em ${r.outletName}. Enquanto você não responde, o vestiário fica cochichando.`; } },
  { id: 'pressure', prio: 73, kind: 'warn', rest: 4, topic: 'imprensa', go: 'press:veiculos', label: 'Ver a imprensa',
    when: (c) => { const p = c.ask('pressInfo'); return p && p.pressure >= 60 && `A pressão bateu ${Math.round(p.pressure)} de 100 e já respinga na diretoria. Vitória resolve; resposta mansa ajuda.`; } },
  { id: 'banned', prio: 79, at: ['patrocinios'], kind: 'warn', rest: 4, topic: 'mundo', go: 'finance:patrocinios', label: 'Ver contratos',
    when: (c) => { const off = c.ask('worldInfo')?.rules?.bannedSectors || [], d = off.length && c.state.sponsors && (c.ask('sponsorSlots') || []).flatMap((x) => x.deals).find((x) => off.includes(x.brand.sector)); return d && `A regra nova proíbe o setor de ${d.brand.name}, que paga ${moneyFull(d.weekly)} por semana. Já procure outra marca.`; } },
  { id: 'referee', prio: 56, at: ['match'], kind: 'info', rest: 4, topic: 'arbitragem', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => { const r = c.ask('refereeInfo'), p = r?.style === 'rigoroso' && c.starters.find((x) => x.yellows === 2); return p && `${r.name} apita o jogo e tem cartão fácil. ${nickOf(p)} está pendurado: pense em poupar.`; } },

  // ---------- vale ajustar ----------
  { id: 'mixed', prio: 59, at: ['lineup'], kind: 'info', rest: 4, topic: 'grupo', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => {
      const all = c.ask('chemistry')?.overall, { round } = c.season;
      if (all == null || round < 3 || all >= 48) return null;
      const fresh = c.starters.filter((p) => p.apps <= round / 2).length;
      return fresh >= 3 ? 'Mexemos demais no time e um ainda não acha o outro. Repita a escalação umas rodadas que encaixa.'
        : all < 40 && 'O time ainda não se conhece. Repita a escalação umas rodadas que o passe começa a sair.';
    } },
  { id: 'ticket', prio: 58, kind: 'info', rest: 5, topic: 'dinheiro', step: 'ticket', go: 'club:stadium', label: 'Ajustar ingresso',
    when: (c) => {
      if (!c.next?.isHome || !c.sim.refPrice) return null;
      const now = c.state.club.ticketPrice, ref = c.sim.refPrice(c.state);
      if (Math.abs(now - ref) < ref * 0.15 || c.gate(ref) < c.gate(now) * 1.12) return null;
      return now > ref ? 'O ingresso está salgado para esta divisão. Baixe um pouco que o estádio enche e a renda sobe.'
        : 'O ingresso está barato para esta divisão. Dá para subir e ainda encher a casa.';
    } },
  { id: 'sulky', prio: 57, kind: 'info', rest: 4, topic: 'grupo', go: 'squad:locker', label: 'Ver o vestiário',
    when: (c) => { const n = c.squad.filter((p) => p.morale < 42).length; return n >= 3 && has(c.ctx, 'talkOptions') && `Temos ${words(n)} insatisfeitos no vestiário. Use as conversas da semana antes que o clima pese.`; } },
  { id: 'rift', prio: 55, kind: 'info', rest: 5, topic: 'grupo', label: 'Fazer as pazes',
    when: (c) => {
      for (const p of c.starters) {
        const foe = (c.ask('playerSocial', p.id)?.rifts || []).find((x) => c.plays.has(x.id));
        if (foe && (c.ask('talkOptions', p.id) || []).some((o) => o.id === 'peace')) return { text: `${nickOf(p)} e ${nickOf(c.sim.playerById(c.state, foe.id))} não se bicam e jogam juntos. Chame os dois para uma conversa.`, go: `player:${p.id}:conversa` };
      }
      return null;
    } },
  { id: 'edge', prio: 54, at: ['match'], kind: 'info', rest: 4, topic: 'fisico', go: 'squad:lineup', label: 'Ver escalação',
    when: ({ starters }) => { const list = starters.filter((p) => p.yellows === 2).map(nickOf); return list.length > 0 && (list.length === 1 ? `${list[0]} está pendurado: mais um amarelo e fica fora da rodada seguinte. Já deixe alguém no ponto.` : list.length < 4 ? `${both(list)} estão pendurados. Se levarem amarelo juntos, abre um buraco no time.` : `Temos ${words(list.length)} titulares pendurados. Poupe alguém antes que faltem todos de uma vez.`); } },
  { id: 'studied', prio: 53, at: ['tactics'], kind: 'info', rest: 5, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => /rivais/i.test(c.ask('tacticsInfo')?.fit?.text || '') && 'Faz tempo que o time joga igual e os rivais já sabem de cor. Mude uma peça da tática.' },
  { id: 'fit', prio: 52, at: ['tactics'], kind: 'info', rest: 5, topic: 'tatica', go: 'squad:tactics', label: 'Abrir a tática',
    when: (c) => c.ask('tacticsInfo')?.fit?.score < 42 && 'Essa tática pede um jogador que o elenco não tem. Veja o que combina com o elenco.' },
  { id: 'thin', prio: 51, at: ['market'], kind: 'info', rest: 5, topic: 'base', go: 'market', label: 'Ver o mercado',
    when: (c) => {
      const f = c.sim.FORMATIONS[c.state.lineup.formation];
      for (const pos of c.sim.POSITIONS) {
        const need = pos === 'GK' ? 1 : f[pos], n = c.squad.filter((p) => p.pos === pos && !(p.injuredWeeks > 0)).length;
        if (n > need) continue;
        if (pos === 'GK') return 'Só temos um goleiro inteiro. Se ele se machuca, alguém da linha vai para o gol.';
        const [one, many] = POS_MANY[pos];
        if (n < need) return `Falta ${one}: ${need === 1 ? 'a vaga é uma' : `são ${wordsF(need)} vagas`} e ${n ? `só ${words(n)}` : 'ninguém'} em condição de jogo. Procure no mercado.`;
        return n === 1 ? `Só temos um ${one} inteiro. Se ele se machuca, vai ter improviso.` : `Temos ${words(n)} ${many} inteiros para ${wordsF(need)} vagas. Uma lesão e vai ter improviso.`;
      }
      return null;
    } },
  { id: 'full', prio: 49, kind: 'good', rest: 5, topic: 'estadio', step: 'work', go: 'club:stadium', label: 'Ver o estádio',
    when: (c) => { const price = c.state.club.ticketPrice, cap = c.sim.stadiumCapacity(c.state); return c.next?.isHome && c.sim.buildingInfo(c.state, 'stadium').canUpgrade.ok && c.gate(Math.round(price * 1.2)) >= cap * Math.round(price * 1.2) && 'Casa cheia e gente voltando do portão. Estádio maior é a obra que mais faz falta agora.'; } },
  { id: 'goal', prio: 47, at: ['league'], kind: 'info', rest: 6, topic: 'meta', go: 'league', label: 'Ver a tabela',
    when: (c) => { const o = c.ask('objectives'); return o && o.status === 'abaixo' && c.season.round >= c.season.totalRounds * 0.4 && c.left >= 2 && `A meta é ${o.target === 1 ? 'o título' : `terminar em ${o.target}º ou melhor`}, e estamos em ${o.position}º. Faltam ${c.left} jogos: dá tempo, mas não para tropeçar.`; } },
  { id: 'captain', prio: 45, kind: 'info', rest: 5, topic: 'grupo', go: 'squad:lineup', label: 'Ver escalação',
    when: (c) => { const cap = c.sim.playerById(c.state, c.state.lineup.captainId); return cap && c.ready(cap) && !c.plays.has(cap.id) && 'O capitão está no banco e o time sente falta de quem comande. Devolva a vaga ou escolha outro.'; } },
  { id: 'members', prio: 44, at: ['socios'], kind: 'good', rest: 6, topic: 'socios', go: 'finance:socios', label: 'Ver os sócios',
    when: (c) => { const m = c.state.members && c.ask('membersInfo'); return m && m.canCampaign?.ok && c.season.round >= 2 && m.potential > m.count * 1.5 && m.campaignCost < c.state.club.money * 0.15 && 'Tem torcedor querendo virar sócio. Uma campanha agora traz gente que paga toda semana.'; } },
  { id: 'rusty', prio: 42, at: ['training'], kind: 'info', rest: 6, topic: 'fisico', go: 'squad:list', label: 'Ver o elenco',
    when: (c) => { const p = c.squad.find((x) => c.ready(x) && x.sharpness < 40 && ['key', 'starter'].includes(x.role)); return p && `${nickOf(p)} está sem ritmo de jogo. Meio tempo por rodada já devolve o tempo de bola.`; } },
  { id: 'idle', prio: 40, kind: 'good', rest: 6, topic: 'dinheiro', step: 'work', go: 'club:works', label: 'Ver as obras',
    when: (c) => { const list = c.ask('listBuildings') || []; return c.state.stats.played >= 3 && !list.some((b) => b.buildWeeksLeft > 0) && list.some((b) => b.canUpgrade.ok && b.next.cost <= c.state.club.money * 0.6) && 'Tem dinheiro parado e nenhuma obra andando. Academia poupa perna; campo de treino faz o elenco evoluir.'; } },
  { id: 'plan', prio: 34, at: ['match'], kind: 'info', rest: 8, topic: 'tatica', step: 'scout', go: 'match:scout', label: 'Ler o relatório',
    when: (c) => { const plan = c.ask('scoutReport')?.suggestion?.tactics; return plan && Object.keys(plan).filter((k) => plan[k] !== c.tactics[k]).length >= 2 && 'O olheiro já viu o próximo adversário. Leia antes de fechar o time: ele sugere até a tática.'; } },
].sort((a, b) => b.prio - a.prio);
export const TIP_IDS = TIPS.map((t) => t.id);

/** Todas as dicas que o estado pede neste lugar, sem olhar o que já foi visto. Serve à bancada. */
export function listTips(ctx, place = 'club') {
  const c = outlook(ctx), { state } = ctx;
  if (!!state.match !== (place === 'half')) return [];
  return TIPS.filter((t) => fits(t, place) && (!state.season.over || t.over)).map((t) => dress(t, safe(() => t.when(c)))).filter(Boolean);
}
const fits = (t, place) => (place === 'club' ? !(t.at && t.at.includes('half')) : !!t.at && t.at.includes(place));
const dress = (t, out) => (out ? { ...t, ...(typeof out === 'string' ? { text: out } : out) } : null);

/**
 * A dica da vez: a de maior prioridade que o estado pede. Fica até ser resolvida, seguida ou dispensada;
 * depois disso só volta passado o descanso dela, e nunca na mesma semana.
 */
export function pickTip(ctx, place = 'club') {
  const { state } = ctx;
  if (!prefs.tips || !!state.match !== (place === 'half')) return null;
  const g = notes(ctx), week = state.stats.played, half = place === 'half';
  const open = half ? [] : pendingSteps(ctx);
  const used = Object.values(g.seen).filter((w) => w === week).length;
  const c = outlook(ctx);
  for (const t of TIPS) {
    if (!fits(t, place) || (state.season.over && !t.over) || g.spent[t.id] === week) continue;
    const seen = g.seen[t.id], now = seen === week;
    if (!half && !now && ((seen != null && week - seen < (t.rest || 1)) || (used >= PER_WEEK && t.prio < HURRY))) continue;
    if (open.length && ((t.step && open.includes(t.step)) || t.prio < 70)) continue;      // os primeiros passos já falam bastante
    const tip = dress(t, safe(() => t.when(c)));
    if (!tip) continue;
    if (!now) { g.seen[t.id] = week; remember(); }
    return { ...tip, fresh: !now };
  }
  return null;
}
function spend(ctx, id) { notes(ctx).spent[id] = ctx.state.stats.played; remember(); }

const TONE = { bad: '#ff5a4f', warn: '#ff9f2e', info: '#3f97ff', good: '#35c766' };
/** O auxiliar: boné do clube, bigode grisalho e apito no peito. O fundo leva a cor do recado. */
export function coachFace(ctx, kind, size = 54) {
  const me = staffFace(ctx.sim.staffFor?.(ctx.state, 'advice'), { size, mood: { warn: 'serious', bad: 'upset' }[kind] || 'happy' });      // o mesmo rosto da gente do clube (docs/ROSTOS.md); save sem ela fica com o desenho abaixo
  if (me) return h('span', { class: 'gd-coach', 'aria-hidden': 'true' }, me);
  const { primary, secondary } = ctx.state.club.colors, tone = TONE[kind] || TONE.info, id = 'gdc' + kind;
  return h('span', { class: 'gd-coach', 'aria-hidden': 'true' }, s('svg', { width: size, height: size, viewBox: '0 0 64 64' },
    s('defs', null, s('clipPath', { id }, s('circle', { cx: 32, cy: 32, r: 31 })),
      s('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0.4, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0.55 }), s('stop', { offset: 0.55, 'stop-color': '#fff', 'stop-opacity': 0 }))),
    s('g', { 'clip-path': `url(#${id})` },
      s('path', { d: 'M0 0h64v64H0z', fill: tone }), s('path', { d: 'M0 0h64v64H0z', fill: `url(#${id}g)` }),
      s('path', { d: 'M6 66C7 52 19 47.5 32 47.5S57 52 58 66Z', fill: primary }),
      s('path', { d: 'M24.5 45h15v5.5L32 56l-7.5-5.5Z', fill: '#a4683f' }),
      s('path', { d: 'M22.5 48.3L32 56l-5.2 4.2-6.6-9.9ZM41.5 48.3L32 56l5.2 4.2 6.6-9.9Z', fill: secondary }),
      s('circle', { cx: 18.8, cy: 33, r: 3.4, fill: '#a4683f' }), s('circle', { cx: 45.2, cy: 33, r: 3.4, fill: '#a4683f' }),
      s('path', { d: 'M19 27h26v8c0 8-6 13.5-13 13.5S19 43 19 35Z', fill: '#c08255' }),
      s('path', { d: 'M19.6 27.5h3v7q-2.4.6-3 0ZM41.4 27.5h3v7q-.6.6-3 0Z', fill: '#cfd3d6' }),
      s('path', { d: 'M17.5 27C17 14.5 25 10 32 10s15 4.5 14.5 17Z', fill: primary }),
      s('path', { d: 'M17.5 27C17 14.5 25 10 32 10s15 4.5 14.5 17Z', fill: `url(#${id}g)`, opacity: 0.6 }),
      s('path', { d: 'M15.5 27.2c10-3.6 23-3.6 33 0 2.6 1 2 3.6-.6 3.2-10.6-2-21.2-2-31.8 0-2.6.4-3.2-2.2-.6-3.2Z', fill: primary, stroke: 'rgba(0,0,0,.35)', 'stroke-width': 0.8 }),
      s('circle', { cx: 32, cy: 18.6, r: 4, fill: secondary }),
      s('circle', { cx: 26.8, cy: 34.4, r: 1.5, fill: '#25190f' }), s('circle', { cx: 37.2, cy: 34.4, r: 1.5, fill: '#25190f' }),
      s('path', { d: 'M23.6 41.6c2-3.4 6-3.8 8.4-1.8 2.4-2 6.4-1.6 8.4 1.8-3 1.6-6 1.4-8.4-.2-2.4 1.6-5.4 1.8-8.4.2Z', fill: '#dfe3e6' }),
      s('path', { d: 'M22 51l7.5 8M42 51l-7.5 8', stroke: '#1b2126', 'stroke-width': 1.1, fill: 'none' }),
      s('path', { d: 'M28.5 58.5h8.5v2.2h-3.2a3 3 0 1 1-5.3-1.2Z', fill: '#ffd34d', stroke: '#7a5a10', 'stroke-width': 0.6 })),
    s('circle', { cx: 32, cy: 32, r: 30.4, fill: 'none', stroke: 'rgba(255,255,255,.75)', 'stroke-width': 1.3 })));
}

function tipCard(ctx, place, only) {
  return safe(() => {
    if (!only && prefs.tips && tutor) {      // trilha em andamento cala as dicas; assunto novo vem antes delas
      if (tutor.busy()) return null;
      const offer = tutor.offer(ctx, place);
      if (offer) return offer;
    }
    const t = only ? listTips(ctx, place).find((x) => x.id === only) : pickTip(ctx, place);
    if (!t) return null;
    const here = { resumo: 'finance:resumo', patrocinios: 'finance:patrocinios', socios: 'finance:socios', match: 'match', market: 'market', league: 'league' }[place] || `squad:${place}`;
    const go = t.go && t.go !== here && !ctx.state.match;
    const first = !prefs.told;
    if (first) { prefs.told = true; remember(); }
    const leave = () => { card.classList.add('is-out'); setTimeout(() => card.remove(), calm() ? 0 : 200); };
    const card = h('section', { class: ['gd-tip', 'gd-tip--' + (t.kind || 'info'), t.fresh && 'is-new'], role: 'note', 'aria-label': 'Dica do auxiliar técnico', dataset: { tip: t.id } },
      coachFace(ctx, t.kind || 'info'),
      h('div', { class: 'gd-tip__b' },
        h('span', { class: 'gd-tip__who' }, `${COACH.nick}, seu auxiliar`),
        h('p', null, gesture(t.text)),
        first && h('p', { class: 'gd-tip__off' }, 'Não quer dicas? Dá para desligar em Ajustes.'),
        h('div', { class: 'gd-tip__a' },
          go && h('button', { type: 'button', class: 'btn btn--sm gd-tip__go', dataset: { act: 'tip-go' }, onClick: () => { spend(ctx, t.id); leave(); goTo(ctx, t.go); } }, t.label || 'Ver', icon('arrow-right', 16)),
          t.topic && h('button', { type: 'button', class: 'btn btn--sm btn--ghost', dataset: { act: 'tip-why' }, onClick: () => openManual(ctx, t.topic) }, icon('book-open', 16), 'Por quê?'))),
      h('button', { type: 'button', class: 'gd-x', 'aria-label': 'Dispensar a dica', dataset: { act: 'tip-close' }, onClick: () => { spend(ctx, t.id); leave(); } }, icon('x', 17)));
    return card;
  });
}
/** A dica mais importante do momento, para o Clube. null quando não há nada a dizer. */
export const coachTip = (ctx) => tipCard(ctx, 'club');
/** Dica de um lugar: 'lineup' | 'tactics' | 'training' | 'match' | 'half' | 'market' | 'league' | 'resumo' | 'patrocinios' | 'socios'. only: força uma dica (bancada). */
export const tipFor = (ctx, place, only) => tipCard(ctx, place, only);

// ==================== manual do treinador ====================
const LABEL = {
  tickets: ['ticket', 'Bilheteria'], sponsor: ['handshake', 'Patrocínio'], members: ['id-card', 'Sócios'], ventures: ['store', 'Negócios'], store: ['shirt', 'Loja'],
  prize: ['award', 'Premiação'], sales: ['arrow-left-right', 'Venda de jogador'], wages: ['users', 'Salários'], upkeep: ['wrench', 'Manutenção'], construction: ['hammer', 'Obras'], signings: ['user-plus', 'Contratações'],
};

/** Seu time contra o próximo adversário, no cruzamento que decide o jogo. */
function duelArt(ctx) {
  const { sim, state } = ctx, fx = sim.nextFixture(state);
  if (!fx) return null;
  const a = sim.teamStrength(state, sim.playerTeam(state).id), b = sim.teamStrength(state, fx.opponent.id);
  const row = (mine, x, y, theirs) => { const all = Math.max(1, x + y); return h('div', { class: 'gd-duel__r' }, h('span', null, mine), h('strong', { class: 'num' }, x), h('i', { class: x >= y ? 'is-up' : 'is-down', 'aria-hidden': 'true' }, h('b', { style: { width: (x / all) * 100 + '%' } })), h('strong', { class: 'num' }, y), h('span', null, theirs)); };
  return h('div', { class: 'card gd-duel' }, h('div', { class: 'gd-duel__h' }, h('strong', null, state.club.short), h('span', null, 'próximo jogo'), h('strong', null, fx.opponent.short)),
    row('Meio', a.mid, b.mid, 'Meio'), row('Ataque', a.atk, b.def, 'Defesa'), row('Defesa', a.def, b.atk, 'Ataque'));
}

const CLASH = [
  ['zap', '#d98a1c', 'Contra-ataque', 'linha alta', 'time recuado'], ['move-up-right', '#d2553d', 'Jogo direto', 'pressão alta', 'time recuado'],
  ['waypoints', '#2f9e8f', 'Posse de bola', 'pressão baixa', 'pressão alta'], ['flame', '#e0662f', 'Pressão alta', 'posse', 'jogo direto'],
  ['chevrons-up', '#8d63e6', 'Linha alta', 'posse', 'contra-ataque'], ['chevrons-down', '#4a7dff', 'Linha recuada', 'jogo direto', 'posse'],
];
const clashArt = () => h('div', { class: 'card gd-clash', role: 'table', 'aria-label': 'O que funciona contra o quê' },
  h('div', { class: 'gd-clash__h', role: 'row' }, h('span', { role: 'columnheader' }, 'Você joga com'), h('span', { role: 'columnheader' }, 'Bom contra'), h('span', { role: 'columnheader' }, 'Ruim contra')),
  CLASH.map(([ic, color, name, good, bad]) => h('div', { role: 'row' }, h('span', { role: 'cell' }, tile(ic, color, 'tile--sm'), h('b', null, name)), h('span', { role: 'cell', class: 'is-good' }, good), h('span', { role: 'cell', class: 'is-bad' }, bad))));

/** Quatro degraus de energia com a frase que a própria simulação dá para cada um. */
function energyArt(ctx) {
  const { sim, state } = ctx, p = state.squad.find((x) => x.age < 30 && !x.temp) || state.squad[0];
  if (!p || !has(ctx, 'playerFitness')) return null;
  return h('div', { class: 'card gd-energy' }, h('span', { class: 'stat__label' }, icon('zap', 14), 'Como ler a energia'),
    [92, 60, 40, 12].map((e) => { const f = sim.playerFitness({ ...state, squad: [{ ...p, energy: e, sharpness: 72, injuredWeeks: 0, suspended: 0 }] }, p.id); return h('div', null, h('strong', { class: 'num' }, e), meter(e), h('span', null, f.text)); }));
}

function moneyArt(ctx) {
  const f = ctx.sim.weeklyForecast(ctx.state);
  const col = (title, ic, data, cls) => h('div', { class: cls }, h('strong', null, icon(ic, 15), title), Object.entries(data).filter(([, v]) => v > 0).map(([k, v]) => { const [i, label] = LABEL[k] || ['circle-dollar-sign', 'Outros']; return h('span', null, icon(i, 14), h('span', null, label), h('b', { class: 'num' }, money(v))); }));
  return h('div', { class: 'card gd-money' }, h('span', { class: 'stat__label' }, icon('calendar-days', 14), 'Previsão da sua próxima semana'), h('div', null, col('Entra', 'arrow-down-left', f.income, 'is-in'), col('Sai', 'arrow-up-right', f.expense, 'is-out')));
}

/** Os níveis do estádio lidos da simulação, um por um, numa cópia do estado. */
function stadiumArt(ctx) {
  const { sim, state } = ctx, now = state.buildings.stadium.level, { maxLevel } = sim.buildingInfo(state, 'stadium');
  const at = (level) => ({ ...state, buildings: { ...state.buildings, stadium: { level, buildWeeksLeft: 0 } } });
  const open = (level) => (state.ventures ? (ask({ ...ctx, state: at(level) }, 'listVentures') || []).filter((v) => v.unlocked || v.level > 0).map((v) => v.name) : []);
  let had = [];
  return h('ol', { class: 'card gd-ladder' }, Array.from({ length: maxLevel + 1 }, (_, level) => {
    const b = sim.buildingInfo(at(level), 'stadium'), names = open(level), fresh = names.filter((n) => !had.includes(n));
    had = names;
    const boards = state.sponsors && (ask({ ...ctx, state: at(level) }, 'sponsorSlots') || []).find((x) => x.slot === 'boards');
    const extra = [boards && `${boards.label}: ${boards.capacity} espaços`, fresh.length > 0 && `Abre: ${fresh.join(', ').toLowerCase()}`].filter(Boolean).join('. ');
    return h('li', { class: [level === now && 'is-now', level < now && 'is-past'] }, h('i', { class: 'num' }, level),
      h('div', null, h('strong', null, b.levelName, level === now && h('span', { class: 'pill pill--good' }, 'O seu')), extra && h('span', null, extra)),
      h('b', { class: 'num' }, int(sim.stadiumCapacity(at(level))), h('span', null, 'lugares')));
  }));
}

const TERMS = [
  ['trending-up', '#23933f', 'Acesso', 'Subir de divisão no fim da temporada.'],
  ['file-text', '#7b5cd6', 'Cláusula', 'Condição escrita no contrato do patrocinador.'],
  ['badge-check', '#2a9d6e', 'Credibilidade', 'O nome do clube no mercado, de 0 a 100. Pesa no valor das propostas e na contraproposta.'],
  ['zap', '#d98412', 'Energia', 'Fôlego do jogador, de 0 a 100. Abaixo de 50, melhor poupar.'],
  ['link', '#12989a', 'Entrosamento', 'Quanto os titulares se conhecem. As linhas do campinho mostram cada dupla.'],
  ['banknote', '#2f78dc', 'Folha salarial', 'A soma dos salários, paga toda semana.'],
  ['swords', '#d2553d', 'Força', 'Qualidade do jogador ou do setor, de 1 a 99.'],
  ['arrow-left-right', '#66808f', 'Improvisado', 'Escalado fora da posição. Rende menos.'],
  ['house', '#8a6a3a', 'Mando de campo', 'O direito de jogar em casa, com a sua torcida e a renda.'],
  ['shirt', '#2f86d6', 'Máster', 'O patrocínio do peito da camisa, o que mais paga.'],
  ['smile', '#c25db4', 'Moral', 'O humor do jogador, de 0 a 100. A ficha explica os motivos.'],
  ['users', '#d98a1c', 'Panelinha', 'Amigos fechados em volta de um insatisfeito. O mau humor se espalha.'],
  ['rectangle-vertical', '#d9a514', 'Pendurado', 'A um cartão amarelo da suspensão.'],
  ['gift', '#e0662f', 'Permuta', 'Patrocínio pago em produto ou serviço, sem dinheiro.'],
  ['scroll-text', '#c8453b', 'Rescisão', 'Encerrar um contrato antes do prazo. Tem multa.'],
  ['activity', '#3f97ff', 'Ritmo de jogo', 'Preparo de quem vem jogando. Sobe em campo e cai no banco.'],
  ['star', '#b5862a', 'Status combinado', 'O tempo de jogo que você prometeu: de promessa a peça-chave.'],
  ['ban', '#c93a5b', 'Suspenso', 'Fora da rodada por cartão.'],
  ['gem', '#8a63e0', 'Teto', 'Até onde o jogador pode evoluir.'],
];

/** Assuntos na ordem de leitura. short: nome no índice; points: [ícone, começo em negrito, texto]; art, live e example recebem ctx. artFirst: o desenho explica melhor que o texto. */
const TOPICS = [
  { id: 'semana', group: 'start', icon: 'calendar-days', color: '#2f86d6', short: 'Como o jogo anda', title: 'Como o jogo anda', lead: 'Uma rodada por semana: você prepara, joga e fecha as contas.',
    points: [
      ['clipboard-list', 'Antes do jogo', 'Escale, escolha a tática, acerte o treino, negocie e comece obras. O tempo só passa quando você joga.'],
      ['play', 'No jogo', 'Assista aos lances e mexa no time, ou simule e vá direto ao resultado.'],
      ['receipt-text', 'Depois do apito', 'Entram renda e patrocínio, saem salários e manutenção. As obras avançam, e o elenco treina e descansa.'],
      ['trophy', 'Na temporada', 'Turno e returno, todos contra todos. A colocação decide acesso, queda e prêmio em dinheiro.'],
    ],
    live: (ctx) => { const d = ctx.sim.divisionInfo?.(ctx.state); return d && ['trophy', `${d.name}: ${d.teams} times e ${d.rounds} rodadas. ${d.promote ? `Sobem ${d.promote}` : 'Não há acesso'}; ${d.relegate ? `caem ${d.relegate}` : 'ninguém cai'}.`]; },
    example: 'Na primeira semana, faça três coisas: leia o olheiro, feche o patrocínio do peito da camisa e comece uma obra. Depois, jogue.' },

  { id: 'vencer', group: 'pitch', icon: 'trophy', color: '#d79a1e', short: 'Ganhar jogo', title: 'Como se ganha jogo', lead: 'O meio fica com a bola, o ataque cria e a defesa segura.', art: duelArt, artFirst: true,
    points: [
      ['workflow', 'Meio-campo', 'Quem tem o meio mais forte ataca mais vezes.'],
      ['swords', 'Ataque contra defesa', 'Chance e gol saem do seu ataque contra a defesa deles. O contrário também vale.'],
      ['house', 'Mando de campo', 'Jogar em casa dá uma vantagem pequena, maior com a torcida em festa.'],
      ['scale', 'Mentalidade', 'Pra cima reforça o ataque e abre a defesa; Retranca faz o inverso. Dá para mudar com a bola rolando.'],
      ['layers', 'O resto soma', 'Energia, moral, ritmo, entrosamento, capitão e encaixe da tática dão ou tiram pontos. Nenhum decide sozinho.'],
    ],
    example: 'Perdendo por um gol aos 70 minutos, Pra cima aumenta a sua chance de empatar e a deles de matar o jogo.', go: ['squad:lineup', 'Ver a escalação'] },

  { id: 'tatica', group: 'pitch', icon: 'route', color: '#e0662f', short: 'Tática', title: 'Tática', lead: 'Toda escolha ganha de um lado e paga do outro.', art: clashArt, artFirst: true,
    points: [
      ['puzzle', 'Encaixe', 'A tela de Tática diz quanto o jeito de jogar casa com o elenco. Time jovem corre mais; meio técnico segura a bola.'],
      ['battery-low', 'Desgaste', 'Pressão alta e ritmo acelerado gastam energia. Pressão baixa e ritmo cadenciado poupam.'],
      ['repeat', 'Tática manjada', 'Repetida por muitas rodadas, os rivais aprendem a marcar. Mude uma peça de vez em quando.'],
      ['binoculars', 'Olheiro', 'Mostra o jeito do adversário e pode errar um detalhe. Com a sede maior, acerta mais.'],
    ],
    example: 'Adversário recuado e você no contra-ataque? Falta campo para correr. Troque para posse de bola com ritmo cadenciado.', go: ['squad:tactics', 'Abrir a tática'] },

  { id: 'grupo', group: 'pitch', icon: 'heart-handshake', color: '#c25db4', short: 'Vestiário', title: 'Vestiário', lead: 'Time que se conhece e se dá bem rende mais com os mesmos jogadores.',
    points: [
      ['link', 'Entrosamento', 'Cresce entre quem joga junto, mais rápido entre vizinhos de posição. Rodízio demais derruba, e reforço chega quase do zero.'],
      ['smile', 'Moral', 'A ficha do jogador mostra os motivos: tempo de jogo, resultados, salário, contrato e amizades.'],
      ['handshake', 'Status combinado', 'É uma promessa de minutos. Quem joga menos do que o combinado fica insatisfeito.'],
      ['messages-square', 'Conversas', 'São poucas por semana, e cada um reage de um jeito: a cobrança que anima o profissional derruba o calado.'],
      ['mic', 'Capitão e preleção', 'Líder em campo segura o grupo. A preleção rende quando combina com o momento do time.'],
    ],
    live: (ctx) => { const c = ask(ctx, 'chemistry'); return c && ['link', `Entrosamento: ${c.overall} de 100. ${c.text}`, c.overall]; },
    example: 'Vender o amigo de um titular derruba moral por semanas. Antes de vender, veja os laços na ficha.', go: ['squad:locker', 'Ver o vestiário'] },

  { id: 'fisico', group: 'pitch', icon: 'heart-pulse', color: '#dc3f72', short: 'Cansaço e cartões', title: 'Cansaço e cartões', lead: 'Jogador cansado rende menos, some no segundo tempo e se machuca mais.', art: energyArt,
    points: [
      ['zap', 'Energia', 'Cai com minutos em campo, pressão alta, ritmo acelerado e treino forte. Volta aos poucos a cada semana; a academia ajuda.'],
      ['activity', 'Ritmo de jogo', 'Sobe jogando e cai parado. Quem volta de lesão precisa de minutos antes de render tudo.'],
      ['bed', 'Descanso', 'Uma semana leve devolve energia. Repetida, tira ritmo de jogo: o time entra inteiro e frio.'],
      ['cross', 'Lesão', 'O risco cresce com o cansaço. O departamento médico reduz o risco e o tempo parado.'],
      ['rectangle-vertical', 'Cartões', 'Três amarelos no campeonato tiram o jogador da rodada seguinte. Expulso perde uma, e quem começa briga perde duas.'],
    ],
    example: 'Tirar três titulares no intervalo, com o jogo resolvido, já muda a energia da semana seguinte.', go: ['squad:training', 'Ver o treino'] },

  { id: 'dinheiro', group: 'club', icon: 'wallet', color: '#23933f', short: 'Dinheiro', title: 'O que entra e o que sai', lead: 'O jogo em casa enche o caixa. O comercial segura a semana fora.', art: moneyArt,
    points: [
      ['ticket', 'Bilheteria', 'Só entra em jogo em casa. Preço muito acima do normal da divisão esvazia o estádio e irrita a torcida.'],
      ['handshake', 'Comercial', 'Patrocínio, sócios, loja e negócios pagam toda semana, com ou sem jogo em casa.'],
      ['award', 'Premiação', 'Cai na virada da temporada, conforme a colocação.'],
      ['users', 'Folha salarial', 'Sai toda semana e cresce quando o clube sobe de divisão.'],
      ['triangle-alert', 'No vermelho', 'Clube devendo não contrata nem constrói. Fechar contrato ou vender jogador tira do buraco.'],
    ],
    example: (ctx) => (ctx.sim.refPrice ? `Divisão ${divisionName(ctx)}: o ingresso de referência é ${moneyFull(ctx.sim.refPrice(ctx.state))}. Parta dele e confira a bilheteria prevista na tela do estádio.` : 'Mude o preço do ingresso aos poucos e confira a bilheteria prevista na tela do estádio.'), go: ['finance:resumo', 'Ver finanças'] },

  { id: 'patrocinio', group: 'club', icon: 'handshake', color: '#2a9d6e', short: 'Patrocínio', title: 'Patrocínio e cláusulas', lead: 'Quem paga bem costuma pedir algo em troca.',
    points: [
      ['calendar-clock', 'Prazo', 'Contrato curto paga um pouco menos e deixa você livre. O longo paga mais e prende: se o clube cresce, o valor fica para trás.'],
      ['messages-square', 'Contraproposta', 'Uma por proposta. A marca pode topar, manter o valor ou ir embora.'],
      ['target', 'Desempenho', 'Não bateu a colocação combinada, a marca paga menos ou sai.'],
      ['trending-down', 'Rebaixamento', 'Caiu de divisão, o valor cai junto.'],
      ['lock-keyhole', 'Exclusividade', 'Nenhuma outra marca do mesmo setor no clube.'],
      ['camera', 'Imagem', 'Torcida revoltada por semanas seguidas afasta a marca. Confusão na arquibancada pode encerrar o contrato ou cortar parte do valor.'],
    ],
    live: (ctx) => { const c = ctx.state.sponsors && ask(ctx, 'commercialSummary'); return c && ['badge-check', `Credibilidade: ${Math.round(c.credit)} de 100. Contrato cumprido faz subir; rescisão faz cair.`, c.credit]; },
    example: 'Casa de apostas paga acima do mercado. Em troca, parte da torcida não gosta, e uma lei nova pode parar o pagamento.', go: ['finance:patrocinios', 'Ver patrocínios'] },

  { id: 'socios', group: 'club', icon: 'id-card', color: '#12989a', short: 'Sócios e negócios', title: 'Sócios e negócios', lead: 'Dinheiro que entra toda semana, até quando o time joga fora.',
    points: [
      ['id-card', 'Sócio-torcedor', 'A base cresce com torcida, vitórias, bom humor e estádio. Mensalidade cara espanta, e quem sai demora a voltar.'],
      ['megaphone', 'Campanha', 'Traz sócios de uma vez, custa dinheiro e tem limite por temporada. Rende mais com o time em boa fase.'],
      ['map-pin', 'Fã-clubes', 'Nascem conforme a torcida cresce. Trazem sócios e reforçam a caravana nos jogos fora.'],
      ['store', 'Negócios', 'Bar, loja no centro, museu, shopping e hotel. Cada um depende do estádio, leva semanas de obra e tem manutenção.'],
    ],
    live: (ctx) => { const m = ctx.state.members && ask(ctx, 'membersInfo'); return m && ['id-card', `${m.count === 1 ? '1 sócio' : `${int(m.count)} sócios`} e ${moneyFull(m.weekly)} por semana. ${m.text}`]; },
    example: 'Antes de construir, tire a manutenção da renda prevista e divida o custo pelo que sobra: é em quantas semanas o negócio se paga.', go: ['finance:socios', 'Ver os sócios'] },

  { id: 'estadio', group: 'club', icon: 'stadium', color: '#2f78dc', short: 'Estádio', title: 'O que o estádio muda', lead: 'Mais lugares, mais placas e novos negócios. A manutenção cresce junto.', art: stadiumArt, artFirst: true,
    points: [
      ['lock-open', 'Exigência', 'Os maiores só saem do papel em divisões mais altas. A tela da obra mostra o que falta.'],
      ['users', 'Hora de ampliar', 'Amplie quando a casa enche. Arquibancada vazia custa manutenção e não rende.'],
    ],
    example: 'Clube que sobe de divisão com estádio pequeno deixa público do lado de fora. Junte caixa para a obra antes do acesso.', go: ['club:stadium', 'Ver o estádio'] },

  { id: 'base', group: 'club', icon: 'sprout', color: '#4c9a4f', short: 'Base e mercado', title: 'Base e mercado', lead: 'Elenco se monta de três jeitos: revelar, renovar e contratar.',
    points: [
      ['graduation-cap', 'Base', 'Garotos sobem no começo de cada temporada. Categorias de base melhores trazem mais jovens, com teto mais alto.'],
      ['trending-up', 'Evolução', 'Jovem com teto alto cresce com treino e minutos. Veterano perde força a cada temporada.'],
      ['arrow-left-right', 'Mercado', 'A lista muda a cada duas rodadas. Vender por conta própria paga menos que o valor do jogador; proposta de outro clube pode pagar mais.'],
      ['file-pen', 'Contratos', 'Acabou o prazo, o jogador sai de graça. Renovar cedo e com ele satisfeito custa menos.'],
    ],
    live: (ctx) => { const { min, max } = ctx.sim.squadLimits(ctx.state), n = ctx.state.squad.filter((p) => !p.temp).length; return ['users', `Seu elenco tem ${n} jogadores. O limite vai de ${min} a ${max}.`]; },
    example: 'Reforço melhor no papel pode render menos nas primeiras rodadas: ele ainda não conhece os companheiros.', go: ['market', 'Ver o mercado'] },

  { id: 'meta', group: 'club', icon: 'flag', color: '#3f7fc4', short: 'Meta da diretoria', title: 'Meta da diretoria', lead: 'Uma meta por temporada, do tamanho do seu elenco.',
    points: [
      ['flag', 'A meta', 'Sai da força do time diante da liga: subir, ficar entre os primeiros ou escapar da queda.'],
      ['landmark', 'Confiança', 'Sobe com vitória e com boa colocação. Cai quando o time fica atrás da meta.'],
      ['handshake', 'O que muda', 'Diretoria confiante atrai propostas melhores de patrocínio. Desconfiada, piores.'],
      ['heart', 'No fim da temporada', 'Meta cumprida anima diretoria e torcida. Meta perdida esfria as duas.'],
    ],
    live: (ctx) => { const o = ask(ctx, 'objectives'); return o && ['flag', `${o.text}. Hoje: ${o.position}º lugar, com confiança de ${Math.round(o.confidence)} em 100.`, o.confidence]; },
    example: 'Ninguém é demitido aqui. A meta perdida custa dinheiro e clima, e a temporada seguinte começa mais difícil.', go: ['league', 'Ver a tabela'] },

  { id: 'torcida', group: 'out', icon: 'drum', color: '#d4477e', short: 'Organizada e tribunal', title: 'Organizada e tribunal', lead: 'A organizada empurra o time em casa. Mal cuidada, vira problema.',
    points: [
      ['drum', 'Festa', 'Bateria, faixa e mosaico aumentam o público e a vantagem de jogar em casa.'],
      ['hand-coins', 'Apoio', 'Bancar ingresso, caravana e instrumentos custa por semana e melhora a relação.'],
      ['flame', 'Tensão', 'Sobe com derrotas seguidas, ingresso caro e torcida de mau humor. Alta demais, vira protesto e confusão. Reunião ajuda a baixar.'],
      ['shield', 'Proibir', 'Barrar o sinalizador ou a própria organizada reduz a multa, mas azeda a relação e esfria a festa.'],
      ['gavel', 'Tribunal', 'Briga, invasão e objeto no gramado viram processo: multa, setor interditado ou portões fechados, sem renda nem torcida. Depois da sentença, há uma rodada para recorrer.'],
    ],
    live: (ctx) => { const i = ask(ctx, 'supportersInfo'); return i && ['drum', `${i.name}. Relação: ${String(i.relationLabel || i.relation).toLowerCase()}. Tensão: ${String(i.heatLabel || i.heat).toLowerCase()}.`]; },
    example: 'Portões fechados em semana de folha pesada abrem um buraco no caixa. Com processo na fila, guarde dinheiro.', go: ['supporters', 'Ver a torcida', 'supportersInfo'] },

  { id: 'arbitragem', group: 'out', icon: 'rectangle-vertical', color: '#c98d12', short: 'Arbitragem', title: 'Arbitragem e vídeo', lead: 'O juiz erra para os dois lados. Vale conhecer o estilo dele antes do jogo.',
    points: [
      ['user-round', 'Estilo', 'O caseiro pende um pouco para o mandante, com o estádio cheio. O rigoroso marca mais pênalti e expulsa mais. O que deixa jogar marca menos. O confuso erra mais.'],
      ['monitor-play', 'Árbitro de vídeo', (ctx) => `Só existe nas duas divisões de cima: ${divisionName(ctx, ctx.sim.DIVISIONS.length - 2)} e ${divisionName(ctx, ctx.sim.DIVISIONS.length - 1)}. Com ele, menos erro fica de pé e o jogo para mais.`],
      ['clipboard-check', 'Depois do jogo', 'O relatório traz a nota do árbitro e os erros, contra e a favor.'],
      ['mic', 'Reclamar', 'Em público, agrada à torcida e arrisca multa e suspensão. Suspenso, você fica sem preleção e com menos trocas.'],
    ],
    example: 'Lance polêmico aparece em cerca de um jogo a cada três, e poucas vezes decide o placar. Não monte o time pensando no juiz.', go: ['match', 'Ver o próximo jogo', 'refereeReport'] },

  { id: 'mundo', group: 'out', icon: 'globe', color: '#7b5cd6', short: 'Mundo da bola', title: 'Mundo da bola', lead: 'Uma ou duas vezes por temporada, uma notícia muda as regras por um tempo.',
    points: [
      ['gavel', 'Leis', 'A casa de apostas pode ser proibida de patrocinar, a cerveja pode sair do estádio e o clássico pode ter torcida única.'],
      ['coins', 'Economia', 'Crise encolhe patrocínio e bilheteria, mas baixa salário e preço de jogador. Economia aquecida faz o contrário.'],
      ['tv', 'Futebol', 'Cota de TV renovada engorda o prêmio do fim da temporada. Calendário espremido cansa o elenco.'],
      ['building-2', 'Cidade', 'Obra na rua do estádio, greve de ônibus e festa mudam o público por algumas rodadas.'],
      ['hourglass', 'Prazo', 'Cada notícia mostra o efeito no clube e quanto tempo dura.'],
    ],
    live: (ctx) => { const w = ask(ctx, 'worldInfo'); return w && ['newspaper', w.active?.length ? `Em vigor agora: ${w.active.map((e) => e.title).join('; ')}.` : 'Nada em vigor agora. Semana normal no futebol.']; },
    example: 'Não dependa de uma marca só. Se uma lei derruba o setor dela, o buraco aparece no caixa.', go: ['world', 'Ver as notícias', 'worldInfo'] },

  { id: 'imprensa', group: 'out', icon: 'newspaper', color: '#5d7fa8', short: 'Imprensa', title: 'Imprensa', lead: 'O que sai no jornal mexe com torcida, diretoria e vestiário.',
    points: [
      ['gauge', 'Pressão', 'Sobe quando o resultado fica abaixo do esperado e com crise. A partir de 60, corrói a confiança da diretoria.'],
      ['flame', 'Badalação', 'Puxa público e propostas de patrocínio. Também faz jogador pedir mais.'],
      ['mic', 'Coletiva', 'Cada resposta ganha de um lado e paga do outro. Provocar anima a torcida e o adversário; reclamar do juiz pode virar processo.'],
      ['ear', 'Boato', 'Mexe com o jogador até você responder. Garantir que ele fica e vender em seguida queima o seu nome.'],
      ['tv', 'Transmissão', 'Paga cota e dá vitrine, com horário pior e menos gente no estádio.'],
      ['volume-x', 'Lei do silêncio', 'Protege o vestiário por umas semanas e azeda os veículos.'],
    ],
    live: (ctx) => { const p = ask(ctx, 'pressInfo'); return p && ['newspaper', `Pressão: ${Math.round(p.pressure)} (${String(p.pressureLabel).toLowerCase()}). Badalação: ${Math.round(p.hype)} (${String(p.hypeLabel).toLowerCase()}).`]; },
    example: 'Derrota em casa e pergunta atravessada? Resposta humilde baixa a pressão. A provocação fica para quando o time estiver ganhando.', go: ['press', 'Ver a imprensa', 'pressInfo'] },

  { id: 'rodada', group: 'pitch', icon: 'radio', color: '#0f8f8c', short: 'Rodada ao vivo', title: 'Rodada ao vivo', lead: 'Os outros jogos correm junto com o seu, e a tabela muda a cada gol.',
    points: [
      ['radio', 'Placares', 'Durante a partida, veja o minuto e o placar dos outros jogos da rodada.'],
      ['list-ordered', 'Tabela do momento', 'Mostra a sua colocação se tudo acabasse agora. Na reta final, ela diz se o empate serve.'],
      ['video', 'Câmera', 'O jogo corre visto de cima. A câmera fecha quando o ataque chega e desce ao gramado em bola parada e defesa decisiva. O botão Cenas, na partida, desliga as sequências.'],
      ['arrow-left-right', 'Trocas', 'São cinco por jogo, em qualquer momento. Pause antes de mexer: o relógio espera.'],
      ['coffee', 'Intervalo', 'Hora de trocar quem cansou, ajustar a tática e falar com o time.'],
      ['fast-forward', 'Velocidade', 'Acelere quando o jogo estiver resolvido e volte ao normal na hora do aperto.'],
    ],
    example: 'Faltam dez minutos e o empate já garante a vaga pela tabela do momento? Retranca e perna descansada no meio.', go: ['league', 'Ver a tabela'] },

  { id: 'salvar', group: 'device', icon: 'cloud-upload', color: '#2f86d6', short: 'Salvar e levar', title: 'Salvar e levar o jogo', lead: 'O jogo salva sozinho a cada decisão. Para mudar de aparelho, leve uma cópia.',
    points: [
      ['smartphone', 'Neste aparelho', 'O progresso fica guardado no navegador. Limpar os dados do navegador apaga o clube.'],
      ['arrow-up-from-line', 'Exportar', 'Em Ajustes, copia o jogo em forma de texto ou baixa um arquivo.'],
      ['arrow-down-to-line', 'Importar', 'No outro lugar, abra o jogo, toque em Importar progresso e cole o texto.'],
      ['triangle-alert', 'Atenção', 'A cópia é do momento. O que você jogar depois não entra nela, e importar substitui o clube que estiver no outro aparelho.'],
    ],
    example: 'Vai trocar de celular? Exporte, mande o texto para você mesmo e importe no aparelho novo antes de apagar o antigo.', go: ['settings:#progress-card', 'Abrir o progresso'] },

  { id: 'ajustes', group: 'device', icon: 'sliders-horizontal', color: '#7a5bea', short: 'Som e tela', title: 'Som e tela', lead: 'Deixe o jogo do jeito do seu aparelho e do seu ouvido.',
    points: [
      ['volume-2', 'Volumes', 'Torcida, efeitos, interface e música têm controle próprio.'],
      ['headphones', 'Onde você ouve', 'Escolha alto-falante ou fone: o som é ajustado para cada um.'],
      ['monitor-smartphone', 'Tela', 'No automático, ela se divide sozinha quando você abre, fecha ou gira o aparelho.'],
      ['laptop', 'Mesa', 'Aparelho meio dobrado: jogo na metade de cima e controles na de baixo.'],
    ],
    example: 'Jogando no ônibus? Fone, torcida mais baixa e narração desligada.', go: ['settings', 'Abrir os ajustes'] },

  { id: 'glossario', group: 'end', icon: 'book-a', color: '#8a6a3a', short: 'Glossário', title: 'Glossário', lead: 'As palavras que aparecem na tela.', terms: TERMS },
];
export const TOPIC_IDS = TOPICS.map((t) => t.id);
const GROUPS = [['pitch', 'No campo'], ['club', 'No clube'], ['out', 'Fora de campo'], ['device', 'No aparelho']];
/** Outros nomes que as telas podem usar. */
const ALIAS = {
  forca: 'vencer', escalacao: 'vencer', mentalidade: 'vencer', olheiro: 'tatica', entrosamento: 'grupo', moral: 'grupo', conversa: 'grupo', prelecao: 'grupo', capitao: 'grupo',
  cansaco: 'fisico', treino: 'fisico', cartoes: 'fisico', lesao: 'fisico', ingresso: 'dinheiro', caixa: 'dinheiro', credibilidade: 'patrocinio', clausulas: 'patrocinio',
  negocios: 'socios', obras: 'estadio', contrato: 'base', contratos: 'base', mercado: 'base', diretoria: 'meta', organizada: 'torcida', tribunal: 'torcida', juiz: 'arbitragem', video: 'arbitragem', eventos: 'mundo', coletiva: 'imprensa', boato: 'imprensa', pressao: 'imprensa', som: 'ajustes', tela: 'ajustes', progresso: 'salvar', substituicao: 'rodada',
};
const topicOf = (id) => TOPICS.find((t) => t.id === (ALIAS[id] || id)) || null;

// ---------- busca no manual ----------
export const plain = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Como o torcedor chama cada assunto. Raiz de palavra: 'cansa' pega cansado, cansaço e cansar. */
const SLANG = {
  semana: 'comec inici rodada semana temporada turno calendario perdido funciona fazer primeiro', vencer: 'ganh venc perd gol vitoria derrota mentalidade retranca cima forca mando empat',
  tatica: 'tatic esquema formacao posse contra ataque pressao marcacao linha ritmo olheiro adversario zaga estilo encaix', grupo: 'moral vestiario entros amig brig clima chatead insatisf conversa capitao bracadeira prelecao panelinha racha humor revolt',
  fisico: 'cansa cansad energia pern bagaco folego les machuc contund cartao cartoes amarel vermelh suspens pendurad treino treinar descans poup ritmo academia', rodada: 'troca trocar substitu banco reserva intervalo placar ao vivo velocidade pausa outros jogos',
  dinheiro: 'dinheiro grana caixa dever divida vermelho falid quebr folha salario conta ingresso preco bilheteria renda lucro prejuizo gast', patrocinio: 'patrocin marca camisa master contrato clausula multa rescis placa proposta credibilidade exclusiv aposta bet',
  socios: 'socio mensalidade campanha fa clube negocio bar loja museu shopping hotel carteirinha', estadio: 'estadio arquibancada obra constru ampli lugar lotacao capacidade reforma arena predio', base: 'base garoto promessa joia jovem contrat vend mercado reforco renov comprar jogador elenco teto evolu craque aposent',
  meta: 'meta diretoria confianca demit objetivo cobranca presidente emprego', torcida: 'organizada torcida bateria sinalizador protesto brig confusao tribunal punicao portoes multa julgamento recurso caravana setor', arbitragem: 'juiz arbitr var video roub penalti anulad impediment apito',
  mundo: 'lei crise economia noticia mundo greve tv cota proib regra evento politic', imprensa: 'imprensa jornal coletiva entrevista reporter manchete boato radio tv pressao badalacao transmissao silencio microfone', salvar: 'salv progresso export import celular aparelho backup nuvem perder transfer outro',
  ajustes: 'som volume mudo musica narracao tela dobr fone ajuste config vibra', glossario: 'significa palavra glossario termo quer dizer',
};
const STOP = new Set('a o e de do da dos das um uma que eu como por para pra com no na nos nas meu minha ao os as se em qual quais quem quando tem ter faz isso esse essa esta este mais meus time clube jogo ja ou vou devo posso ser foi sao'.split(' '));
/** Assuntos que casam com a pergunta, do melhor para o pior: [{ id, title, score, points }], com os pontos já ordenados. */
export function findTopics(ctx, query, max = 3) {
  const terms = plain(query).split(' ').filter((w) => w.length > 1 && !STOP.has(w));
  if (!terms.length) return [];
  const stem = (w) => (w.length > 5 ? w.slice(0, 5) : w), hit = (text, w) => (' ' + text).includes(' ' + stem(w));
  return TOPICS.map((t) => {
    const slang = (SLANG[t.id] || '').split(' ');
    let score = 0;
    for (const w of terms) {
      if (slang.some((x) => (x.length > 3 ? w.startsWith(x) || (w.length > 3 && x.startsWith(w)) : x === w))) score += 3;
      if (hit(plain(t.title + ' ' + t.short), w)) score += 3;
    }
    const pts = (t.points || TERMS.map(([ic, , name, text]) => [ic, name, text])).map(([, name, text]) => { const body = typeof text === 'function' ? (ctx?.state ? safe(() => text(ctx)) || '' : '') : text; return { name, text: body, score: terms.reduce((n, w) => n + (hit(plain(name), w) ? 4 : 0) + (hit(plain(body), w) ? 1 : 0), 0) }; });
    score += Math.max(0, ...pts.map((p) => p.score)) * (t.terms ? 0.8 : 1);
    return { id: t.id, title: t.title, lead: t.lead, score, points: pts.sort((a, b) => b.score - a.score) };
  }).filter((t) => t.score > 0).sort((a, b) => b.score - a.score).slice(0, max);
}
/** Um assunto inteiro em texto corrido, para a IA e para o leitor. */
export function topicText(ctx, id) {
  const t = topicOf(id);
  if (!t) return null;
  const say = (x) => (typeof x === 'function' ? safe(() => x(ctx)) || '' : x || ''), live = t.live && ctx?.state && safe(() => t.live(ctx));
  return [`${t.title}. ${t.lead}`, ...(t.points || []).map(([, n, x]) => `${n}: ${say(x)}`), ...(t.terms || []).map(([, , n, x]) => `${n}: ${x}`), live && `Agora: ${live[1]}`, t.example && `Exemplo: ${say(t.example)}`].filter(Boolean).join('\n');
}
export const topicTitle = (id) => topicOf(id)?.title || '';

let book = null;            // folha do manual, se aberta
/** Abre o manual no índice ou direto num assunto. Sem estado de jogo (tela de título), mostra só o texto. */
export function openManual(ctx, topico) {
  if (book) { book.show(topicOf(topico)); return book.sheet; }
  const back = h('button', { type: 'button', class: 'btn btn--icon gd-back', 'aria-label': 'Voltar ao índice', onClick: () => show(null) }, icon('arrow-left', 20));
  const sheet = openSheet({ title: 'Manual do treinador', content: null, onClose: () => { book = null; } });
  const title = sheet.el.querySelector('.sheet__title');
  title.before(back);
  sheet.el.classList.add('gd-book');
  function show(topic) {
    title.textContent = topic ? topic.title : 'Manual do treinador';
    back.hidden = !topic;
    sheet.setContent(topic ? topicPage(ctx, topic, show) : indexPage(show, ctx));
    sheet.body.scrollTop = 0;
    if (topic) sheet.el.dataset.topic = topic.id; else delete sheet.el.dataset.topic;
  }
  book = { sheet, show, close: () => sheet.close() };
  show(topicOf(topico));
  return sheet;
}

function indexPage(show, ctx) {
  const item = (t, wide) => h('button', { type: 'button', class: ['gd-item', wide && 'gd-item--wide'], style: { '--tile': t.color }, dataset: { topic: t.id }, onClick: () => show(t) },
    tile(t.icon, t.color), h('span', null, h('strong', null, t.short), wide && h('span', null, t.lead)), wide && icon('chevron-right', 18));
  const by = (g) => TOPICS.filter((t) => t.group === g);
  const tours = tutor && ctx.go && ctx.state && h('button', { type: 'button', class: 'gd-item gd-item--wide', id: 'manual-tours', style: { '--tile': '#d9652b' }, onClick: () => tutor.openTrails(ctx) },
    tile('graduation-cap', '#d9652b'), h('span', null, h('strong', null, 'Aprender jogando'), h('span', null, `${COACH.nick} aponta na tela, passo a passo`)), icon('chevron-right', 18));
  return h('div', { class: 'gd-index' }, tours, by('start').map((t) => item(t, true)),
    GROUPS.map(([g, label]) => h('section', null, h('h3', { class: 'section-title' }, label), h('div', { class: 'gd-grid' }, by(g).map((t) => item(t))))),
    by('end').map((t) => item(t, true)));
}

function topicPage(ctx, t, show) {
  const inGame = !!(ctx && ctx.state && ctx.state.club);
  const say = (x) => (typeof x === 'function' ? (inGame ? safe(() => x(ctx)) : null) : x);
  const n = TOPICS.indexOf(t), next = TOPICS[(n + 1) % TOPICS.length];
  const live = inGame && t.live && safe(() => t.live(ctx)), art = t.art && (inGame || t.art === clashArt) ? safe(() => t.art(ctx)) : null, example = say(t.example);
  const go = t.go && inGame && ctx.go && !ctx.state.match && (!t.go[2] || has(ctx, t.go[2])) && t.go;
  const hero = h('div', { class: 'gd-hero', style: { '--tile': t.color } }, tile(t.icon, t.color, 'tile--lg'), h('p', null, t.lead), h('span', { class: 'gd-hero__bg', 'aria-hidden': 'true' }, icon(t.icon, 104)));
  const foot = h('div', { class: 'gd-foot' }, go && h('button', { type: 'button', class: 'btn btn--sm btn--primary', dataset: { act: 'manual-go' }, onClick: () => goTo(ctx, go[0]) }, go[1]),
    h('button', { type: 'button', class: 'btn btn--sm', dataset: { act: 'manual-next' }, onClick: () => show(next) }, h('span', null, next.short), icon('arrow-right', 17)));
  if (t.terms) {
    return h('div', { class: 'stack' }, hero, h('dl', { class: 'card gd-terms' }, t.terms.map(([ic, color, name, text]) => h('div', null, tile(ic, color, 'tile--sm'), h('div', null, h('dt', null, name), h('dd', null, text))))), foot);
  }
  const points = h('ul', { class: 'card gd-points' }, t.points.map(([ic, name, text]) => [ic, name, gesture(say(text))]).filter((p) => p[2]).map(([ic, name, text]) => h('li', null, h('i', { style: { '--tile': t.color } }, icon(ic, 17)), h('p', null, h('strong', null, name + '. '), text))));
  if (art) art.classList.add('gd-art');
  // no painel estreito as duas pilhas viram uma só, e o desenho pode vir antes do texto; no largo ele fica ao lado
  return h('div', { class: ['stack gd-topic', t.artFirst && 'gd-topic--art'] }, duo([hero, points],
  [art,
    live && h('div', { class: 'card gd-live' }, h('span', { class: 'stat__label' }, icon(live[0], 14), 'No seu clube'), h('p', null, live[1]), live[2] != null && meter(live[2])),
    example && h('div', { class: 'gd-example' }, icon('lightbulb', 19), h('div', null, h('strong', null, 'Na prática'), h('p', null, example)))]), foot);
}

// ==================== ajuda no lugar ====================
/** Interrogação pequena para o cabeçalho de um cartão. Abre o manual no assunto certo. */
export function helpDot(ctx, topico) {
  const t = topicOf(topico);
  return h('button', { type: 'button', class: 'gd-help', 'aria-label': t ? `Ajuda: ${t.title}` : 'Abrir o manual', dataset: { help: t ? t.id : '' }, onClick: (e) => { e.stopPropagation(); openManual(ctx, topico); } }, icon('circle-help', 18));
}

// ==================== ajustes ====================
/** Cartão para Ajustes: manual, dicas ligadas ou não e a volta dos primeiros passos. */
export function guideSettings(ctx) {
  return safe(() => {
    const sw = h('button', { id: 'set-tips', class: 'switch', type: 'button', role: 'switch', 'aria-label': 'Dicas do auxiliar', 'aria-checked': String(prefs.tips), onClick: () => {
      prefs.tips = !prefs.tips;
      remember();
      sw.setAttribute('aria-checked', String(prefs.tips));
    } }, h('i'));
    const again = ctx.state.season.number === 1 && notes(ctx).steps === 'off' && stepList(ctx).some((x) => !x.done);
    const steps = again && h('button', { class: 'row row--tap', type: 'button', id: 'set-steps', onClick: () => {
      notes(ctx).steps = 'on';
      remember();
      steps.remove();
      toast('Os primeiros passos voltaram para o Clube.', 'good');
    } }, tile('list-checks', '#2f78dc'), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Rever os primeiros passos'), h('span', { class: 'row__sub' }, 'Volta com o que ainda falta fazer')), h('span', { class: 'row__end' }, icon('undo-2', 18)));
    return h('div', { class: 'card card--flush' },
      h('button', { class: 'row row--tap', type: 'button', id: 'set-manual', onClick: () => openManual(ctx) }, tile('book-open', '#d79a1e'),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Manual do treinador'), h('span', { class: 'row__sub' }, 'Como o jogo funciona, assunto por assunto')), h('span', { class: 'row__end' }, icon('chevron-right', 18))),
      h('div', { class: 'row' }, tile('lightbulb', '#e0662f'), h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Dicas do auxiliar'), h('span', { class: 'row__sub' }, 'Avisos curtos quando o clube precisa')), h('span', { class: 'row__end' }, sw)),
      tutor && h('button', { class: 'row row--tap', type: 'button', id: 'set-tours', onClick: () => tutor.openTrails(ctx) }, tile('graduation-cap', '#d9652b'),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Aprender jogando'), h('span', { class: 'row__sub' }, 'Tutoriais que apontam na tela')), h('span', { class: 'row__end' }, icon('chevron-right', 18))),
      steps);
  });
}
/** Só para a bancada: apaga as anotações deste aparelho. */
export function resetGuide() { prefs.tips = true; prefs.told = false; prefs.games = {}; drawn = null; allSteps = false; remember(); }
