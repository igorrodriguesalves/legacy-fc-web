// Simulação de mentira para a bancada (contrato v1.2): só o formato importa, os números são inventados.
// ?sim=falsa cobre a simulação de verdade com isto; ?sim=antiga esconde tudo da v1.2.
const NEW = ['chemistry', 'bond', 'playerMood', 'playerFitness', 'playerSocial', 'contractInfo', 'squadReport', 'scoutReport', 'tacticsInfo', 'objectives',
  'talkOptions', 'teamTalkOptions', 'difficulty', 'setTactics', 'setCaptain', 'setTrainingIntensity', 'setPlayerRole', 'talkToPlayer', 'teamTalk', 'renewContract', 'respondOffer',
  'TACTICS', 'ROLES', 'TRAITS', 'INTENSITIES', 'COACH_PROFILES'];

export function oldSim(real, state) {
  const sim = { ...real };
  for (const k of NEW) delete sim[k];
  for (const p of state.squad) for (const k of ['sharpness', 'traits', 'role', 'contract', 'yellows', 'suspended', 'minutes']) delete p[k];
  for (const k of ['bonds', 'board', 'offers', 'talks']) delete state[k];
  delete state.lineup.tactics; delete state.lineup.captainId; delete state.training.intensity;
  for (const t of state.teams) { delete t.style; delete t.coach; delete t.form; }
  return sim;
}

export function fakeSim(real, state) {
  const rnd = (text) => { let x = 7; for (const c of text) x = (x * 31 + c.charCodeAt(0)) >>> 0; return (x % 1000) / 1000; };
  const ids = ['leader', 'professional', 'ambitious', 'loyal', 'joker', 'quiet', 'vain', 'party', 'hothead', 'homebody'];
  state.squad.forEach((p, i) => {
    Object.assign(p, {
      sharpness: 35 + Math.round(rnd(p.id + 's') * 60), traits: [ids[i % 10], ...(i % 3 ? [] : [ids[(i + 4) % 10]])].slice(0, 2),
      role: ['key', 'starter', 'rotation', 'backup', 'prospect'][i % 5], contract: { seasons: i % 4 }, yellows: i % 5 === 1 ? 2 : 0, suspended: i === 3 ? 1 : 0, minutes: i * 73,
      energy: 25 + Math.round(rnd(p.id + 'e') * 75), morale: 15 + Math.round(rnd(p.id + 'm') * 80),
    });
  });
  Object.assign(state.lineup, { tactics: { style: 'balanced', pressing: 'mid', line: 'normal', tempo: 'normal' }, captainId: state.lineup.starters[3] });
  state.training.intensity = 'normal';
  state.talks = { used: 0, max: 3 };
  state.offers = [{ id: 'o1', playerId: state.squad[8].id, fromTeamId: state.teams[2].id, fromName: state.teams[2].name, price: 5400, expiresRound: state.season.round + 2 }];
  const used = {};
  const bond = (st, a, b) => Math.round(rnd([a, b].sort().join('|')) * 100);
  const P = (st, id) => real.playerById(st, id);
  return {
    ...real, bond,
    chemistry(st) {
      const s = st.lineup.starters, links = [];
      for (const [a, b] of [[0, 2], [0, 3], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [1, 5], [2, 6], [3, 7], [4, 8], [6, 9], [7, 10]]) links.push({ a: s[a], b: s[b], value: bond(st, s[a], s[b]) });
      const overall = Math.round(links.reduce((t, l) => t + l.value, 0) / links.length);
      return { overall, lines: { def: 38, mid: 61, att: 49 }, links, text: 'O time ainda está se conhecendo. A defesa é o setor menos entrosado.' };
    },
    playerMood: (st, id) => ({ morale: P(st, id).morale, label: '', reasons: [{ text: 'Tem jogado menos que o combinado', delta: -9 }, { text: 'Vitória no último jogo', delta: 4 }, { text: 'Fecha com Tatu e Torre', delta: 3 }], wants: 'Voltar ao time titular' }),
    playerFitness: (st, id) => { const p = P(st, id); return { energy: p.energy, sharpness: p.sharpness, risk: p.energy < 45 ? 'alto' : p.energy < 65 ? 'médio' : 'baixo', text: 'Aguenta um tempo inteiro. Mais um jogo seguido pode custar caro.' }; },
    playerSocial(st, id) {
      const all = st.squad.filter((q) => q.id !== id).map((q) => ({ id: q.id, value: bond(st, id, q.id) }));
      return { friends: all.filter((x) => x.value >= 78).sort((a, b) => b.value - a.value).slice(0, 3), rifts: all.filter((x) => x.value <= 10).slice(0, 3) };
    },
    contractInfo: (st, id) => { const p = P(st, id); return { seasons: p.contract.seasons, wage: p.wage, demand: { wage: Math.round(p.wage * 1.25), seasons: 2 }, willing: p.morale > 35, text: 'Quer um aumento pelo que vem jogando.' }; },
    squadReport: (st) => [
      { severity: 'info', text: 'Três titulares têm contrato só até o fim da temporada.' }, { severity: 'warn', text: `${st.squad[4].nick} está pendurado: mais um amarelo e fica fora.`, playerId: st.squad[4].id },
      { severity: 'bad', text: `${st.squad[2].nick} está esgotado. Jogar agora é pedir lesão.`, playerId: st.squad[2].id }, { severity: 'warn', text: `${st.squad[7].nick} está insatisfeito com o banco.`, playerId: st.squad[7].id },
      { severity: 'info', text: 'Panelinha no ataque: eles só tocam entre si.' }],
    scoutReport: (st) => { const nf = real.nextFixture(st); return nf && { opponent: nf.opponent, coach: { name: 'Zé do Apito', profile: 'bold' }, style: { style: 'possession', pressing: 'high', line: 'high', tempo: 'normal' }, strengths: ['Meio-campo toca bem', 'Pressão alta desde o começo'], weaknesses: ['Linha alta deixa campo nas costas', 'Cansa no 2º tempo'], keyPlayer: { name: 'Carretel', pos: 'MID', text: 'Todo ataque deles passa por ele.' }, form: ['W', 'W', 'D', 'L', 'W'], suggestion: { tactics: { style: 'counter', line: 'deep' }, mentality: 'defensive', text: 'Espere atrás e saia rápido: a zaga deles joga adiantada.' } }; },
    tacticsInfo: (st) => ({ options: null, fit: { score: st.lineup.tactics.pressing === 'high' ? 38 : 64, text: 'O elenco dá conta desse jeito de jogar.' }, load: { text: 'Desgaste normal: cada titular gasta perto de 26 de energia por jogo.' } }),
    objectives: () => ({ text: 'Terminar entre os 4 primeiros', target: 4, position: 5, status: 'abaixo', confidence: 46, text2: 'Mais duas derrotas e o patrocinador começa a ligar.' }),
    talkOptions: (st, id) => (st.talks.used >= st.talks.max || used[id] ? [] : [{ id: 'praise', label: 'Elogiar', hint: 'Bom para quem anda por baixo' }, { id: 'demand', label: 'Cobrar mais entrega', hint: 'Pavio curto costuma reagir mal' }, { id: 'promise', label: 'Prometer chance', hint: 'Ele vai cobrar nas próximas rodadas' }]),
    talkToPlayer(st, id, opt) { used[id] = opt; st.talks.used++; P(st, id).morale += 6; return { ok: true, text: 'Valeu, professor. Eu precisava ouvir isso.', effects: ['Moral +6', 'Ambiente +1'] }; },
    teamTalkOptions: (st, m) => (used[m] ? [] : [{ id: 'calm', label: 'Tranquilizar', hint: 'Tira o peso de jogo grande' }, { id: 'motivate', label: 'Mexer com o brio', hint: 'Levanta grupo abatido' }, { id: 'demand', label: 'Cobrar', hint: 'Funciona com o time favorito' }]),
    teamTalk() { used.pre = 1; return { ok: true, text: 'O grupo saiu do vestiário batendo palma.', effects: ['Moral +4', 'Defesa +1 no 1º tempo'] }; },
    setTactics(st, t) { Object.assign(st.lineup.tactics, t); return { ok: true }; },
    setCaptain(st, id) { st.lineup.captainId = id; return { ok: true }; },
    setTrainingIntensity(st, v) { st.training.intensity = v; return { ok: true }; },
    setPlayerRole(st, id, r) { P(st, id).role = r; return { ok: true }; },
    renewContract(st, id) { const p = P(st, id); p.contract.seasons = 2; p.wage = Math.round(p.wage * 1.25); return { ok: true, wage: p.wage, seasons: 2 }; },
    respondOffer(st, id, yes) { const o = st.offers.find((x) => x.id === id); st.offers = st.offers.filter((x) => x !== o); if (yes) st.squad = st.squad.filter((p) => p.id !== o.playerId); return { ok: true, price: o.price }; },
  };
}
