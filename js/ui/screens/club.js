// Aba Clube: situação, próximo jogo, obras (com etiquetas sobre a maquete) e notícias.
import { h, icon, money, moneyFull, formDots, clubBadge, ovrBadge, openSheet, toast, emptyState, openSheetCount, duo, ask, meter } from '../kit.js';
import { view, isSheet, onLayout } from '../layout.js';
import * as world from './world.js';
import { openPress, tvOfferCard } from './press.js';
import { openCommercial, pendingOffers } from './commercial.js';
import { firstStepsCard, coachTip } from './guide.js';
import { assistantGate, assistantNote } from './tutor.js';
import { staffCard } from './staff.js';
import { legacyCard } from './legacy.js';
import { staffFace } from '../portrait.js';

/** Hoje no clube: o assunto de cada lugar, para a linha levar o rosto de quem cuida dele (staffFor). Loja e sede seguem com o ícone. */
const TODAY_WHO = { medical: 'injury', pitch: 'training', stadium: 'training', gym: 'energy', academy: 'academy' };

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
    const box = h('div', { class: 'stack clubstack' });
    root.append(box);
    let alive = true;
    let refocus = 0;
    let sheet = null; // { id, render }
    let frameSheet = null; // reenquadra a obra acima da folha aberta
    let watch = null; // { id, el, draw }: obra vista de perto, com o painel recolhido
    let gestao = null; // tela de gestão, se existir: traz a meta da diretoria
    import('./gestao.js').then((m) => { gestao = m; if (alive) render(); }).catch(() => {});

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
        part(world.matchSeals),
        h('button', { class: 'btn btn--primary btn--block', type: 'button', id: 'go-match', onClick: () => ctx.go('match') }, icon('play', 18), ctx.state.match ? ['Voltar', h('span', { class: 'next__more' }, ' para a partida')] : ['Preparar', h('span', { class: 'next__more' }, ' a partida')]));
    }

    function works() {
      return h('section', { class: 'card card--flush' }, sim.listBuildings(ctx.state).map((b) =>
        h('button', { class: 'row row--tap work', type: 'button', id: 'work-' + b.id, onClick: () => openBuilding(b.id) },
          tile(b.id),
          h('span', { class: 'row__main' },
            h('span', { class: 'work__top' }, h('span', { class: 'row__title' }, b.name), pill(status(b, ctx.state.club.money))),
            h('span', { class: 'work__sub' }, levelDots(b), h('span', { class: 'row__sub' }, b.effectText))))));
    }

    /** O que a cena mostra nesta obra agora; null sem WebGL. */
    function life(id) { try { return ctx.scene.lifeInfo?.(id) || null; } catch { return null; } }

    /** Meta da diretoria em uma linha; o toque abre o cartão completo. */
    function objective() {
      const o = gestao?.objectiveCard && ask(ctx, 'objectives');
      if (!o) return null;
      const [cls, text] = { acima: ['is-good', 'acima da meta'], abaixo: ['is-bad', 'abaixo da meta'] }[o.status] || ['', 'na meta'];
      return h('button', { class: 'card row row--tap goalrow', type: 'button', id: 'open-goal', onClick: () => openSheet({ title: 'Meta da temporada', content: gestao.objectiveCard(ctx) }) },
        h('span', { class: 'tile', style: { '--tile': '#3f7fc4' } }, icon('flag', 19)),
        h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, o.text),
          h('span', { class: 'row__sub' }, o.position ? [`${o.position}º agora, `, h('b', { class: cls }, text)] : 'A bola ainda não rolou')),
        h('span', { class: 'goalrow__c' }, h('span', null, 'Diretoria', h('b', { class: 'num' }, Math.round(o.confidence))), meter(o.confidence)), icon('chevron-right', 18));
    }

    /** Atalhos do clube: ícone, nome e o estado em uma palavra. O número é o que espera resposta. */
    function doors() {
      const press = ask(ctx, 'pressInfo'), w = ask(ctx, 'worldInfo'), fans = ask(ctx, 'supportersInfo'), offers = part(pendingOffers) || 0;
      const rumors = (ask(ctx, 'rumorMill') || []).filter((x) => !x.reply).length, talk = !!ask(ctx, 'conferenceInfo');
      const list = sim.listBuildings(ctx.state), ready = list.filter((b) => b.canUpgrade.ok).length, busy = list.filter((b) => b.buildWeeksLeft > 0).length;
      const door = (id, ic, color, label, text, open, count) => h('button', { class: 'door', type: 'button', id, onClick: open, 'aria-label': `${label}: ${text}${count > 0 ? `, ${count} esperando você` : ''}` },
        h('span', { class: 'door__i', style: { '--tile': color } }, icon(ic, 21), count > 0 && h('b', { class: 'num' }, count)), h('strong', null, label), h('span', { class: 'door__s' }, text));
      return h('nav', { class: 'card doors', 'aria-label': 'Atalhos do clube' },
        door('open-works', 'hammer', '#d98412', 'Obras', busy ? 'em obra' : ready ? `${ready} ${ready === 1 ? 'liberada' : 'liberadas'}` : 'sem caixa', () => box.querySelector('#works')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })),
        door('open-sponsors', 'handshake', '#2a9d6e', 'Patrocínio', offers ? (offers === 1 ? 'proposta' : 'propostas') : money(sim.weeklyForecast(ctx.state).income.sponsor || 0), () => openCommercial(ctx, 'patrocinios'), offers),
        press && door('open-press', 'newspaper', '#3f7fc4', 'Imprensa', talk ? 'coletiva' : rumors ? (rumors === 1 ? 'boato' : 'boatos') : String(press.pressureLabel).toLowerCase(), () => openPress(ctx), rumors + (talk ? 1 : 0)),
        fans && door('open-supporters', 'drum', '#d4477e', 'Torcida', String(fans.relationLabel).toLowerCase(), () => world.openSupporters(ctx)),
        w && door('open-world', 'globe', '#7a5bea', 'Mundo', w.active?.length ? `${w.active.length} em vigor` : 'calmo', () => world.openWorld(ctx)));
    }

    /** Cartão de outro módulo: se falhar, só ele some. */
    function part(card) { try { return card(ctx); } catch (err) { console.error(err); return null; } }

    // ---------- hoje no clube ----------
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    function todayRows() {
      const { squad, buildings, training } = ctx.state, on = (id) => buildings[id].level > 0 && !buildings[id].buildWeeksLeft;
      const hurt = squad.filter((p) => p.injuredWeeks > 0), fit = squad.length - hurt.length, field = on('pitch') ? 'pitch' : 'stadium';
      const focus = { balanced: 'equilibrado', physical: 'físico', technical: 'técnico', rest: 'regenerativo' }[training?.focus] || 'equilibrado';
      const drill = life(field)?.lines || [];
      const rows = [{ id: field, title: drill[0] || `Treino ${focus}: ${plural(fit, 'jogador disponível', 'jogadores disponíveis')}`, sub: drill[1] || (field === 'pitch' ? 'No campo de treino' : 'No gramado do estádio') }];
      if (hurt.length) rows.push({ id: 'medical', title: `${plural(hurt.length, 'jogador', 'jogadores')} em tratamento`, sub: hurt.slice(0, 3).map((p) => `${p.nick || p.name} (${p.injuredWeeks} sem)`).join(', ') + (hurt.length > 3 ? ` e mais ${hurt.length - 3}` : '') });
      const works = sim.listBuildings(ctx.state).filter((b) => b.buildWeeksLeft > 0).sort((a, b) => a.buildWeeksLeft - b.buildWeeksLeft);
      if (works.length) rows.push({ id: works[0].id, wip: true, title: `Obra: ${works[0].next?.levelName || works[0].name}`, sub: (works[0].buildWeeksLeft === 1 ? 'Falta 1 semana' : `Faltam ${works[0].buildWeeksLeft} semanas`) + (works.length > 1 ? `, e mais ${plural(works.length - 1, 'obra', 'obras')} em andamento` : '') });
      for (const [id, fallback] of [['gym', 'Academia aberta'], ['academy', 'Garotos da base em treino'], ['store', 'Loja aberta'], ['office', 'Expediente na sede']]) {
        if (rows.length >= 4) break;
        if (!on(id)) continue;
        const l = life(id)?.lines || [];
        rows.push({ id, title: l[0] || fallback, sub: l[1] || sim.buildingInfo(ctx.state, id).levelName });
      }
      return rows;
    }
    let todayBox = null, todayKey = '';
    function today() { todayKey = ''; todayBox = h('section', { class: 'card card--flush today' }); drawToday(); return todayBox; }
    function drawToday() {
      const rows = todayRows(), key = rows.map((r) => r.id + (r.wip || '')).join();
      if (key !== todayKey) {
        todayKey = key;
        todayBox.replaceChildren(...rows.map((r) => h('button', { class: 'row row--tap', type: 'button', id: 'today-' + r.id, onClick: () => startWatch(r.id) },
          r.wip ? h('span', { class: 'tile', style: { '--tile': '#c77a10' } }, icon('hammer', 21)) : (TODAY_WHO[r.id] && staffFace(ask(ctx, 'staffFor', TODAY_WHO[r.id]), { size: 44 })) || tile(r.id),      // quem cuida daquilo hoje: a médica, o preparador, a base
          h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, r.title), h('span', { class: 'row__sub' }, r.sub)), icon('eye', 18))));
        return;
      }
      rows.forEach((r, i) => { const m = todayBox.children[i].querySelector('.row__main'); for (const [k, t] of [[0, r.title], [1, r.sub]]) if (m.children[k].textContent !== t) m.children[k].textContent = t; });
    }

    // ---------- ver de perto ----------
    function startWatch(id) {
      if (openSheetCount()) return;
      stopWatch(true);
      clearTimeout(refocus);
      const back = root.closest('.panel')?.dataset.pos || 'half', scroller = root.closest('.panel__scroll'), scroll = scroller?.scrollTop || 0;
      if (scroller) scroller.scrollTop = 0; // recolhido, o painel mostra o cabeçalho do clube
      const title = h('strong', { class: 'watch__title' }), line = h('span', { class: 'watch__line', 'aria-live': 'off' });
      const el = h('div', { class: 'watch glass glass--strong', role: 'group', 'aria-label': `Vendo de perto: ${sim.buildingInfo(ctx.state, id).name}` }, tile(id),
        h('div', { class: 'watch__main' }, title, line),
        h('button', { class: 'btn btn--sm', type: 'button', id: 'watch-back', onClick: () => stopWatch() }, icon('arrow-left', 17), 'Voltar'));
      let n = -1;
      watch = { id, back, el, restore: () => { if (scroller) scroller.scrollTop = scroll; }, draw() {
        const i = life(id), L = i?.lines || [sim.buildingInfo(ctx.state, id).effectText];
        n = (n + 1) % L.length;
        title.textContent = sim.buildingInfo(ctx.state, id).name;
        line.textContent = L[n];
        if (line.animate && L.length > 1) line.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260 });
      } };
      (shell || document.body).append(el);
      watch.draw();
      ctx.setPanel('peek');
      placeWatch();
      ctx.scene.focus(id);
    }
    function placeWatch() { const hud = shell?.querySelector('.hud'); if (watch) watch.el.style.top = Math.round((hud ? hud.offsetTop + hud.offsetHeight : 60) + 8) + 'px'; }
    /** keep: outra obra vai entrar em foco logo em seguida. */
    function stopWatch(keep) {
      if (!watch) return;
      const { el, back, restore } = watch;
      watch = null;
      el.remove();
      ctx.setPanel(back === 'peek' ? 'half' : back);
      restore();
      if (!keep) ctx.scene.focus(null);
    }

    let allNews = false;
    function news() {
      const all = ctx.state.news.slice(0, 20), list = allNews ? all : all.slice(0, 3);
      if (!list.length) return h('section', { class: 'card' }, emptyState('newspaper', 'Nenhuma notícia ainda', 'Jogue a primeira rodada e o clube vira assunto.'));
      return h('section', { class: 'card card--flush' }, list.map((n) => {
        const [ic, color] = NEWS_LOOK[n.kind] || NEWS_LOOK.club;
        return h('div', { class: 'row news' }, h('span', { class: 'tile', style: { '--tile': color } }, icon(ic, 20)),
          h('span', { class: 'row__main' }, h('span', { class: 'news__text' }, n.text),
            h('span', { class: 'row__sub' }, n.round ? `Temporada ${n.season}, rodada ${n.round}` : `Temporada ${n.season}`)));
      }), all.length > 3 && h('button', { class: 'more', type: 'button', id: 'more-news', 'aria-expanded': String(allNews), onClick: () => { allNews = !allNews; render(); } }, allNews ? 'Mostrar menos' : 'Ver mais notícias', icon(allNews ? 'chevron-up' : 'chevron-down', 15)));
    }

    /** Abaixo da dobra: na primeira abertura, o cartão entra logo depois de a tela já estar de pé; nas seguintes, na hora. */
    let settled = false;
    function later(fn) {
      if (settled) return fn();
      const hold = h('div', { class: 'later', 'aria-hidden': 'true' });
      late.push(() => { if (alive && hold.isConnected) { const el = fn(); if (el) hold.replaceWith(el); else hold.remove(); } });
      return hold;
    }
    const late = [];
    const drain = () => { const fn = late.shift(); if (!fn) { settled = true; return; } fn(); setTimeout(drain, 16); };

    function render() {
      late.length = 0;
      box.replaceChildren(header(), duo(
        // a ordem é a da pressa: jogar, o que espera resposta, a meta, os assuntos do clube; obras e leitura vêm depois
        [nextMatch(), doors(), coachTip(ctx), part(world.disciplineCard), part(tvOfferCard), firstStepsCard(ctx), objective()],
        [h('h3', { class: 'section-title', id: 'works' }, 'Obras'), works(), h('h3', { class: 'section-title' }, 'Hoje no clube'), today(), later(() => part(staffCard)), later(() => part(legacyCard)), h('h3', { class: 'section-title' }, 'Notícias'), later(news)]));
      if (!settled) setTimeout(drain, 60);
    }

    // ---------- folha da obra ----------
    function openBuilding(id) {
      if (sheet || openSheetCount()) return;
      stopWatch(true);
      let built = false, near = false;
      clearTimeout(refocus);
      const s = openSheet({
        title: sim.buildingInfo(ctx.state, id).name,
        content: null,
        onClose: () => {
          sheet = frameSheet = null;
          ctx.refreshInsets();
          if (!alive || near) return;
          if (built) refocus = setTimeout(() => { if (alive && !sheet) ctx.scene.focus(null); }, 3200);
          else ctx.scene.focus(null);
        },
      });
      const draw = () => {
        const info = sim.buildingInfo(ctx.state, id);
        s.setContent(buildingBody(info, () => { near = true; s.close(); startWatch(id); }));
        s.setActions(info.next && !info.buildWeeksLeft ? [{
          label: info.canUpgrade.ok ? `${info.level ? 'Ampliar' : 'Construir'} por ${money(info.next.cost)}` : info.level ? 'Ampliar' : 'Construir',
          kind: 'primary', icon: 'hammer', disabled: !info.canUpgrade.ok,
          onClick: () => {
            assistantGate(ctx, { kind: 'build', id }).then((go) => { if (go && start()) s.close(); });
            return false;
          },
        }] : []);
        function start() {
            const r = sim.upgradeBuilding(ctx.state, id);
            if (!r.ok) { toast(r.reason, 'warn'); draw(); return false; }
            built = true;
            if (root.closest('.panel')?.dataset.pos === 'full') ctx.setPanel('half'); // abre espaço para ver a obra
            ctx.commit();
            toast(`Obra começou: ${info.next.levelName}`, 'good');
            ctx.scene.focus(id);
            return true;
        }
      };
      sheet = { id, draw, live: () => { const el = s.el.querySelector('.now'); if (el) fillNow(el, id); } };
      draw();
      ctx.scene.focus(id);
      // a folha cobre mais (ou menos) que o painel: reenquadra a obra na área livre
      frameSheet = () => { if (isSheet()) ctx.scene.setInsets({ top: 72, right: 0, bottom: Math.min(view.h * 0.75, s.el.offsetHeight + 8), left: 0 }); };
      frameSheet();
    }

    // Bloco "Agora": o que a cena mostra nesta obra, atualizado enquanto a folha está aberta.
    function fillNow(el, id) {
      const i = life(id), text = i ? i.title + i.lines.join('|') : '';
      if (el.dataset.text === text) return;
      el.dataset.text = text;
      el.querySelector('.now__list').replaceChildren(...(i?.lines || []).map((t) => h('li', null, t)));
      el.querySelector('.now__title').textContent = i?.title || 'Agora';
    }
    function nowCard(id, see) {
      if (!life(id)) return null;
      const el = h('section', { class: 'card now' },
        h('div', { class: 'now__head' }, h('span', { class: 'now__dot', 'aria-hidden': 'true' }), h('div', { class: 'row__main' }, h('span', { class: 'stat__label' }, 'Agora'), h('strong', { class: 'now__title' })),
          h('button', { class: 'btn btn--sm', type: 'button', id: 'see-close', onClick: see }, icon('eye', 17), 'Ver de perto')),
        h('ul', { class: 'now__list' }));
      fillNow(el, id);
      return el;
    }

    function buildingBody(info, see) {
      const n = info.next;
      const facts = [];
      const parts = [
        h('div', { class: 'work-hero' }, tile(info.id, 'tile--lg'),
          h('div', { class: 'row__main' }, h('strong', { class: 'work-hero__level' }, info.levelName), levelDots(info))),
        h('p', { class: 'muted' }, info.desc),
        nowCard(info.id, see),
      ];
      if (info.buildWeeksLeft > 0 && n) {
        parts.push(h('div', { class: 'card work-wip' }, pill(['warn', 'hammer', 'Em obra']),
          h('p', null, `${n.levelName} fica pronto em ${weeks(info.buildWeeksLeft)}.`), h('p', { class: 'muted' }, n.effectText)));
      } else {
        parts.push(h('div', { class: 'card compare' },
          h('div', { class: 'compare__side' }, h('span', { class: 'stat__label' }, 'Hoje'), h('strong', null, info.effectText)),
          n && icon('arrow-right', 20),
          n && h('div', { class: 'compare__side compare__side--next' }, h('span', { class: 'stat__label' }, n.levelName), h('strong', null, n.effectText))));
        if (n && n.desc && n.desc !== info.desc) parts.push(h('p', { class: 'muted', id: 'work-next' }, `${n.levelName}: ${n.desc}`));      // o que a obra traz, nas palavras do nível seguinte
      }
      if (n && !info.buildWeeksLeft) {
        facts.push(h('div', { class: 'grid-3 work-facts' },
          fact('banknote', 'Custo', money(n.cost)), fact('calendar-clock', 'Prazo', weeks(n.weeks)), fact('wrench', 'Semanal', money(n.upkeep))));
        if (!info.canUpgrade.ok) facts.push(h('p', { class: 'work-reason', id: 'work-reason' }, icon('lock', 16), info.canUpgrade.reason));
      } else if (info.upkeep) facts.push(h('p', { class: 'muted' }, `Manutenção de ${moneyFull(info.upkeep)} por semana.${info.upkeepText ? ' ' + info.upkeepText : ''}`));
      if (info.id === 'stadium') facts.push(ticket());
      return facts.length ? duo(parts, facts) : h('div', { class: 'stack' }, parts);
    }
    function fact(ic, label, value) {
      return h('div', { class: 'card stat' }, h('span', { class: 'stat__label' }, icon(ic, 14), label), h('strong', { class: 'stat__value' }, value));
    }

    function ticket() {
      const price = h('strong', { class: 'stepper__value num' });
      const note = h('p', { class: 'muted ticket__note', 'aria-live': 'polite' });
      const advice = h('div', { 'aria-live': 'polite' });
      const minus = h('button', { class: 'btn btn--icon', type: 'button', id: 'ticket-minus', 'aria-label': 'Baixar o ingresso', onClick: () => step(-1) }, icon('minus'));
      const plus = h('button', { class: 'btn btn--icon', type: 'button', id: 'ticket-plus', 'aria-label': 'Subir o ingresso', onClick: () => step(1) }, icon('plus'));
      const show = () => {
        price.textContent = moneyFull(ctx.state.club.ticketPrice);
        note.textContent = `Bilheteria prevista na semana: ${moneyFull(sim.weeklyForecast(ctx.state).income.tickets)}`;
      };
      function step(d) {
        const before = ctx.state.club.ticketPrice;
        const jump = before >= 40 ? 5 : before >= 20 ? 2 : 1;
        const heed = d > 0 && assistantNote(ctx, { kind: 'ticket', price: before + d * jump });      // antes do comando: compara com o preço de agora
        const r = sim.setTicketPrice(ctx.state, before + d * jump);
        if (!r.ok) { toast(r.reason || 'Preço fora da faixa', 'warn'); return; }
        minus.disabled = r.price <= r.min;
        plus.disabled = r.price >= r.max;
        ctx.commit();
        show();
        advice.replaceChildren(heed || '');
      }
      show();
      return h('div', { class: 'card ticket' },
        h('div', { class: 'ticket__row' }, h('div', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Ingresso'), h('span', { class: 'row__sub' }, `Lotação: ${sim.stadiumCapacity(ctx.state).toLocaleString('pt-BR')} lugares`)),
          h('div', { class: 'stepper' }, minus, price, plus)), note, advice);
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
      const covered = watch || openSheetCount() || panel && panel.dataset.pos === 'full' && view.split === 'folha';
      if (!covered) {
        for (const a of ctx.scene.anchors()) {
          const chip = chips.get(a.id);
          if (!chip || !a.visible) continue;
          const under = a.y < top + 22 || a.x < 24 || a.x > view.w - 24
            || (pr && a.y > pr.top - 20 && a.x > pr.left - 30);
          if (under) continue;
          seen.add(a.id);
          chip.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      for (const [id, chip] of chips) chip.classList.toggle('is-on', seen.has(id));
    }

    // a janela mudou (aparelho abriu ou girou): o shell já reposicionou o painel; aqui, a folha da obra e a barra de quem vê de perto
    const offLayout = onLayout(() => requestAnimationFrame(() => { if (!alive) return; placeWatch(); if (frameSheet) frameSheet(); }));
    ctx.scene.onPick = openBuilding;
    render();
    renderChips();
    tick();
    const beat = setInterval(() => {
      if (document.hidden) return;
      if (sheet) sheet.live(); else if (watch) watch.draw(); else if (todayBox) drawToday();
    }, 3400);

    return {
      update() { render(); renderChips(); if (watch) watch.draw(); },
      unmount() {
        alive = false;
        offLayout();
        cancelAnimationFrame(raf);
        clearTimeout(refocus);
        clearInterval(beat);
        if (watch) { watch.el.remove(); watch = null; }
        layer.remove();
        ctx.scene.onPick = null;
        ctx.scene.focus(null);
      },
    };
  },
};
