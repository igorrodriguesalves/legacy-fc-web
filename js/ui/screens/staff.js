// Gente do clube na interface: o cartão da aba Clube e a folha com cada pessoa. Quem é quem vem de staffInfo (js/sim/staff.js);
// aqui só se escolhe a cara do dia, pelo que as consultas da simulação já dizem. Nada disto muda o jogo.
import { h, icon, openSheet, ask } from '../kit.js';
import { staffFace } from '../portrait.js';

/** A cara de cada um hoje: o conselho pela confiança, a médica pelo departamento cheio, o roupeiro pelo clima do grupo. */
export function staffMood(ctx, m) {
  const st = ctx.state, squad = (st.squad || []).filter((p) => !p.temp), avg = (k) => (squad.length ? squad.reduce((s, p) => s + (p[k] ?? 60), 0) / squad.length : 60);
  switch (m.role) {
    case 'chair': { const c = ask(ctx, 'objectives')?.confidence ?? st.board?.confidence ?? 60; return c < 30 ? 'angry' : c < 45 ? 'upset' : c >= 72 ? 'happy' : 'serious'; }
    case 'doctor': { const n = squad.filter((p) => p.injuredWeeks > 0).length; return n >= 3 ? 'tired' : n ? 'serious' : 'neutral'; }
    case 'fitness': { const e = avg('energy'); return e < 55 ? 'upset' : e >= 82 ? 'happy' : 'neutral'; }
    case 'kitman': { const v = avg('morale'); return v < 40 ? 'sad' : v >= 66 ? 'happy' : 'neutral'; }
    case 'press': { const p = ask(ctx, 'pressInfo')?.pressure ?? 30; return p >= 70 ? 'tired' : p >= 50 ? 'wary' : 'happy'; }
    case 'gate': return 'happy';
    case 'scout': return 'wary';
    case 'youth': return 'happy';
    default: return 'neutral';
  }
}

/** Cartão da aba Clube: os rostos em fila e um toque para conhecer cada um. null em save sem a gente do clube. */
export function staffCard(ctx) {
  const P = ask(ctx, 'staffInfo')?.people || [];
  if (!P.length) return null;
  const faces = P.slice(0, 6).map((m) => staffFace(m, { size: 32, mood: staffMood(ctx, m) })).filter(Boolean);
  return h('button', { class: 'card row row--tap rf-crew', type: 'button', id: 'open-staff', onClick: () => openStaff(ctx) },
    faces.length ? h('span', { class: 'rf-stack', 'aria-hidden': 'true' }, faces) : h('span', { class: 'tile', style: { '--tile': '#2f78dc' } }, icon('users', 21)),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, 'Gente do clube'), h('span', { class: 'row__sub' }, `${P[0].nick}, ${P[2].nick} e mais ${P.length - 2}`)), icon('chevron-right', 18));
}

/** Folha com todo mundo: rosto, como o clube chama, cargo, o jeito e o que faz. */
export function openStaff(ctx) {
  const info = ask(ctx, 'staffInfo'), P = info?.people || [];
  if (!P.length) return null;
  return openSheet({
    title: 'Gente do clube',
    content: h('div', { class: 'stack' }, h('p', { class: 'muted' }, info.text),
      h('div', { class: 'rf-people' }, P.map((m) => h('article', { class: 'card rf-who', dataset: { staff: m.role } },
        staffFace(m, { size: 64, mood: staffMood(ctx, m), label: `${m.nick}, ${m.roleLabel}` }) || h('span', { class: 'tile', style: { '--tile': m.color } }, icon(m.icon, 21)),
        h('div', null, h('strong', null, m.nick), h('span', { class: 'rf-who__r', style: { '--c': m.color } }, icon(m.icon, 13), m.roleLabel),
          h('p', null, m.way), h('small', null, m.bio), h('small', { class: 'rf-who__n' }, `${m.name}, ${m.age} anos`)))))),
  });
}
