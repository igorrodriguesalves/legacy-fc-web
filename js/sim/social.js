// Vestiário: moral com motivo, papéis, capitão, conversas e preleção.
import { FORMATIONS, LIFE, PLAYER_TEAM_ID, ROLES } from './constants.js';
import { chance, hashString } from './rng.js';
import { addNews, clamp, fail, round2 } from './util.js';
import { affinity, bondCeiling, bondOf, changeBond, FRIEND, relation, RIFT, socialOf } from './bonds.js';
import { develop, has, marketWage } from './players.js';
import { findPlayer, isAvailable, realSquad, syncTeam } from './lineup.js';
import { nextFixture, recentForm, teamById } from './league.js';
import { teamNow } from './rivals.js';
import { replyOf, sayOf, toneOf } from './voice.js';

// ---------- lembranças: o que aconteceu e ainda pesa ----------
// delta puxa a moral enquanto durar; parte do efeito vem na hora.
export function addMemo(player, text, delta, weeks) {
  player.memos = player.memos.filter((m) => m.text !== text);
  player.memos.unshift({ text, delta, weeks });
  if (player.memos.length > 5) player.memos.length = 5;
  player.morale = clamp(Math.round(player.morale + delta * 0.6), 0, 100);
}

// ---------- papéis ----------
export const EXPECTED = { key: 0.85, starter: 0.68, rotation: 0.38, backup: 0.1, prospect: 0.12 };
const LEVEL = { key: 3, starter: 2, rotation: 1, prospect: 0.5, backup: 0 };
export const roleName = (id) => ROLES.find((r) => r.id === id)?.name ?? id;

// O papel que a bola dele pede dentro deste elenco.
export function naturalRole(state, player) {
  const squad = realSquad(state);
  const f = FORMATIONS[state.lineup.formation];
  const need = player.pos === 'GK' ? 1 : f[player.pos];
  const rank = squad.filter((p) => p !== player && p.pos === player.pos && p.ovr > player.ovr).length;
  const top = squad.filter((p) => p !== player && p.ovr > player.ovr).length;
  if (rank < need) return top < 3 ? 'key' : 'starter';
  if (rank < need + (player.pos === 'GK' ? 0 : Math.ceil(need / 2))) return 'rotation';
  return player.age <= 21 && player.pot > player.ovr ? 'prospect' : 'backup';
}

export function setPlayerRole(state, playerId, role) {
  const player = findPlayer(state, playerId);
  if (!player || player.temp) return fail('Esse jogador não está no seu elenco.');
  if (!ROLES.some((r) => r.id === role)) return fail('Papel desconhecido.');
  if (player.role === role) return { ok: true };
  if (role === 'prospect' && player.age > 23) return fail(`${player.nick} já passou da idade de promessa.`);
  const step = LEVEL[role] - LEVEL[player.role];
  const proud = has(player, 'ambitious') || has(player, 'vain');
  player.role = role;
  // Subir alegra um pouco agora e cobra minutos depois; mudar toda hora não rende de novo.
  if (step > 0) {
    if (player.roleWeek === undefined || state.sim.week - player.roleWeek >= 6) addMemo(player, `Ganhou espaço: agora é ${roleName(role).toLowerCase()}`, 5, 4);
  } else addMemo(player, 'Perdeu espaço na conversa com você', Math.round(step * (proud ? 7 : 4)), 6);
  player.roleWeek = state.sim.week;
  return { ok: true };
}

// ---------- capitão ----------
export function captaincy(player) {
  return (has(player, 'leader') ? 40 : 0) + (has(player, 'professional') ? 10 : 0) + (has(player, 'loyal') ? 8 : 0)
    - (has(player, 'hothead') ? 15 : 0) - (has(player, 'vain') ? 10 : 0) - (has(player, 'party') ? 8 : 0)
    + Math.min(30, player.age) + player.ovr * 0.3;
}
const rightful = (state) => realSquad(state).reduce((a, b) => (b && (!a || captaincy(b) > captaincy(a)) ? b : a), null);

// Braçadeira nunca fica sem dono.
export function ensureCaptain(state) {
  if (findPlayer(state, state.lineup.captainId)) return;
  state.lineup.captainId = rightful(state)?.id ?? state.squad[0]?.id ?? null;
}

export function setCaptain(state, playerId) {
  if (state.match) return fail('A braçadeira só muda fora da partida.');
  const player = findPlayer(state, playerId);
  if (!player || player.temp) return fail('Esse jogador não está no seu elenco.');
  const old = findPlayer(state, state.lineup.captainId);
  if (old === player) return { ok: true, text: `${player.nick} já é o capitão.` };
  state.lineup.captainId = player.id;
  if (old) {
    addMemo(old, 'Perdeu a braçadeira', has(old, 'professional') ? -8 : -14, 8);
    changeBond(state, old.id, player.id, -8);
  }
  addMemo(player, 'Virou capitão', 6, 5);
  let text = `${player.nick} é o novo capitão.`;
  const best = rightful(state);
  if (best && captaincy(best) - captaincy(player) > 22) {
    for (const p of realSquad(state)) if (p !== player && p !== old) addMemo(p, 'Não entendeu a escolha do capitão', -3, 4);
    text += ` O grupo esperava ${best.nick}.`;
  }
  syncTeam(state);
  return { ok: true, text };
}

// 0 a 1: quanto o vestiário tem quem segure. Capitão líder e em campo vale mais.
export function leadership(state) {
  const cap = findPlayer(state, state.lineup.captainId);
  let power = 0;
  if (cap) power += (has(cap, 'leader') ? 0.5 : 0.2) * (state.lineup.starters.includes(cap.id) ? 1 : 0.5) * (cap.morale < 35 ? 0.3 : 1);
  power += 0.15 * realSquad(state).filter((p) => p !== cap && has(p, 'leader') && p.morale >= 45).length;
  return Math.min(0.8, power);
}

// Capitão líder em campo: um empurrão pequeno para todos.
export const captainBoost = (state, ids) => {
  const cap = findPlayer(state, state.lineup.captainId);
  if (!cap || !ids.includes(cap.id)) return -0.3;
  return has(cap, 'leader') ? 0.5 : 0.1;
};

// ---------- panelinha ----------
// Três ou mais amigos entre si com alguém de cara fechada: o mau humor se espalha.
export function clique(state) {
  const squad = realSquad(state);
  for (const sad of squad.filter((p) => p.morale < 42).sort((a, b) => a.morale - b.morale)) {
    const near = squad.filter((q) => q !== sad && relation(state, sad, q) >= FRIEND);
    for (const a of near) {
      const b = near.find((q) => q !== a && relation(state, a, q) >= FRIEND - 6);
      if (b) return { head: sad, members: [sad, a, b] };
    }
  }
  return null;
}

export function worstRift(state, pool = realSquad(state)) {
  let worst = null;
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const value = relation(state, pool[i], pool[j]);
    if (value <= RIFT && (!worst || value < worst.value)) worst = { a: pool[i], b: pool[j], value };
  }
  return worst;
}

// ---------- moral: soma de motivos em volta de 60 ----------
export function moodFactors(state, player, shared = {}) {
  const out = [];
  const add = (text, delta) => { if (Math.abs(delta) >= 1) out.push({ text, delta: Math.round(delta) }); };
  const touchy = (has(player, 'ambitious') ? 1.3 : 1) * (has(player, 'vain') ? 1.25 : 1);
  const easy = (has(player, 'professional') ? 0.75 : 1) * (has(player, 'loyal') ? 0.75 : 1) * (has(player, 'homebody') ? 0.85 : 1) * (has(player, 'quiet') ? 0.9 : 1);

  // Minutos contra o combinado
  if (player.share !== null) {
    const gap = player.share - EXPECTED[player.role];
    if (gap < -0.12) add(`Joga menos do que o combinado (${roleName(player.role).toLowerCase()})`, clamp(gap * 38, -26, 0) * touchy * easy);
    else if (gap > 0.12) add('Tem jogado bastante', Math.min(6, gap * 12));
  }
  const step = LEVEL[shared.natural?.[player.id] ?? naturalRole(state, player)] - LEVEL[player.role];
  if (step >= 1) add('Acha que merece um papel maior', -4 * step * touchy * easy);

  // Resultados
  const form = shared.form ?? recentForm(state, PLAYER_TEAM_ID);
  if (form.length >= 3) {
    const pts = form.reduce((s, r) => s + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0) / (form.length * 3);
    add(pts >= 0.45 ? 'O time vem ganhando' : 'O time vem perdendo', (pts - 0.45) * (pts < 0.45 ? 22 * (has(player, 'ambitious') ? 1.3 : 1) : 16));
  }

  // Salário e contrato
  const fair = marketWage(state, player);
  if (player.wage < fair * 0.8) add('Ganha menos do que vale', -Math.min(12, (1 - player.wage / fair) * 22) * easy);
  else if (player.wage > fair * 1.15) add('Está bem pago', 3);
  if (has(player, 'vain') || has(player, 'ambitious')) {
    const rich = shared.squad ?? realSquad(state);
    const other = rich.find((q) => q !== player && q.ovr <= player.ovr && q.wage > player.wage * 1.35);
    if (other) add(`Ciúme do salário de ${other.nick}`, has(player, 'vain') ? -6 : -4);
  }
  if (!player.loan && player.contract.seasons <= 1 && state.season.round > state.season.totalRounds * 0.5) add('Contrato acabando e nada resolvido', -5 * easy);

  // Gente
  const { friends, rifts } = socialOf(state, player);
  const names = friends.slice(0, 2).map((f) => findPlayer(state, f.id).nick);
  if (names.length) add(`Tem amigo no grupo: ${names.join(' e ')}`, names.length * 2);
  if (rifts.length) add(`Não se bica com ${findPlayer(state, rifts[0].id).nick}`, has(player, 'hothead') ? -5 : -3);
  if (shared.clique && shared.clique.members.includes(player) && shared.clique.head !== player) add(`Comprou a briga de ${shared.clique.head.nick}`, -6);

  for (const m of player.memos) add(m.text, m.delta);

  // Líder no grupo amortece o que é ruim.
  const hold = 1 - 0.35 * (shared.leadership ?? leadership(state));
  for (const r of out) if (r.delta < -1) r.delta = Math.round(r.delta * hold) || -1;
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

const LABELS = [[25, 'Revoltado'], [42, 'Insatisfeito'], [58, 'Tranquilo'], [76, 'Contente'], [101, 'Feliz da vida']];

export function playerMood(state, id) {
  const player = findPlayer(state, id);
  if (!player) return null;
  const reasons = moodFactors(state, player, { clique: clique(state) }).slice(0, 5);
  const bad = reasons.find((r) => r.delta < 0)?.text ?? '';
  let wants = null;
  if (player.promise) wants = 'Espera jogar logo, como você prometeu';
  else if (/combinado/.test(bad)) wants = 'Quer mais minutos em campo';
  else if (/papel maior/.test(bad)) wants = 'Quer um papel maior no elenco';
  else if (/vale|Ciúme/.test(bad)) wants = 'Quer um salário melhor';
  else if (/Contrato/.test(bad)) wants = 'Quer resolver o contrato';
  else if (/proposta/.test(bad)) wants = 'Quer sair para um clube maior';
  else if (player.morale < 30) wants = 'Quer conversar com você';
  // Efeito em campo da última conversa (LIFE.talkLift), enquanto durar.
  const games = player.liftGames ?? 0;
  const talkEffect = !player.lift || !games ? null
    : `${player.lift > 0 ? 'A conversa com você pegou' : 'A conversa com você caiu mal'}: força ${player.lift > 0 ? '+' : '-'}${String(Math.abs(player.lift)).replace('.', ',')} ${games === 1 ? 'no próximo jogo' : `nos próximos ${games} jogos`}.`;
  return { morale: player.morale, label: LABELS.find(([max]) => player.morale < max)[1], reasons, wants, talkEffect, ...sayOf(state, player, reasons) };
}

export function playerSocial(state, id) {
  const player = findPlayer(state, id);
  return player ? socialOf(state, player) : null;
}

// Fechamento da semana: moral anda na direção dos motivos, lembranças envelhecem, promessas vencem.
export function weeklyMorale(state, lines) {
  const squad = realSquad(state);
  const shared = {
    squad,
    form: recentForm(state, PLAYER_TEAM_ID),
    leadership: leadership(state),
    clique: clique(state),
    natural: Object.fromEntries(squad.map((p) => [p.id, naturalRole(state, p)])),
  };
  const targets = squad.map((p) => 60 + moodFactors(state, p, shared).reduce((s, r) => s + r.delta, 0));
  squad.forEach((p, i) => {
    p.morale = clamp(Math.round(p.morale + (clamp(targets[i], 5, 95) - p.morale) * 0.22), 0, 100);
    // O efeito da conversa dura alguns jogos e some.
    if (p.liftGames) {
      p.liftGames -= 1;
      if (p.liftGames <= 0) { delete p.lift; delete p.liftGames; }
    }
    p.memos = p.memos
      .map((m) => ({ text: m.text, delta: round2(m.delta * (1 - 1 / (m.weeks + 1))), weeks: m.weeks - 1 }))
      .filter((m) => m.weeks > 0);
    if (!p.promise) return;
    const got = p.minutes - p.promise.from;
    if (got >= 120) {
      delete p.promise;
      addMemo(p, 'Você cumpriu a promessa', 7, 6);
    } else if (state.sim.week >= p.promise.week && isAvailable(p)) {
      delete p.promise;
      addMemo(p, 'Você prometeu chance e não deu', has(p, 'ambitious') || has(p, 'vain') ? -20 : -14, 10);
      for (const f of socialOf(state, p).friends) addMemo(findPlayer(state, f.id), `Viu a promessa a ${p.nick} ser quebrada`, -4, 5);
      const line = `${p.nick} cobra a chance que você prometeu e não deu.`;
      lines.push(line);
      addNews(state, 'squad', line);
    }
  });
}

// Quem sai deixa saudade.
export function sayGoodbye(state, player, reason = 'foi vendido') {
  for (const p of realSquad(state)) {
    if (p === player) continue;
    const value = relation(state, p, player);
    if (value >= FRIEND) addMemo(p, `O amigo ${player.nick} ${reason}`, has(p, 'professional') ? -6 : -10, 7);
    else if (value <= RIFT) addMemo(p, `${player.nick} não está mais aqui`, 3, 3);
  }
  if (state.lineup.captainId === player.id) {
    for (const p of realSquad(state)) if (p !== player) addMemo(p, 'O capitão foi embora', -4, 5);
  }
}

// ---------- conversa individual ----------
const TALKS = {
  praise: { label: 'Elogiar', hint: 'Dá confiança, ainda mais ao vaidoso e ao calado. Repetido, perde o valor.' },
  demand: { label: 'Cobrar mais', hint: 'Profissional e ambicioso respondem no treino. Pavio curto e calado se fecham.' },
  promise: { label: 'Prometer chance', hint: 'Anima na hora. Ele precisa jogar mais de um jogo inteiro nas próximas 4 rodadas.' },
  patience: { label: 'Pedir paciência', hint: 'Funciona com quem é fiel, profissional ou garoto. Ambicioso não quer ouvir.' },
  peace: { label: 'Fazer as pazes', hint: 'Chama os dois para acertar a briga.' },
};

export function talkOptions(state, id) {
  const p = findPlayer(state, id);
  if (!p || p.temp || state.match || state.talks.used >= state.talks.max || p.talkWeek === state.sim.week) return [];
  const { rifts } = socialOf(state, p);
  const unhappy = p.share !== null && p.share < EXPECTED[p.role] - 0.12;
  const ids = ['praise', 'demand'];
  if (!p.promise && (p.share === null || p.share < 0.6) && isAvailable(p)) ids.push('promise');
  if (unhappy || p.role === 'backup' || p.role === 'prospect' || p.morale < 45) ids.push('patience');
  if (rifts.length) ids.push('peace');
  return ids.map((key) => ({ id: key, label: TALKS[key].label, hint: key === 'peace' ? `Chama ${p.nick} e ${findPlayer(state, rifts[0].id).nick} para acertar a briga.` : TALKS[key].hint }));
}

export function talkToPlayer(state, playerId, optionId) {
  const p = findPlayer(state, playerId);
  if (!p || p.temp) return fail('Esse jogador não está no seu elenco.');
  if (state.match) return fail('Agora é hora de jogo. Converse depois do apito final.');
  if (state.talks.used >= state.talks.max) return fail('Você já fez as conversas desta semana.');
  if (p.talkWeek === state.sim.week) return fail(`Você já conversou com ${p.nick} nesta semana.`);
  if (!talkOptions(state, playerId).some((o) => o.id === optionId)) return fail('Essa conversa não cabe agora.');
  const before = p.morale;
  const foe = optionId === 'peace' ? findPlayer(state, socialOf(state, p).rifts[0].id) : null;
  const tie = foe && bondOf(state, p.id, foe.id);
  const effects = [];
  let text = '';
  let landed = 0;      // 1 = a conversa acertou a tecla dele; -1 = errou feio; 0 = passou
  const again = p.lastTalk === optionId && state.sim.week - (p.talkWeek ?? -99) <= 4;
  const is = (...list) => list.some((t) => has(p, t));
  // A frase varia com a semente, a semana e o jogador, sem gastar o gerador da partida.
  const vary = (...list) => list[hashString(`${state.sim.seed}:conversa:${state.sim.week}:${p.id}`) % list.length];

  if (optionId === 'praise') {
    let n = 6 + (is('vain') ? 4 : 0) + (is('quiet') ? 3 : 0) - (is('professional') ? 1 : 0);
    if (again) n = is('vain') ? 3 : 0;
    if (n > 0) addMemo(p, 'Recebeu elogio seu', n, 4);
    // Elogio é a tecla do vaidoso, do calado e de quem está por baixo. Para o resto é só um agrado.
    if (!again && (is('vain', 'quiet') || before < 45)) landed = 1;
    text = again ? `${p.nick} agradece, mas já ouviu isso outro dia.` : is('vain') ? vary(`${p.nick} sai da sala dois palmos mais alto.`, `${p.nick} ajeita o cabelo e pergunta se a imprensa ficou sabendo.`)
      : vary(`${p.nick} abre um sorriso e promete retribuir em campo.`, `${p.nick} agradece e sai da sala de cabeça erguida.`, `${p.nick} ouve o elogio e volta para o treino mais leve.`);
  } else if (optionId === 'demand') {
    const good = is('professional', 'ambitious', 'leader') && p.morale >= 35;
    const bad = is('hothead', 'quiet', 'vain') || p.morale < 35;
    if (good && !bad) {
      if (!again) landed = 1;
      addMemo(p, 'Topou a sua cobrança', 3, 3);
      if (!again) { develop(p, 0.12); effects.push('Treino da semana melhor'); }
      p.sharpness = Math.min(100, p.sharpness + 6);
      effects.push('Ritmo de jogo +6');
      text = vary(`${p.nick} encara a cobrança de frente e aperta no treino.`, `${p.nick} ouve sem desviar o olho e pede treino extra.`, `${p.nick} concorda com tudo e promete ser o primeiro a chegar amanhã.`);
    } else if (bad) {
      landed = -1;
      addMemo(p, 'Não engoliu a sua cobrança', good ? -4 : -9, 5);
      text = is('hothead') ? vary(`${p.nick} bate a porta na saída.`, `${p.nick} responde atravessado e sai antes de você terminar.`)
        : vary(`${p.nick} ouve calado e sai de cabeça baixa.`, `${p.nick} não discute, mas o olhar diz que não gostou.`);
    } else {
      p.sharpness = Math.min(100, p.sharpness + (is('party') ? 6 : 3));
      effects.push(`Ritmo de jogo +${is('party') ? 6 : 3}`);
      if (again) addMemo(p, 'Cansou de tanta cobrança', -5, 4);
      text = is('party') ? `${p.nick} promete dormir cedo. Esta semana, pelo menos.` : vary(`${p.nick} concorda e vai treinar.`, `${p.nick} balança a cabeça e volta para o campo.`, `${p.nick} diz que entendeu o recado.`);
    }
  } else if (optionId === 'promise') {
    addMemo(p, 'Você prometeu uma chance', is('ambitious') ? 11 : 9, 4);
    if (is('ambitious') || (p.share !== null && p.share < EXPECTED[p.role] - 0.12)) landed = 1;      // era o que ele queria ouvir
    p.promise = { week: state.sim.week + 4, from: p.minutes };
    effects.push('Precisa jogar nas próximas 4 rodadas');
    text = vary(`${p.nick} aperta a sua mão. Agora ele conta com isso.`, `${p.nick} sai animado. Promessa feita é promessa cobrada.`, `${p.nick} agradece a chance. Agora é com você.`);
  } else if (optionId === 'patience') {
    const good = is('loyal', 'professional', 'homebody') || p.age <= 20;
    const bad = is('ambitious', 'vain');
    const n = again ? (good && !bad ? 1 : -4) : bad ? -5 : good ? 8 : 4;
    addMemo(p, n > 0 ? 'Entendeu o seu pedido de paciência' : 'Cansou de esperar', n, 5);
    landed = n >= 8 ? 1 : n < 0 ? -1 : 0;
    text = n > 0 ? vary(`${p.nick} entende. A vez dele vai chegar.`, `${p.nick} diz que espera, desde que a chance venha.`)
      : vary(`${p.nick} responde que paciência não ganha jogo.`, `${p.nick} ouve "paciência" e olha para o relógio.`);
  } else {
    const other = findPlayer(state, socialOf(state, p).rifts[0].id);
    const calm = 0.6 + 0.3 * leadership(state) - (is('hothead') || has(other, 'hothead') ? 0.15 : 0);
    if (chance(state.rng, calm)) {
      changeBond(state, p.id, other.id, 22);
      addMemo(p, `Fez as pazes com ${other.nick}`, 4, 4);
      addMemo(other, `Fez as pazes com ${p.nick}`, 4, 4);
      effects.push(`Entrosamento com ${other.nick} +22`);
      text = `${p.nick} e ${other.nick} apertam as mãos. Não viraram amigos, mas vão passar a bola.`;
    } else {
      changeBond(state, p.id, other.id, 4);
      text = `${p.nick} e ${other.nick} saíram da sala do jeito que entraram. Vai precisar de mais conversa.`;
    }
  }
  state.talks.used += 1;
  p.talkWeek = state.sim.week;
  p.lastTalk = optionId;
  // Conversa que acerta a tecla rende em campo nos próximos jogos; a que erra, tira (LIFE.talkLift).
  if (landed) {
    p.lift = landed > 0 ? LIFE.talkLift : -LIFE.talkSlip;
    p.liftGames = LIFE.talkGames;
    effects.push(`Força ${landed > 0 ? '+' : '-'}${String(Math.abs(p.lift)).replace('.', ',')} nos próximos ${LIFE.talkGames} jogos`);
  }
  const diff = p.morale - before;
  if (diff) effects.unshift(`Moral ${diff > 0 ? '+' : '-'}${Math.abs(diff)}`);
  if (!effects.length) effects.push('Nada mudou');
  syncTeam(state);
  // Para a cena: o tom do que aconteceu, a resposta dele e quanto andou cada barra.
  const bond = foe && { playerId: foe.id, delta: round2(bondOf(state, p.id, foe.id) - tie), value: bondOf(state, p.id, foe.id) };
  const closer = !!bond && bond.delta > 10;
  const tone = toneOf(landed || diff || (closer ? 1 : 0));
  const reply = replyOf(state, p, optionId, { again, before, landed, diff, closer, other: foe });
  return { ok: true, text, effects, tone, reply, morale: diff, bond };
}

// ---------- preleção ----------
// Cada fala vale conforme o momento e bate diferente em cada personalidade. Em pontos de força do jogador.
const SPEECHES = {
  pre: {
    believe: { label: 'Dá para ganhar deles', hint: 'Boa quando o adversário é mais forte. Contra time menor soa falsa.' },
    respect: { label: 'Respeito e seriedade', hint: 'Boa quando você é favorito: corta o salto alto.' },
    fire: { label: 'Incendiar o vestiário', hint: 'Boa em jogo parelho. Gasta um pouco de energia e esquenta quem tem pavio curto.' },
    calm: { label: 'Tirar a pressão', hint: 'Boa depois de derrotas ou com o grupo abatido.' },
  },
  half: {
    praise: { label: 'Elogiar o time', hint: 'Boa com vantagem no placar ou segurando um time mais forte.' },
    scold: { label: 'Dar uma bronca', hint: 'Acorda favorito que está mal. Derruba calado, vaidoso e pavio curto.' },
    encourage: { label: 'Levantar a cabeça', hint: 'Boa perdendo para time forte ou depois de levar gol demais.' },
    focus: { label: 'Pedir concentração', hint: 'Segura: raramente errada, raramente genial. Boa ganhando por pouco.' },
  },
};
const REACT = {
  believe: { ambitious: 0.6, leader: 0.4, professional: 0.1 },
  respect: { professional: 0.6, quiet: 0.3, vain: -0.6, party: -0.2, leader: 0.3 },
  fire: { hothead: 0.3, leader: 0.6, party: 0.4, joker: 0.3, quiet: -0.7, homebody: -0.3 },
  calm: { quiet: 0.7, homebody: 0.5, joker: 0.4, ambitious: -0.4, hothead: 0.3 },
  praise: { vain: 0.7, quiet: 0.4, party: -0.3, professional: 0.1 },
  scold: { professional: 0.6, leader: 0.6, ambitious: 0.7, hothead: -1.4, quiet: -1.4, vain: -1.1, party: 0.4, joker: -0.3 },
  encourage: { quiet: 0.6, loyal: 0.5, homebody: 0.3, ambitious: -0.2 },
  focus: { professional: 0.4, joker: -0.3, party: -0.2 },
};

// Quanto a fala combina com o momento.
function speechFit(state, moment, id) {
  const fixture = state.match ? { opponent: teamById(state, state.match.isHome ? state.match.awayId : state.match.homeId), isHome: state.match.isHome } : nextFixture(state);
  const me = teamById(state, PLAYER_TEAM_ID);
  const mine = (me.atk + me.mid + me.def) / 3;
  const them = teamNow(fixture.opponent);
  const gap = mine - (them.atk + them.mid + them.def) / 3 + (fixture.isHome ? 1.2 : -1.2);
  if (moment === 'pre') {
    const form = recentForm(state, PLAYER_TEAM_ID, 3);
    const morale = realSquad(state).reduce((s, p) => s + p.morale, 0) / realSquad(state).length;
    const down = (form.length === 3 && form.filter((r) => r === 'L').length >= 2) || morale < 46;
    return {
      believe: gap < -2 ? 1.2 : gap < 1 ? 0.5 : -0.5,
      respect: gap > 2 ? 1.2 : gap > -1 ? 0.5 : -0.7,
      fire: Math.abs(gap) <= 2.5 ? (down ? 0.5 : 1.1) : 0.2,
      calm: down ? 1.3 : -0.1,
    }[id];
  }
  const { score, isHome } = state.match;
  const lead = isHome ? score[0] - score[1] : score[1] - score[0];
  if (id === 'praise') return lead >= 2 ? 0.8 : lead === 1 ? 0.6 : lead === 0 ? (gap < -2 ? 1 : 0.1) : -0.9;
  if (id === 'scold') return lead < 0 ? (gap > -2 ? 1.4 : -0.3) : lead === 0 ? (gap > 2 ? 1.1 : -0.3) : -1.2;
  if (id === 'encourage') return lead < 0 ? (gap <= -2 || lead <= -2 ? 1.3 : 0.6) : lead === 0 ? 0.4 : -0.2;
  return lead === 1 ? 1 : lead > 1 ? 0.8 : lead === 0 ? 0.5 : 0.1;
}

function speechOpen(state, moment) {
  const { match } = state;
  if (state.discipline?.touchlineBan > 0) return false;
  if (moment === 'pre') {
    if (match) return match.sim.possession === 0 && match.minute === 0 && !match.teamTalk.pre;
    return !!nextFixture(state) && state.sim.preTalk?.week !== state.sim.week;
  }
  return moment === 'half' && match?.sim.stage === 'halftime' && !match.teamTalk.half;
}

export const teamTalkOptions = (state, moment) => (speechOpen(state, moment)
  ? Object.entries(SPEECHES[moment]).map(([id, s]) => ({ id, label: s.label, hint: s.hint })) : []);

// Efeito por jogador: { id: pontos }. Capitão líder puxa para cima.
function speechBoost(state, moment, id) {
  const fit = speechFit(state, moment, id);
  const lead = leadership(state);
  const ids = state.match ? [...state.match.onPitch, ...state.match.bench] : realSquad(state).filter(isAvailable).map((p) => p.id);
  const boost = {};
  for (const pid of ids) {
    const p = findPlayer(state, pid);
    let v = fit + (p.traits ?? []).reduce((s, t) => s + (REACT[id][t] ?? 0), 0);
    if (p.morale < 40 && id === 'scold') v -= 0.6;
    if (v < 0) v *= 1 - 0.4 * lead;
    boost[pid] = round2(clamp(v * LIFE.speech, -1.6, 1.6));
  }
  return { boost, fit };
}

// Como o vestiário recebe a fala. A escolha da frase sai da semente e da semana: não gasta o gerador da partida.
const TALK_BACK = {
  great: ['O vestiário comprou a ideia. Dá para ver nos olhos deles.', 'O grupo saiu batendo no peito. A fala pegou.', 'Ninguém piscou enquanto você falava. O time saiu ligado.'],
  good: ['O time ouviu e concordou.', 'Cabeças balançando: o recado foi entendido.', 'A fala caiu bem. O grupo saiu concentrado.'],
  flat: ['A fala passou em branco para a maioria.', 'Ouviram, mas ninguém mudou de cara.', 'Entrou por um ouvido e saiu pelo outro.'],
  bad: ['O clima pesou. Não era hora de falar isso.', 'Silêncio ruim no vestiário: a fala caiu mal.', 'Teve gente olhando para o chão. Não era o tom para hoje.'],
};

export function teamTalk(state, optionId) {
  const moment = Object.keys(SPEECHES).find((m) => Object.hasOwn(SPEECHES[m], String(optionId)));
  if (!moment) return fail('Preleção desconhecida.');
  if (!speechOpen(state, moment)) {
    if (state.discipline?.touchlineBan > 0) return fail('Você cumpre suspensão. Hoje quem fala com o time é o auxiliar.');
    if (moment === 'half') return fail(state.match?.teamTalk.half ? 'Você já falou com o time neste intervalo.' : 'Essa conversa é no intervalo.');
    if (state.match && !state.match.teamTalk.pre) return fail('A bola já rolou. Fale com o time no intervalo.');
    return fail(nextFixture(state) ? 'A preleção deste jogo já foi feita.' : 'Não há jogo marcado.');
  }
  const { boost } = speechBoost(state, moment, optionId);
  const starters = state.match ? state.match.onPitch : state.lineup.starters;
  const list = starters.map((id) => findPlayer(state, id)).filter((p) => p && boost[p.id] !== undefined);
  const mean = list.reduce((s, p) => s + boost[p.id], 0) / Math.max(1, list.length);
  for (const p of list) p.morale = clamp(p.morale + Math.round(boost[p.id] * 1.4), 0, 100);
  // Nunca empurra ninguém para baixo do limite de exaustão: travaria a escalação já feita.
  if (optionId === 'fire') for (const p of list) p.energy = Math.max(Math.min(p.energy, LIFE.exhausted), p.energy - 2);
  if (state.match) {
    state.match.sim.boost = boost;
    state.match.teamTalk[moment] = true;
  } else state.sim.preTalk = { week: state.sim.week, boost };

  const sorted = list.slice().sort((a, b) => boost[b.id] - boost[a.id]);
  const up = sorted.filter((p) => boost[p.id] >= 1).slice(0, 2).map((p) => p.nick);
  const down = sorted.filter((p) => boost[p.id] <= -0.4).slice(-2).map((p) => p.nick);
  const toneAt = (v) => (v >= 0.35 ? 'good' : v > -0.2 ? 'neutral' : 'bad');
  const said = TALK_BACK[mean >= 1 ? 'great' : mean >= 0.35 ? 'good' : mean > -0.2 ? 'flat' : 'bad'];
  const text = said[hashString(`${state.sim.seed}:fala:${state.sim.week}:${moment}`) % said.length];
  const shown = Math.round(mean * 10) / 10;
  const effects = [shown ? `Time ${shown > 0 ? '+' : '-'}${String(Math.abs(shown)).replace('.', ',')} de força ${moment === 'pre' ? 'no 1º tempo e um pouco ainda no 2º' : 'no 2º tempo'}` : 'Sem efeito na força'];
  if (up.length) effects.push(`${up.join(' e ')}: confiança sobe`);
  if (down.length) effects.push(`${down.join(' e ')}: confiança cai`);
  if (optionId === 'fire') effects.push('Energia -2');
  return { ok: true, text, effects, tone: toneAt(mean), reactions: list.map((p) => ({ playerId: p.id, tone: toneAt(boost[p.id]) })) };
}

// Minutos juntos viram entrosamento. together(a, b) = fração do jogo lado a lado; near(a, b) = vizinhos.
export function growBonds(state, together, near) {
  const squad = realSquad(state);
  for (let i = 0; i < squad.length; i++) for (let j = i + 1; j < squad.length; j++) {
    const [p, q] = [squad[i], squad[j]];
    const now = bondOf(state, p.id, q.id);
    const share = together(p.id, q.id);
    const like = affinity(state, p, q);
    let delta = 0;
    // Junto, aproxima até o teto do par; separado, esfria tanto mais quanto mais alto estava.
    if (share > 0) delta = share * (near(p.id, q.id) ? LIFE.bondNear : LIFE.bondFar) * (1 + like * LIFE.bondPace) * clamp((bondCeiling(like) - now) / 45, 0, 1.2);
    if (now > 50) delta -= (1 - share) * LIFE.bondCool * (now - 40);
    if (now < 50) delta += LIFE.bondDrill;      // treinar junto já apresenta todo mundo
    if (relation(state, p, q) <= RIFT) delta -= 0.4;
    if (Math.abs(delta) >= 0.05) changeBond(state, p.id, q.id, delta);
  }
}
