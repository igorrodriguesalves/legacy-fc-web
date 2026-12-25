// Jogo: pré-jogo, partida ao vivo, relatório da rodada e fim de temporada.
import { h, icon, money, moneyFull, signed, openSheet, toast, ovrBadge, posBadge, meter, formDots, clubBadge, emptyState } from '../kit.js';
import { save } from '../../save.js';
import { audio } from '../../audio/index.js';
import { clubName, mentalityControl, issuesCard, nickOf, years, SECTORS, openSquadTab, potentialPill, scrollerOf, redraw } from './squad.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RESULT = { W: ['Vitória', 'win'], D: ['Empate', 'draw'], L: ['Derrota', 'loss'] };
const HIGHLIGHTS = new Set(['goal', 'save', 'miss', 'red', 'injury', 'foul', 'yellow', 'kickoff']);
const EVENT_ICON = {
  kickoff: 'play', goal: 'goal', save: 'hand', miss: 'move-up-right', foul: 'octagon-alert', yellow: 'card', red: 'card',
  injury: 'cross', halftime: 'coffee', fulltime: 'flag', sub: 'arrow-left-right',
};
const CAPTION = { foul: 'Falta', yellow: 'Falta dura', red: 'Falta dura', injury: 'Jogador caído', kickoff: 'Bola rolando' };
const MS_PER_MINUTE = 130;      // em 1×
let speed = 1;                  // vale de uma partida para a outra
let camera = 'tv';              // 'tv' | 'tatica', idem
let replays = true;             // idem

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

const INCOME = { tickets: ['ticket', 'Bilheteria'], sponsor: ['handshake', 'Patrocínio'], store: ['store', 'Loja'], prize: ['award', 'Prêmios'], sales: ['tag', 'Venda de jogadores'] };
const EXPENSE = { wages: ['users', 'Salários'], upkeep: ['wrench', 'Manutenção'], construction: ['hammer', 'Obras'], signings: ['user-plus', 'Contratações'] };

export default {
  id: 'match', label: 'Jogo', icon: 'circle-play', panel: 'half',
  mount(root, ctx) {
    const { sim } = ctx;
    const box = h('div', { class: 'scr stack' });
    root.append(box);

    let alive = true;
    let view = 'idle';          // 'idle' | 'live' | 'report'
    let live = null;            // o que a partida ao vivo mostra (atrás da simulação até o lance terminar)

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
      const issues = sim.lineupIssues(state);
      const cap = fx.isHome && sim.stadiumCapacity(state);
      const toSquad = () => { openSquadTab('lineup'); ctx.go('squad'); };
      return [
        h('div', { class: 'card card--tint stack' },
          h('div', { class: 'headline' }, h('strong', null, `Rodada ${state.season.round + 1}`),
            h('span', { class: 'pill' }, icon(fx.isHome ? 'house' : 'bus', 13), fx.isHome ? 'Em casa' : 'Fora de casa')),
          faceoff(home, away, h('span', { class: 'face__x' }, '×'), [under(home), under(away)])),
        issues.length > 0 && issuesCard(issues, btn('Escalar', null, 'btn--sm', toSquad, 'fix')),
        h('div', { class: 'playbar' },
          h('button', { type: 'button', class: 'btn btn--primary', dataset: { act: 'play' }, disabled: issues.length > 0, onClick: kickoff }, icon('play', 20), 'Jogar'),
          h('button', { type: 'button', class: 'btn', dataset: { act: 'sim' }, disabled: issues.length > 0, onClick: quick }, icon('fast-forward', 19), 'Simular')),
        h('div', { class: 'card stack' },
          h('div', { class: 'headline' }, h('strong', null, 'Força por setor'), h('span', { class: 'cluster' }, ovrBadge(a.ovr), h('span', { class: 'muted' }, '×'), ovrBadge(b.ovr))),
          duel(SECTORS.map(([k, label]) => [label, Math.round(a[k]), Math.round(b[k])]), fx.isHome ? 0 : 1)),
        fx.isHome && h('div', { class: 'card grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('users', 14), 'Lotação'), h('strong', { class: 'stat__value' }, cap.toLocaleString('pt-BR'))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('ticket', 14), 'Ingresso'), h('strong', { class: 'stat__value' }, moneyFull(state.club.ticketPrice)))),
        h('div', { class: 'card stack' }, h('strong', null, 'Mentalidade'), mentalityControl(ctx)),
      ];
    }

    function kickoff() {
      audio.unlock();
      const r = sim.startMatch(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      enterLive(false);
    }

    function quick() {
      audio.unlock();
      const r = sim.quickSim(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      openReport(r.report);
    }

    // ---------- ao vivo ----------
    function enterLive(resume) {
      const m = ctx.state.match;
      const seen = resume ? m.events : [];
      const last = seen[seen.length - 1];
      live = {
        phase: m.finished ? 'end' : last && last.type === 'halftime' ? 'half' : 'play',
        paused: false, sheets: 0, open: new Set(), busy: false,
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
      seen.forEach(addFeed);
      paint();
      toTop();
      if (live.phase === 'end') showEnd();
      else if (live.phase === 'half') halftimeSheet();
      loop();
    }

    // ---------- som e transmissão ----------
    let heard = new Set();      // tipos de cue que a cena emitiu desde o começo do lance atual
    function startSound(m) {
      audio.enterMatch({ isHome: m.isHome, attendance: m.attendance, capacity: m.capacity, stadiumLevel: m.venueLevel ?? ctx.state.buildings.stadium.level });
      audio.setPace(speed);
      ctx.scene.onCue = (cue) => { if (cue) { heard.add(cue.type); audio.cue(cue); } };
      ctx.scene.setMatchPace?.(speed);
      ctx.scene.setMatchCamera?.(camera);
      ctx.scene.setReplays?.(replays);
    }
    function stopSound() {
      ctx.scene.onCue = () => {};
      audio.leaveMatch();
    }
    /** Completa o som de um lance que a cena não sonorizou. */
    function fillSound(ev) {
      const list = ESSENTIAL[ev.type] ? ESSENTIAL[ev.type](ev) : [];
      const main = list[list.length - 1];
      if (main && !heard.has(main.type)) list.filter((c) => !heard.has(c.type)).forEach((c) => audio.cue(c));
      if (SPOKEN.has(ev.type)) audio.narrate(ev.text);
    }

    function buildBoard() {
      const a = team(live.homeId), b = team(live.awayId);
      const e = live.board = {
        a: h('b'), b: h('b'), clock: h('strong', { class: 'num' }), half: h('span'), bar: h('i'),
        caption: h('div', { class: 'board__cap', 'aria-live': 'polite' }),
      };
      e.root = h('div', { class: 'board' },
        h('div', { class: 'board__main glass glass--strong' },
          h('span', { class: 'board__t' }, clubBadge(a, 34), h('strong', null, a.short)),
          h('span', { class: 'board__c' },
            h('span', { class: 'score score--big num' }, e.a, h('i', null, '×'), e.b),
            h('span', { class: 'board__clock' }, e.clock, e.half)),
          h('span', { class: 'board__t board__t--r' }, h('strong', null, b.short), clubBadge(b, 34)),
          h('span', { class: 'board__bar' }, e.bar)),
        e.caption);
      ctx.topSlot.replaceChildren(e.root);
    }

    function buildLive() {
      live.controls = h('div', { class: 'stack' });
      live.stats = h('div', { class: 'card' });
      live.feed = h('div', { class: 'feed', role: 'log', 'aria-label': 'Lances' });
      show(live.controls, live.stats, live.feed);
    }

    function paint() {
      if (!live) return;
      const { board: e } = live;
      e.a.textContent = live.score[0];
      e.b.textContent = live.score[1];
      paintClock();
      if (live.phase === 'end') return;
      live.stats.replaceChildren(duel(statRows(ctx.state.match.stats), live.isHome ? 0 : 1));
      paintControls();
    }
    function paintClock() {
      const { board: e } = live;
      e.clock.textContent = live.phase === 'end' ? 'Fim' : live.phase === 'half' ? 'Intervalo' : clockText(live.minute, live.half);
      e.half.textContent = live.phase === 'play' ? `${live.half}º tempo` : '';
      e.bar.style.width = Math.min(100, (live.minute / 90) * 100) + '%';
    }

    function paintControls() {
      const m = ctx.state.match;
      const half = live.phase === 'half';
      // só refaz os botões quando algo mudou: trocar o nó no meio de um toque faria o toque se perder
      const sig = [live.phase, live.paused, speed, m.subsLeft, ctx.state.lineup.mentality, audio.muted, camera, replays].join();
      if (live.sig === sig) return;
      live.sig = sig;
      live.controls.replaceChildren(
        half
          ? btn('Começar o 2º tempo', 'play', 'btn--primary btn--block', secondHalf, 'second')
          : h('div', { class: 'livebar' },
            h('button', {
              type: 'button', class: ['btn btn--icon', live.paused && 'btn--primary'], dataset: { act: 'pause' }, 'aria-label': live.paused ? 'Continuar' : 'Pausar',
              onClick: () => { live.paused = !live.paused; paintControls(); },
            }, icon(live.paused ? 'play' : 'pause', 21)),
            h('div', { class: 'segmented', role: 'group', 'aria-label': 'Velocidade' }, [1, 2, 4].map((n) => h('button', {
              type: 'button', 'aria-pressed': String(speed === n), dataset: { speed: n }, onClick: () => { speed = n; ctx.scene.setMatchPace?.(n); audio.setPace(n); paintControls(); },
            }, n + '×'))),
            h('button', { type: 'button', class: 'btn', dataset: { act: 'sub' }, disabled: m.subsLeft < 1, onClick: () => subSheet() }, icon('arrow-left-right', 18), 'Trocar', h('span', { class: 'count num', 'aria-label': `${m.subsLeft} trocas restantes` }, m.subsLeft))),
        mentalityControl(ctx),
        viewbar());
    }

    /** Som, câmera e replays: três botões pequenos, com o estado escrito. */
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
          () => { replays = !replays; ctx.scene.setReplays?.(replays); paintControls(); }));
    }

    function addFeed(ev) {
      const t = ev.side && team(ev.side === 'home' ? live.homeId : live.awayId);
      const ic = EVENT_ICON[ev.type] || 'circle';
      const goal = ev.type === 'goal';
      live.feed.prepend(h('div', { class: ['ev ev--' + ev.type], style: t ? { '--team': t.colors.primary } : null },
        h('span', { class: 'ev__m num' }, ev.minute + "'"),
        h('span', { class: 'ev__i' }, ic === 'card' ? h('i', { class: 'cardmark' }) : icon(ic, goal ? 20 : 16)),
        h('span', { class: 'ev__t' }, h(goal ? 'strong' : 'span', null, ev.text)),
        goal ? scoreNode(ev.score) : t && clubBadge(t, 20)));
    }

    function caption(text, color, big) {
      live.board.caption.replaceChildren(...(text ? [h('span', { class: ['cap glass glass--strong', big && 'cap--goal'], style: color ? { '--team': color } : null }, big && icon('goal', 20), text)] : []));
    }

    /** Espera enquanto houver pausa, folha aberta, intervalo ou aba escondida. Devolve false se a tela saiu. */
    async function gate(me) {
      while (alive && live === me && (me.paused || me.sheets > 0 || me.phase === 'half' || document.hidden)) await sleep(70);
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
        while (me.minute < ev.minute) {
          await sleep(MS_PER_MINUTE / speed);
          if (!(await gate(me))) return;
          me.minute++;
          paintClock();
        }
        const t = ev.side && team(ev.side === 'home' ? me.homeId : me.awayId);
        heard = new Set();
        if (BREAKS.has(ev.type)) ctx.scene.playHighlight(ev)?.catch?.(() => {});    // a cena apita e senta a torcida; a tela não espera
        if (HIGHLIGHTS.has(ev.type) && (speed < 4 || ev.type === 'goal')) {
          caption(CAPTION[ev.type] || (t ? `Ataque: ${t.name}` : ''), t && t.colors.primary);
          await Promise.race([Promise.resolve(ctx.scene.playHighlight(ev)).catch(() => {}), sleep(20000 / speed)]);
          if (!alive || live !== me) return;
        }
        if (BREAKS.has(ev.type)) setTimeout(() => { if (alive && live === me) fillSound(ev); }, 1200);    // dá tempo de o apito da cena sair
        else fillSound(ev);
        me.score = [...ev.score];
        addFeed(ev);
        save.write(ctx.state);                       // salva a cada lance: recarregar volta no minuto certo
        if (ev.type === 'goal') {
          caption(`Gol! ${ev.playerName || t.name}`, t.colors.primary, true);
          me.board.root.classList.remove('is-goal');
          void me.board.root.offsetWidth;            // reinicia a animação do placar
          me.board.root.classList.add('is-goal');
          paint();
          ctx.commit();
        } else caption('');
        if (ev.type === 'halftime') {
          me.phase = 'half';
          paint();
          ctx.commit();
          halftimeSheet();
          continue;
        }
        if (ev.type === 'fulltime') { finishLive(); break; }
        paint();
        const m = ctx.state.match;
        if (ev.type === 'injury' && m.onPitch.includes(ev.playerId) && m.subsLeft > 0 && m.bench.length) {
          subSheet(null, ev.playerId);      // a folha aberta segura o laço
          continue;
        }
        await sleep(Math.max(320, (ev.type === 'goal' ? 1700 : 650) / speed));
      }
    }

    function secondHalf() {
      if (!live || live.phase !== 'half') return;
      live.phase = 'play';
      live.half = 2;
      live.minute = 45;
      paint();
    }

    function liveSheet(opts) {
      const me = live;
      me.sheets++;
      const sheet = openSheet({ ...opts, onClose: () => { me.sheets--; me.open.delete(sheet); if (alive && live === me) paint(); } });
      me.open.add(sheet);
      return sheet;
    }

    function halftimeSheet() {
      const m = ctx.state.match;
      const subs = h('div');
      const drawSubs = () => {
        const tired = m.onPitch.map((id) => sim.playerById(ctx.state, id)).filter(Boolean).sort((a, b) => a.energy - b.energy).slice(0, 3);
        const left = ctx.state.match.subsLeft;
        subs.replaceChildren(h('div', { class: 'card stack' },
          h('div', { class: 'headline' }, h('strong', null, 'Mais cansados'), h('span', { class: 'muted' }, `${left} ${left === 1 ? 'troca' : 'trocas'}`)),
          tired.map((p) => h('div', { class: 'sector' }, h('span', { class: 'sector__l' }, nickOf(p)), meter(p.energy), h('strong', { class: 'num' }, Math.round(p.energy)))),
          h('button', { type: 'button', class: 'btn btn--block', dataset: { act: 'halfsub' }, disabled: left < 1, onClick: () => subSheet(drawSubs) }, icon('arrow-left-right', 19), 'Substituir')));
      };
      const mind = h('div');
      const drawMind = () => mind.replaceChildren(mentalityControl(ctx, () => { ctx.commit(); drawMind(); }));
      drawSubs(); drawMind();
      liveSheet({
        title: 'Intervalo',
        content: h('div', { class: 'stack' },
          h('div', { class: 'card card--tint stack' }, faceoff(team(m.homeId), team(m.awayId), scoreNode(m.score)), scorersBlock(m.events)),
          h('div', { class: 'card' }, duel(statRows(m.stats), m.isHome ? 0 : 1)),
          h('div', { class: 'card stack' }, h('strong', null, 'Mentalidade'), mind),
          subs),
        actions: [{ label: 'Começar o 2º tempo', kind: 'primary', icon: 'play', onClick: secondHalf }],
      });
    }

    function subSheet(after, outId = null) {
      let out = outId, inn = null, sheet;
      const cols = h('div', { class: 'subs' });
      const cell = (id, picked, onPick) => {
        const p = sim.playerById(ctx.state, id);
        return p && h('button', { type: 'button', class: 'subp', 'aria-pressed': String(picked), dataset: { player: id }, onClick: onPick },
          h('span', { class: 'subp__top' }, h('strong', null, nickOf(p)), ovrBadge(p.ovr)),
          h('span', { class: 'subp__b' }, posBadge(p.pos), p.injuredWeeks > 0
            ? h('span', { class: 'pill pill--bad' }, icon('cross', 12), 'Lesionado')
            : [meter(p.energy), h('span', { class: 'num' }, Math.round(p.energy))]));
      };
      const benchOrder = (ids) => ids.slice().sort((a, b) => {
        const [x, y] = [a, b].map((id) => sim.playerById(ctx.state, id));
        return sim.POSITIONS.indexOf(x.pos) - sim.POSITIONS.indexOf(y.pos) || y.ovr - x.ovr;
      });
      const draw = () => {
        const m = ctx.state.match;
        const po = out && sim.playerById(ctx.state, out), pi = inn && sim.playerById(ctx.state, inn);
        redraw(cols,
          h('div', null, h('span', { class: 'subs__h is-bad' }, icon('arrow-down', 15), 'Sai'), m.onPitch.map((id) => cell(id, id === out, () => { out = id === out ? null : id; draw(); }))),
          h('div', null, h('span', { class: 'subs__h is-good' }, icon('arrow-up', 15), 'Entra'), m.bench.length ? benchOrder(m.bench).map((id) => cell(id, id === inn, () => { inn = id === inn ? null : id; draw(); })) : h('p', { class: 'muted small' }, 'Ninguém disponível no banco.')));
        sheet.setActions([{
          label: m.subsLeft < 1 ? 'Sem trocas restantes' : po && pi ? `${nickOf(pi)} no lugar de ${nickOf(po)}` : `Escolha quem sai e quem entra (${m.subsLeft} ${m.subsLeft === 1 ? 'troca' : 'trocas'})`,
          kind: 'primary', disabled: !(po && pi) || m.subsLeft < 1,
          onClick: () => {
            const r = sim.substitute(ctx.state, out, inn);
            if (!r.ok) { toast(r.reason, 'warn'); return false; }
            addFeed({ type: 'sub', minute: live.minute, side: live.isHome ? 'home' : 'away', text: `Entra ${nickOf(pi)}, sai ${nickOf(po)}.` });
            ctx.commit();
            if (after) after();
          },
        }]);
      };
      sheet = liveSheet({ title: outId ? `${nickOf(sim.playerById(ctx.state, outId))} se machucou` : 'Substituir', content: cols });
      draw();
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
      show(
        h('div', { class: 'card stack hero hero--' + cls }, h('strong', { class: 'hero__t' }, label),
          faceoff(team(m.homeId), team(m.awayId), scoreNode(m.score)), scorersBlock(m.events)),
        btn('Fechar a rodada', 'circle-check', 'btn--primary btn--block', closeRound, 'close'),
        h('div', { class: 'card' }, duel(statRows(m.stats), m.isHome ? 0 : 1)),
        h('h3', { class: 'section-title' }, 'Lances'), live.feed);
      toTop();
    }

    function closeRound() {
      const r = sim.finishMatch(ctx.state);
      if (!r.ok) { toast(r.reason, 'warn'); audio.ui('error'); return; }
      openReport(r.report);
    }

    // ---------- relatório ----------
    function openReport(rep) {
      stopSound();
      view = 'report';
      live = null;
      ctx.topSlot.replaceChildren();
      ctx.setImmersive(true);
      ctx.commit();
      ctx.setPanel('full');
      show(reportView(rep));
      toTop();
    }

    function reportView(rep) {
      const { week } = rep;
      const [label, cls] = RESULT[rep.result];
      const moved = rep.positionBefore - rep.position;
      const first = week.round <= 1 && ctx.state.season.round <= 1;   // antes da 1ª rodada não há colocação de verdade
      const lines = (map, vals, sign) => Object.entries(map).filter(([k]) => vals[k]).map(([k, [ic, name]]) => h('div', { class: 'fin' },
        icon(ic, 16), h('span', null, name), h('strong', { class: ['num', sign > 0 ? 'is-good' : ''] }, signed(sign * vals[k]))));
      return [
        h('div', { class: 'card stack hero hero--' + cls }, h('strong', { class: 'hero__t' }, label),
          faceoff(team(rep.homeId), team(rep.awayId), scoreNode(rep.score)),
          h('span', { class: 'hero__a muted' }, icon('users', 15), `Público: ${rep.attendance.toLocaleString('pt-BR')}`)),
        h('div', { class: 'card posmove' }, h('span', { class: 'tile', style: { '--tile': '#d79a1e' } }, icon('trophy', 19)), h('span', null, 'Colocação'),
          h('span', { class: 'posmove__v num' }, !first && [h('span', { class: 'muted' }, rep.positionBefore + 'º'), icon('arrow-right', 16)], h('strong', null, rep.position + 'º')),
          !first && h('span', { class: ['pill', moved > 0 ? 'pill--good' : moved < 0 ? 'pill--bad' : ''] }, icon(moved > 0 ? 'arrow-up' : moved < 0 ? 'arrow-down' : 'minus', 13), moved > 0 ? `Subiu ${moved}` : moved < 0 ? `Caiu ${-moved}` : 'Manteve')),
        rep.lines.length > 0 && h('div', { class: 'card stack' }, h('strong', null, 'Destaques'), h('ul', { class: 'bullets' }, rep.lines.map((t) => h('li', null, t)))),
        h('div', { class: 'card stack' },
          h('div', { class: 'headline' }, h('strong', null, 'Finanças da semana'), h('strong', { class: ['num', week.net < 0 ? 'is-bad' : 'is-good'] }, signed(week.net))),
          h('div', { class: 'fins' }, lines(INCOME, week.income, 1), lines(EXPENSE, week.expense, -1)),
          h('div', { class: 'fin fin--t' }, icon('wallet', 16), h('span', null, 'Caixa agora'), h('strong', { class: ['num', week.balance < 0 && 'is-bad'] }, moneyFull(week.balance)))),
        rep.otherResults.length > 0 && h('h3', { class: 'section-title' }, 'Outros resultados'),
        rep.otherResults.length > 0 && h('div', { class: 'card card--flush' }, rep.otherResults.map((g) => {
          const a = team(g.homeId), b = team(g.awayId);
          return h('div', { class: 'game' }, h('span', { class: 'game__t' }, clubName(a)), clubBadge(a, 26), h('strong', { class: 'game__s num' }, h('b', null, g.score[0]), h('i', null, '×'), h('b', null, g.score[1])), clubBadge(b, 26), h('span', { class: 'game__t' }, clubName(b)));
        })),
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
      return [
        h('div', { class: 'card finale finale--' + mood[0] },
          party && h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => h('i', {
            style: { left: (i * 37) % 100 + '%', background: [c.primary, c.secondary, '#fff'][i % 3], animationDelay: (i % 9) * 0.22 + 's', animationDuration: 2.4 + (i % 5) * 0.35 + 's' },
          }))),
          h('span', { class: 'finale__i', style: { '--tile': mood[3] } }, icon(mood[1], 44)),
          h('h2', null, mood[2]),
          h('p', { class: 'muted' }, `${sm.position}º lugar na divisão ${sm.divisionName}, temporada ${state.season.number}`)),
        btn('Começar a próxima temporada', 'arrow-right', 'btn--primary btn--block', nextSeason, 'next'),
        h('div', { class: 'card grid-2' },
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('award', 14), 'Prêmio'), h('strong', { class: 'stat__value' }, money(sm.prize))),
          h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, icon('trophy', 14), 'Próxima divisão'), h('strong', { class: 'stat__value' }, sm.nextDivisionName))),
        sm.lines.length > 0 && h('div', { class: 'card' }, h('ul', { class: 'bullets' }, sm.lines.map((t) => h('li', null, t)))),
      ];
    }

    function nextSeason() {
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
