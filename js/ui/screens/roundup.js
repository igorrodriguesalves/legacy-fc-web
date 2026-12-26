// Fechamento da rodada em sequência, dentro do relatório: o placar bate, a tabela anda (quem subiu
// sobe, quem caiu desce), a renda do jogo conta e o auxiliar dá o recado. Curto (menos de 3 s), e um toque em qualquer lugar
// mostra tudo de uma vez. Não segura ninguém: o relatório inteiro e o botão Continuar estão na tela desde o começo.
// Nenhuma conta mora aqui: placar, renda, colocação e pontos vêm do relatório da simulação e de sim.leagueTable
// (a tabela de antes é a mesma consulta, feita pela tela da partida antes de fechar a rodada).
import { h, icon, clubBadge, signed } from '../kit.js';
import { view } from '../layout.js';
import { calm, count } from '../motion.js';
import { audio } from '../../audio/index.js';
import { coachFace, pickTip, COACH } from './guide.js';

const rowsNow = () => (view.short ? 3 : 5);      // linhas da tabela à vista: a sua e as vizinhas
/** O recado quando o auxiliar não tem dica na fila: só comenta o que o relatório já diz (resultado e colocação). */
const SAY = {
  W: ['Três pontos na conta. Agora é manter o pé no chão e a perna descansada.', 'Vitória boa. Olhe quem cansou antes de fechar o time da próxima.'],
  D: ['Um ponto é um ponto. Dá para ajustar o time para a próxima.', 'Empate não é o fim do mundo. Vamos ver onde faltou perna.'],
  L: ['Dia ruim. Cabeça erguida: a tabela ainda tem jogo.', 'Perdemos no detalhe. Passe no vestiário antes da próxima.'],
};
const TONE = { W: 'good', D: 'info', L: 'warn' };

/** As linhas que aparecem: a janela em volta da sua colocação nova, com os dados de antes e de agora de cada time. */
function windowOf(before, after, me) {
  const i = after.findIndex((r) => r.teamId === me);
  if (i < 0) return [];
  const n = rowsNow(), from = Math.max(0, Math.min(after.length - n, i - Math.floor(n / 2)));
  return after.slice(from, from + n).map((now) => ({ now, was: before?.find((r) => r.teamId === now.teamId) || now }));
}

/**
 * rep: relatório da rodada. before: sim.leagueTable de antes de fechar (sem ela, a tabela aparece parada).
 * Devolve { income, table, note, play(root), skip() }: três peças para o relatório (qualquer uma pode ser null) e quem toca a sequência.
 * play(root): root é a caixa do relatório; o cartão do placar é o primeiro .hero dentro dela.
 */
export function roundup(ctx, rep, before) {
  const { sim, state } = ctx, me = sim.playerTeam(state).id;
  const first = rep.week?.round <= 1 && state.season.round <= 1;      // antes da 1ª rodada não há colocação de verdade
  let after = null;
  try { after = sim.leagueTable(state); } catch (err) { console.error(err); }

  // ---------- renda do jogo ----------
  const gate = Math.round(rep.week?.income?.tickets || 0), home = gate > 0;
  const cash = h('strong', { class: 'num rnd-cash__v is-good' }, signed(home ? gate : rep.week?.net || 0));
  if (!home && (rep.week?.net || 0) < 0) cash.classList.replace('is-good', 'is-bad');
  const income = rep.week ? h('div', { class: 'card rnd rnd-cash', dataset: { rnd: 'income' } },
    h('span', { class: 'tile', style: { '--tile': home ? '#1f9d55' : '#3b82c4' } }, icon(home ? 'ticket' : 'wallet', 19)),
    h('span', { class: 'rnd-cash__t' }, h('strong', null, home ? 'Renda do jogo' : 'Saldo da semana'),
      h('span', { class: 'muted' }, home ? `${rep.attendance.toLocaleString('pt-BR')} pagantes na bilheteria` : 'Jogo fora de casa: sem bilheteria')),
    cash) : null;

  // ---------- a tabela andando ----------
  const rows = after ? windowOf(before, after, me) : [];
  const moved = rep.positionBefore - rep.position;
  const list = h('div', { class: 'rnd-table__l' });
  const line = ({ now, was }) => {
    const t = sim.teamById(state, now.teamId), mine = now.teamId === me, d = was.pos - now.pos;
    const pos = h('b', { class: 'rnd-row__p num' }, (first ? now.pos : was.pos) + 'º'), pts = h('b', { class: 'rnd-row__s num' }, first ? now.pts : was.pts);
    const el = h('div', { class: ['rnd-row', mine && 'rnd-row--me'], dataset: { team: now.teamId } }, pos, clubBadge(t, 24),
      h('span', { class: 'rnd-row__n' }, t.name), h('i', { class: 'rnd-row__a' }), pts, h('small', { class: 'muted' }, 'pts'));
    return { el, pos, pts, now, was, d, mine };
  };
  const lines = rows.map(line);
  const order = (key) => list.replaceChildren(...[...lines].sort((a, b) => a[key].pos - b[key].pos).map((l) => l.el));
  const pill = !first && h('span', { class: ['pill rnd-table__m', moved > 0 ? 'pill--good' : moved < 0 ? 'pill--bad' : ''] },
    icon(moved > 0 ? 'arrow-up' : moved < 0 ? 'arrow-down' : 'minus', 13), moved > 0 ? `Subiu ${moved}` : moved < 0 ? `Caiu ${-moved}` : 'Manteve');
  const table = lines.length ? h('div', { class: 'card rnd rnd-table', dataset: { rnd: 'table' } },
    h('div', { class: 'headline' }, h('span', { class: 'rnd-table__h' }, h('span', { class: 'tile tile--sm', style: { '--tile': '#d79a1e' } }, icon('trophy', 15)), h('strong', null, 'Colocação'),
      h('span', { class: 'rnd-table__v num' }, !first && [h('span', { class: 'muted' }, rep.positionBefore + 'º'), icon('arrow-right', 15)], h('strong', null, rep.position + 'º'))), pill),
    list) : null;
  if (table) order(first || !before ? 'now' : 'was');

  /** A tabela de agora: a lista desliza para a ordem nova, as colocações e os pontos mudam, a seta diz quem subiu e quem caiu. */
  function settle(animate) {
    const old = new Map(lines.map((l) => [l, l.el.getBoundingClientRect().top]));
    order('now');
    for (const l of lines) {
      l.pos.textContent = l.now.pos + 'º';
      const arrow = l.el.querySelector('.rnd-row__a');
      if (!first && l.d) { arrow.replaceChildren(icon(l.d > 0 ? 'chevron-up' : 'chevron-down', 14)); arrow.classList.add(l.d > 0 ? 'is-up' : 'is-down'); }
      if (animate && l.now.pts !== l.was.pts) count(l.pts, l.was.pts, l.now.pts, 520); else l.pts.textContent = l.now.pts;
      const dy = old.get(l) - l.el.getBoundingClientRect().top;
      if (animate && Math.abs(dy) > 1 && l.el.animate) {
        l.el.animate([{ transform: `translateY(${dy}px)`, zIndex: l.mine ? 2 : 1 }, { transform: 'none', zIndex: l.mine ? 2 : 1 }], { duration: l.mine ? 620 : 480, easing: 'cubic-bezier(.22, .8, .22, 1)' });
      }
    }
    if (table) table.classList.add('is-settled');
  }

  // ---------- o recado do auxiliar ----------
  let tip = null;
  try { tip = pickTip(ctx, 'club'); } catch (err) { console.error(err); }
  const pool = SAY[rep.result] || SAY.D;
  const says = [rep.reading, tip?.text].filter(Boolean);      // primeiro o que decidiu o jogo, depois o que fazer
  if (!says.length) says.push(pool[(rep.week?.round || 0) % pool.length]);
  const note = h('div', { class: ['card rnd rnd-note', 'rnd-note--' + (tip?.kind || TONE[rep.result] || 'info')], dataset: { rnd: 'note' }, role: 'note' },
    coachFace(ctx, tip?.kind || TONE[rep.result] || 'info', 44),
    h('div', { class: 'rnd-note__b' }, h('span', { class: 'rnd-note__w' }, `${COACH.nick}, seu auxiliar`), says.map((t) => h('p', null, t))));

  // ---------- a sequência ----------
  const parts = [income, table, note].filter(Boolean);
  let timers = [], done = false, off = null;
  const at = (ms, fn) => timers.push(setTimeout(() => { if (!done) try { fn(); } catch (err) { console.error(err); } }, ms));
  const show = (el) => el && el.classList.add('is-in');

  function finish() {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    timers = [];
    off?.();
    parts.forEach(show);
    cash.textContent = signed(home ? gate : rep.week?.net || 0);
    if (table && !table.classList.contains('is-settled')) settle(false);
  }

  function play(root) {
    const hero = root?.querySelector('.hero');
    if (calm() || !root) { finish(); return; }
    root.classList.add('rnd-on');
    const skip = () => finish();
    root.addEventListener('pointerdown', skip, { once: true, capture: true });      // um toque em qualquer lugar mostra tudo; o toque segue valendo para o botão tocado
    off = () => root.removeEventListener('pointerdown', skip, { capture: true });
    // 1. o placar bate
    if (hero?.animate) {
      hero.querySelector('.score')?.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.32, 1.42, .5, 1)' });
    }
    // 3. a renda conta
    at(table ? 1350 : 380, () => { show(income); if (income) { const v = home ? gate : rep.week.net || 0; const fix = () => { cash.textContent = signed(v); }; cash.textContent = signed(0); tickMoney(cash, v, 620, fix); if (home) audio.ui('cash'); } });
    // 2. a tabela aparece como estava e anda para onde ficou
    at(320, () => show(table));
    at(720, () => { if (table) { settle(true); if (!first && moved) audio.ui(moved > 0 ? 'good' : 'deny'); } });
    // 4. o recado
    at(income ? 2050 : 1500, () => show(note));
    at(income ? 2600 : 2050, finish);
  }

  return { income, table, note, play, skip: finish };
}

/** Conta dinheiro de 0 até v no texto, com sinal e formato de moeda (motion.count escreve o número cru). */
function tickMoney(el, v, ms, end) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    if (!el.isConnected) return;
    el.textContent = signed(v * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step); else end();
  };
  requestAnimationFrame(step);
  setTimeout(end, ms + 90);
}
