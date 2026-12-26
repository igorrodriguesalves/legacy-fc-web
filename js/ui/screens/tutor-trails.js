// Trilhas do tutorial: o que o auxiliar mostra, na ordem. O motor está em tutor.js.
// Passo: { at: seletor ou lista (o primeiro que existir), title, text, tap (avança ao tocar no alvo), until(c) (avança quando o jogo mostra que foi feito),
//          show (lugar de goTo para "Me mostra"), mark (primeiro passo que este já cumpre, em guide.js), patient (espera calado até o alvo existir), skip(c) (não se aplica), sheet (pode aparecer sobre uma folha) }
// c: { ctx, state, sim, ask(nome, …), offer() }. Nome de marca, clube, veículo e jogador sai sempre daqui, nunca do texto.
import { money, moneyFull } from '../kit.js';
import { COACH, byMouse } from './guide.js';
import { keysOn } from '../keys.js';

const nick = (p) => p.nick || p.name;
const T = (id) => `[data-tutor="${id}"]`;
const CLOSE = () => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__head [aria-label="Fechar"]')].at(-1);
const paused = () => document.querySelector('[data-act="pause"]')?.getAttribute('aria-label') === 'Continuar';
const hurt = (c) => c.state.squad.filter((p) => p.injuredWeeks > 0).sort((a, b) => b.injuredWeeks - a.injuredWeeks)[0];
const deals = (c) => (c.ask('sponsorSlots') || []).reduce((n, x) => n + x.deals.length, 0);
const works = (c) => [...Object.values(c.state.buildings), ...Object.values(c.state.ventures || {})].some((b) => b.level > 0 || b.buildWeeksLeft > 0);
const master = (c) => (c.ask('sponsorOffers') || []).filter((o) => !o.blocked && !o.replaces).sort((a, b) => (b.slot === 'master') - (a.slot === 'master') || a.risks.length - b.risks.length || b.weekly - a.weekly)[0];
const sad = (c) => c.state.squad.filter((p) => !p.temp && p.morale < 42).sort((a, b) => a.morale - b.morale);
const court = (c) => { const d = c.ask('disciplineInfo'); return d && (d.pending.length > 0 || d.closedDoors > 0 || d.sectorBan > 0 || d.awayBan > 0 || d.touchlineBan > 0); };
const card = (c) => c.state.squad.find((p) => p.suspended > 0) || c.state.squad.find((p) => p.yellows === 2);
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
/** Força e fraqueza em uma linha. O olheiro também sabe dizer que não achou nada. */
export const scoutLine = (r) => {
  const none = (t) => !t || /^nenhum|^sem |^nada/i.test(t), [a] = r.strengths || [], [b] = r.weaknesses || [];
  return `${none(a) ? 'Nada assusta neles.' : `Cuidado: ${low(a)}.`} ${none(b) ? 'Não deixam buraco à vista: jogue com paciência.' : `Dá para explorar: ${low(b)}.`}`;
};
const names = (l) => { const n = l.slice(0, 2).map(nick); return l.length > 2 ? `${n.join(', ')} e mais ${l.length - 2}` : n.join(' e '); };
const worn = (c) => c.state.lineup.starters.map((id) => c.sim.playerById(c.state, id)).filter((p) => p && p.energy < 60).sort((a, b) => a.energy - b.energy);
const row = (c) => { const t = c.sim.leagueTable(c.state), i = t.findIndex((r) => r.teamId === 'club'), d = c.ask('divisionInfo'); return { t, i, me: t[i], safe: d?.relegate ? t.length - d.relegate : t.length }; };
/** Derrotas seguidas até agora, nesta temporada. */
export const slump = (c) => { const f = c.sim.recentForm(c.state, 'club', 99); let n = 0; while (n < f.length && f[f.length - 1 - n] === 'L') n++; return n; };
/** Na zona de rebaixamento, com o campeonato já andando. */
export const danger = (c) => { const r = row(c); return c.state.season.round >= 5 && r.i >= r.safe; };
const road = (c) => { const r = row(c); if (r.i < r.safe) return `Estamos em ${r.i + 1}º lugar.`; const n = r.t[r.safe - 1].pts - r.me.pts; return n > 0 ? `Faltam ${n} ${n === 1 ? 'ponto' : 'pontos'} para alcançar quem está fora da zona.` : 'Estamos empatados em pontos com quem está fora da zona.'; };
/** Nossa força contra a média dos adversários da divisão, e os setores que mais ficam atrás. */
export const gap = (c) => {
  const b = c.ask('promotionBrief');
  if (b) return { us: Math.round(b.squad.level), them: Math.round(b.league.level), text: b.text, fresh: b.preseason, weak: b.squad.sectors.filter((x) => x.gap < -0.5).sort((x, y) => x.gap - y.gap).map((x) => ({ pos: x.pos, name: x.label.charAt(0).toUpperCase() + x.label.slice(1), us: Math.round(x.level), them: Math.round(x.level - x.gap) })) };
  const us = c.ask('teamStrength', 'club'), all = c.state.teams.map((t) => c.ask('teamStrength', t.id)).filter(Boolean), avg = (k) => Math.round(all.reduce((n, x) => n + x[k], 0) / Math.max(1, all.length));
  const weak = [['DEF', 'def', 'Defesa'], ['MID', 'mid', 'Meio-campo'], ['ATT', 'atk', 'Ataque']].map(([pos, k, name]) => ({ pos, name, us: us[k], them: avg(k) })).filter((x) => x.us < x.them).sort((a, b) => (a.us - a.them) - (b.us - b.them));
  return { us: us.ovr, them: avg('ovr'), weak };
};
const goCash = { at: [T('caixa'), '#hud-money'], tap: true, title: 'Abra o caixa', show: 'finance:resumo' };

export const TRAILS = [
  { id: 'semana', icon: 'calendar-days', color: '#2f86d6', title: 'Sua primeira semana', about: 'Caixa, patrocínio, time e tática antes da estreia', next: 'jogo', auto: true,
    when: (c) => c.state.season.number === 1 && c.state.stats.played === 0 && !c.state.match,
    steps: [
      { title: `Prazer! Aqui é o ${COACH.nick}`, text: (c) => `Sou o auxiliar do ${c.state.club.name}. Em dois minutos eu te mostro a casa e estreamos juntos. Pode parar quando quiser.`, ok: 'Vamos lá', skipAll: 'Já sei jogar' },
      { ...goCash, text: (c) => `Este é o caixa: ${money(c.state.club.money)}. Tudo que entra e sai passa por ele. Toque aqui.` },
      { at: '.sheet--com [data-seg="patrocinios"]', tap: true, title: 'Tem marca na porta', show: 'finance:patrocinios', text: (c) => `${c.ask('sponsorOffers')?.length || 'Algumas'} propostas esperando. Toque em Patrocínios.`, skip: (c) => !c.ask('sponsorOffers')?.length },
      { at: (c) => { const o = master(c), card = o && `[data-offer="${o.id}"]`; return o && (innerHeight < 620 ? [`${card} .cm-facts`, card] : card); }, sheet: true, title: 'Leia antes de assinar', text: (c) => { const o = master(c); return `${o.brand.name} oferece ${moneyFull(o.weekly)} por semana. Olhe o prazo e as cláusulas: é ali que mora o risco.`; }, skip: (c) => !master(c), show: 'finance:patrocinios' },
      { at: (c) => { const o = master(c); return o && `[data-k="ok-${o.id}"]`; }, sheet: true, title: 'Gostou? Assine', until: (c, b) => deals(c) > b.deals, text: (c) => `Toque em ${document.querySelector(`[data-k="ok-${master(c)?.id}"]`)?.textContent.trim() || 'Assinar'} e confirme. Se quiser pensar mais, pule este passo: a proposta não some hoje.`, skip: (c) => !master(c), show: 'finance:patrocinios' },
      { at: CLOSE, tap: true, sheet: true, quiet: true, title: 'Feche a folha', text: (c, b) => `${deals(c) ? 'Contrato assinado: o dinheiro entra toda semana.' : 'As propostas ficam aqui, sem pressa.'} Vamos ver o time.`, skip: () => !document.querySelector('.sheet--com') },
      { at: '#tab-squad', tap: true, title: 'O seu elenco', text: 'Toque em Elenco para ver quem joga.', show: 'squad:lineup' },
      { at: ['.squad-pitch', '.pitch'], mark: 'lineup', title: 'Os onze', text: 'O número é a força. Barra verde é energia; azul, ritmo de jogo. As linhas mostram quem já se entende. Toque numa camisa quando quiser trocar.', show: 'squad:lineup' },
      { at: '.segwrap [data-seg="tactics"]', tap: true, title: 'Agora, o jeito de jogar', text: 'Toque em Tática.', show: 'squad:tactics' },
      { at: () => (innerHeight < 620 ? ['.tcard__fit', '.tcard'] : ['.tcard', '.tboard']), mark: 'tactics', title: 'Tática tem troco', text: 'Toda escolha ganha de um lado e paga do outro. O número diz quanto ela casa com o elenco. Mais abaixo, o olheiro dá a sugestão dele.', show: 'squad:tactics' },
      { at: '#tab-match', tap: true, title: 'Hora do jogo', text: 'Toque em Jogo.', show: 'match' },
      { at: '.scout', title: 'O que o olheiro viu', text: (c) => { const r = c.ask('scoutReport'); return r ? `${r.opponent.name}. ${scoutLine(r)}` : 'Aqui sai o ponto forte e o ponto fraco do adversário.'; }, show: 'match:scout' },
      { at: '[data-act="play"]', until: (c) => !!c.state.match || c.state.stats.played > 0, title: 'Bola rolando', text: 'Toque em Jogar. Eu fico do seu lado no banco.', show: 'match' },
    ] },

  { id: 'jogo', icon: 'play', color: '#dc3f55', title: 'O primeiro jogo', about: 'Pausar, trocar, intervalo e fechar a rodada', inMatch: true,
    when: (c) => c.state.stats.played === 0 && !!c.state.match,
    steps: [
      { at: '[data-act="pause"]', tap: true, until: paused, patient: true, title: 'Primeiro, pare o relógio', text: 'Toque na pausa. O jogo espera você pensar.' },
      { at: ['.livehead:not([hidden])', '.board__main', '.board'], title: 'Placar e tempo', text: 'A linha embaixo mostra quanto falta. No campo, o placar entra no gol, no começo e no fim: toque no gramado quando quiser conferir.', patient: true },
      { at: ['[data-act="scenes"]', '.viewbar'], patient: true, title: 'A câmera acompanha', text: 'O jogo corre visto de cima, fecha quando o ataque chega e desce ao gramado na bola parada e na defesa decisiva. Nas cenas, toque para pular. Este botão desliga todas.' },
      { at: '[data-act="sub"]', tap: true, title: 'Vamos treinar uma troca', text: (c) => `Você tem ${c.state.match?.subsLeft ?? 5} trocas. Toque em Trocar. Se não quiser mexer agora, pule.`, skip: (c) => !c.state.match?.subsLeft, patient: true },
      { at: [T('sai'), '.swap[data-step="out"] .swap__p--out .campo', '.swap__p--out'], sheet: true, until: (c, b) => c.state.match?.subsLeft < b.subs || !document.querySelector('.sheet-layer:not(.is-closing)') || !!document.querySelector('.swap[data-step="in"]'), title: 'Quem sai?', text: 'Escolha o mais cansado: barra de energia curta. Toque nele.' },
      { at: [T('entra'), '[data-act="swap-ok"]'], sheet: true, until: (c, b) => c.state.match?.subsLeft < b.subs || !document.querySelector('.sheet-layer:not(.is-closing)'), title: 'Quem entra?', text: 'O melhor da posição já vem marcado, e dá para escolher outro na lista. Confirme aqui.' },
      { at: [':has(> [data-act="auto-subs"])', '[data-act="auto-subs"]'], patient: true, title: 'Se preferir, eu cuido', text: 'Ligue esta chave e eu faço as trocas: lesão, cansaço e risco de expulsão. Cada uma aparece nos lances, e dá para desligar quando quiser.', skip: (c) => typeof c.sim.setAutoSubs !== 'function' },
      { at: '.livebar .segmented', patient: true, title: 'Velocidade', text: 'Acelere quando o jogo estiver resolvido. No aperto, volte para o 1×.' },
      { at: '[data-act="pause"]', tap: true, until: (c) => !paused(), patient: true, title: 'Solte o jogo', text: 'Toque de novo para a bola voltar a rolar. No intervalo eu te chamo.' },
      { at: ['.sheet [data-act="team-talk"]', '.sheet .talks'], sheet: true, patient: true, title: 'Conversa do intervalo', text: 'O grupo ouve uma fala só, e ela vale o segundo tempo inteiro. Toque para falar e escolha o tom pelo placar. Se preferir, siga sem falar.', until: (c) => !!c.state.match?.teamTalk?.half, skip: (c) => c.state.match?.half === 2 || c.state.match?.finished || c.state.match?.teamTalk?.half },
      { at: '[data-act="close"]', until: (c) => !c.state.match, patient: true, title: 'Fechar a rodada', text: 'Aqui as contas batem: entra a renda, saem os salários e as obras andam.' },
      { at: '.fins', patient: true, title: 'O saldo da semana', text: (c) => { const w = c.state.finance.history[0]; return w ? `A semana fechou em ${w.net >= 0 ? '+' : ''}${moneyFull(w.net)}. Fora de casa não tem bilheteria: guarde um pouco.` : 'Olhe sempre o saldo antes de gastar.'; } },
      { at: '[data-act="continue"]', tap: true, patient: true, title: 'Vida que segue', text: 'Toque em Continuar. A próxima semana já começou.' },
      { title: 'Agora é com você, treinador', text: `Quando bater dúvida, toque no meu rosto, no canto do painel. Assunto novo, eu apareço e ofereço uma mão.`, ok: 'Deixa comigo' },
    ] },

  { id: 'obra', icon: 'hammer', color: '#d98412', title: 'A primeira obra', about: 'Custo, prazo e o que muda', place: 'club',
    when: (c) => c.state.stats.played >= 1 && !works(c) && c.state.club.money > 0,
    steps: [
      { at: '#work-stadium', title: 'As obras do clube', text: 'O estádio vende ingresso, a academia devolve energia, o campo de treino faz o elenco evoluir.', show: 'club:works' },
      { at: '#work-gym', tap: true, title: 'Abra uma delas', text: 'Toque na Academia para ver o que muda.', show: 'club:works' },
      { at: '.sheet .work-facts', sheet: true, title: 'Três números', text: 'Custo na hora, prazo em semanas e manutenção toda semana, para sempre. É a manutenção que quebra clube.', skip: () => !document.querySelector('.sheet .work-facts') },
      { at: '.sheet .sheet__actions .btn--primary', sheet: true, until: works, title: 'Quando quiser, é aqui', text: (c) => `O caixa tem ${money(c.state.club.money)}. Construa agora ou pule: a obra não foge.` },
    ] },

  { id: 'mercado', icon: 'arrow-left-right', color: '#2f78dc', title: 'Contratar e vender', about: 'Preço, salário, encaixe e quem fica triste', place: 'market',
    when: (c) => !c.state.season.over,
    steps: [
      { at: '#tab-market', tap: true, title: 'O mercado', text: 'Toque em Mercado.', skip: () => document.querySelector('#tab-market')?.hasAttribute('aria-current'), show: 'market' },
      { at: '[data-listing]', tap: true, title: 'Jogador à venda', text: 'Verde em "Titular +" quer dizer que ele melhora o time hoje. Toque em um para ver a ficha.', show: 'market' },
      { at: ['.sheet .fitlist', '.sheet .pcard'], sheet: true, title: 'Encaixe', text: 'Reforço chega sem entrosamento. Veja se a posição é carente antes de olhar a força.' },
      { at: '.sheet .sheet__actions .btn--primary', sheet: true, title: 'O preço é só o começo', text: 'O valor sai do caixa hoje; o salário sai toda semana. Se for contratar, é aqui.' },
      { at: CLOSE, tap: true, sheet: true, quiet: true, title: 'Feche a ficha', text: 'Agora, o outro lado do balcão.', skip: () => !document.querySelector('.sheet-layer:not(.is-closing)') },
      { at: '[data-act="sell"]', tap: true, title: 'Vender', text: 'Toque aqui para ver o elenco e escolher quem pode sair.', show: 'market' },
      { at: '.prow', title: 'Pense em três coisas', text: 'Há reserva na posição? Ele tem amigo no time? Vender por conta própria paga menos que o valor dele; proposta de outro clube pode pagar mais.', show: 'squad:list' },
    ] },

  { id: 'patrocinio', icon: 'handshake', color: '#2a9d6e', title: 'Patrocínio sem susto', about: 'Contrapartida, multa e contraproposta', place: 'patrocinios',
    when: (c) => c.state.stats.played >= 1 && (c.ask('sponsorOffers') || []).length > 0,
    steps: [
      { ...goCash, text: 'Os contratos ficam dentro do caixa.', skip: () => !!document.querySelector('.sheet--com') },
      { at: '.sheet--com [data-seg="patrocinios"]', tap: true, title: 'Patrocínios', text: 'Toque aqui.', show: 'finance:patrocinios', skip: () => document.querySelector('.sheet--com [data-seg="patrocinios"]')?.getAttribute('aria-pressed') === 'true' },
      { at: '.cm-offer .cm-facts', sheet: true, title: 'Prazo e bônus', text: 'Contrato longo paga mais e prende. Bônus só entra se o time ganhar, subir ou for campeão.', show: 'finance:patrocinios' },
      { at: '.cm-offer .cm-chips', sheet: true, title: 'A contrapartida', text: 'Amarelo é cláusula: meta de colocação, exclusividade, imagem, rebaixamento. Quem não cumpre recebe menos ou perde o contrato.', show: 'finance:patrocinios' },
      { at: '.cm-offer [data-k^="counter-"]', sheet: true, title: 'Dá para negociar', text: 'É uma tentativa por proposta. A marca pode topar, manter ou desistir. Com credibilidade alta, a chance melhora.', show: 'finance:patrocinios' },
      { title: 'E a multa?', sheet: true, text: (c) => { const o = (c.ask('sponsorOffers') || []).find((x) => x.penalty > 0); return o ? `Trocar ${o.replaces.brand.name} por ${o.brand.name} custa ${moneyFull(o.penalty)} de multa. Só vale se a diferença cobrir isso em poucas semanas.` : 'Romper contrato antes do prazo tem multa e queima o nome do clube. Na dúvida, prefira o contrato de uma temporada.'; } },
    ] },

  { id: 'socios', icon: 'id-card', color: '#12989a', title: 'Sócios e negócios', about: 'Renda que entra até fora de casa', place: ['socios', 'negocios'],
    when: (c) => !!c.ask('membersInfo'),
    steps: [
      { at: '.sheet--com [data-seg="socios"]', tap: true, title: 'Sócios', text: 'Toque aqui.', show: 'finance:socios', skip: () => document.querySelector('.sheet--com [data-seg="socios"]')?.getAttribute('aria-pressed') === 'true' },
      { at: '.sheet--com .sheet__body .card', sheet: true, title: 'Sócio-torcedor', text: (c) => { const m = c.ask('membersInfo'); return `${m.count === 1 ? 'Temos 1 sócio' : `Temos ${m.count.toLocaleString('pt-BR')} sócios`} a ${moneyFull(m.price)} por mês. Preço alto espanta, e quem sai demora a voltar.`; }, show: 'finance:socios' },
      { at: '.sheet--com [data-seg="negocios"]', tap: true, title: 'Negócios', text: 'Agora toque em Negócios.', show: 'finance:negocios' },
      { at: '.sheet--com .com-grid > *', sheet: true, title: 'Bar, loja, museu…', text: 'Compare a renda prevista com o custo e a manutenção. Se demora demais para se pagar, o dinheiro rende mais no estádio.', show: 'finance:negocios' },
    ] },

  { id: 'lesao', icon: 'heart-pulse', color: '#dc3f72', title: 'A primeira lesão', about: 'Quem entra e como evitar a próxima', place: 'club', when: (c) => !!hurt(c),
    steps: [
      { title: 'Perdemos um', text: (c) => { const p = hurt(c); return p ? `${nick(p)} está fora por ${p.injuredWeeks} ${p.injuredWeeks === 1 ? 'rodada' : 'rodadas'}. Vamos ver quem entra.` : 'Lesão acontece. Vamos ver como o time se arruma.'; } },
      { at: '#tab-squad', tap: true, title: 'Elenco', text: 'Toque em Elenco.', show: 'squad:lineup', skip: () => !!document.querySelector('.segwrap') },
      { at: ['.tok--out', '.squad-pitch', '.pitch'], title: 'Troque aqui', text: 'Machucado aparece apagado. Toque na camisa e escolha outro da mesma posição.', show: 'squad:lineup' },
      { at: '.segwrap [data-seg="training"]', tap: true, title: 'E a próxima?', text: 'A maioria das lesões vem do cansaço. Toque em Treino.', show: 'squad:training' },
      { at: '.loadparts', title: 'Carga da semana', text: 'Muito laranja aqui é aviso. Alivie o treino, rode o time e, quando der, construa o departamento médico.', show: 'squad:training' },
    ] },

  { id: 'cartao', icon: 'rectangle-vertical', color: '#c98d12', title: 'Cartão e suspensão', about: 'Pendurado, suspenso e quem cobre', place: ['club', 'match'], when: (c) => !!card(c),
    steps: [
      { title: 'Olho no cartão', text: (c) => { const p = card(c); return !p ? 'Três amarelos tiram o jogador de uma rodada.' : p.suspended > 0 ? `${nick(p)} está suspenso: fica fora por ${p.suspended} ${p.suspended === 1 ? 'rodada' : 'rodadas'}.` : `${nick(p)} está pendurado. No terceiro amarelo, fica fora da rodada seguinte.`; } },
      { at: '#tab-squad', tap: true, title: 'Elenco', text: 'Toque em Elenco.', show: 'squad:list', skip: () => !!document.querySelector('.segwrap') },
      { at: '.segwrap [data-seg="list"]', tap: true, title: 'A lista', text: 'Toque em Elenco, aqui em cima.', show: 'squad:list' },
      { at: (c) => { const p = card(c); return p && `[data-player="${p.id}"]`; }, title: 'Ele está marcado', text: 'O cartão aparece ao lado do nome. Antes de jogo grande, poupe quem está pendurado.', show: 'squad:list' },
    ] },

  { id: 'tribunal', icon: 'gavel', color: '#7b5cd6', title: 'O clube no tribunal', about: 'Processo, sentença e recurso', place: 'club', when: court,
    steps: [
      { title: 'Chegou intimação', text: (c) => { const d = c.ask('disciplineInfo'); return d?.pending[0]?.text || d?.lines[0] || 'Confusão na arquibancada e bronca no juiz podem virar processo.'; } },
      { at: '#open-court', tap: true, title: 'Veja o caso', text: 'Toque aqui.', show: 'court' },
      { at: ['.mw-case', '.mw-pun', '.mw-clean'], sheet: true, title: 'Prazo é tudo', text: 'O julgamento sai em algumas rodadas. Depois da sentença, você tem uma rodada para recorrer: pode cair, ficar igual ou piorar.', show: 'court' },
      { title: 'O que mais dói', sheet: true, text: 'Portões fechados: renda zero e estádio mudo. Com processo aberto, segure o caixa e converse com a organizada.' },
    ] },

  { id: 'manchete', icon: 'newspaper', color: '#5d7fa8', title: 'A primeira manchete', about: 'Pressão, badalação e quem fala de você', place: 'club', when: (c) => (c.ask('pressFeed') || []).length > 0 && c.state.stats.played >= 1,
    steps: [
      { at: '#open-press', tap: true, title: 'Você virou assunto', text: (c) => { const f = c.ask('pressFeed')?.[0]; return f ? `Saiu em ${f.outletName}: "${f.title}". Toque para ler.` : 'Toque para ler o que falam do clube.'; }, show: 'press' },
      { at: ['.pr-thermos', '.pr-thermo'], sheet: true, title: 'Dois termômetros', text: (c) => { const p = c.ask('pressInfo'); return p ? `Pressão em ${Math.round(p.pressure)}, badalação em ${Math.round(p.hype)}. Pressão alta corrói a diretoria; badalação puxa público e patrocínio.` : 'Pressão corrói a diretoria; badalação puxa público e patrocínio.'; }, show: 'press:veiculos' },
      { at: 'button[data-aba="veiculos"]', tap: true, sheet: true, title: 'Quem cobre o clube', text: 'Cada veículo tem o seu tom e a sua boa vontade. Toque para conhecer.', show: 'press:veiculos' },
      { title: 'Regra de vestiário', sheet: true, text: 'Não compre briga com todo mundo. Veículo de mal com o clube conta pior a mesma vitória.' },
    ] },

  { id: 'coletiva', icon: 'mic', color: '#a05be0', title: 'A primeira coletiva', about: 'Cada resposta tem troco', place: ['club', 'match'], when: (c) => c.ask('conferenceInfo')?.remaining > 0,
    steps: [
      { title: 'Te chamaram para falar', text: (c) => { const r = c.ask('conferenceInfo'); return r ? `São ${r.questions.length} perguntas. A primeira é de ${r.questions[0].outletName}. Respire antes de responder.` : 'Quando houver jogo grande ou crise, a imprensa chama.'; } },
      { at: '#open-conference', tap: true, title: 'Entre na sala', text: 'A sala abre pela tela de Jogo ou pela Imprensa. Toque em Falar.', show: 'conference' },
      { at: '.pr-answers', sheet: true, title: 'Leia a linha de baixo', text: 'Ela diz quem gosta e quem não gosta de cada resposta. Repetir o mesmo tom perde a graça, e o preço continua.', show: 'conference' },
      { title: 'As perigosas', sheet: true, text: 'Provocar o rival dá força para ele. Reclamar do juiz pode virar processo. As duas agradam à torcida: escolha a hora.' },
    ] },

  { id: 'classico', icon: 'swords', color: '#d9502b', title: 'O primeiro clássico', about: 'Arquibancada, juiz e preleção', place: ['club', 'match'], when: (c) => !!c.ask('matchStakes')?.derby && !c.state.match,
    steps: [
      { title: 'É clássico', text: (c) => { const n = c.sim.nextFixture(c.state); return n ? `Vem aí ${n.opponent.name}. Casa mais cheia, arquibancada mais quente e mais chance de confusão.` : 'Clássico enche a casa e esquenta a arquibancada.'; } },
      { at: '#tab-match', tap: true, title: 'Vamos ao jogo', text: 'Toque em Jogo.', show: 'match', skip: () => !!document.querySelector('.playbar') },
      { at: '.mw-ref', title: 'Quem apita', text: (c) => { const r = c.ask('refereeInfo'); return r ? `${r.name}. ${r.text}` : 'Conheça o estilo do árbitro antes de escolher a marcação.'; }, skip: (c) => !c.ask('refereeInfo'), show: 'match' },
      { at: ['.panel [data-act="team-talk"]', '.panel .talks'], title: 'Preleção', text: 'Uma fala só, com o grupo à sua frente. Jogo parelho pede fogo; favorito pede seriedade; time abatido pede calma.', show: 'match', skip: (c) => !c.ask('teamTalkOptions', 'pre')?.length },
    ] },

  { id: 'vestiario', icon: 'frown', color: '#c25db4', title: 'Crise no vestiário', about: 'Achar o motivo e conversar', place: ['club', 'locker'], when: (c) => sad(c).length >= 3 || sad(c)[0]?.morale < 28,
    steps: [
      { title: 'O clima azedou', text: (c) => { const l = sad(c); return l.length ? `${l.slice(0, 2).map(nick).join(' e ')} ${l.length > 1 ? 'andam insatisfeitos' : 'anda insatisfeito'}. Isso pega nos outros se ninguém fizer nada.` : 'Quando alguém se irrita, os amigos compram a briga.'; } },
      { at: '#tab-squad', tap: true, title: 'Elenco', text: 'Toque em Elenco.', show: 'squad:locker', skip: () => !!document.querySelector('.segwrap') },
      { at: '.segwrap [data-seg="locker"]', tap: true, title: 'Vestiário', text: 'Toque em Vestiário.', show: 'squad:locker' },
      { at: '.smap', title: 'Quem se dá com quem', text: 'Linha boa é parceria, linha vermelha é atrito. Toque no rosto fechado e abra a ficha dele.', show: 'squad:locker' },
      { title: 'O remédio', text: (c) => `Na ficha está o motivo. São ${c.state.talks?.max ?? 3} conversas por semana: escolha pela personalidade. Só prometa minutos que você vai dar.` },
    ] },

  { id: 'acesso', icon: 'trending-up', color: '#23933f', title: 'Divisão nova', about: 'O nível mudou: onde reforçar antes da estreia', place: 'club', strong: true, when: (c) => c.moved() > 0,
    steps: [
      { title: 'Subimos!', text: (c) => { const g = gap(c); return g.text || `O nível é outro. Força média dos adversários: ${g.them}. A nossa: ${g.us}. ${g.weak.length ? 'Vamos reforçar antes da estreia.' : 'Dá para encarar, com o elenco inteiro.'}`; } },
      { at: (c) => { const w = gap(c).weak[0]; return w && `.segmented[aria-label="Filtrar por posição"] [data-seg="${w.pos}"]`; }, tap: true, press: true, show: 'market', title: 'Onde mais falta', skip: (c) => !gap(c).weak.length,
        text: (c) => { const [a, b] = gap(c).weak; return a ? `${a.name}: ${a.us} contra ${a.them} da média deles.${b ? ` Depois, ${b.name.toLowerCase()}: ${b.us} contra ${b.them}.` : ''} Toque para ver quem está à venda.` : ''; } },
      { at: '[data-listing]', title: 'Escolha com calma', show: 'market', text: (c) => `O caixa tem ${money(c.state.club.money)}. Verde em "Titular +" é quem melhora o time.${gap(c).fresh ? ' Quem chega antes da estreia já entra mais entrosado.' : ' Reforço bom cabe na folha.'}` },
      { title: 'Pés no chão', text: (c) => { const o = c.ask('objectives'); return `Meta da diretoria: ${o ? low(o.text) : 'ficar na divisão'}. Oscilar no começo faz parte. Se apertar, eu trago um plano.`; }, ok: 'Vamos juntos' },
    ] },

  { id: 'recuperacao', icon: 'life-buoy', color: '#d9652b', title: 'Plano de recuperação', about: 'Descanso, tática e conversa, nesta ordem', place: ['club', 'match'], again: 6,
    when: (c) => !c.state.season.over && c.state.stats.played >= 3 && (slump(c) >= 3 || danger(c)),
    steps: [
      { title: 'Fase ruim passa', text: (c) => `${slump(c) < 3 ? 'A tabela apertou, mas dá para sair.' : `Foram ${slump(c)} derrotas seguidas, e isso tem conserto.`} ${road(c)} Vamos por partes.`, ok: 'Vamos lá' },
      { at: ['[data-act="rotate"]', '[data-act="auto"]'], show: 'squad:lineup', title: 'Primeiro, as pernas', skip: (c) => !worn(c).length, text: (c) => `${names(worn(c))} ${worn(c).length > 1 ? 'estão cansados' : 'está cansado'}. Ponha gente inteira nas vagas deles neste jogo.` },
      { at: ['.tcard', '.tboard'], show: 'squad:tactics', title: 'Depois, o adversário', skip: (c) => !c.ask('scoutReport'), text: (c) => { const r = c.ask('scoutReport'); return `${r.opponent.name}: ${low(r.styleText)}. ${scoutLine(r)} Mais abaixo, o olheiro traz a tática pronta para aplicar.`; } },
      { at: (c) => { const p = sad(c)[0]; return p && ['.smap', `[data-player="${p.id}"]`]; }, show: 'squad:locker', title: 'Por fim, o vestiário', skip: (c) => !sad(c).length, text: (c) => `${names(sad(c))} ${sad(c).length > 1 ? 'estão' : 'está'} de cara fechada. Abra a ficha e converse: ouvir já ajuda.` },
      { title: 'Um jogo de cada vez', text: 'Uma vitória muda o ambiente. Segure gasto grande até lá, e me chame quando quiser rever o plano.', ok: 'Combinado' },
    ] },

  { id: 'queda', icon: 'sprout', color: '#2a9d6e', title: 'Recomeço', about: 'O caminho de volta', place: 'club', strong: true, when: (c) => c.moved() < 0,
    steps: [
      { title: 'Vamos voltar', text: (c) => { const g = gap(c), d = c.ask('divisionInfo'); return `Divisão agora: ${c.sim.DIVISIONS[c.state.season.division].name}. Força média deles: ${g.them}. A nossa: ${g.us}.${d?.promote ? ` ${d.promote === 1 ? 'Sobe o primeiro' : `Sobem os ${d.promote} primeiros`}.` : ''} ${g.us >= g.them ? 'O time tem bola para subir.' : 'Com dois ou três acertos, dá.'}`; } },
      { ...goCash, text: 'Primeiro, a casa em ordem. Veja a previsão da semana: a folha caiu, e a renda também.' },
      { title: 'O caminho', sheet: true, text: 'Fique com quem quer jogar, venda quem quer sair e comece forte: vitória cedo traz a torcida de volta.', ok: 'Vamos juntos' },
    ] },

  { id: 'conversa', icon: 'messages-square', color: '#c25db4', title: 'Conversa com jogador', about: 'O que dizer a cada um', place: 'locker', when: (c) => c.state.stats.played >= 1 && !c.state.squad.some((p) => p.lastTalk) && !!c.ask('talkOptions', c.state.squad[0].id),
    steps: [
      { at: ['.smap', '.prow'], show: 'squad:locker', title: 'Leia os rostos', text: 'Cada rosto mostra o ânimo. Toque em alguém para abrir a ficha: lá está o motivo.' },
      { at: [T('conversa')], sheet: true, title: 'Escolha a fala', show: (c) => `player:${(sad(c)[0] || c.state.squad[0]).id}:conversa`, text: 'O que funciona depende do jeito dele. Elogio merecido anima, cobrança sem motivo pesa, e promessa tem prazo.' },
      { title: 'Conversa se gasta', sheet: true, text: (c) => `São ${c.state.talks?.max ?? 3} por semana. Guarde para quem está de cara fechada ou vai decidir o jogo.` },
    ] },

  { id: 'rodizio', icon: 'refresh-cw', color: '#12989a', title: 'Rodízio sem perder o ritmo', about: 'Poupar, dar chance e rodar o time', place: ['lineup', 'training'], when: (c) => worn(c).length >= 3,
    steps: [
      { title: 'Perna também se gasta', text: (c) => `${names(worn(c))} ${worn(c).length > 1 ? 'precisam' : 'precisa'} de folga. Quem joga cansado rende menos e se machuca mais.` },
      { at: ['[data-act="rotate-all"]', T('rodizio'), '[data-act="rotate"]', '[data-act="auto"]'], show: 'squad:lineup', title: 'Rode o time', text: 'Eu sugiro quem sai e quem entra. Um toque roda o time; em "Um por um" você poupa ou dá chance a cada jogador.' },
      { at: '.segwrap [data-seg="training"]', tap: true, show: 'squad:training', title: 'E o treino', text: 'Toque em Treino.' },
      { at: ['[data-focus="rest"]', '.loadparts'], show: 'squad:training', title: 'Descanso tem troco', text: 'Uma semana leve devolve energia. Repetir toda semana tira ritmo de jogo, e o time entra frio. Use quando a perna pedir.' },
    ] },

  { id: 'virada', icon: 'flag', color: '#5d7482', title: 'Fim de temporada', about: 'O que resolver antes de virar', place: 'club', when: (c) => !!c.state.season.over,
    steps: [
      { title: 'Antes de virar a página', text: (c) => { const s = c.state.season.summary; return s ? `Terminamos em ${s.position}º. O prêmio de ${moneyFull(s.prize)} cai na virada.` : 'A temporada acabou.'; } },
      { at: '#tab-squad', tap: true, title: 'Contratos', text: 'Toque em Elenco: quem está no último ano sai de graça se você não renovar.', show: 'squad:list', skip: () => !!document.querySelector('.segwrap') },
      { at: '.segwrap [data-seg="list"]', tap: true, title: 'A lista', text: 'Toque em Elenco, aqui em cima.', show: 'squad:list' },
      { at: '[data-filter="contract"]', tap: true, title: 'Só os que vencem', text: 'Toque neste filtro. Abra a ficha, vá em Contrato e renove quem interessa.', show: 'squad:list' },
      { at: '#tab-match', title: 'Aí sim', text: 'Contratos resolvidos? Em Jogo você começa a próxima temporada. Chegam garotos da base e a tabela nova.' },
    ] },

  { id: 'progresso', icon: 'cloud-upload', color: '#2f86d6', title: 'Levar o jogo com você', about: 'Exportar e importar em outro aparelho', place: 'club', when: (c) => c.state.stats.played >= 5,
    steps: [
      { at: '#hud-settings', tap: true, title: 'Ajustes', text: 'O jogo salva sozinho. Para levar a outro aparelho, toque na engrenagem.', show: 'settings' },
      { at: '#backup-export', sheet: true, title: 'Exportar', text: 'Copia o jogo em forma de texto. É um retrato do momento: o que vier depois não entra.', show: 'settings:#progress-card' },
      { at: '#backup-import', sheet: true, title: 'Importar', text: 'No aparelho novo, toque aqui e cole. O clube que estiver lá é substituído: confira antes.', show: 'settings:#progress-card' },
    ] },

  { id: 'dilema', icon: 'split', color: '#b8622d', title: 'Decisão na mesa', about: 'Custo, efeito e sorte de cada saída', place: 'club', when: () => false,
    steps: [{ title: 'Quando perguntarem', text: 'Toda decisão mostra o efeito embaixo de cada saída. Na dúvida, toque no meu rosto ali em cima: eu explico uma por uma e quanto sobra no caixa.' }] },

  { id: 'computador', icon: 'keyboard', color: '#5d6fd8', title: 'No computador', about: 'Mouse, teclado e atalhos', place: 'club', desk: true, when: (c) => byMouse() && c.state.stats.played >= 1,
    steps: [
      { title: 'Mão no teclado', text: 'Espaço toca o jogo para a frente: continua, joga e, na partida, pausa. De 1 a 5 você troca de tela. Aqui comigo, Enter avança e Esc me dá um descanso.', skip: () => !keysOn() },
      { title: 'Durante a partida', text: 'S abre a substituição, V troca a câmera e R liga o replay. Os números 1, 2 e 4 mudam a velocidade.', skip: () => !keysOn() },
      { title: 'Mouse na maquete', text: 'Arrastar move, o botão direito gira e a roda aproxima. Dois cliques numa obra levam você até ela.' },
      { title: 'Esqueceu? Aperte ?', text: 'A tecla ? abre a lista inteira. A letra A me chama. Experimente a ? agora.', until: () => !!document.querySelector('.keys'), skip: () => !keysOn() },
    ] },

  { id: 'ajustes', icon: 'sliders-horizontal', color: '#7a5bea', title: 'Som e tela do seu jeito', about: 'Volume, fone e tela dividida', place: 'club', when: (c) => c.state.stats.played >= 3,
    steps: [
      { at: '#hud-settings', tap: true, title: 'Ajustes', text: 'Toque na engrenagem.', show: 'settings' },
      { at: '.sheet .screens', sheet: true, title: 'Tela', text: 'No automático, ela se divide sozinha quando você abre ou gira o aparelho. Aqui você escolhe na mão.', show: 'settings:.screens' },
      { at: ['#set-output-fone', '#set-output-headphones', '.sheet .slider'], sheet: true, title: 'Som', text: 'Diga se ouve no alto-falante ou no fone: o som muda para cada um. Os volumes ficam logo acima.', show: 'settings:.slider' },
      { at: '#set-tips', sheet: true, title: 'E eu?', text: 'Se quiser silêncio, desligue as minhas dicas aqui. Sem mágoa.', show: 'settings:#set-tips' },
    ] },
];
export const trailById = (id) => TRAILS.find((t) => t.id === id) || null;
/** Retrato de quando o passo começa, para saber o que mudou. */
export const snapshot = (c) => ({ deals: deals(c), subs: c.state.match?.subsLeft ?? 0 });
