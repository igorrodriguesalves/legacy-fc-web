// Jogo: pré-jogo, partida ao vivo, relatório da rodada e fim de temporada.
import { h, icon, duo, money, moneyFull, signed, openSheet, toast, ovrBadge, posBadge, formDots, clubBadge, emptyState, weekLines } from '../kit.js';
import { onLayout, view as layout } from '../layout.js';
import { save } from '../../save.js';
import { audio } from '../../audio/index.js';
import { tipFor, markSeen, coachFace } from './guide.js';
import { assistantGate, assistantWarns } from './tutor.js';
import { clubName, mentalityControl, issuesCard, communityCard, blockers, nickOf, years, SECTORS, openSquadTab, potentialPill, scrollerOf, redraw } from './squad.js';
import * as world from './world.js';
import { conferenceCard, matchPressCard, tvOfferCard } from './press.js';
import { openSwap, advice, adviceCard, tiredChips, subsText } from './swap.js';
import { createSolo } from './solo.js';
import { createScorebug } from './scorebug.js';
import { chantRibbon } from './chant.js';
import { roundup } from './roundup.js';
import { face, rivalFace } from '../portrait.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RESULT = { W: ['Vitória', 'win'], D: ['Empate', 'draw'], L: ['Derrota', 'loss'] };
const HIGHLIGHTS = new Set(['goal', 'save', 'miss', 'red', 'injury', 'foul', 'yellow', 'kickoff', 'incident']);
const EVENT_ICON = {
  kickoff: 'play', goal: 'goal', save: 'hand', miss: 'move-up-right', foul: 'octagon-alert', yellow: 'card', red: 'card',
  injury: 'cross', halftime: 'coffee', fulltime: 'flag', sub: 'arrow-left-right', added: 'timer',
};
const CAPTION = { foul: 'Falta', yellow: 'Falta dura', red: 'Falta dura', injury: 'Jogador caído', kickoff: 'Bola rolando' };
const MS_PER_MINUTE = 130;      // em 1×
let speed = 1;                  // vale de uma partida para a outra
let camera = 'tv';              // 'tv' | 'tatica', idem
let replays = true;             // idem
let scenes = true;              // cenas de corte, idem

const winnerOf = (score) => (score[0] > score[1] ? 'home' : score[1] > score[0] ? 'away' : null);
/** Sons indispensáveis de cada lance, para quando a cena não os emite. */
const ESSENTIAL = {
  kickoff: () => [{ type: 'whistle', kind: 'start' }],
  goal: (e) => [{ type: 'net' }, { type: 'goal', side: e.side }],
  save: (e) => [{ type: 'save' }, { type: 'near', side: e.side, kind: 'save' }],
  miss: (e) => [{ type: 'near', side: e.side, kind: /post/.test(e.kind) ? 'post' : 'miss' }],
  foul: (e) => [{ type: 'whistle', kind: 'foul' }, { type: 'foul', side: e.side }],
  yellow: (e) => [{ type: 'whistle', kind: 'foul' }, { type: 'card', side: e.side, color: 'yellow' }],
  red: (e) => [{ type: 'whistle', kind: 'foul' }, { type: 'card', side: e.side, color: 'red' }],
  injury: () => [{ type: 'whistle', kind: 'foul' }],
  halftime: () => [{ type: 'whistle', kind: 'half' }, { type: 'halftime' }],
  added: (e) => [{ type: 'added', minutes: e.added || 0 }],
  sub: (e) => [{ type: 'sub', auto: !!e.auto }],            // troca (a do auxiliar vem com auto: true): toque próprio no áudio
  fulltime: (e) => [{ type: 'whistle', kind: 'end' }, { type: 'fulltime', winner: winnerOf(e.score) }],
};
const BREAKS = new Set(['halftime', 'fulltime']);
const SPOKEN = new Set(['goal', 'red', 'halftime', 'fulltime']);

const clockText = (min, half) => {
  const cap = half === 1 ? 45 : 90;
  return min > cap ? `${cap}+${min - cap}'` : `${min}'`;
};
const resultFor = (score, isHome) => {
  const d = isHome ? score[0] - score[1] : score[1] - score[0];
  return d > 0 ? 'W' : d < 0 ? 'L' : 'D';
};
const scoreNode = (score, cls) => h('span', { class: ['score num', cls], 'aria-label': `${score[0]} a ${score[1]}` }, h('b', null, score[0]), h('i', null, '×'), h('b', null, score[1]));
const btn = (label, ic, cls, onClick, act) => h('button', { type: 'button', class: 'btn ' + (cls || ''), onClick, dataset: act ? { act } : {} }, ic && icon(ic, 19), label);

/** Barras espelhadas: mandante à esquerda, visitante à direita. */
function duel(rows, mySide) {
  return h('div', { class: 'duel' }, rows.map(([label, a, b, suffix = '']) => {
    const max = Math.max(a + b, 1);
    return h('div', { class: 'duel__row' },
      h('strong', { class: 'num' }, a + suffix),
      h('span', { class: ['duel__bar duel__bar--l', mySide === 0 && 'is-me'] }, h('i', { style: { width: (a / max) * 100 + '%' } })),
      h('span', { class: 'duel__label' }, label),
      h('span', { class: ['duel__bar', mySide === 1 && 'is-me'] }, h('i', { style: { width: (b / max) * 100 + '%' } })),
      h('strong', { class: 'num' }, b + suffix));
  }));
}
const statRows = (s) => [
  ['Finalizações', s.shots[0], s.shots[1]],
  ['No gol', s.onTarget[0], s.onTarget[1]],
  ['Posse', Math.round(s.possession[0]), 100 - Math.round(s.possession[0]), '%'],
];

function scorers(events, side) {
  const by = new Map();
  for (const e of events) if (e.type === 'goal' && e.side === side) by.set(e.playerName, [...(by.get(e.playerName) || []), e.minute + "'"]);
  return [...by].map(([name, mins]) => h('span', null, `${name || 'Gol'} ${mins.join(', ')}`));
}
function scorersBlock(events) {
  if (!events.some((e) => e.type === 'goal')) return null;
  return h('div', { class: 'scorers' }, h('div', null, scorers(events, 'home')), icon('goal', 17), h('div', null, scorers(events, 'away')));
}

/** Confronto com escudos grandes. middle: placar ou "x". */
function faceoff(home, away, middle, under = []) {
  const side = (t, extra) => h('div', { class: 'face__t' }, clubBadge(t, 60), h('strong', null, clubName(t)), extra);
  return h('div', { class: 'face' }, side(home, under[0]), h('div', { class: 'face__m' }, middle), side(away, under[1]));
}

/** Selo discreto com o horário e o tempo do jogo (sim.matchSky ou report.sky): "Quarta, 21h45 · chuva forte". */
const skyLine = (q) => q?.label && h('span', { class: 'hero__a muted skyline', title: q.hint || null }, icon(q.icon, 15), q.label);

const INCOME = { tickets: ['ticket', 'Bilheteria'], sponsor: ['handshake', 'Patrocínio'], members: ['id-card', 'Sócios'], ventures: ['building-2', 'Negócios'], store: ['store', 'Loja'], prize: ['award', 'Prêmios'], tv: ['tv', 'Cota de TV'], sales: ['tag', 'Venda de jogadores'], extras: ['sparkles', 'Receitas avulsas'] };
const EXPENSE = { wages: ['users', 'Salários'], upkeep: ['wrench', 'Manutenção'], construction: ['hammer', 'Obras'], signings: ['user-plus', 'Contratações'], fines: ['gavel', 'Multas'], misc: ['receipt', 'Despesas avulsas'] };

export default {
  id: 'match', label: 'Jogo', icon: 'circle-play', panel: 'half',
  mount(root, ctx) {
    const { sim } = ctx;
    const box = h('div', { class: 'scr stack' });
    root.append(box);

    let alive = true;
    let view = 'idle';          // 'idle' | 'live' | 'report'
    let live = null;            // o que a partida ao vivo mostra (atrás da simulação até o lance terminar)

    // Relatório do adversário e preleção vêm de outro módulo; sem ele, a tela segue igual.
    let gestao = null;
    import('./gestao.js').then((m) => { gestao = m; if (alive && view === 'idle') update(); }).catch(() => {});
    const extra = (name, ...args) => { try { return gestao?.[name]?.(ctx, ...args) || null; } catch (err) { console.error(err); return null; } };

    /** Peça do mundo vivo (world.js): se falhar, só ela some. */
    const vivid = (name, ...args) => { try { return world[name](ctx, ...args) || null; } catch (err) { console.error(err); return null; } };
    let strip = null;           // faixa da rodada ao vivo
    let solo = null;            // só o jogo: painel recolhido durante a partida (solo.js)
    let offChant = null;        // letra do canto (chant.js)
    const tableNow = () => { try { return sim.leagueTable(ctx.state); } catch { return null; } };      // a tabela de antes de fechar a rodada, para ela andar no relatório
    let bug = null;             // placar que entra no lance e some (scorebug.js)
    const kickBug = () => { let sky = null; try { sky = sim.matchSky?.(ctx.state) || null; } catch { sky = null; } bug?.start(live.half, { sky }); };

    const team = (id) => sim.teamById(ctx.state, id);
    const show = (...nodes) => { box.replaceChildren(...nodes.flat().filter(Boolean)); };
    const toTop = () => { const sc = scrollerOf(root); if (sc) sc.scrollTop = 0; };

    // ---------- fora da partida ----------
    function idle() {
      const { state } = ctx;
      if (state.match) return resumeCard(state.match);
      if (state.season.over) return seasonEnd(state.season.summary);
      return preMatch();
    }

    function resumeCard(m) {
      return [h('div', { class: 'card card--tint stack' },
        h('div', { class: 'headline' }, h('strong', null, 'Partida em andamento'), h('span', { class: 'pill' }, icon('timer', 13), m.finished ? 'Encerrada' : clockText(m.minute, m.half))),
        faceoff(team(m.homeId), team(m.awayId), scoreNode(m.score)),
        btn(m.finished ? 'Ver o resultado' : 'Voltar para o jogo', 'play', 'btn--primary btn--block', () => { audio.unlock(); enterLive(true); }, 'resume'))];
    }

    function preMatch() {
      const { state } = ctx;
      const fx = sim.nextFixture(state);
      if (!fx) return [emptyState('calendar-x', 'Nenhum jogo marcado', 'A próxima rodada aparece aqui.')];
      const home = team(fx.homeId), away = team(fx.awayId);
      const table = sim.leagueTable(state);
      const under = (t) => h('div', { class: 'face__u' },
        h('span', { class: 'muted' }, `${table.find((r) => r.teamId === t.id).pos}º lugar`),
        state.season.round > 0 && formDots(sim.recentForm(state, t.id)));
      const a = sim.teamStrength(state, home.id), b = sim.teamStrength(state, away.id);
      const issues = blockers(ctx);
      const cap = fx.isHome && sim.stadiumCapacity(state);
      const toSquad = () => { openSquadTab('lineup'); ctx.go('squad'); };
      let sky = null; try { sky = sim.matchSky?.(state) || null; } catch { sky = null; }      // horário e tempo do jogo (docs/CLIMA.md)
      const scout = markSeen(ctx, 'scout', extra('scoutCard'));
      return [duo([
        h('div', { class: 'card card--tint stack prematch' },
          h('div', { class: 'headline' }, h('strong', null, `Rodada ${state.season.round + 1}`),
            h('span', { class: 'pill' }, icon(fx.isHome ? 'house' : 'bus', 13), fx.isHome ? 'Em casa' : 'Fora de casa')),
          skyLine(sky),
          faceoff(home, away, h('span', { class: 'face__x' }, h('small', { class: 'face__k' }, `Rodada ${state.season.round + 1}`), '×', h('small', { class: 'face__k' }, fx.isHome ? 'Em casa' : 'Fora', sky && [' · ', icon(sky.icon, 12), ' ', sky.kickoff.label.split(', ')[1]])), [under(home), under(away)])),
        issues.length > 0 && issuesCard(ctx, issues, btn('Escalar', null, 'btn--sm', toSquad, 'fix')), communityCard(ctx),
        h('div', { class: ['playbar', issues.length > 0 && 'playbar--off'] },
          h('button', { type: 'button', class: 'btn btn--primary', dataset: { act: 'play' }, disabled: issues.length > 0, onClick: kickoff }, icon('play', 20), 'Jogar'),
          h('button', { type: 'button', class: 'btn', dataset: { act: 'sim' }, disabled: issues.length > 0, onClick: quick }, icon('fast-forward', 19), 'Simular')),
        vivid('stakesCard'),
        tipFor(ctx, 'match'), tvOfferCard(ctx), conferenceCard(ctx),
        vivid('refereeCard'), !layout.desk && scout,
      ], [
        extra('teamTalkCard', 'pre'),
        h('div', { class: 'card stack' },
          h('div', { class: 'headline' }, h('strong', null, 'Força por setor'), h('span', { class: 'cluster' }, ovrBadge(a.ovr), h('span', { class: 'muted' }, '×'), ovrBadge(b.ovr))),
          duel(SECTORS.map(([k, label]) => [label, Math.round(a[k]), Math.round(b[k])]), fx.isHome ? 0 : 1)),
        fx.isHome && h('div', { class: 'card grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('users', 14), 'Lotação'), h('strong', { class: 'stat__value' }, cap.toLocaleString('pt-BR'))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('ticket', 14), 'Ingresso'), h('strong', { class: 'stat__value' }, moneyFull(state.club.ticketPrice)))),
        h('div', { class: 'card stack' }, h('strong', null, 'Mentalidade'), mentalityControl(ctx)),
        layout.desk && scout,
      ])];
    }

    /** Decisão na mesa vem antes da bola: começar o jogo com ela pendente a deixaria sem resposta possível. */
    function undecided() {
      if (!ctx.state.pendingEvent) return false;
      toast('Responda primeiro a decisão que está na mesa.', 'warn');
      ctx.askPending?.();
      return true;
    }
    async function kickoff() {
      audio.unlock();
      if (undecided() || !await assistantGate(ctx, { kind: 'play' }) || !alive || view !== 'idle') return;
      const r = sim.startMatch(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      enterLive(false);
    }

    let rolling = false;
    async function quick(e) {
      if (rolling) return;
      audio.unlock();
      const b = e?.currentTarget;      // antes de esperar: depois o evento já não diz qual botão foi
      if (undecided() || !await assistantGate(ctx, { kind: 'play' }) || rolling || !alive || view !== 'idle') return;
      rolling = true;
      if (b) { b.setAttribute('aria-busy', 'true'); b.lastChild.textContent = 'Jogando…'; }
      const st = sim.matchStakes(ctx.state);
      await audio.roll?.(!!(st?.derby || st?.decisive));      // rufo inteiro só em clássico, título, acesso ou queda; sem som, segue na hora
      rolling = false;
      if (!alive || view !== 'idle') return;
      const was = tableNow(), r = sim.quickSim(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); update(); return; }
      openReport(r.report, was);
    }

    // ---------- ao vivo ----------
    function enterLive(resume) {
      const m = ctx.state.match;
      const seen = resume ? m.events : [];
      const last = seen[seen.length - 1];
      live = {
        phase: m.finished ? 'end' : last && last.type === 'halftime' ? 'half' : 'play',
        added: (seen.find((e) => e.type === 'added') || {}).added || 0,      // placa dos acréscimos
        tip: null, hush: new Set(),          // sugestão do auxiliar à vista e as que o jogador dispensou
        paused: false, sheets: 0, open: new Set(), busy: false, cut: null, staging: 0, pending: null,
        score: [...(last ? last.score : [0, 0])], minute: resume ? m.minute : 0, half: m.half,
        homeId: m.homeId, awayId: m.awayId, isHome: m.isHome,
      };
      view = 'live';
      ctx.setImmersive(true);
      ctx.commit();                       // a cena precisa receber state.match antes de mudar de modo
      ctx.scene.setMode('match');
      startSound(m);
      ctx.setPanel('half');
      buildBoard();
      buildLive();
      solo?.destroy();
      solo = createSolo(ctx, () => live?.controls, () => bug?.toggle());
      seen.forEach(addFeed);
      paint();
      toTop();
      if (live.phase === 'end') showEnd();
      else if (live.phase === 'half') halftimeSheet();
      else if (resume) bug?.start(live.half, { back: true });
      loop();
    }

    // ---------- som e transmissão ----------
    let heard = new Set();      // tipos de cue que a cena emitiu desde o começo do lance atual
    let before;                 // ouvinte que a cena tinha antes da partida (o do shell)
    const { scene } = ctx;
    function startSound(m) {
      audio.enterMatch({ isHome: m.isHome, attendance: m.attendance, capacity: m.capacity, stadiumLevel: m.venueLevel ?? ctx.state.buildings.stadium.level });
      audio.setPace(speed);
      if (before === undefined) before = scene.onCue || null;
      scene.onCue = (cue) => {
        if (!cue) return;
        heard.add(cue.type);
        audio.cue(cue);
        if (cue.type === 'cutscene') cinema(cue);
        else if (cue.type === 'wipe') wipe();
        else if (cue.type === 'whistle' && cue.kind === 'start' && live?.pending?.type === 'kickoff') kickBug();
        else if (cue.type === 'goal' && live?.pending?.type === 'goal') { if (bug?.picky) caption(''); countGoal(live.pending); }   // o placar muda quando a bola entra, não depois da festa
      };
      if (scene.match) { scene.match.scenes = scenes; scene.match.setPaused?.(false); }
      ctx.scene.setMatchPace?.(speed);
      ctx.scene.setMatchCamera?.(camera);
      ctx.scene.setReplays?.(replays);
    }
    function stopSound() {
      if (before !== undefined) { scene.onCue = before; before = undefined; }
      scene.match?.setPaused?.(false);
      endCinema();
      strip?.destroy();
      strip = null;
      solo?.destroy();
      solo = null;
      bug?.destroy();
      bug = null;
      offChant?.();
      offChant = null;
      audio.leaveMatch();
    }
    /** Completa o som de um lance que a cena não sonorizou. */
    function fillSound(ev) {
      const list = ESSENTIAL[ev.type] ? ESSENTIAL[ev.type](ev) : [];
      const main = list[list.length - 1];
      if (main && !heard.has(main.type)) list.filter((c) => !heard.has(c.type)).forEach((c) => audio.cue(c));
      if (SPOKEN.has(ev.type)) audio.narrate(ev.text);
    }

    // ---------- cenas de corte ----------
    let cine = null;
    /** Tarjas, legenda e o toque que pula. O painel recolhe e o placar fica. */
    function cinema(cue) {
      if (!live) return;
      if (!cue.on) { live.cut = null; endCinema(); return; }
      endCinema(true);
      live.cut = cue.name;
      const { title = '', text = '' } = cue.caption || {};
      cine = h('button', { type: 'button', class: 'cine cine--' + cue.name, 'aria-label': [title, text, 'Toque para pular'].filter(Boolean).join('. '), onClick: () => scene.skipCutscene?.() },
        h('i', { class: 'cine__bar cine__bar--t' }), h('i', { class: 'cine__bar cine__bar--b' }),
        title && h('span', { class: 'cine__cap glass glass--strong' }, h('strong', null, title), text && h('span', null, text)),
        h('span', { class: 'cine__skip' }, 'Toque para pular', icon('skip-forward', 14)));
      const frame = ctx.topSlot.parentElement || document.body;
      frame.append(cine);
      frame.classList.add('is-cut');
      ctx.setPanel('peek');
    }
    function endCinema(again = false) {
      if (!cine) return;
      const old = cine;
      cine = null;
      old.classList.add('is-out');
      setTimeout(() => old.remove(), 320);
      if (again) return;
      old.parentElement?.classList.remove('is-cut');
      if (view === 'live') ctx.setPanel('half');
    }
    /** Cortina nas cores do clube na entrada e na saída do replay. */
    function wipe() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !live) return;
      const w = h('div', { class: 'wipe', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
      (ctx.topSlot.parentElement || document.body).append(w);
      setTimeout(() => w.remove(), 900);
    }
    /** Pausa e folha aberta param também o campo e as cenas. */
    const freeze = () => scene.match?.setPaused?.(!!live && live.phase !== 'end' && (live.paused || live.sheets > 0));
    /** Espera a cena terminar; tempo em pausa não conta para o limite. Devolve false se a tela saiu. */
    async function staged(promise, me, ms) {
      let done = false, left = ms;
      Promise.resolve(promise).catch(() => {}).then(() => { done = true; });
      while (!done && left > 0 && alive && live === me) { await sleep(60); if (!me.paused && !me.sheets && !document.hidden) left -= 60; }
      if (!done && me.cut && live === me) { scene.skipCutscene?.(); me.cut = null; endCinema(); }
      return alive && live === me;
    }
    const wantScenes = () => scenes && speed < 4 && !!scene.playCutscene;
    function countGoal(ev) {
      if (live.pending === ev) live.pending = null;
      live.score = [...ev.score];
      const { root: board } = live.board;
      board.classList.remove('is-goal');
      void board.offsetWidth;            // reinicia a animação do placar
      board.classList.add('is-goal');
      paint();
      bug?.goal(ev);
    }
    /** Título ou acesso garantido só com o que já se sabe: última rodada e ninguém mais alcança a vaga. */
    function party(m) {
      try {
        const { season } = ctx.state;
        if (season.round !== season.totalRounds - 1) return false;
        const pts = { W: 3, D: 1, L: 0 }[resultFor(m.score, m.isHome)], table = sim.leagueTable(ctx.state);
        const mine = m.isHome ? m.homeId : m.awayId, foe = m.isHome ? m.awayId : m.homeId, me = table.find((r) => r.teamId === mine);
        const over = table.filter((r) => r.teamId !== mine && r.pts + (r.teamId === foe ? (pts === 1 ? 1 : pts ? 0 : 3) : 3) >= me.pts + pts).length;
        return over < Math.max(1, sim.DIVISIONS[season.division].promote || 0);
      } catch { return false; }
    }

    /** Selo do horário e do tempo no placar: ícone e hora do jogo; o texto inteiro fica na dica e no leitor de tela. Muda se o tempo virar. */
    function paintSky(e) { let q = null; try { q = sim.matchSky?.(ctx.state) || null; } catch { q = null; } const key = q ? q.icon + q.label : ''; if (e.skyKey === key) return; e.skyKey = key; e.sky.replaceChildren(...(q ? [icon(q.icon, 13), q.kickoff.label.split(', ')[1] || ''] : [])); e.sky.hidden = !q; if (q) { e.sky.title = q.label; e.sky.setAttribute('aria-label', q.label); } }
    function buildBoard() {
      const a = team(live.homeId), b = team(live.awayId);
      const e = live.board = {
        a: h('b'), b: h('b'), clock: h('strong', { class: 'num' }), half: h('span'), add: h('b', { class: 'board__add num', hidden: true }), sky: h('span', { class: 'board__sky' }), bar: h('i'),
        caption: h('div', { class: 'board__cap', 'aria-live': 'polite' }),
      };
      strip?.destroy();
      strip = vivid('roundStrip', { open: liveSheet, picky: () => !!bug?.picky, onNews: () => bug?.news(), onPlace: (p) => bug?.place(p) });
      e.root = h('div', { class: 'board' },
        h('div', { class: 'board__main glass glass--strong' },
          h('span', { class: 'board__t' }, clubBadge(a, 34), h('strong', null, a.short)),
          h('span', { class: 'board__c' },
            h('span', { class: 'score score--big num' }, e.a, h('i', null, '×'), e.b),
            h('span', { class: 'board__clock' }, e.clock, e.half, e.add, e.sky)),
          h('span', { class: 'board__t board__t--r' }, h('strong', null, b.short), clubBadge(b, 34)),
          h('span', { class: 'board__bar' }, e.bar)),
        strip?.el, e.caption);
      ctx.topSlot.replaceChildren(e.root);
      bug?.destroy();
      bug = createScorebug(ctx, { root: e.root, home: a, away: b, isHome: live.isHome, round: strip, pace: () => speed, openRound: () => strip?.open() });
      offChant?.();
      offChant = chantRibbon(e.root, { home: a.colors.primary, away: b.colors.primary });
    }

    function buildLive() {
      live.controls = h('div', { class: 'stack live__controls' });
      live.stats = h('div', { class: 'card live__stats' });
      live.feed = h('div', { class: 'feed', role: 'log', 'aria-label': 'Lances' });
      // tela baixa: quatro lances à vista e o resto a um toque
      live.more = h('button', { type: 'button', class: 'more live__more', hidden: true, dataset: { act: 'all-events' }, onClick: () => { const all = live.box.classList.toggle('is-all'); live.more.replaceChildren(all ? 'Mostrar menos' : 'Todos os lances', icon(all ? 'chevron-up' : 'chevron-down', 15)); } }, 'Todos os lances', icon('chevron-down', 15));
      live.box = h('div', { class: 'stack live' }, live.controls, live.stats, live.feed, live.more);
      show(bug?.head, live.box);
    }

    // Na mesa do computador, os mesmos cartões do intervalo acompanham o minuto da TV.
    // A simulação já conhece o próximo lance. Só o placar mostrado pode mover a tabela.
    function deskMatch() {
      if (!live?.box || live.phase === 'end' || view !== 'live') return;
      const v = live, m = ctx.state.match;
      if (!layout.desk || !m) {
        if (v.desk) { v.right.replaceWith(v.feed); v.desk.remove(); v.desk = v.rankKey = v.legKey = null; }
        return;
      }
      if (!v.desk) {
        v.legs = h('div');
        v.table = h('div');
        v.others = h('div');
        v.desk = h('section', { class: 'live-energy' },
          h('h3', null, 'Energia dos mais cansados'), v.legs,
          h('div', { class: 'live-rank' },
            strip ? h('button', { type: 'button', onClick: () => strip.open(), 'aria-label': 'Tabela ao vivo. Abrir a rodada completa' },
              'Tabela ao vivo', icon('chevron-right', 16)) : h('h3', null, 'Tabela ao vivo'),
            h('span', { class: 'muted', title: 'Saldo de gols' }, 'Saldo'), h('span', { class: 'muted', title: 'Pontos' }, 'Pts')),
          v.table);
        v.right = h('div', { class: 'live-news' }, v.others, h('h3', null, 'Lances'), v.feed);
        v.stats.after(v.desk, v.right);
      }
      const around = layout.h < 860 ? 1 : layout.h < 1010 ? 2 : 0;
      const now = v.half === 1 ? Math.min(v.minute, 45) : v.minute;
      const key = [around, ...v.score, ...sim.liveRound(ctx.state, now).map((g) => g.score.join('-'))].join('|');
      if (key !== v.rankKey) {
        v.rankKey = key;
        const table = vivid('liveTableCard', v, { around }), games = vivid('roundCard', v);
        v.table.replaceChildren(...(table ? [table] : []));
        v.others.replaceChildren(...(games ? [h('h3', null, 'Outros jogos'), games] : []));
      }
      const energy = [m.subsLeft, ...m.onPitch.map((id) => id + '/' + sim.playerById(ctx.state, id)?.energy)].join('|');
      if (v.legKey === energy) return;
      v.legKey = energy;
      const legs = tiredChips(ctx, (id) => subSheet(null, id));
      for (const b of legs.children) {
        b.title = b.getAttribute('aria-label');
        if (!m.subsLeft) {
          b.disabled = true; b.title = 'Sem trocas disponíveis';
          b.setAttribute('aria-label', b.firstElementChild.textContent + ', energia ' + b.querySelector('.legs__e').textContent + '. ' + b.title);
        }
      }
      v.legs.replaceChildren(legs);
    }
    let desktop = layout.desk;
    const offDesk = onLayout(() => {
      const changed = desktop !== layout.desk;
      desktop = layout.desk;
      if (changed && view === 'idle') update();
      else deskMatch();
    });

    function paint() {
      if (!live) return;
      const { board: e } = live;
      e.a.textContent = live.score[0];
      e.b.textContent = live.score[1];
      paintClock();
      if (live.phase === 'end') { solo?.sync(live); return; }
      live.stats.replaceChildren(duel(statRows(ctx.state.match.stats), live.isHome ? 0 : 1));
      live.tip = tipNow();
      paintControls();
      solo?.sync(live);
    }
    function paintClock() {
      const { board: e } = live;
      e.clock.textContent = live.phase === 'end' ? 'Fim' : live.phase === 'half' ? 'Intervalo' : clockText(live.minute, live.half);
      e.half.textContent = live.phase === 'play' ? `${live.half}º tempo` : '';
      paintSky(e);
      e.add.hidden = !live.added || live.phase === 'end';
      e.add.textContent = '+' + live.added;
      e.add.setAttribute('aria-label', `${live.added} minutos de acréscimo`);
      e.bar.style.width = Math.min(100, (live.minute / 90) * 100) + '%';
      bug?.paint({ score: live.score, clock: e.clock.textContent, half: e.half.textContent, added: live.phase === 'end' ? 0 : live.added, share: Math.min(1, live.minute / 90) });
      solo?.clock(e.clock.textContent);
      deskMatch();
      try { strip?.tick(live); } catch (err) { console.error(err); }
    }

    function paintControls() {
      const m = ctx.state.match;
      const half = live.phase === 'half';
      // só refaz os botões quando algo mudou: trocar o nó no meio de um toque faria o toque se perder
      const sig = [live.phase, live.paused, speed, m.subsLeft, ctx.state.lineup.mentality, audio.muted, camera, replays, scenes, autoOn(), saidNow() && live.autoSaid.text, live.tip && live.tip.out.id + live.tip.pick.p.id + live.tip.why.key].join();
      if (live.sig === sig) return;
      live.sig = sig;
      live.controls.replaceChildren(
        half
          ? btn('Começar o 2º tempo', 'play', 'btn--primary btn--block', secondHalf, 'second')
          : h('div', { class: 'livebar' },
            h('button', {
              type: 'button', class: ['btn btn--icon', live.paused && 'btn--primary'], dataset: { act: 'pause' }, 'aria-label': live.paused ? 'Continuar' : 'Pausar',
              onClick: () => { live.paused = !live.paused; freeze(); paintControls(); },
            }, icon(live.paused ? 'play' : 'pause', 21)),
            h('div', { class: 'segmented', role: 'group', 'aria-label': 'Velocidade' }, [1, 2, 4].map((n) => h('button', {
              type: 'button', 'aria-pressed': String(speed === n), dataset: { speed: n }, onClick: () => { speed = n; ctx.scene.setMatchPace?.(n); audio.setPace(n); paintControls(); },
            }, n + '×'))),
            h('button', { type: 'button', class: 'btn', dataset: { act: 'sub' }, disabled: m.subsLeft < 1, onClick: () => subSheet() }, icon('arrow-left-right', 18), 'Trocar', h('span', { class: 'count num', 'aria-label': `${m.subsLeft} trocas restantes` }, m.subsLeft)), solo?.button()),
        autoRow() || '',
        adviceCard(live.tip, { onSwap: (po, pi) => doSub(po, pi, null, true), onOpen: (a) => subSheet(null, a.out.id, a.pick.p.id), onHush: (a) => { live.hush.add(a.out.id + a.why.key); live.tip = null; paintControls(); } }) || '',
        mentalityControl(ctx),
        viewbar());
      solo?.sync(live);
    }
    /** Chave "Auxiliar troca sozinho". Quem troca é a simulação, dentro do stepMatch; a tela liga, desliga e mostra. */
    const autoOn = () => !!sim.autoSubs?.(ctx.state);
    /** Troca feita pelo auxiliar, na lista de lances e no aviso. */
    const autoLine = (ev) => `O auxiliar mexeu: sai ${nickOf(sim.playerById(ctx.state, ev.outId))}, entra ${nickOf(sim.playerById(ctx.state, ev.inId))}${ev.tag ? ` (${ev.tag})` : ''}.`;
    /** A última mexida dele fica na linha da chave por alguns minutos de jogo. */
    const saidNow = () => !!live.autoSaid && live.minute - live.autoSaid.at < 4;
    function autoRow() {
      if (!sim.setAutoSubs) return null;
      const on = autoOn(), fresh = on && saidNow();
      return h('div', { class: ['autosub', on && 'is-on', fresh && 'is-fresh'] }, h('span', { class: 'autosub__i' }, coachFace(ctx, on ? 'good' : 'info', 34)),
        h('span', { class: 'autosub__t' }, h('strong', null, 'Auxiliar troca sozinho'), fresh ? h('span', { class: 'autosub__now' }, `Agora: ${live.autoSaid.text}`) : h('span', null, on ? 'Ligado: ele decide as trocas' : 'Desligado: as trocas são suas')),
        h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Auxiliar troca sozinho', dataset: { act: 'auto-subs' }, onClick: () => {
          const r = sim.setAutoSubs(ctx.state, !on);
          if (r && r.ok === false) { toast(r.reason, 'warn'); return; }
          live.tip = tipNow();
          ctx.commit();
          paintControls();
        } }, h('i')));
    }
    /** Só o que não dá para deixar para depois vira cartão no meio do jogo. */
    function tipNow() {
      if (live.phase !== 'play' || autoOn()) return null;      // com o auxiliar trocando, não há o que sugerir
      try { return advice(ctx).find((a) => a.why.urgent && !live.hush.has(a.out.id + a.why.key)) || null; } catch (err) { console.error(err); return null; }
    }

    /** Som, câmera, replays e cenas: botões pequenos, com o estado escrito. */
    function viewbar() {
      const toggle = (act, ic, label, on, aria, onClick) => h('button', {
        type: 'button', class: ['btn btn--sm', !on && 'is-off'], dataset: { act }, 'aria-label': aria, title: aria, onClick,
      }, icon(ic, 17), h('span', null, label));
      const { muted } = audio;
      return h('div', { class: 'viewbar', role: 'group', 'aria-label': 'Som e imagem' },
        toggle('sound', muted ? 'volume-x' : 'volume-2', muted ? 'Mudo' : 'Som', !muted, muted ? 'Ligar o som' : 'Desligar o som',
          () => { audio.setMuted(!muted); audio.unlock(); paintControls(); }),
        toggle('camera', camera === 'tv' ? 'video' : 'map', camera === 'tv' ? 'TV' : 'Tática', true, camera === 'tv' ? 'Câmera de TV. Mudar para tática' : 'Câmera tática. Mudar para TV',
          () => { camera = camera === 'tv' ? 'tatica' : 'tv'; ctx.scene.setMatchCamera?.(camera); paintControls(); }),
        toggle('replays', 'rotate-ccw', 'Replay', replays, replays ? 'Desligar replays' : 'Ligar replays',
          () => { replays = !replays; ctx.scene.setReplays?.(replays); paintControls(); }),
        toggle('scenes', 'clapperboard', 'Cenas', scenes, scenes ? 'Desligar as cenas' : 'Ligar as cenas',
          () => { scenes = !scenes; if (scene.match) scene.match.scenes = scenes; paintControls(); }));
    }

    function addFeed(ev) { putFeed(ev); if (live.more) live.more.hidden = live.feed.children.length < 5; }
    function putFeed(ev) {
      const told = vivid('incidentRow', ev, { isHome: live.isHome });
      if (told) { live.feed.prepend(told); return; }
      const t = ev.side && team(ev.side === 'home' ? live.homeId : live.awayId);
      const ic = ev.auto ? 'arrow-left-right' : EVENT_ICON[ev.type] || 'circle';
      const goal = ev.type === 'goal', mine = (ev.side === 'home') === !!live.isHome, who = mine && ev.playerId != null ? sim.playerById(ctx.state, ev.playerId) : null;
      const mug = goal && t && ev.playerName && (who ? face(who, { size: 30, mood: 'elated' }) : !mine && rivalFace(t, { name: ev.playerName }, { size: 30, mood: 'elated' }));      // rosto de quem fez o gol
      live.feed.prepend(h('div', { class: ['ev ev--' + ev.type], style: t ? { '--team': t.colors.primary } : null },
        h('span', { class: 'ev__m num' }, ev.type === 'fulltime' && live.added ? `90+${live.added}'` : ev.minute + "'"),
        h('span', { class: 'ev__i' }, mug || (ic === 'card' ? h('i', { class: 'cardmark' }) : icon(ic, goal ? 20 : 16))),
        h('span', { class: 'ev__t' }, h(goal ? 'strong' : 'span', null, ev.auto && ev.outId ? autoLine(ev) : ev.text)),
        goal ? scoreNode(ev.score) : t && clubBadge(t, 20)));
    }

    function caption(text, color, big) {
      live.board.caption.replaceChildren(...(text ? [h('span', { class: ['cap glass glass--strong', big && 'cap--goal'], style: color ? { '--team': color } : null }, big && icon('goal', 20), text)] : []));
    }

    const named = (id) => nickOf(sim.playerById(ctx.state, id));
    /** A placa do quarto árbitro: vermelho sai, verde entra. who: quem pediu a troca, quando não foi você. */
    function subBoard(outId, inId, who) {
      return h('span', { class: 'cap glass glass--strong subboard', role: 'status', 'aria-label': `${who ? who + ': ' : ''}sai ${named(outId)}, entra ${named(inId)}` }, who && h('small', null, who),
        h('span', { class: 'subboard__o' }, icon('arrow-down', 15), named(outId)), h('span', { class: 'subboard__i' }, icon('arrow-up', 15), named(inId)));
    }

    /** Aviso de jogo parado no lugar da legenda; false se o lance não para o jogo. done: a decisão já saiu. */
    function halt(ev, done) {
      const note = vivid('stopNotice', ev, { done });
      if (note) live.board.caption.replaceChildren(note);
      return !!note;
    }

    /** Espera enquanto houver pausa, folha aberta, intervalo ou aba escondida. Devolve false se a tela saiu. */
    async function gate(me) {
      while (alive && live === me && (me.paused || me.sheets > 0 || me.staging > 0 || me.cut || me.phase === 'half' || document.hidden)) await sleep(70);
      return alive && live === me && me.phase === 'play';
    }

    async function loop() {
      const me = live;
      if (me.busy) return;
      me.busy = true;
      while (await gate(me)) {
        const ev = sim.stepMatch(ctx.state);
        if (!ev) { finishLive(); break; }
        // o relógio corre até o lance
        if (ev.type === 'kickoff' && ev.minute >= 45) me.half = 2;
        const until = ev.type === 'fulltime' ? ev.minute + me.added : ev.minute;      // o apito final espera os acréscimos passarem
        while (me.minute < until) {
          await sleep((me.minute >= 90 ? 3 : 1) * MS_PER_MINUTE / speed);
          if (!(await gate(me))) return;
          me.minute++;
          paintClock();
        }
        const t = ev.side && team(ev.side === 'home' ? me.homeId : me.awayId);
        heard = new Set();
        me.pending = ev;
        const whistle = BREAKS.has(ev.type) && ctx.scene.playHighlight(ev);    // a cena apita e senta a torcida
        if (ev.type === 'halftime') bug?.half(); else if (ev.type === 'fulltime') bug?.end();
        Promise.resolve(whistle).catch(() => {});
        if (HIGHLIGHTS.has(ev.type) && (speed < 4 || ev.type === 'goal')) {
          if (ev.type !== 'incident') caption((ev.incident?.cards && 'O tempo fechou') || CAPTION[ev.type] || (t ? `Ataque: ${t.name}` : ''), t && t.colors.primary);
          else if (!halt(ev)) caption('');
          if (!(await staged(ctx.scene.playHighlight(ev), me, 45000 / speed))) return;
          // Se T abriu durante a animação, a folha e o painel mantêm o mesmo placar até fechar.
          if (layout.desk && me.sheets && !(await gate(me))) return;
        }
        if (BREAKS.has(ev.type)) setTimeout(() => { if (alive && live === me) fillSound(ev); }, 1200);    // dá tempo de o apito da cena sair
        else { if (ev.type === 'added') { me.added = ev.added || 0; paintClock(); scene.playHighlight(ev); } fillSound(ev); }
        if (ev.incident?.kind === 'ref:var' && speed < 4 && !heard.has('var') && halt(ev)) {      // sem a cena do vídeo, o suspense fica na legenda
          await sleep(1500 / speed);
          if (!(await gate(me))) return;
        }
        if (ev.type === 'kickoff') kickBug();      // sem a cena, ou em 4×, não houve apito que chamasse o placar
        const counted = me.pending !== ev;
        me.pending = null;
        me.score = [...ev.score];
        addFeed(ev);
        bug?.red(ev);
        save.write(ctx.state);                       // salva a cada lance: recarregar volta no minuto certo
        if (ev.type === 'goal') {
          caption(`Gol! ${ev.playerName || t.name}`, t.colors.primary, true);
          if (counted) paint();
          else countGoal(ev);
          ctx.commit();
        } else if (!halt(ev, true)) {
          if (ev.auto) { live.autoSaid = { at: ev.minute, text: `saiu ${named(ev.outId)}, entrou ${named(ev.inId)}` }; live.board.caption.replaceChildren(subBoard(ev.outId, ev.inId, 'Auxiliar')); } else caption('');
        }
        if (ev.type === 'halftime') {
          if (wantScenes() && !(await staged(whistle, me, 12000))) return;
          me.phase = 'half';
          paint();
          ctx.commit();
          halftimeSheet();
          continue;
        }
        if (ev.type === 'fulltime') {
          const m = ctx.state.match;
          if (wantScenes() && !(await staged(scene.playCutscene('fulltime', { result: resultFor(m.score, m.isHome), party: party(m) }), me, ev.incident ? 45000 : 20000))) return;      // com confusão depois do apito, a cena dela vem antes desta
          finishLive();
          break;
        }
        paint();
        const m = ctx.state.match;
        if (ev.type === 'injury' && !autoOn() && m.onPitch.includes(ev.playerId) && m.subsLeft > 0 && m.bench.length) {
          subSheet(null, ev.playerId);      // a folha aberta segura o laço
          continue;
        }
        await sleep(Math.max(320, (ev.type === 'goal' ? 1700 : ev.incident || ev.auto ? 1500 : 650) / speed));
        if (alive && live === me && me.board.caption.querySelector('.mw-stop')) caption('');      // a bola vai rolar de novo: o aviso de jogo parado sai
      }
    }

    function secondHalf() {
      if (!live || live.phase !== 'half') return;
      live.phase = 'play';
      live.half = 2;
      live.minute = 45;
      paint();
      kickBug();
      // a simulação não tem lance de saída no 2º tempo: a cena traz os times de volta do vestiário e põe a bola no meio. O relógio espera; um toque pula
      const me = live;
      me.staging = (me.staging || 0) + 1;
      staged(scene.playHighlight({ type: 'kickoff', kind: null, side: null, minute: 45, text: '' }), me, 9000).catch(() => {}).then(() => { me.staging--; });
    }

    function liveSheet(opts) {
      const me = live;
      me.sheets++;
      freeze();
      const sheet = openSheet({ ...opts, onClose: () => { me.sheets--; me.open.delete(sheet); if (alive && live === me) { freeze(); paint(); } } });
      me.open.add(sheet);
      return sheet;
    }

    function halftimeSheet() {
      const m = ctx.state.match;
      const subs = h('div');
      const drawSubs = () => {
        const left = ctx.state.match.subsLeft, [hint] = advice(ctx);
        const swap = (po, pi) => doSub(po, pi, drawSubs, true), pick = (id, inn) => subSheet(drawSubs, id, inn);
        subs.replaceChildren(h('div', { class: 'card stack' },
          h('div', { class: 'gh' }, h('span', { class: 'tile tile--sm', style: { '--tile': '#2a9d6e' } }, icon('arrow-left-right', 16)), h('strong', null, 'Trocas'), h('span', { class: 'gh__e muted small' }, subsText(left))),
          adviceCard(hint, { onSwap: swap, onOpen: (x) => pick(x.out.id, x.pick.p.id) }),
          left > 0 && h('div', { class: 'stack stack--s' }, h('span', { class: 'muted small' }, 'Mais cansados: toque para trocar'), tiredChips(ctx, (id) => pick(id))),
          h('button', { type: 'button', class: 'btn btn--block btn--sm', dataset: { act: 'halfsub' }, disabled: left < 1, onClick: () => subSheet(drawSubs) }, icon('users', 18), 'Ver o time todo')));
      };
      const mind = h('div');
      const drawMind = () => mind.replaceChildren(mentalityControl(ctx, () => { ctx.commit(); drawMind(); }));
      drawSubs(); drawMind();
      // a dica do auxiliar sobre trocas já está no cartão de trocas, com o botão
      const tip = tipFor(ctx, 'half'), said = tip && advice(ctx).length && /^half-(hurt|tired|card)$/.test(tip.dataset.tip);
      liveSheet({
        title: 'Intervalo',
        // decisões primeiro (trocas, conversa, mentalidade); números e rodada, para quem quiser ler, vêm depois
        content: h('div', { class: 'stack' }, duo([
          h('div', { class: 'card card--tint stack' }, faceoff(team(m.homeId), team(m.awayId), scoreNode(m.score)), scorersBlock(m.events)),
          subs,
        ], [
          !said && tip,
          extra('teamTalkCard', 'half', liveSheet),
          h('div', { class: 'card stack' }, h('strong', null, 'Mentalidade'), mind)]),
        duo([h('div', { class: 'card' }, duel(statRows(m.stats), m.isHome ? 0 : 1)), vivid('roundCard', live)], [vivid('liveTableCard', live, { around: 2 })])),
        actions: [{ label: 'Começar o 2º tempo', kind: 'primary', icon: 'play', onClick: secondHalf }],
      });
    }

    /** Troca guiada (swap.js). A folha aberta segura o laço; after: redesenha quem chamou. */
    function subSheet(after, outId = null, inId = null) {
      const a = team(live.homeId), b = team(live.awayId);
      const sheet = openSwap(ctx, {
        open: liveSheet, outId, inId, onSwap: (po, pi) => doSub(po, pi, after, false, () => sheet.close()),
        info: `${a.short} ${live.score[0]} × ${live.score[1]} ${b.short}, ${live.phase === 'half' ? 'intervalo' : clockText(live.minute, live.half)}`,
      });
    }

    /** A troca de verdade: comando, lance na lista, aviso com o que resta e a cena na beira do campo. */
    /** heard: a sugestão veio do auxiliar ou ele já avisou. done: fecha a folha quando a troca sai depois do aviso (a folha aberta segura o relógio). */
    function doSub(po, pi, after, heard, done) {
      const ask = { kind: 'substitute', outId: po.id, inId: pi.id };
      if (!heard && assistantWarns(ctx, ask, { min: 'perigo' })) {
        assistantGate(ctx, ask, { min: 'perigo' }).then((go) => { if (go && alive && doSub(po, pi, after, true)) done?.(); });
        return false;
      }
      const r = sim.substitute(ctx.state, po.id, pi.id);
      if (!r.ok) { toast(r.reason, 'warn'); return false; }
      addFeed({ type: 'sub', minute: live.minute, side: live.isHome ? 'home' : 'away', text: r.text || `Entra ${nickOf(pi)}, sai ${nickOf(po)}.` });
      toast(`Entra ${nickOf(pi)}, sai ${nickOf(po)}. ${subsText(ctx.state.match.subsLeft)}.`, 'good');
      const stage = live.phase === 'play' && scenes && scene.playCutscene, no = (p) => ({ id: p.id, name: nickOf(p), number: ctx.state.squad.findIndex((q) => q.id === p.id) + 1 });
      live.tip = tipNow();
      ctx.commit();
      deskMatch();
      if (live.phase === 'play') live.board.caption.replaceChildren(subBoard(po.id, pi.id));
      if (stage) enact(live, { out: no(po), in: no(pi) });
      if (after) after();
      return true;
    }

    /** A troca encenada na beira do campo; o laço espera por ela. */
    async function enact(me, data) {
      me.staging++;
      await staged(scene.playCutscene('substitution', data), me, 45000);
      me.staging--;
    }

    function finishLive() {
      live.phase = 'end';
      live.score = [...ctx.state.match.score];
      caption('');
      paint();
      ctx.commit();
      showEnd();
    }

    function showEnd() {
      const m = ctx.state.match;
      const [label, cls] = RESULT[resultFor(m.score, m.isHome)];
      show(duo([
        h('div', { class: 'card stack hero hero--' + cls }, h('strong', { class: 'hero__t' }, label),
          faceoff(team(m.homeId), team(m.awayId), scoreNode(m.score)), scorersBlock(m.events)),
        btn('Fechar a rodada', 'circle-check', 'btn--primary btn--block btn--stay', closeRound, 'close'),
        h('div', { class: 'card' }, duel(statRows(m.stats), m.isHome ? 0 : 1)),
      ], [h('h3', { class: 'section-title' }, 'Lances'), live.feed]));
      toTop();
    }

    function closeRound() {
      const was = tableNow(), r = sim.finishMatch(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      openReport(r.report, was);
    }

    // ---------- relatório ----------
    function openReport(rep, was) {
      stopSound();
      view = 'report';
      live = null;
      ctx.topSlot.replaceChildren();
      ctx.setImmersive(true);
      ctx.commit();
      ctx.setPanel('full');
      let seq = null; try { seq = roundup(ctx, rep, was); } catch (err) { console.error(err); }      // sem a sequência, vale o relatório de sempre
      show(reportView(rep, seq));
      toTop();
      seq?.play(box);
    }

    function reportView(rep, seq) {
      const { week } = rep;
      const [label, cls] = RESULT[rep.result];
      const moved = rep.positionBefore - rep.position;
      const first = week.round <= 1 && ctx.state.season.round <= 1;   // antes da 1ª rodada não há colocação de verdade
      const lines = weekLines(week, INCOME, EXPENSE).map((l) => h('div', { class: 'fin' }, icon(l.icon, 16), h('span', null, l.label), h('strong', { class: ['num', l.value > 0 && 'is-good'] }, signed(l.value))));
      return [duo([
        h('div', { class: 'card stack hero hero--' + cls }, h('strong', { class: 'hero__t' }, label),
          faceoff(team(rep.homeId), team(rep.awayId), scoreNode(rep.score)),
          h('span', { class: 'hero__a muted' }, icon('users', 15), `Público: ${rep.attendance.toLocaleString('pt-BR')}`), skyLine(rep.sky)),
        seq?.table || h('div', { class: 'card posmove' }, h('span', { class: 'tile', style: { '--tile': '#d79a1e' } }, icon('trophy', 19)), h('span', null, 'Colocação'),
          h('span', { class: 'posmove__v num' }, !first && [h('span', { class: 'muted' }, rep.positionBefore + 'º'), icon('arrow-right', 16)], h('strong', null, rep.position + 'º')),
          !first && h('span', { class: ['pill', moved > 0 ? 'pill--good' : moved < 0 ? 'pill--bad' : ''] }, icon(moved > 0 ? 'arrow-up' : moved < 0 ? 'arrow-down' : 'minus', 13), moved > 0 ? `Subiu ${moved}` : moved < 0 ? `Caiu ${-moved}` : 'Manteve')),
        (rep.lines.length > 0 || rep.sky?.note) && h('div', { class: 'card stack' }, h('strong', null, 'Destaques'), h('ul', { class: 'bullets' }, [...rep.lines, rep.sky?.note].filter(Boolean).map((t) => h('li', null, t)))),
        seq?.income, seq?.note, vivid('refereeReportCard'),
      ], [
        matchPressCard(ctx), conferenceCard(ctx),
        h('div', { class: 'card stack' },
          h('div', { class: 'headline' }, h('strong', null, 'Finanças da semana'), h('strong', { class: ['num', week.net < 0 ? 'is-bad' : 'is-good'] }, signed(week.net))),
          h('div', { class: 'fins' }, lines),
          h('div', { class: 'fin fin--t' }, icon('wallet', 16), h('span', null, 'Caixa agora'), h('strong', { class: ['num', ctx.state.club.money < 0 && 'is-bad'] }, moneyFull(ctx.state.club.money)))),
        rep.otherResults.length > 0 && h('h3', { class: 'section-title' }, 'Outros resultados'),
        rep.otherResults.length > 0 && h('div', { class: 'card card--flush' }, rep.otherResults.map((g) => {
          const a = team(g.homeId), b = team(g.awayId);
          return h('div', { class: 'game' }, h('span', { class: 'game__t' }, clubName(a)), clubBadge(a, 26), h('strong', { class: 'game__s num' }, h('b', null, g.score[0]), h('i', null, '×'), h('b', null, g.score[1])), clubBadge(b, 26), h('span', { class: 'game__t' }, clubName(b)));
        })),
      ]),
        h('div', { class: 'sticky' }, btn(rep.seasonOver ? 'Ver o fim da temporada' : 'Continuar', 'arrow-right', 'btn--primary btn--block', leaveMatch, 'continue')),
      ];
    }

    function leaveMatch() {
      view = 'idle';
      live = null;
      ctx.topSlot.replaceChildren();
      ctx.setImmersive(false);
      ctx.scene.setMode('club');
      audio.enterClub();
      ctx.setPanel('half');
      ctx.commit();
      toTop();
    }

    // ---------- fim de temporada ----------
    function seasonEnd(sm) {
      const { state } = ctx;
      const mood = sm.champion ? ['champ', 'trophy', 'Campeão!', '#e0a21c'] : sm.promoted ? ['up', 'trending-up', 'Subiu de divisão!', '#28a34a']
        : sm.relegated ? ['down', 'trending-down', 'Caiu de divisão', '#c93a31'] : ['stay', 'flag', 'Fim de temporada', '#5d7482'];
      const party = sm.champion || sm.promoted;
      const c = state.club.colors;
      return [duo([
        h('div', { class: 'card finale finale--' + mood[0] },
          party && h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => h('i', {
            style: { left: (i * 37) % 100 + '%', background: [c.primary, c.secondary, '#fff'][i % 3], animationDelay: (i % 9) * 0.22 + 's', animationDuration: 2.4 + (i % 5) * 0.35 + 's' },
          }))),
          h('span', { class: 'finale__i', style: { '--tile': mood[3] } }, icon(mood[1], 44)),
          h('h2', null, mood[2]),
          h('p', { class: 'muted' }, `Temporada ${state.season.number}: ${sm.position}º lugar, ${sm.divisionName}`)),
        btn('Começar a próxima temporada', 'arrow-right', 'btn--primary btn--block btn--stay', nextSeason, 'next'),
      ], [
        h('div', { class: 'card grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('award', 14), 'Prêmio'), h('strong', { class: 'stat__value' }, money(sm.prize))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('trophy', 14), 'Próxima divisão'), h('strong', { class: 'stat__value' }, sm.nextDivisionName))),
        sm.lines.length > 0 && h('div', { class: 'card' }, h('ul', { class: 'bullets' }, sm.lines.map((t) => h('li', null, t)))),
      ])];
    }

    async function nextSeason() {
      if (!await assistantGate(ctx, { kind: 'contracts' }) || !alive) return;
      const r = sim.startNextSeason(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      ctx.commit();
      openSheet({
        title: `Temporada ${ctx.state.season.number}`,
        content: h('div', { class: 'stack' },
          r.lines.length > 0 && h('div', { class: 'card' }, h('ul', { class: 'bullets' }, r.lines.map((t) => h('li', null, t)))),
          h('h3', { class: 'section-title' }, 'Garotos da base'),
          r.intake.length ? h('div', { class: 'card card--flush' }, r.intake.map((p) => h('div', { class: 'row' }, posBadge(p.pos),
            h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, nickOf(p)), h('span', { class: 'row__sub' }, years(p.age)), potentialPill(p)), ovrBadge(p.ovr))))
            : h('p', { class: 'muted' }, 'Ninguém subiu este ano. Invista nas categorias de base para revelar jogadores.')),
        actions: [{ label: 'Vamos lá', kind: 'primary' }],
      });
    }

    const update = () => {
      if (view === 'live') { if (live && live.phase !== 'end' && live.controls) paintControls(); return; }
      if (view === 'report') return;
      redraw(box, idle());
    };
    update();

    return {
      update,
      unmount() {
        alive = false;
        offDesk();
        const was = view;
        const open = live ? [...live.open] : [];
        view = 'idle';
        live = null;
        open.forEach((x) => x.close());
        if (was === 'idle') return;
        stopSound();
        ctx.topSlot.replaceChildren();
        ctx.setImmersive(false);
        ctx.scene.setMode('club');
      },
    };
  },
};
