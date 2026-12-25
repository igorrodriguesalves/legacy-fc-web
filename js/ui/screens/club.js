// Aba Clube: situação, próximo jogo, obras (com etiquetas sobre a maquete) e notícias.
import { h, icon, money, moneyFull, formDots, clubBadge, ovrBadge, openSheet, toast, emptyState, openSheetCount, SIDE_PANEL } from '../kit.js';

/** Ícone e cor de cada obra. */
export const BUILDING_LOOK = {
  stadium: ['stadium', '#12989a'],
  pitch: ['pitch', '#2c9f4b'],
  gym: ['dumbbell', '#e2562f'],
  medical: ['heart-pulse', '#dc3f72'],
  academy: ['graduation-cap', '#7a5bea'],
  store: ['shirt', '#e08a12'],
  office: ['briefcase', '#2f78dc'],
};
const NEWS_LOOK = {
  match: ['trophy', '#2c9f4b'], club: ['building-2', '#12989a'], squad: ['users', '#2f78dc'],
  finance: ['wallet', '#e08a12'], story: ['book-open', '#7a5bea'],
};
const weeks = (n) => n + (n === 1 ? ' semana' : ' semanas');
const look = (id) => BUILDING_LOOK[id] || ['hammer', '#6a7a84'];

function tile(id, cls = '') {
  const [ic, color] = look(id);
  return h('span', { class: 'tile ' + cls, style: { '--tile': color } }, icon(ic, cls.includes('lg') ? 28 : 21));
}
function levelDots(info) {
  return h('span', { class: 'level-dots', role: 'img', 'aria-label': `Nível ${info.level} de ${info.maxLevel}` },
    Array.from({ length: info.maxLevel }, (_, i) => h('i', { class: i < info.level ? 'on' : i === info.level && info.buildWeeksLeft > 0 ? 'wip' : '' })));
}
function status(info, cash) {
  if (info.buildWeeksLeft > 0) return ['warn', 'hammer', `Em obra · ${info.buildWeeksLeft} sem`];
  if (!info.next) return ['info', 'check', 'Nível máximo'];
  if (info.canUpgrade.ok) return ['good', 'arrow-up', info.level ? 'Pode ampliar' : 'Pode construir'];
  if (cash < info.next.cost) return ['bad', 'wallet', 'Sem caixa'];
  return ['', 'lock', 'Bloqueada'];
}
function pill([kind, ic, text]) { return h('span', { class: ['pill', kind && 'pill--' + kind] }, icon(ic, 13), text); }

export default {
  id: 'club', label: 'Clube', icon: 'stadium', panel: 'half',
  mount(root, ctx) {
    const { sim } = ctx;
    const box = h('div', { class: 'stack' });
    root.append(box);
    let sheet = null; // { id, render }

    // ---------- blocos ----------
    function header() {
      const { club, season } = ctx.state;
      const me = sim.playerTeam(ctx.state);
      const row = sim.leagueTable(ctx.state).find((r) => r.teamId === me.id);
      const form = sim.recentForm(ctx.state, me.id);
      const place = season.round || season.over ? `${row.pos}º lugar` : 'Estreia na divisão';
      return h('header', { class: 'club-head' },
        clubBadge(me, 50),
        h('div', { class: 'row__main' },
          h('h2', { class: 'club-head__name' }, club.name),
          h('p', { class: 'muted' }, `${place}, ${sim.DIVISIONS[season.division].name}`)),
        form.length ? formDots(form.slice(-4)) : null);
    }

    function nextMatch() {
      const { season } = ctx.state;
      if (season.over) {
        const sum = season.summary;
        return h('section', { class: 'card card--tint next' },
          h('div', { class: 'next__teams' }, h('span', { class: 'tile tile--lg', style: { '--tile': '#d79a16' } }, icon('trophy', 28)),
            h('div', { class: 'row__main' }, h('h3', { class: 'next__name' }, 'Temporada encerrada'),
              sum && h('p', { class: 'muted' }, `Terminou em ${sum.position}º${sum.champion ? ', campeão' : ''}${sum.promoted ? ' e subiu de divisão' : sum.relegated ? ' e caiu de divisão' : ''}.`))),
          h('button', { class: 'btn btn--primary btn--block', type: 'button', id: 'go-match', onClick: () => ctx.go('match') }, 'Ver o fim da temporada'));
      }
      const fx = sim.nextFixture(ctx.state);
      if (!fx) return null;
      const st = sim.teamStrength(ctx.state, fx.opponent.id);
      return h('section', { class: 'card card--tint next' },
        h('div', { class: 'next__teams' }, clubBadge(fx.opponent, 46),
          h('div', { class: 'row__main' },
            h('p', { class: 'next__when' }, icon(fx.isHome ? 'house' : 'bus', 15), fx.isHome ? 'Próximo jogo, em casa' : 'Próximo jogo, fora'),
            h('h3', { class: 'next__name' }, fx.opponent.name)),
          ovrBadge(st.ovr)),
        h('button', { class: 'btn btn--primary btn--block', type: 'button', id: 'go-match', onClick: () => ctx.go('match') }, icon('play', 18), ctx.state.match ? 'Voltar para a partida' : 'Preparar a partida'));
    }

    function works() {
      return h('section', { class: 'card card--flush' }, sim.listBuildings(ctx.state).map((b) =>
        h('button', { class: 'row row--tap work', type: 'button', id: 'work-' + b.id, onClick: () => openBuilding(b.id) },
          tile(b.id),
          h('span', { class: 'row__main' },
            h('span', { class: 'work__top' }, h('span', { class: 'row__title' }, b.name), pill(status(b, ctx.state.club.money))),
            h('span', { class: 'work__sub' }, levelDots(b), h('span', { class: 'row__sub' }, b.effectText))))));
    }

    function news() {
      const list = ctx.state.news.slice(0, 6);
      if (!list.length) return h('section', { class: 'card' }, emptyState('newspaper', 'Nenhuma notícia ainda', 'Jogue a primeira rodada e o clube vira assunto.'));
      return h('section', { class: 'card card--flush' }, list.map((n) => {
        const [ic, color] = NEWS_LOOK[n.kind] || NEWS_LOOK.club;
        return h('div', { class: 'row news' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic, 20)),
          h('span', { class: 'row__main' }, h('span', { class: 'news__text' }, n.text),
            h('span', { class: 'row__sub' }, n.round ? `Temporada ${n.season}, rodada ${n.round}` : `Temporada ${n.season}`)));
      }));
    }

    function render() {
      box.replaceChildren(...[header(), nextMatch(),
        h('h3', { class: 'section-title' }, 'Obras'), works(),
        h('h3', { class: 'section-title' }, 'Notícias'), news()].filter(Boolean));
    }

    // ---------- folha da obra ----------
    function openBuilding(id) {
      if (sheet || openSheetCount()) return;
      let built = false;
      clearTimeout(refocus);
      const s = openSheet({
        title: sim.buildingInfo(ctx.state, id).name,
        content: null,
        onClose: () => {
          sheet = null;
          ctx.refreshInsets();
          if (!alive) return;
          if (built) refocus = setTimeout(() => { if (alive && !sheet) ctx.scene.focus(null); }, 3200);
          else ctx.scene.focus(null);
        },
      });
      const draw = () => {
        const info = sim.buildingInfo(ctx.state, id);
        s.setContent(buildingBody(info));
        s.setActions(info.next && !info.buildWeeksLeft ? [{
          label: info.canUpgrade.ok ? `${info.level ? 'Ampliar' : 'Construir'} por ${money(info.next.cost)}` : info.level ? 'Ampliar' : 'Construir',
          kind: 'primary', icon: 'hammer', disabled: !info.canUpgrade.ok,
          onClick: () => {
            const r = sim.upgradeBuilding(ctx.state, id);
            if (!r.ok) { toast(r.reason, 'warn'); draw(); return false; }
            built = true;
            if (root.closest('.panel')?.dataset.pos === 'full') ctx.setPanel('half'); // abre espaço para ver a obra
            ctx.commit();
            toast(`Obra começou: ${info.next.levelName}`, 'good');
            ctx.scene.focus(id);
            return true;
          },
        }] : []);
      };
      sheet = { id, draw };
      draw();
      ctx.scene.focus(id);
      // a folha cobre mais (ou menos) que o painel: reenquadra a obra na área livre
      if (!SIDE_PANEL.matches) ctx.scene.setInsets({ top: 72, right: 0, bottom: Math.min(innerHeight * 0.75, s.el.offsetHeight + 8), left: 0 });
    }

    function buildingBody(info) {
      const n = info.next;
      const parts = [
        h('div', { class: 'work-hero' }, tile(info.id, 'tile--lg'),
          h('div', { class: 'row__main' }, h('strong', { class: 'work-hero__level' }, info.levelName), levelDots(info))),
        h('p', { class: 'muted' }, info.desc),
      ];
      if (info.buildWeeksLeft > 0 && n) {
        parts.push(h('div', { class: 'card work-wip' }, pill(['warn', 'hammer', 'Em obra']),
          h('p', null, `${n.levelName} fica pronto em ${weeks(info.buildWeeksLeft)}.`), h('p', { class: 'muted' }, n.effectText)));
      } else {
        parts.push(h('div', { class: 'card compare' },
          h('div', { class: 'compare__side' }, h('span', { class: 'stat__label' }, 'Hoje'), h('strong', null, info.effectText)),
          n && icon('arrow-right', 20),
          n && h('div', { class: 'compare__side compare__side--next' }, h('span', { class: 'stat__label' }, n.levelName), h('strong', null, n.effectText))));
      }
      if (n && !info.buildWeeksLeft) {
        parts.push(h('div', { class: 'grid-3 work-facts' },
          fact('banknote', 'Custo', money(n.cost)), fact('calendar-clock', 'Prazo', weeks(n.weeks)), fact('wrench', 'Semanal', money(n.upkeep))));
        if (!info.canUpgrade.ok) parts.push(h('p', { class: 'work-reason', id: 'work-reason' }, icon('lock', 16), info.canUpgrade.reason));
      } else if (info.upkeep) parts.push(h('p', { class: 'muted' }, `Manutenção de ${moneyFull(info.upkeep)} por semana.`));
      if (info.id === 'stadium') parts.push(ticket());
      return h('div', { class: 'stack' }, parts);
    }
    function fact(ic, label, value) {
      return h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon(ic, 14), label), h('strong', { class: 'stat__value' }, value));
    }

    function ticket() {
      const price = h('strong', { class: 'stepper__value num' });
      const note = h('p', { class: 'muted ticket__note', 'aria-live': 'polite' });
      const minus = h('button', { class: 'btn btn--icon', type: 'button', id: 'ticket-minus', 'aria-label': 'Baixar o ingresso', onClick: () => step(-1) }, icon('minus'));
      const plus = h('button', { class: 'btn btn--icon', type: 'button', id: 'ticket-plus', 'aria-label': 'Subir o ingresso', onClick: () => step(1) }, icon('plus'));
      const show = () => {
        price.textContent = moneyFull(ctx.state.club.ticketPrice);
        note.textContent = `Bilheteria prevista na semana: ${moneyFull(sim.weeklyForecast(ctx.state).income.tickets)}`;
      };
      function step(d) {
        const before = ctx.state.club.ticketPrice;
        const jump = before >= 40 ? 5 : before >= 20 ? 2 : 1;
        const r = sim.setTicketPrice(ctx.state, before + d * jump);
        if (!r.ok) { toast(r.reason || 'Preço fora da faixa', 'warn'); return; }
        minus.disabled = r.price <= r.min;
        plus.disabled = r.price >= r.max;
        ctx.commit();
        show();
      }
      show();
      return h('div', { class: 'card ticket' },
        h('div', { class: 'ticket__row' }, h('div', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Ingresso'), h('span', { class: 'row__sub' }, `Lotação: ${sim.stadiumCapacity(ctx.state).toLocaleString('pt-BR')} lugares`)),
          h('div', { class: 'stepper' }, minus, price, plus)), note);
    }

    // ---------- etiquetas sobre a maquete ----------
    const layer = h('div', { class: 'tags' });
    const chips = new Map();
    const shell = root.closest('.shell');
    (shell || document.body).prepend(layer);
    function renderChips() {
      for (const b of sim.listBuildings(ctx.state)) {
        let chip = chips.get(b.id);
        if (!chip) {
          chip = h('button', { class: 'tag', type: 'button', id: 'tag-' + b.id, onClick: () => openBuilding(b.id) });
          chips.set(b.id, chip);
          layer.append(chip);
        }
        const [ic, color] = look(b.id);
        const wip = b.buildWeeksLeft > 0;
        chip.style.setProperty('--tile', color);
        chip.classList.toggle('is-wip', wip);
        chip.setAttribute('aria-label', `${b.name}, nível ${b.level}${wip ? ', em obra' : ''}`);
        chip.replaceChildren(h('span', { class: 'tag__icon' }, icon(ic, 16)), h('strong', { class: 'num' }, b.level), wip && icon('hammer', 13) || '');
      }
    }
    let raf = 0;
    function tick() {
      raf = requestAnimationFrame(tick);
      const panel = shell && shell.querySelector('.panel');
      const hud = shell && shell.querySelector('.hud');
      const pr = panel && panel.getBoundingClientRect();
      const top = hud ? hud.getBoundingClientRect().bottom : 0;
      const seen = new Set();
      const covered = openSheetCount() || panel && panel.dataset.pos === 'full' && !SIDE_PANEL.matches;
      if (!covered) {
        for (const a of ctx.scene.anchors()) {
          const chip = chips.get(a.id);
          if (!chip || !a.visible) continue;
          const under = a.y < top + 22 || a.x < 24 || a.x > innerWidth - 24
            || (pr && a.y > pr.top - 20 && a.x > pr.left - 30);
          if (under) continue;
          seen.add(a.id);
          chip.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      for (const [id, chip] of chips) chip.classList.toggle('is-on', seen.has(id));
    }

    let alive = true;
    let refocus = 0;
    ctx.scene.onPick = openBuilding;
    render();
    renderChips();
    tick();

    return {
      update() { render(); renderChips(); },
      unmount() {
        alive = false;
        cancelAnimationFrame(raf);
        clearTimeout(refocus);
        layer.remove();
        ctx.scene.onPick = null;
        ctx.scene.focus(null);
      },
    };
  },
};
