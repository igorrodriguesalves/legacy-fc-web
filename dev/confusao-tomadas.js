// Tomadas da frente CONFUSÃO para tools/filmar.py: o jogo de verdade (simulação, cena e interface), sem lance encomendado.
//   python3 tools/filmar.py briga-de-torcida --tomadas dev/confusao-tomadas.js --previa 16
// Só a sorte é forçada: a briga sai da própria simulação, passa pela tela da partida e chega à cena pelo caminho do jogo.
import { FIGHT, STORM } from '../js/sim/fight-data.js';

export default ({ E, R, sim, estado, abrir, voltarAoJogo, emCena }) => {
  const nome = () => E.scene.match.cuts?.cur?.name || '';
  /** Partida real em casa. `ate`: minuto em que a tela assume. */
  async function jogo({ nivel = 3, ate = 0, antes = () => {}, pronto = () => {}, semente = 7 } = {}) {
    const st = estado({ nivel, torcida: [300, 900, 5000, 16000, 60000, 90000][nivel], semente }); const eu = st.teams.find((t) => t.isPlayer), foe = sim.nextFixture(st).opponent; eu.rivalId = foe.id; foe.rivalId = eu.id;      // clássico
    FIGHT.base = 0; STORM.base = 0; const r = sim.startMatch(st); if (!r.ok) throw new Error(r.reason); antes(st.match); while (st.match.minute < ate && !st.match.finished) sim.stepMatch(st);
    pronto();      // antes de a tela assumir: o próximo passo da simulação já pode ser o apito
    await abrir(st, true); E.shell.ctx.sim.stepMatch = sim.stepMatch; await voltarAoJogo(); return st;
  }
  const fim = (alvo) => () => { if (nome() === alvo) E.viu = true; return E.viu && !emCena() && (E.depois = (E.depois || 0) + 1) > 45; };
  return {
    'briga-de-torcida': {
      pagina: true, dura: 26, legenda: 'Briga de torcida no clássico',
      async preparar() { E.viu = false; await jogo({ antes: (m) => { m.sim.world.calls = []; m.sim.world.crowd = [{ kind: 'crowd:brawl', side: 'home', minute: 3 }]; } }); E.achou = await R.ate(() => nome() === 'trouble', 90); if (!E.achou) throw new Error('a cena da briga de torcida não apareceu'); },
      fim: fim('trouble'),
    },
    'briga-no-jogo': {
      pagina: true, dura: 20, legenda: 'Briga entre jogadores',
      async preparar() { E.viu = false; await jogo({ ate: 30, antes: (m) => { m.sim.world.calls = []; m.sim.world.crowd = []; } }); FIGHT.base = 50; FIGHT.cap = 1; E.achou = await R.ate(() => nome() === 'clash', 150); if (!E.achou) throw new Error('a cena da briga não apareceu'); },
      fim: fim('clash'),
    },
    'confusao-no-apito': {
      pagina: true, dura: 40, legenda: 'Confusão geral depois do apito',
      async preparar() { E.viu = false; await jogo({ ate: 88, antes: (m) => { m.sim.world.calls = []; m.sim.world.crowd = []; }, pronto: () => { STORM.base = 50; STORM.cap = 1; for (const k of ['small', 'all']) STORM.sizes[k][0] = 0; } }); E.achou = await R.ate(() => nome() === 'melee', 60); if (!E.achou) throw new Error('a cena da confusão não apareceu'); },
      fim: () => { if (nome() === 'melee') E.viu = true; return E.viu && nome() !== 'melee' && (E.depois = (E.depois || 0) + 1) > 150; },
    },
  };
};
